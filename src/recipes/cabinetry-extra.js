/**
 * @module recipes/cabinetry-extra
 * @description 4 Real-World Kitchen & Bath Cabinetry parametric B-rep families:
 *   1. `cabinet-tall-pantry`          — 84"–96" Tall Pantry / Linen Utility Cabinet w/ Shaker Doors & Crown
 *   2. `cabinet-drawer-base`          — 3-Drawer / 4-Drawer Stack Base Cabinet w/ Quartz Top & Bar Pulls
 *   3. `cabinet-sink-base-farmhouse`  — 30"–42" Sink Base Cabinet (Undermount / Apron-Front) w/ False Tilt-Out & Twin Doors
 *   4. `cabinet-kitchen-island`       — 60"–96" Multi-Bay Kitchen Island w/ Overhang Quartz Top & 3-Bay Shaker Fronts
 *
 * Coordinate convention: SolidCraft +Z = Three.js +Y (up, rests on z = 0);
 * SolidCraft -Y = Three.js +Z (front face toward studio camera); strictly symmetric in X and Y.
 */

import { pbrLook } from '../schema.js';

const CAB_WHITE = pbrLook('CabinetShakerWhite', '#F1EFE9', { metallic: 0.0, roughness: 0.36 });
const CAB_NAVY = pbrLook('CabinetSlateNavy', '#2D4157', { metallic: 0.0, roughness: 0.40 });
const CAB_RECESS = pbrLook('CabinetRecessShadow', '#DFDDD6', { metallic: 0.0, roughness: 0.44 });
const CAB_NAVY_RECESS = pbrLook('CabinetNavyRecess', '#233447', { metallic: 0.0, roughness: 0.46 });
const QUARTZ_TOP = pbrLook('WhiteQuartzTop', '#ECECE8', { metallic: 0.04, roughness: 0.16 });
const HW_BLACK = pbrLook('MatteBlackHardware', '#23262B', { metallic: 0.72, roughness: 0.42 });
const HW_BRASS = pbrLook('BrushedBrassHardware', '#CFA244', { metallic: 0.90, roughness: 0.26 });

