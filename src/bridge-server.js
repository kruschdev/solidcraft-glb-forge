/**
 * @module bridge-server
 * @description Live CORS-enabled HTTP Forge Bridge built on `@krusch/toolkit/http`
 * (`createExpressBricks`, `readBoundedJsonBody`, `okEnvelope`, `errorEnvelope`,
 * `attachGracefulShutdown`).
 *
 * Allows `@kruschdev/pascal-plugin-catalog` running inside Pascal Editor to:
 * - Stream all 606 pre-built real-world SKU `.glb` files (`GET /skus/<slug>.glb`)
 * - Inspect all 90 parametric B-rep recipes and parameter bounds (`GET /api/recipes`)
 * - Forge brand-new custom-sized `.glb` assets on demand (`POST /api/forge`) and load
 *   them live at `GET /custom/<slug>.glb` with deterministic content-addressed caching.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  attachGracefulShutdown,
  createExpressBricks,
  errorEnvelope,
  okEnvelope,
  readBoundedJsonBody,
} from '@krusch/toolkit/http';
import { buildSingleVariant, DEFAULT_OUT_DIR } from './catalog.js';
import { getRecipe, listRecipes } from './recipes/index.js';
import { assertSafeSlug, validateRecipeParams } from './schema.js';
import {
  commitUserSkuRecord,
  DEFAULT_SKU_DATA_DIR,
  DEFAULT_SKU_OUT_DIR,
  DEFAULT_USER_SKUS_FILE,
  listSkus,
  prepareUserSkuRecord,
  SkuRegistryError,
} from './sku-registry.js';

const pkgRoot = fileURLToPath(new URL('..', import.meta.url));
export const DEFAULT_CUSTOM_OUT_DIR = path.join(pkgRoot, 'out', 'custom');
export const DEFAULT_BRIDGE_HOST = process.env.SOLIDCRAFT_BRIDGE_HOST || '127.0.0.1';
export const DEFAULT_BRIDGE_PORT = Number(process.env.SOLIDCRAFT_BRIDGE_PORT || 4895);

const SERVICE_NAME = 'solidcraft-glb-forge-bridge';
const SERVICE_VERSION = '0.2.0';
const MAX_FORGE_BODY_BYTES = 64 * 1024;

function resolveGlbInside(baseDir, rawRel) {
  let decoded;
  try {
    decoded = decodeURIComponent(rawRel);
  } catch {
    return null;
  }
  if (!decoded || decoded.includes('\0') || decoded.includes('\\')) return null;
  const stripped = decoded.replace(/^\/+/, '');
  const full = path.resolve(baseDir, stripped);
  if (full !== baseDir && !full.startsWith(baseDir + path.sep)) return null;
  if (!full.toLowerCase().endsWith('.glb')) return null;
  return full;
}

function sendJson(res, status, payload) {
  if (res.writableEnded || res.destroyed || res.headersSent) return;
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', String(Buffer.byteLength(body, 'utf8')));
  res.end(body);
}

function stableHashSlug(recipeId, params, chordMm) {
  const canonicalKeys = Object.keys(params).sort();
  const canonical = JSON.stringify({
    recipeId,
    chordMm: chordMm ?? null,
    params: canonicalKeys.map((k) => [k, params[k]]),
  });
  const hash = crypto.createHash('sha256').update(canonical).digest('hex').slice(0, 10);
  const basePrefix = `custom-${recipeId}`.slice(0, 52).replace(/-+$/g, '');
  return assertSafeSlug(`${basePrefix}-${hash}`);
}

function loadCustomIndex(customDir) {
  const indexPath = path.join(customDir, 'index.json');
  const map = Object.create(null);
  if (!fs.existsSync(indexPath)) return map;
  try {
    const parsed = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      for (const [k, v] of Object.entries(parsed)) {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
        map[k] = v;
      }
    }
    return map;
  } catch {
    return map;
  }
}

function saveCustomIndex(customDir, indexMap) {
  fs.mkdirSync(customDir, { recursive: true });
  const indexPath = path.join(customDir, 'index.json');
  const tmpPath = `${indexPath}.${crypto.randomUUID()}.tmp`;
  try {
    fs.writeFileSync(tmpPath, `${JSON.stringify(indexMap, null, 2)}\n`);
    fs.renameSync(tmpPath, indexPath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // best-effort cleanup
    }
    throw err;
  }
}

const VALID_HOST_HEADER_RE =
  /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*|\[[0-9a-fA-F:]+\])(?::\d{1,5})?$/;

function resolveOriginBase(req, server) {
  const rawHost = typeof req.headers.host === 'string' ? req.headers.host.trim() : '';
  const addr = server.address();
  const fallbackPort = typeof addr === 'object' && addr ? addr.port : DEFAULT_BRIDGE_PORT;
  const safeHost = VALID_HOST_HEADER_RE.test(rawHost) ? rawHost : `${DEFAULT_BRIDGE_HOST}:${fallbackPort}`;
  const fwdProto = typeof req.headers['x-forwarded-proto'] === 'string'
    ? req.headers['x-forwarded-proto'].split(',')[0].trim().toLowerCase()
    : '';
  const proto = fwdProto === 'https' ? 'https' : 'http';
  return `${proto}://${safeHost}`;
}

function serializeRecipeSummary(recipe) {
  const defaultVariant = recipe.variants?.[0] ?? { slug: recipe.id, name: recipe.id, params: {} };
  return {
    id: recipe.id,
    trade: recipe.trade,
    category: recipe.category,
    codeRef: recipe.codeRef,
    description: recipe.description || defaultVariant.name,
    defaultChordMm: recipe.defaultChordMm ?? 0.6,
    parameterSchema: recipe.parameterSchema,
    defaultVariant: {
      slug: defaultVariant.slug,
      name: defaultVariant.name,
      params: defaultVariant.params,
    },
    variantsCount: recipe.variants?.length ?? 0,
  };
}

/**
 * Create the live CORS-enabled HTTP Forge Bridge server without binding a port yet.
 *
 * @param {{
 *   skusDir?: string,
 *   cadDir?: string,
 *   customDir?: string,
 *   corsOrigins?: string[],
 *   forgeVariant?: typeof buildSingleVariant,
 *   localBin?: string,
 *   sshHost?: string,
 *   remoteBin?: string,
 * }} [options]
 */
