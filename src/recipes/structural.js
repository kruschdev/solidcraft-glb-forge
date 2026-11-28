/**
 * @module recipes/structural
 * @description Parametric B-rep structural connectors aligned with `@kruschdev/pascal-plugin-structural`:
 * - `structural-base-plate`: Anchored steel column base plate with central hollow HSS sleeve
 * - `structural-joist-hanger`: Galvanized steel U-channel joist hanger bracket with side flanges & fastener holes
 */

import { pbrLook } from '../schema.js';

export const structuralBasePlateRecipe = Object.freeze({
  id: 'structural-base-plate',
  trade: 'structural',
  category: 'Connectors & Anchors',
  codeRef: 'AISC 360 / IRC R407.3',
  mode: 'parametric',
  defaultChordMm: 0.5,
  budgets: { maxKb: 40, maxTris: 1200 },
  parameterSchema: {
    plate_w: { type: 'number', min: 140, max: 450, unit: 'mm' },
    plate_t: { type: 'number', min: 10, max: 32, unit: 'mm' },
    post_w: { type: 'number', min: 70, max: 220, unit: 'mm' },
    post_h: { type: 'number', min: 80, max: 300, unit: 'mm' },
    post_wall: { type: 'number', min: 4, max: 14, unit: 'mm' },
    bolt_d: { type: 'number', min: 12, max: 28, unit: 'mm' },
    bolt_inset: { type: 'number', min: 22, max: 60, unit: 'mm' },
  },
  validate(p) {
    if (p.plate_w <= p.post_w + p.bolt_inset * 1.4) {
      return 'plate_w must provide clearance around post_w for anchor bolts';
    }
    if (p.post_wall * 3 >= p.post_w) return 'post_wall too thick for post_w';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.plate_w, p.plate_t + p.post_h, p.plate_w];
  },
  buildCommands() {
    const steel = pbrLook('StructuralSteel', '#3E4B59', { metallic: 0.78, roughness: 0.42 });
    return [
      {
        command: 'solid.box',
        params: {
          length: 'plate_w',
          width: 'plate_w',
          height: 'plate_t',
          center: [0, 0, 'plate_t / 2'],
          name: 'BasePlate',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 'post_w',
          width: 'post_w',
          height: 'post_h',
          center: [0, 0, 'plate_t + post_h / 2'],
          operation: 'join',
          name: 'PostSleeve',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 'post_w - 2 * post_wall',
          width: 'post_w - 2 * post_wall',
          height: 'post_h + 2',
          center: [0, 0, 'plate_t + post_h / 2 + 1'],
          operation: 'cut',
          name: 'PostHollow',
        },
      },
      ...[
        ['-(plate_w / 2 - bolt_inset)', '-(plate_w / 2 - bolt_inset)'],
        ['plate_w / 2 - bolt_inset', '-(plate_w / 2 - bolt_inset)'],
        ['plate_w / 2 - bolt_inset', 'plate_w / 2 - bolt_inset'],
        ['-(plate_w / 2 - bolt_inset)', 'plate_w / 2 - bolt_inset'],
      ].map(([x, y], i) => ({
        command: 'solid.cylinder',
        params: {
          diameter: 'bolt_d',
          height: 'plate_t + 2',
          base: [x, y, -1],
          axis: 'Z',
          operation: 'cut',
          name: `AnchorHole${i + 1}`,
        },
      })),
      {
        command: 'appearance.assign',
        params: { bodies: ['Body1'], ...steel },
      },
    ];
  },
  variants: [
    {
      slug: 'bracket-column-base-plate-200',
      name: '200 mm Structural Steel Column Base Plate',
      params: {
        plate_w: 200,
        plate_t: 14,
        post_w: 102,
        post_h: 140,
        post_wall: 6,
        bolt_d: 18,
        bolt_inset: 28,
      },
    },
  ],
});

