/**
 * @module recipes/surfaces-wave5
 * @description Wave 5 architectural Flooring, Roofing, Siding & Masonry B-rep swatches:
 * - `surfaces-chevron-flooring`: 45-deg mitered American Walnut chevron parquet module
 * - `surfaces-hex-mosaic-flooring`: Extruded hexagonal Carrara marble mosaic tile + brass edge strip
 * - `surfaces-roof-clay-barrel`: Mediterranean Spanish S-profile curved terracotta barrel tile roof
 * - `surfaces-roof-natural-slate`: Multi-tone cleft quarried natural slate roof shingles + copper flashing
 * - `surfaces-siding-corrugated-metal`: Folded trapezoidal corrugated galvanized R-panel metal cladding
 * - `surfaces-siding-wood-slat`: Modern architectural vertical cedar slat open-joint rainscreen
 * - `surfaces-masonry-cmu-splitface`: Split-face architectural concrete masonry unit (CMU) block wall
 * - `surfaces-masonry-river-cobble`: Multi-depth rounded/faceted river-rock cobble stone veneer wall
 */

import { pbrLook } from '../schema.js';

export const surfacesChevronFlooringRecipe = Object.freeze({
  id: 'surfaces-chevron-flooring',
  trade: 'surfaces',
  category: 'Flooring & Tiling',
  codeRef: 'NWFA 45° Chevron Parquet',
  mode: 'rebuild',
  defaultChordMm: 0.5,
  budgets: { maxKb: 65, maxTris: 1600 },
  parameterSchema: {
    module_w: { type: 'number', min: 450, max: 1000, unit: 'mm' },
    subfloor_t: { type: 'number', min: 10, max: 20, unit: 'mm' },
    wear_t: { type: 'number', min: 10, max: 20, unit: 'mm' },
    rows: { type: 'integer', min: 4, max: 6, unit: '' },
  },
  validate(p) {
    if (p.rows < 3) return 'rows must be at least 3';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.module_w, p.subfloor_t + p.wear_t, p.module_w];
  },
  buildCommands(p) {
    const subLook = pbrLook('WalnutSubfloor', '#3C2A1E', { metallic: 0.0, roughness: 0.88 });
    const palette = [
      pbrLook('WalnutChevronA', '#6F4E35', { metallic: 0.0, roughness: 0.36 }),
      pbrLook('WalnutChevronB', '#5A3D28', { metallic: 0.0, roughness: 0.40 }),
      pbrLook('WalnutChevronC', '#7F5C41', { metallic: 0.0, roughness: 0.38 }),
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

    // Two mirrored columns of 45-degree slanted parallelogram chevron planks meeting at x = 0!
    const halfW = p.module_w / 2;
    const slantY = 72;
    const usableH = p.module_w - slantY;
    const rowH = usableH / p.rows;
    const gap = 3.5;
    const toneBuckets = [[], [], []];
    let bodyIdx = 2;

    for (let r = 0; r < p.rows; r += 1) {
      const y0 = -p.module_w / 2 + r * rowH + gap / 2;
      const y1 = y0 + rowH - gap;

      // Left chevron leaf (slants up toward center x = 0)
      const skL = `ChevL${r + 1}`;
      cmds.push(
        {
          command: 'sketch.create',
          params: { plane: { origin: [0, 0, p.subfloor_t], x_dir: [1, 0, 0], y_dir: [0, 1, 0] }, name: skL },
        },
        {
          command: 'sketch.line',
          params: {
            points: [
              [-halfW + gap, y0],
              [-gap / 2, y0 + slantY],
              [-gap / 2, y1 + slantY],
              [-halfW + gap, y1],
            ],
            closed: true,
          },
        },
        { command: 'sketch.finish', params: {} },
        {
          command: 'solid.extrude',
          params: { sketch: skL, distance: p.wear_t, operation: 'new_body', name: `ChevronPlankL${r + 1}` },
        },
      );
      toneBuckets[r % 3].push(`Body${bodyIdx++}`);

      // Right chevron leaf (mirrors left leaf symmetrically across x = 0)
      const skR = `ChevR${r + 1}`;
      cmds.push(
        {
          command: 'sketch.create',
          params: { plane: { origin: [0, 0, p.subfloor_t], x_dir: [1, 0, 0], y_dir: [0, 1, 0] }, name: skR },
        },
        {
          command: 'sketch.line',
          params: {
            points: [
              [gap / 2, y0 + slantY],
              [halfW - gap, y0],
              [halfW - gap, y1],
              [gap / 2, y1 + slantY],
            ],
            closed: true,
          },
        },
        { command: 'sketch.finish', params: {} },
        {
          command: 'solid.extrude',
          params: { sketch: skR, distance: p.wear_t, operation: 'new_body', name: `ChevronPlankR${r + 1}` },
        },
      );
      toneBuckets[(r + 1) % 3].push(`Body${bodyIdx++}`);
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
      slug: 'flooring-chevron-walnut-600',
      name: 'American Walnut 45° Chevron Parquet Module (600×600 mm)',
      params: { module_w: 600, subfloor_t: 12, wear_t: 16, rows: 5 },
    },
  ],
});

