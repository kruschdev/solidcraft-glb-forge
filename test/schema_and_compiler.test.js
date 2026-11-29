import assert from 'node:assert/strict';
import test from 'node:test';
import { compileRecipeBatch } from '../src/compiler.js';
import { getRecipe, listRecipes, RECIPES, resolveRecipeBatches } from '../src/recipes/index.js';
import { rewriteExportPaths } from '../src/runner.js';
import { assertSafeSlug, pbrLook, validateRecipeParams } from '../src/schema.js';

test('recipe registry covers all 9 trades (101 families, 109 variants)', () => {
  const recipes = listRecipes();
  assert.equal(recipes.length, 101);
  const trades = new Set(recipes.map((r) => r.trade));
  assert.deepEqual(
    [...trades].sort(),
    ['electrical', 'fenestration', 'fixtures', 'hvac', 'lighting', 'outdoor', 'plumbing', 'structural', 'surfaces'],
  );
  const totalVariants = recipes.reduce((s, r) => s + r.variants.length, 0);
  assert.equal(totalVariants, 109);
});

test('slug sanitization allows safe slugs and rejects traversal/uppercase', () => {
  assert.equal(assertSafeSlug('fitting-brass-flange-2in'), 'fitting-brass-flange-2in');
  assert.throws(() => assertSafeSlug('../evil'), /Invalid slug/);
  assert.throws(() => assertSafeSlug('Upper_Case'), /Invalid slug/);
  assert.throws(() => assertSafeSlug('bad/slash'), /Invalid slug/);
});

test('pbrLook always emits metallic, roughness, and dielectric_ior', () => {
  const look = pbrLook('Brass', '#C59B38', { metallic: 0.88, roughness: 0.28 });
  assert.deepEqual(look.pbr, { metallic: 0.88, roughness: 0.28, dielectric_ior: 1.5 });
  assert.throws(() => pbrLook('BadHex', 'red'), /Invalid PBR look/);
});

test('parameter validation rejects out-of-range and geometric invariant violations', () => {
  const flange = getRecipe('plumbing-ansi-flange');
  // Valid params pass
  const ok = validateRecipeParams(flange, flange.variants[0].params);
  assert.equal(ok.bolt_n, 4);

  // Non-integer bolt count fails
  assert.throws(
    () => validateRecipeParams(flange, { ...flange.variants[0].params, bolt_n: 4.5 }),
    /Invalid parameters/,
  );

  // Geometric invariant: pipe_id >= hub_od fails
  assert.throws(
    () => validateRecipeParams(flange, { ...flange.variants[0].params, pipe_id: 80, hub_od: 82 }),
    /Geometric invariant failed/,
  );
});

test('compiler generates single-session parameters.change sweeps for parametric recipes and document.new for rebuild recipes', () => {
  const flange = getRecipe('plumbing-ansi-flange');
  const { commands, resolvedVariants } = compileRecipeBatch(flange, flange.variants, {
    exportStep: true,
  });
  assert.equal(resolvedVariants.length, 3);
  const addCount = commands.filter((c) => c.command === 'parameters.add').length;
  const changeCount = commands.filter((c) => c.command === 'parameters.change').length;
  const exportCount = commands.filter((c) => c.command === 'file.export').length;
  assert.equal(addCount, 8);
  assert.equal(changeCount, 16); // 2 subsequent variants * 8 params
  assert.equal(exportCount, 6); // 3 glb + 3 step

  // Rebuild-mode recipe uses file.new between variants
  const siding = getRecipe('surfaces-siding');
  const sidingBatch = compileRecipeBatch(siding, siding.variants);
  const docNewCount = sidingBatch.commands.filter((c) => c.command === 'file.new').length;
  assert.equal(docNewCount, 1);
});

test('every registered recipe compiles cleanly and passes export-path rewriting', () => {
  for (const recipe of RECIPES) {
    const { commands } = compileRecipeBatch(recipe, recipe.variants, { exportStep: true });
    const { rewritten, expectedRelPaths } = rewriteExportPaths(commands, '/tmp/work');
    assert.equal(rewritten.length, commands.length);
    assert.equal(expectedRelPaths.length, recipe.variants.length * 2);
  }
  assert.throws(
    () => rewriteExportPaths([{ command: 'file.export', params: { path: '../escape.glb' } }], '/tmp/work'),
    /Unsafe export path/,
  );
  assert.equal(resolveRecipeBatches({ trade: 'surfaces' }).length, 25);
  assert.equal(resolveRecipeBatches({ trade: 'fenestration' }).length, 24);
  assert.equal(resolveRecipeBatches({ trade: 'fixtures' }).length, 16);
  assert.equal(resolveRecipeBatches({ trade: 'outdoor' }).length, 6);
  assert.equal(resolveRecipeBatches({ trade: 'lighting' }).length, 11);
});

