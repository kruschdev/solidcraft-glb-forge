/**
 * @module recipes/outdoor
 * @description 6 Home Depot Lumber, Framing, Composite Decking, Railing, Privacy Fence
 * & Heavy-Timber Pergola parametric B-rep families:
 *   1. `lumber-stud-wall-bay`   — Framed 2x4 / 2x6 / 2x8 SPF Stud Wall Section (16" OC + double top plate)
 *   2. `lumber-lvl-beam-truss`  — Engineered Wood Multi-Ply LVL Beam w/ Galvanized Steel Splice Plates
 *   3. `outdoor-composite-deck` — Grooved Composite Decking Module over Pressure-Treated Joists & Ledger
 *   4. `outdoor-deck-railing`   — Architectural Deck Guardrail Section w/ Post Sleeves & Aluminum Balusters
 *   5. `outdoor-privacy-fence`  — Dog-Ear Cedar / Vinyl Privacy Fence Panel w/ 4x4 Posts & Back Rails
 *   6. `outdoor-cedar-pergola`  — Heavy-Timber 6x6 Cedar Pergola Shade Structure w/ Beams, Rafters & Purlins
 *
 * Coordinate convention: SolidCraft +Z = Three.js +Y (up, bottom rests on z = 0);
 * SolidCraft -Y = Three.js +Z (front face toward studio camera); strictly symmetric in X and Y.
 */

import { pbrLook } from '../schema.js';

const SPF_WOOD = pbrLook('FramingSpfLumber', '#D8B789', { metallic: 0.0, roughness: 0.78 });
const SPF_DARK = pbrLook('FramingPlateWood', '#C4A070', { metallic: 0.0, roughness: 0.80 });
const LVL_PLY = pbrLook('EngineeredLvlVeneer', '#C69963', { metallic: 0.0, roughness: 0.68 });
const LVL_EDGE = pbrLook('EngineeredLvlGlueLine', '#A67844', { metallic: 0.0, roughness: 0.72 });
const PT_JOIST = pbrLook('PressureTreatedPine', '#8F7E5D', { metallic: 0.0, roughness: 0.82 });
const COMPOSITE_A = pbrLook('TrexIslandMist', '#7A7672', { metallic: 0.0, roughness: 0.64 });
const COMPOSITE_B = pbrLook('TrexSpicedRum', '#6E6965', { metallic: 0.0, roughness: 0.66 });
const CEDAR_A = pbrLook('WesternRedCedarA', '#B87649', { metallic: 0.0, roughness: 0.74 });
const CEDAR_B = pbrLook('WesternRedCedarB', '#A6653B', { metallic: 0.0, roughness: 0.76 });
const WHITE_VINYL = pbrLook('VinylRailWhite', '#F1F2F4', { metallic: 0.0, roughness: 0.34 });
const ALU_BLACK = pbrLook('PowderCoatBlackAlum', '#23262C', { metallic: 0.72, roughness: 0.38 });
const GALV_STEEL = pbrLook('GalvanizedPlateSteel', '#B0BAC3', { metallic: 0.86, roughness: 0.32 });