export const surfacesHexMosaicFlooringRecipe = Object.freeze({
  id: 'surfaces-hex-mosaic-flooring',
  trade: 'surfaces',
  category: 'Flooring & Tiling',
  codeRef: 'TCNA Hexagonal Carrara Mosaic',
  mode: 'rebuild',
  defaultChordMm: 0.5,
  budgets: { maxKb: 75, maxTris: 2000 },
  parameterSchema: {
    module_w: { type: 'number', min: 450, max: 900, unit: 'mm' },
    grout_t: { type: 'number', min: 10, max: 20, unit: 'mm' },
    tile_t: { type: 'number', min: 8, max: 16, unit: 'mm' },
  },
  validate(p) {
    if (p.module_w < 400) return 'module_w must be at least 400 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.module_w, p.grout_t + p.tile_t, p.module_w];
  },
  buildCommands(p) {
    const groutLook = pbrLook('CharcoalHexGrout', '#4B5058', { metallic: 0.0, roughness: 0.92 });
    const brassStrip = pbrLook('SchluterBrassEdge', '#CFA244', { metallic: 0.90, roughness: 0.24 });
    const palette = [
      pbrLook('CarraraHexWhite', '#F2F0EB', { metallic: 0.02, roughness: 0.18 }),
      pbrLook('CarraraHexDove', '#DCDAD3', { metallic: 0.02, roughness: 0.20 }),
      pbrLook('CarraraHexVein', '#C8C8C4', { metallic: 0.02, roughness: 0.22 }),
    ];

    const cmds = [
      {
        command: 'solid.box',
        params: {
          length: p.module_w,
          width: p.module_w,
          height: p.grout_t,
          center: [0, 0, p.grout_t / 2],
          name: 'HexGroutBed',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...groutLook } },
      // Front brushed-brass Schluter transition strip
      {
        command: 'solid.box',
        params: {
          length: p.module_w,
          width: 10,
          height: p.tile_t,
          center: [0, -p.module_w / 2 + 5, p.grout_t + p.tile_t / 2],
          operation: 'new_body',
          name: 'BrassTransitionStrip',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...brassStrip } },
    ];

    // Regular pointy-top hexagon honeycomb tiling inside module_w x module_w
    const R = 64; // circumradius
    const dx = Math.sqrt(3) * (R + 3);
    const dy = 1.5 * (R + 3);
    const limit = p.module_w / 2 - R - 10;
    const toneBuckets = [[], [], []];
    let bodyIdx = 3;

    for (let row = -2; row <= 2; row += 1) {
      const cy = row * dy;
      if (Math.abs(cy) > limit) continue;
      const offsetX = Math.abs(row) % 2 === 1 ? dx / 2 : 0;
      for (let col = -3; col <= 3; col += 1) {
        const cx = col * dx + offsetX;
        if (Math.abs(cx) > limit) continue;
        const pts = [];
        for (let k = 0; k < 6; k += 1) {
          const ang = (Math.PI / 180) * (60 * k + 30);
          pts.push([Number((cx + R * Math.cos(ang)).toFixed(2)), Number((cy + R * Math.sin(ang)).toFixed(2))]);
        }
        const sk = `Hex${bodyIdx}`;
        cmds.push(
          {
            command: 'sketch.create',
            params: { plane: { origin: [0, 0, p.grout_t], x_dir: [1, 0, 0], y_dir: [0, 1, 0] }, name: sk },
          },
          { command: 'sketch.line', params: { points: pts, closed: true } },
          { command: 'sketch.finish', params: {} },
          {
            command: 'solid.extrude',
            params: { sketch: sk, distance: p.tile_t, operation: 'new_body', name: `HexTile${bodyIdx}` },
          },
        );
        toneBuckets[Math.abs(row * 3 + col * 2) % 3].push(`Body${bodyIdx++}`);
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
      slug: 'flooring-terrazzo-hex-tile-600',
      name: 'Hexagonal Carrara Marble Mosaic Tile Floor w/ Brass Trim (600×600 mm)',
      params: { module_w: 600, grout_t: 12, tile_t: 10 },
    },
  ],
});

export const surfacesClayBarrelRoofRecipe = Object.freeze({
  id: 'surfaces-roof-clay-barrel',
  trade: 'surfaces',
  category: 'Roofing & Metal Cladding',
  codeRef: 'IRC R905.3 / TRI Spanish Barrel Clay Tile',
  mode: 'rebuild',
  defaultChordMm: 2.2,
  budgets: { maxKb: 75, maxTris: 2600 },
  parameterSchema: {
    panel_w: { type: 'number', min: 450, max: 900, unit: 'mm' },
    panel_l: { type: 'number', min: 450, max: 900, unit: 'mm' },
    deck_t: { type: 'number', min: 14, max: 22, unit: 'mm' },
    cols: { type: 'integer', min: 3, max: 5, unit: '' },
  },
  validate(p) {
    if (p.panel_w / p.cols < 110) return 'Barrel tile spacing must be at least 110 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    const barrelR = Math.min(54, p.panel_w / (p.cols * 2) - 4);
    return [p.panel_w, p.deck_t + 16 + barrelR, p.panel_l];
  },
  buildCommands(p) {
    const underT = 4;
    const battenH = 12;
    const zTileBase = p.deck_t + underT + battenH;
    const colSpan = p.panel_w / p.cols;
    const barrelR = Math.min(54, colSpan / 2 - 4);
    const barrelWall = 12;

    const deckLook = pbrLook('ClayRoofDeck', '#9D7C54', { metallic: 0.0, roughness: 0.88 });
    const underLook = pbrLook('ClayUnderlayment', '#1E232A', { metallic: 0.0, roughness: 0.86 });
    const battenLook = pbrLook('TileWoodBatten', '#B99262', { metallic: 0.0, roughness: 0.80 });
    const clayPalette = [
      pbrLook('SpanishClayTerracotta', '#BD5B3B', { metallic: 0.0, roughness: 0.78 }),
      pbrLook('SpanishClayOchre', '#A84B2E', { metallic: 0.0, roughness: 0.82 }),
      pbrLook('SpanishClaySunbaked', '#CC6F4C', { metallic: 0.0, roughness: 0.76 }),
    ];

    const cmds = [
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
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.panel_l,
          height: underT,
          center: [0, 0, p.deck_t + underT / 2],
          operation: 'new_body',
          name: 'Underlayment',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...underLook } },
      // Two horizontal wood nailer battens supporting the barrel courses
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: 38,
          height: battenH,
          center: [0, -p.panel_l * 0.25, p.deck_t + underT + battenH / 2],
          operation: 'new_body',
          name: 'BattenFront',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: 38,
          height: battenH,
          center: [0, p.panel_l * 0.25, p.deck_t + underT + battenH / 2],
          operation: 'new_body',
          name: 'BattenRear',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body3', 'Body4'], ...battenLook } },
    ];

    // 2 overlapping courses along Y of true semicircular terracotta barrel arches (extruded along -Y)
    const courseLen = p.panel_l / 2 - 4;
    const toneBuckets = [[], [], []];
    let bodyIdx = 5;

    for (let row = 0; row < 2; row += 1) {
      const yOrigin = row === 0 ? -2 : p.panel_l / 2;
      for (let c = 0; c < p.cols; c += 1) {
        const cx = -p.panel_w / 2 + (c + 0.5) * colSpan;
        const rIn = barrelR - barrelWall;
        const sk = `BarrelR${row + 1}C${c + 1}`;
        cmds.push(
          {
            command: 'sketch.create',
            params: { plane: { origin: [0, yOrigin, 0], x_dir: [1, 0, 0], y_dir: [0, 0, 1] }, name: sk },
          },
          {
            command: 'sketch.arc.center_point',
            params: { center: [cx, zTileBase], start: [cx + barrelR, zTileBase], sweep: 180 },
          },
          {
            command: 'sketch.line',
            params: {
              points: [
                [cx - barrelR, zTileBase],
                [cx - rIn, zTileBase],
              ],
            },
          },
          {
            command: 'sketch.arc.center_point',
            params: { center: [cx, zTileBase], start: [cx - rIn, zTileBase], sweep: -180 },
          },
          {
            command: 'sketch.line',
            params: {
              points: [
                [cx + rIn, zTileBase],
                [cx + barrelR, zTileBase],
              ],
            },
          },
          { command: 'sketch.finish', params: {} },
          {
            command: 'solid.extrude',
            params: {
              sketch: sk,
              distance: courseLen,
              operation: 'new_body',
              name: `ClayBarrelR${row + 1}C${c + 1}`,
            },
          },
        );
        toneBuckets[(row * 2 + c) % 3].push(`Body${bodyIdx++}`);
      }
    }

    toneBuckets.forEach((bodies, tone) => {
      if (bodies.length > 0) {
        cmds.push({ command: 'appearance.assign', params: { bodies, ...clayPalette[tone] } });
      }
    });
    return cmds;
  },
  variants: [
    {
      slug: 'roof-spanish-clay-barrel-tile-600',
      name: 'Mediterranean Spanish Clay Barrel Tile Roof Panel (600×600 mm)',
      params: { panel_w: 600, panel_l: 600, deck_t: 16, cols: 4 },
    },
  ],
});

