// Measure the raster independently of its renderer. Counting cells alone
// cannot detect a thin patch, a sliding joint or a flickering highlight.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compilePoses } from '../src/authoring.js';
import { rasterizeBone, rasterizeMass, boneEnd, sinDeg, cosDeg } from '../src/craft.js';
import { analyzeProject, renderProject } from '../src/core.js';

const ramp = ['a', 'b', 'c', 'd'];
const limb = (width, length = 5) => ({ length, width, base: 1, caps: ['round', 'round'] });
const geometry = p => [p.pivot, p.end, p.width, p.height, p.fill, p.outlineMask];

test('relighting cannot change the mask, even when fill and outline share a palette key', () => {
  for (const outline of [null, 'selective', 'b', 'k']) {
    for (const profile of [[2, 2], [2, 1], [3, 2], [1, 5], [6, 1, 6], null]) {
      const draw = (angle, light) => profile
        ? rasterizeBone({ ...limb(profile), outline, caps: ['socket', 'round'] }, { ramp, angle, light })
        : rasterizeMass({ size: [7, 5], base: 1, outline }, { ramp, angle, light });
      for (let angle = 0; angle < 360; angle += 9)
        assert.deepEqual(geometry(draw(angle, 225)), geometry(draw(angle, 45)), `${outline}, ${profile}, ${angle}°`);
    }
  }
  const draw = light => rasterizeBone(limb([5, 5]), { ramp, angle: 23, light });
  assert.notDeepEqual(draw(225).rows, draw(45).rows);
});

test('a clean slope never pulls the endpoint off its rounded path through a turn or loop seam', () => {
  for (const length of [5, 16, 36, 55, 64]) {
    let last = boneEnd(length, 359);
    for (let angle = 0; angle < 360; angle++) {
      const p = boneEnd(length, angle);
      assert.deepEqual(p, boneEnd(length, angle, false));
      for (const k of [0, 1]) assert.ok(Math.abs(p[k] - last[k]) <= Math.ceil(length * 0.01746));
      last = p;
    }
  }
  const draw = angle => rasterizeBone(limb([5, 5], 36), { ramp, angle });
  const aligned = p => new Set(Array.from(p.fill, (v, i) => v
    ? [i % p.width - p.pivot[0], Math.floor(i / p.width) - p.pivot[1]].join() : null).filter(Boolean));
  const a = aligned(draw(337)), b = aligned(draw(338));
  assert.equal(a.size, 200);
  assert.equal(b.size, 200);
  assert.ok([...a].filter(i => !b.has(i)).length <= 20);
});

// A perpendicular ruler at fixed fractions of rest length. Sample each
// pixel square in 1/64-pixel increments, independent of cap area targets.
function thickness(p, along) {
  const [x, y] = p.pivot, dx = p.end[0] - x, dy = p.end[1] - y;
  const length = Math.sqrt(dx * dx + dy * dy);
  let count = 0;
  for (let j = -256; j < 256; j++) {
    const offset = (j + 0.5) / (64 * length);
    const col = Math.round(x + dx * along - dy * offset), row = Math.round(y + dy * along + dx * offset);
    if (col >= 0 && col < p.width && p.fill[row * p.width + col]) count++;
  }
  return count / 64;
}
test('rounded caps preserve the shaft across rotations, measured at 25 local cross-sections', () => {
  for (const width of [3, 5]) {
    const cuts = Array.from({ length: 25 }, () => []);
    for (let angle = 0; angle < 180; angle++) {
      const p = rasterizeBone(limb([width, width]), { ramp, angle });
      cuts.forEach((values, i) => values.push(thickness(p, (i + 8) / 40)));
    }
    const ranges = cuts.map(v => Math.max(...v) - Math.min(...v));
    assert.ok(ranges.reduce((s, n) => s + n) / cuts.length < 1.1);
  }
});