export const cabinetTallPantryRecipe = Object.freeze({
  id: 'cabinet-tall-pantry',
  trade: 'fixtures',
  category: 'Kitchen Cabinets',
  codeRef: 'KCMA A161.1 (Tall Utility & Pantry Shaker Cabinet)',
  mode: 'rebuild',
  defaultChordMm: 0.8,
  budgets: { maxKb: 65, maxTris: 1600 },
  parameterSchema: {
    cab_w: { type: 'number', min: 450, max: 960, unit: 'mm' },
    cab_h: { type: 'number', min: 2050, max: 2450, unit: 'mm' },
    cab_d: { type: 'number', min: 560, max: 660, unit: 'mm' },
  },
  validate(p) {
    if (p.cab_w < 450) return 'cab_w must be >= 450 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.cab_w, p.cab_h, p.cab_d];
  },
  buildCommands(p) {
    const kickH = 102;
    const crownH = 54;
    const bodyH = p.cab_h - kickH - crownH;
    const boxD = p.cab_d - 32;
    const yBoxC = p.cab_d / 2 - boxD / 2;
    const yFront = yBoxC - boxD / 2;
    const doorT = 18;
    const doors = p.cab_w >= 600 ? 2 : 1;
    const lowerDoorH = Math.round(bodyH * 0.44);
    const upperDoorH = bodyH - lowerDoorH - 12;

    const cmds = [
      // Recessed toe-kick plinth resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.cab_w - 6,
          width: boxD - 76,
          height: kickH,
          center: [0, p.cab_d / 2 - (boxD - 76) / 2, kickH / 2],
          name: 'ToeKickPlinth',
        },
      },
      // Tall carcass box
      {
        command: 'solid.box',
        params: {
          length: p.cab_w,
          width: boxD,
          height: bodyH,
          center: [0, yBoxC, kickH + bodyH / 2],
          operation: 'new_body',
          name: 'PantryCarcass',
        },
      },
      // Top crown molding cap
      {
        command: 'solid.box',
        params: {
          length: p.cab_w,
          width: p.cab_d,
          height: crownH,
          center: [0, 0, p.cab_h - crownH / 2],
          operation: 'new_body',
          name: 'CrownMoldingCap',
        },
      },
    ];

    const whiteBodies = ['Body1', 'Body2', 'Body3'];
    const recessBodies = [];
    const hwBodies = [];
    let idx = 4;

    const addDoorTier = (zBase, tierH, pullZ) => {
      const doorW = doors === 2 ? p.cab_w / 2 - 4 : p.cab_w - 6;
      for (let i = 0; i < doors; i++) {
        const cx = doors === 2 ? (i === 0 ? -p.cab_w / 4 : p.cab_w / 4) : 0;
        const pullX = doors === 2 ? (i === 0 ? -24 : 24) : p.cab_w / 2 - 36;
        cmds.push(
          {
            command: 'solid.box',
            params: {
              length: doorW,
              width: doorT,
              height: tierH,
              center: [cx, yFront - doorT / 2, zBase + tierH / 2],
              operation: 'new_body',
              name: `Door_${idx}`,
            },
          },
          {
            command: 'solid.box',
            params: {
              length: Math.max(80, doorW - 96),
              width: 5,
              height: Math.max(120, tierH - 96),
              center: [cx, yFront - doorT - 2.5, zBase + tierH / 2],
              operation: 'new_body',
              name: `Recess_${idx + 1}`,
            },
          },
          {
            command: 'solid.box',
            params: {
              length: 12,
              width: 14,
              height: 152,
              center: [pullX, yFront - doorT - 7, pullZ],
              operation: 'new_body',
              name: `Pull_${idx + 2}`,
            },
          },
        );
        whiteBodies.push(`Body${idx}`);
        recessBodies.push(`Body${idx + 1}`);
        hwBodies.push(`Body${idx + 2}`);
        idx += 3;
      }
    };

    addDoorTier(kickH + 4, lowerDoorH, kickH + lowerDoorH - 110);
    addDoorTier(kickH + lowerDoorH + 10, upperDoorH, kickH + lowerDoorH + 125);

    cmds.push(
      { command: 'appearance.assign', params: { bodies: whiteBodies, ...CAB_WHITE } },
      { command: 'appearance.assign', params: { bodies: recessBodies, ...CAB_RECESS } },
      { command: 'appearance.assign', params: { bodies: hwBodies, ...HW_BLACK } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'cabinet-pantry-762x2134',
      name: '30″ × 84″ Shaker Tall Kitchen Pantry Cabinet (WP3084)',
      params: { cab_w: 762, cab_h: 2134, cab_d: 610 },
    },
  ],
});

