/**
 * @module recipes/lighting-extra
 * @description 5 Real-World Manufacturer Architectural Lighting Fixture parametric B-rep families:
 *   1. `lighting-chandelier-linear`  — 5/6/8-Light Linear & Branched Dining / Foyer Chandelier w/ Opal Shades
 *   2. `lighting-flush-mount`        — 12"–18" Architectural Flush / Semi-Flush Drum Ceiling Mount
 *   3. `lighting-wall-sconce`        — 1-Light Hardwired Architectural Opal Globe Indoor Wall Sconce
 *   4. `lighting-track-bar`          — 36"–60" 4-Head / 6-Head Directional LED Track Lighting Kit
 *   5. `lighting-under-cabinet-bar`  — 12"–36" Slim Linkable LED Under-Cabinet Task Light Bar
 *
 * Coordinate convention: SolidCraft +Z = Three.js +Y (up, bottom rests on z = 0);
 * SolidCraft -Y = Three.js +Z (front face toward studio camera); strictly symmetric in X and Y.
 */

import { pbrLook } from '../schema.js';

const MATTE_BLACK = pbrLook('FixtureMatteBlack', '#22252B', { metallic: 0.58, roughness: 0.42 });
const BRASS = pbrLook('FixtureBrushedBrass', '#CFA34A', { metallic: 0.90, roughness: 0.24 });
const NICKEL = pbrLook('FixtureBrushedNickel', '#C2C8CE', { metallic: 0.88, roughness: 0.28 });
const TRIM_WHITE = pbrLook('FixtureWhiteTrim', '#F2F3F5', { metallic: 0.0, roughness: 0.34 });
const OPAL_GLASS = pbrLook('OpalGlobeGlass', '#FFF7E4', { metallic: 0.04, roughness: 0.22 });

export const lightingChandelierLinearRecipe = Object.freeze({
  id: 'lighting-chandelier-linear',
  trade: 'lighting',
  category: 'Chandeliers',
  codeRef: 'UL 1598 / NEC 410 (Multi-Light Linear / Island Chandelier)',
  mode: 'rebuild',
  defaultChordMm: 1.6,
  budgets: { maxKb: 140, maxTris: 4000 },
  parameterSchema: {
    fix_w: { type: 'number', min: 600, max: 1350, unit: 'mm' },
    fix_h: { type: 'number', min: 450, max: 950, unit: 'mm' },
    fix_d: { type: 'number', min: 180, max: 760, unit: 'mm' },
    light_count: { type: 'integer', min: 4, max: 8, unit: 'none' },
  },
  validate(p) {
    if (!Number.isInteger(p.light_count) || p.light_count < 4 || p.light_count > 8) {
      return 'light_count must be an integer 4..8';
    }
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.fix_w, p.fix_h, p.fix_d];
  },
  buildCommands(p) {
    const canopyH = 26;
    const canopyW = Math.min(360, p.fix_w * 0.36);
    const barZ = 140;
    const rodH = p.fix_h - canopyH - barZ;
    const count = Math.round(p.light_count || 6);
    const shadeD = Math.min(130, Math.max(88, Math.round(p.fix_d * 0.42)));

    const cmds = [
      // Ceiling canopy plate at top (z = fix_h)
      {
        command: 'solid.box',
        params: {
          length: canopyW,
          width: 110,
          height: canopyH,
          center: [0, 0, p.fix_h - canopyH / 2],
          name: 'CeilingCanopy',
        },
      },
      // Twin vertical suspension downrods
      {
        command: 'solid.cylinder',
        params: {
          diameter: 14,
          height: rodH,
          base: [-canopyW * 0.34, 0, barZ],
          axis: 'Z',
          operation: 'new_body',
          name: 'DownrodL',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 14,
          height: rodH,
          base: [canopyW * 0.34, 0, barZ],
          axis: 'Z',
          operation: 'new_body',
          name: 'DownrodR',
        },
      },
      // Horizontal architectural spine bar
      {
        command: 'solid.box',
        params: {
          length: p.fix_w - shadeD,
          width: 24,
          height: 24,
          center: [0, 0, barZ],
          operation: 'new_body',
          name: 'MainSpineBar',
        },
      },
    ];

    const metalBodies = ['Body1', 'Body2', 'Body3', 'Body4'];
    const brassBodies = [];
    const glassBodies = [];
    let idx = 5;

    const spanX = p.fix_w - shadeD;
    const armYOff = Math.max(0, (p.fix_d - shadeD) / 2);
    const isStaggered = armYOff > 0;

    for (let i = 0; i < count; i++) {
      const sx = count === 1 ? 0 : -spanX / 2 + (i * spanX) / (count - 1);
      const sy = isStaggered ? (i % 2 === 0 ? -armYOff : armYOff) : 0;
      // Brass socket stem
      cmds.push(
        {
          command: 'solid.cylinder',
          params: {
            diameter: 24,
            height: 52,
            base: [sx, sy, barZ - 34],
            axis: 'Z',
            operation: 'new_body',
            name: `Socket_${idx}`,
          },
        },
        // Frosted opal cylindrical shade resting cleanly at z >= 0
        {
          command: 'solid.cylinder',
          params: {
            diameter: shadeD,
            height: 118,
            base: [sx, sy, 0],
            axis: 'Z',
            operation: 'new_body',
            name: `Shade_${idx + 1}`,
          },
        },
      );
      brassBodies.push(`Body${idx}`);
      glassBodies.push(`Body${idx + 1}`);
      idx += 2;
      if (isStaggered && Math.abs(sy) > 4) {
        cmds.push({
          command: 'solid.box',
          params: {
            length: 14,
            width: Math.abs(sy),
            height: 14,
            center: [sx, sy / 2, barZ],
            operation: 'new_body',
            name: `BranchArm_${idx}`,
          },
        });
        metalBodies.push(`Body${idx}`);
        idx += 1;
      }
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: metalBodies, ...MATTE_BLACK } },
      { command: 'appearance.assign', params: { bodies: brassBodies, ...BRASS } },
      { command: 'appearance.assign', params: { bodies: glassBodies, ...OPAL_GLASS } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'lighting-chandelier-6lt-914',
      name: '36″ 6-Light Matte Black & Brass Linear Dining Chandelier',
      params: { fix_w: 914, fix_h: 660, fix_d: 380, light_count: 6 },
    },
  ],
});

