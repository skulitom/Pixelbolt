import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { encodePNG } from '../src/png.js';
import { decodePNG } from '../src/import.js';
import { readFrames, savePack, timed } from '../src/pack.js';
import { packGIFColors } from '../src/pack-colors.js';
import { decodeGIF } from './fixtures/decode-gif.js';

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

test('pack --force removes an earlier export\'s frames, but never a frame it was given', async t => {
  const dir = await folder(t, { ...Object.fromEntries([0, 1, 2, 3, 4].map(i => [`in/walk_${i}.png`, picture(i)])), 'in/hero.png': picture(9), 'less/walk_0.png': picture(5), 'less/walk_1.png': picture(6) });
  const out = path.join(dir, 'out'), frames = path.join(out, 'frames'), pack = from => cli('pack', from, '--out', out, '--name', 's', '--force');
  assert.equal(pack(path.join(dir, 'in')).status, 0);
  // The frames of that export as the source of the next: three are gone, and a still was drawn again, larger.
  for (const i of [0, 1, 2]) await rm(path.join(frames, `walk-${i}.png`));
  const larger = picture(9, { width: 30, height: 30 }); await writeFile(path.join(frames, 'hero-0.png'), encodePNG(larger.data, 30, 30));
  const files = async () => Object.fromEntries(await Promise.all((await readdir(out, { recursive: true, withFileTypes: true })).filter(entry => entry.isFile()).map(async entry => { const file = path.join(entry.parentPath ?? entry.path, entry.name); return [path.relative(out, file), (await readFile(file)).toString('base64')]; })));
  const before = await files();
  for (const from of [frames, path.join(out, 'animations', '..', 'frames')]) {
    const { status, reply } = pack(from);
    assert.equal(status, 1, JSON.stringify(reply));
    assert.match(reply.error, /would remove its own input .*(hero-0|walk-[34])\.png/);
    assert.deepEqual(await files(), before);
  }
  // A still left out because the frames are in folders below was given too, and so was a sheet beside them.
  await mkdir(path.join(frames, 'walk')); for (const i of [3, 4]) await rename(path.join(frames, `walk-${i}.png`), path.join(frames, 'walk', `${i}.png`));
  const moved = await files(), below = pack(frames);
  assert.equal(below.status, 1, JSON.stringify(below.reply)); assert.match(below.reply.error, /would remove its own input .*hero-0\.png/);
  assert.deepEqual(await files(), moved);
  await mkdir(path.join(dir, 'art', 'run'), { recursive: true }); for (const i of [0, 1]) await writeFile(path.join(dir, 'art', 'run', `${i}.png`), encodePNG(picture(i).data, 12, 10));
  await writeFile(path.join(dir, 'art', 's.png'), encodePNG(larger.data, 30, 30));
  const sheet = await readFile(path.join(dir, 'art', 's.png')), over = cli('pack', path.join(dir, 'art'), '--out', path.join(dir, 'art'), '--name', 's', '--force');
  assert.equal(over.status, 1, JSON.stringify(over.reply)); assert.match(over.reply.error, /would replace its own input .*s\.png/);
  assert.deepEqual(await readFile(path.join(dir, 'art', 's.png')), sheet);
  // Frames from anywhere else still replace the earlier export, leftovers and all.
  const { status, reply } = pack(path.join(dir, 'less'));
  assert.equal(status, 0, reply.error);
  assert.deepEqual(reply.removed, ['frames/hero-0.png']);
  assert.deepEqual((await readdir(frames)).sort(), ['walk', 'walk-0.png', 'walk-1.png']);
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
  const many = [picture(0, { width: 40, height: 40, colors: 900 }), picture(1, { width: 40, height: 40, colors: 900 })];
  many[1].data.set([100, 170, 230, 90]);
  const rich = await savePack(path.join(dir, 'many'), 'scene', { play: { frames: many, ms: 80 } });
  assert.match(rich.notes.join(), /no scene\.pixel\.json/);
  // Its GIF is drawn in close colours, 255 at most, and says so.
  assert.match(rich.notes.join(), /gifs\/play\.gif shows close colours, at most 255/);
  assert.match(rich.notes.join(), /gifs\/play\.gif: 1 partly transparent pixel/);
  assert.ok(rich.files.some(file => file.endsWith('scene.png')) && !rich.files.some(file => /\.pixel\.json$/.test(file)));
  const gif = await readFile(path.join(dir, 'many', 'gifs', 'play.gif'));
  assert.equal(gif.subarray(0, 6).toString(), 'GIF89a');
  assert.deepEqual(visible(decodePNG(await readFile(path.join(dir, 'many', 'frames', 'play-1.png')))), visible(many[1]));
});

