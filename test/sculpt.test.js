import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderProject, PixelError } from '../src/core.js';
import { compileSculpt, SCULPT_PATTERNS } from '../src/sculpt.js';
import { packageFiles } from '../scripts/build-studio.mjs';
import { sculptPresets } from '../scripts/sculpt-presets.mjs';
import { SCULPT_SHOWCASE, buildSculptGIFs } from '../showcase/sculpt/build.mjs';
import { goldens } from '../scripts/goldens.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const sha = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
// The compiled recipe of every preset, in test/goldens/sculpt.json. They change with any change to what the compiler
// draws: node scripts/goldens.mjs sculpt draws them before and after, and --write updates them.
const golden = goldens(new URL('./goldens/sculpt.json', import.meta.url));
const palette = { k: '#101018', a: '#301820', b: '#703028', c: '#b05030', d: '#e09050', e: '#ffd8a0', x: '#20a0ff', p: '#203040', q: '#6080a0' };
const materials = { skin: { colors: ['a', 'b', 'c', 'd', 'e'] }, steel: { colors: ['p', 'q'] } };
const source = (masses, extra = {}) => ({ format: 'pixelforge-sculpt', version: 1, name: 'probe', width: 40, height: 40, origin: [20, 34], pitch: 0, palette, materials: structuredClone(materials), masses, ...extra });
const ball = (at, size, more = {}) => ({ material: 'skin', ball: { at, size }, ...more });
const grids = compiled => Object.fromEntries(compiled.recipe.frames.map(frame => [frame.name, frame.ops[0].rows]));
const first = s => compileSculpt(s).recipe.frames[0].ops[0].rows;
const count = (rows, keys) => rows.reduce((sum, row) => sum + [...row].filter(key => keys.includes(key)).length, 0);
const refused = (s, where, pattern) => assert.throws(() => compileSculpt(s), error => error instanceof PixelError && error.path === where && pattern.test(error.message), `${where} ${pattern}`);

golden.test('every sculpt example compiles to its golden recipe without a warning and draws only palette keys', async () => {
  const seen = [];
  const { files } = await buildSculptGIFs({}, (name, example, { recipe, metadata, warnings }) => {
    seen.push(name);
    assert.deepEqual(example, JSON.parse(JSON.stringify(sculptPresets[name])), `examples/${name}.sculpt.json is stale; run node scripts/generate-examples.js`);
    golden.equal(name, sha(recipe), { recipe, note: 'Rebuild the GIFs too: node showcase/sculpt/build.mjs --force.' });
    assert.deepEqual(warnings, [], name);
    const keys = new Set([...Object.keys(example.palette), '.']);
    for (const frame of recipe.frames) for (const row of frame.ops[0].rows) for (const key of row) assert.ok(keys.has(key), `${name} draws ${key}`);
    // The work a source takes is counted, never timed; the shipped ones stay well inside the limit.
    assert.ok(metadata.measurements < 200e6, `${name} takes ${metadata.measurements} measurements`);
    renderProject(recipe);
  });
  assert.deepEqual(seen, SCULPT_SHOWCASE);
  assert.deepEqual(Object.keys(sculptPresets).sort(), [...SCULPT_SHOWCASE].sort());
  for (const [file, bytes] of files) assert.ok(bytes.equals(await readFile(path.join(root, file))), `${file} is stale; run node showcase/sculpt/build.mjs --force`);
});

test('a ball is lit from the upper left, in its material\'s order of colours', () => {
  const rows = first(source({ body: ball([0, 0, 14], 10) }));
  const at = (x, y) => 'abcde'.indexOf(rows[y][x]);
  assert.ok(at(16, 15) > at(20, 20) && at(20, 20) > at(26, 26), rows.join('\n'));
  assert.equal(count(rows, 'k'), 0, 'no outline unless one is asked for');
  assert.ok(count(first(source({ body: ball([0, 0, 14], 10) }, { outline: 'k' })), 'k') > 30);
  // Light from straight ahead shades both sides alike, but for a pixel or two on the edge between two colours.
  const ahead = first(source({ body: ball([0, 0, 14], 10) }, { light: [0, 1, 0] }));
  assert.ok(ahead.reduce((sum, row) => sum + [...row].filter((key, x) => key !== row[39 - x]).length, 0) <= 12, ahead.join('\n'));
});

