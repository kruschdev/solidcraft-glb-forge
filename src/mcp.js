/**
 * @module mcp
 * @description Stdio MCP server built on `@krusch/toolkit/mcp` (`createMcpServer`,
 * `defineMcpTool`, `okMcpResult`, `errorMcpResult`) enforcing `INV-STACK-03`
 * 4-boolean annotations and `{ ok, tool, summary, data }` envelopes.
 */

import path from 'node:path';
import {
  createMcpServer,
  defineMcpTool,
  errorMcpResult,
  okMcpResult,
} from '@krusch/toolkit/mcp';
import { buildCatalog, buildSingleVariant, DEFAULT_OUT_DIR } from './catalog.js';
import { listRecipes } from './recipes/index.js';
import { PACKAGE_VERSION, VALID_TRADES } from './schema.js';
import { buildSkuCatalog, DEFAULT_SKU_OUT_DIR, listSkus, summarizeSkuCatalog } from './sku-registry.js';
import { verifyGlbFile } from './verifier.js';

export const MCP_TOOLS = Object.freeze([
  defineMcpTool({
    name: 'forge_list_recipes',
    title: 'List Parametric CAD Recipes',
    description:
      'List registered parametric B-rep CAD recipes across all 9 Pascal trades (plumbing, electrical, hvac, structural, surfaces, fenestration, fixtures, outdoor, lighting) with parameter schemas, default variants, and web KB/triangle budgets.',
    inputSchema: {
      type: 'object',
      properties: {
        trade: {
          type: 'string',
          enum: [...VALID_TRADES],
          description: 'Optional trade filter.',
        },
      },
      additionalProperties: false,
    },
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  }),
  defineMcpTool({
    name: 'forge_build_variant',
    title: 'Build Parametric GLB Variant',
    description:
      'Generate one parametric B-rep .glb (and optional .step) from a registered recipe with custom parameter overrides and chord tolerance, then run the Three.js GLTFLoader verification gate.',
    inputSchema: {
      type: 'object',
      required: ['recipeId'],
      properties: {
        recipeId: { type: 'string', description: 'Recipe ID from forge_list_recipes.' },
        slug: {
          type: 'string',
          pattern: '^[a-z0-9][a-z0-9-]{0,63}$',
          description: 'Output asset slug (^[a-z0-9][a-z0-9-]{0,63}$).',
        },
        name: { type: 'string', description: 'Human-readable display name.' },
        params: {
          type: 'object',
          additionalProperties: { type: 'number' },
          description: 'Numeric parameter overrides in mm (or dimensionless counts).',
        },
        chordMm: {
          type: 'number',
          minimum: 0.05,
          maximum: 10,
          description: 'Tessellation chord tolerance in mm (default 0.5).',
        },
        exportStep: { type: 'boolean', description: 'Also emit ISO 10303-21 .step file.' },
        outDir: { type: 'string', description: 'Optional output directory (defaults to out/cad).' },
      },
      additionalProperties: false,
    },
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  }),
  defineMcpTool({
    name: 'forge_verify_glb',
    title: 'Verify GLB via Three.js GLTFLoader',
    description:
      'Inspect and validate a binary .glb file via Three.js GLTFLoader: header, world meter bounding box, y=0 grounding, X/Z centering, vertex normals, PBR materials, and KB/triangle budgets.',
    inputSchema: {
      type: 'object',
      required: ['filePath'],
      properties: {
        filePath: { type: 'string', description: 'Absolute or project-relative path to .glb file.' },
        maxKb: { type: 'number', minimum: 1, description: 'Max file size budget in KB (default 100).' },
        maxTris: { type: 'integer', minimum: 1, description: 'Max triangle count budget (default 4000).' },
        requireCenteredXZ: { type: 'boolean', description: 'Require horizontal X/Z centering (default true).' },
      },
      additionalProperties: false,
    },
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  }),
  defineMcpTool({
    name: 'forge_build_catalog',
    title: 'Batch-Build Parametric GLB Catalog',
    description:
      'Batch-generate all (or trade-filtered) parametric B-rep .glb assets, run Three.js GLTFLoader verification on every file, and emit Pascal-compatible catalog.json.',
    inputSchema: {
      type: 'object',
      properties: {
        trade: { type: 'string', enum: [...VALID_TRADES], description: 'Optional trade filter.' },
        recipeId: { type: 'string', description: 'Optional single recipe family ID.' },
        exportStep: { type: 'boolean', description: 'Also emit .step files under step/.' },
        chordMmOverride: { type: 'number', minimum: 0.05, maximum: 10 },
        outDir: { type: 'string', description: 'Optional output directory (defaults to out/cad).' },
      },
      additionalProperties: false,
    },
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  }),
  defineMcpTool({
    name: 'forge_list_skus',
    title: 'Search Real-World Manufacturer & Home Depot SKUs',
    description:
      'Search and list grounded real-world building product SKUs (e.g., Andersen, JELD-WEN, Pella, Masonite, Therma-Tru, Clopay, James Hardie, Owens Corning, GAF, Daltile, Bruce, Simpson Strong-Tie, Square D, Charlotte Pipe) with exact imperial-to-metric dimensions, CSI divisions, and mapped parametric CAD recipes.',
    inputSchema: {
      type: 'object',
      properties: {
        trade: { type: 'string', enum: [...VALID_TRADES], description: 'Optional trade filter.' },
        manufacturer: { type: 'string', description: 'Optional manufacturer filter (e.g. Andersen, Clopay).' },
        search: { type: 'string', description: 'Optional search string across SKU, name, series, callout, or category.' },
        summaryOnly: { type: 'boolean', description: 'Return aggregate counts by trade/brand instead of full rows.' },
      },
      additionalProperties: false,
    },
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  }),
  defineMcpTool({
    name: 'forge_build_sku',
    title: 'Build Verified GLB for a Real-World SKU',
    description:
      'Compile and verify a parametric B-rep .glb (and optional .step) for a single real-world manufacturer SKU code (e.g. AND-400-TW3050, CLO-GD40-1607, JH-HP825-HZ10).',
    inputSchema: {
      type: 'object',
      required: ['sku'],
      properties: {
        sku: { type: 'string', description: 'Manufacturer SKU code or slug from forge_list_skus.' },
        exportStep: { type: 'boolean', description: 'Also emit ISO 10303-21 .step file.' },
        outDir: { type: 'string', description: 'Optional output directory (defaults to out/skus).' },
      },
      additionalProperties: false,
    },
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  }),
  defineMcpTool({
    name: 'forge_build_sku_catalog',
    title: 'Batch-Build Real-World SKU GLB Catalog',
    description:
      'High-speed batched parallel forge for all (or filtered) real-world manufacturer SKUs into Three.js-verified .glb assets + SKU-enriched catalog.json.',
    inputSchema: {
      type: 'object',
      properties: {
        trade: { type: 'string', enum: [...VALID_TRADES], description: 'Optional trade filter.' },
        manufacturer: { type: 'string', description: 'Optional manufacturer filter.' },
        search: { type: 'string', description: 'Optional search filter.' },
        batchSize: { type: 'integer', minimum: 1, maximum: 25, description: 'SKUs per SSH invocation (default 10).' },
        concurrency: { type: 'integer', minimum: 1, maximum: 8, description: 'Parallel SSH workers (default 4).' },
        exportStep: { type: 'boolean', description: 'Also emit .step files under step/.' },
        outDir: { type: 'string', description: 'Optional output directory (defaults to out/skus).' },
      },
      additionalProperties: false,
    },
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  }),
]);

