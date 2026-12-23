import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { renderProject, PixelError } from '../src/core.js';
import { compilePoses, expandPoses, motionPoses } from '../src/authoring.js';
import { FORM_KINDS, FORM_TEXTURES, FORM_LIMIT } from '../src/forms.js';
import { formsExamples, courier, fisher, pony, kingfisher, owl } from '../scripts/forms-examples.mjs';
import { createSceneBundle } from '../src/scene-export.js';
import { buildFormsGIFs } from '../showcase/forms/build.mjs';
import { goldens } from '../scripts/goldens.mjs';

const sha = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
// The pixels of the painted examples, in test/goldens/forms.json: they change with anything `forms` draws.
const golden = goldens(new URL('./goldens/forms.json', import.meta.url));
const palette = { a: '#101018', b: '#402030', c: '#905040', d: '#d09050', e: '#f8e0a0', p: '#102030', q: '#406080', r: '#90b0c0', x: '#ff00ff' };
const ramps = [[...'abcde'], [...'pqr']];
const recipe = (op, size = 24) => ({ version: 1, name: 'probe', width: size, height: size, palette, ramps, animations: {}, frames: [{ name: 'f', ops: [{ op: 'forms', ...op }] }] });
const byHex = new Map(Object.entries(palette).map(([key, hex]) => [hex, key]));
// The palette key at each cell, '.' where nothing is drawn.
const rows = (op, size = 24) => {
  const { data } = renderProject(recipe(op, size)).frames[0];
  return Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => {
    const i = (y * size + x) * 4;
    return data[i + 3] ? byHex.get(`#${[0, 1, 2].map(k => data[i + k].toString(16).padStart(2, '0')).join('')}`) ?? '?' : '.';
  }).join(''));
};
const refused = (op, where, pattern) => assert.throws(() => renderProject(recipe(op)), error => error instanceof PixelError && error.path === `project.frames[0].ops[0]${where}` && pattern.test(error.message), `${where} ${pattern}`);
const ball = { ellipse: [11, 11, 8, 8], color: 'c' }, wall = { points: [[2, 2], [21, 2], [21, 21], [2, 21]], color: 'c', form: 'flat' };

golden.test('the painted examples draw their golden pixels without a warning', () => {
  for (const [name, source] of Object.entries(formsExamples)) {
    const project = renderProject(source);
    assert.deepEqual(project.warnings, [], name);
    golden.equal(name, sha(project.frames.map(frame => createHash('sha256').update(frame.data).digest('hex'))), { frames: project.frames.map(frame => ({ name: frame.name, width: project.width, height: project.height, data: frame.data })) });
  }
  for (const [name, source] of Object.entries({ courier, fisher, pony, kingfisher, owl })) {
    const { recipe, warnings } = compilePoses(source);
    assert.equal(warnings, undefined, name);
    golden.equal(name, sha(recipe), { recipe });
  }
});

test('the shipped files are what the generator writes', async () => {
  for (const [name, source] of Object.entries({ courier, fisher, pony, kingfisher, owl })) assert.deepEqual(JSON.parse(await readFile(new URL(`../examples/${name}.poses.json`, import.meta.url), 'utf8')), JSON.parse(JSON.stringify(source)), name);
  for (const [name, source] of Object.entries(formsExamples)) assert.deepEqual(JSON.parse(await readFile(new URL(`../examples/${name}.json`, import.meta.url), 'utf8')), source, name);
});

test('an exported scene draws a painted figure offline as the renderer does', async t => {
  const recipe = formsExamples.ranger, { files } = await createSceneBundle({ format: 'pixelforge-scene', version: 1, name: 'meeting', width: 128, height: 128, assets: { ranger: recipe }, instances: [{ name: 'ranger', asset: 'ranger', at: [16, 16] }] });
  const folder = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-painted-')); t.after(() => rm(folder, { recursive: true, force: true }));
  await writeFile(path.join(folder, 'package.json'), '{"type":"module"}');
  for (const [file, bytes] of files) if (/^player\/[^/]+\.js$/.test(file)) await writeFile(path.join(folder, path.basename(file)), bytes);
  const player = await import(pathToFileURL(path.join(folder, 'core.js')));
  assert.deepEqual(player.renderProject(recipe).frames[0].data, renderProject(recipe).frames[0].data);
});

test('the README pictures are current', async () => {
  for (const [file, bytes] of await buildFormsGIFs()) assert.ok(bytes.equals(await readFile(new URL(`../${file}`, import.meta.url))), `${file} is stale; run node showcase/forms/build.mjs --force`);
});

test('a ball is lit from up and left, dark down and right, and never leaves its ramp', () => {
  const drawn = rows({ shapes: [ball] });
  assert.equal(drawn[7][7], 'd');
  assert.ok('ab'.includes(drawn[16][16]));
  assert.ok(drawn.every(row => /^[.abcde]+$/.test(row)));
  const turned = rows({ shapes: [ball], light: [0.5, -0.62, 0.8] });
  assert.equal(turned[7][15], 'd');
  assert.ok('ab'.includes(turned[16][6]));
});

test('a mark that glows keeps its colour in the shade, and only a drawing that plays warns of what the canvas cuts', () => {
  const ball = { name: 'ball', ellipse: [12, 12, 9, 9], color: 'c' }, eye = extra => ({ on: 'ball', ellipse: [17, 17, 1, 1], color: 'd', ...extra });
  const seen = extra => { const p = renderProject(recipe({ shapes: [ball, eye(extra)] })), i = (17 * p.width + 17) * 4; return [...p.frames[0].data.slice(i, i + 3)].join(); };
  const plain = renderProject(recipe({ shapes: [{ ellipse: [12, 12, 9, 9], color: 'd', glow: true }] }));
  assert.equal(seen({ glow: true }), [...plain.frames[0].data.slice((12 * plain.width + 12) * 4, (12 * plain.width + 12) * 4 + 3)].join());
  assert.notEqual(seen({}), seen({ glow: true }));
  assert.throws(() => renderProject(recipe({ shapes: [{ ...ball, glow: 1 }] })), /shapes\[0\]\.glow: expected a boolean/);
  const off = recipe({ shapes: [{ ...ball, ellipse: [2, 12, 9, 9] }] });
  assert.equal(renderProject(off).clipping, undefined);
  assert.match(renderProject({ ...off, frames: [off.frames[0], { ...off.frames[0], name: 'second' }], animations: { idle: { frames: [off.frames[0].name, 'second'] } } }).warnings.join(' '), /falls outside the canvas and is clipped: project\.frames\[0\]\.ops\[0\]/);
});

test('a colour on no ramp is flat, and tone moves a whole shape', () => {
  assert.deepEqual([...new Set(rows({ shapes: [{ ...ball, color: 'x' }], outline: false }).join(''))].sort(), ['.', 'x']);
  assert.equal(rows({ shapes: [wall] })[11][11], 'c');
  assert.equal(rows({ shapes: [{ ...wall, tone: -1 }] })[11][11], 'b');
});

test('faces of one colour part by the way they lean', () => {
  const lean = facing => rows({ shapes: [{ ...wall, ...(facing && { facing }) }] })[11][11];
  assert.equal(lean([0, -1]), 'd');
  assert.equal(lean([1, 0]), 'b');
  assert.equal(lean([0, 1]), 'b');
});

test('what stands off shades what lies behind it, as far as its lift', () => {
  const patch = lift => rows({ shapes: [wall, { points: [[6, 6], [11, 6], [11, 11], [6, 11]], color: 'r', form: 'flat', lift }] });
  const down = drawn => { let n = 0; while (drawn[12 + n][13 + n] !== 'c') n++; return n; };
  assert.ok(down(patch(4)) > down(patch(2)));
  assert.equal(patch(0)[12][13], 'c');
});

test('where a part lies over one of like lightness, the one behind darkens beside it and the front one catches light', () => {
  // The same two parts, the front one once in a colour as light as the one behind and once in a far lighter one.
  const parts = color => rows({ shapes: [{ ...wall, form: 'round' }, { ellipse: [14, 14, 6, 6], color, lift: 1 }] }), order = 'abcde';
  const like = parts('c'), unlike = parts('e'), darker = [], edge = [];
  like.forEach((row, y) => [...row].forEach((key, x) => {
    const inside = (x - 14) ** 2 + (y - 14) ** 2 < 36;
    if (inside || !order.includes(key) || !order.includes(unlike[y][x])) return;
    const steps = order.indexOf(unlike[y][x]) - order.indexOf(key);
    assert.ok(steps === 0 || steps === 1, `${x},${y}`);
    if (steps) darker.push(Math.sqrt((x - 14) ** 2 + (y - 14) ** 2)); else edge.push(1);
  }));
  assert.ok(darker.length > 5 && edge.length > darker.length, `${darker.length} of ${edge.length + darker.length}`);
  assert.ok(Math.max(...darker) < 6 + 5, `only beside the join, not ${Math.max(...darker)}`);
});

test('a join keeps what was decided for it through all the frames of a drawing', () => {
  // The front part slides off the lit side of the one behind; alone, the last frame would be decided on what shows of it there.
  const at = x => ({ op: 'forms', shapes: [{ ...ball }, { ellipse: [x, 12, 5, 5], color: 'q', lift: 1 }] });
  const drawn = list => { const source = recipe({}); source.frames = list.map((x, i) => ({ name: `f${i}`, ops: [at(x)] })); return renderProject(source).frames.map(frame => sha([...frame.data])); };
  const all = [6, 8, 10, 12, 14, 16, 18, 20], alone = all.map(x => drawn([x])[0]), moving = drawn(all);
  assert.equal(moving[0], alone[0]);
  // Frames of another drawing (other colours) decide for themselves.
  const mixed = recipe({}); mixed.frames = [{ name: 'other', ops: [{ op: 'forms', shapes: [ball] }] }, { name: 'f', ops: [at(18)] }];
  assert.equal(sha([...renderProject(mixed).frames[1].data]), alone[6]);
  const changed = moving.filter((hash, i) => hash !== alone[i]).length;
  assert.ok(changed > 0, 'the example must hold a join that would have changed its mind');
});

