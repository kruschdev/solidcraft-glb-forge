/**
 * @module recipes/hvac
 * @description Parametric B-rep HVAC ductwork components aligned with `@kruschdev/pascal-plugin-hvac`:
 * - `hvac-duct-transition`: Galvanized rectangular-to-round duct transition boot with
 *   bolted mounting flange and round takeoff collar (`IMC 603 / SMACNA`).
 */

import { pbrLook } from '../schema.js';

export const hvacDuctTransitionRecipe = Object.freeze({
  id: 'hvac-duct-transition',
  trade: 'hvac',
  category: 'Ductwork & Transitions',
  codeRef: 'IMC 603 / SMACNA HVAC Duct',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 65, maxTris: 2500 },
  parameterSchema: {
    rect_w: { type: 'number', min: 140, max: 600, unit: 'mm' },
    rect_d: { type: 'number', min: 100, max: 400, unit: 'mm' },
    round_d: { type: 'number', min: 100, max: 350, unit: 'mm' },
    trans_h: { type: 'number', min: 80, max: 350, unit: 'mm' },
    collar_h: { type: 'number', min: 35, max: 140, unit: 'mm' },
    flange_lip: { type: 'number', min: 18, max: 45, unit: 'mm' },
    wall: { type: 'number', min: 2, max: 6, unit: 'mm' },
  },
  validate(p) {
    if (p.round_d >= p.rect_w + 60) return 'round_d is oversized relative to rect_w';
    if (p.wall * 4 >= p.rect_d) return 'wall too thick for rect_d';
    return null;
  },
  expectedDimensionsMm(p) {
    const flangeT = 4;
    return [
      p.rect_w + 2 * p.flange_lip,
      flangeT + p.trans_h + p.collar_h,
      p.rect_d + 2 * p.flange_lip,
    ];
  },
  buildCommands(p) {
    const flangeT = 4;
    const flangeW = p.rect_w + 2 * p.flange_lip;
    const flangeD = p.rect_d + 2 * p.flange_lip;
    const bx = p.rect_w / 2 + p.flange_lip / 2;
    const by = p.rect_d / 2 + p.flange_lip / 2;
    const galv = pbrLook('GalvSheetMetal', '#B4BDC6', { metallic: 0.82, roughness: 0.34 });

    return [
      // Bottom rectangular mounting flange
      {
        command: 'solid.box',
        params: {
          length: flangeW,
          width: flangeD,
          height: flangeT,
          center: [0, 0, flangeT / 2],
          name: 'RectFlange',
        },
      },
      // 4 corner bolt holes on flange
      ...[
        [-bx, -by],
        [bx, -by],
        [bx, by],
        [-bx, by],
      ].map(([x, y], i) => ({
        command: 'solid.cylinder',
        params: {
          diameter: 9,
          height: flangeT + 2,
          base: [x, y, -1],
          axis: 'Z',
          operation: 'cut',
          name: `FlangeHole${i + 1}`,
        },
      })),
      // Sketch 1: bottom rectangular profile at z = flangeT
      {
        command: 'sketch.create',
        params: {
          plane: { origin: [0, 0, flangeT], x_dir: [1, 0, 0], y_dir: [0, 1, 0] },
          name: 'BottomRect',
        },
      },
      {
        command: 'sketch.rectangle.center',
        params: { center: [0, 0], corner: [p.rect_w / 2, p.rect_d / 2] },
      },
      { command: 'sketch.finish', params: {} },
      // Sketch 2: top circular profile at z = flangeT + trans_h
      {
        command: 'sketch.create',
        params: {
          plane: { origin: [0, 0, flangeT + p.trans_h], x_dir: [1, 0, 0], y_dir: [0, 1, 0] },
          name: 'TopCircle',
        },
      },
      {
        command: 'sketch.circle.center',
        params: { center: [0, 0], radius: p.round_d / 2 },
      },
      { command: 'sketch.finish', params: {} },
      // Outer lofted transition joined to flange
      {
        command: 'solid.loft',
        params: {
          sections: [{ sketch: 'BottomRect' }, { sketch: 'TopCircle' }],
          operation: 'join',
          name: 'TransitionLoft',
        },
      },
      // Top round takeoff collar
      {
        command: 'solid.cylinder',
        params: {
          diameter: p.round_d,
          height: p.collar_h,
          base: [0, 0, flangeT + p.trans_h],
          axis: 'Z',
          operation: 'join',
          name: 'RoundCollar',
        },
      },
      // Hollow inner bore through round collar and bottom flange opening (inside loft taper)
      {
        command: 'solid.cylinder',
        params: {
          diameter: p.round_d - 2 * p.wall,
          height: p.collar_h + p.trans_h * 0.65,
          base: [0, 0, flangeT + p.trans_h * 0.4],
          axis: 'Z',
          operation: 'cut',
          name: 'CollarBore',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.rect_w - 4 * p.wall,
          width: p.rect_d - 4 * p.wall,
          height: flangeT + 8,
          center: [0, 0, (flangeT + 8) / 2 - 2],
          operation: 'cut',
          name: 'RectOpening',
        },
      },
      {
        command: 'appearance.assign',
        params: { bodies: ['Body1'], ...galv },
      },
    ];
  },
  variants: [
    {
      slug: 'duct-rect-to-round-250x150-to-150',
      name: 'HVAC Rect-to-Round Transition 250×150 → Ø150 mm',
      params: {
        rect_w: 250,
        rect_d: 150,
        round_d: 150,
        trans_h: 150,
        collar_h: 60,
        flange_lip: 24,
        wall: 3,
      },
    },
    {
      slug: 'duct-rect-to-round-350x200-to-200',
      name: 'HVAC Rect-to-Round Transition 350×200 → Ø200 mm',
      params: {
        rect_w: 350,
        rect_d: 200,
        round_d: 200,
        trans_h: 180,
        collar_h: 70,
        flange_lip: 28,
        wall: 3,
      },
    },
  ],
});