test('masses of one group melt together and those of two keep a line between them', () => {
  const pair = group => source({ far: ball([0, -6, 16], 9, { ...(group && { group }) }), near: ball([0, 8, 10], 5, { ...(group && { group }) }) }, { light: [0, 1, 0], materials: { ...materials, skin: { ...materials.skin, edge: 'x' } } });
  assert.ok(count(first(pair()), 'x') > 6);
  const joined = source({ left: ball([-5, 0, 14], 6, { group: 'one', blend: 6 }), right: ball([5, 0, 14], 6, { group: 'one', blend: 6 }) });
  const apart = source({ left: ball([-5, 0, 14], 6), right: ball([5, 0, 14], 6) });
  const solid = rows => rows.reduce((sum, row) => sum + row.replaceAll('.', '').length, 0);
  assert.ok(solid(first(joined)) > solid(first(apart)) + 6, 'a blend fills the waist between them');
});

test('a body seen along its length has no line drawn across it', () => {
  const long = source({ body: { material: 'skin', points: [[0, -14, 14, 8], [0, 14, 14, 8]] } }, { pitch: 20, materials: { ...materials, skin: { ...materials.skin, edge: 'x' } } });
  assert.equal(count(first(long), 'x'), 0);
});

test('headings turn the figure as a stack\'s do, and the recipe says which frame shows which', () => {
  const nose = { body: ball([0, 0, 14], 8), nose: { material: 'steel', ball: { at: [0, 10, 14], size: 3 } } };
  const compiled = compileSculpt(source(nose, { headings: [0, 90, 180, 270], directions: { west: 90 }, animations: { nod: { frames: 4, headings: [90, 270], motion: { body: { sway: { move: [0, 0, 2] } } } } } })), views = grids(compiled);
  const across = rows => { const xs = rows.flatMap(row => [...row].flatMap((key, x) => ('pq'.includes(key) ? [x] : []))); return xs.length ? xs.reduce((a, b) => a + b) / xs.length : null; };
  assert.ok(Math.abs(across(views['heading-0']) - 19.5) < 1);
  assert.ok(across(views['heading-90']) < 12 && across(views['heading-270']) > 27);
  assert.equal(across(views['heading-180']), null, 'the back hides it');
  assert.deepEqual(Object.keys(compiled.recipe.animations), ['turn', 'nod-west', 'nod-270']);
  assert.deepEqual(compiled.recipe.headings.frames, { 0: 'heading-0', 90: 'heading-90', 180: 'heading-180', 270: 'heading-270' });
  assert.deepEqual(compiled.recipe.headings.animations, { nod: { 90: 'nod-west', 270: 'nod-270' } });
  assert.deepEqual(compiled.recipe.headings.toward[90], [-1, 0]);
});

test('a mirrored mass is the same seen in a mirror, and moves so', () => {
  const both = source({ arm: { material: 'skin', mirror: true, points: [[5, 0, 20, 3], [12, 4, 12, 2]] } }, { light: [0, 1, 1], animations: { wave: { frames: 4, motion: { arm: { sway: { turn: [10, 20, 30] } } } } } });
  for (const rows of Object.values(grids(compileSculpt(both)))) {
    const flat = rows.map(row => row.replace(/[^.]/g, '#'));
    assert.deepEqual(flat.map(row => [...row].reverse().join('')), flat);
  }
});

test('motion: a sway closes its loop, keys hold their poses, and what rides a mass goes with it', () => {
  const s = source({ body: ball([0, 0, 10], 5), hat: { material: 'steel', on: 'body', ball: { at: [0, 0, 18], size: 3 } } }, { joints: { top: { at: [0, 0, 20], on: 'body' } },
    animations: { slide: { frames: 5, loop: false, motion: { body: { keys: [{ frame: 0 }, { frame: 4, move: [8, 0, 0] }] } } }, sway: { frames: 8, motion: { body: { sway: { move: [4, 0, 0] } } } } } });
  const compiled = compileSculpt(s), views = grids(compiled);
  const left = rows => Math.min(...rows.map(row => row.search(/[pq]/)).filter(x => x >= 0));
  assert.equal(left(views['slide-0-4']) - left(views['slide-0-0']), 8, 'the hat rides the body');
  const point = name => compiled.recipe.frames.find(frame => frame.name === name).points.top;
  assert.deepEqual([point('slide-0-4')[0] - point('slide-0-0')[0], point('slide-0-4')[1]], [8, point('slide-0-0')[1]]);
  assert.deepEqual(views['sway-0-0'], views['sway-0-4'], 'half way round a sway is back at rest');
  assert.deepEqual(views['sway-0-0'], views['heading-0']);
  assert.equal(compiled.recipe.animations['slide-0'].loop, false);
});

