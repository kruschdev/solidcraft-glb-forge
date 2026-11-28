/**
 * @module recipes/fixtures
 * @description 12 Home Depot Kitchen, Bath, Appliance & Architectural Millwork parametric B-rep families:
 *   Cabinets & Vanities (3):
 *   1. `cabinet-base-shaker`      — Hampton Bay / KraftMaid Base Kitchen Cabinet + Shaker Doors + Quartz Top
 *   2. `cabinet-wall-shaker`      — Upper Wall Kitchen Cabinet w/ Recessed Shaker Doors & Crown Moulding
 *   3. `cabinet-vanity-sink`      — Bathroom Vanity Cabinet w/ Ceramic Basin, Quartz Top & Chrome Faucet
 *   Plumbing Fixtures (5):
 *   4. `fixture-kitchen-sink`     — Apron-Front / Undermount Stainless Kitchen Sink + High-Arc Pull-Down Faucet
 *   5. `fixture-toilet-two-piece` — Vitreous-China Elongated Two-Piece Toilet w/ Tank, Bowl & Chrome Lever
 *   6. `fixture-alcove-bathtub`   — 60" Alcove Soaking Bathtub w/ Integrated Apron & Chrome Valve/Spout
 *   7. `fixture-walkin-shower`    — Frameless Glass Walk-In Alcove Shower w/ Tile Pan, Curb & Rain Shower Column
 *   8. `fixture-water-heater`     — 50-Gal / 80-Gal Tall Residential Water Heater Tank w/ Nipples & T&P Valve
 *   Appliances & Millwork (4):
 *   9. `appliance-range-30in`     — Slide-In Stainless Steel Gas Range/Oven w/ Cast-Iron Grates & Oven Window
 *  10. `appliance-french-fridge`  — Counter-Depth Stainless French-Door Refrigerator w/ Dispenser & Freezer
 *  11. `appliance-washer-dryer`   — Front-Load High-Efficiency Washer/Dryer Unit w/ Chrome Porthole Door
 *  12. `millwork-stair-flight`    — Straight Architectural Wood Stair Flight w/ Oak Treads, Risers & Handrail
 *
 * Coordinate convention: SolidCraft +Z = Three.js +Y (up, rests on z = 0);
 * SolidCraft -Y = Three.js +Z (front face toward studio camera); strictly symmetric in X and Y.
 */

import { pbrLook } from '../schema.js';

const CAB_WHITE = pbrLook('CabinetShakerWhite', '#F1EFE9', { metallic: 0.0, roughness: 0.36 });
const CAB_NAVY = pbrLook('CabinetSlateNavy', '#2D4157', { metallic: 0.0, roughness: 0.40 });
const CAB_RECESS = pbrLook('CabinetRecessShadow', '#DFDDD6', { metallic: 0.0, roughness: 0.44 });
const QUARTZ_TOP = pbrLook('WhiteQuartzTop', '#ECECE8', { metallic: 0.04, roughness: 0.16 });
const STAINLESS = pbrLook('BrushedStainless304', '#C4CBD2', { metallic: 0.90, roughness: 0.28 });
const CHROME = pbrLook('PolishedChrome', '#DCE2E8', { metallic: 0.95, roughness: 0.14 });
const PORCELAIN = pbrLook('VitreousPorcelain', '#F5F6F7', { metallic: 0.04, roughness: 0.14 });
const IRON_BLACK = pbrLook('CastIronMatte', '#23262B', { metallic: 0.65, roughness: 0.48 });
const DARK_GLASS = pbrLook('TemperedOvenGlass', '#1D2229', { metallic: 0.25, roughness: 0.10 });
const SHOWER_GLASS = pbrLook('FramelessShowerGlass', '#B7D5E4', { metallic: 0.14, roughness: 0.08 });
const OAK_TREAD = pbrLook('WhiteOakStairTread', '#B98756', { metallic: 0.0, roughness: 0.46 });
const BRASS_VALVE = pbrLook('BrassPlumbingValve', '#CFA244', { metallic: 0.90, roughness: 0.26 });

export const cabinetBaseShakerRecipe = Object.freeze({
  id: 'cabinet-base-shaker',
  trade: 'fixtures',
  category: 'Kitchen Cabinets',
  codeRef: 'KCMA A161.1 (Base Shaker Kitchen Cabinet)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 60, maxTris: 1400 },
  parameterSchema: {
    cab_w: { type: 'number', min: 380, max: 1220, unit: 'mm' },
    cab_h: { type: 'number', min: 850, max: 960, unit: 'mm' },
    cab_d: { type: 'number', min: 560, max: 680, unit: 'mm' },
  },
  validate(p) {
    if (p.cab_w < 380) return 'cab_w too narrow';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.cab_w, p.cab_h, p.cab_d];
  },
  buildCommands(p) {
    const topT = 30;
    const kickH = 102;
    const kickRecess = 76;
    const bodyH = p.cab_h - topT - kickH;
    const boxD = p.cab_d - 34; // Leaves 34 mm front for shaker door + bar pull within [-cab_d/2, +cab_d/2]
    const yBoxC = p.cab_d / 2 - boxD / 2;
    const yFrontFace = yBoxC - boxD / 2;
    const doorT = 18;
    const drawerH = 152;
    const lowerDoorH = bodyH - drawerH - 12;
    const doors = p.cab_w >= 600 ? 2 : 1;

    const cmds = [
      // Recessed toe-kick plinth resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.cab_w - 6,
          width: boxD - kickRecess,
          height: kickH,
          center: [0, p.cab_d / 2 - (boxD - kickRecess) / 2, kickH / 2],
          name: 'ToeKickPlinth',
        },
      },
      // Main cabinet carcass box
      {
        command: 'solid.box',
        params: {
          length: p.cab_w,
          width: boxD,
          height: bodyH,
          center: [0, yBoxC, kickH + bodyH / 2],
          operation: 'new_body',
          name: 'CabinetCarcass',
        },
      },
      // Full-depth 3cm quartz countertop overhanging front to -cab_d/2
      {
        command: 'solid.box',
        params: {
          length: p.cab_w,
          width: p.cab_d,
          height: topT,
          center: [0, 0, p.cab_h - topT / 2],
          operation: 'new_body',
          name: 'QuartzCounterTop',
        },
      },
    ];

    const whiteBodies = ['Body1', 'Body2'];
    const recessBodies = [];
    const hwBodies = [];
    let idx = 4;

    // Upper full-width shaker drawer front + recessed panel + matte-black pull
    const zDrawerC = kickH + bodyH - drawerH / 2 - 4;
    cmds.push(
      {
        command: 'solid.box',
        params: {
          length: p.cab_w - 10,
          width: doorT,
          height: drawerH,
          center: [0, yFrontFace - doorT / 2, zDrawerC],
          operation: 'new_body',
          name: 'TopDrawerFront',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.cab_w - 110,
          width: 4,
          height: drawerH - 60,
          center: [0, yFrontFace - doorT - 1, zDrawerC],
          operation: 'new_body',
          name: 'TopDrawerInset',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 128,
          width: 14,
          height: 12,
          center: [0, yFrontFace - doorT - 9, zDrawerC],
          operation: 'new_body',
          name: 'TopDrawerPull',
        },
      },
    );
    whiteBodies.push(`Body${idx}`);
    recessBodies.push(`Body${idx + 1}`);
    hwBodies.push(`Body${idx + 2}`);
    idx += 3;

    // 1 or 2 lower shaker cabinet doors with recessed panel + vertical bar pulls
    const zDoorC = kickH + lowerDoorH / 2 + 4;
    const singleW = doors === 2 ? (p.cab_w - 16) / 2 : p.cab_w - 10;
    for (let d = 0; d < doors; d += 1) {
      const cx = doors === 2 ? (d === 0 ? -(singleW / 2 + 3) : singleW / 2 + 3) : 0;
      const pullX = doors === 2 ? (d === 0 ? cx + singleW / 2 - 28 : cx - singleW / 2 + 28) : singleW / 2 - 28;
      cmds.push(
        {
          command: 'solid.box',
          params: {
            length: singleW,
            width: doorT,
            height: lowerDoorH,
            center: [cx, yFrontFace - doorT / 2, zDoorC],
            operation: 'new_body',
            name: `BaseDoor${d + 1}`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: Math.max(80, singleW - 96),
            width: 4,
            height: lowerDoorH - 96,
            center: [cx, yFrontFace - doorT - 1, zDoorC],
            operation: 'new_body',
            name: `BaseDoorInset${d + 1}`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: 12,
            width: 14,
            height: 128,
            center: [pullX, yFrontFace - doorT - 9, zDoorC + lowerDoorH * 0.28],
            operation: 'new_body',
            name: `BaseDoorPull${d + 1}`,
          },
        },
      );
      whiteBodies.push(`Body${idx}`);
      recessBodies.push(`Body${idx + 1}`);
      hwBodies.push(`Body${idx + 2}`);
      idx += 3;
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: whiteBodies, ...CAB_WHITE } },
      { command: 'appearance.assign', params: { bodies: ['Body3'], ...QUARTZ_TOP } },
      { command: 'appearance.assign', params: { bodies: recessBodies, ...CAB_RECESS } },
      { command: 'appearance.assign', params: { bodies: hwBodies, ...IRON_BLACK } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'cabinet-base-shaker-914',
      name: '36″ Base Shaker Kitchen Cabinet w/ Quartz Countertop',
      params: { cab_w: 914, cab_h: 914, cab_d: 635 },
    },
  ],
});

