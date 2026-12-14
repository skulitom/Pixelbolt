// Run after verify-deliveries.mjs --report <matrix>. The unchanged delivery walk covers each file,
// including its format's native restrictions. Here the same inventory gets an additional enlargement
// wherever the format has a scale. Pillow reduces each result to its native sample, re-enlarges that
// sample, compares *every* byte and checks the reduced image against the independent 1× render.
// For playback with fractional placement, check the file directly against the screen render.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { bodiesFrames } from '../src/bodies.js';
import { buildAtlas, inspectProject, renderProject, hasDrawing, displayPixels } from '../src/core.js';
import { compileAction, sequenceAction } from '../src/actions.js';
import { createBundle } from '../src/export.js';
import { animationGIF } from '../src/gif.js';
import { folderGIF } from '../src/frame-folder.js';
import { normalsYUp } from '../src/godot.js';
import { encodePNG } from '../src/png.js';
import { renderScene, sceneImage } from '../src/scene.js';
import { createSceneBundle, sceneGIF } from '../src/scene-export.js';
import { Delivery, gifFrame, sha } from './example-delivery.mjs';
import { exampleNames, exampleSource } from './pixel-catalog.mjs';
import { run } from './read-delivery-engines.mjs';
import { findTiled } from './verify-tiled.mjs';

const python = process.env.PYTHON ?? (process.platform === 'win32' ? 'python' : 'python3');
const matrix = JSON.parse(await readFile(process.argv[2], 'utf8')), match = new RegExp(process.argv[3] ?? '');
const names = await exampleNames();
assert.deepEqual(Object.keys(matrix).filter(n => match.test(n)).sort(), names.filter(n => match.test(n)), 'missing delivery rows');
const totals = { examples: 0, images: 0, frames: 0, enlarged: 0, godot: 0, tiled: 0, intentional: 0 };
const work = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-grid-'));
const sizeOf = (w, h, scale) => [w * scale, h * scale];
function sample(frame, scale, gif = false) {
  return { scale, ...(gif ? gifFrame(frame) : { rgba: sha(frame.data) }) };
}
function playback(frame, project, scale, gif = false) {
  if (scale <= 1 || !hasDrawing(frame.data)) return sample(frame, scale, gif);
  const data = displayPixels(frame.data, project.width, project.height, scale);
  return sample({ data }, 1, gif);
}
async function picture(delivery, name, bytes, native, scale) {
  await delivery.image(name, bytes, { size: sizeOf(native.width, native.height, scale), frames: [sample(native, scale)] });
}

// A trimmed sheet can change shelf layout when its target width rounds. Preserve the chosen packing,
// require every edge to divide exactly, and build the reference from the original frame data at 1×.
function nativeSheet(sheet) {
  const down = n => { assert.equal(n % sheet.scale, 0); return n / sheet.scale; };
  return { ...sheet, scale: 1, width: down(sheet.width), height: down(sheet.height),
    ...(sheet.layout && { layout: sheet.layout.map(c => ({ ...c, x: down(c.x), y: down(c.y) })) }) };
}

async function contact(delivery, project) {
  // The checker is screen-space decoration and the outer gutters have a two-pixel minimum.
  // Compare the contents of each cell to a 1× sheet on the same solid backdrop.
  const options = { maxCells: 4, background: '#384052' };
  const { sheet, cells, region } = inspectProject(project, { ...options, scale: 2 });
  const native = inspectProject(project, { ...options, scale: 1 });
  assert.deepEqual(native.cells, cells);
  const { w, h } = region;
  function strip(s) {
    const width = w * s.scale, height = h * s.scale, data = Buffer.alloc(width * height * cells.length * 4);
    for (const i of cells.keys()) {
      const x = s.gap + (width + s.gap) * (i % s.columns), y = s.gap + (height + s.gap) * Math.floor(i / s.columns);
      for (let j = 0; j < height; j++) {
        const at = ((y + j) * s.width + x) * 4;
        data.set(s.data.subarray(at, at + width * 4), (i * height + j) * width * 4);
      }
    }
    return { data, width, height: height * cells.length };
  }
  const big = strip(sheet);
  const sources = cells.map(cell => project.frames.find(frame => frame.name === cell.frame).data);
  if (sources.some(hasDrawing)) {
    // Independently composite each screen frame on the prescribed matte.
    const pieces = sources.map(source => {
      const data = displayPixels(source, w, h, sheet.scale);
      for (let i = 0; i < data.length; i += 4) {
        const a = data[i+3] / 255;
        for (let k = 0; k < 3; k++) data[i+k] = Math.round(a * data[i+k] + (1-a) * [56,64,82][k]);
        data[i+3] = 255;
      }
      return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    });
    await picture(delivery, 'contact.png', encodePNG(big.data, big.width, big.height),
      { width: big.width, height: big.height, data: Buffer.concat(pieces) }, 1);
    return;
  }
  await picture(delivery, 'contact.png', encodePNG(big.data, big.width, big.height), strip(native.sheet), sheet.scale);
}