export const hvacSupplyRegisterRecipe = Object.freeze({
  id: 'hvac-supply-register',
  trade: 'hvac',
  category: 'Grilles, Registers & Diffusers',
  codeRef: 'IMC 603 / ASHRAE 70',
  mode: 'rebuild',
  defaultChordMm: 0.5,
  budgets: { maxKb: 45, maxTris: 1200 },
  parameterSchema: {
    duct_w: { type: 'number', min: 150, max: 600, unit: 'mm' },
    duct_h: { type: 'number', min: 100, max: 350, unit: 'mm' },
    collar_d: { type: 'number', min: 30, max: 80, unit: 'mm' },
    face_lip: { type: 'number', min: 16, max: 36, unit: 'mm' },
    louvers: { type: 'integer', min: 4, max: 10, unit: '' },
  },
  validate(p) {
    if (p.duct_h / p.louvers < 16) return 'Too many louvers for duct_h';
    return null;
  },
  expectedDimensionsMm(p) {
    const faceT = 6;
    return [p.duct_w + 2 * p.face_lip, p.duct_h + 2 * p.face_lip, p.collar_d + faceT];
  },
  buildCommands(p) {
    const faceT = 6;
    const outerW = p.duct_w + 2 * p.face_lip;
    const outerH = p.duct_h + 2 * p.face_lip;
    const totalD = p.collar_d + faceT;
    const yFaceC = -totalD / 2 + faceT / 2; // front grille faces -Y (+Z in Three.js)
    const yCollarC = -totalD / 2 + faceT + p.collar_d / 2;
    const zCenter = outerH / 2;

    const powderWhite = pbrLook('RegisterWhite', '#EFECE6', { metallic: 0.15, roughness: 0.42 });
    const galvBoot = pbrLook('DamperSteel', '#9EA8B3', { metallic: 0.80, roughness: 0.36 });

    const cmds = [
      // Front perimeter face frame with cut central grille opening
      {
        command: 'solid.box',
        params: {
          length: outerW,
          width: faceT,
          height: outerH,
          center: [0, yFaceC, zCenter],
          name: 'FacePlate',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.duct_w - 8,
          width: faceT + 4,
          height: p.duct_h - 8,
          center: [0, yFaceC, zCenter],
          operation: 'cut',
          name: 'GrilleOpening',
        },
      },
      // 2 side screw holes on outer face flange
      {
        command: 'solid.cylinder',
        params: {
          diameter: 5,
          height: faceT + 4,
          base: [-(p.duct_w / 2 + p.face_lip / 2), yFaceC - faceT / 2 - 2, zCenter],
          axis: 'Y',
          operation: 'cut',
          name: 'MountHoleL',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 5,
          height: faceT + 4,
          base: [p.duct_w / 2 + p.face_lip / 2, yFaceC - faceT / 2 - 2, zCenter],
          axis: 'Y',
          operation: 'cut',
          name: 'MountHoleR',
        },
      },
      // Rear hollow damper collar box
      {
        command: 'solid.box',
        params: {
          length: p.duct_w,
          width: p.collar_d,
          height: p.duct_h,
          center: [0, yCollarC, zCenter],
          operation: 'new_body',
          name: 'RearCollar',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.duct_w - 6,
          width: p.collar_d + 4,
          height: p.duct_h - 6,
          center: [0, yCollarC, zCenter],
          operation: 'cut',
          targets: ['Body2'],
          name: 'RearCollarHollow',
        },
      },
    ];

    // Angled stamped louver vanes across the opening (extruded parallelogram profiles along X)
    const vaneBodies = [];
    const spanH = p.duct_h - 14;
    const pitch = spanH / p.louvers;
    const vaneW = p.duct_w - 8;
    let bodyIdx = 3;

    for (let i = 0; i < p.louvers; i += 1) {
      const zMid = p.face_lip + 7 + (i + 0.5) * pitch;
      const skName = `Louver${i + 1}`;
      const y0 = yFaceC - faceT / 2 + 1;
      const y1 = yFaceC + faceT / 2 + 8;
      cmds.push(
        {
          command: 'sketch.create',
          params: {
            plane: { origin: [-vaneW / 2, 0, 0], x_dir: [0, 1, 0], y_dir: [0, 0, 1] },
            name: skName,
          },
        },
        {
          command: 'sketch.line',
          params: {
            points: [
              [y0, zMid - 4],
              [y0, zMid - 1.5],
              [y1, zMid + 4.5],
              [y1, zMid + 2],
            ],
            closed: true,
          },
        },
        { command: 'sketch.finish', params: {} },
        {
          command: 'solid.extrude',
          params: {
            sketch: skName,
            distance: vaneW,
            operation: 'new_body',
            name: `LouverBlade${i + 1}`,
          },
        },
      );
      vaneBodies.push(`Body${bodyIdx}`);
      bodyIdx += 1;
    }

    cmds.push({ command: 'appearance.assign', params: { bodies: ['Body1', ...vaneBodies], ...powderWhite } });
    cmds.push({ command: 'appearance.assign', params: { bodies: ['Body2'], ...galvBoot } });
    return cmds;
  },
  variants: [
    {
      slug: 'hvac-supply-register-300x150',
      name: 'HVAC Stamped-Steel Supply Register 300×150 mm',
      params: { duct_w: 300, duct_h: 150, collar_d: 48, face_lip: 22, louvers: 6 },
    },
  ],
});

