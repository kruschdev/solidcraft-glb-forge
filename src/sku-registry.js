/**
 * @module sku-registry
 * @description Real-world manufacturer & Home Depot SKU catalog loader, validator,
 * CSV/JSON bulk importer, and high-speed batched parallel B-rep GLB forge.
 *
 * Every SKU in `data/skus/*.json` is validated against:
 * 1. `@krusch/toolkit/schema` metadata contract (sku, manufacturer, series, csiDivision, etc.)
 * 2. The target parametric recipe's `parameterSchema` & `validate()` hook
 * 3. Safe filename slug (`^[a-z0-9][a-z0-9-]{0,63}$`) & zero duplicate SKUs/slugs.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { s, validateSchema } from '@krusch/toolkit/schema';
import { compileRecipeBatch } from './compiler.js';
import { getRecipe } from './recipes/index.js';
import { getSolidcraftVersion, runSolidcraftScript } from './runner.js';
import { assertSafeSlug, PACKAGE_VERSION, VALID_TRADES, validateRecipeParams } from './schema.js';
import { verifyGlbFile } from './verifier.js';

const pkgRoot = fileURLToPath(new URL('..', import.meta.url));
export const DEFAULT_SKU_DATA_DIR = path.join(pkgRoot, 'data', 'skus');
export const DEFAULT_USER_SKUS_FILE = path.join(DEFAULT_SKU_DATA_DIR, 'user-skus.json');
export const DEFAULT_SKU_OUT_DIR = path.join(pkgRoot, 'out', 'skus');

export class SkuRegistryError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {number} [statusCode]
   */
  constructor(code, message, statusCode = 400) {
    super(message);
    this.name = 'SkuRegistryError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

const SKU_RECORD_SCHEMA = s.object({
  sku: s.string({ min: 3, max: 64 }),
  slug: s.string({ min: 3, max: 64 }),
  manufacturer: s.string({ min: 2, max: 80 }),
  series: s.string({ min: 2, max: 120 }),
  name: s.string({ min: 4, max: 180 }),
  trade: s.enum(VALID_TRADES),
  retailCategory: s.string({ min: 3, max: 160 }),
  retailChannel: s.string({ min: 3, max: 100 }),
  csiDivision: s.string({ min: 5, max: 24 }),
  nominalCallout: s.string({ min: 2, max: 80 }),
  pascalSkuId: s.optional(s.string({ min: 2, max: 80 })),
  specUrl: s.optional(s.string({ min: 8, max: 300 })),
  unitOfMeasure: s.string({ min: 1, max: 24 }),
  estUnitPriceUsd: s.number({ min: 0, max: 100000 }),
  recipeId: s.string({ min: 3, max: 80 }),
  chordMm: s.optional(s.number({ min: 0.05, max: 10 })),
});

/** @type {Map<string, ReadonlyArray<object>>} */
const catalogCache = new Map();
/** @type {Map<string, ReadonlyArray<object>>} */
const builtInCache = new Map();

const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const STRING_SKU_FIELDS = [
  'sku',
  'slug',
  'manufacturer',
  'series',
  'name',
  'trade',
  'retailCategory',
  'retailChannel',
  'csiDivision',
  'nominalCallout',
  'pascalSkuId',
  'specUrl',
  'unitOfMeasure',
  'recipeId',
];
const OPTIONAL_STRING_SKU_FIELDS = new Set(['pascalSkuId', 'specUrl']);

function normalizeUserSkusPath(dataDir, userSkusFile) {
  return path.resolve(userSkusFile || path.join(dataDir, 'user-skus.json'));
}

function catalogCacheKey(dataDir, userSkusFile) {
  const resolvedDataDir = path.resolve(dataDir);
  return `${resolvedDataDir}::${normalizeUserSkusPath(resolvedDataDir, userSkusFile)}`;
}

function sanitizePlainParamsObject(rawParams) {
  const out = {};
  for (const [k, v] of Object.entries(rawParams)) {
    if (!FORBIDDEN_OBJECT_KEYS.has(k)) {
      out[k] = v;
    }
  }
  return out;
}

function isBlockedPrivateIpv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // Link-local / cloud instance metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // RFC 1918
  if (a === 192 && b === 168) return true; // RFC 1918
  if (a === 100 && b >= 64 && b <= 127) return true; // RFC 6598 CGNAT / Tailscale / Alibaba metadata
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true; // IETF protocol / TEST-NET-1
  if (a === 192 && b === 88 && c === 99) return true; // 6to4 relay anycast
  if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
  if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
  if (a >= 224) return true; // Multicast / reserved
  return false;
}

function isBlockedPrivateHost(hostname) {
  const raw = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  const h = raw.replace(/\.+$/, '');
  if (!h) return true;
  if (
    h === 'localhost' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h.endsWith('.home.arpa') ||
    h === 'metadata' ||
    h === 'metadata.google.internal' ||
    h === '100.100.100.200'
  ) {
    return true;
  }
  const ipKind = net.isIP(h);
  if (ipKind === 4) {
    return isBlockedPrivateIpv4(h);
  }
  if (ipKind === 6 || h.includes(':')) {
    // Block loopback, unspecified, IPv4-mapped/compatible (::ffff:, ::/96), 6to4 (2002::/16),
    // Teredo (2001:0::/32), NAT64 (64:ff9b::), link-local (fe80::/10), ULA (fc00::/7), multicast (ff00::/8)
    if (
      h === '::' ||
      h === '::1' ||
      h.startsWith('::') ||
      /^(?:0+:)+0*[01]?$/.test(h) ||
      /(?:^|:)0*ffff:/i.test(h) ||
      /^fe[89ab][0-9a-f]?:/i.test(h) ||
      /^f[cd][0-9a-f]{0,2}:/i.test(h) ||
      /^ff[0-9a-f]{0,2}:/i.test(h) ||
      /^0*64:ff9b:/i.test(h) ||
      /^2002:/i.test(h) ||
      /^2001:0*:/i.test(h) ||
      /^2001:db8:/i.test(h)
    ) {
      return true;
    }
    return false;
  }
  return false;
}