test('a mark laid on a shape is clipped to it and takes its light', () => {
  const drawn = rows({ shapes: [{ ...ball, name: 'ball' }, { on: 'ball', points: [[0, 9], [23, 9], [23, 14], [0, 14]], color: 'q' }] });
  const plain = rows({ shapes: [ball] });
  drawn.forEach((row, y) => [...row].forEach((key, x) => assert.equal(key === '.', plain[y][x] === '.', `${x},${y}`)));
  assert.ok(new Set(drawn[11].replace(/[^pqr]/g, '')).size > 1, drawn[11]);
});

test('mirror draws the other half, lit from the same side', () => {
  const drawn = rows({ shapes: [{ ellipse: [6, 12, 4, 4], color: 'c', mirror: 11.5 }] });
  assert.equal(drawn[10][4], 'd');
  assert.equal(drawn[10][15], 'd');
});

test('the outline is each material\'s own dark, one key, or none', () => {
  const edge = (outline, color = 'c') => rows({ shapes: [{ ...ball, color }], ...(outline !== undefined && { outline }) })[11].trim().replace(/^\.+|\.+$/g, '').at(-1);
  assert.equal(edge(), 'a');
  assert.equal(edge(undefined, 'q'), 'p');
  assert.equal(edge('x'), 'x');
  assert.equal(rows({ shapes: [ball], outline: false })[11].replaceAll('.', '').length + 2, rows({ shapes: [ball] })[11].replaceAll('.', '').length);
});

test('a lamp lifts what is near it, and x and y move the whole drawing', () => {
  assert.equal(rows({ shapes: [wall], lamps: [{ x: 11, y: 11, radius: 6, steps: 2 }] })[11][11], 'e');
  const at = rows({ shapes: [{ ...ball, texture: 'stone' }], outline: false }), moved = rows({ shapes: [{ ...ball, texture: 'stone' }], outline: false, x: 2, y: 1 });
  assert.equal(moved.slice(4, 21).map(row => row.slice(4, 22)).join('\n'), at.slice(3, 20).map(row => row.slice(2, 20)).join('\n'));
});

test('every form and texture draws, a large one as a small one does', () => {
  for (const form of FORM_KINDS) for (const texture of FORM_TEXTURES) assert.ok(new Set(rows({ shapes: [{ ...ball, form, texture }] }).join('')).size > 2, `${form} ${texture}`);
  const large = rows({ shapes: [{ points: [[10, 120], [60, 20], [170, 20], [220, 120], [170, 220], [60, 220]], curve: true, color: 'c' }] }, 240);
  assert.equal(large[70][70], 'd');
  assert.ok('ab'.includes(large[195][180]));
});

test('holes are cut out, and what is left is lit about its own band', () => {
  const plain = { ellipse: [11, 11, 9, 9], color: 'c' }, ring = { ...plain, holes: [{ ellipse: [11, 11, 4, 4] }] }, at = (grid, x, y) => grid[y][x];
  const grid = rows({ shapes: [ring], outline: false }), shade = key => 'abcde'.indexOf(key);
  assert.equal(at(grid, 11, 11), '.');
  assert.equal(at(rows({ shapes: [plain], outline: false }), 11, 11) === '.', false);
  // The far side of the hole faces the light again, as the near side turns from it.
  assert.ok(shade(at(grid, 16, 16)) > shade(at(grid, 7, 7)), `${at(grid, 16, 16)} ${at(grid, 7, 7)}`);
  // It moves, turns over and is drawn with the operation it is in; a hole through the whole leaves nothing.
  const letter = { points: [[2, 2], [9, 2], [9, 20], [2, 20]], holes: [{ points: [[4, 5], [6, 5], [6, 9], [4, 9]] }], color: 'c', form: 'flat' };
  const pair = rows({ shapes: [{ ...letter, mirror: 11 }], outline: false });
  assert.deepEqual([at(pair, 5, 7), at(pair, 17, 7), at(pair, 5, 14), at(pair, 17, 14)].map(key => key === '.'), [true, true, false, false]);
  assert.equal(at(rows({ x: 3, y: 2, shapes: [letter], outline: false }), 8, 9), '.');
  assert.equal(rows({ shapes: [{ ...plain, holes: [{ ellipse: [11, 11, 12, 12] }] }], outline: false }).join('').replace(/\./g, ''), '');
  refused({ shapes: [{ limb: [[1, 1, 2], [9, 9, 2]], color: 'c', holes: [{ ellipse: [5, 5, 1, 1] }] }] }, '.shapes[0].holes', /points or an ellipse/);
  refused({ shapes: [{ ...plain, holes: [] }] }, '.shapes[0].holes', /1 to 16/);
  refused({ shapes: [{ ...plain, holes: [{ curve: true }] }] }, '.shapes[0].holes[0]', /one of points/);
});

test('puffs are one mass: lit above, dim below, with folds and no line between them', () => {
  const list = [[7, 14, 4], [12, 10, 5], [17, 14, 4]], cloud = rows({ shapes: [{ puffs: list, color: 'c' }], outline: false }), balls = rows({ shapes: list.map(([x, y, r]) => ({ ellipse: [x, y, r, r], color: 'c' })), outline: false });
  const shade = key => 'abcde'.indexOf(key), mean = grid => { const cells = grid.join('').replace(/\./g, ''); return [...cells].reduce((sum, key) => sum + shade(key), 0) / cells.length; };
  // The same cells, and none of the darkest seams the balls draw where one lies on another.
  assert.equal(cloud.join('').replace(/[^.]/g, '#'), balls.join('').replace(/[^.]/g, '#'));
  assert.ok(mean(cloud.slice(4, 10)) > mean(cloud.slice(14, 19)) + .5, `${mean(cloud.slice(4, 10))} above, ${mean(cloud.slice(14, 19))} below`);
  const changes = grid => grid.reduce((sum, row) => sum + [...row].filter((key, x) => x && key !== '.' && row[x - 1] !== '.' && key !== row[x - 1]).length, 0);
  assert.ok(changes(cloud) < changes(balls), `${changes(cloud)} steps in the mass, ${changes(balls)} in the balls`);
  // One that has shrunk to nothing is gone.
  assert.deepEqual(rows({ shapes: [{ puffs: [...list, [3, 3, 0]], color: 'c' }], outline: false }), cloud);
  assert.equal(rows({ shapes: [{ puffs: [[9, 9, 0]], color: 'c' }], outline: false }).join('').replace(/\./g, ''), '');
  for (const [puffs, where] of [[[], '.puffs'], [[[1, 2]], '.puffs[0]'], [[[1, 2, -1]], '.puffs[0][2]']]) refused({ shapes: [{ puffs, color: 'c' }] }, `.shapes[0]${where}`, /./);
});

test('a cloud is flat within, lit along the lobes on the side of the light, and keeps a gap but not a chink', () => {
  const heap = [[14, 26, 9], [28, 18, 11], [42, 26, 9], [28, 28, 10]], draw = (puffs, more = {}) => rows({ shapes: [{ puffs, color: 'c', ...more }], outline: false }, 60);
  const cloud = draw(heap), at = (x, y) => cloud[y][x], middle = at(28, 30);
  assert.notEqual(at(20, 11), middle, 'the outer edge toward the light is lit');
  assert.equal(at(20, 11), at(21, 22), 'and so is the edge of the lobe in front, within the mass');
  assert.notEqual(at(50, 31), middle, 'the far edge is in shade');
  // `bulge` is how deep the light goes in: at 0 the mass is one flat tone.
  assert.equal(new Set(draw(heap, { bulge: 0 }).join('').replaceAll('.', '')).size, 1);
  // Four puffs round a point leave a chink, which closes; a ring of smoke keeps its middle.
  assert.notEqual(draw([[16, 16, 7], [27, 16, 7], [16, 27, 7], [27, 27, 7]])[21][21], '.');
  const ring = [[30, 8, 5], [38, 12, 5], [41, 20, 5], [38, 28, 5], [30, 32, 5], [22, 28, 5], [19, 20, 5], [22, 12, 5]];
  assert.equal(draw(ring)[20][30], '.');
});

test('a tip that hangs by its corner is taken off, and a thin line keeps its end', () => {
  // A blade at 45 degrees whose point is one pixel past its body: outlined, it was a little cross.
  const blade = rows({ shapes: [{ points: [[5, 16], [15, 6], [19, 2], [17, 8], [7, 18]], color: 'c' }], outline: false }), alone = grid => grid.flatMap((row, y) => [...row].flatMap((key, x) => (key !== '.' && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (grid[y + dy]?.[x + dx] ?? '.') !== '.') ? [[x, y]] : [])));
  assert.deepEqual(alone(blade), []);
  assert.equal(alone(rows({ shapes: [{ limb: [[4, 14, 0], [14, 4, 0]], color: 'c' }], outline: false })).length, 11);
});

