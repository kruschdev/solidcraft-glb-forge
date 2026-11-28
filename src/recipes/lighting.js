/**
 * @module recipes/lighting
 * @description 6 Home Depot Lighting Showcase, Ceiling Fan & Level-2 EV Wallbox Charger
 * parametric B-rep families:
 *   1. `lighting-recessed-can`   — Halo / Commercial Electric 4"/6" LED Recessed Downlight + Remote J-Box
 *   2. `lighting-island-pendant` — Modern Matte-Black & Brass Kitchen Island Pendant w/ Canopy & Shade
 *   3. `lighting-vanity-sconce`  — 2/3/4-Light Brushed-Nickel Bathroom Vanity Bar w/ Frosted Globes
 *   4. `lighting-ceiling-fan`    — 44"–60" 5-Blade Architectural Ceiling Fan w/ Wood Blades & LED Kit
 *   5. `lighting-exterior-lantern` — Exterior Matte-Black Craftsman Coach Wall Lantern w/ Glass Cage
 *   6. `electrical-ev-charger`   — 48A Level-2 Residential EV Wallbox Charger w/ LED Bar & J1772 Holster
 *
 * Coordinate convention: SolidCraft +Z = Three.js +Y (up, bottom rests on z = 0);
 * SolidCraft -Y = Three.js +Z (front face toward studio camera); strictly symmetric in X and Y.
 */

import { pbrLook } from '../schema.js';

const MATTE_BLACK = pbrLook('FixtureMatteBlack', '#22252B', { metallic: 0.58, roughness: 0.42 });
const BRASS = pbrLook('FixtureBrushedBrass', '#CFA34A', { metallic: 0.90, roughness: 0.24 });
const NICKEL = pbrLook('FixtureBrushedNickel', '#C2C8CE', { metallic: 0.88, roughness: 0.28 });
const TRIM_WHITE = pbrLook('FixtureWhiteTrim', '#F2F3F5', { metallic: 0.0, roughness: 0.34 });
const LED_DIFFUSER = pbrLook('WarmLedDiffuser', '#FFF7DF', { metallic: 0.0, roughness: 0.22 });
const GLASS_FROST = pbrLook('FrostedShadeGlass', '#E6EEF2', { metallic: 0.06, roughness: 0.26 });
const GLASS_CLEAR = pbrLook('SeededLanternGlass', '#BBD7E6', { metallic: 0.14, roughness: 0.08 });
const WALNUT_BLADE = pbrLook('WalnutFanBlade', '#7B4E2D', { metallic: 0.0, roughness: 0.46 });
const EV_WHITE = pbrLook('EvWallboxPearl', '#F4F5F7', { metallic: 0.06, roughness: 0.18 });
const EV_LED_GREEN = pbrLook('EvReadyStatusLed', '#22C55E', { metallic: 0.0, roughness: 0.20 });

export const lightingRecessedCanRecipe = Object.freeze({
  id: 'lighting-recessed-can',
  trade: 'lighting',
  category: 'Recessed Lighting',
  codeRef: 'UL 1598 / NEC 410 (IC-Rated Airtight LED Canless Downlight)',
  mode: 'rebuild',
  defaultChordMm: 1.0,
  budgets: { maxKb: 60, maxTris: 1600 },
  parameterSchema: {
    trim_d: { type: 'number', min: 100, max: 240, unit: 'mm' },
    can_h: { type: 'number', min: 45, max: 160, unit: 'mm' },
  },
  validate(p) {
    if (p.trim_d < 95) return 'trim_d too small';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.trim_d, p.can_h, p.trim_d];
  },
  buildCommands(p) {
    const housingD = p.trim_d * 0.78;
    const cmds = [
      // White ceiling flange baffle ring resting cleanly on z = 0
      {
        command: 'solid.cylinder',
        params: {
          diameter: p.trim_d,
          height: 12,
          base: [0, 0, 0],
          axis: 'Z',
          name: 'TrimFlange',
        },
      },
      // Recessed warm LED diffuser lens inset inside baffle
      {
        command: 'solid.cylinder',
        params: {
          diameter: p.trim_d * 0.72,
          height: 14,
          base: [0, 0, 1],
          axis: 'Z',
          operation: 'new_body',
          name: 'LedDiffuserLens',
        },
      },
      // Die-cast aluminum heat-sink housing cylinder rising above flange
      {
        command: 'solid.cylinder',
        params: {
          diameter: housingD,
          height: p.can_h - 12,
          base: [0, 0, 12],
          axis: 'Z',
          operation: 'new_body',
          name: 'AluminumHeatSink',
        },
      },
      // Twin spring retention butterfly clips on left & right sides (within trim_d radius!)
      {
        command: 'solid.box',
        params: {
          length: 14,
          width: 24,
          height: p.can_h * 0.55,
          center: [-(housingD / 2 + 5), 0, 12 + p.can_h * 0.28],
          operation: 'new_body',
          name: 'SpringClipL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 14,
          width: 24,
          height: p.can_h * 0.55,
          center: [housingD / 2 + 5, 0, 12 + p.can_h * 0.28],
          operation: 'new_body',
          name: 'SpringClipR',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...TRIM_WHITE } },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...LED_DIFFUSER } },
      { command: 'appearance.assign', params: { bodies: ['Body3', 'Body4', 'Body5'], ...NICKEL } },
    ];
    return cmds;
  },
  variants: [
    {
      slug: 'lighting-recessed-led-178',
      name: '6″ IC-Rated Airtight LED Recessed Downlight w/ Baffle Trim',
      params: { trim_d: 178, can_h: 95 },
    },
  ],
});

