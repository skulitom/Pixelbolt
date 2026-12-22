// Run with node scripts/verify-recipes.mjs [python]. Python's jsonschema is a CI-only reference
// implementation. The product validator, compilers and renderer use the checked-out Pixelbolt code.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { compileAction, validateAction } from '../src/actions.js';
import { COMPILERS } from '../src/presets.js';
import { PixelError } from '../src/core.js';
import { patchRecipe } from '../src/patch.js';
import { resizeRecipe } from '../src/resize.js';
import { createBundle } from '../src/export.js';
import { decodePNG } from '../src/import.js';
import { prepareScene, renderScene } from '../src/scene.js';
import { createSceneBundle } from '../src/scene-export.js';
import { matrix } from './verify-build.mjs';
import { recipeCases, SEEDS } from './recipe-cases.mjs';

function checkImage(bytes, image) {
  const saved = decodePNG(bytes);
  assert.deepEqual([saved.width, saved.height], [image.width, image.height]);
  assert.deepEqual(Buffer.from(saved.data), Buffer.from(image.data));
}

async function editAndDeliver(recipe, remember) {
  const original = JSON.stringify(recipe);
  const project = validateAction(recipe).project;
  assert.ok(project.frames.length);
  remember('rendered recipe', recipe);
  const { recipe: edited } = patchRecipe(recipe, [{ paint: 'frames[0]', value: [{ x: 0, y: 0, color: '#09f' }] }]);
  const painted = validateAction(edited).project;
  assert.deepEqual([...painted.frames[0].data.slice(0, 4)], [0, 153, 255, 255]);
  remember('patched recipe', edited);
  const size = [project.width + 2, project.height + 2];
  const moved = resizeRecipe(edited, size).recipe;
  assert.deepEqual([moved.width, moved.height], size);
  remember('resized recipe', moved);
  const bundle = await createBundle(moved);
  checkImage(bundle.files.get(bundle.project.name + '.png'), bundle.atlas);
  assert.equal(JSON.stringify(recipe), original, 'editing and exporting must preserve the input recipe');
  return moved;
}

function read(format, doc) {
  if (format === 'scene') return prepareScene(doc);
  if (format === 'recipe') { validateAction(doc); return doc; }
  return compileAction(doc, { formatCheck: true }).recipe;
}

async function exercise(format, doc, readValue, remember) {
  if (format !== 'scene') return editAndDeliver(readValue, remember);
  const first = await createSceneBundle(doc);
  checkImage(first.files.get('scene.png'), renderScene(readValue));
  const edited = structuredClone(doc);
  const asset = doc.instances[0].asset;
  edited.assets[asset] = await editAndDeliver(doc.assets[asset], remember);
  remember('edited scene', edited, 'scene');
  const second = await createSceneBundle(edited);
  checkImage(second.files.get('scene.png'), renderScene(prepareScene(edited)));
}

function faultPath(error, path, format) {
  if (!(error instanceof PixelError)) return false;
  const errors = [error, ...(error.errors ?? [])];
  // Some source fields are checked when compiling their output recipe. Accept either documented
  // root, while requiring every segment below it to match the input location exactly.
  const paths = [path, format + '.' + path, 'project.' + path];
  return errors.some(e => paths.includes(e.path));
}

assert.ok(!faultPath(new PixelError('scene.assets.actor.name', 'bad asset name'), 'name', 'scene'));
assert.ok(!faultPath(new PixelError('project.frames[1].name', 'bad frame name'), 'frames[0].name', 'recipe'));