export function isSafeHttpSpecUrl(raw) {
  try {
    const u = new URL(String(raw).trim());
    if ((u.protocol !== 'http:' && u.protocol !== 'https:') || u.username || u.password) return false;
    if (isBlockedPrivateHost(u.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Validate a single SKU record against metadata schema and its target CAD recipe.
 * @param {Record<string, any>} raw
 * @returns {object}
 */
export function validateSkuRecord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new SkuRegistryError('INVALID_SKU', 'Invalid SKU record: expected a JSON object', 400);
  }
  const normalized = {};
  for (const [k, v] of Object.entries(raw)) {
    if (FORBIDDEN_OBJECT_KEYS.has(k)) continue;
    normalized[k] = v;
  }
  for (const field of STRING_SKU_FIELDS) {
    if (typeof normalized[field] === 'string') {
      const trimmed = normalized[field].trim();
      if (OPTIONAL_STRING_SKU_FIELDS.has(field) && trimmed === '') {
        delete normalized[field];
      } else {
        normalized[field] = trimmed;
      }
    }
  }
  if (normalized.params !== undefined) {
    if (!normalized.params || typeof normalized.params !== 'object' || Array.isArray(normalized.params)) {
      throw new SkuRegistryError(
        'INVALID_SKU',
        `Invalid SKU record "${normalized.sku ?? 'unknown'}": "params" must be a plain key-value object`,
        400,
      );
    }
    const proto = Object.getPrototypeOf(normalized.params);
    if (proto !== Object.prototype && proto !== null) {
      throw new SkuRegistryError(
        'INVALID_SKU',
        `Invalid SKU record "${normalized.sku ?? 'unknown'}": "params" must be a plain key-value object`,
        400,
      );
    }
  }

  const res = validateSchema(SKU_RECORD_SCHEMA, normalized);
  if (!res.ok) {
    const rawIssues = res.error?.details?.issues ?? res.issues ?? [];
    const details = rawIssues.map((i) => `${i.path || '<root>'}: ${i.message}`).join('; ');
    throw new SkuRegistryError('INVALID_SKU', `Invalid SKU record "${normalized.sku ?? 'unknown'}": ${details}`, 400);
  }
  if (normalized.specUrl !== undefined && !isSafeHttpSpecUrl(normalized.specUrl)) {
    throw new SkuRegistryError(
      'INVALID_SKU',
      `Invalid specUrl "${String(normalized.specUrl)}": must be a public http:// or https:// URL`,
      400,
    );
  }
  const slug = assertSafeSlug(normalized.slug);
  let recipe;
  try {
    recipe = getRecipe(normalized.recipeId);
  } catch (err) {
    throw new SkuRegistryError('RECIPE_NOT_FOUND', err instanceof Error ? err.message : String(err), 404);
  }
  const cleanParams = normalized.params ? sanitizePlainParamsObject(normalized.params) : {};
  const params = Object.freeze({ ...validateRecipeParams(recipe, cleanParams) });
  return Object.freeze({
    ...normalized,
    slug,
    trade: recipe.trade,
    params,
  });
}

function readUserSkusList(userFile) {
  if (!fs.existsSync(userFile)) return [];
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(userFile, 'utf8'));
  } catch {
    throw new SkuRegistryError('STORAGE_ERROR', 'User SKU store contains unreadable JSON', 500);
  }
  if (!Array.isArray(parsed)) {
    throw new SkuRegistryError('STORAGE_ERROR', 'User SKU store must contain a JSON array', 500);
  }
  return parsed;
}

/**
 * Validate and prepare a real-world user SKU registration without writing to disk yet.
 * Lets HTTP callers forge & verify the `.glb` before committing to `user-skus.json`.
 *
 * @param {Record<string, any>} rawInput
 * @param {{ dataDir?: string, userSkusFile?: string, overwrite?: boolean }} [opts]
 */
