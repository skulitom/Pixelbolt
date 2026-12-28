import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync, inflateSync } from 'node:zlib';
import { decodePNG } from '../src/import.js';
import { unfilterRGBA } from './fixtures/rgba-scanlines.js';
import { readFile, writeFile, readdir, mkdir, mkdtemp, rm, access, symlink, link } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import { encodePNG, encodeAPNG } from '../src/png.js';
import { createBundle, writeBundle, createZip, formatJSON, outputSummary, describeAnimations } from '../src/export.js';
import { renderProject } from '../src/core.js';
import { createSequence } from '../src/sequence.js';
import { compileAutotile } from '../src/authoring.js';

export function pngChunks(buffer) {
  const result = []; let at = 8;
  assert.deepEqual([...buffer.subarray(0,8)], [137,80,78,71,13,10,26,10]);
  while (at < buffer.length) { const size = buffer.readUInt32BE(at), type = buffer.toString('ascii', at + 4, at + 8); result.push({ type, data: buffer.subarray(at + 8, at + 8 + size) }); at += size + 12; }
  return result;
}
const tiny = { version: 1, name: 'sample', width: 2, height: 1, frames: [{ name: 'a', duration: 80, ops: [{ op: 'pixel', color: '#f00' }] }, { name: 'b', duration: 120, ops: [{ op: 'pixel', x: 1, color: '#00f8' }] }], animations: { once: { frames: ['a','b'], loop: false } }, sheet: { columns: 1, padding: 1 } };
// Whether this folder ignores letter case, asked of the file system: Windows and macOS do by default, but a folder or
// volume can be case-sensitive.
const ignoresCase = async dir => {
  const probe = path.join(dir, 'case-probe');
  await writeFile(probe, '');
  try {
    await access(path.join(dir, 'CASE-PROBE'));
    return true;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return false;
  } finally {
    await rm(probe);
  }
};
test('PNG encodes exact RGBA scanlines including transparency', () => {
  const bytes = new Uint8Array([255,0,0,255,0,0,0,0]), chunks = pngChunks(encodePNG(bytes, 2, 1));
  assert.equal(chunks[0].data.readUInt32BE(0), 2); assert.equal(chunks[0].data[9], 6);
  assert.deepEqual([...inflateSync(chunks.find(c => c.type === 'IDAT').data)], [0, ...bytes]);
});
test('scaled PNGs compress repeated pixel rows while retaining all underlying RGBA bytes', () => {
  const width = 256, height = 160, data = Buffer.alloc(width * height * 4), stride = width * 4 + 1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const tile = Math.floor(x / 8) + 37 * Math.floor(y / 8);
    data.writeUInt32BE((tile * 1000003) >>> 0, (y * width + x) * 4);
  }
  const raw = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) data.copy(raw, y * stride + 1, y * (stride - 1), (y + 1) * (stride - 1));
  const png = encodePNG(data, width, height), chunk = pngChunks(png).find(c => c.type === 'IDAT');
  assert.ok(chunk.data.length < deflateSync(raw, { level: 6 }).length, 'row repetition should reduce this scaled sheet');
  assert.deepEqual(Buffer.from(decodePNG(png).data), data);
});

test('APNG revisits frames by their current pixels when the caller reuses a buffer', () => {
  const width = 4, height = 10, pixels = Buffer.alloc(width * height * 4);
  const pictures = [1, 2, 1, 3, 2, 1].map(id => {
    const picture = Buffer.alloc(pixels.length, id);
    if (id !== 3) for (let i = 0; i < picture.length; i++) picture[i] = (i + id * 11) & 255;
    return picture;
  });
  const frames = pictures.map((picture, i) => ({
    duration: 20 + i,
    get data() { picture.copy(pixels); return pixels; },
  }));
  const compressed = pngChunks(encodeAPNG(frames, width, height))
    .filter(chunk => chunk.type === 'IDAT' || chunk.type === 'fdAT')
    .map(chunk => chunk.type === 'fdAT' ? chunk.data.subarray(4) : chunk.data);
  const expected = pictures.map(picture => pngChunks(encodePNG(picture, width, height)).find(chunk => chunk.type === 'IDAT').data);
  assert.deepEqual(compressed, expected);
});

