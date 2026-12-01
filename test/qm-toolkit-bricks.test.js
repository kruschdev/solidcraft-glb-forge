import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { startForgeBridgeServer } from '../src/bridge-server.js';
import { runSolidcraftScript } from '../src/runner.js';

test('QM + MutinyBIM + NVIDIA toolkit integration: composite /health, load-probed secret-masked runner, perf budget gate & script preflight', async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-qm-test-'));
  const customDir = path.join(tmpDir, 'custom');
  const outDir = path.join(tmpDir, 'out');
  const fakeBin = path.join(tmpDir, 'fake-solidcraft-cli.sh');
  const secretToken = 'mock-credential-value-9876543210';

  fs.writeFileSync(
    fakeBin,
    `#!/bin/sh
set -eu
RECIPE="$2"
node -e '
const fs = require("node:fs");
const steps = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
for (const st of steps) {
  if ((st.command === "file.export" || st.command === "file.save") && st.params && st.params.path) {
    fs.writeFileSync(st.params.path, "glTFmock");
  }
}
process.stdout.write("compiled with credential ${secretToken}\\n");
' "$RECIPE"
`,
    { mode: 0o755 },
  );

  const failBin = path.join(tmpDir, 'fail-solidcraft-cli.sh');
  fs.writeFileSync(
    failBin,
    `#!/bin/sh
echo "fatal auth error using ${secretToken}" >&2
exit 2
`,
    { mode: 0o755 },
  );

  t.after(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  // 1. Local load-probed run extracts /proc/loadavg sample & masks secret values in stdout
  const runOk = await runSolidcraftScript({
    commands: [{ command: 'file.export', params: { path: 'beam.glb' } }],
    outDir,
    localBin: fakeBin,
    probeLoad: true,
    secretEnv: { FORGE_API_KEY: secretToken },
  });
  assert.equal(runOk.mode, 'local');
  assert.equal(runOk.files.length, 1);
  assert.ok(!runOk.stdout.includes(secretToken), 'Secret value must be scrubbed from stdout');
  assert.ok(runOk.stdout.includes('<redacted:FORGE_API_KEY>'));
  if (process.platform === 'linux') {
    assert.ok(runOk.loadSample && typeof runOk.loadSample === 'object');
    assert.equal(typeof runOk.loadSample.load1, 'number');
  }

  // 2. Failing binary scrubs secret values inside thrown MaskedExecutionError
  await assert.rejects(
    () =>
      runSolidcraftScript({
        commands: [{ command: 'file.export', params: { path: 'beam.glb' } }],
        outDir,
        localBin: failBin,
        secretEnv: { FORGE_API_KEY: secretToken },
      }),
    (err) => {
      assert.ok(!err.message.includes(secretToken), 'Error message must not leak secret token');
      assert.ok(err.message.includes('<redacted:FORGE_API_KEY>'));
      return true;
    },
  );

  // 3. Bridge HTTP composite readiness + POST /api/perf/forge-budget + POST /api/script/preflight + 422 secret masking
  const bridge = await startForgeBridgeServer({
    host: '127.0.0.1',
    port: 0,
    customDir,
    attachSignals: false,
    secretEnv: { FORGE_API_KEY: secretToken },
    forgeVariant: async () => ({
      ok: false,
      verification: {
        issues: [`Upstream CAD token ${secretToken} rejected mesh`],
      },
    }),
  });
  t.after(async () => {
    await new Promise((resolve) => bridge.server.close(resolve));
  });

  const healthRes = await fetch(`${bridge.url}/health`);
  assert.equal(healthRes.status, 200);
  const healthJson = await healthRes.json();
  assert.equal(healthJson.ok, true);
  assert.equal(healthJson.data.ready, true);
  assert.equal(healthJson.data.checks.recipes, true);
  assert.equal(healthJson.data.checks.customDir, true);
  assert.ok(healthJson.data.recipesCount >= 100);

  const forgeErrRes = await fetch(`${bridge.url}/api/forge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recipeId: 'structural-wide-flange-beam' }),
  });
  // Verify either 400/404/422 masks any secret value if surfaced
  const forgeErrText = await forgeErrRes.text();
  assert.ok(!forgeErrText.includes(secretToken));

  // Verify 422 path with a guaranteed valid first recipe from GET /api/recipes
  const recipesJson = await (await fetch(`${bridge.url}/api/recipes`)).json();
  const validRecipeId = recipesJson.data.recipes[0].id;
  const forge422Res = await fetch(`${bridge.url}/api/forge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recipeId: validRecipeId }),
  });
  assert.equal(forge422Res.status, 422);
  const forge422Json = await forge422Res.json();
  assert.ok(!forge422Json.error.message.includes(secretToken));
  assert.ok(forge422Json.error.message.includes('<redacted:FORGE_API_KEY>'));

  // POST /api/perf/forge-budget gates forge latency & GLB KB/triangle ceilings
  const perfRes = await fetch(`${bridge.url}/api/perf/forge-budget`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'absolute',
      budgets: {
        metrics: {
          'forge.latency': { unit: 'ms', p50: 400, p95: 900 },
          'glb.size': { unit: 'KB', p50: 80, p95: 100 },
        },
        invariants: {
          maxTriangles: { max: 4000 },
        },
      },
      runs: {
        'forge.latency': [180, 210, 240],
        'glb.size': [24.5, 31.2, 42.0],
      },
      invariants: {
        maxTriangles: 1240,
      },
    }),
  });
  assert.equal(perfRes.status, 200);
  const perfJson = await perfRes.json();
  assert.equal(perfJson.ok, true);
  assert.equal(perfJson.data.ok, true);
  assert.equal(perfJson.data.metrics['glb.size'].verdict, 'PASS');
  assert.equal(perfJson.data.invariants.maxTriangles.verdict, 'PASS');

  // POST /api/script/preflight catches forbidden child_process imports without executing
  const preflightRes = await fetch(`${bridge.url}/api/script/preflight`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      source: 'import { execSync } from "node:child_process"; execSync("whoami");',
      allowedImports: ['solidcraft-forge-kit'],
    }),
  });
  assert.equal(preflightRes.status, 200);
  const preflightJson = await preflightRes.json();
  assert.equal(preflightJson.ok, true);
  assert.equal(preflightJson.data.ok, false);
  assert.ok(preflightJson.data.errors.length >= 1);
});
