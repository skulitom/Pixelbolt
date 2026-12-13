import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { renderProject, analyzeProject, briefDiagnostics } from '../src/core.js';
import { compilePoses } from '../src/authoring.js';
import { rasterizeBone } from '../src/craft.js';
import { renderAction } from '../src/actions.js';
import { pixelWidth } from '../src/review-player.js';

const palette = { k: '#181830', f: '#80b4bc', l: '#ffffff' };
const spec = { version: 1, name: 'band', width: 64, height: 64, palette };
const body = (ops, stableRims = true) =>
  renderProject({ ...spec, stableRims, frames: [{ name: 'a', ops }] }).frames[0].data;
const at = (d, x, y) => (d[4 * (y * 64 + x) + 3] ? (d[4 * (y * 64 + x)] === 24 ? 'k' : 'f') : '.');
const cut = (d, vertical = false) =>
  Array.from({ length: 64 }, (_, i) => (vertical ? at(d, i, 30) : at(d, 30, i)))
    .join('')
    .replaceAll('.', '');
const bone = (width, angle, outline, length = 40) =>
  rasterizeBone(
    {
      length,
      width: [width, width],
      base: 1,
      caps: ['round', 'round'],
      outline
    },
    { angle, ramp: ['f', 'f', 'l'] }
  );
function ribbon(width, end, outline) {
  const { recipe } = compilePoses({
    ...spec,
    format: 'pixelforge-poses',
    stroke: {
      name: 'flow',
      frames: 2,
      duration: 80,
      drive: [[0, 0]],
      outline,
      branches: [{ name: 'strip', spine: [[10, 10], end], widths: [width, width], fill: 'f' }]
    }
  });
  return renderProject(recipe).frames[0].data;
}

test('ribbon and bone widths count fill cells on both axes, including with an exterior outline', () => {
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8])
    for (const outline of [undefined, 'k']) {
      for (const [degrees, end] of [
        [0, [50, 10]],
        [90, [10, 50]],
        [45, [50, 50]]
      ]) {
        const part = bone(n, degrees, outline, degrees === 45 ? 57 : 40);
        const grid = body([{ op: 'grid', x: 10 - part.pivot[0], y: 10 - part.pivot[1], rows: part.rows }]);
        const a = cut(grid, degrees === 90),
          b = cut(ribbon(n, end, outline), degrees === 90);
        assert.equal(a, b, `${n}px at ${degrees} degrees, outline ${outline}`);
        const frame = outline ?? '';
        if (degrees !== 45) assert.equal(a, frame + 'f'.repeat(n) + frame);
        else assert.ok(Math.abs(a.replaceAll('k', '').length / Math.SQRT2 - n) <= 1 / Math.SQRT2);
      }
    }
});

test('a taper has no discontinuity as the width crosses from three to two cells', () => {
  for (const [length, target] of [[3, 13], [4, 15], [5, 18], [6, 20]]) {
    const limb = { length, width: [3, 2], base: 1, caps: ['socket', 'round'], outline: 'k' };
    for (let angle = 0; angle < 360; angle++) {
      const part = rasterizeBone(limb, { angle, ramp: ['a', 'b', 'c'] });
      assert.equal(part.fill.reduce((a, b) => a + b), target, `${length} at ${angle} degrees`);
    }
  }
});

test('a short two-pixel limb retains its area around the circle even without a border', () => {
  for (let angle = 0; angle < 360; angle++) {
    const part = bone(2, angle, undefined, 4);
    assert.equal(
      part.fill.reduce((a, b) => a + b),
      8,
      String(angle)
    );
  }
});

test('reversed segments agree at ties and wider outlines approximate a round pen unless a kernel is explicit', () => {
  const a = { op: 'line', x: 4, y: 4, x2: 32, y2: 18, color: 'k' },
    b = { ...a, x: 32, y: 18, x2: 4, y2: 4 };
  assert.deepEqual(body([a]), body([b]));
  assert.deepEqual(body([a]), body([a, b]));
  assert.notDeepEqual(body([a], false), body([b], false));
  const shape = {
    op: 'polygon',
    color: 'f',
    points: [
      [8, 4],
      [52, 48],
      [52, 58],
      [8, 14]
    ]
  };
  for (const width of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const ring = { op: 'outline', color: 'k', width };
    const top = (extra) => cut(body([shape, { ...ring, ...extra }])).split('f')[0].length;
    assert.equal(top({}), Math.round(width * Math.SQRT2));
    assert.equal(top({ diagonal: false }), width);
    assert.equal(top({ diagonal: true }), 2 * width);
  }
});