test('a shape cut by the canvas is named with how much of it is lost', () => {
  const op = x => ({ op: 'forms', shapes: [ball, { name: 'wing', ellipse: [x, 11, 4, 2], color: 'c' }] }), film = { ...recipe(op(12)), animations: undefined, frames: [{ name: 'a', ops: [op(12)] }, { name: 'b', ops: [op(23)] }] };
  const { clipping } = renderProject(film);
  assert.equal(clipping.length, 1); assert.match(clipping[0].path, /^project\.frames\[1\]\.ops\[0\]\.shapes\[1\] \("wing", ellipse/); assert.ok(clipping[0].pixels > 5);
});

test('a mark that turns out of sight in some frames of an animation is no mistake', () => {
  const mark = (x, name) => ({ op: 'forms', shapes: [ball, { ellipse: [x, 11, 2, 2], color: 'c', ...(name && { name }) }] });
  const film = (xs, more) => ({ ...recipe(mark(11)), animations: undefined, frames: xs.map((x, i) => ({ name: `f${i}`, ops: [mark(x)] })), ...more });
  assert.deepEqual(renderProject(film([11, 90, 11])).warnings, []);
  assert.match(renderProject(film([90, 90])).warnings.join(' '), /2 shapes drew nothing/);
  // In a whole picture that plays it waits to drift in; in a still one it is a slip.
  const sky = (place, more) => { const made = film(place, more); for (const frame of made.frames) frame.ops.unshift({ op: 'rect', x: 0, y: 0, w: made.width, h: made.height, color: 'a' }); return made; };
  assert.deepEqual(renderProject(sky([90, 90])).warnings, []);
  assert.match(renderProject(sky([90, 90], { animations: {} })).warnings.join(' '), /2 shapes drew nothing/);
  assert.match(renderProject(film([11, 90], { animations: {} })).warnings.join(' '), /A shape drew nothing: project\.frames\[1\]/);
  // By name, wherever in the list it stands.
  const named = film([11, 90]); named.frames[0].ops = [{ op: 'forms', shapes: [{ ellipse: [4, 4, 2, 2], color: 'c' }, ball, { ellipse: [11, 11, 2, 2], color: 'c', name: 'buckle' }] }]; named.frames[1].ops = [mark(90, 'buckle')];
  assert.deepEqual(renderProject(named).warnings, []);
});

test('a shape that draws nothing is named in a warning', () => {
  assert.match(renderProject(recipe({ shapes: [ball, { ellipse: [90, 90, 3, 3], color: 'c' }] })).warnings.join(' '), /A shape drew nothing: project\.frames\[0\]\.ops\[0\]\.shapes\[1\]/);
  assert.match(renderProject(recipe({ shapes: [ball, { ellipse: [90, 90, 3, 3], color: 'c' }, { ellipse: [80, 90, 3, 3], color: 'c' }] })).warnings.join(' '), /2 shapes drew nothing: [^;]*shapes\[1\][^;]*; [^;]*shapes\[2\]/);
});

test('mistakes are refused at their path', () => {
  refused({ shapes: [] }, '.shapes', new RegExp(`1 to ${FORM_LIMIT}`));
  refused({ shapes: [{ color: 'c' }] }, '.shapes[0]', /one of points/);
  refused({ shapes: [{ ...ball, limb: [[0, 0, 1], [1, 1, 1]] }] }, '.shapes[0]', /not limb and ellipse/);
  refused({ shapes: [{ ...ball, color: 'z' }] }, '.shapes[0].color', /./);
  refused({ shapes: [{ ...ball, on: 'hat' }] }, '.shapes[0].on', /none has a name/);
  refused({ shapes: [{ ...ball, bevel: 2 }] }, '.shapes[0].bevel', /flat/);
  refused({ shapes: [{ ...ball, name: 'b' }, { ...ball, name: 'b' }] }, '.shapes[1].name', /taken/);
  refused({ shapes: [{ ...ball, texture: 'wood' }] }, '.shapes[0].texture', /planks/);
  refused({ shapes: [{ ...ball, texture: { type: 'hair', bend: 0.3 } }] }, '.shapes[0].texture.bend', /planks, bricks, tiles, stone/);
  refused({ shapes: [{ ...ball, texture: { type: 'hair', plane: [[2, 1], [0, 1]] } }] }, '.shapes[0].texture.plane', /planks, bricks, tiles, stone/);
  refused({ shapes: [{ ...ball, texture: { type: 'bricks', plane: [[2, 1], [0, 1]], along: 20 } }] }, '.shapes[0].texture.plane', /leave out along/);
  refused({ shapes: [{ ...ball, texture: { type: 'bricks', plane: [[2, 1], [4, 2]] } }] }, '.shapes[0].texture.plane', /nearly the same/);
  refused({ shapes: [{ ...ball, texture: { type: 'bricks', plane: [[2, 1], [0, 0]] } }] }, '.shapes[0].texture.plane[1]', /direction/);
  refused({ shapes: [{ ...ball, texture: { type: 'stone', seed: 0.5 } }] }, '.shapes[0].texture.seed', /whole/);
  refused({ shapes: [{ ...ball, shade: 1 }] }, '.shapes[0].shade', /./);
  refused({ shapes: [ball], light: [0, 0, 0] }, '.light', /direction/);
  refused({ shapes: [ball], lamps: {} }, '.lamps', /up to 32/);
});

// A figure of a mass, a chest, one leg and a head, for the painted parts of a pose source.
const figure = (parts = {}, extra = {}) => ({ format: 'pixelforge-poses', version: 1, name: 'probe', width: 40, height: 48, palette, ramps,
  parts: { body: { mass: { size: [12, 10], ramp: 0, base: 2, outline: null }, points: { hip: [0, 3], neck: [0, -5] } },
    thigh: { bone: { length: 8, width: [5, 5], ramp: 1, base: 1, outline: null }, points: { end: 'end' } }, shin: { like: 'thigh' },
    head: { shapes: [{ name: 'skull', ellipse: [0, -5, 5, 5], color: 'c' }, { on: 'skull', ellipse: [3, -5, 1, 1], color: 'x' }] }, ...parts },
  poses: [{ name: 'rest', origin: [20, 44], parts: [{ name: 'body', part: 'body', at: [0, -20] }, { name: 'head', part: 'head', attach: { part: 'body', point: 'neck' }, angle: 0 },
    { name: 'thigh', part: 'thigh', attach: { part: 'body', point: 'hip' }, angle: 90 }, { name: 'shin', part: 'shin', attach: { part: 'thigh', point: 'end' }, angle: 0 }] }, ...(extra.poses ?? [])] });
const cellsOf = (recipe, name) => {
  const project = renderProject(recipe), frame = project.frames.find(item => item.name === name);
  return Array.from({ length: project.height }, (_, y) => Array.from({ length: project.width }, (_, x) => { const i = (y * project.width + x) * 4; return frame.data[i + 3] ? byHex.get(`#${[0, 1, 2].map(k => frame.data[i + k].toString(16).padStart(2, '0')).join('')}`) : '.'; }).join(''));
};

test('a posed figure is one painted drawing a frame, lit from the same side at every angle', () => {
  const lean = degrees => ({ name: `lean${degrees}`, origin: [20, 44], parts: figure().poses[0].parts.map(part => part.name === 'head' ? { ...part, angle: degrees } : part) });
  const { recipe } = compilePoses(figure({}, { poses: [lean(60), lean(-60)] }));
  assert.deepEqual(recipe.frames.map(frame => frame.layers.map(layer => layer.name)), [['figure'], ['figure'], ['figure']]);
  assert.ok(Object.keys(recipe.symbols).every(name => name.startsWith('figure-')));
  const rest = cellsOf(recipe, 'rest'), right = cellsOf(recipe, 'lean60');
  // The skull's centre is five up from the neck, at [20, 19]; turned 60 degrees it is up and to the right.
  assert.equal(rest[11][18], 'd');
  assert.ok(right.slice(12, 18).some(row => row.slice(20, 26).includes('d')));
  // Thigh and shin are one limb: no dark line crosses the knee.
  assert.ok(!rest.slice(30, 38).some(row => row.slice(19, 22).includes('p')), rest.slice(28, 40).join('\n'));
});

test('a mirrored pose is the picture flipped, and a relit one is lit from the same side', () => {
  const { recipe } = compilePoses(figure({}, { poses: [{ name: 'flip', mirror: 'rest' }, { name: 'relit', mirror: 'rest', relight: true }] }));
  const rest = cellsOf(recipe, 'rest'), flip = cellsOf(recipe, 'flip'), relit = cellsOf(recipe, 'relit');
  assert.deepEqual(flip, rest.map(row => [...row].reverse().join('')));
  assert.notDeepEqual(relit, flip);
});

test('like copies a part, tone darkens it, and a grid part is stamped over the painting', () => {
  const plain = cellsOf(compilePoses(figure()).recipe, 'rest'), dark = cellsOf(compilePoses(figure({ shin: { like: 'thigh', tone: -1 } })).recipe, 'rest');
  assert.equal(plain[36][20], 'q');
  assert.equal(dark[36][20], 'p');
  const source = figure({ badge: { rows: ['xx', 'xx'] } });
  // Listed first it lies behind the body, which is laid over it again; listed last, on top.
  const behind = structuredClone(source); behind.poses[0].parts.unshift({ name: 'badge', part: 'badge', at: [-1, -21] });
  const under = compilePoses(behind).recipe;
  assert.deepEqual(under.frames[0].layers.map(layer => layer.name), ['figure', 'badge', 'figure-over-0']);
  assert.deepEqual(cellsOf(under, 'rest'), plain);
  source.poses[0].parts.push({ name: 'badge', part: 'badge', at: [-1, -21] });
  const { recipe } = compilePoses(source);
  assert.deepEqual(recipe.frames[0].layers.map(layer => layer.name), ['figure', 'badge']);
  assert.equal(cellsOf(recipe, 'rest')[23][19], 'x');
  // At any angle: a turned grid part keeps the drawing it is a turn of.
  for (const angle of [6, 90, 200]) {
    const turned = structuredClone(source); turned.parts.badge.rows = ['xxxx', 'xxxx']; turned.poses[0].parts.at(-1).angle = angle;
    assert.ok(cellsOf(compilePoses(turned).recipe, 'rest').join('').split('x').length > 5, `${angle}`);
  }
  // Rows typed into a part that has shapes change nothing, so the compile says so; an expanded source holds the shapes' own.
  assert.equal(compilePoses(expandPoses(figure())).warnings, undefined);
  const typed = compilePoses(figure({ head: { ...figure().parts.head, rows: ['xx', 'xx'] } })).warnings;
  assert.equal(typed.length, 1);
  assert.match(typed[0], /poses\.parts\.head\.rows.*not drawn, because head is painted from its shapes/);
});

test('mistakes in painted parts are refused at the part, and a source without shapes is untouched', () => {
  const bad = (parts, where, pattern) => assert.throws(() => compilePoses(figure(parts)), error => error.path === where && pattern.test(error.message), where);
  bad({ head: { shapes: [{ ellipse: [0, 0, 3, 3], color: 'z' }] } }, 'poses.parts.head.shapes[0].color', /palette key/);
  bad({ head: { shapes: [{ ellipse: [0, 0, 3], color: 'c' }] } }, 'poses.parts.head.shapes[0].ellipse', /./);
  bad({ head: { shapes: [{ ellipse: [300, 0, 3, 3], color: 'c' }] } }, 'poses.parts.head.shapes', /120/);
  bad({ head: { anchor: [1, 1], shapes: [{ ellipse: [0, 0, 3, 3], color: 'c' }] } }, 'poses.parts.head.anchor', /\[0, 0\]/);
  bad({ shin: { like: 'calf' } }, 'poses.parts.shin.like', /another part/);
  bad({ shin: { like: 'thigh', tone: 0.5 } }, 'poses.parts.shin.tone', /whole/);
  const source = figure({ head: { rows: ['c'] } });
  source.outline = 'a';
  assert.throws(() => compilePoses(source), error => error.path === 'poses.outline');
});

test('the courier walks and idles without a warning, its feet rolling, and expands to a source that compiles the same', () => {
  const { recipe, warnings } = compilePoses(courier);
  assert.equal(warnings, undefined);
  assert.deepEqual(Object.keys(recipe.animations), ['idle', 'walk']);
  assert.ok(new Set(recipe.frames.map(frame => frame.layers[0].ops[0].symbol)).size >= 10);
  const again = compilePoses(JSON.parse(JSON.stringify(expandPoses(courier)))).recipe;
  assert.deepEqual(again.symbols, recipe.symbols);
});

test('small round shapes stay round, a line of no width is unbroken, and a small mark in shade is not a black blot', () => {
  const palette = { a: '#101020', b: '#404060', c: '#7070a0', d: '#a0a0d0', e: '#e0e0ff' }, draw = shapes => {
    const { data } = renderProject({ version: 1, name: 't', width: 16, height: 16, palette, ramps: [['a', 'b', 'c', 'd', 'e']], frames: [{ name: 'f', ops: [{ op: 'forms', outline: false, shapes }] }] }).frames[0];
    return Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => data[(y * 16 + x) * 4 + 3] ? '#' : '.').join(''));
  };
  assert.deepEqual(draw([{ ellipse: [7.5, 7.5, 2, 2], color: 'c' }]).slice(6, 10).map(row => row.slice(6, 10)), ['.##.', '####', '####', '.##.']);
  // Between two rows, along a gentle slope and round a bend: every step touches the next, and nothing is doubled.
  for (const limb of [[[2, 6.5, 0], [12, 6.5, 0]], [[1, 2, 0], [13, 8, 0]], [[2, 2, 0], [8, 3, 0], [13, 12, 0]]]) {
    const cells = draw([{ limb, color: 'c' }]).flatMap((row, y) => [...row].flatMap((cell, x) => cell === '#' ? [[x, y]] : []));
    assert.ok(cells.length >= 11, JSON.stringify(cells));
    const near = ([x, y]) => cells.filter(([u, v]) => (u !== x || v !== y) && Math.abs(u - x) <= 1 && Math.abs(v - y) <= 1).length;
    assert.equal(cells.filter(cell => near(cell) === 1).length, 2, 'two ends'); assert.ok(cells.every(cell => near(cell) <= 2), 'one line');
  }
  // The shaded side of a ball reaches the darkest tones; the two-pixel mark on it keeps within one step of its colour.
  const { data } = renderProject({ version: 1, name: 't', width: 32, height: 32, palette, ramps: [['a', 'b', 'c', 'd', 'e']], frames: [{ name: 'f', ops: [{ op: 'forms', outline: false, shapes: [{ name: 'ball', ellipse: [15, 15, 13, 13], color: 'd' }, { on: 'ball', ellipse: [23, 21, 0.8, 0.8], color: 'd' }] }] }] }).frames[0];
  assert.deepEqual([...data.slice((21 * 32 + 23) * 4, (21 * 32 + 23) * 4 + 3)], [0x70, 0x70, 0xa0]);
  // What falls between the pixels still takes one: a glint of a tiny triangle, a dot of no size.
  for (const speck of [{ points: [[5.3, 5.4], [5.6, 5.4], [5.5, 5.6]] }, { ellipse: [5.5, 5.5, 0.2, 0.2] }]) assert.equal(draw([{ ...speck, color: 'c' }]).join('').replaceAll('.', '').length, 1);
  // A mark may lie on another mark: it is drawn, and only there.
  const ball = { name: 'ball', ellipse: [7, 7, 7, 7], color: 'd', form: 'flat' }, field = { name: 'field', on: 'ball', points: [[4, 4], [8, 4], [8, 10], [4, 10]], color: 'b', form: 'flat' }, bar = { on: 'field', points: [[0, 7], [15, 7], [15, 8], [0, 8]], color: 'e', form: 'flat' };
  const cross = renderProject({ version: 1, name: 't', width: 16, height: 16, palette, ramps: [['a', 'b', 'c', 'd', 'e']], frames: [{ name: 'f', ops: [{ op: 'forms', outline: false, shapes: [ball, field, bar] }] }] }), row = Array.from({ length: 16 }, (_, x) => cross.frames[0].data[(7 * 16 + x) * 4]);
  assert.equal(cross.warnings.length, 0); assert.notEqual(row[6], row[2]); assert.equal(row[2], row[11]);
});

