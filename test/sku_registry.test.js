import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { startForgeMcpServer } from '../src/mcp.js';
import {
  generateSkuBrowserHtml,
  getCatalogFacets,
  loadBuiltSkuCatalog,
  resolveSkuAsset,
  searchCatalogSkus,
} from '../src/pascal-sku-bridge.js';
import {
  compileSkuChunk,
  DEFAULT_SKU_OUT_DIR,
  getSku,
  importSkusFromFile,
  listSkus,
  loadSkuCatalog,
  summarizeSkuCatalog,
} from '../src/sku-registry.js';

test('real-world SKU catalog loads 600+ valid manufacturer SKUs across all 9 trades', () => {
  const all = loadSkuCatalog({ reload: true });
  assert.ok(all.length >= 600, `Expected >=600 real SKUs, got ${all.length}`);

  const summary = summarizeSkuCatalog();
  assert.equal(summary.totalSkus, all.length);
  assert.ok(summary.manufacturersCount >= 100, `Expected >=100 manufacturers, got ${summary.manufacturersCount}`);
  assert.ok(summary.pascalLinkedCount >= 75, `Expected >=75 pascal-plugin-surfaces links, got ${summary.pascalLinkedCount}`);

  assert.deepEqual(
    Object.keys(summary.byTrade).sort(),
    ['electrical', 'fenestration', 'fixtures', 'hvac', 'lighting', 'outdoor', 'plumbing', 'structural', 'surfaces'],
  );

  const tw3050 = getSku('AND-400-TW3050');
  assert.equal(tw3050.manufacturer, 'Andersen');
  assert.equal(tw3050.recipeId, 'window-double-hung');
  assert.equal(tw3050.params.win_w, 914);
  assert.equal(tw3050.params.win_h, 1524);

  const clopay16x7 = getSku('CLO-GD40-1607');
  assert.equal(clopay16x7.manufacturer, 'Clopay');
  assert.equal(clopay16x7.params.door_w, 4877);

  const hb36 = getSku('HB-B36-SHK');
  assert.equal(hb36.manufacturer, 'Hampton Bay');
  assert.equal(hb36.trade, 'fixtures');
  assert.equal(hb36.params.cab_w, 914);

  const kohlerToilet = getSku('KOH-K3999-EL');
  assert.equal(kohlerToilet.manufacturer, 'Kohler');
  assert.equal(kohlerToilet.recipeId, 'fixture-toilet-two-piece');

  const teslaEv = getSku('TSL-WC-GEN3-48A');
  assert.equal(teslaEv.manufacturer, 'Tesla');
  assert.equal(teslaEv.trade, 'lighting');

  const yardistry = getSku('YRD-PRG-12X10');
  assert.equal(yardistry.manufacturer, 'Yardistry');
  assert.equal(yardistry.trade, 'outdoor');
});

test('compileSkuChunk batches multiple SKUs with file.new boundaries', () => {
  const subset = listSkus({ manufacturer: 'Andersen' }).slice(0, 4);
  assert.equal(subset.length, 4);
  const { commands, resolved } = compileSkuChunk(subset);
  assert.equal(resolved.length, 4);
  const fileNewCount = commands.filter((c) => c.command === 'file.new').length;
  assert.equal(fileNewCount, 3);
  const exportCount = commands.filter((c) => c.command === 'file.export').length;
  assert.equal(exportCount, 4);
});

test('importSkusFromFile validates CSV spreadsheets cleanly and surfaces row errors', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-sku-csv-'));
  try {
    const csvPath = path.join(tmpDir, 'homedepot-bom.csv');
    fs.writeFileSync(
      csvPath,
      [
        'sku,manufacturer,series,name,trade,retailCategory,retailChannel,csiDivision,nominalCallout,unitOfMeasure,estUnitPriceUsd,recipeId,paramsJson',
        'HD-CUST-3050,JELD-WEN,V-2500,"JELD-WEN 36x60 Custom Window",fenestration,"Doors & Windows > Windows","Home Depot Pro",08 53 13,"36x60",ea,349,window-double-hung,"{""win_w"":914,""win_h"":1524,""jamb_d"":114}"',
        'HD-BAD-01,BadCo,X,"Out-of-range Door",fenestration,"Doors","Home Depot",08 14 16,"Bad",ea,99,door-interior-6panel,"{""door_w"":100,""door_h"":2032,""jamb_d"":115}"',
      ].join('\n'),
    );
    const { imported, errors } = importSkusFromFile(csvPath);
    assert.equal(imported.length, 1);
    assert.equal(imported[0].sku, 'HD-CUST-3050');
    assert.equal(imported[0].slug, 'sku-hd-cust-3050');
    assert.equal(errors.length, 1);
    assert.equal(errors[0].sku, 'HD-BAD-01');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('MCP forge_list_skus searches by manufacturer and supports summaryOnly', async () => {
  const handle = await startForgeMcpServer({ connect: false });
  const sumRes = await handle.callTool({
    params: { name: 'forge_list_skus', arguments: { summaryOnly: true } },
  });
  assert.notEqual(sumRes.isError, true);
  const sumPayload = JSON.parse(sumRes.content[0].text);
  assert.equal(sumPayload.ok, true);
  assert.ok(sumPayload.data.totalSkus >= 150);

  const clopayRes = await handle.callTool({
    params: { name: 'forge_list_skus', arguments: { manufacturer: 'Clopay' } },
  });
  const clopayPayload = JSON.parse(clopayRes.content[0].text);
  assert.equal(clopayPayload.ok, true);
  assert.ok(clopayPayload.data.count >= 10);
});

test('pascal-sku-bridge loads built 600+ SKU catalog, searches facets, resolves disk GLBs & emits HTML browser', () => {
  const catalogPath = path.join(DEFAULT_SKU_OUT_DIR, 'catalog.json');
  if (!fs.existsSync(catalogPath)) return;

  const catalog = loadBuiltSkuCatalog(DEFAULT_SKU_OUT_DIR);
  const facets = getCatalogFacets(catalog);
  assert.ok(facets.totalSkus >= 600);
  assert.equal(facets.verifiedCount, facets.totalSkus);

  const hardieHits = searchCatalogSkus(catalog, { pascalSkuId: 'sd-hardie-plank' });
  assert.ok(hardieHits.length >= 5);

  const evHits = searchCatalogSkus(catalog, { trade: 'lighting', query: '48A EV' });
  assert.ok(evHits.length >= 8);

  const resolved = resolveSkuAsset(catalog, 'TSL-WC-GEN3-48A');
  assert.equal(resolved.existsOnDisk, true);
  assert.equal(resolved.dimensionsMeters.length, 3);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-browser-'));
  try {
    const htmlRes = generateSkuBrowserHtml(catalog, path.join(tmpDir, 'browser.html'));
    assert.equal(htmlRes.totalSkus, facets.totalSkus);
    assert.ok(fs.existsSync(htmlRes.browserPath));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
