import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderProject } from '../src/core.js';
import { compileEffects } from '../src/fx.js';
import { SHAPE_KINDS, atan2Deg, readShapes, renderShapes } from '../src/shapes.js';
import { spellPresets } from '../scripts/spell-presets.mjs';
import { goldens } from '../scripts/goldens.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const sha = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
// The compiled recipes pinned in test/goldens/shapes.json: layer/<kind>, example/<name> and liquid. They change with any
// change to the shapes' or particles' pixels: node scripts/goldens.mjs shapes draws them before and after, and --write
// updates them, after looking at the art.
const golden = goldens(new URL('./goldens/shapes.json', import.meta.url));
const palette = { k: '#112', b: '#24a', c: '#5af', W: '#fff', o: '#f93', y: '#fe6', g: '#2a5', s: '#999' };
const boil = { colors: ['k', 's', 'b', 'o', 'y', 'W'], thresholds: [0.02, 0.1, 0.2, 0.4, 0.65, 0.86] };
const looks = { cool: { colors: ['b', 'c', 'W'], thresholds: [0.15, 0.45, 0.8] }, warm: { colors: ['o', 'y', 'W'], thresholds: [0.2, 0.5, 0.8] } };
const source = (effect, extra = {}) => ({ format: 'pixelforge-fx', version: 1, name: 'shapes', width: 48, height: 48, palette, effects: { hit: { frames: 8, looks, ...effect } }, ...extra });
// One layer of each kind, as the docs describe them.
const LAYERS = {
  ring: { kind: 'ring', look: 'warm', at: [24, 30], radius: [4, 20], width: [5, 2], squash: [1, 0.45], noise: 0.4, power: [1.2, 0.5] },
  slash: { kind: 'slash', look: 'cool', at: [22, 26], radius: 18, width: [8, 6], arc: [195, 345], squash: [1, 0.7], tilt: -15 },
  beam: { kind: 'beam', look: 'cool', at: [4, 24], to: [44, 24], width: [1, 7, 5, 0], wobble: 0.2, fade: 0.3 },
  bolt: { kind: 'bolt', look: 'cool', at: [26, 0], to: [22, 44], width: [3, 1], glow: [2, 1], branches: 3, flicker: 0.3 },
  glyph: { kind: 'glyph', look: 'cool', at: [24, 30], radius: 20, inner: 0.65, squash: [1, 0.45], points: 4, step: 1, runes: 8, double: true, spin: [0, 20], glow: 0, fill: [0, 0.2, 0] },
  star: { kind: 'star', look: 'warm', at: [24, 24], radius: [16, 4], width: [3, 1], points: 8, power: [1.3, 0.6], jitter: 0.2 },
  burst: { kind: 'burst', look: 'warm', at: [24, 26], radius: [6, 18], hole: [0, 0.3], power: [1.4, 1] },
  stream: { kind: 'stream', look: 'cool', at: [6, 40], through: [[18, 14], [32, 30], [42, 8]], width: [4, 8, 5], head: [0.3, 1], tail: [0, 0.4], sway: 2, noise: 0.3, power: [1.3, 0.8] },
  aura: { kind: 'aura', look: 'warm', symbol: 'man', at: [20, 24], width: 4, rise: 2, noise: 0.5 },
  trail: { kind: 'trail', look: 'cool', at: [2, 2], points: [[4, 34], [8, 14], [20, 4], [34, 10], [40, 26], [36, 36], [30, 40], [26, 42]], width: [7, 5], length: 3 },
  sector: { kind: 'sector', look: 'warm', at: [24, 24], radius: [18, 12], arc: [[-90, 200], 270], fade: 0.5, soft: 0.6 },
  blast: { kind: 'blast', look: 'warm', at: [24, 24], radius: 20 }
};
// The sprite an aura hugs: a head, a body and two legs, 6 × 12.
const MAN = { man: ['..yy..', '..yy..', '.yyyy.', 'yyyyyy', 'y.yy.y', 'y.yy.y', '..yy..', '..yy..', '.y..y.', '.y..y.', '.y..y.', 'yy..yy'] };
const visible = rows => rows.join('').replace(/\./g, '').length;
const gridOf = frame => (frame.ops ?? []).find(op => op.op === 'grid');

function enclosedPixels(frame, width, height) {
  const unseen = new Set();
  const queue = [];
  for (let i = 0; i < width * height; i++) {
    if (frame.data[4 * i + 3]) continue;
    if (i < width || i >= width * (height - 1) || i % width === 0 || i % width === width - 1) queue.push(i);
    else unseen.add(i);
  }
  for (let n = 0; n < queue.length; n++) {
    const p = queue[n];
    for (const next of [p - width, p + width, p - 1, p + 1]) if (unseen.delete(next)) queue.push(next);
  }
  return unseen.size;
}

test('shape fields start clear across frames and front and back looks', () => {
  const effect = {
    looks: { low: { colors: ['a'], thresholds: [0.3] }, high: { colors: ['b'], thresholds: [0.4], front: true } },
    layers: [
      { kind: 'ring', look: 'low', at: [5, 4], radius: 3, frames: [0, 2] },
      { kind: 'burst', look: 'high', at: [8, 14], radius: 4, frames: [2, 4] },
    ],
  };
  const shapes = readShapes(effect, 'fx.effects.glow', { palette: { a: '#fc1', b: '#114' }, seed: 7, frames: 6, loop: false });
  const canvas = {}, saved = [], expected = [];
  for (let frame = 0; frame < 6; frame++) for (const front of [false, true]) {
    const draw = scratch => renderShapes(shapes, frame, 18, 20, [], { spent: 0 }, front, true, 0, null, scratch);
    saved.push(draw(canvas));
    expected.push(draw());
  }
  assert.ok(expected.some(Boolean) && expected.some(grid => grid === null));
  assert.deepEqual(saved, expected);
});

test('the documented two-layer slash keeps one contour as it fades', async () => {
  const guide = await readFile(path.join(root, 'docs/art-workflow.md'), 'utf8');
  const chapter = guide.split('### Spell and impact shapes\n')[1].split('\n### ')[0];
  const example = /\x60radius: ([\d.]+)\x60 for both layers, \x60arc: (\[[^\]]+\])\x60 for the wake and \x60arc: (\[[^\]]+\])\x60 for the edge/.exec(chapter);
  assert.ok(example, 'show a shared slash radius and the two arcs');
  const radius = Number(example[1]), wake = JSON.parse(example[2]), edge = JSON.parse(example[3]);
  assert.ok(edge[0] < wake[0] && wake[0] < wake[1] && wake[1] < edge[1]);
  const base = { kind: 'slash', at: [40, 42], frames: [0, 8], squash: [1, 0.95], radius };
  const layers = [
    { ...base, look: 'wake', width: [13, 8], arc: wake, reveal: 0.5, power: [1, 0.7] },
    { ...base, look: 'edge', width: [5, 3], arc: edge, reveal: 0.36, power: [1.3, 0.75] }
  ];
  const looks = { wake: { colors: ['b', 'c'], thresholds: [0.2, 0.55], dither: 0.6 },
    edge: { colors: ['c', 'o', 'W'], thresholds: [0.25, 0.55, 0.82] } };
  const fx = source({ frames: 9, seed: 31, layers, looks, cleanup: { corners: true, strays: true } }, { width: 80, height: 64 });
  const holes = () => {
    const { frames, width, height } = renderProject(compileEffects(fx).recipe);
    return frames.map(frame => enclosedPixels(frame, width, height));
  };
  assert.deepEqual(holes(), Array(9).fill(0));
  layers[0].radius -= 4;
  assert.ok(holes().some(count => count > 0), 'two separated contours should expose the original holes');
});

test('atan2Deg matches Math.atan2 to a billionth of a degree, clockwise from +x with y down', () => {
  for (const [y, x, degrees] of [[0, 1, 0], [1, 0, 90], [0, -1, 180], [-1, 0, 270], [0, 0, 0]]) assert.equal(atan2Deg(y, x), degrees);
  for (const [y, x, degrees] of [[1, 1, 45], [1, -1, 135], [-1, -1, 225], [-1, 1, 315]]) assert.ok(Math.abs(atan2Deg(y, x) - degrees) < 1e-9);
  for (let k = 0; k < 2000; k++) {
    const x = Math.sin(k * 12.9898) * 40, y = Math.cos(k * 78.233) * 40, expected = ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
    const got = atan2Deg(y, x), difference = Math.abs(got - expected);
    assert.ok(got >= 0 && got < 360 && Math.min(difference, 360 - difference) < 1e-9, `atan2Deg(${y}, ${x}) = ${got}, expected ${expected}`);
  }
});