export const structuralJoistHangerRecipe = Object.freeze({
  id: 'structural-joist-hanger',
  trade: 'structural',
  category: 'Connectors & Anchors',
  codeRef: 'IRC R502.6 / Simpson LUS',
  mode: 'rebuild',
  defaultChordMm: 0.4,
  budgets: { maxKb: 40, maxTris: 1400 },
  parameterSchema: {
    joist_w: { type: 'number', min: 38, max: 140, unit: 'mm' },
    seat_d: { type: 'number', min: 40, max: 100, unit: 'mm' },
    hanger_h: { type: 'number', min: 75, max: 280, unit: 'mm' },
    flange_w: { type: 'number', min: 22, max: 45, unit: 'mm' },
    steel_t: { type: 'number', min: 2, max: 6, unit: 'mm' },
  },
  validate(p) {
    if (p.hanger_h < p.seat_d) return 'hanger_h must exceed seat_d';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.joist_w + 2 * p.steel_t + 2 * p.flange_w, p.hanger_h, p.seat_d];
  },
  buildCommands(p) {
    const t = p.steel_t;
    const innerHalf = p.joist_w / 2;
    const wallX = innerHalf + t / 2;
    const flangeCenterX = innerHalf + t + p.flange_w / 2;
    const backY = p.seat_d / 2 - t / 2;
    const galv = pbrLook('GalvHangerSteel', '#AEB8C2', { metallic: 0.86, roughness: 0.32 });

    const holeZ = [p.hanger_h * 0.25, p.hanger_h * 0.55, p.hanger_h * 0.82];
    const holeCmds = [];
    holeZ.forEach((z, i) => {
      // Back header-flange nail holes (left & right)
      holeCmds.push(
        {
          command: 'solid.cylinder',
          params: {
            diameter: 5,
            height: t + 4,
            base: [-flangeCenterX, backY - t / 2 - 2, z],
            axis: 'Y',
            operation: 'cut',
            name: `FlangeHoleL${i + 1}`,
          },
        },
        {
          command: 'solid.cylinder',
          params: {
            diameter: 5,
            height: t + 4,
            base: [flangeCenterX, backY - t / 2 - 2, z],
            axis: 'Y',
            operation: 'cut',
            name: `FlangeHoleR${i + 1}`,
          },
        },
      );
    });

    return [
      // Bottom seat
      {
        command: 'solid.box',
        params: {
          length: p.joist_w + 2 * t,
          width: p.seat_d,
          height: t,
          center: [0, 0, t / 2],
          name: 'SeatPlate',
        },
      },
      // Left & right cheek walls
      {
        command: 'solid.box',
        params: {
          length: t,
          width: p.seat_d,
          height: p.hanger_h,
          center: [-wallX, 0, p.hanger_h / 2],
          operation: 'join',
          name: 'LeftWall',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: t,
          width: p.seat_d,
          height: p.hanger_h,
          center: [wallX, 0, p.hanger_h / 2],
          operation: 'join',
          name: 'RightWall',
        },
      },
      // Left & right header nailing flanges at back face
      {
        command: 'solid.box',
        params: {
          length: p.flange_w,
          width: t,
          height: p.hanger_h,
          center: [-flangeCenterX, backY, p.hanger_h / 2],
          operation: 'join',
          name: 'LeftFlange',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.flange_w,
          width: t,
          height: p.hanger_h,
          center: [flangeCenterX, backY, p.hanger_h / 2],
          operation: 'join',
          name: 'RightFlange',
        },
      },
      ...holeCmds,
      {
        command: 'appearance.assign',
        params: { bodies: ['Body1'], ...galv },
      },
    ];
  },
  variants: [
    {
      slug: 'bracket-joist-hanger-2x10',
      name: '2×10 Galvanized Steel Joist Hanger (LUS210)',
      params: { joist_w: 40, seat_d: 52, hanger_h: 200, flange_w: 30, steel_t: 3 },
    },
  ],
});

