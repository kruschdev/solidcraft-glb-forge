/**
 * @module recipes/insulation
 * @description Parametric B-rep thermal envelope & insulation assembly swatches aligned with
 * `@kruschdev/pascal-plugin-surfaces`:
 * - `surfaces-insulation-batt-bay`: R-19 Kraft-faced fiberglass batt in 2x6 stud bay
 * - `surfaces-insulation-continuous-xps`: Continuous R-10 blue XPS foam board + taped seam + rainscreen furring
 * - `surfaces-insulation-spray-foam-bay`: Closed-cell spray polyurethane foam (ccSPF R-21) in 2x6 stud bay
 * - `surfaces-insulation-attic-stack`: R-49 blown-in cellulose attic ceiling stack w/ ventilation baffle & depth marker
 */

import { pbrLook } from '../schema.js';

export const surfacesInsulationBattBayRecipe = Object.freeze({
  id: 'surfaces-insulation-batt-bay',
  trade: 'surfaces',
  category: 'Insulation & Air Sealing',
  codeRef: 'IECC R402.1 / ASTM C665 (R-19 Kraft)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 60, maxTris: 1400 },
  parameterSchema: {
    panel_w: { type: 'number', min: 450, max: 900, unit: 'mm' },
    panel_h: { type: 'number', min: 450, max: 900, unit: 'mm' },
    stud_d: { type: 'number', min: 89, max: 184, unit: 'mm' },
  },
  validate(p) {
    if (p.panel_w < 450) return 'panel_w must be at least 450 mm for a 16 in OC stud bay';
    return null;
  },
  expectedDimensionsMm(p) {
    const osbT = 12;
    return [p.panel_w, p.panel_h, osbT + p.stud_d + 4];
  },
  buildCommands(p) {
    const osbT = 12;
    const kraftFlangeT = 4;
    const totalD = osbT + p.stud_d + kraftFlangeT;
    const yBack = totalD / 2;
    const yOsbC = yBack - osbT / 2;
    const yStudC = yBack - osbT - p.stud_d / 2;
    const yFrontStud = yBack - osbT - p.stud_d;
    const studW = 38;
    const plateH = 38;
    const bayW = p.panel_w - 2 * studW;
    const bayH = p.panel_h - 2 * plateH;
    const studX = p.panel_w / 2 - studW / 2;

    const osbLook = pbrLook('OsbSheathingBack', '#B8925C', { metallic: 0.0, roughness: 0.88 });
    const studLook = pbrLook('DouglasFirFraming', '#C79F6A', { metallic: 0.0, roughness: 0.78 });
    const pinkBattLook = pbrLook('FiberglassPinkR19', '#F4A3B8', { metallic: 0.0, roughness: 0.96 });
    const kraftPaperLook = pbrLook('KraftVaporFacing', '#B78855', { metallic: 0.0, roughness: 0.84 });

    return [
      // Rear 7/16" OSB structural sheathing
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: osbT,
          height: p.panel_h,
          center: [0, yOsbC, p.panel_h / 2],
          name: 'OsbBack',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...osbLook } },
      // 2x6 top/bottom plates + left/right framing studs
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.stud_d,
          height: plateH,
          center: [0, yStudC, plateH / 2],
          operation: 'new_body',
          name: 'BottomPlate',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.stud_d,
          height: plateH,
          center: [0, yStudC, p.panel_h - plateH / 2],
          operation: 'new_body',
          name: 'TopPlate',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: studW,
          width: p.stud_d,
          height: bayH,
          center: [-studX, yStudC, plateH + bayH / 2],
          operation: 'new_body',
          name: 'LeftStud',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: studW,
          width: p.stud_d,
          height: bayH,
          center: [studX, yStudC, plateH + bayH / 2],
          operation: 'new_body',
          name: 'RightStud',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2', 'Body3', 'Body4', 'Body5'], ...studLook } },
      // Full-cavity pink fiberglass R-19 batt (slightly recessed 8 mm so studs frame it cleanly)
      {
        command: 'solid.box',
        params: {
          length: bayW - 2,
          width: p.stud_d - 10,
          height: bayH - 2,
          center: [0, yStudC + 5, plateH + bayH / 2],
          operation: 'new_body',
          name: 'FiberglassBattCore',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body6'], ...pinkBattLook } },
      // Kraft-paper vapor retarder facing covering lower 58% of bay (peeled back at top to reveal pink batt!)
      {
        command: 'solid.box',
        params: {
          length: bayW - 2,
          width: 4,
          height: bayH * 0.58,
          center: [0, yFrontStud + 8, plateH + (bayH * 0.58) / 2],
          operation: 'new_body',
          name: 'KraftFacingSheet',
        },
      },
      // Left & right kraft stapling flanges wrapped onto front faces of studs
      {
        command: 'solid.box',
        params: {
          length: 22,
          width: kraftFlangeT,
          height: bayH * 0.58,
          center: [-(bayW / 2 + 11), yFrontStud - kraftFlangeT / 2, plateH + (bayH * 0.58) / 2],
          operation: 'new_body',
          name: 'KraftFlangeL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 22,
          width: kraftFlangeT,
          height: bayH * 0.58,
          center: [bayW / 2 + 11, yFrontStud - kraftFlangeT / 2, plateH + (bayH * 0.58) / 2],
          operation: 'new_body',
          name: 'KraftFlangeR',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body7', 'Body8', 'Body9'], ...kraftPaperLook } },
    ];
  },
  variants: [
    {
      slug: 'insulation-fiberglass-r19-bay-600',
      name: 'R-19 Kraft-Faced Fiberglass Batt in 2×6 Stud Bay (600×600 mm)',
      params: { panel_w: 600, panel_h: 600, stud_d: 140 },
    },
  ],
});

export const surfacesContinuousXpsRecipe = Object.freeze({
  id: 'surfaces-insulation-continuous-xps',
  trade: 'surfaces',
  category: 'Insulation & Air Sealing',
  codeRef: 'IECC R402.2 / IRC R703.15 (R-10 CI)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 60, maxTris: 1400 },
  parameterSchema: {
    panel_w: { type: 'number', min: 450, max: 1200, unit: 'mm' },
    panel_h: { type: 'number', min: 450, max: 1200, unit: 'mm' },
    xps_t: { type: 'number', min: 25, max: 75, unit: 'mm' },
    furring_t: { type: 'number', min: 16, max: 28, unit: 'mm' },
  },
  validate(p) {
    if (p.xps_t < 25) return 'xps_t must be at least 25 mm (R-5 minimum)';
    return null;
  },
  expectedDimensionsMm(p) {
    const osbT = 12;
    return [p.panel_w, p.panel_h, osbT + p.xps_t + p.furring_t];
  },
  buildCommands(p) {
    const osbT = 12;
    const totalD = osbT + p.xps_t + p.furring_t;
    const yBack = totalD / 2;
    const yOsbC = yBack - osbT / 2;
    const yXpsC = yBack - osbT - p.xps_t / 2;
    const yXpsFront = yBack - osbT - p.xps_t;
    const yFurC = yXpsFront - p.furring_t / 2;

    const osbLook = pbrLook('OsbSheathing', '#B58E58', { metallic: 0.0, roughness: 0.88 });
    const xpsBlue = pbrLook('RigidFoamXpsR10', '#38BDF8', { metallic: 0.0, roughness: 0.56 });
    const seamTape = pbrLook('AcrylicSeamTape', '#F1F5F9', { metallic: 0.04, roughness: 0.34 });
    const furringWood = pbrLook('RainscreenFurring', '#C8A06C', { metallic: 0.0, roughness: 0.78 });
    const washerLook = pbrLook('CapWasherFastener', '#DC2626', { metallic: 0.05, roughness: 0.44 });

    // Stepped continuous-insulation reveal: OSB full width -> 2 abutting blue XPS boards covering 86% -> tape seam -> 2 vertical 1x3 furring strips
    const xLeft = -p.panel_w / 2;
    const xpsTotalW = p.panel_w * 0.86;
    const board1W = xpsTotalW * 0.50 - 1;
    const board2W = xpsTotalW * 0.50 - 1;
    const seamX = xLeft + board1W + 1;

    const cmds = [
      // OSB sheathing backing (full width; right 14% exposed as stepped cutaway)
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: osbT,
          height: p.panel_h,
          center: [0, yOsbC, p.panel_h / 2],
          name: 'OsbSubstrate',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...osbLook } },
      // Left and right blue rigid XPS R-10 foam boards with 2 mm vertical butt joint
      {
        command: 'solid.box',
        params: {
          length: board1W,
          width: p.xps_t,
          height: p.panel_h,
          center: [xLeft + board1W / 2, yXpsC, p.panel_h / 2],
          operation: 'new_body',
          name: 'XpsBoardLeft',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: board2W,
          width: p.xps_t,
          height: p.panel_h,
          center: [seamX + 1 + board2W / 2, yXpsC, p.panel_h / 2],
          operation: 'new_body',
          name: 'XpsBoardRight',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2', 'Body3'], ...xpsBlue } },
      // White acrylic air-barrier flashing tape sealing vertical XPS board joint
      {
        command: 'solid.box',
        params: {
          length: 54,
          width: 3,
          height: p.panel_h,
          center: [seamX, yXpsFront - 1.5, p.panel_h / 2],
          operation: 'new_body',
          name: 'SeamTape',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body4'], ...seamTape } },
      // Two vertical 1x3 wood rainscreen furring strips strapped over the continuous foam
      {
        command: 'solid.box',
        params: {
          length: 64,
          width: p.furring_t,
          height: p.panel_h,
          center: [xLeft + 88, yFurC, p.panel_h / 2],
          operation: 'new_body',
          name: 'FurringLeft',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: 64,
          width: p.furring_t,
          height: p.panel_h,
          center: [seamX + board2W * 0.56, yFurC, p.panel_h / 2],
          operation: 'new_body',
          name: 'FurringRight',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body5', 'Body6'], ...furringWood } },
    ];

    // 4 red plastic cap-washer foam fasteners pinning the foam boards
    const washerCoords = [
      [xLeft + 180, p.panel_h * 0.25],
      [xLeft + 180, p.panel_h * 0.75],
      [seamX + 85, p.panel_h * 0.25],
      [seamX + 85, p.panel_h * 0.75],
    ];
    const washerBodies = [];
    washerCoords.forEach(([wx, wz], idx) => {
      cmds.push({
        command: 'solid.cylinder',
        params: {
          diameter: 28,
          height: 5,
          base: [wx, yXpsFront - 5, wz],
          axis: 'Y',
          operation: 'new_body',
          name: `CapWasher${idx + 1}`,
        },
      });
      washerBodies.push(`Body${idx + 7}`);
    });
    cmds.push({ command: 'appearance.assign', params: { bodies: washerBodies, ...washerLook } });
    return cmds;
  },
  variants: [
    {
      slug: 'insulation-continuous-xps-r10-wall-600',
      name: 'R-10 Continuous XPS Rigid Foam + Taped Seam & Furring (600×600 mm)',
      params: { panel_w: 600, panel_h: 600, xps_t: 50, furring_t: 19 },
    },
  ],
});

export const surfacesSprayFoamBayRecipe = Object.freeze({
  id: 'surfaces-insulation-spray-foam-bay',
  trade: 'surfaces',
  category: 'Insulation & Air Sealing',
  codeRef: 'IECC R402.4 / ASTM C1029 (ccSPF R-21)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 60, maxTris: 1400 },
  parameterSchema: {
    panel_w: { type: 'number', min: 450, max: 900, unit: 'mm' },
    panel_h: { type: 'number', min: 450, max: 900, unit: 'mm' },
    stud_d: { type: 'number', min: 89, max: 184, unit: 'mm' },
  },
  validate(p) {
    if (p.panel_w < 450) return 'panel_w must be at least 450 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.panel_w, p.panel_h, 12 + p.stud_d];
  },
  buildCommands(p) {
    const osbT = 12;
    const totalD = osbT + p.stud_d;
    const yBack = totalD / 2;
    const yOsbC = yBack - osbT / 2;
    const yStudC = yBack - osbT - p.stud_d / 2;
    const yOsbFront = yBack - osbT;
    const studW = 38;
    const plateH = 38;
    const bayW = p.panel_w - 2 * studW;
    const bayH = p.panel_h - 2 * plateH;
    const studX = p.panel_w / 2 - studW / 2;

    const osbLook = pbrLook('OsbBackDeck', '#B58E58', { metallic: 0.0, roughness: 0.88 });
    const studLook = pbrLook('SpfFramingStud', '#C79F6A', { metallic: 0.0, roughness: 0.78 });
    const foamBase = pbrLook('CcSpfPass1', '#E5C37B', { metallic: 0.0, roughness: 0.84 });
    const foamTop = pbrLook('CcSpfPass2', '#D8B165', { metallic: 0.0, roughness: 0.86 });

    const cmds = [
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: osbT,
          height: p.panel_h,
          center: [0, yOsbC, p.panel_h / 2],
          name: 'OsbSheathing',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...osbLook } },
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.stud_d,
          height: plateH,
          center: [0, yStudC, plateH / 2],
          operation: 'new_body',
          name: 'BottomPlate',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.panel_w,
          width: p.stud_d,
          height: plateH,
          center: [0, yStudC, p.panel_h - plateH / 2],
          operation: 'new_body',
          name: 'TopPlate',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: studW,
          width: p.stud_d,
          height: bayH,
          center: [-studX, yStudC, plateH + bayH / 2],
          operation: 'new_body',
          name: 'LeftStud',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: studW,
          width: p.stud_d,
          height: bayH,
          center: [studX, yStudC, plateH + bayH / 2],
          operation: 'new_body',
          name: 'RightStud',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2', 'Body3', 'Body4', 'Body5'], ...studLook } },
      // Lift 1: closed-cell flash pass bonding air-tight to OSB sheathing (scaled cleanly to stud_d)
      {
        command: 'solid.box',
        params: {
          length: bayW,
          width: Math.round(p.stud_d * 0.37),
          height: bayH,
          center: [0, yOsbFront - Math.round(p.stud_d * 0.37) / 2, plateH + bayH / 2],
          operation: 'new_body',
          name: 'SprayFoamLift1',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body6'], ...foamBase } },
    ];

    // Lift 2: sculpted horizontal spray-foam passes scaled proportionally to stud_d (stays inside cavity!)
    const lift1D = Math.round(p.stud_d * 0.37);
    const scale = p.stud_d / 140;
    const passCount = 6;
    const passH = bayH / passCount;
    const depths = [36, 44, 38, 46, 34, 42].map((v) => Math.max(14, Math.round(v * scale)));
    const passBodies = [];
    for (let i = 0; i < passCount; i += 1) {
      const d = depths[i % depths.length];
      const zC = plateH + i * passH + passH / 2;
      cmds.push({
        command: 'solid.box',
        params: {
          length: bayW - 2,
          width: d,
          height: passH - 3,
          center: [0, yOsbFront - lift1D - d / 2, zC],
          operation: 'new_body',
          name: `SprayPass${i + 1}`,
        },
      });
      passBodies.push(`Body${i + 7}`);
    }
    cmds.push({ command: 'appearance.assign', params: { bodies: passBodies, ...foamTop } });
    return cmds;
  },
  variants: [
    {
      slug: 'insulation-closed-cell-spray-foam-600',
      name: 'R-21 Closed-Cell Spray Foam (ccSPF) 2×6 Stud Bay (600×600 mm)',
      params: { panel_w: 600, panel_h: 600, stud_d: 140 },
    },
  ],
});

export const surfacesAtticCelluloseStackRecipe = Object.freeze({
  id: 'surfaces-insulation-attic-stack',
  trade: 'surfaces',
  category: 'Insulation & Air Sealing',
  codeRef: 'IECC R402.2.1 (R-49 Blown Cellulose)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 60, maxTris: 1400 },
  parameterSchema: {
    module_w: { type: 'number', min: 500, max: 1000, unit: 'mm' },
    module_d: { type: 'number', min: 500, max: 1000, unit: 'mm' },
    joist_h: { type: 'number', min: 140, max: 240, unit: 'mm' },
    blown_h: { type: 'number', min: 220, max: 380, unit: 'mm' },
  },
  validate(p) {
    if (p.blown_h <= p.joist_h + 40) return 'blown_h must over-cap ceiling joists by at least 40 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.module_w, 16 + p.blown_h, p.module_d];
  },
  buildCommands(p) {
    const dryT = 16;
    const joistW = 38;
    const joistX = p.module_w / 2 - joistW / 2 - 40;
    const drywallLook = pbrLook('CeilingDrywall58', '#ECEAE4', { metallic: 0.0, roughness: 0.88 });
    const joistLook = pbrLook('CeilingJoist2x8', '#C69E6B', { metallic: 0.0, roughness: 0.78 });
    const cellBase = pbrLook('BlownCelluloseA', '#B5AFA2', { metallic: 0.0, roughness: 0.98 });
    const cellCap = pbrLook('BlownCelluloseB', '#A69F92', { metallic: 0.0, roughness: 0.98 });
    const baffleLook = pbrLook('AtticVentBaffle', '#475569', { metallic: 0.05, roughness: 0.52 });
    const rulerLook = pbrLook('DepthMarkerCard', '#FACC15', { metallic: 0.0, roughness: 0.60 });

    return [
      // Bottom 5/8" ceiling gypsum board resting flat on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.module_w,
          width: p.module_d,
          height: dryT,
          center: [0, 0, dryT / 2],
          name: 'CeilingDrywall',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...drywallLook } },
      // Two parallel ceiling joists running along Y
      {
        command: 'solid.box',
        params: {
          length: joistW,
          width: p.module_d,
          height: p.joist_h,
          center: [-joistX, 0, dryT + p.joist_h / 2],
          operation: 'new_body',
          name: 'CeilingJoistL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: joistW,
          width: p.module_d,
          height: p.joist_h,
          center: [joistX, 0, dryT + p.joist_h / 2],
          operation: 'new_body',
          name: 'CeilingJoistR',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2', 'Body3'], ...joistLook } },
      // Stepped lower cellulose fill between joists (rear 76% of depth so front joist ends remain visible)
      {
        command: 'solid.box',
        params: {
          length: p.module_w,
          width: p.module_d * 0.76,
          height: p.joist_h - 4,
          center: [0, p.module_d * 0.12, dryT + (p.joist_h - 4) / 2],
          operation: 'new_body',
          name: 'CelluloseJoistFill',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body4'], ...cellBase } },
      // Upper R-49 over-cap blown cellulose blanket covering rear 54% (clean stepped cutaway!)
      {
        command: 'solid.box',
        params: {
          length: p.module_w,
          width: p.module_d * 0.54,
          height: p.blown_h - p.joist_h + 4,
          center: [0, p.module_d * 0.23, dryT + p.joist_h - 4 + (p.blown_h - p.joist_h + 4) / 2],
          operation: 'new_body',
          name: 'CelluloseR49Cap',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body5'], ...cellCap } },
      // Molded soffit-to-attic ventilation baffle chute at rear edge
      {
        command: 'solid.box',
        params: {
          length: joistX * 2 - joistW - 12,
          width: 44,
          height: p.blown_h * 0.75,
          center: [0, p.module_d / 2 - 26, dryT + (p.blown_h * 0.75) / 2],
          operation: 'new_body',
          name: 'SoffitVentBaffle',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body6'], ...baffleLook } },
      // Yellow IECC R-49 attic insulation depth ruler card stapled to right joist
      {
        command: 'solid.box',
        params: {
          length: 12,
          width: 48,
          height: p.blown_h,
          center: [joistX - joistW / 2 - 6, -p.module_d * 0.26, dryT + p.blown_h / 2],
          operation: 'new_body',
          name: 'DepthRulerCard',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body7'], ...rulerLook } },
    ];
  },
  variants: [
    {
      slug: 'insulation-attic-blown-cellulose-r49-600',
      name: 'R-49 Attic Blown-In Cellulose + Ceiling Joists & Baffle (600×600 mm)',
      params: { module_w: 600, module_d: 600, joist_h: 184, blown_h: 340 },
    },
  ],
});

export const INSULATION_RECIPES = Object.freeze([
  surfacesInsulationBattBayRecipe,
  surfacesContinuousXpsRecipe,
  surfacesSprayFoamBayRecipe,
  surfacesAtticCelluloseStackRecipe,
]);
