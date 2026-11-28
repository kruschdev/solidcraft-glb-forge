/**
 * @module recipes/fenestration-extra
 * @description Extended architectural Windows & Doors parametric B-rep families (10 additional types,
 * bringing total fenestration types to 22):
 *   Windows (+5):
 *   1. `window-arch-top`            — Half-Round / Palladian Arch-Top Sunburst Window
 *   2. `window-bow-4lite`           — 4-Lite Projecting Architectural Bow Window w/ Copper Canopy
 *   3. `window-round-accent`        — Circular Bullseye Accent Window w/ Cross Muntins
 *   4. `window-garden-greenhouse`   — Projecting Kitchen Garden / Greenhouse Box Window
 *   5. `window-basement-hopper`     — Inward-Tilting Basement Hopper Window w/ Foundation Buck
 *   Doors (+5):
 *   6. `door-shaker-2panel`         — Modern 2-Panel / 3-Panel Shaker Interior Prehung Door
 *   7. `door-louvered-bifold`       — Paired Louvered Bi-Fold Closet Door w/ Overhead Track
 *   8. `door-pocket-frame`          — Interior Pocket Door Assembly w/ Split-Stud Cavity Frame
 *   9. `door-entry-sidelites`       — Grand Entry Door w/ Dual Flanking Sidelites & Transom
 *  10. `door-commercial-fire`       — UL 90-Min Hollow-Metal Fire Door w/ Vision Lite & Panic Bar
 *
 * Coordinate convention: SolidCraft +Z = Three.js +Y (up, bottom rests on z = 0);
 * SolidCraft -Y = Three.js +Z (front face toward studio camera).
 */

import { pbrLook } from '../schema.js';

const WHITE_TRIM = pbrLook('FenestrationWhiteTrim', '#F2F1EC', { metallic: 0.0, roughness: 0.38 });
const BRONZE_CLAD = pbrLook('DarkBronzeClad', '#2F2C29', { metallic: 0.48, roughness: 0.40 });
const GLASS_BLUE = pbrLook('LowEGlazing', '#B9D6E6', { metallic: 0.14, roughness: 0.08 });
const NICKEL_HW = pbrLook('SatinNickelHardware', '#BFC5CC', { metallic: 0.90, roughness: 0.26 });
const BRASS_HW = pbrLook('SatinBrassHardware', '#CFA656', { metallic: 0.92, roughness: 0.24 });
const IRON_BLACK = pbrLook('MatteBlackHardware', '#242629', { metallic: 0.65, roughness: 0.44 });
const COPPER_HOOD = pbrLook('StandingCopperHood', '#B36744', { metallic: 0.88, roughness: 0.30 });

/**
 * Helper: emit polygonal semicircular arch points in 2D [x, z] for a clean chord-controlled B-rep.
 * Using a faceted polyline arch with `segs` segments keeps triangle counts super crisp and predictable.
 */
function semiArchRingPoints(cx, zBase, rOuter, rInner, segs = 16) {
  const pts = [];
  for (let i = 0; i <= segs; i += 1) {
    const theta = (Math.PI * i) / segs;
    pts.push([Number((cx + rOuter * Math.cos(theta)).toFixed(2)), Number((zBase + rOuter * Math.sin(theta)).toFixed(2))]);
  }
  for (let i = segs; i >= 0; i -= 1) {
    const theta = (Math.PI * i) / segs;
    pts.push([Number((cx + rInner * Math.cos(theta)).toFixed(2)), Number((zBase + rInner * Math.sin(theta)).toFixed(2))]);
  }
  return pts;
}

function semiArchDiskPoints(cx, zBase, r, segs = 16) {
  const pts = [];
  for (let i = 0; i <= segs; i += 1) {
    const theta = (Math.PI * i) / segs;
    pts.push([Number((cx + r * Math.cos(theta)).toFixed(2)), Number((zBase + r * Math.sin(theta)).toFixed(2))]);
  }
  return pts;
}

export const windowArchTopRecipe = Object.freeze({
  id: 'window-arch-top',
  trade: 'fenestration',
  category: 'Windows',
  codeRef: 'AAMA 101 / WDMA (Half-Round Palladian Arch-Top)',
  mode: 'rebuild',
  defaultChordMm: 0.8,
  budgets: { maxKb: 70, maxTris: 2200 },
  parameterSchema: {
    win_w: { type: 'number', min: 700, max: 1850, unit: 'mm' },
    leg_h: { type: 'number', min: 0, max: 1400, unit: 'mm' },
    frame_d: { type: 'number', min: 100, max: 180, unit: 'mm' },
  },
  validate(p) {
    if (p.win_w < 600) return 'win_w must be at least 600 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.win_w, p.leg_h + p.win_w / 2, p.frame_d];
  },
  buildCommands(p) {
    const rOut = p.win_w / 2;
    const frameT = 48;
    const rIn = rOut - frameT;
    const zSpring = p.leg_h;
    const yBack = p.frame_d / 2;

    const cmds = [];
    const whiteBodies = [];
    const glassBodies = [];
    let idx = 1;

    // 1. Semicircular outer arch casing extruded forward along -Y from +frame_d/2 -> -frame_d/2
    cmds.push(
      {
        command: 'sketch.create',
        params: { plane: { origin: [0, yBack, 0], x_dir: [1, 0, 0], y_dir: [0, 0, 1] }, name: 'ArchRingSk' },
      },
      {
        command: 'sketch.line',
        params: { points: semiArchRingPoints(0, zSpring, rOut, rIn, 18), closed: true },
      },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: { sketch: 'ArchRingSk', distance: p.frame_d, name: 'ArchHeadFrame' },
      },
    );
    whiteBodies.push(`Body${idx++}`);

    // Bottom sill across full width
    cmds.push({
      command: 'solid.box',
      params: {
        length: p.win_w,
        width: p.frame_d,
        height: frameT,
        center: [0, 0, frameT / 2],
        operation: 'new_body',
        name: 'ArchSill',
      },
    });
    whiteBodies.push(`Body${idx++}`);

    // If Palladian / spring-line leg_h > frameT, add vertical jamb legs + horizontal transom bar + lower glass
    if (p.leg_h > frameT + 20) {
      const legBodyH = p.leg_h - frameT;
      cmds.push(
        {
          command: 'solid.box',
          params: {
            length: frameT,
            width: p.frame_d,
            height: legBodyH,
            center: [-(rOut - frameT / 2), 0, frameT + legBodyH / 2],
            operation: 'new_body',
            name: 'ArchLegL',
          },
        },
        {
          command: 'solid.box',
          params: {
            length: frameT,
            width: p.frame_d,
            height: legBodyH,
            center: [rOut - frameT / 2, 0, frameT + legBodyH / 2],
            operation: 'new_body',
            name: 'ArchLegR',
          },
        },
        {
          command: 'solid.box',
          params: {
            length: p.win_w - 2 * frameT,
            width: p.frame_d - 20,
            height: 36,
            center: [0, 0, zSpring],
            operation: 'new_body',
            name: 'SpringTransomBar',
          },
        },
        {
          command: 'solid.box',
          params: {
            length: p.win_w - 2 * frameT + 6,
            width: 12,
            height: legBodyH + 6,
            center: [0, -8, frameT + legBodyH / 2],
            operation: 'new_body',
            name: 'LowerRectGlass',
          },
        },
      );
      whiteBodies.push(`Body${idx}`, `Body${idx + 1}`, `Body${idx + 2}`);
      glassBodies.push(`Body${idx + 3}`);
      idx += 4;
    }

    // Semicircular glass lite inside arch
    cmds.push(
      {
        command: 'sketch.create',
        params: { plane: { origin: [0, -2, 0], x_dir: [1, 0, 0], y_dir: [0, 0, 1] }, name: 'ArchGlassSk' },
      },
      {
        command: 'sketch.line',
        params: { points: semiArchDiskPoints(0, Math.max(zSpring, frameT - 2), rIn + 4, 18), closed: true },
      },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: { sketch: 'ArchGlassSk', distance: 12, operation: 'new_body', name: 'ArchGlassPane' },
      },
    );
    glassBodies.push(`Body${idx++}`);

    // Sunburst hub semicircle + 3 radial spoke muntins (45°, 90°, 135°)
    const rHub = Math.max(70, rIn * 0.24);
    const zHub = Math.max(zSpring, frameT);
    cmds.push(
      {
        command: 'sketch.create',
        params: { plane: { origin: [0, 6, 0], x_dir: [1, 0, 0], y_dir: [0, 0, 1] }, name: 'SunburstHubSk' },
      },
      {
        command: 'sketch.line',
        params: { points: semiArchRingPoints(0, zHub, rHub, Math.max(18, rHub - 22), 12), closed: true },
      },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: { sketch: 'SunburstHubSk', distance: 26, operation: 'new_body', name: 'SunburstHub' },
      },
    );
    whiteBodies.push(`Body${idx++}`);

    for (const [deg, tag] of [
      [45, 'Spoke45'],
      [90, 'Spoke90'],
      [135, 'Spoke135'],
    ]) {
      const rad = (deg * Math.PI) / 180;
      const dx = Math.cos(rad);
      const dz = Math.sin(rad);
      const nx = -dz * 10;
      const nz = dx * 10;
      const r0 = rHub - 4;
      const r1 = rIn + 2;
      const sk = `Sun${tag}`;
      cmds.push(
        {
          command: 'sketch.create',
          params: { plane: { origin: [0, 6, 0], x_dir: [1, 0, 0], y_dir: [0, 0, 1] }, name: sk },
        },
        {
          command: 'sketch.line',
          params: {
            points: [
              [Number((r0 * dx + nx).toFixed(2)), Number((zHub + r0 * dz + nz).toFixed(2))],
              [Number((r1 * dx + nx).toFixed(2)), Number((zHub + r1 * dz + nz).toFixed(2))],
              [Number((r1 * dx - nx).toFixed(2)), Number((zHub + r1 * dz - nz).toFixed(2))],
              [Number((r0 * dx - nx).toFixed(2)), Number((zHub + r0 * dz - nz).toFixed(2))],
            ],
            closed: true,
          },
        },
        { command: 'sketch.finish', params: {} },
        {
          command: 'solid.extrude',
          params: { sketch: sk, distance: 26, operation: 'new_body', name: tag },
        },
      );
      whiteBodies.push(`Body${idx++}`);
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: whiteBodies, ...WHITE_TRIM } },
      { command: 'appearance.assign', params: { bodies: glassBodies, ...GLASS_BLUE } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'window-arch-top-palladian-1219x1524',
      name: '4′-0″ × 5′-0″ Palladian Arch-Top Sunburst Window',
      params: { win_w: 1219, leg_h: 914, frame_d: 125 },
    },
  ],
});