test('a walk sways what is loose once a step, further out than in, and 0 leaves it to its springs', () => {
  const walk = (sway, more = {}) => { const source = structuredClone(courier); source.motions = { walk: { ...source.motions.walk, ...more } }; delete source.motions.walk.sway; if (sway !== undefined) source.motions.walk.sway = sway; const { poses } = expandPoses(source); return poses.filter(pose => pose.name.startsWith('walk')).map(pose => pose.parts.find(part => part.name === 'tail').angle); };
  const still = walk(), swung = walk(10), by = swung.map((angle, i) => angle - still[i]);
  assert.deepEqual(walk(0), still);
  assert.deepEqual(by.slice(0, 4), by.slice(4), 'both steps alike');
  const far = Math.max(...by.map(Math.abs)), side = Math.sign(by.find(angle => Math.abs(angle) === far));
  assert.ok(far >= 10 && far <= 16 && Math.max(...by.map(angle => -side * angle)) <= 6, `${by}`);
  const curls = pose => pose.parts.filter(part => part.curl).map(part => part.name), swaying = structuredClone(courier); swaying.motions = { walk: { ...swaying.motions.walk, sway: 10 } };
  const bent = () => expandPoses(swaying).poses.filter(pose => pose.name.startsWith('walk')).flatMap(curls);
  assert.deepEqual(bent(), [], 'the next link trails, so neither part bends');
  swaying.rig.tail = ['tail']; for (const pose of swaying.poses) pose.parts = pose.parts.filter(part => part.name !== 'tip');
  assert.ok(bent().length >= 4 && bent().every(name => name === 'tail'), 'a part alone bends');
  const loose = structuredClone(courier); delete loose.rig.tail; loose.motions = { walk: { template: 'walk', sway: 5 } };
  assert.throws(() => compilePoses(loose), error => error.path === 'poses.motions.walk.sway' && /rig\.tail/.test(error.message));
});

test('a walk steps equally with either foot, and a painted one takes steps a leg long by itself', () => {
  const spread = (source, frame) => { const parts = compilePoses(source).metadata.poses[frame].parts, [near, far] = source.rig.legs.map(leg => parts[leg.at(-1)].joints.end[0]); return near - far; };
  const walker = (motion, apart = 0) => {
    const source = structuredClone(courier); source.motions = { walk: { template: 'walk', ...motion } };
    for (const part of source.poses[0].parts) if (part.name === 'farThigh') part.at = [(part.at?.[0] ?? 0) - apart, part.at?.[1] ?? 0];
    return source;
  };
  for (const apart of [0, 3]) for (const motion of [{}, { speed: 24, stride: 12 }, { speed: -40 }]) {
    const source = walker(motion, apart), one = spread(source, 'walk-contact-a'), two = spread(source, 'walk-contact-b');
    assert.ok(Math.sign(one) === -Math.sign(two) && Math.abs(one + two) <= 1, `${JSON.stringify(motion)} ${apart}: ${one} and ${two}`);
  }
  // The body dips as deep on one step as on the other.
  for (const apart of [0, 3]) { const { poses, animations } = expandPoses(walker({}, apart)), heights = animations.walk.frames.map(name => poses.find(pose => pose.name === name).origin[1]); assert.deepEqual(heights.slice(0, 4), heights.slice(4), `${heights}`); }
  // Its rise is spread over the poses up to the highest: no pose pops up by more than its share.
  for (const speed of [36, 60, 70]) {
    const { poses, animations } = expandPoses(walker({ speed, stride: speed * .9 })), heights = animations.walk.frames.map(name => poses.find(pose => pose.name === name).origin[1]).slice(0, 4);
    const low = heights.indexOf(Math.max(...heights)), high = heights.lastIndexOf(Math.min(...heights)), most = Math.ceil((heights[low] - heights[high]) / (high - low));
    for (let i = low + 1; i <= high; i++) assert.ok(heights[i - 1] - heights[i] <= most, `${speed}: ${heights}`);
  }
  // Its poses written out draw the same frames, all of them or with one changed by hand.
  const source = walker({}), made = motionPoses(source), whole = { ...source, poses: [...source.poses, ...made] };
  assert.equal(made.length, 8);
  assert.deepEqual(compilePoses(whole).recipe, compilePoses(source).recipe);
  const { metadata } = compilePoses(walker({})), rest = metadata.poses.stand.parts, [thigh, shin] = courier.rig.legs[0].map(name => rest[name]);
  const leg = shin.joints.end[1] - thigh.joints.start[1];
  assert.ok(Math.abs(spread(walker({}), 'walk-contact-a') - leg) <= 2, 'one leg long');
  assert.ok(metadata.animations.walk.speed > 24 && !compilePoses(walker({})).warnings?.length);
  // A front view, its legs side by side, keeps each foot on its own line.
  assert.notEqual(Math.abs(spread(walker({ swapDepth: true }, 3), 'walk-contact-a')), Math.abs(spread(walker({ swapDepth: true }, 3), 'walk-contact-b')));
});

test('curl bends a painted part from its joint out, mirrors with the pose, and is refused where nothing bends', () => {
  const source = (curl, more = {}) => ({ format: 'pixelforge-poses', version: 1, name: 'curl', width: 64, height: 64, palette, ramps, parts: {
    strap: { shapes: [{ limb: [[0, 0, 2], [0, 10, 2], [0, 20, 2]], color: 'c' }] } }, poses: [{ name: 'p', origin: [32, 32], parts: [{ name: 'strap', part: 'strap', ...(curl !== undefined && { curl }) }] }], ...more });
  const drawn = (value, frame = 0) => { const { data } = renderProject(compilePoses(value).recipe).frames[frame]; return Array.from({ length: 64 }, (_, y) => { const xs = []; for (let x = 0; x < 64; x++) if (data[(y * 64 + x) * 4 + 3]) xs.push(x); return xs.length ? (xs[0] + xs.at(-1)) / 2 - 32 : null; }); };
  assert.deepEqual(drawn(source(0)), drawn(source()));
  const right = drawn(source(-40)), left = drawn(source(40)), spine = row => right[32 + row];
  assert.ok(Math.abs(spine(1)) <= 1.5 && spine(6) > 0 && spine(13) > spine(6) + 2, `${right}`);
  assert.ok(left[45] < -2);
  const both = source(-40); both.poses.push({ name: 'm', mirror: 'p' }, { name: 'relit', mirror: 'p', relight: true });
  for (const frame of [1, 2]) assert.ok(drawn(both, frame)[45] < -2, `frame ${frame}`);
  for (const bad of [1.5, 181]) assert.throws(() => compilePoses(source(bad)), error => error.path === 'poses.poses[0].parts[0].curl');
  const grid = source(10); grid.parts.strap = { rows: ['c', 'c'] };
  assert.throws(() => compilePoses(grid), error => error.path === 'poses.poses[0].parts[0].curl');
});