export const cabinetDrawerBaseRecipe = Object.freeze({
  id: 'cabinet-drawer-base',
  trade: 'fixtures',
  category: 'Kitchen Cabinets',
  codeRef: 'KCMA A161.1 (3-Drawer / 4-Drawer Base Stack Cabinet)',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 60, maxTris: 1500 },
  parameterSchema: {
    cab_w: { type: 'number', min: 380, max: 960, unit: 'mm' },
    cab_h: { type: 'number', min: 850, max: 960, unit: 'mm' },
    cab_d: { type: 'number', min: 560, max: 660, unit: 'mm' },
    drawer_count: { type: 'integer', min: 3, max: 4, unit: 'none' },
  },
  validate(p) {
    if (!Number.isInteger(p.drawer_count) || p.drawer_count < 3 || p.drawer_count > 4) {
      return 'drawer_count must be an integer 3 or 4';
    }
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.cab_w, p.cab_h, p.cab_d];
  },
  buildCommands(p) {
    const topT = 30;
    const kickH = 102;
    const bodyH = p.cab_h - topT - kickH;
    const boxD = p.cab_d - 34;
    const yBoxC = p.cab_d / 2 - boxD / 2;
    const yFront = yBoxC - boxD / 2;
    const doorT = 18;
    const count = Math.round(p.drawer_count || 3);

    const cmds = [
      {
        command: 'solid.box',
        params: {
          length: p.cab_w - 6,
          width: boxD - 76,
          height: kickH,
          center: [0, p.cab_d / 2 - (boxD - 76) / 2, kickH / 2],
          name: 'ToeKickPlinth',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.cab_w,
          width: boxD,
          height: bodyH,
          center: [0, yBoxC, kickH + bodyH / 2],
          operation: 'new_body',
          name: 'DrawerCarcass',
        },
      },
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

    // Top shallow cutlery drawer + equal lower pot/pan drawers
    const topH = count === 4 ? 140 : 156;
    const remH = bodyH - topH - (count + 1) * 5;
    const lowerCount = count - 1;
    const lowerH = remH / lowerCount;

    let zCursor = kickH + 5;
    const heights = [...Array(lowerCount).fill(lowerH), topH];
    for (const dh of heights) {
      const zC = zCursor + dh / 2;
      cmds.push(
        {
          command: 'solid.box',
          params: {
            length: p.cab_w - 6,
            width: doorT,
            height: dh,
            center: [0, yFront - doorT / 2, zC],
            operation: 'new_body',
            name: `DrawerFace_${idx}`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: Math.max(90, p.cab_w - 102),
            width: 5,
            height: Math.max(40, dh - 64),
            center: [0, yFront - doorT - 2.5, zC],
            operation: 'new_body',
            name: `DrawerRecess_${idx + 1}`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: Math.min(200, Math.max(120, p.cab_w * 0.28)),
            width: 14,
            height: 12,
            center: [0, yFront - doorT - 7, zC],
            operation: 'new_body',
            name: `DrawerPull_${idx + 2}`,
          },
        },
      );
      whiteBodies.push(`Body${idx}`);
      recessBodies.push(`Body${idx + 1}`);
      hwBodies.push(`Body${idx + 2}`);
      idx += 3;
      zCursor += dh + 5;
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: whiteBodies, ...CAB_WHITE } },
      { command: 'appearance.assign', params: { bodies: ['Body3'], ...QUARTZ_TOP } },
      { command: 'appearance.assign', params: { bodies: recessBodies, ...CAB_RECESS } },
      { command: 'appearance.assign', params: { bodies: hwBodies, ...HW_BLACK } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'cabinet-drawer-base-762',
      name: '30″ 3-Drawer Shaker Base Cabinet w/ Quartz Top (DB30)',
      params: { cab_w: 762, cab_h: 914, cab_d: 635, drawer_count: 3 },
    },
  ],
});