export const surfacesNaturalSlateRoofRecipe = Object.freeze({
  id: 'surfaces-roof-natural-slate',
  trade: 'surfaces',
  category: 'Roofing & Metal Cladding',
  codeRef: 'IRC R905.6 / ASTM C406 (Natural Quarried Slate)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 65, maxTris: 1600 },
  parameterSchema: {
    panel_w: { type: 'number', min: 450, max: 1000, unit: 'mm' },
    panel_l: { type: 'number', min: 450, max: 1000, unit: 'mm' },
    deck_t: { type: 'number', min: 14, max: 22, unit: 'mm' },
    courses: { type: 'integer', min: 3, max: 5, unit: '' },
  },
  validate(p) {
    if (p.panel_l / p.courses < 100) return 'Slate course exposure must be at least 100 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.panel_w, p.deck_t + 16, p.panel_l];
  },
  buildCommands(p) {
    const underT = 4;
    const maxSlateT = 12;
    const deckLook = pbrLook('SlateRoofDeck', '#9D7C54', { metallic: 0.0, roughness: 0.88 });
    const underLook = pbrLook('IceWaterShield', '#1C2026', { metallic: 0.0, roughness: 0.86 });
    const copperDrip = pbrLook('CopperEaveDrip', '#B46C3E', { metallic: 0.88, roughness: 0.28 });
    const slatePalette = [
      pbrLook('VermontSlateGray', '#4F5964', { metallic: 0.04, roughness: 0.68 }),
      pbrLook('HeatherSlatePlum', '#5E5560', { metallic: 0.04, roughness: 0.72 }),
      pbrLook('CharcoalSlateDark', '#3D444E', { metallic: 0.04, roughness: 0.70 }),
    ];

    const cmds = [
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
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.panel_l,
          height: underT,
          center: [0, 0, p.deck_t + underT / 2],
          operation: 'new_body',
          name: 'IceShield',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...underLook } },
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: 24,
          height: 6,
          center: [0, -p.panel_l / 2 + 12, p.deck_t + underT + 3],
          operation: 'new_body',
          name: 'CopperEaveFlashing',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body3'], ...copperDrip } },
    ];

    const zBase = p.deck_t + underT;
    const courseSpan = (p.panel_l - 24) / p.courses;
    const layouts = [
      [0.25, 0.25, 0.25, 0.25],
      [0.125, 0.25, 0.25, 0.25, 0.125],
    ];
    const thicks = [12, 9, 11, 10];
    const toneBuckets = [[], [], []];
    let bodyIdx = 4;

    for (let r = 0; r < p.courses; r += 1) {
      const fracs = layouts[r % 2];
      const yC = -p.panel_l / 2 + 24 + r * courseSpan + courseSpan / 2;
      let cursorX = -p.panel_w / 2;

      for (let c = 0; c < fracs.length; c += 1) {
        const segW = p.panel_w * fracs[c];
        const cx = cursorX + segW / 2;
        cursorX += segW;
        const st = thicks[(r * 3 + c) % thicks.length];
        cmds.push({
          command: 'solid.box',
          params: {
            length: segW - 6,
            width: courseSpan - 5,
            height: st,
            center: [cx, yC, zBase + st / 2],
            operation: 'new_body',
            name: `SlateR${r + 1}C${c + 1}`,
          },
        });
        toneBuckets[(r * 4 + c * 2) % 3].push(`Body${bodyIdx++}`);
      }
    }

    toneBuckets.forEach((bodies, tone) => {
      if (bodies.length > 0) {
        cmds.push({ command: 'appearance.assign', params: { bodies, ...slatePalette[tone] } });
      }
    });
    return cmds;
  },
  variants: [
    {
      slug: 'roof-natural-slate-shingle-600',
      name: 'Quarried Natural Cleft Slate Roof Shingles w/ Copper Drip (600×600 mm)',
      params: { panel_w: 600, panel_l: 600, deck_t: 16, courses: 4 },
    },
  ],
});

