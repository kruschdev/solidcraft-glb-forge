/**
 * @module recipes
 * @description Immutable registry of all 9-trade parametric CAD recipes (101 families, 109 default variants).
 */

import { CABINETRY_EXTRA_RECIPES } from './cabinetry-extra.js';
import { ELECTRICAL_RECIPES } from './electrical.js';
import { FENESTRATION_EXTRA_RECIPES } from './fenestration-extra.js';
import { FENESTRATION_RECIPES } from './fenestration.js';
import { FIXTURES_RECIPES } from './fixtures.js';
import { HVAC_RECIPES } from './hvac.js';
import { INSULATION_RECIPES } from './insulation.js';
import { LIGHTING_EXTRA_RECIPES } from './lighting-extra.js';
import { LIGHTING_RECIPES } from './lighting.js';
import { OUTDOOR_RECIPES } from './outdoor.js';
import { PASSIVE_HOUSE_RECIPES } from './passive-house.js';
import { PLUMBING_RECIPES } from './plumbing.js';
import { STRUCTURAL_RECIPES } from './structural.js';
import { SURFACES_EXTRA_RECIPES } from './surfaces-extra.js';
import { SURFACES_WAVE5_RECIPES } from './surfaces-wave5.js';
import { SURFACES_RECIPES } from './surfaces.js';

export const RECIPES = Object.freeze([
  ...PLUMBING_RECIPES,
  ...ELECTRICAL_RECIPES,
  ...HVAC_RECIPES,
  ...STRUCTURAL_RECIPES,
  ...SURFACES_RECIPES,
  ...SURFACES_EXTRA_RECIPES,
  ...INSULATION_RECIPES,
  ...SURFACES_WAVE5_RECIPES,
  ...FENESTRATION_RECIPES,
  ...FENESTRATION_EXTRA_RECIPES,
  ...FIXTURES_RECIPES,
  ...CABINETRY_EXTRA_RECIPES,
  ...OUTDOOR_RECIPES,
  ...LIGHTING_RECIPES,
  ...LIGHTING_EXTRA_RECIPES,
  ...PASSIVE_HOUSE_RECIPES,
]);

const BY_ID = new Map();
for (const r of RECIPES) {
  if (BY_ID.has(r.id)) {
    throw new Error(`Duplicate recipe id "${r.id}" in RECIPES registry`);
  }
  BY_ID.set(r.id, r);
}

/**
 * List all registered recipes (optionally filtered by trade).
 * @param {string} [trade]
 */
export function listRecipes(trade) {
  const list = trade ? RECIPES.filter((r) => r.trade === trade) : RECIPES;
  return list.map((r) => ({
    id: r.id,
    trade: r.trade,
    category: r.category,
    codeRef: r.codeRef,
    mode: r.mode,
    defaultChordMm: r.defaultChordMm,
    budgets: r.budgets,
    parameterSchema: r.parameterSchema,
    variants: r.variants.map((v) => ({ slug: v.slug, name: v.name, params: v.params })),
  }));
}

/**
 * Retrieve a recipe by id.
 * @param {string} id
 */
export function getRecipe(id) {
  const recipe = BY_ID.get(id);
  if (!recipe) {
    const known = RECIPES.map((r) => r.id).join(', ');
    throw new Error(`Unknown recipe "${id}". Available recipes: ${known}`);
  }
  return recipe;
}

/**
 * Resolve recipe + variant batches for a trade, recipe id, or all recipes.
 * @param {{ trade?: string, recipeId?: string }} [filter]
 */
export function resolveRecipeBatches(filter = {}) {
  if (filter.recipeId) {
    const r = getRecipe(filter.recipeId);
    if (filter.trade && r.trade !== filter.trade) {
      throw new Error(`Recipe "${r.id}" belongs to trade "${r.trade}", not "${filter.trade}"`);
    }
    return [{ recipe: r, variants: r.variants }];
  }
  const list = filter.trade ? RECIPES.filter((r) => r.trade === filter.trade) : RECIPES;
  if (list.length === 0) {
    throw new Error(`No recipes found for trade "${filter.trade}"`);
  }
  return list.map((recipe) => ({ recipe, variants: recipe.variants }));
}
