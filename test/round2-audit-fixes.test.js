import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { startForgeBridgeServer } from '../src/bridge-server.js';
import { compileRecipeBatch } from '../src/compiler.js';
import { handleForgeMcpTool, MCP_TOOLS } from '../src/mcp.js';
import {
  generateSkuBrowserHtml,
  getCatalogFacets,
  resolveSkuAsset,
  searchCatalogSkus,
} from '../src/pascal-sku-bridge.js';
import { getRecipe, resolveRecipeBatches } from '../src/recipes/index.js';
import { buildStudioHtml } from '../src/renderer.js';
import { assertSafeRemoteBin, rewriteExportPaths } from '../src/runner.js';
import { DEFAULT_GLB_BUDGETS, PACKAGE_VERSION, VALID_TRADES } from '../src/schema.js';
import {
  importSkusFromFile,
  isSafeHttpSpecUrl,
  loadSkuCatalog,
  registerUserSku,
  SkuRegistryError,
  summarizeSkuCatalog,
  validateSkuRecord,
} from '../src/sku-registry.js';
import { verifyGlbFile } from '../src/verifier.js';
import {
  buildWorkshopLibraries,
  cleanCategoryFolder,
  cleanPartFilename,
  TRADE_LIBRARY_META,
} from '../src/workshop.js';

const pkgRoot = fileURLToPath(new URL('..', import.meta.url));
const cliBin = path.join(pkgRoot, 'bin', 'solidcraft-glb-forge.js');

test('SF-B01 & SF-O02: assertSafeRemoteBin blocks shell injection and rewriteExportPaths rejects dot segments', () => {
  assert.equal(assertSafeRemoteBin('/usr/local/bin/solidcraft-cli'), '/usr/local/bin/solidcraft-cli');
  assert.throws(() => assertSafeRemoteBin('/bin/sc; id'), /Unsafe remoteBin/i);
  assert.throws(() => assertSafeRemoteBin('/bin/$(whoami)'), /Unsafe remoteBin/i);
  assert.throws(() => assertSafeRemoteBin('/usr/../bin/sc'), /Unsafe remoteBin/i);
  assert.throws(() => assertSafeRemoteBin('relative/solidcraft-cli'), /Unsafe remoteBin/i);

  assert.throws(
    () => rewriteExportPaths([{ command: 'file.export', params: { path: './a.glb' } }], '/tmp/w'),
    /Unsafe export path/i,
  );
  assert.throws(
    () => rewriteExportPaths([{ command: 'file.export', params: { path: 'a//b.glb' } }], '/tmp/w'),
    /Unsafe export path/i,
  );
});

test('SF-B04: isSafeHttpSpecUrl blocks IPv4-mapped IPv6, trailing dots, CGNAT, link-local, and cloud metadata', () => {
  const blocked = [
    'http://[::ffff:127.0.0.1]/admin',
    'http://[::ffff:169.254.169.254]/latest/meta-data',
    'http://localhost./health',
    'http://foo.localhost./x',
    'http://[fe90::1]/spec',
    'http://[fd12:3456::1]/spec',
    'http://100.64.0.1/tailscale',
    'http://100.100.100.200/latest/meta-data',
    'http://metadata.google.internal/computeMetadata/v1/',
    'http://user:pass@example.com/spec.pdf',
  ];
  for (const url of blocked) {
    assert.equal(isSafeHttpSpecUrl(url), false, `expected blocked: ${url}`);
  }
  assert.equal(isSafeHttpSpecUrl('https://www.andersenwindows.com/windows-and-doors/'), true);
});