export const windowBow4LiteRecipe = Object.freeze({
  id: 'window-bow-4lite',
  trade: 'fenestration',
  category: 'Windows',
  codeRef: 'IRC R308 (4-Lite Swept Architectural Bow Window)',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 70, maxTris: 2000 },
  parameterSchema: {
    bow_w: { type: 'number', min: 1800, max: 3200, unit: 'mm' },
    bow_h: { type: 'number', min: 1100, max: 1850, unit: 'mm' },
    proj_d: { type: 'number', min: 280, max: 550, unit: 'mm' },
  },
  validate(p) {
    if (p.proj_d >= p.bow_w * 0.35) return 'proj_d too deep for bow_w';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.bow_w, p.bow_h, p.proj_d];
  },
  buildCommands(p) {
    // 5 arc vertices along a smooth 4-segment bow curve from -bow_w/2 to +bow_w/2
    const halfW = p.bow_w / 2;
    const yBack = p.proj_d / 2;
    const yFront = -p.proj_d / 2;
    const seatH = 42;
    const roofH = 140;
    const bodyH = p.bow_h - seatH - roofH;

    // 5 exterior vertices (x, y) forming 4 equal-chord faceted bow windows
    const pts = [
      [-halfW, yBack],
      [-halfW * 0.56, yBack - p.proj_d * 0.72],
      [0, yFront],
      [halfW * 0.56, yBack - p.proj_d * 0.72],
      [halfW, yBack],
    ].map(([x, y]) => [Number(x.toFixed(2)), Number(y.toFixed(2))]);

    const cmds = [];
    const whiteBodies = [];
    const glassBodies = [];
    let idx = 1;

    // 1. Bow seat board resting on z = 0
    cmds.push(
      {
        command: 'sketch.create',
        params: { plane: { origin: [0, 0, 0], x_dir: [1, 0, 0], y_dir: [0, 1, 0] }, name: 'BowSeatSk' },
      },
      { command: 'sketch.line', params: { points: pts, closed: true } },
      { command: 'sketch.finish', params: {} },
      { command: 'solid.extrude', params: { sketch: 'BowSeatSk', distance: seatH, name: 'BowSeatBoard' } },
    );
    whiteBodies.push(`Body${idx++}`);

    // 2. Top head board below copper hood
    cmds.push(
      {
        command: 'sketch.create',
        params: { plane: { origin: [0, 0, seatH + bodyH], x_dir: [1, 0, 0], y_dir: [0, 1, 0] }, name: 'BowHeadSk' },
      },
      { command: 'sketch.line', params: { points: pts, closed: true } },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: { sketch: 'BowHeadSk', distance: 26, operation: 'new_body', name: 'BowHeadBoard' },
      },
    );
    whiteBodies.push(`Body${idx++}`);

    // 3. 5 vertical structural mullions at each bow vertex
    for (let i = 0; i < pts.length; i += 1) {
      const [vx, vy] = pts[i];
      const insetX = i === 0 ? 22 : i === 4 ? -22 : 0;
      const insetY = i === 0 || i === 4 ? -22 : 22;
      cmds.push({
        command: 'solid.box',
        params: {
          length: 44,
          width: 44,
          height: bodyH,
          center: [vx + insetX, vy + insetY, seatH + bodyH / 2],
          operation: 'new_body',
          name: `BowMullion${i + 1}`,
        },
      });
      whiteBodies.push(`Body${idx++}`);
    }

    // 4. 4 angled glazed lite panels connecting consecutive vertices (clamped inside y <= yBack)
    for (let s = 0; s < 4; s += 1) {
      const [x0, y0] = pts[s];
      const [x1, y1] = pts[s + 1];
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      // Inward normal pointing toward +Y (back of bow)
      const nx = -dy / len;
      const ny = dx / len;
      const gT = 14;
      const inset = 14;
      // Pull endpoints slightly inward along chord so glass terminates inside the mullions and never exceeds yBack
      const ux = dx / len;
      const uy = dy / len;
      const trim = 22;
      const ax = x0 + ux * trim;
      const ay = y0 + uy * trim;
      const bx = x1 - ux * trim;
      const by = y1 - uy * trim;
      const sk = `BowGlassSk${s + 1}`;
      cmds.push(
        {
          command: 'sketch.create',
          params: { plane: { origin: [0, 0, seatH], x_dir: [1, 0, 0], y_dir: [0, 1, 0] }, name: sk },
        },
        {
          command: 'sketch.line',
          params: {
            points: [
              [Number((ax + nx * inset).toFixed(2)), Number(Math.min(yBack, ay + ny * inset).toFixed(2))],
              [Number((bx + nx * inset).toFixed(2)), Number(Math.min(yBack, by + ny * inset).toFixed(2))],
              [Number((bx + nx * (inset + gT)).toFixed(2)), Number(Math.min(yBack, by + ny * (inset + gT)).toFixed(2))],
              [Number((ax + nx * (inset + gT)).toFixed(2)), Number(Math.min(yBack, ay + ny * (inset + gT)).toFixed(2))],
            ],
            closed: true,
          },
        },
        { command: 'sketch.finish', params: {} },
        {
          command: 'solid.extrude',
          params: { sketch: sk, distance: bodyH, operation: 'new_body', name: `BowGlass${s + 1}` },
        },
      );
      glassBodies.push(`Body${idx++}`);
    }

    // 5. Lofted copper hipped roof canopy from head board to back wall ridge
    const ridgePts = [
      [-halfW, yBack],
      [-halfW * 0.56, yBack - 12],
      [0, yBack - 18],
      [halfW * 0.56, yBack - 12],
      [halfW, yBack],
    ].map(([x, y]) => [Number(x.toFixed(2)), Number(y.toFixed(2))]);
    cmds.push(
      {
        command: 'sketch.create',
        params: { plane: { origin: [0, 0, seatH + bodyH + 26], x_dir: [1, 0, 0], y_dir: [0, 1, 0] }, name: 'BowRoofBot' },
      },
      { command: 'sketch.line', params: { points: pts, closed: true } },
      { command: 'sketch.finish', params: {} },
      {
        command: 'sketch.create',
        params: { plane: { origin: [0, 0, p.bow_h], x_dir: [1, 0, 0], y_dir: [0, 1, 0] }, name: 'BowRoofTop' },
      },
      { command: 'sketch.line', params: { points: ridgePts, closed: true } },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.loft',
        params: {
          sections: [{ sketch: 'BowRoofBot' }, { sketch: 'BowRoofTop' }],
          operation: 'new_body',
          name: 'BowCopperRoof',
        },
      },
    );
    const roofBody = `Body${idx++}`;

    cmds.push(
      { command: 'appearance.assign', params: { bodies: whiteBodies, ...WHITE_TRIM } },
      { command: 'appearance.assign', params: { bodies: glassBodies, ...GLASS_BLUE } },
      { command: 'appearance.assign', params: { bodies: [roofBody], ...COPPER_HOOD } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'window-bow-4lite-2438x1524',
      name: '8′-0″ × 5′-0″ 4-Lite Swept Architectural Bow Window w/ Copper Hood',
      params: { bow_w: 2438, bow_h: 1524, proj_d: 400 },
    },
  ],
});