const spec = { version: 1, name: 'test', width: 64, height: 64, stableRims: true,
  palette: { k: '#171731', b: '#4283aa', c: '#98cecc', l: '#ffffff' } };
const polygon = (color, ...points) => ({ op: 'polygon', color, points });
const box = (color, x, y, u, v) => polygon(color, [x,y], [u,y], [u,v], [x,v]);
const rgb = (frame, x, y) => frame.data[4 * (64 * y + x)];

test('a moving cel keeps its contour through narrow poses, palette changes and the loop seam', () => {
  const symbols = {};
  const frames = [8, 18, 7, 6, 17, 8].map((h, i) => {
    const name = 'cel' + i, ink = i < 3 ? 'k' : 'b';
    symbols[name] = Array.from({ length: h }, (_, y) => {
      const row = Array.from({ length: 24 }, (_, x) =>
        !y || y === h - 1 || !x || x === 23 ? ink : 'c');
      if (!y) {
        row[5 + i] = 'c'; // pale fill on the contour
        row[18] = 'l'; // intentional glint
      }
      if (y === 2) row[0] = 'c';
      return row.join('') + (y === 2 ? '...d' : '....');
    });
    return { name, layers: [{ name: 'shell', x: i, ops: [{ op: 'stamp', symbol: name, x: 2, y: 3 }] }] };
  });
  const input = { ...spec, palette: { ...spec.palette, d: '#613767' }, stableMotion: true, symbols, frames };
  const original = renderProject({ ...input, stableRims: false });
  const result = renderProject(input, { depth: true, widths: true });
  for (const [i, f] of result.frames.entries()) {
    const x = 2 + i, ink = i < 3 ? 23 : 66;
    assert.equal(rgb(original.frames[i], x + 5 + i, 3), 152);
    for (let j = 0; j < 24; j++) assert.equal(rgb(f, x + j, 3), j === 18 ? 255 : ink);
    assert.equal(rgb(f, x, 5), ink);
    assert.equal(rgb(f, x + 1, 5), 152);
    assert.equal(rgb(f, x + 27, 5), 97, 'detached dot');
    assert.equal(f.depth.layers[0].data[4 * (5 + i)], ink);
    const sample = result.inkSamples[i].get('shell');
    assert.equal(sample.rim, sample.edge - 2, 'only the glint and the detached dot differ');
    assert.equal(sample.doubled, 0);
    assert.deepEqual(f.data.filter((_, j) => j % 4 === 3), original.frames[i].data.filter((_, j) => j % 4 === 3));
  }
});

test('changing static facings in separate clips do not make a moving cel', () => {
  const symbols = { left: ['kkkkkkkkkkkk','kcccccccccck','kcccccccccck','kcccccccccck','kcccccccccck','kkcckkkkkkkk'],
    right: ['kkkkkkkkkkkk','kcccccccccck','kcccccccccck','kcccccccccck','kcccccccccck','kkkkkkkkcckk'] };
  const frames = ['left','right','left','right'].map((symbol, i) => ({
    name: 'f' + i, layers: [{ name: 'body', ops: [{ op: 'stamp', symbol, x: 2 + i, y: 3 }] }]
  }));
  const animations = { walk: { frames: ['f0','f2'] }, turn: { frames: ['f1','f3'] } };
  const drawing = { ...spec, frames, symbols, animations };
  const matches = (s) => assert.deepEqual(renderProject(s).frames, renderProject({ ...s, stableRims: false }).frames);
  matches(drawing);
  matches({ ...drawing, animations: {} });
  const shared = { ...animations, cross: { frames: ['f2','f3'] } };
  const result = renderProject({ ...drawing, animations: shared });
  assert.equal(rgb(result.frames[0], 4, 8), 23);
  assert.deepEqual(renderProject({ ...drawing, animations: { cross: shared.cross, ...animations } }).frames, result.frames);
});

