import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { encodePNG } from '../src/png.js';
import { decodePNG } from '../src/import.js';
import { packRecipe, readFrames, savePack, timed } from '../src/pack.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = (...args) => { const run = spawnSync(process.execPath, ['bin/pixelbolt.js', ...args], { cwd: root, encoding: 'utf8' }); return { status: run.status, reply: JSON.parse(run.stdout || run.stderr) }; };
// A frame of its own: a block that moves, in `colors` colours, on transparent ground.
function picture(step, { width = 12, height = 10, colors = 3 } = {}) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 2; y < height; y++) for (let x = step % 5; x < width - 2; x++) { const c = (x + y * width + step * 7) % colors; data.set([c % 256, 40 + (c >> 8), 200 - c % 200, 255], (y * width + x) * 4); }
  return { width, height, data };
}
async function folder(t, files) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-pack-')); t.after(() => rm(dir, { recursive: true, force: true }));
  for (const [name, image] of Object.entries(files)) { await mkdir(path.dirname(path.join(dir, name)), { recursive: true }); await writeFile(path.join(dir, name), encodePNG(image.data, image.width, image.height)); }
  return dir;
}
const visible = ({ data }) => { const out = []; for (let i = 0; i < data.length; i += 4) out.push(data[i + 3] ? data.slice(i, i + 4).join() : ''); return out; };

test('pack keeps every visible pixel, groups frames by name in number order and times them', async t => {
  const walk = Array.from({ length: 11 }, (_, i) => picture(i)), dir = await folder(t, { ...Object.fromEntries(walk.map((image, i) => [`in/walk_${i}.png`, image])), 'in/hit-01.png': picture(20), 'in/hit-02.png': picture(21), 'in/walk_sheet.png': picture(0, { width: 48 }) });
  await writeFile(path.join(dir, 'times.json'), '{"hit": {"ms": [40, 200], "loop": false}}');
  const { status, reply } = cli('pack', path.join(dir, 'in'), '--out', path.join(dir, 'out'), '--name', 'hero', '--fps', '30', '--timing', path.join(dir, 'times.json'), '--gif-scale', '2');
  assert.equal(status, 0, reply.error);
  assert.deepEqual([reply.width, reply.height, reply.frames, reply.sheet], [12, 10, 13, 'hero.png']);
  assert.deepEqual(reply.animations.hit, { frames: 2, duration: 240, loop: false });
  assert.deepEqual(reply.animations.walk, { frames: 11, duration: 367, loop: true });
  assert.match(reply.notes.join(), /walk_sheet\.png was left out: it is 48×10, not 12×10/);
  for (const [i, image] of walk.entries()) assert.deepEqual(visible(decodePNG(await readFile(path.join(dir, 'out', 'frames', `walk-${String(i).padStart(2, '0')}.png`)))), visible(image), `walk ${i}`);
  assert.deepEqual((await readdir(path.join(dir, 'out', 'gifs'))).sort(), ['hit.gif', 'walk.gif']);
  // The source of finished frames is whatever drew them, so the README does not call the recipe that.
  assert.match(await readFile(path.join(dir, 'out', 'README.txt'), 'utf8'), /hero\.pixel\.json: these frames as an editable recipe; their source is what drew them/);
  assert.equal(cli('pack', path.join(dir, 'in'), '--out', path.join(dir, 'out'), '--name', 'hero').reply.ok, false);
});

test('pack reads a folder for each animation, past the finished sheets beside them', async t => {
  const dir = await folder(t, { 'sheet.png': picture(0, { width: 60 }), 'idle/00.png': picture(1), 'idle/01.png': picture(2), 'run/run_1.png': picture(3), 'run/run_3.png': picture(4) });
  const { animations, notes } = readFrames(dir);
  assert.deepEqual(Object.fromEntries(Object.entries(animations).map(([key, a]) => [key, a.frames.length])), { idle: 2, run: 2 });
  assert.match(notes.join('\n'), /sheet\.png left out/);
  assert.match(notes.join('\n'), /"run" goes from run_1\.png to run_3\.png/);
});

