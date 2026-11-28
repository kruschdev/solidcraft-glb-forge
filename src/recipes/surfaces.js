/**
 * @module recipes/surfaces
 * @description Parametric 3D physical-relief architectural surface swatches aligned with
 * `@kruschdev/pascal-plugin-surfaces`:
 * - `surfaces-siding`: Beveled horizontal fiber-cement lap siding + vertical board-and-batten
 * - `surfaces-stone-masonry`: Multi-depth stacked ledger stone veneer + running-bond ashlar masonry
 * - `surfaces-flooring`: Beveled T&G white-oak hardwood planks + running-bond slate/porcelain tile grid
 *
 * Every module uses multi-tone scalar PBR materials and true B-rep physical relief (shadow lines,
 * drip flashing / weep screed, staggered stone projection, V-grooves & recessed mortar/grout beds)
 * so it renders crisply in Three.js without requiring external UV texture bitmaps.
 */

import { pbrLook } from '../schema.js';

export const surfacesSidingRecipe = Object.freeze({
  id: 'surfaces-siding',
  trade: 'surfaces',
  category: 'Exterior Siding & Cladding',
  codeRef: 'IRC R703 (Exterior Wall Covering)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 60, maxTris: 1500 },
  parameterSchema: {
    panel_w: { type: 'number', min: 300, max: 1200, unit: 'mm' },
    panel_h: { type: 'number', min: 300, max: 1200, unit: 'mm' },
    back_t: { type: 'number', min: 8, max: 24, unit: 'mm' },
    relief_t: { type: 'number', min: 10, max: 26, unit: 'mm' },
    courses: { type: 'integer', min: 3, max: 8, unit: '' },
    style_code: { type: 'integer', min: 0, max: 1, unit: '' }, // 0 = horizontal beveled lap, 1 = vertical board & batten
  },
  validate(p) {
    if (p.panel_h / p.courses < 50) return 'Course exposure height must be at least 50 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    // Total thickness along Y (Three.js Z): back_t + relief_t
    return [p.panel_w, p.panel_h, p.back_t + p.relief_t];
  },
  buildCommands(p) {
    const totalD = p.back_t + p.relief_t;
    const backY = totalD / 2 - p.back_t / 2;
    const frontBaseY = totalD / 2 - p.back_t; // front face of backing slab (faces -Y)
    const metal = pbrLook('AlumFlashing', '#94A0AD', { metallic: 0.85, roughness: 0.32 });
    const wrb = pbrLook('SheathingWRB', '#4B7B4E', { metallic: 0.0, roughness: 0.72 });

    if (p.style_code === 0) {
      // Horizontal beveled fiber-cement lap siding: true tapered clapboard wedges extruded along X
      const sidingLook = pbrLook('FiberCementSlate', '#556C7E', { metallic: 0.0, roughness: 0.76 });
      const flashH = 22;
      const bodyH = p.panel_h - flashH;
      const courseH = bodyH / p.courses;
      const cmds = [
        // Sheathing / WRB backing slab
        {
          command: 'solid.box',
          params: {
            length: p.panel_w,
            width: p.back_t,
            height: p.panel_h,
            center: [0, backY, p.panel_h / 2],
            name: 'SheathingBack',
          },
        },
        { command: 'appearance.assign', params: { bodies: ['Body1'], ...wrb } },
        // Bottom anodized metal starter drip flashing resting on z = 0
        {
          command: 'solid.box',
          params: {
            length: p.panel_w,
            width: p.relief_t,
            height: flashH,
            center: [0, frontBaseY - p.relief_t / 2, flashH / 2],
            operation: 'new_body',
            name: 'DripFlashing',
          },
        },
        { command: 'appearance.assign', params: { bodies: ['Body2'], ...metal } },
      ];

      // Side profile sketch in YZ plane at x = -panel_w / 2, extruded +panel_w along +X
      // Sketch coords: u -> +Y (depth), v -> +Z (height)
      const bodyNames = [];
      for (let i = 0; i < p.courses; i += 1) {
        const z0 = flashH + i * courseH;
        const z1 = z0 + courseH - 4.0; // crisp 4 mm horizontal shadow reveal between courses
        const yBack = frontBaseY;
        const yButt = frontBaseY - p.relief_t;
        const yTop = frontBaseY - Math.max(4, p.relief_t * 0.22);
        const skName = `LapCourse${i + 1}`;
        cmds.push(
          {
            command: 'sketch.create',
            params: {
              plane: { origin: [-p.panel_w / 2, 0, 0], x_dir: [0, 1, 0], y_dir: [0, 0, 1] },
              name: skName,
            },
          },
          {
            command: 'sketch.line',
            params: {
              points: [
                [yBack, z0],
                [yButt, z0],
                [yTop, z1],
                [yBack, z1],
              ],
              closed: true,
            },
          },
          { command: 'sketch.finish', params: {} },
          {
            command: 'solid.extrude',
            params: {
              sketch: skName,
              distance: p.panel_w,
              operation: 'new_body',
              name: `Clapboard${i + 1}`,
            },
          },
        );
        bodyNames.push(`Body${i + 3}`);
      }
      cmds.push({ command: 'appearance.assign', params: { bodies: bodyNames, ...sidingLook } });
      return cmds;
    }

    // Style 1: Vertical Board-and-Batten Siding
    const boardLook = pbrLook('BoardOffWhite', '#E7E3D8', { metallic: 0.0, roughness: 0.72 });
    const battenLook = pbrLook('BattenTrimWhite', '#F2EFE6', { metallic: 0.0, roughness: 0.68 });
    const flashH = 20;
    const battenW = 36;
    const battenT = Math.max(8, Math.round(p.relief_t * 0.6));
    const boardT = p.relief_t - battenT;
    const boardY = frontBaseY - boardT / 2;
    const battenY = frontBaseY - boardT - battenT / 2;
    const span = p.panel_w / p.courses;

    const cmds = [
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.back_t,
          height: p.panel_h,
          center: [0, backY, p.panel_h / 2],
          name: 'SheathingBack',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...wrb } },
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.relief_t,
          height: flashH,
          center: [0, frontBaseY - p.relief_t / 2, flashH / 2],
          operation: 'new_body',
          name: 'DripFlashing',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...metal } },
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: boardT,
          height: p.panel_h - flashH,
          center: [0, boardY, flashH + (p.panel_h - flashH) / 2],
          operation: 'new_body',
          name: 'VerticalBoardField',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body3'], ...boardLook } },
    ];

    const battenBodies = [];
    for (let i = 0; i < p.courses; i += 1) {
      const cx = -p.panel_w / 2 + span * (i + 0.5);
      cmds.push({
        command: 'solid.box',
        params: {
          length: battenW,
          width: battenT,
          height: p.panel_h - flashH,
          center: [cx, battenY, flashH + (p.panel_h - flashH) / 2],
          operation: 'new_body',
          name: `Batten${i + 1}`,
        },
      });
      battenBodies.push(`Body${i + 4}`);
    }
    cmds.push({ command: 'appearance.assign', params: { bodies: battenBodies, ...battenLook } });
    return cmds;
  },
  variants: [
    {
      slug: 'siding-fiber-cement-lap-600',
      name: 'Fiber-Cement Beveled Lap Siding Panel (600×600 mm)',
      params: { panel_w: 600, panel_h: 600, back_t: 12, relief_t: 22, courses: 4, style_code: 0 },
    },
    {
      slug: 'siding-board-and-batten-600',
      name: 'Board-and-Batten Vertical Siding Panel (600×600 mm)',
      params: { panel_w: 600, panel_h: 600, back_t: 12, relief_t: 20, courses: 4, style_code: 1 },
    },
  ],
});

