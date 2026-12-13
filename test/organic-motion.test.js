import test from 'node:test';
import assert from 'node:assert/strict';
import { fan, subjects, study } from '../showcase/organic/models.mjs';
import { compilePoses, expandPoses } from '../src/authoring.js';
import { renderProject } from '../src/core.js';
import { restPath } from '../src/spine.js';
import { measureTrail } from '../src/trace.js';
import { inspectMotion } from '../src/motion.js';
import { cueGrid, positionAt } from '../src/trail-view.js';
import { reviewFiles } from '../src/review-files.js';

const straight = {
  name: 'stalk',
  spine: [
    [10, 40],
    [35, 40],
    [55, 40],
    [73, 40]
  ],
  widths: [9, 9, 9, 9],
  fill: 't',
  points: { root: [10, 40], middle: [35, 40], joint: [55, 40], tip: [73, 40] },
  paint: [
    {
      op: 'line',
      points: [
        [0, 40],
        [35, 40],
        [55, 40],
        [93, 40]
      ],
      color: 'y'
    }
  ]
};
const source = (patch = {}, clock = {}) => study('sweep', [{ ...straight, ...patch }], clock);
const draw = (s) => renderProject(compilePoses(s).recipe);
const rgba = (p, i, x, y) => Array.from(p.frames[i].data.subarray((y * p.width + x) * 4, (y * p.width + x) * 4 + 4));
function connected(mask, width, height, start, value) {
  const queue = [start],
    seen = new Set(queue);
  for (const i of queue) {
    for (const j of [i - 1, i + 1, i - width, i + width]) {
      if (j < 0 || j >= width * height || seen.has(j) || Math.abs((j % width) - (i % width)) > 1 || mask[j] !== value) continue;
      seen.add(j);
      queue.push(j);
    }
  }
  return seen.size;
}
test('a stroke binds once, clips paint to its skin and shares identical exposures', () => {
  const s = source(),
    before = structuredClone(s);
  const { recipe, metadata } = compilePoses(s);
  assert.deepEqual(s, before);
  assert.deepEqual(compilePoses(expandPoses(s)).recipe, recipe);
  assert.equal(metadata.stroke.unique, 1);
  assert.equal(Object.keys(recipe.symbols).length, 1);
  const p = renderProject(recipe, { stats: true });
  assert.equal(p.work.operations, 36);
  assert.deepEqual(rgba(p, 0, 35, 40), [255, 224, 154, 255]);
  assert.deepEqual(rgba(p, 0, 9, 40), [19, 26, 51, 255]); // external border, never the overhanging painted line
  assert.equal(rgba(p, 0, 8, 40)[3], 0);
  assert.deepEqual({ ...p.frames[0].points }, straight.points);
  const path = restPath([
    [1, 1],
    [15, 3],
    [21, 14],
    [42, 8]
  ]);
  const flat = path.pose([0, 0, 0, 0]),
    curl = path.pose([0, 35, -48, 40]);
  for (const p of [
    [1, 1],
    [4, 12],
    [15, 3],
    [21, 14],
    [60, 17]
  ])
    assert.deepEqual(flat.move(path.bind(p)).map(Math.round), p);
  const span = (o, i) => Math.hypot(...o.centers[i].map((v, d) => v - o.centers[i - 1][d]));
  for (let i = 1; i < flat.centers.length; i++) assert.ok(Math.abs(span(flat, i) - span(curl, i)) < 0.005);
});
test('S bends stay connected without interior holes, with painted points on both mirrors', () => {
  const bend = { swing: [0, 34, -37, 31], delay: [0, 1, 2, 4] };
  const p = draw(source(bend)),
    m = draw(source(bend, { mirror: true }));
  const { width, height } = p;
  for (const [i, frame] of p.frames.entries()) {
    const mask = Array.from({ length: width * height }, (_, j) => !!frame.data[j * 4 + 3]);
    for (const [name, [x, y]] of Object.entries(frame.points)) {
      assert.deepEqual(m.frames[i].points[name], [width - 1 - x, y]);
      assert.ok(mask[y * width + x]);
    }
    const area = mask.filter(Boolean).length;
    assert.equal(connected(mask, width, height, 0, false), mask.length - area);
    assert.equal(connected(mask, width, height, mask.indexOf(true), true), area);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) if (mask[y * width + x]) assert.deepEqual(rgba(p, i, x, y), rgba(m, i, width - 1 - x, y));
  }
});
test('branch order controls paint only, the two sides cross their common joint independently', () => {
  const s = subjects().ribbon,
    p = draw(s);
  const pitch = (name) => p.frames.map((f) => f.points[name][1] - f.points.split[1]);
  for (const key of ['blue', 'gold']) {
    assert.ok(Math.min(...pitch(key)) < 0 && Math.max(...pitch(key)) > 0);
    const { report } = measureTrail(p, 'sway', ['split', key], 'root', p);
    assert.equal(report.traces[1].fromPreviousY.crosses, true);
  }
  s.stroke.branches.reverse();
  s.stroke.branches[0].swing = [0, 0, 0];
  const edited = draw(s);
  assert.deepEqual(
    edited.frames.map((f) => f.points.blue),
    p.frames.map((f) => f.points.blue)
  );
  assert.notDeepEqual(
    edited.frames.map((f) => f.points.gold),
    p.frames.map((f) => f.points.gold)
  );
  s.stroke.branches.at(-1).parent = 'gold';
  assert.throws(() => compilePoses(s), /cycle/);
});
test('an upturned drawing can drive a whole fork down and fold both blades along the moving tangent', () => {
  const s = fan(),
    { recipe, warnings } = compilePoses(s),
    p = renderProject(recipe);
  assert.equal(warnings, undefined);
  assert.deepEqual(compilePoses(expandPoses(s)).recipe, recipe);
  const mirror = draw({ ...s, stroke: { ...s.stroke, mirror: true, branches: s.stroke.branches.slice().reverse() } });
  for (const [i, frame] of p.frames.entries()) {
    const { width, height } = p;
    const mask = Array.from({ length: width * height }, (_, j) => !!frame.data[j * 4 + 3]);
    assert.equal(connected(mask, width, height, mask.indexOf(true), true), mask.filter(Boolean).length);
    for (const [key, [x, y]] of Object.entries(frame.points)) {
      assert.ok(mask[y * width + x]);
      assert.deepEqual(mirror.frames[i].points[key], [width - 1 - x, y]);
    }
  }
  for (const [i, sign] of [[3, -1], [21, 1]]) {
    const { base, neck, joint, left, right } = p.frames[i].points;
    assert.deepEqual(base, [9, 40]);
    assert.ok(sign * (neck[1] - base[1]) > 0 && sign * (joint[1] - neck[1]) >= 7);
    assert.ok(left[0] < joint[0] && joint[0] < right[0]);
    for (const tip of [left, right]) assert.ok(sign * (tip[1] - joint[1]) >= 10);
  }
  for (const i of [12, 30]) {
    const { left, right, joint } = p.frames[i].points;
    assert.deepEqual(left, right);
    assert.deepEqual(left, [joint[0] + 16, joint[1]]);
  }
  // Pin the support at the opposite pressure extreme. Spread must use the
  // solved tangent even when it disagrees with the pressure or free spring.
  Object.assign(s.stroke.branches[0], { follow: {}, pins: [{ joint: 4, at: 3, angle: 0, blend: 1 }] });
  const { left, right } = draw(s).frames[3].points;
  assert.deepEqual(left, right);
});

