/**
 * @module runner
 * @description Executes SolidCraft JSON command scripts either locally (default via
 * `SOLIDCRAFT_CLI` or `solidcraft-cli` on `PATH`) or remotely over SSH when
 * `SOLIDCRAFT_SSH_HOST` is configured. Zero shell interpolation of user paths.
 */

import { execFile, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  createSecretValueMasker,
  extractSecretEnv,
  MaskedExecutionError,
} from '@krusch/toolkit/security';
import {
  extractLoadSample,
  formatSandboxLoadAlert,
  shellQuoteSingle,
  wrapCommandWithLoadProbe,
} from '@krusch/toolkit/grounded-harness';

const execFileAsync = promisify(execFile);

function resolveRunnerMasker(opts = {}) {
  if (typeof opts?.masker === 'function') return opts.masker;
  const secrets =
    opts?.secretEnv && typeof opts.secretEnv === 'object'
      ? opts.secretEnv
      : extractSecretEnv(process.env);
  return createSecretValueMasker(secrets);
}

export const DEFAULT_LOCAL_BIN = process.env.SOLIDCRAFT_CLI || 'solidcraft-cli';
export const DEFAULT_SSH_HOST = process.env.SOLIDCRAFT_SSH_HOST || '';
export const DEFAULT_REMOTE_BIN =
  process.env.SOLIDCRAFT_REMOTE_BIN || '/usr/local/bin/solidcraft-cli';

const SAFE_SSH_HOST_RE = /^[a-zA-Z0-9][a-zA-Z0-9._@:-]{0,127}$/;
const SAFE_REMOTE_BIN_RE = /^\/[a-zA-Z0-9._/-]{1,255}$/;
const SAFE_EXPORT_REL_RE = /^[a-zA-Z0-9._/-]+$/;
const MAX_SSH_TAR_BYTES = 128 * 1024 * 1024;
const MAX_SSH_STDERR_BYTES = 4 * 1024 * 1024;

function assertSafeSshHost(host) {
  if (typeof host !== 'string' || !SAFE_SSH_HOST_RE.test(host)) {
    throw new Error(`Unsafe sshHost "${String(host)}": must match ${SAFE_SSH_HOST_RE.source}`);
  }
  return host;
}

export function assertSafeRemoteBin(remoteBin) {
  if (
    typeof remoteBin !== 'string' ||
    !SAFE_REMOTE_BIN_RE.test(remoteBin) ||
    remoteBin.split('/').some((seg) => seg === '..')
  ) {
    throw new Error(
      `Unsafe remoteBin "${String(remoteBin)}": must be an absolute POSIX path matching ${SAFE_REMOTE_BIN_RE.source} with no '..'`,
    );
  }
  return remoteBin;
}

function resolveExecutionTarget(opts = {}) {
  const hasExplicitSsh = typeof opts.sshHost === 'string' && opts.sshHost.trim().length > 0;
  const sshHost = opts.sshHost !== undefined ? opts.sshHost : DEFAULT_SSH_HOST;
  const localBin =
    opts.localBin !== undefined
      ? opts.localBin
      : hasExplicitSsh
        ? ''
        : process.env.SOLIDCRAFT_CLI || (sshHost ? '' : DEFAULT_LOCAL_BIN);
  const remoteBin = opts.remoteBin || DEFAULT_REMOTE_BIN;
  return { sshHost, localBin, remoteBin };
}

/**
 * Query active SolidCraft CLI version (local or remote SSH).
 * @param {{ localBin?: string, sshHost?: string, remoteBin?: string }} [opts]
 * @returns {Promise<{ mode: 'local' | 'ssh', version: string, binary: string }>}
 */
