/**
 * @module recipes/passive-house
 * @description 17 Parametric B-rep CAD families forged specifically for Certified Passive House
 * residential & ADU architecture (grounded on Paravant Architects Sheets A1.11, A2.00–A2.93,
 * A8.10–A8.32, and A9.10–A9.61):
 *   Fenestration (2):
 *   1. `window-passive-tilt-turn`       — Quadrat Wood/Alum Triple-Glazed Tilt & Turn / Multi-Lite Ribbon Window w/ Hoppe "Amsterdam" Hardware
 *   2. `door-passive-entry-flush`       — Quadrat / Western Integrated 300-Series Flush Passive Entry & Acoustic Interior Door w/ Emtek "Stuttgart" Lever
 *   Plumbing & Bath Fixtures (3):
 *   3. `fixture-wall-hung-toilet`       — Kohler Veil K-6299 Wall-Hung Carrier Dual-Flush Toilet w/ Actuator Plate
 *   4. `fixture-floating-vanity-verticyl` — Floating White-Oak Vanity w/ Quartz Top & Kohler Verticyl K-2882 Rectangular Basin(s)
 *   5. `plumbing-hpwh-split-tank`       — Sanden SANCO2 SAN-83SSAQA 83-Gal Stainless Storage Tank w/ Seismic Straps
 *   HVAC & Kitchen Exhaust (5):
 *   6. `hvac-hrv-ventilator`            — Zehnder ComfoAir Q350 TR Heat Recovery Ventilator w/ 4x DN160 Top Collars & Diamond Bezel
 *   7. `hvac-ceiling-cassette`          — Mitsubishi MLZ-KY06NA EZ FIT Ceiling Cassette & PEAD Concealed Ducted Air Handler
 *   8. `hvac-ducted-dehumidifier`       — Aprilaire E080 80-Pint Whole-House Ducted Dehumidifier w/ Dual 10" Collars
 *   9. `hvac-hrv-luna-diffuser`         — Zehnder ComfoValve Luna S125 / E125 Round Coanda Ceiling/Wall Air Valve
 *  10. `hvac-range-hood-canopy`         — Broan BBN2303SS 350 CFM Stainless Range Hood w/ Baffle Filters & Motorized Damper Collar
 *   Solar PV & LID Rainwater (2):
 *  11. `electrical-solar-pv-module`     — REC Alpha Pure-R 400W Monocrystalline Black Solar PV Panel w/ S-5! Standing-Seam Clamps
 *  12. `outdoor-slimline-raintank`      — Bushman TX265 265-Gal Slimline Ribbed Rainwater Harvest Tank
 *   Appliances, Interior Furniture & Displays (5):
 *  13. `appliance-dishwasher-24in`      — Bosch 800 Series 24" Built-In Stainless Pocket-Handle Dishwasher
 *  14. `furniture-upholstered-sofa`     — Mid-Century White-Oak & Bouclé Sofa / Sectional / Accent Lounge Chair
 *  15. `furniture-platform-bed`         — Architectural European White-Oak Platform Bed w/ Upholstered Headboard & Linens
 *  16. `furniture-wood-table-casegood`  — Custom White-Oak Dining/Coffee/Console Table & Multi-Drawer Casegood Dresser/Nightstand
 *  17. `electronics-oled-display`       — Wall-Mounted 65" 4K Gallery OLED Display & Dolby Atmos Soundbar
 *
 * Coordinate convention: SolidCraft +Z = Three.js +Y (up, strictly grounded at z = 0);
 * SolidCraft X = Three.js X (width); SolidCraft -Y = Three.js +Z (front face); strictly symmetric in X and Y.
 */

import { pbrLook } from '../schema.js';

const LOOKS = Object.freeze({
  charcoalAlum: pbrLook('PassiveCharcoalAlum', '#2F3134', { metallic: 0.58, roughness: 0.34 }),
  trespaYellow: pbrLook('TrespaYellowClad', '#E8C52A', { metallic: 0.08, roughness: 0.32 }),
  pineInterior: pbrLook('EuropeanPineStain', '#C8A278', { metallic: 0.0, roughness: 0.46 }),
  entryWalnut: pbrLook('PassiveEntryWood', '#8A6443', { metallic: 0.0, roughness: 0.44 }),
  flushDoorWhite: pbrLook('GalleryWhiteDoor', '#EAE8E3', { metallic: 0.0, roughness: 0.38 }),
  swissSpacer: pbrLook('SwissSpacerBlack', '#181A1D', { metallic: 0.25, roughness: 0.45 }),
  tripleGlassClr: pbrLook('TripleLowEGlass', '#89B7D6', { metallic: 0.18, roughness: 0.06 }),
  tripleGlassFrost: pbrLook('TripleFrosted3M', '#D6E3EE', { metallic: 0.06, roughness: 0.42 }),
  hoppeSilver: pbrLook('HoppeSatinSilver', '#CFD6DD', { metallic: 0.92, roughness: 0.22 }),
  polishedChrome: pbrLook('KohlerPolishedChrome', '#DCE2E8', { metallic: 0.95, roughness: 0.14 }),
  vitreousChina: pbrLook('KohlerVitreousWhite', '#F6F7F8', { metallic: 0.04, roughness: 0.12 }),
  carrierSteel: pbrLook('PowderBlueCarrier', '#2B4C7E', { metallic: 0.45, roughness: 0.42 }),
  whiteOak: pbrLook('RiftWhiteOak', '#C4A47C', { metallic: 0.0, roughness: 0.48 }),
  quartzWhite: pbrLook('EngineeredQuartzWhite', '#EFECE6', { metallic: 0.04, roughness: 0.16 }),
  stainless304: pbrLook('BrushedStainless', '#C5CCD3', { metallic: 0.88, roughness: 0.26 }),
  zehnderWhite: pbrLook('ZehnderRal9003', '#F3F4F6', { metallic: 0.12, roughness: 0.30 }),
  zehnderAnthracite: pbrLook('ZehnderDiamondDark', '#23272E', { metallic: 0.35, roughness: 0.36 }),
  zehnderRedAccent: pbrLook('ZehnderBadgeRed', '#D92D20', { metallic: 0.10, roughness: 0.35 }),
  galvanizedSteel: pbrLook('GalvanizedPlenum', '#A9B2BC', { metallic: 0.78, roughness: 0.36 }),
  aprilaireSlate: pbrLook('AprilaireCabinet', '#4B6584', { metallic: 0.42, roughness: 0.38 }),
  brassFitting: pbrLook('ForgedBrassPort', '#CCA043', { metallic: 0.88, roughness: 0.26 }),
  bushmanSlate: pbrLook('BushmanTankSlate', '#4A5568', { metallic: 0.06, roughness: 0.56 }),
  pvFrameBlack: pbrLook('AnodizedPvBlack', '#1C2026', { metallic: 0.72, roughness: 0.32 }),
  pvMonoCell: pbrLook('RecAlphaMonoSilicon', '#11192B', { metallic: 0.35, roughness: 0.14 }),
  boucleLinen: pbrLook('WarmBoucleUpholstery', '#DFD9CE', { metallic: 0.0, roughness: 0.76 }),
  charcoalFabric: pbrLook('CharcoalAccentWeave', '#4B525C', { metallic: 0.0, roughness: 0.72 }),
  duvetCream: pbrLook('OrganicCottonDuvet', '#F1EEE8', { metallic: 0.0, roughness: 0.68 }),
  oledObsidian: pbrLook('OledPanelObsidian', '#0F1319', { metallic: 0.28, roughness: 0.08 }),
});

function createBodyBuilder() {
  const cmds = [];
  const groups = new Map();
  let nextBody = 1;

  function addBox(lookKey, { length, width, height, center, name }) {
    if (length <= 0 || width <= 0 || height <= 0) return;
    const op = nextBody === 1 ? undefined : 'new_body';
    cmds.push({
      command: 'solid.box',
      params: {
        length: Number(length.toFixed(2)),
        width: Number(width.toFixed(2)),
        height: Number(height.toFixed(2)),
        center: center.map((v) => Number(v.toFixed(2))),
        ...(op ? { operation: op } : {}),
        name,
      },
    });
    const bodyId = `Body${nextBody++}`;
    if (!groups.has(lookKey)) groups.set(lookKey, []);
    groups.get(lookKey).push(bodyId);
  }

  function addCylinder(lookKey, { diameter, height, base, axis = 'Z', name }) {
    if (diameter <= 0 || height <= 0) return;
    const op = nextBody === 1 ? undefined : 'new_body';
    cmds.push({
      command: 'solid.cylinder',
      params: {
        diameter: Number(diameter.toFixed(2)),
        height: Number(height.toFixed(2)),
        base: base.map((v) => Number(v.toFixed(2))),
        axis,
        ...(op ? { operation: op } : {}),
        name,
      },
    });
    const bodyId = `Body${nextBody++}`;
    if (!groups.has(lookKey)) groups.set(lookKey, []);
    groups.get(lookKey).push(bodyId);
  }

  function finish() {
    for (const [lookKey, bodies] of groups.entries()) {
      if (bodies.length === 0) continue;
      const look = LOOKS[lookKey];
      if (!look) throw new Error(`Unknown PBR look key "${lookKey}"`);
      cmds.push({
        command: 'appearance.assign',
        params: { bodies, ...look },
      });
    }
    return cmds;
  }

  return { addBox, addCylinder, finish };
}