test('APNG contains exact durations, loop flag and source replacement', () => {
  const chunks = pngChunks(encodeAPNG([{ data: new Uint8Array([255,0,0,255]), duration: 80 }, { data: new Uint8Array([0,0,0,0]), duration: 120 }], 1, 1, false));
  assert.equal(chunks.find(c => c.type === 'acTL').data.readUInt32BE(4), 1);
  const controls = chunks.filter(c => c.type === 'fcTL');
  assert.deepEqual(controls.map(c => c.data.readUInt16BE(20)), [80,120]);
  assert.deepEqual(controls.map(c => c.data[25]), [0,0]);
  assert.deepEqual([...inflateSync(chunks.find(c => c.type === 'fdAT').data.subarray(4))], [0,0,0,0,0]);
});
test('a half-transparent glow keeps its colour in the sheet, the frame PNGs and the animated PNG: alpha is straight, never premultiplied', async () => {
  // A premultiplied PNG stores colour × alpha: a 50% #ffcc00 glow would read (128, 102, 0, 128) and draw dark in an
  // engine that expects straight alpha, as Godot's and Unity's sprite shaders do. Two translucent layers mix the same
  // way: the colour under them is their weighted average, never scaled by the alpha that goes with it.
  const glow = { version: 1, name: 'glow', width: 2, height: 1, sheet: { scale: 2, padding: 0 }, palette: { g: '#ffcc0080', s: '#ff660040' }, frames: [{ name: 'lit', duration: 100, ops: [{ op: 'grid', rows: ['gs'] }] }, { name: 'mixed', duration: 100, layers: [{ name: 'under', ops: [{ op: 'grid', rows: ['g.'] }] }, { name: 'over', ops: [{ op: 'grid', rows: ['s.'] }] }] }] };
  const bundle = await createBundle(glow), images = name => {
    const chunks = pngChunks(bundle.files.get(name)), header = chunks[0].data;
    return chunks.filter(c => c.type === 'IDAT' || c.type === 'fdAT').map(c => {
      const raw = inflateSync(c.type === 'fdAT' ? c.data.subarray(4) : c.data);
      return [...unfilterRGBA(raw, header.readUInt32BE(0), header.readUInt32BE(4))];
    });
  };
  // Each canvas pixel is two sheet pixels wide and two rows tall (scale 2).
  const twice = cells => { const row = cells.flatMap(cell => [...cell, ...cell]); return [...row, ...row]; };
  const lit = [[255, 204, 0, 128], [255, 102, 0, 64]], mixed = [[255, 163, 0, 160], [0, 0, 0, 0]];
  assert.deepEqual(images('glow.png'), [twice([...lit, ...mixed])]);
  assert.deepEqual(images('frames/lit.png'), [twice(lit)]);
  assert.deepEqual(images('frames/mixed.png'), [twice(mixed)]);
  assert.deepEqual(images('animations/default.png'), [twice(lit), twice(mixed)]);
});
test('animated PNGs give frames of 10 ms or less 11 ms, which browsers play as written, and say so', async () => {
  // Browsers play an animation frame of 10 ms or less at 100 ms, so a 5 ms spark flickered ten times too slowly.
  const quick = { ...tiny, frames: [{ ...tiny.frames[0], duration: 5 }, { ...tiny.frames[1], duration: 11 }], animations: { once: { frames: ['a', 'b', 'a'], loop: false } } };
  const bundle = await createBundle(quick), delays = pngChunks(bundle.files.get('animations/once.png')).filter(c => c.type === 'fcTL').map(c => c.data.readUInt16BE(20));
  assert.deepEqual(delays, [11, 11, 11]);
  assert.deepEqual(Object.values(JSON.parse(bundle.files.get('sample.atlas.json')).frames).map(frame => frame.duration), [5, 11]);
  // 5 and 11 ms share no step of 9 ms or more, so the Godot SpriteFrames says its durations are fractional.
  assert.deepEqual(bundle.project.warnings, ['1 frame of 10 ms or less (a) last 11 ms in the animated PNGs: browsers play such short frames at 100 ms. The atlas, CSS and player keep the exact durations.']); assert.match(bundle.files.get('README.txt').toString(), /\nGodot: sample\.tres: the frame times of animation once share no step/);
  assert.deepEqual(bundle.notes, ['sample.tres: the frame times of animation once share no step of 9 ms or more, so Godot gets fractional frame durations, kept as 32-bit floats: each frame plays within a ten-millionth of its length. Frame times in multiples of 10 ms are exact.']);
  assert.deepEqual((await createBundle(tiny)).project.warnings, []);
});
test('bundle emits CSS for variable duration and multi-row atlas', async () => {
  const bundle = await createBundle(tiny), css = bundle.files.get('sample.css').toString();
  assert.match(css, /200ms steps\(1, end\) 1 forwards/);
  assert.match(css, /40% \{ background-position: -1px -4px/);
  assert.match(css, /100% \{ background-position: -1px -4px/);
  assert.match(css, /\.pf-sample-once \{ background-position: -1px -1px;/);
  for (const file of ['sample.png','sample.atlas.json','sample.pixel.json','animations/once.png','frames/a.png','player.js','preview.html']) assert.ok(bundle.files.has(file), file);
});
test('exports are deterministic, including ZIP bytes', async () => {
  const a = await createBundle(tiny), b = await createBundle(tiny);
  assert.deepEqual(createZip(a.files), createZip(b.files));
  const zip = createZip(a.files); assert.equal(zip.readUInt32LE(0), 0x04034b50); assert.equal(zip.readUInt32LE(zip.length - 22), 0x06054b50);
});
test('export refuses overwrite before changing any existing files', async t => {
  const root = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(root, 'pixelbolt-test-'));
  t.after(async () => { assert.ok(dir.startsWith(root + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const bundle = await createBundle(tiny); await writeBundle(bundle, dir);
  await assert.rejects(writeBundle(bundle, dir), /Output already exists/);
  const before = await readFile(path.join(dir, 'sample.png'));
  assert.deepEqual(before, bundle.files.get('sample.png'));
  await writeBundle(bundle, dir, { force: true }); await access(path.join(dir, 'preview.html'));
});
test('a failed frame producer leaves forced files, stale frames and fresh directories intact', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-bundle-rollback-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(path.join(dir, 'index.json'), '{}');
  await writeFile(path.join(dir, 'old.png'), 'previous frame');
  const bundle = {
    files: new Map([['index.json', 'new manifest'], ['nested/frames/new.png', 'new frame'],
      ['last.png', () => { throw new Error('could not produce last frame'); }]]),
    owns: { marker: 'index.json', folders: ['.'], match: /\.png$/ }
  };
  await assert.rejects(writeBundle(bundle, dir, { force: true }), /could not produce last frame/);
  assert.deepEqual((await readdir(dir)).sort(), ['index.json', 'old.png']);
  assert.equal(await readFile(path.join(dir, 'index.json'), 'utf8'), '{}');
  assert.equal(await readFile(path.join(dir, 'old.png'), 'utf8'), 'previous frame');
  const fresh = path.join(dir, 'new', 'nested');
  await assert.rejects(writeBundle(bundle, fresh), /could not produce last frame/);
  assert.deepEqual((await readdir(dir)).sort(), ['index.json', 'old.png']);
});

test('a forced export replaces an earlier export of the recipe without leaving its old frames, and touches nothing else', async t => {
  const root = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(root, 'pixelbolt-test-'));
  t.after(async () => { assert.ok(dir.startsWith(root + path.sep)); await rm(dir, { recursive: true, force: true }); });
  await writeBundle(await createBundle(tiny), dir);
  await writeFile(path.join(dir, 'notes.txt'), 'mine'); await writeFile(path.join(dir, 'frames', 'notes.txt'), 'mine');
  // Frame b becomes c and the animation is renamed: their old PNGs go, and the result says so.
  const renamed = { ...tiny, frames: [tiny.frames[0], { ...tiny.frames[1], name: 'c' }], animations: { twice: { frames: ['a', 'c'] } } };
  const written = await writeBundle(await createBundle(renamed), dir, { force: true });
  assert.deepEqual(written.removed, [path.join(dir, 'animations', 'once.png'), path.join(dir, 'frames', 'b.png')]);
  assert.deepEqual((await readdir(path.join(dir, 'frames'))).sort(), ['a.png', 'c.png', 'notes.txt']);
  assert.deepEqual(await readdir(path.join(dir, 'animations')), ['twice.png']);
  assert.equal(await readFile(path.join(dir, 'notes.txt'), 'utf8'), 'mine');
  // Without the recipe's own atlas in the folder, nothing there is taken for an earlier export.
  const other = await mkdtemp(path.join(root, 'pixelbolt-test-'));
  t.after(() => rm(other, { recursive: true, force: true }));
  await mkdir(path.join(other, 'frames')); await writeFile(path.join(other, 'frames', 'hand-drawn.png'), 'mine');
  assert.equal((await writeBundle(await createBundle(tiny), other, { force: true })).removed, undefined);
  await access(path.join(other, 'frames', 'hand-drawn.png'));
});
test('a forced export removes the TileSet, Tiled tileset, SpriteFrames, CSS and player its earlier export wrote and it does not', async t => {
  const root = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(root, 'pixelbolt-test-'));
  t.after(async () => { assert.ok(dir.startsWith(root + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const { recipe } = compileAutotile({ format: 'pixelforge-autotile', version: 1, name: 'turf', tile: 4, palette: { g: '#4a9a4a', k: '#1b1528' }, frame: 'turf-{mask}', terrain: { fill: 'g', edges: { all: { bands: ['k'] } } } });
  const top = async () => (await readdir(dir)).filter(file => !['frames', 'animations'].includes(file)).sort();
  await writeBundle(await createBundle(recipe), dir);
  assert.deepEqual(await top(), ['README.txt', 'preview.html', 'turf.atlas.json', 'turf.canvas.tres', 'turf.normal.png', 'turf.normal_y_up.png', 'turf.pixel.json', 'turf.png', 'turf.tileset.tres', 'turf.tsx']);
  // Trimming drops the grid resources. Name a short animation so the next still export must also remove
  // SpriteFrames, CSS, the player and APNG. A trimmed set with no named animation stays still.
  const trimmed = { ...recipe, sheet: { trim: true }, animations: { default: { frames: recipe.frames.slice(0, 2).map(frame => frame.name) } } };
  assert.deepEqual((await writeBundle(await createBundle(trimmed), dir, { force: true })).removed, ['turf.tileset.tres', 'turf.tsx'].map(file => path.join(dir, file)));
  // Back on a grid it is a still tile set again, with no flipbook of its tiles: its SpriteFrames, CSS, player and APNG go.
  assert.deepEqual((await writeBundle(await createBundle(recipe), dir, { force: true })).removed, ['animations/default.png', 'player.js', 'turf.css', 'turf.lit.tres', 'turf.tres'].map(file => path.join(dir, ...file.split('/'))));
  assert.deepEqual(await top(), ['README.txt', 'preview.html', 'turf.atlas.json', 'turf.canvas.tres', 'turf.normal.png', 'turf.normal_y_up.png', 'turf.pixel.json', 'turf.png', 'turf.tileset.tres', 'turf.tsx']);
  // A TileSet Godot has saved over (its header gains a uid) is the user's now, and stays; so does a file of another name.
  const tres = path.join(dir, 'turf.tileset.tres');
  await writeFile(tres, (await readFile(tres, 'utf8')).replace('[gd_resource type="TileSet" format=3]', '[gd_resource type="TileSet" format=3 uid="uid://b2x"]'));
  await writeFile(path.join(dir, 'turf.tsx.bak'), await readFile(path.join(dir, 'turf.tsx')));
  assert.deepEqual((await writeBundle(await createBundle(trimmed), dir, { force: true })).removed, [path.join(dir, 'turf.tsx')]);
  await access(tres); await access(path.join(dir, 'turf.tsx.bak'));
  // player.js is every sprite's in the folder: with another export beside it, it stays.
  await writeBundle(await createBundle(tiny), dir, { force: true });
  assert.deepEqual((await writeBundle(await createBundle(recipe), dir, { force: true })).removed, ['animations/default.png', 'turf.css', 'turf.lit.tres', 'turf.tres'].map(file => path.join(dir, ...file.split('/'))));
  await access(path.join(dir, 'player.js'));
});
test('a forced export removes the lit SpriteFrames its earlier export wrote and it does not, and keeps the CanvasTexture (P-187)', async t => {
  const root = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(root, 'pixelbolt-test-'));
  t.after(async () => { assert.ok(dir.startsWith(root + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const frame = (name, color) => ({ name, duration: 100, ops: [{ op: 'rect', x: 1, y: 1, w: 2, h: 2, color }] });
  const animated = { version: 1, name: 'sq', width: 4, height: 4, palette: { r: '#ff0000', g: '#00ff00' }, frames: [frame('a', 'r'), frame('b', 'g')], animations: { blink: { frames: ['a', 'b'], loop: true } } };
  const normal = { ...animated, palette: { n: '#8080ff', m: '#ff8080' }, frames: [frame('a', 'n'), frame('b', 'm')] };
  const stills = { ...animated, animations: {} }, flat = { ...normal, animations: {} }, lit = ['sq.canvas.tres', 'sq.normal.png', 'sq.normal_y_up.png'];
  const removed = async (spec, options) => (await writeBundle(await createBundle(spec, options), dir, { force: true })).removed?.map(file => path.relative(dir, file).split(path.sep).join('/'));
  await writeBundle(await createBundle(animated, { normal }), dir);
  assert.ok((await readFile(path.join(dir, 'sq.tres'), 'utf8')).includes('path="sq.canvas.tres" id="1_sheet"'));
  // Stills with the normal pass: no SpriteFrames, so the one that drew through the CanvasTexture goes (it stayed before).
  assert.deepEqual(await removed(stills, { normal: flat }), ['animations/blink.png', 'player.js', 'sq.css', 'sq.tres']);
  // Without the normal pass the CanvasTexture and normal maps stay: a file an editor saved, which stays, may draw
  // through them.
  assert.equal(await removed(animated), undefined);
  for (const file of lit) await access(path.join(dir, file));
  // A lit SpriteFrames Godot has saved over (a uid in its header, a res:// path) is the user's, and stays, as a plain one does.
  await writeBundle(await createBundle(animated, { normal }), dir, { force: true });
  const frames = path.join(dir, 'sq.tres');
  await writeFile(frames, (await readFile(frames, 'utf8')).replace('[gd_resource type="SpriteFrames" format=3]', '[gd_resource type="SpriteFrames" format=3 uid="uid://f2x"]').replace('path="sq.canvas.tres"', 'uid="uid://c4x" path="res://art/sq.canvas.tres"'));
  assert.deepEqual(await removed(stills), ['animations/blink.png', 'player.js', 'sq.css']);
  for (const file of [...lit, 'sq.tres']) await access(path.join(dir, file));
});
test('a forced export removes only what its own earlier export wrote, never another recipe\'s export in the same folder', async t => {
  const root = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(root, 'pixelbolt-test-'));
  t.after(async () => { assert.ok(dir.startsWith(root + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const recipe = (name, frames, animation) => ({ ...tiny, name, frames: frames.map((frame, i) => ({ ...tiny.frames[i % 2], name: frame })), animations: { [animation]: { frames, loop: false } } });
  // Two sprites share one folder (they share player.js, so the second export needs force), and a PNG is added by hand.
  await writeBundle(await createBundle(tiny), dir);
  await writeBundle(await createBundle(recipe('other', ['c', 'd'], 'twice')), dir, { force: true });
  await writeFile(path.join(dir, 'frames', 'hand-drawn.png'), 'mine');
  // Frame b becomes e: only sample's own old frame and animation go. They used to take other's c, d and twice too,
  // and the hand-drawn PNG.
  const written = await writeBundle(await createBundle(recipe('sample', ['a', 'e'], 'again')), dir, { force: true });
  assert.deepEqual(written.removed, [path.join(dir, 'animations', 'once.png'), path.join(dir, 'frames', 'b.png')]);
  assert.deepEqual((await readdir(path.join(dir, 'frames'))).sort(), ['a.png', 'c.png', 'd.png', 'e.png', 'hand-drawn.png']);
  assert.deepEqual((await readdir(path.join(dir, 'animations'))).sort(), ['again.png', 'twice.png']);
  assert.equal(await readFile(path.join(dir, 'frames', 'hand-drawn.png'), 'utf8'), 'mine');
  // A frame name both recipes use stays while the other's atlas lists it.
  await writeBundle(await createBundle(recipe('other', ['c', 'e'], 'twice')), dir, { force: true });
  assert.equal((await writeBundle(await createBundle(recipe('sample', ['a'], 'again')), dir, { force: true })).removed, undefined);
  await access(path.join(dir, 'frames', 'e.png'));
  // An atlas that can't be read lists nothing, so nothing is removed.
  await writeFile(path.join(dir, 'other.atlas.json'), '{ not json');
  assert.equal((await writeBundle(await createBundle(recipe('other', ['c'], 'twice')), dir, { force: true })).removed, undefined);
  await access(path.join(dir, 'frames', 'e.png'));
  // That export wrote a readable atlas again, so the next one removes c, which it lists. No atlas lists e any more,
  // so e stays: an unlisted PNG is never taken for a leftover.
  assert.deepEqual((await writeBundle(await createBundle(recipe('other', ['d'], 'twice')), dir, { force: true })).removed, [path.join(dir, 'frames', 'c.png')]);
  await access(path.join(dir, 'frames', 'e.png'));
  // Another atlas that can't be read might list anything, so nothing is removed either.
  await writeFile(path.join(dir, 'sample.atlas.json'), '{ not json');
  assert.equal((await writeBundle(await createBundle(recipe('other', ['c'], 'twice')), dir, { force: true })).removed, undefined);
  await access(path.join(dir, 'frames', 'd.png'));
});
test('a forced export after renaming the recipe only in letter case reads its old atlas as its own', async t => {
  const root = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(root, 'pixelbolt-test-'));
  t.after(async () => { assert.ok(dir.startsWith(root + path.sep)); await rm(dir, { recursive: true, force: true }); });
  if (!await ignoresCase(dir)) { t.diagnostic('this folder keeps letter case apart: Sample and sample are two recipes'); return; }
  // Sample.atlas.json is sample.atlas.json here, so it is not another sprite's atlas that keeps frame b.
  await writeBundle(await createBundle({ ...tiny, name: 'Sample' }), dir);
  const renamed = { ...tiny, frames: [tiny.frames[0], { ...tiny.frames[1], name: 'c' }], animations: { once: { frames: ['a', 'c'], loop: false } } };
  assert.deepEqual((await writeBundle(await createBundle(renamed), dir, { force: true })).removed, [path.join(dir, 'frames', 'b.png')]);
  assert.deepEqual((await readdir(path.join(dir, 'frames'))).sort(), ['a.png', 'c.png']);
});
test('a forced export after a rename that only changes letter case writes the new names and keeps every file', async t => {
  const root = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(root, 'pixelbolt-test-'));
  t.after(async () => { assert.ok(dir.startsWith(root + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const spelled = (name, frame, animation) => ({ ...tiny, name, frames: [{ ...tiny.frames[0], name: frame }, tiny.frames[1]], animations: { [animation]: { frames: [frame, 'b'], loop: false } } });
  await writeBundle(await createBundle(spelled('Sample', 'A', 'Once')), dir);
  // Where letter case is ignored, writing frames/a.png kept the old name A.png, and the cleanup then deleted that file
  // as the old frame's, so the export reported success with the frame and animation missing.
  const written = await writeBundle(await createBundle(spelled('sample', 'a', 'once')), dir, { force: true });
  for (const file of written) await access(file);
  const frames = (await readdir(path.join(dir, 'frames'))).sort(), animations = await readdir(path.join(dir, 'animations')), top = await readdir(dir);
  assert.ok(['a.png', 'b.png'].every(name => frames.includes(name)) && animations.includes('once.png'), [...frames, ...animations].join());
  assert.ok(['sample.png', 'sample.atlas.json', 'sample.pixel.json'].every(name => top.includes(name)), top.join());
  // Where case matters, Sample is another recipe, and its export stays as any other renamed recipe's does.
  if (await ignoresCase(dir)) {
    assert.deepEqual(frames, ['a.png', 'b.png']); assert.deepEqual(animations, ['once.png']);
    assert.ok(!top.includes('Sample.png'), top.join()); assert.equal(written.removed, undefined);
  }
});
test('a forced export preserves another file with an uppercase PNG extension', async t => {
  const root = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(root, 'pixelbolt-test-'));
  t.after(async () => { assert.ok(dir.startsWith(root + path.sep)); await rm(dir, { recursive: true, force: true }); });
  await writeBundle(await createBundle(tiny), dir);
  // Exports write .png; a photo.PNG put among the frames is someone else's, even where case is ignored.
  await writeFile(path.join(dir, 'frames', 'photo.PNG'), 'mine');
  assert.equal((await writeBundle(await createBundle(tiny), dir, { force: true })).removed, undefined);
  assert.equal(await readFile(path.join(dir, 'frames', 'photo.PNG'), 'utf8'), 'mine');
});
test('a forced export preserves other recipes and sequences differing only in case on a case-sensitive filesystem', async t => {
  const sensitive = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-case-'));
  t.after(() => rm(sensitive, { recursive: true, force: true }));
  // Windows may allow per-directory case sensitivity. fsutil can exit zero on access denial.
  if (process.platform === 'win32' && await ignoresCase(sensitive)) {
    spawnSync('fsutil.exe', ['file', 'setCaseSensitiveInfo', sensitive, 'enable'], { windowsHide: true });
  }
  if (await ignoresCase(sensitive)) {
    t.skip('This directory treats Sample.png and sample.png as the same file');
    return;
  }
  await writeFile(path.join(sensitive, 'Sample.png'), 'mine');
  await writeBundle(await createBundle(tiny), sensitive);
  await writeBundle(await createBundle(tiny), sensitive, { force: true });
  assert.equal(await readFile(path.join(sensitive, 'Sample.png'), 'utf8'), 'mine');
  const coin = JSON.parse(await readFile(new URL('../examples/coin.json', import.meta.url), 'utf8'));
  const named = (name, animation, seconds) => createSequence(renderProject({ ...coin, name, animations: { [animation]: coin.animations.spin } }), { fps: 10, seconds });
  // A folder made inside a case-sensitive one is case-sensitive too.
  const video = path.join(sensitive, 'video'); await mkdir(video);
  assert.equal(await ignoresCase(video), false);
  await writeBundle(named('Coin', 'Spin', 2), video);
  await writeBundle(named('coin', 'spin', 1), video, { force: true });
  assert.equal((await readdir(video)).filter(name => name.startsWith('Coin-Spin_')).length, 20);
  assert.equal((await readdir(video)).filter(name => name.startsWith('coin-spin_')).length, 10);
});
test('an export never writes over its own inputs, even with force', async t => {
  const root = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(root, 'pixelbolt-test-'));
  t.after(async () => { assert.ok(dir.startsWith(root + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const source = path.join(dir, 'sample.pixel.json'), text = JSON.stringify({ ...tiny, palette: { $ref: 'pal.json' } });
  await writeFile(source, text);
  await assert.rejects(writeBundle(await createBundle(tiny), dir, { force: true, inputs: [source] }), /would replace its own input .*sample\.pixel\.json/);
  assert.equal(await readFile(source, 'utf8'), text);
  assert.deepEqual(await readdir(dir), ['sample.pixel.json']);
  // The CLI passes the recipe and the files it references, so rendering into the recipe's own folder is refused.
  await writeFile(path.join(dir, 'pal.json'), JSON.stringify({ r: '#f00' }));
  const cli = spawnSync(process.execPath, [fileURLToPath(new URL('../bin/pixelbolt.js', import.meta.url)), 'render', source, '--out', dir, '--force'], { encoding: 'utf8' });
  assert.equal(cli.status, 1); assert.match(JSON.parse(cli.stderr).error, /would replace its own input/);
  assert.equal(await readFile(source, 'utf8'), text);
  assert.deepEqual((await readdir(dir)).sort(), ['pal.json', 'sample.pixel.json']);
});
test('an export never writes over its own inputs under another spelling: a linked folder or a hard link', async t => {
  const root = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(root, 'pixelbolt-test-'));
  t.after(async () => { assert.ok(dir.startsWith(root + path.sep)); await rm(dir, { recursive: true, force: true }); });
  await mkdir(path.join(dir, 'art'));
  const source = path.join(dir, 'art', 'sample.pixel.json'), text = JSON.stringify(tiny);
  await writeFile(source, text);
  // The paths used to be compared as written, so a folder link (or a short 8.3 name) to the recipe's folder got past.
  await symlink(path.join(dir, 'art'), path.join(dir, 'alias'), 'junction');
  await assert.rejects(writeBundle(await createBundle(tiny), path.join(dir, 'alias'), { force: true, inputs: [source] }), /would replace its own input .*sample\.pixel\.json/);
  // A hard link to the recipe in the export folder is the recipe too.
  await mkdir(path.join(dir, 'out')); await link(source, path.join(dir, 'out', 'sample.pixel.json'));
  await assert.rejects(writeBundle(await createBundle(tiny), path.join(dir, 'out'), { force: true, inputs: [source] }), /would replace its own input .*sample\.pixel\.json/);
  assert.equal(await readFile(source, 'utf8'), text);
  assert.deepEqual(await readdir(path.join(dir, 'art')), ['sample.pixel.json']);
  assert.deepEqual(await readdir(path.join(dir, 'out')), ['sample.pixel.json']);
});
test('CLI commands that write one file never write over a file they read, even with force; patch may save over its recipe', async t => {
  const root = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(root, 'pixelbolt-test-'));
  t.after(async () => { assert.ok(dir.startsWith(root + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const cli = (...args) => spawnSync(process.execPath, [fileURLToPath(new URL('../bin/pixelbolt.js', import.meta.url)), ...args], { cwd: dir, encoding: 'utf8' });
  const poses = JSON.parse(await readFile(new URL('../examples/swing.poses.json', import.meta.url), 'utf8'));
  await writeFile(path.join(dir, 'palette.json'), JSON.stringify(poses.palette));
  const files = { 'swing.poses.json': JSON.stringify({ ...poses, palette: { $ref: 'palette.json' } }), 'recipe.json': JSON.stringify(tiny), 'changes.json': JSON.stringify([{ set: 'frames[a].duration', value: 90 }]) };
  for (const [name, text] of Object.entries(files)) await writeFile(path.join(dir, name), text);
  const before = Object.fromEntries(await Promise.all(['palette.json', ...Object.keys(files)].map(async name => [name, await readFile(path.join(dir, name), 'utf8')])));
  for (const args of [
    // The editable source replaced by the compiled recipe, or the shared palette by a recipe whose $ref is itself.
    ['compile', 'swing.poses.json', '--out', 'swing.poses.json', '--force'],
    ['compile', 'swing.poses.json', '--out', 'palette.json', '--force'],
    ['overlay', 'recipe.json', '--changes', 'changes.json', '--out', 'recipe.json', '--force'],
    ['overlay', 'recipe.json', '--changes', 'changes.json', '--out', 'changes.json', '--force'],
    ['patch', 'recipe.json', '--changes', 'changes.json', '--out', 'changes.json', '--force'],
    // Where letter case is ignored, SWING.poses.json is the source.
    ...(await ignoresCase(dir) ? [['compile', 'swing.poses.json', '--out', 'compiled.json', '--metadata', 'SWING.poses.json', '--force']] : [])
  ]) {
    const run = cli(...args);
    assert.equal(run.status, 1, args.join(' '));
    assert.match(JSON.parse(run.stderr).error, /is a file this command reads; even --force never writes over it/, args.join(' '));
  }
  for (const [name, text] of Object.entries(before)) assert.equal(await readFile(path.join(dir, name), 'utf8'), text, name);
  assert.deepEqual((await readdir(dir)).sort(), Object.keys(before).sort());
  // Saving a patch over the recipe it edits is an edit in place, which --force allows.
  const patched = cli('patch', 'recipe.json', '--changes', 'changes.json', '--out', 'recipe.json', '--force');
  assert.equal(patched.status, 0, patched.stderr);
  assert.equal(JSON.parse(await readFile(path.join(dir, 'recipe.json'), 'utf8')).frames[0].duration, 90);
  // render reads an --expect file too: one in the export folder under the name of a file the export writes stays.
  await mkdir(path.join(dir, 'out')); await writeFile(path.join(dir, 'out', 'sample.atlas.json'), '{"width": 2}');
  const rendered = cli('render', 'recipe.json', '--out', 'out', '--expect', path.join('out', 'sample.atlas.json'), '--force');
  assert.equal(rendered.status, 1); assert.match(JSON.parse(rendered.stderr).error, /would replace its own input .*sample\.atlas\.json/);
  assert.equal(await readFile(path.join(dir, 'out', 'sample.atlas.json'), 'utf8'), '{"width": 2}');
});
test('CLI outputs that are one file under two names are refused, even with force, and nothing is written', async t => {
  const root = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(root, 'pixelbolt-test-'));
  t.after(async () => { assert.ok(dir.startsWith(root + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const cli = (...args) => spawnSync(process.execPath, [fileURLToPath(new URL('../bin/pixelbolt.js', import.meta.url)), ...args], { cwd: dir, encoding: 'utf8' });
  await writeFile(path.join(dir, 'swing.poses.json'), await readFile(new URL('../examples/swing.poses.json', import.meta.url)));
  // The paths were compared as written, so a hard link let compile write the recipe and then the metadata into one
  // file, and the reply said ok.
  await writeFile(path.join(dir, 'recipe.json'), '{}'); await link(path.join(dir, 'recipe.json'), path.join(dir, 'meta.json'));
  const run = cli('compile', 'swing.poses.json', '--out', 'recipe.json', '--metadata', 'meta.json', '--force');
  assert.equal(run.status, 1, run.stdout);
  assert.match(JSON.parse(run.stderr).error, /meta\.json is the same file on disk as another output; output paths must be distinct/);
  assert.equal(await readFile(path.join(dir, 'recipe.json'), 'utf8'), '{}');
  // Two new files are two files.
  const fresh = cli('compile', 'swing.poses.json', '--out', 'a.json', '--metadata', 'b.json');
  assert.equal(fresh.status, 0, fresh.stderr);
  assert.notDeepEqual(JSON.parse(await readFile(path.join(dir, 'a.json'), 'utf8')), JSON.parse(await readFile(path.join(dir, 'b.json'), 'utf8')));
});
test('all bundled examples validate and produce complete exports', async () => {
  for (const name of ['forest-spirit','ember','coin']) {
    const project = JSON.parse(await readFile(new URL(`../examples/${name}.json`, import.meta.url), 'utf8'));
    const bundle = await createBundle(project); assert.equal(bundle.project.warnings.length, 0);
    assert.equal(bundle.files.get(`${name}.png`).subarray(1,4).toString(), 'PNG');
  }
});

test('formatJSON keeps short records on one line and grids one row per line, and parses back to the same value', () => {
  const recipe = { version: 1, name: 'x', width: 8, height: 8, palette: { a: '#fff' }, symbols: { dot: ['a'], box: ['aa', 'aa'] },
    frames: [{ name: 'f', duration: 100, ops: [{ op: 'stamp', symbol: 'box', x: 1, y: 1 }, { op: 'grid', rows: ['a.', '.a'] }] }], animations: { idle: { frames: ['f'] } } };
  const text = formatJSON(recipe);
  assert.deepEqual(JSON.parse(text), recipe);
  assert.equal(text, `{
  "version": 1,
  "name": "x",
  "width": 8,
  "height": 8,
  "palette": { "a": "#fff" },
  "symbols": {
    "dot": ["a"],
    "box": [
      "aa",
      "aa"
    ]
  },
  "frames": [
    {
      "name": "f",
      "duration": 100,
      "ops": [
        { "op": "stamp", "symbol": "box", "x": 1, "y": 1 },
        {
          "op": "grid",
          "rows": [
            "a.",
            ".a"
          ]
        }
      ]
    }
  ],
  "animations": { "idle": { "frames": ["f"] } }
}
`);
  assert.equal(formatJSON({ a: [], b: {}, c: undefined }), '{ "a": [], "b": {} }\n');
  assert.ok(formatJSON({ frames: Array.from({ length: 40 }, (_, i) => `frame-${i}`) }).split('\n').every(line => line.length <= 120));
});

test('a reply names the frames folder once, by one entry, and more than 16 animations the same way', () => {
  const out = path.resolve('bundle'), at = files => files.map(file => path.join(out, file));
  const few = outputSummary(out, at(['hero.png', 'hero.atlas.json', 'frames/a.png', 'frames/b.png', 'animations/idle.png', 'player.js', 'README.txt', 'preview.html']), false);
  assert.deepEqual(few, { sheet: 'hero.png', atlas: 'hero.atlas.json', files: ['hero.png', 'hero.atlas.json', 'frames/<frame name>.png', 'animations/idle.png', 'preview.html'] });
  const many = outputSummary(out, at(['hero.png', 'frames/a.png', ...Array.from({ length: 17 }, (_, i) => `animations/a${i}.png`)]), false);
  assert.deepEqual(many.files, ['hero.png', 'frames/<frame name>.png', 'animations/<animation name>.png']);
  // Asked for every file, each is listed and no entry stands for them.
  assert.equal(outputSummary(out, at(['hero.png', 'frames/a.png', 'frames/b.png']), true).files.length, 3);
});
// Six 4x4 icons on an opaque background, as an icon set, UI states or a 9-slice panel's pieces are drawn.
const icons = { version: 1, name: 'icons', width: 4, height: 4, palette: { r: '#ff0000', b: '#0000ff' }, background: 'r',
  frames: ['sword', 'shield', 'potion', 'key', 'gem', 'scroll'].map((name, i) => ({ name, ops: [{ op: 'pixel', x: i % 4, y: 1, color: 'b' }] })),
  sheet: { columns: 3, padding: 0 }, animations: {} };
test('"animations": {} makes the frames stills: no SpriteFrames, CSS, animated PNGs or player, and an atlas of frames alone', async () => {
  const project = renderProject(icons);
  assert.equal(project.stills, true);
  assert.equal(renderProject({ ...icons, animations: undefined }).stills, undefined);
  assert.deepEqual(describeAnimations(project, icons), {});
  const bundle = await createBundle(icons), files = [...bundle.files.keys()];
  assert.deepEqual(files.filter(file => !file.startsWith('frames/')), ['icons.png', 'icons.atlas.json', 'icons.normal.png', 'icons.normal_y_up.png', 'icons.canvas.tres', 'icons.pixel.json', 'preview.html', 'README.txt']);
  assert.deepEqual(files.filter(file => file.startsWith('frames/')), icons.frames.map(frame => `frames/${frame.name}.png`));
  const atlas = JSON.parse(bundle.files.get('icons.atlas.json'));
  assert.deepEqual(Object.keys(atlas), ['frames', 'meta']); assert.equal(atlas.meta.frameTags, undefined);
  assert.deepEqual(Object.keys(atlas.frames), icons.frames.map(frame => frame.name));
  const readme = bundle.files.get('README.txt').toString();
  assert.match(readme, /^icons\.png: opaque RGBA sheet of 6 stills$/m);
  assert.match(readme, /^frames\/: one PNG per still, named by frame \(frames\/sword\.png\)$/m);
  assert.match(readme, /Sprite2D the texture icons\.png with Region Enabled/);
  assert.doesNotMatch(readme, /AnimatedSprite2D|play\(|player\.js|\.css|animations\/|Timing/);
  const preview = bundle.files.get('preview.html').toString();
  assert.match(preview, /<p>Sheet of 6 stills\.<\/p><figure><img src="icons\.png"/); assert.doesNotMatch(preview, /tileset|animations\//);
  // A forced export of the same recipe as a flipbook, then back as stills, removes what only the flipbook wrote.
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-stills-'));
  try {
    await writeBundle(await createBundle({ ...icons, animations: undefined }), dir);
    await writeBundle(bundle, dir, { force: true });
    assert.deepEqual((await readdir(dir)).sort(), ['README.txt', 'frames', 'icons.atlas.json', 'icons.canvas.tres', 'icons.normal.png', 'icons.normal_y_up.png', 'icons.pixel.json', 'icons.png', 'preview.html']);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
test('only sheets with very faint visible pixels get the Godot edge colour tip', async () => {
  for (const alpha of ['00', '01', '13', '14', 'ff']) {
    const frames = [tiny.frames[0], { ...tiny.frames[1], ops: [{ op: 'pixel', color: '#fedcba' + alpha }] }];
    const { files, notes } = await createBundle({ ...tiny, frames });
    assert.equal(/sample\.png .*Fix Alpha Border/.test(files.get('README.txt')), ['01', '13'].includes(alpha));
    assert.deepEqual(notes, []);
    assert.ok(!files.has('sample.png.import'));
  }
});
test('README.txt calls the sheet transparent only when it holds a pixel that is not fully opaque', async () => {
  const readme = async recipe => (await createBundle(recipe)).files.get('README.txt').toString();
  assert.match(await readme({ ...icons, animations: { all: { frames: ['sword', 'gem'] } } }), /^icons\.png: opaque RGBA sprite sheet$/m);
  // Padding round each frame is see-through, and so is a transparent background.
  assert.match(await readme({ ...icons, animations: undefined, sheet: { padding: 1 } }), /^icons\.png: transparent RGBA sprite sheet$/m);
  assert.match(await readme({ ...icons, background: 'transparent' }), /^icons\.png: transparent RGBA sheet of 6 stills$/m);
  assert.match(await readme(tiny), /^sample\.png: transparent RGBA sprite sheet$/m);
});