export const surfacesStoneMasonryRecipe = Object.freeze({
  id: 'surfaces-stone-masonry',
  trade: 'surfaces',
  category: 'Stone Veneer & Masonry',
  codeRef: 'IRC R703.8 / TMS 402',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 75, maxTris: 2000 },
  parameterSchema: {
    panel_w: { type: 'number', min: 300, max: 1200, unit: 'mm' },
    panel_h: { type: 'number', min: 300, max: 1200, unit: 'mm' },
    mortar_t: { type: 'number', min: 10, max: 24, unit: 'mm' },
    max_relief: { type: 'number', min: 18, max: 45, unit: 'mm' },
    rows: { type: 'integer', min: 3, max: 8, unit: '' },
    style_code: { type: 'integer', min: 0, max: 1, unit: '' }, // 0 = dry-stack ledge stone, 1 = ashlar masonry
  },
  validate(p) {
    if (p.panel_h / p.rows < 50) return 'Row height must be at least 50 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.panel_w, p.panel_h, p.mortar_t + p.max_relief];
  },
  buildCommands(p) {
    const totalD = p.mortar_t + p.max_relief;
    const mortarY = totalD / 2 - p.mortar_t / 2;
    const mortarFrontY = totalD / 2 - p.mortar_t;
    const screedH = 24;
    const masonryH = p.panel_h - screedH;
    const rowH = masonryH / p.rows;

    const screedLook = pbrLook('WeepScreedAlum', '#8F99A3', { metallic: 0.84, roughness: 0.34 });
    const mortarLook =
      p.style_code === 0
        ? pbrLook('DarkMortarBed', '#4C4E52', { metallic: 0.0, roughness: 0.94 })
        : pbrLook('AshlarMortar', '#8B877E', { metallic: 0.0, roughness: 0.93 });

    const palette =
      p.style_code === 0
        ? [
            pbrLook('LedgeCharcoal', '#5C6168', { metallic: 0.0, roughness: 0.88 }),
            pbrLook('LedgeLimestone', '#8C8477', { metallic: 0.0, roughness: 0.86 }),
            pbrLook('LedgeSandstone', '#A0917B', { metallic: 0.0, roughness: 0.89 }),
          ]
        : [
            pbrLook('AshlarBuff', '#AFA697', { metallic: 0.0, roughness: 0.85 }),
            pbrLook('AshlarWarmGray', '#958E82', { metallic: 0.0, roughness: 0.87 }),
            pbrLook('AshlarStone', '#827C72', { metallic: 0.0, roughness: 0.88 }),
          ];

    const cmds = [
      // Recessed mortar backing slab
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.mortar_t,
          height: p.panel_h,
          center: [0, mortarY, p.panel_h / 2],
          name: 'MortarBacking',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...mortarLook } },
      // Bottom corrosion-resistant weep screed resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.max_relief,
          height: screedH,
          center: [0, mortarFrontY - p.max_relief / 2, screedH / 2],
          operation: 'new_body',
          name: 'WeepScreed',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...screedLook } },
    ];

    const jointGap = p.style_code === 0 ? 3 : 10;
    const toneBuckets = [[], [], []];
    let bodyIdx = 3;

    // Deterministic stone width fractions per row for realistic running-bond masonry
    const layouts =
      p.style_code === 0
        ? [
            [0.34, 0.24, 0.42],
            [0.22, 0.44, 0.34],
            [0.40, 0.30, 0.30],
            [0.28, 0.26, 0.46],
          ]
        : [
            [0.50, 0.50],
            [0.25, 0.50, 0.25],
          ];
    const depthScales = p.style_code === 0 ? [1.0, 0.72, 0.86, 0.64, 0.94] : [1.0, 0.88, 0.94];

    for (let r = 0; r < p.rows; r += 1) {
      const fracs = layouts[r % layouts.length];
      const zCenter = screedH + r * rowH + rowH / 2;
      const stoneH = rowH - jointGap;
      let cursorX = -p.panel_w / 2;

      for (let c = 0; c < fracs.length; c += 1) {
        const segW = p.panel_w * fracs[c];
        const stoneW = segW - jointGap;
        const cx = cursorX + segW / 2;
        cursorX += segW;

        const seed = r * 7 + c * 3;
        const depth = Math.max(12, Math.round(p.max_relief * depthScales[seed % depthScales.length]));
        const tone = seed % palette.length;

        cmds.push({
          command: 'solid.box',
          params: {
            length: stoneW,
            width: depth,
            height: stoneH,
            center: [cx, mortarFrontY - depth / 2, zCenter],
            operation: 'new_body',
            name: `StoneR${r + 1}C${c + 1}`,
          },
        });
        toneBuckets[tone].push(`Body${bodyIdx}`);
        bodyIdx += 1;
      }
    }

    toneBuckets.forEach((bodies, tone) => {
      if (bodies.length > 0) {
        cmds.push({ command: 'appearance.assign', params: { bodies, ...palette[tone] } });
      }
    });

    return cmds;
  },
  variants: [
    {
      slug: 'stone-veneer-stacked-ledge-600',
      name: 'Dry-Stack Ledger Stone Veneer Panel (600×600 mm)',
      params: { panel_w: 600, panel_h: 600, mortar_t: 14, max_relief: 32, rows: 6, style_code: 0 },
    },
    {
      slug: 'stone-masonry-ashlar-600',
      name: 'Running-Bond Ashlar Stone Masonry Panel (600×600 mm)',
      params: { panel_w: 600, panel_h: 600, mortar_t: 16, max_relief: 28, rows: 4, style_code: 1 },
    },
  ],
});