export const windowRoundAccentRecipe = Object.freeze({
  id: 'window-round-accent',
  trade: 'fenestration',
  category: 'Windows',
  codeRef: 'WDMA (Circular Accent / Bullseye Window)',
  mode: 'rebuild',
  defaultChordMm: 1.4,
  budgets: { maxKb: 65, maxTris: 2000 },
  parameterSchema: {
    diameter: { type: 'number', min: 500, max: 1400, unit: 'mm' },
    frame_d: { type: 'number', min: 100, max: 180, unit: 'mm' },
  },
  validate(p) {
    if (p.diameter < 450) return 'diameter too small';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.diameter, p.diameter, p.frame_d];
  },
  buildCommands(p) {
    const rOut = p.diameter / 2;
    const frameT = 52;
    const rIn = rOut - frameT;
    const zC = rOut;

    const cmds = [
      // Annular circular outer frame extruded along -Y from +frame_d/2 -> -frame_d/2
      {
        command: 'sketch.create',
        params: { plane: { origin: [0, p.frame_d / 2, 0], x_dir: [1, 0, 0], y_dir: [0, 0, 1] }, name: 'RoundFrameSk' },
      },
      { command: 'sketch.circle.center', params: { center: [0, zC], radius: rOut } },
      { command: 'sketch.circle.center', params: { center: [0, zC], radius: rIn } },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: { sketch: 'RoundFrameSk', distance: p.frame_d, name: 'RoundOuterFrame' },
      },
      // Inner glazing disk
      {
        command: 'sketch.create',
        params: { plane: { origin: [0, 6, 0], x_dir: [1, 0, 0], y_dir: [0, 0, 1] }, name: 'RoundGlassSk' },
      },
      { command: 'sketch.circle.center', params: { center: [0, zC], radius: rIn + 4 } },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: { sketch: 'RoundGlassSk', distance: 12, operation: 'new_body', name: 'RoundGlassPane' },
      },
      // 4-lite architectural cross muntins (vertical + horizontal) + keystone blocks at 12/3/6/9 o'clock
      {
        command: 'solid.box',
        params: {
          length: 24,
          width: 30,
          height: rIn * 2 + 4,
          center: [0, 0, zC],
          operation: 'new_body',
          name: 'CrossMuntinV',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: rIn * 2 + 4,
          width: 30,
          height: 24,
          center: [0, 0, zC],
          operation: 'new_body',
          name: 'CrossMuntinH',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1', 'Body3', 'Body4'], ...WHITE_TRIM } },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...GLASS_BLUE } },
    ];
    return cmds;
  },
  variants: [
    {
      slug: 'window-round-accent-914',
      name: '36″ Circular Bullseye Accent Window w/ Cross Grilles',
      params: { diameter: 914, frame_d: 125 },
    },
  ],
});

