/**
 * @module catalog
 * @description Batch parametric catalog builder and single-variant forge orchestrator.
 * Compiles recipes -> executes `solidcraft-cli` (local binary or optional remote SSH host)
 * -> runs Three.js `GLTFLoader` verification gate -> emits Pascal v1 `catalog.json`.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileRecipeBatch } from './compiler.js';
import { getRecipe, resolveRecipeBatches } from './recipes/index.js';
import { getSolidcraftVersion, runSolidcraftScript } from './runner.js';
import { assertSafeSlug, PACKAGE_VERSION } from './schema.js';
import { verifyGlbFile } from './verifier.js';

const pkgRoot = fileURLToPath(new URL('..', import.meta.url));
export const DEFAULT_OUT_DIR = path.join(pkgRoot, 'out', 'cad');
const FORBIDDEN_PARAM_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeParamOverrides(baseParams, rawOverrides) {
  const merged = {};
  if (baseParams && typeof baseParams === 'object') {
    for (const [k, v] of Object.entries(baseParams)) {
      if (!FORBIDDEN_PARAM_KEYS.has(k)) merged[k] = v;
    }
  }
  if (rawOverrides === undefined || rawOverrides === null) return merged;
  if (typeof rawOverrides !== 'object' || Array.isArray(rawOverrides)) {
    throw new Error('params must be a plain object of numeric parameter overrides');
  }
  for (const [k, v] of Object.entries(rawOverrides)) {
    if (FORBIDDEN_PARAM_KEYS.has(k)) continue;
    merged[k] = v;
  }
  return merged;
}

/**
 * Build and verify a single parametric variant from any registered recipe.
 *
 * @param {{
 *   recipeId: string,
 *   slug?: string,
 *   name?: string,
 *   params?: Record<string, number>,
 *   chordMm?: number,
 *   exportStep?: boolean,
 *   outDir?: string,
 *   localBin?: string,
 *   sshHost?: string,
 *   remoteBin?: string,
 * }} options
 */
export async function buildSingleVariant(options) {
  const recipe = getRecipe(options.recipeId);
  const baseVariant = recipe.variants?.[0];
  if (!baseVariant) {
    throw new Error(`Recipe "${recipe.id}" has no default variants`);
  }
  const mergedParams = sanitizeParamOverrides(baseVariant.params, options.params);
  const slug = assertSafeSlug(options.slug || `${recipe.id}-custom`);
  const name = options.name || `${baseVariant.name} (Custom)`;
  const outDir = options.outDir || DEFAULT_OUT_DIR;
  fs.mkdirSync(outDir, { recursive: true });

  const { commands, resolvedVariants } = compileRecipeBatch(
    recipe,
    [{ slug, name, params: mergedParams, chordMm: options.chordMm }],
    { exportStep: Boolean(options.exportStep) },
  );

  const runResult = await runSolidcraftScript({
    commands,
    outDir,
    localBin: options.localBin,
    sshHost: options.sshHost,
    remoteBin: options.remoteBin,
  });

  const rv = resolvedVariants[0];
  const glbPath = path.join(outDir, rv.glbRel);
  const stepPath = rv.stepRel ? path.join(outDir, rv.stepRel) : null;

  const verification = await verifyGlbFile(glbPath, {
    maxKb: rv.budgets.maxKb,
    maxTris: rv.budgets.maxTris,
    expectedDimensionsMm: rv.expectedDimensionsMm,
    requireCenteredXZ: rv.requireCenteredXZ,
  });

  return {
    ok: verification.ok,
    mode: runResult.mode,
    elapsedMs: runResult.elapsedMs,
    variant: rv,
    glbPath,
    stepPath,
    verification,
  };
}

