/**
 * @module pascal-sku-bridge
 * @description Zero-dependency Pascal Editor & Three.js bridge for the built real-world SKU
 * B-rep `.glb` catalog (`out/skus/catalog.json`). Provides faceted search, `pascalSkuId`
 * reverse lookup, meter-scale placement bounds, and an offline interactive HTML SKU Explorer.
 */

import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_SKU_OUT_DIR } from './sku-registry.js';

/**
 * Load a built SKU catalog manifest (`catalog.json`) and attach O(1) lookup maps.
 * @param {string} [outDir]
 */
export function loadBuiltSkuCatalog(outDir = DEFAULT_SKU_OUT_DIR) {
  const catalogPath = path.join(path.resolve(outDir), 'catalog.json');
  if (!fs.existsSync(catalogPath)) {
    throw new Error(`Built SKU catalog not found at "${catalogPath}". Run "npm run build:skus" first.`);
  }
  const raw = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const items = Array.isArray(raw.items) ? raw.items : [];
  const bySku = new Map();
  const bySlug = new Map();
  const byPascalSkuId = new Map();

  for (const item of items) {
    if (item.sku) bySku.set(item.sku.toLowerCase(), item);
    if (item.slug) bySlug.set(item.slug.toLowerCase(), item);
    if (item.pascalSkuId) {
      const k = item.pascalSkuId.toLowerCase();
      if (!byPascalSkuId.has(k)) byPascalSkuId.set(k, []);
      byPascalSkuId.get(k).push(item);
    }
  }

  return {
    outDir: path.resolve(outDir),
    catalogPath,
    version: raw.version ?? 1,
    license: raw.license ?? 'MIT',
    generator: raw.generator ?? 'solidcraft-glb-forge',
    count: items.length,
    items,
    bySku,
    bySlug,
    byPascalSkuId,
  };
}

/**
 * Search and filter built real-world SKU assets across all facets.
 * @param {ReturnType<typeof loadBuiltSkuCatalog>} catalog
 * @param {{
 *   query?: string,
 *   trade?: string,
 *   manufacturer?: string,
 *   department?: string,
 *   csiPrefix?: string,
 *   pascalSkuId?: string,
 *   maxPriceUsd?: number,
 *   verifiedOnly?: boolean,
 *   limit?: number,
 * }} [filter]
 */