test('a lamp on a part lights what is near it, turns with it, and is refused on a figure without shapes', () => {
  const source = (angle, lamps, flipX = false) => ({ format: 'pixelforge-poses', version: 1, name: 'lamp', width: 48, height: 48, palette, ramps, parts: {
    body: { shapes: [{ ellipse: [0, 0, 18, 18], color: 'c' }] }, gem: { shapes: [{ ellipse: [10, 0, 1, 1], color: 'r', glow: true }], ...(lamps && { lamps }) } },
  poses: [{ name: 'p', origin: [24, 24], parts: [{ name: 'body', part: 'body' }, { name: 'gem', part: 'gem', angle, ...(flipX && { flipX }) }] }] });
  const cells = (...args) => renderProject(compilePoses(source(...args)).recipe).frames[0].data;
  // The mean place of the pixels the lamp changed.
  const lit = (angle, flipX) => {
    const off = cells(angle, undefined, flipX), on = cells(angle, [{ x: 10, y: 0, radius: 8, steps: 2 }], flipX); let x = 0, y = 0, n = 0, darker = 0;
    for (let i = 0; i < off.length; i += 4) if (off[i] !== on[i]) { x += i / 4 % 48; y += Math.floor(i / 4 / 48); n++; if (on[i] < off[i]) darker++; }
    // (The few darker ones are the line that keeps the gem apart from what it lights.)
    assert.ok(n > 40 && darker < n / 10, `${n} changed, ${darker} darker`); return [Math.round(x / n - 24), Math.round(y / n - 24)];
  };
  const near = (spot, x, y) => assert.ok(Math.abs(spot[0] - x) <= 3 && Math.abs(spot[1] - y) <= 3, `${spot}`);
  near(lit(0), 10, 0); near(lit(90), 0, 10); near(lit(0, true), -10, 0);
  assert.throws(() => cells(0, [{ x: 0, y: 0 }]), error => error.path === 'poses.parts.gem.lamps[0].radius');
  const plain = source(0, [{ x: 0, y: 0, radius: 4 }]); plain.parts.body = { rows: ['c'] }; plain.parts.gem = { rows: ['r'], lamps: plain.parts.gem.lamps };
  assert.throws(() => compilePoses(plain), error => error.path === 'poses.parts.gem.lamps');
});

test('an idle dips onto planted feet, follows with the arms and blinks once', () => {
  const idle = motion => compilePoses({ ...structuredClone(fisher), motions: { idle: { template: 'idle', frames: 8, ...motion } } });
  const still = idle({}), lively = idle({ dip: 2, sway: 8 });
  assert.equal(lively.warnings, undefined);
  const shot = result => renderProject(result.recipe).frames.filter(frame => frame.name.startsWith('idle')).map(({ data }) => Buffer.from(data));
  const boots = frames => frames.map(data => data.subarray(43 * 48 * 4).toString('hex'));
  assert.equal(new Set(boots(shot(lively))).size, 1, 'the soles stay where they are');
  assert.ok(shot(lively).some((data, i) => !data.equals(shot(still)[i])));
  const plain = shot(idle({ dip: 1 })), blinking = shot(idle({ dip: 1, blink: { head: 'shut' } }));
  assert.deepEqual(plain.flatMap((data, i) => data.equals(blinking[i]) ? [] : [i]), [6]);
  for (const [motion, message] of [[{ blink: { head: 'nothing' } }, /blink\.head: expected the part/], [{ blink: { nobody: 'shut' } }, /blink/], [{ dip: 9 }, /dip/], [{ sway: -1 }, /sway/]]) assert.throws(() => idle(motion), message);
});

test('a painted chest breathes about two pixels with the head a beat late, whatever part of that is dip', () => {
  const headTops = motion => {
    const { recipe } = compilePoses({ ...structuredClone(fisher), motions: { idle: { template: 'idle', frames: 8, ...motion } } });
    const project = renderProject(recipe);
    const tops = project.animations.idle.frames.map(index => { const { data } = project.frames[index]; for (let i = 3; i < data.length; i += 4) if (data[i]) return Math.floor(i / 4 / recipe.width); });
    return tops.map(top => top - Math.min(...tops));
  };
  const breath = [0, 0, 0, 1, 2, 2, 2, 1];
  for (const dip of [0, 1, 2]) assert.deepEqual(headTops({ dip }), breath, `dip ${dip}`);
  assert.ok(Math.max(...headTops({ dip: 1, breath: 0 })) < 2, 'breath: 0 leaves only the dip');
});

test('a bone that swells widens from its joint outward, and only a painted bone can', () => {
  const widths = (swell, part = { bone: { length: 12, width: [8, 8], ramp: 0, base: 1 }, shapes: [{ points: [[0, -4], [12, -4], [12, 4], [0, 4]], color: 'b' }] }) => {
    const { recipe } = compilePoses({ format: 'pixelforge-poses', version: 1, name: 'chest', width: 32, height: 32, palette: { a: '#223344', b: '#446688', c: '#88aacc' }, ramps: [['a', 'b', 'c']], ...(part.shapes && { outline: false }),
      parts: { chest: part }, poses: [{ name: 'stand', origin: [16, 24], parts: [{ name: 'chest', part: 'chest', angle: -90, ...(swell !== undefined && { swell }) }] }], animations: { still: { frames: ['stand'] } } });
    const { data } = renderProject(recipe).frames[0], rows = Array(32).fill(0);
    for (let i = 3; i < data.length; i += 4) if (data[i]) rows[Math.floor(i / 128)]++;
    return rows.filter(Boolean);
  };
  const plain = widths(), full = widths(6), empty = widths(-4);
  assert.equal(full.length, plain.length, 'its length stays');
  assert.equal(full.at(-1), plain.at(-1), 'so does the end at its joint');
  assert.ok(full[1] >= plain[1] + 5 && empty[1] <= plain[1] - 3, `${full} | ${plain} | ${empty}`);
  assert.throws(() => widths(20), /swell/);
  assert.throws(() => widths(2, { mass: { size: [8, 8], ramp: 0, base: 1 } }), /swell: a bone painted from shapes/);
});

test('a staff that stands on the ground stays there while an idle breathes, and a gesture may only lift it', () => {
  const still = { ...structuredClone(fisher), animations: { still: { frames: [fisher.poses[0].name] } } }; delete still.motions; delete still.rig;
  const [, hand] = compilePoses(still).metadata.poses[fisher.poses[0].name].parts.nearFore.joints.end;
  const staff = (bottom, act) => {
    const source = structuredClone(fisher), long = bottom - hand + 11;
    source.palette['!'] = '#ff00ff'; source.parts.staff = { rows: Array(long).fill('!'), anchor: [0, 10] };
    source.poses[0].parts.push({ name: 'staff', part: 'staff', attach: { part: 'nearFore', point: 'end' }, at: [14, 0], angle: 0 });
    const { recipe } = compilePoses({ ...source, animations: undefined, motions: { idle: { template: 'idle', frames: 8, dip: 1, sway: 8, ...(act && { act }) } } }), project = renderProject(recipe);
    return project.animations.idle.frames.map(index => {
      const { data } = project.frames[index], at = [];
      for (let i = 0; i < data.length; i += 4) if (data[i] === 255 && data[i + 1] === 0 && data[i + 2] === 255) at.push(i / 4);
      return at.join();
    });
  };
  const ground = 44, stands = staff(ground), carried = staff(ground - 9);
  assert.ok(stands[0].split(',').length > 20);
  assert.equal(new Set(stands).size, 1, 'the staff stays in its place');
  assert.ok(new Set(carried).size > 1, 'one that ends above the ground moves with the hand');
  const lowest = frame => Math.floor(Math.max(...frame.split(',').map(Number)) / 48), gesture = staff(ground, [{ dip: 2 }, { turn: { nearUpper: -40 } }]).slice(8);
  assert.equal(lowest(gesture[0]), lowest(stands[0]), 'a crouch leaves it on the ground');
  assert.ok(lowest(gesture[1]) < lowest(stands[0]), 'a raised arm lifts it');
});

test('a walk plants a staff that stands on the ground, back with the ground while it is down and lifted forward again', () => {
  const still = { ...structuredClone(fisher), animations: { still: { frames: [fisher.poses[0].name] } } }; delete still.motions; delete still.rig;
  const [, hand] = compilePoses(still).metadata.poses[fisher.poses[0].name].parts.nearFore.joints.end;
  const walk = (bottom, rig = {}) => {
    const source = structuredClone(fisher);
    source.palette['!'] = '#ff00ff'; source.parts.staff = { rows: Array(bottom - hand + 11).fill('!'), anchor: [0, 10] };
    source.poses[0].parts.push({ name: 'staff', part: 'staff', attach: { part: 'nearFore', point: 'end' }, at: [14, 0] });
    Object.assign(source.rig, rig);
    const { recipe, metadata, warnings } = compilePoses({ ...source, animations: undefined, motions: { walk: { template: 'walk' } } }), project = renderProject(recipe);
    assert.ok(!(warnings ?? []).some(w => /out of reach/.test(w.message ?? w)), 'the arm is never aimed further than it reaches');
    const tips = project.animations.walk.frames.map(index => {
      const { data } = project.frames[index]; let y = -1, xs = [];
      for (let i = 0; i < data.length; i += 4) if (data[i] === 255 && data[i + 1] === 0 && data[i + 2] === 255) { const row = Math.floor(i / 4 / 48); if (row > y) { y = row; xs = []; } if (row === y) xs.push(i / 4 % 48); }
      return [xs.reduce((sum, x) => sum + x, 0) / xs.length, y];
    });
    return { tips, step: metadata.animations.walk.speed * recipe.frames[0].duration / 1000 };
  };
  const { tips, step } = walk(44), floor = Math.max(...tips.map(tip => tip[1])), down = tips.map(tip => tip[1] === floor), first = down.findIndex((on, i) => on && !down.at(i - 1));
  const planted = down.filter(Boolean).length;
  assert.ok(planted >= 4 && planted < 8, `down in ${planted} of 8`);
  for (let k = 1; k < planted; k++) {
    const from = tips[(first + k - 1) % 8], to = tips[(first + k) % 8];
    assert.equal(to[1], floor, 'it stays down in one piece');
    assert.ok(Math.abs(from[0] - to[0] - step) <= 1.6, `back with the ground: ${from[0] - to[0]} of ${step}`);
  }
  // One that ends above the ground is carried, and so is one in an arm that swings.
  const spread = ({ tips }) => Math.max(...tips.map(tip => tip[0])) - Math.min(...tips.map(tip => tip[0]));
  assert.ok(spread({ tips }) > spread(walk(35)) + 2);
});

