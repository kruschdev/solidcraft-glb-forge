/**
 * @module recipes/surfaces-extra
 * @description Additional high-detail architectural surface B-rep assemblies aligned with
 * `@kruschdev/pascal-plugin-surfaces`:
 * - `surfaces-drywall-finish-stack`: GA-214 Level 4 taped drywall seam + mold-resistant board + steel corner bead
 * - `surfaces-roof-architectural-shingle`: Dimensional laminated architectural asphalt shingle roof deck swatch
 * - `surfaces-siding-cedar-shake`: Hand-split staggered Western Red Cedar shake siding panel
 * - `surfaces-marble-waterfall-island`: Calacatta marble mitered waterfall kitchen island slab w/ corbels
 */

import { pbrLook } from '../schema.js';

export const surfacesDrywallFinishStackRecipe = Object.freeze({
  id: 'surfaces-drywall-finish-stack',
  trade: 'surfaces',
  category: 'Drywall & Interior Finishes',
  codeRef: 'GA-214 Level 4 / ASTM C840',
  mode: 'rebuild',
  defaultChordMm: 0.5,
  budgets: { maxKb: 60, maxTris: 1400 },
  parameterSchema: {
    panel_w: { type: 'number', min: 450, max: 1200, unit: 'mm' },
    panel_h: { type: 'number', min: 450, max: 1200, unit: 'mm' },
    stud_d: { type: 'number', min: 64, max: 140, unit: 'mm' },
  },
  validate(p) {
    if (p.panel_w < 450) return 'panel_w must be at least 450 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    // stud_d + 13 mm drywall + 4 mm feathered joint mud + corner bead
    return [p.panel_w, p.panel_h, p.stud_d + 17];
  },
  buildCommands(p) {
    const dryT = 13;
    const mudT = 4;
    const totalD = p.stud_d + dryT + mudT;
    const yBack = totalD / 2;
    const yStudC = yBack - p.stud_d / 2;
    const yDryC = yBack - p.stud_d - dryT / 2;
    const yDryFront = yBack - p.stud_d - dryT;
    const studW = 38;

    const studLook = pbrLook('Interior2x4Stud', '#C8A06C', { metallic: 0.0, roughness: 0.80 });
    const regDrywall = pbrLook('RegularDrywallHalf', '#ECEAE4', { metallic: 0.0, roughness: 0.88 });
    const greenBoard = pbrLook('MoldResistantGreenboard', '#8AB89D', { metallic: 0.0, roughness: 0.86 });
    const jointMud = pbrLook('JointCompoundL4', '#F8F7F2', { metallic: 0.0, roughness: 0.78 });
    const cornerBead = pbrLook('GalvCornerBead', '#B2BCC6', { metallic: 0.88, roughness: 0.28 });

    const halfW = p.panel_w / 2;
    return [
      // Three 2x4 vertical framing studs (left, center seam backing, right)
      {
        command: 'solid.box',
        params: {
          length: studW,
          width: p.stud_d,
          height: p.panel_h,
          center: [-(halfW - studW / 2), yStudC, p.panel_h / 2],
          name: 'StudLeft',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: studW,
          width: p.stud_d,
          height: p.panel_h,
          center: [0, yStudC, p.panel_h / 2],
          operation: 'new_body',
          name: 'StudCenter',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: studW,
          width: p.stud_d,
          height: p.panel_h,
          center: [halfW - studW / 2, yStudC, p.panel_h / 2],
          operation: 'new_body',
          name: 'StudRight',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1', 'Body2', 'Body3'], ...studLook } },
      // Left panel: standard 1/2" regular gypsum board
      {
        command: 'solid.box',
        params: {
          length: halfW - 2,
          width: dryT,
          height: p.panel_h,
          center: [-halfW / 2 - 0.5, yDryC, p.panel_h / 2],
          operation: 'new_body',
          name: 'RegularDrywallPanel',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body4'], ...regDrywall } },
      // Right panel: 1/2" mold-resistant wet-area greenboard
      {
        command: 'solid.box',
        params: {
          length: halfW - 2,
          width: dryT,
          height: p.panel_h,
          center: [halfW / 2 + 0.5, yDryC, p.panel_h / 2],
          operation: 'new_body',
          name: 'GreenboardPanel',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body5'], ...greenBoard } },
      // GA-214 Level 4 feathered joint compound band over vertical butt seam (lower 82% so upper seam gap shows)
      {
        command: 'solid.box',
        params: {
          length: 110,
          width: mudT,
          height: p.panel_h * 0.82,
          center: [0, yDryFront - mudT / 2, (p.panel_h * 0.82) / 2],
          operation: 'new_body',
          name: 'Level4JointCompound',
        },
      },
      // Spotting mud dots over vertical screw line on left & right studs
      ...[0.22, 0.50, 0.78].map((frac, idx) => ({
        command: 'solid.cylinder',
        params: {
          diameter: 28,
          height: mudT,
          base: [-(halfW - 28), yDryFront - mudT, p.panel_h * frac],
          axis: 'Y',
          operation: 'new_body',
          name: `ScrewSpot${idx + 1}`,
        },
      })),
      { command: 'appearance.assign', params: { bodies: ['Body6', 'Body7', 'Body8', 'Body9'], ...jointMud } },
      // Galvanized outside metal corner bead protecting right outer corner edge
      {
        command: 'solid.box',
        params: {
          length: 22,
          width: mudT,
          height: p.panel_h,
          center: [halfW - 11, yDryFront - mudT / 2, p.panel_h / 2],
          operation: 'new_body',
          name: 'CornerBeadFace',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body10'], ...cornerBead } },
    ];
  },
  variants: [
    {
      slug: 'drywall-ga214-l4-taped-seam-600',
      name: 'GA-214 Level 4 Taped Drywall & Greenboard Seam Cutaway (600×600 mm)',
      params: { panel_w: 600, panel_h: 600, stud_d: 89 },
    },
  ],
});

export const surfacesArchitecturalShingleRecipe = Object.freeze({
  id: 'surfaces-roof-architectural-shingle',
  trade: 'surfaces',
  category: 'Roofing & Metal Cladding',
  codeRef: 'IRC R905.2 / ASTM D3462 (30-Yr Laminated)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 65, maxTris: 1600 },
  parameterSchema: {
    panel_w: { type: 'number', min: 450, max: 1000, unit: 'mm' },
    panel_l: { type: 'number', min: 450, max: 1000, unit: 'mm' },
    deck_t: { type: 'number', min: 12, max: 22, unit: 'mm' },
    courses: { type: 'integer', min: 3, max: 5, unit: '' },
  },
  validate(p) {
    if (p.panel_l / p.courses < 100) return 'Shingle course exposure must be at least 100 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    // deck_t + underlayment(4) + stepped shingle courses(16)
    return [p.panel_w, p.deck_t + 20, p.panel_l];
  },
  buildCommands(p) {
    const underT = 4;
    const baseShingleT = 8;
    const lamTabT = 8;
    const deckLook = pbrLook('RoofDeckOsb', '#A88452', { metallic: 0.0, roughness: 0.88 });
    const underLook = pbrLook('SyntheticUnderlayment', '#1E232A', { metallic: 0.0, roughness: 0.84 });
    const dripLook = pbrLook('DripEdgeAlum', '#94A0AD', { metallic: 0.84, roughness: 0.32 });
    const shinglePalette = [
      pbrLook('ArchitecturalCharcoalA', '#3B4048', { metallic: 0.0, roughness: 0.94 }),
      pbrLook('ArchitecturalCharcoalB', '#2E333B', { metallic: 0.0, roughness: 0.96 }),
      pbrLook('ArchitecturalWeathered', '#4C525C', { metallic: 0.0, roughness: 0.92 }),
    ];

    const cmds = [
      // Plywood roof deck resting flat on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.panel_l,
          height: p.deck_t,
          center: [0, 0, p.deck_t / 2],
          name: 'PlywoodRoofDeck',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...deckLook } },
      // Black synthetic underlayment sheet
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.panel_l,
          height: underT,
          center: [0, 0, p.deck_t + underT / 2],
          operation: 'new_body',
          name: 'SyntheticUnderlayment',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...underLook } },
      // Front eave anodized drip-edge flashing (-Y -> +Z Three.js)
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: 24,
          height: 6,
          center: [0, -p.panel_l / 2 + 12, p.deck_t + underT + 3],
          operation: 'new_body',
          name: 'EaveDripEdge',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body3'], ...dripLook } },
    ];

    const zBase = p.deck_t + underT;
    const courseSpan = (p.panel_l - 24) / p.courses;
    const toneBuckets = [[], [], []];
    let bodyIdx = 4;

    const tabLayouts = [
      [0.28, 0.18, 0.30, 0.24],
      [0.18, 0.32, 0.22, 0.28],
    ];

    for (let r = 0; r < p.courses; r += 1) {
      const y0 = -p.panel_l / 2 + 24 + r * courseSpan;
      const yC = y0 + courseSpan / 2;
      // Continuous lower shingle mat course
      cmds.push({
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: courseSpan - 3,
          height: baseShingleT,
          center: [0, yC, zBase + baseShingleT / 2],
          operation: 'new_body',
          name: `ShingleMat${r + 1}`,
        },
      });
      toneBuckets[1].push(`Body${bodyIdx}`);
      bodyIdx += 1;

      // Raised dimensional laminated dragon-tooth overlay tabs creating rich architectural shadows
      const fracs = tabLayouts[r % 2];
      let cursorX = -p.panel_w / 2;
      for (let c = 0; c < fracs.length; c += 1) {
        const segW = p.panel_w * fracs[c];
        const cx = cursorX + segW / 2;
        cursorX += segW;
        if ((r + c) % 2 === 0) {
          cmds.push({
            command: 'solid.box',
            params: {
              length: segW - 6,
              width: courseSpan * 0.72,
              height: lamTabT,
              center: [cx, y0 + (courseSpan * 0.72) / 2, zBase + baseShingleT + lamTabT / 2],
              operation: 'new_body',
              name: `LaminatedTabR${r + 1}C${c + 1}`,
            },
          });
          toneBuckets[(r + c) % 3 === 0 ? 0 : 2].push(`Body${bodyIdx}`);
          bodyIdx += 1;
        }
      }
    }

    toneBuckets.forEach((bodies, tone) => {
      if (bodies.length > 0) {
        cmds.push({ command: 'appearance.assign', params: { bodies, ...shinglePalette[tone] } });
      }
    });
    return cmds;
  },
  variants: [
    {
      slug: 'roof-architectural-shingle-600',
      name: 'Dimensional Laminated Architectural Shingle Roof Panel (600×600 mm)',
      params: { panel_w: 600, panel_l: 600, deck_t: 16, courses: 4 },
    },
  ],
});

export const surfacesCedarShakeSidingRecipe = Object.freeze({
  id: 'surfaces-siding-cedar-shake',
  trade: 'surfaces',
  category: 'Exterior Siding & Cladding',
  codeRef: 'IRC R703.6 / CSSB Western Red Cedar',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 75, maxTris: 2000 },
  parameterSchema: {
    panel_w: { type: 'number', min: 450, max: 1000, unit: 'mm' },
    panel_h: { type: 'number', min: 450, max: 1000, unit: 'mm' },
    courses: { type: 'integer', min: 4, max: 6, unit: '' },
  },
  validate(p) {
    if (p.panel_h / p.courses < 80) return 'Cedar shake course exposure must be at least 80 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.panel_w, p.panel_h, 36]; // 12 mm sheathing + 24 mm max hand-split shake depth
  },
  buildCommands(p) {
    const backT = 12;
    const maxShakeT = 24;
    const totalD = backT + maxShakeT;
    const backY = totalD / 2 - backT / 2;
    const frontBaseY = totalD / 2 - backT;
    const flashH = 20;
    const fieldH = p.panel_h - flashH;
    const rowH = fieldH / p.courses;

    const wrbLook = pbrLook('CedarWrbBack', '#3E6B48', { metallic: 0.0, roughness: 0.78 });
    const metalLook = pbrLook('CopperStarterFlash', '#B57142', { metallic: 0.86, roughness: 0.30 });
    const cedarPalette = [
      pbrLook('RedCedarHeartA', '#A5653F', { metallic: 0.0, roughness: 0.78 }),
      pbrLook('RedCedarHeartB', '#8E5230', { metallic: 0.0, roughness: 0.82 }),
      pbrLook('RedCedarLight', '#B97B52', { metallic: 0.0, roughness: 0.76 }),
    ];

    const cmds = [
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: backT,
          height: p.panel_h,
          center: [0, backY, p.panel_h / 2],
          name: 'WrbSubstrate',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...wrbLook } },
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: maxShakeT,
          height: flashH,
          center: [0, frontBaseY - maxShakeT / 2, flashH / 2],
          operation: 'new_body',
          name: 'CopperStarterFlashing',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...metalLook } },
    ];

    const layouts = [
      [0.24, 0.18, 0.26, 0.16, 0.16],
      [0.16, 0.28, 0.18, 0.22, 0.16],
      [0.22, 0.20, 0.16, 0.24, 0.18],
    ];
    const depths = [24, 18, 22, 16, 20];
    const toneBuckets = [[], [], []];
    let bodyIdx = 3;

    for (let r = 0; r < p.courses; r += 1) {
      const fracs = layouts[r % layouts.length];
      const z0 = flashH + r * rowH;
      const z1 = z0 + rowH - 5; // bold 5 mm hand-split shadow line
      let cursorX = -p.panel_w / 2;

      for (let c = 0; c < fracs.length; c += 1) {
        const segW = p.panel_w * fracs[c];
        const sw = segW - 5; // crisp 5 mm keyway gap between individual shakes
        const xStart = cursorX + 2.5;
        cursorX += segW;

        const buttT = depths[(r * 3 + c * 2) % depths.length];
        const topT = Math.max(5, Math.round(buttT * 0.28));
        const skName = `ShakeR${r + 1}C${c + 1}`;
        cmds.push(
          {
            command: 'sketch.create',
            params: {
              plane: { origin: [xStart, 0, 0], x_dir: [0, 1, 0], y_dir: [0, 0, 1] },
              name: skName,
            },
          },
          {
            command: 'sketch.line',
            params: {
              points: [
                [frontBaseY, z0],
                [frontBaseY - buttT, z0],
                [frontBaseY - topT, z1],
                [frontBaseY, z1],
              ],
              closed: true,
            },
          },
          { command: 'sketch.finish', params: {} },
          {
            command: 'solid.extrude',
            params: {
              sketch: skName,
              distance: sw,
              operation: 'new_body',
              name: `CedarShakeR${r + 1}C${c + 1}`,
            },
          },
        );
        toneBuckets[(r * 5 + c * 2) % cedarPalette.length].push(`Body${bodyIdx}`);
        bodyIdx += 1;
      }
    }

    toneBuckets.forEach((bodies, tone) => {
      if (bodies.length > 0) {
        cmds.push({ command: 'appearance.assign', params: { bodies, ...cedarPalette[tone] } });
      }
    });
    return cmds;
  },
  variants: [
    {
      slug: 'siding-cedar-shingle-shake-600',
      name: 'Hand-Split Western Red Cedar Shake Siding Panel (600×600 mm)',
      params: { panel_w: 600, panel_h: 600, courses: 5 },
    },
  ],
});

