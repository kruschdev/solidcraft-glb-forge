/**
 * @module recipes/plumbing
 * @description Parametric B-rep plumbing fittings aligned with `@kruschdev/pascal-plugin-plumbing`:
 * - `plumbing-ansi-flange`: ANSI Class 150 brass pipe flange (2", 3", 4")
 * - `plumbing-long-sweep-90`: 90-degree DWV PVC long-sweep elbow with hub sockets (2", 3")
 */

import { pbrLook } from '../schema.js';

export const plumbingAnsiFlangeRecipe = Object.freeze({
  id: 'plumbing-ansi-flange',
  trade: 'plumbing',
  category: 'DWV & Supply Fittings',
  codeRef: 'ASME B16.5 / IPC 705',
  mode: 'parametric',
  defaultChordMm: 0.5,
  budgets: { maxKb: 65, maxTris: 2500 },
  parameterSchema: {
    flange_od: { type: 'number', min: 80, max: 350, unit: 'mm' },
    hub_od: { type: 'number', min: 40, max: 220, unit: 'mm' },
    pipe_id: { type: 'number', min: 20, max: 180, unit: 'mm' },
    flange_t: { type: 'number', min: 10, max: 35, unit: 'mm' },
    hub_h: { type: 'number', min: 20, max: 80, unit: 'mm' },
    bcd: { type: 'number', min: 60, max: 300, unit: 'mm' },
    bolt_d: { type: 'number', min: 10, max: 28, unit: 'mm' },
    bolt_n: { type: 'integer', min: 3, max: 12, unit: '' },
  },
  validate(p) {
    if (p.hub_od <= p.pipe_id + 6) return 'hub_od must exceed pipe_id by at least 6 mm';
    if (p.flange_od <= p.bcd + p.bolt_d + 6) return 'flange_od must leave margin outside bolt circle';
    if (p.bcd - p.bolt_d <= p.hub_od + 2) return 'bolt holes must clear hub_od';
    if (p.hub_h <= p.flange_t + 4) return 'hub_h must exceed flange_t by at least 4 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.flange_od, p.hub_h, p.flange_od];
  },
  buildCommands() {
    const brass = pbrLook('BrassCast', '#C59B38', { metallic: 0.88, roughness: 0.28 });
    return [
      {
        command: 'solid.cylinder',
        params: {
          diameter: 'flange_od',
          height: 'flange_t',
          base: [0, 0, 0],
          axis: 'Z',
          name: 'FlangePlate',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 'hub_od',
          height: 'hub_h',
          base: [0, 0, 0],
          axis: 'Z',
          operation: 'join',
          name: 'WeldNeckHub',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 'pipe_id',
          height: 'hub_h + 2',
          base: [0, 0, -1],
          axis: 'Z',
          operation: 'cut',
          name: 'CenterBore',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 'bolt_d',
          height: 'flange_t + 2',
          base: ['bcd / 2', 0, -1],
          axis: 'Z',
          operation: 'cut',
          name: 'BoltHole',
        },
      },
      {
        command: 'solid.pattern.circular',
        params: {
          features: ['BoltHole'],
          axis: 'Z',
          count: 'bolt_n',
        },
      },
      {
        command: 'appearance.assign',
        params: {
          bodies: ['Body1'],
          ...brass,
        },
      },
    ];
  },
  variants: [
    {
      slug: 'fitting-brass-flange-2in',
      name: '2" ANSI Class 150 Brass Pipe Flange',
      params: {
        flange_od: 152,
        hub_od: 82,
        pipe_id: 60.3,
        flange_t: 16,
        hub_h: 38,
        bcd: 120.65,
        bolt_d: 19,
        bolt_n: 4,
      },
    },
    {
      slug: 'fitting-brass-flange-3in',
      name: '3" ANSI Class 150 Brass Pipe Flange',
      params: {
        flange_od: 190.5,
        hub_od: 108,
        pipe_id: 88.9,
        flange_t: 20,
        hub_h: 44,
        bcd: 152.4,
        bolt_d: 19,
        bolt_n: 4,
      },
    },
    {
      slug: 'fitting-brass-flange-4in',
      name: '4" ANSI Class 150 Brass Pipe Flange',
      params: {
        flange_od: 228.6,
        hub_od: 135,
        pipe_id: 114.3,
        flange_t: 24,
        hub_h: 50,
        bcd: 190.5,
        bolt_d: 19,
        bolt_n: 8,
      },
    },
  ],
});