export const lumberStudWallBayRecipe = Object.freeze({
  id: 'lumber-stud-wall-bay',
  trade: 'outdoor',
  category: 'Dimensional Lumber & Framing',
  codeRef: 'IRC R602.3 (16" OC Stud Framing + Double Top Plate)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 60, maxTris: 1400 },
  parameterSchema: {
    wall_w: { type: 'number', min: 1200, max: 3700, unit: 'mm' },
    wall_h: { type: 'number', min: 2100, max: 3200, unit: 'mm' },
    stud_d: { type: 'number', min: 89, max: 190, unit: 'mm' },
    studs: { type: 'integer', min: 4, max: 9, unit: '' },
  },
  validate(p) {
    if (p.wall_w < 1000) return 'wall_w too narrow';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.wall_w, p.wall_h, p.stud_d];
  },
  buildCommands(p) {
    const plateH = 38;
    const studW = 38;
    const studH = p.wall_h - 3 * plateH; // Single bottom plate + double top plate
    const cmds = [
      // Bottom sole plate resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: p.wall_w,
          width: p.stud_d,
          height: plateH,
          center: [0, 0, plateH / 2],
          name: 'BottomSolePlate',
        },
      },
      // Lower & upper top plates (double top plate per IRC R602.3.2)
      {
        command: 'solid.box',
        params: {
          length: p.wall_w,
          width: p.stud_d,
          height: plateH,
          center: [0, 0, p.wall_h - 1.5 * plateH],
          operation: 'new_body',
          name: 'TopPlateLower',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.wall_w,
          width: p.stud_d,
          height: plateH,
          center: [0, 0, p.wall_h - 0.5 * plateH],
          operation: 'new_body',
          name: 'TopPlateUpper',
        },
      },
    ];
    const plateBodies = ['Body1', 'Body2', 'Body3'];
    const studBodies = [];
    let idx = 4;

    // Evenly spaced vertical framing studs (standard 16" OC)
    const span = p.wall_w - studW;
    for (let i = 0; i < p.studs; i += 1) {
      const sx = -span / 2 + (span * i) / (p.studs - 1);
      cmds.push({
        command: 'solid.box',
        params: {
          length: studW,
          width: p.stud_d,
          height: studH,
          center: [sx, 0, plateH + studH / 2],
          operation: 'new_body',
          name: `Stud${i + 1}`,
        },
      });
      studBodies.push(`Body${idx++}`);
    }

    // Staggered horizontal mid-height fire-blocking bridges across each stud cavity
    const bayPitch = span / (p.studs - 1);
    const blockW = bayPitch - studW - 2;
    for (let b = 0; b < p.studs - 1; b += 1) {
      const bx = -span / 2 + (b + 0.5) * bayPitch;
      const bz = p.wall_h * 0.5 + (b % 2 === 0 ? 40 : -40);
      cmds.push({
        command: 'solid.box',
        params: {
          length: blockW,
          width: p.stud_d - 4,
          height: plateH,
          center: [bx, 0, bz],
          operation: 'new_body',
          name: `FireBlock${b + 1}`,
        },
      });
      plateBodies.push(`Body${idx++}`);
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: plateBodies, ...SPF_DARK } },
      { command: 'appearance.assign', params: { bodies: studBodies, ...SPF_WOOD } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'lumber-stud-wall-2x4-2438',
      name: '8′ × 8′ 2×4 SPF 16″ OC Framed Stud Wall Bay w/ Double Top Plate',
      params: { wall_w: 2438, wall_h: 2438, stud_d: 89, studs: 7 },
    },
  ],
});