// 1. Passive House Triple-Glazed Tilt & Turn / Multi-Lite Ribbon Window (Sheets A9.10 & A9.20)
export const windowPassiveTiltTurnRecipe = Object.freeze({
  id: 'window-passive-tilt-turn',
  trade: 'fenestration',
  category: 'Passive House Windows',
  codeRef: 'PHI Passive House / Sheet A9.10–A9.20 (Quadrat Wood/Alum Triple-Glazed U=0.20)',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 85, maxTris: 2600 },
  parameterSchema: {
    win_w: { type: 'number', min: 600, max: 7200, unit: 'mm' },
    win_h: { type: 'number', min: 600, max: 2800, unit: 'mm' },
    frame_d: { type: 'number', min: 140, max: 300, unit: 'mm' },
    bays: { type: 'integer', min: 1, max: 4, unit: '' },
    active_bay: { type: 'integer', min: 0, max: 4, unit: '' },
    frosted: { type: 'integer', min: 0, max: 1, unit: '' },
    frame_tint: { type: 'integer', min: 0, max: 1, unit: '' },
  },
  validate(p) {
    if (!Number.isInteger(p.bays) || p.bays < 1 || p.bays > 4) return 'bays must be an integer 1..4';
    if (!Number.isInteger(p.active_bay) || p.active_bay < 0 || p.active_bay > p.bays) {
      return 'active_bay must be 0..bays';
    }
    if (!Number.isInteger(p.frosted) || !Number.isInteger(p.frame_tint)) return 'flags must be integers';
    if (p.win_w / p.bays < 380) return 'individual window bay width must be at least 380 mm';
    if (p.win_h < 600) return 'win_h must be at least 600 mm';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.win_w, p.win_h, p.frame_d];
  },
  buildCommands(p) {
    const b = createBodyBuilder();
    const outerKey = p.frame_tint === 1 ? 'trespaYellow' : 'charcoalAlum';
    const glassKey = p.frosted === 1 ? 'tripleGlassFrost' : 'tripleGlassClr';
    const frameT = 58;
    const mullionW = 54;
    const hwClear = p.active_bay > 0 ? 18 : 0;
    const coreD = p.frame_d - 2 * hwClear;
    const innerH = p.win_h - 2 * frameT;

    // Full-depth sill sub-frame resting cleanly at z = 0 spanning [-frame_d/2, +frame_d/2]
    b.addBox(outerKey, {
      length: p.win_w,
      width: p.frame_d,
      height: frameT,
      center: [0, 0, frameT / 2],
      name: 'QuadratAlumSill',
    });
    b.addBox(outerKey, {
      length: p.win_w,
      width: coreD,
      height: frameT,
      center: [0, 0, p.win_h - frameT / 2],
      name: 'QuadratAlumHead',
    });
    b.addBox(outerKey, {
      length: frameT,
      width: coreD,
      height: innerH,
      center: [-(p.win_w / 2 - frameT / 2), 0, p.win_h / 2],
      name: 'QuadratLeftJamb',
    });
    b.addBox(outerKey, {
      length: frameT,
      width: coreD,
      height: innerH,
      center: [p.win_w / 2 - frameT / 2, 0, p.win_h / 2],
      name: 'QuadratRightJamb',
    });

    // Interior warm pine thermal core reveal strip
    const clearTotalW = p.win_w - 2 * frameT - (p.bays - 1) * mullionW;
    const bayW = clearTotalW / p.bays;
    const pineD = Math.max(48, coreD * 0.52);
    b.addBox('pineInterior', {
      length: p.win_w - 24,
      width: pineD,
      height: 16,
      center: [0, 0, frameT + 8],
      name: 'PineThermalRevealSill',
    });

    for (let i = 0; i < p.bays; i += 1) {
      const bayLeft = -p.win_w / 2 + frameT + i * (bayW + mullionW);
      const bayCx = bayLeft + bayW / 2;

      if (i > 0) {
        const mulCx = bayLeft - mullionW / 2;
        b.addBox(outerKey, {
          length: mullionW,
          width: coreD - 6,
          height: innerH,
          center: [mulCx, 0, p.win_h / 2],
          name: `Mullion_${i}`,
        });
      }

      const isOperable = p.active_bay === i + 1;
      let glassW = bayW - 20;
      let glassH = innerH - 28;
      let glassCz = frameT + 16 + glassH / 2;

      if (isOperable) {
        const sashT = 44;
        const sashD = Math.max(64, coreD - 22);
        const sashBot = frameT + 16;
        const sashH = innerH - 16;
        b.addBox(outerKey, {
          length: bayW - 6,
          width: sashD,
          height: sashT,
          center: [bayCx, 0, sashBot + sashT / 2],
          name: `TiltTurnSashBottom_${i + 1}`,
        });
        b.addBox(outerKey, {
          length: bayW - 6,
          width: sashD,
          height: sashT,
          center: [bayCx, 0, sashBot + sashH - sashT / 2],
          name: `TiltTurnSashTop_${i + 1}`,
        });
        b.addBox(outerKey, {
          length: sashT,
          width: sashD,
          height: sashH - 2 * sashT,
          center: [bayCx - bayW / 2 + 3 + sashT / 2, 0, sashBot + sashH / 2],
          name: `TiltTurnSashLeft_${i + 1}`,
        });
        b.addBox(outerKey, {
          length: sashT,
          width: sashD,
          height: sashH - 2 * sashT,
          center: [bayCx + bayW / 2 - 3 - sashT / 2, 0, sashBot + sashH / 2],
          name: `TiltTurnSashRight_${i + 1}`,
        });

        // Hoppe "Amsterdam" satin-silver L-handle on front & interior stiles (balanced in Y)
        const handleX = bayCx + bayW / 2 - 3 - sashT / 2;
        const handleZ = sashBot + sashH * 0.46;
        for (const sgn of [-1, 1]) {
          const yFace = sgn * (p.frame_d / 2 - 9);
          b.addBox('hoppeSilver', {
            length: 28,
            width: 18,
            height: 68,
            center: [handleX, yFace, handleZ],
            name: `HoppeEscutcheon_${i + 1}_${sgn > 0 ? 'B' : 'F'}`,
          });
          b.addBox('hoppeSilver', {
            length: 18,
            width: 14,
            height: 126,
            center: [handleX, yFace, handleZ - 42],
            name: `HoppeAmsterdamGrip_${i + 1}_${sgn > 0 ? 'B' : 'F'}`,
          });
        }

        glassW = bayW - 2 * sashT - 10;
        glassH = sashH - 2 * sashT - 6;
        glassCz = sashBot + sashH / 2;
      }

      // Swiss Spacer "Advance" black warm-edge bar + Triple-Pane IGU (3 distinct glass sheets!)
      b.addBox('swissSpacer', {
        length: glassW + 8,
        width: 38,
        height: 14,
        center: [bayCx, 0, glassCz - glassH / 2 + 7],
        name: `SwissSpacerBot_${i + 1}`,
      });
      for (const [pIdx, yOff] of [[-16, 'Outer'], [0, 'Center'], [16, 'Inner']].entries()) {
        const yPos = [-16, 0, 16][pIdx];
        b.addBox(glassKey, {
          length: glassW,
          width: 6,
          height: glassH,
          center: [bayCx, yPos, glassCz],
          name: `TriplePane${yOff}_${i + 1}`,
        });
      }
    }

    return b.finish();
  },
  variants: [
    {
      slug: 'window-passive-tilt-turn-2438x1372',
      name: '8′-0″ × 4′-6″ Quadrat Wood/Alum Triple-Glazed Tilt & Turn Egress Window (W2)',
      params: { win_w: 2438, win_h: 1372, frame_d: 220, bays: 2, active_bay: 1, frosted: 0, frame_tint: 0 },
    },
  ],
});

