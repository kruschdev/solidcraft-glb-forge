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

const execFileAsync = promisify(execFile);

export const DEFAULT_LOCAL_BIN = process.env.SOLIDCRAFT_CLI || 'solidcraft-cli';
export const DEFAULT_SSH_HOST = process.env.SOLIDCRAFT_SSH_HOST || '';
export const DEFAULT_REMOTE_BIN =
  process.env.SOLIDCRAFT_REMOTE_BIN || '/usr/local/bin/solidcraft-cli';

const SAFE_SSH_HOST_RE = /^[a-zA-Z0-9][a-zA-Z0-9._@:-]{0,127}$/;
const SAFE_EXPORT_REL_RE = /^[a-zA-Z0-9._/-]+$/;

function assertSafeSshHost(host) {
  if (typeof host !== 'string' || !SAFE_SSH_HOST_RE.test(host)) {
    throw new Error(`Unsafe sshHost "${String(host)}": must match ${SAFE_SSH_HOST_RE.source}`);
  }
  return host;
}

/**
 * Query active SolidCraft CLI version (local or remote SSH).
 * @param {{ localBin?: string, sshHost?: string, remoteBin?: string }} [opts]
 * @returns {Promise<{ mode: 'local' | 'ssh', version: string, binary: string }>}
 */
export async function getSolidcraftVersion(opts = {}) {
  const sshHost = opts.sshHost !== undefined ? opts.sshHost : DEFAULT_SSH_HOST;
  const localBin = opts.localBin || process.env.SOLIDCRAFT_CLI || (sshHost ? '' : DEFAULT_LOCAL_BIN);
  if (localBin) {
    const { stdout } = await execFileAsync(localBin, ['--version'], { timeout: 15_000 });
    return { mode: 'local', version: stdout.trim(), binary: localBin };
  }
  const safeHost = assertSafeSshHost(sshHost);
  const remoteBin = opts.remoteBin || DEFAULT_REMOTE_BIN;
  const { stdout } = await execFileAsync(
    'ssh',
    ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', '--', safeHost, remoteBin, '--version'],
    { timeout: 15_000 },
  );
  return { mode: 'ssh', version: stdout.trim(), binary: `${safeHost}:${remoteBin}` };
}

/**
 * Rewrite relative export paths in a SolidCraft command array to absolute paths inside `workDir`.
 *
 * @param {Array<{ command: string, params?: Record<string, unknown> }>} commands
 * @param {string} workDir
 * @returns {{ rewritten: Array<object>, expectedRelPaths: string[] }}
 */
