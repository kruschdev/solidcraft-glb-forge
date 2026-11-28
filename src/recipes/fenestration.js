/**
 * @module recipes/fenestration
 * @description 12 Parametric B-rep Windows & Doors for Pascal Editor architectural modeling:
 * Windows (6):
 * - `window-double-hung`: 6-over-6 residential double-hung window w/ sloped sill & check-rail lock
 * - `window-casement-crank`: Twin aluminum-clad bronze casement window w/ center mullion & crank handles
 * - `window-picture-fixed`: Large picture window w/ 3-lite divided upper transom & brickmould trim
 * - `window-awning-hopper`: Top-hung awning clerestory window w/ outward-pivoted B-rep sash
 * - `window-horizontal-slider`: Dual-track horizontal gliding slider window w/ offset sashes & lock
 * - `window-bay-3lite`: 3-lite projecting architectural bay window w/ angled 30-deg side sashes & metal roof cap
 * Doors (6):
 * - `door-craftsman-entry`: Exterior Craftsman entry door w/ 3-lite glass, dentil shelf, lower panels & brass hardware
 * - `door-french-double`: Double 10-lite true divided French doors w/ astragal & satin-brass levers
 * - `door-sliding-patio`: 6-ft thermally-broken dark bronze sliding glass patio door w/ offset active panel
 * - `door-interior-6panel`: Prehung Colonial 6-panel interior door w/ casing, nickel lever & 3 mortise hinges
 * - `door-sliding-barn`: Rustic Z-brace knotty-alder sliding barn door w/ wrought-iron track & roller hangers
 * - `door-garage-sectional`: 8x7 insulated sectional carriage garage door w/ 4 top transom lites & strap hinges
 */

import { pbrLook } from '../schema.js';

const GLASS_BLUE = pbrLook('LowEArchGlass', '#7CA6C0', { metallic: 0.18, roughness: 0.08 });
const WHITE_TRIM = pbrLook('PrimedWhiteWood', '#F2F0EA', { metallic: 0.0, roughness: 0.44 });
const BRONZE_CLAD = pbrLook('ArchBronzeClad', '#2E3138', { metallic: 0.55, roughness: 0.36 });
const BRASS_HW = pbrLook('SatinBrassHardware', '#CFA244', { metallic: 0.90, roughness: 0.24 });
const NICKEL_HW = pbrLook('SatinNickelHardware', '#C2CBD4', { metallic: 0.88, roughness: 0.26 });
const IRON_BLACK = pbrLook('WroughtIronBlack', '#22262E', { metallic: 0.72, roughness: 0.44 });

/**
 * Helper to build a 4-member rectangular frame (left/right jambs + head + sill) around an opening.
 */
function rectFrameBoxes({
  prefix,
  w,
  h,
  d,
  memberT,
  yCenter,
  zBottom,
  startBodyIdx,
  operationFirst = 'new_body',
}) {
  const innerH = h - 2 * memberT;
  const cmds = [
    {
      command: 'solid.box',
      params: {
        length: w,
        width: d,
        height: memberT,
        center: [0, yCenter, zBottom + memberT / 2],
        ...(operationFirst ? { operation: operationFirst } : {}),
        name: `${prefix}Bottom`,
      },
    },
    {
      command: 'solid.box',
      params: {
        length: w,
        width: d,
        height: memberT,
        center: [0, yCenter, zBottom + h - memberT / 2],
        operation: 'new_body',
        name: `${prefix}Top`,
      },
    },
    {
      command: 'solid.box',
      params: {
        length: memberT,
        width: d,
        height: innerH,
        center: [-(w / 2 - memberT / 2), yCenter, zBottom + h / 2],
        operation: 'new_body',
        name: `${prefix}Left`,
      },
    },
    {
      command: 'solid.box',
      params: {
        length: memberT,
        width: d,
        height: innerH,
        center: [w / 2 - memberT / 2, yCenter, zBottom + h / 2],
        operation: 'new_body',
        name: `${prefix}Right`,
      },
    },
  ];
  const bodies = [
    `Body${startBodyIdx}`,
    `Body${startBodyIdx + 1}`,
    `Body${startBodyIdx + 2}`,
    `Body${startBodyIdx + 3}`,
  ];
  return { cmds, bodies, nextIdx: startBodyIdx + 4 };
}

export const windowDoubleHungRecipe = Object.freeze({
  id: 'window-double-hung',
  trade: 'fenestration',
  category: 'Windows',
  codeRef: 'IRC R308 / AAMA 101 (Double-Hung)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 65, maxTris: 1600 },
  parameterSchema: {
    win_w: { type: 'number', min: 600, max: 1400, unit: 'mm' },
    win_h: { type: 'number', min: 900, max: 1800, unit: 'mm' },
    jamb_d: { type: 'number', min: 100, max: 180, unit: 'mm' },
  },
  validate(p) {
    if (p.win_w < 550) return 'win_w too narrow for double-hung sashes';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.win_w + 80, p.win_h + 70, p.jamb_d + 28];
  },
  buildCommands(p) {
    const casingW = 40;
    const sillH = 30;
    const totalW = p.win_w + 2 * casingW;
    const totalH = p.win_h + casingW + sillH;
    const totalD = p.jamb_d + 28;
    const yJamb = totalD / 2 - p.jamb_d / 2;
    const yCasing = -totalD / 2 + 14;
    const jambT = 32;

    const cmds = [];
    const whiteBodies = [];
    const glassBodies = [];
    let idx = 1;

    // Projecting exterior sill resting on z = 0
    cmds.push({
      command: 'solid.box',
      params: {
        length: totalW,
        width: totalD,
        height: sillH,
        center: [0, 0, sillH / 2],
        name: 'WindowSill',
      },
    });
    whiteBodies.push(`Body${idx++}`);

    // Outer jamb box (4 members)
    const jamb = rectFrameBoxes({
      prefix: 'Jamb',
      w: p.win_w,
      h: p.win_h,
      d: p.jamb_d,
      memberT: jambT,
      yCenter: yJamb,
      zBottom: sillH,
      startBodyIdx: idx,
    });
    cmds.push(...jamb.cmds);
    whiteBodies.push(...jamb.bodies);
    idx = jamb.nextIdx;

    // Exterior front casing trim (left, right, head)
    cmds.push(
      {
        command: 'solid.box',
        params: {
          length: totalW,
          width: 24,
          height: casingW,
          center: [0, yCasing + 2, sillH + p.win_h + casingW / 2],
          operation: 'new_body',
          name: 'HeadCasing',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: casingW,
          width: 20,
          height: p.win_h,
          center: [-(p.win_w / 2 + casingW / 2), yCasing + 4, sillH + p.win_h / 2],
          operation: 'new_body',
          name: 'LeftCasing',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: casingW,
          width: 20,
          height: p.win_h,
          center: [p.win_w / 2 + casingW / 2, yCasing + 4, sillH + p.win_h / 2],
          operation: 'new_body',
          name: 'RightCasing',
        },
      },
    );
    whiteBodies.push(`Body${idx}`, `Body${idx + 1}`, `Body${idx + 2}`);
    idx += 3;

    // Upper outer sash & lower inner sash (stepped depth for authentic double-hung offset)
    const sashW = p.win_w - 2 * jambT;
    const sashH = (p.win_h - 2 * jambT) / 2 + 12;
    const sashT = 30;
    const yUpper = yJamb - 18;
    const yLower = yJamb + 16;

    const upper = rectFrameBoxes({
      prefix: 'UpperSash',
      w: sashW,
      h: sashH,
      d: 26,
      memberT: sashT,
      yCenter: yUpper,
      zBottom: sillH + p.win_h - jambT - sashH,
      startBodyIdx: idx,
    });
    cmds.push(...upper.cmds);
    whiteBodies.push(...upper.bodies);
    idx = upper.nextIdx;

    const lower = rectFrameBoxes({
      prefix: 'LowerSash',
      w: sashW,
      h: sashH,
      d: 26,
      memberT: sashT,
      yCenter: yLower,
      zBottom: sillH + jambT,
      startBodyIdx: idx,
    });
    cmds.push(...lower.cmds);
    whiteBodies.push(...lower.bodies);
    idx = lower.nextIdx;

    // Upper & lower glass lites
    const liteW = sashW - 2 * sashT + 4;
    const liteH = sashH - 2 * sashT + 4;
    const zUpperMid = sillH + p.win_h - jambT - sashH / 2;
    const zLowerMid = sillH + jambT + sashH / 2;
    cmds.push(
      {
        command: 'solid.box',
        params: {
          length: liteW,
          width: 8,
          height: liteH,
          center: [0, yUpper, zUpperMid],
          operation: 'new_body',
          name: 'UpperGlass',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: liteW,
          width: 8,
          height: liteH,
          center: [0, yLower, zLowerMid],
          operation: 'new_body',
          name: 'LowerGlass',
        },
      },
    );
    glassBodies.push(`Body${idx}`, `Body${idx + 1}`);
    idx += 2;

    // 6-over-6 muntin bars (2 vertical + 1 horizontal per sash)
    for (const [yc, zc, tag] of [
      [yUpper, zUpperMid, 'U'],
      [yLower, zLowerMid, 'L'],
    ]) {
      cmds.push(
        {
          command: 'solid.box',
          params: {
            length: 14,
            width: 14,
            height: liteH,
            center: [-liteW / 6, yc, zc],
            operation: 'new_body',
            name: `Muntin${tag}V1`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: 14,
            width: 14,
            height: liteH,
            center: [liteW / 6, yc, zc],
            operation: 'new_body',
            name: `Muntin${tag}V2`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: liteW,
            width: 14,
            height: 14,
            center: [0, yc, zc],
            operation: 'new_body',
            name: `Muntin${tag}H`,
          },
        },
      );
      whiteBodies.push(`Body${idx}`, `Body${idx + 1}`, `Body${idx + 2}`);
      idx += 3;
    }

    // Brass check-rail sash lock on meeting rail
    cmds.push({
      command: 'solid.box',
      params: {
        length: 54,
        width: 18,
        height: 14,
        center: [0, yLower - 10, sillH + p.win_h / 2 + 12],
        operation: 'new_body',
        name: 'SashLock',
      },
    });
    const hwBody = `Body${idx++}`;

    cmds.push(
      { command: 'appearance.assign', params: { bodies: whiteBodies, ...WHITE_TRIM } },
      { command: 'appearance.assign', params: { bodies: glassBodies, ...GLASS_BLUE } },
      { command: 'appearance.assign', params: { bodies: [hwBody], ...BRASS_HW } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'window-double-hung-900x1350',
      name: '6-over-6 Colonial Double-Hung Window (900×1350 mm)',
      params: { win_w: 900, win_h: 1350, jamb_d: 120 },
    },
  ],
});