const box = (x, y, u, v, color) => ({
  op: 'polygon',
  color,
  points: [
    [x, y],
    [u, y],
    [u, v],
    [x, v]
  ]
});
const painted = {
  ...spec,
  frames: [0, 1, 2].map((n) => ({
    name: 'p' + n,
    layers: [
      { name: 'fin', ops: [box(4, 4, 46, 34, 'k'), box(5, 5, 45, 34 - n, 'f'), { op: 'pixel', x: 12, y: 4, color: 'l' }] },
      { name: 'spot', ops: [{ op: 'grid', rows: ['kkk', 'kfk', 'kkk'], x: 12, y: 42 }] }
    ]
  }))
};
test('the painted rim uses a shared profile before compositing, preserving alpha, highlights and other layers', async () => {
  const original = renderProject(painted);
  assert.deepEqual(
    original.frames.map((f) => cut(f.data).match(/k*$/)[0].length),
    [0, 1, 2]
  );
  const input = structuredClone(painted),
    result = await renderAction(input, { stableRims: true });
  assert.deepEqual(input, painted);
  const editable = JSON.parse(result.bundle.files.get('band.pixel.json'));
  assert.equal(editable.stableRims, true);
  const project = renderProject(editable, { widths: true });
  for (const [i, f] of project.frames.entries()) {
    assert.equal(cut(f.data).match(/k*$/)[0].length, 1);
    assert.deepEqual(
      f.data.filter((_, j) => j % 4 === 3),
      original.frames[i].data.filter((_, j) => j % 4 === 3)
    );
    assert.equal(f.data[(4 * 64 + 12) * 4], 255);
    assert.equal(project.inkSamples[i].get('spot').changed, 0);
    assert.deepEqual(f.data, result.bundle.project.frames[i].data);
  }
  assert.throws(() => renderProject({ ...painted, stableRims: 1 }), /stableRims/);
  assert.throws(() => renderProject(painted, { widths: 1 }), /widths/);
  const protectedRim = structuredClone(painted);
  for (const f of protectedRim.frames) f.layers[0].ops.push({ op: 'outline', width: 2, color: 'k', diagonal: false });
  assert.deepEqual(renderProject({ ...protectedRim, stableRims: true }).frames, renderProject(protectedRim).frames);
});

test('width review follows named occurrences across a loop seam, excluding absent layers and translations', () => {
  const frames = [2, 0, 5].map((n, i) => ({
    name: 'p' + i,
    layers: n ? [{ name: 'leg', ops: [box(5 + i, 4, 4 + i + n, 30, 'f')] }] : []
  }));
  const source = { ...spec, frames, animations: { walk: { frames: ['p0', 'p0', 'p1', 'p2'] } } };
  const report = () => analyzeProject(renderProject(source, { widths: true }));
  const row = briefDiagnostics(report()).widths[0];
  assert.deepEqual([row.animation, row.part, row.from, row.to, row.position], ['walk', 'leg', 'p2', 'p0', 0]);
  assert.deepEqual(row.meanSpan, [5, 2]);
  source.animations.walk.loop = false;
  assert.equal(report().widths, undefined);
  frames[1].layers = [{ name: 'leg', ops: [box(14, 12, 15, 38, 'f')] }];
  frames[2].layers = [];
  assert.equal(report().widths, undefined);
});

test('rotation cleanup limits lost ink on a moving grid and the pose option reaches its compiled recipe', async () => {
  const input = JSON.parse(await readFile(new URL('../examples/swing.poses.json', import.meta.url)));
  const count = (recipe) =>
    recipe.frames.map((f) => recipe.symbols[f.layers[0].ops[0].symbol].join('').split('k').length - 1);
  const recipe = compilePoses({ ...input, stableRims: true }).recipe;
  assert.equal(recipe.stableRims, true);
  const spread = (counts) => Math.max(...counts) - Math.min(...counts);
  assert.ok(spread(count(recipe)) < spread(count(compilePoses(input).recipe)));
  assert.throws(() => compilePoses({ ...input, stableRims: 1 }), /stableRims/);
});

test('review zoom fits whole physical pixels and scrolls below native size', () => {
  assert.equal(pixelWidth(320, 3, 846, 1), 640);
  assert.equal(pixelWidth(320, 3, 288, 1), 320);
  for (const ratio of [1, 1.25, 1.5, 2])
    for (const available of [400, 560, 803]) {
      const w = pixelWidth(129, 6, available, ratio);
      assert.ok(w <= available);
      assert.equal((w * ratio) % 129, 0);
    }
});