test('marks sit on their point, hide behind the figure and narrow as it turns', () => {
  const eye = (more = {}) => source({ head: ball([0, 0, 16], 9) }, { headings: [0, 60, 180], marks: [{ name: 'eye', at: [0, 9, 16], rows: ['xxxxx'], ...more }] });
  const widths = s => Object.values(grids(compileSculpt(s))).map(rows => count(rows, 'x'));
  assert.deepEqual(widths(eye()), [5, 5, 0]);
  const [front, side, back] = widths(eye({ drawn: 0 }));
  assert.ok(front === 5 && side < 5 && side > 0 && back === 0, `${front} ${side} ${back}`);
  assert.deepEqual(widths(eye({ headings: [60] })), [0, 5, 0]);
  // A mark that never shows is said, with what to change.
  assert.match(compileSculpt(eye({ at: [0, 0, 16], reach: 0 })).warnings.join(), /these marks draw nothing: eye/);
  // A shift keeps to the material's own colours.
  const plain = first(source({ head: ball([0, 0, 16], 9) })), darker = first({ ...eye({ rows: undefined, polygon: [[-3, -3], [3, -3], [3, 3], [-3, 3]], shift: -1 }), headings: [0] });
  let moved = 0;
  plain.forEach((row, y) => [...row].forEach((key, x) => { if (darker[y][x] !== key) { moved++; assert.equal('abcde'.indexOf(darker[y][x]), 'abcde'.indexOf(key) - 1); } }));
  assert.ok(moved > 30);
});

test('patterns stay in their material and are left out where they would be noise', () => {
  for (const type of SCULPT_PATTERNS.filter(name => name !== 'veins')) {
    const at = (size, scale = 1) => first(source({ body: ball([0, 0, 14], 12) }, { scale, materials: { skin: { colors: ['a', 'b', 'c', 'd', 'e'], pattern: { type, size, from: 0, to: 2 } } } }));
    const plain = first(source({ body: ball([0, 0, 14], 12) }));
    assert.notDeepEqual(at(5), plain, type);
    assert.deepEqual(at(2), plain, `${type} under three pixels`);
  }
});

test('what a source gets wrong is named by its field', () => {
  const body = ball([0, 0, 14], 8), ok = { body };
  refused(source({}), 'sculpt.masses', /at least one mass/);
  refused(source({ body: { material: 'skin' } }), 'sculpt.masses.body', /choose one of points/);
  refused(source({ body: { ...body, material: 'wood' } }), 'sculpt.masses.body.material', /skin, steel/);
  refused(source({ body: { ...body, on: 'hip' } }), 'sculpt.masses.body.on', /unknown joint or mass/);
  refused(source({ a: { ...body, on: 'b' }, b: { ...body, on: 'a' } }), 'sculpt.masses.a.on', /circle/);
  refused(source({ body: { ...body, curve: true } }), 'sculpt.masses.body.curve', /through its points/);
  refused(source({ 'arm-mirror': body }), 'sculpt.masses.arm-mirror', /mirrored copies/);
  refused(source(ok, { joints: { body: { at: [0, 0, 0] } } }), 'sculpt.masses.body', /already the name/);
  refused(source(ok, { materials: { skin: { colors: ['z'] } } }), 'sculpt.materials.skin.colors[0]', /key in the palette/);
  refused(source(ok, { marks: [{ at: [0, 0, 0], line: [[0, 0]] }] }), 'sculpt.marks[0]', /give color/);
  refused(source(ok, { marks: [{ at: [0, 0, 0], rows: ['x'], clip: 'tail' }] }), 'sculpt.marks[0].clip', /expected a mass or a group/);
  refused(source(ok, { animations: { turn: { frames: 2, motion: { body: { sway: { turn: [1, 0, 0] } } } } } }), 'sculpt.animations.turn', /headings/);
  refused(source(ok, { animations: { bob: { frames: 2, motion: { body: { sway: { bend: [1, 0, 0] } } } } } }), 'sculpt.animations.bob.motion.body.sway.bend', /not a limb/);
  refused(source(ok, { headings: Array.from({ length: 200 }, (_, i) => i), animations: { bob: { frames: 2, motion: { body: { sway: { move: [0, 0, 1] } } } } } }), 'sculpt.animations', /a recipe holds 256/);
  assert.match(compileSculpt(source({ body: ball([0, 0, 14], 30) })).warnings.join(), /reaches the left, top, right, bottom edge/);
  assert.match(compileSculpt(source({ body, heart: ball([0, 0, 14], 2) })).warnings.join(), /never seen at any heading or frame: heart/);
});