// 2. Passive House Exterior Entry Door & Western Integrated 300-Series Flush Interior Door (Sheets A9.10 & A9.60)
export const doorPassiveEntryFlushRecipe = Object.freeze({
  id: 'door-passive-entry-flush',
  trade: 'fenestration',
  category: 'Passive House & Flush Doors',
  codeRef: 'PHI / Sheet A9.10 D1 & Sheet A9.60–A9.61 ID1 (Hoppe Amsterdam / Emtek Stuttgart)',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 75, maxTris: 2200 },
  parameterSchema: {
    door_w: { type: 'number', min: 680, max: 1250, unit: 'mm' },
    door_h: { type: 'number', min: 1950, max: 2600, unit: 'mm' },
    frame_d: { type: 'number', min: 110, max: 280, unit: 'mm' },
    has_vision_lite: { type: 'integer', min: 0, max: 1, unit: '' },
    is_exterior: { type: 'integer', min: 0, max: 1, unit: '' },
  },
  validate(p) {
    if (!Number.isInteger(p.has_vision_lite) || !Number.isInteger(p.is_exterior)) {
      return 'has_vision_lite and is_exterior must be integers 0..1';
    }
    if (p.door_w < 680 || p.door_h < 1950) return 'door dimensions below minimum';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.door_w, p.door_h, p.frame_d];
  },
  buildCommands(p) {
    const b = createBodyBuilder();
    const jambW = 46;
    const threshH = 18;
    const coreD = p.frame_d - 36; // Leaves 18mm front/back for Emtek/Hoppe lever within [-frame_d/2, +frame_d/2]
    const leafW = p.door_w - 2 * jambW - 6;
    const leafH = p.door_h - jambW - threshH - 4;
    const leafCz = threshH + leafH / 2;
    const leafLook = p.is_exterior === 1 ? 'entryWalnut' : 'flushDoorWhite';

    // Gutmann Weser low metal threshold spanning full [door_w, frame_d] at z = 0
    b.addBox('hoppeSilver', {
      length: p.door_w,
      width: p.frame_d,
      height: threshH,
      center: [0, 0, threshH / 2],
      name: 'GutmannWeserThreshold',
    });
    // Western Integrated 300-Series / Quadrat flush aluminum frame jambs & head
    b.addBox('charcoalAlum', {
      length: p.door_w,
      width: coreD,
      height: jambW,
      center: [0, 0, p.door_h - jambW / 2],
      name: 'FlushHeaderFrame',
    });
    b.addBox('charcoalAlum', {
      length: jambW,
      width: coreD,
      height: p.door_h - jambW - threshH,
      center: [-(p.door_w / 2 - jambW / 2), 0, threshH + (p.door_h - jambW - threshH) / 2],
      name: 'FlushHingeJamb',
    });
    b.addBox('charcoalAlum', {
      length: jambW,
      width: coreD,
      height: p.door_h - jambW - threshH,
      center: [p.door_w / 2 - jambW / 2, 0, threshH + (p.door_h - jambW - threshH) / 2],
      name: 'FlushStrikeJamb',
    });

    if (p.has_vision_lite === 1) {
      const liteW = Math.min(320, leafW * 0.36);
      const liteH = leafH - 360;
      const stileW = (leafW - liteW) / 2;
      const railH = 180;
      b.addBox(leafLook, {
        length: leafW,
        width: 58,
        height: railH,
        center: [0, 0, threshH + railH / 2],
        name: 'DoorBottomRail',
      });
      b.addBox(leafLook, {
        length: leafW,
        width: 58,
        height: railH,
        center: [0, 0, threshH + leafH - railH / 2],
        name: 'DoorTopRail',
      });
      b.addBox(leafLook, {
        length: stileW,
        width: 58,
        height: liteH,
        center: [-(leafW / 2 - stileW / 2), 0, leafCz],
        name: 'DoorLeftStile',
      });
      b.addBox(leafLook, {
        length: stileW,
        width: 58,
        height: liteH,
        center: [leafW / 2 - stileW / 2, 0, leafCz],
        name: 'DoorRightStile',
      });
      b.addBox('tripleGlassFrost', {
        length: liteW,
        width: 28,
        height: liteH,
        center: [0, 0, leafCz],
        name: 'TripleFrostedVisionLite',
      });
    } else {
      b.addBox(leafLook, {
        length: leafW,
        width: 52,
        height: leafH,
        center: [0, 0, leafCz],
        name: 'SolidCoreFlushLeaf',
      });
    }

    // Emtek "Stuttgart" disk rosette + stainless lever & deadbolt (symmetric front/back)
    const hwX = leafW / 2 - 72;
    for (const sgn of [-1, 1]) {
      const yRosette = sgn * (p.frame_d / 2 - 18);
      const yGrip = sgn * (p.frame_d / 2 - 6);
      b.addCylinder('hoppeSilver', {
        diameter: 56,
        height: 10,
        base: [hwX, yRosette - 5, 965],
        axis: 'Y',
        name: `EmtekDiskRosette_${sgn > 0 ? 'B' : 'F'}`,
      });
      b.addBox('hoppeSilver', {
        length: 128,
        width: 12,
        height: 18,
        center: [hwX - 46, yGrip, 965],
        name: `EmtekStuttgartLever_${sgn > 0 ? 'B' : 'F'}`,
      });
      if (p.is_exterior === 1) {
        b.addCylinder('hoppeSilver', {
          diameter: 52,
          height: 12,
          base: [hwX, yRosette - 6, 1115],
          axis: 'Y',
          name: `HoppeDeadboltCylinder_${sgn > 0 ? 'B' : 'F'}`,
        });
      }
    }

    return b.finish();
  },
  variants: [
    {
      slug: 'door-passive-entry-1067x2438',
      name: '3′-6″ × 8′-0″ Quadrat Triple-Glazed Passive House Main Entry Door (2a)',
      params: { door_w: 1067, door_h: 2438, frame_d: 220, has_vision_lite: 1, is_exterior: 1 },
    },
  ],
});

// 3. Kohler Veil K-6299 Wall-Hung Carrier Dual-Flush Toilet (Sheets A2.10, A2.20, A2.91, A2.92)
export const fixtureWallHungToiletRecipe = Object.freeze({
  id: 'fixture-wall-hung-toilet',
  trade: 'fixtures',
  category: 'Toilets & Bidets',
  codeRef: 'ASME A112.19.2 / Sheet A2.91–A2.92 (Kohler Veil K-6299 Wall-Hung WC)',
  mode: 'rebuild',
  defaultChordMm: 0.9,
  budgets: { maxKb: 70, maxTris: 2200 },
  parameterSchema: {
    wc_w: { type: 'number', min: 360, max: 460, unit: 'mm' },
    wc_h: { type: 'number', min: 780, max: 1150, unit: 'mm' },
    wc_d: { type: 'number', min: 520, max: 680, unit: 'mm' },
  },
  validate(p) {
    if (p.wc_w < 360 || p.wc_h < 780 || p.wc_d < 520) return 'wall-hung WC dimensions below minimum';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.wc_w, p.wc_h, p.wc_d];
  },
  buildCommands(p) {
    const b = createBodyBuilder();
    const carrierD = 140;
    const yBack = p.wc_d / 2 - carrierD / 2;
    const bowlLen = p.wc_d - carrierD;
    const yBowlCenter = p.wc_d / 2 - carrierD - bowlLen / 2;

    // Grounded carrier base shoe spanning full X/Y footprint width at z = 0..16 so minY=0 & centerXZ=0
    b.addBox('carrierSteel', {
      length: p.wc_w,
      width: p.wc_d,
      height: 16,
      center: [0, 0, 8],
      name: 'InWallCarrierFloorShoe',
    });
    // Concealed in-wall steel carrier frame & insulated tank
    b.addBox('carrierSteel', {
      length: p.wc_w - 20,
      width: carrierD,
      height: p.wc_h - 16,
      center: [0, yBack, 16 + (p.wc_h - 16) / 2],
      name: 'InWallCarrierTankFrame',
    });
    // Brushed stainless dual-flush actuator plate (0.8 / 1.28 GPF)
    b.addBox('polishedChrome', {
      length: 236,
      width: 14,
      height: 152,
      center: [0, yBack - carrierD / 2 - 7, p.wc_h - 140],
      name: 'DualFlushActuatorPlate',
    });
    // Cantilevered Kohler Veil sculpted vitreous-china bowl (elevated 95mm clear of floor!)
    b.addBox('vitreousChina', {
      length: p.wc_w - 16,
      width: bowlLen - 60,
      height: 290,
      center: [0, yBowlCenter + 30, 255],
      name: 'VeilCantileveredSkirt',
    });
    b.addCylinder('vitreousChina', {
      diameter: p.wc_w - 16,
      height: 290,
      base: [0, -p.wc_d / 2 + (p.wc_w - 16) / 2, 110],
      axis: 'Z',
      name: 'VeilElongatedFrontBowl',
    });
    // Slim soft-close seat & lid
    b.addBox('vitreousChina', {
      length: p.wc_w - 12,
      width: bowlLen - 50,
      height: 28,
      center: [0, yBowlCenter + 25, 414],
      name: 'SlimSoftCloseLid',
    });
    b.addCylinder('vitreousChina', {
      diameter: p.wc_w - 12,
      height: 28,
      base: [0, -p.wc_d / 2 + (p.wc_w - 12) / 2, 400],
      axis: 'Z',
      name: 'SlimSoftCloseFront',
    });

    return b.finish();
  },
  variants: [
    {
      slug: 'fixture-wall-hung-toilet-veil',
      name: 'Kohler Veil K-6299 Wall-Hung Dual-Flush Toilet w/ In-Wall Carrier',
      params: { wc_w: 385, wc_h: 980, wc_d: 580 },
    },
  ],
});

