/**
 * @module recipes/electrical
 * @description Parametric B-rep electrical enclosures aligned with `@kruschdev/pascal-plugin-electrical`:
 * - `electrical-nema-box`: NEMA 1 shelled steel junction box with bottom knockouts,
 *   DIN rail, and internal copper bus bar (200x250 & 320x400 mm).
 */

import { pbrLook } from '../schema.js';

export const electricalNemaBoxRecipe = Object.freeze({
  id: 'electrical-nema-box',
  trade: 'electrical',
  category: 'Panels & Enclosures',
  codeRef: 'NEC 312 / 314 (NEMA 1)',
  mode: 'parametric',
  defaultChordMm: 0.5,
  budgets: { maxKb: 40, maxTris: 1200 },
  parameterSchema: {
    box_w: { type: 'number', min: 120, max: 600, unit: 'mm' },
    box_d: { type: 'number', min: 60, max: 260, unit: 'mm' },
    box_h: { type: 'number', min: 120, max: 800, unit: 'mm' },
    wall: { type: 'number', min: 2, max: 8, unit: 'mm' },
    ko_d: { type: 'number', min: 18, max: 52, unit: 'mm' },
  },
  validate(p) {
    if (p.ko_d * 2.5 >= p.box_w) return 'box_w too narrow for dual knockouts';
    if (p.ko_d + 2 * p.wall + 8 >= p.box_d) return 'box_d too shallow for knockouts';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.box_w, p.box_h, p.box_d];
  },
  buildCommands(p) {
    const ansiGray = pbrLook('ANSI61Gray', '#8A929A', { metallic: 0.35, roughness: 0.55 });
    const copperBus = pbrLook('CopperBus', '#C86D3B', { metallic: 0.92, roughness: 0.24 });
    const dinSteel = pbrLook('GalvDinRail', '#B8C0C8', { metallic: 0.84, roughness: 0.34 });

    return [
      {
        command: 'solid.box',
        params: {
          length: 'box_w',
          width: 'box_d',
          height: 'box_h',
          center: [0, 0, 'box_h / 2'],
          name: 'EnclosureShellBase',
        },
      },
      {
        command: 'solid.shell',
        params: {
          faces: [[0, -p.box_d / 2, p.box_h / 2]],
          thickness: 'wall',
          direction: 'inside',
          name: 'CavityShell',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 'ko_d',
          height: 'wall + 4',
          base: ['-box_w / 4', 0, -2],
          axis: 'Z',
          operation: 'cut',
          name: 'KnockoutLeft',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 'ko_d',
          height: 'wall + 4',
          base: ['box_w / 4', 0, -2],
          axis: 'Z',
          operation: 'cut',
          name: 'KnockoutRight',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 'box_w - 44',
          width: '8',
          height: '26',
          center: [0, 'box_d / 2 - wall - 14', 'box_h * 0.62'],
          operation: 'new_body',
          name: 'CopperBusBar',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 'box_w - 32',
          width: '10',
          height: '35',
          center: [0, 'box_d / 2 - wall - 6', 'box_h * 0.34'],
          operation: 'new_body',
          name: 'DinRail',
        },
      },
      {
        command: 'appearance.assign',
        params: { bodies: ['Body1'], ...ansiGray },
      },
      {
        command: 'appearance.assign',
        params: { bodies: ['Body2'], ...copperBus },
      },
      {
        command: 'appearance.assign',
        params: { bodies: ['Body3'], ...dinSteel },
      },
    ];
  },
  variants: [
    {
      slug: 'enclosure-nema1-200x250',
      name: 'NEMA 1 Junction Box 200×250 mm',
      params: { box_w: 200, box_d: 100, box_h: 250, wall: 4, ko_d: 28.5 },
    },
    {
      slug: 'enclosure-nema1-320x400',
      name: 'NEMA 1 Subpanel Enclosure 320×400 mm',
      params: { box_w: 320, box_d: 115, box_h: 400, wall: 4, ko_d: 35 },
    },
  ],
});