export const plumbingLongSweep90Recipe = Object.freeze({
  id: 'plumbing-long-sweep-90',
  trade: 'plumbing',
  category: 'DWV & Supply Fittings',
  codeRef: 'IPC 706.3 (Table 706.3)',
  mode: 'rebuild',
  defaultChordMm: 0.9,
  budgets: { maxKb: 75, maxTris: 3000 },
  parameterSchema: {
    pipe_od: { type: 'number', min: 32, max: 140, unit: 'mm' },
    wall: { type: 'number', min: 2.5, max: 12, unit: 'mm' },
    bend_r: { type: 'number', min: 40, max: 200, unit: 'mm' },
    hub_len: { type: 'number', min: 16, max: 50, unit: 'mm' },
    hub_extra: { type: 'number', min: 6, max: 20, unit: 'mm' },
  },
  validate(p) {
    if (p.bend_r <= p.pipe_od * 0.65) return 'bend_r must exceed 0.65 * pipe_od for a non-self-intersecting sweep';
    if (p.wall >= p.pipe_od * 0.25) return 'wall must be less than 25% of pipe_od';
    return null;
  },
  expectedDimensionsMm(p) {
    const hubOd = p.pipe_od + p.hub_extra;
    const widthX = p.bend_r + p.hub_len + hubOd / 2;
    const heightY = p.hub_len + p.bend_r + hubOd / 2;
    return [widthX, heightY, hubOd];
  },
  buildCommands(p) {
    const hubOd = p.pipe_od + p.hub_extra;
    const boreId = p.pipe_od - 2 * p.wall;
    // Center X so leftmost (-hubOd/2 from xIn) and rightmost (+bend_r + hub_len from xIn) average 0.
    const xIn = -(p.bend_r + p.hub_len - hubOd / 2) / 2;
    const zArcCenter = p.hub_len;
    const xArcCenter = xIn + p.bend_r;
    const zOut = p.hub_len + p.bend_r;
    const xOutEnd = xArcCenter + p.hub_len;
    const pvc = pbrLook('Schedule40PVC', '#E8E6DF', { metallic: 0.0, roughness: 0.42 });

    return [
      {
        command: 'sketch.create',
        params: {
          plane: { origin: [0, 0, 0], x_dir: [1, 0, 0], y_dir: [0, 0, 1] },
          name: 'ElbowPath',
        },
      },
      {
        command: 'sketch.line',
        params: {
          points: [
            [xIn, 0],
            [xIn, zArcCenter],
          ],
          ids: ['l1'],
        },
      },
      {
        command: 'sketch.arc.center_point',
        params: {
          center: [xArcCenter, zArcCenter],
          start: [xIn, zArcCenter],
          sweep: -90,
          id: 'a1',
        },
      },
      {
        command: 'sketch.line',
        params: {
          points: [
            [xArcCenter, zOut],
            [xOutEnd, zOut],
          ],
          ids: ['l2'],
        },
      },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.pipe',
        params: {
          path_sketch: 'ElbowPath',
          path: ['l1', 'a1', 'l2'],
          diameter: p.pipe_od,
          wall: p.wall,
          name: 'SweepBody',
        },
      },
      // Bottom hub socket collar (annular profile extruded +Z — zero coincident cylinder booleans)
      {
        command: 'sketch.create',
        params: {
          plane: { origin: [xIn, 0, 0], x_dir: [1, 0, 0], y_dir: [0, 1, 0] },
          name: 'BottomHubSketch',
        },
      },
      {
        command: 'sketch.circle.center',
        params: { center: [0, 0], radius: hubOd / 2 },
      },
      {
        command: 'sketch.circle.center',
        params: { center: [0, 0], radius: boreId / 2 },
      },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: {
          sketch: 'BottomHubSketch',
          distance: p.hub_len,
          operation: 'new_body',
          name: 'BottomHub',
        },
      },
      // Side hub socket collar (annular profile extruded +X)
      {
        command: 'sketch.create',
        params: {
          plane: { origin: [xArcCenter, 0, zOut], x_dir: [0, 1, 0], y_dir: [0, 0, 1] },
          name: 'SideHubSketch',
        },
      },
      {
        command: 'sketch.circle.center',
        params: { center: [0, 0], radius: hubOd / 2 },
      },
      {
        command: 'sketch.circle.center',
        params: { center: [0, 0], radius: boreId / 2 },
      },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: {
          sketch: 'SideHubSketch',
          distance: p.hub_len,
          operation: 'new_body',
          name: 'SideHub',
        },
      },
      {
        command: 'appearance.assign',
        params: {
          bodies: ['Body1', 'Body2', 'Body3'],
          ...pvc,
        },
      },
    ];
  },
  variants: [
    {
      slug: 'fitting-pvc-sweep-90-2in',
      name: '2" PVC DWV Long-Sweep 90° Elbow',
      params: { pipe_od: 60.3, wall: 4.5, bend_r: 82, hub_len: 22, hub_extra: 10 },
    },
    {
      slug: 'fitting-pvc-sweep-90-3in',
      name: '3" PVC DWV Long-Sweep 90° Elbow',
      params: { pipe_od: 88.9, wall: 5.5, bend_r: 114, hub_len: 28, hub_extra: 12 },
    },
  ],
});