// 4. Floating White-Oak Vanity w/ Quartz Counter & Kohler Verticyl K-2882 Basin(s) (Sheets A2.91 & A2.92)
export const fixtureFloatingVanityVerticylRecipe = Object.freeze({
  id: 'fixture-floating-vanity-verticyl',
  trade: 'fixtures',
  category: 'Bathroom Vanities',
  codeRef: 'ASME A112.19.2 / Sheet A2.91–A2.92 (Kohler Verticyl K-2882 Undermount Basin)',
  mode: 'rebuild',
  defaultChordMm: 0.8,
  budgets: { maxKb: 75, maxTris: 2200 },
  parameterSchema: {
    van_w: { type: 'number', min: 600, max: 1850, unit: 'mm' },
    van_h: { type: 'number', min: 820, max: 1020, unit: 'mm' },
    van_d: { type: 'number', min: 480, max: 620, unit: 'mm' },
    basins: { type: 'integer', min: 1, max: 2, unit: '' },
  },
  validate(p) {
    if (!Number.isInteger(p.basins) || p.basins < 1 || p.basins > 2) return 'basins must be 1 or 2';
    if (p.basins === 2 && p.van_w < 1150) return 'dual-basin vanity requires van_w >= 1150 mm';
    if (p.van_w < 600 || p.van_h < 820 || p.van_d < 480) return 'vanity dimensions below minimum';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.van_w, p.van_h, p.van_d];
  },
  buildCommands(p) {
    const b = createBodyBuilder();
    const faucetH = 140;
    const counterTopZ = p.van_h - faucetH;
    const topT = 30;
    const floatClear = 180;
    const cabH = counterTopZ - topT - floatClear;

    // Subtle floor shadow / plumbing plinth resting at z = 0
    b.addBox('charcoalAlum', {
      length: p.van_w - 80,
      width: p.van_d - 120,
      height: floatClear,
      center: [0, 40, floatClear / 2],
      name: 'ConcealedPlumbingPedestal',
    });
    // Floating rift-cut European white oak millwork cabinet
    b.addBox('whiteOak', {
      length: p.van_w - 12,
      width: p.van_d - 24,
      height: cabH,
      center: [0, 0, floatClear + cabH / 2],
      name: 'FloatingWhiteOakCarcass',
    });
    // Full-envelope 3cm white quartz countertop
    b.addBox('quartzWhite', {
      length: p.van_w,
      width: p.van_d,
      height: topT,
      center: [0, 0, counterTopZ - topT / 2],
      name: 'EngineeredQuartzTop',
    });

    // Kohler Verticyl K-2882 rectangular basin rim(s) & single-hole chrome faucet(s)
    const offsets = p.basins === 2 ? [-p.van_w * 0.26, p.van_w * 0.26] : [0];
    for (const [idx, bx] of offsets.entries()) {
      b.addBox('vitreousChina', {
        length: 440,
        width: 320,
        height: 16,
        center: [bx, -18, counterTopZ + 4],
        name: `VerticylK2882Basin_${idx + 1}`,
      });
      b.addCylinder('polishedChrome', {
        diameter: 42,
        height: faucetH,
        base: [bx, 155, counterTopZ],
        axis: 'Z',
        name: `SingleHoleFaucetBody_${idx + 1}`,
      });
      b.addBox('polishedChrome', {
        length: 26,
        width: 125,
        height: 18,
        center: [bx, 102, counterTopZ + faucetH - 22],
        name: `FaucetSpout_${idx + 1}`,
      });
    }

    return b.finish();
  },
  variants: [
    {
      slug: 'fixture-vanity-verticyl-single-914',
      name: '36″ Floating White-Oak Vanity w/ Quartz Top & Kohler Verticyl K-2882 Basin',
      params: { van_w: 914, van_h: 980, van_d: 533, basins: 1 },
    },
  ],
});

// 5. Sanden SANCO2 SAN-83SSAQA 83-Gal Stainless Storage Tank (Sheet A8.10)
export const plumbingHpwhSplitTankRecipe = Object.freeze({
  id: 'plumbing-hpwh-split-tank',
  trade: 'plumbing',
  category: 'Heat-Pump Water Heaters',
  codeRef: 'LAPC 507.3 / Sheet A8.10 (Sanden SANCO2 SAN-83SSAQA 83-Gal CO2 HPWH Tank)',
  mode: 'rebuild',
  defaultChordMm: 2.4,
  budgets: { maxKb: 75, maxTris: 2200 },
  parameterSchema: {
    tank_d: { type: 'number', min: 560, max: 740, unit: 'mm' },
    tank_h: { type: 'number', min: 1450, max: 1850, unit: 'mm' },
  },
  validate(p) {
    if (p.tank_d < 560 || p.tank_h < 1450) return 'HPWH tank dimensions below minimum';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.tank_d, p.tank_h, p.tank_d];
  },
  buildCommands(p) {
    const b = createBodyBuilder();
    const nippleH = 55;
    const bodyH = p.tank_h - nippleH;

    // Base ring at z = 0
    b.addCylinder('charcoalAlum', {
      diameter: p.tank_d - 24,
      height: 32,
      base: [0, 0, 0],
      axis: 'Z',
      name: 'TankBaseRing',
    });
    // Insulated stainless steel storage cylinder
    b.addCylinder('zehnderWhite', {
      diameter: p.tank_d - 8,
      height: bodyH - 32,
      base: [0, 0, 32],
      axis: 'Z',
      name: 'Sanco2StainlessTankVessel',
    });
    // Dual LAPC 507.3 seismic strapping bands (full tank_d diameter)
    for (const [idx, zFrac] of [0.32, 0.74].entries()) {
      b.addCylinder('stainless304', {
        diameter: p.tank_d,
        height: 36,
        base: [0, 0, bodyH * zFrac],
        axis: 'Z',
        name: `SeismicStrapBand_${idx + 1}`,
      });
    }
    // Top 3/4" NPT hot & cold brass ports
    for (const [idx, xOff] of [-120, 120].entries()) {
      b.addCylinder('brassFitting', {
        diameter: 38,
        height: nippleH,
        base: [xOff, 0, bodyH],
        axis: 'Z',
        name: `BrassNptPort_${idx + 1}`,
      });
    }

    return b.finish();
  },
  variants: [
    {
      slug: 'plumbing-sanco2-tank-83gal',
      name: 'Sanden SANCO2 SAN-83SSAQA 83-Gal Stainless Steel HPWH Storage Tank',
      params: { tank_d: 645, tank_h: 1664 },
    },
  ],
});

