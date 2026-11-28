# SolidCraft GLB Forge (`solidcraft-glb-forge`) — Specification

> **Author**: Kevin Ruschman (`@kruschdev`)
> **Date**: 2026-11-27
> **Status**: Approved

---

## 1. What Is This?

`solidcraft-glb-forge` is a standalone, MIT-licensed parametric 3D CAD asset pipeline and MCP server that compiles declarative B-rep CAD recipes plus size matrices into verified, web-ready binary glTF 2.0 (`.glb`) models, optional ISO 10303-21 (`.step`) fabrication files, Pascal-compatible `catalog.json` manifests, and studio-lit WebGL contact sheets.

It solves a concrete pain point in the `@kruschdev/pascal-plugin-*` ecosystem (4 MEP plugins with 201 hand-coded procedural Three.js `.glb` models plus `@kruschdev/pascal-plugin-surfaces`, which currently renders flat `BoxGeometry` skins): replacing primitive-stacked meshes and flat slabs with **true watertight parametric B-rep solids** (real shells, boolean knockouts, circular bolt patterns, sweeps, lofts, fillets, beveled lap siding, multi-depth stacked stone veneer/masonry relief, beveled flooring modules, and multi-tone PBR finishes) while staying within strict web triangle/KB budgets and preserving drop-in compatibility with Pascal Editor Plugin API v1.

---

## 2. Prior Art & Reference Architecture

| Reference | Source in Fleet / Upstream | Reused Pattern / Constraint |
|---|---|---|
| **Pascal CAD Catalog Exporter** | `projects/pascal-plugin-plumbing/scripts/export-cad-catalog.ts` | Drop-in `catalog.json` v1 schema (`id`, `slug`, `name`, `category`, `codeRef`, `dimensionsMm`, `glbBytes`, `modelPath`, `thumbnailPath`), Y-up meters, X/Z centered, bottom resting cleanly on `y = 0`. |
| **Pascal Studio Thumbnail Renderer** | `projects/pascal-plugin-plumbing/scripts/render-cad-thumbnails.ts` | Headless Chrome (`--use-gl=angle --use-angle=gl-egl`) + Three.js `GLTFLoader` studio lighting rig proving every `.glb` parses and renders cleanly in a real WebGL browser context. |
| **@krusch/toolkit Lego Bricks** | `lib/` (`@krusch/toolkit` v1.8.1) | Reuse `@krusch/toolkit/cli` (`defineCli`), `@krusch/toolkit/schema` (`s`, `validateSchema`), `@krusch/toolkit/mcp` (`defineMcpTool`, `createMcpServer`, `okMcpResult`, `errorMcpResult` with `INV-STACK-03` 4-boolean annotations), and `@krusch/toolkit/log`. |
| **SolidCraft Headless CLI** | `tangency-labs/solidcraft` `v0.51.1` (`MIT OR Apache-2.0`) | `solidcraft-cli run <recipe.json>` with `parameters.add`, `parameters.change`, B-rep ops, `appearance.assign` (requires `metallic`, `roughness`, `dielectric_ior`), and `file.export` using `chord` tolerance (mm) for 3×–5× smaller web GLBs than `quality: "standard"`. |
| **Portable Compute & Storage Policy** | `AGENTS.md` §1 | Keep the `262 MB` `solidcraft-cli` ELF out of git, supporting local `SOLIDCRAFT_CLI` execution or optional SSH compute offload via `SOLIDCRAFT_SSH_HOST` + `SOLIDCRAFT_REMOTE_BIN`. |

---

## 3. User Stories