export const hvacVolumeDamperRecipe = Object.freeze({
  id: 'hvac-volume-damper',
  trade: 'hvac',
  category: 'Ductwork & Dampers',
  codeRef: 'IMC 603 / SMACNA Balancing Damper',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 65, maxTris: 2200 },
  parameterSchema: {
    duct_d: { type: 'number', min: 100, max: 350, unit: 'mm' },
    sleeve_len: { type: 'number', min: 120, max: 260, unit: 'mm' },
    wall: { type: 'number', min: 2, max: 5, unit: 'mm' },
  },
  validate(p) {
    if (p.sleeve_len < 100) return 'sleeve_len must be at least 100 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    const handleExt = 34;
    return [p.duct_d + handleExt, p.duct_d, p.sleeve_len];
  },
  buildCommands(p) {
    const rOut = p.duct_d / 2;
    const rIn = rOut - p.wall;
    const zC = rOut;
    const handleExt = 34;
    // Center X: left edge is -rOut + x0, right edge is +rOut + handleExt + x0 -> x0 = -handleExt / 2
    const x0 = -handleExt / 2;
    const galv = pbrLook('DamperGalvSteel', '#B2BCC6', { metallic: 0.84, roughness: 0.34 });
    const bladeSteel = pbrLook('DamperBladeSteel', '#7E8894', { metallic: 0.82, roughness: 0.40 });
    const handleRed = pbrLook('QuadrantHandleRed', '#DC2626', { metallic: 0.1, roughness: 0.42 });

    return [
      // Hollow galvanized cylindrical duct sleeve along Y (so front opening faces -Y -> +Z Three.js!)
      {
        command: 'sketch.create',
        params: {
          plane: { origin: [x0, p.sleeve_len / 2, 0], x_dir: [1, 0, 0], y_dir: [0, 0, 1] },
          name: 'DuctSleeveSk',
        },
      },
      { command: 'sketch.circle.center', params: { center: [0, zC], radius: rOut } },
      { command: 'sketch.circle.center', params: { center: [0, zC], radius: rIn } },
      { command: 'sketch.finish', params: {} },
      { command: 'solid.extrude', params: { sketch: 'DuctSleeveSk', distance: p.sleeve_len, name: 'DuctSleeve' } },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...galv } },
      // Internal balancing damper butterfly blade (angled plate spanning across inner bore)
      {
        command: 'sketch.create',
        params: {
          plane: { origin: [x0 - rIn * 0.88, 0, 0], x_dir: [0, 1, 0], y_dir: [0, 0, 1] },
          name: 'BladeSk',
        },
      },
      {
        command: 'sketch.line',
        params: {
          points: [
            [-rIn * 0.55, zC - rIn * 0.65],
            [-rIn * 0.55 + 4, zC - rIn * 0.65 - 2],
            [rIn * 0.55 + 4, zC + rIn * 0.65 - 2],
            [rIn * 0.55, zC + rIn * 0.65],
          ],
          closed: true,
        },
      },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: {
          sketch: 'BladeSk',
          distance: rIn * 1.76,
          operation: 'new_body',
          name: 'DamperBlade',
        },
      },
      // Through-axle shaft extending out to quadrant operator on +X side
      {
        command: 'solid.cylinder',
        params: {
          diameter: 10,
          height: p.duct_d + handleExt - 4,
          base: [x0 - rOut, 0, zC],
          axis: 'X',
          operation: 'new_body',
          name: 'DamperShaft',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2', 'Body3'], ...bladeSteel } },
      // External red locking quadrant lever handle on +X side
      {
        command: 'solid.box',
        params: {
          length: 10,
          width: 58,
          height: 16,
          center: [x0 + rOut + handleExt - 5, -10, zC + 10],
          operation: 'new_body',
          name: 'QuadrantLever',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body4'], ...handleRed } },
    ];
  },
  variants: [
    {
      slug: 'hvac-round-volume-damper-200',
      name: 'Ø200 mm Round Galvanized Duct Volume Damper',
      params: { duct_d: 200, sleeve_len: 180, wall: 3 },
    },
  ],
});