export function rewriteExportPaths(commands, workDir) {
  const expectedRelPaths = [];
  const rewritten = commands.map((step) => {
    if (
      (step.command === 'file.export' || step.command === 'file.save') &&
      step.params &&
      typeof step.params.path === 'string'
    ) {
      const rel = step.params.path.replace(/^\/+/, '');
      if (
        !rel ||
        rel.includes('..') ||
        path.isAbsolute(step.params.path) ||
        !SAFE_EXPORT_REL_RE.test(rel)
      ) {
        throw new Error(
          `Unsafe export path "${step.params.path}": must be relative, alphanumeric/._/- only, with no '..'`,
        );
      }
      expectedRelPaths.push(rel);
      return {
        ...step,
        params: {
          ...step.params,
          path: path.posix.join(workDir, rel),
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
  const {
    commands,
    outDir,
    sshHost = DEFAULT_SSH_HOST,
    localBin = process.env.SOLIDCRAFT_CLI || (sshHost ? '' : DEFAULT_LOCAL_BIN),
    remoteBin = DEFAULT_REMOTE_BIN,
    timeoutMs = 120_000,
  } = options;

  fs.mkdirSync(outDir, { recursive: true });
  const t0 = Date.now();

  if (localBin) {
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-forge-local-'));
    try {
      const { rewritten, expectedRelPaths } = rewriteExportPaths(commands, workDir);
      for (const rel of expectedRelPaths) {
        fs.mkdirSync(path.join(workDir, path.dirname(rel)), { recursive: true });
      }
      const recipeFile = path.join(workDir, 'recipe.json');
      fs.writeFileSync(recipeFile, JSON.stringify(rewritten));

      const { stdout } = await execFileAsync(localBin, ['run', recipeFile], {
        timeout: timeoutMs,
        maxBuffer: 16 * 1024 * 1024,
      });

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

      return { mode: 'local', elapsedMs: Date.now() - t0, files: copied, stdout };
    } finally {
      fs.rmSync(workDir, { recursive: true, force: true });
    }
  }

  // SSH remote mode: stream recipe over stdin, create UUID temp dir on remote build host,
  // run pinned solidcraft-cli, stream tar.gz of out/ back over stdout, cleanup via trap EXIT.
  const safeSshHost = assertSafeSshHost(sshHost);
  const jobId = crypto.randomUUID().slice(0, 12);
  const remoteWork = `/tmp/sc-forge-${jobId}`;
  const remoteOut = `${remoteWork}/out`;
  const { rewritten, expectedRelPaths } = rewriteExportPaths(commands, remoteOut);
  const subdirs = [...new Set(expectedRelPaths.map((r) => path.posix.dirname(r)).filter((d) => d !== '.'))];
  const mkdirLines = subdirs.map((d) => `mkdir -p "${remoteOut}/${d}"`).join('\n');

  const tarBuffer = await new Promise((resolve, reject) => {
    const child = spawn(
      'ssh',
      ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', '--', safeSshHost, 'bash', '-s'],
      { stdio: ['pipe', 'pipe', 'pipe'] },
    );

    const chunks = [];
    const errChunks = [];
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill('SIGKILL');
        reject(new Error(`SolidCraft SSH job timed out after ${timeoutMs} ms`));
      }
    }, timeoutMs);

    child.stdout.on('data', (chunk) => chunks.push(chunk));
    child.stderr.on('data', (chunk) => errChunks.push(chunk));
    child.on('error', (err) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      if (code !== 0) {
        const stderr = Buffer.concat(errChunks).toString('utf8').trim();
        reject(new Error(`Remote solidcraft-cli exited ${code}: ${stderr || 'unknown error'}`));
        return;
      }
      resolve(Buffer.concat(chunks));
    });

    // Write bash script? No — bash -s reads the script from stdin, so we pass the recipe
    // encoded via a heredoc with a unique sentinel so script + recipe travel safely in one SSH hop!
    const sentinel = `SC_RECIPE_EOF_${jobId}`;
    const combined = [
      'set -euo pipefail',
      `WORK="${remoteWork}"`,
      `OUT="${remoteOut}"`,
      'trap \'rm -rf "${WORK}"\' EXIT',
      'mkdir -p "${OUT}"',
      mkdirLines,
      `cat <<'${sentinel}' > "${remoteWork}/recipe.json"`,
      JSON.stringify(rewritten),
      sentinel,
      `"${remoteBin}" run "${remoteWork}/recipe.json" > "${remoteWork}/run.log" 2>&1 || { cat "${remoteWork}/run.log" >&2; exit 1; }`,
      'tar -C "${OUT}" -czf - .',
      '',
    ]
      .filter((line) => line !== undefined)
      .join('\n');

    child.stdin.end(combined);
  });

  // Extract returned tar.gz safely into outDir
  await new Promise((resolve, reject) => {
    const tar = spawn('tar', ['--no-same-owner', '--no-same-permissions', '-xzf', '-', '-C', outDir], {
      stdio: ['pipe', 'ignore', 'pipe'],
    });
    const errChunks = [];
    tar.stderr.on('data', (c) => errChunks.push(c));
    tar.on('error', reject);
    tar.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`tar extract failed (${code}): ${Buffer.concat(errChunks).toString('utf8')}`));
      } else {
        resolve();
      }
    });
    tar.stdin.end(tarBuffer);
  });

  const materialized = [];
  for (const rel of expectedRelPaths) {
    const dst = path.join(outDir, rel);
    if (!fs.existsSync(dst)) {
      throw new Error(`Remote SolidCraft export missing after tar extract: ${rel}`);
    }
    materialized.push(dst);
  }

  return { mode: 'ssh', elapsedMs: Date.now() - t0, files: materialized, stdout: '' };
}