export function prepareUserSkuRecord(rawInput, opts = {}) {
  if (!rawInput || typeof rawInput !== 'object' || Array.isArray(rawInput)) {
    throw new SkuRegistryError('INVALID_SKU', 'SKU registration requires a JSON object', 400);
  }
  const recipeId = typeof rawInput.recipeId === 'string' ? rawInput.recipeId.trim() : '';
  let recipe;
  try {
    recipe = getRecipe(recipeId);
  } catch (err) {
    throw new SkuRegistryError('RECIPE_NOT_FOUND', err instanceof Error ? err.message : String(err), 404);
  }

  const skuCode = typeof rawInput.sku === 'string' ? rawInput.sku.trim() : '';
  if (skuCode.length < 3) {
    throw new SkuRegistryError('INVALID_SKU', 'Real-world SKU code (MPN / distributor part #) is required (min 3 chars)', 400);
  }
  const manufacturer = typeof rawInput.manufacturer === 'string' ? rawInput.manufacturer.trim() : '';
  if (manufacturer.length < 2) {
    throw new SkuRegistryError('INVALID_SKU', 'Real-world manufacturer / brand name is required (min 2 chars)', 400);
  }
  const retailChannel = typeof rawInput.retailChannel === 'string' ? rawInput.retailChannel.trim() : '';
  if (retailChannel.length < 3) {
    throw new SkuRegistryError('INVALID_SKU', 'Supplier / retailChannel is required (e.g. Ferguson Plumbing Supply, Graybar, ABC Supply)', 400);
  }

  if (rawInput.params !== undefined) {
    if (!rawInput.params || typeof rawInput.params !== 'object' || Array.isArray(rawInput.params)) {
      throw new SkuRegistryError('INVALID_SKU', '"params" must be a plain key-value object of numeric recipe parameters', 400);
    }
  }

  for (const strKey of ['series', 'name', 'retailCategory', 'csiDivision', 'nominalCallout', 'pascalSkuId', 'specUrl', 'unitOfMeasure', 'slug']) {
    if (rawInput[strKey] !== undefined && typeof rawInput[strKey] !== 'string') {
      throw new SkuRegistryError('INVALID_SKU', `"${strKey}" must be a string when provided`, 400);
    }
  }

  const dataDir = path.resolve(opts.dataDir || DEFAULT_SKU_DATA_DIR);
  const userFile = path.resolve(opts.userSkusFile || path.join(dataDir, 'user-skus.json'));
  const existingUser = readUserSkusList(userFile);

  const sanitizedSkuPart = skuCode.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  let derivedSlug;
  if (typeof rawInput.slug === 'string' && rawInput.slug.trim()) {
    derivedSlug = rawInput.slug.trim();
  } else {
    if (sanitizedSkuPart.length < 2) {
      throw new SkuRegistryError('INVALID_SKU', `SKU "${skuCode}" must contain at least 2 alphanumeric characters to derive a unique slug`, 400);
    }
    derivedSlug = `sku-${sanitizedSkuPart}`.slice(0, 64).replace(/-+$/g, '');
  }

  const existingMatches = existingUser
    .map((u, idx) => ({ u, idx }))
    .filter(({ u }) => String(u.sku || '').toLowerCase() === skuCode.toLowerCase() || u.slug === derivedSlug);

  if (existingMatches.length > 1) {
    throw new SkuRegistryError(
      'SKU_CONFLICT',
      `SKU "${skuCode}" / slug "${derivedSlug}" collides with multiple existing user SKUs`,
      409,
    );
  }
  const existingMatch = existingMatches[0] || null;
  if (existingMatch && !opts.overwrite) {
    throw new SkuRegistryError(
      'SKU_CONFLICT',
      `User SKU "${skuCode}" (slug "${derivedSlug}") is already registered (pass overwrite: true to update)`,
      409,
    );
  }
  const prev = existingMatch ? existingMatch.u : null;

  let estUnitPriceUsd;
  if (rawInput.estUnitPriceUsd === undefined) {
    estUnitPriceUsd = prev && typeof prev.estUnitPriceUsd === 'number' ? prev.estUnitPriceUsd : 0;
  } else if (typeof rawInput.estUnitPriceUsd === 'number' && Number.isFinite(rawInput.estUnitPriceUsd)) {
    estUnitPriceUsd = rawInput.estUnitPriceUsd;
  } else {
    throw new SkuRegistryError('INVALID_SKU', '"estUnitPriceUsd" must be a finite non-negative number', 400);
  }

  const baseParams = recipe.variants?.[0]?.params || {};
  const prevParams = prev && prev.recipeId === recipe.id && prev.params && typeof prev.params === 'object' ? prev.params : {};
  const overrideParams = rawInput.params || {};

  const pickStr = (val, prevVal, fallback) => {
    if (typeof val === 'string' && val.trim()) return val.trim();
    if (typeof prevVal === 'string' && prevVal.trim()) return prevVal.trim();
    return fallback;
  };

  const specUrlValue =
    rawInput.specUrl !== undefined
      ? rawInput.specUrl.trim()
      : typeof prev?.specUrl === 'string'
        ? prev.specUrl.trim()
        : '';
  const pascalSkuIdValue =
    rawInput.pascalSkuId !== undefined
      ? rawInput.pascalSkuId.trim()
      : typeof prev?.pascalSkuId === 'string'
        ? prev.pascalSkuId.trim()
        : '';

  const candidate = {
    sku: skuCode,
    slug: derivedSlug,
    manufacturer,
    series: pickStr(rawInput.series, prev?.series, 'Pro Spec'),
    name: pickStr(rawInput.name, prev?.name, `${manufacturer} ${skuCode} ${recipe.variants?.[0]?.name || recipe.id}`),
    trade: recipe.trade,
    retailCategory: pickStr(rawInput.retailCategory, prev?.retailCategory, recipe.category),
    retailChannel,
    csiDivision: pickStr(rawInput.csiDivision, prev?.csiDivision, '00 00 00'),
    nominalCallout: pickStr(rawInput.nominalCallout, prev?.nominalCallout, skuCode),
    ...(pascalSkuIdValue ? { pascalSkuId: pascalSkuIdValue } : {}),
    ...(specUrlValue ? { specUrl: specUrlValue } : {}),
    unitOfMeasure: pickStr(rawInput.unitOfMeasure, prev?.unitOfMeasure, 'ea'),
    estUnitPriceUsd,
    recipeId: recipe.id,
    ...(rawInput.chordMm !== undefined
      ? { chordMm: rawInput.chordMm }
      : prev?.chordMm !== undefined
        ? { chordMm: prev.chordMm }
        : {}),
    params: { ...baseParams, ...prevParams, ...overrideParams },
  };

  const validated = validateSkuRecord(candidate);

  // Ensure no collision against built-in SKU files (excluding user-skus.json)
  const builtIns = loadBuiltInSkus(dataDir);
  for (const ex of builtIns) {
    if (ex.sku.toLowerCase() === validated.sku.toLowerCase() || ex.slug.toLowerCase() === validated.slug.toLowerCase()) {
      throw new SkuRegistryError(
        'SKU_CONFLICT',
        `SKU "${validated.sku}" (slug "${validated.slug}") already exists in the built-in catalog`,
        409,
      );
    }
  }

  return {
    record: validated,
    dataDir,
    userFile,
    overwrite: Boolean(opts.overwrite),
    updated: Boolean(existingMatch),
    previousSlug: prev?.slug && prev.slug !== validated.slug ? prev.slug : null,
  };
}