export const cabinetWallShakerRecipe = Object.freeze({
  id: 'cabinet-wall-shaker',
  trade: 'fixtures',
  category: 'Kitchen Cabinets',
  codeRef: 'KCMA A161.1 (Upper Wall Shaker Cabinet)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 55, maxTris: 1400 },
  parameterSchema: {
    cab_w: { type: 'number', min: 380, max: 1067, unit: 'mm' },
    cab_h: { type: 'number', min: 600, max: 1080, unit: 'mm' },
    cab_d: { type: 'number', min: 300, max: 380, unit: 'mm' },
  },
  validate(p) {
    if (p.cab_w < 380) return 'cab_w too narrow';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.cab_w + 24, p.cab_h, p.cab_d];
  },
  buildCommands(p) {
    const crownH = 54;
    const bodyH = p.cab_h - crownH;
    const boxD = p.cab_d - 34;
    const yBoxC = p.cab_d / 2 - boxD / 2;
    const yFrontFace = yBoxC - boxD / 2;
    const doorT = 18;
    const doors = p.cab_w >= 600 ? 2 : 1;

    const cmds = [
      // Wall cabinet carcass resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.cab_w,
          width: boxD,
          height: bodyH,
          center: [0, yBoxC, bodyH / 2],
          name: 'WallCarcass',
        },
      },
      // Stepped architectural crown moulding across top front & sides (symmetric in X and Y!)
      {
        command: 'solid.box',
        params: {
          length: p.cab_w + 24,
          width: p.cab_d,
          height: crownH,
          center: [0, 0, bodyH + crownH / 2],
          operation: 'new_body',
          name: 'CrownMoulding',
        },
      },
    ];
    const whiteBodies = ['Body1', 'Body2'];
    const recessBodies = [];
    const hwBodies = [];
    let idx = 3;

    const singleW = doors === 2 ? (p.cab_w - 16) / 2 : p.cab_w - 10;
    const doorH = bodyH - 10;
    for (let d = 0; d < doors; d += 1) {
      const cx = doors === 2 ? (d === 0 ? -(singleW / 2 + 3) : singleW / 2 + 3) : 0;
      const pullX = doors === 2 ? (d === 0 ? cx + singleW / 2 - 26 : cx - singleW / 2 + 26) : singleW / 2 - 26;
      cmds.push(
        {
          command: 'solid.box',
          params: {
            length: singleW,
            width: doorT,
            height: doorH,
            center: [cx, yFrontFace - doorT / 2, bodyH / 2],
            operation: 'new_body',
            name: `WallDoor${d + 1}`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: Math.max(80, singleW - 92),
            width: 4,
            height: doorH - 96,
            center: [cx, yFrontFace - doorT - 1, bodyH / 2],
            operation: 'new_body',
            name: `WallDoorInset${d + 1}`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: 12,
            width: 14,
            height: 128,
            center: [pullX, yFrontFace - doorT - 9, 100],
            operation: 'new_body',
            name: `WallDoorPull${d + 1}`,
          },
        },
      );
      whiteBodies.push(`Body${idx}`);
      recessBodies.push(`Body${idx + 1}`);
      hwBodies.push(`Body${idx + 2}`);
      idx += 3;
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: whiteBodies, ...CAB_WHITE } },
      { command: 'appearance.assign', params: { bodies: recessBodies, ...CAB_RECESS } },
      { command: 'appearance.assign', params: { bodies: hwBodies, ...IRON_BLACK } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'cabinet-wall-shaker-762x914',
      name: '30″ × 36″ Upper Wall Shaker Kitchen Cabinet w/ Crown Moulding',
      params: { cab_w: 762, cab_h: 914, cab_d: 330 },
    },
  ],
});