export function searchCatalogSkus(catalog, filter = {}) {
  let list = filter.pascalSkuId
    ? catalog.byPascalSkuId.get(String(filter.pascalSkuId).toLowerCase()) || []
    : catalog.items;

  if (filter.verifiedOnly !== false) {
    list = list.filter((it) => it.verified === true);
  }
  if (filter.trade) {
    const t = String(filter.trade).trim().toLowerCase();
    list = list.filter((it) => String(it.trade || '').toLowerCase() === t);
  }
  if (filter.manufacturer) {
    const m = String(filter.manufacturer).toLowerCase();
    list = list.filter((it) => String(it.manufacturer || '').toLowerCase().includes(m));
  }
  if (filter.department) {
    const d = String(filter.department).toLowerCase();
    list = list.filter((it) => String(it.retailCategory || '').toLowerCase().includes(d));
  }
  if (filter.csiPrefix) {
    const pfx = String(filter.csiPrefix).trim();
    list = list.filter((it) => String(it.csiDivision || '').startsWith(pfx));
  }
  if (typeof filter.maxPriceUsd === 'number' && Number.isFinite(filter.maxPriceUsd)) {
    list = list.filter((it) => typeof it.estUnitPriceUsd === 'number' && it.estUnitPriceUsd <= filter.maxPriceUsd);
  }
  if (filter.query) {
    const tokens = String(filter.query)
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    list = list.filter((it) => {
      const hay = [
        it.sku,
        it.slug,
        it.name,
        it.manufacturer,
        it.series,
        it.nominalCallout,
        it.retailCategory,
        it.csiDivision,
        it.pascalSkuId || '',
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    });
  }

  if (typeof filter.limit === 'number' && Number.isFinite(filter.limit)) {
    if (filter.limit <= 0) return [];
    return list.slice(0, Math.floor(filter.limit));
  }
  return [...list];
}

/**
 * Compute aggregate facet counts for UI filter sidebars and telemetry.
 * @param {ReturnType<typeof loadBuiltSkuCatalog>} catalog
 */
export function getCatalogFacets(catalog) {
  const byTrade = Object.create(null);
  const byManufacturer = Object.create(null);
  const byDepartment = Object.create(null);
  let totalBytes = 0;
  let verifiedCount = 0;
  let pascalLinkedCount = 0;

  for (const it of catalog.items) {
    if (it.trade) {
      byTrade[it.trade] = (byTrade[it.trade] || 0) + 1;
    }
    if (it.manufacturer) {
      byManufacturer[it.manufacturer] = (byManufacturer[it.manufacturer] || 0) + 1;
    }
    if (it.retailCategory) {
      const top = it.retailCategory
        .split('>')
        .slice(0, 2)
        .map((s) => s.trim())
        .filter(Boolean)
        .join(' > ');
      if (top) {
        byDepartment[top] = (byDepartment[top] || 0) + 1;
      }
    }
    totalBytes += Number(it.glbBytes || 0);
    if (it.verified) verifiedCount += 1;
    if (it.pascalSkuId) pascalLinkedCount += 1;
  }

  return {
    totalSkus: catalog.count,
    verifiedCount,
    manufacturersCount: Object.keys(byManufacturer).length,
    pascalLinkedCount,
    totalKb: Number((totalBytes / 1024).toFixed(1)),
    byTrade: { ...byTrade },
    byManufacturer: { ...byManufacturer },
    byDepartment: { ...byDepartment },
  };
}

function resolveContainedAssetPath(baseDir, rawRel, label) {
  if (typeof rawRel !== 'string' || !rawRel.trim() || rawRel.includes('\0') || rawRel.includes('\\')) {
    throw new Error(`Unsafe ${label} path "${String(rawRel)}" in catalog manifest`);
  }
  const resolvedBase = path.resolve(baseDir);
  const cleaned = rawRel.replace(/^\.\//, '');
  const full = path.resolve(resolvedBase, cleaned);
  const rel = path.relative(resolvedBase, full);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Catalog ${label} path "${rawRel}" escapes outDir "${resolvedBase}"`);
  }
  return full;
}

/**
 * Resolve verified disk paths and Three.js world-meter placement bounds for one SKU.
 * @param {ReturnType<typeof loadBuiltSkuCatalog>} catalog
 * @param {string} skuOrSlug
 */
export function resolveSkuAsset(catalog, skuOrSlug) {
  const needle = String(skuOrSlug || '').trim().toLowerCase();
  const item = catalog.bySku.get(needle) || catalog.bySlug.get(needle);
  if (!item) {
    throw new Error(`SKU "${skuOrSlug}" not found in built catalog at ${catalog.catalogPath}`);
  }
  const glbPath = resolveContainedAssetPath(catalog.outDir, item.modelPath, 'modelPath');
  const stepPath = item.stepPath
    ? resolveContainedAssetPath(catalog.outDir, item.stepPath, 'stepPath')
    : null;
  const [wMm, hMm, dMm] = item.dimensionsMm || [0, 0, 0];
  return {
    ...item,
    glbPath,
    stepPath,
    existsOnDisk: fs.existsSync(glbPath),
    dimensionsMeters: [
      Number((wMm / 1000).toFixed(4)),
      Number((hMm / 1000).toFixed(4)),
      Number((dMm / 1000).toFixed(4)),
    ],
  };
}

/**
 * Escape string safely for embedding inside an inline HTML <script type="application/json"> tag.
 * @param {unknown} obj
 */
function safeJsonForHtml(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * Generate a self-contained offline interactive HTML SKU Explorer (`out/skus/browser.html`)
 * for browsing, filtering, and copying any real-world Home Depot / manufacturer SKU.
 *
 * @param {ReturnType<typeof loadBuiltSkuCatalog>} catalog
 * @param {string} [outFile]
 */
export function generateSkuBrowserHtml(catalog, outFile) {
  const dst = outFile ? path.resolve(outFile) : path.join(catalog.outDir, 'browser.html');
  const facets = getCatalogFacets(catalog);
  const compactItems = catalog.items.map((it) => ({
    sku: it.sku,
    slug: it.slug,
    name: it.name,
    manufacturer: it.manufacturer,
    series: it.series,
    trade: it.trade,
    retailCategory: it.retailCategory,
    csiDivision: it.csiDivision,
    nominalCallout: it.nominalCallout,
    pascalSkuId: it.pascalSkuId || '',
    specUrl: it.specUrl || '',
    unitOfMeasure: it.unitOfMeasure,
    estUnitPriceUsd: it.estUnitPriceUsd,
    dimensionsMm: it.dimensionsMm,
    kb: Number(((it.glbBytes || 0) / 1024).toFixed(1)),
    triangles: it.triangles || 0,
    modelPath: it.modelPath,
  }));

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>SolidCraft GLB Forge — ${facets.totalSkus} Real-World Manufacturer SKUs</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #0b1120; color: #e2e8f0; }
  header { padding: 20px 28px; border-bottom: 1px solid #1e293b; background: #0f172a; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; align-items: baseline; }
  h1 { margin: 0; font-size: 20px; color: #f8fafc; }
  .stats { font-size: 13px; color: #94a3b8; }
  .controls { padding: 16px 28px; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; background: #0b1120; position: sticky; top: 0; z-index: 10; border-bottom: 1px solid #1e293b; }
  input, select { background: #1e293b; color: #f8fafc; border: 1px solid #334155; border-radius: 8px; padding: 8px 12px; font-size: 13px; }
  input { min-width: 280px; flex: 1; }
  .pills { display: flex; flex-wrap: wrap; gap: 6px; padding: 10px 28px 0; }
  .pill { border: 1px solid #334155; background: #1e293b; color: #cbd5e1; border-radius: 999px; padding: 4px 12px; font-size: 12px; cursor: pointer; text-transform: uppercase; letter-spacing: 0.04em; }
  .pill.active { background: #2563eb; border-color: #3b82f6; color: #fff; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(310px, 1fr)); gap: 12px; padding: 18px 28px 40px; }
  .card { background: #172033; border: 1px solid #1e293b; border-radius: 10px; padding: 14px; display: flex; flex-direction: column; gap: 6px; }
  .top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .sku { font-family: ui-monospace, monospace; font-size: 12px; font-weight: 700; color: #38bdf8; cursor: pointer; }
  .price { font-weight: 700; color: #4ade80; font-size: 13px; }
  .name { font-size: 13px; font-weight: 600; color: #f8fafc; line-height: 1.3; }
  .meta { font-size: 11.5px; color: #94a3b8; display: flex; flex-wrap: wrap; gap: 6px; }
  .badge { padding: 2px 6px; border-radius: 4px; background: #1e293b; color: #cbd5e1; font-size: 10.5px; }
  .badge.pascal { background: rgba(168,85,247,0.2); color: #d8b4fe; }
  .card.highlight { border-color: #38bdf8; box-shadow: 0 0 0 2px rgba(56,189,248,0.35); }
  .spec-link { font-size: 11.5px; color: #38bdf8; text-decoration: none; margin-top: 2px; display: inline-block; }
  .spec-link:hover { text-decoration: underline; }
</style>
</head>
<body>
<header>
  <h1>SolidCraft GLB Forge — Real-World Home Depot &amp; Pro SKU Explorer</h1>
  <div class="stats">${facets.verifiedCount}/${facets.totalSkus} verified MIT .glb assets · ${facets.manufacturersCount} brands · ${facets.totalKb} KB total</div>
</header>
<div class="controls">
  <input id="q" type="search" placeholder="Search SKU, brand, window size (3050), Clopay, Trex, Tesla, HardiePlank, CSI..." />
  <select id="mfr"><option value="">All Manufacturers (${facets.manufacturersCount})</option></select>
  <span id="shown" class="stats"></span>
</div>
<div id="pills" class="pills"></div>
<div id="grid" class="grid"></div>
<script id="sku-data" type="application/json">${safeJsonForHtml(compactItems)}</script>
<script>
const ITEMS = JSON.parse(document.getElementById('sku-data').textContent);
const qEl = document.getElementById('q');
const mfrEl = document.getElementById('mfr');
const pillsEl = document.getElementById('pills');
const gridEl = document.getElementById('grid');
const shownEl = document.getElementById('shown');
let activeTrade = '';

const trades = [...new Set(ITEMS.map(i => i.trade).filter(Boolean))].sort();
const mfrs = [...new Set(ITEMS.map(i => i.manufacturer).filter(Boolean))].sort();
for (const m of mfrs) {
  const opt = document.createElement('option');
  opt.value = m;
  opt.textContent = m;
  mfrEl.appendChild(opt);
}

function renderPills() {
  pillsEl.replaceChildren();
  for (const t of ['', ...trades]) {
    const btn = document.createElement('button');
    btn.className = 'pill' + (activeTrade === t ? ' active' : '');
    const count = t ? ITEMS.filter(i => i.trade === t).length : ITEMS.length;
    btn.textContent = (t || 'ALL') + ' (' + count + ')';
    btn.onclick = () => { activeTrade = t; renderPills(); renderGrid(); };
    pillsEl.appendChild(btn);
  }
}

function renderGrid() {
  const tokens = qEl.value.trim().toLowerCase().split(/\\s+/).filter(Boolean);
  const mfr = mfrEl.value;
  const filtered = ITEMS.filter(it => {
    if (activeTrade && it.trade !== activeTrade) return false;
    if (mfr && it.manufacturer !== mfr) return false;
    if (tokens.length > 0) {
      const hay = [it.sku, it.slug, it.name, it.manufacturer, it.series, it.nominalCallout, it.retailCategory, it.csiDivision, it.pascalSkuId].filter(Boolean).join(' ').toLowerCase();
      if (!tokens.every(tok => hay.includes(tok))) return false;
    }
    return true;
  });
  const MAX_CARDS = 300;
  shownEl.textContent = filtered.length > MAX_CARDS
    ? ('Showing first ' + MAX_CARDS + ' of ' + filtered.length + ' matching SKUs (' + ITEMS.length + ' total — refine search)')
    : (filtered.length + ' / ' + ITEMS.length + ' SKUs shown');
  gridEl.replaceChildren();
  const frag = document.createDocumentFragment();
  for (const it of filtered.slice(0, MAX_CARDS)) {
    const card = document.createElement('div');
    card.className = 'card';

    const top = document.createElement('div');
    top.className = 'top';
    const skuSpan = document.createElement('span');
    skuSpan.className = 'sku';
    skuSpan.title = 'Click to copy SKU';
    skuSpan.textContent = String(it.sku ?? '');
    skuSpan.onclick = () => navigator.clipboard?.writeText(String(it.sku ?? ''));
    const priceSpan = document.createElement('span');
    priceSpan.className = 'price';
    priceSpan.textContent = '$' + String(it.estUnitPriceUsd ?? 0) + '/' + String(it.unitOfMeasure ?? 'ea');
    top.appendChild(skuSpan);
    top.appendChild(priceSpan);

    const nameEl = document.createElement('div');
    nameEl.className = 'name';
    nameEl.textContent = String(it.name ?? '');

    const meta1 = document.createElement('div');
    meta1.className = 'meta';
    const addBadge = (text, extraClass) => {
      const b = document.createElement('span');
      b.className = extraClass ? 'badge ' + extraClass : 'badge';
      b.textContent = text;
      meta1.appendChild(b);
    };
    addBadge(String(it.trade ?? '').toUpperCase());
    addBadge('CSI ' + String(it.csiDivision ?? ''));
    addBadge((Array.isArray(it.dimensionsMm) ? it.dimensionsMm.join('×') : '') + ' mm');
    addBadge(String(it.kb ?? 0) + ' KB · ' + String(it.triangles ?? 0) + ' tris');
    if (it.pascalSkuId) addBadge('pascal:' + String(it.pascalSkuId), 'pascal');

    const meta2 = document.createElement('div');
    meta2.className = 'meta';
    meta2.textContent = String(it.manufacturer ?? '') + ' · ' + String(it.retailCategory ?? '');

    card.appendChild(top);
    card.appendChild(nameEl);
    card.appendChild(meta1);
    card.appendChild(meta2);
    if (it.specUrl && /^https?:\\/\\//i.test(String(it.specUrl))) {
      const a = document.createElement('a');
      a.className = 'spec-link';
      a.href = String(it.specUrl);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = 'Manufacturer / Retailer Spec Sheet ↗';
      card.appendChild(a);
    }
    if (targetSkuLower && String(it.sku ?? '').toLowerCase() === targetSkuLower) {
      card.classList.add('highlight');
    }
    frag.appendChild(card);
  }
  gridEl.appendChild(frag);
}

let targetSkuLower = '';
function syncHashQuery() {
  const rawHash = decodeURIComponent((location.hash || '').replace(/^#/, '')).trim();
  const params = new URLSearchParams(location.search || '');
  const fromHash = rawHash.startsWith('sku=') ? rawHash.slice(4).trim() : rawHash;
  const skuParam = (params.get('sku') || fromHash || '').trim();
  if (skuParam) {
    targetSkuLower = skuParam.toLowerCase();
    qEl.value = skuParam;
  }
}

qEl.addEventListener('input', () => { targetSkuLower = ''; renderGrid(); });
mfrEl.addEventListener('change', renderGrid);
window.addEventListener('hashchange', () => { syncHashQuery(); renderGrid(); });
syncHashQuery();
renderPills();
renderGrid();
</script>
</body>
</html>
`;

  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, html);
  return { browserPath: dst, totalSkus: facets.totalSkus, bytes: Buffer.byteLength(html, 'utf8') };
}