export const lumberLvlBeamRecipe = Object.freeze({
  id: 'lumber-lvl-beam-truss',
  trade: 'outdoor',
  category: 'Engineered Wood & Structural Beams',
  codeRef: 'ASTM D5456 / Weyerhaeuser Microllam LVL (2.0E)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 60, maxTris: 1400 },
  parameterSchema: {
    beam_len: { type: 'number', min: 1800, max: 5000, unit: 'mm' },
    beam_h: { type: 'number', min: 235, max: 460, unit: 'mm' },
    plies: { type: 'integer', min: 1, max: 3, unit: '' },
  },
  validate(p) {
    if (p.beam_h < 200) return 'beam_h too shallow for LVL header';
    return null;
  },
  expectedDimensionsMm(p) {
    const plyT = 44.5; // 1-3/4" standard LVL ply thickness
    return [p.beam_len, p.beam_h, Math.round(p.plies * plyT + 12)];
  },
  buildCommands(p) {
    const plyT = 44.5;
    const totalWoodD = p.plies * plyT;
    const cmds = [];
    const plyA = [];
    const plyB = [];
    const steelBodies = [];
    let idx = 1;

    // Multi-ply laminated LVL veneers resting on z = 0
    for (let k = 0; k < p.plies; k += 1) {
      const cy = -totalWoodD / 2 + (k + 0.5) * plyT;
      cmds.push({
        command: 'solid.box',
        params: {
          length: p.beam_len,
          width: plyT - 1,
          height: p.beam_h,
          center: [0, cy, p.beam_h / 2],
          ...(idx === 1 ? {} : { operation: 'new_body' }),
          name: `LvlPly${k + 1}`,
        },
      });
      if (k % 2 === 0) plyA.push(`Body${idx++}`);
      else plyB.push(`Body${idx++}`);
    }

    // Galvanized steel side-plate structural straps + bolted end hangers on front & back faces
    const plateD = 6;
    const yFront = -(totalWoodD / 2 + plateD / 2);
    const yBack = totalWoodD / 2 + plateD / 2;
    for (const bx of [-p.beam_len * 0.38, 0, p.beam_len * 0.38]) {
      for (const [cy, tag] of [
        [yFront, 'F'],
        [yBack, 'B'],
      ]) {
        cmds.push({
          command: 'solid.box',
          params: {
            length: 180,
            width: plateD,
            height: p.beam_h - 24,
            center: [bx, cy, p.beam_h / 2],
            operation: 'new_body',
            name: `TiePlate${idx}${tag}`,
          },
        });
        steelBodies.push(`Body${idx++}`);
      }
    }

    cmds.push({ command: 'appearance.assign', params: { bodies: plyA, ...LVL_PLY } });
    if (plyB.length > 0) {
      cmds.push({ command: 'appearance.assign', params: { bodies: plyB, ...LVL_EDGE } });
    }
    cmds.push({ command: 'appearance.assign', params: { bodies: steelBodies, ...GALV_STEEL } });
    return cmds;
  },
  variants: [
    {
      slug: 'lumber-lvl-beam-2ply-302',
      name: '2-Ply 3-1/2″ × 11-7/8″ × 10′ Microllam 2.0E LVL Structural Header Beam',
      params: { beam_len: 3048, beam_h: 302, plies: 2 },
    },
  ],
});