test('Carbon audit S1-S5: cabinetry-extra & lighting-extra geometry, integer params, and aligned bounds', () => {
  // S1: lighting-track-bar includes SwivelYoke per head and aligns BodyN appearance indices
  const track = getRecipe('lighting-track-bar');
  const trackCmds = track.buildCommands({ bar_w: 1219, bar_h: 165, bar_d: 140, head_count: 4 });
  const trackSolids = trackCmds.filter((c) => c.command.startsWith('solid.'));
  const trackYokes = trackSolids.filter((c) => c.params.name?.startsWith('SwivelYoke_'));
  assert.equal(trackYokes.length, 4);
  const trackAssigned = trackCmds
    .filter((c) => c.command === 'appearance.assign')
    .flatMap((c) => c.params.bodies);
  assert.equal(trackAssigned.length, trackSolids.length);
  assert.equal(new Set(trackAssigned).size, trackSolids.length);

  // S2: lighting-chandelier-linear staggers & emits BranchArm for fix_d = 185 (< 220)
  const chand = getRecipe('lighting-chandelier-linear');
  const chandCmds = chand.buildCommands({ fix_w: 914, fix_h: 660, fix_d: 185, light_count: 6 });
  const chandSolids = chandCmds.filter((c) => c.command.startsWith('solid.'));
  const branchArms = chandSolids.filter((c) => c.params.name?.startsWith('BranchArm_'));
  assert.equal(branchArms.length, 6);
  const chandAssigned = chandCmds
    .filter((c) => c.command === 'appearance.assign')
    .flatMap((c) => c.params.bodies);
  assert.equal(chandAssigned.length, chandSolids.length);
  assert.equal(new Set(chandAssigned).size, chandSolids.length);

  // S3: flush-mount non-coplanar z=0, under-cabinet-bar 2mm rocker protrusion, sink-base flush apron
  const flush = getRecipe('lighting-flush-mount');
  const flushCmds = flush.buildCommands({ drum_d: 356, drum_h: 140 });
  const finial = flushCmds.find((c) => c.params?.name === 'CenterFinial');
  const diffuser = flushCmds.find((c) => c.params?.name === 'BottomDiffuser');
  const drum = flushCmds.find((c) => c.params?.name === 'DrumShade');
  assert.deepEqual(finial.params.base, [0, 0, 0]);
  assert.equal(finial.params.height, 8);
  assert.deepEqual(diffuser.params.base, [0, 0, 8]);
  assert.equal(diffuser.params.height, 10);
  assert.deepEqual(drum.params.base, [0, 0, 16]);
  assert.equal(drum.params.height, 140 - 24 - 16);

  const undercab = getRecipe('lighting-under-cabinet-bar');
  const undercabCmds = undercab.buildCommands({ bar_w: 610, bar_h: 28, bar_d: 89 });
  const housing = undercabCmds.find((c) => c.params?.name === 'AluminumHousing');
  const rocker = undercabCmds.find((c) => c.params?.name === 'CctRockerSwitch');
  assert.equal(housing.params.width, 87);
  assert.equal(housing.params.center[1], 1);
  assert.equal(rocker.params.width, 6);
  assert.equal(rocker.params.center[1], -89 / 2 + 3);

  const sinkBase = getRecipe('cabinet-sink-base-farmhouse');
  const sinkCmds = sinkBase.buildCommands({ cab_w: 914, cab_h: 914, cab_d: 635 });
  const apron = sinkCmds.find((c) => c.params?.name === 'ApronSinkFront');
  const counter = sinkCmds.find((c) => c.params?.name === 'CounterSurround');
  assert.equal(apron.params.center[2] + apron.params.height / 2, counter.params.center[2] - counter.params.height / 2);

  // S4: integer enforcement in schema & validate()
  const drawerBase = getRecipe('cabinet-drawer-base');
  assert.throws(
    () => validateRecipeParams(drawerBase, { cab_w: 762, cab_h: 914, cab_d: 635, drawer_count: 3.5 }),
    /Invalid parameters/,
  );
  assert.ok(drawerBase.validate({ cab_w: 762, cab_h: 914, cab_d: 635, drawer_count: 3.5 }));
  assert.throws(
    () => validateRecipeParams(chand, { fix_w: 914, fix_h: 660, fix_d: 380, light_count: 5.5 }),
    /Invalid parameters/,
  );
  assert.ok(chand.validate({ fix_w: 914, fix_h: 660, fix_d: 380, light_count: 5.5 }));
  assert.throws(
    () => validateRecipeParams(track, { bar_w: 1219, bar_h: 165, bar_d: 140, head_count: 4.2 }),
    /Invalid parameters/,
  );
  assert.ok(track.validate({ bar_w: 1219, bar_h: 165, bar_d: 140, head_count: 4.2 }));

  // S5: aligned validate() mins with parameterSchema.*.min
  assert.ok(flush.validate({ drum_d: 249, drum_h: 140 }));
  assert.equal(flush.validate({ drum_d: 250, drum_h: 140 }), null);
  const sconce = getRecipe('lighting-wall-sconce');
  assert.ok(sconce.validate({ sconce_w: 152, sconce_h: 239, sconce_d: 178 }));
  assert.equal(sconce.validate({ sconce_w: 152, sconce_h: 240, sconce_d: 178 }), null);
  assert.ok(undercab.validate({ bar_w: 279, bar_h: 28, bar_d: 89 }));
  assert.equal(undercab.validate({ bar_w: 280, bar_h: 28, bar_d: 89 }), null);
  assert.ok(sinkBase.validate({ cab_w: 759, cab_h: 914, cab_d: 635 }));
  assert.equal(sinkBase.validate({ cab_w: 760, cab_h: 914, cab_d: 635 }), null);
  const island = getRecipe('cabinet-kitchen-island');
  assert.ok(island.validate({ island_w: 1499, island_h: 914, island_d: 965 }));
  assert.equal(island.validate({ island_w: 1500, island_h: 914, island_d: 965 }), null);
});