export const hvacCondenserUnitRecipe = Object.freeze({
  id: 'hvac-condenser-unit',
  trade: 'hvac',
  category: 'Heat Pumps & Outdoor Equipment',
  codeRef: 'IMC 304 / AHRI 210 (Mini-Split)',
  mode: 'rebuild',
  defaultChordMm: 1.0,
  budgets: { maxKb: 75, maxTris: 2600 },
  parameterSchema: {
    unit_w: { type: 'number', min: 650, max: 1050, unit: 'mm' },
    unit_d: { type: 'number', min: 260, max: 420, unit: 'mm' },
    unit_h: { type: 'number', min: 520, max: 950, unit: 'mm' },
  },
  validate(p) {
    if (p.unit_w < 600) return 'unit_w must be at least 600 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.unit_w, p.unit_h, p.unit_d];
  },
  buildCommands(p) {
    const footH = 32;
    const cabH = p.unit_h - footH;
    const zCabC = footH + cabH / 2;
    const fanR = Math.min(cabH * 0.36, p.unit_w * 0.27);
    const fanX = -p.unit_w * 0.14;
    const fanZ = footH + cabH * 0.52;
    const yFront = -p.unit_d / 2;

    const cabinetLook = pbrLook('CondenserBeigeGray', '#D6D4CC', { metallic: 0.22, roughness: 0.48 });
    const darkShroud = pbrLook('FanShroudCharcoal', '#262C36', { metallic: 0.15, roughness: 0.58 });
    const fanBladeLook = pbrLook('AxialFanSlate', '#3B4252', { metallic: 0.10, roughness: 0.46 });
    const footRubber = pbrLook('IsolationRubber', '#1F242C', { metallic: 0.0, roughness: 0.90 });
    const copperPort = pbrLook('ServiceValveBrass', '#C98A3A', { metallic: 0.88, roughness: 0.28 });

    return [
      // Main exterior heat-pump cabinet with recessed circular fan cavity
      {
        command: 'solid.box',
        params: {
          length: p.unit_w,
          width: p.unit_d,
          height: cabH,
          center: [0, 0, zCabC],
          name: 'CabinetBody',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: fanR * 2,
          height: 46,
          base: [fanX, yFront - 2, fanZ],
          axis: 'Y',
          operation: 'cut',
          name: 'FanRecess',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...cabinetLook } },
      // Two vibration-isolation mounting feet resting cleanly on z = 0
      {
        command: 'solid.box',
        params: {
          length: 64,
          width: p.unit_d - 16,
          height: footH,
          center: [-(p.unit_w / 2 - 80), 0, footH / 2],
          operation: 'new_body',
          name: 'FootLeft',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 64,
          width: p.unit_d - 16,
          height: footH,
          center: [p.unit_w / 2 - 80, 0, footH / 2],
          operation: 'new_body',
          name: 'FootRight',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2', 'Body3'], ...footRubber } },
      // Circular dark protective grille ring flush with front cabinet plane
      {
        command: 'sketch.create',
        params: {
          plane: { origin: [fanX, yFront + 12, 0], x_dir: [1, 0, 0], y_dir: [0, 0, 1] },
          name: 'ShroudRingSk',
        },
      },
      { command: 'sketch.circle.center', params: { center: [0, fanZ], radius: fanR + 12 } },
      { command: 'sketch.circle.center', params: { center: [0, fanZ], radius: fanR - 4 } },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: { sketch: 'ShroudRingSk', distance: 12, operation: 'new_body', name: 'FanRing' },
      },
      { command: 'appearance.assign', params: { bodies: ['Body4'], ...darkShroud } },
      // Axial fan hub + 3 wide blades inside recess
      {
        command: 'solid.cylinder',
        params: {
          diameter: fanR * 0.42,
          height: 36,
          base: [fanX, yFront + 8, fanZ],
          axis: 'Y',
          operation: 'new_body',
          name: 'FanHub',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: fanR * 1.82,
          width: 8,
          height: fanR * 0.34,
          center: [fanX, yFront + 22, fanZ],
          operation: 'join',
          targets: ['Body5'],
          name: 'FanBladeH',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: fanR * 0.34,
          width: 8,
          height: fanR * 1.82,
          center: [fanX, yFront + 22, fanZ],
          operation: 'join',
          targets: ['Body5'],
          name: 'FanBladeV',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body5'], ...fanBladeLook } },
      // Right-side control access panel accent + dual brass refrigerant service ports (flush inside unit_w)
      {
        command: 'solid.box',
        params: {
          length: p.unit_w * 0.24,
          width: 8,
          height: cabH * 0.62,
          center: [p.unit_w * 0.32, yFront + 4, footH + cabH * 0.48],
          operation: 'new_body',
          name: 'ServiceAccessPlate',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body6'], ...darkShroud } },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 22,
          height: 22,
          base: [p.unit_w / 2 - 22, 0, footH + 90],
          axis: 'X',
          operation: 'new_body',
          name: 'LiquidLineValve',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 28,
          height: 22,
          base: [p.unit_w / 2 - 22, 0, footH + 140],
          axis: 'X',
          operation: 'new_body',
          name: 'SuctionLineValve',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body7', 'Body8'], ...copperPort } },
    ];
  },
  variants: [
    {
      slug: 'hvac-mini-split-condenser-840',
      name: '3-Ton Inverter Heat-Pump Outdoor Condenser (840×660 mm)',
      params: { unit_w: 840, unit_d: 330, unit_h: 660 },
    },
  ],
});

export const HVAC_RECIPES = Object.freeze([
  hvacDuctTransitionRecipe,
  hvacSupplyRegisterRecipe,
  hvacVolumeDamperRecipe,
  hvacCondenserUnitRecipe,
]);