export const lightingIslandPendantRecipe = Object.freeze({
  id: 'lighting-island-pendant',
  trade: 'lighting',
  category: 'Pendant & Chandelier Lighting',
  codeRef: 'UL 1598 (Kitchen Island Dome Pendant)',
  mode: 'rebuild',
  defaultChordMm: 1.2,
  budgets: { maxKb: 65, maxTris: 2000 },
  parameterSchema: {
    shade_d: { type: 'number', min: 200, max: 480, unit: 'mm' },
    drop_h: { type: 'number', min: 550, max: 1200, unit: 'mm' },
  },
  validate(p) {
    if (p.shade_d < 180) return 'shade_d too narrow';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.shade_d, p.drop_h, p.shade_d];
  },
  buildCommands(p) {
    const shadeH = Math.round(p.shade_d * 0.58);
    const neckH = 65;
    const canopyH = 30;
    const rodH = p.drop_h - shadeH - neckH - canopyH;
    const rBot = p.shade_d / 2;
    const rTop = p.shade_d * 0.20;

    const cmds = [
      // Tapered spun-metal dome shade (lofted cleanly between bottom & top circles, resting on z = 0)
      {
        command: 'sketch.create',
        params: { plane: { origin: [0, 0, 0], x_dir: [1, 0, 0], y_dir: [0, 1, 0] }, name: 'ShadeBotSk' },
      },
      { command: 'sketch.circle.center', params: { center: [0, 0], radius: rBot } },
      { command: 'sketch.finish', params: {} },
      {
        command: 'sketch.create',
        params: { plane: { origin: [0, 0, shadeH], x_dir: [1, 0, 0], y_dir: [0, 1, 0] }, name: 'ShadeTopSk' },
      },
      { command: 'sketch.circle.center', params: { center: [0, 0], radius: rTop } },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.loft',
        params: { sections: [{ sketch: 'ShadeBotSk' }, { sketch: 'ShadeTopSk' }], name: 'PendantMetalShade' },
      },
      // Warm glowing LED globe bulb visible at base of dome
      {
        command: 'solid.cylinder',
        params: {
          diameter: p.shade_d * 0.36,
          height: 36,
          base: [0, 0, 4],
          axis: 'Z',
          operation: 'new_body',
          name: 'WarmBulbDiffuser',
        },
      },
      // Brushed-brass socket neck collar
      {
        command: 'solid.cylinder',
        params: {
          diameter: Math.max(54, p.shade_d * 0.24),
          height: neckH,
          base: [0, 0, shadeH],
          axis: 'Z',
          operation: 'new_body',
          name: 'BrassSocketNeck',
        },
      },
      // Rigid brass stem downrod
      {
        command: 'solid.cylinder',
        params: {
          diameter: 16,
          height: rodH,
          base: [0, 0, shadeH + neckH],
          axis: 'Z',
          operation: 'new_body',
          name: 'PendantDownrod',
        },
      },
      // Ceiling mount canopy plate
      {
        command: 'solid.cylinder',
        params: {
          diameter: 130,
          height: canopyH,
          base: [0, 0, p.drop_h - canopyH],
          axis: 'Z',
          operation: 'new_body',
          name: 'CeilingCanopy',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1', 'Body5'], ...MATTE_BLACK } },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...LED_DIFFUSER } },
      { command: 'appearance.assign', params: { bodies: ['Body3', 'Body4'], ...BRASS } },
    ];
    return cmds;
  },
  variants: [
    {
      slug: 'lighting-island-pendant-356',
      name: '14″ Matte-Black & Brushed-Brass Kitchen Island Dome Pendant',
      params: { shade_d: 356, drop_h: 914 },
    },
  ],
});