test('the work a source takes is limited part way through a frame, naming what to lower', () => {
  const s = source({ body: ball([0, 0, 14], 8), tail: { material: 'skin', points: [[0, -6, 10, 3], [9, -9, 6, 1]] } }), { metadata } = compileSculpt(s);
  assert.throws(() => compileSculpt(s, { work: metadata.measurements / 2 }), error => error.path === 'sculpt' && /million measurements, reached in heading-0 at row \d+; use fewer/.test(error.message));
  assert.equal(compileSculpt(s, { work: metadata.measurements }).metadata.measurements, metadata.measurements);
});

test('compiling leaves the source as it was', async () => {
  const s = source({ body: ball([0, 0, 14], 8) }, { joints: { crown: { at: [0, 0, 22] } } }), before = structuredClone(s);
  const { recipe } = compileSculpt(s);
  assert.deepEqual(s, before);
  assert.deepEqual(recipe.anchor, [20, 34]);
  assert.deepEqual(recipe.ramps, [['a', 'b', 'c', 'd', 'e'], ['p', 'q']]);
  const packed = await packageFiles(root);
  for (const file of ['src/sculpt.js', 'src/headings.js', 'sculpt.schema.json', 'examples/perched-dragon.sculpt.json']) assert.ok(packed.has?.(file) ?? packed.includes(file), file);
});

test('a lamp brightens what is near it and faces it, rides its joint and burns only in the frames named', () => {
  const masses = { body: ball([0, 0, 14], 9) }, joints = { hand: { at: [12, 0, 14] } }, bright = rows => rows.map(row => [...row].map(key => 'abcde'.indexOf(key)));
  const lamp = { at: [14, 4, 14], on: 'hand', radius: 30 }, dark = first(source(masses, { joints })), lit = first(source(masses, { joints, lamps: [lamp] }));
  const gain = (from, to) => { let sum = 0; bright(lit).forEach((row, y) => row.forEach((v, x) => { if (v >= 0 && x >= from && x < to) sum += v - bright(dark)[y][x]; })); return sum; };
  assert.equal(count(lit, 'abcde'), count(dark, 'abcde'));
  assert.ok(gain(20, 40) > 20 && gain(20, 40) > 3 * gain(0, 20), `right ${gain(20, 40)}, left ${gain(0, 20)}`);
  assert.deepEqual(first(source(masses, { joints, lamps: [{ ...lamp, strength: 0 }] })), dark);
  const animations = { fire: { frames: 3, motion: { hand: { sway: { move: [0, 0, 0] } } } } }, moving = grids(compileSculpt(source(masses, { joints, animations, lamps: [{ ...lamp, during: { fire: [1] } }] })));
  assert.deepEqual([moving['heading-0'], moving['fire-0-0'], moving['fire-0-1'], moving['fire-0-2']], [dark, dark, lit, dark]);
  const sheet = { fin: { material: 'skin', ribs: [[[-10, 0, 4], [-10, 0, 26]], [[10, 0, 4], [10, 0, 26]]] } }, small = { nub: ball([0, -8, 2], 2) };
  assert.notDeepEqual(first(source(small, { sheets: sheet, lamps: [{ at: [6, 8, 14], radius: 20 }] })), first(source(small, { sheets: sheet })));
  refused(source(masses, { lamps: [{ at: [0, 0, 0] }] }), 'sculpt.lamps[0].radius', /number/);
  refused(source(masses, { lamps: [{ ...lamp }] }), 'sculpt.lamps[0].on', /unknown joint or mass/);
  refused(source(masses, { joints, lamps: [{ ...lamp, during: { roar: [0] } }] }), 'sculpt.lamps[0].during.roar', /unknown animation/);
});