- **As a Pascal plugin author**, I want to define a parametric B-rep recipe once and pass a JSON size matrix (e.g., 2", 3", 4" flanges or 200×250 / 320×400 NEMA boxes) so that I can batch-generate an entire family of watertight `.glb` + `.step` files in seconds.
- **As a web/Three.js consumer**, I want every generated `.glb` to pass an automated `GLTFLoader` verification gate (exact meter bounding box, `y = 0` grounding, normal presence, PBR material validation, and configurable KB/triangle ceilings) so broken or bloated assets never ship.
- **As a reviewer**, I want a studio-lit WebGL contact sheet and per-asset thumbnails rendered in headless Chrome (`gl-egl`) so I can visually inspect fillets, knockouts, loft transitions, and materials before copying assets into a Pascal plugin.
- **As an AI coding agent**, I want a stdio MCP server exposing frozen recipe discovery, on-demand parametric variant generation, and `.glb` verification tools so I can forge custom MEP fittings during building-layout workflows without hand-writing Three.js geometry.
- **As an operator**, I want `solidcraft-cli` provisioned cleanly (locally or on a dedicated SSH build host with deterministic temp cleanup) so lightweight workstations never accumulate heavy CAD binaries or build caches.

---

## 4. Core Features

| Feature | Priority | Notes |
|---|---|---|
| **Pinned `solidcraft-cli` Runner (Local + Optional SSH Offload)** | Must-have | Provision `v0.51.1` binary locally or onto a configured `SOLIDCRAFT_SSH_HOST` with version verification. Execute JSON recipes locally via `SOLIDCRAFT_CLI` or remotely via SSH (streaming recipe stdin/temp dir + pulling `.glb`/`.step` artifacts back cleanly). |
| **Parametric Recipe Compiler & Size-Matrix Batch Engine** | Must-have | Compiles typed recipe templates (`recipes/<trade>/<family>.recipe.js`) + variant tables into SolidCraft command arrays, leveraging single-session `parameters.change` sweeps to minimize cold-start overhead. Supports per-variant `chord` (mm), optional `.step` export, and analytic `expect` volume/bbox assertions. |
| **5-Trade MEP + Surfaces/Insulation Starter Catalog (44 Verified Variants)** | Must-have | Proves all 5 Pascal plugins across 36 parametric families: **Plumbing (9)**, **Electrical (5)**, **HVAC (5)**, **Structural (5)**, and **Surfaces & Insulation (20)** covering fiberglass kraft batt, continuous R-10 XPS + furring, ccSPF R-21 spray foam, R-49 blown cellulose attic stack, GA-214 L4 drywall/greenboard seam, lap/board-and-batten/cedar-shake siding, stacked stone/ashlar/clay-brick masonry, oak T&G/herringbone/porcelain/subway tile, standing-seam/architectural-shingle roofing, bullnose granite + Calacatta waterfall countertops, and 2×6 insulated wall cutaway. |
| **Three.js `GLTFLoader` Verification Gate & `catalog.json` Emitter** | Must-have | Parses every exported `.glb` in Node via Three.js `GLTFLoader`, verifies magic/version, world `Box3` dimensions against tolerance, `|minY| <= 0.002 m` grounding, `hasNormals`, PBR metallic/roughness factors, triangle/KB budgets, and emits Pascal-compatible `out/cad/catalog.json`. |
| **Headless Chrome (`gl-egl`) Contact Sheet & Thumbnail Renderer** | Must-have | Reuses the proven Three.js WebGL studio lighting rig with hardware EGL (`--use-gl=angle --use-angle=gl-egl`), `try/finally` process teardown + `timeout` guardrail (`gemini-optimizations.md` #13), outputting `out/cad-contact-sheet.png` + `out/cad/thumbnails/<id>.png`. |
| **Stdio MCP Server (`solidcraft-glb-forge mcp`)** | Must-have | Built on `@krusch/toolkit/mcp` (`defineMcpTool`, `createMcpServer`) with `INV-STACK-03` 4-boolean annotations and `{ ok, tool, summary, data }` envelopes. Exposes 4 tools: `forge_list_recipes`, `forge_build_variant`, `forge_verify_glb`, `forge_build_catalog`. |
| **Optional Bake/Normalize Pass** | Nice-to-have | Post-process flag (`--bake-meters`) to bake SolidCraft's root `0.001` / `-90° X` TRS directly into vertex positions if a downstream consumer reads raw geometry buffers without scene matrices. (Deferred to Phase 2 unless needed.) |

---

## 5. Technical Constraints

- **Location**: Standalone Node 22 ESM package (`@kruschdev/solidcraft-glb-forge`; zero mutations to external Pascal plugin repositories).
- **Runtime & Stack**: Node.js 22 ESM (`"type": "module"`), `node:test` for unit/integration tests, `three` (for `GLTFLoader` verification & studio renderer).
- **Toolkit Compliance (`INV-LEGO-01..36`)**:
  - CLI via `@krusch/toolkit/cli` (`defineCli`)
  - Validation via `@krusch/toolkit/schema` (`s`, `validateSchema`)
  - Stdio MCP via `@krusch/toolkit/mcp` (`defineMcpTool`, `createMcpServer`, `okMcpResult`, `errorMcpResult`)
  - Logging via `@krusch/toolkit/log`
- **Database / Auth / Frontend**: None (file-backed artifacts + static HTML harness for headless Chrome contact sheet).
- **Compute / Binary Storage**: `solidcraft-cli v0.51.1` provisioned locally (`~/.local/bin/solidcraft-cli`) or on an optional SSH build host via `SOLIDCRAFT_SSH_HOST` + `SOLIDCRAFT_REMOTE_BIN`.
- **Security & Sandbox Hygiene**:
  - Strict slug/path sanitization (`^[a-z0-9][a-z0-9-]{0,63}$`) for output paths and remote temp directories (no shell interpolation of untrusted arguments — use `execFile` / `spawn` argument arrays + stdin JSON piping).
  - Headless browser invocations always bounded by `timeout` and `try { ... } finally` teardown.
- **Git & Push Gate**: Keep all commits local under `kruschdev <kruschdev@users.noreply.github.com>`; no `git push` without explicit user approval.

---

## 6. Data Model & Contracts

### 6.1 Recipe & Variant Matrix Schema

```text
RecipeDefinition (1) ──▶ has many ──▶ VariantSpec (N)
        │                                    │
        ▼                                    ▼
SolidCraft Command Array ──▶ solidcraft-cli ──▶ .glb (+ optional .step)
                                             │
                                             ▼
                                  GLTFLoader Verify Gate
                                             │
                                             ▼
                             catalog.json + thumbnails/*.png
```

```json
{
  "id": "plumbing-ansi-flange",
  "trade": "plumbing",
  "category": "DWV & Supply Fittings",
  "codeRef": "ASME B16.5 / IPC 705",
  "defaultChordMm": 0.5,
  "budgets": { "maxKb": 65, "maxTris": 2500 },
  "parameterSchema": {
    "flange_od": { "type": "number", "min": 60, "max": 400, "unit": "mm" },
    "hub_od": { "type": "number", "min": 30, "max": 250, "unit": "mm" },
    "pipe_id": { "type": "number", "min": 15, "max": 200, "unit": "mm" },
    "flange_t": { "type": "number", "min": 8, "max": 40, "unit": "mm" },
    "hub_h": { "type": "number", "min": 16, "max": 90, "unit": "mm" },
    "bcd": { "type": "number", "min": 45, "max": 350, "unit": "mm" },
    "bolt_d": { "type": "number", "min": 8, "max": 30, "unit": "mm" },
    "bolt_n": { "type": "integer", "min": 3, "max": 12 }
  },
  "variants": [
    { "slug": "fitting-brass-flange-2in", "name": "2\" ANSI Brass Pipe Flange", "params": { "flange_od": 152, "hub_od": 82, "pipe_id": 60.3, "flange_t": 16, "hub_h": 38, "bcd": 120.65, "bolt_d": 19, "bolt_n": 4 } }
  ]
}
```

### 6.2 Output `catalog.json` (Pascal Drop-In v1 Contract)

Exact schema parity with `projects/pascal-plugin-*/assets/cad/catalog.json`, plus additive `forge` provenance metadata:

```json
{
  "version": 1,
  "license": "MIT",
  "generator": "solidcraft-glb-forge/0.1.0 (solidcraft-cli 0.51.1)",
  "count": 10,
  "items": [
    {
      "id": "fitting-brass-flange-2in",
      "slug": "fitting-brass-flange-2in",
      "name": "2\" ANSI Brass Pipe Flange",
      "trade": "plumbing",
      "category": "DWV & Supply Fittings",
      "codeRef": "ASME B16.5 / IPC 705",
      "dimensionsMm": [152, 38, 152],
      "glbBytes": 32664,
      "triangles": 984,
      "chordMm": 0.5,
      "modelPath": "./fitting-brass-flange-2in.glb",
      "stepPath": "./step/fitting-brass-flange-2in.step",
      "thumbnailPath": "./thumbnails/fitting-brass-flange-2in.png"
    }
  ]
}
```

### 6.3 MCP Tool Surface (`solidcraft-glb-forge mcp`)

All tools return the standard `{ ok, tool, summary, data }` envelope with explicit `INV-STACK-03` annotations:

| Tool | Annotations (`readOnly`, `destructive`, `idempotent`, `openWorld`) | Purpose |
|---|---|---|
| `forge_list_recipes` | `true, false, true, false` | List all registered parametric MEP recipes, trades, parameter schemas, default variants, and budgets. |
| `forge_build_variant` | `false, false, true, false` | Build one parametric `.glb` (and optional `.step`) from a recipe ID + custom parameter overrides + `chordMm`, automatically run the `GLTFLoader` verification gate, and return metrics + output path. |
| `forge_verify_glb` | `true, false, true, false` | Run the Three.js `GLTFLoader` verification gate on any `.glb` file (magic, bounds, `y = 0` grounding, normals, PBR materials, triangle/KB budgets). |
| `forge_build_catalog` | `false, false, true, false` | Batch-build all (or trade-filtered) variants, verify every `.glb`, emit `catalog.json`, and return an aggregate pass/fail summary. |

---

## 7. Edge Cases & Gotchas

- [ ] **Chord vs. Standard Tessellation**: Default `quality: "standard"` balloons curved parts 3×–5× (`160 KB` vs `32 KB`). Recipes must always pass explicit `chord` (default `0.5` mm) and never combine `quality` + `chord` (SolidCraft rejects both).
- [ ] **`appearance.assign` PBR Schema**: SolidCraft requires all three keys (`metallic`, `roughness`, `dielectric_ior`) inside `pbr`; omitting `dielectric_ior` fails the command.
- [ ] **Root-Node Transform vs. Raw Buffers**: SolidCraft exports `mm` Z-up vertices under a root node with `scale: [0.001, 0.001, 0.001]` and `rotation: -90° X`. Verification MUST call `scene.updateMatrixWorld(true)` + `new Box3().setFromObject(scene)` so bounds are verified in Three.js world meters.
- [ ] **Sweep / Loft B-Rep Robustness on `solidcore 0.0.x`**: Complex sweeps (90° elbow) and rect-to-round lofts can fail if profiles self-intersect or have zero clearance. Each recipe must define safe parameter bounds (`min`/`max` + cross-parameter invariants like `hub_od > pipe_id + 4` and `bcd + bolt_d < flange_od`) validated via `@krusch/toolkit/schema` *before* invoking `solidcraft-cli`.
- [ ] **Remote SSH Temp Cleanup & Concurrency**: Use per-job UUID directories under `/tmp/sc-forge-<uuid>` on `kruschdev` with `trap 'rm -rf ...' EXIT` so aborted runs never leak files or collide across parallel calls.
- [ ] **Headless Chrome Orphan Guardrail**: Always invoke Chrome with `timeout 90s` and hardware EGL (`--use-angle=gl-egl`), never leaving orphan Chromium processes behind.

---

## 8. Acceptance Criteria

- [x] `solidcraft-cli v0.51.1` is installed & version-verified via `npm run provision` (zero binaries committed to git).
- [ ] `node bin/solidcraft-glb-forge.js build --all` generates **all 5 trade families (17 parametric `.glb` variants + optional `.step`)** cleanly into `out/cad/` in one command.
- [ ] Every generated `.glb` passes `GLTFLoader` verification: valid glTF 2.0 binary, `hasNormals === true`, valid PBR materials, `|minY| <= 0.002 m`, horizontal X/Z centering within `±0.002 m`, and within recipe KB/triangle budgets.
- [ ] `out/cad/catalog.json` validates against the Pascal v1 catalog contract.
- [ ] `node bin/solidcraft-glb-forge.js render` produces `out/cad-contact-sheet.png` and per-variant `out/cad/thumbnails/*.png` via headless Chrome (`gl-egl`), visually inspected with zero empty/black/inverted renders.
- [ ] Stdio MCP server (`node bin/solidcraft-glb-forge.js mcp`) passes automated protocol round-trip tests (`tools/list` with `INV-STACK-03` 4-boolean annotations, `forge_list_recipes`, `forge_build_variant`, `forge_verify_glb`).
- [ ] `npm test` (unit + integration tests) and `krusch_context_nudge({ trigger: "pre_commit" })` pass with 0 errors.

---

## 9. Out of Scope (v1)

- Modifying or replacing existing `.glb` files inside `projects/pascal-plugin-{electrical,plumbing,hvac,structural}` (this prototype emits drop-in artifacts into its own `out/` directory for review first).
- UV unwrapping or image-based PBR texture maps (SolidCraft GLB export intentionally emits solid PBR scalar materials without UVs).
- Interactive web UI / React frontend or Docker deployment.
- Building `solidcraft` from Rust source.

---

## 10. Delivery Phases

| Phase | Scope | Acceptance |
|---|---|---|
| **Phase 1 (Core Pipeline & Runner)** | Provision `solidcraft-cli v0.51.1`, scaffold `solidcraft-glb-forge`, implement local/SSH runner + schema-validated recipe compiler + `GLTFLoader` verification gate. | Single variant builds, exports `.glb`, passes `GLTFLoader` verification. |
| **Phase 2 (4-Trade MEP Catalog & Studio Contact Sheet)** | Author all 4 trade parametric recipes (Plumbing, Electrical, HVAC, Structural — ≥ 10 variants), batch-generate `out/cad/` + `catalog.json`, render studio WebGL contact sheet & thumbnails, visually inspect PNG. | All ≥ 10 variants pass verification & visual inspection cleanly. |
| **Phase 3 (MCP Server & Hardening)** | Wire `@krusch/toolkit/mcp` stdio server (`4` tools), add full `node:test` suite covering schemas, compiler, verifier, and MCP protocol, run `krusch_context_nudge`. | `npm test` 100% green; ready for drop-in use or live agent calls. |