test('SF-B05 & SF-B07: external userSkusFile isolation, STORAGE_ERROR wrapping, and validateSkuRecord trimming/freezing', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-sf-b05-'));
  try {
    const dataDir = path.join(tmpDir, 'skus');
    fs.mkdirSync(dataDir, { recursive: true });
    const sampleRec = {
      sku: '  TST-TRIM-01  ',
      slug: '  tst-trim-01  ',
      manufacturer: '  TestCo  ',
      series: '  Pro  ',
      name: '  Test Trimmed Window  ',
      trade: 'fenestration',
      retailCategory: '  Windows > Double Hung  ',
      retailChannel: '  Pro Supply  ',
      csiDivision: '  08 50 00  ',
      nominalCallout: '  3050  ',
      specUrl: '   ',
      pascalSkuId: '   ',
      unitOfMeasure: '  ea  ',
      estUnitPriceUsd: 299,
      recipeId: 'window-double-hung',
      params: { win_w: 914, win_h: 1524, jamb_d: 114 },
    };
    const validated = validateSkuRecord(sampleRec);
    assert.equal(validated.sku, 'TST-TRIM-01');
    assert.equal(validated.slug, 'tst-trim-01');
    assert.equal(validated.specUrl, undefined);
    assert.equal(validated.pascalSkuId, undefined);
    assert.equal(Object.isFrozen(validated.params), true);

    assert.throws(
      () => validateSkuRecord({ ...sampleRec, params: [1, 2, 3] }),
      (err) => err instanceof SkuRegistryError && err.statusCode === 400,
    );

    // Seed default user-skus.json inside dataDir AND an external userSkusFile
    fs.writeFileSync(path.join(dataDir, 'user-skus.json'), JSON.stringify([validated]));
    const externalFile = path.join(tmpDir, 'external-user-skus.json');
    fs.writeFileSync(externalFile, JSON.stringify([]));

    // External userSkusFile must NOT leak records from default dataDir/user-skus.json
    const isolated = loadSkuCatalog({ dataDir, userSkusFile: externalFile, reload: true });
    assert.equal(isolated.length, 0);

    // Corrupt JSON file in dataDir must throw SkuRegistryError('STORAGE_ERROR', ..., 500)
    fs.writeFileSync(path.join(dataDir, 'broken.json'), '{not-valid-json');
    assert.throws(
      () => loadSkuCatalog({ dataDir, userSkusFile: externalFile, reload: true }),
      (err) => err instanceof SkuRegistryError && err.code === 'STORAGE_ERROR' && err.statusCode === 500,
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('SF-B06: importSkusFromFile handles UTF-8 BOM, uppercase .CSV, unclosed quotes, negative price, and JSON __rawParamsJson hijack', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-sf-b06-'));
  try {
    const csvPath = path.join(tmpDir, 'EXPORT.CSV');
    const bom = '\uFEFF';
    const csv =
      bom +
      [
        'sku,slug,manufacturer,series,name,trade,retailCategory,retailChannel,csiDivision,nominalCallout,unitOfMeasure,estUnitPriceUsd,recipeId,paramsJson',
        'BOM-OK-01,bom-ok-01,TestCo,Pro,Valid BOM Window,fenestration,Windows > Double Hung,Home Depot,08 50 00,3050,ea,349,window-double-hung,"{""win_w"":914,""win_h"":1524,""jamb_d"":114}"',
        'BOM-UNCLOSED,bom-unclosed,TestCo,Pro,"Unclosed Quote Window,fenestration,Windows > Double Hung,Home Depot,08 50 00,3050,ea,299,window-double-hung,"{}"',
        'BOM-NEG-PRICE,bom-neg-price,TestCo,Pro,Negative Price Window,fenestration,Windows > Double Hung,Home Depot,08 50 00,3050,ea,-15,window-double-hung,"{""win_w"":914,""win_h"":1524,""jamb_d"":114}"',
      ].join('\n');
    fs.writeFileSync(csvPath, csv, 'utf8');

    const { imported, errors } = importSkusFromFile(csvPath);
    assert.equal(imported.length, 1);
    assert.equal(imported[0].sku, 'BOM-OK-01');
    assert.equal(errors.length, 2);
    assert.ok(errors.some((e) => /unclosed/i.test(e.error)));
    assert.ok(errors.some((e) => /estUnitPriceUsd/i.test(e.error)));

    // JSON file with __rawParamsJson property must NOT overwrite params via CSV path
    const jsonPath = path.join(tmpDir, 'HIJACK.JSON');
    fs.writeFileSync(
      jsonPath,
      JSON.stringify([
        {
          sku: 'JSON-OK-01',
          slug: 'json-ok-01',
          manufacturer: 'TestCo',
          series: 'Pro',
          name: 'Safe JSON Window',
          trade: 'fenestration',
          retailCategory: 'Windows > Double Hung',
          retailChannel: 'Pro Supply',
          csiDivision: '08 50 00',
          nominalCallout: '3050',
          unitOfMeasure: 'ea',
          estUnitPriceUsd: 399,
          recipeId: 'window-double-hung',
          params: { win_w: 914, win_h: 1524, jamb_d: 114 },
          __rawParamsJson: '{"win_w":999999}',
        },
      ]),
    );
    const jsonRes = importSkusFromFile(jsonPath);
    assert.equal(jsonRes.errors.length, 0);
    assert.equal(jsonRes.imported.length, 1);
    assert.equal(jsonRes.imported[0].params.win_w, 914);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('SF-B02, SF-B03, SF-B18, SF-O01 & SF-C01: Bridge atomic staging, array rejection, symlink guard, chordMm cache, conflict 409, HEAD /health, and 500 redaction', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-sf-bridge-'));
  const skusDir = path.join(tmpDir, 'skus');
  const customDir = path.join(tmpDir, 'custom');
  const skuDataDir = path.join(tmpDir, 'sku-data');
  const userSkusFile = path.join(skuDataDir, 'user-skus.json');
  const outsideDir = path.join(tmpDir, 'outside');
  fs.mkdirSync(skusDir, { recursive: true });
  fs.mkdirSync(customDir, { recursive: true });
  fs.mkdirSync(skuDataDir, { recursive: true });
  fs.mkdirSync(outsideDir, { recursive: true });

  const originalBytes = Buffer.from('glTF\x02\x00\x00\x00ORIGINAL_VALID');
  const updatedBadBytes = Buffer.from('glTF\x02\x00\x00\x00CORRUPT_STAGED');
  fs.writeFileSync(path.join(outsideDir, 'secret.glb'), originalBytes);
  fs.symlinkSync(path.join(outsideDir, 'secret.glb'), path.join(skusDir, 'escape.glb'));

  let mode = 'ok';
  let releaseSlow = null;
  let forgeCount = 0;

  const mockForge = async ({ slug, outDir, exportStep }) => {
    forgeCount += 1;
    if (mode === 'throw-secret') {
      throw new Error('SECRET_INTERNAL_STACK_TOKEN_XYZ');
    }
    if (mode === 'slow') {
      await new Promise((r) => {
        releaseSlow = r;
      });
    }
    const dst = path.join(outDir, `${slug}.glb`);
    fs.writeFileSync(dst, mode === 'fail-verify' ? updatedBadBytes : originalBytes);
    if (exportStep) {
      fs.writeFileSync(path.join(outDir, `${slug}.step`), 'ISO-10303-21;');
    }
    if (mode === 'fail-verify') {
      return { ok: false, elapsedMs: 5, glbPath: dst, verification: { ok: false, issues: ['triangle budget exceeded'] } };
    }
    return {
      ok: true,
      elapsedMs: 8,
      glbPath: dst,
      verification: {
        ok: true,
        dimensionsMm: [914, 1524, 114],
        glbBytes: originalBytes.byteLength,
        kb: 0.1,
        triangles: 120,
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
    forgeVariant: mockForge,
    attachSignals: false,
  });

  try {
    // HEAD /health and /doctor return 200
    assert.equal((await fetch(`${url}/health`, { method: 'HEAD' })).status, 200);
    assert.equal((await fetch(`${url}/doctor`, { method: 'HEAD' })).status, 200);

    // Symlink escaping skusDir must be rejected with 400 BAD_PATH
    assert.equal((await fetch(`${url}/skus/escape.glb`)).status, 400);

    // JSON array bodies must be rejected with 400 INVALID_JSON
    for (const route of ['/api/forge', '/api/skus/register']) {
      const arrRes = await fetch(`${url}${route}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '[]',
      });
      assert.equal(arrRes.status, 400);
    }

    // Register valid SKU first, then fail overwrite -> original .glb MUST remain untouched!
    const regOk = await fetch(`${url}/api/skus/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: 'ATOMIC-100',
        manufacturer: 'Viega',
        retailChannel: 'Ferguson Plumbing Supply',
        recipeId: 'plumbing-pex-manifold',
      }),
    });
    assert.equal(regOk.status, 200);
    const skuGlbPath = path.join(skusDir, 'sku-atomic-100.glb');
    assert.deepEqual(fs.readFileSync(skuGlbPath), originalBytes);

    mode = 'fail-verify';
    const regFailOverwrite = await fetch(`${url}/api/skus/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: 'ATOMIC-100',
        manufacturer: 'Viega',
        retailChannel: 'Ferguson Plumbing Supply',
        recipeId: 'plumbing-pex-manifold',
        overwrite: true,
      }),
    });
    assert.equal(regFailOverwrite.status, 422);
    assert.deepEqual(fs.readFileSync(skuGlbPath), originalBytes);

    // Failed /api/forge must not leak unverified GLB into customDir
    const forgeFail = await fetch(`${url}/api/forge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipeId: 'window-double-hung', slug: 'never-written' }),
    });
    assert.equal(forgeFail.status, 422);
    assert.equal(fs.existsSync(path.join(customDir, 'never-written.glb')), false);

    // Raw 500 error details must be redacted
    mode = 'throw-secret';
    const forge500 = await fetch(`${url}/api/forge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipeId: 'window-double-hung', slug: 'secret-err-test' }),
    });
    assert.equal(forge500.status, 500);
    const forge500Json = await forge500.json();
    assert.equal(JSON.stringify(forge500Json).includes('SECRET_INTERNAL_STACK_TOKEN_XYZ'), false);

    // chordMm & exportStep cache busting + key-order independent cache hits
    mode = 'ok';
    forgeCount = 0;
    const baseReq = {
      recipeId: 'window-double-hung',
      slug: 'cache-test-win',
      chordMm: 0.5,
      params: { jamb_d: 114, win_h: 1524, win_w: 914 },
    };
    const c1 = await (await fetch(`${url}/api/forge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(baseReq),
    })).json();
    assert.equal(c1.data.cached, false);
    assert.equal(forgeCount, 1);

    // Reversed key order with same chordMm -> cache hit!
    const c2 = await (await fetch(`${url}/api/forge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...baseReq, params: { win_w: 914, win_h: 1524, jamb_d: 114 } }),
    })).json();
    assert.equal(c2.data.cached, true);
    assert.equal(forgeCount, 1);

    // Different chordMm on same slug -> cache MISS!
    const c3 = await (await fetch(`${url}/api/forge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...baseReq, chordMm: 1.0 }),
    })).json();
    assert.equal(c3.data.cached, false);
    assert.equal(forgeCount, 2);

    // Requesting exportStep when .step does not exist -> cache MISS!
    const c4 = await (await fetch(`${url}/api/forge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...baseReq, chordMm: 1.0, exportStep: true }),
    })).json();
    assert.equal(c4.data.cached, false);
    assert.equal(fs.existsSync(path.join(customDir, 'cache-test-win.step')), true);

    // Conflicting concurrent requests on same explicit slug -> 409 SLUG_IN_FLIGHT
    mode = 'slow';
    const slowP = fetch(`${url}/api/forge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipeId: 'window-double-hung', slug: 'race-slug', params: { win_w: 914, win_h: 1524, jamb_d: 114 } }),
    });
    // Yield briefly so first request enters inFlightBySlug
    await new Promise((r) => setTimeout(r, 20));
    const conflictRes = await fetch(`${url}/api/forge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipeId: 'window-double-hung', slug: 'race-slug', params: { win_w: 1067, win_h: 1524, jamb_d: 114 } }),
    });
    assert.equal(conflictRes.status, 409);
    releaseSlow?.();
    const slowRes = await slowP;
    assert.equal(slowRes.status, 200);
  } finally {
    await new Promise((r) => server.close(r));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('SF-B08 & SF-O03: verifyGlbFile catches corrupt GLB payloads cleanly without throwing', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-sf-b08-'));
  try {
    const corruptGlb = path.join(tmpDir, 'corrupt.glb');
    // Valid glTF 2.0 magic + version header, followed by garbage JSON chunk
    const buf = Buffer.alloc(64);
    buf.write('glTF', 0, 'ascii');
    buf.writeUInt32LE(2, 4);
    buf.writeUInt32LE(64, 8);
    buf.writeUInt32LE(44, 12);
    buf.writeUInt32LE(0x4e4f534a, 16); // JSON chunk
    buf.write('{corrupt-json!!!', 20, 'utf8');
    fs.writeFileSync(corruptGlb, buf);

    const rep = await verifyGlbFile(corruptGlb);
    assert.equal(rep.ok, false);
    assert.ok(rep.issues.some((i) => /GLTFLoader parse failed/i.test(i)));
    assert.deepEqual(DEFAULT_GLB_BUDGETS, { maxKb: 100, maxTris: 4000 });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('SF-B09 & SF-O07: buildStudioHtml escapes HTML headers and inline script JSON safely', () => {
  const html = buildStudioHtml({
    count: '1<img src=x onerror=alert(1)>',
    generator: 'forge</script><script>evil()</script>',
    items: [
      {
        slug: 'xss-item',
        name: 'Bad </script><script>alert(1)</script> \u2028\u2029',
        trade: 'plumbing',
        modelPath: './xss item.glb',
        glbBytes: 1024,
        triangles: 12,
        dimensionsMm: [100, 100, 100],
        codeRef: 'TEST',
      },
    ],
  });
  assert.equal(html.includes('<img src=x onerror=alert(1)>'), false);
  assert.equal(html.includes('</script><script>evil()'), false);
  assert.equal(html.includes('</script><script>alert(1)'), false);
  assert.equal(html.includes('\u2028'), false);
  assert.equal(html.includes('\u2029'), false);
  assert.ok(html.includes('\\u003c/script\\u003e'));
});

test('SF-B11 & SF-O08: workshop supports all 9 trades, sanitizes dot filenames, and validates publisher/version', async () => {
  for (const trade of VALID_TRADES) {
    assert.ok(TRADE_LIBRARY_META[trade], `Missing TRADE_LIBRARY_META for ${trade}`);
  }
  assert.equal(cleanPartFilename('..'), 'part');
  assert.equal(cleanCategoryFolder('...'), 'General');
  await assert.rejects(() => buildWorkshopLibraries({ publisher: '../evil', trades: ['plumbing'] }), /Invalid workshop publisher/i);
  await assert.rejects(() => buildWorkshopLibraries({ version: '1.0..0', trades: ['plumbing'] }), /Invalid workshop version/i);
});

test('SF-B12, SF-O06 & SF-C04: pascal-sku-bridge enforces outDir containment, prototype-safe facets, limit: 0, and replaceChildren()', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-sf-b12-'));
  try {
    const mockCatalog = {
      outDir: tmpDir,
      catalogPath: path.join(tmpDir, 'catalog.json'),
      count: 2,
      items: [
        {
          sku: 'ESCAPE-1',
          slug: 'escape-1',
          name: 'Traversal Item',
          manufacturer: 'constructor',
          trade: 'Plumbing',
          retailCategory: 'Pipes > Copper',
          verified: true,
          modelPath: '../../etc/passwd',
          dimensionsMm: [100, 100, 100],
        },
        {
          sku: 'SAFE-1',
          slug: 'safe-1',
          name: 'Safe Item \u2028',
          manufacturer: 'Viega',
          trade: 'plumbing',
          retailCategory: 'Pipes  >  PEX',
          verified: true,
          modelPath: './safe-1.glb',
          dimensionsMm: [100, 100, 100],
        },
      ],
      bySku: new Map(),
      bySlug: new Map(),
      byPascalSkuId: new Map(),
    };
    mockCatalog.bySku.set('escape-1', mockCatalog.items[0]);
    mockCatalog.bySku.set('safe-1', mockCatalog.items[1]);

    assert.throws(() => resolveSkuAsset(mockCatalog, 'ESCAPE-1'), /escapes outDir/i);
    const facets = getCatalogFacets(mockCatalog);
    assert.equal(facets.byManufacturer.constructor, 1);
    assert.equal(facets.byDepartment['Pipes > PEX'], 1);

    assert.deepEqual(searchCatalogSkus(mockCatalog, { limit: 0 }), []);
    assert.equal(searchCatalogSkus(mockCatalog, { trade: 'PLUMBING' }).length, 2);

    const outHtml = path.join(tmpDir, 'browser.html');
    generateSkuBrowserHtml(mockCatalog, outHtml);
    const html = fs.readFileSync(outHtml, 'utf8');
    assert.equal(html.includes('innerHTML'), false);
    assert.ok(html.includes('replaceChildren()'));
    assert.equal(html.includes('\u2028'), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('SF-B13 & SF-O10: MCP forge_list_skus summaryOnly honors filters and schemas include slug pattern & minimums', async () => {
  const buildVariantTool = MCP_TOOLS.find((t) => t.name === 'forge_build_variant');
  assert.equal(buildVariantTool.inputSchema.properties.slug.pattern, '^[a-z0-9][a-z0-9-]{0,63}$');
  const verifyTool = MCP_TOOLS.find((t) => t.name === 'forge_verify_glb');
  assert.equal(verifyTool.inputSchema.properties.maxKb.minimum, 1);
  assert.equal(verifyTool.inputSchema.properties.maxTris.minimum, 1);

  const filteredSummaryRes = await handleForgeMcpTool('forge_list_skus', { trade: 'lighting', summaryOnly: true });
  const filteredSummary = JSON.parse(filteredSummaryRes.content[0].text);
  const allSummary = summarizeSkuCatalog();
  assert.equal(filteredSummary.ok, true);
  assert.ok(filteredSummary.data.totalSkus > 0);
  assert.ok(filteredSummary.data.totalSkus < allSummary.totalSkus);
  assert.deepEqual(Object.keys(filteredSummary.data.byTrade), ['lighting']);
});

test('SF-B14, SF-B15, SF-B16 & SF-O09: duplicate slug guard, trade/recipe cross-check, and CLI validation gates', () => {
  const winRecipe = getRecipe('window-double-hung');
  assert.throws(
    () =>
      compileRecipeBatch(winRecipe, [
        { slug: 'dup-win', name: 'A', params: winRecipe.variants[0].params },
        { slug: 'dup-win', name: 'B', params: winRecipe.variants[0].params },
      ]),
    /Duplicate variant slug/i,
  );
  assert.throws(
    () => resolveRecipeBatches({ trade: 'plumbing', recipeId: 'window-double-hung' }),
    /belongs to trade "fenestration", not "plumbing"/i,
  );

  assert.throws(
    () => execFileSync(process.execPath, [cliBin, 'build', '--params', '{}'], { stdio: 'pipe' }),
    /--params and --slug require --recipe/i,
  );
  assert.throws(
    () => execFileSync(process.execPath, [cliBin, 'build', '--chord', 'not-a-number'], { stdio: 'pipe' }),
    /Invalid --chord/i,
  );
  assert.throws(
    () => execFileSync(process.execPath, [cliBin, 'serve', '--port', '99999'], { stdio: 'pipe' }),
    /Invalid --port/i,
  );

  // CLI verify rejects escaping modelPath in catalog.json
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-sf-cli-verify-'));
  try {
    fs.writeFileSync(
      path.join(tmpDir, 'catalog.json'),
      JSON.stringify({ items: [{ slug: 'evil', modelPath: '../../etc/passwd' }] }),
    );
    assert.throws(
      () => execFileSync(process.execPath, [cliBin, 'verify', '--out', tmpDir], { stdio: 'pipe' }),
      /escapes outDir/i,
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // CLI version matches PACKAGE_VERSION
  const verOut = execFileSync(process.execPath, [cliBin, '--version'], { encoding: 'utf8' });
  assert.ok(verOut.includes(PACKAGE_VERSION));
});