export const windowCasementRecipe = Object.freeze({
  id: 'window-casement-crank',
  trade: 'fenestration',
  category: 'Windows',
  codeRef: 'AAMA 101 (Twin Aluminum-Clad Casement)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 60, maxTris: 1400 },
  parameterSchema: {
    win_w: { type: 'number', min: 800, max: 1850, unit: 'mm' },
    win_h: { type: 'number', min: 800, max: 1850, unit: 'mm' },
    frame_d: { type: 'number', min: 100, max: 160, unit: 'mm' },
  },
  validate(p) {
    if (p.win_w < 800) return 'win_w must be at least 800 mm for twin casements';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.win_w, p.win_h, p.frame_d];
  },
  buildCommands(p) {
    const frameT = 40;
    const mullW = 36;
    const sashW = (p.win_w - 2 * frameT - mullW) / 2;
    const sashH = p.win_h - 2 * frameT;
    const sashT = 34;

    const cmds = [];
    const bronzeBodies = [];
    const glassBodies = [];
    let idx = 1;

    const outer = rectFrameBoxes({
      prefix: 'Outer',
      w: p.win_w,
      h: p.win_h,
      d: p.frame_d,
      memberT: frameT,
      yCenter: 0,
      zBottom: 0,
      startBodyIdx: idx,
      operationFirst: null,
    });
    cmds.push(...outer.cmds);
    bronzeBodies.push(...outer.bodies);
    idx = outer.nextIdx;

    // Center structural mullion post
    cmds.push({
      command: 'solid.box',
      params: {
        length: mullW,
        width: p.frame_d - 8,
        height: sashH,
        center: [0, 0, p.win_h / 2],
        operation: 'new_body',
        name: 'CenterMullion',
      },
    });
    bronzeBodies.push(`Body${idx++}`);

    // Left & right casement sashes + glass
    for (const sign of [-1, 1]) {
      const cx = sign * (mullW / 2 + sashW / 2);
      const tag = sign < 0 ? 'L' : 'R';
      cmds.push(
        {
          command: 'solid.box',
          params: {
            length: sashW,
            width: 34,
            height: sashT,
            center: [cx, -12, frameT + sashT / 2],
            operation: 'new_body',
            name: `Sash${tag}Bot`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: sashW,
            width: 34,
            height: sashT,
            center: [cx, -12, p.win_h - frameT - sashT / 2],
            operation: 'new_body',
            name: `Sash${tag}Top`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: sashT,
            width: 34,
            height: sashH - 2 * sashT,
            center: [cx - sashW / 2 + sashT / 2, -12, p.win_h / 2],
            operation: 'new_body',
            name: `Sash${tag}L`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: sashT,
            width: 34,
            height: sashH - 2 * sashT,
            center: [cx + sashW / 2 - sashT / 2, -12, p.win_h / 2],
            operation: 'new_body',
            name: `Sash${tag}R`,
          },
        },
      );
      bronzeBodies.push(`Body${idx}`, `Body${idx + 1}`, `Body${idx + 2}`, `Body${idx + 3}`);
      idx += 4;

      cmds.push({
        command: 'solid.box',
        params: {
          length: sashW - 2 * sashT + 4,
          width: 10,
          height: sashH - 2 * sashT + 4,
          center: [cx, -12, p.win_h / 2],
          operation: 'new_body',
          name: `Glass${tag}`,
        },
      });
      glassBodies.push(`Body${idx++}`);
    }

    // Twin satin-nickel sill crank handles
    const hwBodies = [];
    for (const sign of [-1, 1]) {
      cmds.push({
        command: 'solid.box',
        params: {
          length: 62,
          width: 22,
          height: 16,
          center: [sign * (p.win_w * 0.24), -p.frame_d / 2 + 24, frameT + 14],
          operation: 'new_body',
          name: `Crank${sign < 0 ? 'L' : 'R'}`,
        },
      });
      hwBodies.push(`Body${idx++}`);
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: bronzeBodies, ...BRONZE_CLAD } },
      { command: 'appearance.assign', params: { bodies: glassBodies, ...GLASS_BLUE } },
      { command: 'appearance.assign', params: { bodies: hwBodies, ...NICKEL_HW } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'window-casement-double-1200x1200',
      name: 'Twin Bronze Aluminum-Clad Casement Window (1200×1200 mm)',
      params: { win_w: 1200, win_h: 1200, frame_d: 120 },
    },
  ],
});

export const windowPictureTransomRecipe = Object.freeze({
  id: 'window-picture-fixed',
  trade: 'fenestration',
  category: 'Windows',
  codeRef: 'IRC R308 (Fixed Picture + 3-Lite Transom)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 60, maxTris: 1400 },
  parameterSchema: {
    win_w: { type: 'number', min: 1000, max: 2200, unit: 'mm' },
    win_h: { type: 'number', min: 1100, max: 2000, unit: 'mm' },
    transom_h: { type: 'number', min: 260, max: 520, unit: 'mm' },
    frame_d: { type: 'number', min: 110, max: 180, unit: 'mm' },
  },
  validate(p) {
    if (p.transom_h >= p.win_h * 0.45) return 'transom_h must be less than 45% of win_h';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.win_w, p.win_h, p.frame_d];
  },
  buildCommands(p) {
    const frameT = 48;
    const transomBarH = 44;
    const innerW = p.win_w - 2 * frameT;
    const zTransomBar = p.win_h - frameT - p.transom_h - transomBarH / 2;
    const lowerH = zTransomBar - transomBarH / 2 - frameT;

    const cmds = [];
    const trimBodies = [];
    let idx = 1;

    const outer = rectFrameBoxes({
      prefix: 'PicFrame',
      w: p.win_w,
      h: p.win_h,
      d: p.frame_d,
      memberT: frameT,
      yCenter: 0,
      zBottom: 0,
      startBodyIdx: idx,
      operationFirst: null,
    });
    cmds.push(...outer.cmds);
    trimBodies.push(...outer.bodies);
    idx = outer.nextIdx;

    // Horizontal transom bar + 2 vertical transom mullions dividing upper transom into 3 lites
    cmds.push(
      {
        command: 'solid.box',
        params: {
          length: innerW,
          width: p.frame_d - 16,
          height: transomBarH,
          center: [0, 0, zTransomBar],
          operation: 'new_body',
          name: 'TransomBar',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 24,
          width: 32,
          height: p.transom_h,
          center: [-innerW / 6, -8, p.win_h - frameT - p.transom_h / 2],
          operation: 'new_body',
          name: 'TransomMuntin1',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 24,
          width: 32,
          height: p.transom_h,
          center: [innerW / 6, -8, p.win_h - frameT - p.transom_h / 2],
          operation: 'new_body',
          name: 'TransomMuntin2',
        },
      },
    );
    trimBodies.push(`Body${idx}`, `Body${idx + 1}`, `Body${idx + 2}`);
    idx += 3;

    // Lower unobstructed picture pane + upper transom glass pane
    cmds.push(
      {
        command: 'solid.box',
        params: {
          length: innerW + 4,
          width: 12,
          height: lowerH + 4,
          center: [0, -8, frameT + lowerH / 2],
          operation: 'new_body',
          name: 'PictureGlass',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: innerW + 4,
          width: 12,
          height: p.transom_h + 4,
          center: [0, -8, p.win_h - frameT - p.transom_h / 2],
          operation: 'new_body',
          name: 'TransomGlass',
        },
      },
    );
    const glassBodies = [`Body${idx}`, `Body${idx + 1}`];

    cmds.push(
      { command: 'appearance.assign', params: { bodies: trimBodies, ...WHITE_TRIM } },
      { command: 'appearance.assign', params: { bodies: glassBodies, ...GLASS_BLUE } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'window-picture-transom-1500x1500',
      name: 'Architectural Picture Window w/ 3-Lite Transom (1500×1500 mm)',
      params: { win_w: 1500, win_h: 1500, transom_h: 340, frame_d: 130 },
    },
  ],
});

export const windowAwningRecipe = Object.freeze({
  id: 'window-awning-hopper',
  trade: 'fenestration',
  category: 'Windows',
  codeRef: 'AAMA 101 (Top-Hung Awning Clerestory)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 55, maxTris: 1400 },
  parameterSchema: {
    win_w: { type: 'number', min: 600, max: 1500, unit: 'mm' },
    win_h: { type: 'number', min: 400, max: 900, unit: 'mm' },
    frame_d: { type: 'number', min: 90, max: 150, unit: 'mm' },
    vent_proj: { type: 'number', min: 60, max: 160, unit: 'mm' },
  },
  validate(p) {
    if (p.vent_proj >= p.win_h * 0.4) return 'vent_proj too large for win_h';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.win_w, p.win_h, p.frame_d + p.vent_proj];
  },
  buildCommands(p) {
    const frameT = 38;
    const totalD = p.frame_d + p.vent_proj;
    // Frame sits toward back (+Y); awning sash opens outward toward front (-Y -> +Z Three.js)
    const yFrameC = totalD / 2 - p.frame_d / 2;
    const yFrontFace = yFrameC - p.frame_d / 2;
    const innerW = p.win_w - 2 * frameT;
    const innerH = p.win_h - 2 * frameT;
    const sashT = 30;

    const cmds = [];
    const darkBodies = [];
    let idx = 1;

    const outer = rectFrameBoxes({
      prefix: 'AwnFrame',
      w: p.win_w,
      h: p.win_h,
      d: p.frame_d,
      memberT: frameT,
      yCenter: yFrameC,
      zBottom: 0,
      startBodyIdx: idx,
      operationFirst: null,
    });
    cmds.push(...outer.cmds);
    darkBodies.push(...outer.bodies);
    idx = outer.nextIdx;

    // Angled outward-pivoted awning sash frame (left & right inclined stiles + inclined glass extruded along X!)
    const zTop = p.win_h - frameT;
    const zBot = frameT;
    const yTop = yFrontFace + 8;
    const yBot = yFrontFace - p.vent_proj;
    const sashThick = 28;

    // Left & right inclined side sash stiles
    for (const [xStart, tag] of [
      [-innerW / 2, 'L'],
      [innerW / 2 - sashT, 'R'],
    ]) {
      const sk = `AwnStile${tag}`;
      cmds.push(
        {
          command: 'sketch.create',
          params: { plane: { origin: [xStart, 0, 0], x_dir: [0, 1, 0], y_dir: [0, 0, 1] }, name: sk },
        },
        {
          command: 'sketch.line',
          params: {
            points: [
              [yTop, zTop],
              [yBot, zBot],
              [yBot + sashThick, zBot],
              [yTop + sashThick, zTop],
            ],
            closed: true,
          },
        },
        { command: 'sketch.finish', params: {} },
        {
          command: 'solid.extrude',
          params: { sketch: sk, distance: sashT, operation: 'new_body', name: `AwningStile${tag}` },
        },
      );
      darkBodies.push(`Body${idx++}`);
    }

    // Bottom horizontal sash rail at projected front edge + top hinge rail
    cmds.push(
      {
        command: 'solid.box',
        params: {
          length: innerW,
          width: sashThick,
          height: sashT,
          center: [0, yBot + sashThick / 2, zBot + sashT / 2],
          operation: 'new_body',
          name: 'AwningBotRail',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: innerW,
          width: sashThick,
          height: sashT,
          center: [0, yTop + sashThick / 2, zTop - sashT / 2],
          operation: 'new_body',
          name: 'AwningTopRail',
        },
      },
    );
    darkBodies.push(`Body${idx}`, `Body${idx + 1}`);
    idx += 2;

    // Angled glass pane spanning between the inclined stiles
    cmds.push(
      {
        command: 'sketch.create',
        params: {
          plane: { origin: [-(innerW / 2 - sashT), 0, 0], x_dir: [0, 1, 0], y_dir: [0, 0, 1] },
          name: 'AwnGlassSk',
        },
      },
      {
        command: 'sketch.line',
        params: {
          points: [
            [yTop + 8, zTop - sashT + 4],
            [yBot + 8, zBot + sashT - 4],
            [yBot + 18, zBot + sashT - 4],
            [yTop + 18, zTop - sashT + 4],
          ],
          closed: true,
        },
      },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: {
          sketch: 'AwnGlassSk',
          distance: innerW - 2 * sashT,
          operation: 'new_body',
          name: 'AwningGlass',
        },
      },
    );
    const glassBody = `Body${idx++}`;

    // Two stainless scissor stay arms linking sill to projected bottom rail
    const stayBodies = [];
    for (const sign of [-1, 1]) {
      cmds.push({
        command: 'solid.box',
        params: {
          length: 8,
          width: p.vent_proj,
          height: 10,
          center: [sign * (innerW / 2 - 18), yFrontFace - p.vent_proj / 2, zBot + 16],
          operation: 'new_body',
          name: `StayArm${sign < 0 ? 'L' : 'R'}`,
        },
      });
      stayBodies.push(`Body${idx++}`);
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: darkBodies, ...BRONZE_CLAD } },
      { command: 'appearance.assign', params: { bodies: [glassBody], ...GLASS_BLUE } },
      { command: 'appearance.assign', params: { bodies: stayBodies, ...NICKEL_HW } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'window-awning-vent-1000x600',
      name: 'Top-Hung Awning Clerestory Window (1000×600 mm)',
      params: { win_w: 1000, win_h: 600, frame_d: 110, vent_proj: 110 },
    },
  ],
});