export const cabinetVanitySinkRecipe = Object.freeze({
  id: 'cabinet-vanity-sink',
  trade: 'fixtures',
  category: 'Bathroom Vanities',
  codeRef: 'ASME A112.19.2 (Bath Vanity w/ Undermount Basin)',
  mode: 'rebuild',
  defaultChordMm: 0.8,
  budgets: { maxKb: 70, maxTris: 2000 },
  parameterSchema: {
    vanity_w: { type: 'number', min: 600, max: 1550, unit: 'mm' },
    vanity_h: { type: 'number', min: 820, max: 920, unit: 'mm' },
    vanity_d: { type: 'number', min: 470, max: 580, unit: 'mm' },
    sinks: { type: 'integer', min: 1, max: 2, unit: '' },
  },
  validate(p) {
    if (p.sinks === 2 && p.vanity_w < 1150) return 'Double-sink vanity requires vanity_w >= 1150 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.vanity_w, p.vanity_h + 150, p.vanity_d];
  },
  buildCommands(p) {
    const legH = 110;
    const topT = 28;
    const bodyH = p.vanity_h - legH - topT;
    const boxD = p.vanity_d - 34;
    const yBoxC = p.vanity_d / 2 - boxD / 2;
    const yFrontFace = yBoxC - boxD / 2;
    const doorT = 18;
    const faucetH = 150;
    const sinkXs = p.sinks === 2 ? [-p.vanity_w * 0.25, p.vanity_w * 0.25] : [0];

    const cmds = [
      // 4 tapered corner feet resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: 52,
          width: 52,
          height: legH,
          center: [-(p.vanity_w / 2 - 36), yFrontFace + 30, legH / 2],
          name: 'LegFL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 52,
          width: 52,
          height: legH,
          center: [p.vanity_w / 2 - 36, yFrontFace + 30, legH / 2],
          operation: 'new_body',
          name: 'LegFR',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 52,
          width: 52,
          height: legH,
          center: [-(p.vanity_w / 2 - 36), p.vanity_d / 2 - 36, legH / 2],
          operation: 'new_body',
          name: 'LegBL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 52,
          width: 52,
          height: legH,
          center: [p.vanity_w / 2 - 36, p.vanity_d / 2 - 36, legH / 2],
          operation: 'new_body',
          name: 'LegBR',
        },
      },
      // Navy vanity cabinet carcass
      {
        command: 'solid.box',
        params: {
          length: p.vanity_w - 20,
          width: boxD,
          height: bodyH,
          center: [0, yBoxC, legH + bodyH / 2],
          operation: 'new_body',
          name: 'VanityBody',
        },
      },
      // Full-width quartz vanity top + 4" backsplash
      {
        command: 'solid.box',
        params: {
          length: p.vanity_w,
          width: p.vanity_d,
          height: topT,
          center: [0, 0, p.vanity_h - topT / 2],
          operation: 'new_body',
          name: 'VanityQuartzTop',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.vanity_w,
          width: 20,
          height: 95,
          center: [0, p.vanity_d / 2 - 10, p.vanity_h + 47.5],
          operation: 'new_body',
          name: 'VanityBacksplash',
        },
      },
    ];
    const navyBodies = ['Body1', 'Body2', 'Body3', 'Body4', 'Body5'];
    const quartzBodies = ['Body6', 'Body7'];
    const basinBodies = [];
    const chromeBodies = [];
    const brassBodies = [];
    let idx = 8;

    // Cut sink basin openings + add ceramic undermount rim + gooseneck chrome faucet per sink
    for (let s = 0; s < sinkXs.length; s += 1) {
      const sx = sinkXs[s];
      cmds.push(
        {
          command: 'solid.box',
          params: {
            length: 410,
            width: 295,
            height: topT + 10,
            center: [sx, -16, p.vanity_h - topT / 2],
            operation: 'cut',
            targets: ['Body6'],
            name: `BasinCut${s + 1}`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: 424,
            width: 310,
            height: 22,
            center: [sx, -16, p.vanity_h - topT - 6],
            operation: 'new_body',
            name: `PorcelainBasin${s + 1}`,
          },
        },
      );
      basinBodies.push(`Body${idx++}`);

      // Chrome faucet riser + horizontal spout + twin lever handles
      const yFaucet = p.vanity_d / 2 - 74;
      cmds.push(
        {
          command: 'solid.cylinder',
          params: {
            diameter: 28,
            height: faucetH - 18,
            base: [sx, yFaucet, p.vanity_h],
            axis: 'Z',
            operation: 'new_body',
            name: `FaucetNeck${s + 1}`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: 22,
            width: 118,
            height: 20,
            center: [sx, yFaucet - 52, p.vanity_h + faucetH - 10],
            operation: 'new_body',
            name: `FaucetSpout${s + 1}`,
          },
        },
        {
          command: 'solid.cylinder',
          params: {
            diameter: 24,
            height: 44,
            base: [sx - 75, yFaucet, p.vanity_h],
            axis: 'Z',
            operation: 'new_body',
            name: `ValveHot${s + 1}`,
          },
        },
        {
          command: 'solid.cylinder',
          params: {
            diameter: 24,
            height: 44,
            base: [sx + 75, yFaucet, p.vanity_h],
            axis: 'Z',
            operation: 'new_body',
            name: `ValveCold${s + 1}`,
          },
        },
      );
      chromeBodies.push(`Body${idx}`, `Body${idx + 1}`, `Body${idx + 2}`, `Body${idx + 3}`);
      idx += 4;
    }

    // Front cabinet doors (2 for single vanity, 4 for double vanity) + satin-brass bar pulls
    const doorCount = p.sinks === 2 ? 4 : 2;
    const doorW = (p.vanity_w - 30 - (doorCount - 1) * 6) / doorCount;
    const doorH = bodyH - 16;
    for (let d = 0; d < doorCount; d += 1) {
      const cx = -(p.vanity_w - 30) / 2 + doorW / 2 + d * (doorW + 6);
      cmds.push(
        {
          command: 'solid.box',
          params: {
            length: doorW,
            width: doorT,
            height: doorH,
            center: [cx, yFrontFace - doorT / 2, legH + bodyH / 2],
            operation: 'new_body',
            name: `VanityDoor${d + 1}`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: 12,
            width: 14,
            height: 118,
            center: [cx, yFrontFace - doorT - 9, legH + bodyH * 0.72],
            operation: 'new_body',
            name: `VanityPull${d + 1}`,
          },
        },
      );
      navyBodies.push(`Body${idx}`);
      brassBodies.push(`Body${idx + 1}`);
      idx += 2;
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: navyBodies, ...CAB_NAVY } },
      { command: 'appearance.assign', params: { bodies: quartzBodies, ...QUARTZ_TOP } },
      { command: 'appearance.assign', params: { bodies: basinBodies, ...PORCELAIN } },
      { command: 'appearance.assign', params: { bodies: chromeBodies, ...CHROME } },
      { command: 'appearance.assign', params: { bodies: brassBodies, ...BRASS_VALVE } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'cabinet-vanity-sink-914',
      name: '36″ Navy Shaker Bath Vanity w/ Quartz Top & Undermount Basin',
      params: { vanity_w: 914, vanity_h: 864, vanity_d: 559, sinks: 1 },
    },
  ],
});