export const plumbingPexManifoldRecipe = Object.freeze({
  id: 'plumbing-pex-manifold',
  trade: 'plumbing',
  category: 'Manifolds & Headers',
  codeRef: 'IPC 604 / ASTM F1807',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 75, maxTris: 2800 },
  parameterSchema: {
    ports: { type: 'integer', min: 4, max: 8, unit: '' },
    port_pitch: { type: 'number', min: 32, max: 52, unit: 'mm' },
    trunk_d: { type: 'number', min: 26, max: 42, unit: 'mm' },
    branch_d: { type: 'number', min: 14, max: 22, unit: 'mm' },
  },
  validate(p) {
    if (p.port_pitch <= p.branch_d + 10) return 'port_pitch must clear branch valve spacing';
    return null;
  },
  expectedDimensionsMm(p) {
    const trunkLen = (p.ports - 1) * p.port_pitch + 70;
    const bossR = (p.trunk_d + 10) / 2;
    const heightY = 46 + p.trunk_d / 2 + bossR;
    // Total Y span from front handle tip (-(trunk_d/2 + 24)) to back boss (+bossR)
    const depthZ = p.trunk_d / 2 + 24 + bossR;
    return [trunkLen, heightY, depthZ];
  },
  buildCommands(p) {
    const trunkLen = (p.ports - 1) * p.port_pitch + 70;
    const zTrunk = 46 + p.trunk_d / 2;
    const bossR = (p.trunk_d + 10) / 2;
    // Shift Y so back of inlet boss (+bossR + y0) and front of handles (-(trunk_d/2 + 24) + y0) center cleanly at Y = 0
    const y0 = (p.trunk_d / 2 + 24 - bossR) / 2;
    const brass = pbrLook('ForgedBrass', '#CFA33E', { metallic: 0.90, roughness: 0.25 });
    const hotRed = pbrLook('HotValveRed', '#C93B3B', { metallic: 0.05, roughness: 0.42 });
    const coldBlue = pbrLook('ColdValveBlue', '#2E6FD9', { metallic: 0.05, roughness: 0.42 });

    const cmds = [
      // Main brass distribution trunk cylinder running along X
      {
        command: 'solid.cylinder',
        params: {
          diameter: p.trunk_d,
          height: trunkLen,
          base: [-trunkLen / 2, y0, zTrunk],
          axis: 'X',
          name: 'ManifoldTrunk',
        },
      },
      // Left 1" inlet collar boss
      {
        command: 'solid.cylinder',
        params: {
          diameter: p.trunk_d + 10,
          height: 16,
          base: [-trunkLen / 2, y0, zTrunk],
          axis: 'X',
          operation: 'join',
          name: 'InletUnionBoss',
        },
      },
      // Right end cap hex/collar boss
      {
        command: 'solid.cylinder',
        params: {
          diameter: p.trunk_d + 6,
          height: 12,
          base: [trunkLen / 2 - 12, y0, zTrunk],
          axis: 'X',
          operation: 'join',
          name: 'EndCapBoss',
        },
      },
    ];

    const startX = -((p.ports - 1) * p.port_pitch) / 2;
    const redHandles = [];
    const blueHandles = [];
    let bodyIdx = 2;

    for (let i = 0; i < p.ports; i += 1) {
      const px = startX + i * p.port_pitch;
      // Vertical branch outlet port dropping from trunk down to z = 0
      cmds.push({
        command: 'solid.cylinder',
        params: {
          diameter: p.branch_d,
          height: zTrunk,
          base: [px, y0, 0],
          axis: 'Z',
          operation: 'join',
          name: `BranchPort${i + 1}`,
        },
      });
      // Quarter-turn valve T-handle protruding toward front (-Y -> +Z in Three.js)
      cmds.push({
        command: 'solid.box',
        params: {
          length: 14,
          width: 24,
          height: 8,
          center: [px, y0 - (p.trunk_d / 2 + 12), 26],
          operation: 'new_body',
          name: `ValveHandle${i + 1}`,
        },
      });
      if (i < Math.ceil(p.ports / 2)) {
        redHandles.push(`Body${bodyIdx}`);
      } else {
        blueHandles.push(`Body${bodyIdx}`);
      }
      bodyIdx += 1;
    }

    cmds.push({ command: 'appearance.assign', params: { bodies: ['Body1'], ...brass } });
    if (redHandles.length > 0) {
      cmds.push({ command: 'appearance.assign', params: { bodies: redHandles, ...hotRed } });
    }
    if (blueHandles.length > 0) {
      cmds.push({ command: 'appearance.assign', params: { bodies: blueHandles, ...coldBlue } });
    }
    return cmds;
  },
  variants: [
    {
      slug: 'manifold-pex-6port-brass',
      name: '6-Port Brass PEX Distribution Manifold Header',
      params: { ports: 6, port_pitch: 38, trunk_d: 32, branch_d: 16 },
    },
  ],
});