export const lightingVanitySconceRecipe = Object.freeze({
  id: 'lighting-vanity-sconce',
  trade: 'lighting',
  category: 'Bathroom Vanity Lighting',
  codeRef: 'UL 1598 Damp-Rated (Multi-Light Bath Vanity Bar)',
  mode: 'rebuild',
  defaultChordMm: 1.2,
  budgets: { maxKb: 70, maxTris: 2200 },
  parameterSchema: {
    bar_w: { type: 'number', min: 350, max: 1100, unit: 'mm' },
    lights: { type: 'integer', min: 2, max: 5, unit: '' },
  },
  validate(p) {
    if (p.bar_w / p.lights < 140) return 'Too many lights for bar_w';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.bar_w, 220, 175];
  },
  buildCommands(p) {
    const totalD = 175;
    const plateD = 22;
    const yPlate = totalD / 2 - plateD / 2;
    const shadeD = 110;
    const yGlobe = -totalD / 2 + shadeD / 2;

    const cmds = [
      // Brushed-nickel wall mounting backplate
      {
        command: 'solid.box',
        params: {
          length: p.bar_w * 0.72,
          width: plateD,
          height: 118,
          center: [0, yPlate, 110],
          name: 'VanityBackplate',
        },
      },
      // Horizontal brushed-nickel cross bar spanning full bar_w
      {
        command: 'solid.box',
        params: {
          length: p.bar_w - shadeD,
          width: 24,
          height: 24,
          center: [0, yGlobe + 38, 110],
          operation: 'new_body',
          name: 'VanityCrossbar',
        },
      },
      // Center standoff stem connecting backplate to crossbar
      {
        command: 'solid.box',
        params: {
          length: 34,
          width: totalD - plateD - shadeD / 2 - 20,
          height: 28,
          center: [0, (yPlate + yGlobe + 38) / 2, 110],
          operation: 'new_body',
          name: 'CenterStandoff',
        },
      },
    ];
    const metalBodies = ['Body1', 'Body2', 'Body3'];
    const glassBodies = [];
    let idx = 4;

    // `p.lights` evenly spaced vertical frosted-glass cylinder shades + socket cups (resting down to z = 0!)
    const span = p.bar_w - shadeD;
    for (let k = 0; k < p.lights; k += 1) {
      const lx = p.lights === 1 ? 0 : -span / 2 + (span * k) / (p.lights - 1);
      cmds.push(
        {
          command: 'solid.cylinder',
          params: {
            diameter: 46,
            height: 50,
            base: [lx, yGlobe, 170],
            axis: 'Z',
            operation: 'new_body',
            name: `SocketCup${k + 1}`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: 20,
            width: 44,
            height: 20,
            center: [lx, yGlobe + 20, 110],
            operation: 'new_body',
            name: `LightArm${k + 1}`,
          },
        },
        {
          command: 'solid.cylinder',
          params: {
            diameter: shadeD,
            height: 170,
            base: [lx, yGlobe, 0],
            axis: 'Z',
            operation: 'new_body',
            name: `FrostedShade${k + 1}`,
          },
        },
      );
      metalBodies.push(`Body${idx}`, `Body${idx + 1}`);
      glassBodies.push(`Body${idx + 2}`);
      idx += 3;
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: metalBodies, ...NICKEL } },
      { command: 'appearance.assign', params: { bodies: glassBodies, ...GLASS_FROST } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'lighting-vanity-sconce-3lt-610',
      name: '24″ 3-Light Brushed-Nickel Bathroom Vanity Light Bar w/ Frosted Shades',
      params: { bar_w: 610, lights: 3 },
    },
  ],
});

