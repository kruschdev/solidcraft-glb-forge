# SolidCraft GLB Forge (`@kruschdev/solidcraft-glb-forge`)

I built `solidcraft-glb-forge` to compile declarative parametric B-rep CAD recipes and real-world manufacturer SKU tables into verified, web-ready binary glTF 2.0 (`.glb`) assets, optional ISO 10303-21 (`.step`) fabrication files, Pascal-compatible `catalog.json` manifests, an offline searchable HTML SKU Explorer, and studio-lit WebGL contact sheets.

It spans **9 architectural and MEP trades** (Plumbing, Electrical, HVAC, Structural, Surfaces & Insulation, Fenestration Windows & Doors, Kitchen/Bath Fixtures & Appliances, Lumber & Outdoor Structures, and Lighting & EV Charging) across **118 parametric B-rep families** (`102` manufactured product templates + `16` site-built assemblies, `126` starter variants) and **733 real-world manufacturer & Home Depot SKUs** across `133` brands. It runs `solidcraft-cli v0.51.1` either locally (`SOLIDCRAFT_CLI`) or over batched parallel SSH (`SOLIDCRAFT_SSH_HOST` + `SOLIDCRAFT_REMOTE_BIN`) so you can keep heavy CAD binaries off lightweight laptops or OS drives.

## Quick Start

```bash
# 1. Provision pinned solidcraft-cli v0.51.1 (local ~/.local/bin by default, or remote via SOLIDCRAFT_SSH_HOST)
npm run provision

# 2. List all 9-trade parametric recipes (118 families) or real-world SKUs (733 SKUs)
npm run list
npm run skus

# 3. High-speed batched parallel build of all 733 real-world SKUs
npm run build:skus

# 4. Generate offline searchable HTML SKU Explorer (out/skus/browser.html)
npm run browse:skus

# 5. Build a single real manufacturer SKU (e.g. Andersen TW3050, Clopay 16x7, Tesla WC Gen 3)
node bin/solidcraft-glb-forge.js build-skus --sku TSL-WC-GEN3-48A --step

# 6. Import & build custom distributor CSV or JSON SKU sheets (Ferguson, Hajoca, Graybar, CED, Home Depot Pro)
node bin/solidcraft-glb-forge.js import-skus --file path/to/skus.csv --build

# 7. Render WebGL studio thumbnails + contact sheet (headless Chrome gl-egl)
npm run render

# 8. Start live CORS-enabled HTTP Forge Bridge for Pascal Editor (http://127.0.0.1:4895)
npm run serve

# 9. Run all 35 unit, Three.js GLTFLoader, HTTP Bridge, SKU registry, Pascal bridge, QM toolkit & MCP tests
npm test
```

## Real-World SKU Catalog (`data/skus/`, 733+ Verified SKUs)