export const outdoorCompositeDeckRecipe = Object.freeze({
  id: 'outdoor-composite-deck',
  trade: 'outdoor',
  category: 'Composite Decking & Framing',
  codeRef: 'IRC R507 / Trex Transcend (1×6 Grooved Decking)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 60, maxTris: 1400 },
  parameterSchema: {
    bay_w: { type: 'number', min: 900, max: 2440, unit: 'mm' },
    bay_d: { type: 'number', min: 700, max: 1600, unit: 'mm' },
    joist_h: { type: 'number', min: 140, max: 240, unit: 'mm' },
    boards: { type: 'integer', min: 5, max: 10, unit: '' },
  },
  validate(p) {
    if (p.bay_d / p.boards < 90) return 'Deck boards too narrow for bay_d';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.bay_w, p.joist_h + 25, p.bay_d];
  },
  buildCommands(p) {
    const boardT = 25; // 1" actual Trex composite deck board thickness
    const joistW = 38;
    const cmds = [];
    const joistBodies = [];
    const boardA = [];
    const boardB = [];
    const clipBodies = [];
    let idx = 1;

    // Front & rear pressure-treated rim joists resting on z = 0
    cmds.push(
      {
        command: 'solid.box',
        params: {
          length: p.bay_w,
          width: joistW,
          height: p.joist_h,
          center: [0, -(p.bay_d / 2 - joistW / 2), p.joist_h / 2],
          name: 'FrontRimJoist',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.bay_w,
          width: joistW,
          height: p.joist_h,
          center: [0, p.bay_d / 2 - joistW / 2, p.joist_h / 2],
          operation: 'new_body',
          name: 'RearLedgerJoist',
        },
      },
    );
    joistBodies.push(`Body${idx}`, `Body${idx + 1}`);
    idx += 2;

    // 4 transverse pressure-treated deck joists spanning front-to-back
    const joistCount = 4;
    const innerSpan = p.bay_w - joistW;
    for (let j = 0; j < joistCount; j += 1) {
      const jx = -innerSpan / 2 + (innerSpan * j) / (joistCount - 1);
      cmds.push({
        command: 'solid.box',
        params: {
          length: joistW,
          width: p.bay_d - 2 * joistW,
          height: p.joist_h,
          center: [jx, 0, p.joist_h / 2],
          operation: 'new_body',
          name: `DeckJoist${j + 1}`,
        },
      });
      joistBodies.push(`Body${idx++}`);
    }

    // Grooved composite deck planks laid horizontally across joists with 6 mm drainage gaps
    const pitch = p.bay_d / p.boards;
    const gap = 6;
    const bw = pitch - gap;
    for (let b = 0; b < p.boards; b += 1) {
      const cy = -p.bay_d / 2 + (b + 0.5) * pitch;
      cmds.push({
        command: 'solid.box',
        params: {
          length: p.bay_w,
          width: bw,
          height: boardT,
          center: [0, cy, p.joist_h + boardT / 2],
          operation: 'new_body',
          name: `DeckBoard${b + 1}`,
        },
      });
      if (b % 2 === 0) boardA.push(`Body${idx++}`);
      else boardB.push(`Body${idx++}`);
    }

    // Black hidden fastener clips visible in gaps along center joists
    for (let b = 1; b < p.boards; b += 1) {
      const gy = -p.bay_d / 2 + b * pitch;
      cmds.push({
        command: 'solid.box',
        params: {
          length: 24,
          width: gap + 6,
          height: 8,
          center: [0, gy, p.joist_h + 6],
          operation: 'new_body',
          name: `HiddenClip${b}`,
        },
      });
      clipBodies.push(`Body${idx++}`);
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: joistBodies, ...PT_JOIST } },
      { command: 'appearance.assign', params: { bodies: boardA, ...COMPOSITE_A } },
      { command: 'appearance.assign', params: { bodies: boardB, ...COMPOSITE_B } },
      { command: 'appearance.assign', params: { bodies: clipBodies, ...ALU_BLACK } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'outdoor-composite-deck-1219x914',
      name: '4′ × 3′ Trex Composite Decking Bay over 2×8 Pressure-Treated Joists',
      params: { bay_w: 1219, bay_d: 914, joist_h: 184, boards: 6 },
    },
  ],
});