export const surfacesFlooringRecipe = Object.freeze({
  id: 'surfaces-flooring',
  trade: 'surfaces',
  category: 'Flooring & Tiling',
  codeRef: 'NWFA / TCNA Handbook',
  mode: 'rebuild',
  defaultChordMm: 0.5,
  budgets: { maxKb: 60, maxTris: 1500 },
  parameterSchema: {
    module_w: { type: 'number', min: 300, max: 1200, unit: 'mm' },
    module_d: { type: 'number', min: 300, max: 1200, unit: 'mm' },
    subfloor_t: { type: 'number', min: 8, max: 24, unit: 'mm' },
    wear_t: { type: 'number', min: 8, max: 22, unit: 'mm' },
    rows: { type: 'integer', min: 3, max: 8, unit: '' },
    style_code: { type: 'integer', min: 0, max: 1, unit: '' }, // 0 = T&G white-oak planks, 1 = running-bond porcelain/slate tile
  },
  validate(p) {
    if (p.module_d / p.rows < 60) return 'Row strip width must be at least 60 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    // Horizontal swatch lying flat on Z = 0 -> Three.js Y = height (subfloor_t + wear_t)
    return [p.module_w, p.subfloor_t + p.wear_t, p.module_d];
  },
  buildCommands(p) {
    const subLook =
      p.style_code === 0
        ? pbrLook('PlywoodSubfloor', '#7B6549', { metallic: 0.0, roughness: 0.88 })
        : pbrLook('CharcoalGroutBed', '#474B52', { metallic: 0.0, roughness: 0.92 });

    const palette =
      p.style_code === 0
        ? [
            pbrLook('WhiteOakLight', '#C59A6C', { metallic: 0.0, roughness: 0.42 }),
            pbrLook('WhiteOakMid', '#B28455', { metallic: 0.0, roughness: 0.44 }),
            pbrLook('WhiteOakWarm', '#9F7245', { metallic: 0.0, roughness: 0.46 }),
          ]
        : [
            pbrLook('PorcelainSlateA', '#6A727C', { metallic: 0.04, roughness: 0.28 }),
            pbrLook('PorcelainSlateB', '#5E6670', { metallic: 0.04, roughness: 0.30 }),
          ];

    const cmds = [
      {
        command: 'solid.box',
        params: {
          length: p.module_w,
          width: p.module_d,
          height: p.subfloor_t,
          center: [0, 0, p.subfloor_t / 2],
          name: 'SubfloorOrGroutBed',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...subLook } },
    ];

    const rowSpan = p.module_d / p.rows;
    const seam = p.style_code === 0 ? 3 : 5;
    const layouts =
      p.style_code === 0
        ? [
            [0.65, 0.35],
            [0.30, 0.70],
            [0.50, 0.50],
            [0.75, 0.25],
          ]
        : [
            [0.50, 0.50],
            [0.25, 0.50, 0.25],
          ];

    const toneBuckets = palette.map(() => []);
    let bodyIdx = 2;

    for (let r = 0; r < p.rows; r += 1) {
      const fracs = layouts[r % layouts.length];
      const cy = -p.module_d / 2 + r * rowSpan + rowSpan / 2;
      const stripD = rowSpan - seam;
      let cursorX = -p.module_w / 2;

      for (let c = 0; c < fracs.length; c += 1) {
        const segW = p.module_w * fracs[c];
        const pieceW = segW - seam;
        const cx = cursorX + segW / 2;
        cursorX += segW;

        cmds.push({
          command: 'solid.box',
          params: {
            length: pieceW,
            width: stripD,
            height: p.wear_t,
            center: [cx, cy, p.subfloor_t + p.wear_t / 2],
            operation: 'new_body',
            name: `FloorUnitR${r + 1}C${c + 1}`,
          },
        });
        toneBuckets[(r * 5 + c * 2) % palette.length].push(`Body${bodyIdx}`);
        bodyIdx += 1;
      }
    }

    toneBuckets.forEach((bodies, tone) => {
      if (bodies.length > 0) {
        cmds.push({ command: 'appearance.assign', params: { bodies, ...palette[tone] } });
      }
    });

    return cmds;
  },
  variants: [
    {
      slug: 'flooring-hardwood-tg-plank-600',
      name: 'White-Oak T&G Hardwood Plank Module (600×600 mm)',
      params: { module_w: 600, module_d: 600, subfloor_t: 12, wear_t: 18, rows: 5, style_code: 0 },
    },
    {
      slug: 'flooring-porcelain-tile-grid-600',
      name: 'Running-Bond Slate Porcelain Tile Module (600×600 mm)',
      params: { module_w: 600, module_d: 600, subfloor_t: 14, wear_t: 10, rows: 3, style_code: 1 },
    },
  ],
});