export const fixtureKitchenSinkRecipe = Object.freeze({
  id: 'fixture-kitchen-sink',
  trade: 'fixtures',
  category: 'Kitchen & Bath Fixtures',
  codeRef: 'ASME A112.19.3 (16-Ga Stainless Farmhouse Sink)',
  mode: 'rebuild',
  defaultChordMm: 0.9,
  budgets: { maxKb: 65, maxTris: 1800 },
  parameterSchema: {
    sink_w: { type: 'number', min: 680, max: 960, unit: 'mm' },
    sink_d: { type: 'number', min: 480, max: 580, unit: 'mm' },
    basin_h: { type: 'number', min: 210, max: 265, unit: 'mm' },
  },
  validate(p) {
    if (p.sink_w < 650) return 'sink_w too narrow';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.sink_w, p.basin_h + 380, p.sink_d];
  },
  buildCommands(p) {
    const rimT = 28;
    const faucetH = 380;
    const cmds = [
      // Outer stainless steel farmhouse apron basin resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.sink_w,
          width: p.sink_d,
          height: p.basin_h,
          center: [0, 0, p.basin_h / 2],
          name: 'SinkOuterBasin',
        },
      },
      // Subtract interior deep single-bowl basin cavity leaving 28 mm deck & walls
      {
        command: 'solid.box',
        params: {
          length: p.sink_w - 2 * rimT,
          width: p.sink_d - 2 * rimT - 55,
          height: p.basin_h - 18,
          center: [0, -26, 18 + (p.basin_h - 18) / 2],
          operation: 'cut',
          targets: ['Body1'],
          name: 'BasinCavityCut',
        },
      },
      // Drain strainer basket ring at bottom of bowl
      {
        command: 'solid.cylinder',
        params: {
          diameter: 114,
          height: 12,
          base: [0, -18, 12],
          axis: 'Z',
          operation: 'new_body',
          name: 'DrainStrainer',
        },
      },
      // High-arc commercial pull-down gooseneck faucet on rear deck
      {
        command: 'solid.cylinder',
        params: {
          diameter: 36,
          height: faucetH - 36,
          base: [0, p.sink_d / 2 - 44, p.basin_h],
          axis: 'Z',
          operation: 'new_body',
          name: 'HighArcRiser',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 28,
          width: 210,
          height: 36,
          center: [0, p.sink_d / 2 - 44 - 95, p.basin_h + faucetH - 18],
          operation: 'new_body',
          name: 'HighArcArm',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 42,
          height: 110,
          base: [0, p.sink_d / 2 - 44 - 190, p.basin_h + faucetH - 120],
          axis: 'Z',
          operation: 'new_body',
          name: 'PullDownSprayer',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 22,
          height: 82,
          base: [24, p.sink_d / 2 - 44, p.basin_h + 70],
          axis: 'X',
          operation: 'new_body',
          name: 'SingleHandleLever',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1', 'Body2'], ...STAINLESS } },
      { command: 'appearance.assign', params: { bodies: ['Body3', 'Body4', 'Body5', 'Body6'], ...CHROME } },
    ];
    return cmds;
  },
  variants: [
    {
      slug: 'fixture-kitchen-sink-838',
      name: '33″ 16-Ga Stainless Farmhouse Apron Kitchen Sink + High-Arc Faucet',
      params: { sink_w: 838, sink_d: 559, basin_h: 245 },
    },
  ],
});

export const fixtureToiletRecipe = Object.freeze({
  id: 'fixture-toilet-two-piece',
  trade: 'fixtures',
  category: 'Kitchen & Bath Fixtures',
  codeRef: 'ASME A112.19.2 (1.28 GPF Elongated Toilet)',
  mode: 'rebuild',
  defaultChordMm: 1.4,
  budgets: { maxKb: 65, maxTris: 2000 },
  parameterSchema: {
    total_d: { type: 'number', min: 660, max: 760, unit: 'mm' },
    tank_w: { type: 'number', min: 380, max: 500, unit: 'mm' },
    total_h: { type: 'number', min: 710, max: 830, unit: 'mm' },
    seat_h: { type: 'number', min: 380, max: 445, unit: 'mm' },
  },
  validate(p) {
    if (p.seat_h >= p.total_h - 240) return 'seat_h too tall relative to total_h';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.tank_w, p.total_h, p.total_d];
  },
  buildCommands(p) {
    const tankD = 205;
    const tankH = p.total_h - p.seat_h + 24;
    const yTankC = p.total_d / 2 - tankD / 2;
    const bowlD = p.total_d - tankD;
    const yBowlC = -p.total_d / 2 + bowlD / 2;
    const bowlW = Math.min(368, p.tank_w - 30);

    const cmds = [
      // Skirted floor pedestal foot resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: bowlW * 0.68,
          width: p.total_d * 0.72,
          height: p.seat_h * 0.60,
          center: [0, 20, p.seat_h * 0.30],
          name: 'TrapwayPedestal',
        },
      },
      // Elongated ceramic bowl rim body (front extends cleanly to -total_d/2)
      {
        command: 'solid.box',
        params: {
          length: bowlW,
          width: bowlD,
          height: p.seat_h * 0.45,
          center: [0, yBowlC, p.seat_h - p.seat_h * 0.225],
          operation: 'new_body',
          name: 'ToiletBowlBody',
        },
      },
      // Rounded front nose cap + closed seat lid
      {
        command: 'solid.box',
        params: {
          length: bowlW - 14,
          width: bowlD - 20,
          height: 26,
          center: [0, yBowlC + 6, p.seat_h + 13],
          operation: 'new_body',
          name: 'ElongatedSeatLid',
        },
      },
      // Rear ceramic gravity flush tank + overhanging lid (rear sits cleanly at +total_d/2)
      {
        command: 'solid.box',
        params: {
          length: p.tank_w - 16,
          width: tankD - 14,
          height: tankH - 28,
          center: [0, yTankC, p.seat_h - 24 + (tankH - 28) / 2],
          operation: 'new_body',
          name: 'FlushTank',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.tank_w,
          width: tankD,
          height: 28,
          center: [0, yTankC, p.total_h - 14],
          operation: 'new_body',
          name: 'TankLid',
        },
      },
      // Chrome left-hand side flush trip lever
      {
        command: 'solid.box',
        params: {
          length: 62,
          width: 24,
          height: 16,
          center: [-(p.tank_w / 2 - 42), yTankC - tankD / 2 - 6, p.total_h - 66],
          operation: 'new_body',
          name: 'ChromeFlushLever',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1', 'Body2', 'Body3', 'Body4', 'Body5'], ...PORCELAIN } },
      { command: 'appearance.assign', params: { bodies: ['Body6'], ...CHROME } },
    ];
    return cmds;
  },
  variants: [
    {
      slug: 'fixture-toilet-elongated-711',
      name: 'Two-Piece Chair-Height Elongated Vitreous-China Toilet (1.28 GPF)',
      params: { total_d: 711, tank_w: 457, total_h: 787, seat_h: 419 },
    },
  ],
});