test('a still packs without animations, and a picture past 256 colours without a recipe to edit', async t => {
  const dir = await folder(t, { 'in/shield.png': picture(3) });
  const still = await savePack(path.join(dir, 'one'), 'shield', timed(readFrames(path.join(dir, 'in')).animations));
  assert.deepEqual(still.animations, {});
  assert.ok(!still.files.some(file => file.endsWith('.gif')));
  const many = [picture(0, { width: 40, height: 40, colors: 900 }), picture(1, { width: 40, height: 40, colors: 900 })], rich = await savePack(path.join(dir, 'many'), 'scene', { play: { frames: many, ms: 80 } });
  assert.match(rich.notes.join(), /no scene\.pixel\.json/);
  // Its GIF is drawn in close colours, 255 at most, and says so.
  assert.match(rich.notes.join(), /gifs\/play\.gif shows close colours, at most 255/);
  assert.ok(rich.files.some(file => file.endsWith('scene.png')) && !rich.files.some(file => /\.pixel\.json$/.test(file)));
  const gif = await readFile(path.join(dir, 'many', 'gifs', 'play.gif'));
  assert.equal(gif.subarray(0, 6).toString(), 'GIF89a');
  assert.deepEqual(visible(decodePNG(await readFile(path.join(dir, 'many', 'frames', 'play-1.png')))), visible(many[1]));
});

test('pack takes a scene longer than a recipe holds, with every pixel and time in its atlas', async t => {
  const dir = await folder(t, {}), frames = Array.from({ length: 20 }, (_, i) => picture(i, { width: 480, height: 480 }));
  const packed = await savePack(path.join(dir, 'long'), 'storm', { sail: { frames, ms: 70, loop: true } });
  assert.deepEqual([packed.frames, packed.animations], [20, { sail: { frames: 20, duration: 1400, loop: true } }]);
  const sheet = decodePNG(await readFile(path.join(dir, 'long', 'storm.png'))), atlas = JSON.parse(await readFile(path.join(dir, 'long', 'storm.atlas.json'), 'utf8'));
  for (const i of [0, 7, 19]) {
    const { frame: { x, y, w, h } } = atlas.frames[`sail-${String(i).padStart(2, '0')}`], cell = new Uint8ClampedArray(w * h * 4);
    for (let v = 0; v < h; v++) cell.set(sheet.data.subarray(((y + v) * sheet.width + x) * 4, ((y + v) * sheet.width + x + w) * 4), v * w * 4);
    assert.ok(Buffer.from(cell.buffer).equals(Buffer.from(frames[i].data.buffer)), `frame ${i}`);
  }
  for (const file of ['README.txt', 'preview.html']) assert.doesNotMatch(await readFile(path.join(dir, 'long', file), 'utf8'), /pixel\.json/);
  const gif = await readFile(path.join(dir, 'long', 'gifs', 'sail.gif'));
  assert.deepEqual([gif.readUInt16LE(6), gif.readUInt16LE(8)], [1440, 1440]);
  assert.throws(() => packRecipe('x', { a: { frames: Array(257).fill(picture(0)) } }), /257 frames; one sheet holds at most 256/);
  await assert.rejects(savePack(path.join(dir, 'vast'), 'x', { a: { frames: Array(80).fill(frames[0]) } }), /make a sheet of .* pixels; one holds at most 16,777,216/);
});

test('pack says which frame or time is wrong, and writes nothing', async t => {
  const dir = await folder(t, { 'size/a_0.png': picture(0), 'size/a_1.png': picture(1, { width: 14 }), 'twice/a_1.png': picture(0), 'twice/a_01.png': picture(1), 'good/a_0.png': picture(0), 'good/a_1.png': picture(1) });
  await mkdir(path.join(dir, 'none'));
  const fails = (from, pattern, ...more) => { const { status, reply } = cli('pack', path.join(dir, from), '--out', path.join(dir, 'out'), ...more); assert.equal(status, 1); assert.match(reply.error, pattern); };
  fails('size', /a_1\.png is 14×10, but the first frame is 12×10/);
  fails('twice', /a_01\.png and a_1\.png are both frame 1 of "a"|a_1\.png and a_01\.png are both frame 1 of "a"/);
  fails('none', /no PNG frames in .*walk_00\.png/);
  fails('absent', /no folder at/);
  fails('good', /timing\.a: 3 times for 2 frames/, '--timing', '{"a":[1,2,3]}');
  fails('good', /timing\.b: the folder has no animation of that name; it has a/, '--timing', '{"b":80}');
  fails('good', /a frame 0 has no time in whole milliseconds/, '--timing', '{"a":0.5}');
  await assert.rejects(readdir(path.join(dir, 'out')), { code: 'ENOENT' });
  assert.throws(() => packRecipe('x', {}), /no frames/);
});