/**
 * Atomically commit a prepared user SKU record to `user-skus.json` and invalidate cache.
 * Re-validates cross-entry uniqueness against live disk state before renaming.
 */
export function commitUserSkuRecord(prepared) {
  const { record: validated, dataDir, userFile, overwrite } = prepared;
  const existingUser = readUserSkusList(userFile);

  // Re-verify no collision against built-in SKU files
  const builtIns = loadBuiltInSkus(dataDir);
  for (const ex of builtIns) {
    if (ex.sku.toLowerCase() === validated.sku.toLowerCase() || ex.slug.toLowerCase() === validated.slug.toLowerCase()) {
      throw new SkuRegistryError(
        'SKU_CONFLICT',
        `SKU "${validated.sku}" (slug "${validated.slug}") already exists in the built-in catalog`,
        409,
      );
    }
  }

  const matches = existingUser
    .map((u, idx) => ({ u, idx }))
    .filter(
      ({ u }) =>
        String(u.sku || '').toLowerCase() === validated.sku.toLowerCase() ||
        String(u.slug || '').toLowerCase() === validated.slug.toLowerCase(),
    );

  if (matches.length > 1) {
    throw new SkuRegistryError(
      'SKU_CONFLICT',
      `SKU "${validated.sku}" / slug "${validated.slug}" collides with multiple existing user SKUs`,
      409,
    );
  }
  const existingIdx = matches.length === 1 ? matches[0].idx : -1;
  const previousSlug = existingIdx >= 0 && existingUser[existingIdx]?.slug !== validated.slug ? existingUser[existingIdx].slug : null;

  let updated = false;
  const nextList = [...existingUser];
  if (existingIdx >= 0) {
    if (!overwrite) {
      throw new SkuRegistryError(
        'SKU_CONFLICT',
        `User SKU "${validated.sku}" (slug "${validated.slug}") is already registered (pass overwrite: true to update)`,
        409,
      );
    }
    nextList[existingIdx] = validated;
    updated = true;
  } else {
    nextList.push(validated);
  }

  // Final defensive cross-entry uniqueness invariant before persisting
  const checkSkus = new Set();
  const checkSlugs = new Set();
  for (const item of nextList) {
    const kSku = String(item.sku || '').toLowerCase();
    const kSlug = String(item.slug || '').toLowerCase();
    if (checkSkus.has(kSku) || checkSlugs.has(kSlug)) {
      throw new SkuRegistryError('SKU_CONFLICT', `Duplicate SKU or slug detected for "${validated.sku}"`, 409);
    }
    checkSkus.add(kSku);
    checkSlugs.add(kSlug);
  }

  fs.mkdirSync(path.dirname(userFile), { recursive: true });
  const tmpFile = `${userFile}.${crypto.randomUUID()}.tmp`;
  try {
    fs.writeFileSync(tmpFile, `${JSON.stringify(nextList, null, 2)}\n`);
    fs.renameSync(tmpFile, userFile);
  } catch {
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {
      // best-effort cleanup
    }
    throw new SkuRegistryError('STORAGE_ERROR', 'Failed to persist user SKU catalog', 500);
  }

  // Targeted invalidation: drop only cache entries referencing this userFile
  const resolvedUserFile = path.resolve(userFile);
  const suffix = `::${resolvedUserFile}`;
  for (const key of catalogCache.keys()) {
    if (key.endsWith(suffix)) {
      catalogCache.delete(key);
    }
  }
  return { record: validated, filePath: userFile, updated, previousSlug };
}

/**
 * Register a real-world manufacturer/supply-house SKU (e.g. Ferguson Plumbing Supply,
 * Graybar, Hajoca, ABC Supply, Marvin Pro Dealer, or manufacturer spec sheet) into
 * `data/skus/user-skus.json` so it becomes a permanent, reusable, priced catalog asset.
 *
 * @param {Record<string, any>} rawInput
 * @param {{ dataDir?: string, userSkusFile?: string, overwrite?: boolean }} [opts]
 */
export function registerUserSku(rawInput, opts = {}) {
  const prepared = prepareUserSkuRecord(rawInput, opts);
  return commitUserSkuRecord(prepared);
}

function readAndValidateSkuFile(full, seenSku, seenSlug, list) {
  const label = path.basename(full);
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
  } catch {
    throw new SkuRegistryError('STORAGE_ERROR', `SKU data file "${label}" could not be read or parsed as JSON`, 500);
  }
  if (!Array.isArray(parsed)) {
    throw new SkuRegistryError('STORAGE_ERROR', `SKU data file "${label}" must export a JSON array`, 500);
  }
  for (const raw of parsed) {
    const rec = validateSkuRecord(raw);
    const skuKey = rec.sku.toLowerCase();
    const slugKey = rec.slug.toLowerCase();
    if (seenSku.has(skuKey)) {
      throw new SkuRegistryError('SKU_CONFLICT', `Duplicate SKU "${rec.sku}" found in ${label}`, 409);
    }
    if (seenSlug.has(slugKey)) {
      throw new SkuRegistryError('SKU_CONFLICT', `Duplicate SKU slug "${rec.slug}" found in ${label}`, 409);
    }
    seenSku.add(skuKey);
    seenSlug.add(slugKey);
    list.push(rec);
  }
}