export const fixtureAlcoveBathtubRecipe = Object.freeze({
  id: 'fixture-alcove-bathtub',
  trade: 'fixtures',
  category: 'Kitchen & Bath Fixtures',
  codeRef: 'ASME A112.19.1 (60" Alcove Soaking Bathtub)',
  mode: 'rebuild',
  defaultChordMm: 1.0,
  budgets: { maxKb: 60, maxTris: 1600 },
  parameterSchema: {
    tub_w: { type: 'number', min: 1350, max: 1850, unit: 'mm' },
    tub_d: { type: 'number', min: 750, max: 960, unit: 'mm' },
    tub_h: { type: 'number', min: 350, max: 560, unit: 'mm' },
  },
  validate(p) {
    if (p.tub_w < 1300) return 'tub_w too short';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.tub_w, p.tub_h + 25, p.tub_d];
  },
  buildCommands(p) {
    const rimW = 82;
    const cmds = [
      // Solid acrylic/enameled cast-iron alcove tub shell resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.tub_w,
          width: p.tub_d,
          height: p.tub_h,
          center: [0, 0, p.tub_h / 2],
          name: 'TubOuterShell',
        },
      },
      // Subtract interior bathing basin cavity leaving 65 mm floor & 82 mm ledges
      {
        command: 'solid.box',
        params: {
          length: p.tub_w - 2 * rimW,
          width: p.tub_d - 2 * rimW,
          height: p.tub_h - 65,
          center: [0, 0, 65 + (p.tub_h - 65) / 2],
          operation: 'cut',
          targets: ['Body1'],
          name: 'TubBasinCut',
        },
      },
      // Raised 25 mm 3-sided tile flange lip on back & left/right ends
      {
        command: 'solid.box',
        params: {
          length: p.tub_w,
          width: 14,
          height: 25,
          center: [0, p.tub_d / 2 - 7, p.tub_h + 12.5],
          operation: 'new_body',
          name: 'TileFlangeBack',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 14,
          width: p.tub_d,
          height: 25,
          center: [-(p.tub_w / 2 - 7), 0, p.tub_h + 12.5],
          operation: 'new_body',
          name: 'TileFlangeL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 14,
          width: p.tub_d,
          height: 25,
          center: [p.tub_w / 2 - 7, 0, p.tub_h + 12.5],
          operation: 'new_body',
          name: 'TileFlangeR',
        },
      },
      // Chrome floor drain + overflow cover plate at drain end (-X)
      {
        command: 'solid.cylinder',
        params: {
          diameter: 76,
          height: 10,
          base: [-(p.tub_w / 2 - rimW - 140), 0, 62],
          axis: 'Z',
          operation: 'new_body',
          name: 'TubFloorDrain',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 82,
          height: 14,
          base: [-(p.tub_w / 2 - rimW + 2), 0, p.tub_h - 90],
          axis: 'X',
          operation: 'new_body',
          name: 'TubOverflowPlate',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1', 'Body2', 'Body3', 'Body4'], ...PORCELAIN } },
      { command: 'appearance.assign', params: { bodies: ['Body5', 'Body6'], ...CHROME } },
    ];
    return cmds;
  },
  variants: [
    {
      slug: 'fixture-alcove-bathtub-1524x762',
      name: '60″ × 30″ Enameled Cast-Iron Alcove Soaking Bathtub',
      params: { tub_w: 1524, tub_d: 762, tub_h: 406 },
    },
  ],
});

export const fixtureWalkinShowerRecipe = Object.freeze({
  id: 'fixture-walkin-shower',
  trade: 'fixtures',
  category: 'Kitchen & Bath Fixtures',
  codeRef: 'IRC P2708 / ANSI Z97.1 (Frameless Glass Walk-In Shower)',
  mode: 'rebuild',
  defaultChordMm: 0.9,
  budgets: { maxKb: 65, maxTris: 1800 },
  parameterSchema: {
    shower_w: { type: 'number', min: 900, max: 1600, unit: 'mm' },
    shower_d: { type: 'number', min: 800, max: 1100, unit: 'mm' },
    shower_h: { type: 'number', min: 1900, max: 2200, unit: 'mm' },
  },
  validate(p) {
    if (p.shower_w < 880) return 'shower_w too narrow';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.shower_w, p.shower_h, p.shower_d];
  },
  buildCommands(p) {
    const panH = 95;
    const wallT = 26;
    const glassH = p.shower_h - panH;
    const tileWall = pbrLook('ShowerSubwayPanel', '#E7ECEF', { metallic: 0.04, roughness: 0.24 });

    const cmds = [
      // Waterproof acrylic/stone receptor shower pan with front curb resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.shower_w,
          width: p.shower_d,
          height: panH,
          center: [0, 0, panH / 2],
          name: 'ShowerReceptorPan',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.shower_w - 130,
          width: p.shower_d - 130,
          height: 44,
          center: [0, 0, panH - 22],
          operation: 'cut',
          targets: ['Body1'],
          name: 'PanBasinRecess',
        },
      },
      // Rear & left tiled alcove surround walls
      {
        command: 'solid.box',
        params: {
          length: p.shower_w,
          width: wallT,
          height: glassH,
          center: [0, p.shower_d / 2 - wallT / 2, panH + glassH / 2],
          operation: 'new_body',
          name: 'ShowerBackWall',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: wallT,
          width: p.shower_d - wallT,
          height: glassH,
          center: [-(p.shower_w / 2 - wallT / 2), -wallT / 2, panH + glassH / 2],
          operation: 'new_body',
          name: 'ShowerLeftWall',
        },
      },
      // Front 3/8" frameless tempered fixed glass panel + hinged shower door + right return glass
      {
        command: 'solid.box',
        params: {
          length: p.shower_w * 0.52,
          width: 12,
          height: glassH - 24,
          center: [-(p.shower_w / 2 - wallT - p.shower_w * 0.26), -p.shower_d / 2 + 26, panH + (glassH - 24) / 2],
          operation: 'new_body',
          name: 'FrontFixedGlass',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.shower_w * 0.44,
          width: 12,
          height: glassH - 24,
          center: [p.shower_w / 2 - 20 - p.shower_w * 0.22, -p.shower_d / 2 + 26, panH + (glassH - 24) / 2],
          operation: 'new_body',
          name: 'FrontGlassDoor',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 12,
          width: p.shower_d - wallT - 26,
          height: glassH - 24,
          center: [p.shower_w / 2 - 20, -wallT / 2 + 13, panH + (glassH - 24) / 2],
          operation: 'new_body',
          name: 'RightReturnGlass',
        },
      },
      // Chrome top header bar + vertical towel/door pull + rainfall showerhead column on left wet wall
      {
        command: 'solid.box',
        params: {
          length: p.shower_w,
          width: 24,
          height: 26,
          center: [0, -p.shower_d / 2 + 26, p.shower_h - 13],
          operation: 'new_body',
          name: 'ChromeHeaderTrack',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 16,
          width: 48,
          height: 220,
          center: [p.shower_w * 0.08, -p.shower_d / 2 + 26, 1020],
          operation: 'new_body',
          name: 'ShowerDoorPull',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 24,
          height: 1100,
          base: [-(p.shower_w / 2 - wallT - 26), 0, 900],
          axis: 'Z',
          operation: 'new_body',
          name: 'RainShowerColumn',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 200,
          height: 18,
          base: [-(p.shower_w / 2 - wallT - 220), 0, 1980],
          axis: 'Z',
          operation: 'new_body',
          name: 'RainShowerHead',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 210,
          width: 24,
          height: 24,
          center: [-(p.shower_w / 2 - wallT - 120), 0, 1995],
          operation: 'new_body',
          name: 'ShowerArm',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...PORCELAIN } },
      { command: 'appearance.assign', params: { bodies: ['Body2', 'Body3'], ...tileWall } },
      { command: 'appearance.assign', params: { bodies: ['Body4', 'Body5', 'Body6'], ...SHOWER_GLASS } },
      { command: 'appearance.assign', params: { bodies: ['Body7', 'Body8', 'Body9', 'Body10', 'Body11'], ...CHROME } },
    ];
    return cmds;
  },
  variants: [
    {
      slug: 'fixture-walkin-shower-1219x914',
      name: '48″ × 36″ Frameless Glass Walk-In Shower w/ Rain Column',
      params: { shower_w: 1219, shower_d: 914, shower_h: 2032 },
    },
  ],
});