test('every shape kind compiles alone into an ordinary recipe of one grid per frame in its window, without emitters (or symbols, but the sprite an aura hugs)', () => {
  assert.deepEqual(SHAPE_KINDS, Object.keys(LAYERS));
  for (const [kind, layer] of Object.entries(LAYERS)) {
    const { recipe, metadata } = compileEffects(source({ layers: [{ ...layer, frames: [1, 7] }] }, kind === 'aura' ? { symbols: MAN } : {}));
    assert.deepEqual(recipe.symbols, kind === 'aura' ? MAN : undefined, kind);
    const project = renderProject(recipe);
    assert.deepEqual(project.warnings, [], kind);
    assert.deepEqual(metadata.effects.hit.layers, [{ kind, look: layer.look, frames: [1, 7] }]);
    recipe.frames.forEach((frame, i) => {
      const grid = gridOf(frame), inside = i >= 1 && i < (kind === 'blast' ? 6 : 7);  // A blast has burnt out by its window's last frame.
      if (!inside) assert.equal(grid, undefined, `${kind} draws nothing outside its window (frame ${i})`);
      else {
        assert.ok(grid && visible(grid.rows) > 0, `${kind} draws in frame ${i}`);
        // Every drawn key belongs to the layer's look.
        const keys = new Set(grid.rows.join('').replace(/\./g, ''));
        for (const key of keys) assert.ok(looks[layer.look].colors.includes(key), `${kind} frame ${i} draws ${key}`);
        assert.ok(grid.x >= 0 && grid.y >= 0 && grid.x + grid.rows[0].length <= 48 && grid.y + grid.rows.length <= 48, `${kind} stays on the canvas`);
      }
    });
  }
});

golden.test('shape layers compile to golden recipes, the same every time', () => {
  // The aura, the trail, the sector and the blast came later, so they have goldens of their own and stay out of all.
  const all = source({ cleanup: { corners: true, strays: true }, layers: Object.values(LAYERS).filter(layer => !['aura', 'trail', 'sector', 'blast'].includes(layer.kind)).map((layer, i) => ({ ...layer, frames: [i % 3, 8] })) });
  const first = compileEffects(all), second = compileEffects(structuredClone(all));
  assert.deepEqual(first, second);
  // Two compiles can agree on the same wrong glow. Measure bright pixels in each published frame
  // independently, accumulating integer luminance before rounding once to full-white pixel units.
  const project = renderProject(first.recipe);
  const expected = project.animations.hit.frames.map(index => {
    const { data } = project.frames[index];
    let weight = 0;
    for (let i = 0; i < data.length; i += 4) {
      const luminance = 299 * data[i] + 587 * data[i + 1] + 114 * data[i + 2];
      if (luminance >= 127500) weight += luminance * data[i + 3];
    }
    return weight ? Math.round(100 * weight / (1000 * 255 * 255)) / 100 : null;
  });
  assert.deepEqual(first.metadata.effects.hit.light.map(entry => entry?.glow ?? null), expected);
  for (const [kind, layer] of Object.entries(LAYERS)) {
    const { recipe } = compileEffects(source({ layers: [layer] }, kind === 'aura' ? { symbols: MAN } : {}));
    golden.equal(`layer/${kind}`, sha(recipe), { recipe });
  }
  golden.equal('layer/all', sha(first.recipe), { recipe: first.recipe });
});

test('a beam\'s squash flattens its round ends alone, so a pillar stands on the ground of its circle', () => {
  const pillar = extra => {
    const grid = gridOf(compileEffects(source({ layers: [{ kind: 'beam', look: 'cool', at: [24, 40], to: [24, 14], width: 16, reveal: 0, wobble: 0, ...extra }] })).recipe.frames[0]);
    const widthAt = y => grid.rows[y - grid.y].replace(/^\.+|\.+$/g, '').length;
    return { lowest: grid.y + grid.rows.length - 1, top: grid.y, body: widthAt(20), foot: widthAt(40) };
  };
  const round = pillar(), flat = pillar({ squash: [1, 0.42] });
  // A round foot reaches most of the half width (8) below `at`; squashed by 0.42 it reaches under half as far.
  assert.ok(round.lowest >= 45, `round foot ends at ${round.lowest}`);
  assert.ok(flat.lowest <= 43, `flat foot ends at ${flat.lowest}`);
  assert.ok(flat.top >= round.top + 3, 'the far end flattens too');
  assert.equal(flat.body, round.body, 'the body keeps its width');
  assert.equal(flat.foot, round.foot, 'the foot is as wide as the body');
});

test('a falling power erodes a shape band by band, and reveals already show the first frame', () => {
  const counts = power => compileEffects(source({ layers: [{ ...LAYERS.star, radius: 14, width: 3, power }] })).recipe.frames.map(f => visible(gridOf(f)?.rows ?? []));
  const steady = counts(1), fading = counts([1.2, 0.2]);
  assert.ok(steady.every(n => n === steady[0]));
  for (let i = 1; i < fading.length; i++) assert.ok(fading[i] <= fading[i - 1], `frame ${i} draws no more than frame ${i - 1}: ${fading}`);
  assert.ok(fading.at(-1) < fading[0] / 2);
  for (const kind of ['slash', 'beam', 'bolt', 'glyph']) {
    const { recipe } = compileEffects(source({ layers: [{ ...LAYERS[kind], reveal: 0.5 }] }));
    assert.ok(visible(gridOf(recipe.frames[0]).rows) > 0, `${kind} shows in the first frame of its reveal`);
  }
});

test('shapes draw between behind particles and the rest; looks draw in order with cleanup and outlines', () => {
  const { recipe } = compileEffects(source({
    looks: { under: { colors: ['g'], thresholds: [0.1] }, over: { colors: ['W'], thresholds: [0.5], outline: 'k' } },
    layers: [{ kind: 'burst', look: 'under', at: [24, 24], radius: 12, noise: 0 }, { kind: 'star', look: 'over', at: [24, 24], radius: 18, points: 4, power: 1 }],
    emitters: [{ at: [24, 24], burst: 2, life: 8, shapes: ['smoke'], behind: true }, { at: [24, 24], burst: 2, life: 8, shapes: ['spark'] }]
  }, { symbols: { smoke: ['s'], spark: ['y'] } }));
  const ops = recipe.frames[0].ops;
  assert.deepEqual(ops.map(op => op.op === 'grid' ? 'grid' : op.symbol), ['smoke', 'smoke', 'grid', 'spark', 'spark']);
  const grid = gridOf(recipe.frames[0]), at = (x, y) => grid.rows[y - grid.y][x - grid.x];
  // The later look draws over the earlier one; its outline takes only empty pixels, never the burst under it.
  assert.equal(at(24, 24), 'W');
  assert.equal(at(30, 30), 'g');
  assert.ok(grid.rows.join('').includes('k'));
  for (let y = 0; y < grid.rows.length; y++) for (let x = 0; x < grid.rows[0].length; x++) if (grid.rows[y][x] === 'k') {
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => grid.rows[y + dy]?.[x + dx]);
    assert.ok(near.includes('W'), `outline at ${x + grid.x},${y + grid.y} touches the star`);
  }
});

test('a layer cue marks its first frame as a point, beside emitter cues', () => {
  const { recipe, metadata } = compileEffects(source({ layers: [{ ...LAYERS.star, frames: [2, 6], cue: 'hit' }, { ...LAYERS.ring, frames: [3, 8], cue: 'shake' }] }));
  assert.deepEqual(recipe.frames[2].points, { hit: [24, 24] });
  assert.deepEqual(recipe.frames[3].points, { shake: [24, 30] });
  assert.deepEqual(metadata.effects.hit.cues, [{ name: 'hit', frame: 2, at: [24, 24] }, { name: 'shake', frame: 3, at: [24, 30] }]);
});