test('an idle acts once after its breathing, each pose its own time, on the same planted feet', () => {
  const compiled = (motion, source = fisher) => compilePoses({ ...structuredClone(source), animations: undefined, motions: { idle: { template: 'idle', frames: 8, duration: 100, dip: 1, sway: 5, ...motion } } });
  const act = [{ dip: 1, turn: { nearUpper: 12 } }, { turn: { nearUpper: -20 }, move: { head: [1, 0] }, swap: { head: 'shut' }, duration: 400 }, { dip: -1, turn: { chest: -4 }, duration: 90 }];
  const plain = compiled({}), acting = compiled({ act }), frames = result => renderProject(result.recipe).animations.idle.frames;
  assert.equal(acting.warnings, undefined);
  assert.equal(frames(acting).length, 11);
  const shown = result => { const project = renderProject(result.recipe); return project.animations.idle.frames.map(index => project.frames[index]); };
  assert.deepEqual(shown(acting).slice(8).map(frame => frame.duration), [100, 400, 90]);
  const soles = shown(acting).map(({ data }) => Buffer.from(data).subarray(43 * 48 * 4).toString('hex'));
  assert.equal(new Set(soles).size, 1, 'the soles stay where they are');
  // The rod is a tail on springs and eases into the act; without it the breathing is untouched.
  const still = structuredClone(fisher); delete still.rig.tail;
  const before = shown(compiled({}, still)), after = shown(compiled({ act }, still));
  before.forEach((frame, i) => assert.deepEqual(after[i].data, frame.data, `breathing ${i}`));
  assert.ok(shown(plain).length === 8);
  assert.throws(() => compiled({ act: [] }), /1 to 16 poses/);
  for (const [beat, message] of [[{ turn: { nobody: 4 } }, /act\[0\]\.turn\.nobody: unknown/], [{ turn: { nearThigh: 4 } }, /planted foot; dip/], [{ turn: { rod: 4 } }, /rig\.tail/], [{ move: { farFore: [1, 0] } }, /turn it instead/],
    [{ move: { head: [1] } }, /\[x, y\]/], [{ swap: { head: 'none' } }, /one of poses\.parts/], [{ dip: 9 }, /dip/], [{ hold: 3 }, /unknown field/], [{ duration: 0 }, /duration/]]) assert.throws(() => compiled({ act: [beat] }), message);
});

test('a far part darkened to the last colour of its ramp keeps two of them, and a dark sole stays dark', () => {
  const boot = (color, tone, sole) => {
    const source = { format: 'pixelforge-poses', version: 1, name: 'boot', width: 24, height: 24, palette: { a: '#15111d', b: '#342e38', c: '#554d59', d: '#7d737c', e: '#aaa0a0' }, ramps: [['a', 'b', 'c', 'd', 'e']],
      parts: { boot: { shapes: [{ points: [[-6, -6], [5, -6], [9, 5], [-6, 5]], color }, ...(sole ? [{ points: [[-6, 5], [9, 5], [9, 7], [-6, 7]], color: sole }] : [])] }, far: { like: 'boot', ...(tone && { tone }) } },
      poses: [{ name: 'stand', origin: [11, 11], parts: [{ name: 'far', part: 'far' }] }], animations: { still: { frames: ['stand'] } } };
    const { data } = renderProject(compilePoses(source).recipe).frames[0], counts = {};
    for (let i = 0; i < data.length; i += 4) if (data[i + 3]) { const hex = `#${[0, 1, 2].map(k => data[i + k].toString(16).padStart(2, '0')).join('')}`; counts[hex] = (counts[hex] ?? 0) + 1; }
    return counts;
  };
  // Both steps down land on the darkest colour, which the outline has too: more than half of what shows is the next one.
  for (const [color, tone] of [['b', -1], ['c', -2]]) {
    const far = boot(color, tone);
    assert.deepEqual(Object.keys(far).sort(), ['#15111d', '#342e38'], `${color} ${tone}`);
    assert.ok(far['#342e38'] > 70, JSON.stringify(far));
  }
  // The upper only goes to the second colour, so nothing holds the sole up: it goes to the first.
  assert.ok(boot('c', -1, 'b')['#15111d'] > boot('c', -1, 'c')['#15111d'], 'a dark sole stays a dark sole');
  assert.ok(boot('b')['#342e38'] > 0);
});

test('a lamp lights what is turned toward it more, a little beyond its radius, and never dims anything', () => {
  // A ball beside a lamp: the side toward it gains more than the side away from it, whichever side that is.
  const ball = lamps => { const { data } = renderProject({ version: 1, name: 'ball', width: 48, height: 32, palette: { a: '#101018', b: '#303048', c: '#505078', d: '#7070a8', e: '#9090d8', f: '#b0b0ff' }, ramps: [['a', 'b', 'c', 'd', 'e', 'f']],
    frames: [{ name: 'f', ops: [{ op: 'forms', shapes: [{ ellipse: [24, 16, 9, 9], color: 'c', shine: 0 }], ...(lamps && { lamps }) }] }] }).frames[0]; return data; };
  const plain = ball(), gain = (lamp, from, to) => { const lit = ball([lamp]); let sum = 0; for (let y = 8; y < 25; y++) for (let x = from; x < to; x++) { const at = (y * 48 + x) * 4 + 2, more = lit[at] - plain[at]; assert.ok(more >= 0, `${x},${y} is dimmer`); sum += more; } return sum; };
  for (const [x, near, far] of [[38, [24, 33], [15, 24]], [10, [15, 24], [24, 33]]]) {
    const lamp = { x, y: 16, radius: 26, steps: 2 };
    assert.ok(gain(lamp, ...near) > 1.5 * gain(lamp, ...far), `lamp at ${x}`);
  }
  assert.ok(gain({ x: 42, y: 16, radius: 8, steps: 2 }, 24, 33) > 0, 'nine pixels off, it still reaches the edge turned to it');
  assert.equal(gain({ x: 47, y: 16, radius: 8, steps: 2 }, 15, 33), 0, 'and no farther than half as far again');
  assert.equal(gain({ x: 38, y: 16, radius: 26, steps: 0 }, 15, 33), 0);
});

test('an arm that carries something gives a little under each step of a walk, and a bare still arm stays as posed', async () => {
  const fisher = JSON.parse(await readFile(new URL('../examples/fisher.poses.json', import.meta.url), 'utf8')); delete fisher.animations; fisher.motions = { walk: { template: 'walk' } };
  // The hand against the chest it hangs from, over the walk.
  const hands = source => { const { metadata } = compilePoses(source), poses = Object.entries(metadata.poses).filter(([name]) => name.startsWith('walk-')).map(([, pose]) => pose.parts); return poses.map(parts => parts.nearHand.anchor[1] - parts.chest.anchor[1]); };
  const drop = hands(fisher), half = drop.length / 2;
  assert.ok(Math.max(...drop) - Math.min(...drop) >= 1 && Math.max(...drop) - Math.min(...drop) <= 3, drop.join(' '));
  assert.deepEqual(drop.slice(0, half), drop.slice(half), 'the same under both steps');
  const bare = structuredClone(fisher), rest = bare.poses.find(pose => pose.name === bare.rig.rest);
  rest.parts = rest.parts.filter(part => (part.name ?? part.part) !== 'rod'); bare.rig.tail = (bare.rig.tail ?? []).filter(name => name !== 'rod'); if (!bare.rig.tail.length) delete bare.rig.tail;
  bare.poses = [rest]; assert.equal(new Set(hands(bare)).size, 1, 'a bare hand');
});

test('planks are boards: their seams run on, and a board and the next differ in tone', () => {
  const recipe = texture => ({ version: 1, name: 'wall', width: 80, height: 40, palette: { a: '#2a1418', b: '#4a2420', c: '#7a4028', d: '#a86038', e: '#d08a50', f: '#f0b878' }, ramps: [['a', 'b', 'c', 'd', 'e', 'f']], frames: [{ name: 'f', ops: [{ op: 'forms', shapes: [{ points: [[-4, -4], [84, -4], [84, 44], [-4, 44]], form: 'flat', color: 'd', texture }] }] }] });
  const row = (project, y) => [...Array(80)].map((_, x) => project.frames[0].data.slice((y * 80 + x) * 4, (y * 80 + x) * 4 + 3).join());
  const longest = cells => { let most = 0, run = 0; for (let x = 0; x < cells.length; x++) { run = x && cells[x] === cells[x - 1] ? run + 1 : 1; most = Math.max(most, run); } return most; };
  const wall = renderProject(recipe({ type: 'planks', size: 5 }));
  const seams = [5, 10, 15, 20, 25, 30, 35].map(y => longest(row(wall, y)));
  assert.ok(seams.filter(run => run >= 30).length >= 4, `long seams: ${seams}`);
  const tones = [2, 7, 12, 17, 22, 27, 32, 37].map(y => { const seen = new Map(); for (const cell of row(wall, y)) seen.set(cell, (seen.get(cell) ?? 0) + 1); return [...seen].sort((a, b) => b[1] - a[1])[0][0]; });
  assert.ok(new Set(tones).size >= 2, 'boards of one tone read as one slab');
});