/**
 * Batch-build all (or filtered) parametric families, verify every exported `.glb`,
 * and write Pascal-compatible `catalog.json`.
 *
 * @param {{
 *   trade?: string,
 *   recipeId?: string,
 *   exportStep?: boolean,
 *   chordMmOverride?: number,
 *   outDir?: string,
 *   localBin?: string,
 *   sshHost?: string,
 *   remoteBin?: string,
 *   onProgress?: (msg: string) => void,
 * }} [options]
 */
export async function buildCatalog(options = {}) {
  const outDir = options.outDir || DEFAULT_OUT_DIR;
  fs.mkdirSync(outDir, { recursive: true });

  const batches = resolveRecipeBatches({ trade: options.trade, recipeId: options.recipeId });
  const versionInfo = await getSolidcraftVersion({
    localBin: options.localBin,
    sshHost: options.sshHost,
    remoteBin: options.remoteBin,
  });

  const tStart = Date.now();
  const items = [];
  const failures = [];

  for (const { recipe, variants } of batches) {
    options.onProgress?.(`Forging ${recipe.id} (${variants.length} variants, trade=${recipe.trade})...`);
    const { commands, resolvedVariants } = compileRecipeBatch(recipe, variants, {
      exportStep: Boolean(options.exportStep),
      chordMmOverride: options.chordMmOverride,
    });

    const runResult = await runSolidcraftScript({
      commands,
      outDir,
      localBin: options.localBin,
      sshHost: options.sshHost,
      remoteBin: options.remoteBin,
    });

    for (const rv of resolvedVariants) {
      const glbPath = path.join(outDir, rv.glbRel);
      const verification = await verifyGlbFile(glbPath, {
        maxKb: rv.budgets.maxKb,
        maxTris: rv.budgets.maxTris,
        expectedDimensionsMm: rv.expectedDimensionsMm,
        requireCenteredXZ: rv.requireCenteredXZ,
      });

      const entry = {
        id: rv.slug,
        slug: rv.slug,
        name: rv.name,
        trade: rv.trade,
        recipeId: rv.recipeId,
        category: rv.category,
        codeRef: rv.codeRef,
        dimensionsMm: verification.dimensionsMm,
        glbBytes: verification.glbBytes,
        triangles: verification.triangles,
        chordMm: rv.chordMm,
        modelPath: `./${rv.glbRel.replaceAll('\\', '/')}`,
        ...(rv.stepRel ? { stepPath: `./${rv.stepRel.replaceAll('\\', '/')}` } : {}),
        thumbnailPath: `./thumbnails/${rv.slug}.png`,
        verified: verification.ok,
      };
      items.push(entry);

      if (!verification.ok) {
        failures.push({ slug: rv.slug, recipeId: rv.recipeId, issues: verification.issues });
      } else {
        options.onProgress?.(
          `  OK ${rv.slug}: ${verification.kb} KB, ${verification.triangles} tris, ${verification.dimensionsMm.join('x')} mm (${runResult.elapsedMs} ms family)`,
        );
      }
    }
  }

  const catalog = {
    version: 1,
    license: 'MIT',
    generator: `solidcraft-glb-forge/${PACKAGE_VERSION} (${versionInfo.version}, mode=${versionInfo.mode})`,
    count: items.length,
    items,
  };

  const catalogPath = path.join(outDir, 'catalog.json');
  const tmpCatalogPath = `${catalogPath}.${crypto.randomUUID()}.tmp`;
  try {
    fs.writeFileSync(tmpCatalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
    fs.renameSync(tmpCatalogPath, catalogPath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpCatalogPath)) fs.unlinkSync(tmpCatalogPath);
    } catch {
      // best-effort cleanup
    }
    throw err;
  }

  const totalKb = Number((items.reduce((s, it) => s + (it.glbBytes || 0), 0) / 1024).toFixed(1));
  return {
    ok: failures.length === 0,
    elapsedMs: Date.now() - tStart,
    solidcraft: versionInfo,
    outDir,
    catalogPath,
    count: items.length,
    passed: items.length - failures.length,
    failed: failures.length,
    totalKb,
    failures,
    items,
  };
}