function loadBuiltInSkus(dataDir, { reload = false } = {}) {
  const resolvedDataDir = path.resolve(dataDir);
  if (!reload && builtInCache.has(resolvedDataDir)) {
    return builtInCache.get(resolvedDataDir);
  }
  const defaultUserFile = path.join(resolvedDataDir, 'user-skus.json');
  let dirEntries;
  try {
    dirEntries = fs.readdirSync(resolvedDataDir);
  } catch {
    throw new SkuRegistryError('STORAGE_ERROR', `SKU data directory "${path.basename(resolvedDataDir)}" could not be read`, 500);
  }
  const filePaths = dirEntries
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => path.join(resolvedDataDir, f))
    .filter((full) => full !== defaultUserFile);

  const list = [];
  const seenSku = new Set();
  const seenSlug = new Set();
  for (const full of filePaths) {
    readAndValidateSkuFile(full, seenSku, seenSlug, list);
  }
  const frozen = Object.freeze(list);
  builtInCache.set(resolvedDataDir, frozen);
  return frozen;
}

/**
 * Load all real-world SKUs from `data/skus/*.json` (plus optional external `userSkusFile`),
 * cached per resolved `(dataDir, activeUserSkusFile)` until invalidated by a write or `reload: true`.
 * When an external `userSkusFile` is passed, the default `data/skus/user-skus.json` is excluded so
 * callers get clean isolation against their custom store.
 * @param {{ dataDir?: string, userSkusFile?: string, reload?: boolean }} [opts]
 * @returns {ReadonlyArray<object>}
 */
export function loadSkuCatalog(opts = {}) {
  const dataDir = path.resolve(opts.dataDir || DEFAULT_SKU_DATA_DIR);
  const activeUserFile = normalizeUserSkusPath(dataDir, opts.userSkusFile);
  const cacheKey = catalogCacheKey(dataDir, activeUserFile);
  if (!opts.reload && catalogCache.has(cacheKey)) {
    return catalogCache.get(cacheKey);
  }

  const builtIns = loadBuiltInSkus(dataDir, { reload: Boolean(opts.reload) });
  const list = [...builtIns];
  const seenSku = new Set(builtIns.map((r) => r.sku.toLowerCase()));
  const seenSlug = new Set(builtIns.map((r) => r.slug.toLowerCase()));

  if (fs.existsSync(activeUserFile)) {
    readAndValidateSkuFile(activeUserFile, seenSku, seenSlug, list);
  }

  const frozen = Object.freeze(list);
  catalogCache.set(cacheKey, frozen);
  return frozen;
}

/**
 * Query/filter registered real-world SKUs.
 * @param {{
 *   trade?: string,
 *   manufacturer?: string,
 *   channel?: string,
 *   recipeId?: string,
 *   category?: string,
 *   search?: string,
 *   pascalOnly?: boolean,
 *   dataDir?: string,
 *   userSkusFile?: string,
 * }} [filter]
 */
export function listSkus(filter = {}) {
  let items = [...loadSkuCatalog({ dataDir: filter.dataDir, userSkusFile: filter.userSkusFile })];
  if (filter.trade) {
    const t = String(filter.trade).trim().toLowerCase();
    items = items.filter((it) => String(it.trade || '').toLowerCase() === t);
  }
  if (filter.manufacturer) {
    const m = String(filter.manufacturer).trim().toLowerCase();
    items = items.filter((it) => it.manufacturer.toLowerCase().includes(m));
  }
  if (filter.channel) {
    const ch = String(filter.channel).trim().toLowerCase();
    items = items.filter((it) => it.retailChannel.toLowerCase().includes(ch));
  }
  if (filter.recipeId) {
    const rid = String(filter.recipeId).trim().toLowerCase();
    items = items.filter((it) => String(it.recipeId || '').toLowerCase() === rid);
  }
  if (filter.category) {
    const c = String(filter.category).trim().toLowerCase();
    items = items.filter((it) => it.retailCategory.toLowerCase().includes(c));
  }
  if (filter.pascalOnly) {
    items = items.filter((it) => Boolean(it.pascalSkuId));
  }
  if (filter.search) {
    const toks = String(filter.search).toLowerCase().split(/\s+/).filter(Boolean);
    items = items.filter((it) => {
      const hay = `${it.sku} ${it.slug} ${it.name} ${it.manufacturer} ${it.series} ${it.retailChannel} ${it.nominalCallout} ${it.retailCategory} ${it.csiDivision} ${it.pascalSkuId || ''}`.toLowerCase();
      return toks.every((tok) => hay.includes(tok));
    });
  }
  return items;
}

/**
 * Look up a single SKU by exact SKU code (case-insensitive) or slug.
 * @param {string} skuOrSlug
 * @param {{ dataDir?: string, userSkusFile?: string }} [opts]
 */
export function getSku(skuOrSlug, opts = {}) {
  const needle = String(skuOrSlug || '').trim().toLowerCase();
  const hit = loadSkuCatalog({ dataDir: opts.dataDir, userSkusFile: opts.userSkusFile }).find(
    (it) => it.sku.toLowerCase() === needle || it.slug.toLowerCase() === needle,
  );
  if (!hit) {
    throw new Error(`Unknown SKU "${skuOrSlug}". Run "solidcraft-glb-forge skus" to see available real-world SKUs.`);
  }
  return hit;
}

/**
 * Summarize the SKU catalog counts by trade, manufacturer, and retail department.
 * Supports the same filter options as `listSkus`.
 * @param {{
 *   trade?: string,
 *   manufacturer?: string,
 *   channel?: string,
 *   recipeId?: string,
 *   category?: string,
 *   search?: string,
 *   pascalOnly?: boolean,
 *   dataDir?: string,
 *   userSkusFile?: string,
 * }} [opts]
 */