test('shape mistakes name the field to fix', () => {
  const bad = (effect, where, message, extra) => assert.throws(() => compileEffects(source(effect, extra)), error => error.path === where && (!message || message.test(error.message)), where);
  bad({ layers: [{ ...LAYERS.ring, kind: 'wave' }] }, 'fx.effects.hit.layers[0].kind', /ring, slash/);
  bad({ layers: [{ ...LAYERS.ring, arc: [0, 90] }] }, 'fx.effects.hit.layers[0].arc');
  bad({ layers: [{ ...LAYERS.ring, look: undefined }] }, 'fx.effects.hit.layers[0].look', /cool, warm/);
  bad({ layers: [{ ...LAYERS.ring, look: 'hot' }] }, 'fx.effects.hit.layers[0].look');
  bad({ layers: [{ ...LAYERS.ring, frames: [6, 6] }] }, 'fx.effects.hit.layers[0].frames[1]');
  bad({ layers: [{ ...LAYERS.ring, frames: [0, 9] }] }, 'fx.effects.hit.layers[0].frames[1]');
  bad({ layers: [{ ...LAYERS.ring, radius: [1, 2, 3, 4, 5, 6, 7, 8, 9] }] }, 'fx.effects.hit.layers[0].radius', /2–8/);
  bad({ layers: [{ ...LAYERS.ring, radius: undefined }] }, 'fx.effects.hit.layers[0].radius');
  bad({ layers: [{ ...LAYERS.slash, arc: [90, 90] }] }, 'fx.effects.hit.layers[0].arc');
  bad({ layers: [{ ...LAYERS.glyph, points: 2 }] }, 'fx.effects.hit.layers[0].points');
  // A wedge runs clockwise from its first angle to its second: one whose second never passes the first draws nothing.
  bad({ layers: [{ ...LAYERS.sector, arc: [300, 60] }] }, 'fx.effects.hit.layers[0].arc', /\[300, 420\]/);
  bad({ layers: [{ ...LAYERS.sector, arc: [0, 90, 180] }] }, 'fx.effects.hit.layers[0].arc', /\[from, to\]/);
  bad({ layers: [{ ...LAYERS.sector, arc: [[0], 90] }] }, 'fx.effects.hit.layers[0].arc[0]', /2–8/);
  bad({ layers: [{ ...LAYERS.sector, repeat: 0 }] }, 'fx.effects.hit.layers[0].repeat');
  bad({ layers: [{ ...LAYERS.sector, soft: 2 }] }, 'fx.effects.hit.layers[0].soft');
  bad({ layers: [{ ...LAYERS.sector, box: [0, 8] }] }, 'fx.effects.hit.layers[0].box[0]');
  bad({ layers: [{ ...LAYERS.ring, blend: 'multiply' }] }, 'fx.effects.hit.layers[0].blend');
  bad({ layers: [{ ...LAYERS.ring, cue: 'nul' }] }, 'fx.effects.hit.layers[0].cue');
  bad({ looks: { cool: { colors: ['b', 'c'], thresholds: [0.5, 0.4] } }, layers: [LAYERS.slash] }, 'fx.effects.hit.looks.cool.thresholds[1]', /rise/);
  bad({ looks: { cool: { colors: ['b', 'Z'], thresholds: [0.2, 0.4] } }, layers: [LAYERS.slash] }, 'fx.effects.hit.looks.cool.colors[1]');
  bad({ looks: { cool: { colors: ['b'], thresholds: [0.2], pattern: 'bayer2' } }, layers: [LAYERS.slash] }, 'fx.effects.hit.looks.cool.pattern', /dither/);
  bad({ layers: [] }, 'fx.effects.hit.layers');
  bad({ layers: [LAYERS.ring], cleanup: { corners: 'yes' } }, 'fx.effects.hit.cleanup.corners');
  bad({ looks: undefined, layers: [LAYERS.ring] }, 'fx.effects.hit.looks');
  bad({ looks, layers: undefined, cleanup: { corners: true } }, 'fx.effects.hit.looks', /add layers/);
  bad({ looks: undefined }, 'fx.effects.hit.emitters', /shape layers/);
  bad({ layers: [LAYERS.ring], emitters: [] }, 'fx.effects.hit.emitters', /leave emitters out/);
});

test('fx shape fields in the schema match the compiler', async () => {
  const schema = JSON.parse(await readFile(path.join(root, 'fx.schema.json'), 'utf8')), effect = schema.properties.effects.additionalProperties;
  assert.deepEqual(effect.anyOf, [{ required: ['emitters'] }, { required: ['layers', 'looks'] }]);
  assert.ok(!schema.required.includes('symbols'));
  const kinds = effect.properties.layers.items.oneOf;
  assert.deepEqual(kinds.map(k => k.properties.kind.const), SHAPE_KINDS);
  const values = { look: 'cool', at: [24, 24], frames: [0, 8], ease: 'linear', power: 1, flicker: 0, blend: 'max', tilt: 0, squash: [1, 1], drift: [0, 0], seed: 3, cue: 'hit',
    radius: 10, width: 2, fill: 0, noise: 0, scale: 4, arc: [0, 90], reveal: 0, to: [40, 24], wobble: 0, wavelength: 8, waves: 1, fade: 0, glow: 1, jag: 0.3, branches: 1, reroll: 2, repeat: 2, soft: 0.5, box: [8, 8],
    segment: 4, inner: 0.7, points: 5, step: 2, runes: 4, double: false, spin: 0, ratio: 0.5, core: 2, angle: 0, jitter: 0, hole: 0, boil: 2,
    floor: 40, through: [[30, 10]], taper: [0, 1, 0], head: 1, tail: 0, sway: 0 };
  const unknown = (kind, key) => {
    const layer = { kind, ...Object.fromEntries(kinds.find(k => k.properties.kind.const === kind).required.filter(k => k !== 'kind').map(k => [k, values[k]])), [key]: values[key] ?? 0 };
    try { compileEffects(source({ layers: [layer] })); return false; } catch (error) { return /unknown or null field/.test(error.message) && error.path.endsWith(`.${key}`); }
  };
  for (const schemaKind of kinds) {
    const kind = schemaKind.properties.kind.const;
    for (const key of Object.keys(schemaKind.properties)) if (key !== 'kind') assert.equal(unknown(kind, key), false, `${kind}.${key} is in the schema but the compiler rejects it`);
    assert.equal(unknown(kind, 'notAField'), true);
  }
  const look = schema.$defs['shape-look'];
  for (const key of Object.keys(look.properties)) {
    const bands = { colors: ['W'], thresholds: [0.5] };
    const probe = { colors: ['b'], thresholds: [0.5], [key]: { colors: ['b'], thresholds: [0.5], dither: 0.5, pattern: 'bayer2', outline: 'k', light: [1, -1], lit: bands, shade: bands }[key] };
    if (key === 'pattern') probe.dither = 0.5;
    if (key === 'light') probe.lit = bands;
    assert.doesNotThrow(() => compileEffects(source({ looks: { cool: probe }, layers: [LAYERS.slash] })), key);
  }
});

test('effects without shape layers keep their exact output', async () => {
  const fx = JSON.parse(await readFile(path.join(root, 'examples/effects.fx.json'), 'utf8')), compiled = compileEffects(fx).recipe;
  const generated = JSON.parse(await readFile(path.join(root, 'examples/effects.json'), 'utf8'));
  assert.deepEqual(compiled.frames, generated.frames);
});

golden.test('the reviewed shape examples match their presets and compile to the pixels that were approved', async () => {
  // Every preset has a golden, and every golden a preset (the helper fails on one left unchecked).
  for (const [name, preset] of Object.entries(spellPresets)) {
    const example = JSON.parse(await readFile(path.join(root, `examples/${name}.fx.json`), 'utf8'));
    assert.deepEqual(example, preset, `examples/${name}.fx.json is stale; run node scripts/generate-examples.js`);
    const { recipe } = compileEffects(example);
    assert.deepEqual(renderProject(recipe).warnings, [], name);
    golden.equal(`example/${name}`, sha(recipe), { recipe });
  }
});

// ---- Liquid shapes: light and shade, noise on every kind, a ground clip, streams and blob particles ----------------------
const water = { colors: ['b', 'c'], thresholds: [0.2, 0.55], lit: { colors: ['W'], thresholds: [0.45] }, shade: { colors: ['k'], thresholds: [0.4] }, outline: 's' };
const cells = grid => grid.rows.flatMap((row, j) => [...row].map((key, i) => ({ x: grid.x + i, y: grid.y + j, key }))).filter(cell => cell.key !== '.');
// Connected pieces of drawn pixels (4-neighbour), for break-up checks.
const pieces = grid => {
  const seen = new Set(), at = new Set(cells(grid).map(c => `${c.x},${c.y}`));
  let count = 0;
  for (const start of at) {
    if (seen.has(start)) continue;
    count++;
    const stack = [start];
    while (stack.length) {
      const here = stack.pop();
      if (seen.has(here) || !at.has(here)) continue;
      seen.add(here);
      const [x, y] = here.split(',').map(Number);
      stack.push(`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`);
    }
  }
  return count;
};

test('lit and shade bands put a highlight on the rim facing the light and a shadow opposite, only on the look\'s own pixels', () => {
  const disc = light => gridOf(compileEffects(source({ looks: { cool: { ...water, ...(light && { light }) } }, layers: [{ kind: 'burst', look: 'cool', at: [24, 24], radius: 14, noise: 0 }] })).recipe.frames[0]);
  const mean = (list, axis) => list.reduce((sum, c) => sum + c[axis], 0) / list.length;
  for (const [light, sx, sy] of [[undefined, -1, -1], [[1, 0], 1, 0], [[0, 1], 0, 1]]) {
    const all = cells(disc(light)), lit = all.filter(c => c.key === 'W'), shade = all.filter(c => c.key === 'k');
    assert.ok(lit.length > 4 && shade.length > 4, `light ${light}: ${lit.length} lit, ${shade.length} shade`);
    // The highlight sits toward the light and the shadow away from it, on either side of the centre.
    if (sx) { assert.ok(Math.sign(mean(lit, 'x') - 24) === sx && Math.sign(mean(shade, 'x') - 24) === -sx, `light ${light} across`); }
    if (sy) { assert.ok(Math.sign(mean(lit, 'y') - 24) === sy && Math.sign(mean(shade, 'y') - 24) === -sy, `light ${light} down`); }
    // Inside, where the field barely falls, the body keeps its own bands; the outline stays outside.
    assert.ok(all.some(c => c.key === 'c'));
  }
  const plain = cells(gridOf(compileEffects(source({ looks: { cool: { colors: ['b', 'c'], thresholds: [0.2, 0.55], outline: 's' } }, layers: [{ kind: 'burst', look: 'cool', at: [24, 24], radius: 14, noise: 0 }] })).recipe.frames[0]));
  assert.deepEqual(cells(disc()).map(c => `${c.x},${c.y}`), plain.map(c => `${c.x},${c.y}`), 'lit and shade recolour, never add or remove pixels');
});

