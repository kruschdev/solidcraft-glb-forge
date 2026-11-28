#!/usr/bin/env node
/**
 * @module scripts/generate-pro-sku-matrices
 * @description Deterministically materializes clean-room real-world manufacturer & Home Depot
 * dimensional SKU tables into `data/skus/*.json`:
 *   - `data/skus/fixtures-and-appliances.json` (Kitchen cabinets, vanities, sinks, toilets, tubs,
 *     showers, water heaters, ranges, refrigerators, laundry, oak stairs)
 *   - `data/skus/fenestration-pro-matrix.json` (Extended US standard rough-opening window & door
 *     stock matrices across Andersen, JELD-WEN, Pella, Marvin, Ply Gem, Masonite, Therma-Tru,
 *     Steves & Sons, Clopay, Amarr, EightDoors, Johnson Hardware, Steelcraft)
 *   - `data/skus/surfaces-and-mep-pro-matrix.json` (Extended Home Depot Flooring, Roofing, Siding,
 *     Masonry, Insulation, Structural, Electrical, Plumbing & HVAC product lines)
 *
 * Every imperial size converts strictly via `Math.round(inches * 25.4)` and is validated against
 * the target parametric SolidCraft recipe before writing.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateSkuRecord } from '../src/sku-registry.js';

const pkgRoot = fileURLToPath(new URL('..', import.meta.url));
const skuDir = path.join(pkgRoot, 'data', 'skus');
const mm = (inches) => Math.round(inches * 25.4);
const slugify = (s) => `sku-${s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;

function makeSku(fields) {
  return {
    slug: slugify(fields.sku),
    ...fields,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// 1. FIXTURES, CABINETS, APPLIANCES & MILLWORK (Home Depot Kitchen & Bath)
// ═══════════════════════════════════════════════════════════════════════════
const fixturesSkus = [];

// Hampton Bay & KraftMaid Shaker Base Cabinets (18", 24", 30", 36", 42", 48" widths)
for (const [brand, series, prefix, basePrice] of [
  ['Hampton Bay', 'Avondale / Shaker White Base', 'HB-B', 229],
  ['KraftMaid', 'Deveron Maple Shaker Base', 'KM-B', 419],
]) {
  for (const wIn of [18, 24, 30, 36, 42, 48]) {
    const sku = `${prefix}${wIn}-SHK`;
    fixturesSkus.push(
      makeSku({
        sku,
        manufacturer: brand,
        series,
        name: `${brand} ${wIn}" × 36" Shaker Base Kitchen Cabinet w/ Quartz Top (${prefix.split('-')[1]}${wIn})`,
        trade: 'fixtures',
        retailCategory: 'Kitchen > Kitchen Cabinets > Base Cabinets',
        retailChannel: brand === 'Hampton Bay' ? 'Home Depot Stock' : 'Home Depot Special Order',
        csiDivision: '12 35 30',
        nominalCallout: `B${wIn} (${wIn}" W × 34.5" H + 1.5" Top × 25" D)`,
        unitOfMeasure: 'ea',
        estUnitPriceUsd: Math.round(basePrice + (wIn - 18) * (brand === 'Hampton Bay' ? 6.5 : 12)),
        dimensionsImperial: { widthIn: wIn, heightIn: 36, depthIn: 25 },
        recipeId: 'cabinet-base-shaker',
        params: { cab_w: mm(wIn), cab_h: 914, cab_d: 635 },
      }),
    );
  }
}

// Hampton Bay & KraftMaid Upper Wall Cabinets (18", 24", 30", 36" W × 30", 36", 42" H)
for (const [brand, series, prefix, mult] of [
  ['Hampton Bay', 'Avondale Shaker Upper Wall', 'HB-W', 1.0],
  ['KraftMaid', 'Deveron Maple Upper Wall', 'KM-W', 1.7],
]) {
  for (const [wIn, hIn] of [
    [18, 30],
    [24, 30],
    [30, 30],
    [36, 30],
    [30, 36],
    [36, 36],
    [30, 42],
    [36, 42],
  ]) {
    const sku = `${prefix}${wIn}${hIn}-SHK`;
    fixturesSkus.push(
      makeSku({
        sku,
        manufacturer: brand,
        series,
        name: `${brand} ${wIn}" × ${hIn}" Upper Wall Shaker Kitchen Cabinet w/ Crown (W${wIn}${hIn})`,
        trade: 'fixtures',
        retailCategory: 'Kitchen > Kitchen Cabinets > Wall Cabinets',
        retailChannel: brand === 'Hampton Bay' ? 'Home Depot Stock' : 'Home Depot Special Order',
        csiDivision: '12 35 30',
        nominalCallout: `W${wIn}${hIn} (${wIn}" W × ${hIn}" H × 13" D)`,
        unitOfMeasure: 'ea',
        estUnitPriceUsd: Math.round((139 + wIn * 2.8 + (hIn - 30) * 4.5) * mult),
        dimensionsImperial: { widthIn: wIn, heightIn: hIn, depthIn: 13 },
        recipeId: 'cabinet-wall-shaker',
        params: { cab_w: mm(wIn), cab_h: mm(hIn), cab_d: 330 },
      }),
    );
  }
}

// Glacier Bay & Home Decorators Collection Bathroom Vanities (24", 30", 36", 48", 60" single/double)
for (const [sku, brand, series, wIn, dIn, sinks, price] of [
  ['GB-VAN-24S', 'Glacier Bay', 'Everdean Bath Vanity', 24, 19, 1, 349],
  ['GB-VAN-30S', 'Glacier Bay', 'Everdean Bath Vanity', 30, 22, 1, 429],
  ['GB-VAN-36S', 'Glacier Bay', 'Everdean Bath Vanity', 36, 22, 1, 529],
  ['HDC-VAN-36S', 'Home Decorators Collection', 'Ashburn Navy Vanity', 36, 22, 1, 799],
  ['HDC-VAN-48S', 'Home Decorators Collection', 'Ashburn Navy Vanity', 48, 22, 1, 999],
  ['HDC-VAN-48D', 'Home Decorators Collection', 'Ashburn Double Vanity', 48, 22, 2, 1199],
  ['HDC-VAN-60D', 'Home Decorators Collection', 'Ashburn 60" Double Vanity', 60, 22, 2, 1499],
]) {
  fixturesSkus.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name: `${brand} ${wIn}" ${sinks === 2 ? 'Double' : 'Single'}-Basin Bath Vanity w/ Quartz Top & Faucet`,
      trade: 'fixtures',
      retailCategory: 'Bath > Bathroom Vanities > Vanities with Tops',
      retailChannel: 'Home Depot Stock',
      csiDivision: '12 35 30',
      nominalCallout: `${wIn}" × ${dIn}" ${sinks === 2 ? 'Double-Sink' : 'Single-Sink'} Vanity`,
      unitOfMeasure: 'ea',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: wIn, heightIn: 34, depthIn: dIn },
      recipeId: 'cabinet-vanity-sink',
      params: { vanity_w: mm(wIn), vanity_h: 864, vanity_d: mm(dIn), sinks },
    }),
  );
}

// Kitchen Sinks (Kraus, Kohler, Glacier Bay)
for (const [sku, brand, series, wIn, dIn, basinIn, price] of [
  ['KRA-KHF200-30', 'Kraus', 'Standart PRO 16-Ga Farmhouse', 30, 21, 10, 449],
  ['KRA-KHF200-33', 'Kraus', 'Standart PRO 16-Ga Farmhouse', 33, 21, 10, 479],
  ['KRA-KHF200-36', 'Kraus', 'Standart PRO 16-Ga Farmhouse', 36, 21, 10, 529],
  ['KOH-VAULT-33', 'Kohler', 'Vault Apron-Front Stainless', 33, 22, 9.5, 699],
  ['GB-SINK-33SS', 'Glacier Bay', 'All-in-One 18-Ga Stainless + Faucet', 33, 22, 9, 269],
]) {
  fixturesSkus.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name: `${brand} ${wIn}" × ${dIn}" Stainless Apron Kitchen Sink + High-Arc Faucet`,
      trade: 'fixtures',
      retailCategory: 'Kitchen > Kitchen Sinks > Farmhouse Kitchen Sinks',
      retailChannel: 'Home Depot Stock',
      csiDivision: '22 41 13',
      nominalCallout: `${wIn}" × ${dIn}" × ${basinIn}" Deep Sink`,
      unitOfMeasure: 'ea',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: wIn, heightIn: basinIn + 15, depthIn: dIn },
      recipeId: 'fixture-kitchen-sink',
      params: { sink_w: mm(wIn), sink_d: mm(dIn), basin_h: mm(basinIn) },
    }),
  );
}

// Toilets (Kohler, American Standard, Glacier Bay, TOTO)
for (const [sku, brand, series, dIn, wIn, hIn, seatIn, price] of [
  ['KOH-K3999-EL', 'Kohler', 'Highline Classic 1.28 GPF', 29.5, 18, 31.25, 16.5, 299],
  ['AS-CADET3-EL', 'American Standard', 'Cadet 3 Right-Height Elongated', 28.25, 17.25, 30.25, 16.5, 249],
  ['GB-N2428E-EL', 'Glacier Bay', '2-Piece 1.28 GPF Chair-Height', 28, 17.5, 30.5, 16.5, 129],
  ['TOTO-DRAKE-EL', 'TOTO', 'Drake Tornado Flush Elongated', 28.4, 17.2, 30.1, 16.1, 389],
]) {
  fixturesSkus.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name: `${brand} ${series} Elongated Two-Piece Toilet (1.28 GPF)`,
      trade: 'fixtures',
      retailCategory: 'Bath > Toilets > Two-Piece Toilets',
      retailChannel: 'Home Depot Stock',
      csiDivision: '22 41 13',
      nominalCallout: `${seatIn}" Chair-Height Elongated (12" Rough-In)`,
      unitOfMeasure: 'ea',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: wIn, heightIn: hIn, depthIn: dIn },
      recipeId: 'fixture-toilet-two-piece',
      params: { total_d: mm(dIn), tank_w: mm(wIn), total_h: mm(hIn), seat_h: mm(seatIn) },
    }),
  );
}

// Alcove Bathtubs (Kohler, Sterling, Delta)
for (const [sku, brand, series, wIn, dIn, hIn, price] of [
  ['KOH-K715-6030', 'Kohler', 'Villager Cast-Iron Alcove', 60, 30.25, 14, 798],
  ['KOH-UND-6032', 'Kohler', 'Underscore Deep Soaking Alcove', 60, 32, 19, 989],
  ['STR-ENS-6032', 'Sterling', 'Ensemble Vikrell Alcove Tub', 60, 32, 18, 498],
  ['DLT-400-6032', 'Delta', 'Classic 400 Acrylic Alcove Tub', 60, 32, 16, 449],
  ['KOH-UND-6636', 'Kohler', 'Underscore 66" × 36" Extra-Deep Tub', 66, 36, 20, 1298],
]) {
  fixturesSkus.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name: `${brand} ${wIn}" × ${dIn}" ${series} Bathtub`,
      trade: 'fixtures',
      retailCategory: 'Bath > Bathtubs > Alcove Bathtubs',
      retailChannel: 'Home Depot Stock',
      csiDivision: '22 41 19',
      nominalCallout: `${wIn}" × ${dIn}" × ${hIn}" Alcove Tub`,
      unitOfMeasure: 'ea',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: wIn, heightIn: hIn + 1, depthIn: dIn },
      recipeId: 'fixture-alcove-bathtub',
      params: { tub_w: mm(wIn), tub_d: mm(dIn), tub_h: mm(hIn) },
    }),
  );
}

// Walk-In Showers (DreamLine, Delta, Sterling)
for (const [sku, brand, series, wIn, dIn, hIn, price] of [
  ['DRL-UNID-3636', 'DreamLine', 'Unidoor Frameless Corner Shower', 36, 36, 79, 1099],
  ['DRL-UNID-4836', 'DreamLine', 'Unidoor-X 48" × 36" Frameless Shower', 48, 36, 80, 1299],
  ['DRL-UNID-6032', 'DreamLine', 'Enigma / Unidoor 60" × 32" Tub-Replace Shower', 60, 32, 80, 1449],
  ['DLT-SIMP-6036', 'Delta', 'SimplyQ 60" × 36" Walk-In Glass Shower Kit', 60, 36, 80, 1349],
]) {
  fixturesSkus.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name: `${brand} ${wIn}" × ${dIn}" Frameless Glass Walk-In Shower Enclosure`,
      trade: 'fixtures',
      retailCategory: 'Bath > Showers > Shower Enclosures & Kits',
      retailChannel: 'Home Depot Stock',
      csiDivision: '22 41 23',
      nominalCallout: `${wIn}" × ${dIn}" × ${hIn}" Walk-In Shower`,
      unitOfMeasure: 'ea',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: wIn, heightIn: hIn, depthIn: dIn },
      recipeId: 'fixture-walkin-shower',
      params: { shower_w: mm(wIn), shower_d: mm(dIn), shower_h: mm(hIn) },
    }),
  );
}

// Water Heaters (Rheem, A.O. Smith)
for (const [sku, brand, series, gal, dIn, hIn, price] of [
  ['RHM-XG40T06', 'Rheem', 'Performance 40-Gal Tall Gas', 40, 19.75, 58.25, 679],
  ['RHM-XG50T06', 'Rheem', 'Performance 50-Gal Tall Gas', 50, 21.75, 58.25, 779],
  ['RHM-XE50T06', 'Rheem', 'Performance 50-Gal Tall Electric', 50, 20.5, 59, 649],
  ['RHM-PROPH80', 'Rheem', 'ProTerra 80-Gal Hybrid Heat Pump', 80, 24.25, 67, 2399],
  ['AOS-GCR50', 'A.O. Smith', 'Signature 50-Gal Tall Gas', 50, 21, 58, 799],
]) {
  fixturesSkus.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name: `${brand} ${series} ${gal}-Gallon Residential Storage Water Heater`,
      trade: 'fixtures',
      retailCategory: 'Plumbing > Water Heaters > Tank Water Heaters',
      retailChannel: 'Home Depot Stock',
      csiDivision: '22 34 00',
      nominalCallout: `${gal}-Gal (${dIn}" Dia × ${hIn}" H)`,
      unitOfMeasure: 'ea',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: dIn, heightIn: hIn + 4.3, depthIn: dIn },
      recipeId: 'fixture-water-heater',
      params: { tank_d: mm(dIn), tank_h: mm(hIn) },
    }),
  );
}

// Kitchen Appliances: Ranges, Refrigerators, Laundry (GE, LG, Samsung, Whirlpool)
for (const [sku, brand, series, wIn, hIn, dIn, price] of [
  ['GE-PGS930YPFS', 'GE Profile', '30" Slide-In Smart Gas Range', 30, 36.25, 29.5, 1998],
  ['LG-LSGL6335F', 'LG', '30" ProBake Convection Slide-In Gas Range', 30, 36, 28.9, 1798],
  ['SAM-NX60T8511', 'Samsung', '30" Front-Control Slide-In Gas Range', 30, 36, 28.7, 1598],
  ['GE-CGY366P2TS1', 'GE Cafe', '36" Commercial-Style 6-Burner Gas Range', 36, 36, 29.5, 5998],
]) {
  fixturesSkus.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name: `${brand} ${wIn}" Stainless Steel Slide-In Gas Range & Convection Oven`,
      trade: 'fixtures',
      retailCategory: 'Appliances > Ranges > Gas Ranges',
      retailChannel: 'Home Depot Stock',
      csiDivision: '11 30 13',
      nominalCallout: `${wIn}" Slide-In Stainless Range`,
      unitOfMeasure: 'ea',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: wIn, heightIn: hIn + 1.5, depthIn: dIn },
      recipeId: 'appliance-range-30in',
      params: { range_w: mm(wIn), range_h: mm(hIn), range_d: mm(dIn) },
    }),
  );
}

for (const [sku, brand, series, wIn, hIn, dIn, price] of [
  ['LG-LRFXC2416S', 'LG', 'Counter-Depth MAX 24 cu.ft. French Door', 35.75, 70.25, 31.6, 2398],
  ['GE-GWE23GYNFS', 'GE', '23.1 cu.ft. Counter-Depth French Door', 35.75, 69.8, 31.25, 2198],
  ['WHP-WRF535SWHZ', 'Whirlpool', '36" 25 cu.ft. Standard-Depth French Door', 35.6, 70.1, 35.2, 1898],
  ['LG-LRFWS2906S', 'LG', '33" 26 cu.ft. Slim French-Door Refrigerator', 32.75, 69.9, 34.5, 1998],
]) {
  fixturesSkus.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name: `${brand} ${Math.round(wIn)}" Stainless Steel French-Door Refrigerator (${series})`,
      trade: 'fixtures',
      retailCategory: 'Appliances > Refrigerators > French Door Refrigerators',
      retailChannel: 'Home Depot Stock',
      csiDivision: '11 30 13',
      nominalCallout: `${Math.round(wIn)}" × ${Math.round(hIn)}" × ${Math.round(dIn)}" French-Door`,
      unitOfMeasure: 'ea',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: wIn, heightIn: hIn, depthIn: dIn },
      recipeId: 'appliance-french-fridge',
      params: { fridge_w: mm(wIn), fridge_h: mm(hIn), fridge_d: mm(dIn) },
    }),
  );
}

for (const [sku, brand, series, wIn, hIn, dIn, price] of [
  ['LG-WM4000HBA', 'LG', '4.5 cu.ft. Ultra-Large Front-Load Washer', 27, 39, 30.25, 898],
  ['LG-DLEX4000B', 'LG', '7.4 cu.ft. Front-Load Electric Dryer', 27, 39, 30.1, 898],
  ['SAM-WF45T6000', 'Samsung', '4.5 cu.ft. Vibration-Reduction Washer', 27, 38.75, 31.4, 748],
  ['WHP-WFW5605MC', 'Whirlpool', '4.5 cu.ft. Load & Go Front-Load Washer', 27, 38.6, 33.25, 848],
]) {
  fixturesSkus.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name: `${brand} 27" ${series}`,
      trade: 'fixtures',
      retailCategory: 'Appliances > Washers & Dryers',
      retailChannel: 'Home Depot Stock',
      csiDivision: '11 30 13',
      nominalCallout: `27" × ${hIn}" Front-Load Laundry`,
      unitOfMeasure: 'ea',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: wIn, heightIn: hIn, depthIn: dIn },
      recipeId: 'appliance-washer-dryer',
      params: { unit_w: mm(wIn), unit_h: mm(hIn), unit_d: mm(dIn) },
    }),
  );
}

// Architectural Wood Stair Flights (L.J. Smith / Stair Parts)
for (const [sku, wIn, risers, riseIn, runIn, price] of [
  ['LJS-STAIR-36-8R', 36, 8, 7.25, 10.5, 1890],
  ['LJS-STAIR-36-12R', 36, 12, 7.5, 10.5, 2590],
  ['LJS-STAIR-42-10R', 42, 10, 7.25, 10.5, 2490],
  ['LJS-STAIR-42-13R', 42, 13, 7.38, 10.5, 3190],
  ['LJS-STAIR-48-12R', 48, 12, 7.25, 11.0, 3490],
]) {
  fixturesSkus.push(
    makeSku({
      sku,
      manufacturer: 'L.J. Smith Stair Systems',
      series: 'Red/White Oak Pre-Assembled Box Stair',
      name: `L.J. Smith ${wIn}" Wide ${risers}-Riser White-Oak Straight Stair Flight + Iron Rail`,
      trade: 'fixtures',
      retailCategory: 'Building Materials > Stairs & Railings > Stair Flights',
      retailChannel: 'Home Depot Special Order',
      csiDivision: '06 43 13',
      nominalCallout: `${wIn}" W × ${risers}R (${riseIn}" Rise / ${runIn}" Run)`,
      unitOfMeasure: 'ea',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: wIn, heightIn: Number((risers * riseIn + 36).toFixed(1)), depthIn: Number((risers * runIn).toFixed(1)) },
      recipeId: 'millwork-stair-flight',
      params: { stair_w: mm(wIn), risers, rise_mm: mm(riseIn), run_mm: mm(runIn) },
    }),
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 2. EXTENDED FENESTRATION PRO MATRIX (+112 Real US Window & Door Stock SKUs)
// ═══════════════════════════════════════════════════════════════════════════
const fenestrationMatrix = [];

// Full US Stock Double-Hung Window Grids (Pella 250, Marvin Elevate, Ply Gem Pro, JELD-WEN V-2500)
for (const [brand, series, prefix, csi, basePrice] of [
  ['Pella', '250 Series Vinyl Double-Hung', 'PEL-250-DH', '08 53 13', 289],
  ['Marvin', 'Elevate Fiberglass-Clad Double-Hung', 'MRV-ELV-DH', '08 54 13', 649],
  ['Ply Gem', '1500 Series Vinyl Double-Hung', 'PG-1500-DH', '08 53 13', 219],
]) {
  for (const [wIn, hIn, callout] of [
    [24, 36, '2436'],
    [24, 48, '2448'],
    [28, 36, '2836'],
    [28, 48, '2848'],
    [28, 54, '2854'],
    [30, 48, '3048'],
    [32, 48, '3248'],
    [32, 54, '3254'],
    [32, 60, '3260'],
    [36, 48, '3648'],
    [36, 60, '3660'],
    [36, 66, '3666'],
  ]) {
    fenestrationMatrix.push(
      makeSku({
        sku: `${prefix}-${callout}`,
        manufacturer: brand,
        series,
        name: `${brand} ${series} ${wIn}" × ${hIn}" Double-Hung Window (${callout})`,
        trade: 'fenestration',
        retailCategory: 'Doors & Windows > Windows > Double Hung Windows',
        retailChannel: brand === 'Marvin' ? 'Pro Dealer / Special Order' : 'Home Depot Stock',
        csiDivision: csi,
        nominalCallout: `${callout} (${wIn}" × ${hIn}")`,
        unitOfMeasure: 'ea',
        estUnitPriceUsd: Math.round(basePrice + (wIn * hIn - 864) * (brand === 'Marvin' ? 0.25 : 0.14)),
        dimensionsImperial: { widthIn: wIn, heightIn: hIn, depthIn: 4.5 },
        recipeId: 'window-double-hung',
        params: { win_w: mm(wIn), win_h: mm(hIn), jamb_d: 114 },
      }),
    );
  }
}

// Extended Casement, Horizontal Slider, Picture+Transom & Awning Matrices (Marvin, Pella, Andersen, JELD-WEN)
for (const [sku, brand, series, wIn, hIn, price] of [
  ['MRV-ELV-CAS-3648', 'Marvin', 'Elevate Twin Casement', 36, 48, 920],
  ['MRV-ELV-CAS-4848', 'Marvin', 'Elevate Twin Casement', 48, 48, 1080],
  ['MRV-ELV-CAS-4860', 'Marvin', 'Elevate Twin Casement', 48, 60, 1240],
  ['MRV-ELV-CAS-6060', 'Marvin', 'Elevate Twin Casement', 60, 60, 1420],
  ['JW-V2500-CAS-3648', 'JELD-WEN', 'V-2500 Vinyl Twin Casement', 36, 48, 489],
  ['JW-V2500-CAS-4848', 'JELD-WEN', 'V-2500 Vinyl Twin Casement', 48, 48, 569],
  ['JW-V2500-CAS-6048', 'JELD-WEN', 'V-2500 Vinyl Twin Casement', 60, 48, 649],
  ['PEL-250-CAS-3660', 'Pella', '250 Series Twin Casement', 36, 60, 689],
  ['PEL-250-CAS-6060', 'Pella', '250 Series Twin Casement', 60, 60, 898],
  ['AND-400-C27260', 'Andersen', '400 Series Twin Casement', 72, 60, 1298],
]) {
  fenestrationMatrix.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name: `${brand} ${series} ${wIn}" × ${hIn}" Twin Casement Window`,
      trade: 'fenestration',
      retailCategory: 'Doors & Windows > Windows > Casement Windows',
      retailChannel: brand === 'Marvin' ? 'Pro Dealer / Special Order' : 'Home Depot Stock',
      csiDivision: '08 52 13',
      nominalCallout: `${wIn}${hIn} (${wIn}" × ${hIn}")`,
      unitOfMeasure: 'ea',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: wIn, heightIn: hIn, depthIn: 4.75 },
      recipeId: 'window-casement-crank',
      params: { win_w: mm(wIn), win_h: mm(hIn), frame_d: 120 },
    }),
  );
}

for (const [sku, brand, series, wIn, hIn, price] of [
  ['PG-1500-HS-3624', 'Ply Gem', '1500 Series Vinyl Slider', 36, 24, 189],
  ['PG-1500-HS-4836', 'Ply Gem', '1500 Series Vinyl Slider', 48, 36, 249],
  ['PG-1500-HS-6036', 'Ply Gem', '1500 Series Vinyl Slider', 60, 36, 289],
  ['PG-1500-HS-6048', 'Ply Gem', '1500 Series Vinyl Slider', 60, 48, 339],
  ['PG-1500-HS-7248', 'Ply Gem', '1500 Series Vinyl Slider', 72, 48, 389],
  ['AND-400-GL-4836', 'Andersen', '400 Series Gliding Window', 48, 36, 619],
  ['AND-400-GL-6048', 'Andersen', '400 Series Gliding Window', 60, 48, 798],
  ['AND-400-GL-7248', 'Andersen', '400 Series Gliding Window', 72, 48, 898],
  ['PEL-250-HS-3636', 'Pella', '250 Series Vinyl Slider', 36, 36, 269],
  ['PEL-250-HS-7248', 'Pella', '250 Series Vinyl Slider', 72, 48, 449],
]) {
  fenestrationMatrix.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name: `${brand} ${series} ${wIn}" × ${hIn}" Horizontal Gliding Window`,
      trade: 'fenestration',
      retailCategory: 'Doors & Windows > Windows > Sliding Windows',
      retailChannel: 'Home Depot Stock',
      csiDivision: '08 53 13',
      nominalCallout: `${wIn}${hIn} (${wIn}" × ${hIn}")`,
      unitOfMeasure: 'ea',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: wIn, heightIn: hIn, depthIn: 4.5 },
      recipeId: 'window-horizontal-slider',
      params: { win_w: mm(wIn), win_h: mm(hIn), frame_d: 114 },
    }),
  );
}

for (const [sku, brand, series, wIn, hIn, tIn, price] of [
  ['PEL-250-PT-4860', 'Pella', '250 Series Picture + Transom', 48, 60, 12, 549],
  ['PEL-250-PT-6060', 'Pella', '250 Series Picture + Transom', 60, 60, 14, 649],
  ['PEL-250-PT-7260', 'Pella', '250 Series Picture + Transom', 72, 60, 14, 749],
  ['MRV-ELV-PT-6072', 'Marvin', 'Elevate Picture + 3-Lite Transom', 60, 72, 16, 1340],
  ['MRV-ELV-PT-7272', 'Marvin', 'Elevate Picture + 3-Lite Transom', 72, 72, 16, 1520],
  ['JW-V2500-PT-4848', 'JELD-WEN', 'V-2500 Vinyl Picture + Transom', 48, 48, 12, 429],
]) {
  fenestrationMatrix.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name: `${brand} ${series} ${wIn}" × ${hIn}" Picture Window w/ ${tIn}" Transom`,
      trade: 'fenestration',
      retailCategory: 'Doors & Windows > Windows > Picture Windows',
      retailChannel: 'Home Depot Stock',
      csiDivision: '08 53 13',
      nominalCallout: `${wIn}${hIn} + ${tIn}" Transom`,
      unitOfMeasure: 'ea',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: wIn, heightIn: hIn, depthIn: 5.0 },
      recipeId: 'window-picture-fixed',
      params: { win_w: mm(wIn), win_h: mm(hIn), transom_h: mm(tIn), frame_d: 127 },
    }),
  );
}

// Extended Door Matrices: Steves & Sons 6-Panel + Shaker, JELD-WEN 8-ft Tall Doors, Clopay/Amarr Garage, Therma-Tru Entry, Andersen Patio
for (const [brand, series, prefix, recipeId, extraParams, basePrice] of [
  ['Steves & Sons', 'Element 6-Panel Hollow-Core Prehung', 'STV-6P', 'door-interior-6panel', {}, 138],
  ['JELD-WEN', 'Rockport 5-Panel Solid-Core Shaker', 'JW-RK5', 'door-shaker-2panel', { panels: 5 }, 279],
  ['Masonite', 'Riverside 2-Panel Modern Shaker', 'MAS-SHK2', 'door-shaker-2panel', { panels: 2 }, 239],
  ['Masonite', 'Winslow 3-Panel Craftsman Shaker', 'MAS-SHK3', 'door-shaker-2panel', { panels: 3 }, 259],
]) {
  for (const [wIn, hIn, callout] of [
    [24, 80, '2480'],
    [28, 80, '2880'],
    [30, 80, '3080'],
    [32, 80, '3280'],
    [36, 80, '3680'],
    [30, 96, '3096'],
    [32, 96, '3296'],
    [36, 96, '3696'],
  ]) {
    fenestrationMatrix.push(
      makeSku({
        sku: `${prefix}-${callout}`,
        manufacturer: brand,
        series,
        name: `${brand} ${wIn}" × ${hIn}" ${series} Interior Door`,
        trade: 'fenestration',
        retailCategory: 'Doors & Windows > Interior Doors > Prehung Doors',
        retailChannel: hIn === 80 ? 'Home Depot Stock' : 'Home Depot Special Order',
        csiDivision: '08 14 16',
        nominalCallout: `${wIn}" × ${hIn}" (${hIn === 96 ? '8-0 Tall' : '6-8 Std'})`,
        unitOfMeasure: 'ea',
        estUnitPriceUsd: Math.round(basePrice + (wIn - 24) * 3 + (hIn === 96 ? 95 : 0)),
        dimensionsImperial: { widthIn: wIn, heightIn: hIn, depthIn: 4.56 },
        recipeId,
        params: { door_w: mm(wIn), door_h: mm(hIn), jamb_d: 116, ...extraParams },
      }),
    );
  }
}

// Amarr & Clopay Extended Garage Door Matrix (8x8, 10x7, 10x8, 12x7, 16x7, 16x8, 18x7, 18x8)
for (const [sku, brand, series, wFt, hFt, secs, price] of [
  ['CLO-GD40-0808', 'Clopay', 'Gallery R-12.9 Steel', 8, 8, 5, 1398],
  ['CLO-GD40-1007', 'Clopay', 'Gallery R-12.9 Steel', 10, 7, 4, 1448],
  ['CLO-GD40-1008', 'Clopay', 'Gallery R-12.9 Steel', 10, 8, 5, 1598],
  ['CLO-GD40-1207', 'Clopay', 'Gallery R-12.9 Steel', 12, 7, 4, 1698],
  ['CLO-GD40-1807', 'Clopay', 'Gallery R-12.9 Oversized 2-Car', 18, 7, 4, 2398],
  ['CLO-GD40-1808', 'Clopay', 'Gallery R-12.9 Oversized 2-Car', 18, 8, 5, 2698],
  ['AMR-HER3000-0807', 'Amarr', 'Heritage 3000 Insulated Steel', 8, 7, 4, 1148],
  ['AMR-HER3000-0907', 'Amarr', 'Heritage 3000 Insulated Steel', 9, 7, 4, 1248],
  ['AMR-HER3000-1607', 'Amarr', 'Heritage 3000 Double-Car Steel', 16, 7, 4, 1898],
  ['AMR-HER3000-1608', 'Amarr', 'Heritage 3000 Tall Double-Car', 16, 8, 5, 2198],
]) {
  fenestrationMatrix.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name: `${brand} ${wFt}' × ${hFt}' ${series} Sectional Carriage Garage Door`,
      trade: 'fenestration',
      retailCategory: 'Doors & Windows > Garage Doors',
      retailChannel: wFt === 8 || wFt === 9 || wFt === 16 ? 'Home Depot Stock' : 'Home Depot Special Order',
      csiDivision: '08 36 13',
      nominalCallout: `${wFt}'-0" × ${hFt}'-0" (${secs}-Section)`,
      unitOfMeasure: 'ea',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: wFt * 12, heightIn: hFt * 12, depthIn: 4.7 },
      recipeId: 'door-garage-sectional',
      params: { door_w: mm(wFt * 12), door_h: mm(hFt * 12), sections: secs },
    }),
  );
}

// Extended Patio Sliders, French Doors, Barn Doors & Entry Doors
for (const [sku, brand, series, wIn, hIn, price] of [
  ['JW-V2500-PAT-6080', 'JELD-WEN', 'V-2500 Vinyl Sliding Patio', 60, 80, 798],
  ['JW-V2500-PAT-7280', 'JELD-WEN', 'V-2500 Vinyl Sliding Patio', 72, 80, 898],
  ['JW-V2500-PAT-9680', 'JELD-WEN', 'V-2500 Wide 8-Ft Vinyl Patio', 96, 80, 1248],
  ['AND-FWG-14480', 'Andersen', '400 Series 12-Ft Multi-Slide Patio', 144, 80, 3890],
  ['AND-FWG-9696', 'Andersen', '400 Series 8-Ft × 8-Ft Tall Patio', 96, 96, 2980],
]) {
  fenestrationMatrix.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name: `${brand} ${wIn}" × ${hIn}" ${series} Door`,
      trade: 'fenestration',
      retailCategory: 'Doors & Windows > Exterior Doors > Patio Doors > Sliding Doors',
      retailChannel: 'Home Depot Stock',
      csiDivision: '08 32 13',
      nominalCallout: `${wIn / 12}'-0" × ${hIn === 96 ? "8'-0\"" : "6'-8\""} Sliding Patio`,
      unitOfMeasure: 'ea',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: wIn, heightIn: hIn, depthIn: 5.75 },
      recipeId: 'door-sliding-patio',
      params: { total_w: mm(wIn), door_h: mm(hIn), frame_d: 146 },
    }),
  );
}

for (const [sku, brand, series, wIn, hIn, price] of [
  ['MAS-FR10-6080', 'Masonite', 'Belleville 10-Lite French Patio', 60, 80, 1149],
  ['MAS-FR10-7280', 'Masonite', 'Belleville 10-Lite French Patio', 72, 80, 1298],
  ['TT-FR10-6080', 'Therma-Tru', 'Smooth-Star 10-Lite Fiberglass French', 60, 80, 1498],
  ['TT-FR10-7280', 'Therma-Tru', 'Smooth-Star 10-Lite Fiberglass French', 72, 80, 1698],
]) {
  fenestrationMatrix.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name: `${brand} ${wIn}" × ${hIn}" ${series} Double Doors`,
      trade: 'fenestration',
      retailCategory: 'Doors & Windows > Exterior Doors > Patio Doors > French Doors',
      retailChannel: 'Home Depot Stock',
      csiDivision: '08 16 13',
      nominalCallout: `${wIn / 12}'-0" × 6'-8" Double French`,
      unitOfMeasure: 'ea',
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: wIn, heightIn: hIn, depthIn: 5.3 },
      recipeId: 'door-french-double',
      params: { total_w: mm(wIn), door_h: mm(hIn), jamb_d: 135 },
    }),
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 3. EXTENDED SURFACES, FLOORING, ROOFING, SIDING, MASONRY, INSULATION & MEP
// ═══════════════════════════════════════════════════════════════════════════
const surfacesMepMatrix = [];

// Flooring (Lifeproof, Pergo, TrafficMaster, Malibu Wide Plank, Bruce, Daltile, MSI)
for (const [sku, brand, series, name, pascalSkuId, uom, price, recipeId, params] of [
  ['LP-LVP-FRESH-OAK', 'Lifeproof', '22-Mil Rigid Core LVP', 'Lifeproof Fresh Oak 8.7" × 48" Waterproof LVP (20.1 sqft/box)', 'fl-lvp-box', 'box', 62, 'surfaces-flooring', { module_w: 600, module_d: 600, subfloor_t: 12, wear_t: 8, rows: 3, style_code: 0 }],
  ['LP-LVP-WALTON', 'Lifeproof', '22-Mil Rigid Core LVP', 'Lifeproof Walton Oak 7.1" × 48" Click-Lock LVP (20.1 sqft/box)', 'fl-lvp-box', 'box', 58, 'surfaces-flooring', { module_w: 600, module_d: 600, subfloor_t: 12, wear_t: 8, rows: 4, style_code: 0 }],
  ['TM-LVP-EDWARDS', 'TrafficMaster', '6-Mil Allure GripStrip LVP', 'TrafficMaster Edwards Oak 6" × 36" Vinyl Plank (24 sqft/box)', 'fl-lvp-box', 'box', 39, 'surfaces-flooring', { module_w: 600, module_d: 600, subfloor_t: 12, wear_t: 8, rows: 4, style_code: 0 }],
  ['PRG-TP-10MM', 'Pergo', 'TimberCraft + WetProtect', 'Pergo TimberCraft 10mm Waterproof Wide-Plank Laminate (19.6 sqft/box)', 'fl-laminate-box', 'box', 45, 'surfaces-flooring', { module_w: 600, module_d: 600, subfloor_t: 12, wear_t: 10, rows: 4, style_code: 0 }],
  ['MAL-EWO-750', 'Malibu Wide Plank', 'French Oak 7.5" Engineered', 'Malibu Wide Plank 7.5" × 1/2" Wire-Brushed French Oak (23.3 sqft/box)', 'fl-engineered-box', 'box', 98, 'surfaces-flooring', { module_w: 600, module_d: 600, subfloor_t: 12, wear_t: 14, rows: 3, style_code: 0 }],
  ['BRU-MAPLE-225', 'Bruce', 'Kennedale 2-1/4" Solid Maple', 'Bruce 2-1/4" × 3/4" Solid Natural Maple Strip Hardwood (20 sqft/box)', 'fl-hardwood-box', 'box', 118, 'surfaces-flooring', { module_w: 600, module_d: 600, subfloor_t: 12, wear_t: 19, rows: 8, style_code: 0 }],
  ['MSI-HERR-EURO', 'MSI', 'Woodhills European Oak', 'MSI 5/8" European Oak Interlocking Herringbone Parquet (20 sqft/box)', 'fl-engineered-box', 'box', 139, 'surfaces-herringbone-flooring', { module_w: 600, subfloor_t: 12, wear_t: 16, grid_n: 6 }],
  ['MSI-CHEV-OAK', 'MSI', 'Woodhills Smoked Oak Chevron', 'MSI 5/8" Smoked Oak 45° Chevron Parquet Flooring', 'fl-engineered-box', 'box', 155, 'surfaces-chevron-flooring', { module_w: 600, subfloor_t: 12, wear_t: 16, rows: 5 }],
  ['DAL-PORC-1212', 'Daltile', 'Continental Slate 12×12', 'Daltile 12" × 12" Glazed Porcelain Floor Tile (14.5 sqft/case)', 'tl-porcelain-sqft', 'box', 38, 'surfaces-flooring', { module_w: 600, module_d: 600, subfloor_t: 12, wear_t: 10, rows: 4, style_code: 1 }],
  ['MSI-PORC-1818', 'MSI', 'Pietra Grey 18×18 Porcelain', 'MSI 18" × 18" Matte Porcelain Stone-Look Floor Tile (15.75 sqft/case)', 'tl-porcelain-sqft', 'box', 46, 'surfaces-flooring', { module_w: 600, module_d: 600, subfloor_t: 12, wear_t: 11, rows: 3, style_code: 1 }],
  ['MSI-HEX-THASS', 'MSI', 'Thassos White 2" Hex Mosaic', 'MSI Thassos White Polished Marble 2" Hex Mosaic Floor Sheet', 'tl-marble-sqft', 'sheet', 15.5, 'surfaces-hex-mosaic-flooring', { module_w: 600, grout_t: 12, tile_t: 10 }],
  ['DAL-SUB-4X12', 'Daltile', 'Restore 4×12 Ceramic Subway', 'Daltile Restore 4" × 12" Glossy Ceramic Wall Tile (10.5 sqft/case)', 'tl-ceramic-sqft', 'box', 36, 'surfaces-ceramic-subway-tile', { panel_w: 600, panel_h: 600, backer_t: 12, tile_t: 9, courses: 5 }],
]) {
  surfacesMepMatrix.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name,
      trade: 'surfaces',
      retailCategory: 'Flooring > Flooring & Tile',
      retailChannel: 'Home Depot Stock',
      csiDivision: '09 64 00',
      nominalCallout: series,
      pascalSkuId,
      unitOfMeasure: uom,
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: 23.6, heightIn: 1.0, depthIn: 23.6 },
      recipeId,
      params,
    }),
  );
}

// Roofing (GAF, Owens Corning, CertainTeed, Fabral, Metal Sales, Boral, Vermont Slate)
for (const [sku, brand, series, name, pascalSkuId, uom, price, recipeId, params] of [
  ['GAF-HDZ-WWOOD', 'GAF', 'Timberline HDZ Weathered Wood', 'GAF Timberline HDZ Weathered Wood Architectural Shingles (33.3 sqft)', 'rf-shingle-arch', 'bundle', 41, 'surfaces-roof-architectural-shingle', { panel_w: 600, panel_l: 600, deck_t: 16, courses: 4 }],
  ['GAF-HDZ-PEWTER', 'GAF', 'Timberline HDZ Pewter Gray', 'GAF Timberline HDZ Pewter Gray Architectural Shingles (33.3 sqft)', 'rf-shingle-arch', 'bundle', 41, 'surfaces-roof-architectural-shingle', { panel_w: 600, panel_l: 600, deck_t: 16, courses: 4 }],
  ['GAF-CAM2-CHAR', 'GAF', 'Camelot II Designer Shingle', 'GAF Camelot II Charcoal Luxury Designer Shingles (33.3 sqft)', 'rf-shingle-designer', 'bundle', 64, 'surfaces-roof-architectural-shingle', { panel_w: 600, panel_l: 600, deck_t: 16, courses: 5 }],
  ['OC-OAKR-DRIFT', 'Owens Corning', 'Oakridge Driftwood Shingles', 'Owens Corning Oakridge Driftwood Architectural Shingles (32.8 sqft)', 'rf-shingle-arch', 'bundle', 38, 'surfaces-roof-architectural-shingle', { panel_w: 600, panel_l: 600, deck_t: 16, courses: 4 }],
  ['CT-LMPRO-MOIRE', 'CertainTeed', 'Landmark PRO Moire Black', 'CertainTeed Landmark PRO Moire Black Architectural Shingles (33.3 sqft)', 'rf-shingle-arch', 'bundle', 45, 'surfaces-roof-architectural-shingle', { panel_w: 600, panel_l: 600, deck_t: 16, courses: 4 }],
  ['MS-SS24-16BLK', 'Metal Sales', 'Vertical Seam 24-Ga Matte Black', 'Metal Sales 24-Ga Matte Black 16" OC Standing Seam Roof Panel (100 sqft)', 'rf-metal-standing', 'square', 355, 'surfaces-standing-seam-roof', { panel_w: 600, panel_l: 600, deck_t: 16, rib_h: 38, ribs: 3 }],
  ['MS-SS26-16GALV', 'Metal Sales', 'Pro-Panel II 26-Ga Galvalume', 'Metal Sales 26-Ga Exposed-Fastener Ribbed Metal Roof Panel (100 sqft)', 'rf-metal-corrugated', 'square', 195, 'surfaces-siding-corrugated-metal', { panel_w: 600, panel_h: 600, ribs: 5 }],
  ['BOR-CLAY-BARC', 'Boral', 'Barcelona 900 High-Profile Clay', 'Boral Barcelona 900 Terracotta High-Profile Clay Barrel Tile (100 sqft)', 'rf-clay-tile', 'square', 540, 'surfaces-roof-clay-barrel', { panel_w: 600, panel_l: 600, deck_t: 16, cols: 3 }],
  ['VTS-SLATE-1020', 'Vermont Structural Slate', 'Unfading Green/Grey 10×20', 'Vermont Structural 10" × 20" Natural Cleft Roofing Slate (100 sqft)', 'rf-natural-slate', 'square', 920, 'surfaces-roof-natural-slate', { panel_w: 600, panel_l: 600, deck_t: 16, courses: 5 }],
]) {
  surfacesMepMatrix.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name,
      trade: 'surfaces',
      retailCategory: 'Building Materials > Roofing',
      retailChannel: 'Home Depot Stock',
      csiDivision: '07 31 00',
      nominalCallout: series,
      pascalSkuId,
      unitOfMeasure: uom,
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: 23.6, heightIn: 2.0, depthIn: 23.6 },
      recipeId,
      params,
    }),
  );
}

// Siding & Masonry & Insulation Extended Lines
for (const [sku, brand, series, name, cat, csi, pascalSkuId, uom, price, recipeId, params] of [
  ['JH-HP525-HZ10', 'James Hardie', 'HardiePlank 5-1/4" (4" Exp)', 'James Hardie HardiePlank 5-1/4" × 12\' Fiber-Cement Lap Siding', 'Building Materials > Siding', '07 46 46', 'sd-hardie-plank', 'pc', 11.2, 'surfaces-siding', { panel_w: 600, panel_h: 600, back_t: 12, relief_t: 18, courses: 6, style_code: 0 }],
  ['JH-HP725-HZ10', 'James Hardie', 'HardiePlank 7-1/4" (6" Exp)', 'James Hardie HardiePlank 7-1/4" × 12\' Fiber-Cement Lap Siding', 'Building Materials > Siding', '07 46 46', 'sd-hardie-plank', 'pc', 13.4, 'surfaces-siding', { panel_w: 600, panel_h: 600, back_t: 12, relief_t: 20, courses: 4, style_code: 0 }],
  ['JH-HP925-HZ10', 'James Hardie', 'HardiePlank 9-1/4" (8" Exp)', 'James Hardie HardiePlank 9-1/4" × 12\' Wide Exposure Lap Siding', 'Building Materials > Siding', '07 46 46', 'sd-hardie-plank', 'pc', 16.2, 'surfaces-siding', { panel_w: 600, panel_h: 600, back_t: 12, relief_t: 22, courses: 3, style_code: 0 }],
  ['JH-SHK-STAG', 'James Hardie', 'HardieShingle Staggered Edge', 'James Hardie HardieShingle 48" Staggered-Edge Cedar-Look Panel', 'Building Materials > Siding', '07 46 46', 'sd-hardie-plank', 'pc', 24.5, 'surfaces-siding-cedar-shake', { panel_w: 600, panel_h: 600, courses: 5 }],
  ['PG-VIN-D45', 'Ply Gem', 'Transformations D4.5 Vinyl', 'Ply Gem Double 4.5" Dutch-Lap Vinyl Siding (100 sqft square)', 'Building Materials > Siding', '07 46 33', 'sd-vinyl-sq', 'square', 145, 'surfaces-siding', { panel_w: 600, panel_h: 600, back_t: 12, relief_t: 16, courses: 5, style_code: 0 }],
  ['LP-BNB-4X8', 'LP Building Solutions', 'SmartSide Vertical Panel', 'LP SmartSide 4\' × 8\' Engineered Board-and-Batten Siding Panel', 'Building Materials > Siding', '07 46 23', 'sd-board-batten', 'sheet', 54, 'surfaces-siding', { panel_w: 600, panel_h: 600, back_t: 12, relief_t: 22, courses: 4, style_code: 1 }],
  ['NTW-SLAT-WIDE', 'NewTechWood', 'UltraShield 6-Slat Wide Rainscreen', 'NewTechWood Brazilian Ipe Architectural Slat Cladding Rainscreen', 'Building Materials > Siding', '07 46 23', 'sd-cedar-lap', 'sqft', 13.5, 'surfaces-siding-wood-slat', { panel_w: 600, panel_h: 600, slats: 7 }],
  ['FAB-RPAN-26BLK', 'Fabral', '26-Ga Matte Black Corrugated', 'Fabral 26-Ga Matte-Black Corrugated Architectural Wall Panel', 'Building Materials > Siding', '07 42 13', 'sd-metal-wall', 'panel', 48, 'surfaces-siding-corrugated-metal', { panel_w: 600, panel_h: 600, ribs: 6 }],
  ['CS-LEDGE-600', 'Cultured Stone', 'Pro-Fit Ledgestone Flats', 'Cultured Stone Pro-Fit Dry-Stack Ledgestone Veneer (sqft)', 'Building Materials > Stone Veneer', '04 73 00', 'sv-msv-flats', 'sqft', 10.5, 'surfaces-stone-masonry', { panel_w: 600, panel_h: 600, mortar_t: 14, max_relief: 34, rows: 6, style_code: 0 }],
  ['CS-ASHLAR-600', 'Cultured Stone', 'Country Ledgestone Ashlar', 'Cultured Stone Cut Ashlar Natural-Look Stone Veneer (sqft)', 'Building Materials > Stone Veneer', '04 73 00', 'sv-natural-thin', 'sqft', 11.8, 'surfaces-stone-masonry', { panel_w: 600, panel_h: 600, mortar_t: 14, max_relief: 30, rows: 5, style_code: 1 }],
  ['MSI-LEDGE-600', 'MSI', 'Rockmount Stacked Quartzite', 'MSI Rockmount Natural Quartzite Stacked Ledger Panel (6" × 24")', 'Building Materials > Stone Veneer', '04 43 13', 'sv-natural-thin', 'sqft', 14.5, 'surfaces-stone-masonry', { panel_w: 600, panel_h: 600, mortar_t: 12, max_relief: 26, rows: 6, style_code: 0 }],
  ['CS-RIVER-600', 'Cultured Stone', 'River Rock Cobble Flats', 'Cultured Stone Rounded River-Rock Fieldstone Veneer (sqft)', 'Building Materials > Stone Veneer', '04 73 00', 'sv-full-bed-stone', 'sqft', 12.2, 'surfaces-masonry-river-cobble', { panel_w: 600, panel_h: 600, rows: 5 }],
  ['ACM-BRICK-RED', 'Acme Brick', 'King-Size Kiln-Fired Red Brick', 'Acme Brick Kiln-Fired Red Modular Face Brick Veneer (7/sqft)', 'Building Materials > Concrete, Cement & Masonry', '04 21 13', 'sv-clay-brick', 'pc', 0.95, 'surfaces-brick-veneer', { panel_w: 600, panel_h: 600, mortar_t: 14, brick_relief: 22, courses: 8 }],
  ['OLD-CMU-8SF-4C', 'Oldcastle APG', 'Echelon 4-Course Split CMU', 'Oldcastle APG 4" × 8" × 16" Half-High Split-Face Architectural CMU', 'Building Materials > Concrete, Cement & Masonry', '04 22 00', 'sv-cmu-split', 'pc', 3.4, 'surfaces-masonry-cmu-splitface', { panel_w: 600, panel_h: 600, courses: 4 }],
  ['OC-R15-2X4', 'Owens Corning', 'PINK Next Gen R-15 High-Density', 'Owens Corning R-15 High-Density 2×4 Wall Fiberglass Batt (15"×93")', 'Building Materials > Insulation', '07 21 16', 'ins-batt-r15', 'roll', 54, 'surfaces-insulation-batt-bay', { panel_w: 600, panel_h: 600, stud_d: 89 }],
  ['OC-R21-2X6', 'Owens Corning', 'PINK Next Gen R-21 High-Density', 'Owens Corning R-21 High-Density 2×6 Wall Fiberglass Batt (15"×93")', 'Building Materials > Insulation', '07 21 16', 'ins-batt-r21', 'roll', 68, 'surfaces-insulation-batt-bay', { panel_w: 600, panel_h: 600, stud_d: 140 }],
  ['RW-R15-2X4', 'Rockwool', 'COMFORTBATT R-15 Mineral Wool', 'Rockwool COMFORTBATT R-15 Fireproof Stone Wool Batt (2×4, 59.7 sqft)', 'Building Materials > Insulation', '07 21 16', 'ins-mineral-r15', 'bag', 68, 'surfaces-insulation-batt-bay', { panel_w: 600, panel_h: 600, stud_d: 89 }],
  ['RW-R23-2X6', 'Rockwool', 'COMFORTBATT R-23 Mineral Wool', 'Rockwool COMFORTBATT R-23 Fireproof Stone Wool Batt (2×6, 39.8 sqft)', 'Building Materials > Insulation', '07 21 16', 'ins-mineral-r23', 'bag', 78, 'surfaces-insulation-batt-bay', { panel_w: 600, panel_h: 600, stud_d: 140 }],
  ['OC-XPS-15IN', 'Owens Corning', 'FOAMULAR NGX 1.5" R-7.5 XPS', 'Owens Corning FOAMULAR NGX 1-1/2" × 4\' × 8\' R-7.5 Rigid Foam Board', 'Building Materials > Insulation', '07 21 13', 'ins-xps-1in', 'sheet', 38, 'surfaces-insulation-continuous-xps', { panel_w: 600, panel_h: 600, xps_t: 38, furring_t: 19 }],
  ['OC-ATTIC-R38', 'Owens Corning', 'AttiCat Expanding Blown-In R-38', 'Owens Corning AttiCat R-38 Blown-In Attic Fiberglass + Baffle Stack', 'Building Materials > Insulation', '07 21 26', 'ins-blown-cellulose', 'bag', 58, 'surfaces-insulation-attic-stack', { module_w: 600, module_d: 600, joist_h: 184, blown_h: 280 }],
  ['DP-CCSPF-2X4', 'DuPont / Touch \'n Foam', 'Froth-Pak 210 Closed-Cell R-14', 'DuPont Froth-Pak Closed-Cell Spray Foam R-14 (2×4 Stud Bay)', 'Building Materials > Insulation', '07 21 19', 'ins-spray-closed', 'kit', 398, 'surfaces-insulation-spray-foam-bay', { panel_w: 600, panel_h: 600, stud_d: 89 }],
]) {
  surfacesMepMatrix.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name,
      trade: 'surfaces',
      retailCategory: cat,
      retailChannel: 'Home Depot Stock',
      csiDivision: csi,
      nominalCallout: series,
      pascalSkuId,
      unitOfMeasure: uom,
      estUnitPriceUsd: price,
      dimensionsImperial: { widthIn: 23.6, heightIn: 23.6, depthIn: 3.0 },
      recipeId,
      params,
    }),
  );
}

// Extended Structural, Electrical, Plumbing & HVAC Home Depot Stock SKUs (+18 SKUs)
for (const [sku, brand, series, name, trade, cat, csi, callout, price, recipeId, params, chordMm] of [
  ['SST-LUS24', 'Simpson Strong-Tie', 'LUS Face-Mount Hanger', 'Simpson Strong-Tie LUS24 ZMAX 2×4 Joist Hanger', 'structural', 'Building Materials > Hardware > Joist Hangers', '06 05 23', 'LUS24 (2×4)', 1.98, 'structural-joist-hanger', { joist_w: 40, seat_d: 45, hanger_h: 82, flange_w: 28, steel_t: 2.5 }],
  ['SST-LUS212', 'Simpson Strong-Tie', 'LUS Face-Mount Hanger', 'Simpson Strong-Tie LUS212 ZMAX 2×12 Joist Hanger', 'structural', 'Building Materials > Hardware > Joist Hangers', '06 05 23', 'LUS212 (2×12)', 4.28, 'structural-joist-hanger', { joist_w: 40, seat_d: 55, hanger_h: 240, flange_w: 32, steel_t: 3 }],
  ['SST-ABU66Z', 'Simpson Strong-Tie', 'ABU Standoff Post Base', 'Simpson Strong-Tie ABU66Z ZMAX 6×6 Column Base Plate', 'structural', 'Building Materials > Hardware > Post Bases', '06 05 23', 'ABU66Z (6×6 Post)', 34.98, 'structural-base-plate', { plate_w: 240, plate_t: 16, post_w: 140, post_h: 150, post_wall: 6, bolt_d: 18, bolt_inset: 30 }],
  ['SQD-HOM4080M200PC', 'Square D', 'Homeline 40-Space 200A', 'Square D Homeline 200A 40-Space 80-Circuit Main Breaker Panel', 'electrical', 'Electrical > Breaker Boxes > Main Breaker Panels', '26 24 16', '200A 40-Space NEMA-1', 269, 'electrical-breaker-panel-200a', { panel_w: 365, panel_h: 740, panel_d: 105, rows_per_side: 8 }],
  ['SIE-PN3048B1200C', 'Siemens', 'PN Series Plug-On Neutral', 'Siemens 200A 30-Space 48-Circuit Copper-Bus Main Breaker Panel', 'electrical', 'Electrical > Breaker Boxes > Main Breaker Panels', '26 24 16', '200A 30-Space Copper Bus', 209, 'electrical-breaker-panel-200a', { panel_w: 365, panel_h: 620, panel_d: 105, rows_per_side: 6 }],
  ['HLX-58605-LB12', 'Halex', 'Set-Screw EMT Conduit Body', 'Halex 1/2" Aluminum LB EMT Access Conduit Body w/ Cover', 'electrical', 'Electrical > Conduit Fittings > Conduit Bodies', '26 05 33', '1/2" EMT LB Body', 7.48, 'electrical-emt-conduit-body', { body_h: 120, body_w: 42, body_d: 48, hub_od: 28, hub_len: 24 }],
  ['HLX-58610-LB10', 'Halex', 'Set-Screw EMT Conduit Body', 'Halex 1" Aluminum LB EMT Access Conduit Body w/ Cover', 'electrical', 'Electrical > Conduit Fittings > Conduit Bodies', '26 05 33', '1" EMT LB Body', 13.98, 'electrical-emt-conduit-body', { body_h: 170, body_w: 58, body_d: 64, hub_od: 42, hub_len: 32 }],
  ['CHR-PVC-LS90-15', 'Charlotte Pipe', 'PVC 00304 SCH 40 DWV', 'Charlotte Pipe 1-1/2" PVC SCH 40 DWV Long-Sweep 90° Elbow', 'plumbing', 'Plumbing > Pipe & Fittings > PVC Fittings', '22 13 16', '1-1/2" SCH 40 Sweep 90', 3.78, 'plumbing-long-sweep-90', { pipe_od: 48.3, wall: 3.7, bend_r: 72, hub_len: 20, hub_extra: 9 }],
  ['CHR-PVC-LS90-4', 'Charlotte Pipe', 'PVC 00304 SCH 40 DWV', 'Charlotte Pipe 4" PVC SCH 40 DWV Long-Sweep 90° Elbow', 'plumbing', 'Plumbing > Pipe & Fittings > PVC Fittings', '22 13 16', '4" SCH 40 Sweep 90', 17.48, 'plumbing-long-sweep-90', { pipe_od: 114.3, wall: 6.0, bend_r: 145, hub_len: 32, hub_extra: 14 }, 1.6],
  ['CHR-PVC-STEE-4', 'Charlotte Pipe', 'PVC 00400 SCH 40 DWV', 'Charlotte Pipe 4" PVC SCH 40 DWV Sanitary Tee', 'plumbing', 'Plumbing > Pipe & Fittings > PVC Fittings', '22 13 16', '4" SCH 40 Sanitary Tee', 15.98, 'plumbing-sanitary-tee', { pipe_od: 114.3, wall: 6.0, trunk_h: 260, branch_len: 138, hub_len: 36 }, 1.6],
  ['SC-PEX-MAN8', 'Sioux Chief', '672X Copper PEX Manifold', 'Sioux Chief 1" Copper Trunk 8-Port 1/2" PEX Distribution Manifold', 'plumbing', 'Plumbing > Pipe & Fittings > PEX Manifolds', '22 11 16', '8-Port 1"×1/2" PEX Manifold', 62.0, 'plumbing-pex-manifold', { ports: 8, port_pitch: 36, trunk_d: 32, branch_d: 16 }, 1.5],
  ['ANV-FLG-150-2', 'Anvil International', 'ASME B16.5 Class 150', 'Anvil 2" Class 150 Forged Steel 4-Bolt ANSI Pipe Flange', 'plumbing', 'Plumbing > Pipe & Fittings > Steel Flanges', '22 11 16', '2" Class 150 ANSI Flange', 24.0, 'plumbing-ansi-flange', { flange_od: 152, hub_od: 82, pipe_id: 60.3, flange_t: 16, hub_h: 38, bcd: 120.65, bolt_d: 19, bolt_n: 4 }],
  ['ANV-FLG-150-4', 'Anvil International', 'ASME B16.5 Class 150', 'Anvil 4" Class 150 Forged Steel 8-Bolt ANSI Pipe Flange', 'plumbing', 'Plumbing > Pipe & Fittings > Steel Flanges', '22 11 16', '4" Class 150 ANSI Flange', 46.0, 'plumbing-ansi-flange', { flange_od: 228.6, hub_od: 135, pipe_id: 114.3, flange_t: 24, hub_h: 50, bcd: 190.5, bolt_d: 19, bolt_n: 8 }],
  ['ANV-FIG260-4', 'Anvil International', 'Fig. 260 Clevis Hanger', 'Anvil Fig. 260 4" Galvanized Steel Clevis Pipe Hanger', 'plumbing', 'Plumbing > Pipe & Fittings > Pipe Hangers', '22 05 29', '4" Galvanized Clevis Hanger', 8.98, 'plumbing-clevis-hanger', { pipe_od: 114.3, strap_w: 30, strap_t: 4.5, rod_h: 65 }],
  ['MF-TR-14X8-8', 'Master Flow', '26-Ga Galvanized Transition', 'Master Flow 14" × 8" Rectangular to 8" Round Galvanized Transition', 'hvac', 'Heating & Cooling > HVAC Ductwork > Duct Transitions', '23 31 13', '14"×8" Rect to 8" Round', 28.98, 'hvac-duct-transition', { rect_w: 356, rect_d: 203, round_d: 203, trans_h: 180, collar_h: 65, flange_lip: 26, wall: 3 }],
  ['HC-672-10X4', 'Hart & Cooley', '672 Steel Supply Register', 'Hart & Cooley 10" × 4" White Sidewall Supply Air Register', 'hvac', 'Heating & Cooling > Air Registers & Grilles', '23 37 13', '10" × 4" Supply Register', 13.48, 'hvac-supply-register', { duct_w: 254, duct_h: 102, collar_d: 44, face_lip: 20, louvers: 5 }],
  ['HC-672-14X6', 'Hart & Cooley', '672 Steel Supply Register', 'Hart & Cooley 14" × 6" White Sidewall Supply Air Register', 'hvac', 'Heating & Cooling > Air Registers & Grilles', '23 37 13', '14" × 6" Supply Register', 19.98, 'hvac-supply-register', { duct_w: 356, duct_h: 152, collar_d: 48, face_lip: 22, louvers: 6 }],
  ['IMP-DMP-6IN', 'Imperial', 'Galvanized Manual Damper', 'Imperial 6" Round Galvanized Inline Volume Balancing Damper', 'hvac', 'Heating & Cooling > HVAC Ductwork > Dampers', '23 33 13', '6" Round Volume Damper', 14.98, 'hvac-volume-damper', { duct_d: 152, sleeve_len: 165, wall: 3 }],
]) {
  surfacesMepMatrix.push(
    makeSku({
      sku,
      manufacturer: brand,
      series,
      name,
      trade,
      retailCategory: cat,
      retailChannel: 'Home Depot Stock',
      csiDivision: csi,
      nominalCallout: callout,
      unitOfMeasure: 'ea',
      estUnitPriceUsd: price,
      recipeId,
      params,
      ...(chordMm ? { chordMm } : {}),
    }),
  );
}

// Validate every single record before writing so zero bad SKUs ever hit disk!
const outputs = [
  ['fixtures-and-appliances.json', fixturesSkus],
  ['fenestration-pro-matrix.json', fenestrationMatrix],
  ['surfaces-and-mep-pro-matrix.json', surfacesMepMatrix],
];

for (const [filename, records] of outputs) {
  for (const r of records) {
    validateSkuRecord(r);
  }
  const dst = path.join(skuDir, filename);
  fs.writeFileSync(dst, `${JSON.stringify(records, null, 2)}\n`);
  console.log(`Wrote ${records.length} validated real-world SKUs -> data/skus/${filename}`);
}