export const surfacesCorrugatedMetalSidingRecipe = Object.freeze({
  id: 'surfaces-siding-corrugated-metal',
  trade: 'surfaces',
  category: 'Exterior Siding & Cladding',
  codeRef: 'IRC R703.10 (24-Ga Corrugated R-Panel)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 60, maxTris: 1400 },
  parameterSchema: {
    panel_w: { type: 'number', min: 450, max: 1200, unit: 'mm' },
    panel_h: { type: 'number', min: 450, max: 1200, unit: 'mm' },
    ribs: { type: 'integer', min: 4, max: 7, unit: '' },
  },
  validate(p) {
    if (p.panel_w / p.ribs < 80) return 'Corrugation rib pitch must be at least 80 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.panel_w, p.panel_h, 38]; // 12 mm sheathing + 26 mm corrugated steel R-panel
  },
  buildCommands(p) {
    const backT = 12;
    const ribD = 26;
    const totalD = backT + ribD;
    const backY = totalD / 2 - backT / 2;
    const yFrontBase = totalD / 2 - backT;
    const trimH = 22;

    const wrbLook = pbrLook('DarkWrbMembrane', '#262D36', { metallic: 0.0, roughness: 0.80 });
    const galvSteel = pbrLook('GalvalumeRPanel', '#AEB8C2', { metallic: 0.86, roughness: 0.30 });
    const jChannel = pbrLook('AnodizedJChannel', '#68737E', { metallic: 0.82, roughness: 0.34 });

    // Build continuous folded trapezoidal corrugated sheet profile in XY plane, extruded +Z!
    const pitch = p.panel_w / p.ribs;
    const sheetT = 4;
    const outerPts = [];
    const innerPts = [];

    for (let i = 0; i < p.ribs; i += 1) {
      const x0 = -p.panel_w / 2 + i * pitch;
      const x1 = x0 + pitch * 0.24;
      const x2 = x0 + pitch * 0.36;
      const x3 = x0 + pitch * 0.64;
      const x4 = x0 + pitch * 0.76;
      const x5 = x0 + pitch;
      const seg = [
        [x0, yFrontBase - sheetT],
        [x1, yFrontBase - sheetT],
        [x2, yFrontBase - ribD],
        [x3, yFrontBase - ribD],
        [x4, yFrontBase - sheetT],
        [x5, yFrontBase - sheetT],
      ];
      for (const pt of seg) {
        if (outerPts.length === 0 || outerPts[outerPts.length - 1][0] !== pt[0]) {
          outerPts.push(pt);
        }
      }
    }
    for (let i = outerPts.length - 1; i >= 0; i -= 1) {
      innerPts.push([outerPts[i][0], outerPts[i][1] + sheetT]);
    }

    return [
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: backT,
          height: p.panel_h,
          center: [0, backY, p.panel_h / 2],
          name: 'WrbSheathing',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...wrbLook } },
      // Bottom J-channel trim resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: ribD,
          height: trimH,
          center: [0, yFrontBase - ribD / 2, trimH / 2],
          operation: 'new_body',
          name: 'BottomJChannel',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...jChannel } },
      // Extruded continuous folded corrugated R-panel sheet
      {
        command: 'sketch.create',
        params: {
          plane: { origin: [0, 0, trimH], x_dir: [1, 0, 0], y_dir: [0, 1, 0] },
          name: 'CorrugatedSk',
        },
      },
      { command: 'sketch.line', params: { points: [...outerPts, ...innerPts], closed: true } },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: {
          sketch: 'CorrugatedSk',
          distance: p.panel_h - trimH,
          operation: 'new_body',
          name: 'CorrugatedRPanel',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body3'], ...galvSteel } },
    ];
  },
  variants: [
    {
      slug: 'siding-corrugated-metal-600',
      name: '24-Ga Corrugated Galvalume R-Panel Metal Siding (600×600 mm)',
      params: { panel_w: 600, panel_h: 600, ribs: 5 },
    },
  ],
});