export const outdoorDeckRailingRecipe = Object.freeze({
  id: 'outdoor-deck-railing',
  trade: 'outdoor',
  category: 'Deck Railings & Guardrails',
  codeRef: 'IRC R312.1 (36"/42" Guardrail, <4" Baluster Sphere)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 65, maxTris: 1800 },
  parameterSchema: {
    rail_w: { type: 'number', min: 1200, max: 2500, unit: 'mm' },
    rail_h: { type: 'number', min: 914, max: 1120, unit: 'mm' },
    balusters: { type: 'integer', min: 8, max: 18, unit: '' },
  },
  validate(p) {
    if (p.rail_h < 910) return 'IRC R312.1.3 requires minimum 36" (914 mm) guardrail height';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.rail_w, p.rail_h + 70, 128];
  },
  buildCommands(p) {
    const postW = 108; // 4.25" composite post sleeve
    const capW = 128;
    const postH = p.rail_h + 70;
    const innerW = p.rail_w - 2 * postW;
    const zBotRail = 95;
    const zTopRail = p.rail_h - 32;
    const balH = zTopRail - zBotRail - 36;

    const cmds = [
      // Left & right composite post sleeves with pyramidal post caps & base skirts resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: postW,
          width: postW,
          height: postH - 26,
          center: [-(p.rail_w / 2 - postW / 2), 0, (postH - 26) / 2],
          name: 'PostSleeveL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: postW,
          width: postW,
          height: postH - 26,
          center: [p.rail_w / 2 - postW / 2, 0, (postH - 26) / 2],
          operation: 'new_body',
          name: 'PostSleeveR',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: capW,
          width: capW,
          height: 26,
          center: [-(p.rail_w / 2 - postW / 2), 0, postH - 13],
          operation: 'new_body',
          name: 'PostCapL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: capW,
          width: capW,
          height: 26,
          center: [p.rail_w / 2 - postW / 2, 0, postH - 13],
          operation: 'new_body',
          name: 'PostCapR',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: capW,
          width: capW,
          height: 36,
          center: [-(p.rail_w / 2 - postW / 2), 0, 18],
          operation: 'new_body',
          name: 'BaseSkirtL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: capW,
          width: capW,
          height: 36,
          center: [p.rail_w / 2 - postW / 2, 0, 18],
          operation: 'new_body',
          name: 'BaseSkirtR',
        },
      },
      // Top cocktail rail & bottom support rail
      {
        command: 'solid.box',
        params: {
          length: innerW + 8,
          width: 82,
          height: 44,
          center: [0, 0, zTopRail],
          operation: 'new_body',
          name: 'TopDrinkRail',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: innerW + 8,
          width: 58,
          height: 38,
          center: [0, 0, zBotRail],
          operation: 'new_body',
          name: 'BottomRail',
        },
      },
    ];
    const whiteBodies = ['Body1', 'Body2', 'Body3', 'Body4', 'Body5', 'Body6', 'Body7', 'Body8'];
    const balBodies = [];
    let idx = 9;

    // Matte-black square aluminum balusters spaced strictly < 4" clear per IRC R312.1.3
    for (let b = 0; b < p.balusters; b += 1) {
      const bx = -innerW / 2 + ((b + 1) * innerW) / (p.balusters + 1);
      cmds.push({
        command: 'solid.box',
        params: {
          length: 19,
          width: 19,
          height: balH,
          center: [bx, 0, zBotRail + 18 + balH / 2],
          operation: 'new_body',
          name: `AlumBaluster${b + 1}`,
        },
      });
      balBodies.push(`Body${idx++}`);
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: whiteBodies, ...WHITE_VINYL } },
      { command: 'appearance.assign', params: { bodies: balBodies, ...ALU_BLACK } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'outdoor-deck-railing-1829x914',
      name: '6′ × 36″ Composite Post & Black Aluminum Baluster Deck Railing Kit',
      params: { rail_w: 1829, rail_h: 914, balusters: 14 },
    },
  ],
});