test('a floor cuts any layer off below its row: a disc becomes a dome, a ring an arch', () => {
  for (const layer of [{ kind: 'burst', look: 'cool', at: [24, 30], radius: 12, noise: 0 }, { kind: 'ring', look: 'cool', at: [24, 30], radius: 12, width: 3 }, LAYERS.stream]) {
    const whole = cells(gridOf(compileEffects(source({ looks: { cool: water }, layers: [layer] })).recipe.frames[7]));
    const cut = cells(gridOf(compileEffects(source({ looks: { cool: water }, layers: [{ ...layer, floor: 30 }] })).recipe.frames[7]));
    assert.ok(whole.some(c => c.y > 31), layer.kind);
    // Only the outline may reach one row below the floor.
    assert.ok(cut.every(c => c.y <= 30 || (c.y === 31 && c.key === 's')), `${layer.kind} stops at the floor`);
    assert.ok(cut.length > 10, `${layer.kind} keeps its part above`);
  }
});

test('noise on any kind breaks it into pieces as power falls, and changes nothing at 0', () => {
  for (const kind of ['slash', 'beam', 'star', 'stream']) {
    // At a low steady power only the brightest parts reach the first threshold; noise then decides which survive. The
    // looks don't hold their bands, so frame 4 shows this frame's noise alone (fx-steady.test.js covers noise with a hold).
    const { noise, ...plain } = LAYERS[kind], base = { ...plain, power: 0.5, frames: [0, 8] }, drawn = layer => gridOf(compileEffects(source({ looks: { cool: { ...water, hold: 0 }, warm: { ...water, hold: 0 } }, layers: [layer] })).recipe.frames[4]);
    assert.deepEqual(drawn({ ...base, noise: 0 }), drawn(base), `${kind} noise 0`);
    const whole = drawn(base), broken = drawn({ ...base, noise: 0.6, scale: 3 });
    assert.ok(cells(broken).length < cells(whole).length, `${kind} erodes: ${cells(whole).length} → ${cells(broken).length} pixels`);
    if (kind === 'stream') assert.ok(pieces(broken) > pieces(whole), `a stream breaks into pieces: ${pieces(whole)} → ${pieces(broken)}`);
  }
});

test('a stream draws the part of its curve between tail and head, tapered to points, from its first frame', () => {
  const frames = compileEffects(source({ looks: { cool: water }, layers: [{ kind: 'stream', look: 'cool', at: [4, 24], through: [[24, 24], [44, 24]], width: 8, head: [0, 1], tail: [0, 0, 1], ease: 'linear', frames: [0, 8] }] })).recipe.frames;
  const spans = frames.map(f => { const g = gridOf(f); return g ? [g.x, g.x + g.rows[0].length - 1] : null; });
  assert.ok(spans[0], 'the first frame already shows the head under way');
  // The front moves right, then the back follows it.
  for (let k = 1; k < 4; k++) assert.ok(spans[k][1] >= spans[k - 1][1], `head advances at ${k}`);
  for (let k = 5; k < 7; k++) assert.ok(spans[k][0] > spans[k - 1][0], `tail chases at ${k}`);
  // Pointed at both ends: the middle column is wider than the columns near either end.
  const g = gridOf(frames[4]), column = x => g.rows.filter(row => row[x - g.x] !== '.').length, [x0, x1] = spans[4];
  assert.ok(column(Math.floor((x0 + x1) / 2)) > column(x0 + 1) && column(Math.floor((x0 + x1) / 2)) > column(x1 - 1));
});

test('blob particles draw soft discs into a look, merging where they touch, shrinking through their radius keys', () => {
  const effect = blobs => source({ looks: { cool: water }, emitters: blobs });
  const drop = (at, extra = {}) => ({ at, burst: 1, life: 8, blob: { radius: 4 }, ...extra });
  // Without symbols or layers, blobs alone draw one grid per frame and no stamps.
  const one = compileEffects(effect([drop([24, 24])]));
  assert.equal(one.recipe.symbols, undefined);
  assert.ok(one.recipe.frames.every(f => (f.ops ?? []).every(op => op.op === 'grid')));
  assert.equal(pieces(gridOf(one.recipe.frames[0])), 1);
  assert.equal(pieces(gridOf(compileEffects(effect([drop([18, 24]), drop([25, 24])])).recipe.frames[0])), 1, 'two touching drops merge');
  assert.equal(pieces(gridOf(compileEffects(effect([drop([10, 24]), drop([36, 24])])).recipe.frames[0])), 2, 'two far drops stay apart');
  const shrinking = compileEffects(effect([drop([24, 24], { blob: { radius: [5, 1] } })])).recipe.frames.map(f => cells(gridOf(f)).length);
  assert.ok(shrinking.every((n, k) => !k || n <= shrinking[k - 1]) && shrinking[7] < shrinking[0] / 3, `${shrinking}`);
  // Blobs and layers of one look share its field, under the particles drawn as symbols.
  const mixed = compileEffects(source({ looks: { cool: water }, layers: [LAYERS.stream], emitters: [drop([40, 10]), { at: [4, 4], burst: 1, life: 8, shapes: ['dot'] }] }, { symbols: { dot: ['W'] } })).recipe.frames[7].ops;
  assert.deepEqual(mixed.map(op => op.op), ['grid', 'stamp']);
  // Mistakes name the field to fix.
  const wrong = (emitter, extra = {}) => { try { compileEffects({ ...effect([emitter]), ...extra }); } catch (error) { return `${error.path}: ${error.message}`; } return 'compiled'; };
  assert.match(wrong({ ...drop([24, 24]), shapes: ['dot'] }, { symbols: { dot: ['W'] } }), /emitters\[0\]\.shapes: shapes applies to particles drawn as symbols/);
  assert.match(wrong(drop([24, 24], { blob: { look: 'ice' } })), /blob\.look: no look is named "ice"/);
  assert.match(wrong(drop([24, 24]), { effects: { hit: { frames: 8, emitters: [drop([24, 24])] } } }), /hit\.looks: blob particles are drawn into the effect's looks/);
  assert.match(wrong(drop([24, 24]), { effects: { hit: { frames: 8, looks, emitters: [drop([24, 24])] } } }), /blob\.look: name the look this blob is drawn into: cool, warm/);
  const twice = (first, second) => { try { compileEffects(effect([first, second])); } catch (error) { return `${error.path}: ${error.message}`; } return 'compiled'; };
  assert.match(twice(drop([24, 24]), { at: [24, 24], burst: 1 }), /emitters\[1\]\.shapes: expected 1–64 symbol names .* or a blob drawn into a look/);
});

golden.test('liquid shapes compile to golden recipes, the same every time', () => {
  const liquid = source({ looks: { cool: { ...water, light: [-1, -0.5] } }, cleanup: { corners: true, strays: true },
    layers: [{ ...LAYERS.stream, look: 'cool', floor: 36 }, { kind: 'ring', look: 'cool', at: [24, 38], radius: [4, 18], width: [4, 2], squash: [1, 0.3], noise: 0.7, power: [1.3, 0.25] },
      { ...LAYERS.slash, noise: 0.8, power: [1.4, 0.3] }],
    emitters: [{ at: [40, 10], area: [6, 3], burst: 6, start: 3, angle: [200, 340], speed: [0.6, 1.4], gravity: [0, 0.25], floor: 38, life: [4, 6], blob: { radius: [2.5, 1.2] } }] });
  const { recipe } = compileEffects(liquid);
  assert.deepEqual(compileEffects(liquid), compileEffects(structuredClone(liquid)));
  golden.equal('liquid', sha(recipe), { recipe });
});

// ---- Looping shapes: a layer that spans a looping effect is a cycle ------------------------------------------------------
const changes = recipe => {
  const frames = renderProject(recipe).frames.map(frame => frame.data), differ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) n++; return n; };
  return { inside: frames.slice(1).map((frame, k) => differ(frames[k], frame)), seam: differ(frames[frames.length - 1], frames[0]) };
};

test('a burst spanning a looping effect boils on through the loop point instead of jumping back', () => {
  const ball = { kind: 'burst', look: 'warm', at: [24, 24], radius: 12, noise: 0.5, boil: 8 };
  const loop = changes(compileEffects(source({ frames: 12, loop: true, layers: [ball] })).recipe);
  // The loop point changes no more than an ordinary step, and the noise keeps moving to the end instead of easing to a stop.
  assert.ok(loop.seam <= Math.max(...loop.inside), `seam ${loop.seam}, inside ${loop.inside}`);
  assert.ok(Math.min(...loop.inside) > Math.max(...loop.inside) / 4, `inside ${loop.inside}`);
  // So does the shipped fireball in each of its eight directions, a burst with a rippling beam for a tail and embers.
  const shipped = compileEffects(spellPresets.fireball).recipe;
  assert.equal(Object.keys(shipped.animations).length, 8);
  for (const [name, animation] of Object.entries(shipped.animations)) {
    const { inside, seam } = changes({ ...shipped, frames: shipped.frames.filter(f => animation.frames.includes(f.name)), animations: { [name]: animation } });
    assert.ok(seam <= Math.max(...inside), `${name} seam ${seam}, inside ${inside}`);
  }
  // The same layer in a one-shot keeps its eased boil, so the jump back is there (and approved one-shots keep their pixels).
  const once = changes(compileEffects(source({ frames: 12, layers: [ball] })).recipe);
  assert.ok(once.seam > Math.max(...once.inside), `one-shot seam ${once.seam}, inside ${once.inside}`);
  // boil: 0 keeps the noise still in a loop too; a window shorter than the loop is an event drawn as a one-shot.
  assert.equal(changes(compileEffects(source({ frames: 12, loop: true, layers: [{ ...ball, boil: 0 }] })).recipe).seam, 0);
  const event = { ...ball, frames: [2, 10] };
  const inLoop = compileEffects(source({ frames: 12, loop: true, layers: [event] })).recipe, alone = compileEffects(source({ frames: 12, layers: [event] })).recipe;
  assert.deepEqual(inLoop.frames, alone.frames);
});

