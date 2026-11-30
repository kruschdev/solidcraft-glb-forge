# Audit Fix Tasks — @kruschdev/solidcraft-glb-forge (Round 2)

## 🔴 Bugs (must fix)
- [x] `SF-B01` — Validate `remoteBin` against strict absolute POSIX path regex in `assertSafeRemoteBin()` to eliminate SSH heredoc shell injection — `src/runner.js`
- [x] `SF-B02` — Stage `/api/forge` and `/api/skus/register` into temp dirs before verifying and atomically renaming `.glb`/`.step` into place so failed forges never leave unverified files or clobber existing valid SKUs — `src/bridge-server.js`
- [x] `SF-B03` — Persist `chordMm` & canonical sorted `params` on custom index, include `chordMm`/`exportStep` in cache hits, and key/serialize `inFlightBySlug` so conflicting same-slug requests never coalesce — `src/bridge-server.js`
- [x] `SF-B04` — Harden `isBlockedPrivateHost` SSRF blocklist against IPv4-mapped IPv6 (`::ffff:`), trailing FQDN dots, IPv6 link-local `fe[89ab]`, RFC 6598 CGNAT (`100.64.0.0/10`), and cloud metadata hostnames — `src/sku-registry.js`
- [x] `SF-B05` — Exclude default `data/skus/user-skus.json` when an external `userSkusFile` is passed, wrap `loadSkuCatalog` disk/JSON errors in `SkuRegistryError('STORAGE_ERROR', ..., 500)`, and check built-in collisions against built-ins only — `src/sku-registry.js`
- [x] `SF-B06` — Strip UTF-8 BOM, support case-insensitive `.CSV`/`.JSON`, throw on unclosed CSV quotes, eliminate in-band `__rawParamsJson` hijack + prototype keys, and reject non-finite/negative CSV prices in `importSkusFromFile` — `src/sku-registry.js`
- [x] `SF-B07` — Trim string fields, normalize blank optional strings, and reject non-plain `params` inside `validateSkuRecord` — `src/sku-registry.js`
- [x] `SF-B08` — Wrap `loader.parse` in `try/catch`, guard empty `Box3` against `NaN` bounds, check exact `glbBytes > maxKb * 1024`, key `matMap` by `m.uuid`, and verify `MeshStandardMaterial` PBR properties in `verifyGlbFile` — `src/verifier.js`
- [x] `SF-B09` — Escape HTML header interpolation and sanitize inline `<script>` JSON (`<`, `\u2028`, `\u2029`) in studio renderer — `src/renderer.js`
- [x] `SF-B10` — Tie Chrome `--virtual-time-budget` to `timeoutMs` so large catalogs never abort at 30s — `src/renderer.js`
- [x] `SF-B11` — Add missing 4 trades (`fenestration`, `fixtures`, `outdoor`, `lighting`) to `TRADE_LIBRARY_META`, `path.resolve(outDir)` upfront, sanitize dots/traversal in part/category names, and disambiguate `.sc` collisions — `src/workshop.js`
- [x] `SF-B12` — Enforce `outDir` containment in `resolveSkuAsset`, use `Object.create(null)` in `getCatalogFacets`, and guard `(it.glbBytes || 0)` in `pascal-sku-bridge.js` — `src/pascal-sku-bridge.js`
- [x] `SF-B13` — Guard empty `res.items` (`SKU_NOT_FOUND`) in `forge_build_sku`, honor filters on `forge_list_skus` `summaryOnly`, and guard missing `glbBytes` — `src/mcp.js`
- [x] `SF-B14` — Enforce `outDir` containment on `modelPath` in CLI `verify` and guard missing `rep.dimensionsMm` — `bin/solidcraft-glb-forge.js`
- [x] `SF-B15` — Validate `--params`, `--chord`, `--port`, `--batch`, `--concurrency`, require `--recipe` with `--params`/`--slug`, and sanitize `buildSingleVariant` params — `bin/solidcraft-glb-forge.js`, `src/catalog.js`
- [x] `SF-B16` — Throw on duplicate recipe IDs in `BY_ID` and duplicate slugs in `compileRecipeBatch` — `src/recipes/index.js`, `src/compiler.js`
- [x] `SF-B17` — Isolate per-chunk CLI errors in `buildSkuCatalog` into `failures` and guard `glbBytes || 0` in `totalKb` — `src/sku-registry.js`
- [x] `SF-B18` — Reject JSON array bodies (`[]`) with `400 INVALID_JSON` in Bridge POST routes — `src/bridge-server.js`