export const outdoorPrivacyFenceRecipe = Object.freeze({
  id: 'outdoor-privacy-fence',
  trade: 'outdoor',
  category: 'Fencing & Privacy Panels',
  codeRef: 'Outdoor Essentials (Western Red Cedar Dog-Ear Privacy)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 65, maxTris: 1800 },
  parameterSchema: {
    panel_w: { type: 'number', min: 1800, max: 2500, unit: 'mm' },
    panel_h: { type: 'number', min: 1500, max: 2450, unit: 'mm' },
    pickets: { type: 'integer', min: 12, max: 18, unit: '' },
  },
  validate(p) {
    if (p.panel_w < 1500) return 'panel_w too narrow';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.panel_w, p.panel_h + 60, 108];
  },
  buildCommands(p) {
    const postW = 89; // Actual 4×4 post (3.5" × 3.5")
    const picketT = 18;
    const totalD = postW + picketT + 1;
    const yPostC = totalD / 2 - postW / 2;
    const yPicketC = -totalD / 2 + picketT / 2;
    const innerW = p.panel_w - 2 * postW;
    const postH = p.panel_h + 60;

    const cmds = [
      // Left & right 4×4 pressure-treated fence posts resting on z = 0
      {
        command: 'solid.box',
        params: {
          length: postW,
          width: postW,
          height: postH,
          center: [-(p.panel_w / 2 - postW / 2), yPostC, postH / 2],
          name: 'FencePostL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: postW,
          width: postW,
          height: postH,
          center: [p.panel_w / 2 - postW / 2, yPostC, postH / 2],
          operation: 'new_body',
          name: 'FencePostR',
        },
      },
      // 3 horizontal 2×4 back stringer rails connecting the two posts
      {
        command: 'solid.box',
        params: {
          length: innerW,
          width: 38,
          height: 89,
          center: [0, yPostC - 16, 220],
          operation: 'new_body',
          name: 'BackRailBot',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: innerW,
          width: 38,
          height: 89,
          center: [0, yPostC - 16, p.panel_h * 0.50],
          operation: 'new_body',
          name: 'BackRailMid',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: innerW,
          width: 38,
          height: 89,
          center: [0, yPostC - 16, p.panel_h - 220],
          operation: 'new_body',
          name: 'BackRailTop',
        },
      },
    ];
    const postBodies = ['Body1', 'Body2', 'Body3', 'Body4', 'Body5'];
    const cedarA = [];
    const cedarB = [];
    let idx = 6;

    // Tight-butted vertical cedar privacy pickets across full width (3 mm shadow reveal)
    const pitch = innerW / p.pickets;
    for (let k = 0; k < p.pickets; k += 1) {
      const px = -innerW / 2 + (k + 0.5) * pitch;
      cmds.push({
        command: 'solid.box',
        params: {
          length: pitch - 3,
          width: picketT,
          height: p.panel_h - 30,
          center: [px, yPicketC, 30 + (p.panel_h - 30) / 2],
          operation: 'new_body',
          name: `FencePicket${k + 1}`,
        },
      });
      if (k % 2 === 0) cedarA.push(`Body${idx++}`);
      else cedarB.push(`Body${idx++}`);
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: postBodies, ...PT_JOIST } },
      { command: 'appearance.assign', params: { bodies: cedarA, ...CEDAR_A } },
      { command: 'appearance.assign', params: { bodies: cedarB, ...CEDAR_B } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'outdoor-privacy-fence-2438x1829',
      name: '8′ × 6′ Western Red Cedar Privacy Fence Panel w/ 4×4 Posts & Rails',
      params: { panel_w: 2438, panel_h: 1829, pickets: 16 },
    },
  ],
});