test('cycling layers move at a steady pace and draw without a reveal, so spins and waves loop', () => {
  // A glyph turning two rune steps per loop (its square the other way by a quarter turn), and a beam with whole waves,
  // meet their first frame again.
  const circle = { ...LAYERS.glyph, spin: [0, 90], fill: 0 }, beam = { ...LAYERS.beam, width: 6, waves: 2 };
  for (const layer of [circle, beam]) {
    const { inside, seam } = changes(compileEffects(source({ frames: 8, loop: true, layers: [layer] })).recipe);
    assert.ok(inside.some(n => n > 0) && seam <= Math.max(...inside), `${layer.kind}: seam ${seam}, inside ${inside}`);
  }
  // A cycling slash stays whole in every frame: its tail no longer chases the head away and pops back at the loop point.
  const crescent = compileEffects(source({ frames: 8, loop: true, layers: [{ ...LAYERS.slash, width: 6 }] })).recipe;
  assert.ok(crescent.frames.every(frame => gridOf(frame) && visible(gridOf(frame).rows) === visible(gridOf(crescent.frames[0]).rows)));
  assert.equal(changes(crescent).seam, 0);
  // Drawn whole from the first frame: a cycling glyph has no draw-on unless it asks for one, as a one-shot draws on.
  const first = (loop, extra = {}) => visible(gridOf(compileEffects(source({ frames: 8, loop, layers: [{ ...circle, ...extra }] })).recipe.frames[0]).rows);
  assert.ok(first(true) > 1.5 * first(false), `${first(true)} against ${first(false)}`);
  assert.equal(first(true, { reveal: 0.3 }), first(false, { ease: 'linear' }));
});

// ---- Sectors: a wedge of a disc ------------------------------------------------------------------------------------------
const wedge = (layer, effect = {}) => compileEffects(source({ looks: { flat: { colors: ['W'], thresholds: [0.05] }, ...looks }, ...effect, layers: [{ kind: 'sector', look: 'flat', at: [24, 24], radius: 12, ease: 'linear', ...layer }] }));
// The drawn pixels of a frame as [x, y] from the layer's centre.
const key = list => new Set(list.map(([x, y]) => `${x},${y}`));
const drawn = (recipe, frame, centre = [24, 24]) => { const grid = gridOf(recipe.frames[frame]); return grid ? grid.rows.flatMap((row, j) => [...row].flatMap((key, i) => (key === '.' ? [] : [[grid.x + i - centre[0], grid.y + j - centre[1]]]))) : []; };

test('a blast swells white, cools through its colours to smoke lit from above, and is gone by its last frame at any size, count and seed', () => {
  const blast = (layer, frames = 18, seed = 1) => {
    const { recipe, warnings } = compileEffects(source({ frames, seed, looks: { boil }, layers: [{ kind: 'blast', look: 'boil', at: [24, 24], radius: 20, ...layer }] }));
    return { warnings, frames: recipe.frames.map(frame => (gridOf(frame) ?? { rows: Array(48).fill('.'.repeat(48)) }).rows) };
  };
  const count = (rows, keys) => [...rows.join('')].filter(key => keys.includes(key)).length;
  for (const [layer, frames] of [[{}, 18], [{ radius: 8, puffs: 5 }, 12], [{ puffs: 40 }, 24], [{ noise: 0 }, 18]]) for (const seed of [1, 2, 3]) {
    const { frames: drawn, warnings } = blast(layer, frames, seed), size = drawn.map(visible), label = JSON.stringify({ layer, seed });
    assert.deepEqual(warnings ?? [], [], label);
    assert.ok(count(drawn[0], 'W') > size[0] / 2, `${label}: it starts white`);
    const widest = size.indexOf(Math.max(...size));
    assert.ok(widest > frames * 0.2 && widest < frames * 0.7, `${label}: it swells first`);
    assert.equal(size[frames - 1], 0, `${label}: nothing is left at the end`);
    const late = drawn[Math.floor(frames * 0.75)];
    assert.ok(count(late, 'ks') > count(late, 'yW'), `${label}: it ends as smoke`);
  }
  // Its puffs cool at rates of their own: some are smoke while others still burn, over a good part of the whole.
  const mixed = blast({ radius: 22 }).frames.filter(rows => count(rows, 'ks') > visible(rows) * 0.15 && count(rows, 'boyW') > visible(rows) * 0.15).length;
  assert.ok(mixed >= 4, `${mixed} frames are both fire and smoke`);
  // cool: 1 burns out without smoke, and 0 is dust from the start, lighter above than below.
  assert.equal(blast({ cool: 1 }).frames.slice(0, 12).reduce((sum, rows) => sum + count(rows, 'ks'), 0), 0);
  const dust = blast({ cool: 0 }).frames;
  assert.equal(dust.reduce((sum, rows) => sum + count(rows, 'boyW'), 0), 0);
  const middle = dust[6], above = middle.slice(0, 24), below = middle.slice(24);
  assert.ok(count(above, 's') / visible(above) > count(below, 's') / visible(below) + 0.1);
  assert.throws(() => blast({ puffs: 49 }), /layers\[0\]\.puffs/);
  assert.throws(() => blast({ cool: 1.5 }), /layers\[0\]\.cool/);
});

test('a sector is the wedge clockwise from its first angle to its second, out to its radius and no nearer than inner', () => {
  // A quarter from right (0) to down (90): every pixel is right of and below the centre, within the radius.
  const quarter = drawn(wedge({ arc: [0, 90] }).recipe, 0);
  assert.ok(quarter.length > 90 && quarter.every(([x, y]) => x >= 0 && y >= 0 && x * x + y * y <= 144), `${quarter.length} pixels`);
  // About a quarter of the disc's 441 or so pixels, and the whole disc from [0, 360].
  const disc = drawn(wedge({ arc: [0, 360] }).recipe, 0);
  assert.ok(Math.abs(disc.length - Math.PI * 144) < 20 && Math.abs(quarter.length * 4 - disc.length) < 60, `${quarter.length} of ${disc.length}`);
  // A wedge through 0 is written past 360.
  const through = drawn(wedge({ arc: [315, 405] }).recipe, 0);
  assert.ok(through.length > 90 && through.every(([x, y]) => x >= Math.abs(y) - 1));
  // inner leaves a band of a ring: nothing nearer the centre than it.
  const band = drawn(wedge({ arc: [0, 360], inner: 8 }).recipe, 0);
  assert.ok(band.length > 200 && band.every(([x, y]) => x * x + y * y >= 64));
  // repeat spreads copies evenly: four blades of 40 degrees are the same drawing turned a quarter round.
  const blades = drawn(wedge({ arc: [-20, 20], repeat: 4 }).recipe, 0);
  assert.deepEqual(key(blades.map(([x, y]) => [-y, x])), key(blades));
  assert.ok(blades.length > 150 && blades.length < disc.length / 2);
});