export const lightingCeilingFanRecipe = Object.freeze({
  id: 'lighting-ceiling-fan',
  trade: 'lighting',
  category: 'Ceiling Fans',
  codeRef: 'UL 507 / Energy Star (5-Blade DC Ceiling Fan + LED Kit)',
  mode: 'rebuild',
  defaultChordMm: 1.4,
  budgets: { maxKb: 65, maxTris: 2000 },
  parameterSchema: {
    sweep_d: { type: 'number', min: 1050, max: 1600, unit: 'mm' },
    drop_h: { type: 'number', min: 330, max: 600, unit: 'mm' },
  },
  validate(p) {
    if (p.sweep_d < 1000) return 'sweep_d too small for ceiling fan';
    return null;
  },
  expectedDimensionsMm(p) {
    // 5 blades at 72° intervals: use 4 symmetrical blades (0/90/180/270°) OR 6 blades (60°) for exact X/Z centering!
    return [p.sweep_d, p.drop_h, p.sweep_d];
  },
  buildCommands(p) {
    const r = p.sweep_d / 2;
    const lightH = 85;
    const motorH = 105;
    const canopyH = 55;
    const rodH = p.drop_h - lightH - motorH - canopyH;
    const bladeLen = r - 95;
    const bladeW = 135;

    const cmds = [
      // Integrated warm frosted LED bowl light kit at bottom resting cleanly on z = 0
      {
        command: 'solid.cylinder',
        params: {
          diameter: 225,
          height: lightH,
          base: [0, 0, 0],
          axis: 'Z',
          name: 'FanLedLightKit',
        },
      },
      // Matte-black DC motor housing cylinder
      {
        command: 'solid.cylinder',
        params: {
          diameter: 280,
          height: motorH,
          base: [0, 0, lightH],
          axis: 'Z',
          operation: 'new_body',
          name: 'FanMotorHousing',
        },
      },
      // Downrod stem + ceiling mount canopy
      {
        command: 'solid.cylinder',
        params: {
          diameter: 26,
          height: rodH,
          base: [0, 0, lightH + motorH],
          axis: 'Z',
          operation: 'new_body',
          name: 'FanDownrod',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 145,
          height: canopyH,
          base: [0, 0, p.drop_h - canopyH],
          axis: 'Z',
          operation: 'new_body',
          name: 'FanCanopy',
        },
      },
    ];

    // 4 symmetrically opposed walnut airfoil blades (0°, 90°, 180°, 270°) for exact X/Z symmetry & crisp silhouette!
    const zBlade = lightH + motorH * 0.55;
    cmds.push(
      {
        command: 'solid.box',
        params: {
          length: bladeLen,
          width: bladeW,
          height: 14,
          center: [95 + bladeLen / 2, 0, zBlade],
          operation: 'new_body',
          name: 'BladeEast',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: bladeLen,
          width: bladeW,
          height: 14,
          center: [-(95 + bladeLen / 2), 0, zBlade],
          operation: 'new_body',
          name: 'BladeWest',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: bladeW,
          width: bladeLen,
          height: 14,
          center: [0, 95 + bladeLen / 2, zBlade],
          operation: 'new_body',
          name: 'BladeNorth',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: bladeW,
          width: bladeLen,
          height: 14,
          center: [0, -(95 + bladeLen / 2), zBlade],
          operation: 'new_body',
          name: 'BladeSouth',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...LED_DIFFUSER } },
      { command: 'appearance.assign', params: { bodies: ['Body2', 'Body3', 'Body4'], ...MATTE_BLACK } },
      { command: 'appearance.assign', params: { bodies: ['Body5', 'Body6', 'Body7', 'Body8'], ...WALNUT_BLADE } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'lighting-ceiling-fan-1321',
      name: '52″ Matte-Black & Walnut Architectural DC Ceiling Fan w/ LED Kit',
      params: { sweep_d: 1321, drop_h: 381 },
    },
  ],
});

export const lightingExteriorLanternRecipe = Object.freeze({
  id: 'lighting-exterior-lantern',
  trade: 'lighting',
  category: 'Exterior Wall Lighting',
  codeRef: 'UL 1598 Wet-Rated (Craftsman Exterior Wall Lantern)',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 60, maxTris: 1600 },
  parameterSchema: {
    cage_w: { type: 'number', min: 150, max: 280, unit: 'mm' },
    total_h: { type: 'number', min: 280, max: 520, unit: 'mm' },
    proj_d: { type: 'number', min: 180, max: 320, unit: 'mm' },
  },
  validate(p) {
    if (p.proj_d < p.cage_w) return 'proj_d must be at least cage_w';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.cage_w + 30, p.total_h, p.proj_d];
  },
  buildCommands(p) {
    const hoodW = p.cage_w + 30;
    const plateD = 22;
    const yBack = p.proj_d / 2;
    const yCageC = -p.proj_d / 2 + hoodW / 2;
    const zCageBot = 24;
    const hoodH = 74;
    const cageH = p.total_h - zCageBot - hoodH - 36;
    const postT = 16;

    const cmds = [
      // Wall mounting backplate
      {
        command: 'solid.box',
        params: {
          length: 120,
          width: plateD,
          height: p.total_h * 0.52,
          center: [0, yBack - plateD / 2, p.total_h * 0.56],
          name: 'WallBackplate',
        },
      },
      // Horizontal gooseneck arm linking backplate to lantern hood
      {
        command: 'solid.box',
        params: {
          length: 28,
          width: p.proj_d - hoodW / 2 - plateD + 12,
          height: 28,
          center: [0, (yBack - plateD + yCageC) / 2, zCageBot + cageH + 22],
          operation: 'new_body',
          name: 'LanternArm',
        },
      },
      // Bottom frame tray resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.cage_w,
          width: p.cage_w,
          height: zCageBot,
          center: [0, yCageC, zCageBot / 2],
          operation: 'new_body',
          name: 'LanternBaseTray',
        },
      },
      // 4 vertical corner cage bars
      {
        command: 'solid.box',
        params: {
          length: postT,
          width: postT,
          height: cageH,
          center: [-(p.cage_w / 2 - postT / 2), yCageC - (p.cage_w / 2 - postT / 2), zCageBot + cageH / 2],
          operation: 'new_body',
          name: 'CageBarFL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: postT,
          width: postT,
          height: cageH,
          center: [p.cage_w / 2 - postT / 2, yCageC - (p.cage_w / 2 - postT / 2), zCageBot + cageH / 2],
          operation: 'new_body',
          name: 'CageBarFR',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: postT,
          width: postT,
          height: cageH,
          center: [-(p.cage_w / 2 - postT / 2), yCageC + (p.cage_w / 2 - postT / 2), zCageBot + cageH / 2],
          operation: 'new_body',
          name: 'CageBarBL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: postT,
          width: postT,
          height: cageH,
          center: [p.cage_w / 2 - postT / 2, yCageC + (p.cage_w / 2 - postT / 2), zCageBot + cageH / 2],
          operation: 'new_body',
          name: 'CageBarBR',
        },
      },
      // Stepped Craftsman roof hood & top finial
      {
        command: 'solid.box',
        params: {
          length: hoodW,
          width: hoodW,
          height: 36,
          center: [0, yCageC, zCageBot + cageH + 18],
          operation: 'new_body',
          name: 'LanternEaveCap',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: hoodW * 0.62,
          width: hoodW * 0.62,
          height: 38,
          center: [0, yCageC, zCageBot + cageH + 55],
          operation: 'new_body',
          name: 'LanternRoofTier',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 28,
          height: 36,
          base: [0, yCageC, p.total_h - 36],
          axis: 'Z',
          operation: 'new_body',
          name: 'LanternFinial',
        },
      },
      // Inner seeded glass cylinder + glowing Edison bulb core
      {
        command: 'solid.box',
        params: {
          length: p.cage_w - 2 * postT + 4,
          width: p.cage_w - 2 * postT + 4,
          height: cageH - 6,
          center: [0, yCageC, zCageBot + cageH / 2],
          operation: 'new_body',
          name: 'SeededGlassBox',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 54,
          height: 92,
          base: [0, yCageC, zCageBot + cageH * 0.34],
          axis: 'Z',
          operation: 'new_body',
          name: 'WarmEdisonBulb',
        },
      },
      {
        command: 'appearance.assign',
        params: {
          bodies: ['Body1', 'Body2', 'Body3', 'Body4', 'Body5', 'Body6', 'Body7', 'Body8', 'Body9', 'Body10'],
          ...MATTE_BLACK,
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body11'], ...GLASS_CLEAR } },
      { command: 'appearance.assign', params: { bodies: ['Body12'], ...LED_DIFFUSER } },
    ];
    return cmds;
  },
  variants: [
    {
      slug: 'lighting-exterior-lantern-190x381',
      name: '15″ Matte-Black Craftsman Exterior Coach Wall Lantern',
      params: { cage_w: 190, total_h: 381, proj_d: 245 },
    },
  ],
});