export const surfacesWoodSlatRainscreenRecipe = Object.freeze({
  id: 'surfaces-siding-wood-slat',
  trade: 'surfaces',
  category: 'Exterior Siding & Cladding',
  codeRef: 'IRC R703 (Open-Joint Cedar Slat Rainscreen)',
  mode: 'rebuild',
  defaultChordMm: 0.5,
  budgets: { maxKb: 60, maxTris: 1400 },
  parameterSchema: {
    panel_w: { type: 'number', min: 450, max: 1200, unit: 'mm' },
    panel_h: { type: 'number', min: 450, max: 1200, unit: 'mm' },
    slats: { type: 'integer', min: 6, max: 12, unit: '' },
  },
  validate(p) {
    if (p.panel_w / p.slats < 45) return 'Slat pitch must be at least 45 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.panel_w, p.panel_h, 46]; // 12 mm black UV WRB + 14 mm furring + 20 mm cedar slats
  },
  buildCommands(p) {
    const backT = 12;
    const railT = 14;
    const slatT = 20;
    const totalD = backT + railT + slatT;
    const yBack = totalD / 2 - backT / 2;
    const yRail = totalD / 2 - backT - railT / 2;
    const ySlat = totalD / 2 - backT - railT - slatT / 2;

    const uvWrb = pbrLook('BlackUvMembrane', '#1B2028', { metallic: 0.0, roughness: 0.88 });
    const railAlum = pbrLook('BlackAlumHatChannel', '#2E3440', { metallic: 0.72, roughness: 0.42 });
    const cedarA = pbrLook('ClearCedarSlatA', '#B87B4B', { metallic: 0.0, roughness: 0.56 });
    const cedarB = pbrLook('ClearCedarSlatB', '#A3693E', { metallic: 0.0, roughness: 0.58 });

    const cmds = [
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: backT,
          height: p.panel_h,
          center: [0, yBack, p.panel_h / 2],
          name: 'UvMembraneBack',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...uvWrb } },
      // Two horizontal black aluminum rainscreen hat-channels
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: railT,
          height: 36,
          center: [0, yRail, p.panel_h * 0.22],
          operation: 'new_body',
          name: 'HatRailLower',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: railT,
          height: 36,
          center: [0, yRail, p.panel_h * 0.78],
          operation: 'new_body',
          name: 'HatRailUpper',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2', 'Body3'], ...railAlum } },
    ];

    const pitch = p.panel_w / p.slats;
    const slatW = pitch * 0.64;
    const groupA = [];
    const groupB = [];
    let idx = 4;

    for (let i = 0; i < p.slats; i += 1) {
      const cx = -p.panel_w / 2 + (i + 0.5) * pitch;
      cmds.push({
        command: 'solid.box',
        params: {
          length: slatW,
          width: slatT,
          height: p.panel_h,
          center: [cx, ySlat, p.panel_h / 2],
          operation: 'new_body',
          name: `CedarSlat${i + 1}`,
        },
      });
      if (i % 2 === 0) groupA.push(`Body${idx++}`);
      else groupB.push(`Body${idx++}`);
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: groupA, ...cedarA } },
      { command: 'appearance.assign', params: { bodies: groupB, ...cedarB } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'siding-wood-slat-rainscreen-600',
      name: 'Architectural Vertical Clear-Cedar Slat Rainscreen (600×600 mm)',
      params: { panel_w: 600, panel_h: 600, slats: 9 },
    },
  ],
});