test('keyed angles open and close a sector, spin turns it, and a box cuts it to a square slot', () => {
  // A pie that closes clockwise from the top: whole at first, less in every frame, nothing left of the top right by half way.
  const pie = wedge({ arc: [[-90, 270], 270], frames: [0, 8] }).recipe, areas = pie.frames.map((_, i) => drawn(pie, i).length);
  assert.ok(areas.every((area, i) => !i || area < areas[i - 1]) && areas[0] > 430, `${areas}`);
  assert.ok(drawn(pie, 4).every(([x]) => x <= 0), 'half gone: only the left half is left');
  // One that fills, the other way round.
  const fills = wedge({ arc: [-90, [-90, 270]], frames: [0, 8] }).recipe;
  assert.ok(drawn(fills, 4).every(([x]) => x >= 0) && drawn(fills, 7).length > drawn(fills, 2).length);
  // spin as a number turns the wedge steadily that far over the window: a quarter turn in 8 frames is half way at frame 4.
  const turning = wedge({ arc: [-10, 10], spin: 90, frames: [0, 8] }).recipe, mean = list => [list.reduce((sum, p) => sum + p[0], 0) / list.length, list.reduce((sum, p) => sum + p[1], 0) / list.length];
  const [x0, y0] = mean(drawn(turning, 0)), [x4, y4] = mean(drawn(turning, 4));
  assert.ok(x0 > 6 && Math.abs(y0) < 1 && Math.abs(x4 - y4) < 1.5 && x4 > 4, `${[x0, y0, x4, y4]}`);
  // Keys are turns to pass through, as a star's are.
  assert.deepEqual(wedge({ arc: [-10, 10], spin: [0, 90], frames: [0, 8] }).recipe, turning);
  // width is the least it is across: two degrees of arc alone are a dotted line, and with a width of 3 a solid hand
  // from the centre up to the rim, which spin swings like any wedge.
  const thin = drawn(wedge({ arc: [-91, -89] }).recipe, 0), hand = drawn(wedge({ arc: [-91, -89], width: 3 }).recipe, 0);
  assert.ok(thin.length < 16, `${thin.length} pixels of a bare wedge`);
  assert.ok(hand.length === 35 && hand.every(([x, y]) => Math.abs(x) <= 1 && y <= 0 && y >= -12), `${hand.length} pixels of a hand`);
  for (let y = -11; y < 0; y++) assert.equal(hand.filter(each => each[1] === y).length, 3, `row ${y}`);
  const spokes = key(drawn(wedge({ arc: [-91, -89], width: 3, repeat: 4 }).recipe, 0));
  assert.deepEqual(key(drawn(wedge({ arc: [-1, 1], width: 3, repeat: 4 }).recipe, 0)), spokes);
  // Four hands of 34 pixels and the centre; the four pixels at its corners are in two of them.
  assert.equal(spokes.size, 4 * 34 + 1 - 4);
  // A box cuts it off: a 16 by 16 slot holds exactly its 256 pixels under a wedge wider than it.
  const slot = drawn(wedge({ at: [23.5, 23.5], radius: 30, arc: [0, 360], box: [16, 16] }).recipe, 0, [23.5, 23.5]);
  assert.equal(slot.length, 256);
  assert.ok(slot.every(([x, y]) => Math.abs(x) <= 7.5 && Math.abs(y) <= 7.5));
});

test('fade, soft and tail dim a sector toward its rim, its sides and its first angle, through a look\'s bands', () => {
  const bands = layer => { const grid = gridOf(wedge({ look: 'warm', arc: [-60, 60], radius: 20, ...layer }).recipe.frames[0]); return key => grid.rows.flatMap((row, j) => [...row].flatMap((each, i) => (each === key ? [[grid.x + i - 24, grid.y + j - 24]] : []))); };
  // Flat: one band, the brightest.
  const flat = bands({});
  assert.ok(flat('W').length > 300 && !flat('y').length && !flat('o').length);
  // fade: the brightest band is nearest the centre, the dimmest at the rim.
  const faded = bands({ fade: 0.75 }), far = list => list.reduce((sum, [x, y]) => sum + Math.sqrt(x * x + y * y), 0) / list.length;
  assert.ok(far(faded('W')) < far(faded('y')) && far(faded('y')) < far(faded('o')), `${far(faded('W'))} ${far(faded('y'))} ${far(faded('o'))}`);
  // soft: the brightest band lies along the axis (here to the right: small |y|), the dimmer ones toward the sides.
  const soft = bands({ soft: 1 }), off = list => list.reduce((sum, [x, y]) => sum + Math.abs(Math.atan2(y, x)), 0) / list.length;
  assert.ok(soft('W').length && off(soft('W')) < off(soft('y')) && off(soft('y')) < off(soft('o')));
  // tail: brightest at the second angle (60, below the axis), dimmest at the first (above it).
  const tailed = bands({ tail: 1 }), turn = list => list.reduce((sum, [x, y]) => sum + Math.atan2(y, x), 0) / list.length;
  assert.ok(turn(tailed('W')) > turn(tailed('y')) && turn(tailed('y')) > turn(tailed('o')));
  const other = bands({ tail: -1 });
  assert.ok(turn(other('W')) < turn(other('o')));
});

test('a sector spanning a loop comes back onto itself by a whole turn or the turn between two copies, and is told when it does not', () => {
  const loop = layer => compileEffects(source({ frames: 8, loop: true, looks: { flat: { colors: ['W'], thresholds: [0.05] } }, layers: [{ kind: 'sector', look: 'flat', at: [24, 24], radius: 12, ...layer }] }));
  // Four blades turned a quarter round, and one wedge turned once round, both steadily: no jump at the loop point.
  for (const layer of [{ arc: [-20, 20], repeat: 4, spin: 90 }, { arc: [0, 60], spin: 360 }, { arc: [0, 60], spin: -360 }]) {
    const { recipe, warnings } = loop(layer), { inside, seam } = changes(recipe);
    assert.equal(warnings, undefined, JSON.stringify(layer));
    assert.ok(inside.every(n => n > 0) && seam <= Math.max(...inside), `${JSON.stringify(layer)}: seam ${seam}, inside ${inside}`);
  }
  // A turn that stops short, or a wedge that ends wider than it began, jumps: the compile says which layer and why.
  for (const layer of [{ arc: [-20, 20], repeat: 4, spin: 60 }, { arc: [0, [60, 120]] }]) assert.match(loop(layer).warnings.join(' '), /layers\[0\]: this sector spans the loop, so its arc and spin must bring the wedge back onto itself/);
});

test('a turned sector keeps its wedge, and a mirror runs it the other way round', () => {
  const copies = compileEffects(source({ frames: 4, turn: { angles: [0, 90], mirror: true }, looks: { flat: { colors: ['W'], thresholds: [0.05] } }, layers: [{ kind: 'sector', look: 'flat', at: [24, 24], radius: 12, arc: [0, 60], spin: [0, 30], ease: 'linear' }] })).recipe;
  const of = (name, frame) => { const grid = gridOf(copies.frames.find(each => each.name === `${name}-${frame}`)); return grid.rows.flatMap((row, j) => [...row].flatMap((key, i) => (key === '.' ? [] : [[grid.x + i - 24, grid.y + j - 24]]))); };
  const mean = list => [list.reduce((sum, p) => sum + p[0], 0) / list.length, list.reduce((sum, p) => sum + p[1], 0) / list.length];
  // As drawn it points right and down; turned a quarter it points down and left; mirrored, left and down.
  const [x, y] = mean(of('hit-0', 0)), [tx, ty] = mean(of('hit-90', 0)), [mx, my] = mean(of('hit-0-mirror', 0));
  assert.ok(x > 3 && y > 2 && tx < -2 && ty > 3 && mx < -3 && my > 2, `${[x, y, tx, ty, mx, my]}`);
  assert.ok(Math.abs(mx + x) < 1 && Math.abs(my - y) < 1);
  // Its spin runs the other way too: clockwise as drawn (the wedge sinks), anticlockwise in the mirror (still sinking, on the left).
  assert.ok(mean(of('hit-0', 3))[1] > y && mean(of('hit-0-mirror', 3))[1] > my && mean(of('hit-0-mirror', 3))[0] > mx - 3);
  // A tail dims the wedge back from its second angle. In the mirror that edge is its first, and is still the bright
  // one: the bright band of the mirrored copy is the mirror image of the drawn copy's.
  const tailed = compileEffects(source({ frames: 4, turn: { angles: [0], mirror: true }, looks: { two: { colors: ['b', 'W'], thresholds: [0.05, 0.6] } }, layers: [{ kind: 'sector', look: 'two', at: [24, 24], radius: 14, arc: [0, 60], tail: 1 }] })).recipe;
  const bright = name => { const grid = gridOf(tailed.frames.find(each => each.name === `${name}-0`)); return mean(grid.rows.flatMap((row, j) => [...row].flatMap((key, i) => (key === 'W' ? [[grid.x + i - 24, grid.y + j - 24]] : [])))); };
  const [bx, by] = bright('hit-0'), [nx, ny] = bright('hit-0-mirror');
  assert.ok(bx > 2 && by > 4 && Math.abs(nx + bx) < 1 && Math.abs(ny - by) < 1, `${[bx, by, nx, ny]}`);
  // With a width, what lies past the wedge's angles is drawn as its axis is, for a tail as for the rest: a hand of
  // one colour, not a bright bar with a dim core.
  const hand = compileEffects(source({ frames: 4, looks: { two: { colors: ['b', 'W'], thresholds: [0.05, 0.6] } }, layers: [{ kind: 'sector', look: 'two', at: [24, 24], radius: 14, arc: [-1, 1], width: 3, tail: 0.6 }] })).recipe;
  const keys = new Set(gridOf(hand.frames[0]).rows.flatMap(row => [...row]).filter(key => key !== '.'));
  assert.deepEqual([...keys], ['W']);
});