export const surfacesStandingSeamRoofRecipe = Object.freeze({
  id: 'surfaces-standing-seam-roof',
  trade: 'surfaces',
  category: 'Roofing & Metal Cladding',
  codeRef: 'IRC R905.10 (Metal Roof Panels)',
  mode: 'rebuild',
  defaultChordMm: 0.5,
  budgets: { maxKb: 45, maxTris: 1200 },
  parameterSchema: {
    panel_w: { type: 'number', min: 400, max: 1200, unit: 'mm' },
    panel_l: { type: 'number', min: 400, max: 1200, unit: 'mm' },
    deck_t: { type: 'number', min: 10, max: 24, unit: 'mm' },
    rib_h: { type: 'number', min: 25, max: 52, unit: 'mm' },
    ribs: { type: 'integer', min: 2, max: 5, unit: '' },
  },
  validate(p) {
    if (p.panel_w / p.ribs < 120) return 'Seam spacing must be at least 120 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    const panT = 4;
    return [p.panel_w, p.deck_t + panT + p.rib_h, p.panel_l];
  },
  buildCommands(p) {
    const panT = 4;
    const deckLook = pbrLook('RoofDeckPlywood', '#9B7B54', { metallic: 0.0, roughness: 0.88 });
    const metalLook = pbrLook('MatteCharcoalSteel', '#323842', { metallic: 0.72, roughness: 0.42 });
    const seamCapLook = pbrLook('LockSeamSteel', '#434C58', { metallic: 0.80, roughness: 0.34 });

    const cmds = [
      // Plywood roof deck
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.panel_l,
          height: p.deck_t,
          center: [0, 0, p.deck_t / 2],
          name: 'RoofDeck',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...deckLook } },
      // Standing-seam flat metal pan
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.panel_l,
          height: panT,
          center: [0, 0, p.deck_t + panT / 2],
          operation: 'new_body',
          name: 'MetalPan',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...metalLook } },
    ];

    const zBase = p.deck_t + panT;
    const spacing = p.panel_w / p.ribs;
    const ribBodies = [];
    let bodyIdx = 3;

    // Extrude folded standing-seam T-lock ribs along Y (-panel_l/2 -> +panel_l/2)
    for (let i = 0; i < p.ribs; i += 1) {
      const cx = -p.panel_w / 2 + spacing * (i + 0.5);
      const skName = `SeamRib${i + 1}`;
      // Plane at y = -panel_l/2 with x_dir = +X, y_dir = +Z -> normal is x_dir x y_dir = (1,0,0)x(0,0,1) = (0,-1,0)
      // Use x_dir = +X, y_dir = -Z? Better: origin at y = +panel_l/2 with x_dir=[1,0,0], y_dir=[0,0,1] extrudes -Y?
      // Check right-hand rule: (1,0,0) x (0,0,1) = (0,-1,0)! So origin at y = +panel_l/2 extrudes along -Y to -panel_l/2!
      cmds.push(
        {
          command: 'sketch.create',
          params: {
            plane: { origin: [0, p.panel_l / 2, 0], x_dir: [1, 0, 0], y_dir: [0, 0, 1] },
            name: skName,
          },
        },
        {
          command: 'sketch.line',
          params: {
            points: [
              [cx - 8, zBase],
              [cx + 8, zBase],
              [cx + 5, zBase + p.rib_h - 8],
              [cx + 9, zBase + p.rib_h - 8],
              [cx + 9, zBase + p.rib_h],
              [cx - 9, zBase + p.rib_h],
              [cx - 9, zBase + p.rib_h - 8],
              [cx - 5, zBase + p.rib_h - 8],
            ],
            closed: true,
          },
        },
        { command: 'sketch.finish', params: {} },
        {
          command: 'solid.extrude',
          params: {
            sketch: skName,
            distance: p.panel_l,
            operation: 'new_body',
            name: `StandingSeam${i + 1}`,
          },
        },
      );
      ribBodies.push(`Body${bodyIdx}`);
      bodyIdx += 1;
    }

    // Subtle mid-pan stiffener striations between ribs
    const striationBodies = [];
    for (let i = 0; i < p.ribs - 1; i += 1) {
      const mx = -p.panel_w / 2 + spacing * (i + 1);
      cmds.push({
        command: 'solid.box',
        params: {
          length: 10,
          width: p.panel_l,
          height: 3,
          center: [mx, 0, zBase + 1.5],
          operation: 'new_body',
          name: `Stiffener${i + 1}`,
        },
      });
      striationBodies.push(`Body${bodyIdx}`);
      bodyIdx += 1;
    }

    cmds.push({ command: 'appearance.assign', params: { bodies: ribBodies, ...seamCapLook } });
    if (striationBodies.length > 0) {
      cmds.push({ command: 'appearance.assign', params: { bodies: striationBodies, ...metalLook } });
    }
    return cmds;
  },
  variants: [
    {
      slug: 'roof-standing-seam-metal-600',
      name: 'Standing-Seam Matte Steel Roof Panel (600×600 mm)',
      params: { panel_w: 600, panel_l: 600, deck_t: 16, rib_h: 38, ribs: 3 },
    },
  ],
});