test('only overfull GIF frames lose colours, with shared paint steady and one-pixel highlights intact', async t => {
  const dir = await folder(t, {}), frames = [255, 300, 300, 256, 10].map((colors, f) => {
    const data = new Uint8ClampedArray(320 * 4);
    for (let i = 0; i < 320; i++) {
      const c = i % colors;
      data.set(c < 220 ? [c, 18, 0, 255] : [c - 220, 65 + f * 45, 0, 255], i * 4);
    }
    if (f === 0) data[319 * 4 + 3] = 0;
    if (colors > 256) data.set([245, 239, 255 - f, 255], 299 * 4);
    return { width: 20, height: 16, data };
  });
  const source = frames.map(f => f.data.slice());
  async function play(name, order) {
    const out = path.join(dir, name);
    const result = await savePack(out, 'lamp', { glow: { frames: order, loop: false } }, { scale: 1 });
    assert.match(result.notes.join(), /shows close colours, at most 255, in 2 of 5 frames/);
    return decodeGIF(await readFile(path.join(out, 'gifs', 'glow.gif'))).frames.map(f => f.pixels);
  }
  const forward = await play('forward', frames);
  assert.deepEqual(forward, (await play('backward', [...frames].reverse())).reverse());
  for (const [f, pixels] of forward.entries()) {
    assert.deepEqual(frames[f].data, source[f]);
    const rich = f === 1 || f === 2;
    assert.ok(new Set(pixels).size <= (rich ? 255 : 256));
    for (const [i, shown] of pixels.entries()) {
      const original = source[f].slice(i * 4, i * 4 + 4);
      if (rich && i >= 220 && i < 299) {
        assert.ok(Buffer.from(shown, 'hex').every((v, c) => Math.abs(v - original[c]) <= 2));
      } else assert.equal(shown, original[3] ? Buffer.from(original.slice(0, 3)).toString('hex') : 'clear', f + '/' + i);
    }
  }
});

test('a high-colour pack bounds its palette work, keeping exact frames and original alpha', () => {
  // Over 65,536 distinct colours, all clustered in just 128 bins and one highlight. A bin keeps its mean, even off centre.
  const data = new Uint8ClampedArray((65536 + 1) * 4);
  for (let i = 0; i < 65536; i++) data.set([i >> 8, i >> 3 & 31, i & 7, i & 1 ? 255 : 128], i * 4);
  data.set([255, 170, 19, 255], 65536 * 4);
  const exact = new Uint8ClampedArray(data.length);
  exact.set([1, 2, 3, 128]);
  const source = { frames: [{ data }, { data: exact }] };
  const { project, reduced } = packGIFColors(source, { frames: [0, 1] }, null);
  assert.equal(reduced, 1);
  assert.deepEqual(project.frames[1].data, exact);
  assert.deepEqual([...project.frames[0].data.slice(0, 8)], [4, 4, 4, 128, 4, 4, 4, 255]);
  assert.deepEqual([...project.frames[0].data.slice(-4)], [255, 170, 19, 255]);
  assert.deepEqual([...data.slice(0, 8)], [0, 0, 0, 128, 0, 0, 1, 255]);
});

test('pack blends glows onto the GIF background before choosing close colours and reports GIF timing', async t => {
  // Two colours become 511 over black. Choosing a palette before blending used to lose the entire GIF.
  const dir = await folder(t, {}), frames = [0, 1].map(step => {
    const data = new Uint8ClampedArray(256 * 2 * 4);
    for (let x = 0; x < 256; x++) {
      const alpha = step ? 255 - x : x;
      data.set([255, 0, 0, alpha], x * 4);
      data.set([0, 255, 0, alpha], (256 + x) * 4);
    }
    return { data, width: 256, height: 2 };
  });
  for (const background of ['transparent', '000000']) {
    const out = path.join(dir, background), { notes } = await savePack(out, 'light', { glow: { frames, ms: 55 } }, { scale: 1, background });
    assert.match(notes.join(), /gifs\/glow\.gif: 2 of 2 frame durations were rounded/);
    const gif = decodeGIF(await readFile(path.join(out, 'gifs', 'glow.gif')));
    assert.deepEqual(gif.frames.map(f => f.delay), [60, 50]);
    if (background === 'transparent') {
      assert.match(notes.join(), /gifs\/glow\.gif: 1016 partly transparent pixels/);
      assert.deepEqual(gif.frames[0].pixels.slice(127, 129), ['clear', 'ff0000']);
    } else {
      assert.match(notes.join(), /gifs\/glow\.gif shows close colours/);
      assert.doesNotMatch(notes.join(), /partly transparent/);
      assert.deepEqual(gif.frames[0].pixels.slice(0, 256), gif.frames[1].pixels.slice(0, 256).reverse());
      for (const [i, frame] of gif.frames.entries()) {
        assert.deepEqual(visible(decodePNG(await readFile(path.join(out, 'frames', `glow-${i}.png`)))), visible(frames[i]));
        for (const [p, pixel] of frame.pixels.entries()) {
          const alpha = frames[i].data[p * 4 + 3], expected = p < 256 ? [alpha, 0, 0] : [0, alpha, 0];
          assert.notEqual(pixel, 'clear');
          assert.ok(Buffer.from(pixel, 'hex').every((v, c) => Math.abs(v - expected[c]) <= 3));
        }
      }
    }
  }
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
  await assert.rejects(savePack(path.join(dir, 'many'), 'x', { a: { frames: Array(257).fill(picture(0)) } }), /257 frames; one sheet holds at most 256/);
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
  await assert.rejects(savePack(dir, 'x', {}), /no frames/);
  const clip = { frames: [picture(0)] };
  await assert.rejects(savePack(dir, 'hero', { run: clip, Run: clip }), /unique ignoring case: run and Run/);
  await assert.rejects(savePack(dir, 'x', {}, { autoScale: Infinity }), /autoScale/);
});