- **Fenestration (`207` SKUs across `24` B-rep families)**: `109` real windows + `98` real doors (Andersen 400, JELD-WEN V-2500, Pella 250, Marvin Elevate, Ply Gem, Milgard, TAFCO, Masonite, Therma-Tru, Steves & Sons, Clopay, Amarr, EightDoors, Johnson Hardware, Steelcraft), including a complete 3-part garage door system: insulated carriage garage doors with interior galvanized jamb tracks, reinforcement struts, torsion shaft & dual springs (`door-garage-sectional`), belt-drive smart garage door openers with T-rail, J-arm, emergency release, dual LEDs & overhead tracks (`door-garage-opener`), and UL 325 side photoelectric safety reversing sensors mounted 6" AFF on both jambs (`door-garage-safety-sensors`).
- **Lighting Showcase, Ceiling Fans & EV Chargers (`126` SKUs)**: `108` architectural lighting fixtures (recessed wafers, linear & branched chandeliers, island pendants, flush/semi-flush drums, indoor wall sconces, bath vanity bars, directional LED track kits, hardwired under-cabinet bars, ceiling fans, exterior lanterns) + `18` EVSE chargers across Kichler, Progress Lighting, Quoizel, Halo, Commercial Electric, Lithonia, Juno, WAC Lighting, GE Enbrighten, Hampton Bay, Home Decorators Collection, Hunter, Minka-Aire, Hinkley, Tesla, ChargePoint, Wallbox, Emporia, Grizzl-E, Leviton, Autel, Flo, Square D, Siemens, and Blink.
- **Kitchen & Bath Fixtures, Cabinets, Appliances & Stairs (`111` SKUs)**: `71` real-world cabinetry SKUs (base, wall, tall 84"/96" pantry, 3/4-drawer stack, farmhouse/undermount sink base, kitchen island, bath vanities) + `40` fixtures/appliances/stairs across Hampton Bay, KraftMaid, Thomasville, American Woodmark, Diamond, Home Decorators Collection, Glacier Bay, Kraus, Kohler, American Standard, TOTO, Sterling, Delta, DreamLine, Rheem, A.O. Smith, GE Profile/Cafe, LG, Samsung, Whirlpool, and L.J. Smith Stair Systems.
- **Lumber, Framing, Decking, Railings, Fencing & Pergolas (`110` SKUs)**: Kiln-Dried SPF & Douglas Fir wall bays, Weyerhaeuser Microllam & Boise Cascade Versa-Lam LVL beams, Trex, TimberTech, Veranda, WeatherShield, Barrette Outdoor Living, Outdoor Essentials, Yardistry, Backyard Discovery, Sunjoy.
- **Surfaces, Flooring, Roofing, Siding, Masonry & Insulation (`80` SKUs)**: All `80` cross-linked 1:1 via `pascalSkuId` to `@kruschdev/pascal-plugin-surfaces` (Bruce, Lifeproof, Pergo, TrafficMaster, Malibu Wide Plank, Kahrs, Daltile, MSI, GAF, Owens Corning, CertainTeed, Fabral, Metal Sales, Boral, Vermont Structural Slate, James Hardie, LP SmartSide, NewTechWood, Eldorado Stone, Cultured Stone, Oldcastle APG, Glen-Gery, Acme Brick, Rockwool, DuPont, GreenFiber, USG).
- **Structural, Electrical, Plumbing & HVAC (`44` SKUs)**: Simpson Strong-Tie, AISC, Square D, Siemens, Leviton, Halex, Hoffman, Charlotte Pipe, NIBCO, Sioux Chief, Anvil International, Master Flow, Hart & Cooley, Imperial, Carrier.

## Pascal Bridge, Live HTTP Forge Server & Stdio MCP Server

- **Live HTTP Forge Bridge (`npm run serve` / `@kruschdev/solidcraft-glb-forge/bridge`)**: CORS-enabled `@krusch/toolkit/http` server on `127.0.0.1:4895` serving `/skus/<slug>.glb` (built + user-registered SKUs), `GET /api/skus` (filter by trade, brand, supplier/channel, or query with `offset` pagination), `POST /api/skus/register` (transactionally forge & Three.js-verify first, then persist any real-world product from any supply house such as Ferguson, Hajoca, Graybar, CED, Overhead Door Supply, Pro Garage Door Supply, ABC Supply, or direct spec sheets into `data/skus/user-skus.json`), `/api/recipes` (all `101` parametric B-rep recipes + parameter schemas), and `POST /api/forge` (on-demand `.glb` forging + Three.js verification + content-addressed caching at `/custom/<slug>.glb`).
- **Pascal SKU Bridge (`@kruschdev/solidcraft-glb-forge/pascal-bridge`)**: `loadBuiltSkuCatalog`, `searchCatalogSkus`, `getCatalogFacets`, `resolveSkuAsset`, and `generateSkuBrowserHtml`.
- **Stdio MCP Server (`node bin/solidcraft-glb-forge.js mcp`)**: 7 annotated tools (`forge_list_recipes`, `forge_build_variant`, `forge_verify_glb`, `forge_build_catalog`, `forge_list_skus`, `forge_build_sku`, `forge_build_sku_catalog`).

## Environment Configuration

Copy `.env.example` if you want to customize local vs remote SSH compilation:

- `SOLIDCRAFT_CLI`: path to local `solidcraft-cli` binary (default `solidcraft-cli` on `PATH`).
- `SOLIDCRAFT_SSH_HOST` & `SOLIDCRAFT_REMOTE_BIN`: optional SSH compute host and remote binary path for offloading parallel builds.
- `SOLIDCRAFT_BRIDGE_HOST` & `SOLIDCRAFT_BRIDGE_PORT`: HTTP Forge Bridge bind address (defaults to `127.0.0.1:4895`).

## License

MIT. Generated `.glb` and `.step` assets are clean-room parametric definitions built via `tangency-labs/solidcraft` (`MIT OR Apache-2.0`).