export const lightingFlushMountRecipe = Object.freeze({
  id: 'lighting-flush-mount',
  trade: 'lighting',
  category: 'Flush Mount Ceiling Lights',
  codeRef: 'UL 1598 / NEC 410 (Close-to-Ceiling Drum / Schoolhouse Flush Mount)',
  mode: 'rebuild',
  defaultChordMm: 1.0,
  budgets: { maxKb: 55, maxTris: 1500 },
  parameterSchema: {
    drum_d: { type: 'number', min: 250, max: 520, unit: 'mm' },
    drum_h: { type: 'number', min: 85, max: 260, unit: 'mm' },
  },
  validate(p) {
    if (p.drum_d < 250) return 'drum_d must be >= 250 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.drum_d, p.drum_h, p.drum_d];
  },
  buildCommands(p) {
    const panH = 24;
    const shadeH = p.drum_h - panH - 16;
    return [
      // Bottom diffuser lens seated above finial at z = 8
      {
        command: 'solid.cylinder',
        params: {
          diameter: p.drum_d * 0.94,
          height: 10,
          base: [0, 0, 8],
          axis: 'Z',
          name: 'BottomDiffuser',
        },
      },
      // Drum linen / opal glass cylinder
      {
        command: 'solid.cylinder',
        params: {
          diameter: p.drum_d,
          height: shadeH,
          base: [0, 0, 16],
          axis: 'Z',
          operation: 'new_body',
          name: 'DrumShade',
        },
      },
      // Upper brushed metal trim collar
      {
        command: 'solid.cylinder',
        params: {
          diameter: p.drum_d * 0.72,
          height: panH,
          base: [0, 0, p.drum_h - panH],
          axis: 'Z',
          operation: 'new_body',
          name: 'CeilingPan',
        },
      },
      // Center finial accent resting cleanly at z = 0
      {
        command: 'solid.cylinder',
        params: {
          diameter: 28,
          height: 8,
          base: [0, 0, 0],
          axis: 'Z',
          operation: 'new_body',
          name: 'CenterFinial',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1', 'Body2'], ...OPAL_GLASS } },
      { command: 'appearance.assign', params: { bodies: ['Body3', 'Body4'], ...NICKEL } },
    ];
  },
  variants: [
    {
      slug: 'lighting-flush-drum-356',
      name: '14″ Brushed Nickel & Linen Drum LED Flush Mount',
      params: { drum_d: 356, drum_h: 140 },
    },
  ],
});

export const lightingWallSconceRecipe = Object.freeze({
  id: 'lighting-wall-sconce',
  trade: 'lighting',
  category: 'Wall Sconces',
  codeRef: 'UL 1598 / NEC 410 (Hardwired Architectural Indoor Wall Sconce)',
  mode: 'rebuild',
  defaultChordMm: 0.9,
  budgets: { maxKb: 55, maxTris: 1500 },
  parameterSchema: {
    sconce_w: { type: 'number', min: 120, max: 260, unit: 'mm' },
    sconce_h: { type: 'number', min: 240, max: 520, unit: 'mm' },
    sconce_d: { type: 'number', min: 110, max: 240, unit: 'mm' },
  },
  validate(p) {
    if (p.sconce_h < 240) return 'sconce_h must be >= 240 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.sconce_w, p.sconce_h, p.sconce_d];
  },
  buildCommands(p) {
    const bpD = 22;
    const yBack = p.sconce_d / 2;
    const shadeD = Math.min(p.sconce_w, p.sconce_d - bpD - 14);
    const shadeY = -p.sconce_d / 2 + shadeD / 2;
    const shadeH = Math.round(p.sconce_h * 0.48);

    return [
      // Wall mounting backplate flush against +Y
      {
        command: 'solid.box',
        params: {
          length: p.sconce_w,
          width: bpD,
          height: Math.min(170, p.sconce_h * 0.45),
          center: [0, yBack - bpD / 2, p.sconce_h * 0.42],
          name: 'WallBackplate',
        },
      },
      // Horizontal arm extending toward -Y
      {
        command: 'solid.box',
        params: {
          length: 18,
          width: p.sconce_d - bpD - shadeD / 2,
          height: 18,
          center: [0, (yBack - bpD + shadeY) / 2, p.sconce_h * 0.42],
          operation: 'new_body',
          name: 'SconceArm',
        },
      },
      // Vertical stem rod
      {
        command: 'solid.cylinder',
        params: {
          diameter: 14,
          height: p.sconce_h - shadeH + 24,
          base: [0, shadeY, 0],
          axis: 'Z',
          operation: 'new_body',
          name: 'VerticalStem',
        },
      },
      // Opal glass shade / cylinder at top
      {
        command: 'solid.cylinder',
        params: {
          diameter: shadeD,
          height: shadeH,
          base: [0, shadeY, p.sconce_h - shadeH],
          axis: 'Z',
          operation: 'new_body',
          name: 'OpalGlassShade',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1', 'Body2', 'Body3'], ...BRASS } },
      { command: 'appearance.assign', params: { bodies: ['Body4'], ...OPAL_GLASS } },
    ];
  },
  variants: [
    {
      slug: 'lighting-wall-sconce-152',
      name: '6″ × 14″ Brushed Brass & Opal Glass Hardwired Wall Sconce',
      params: { sconce_w: 152, sconce_h: 356, sconce_d: 178 },
    },
  ],
});

export const lightingTrackBarRecipe = Object.freeze({
  id: 'lighting-track-bar',
  trade: 'lighting',
  category: 'Track Lighting',
  codeRef: 'UL 1574 / NEC 410.151 (Directional Multi-Head LED Track Lighting Kit)',
  mode: 'rebuild',
  defaultChordMm: 1.4,
  budgets: { maxKb: 95, maxTris: 2400 },
  parameterSchema: {
    bar_w: { type: 'number', min: 760, max: 1600, unit: 'mm' },
    bar_h: { type: 'number', min: 130, max: 220, unit: 'mm' },
    bar_d: { type: 'number', min: 110, max: 200, unit: 'mm' },
    head_count: { type: 'integer', min: 3, max: 6, unit: 'none' },
  },
  validate(p) {
    if (!Number.isInteger(p.head_count) || p.head_count < 3 || p.head_count > 6) {
      return 'head_count must be an integer 3..6';
    }
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.bar_w, p.bar_h, p.bar_d];
  },
  buildCommands(p) {
    const railH = 26;
    const headCount = Math.round(p.head_count || 4);
    const cmds = [
      // Ceiling J-box canopy
      {
        command: 'solid.cylinder',
        params: {
          diameter: 120,
          height: 24,
          base: [0, 0, p.bar_h - 24],
          axis: 'Z',
          name: 'TrackCanopy',
        },
      },
      // Linear extruded aluminum track bar
      {
        command: 'solid.box',
        params: {
          length: p.bar_w,
          width: 38,
          height: railH,
          center: [0, 0, p.bar_h - 24 - railH / 2],
          operation: 'new_body',
          name: 'TrackRail',
        },
      },
    ];

    const metalBodies = ['Body1', 'Body2'];
    const lensBodies = [];
    let idx = 3;
    const span = p.bar_w - 140;

    const headYOffset = Math.max(14, (p.bar_d - 68) / 2);
    for (let i = 0; i < headCount; i++) {
      const hx = -span / 2 + (i * span) / Math.max(1, headCount - 1);
      const yOff = i % 2 === 0 ? -headYOffset : headYOffset;
      cmds.push(
        {
          command: 'solid.cylinder',
          params: {
            diameter: 18,
            height: 44,
            base: [hx, 0, p.bar_h - 24 - railH - 44],
            axis: 'Z',
            operation: 'new_body',
            name: `HeadStem_${idx}`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: 16,
            width: Math.abs(yOff) + 16,
            height: 14,
            center: [hx, yOff / 2, p.bar_h - 24 - railH - 40],
            operation: 'new_body',
            name: `SwivelYoke_${idx + 1}`,
          },
        },
        {
          command: 'solid.cylinder',
          params: {
            diameter: 68,
            height: Math.max(70, p.bar_h - 90),
            base: [hx, yOff, 10],
            axis: 'Z',
            operation: 'new_body',
            name: `SpotHead_${idx + 2}`,
          },
        },
        {
          command: 'solid.cylinder',
          params: {
            diameter: 56,
            height: 12,
            base: [hx, yOff, 0],
            axis: 'Z',
            operation: 'new_body',
            name: `SpotLens_${idx + 3}`,
          },
        },
      );
      metalBodies.push(`Body${idx}`, `Body${idx + 1}`, `Body${idx + 2}`);
      lensBodies.push(`Body${idx + 3}`);
      idx += 4;
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: metalBodies, ...MATTE_BLACK } },
      { command: 'appearance.assign', params: { bodies: lensBodies, ...OPAL_GLASS } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'lighting-track-4hd-1219',
      name: '48″ 4-Head Matte Black Integrated LED Track Lighting Kit',
      params: { bar_w: 1219, bar_h: 165, bar_d: 140, head_count: 4 },
    },
  ],
});

export const lightingUnderCabinetBarRecipe = Object.freeze({
  id: 'lighting-under-cabinet-bar',
  trade: 'lighting',
  category: 'Under-Cabinet Lighting',
  codeRef: 'UL 1598 / NEC 410 (Hardwired / Linkable LED Under-Cabinet Task Bar)',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 45, maxTris: 900 },
  parameterSchema: {
    bar_w: { type: 'number', min: 280, max: 960, unit: 'mm' },
    bar_h: { type: 'number', min: 22, max: 40, unit: 'mm' },
    bar_d: { type: 'number', min: 65, max: 110, unit: 'mm' },
  },
  validate(p) {
    if (p.bar_w < 280) return 'bar_w must be >= 280 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.bar_w, p.bar_h, p.bar_d];
  },
  buildCommands(p) {
    return [
      // Frosted LED task diffuser lens along underside (z = 0)
      {
        command: 'solid.box',
        params: {
          length: p.bar_w - 28,
          width: p.bar_d * 0.56,
          height: 8,
          center: [0, -p.bar_d * 0.12, 4],
          name: 'FrostedLedLens',
        },
      },
      // Extruded white aluminum housing with rear wiring compartment (recessed 2mm behind rocker front)
      {
        command: 'solid.box',
        params: {
          length: p.bar_w,
          width: p.bar_d - 2,
          height: p.bar_h - 6,
          center: [0, 1, 6 + (p.bar_h - 6) / 2],
          operation: 'new_body',
          name: 'AluminumHousing',
        },
      },
      // Front edge rocker / CCT switch protruding 2mm forward of housing (exact bar_d depth, zero coplanar face)
      {
        command: 'solid.box',
        params: {
          length: 34,
          width: 6,
          height: 12,
          center: [-p.bar_w * 0.36, -p.bar_d / 2 + 3, p.bar_h * 0.5],
          operation: 'new_body',
          name: 'CctRockerSwitch',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...OPAL_GLASS } },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...TRIM_WHITE } },
      { command: 'appearance.assign', params: { bodies: ['Body3'], ...MATTE_BLACK } },
    ];
  },
  variants: [
    {
      slug: 'lighting-undercab-610',
      name: '24″ Hardwired / Linkable 5CCT LED Under-Cabinet Light Bar',
      params: { bar_w: 610, bar_h: 28, bar_d: 89 },
    },
  ],
});

export const LIGHTING_EXTRA_RECIPES = Object.freeze([
  lightingChandelierLinearRecipe,
  lightingFlushMountRecipe,
  lightingWallSconceRecipe,
  lightingTrackBarRecipe,
  lightingUnderCabinetBarRecipe,
]);