export const structuralHurricaneTieRecipe = Object.freeze({
  id: 'structural-hurricane-tie',
  trade: 'structural',
  category: 'Connectors & Anchors',
  codeRef: 'IRC R802.11 / Simpson H2.5A',
  mode: 'rebuild',
  defaultChordMm: 0.4,
  budgets: { maxKb: 40, maxTris: 1400 },
  parameterSchema: {
    strap_w: { type: 'number', min: 30, max: 60, unit: 'mm' },
    strap_h: { type: 'number', min: 130, max: 220, unit: 'mm' },
    wing_d: { type: 'number', min: 30, max: 60, unit: 'mm' },
    steel_t: { type: 'number', min: 2, max: 5, unit: 'mm' },
  },
  validate(p) {
    if (p.strap_h < 120) return 'strap_h must be at least 120 mm for top-plate + rafter engagement';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.strap_w, p.strap_h, p.wing_d];
  },
  buildCommands(p) {
    const t = p.steel_t;
    const yBack = p.wing_d / 2 - t / 2;
    const xRight = p.strap_w / 2 - t / 2;
    const lowerH = p.strap_h * 0.46;
    const upperH = p.strap_h - lowerH;
    const galv = pbrLook('GalvTieSteel', '#B5BFC9', { metallic: 0.86, roughness: 0.30 });

    const holes = [
      // 4 nails into double top plate (lower back strap)
      { base: [-p.strap_w * 0.24, yBack - t / 2 - 2, lowerH * 0.26], axis: 'Y' },
      { base: [p.strap_w * 0.24, yBack - t / 2 - 2, lowerH * 0.26], axis: 'Y' },
      { base: [-p.strap_w * 0.24, yBack - t / 2 - 2, lowerH * 0.68], axis: 'Y' },
      { base: [p.strap_w * 0.24, yBack - t / 2 - 2, lowerH * 0.68], axis: 'Y' },
      // 4 nails into truss/rafter cheek (upper perpendicular wing)
      { base: [xRight - t / 2 - 2, -p.wing_d * 0.22, lowerH + upperH * 0.28], axis: 'X' },
      { base: [xRight - t / 2 - 2, p.wing_d * 0.18, lowerH + upperH * 0.28], axis: 'X' },
      { base: [xRight - t / 2 - 2, -p.wing_d * 0.22, lowerH + upperH * 0.72], axis: 'X' },
      { base: [xRight - t / 2 - 2, p.wing_d * 0.18, lowerH + upperH * 0.72], axis: 'X' },
    ];

    return [
      // Lower flat top-plate strap
      {
        command: 'solid.box',
        params: {
          length: p.strap_w,
          width: t,
          height: lowerH + 10,
          center: [0, yBack, (lowerH + 10) / 2],
          name: 'TopPlateStrap',
        },
      },
      // Horizontal gusset shelf connecting lower strap to perpendicular rafter cheek
      {
        command: 'solid.box',
        params: {
          length: p.strap_w,
          width: p.wing_d,
          height: t,
          center: [0, 0, lowerH],
          operation: 'join',
          name: 'TransitionSeat',
        },
      },
      // Upper perpendicular rafter cheek wing
      {
        command: 'solid.box',
        params: {
          length: t,
          width: p.wing_d,
          height: upperH,
          center: [xRight, 0, lowerH + upperH / 2],
          operation: 'join',
          name: 'RafterCheekWing',
        },
      },
      ...holes.map((h, i) => ({
        command: 'solid.cylinder',
        params: {
          diameter: 4.5,
          height: t + 4,
          base: h.base,
          axis: h.axis,
          operation: 'cut',
          name: `TieNailHole${i + 1}`,
        },
      })),
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...galv } },
    ];
  },
  variants: [
    {
      slug: 'bracket-hurricane-tie-h25a',
      name: 'Galvanized Hurricane Tie Strap (H2.5A)',
      params: { strap_w: 38, strap_h: 165, wing_d: 38, steel_t: 2.5 },
    },
  ],
});