// 6. Zehnder ComfoAir Q350 TR Heat Recovery Ventilator (Sheet A8.20)
export const hvacHrvVentilatorRecipe = Object.freeze({
  id: 'hvac-hrv-ventilator',
  trade: 'hvac',
  category: 'Heat Recovery Ventilation',
  codeRef: 'PHI Certified / Sheet A8.20 (Zehnder ComfoAir Q350 TR 206 CFM HRV)',
  mode: 'rebuild',
  defaultChordMm: 0.9,
  budgets: { maxKb: 75, maxTris: 2200 },
  parameterSchema: {
    unit_w: { type: 'number', min: 650, max: 850, unit: 'mm' },
    unit_h: { type: 'number', min: 750, max: 980, unit: 'mm' },
    unit_d: { type: 'number', min: 500, max: 650, unit: 'mm' },
  },
  validate(p) {
    if (p.unit_w < 650 || p.unit_h < 750 || p.unit_d < 500) return 'HRV dimensions below minimum';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.unit_w, p.unit_h, p.unit_d];
  },
  buildCommands(p) {
    const b = createBodyBuilder();
    const collarH = 75;
    const footH = 28;
    const bodyH = p.unit_h - collarH - footH;
    const coreD = p.unit_d - 24;

    // 4 leveling feet at z = 0
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      b.addCylinder('zehnderAnthracite', {
        diameter: 56,
        height: footH,
        base: [sx * (p.unit_w / 2 - 65), sy * (coreD / 2 - 65), 0],
        axis: 'Z',
        name: `LevelingFoot_${sx}_${sy}`,
      });
    }
    // Main RAL 9003 insulated steel cabinet
    b.addBox('zehnderWhite', {
      length: p.unit_w,
      width: coreD,
      height: bodyH,
      center: [0, 0, footH + bodyH / 2],
      name: 'ComfoAirQ350Cabinet',
    });
    // Signature dark ComfoControl central panel & red Zehnder badge (symmetric in Y)
    for (const sgn of [-1, 1]) {
      b.addBox('zehnderAnthracite', {
        length: 210,
        width: 12,
        height: 290,
        center: [0, sgn * (p.unit_d / 2 - 6), footH + bodyH * 0.56],
        name: `ComfoControlBezel_${sgn > 0 ? 'B' : 'F'}`,
      });
    }
    b.addBox('zehnderRedAccent', {
      length: 52,
      width: 6,
      height: 52,
      center: [p.unit_w / 2 - 75, -(coreD / 2 + 2), footH + bodyH - 75],
      name: 'ZehnderPhiBadge',
    });
    // 4 top DN160 (Ø160 mm) insulated air collars (Outdoor, Supply, Extract, Exhaust)
    for (const [idx, cx] of [-225, -75, 75, 225].entries()) {
      b.addCylinder('zehnderAnthracite', {
        diameter: 148,
        height: collarH,
        base: [cx, 0, footH + bodyH],
        axis: 'Z',
        name: `Dn160Collar_${idx + 1}`,
      });
    }

    return b.finish();
  },
  variants: [
    {
      slug: 'hvac-zehnder-comfoair-q350',
      name: 'Zehnder ComfoAir Q350 TR 206 CFM Passive House HRV Unit',
      params: { unit_w: 725, unit_h: 850, unit_d: 570 },
    },
  ],
});

// 7. Mitsubishi MLZ-KY06NA EZ FIT Ceiling Cassette & PEAD Concealed Air Handler (Sheets A8.30 & A8.31)
export const hvacCeilingCassetteRecipe = Object.freeze({
  id: 'hvac-ceiling-cassette',
  trade: 'hvac',
  category: 'Ductless & Ducted Indoor Units',
  codeRef: 'AHRI 210 / Sheet A8.30–A8.31 (Mitsubishi MLZ-KY06NA & PEAD-A09AA9)',
  mode: 'rebuild',
  defaultChordMm: 0.8,
  budgets: { maxKb: 70, maxTris: 2000 },
  parameterSchema: {
    cas_w: { type: 'number', min: 750, max: 1150, unit: 'mm' },
    cas_h: { type: 'number', min: 180, max: 320, unit: 'mm' },
    cas_d: { type: 'number', min: 400, max: 900, unit: 'mm' },
  },
  validate(p) {
    if (p.cas_w < 750 || p.cas_h < 180 || p.cas_d < 400) return 'cassette dimensions below minimum';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.cas_w, p.cas_h, p.cas_d];
  },
  buildCommands(p) {
    const b = createBodyBuilder();
    const bezelH = 26;
    const plenumH = p.cas_h - bezelH;

    // Architectural flush white MLP-444WU ceiling trim grille at z = 0
    b.addBox('zehnderWhite', {
      length: p.cas_w,
      width: p.cas_d,
      height: bezelH,
      center: [0, 0, bezelH / 2],
      name: 'FlushCeilingGrilleBezel',
    });
    // Linear motorized supply vane & return intake slot
    b.addBox('zehnderAnthracite', {
      length: p.cas_w - 140,
      width: 58,
      height: 8,
      center: [0, -(p.cas_d * 0.24), 4],
      name: 'MotorizedSupplyAirVane',
    });
    b.addBox('galvanizedSteel', {
      length: p.cas_w - 140,
      width: p.cas_d * 0.36,
      height: 8,
      center: [0, p.cas_d * 0.16, 4],
      name: 'MicroIntakeReturnGrille',
    });
    // Concealed galvanized joist-bay indoor fan coil chassis
    b.addBox('galvanizedSteel', {
      length: p.cas_w - 90,
      width: p.cas_d - 70,
      height: plenumH,
      center: [0, 0, bezelH + plenumH / 2],
      name: 'ConcealedFanCoilChassis',
    });

    return b.finish();
  },
  variants: [
    {
      slug: 'hvac-mitsubishi-mlz-ky06na',
      name: 'Mitsubishi MLZ-KY06NA 6,000 BTU/h EZ FIT Recessed Ceiling Cassette',
      params: { cas_w: 980, cas_h: 210, cas_d: 470 },
    },
  ],
});

// 8. Aprilaire E080 80-Pint Whole-House Ducted Dehumidifier (Sheet A8.32)
export const hvacDuctedDehumidifierRecipe = Object.freeze({
  id: 'hvac-ducted-dehumidifier',
  trade: 'hvac',
  category: 'Dehumidification',
  codeRef: 'UL 474 / Sheet A8.32 (Aprilaire E080 80-Pint Ducted Dehumidifier)',
  mode: 'rebuild',
  defaultChordMm: 0.9,
  budgets: { maxKb: 70, maxTris: 2000 },
  parameterSchema: {
    deh_w: { type: 'number', min: 580, max: 820, unit: 'mm' },
    deh_h: { type: 'number', min: 340, max: 460, unit: 'mm' },
    deh_d: { type: 'number', min: 330, max: 460, unit: 'mm' },
  },
  validate(p) {
    if (p.deh_w < 580 || p.deh_h < 340 || p.deh_d < 330) return 'dehumidifier dimensions below minimum';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.deh_w, p.deh_h, p.deh_d];
  },
  buildCommands(p) {
    const b = createBodyBuilder();
    const collarLen = 55;
    const footH = 20;
    const cabW = p.deh_w - 2 * collarLen;
    const cabH = p.deh_h - footH;

    // 4 vibration-isolation feet at z = 0
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      b.addBox('zehnderAnthracite', {
        length: 44,
        width: 44,
        height: footH,
        center: [sx * (cabW / 2 - 40), sy * (p.deh_d / 2 - 22), footH / 2],
        name: `IsoPad_${sx}_${sy}`,
      });
    }
    // Insulated powder-coated steel cabinet
    b.addBox('aprilaireSlate', {
      length: cabW,
      width: p.deh_d,
      height: cabH,
      center: [0, 0, footH + cabH / 2],
      name: 'AprilaireE080Cabinet',
    });
    // Dual 10" (254mm) galvanized duct collars on left & right ends
    b.addCylinder('galvanizedSteel', {
      diameter: 254,
      height: collarLen,
      base: [-p.deh_w / 2, 0, footH + cabH / 2],
      axis: 'X',
      name: 'InletCollar10In',
    });
    b.addCylinder('galvanizedSteel', {
      diameter: 254,
      height: collarLen,
      base: [cabW / 2, 0, footH + cabH / 2],
      axis: 'X',
      name: 'OutletCollar10In',
    });
    // Digital LCD humidistat control bezel
    b.addBox('zehnderAnthracite', {
      length: 140,
      width: 90,
      height: 8,
      center: [0, 0, p.deh_h - 4],
      name: 'DigitalControlModule',
    });

    return b.finish();
  },
  variants: [
    {
      slug: 'hvac-aprilaire-e080-ducted',
      name: 'Aprilaire E080 80-Pint Energy Star Whole-House Ducted Dehumidifier',
      params: { deh_w: 762, deh_h: 381, deh_d: 356 },
    },
  ],
});