const input = recipeCases(), requests = [], problems = [];
const formats = ['recipe', 'scene', ...Object.keys(COMPILERS).map(s => s.replace('pixelforge-', ''))].sort();
assert.deepEqual([...new Set(input.map(c => c.format))].sort(), formats);
const valid = input.filter(c => !c.path);
assert.deepEqual(recipeCases(), input, 'the same seeds must generate the same corpus');
const crossReferences = ['poses', 'recipe', 'scene'];
for (const format of formats) {
  for (const seed of SEEDS) {
    const group = input.filter(c => c.format === format && c.seed === seed);
    const hasReference = crossReferences.includes(format);
    assert.equal(group.filter(c => !c.path).length, hasReference ? 2 : 1, format);
    assert.equal(group.filter(c => c.semantic).length, hasReference ? 1 : 0, format);
    const structural = group.filter(c => c.path && !c.semantic);
    const expectedFaults = format === 'recipe' ? 13 : 10;
    assert.equal(new Set(structural.map(c => c.label)).size, expectedFaults, format);
    assert.equal(structural.length, expectedFaults, format);
  }
}
const drawn = new Set(valid.filter(c => c.format === 'recipe').flatMap(c => c.doc.frames.flatMap(f =>
  (f.ops ?? f.layers[0].ops).map(op => op.op))));
assert.deepEqual([...drawn].sort(), ['ellipse', 'forms', 'grid', 'line', 'pixel', 'polygon', 'rect', 'stamp']);
for (const c of input) {
  const label = c.format + ' seed ' + c.seed + ' ' + c.label;
  const original = JSON.stringify(c.doc);
  let value, failure;
  try { value = read(c.format, c.doc); } catch (error) { failure = error; }
  requests.push({ label, type: c.format, doc: c.doc, expected: !c.path, schemaExpected: !c.path || Boolean(c.semantic), runtime: !failure });
  if (failure && (!c.path || !faultPath(failure, c.path, c.format))) {
    problems.push(label + ': expected ' + (c.path ?? 'success') + ', got ' + failure.message);
  }
  if (!failure && !c.path) {
    try {
      await exercise(c.format, c.doc, value, (step, output, type = 'recipe') => {
        requests.push({ label: label + ' ' + step, type, doc: output, expected: true, schemaExpected: true, runtime: true });
      });
    } catch (error) { problems.push(label + ' delivery: ' + error.message); }
  }
  assert.equal(JSON.stringify(c.doc), original, label + ' changed its input');
}
// Build manifests describe projects, so they have no compiler. verify-build exercises
// their runtime. Validate the same complete matrix and structural mistakes here.
const project = matrix();
requests.push({ label: 'build matrix', type: 'pixelbolt.build', doc: project, schemaExpected: true });
for (const output of [{ sheet: 'img', filname: 'a.png' }, { ico: 'x.ico', sizes: [0] },
  { still: '../x.png' }, { gif: 'x.png' }, { svg: 'x.svg', blink: true },
  { aseprite: 'x.aseprite', layers: [{ name: 'x', frames: ['up'] }] },
  { sheet: '.', keepColors: ['a'], omitColors: ['k'] }, { bundle: 'app', godot: true }]) {
  requests.push({ label: JSON.stringify(output), type: 'pixelbolt.build', schemaExpected: false,
    doc: { entries: [{ name: 'a', file: 'art.json', outputs: [output] }] } });
}
const checker = fileURLToPath(new URL('./check-recipe-schemas.py', import.meta.url));
const python = process.argv[2] ?? (process.platform === 'win32' ? 'python' : 'python3');
const checked = spawnSync(python, [checker], { input: JSON.stringify(requests.map(r => [r.type, r.doc])),
  encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
if (checked.error) throw checked.error;
assert.equal(checked.status, 0, checked.stderr);
const { formats: published, results } = JSON.parse(checked.stdout);
assert.deepEqual(published, [...formats, 'pixelbolt.build'].sort());
assert.equal(results.length, requests.length);
for (const [i, request] of requests.entries()) {
  const schema = results[i] === null;
  if (schema !== request.schemaExpected) problems.push(request.label + ': schema ' + (schema ? 'accepted unexpectedly' : results[i]));
  if (request.runtime !== request.expected) problems.push(request.label + ': runtime ' + (request.runtime ? 'accepted unexpectedly' : 'refused unexpectedly'));
}
if (problems.length) throw new Error(problems.join('\n'));
const semantic = input.filter(c => c.semantic).length;
console.log(valid.length + ' generated documents passed the delivery checks across ' + formats.length + ' formats. ' +
  (input.length - valid.length - semantic) + ' structural faults and ' + semantic + ' undefined references were refused with their paths. ' +
  results.length + ' documents were checked by the independent JSON Schema validator.');