export const plumbingSanitaryTeeRecipe = Object.freeze({
  id: 'plumbing-sanitary-tee',
  trade: 'plumbing',
  category: 'DWV & Supply Fittings',
  codeRef: 'IPC 706.3 (Sanitary Tee)',
  mode: 'rebuild',
  defaultChordMm: 0.8,
  budgets: { maxKb: 75, maxTris: 2600 },
  parameterSchema: {
    pipe_od: { type: 'number', min: 48, max: 115, unit: 'mm' },
    wall: { type: 'number', min: 3.5, max: 9, unit: 'mm' },
    trunk_h: { type: 'number', min: 120, max: 260, unit: 'mm' },
    branch_len: { type: 'number', min: 65, max: 140, unit: 'mm' },
    hub_len: { type: 'number', min: 20, max: 38, unit: 'mm' },
  },
  validate(p) {
    if (p.trunk_h < p.pipe_od * 1.8) return 'trunk_h too short for side branch clearance';
    return null;
  },
  expectedDimensionsMm(p) {
    const hubOd = p.pipe_od + 10;
    return [hubOd / 2 + p.branch_len, p.trunk_h, hubOd];
  },
  buildCommands(p) {
    const hubOd = p.pipe_od + 10;
    const boreId = p.pipe_od - 2 * p.wall;
    // Center X so left (-hubOd/2 from xTrunk) and right (+branch_len from xTrunk) average 0
    const xTrunk = -(p.branch_len - hubOd / 2) / 2;
    const zBranch = p.trunk_h / 2;
    const pvc = pbrLook('Schedule40PVC', '#E8E6DF', { metallic: 0.0, roughness: 0.42 });

    return [
      // Vertical hollow trunk (annular extrude +Z)
      {
        command: 'sketch.create',
        params: { plane: { origin: [xTrunk, 0, 0], x_dir: [1, 0, 0], y_dir: [0, 1, 0] }, name: 'TrunkSk' },
      },
      { command: 'sketch.circle.center', params: { center: [0, 0], radius: p.pipe_od / 2 } },
      { command: 'sketch.circle.center', params: { center: [0, 0], radius: boreId / 2 } },
      { command: 'sketch.finish', params: {} },
      { command: 'solid.extrude', params: { sketch: 'TrunkSk', distance: p.trunk_h, name: 'TrunkPipe' } },
      // Bottom hub socket
      {
        command: 'sketch.create',
        params: { plane: { origin: [xTrunk, 0, 0], x_dir: [1, 0, 0], y_dir: [0, 1, 0] }, name: 'BotHubSk' },
      },
      { command: 'sketch.circle.center', params: { center: [0, 0], radius: hubOd / 2 } },
      { command: 'sketch.circle.center', params: { center: [0, 0], radius: boreId / 2 } },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: { sketch: 'BotHubSk', distance: p.hub_len, operation: 'new_body', name: 'BottomHub' },
      },
      // Top hub socket
      {
        command: 'sketch.create',
        params: {
          plane: { origin: [xTrunk, 0, p.trunk_h - p.hub_len], x_dir: [1, 0, 0], y_dir: [0, 1, 0] },
          name: 'TopHubSk',
        },
      },
      { command: 'sketch.circle.center', params: { center: [0, 0], radius: hubOd / 2 } },
      { command: 'sketch.circle.center', params: { center: [0, 0], radius: boreId / 2 } },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: { sketch: 'TopHubSk', distance: p.hub_len, operation: 'new_body', name: 'TopHub' },
      },
      // Side branch hollow pipe (+X)
      {
        command: 'sketch.create',
        params: { plane: { origin: [xTrunk, 0, zBranch], x_dir: [0, 1, 0], y_dir: [0, 0, 1] }, name: 'SideSk' },
      },
      { command: 'sketch.circle.center', params: { center: [0, 0], radius: p.pipe_od / 2 } },
      { command: 'sketch.circle.center', params: { center: [0, 0], radius: boreId / 2 } },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: { sketch: 'SideSk', distance: p.branch_len, operation: 'new_body', name: 'SideBranch' },
      },
      // Side branch hub socket
      {
        command: 'sketch.create',
        params: {
          plane: { origin: [xTrunk + p.branch_len - p.hub_len, 0, zBranch], x_dir: [0, 1, 0], y_dir: [0, 0, 1] },
          name: 'SideHubSk',
        },
      },
      { command: 'sketch.circle.center', params: { center: [0, 0], radius: hubOd / 2 } },
      { command: 'sketch.circle.center', params: { center: [0, 0], radius: boreId / 2 } },
      { command: 'sketch.finish', params: {} },
      {
        command: 'solid.extrude',
        params: { sketch: 'SideHubSk', distance: p.hub_len, operation: 'new_body', name: 'SideHub' },
      },
      {
        command: 'appearance.assign',
        params: { bodies: ['Body1', 'Body2', 'Body3', 'Body4', 'Body5'], ...pvc },
      },
    ];
  },
  variants: [
    {
      slug: 'fitting-pvc-sanitary-tee-2in',
      name: '2" PVC DWV Sanitary Tee Fitting',
      params: { pipe_od: 60.3, wall: 4.5, trunk_h: 165, branch_len: 95, hub_len: 24 },
    },
  ],
});