export const structuralWBeamSpliceRecipe = Object.freeze({
  id: 'structural-w-beam-splice',
  trade: 'structural',
  category: 'Steel Framing & Splices',
  codeRef: 'AISC 360 (W8×18 Bolted Web Splice)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 65, maxTris: 2200 },
  parameterSchema: {
    beam_len: { type: 'number', min: 300, max: 1200, unit: 'mm' },
    beam_h: { type: 'number', min: 150, max: 350, unit: 'mm' },
    flange_w: { type: 'number', min: 100, max: 220, unit: 'mm' },
    flange_t: { type: 'number', min: 8, max: 20, unit: 'mm' },
    web_t: { type: 'number', min: 6, max: 16, unit: 'mm' },
  },
  validate(p) {
    if (p.beam_h <= 4 * p.flange_t) return 'beam_h too shallow for flange_t';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.beam_len, p.beam_h, p.flange_w];
  },
  buildCommands(p) {
    const hw = p.flange_w / 2;
    const hwt = p.web_t / 2;
    const ft = p.flange_t;
    const h = p.beam_h;
    const spliceW = Math.min(180, p.beam_len * 0.38);
    const spliceH = h - 2 * ft - 20;
    const spliceT = 10;

    const beamSteel = pbrLook('WideFlangeSteel', '#3C4856', { metallic: 0.80, roughness: 0.42 });
    const spliceSteel = pbrLook('SplicePlateSteel', '#5A6778', { metallic: 0.84, roughness: 0.34 });
    const boltSteel = pbrLook('A325HexBolt', '#9BA6B2', { metallic: 0.90, roughness: 0.26 });

    // Extrude exact I-beam cross-section in YZ plane at x = -beam_len/2 along +X
    const cmds = [
      {
        command: 'sketch.create',
        params: {
          plane: { origin: [-p.beam_len / 2, 0, 0], x_dir: [0, 1, 0], y_dir: [0, 0, 1] },
          name: 'IBeamProfile',
        },
      },
      {
        command: 'sketch.line',
        params: {
          points: [
            [-hw, 0],
            [hw, 0],
            [hw, ft],
            [hwt, ft],
            [hwt, h - ft],
            [hw, h - ft],
            [hw, h],
            [-hw, h],
            [-hw, h - ft],
            [-hwt, h - ft],
            [-hwt, ft],
            [-hw, ft],
          ],
          closed: true,
        },
      },
      { command: 'sketch.finish', params: {} },
      { command: 'solid.extrude', params: { sketch: 'IBeamProfile', distance: p.beam_len, name: 'WBeam' } },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...beamSteel } },
      // Front and back bolted web splice plates
      {
        command: 'solid.box',
        params: {
          length: spliceW,
          width: spliceT,
          height: spliceH,
          center: [0, -(hwt + spliceT / 2), h / 2],
          operation: 'new_body',
          name: 'FrontSplicePlate',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: spliceW,
          width: spliceT,
          height: spliceH,
          center: [0, hwt + spliceT / 2, h / 2],
          operation: 'new_body',
          name: 'BackSplicePlate',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2', 'Body3'], ...spliceSteel } },
    ];

    // 2x4 grid of A325 structural through-bolts spanning both splice plates + web
    const bx = [-spliceW * 0.34, -spliceW * 0.12, spliceW * 0.12, spliceW * 0.34];
    const bz = [h / 2 - spliceH * 0.28, h / 2 + spliceH * 0.28];
    const boltBodies = [];
    let bodyIdx = 4;

    for (const x of bx) {
      for (const z of bz) {
        cmds.push({
          command: 'solid.cylinder',
          params: {
            diameter: 18,
            height: p.web_t + 2 * spliceT + 14,
            base: [x, -(hwt + spliceT + 7), z],
            axis: 'Y',
            operation: 'new_body',
            name: `A325Bolt${bodyIdx}`,
          },
        });
        boltBodies.push(`Body${bodyIdx}`);
        bodyIdx += 1;
      }
    }
    cmds.push({ command: 'appearance.assign', params: { bodies: boltBodies, ...boltSteel } });
    return cmds;
  },
  variants: [
    {
      slug: 'beam-w8x18-bolted-splice',
      name: 'W8×18 Wide-Flange Steel I-Beam w/ A325 Web Splice',
      params: { beam_len: 520, beam_h: 207, flange_w: 133, flange_t: 11, web_t: 8 },
    },
  ],
});

