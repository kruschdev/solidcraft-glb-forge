/**
 * @module schema
 * @description Schema validation, slug sanitization, geometric invariant enforcement,
 * and PBR appearance helpers for `solidcraft-glb-forge` using `@krusch/toolkit/schema`.
 */

import { s, validateSchema } from '@krusch/toolkit/schema';

export const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{0,63}$/;
export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
export const VALID_TRADES = Object.freeze([
  'plumbing',
  'electrical',
  'hvac',
  'structural',
  'surfaces',
  'fenestration',
  'fixtures',
  'outdoor',
  'lighting',
]);

export const slugSchema = s.string({
  minLength: 1,
  maxLength: 64,
  pattern: SLUG_REGEX.source,
});

export const pbrSchema = s.object({
  metallic: s.number({ min: 0, max: 1 }),
  roughness: s.number({ min: 0, max: 1 }),
  dielectric_ior: s.number({ min: 1.0, max: 3.0 }),
});

export const lookSchema = s.object({
  name: s.string({ minLength: 1, maxLength: 64 }),
  color: s.string({ pattern: HEX_COLOR_REGEX.source }),
  pbr: pbrSchema,
});

export const variantRequestSchema = s.object({
  recipeId: slugSchema,
  slug: s.optional(slugSchema),
  name: s.optional(s.string({ minLength: 1, maxLength: 120 })),
  chordMm: s.optional(s.number({ min: 0.05, max: 10 })),
  exportStep: s.optional(s.boolean()),
  params: s.optional(s.record(s.number())),
});

/**
 * Validate and sanitize an asset slug.
 * @param {string} slug
 * @returns {string}
 */
export function assertSafeSlug(slug) {
  const res = validateSchema(slugSchema, slug);
  if (!res.ok) {
    throw new Error(`Invalid slug "${String(slug)}": must match ${SLUG_REGEX.source}`);
  }
  return res.data;
}

/**
 * Build a validated SolidCraft `appearance.assign` look payload.
 * SolidCraft strictly requires all three PBR keys (`metallic`, `roughness`, `dielectric_ior`).
 *
 * @param {string} name
 * @param {string} color - `#RRGGBB` hex color
 * @param {{ metallic?: number, roughness?: number, dielectric_ior?: number }} [pbr]
 */
export function pbrLook(name, color, pbr = {}) {
  const candidate = {
    name,
    color,
    pbr: {
      metallic: pbr.metallic ?? 0.0,
      roughness: pbr.roughness ?? 0.55,
      dielectric_ior: pbr.dielectric_ior ?? 1.5,
    },
  };
  const res = validateSchema(lookSchema, candidate);
  if (!res.ok) {
    const issues = res.error?.details?.issues ?? res.issues ?? [];
    throw new Error(`Invalid PBR look "${name}": ${JSON.stringify(issues)}`);
  }
  return res.data;
}

/**
 * Validate numeric parameters against a recipe's `parameterSchema` and optional cross-param `validate(params)` hook.
 *
 * @param {object} recipe
 * @param {Record<string, number>} rawParams
 * @returns {Record<string, number>}
 */
export function validateRecipeParams(recipe, rawParams) {
  if (!rawParams || typeof rawParams !== 'object' || Array.isArray(rawParams)) {
    throw new Error(`Recipe "${recipe.id}" requires a numeric params object`);
  }

  const shape = {};
  for (const [key, spec] of Object.entries(recipe.parameterSchema)) {
    shape[key] = s.number({
      min: spec.min,
      max: spec.max,
      integer: spec.type === 'integer',
    });
  }
  const paramValidator = s.object(shape, { allowUnknown: false });
  const res = validateSchema(paramValidator, rawParams);
  if (!res.ok) {
    const issues = res.error?.details?.issues ?? res.issues ?? [];
    const msg =
      issues.length > 0
        ? issues.map((i) => `${i.path || '<root>'}: ${i.message}`).join('; ')
        : res.error?.message || 'schema validation failed';
    throw new Error(`Invalid parameters for recipe "${recipe.id}": ${msg}`);
  }

  if (typeof recipe.validate === 'function') {
    const err = recipe.validate(res.data);
    if (typeof err === 'string' && err.length > 0) {
      throw new Error(`Geometric invariant failed for recipe "${recipe.id}": ${err}`);
    }
  }

  return res.data;
}
