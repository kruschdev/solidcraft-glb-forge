# SolidCraft GLB Forge (`AGENTS.md`)

> 9-Trade, 92-Family Parametric B-Rep CAD-to-GLB Forge, 606+ SKU Multi-Supplier Registry, Live HTTP Forge Bridge, Three.js GLTFLoader Verifier, Studio Contact-Sheet Renderer, and Stdio MCP Server (`@kruschdev/solidcraft-glb-forge`).

## Hazards and Non-Negotiable Invariants

1. **Zero Binary Bloat in Git**: Never commit the 262 MB `solidcraft-cli` binary, large `.step` caches, or generated `out/` binaries into git. Configure `SOLIDCRAFT_CLI` locally or offload to a remote compute host via `SOLIDCRAFT_SSH_HOST` + `SOLIDCRAFT_REMOTE_BIN`.
2. **SSH & Tar Hardening (`src/runner.js`)**: Validate every `sshHost` against `SAFE_SSH_HOST_RE` (no leading `-`), always pass `--` before `sshHost`, allow-list export relative paths with `SAFE_EXPORT_REL_RE` (no `..` or shell metacharacters), and extract returned archives with `tar --no-same-owner --no-same-permissions`.
3. **Transactional Real-SKU Registration (`src/bridge-server.js`, `src/sku-registry.js`)**: Always forge and Three.js-verify `.glb` geometry BEFORE persisting to `user-skus.json` (never leave ghost SKUs on `422`/`500`), serialize concurrent writes per SKU/slug, block private/loopback/metadata SSRF in `specUrl`, and keep `GET /api/skus` cache keyed per `(dataDir, userSkusFile)`.
4. **Zero-XSS Offline HTML & Studio Renderer (`src/pascal-sku-bridge.js`, `src/renderer.js`)**: Never build SKU or catalog cards via `innerHTML` interpolation; construct all DOM nodes with `document.createElement` + `textContent`. Enforce `decodeURIComponent` + `path.resolve` containment checks on `/three/` and `/cad/`, a `10 MB` POST cap + non-empty slug guard on `/save-thumb/`, and per-model Three.js GPU disposal.
5. **Prototype-Safe CSV/JSON SKU Importer (`src/sku-registry.js`)**: Parse CSV headers into `Object.create(null)`, drop `__proto__`/`prototype`/`constructor`, catch malformed `paramsJson` per row inside the validation loop, and reject duplicate `sku` or `slug` entries across both `importSkusFromFile()` and `buildSkuCatalog()`.
6. **Three.js Verification Gate**: Every forged `.glb` must pass `verifyGlbFile()` (valid glTF 2.0 header, grounded on `y = 0`, centered X/Z unless opted out, valid vertex normals, PBR materials, and KB/triangle budgets).

## Quick Start

```bash
npm test                                  # Run all 22 unit, bridge, SKU registry & MCP tests
npm run skus                              # Summarize 606+ real-world SKUs across 9 trades & 108 brands
npm run build:skus                        # Parallel batch forge & Three.js verify all SKUs into out/skus/
npm run browse:skus                       # Regenerate XSS-safe offline out/skus/browser.html
npm run serve                             # Start live CORS HTTP Forge Bridge on 127.0.0.1:4895
npm run mcp                               # Start stdio MCP server (7 tools)
```