test('bright interior paint can meet a closed rim without opening it or outlining an uninked hole', () => {
  const frames = [0, 1, 2].map((i) => ({
    name: 'f' + i,
    layers: [{ name: 'wing', ops: [
      box('k', 4, 5, 34, 23), box('c', 5, 6, 33, 22),
      box('c', 9 + i, 5, 12 + i, 9),
      { op: 'pixel', color: 'l', x: 18, y: 5 },
      { op: 'pixel', color: 'b', x: 42, y: 13 },
      { op: 'clear', x: 22, y: 12, w: 2, h: 2 }
    ] }]
  }));
  for (const f of renderProject({ ...spec, frames }).frames) {
    for (let x = 5; x < 34; x++) assert.equal(rgb(f, x, 5), x === 18 ? 255 : 23);
    assert.equal(rgb(f, 42, 13), 66);
    assert.equal(rgb(f, 21, 12), 152);
    assert.equal(rgb(f, 22, 12), 0);
  }
});

test('a lit diagonal keeps its highlight when a step exposes an inked side', () => {
  const frames = [0, 1, 0].map((dy, i) => ({
    name: 'f' + i,
    layers: [{ name: 'wing', ops: [
      polygon('k', [4, 6], [48, 18 + dy], [48, 57], [4, 57]),
      polygon('b', [5, 6], [47, 18 + dy], [47, 56], [5, 56]),
      { op: 'line', x: 4, y: 6, x2: 48, y2: 18 + dy, color: 'b' },
      { op: 'pixel', x: 10, y: 40, color: 'l' }
    ] }]
  }));
  const p = renderProject({ ...spec, frames }, { widths: true });
  for (const f of p.frames) {
    for (let x = 8; x <= 44; x++) {
      let y = 0;
      while (y < 64 && !rgb(f, x, y)) y++;
      assert.equal(rgb(f, x, y), 66, `${f.name} at ${x}, ${y}`);
    }
    assert.equal(rgb(f, 48, 30), 23);
  }
});

function stroke(branches, mirror = false) {
  const source = { ...spec, format: 'pixelforge-poses', stroke: {
    name: 'wave', frames: 4, duration: 80, drive: [[0, 0], [1, 1], [2, 0], [3, -1]], mirror, branches
  } };
  return renderProject(compilePoses(source).recipe);
}
test('painted lines follow the unrounded slope in both directions', () => {
  for (const angle of [7, 17, 23, -19]) {
    const points = [[8, 32], [54, 32]];
    const draw = path => stroke([{ name: 'stripe', spine: points, bias: [angle, angle],
      paint: [{ op: 'line', points: path, color: 'c' }] }]).frames[0];
    const f = draw(points);
    assert.deepEqual(f.data, draw([...points].reverse()).data);
    for (let x = 9; x < 50; x++) {
      const y = Math.round(32 + (x - 8) * sinDeg(angle) / cosDeg(angle));
      assert.equal(rgb(f, x, y), 152, `${angle}° at ${x}, ${y}`);
      assert.equal(rgb(f, x, y - 1) + rgb(f, x, y + 1), 0);
    }
  }
});

test('the skin resolves single-cell bumps and dents but preserves a marked point', () => {
  const b = { name: 'strip', spine: [[8, 30], [45, 30]],
    paint: [polygon('k', [5,20], [12,20], [13,19], [14,20], [32,20], [33,21], [34,20], [48,20], [48,40], [5,40]),
      box('b', 6, 22, 47, 39)] };
  const f = stroke([b]).frames[0];
  for (let x = 6; x <= 47; x++) {
    assert.equal(rgb(f, x, 19), 0);
    assert.equal(rgb(f, x, 20), 23);
  }
  const marked = stroke([{ ...b, points: { point: [13,19] } }]).frames[0];
  assert.equal(rgb(marked, 13, 19), 23);
});