// ---- Auras: a continuous glow hugging a sprite ---------------------------------------------------------------------------
test('an aura hugs its whole sprite in one piece, reaches further up than down, and loops without a jump', () => {
  const glow = (layer, effect = {}) => compileEffects(source({ layers: [{ ...LAYERS.aura, ...layer }], ...effect }, { symbols: MAN })).recipe;
  const still = cells(gridOf(glow({ noise: 0 }).frames[0])), at = new Set(still.map(c => `${c.x},${c.y}`));
  // Every pixel of the sprite (top-left at [20, 24]) is covered, and the glow is one piece around it.
  MAN.man.forEach((row, j) => [...row].forEach((char, i) => { if (char !== '.') assert.ok(at.has(`${20 + i},${24 + j}`), `sprite pixel ${i},${j}`); }));
  assert.equal(pieces(gridOf(glow({ noise: 0 }).frames[0])), 1);
  // With rise 2, it reaches about twice as far above the head as below the feet or beside the body.
  const ys = still.map(c => c.y), xs = still.map(c => c.x), above = 24 - Math.min(...ys), below = Math.max(...ys) - 35, beside = 20 - Math.min(...xs);
  assert.ok(above >= 2 * below - 1 && above > beside + 2, `above ${above}, below ${below}, beside ${beside}`);
  // Noise licks the edge up and down over the frames; in a loop it rises through the loop point without a jump.
  const loop = changes(glow({ noise: 0.8 }, { frames: 12, loop: true }));
  assert.ok(Math.min(...loop.inside) > 0 && loop.seam <= Math.max(...loop.inside), `seam ${loop.seam}, inside ${loop.inside}`);
  const wrong = layer => { try { glow(layer); } catch (error) { return `${error.path}: ${error.message}`; } return 'compiled'; };
  assert.match(wrong({ symbol: 'ghost' }), /layers\[0\]\.symbol: .*none named "ghost"/);
  assert.match(wrong({ symbol: undefined }), /layers\[0\]\.symbol: a aura layer needs symbol/);
  assert.match(wrong({ squash: [1, 0.5] }), /layers\[0\]: unknown or null field squash|squash/);
});

// ---- Keyed noise and blob sizes --------------------------------------------------------------------------------------------
test('keyed noise lets one layer stand solid and then shatter, and blob sizes vary puff by puff', () => {
  const disc = noise => compileEffects(source({ frames: 6, layers: [{ kind: 'burst', look: 'warm', at: [24, 24], radius: 12, noise, power: [1.3, 0.5] }] })).recipe.frames;
  const solid = disc(0), keyed = disc([0, 0.9]);
  // The first frame matches the solid disc; by the last the keyed one has broken into pieces the solid one has not.
  assert.deepEqual(keyed[0], solid[0]);
  assert.ok(pieces(gridOf(keyed[5])) > pieces(gridOf(solid[5])), `${pieces(gridOf(keyed[5]))} pieces against ${pieces(gridOf(solid[5]))}`);
  // Keys that stay put are the plain number, pixel for pixel.
  assert.deepEqual(disc([0.6, 0.6]), disc(0.6));
  const puffs = size => compileEffects(source({ frames: 1, looks: { cool: water }, emitters: [{ at: [24, 24], ring: { radius: 14, even: true }, burst: 6, life: 2, blob: { radius: 4, size } }] })).recipe.frames[0];
  // Even spacing, so only size tells the puffs apart: with a range their areas differ, with the default they match.
  const areas = frame => { const g = gridOf(frame), all = cells(g); return [0, 60, 120, 180, 240, 300].map(a => all.filter(c => Math.hypot(c.x - (24 + 14 * Math.cos(a * Math.PI / 180)), c.y - (24 + 14 * Math.sin(a * Math.PI / 180))) < 7).length); };
  assert.equal(new Set(areas(puffs(undefined))).size <= 2, true);
  assert.ok(new Set(areas(puffs([0.5, 1.5]))).size >= 4, JSON.stringify(areas(puffs([0.5, 1.5]))));
  assert.deepEqual(puffs(1), puffs(undefined));
});

test('a stream with fade dims toward the far end of its curve, and without it draws as before', () => {
  const tail = fade => gridOf(compileEffects(source({ frames: 1, layers: [{ kind: 'stream', look: 'warm', at: [6, 24], through: [[42, 24]], width: 8, taper: [1, 0.2], ...(fade !== undefined && { fade }) }] })).recipe.frames[0]);
  const bright = grid => cells(grid).filter(c => c.key === 'W');
  // Faded, the white core stops short of the far end, and the far tip is no longer drawn white.
  const plain = bright(tail()), faded = bright(tail(0.8));
  assert.ok(Math.max(...faded.map(c => c.x)) < Math.max(...plain.map(c => c.x)) - 8, `${Math.max(...faded.map(c => c.x))} against ${Math.max(...plain.map(c => c.x))}`);
  assert.deepEqual(tail(0), tail());
});

test('a look\'s reach sizes its lit and shade bands: shorter keeps a small drop\'s highlight to a thin rim', () => {
  const drop = reach => cells(gridOf(compileEffects(source({ frames: 1, looks: { cool: { ...water, ...(reach !== undefined && { reach }) } }, layers: [{ kind: 'burst', look: 'cool', at: [24, 24], radius: 5, noise: 0 }] })).recipe.frames[0])).filter(c => c.key === 'W').length;
  assert.ok(drop(1) < drop(2) && drop(2) < drop(4), `${drop(1)} ${drop(2)} ${drop(4)}`);
  assert.equal(drop(2), drop());
  assert.throws(() => compileEffects(source({ frames: 1, looks: { cool: { colors: ['b'], thresholds: [0.2], reach: 1 } }, layers: [{ kind: 'burst', look: 'cool', at: [24, 24], radius: 5 }] })), /reach sizes the lit and shade bands/);
});

test('a keyed squash changes over the window, and steady keys draw as the plain pair', () => {
  const pool = squash => compileEffects(source({ frames: 4, layers: [{ kind: 'burst', look: 'warm', at: [24, 24], radius: 12, noise: 0, squash, ease: 'linear' }] })).recipe.frames.map(frame => gridOf(frame).rows.length);
  const rounding = pool([[1, 0.25], [1, 1]]);
  assert.ok(rounding.every((rows, k) => !k || rows > rounding[k - 1]), `${rounding}`);
  assert.deepEqual(pool([[1, 0.5], [1, 0.5]]), pool([1, 0.5]));
  assert.throws(() => pool([[1, 0.5]]), /squash: expected \[x, y\], or 2–8 of them/);
});

test('flowing noise moves a layer\'s grain over the window, seamlessly in a loop, and without flow nothing changes', () => {
  const beam = (flow, effect = {}) => compileEffects(source({ frames: 8, ...effect, layers: [{ kind: 'beam', look: 'cool', at: [4, 24], to: [44, 24], width: 10, wobble: 0, noise: 0.7, scale: 3, ...(flow && { flow }) }] })).recipe;
  // Still grain draws the same frame every time; flowing grain changes from frame to frame.
  const still = changes(beam(undefined, { loop: true })), moving = changes(beam([16, 0], { loop: true }));
  assert.ok(still.inside.every(n => n === 0) && moving.inside.every(n => n > 0), `${still.inside} / ${moving.inside}`);
  assert.ok(moving.seam <= Math.max(...moving.inside), `seam ${moving.seam}, inside ${moving.inside}`);
  assert.throws(() => compileEffects(source({ frames: 2, layers: [{ kind: 'beam', look: 'cool', at: [4, 24], to: [44, 24], flow: [4, 0] }] })), /flow moves the noise; give the layer noise too/);
});

test('an aura can hug a ring or a disc instead of a sprite, rising from it', () => {
  const glow = (layer, symbols) => gridOf(compileEffects(source({ frames: 1, layers: [{ kind: 'aura', look: 'warm', at: [24, 32], width: 4, rise: 3, noise: 0, ...layer }] }, symbols ? { symbols } : {})).recipe.frames[0]);
  const ring = glow({ around: [14, 4] }), all = cells(ring);
  // Centred on at, reaching about rise times as far above the ring as below it, in one piece.
  assert.ok(Math.abs((Math.min(...all.map(c => c.x)) + Math.max(...all.map(c => c.x))) / 2 - 24) <= 1);
  assert.ok(32 - 4 - Math.min(...all.map(c => c.y)) > 2 * (Math.max(...all.map(c => c.y)) - 32 - 4));
  assert.equal(pieces(ring), 1);
  // A ring and the same ellipse drawn as a symbol hug alike; a disc fills its middle.
  const rows = []; for (let y = -4; y <= 4; y++) { let row = ''; for (let x = -14; x <= 14; x++) { const inside = (a, b) => (a / 14.5) ** 2 + (b / 4.5) ** 2 <= 1; row += inside(x, y) && (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) ? 'y' : '.'; } rows.push(row); }
  assert.deepEqual(glow({ symbol: 'ring', at: [10, 28] }, { ring: rows }), ring);
  assert.ok(cells(glow({ around: [14, 4], disc: true })).length >= all.length);
  assert.throws(() => glow({ around: [14, 4], symbol: 'ring' }, { ring: rows }), /an aura hugs a symbol or an ellipse \(around\), not both/);
});

test('a look with front: true draws over the symbol particles, and without it nothing changes', () => {
  const smoke = front => compileEffects(source({ frames: 1,
    looks: { cloud: { colors: ['g'], thresholds: [0.3], ...(front !== undefined && { front }) } },
    emitters: [{ at: [24, 24], burst: 6, shapes: ['spark'], speed: 0, life: 4 }],
    layers: [{ kind: 'burst', look: 'cloud', at: [24, 24], radius: 8, noise: 0 }] }, { symbols: { spark: ['W'] } })).recipe.frames[0].ops;
  const kinds = ops => ops.map(op => op.op);
  const under = smoke(undefined), over = smoke(true);
  assert.deepEqual(smoke(false), under);
  // Under: the cloud's grid comes first and the sparks after it; over: the sparks first, the cloud's grid last.
  assert.equal(kinds(under)[0], 'grid');
  assert.equal(kinds(over).at(-1), 'grid');
  assert.deepEqual(under.find(op => op.op === 'grid'), over.find(op => op.op === 'grid'));
  assert.throws(() => smoke('yes'), /looks\.cloud\.front: expected true or false/);
});

