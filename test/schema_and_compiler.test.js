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