test('directed children inherit the actual tangent, relative children inherit the turn from rest', () => {
  const s = fan();
  const [stem, left, right] = s.stroke.branches;
  delete stem.headings;
  stem.bias = [0, 0, 0, 0, 90];
  delete right.headings;
  delete right.edgeOn;
  const p = draw(s).frames[0].points;
  assert.deepEqual(p.left, [p.joint[0] + 16, p.joint[1]]);
  assert.deepEqual(p.right, [p.joint[0] + 11, p.joint[1] + 11]);
  delete stem.bias;
  stem.headings = stem.spine.map(() => [0, 0]);
  const flat = draw(s).frames[0].points;
  assert.deepEqual(flat.right, [flat.joint[0] + 11, flat.joint[1] + 11]);
  assert.equal(flat.neck[1], flat.base[1]);
  assert.equal(flat.joint[1], flat.base[1]);
  for (const [branch, patch, error] of [
    [stem, { edgeOn: 0 }, /edgeOn/],
    [left, { swing: [0, 0, 0] }, /headings/],
    [left, { bias: [0, 0, 0] }, /headings/],
    [left, { headings: [[1, 2]] }, /headings/],
    [left, { headings: [[1], [1, 2], [1, 2]] }, /headings/],
    [left, { edgeOn: 181 }, /edgeOn/],
    [right, { edgeOn: 0 }, /edgeOn/]
  ]) {
    const bad = structuredClone(s);
    Object.assign(bad.stroke.branches[s.stroke.branches.indexOf(branch)], patch);
    assert.throws(() => compilePoses(bad), error);
  }
});

