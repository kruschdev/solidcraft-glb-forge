import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { MCP_TOOLS } from '../src/mcp.js';
import { generateSkuBrowserHtml, loadBuiltSkuCatalog } from '../src/pascal-sku-bridge.js';
import { getSolidcraftVersion, rewriteExportPaths } from '../src/runner.js';
import { buildSkuCatalog, importSkusFromFile } from '../src/sku-registry.js';

test('BUG-01: offline SKU explorer HTML does not use innerHTML for dynamic SKU cards', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-browser-xss-'));
  try {
    const outPath = path.join(tmpDir, 'browser.html');
    let catalog;
    try {
      catalog = loadBuiltSkuCatalog();
    } catch {
      catalog = {
        skus: [
          {
            sku: 'TST-XSS-01',
            slug: 'tst-xss-01',
            manufacturer: 'TestCo',
            series: 'Pro',
            name: 'Test <img src=x onerror=alert(1)> Door',
            trade: 'fenestration',
            retailCategory: 'Doors',
            retailChannel: 'Pro Supply',
            csiDivision: '08 36 13',
            nominalCallout: '11x8',
            unitOfMeasure: 'ea',
            estUnitPriceUsd: 1999,
            dimensionsMm: [3450, 2400, 212],
            glbPath: 'tst-xss-01.glb',
            sizeKb: 42.1,
            triangles: 320,
          },
        ],
      };
    }
    const res = generateSkuBrowserHtml(catalog, outPath);
    assert.ok(fs.existsSync(res.browserPath));
    const html = fs.readFileSync(res.browserPath, 'utf8');
    assert.equal(html.includes('card.innerHTML'), false);
    assert.ok(html.includes('skuSpan.textContent'));
    assert.ok(html.includes('meta2.textContent'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('BUG-07: CSV importer blocks prototype keys, isolates bad paramsJson per row, and rejects duplicate SKU/slug', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-csv-import-'));
  try {
    const csvPath = path.join(tmpDir, 'skus.csv');
    const csv = [
      'sku,slug,manufacturer,series,name,trade,retailCategory,retailChannel,csiDivision,nominalCallout,unitOfMeasure,estUnitPriceUsd,recipeId,paramsJson,__proto__,constructor',
      'TST-OK-01,tst-ok-01,TestCo,Pro,Test Window 1,fenestration,Windows > Double Hung,Home Depot,08 50 00,3050,ea,299,window-double-hung,"{""win_w"":914,""win_h"":1524,""jamb_d"":114}",polluted,polluted',
      'TST-BAD-JSON,tst-bad-json,TestCo,Pro,Bad JSON Row,fenestration,Windows > Double Hung,Home Depot,08 50 00,3050,ea,299,window-double-hung,"{not-valid-json}",x,y',
      'TST-OK-01,tst-ok-dup,TestCo,Pro,Duplicate SKU Row,fenestration,Windows > Double Hung,Home Depot,08 50 00,3050,ea,299,window-double-hung,"{""win_w"":914,""win_h"":1524,""jamb_d"":114}",x,y',
      'TST-OK-02,tst-ok-01,TestCo,Pro,Duplicate Slug Row,fenestration,Windows > Double Hung,Home Depot,08 50 00,3050,ea,299,window-double-hung,"{""win_w"":914,""win_h"":1524,""jamb_d"":114}",x,y',
    ].join('\n');
    fs.writeFileSync(csvPath, csv);

    const { imported, errors } = importSkusFromFile(csvPath);
    assert.equal(imported.length, 1);
    assert.equal(imported[0].sku, 'TST-OK-01');
    assert.equal(errors.length, 3);
    assert.ok(errors.some((e) => e.sku === 'TST-BAD-JSON'));
    assert.ok(errors.some((e) => /Duplicate SKU/i.test(e.error)));
    assert.ok(errors.some((e) => /Duplicate slug/i.test(e.error)));
    assert.equal(({}).polluted, undefined);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('BUG-07: buildSkuCatalog rejects duplicate slugs in custom skus array', async () => {
  const dup = {
    sku: 'TST-DUP-1',
    slug: 'same-slug',
    manufacturer: 'TestCo',
    series: 'Pro',
    name: 'Dup 1',
    trade: 'fenestration',
    retailCategory: 'Windows',
    retailChannel: 'Home Depot',
    csiDivision: '08 50 00',
    nominalCallout: '3050',
    unitOfMeasure: 'ea',
    estUnitPriceUsd: 199,
    recipeId: 'window-double-hung',
    params: { win_w: 914, win_h: 1524, jamb_d: 114 },
  };
  await assert.rejects(
    () =>
      buildSkuCatalog({
        skus: [dup, { ...dup, sku: 'TST-DUP-2' }],
        outDir: path.join(os.tmpdir(), 'sc-dup-unused'),
      }),
    /Duplicate slug/i,
  );
});

test('BUG-09: runner rejects shell metacharacters in export paths and leading-dash sshHost', async () => {
  assert.throws(
    () =>
      rewriteExportPaths(
        [{ command: 'file.export', params: { path: 'a/$(whoami)/b.glb' } }],
        '/tmp/work',
      ),
    /Unsafe export path/i,
  );
  assert.throws(
    () =>
      rewriteExportPaths(
        [{ command: 'file.export', params: { path: 'a";rm -rf /;.glb' } }],
        '/tmp/work',
      ),
    /Unsafe export path/i,
  );
  await assert.rejects(
    () => getSolidcraftVersion({ sshHost: '-oProxyCommand=id' }),
    /Unsafe sshHost/i,
  );
});

test('CON-02: forge_list_recipes MCP description lists all 9 trades', () => {
  const tool = MCP_TOOLS.find((t) => t.name === 'forge_list_recipes');
  assert.ok(tool);
  assert.ok(tool.description.includes('all 9 Pascal trades'));
  assert.ok(tool.description.includes('lighting'));
});