// 9. Zehnder ComfoValve Luna S125 / E125 Coanda Air Diffuser (Sheet A8.20)
export const hvacHrvLunaDiffuserRecipe = Object.freeze({
  id: 'hvac-hrv-luna-diffuser',
  trade: 'hvac',
  category: 'Air Registers & Grilles',
  codeRef: 'Sheet A8.20 (Zehnder ComfoValve Luna S125 / E125 DN125 Air Valve)',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 55, maxTris: 1600 },
  parameterSchema: {
    disc_d: { type: 'number', min: 150, max: 240, unit: 'mm' },
    total_h: { type: 'number', min: 65, max: 140, unit: 'mm' },
  },
  validate(p) {
    if (p.disc_d < 150 || p.total_h < 65) return 'Luna diffuser dimensions below minimum';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.disc_d, p.total_h, p.disc_d];
  },
  buildCommands(p) {
    const b = createBodyBuilder();
    b.addCylinder('zehnderWhite', {
      diameter: p.disc_d,
      height: 18,
      base: [0, 0, 0],
      axis: 'Z',
      name: 'LunaCoandaDisc',
    });
    b.addCylinder('zehnderAnthracite', {
      diameter: p.disc_d - 34,
      height: 14,
      base: [0, 0, 18],
      axis: 'Z',
      name: 'CoandaShadowGapRing',
    });
    b.addCylinder('galvanizedSteel', {
      diameter: 125,
      height: p.total_h - 32,
      base: [0, 0, 32],
      axis: 'Z',
      name: 'Dn125GasketedCollar',
    });
    return b.finish();
  },
  variants: [
    {
      slug: 'hvac-zehnder-luna-s125',
      name: 'Zehnder ComfoValve Luna S125 DN125 Ceiling/Wall Supply Diffuser',
      params: { disc_d: 170, total_h: 78 },
    },
  ],
});

// 10. Broan BBN2303SS 350 CFM Stainless Range Hood w/ Motorized Damper (Sheets A2.60 & A2.93)
export const hvacRangeHoodCanopyRecipe = Object.freeze({
  id: 'hvac-range-hood-canopy',
  trade: 'hvac',
  category: 'Kitchen Ventilation',
  codeRef: 'IMC 505 / Sheet A2.60 & A2.93 (Broan 350 CFM Range Hood + Power-Open Damper)',
  mode: 'rebuild',
  defaultChordMm: 0.8,
  budgets: { maxKb: 65, maxTris: 1800 },
  parameterSchema: {
    hood_w: { type: 'number', min: 740, max: 1070, unit: 'mm' },
    hood_h: { type: 'number', min: 260, max: 650, unit: 'mm' },
    hood_d: { type: 'number', min: 460, max: 580, unit: 'mm' },
  },
  validate(p) {
    if (p.hood_w < 740 || p.hood_h < 260 || p.hood_d < 460) return 'range hood dimensions below minimum';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.hood_w, p.hood_h, p.hood_d];
  },
  buildCommands(p) {
    const b = createBodyBuilder();
    const canopyH = 120;
    const collarH = 70;
    const chimneyH = p.hood_h - canopyH - collarH;

    b.addBox('stainless304', {
      length: p.hood_w,
      width: p.hood_d,
      height: canopyH,
      center: [0, 0, canopyH / 2],
      name: 'StainlessHoodCanopy',
    });
    b.addBox('zehnderAnthracite', {
      length: p.hood_w - 90,
      width: p.hood_d - 140,
      height: 8,
      center: [0, 20, 4],
      name: 'BaffleGreaseFilterGrid',
    });
    b.addBox('stainless304', {
      length: 310,
      width: 280,
      height: chimneyH,
      center: [0, 0, canopyH + chimneyH / 2],
      name: 'BlowerPlenumFlue',
    });
    b.addCylinder('galvanizedSteel', {
      diameter: 152,
      height: collarH,
      base: [0, 0, canopyH + chimneyH],
      axis: 'Z',
      name: 'MotorizedDamperCollar6In',
    });

    return b.finish();
  },
  variants: [
    {
      slug: 'hvac-broan-bbn2303ss-hood',
      name: 'Broan-NuTone BBN2303SS 30″ 350 CFM Stainless Insert Hood w/ Power-Open Damper',
      params: { hood_w: 762, hood_h: 340, hood_d: 508 },
    },
  ],
});

// 11. REC Alpha Pure-R 400W Monocrystalline Black Solar PV Module (Sheet A2.30)
export const electricalSolarPvModuleRecipe = Object.freeze({
  id: 'electrical-solar-pv-module',
  trade: 'electrical',
  category: 'Solar Photovoltaic',
  codeRef: 'UL 61730 / NEC 690 / Sheet A2.30 Key Note 50 (REC Alpha Pure-R 400W PV)',
  mode: 'rebuild',
  defaultChordMm: 0.8,
  budgets: { maxKb: 60, maxTris: 1600 },
  parameterSchema: {
    pv_w: { type: 'number', min: 1550, max: 1900, unit: 'mm' },
    pv_h: { type: 'number', min: 35, max: 80, unit: 'mm' },
    pv_d: { type: 'number', min: 980, max: 1200, unit: 'mm' },
  },
  validate(p) {
    if (p.pv_w < 1550 || p.pv_h < 35 || p.pv_d < 980) return 'PV module dimensions below minimum';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.pv_w, p.pv_h, p.pv_d];
  },
  buildCommands(p) {
    const b = createBodyBuilder();
    const clampH = Math.max(10, p.pv_h - 32);
    const frameH = p.pv_h - clampH;

    // 4x S-5! standing-seam rail clamps at z = 0
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      b.addBox('hoppeSilver', {
        length: 64,
        width: 48,
        height: clampH,
        center: [sx * (p.pv_w * 0.34), sy * (p.pv_d / 2 - 24), clampH / 2],
        name: `S5SeamClamp_${sx}_${sy}`,
      });
    }
    // Black anodized aluminum perimeter frame
    b.addBox('pvFrameBlack', {
      length: p.pv_w,
      width: p.pv_d,
      height: frameH - 4,
      center: [0, 0, clampH + (frameH - 4) / 2],
      name: 'BlackAnodizedPvFrame',
    });
    // Monocrystalline heterojunction black silicon cell laminate
    b.addBox('pvMonoCell', {
      length: p.pv_w - 36,
      width: p.pv_d - 36,
      height: 4,
      center: [0, 0, p.pv_h - 2],
      name: 'MonocrystallineCellMatrix',
    });

    return b.finish();
  },
  variants: [
    {
      slug: 'electrical-rec-alpha-400w-pv',
      name: 'REC Alpha Pure-R 400W All-Black Monocrystalline Rooftop Solar PV Panel',
      params: { pv_w: 1730, pv_h: 52, pv_d: 1118 },
    },
  ],
});

// 12. Bushman TX265 265-Gal Slimline Rainwater Harvest Tank (Sheet A1.11 Key Note 10)
export const outdoorSlimlineRaintankRecipe = Object.freeze({
  id: 'outdoor-slimline-raintank',
  trade: 'outdoor',
  category: 'Stormwater & Rainwater Harvesting',
  codeRef: 'LADBS LID / Sheet A1.11 Key Note 10 (Bushman TX265 265-Gal Slimline Tank)',
  mode: 'rebuild',
  defaultChordMm: 2.6,
  budgets: { maxKb: 80, maxTris: 2400 },
  parameterSchema: {
    tank_w: { type: 'number', min: 1400, max: 1850, unit: 'mm' },
    tank_h: { type: 'number', min: 1700, max: 2150, unit: 'mm' },
    tank_d: { type: 'number', min: 560, max: 760, unit: 'mm' },
  },
  validate(p) {
    if (p.tank_w < 1400 || p.tank_h < 1700 || p.tank_d < 560) return 'slimline tank dimensions below minimum';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.tank_w, p.tank_h, p.tank_d];
  },
  buildCommands(p) {
    const b = createBodyBuilder();
    const domeH = 55;
    const bodyH = p.tank_h - domeH;
    const endR = (p.tank_d - 24) / 2;
    const coreW = p.tank_w - 2 * endR;

    // Stadium/pill slimline UV-polyethylene vessel resting at z = 0
    b.addBox('bushmanSlate', {
      length: coreW,
      width: p.tank_d - 24,
      height: bodyH,
      center: [0, 0, bodyH / 2],
      name: 'SlimlineCentralCore',
    });
    for (const sgn of [-1, 1]) {
      b.addCylinder('bushmanSlate', {
        diameter: p.tank_d - 24,
        height: bodyH,
        base: [sgn * (coreW / 2), 0, 0],
        axis: 'Z',
        name: `SlimlineRoundedEnd_${sgn > 0 ? 'R' : 'L'}`,
      });
    }
    // 4 horizontal structural stiffening ribs spanning full tank_d
    for (const [idx, frac] of [0.22, 0.44, 0.66, 0.86].entries()) {
      b.addBox('bushmanSlate', {
        length: coreW + 20,
        width: p.tank_d,
        height: 42,
        center: [0, 0, bodyH * frac],
        name: `StructuralRib_${idx + 1}`,
      });
    }
    // Top leaf-strainer basket dome & brass hose-bibb outlet
    b.addCylinder('zehnderAnthracite', {
      diameter: 310,
      height: domeH,
      base: [0, 0, bodyH],
      axis: 'Z',
      name: 'LeafStrainerInletDome',
    });
    b.addCylinder('brassFitting', {
      diameter: 36,
      height: 24,
      base: [0, -p.tank_d / 2, 160],
      axis: 'Y',
      name: 'BrassDrainValve',
    });

    return b.finish();
  },
  variants: [
    {
      slug: 'outdoor-bushman-tx265-slimline',
      name: 'Bushman TX265 265-Gal Dark Slate Slimline Rainwater Harvesting Tank',
      params: { tank_w: 1600, tank_h: 1930, tank_d: 635 },
    },
  ],
});