export const windowHorizontalSliderRecipe = Object.freeze({
  id: 'window-horizontal-slider',
  trade: 'fenestration',
  category: 'Windows',
  codeRef: 'IRC R308 (Horizontal Gliding Slider)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 60, maxTris: 1400 },
  parameterSchema: {
    win_w: { type: 'number', min: 900, max: 2200, unit: 'mm' },
    win_h: { type: 'number', min: 600, max: 1600, unit: 'mm' },
    frame_d: { type: 'number', min: 100, max: 160, unit: 'mm' },
  },
  validate(p) {
    if (p.win_w < 900) return 'win_w too narrow for horizontal slider';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.win_w, p.win_h, p.frame_d];
  },
  buildCommands(p) {
    const frameT = 40;
    const innerW = p.win_w - 2 * frameT;
    const innerH = p.win_h - 2 * frameT;
    const sashW = innerW / 2 + 16;
    const sashT = 32;

    const cmds = [];
    const whiteBodies = [];
    const glassBodies = [];
    let idx = 1;

    const outer = rectFrameBoxes({
      prefix: 'SlidFrame',
      w: p.win_w,
      h: p.win_h,
      d: p.frame_d,
      memberT: frameT,
      yCenter: 0,
      zBottom: 0,
      startBodyIdx: idx,
      operationFirst: null,
    });
    cmds.push(...outer.cmds);
    whiteBodies.push(...outer.bodies);
    idx = outer.nextIdx;

    // Left fixed sash (front track -16) & right sliding sash (rear track +16)
    for (const [cx, yc, tag] of [
      [-innerW / 2 + sashW / 2, -16, 'FixedL'],
      [innerW / 2 - sashW / 2, 16, 'GlideR'],
    ]) {
      cmds.push(
        {
          command: 'solid.box',
          params: {
            length: sashW,
            width: 26,
            height: sashT,
            center: [cx, yc, frameT + sashT / 2],
            operation: 'new_body',
            name: `${tag}Bot`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: sashW,
            width: 26,
            height: sashT,
            center: [cx, yc, p.win_h - frameT - sashT / 2],
            operation: 'new_body',
            name: `${tag}Top`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: sashT,
            width: 26,
            height: innerH - 2 * sashT,
            center: [cx - sashW / 2 + sashT / 2, yc, p.win_h / 2],
            operation: 'new_body',
            name: `${tag}L`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: sashT,
            width: 26,
            height: innerH - 2 * sashT,
            center: [cx + sashW / 2 - sashT / 2, yc, p.win_h / 2],
            operation: 'new_body',
            name: `${tag}R`,
          },
        },
      );
      whiteBodies.push(`Body${idx}`, `Body${idx + 1}`, `Body${idx + 2}`, `Body${idx + 3}`);
      idx += 4;

      cmds.push({
        command: 'solid.box',
        params: {
          length: sashW - 2 * sashT + 4,
          width: 8,
          height: innerH - 2 * sashT + 4,
          center: [cx, yc, p.win_h / 2],
          operation: 'new_body',
          name: `${tag}Glass`,
        },
      });
      glassBodies.push(`Body${idx++}`);
    }

    // Center meeting-stile sash cam lock
    cmds.push({
      command: 'solid.box',
      params: {
        length: 18,
        width: 16,
        height: 64,
        center: [8, 2, p.win_h / 2],
        operation: 'new_body',
        name: 'SliderLatch',
      },
    });
    const hwBody = `Body${idx++}`;

    cmds.push(
      { command: 'appearance.assign', params: { bodies: whiteBodies, ...WHITE_TRIM } },
      { command: 'appearance.assign', params: { bodies: glassBodies, ...GLASS_BLUE } },
      { command: 'appearance.assign', params: { bodies: [hwBody], ...NICKEL_HW } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'window-horizontal-slider-1500x1000',
      name: 'Dual-Track Horizontal Gliding Slider Window (1500×1000 mm)',
      params: { win_w: 1500, win_h: 1000, frame_d: 120 },
    },
  ],
});

export const windowBay3LiteRecipe = Object.freeze({
  id: 'window-bay-3lite',
  trade: 'fenestration',
  category: 'Windows',
  codeRef: 'IRC R308 (3-Lite Projecting 30° Bay Window)',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 65, maxTris: 1600 },
  parameterSchema: {
    bay_w: { type: 'number', min: 1400, max: 2600, unit: 'mm' },
    bay_h: { type: 'number', min: 1100, max: 1800, unit: 'mm' },
    proj_d: { type: 'number', min: 280, max: 520, unit: 'mm' },
  },
  validate(p) {
    if (p.bay_w < 1200) return 'bay_w too narrow for 3-lite bay window';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.bay_w, p.bay_h, p.proj_d];
  },
  buildCommands(p) {
    const seatH = 44;
    const roofH = 120;
    const winH = p.bay_h - seatH - roofH;
    const halfW = p.bay_w / 2;
    const frontHalfW = p.bay_w * 0.27; // Center front pane is 54% of bay_w; flanking bays angle cleanly at ~35 deg
    const yBack = p.proj_d / 2;
    const yFront = -p.proj_d / 2;
    const postT = 46;
    const copperRoof = pbrLook('StandingSeamCopper', '#8E5A3C', { metallic: 0.84, roughness: 0.34 });

    // Helper for trapezoidal footprint extruded in Z
    const cmds = [
      // Projecting trapezoidal bay seat board resting cleanly on z = 0
      {
        command: 'sketch.create',
        params: { plane: { origin: [0, 0, 0], x_dir: [1, 0, 0], y_dir: [0, 1, 0] }, name: 'BaySeatSk' },
      },
      {
        command: 'sketch.line',
        params: {
          points: [
            [-halfW, yBack],
            [halfW, yBack],
            [frontHalfW, yFront],
            [-frontHalfW, yFront],
          ],
          closed: true,
        },
      },
      { command: 'sketch.finish', params: {} },
      { command: 'solid.extrude', params: { sketch: 'BaySeatSk', distance: seatH, name: 'BaySeatBoard' } },
      // Projecting trapezoidal head platform
      {
        command: 'sketch.create',
        params: {
          plane: { origin: [0, 0, seatH + winH], x_dir: [1, 0, 0], y_dir: [0, 1, 0] },
          name: 'BayHeadSk',
        },
      },
      {
        command: 'sketch.line',
        params: {
          points: [
            [-halfW, yBack],
            [halfW, yBack],
            [frontHalfW, yFront],
            [-frontHalfW, yFront],
          ],
          closed: true,
        },
      },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: { sketch: 'BayHeadSk', distance: 38, operation: 'new_body', name: 'BayHeadPlatform' },
      },
    ];
    const whiteBodies = ['Body1', 'Body2'];
    let idx = 3;

    // 4 vertical corner mullion posts
    for (const [px, py, tag] of [
      [-halfW + postT / 2, yBack - postT / 2, 'BackL'],
      [halfW - postT / 2, yBack - postT / 2, 'BackR'],
      [-frontHalfW, yFront + postT / 2, 'FrontL'],
      [frontHalfW, yFront + postT / 2, 'FrontR'],
    ]) {
      cmds.push({
        command: 'solid.box',
        params: {
          length: postT,
          width: postT,
          height: winH,
          center: [px, py, seatH + winH / 2],
          operation: 'new_body',
          name: `BayPost${tag}`,
        },
      });
      whiteBodies.push(`Body${idx++}`);
    }

    // Center front glass pane
    cmds.push({
      command: 'solid.box',
      params: {
        length: frontHalfW * 2 - postT,
        width: 14,
        height: winH - 20,
        center: [0, yFront + postT / 2, seatH + winH / 2],
        operation: 'new_body',
        name: 'CenterBayGlass',
      },
    });
    const glassBodies = [`Body${idx++}`];

    // Left & right angled flank glass panes extruded along Z from exact 2D rotated strips
    for (const [x1, y1, x2, y2, tag] of [
      [-halfW + postT / 2, yBack - postT / 2, -frontHalfW, yFront + postT / 2, 'FlankL'],
      [frontHalfW, yFront + postT / 2, halfW - postT / 2, yBack - postT / 2, 'FlankR'],
    ]) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      const nx = (-dy / len) * 7;
      const ny = (dx / len) * 7;
      const sk = `BayGlass${tag}`;
      cmds.push(
        {
          command: 'sketch.create',
          params: { plane: { origin: [0, 0, seatH + 10], x_dir: [1, 0, 0], y_dir: [0, 1, 0] }, name: sk },
        },
        {
          command: 'sketch.line',
          params: {
            points: [
              [x1 + nx, y1 + ny],
              [x2 + nx, y2 + ny],
              [x2 - nx, y2 - ny],
              [x1 - nx, y1 - ny],
            ],
            closed: true,
          },
        },
        { command: 'sketch.finish', params: {} },
        {
          command: 'solid.extrude',
          params: { sketch: sk, distance: winH - 20, operation: 'new_body', name: `Glass${tag}` },
        },
      );
      glassBodies.push(`Body${idx++}`);
    }

    // Sloped copper bay roof hood lofted cleanly from head trapezoid up to rear wall ridge strip
    cmds.push(
      {
        command: 'sketch.create',
        params: {
          plane: { origin: [0, 0, seatH + winH + 38], x_dir: [1, 0, 0], y_dir: [0, 1, 0] },
          name: 'BayRoofBot',
        },
      },
      {
        command: 'sketch.line',
        params: {
          points: [
            [-halfW, yBack],
            [halfW, yBack],
            [frontHalfW, yFront],
            [-frontHalfW, yFront],
          ],
          closed: true,
        },
      },
      { command: 'sketch.finish', params: {} },
      {
        command: 'sketch.create',
        params: {
          plane: { origin: [0, 0, p.bay_h], x_dir: [1, 0, 0], y_dir: [0, 1, 0] },
          name: 'BayRoofTop',
        },
      },
      {
        command: 'sketch.line',
        params: {
          points: [
            [-halfW, yBack],
            [halfW, yBack],
            [halfW - 40, yBack - 36],
            [-(halfW - 40), yBack - 36],
          ],
          closed: true,
        },
      },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.loft',
        params: {
          sections: [{ sketch: 'BayRoofBot' }, { sketch: 'BayRoofTop' }],
          operation: 'new_body',
          name: 'CopperBayRoof',
        },
      },
    );
    const roofBody = `Body${idx++}`;

    cmds.push(
      { command: 'appearance.assign', params: { bodies: whiteBodies, ...WHITE_TRIM } },
      { command: 'appearance.assign', params: { bodies: glassBodies, ...GLASS_BLUE } },
      { command: 'appearance.assign', params: { bodies: [roofBody], ...copperRoof } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'window-bay-projection-1800x1350',
      name: '3-Lite Projecting Bay Window w/ Copper Roof Hood (1800×1350 mm)',
      params: { bay_w: 1800, bay_h: 1350, proj_d: 420 },
    },
  ],
});

