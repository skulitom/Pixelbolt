// Local benchmark adapter. Read the author's resting outlines once. All new
// movement comes from compilePoses. Keep the old artwork and its files untouched.
import { readPort, measure, layer, offset } from './port-art.mjs';
import { compilePoses } from '../../src/authoring.js';
import { compileScene } from '../../src/scene-bake.js';
import { renderProject } from '../../src/core.js';
import { encodeGIF } from '../../src/gif.js';
import { inspectMotion } from '../../src/motion.js';
import { reviewFiles } from '../../src/review-files.js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const [folder, dest] = process.argv.slice(2);
if (!dest) throw Error('node showcase/organic/port.mjs output/port-of-clouds NEW_FOLDER');
const { original, control, shapes, scriptBytes } = readPort(folder);
const x0 = 164,
  local = ([x, y]) => [x - x0, y];
const drive = [
  [0, -0.58],
  [10, 1],
  [13, 0.95],
  [20, 0.23],
  [29, -0.88],
  [35, -0.51],
  [46, 0.81],
  [49, 0.77],
  [56, 0.05],
  [66, -1]
];
// Counterbend through the fork. In the old drawing both tips stayed on the
// same side of the fork. Bias gives each lobe a neutral, nearly level reach.
const keys = {
  tail: { bias: [0, 0, 0, 1, 3, 9, 13], swing: [0, 6, 15, 18, 22, 28, 34], delay: [0, 0, 3, 6, 9, 10, 11] },
  right: { bias: [21, 29, 33, 38], swing: [-17, 5, 22, 35], delay: [11, 12, 15, 18] },
  left: { bias: [-42, -52, -55, -56], swing: [-48, -71, -86, -94], delay: [11, 12, 13, 15] }
};
const deep = {
  tail: keys.tail,
  right: { bias: [21, 31, 37, 42], swing: [-8, 8, 23, 36], delay: [7, 10, 12, 14] },
  left: { bias: [-42, -60, -62, -64], swing: [-58, -80, -91, -105], delay: [10, 11, 12, 13] }
};
const firstTrial = {
  tail: { swing: [0, 6, 15, 19, 20, 13, 3], delay: [0, 0, 3, 6, 10, 13, 14] },
  right: { swing: [0, 7, 10, 14], delay: [0, 9, 10, 12] },
  left: { swing: [0, -4, -10, -13], delay: [0, 12, 15, 17] }
};
function sourceFor(style) {
  const adjusted = ['directed', 'spring', 'deep'].includes(style);
  const branches = shapes.map(({ spine, points, paint, ...shape }) => {
    const angles =
      style === 'rigid'
        ? { swing: spine.map(() => (shape.parent ? 0 : 11)), delay: spine.map(() => 7) }
        : shape.parent && style === 'single'
          ? {}
          : (style === 'deep' ? deep : adjusted ? keys : firstTrial)[shape.name];
    // Shorten the rest span once to leave room for a level, edge-on pass.
    // The near lobe must occlude the stalk on the downstroke.
    const place = ([x, y]) =>
      adjusted && shape.parent
        ? [100 + Math.round((x - 264) * (shape.name === 'left' ? 0.85 : 0.78)), 72 + Math.round((y - 72) * 0.93)]
        : local([x, y]);
    const follow =
      style === 'spring' && shape.parent ? { follow: { inertia: 1, damping: 0.83, stiffness: 330, falloff: 0.45 } } : {};
    // The old hidden top of the stalk pokes through on the new downstroke.
    // Tuck that small cap under the flukes. Keep the measurement stations.
    const ink = (p) => {
      const [x, y] = place(p);
      return adjusted && style !== 'deep' && !shape.parent && x >= 95 && y < 70
        ? [100 + Math.round((x - 100) * 0.65), 69]
        : [x, y];
    };
    return {
      ...shape,
      spine: spine.map(place),
      ...angles,
      ...follow,
      points: {
        ...Object.fromEntries(Object.entries(points).map(([k, p]) => [k, place(p)])),
        ...(!shape.parent && { joint: [100, 72] })
      },
      paint: paint.map((item) => ({ ...item, points: item.points.map(ink) }))
    };
  });
  if (adjusted) branches.reverse();
  return {
    version: 1,
    format: 'pixelforge-poses',
    name: 'flukes',
    width: 156,
    height: 164,
    palette: original.palette,
    stroke: { name: 'passage', frames: 72, duration: 80, origin: [15, 100], drive, branches }
  };
}
const size = (x) => Buffer.byteLength(JSON.stringify(x));
function compare(style) {
  const source = sourceFor(style);
  const { recipe, metadata, warnings } = compilePoses(source);
  const revised = structuredClone(original);
  const prefix = 'tailStudy';
  for (const [key, grid] of Object.entries(recipe.symbols)) revised.symbols[prefix + key] = grid;
  for (const [i, f] of revised.frames.entries()) {
    const baked = recipe.frames[i],
      stamp = baked.layers[0].ops[0];
    layer(f).ops = [{ ...stamp, symbol: prefix + stamp.symbol, x: stamp.x + x0 }];
    for (const [name, p] of Object.entries(baked.points)) f.points[name] = offset(offset(p, [x0, 0]), f.groups.whale);
  }
  const test = measure(revised);
  const cropped = renderProject(recipe, { stats: true });
  // The adapter must preserve every compiled RGBA sample, anchor and hold.
  const placed = renderProject({ ...revised, frames: revised.frames.map((f) => ({ ...f, layers: [layer(f)] })) });
  for (const [i, f] of revised.frames.entries()) {
    const [dx, dy] = f.groups.whale;
    const ref = cropped.frames[i],
      got = placed.frames[i];
    assert.equal(got.duration, ref.duration);
    for (let y = 0; y < recipe.height; y++)
      for (let x = 0; x < recipe.width; x++) {
        const u = x + x0 + dx,
          v = y + dy;
        if (u < 0 || u >= 320 || v < 0 || v >= 180) assert.equal(ref.data[(y * 156 + x) * 4 + 3], 0);
        else for (let k = 0; k < 4; k++) assert.equal(ref.data[(y * 156 + x) * 4 + k], got.data[(v * 320 + u) * 4 + k]);
      }
  }
  return {
    ...test,
    source,
    revised,
    report: {
      ...test.report,
      compile: metadata.stroke,
      warnings: warnings ?? [],
      strokeBytes: size(source.stroke),
      editableSourceBytes: size(source),
      compiledTailWork: cropped.work,
      symbolBytes: size(recipe.symbols),
      recipeBytes: size(revised),
      tailOperations: 72,
      retimeBytes: size({
        drive,
        keys: Object.fromEntries(
          source.stroke.branches.map(({ name, bias, swing, delay, follow }) => [name, { bias, swing, delay, follow }])
        )
      })
    }
  };
}
function pair(a, b) {
  return a.frames.map((f, i) => {
    const data = new Uint8ClampedArray(640 * 180 * 4);
    for (const [k, img] of [f, b.frames[i]].entries())
      for (let y = 0; y < 180; y++) data.set(img.data.subarray(y * 1280, (y + 1) * 1280), y * 2560 + k * 1280);
    return { data, duration: f.duration };
  });
}
// To separate compression from better timing, bake the *old* tail without
// its carrier translation. Its two cycles can share every cropped drawing.
const tail = {
  ...original,
  frames: original.frames.map((f) => ({ ...f, groups: { ...f.groups, whale: [0, 0] }, points: {}, layers: [layer(f)] }))
};
const cached = compileScene({
  format: 'pixelforge-scene',
  version: 1,
  name: 'control',
  duration: 5760,
  width: 320,
  height: 180,
  background: '#00000000',
  assets: { tail },
  instances: [{ name: 'tail', at: [0, 0], asset: 'tail', animation: 'passage' }]
});
assert.equal(cached.metadata.symbols, 36);
const results = {
  original: {
    ...control.report,
    cached: { ...cached.metadata, symbolBytes: size(cached.recipe.symbols) },
    tailOperations: original.frames.reduce((n, f) => n + layer(f).ops.length, 0),
    recipeBytes: size(original),
    tailScriptBytes: scriptBytes,
    expandedTailBytes: size(original.frames.map((f) => layer(f).ops))
  }
};
mkdirSync(dest);
const write = (file, data) => writeFileSync(join(dest, file), data, { flag: 'wx' });
const json = (file, data) => write(file, JSON.stringify(data, null, 2) + '\n');
const gif = (file, { frames, width, height }) => write(file, encodeGIF(frames, width, height, { scale: 2, loop: true }).data);
gif('original.gif', control.full);
json('original-tracked.json', original);
json('original-tail-local.json', cached.recipe);
for (const style of ['rigid', 'single', 'upward', 'deep', 'directed', 'spring']) {
  const r = compare(style);
  results[style] = r.report;
  gif(style + '.gif', r.full);
  if (style === 'directed') {
    for (const p of Object.values(r.report.pitch)) {
      assert.ok(p.min <= -20 && p.max >= 20 && p.crossings.length === 4);
    }
    const { motion, playback } = inspectMotion(
      control.full,
      { animation: 'passage', track: { chain: ['base', 'early', 'middle', 'joint', 'right'], relative: 'body', fps: 12 } },
      original,
      r.revised
    );
    playback.takes[0].name = 'Original';
    playback.takes[1].name = 'Revised';
    write('review.html', reviewFiles(playback).get('review.html'));
    write('passage.gif', encodeGIF(r.full.frames, r.full.width, r.full.height, { scale: 4, loop: true }).data);
    json('review.json', motion);
    json('tail.poses.json', r.source);
    json('revised.json', r.revised);
    gif('comparison.gif', { frames: pair(control.full, r.full), width: 640, height: 180 });
    json('traces.json', { original: control.samples, directed: r.samples });
  }
}
json('costs.json', results);
for (const [name, r] of Object.entries(results))
  console.log(
    name,
    r.traces.concat(r.left).map((t) => t.y.range),
    r.work,
    r.warnings ?? []
  );