export function createForgeBridgeServer(options = {}) {
  const skusDir = path.resolve(options.skusDir || DEFAULT_SKU_OUT_DIR);
  const cadDir = path.resolve(options.cadDir || DEFAULT_OUT_DIR);
  const customDir = path.resolve(options.customDir || DEFAULT_CUSTOM_OUT_DIR);
  const skuDataDir = path.resolve(options.skuDataDir || DEFAULT_SKU_DATA_DIR);
  const userSkusFile = path.resolve(options.userSkusFile || DEFAULT_USER_SKUS_FILE);
  const forgeVariant = options.forgeVariant || buildSingleVariant;

  fs.mkdirSync(customDir, { recursive: true });
  const customIndex = loadCustomIndex(customDir);
  const inFlightBySlug = new Map();
  let registerChain = Promise.resolve();

  function enqueueRegister(fn) {
    const next = registerChain.then(fn, fn);
    registerChain = next.catch(() => {});
    return next;
  }

  const bricks = createExpressBricks({
    serviceName: SERVICE_NAME,
    version: SERVICE_VERSION,
    corsOrigins: options.corsOrigins || ['*'],
    healthCheck: () => ({
      recipesCount: listRecipes().length,
      customForgedCount: Object.keys(customIndex).length,
      skusDirExists: fs.existsSync(skusDir),
    }),
  });

  function serveGlbFile(req, res, baseDir, rawRel) {
    const full = resolveGlbInside(baseDir, rawRel);
    if (!full) {
      sendJson(res, 400, errorEnvelope('BAD_PATH', 'Invalid .glb path', null, SERVICE_NAME));
      return;
    }
    let stat;
    try {
      stat = fs.statSync(full);
    } catch {
      sendJson(res, 404, errorEnvelope('NOT_FOUND', 'GLB asset not found', null, SERVICE_NAME));
      return;
    }
    if (!stat.isFile()) {
      sendJson(res, 404, errorEnvelope('NOT_FOUND', 'GLB asset not found', null, SERVICE_NAME));
      return;
    }
    res.statusCode = 200;
    res.setHeader('Content-Type', 'model/gltf-binary');
    res.setHeader('Content-Length', String(stat.size));
    res.setHeader('Cache-Control', 'public, max-age=3600');
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(full);
    stream.on('error', () => {
      if (!res.headersSent) {
        sendJson(res, 404, errorEnvelope('NOT_FOUND', 'GLB asset could not be read', null, SERVICE_NAME));
      } else {
        res.destroy();
      }
    });
    res.on('close', () => {
      if (!stream.destroyed) stream.destroy();
    });
    stream.pipe(res);
  }

  const server = http.createServer(async (req, res) => {
    try {
      bricks.requestContextMiddleware(req, res);
      bricks.corsMiddleware(req, res);
      if (res.writableEnded) return;

      const method = (req.method || 'GET').toUpperCase();
      const parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
      const { pathname, searchParams } = parsedUrl;

      if (method === 'GET' && pathname === '/health') {
        await bricks.healthHandler(req, res);
        return;
      }
      if (method === 'GET' && pathname === '/doctor') {
        await bricks.doctorHandler(req, res);
        return;
      }

      if ((method === 'GET' || method === 'HEAD') && pathname.startsWith('/skus/')) {
        serveGlbFile(req, res, skusDir, pathname.slice('/skus/'.length));
        return;
      }
      if ((method === 'GET' || method === 'HEAD') && pathname.startsWith('/custom/')) {
        serveGlbFile(req, res, customDir, pathname.slice('/custom/'.length));
        return;
      }
      if ((method === 'GET' || method === 'HEAD') && pathname.startsWith('/cad/')) {
        serveGlbFile(req, res, cadDir, pathname.slice('/cad/'.length));
        return;
      }

      if (method === 'GET' && pathname === '/api/recipes') {
        const trade = searchParams.get('trade')?.trim() || undefined;
        const query = searchParams.get('query')?.trim().toLowerCase() || '';
        let list = listRecipes(trade).map(serializeRecipeSummary);
        if (query) {
          list = list.filter((r) =>
            `${r.id} ${r.trade} ${r.category} ${r.description} ${r.codeRef}`.toLowerCase().includes(query),
          );
        }
        sendJson(
          res,
          200,
          okEnvelope(SERVICE_NAME, `Found ${list.length} parametric B-rep recipe(s).`, {
            count: list.length,
            recipes: list,
          }),
        );
        return;
      }

      if (method === 'GET' && pathname === '/api/custom') {
        const items = Object.values(customIndex);
        sendJson(
          res,
          200,
          okEnvelope(SERVICE_NAME, `Found ${items.length} custom forged GLB asset(s).`, {
            count: items.length,
            items,
          }),
        );
        return;
      }

      if (method === 'GET' && pathname === '/api/skus') {
        const trade = searchParams.get('trade')?.trim().toLowerCase() || '';
        const manufacturer = searchParams.get('manufacturer')?.trim().toLowerCase() || '';
        const channel = searchParams.get('channel')?.trim().toLowerCase() || '';
        const recipeId = searchParams.get('recipeId')?.trim() || '';
        const category = searchParams.get('category')?.trim().toLowerCase() || '';
        const pascalOnly = searchParams.get('pascalOnly') === 'true';
        const query = searchParams.get('query')?.trim().toLowerCase() || '';
        const limitParam = searchParams.get('limit');
        const limitRaw = limitParam !== null && limitParam !== '' ? Number(limitParam) : 100;
        const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.max(1, Math.min(1000, Math.floor(limitRaw))) : 100;
        const offsetParam = searchParams.get('offset');
        const offsetRaw = offsetParam !== null && offsetParam !== '' ? Number(offsetParam) : 0;
        const offset = Number.isFinite(offsetRaw) && offsetRaw >= 0 ? Math.floor(offsetRaw) : 0;

        const list = listSkus({
          dataDir: skuDataDir,
          userSkusFile,
          trade: trade || undefined,
          manufacturer: manufacturer || undefined,
          channel: channel || undefined,
          recipeId: recipeId || undefined,
          category: category || undefined,
          pascalOnly,
          search: query || undefined,
        });
        const sliced = list.slice(offset, offset + limit).map((it) => ({
          ...it,
          modelPath: `/skus/${it.slug}.glb`,
          glbReady: fs.existsSync(path.join(skusDir, `${it.slug}.glb`)),
        }));
        sendJson(
          res,
          200,
          okEnvelope(SERVICE_NAME, `Found ${list.length} real-world SKU(s) (returning ${sliced.length}).`, {
            total: list.length,
            offset,
            limit,
            count: sliced.length,
            skus: sliced,
          }),
        );
        return;
      }

      if (method === 'POST' && pathname === '/api/skus/register') {
        const body = await readBoundedJsonBody(req, res, {
          maxBytes: MAX_FORGE_BODY_BYTES,
          tool: SERVICE_NAME,
        });
        if (body === null) return;

        await enqueueRegister(async () => {
          let prepared;
          try {
            prepared = prepareUserSkuRecord(body, {
              dataDir: skuDataDir,
              userSkusFile,
              overwrite: Boolean(body.overwrite),
            });
          } catch (err) {
            if (err instanceof SkuRegistryError) {
              const safeMsg = err.statusCode >= 500 ? 'Failed to load or validate user SKU catalog' : err.message;
              sendJson(res, err.statusCode, errorEnvelope(err.code, safeMsg, null, SERVICE_NAME));
            } else {
              sendJson(
                res,
                400,
                errorEnvelope('INVALID_SKU', err instanceof Error ? err.message : String(err), null, SERVICE_NAME),
              );
            }
            return;
          }

          const rec = prepared.record;
          const originBase = resolveOriginBase(req, server);
          const targetGlbPath = path.join(skusDir, `${rec.slug}.glb`);
          const existedBefore = fs.existsSync(targetGlbPath);

          try {
            const forged = await forgeVariant({
              recipeId: rec.recipeId,
              slug: rec.slug,
              name: rec.name,
              params: rec.params,
              chordMm: rec.chordMm,
              exportStep: Boolean(body.exportStep),
              outDir: skusDir,
              localBin: options.localBin,
              sshHost: options.sshHost,
              remoteBin: options.remoteBin,
            });
            if (!forged.ok) {
              // Do not leave partial/unverified GLB or ghost SKU in user-skus.json
              if (!existedBefore) {
                try {
                  if (fs.existsSync(targetGlbPath)) fs.unlinkSync(targetGlbPath);
                } catch {
                  // best-effort cleanup
                }
              }
              const issues = forged.verification?.issues?.join('; ') || 'GLB verification failed';
              sendJson(
                res,
                422,
                errorEnvelope('GLB_VERIFICATION_FAILED', `SKU ${rec.sku} failed verification (not saved): ${issues}`, null, SERVICE_NAME),
              );
              return;
            }

            // Forge & verification passed — now atomically commit to user-skus.json
            const committed = commitUserSkuRecord(prepared);

            // Clean up orphaned GLB if overwrite renamed the slug
            if (committed.previousSlug && committed.previousSlug !== rec.slug) {
              const oldGlb = path.join(skusDir, `${committed.previousSlug}.glb`);
              try {
                if (fs.existsSync(oldGlb)) fs.unlinkSync(oldGlb);
              } catch {
                // best-effort cleanup
              }
            }

            const payload = {
              registered: true,
              updated: committed.updated,
              record: rec,
              modelPath: `/skus/${rec.slug}.glb`,
              modelUrl: `${originBase}/skus/${rec.slug}.glb`,
              dimensionsMm: forged.verification.dimensionsMm,
              glbBytes: forged.verification.glbBytes,
              kb: forged.verification.kb,
              triangles: forged.verification.triangles,
              elapsedMs: forged.elapsedMs,
            };
            sendJson(
              res,
              200,
              okEnvelope(
                SERVICE_NAME,
                `Registered & forged real-world SKU ${rec.sku} (${rec.manufacturer} via ${rec.retailChannel}, ${payload.kb} KB, ${payload.triangles} tris).`,
                payload,
              ),
            );
          } catch (err) {
            if (!existedBefore) {
              try {
                if (fs.existsSync(targetGlbPath)) fs.unlinkSync(targetGlbPath);
              } catch {
                // best-effort cleanup
              }
            }
            if (err instanceof SkuRegistryError) {
              const safeMsg = err.statusCode >= 500 ? 'Failed to persist user SKU catalog' : err.message;
              sendJson(res, err.statusCode, errorEnvelope(err.code, safeMsg, null, SERVICE_NAME));
            } else {
              sendJson(
                res,
                500,
                errorEnvelope('FORGE_FAILED', err instanceof Error ? err.message : String(err), null, SERVICE_NAME),
              );
            }
          }
        });
        return;
      }

      if (method === 'POST' && pathname === '/api/forge') {
        const body = await readBoundedJsonBody(req, res, {
          maxBytes: MAX_FORGE_BODY_BYTES,
          tool: SERVICE_NAME,
        });
        if (body === null) return;

        const recipeId = typeof body.recipeId === 'string' ? body.recipeId.trim() : '';
        if (!recipeId) {
          sendJson(
            res,
            400,
            errorEnvelope('INVALID_INPUT', 'Missing required "recipeId" string.', null, SERVICE_NAME),
          );
          return;
        }

        let recipe;
        try {
          recipe = getRecipe(recipeId);
        } catch (err) {
          sendJson(
            res,
            404,
            errorEnvelope('RECIPE_NOT_FOUND', err instanceof Error ? err.message : String(err), null, SERVICE_NAME),
          );
          return;
        }

        const baseParams = recipe.variants?.[0]?.params || {};
        if (body.params !== undefined && (!body.params || typeof body.params !== 'object' || Array.isArray(body.params))) {
          sendJson(
            res,
            400,
            errorEnvelope('INVALID_PARAMS', '"params" must be a plain key-value object.', null, SERVICE_NAME),
          );
          return;
        }
        const rawOverride = body.params || {};
        const mergedParams = { ...baseParams, ...rawOverride };

        let validatedParams;
        try {
          validatedParams = validateRecipeParams(recipe, mergedParams);
        } catch (err) {
          sendJson(
            res,
            400,
            errorEnvelope('INVALID_PARAMS', err instanceof Error ? err.message : String(err), null, SERVICE_NAME),
          );
          return;
        }

        let chordMm;
        if (body.chordMm !== undefined) {
          if (typeof body.chordMm !== 'number' || !Number.isFinite(body.chordMm) || body.chordMm < 0.05 || body.chordMm > 10) {
            sendJson(
              res,
              400,
              errorEnvelope('INVALID_PARAMS', 'chordMm must be a finite number between 0.05 and 10.', null, SERVICE_NAME),
            );
            return;
          }
          chordMm = body.chordMm;
        }

        let slug;
        try {
          slug =
            typeof body.slug === 'string' && body.slug.trim()
              ? assertSafeSlug(body.slug.trim())
              : stableHashSlug(recipe.id, validatedParams, chordMm);
        } catch (err) {
          sendJson(
            res,
            400,
            errorEnvelope('INVALID_SLUG', err instanceof Error ? err.message : String(err), null, SERVICE_NAME),
          );
          return;
        }

        const displayName =
          typeof body.name === 'string' && body.name.trim()
            ? body.name.trim().slice(0, 120)
            : `${recipe.variants?.[0]?.name || recipe.id} (Custom)`;

        const originBase = resolveOriginBase(req, server);
        const existingEntry = Object.hasOwn(customIndex, slug) ? customIndex[slug] : undefined;
        const expectedGlbPath = path.join(customDir, `${slug}.glb`);
        const isCacheHit =
          !body.force &&
          existingEntry &&
          existingEntry.recipeId === recipe.id &&
          JSON.stringify(existingEntry.params) === JSON.stringify(validatedParams) &&
          fs.existsSync(expectedGlbPath);

        if (isCacheHit) {
          const payload = {
            ...existingEntry,
            cached: true,
            modelPath: `/custom/${slug}.glb`,
            modelUrl: `${originBase}/custom/${slug}.glb`,
          };
          sendJson(
            res,
            200,
            okEnvelope(SERVICE_NAME, `Loaded cached custom GLB ${slug} (${payload.kb} KB, ${payload.triangles} tris).`, payload),
          );
          return;
        }

        // Deduplicate concurrent identical forge requests
        let pending = inFlightBySlug.get(slug);
        if (!pending) {
          pending = (async () => {
            const forged = await forgeVariant({
              recipeId: recipe.id,
              slug,
              name: displayName,
              params: validatedParams,
              chordMm,
              exportStep: Boolean(body.exportStep),
              outDir: customDir,
              localBin: options.localBin,
              sshHost: options.sshHost,
              remoteBin: options.remoteBin,
            });
            if (!forged.ok) {
              const issues = forged.verification?.issues?.join('; ') || 'GLB verification failed';
              const err = new Error(`Verification failed for ${slug}: ${issues}`);
              err.code = 'GLB_VERIFICATION_FAILED';
              err.status = 422;
              throw err;
            }
            const record = {
              slug,
              recipeId: recipe.id,
              trade: recipe.trade,
              category: recipe.category,
              codeRef: recipe.codeRef,
              name: displayName,
              params: validatedParams,
              dimensionsMm: forged.verification.dimensionsMm,
              glbBytes: forged.verification.glbBytes,
              kb: forged.verification.kb,
              triangles: forged.verification.triangles,
              elapsedMs: forged.elapsedMs,
              createdAt: new Date().toISOString(),
            };
            customIndex[slug] = record;
            saveCustomIndex(customDir, customIndex);
            return record;
          })().finally(() => {
            inFlightBySlug.delete(slug);
          });
          inFlightBySlug.set(slug, pending);
        }

        try {
          const record = await pending;
          const payload = {
            ...record,
            cached: false,
            modelPath: `/custom/${slug}.glb`,
            modelUrl: `${originBase}/custom/${slug}.glb`,
          };
          sendJson(
            res,
            200,
            okEnvelope(
              SERVICE_NAME,
              `Forged & verified ${slug} (${payload.kb} KB, ${payload.triangles} tris, ${payload.dimensionsMm.join('x')} mm) in ${payload.elapsedMs} ms.`,
              payload,
            ),
          );
        } catch (err) {
          const status = err?.status || 500;
          const code = err?.code || 'FORGE_FAILED';
          sendJson(res, status, errorEnvelope(code, err instanceof Error ? err.message : String(err), null, SERVICE_NAME));
        }
        return;
      }

      bricks.notFoundHandler(req, res);
    } catch (err) {
      bricks.errorHandler(err, req, res, null);
    }
  });

  return server;
}

/**
 * Start the HTTP Forge Bridge server on `host:port` with graceful SIGTERM/SIGINT teardown.
 */
export async function startForgeBridgeServer(options = {}) {
  const host = options.host || DEFAULT_BRIDGE_HOST;
  const port = options.port ?? DEFAULT_BRIDGE_PORT;
  const server = createForgeBridgeServer(options);

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.off('error', reject);
      resolve();
    });
  });

  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : port;
  const url = `http://${host}:${actualPort}`;
  const lifecycle = options.attachSignals === false ? null : attachGracefulShutdown(server);

  return { server, host, port: actualPort, url, lifecycle };
}