export const electricalDuplexOutletBoxRecipe = Object.freeze({
  id: 'electrical-duplex-outlet-box',
  trade: 'electrical',
  category: 'Boxes & Wiring Devices',
  codeRef: 'NEC 314.16 / 210.8 (GFCI)',
  mode: 'rebuild',
  defaultChordMm: 0.5,
  budgets: { maxKb: 45, maxTris: 1400 },
  parameterSchema: {
    box_w: { type: 'number', min: 50, max: 110, unit: 'mm' },
    box_h: { type: 'number', min: 90, max: 130, unit: 'mm' },
    box_d: { type: 'number', min: 50, max: 95, unit: 'mm' },
  },
  validate(p) {
    if (p.box_w < 50) return 'box_w must be at least 50 mm for single-gang device';
    return null;
  },
  expectedDimensionsMm(p) {
    const plateW = p.box_w + 18;
    const plateH = p.box_h + 18;
    const plateT = 5;
    return [plateW, plateH, p.box_d + plateT];
  },
  buildCommands(p) {
    const plateW = p.box_w + 18;
    const plateH = p.box_h + 18;
    const plateT = 5;
    const totalD = p.box_d + plateT;
    const yBoxC = totalD / 2 - p.box_d / 2;
    const yPlateC = -totalD / 2 + plateT / 2;
    const zMid = plateH / 2;

    const steelBox = pbrLook('GalvDeviceBox', '#9AA4AE', { metallic: 0.84, roughness: 0.36 });
    const whitePlate = pbrLook('WallplateWhite', '#F2F0EA', { metallic: 0.0, roughness: 0.34 });
    const slotDark = pbrLook('ReceptacleSlotDark', '#242933', { metallic: 0.0, roughness: 0.80 });
    const testRed = pbrLook('GfciTestRed', '#C93A3A', { metallic: 0.0, roughness: 0.42 });
    const resetBlack = pbrLook('GfciResetDark', '#2E3440', { metallic: 0.0, roughness: 0.45 });

    return [
      // Recessed galvanized steel single-gang box with top/bottom knockouts
      {
        command: 'solid.box',
        params: {
          length: p.box_w,
          width: p.box_d,
          height: p.box_h,
          center: [0, yBoxC, zMid],
          name: 'SteelBox',
        },
      },
      {
        command: 'solid.shell',
        params: {
          faces: [[0, yBoxC - p.box_d / 2, zMid]],
          thickness: 2.5,
          direction: 'inside',
          name: 'BoxCavity',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 22,
          height: 8,
          base: [0, yBoxC, zMid + p.box_h / 2 - 4],
          axis: 'Z',
          operation: 'cut',
          name: 'TopKnockout',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...steelBox } },
      // Front Decora wallplate + GFCI face resting flush at front (-Y -> +Z Three.js)
      {
        command: 'solid.box',
        params: {
          length: plateW,
          width: plateT,
          height: plateH,
          center: [0, yPlateC, zMid],
          operation: 'new_body',
          name: 'Wallplate',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...whitePlate } },
      // Upper and lower duplex outlet recessed slot housings
      {
        command: 'solid.box',
        params: {
          length: 26,
          width: 2,
          height: 18,
          center: [0, yPlateC - plateT / 2 + 0.5, zMid + 26],
          operation: 'new_body',
          name: 'UpperOutletFace',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 26,
          width: 2,
          height: 18,
          center: [0, yPlateC - plateT / 2 + 0.5, zMid - 26],
          operation: 'new_body',
          name: 'LowerOutletFace',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body3', 'Body4'], ...slotDark } },
      // Center GFCI Test (red) & Reset (black) buttons
      {
        command: 'solid.box',
        params: {
          length: 14,
          width: 3,
          height: 7,
          center: [0, yPlateC - plateT / 2 + 0.2, zMid + 5],
          operation: 'new_body',
          name: 'TestButton',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body5'], ...testRed } },
      {
        command: 'solid.box',
        params: {
          length: 14,
          width: 3,
          height: 7,
          center: [0, yPlateC - plateT / 2 + 0.2, zMid - 5],
          operation: 'new_body',
          name: 'ResetButton',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body6'], ...resetBlack } },
    ];
  },
  variants: [
    {
      slug: 'outlet-duplex-gfci-gang1',
      name: 'Single-Gang Steel Box & 20A GFCI Duplex Outlet',
      params: { box_w: 58, box_h: 102, box_d: 68 },
    },
  ],
});

export const electricalEmtConduitBodyRecipe = Object.freeze({
  id: 'electrical-emt-conduit-body',
  trade: 'electrical',
  category: 'Conduit & Raceways',
  codeRef: 'NEC 314.28 / 358 (Type LB)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 65, maxTris: 2200 },
  parameterSchema: {
    body_h: { type: 'number', min: 110, max: 220, unit: 'mm' },
    body_w: { type: 'number', min: 40, max: 85, unit: 'mm' },
    body_d: { type: 'number', min: 45, max: 95, unit: 'mm' },
    hub_od: { type: 'number', min: 26, max: 60, unit: 'mm' },
    hub_len: { type: 'number', min: 20, max: 45, unit: 'mm' },
  },
  validate(p) {
    if (p.hub_od >= p.body_w + 2) return 'hub_od must fit within body_w';
    return null;
  },
  expectedDimensionsMm(p) {
    const coverT = 5;
    return [p.body_w, p.body_h + p.hub_len, p.body_d + p.hub_len + coverT];
  },
  buildCommands(p) {
    const coverT = 5;
    const totalD = p.body_d + p.hub_len + coverT;
    // Center along Y: front cover at -totalD/2, rear hub ends at +totalD/2
    const yBodyC = -totalD / 2 + coverT + p.body_d / 2;
    const yCoverC = -totalD / 2 + coverT / 2;
    const zBodyC = p.hub_len + p.body_h / 2;
    const boreD = Math.max(16, p.hub_od - 8);

    const castAlum = pbrLook('DieCastAluminum', '#A8B1BA', { metallic: 0.80, roughness: 0.38 });
    const coverPlate = pbrLook('StampedAlumCover', '#C4CCD4', { metallic: 0.85, roughness: 0.30 });
    const gasket = pbrLook('NeopreneGasket', '#2A2F36', { metallic: 0.0, roughness: 0.88 });

    return [
      // Main cast body with filleted corners
      {
        command: 'solid.box',
        params: {
          length: p.body_w,
          width: p.body_d,
          height: p.body_h,
          center: [0, yBodyC, zBodyC],
          name: 'CastBody',
        },
      },
      // Bottom EMT conduit entry hub resting on z = 0
      {
        command: 'solid.cylinder',
        params: {
          diameter: p.hub_od,
          height: p.hub_len + 6,
          base: [0, yBodyC, 0],
          axis: 'Z',
          operation: 'join',
          name: 'BottomHub',
        },
      },
      // Rear 90-degree EMT entry hub extending toward +Y (-Z Three.js)
      {
        command: 'solid.cylinder',
        params: {
          diameter: p.hub_od,
          height: p.hub_len + 6,
          base: [0, yBodyC + p.body_d / 2 - 6, p.hub_len + p.body_h * 0.72],
          axis: 'Y',
          operation: 'join',
          name: 'RearHub',
        },
      },
      // Hollow bores through bottom and rear hubs
      {
        command: 'solid.cylinder',
        params: {
          diameter: boreD,
          height: p.hub_len + 14,
          base: [0, yBodyC, -1],
          axis: 'Z',
          operation: 'cut',
          name: 'BottomBore',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: boreD,
          height: p.hub_len + 14,
          base: [0, yBodyC + p.body_d / 2 - 12, p.hub_len + p.body_h * 0.72],
          axis: 'Y',
          operation: 'cut',
          name: 'RearBore',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...castAlum } },
      // Neoprene gasket layer between cast body and cover plate
      {
        command: 'solid.box',
        params: {
          length: p.body_w - 4,
          width: 2,
          height: p.body_h - 6,
          center: [0, yCoverC + 1.5, zBodyC],
          operation: 'new_body',
          name: 'Gasket',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...gasket } },
      // Front removable access cover plate
      {
        command: 'solid.box',
        params: {
          length: p.body_w - 2,
          width: coverT - 2,
          height: p.body_h - 4,
          center: [0, yCoverC - 1, zBodyC],
          operation: 'new_body',
          name: 'AccessCover',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body3'], ...coverPlate } },
    ];
  },
  variants: [
    {
      slug: 'conduit-emt-lb-body-1in',
      name: '1" Die-Cast Aluminum Type LB EMT Conduit Body',
      params: { body_h: 145, body_w: 50, body_d: 56, hub_od: 36, hub_len: 28 },
    },
  ],
});

export const electricalBreakerPanel200ARecipe = Object.freeze({
  id: 'electrical-breaker-panel-200a',
  trade: 'electrical',
  category: 'Panels & Enclosures',
  codeRef: 'NEC 408 (200A Main Breaker Panel)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 65, maxTris: 1800 },
  parameterSchema: {
    panel_w: { type: 'number', min: 340, max: 460, unit: 'mm' },
    panel_h: { type: 'number', min: 520, max: 850, unit: 'mm' },
    panel_d: { type: 'number', min: 95, max: 145, unit: 'mm' },
    rows_per_side: { type: 'integer', min: 4, max: 8, unit: '' },
  },
  validate(p) {
    if (p.panel_h < 450) return 'panel_h must be at least 450 mm for main breaker + branch rows';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.panel_w, p.panel_h, p.panel_d];
  },
  buildCommands(p) {
    const wall = 4;
    const yBackInner = p.panel_d / 2 - wall;
    const grayTub = pbrLook('PanelANSI61', '#88919A', { metallic: 0.38, roughness: 0.52 });
    const copperBus = pbrLook('MainCopperBus', '#C86D3B', { metallic: 0.92, roughness: 0.24 });
    const breakerBlack = pbrLook('MoldedCaseBreaker', '#232830', { metallic: 0.05, roughness: 0.55 });
    const handleAccent = pbrLook('MainBreakerHandle', '#D97706', { metallic: 0.05, roughness: 0.42 });
    const neutralBar = pbrLook('NeutralAlumBar', '#C2CBD4', { metallic: 0.88, roughness: 0.28 });

    const cmds = [
      // Shelled NEMA 1 200A load center tub (front open at -Y -> +Z Three.js)
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.panel_d,
          height: p.panel_h,
          center: [0, 0, p.panel_h / 2],
          name: 'PanelTub',
        },
      },
      {
        command: 'solid.shell',
        params: {
          faces: [[0, -p.panel_d / 2, p.panel_h / 2]],
          thickness: wall,
          direction: 'inside',
          name: 'TubCavity',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...grayTub } },
      // Dual vertical copper bus bars running down center interior
      {
        command: 'solid.box',
        params: {
          length: 14,
          width: 10,
          height: p.panel_h * 0.64,
          center: [-16, yBackInner - 10, p.panel_h * 0.46],
          operation: 'new_body',
          name: 'BusBarPhaseA',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 14,
          width: 10,
          height: p.panel_h * 0.64,
          center: [16, yBackInner - 10, p.panel_h * 0.46],
          operation: 'new_body',
          name: 'BusBarPhaseB',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2', 'Body3'], ...copperBus } },
      // Left & right aluminum neutral/ground lug bars
      {
        command: 'solid.box',
        params: {
          length: 16,
          width: 14,
          height: p.panel_h * 0.56,
          center: [-(p.panel_w / 2 - 26), yBackInner - 12, p.panel_h * 0.45],
          operation: 'new_body',
          name: 'NeutralBarL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 16,
          width: 14,
          height: p.panel_h * 0.56,
          center: [p.panel_w / 2 - 26, yBackInner - 12, p.panel_h * 0.45],
          operation: 'new_body',
          name: 'GroundBarR',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body4', 'Body5'], ...neutralBar } },
      // Top 200A Main Circuit Breaker housing + amber main handle
      {
        command: 'solid.box',
        params: {
          length: 112,
          width: 48,
          height: 76,
          center: [0, yBackInner - 32, p.panel_h - 86],
          operation: 'new_body',
          name: 'MainBreaker200A',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 44,
          width: 14,
          height: 18,
          center: [0, yBackInner - 62, p.panel_h - 86],
          operation: 'new_body',
          name: 'MainToggle',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body7'], ...handleAccent } },
    ];

    const breakerBodies = ['Body6'];
    let bodyIdx = 8;
    const startZ = p.panel_h * 0.20;
    const pitch = (p.panel_h * 0.52) / p.rows_per_side;
    const brkW = 74;
    const brkH = Math.min(26, pitch - 4);

    for (let r = 0; r < p.rows_per_side; r += 1) {
      const z = startZ + r * pitch;
      cmds.push(
        {
          command: 'solid.box',
          params: {
            length: brkW,
            width: 42,
            height: brkH,
            center: [-(24 + brkW / 2), yBackInner - 28, z],
            operation: 'new_body',
            name: `BreakerL${r + 1}`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: brkW,
            width: 42,
            height: brkH,
            center: [24 + brkW / 2, yBackInner - 28, z],
            operation: 'new_body',
            name: `BreakerR${r + 1}`,
          },
        },
      );
      breakerBodies.push(`Body${bodyIdx}`, `Body${bodyIdx + 1}`);
      bodyIdx += 2;
    }

    cmds.push({ command: 'appearance.assign', params: { bodies: breakerBodies, ...breakerBlack } });
    return cmds;
  },
  variants: [
    {
      slug: 'panel-loadcenter-200a-open',
      name: '200A Main Breaker Load Center Interior (Open Cutaway)',
      params: { panel_w: 365, panel_h: 620, panel_d: 105, rows_per_side: 6 },
    },
  ],
});

export const ELECTRICAL_RECIPES = Object.freeze([
  electricalNemaBoxRecipe,
  electricalDuplexOutletBoxRecipe,
  electricalEmtConduitBodyRecipe,
  electricalBreakerPanel200ARecipe,
]);