export const fixtureWaterHeaterRecipe = Object.freeze({
  id: 'fixture-water-heater',
  trade: 'fixtures',
  category: 'Mechanical & Water Heating',
  codeRef: 'ANSI Z21.10.1 / UL 174 (Residential Storage Water Heater)',
  mode: 'rebuild',
  defaultChordMm: 1.6,
  budgets: { maxKb: 60, maxTris: 1800 },
  parameterSchema: {
    tank_d: { type: 'number', min: 450, max: 660, unit: 'mm' },
    tank_h: { type: 'number', min: 1150, max: 1750, unit: 'mm' },
  },
  validate(p) {
    if (p.tank_d < 420) return 'tank_d too small';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.tank_d, p.tank_h + 110, p.tank_d];
  },
  buildCommands(p) {
    const jacketLook = pbrLook('WaterHeaterSlate', '#495462', { metallic: 0.45, roughness: 0.42 });
    const copperPipe = pbrLook('CopperStub', '#C47247', { metallic: 0.90, roughness: 0.28 });

    const cmds = [
      // Insulated cylindrical steel tank jacket resting on z = 0
      {
        command: 'solid.cylinder',
        params: {
          diameter: p.tank_d,
          height: p.tank_h,
          base: [0, 0, 0],
          axis: 'Z',
          name: 'TankJacket',
        },
      },
      // Center galvanized flue draft hood on top
      {
        command: 'solid.cylinder',
        params: {
          diameter: 102,
          height: 110,
          base: [0, 0, p.tank_h],
          axis: 'Z',
          operation: 'new_body',
          name: 'FlueDraftHood',
        },
      },
      // Hot (left) & Cold (right) 3/4" copper water inlet/outlet nipples on top
      {
        command: 'solid.cylinder',
        params: {
          diameter: 24,
          height: 92,
          base: [-102, 0, p.tank_h],
          axis: 'Z',
          operation: 'new_body',
          name: 'HotWaterOutlet',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 24,
          height: 92,
          base: [102, 0, p.tank_h],
          axis: 'Z',
          operation: 'new_body',
          name: 'ColdWaterInlet',
        },
      },
      // Lower front thermostat access cover + gas control box (recessed cleanly within tank_d radius!)
      {
        command: 'solid.box',
        params: {
          length: 130,
          width: 30,
          height: 180,
          center: [0, -(p.tank_d / 2 - 22), 260],
          operation: 'new_body',
          name: 'ThermostatPanel',
        },
      },
      // Upper brass T&P relief valve on side within tank envelope
      {
        command: 'solid.cylinder',
        params: {
          diameter: 28,
          height: 42,
          base: [p.tank_d / 2 - 42, 0, p.tank_h - 140],
          axis: 'X',
          operation: 'new_body',
          name: 'TPReliefValve',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...jacketLook } },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...STAINLESS } },
      { command: 'appearance.assign', params: { bodies: ['Body3', 'Body4'], ...copperPipe } },
      { command: 'appearance.assign', params: { bodies: ['Body5'], ...IRON_BLACK } },
      { command: 'appearance.assign', params: { bodies: ['Body6'], ...BRASS_VALVE } },
    ];
    return cmds;
  },
  variants: [
    {
      slug: 'fixture-water-heater-50gal',
      name: '50-Gal Tall Residential Storage Water Heater Tank',
      params: { tank_d: 533, tank_h: 1473 },
    },
  ],
});

export const applianceRangeRecipe = Object.freeze({
  id: 'appliance-range-30in',
  trade: 'fixtures',
  category: 'Kitchen Appliances',
  codeRef: 'ANSI Z21.1 / UL 858 (Slide-In Stainless Gas Range)',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 65, maxTris: 1800 },
  parameterSchema: {
    range_w: { type: 'number', min: 740, max: 940, unit: 'mm' },
    range_h: { type: 'number', min: 890, max: 940, unit: 'mm' },
    range_d: { type: 'number', min: 660, max: 760, unit: 'mm' },
  },
  validate(p) {
    if (p.range_w < 700) return 'range_w too narrow';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.range_w, p.range_h + 40, p.range_d];
  },
  buildCommands(p) {
    const bodyD = p.range_d - 52; // Reserves 52 mm front for oven handle & knobs within [-range_d/2, +range_d/2]
    const yBodyC = p.range_d / 2 - bodyD / 2;
    const yFront = yBodyC - bodyD / 2;

    const cmds = [
      // Main stainless range chassis resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.range_w,
          width: bodyD,
          height: p.range_h,
          center: [0, yBodyC, p.range_h / 2],
          name: 'RangeChassis',
        },
      },
      // Dark enameled cooktop spill well deck
      {
        command: 'solid.box',
        params: {
          length: p.range_w - 28,
          width: bodyD - 48,
          height: 12,
          center: [0, yBodyC + 8, p.range_h + 6],
          operation: 'new_body',
          name: 'CooktopWell',
        },
      },
      // Cast-iron left & right continuous burner grates
      {
        command: 'solid.box',
        params: {
          length: p.range_w * 0.44,
          width: bodyD - 84,
          height: 28,
          center: [-p.range_w * 0.24, yBodyC + 8, p.range_h + 26],
          operation: 'new_body',
          name: 'BurnerGrateL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.range_w * 0.44,
          width: bodyD - 84,
          height: 28,
          center: [p.range_w * 0.24, yBodyC + 8, p.range_h + 26],
          operation: 'new_body',
          name: 'BurnerGrateR',
        },
      },
      // Dark tempered oven viewing window on front oven door
      {
        command: 'solid.box',
        params: {
          length: p.range_w - 150,
          width: 14,
          height: p.range_h * 0.42,
          center: [0, yFront - 4, p.range_h * 0.48],
          operation: 'new_body',
          name: 'OvenDoorWindow',
        },
      },
      // Heavy-duty tubular stainless oven door handle bar (extends cleanly to -range_d/2!)
      {
        command: 'solid.box',
        params: {
          length: p.range_w - 90,
          width: 22,
          height: 24,
          center: [0, -p.range_d / 2 + 11, p.range_h * 0.74],
          operation: 'new_body',
          name: 'OvenHandleBar',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 22,
          width: 40,
          height: 24,
          center: [-(p.range_w / 2 - 75), yFront - 20, p.range_h * 0.74],
          operation: 'new_body',
          name: 'HandleStandoffL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 22,
          width: 40,
          height: 24,
          center: [p.range_w / 2 - 75, yFront - 20, p.range_h * 0.74],
          operation: 'new_body',
          name: 'HandleStandoffR',
        },
      },
    ];
    const steelBodies = ['Body1', 'Body6', 'Body7', 'Body8'];
    const ironBodies = ['Body2', 'Body3', 'Body4'];
    const glassBodies = ['Body5'];
    let idx = 9;

    // 5 front rotary stainless burner control knobs across upper control bezel
    for (let k = -2; k <= 2; k += 1) {
      cmds.push({
        command: 'solid.cylinder',
        params: {
          diameter: 38,
          height: 30,
          base: [k * (p.range_w * 0.16), yFront - 30, p.range_h - 62],
          axis: 'Y',
          operation: 'new_body',
          name: `ControlKnob${k + 3}`,
        },
      });
      steelBodies.push(`Body${idx++}`);
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: steelBodies, ...STAINLESS } },
      { command: 'appearance.assign', params: { bodies: ironBodies, ...IRON_BLACK } },
      { command: 'appearance.assign', params: { bodies: glassBodies, ...DARK_GLASS } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'appliance-range-gas-762',
      name: '30″ Slide-In Stainless Steel 5-Burner Gas Range & Oven',
      params: { range_w: 762, range_h: 914, range_d: 711 },
    },
  ],
});