// 13. Bosch 800 Series 24" Built-In Stainless Pocket-Handle Dishwasher (Sheet A2.93 DW)
export const applianceDishwasher24InRecipe = Object.freeze({
  id: 'appliance-dishwasher-24in',
  trade: 'fixtures',
  category: 'Dishwashers',
  codeRef: 'UL 749 / Sheet A2.93 DW (Bosch 800 Series 24" Stainless Dishwasher)',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 60, maxTris: 1600 },
  parameterSchema: {
    dw_w: { type: 'number', min: 580, max: 625, unit: 'mm' },
    dw_h: { type: 'number', min: 840, max: 885, unit: 'mm' },
    dw_d: { type: 'number', min: 580, max: 645, unit: 'mm' },
  },
  validate(p) {
    if (p.dw_w < 580 || p.dw_h < 840 || p.dw_d < 580) return 'dishwasher dimensions below minimum';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.dw_w, p.dw_h, p.dw_d];
  },
  buildCommands(p) {
    const b = createBodyBuilder();
    const kickH = 95;
    const doorH = p.dw_h - kickH;

    b.addBox('zehnderAnthracite', {
      length: p.dw_w - 8,
      width: p.dw_d - 60,
      height: kickH,
      center: [0, 30, kickH / 2],
      name: 'AcousticToeKick',
    });
    b.addBox('galvanizedSteel', {
      length: p.dw_w - 10,
      width: p.dw_d - 28,
      height: doorH - 8,
      center: [0, 14, kickH + (doorH - 8) / 2],
      name: 'InsulatedTubChassis',
    });
    b.addBox('stainless304', {
      length: p.dw_w,
      width: 28,
      height: doorH - 90,
      center: [0, -(p.dw_d / 2 - 14), kickH + (doorH - 90) / 2],
      name: 'LowerStainlessDoorPanel',
    });
    b.addBox('zehnderAnthracite', {
      length: p.dw_w - 24,
      width: 18,
      height: 36,
      center: [0, -(p.dw_d / 2 - 19), p.dw_h - 72],
      name: 'PocketHandleRecess',
    });
    b.addBox('stainless304', {
      length: p.dw_w,
      width: 28,
      height: 54,
      center: [0, -(p.dw_d / 2 - 14), p.dw_h - 27],
      name: 'TopTouchControlFascia',
    });

    return b.finish();
  },
  variants: [
    {
      slug: 'appliance-bosch-800-dw24',
      name: 'Bosch 800 Series SHP78CM5N 24″ Pocket-Handle Stainless Dishwasher',
      params: { dw_w: 598, dw_h: 860, dw_d: 610 },
    },
  ],
});

// 14. Mid-Century White-Oak & Bouclé Upholstered Sofa / Lounge Chair
export const furnitureUpholsteredSofaRecipe = Object.freeze({
  id: 'furniture-upholstered-sofa',
  trade: 'fixtures',
  category: 'Living Room Seating',
  codeRef: 'BIFMA X5.4 (Mid-Century White-Oak & Bouclé Sofa / Lounge Chair)',
  mode: 'rebuild',
  defaultChordMm: 0.9,
  budgets: { maxKb: 75, maxTris: 2000 },
  parameterSchema: {
    furn_w: { type: 'number', min: 720, max: 2900, unit: 'mm' },
    furn_h: { type: 'number', min: 700, max: 920, unit: 'mm' },
    furn_d: { type: 'number', min: 720, max: 1700, unit: 'mm' },
    seat_bays: { type: 'integer', min: 1, max: 3, unit: '' },
  },
  validate(p) {
    if (!Number.isInteger(p.seat_bays) || p.seat_bays < 1 || p.seat_bays > 3) return 'seat_bays must be 1..3';
    if (p.furn_w < 720 || p.furn_h < 700 || p.furn_d < 720) return 'sofa dimensions below minimum';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.furn_w, p.furn_h, p.furn_d];
  },
  buildCommands(p) {
    const b = createBodyBuilder();
    const legH = 155;
    const plinthH = 55;
    const armW = 125;
    const armH = 420;
    const backD = 185;
    const seatH = 195;

    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      b.addCylinder('whiteOak', {
        diameter: 48,
        height: legH,
        base: [sx * (p.furn_w / 2 - 80), sy * (p.furn_d / 2 - 80), 0],
        axis: 'Z',
        name: `OakTaperedLeg_${sx}_${sy}`,
      });
    }
    b.addBox('whiteOak', {
      length: p.furn_w - 20,
      width: p.furn_d - 20,
      height: plinthH,
      center: [0, 0, legH + plinthH / 2],
      name: 'SolidOakPlinthFrame',
    });
    for (const sgn of [-1, 1]) {
      b.addBox('boucleLinen', {
        length: armW,
        width: p.furn_d,
        height: armH,
        center: [sgn * (p.furn_w / 2 - armW / 2), 0, legH + plinthH + armH / 2],
        name: `UpholsteredArm_${sgn > 0 ? 'R' : 'L'}`,
      });
    }
    b.addBox('boucleLinen', {
      length: p.furn_w - 2 * armW,
      width: backD,
      height: p.furn_h - legH - plinthH,
      center: [0, p.furn_d / 2 - backD / 2, legH + plinthH + (p.furn_h - legH - plinthH) / 2],
      name: 'TailoredBackrest',
    });

    const innerW = p.furn_w - 2 * armW - (p.seat_bays - 1) * 10;
    const cushW = innerW / p.seat_bays;
    for (let i = 0; i < p.seat_bays; i += 1) {
      const cx = -(p.furn_w / 2 - armW) + cushW / 2 + i * (cushW + 10);
      b.addBox('boucleLinen', {
        length: cushW,
        width: p.furn_d - backD,
        height: seatH,
        center: [cx, -backD / 2, legH + plinthH + seatH / 2],
        name: `BoucleSeatCushion_${i + 1}`,
      });
      b.addBox('charcoalFabric', {
        length: cushW * 0.65,
        width: 95,
        height: 180,
        center: [cx, p.furn_d / 2 - backD - 48, legH + plinthH + seatH + 90],
        name: `LumbarThrowPillow_${i + 1}`,
      });
    }

    return b.finish();
  },
  variants: [
    {
      slug: 'furniture-sofa-boucle-2200',
      name: '86″ Mid-Century White-Oak & Warm Bouclé 3-Seat Sofa',
      params: { furn_w: 2184, furn_h: 810, furn_d: 914, seat_bays: 3 },
    },
  ],
});

// 15. Architectural European White-Oak Platform Bed w/ Upholstered Headboard
export const furniturePlatformBedRecipe = Object.freeze({
  id: 'furniture-platform-bed',
  trade: 'fixtures',
  category: 'Bedroom Furniture',
  codeRef: 'Architectural Millwork (White-Oak Platform Bed + Bouclé Headboard)',
  mode: 'rebuild',
  defaultChordMm: 0.9,
  budgets: { maxKb: 75, maxTris: 2000 },
  parameterSchema: {
    bed_w: { type: 'number', min: 980, max: 2080, unit: 'mm' },
    bed_h: { type: 'number', min: 860, max: 1180, unit: 'mm' },
    bed_d: { type: 'number', min: 1980, max: 2260, unit: 'mm' },
  },
  validate(p) {
    if (p.bed_w < 980 || p.bed_h < 860 || p.bed_d < 1980) return 'bed dimensions below minimum';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.bed_w, p.bed_h, p.bed_d];
  },
  buildCommands(p) {
    const b = createBodyBuilder();
    const legH = 165;
    const railH = 145;
    const headD = 115;
    const matH = 260;

    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      b.addCylinder('whiteOak', {
        diameter: 54,
        height: legH,
        base: [sx * (p.bed_w / 2 - 90), sy * (p.bed_d / 2 - 90), 0],
        axis: 'Z',
        name: `BedOakLeg_${sx}_${sy}`,
      });
    }
    b.addBox('whiteOak', {
      length: p.bed_w,
      width: p.bed_d,
      height: railH,
      center: [0, 0, legH + railH / 2],
      name: 'OakPlatformPerimeter',
    });
    b.addBox('boucleLinen', {
      length: p.bed_w,
      width: headD,
      height: p.bed_h - legH - railH,
      center: [0, p.bed_d / 2 - headD / 2, legH + railH + (p.bed_h - legH - railH) / 2],
      name: 'ChannelTuftedHeadboard',
    });
    b.addBox('duvetCream', {
      length: p.bed_w - 60,
      width: p.bed_d - headD - 40,
      height: matH,
      center: [0, -headD / 2, legH + railH + matH / 2 - 25],
      name: 'OrganicMattressAndDuvet',
    });
    const pillows = p.bed_w >= 1450 ? [-p.bed_w * 0.22, p.bed_w * 0.22] : [0];
    for (const [idx, px] of pillows.entries()) {
      b.addBox('charcoalFabric', {
        length: Math.min(620, p.bed_w * 0.38),
        width: 260,
        height: 110,
        center: [px, p.bed_d / 2 - headD - 170, legH + railH + matH + 30],
        name: `EuroShamPillow_${idx + 1}`,
      });
    }

    return b.finish();
  },
  variants: [
    {
      slug: 'furniture-platform-bed-king',
      name: 'King European White-Oak Platform Bed w/ Bouclé Headboard',
      params: { bed_w: 1980, bed_h: 1040, bed_d: 2134 },
    },
  ],
});

