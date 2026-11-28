import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { DEFAULT_OUT_DIR } from '../src/catalog.js';
import { MCP_TOOLS, startForgeMcpServer } from '../src/mcp.js';
import { verifyGlbFile } from '../src/verifier.js';

const pkgRoot = fileURLToPath(new URL('..', import.meta.url));

test('MCP server exposes 7 tools with INV-STACK-03 4-boolean annotations', async () => {
  const handle = await startForgeMcpServer({ connect: false });
  const { tools } = await handle.listTools();
  assert.equal(tools.length, 7);
  assert.equal(MCP_TOOLS.length, 7);

  for (const t of tools) {
    assert.equal(typeof t.annotations?.readOnlyHint, 'boolean');
    assert.equal(typeof t.annotations?.destructiveHint, 'boolean');
    assert.equal(typeof t.annotations?.idempotentHint, 'boolean');
    assert.equal(typeof t.annotations?.openWorldHint, 'boolean');
  }
});

test('MCP forge_list_recipes returns ok envelope and filters by trade', async () => {
  const handle = await startForgeMcpServer({ connect: false });
  const res = await handle.callTool({
    params: { name: 'forge_list_recipes', arguments: { trade: 'surfaces' } },
  });
  assert.notEqual(res.isError, true);
  const payload = JSON.parse(res.content[0].text);
  assert.equal(payload.ok, true);
  assert.equal(payload.tool, 'forge_list_recipes');
  assert.equal(payload.data.count, 25);
  assert.equal(payload.data.variantCount, 28);
});

test('MCP forge_verify_glb rejects missing files cleanly via error envelope', async () => {
  const handle = await startForgeMcpServer({ connect: false });
  const res = await handle.callTool({
    params: { name: 'forge_verify_glb', arguments: { filePath: '/tmp/definitely-missing-forge.glb' } },
  });
  assert.equal(res.isError, true);
  const payload = JSON.parse(res.content[0].text);
  assert.equal(payload.ok, false);
  assert.equal(payload.error.code, 'GLB_VERIFICATION_FAILED');
});

test('generated out/cad/catalog.json and GLB assets pass Three.js GLTFLoader gate when present', async () => {
  const catalogPath = path.join(DEFAULT_OUT_DIR, 'catalog.json');
  if (!fs.existsSync(catalogPath)) {
    return; // Unit test remains fast on clean checkouts prior to build:all
  }
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  assert.equal(catalog.version, 1);
  assert.equal(catalog.license, 'MIT');
  assert.ok(catalog.items.length >= 1, 'Catalog must contain built items');

  const handle = await startForgeMcpServer({ connect: false });
  for (const item of catalog.items) {
    const glbPath = path.join(DEFAULT_OUT_DIR, item.modelPath.replace(/^\.\//, ''));
    const report = await verifyGlbFile(glbPath);
    assert.equal(report.ok, true, `${item.slug} failed verifyGlbFile: ${report.issues.join('; ')}`);
  }

  // Exercise MCP forge_verify_glb on the first built asset
  const firstGlb = path.join(DEFAULT_OUT_DIR, catalog.items[0].modelPath.replace(/^\.\//, ''));
  const mcpRes = await handle.callTool({
    params: { name: 'forge_verify_glb', arguments: { filePath: firstGlb } },
  });
  assert.notEqual(mcpRes.isError, true);
  const mcpPayload = JSON.parse(mcpRes.content[0].text);
  assert.equal(mcpPayload.ok, true);
  assert.ok(mcpPayload.data.triangles > 0);
  assert.ok(fs.existsSync(path.join(pkgRoot, 'spec.md')));
});
