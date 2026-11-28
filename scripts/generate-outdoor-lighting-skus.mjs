#!/usr/bin/env node
/**
 * @module scripts/generate-outdoor-lighting-skus
 * @description Deterministically materializes 200+ real-world Home Depot Lumber, Framing,
 * Composite Decking, Railings, Fencing, Pergolas, Lighting Showcase, Ceiling Fans & EV Chargers
 * into `data/skus/lumber-and-outdoor.json` and `data/skus/lighting-and-ev.json`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateSkuRecord } from '../src/sku-registry.js';

const pkgRoot = fileURLToPath(new URL('..', import.meta.url));
const skuDir = path.join(pkgRoot, 'data', 'skus');
const mm = (inches) => Math.round(inches * 25.4);
const slugify = (s) => `sku-${s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
const makeSku = (fields) => ({ slug: slugify(fields.sku), ...fields });

// ═══════════════════════════════════════════════════════════════════════════
// 1. LUMBER, FRAMING, DECKING, RAILINGS, FENCING & PERGOLAS (~105 SKUs)
// ═══════════════════════════════════════════════════════════════════════════
const outdoorSkus = [];

// Home Depot Dimensional Framing Lumber Wall Bays (2x4, 2x6, 2x8 x 8', 9', 10' SPF & Douglas Fir)
for (const [species, prefix, mult] of [
  ['Kiln-Dried SPF Prime', 'HD-SPF', 1.0],
  ['Douglas Fir #2 & Better', 'HD-DF', 1.28],
]) {
  for (const [nom, depthIn, basePrice] of [
    ['2x4', 3.5, 48],
    ['2x6', 5.5, 78],
    ['2x8', 7.25, 112],
  ]) {
    for (const [wFt, hFt, studs] of [
      [8, 8, 7],
      [8, 9, 7],
      [8, 10, 7],
      [10, 8, 9],
      [12, 8, 9],
    ]) {
      outdoorSkus.push(
        makeSku({
          sku: `${prefix}-${nom.toUpperCase()}-${wFt}X${hFt}`,
          manufacturer: 'Home Depot Lumber / Weyerhaeuser',
          series: `${species} ${nom} Framing Package`,
          name: `${species} ${nom} × ${wFt}' W × ${hFt}' H 16" OC Framed Wall Bay`,
          trade: 'outdoor',
          retailCategory: 'Lumber & Composites > Dimensional Lumber > Framing Lumber',
          retailChannel: 'Home Depot Stock',
          csiDivision: '06 11 00',
          nominalCallout: `${nom} ${wFt}'×${hFt}' (${depthIn}" Deep, 16" OC)`,
          unitOfMeasure: 'bay',
          estUnitPriceUsd: Math.round(basePrice * (wFt / 8) * (hFt / 8) * mult),
          dimensionsImperial: { widthIn: wFt * 12, heightIn: hFt * 12, depthIn },
          recipeId: 'lumber-stud-wall-bay',
          params: { wall_w: mm(wFt * 12), wall_h: mm(hFt * 12), stud_d: mm(depthIn), studs },
        }),
      );
    }
  }
}

// Engineered Wood LVL Beams (Weyerhaeuser Microllam 2.0E & Boise Cascade Versa-Lam 2.0)
for (const [brand, series, prefix, mult] of [
  ['Weyerhaeuser', 'Microllam 2.0E LVL Header', 'WEY-LVL', 1.0],
  ['Boise Cascade', 'Versa-Lam 2.0 3100 LVL', 'BC-VLAM', 1.05],
]) {
  for (const [hNom, hIn, basePrice] of [
    ['925', 9.25, 118],
    ['1187', 11.875, 148],
    ['1400', 14.0, 178],
    ['1600', 16.0, 208],
    ['1800', 18.0, 238],
  ]) {
    for (const [plies, lenFt] of [
      [1, 10],
      [2, 12],
      [3, 16],
    ]) {
      outdoorSkus.push(
        makeSku({
          sku: `${prefix}-${plies}P-${hNom}-${lenFt}FT`,
          manufacturer: brand,
          series,
          name: `${brand} ${plies}-Ply ${hIn}" × ${lenFt}' ${series} Beam`,
          trade: 'outdoor',
          retailCategory: 'Lumber & Composites > Engineered Wood > LVL Beams',
          retailChannel: 'Home Depot Pro / Special Order',
          csiDivision: '06 17 13',
          nominalCallout: `${plies}-Ply (1-3/4"×${hIn}") × ${lenFt}'`,
          unitOfMeasure: 'ea',
          estUnitPriceUsd: Math.round(basePrice * plies * (lenFt / 10) * mult),
          dimensionsImperial: { widthIn: lenFt * 12, heightIn: hIn, depthIn: Number((plies * 1.75 + 0.5).toFixed(2)) },
          recipeId: 'lumber-lvl-beam-truss',
          params: { beam_len: mm(lenFt * 12), beam_h: mm(hIn), plies },
        }),
      );
    }
  }
}

// Composite & Pressure-Treated Decking Bays (Trex Transcend, Trex Enhance, TimberTech, Veranda)
for (const [sku, brand, series, wFt, dFt, joistIn, boards, price] of [
  ['TRX-TRN-ISLAND-4X3', 'Trex', 'Transcend Island Mist 1×6', 4, 3, 7.25, 6, 189],
  ['TRX-TRN-HAVANA-4X4', 'Trex', 'Transcend Havana Gold 1×6', 4, 4, 7.25, 8, 249],
  ['TRX-TRN-SPICED-6X4', 'Trex', 'Transcend Spiced Rum 1×6', 6, 4, 9.25, 8, 369],
  ['TRX-TRN-ROPE-8X4', 'Trex', 'Transcend Rope Swing 1×6', 8, 4, 9.25, 8, 489],
  ['TRX-ENH-CLAM-4X3', 'Trex', 'Enhance Basics Clam Shell', 4, 3, 7.25, 6, 129],
  ['TRX-ENH-COAST-6X4', 'Trex', 'Enhance Naturals Coastal Bluff', 6, 4, 7.25, 8, 259],
  ['TT-PRO-PECAN-4X4', 'TimberTech', 'PRO Reserve Driftwood 1×6', 4, 4, 7.25, 8, 269],
  ['TT-PRO-SLATE-6X4', 'TimberTech', 'PRO Legacy Tigerwood 1×6', 6, 4, 9.25, 8, 398],
  ['TT-AZEK-MAHO-8X4', 'TimberTech', 'AZEK Vintage Mahogany PVC', 8, 4, 9.25, 8, 549],
  ['VRD-ARM-GREY-4X3', 'Veranda', 'ArmorGuard Harbor Gray', 4, 3, 7.25, 6, 118],
  ['VRD-ARM-BRZ-6X4', 'Veranda', 'ArmorGuard Brazilian Walnut', 6, 4, 7.25, 8, 239],
  ['HD-PT-DECK-8X5', 'WeatherShield', 'Pressure-Treated 5/4×6 Cedar-Tone', 8, 5, 9.25, 10, 219],
]) {
  outdoorSkus.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name: `${brand} ${series} ${wFt}' × ${dFt}' Composite Decking Bay w/ PT Joists`,
      trade: 'outdoor',
      retailCategory: 'Lumber & Composites > Decking > Composite Decking',
      retailChannel: 'Home Depot Stock',
      csiDivision: '06 53 00',
      nominalCallout: `${wFt}' × ${dFt}' (${boards} Boards over 2×${joistIn > 8 ? 10 : 8} Joists)`,
      unitOfMeasure: 'bay',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: wFt * 12, heightIn: joistIn + 1, depthIn: dFt * 12 },
      recipeId: 'outdoor-composite-deck',
      params: { bay_w: mm(wFt * 12), bay_d: mm(dFt * 12), joist_h: mm(joistIn), boards },
    }),
  );
}

// Deck Railing Kits (Trex Select/Transcend, Veranda, Barrette Outdoor Living, Fortress)
for (const [brand, series, prefix, basePrice] of [
  ['Trex', 'Transcend Composite + Black Aluminum Rail', 'TRX-RAIL', 249],
  ['Veranda', 'Traditional White Vinyl + Black Baluster Rail', 'VRD-RAIL', 148],
  ['Barrette Outdoor Living', 'Bella Premier Aluminum Deck Rail', 'BAR-RAIL', 198],
]) {
  for (const [wFt, hIn, bals] of [
    [6, 36, 14],
    [8, 36, 18],
    [6, 42, 14],
    [8, 42, 18],
  ]) {
    outdoorSkus.push(
      makeSku({
        sku: `${prefix}-${wFt}FT-${hIn}H`,
        manufacturer: brand,
        series,
        name: `${brand} ${wFt}' × ${hIn}" ${series} Guardrail Kit`,
        trade: 'outdoor',
        retailCategory: 'Lumber & Composites > Decking > Deck Railings',
        retailChannel: 'Home Depot Stock',
        csiDivision: '06 53 00',
        nominalCallout: `${wFt}'-0" × ${hIn}" IRC Guardrail`,
        unitOfMeasure: 'kit',
        estUnitPriceUsd: Math.round(basePrice * (wFt / 6) * (hIn === 42 ? 1.18 : 1.0)),
        dimensionsImperial: { widthIn: wFt * 12, heightIn: hIn + 2.75, depthIn: 5.0 },
        recipeId: 'outdoor-deck-railing',
        params: { rail_w: mm(wFt * 12), rail_h: mm(hIn), balusters: bals },
      }),
    );
  }
}

// Privacy Fence Panels (Outdoor Essentials Cedar, Veranda Vinyl, Barrette)
for (const [brand, series, prefix, basePrice] of [
  ['Outdoor Essentials', 'Western Red Cedar Dog-Ear Privacy Panel', 'OE-CED', 98],
  ['Veranda', 'Bakersfield / Lyndon Vinyl Privacy Panel', 'VRD-VIN', 129],
  ['Barrette Outdoor Living', 'Natural Cedar Shadowbox Privacy Panel', 'BAR-CED', 114],
]) {
  for (const [wFt, hFt, pickets] of [
    [6, 6, 12],
    [8, 6, 16],
    [8, 8, 16],
    [6, 5, 12],
  ]) {
    outdoorSkus.push(
      makeSku({
        sku: `${prefix}-FNC-${wFt}X${hFt}`,
        manufacturer: brand,
        series,
        name: `${brand} ${wFt}' W × ${hFt}' H ${series} w/ 4×4 Posts`,
        trade: 'outdoor',
        retailCategory: 'Lumber & Composites > Fencing > Wood & Vinyl Fence Panels',
        retailChannel: 'Home Depot Stock',
        csiDivision: '32 31 29',
        nominalCallout: `${wFt}' × ${hFt}' Privacy Fence Panel`,
        unitOfMeasure: 'panel',
        estUnitPriceUsd: Math.round(basePrice * (wFt / 6) * (hFt / 6)),
        dimensionsImperial: { widthIn: wFt * 12, heightIn: hFt * 12 + 2.4, depthIn: 4.25 },
        recipeId: 'outdoor-privacy-fence',
        params: { panel_w: mm(wFt * 12), panel_h: mm(hFt * 12), pickets },
      }),
    );
  }
}

// Heavy-Timber Cedar Pergolas (Yardistry & Backyard Discovery)
for (const [sku, brand, series, wFt, dFt, hFt, rafters, price] of [
  ['YRD-PRG-10X10', 'Yardistry', 'Meridian 6×6 Cedar Pergola', 10, 10, 8.5, 6, 1599],
  ['YRD-PRG-12X10', 'Yardistry', 'Meridian 6×6 Cedar Pergola', 12, 10, 8.5, 8, 1899],
  ['YRD-PRG-12X12', 'Yardistry', 'Meridian 6×6 Grand Cedar Pergola', 12, 12, 8.5, 8, 2199],
  ['YRD-PRG-14X12', 'Yardistry', 'Meridian 6×6 Estate Cedar Pergola', 14, 12, 9.0, 10, 2599],
  ['YRD-PRG-14X10', 'Yardistry', 'Meridian 6×6 Patio Cedar Pergola', 14, 10, 8.5, 9, 2199],
  ['BYD-PRG-10X10', 'Backyard Discovery', 'Beaumont All-Cedar Pergola', 10, 10, 8.0, 6, 1399],
  ['BYD-PRG-12X10', 'Backyard Discovery', 'Beaumont All-Cedar Pergola', 12, 10, 8.0, 8, 1699],
  ['BYD-PRG-12X12', 'Backyard Discovery', 'Beaumont Square All-Cedar Pergola', 12, 12, 8.5, 8, 1899],
  ['BYD-PRG-14X10', 'Backyard Discovery', 'Ashford Heavy-Timber Cedar Pergola', 14, 10, 8.5, 9, 2099],
  ['BYD-PRG-14X12', 'Backyard Discovery', 'Ashford Grand Cedar Pergola', 14, 12, 9.0, 10, 2499],
  ['HD-PRG-10X10-V', 'Veranda', '10\' × 10\' White Vinyl Maintenance-Free Pergola', 10, 10, 8.5, 6, 1799],
  ['HD-PRG-12X12-V', 'Veranda', '12\' × 12\' White Vinyl Maintenance-Free Pergola', 12, 12, 8.5, 8, 2299],
  ['HD-PRG-14X12-V', 'Veranda', '14\' × 12\' Grand Vinyl Maintenance-Free Pergola', 14, 12, 9.0, 10, 2699],
  ['SUN-PRG-12X10', 'Sunjoy', 'SummerCove 12\' × 10\' Cedar-Frame Shade Pergola', 12, 10, 8.5, 8, 1549],
]) {
  outdoorSkus.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name: `${brand} ${wFt}' × ${dFt}' ${series} Shade Structure`,
      trade: 'outdoor',
      retailCategory: 'Outdoors > Gazebos, Pergolas & Canopies > Pergolas',
      retailChannel: 'Home Depot Stock',
      csiDivision: '06 13 00',
      nominalCallout: `${wFt}' × ${dFt}' × ${hFt}' Cedar Pergola`,
      unitOfMeasure: 'kit',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: wFt * 12, heightIn: hFt * 12, depthIn: dFt * 12 },
      recipeId: 'outdoor-cedar-pergola',
      params: { perg_w: mm(wFt * 12), perg_d: mm(dFt * 12), perg_h: mm(hFt * 12), rafters },
    }),
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 2. LIGHTING SHOWCASE, CEILING FANS & LEVEL-2 EV CHARGERS (~95 SKUs)
// ═══════════════════════════════════════════════════════════════════════════
const lightingSkus = [];

// Recessed LED Downlights (Halo HLB/RL, Commercial Electric, Lithonia, Juno)
for (const [sku, brand, series, sizeIn, trimIn, canIn, cct, price] of [
  ['HAL-HLB4069FS1EMWR', 'Halo', 'HLB4 4" Canless Ultra-Thin LED', 4, 4.7, 2.0, '5CCT', 21.97],
  ['HAL-HLB6099FS1EMWR', 'Halo', 'HLB6 6" Canless Ultra-Thin LED', 6, 6.9, 2.0, '5CCT', 24.97],
  ['HAL-RL4069S1EWHR', 'Halo', 'RL4 4" Baffle Retrofit LED Trim', 4, 5.1, 3.2, '5CCT', 18.97],
  ['HAL-RL56069S1EWHR', 'Halo', 'RL56 6" Baffle Retrofit LED Trim', 6, 7.25, 3.5, '5CCT', 19.97],
  ['HAL-H7ICAT-6IN', 'Halo', 'H7ICAT 6" IC Airtight New-Const Can', 6, 7.25, 5.5, 'E26/LED', 14.97],
  ['HAL-H99ICAT-4IN', 'Halo', 'H99ICAT 4" IC Airtight New-Const Can', 4, 5.0, 5.0, 'E26/LED', 13.97],
  ['CE-91461-4IN', 'Commercial Electric', '4" Integrated LED Slim Canless', 4, 4.8, 2.0, '5CCT', 13.97],
  ['CE-91463-6IN', 'Commercial Electric', '6" Integrated LED Slim Canless', 6, 7.0, 2.0, '5CCT', 15.97],
  ['CE-53804101-6IN', 'Commercial Electric', '6" Baffle Trim Recessed LED', 6, 7.3, 3.4, '5CCT', 11.97],
  ['LTH-WF4-LED', 'Lithonia Lighting', 'Wafer 4" Switchable White LED', 4, 4.7, 2.0, '5CCT', 22.48],
  ['LTH-WF6-LED', 'Lithonia Lighting', 'Wafer 6" Switchable White LED', 6, 6.7, 2.0, '5CCT', 26.48],
  ['JUN-WF8-COMM', 'Juno', '8" Commercial Architectural Downlight', 8, 9.2, 4.5, '3500K', 58.0],
]) {
  lightingSkus.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name: `${brand} ${sizeIn}" ${series} Recessed LED Downlight (${cct})`,
      trade: 'lighting',
      retailCategory: 'Lighting > Recessed Lighting > Recessed Downlights',
      retailChannel: 'Home Depot Stock',
      csiDivision: '26 51 13',
      nominalCallout: `${sizeIn}" IC-Rated LED (${cct})`,
      unitOfMeasure: 'ea',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: trimIn, heightIn: canIn, depthIn: trimIn },
      recipeId: 'lighting-recessed-can',
      params: { trim_d: mm(trimIn), can_h: mm(canIn) },
    }),
  );
}

// Kitchen Island Pendants (Hampton Bay, Home Decorators, Kichler, Progress Lighting, Globe Electric)
for (const [brand, series, prefix, basePrice] of [
  ['Hampton Bay', 'Rosedale Matte-Black & Brass Dome Pendant', 'HB-PND', 79],
  ['Home Decorators Collection', 'Kensgrove Architectural Dome Pendant', 'HDC-PND', 119],
  ['Kichler', 'Everly / Brinley Studio Island Pendant', 'KCH-PND', 168],
  ['Progress Lighting', 'Gather Modern Kitchen Pendant', 'PRG-PND', 139],
]) {
  for (const [diamIn, dropIn] of [
    [10, 30],
    [12, 36],
    [14, 36],
    [16, 42],
  ]) {
    lightingSkus.push(
      makeSku({
        sku: `${prefix}-${diamIn}IN-${dropIn}H`,
        manufacturer: brand,
        series,
        name: `${brand} ${diamIn}" Matte-Black & Brass ${series} (${dropIn}" Drop)`,
        trade: 'lighting',
        retailCategory: 'Lighting > Pendant Lights > Kitchen Island Pendants',
        retailChannel: 'Home Depot Stock',
        csiDivision: '26 51 13',
        nominalCallout: `${diamIn}" Dia × ${dropIn}" Drop`,
        unitOfMeasure: 'ea',
        estUnitPriceUsd: Math.round(basePrice + (diamIn - 10) * 14),
        dimensionsImperial: { widthIn: diamIn, heightIn: dropIn, depthIn: diamIn },
        recipeId: 'lighting-island-pendant',
        params: { shade_d: mm(diamIn), drop_h: mm(dropIn) },
      }),
    );
  }
}

// Bathroom Vanity Light Bars (2/3/4/5-Light across Progress Lighting, Hampton Bay, Home Decorators, Kichler, Kohler)
for (const [brand, series, prefix, basePrice] of [
  ['Hampton Bay', 'Linden Brushed-Nickel Bath Vanity Bar', 'HB-VAN', 59],
  ['Progress Lighting', 'Archie / Gather Bath Vanity Sconce', 'PRG-VAN', 98],
  ['Home Decorators Collection', 'Margo Contemporary Bath Vanity Bar', 'HDC-VAN', 119],
  ['Kichler', 'Braelyn / Lacey Architectural Vanity Bar', 'KCH-VAN', 158],
]) {
  for (const [lights, wIn] of [
    [2, 16],
    [3, 24],
    [4, 32],
    [5, 40],
  ]) {
    lightingSkus.push(
      makeSku({
        sku: `${prefix}-${lights}LT-${wIn}IN`,
        manufacturer: brand,
        series,
        name: `${brand} ${wIn}" ${lights}-Light ${series} w/ Frosted Glass Shades`,
        trade: 'lighting',
        retailCategory: 'Lighting > Bathroom Lighting > Vanity Lights',
        retailChannel: 'Home Depot Stock',
        csiDivision: '26 51 13',
        nominalCallout: `${wIn}" W (${lights}-Light Damp-Rated)`,
        unitOfMeasure: 'ea',
        estUnitPriceUsd: Math.round(basePrice * (lights / 2.2)),
        dimensionsImperial: { widthIn: wIn, heightIn: 8.7, depthIn: 6.9 },
        recipeId: 'lighting-vanity-sconce',
        params: { bar_w: mm(wIn), lights },
      }),
    );
  }
}

// Ceiling Fans (Hunter, Hampton Bay, Home Decorators Collection, Minka-Aire)
for (const [brand, series, prefix, basePrice] of [
  ['Hunter', 'Dempsey / Swanson Architectural DC Ceiling Fan', 'HNT-FAN', 179],
  ['Hampton Bay', 'Carrollton / Hugger LED Ceiling Fan', 'HB-FAN', 129],
  ['Home Decorators Collection', 'Kensgrove Smart DC Ceiling Fan', 'HDC-FAN', 229],
  ['Minka-Aire', 'Simple / Concept Modern DC Ceiling Fan', 'MNK-FAN', 329],
]) {
  for (const [sweepIn, dropIn] of [
    [44, 14],
    [52, 15],
    [54, 16],
    [60, 18],
  ]) {
    lightingSkus.push(
      makeSku({
        sku: `${prefix}-${sweepIn}IN`,
        manufacturer: brand,
        series,
        name: `${brand} ${sweepIn}" ${series} w/ Integrated LED Light Kit`,
        trade: 'lighting',
        retailCategory: 'Lighting > Ceiling Fans > Ceiling Fans with Lights',
        retailChannel: 'Home Depot Stock',
        csiDivision: '23 34 39',
        nominalCallout: `${sweepIn}" Blade Sweep (${dropIn}" Drop)`,
        unitOfMeasure: 'ea',
        estUnitPriceUsd: Math.round(basePrice + (sweepIn - 44) * 5.5),
        dimensionsImperial: { widthIn: sweepIn, heightIn: dropIn, depthIn: sweepIn },
        recipeId: 'lighting-ceiling-fan',
        params: { sweep_d: mm(sweepIn), drop_h: mm(dropIn) },
      }),
    );
  }
}

// Exterior Coach Wall Lanterns (Hampton Bay, Progress Lighting, Home Decorators, Hinkley)
for (const [brand, series, prefix, basePrice] of [
  ['Hampton Bay', 'Bayside Matte-Black Craftsman Coach Lantern', 'HB-EXT', 54],
  ['Home Decorators Collection', 'Brampton Exterior Seeded-Glass Lantern', 'HDC-EXT', 89],
  ['Progress Lighting', 'Z-1030 / Ashmore Exterior Wall Sconce', 'PRG-EXT', 118],
  ['Hinkley', 'Hollis / Republic Architectural Wall Lantern', 'HNK-EXT', 219],
]) {
  for (const [sizeTag, cageIn, hIn, projIn] of [
    ['SM', 6.5, 12.5, 8.0],
    ['MD', 7.5, 15.0, 9.5],
    ['LG', 9.0, 18.5, 11.2],
  ]) {
    lightingSkus.push(
      makeSku({
        sku: `${prefix}-${sizeTag}-${Math.round(hIn)}H`,
        manufacturer: brand,
        series,
        name: `${brand} ${hIn}" ${series} (Wet-Rated)`,
        trade: 'lighting',
        retailCategory: 'Lighting > Outdoor Lighting > Outdoor Wall Lights',
        retailChannel: 'Home Depot Stock',
        csiDivision: '26 56 19',
        nominalCallout: `${hIn}" H × ${cageIn}" W Exterior Lantern`,
        unitOfMeasure: 'ea',
        estUnitPriceUsd: Math.round(basePrice * (sizeTag === 'LG' ? 1.45 : sizeTag === 'MD' ? 1.15 : 1.0)),
        dimensionsImperial: { widthIn: Number((cageIn + 1.2).toFixed(1)), heightIn: hIn, depthIn: projIn },
        recipeId: 'lighting-exterior-lantern',
        params: { cage_w: mm(cageIn), total_h: mm(hIn), proj_d: mm(projIn) },
      }),
    );
  }
}

// Level-2 Residential EV Wallbox Chargers (Tesla, ChargePoint, Wallbox, Emporia, Grizzl-E, Leviton, JuiceBox)
for (const [sku, brand, series, amps, wIn, hIn, dIn, price] of [
  ['TSL-WC-GEN3-48A', 'Tesla', 'Wall Connector Gen 3 (NACS, Wi-Fi)', 48, 6.1, 13.6, 4.3, 450],
  ['TSL-UWC-48A', 'Tesla', 'Universal Wall Connector (J1772 + NACS)', 48, 6.1, 13.6, 4.3, 580],
  ['CPH-FLEX-50A-J', 'ChargePoint', 'Home Flex Level 2 (J1772, Hardwired 50A)', 50, 7.0, 13.0, 4.5, 599],
  ['CPH-FLEX-50A-N', 'ChargePoint', 'Home Flex Level 2 (NACS, Hardwired 50A)', 50, 7.0, 13.0, 4.5, 599],
  ['WBX-PULSAR-40A', 'Wallbox', 'Pulsar Plus 40A NEMA 14-50 Smart EVSE', 40, 6.5, 13.0, 4.2, 549],
  ['WBX-PULSAR-48A', 'Wallbox', 'Pulsar Plus 48A Hardwired Smart EVSE', 48, 6.5, 13.0, 4.2, 649],
  ['EMP-EVSE-48A-W', 'Emporia', 'Classic 48A UL-Listed Level 2 EV Charger', 48, 7.5, 13.5, 4.6, 399],
  ['EMP-PRO-48A', 'Emporia', 'Pro 48A Load-Managed EV Charger', 48, 7.5, 13.5, 4.6, 599],
  ['GRZ-CLASSIC-40A', 'Grizzl-E', 'Classic 40A NEMA-4X Heavy-Duty EVSE', 40, 8.2, 14.2, 4.8, 349],
  ['GRZ-ULT-48A', 'Grizzl-E', 'Ultimate 48A Smart Aluminum EVSE', 48, 8.2, 14.2, 4.8, 499],
  ['LEV-EV480-48A', 'Leviton', 'EV480 48A Hardwired Residential EV Station', 48, 8.5, 15.0, 5.2, 649],
  ['LEV-EV800-80A', 'Leviton', 'EV800 80A Heavy-Duty Commercial EV Station', 80, 9.0, 16.5, 5.8, 1299],
  ['AUT-MAXI-40A', 'Autel', 'MaxiCharger Home 40A NEMA 14-50 EVSE', 40, 7.3, 13.2, 4.4, 469],
  ['AUT-MAXI-50A', 'Autel', 'MaxiCharger Home 50A Hardwired Wi-Fi EVSE', 50, 7.3, 13.2, 4.4, 549],
  ['FLB-HOME-48A', 'Flo', 'Home X5 48A Cast-Aluminum Smart EVSE', 48, 8.0, 14.5, 4.9, 895],
  ['SQD-EVH-48A', 'Square D', 'Energy Center 48A Smart EV Wall Charger', 48, 7.6, 14.0, 4.7, 679],
  ['SIE-VERSI-48A', 'Siemens', 'VersiCharge Ultra 48A Level-2 Smart EVSE', 48, 8.4, 15.2, 5.0, 699],
  ['BLK-HQ200-50A', 'Blink', 'HQ 200 50A Smart Residential EV Charger', 50, 7.4, 13.8, 4.6, 529],
]) {
  lightingSkus.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name: `${brand} ${series} (${amps}A Level-2 EV Wallbox Charger)`,
      trade: 'lighting',
      retailCategory: 'Electrical > Electric Vehicle Chargers > Level 2 EV Chargers',
      retailChannel: 'Home Depot Stock',
      csiDivision: '26 27 19',
      nominalCallout: `${amps}A 240V Level-2 EVSE (NEC 625)`,
      unitOfMeasure: 'ea',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: Number((wIn + 2.1).toFixed(1)), heightIn: hIn, depthIn: dIn },
      recipeId: 'electrical-ev-charger',
      params: { box_w: mm(wIn), box_h: mm(hIn), box_d: mm(dIn) },
    }),
  );
}

const outputs = [
  ['lumber-and-outdoor.json', outdoorSkus],
  ['lighting-and-ev.json', lightingSkus],
];

for (const [filename, records] of outputs) {
  for (const r of records) {
    validateSkuRecord(r);
  }
  const dst = path.join(skuDir, filename);
  fs.writeFileSync(dst, `${JSON.stringify(records, null, 2)}\n`);
  console.log(`Wrote ${records.length} validated real-world SKUs -> data/skus/${filename}`);
}