export const surfacesMarbleWaterfallIslandRecipe = Object.freeze({
  id: 'surfaces-marble-waterfall-island',
  trade: 'surfaces',
  category: 'Countertops & Stone Slabs',
  codeRef: 'MIA+BSI 3 cm Mitered Waterfall Island',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 60, maxTris: 1600 },
  parameterSchema: {
    slab_w: { type: 'number', min: 700, max: 2400, unit: 'mm' },
    slab_d: { type: 'number', min: 550, max: 1100, unit: 'mm' },
    island_h: { type: 'number', min: 280, max: 920, unit: 'mm' },
    slab_t: { type: 'number', min: 24, max: 45, unit: 'mm' },
  },
  validate(p) {
    if (p.island_h < 200) return 'island_h must be at least 200 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.slab_w, p.island_h, p.slab_d];
  },
  buildCommands(p) {
    const t = p.slab_t;
    const cabH = p.island_h - t;
    const overhangFront = 180;
    const cabD = p.slab_d - overhangFront;
    const cabW = p.slab_w - t - 24;

    const marbleLook = pbrLook('CalacattaHonedMarble', '#F3F1EC', { metallic: 0.02, roughness: 0.22 });
    const veinLook = pbrLook('CalacattaGrayVein', '#C4C8CE', { metallic: 0.02, roughness: 0.24 });
    const walnutLook = pbrLook('WalnutIslandCabinet', '#5B402B', { metallic: 0.0, roughness: 0.62 });
    const corbelLook = pbrLook('SteelOverhangCorbel', '#2B313B', { metallic: 0.84, roughness: 0.36 });

    // Waterfall stone top + mitered right leg extruded cleanly from an L-shaped side profile!
    return [
      // Recessed warm walnut island base cabinet resting on z = 0 (leaves front seating overhang)
      {
        command: 'solid.box',
        params: {
          length: cabW,
          width: cabD,
          height: cabH,
          center: [-(t / 2 + 12), overhangFront / 2, cabH / 2],
          name: 'WalnutCabinetBase',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...walnutLook } },
      // Continuous mitered Calacatta marble L-profile (top slab + full right waterfall leg to z = 0)
      {
        command: 'sketch.create',
        params: {
          plane: { origin: [0, p.slab_d / 2, 0], x_dir: [1, 0, 0], y_dir: [0, 0, 1] },
          name: 'WaterfallProfile',
        },
      },
      {
        command: 'sketch.line',
        params: {
          points: [
            [-p.slab_w / 2, cabH],
            [p.slab_w / 2 - t, cabH],
            [p.slab_w / 2 - t, 0],
            [p.slab_w / 2, 0],
            [p.slab_w / 2, p.island_h],
            [-p.slab_w / 2, p.island_h],
          ],
          closed: true,
        },
      },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: {
          sketch: 'WaterfallProfile',
          distance: p.slab_d,
          operation: 'new_body',
          name: 'CalacattaWaterfallSlab',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...marbleLook } },
      // Subtle book-matched gray vein accent inlay band across top & waterfall edge
      {
        command: 'solid.box',
        params: {
          length: p.slab_w - 60,
          width: 44,
          height: 2,
          center: [-10, -40, p.island_h - 1],
          operation: 'new_body',
          name: 'MarbleVeinBand',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body3'], ...veinLook } },
      // Dual hidden heavy-duty steel seating overhang corbel brackets under front overhang
      {
        command: 'solid.box',
        params: {
          length: 14,
          width: overhangFront - 28,
          height: 12,
          center: [-p.slab_w * 0.28, -p.slab_d / 2 + overhangFront / 2 + 6, cabH - 6],
          operation: 'new_body',
          name: 'SteelCorbelL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 14,
          width: overhangFront - 28,
          height: 12,
          center: [p.slab_w * 0.14, -p.slab_d / 2 + overhangFront / 2 + 6, cabH - 6],
          operation: 'new_body',
          name: 'SteelCorbelR',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body4', 'Body5'], ...corbelLook } },
    ];
  },
  variants: [
    {
      slug: 'slab-calacatta-waterfall-island-900',
      name: 'Calacatta Marble 3 cm Mitered Waterfall Island (900×650 mm)',
      params: { slab_w: 900, slab_d: 650, island_h: 420, slab_t: 32 },
    },
  ],
});

export const SURFACES_EXTRA_RECIPES = Object.freeze([
  surfacesDrywallFinishStackRecipe,
  surfacesArchitecturalShingleRecipe,
  surfacesCedarShakeSidingRecipe,
  surfacesMarbleWaterfallIslandRecipe,
]);