export const surfacesCmuSplitfaceRecipe = Object.freeze({
  id: 'surfaces-masonry-cmu-splitface',
  trade: 'surfaces',
  category: 'Stone Veneer & Masonry',
  codeRef: 'TMS 402 / ASTM C90 (Split-Face CMU)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 65, maxTris: 1600 },
  parameterSchema: {
    panel_w: { type: 'number', min: 500, max: 1200, unit: 'mm' },
    panel_h: { type: 'number', min: 450, max: 1200, unit: 'mm' },
    courses: { type: 'integer', min: 3, max: 5, unit: '' },
  },
  validate(p) {
    if (p.panel_h / p.courses < 120) return 'CMU course height must be at least 120 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.panel_w, p.panel_h, 190]; // nominal 8" (190 mm) architectural CMU depth
  },
  buildCommands(p) {
    const coreD = 166;
    const faceD = 24;
    const totalD = coreD + faceD;
    const yCore = totalD / 2 - coreD / 2;
    const yCoreFront = totalD / 2 - coreD;
    const rowH = p.panel_h / p.courses;
    const joint = 10;

    const mortarLook = pbrLook('CmuTypeSMortar', '#7E8287', { metallic: 0.0, roughness: 0.94 });
    const cmuPalette = [
      pbrLook('SplitFaceCmuA', '#9BA0A6', { metallic: 0.0, roughness: 0.90 }),
      pbrLook('SplitFaceCmuB', '#8E939A', { metallic: 0.0, roughness: 0.92 }),
    ];

    const cmds = [
      // Recessed structural CMU core + mortar matrix
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: coreD,
          height: p.panel_h,
          center: [0, yCore, p.panel_h / 2],
          name: 'CmuStructuralCore',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...mortarLook } },
    ];

    // Running-bond split-face architectural block faces with stepped rock-split facets
    const layouts = [
      [0.50, 0.50],
      [0.25, 0.50, 0.25],
    ];
    const buckets = [[], []];
    let idx = 2;

    for (let r = 0; r < p.courses; r += 1) {
      const fracs = layouts[r % 2];
      const zC = r * rowH + rowH / 2;
      let cursorX = -p.panel_w / 2;

      for (let c = 0; c < fracs.length; c += 1) {
        const segW = p.panel_w * fracs[c];
        const cx = cursorX + segW / 2;
        cursorX += segW;
        // Main split-face shell + proud fractured aggregate rib in center
        cmds.push(
          {
            command: 'solid.box',
            params: {
              length: segW - joint,
              width: faceD - 6,
              height: rowH - joint,
              center: [cx, yCoreFront - (faceD - 6) / 2, zC],
              operation: 'new_body',
              name: `CmuBlockR${r + 1}C${c + 1}`,
            },
          },
          {
            command: 'solid.box',
            params: {
              length: (segW - joint) * 0.72,
              width: 6,
              height: (rowH - joint) * 0.62,
              center: [cx, yCoreFront - (faceD - 6) - 3, zC],
              operation: 'new_body',
              name: `CmuSplitFacetR${r + 1}C${c + 1}`,
            },
          },
        );
        buckets[(r + c) % 2].push(`Body${idx}`, `Body${idx + 1}`);
        idx += 2;
      }
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: buckets[0], ...cmuPalette[0] } },
      { command: 'appearance.assign', params: { bodies: buckets[1], ...cmuPalette[1] } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'stone-masonry-cmu-splitface-600',
      name: '8″ Architectural Split-Face Concrete Masonry Unit (CMU) Wall (600×600 mm)',
      params: { panel_w: 600, panel_h: 600, courses: 3 },
    },
  ],
});