export const surfacesHerringboneFlooringRecipe = Object.freeze({
  id: 'surfaces-herringbone-flooring',
  trade: 'surfaces',
  category: 'Flooring & Tiling',
  codeRef: 'NWFA Herringbone Parquet',
  mode: 'rebuild',
  defaultChordMm: 0.5,
  budgets: { maxKb: 65, maxTris: 1600 },
  parameterSchema: {
    module_w: { type: 'number', min: 400, max: 1000, unit: 'mm' },
    subfloor_t: { type: 'number', min: 10, max: 20, unit: 'mm' },
    wear_t: { type: 'number', min: 10, max: 22, unit: 'mm' },
    grid_n: { type: 'integer', min: 4, max: 6, unit: '' },
  },
  validate(p) {
    if (p.grid_n % 2 !== 0) return 'grid_n must be even for clean herringbone tiling';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.module_w, p.subfloor_t + p.wear_t, p.module_w];
  },
  buildCommands(p) {
    const subLook = pbrLook('DarkSubfloorJoint', '#564331', { metallic: 0.0, roughness: 0.90 });
    const palette = [
      pbrLook('HerringboneOakLight', '#C9A070', { metallic: 0.0, roughness: 0.40 }),
      pbrLook('HerringboneOakMid', '#B48554', { metallic: 0.0, roughness: 0.43 }),
      pbrLook('HerringboneOakRich', '#9B6D41', { metallic: 0.0, roughness: 0.46 }),
    ];

    const cmds = [
      {
        command: 'solid.box',
        params: {
          length: p.module_w,
          width: p.module_w,
          height: p.subfloor_t,
          center: [0, 0, p.subfloor_t / 2],
          name: 'SubfloorBack',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...subLook } },
    ];

    // 2:1 interlocking basket/herringbone parquet cells across an N x N grid
    const cell = p.module_w / p.grid_n;
    const seam = 3;
    const zMid = p.subfloor_t + p.wear_t / 2;
    const used = Array.from({ length: p.grid_n }, () => Array(p.grid_n).fill(false));
    const toneBuckets = [[], [], []];
    let bodyIdx = 2;

    for (let r = 0; r < p.grid_n; r += 1) {
      for (let c = 0; c < p.grid_n; c += 1) {
        if (used[r][c]) continue;
        // Alternate horizontal (2x1) and vertical (1x2) parquet planks in stepped diagonal weave
        const preferHoriz = (r + c) % 2 === 0;
        let spanC = 1;
        let spanR = 1;
        if (preferHoriz && c + 1 < p.grid_n && !used[r][c + 1]) {
          spanC = 2;
        } else if (!preferHoriz && r + 1 < p.grid_n && !used[r + 1][c]) {
          spanR = 2;
        } else if (c + 1 < p.grid_n && !used[r][c + 1]) {
          spanC = 2;
        } else if (r + 1 < p.grid_n && !used[r + 1][c]) {
          spanR = 2;
        }
        for (let dr = 0; dr < spanR; dr += 1) {
          for (let dc = 0; dc < spanC; dc += 1) {
            used[r + dr][c + dc] = true;
          }
        }
        const cx = -p.module_w / 2 + (c + spanC / 2) * cell;
        const cy = -p.module_w / 2 + (r + spanR / 2) * cell;
        const pw = spanC * cell - seam;
        const pd = spanR * cell - seam;

        cmds.push({
          command: 'solid.box',
          params: {
            length: pw,
            width: pd,
            height: p.wear_t,
            center: [cx, cy, zMid],
            operation: 'new_body',
            name: `ParquetR${r + 1}C${c + 1}`,
          },
        });
        toneBuckets[(r * 3 + c * 2 + spanC) % palette.length].push(`Body${bodyIdx}`);
        bodyIdx += 1;
      }
    }

    toneBuckets.forEach((bodies, tone) => {
      if (bodies.length > 0) {
        cmds.push({ command: 'appearance.assign', params: { bodies, ...palette[tone] } });
      }
    });

    return cmds;
  },
  variants: [
    {
      slug: 'flooring-herringbone-oak-600',
      name: 'Interlocking White-Oak Herringbone Parquet (600×600 mm)',
      params: { module_w: 600, subfloor_t: 12, wear_t: 16, grid_n: 6 },
    },
  ],
});