export const cabinetSinkBaseFarmhouseRecipe = Object.freeze({
  id: 'cabinet-sink-base-farmhouse',
  trade: 'fixtures',
  category: 'Kitchen Cabinets',
  codeRef: 'KCMA A161.1 (Kitchen Sink Base Cabinet SB30–SB42)',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 60, maxTris: 1500 },
  parameterSchema: {
    cab_w: { type: 'number', min: 760, max: 1120, unit: 'mm' },
    cab_h: { type: 'number', min: 850, max: 960, unit: 'mm' },
    cab_d: { type: 'number', min: 560, max: 660, unit: 'mm' },
  },
  validate(p) {
    if (p.cab_w < 760) return 'cab_w must be >= 760 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.cab_w, p.cab_h, p.cab_d];
  },
  buildCommands(p) {
    const topT = 30;
    const kickH = 102;
    const bodyH = p.cab_h - topT - kickH;
    const boxD = p.cab_d - 34;
    const yBoxC = p.cab_d / 2 - boxD / 2;
    const yFront = yBoxC - boxD / 2;
    const doorT = 18;
    const apronH = 210;
    const doorH = bodyH - apronH - 12;
    const doorW = p.cab_w / 2 - 5;

    const cmds = [
      {
        command: 'solid.box',
        params: {
          length: p.cab_w - 6,
          width: boxD - 76,
          height: kickH,
          center: [0, p.cab_d / 2 - (boxD - 76) / 2, kickH / 2],
          name: 'ToeKickPlinth',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.cab_w,
          width: boxD,
          height: bodyH,
          center: [0, yBoxC, kickH + bodyH / 2],
          operation: 'new_body',
          name: 'SinkBaseCarcass',
        },
      },
      // Quartz counter surround rails on left/right/back + apron-front false tilt-out panel
      {
        command: 'solid.box',
        params: {
          length: p.cab_w,
          width: p.cab_d,
          height: topT,
          center: [0, 0, p.cab_h - topT / 2],
          operation: 'new_body',
          name: 'CounterSurround',
        },
      },
      // Upper porcelain apron-front panel / tilt-out tray front (seats flush against CounterSurround)
      {
        command: 'solid.box',
        params: {
          length: p.cab_w - 16,
          width: doorT + 8,
          height: apronH + 2,
          center: [0, yFront - (doorT + 8) / 2, kickH + doorH + 10 + (apronH + 2) / 2],
          operation: 'new_body',
          name: 'ApronSinkFront',
        },
      },
    ];

    const whiteBodies = ['Body1', 'Body2'];
    const recessBodies = [];
    const hwBodies = [];
    let idx = 5;

    for (let i = 0; i < 2; i++) {
      const cx = i === 0 ? -p.cab_w / 4 : p.cab_w / 4;
      const pullX = i === 0 ? -26 : 26;
      cmds.push(
        {
          command: 'solid.box',
          params: {
            length: doorW,
            width: doorT,
            height: doorH,
            center: [cx, yFront - doorT / 2, kickH + 4 + doorH / 2],
            operation: 'new_body',
            name: `Door_${idx}`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: Math.max(80, doorW - 92),
            width: 5,
            height: Math.max(100, doorH - 92),
            center: [cx, yFront - doorT - 2.5, kickH + 4 + doorH / 2],
            operation: 'new_body',
            name: `Recess_${idx + 1}`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: 12,
            width: 14,
            height: 128,
            center: [pullX, yFront - doorT - 7, kickH + doorH - 76],
            operation: 'new_body',
            name: `Pull_${idx + 2}`,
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
      { command: 'appearance.assign', params: { bodies: ['Body3', 'Body4'], ...QUARTZ_TOP } },
      { command: 'appearance.assign', params: { bodies: recessBodies, ...CAB_RECESS } },
      { command: 'appearance.assign', params: { bodies: hwBodies, ...HW_BRASS } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'cabinet-sink-base-914',
      name: '36″ Apron-Front / Undermount Shaker Sink Base Cabinet (SB36)',
      params: { cab_w: 914, cab_h: 914, cab_d: 635 },
    },
  ],
});

export const cabinetKitchenIslandRecipe = Object.freeze({
  id: 'cabinet-kitchen-island',
  trade: 'fixtures',
  category: 'Kitchen Cabinets',
  codeRef: 'KCMA A161.1 / NSI (Multi-Bay Kitchen Island w/ Seating Overhang)',
  mode: 'rebuild',
  defaultChordMm: 0.9,
  budgets: { maxKb: 75, maxTris: 2200 },
  parameterSchema: {
    island_w: { type: 'number', min: 1500, max: 2500, unit: 'mm' },
    island_h: { type: 'number', min: 880, max: 940, unit: 'mm' },
    island_d: { type: 'number', min: 880, max: 1120, unit: 'mm' },
  },
  validate(p) {
    if (p.island_w < 1500) return 'island_w must be >= 1500 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.island_w, p.island_h, p.island_d];
  },
  buildCommands(p) {
    const topT = 32;
    const kickH = 102;
    const bodyH = p.island_h - topT - kickH;
    // Leave 260 mm seating overhang on rear (+Y), keep shaker bays flush on front (-Y)
    const overhangY = 260;
    const boxD = p.island_d - overhangY - 32;
    const yBoxC = -overhangY / 2 + 16;
    const yFront = yBoxC - boxD / 2;
    const doorT = 18;
    const bays = 3;
    const bayW = (p.island_w - 36) / bays;
    const drawerH = 152;
    const doorH = bodyH - drawerH - 14;

    const cmds = [
      // Recessed toe-kick plinth
      {
        command: 'solid.box',
        params: {
          length: p.island_w - 48,
          width: boxD - 60,
          height: kickH,
          center: [0, yBoxC, kickH / 2],
          name: 'IslandToeKick',
        },
      },
      // Navy shaker island carcass
      {
        command: 'solid.box',
        params: {
          length: p.island_w - 24,
          width: boxD,
          height: bodyH,
          center: [0, yBoxC, kickH + bodyH / 2],
          operation: 'new_body',
          name: 'IslandCarcass',
        },
      },
      // Full overhanging 3cm quartz waterfall-ready slab top
      {
        command: 'solid.box',
        params: {
          length: p.island_w,
          width: p.island_d,
          height: topT,
          center: [0, 0, p.island_h - topT / 2],
          operation: 'new_body',
          name: 'IslandQuartzTop',
        },
      },
    ];

    const navyBodies = ['Body1', 'Body2'];
    const recessBodies = [];
    const hwBodies = [];
    let idx = 4;

    for (let b = 0; b < bays; b++) {
      const bx = -(p.island_w - 36) / 2 + (b + 0.5) * bayW;
      // Upper drawer
      cmds.push(
        {
          command: 'solid.box',
          params: {
            length: bayW - 8,
            width: doorT,
            height: drawerH,
            center: [bx, yFront - doorT / 2, kickH + bodyH - drawerH / 2 - 4],
            operation: 'new_body',
            name: `IslandDrawer_${idx}`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: 140,
            width: 14,
            height: 12,
            center: [bx, yFront - doorT - 7, kickH + bodyH - drawerH / 2 - 4],
            operation: 'new_body',
            name: `DrawerPull_${idx + 1}`,
          },
        },
        // Lower shaker door + recessed panel + brass pull
        {
          command: 'solid.box',
          params: {
            length: bayW - 8,
            width: doorT,
            height: doorH,
            center: [bx, yFront - doorT / 2, kickH + 4 + doorH / 2],
            operation: 'new_body',
            name: `IslandDoor_${idx + 2}`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: Math.max(100, bayW - 96),
            width: 5,
            height: Math.max(120, doorH - 96),
            center: [bx, yFront - doorT - 2.5, kickH + 4 + doorH / 2],
            operation: 'new_body',
            name: `IslandRecess_${idx + 3}`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: 12,
            width: 14,
            height: 128,
            center: [bx + bayW / 2 - 38, yFront - doorT - 7, kickH + doorH - 72],
            operation: 'new_body',
            name: `DoorPull_${idx + 4}`,
          },
        },
      );
      navyBodies.push(`Body${idx}`, `Body${idx + 2}`);
      recessBodies.push(`Body${idx + 3}`);
      hwBodies.push(`Body${idx + 1}`, `Body${idx + 4}`);
      idx += 5;
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: navyBodies, ...CAB_NAVY } },
      { command: 'appearance.assign', params: { bodies: ['Body3'], ...QUARTZ_TOP } },
      { command: 'appearance.assign', params: { bodies: recessBodies, ...CAB_NAVY_RECESS } },
      { command: 'appearance.assign', params: { bodies: hwBodies, ...HW_BRASS } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'cabinet-kitchen-island-1829',
      name: '72″ 3-Bay Shaker Kitchen Island w/ Quartz Overhang Top',
      params: { island_w: 1829, island_h: 914, island_d: 965 },
    },
  ],
});

export const CABINETRY_EXTRA_RECIPES = Object.freeze([
  cabinetTallPantryRecipe,
  cabinetDrawerBaseRecipe,
  cabinetSinkBaseFarmhouseRecipe,
  cabinetKitchenIslandRecipe,
]);
