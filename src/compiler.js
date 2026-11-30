/**
 * @module compiler
 * @description Compiles a parametric recipe + variant list into a single-session
 * SolidCraft JSON command script using `parameters.add` for the initial variant and
 * `parameters.change` sweeps for subsequent variants when a family supports reuse.
 */

import { assertSafeSlug, DEFAULT_GLB_BUDGETS, validateRecipeParams } from './schema.js';

/**
 * Compile one recipe and 1..N variants into a SolidCraft command list.
 *
 * Recipes can operate in two modes:
 * - `mode: "parametric"` (default): builds geometry once using SolidCraft user parameters,
 *   then mutates parameters via `parameters.change` for variants 2..N in the same session.
 * - `mode: "rebuild"`: starts a clean `file.new` for each variant (used when topology count
 *   changes structurally, e.g., different course/plank counts or layout variants).
 *
 * @param {object} recipe
 * @param {Array<{ slug: string, name: string, params: Record<string, number>, chordMm?: number }>} variants
 * @param {{ exportStep?: boolean, exportSc?: boolean, chordMmOverride?: number }} [options]
 * @returns {{ commands: Array<object>, resolvedVariants: Array<object> }}
 */
export function compileRecipeBatch(recipe, variants, options = {}) {
  if (!Array.isArray(variants) || variants.length === 0) {
    throw new Error(`Recipe "${recipe.id}" requires at least one variant to compile`);
  }

  const exportStep = Boolean(options.exportStep);
  const exportSc = Boolean(options.exportSc);
  const commands = [];
  const resolvedVariants = [];
  const seenSlugs = new Set();
  const isParametric = recipe.mode !== 'rebuild';

  variants.forEach((variant, idx) => {
    const slug = assertSafeSlug(variant.slug);
    if (seenSlugs.has(slug)) {
      throw new Error(`Duplicate variant slug "${slug}" in batch for recipe "${recipe.id}"`);
    }
    seenSlugs.add(slug);
    const params = validateRecipeParams(recipe, variant.params);
    const chord = options.chordMmOverride ?? variant.chordMm ?? recipe.defaultChordMm ?? 0.5;
    if (typeof chord !== 'number' || !Number.isFinite(chord) || chord < 0.05 || chord > 10) {
      throw new Error(`Invalid chordMm (${chord}) for variant "${slug}"`);
    }

    const glbRel = `${slug}.glb`;
    const stepRel = exportStep ? `step/${slug}.step` : null;
    const scRel = exportSc ? `sc/${slug}.sc` : null;

    if (idx === 0 || !isParametric) {
      if (idx > 0) {
        commands.push({ command: 'file.new', params: { name: slug } });
      }
      for (const [key, spec] of Object.entries(recipe.parameterSchema)) {
        commands.push({
          command: 'parameters.add',
          params: {
            name: key,
            expression: String(params[key]),
            unit: spec.unit ?? 'mm',
          },
        });
      }
      const featureSteps = recipe.buildCommands(params, variant);
      if (!Array.isArray(featureSteps) || featureSteps.length === 0) {
        throw new Error(`Recipe "${recipe.id}" buildCommands() returned empty steps`);
      }
      commands.push(...featureSteps);
    } else {
      for (const key of Object.keys(recipe.parameterSchema)) {
        commands.push({
          command: 'parameters.change',
          params: {
            name: key,
            expression: String(params[key]),
          },
        });
      }
    }

    commands.push({
      command: 'file.export',
      params: {
        path: glbRel,
        format: 'glb',
        chord,
      },
    });

    if (stepRel) {
      commands.push({
        command: 'file.export',
        params: {
          path: stepRel,
          format: 'step',
        },
      });
    }

    if (scRel) {
      commands.push({
        command: 'file.save',
        params: {
          path: scRel,
        },
      });
    }

    resolvedVariants.push({
      slug,
      name: variant.name || slug,
      trade: recipe.trade,
      recipeId: recipe.id,
      category: recipe.category,
      codeRef: recipe.codeRef,
      params,
      chordMm: chord,
      glbRel,
      stepRel,
      scRel,
      budgets: recipe.budgets || DEFAULT_GLB_BUDGETS,
      expectedDimensionsMm:
        typeof recipe.expectedDimensionsMm === 'function'
          ? recipe.expectedDimensionsMm(params)
          : null,
      requireCenteredXZ: recipe.requireCenteredXZ !== false,
    });
  });

  return { commands, resolvedVariants };
}
