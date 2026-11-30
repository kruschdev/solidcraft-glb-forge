#!/usr/bin/env node
/**
 * @module cli
 * @description CLI entrypoint for `solidcraft-glb-forge` built on `@krusch/toolkit/cli`.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineCli } from '@krusch/toolkit/cli';
import {
  DEFAULT_BRIDGE_HOST,
  DEFAULT_BRIDGE_PORT,
  DEFAULT_CUSTOM_OUT_DIR,
  startForgeBridgeServer,
} from '../src/bridge-server.js';
import { buildCatalog, buildSingleVariant, DEFAULT_OUT_DIR } from '../src/catalog.js';
import { startForgeMcpServer } from '../src/mcp.js';
import { generateSkuBrowserHtml, loadBuiltSkuCatalog } from '../src/pascal-sku-bridge.js';
import { listRecipes } from '../src/recipes/index.js';
import { renderContactSheet } from '../src/renderer.js';
import { PACKAGE_VERSION, VALID_TRADES } from '../src/schema.js';
import {
  buildSkuCatalog,
  DEFAULT_SKU_OUT_DIR,
  importSkusFromFile,
  listSkus,
  summarizeSkuCatalog,
} from '../src/sku-registry.js';
import { verifyGlbFile } from '../src/verifier.js';
import { buildWorkshopLibraries, DEFAULT_WORKSHOP_DIR } from '../src/workshop.js';

const pkgRoot = fileURLToPath(new URL('..', import.meta.url));
const TRADES_LIST = VALID_TRADES.join('|');

function parseFiniteIntOption(raw, label, min, max, fallback) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`Invalid --${label} "${raw}": must be an integer between ${min} and ${max}`);
  }
  return n;
}

function parseChordOption(raw) {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0.05 || n > 10) {
    throw new Error(`Invalid --chord "${raw}": must be a finite number between 0.05 and 10`);
  }
  return n;
}

const cli = defineCli({
  name: 'solidcraft-glb-forge',
  version: PACKAGE_VERSION,
  description: 'Parametric B-rep CAD-to-GLB forge, Real-World SKU registry, Three.js GLTFLoader verifier, studio renderer & MCP server',
  commands: {
    provision: {
      description: 'Install & verify pinned solidcraft-cli v0.51.1 (local or via SOLIDCRAFT_SSH_HOST)',
      run({ io }) {
        const script = path.join(pkgRoot, 'scripts', 'provision-solidcraft-cli.sh');
        const out = execFileSync('bash', [script], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
        io.stdout(out.trim());
      },
    },
    list: {
      description: 'List all parametric CAD recipes and variants',
      options: {
        trade: { type: 'string', description: `Filter by trade (${TRADES_LIST})` },
        json: { type: 'boolean', default: false, description: 'Emit raw JSON' },
      },
      run({ values, io }) {
        const recipes = listRecipes(values.trade);
        if (values.json) {
          io.stdout(JSON.stringify(recipes, null, 2));
          return;
        }
        for (const r of recipes) {
          io.stdout(`[${r.trade}] ${r.id} (${r.variants.length} variants, chord=${r.defaultChordMm}mm, ${r.codeRef})`);
          for (const v of r.variants) {
            io.stdout(`  - ${v.slug}: ${v.name}`);
          }
        }
      },
    },
    build: {
      description: 'Build parametric .glb (+ optional .step) catalog or single variant',
      options: {
        all: { type: 'boolean', default: false, description: `Build all ${VALID_TRADES.length} trades` },
        trade: { type: 'string', description: `Filter by trade (${TRADES_LIST})` },
        recipe: { type: 'string', description: 'Single recipe ID' },
        slug: { type: 'string', description: 'Custom slug (single-variant override mode; requires --recipe)' },
        params: { type: 'string', description: 'JSON object of numeric parameter overrides (requires --recipe)' },
        chord: { type: 'string', description: 'Override chord tolerance in mm (0.05..10)' },
        step: { type: 'boolean', default: false, description: 'Also export ISO 10303-21 .step files' },
        out: { type: 'string', description: 'Output directory (default out/cad)' },
      },
      async run({ values, io }) {
        const outDir = values.out ? path.resolve(values.out) : DEFAULT_OUT_DIR;
        const chordMm = parseChordOption(values.chord);

        if ((values.params || values.slug) && !values.recipe) {
          throw new Error('--params and --slug require --recipe <recipeId>');
        }

        if (values.recipe && (values.params || values.slug)) {
          let parsedParams = {};
          if (values.params) {
            try {
              parsedParams = JSON.parse(values.params);
            } catch (err) {
              throw new Error(`Invalid --params JSON: ${err instanceof Error ? err.message : String(err)}`);
            }
            if (!parsedParams || typeof parsedParams !== 'object' || Array.isArray(parsedParams)) {
              throw new Error('Invalid --params JSON: must decode to a plain key-value object');
            }
          }
          const res = await buildSingleVariant({
            recipeId: values.recipe,
            slug: values.slug,
            params: parsedParams,
            chordMm,
            exportStep: Boolean(values.step),
            outDir,
          });
          io.stdout(JSON.stringify(res, null, 2));
          if (!res.ok) process.exitCode = 1;
          return;
        }

        const res = await buildCatalog({
          trade: values.trade,
          recipeId: values.recipe,
          exportStep: Boolean(values.step),
          chordMmOverride: chordMm,
          outDir,
          onProgress: (line) => io.stdout(line),
        });
        io.stdout(
          `\nSummary: ${res.passed}/${res.count} verified (${res.totalKb} KB total, ${res.elapsedMs} ms) -> ${res.catalogPath}`,
        );
        if (!res.ok) {
          io.stderr(JSON.stringify(res.failures, null, 2));
          process.exitCode = 1;
        }
      },
    },
    verify: {
      description: 'Verify one .glb file or all entries in out/cad/catalog.json',
      options: {
        file: { type: 'string', description: 'Single .glb file path' },
        out: { type: 'string', description: 'Catalog directory (default out/cad)' },
      },
      async run({ values, io }) {
        if (values.file) {
          const rep = await verifyGlbFile(path.resolve(values.file));
          io.stdout(JSON.stringify(rep, null, 2));
          if (!rep.ok) process.exitCode = 1;
          return;
        }
        const outDir = values.out ? path.resolve(values.out) : DEFAULT_OUT_DIR;
        const catalog = JSON.parse(fs.readFileSync(path.join(outDir, 'catalog.json'), 'utf8'));
        let failed = 0;
        for (const item of catalog.items || []) {
          const rawModel = typeof item.modelPath === 'string' ? item.modelPath : '';
          if (!rawModel || rawModel.includes('\0') || rawModel.includes('\\')) {
            failed += 1;
            io.stderr(`FAIL ${item.slug || 'unknown'}: unsafe modelPath "${rawModel}"`);
            continue;
          }
          const glbPath = path.resolve(outDir, rawModel.replace(/^\.\//, ''));
          const relPath = path.relative(outDir, glbPath);
          if (!relPath || relPath.startsWith('..') || path.isAbsolute(relPath)) {
            failed += 1;
            io.stderr(`FAIL ${item.slug || 'unknown'}: modelPath "${rawModel}" escapes outDir "${outDir}"`);
            continue;
          }
          const rep = await verifyGlbFile(glbPath);
          const status = rep.ok ? 'PASS' : 'FAIL';
          io.stdout(`${status} ${item.slug}: ${rep.kb} KB, ${rep.triangles} tris, ${(rep.dimensionsMm || []).join('x')} mm`);
          if (!rep.ok) {
            failed += 1;
            io.stderr(`  issues: ${(rep.issues || []).join('; ')}`);
          }
        }
        if (failed > 0) process.exitCode = 1;
      },
    },
    render: {
      description: 'Render studio WebGL contact sheet + thumbnails via headless Chrome (gl-egl)',
      options: {
        out: { type: 'string', description: 'Catalog directory (default out/cad)' },
      },
      async run({ values, io }) {
        const outDir = values.out ? path.resolve(values.out) : DEFAULT_OUT_DIR;
        const res = await renderContactSheet({ outDir });
        io.stdout(
          `Rendered ${res.thumbnailsSaved} thumbnails + contact sheet (${res.sheetKb} KB) -> ${res.sheetPath}`,
        );
      },
    },
    workshop: {
      description: 'Build official tangency-labs/solidcraft-parts native .sc .zip collections + SHA-256 manifests',
      options: {
        trades: {
          type: 'string',
          default: 'plumbing,electrical,hvac',
          description: `Comma-separated trades (${VALID_TRADES.join(',')})`,
        },
        version: { type: 'string', default: '0.1.0', description: 'Release version (e.g. 0.1.0)' },
        publisher: { type: 'string', default: 'kruschdev', description: 'GitHub publisher account (lower-case)' },
        repo: { type: 'string', default: 'kruschdev/solidcraft-mep-parts', description: 'Public GitHub repo (owner/name)' },
        out: { type: 'string', description: 'Output directory (default out/workshop)' },
      },
      async run({ values, io }) {
        const trades = String(values.trades || 'plumbing,electrical,hvac')
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean);
        const outDir = values.out ? path.resolve(values.out) : DEFAULT_WORKSHOP_DIR;
        const res = await buildWorkshopLibraries({
          trades,
          version: values.version,
          publisher: values.publisher,
          repo: values.repo,
          outDir,
          onProgress: (line) => io.stdout(line),
        });
        io.stdout(`\nBuilt ${res.libraries.length} SolidCraft Workshop library archive(s) -> ${res.outDir}`);
      },
    },
    skus: {
      description: 'List or summarize real-world manufacturer & Home Depot SKUs mapped to parametric B-rep recipes',
      options: {
        trade: { type: 'string', description: `Filter by trade (${TRADES_LIST})` },
        manufacturer: { type: 'string', description: 'Filter by manufacturer (e.g. Andersen, Clopay, James Hardie)' },
        search: { type: 'string', description: 'Keyword search across SKU, name, series, callout, or category' },
        summary: { type: 'boolean', default: false, description: 'Print catalog counts by trade, brand, and department' },
        json: { type: 'boolean', default: false, description: 'Emit raw JSON' },
      },
      run({ values, io }) {
        const filter = {
          trade: values.trade,
          manufacturer: values.manufacturer,
          search: values.search,
        };
        if (values.summary) {
          const sum = summarizeSkuCatalog(filter);
          io.stdout(JSON.stringify(sum, null, 2));
          return;
        }
        const items = listSkus(filter);
        if (values.json) {
          io.stdout(JSON.stringify(items, null, 2));
          return;
        }
        io.stdout(`Real-World SKU Catalog (${items.length} SKUs):`);
        for (const it of items) {
          io.stdout(
            `  [${it.trade}] ${it.sku} (${it.manufacturer} ${it.nominalCallout}) -> ${it.recipeId} | $${it.estUnitPriceUsd}/${it.unitOfMeasure}`,
          );
        }
      },
    },
    'build-skus': {
      description: 'High-speed batched parallel build of real-world manufacturer SKUs into verified .glb + catalog.json',
      options: {
        sku: { type: 'string', description: 'Build a single real SKU code (e.g. AND-400-TW3050)' },
        trade: { type: 'string', description: 'Filter SKUs by trade' },
        manufacturer: { type: 'string', description: 'Filter SKUs by manufacturer' },
        search: { type: 'string', description: 'Filter SKUs by search term' },
        batch: { type: 'string', default: '10', description: 'SKUs per solidcraft-cli invocation (1..25, default 10)' },
        concurrency: { type: 'string', default: '4', description: 'Parallel build workers (1..8, default 4)' },
        step: { type: 'boolean', default: false, description: 'Also export ISO 10303-21 .step files' },
        out: { type: 'string', description: 'Output directory (default out/skus)' },
      },
      async run({ values, io }) {
        const outDir = values.out ? path.resolve(values.out) : DEFAULT_SKU_OUT_DIR;
        const batchSize = parseFiniteIntOption(values.batch, 'batch', 1, 25, 10);
        const concurrency = parseFiniteIntOption(values.concurrency, 'concurrency', 1, 8, 4);
        const res = await buildSkuCatalog({
          sku: values.sku,
          trade: values.trade,
          manufacturer: values.manufacturer,
          search: values.search,
          batchSize,
          concurrency,
          exportStep: Boolean(values.step),
          outDir,
          onProgress: (line) => io.stdout(line),
        });
        io.stdout(
          `\nSKU Summary: ${res.passed}/${res.count} verified (${res.totalKb} KB total, ${res.elapsedMs} ms) -> ${res.catalogPath}`,
        );
        if (!res.ok) {
          io.stderr(JSON.stringify(res.failures, null, 2));
          process.exitCode = 1;
        }
      },
    },
    'import-skus': {
      description: 'Validate and optionally forge an external CSV or JSON sheet of Home Depot / distributor SKUs',
      options: {
        file: { type: 'string', description: 'Path to .csv or .json SKU sheet' },
        build: { type: 'boolean', default: false, description: 'Immediately forge verified .glb assets for valid rows' },
        out: { type: 'string', description: 'Output directory (default out/skus-imported)' },
      },
      async run({ values, io }) {
        if (!values.file) {
          throw new Error('Missing required --file <path.csv|json>');
        }
        const { imported, errors } = importSkusFromFile(values.file);
        io.stdout(`Validated ${imported.length} SKU row(s) (${errors.length} error(s)) from ${values.file}`);
        if (errors.length > 0) {
          io.stderr(JSON.stringify(errors, null, 2));
        }
        if (values.build && imported.length > 0) {
          const outDir = values.out ? path.resolve(values.out) : path.join(pkgRoot, 'out', 'skus-imported');
          const res = await buildSkuCatalog({
            skus: imported,
            outDir,
            onProgress: (line) => io.stdout(line),
          });
          io.stdout(
            `\nImported SKU Build: ${res.passed}/${res.count} verified (${res.totalKb} KB total, ${res.elapsedMs} ms) -> ${res.catalogPath}`,
          );
          if (!res.ok) process.exitCode = 1;
        } else if (errors.length > 0) {
          process.exitCode = 1;
        }
      },
    },
    browse: {
      description: 'Generate an offline searchable HTML SKU Explorer (out/skus/browser.html) from built catalog.json',
      options: {
        out: { type: 'string', description: 'Built SKU catalog directory (default out/skus)' },
      },
      run({ values, io }) {
        const outDir = values.out ? path.resolve(values.out) : DEFAULT_SKU_OUT_DIR;
        const catalog = loadBuiltSkuCatalog(outDir);
        const res = generateSkuBrowserHtml(catalog);
        io.stdout(
          `Generated offline SKU Explorer for ${res.totalSkus} SKUs (${(res.bytes / 1024).toFixed(1)} KB) -> ${res.browserPath}`,
        );
      },
    },
    serve: {
      description: 'Start live CORS-enabled HTTP Forge Bridge for Pascal Editor (/skus, /custom, /api/recipes, POST /api/forge)',
      options: {
        host: { type: 'string', description: `Bind host (default ${DEFAULT_BRIDGE_HOST})` },
        port: { type: 'string', description: `Bind port (default ${DEFAULT_BRIDGE_PORT})` },
        'skus-dir': { type: 'string', description: 'Built SKU catalog directory (default out/skus)' },
        'custom-dir': { type: 'string', description: 'Custom forged GLB cache directory (default out/custom)' },
      },
      async run({ values, io }) {
        const host = values.host || DEFAULT_BRIDGE_HOST;
        const port = parseFiniteIntOption(values.port, 'port', 0, 65535, DEFAULT_BRIDGE_PORT);
        const skusDir = values['skus-dir'] ? path.resolve(values['skus-dir']) : DEFAULT_SKU_OUT_DIR;
        const customDir = values['custom-dir'] ? path.resolve(values['custom-dir']) : DEFAULT_CUSTOM_OUT_DIR;
        const { url } = await startForgeBridgeServer({ host, port, skusDir, customDir });
        const skuCount = listSkus().length;
        const recipeCount = listRecipes().length;
        io.stdout(`SolidCraft GLB Forge Bridge listening on ${url}`);
        io.stdout(`  Pre-built ${skuCount} SKUs : ${url}/skus/`);
        io.stdout(`  Custom forged GLBs : ${url}/custom/`);
        io.stdout(`  Parametric recipes : ${url}/api/recipes (${recipeCount} families)`);
        io.stdout(`  On-demand forge    : POST ${url}/api/forge`);
      },
    },
    mcp: {
      description: 'Start stdio MCP server (7 INV-STACK-03 annotated tools)',
      async run() {
        await startForgeMcpServer({ connect: true });
      },
    },
  },
});

const cliOutcome = await cli.run(process.argv.slice(2));
if (cliOutcome?.exitCode && !process.exitCode) {
  process.exitCode = cliOutcome.exitCode;
}
