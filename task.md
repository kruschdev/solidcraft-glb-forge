# Audit Fix Tasks — @kruschdev/solidcraft-glb-forge

## 🔴 Bugs (must fix)
- [x] `BUG-01` — Replace unescaped `card.innerHTML` interpolation with safe DOM `createElement` + `textContent` in offline SKU Explorer and Studio contact-sheet renderer — `src/pascal-sku-bridge.js`, `src/renderer.js`
- [x] `BUG-07` — Prevent CSV header prototype pollution (`Object.create(null)` + blocked keys), catch malformed `paramsJson` per-row, and reject duplicate `sku`/`slug` entries in `importSkusFromFile` and `buildSkuCatalog` — `src/sku-registry.js`
- [x] `BUG-08` — Enforce `decodeURIComponent` + `path.resolve` containment on `/three/` and `/cad/`, add `10 MB` POST body cap + non-empty slug check on `/save-thumb/`, and dispose per-model Three.js GPU resources in `renderer.js` — `src/renderer.js`
- [x] `BUG-09` — Allow-list remote export subpaths before bash `mkdir`, validate `sshHost` against leading `-` + pass `--`, and add `--no-same-owner --no-same-permissions` to `tar` extract — `src/runner.js`

## 🟡 Consistency (nice to fix)
- [x] `CON-02` — Update `forge_list_recipes` description to list all 9 trades and bump `0.1.0` version strings to `0.2.0` — `src/mcp.js`, `src/catalog.js`