## 🟠 Optimizations / Edge Cases (should fix)
- [x] `SF-O01` — Verify `realpathSync` symlink containment in `serveGlbFile`, replace per-SKU `existsSync` with single `readdir` `Set`, fix IPv6 URL bracketing & `DEFAULT_BRIDGE_PORT` validation, and strip prototype keys from `/api/forge` `body.params` — `src/bridge-server.js`
- [x] `SF-O02` — Attach `stdin` `error` handlers, cap SSH stdout/stderr buffers, tighten `rewriteExportPaths` segment checks, and prioritize explicit `opts.sshHost` over `SOLIDCRAFT_CLI` — `src/runner.js`
- [x] `SF-O03` — Drop `Math.max(1, ...)` clamping on `dimensionsMm`, validate `norm.count === pos.count` & triangle divisibility, and dispose parsed Three.js resources in `verifyGlbFile` — `src/verifier.js`
- [x] `SF-O04` — Optimize `prepareUserSkuRecord` cache usage & targeted invalidation, freeze `record.params`, forward `dataDir`/`userSkusFile`/`channel`/`category`/`pascalOnly`/`timeoutMs` in `buildSkuCatalog`, lowercase slug dedup, and fix empty fallback slug — `src/sku-registry.js`
- [x] `SF-O05` — Cache compiled `paramValidator` per `recipe.parameterSchema` in `WeakMap` and guard null schema — `src/schema.js`
- [x] `SF-O06` — Branch `byPascalSkuId` before full scan, handle `limit: 0`, filter falsy trades/brands, show accurate truncation count, and escape `\u2028`/`\u2029` in `pascal-sku-bridge.js` — `src/pascal-sku-bridge.js`
- [x] `SF-O07` — Dispose textures & PMREM, ensure `path.dirname(sheetPath)` exists, attach stream error handlers, URL-encode `modelPath` segments, and align slug regex case-insensitively in `renderer.js` — `src/renderer.js`
- [x] `SF-O08` — Validate `publisher`/`version`, check zip entries by path segment, escape `|` in README tables, and remove leftover `staging/` dir in `finally` — `src/workshop.js`
- [x] `SF-O09` — Ensure `outDir` exists in `buildSingleVariant`, coalesce `glbBytes || 0`, write `catalog.json` atomically, normalize backslashes, and cross-check `trade` with `recipeId` in `resolveRecipeBatches` — `src/catalog.js`, `src/recipes/index.js`
- [x] `SF-O10` — Add `pattern` on `slug` and `minimum: 1` on `maxKb`/`maxTris` in `mcp.js`, forward filters in CLI `skus --summary`, and pass `maxBuffer` to `provision` — `src/mcp.js`, `bin/solidcraft-glb-forge.js`

## 🟡 Consistency (nice to fix)
- [x] `SF-C01` — Redact raw `500` error details in Bridge `/api/forge` & `/api/skus/register` and support `HEAD` on `/health` & `/doctor` — `src/bridge-server.js`
- [x] `SF-C02` — Export shared `DEFAULT_GLB_BUDGETS` & `PACKAGE_VERSION` from `src/schema.js` and reuse across compiler, verifier, catalog, sku-registry, and CLI — multiple files
- [x] `SF-C03` — Update stale trade/family/SKU counts & JSDoc across `AGENTS.md`, `bin/solidcraft-glb-forge.js`, `src/bridge-server.js`, `src/compiler.js`, `src/sku-registry.js`, and `src/mcp.js` — multiple files
- [x] `SF-C04` — Case-insensitive `recipeId`/`trade` filters, normalized department whitespace, and Zero-`innerHTML` `replaceChildren()` clearing — `src/sku-registry.js`, `src/pascal-sku-bridge.js`
- [x] `SF-C05` — Remove redundant `donePromise` no-op in `src/renderer.js` and filter empty lines cleanly in `src/runner.js` — `src/renderer.js`, `src/runner.js`