test('pack --look adds a separate native-colour review without replacing a sheet named look', async t => {
  const dir = await folder(t, { 'in/id_0.png': picture(0), 'in/id_1.png': picture(1) });
  const pack = (name, out) => cli('pack', path.join(dir, 'in'), '--out', path.join(dir, out), '--name', name, '--look');
  const { reply } = pack('hero', 'game');
  assert.equal(reply.ok, true, reply.error);
  // The CLI shows paths inside its working directory relative to that directory.
  // Outside it, the absolute path can use the host's separator.
  const file = path.resolve(root, reply.look);
  assert.equal(file, path.join(dir, 'game', 'look.png'));
  const preview = decodePNG(await readFile(file)), sheet = decodePNG(await readFile(path.join(dir, 'game', reply.sheet)));
  assert.ok(preview.width > sheet.width && preview.height > sheet.height);
  assert.equal(reply.lookShows, undefined);
  for (const name of ['look', 'LOOK']) assert.match(pack(name,'bad').reply.error, /--look writes look.png/);
  await assert.rejects(readdir(path.join(dir, 'bad')), { code: 'ENOENT' });
});

test('--brief keeps the delivery, notes and failed checks visible for pack and render', async t => {
  const dir = await folder(t, { 'in/run_0.png': picture(0), 'in/run_1.png': picture(1) });
  for (const [command, args] of [
    ['pack', [path.join(dir, 'in'), '--name', 'hero', '--fps', '12']],
    ['render', ['examples/forest-spirit.json', '--expect', '{"width":6}', '--gif']]
  ]) {
    const out = path.join(dir, command), run = (...more) => cli(command, ...args, '--look', '--out', out, ...more);
    assert.match(run('--brief', '--list-files').reply.error, /--brief.*--list-files/);
    const { status, reply } = run('--brief');
    assert.equal(status, 0, reply.error);
    assert.ok(!('files' in reply) && !('animations' in reply));
    assert.ok(reply.frames > 0 && reply.sheet && reply.atlas && reply.look);
    for (const file of [reply.sheet, reply.atlas, 'look.png']) assert.ok((await readFile(path.join(out, file))).length);
    if (command === 'render') {
      assert.equal(reply.check.ok, false);
      assert.match(reply.gifs.notes.join(), /partly transparent/);
    } else assert.match(reply.notes.join(), /rounded/);
    const full = run('--force').reply;
    assert.ok(full.files.length && full.animations);
    for (const key of Object.keys(reply)) assert.deepEqual(reply[key], full[key], key);
  }
});

test('pack --gif-dither preserves graded coverage on the native grid and leaves the sheet alone', async t => {
  const frame = alpha => {
    const data = new Uint8ClampedArray(16 * 4);
    for (let i = 0; i < 16; i++) data.set([26, 240, 153, alpha], i * 4);
    return { width: 4, height: 4, data };
  };
  const frames = [64, 128, 64, 255, 0].map(frame);
  const dir = await folder(t, Object.fromEntries(frames.map((f, i) => ['in/pulse_' + i + '.png', f])));
  const run = (...extra) => cli('pack', path.join(dir, 'in'), '--out', path.join(dir, 'out'), '--gif-dither', '--brief', '--gif-scale', '3', ...extra);
  assert.match(run('--background', '000').reply.error, /dither.*background/);
  const { status, reply } = run();
  assert.equal(status, 0, reply.error);
  assert.match(reply.notes.join(), /ordered dithering for 48 partly transparent pixels at native resolution/);
  assert.doesNotMatch(reply.notes.join(), /became fully transparent/);
  const gif = decodeGIF(await readFile(path.join(dir, 'out/gifs/pulse.gif')));
  assert.deepEqual(gif.frames.map(f => f.pixels.filter(v => v !== 'clear').length), [36, 72, 36, 144, 0]);
  assert.deepEqual(gif.frames[0].pixels, gif.frames[2].pixels);
  for (const [i, { pixels }] of gif.frames.entries()) {
    for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
      const p = pixels[y * 12 + x];
      assert.equal(p, pixels[(y - y % 3) * 12 + x - x % 3]);
      if (i === 0 && p !== 'clear') assert.equal(gif.frames[1].pixels[y * 12 + x], p);
    }
    const file = path.join(dir, 'out', 'frames', `pulse-${i}.png`);
    assert.deepEqual(visible(decodePNG(await readFile(file))), visible(frames[i]));
  }
});