// 16. Custom White-Oak Dining/Coffee/Console Table & Multi-Drawer Casegood
export const furnitureWoodTableCasegoodRecipe = Object.freeze({
  id: 'furniture-wood-table-casegood',
  trade: 'fixtures',
  category: 'Tables & Casegoods',
  codeRef: 'AWI Custom Grade (White-Oak Dining Table, Chair, Nightstand & Dresser)',
  mode: 'rebuild',
  defaultChordMm: 0.8,
  budgets: { maxKb: 70, maxTris: 1800 },
  parameterSchema: {
    item_w: { type: 'number', min: 420, max: 2500, unit: 'mm' },
    item_h: { type: 'number', min: 380, max: 960, unit: 'mm' },
    item_d: { type: 'number', min: 360, max: 1150, unit: 'mm' },
    is_casegood: { type: 'integer', min: 0, max: 1, unit: '' },
  },
  validate(p) {
    if (!Number.isInteger(p.is_casegood) || p.is_casegood < 0 || p.is_casegood > 1) {
      return 'is_casegood must be 0 or 1';
    }
    if (p.item_w < 420 || p.item_h < 380 || p.item_d < 360) return 'table/casegood dimensions below minimum';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.item_w, p.item_h, p.item_d];
  },
  buildCommands(p) {
    const b = createBodyBuilder();
    if (p.is_casegood === 1) {
      const legH = 160;
      const bodyH = p.item_h - legH;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        b.addCylinder('whiteOak', {
          diameter: 40,
          height: legH,
          base: [sx * (p.item_w / 2 - 55), sy * (p.item_d / 2 - 55), 0],
          axis: 'Z',
          name: `CasegoodLeg_${sx}_${sy}`,
        });
      }
      b.addBox('whiteOak', {
        length: p.item_w,
        width: p.item_d - 16,
        height: bodyH,
        center: [0, 0, legH + bodyH / 2],
        name: 'MiteredOakCaseBody',
      });
      const rows = bodyH >= 520 ? 3 : 2;
      const cols = p.item_w >= 1150 ? 2 : 1;
      for (let r = 0; r < rows; r += 1) {
        const rz = legH + ((r + 0.5) * bodyH) / rows;
        for (let c = 0; c < cols; c += 1) {
          const cx = cols === 2 ? (c === 0 ? -p.item_w / 4 : p.item_w / 4) : 0;
          for (const sgn of [-1, 1]) {
            b.addBox('brassFitting', {
              length: Math.min(140, (p.item_w / cols) * 0.35),
              width: 8,
              height: 12,
              center: [cx, sgn * (p.item_d / 2 - 4), rz],
              name: `BrassDrawerPull_${r}_${c}_${sgn > 0 ? 'B' : 'F'}`,
            });
          }
        }
      }
    } else {
      const topT = 36;
      const apronH = 68;
      const legH = p.item_h - topT;
      const legW = Math.min(58, p.item_w * 0.08);
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        b.addBox('whiteOak', {
          length: legW,
          width: legW,
          height: legH,
          center: [sx * (p.item_w / 2 - legW / 2 - 24), sy * (p.item_d / 2 - legW / 2 - 24), legH / 2],
          name: `TableCornerLeg_${sx}_${sy}`,
        });
      }
      b.addBox('whiteOak', {
        length: p.item_w - 90,
        width: p.item_d - 90,
        height: apronH,
        center: [0, 0, legH - apronH / 2],
        name: 'TableStructuralApron',
      });
      b.addBox('whiteOak', {
        length: p.item_w,
        width: p.item_d,
        height: topT,
        center: [0, 0, p.item_h - topT / 2],
        name: 'SolidWhiteOakPlankTop',
      });
    }
    return b.finish();
  },
  variants: [
    {
      slug: 'furniture-dining-table-oak-2134',
      name: '84″ Solid European White-Oak Architectural Dining Table',
      params: { item_w: 2134, item_h: 762, item_d: 965, is_casegood: 0 },
    },
  ],
});

// 17. Wall-Mounted 65" 4K OLED Gallery Display & Soundbar (Sheet A2.00 Key Note 12)
export const electronicsOledDisplayRecipe = Object.freeze({
  id: 'electronics-oled-display',
  trade: 'fixtures',
  category: 'Home Theater & Displays',
  codeRef: 'Sheet A2.00/A2.50 Key Note 12 (Wall-Mounted 65" OLED Gallery TV & Soundbar)',
  mode: 'rebuild',
  defaultChordMm: 0.7,
  budgets: { maxKb: 55, maxTris: 1400 },
  parameterSchema: {
    scr_w: { type: 'number', min: 850, max: 1750, unit: 'mm' },
    scr_h: { type: 'number', min: 65, max: 1020, unit: 'mm' },
    scr_d: { type: 'number', min: 45, max: 150, unit: 'mm' },
  },
  validate(p) {
    if (p.scr_w < 850 || p.scr_h < 65 || p.scr_d < 45) return 'display dimensions below minimum';
    return null;
  },
  expectedDimensionsMm(p) {
    return [p.scr_w, p.scr_h, p.scr_d];
  },
  buildCommands(p) {
    const b = createBodyBuilder();
    b.addBox('charcoalAlum', {
      length: p.scr_w,
      width: Math.max(24, p.scr_d * 0.45),
      height: p.scr_h,
      center: [0, 0, p.scr_h / 2],
      name: 'GalleryTitaniumChassis',
    });
    b.addBox('zehnderAnthracite', {
      length: Math.min(480, p.scr_w * 0.45),
      width: p.scr_d,
      height: Math.min(260, p.scr_h * 0.55),
      center: [0, 0, p.scr_h / 2],
      name: 'VesaArticulatedMountBlock',
    });
    b.addBox('oledObsidian', {
      length: p.scr_w - 14,
      width: p.scr_d - 6,
      height: Math.max(40, p.scr_h - 14),
      center: [0, 0, p.scr_h / 2],
      name: 'AntiReflectiveOledPanel',
    });
    return b.finish();
  },
  variants: [
    {
      slug: 'electronics-lg-oled65-g4',
      name: 'LG OLED65G4SUB 65″ Gallery Edition 4K Flush Wall-Mount Smart TV',
      params: { scr_w: 1441, scr_h: 826, scr_d: 58 },
    },
  ],
});

export const PASSIVE_HOUSE_RECIPES = Object.freeze([
  windowPassiveTiltTurnRecipe,
  doorPassiveEntryFlushRecipe,
  fixtureWallHungToiletRecipe,
  fixtureFloatingVanityVerticylRecipe,
  plumbingHpwhSplitTankRecipe,
  hvacHrvVentilatorRecipe,
  hvacCeilingCassetteRecipe,
  hvacDuctedDehumidifierRecipe,
  hvacHrvLunaDiffuserRecipe,
  hvacRangeHoodCanopyRecipe,
  electricalSolarPvModuleRecipe,
  outdoorSlimlineRaintankRecipe,
  applianceDishwasher24InRecipe,
  furnitureUpholsteredSofaRecipe,
  furniturePlatformBedRecipe,
  furnitureWoodTableCasegoodRecipe,
  electronicsOledDisplayRecipe,
]);