test('springs converge to a periodic response, lag increases with inertia and a pin spans the seam', () => {
  const run = (follow, extra = {}) => {
    const s = subjects().eel;
    Object.assign(s.stroke.branches[0], { follow, ...extra });
    const p = draw(s);
    return measureTrail(p, 'sway', ['head', 'rib', 'waist', 'tip'], 'head').report.traces;
  };
  const stiff = run({ stiffness: 900, damping: 1 }),
    loose = run({ stiffness: 110, damping: 0.6 });
  assert.ok(stiff[1].y.minAt < stiff[2].y.minAt && stiff[2].y.minAt < stiff[3].y.minAt);
  assert.ok(loose[3].y.minAt > stiff[3].y.minAt);
  const stationary = source({ pins: [{ joint: 3, at: 34, hold: 4, blend: 5, angle: 45 }] });
  const y = draw(stationary).frames.map((f) => f.points.tip[1]);
  assert.equal(y[0], y[35]);
  assert.equal(y[1], y[34]);
  assert.ok(y[0] > y[3] && y[3] > y[6]);
  const one = draw(
    source(
      { swing: [0, 4, 17, 25], follow: {} },
      {
        loop: false,
        drive: [
          [0, 0],
          [4, 1],
          [9, 0]
        ]
      }
    )
  );
  assert.equal(one.animations.sway.loop, false);
  assert.deepEqual(one.frames[0].points.tip, one.frames.at(-1).points.tip);
  assert.notDeepEqual(one.frames[9].points.tip, one.frames[0].points.tip);
});
test('bad geometry, excess work and nonconvergence fail at editable paths', () => {
  assert.throws(
    () =>
      compilePoses(
        source({
          spine: [
            [4, 4],
            [4, 4]
          ]
        })
      ),
    /coincident/
  );
  assert.throws(() => compilePoses(source({ swing: [0, 1] })), /swing/);
  assert.throws(() => compilePoses(source({ follow: { damp: 1 } })), /damp/);
  assert.throws(
    () =>
      compilePoses(
        source(
          {},
          {
            drive: [
              [5, 0],
              [5, 1]
            ]
          }
        )
      ),
    /increase/
  );
  assert.throws(
    () => compilePoses(source({ swing: [0, 10, 20, 30], follow: { stiffness: 4, damping: 0.05, inertia: 4 } }, { duration: 1 })),
    /settle/
  );
  assert.throws(
    () => compilePoses(source({ swing: [0, 10, 20, 30], follow: {} }, { frames: 110, duration: 60000 })),
    /million spring/
  );
  const curl = source({
    spine: [
      [8, 8],
      [50, 45],
      [8, 45],
      [50, 8]
    ]
  });
  assert.match(compilePoses(curl).warnings.join(' '), /crosses/);
});
const clip = (ys, loop = true) => ({
  width: 10,
  height: 10,
  animations: { play: { frames: ys.map((_, i) => i), loop } },
  frames: ys.map((y, i) => ({
    duration: 40,
    points: { root: [i, i], a: [i + 1, i], joint: [i + 2, i], ...(y == null ? {} : { tip: [i + 3, i + y] }) }
  }))
});
test('point trails respect holds, gaps, repeated occurrences, local translation and the seam', () => {
  const p = clip([-4, -2, null, 0, 1]);
  p.frames[1].duration = 90;
  p.animations.play.frames.push(1, 0);
  const { samples, report } = measureTrail(p, 'play', ['a', 'tip'], 'root');
  assert.deepEqual(
    samples.map((s) => s.ms),
    [0, 40, 130, 170, 210, 250, 340]
  );
  assert.equal(samples[2].points.tip, null);
  assert.equal(report.traces[0].y.range, 0);
  assert.equal(report.traces[1].gaps, 1);
  assert.throws(() => measureTrail(p, 'play', ['absent']), /no point/);
  const chain = ['root', 'a', 'joint', 'tip'];
  const review = (loop) => measureTrail(clip([0, 1, 2, 3, 4, 5], loop), 'play', chain, 'root').report;
  assert.ok(review(true).findings.some((f) => f.reason === 'seam jump' && f.seam));
  assert.ok(review(true).findings.some((f) => f.reason === 'concentrated bend'));
  assert.ok(!review(false).findings.some((f) => f.seam));
  const alwaysUp = measureTrail(clip([-42, -1, -19]), 'play', chain, 'root').report.traces.at(-1);
  assert.equal(alwaysUp.y.range, 41);
  assert.equal(alwaysUp.fromPreviousY.crosses, false);
});
test('separate pitch reversals do not prove that adjacent links continue together', () => {
  const p = clip([-4, 4, null, 4]);
  const measure = () => measureTrail(p, 'play', ['a', 'joint', 'tip'], 'root').report;
  for (const [i, f] of p.frames.entries()) f.points.a[1] += [-1, 1, 1, 0][i];
  assert.ok(measure().traces.slice(1).every((t) => t.fromPreviousY.crosses));
  assert.deepEqual(measure().joints[0].continuationY, { up: 0, down: 0 });
  p.frames[0].points.a[1] = 1;
  p.frames[1].points.a[1] = 0;
  p.animations.play.frames.push(1);
  assert.deepEqual(measure().joints[0].continuationY, { up: 1, down: 2 });
});