export const plumbingBallValveRecipe = Object.freeze({
  id: 'plumbing-ball-valve',
  trade: 'plumbing',
  category: 'Valves & Controls',
  codeRef: 'IPC 606 / MSS SP-110 (Full-Port)',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 65, maxTris: 2200 },
  parameterSchema: {
    body_len: { type: 'number', min: 65, max: 140, unit: 'mm' },
    port_od: { type: 'number', min: 26, max: 60, unit: 'mm' },
    ball_od: { type: 'number', min: 38, max: 85, unit: 'mm' },
    handle_len: { type: 'number', min: 80, max: 170, unit: 'mm' },
  },
  validate(p) {
    if (p.ball_od <= p.port_od + 6) return 'ball_od must exceed port_od';
    return null;
  },
  expectedDimensionsMm(p) {
    const zCenter = p.ball_od / 2;
    const stemH = p.ball_od / 2 + 22;
    const maxRight = Math.max(p.body_len / 2, p.handle_len - 16);
    const totalX = p.body_len / 2 + maxRight;
    return [totalX, zCenter + stemH + 10, p.ball_od];
  },
  buildCommands(p) {
    const zC = p.ball_od / 2;
    const stemTop = zC + p.ball_od / 2 + 22;
    const maxRight = Math.max(p.body_len / 2, p.handle_len - 16);
    // Center X so leftmost (-body_len/2 + x0) and rightmost (+maxRight + x0) average 0
    const x0 = (p.body_len / 2 - maxRight) / 2;
    const boreD = Math.max(14, p.port_od - 10);

    const brass = pbrLook('ValveBrass', '#D2A73E', { metallic: 0.90, roughness: 0.24 });
    const chromeStem = pbrLook('ChromeStem', '#CFD7DF', { metallic: 0.92, roughness: 0.20 });
    const yellowGrip = pbrLook('VinylLeverYellow', '#EAB308', { metallic: 0.0, roughness: 0.38 });

    return [
      // End-to-end threaded/sweat union body along X
      {
        command: 'solid.cylinder',
        params: {
          diameter: p.port_od,
          height: p.body_len,
          base: [x0 - p.body_len / 2, 0, zC],
          axis: 'X',
          name: 'ValveEnds',
        },
      },
      // Enlarged central ball chamber
      {
        command: 'solid.cylinder',
        params: {
          diameter: p.ball_od,
          height: p.body_len * 0.44,
          base: [x0 - p.body_len * 0.22, 0, zC],
          axis: 'X',
          operation: 'join',
          name: 'BallChamber',
        },
      },
      // Top packing gland boss
      {
        command: 'solid.cylinder',
        params: {
          diameter: 20,
          height: p.ball_od / 2 + 12,
          base: [x0, 0, zC],
          axis: 'Z',
          operation: 'join',
          name: 'PackingGland',
        },
      },
      // Through-port bore
      {
        command: 'solid.cylinder',
        params: {
          diameter: boreD,
          height: p.body_len + 4,
          base: [x0 - p.body_len / 2 - 2, 0, zC],
          axis: 'X',
          operation: 'cut',
          name: 'FullPortBore',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...brass } },
      // Chrome valve stem + lock nut
      {
        command: 'solid.cylinder',
        params: {
          diameter: 12,
          height: 16,
          base: [x0, 0, zC + p.ball_od / 2 + 10],
          axis: 'Z',
          operation: 'new_body',
          name: 'ValveStem',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2'], ...chromeStem } },
      // Vinyl-coated quarter-turn lever handle
      {
        command: 'solid.box',
        params: {
          length: p.handle_len,
          width: 14,
          height: 10,
          center: [x0 - 16 + p.handle_len / 2, 0, stemTop + 5],
          operation: 'new_body',
          name: 'QuarterTurnHandle',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body3'], ...yellowGrip } },
    ];
  },
  variants: [
    {
      slug: 'valve-brass-full-port-ball-1in',
      name: '1" Forged Brass Full-Port Ball Valve',
      params: { body_len: 86, port_od: 36, ball_od: 52, handle_len: 115 },
    },
  ],
});

export const plumbingClevisHangerRecipe = Object.freeze({
  id: 'plumbing-clevis-hanger',
  trade: 'plumbing',
  category: 'Pipe Hangers & Supports',
  codeRef: 'MSS SP-58 Type 1 / IPC 308',
  mode: 'rebuild',
  defaultChordMm: 0.6,
  budgets: { maxKb: 60, maxTris: 2000 },
  parameterSchema: {
    pipe_od: { type: 'number', min: 45, max: 140, unit: 'mm' },
    strap_w: { type: 'number', min: 18, max: 36, unit: 'mm' },
    strap_t: { type: 'number', min: 3, max: 6, unit: 'mm' },
    rod_h: { type: 'number', min: 35, max: 80, unit: 'mm' },
  },
  validate(p) {
    if (p.pipe_od < 40) return 'pipe_od must be at least 40 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    const outerD = p.pipe_od + 2 * p.strap_t;
    const totalH = outerD + 38 + p.rod_h;
    return [outerD, totalH, p.strap_w];
  },
  buildCommands(p) {
    const rIn = p.pipe_od / 2;
    const rOut = rIn + p.strap_t;
    const zPipeC = rOut;
    const zBolt = zPipeC + rOut + 14;
    const zYokeTop = zBolt + 24;
    const galv = pbrLook('GalvClevisSteel', '#AEB8C2', { metallic: 0.86, roughness: 0.30 });
    const boltZinc = pbrLook('ZincCrossBolt', '#7D8792', { metallic: 0.88, roughness: 0.34 });

    return [
      // Lower U-cradle semicircular ring (annular extrude along Y)
      {
        command: 'sketch.create',
        params: { plane: { origin: [0, p.strap_w / 2, 0], x_dir: [1, 0, 0], y_dir: [0, 0, 1] }, name: 'CradleRing' },
      },
      { command: 'sketch.circle.center', params: { center: [0, zPipeC], radius: rOut } },
      { command: 'sketch.circle.center', params: { center: [0, zPipeC], radius: rIn } },
      { command: 'sketch.finish', params: {} },
      { command: 'solid.extrude', params: { sketch: 'CradleRing', distance: p.strap_w, name: 'PipeCradleRing' } },
      // Vertical side ears rising to cross-bolt elevation
      {
        command: 'solid.box',
        params: {
          length: p.strap_t,
          width: p.strap_w,
          height: zBolt + 10 - zPipeC,
          center: [-(rIn + p.strap_t / 2), 0, (zPipeC + zBolt + 10) / 2],
          operation: 'join',
          name: 'LeftEar',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.strap_t,
          width: p.strap_w,
          height: zBolt + 10 - zPipeC,
          center: [rIn + p.strap_t / 2, 0, (zPipeC + zBolt + 10) / 2],
          operation: 'join',
          name: 'RightEar',
        },
      },
      // Upper yoke bridge bar at top of clevis
      {
        command: 'solid.box',
        params: {
          length: p.pipe_od + 2 * p.strap_t,
          width: p.strap_w,
          height: p.strap_t + 3,
          center: [0, 0, zYokeTop],
          operation: 'join',
          name: 'TopYoke',
        },
      },
      // Left & right upper yoke legs from cross-bolt to top bridge
      {
        command: 'solid.box',
        params: {
          length: p.strap_t,
          width: p.strap_w,
          height: zYokeTop - zBolt,
          center: [-(rIn - p.strap_t / 2), 0, (zBolt + zYokeTop) / 2],
          operation: 'join',
          name: 'UpperLegL',
        },
      },
      {
        command: 'solid.box',
        params: {
          length: p.strap_t,
          width: p.strap_w,
          height: zYokeTop - zBolt,
          center: [rIn - p.strap_t / 2, 0, (zBolt + zYokeTop) / 2],
          operation: 'join',
          name: 'UpperLegR',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body1'], ...galv } },
      // Horizontal cross-bolt spanning ears
      {
        command: 'solid.cylinder',
        params: {
          diameter: 10,
          height: p.pipe_od + 2 * p.strap_t,
          base: [-rOut, 0, zBolt],
          axis: 'X',
          operation: 'new_body',
          name: 'CrossBolt',
        },
      },
      // Top threaded hanger rod + leveling nut
      {
        command: 'solid.cylinder',
        params: {
          diameter: 12,
          height: p.rod_h,
          base: [0, 0, zYokeTop],
          axis: 'Z',
          operation: 'new_body',
          name: 'ThreadedRod',
        },
      },
      {
        command: 'solid.cylinder',
        params: {
          diameter: 22,
          height: 10,
          base: [0, 0, zYokeTop + 3],
          axis: 'Z',
          operation: 'join',
          targets: ['Body3'],
          name: 'LevelingNut',
        },
      },
      { command: 'appearance.assign', params: { bodies: ['Body2', 'Body3'], ...boltZinc } },
    ];
  },
  variants: [
    {
      slug: 'fitting-pipe-clevis-hanger-3in',
      name: '3" Galvanized Steel Adjustable Pipe Clevis Hanger',
      params: { pipe_od: 88.9, strap_w: 26, strap_t: 4, rod_h: 55 },
    },
  ],
});

export const PLUMBING_RECIPES = Object.freeze([
  plumbingAnsiFlangeRecipe,
  plumbingLongSweep90Recipe,
  plumbingPexManifoldRecipe,
  plumbingSanitaryTeeRecipe,
  plumbingBallValveRecipe,
  plumbingClevisHangerRecipe,
]);