test('legs drawn with their knees back walk on them so, and legs bent to both sides or hardly at all as a person does', () => {
  const walker = (near, far = near, speed) => compilePoses({
    format: 'pixelforge-poses', version: 1, name: 'walker', width: 80, height: 72, palette: { a: '#1c1626', b: '#4a3040', c: '#8a5a4a' }, ramps: [['a', 'b', 'c']],
    parts: {
      body: { mass: { size: [20, 12], ramp: 0, base: 1, outline: null }, shapes: [{ ellipse: [0, 0, 10, 6], color: 'b' }], points: { near: [1, 3], far: [-1, 3] } },
      thigh: { bone: { length: 13, width: [6, 4], ramp: 0, base: 1, outline: null }, points: { end: 'end' } },
      shin: { bone: { length: 15, width: [4, 3], ramp: 0, base: 1, outline: null }, points: { end: 'end' } },
    },
    poses: [{ name: 'stand', duration: 200, origin: [40, 66], parts: [['far', far], ['near', near]].flatMap(([side, [thigh, shin]]) => [
      ...(side === 'near' ? [{ name: 'body', part: 'body', at: [0, -28] }] : []),
      { name: `${side}Thigh`, part: 'thigh', attach: { part: 'body', point: side }, angle: thigh }, { name: `${side}Shin`, part: 'shin', attach: { part: `${side}Thigh`, point: 'end' }, angle: shin }]) }],
    rig: { body: 'body', ground: 64, rest: 'stand', legs: [['nearThigh', 'nearShin'], ['farThigh', 'farShin']] }, motions: { walk: { template: 'walk', ...(speed && { speed }) } },
  });
  // How far the near knee stands from the line between its hip and its ankle over the walk: + right of it, - left.
  const knees = ({ metadata }) => Object.entries(metadata.poses).filter(([name]) => name.startsWith('walk')).map(([, { parts }]) => {
    const [hx, hy] = parts.nearThigh.joints.start, [kx, ky] = parts.nearShin.joints.start, [ax, ay] = parts.nearShin.joints.end;
    return ((kx - hx) * (ay - hy) - (ky - hy) * (ax - hx)) / Math.hypot(ax - hx, ay - hy);
  });
  const back = knees(walker([130, -70])), person = knees(walker([90, 0])), front = knees(walker([130, -70], [50, 70])), left = knees(walker([50, 70], [50, 70], -24));
  assert.ok(back.length >= 6 && back.every(off => off < .5) && Math.min(...back) < -3, `${back}`);
  for (const forward of [person, front]) assert.ok(forward.every(off => off > -.5) && Math.max(...forward) > 2, `${forward}`);
  assert.ok(left.every(off => off > -.5) && Math.max(...left) > 3, `drawn facing left, back is to the right: ${left}`);
});

test('courses go round a turned shape: lowest in the middle seen from above, and tiles overlap row on row', () => {
  const tower = texture => rows({ outline: false, shapes: [{ points: [[10, 4], [30, 4], [30, 60], [10, 60]], color: 'c', form: 'column', texture: { type: 'bricks', size: 6, depth: 1, ...texture } }] }, 64);
  // The rows between bricks, found at one column by the cells darker than what is above and below.
  const joints = (drawn, x) => drawn.map((row, y) => y > 5 && y < 58 && row[x] < drawn[y - 1][x] && row[x] < drawn[y + 2][x] ? y : -1).filter(y => y >= 0);
  const drop = drawn => { const [side] = joints(drawn, 10), middle = joints(drawn, 20).find(y => y >= side); return middle - side; };
  assert.equal(drop(tower({})), 0);
  assert.ok(drop(tower({ bend: 0.4 })) >= 2, `${drop(tower({ bend: 0.4 }))}`);
  assert.notDeepEqual(tower({ bend: 0.4 }), tower({ bend: -0.4 }));
  // A cone's tiles are as large at its tip as at its eaves, whole, and travel with it.
  const cone = (x = 0) => rows({ outline: false, x, shapes: [{ points: [[30, 2], [54, 50], [30, 56], [6, 50]], color: 'c', form: 'column', texture: { type: 'tiles', size: 6, depth: 0.8, bend: 0.3 } }] }, 64);
  assert.deepEqual(cone(3).map(row => row.slice(3)), cone().map(row => row.slice(0, -3)));
  // No specks: a cell unlike all eight of its neighbours.
  const drawn = cone(); let cells = 0, specks = 0;
  for (let y = 1; y < 63; y++) for (let x = 1; x < 63; x++) if (drawn[y][x] !== '.') { cells++; if (![[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => drawn[y + dy][x + dx] === drawn[y][x])) specks++; }
  assert.ok(specks < cells * 0.02, `${specks} of ${cells}`);
  // On a large canvas the rows are found without a search through every one above.
  const start = renderProject({ version: 1, name: 'big', width: 1024, height: 1024, palette, ramps, frames: [{ name: 'f', ops: [{ op: 'forms', shapes: [{ points: [[0, 0], [1023, 0], [1023, 1023], [0, 1023]], color: 'c', form: 'column', texture: { type: 'tiles', size: 4, bend: 0.5 } }] }] }] });
  assert.equal(start.frames.length, 1);
});

test('courses lie on a slanting face: two across for one down, with upright joints', () => {
  for (const type of ['bricks', 'planks', 'tiles']) {
    const wall = (plane, slope) => rows({ outline: false, shapes: [{ points: [[2, 12 - 5 * slope], [42, 12 + 15 * slope], [42, 52 + 5 * slope], [2, 52 - 15 * slope]].map(([x, y]) => [x, y]), color: 'c', form: 'flat', texture: { type, size: 5, depth: 1, plane } }] }, 72);
    // Sheared back by the slope, a course is level: more rows' worth of it is alike than when it is read straight across.
    const same = (drawn, slope) => { let n = 0; for (let y = 24; y < 40; y++) for (let x = 8; x < 36; x += 2) if (drawn[y][x] === drawn[y + slope][x + 2]) n++; return n; };
    const left = wall([[2, 1], [0, 1]], 1), right = wall([[2, -1], [0, 1]], -1);
    assert.ok(same(left, 1) > same(left, -1), `${type} left`);
    assert.ok(same(right, -1) > same(right, 1), `${type} right`);
    // Which way a direction points does not matter.
    if (type !== 'tiles') assert.deepEqual(wall([[2, 1], [0, -1]], 1), left);
  }
});

test('a set of stills may run off the canvas as one picture may; a frame that plays is warned of', () => {
  const frames = ['a', 'b'].map(name => ({ name, ops: [{ op: 'forms', shapes: [{ ellipse: [20, 44, 14, 14], color: 'c' }] }] }));
  const warned = animations => renderProject({ version: 1, name: 'bust', width: 48, height: 48, palette, ramps, frames, animations }).warnings.join(' ');
  assert.doesNotMatch(warned({}), /clipped/);
  assert.match(warned({ idle: { frames: ['a', 'b'] } }), /clipped/);
});

test('few pieces of a slanting face are a tone of their own, whichever way it leans', () => {
  for (const type of ['bricks', 'tiles', 'stone']) for (const facing of [[0.6, -0.05], [0.35, -0.3], [0.05, -0.05], [-0.4, -0.3], [0.2, -0.4]]) {
    const drawn = rows({ outline: false, shapes: [{ points: [[2, 30], [60, 1], [68, 30], [10, 59]], color: 'c', form: 'flat', facing, texture: { type, size: 6, depth: 0.5, plane: [[2, -1], [0, 1]] } }] }, 72).flatMap(row => [...row]).filter(key => key !== '.');
    const count = {}; for (const key of drawn) count[key] = (count[key] ?? 0) + 1;
    const [main, seams, odd = 0] = Object.values(count).sort((a, b) => b - a);
    assert.ok(main > drawn.length * 0.5 && odd < drawn.length * 0.25, `${type} ${facing}: ${main}, ${seams}, ${odd} of ${drawn.length}`);
  }
});

test('a scene that fills its canvas and a frame kept to copy from may run off it without a warning; clipping lists them', () => {
  const ball = { op: 'forms', shapes: [{ ellipse: [20, 44, 14, 14], color: 'c' }] }, sky = { op: 'rect', x: 0, y: 0, w: 48, h: 48, color: 'a' };
  const made = (frames, played) => renderProject({ version: 1, name: 'scene', width: 48, height: 48, palette, ramps, animations: { idle: { frames: played } }, frames: frames.map((ops, i) => ({ name: `f${i}`, ops })) });
  const scene = made([[sky, ball], [sky, ball]], ['f0', 'f1']), layer = made([[ball], [{ op: 'copy', from: 'f0' }], [{ op: 'copy', from: 'f0' }]], ['f1', 'f2']), sprite = made([[ball], [ball]], ['f0', 'f1']);
  for (const project of [scene, layer]) { assert.doesNotMatch(project.warnings.join(' '), /clipped/); assert.ok(project.clipping.length); }
  assert.match(sprite.warnings.join(' '), /clipped: project\.frames\[0\]/);
});

test('the thin shadow under an edge at an angle is one band, with no speck and no gap', () => {
  // A boot under its cuff, turned a few degrees at a time. A cell is in shadow where the cuff changes the boot under it.
  const boot = [[-2.4, -1.6], [1.8, -1.6], [2.4, -0.2], [5, 0.8], [5, 3], [-2.4, 3]], cuff = [[-2.6, -1.6], [2, -1.6]], faults = [];
  for (const [cos, sin] of [[0.96, 0.28], [0.8, 0.6], [12 / 13, 5 / 13], [15 / 17, 8 / 17]]) {
    const turn = ([x, y]) => [12 + (x * cos - y * sin) * 1.6, 12 + (x * sin + y * cos) * 1.6];
    const under = { points: boot.map(turn), color: 'c' }, over = { limb: cuff.map(p => [...turn(p), 1]), color: 'd', lift: 1 };
    const plain = rows({ shapes: [under], outline: false }), both = rows({ shapes: [under, over], outline: false }), front = rows({ shapes: [over], outline: false });
    const dark = (x, y) => front[y]?.[x] === '.' && both[y][x] !== '.' && both[y][x] < plain[y][x];
    const around = (x, y) => { let n = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if ((a || b) && dark(x + a, y + b)) n++; return n; };
    for (let y = 1; y < 23; y++) for (let x = 1; x < 23; x++) if (front[y][x] === '.' && both[y][x] !== '.') {
      if (dark(x, y) && !around(x, y)) faults.push(`${cos}: speck at ${x},${y}`);
      if (!dark(x, y) && front[y - 1][x] !== '.' && plain[y][x] > 'b' && around(x, y) > 1) faults.push(`${cos}: gap at ${x},${y}`);
    }
  }
  assert.deepEqual(faults, []);
});

test('a typed mark keeps its pixels as the shape under it moves and leans, is clipped to it and takes its light', () => {
  const crest = ['.d.', 'ded', '.d.'], shield = (x, y) => ({ name: 'shield', ellipse: [x, y, 8, 8], color: 'c', form: 'flat' });
  const typed = (x, y, more = {}) => rows({ shapes: [shield(11, 11), { on: 'shield', at: [x, y], rows: crest, glow: true, ...more }] });
  const found = grid => { const cells = grid.flatMap((row, y) => [...row].flatMap((key, x) => key === 'd' || key === 'e' ? [[x, y, key]] : [])), x0 = Math.min(...cells.map(c => c[0])), y0 = Math.min(...cells.map(c => c[1])); return cells.map(([x, y, key]) => `${x - x0},${y - y0}${key}`).join(' '); };
  const still = found(typed(11, 11));
  assert.equal(still.split(' ').length, 5);
  for (const [x, y, turn] of [[11.3, 10.8, 0], [10.6, 11.4, 9], [12, 11, -10]]) assert.equal(found(typed(x, y, { turn })), still);
  // An uneven mark turns past that, and mirrors.
  const flag = turn => found(rows({ shapes: [shield(11, 11), { on: 'shield', at: [11, 11], rows: ['ded', 'd..'], glow: true, turn }] }));
  assert.notEqual(flag(90), flag(0));
  const pair = rows({ shapes: [shield(11, 11), { on: 'shield', at: [8, 11], rows: ['de'], glow: true, mirror: 11 }] });
  assert.equal([...pair[11]].filter(key => key === 'e').length, 2);
  // Off the shape's edge it is cut; in its shade it goes a step down.
  assert.ok([...typed(19, 11).join('')].filter(key => key === 'd' || key === 'e').length < 5);
  for (const [shape, where, says] of [[{ on: 'shield', at: [1, 1], rows: [] }, 'rows', /1 to 64 rows/], [{ on: 'shield', at: [1, 1], rows: ['d', 'dd'] }, 'rows', /one width/], [{ on: 'shield', at: [1, 1], rows: ['..'] }, 'rows', /palette key/],
    [{ on: 'shield', rows: ['d'] }, 'at', /middle/], [{ at: [1, 1], rows: ['d'] }, 'on', /earlier shape/], [{ on: 'shield', at: [1, 1], rows: ['d'], color: 'd' }, 'color', /typed mark takes/]]) refused({ shapes: [shield(11, 11), shape] }, `.shapes[1].${where}`, says);
  refused({ shapes: [{ ...shield(11, 11), at: [1, 1] }] }, '.shapes[0].at', /goes with rows/);
});

test('a mark covered whole by a later shape is named when its colour is lost with it', () => {
  const says = shapes => renderProject(recipe({ shapes })).warnings.join(' '), muzzle = { ellipse: [11, 14, 5, 4], color: 'q' }, nose = { on: 'head', ellipse: [11, 14, 1.5, 1], color: 'x' }, head = { name: 'head', ...ball };
  assert.match(says([head, nose, muzzle]), /A shape drew nothing: .*shapes\[1\] .*a later shape covers that place/);
  assert.equal(says([head, { ...nose, ellipse: [11, 8, 1.5, 1] }, muzzle]), '');
  // A large mark under everything (the well of a plate under its food) was meant to be covered; what gets lost is small.
  assert.equal(says([head, { ...nose, ellipse: [11, 13, 4, 3.6] }, { ...muzzle, ellipse: [11, 13, 6, 5] }]), '');
  // One stripe of several under a hand is no loss.
  assert.equal(says([head, nose, { ...nose, ellipse: [11, 7, 1.5, 1] }, muzzle]), '');
});

test('a mark typed on a bone reads as written when the figure stands at rest, whichever way the bone points', () => {
  const nine = ['zzz', 'z.z', 'zzz', '..z', 'zz.'];
  const seen = stands => {
    const { recipe } = compilePoses({ format: 'pixelforge-poses', version: 1, name: 'shirt', width: 40, height: 40, palette: { k: '#101018', c: '#905040', z: '#ffff40' }, ramps: [['k', 'c']], outline: false,
      parts: { chest: { bone: { length: 16, width: [14, 14], ramp: 0, base: 1 }, shapes: [{ name: 'coat', points: [[0, -7], [0, 7], [16, 7], [16, -7]], color: 'c', form: 'flat' }, { on: 'coat', at: [9, 0], rows: nine, glow: true }] } },
      poses: stands.map(({ angle, flipX }, i) => ({ name: `p${i}`, origin: [20, 20], parts: [{ name: 'chest', part: 'chest', angle, ...(flipX && { flipX }) }] })) });
    return renderProject(recipe).frames.map(({ data }) => {
      const cells = Array.from({ length: 1600 }, (_, i) => i).filter(i => data[i * 4] === 255 && data[i * 4 + 1] === 255).map(i => [i % 40, Math.floor(i / 40)]), left = Math.min(...cells.map(c => c[0])), top = Math.min(...cells.map(c => c[1]));
      const grid = Array.from({ length: Math.max(...cells.map(c => c[1])) - top + 1 }, () => Array(Math.max(...cells.map(c => c[0])) - left + 1).fill('.'));
      for (const [x, y] of cells) grid[y - top][x - left] = 'z';
      return grid.map(row => row.join(''));
    });
  };
  for (const up of [270, 90, 8]) assert.deepEqual(seen([{ angle: up }, { angle: up + 6 }, { angle: up - 8 }]), [nine, nine, nine], `${up}`);
  // Turned about, the figure is mirrored and so is its number.
  assert.deepEqual(seen([{ angle: 270 }, { angle: 90, flipX: true }])[1], nine.map(row => [...row].reverse().join('')));
});

test('a tilted typed mark keeps its small pieces as typed and carries them round', () => {
  // The cells of the mark, cut out of the picture; `q` and `x` are the mark's own colours.
  const seen = (rows_, turn) => {
    const drawn = rows({ shapes: [{ name: 'face', ellipse: [12, 12, 11, 11], color: 'd' }, { on: 'face', at: [12, 12], rows: rows_, turn, glow: true }] });
    const cells = drawn.flatMap((row, y) => [...row].map((key, x) => [x, y, key])).filter(([, , key]) => key === 'q' || key === 'x');
    return cells;
  };
  const box = cells => { const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]), left = Math.min(...xs), top = Math.min(...ys), out = Array.from({ length: Math.max(...ys) - top + 1 }, () => Array(Math.max(...xs) - left + 1).fill('.')); for (const [x, y, key] of cells) out[y - top][x - left] = key; return out.map(row => row.join('')); };
  const nine = ['qqq', 'q.q', 'qqq', '..q', 'qq.'];
  for (const turn of [15, 30, 44, -40]) assert.deepEqual(box(seen(nine, turn)), nine, `${turn}`);
  // Two eyes: each the same picture, the far one lower as the head tips forward.
  const eyes = box(seen(['qqq...qqq', 'qxq...qxq'], 30));
  assert.deepEqual(eyes.slice(0, 2).map(row => row.slice(0, 3)), ['qqq', 'qxq']);
  assert.deepEqual(eyes.slice(-2).map(row => row.slice(-3)), ['qqq', 'qxq']);
  assert.ok(eyes.length > 3);
  // A long piece turns.
  assert.ok(box(seen(['qqqqqqqq', 'qqqqqqqq'], 45)).length > 5);
});