test('a one-exposure area change, uncovered point and rigid arm are advisory and separate', () => {
  const p = clip([0, 0, 0, 0]),
    mask = structuredClone(p);
  for (const [i, f] of mask.frames.entries()) {
    f.data = new Uint8ClampedArray(400);
    f.data.fill(255, 0, i === 1 ? 320 : 40);
  }
  const { report } = measureTrail(p, 'play', ['root', 'a', 'joint', 'tip'], 'root', mask);
  assert.ok(report.findings.some((f) => f.reason === 'area change' && f.to === 1));
  assert.ok(report.findings.some((f) => f.reason === 'point outside mask'));
  assert.ok(!report.findings.some((f) => f.reason === 'little internal bend'));
  for (const [i, f] of p.frames.entries()) for (const k of Object.keys(f.points)) f.points[k][1] += i * 5;
  assert.ok(measureTrail(p, 'play', ['a', 'joint', 'tip']).report.findings.some((f) => f.reason === 'little internal bend'));
});

test('review clock and exact exposure grid keep omissions and terminal cues distinct', () => {
  const entries = [
    { ms: 0, hold: 41 },
    { ms: 41, hold: 59 },
    { ms: 100, hold: 41 }
  ].map((s, position) => ({ ...s, position }));
  const grid = cueGrid(entries, 141, 12);
  assert.deepEqual(grid.terminal, [2]);
  assert.deepEqual(grid.omitted, [2]);
  assert.equal(positionAt({ loop: true, duration: 141, entries }, 141), 0);
  assert.equal(positionAt({ loop: false, duration: 141, entries }, 141), 2);
  const { recipe } = compilePoses(source());
  const view = inspectMotion(
    renderProject(recipe),
    { animation: 'sway', track: { chain: ['root', 'tip'], clock: 'phase', region: [0, 0, 90, 60] } },
    recipe,
    recipe
  );
  assert.deepEqual(view.motion.traces, view.motion.reference.traces);
  assert.deepEqual([...reviewFiles(view.playback).keys()], ['review.html', 'trace.json', 'A.gif', 'B.gif']);
  view.playback.takes[1].entries[0].hold = 41;
  assert.ok(!reviewFiles(view.playback).has('B.gif'));
});