export const windowGardenGreenhouseRecipe = Object.freeze({
  id: 'window-garden-greenhouse',
  trade: 'fenestration',
  category: 'Windows',
  codeRef: 'AAMA 101 (Projecting Kitchen Garden Box Window)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 65, maxTris: 1600 },
  parameterSchema: {
    win_w: { type: 'number', min: 900, max: 1600, unit: 'mm' },
    win_h: { type: 'number', min: 850, max: 1350, unit: 'mm' },
    proj_d: { type: 'number', min: 350, max: 520, unit: 'mm' },
  },
  validate(p) {
    if (p.proj_d >= p.win_h * 0.6) return 'proj_d too deep for win_h';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.win_w, p.win_h, p.proj_d];
  },
  buildCommands(p) {
    const baseH = 44;
    const frameT = 40;
    const slopeDrop = 140;
    const yBack = p.proj_d / 2;
    const yFront = -p.proj_d / 2;
    const zFrontTop = p.win_h - slopeDrop;
    const shelfGlass = pbrLook('TemperedShelfGlass', '#CBE3EE', { metallic: 0.12, roughness: 0.06 });

    const cmds = [
      // Insulated birch/vinyl seat deck resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.win_w,
          width: p.proj_d,
          height: baseH,
          center: [0, 0, baseH / 2],
          name: 'GardenSeatDeck',
        },
      },
      // Back wall perimeter frame (left, right, top header)
      {
        command: 'solid.box',
        params: {
          length: frameT,
          width: frameT,
          height: p.win_h - baseH,
          center: [-(p.win_w / 2 - frameT / 2), yBack - frameT / 2, baseH + (p.win_h - baseH) / 2],
          operation: 'new_body',
          name: 'BackPostL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: frameT,
          width: frameT,
          height: p.win_h - baseH,
          center: [p.win_w / 2 - frameT / 2, yBack - frameT / 2, baseH + (p.win_h - baseH) / 2],
          operation: 'new_body',
          name: 'BackPostR',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.win_w,
          width: frameT,
          height: frameT,
          center: [0, yBack - frameT / 2, p.win_h - frameT / 2],
          operation: 'new_body',
          name: 'BackHeader',
        },
      },
      // Front shorter corner posts + front horizontal drip rail
      {
        command: 'solid.box',
        params: {
          length: frameT,
          width: frameT,
          height: zFrontTop - baseH,
          center: [-(p.win_w / 2 - frameT / 2), yFront + frameT / 2, baseH + (zFrontTop - baseH) / 2],
          operation: 'new_body',
          name: 'FrontPostL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: frameT,
          width: frameT,
          height: zFrontTop - baseH,
          center: [p.win_w / 2 - frameT / 2, yFront + frameT / 2, baseH + (zFrontTop - baseH) / 2],
          operation: 'new_body',
          name: 'FrontPostR',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.win_w,
          width: frameT,
          height: frameT,
          center: [0, yFront + frameT / 2, zFrontTop - frameT / 2],
          operation: 'new_body',
          name: 'FrontEaveRail',
        },
      },
    ];
    const whiteBodies = ['Body1', 'Body2', 'Body3', 'Body4', 'Body5', 'Body6', 'Body7'];
    const glassBodies = [];
    let idx = 8;

    // Left & right sloped top rafters (extruded along X)
    for (const [xOrigin, tag] of [
      [-p.win_w / 2, 'L'],
      [p.win_w / 2 - frameT, 'R'],
    ]) {
      const sk = `RafterSk${tag}`;
      cmds.push(
        {
          command: 'sketch.create',
          params: { plane: { origin: [xOrigin, 0, 0], x_dir: [0, 1, 0], y_dir: [0, 0, 1] }, name: sk },
        },
        {
          command: 'sketch.line',
          params: {
            points: [
              [yFront, zFrontTop],
              [yBack, p.win_h],
              [yBack, p.win_h - frameT],
              [yFront, zFrontTop - frameT],
            ],
            closed: true,
          },
        },
        { command: 'sketch.finish', params: {} },
        {
          command: 'solid.extrude',
          params: { sketch: sk, distance: frameT, operation: 'new_body', name: `SlopeRafter${tag}` },
        },
      );
      whiteBodies.push(`Body${idx++}`);
    }

    // Sloped greenhouse top skylight glass pane
    cmds.push(
      {
        command: 'sketch.create',
        params: { plane: { origin: [-(p.win_w / 2 - frameT), 0, 0], x_dir: [0, 1, 0], y_dir: [0, 0, 1] }, name: 'TopGlassSk' },
      },
      {
        command: 'sketch.line',
        params: {
          points: [
            [yFront + 10, zFrontTop - 6],
            [yBack - 10, p.win_h - 6],
            [yBack - 10, p.win_h - 18],
            [yFront + 10, zFrontTop - 18],
          ],
          closed: true,
        },
      },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: { sketch: 'TopGlassSk', distance: p.win_w - 2 * frameT, operation: 'new_body', name: 'SkylightGlass' },
      },
    );
    glassBodies.push(`Body${idx++}`);

    // Front picture glass + left & right trapezoidal side vent panes
    cmds.push({
      command: 'solid.box',
      params: {
        length: p.win_w - 2 * frameT + 6,
        width: 12,
        height: zFrontTop - baseH - frameT + 6,
        center: [0, yFront + frameT / 2, baseH + (zFrontTop - baseH - frameT) / 2],
        operation: 'new_body',
        name: 'FrontGardenGlass',
      },
    });
    glassBodies.push(`Body${idx++}`);

    for (const [xGlass, tag] of [
      [-(p.win_w / 2 - frameT / 2 + 6), 'L'],
      [p.win_w / 2 - frameT / 2 - 6, 'R'],
    ]) {
      const sk = `SideGlassSk${tag}`;
      cmds.push(
        {
          command: 'sketch.create',
          params: { plane: { origin: [xGlass, 0, 0], x_dir: [0, 1, 0], y_dir: [0, 0, 1] }, name: sk },
        },
        {
          command: 'sketch.line',
          params: {
            points: [
              [yFront + frameT - 2, baseH],
              [yBack - frameT + 2, baseH],
              [yBack - frameT + 2, p.win_h - frameT],
              [yFront + frameT - 2, zFrontTop - frameT],
            ],
            closed: true,
          },
        },
        { command: 'sketch.finish', params: {} },
        {
          command: 'solid.extrude',
          params: { sketch: sk, distance: 12, operation: 'new_body', name: `SideVentGlass${tag}` },
        },
      );
      glassBodies.push(`Body${idx++}`);
    }

    // Interior mid-height tempered glass plant shelf
    cmds.push({
      command: 'solid.box',
      params: {
        length: p.win_w - 2 * frameT - 12,
        width: p.proj_d - 2 * frameT - 24,
        height: 10,
        center: [0, 0, baseH + (zFrontTop - baseH) * 0.48],
        operation: 'new_body',
        name: 'InteriorPlantShelf',
      },
    });
    const shelfBody = `Body${idx++}`;

    cmds.push(
      { command: 'appearance.assign', params: { bodies: whiteBodies, ...WHITE_TRIM } },
      { command: 'appearance.assign', params: { bodies: glassBodies, ...GLASS_BLUE } },
      { command: 'appearance.assign', params: { bodies: [shelfBody], ...shelfGlass } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'window-garden-greenhouse-1219x1067',
      name: '48″ × 42″ Projecting Kitchen Garden Greenhouse Window',
      params: { win_w: 1219, win_h: 1067, proj_d: 432 },
    },
  ],
});