test('a painted joint has one shared skin with no inner border, in either drawing order', () => {
  const a = { name: 'a', spine: [[8, 30], [30, 30]],
    paint: [box('k', 6, 23, 33, 37), box('b', 7, 24, 32, 36)] };
  const b = { name: 'b', parent: 'a', spine: [[30, 30], [53, 30]],
    paint: [box('k', 27, 23, 55, 37), box('c', 28, 24, 54, 36), { op: 'pixel', color: 'l', points: [[58, 30]] }] };
  for (const pair of [[a, b], [b, a]]) {
    const f = stroke(pair).frames[0];
    for (let x = 7; x <= 54; x++) {
      assert.notEqual(rgb(f, x, 30), 23, `inside at ${x}`);
      assert.equal(rgb(f, x, 23), 23);
    }
    assert.equal(rgb(f, 30, 30), pair[1] === a ? 66 : 152);
    assert.equal(rgb(f, 58, 30), 255);
  }
});

test('a deformed painted skin keeps its shape under nested accents, including a mirrored bend', () => {
  const base = { name: 'leaf', spine: [[8,32],[30,32],[52,32]], swing: [0, 24, 52],
    paint: [box('k', 6, 24, 55, 40), box('b', 7, 25, 54, 39)] };
  const detail = { ...base, paint: [...base.paint,
    { op: 'line', color: 'c', points: [[6,24],[17,24],[28,24],[44,24],[55,24]] }] };
  const ref = stroke([base]), full = stroke([detail]), flip = stroke([detail], true);
  let bright = 0;
  for (const [i, f] of full.frames.entries()) {
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      assert.equal(Boolean(rgb(f, x, y)), Boolean(rgb(ref.frames[i], x, y)));
      assert.equal(rgb(f, x, y), rgb(flip.frames[i], 63-x, y));
      if (rgb(f, x, y) === 152) bright++;
    }
  }
  assert.ok(bright > 40);
  assert.notDeepEqual(full.frames[1].data, full.frames[3].data);
});

test('local width and one-cell reversals surface even when overall area and mean stay equal', () => {
  const compare = (a, b) => {
    const frames = [a, b].map((ops, i) => ({ name: 'f'+i, layers: [{ name: 'arm', ops }] }));
    const animations = { turn: { frames: ['f0', 'f1'], loop: false } };
    return analyzeProject(renderProject({ ...spec, frames, animations }, { widths: true })).widths?.[0];
  };
  const shape = (a,b) => [box('b', 10, 20, 25, 20+a), box('b', 26, 20, 41, 20+b)];
  const row = compare(shape(3, 6), shape(6, 3));
  assert.equal(row.meanSpan[0], row.meanSpan[1]);
  assert.equal(row.area[0], row.area[1]);
  assert.deepEqual(row.local.meanSpan, [4, 7]);
  assert.equal(compare(shape(3, 6), shape(3, 6).map(op => ({ ...op, points: op.points.map(([x, y]) => [x+2,y+3]) }))), undefined);
  const bar = [box('b', 10, 20, 41, 27)];
  const tooth = compare(bar, [...bar, { op: 'pixel', x: 17, y: 19, color: 'b' }]);
  assert.deepEqual(tooth.reversals, [0, 1]);
});

test('moving sprite fixtures keep identical silhouettes under opposite lighting', async () => {
  for (const name of ['hero', 'fox', 'knight', 'hero-sword']) {
    const source = JSON.parse(await readFile(new URL(`../examples/${name}.poses.json`, import.meta.url)));
    const draw = light => renderProject(compilePoses({ ...source, stableRims: true, light }).recipe);
    const light = source.light ?? 225, a = draw(light), b = draw((light + 180) % 360);
    for (const [i, f] of a.frames.entries()) {
      const mask = frame => frame.data.filter((_, k) => k % 4 === 3);
      assert.deepEqual(mask(f), mask(b.frames[i]), name + '/' + f.name);
    }
  }
});