test('a shape with outline false has no line round it, and its neighbour keeps its own', () => {
  const line = { limb: [[2, 3, 0.3], [20, 3, 0.3]], curve: false, color: 'x', form: 'flat' }, body = { ellipse: [11, 14, 5, 5], color: 'q' };
  const lined = rows({ shapes: [body, line] }), bare = rows({ shapes: [body, { ...line, outline: false }] });
  assert.ok(/[^.]/.test(lined[2]) && /[^.]/.test(lined[4]));
  assert.ok(/^\.*$/.test(bare[2]) && /^\.*$/.test(bare[4]));
  assert.equal(bare[3], bare[3].replace(/[^.x]/g, '?'));
  assert.deepEqual(bare.slice(6), lined.slice(6));
  // Beside each other: the cell between them is the body's outline.
  const close = rows({ shapes: [body, { ...line, limb: [[2, 7, 0.3], [20, 7, 0.3]], outline: false }] });
  assert.notEqual(close[8][11], '.');
  refused({ shapes: [{ ...line, outline: 'k' }] }, '.shapes[0].outline', /boolean/);
});

test('the work budget error says where the drawing stopped and what took the most', () => {
  const ops = [{ op: 'rect', x: 0, y: 0, w: 640, h: 120, color: 'b' }, { op: 'reflect', y: 120, color: 'a', smear: 24 }];
  const project = { version: 1, name: 'street', width: 640, height: 180, palette: { a: '#102030', b: '#ff80a0' }, frames: Array.from({ length: 16 }, (_, i) => ({ name: `f${i}`, ops })) };
  assert.throws(() => renderProject(project), error => error.path === 'project' && /67-million-pixel budget at project\.frames\[\d+\]\.ops\[1\]; \d+ reflect operations took about \d+ million\..*smaller smear/.test(error.message));
});

test('a mark laid on a mark covers what already lies on it: a pupil over the iris of the same eye', () => {
  const shapes = [{ name: 'head', ellipse: [20, 20, 14, 16], color: 's' }, { name: 'eye', on: 'head', ellipse: [20, 18, 6, 4], color: 'w' }, { on: 'eye', ellipse: [21, 18, 3, 3], color: 'g' }, { on: 'eye', at: [21, 18], rows: ['kk', 'kk'] }, { on: 'eye', at: [20, 30], rows: ['kk'] }];
  const { frames: [{ data }], warnings } = renderProject({ version: 1, name: 'eye', width: 40, height: 40, palette: { s: '#e0a070', w: '#ffffff', g: '#30a080', k: '#201020' }, frames: [{ name: 'a', ops: [{ op: 'forms', shapes }] }] });
  let dark = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i] === 0x20 && data[i + 1] === 0x10) dark++;
  assert.equal(dark, 4);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /rows at 20, 30/);
});