export async function getSolidcraftVersion(opts = {}) {
  const { sshHost, localBin, remoteBin } = resolveExecutionTarget(opts);
  const mask = resolveRunnerMasker(opts);
  try {
    if (localBin) {
      const { stdout } = await execFileAsync(localBin, ['--version'], { timeout: 15_000 });
      return { mode: 'local', version: mask(stdout.trim()), binary: localBin };
    }
    const safeHost = assertSafeSshHost(sshHost);
    const safeBin = assertSafeRemoteBin(remoteBin);
    const { stdout } = await execFileAsync(
      'ssh',
      ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', '--', safeHost, safeBin, '--version'],
      { timeout: 15_000 },
    );
    return { mode: 'ssh', version: mask(stdout.trim()), binary: `${safeHost}:${safeBin}` };
  } catch (err) {
    throw new MaskedExecutionError(err, mask);
  }
}

/**
 * Rewrite relative export paths in a SolidCraft command array to absolute paths inside `workDir`.
 *
 * @param {Array<{ command: string, params?: Record<string, unknown> }>} commands
 * @param {string} workDir
 * @param {{ posix?: boolean }} [opts]
 * @returns {{ rewritten: Array<object>, expectedRelPaths: string[] }}
 */
export function rewriteExportPaths(commands, workDir, opts = {}) {
  const expectedRelPaths = [];
  const usePosix = opts.posix !== false;
  const rewritten = commands.map((step) => {
    if (
      (step.command === 'file.export' || step.command === 'file.save') &&
      step.params &&
      typeof step.params.path === 'string'
    ) {
      const raw = step.params.path;
      const parts = raw.split('/');
      if (
        !raw ||
        raw.startsWith('/') ||
        raw.includes('\\') ||
        path.isAbsolute(raw) ||
        !SAFE_EXPORT_REL_RE.test(raw) ||
        parts.some((seg) => !seg || seg === '.' || seg === '..')
      ) {
        throw new Error(
          `Unsafe export path "${step.params.path}": must be relative, alphanumeric/._/- only, with no '.' or '..' segments`,
        );
      }
      expectedRelPaths.push(raw);
      return {
        ...step,
        params: {
          ...step.params,
          path: usePosix ? path.posix.join(workDir, ...parts) : path.join(workDir, ...parts),
        },
      };
    }
    return step;
  });
  return { rewritten, expectedRelPaths };
}

/**
 * Execute a compiled SolidCraft command script and materialize its exported files into `outDir`.
 *
 * @param {{
 *   commands: Array<{ command: string, params?: Record<string, unknown> }>,
 *   outDir: string,
 *   localBin?: string,
 *   sshHost?: string,
 *   remoteBin?: string,
 *   timeoutMs?: number,
 * }} options
 * @returns {Promise<{ mode: 'local' | 'ssh', elapsedMs: number, files: string[], stdout: string }>}
 */