export function summarizeSkuCatalog(opts = {}) {
  const all = listSkus(opts);
  const byTrade = Object.create(null);
  const byManufacturer = Object.create(null);
  const byDepartment = Object.create(null);
  let pascalLinked = 0;

  for (const it of all) {
    byTrade[it.trade] = (byTrade[it.trade] || 0) + 1;
    byManufacturer[it.manufacturer] = (byManufacturer[it.manufacturer] || 0) + 1;
    const dept = it.retailCategory
      .split('>')
      .slice(0, 2)
      .map((s) => s.trim())
      .filter(Boolean)
      .join(' > ');
    byDepartment[dept] = (byDepartment[dept] || 0) + 1;
    if (it.pascalSkuId) pascalLinked += 1;
  }

  return {
    totalSkus: all.length,
    manufacturersCount: Object.keys(byManufacturer).length,
    pascalLinkedCount: pascalLinked,
    byTrade: { ...byTrade },
    byManufacturer: { ...byManufacturer },
    byDepartment: { ...byDepartment },
  };
}

/**
 * Parse a simple RFC-4180 CSV line supporting double-quoted fields.
 * Throws on unclosed double-quoted fields.
 * @param {string} line
 * @returns {string[]}
 */
function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (inQuotes) {
    throw new Error('Malformed CSV row: unclosed double-quoted field');
  }
  out.push(cur.trim());
  return out;
}

/**
 * Import & validate custom real-world SKU records from an external JSON or CSV file
 * (e.g., exported from a Home Depot Pro / distributor BOM sheet).
 *
 * CSV columns:
 *   sku,slug,manufacturer,series,name,trade,retailCategory,retailChannel,csiDivision,
 *   nominalCallout,unitOfMeasure,estUnitPriceUsd,recipeId,paramsJson[,pascalSkuId]
 *
 * @param {string} filePath
 * @returns {{ imported: object[], errors: Array<{ row: number, sku: string, error: string }> }}
 */