export const surfacesCounterSlabRecipe = Object.freeze({
  id: 'surfaces-counter-slab',
  trade: 'surfaces',
  category: 'Countertops & Stone Slabs',
  codeRef: 'MIA+BSI Dimension Stone (3 cm)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 60, maxTris: 2000 },
  parameterSchema: {
    slab_w: { type: 'number', min: 500, max: 2400, unit: 'mm' },
    slab_d: { type: 'number', min: 450, max: 1100, unit: 'mm' },
    slab_t: { type: 'number', min: 20, max: 50, unit: 'mm' },
    splash_h: { type: 'number', min: 60, max: 200, unit: 'mm' },
    splash_t: { type: 'number', min: 16, max: 30, unit: 'mm' },
    apron_h: { type: 'number', min: 40, max: 120, unit: 'mm' },
  },
  validate(p) {
    if (p.slab_t < 20) return 'slab_t must be at least 20 mm for bullnose profile';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.slab_w, p.apron_h + p.slab_t + p.splash_h, p.slab_d];
  },
  buildCommands(p) {
    const bullR = Math.round((p.slab_t / 2) * 0.82);
    const granite = pbrLook('PolishedGraniteCharcoal', '#3E4248', { metallic: 0.05, roughness: 0.14 });
    const apronWood = pbrLook('CabinetApronMaple', '#C5A882', { metallic: 0.0, roughness: 0.65 });
    const zSlabBase = p.apron_h;
    const zSlabTop = p.apron_h + p.slab_t;
    const yFront = -p.slab_d / 2;
    const yBack = p.slab_d / 2;

    return [
      // Recessed cabinet top rail / support apron resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.slab_w - 40,
          width: p.slab_d - 40,
          height: p.apron_h,
          center: [0, 15, p.apron_h / 2],
          name: 'CabinetSupportApron',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...apronWood } },
      // Main 3 cm stone countertop slab with true rounded bullnose front edge
      {
        command: 'solid.box',
        params: {
          length: p.slab_w,
          width: p.slab_d,
          height: p.slab_t,
          center: [0, 0, zSlabBase + p.slab_t / 2],
          operation: 'new_body',
          name: 'CounterSlab',
        },
      },
      {
        command: 'solid.fillet',
        params: {
          body: 'Body2',
          edges: [
            [0, yFront, zSlabTop],
            [0, yFront, zSlabBase],
          ],
          radius: bullR,
          tangent_chain: false,
          name: 'BullnoseFrontEdge',
        },
      },
      // Integral rear stone backsplash sitting cleanly on top rear edge of slab
      {
        command: 'solid.box',
        params: {
          length: p.slab_w,
          width: p.splash_t,
          height: p.splash_h,
          center: [0, yBack - p.splash_t / 2, zSlabTop + p.splash_h / 2],
          operation: 'new_body',
          name: 'RearBacksplash',
        },
      },
      {
        command: 'solid.chamfer',
        params: {
          body: 'Body3',
          edges: [[0, yBack - p.splash_t, zSlabTop + p.splash_h]],
          distance: 3,
          tangent_chain: false,
          name: 'SplashTopBevel',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2', 'Body3'], ...granite } },
    ];
  },
  variants: [
    {
      slug: 'slab-granite-bullnose-900',
      name: '3 cm Polished Granite Countertop w/ Bullnose & Backsplash (900×650 mm)',
      params: { slab_w: 900, slab_d: 650, slab_t: 30, splash_h: 100, splash_t: 20, apron_h: 70 },
    },
  ],
});