test('keyed drift carries a layer along a curve, and a plain drift moves as before', () => {
  const orb = (drift, effect = {}) => compileEffects(source({ frames: 5, ...effect, layers: [{ kind: 'burst', look: 'warm', at: [8, 24], radius: 3, noise: 0, ease: 'linear', drift }] })).recipe;
  const centres = recipe => recipe.frames.map(frame => { const all = cells(gridOf(frame)); return [Math.round(all.reduce((a, c) => a + c.x, 0) / all.length), Math.round(all.reduce((a, c) => a + c.y, 0) / all.length)]; });
  assert.deepEqual(orb([[0, 0], [32, 0]]), orb([32, 0]));
  // Up and over, through the keys: frame k sits at progress k / 5 along them.
  const arc = centres(orb([[0, 0], [16, -16], [32, 0]]));
  assert.deepEqual(arc, [[8, 24], [15, 18], [21, 11], [27, 11], [34, 18]]);
  // A turned copy turns the keys.
  const turned = orb([[0, 0], [16, -16], [32, 0]], { turn: { angles: [180], about: [24, 24] } });
  centres(turned).forEach(([x, y], k) => assert.ok(Math.abs(48 - x - arc[k][0]) <= 1 && Math.abs(48 - y - arc[k][1]) <= 1, String(centres(turned))));
});

test('blob power cools a drop through its look\'s bands over its life, and without it drops draw as before', () => {
  const ember = power => compileEffects(source({ frames: 6, emitters: [{ at: [24, 24], burst: 1, speed: 0, life: 6, blob: { look: 'warm', radius: 4, ...(power !== undefined && { power }) } }] })).recipe;
  const brightest = frame => { const g = gridOf(frame); return ['W', 'y', 'o'].find(key => cells(g).some(c => c.key === key)) ?? null; };
  assert.deepEqual(ember(1), ember(undefined));
  // Steady, the drop's middle stays white; cooling, it steps down to yellow and then orange before it goes.
  assert.ok(ember(undefined).frames.every(frame => brightest(frame) === 'W'));
  const cooling = ember([1, 0.3]).frames.map(brightest);
  assert.equal(cooling[0], 'W');
  assert.ok(cooling.includes('y') && cooling.at(-1) === 'o', String(cooling));
});

test('a ring with boil churns its breaks over the window, seamlessly in a loop, and without boil nothing changes', () => {
  const shield = (boil, effect = {}) => compileEffects(source({ frames: 8, loop: true, ...effect, layers: [{ kind: 'ring', look: 'cool', at: [24, 24], radius: 14, width: 4, noise: 0.6, ...(boil !== undefined && { boil }) }] })).recipe;
  const still = changes(shield(undefined)), churning = changes(shield(10));
  assert.deepEqual(shield(0), shield(undefined));
  assert.ok(still.inside.every(n => n === 0) && churning.inside.every(n => n > 0), `${still.inside} / ${churning.inside}`);
  assert.ok(churning.seam <= Math.max(...churning.inside), `seam ${churning.seam}, inside ${churning.inside}`);
  assert.throws(() => compileEffects(source({ frames: 2, layers: [{ kind: 'ring', look: 'cool', at: [24, 24], radius: 8, boil: 4 }] })), /boil moves the noise; give the ring noise too/);
});

test('a look with a halo glows on the empty pixels round it, dithered, and without one nothing changes', () => {
  const orb = (halo, outline) => gridOf(compileEffects(source({ frames: 1, looks: { glow: { colors: ['y', 'W'], thresholds: [0.3, 0.7], ...(outline && { outline }), ...(halo !== undefined && { halo }) } },
    layers: [{ kind: 'burst', look: 'glow', at: [24, 24], radius: 6, noise: 0 }] })).recipe.frames[0]);
  const plain = cells(orb(undefined)), keys = grid => cells(grid).map(c => c.key);
  const thin = cells(orb({ color: 'o' })), soft = cells(orb({ color: 'o', width: 2 })), solid = cells(orb({ color: 'o', width: 2, dither: false }));
  const glow = list => list.filter(c => c.key === 'o');
  // The glow adds only its own colour, outside the orb: one pixel wide it is solid; from two, dithered, every other pixel.
  assert.deepEqual(soft.filter(c => c.key !== 'o'), plain);
  assert.ok(glow(soft).every(c => (c.x + c.y) % 2 === 0) && glow(solid).length > 1.6 * glow(soft).length, `${glow(soft).length} / ${glow(solid).length}`);
  assert.ok(glow(thin).length > 0 && glow(thin).every(c => !plain.some(p => p.x === c.x && p.y === c.y)));
  // Beyond an outline, not in its place.
  assert.ok(keys(orb({ color: 'o', dither: false }, 'k')).filter(k => k === 'k').length === keys(orb(undefined, 'k')).filter(k => k === 'k').length);
  assert.throws(() => orb({ width: 2 }), /name the palette key the glow is drawn in/);
});

test('curve smooths keyed drift through its keys, and needs three or more of them', () => {
  const orb = curve => compileEffects(source({ frames: 8, layers: [{ kind: 'burst', look: 'warm', at: [8, 30], radius: 2, noise: 0, ease: 'linear', drift: [[0, 0], [16, -20], [32, 0]], ...(curve !== undefined && { curve }) }] })).recipe;
  const tops = recipe => recipe.frames.map(frame => Math.min(...cells(gridOf(frame)).map(c => c.y)));
  assert.deepEqual(orb(false), orb(undefined));
  const straight = tops(orb(undefined)), curved = tops(orb(true));
  // The same start and peak (frame 4 is halfway), higher between them.
  assert.equal(curved[0], straight[0]);
  assert.equal(curved[4], straight[4]);
  assert.ok(curved.every((y, k) => y <= straight[k]) && curved.some((y, k) => y < straight[k]), `${curved} / ${straight}`);
  assert.throws(() => compileEffects(source({ frames: 2, layers: [{ kind: 'burst', look: 'warm', at: [8, 30], radius: 2, drift: [4, 0], curve: true }] })), /give three or more points/);
});

test('a layer with a path moves through absolute points at a steady speed', () => {
  const orb = layer => compileEffects(source({ frames: 6, layers: [{ kind: 'burst', look: 'warm', radius: 3, noise: 0, ease: 'linear', ...layer }] })).recipe.frames;
  // With equal legs a steady speed is the same as one key per point.
  assert.deepEqual(orb({ path: [[8, 30], [24, 10], [40, 30]] }), orb({ at: [8, 30], drift: [[0, 0], [16, -20], [32, 0]] }));
  // With unequal legs a steady speed keeps even steps.
  const centreX = frame => { const all = cells(gridOf(frame)); return Math.round(all.reduce((a, c) => a + c.x, 0) / all.length); };
  const uneven = orb({ path: [[4, 30], [8, 30], [44, 30]] }).map(centreX), keyed = orb({ at: [4, 30], drift: [[0, 0], [4, 0], [40, 0]] }).map(centreX);
  assert.ok(uneven.slice(1).every((x, k) => x - uneven[k] >= 6 && x - uneven[k] <= 7), String(uneven));
  // One key per point gives the short leg as long as the long one, so halfway the keyed layer lags far behind.
  assert.ok(uneven[3] > keyed[3] + 4,`${keyed} / ${uneven}`);
  assert.notDeepEqual(orb({ path: [[8, 30], [24, 10], [40, 30]], curve: true }), orb({ path: [[8, 30], [24, 10], [40, 30]] }));
  assert.throws(() => orb({ at: [8, 30], path: [[8, 30], [40, 30]] }), /leave at and drift out/);
  assert.throws(() => orb({ path: [[8, 30], [40, 30]], curve: true }), /give three or more points/);
});

test('review fixes: a stream curves its drift only when asked, curve: false is always allowed, and layer paths take 16 points', () => {
  const stream = curve => compileEffects(source({ frames: 6, layers: [{ kind: 'stream', look: 'cool', at: [6, 30], through: [[16, 24]], width: 3, ease: 'linear', drift: [[0, 0], [10, -14], [20, 0]], ...(curve !== undefined && { curve }) }] })).recipe;
  assert.notDeepEqual(stream(true).frames, stream(undefined).frames);
  assert.deepEqual(stream(false), stream(undefined));
  assert.doesNotThrow(() => compileEffects(source({ frames: 2, layers: [{ kind: 'ring', look: 'cool', at: [24, 24], radius: 6, drift: [4, 0], curve: false }] })));
  const long = Array.from({ length: 12 }, (_, i) => [4 + i * 3, 24 + (i % 2) * 4]);
  assert.doesNotThrow(() => compileEffects(source({ frames: 12, layers: [{ kind: 'burst', look: 'warm', radius: 2, noise: 0, path: long }] })));
});