export const surfacesRiverCobbleRecipe = Object.freeze({
  id: 'surfaces-masonry-river-cobble',
  trade: 'surfaces',
  category: 'Stone Veneer & Masonry',
  codeRef: 'IRC R703.8 / MSV River-Rock Cobble',
  mode: 'rebuild',
  defaultChordMm: 0.8,
  budgets: { maxKb: 75, maxTris: 2400 },
  parameterSchema: {
    panel_w: { type: 'number', min: 450, max: 1000, unit: 'mm' },
    panel_h: { type: 'number', min: 450, max: 1000, unit: 'mm' },
    rows: { type: 'integer', min: 4, max: 6, unit: '' },
  },
  validate(p) {
    if (p.panel_h / p.rows < 75) return 'River cobble row height must be at least 75 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.panel_w, p.panel_h, 52]; // 16 mm mortar bed + 36 mm max rounded river cobbles
  },
  buildCommands(p) {
    const mortarT = 16;
    const maxCobbleD = 36;
    const totalD = mortarT + maxCobbleD;
    const mortarY = totalD / 2 - mortarT / 2;
    const mortarFrontY = totalD / 2 - mortarT;
    const screedH = 22;
    const fieldH = p.panel_h - screedH;
    const rowH = fieldH / p.rows;

    const mortarLook = pbrLook('DeepRiverMortar', '#56595E', { metallic: 0.0, roughness: 0.94 });
    const screedLook = pbrLook('WeepScreedMetal', '#8E98A2', { metallic: 0.84, roughness: 0.34 });
    const palette = [
      pbrLook('RiverBasaltDark', '#5A6068', { metallic: 0.0, roughness: 0.72 }),
      pbrLook('RiverTanQuartz', '#A08F78', { metallic: 0.0, roughness: 0.70 }),
      pbrLook('RiverMossSlate', '#6D736B', { metallic: 0.0, roughness: 0.74 }),
      pbrLook('RiverWarmPebble', '#897867', { metallic: 0.0, roughness: 0.72 }),
    ];

    const cmds = [
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: mortarT,
          height: p.panel_h,
          center: [0, mortarY, p.panel_h / 2],
          name: 'MortarBacking',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...mortarLook } },
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: maxCobbleD,
          height: screedH,
          center: [0, mortarFrontY - maxCobbleD / 2, screedH / 2],
          operation: 'new_body',
          name: 'BaseWeepScreed',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...screedLook } },
    ];

    // Staggered rounded octagonal/pill river cobbles extruded out from the mortar bed at varying depths!
    const layouts = [
      [0.24, 0.20, 0.28, 0.28],
      [0.28, 0.24, 0.22, 0.26],
      [0.20, 0.30, 0.24, 0.26],
    ];
    const depths = [36, 26, 32, 22, 30];
    const buckets = [[], [], [], []];
    let idx = 3;

    for (let r = 0; r < p.rows; r += 1) {
      const fracs = layouts[r % layouts.length];
      const zC = screedH + r * rowH + rowH / 2;
      let cursorX = -p.panel_w / 2;

      for (let c = 0; c < fracs.length; c += 1) {
        const segW = p.panel_w * fracs[c];
        const cx = cursorX + segW / 2;
        cursorX += segW;

        const rx = (segW - 14) / 2;
        const rz = (rowH - 12) / 2;
        const depth = depths[(r * 3 + c * 2) % depths.length];
        // Rounded 8-point chamfered cobble polygon in XZ plane extruded along -Y (out from mortarFrontY)
        const sk = `CobbleR${r + 1}C${c + 1}`;
        const pts = [
          [cx - rx, zC - rz * 0.45],
          [cx - rx * 0.45, zC - rz],
          [cx + rx * 0.45, zC - rz],
          [cx + rx, zC - rz * 0.45],
          [cx + rx, zC + rz * 0.45],
          [cx + rx * 0.45, zC + rz],
          [cx - rx * 0.45, zC + rz],
          [cx - rx, zC + rz * 0.45],
        ].map(([x, z]) => [Number(x.toFixed(1)), Number(z.toFixed(1))]);

        cmds.push(
          {
            command: 'sketch.create',
            params: {
              plane: { origin: [0, mortarFrontY, 0], x_dir: [1, 0, 0], y_dir: [0, 0, 1] },
              name: sk,
            },
          },
          { command: 'sketch.line', params: { points: pts, closed: true } },
          { command: 'sketch.finish', params: {} },
          {
            command: 'solid.extrude',
            params: { sketch: sk, distance: depth, operation: 'new_body', name: `Cobble${idx}` },
          },
        );
        buckets[(r * 5 + c * 3) % 4].push(`Body${idx++}`);
      }
    }

    buckets.forEach((bodies, tone) => {
      if (bodies.length > 0) {
        cmds.push({ command: 'appearance.assign', params: { bodies, ...palette[tone] } });
      }
    });
    return cmds;
  },
  variants: [
    {
      slug: 'stone-masonry-river-cobble-600',
      name: 'Multi-Depth River-Rock Cobble Stone Veneer Panel (600×600 mm)',
      params: { panel_w: 600, panel_h: 600, rows: 5 },
    },
  ],
});

export const SURFACES_WAVE5_RECIPES = Object.freeze([
  surfacesChevronFlooringRecipe,
  surfacesHexMosaicFlooringRecipe,
  surfacesClayBarrelRoofRecipe,
  surfacesNaturalSlateRoofRecipe,
  surfacesCorrugatedMetalSidingRecipe,
  surfacesWoodSlatRainscreenRecipe,
  surfacesCmuSplitfaceRecipe,
  surfacesRiverCobbleRecipe,
]);