/**
 * Dispatch an MCP tool call into `solidcraft-glb-forge`.
 * @param {string} name
 * @param {Record<string, any>} args
 */
export async function handleForgeMcpTool(name, args = {}) {
  try {
    if (name === 'forge_list_recipes') {
      const recipes = listRecipes(args.trade);
      const variantCount = recipes.reduce((s, r) => s + r.variants.length, 0);
      return okMcpResult(
        name,
        `Found ${recipes.length} parametric recipes (${variantCount} default variants)${args.trade ? ` for trade "${args.trade}"` : ''}.`,
        { count: recipes.length, variantCount, recipes },
      );
    }

    if (name === 'forge_build_variant') {
      const res = await buildSingleVariant({
        recipeId: args.recipeId,
        slug: args.slug,
        name: args.name,
        params: args.params,
        chordMm: args.chordMm,
        exportStep: args.exportStep,
        outDir: args.outDir ? path.resolve(args.outDir) : DEFAULT_OUT_DIR,
      });
      if (!res.ok) {
        return errorMcpResult(
          name,
          'GLB_VERIFICATION_FAILED',
          `Generated ${res.glbPath} but verification failed: ${res.verification.issues.join('; ')}`,
          res,
        );
      }
      return okMcpResult(
        name,
        `Built & verified ${res.variant.slug} (${res.verification.kb} KB, ${res.verification.triangles} tris, ${res.verification.dimensionsMm.join('x')} mm) in ${res.elapsedMs} ms.`,
        res,
      );
    }

    if (name === 'forge_verify_glb') {
      const resolved = path.resolve(args.filePath);
      const report = await verifyGlbFile(resolved, {
        maxKb: args.maxKb,
        maxTris: args.maxTris,
        requireCenteredXZ: args.requireCenteredXZ,
      });
      if (!report.ok) {
        return errorMcpResult(
          name,
          'GLB_VERIFICATION_FAILED',
          `GLB verification failed (${report.issues.length} issue(s)): ${report.issues.join('; ')}`,
          report,
        );
      }
      return okMcpResult(
        name,
        `Verified ${path.basename(resolved)}: ${report.kb} KB, ${report.triangles} tris, ${report.dimensionsMm.join('x')} mm, ${report.materialCount} PBR material(s).`,
        report,
      );
    }

    if (name === 'forge_build_catalog') {
      const res = await buildCatalog({
        trade: args.trade,
        recipeId: args.recipeId,
        exportStep: args.exportStep,
        chordMmOverride: args.chordMmOverride,
        outDir: args.outDir ? path.resolve(args.outDir) : DEFAULT_OUT_DIR,
      });
      if (!res.ok) {
        return errorMcpResult(
          name,
          'CATALOG_BUILD_INCOMPLETE',
          `Built ${res.count} variants with ${res.failed} verification failure(s).`,
          res,
        );
      }
      return okMcpResult(
        name,
        `Built & verified ${res.passed}/${res.count} GLB assets (${res.totalKb} KB total) in ${res.elapsedMs} ms -> ${res.catalogPath}`,
        res,
      );
    }

    if (name === 'forge_list_skus') {
      const skuFilter = {
        trade: args.trade,
        manufacturer: args.manufacturer,
        search: args.search,
      };
      if (args.summaryOnly) {
        const summary = summarizeSkuCatalog(skuFilter);
        return okMcpResult(
          name,
          `Real-world SKU catalog contains ${summary.totalSkus} SKUs across ${summary.manufacturersCount} manufacturers (${summary.pascalLinkedCount} linked 1:1 to pascal-plugin-surfaces).`,
          summary,
        );
      }
      const skus = listSkus(skuFilter);
      return okMcpResult(name, `Found ${skus.length} real-world SKU(s).`, { count: skus.length, skus });
    }

    if (name === 'forge_build_sku') {
      const res = await buildSkuCatalog({
        sku: args.sku,
        exportStep: args.exportStep,
        batchSize: 1,
        concurrency: 1,
        outDir: args.outDir ? path.resolve(args.outDir) : DEFAULT_SKU_OUT_DIR,
      });
      if (!res.ok) {
        return errorMcpResult(
          name,
          'SKU_BUILD_FAILED',
          `SKU "${args.sku}" verification failed: ${(res.failures || []).map((f) => (f.issues || []).join('; ')).join(' | ')}`,
          res,
        );
      }
      const item = res.items?.[0];
      if (!item) {
        return errorMcpResult(name, 'SKU_NOT_FOUND', `SKU "${args.sku}" did not produce any buildable item`, res);
      }
      return okMcpResult(
        name,
        `Built & verified SKU ${item.sku} (${((item.glbBytes || 0) / 1024).toFixed(1)} KB, ${item.triangles || 0} tris, ${(item.dimensionsMm || []).join('x')} mm) in ${res.elapsedMs} ms.`,
        item,
      );
    }

    if (name === 'forge_build_sku_catalog') {
      const res = await buildSkuCatalog({
        trade: args.trade,
        manufacturer: args.manufacturer,
        search: args.search,
        batchSize: args.batchSize,
        concurrency: args.concurrency,
        exportStep: args.exportStep,
        outDir: args.outDir ? path.resolve(args.outDir) : DEFAULT_SKU_OUT_DIR,
      });
      if (!res.ok) {
        return errorMcpResult(
          name,
          'SKU_CATALOG_INCOMPLETE',
          `Built ${res.count} SKUs with ${res.failed} verification failure(s).`,
          res,
        );
      }
      return okMcpResult(
        name,
        `Built & verified ${res.passed}/${res.count} real-world SKU GLBs (${res.totalKb} KB total) in ${res.elapsedMs} ms -> ${res.catalogPath}`,
        res,
      );
    }

    return errorMcpResult(name, 'UNKNOWN_TOOL', `Unknown tool "${name}"`);
  } catch (err) {
    return errorMcpResult(name, 'FORGE_ERROR', err instanceof Error ? err.message : String(err));
  }
}

/**
 * Create the SolidCraft GLB Forge MCP server (connect: false for in-process testing, true for stdio).
 * @param {{ connect?: boolean }} [options]
 */
export async function startForgeMcpServer(options = { connect: true }) {
  return createMcpServer('solidcraft-glb-forge', PACKAGE_VERSION, MCP_TOOLS, handleForgeMcpTool, {
    connect: options.connect ?? true,
    validateArgs: true,
    strictTools: true,
    strictUnknownTool: true,
  });
}