export const windowBasementHopperRecipe = Object.freeze({
  id: 'window-basement-hopper',
  trade: 'fenestration',
  category: 'Windows',
  codeRef: 'IRC R310 / AAMA (Tilt-In Basement Hopper)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 55, maxTris: 1400 },
  parameterSchema: {
    win_w: { type: 'number', min: 650, max: 1100, unit: 'mm' },
    win_h: { type: 'number', min: 350, max: 650, unit: 'mm' },
    buck_d: { type: 'number', min: 150, max: 250, unit: 'mm' },
  },
  validate(p) {
    if (p.win_w < 600) return 'win_w too narrow for hopper window';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.win_w, p.win_h, p.buck_d];
  },
  buildCommands(p) {
    const buckT = 36;
    const innerW = p.win_w - 2 * buckT;
    const innerH = p.win_h - 2 * buckT;
    const sashT = 26;
    const tiltIn = Math.min(80, p.buck_d * 0.42);
    const yFront = -p.buck_d / 2 + 24;
    const yTopIn = yFront + tiltIn;
    const zBot = buckT;
    const zTop = p.win_h - buckT;
    const concreteBuck = pbrLook('GalvConcreteBuck', '#7D848C', { metallic: 0.55, roughness: 0.50 });

    const cmds = [
      // Heavy foundation buck perimeter frame (bottom, top, left, right)
      {
        command: 'solid.box',
        params: { length: p.win_w, width: p.buck_d, height: buckT, center: [0, 0, buckT / 2], name: 'BuckSill' },
      },
      {
        command: 'solid.box',
        params: {
          length: p.win_w,
          width: p.buck_d,
          height: buckT,
          center: [0, 0, p.win_h - buckT / 2],
          operation: 'new_body',
          name: 'BuckHead',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: buckT,
          width: p.buck_d,
          height: innerH,
          center: [-(p.win_w / 2 - buckT / 2), 0, p.win_h / 2],
          operation: 'new_body',
          name: 'BuckJambL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: buckT,
          width: p.buck_d,
          height: innerH,
          center: [p.win_w / 2 - buckT / 2, 0, p.win_h / 2],
          operation: 'new_body',
          name: 'BuckJambR',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1', 'Body2', 'Body3', 'Body4'], ...concreteBuck } },
    ];

    const whiteBodies = [];
    let idx = 5;

    // Inward-tilting bottom-hinged vinyl hopper sash stiles (left & right, extruded along X)
    for (const [xStart, tag] of [
      [-innerW / 2, 'L'],
      [innerW / 2 - sashT, 'R'],
    ]) {
      const sk = `HopStile${tag}`;
      cmds.push(
        {
          command: 'sketch.create',
          params: { plane: { origin: [xStart, 0, 0], x_dir: [0, 1, 0], y_dir: [0, 0, 1] }, name: sk },
        },
        {
          command: 'sketch.line',
          params: {
            points: [
              [yFront, zBot],
              [yTopIn, zTop],
              [yTopIn + 24, zTop],
              [yFront + 24, zBot],
            ],
            closed: true,
          },
        },
        { command: 'sketch.finish', params: {} },
        {
          command: 'solid.extrude',
          params: { sketch: sk, distance: sashT, operation: 'new_body', name: `HopperStile${tag}` },
        },
      );
      whiteBodies.push(`Body${idx++}`);
    }

    // Bottom hinge rail + inward-tilted top sash rail
    cmds.push(
      {
        command: 'solid.box',
        params: {
          length: innerW,
          width: 24,
          height: sashT,
          center: [0, yFront + 12, zBot + sashT / 2],
          operation: 'new_body',
          name: 'HopperBotRail',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: innerW,
          width: 24,
          height: sashT,
          center: [0, yTopIn + 12, zTop - sashT / 2],
          operation: 'new_body',
          name: 'HopperTopRail',
        },
      },
    );
    whiteBodies.push(`Body${idx}`, `Body${idx + 1}`);
    idx += 2;

    // Tilted insulated glass pane
    cmds.push(
      {
        command: 'sketch.create',
        params: { plane: { origin: [-(innerW / 2 - sashT), 0, 0], x_dir: [0, 1, 0], y_dir: [0, 0, 1] }, name: 'HopGlassSk' },
      },
      {
        command: 'sketch.line',
        params: {
          points: [
            [yFront + 7, zBot + sashT - 2],
            [yTopIn + 7, zTop - sashT + 2],
            [yTopIn + 17, zTop - sashT + 2],
            [yFront + 17, zBot + sashT - 2],
          ],
          closed: true,
        },
      },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: { sketch: 'HopGlassSk', distance: innerW - 2 * sashT, operation: 'new_body', name: 'HopperGlass' },
      },
    );
    const glassBody = `Body${idx++}`;

    // Top spring cam latch handle
    cmds.push({
      command: 'solid.box',
      params: {
        length: 56,
        width: 18,
        height: 16,
        center: [0, yTopIn + 22, zTop - 16],
        operation: 'new_body',
        name: 'HopperLatch',
      },
    });
    const latchBody = `Body${idx++}`;

    cmds.push(
      { command: 'appearance.assign', params: { bodies: whiteBodies, ...WHITE_TRIM } },
      { command: 'appearance.assign', params: { bodies: [glassBody], ...GLASS_BLUE } },
      { command: 'appearance.assign', params: { bodies: [latchBody], ...IRON_BLACK } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'window-basement-hopper-813x457',
      name: '32″ × 18″ Tilt-In Vinyl Basement Hopper Window w/ Foundation Buck',
      params: { win_w: 813, win_h: 457, buck_d: 200 },
    },
  ],
});

export const doorShaker2PanelRecipe = Object.freeze({
  id: 'door-shaker-2panel',
  trade: 'fenestration',
  category: 'Interior & Patio Doors',
  codeRef: 'WDMA I.S.1A (Modern Shaker Solid-Core Interior)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 60, maxTris: 1400 },
  parameterSchema: {
    door_w: { type: 'number', min: 610, max: 965, unit: 'mm' },
    door_h: { type: 'number', min: 1980, max: 2440, unit: 'mm' },
    jamb_d: { type: 'number', min: 100, max: 160, unit: 'mm' },
    panels: { type: 'integer', min: 2, max: 5, unit: '' },
  },
  validate(p) {
    if (p.door_w < 600) return 'door_w too narrow for shaker door';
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
    const shakerCoat = pbrLook('ShakerWarmGrey', '#DDDAD2', { metallic: 0.0, roughness: 0.42 });
    const recessShade = pbrLook('ShakerRecessPanel', '#C8C5BC', { metallic: 0.0, roughness: 0.48 });

    const cmds = [
      {
        command: 'solid.box',
        params: {
          length: trimW,
          width: p.jamb_d,
          height: outerH,
          center: [-(p.door_w / 2 + trimW / 2), 0, outerH / 2],
          name: 'ShakerCasingL',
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
          name: 'ShakerCasingR',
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
          name: 'ShakerHeader',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1', 'Body2', 'Body3'], ...WHITE_TRIM } },
      // Solid-core recessed slab core (recessed by 8 mm behind front stiles/rails)
      {
        command: 'solid.box',
        params: {
          length: p.door_w - 6,
          width: slabT - 12,
          height: p.door_h - 10,
          center: [0, -6, 5 + (p.door_h - 10) / 2],
          operation: 'new_body',
          name: 'ShakerCore',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body4'], ...recessShade } },
    ];

    // Raised perimeter stiles + (panels + 1) horizontal cross rails creating true square-sticking shaker pockets
    const stileW = 115;
    const railH = p.panels >= 4 ? 105 : 145;
    const yFrontOverlay = -6 - (slabT - 12) / 2 - 5;
    const overlayBodies = [];
    let idx = 5;

    cmds.push(
      {
        command: 'solid.box',
        params: {
          length: stileW,
          width: 10,
          height: p.door_h - 10,
          center: [-(p.door_w - 6) / 2 + stileW / 2, yFrontOverlay, 5 + (p.door_h - 10) / 2],
          operation: 'new_body',
          name: 'ShakerStileL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: stileW,
          width: 10,
          height: p.door_h - 10,
          center: [(p.door_w - 6) / 2 - stileW / 2, yFrontOverlay, 5 + (p.door_h - 10) / 2],
          operation: 'new_body',
          name: 'ShakerStileR',
        },
      },
    );
    overlayBodies.push(`Body${idx}`, `Body${idx + 1}`);
    idx += 2;

    const innerSpanW = p.door_w - 6 - 2 * stileW;
    const botRailH = 220;
    const topRailH = 130;
    const openH = p.door_h - 10 - botRailH - topRailH;
    // Bottom & top rails
    cmds.push(
      {
        command: 'solid.box',
        params: {
          length: innerSpanW,
          width: 10,
          height: botRailH,
          center: [0, yFrontOverlay, 5 + botRailH / 2],
          operation: 'new_body',
          name: 'ShakerBotRail',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: innerSpanW,
          width: 10,
          height: topRailH,
          center: [0, yFrontOverlay, p.door_h - 5 - topRailH / 2],
          operation: 'new_body',
          name: 'ShakerTopRail',
        },
      },
    );
    overlayBodies.push(`Body${idx}`, `Body${idx + 1}`);
    idx += 2;

    // Intermediate horizontal shaker rails dividing into `p.panels` recessed bays
    for (let r = 1; r < p.panels; r += 1) {
      const rz = 5 + botRailH + (openH * r) / p.panels;
      cmds.push({
        command: 'solid.box',
        params: {
          length: innerSpanW,
          width: 10,
          height: railH,
          center: [0, yFrontOverlay, rz],
          operation: 'new_body',
          name: `ShakerMidRail${r}`,
        },
      });
      overlayBodies.push(`Body${idx++}`);
    }
    cmds.push({ command: 'appearance.assign', params: { bodies: overlayBodies, ...shakerCoat } });

    // Matte-black contemporary square-rosette lever + 3 hinges
    cmds.push({
      command: 'solid.box',
      params: {
        length: 122,
        width: 24,
        height: 22,
        center: [p.door_w / 2 - 90, yFrontOverlay - 14, 940],
        operation: 'new_body',
        name: 'ShakerBlackLever',
      },
    });
    const hwBodies = [`Body${idx++}`];
    for (const hz of [300, p.door_h / 2, p.door_h - 280]) {
      cmds.push({
        command: 'solid.cylinder',
        params: {
          diameter: 14,
          height: 88,
          base: [-(p.door_w / 2 - 2), yFrontOverlay, hz - 44],
          axis: 'Z',
          operation: 'new_body',
          name: `ShakerHinge${idx}`,
        },
      });
      hwBodies.push(`Body${idx++}`);
    }
    cmds.push({ command: 'appearance.assign', params: { bodies: hwBodies, ...IRON_BLACK } });
    return cmds;
  },
  variants: [
    {
      slug: 'door-shaker-2panel-813x2032',
      name: '2′-8″ × 6′-8″ Modern 2-Panel Shaker Prehung Interior Door',
      params: { door_w: 813, door_h: 2032, jamb_d: 115, panels: 2 },
    },
  ],
});

export const doorLouveredBifoldRecipe = Object.freeze({
  id: 'door-louvered-bifold',
  trade: 'fenestration',
  category: 'Interior & Patio Doors',
  codeRef: 'WDMA (Louvered Bi-Fold Closet Door)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 70, maxTris: 1800 },
  parameterSchema: {
    opening_w: { type: 'number', min: 610, max: 1220, unit: 'mm' },
    door_h: { type: 'number', min: 1980, max: 2440, unit: 'mm' },
    jamb_d: { type: 'number', min: 100, max: 160, unit: 'mm' },
  },
  validate(p) {
    if (p.opening_w < 580) return 'opening_w too narrow for bi-fold door';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.opening_w + 90, p.door_h + 50, p.jamb_d];
  },
  buildCommands(p) {
    const trimW = 45;
    const outerW = p.opening_w + 2 * trimW;
    const outerH = p.door_h + 50;
    const leafW = (p.opening_w - 14) / 2;
    const leafH = p.door_h - 32;
    const slabT = 32;
    const pineLook = pbrLook('ClearPineLouver', '#D6B383', { metallic: 0.0, roughness: 0.56 });
    const slatShade = pbrLook('PineLouverSlat', '#BF9A68', { metallic: 0.0, roughness: 0.60 });

    const cmds = [
      // Cased closet opening frame + aluminum overhead bi-fold pivot track
      {
        command: 'solid.box',
        params: {
          length: trimW,
          width: p.jamb_d,
          height: outerH,
          center: [-(p.opening_w / 2 + trimW / 2), 0, outerH / 2],
          name: 'BifoldJambL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: trimW,
          width: p.jamb_d,
          height: outerH,
          center: [p.opening_w / 2 + trimW / 2, 0, outerH / 2],
          operation: 'new_body',
          name: 'BifoldJambR',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: outerW,
          width: p.jamb_d,
          height: 50,
          center: [0, 0, p.door_h + 25],
          operation: 'new_body',
          name: 'BifoldHead',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1', 'Body2', 'Body3'], ...WHITE_TRIM } },
      {
        command: 'solid.box',
        params: {
          length: p.opening_w,
          width: 34,
          height: 24,
          center: [0, -14, p.door_h - 12],
          operation: 'new_body',
          name: 'OverheadPivotTrack',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body4'], ...NICKEL_HW } },
    ];

    const pineBodies = [];
    const slatBodies = [];
    const knobBodies = [];
    let idx = 5;

    // Two hinged bi-fold leaves with perimeter stiles/rails + 12 louvered slats each
    const stileW = 54;
    const innerW = leafW - 2 * stileW;
    const botRailH = 160;
    const topRailH = 110;
    const louverZoneH = leafH - botRailH - topRailH;

    for (const sign of [-1, 1]) {
      const cx = sign * (leafW / 2 + 3);
      const tag = sign < 0 ? 'L' : 'R';
      cmds.push(
        {
          command: 'solid.box',
          params: {
            length: leafW,
            width: slabT,
            height: botRailH,
            center: [cx, -14, 8 + botRailH / 2],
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
            center: [cx, -14, 8 + leafH - topRailH / 2],
            operation: 'new_body',
            name: `Leaf${tag}Top`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: stileW,
            width: slabT,
            height: louverZoneH,
            center: [cx - leafW / 2 + stileW / 2, -14, 8 + botRailH + louverZoneH / 2],
            operation: 'new_body',
            name: `Leaf${tag}StileL`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: stileW,
            width: slabT,
            height: louverZoneH,
            center: [cx + leafW / 2 - stileW / 2, -14, 8 + botRailH + louverZoneH / 2],
            operation: 'new_body',
            name: `Leaf${tag}StileR`,
          },
        },
      );
      pineBodies.push(`Body${idx}`, `Body${idx + 1}`, `Body${idx + 2}`, `Body${idx + 3}`);
      idx += 4;

      // 11 louvered horizontal slats with crisp ventilation shadow gaps
      const slats = 11;
      const pitch = louverZoneH / slats;
      for (let k = 0; k < slats; k += 1) {
        const sz = 8 + botRailH + (k + 0.5) * pitch;
        cmds.push({
          command: 'solid.box',
          params: {
            length: innerW + 2,
            width: 22,
            height: Math.max(24, pitch * 0.62),
            center: [cx, -16, sz],
            operation: 'new_body',
            name: `Louver${tag}${k + 1}`,
          },
        });
        slatBodies.push(`Body${idx++}`);
      }

      // Wooden pull knob near center fold line
      cmds.push({
        command: 'solid.cylinder',
        params: {
          diameter: 34,
          height: 28,
          base: [sign * 42, -14 - slabT / 2 - 26, 940],
          axis: 'Y',
          operation: 'new_body',
          name: `BifoldKnob${tag}`,
        },
      });
      knobBodies.push(`Body${idx++}`);
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: pineBodies, ...pineLook } },
      { command: 'appearance.assign', params: { bodies: slatBodies, ...slatShade } },
      { command: 'appearance.assign', params: { bodies: knobBodies, ...BRASS_HW } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'door-louvered-bifold-914x2032',
      name: '36″ × 80″ Pine Full-Louver Bi-Fold Closet Door',
      params: { opening_w: 914, door_h: 2032, jamb_d: 115 },
    },
  ],
});

export const doorPocketFrameRecipe = Object.freeze({
  id: 'door-pocket-frame',
  trade: 'fenestration',
  category: 'Interior & Patio Doors',
  codeRef: 'Johnson Hardware 1500 (Pre-Built Pocket Door Frame)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 65, maxTris: 1600 },
  parameterSchema: {
    door_w: { type: 'number', min: 710, max: 965, unit: 'mm' },
    door_h: { type: 'number', min: 1980, max: 2440, unit: 'mm' },
    wall_d: { type: 'number', min: 89, max: 140, unit: 'mm' },
  },
  validate(p) {
    if (p.door_w < 680) return 'door_w too narrow for pocket door';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.door_w * 2 + 50, p.door_h + 110, p.wall_d];
  },
  buildCommands(p) {
    const totalW = p.door_w * 2 + 50;
    const totalH = p.door_h + 110;
    const woodStud = pbrLook('FramingSpruceStud', '#D5B588', { metallic: 0.0, roughness: 0.78 });
    const galvSteel = pbrLook('GalvPocketChannel', '#A7B1BA', { metallic: 0.85, roughness: 0.34 });
    const doorSlabLook = pbrLook('PocketDoorWhite', '#ECEBE5', { metallic: 0.0, roughness: 0.42 });

    const cmds = [
      // Full-length steel-reinforced header + overhead aluminum jump-proof pocket track
      {
        command: 'solid.box',
        params: {
          length: totalW,
          width: p.wall_d,
          height: 95,
          center: [0, 0, totalH - 47.5],
          name: 'PocketHeaderBeam',
        },
      },
      // Left end jamb (closing strike jamb) + right rear pocket end stud resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: 38,
          width: p.wall_d,
          height: totalH - 95,
          center: [-(totalW / 2 - 19), 0, (totalH - 95) / 2],
          operation: 'new_body',
          name: 'StrikeEndStud',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 38,
          width: p.wall_d,
          height: totalH - 95,
          center: [totalW / 2 - 19, 0, (totalH - 95) / 2],
          operation: 'new_body',
          name: 'PocketEndStud',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1', 'Body2', 'Body3'], ...woodStud } },
      // Aluminum overhead track rail inside header
      {
        command: 'solid.box',
        params: {
          length: totalW - 80,
          width: 34,
          height: 28,
          center: [0, 0, p.door_h + 10],
          operation: 'new_body',
          name: 'AluminumPocketTrack',
        },
      },
    ];
    const steelBodies = ['Body4'];
    let idx = 5;

    // 4 pairs of galvanized steel-wrapped split-jamb pocket studs on the right half (+X pocket cavity)
    const pocketStart = 12;
    const pocketEnd = totalW / 2 - 60;
    const splitOffset = p.wall_d / 2 - 10;
    for (let s = 0; s < 4; s += 1) {
      const sx = pocketStart + ((pocketEnd - pocketStart) * s) / 3;
      for (const side of [-1, 1]) {
        cmds.push({
          command: 'solid.box',
          params: {
            length: 44,
            width: 18,
            height: totalH - 95,
            center: [sx, side * splitOffset, (totalH - 95) / 2],
            operation: 'new_body',
            name: `SplitStud${s + 1}${side < 0 ? 'F' : 'B'}`,
          },
        });
        steelBodies.push(`Body${idx++}`);
      }
    }
    cmds.push({ command: 'appearance.assign', params: { bodies: steelBodies, ...galvSteel } });

    // Door slab positioned 40% retracted into the pocket cavity so both slab & pocket cavity read clearly!
    const slabCenterX = -p.door_w * 0.12;
    cmds.push(
      {
        command: 'solid.box',
        params: {
          length: p.door_w,
          width: 36,
          height: p.door_h - 16,
          center: [slabCenterX, 0, 8 + (p.door_h - 16) / 2],
          operation: 'new_body',
          name: 'PocketDoorSlab',
        },
      },
      { command: 'appearance.assign', params: { bodies: [`Body${idx}`], ...doorSlabLook } },
    );
    idx += 1;

    // Flush satin-nickel rectangular pocket pull plate on leading edge
    cmds.push(
      {
        command: 'solid.box',
        params: {
          length: 58,
          width: 40,
          height: 92,
          center: [slabCenterX - p.door_w / 2 + 45, 0, 940],
          operation: 'new_body',
          name: 'PocketFlushPull',
        },
      },
      { command: 'appearance.assign', params: { bodies: [`Body${idx}`], ...NICKEL_HW } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'door-pocket-frame-813x2032',
      name: '2′-8″ × 6′-8″ Interior Pocket Door w/ Steel Split-Stud Frame',
      params: { door_w: 813, door_h: 2032, wall_d: 114 },
    },
  ],
});

export const doorEntrySidelitesRecipe = Object.freeze({
  id: 'door-entry-sidelites',
  trade: 'fenestration',
  category: 'Exterior Doors',
  codeRef: 'IRC R311.2 (Grand Entry + Dual Sidelites & Transom)',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 80, maxTris: 2200 },
  parameterSchema: {
    door_w: { type: 'number', min: 860, max: 1020, unit: 'mm' },
    sidelite_w: { type: 'number', min: 300, max: 420, unit: 'mm' },
    door_h: { type: 'number', min: 2000, max: 2440, unit: 'mm' },
    transom_h: { type: 'number', min: 280, max: 460, unit: 'mm' },
    jamb_d: { type: 'number', min: 115, max: 180, unit: 'mm' },
  },
  validate(p) {
    if (p.door_w < 800) return 'door_w must meet egress width';
    return null;
  },
  expectedDimensionsMm(p) {
    const mullW = 52;
    const outerW = p.door_w + 2 * p.sidelite_w + 4 * mullW;
    const outerH = p.door_h + p.transom_h + 2 * mullW;
    return [outerW, outerH, p.jamb_d];
  },
  buildCommands(p) {
    const mullW = 52;
    const outerW = p.door_w + 2 * p.sidelite_w + 4 * mullW;
    const outerH = p.door_h + p.transom_h + 2 * mullW;
    const threshH = 22;
    const slabT = 46;
    const navySlab = pbrLook('FiberglassNavyEntry', '#263B52', { metallic: 0.04, roughness: 0.36 });
    const navyPanel = pbrLook('FiberglassNavyPanel', '#1E3044', { metallic: 0.04, roughness: 0.42 });
    const threshAlum = pbrLook('GrandThresholdAlum', '#9CA6B0', { metallic: 0.85, roughness: 0.34 });

    const xInnerMull = p.door_w / 2 + mullW / 2;
    const xOuterJamb = outerW / 2 - mullW / 2;
    const xSideC = p.door_w / 2 + mullW + p.sidelite_w / 2;
    const zTransBar = p.door_h + mullW / 2;

    const cmds = [
      // Continuous anodized threshold resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: outerW,
          width: p.jamb_d,
          height: threshH,
          center: [0, 0, threshH / 2],
          name: 'GrandThreshold',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...threshAlum } },
      // Outer left/right jambs + 2 inner sidelite mullions + horizontal transom bar + head jamb
      {
        command: 'solid.box',
        params: {
          length: mullW,
          width: p.jamb_d,
          height: outerH,
          center: [-xOuterJamb, 0, outerH / 2],
          operation: 'new_body',
          name: 'OuterJambL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: mullW,
          width: p.jamb_d,
          height: outerH,
          center: [xOuterJamb, 0, outerH / 2],
          operation: 'new_body',
          name: 'OuterJambR',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: mullW,
          width: p.jamb_d,
          height: p.door_h,
          center: [-xInnerMull, 0, p.door_h / 2],
          operation: 'new_body',
          name: 'InnerMullionL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: mullW,
          width: p.jamb_d,
          height: p.door_h,
          center: [xInnerMull, 0, p.door_h / 2],
          operation: 'new_body',
          name: 'InnerMullionR',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: outerW,
          width: p.jamb_d,
          height: mullW,
          center: [0, 0, zTransBar],
          operation: 'new_body',
          name: 'TransomHeaderBar',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: outerW,
          width: p.jamb_d,
          height: mullW,
          center: [0, 0, outerH - mullW / 2],
          operation: 'new_body',
          name: 'TopHeadJamb',
        },
      },
    ];
    const whiteBodies = ['Body2', 'Body3', 'Body4', 'Body5', 'Body6', 'Body7'];
    const glassBodies = [];
    let idx = 8;

    // Overhead continuous transom glass + 2 vertical transom muntin dividers
    const zTransGlass = p.door_h + mullW + p.transom_h / 2;
    cmds.push(
      {
        command: 'solid.box',
        params: {
          length: outerW - 2 * mullW + 4,
          width: 12,
          height: p.transom_h + 4,
          center: [0, -10, zTransGlass],
          operation: 'new_body',
          name: 'OverheadTransomGlass',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 22,
          width: 26,
          height: p.transom_h,
          center: [-xInnerMull, -10, zTransGlass],
          operation: 'new_body',
          name: 'TransomDivL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 22,
          width: 26,
          height: p.transom_h,
          center: [xInnerMull, -10, zTransGlass],
          operation: 'new_body',
          name: 'TransomDivR',
        },
      },
    );
    glassBodies.push(`Body${idx}`);
    whiteBodies.push(`Body${idx + 1}`, `Body${idx + 2}`);
    idx += 3;

    // Twin flanking full-height sidelites (lower kick panel + 4-lite divided glass each)
    const kickH = 420;
    const slGlassH = p.door_h - threshH - kickH;
    for (const sign of [-1, 1]) {
      const sx = sign * xSideC;
      const tag = sign < 0 ? 'L' : 'R';
      cmds.push(
        {
          command: 'solid.box',
          params: {
            length: p.sidelite_w + 4,
            width: 38,
            height: kickH,
            center: [sx, -10, threshH + kickH / 2],
            operation: 'new_body',
            name: `SideliteKick${tag}`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: p.sidelite_w + 4,
            width: 12,
            height: slGlassH + 4,
            center: [sx, -10, threshH + kickH + slGlassH / 2],
            operation: 'new_body',
            name: `SideliteGlass${tag}`,
          },
        },
      );
      whiteBodies.push(`Body${idx}`);
      glassBodies.push(`Body${idx + 1}`);
      idx += 2;

      for (let m = 1; m <= 3; m += 1) {
        cmds.push({
          command: 'solid.box',
          params: {
            length: p.sidelite_w,
            width: 24,
            height: 18,
            center: [sx, -10, threshH + kickH + (slGlassH * m) / 4],
            operation: 'new_body',
            name: `SideliteBar${tag}${m}`,
          },
        });
        whiteBodies.push(`Body${idx++}`);
      }
    }

    // Center fiberglass navy entry door slab + upper 6-lite window cutout + lower raised panels + brass handleset
    cmds.push(
      {
        command: 'solid.box',
        params: {
          length: p.door_w - 6,
          width: slabT,
          height: p.door_h - threshH - 4,
          center: [0, -10, threshH + (p.door_h - threshH - 4) / 2],
          operation: 'new_body',
          name: 'GrandDoorSlab',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.door_w - 230,
          width: slabT + 10,
          height: 620,
          center: [0, -10, p.door_h - 460],
          operation: 'cut',
          targets: [`Body${idx}`],
          name: 'CenterLiteCut',
        },
      },
    );
    const doorBody = `Body${idx++}`;

    cmds.push({
      command: 'solid.box',
      params: {
        length: p.door_w - 224,
        width: 12,
        height: 624,
        center: [0, -10, p.door_h - 460],
        operation: 'new_body',
        name: 'CenterDoorGlass',
      },
    });
    glassBodies.push(`Body${idx++}`);

    // Lower raised panels + brass handleset
    const panelBodies = [];
    for (const sign of [-1, 1]) {
      cmds.push({
        command: 'solid.box',
        params: {
          length: p.door_w * 0.28,
          width: 10,
          height: p.door_h * 0.36,
          center: [sign * (p.door_w * 0.20), -10 - slabT / 2 - 2, p.door_h * 0.28],
          operation: 'new_body',
          name: `GrandPanel${sign < 0 ? 'L' : 'R'}`,
        },
      });
      panelBodies.push(`Body${idx++}`);
    }

    cmds.push({
      command: 'solid.box',
      params: {
        length: 48,
        width: 22,
        height: 210,
        center: [p.door_w / 2 - 72, -10 - slabT / 2 - 10, 960],
        operation: 'new_body',
        name: 'GrandHandleset',
      },
    });
    const hwBody = `Body${idx++}`;

    cmds.push(
      { command: 'appearance.assign', params: { bodies: whiteBodies, ...WHITE_TRIM } },
      { command: 'appearance.assign', params: { bodies: glassBodies, ...GLASS_BLUE } },
      { command: 'appearance.assign', params: { bodies: [doorBody], ...navySlab } },
      { command: 'appearance.assign', params: { bodies: panelBodies, ...navyPanel } },
      { command: 'appearance.assign', params: { bodies: [hwBody], ...BRASS_HW } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'door-entry-sidelites-transom-1829x2438',
      name: '6′-0″ × 8′-0″ Grand Fiberglass Entry Door w/ Dual Sidelites & Transom',
      params: { door_w: 914, sidelite_w: 354, door_h: 2032, transom_h: 302, jamb_d: 140 },
    },
  ],
});

export const doorCommercialFireRecipe = Object.freeze({
  id: 'door-commercial-fire',
  trade: 'fenestration',
  category: 'Exterior Doors',
  codeRef: 'NFPA 80 / UL 10C (90-Min Commercial Hollow-Metal)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 65, maxTris: 1600 },
  parameterSchema: {
    door_w: { type: 'number', min: 860, max: 1220, unit: 'mm' },
    door_h: { type: 'number', min: 2030, max: 2440, unit: 'mm' },
    frame_d: { type: 'number', min: 135, max: 210, unit: 'mm' },
  },
  validate(p) {
    if (p.door_w < 810) return 'door_w must meet ADA 32" clear opening minimum';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.door_w + 100, p.door_h + 50, p.frame_d];
  },
  buildCommands(p) {
    const jambT = 50;
    const outerW = p.door_w + 2 * jambT;
    const outerH = p.door_h + jambT;
    const slabT = 46;
    const steelFrame = pbrLook('WeldedSteelFrame', '#434A52', { metallic: 0.70, roughness: 0.42 });
    const steelLeaf = pbrLook('PrimedSteelFireDoor', '#7C858F', { metallic: 0.62, roughness: 0.44 });
    const kickStainless = pbrLook('StainlessKickPlate', '#C9CFD6', { metallic: 0.92, roughness: 0.24 });

    const cmds = [
      // Welded 16-ga hollow-metal perimeter frame (left, right, head)
      {
        command: 'solid.box',
        params: {
          length: jambT,
          width: p.frame_d,
          height: outerH,
          center: [-(p.door_w / 2 + jambT / 2), 0, outerH / 2],
          name: 'SteelJambL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: jambT,
          width: p.frame_d,
          height: outerH,
          center: [p.door_w / 2 + jambT / 2, 0, outerH / 2],
          operation: 'new_body',
          name: 'SteelJambR',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: outerW,
          width: p.frame_d,
          height: jambT,
          center: [0, 0, p.door_h + jambT / 2],
          operation: 'new_body',
          name: 'SteelHeader',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1', 'Body2', 'Body3'], ...steelFrame } },
      // 1-3/4" flush 18-ga fire-rated steel door slab with punched narrow vision lite opening
      {
        command: 'solid.box',
        params: {
          length: p.door_w - 8,
          width: slabT,
          height: p.door_h - 14,
          center: [0, 12, 7 + (p.door_h - 14) / 2],
          operation: 'new_body',
          name: 'SteelFireLeaf',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 165,
          width: slabT + 10,
          height: 680,
          center: [p.door_w * 0.22, 12, p.door_h - 520],
          operation: 'cut',
          targets: ['Body4'],
          name: 'VisionLiteCut',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body4'], ...steelLeaf } },
      // Fire-rated vision lite glazing + narrow bezel
      {
        command: 'solid.box',
        params: {
          length: 170,
          width: 14,
          height: 684,
          center: [p.door_w * 0.22, 12, p.door_h - 520],
          operation: 'new_body',
          name: 'FireRatedGlass',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body5'], ...GLASS_BLUE } },
      // Stainless steel 10" mop/kick plate along bottom + full-width panic exit push bar + overhead closer!
      {
        command: 'solid.box',
        params: {
          length: p.door_w - 40,
          width: 4,
          height: 254,
          center: [0, 12 - slabT / 2 - 2, 145],
          operation: 'new_body',
          name: 'StainlessKickPlate',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.door_w - 130,
          width: 58,
          height: 74,
          center: [0, 12 - slabT / 2 - 29, 985],
          operation: 'new_body',
          name: 'PanicPushBar',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 260,
          width: 52,
          height: 64,
          center: [-p.door_w * 0.22, 12 - slabT / 2 - 26, p.door_h - 68],
          operation: 'new_body',
          name: 'HydraulicCloserBody',
        },
      },
      {
        command: 'appearance.assign',
        params: { bodies: ['Body6', 'Body7', 'Body8'], ...kickStainless },
      },
    ];
    return cmds;
  },
  variants: [
    {
      slug: 'door-commercial-fire-914x2134',
      name: '3′-0″ × 7′-0″ UL 90-Min Commercial Hollow-Metal Fire Door w/ Panic Bar',
      params: { door_w: 914, door_h: 2134, frame_d: 146 },
    },
  ],
});

export const FENESTRATION_EXTRA_RECIPES = Object.freeze([
  windowArchTopRecipe,
  windowBow4LiteRecipe,
  windowRoundAccentRecipe,
  windowGardenGreenhouseRecipe,
  windowBasementHopperRecipe,
  doorShaker2PanelRecipe,
  doorLouveredBifoldRecipe,
  doorPocketFrameRecipe,
  doorEntrySidelitesRecipe,
  doorCommercialFireRecipe,
]);