export function importSkusFromFile(filePath) {
  const abs = path.resolve(filePath);
  const ext = path.extname(abs).toLowerCase();
  const rawText = fs.readFileSync(abs, 'utf8').replace(/^\uFEFF/, '');
  /** @type {Array<{ record?: any, rawParamsJson?: string, parseError?: string, skuHint?: string }>} */
  const rawEntries = [];
  let isCsv = false;

  if (ext === '.json') {
    const parsed = JSON.parse(rawText);
    if (!Array.isArray(parsed)) {
      throw new Error('JSON SKU import file must contain a top-level array');
    }
    for (const rec of parsed) {
      rawEntries.push({ record: rec });
    }
  } else if (ext === '.csv') {
    isCsv = true;
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('#'));
    if (lines.length < 2) {
      throw new Error('CSV SKU import file must contain a header row and at least one data row');
    }
    const headers = parseCsvLine(lines[0]);
    for (let r = 1; r < lines.length; r += 1) {
      let cols;
      try {
        cols = parseCsvLine(lines[r]);
      } catch (err) {
        rawEntries.push({
          parseError: err instanceof Error ? err.message : String(err),
          skuHint: `row-${r}`,
        });
        continue;
      }
      const obj = Object.create(null);
      headers.forEach((h, idx) => {
        if (h && !FORBIDDEN_OBJECT_KEYS.has(h)) {
          obj[h] = cols[idx] ?? '';
        }
      });

      const priceRaw = obj.estUnitPriceUsd === undefined || obj.estUnitPriceUsd === '' ? '0' : String(obj.estUnitPriceUsd).trim();
      const parsedPrice = Number(priceRaw);
      if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
        rawEntries.push({
          parseError: `Invalid estUnitPriceUsd "${priceRaw}": must be a finite non-negative number`,
          skuHint: obj.sku || `row-${r}`,
        });
        continue;
      }

      const skuStem = String(obj.sku || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const derivedSlug = obj.slug ? obj.slug : skuStem.length >= 2 ? `sku-${skuStem}`.slice(0, 64).replace(/-+$/g, '') : '';

      rawEntries.push({
        record: {
          sku: obj.sku,
          slug: derivedSlug,
          manufacturer: obj.manufacturer,
          series: obj.series || 'Standard',
          name: obj.name,
          trade: obj.trade,
          retailCategory: obj.retailCategory || 'Building Materials',
          retailChannel: obj.retailChannel || 'Home Depot Pro Import',
          csiDivision: obj.csiDivision || '00 00 00',
          nominalCallout: obj.nominalCallout || obj.sku,
          ...(obj.pascalSkuId ? { pascalSkuId: obj.pascalSkuId } : {}),
          ...(obj.specUrl ? { specUrl: obj.specUrl } : {}),
          unitOfMeasure: obj.unitOfMeasure || 'ea',
          estUnitPriceUsd: parsedPrice,
          recipeId: obj.recipeId,
        },
        rawParamsJson: obj.paramsJson || '',
      });
    }
  } else {
    throw new Error('Unsupported import format: use .json or .csv');
  }

  const imported = [];
  const errors = [];
  const seenSkus = new Set();
  const seenSlugs = new Set();
  rawEntries.forEach((entry, i) => {
    try {
      if (entry.parseError) {
        throw new Error(entry.parseError);
      }
      let candidate = entry.record;
      if (isCsv) {
        const parsedParams = entry.rawParamsJson ? JSON.parse(entry.rawParamsJson) : {};
        if (!parsedParams || typeof parsedParams !== 'object' || Array.isArray(parsedParams)) {
          throw new Error('paramsJson must decode to a JSON object');
        }
        candidate = { ...candidate, params: sanitizePlainParamsObject(parsedParams) };
      }
      const validated = validateSkuRecord(candidate);
      const skuKey = validated.sku.toLowerCase();
      const slugKey = validated.slug.toLowerCase();
      if (seenSkus.has(skuKey)) {
        throw new Error(`Duplicate SKU "${validated.sku}" in import file`);
      }
      if (seenSlugs.has(slugKey)) {
        throw new Error(`Duplicate slug "${validated.slug}" in import file`);
      }
      seenSkus.add(skuKey);
      seenSlugs.add(slugKey);
      imported.push(validated);
    } catch (err) {
      errors.push({
        row: i + 1,
        sku: entry.record?.sku || entry.skuHint || `row-${i + 1}`,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  return { imported, errors };
}

/**
 * Compile a multi-SKU chunk into one combined SolidCraft JSON command script
 * separated by `file.new` so a single `solidcraft-cli run` builds 10–15 SKUs in one SSH hop.
 *
 * @param {Array<object>} skuChunk
 * @param {{ exportStep?: boolean, chordMmOverride?: number }} [options]
 */
export function compileSkuChunk(skuChunk, options = {}) {
  const commands = [];
  const resolved = [];

  skuChunk.forEach((skuRec, idx) => {
    const recipe = getRecipe(skuRec.recipeId);
    if (idx > 0) {
      commands.push({ command: 'file.new', params: { name: skuRec.slug } });
    }
    const { commands: skuCmds, resolvedVariants } = compileRecipeBatch(
      recipe,
      [
        {
          slug: skuRec.slug,
          name: skuRec.name,
          params: skuRec.params,
          chordMm: skuRec.chordMm,
        },
      ],
      {
        exportStep: Boolean(options.exportStep),
        chordMmOverride: options.chordMmOverride,
      },
    );
    commands.push(...skuCmds);
    resolved.push({ skuRec, rv: resolvedVariants[0] });
  });

  return { commands, resolved };
}

/**
 * High-speed batched parallel forge for real-world SKUs.
 * Groups SKUs into chunks of `batchSize` (default 10) per `solidcraft-cli run` invocation
 * and dispatches up to `concurrency` (default 4) parallel build workers.
 *
 * @param {{
 *   skus?: Array<object>,
 *   sku?: string,
 *   trade?: string,
 *   manufacturer?: string,
 *   channel?: string,
 *   category?: string,
 *   pascalOnly?: boolean,
 *   recipeId?: string,
 *   search?: string,
 *   dataDir?: string,
 *   userSkusFile?: string,
 *   exportStep?: boolean,
 *   chordMmOverride?: number,
 *   batchSize?: number,
 *   concurrency?: number,
 *   timeoutMs?: number,
 *   outDir?: string,
 *   localBin?: string,
 *   sshHost?: string,
 *   remoteBin?: string,
 *   onProgress?: (msg: string) => void,
 * }} [options]
 */
export async function buildSkuCatalog(options = {}) {
  const outDir = path.resolve(options.outDir || DEFAULT_SKU_OUT_DIR);
  fs.mkdirSync(outDir, { recursive: true });

  const selected = options.skus
    ? options.skus.map((r) => validateSkuRecord(r))
    : options.sku
      ? [getSku(options.sku, { dataDir: options.dataDir, userSkusFile: options.userSkusFile })]
      : listSkus({
          dataDir: options.dataDir,
          userSkusFile: options.userSkusFile,
          trade: options.trade,
          manufacturer: options.manufacturer,
          channel: options.channel,
          category: options.category,
          pascalOnly: options.pascalOnly,
          recipeId: options.recipeId,
          search: options.search,
        });

  // Guard against silent mid-batch .glb overwrites when callers pass custom `skus`
  const seenBatchSkus = new Set();
  const seenBatchSlugs = new Set();
  for (const s of selected) {
    const skuKey = s.sku.toLowerCase();
    const slugKey = s.slug.toLowerCase();
    if (seenBatchSkus.has(skuKey)) {
      throw new Error(`Duplicate SKU "${s.sku}" in buildSkuCatalog batch`);
    }
    if (seenBatchSlugs.has(slugKey)) {
      throw new Error(`Duplicate slug "${s.slug}" in buildSkuCatalog batch`);
    }
    seenBatchSkus.add(skuKey);
    seenBatchSlugs.add(slugKey);
  }

  if (selected.length === 0) {
    throw new Error('No real-world SKUs matched the requested filter');
  }

  const versionInfo = await getSolidcraftVersion({
    localBin: options.localBin,
    sshHost: options.sshHost,
    remoteBin: options.remoteBin,
  });

  const rawBatch = options.batchSize === undefined || options.batchSize === null || options.batchSize === '' ? 10 : Number(options.batchSize);
  const rawConc = options.concurrency === undefined || options.concurrency === null || options.concurrency === '' ? 4 : Number(options.concurrency);
  const rawTimeout = options.timeoutMs === undefined || options.timeoutMs === null || options.timeoutMs === '' ? 180_000 : Number(options.timeoutMs);
  if (!Number.isInteger(rawBatch) || rawBatch < 1) {
    throw new Error(`Invalid batchSize "${options.batchSize}": must be a finite integer >= 1`);
  }
  if (!Number.isInteger(rawConc) || rawConc < 1) {
    throw new Error(`Invalid concurrency "${options.concurrency}": must be a finite integer >= 1`);
  }
  if (!Number.isFinite(rawTimeout) || rawTimeout < 1_000) {
    throw new Error(`Invalid timeoutMs "${options.timeoutMs}": must be a finite number >= 1000`);
  }

  const batchSize = Math.max(1, Math.min(25, rawBatch));
  const concurrency = Math.max(1, Math.min(8, rawConc));
  const timeoutMs = Math.floor(rawTimeout);
  const chunks = [];
  for (let i = 0; i < selected.length; i += batchSize) {
    chunks.push(selected.slice(i, i + batchSize));
  }

  const tStart = Date.now();
  options.onProgress?.(
    `Forging ${selected.length} real-world SKUs across ${chunks.length} batched job(s) (batchSize=${batchSize}, concurrency=${concurrency})...`,
  );

  const chunkResults = new Array(chunks.length);
  let nextChunkIdx = 0;

  async function worker() {
    while (true) {
      const idx = nextChunkIdx++;
      if (idx >= chunks.length) return;
      const chunk = chunks[idx];
      const { commands, resolved } = compileSkuChunk(chunk, {
        exportStep: Boolean(options.exportStep),
        chordMmOverride: options.chordMmOverride,
      });

      let runResult;
      try {
        runResult = await runSolidcraftScript({
          commands,
          outDir,
          localBin: options.localBin,
          sshHost: options.sshHost,
          remoteBin: options.remoteBin,
          timeoutMs,
        });
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        const chunkItems = [];
        const chunkFailures = [];
        for (const { skuRec, rv } of resolved) {
          chunkItems.push({
            id: rv.slug,
            slug: rv.slug,
            sku: skuRec.sku,
            manufacturer: skuRec.manufacturer,
            series: skuRec.series,
            name: skuRec.name,
            trade: rv.trade,
            recipeId: rv.recipeId,
            category: rv.category,
            retailCategory: skuRec.retailCategory,
            retailChannel: skuRec.retailChannel,
            csiDivision: skuRec.csiDivision,
            nominalCallout: skuRec.nominalCallout,
            ...(skuRec.pascalSkuId ? { pascalSkuId: skuRec.pascalSkuId } : {}),
            ...(skuRec.specUrl ? { specUrl: skuRec.specUrl } : {}),
            unitOfMeasure: skuRec.unitOfMeasure,
            estUnitPriceUsd: skuRec.estUnitPriceUsd,
            ...(skuRec.dimensionsImperial ? { dimensionsImperial: skuRec.dimensionsImperial } : {}),
            codeRef: rv.codeRef,
            dimensionsMm: [0, 0, 0],
            glbBytes: 0,
            triangles: 0,
            chordMm: rv.chordMm,
            modelPath: `./${rv.glbRel.replace(/\\/g, '/')}`,
            ...(rv.stepRel ? { stepPath: `./${rv.stepRel.replace(/\\/g, '/')}` } : {}),
            thumbnailPath: `./thumbnails/${rv.slug}.png`,
            verified: false,
          });
          chunkFailures.push({
            sku: skuRec.sku,
            slug: rv.slug,
            recipeId: rv.recipeId,
            issues: [`SolidCraft chunk execution failed: ${errMsg}`],
          });
        }
        options.onProgress?.(`  Batch ${idx + 1}/${chunks.length}: 0/${chunkItems.length} SKUs verified (chunk error: ${errMsg})`);
        chunkResults[idx] = { chunkItems, chunkFailures };
        continue;
      }

      const chunkItems = [];
      const chunkFailures = [];
      for (const { skuRec, rv } of resolved) {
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
          sku: skuRec.sku,
          manufacturer: skuRec.manufacturer,
          series: skuRec.series,
          name: skuRec.name,
          trade: rv.trade,
          recipeId: rv.recipeId,
          category: rv.category,
          retailCategory: skuRec.retailCategory,
          retailChannel: skuRec.retailChannel,
          csiDivision: skuRec.csiDivision,
          nominalCallout: skuRec.nominalCallout,
          ...(skuRec.pascalSkuId ? { pascalSkuId: skuRec.pascalSkuId } : {}),
          unitOfMeasure: skuRec.unitOfMeasure,
          estUnitPriceUsd: skuRec.estUnitPriceUsd,
          ...(skuRec.dimensionsImperial ? { dimensionsImperial: skuRec.dimensionsImperial } : {}),
          codeRef: rv.codeRef,
          dimensionsMm: verification.dimensionsMm,
          glbBytes: verification.glbBytes || 0,
          triangles: verification.triangles || 0,
          chordMm: rv.chordMm,
          modelPath: `./${rv.glbRel.replace(/\\/g, '/')}`,
          ...(rv.stepRel ? { stepPath: `./${rv.stepRel.replace(/\\/g, '/')}` } : {}),
          thumbnailPath: `./thumbnails/${rv.slug}.png`,
          verified: verification.ok,
        };
        chunkItems.push(entry);
        if (!verification.ok) {
          chunkFailures.push({
            sku: skuRec.sku,
            slug: rv.slug,
            recipeId: rv.recipeId,
            issues: verification.issues,
          });
        }
      }

      const okCount = chunkItems.length - chunkFailures.length;
      options.onProgress?.(
        `  Batch ${idx + 1}/${chunks.length}: ${okCount}/${chunkItems.length} SKUs verified (${runResult.elapsedMs} ms ${versionInfo.mode} batch)`,
      );
      chunkResults[idx] = { chunkItems, chunkFailures };
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, chunks.length) }, () => worker()));

  const items = [];
  const failures = [];
  for (const cr of chunkResults) {
    if (!cr) continue;
    items.push(...cr.chunkItems);
    failures.push(...cr.chunkFailures);
  }

  const catalogPath = path.join(outDir, 'catalog.json');
  let mergedItems = items;
  if (options.mergeExisting && fs.existsSync(catalogPath)) {
    try {
      const prev = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
      if (Array.isArray(prev?.items)) {
        const freshKeys = new Set(items.map((it) => String(it.sku || '').toLowerCase()));
        const freshSlugs = new Set(items.map((it) => String(it.slug || '').toLowerCase()));
        const kept = prev.items.filter(
          (old) =>
            old &&
            !freshKeys.has(String(old.sku || '').toLowerCase()) &&
            !freshSlugs.has(String(old.slug || '').toLowerCase()),
        );
        mergedItems = [...kept, ...items];
      }
    } catch {
      // Fall back to fresh items if previous catalog is unreadable
    }
  }

  const catalog = {
    version: 1,
    catalogType: 'real-world-skus',
    license: 'MIT',
    generator: `solidcraft-glb-forge/${PACKAGE_VERSION} (${versionInfo.version}, mode=${versionInfo.mode})`,
    count: mergedItems.length,
    items: mergedItems,
  };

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

  const totalKb = Number((items.reduce((acc, it) => acc + (it.glbBytes || 0), 0) / 1024).toFixed(1));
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