export const surfacesWallCutawayRecipe = Object.freeze({
  id: 'surfaces-wall-cutaway',
  trade: 'surfaces',
  category: 'Wall Assembly Cutaways',
  codeRef: 'IRC R602 / IECC R402 / GA-214',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 65, maxTris: 1600 },
  parameterSchema: {
    panel_w: { type: 'number', min: 450, max: 1200, unit: 'mm' },
    panel_h: { type: 'number', min: 450, max: 1200, unit: 'mm' },
    stud_d: { type: 'number', min: 89, max: 184, unit: 'mm' },
  },
  validate(p) {
    if (p.panel_w < 450) return 'panel_w must be at least 450 mm to show 16 in OC stud bay';
    return null;
  },
  expectedDimensionsMm(p) {
    // Total depth along Y: drywall(16) + stud_d(140) + sheathing(12) + siding(18) = stud_d + 46
    return [p.panel_w, p.panel_h, p.stud_d + 46];
  },
  buildCommands(p) {
    const dryT = 16;
    const sheathT = 12;
    const sideT = 18;
    const totalD = dryT + p.stud_d + sheathT + sideT;
    // Stack from back (+Y = interior) to front (-Y = exterior facing camera +Z in Three.js)
    const yBack = totalD / 2;
    const yDryC = yBack - dryT / 2;
    const yStudC = yBack - dryT - p.stud_d / 2;
    const ySheathC = yBack - dryT - p.stud_d - sheathT / 2;
    const ySideC = yBack - dryT - p.stud_d - sheathT - sideT / 2;

    const studW = 38;
    const plateH = 38;
    const bayH = p.panel_h - 2 * plateH;
    const studX = p.panel_w / 2 - studW / 2;

    const drywallLook = pbrLook('DrywallTypeX', '#EAE6DC', { metallic: 0.0, roughness: 0.88 });
    const studLook = pbrLook('DouglasFir2x6', '#C69E6B', { metallic: 0.0, roughness: 0.78 });
    const insulLook = pbrLook('RockwoolR23', '#8E8762', { metallic: 0.0, roughness: 0.96 });
    const zipLook = pbrLook('ZipSheathing', '#4B7B4E', { metallic: 0.0, roughness: 0.70 });
    const sidingLook = pbrLook('ExteriorLapSlate', '#556C7E', { metallic: 0.0, roughness: 0.74 });
    const flashLook = pbrLook('DripFlashingMetal', '#9BA6B2', { metallic: 0.84, roughness: 0.32 });

    // Stepped cutaway widths from full panel_w at back to partial reveal at front so every layer is visible!
    const sheathW = p.panel_w * 0.72;
    const sidingW = p.panel_w * 0.48;
    const xLeft = -p.panel_w / 2;
    const flashH = 22;
    const courses = 4;
    const courseH = (p.panel_h - flashH) / courses;

    const cmds = [
      // 1. Interior 5/8" Type X Drywall (full width at back)
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: dryT,
          height: p.panel_h,
          center: [0, yDryC, p.panel_h / 2],
          name: 'InteriorDrywall',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...drywallLook } },
      // 2. Bottom plate, top plate, left stud, right stud (2x6 framing)
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.stud_d,
          height: plateH,
          center: [0, yStudC, plateH / 2],
          operation: 'new_body',
          name: 'BottomPlate',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.stud_d,
          height: plateH,
          center: [0, yStudC, p.panel_h - plateH / 2],
          operation: 'new_body',
          name: 'TopPlate',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: studW,
          width: p.stud_d,
          height: bayH,
          center: [-studX, yStudC, plateH + bayH / 2],
          operation: 'new_body',
          name: 'LeftStud',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: studW,
          width: p.stud_d,
          height: bayH,
          center: [studX, yStudC, plateH + bayH / 2],
          operation: 'new_body',
          name: 'RightStud',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2', 'Body3', 'Body4', 'Body5'], ...studLook } },
      // 3. R-23 Rockwool Mineral Wool Batt tucked in stud bay (slightly recessed 6 mm)
      {
        command: 'solid.box',
        params: {
          length: p.panel_w - 2 * studW - 4,
          width: p.stud_d - 10,
          height: bayH - 4,
          center: [0, yStudC + 4, plateH + bayH / 2],
          operation: 'new_body',
          name: 'RockwoolBatt',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body6'], ...insulLook } },
      // 4. Stepped ZIP-System structural sheathing covering left 72%
      {
        command: 'solid.box',
        params: {
          length: sheathW,
          width: sheathT,
          height: p.panel_h,
          center: [xLeft + sheathW / 2, ySheathC, p.panel_h / 2],
          operation: 'new_body',
          name: 'ZipSheathing',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body7'], ...zipLook } },
      // 5. Metal drip flashing on left 48% at z = 0
      {
        command: 'solid.box',
        params: {
          length: sidingW,
          width: sideT,
          height: flashH,
          center: [xLeft + sidingW / 2, ySideC, flashH / 2],
          operation: 'new_body',
          name: 'DripFlashing',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body8'], ...flashLook } },
    ];

    // 6. Stepped exterior horizontal lap siding courses covering left 48%
    const sidingBodies = [];
    for (let i = 0; i < courses; i += 1) {
      const z0 = flashH + i * courseH;
      const z1 = z0 + courseH - 4;
      cmds.push({
        command: 'solid.box',
        params: {
          length: sidingW,
          width: sideT,
          height: z1 - z0,
          center: [xLeft + sidingW / 2, ySideC, (z0 + z1) / 2],
          operation: 'new_body',
          name: `LapBoard${i + 1}`,
        },
      });
      sidingBodies.push(`Body${i + 9}`);
    }
    cmds.push({ command: 'appearance.assign', params: { bodies: sidingBodies, ...sidingLook } });
    return cmds;
  },
  variants: [
    {
      slug: 'cutaway-2x6-insulated-wall-600',
      name: '2×6 Insulated Exterior Wall Assembly Cutaway (600×600 mm)',
      params: { panel_w: 600, panel_h: 600, stud_d: 140 },
    },
  ],
});

export const surfacesBrickVeneerRecipe = Object.freeze({
  id: 'surfaces-brick-veneer',
  trade: 'surfaces',
  category: 'Stone Veneer & Masonry',
  codeRef: 'IRC R703.8 / BIA Modular Brick',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 75, maxTris: 2000 },
  parameterSchema: {
    panel_w: { type: 'number', min: 400, max: 1200, unit: 'mm' },
    panel_h: { type: 'number', min: 400, max: 1200, unit: 'mm' },
    mortar_t: { type: 'number', min: 10, max: 22, unit: 'mm' },
    brick_relief: { type: 'number', min: 14, max: 30, unit: 'mm' },
    courses: { type: 'integer', min: 6, max: 10, unit: '' },
  },
  validate(p) {
    if (p.panel_h / p.courses < 50) return 'Brick course height must be at least 50 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.panel_w, p.panel_h, p.mortar_t + p.brick_relief];
  },
  buildCommands(p) {
    const totalD = p.mortar_t + p.brick_relief;
    const mortarY = totalD / 2 - p.mortar_t / 2;
    const mortarFrontY = totalD / 2 - p.mortar_t;
    const screedH = 22;
    const fieldH = p.panel_h - screedH;
    const rowH = fieldH / p.courses;
    const joint = 9;

    const mortarLook = pbrLook('TypeNMortar', '#B5B0A6', { metallic: 0.0, roughness: 0.94 });
    const screedLook = pbrLook('BrickWeepScreed', '#8E98A2', { metallic: 0.84, roughness: 0.34 });
    const brickPalette = [
      pbrLook('ClayBrickTerracotta', '#9E4B3B', { metallic: 0.0, roughness: 0.86 }),
      pbrLook('ClayBrickRust', '#873E31', { metallic: 0.0, roughness: 0.88 }),
      pbrLook('ClayBrickClinker', '#70372C', { metallic: 0.0, roughness: 0.90 }),
    ];

    const cmds = [
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.mortar_t,
          height: p.panel_h,
          center: [0, mortarY, p.panel_h / 2],
          name: 'MortarBed',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...mortarLook } },
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.brick_relief,
          height: screedH,
          center: [0, mortarFrontY - p.brick_relief / 2, screedH / 2],
          operation: 'new_body',
          name: 'BaseFlashing',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...screedLook } },
    ];

    const layouts = [
      [1 / 3, 1 / 3, 1 / 3],
      [1 / 6, 1 / 3, 1 / 3, 1 / 6],
    ];
    const toneBuckets = [[], [], []];
    let bodyIdx = 3;

    for (let r = 0; r < p.courses; r += 1) {
      const fracs = layouts[r % 2];
      const zC = screedH + r * rowH + rowH / 2;
      const bh = rowH - joint;
      let cursorX = -p.panel_w / 2;

      for (let c = 0; c < fracs.length; c += 1) {
        const segW = p.panel_w * fracs[c];
        const bw = segW - joint;
        const cx = cursorX + segW / 2;
        cursorX += segW;

        cmds.push({
          command: 'solid.box',
          params: {
            length: bw,
            width: p.brick_relief,
            height: bh,
            center: [cx, mortarFrontY - p.brick_relief / 2, zC],
            operation: 'new_body',
            name: `BrickR${r + 1}C${c + 1}`,
          },
        });
        toneBuckets[(r * 5 + c * 2) % brickPalette.length].push(`Body${bodyIdx}`);
        bodyIdx += 1;
      }
    }

    toneBuckets.forEach((bodies, tone) => {
      if (bodies.length > 0) {
        cmds.push({ command: 'appearance.assign', params: { bodies, ...brickPalette[tone] } });
      }
    });
    return cmds;
  },
  variants: [
    {
      slug: 'stone-veneer-clay-brick-600',
      name: 'Running-Bond Kiln-Fired Clay Brick Veneer (600×600 mm)',
      params: { panel_w: 600, panel_h: 600, mortar_t: 14, brick_relief: 20, courses: 8 },
    },
  ],
});