export const doorCraftsmanEntryRecipe = Object.freeze({
  id: 'door-craftsman-entry',
  trade: 'fenestration',
  category: 'Exterior Doors',
  codeRef: 'IRC R311.2 (3-0 × 6-8 Craftsman Entry)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 65, maxTris: 1600 },
  parameterSchema: {
    door_w: { type: 'number', min: 810, max: 1100, unit: 'mm' },
    door_h: { type: 'number', min: 1980, max: 2440, unit: 'mm' },
    jamb_d: { type: 'number', min: 115, max: 180, unit: 'mm' },
  },
  validate(p) {
    if (p.door_w < 800) return 'door_w must be at least 800 mm for egress';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.door_w + 130, p.door_h + 75, p.jamb_d + 20];
  },
  buildCommands(p) {
    const jambT = 25;
    const casingW = 40;
    const threshH = 20;
    const outerW = p.door_w + 2 * jambT + 2 * casingW;
    const outerH = p.door_h + jambT + casingW + 10;
    const totalD = p.jamb_d + 20;
    const yJamb = totalD / 2 - p.jamb_d / 2;
    const ySlab = yJamb - p.jamb_d / 2 + 28;
    const slabT = 46;
    const mahogany = pbrLook('CraftsmanMahogany', '#6E3B25', { metallic: 0.0, roughness: 0.46 });
    const panelDark = pbrLook('MahoganyPanelInset', '#562D1B', { metallic: 0.0, roughness: 0.50 });
    const threshAlum = pbrLook('ThresholdAluminum', '#9AA4AE', { metallic: 0.85, roughness: 0.34 });

    const cmds = [
      // Aluminum exterior threshold sill resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.door_w + 2 * jambT,
          width: totalD,
          height: threshH,
          center: [0, 0, threshH / 2],
          name: 'EntryThreshold',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...threshAlum } },
      // Left/right jambs + head jamb + front exterior casing
      {
        command: 'solid.box',
        params: {
          length: jambT + casingW,
          width: p.jamb_d,
          height: outerH,
          center: [-(p.door_w / 2 + (jambT + casingW) / 2), yJamb, outerH / 2],
          operation: 'new_body',
          name: 'JambCasingL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: jambT + casingW,
          width: p.jamb_d,
          height: outerH,
          center: [p.door_w / 2 + (jambT + casingW) / 2, yJamb, outerH / 2],
          operation: 'new_body',
          name: 'JambCasingR',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: outerW,
          width: p.jamb_d,
          height: jambT + casingW + 10,
          center: [0, yJamb, p.door_h + (jambT + casingW + 10) / 2],
          operation: 'new_body',
          name: 'HeadCasing',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2', 'Body3', 'Body4'], ...WHITE_TRIM } },
      // Solid mahogany door slab with punched upper 3-lite window opening
      {
        command: 'solid.box',
        params: {
          length: p.door_w - 6,
          width: slabT,
          height: p.door_h - threshH - 4,
          center: [0, ySlab, threshH + (p.door_h - threshH - 4) / 2],
          operation: 'new_body',
          name: 'MahoganySlab',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.door_w - 220,
          width: slabT + 10,
          height: 410,
          center: [0, ySlab, p.door_h - 330],
          operation: 'cut',
          targets: ['Body5'],
          name: 'LiteOpening',
        },
      },
      // Projecting Craftsman dentil shelf ledge directly under upper lites
      {
        command: 'solid.box',
        params: {
          length: p.door_w - 180,
          width: 26,
          height: 36,
          center: [0, ySlab - slabT / 2 - 12, p.door_h - 560],
          operation: 'new_body',
          name: 'DentilShelf',
        },
      },
      // Two vertical muntin bars dividing upper window into 3 Craftsman lites
      {
        command: 'solid.box',
        params: {
          length: 22,
          width: 34,
          height: 410,
          center: [-(p.door_w - 220) / 6, ySlab, p.door_h - 330],
          operation: 'new_body',
          name: 'LiteMuntin1',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 22,
          width: 34,
          height: 410,
          center: [(p.door_w - 220) / 6, ySlab, p.door_h - 330],
          operation: 'new_body',
          name: 'LiteMuntin2',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body5', 'Body6', 'Body7', 'Body8'], ...mahogany } },
      // Upper 3-lite tempered glass pane
      {
        command: 'solid.box',
        params: {
          length: p.door_w - 216,
          width: 10,
          height: 414,
          center: [0, ySlab, p.door_h - 330],
          operation: 'new_body',
          name: 'EntryGlass',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body9'], ...GLASS_BLUE } },
      // Two tall lower vertical recessed/raised Craftsman shadow panels
      {
        command: 'solid.box',
        params: {
          length: p.door_w * 0.30,
          width: 10,
          height: p.door_h * 0.52,
          center: [-p.door_w * 0.21, ySlab - slabT / 2 - 2, p.door_h * 0.36],
          operation: 'new_body',
          name: 'LowerPanelL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.door_w * 0.30,
          width: 10,
          height: p.door_h * 0.52,
          center: [p.door_w * 0.21, ySlab - slabT / 2 - 2, p.door_h * 0.36],
          operation: 'new_body',
          name: 'LowerPanelR',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body10', 'Body11'], ...panelDark } },
      // Satin-brass handleset escutcheon + deadbolt cylinder on lock stile
      {
        command: 'solid.box',
        params: {
          length: 48,
          width: 24,
          height: 220,
          center: [p.door_w / 2 - 72, ySlab - slabT / 2 - 10, 960],
          operation: 'new_body',
          name: 'HandlesetPlate',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 38,
          height: 24,
          base: [p.door_w / 2 - 72, ySlab - slabT / 2 - 22, 1110],
          axis: 'Y',
          operation: 'new_body',
          name: 'DeadboltCylinder',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body12', 'Body13'], ...BRASS_HW } },
    ];
    return cmds;
  },
  variants: [
    {
      slug: 'door-entry-craftsman-914x2032',
      name: '3′-0″ × 6′-8″ Mahogany Craftsman Entry Door w/ 3-Lite Glass',
      params: { door_w: 914, door_h: 2032, jamb_d: 140 },
    },
  ],
});

export const doorFrenchDoubleRecipe = Object.freeze({
  id: 'door-french-double',
  trade: 'fenestration',
  category: 'Interior & Patio Doors',
  codeRef: 'IRC R311.2 (5-0 × 6-8 Double 10-Lite French)',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 75, maxTris: 2000 },
  parameterSchema: {
    total_w: { type: 'number', min: 1200, max: 2000, unit: 'mm' },
    door_h: { type: 'number', min: 1980, max: 2440, unit: 'mm' },
    jamb_d: { type: 'number', min: 115, max: 180, unit: 'mm' },
  },
  validate(p) {
    if (p.total_w < 1100) return 'total_w too narrow for double French doors';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.total_w, p.door_h, p.jamb_d];
  },
  buildCommands(p) {
    const jambT = 44;
    const leafW = (p.total_w - 2 * jambT - 12) / 2;
    const leafH = p.door_h - jambT - 10;
    const stileW = 92;
    const botRailH = 220;
    const topRailH = 115;
    const glassW = leafW - 2 * stileW;
    const glassH = leafH - botRailH - topRailH;
    const zGlassMid = 10 + botRailH + glassH / 2;
    const slabT = 44;

    const cmds = [];
    const whiteBodies = [];
    const glassBodies = [];
    const hwBodies = [];
    let idx = 1;

    // Outer jamb (left, right, head) + thin threshold
    cmds.push(
      {
        command: 'solid.box',
        params: {
          length: p.total_w,
          width: p.jamb_d,
          height: 12,
          center: [0, 0, 6],
          name: 'FrenchThreshold',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: jambT,
          width: p.jamb_d,
          height: p.door_h,
          center: [-(p.total_w / 2 - jambT / 2), 0, p.door_h / 2],
          operation: 'new_body',
          name: 'JambL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: jambT,
          width: p.jamb_d,
          height: p.door_h,
          center: [p.total_w / 2 - jambT / 2, 0, p.door_h / 2],
          operation: 'new_body',
          name: 'JambR',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.total_w,
          width: p.jamb_d,
          height: jambT,
          center: [0, 0, p.door_h - jambT / 2],
          operation: 'new_body',
          name: 'JambHead',
        },
      },
    );
    whiteBodies.push(`Body${idx}`, `Body${idx + 1}`, `Body${idx + 2}`, `Body${idx + 3}`);
    idx += 4;

    // Twin paired French door leaves with 10-lite (2x5) divided muntin grids
    for (const sign of [-1, 1]) {
      const cx = sign * (6 + leafW / 2);
      const tag = sign < 0 ? 'L' : 'R';
      // Leaf frame (bottom rail, top rail, left stile, right stile)
      cmds.push(
        {
          command: 'solid.box',
          params: {
            length: leafW,
            width: slabT,
            height: botRailH,
            center: [cx, -12, 10 + botRailH / 2],
            operation: 'new_body',
            name: `Leaf${tag}Bot`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: leafW,
            width: slabT,
            height: topRailH,
            center: [cx, -12, 10 + leafH - topRailH / 2],
            operation: 'new_body',
            name: `Leaf${tag}Top`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: stileW,
            width: slabT,
            height: glassH,
            center: [cx - leafW / 2 + stileW / 2, -12, zGlassMid],
            operation: 'new_body',
            name: `Leaf${tag}StileL`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: stileW,
            width: slabT,
            height: glassH,
            center: [cx + leafW / 2 - stileW / 2, -12, zGlassMid],
            operation: 'new_body',
            name: `Leaf${tag}StileR`,
          },
        },
      );
      whiteBodies.push(`Body${idx}`, `Body${idx + 1}`, `Body${idx + 2}`, `Body${idx + 3}`);
      idx += 4;

      // Full glass lite
      cmds.push({
        command: 'solid.box',
        params: {
          length: glassW + 4,
          width: 10,
          height: glassH + 4,
          center: [cx, -12, zGlassMid],
          operation: 'new_body',
          name: `FrenchGlass${tag}`,
        },
      });
      glassBodies.push(`Body${idx++}`);

      // 1 vertical + 4 horizontal muntin bars per leaf (10-lite French grid)
      cmds.push({
        command: 'solid.box',
        params: {
          length: 18,
          width: 24,
          height: glassH,
          center: [cx, -12, zGlassMid],
          operation: 'new_body',
          name: `Muntin${tag}V`,
        },
      });
      whiteBodies.push(`Body${idx++}`);

      for (let r = 1; r <= 4; r += 1) {
        const mz = 10 + botRailH + (glassH * r) / 5;
        cmds.push({
          command: 'solid.box',
          params: {
            length: glassW,
            width: 24,
            height: 18,
            center: [cx, -12, mz],
            operation: 'new_body',
            name: `Muntin${tag}H${r}`,
          },
        });
        whiteBodies.push(`Body${idx++}`);
      }

      // Paired satin-brass lever handles near center meeting stiles
      cmds.push({
        command: 'solid.box',
        params: {
          length: 115,
          width: 24,
          height: 22,
          center: [sign * 68, -12 - slabT / 2 - 14, 960],
          operation: 'new_body',
          name: `FrenchLever${tag}`,
        },
      });
      hwBodies.push(`Body${idx++}`);
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: whiteBodies, ...WHITE_TRIM } },
      { command: 'appearance.assign', params: { bodies: glassBodies, ...GLASS_BLUE } },
      { command: 'appearance.assign', params: { bodies: hwBodies, ...BRASS_HW } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'door-french-double-1524x2032',
      name: '5′-0″ × 6′-8″ Double 10-Lite French Doors',
      params: { total_w: 1524, door_h: 2032, jamb_d: 135 },
    },
  ],
});

export const doorSlidingPatioRecipe = Object.freeze({
  id: 'door-sliding-patio',
  trade: 'fenestration',
  category: 'Exterior Doors',
  codeRef: 'IRC R308.4 / AAMA (6-0 Sliding Glass Patio)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 60, maxTris: 1400 },
  parameterSchema: {
    total_w: { type: 'number', min: 1450, max: 3700, unit: 'mm' },
    door_h: { type: 'number', min: 1980, max: 2450, unit: 'mm' },
    frame_d: { type: 'number', min: 120, max: 190, unit: 'mm' },
  },
  validate(p) {
    if (p.total_w < 1400) return 'total_w too narrow for sliding glass patio door';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.total_w, p.door_h, p.frame_d];
  },
  buildCommands(p) {
    const frameT = 50;
    const innerW = p.total_w - 2 * frameT;
    const innerH = p.door_h - 2 * frameT;
    const panelW = innerW / 2 + 24;
    const stileT = 54;

    const cmds = [];
    const bronzeBodies = [];
    const glassBodies = [];
    let idx = 1;

    const outer = rectFrameBoxes({
      prefix: 'PatioFrame',
      w: p.total_w,
      h: p.door_h,
      d: p.frame_d,
      memberT: frameT,
      yCenter: 0,
      zBottom: 0,
      startBodyIdx: idx,
      operationFirst: null,
    });
    cmds.push(...outer.cmds);
    bronzeBodies.push(...outer.bodies);
    idx = outer.nextIdx;

    // Left fixed glass door panel (front track -24) & right active gliding panel (rear track +24)
    for (const [cx, yc, tag] of [
      [-innerW / 2 + panelW / 2, -22, 'PatioFixed'],
      [innerW / 2 - panelW / 2, 22, 'PatioSlide'],
    ]) {
      cmds.push(
        {
          command: 'solid.box',
          params: {
            length: panelW,
            width: 38,
            height: stileT,
            center: [cx, yc, frameT + stileT / 2],
            operation: 'new_body',
            name: `${tag}Bot`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: panelW,
            width: 38,
            height: stileT,
            center: [cx, yc, p.door_h - frameT - stileT / 2],
            operation: 'new_body',
            name: `${tag}Top`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: stileT,
            width: 38,
            height: innerH - 2 * stileT,
            center: [cx - panelW / 2 + stileT / 2, yc, p.door_h / 2],
            operation: 'new_body',
            name: `${tag}L`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: stileT,
            width: 38,
            height: innerH - 2 * stileT,
            center: [cx + panelW / 2 - stileT / 2, yc, p.door_h / 2],
            operation: 'new_body',
            name: `${tag}R`,
          },
        },
      );
      bronzeBodies.push(`Body${idx}`, `Body${idx + 1}`, `Body${idx + 2}`, `Body${idx + 3}`);
      idx += 4;

      cmds.push({
        command: 'solid.box',
        params: {
          length: panelW - 2 * stileT + 4,
          width: 14,
          height: innerH - 2 * stileT + 4,
          center: [cx, yc, p.door_h / 2],
          operation: 'new_body',
          name: `${tag}Glass`,
        },
      });
      glassBodies.push(`Body${idx++}`);
    }

    // Full-grip satin-nickel vertical pull handle on active right panel
    cmds.push({
      command: 'solid.box',
      params: {
        length: 26,
        width: 34,
        height: 240,
        center: [innerW / 2 - 42, -8, 1020],
        operation: 'new_body',
        name: 'PatioPullHandle',
      },
    });
    const hwBody = `Body${idx++}`;

    cmds.push(
      { command: 'appearance.assign', params: { bodies: bronzeBodies, ...BRONZE_CLAD } },
      { command: 'appearance.assign', params: { bodies: glassBodies, ...GLASS_BLUE } },
      { command: 'appearance.assign', params: { bodies: [hwBody], ...NICKEL_HW } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'door-sliding-glass-patio-1829x2032',
      name: '6′-0″ × 6′-8″ Dark Bronze Sliding Glass Patio Door',
      params: { total_w: 1829, door_h: 2032, frame_d: 145 },
    },
  ],
});

export const doorInterior6PanelRecipe = Object.freeze({
  id: 'door-interior-6panel',
  trade: 'fenestration',
  category: 'Interior & Patio Doors',
  codeRef: 'WDMA I.S.1A (2-8 × 6-8 Colonial 6-Panel)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 60, maxTris: 1400 },
  parameterSchema: {
    door_w: { type: 'number', min: 610, max: 965, unit: 'mm' },
    door_h: { type: 'number', min: 1980, max: 2440, unit: 'mm' },
    jamb_d: { type: 'number', min: 100, max: 160, unit: 'mm' },
  },
  validate(p) {
    if (p.door_w < 600) return 'door_w too narrow for 6-panel interior door';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.door_w + 110, p.door_h + 60, p.jamb_d];
  },
  buildCommands(p) {
    const trimW = 55;
    const outerW = p.door_w + 2 * trimW;
    const outerH = p.door_h + 60;
    const slabT = 38;
    const panelInsetLook = pbrLook('ColonialPanelShadow', '#DFDDD5', { metallic: 0.0, roughness: 0.48 });

    const cmds = [
      // Prehung jamb & colonial casing (left, right, head)
      {
        command: 'solid.box',
        params: {
          length: trimW,
          width: p.jamb_d,
          height: outerH,
          center: [-(p.door_w / 2 + trimW / 2), 0, outerH / 2],
          name: 'CasingL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: trimW,
          width: p.jamb_d,
          height: outerH,
          center: [p.door_w / 2 + trimW / 2, 0, outerH / 2],
          operation: 'new_body',
          name: 'CasingR',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: outerW,
          width: p.jamb_d,
          height: 60,
          center: [0, 0, p.door_h + 30],
          operation: 'new_body',
          name: 'CasingHead',
        },
      },
      // Main 1-3/8" interior door leaf resting cleanly at z = 6
      {
        command: 'solid.box',
        params: {
          length: p.door_w - 6,
          width: slabT,
          height: p.door_h - 10,
          center: [0, -10, 5 + (p.door_h - 10) / 2],
          operation: 'new_body',
          name: 'DoorSlab',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1', 'Body2', 'Body3', 'Body4'], ...WHITE_TRIM } },
    ];

    // 6 raised/molded colonial panels (2 top short, 2 middle tall, 2 bottom medium) on front face
    const pw = p.door_w * 0.30;
    const panelSpecs = [
      { z: p.door_h * 0.84, h: p.door_h * 0.14 },
      { z: p.door_h * 0.56, h: p.door_h * 0.30 },
      { z: p.door_h * 0.22, h: p.door_h * 0.24 },
    ];
    const panelBodies = [];
    let idx = 5;
    for (const ps of panelSpecs) {
      for (const sign of [-1, 1]) {
        cmds.push({
          command: 'solid.box',
          params: {
            length: pw,
            width: 10,
            height: ps.h,
            center: [sign * (p.door_w * 0.21), -10 - slabT / 2 - 2, ps.z],
            operation: 'new_body',
            name: `Panel${idx}`,
          },
        });
        panelBodies.push(`Body${idx++}`);
      }
    }
    cmds.push({ command: 'appearance.assign', params: { bodies: panelBodies, ...panelInsetLook } });

    // Satin-nickel lever handle + 3 mortise hinge knuckles on left jamb
    cmds.push({
      command: 'solid.box',
      params: {
        length: 118,
        width: 24,
        height: 22,
        center: [p.door_w / 2 - 92, -10 - slabT / 2 - 16, 940],
        operation: 'new_body',
        name: 'NickelLever',
      },
    });
    const hwBodies = [`Body${idx++}`];
    for (const hz of [300, p.door_h / 2, p.door_h - 280]) {
      cmds.push({
        command: 'solid.cylinder',
        params: {
          diameter: 14,
          height: 88,
          base: [-(p.door_w / 2 - 2), -10 - slabT / 2, hz - 44],
          axis: 'Z',
          operation: 'new_body',
          name: `Hinge${idx}`,
        },
      });
      hwBodies.push(`Body${idx++}`);
    }
    cmds.push({ command: 'appearance.assign', params: { bodies: hwBodies, ...NICKEL_HW } });
    return cmds;
  },
  variants: [
    {
      slug: 'door-interior-6panel-813x2032',
      name: '2′-8″ × 6′-8″ Colonial 6-Panel Prehung Interior Door',
      params: { door_w: 813, door_h: 2032, jamb_d: 115 },
    },
  ],
});

export const doorSlidingBarnRecipe = Object.freeze({
  id: 'door-sliding-barn',
  trade: 'fenestration',
  category: 'Interior & Patio Doors',
  codeRef: 'Architectural Millwork (Z-Brace Barn Door)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 65, maxTris: 1600 },
  parameterSchema: {
    door_w: { type: 'number', min: 800, max: 1220, unit: 'mm' },
    door_h: { type: 'number', min: 2000, max: 2440, unit: 'mm' },
    track_w: { type: 'number', min: 1500, max: 2400, unit: 'mm' },
  },
  validate(p) {
    if (p.track_w <= p.door_w + 200) return 'track_w must exceed door_w by at least 200 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.track_w, p.door_h + 150, 78];
  },
  buildCommands(p) {
    const slabT = 36;
    const frameT = 18;
    const yPlank = 21;
    const alderA = pbrLook('KnottyAlderLight', '#B88959', { metallic: 0.0, roughness: 0.62 });
    const alderB = pbrLook('KnottyAlderMid', '#A27346', { metallic: 0.0, roughness: 0.64 });
    const alderFrame = pbrLook('KnottyAlderTrim', '#8E6138', { metallic: 0.0, roughness: 0.60 });

    const cmds = [];
    const plankA = [];
    const plankB = [];
    let idx = 1;

    // 6 vertical tongue-and-groove barn door planks resting on z = 0
    const planks = 6;
    const pw = p.door_w / planks;
    for (let i = 0; i < planks; i += 1) {
      const cx = -p.door_w / 2 + (i + 0.5) * pw;
      cmds.push({
        command: 'solid.box',
        params: {
          length: pw - 3,
          width: slabT,
          height: p.door_h,
          center: [cx, yPlank, p.door_h / 2],
          ...(idx === 1 ? {} : { operation: 'new_body' }),
          name: `BarnPlank${i + 1}`,
        },
      });
      if (i % 2 === 0) plankA.push(`Body${idx++}`);
      else plankB.push(`Body${idx++}`);
    }

    // Perimeter Z-brace overlay stiles/rails on front face (-Y -> +Z Three.js)
    const trimW = 115;
    const yOverlay = yPlank - slabT / 2 - frameT / 2;
    const frameBodies = [];
    cmds.push(
      {
        command: 'solid.box',
        params: {
          length: p.door_w,
          width: frameT,
          height: trimW,
          center: [0, yOverlay, trimW / 2],
          operation: 'new_body',
          name: 'BotBraceRail',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.door_w,
          width: frameT,
          height: trimW,
          center: [0, yOverlay, p.door_h - trimW / 2],
          operation: 'new_body',
          name: 'TopBraceRail',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: trimW,
          width: frameT,
          height: p.door_h - 2 * trimW,
          center: [-(p.door_w / 2 - trimW / 2), yOverlay, p.door_h / 2],
          operation: 'new_body',
          name: 'LeftBraceStile',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: trimW,
          width: frameT,
          height: p.door_h - 2 * trimW,
          center: [p.door_w / 2 - trimW / 2, yOverlay, p.door_h / 2],
          operation: 'new_body',
          name: 'RightBraceStile',
        },
      },
    );
    frameBodies.push(`Body${idx}`, `Body${idx + 1}`, `Body${idx + 2}`, `Body${idx + 3}`);
    idx += 4;

    // True diagonal Z-brace timber extruded along -Y across the inner panel
    const ix = p.door_w / 2 - trimW;
    const zLo = trimW;
    const zHi = p.door_h - trimW;
    cmds.push(
      {
        command: 'sketch.create',
        params: {
          plane: { origin: [0, yPlank - slabT / 2, 0], x_dir: [1, 0, 0], y_dir: [0, 0, 1] },
          name: 'DiagBraceSk',
        },
      },
      {
        command: 'sketch.line',
        params: {
          points: [
            [-ix, zLo],
            [-ix + 95, zLo],
            [ix, zHi],
            [ix - 95, zHi],
          ],
          closed: true,
        },
      },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: { sketch: 'DiagBraceSk', distance: frameT, operation: 'new_body', name: 'DiagZBrace' },
      },
    );
    frameBodies.push(`Body${idx++}`);

    // Exposed black wrought-iron flat rail track + dual roller wheel hangers + vertical pull bar
    const zTrack = p.door_h + 95;
    const ironBodies = [];
    cmds.push(
      {
        command: 'solid.box',
        params: {
          length: p.track_w,
          width: 12,
          height: 42,
          center: [0, yPlank, zTrack],
          operation: 'new_body',
          name: 'BarnTrackRail',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 28,
          width: 24,
          height: 260,
          center: [p.door_w / 2 - 58, yOverlay - frameT / 2 - 12, 1020],
          operation: 'new_body',
          name: 'IronPullHandle',
        },
      },
    );
    ironBodies.push(`Body${idx}`, `Body${idx + 1}`);
    idx += 2;

    for (const sign of [-1, 1]) {
      const hx = sign * (p.door_w * 0.34);
      cmds.push(
        {
          command: 'solid.box',
          params: {
            length: 44,
            width: 14,
            height: 260,
            center: [hx, yOverlay - frameT / 2 - 7, p.door_h - 40],
            operation: 'new_body',
            name: `StrapHanger${sign < 0 ? 'L' : 'R'}`,
          },
        },
        {
          command: 'solid.cylinder',
          params: {
            diameter: 82,
            height: 22,
            base: [hx, yPlank - 16, zTrack + 14],
            axis: 'Y',
            operation: 'new_body',
            name: `RollerWheel${sign < 0 ? 'L' : 'R'}`,
          },
        },
      );
      ironBodies.push(`Body${idx}`, `Body${idx + 1}`);
      idx += 2;
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: plankA, ...alderA } },
      { command: 'appearance.assign', params: { bodies: plankB, ...alderB } },
      { command: 'appearance.assign', params: { bodies: frameBodies, ...alderFrame } },
      { command: 'appearance.assign', params: { bodies: ironBodies, ...IRON_BLACK } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'door-sliding-barn-zbrace-965x2134',
      name: 'Z-Brace Knotty-Alder Sliding Barn Door w/ Iron Track (965×2134 mm)',
      params: { door_w: 965, door_h: 2134, track_w: 1830 },
    },
  ],
});

export const doorGarageSectionalRecipe = Object.freeze({
  id: 'door-garage-sectional',
  trade: 'fenestration',
  category: 'Garage & Overhead Doors',
  codeRef: 'DASMA 108 / IRC R309 (8×7 Insulated Carriage)',
  mode: 'rebuild',
  defaultChordMm: 0.8,
  budgets: { maxKb: 110, maxTris: 3600 },
  parameterSchema: {
    door_w: { type: 'number', min: 2200, max: 5500, unit: 'mm' },
    door_h: { type: 'number', min: 2000, max: 2600, unit: 'mm' },
    sections: { type: 'integer', min: 4, max: 5, unit: '' },
  },
  validate(p) {
    if (p.door_w < 2000) return 'door_w must be at least 2000 mm for garage door';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.door_w + 140, p.door_h + 150, 212];
  },
  buildCommands(p) {
    const trimW = 70;
    const outerW = p.door_w + 2 * trimW;
    const outerH = p.door_h + trimW;
    const secH = p.door_h / p.sections;
    const slabT = 50;
    const yOff = -46; // Centers exterior handles (-51mm) .. interior drums (+152mm) cleanly around Y = 0
    const panelWhite = pbrLook('InsulatedGarageWhite', '#EEEDE7', { metallic: 0.12, roughness: 0.44 });
    const cofferShadow = pbrLook('CarriageCofferRecess', '#DFDDD5', { metallic: 0.08, roughness: 0.50 });

    const cmds = [
      // Perimeter garage door weatherstrip jamb/casing
      {
        command: 'solid.box',
        params: {
          length: trimW,
          width: 120,
          height: outerH,
          center: [-(p.door_w / 2 + trimW / 2), yOff, outerH / 2],
          name: 'GarageJambL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: trimW,
          width: 120,
          height: outerH,
          center: [p.door_w / 2 + trimW / 2, yOff, outerH / 2],
          operation: 'new_body',
          name: 'GarageJambR',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: outerW,
          width: 120,
          height: trimW,
          center: [0, yOff, p.door_h + trimW / 2],
          operation: 'new_body',
          name: 'GarageHeader',
        },
      },
    ];
    const whiteBodies = ['Body1', 'Body2', 'Body3'];
    const cofferBodies = [];
    const glassBodies = [];
    const ironBodies = [];
    let idx = 4;

    // 4 horizontally-hinged insulated steel door sections with crisp 8 mm hinge reveals
    for (let s = 0; s < p.sections; s += 1) {
      const zC = s * secH + secH / 2;
      cmds.push({
        command: 'solid.box',
        params: {
          length: p.door_w - 8,
          width: slabT,
          height: secH - 8,
          center: [0, -10 + yOff, zC],
          operation: 'new_body',
          name: `GarageSection${s + 1}`,
        },
      });
      whiteBodies.push(`Body${idx++}`);

      // Top section carries 4 glazed carriage transom windows; lower sections carry recessed carriage coffers
      const cols = 4;
      const colSpan = (p.door_w - 140) / cols;
      for (let c = 0; c < cols; c += 1) {
        const cx = -(p.door_w - 140) / 2 + (c + 0.5) * colSpan;
        if (s === p.sections - 1) {
          cmds.push({
            command: 'solid.box',
            params: {
              length: colSpan - 44,
              width: 14,
              height: secH * 0.56,
              center: [cx, -10 - slabT / 2 - 2 + yOff, zC],
              operation: 'new_body',
              name: `GarageLite${c + 1}`,
            },
          });
          glassBodies.push(`Body${idx++}`);
        } else {
          cmds.push({
            command: 'solid.box',
            params: {
              length: colSpan - 48,
              width: 10,
              height: secH * 0.64,
              center: [cx, -10 - slabT / 2 - 2 + yOff, zC],
              operation: 'new_body',
              name: `CarriageCofferS${s + 1}C${c + 1}`,
            },
          });
          cofferBodies.push(`Body${idx++}`);
        }
      }
    }

    // Matte-black carriage strap hinges on left/right edges + paired center pull handles
    for (const sz of [secH * 0.5, secH * 2.5]) {
      for (const sign of [-1, 1]) {
        cmds.push({
          command: 'solid.box',
          params: {
            length: 220,
            width: 12,
            height: 36,
            center: [sign * (p.door_w / 2 - 125), -10 - slabT / 2 - 8 + yOff, sz],
            operation: 'new_body',
            name: `StrapHinge${idx}`,
          },
        });
        ironBodies.push(`Body${idx++}`);
      }
    }
    for (const sign of [-1, 1]) {
      cmds.push({
        command: 'solid.box',
        params: {
          length: 28,
          width: 24,
          height: 150,
          center: [sign * 65, -10 - slabT / 2 - 12 + yOff, secH * 1.5],
          operation: 'new_body',
          name: `CarriageHandle${sign < 0 ? 'L' : 'R'}`,
        },
      });
      ironBodies.push(`Body${idx++}`);
    }

    // Interior galvanized vertical C-channel steel jamb tracks, horizontal struts & overhead torsion spring assembly (+Y interior side)
    const galvSteel = pbrLook('GalvanizedTrackSteel', '#B8C2CC', { metallic: 0.86, roughness: 0.28 });
    const springSteel = pbrLook('TorsionSpringSteel', '#333A42', { metallic: 0.82, roughness: 0.34 });
    const galvBodies = [];
    const springBodies = [];

    for (const sign of [-1, 1]) {
      // Vertical steel track rising inside jamb
      cmds.push({
        command: 'solid.box',
        params: {
          length: 52,
          width: 56,
          height: p.door_h,
          center: [sign * (p.door_w / 2 + 24), 105 + yOff, p.door_h / 2],
          operation: 'new_body',
          name: `VertTrack${sign < 0 ? 'L' : 'R'}`,
        },
      });
      galvBodies.push(`Body${idx++}`);

      // Cable lift drum at top of torsion shaft
      cmds.push({
        command: 'solid.box',
        params: {
          length: 62,
          width: 112,
          height: 112,
          center: [sign * (p.door_w / 2 - 40), 96 + yOff, p.door_h + 94],
          operation: 'new_body',
          name: `CableDrum${sign < 0 ? 'L' : 'R'}`,
        },
      });
      galvBodies.push(`Body${idx++}`);

      // Dual coiled torsion springs flanking center spring anchor bracket
      cmds.push({
        command: 'solid.box',
        params: {
          length: Math.min(620, Math.round(p.door_w * 0.2)),
          width: 66,
          height: 66,
          center: [sign * Math.min(460, Math.round(p.door_w * 0.16)), 96 + yOff, p.door_h + 94],
          operation: 'new_body',
          name: `TorsionSpring${sign < 0 ? 'L' : 'R'}`,
        },
      });
      springBodies.push(`Body${idx++}`);
    }

    // Full-width torsion shaft + center anchor plate + top section reinforcement strut
    cmds.push({
      command: 'solid.box',
      params: {
        length: p.door_w + 40,
        width: 28,
        height: 28,
        center: [0, 96 + yOff, p.door_h + 94],
        operation: 'new_body',
        name: 'TorsionShaft',
      },
    });
    galvBodies.push(`Body${idx++}`);

    cmds.push({
      command: 'solid.box',
      params: {
        length: 80,
        width: 105,
        height: 120,
        center: [0, 96 + yOff, p.door_h + 90],
        operation: 'new_body',
        name: 'TorsionCenterBracket',
      },
    });
    galvBodies.push(`Body${idx++}`);

    for (const strutZ of [secH, secH * 2, secH * 3]) {
      cmds.push({
        command: 'solid.box',
        params: {
          length: p.door_w - 40,
          width: 44,
          height: 32,
          center: [0, 40 + yOff, strutZ],
          operation: 'new_body',
          name: `InteriorStrut${idx}`,
        },
      });
      galvBodies.push(`Body${idx++}`);
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: whiteBodies, ...panelWhite } },
      { command: 'appearance.assign', params: { bodies: cofferBodies, ...cofferShadow } },
      { command: 'appearance.assign', params: { bodies: glassBodies, ...GLASS_BLUE } },
      { command: 'appearance.assign', params: { bodies: ironBodies, ...IRON_BLACK } },
      { command: 'appearance.assign', params: { bodies: galvBodies, ...galvSteel } },
      { command: 'appearance.assign', params: { bodies: springBodies, ...springSteel } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'door-garage-sectional-2438x2134',
      name: '8′×7′ Insulated Sectional Carriage Garage Door',
      params: { door_w: 2438, door_h: 2134, sections: 4 },
    },
  ],
});

/**
 * Ceiling-mounted belt-drive smart garage door opener assembly (LiftMaster 87504-267 style)
 * sharing the exact threshold origin `(0, 0, 0)` with `door-garage-sectional` so placing both
 * at a garage opening snaps the header bracket, T-rail, J-arm, motor head, LED lenses,
 * ceiling hanger struts, and overhead horizontal door tracks into exact 1:1 alignment.
 */
export const doorGarageOpenerRecipe = Object.freeze({
  id: 'door-garage-opener',
  trade: 'fenestration',
  category: 'Garage & Overhead Doors',
  codeRef: 'UL 325 / DASMA 108 (Belt-Drive Smart Garage Door Opener)',
  mode: 'rebuild',
  defaultChordMm: 0.9,
  budgets: { maxKb: 95, maxTris: 2800 },
  parameterSchema: {
    door_w: { type: 'number', min: 2200, max: 5500, unit: 'mm' },
    door_h: { type: 'number', min: 2000, max: 2600, unit: 'mm' },
    rail_len: { type: 'number', min: 2400, max: 3600, unit: 'mm' },
    mount_h: { type: 'number', min: 2150, max: 2950, unit: 'mm' },
  },
  validate(p) {
    if (p.mount_h < p.door_h + 120) return 'mount_h must be at least door_h + 120 mm for opener clearance';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.door_w + 100, p.mount_h + 160, p.rail_len + 289];
  },
  buildCommands(p) {
    const galvSteel = pbrLook('GalvanizedTrackSteel', '#B8C2CC', { metallic: 0.86, roughness: 0.28 });
    const motorChassis = pbrLook('OpenerCharcoalSteel', '#242A33', { metallic: 0.65, roughness: 0.34 });
    const ledLens = pbrLook('OpenerWarmLedLens', '#FFF6DC', { metallic: 0.05, roughness: 0.12 });
    const driveBelt = pbrLook('ReinforcedDriveBelt', '#181B20', { metallic: 0.1, roughness: 0.78 });
    const safetyAccent = pbrLook('OpenerReleaseRed', '#DC2626', { metallic: 0.2, roughness: 0.38 });

    const railZ = p.door_h + 145;
    const headYRaw = p.rail_len + 170;
    const headW = 350;
    const headD = 320;
    const headH = 165;
    const ceilingZ = p.mount_h + 160;
    const trackLen = Math.min(p.rail_len - 120, p.door_h + 320);
    // Center Y span [41mm .. headYRaw + headD/2] cleanly at Y = 0
    const yMin = 41;
    const yMax = headYRaw + headD / 2;
    const yMid = (yMin + yMax) / 2;
    const yC = (v) => v - yMid;
    const headY = yC(headYRaw);

    const cmds = [
      // 1. Header steel mounting bracket above garage opening
      {
        command: 'solid.box',
        params: {
          length: 140,
          width: 65,
          height: 110,
          center: [0, yC(95), railZ],
          name: 'OpenerHeaderBracket',
        },
      },
      // 2. Continuous galvanized steel T-rail drive track extending back into garage
      {
        command: 'solid.box',
        params: {
          length: 44,
          width: p.rail_len,
          height: 52,
          center: [0, yC(95 + p.rail_len / 2), railZ],
          operation: 'new_body',
          name: 'OpenerTRailWeb',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 84,
          width: p.rail_len,
          height: 14,
          center: [0, yC(95 + p.rail_len / 2), railZ - 24],
          operation: 'new_body',
          name: 'OpenerTRailFlange',
        },
      },
      // 3. Sliding trolley carriage + door-arm connector + curved J-arm down to top door section
      {
        command: 'solid.box',
        params: {
          length: 105,
          width: 170,
          height: 76,
          center: [0, yC(320), railZ - 14],
          operation: 'new_body',
          name: 'TrolleyCarriage',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 34,
          width: 240,
          height: 32,
          center: [0, yC(200), railZ - 72],
          operation: 'new_body',
          name: 'CurvedJArmUpper',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 34,
          width: 48,
          height: 165,
          center: [0, yC(88), railZ - 145],
          operation: 'new_body',
          name: 'CurvedJArmDrop',
        },
      },
      // 4. Door top reinforcement operator bracket
      {
        command: 'solid.box',
        params: {
          length: 160,
          width: 42,
          height: 110,
          center: [0, yC(62), p.door_h - 65],
          operation: 'new_body',
          name: 'DoorOperatorBracket',
        },
      },
    ];
    const galvBodies = ['Body1', 'Body2', 'Body3', 'Body4', 'Body5', 'Body6', 'Body7'];
    const motorBodies = [];
    const ledBodies = [];
    const beltBodies = [];
    const redBodies = [];
    let idx = 8;

    // 5. Left & right overhead horizontal steel tracks + rear ceiling drop hangers
    for (const sign of [-1, 1]) {
      cmds.push({
        command: 'solid.box',
        params: {
          length: 52,
          width: trackLen,
          height: 54,
          center: [sign * (p.door_w / 2 + 24), yC(110 + trackLen / 2), p.door_h + 45],
          operation: 'new_body',
          name: `HorizTrack${sign < 0 ? 'L' : 'R'}`,
        },
      });
      galvBodies.push(`Body${idx++}`);

      // Rear track ceiling drop hanger
      const dropH = Math.max(120, ceilingZ - (p.door_h + 45));
      cmds.push({
        command: 'solid.box',
        params: {
          length: 36,
          width: 36,
          height: dropH,
          center: [sign * (p.door_w / 2 + 24), yC(110 + trackLen - 80), p.door_h + 45 + dropH / 2],
          operation: 'new_body',
          name: `TrackHanger${sign < 0 ? 'L' : 'R'}`,
        },
      });
      galvBodies.push(`Body${idx++}`);

      // Motor powerhead ceiling hanger angle-iron drops
      const headDropH = Math.max(120, ceilingZ - (railZ + headH / 2));
      cmds.push({
        command: 'solid.box',
        params: {
          length: 34,
          width: 34,
          height: headDropH,
          center: [sign * (headW / 2 - 25), headY, railZ + headH / 2 + headDropH / 2],
          operation: 'new_body',
          name: `MotorHanger${sign < 0 ? 'L' : 'R'}`,
        },
      });
      galvBodies.push(`Body${idx++}`);
    }

    // Motor hanger cross-bar at ceiling
    cmds.push({
      command: 'solid.box',
      params: {
        length: headW + 140,
        width: 42,
        height: 32,
        center: [0, headY, ceilingZ - 16],
        operation: 'new_body',
        name: 'MotorCeilingCrossbar',
      },
    });
    galvBodies.push(`Body${idx++}`);

    // 6. Steel-reinforced drive belt along T-rail
    cmds.push({
      command: 'solid.box',
      params: {
        length: 18,
        width: p.rail_len - 80,
        height: 16,
        center: [0, yC(95 + p.rail_len / 2), railZ + 28],
        operation: 'new_body',
        name: 'DriveBelt',
      },
    });
    beltBodies.push(`Body${idx++}`);

    // 7. Overhead motor powerhead housing (LiftMaster 87504-267 style)
    cmds.push({
      command: 'solid.box',
      params: {
        length: headW,
        width: headD,
        height: headH,
        center: [0, headY, railZ - 10],
        operation: 'new_body',
        name: 'OpenerMotorHead',
      },
    });
    motorBodies.push(`Body${idx++}`);

    // Integrated 360-degree camera dome underneath motor head
    cmds.push({
      command: 'solid.box',
      params: {
        length: 76,
        width: 76,
        height: 44,
        center: [0, headY - 60, railZ - headH / 2 - 30],
        operation: 'new_body',
        name: 'SmartCameraPod',
      },
    });
    motorBodies.push(`Body${idx++}`);

    // Dual glowing warm-white LED work light lenses on left & right of motor unit
    for (const sign of [-1, 1]) {
      cmds.push({
        command: 'solid.box',
        params: {
          length: 56,
          width: headD - 44,
          height: headH - 28,
          center: [sign * (headW / 2 + 24), headY, railZ - 10],
          operation: 'new_body',
          name: `LedLens${sign < 0 ? 'L' : 'R'}`,
        },
      });
      ledBodies.push(`Body${idx++}`);
    }

    // 8. Red emergency manual release T-handle hanging from trolley
    cmds.push({
      command: 'solid.box',
      params: {
        length: 12,
        width: 12,
        height: 480,
        center: [0, yC(320), railZ - 290],
        operation: 'new_body',
        name: 'EmergencyReleaseCord',
      },
    });
    beltBodies.push(`Body${idx++}`);

    cmds.push({
      command: 'solid.box',
      params: {
        length: 92,
        width: 28,
        height: 28,
        center: [0, yC(320), railZ - 540],
        operation: 'new_body',
        name: 'EmergencyReleaseHandle',
      },
    });
    redBodies.push(`Body${idx++}`);

    // 9. Symmetric ground reference floor anchor footpads under left & right jambs (grounds z = 0 cleanly)
    for (const sign of [-1, 1]) {
      cmds.push({
        command: 'solid.box',
        params: {
          length: 48,
          width: 48,
          height: 12,
          center: [sign * (p.door_w / 2 + 24), yC(105), 6],
          operation: 'new_body',
          name: `TrackFloorAnchor${sign < 0 ? 'L' : 'R'}`,
        },
      });
      galvBodies.push(`Body${idx++}`);
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: galvBodies, ...galvSteel } },
      { command: 'appearance.assign', params: { bodies: motorBodies, ...motorChassis } },
      { command: 'appearance.assign', params: { bodies: ledBodies, ...ledLens } },
      { command: 'appearance.assign', params: { bodies: beltBodies, ...driveBelt } },
      { command: 'appearance.assign', params: { bodies: redBodies, ...safetyAccent } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'door-garage-opener-3450',
      name: 'Belt-Drive Smart Garage Door Opener w/ T-Rail, J-Arm & Overhead Tracks',
      params: { door_w: 3450, door_h: 2400, rail_len: 3050, mount_h: 2580 },
    },
  ],
});

