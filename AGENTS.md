# SolidCraft GLB Forge (`AGENTS.md`)

> 9-Trade, 101-Family Parametric B-Rep CAD-to-GLB Forge, 678+ SKU Multi-Supplier Registry, Live HTTP Forge Bridge, Three.js GLTFLoader Verifier, Studio Contact-Sheet Renderer, and Stdio MCP Server (`@kruschdev/solidcraft-glb-forge`).

## Hazards and Non-Negotiable Invariants

1. **Zero Binary Bloat in Git**: Never commit the 262 MB `solidcraft-cli` binary, large `.step` caches, or generated `out/` binaries into git. Configure `SOLIDCRAFT_CLI` locally or offload to a remote compute host via `SOLIDCRAFT_SSH_HOST` + `SOLIDCRAFT_REMOTE_BIN`.
2. **SSH & Tar Hardening (`src/runner.js`)**: Validate every `sshHost` against `SAFE_SSH_HOST_RE` (no leading `-`), validate every `remoteBin` via `assertSafeRemoteBin()` (strict absolute POSIX path), always pass `--` before `sshHost`, allow-list export relative paths with `SAFE_EXPORT_REL_RE` (no `..` or shell metacharacters), and extract returned archives in a staged temp directory with `tar --no-same-owner --no-same-permissions`.
3. **Transactional Real-SKU Registration (`src/bridge-server.js`, `src/sku-registry.js`)**: Always forge and Three.js-verify `.glb` geometry in an isolated staging dir BEFORE persisting to `user-skus.json` and atomically renaming into place (never leave ghost SKUs or clobber valid `.glb` files on `422`/`500`), serialize concurrent writes per SKU/slug, block private/loopback/IPv4-mapped IPv6/CGNAT/metadata SSRF in `specUrl`, and keep `GET /api/skus` cache keyed per `(dataDir, userSkusFile)` with external `userSkusFile` isolation.
4. **Zero-XSS Offline HTML & Studio Renderer (`src/pascal-sku-bridge.js`, `src/renderer.js`)**: Never build SKU or catalog cards via `innerHTML` interpolation; construct all DOM nodes with `document.createElement` + `textContent` and clear containers via `replaceChildren()`. Escape all HTML headers and inline `<script>` JSON (`<`, `>`, `&`, `\u2028`, `\u2029`). Enforce `decodeURIComponent` + `path.resolve` containment checks on `/three/` and `/cad/`, a `10 MB` POST cap + non-empty slug guard on `/save-thumb/`, and per-model Three.js GPU/texture disposal.
5. **Prototype-Safe CSV/JSON SKU Importer (`src/sku-registry.js`)**: Strip UTF-8 BOMs, parse CSV headers into `Object.create(null)`, drop `__proto__`/`prototype`/`constructor`, catch malformed `paramsJson` or unclosed quotes per row inside the validation loop, and reject duplicate `sku` or `slug` entries across both `importSkusFromFile()` and `buildSkuCatalog()`.
6. **Three.js Verification Gate**: Every forged `.glb` must pass `verifyGlbFile()` (valid glTF 2.0 header, grounded on `y = 0`, centered X/Z unless opted out, valid vertex normals, `MeshStandardMaterial` PBR materials, and exact KB/triangle budgets).

## Quick Start

```bash
npm test                                  # Run full unit, bridge, SKU registry, verifier & MCP test suite
npm run skus                              # Summarize 678+ real-world SKUs across 9 trades & 110+ brands
npm run build:skus                        # Parallel batch forge & Three.js verify all SKUs into out/skus/
npm run browse:skus                       # Regenerate XSS-safe offline out/skus/browser.html
npm run serve                             # Start live CORS HTTP Forge Bridge on 127.0.0.1:4895
npm run mcp                               # Start stdio MCP server (7 tools)
```