export async function runSolidcraftScript(options) {
  const { commands, outDir, timeoutMs = 120_000 } = options;
  const { sshHost, localBin, remoteBin } = resolveExecutionTarget(options);
  const mask = resolveRunnerMasker(options);
  const probeLoad =
    options.probeLoad === true || process.env.SOLIDCRAFT_LOAD_PROBE === 'true';

  fs.mkdirSync(outDir, { recursive: true });
  const t0 = Date.now();

  if (localBin) {
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-forge-local-'));
    try {
      const { rewritten, expectedRelPaths } = rewriteExportPaths(commands, workDir, { posix: false });
      for (const rel of expectedRelPaths) {
        fs.mkdirSync(path.join(workDir, path.dirname(rel)), { recursive: true });
      }
      const recipeFile = path.join(workDir, 'recipe.json');
      fs.writeFileSync(recipeFile, JSON.stringify(rewritten));

      let rawStdout = '';
      if (probeLoad) {
        const innerCmd = `${shellQuoteSingle(localBin)} run ${shellQuoteSingle(recipeFile)}`;
        const probedCmd = wrapCommandWithLoadProbe(innerCmd, options.loadProbeOptions);
        const execOut = await execFileAsync('/bin/sh', ['-c', probedCmd], {
          timeout: timeoutMs,
          maxBuffer: 16 * 1024 * 1024,
        });
        rawStdout = execOut.stdout;
      } else {
        const execOut = await execFileAsync(localBin, ['run', recipeFile], {
          timeout: timeoutMs,
          maxBuffer: 16 * 1024 * 1024,
        });
        rawStdout = execOut.stdout;
      }

      let cleanStdout = rawStdout;
      let loadSample = null;
      let commandMs = null;
      let loadAlert = null;
      if (probeLoad) {
        const extracted = extractLoadSample(rawStdout, options.loadProbeOptions);
        cleanStdout = extracted.stdout;
        loadSample = extracted.sample ?? null;
        commandMs = extracted.commandMs ?? null;
        loadAlert = loadSample ? formatSandboxLoadAlert(loadSample, options.loadAlertOptions) : null;
      }

      const copied = [];
      for (const rel of expectedRelPaths) {
        const src = path.join(workDir, rel);
        if (!fs.existsSync(src)) {
          throw new Error(`Expected SolidCraft export missing: ${rel}`);
        }
        const dst = path.join(outDir, rel);
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.copyFileSync(src, dst);
        copied.push(dst);
      }

      return {
        mode: 'local',
        elapsedMs: Date.now() - t0,
        files: copied,
        stdout: mask(cleanStdout),
        ...(probeLoad ? { loadSample, commandMs, loadAlert } : {}),
      };
    } catch (err) {
      throw new MaskedExecutionError(err, mask);
    } finally {
      fs.rmSync(workDir, { recursive: true, force: true });
    }
  }

  // SSH remote mode: stream recipe over stdin, create UUID temp dir on remote build host,
  // run pinned solidcraft-cli, stream tar.gz of out/ back over stdout, cleanup via trap EXIT.
  const safeSshHost = assertSafeSshHost(sshHost);
  const safeRemoteBin = assertSafeRemoteBin(remoteBin);
  const jobId = crypto.randomUUID().slice(0, 12);
  const remoteWork = `/tmp/sc-forge-${jobId}`;
  const remoteOut = `${remoteWork}/out`;
  const { rewritten, expectedRelPaths } = rewriteExportPaths(commands, remoteOut, { posix: true });
  const subdirs = [...new Set(expectedRelPaths.map((r) => path.posix.dirname(r)).filter((d) => d !== '.'))];
  const mkdirLines = subdirs.map((d) => `mkdir -p "${remoteOut}/${d}"`).join('\n');

  const remoteExecCmd = `"${safeRemoteBin}" run "${remoteWork}/recipe.json" > "${remoteWork}/run.log" 2>&1 || { cat "${remoteWork}/run.log" >&2; exit 1; }`;
  const remoteRunLine = probeLoad
    ? `{ ${wrapCommandWithLoadProbe(remoteExecCmd, options.loadProbeOptions)}; } >&2`
    : remoteExecCmd;

  const { tarBuffer, stderrText } = await new Promise((resolve, reject) => {
    const child = spawn(
      'ssh',
      ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', '--', safeSshHost, 'bash', '-s'],
      { stdio: ['pipe', 'pipe', 'pipe'] },
    );

    const chunks = [];
    const errChunks = [];
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let settled = false;

    const fail = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        child.kill('SIGKILL');
      } catch {
        // already exited
      }
      reject(new MaskedExecutionError(err, mask));
    };

    const timer = setTimeout(() => {
      fail(new Error(`SolidCraft SSH job timed out after ${timeoutMs} ms`));
    }, timeoutMs);

    child.stdin.on('error', () => {});
    child.stdout.on('data', (chunk) => {
      stdoutBytes += chunk.length;
      if (stdoutBytes > MAX_SSH_TAR_BYTES) {
        fail(new Error(`SolidCraft SSH output exceeded ${MAX_SSH_TAR_BYTES} bytes limit`));
        return;
      }
      chunks.push(chunk);
    });
    child.stderr.on('data', (chunk) => {
      stderrBytes += chunk.length;
      if (stderrBytes <= MAX_SSH_STDERR_BYTES) {
        errChunks.push(chunk);
      }
    });
    child.on('error', fail);
    child.on('close', (code) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      const collectedStderr = Buffer.concat(errChunks).toString('utf8');
      if (code !== 0) {
        const scrubbedStderr = mask(collectedStderr.trim());
        reject(new Error(`Remote solidcraft-cli exited ${code}: ${scrubbedStderr || 'unknown error'}`));
        return;
      }
      resolve({ tarBuffer: Buffer.concat(chunks), stderrText: collectedStderr });
    });

    const sentinel = `SC_RECIPE_EOF_${jobId}`;
    const combined = [
      'set -euo pipefail',
      `WORK="${remoteWork}"`,
      `OUT="${remoteOut}"`,
      'trap \'rm -rf "${WORK}"\' EXIT',
      'mkdir -p "${OUT}"',
      mkdirLines || null,
      `cat <<'${sentinel}' > "${remoteWork}/recipe.json"`,
      JSON.stringify(rewritten),
      sentinel,
      remoteRunLine,
      'tar -C "${OUT}" -czf - .',
    ]
      .filter((line) => Boolean(line))
      .join('\n') + '\n';

    child.stdin.end(combined);
  });

  let sshLoadSample = null;
  let sshCommandMs = null;
  let sshLoadAlert = null;
  if (probeLoad && stderrText) {
    const extracted = extractLoadSample(stderrText, options.loadProbeOptions);
    sshLoadSample = extracted.sample ?? null;
    sshCommandMs = extracted.commandMs ?? null;
    sshLoadAlert = sshLoadSample ? formatSandboxLoadAlert(sshLoadSample, options.loadAlertOptions) : null;
  }

  // Extract returned tar.gz safely into a temp directory and copy only expected regular files into outDir
  const stageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-forge-extract-'));
  try {
    await new Promise((resolve, reject) => {
      const tar = spawn('tar', ['--no-same-owner', '--no-same-permissions', '-xzf', '-', '-C', stageDir], {
        stdio: ['pipe', 'ignore', 'pipe'],
      });
      const errChunks = [];
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            tar.kill('SIGKILL');
          } catch {}
          reject(new Error(`tar extract timed out after ${timeoutMs} ms`));
        }
      }, timeoutMs);
      tar.stdin.on('error', () => {});
      tar.stderr.on('data', (c) => errChunks.push(c));
      tar.on('error', (err) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(err);
        }
      });
      tar.on('close', (code) => {
        clearTimeout(timer);
        if (settled) return;
        settled = true;
        if (code !== 0) {
          reject(new Error(`tar extract failed (${code}): ${Buffer.concat(errChunks).toString('utf8')}`));
        } else {
          resolve();
        }
      });
      tar.stdin.end(tarBuffer);
    });

    const realStageDir = fs.realpathSync(stageDir);
    const materialized = [];
    for (const rel of expectedRelPaths) {
      const src = path.join(stageDir, rel);
      let st;
      try {
        st = fs.lstatSync(src);
      } catch (err) {
        if (err && err.code === 'ENOENT') {
          throw new Error(`Remote SolidCraft export missing after tar extract: ${rel}`);
        }
        throw err;
      }
      if (st.isSymbolicLink() || !st.isFile()) {
        throw new Error(`Unsafe non-regular file in SolidCraft tar archive: ${rel}`);
      }
      const realSrc = fs.realpathSync(src);
      if (!realSrc.startsWith(realStageDir + path.sep)) {
        throw new Error(`Unsafe symlink directory traversal in SolidCraft tar archive: ${rel}`);
      }
      const dst = path.join(outDir, rel);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(realSrc, dst);
      materialized.push(dst);
    }

    return {
      mode: 'ssh',
      elapsedMs: Date.now() - t0,
      files: materialized,
      stdout: '',
      ...(probeLoad ? { loadSample: sshLoadSample, commandMs: sshCommandMs, loadAlert: sshLoadAlert } : {}),
    };
  } catch (err) {
    throw new MaskedExecutionError(err, mask);
  } finally {
    fs.rmSync(stageDir, { recursive: true, force: true });
  }
}