async function sprite(delivery, recipe, row, slices = false) {
  const normal = { version: 1, name: 'normal', width: recipe.width, height: recipe.height,
    background: '#6080ff', frames: recipe.frames.map(f => ({ name: f.name, ops: [] })) };
  const input = scale => ({ ...recipe, sheet: { ...recipe.sheet, scale } });
  let bundle;
  try { bundle = await createBundle(input(2), { normal }); }
  catch (error) {
    assert.match(error.message, /past the 16,777,216 pixels/);
    bundle = await createBundle(input(1), { normal });
    console.log(recipe.name, 'atlas at native limit');
  }
  const { project, files } = bundle, { name, frames, width, height, sheet: { scale } } = project;
  const sheet = nativeSheet(project.sheet), prefix = slices ? 'slices/' : '';
  const diffuse = buildAtlas({ ...project, sheet }), normals = buildAtlas({ ...renderProject(normal), sheet });
  for (const [suffix, reference] of [['', diffuse], ['.normal', normals], ['.normal_y_up', { ...normals, data: normalsYUp(normals.data) }]]) {
    const file = name + suffix + '.png';
    await picture(delivery, prefix + file, files.get(file), reference, scale);
  }
  nearest(files);
  if (slices) return;
  await contact(delivery, project);
  for (const f of frames) {
    const file = 'frames/' + f.name + '.png';
    await picture(delivery, file, files.get(file), { ...f, width, height }, scale);
  }
  if (typeof row['Animated PNG'] === 'number') for (const [key, anim] of Object.entries(project.animations)) {
    const file = 'animations/' + key + '.png', played = anim.frames.map(i => frames[i]);
    await delivery.image(file, files.get(file), { size: sizeOf(width, height, scale), frames: played.map(f => sample(f, scale)) });
    const s = width * height * played.length * 4 <= 67108864 ? 2 : 1;
    let gif;
    try { gif = animationGIF(project, key, { scale: s }); }
    catch (error) { assert.match(error.message, /GIF frame holds 256/); continue; }
    await delivery.image('gifs/' + key + '.gif', gif.data, { size: sizeOf(width, height, s), frames: played.map(f => playback(f, project, s, true)) });
  }
  return project;
}

// The native match is covered by the matrix. At video scale the fine renderer is the source,
// and the delivery must state that exception. The other clips take their samples from the 1× frames.
async function numbered(delivery, document, row, project, scene) {
  if (typeof row['Numbered PNGs'] !== 'number') return;
  const { info, files } = sequenceAction(document, { fps: 10, scale: 2 });
  const fine = info.placement.drawn ?? 1;
  const match = fine > 1 ? bodiesFrames(document, info.effect, { scale: fine }) : null;
  const expected = Boolean(match || scene?.instances.some(p => !p.hidden && p.scale !== 1));
  assert.equal(info.notes.filter(note => note.startsWith('mixed-size:')).length, Number(expected));
  if (expected) totals.intentional++;
  const name = info.animation ?? info.effect ?? info.clip;
  const frames = project?.animations[name].frames.map(i => project.frames[i]), gif = [];
  for (let i = 0, pos = 0, end = frames?.[0].duration; i < info.frames; i++) {
    while (frames && pos + 1 < frames.length && i * 100 >= end) end += frames[++pos].duration;
    const frame = scene ? renderScene(scene, { time: i * 100 }) : match ? { data: match.image(pos) } : frames[pos];
    const file = info.pattern.replace(/%0(\d+)d/, (_, digits) => String(i + 1).padStart(Number(digits), '0'));
    const size = [info.width, info.height];
    await delivery.image('clip/' + file, files.get(file), { size, frames: [playback(frame, project, 2 / fine)] });
    gif.push(playback(frame, project, 2 / fine, true));
  }
  if (typeof row['GIF from numbered PNGs'] === 'number' && info.width * info.height * info.frames <= 134217728) {
    let movie;
    try { movie = folderGIF(path.join(delivery.directory, 'clip'), { fps: 10 }); }
    catch (error) {
      // A fine body may have a different colour count from a native match.
      if (!match) throw error;
      assert.match(error.message, /GIF frame holds 256/);
      return;
    }
    await delivery.image('clip.gif', movie.data, { size: [info.width, info.height], frames: gif });
  }
}

function nearest(files) {
  for (const [name, bytes] of files) {
    if (name === 'scene.tscn' || /(?:\.canvas|canvas_texture)\.tres$/.test(name)) {
      assert.match(bytes.toString(), /^texture_filter = 1$/m, name);
      totals.godot++;
    }
  }
}