/**
 * UL 325 Photoelectric Garage Door Safety Reversing Sensors Pair (LiftMaster 41A5034 style)
 * mounted 6" (152 mm) off the garage floor on BOTH left & right sides of the garage opening.
 * Shares exact threshold origin `(0, 0, 0)` with `door-garage-sectional` & `door-garage-opener`.
 */
export const doorGarageSafetySensorsRecipe = Object.freeze({
  id: 'door-garage-safety-sensors',
  trade: 'fenestration',
  category: 'Garage & Overhead Doors',
  codeRef: 'UL 325 §31.1 (Photoelectric Safety Reversing Sensors, Max 6" AFF)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 65, maxTris: 2000 },
  parameterSchema: {
    opening_w: { type: 'number', min: 2200, max: 5500, unit: 'mm' },
    mount_h: { type: 'number', min: 100, max: 152, unit: 'mm' },
    jamb_offset: { type: 'number', min: 35, max: 120, unit: 'mm' },
  },
  validate(p) {
    if (p.mount_h > 152) return 'UL 325 requires safety sensors mounted no higher than 152 mm (6 in) above floor';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.opening_w + 2 * p.jamb_offset + 108, 1200, 96];
  },
  buildCommands(p) {
    const galvSteel = pbrLook('GalvanizedSensorBracket', '#B8C2CC', { metallic: 0.86, roughness: 0.28 });
    const sensorBlack = pbrLook('SensorAbsBlack', '#1C2026', { metallic: 0.15, roughness: 0.42 });
    const cautionYellow = pbrLook('Ul325CautionYellow', '#F59E0B', { metallic: 0.1, roughness: 0.36 });
    const amberLed = pbrLook('SenderAmberLed', '#FF9F1C', { metallic: 0.1, roughness: 0.12 });
    const greenLed = pbrLook('ReceiverGreenLed', '#22C55E', { metallic: 0.1, roughness: 0.12 });
    const lensGlass = pbrLook('IrOpticalLens', '#111827', { metallic: 0.35, roughness: 0.06 });

    const sideX = p.opening_w / 2 + p.jamb_offset;
    const sensorY = -3; // Centers sensor depth [47..143mm -> -48..+48mm] cleanly around Y = 0
    const cmds = [];
    const galvBodies = [];
    const blackBodies = [];
    const yellowBodies = [];
    const amberBodies = [];
    const greenBodies = [];
    const lensBodies = [];
    let idx = 1;

    for (const sign of [-1, 1]) {
      const sideLabel = sign < 0 ? 'LeftSender' : 'RightReceiver';
      // Floor base foot of low-voltage sensor wire protective conduit (grounds z = 0)
      cmds.push({
        command: 'solid.box',
        params: {
          length: 26,
          width: 26,
          height: 1200,
          center: [sign * (sideX + 34), sensorY - 22, 600],
          ...(idx === 1 ? {} : { operation: 'new_body' }),
          name: `${sideLabel}Conduit`,
        },
      });
      galvBodies.push(`Body${idx++}`);

      // Galvanized track-clip C-bracket + horizontal arm reaching inward
      cmds.push({
        command: 'solid.box',
        params: {
          length: 84,
          width: 54,
          height: 72,
          center: [sign * (sideX + 12), sensorY, p.mount_h],
          operation: 'new_body',
          name: `${sideLabel}Bracket`,
        },
      });
      galvBodies.push(`Body${idx++}`);

      // High-visibility UL 325 safety caution backing plate behind sensor bracket
      cmds.push({
        command: 'solid.box',
        params: {
          length: 14,
          width: 90,
          height: 110,
          center: [sign * (sideX + 44), sensorY, p.mount_h],
          operation: 'new_body',
          name: `${sideLabel}CautionPlate`,
        },
      });
      yellowBodies.push(`Body${idx++}`);

      // Matte-black photoelectric sensor housing aimed straight across the garage opening
      cmds.push({
        command: 'solid.box',
        params: {
          length: 62,
          width: 78,
          height: 68,
          center: [sign * (sideX - 24), sensorY + 12, p.mount_h],
          operation: 'new_body',
          name: `${sideLabel}Housing`,
        },
      });
      blackBodies.push(`Body${idx++}`);

      // Recessed infrared optical lens facing inward toward opposite jamb
      cmds.push({
        command: 'solid.box',
        params: {
          length: 14,
          width: 34,
          height: 34,
          center: [sign * (sideX - 58), sensorY + 12, p.mount_h],
          operation: 'new_body',
          name: `${sideLabel}IrLens`,
        },
      });
      lensBodies.push(`Body${idx++}`);

      // Glowing status LED beacon on top of sensor (Amber = Sender, Green = Receiver)
      cmds.push({
        command: 'solid.box',
        params: {
          length: 22,
          width: 22,
          height: 22,
          center: [sign * (sideX - 24), sensorY + 12, p.mount_h + 44],
          operation: 'new_body',
          name: `${sideLabel}StatusLed`,
        },
      });
      if (sign < 0) amberBodies.push(`Body${idx++}`);
      else greenBodies.push(`Body${idx++}`);
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: galvBodies, ...galvSteel } },
      { command: 'appearance.assign', params: { bodies: blackBodies, ...sensorBlack } },
      { command: 'appearance.assign', params: { bodies: yellowBodies, ...cautionYellow } },
      { command: 'appearance.assign', params: { bodies: amberBodies, ...amberLed } },
      { command: 'appearance.assign', params: { bodies: greenBodies, ...greenLed } },
      { command: 'appearance.assign', params: { bodies: lensBodies, ...lensGlass } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'door-garage-safety-sensors-3450',
      name: 'UL 325 Photoelectric Garage Door Safety Reversing Sensors Pair (6" AFF)',
      params: { opening_w: 3450, mount_h: 152, jamb_offset: 70 },
    },
  ],
});

export const FENESTRATION_RECIPES = Object.freeze([
  windowDoubleHungRecipe,
  windowCasementRecipe,
  windowPictureTransomRecipe,
  windowAwningRecipe,
  windowHorizontalSliderRecipe,
  windowBay3LiteRecipe,
  doorCraftsmanEntryRecipe,
  doorFrenchDoubleRecipe,
  doorSlidingPatioRecipe,
  doorInterior6PanelRecipe,
  doorSlidingBarnRecipe,
  doorGarageSectionalRecipe,
  doorGarageOpenerRecipe,
  doorGarageSafetySensorsRecipe,
]);