export const surfacesSubwayTileRecipe = Object.freeze({
  id: 'surfaces-ceramic-subway-tile',
  trade: 'surfaces',
  category: 'Flooring & Tiling',
  codeRef: 'TCNA W244 (3×6 Ceramic Subway Tile)',
  mode: 'rebuild',
  defaultChordMm: 0.5,
  budgets: { maxKb: 75, maxTris: 2000 },
  parameterSchema: {
    panel_w: { type: 'number', min: 400, max: 1200, unit: 'mm' },
    panel_h: { type: 'number', min: 400, max: 1200, unit: 'mm' },
    backer_t: { type: 'number', min: 10, max: 20, unit: 'mm' },
    tile_t: { type: 'number', min: 8, max: 16, unit: 'mm' },
    courses: { type: 'integer', min: 5, max: 8, unit: '' },
  },
  validate(p) {
    if (p.panel_h / p.courses < 60) return 'Tile course height must be at least 60 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.panel_w, p.panel_h, p.backer_t + p.tile_t];
  },
  buildCommands(p) {
    const totalD = p.backer_t + p.tile_t;
    const backY = totalD / 2 - p.backer_t / 2;
    const frontBaseY = totalD / 2 - p.backer_t;
    const trimH = 14;
    const tileFieldH = p.panel_h - trimH;
    const rowH = tileFieldH / p.courses;
    const grout = 4;

    const groutLook = pbrLook('WarmGrayGrout', '#9EA3A8', { metallic: 0.0, roughness: 0.90 });
    const chromeTrim = pbrLook('SchluterChrome', '#D2D8DF', { metallic: 0.92, roughness: 0.18 });
    const glazedTileA = pbrLook('GlossSubwayWhiteA', '#F6F5F0', { metallic: 0.02, roughness: 0.12 });
    const glazedTileB = pbrLook('GlossSubwayWhiteB', '#ECEBE4', { metallic: 0.02, roughness: 0.14 });

    const cmds = [
      // Waterproof backer + recessed grout bed
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.backer_t,
          height: p.panel_h,
          center: [0, backY, p.panel_h / 2],
          name: 'BackerGroutBed',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...groutLook } },
      // Top brushed-chrome Schluter edge cap trim
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.tile_t,
          height: trimH,
          center: [0, frontBaseY - p.tile_t / 2, p.panel_h - trimH / 2],
          operation: 'new_body',
          name: 'SchluterEdgeTrim',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...chromeTrim } },
    ];

    const layouts = [
      [0.25, 0.25, 0.25, 0.25],
      [0.125, 0.25, 0.25, 0.25, 0.125],
    ];
    const tileA = [];
    const tileB = [];
    let bodyIdx = 3;

    for (let r = 0; r < p.courses; r += 1) {
      const fracs = layouts[r % 2];
      const zC = r * rowH + rowH / 2;
      const th = rowH - grout;
      let cursorX = -p.panel_w / 2;

      for (let c = 0; c < fracs.length; c += 1) {
        const segW = p.panel_w * fracs[c];
        const tw = segW - grout;
        const cx = cursorX + segW / 2;
        cursorX += segW;

        cmds.push({
          command: 'solid.box',
          params: {
            length: tw,
            width: p.tile_t,
            height: th,
            center: [cx, frontBaseY - p.tile_t / 2, zC],
            operation: 'new_body',
            name: `SubwayR${r + 1}C${c + 1}`,
          },
        });
        if ((r + c) % 2 === 0) {
          tileA.push(`Body${bodyIdx}`);
        } else {
          tileB.push(`Body${bodyIdx}`);
        }
        bodyIdx += 1;
      }
    }

    cmds.push({ command: 'appearance.assign', params: { bodies: tileA, ...glazedTileA } });
    cmds.push({ command: 'appearance.assign', params: { bodies: tileB, ...glazedTileB } });
    return cmds;
  },
  variants: [
    {
      slug: 'tile-ceramic-subway-600',
      name: 'Glossy 3×6 Ceramic Subway Tile Wall Panel (600×600 mm)',
      params: { panel_w: 600, panel_h: 600, backer_t: 12, tile_t: 10, courses: 6 },
    },
  ],
});

export const SURFACES_RECIPES = Object.freeze([
  surfacesSidingRecipe,
  surfacesStoneMasonryRecipe,
  surfacesFlooringRecipe,
  surfacesStandingSeamRoofRecipe,
  surfacesHerringboneFlooringRecipe,
  surfacesCounterSlabRecipe,
  surfacesWallCutawayRecipe,
  surfacesBrickVeneerRecipe,
  surfacesSubwayTileRecipe,
]);