export const applianceFrenchFridgeRecipe = Object.freeze({
  id: 'appliance-french-fridge',
  trade: 'fixtures',
  category: 'Kitchen Appliances',
  codeRef: 'AHAM HRF-1 (Counter-Depth French-Door Refrigerator)',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 60, maxTris: 1400 },
  parameterSchema: {
    fridge_w: { type: 'number', min: 740, max: 960, unit: 'mm' },
    fridge_h: { type: 'number', min: 1680, max: 1860, unit: 'mm' },
    fridge_d: { type: 'number', min: 700, max: 900, unit: 'mm' },
  },
  validate(p) {
    if (p.fridge_w < 700) return 'fridge_w too narrow';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.fridge_w, p.fridge_h, p.fridge_d];
  },
  buildCommands(p) {
    const doorT = 76;
    const handleProj = 48;
    const bodyD = p.fridge_d - doorT - handleProj;
    const yBodyC = p.fridge_d / 2 - bodyD / 2;
    const yDoorC = yBodyC - bodyD / 2 - doorT / 2;
    const yHandle = -p.fridge_d / 2 + 12;
    const freezerH = p.fridge_h * 0.30;
    const upperH = p.fridge_h - freezerH - 16;
    const halfW = (p.fridge_w - 10) / 2;
    const cabinetSide = pbrLook('FridgeCabinetGrey', '#3E434A', { metallic: 0.35, roughness: 0.45 });

    const cmds = [
      // Insulated main fridge cabinet box resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.fridge_w - 8,
          width: bodyD,
          height: p.fridge_h - 14,
          center: [0, yBodyC, (p.fridge_h - 14) / 2],
          name: 'FridgeCabinet',
        },
      },
      // Bottom full-width freezer pull-out drawer door
      {
        command: 'solid.box',
        params: {
          length: p.fridge_w,
          width: doorT,
          height: freezerH,
          center: [0, yDoorC, 12 + freezerH / 2],
          operation: 'new_body',
          name: 'FreezerDrawer',
        },
      },
      // Left & right French upper doors
      {
        command: 'solid.box',
        params: {
          length: halfW,
          width: doorT,
          height: upperH,
          center: [-(halfW / 2 + 5), yDoorC, 12 + freezerH + 14 + upperH / 2],
          operation: 'new_body',
          name: 'FrenchDoorL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: halfW,
          width: doorT,
          height: upperH,
          center: [halfW / 2 + 5, yDoorC, 12 + freezerH + 14 + upperH / 2],
          operation: 'new_body',
          name: 'FrenchDoorR',
        },
      },
      // Through-the-door ice & water dispenser alcove on left French door
      {
        command: 'solid.box',
        params: {
          length: 195,
          width: 14,
          height: 310,
          center: [-(halfW / 2 + 12), yDoorC - doorT / 2 - 4, 12 + freezerH + upperH * 0.56],
          operation: 'new_body',
          name: 'IceWaterDispenser',
        },
      },
      // Twin vertical French-door tubular handles + horizontal freezer pull (reaching exactly -fridge_d/2!)
      {
        command: 'solid.box',
        params: {
          length: 24,
          width: 24,
          height: 540,
          center: [-46, yHandle, 12 + freezerH + upperH * 0.42],
          operation: 'new_body',
          name: 'FridgeHandleL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 24,
          width: 24,
          height: 540,
          center: [46, yHandle, 12 + freezerH + upperH * 0.42],
          operation: 'new_body',
          name: 'FridgeHandleR',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.fridge_w - 150,
          width: 24,
          height: 24,
          center: [0, yHandle, 12 + freezerH - 58],
          operation: 'new_body',
          name: 'FreezerHandle',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...cabinetSide } },
      { command: 'appearance.assign', params: { bodies: ['Body2', 'Body3', 'Body4', 'Body6', 'Body7', 'Body8'], ...STAINLESS } },
      { command: 'appearance.assign', params: { bodies: ['Body5'], ...DARK_GLASS } },
    ];
    return cmds;
  },
  variants: [
    {
      slug: 'appliance-french-fridge-914',
      name: '36″ Counter-Depth Stainless French-Door Refrigerator w/ Dispenser',
      params: { fridge_w: 914, fridge_h: 1778, fridge_d: 762 },
    },
  ],
});

export const applianceWasherDryerRecipe = Object.freeze({
  id: 'appliance-washer-dryer',
  trade: 'fixtures',
  category: 'Laundry Appliances',
  codeRef: 'UL 2157 (27" Front-Load Laundry Appliance)',
  mode: 'rebuild',
  defaultChordMm: 1.4,
  budgets: { maxKb: 60, maxTris: 1800 },
  parameterSchema: {
    unit_w: { type: 'number', min: 600, max: 720, unit: 'mm' },
    unit_h: { type: 'number', min: 850, max: 1050, unit: 'mm' },
    unit_d: { type: 'number', min: 650, max: 860, unit: 'mm' },
  },
  validate(p) {
    if (p.unit_w < 580) return 'unit_w too narrow';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.unit_w, p.unit_h, p.unit_d];
  },
  buildCommands(p) {
    const doorProj = 36;
    const bodyD = p.unit_d - doorProj;
    const yBodyC = p.unit_d / 2 - bodyD / 2;
    const yFront = yBodyC - bodyD / 2;
    const zDrum = p.unit_h * 0.45;
    const drumOd = Math.min(p.unit_w * 0.72, p.unit_h * 0.54);
    const washerBody = pbrLook('ApplianceGraphite', '#525A63', { metallic: 0.55, roughness: 0.34 });

    const cmds = [
      // Main washer/dryer cabinet resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.unit_w,
          width: bodyD,
          height: p.unit_h,
          center: [0, yBodyC, p.unit_h / 2],
          name: 'LaundryChassis',
        },
      },
      // Chrome circular front porthole bezel (extends cleanly to -unit_d/2!)
      {
        command: 'solid.cylinder',
        params: {
          diameter: drumOd,
          height: doorProj,
          base: [0, -p.unit_d / 2, zDrum],
          axis: 'Y',
          operation: 'new_body',
          name: 'PortholeChromeRing',
        },
      },
      // Dark tinted porthole glass disk inside bezel
      {
        command: 'solid.cylinder',
        params: {
          diameter: drumOd - 72,
          height: doorProj + 2,
          base: [0, -p.unit_d / 2 - 1, zDrum],
          axis: 'Y',
          operation: 'new_body',
          name: 'PortholeGlass',
        },
      },
      // Upper control fascia bar + rotary cycle selector dial
      {
        command: 'solid.box',
        params: {
          length: p.unit_w - 20,
          width: 12,
          height: 110,
          center: [0, yFront - 6, p.unit_h - 68],
          operation: 'new_body',
          name: 'ControlFascia',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 64,
          height: 26,
          base: [0, yFront - 28, p.unit_h - 68],
          axis: 'Y',
          operation: 'new_body',
          name: 'CycleDial',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...washerBody } },
      { command: 'appearance.assign', params: { bodies: ['Body2', 'Body5'], ...CHROME } },
      { command: 'appearance.assign', params: { bodies: ['Body3', 'Body4'], ...DARK_GLASS } },
    ];
    return cmds;
  },
  variants: [
    {
      slug: 'appliance-frontload-washer-686',
      name: '27″ High-Efficiency Front-Load Graphite Washer/Dryer Unit',
      params: { unit_w: 686, unit_h: 991, unit_d: 768 },
    },
  ],
});