export const outdoorCedarPergolaRecipe = Object.freeze({
  id: 'outdoor-cedar-pergola',
  trade: 'outdoor',
  category: 'Pergolas & Outdoor Structures',
  codeRef: 'Yardistry / NDS Heavy-Timber Cedar Pergola',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 75, maxTris: 2000 },
  parameterSchema: {
    perg_w: { type: 'number', min: 2800, max: 4500, unit: 'mm' },
    perg_d: { type: 'number', min: 2800, max: 4000, unit: 'mm' },
    perg_h: { type: 'number', min: 2350, max: 2900, unit: 'mm' },
    rafters: { type: 'integer', min: 6, max: 10, unit: '' },
  },
  validate(p) {
    if (p.perg_w < 2400) return 'perg_w too narrow for pergola';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.perg_w, p.perg_h, p.perg_d];
  },
  buildCommands(p) {
    const postW = 140; // Actual 6×6 cedar posts (5.5" × 5.5")
    const overhang = 280;
    const beamH = 184;
    const rafterH = 140;
    const purlinH = 38;
    const postH = p.perg_h - rafterH - purlinH - 40;
    const px = p.perg_w / 2 - overhang - postW / 2;
    const py = p.perg_d / 2 - overhang - postW / 2;
    const zBeamC = postH - beamH / 2 - 20;
    const zRafterC = postH + rafterH / 2;
    const zPurlinC = p.perg_h - purlinH / 2;

    const cmds = [];
    const cedarMain = [];
    const cedarTrim = [];
    const baseSteel = [];
    let idx = 1;

    // 4 heavy 6×6 cedar corner posts + black steel post base plinths resting on z = 0
    for (const [sx, sy, tag] of [
      [-px, -py, 'FL'],
      [px, -py, 'FR'],
      [-px, py, 'BL'],
      [px, py, 'BR'],
    ]) {
      cmds.push(
        {
          command: 'solid.box',
          params: {
            length: postW + 24,
            width: postW + 24,
            height: 60,
            center: [sx, sy, 30],
            ...(idx === 1 ? {} : { operation: 'new_body' }),
            name: `PergolaBase${tag}`,
          },
        },
        {
          command: 'solid.box',
          params: {
            length: postW,
            width: postW,
            height: postH - 60,
            center: [sx, sy, 60 + (postH - 60) / 2],
            operation: 'new_body',
            name: `PergolaPost${tag}`,
          },
        },
      );
      baseSteel.push(`Body${idx}`);
      cedarMain.push(`Body${idx + 1}`);
      idx += 2;
    }

    // Twin front & back double 2×8 carrier girders spanning full perg_w
    for (const [sy, tag] of [
      [-py, 'Front'],
      [py, 'Rear'],
    ]) {
      for (const offset of [-(postW / 2 + 20), postW / 2 + 20]) {
        cmds.push({
          command: 'solid.box',
          params: {
            length: p.perg_w,
            width: 38,
            height: beamH,
            center: [0, sy + offset, zBeamC],
            operation: 'new_body',
            name: `CarrierBeam${tag}${offset < 0 ? 'Out' : 'In'}`,
          },
        });
        cedarTrim.push(`Body${idx++}`);
      }
    }

    // Transverse 2×6 shade rafters spanning full perg_d across carrier girders
    const spanW = p.perg_w - 220;
    for (let r = 0; r < p.rafters; r += 1) {
      const rx = -spanW / 2 + (spanW * r) / (p.rafters - 1);
      cmds.push({
        command: 'solid.box',
        params: {
          length: 38,
          width: p.perg_d,
          height: rafterH,
          center: [rx, 0, zRafterC],
          operation: 'new_body',
          name: `PergolaRafter${r + 1}`,
        },
      });
      cedarMain.push(`Body${idx++}`);
    }

    // Top 2×2 architectural shade purlin slats running along X across all rafters
    const purlins = 7;
    const spanD = p.perg_d - 220;
    for (let k = 0; k < purlins; k += 1) {
      const ky = -spanD / 2 + (spanD * k) / (purlins - 1);
      cmds.push({
        command: 'solid.box',
        params: {
          length: p.perg_w - 60,
          width: 38,
          height: purlinH,
          center: [0, ky, zPurlinC],
          operation: 'new_body',
          name: `ShadePurlin${k + 1}`,
        },
      });
      cedarTrim.push(`Body${idx++}`);
    }

    cmds.push(
      { command: 'appearance.assign', params: { bodies: baseSteel, ...ALU_BLACK } },
      { command: 'appearance.assign', params: { bodies: cedarMain, ...CEDAR_A } },
      { command: 'appearance.assign', params: { bodies: cedarTrim, ...CEDAR_B } },
    );
    return cmds;
  },
  variants: [
    {
      slug: 'outdoor-cedar-pergola-3658x3048',
      name: '12′ × 10′ Heavy-Timber 6×6 Cedar Shade Pergola',
      params: { perg_w: 3658, perg_d: 3048, perg_h: 2591, rafters: 8 },
    },
  ],
});

export const OUTDOOR_RECIPES = Object.freeze([
  lumberStudWallBayRecipe,
  lumberLvlBeamRecipe,
  outdoorCompositeDeckRecipe,
  outdoorDeckRailingRecipe,
  outdoorPrivacyFenceRecipe,
  outdoorCedarPergolaRecipe,
]);