export const structuralPostCapRecipe = Object.freeze({
  id: 'structural-post-cap',
  trade: 'structural',
  category: 'Connectors & Anchors',
  codeRef: 'IRC R502.9 / Simpson CCQ66',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 45, maxTris: 1600 },
  parameterSchema: {
    post_w: { type: 'number', min: 90, max: 200, unit: 'mm' },
    beam_w: { type: 'number', min: 90, max: 200, unit: 'mm' },
    saddle_len: { type: 'number', min: 180, max: 360, unit: 'mm' },
    strap_h: { type: 'number', min: 100, max: 180, unit: 'mm' },
    steel_t: { type: 'number', min: 4, max: 8, unit: 'mm' },
  },
  validate(p) {
    if (p.saddle_len < p.post_w + 60) return 'saddle_len must overhang post_w by at least 60 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    const saddleH = p.strap_h * 0.72;
    return [p.saddle_len, p.strap_h + p.steel_t + saddleH, Math.max(p.post_w, p.beam_w) + 2 * p.steel_t];
  },
  buildCommands(p) {
    const t = p.steel_t;
    const saddleH = p.strap_h * 0.72;
    const zSeat = p.strap_h;
    const galv = pbrLook('HeavyGalvCap', '#A5B0BC', { metallic: 0.85, roughness: 0.34 });

    return [
      // Lower 2-sided post wrap legs resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.post_w,
          width: t,
          height: p.strap_h,
          center: [0, -(p.post_w / 2 + t / 2), p.strap_h / 2],
          name: 'PostLegFront',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.post_w,
          width: t,
          height: p.strap_h,
          center: [0, p.post_w / 2 + t / 2, p.strap_h / 2],
          operation: 'join',
          name: 'PostLegBack',
        },
      },
      // Horizontal bearing seat plate separating post and beam
      {
        command: 'solid.box',
        params: {
          length: p.saddle_len,
          width: p.beam_w + 2 * t,
          height: t,
          center: [0, 0, zSeat + t / 2],
          operation: 'join',
          name: 'BearingSeat',
        },
      },
      // Upper U-saddle beam cheek walls
      {
        command: 'solid.box',
        params: {
          length: p.saddle_len,
          width: t,
          height: saddleH,
          center: [0, -(p.beam_w / 2 + t / 2), zSeat + t + saddleH / 2],
          operation: 'join',
          name: 'BeamCheekFront',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.saddle_len,
          width: t,
          height: saddleH,
          center: [0, p.beam_w / 2 + t / 2, zSeat + t + saddleH / 2],
          operation: 'join',
          name: 'BeamCheekBack',
        },
      },
      // Through-bolt holes on post legs and beam saddle cheeks
      ...[
        [-p.post_w * 0.25, p.strap_h * 0.35],
        [p.post_w * 0.25, p.strap_h * 0.35],
        [-p.post_w * 0.25, p.strap_h * 0.72],
        [p.post_w * 0.25, p.strap_h * 0.72],
        [-p.saddle_len * 0.34, zSeat + t + saddleH * 0.52],
        [0, zSeat + t + saddleH * 0.52],
        [p.saddle_len * 0.34, zSeat + t + saddleH * 0.52],
      ].map(([x, z], i) => ({
        command: 'solid.cylinder',
        params: {
          diameter: 14,
          height: Math.max(p.post_w, p.beam_w) + 2 * t + 8,
          base: [x, -(Math.max(p.post_w, p.beam_w) / 2 + t + 4), z],
          axis: 'Y',
          operation: 'cut',
          name: `CapBoltHole${i + 1}`,
        },
      })),
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...galv } },
    ];
  },
  variants: [
    {
      slug: 'bracket-post-beam-cap-6x6',
      name: '6×6 Heavy-Gauge Galvanized Post-to-Beam Cap (CCQ66)',
      params: { post_w: 140, beam_w: 140, saddle_len: 260, strap_h: 130, steel_t: 5 },
    },
  ],
});

export const STRUCTURAL_RECIPES = Object.freeze([
  structuralBasePlateRecipe,
  structuralJoistHangerRecipe,
  structuralHurricaneTieRecipe,
  structuralWBeamSpliceRecipe,
  structuralPostCapRecipe,
]);
