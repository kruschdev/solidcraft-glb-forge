import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { startForgeBridgeServer } from '../src/bridge-server.js';

test('HTTP Forge Bridge serves /health, /api/recipes (118 families), /skus/*.glb, and POST /api/forge with caching & traversal blocks', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-bridge-test-'));
  const skusDir = path.join(tmpDir, 'skus');
  const customDir = path.join(tmpDir, 'custom');
  const skuDataDir = path.join(tmpDir, 'sku-data');
  const userSkusFile = path.join(skuDataDir, 'user-skus.json');
  fs.mkdirSync(skusDir, { recursive: true });
  fs.mkdirSync(customDir, { recursive: true });
  fs.mkdirSync(skuDataDir, { recursive: true });

  // Seed one dummy glTF binary in skusDir + one non-glb secret file
  const dummyGlb = Buffer.from('glTF\x02\x00\x00\x00\x14\x00\x00\x00\x00\x00\x00\x00JSON');
  fs.writeFileSync(path.join(skusDir, 'sample-sku.glb'), dummyGlb);
  fs.writeFileSync(path.join(skusDir, 'secret.json'), '{"secret":true}');

  let forgeCalls = 0;
  const mockForgeVariant = async ({ slug, outDir }) => {
    forgeCalls += 1;
    const dst = path.join(outDir, `${slug}.glb`);
    fs.writeFileSync(dst, dummyGlb);
    return {
      ok: true,
      elapsedMs: 12,
      glbPath: dst,
      verification: {
        ok: true,
        dimensionsMm: [1067, 1829, 114],
        glbBytes: dummyGlb.byteLength,
        kb: Number((dummyGlb.byteLength / 1024).toFixed(1)),
        triangles: 256,
        issues: [],
      },
    };
  };

  const { server, url } = await startForgeBridgeServer({
    host: '127.0.0.1',
    port: 0,
    skusDir,
    customDir,
    skuDataDir,
    userSkusFile,
    forgeVariant: mockForgeVariant,
    attachSignals: false,
  });

  try {
    // 1. /health
    const hRes = await fetch(`${url}/health`);
    assert.equal(hRes.status, 200);
    const hJson = await hRes.json();
    assert.equal(hJson.ok, true);
    assert.equal(hJson.data.recipesCount, 118);

    // 2. /api/recipes
    const rRes = await fetch(`${url}/api/recipes?trade=fenestration`);
    assert.equal(rRes.status, 200);
    const rJson = await rRes.json();
    assert.equal(rJson.ok, true);
    assert.equal(rJson.data.count, 26);
    assert.ok(rJson.data.recipes.some((r) => r.id === 'window-double-hung'));

    // 3. /skus/*.glb serving + traversal & non-glb blocking
    const glbRes = await fetch(`${url}/skus/sample-sku.glb`);
    assert.equal(glbRes.status, 200);
    assert.equal(glbRes.headers.get('content-type'), 'model/gltf-binary');
    assert.equal((await glbRes.arrayBuffer()).byteLength, dummyGlb.byteLength);

    const nonGlbRes = await fetch(`${url}/skus/secret.json`);
    assert.equal(nonGlbRes.status, 400);

    const travRes = await fetch(`${url}/skus/..%2f..%2fetc%2fpasswd.glb`);
    assert.equal(travRes.status, 400);

    // 4. POST /api/forge rejects out-of-range params
    const badRes = await fetch(`${url}/api/forge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipeId: 'window-double-hung', params: { win_w: 999999 } }),
    });
    assert.equal(badRes.status, 400);

    // 5. POST /api/forge builds & caches custom GLB, then serves it at /custom/<slug>.glb
    const forgePayload = {
      recipeId: 'window-double-hung',
      name: 'Custom 42x69 Double-Hung',
      params: { win_w: 1067, win_h: 1750, jamb_d: 114 },
    };
    const f1 = await fetch(`${url}/api/forge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(forgePayload),
    });
    assert.equal(f1.status, 200);
    const f1Json = await f1.json();
    assert.equal(f1Json.ok, true);
    assert.equal(f1Json.data.cached, false);
    assert.equal(forgeCalls, 1);
    assert.deepEqual(f1Json.data.dimensionsMm, [1067, 1829, 114]);
    assert.ok(f1Json.data.modelUrl.startsWith(`${url}/custom/custom-window-double-hung-`));

    // Second identical call hits cache without re-forging
    const f2 = await fetch(`${url}/api/forge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(forgePayload),
    });
    const f2Json = await f2.json();
    assert.equal(f2Json.data.cached, true);
    assert.equal(forgeCalls, 1);

    // Fetch forged .glb over HTTP
    const customGlbRes = await fetch(f1Json.data.modelUrl);
    assert.equal(customGlbRes.status, 200);
    assert.equal(customGlbRes.headers.get('content-type'), 'model/gltf-binary');

    // /api/custom lists the forged item
    const cRes = await fetch(`${url}/api/custom`);
    const cJson = await cRes.json();
    assert.equal(cJson.data.count, 1);

    // 6. POST /api/skus/register registers a non-Home-Depot plumbing supply SKU (Ferguson / Viega)
    const regRes = await fetch(`${url}/api/skus/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: 'VIEGA-49608',
        manufacturer: 'Viega',
        series: 'ManaBloc ProPress',
        name: 'Viega 8-Port PEX Plumbing Distribution Manifold',
        retailChannel: 'Ferguson Plumbing Supply',
        csiDivision: '22 11 16',
        estUnitPriceUsd: 485,
        specUrl: 'https://www.viega.us/en/products/Catalog/PEX/ManaBloc.html',
        recipeId: 'plumbing-pex-manifold',
        params: { ports: 8, port_pitch: 38, trunk_d: 32, branch_d: 16 },
      }),
    });
    assert.equal(regRes.status, 200);
    const regJson = await regRes.json();
    assert.equal(regJson.ok, true);
    assert.equal(regJson.data.record.manufacturer, 'Viega');
    assert.equal(regJson.data.record.retailChannel, 'Ferguson Plumbing Supply');
    assert.ok(regJson.data.modelUrl.endsWith('/skus/sku-viega-49608.glb'));

    // Queryable immediately via GET /api/skus?channel=ferguson
    const listSkuRes = await fetch(`${url}/api/skus?channel=ferguson`);
    const listSkuJson = await listSkuRes.json();
    assert.equal(listSkuJson.data.count, 1);
    assert.equal(listSkuJson.data.skus[0].sku, 'VIEGA-49608');

    // Rejects unsafe specUrl (javascript: and private/loopback SSRF)
    for (const badUrl of ['javascript:alert(1)', 'http://127.0.0.1:4895/health', 'http://169.254.169.254/latest']) {
      const badSpecRes = await fetch(`${url}/api/skus/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sku: 'VIEGA-BAD-URL',
          manufacturer: 'Viega',
          retailChannel: 'Ferguson Plumbing Supply',
          recipeId: 'plumbing-pex-manifold',
          specUrl: badUrl,
        }),
      });
      assert.equal(badSpecRes.status, 400);
    }

    // Rejects unknown recipeId with 404, duplicate without overwrite with 409, and silent type coercions with 400
    const nfRes = await fetch(`${url}/api/skus/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: 'NF-SKU-100',
        manufacturer: 'Viega',
        retailChannel: 'Ferguson Plumbing Supply',
        recipeId: 'nonexistent-recipe-xyz',
      }),
    });
    assert.equal(nfRes.status, 404);

    const dupRes = await fetch(`${url}/api/skus/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: 'VIEGA-49608',
        manufacturer: 'Viega',
        retailChannel: 'Ferguson Plumbing Supply',
        recipeId: 'plumbing-pex-manifold',
      }),
    });
    assert.equal(dupRes.status, 409);

    const coerceRes = await fetch(`${url}/api/skus/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: 'COERCE-100',
        manufacturer: 'Viega',
        retailChannel: 'Ferguson Plumbing Supply',
        recipeId: 'plumbing-pex-manifold',
        estUnitPriceUsd: '',
        params: '{"ports":6}',
      }),
    });
    assert.equal(coerceRes.status, 400);

    // F-BUG-01: Register second SKU, then attempt cross-entry slug collision with overwrite=true -> must 409 without bricking catalog
    const reg2 = await fetch(`${url}/api/skus/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: 'VIEGA-49609',
        manufacturer: 'Viega',
        retailChannel: 'Ferguson Plumbing Supply',
        recipeId: 'plumbing-pex-manifold',
        estUnitPriceUsd: 520,
      }),
    });
    assert.equal(reg2.status, 200);

    const collideRes = await fetch(`${url}/api/skus/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: 'VIEGA-49608',
        slug: 'sku-viega-49609',
        manufacturer: 'Viega',
        retailChannel: 'Ferguson Plumbing Supply',
        recipeId: 'plumbing-pex-manifold',
        overwrite: true,
      }),
    });
    assert.equal(collideRes.status, 409);
    // Catalog remains healthy and readable after blocked collision
    const stillHealthy = await fetch(`${url}/api/skus?channel=ferguson&offset=1&limit=1`);
    assert.equal(stillHealthy.status, 200);
    const shJson = await stillHealthy.json();
    assert.equal(shJson.data.total, 2);
    assert.equal(shJson.data.count, 1);
    assert.equal(shJson.data.skus[0].glbReady, true);

    // F-BUG-06: overwrite=true preserves existing specUrl & series when omitted
    const ovRes = await fetch(`${url}/api/skus/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: 'VIEGA-49608',
        manufacturer: 'Viega',
        retailChannel: 'Ferguson Plumbing Supply',
        recipeId: 'plumbing-pex-manifold',
        estUnitPriceUsd: 499,
        overwrite: true,
      }),
    });
    assert.equal(ovRes.status, 200);
    const ovJson = await ovRes.json();
    assert.equal(ovJson.data.record.series, 'ManaBloc ProPress');
    assert.equal(ovJson.data.record.specUrl, 'https://www.viega.us/en/products/Catalog/PEX/ManaBloc.html');
    assert.equal(ovJson.data.record.estUnitPriceUsd, 499);
  } finally {
    await new Promise((r) => server.close(r));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Carbon audit regression: failed forge does not leave ghost SKU, and external userSkusFile is visible in GET /api/skus', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-bridge-carbon-'));
  const skusDir = path.join(tmpDir, 'skus');
  const customDir = path.join(tmpDir, 'custom');
  const skuDataDir = path.join(tmpDir, 'sku-data');
  const externalUserFile = path.join(tmpDir, 'external-mount', 'user-skus.json');
  fs.mkdirSync(skusDir, { recursive: true });
  fs.mkdirSync(customDir, { recursive: true });
  fs.mkdirSync(skuDataDir, { recursive: true });

  const dummyGlb = Buffer.from('glTF\x02\x00\x00\x00\x14\x00\x00\x00\x00\x00\x00\x00JSON');
  let failNext = true;
  const mockForge = async ({ slug, outDir }) => {
    const dst = path.join(outDir, `${slug}.glb`);
    fs.writeFileSync(dst, dummyGlb);
    if (failNext) {
      failNext = false;
      return { ok: false, elapsedMs: 5, glbPath: dst, verification: { ok: false, issues: ['mock mesh failure'] } };
    }
    return {
      ok: true,
      elapsedMs: 10,
      glbPath: dst,
      verification: { ok: true, dimensionsMm: [400, 140, 80], glbBytes: dummyGlb.byteLength, kb: 0.1, triangles: 64, issues: [] },
    };
  };

  const { server, url } = await startForgeBridgeServer({
    host: '127.0.0.1',
    port: 0,
    skusDir,
    customDir,
    skuDataDir,
    userSkusFile: externalUserFile,
    forgeVariant: mockForge,
    attachSignals: false,
  });

  try {
    // 1. Failed verification returns 422 and MUST NOT persist ghost SKU or partial GLB
    const failRes = await fetch(`${url}/api/skus/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: 'HAJ-GHOST-100',
        manufacturer: 'Navien',
        retailChannel: 'Hajoca Plumbing Supply',
        recipeId: 'plumbing-pex-manifold',
        estUnitPriceUsd: 320,
      }),
    });
    assert.equal(failRes.status, 422);
    assert.equal(fs.existsSync(path.join(skusDir, 'sku-haj-ghost-100.glb')), false);
    const afterFailList = await (await fetch(`${url}/api/skus?channel=hajoca`)).json();
    assert.equal(afterFailList.data.total, 0);

    // 2. Retrying WITHOUT overwrite=true succeeds and is immediately visible via external userSkusFile!
    const okRes = await fetch(`${url}/api/skus/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-Proto': 'https' },
      body: JSON.stringify({
        sku: 'HAJ-GHOST-100',
        manufacturer: 'Navien',
        retailChannel: 'Hajoca Plumbing Supply',
        recipeId: 'plumbing-pex-manifold',
        estUnitPriceUsd: 320,
      }),
    });
    assert.equal(okRes.status, 200);
    const okJson = await okRes.json();
    assert.ok(okJson.data.modelUrl.startsWith('https://'));

    const afterOkList = await (await fetch(`${url}/api/skus?channel=hajoca`)).json();
    assert.equal(afterOkList.data.total, 1);
    assert.equal(afterOkList.data.skus[0].sku, 'HAJ-GHOST-100');
    assert.equal(afterOkList.data.skus[0].glbReady, true);
  } finally {
    await new Promise((r) => server.close(r));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