// TSX and TMX have no filter property. Exercise the actual editor's rasterizer with its nearest option.
// Comparing both renders avoids treating engine-specific alpha rounding as a change in cell size.
async function tiled(files, dir) {
  const editor = findTiled();
  assert.ok(editor, 'Tiled is required');
  const sibling = path.join(path.dirname(editor), process.platform === 'win32' ? 'tmxrasterizer.exe' : 'tmxrasterizer');
  for (const [name, bytes] of files) if (/\.(tmx|tsx|png)$/.test(name)) {
    await mkdir(path.dirname(path.join(dir, name)), { recursive: true });
    await writeFile(path.join(dir, name), bytes);
  }
  const pair = [1, 2].map(scale => {
    const png = path.join(dir, 'tiled-' + scale + '.png');
    run(existsSync(sibling) ? sibling : 'tmxrasterizer', ['--no-smoothing', '--scale', String(scale), path.join(dir, 'scene.tmx'), png]);
    return png;
  });
  run(python, ['-c', 'from PIL import Image; import sys\na,b = [Image.open(p).convert("RGBA") for p in sys.argv[1:]]\nassert __debug__ and b.size == (2*a.width,2*a.height) and a.resize(b.size,Image.Resampling.NEAREST).tobytes() == b.tobytes()', ...pair]);
  totals.tiled++;
}

async function sceneViews(delivery, document, row, dir) {
  const { scene, files } = await createSceneBundle(document);
  nearest(files);
  await tiled(files, dir);
  for (const [mode, lit] of [['color', true], ['color', false], ['grayscale', true], ['depth', true]]) {
    const view = renderScene(scene, { lit, depth: mode === 'depth' });
    const native = sceneImage(view, { mode }), large = sceneImage(view, { mode, scale: 2 });
    const png = encodePNG(large.data, large.width, large.height);
    if (mode === 'depth' && large.mixedSize) {
      // This review explicitly asks for one-screen-pixel lines, ticks and borders. The two exact
      // annotation inks are reserved here. Everywhere visible in both views must be the 1× tint.
      const pair = [path.join(dir, 'depth-native.png'), path.join(dir, 'depth-review.png')];
      await writeFile(pair[0], encodePNG(native.data, native.width, native.height));
      await writeFile(pair[1], png);
      run(python, ['-c', `from PIL import Image
import sys
a,b = [Image.open(p).convert("RGBA") for p in sys.argv[1:]]
assert __debug__ and b.size == (a.width * 2, a.height * 2)
marks = {(12,12,20,255),(255,255,255,255)}
for y in range(b.height):
    for x in range(b.width):
        lo,hi = a.getpixel((x//2,y//2)),b.getpixel((x,y))
        assert lo == hi or lo in marks or hi in marks, (x,y,lo,hi)`, ...pair]);
      totals.intentional++;
    } else await picture(delivery, (lit ? mode : 'unlit') + '.png', png, native, 2);
  }
  if (typeof row.GIF === 'number') {
    const count = Math.max(1, Math.round(scene.duration / 100));
    const scale = count * scene.width * scene.height * 4 <= 134217728 ? 2 : 1;
    const movie = sceneGIF(scene, { fps: 10, scale });
    const frames = Array.from({ length: count }, (_, i) => sample(renderScene(scene, { time: i * 100 }), scale, true));
    await delivery.image('scene.gif', movie.data, { size: sizeOf(scene.width, scene.height, scale), frames });
  }
  return scene;
}

try {
  const failures = [];
  for (const name of names.filter(n => match.test(n))) {
    const row = matrix[name], dir = path.join(work, 'sample');
    try {
      const { document, kind } = await exampleSource(name);
      assert.equal(Object.keys(row).length, 37);
      if (!document) {
        assert.ok(Object.values(row).every(value => typeof value === 'string'));
        totals.examples++;
        continue;
      }
      const delivery = new Delivery(path.join(dir, 'pictures'));
      let scene, project;
      if (kind === 'scene') scene = await sceneViews(delivery, document, row, path.join(dir, 'engine'));
      else {
        const recipe = document.format ? compileAction(document).recipe : document;
        project = await sprite(delivery, recipe, row);
        if (typeof row['Stack slices'] === 'number') await sprite(delivery, compileAction(document, { slices: true }).recipe, row, true);
      }
      await numbered(delivery, document, row, project, scene);
      await delivery.read(python);
      for (const image of Object.values(delivery.plan.images)) {
        totals.images++;
        totals.frames += image.frames.length;
        totals.enlarged += image.frames.filter(f => f.scale > 1).length;
      }
      totals.examples++;
      console.log(name, Object.keys(delivery.plan.images).length, 'pictures checked');
    } catch (error) {
      failures.push(name);
      console.error(name, error.stack);
    } finally { await rm(dir, { recursive: true, force: true }); }
  }
  console.log(JSON.stringify(totals));
  assert.deepEqual(failures, []);
  assert.ok(totals.examples > 0);
} finally { await rm(work, { recursive: true, force: true }); }