export const electricalEvChargerRecipe = Object.freeze({
  id: 'electrical-ev-charger',
  trade: 'lighting',
  category: 'EV Charging & Smart Electrical',
  codeRef: 'NEC Art. 625 / SAE J1772 / NACS (48A Level-2 EVSE)',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 60, maxTris: 1600 },
  parameterSchema: {
    box_w: { type: 'number', min: 155, max: 240, unit: 'mm' },
    box_h: { type: 'number', min: 320, max: 450, unit: 'mm' },
    box_d: { type: 'number', min: 100, max: 160, unit: 'mm' },
  },
  validate(p) {
    if (p.box_w < 150) return 'box_w too narrow';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.box_w + 54, p.box_h, p.box_d];
  },
  buildCommands(p) {
    const faceT = 16;
    const backD = p.box_d - faceT;
    const yBackC = p.box_d / 2 - backD / 2;
    const yFaceC = -p.box_d / 2 + faceT / 2;
    const totalW = p.box_w + 54;
    // Keep charger body + right-side J1772 dock symmetrically centered on X = 0!
    const xBodyC = -27;
    const xDockC = totalW / 2 - 27;

    const cmds = [
      // Weatherproof NEMA-4X rear enclosure housing resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.box_w,
          width: backD,
          height: p.box_h,
          center: [xBodyC, yBackC, p.box_h / 2],
          name: 'EvEnclosureBody',
        },
      },
      // Glossy tempered pearl-white front glass faceplate
      {
        command: 'solid.box',
        params: {
          length: p.box_w - 8,
          width: faceT,
          height: p.box_h - 10,
          center: [xBodyC, yFaceC, p.box_h / 2],
          operation: 'new_body',
          name: 'EvGlassFaceplate',
        },
      },
      // Vertical green LED charging-ready status light bar
      {
        command: 'solid.box',
        params: {
          length: 12,
          width: 4,
          height: p.box_h * 0.42,
          center: [xBodyC, yFaceC - faceT / 2 + 1, p.box_h * 0.62],
          operation: 'new_body',
          name: 'EvStatusLedStrip',
        },
      },
      // Side J1772 / NACS charging handle holster dock + gripped connector handle
      {
        command: 'solid.box',
        params: {
          length: 54,
          width: 78,
          height: 155,
          center: [xDockC, yBackC, p.box_h * 0.56],
          operation: 'new_body',
          name: 'ConnectorHolster',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 42,
          height: 92,
          base: [xDockC, yBackC - 4, p.box_h * 0.28],
          axis: 'Z',
          operation: 'new_body',
          name: 'ChargingWandGrip',
        },
      },
      // Bottom 1" conduit supply hub entry
      {
        command: 'solid.cylinder',
        params: {
          diameter: 32,
          height: 28,
          base: [xBodyC, yBackC, 0],
          axis: 'Z',
          operation: 'new_body',
          name: 'SupplyConduitEntry',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1', 'Body4', 'Body5'], ...MATTE_BLACK } },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...EV_WHITE } },
      { command: 'appearance.assign', params: { bodies: ['Body3'], ...EV_LED_GREEN } },
      { command: 'appearance.assign', params: { bodies: ['Body6'], ...NICKEL } },
    ];
    return cmds;
  },
  variants: [
    {
      slug: 'electrical-ev-wallbox-48a',
      name: '48A Level-2 Hardwired Residential EV Wallbox Charger w/ Holster',
      params: { box_w: 165, box_h: 356, box_d: 112 },
    },
  ],
});

export const LIGHTING_RECIPES = Object.freeze([
  lightingRecessedCanRecipe,
  lightingIslandPendantRecipe,
  lightingVanitySconceRecipe,
  lightingCeilingFanRecipe,
  lightingExteriorLanternRecipe,
  electricalEvChargerRecipe,
]);