export const millworkStairFlightRecipe = Object.freeze({
  id: 'millwork-stair-flight',
  trade: 'fixtures',
  category: 'Stairs & Millwork',
  codeRef: 'IRC R311.7 (7-1/2" Max Rise / 10" Min Run Oak Stair Flight)',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 75, maxTris: 2200 },
  parameterSchema: {
    stair_w: { type: 'number', min: 914, max: 1400, unit: 'mm' },
    risers: { type: 'integer', min: 6, max: 14, unit: '' },
    rise_mm: { type: 'number', min: 170, max: 196, unit: 'mm' },
    run_mm: { type: 'number', min: 254, max: 292, unit: 'mm' },
  },
  validate(p) {
    if (p.rise_mm > 197) return 'IRC R311.7.5.1 max riser height is 196.8 mm (7-3/4")';
    return null;
  },
  expectedDimensionsMm(p) {
    const totalRun = p.risers * p.run_mm;
    const totalRise = p.risers * p.rise_mm;
    return [p.stair_w, totalRise + 914, totalRun];
  },
  buildCommands(p) {
    const totalRun = p.risers * p.run_mm;
    const totalRise = p.risers * p.rise_mm;
    const railH = 914; // 36" residential guardrail height per IRC R311.7.8
    const treadT = 32;
    const stringerT = 38;
    const yStart = -totalRun / 2; // Bottom step at front (-Y -> +Z Three.js), ascends toward +Y!

    const cmds = [];
    const oakBodies = [];
    const whiteBodies = [];
    const ironBodies = [];
    let idx = 1;

    // Stepped risers + overhanging solid white-oak bullnose treads resting cleanly on z = 0
    for (let s = 0; s < p.risers; s += 1) {
      const zStepTop = (s + 1) * p.rise_mm;
      const yStepStart = yStart + s * p.run_mm;
      // Vertical painted riser
      cmds.push({
        command: 'solid.box',
        params: {
          length: p.stair_w - 2 * stringerT,
          width: 20,
          height: p.rise_mm,
          center: [0, yStepStart + 24, s * p.rise_mm + p.rise_mm / 2],
          ...(idx === 1 ? {} : { operation: 'new_body' }),
          name: `Riser${s + 1}`,
        },
      });
      whiteBodies.push(`Body${idx++}`);

      // Solid white-oak tread board with 24 mm front nosing overhanging the inset riser
      cmds.push({
        command: 'solid.box',
        params: {
          length: p.stair_w - 2 * stringerT + 8,
          width: p.run_mm,
          height: treadT,
          center: [0, yStepStart + p.run_mm / 2, zStepTop - treadT / 2],
          operation: 'new_body',
          name: `OakTread${s + 1}`,
        },
      });
      oakBodies.push(`Body${idx++}`);
    }

    // Left & right continuous sloped carriage stringer skirt boards (extruded along X)
    const yEnd = totalRun / 2;
    for (const [xOrigin, tag] of [
      [-p.stair_w / 2, 'L'],
      [p.stair_w / 2 - stringerT, 'R'],
    ]) {
      const sk = `StringerSk${tag}`;
      cmds.push(
        {
          command: 'sketch.create',
          params: { plane: { origin: [xOrigin, 0, 0], x_dir: [0, 1, 0], y_dir: [0, 0, 1] }, name: sk },
        },
        {
          command: 'sketch.line',
          params: {
            points: [
              [yStart, 0],
              [yStart + p.run_mm, 0],
              [yEnd, totalRise - p.rise_mm],
              [yEnd, totalRise],
              [yStart, p.rise_mm],
            ],
            closed: true,
          },
        },
        { command: 'sketch.finish', params: {} },
        {
          command: 'solid.extrude',
          params: { sketch: sk, distance: stringerT, operation: 'new_body', name: `StairStringer${tag}` },
        },
      );
      whiteBodies.push(`Body${idx++}`);
    }

    // Bottom & top square oak newel posts on right side + sloped oak handrail + matte-black balusters
    const xRail = p.stair_w / 2 - 44;
    cmds.push(
      {
        command: 'solid.box',
        params: {
          length: 88,
          width: 88,
          height: railH + p.rise_mm,
          center: [xRail, yStart + 44, (railH + p.rise_mm) / 2],
          operation: 'new_body',
          name: 'BottomNewel',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 88,
          width: 88,
          height: railH,
          center: [xRail, yEnd - 44, totalRise + railH / 2],
          operation: 'new_body',
          name: 'TopNewel',
        },
      },
    );
    oakBodies.push(`Body${idx}`, `Body${idx + 1}`);
    idx += 2;

    // Sloped oak handrail connecting bottom newel to top newel
    cmds.push(
      {
        command: 'sketch.create',
        params: { plane: { origin: [xRail - 30, 0, 0], x_dir: [0, 1, 0], y_dir: [0, 0, 1] }, name: 'HandrailSk' },
      },
      {
        command: 'sketch.line',
        params: {
          points: [
            [yStart + 44, p.rise_mm + railH - 42],
            [yEnd - 44, totalRise + railH - 42],
            [yEnd - 44, totalRise + railH],
            [yStart + 44, p.rise_mm + railH],
          ],
          closed: true,
        },
      },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: { sketch: 'HandrailSk', distance: 60, operation: 'new_body', name: 'OakHandrail' },
      },
    );
    oakBodies.push(`Body${idx++}`);

    // Vertical wrought-iron balusters on every interior tread
    for (let s = 1; s < p.risers - 1; s += 1) {
      const bz = (s + 1) * p.rise_mm;
      const by = yStart + (s + 0.5) * p.run_mm;
      cmds.push({
        command: 'solid.box',
        params: {
          length: 14,
          width: 14,
          height: railH - 30,
          center: [xRail, by, bz + (railH - 30) / 2],
          operation: 'new_body',
          name: `Baluster${s}`,
        },
      });
      ironBodies.push(`Body${idx++}`);
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: oakBodies, ...OAK_TREAD } },
      { command: 'appearance.assign', params: { bodies: whiteBodies, ...CAB_WHITE } },
      { command: 'appearance.assign', params: { bodies: ironBodies, ...IRON_BLACK } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'millwork-stair-flight-1067x10r',
      name: '42″ Wide 10-Riser White-Oak Straight Stair Flight w/ Iron Balusters',
      params: { stair_w: 1067, risers: 10, rise_mm: 184, run_mm: 267 },
    },
  ],
});

export const FIXTURES_RECIPES = Object.freeze([
  cabinetBaseShakerRecipe,
  cabinetWallShakerRecipe,
  cabinetVanitySinkRecipe,
  fixtureKitchenSinkRecipe,
  fixtureToiletRecipe,
  fixtureAlcoveBathtubRecipe,
  fixtureWalkinShowerRecipe,
  fixtureWaterHeaterRecipe,
  applianceRangeRecipe,
  applianceFrenchFridgeRecipe,
  applianceWasherDryerRecipe,
  millworkStairFlightRecipe,
]);
