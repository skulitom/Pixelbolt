// Finished frames, drawn by anything at all, into game files: `pixelbolt pack`. The frames go through the ordinary import, so the sheet, atlas, engine files and GIFs are those of any export, pixel for pixel.
// Node side. What must stay true: a frame's visible pixels come out exactly as they went in; nothing is overwritten.
import path from 'node:path';
import { readdirSync, readFileSync } from 'node:fs';
import { PixelError, renderProject } from './core.js';
import { decodePNG, importPNG } from './import.js';
import { encodePNG } from './png.js';
import { createBundle, writeBundle } from './export.js';
import { animationGIF } from './gif.js';
import { parseFrameRate } from './frame-rate.js';

const fail = (where, why) => { throw new PixelError(where, why); };

// animations: { idle: { frames: [{ width, height, data }], ms: 100 or [ms, …], loop: true } }; one frame is a still.
export function packRecipe(name, animations) {
  const list = Object.entries(animations).flatMap(([key, a]) => a.frames.map((image, i) => ({ key, i, image, ms: Array.isArray(a.ms) ? a.ms[i] : a.ms ?? 100 })));
  if (!list.length) fail('pack', 'no frames');
  const { width, height } = list[0].image;
  for (const { key, i, image } of list) if (image.width !== width || image.height !== height) fail('pack', `${image.file ?? `${key} frame ${i}`} is ${image.width}×${image.height}, but the first frame is ${width}×${height}; every frame has one size, so the figure stays in place`);
  for (const { key, i, ms } of list) if (!Number.isInteger(ms) || ms < 1 || ms > 60000) fail('pack', `${key} frame ${i} has no time in whole milliseconds; ms is one number, or one for each of its ${animations[key].frames.length} frames`);
  const columns = Math.max(1, Math.min(list.length, Math.floor(16384 / width), Math.ceil(Math.sqrt(list.length * height / width)))), rows = Math.ceil(list.length / columns), sheet = new Uint8ClampedArray(columns * width * rows * height * 4);
  const frames = {}, played = {};
  list.forEach(({ key, i, image, ms }, n) => {
    const x = n % columns * width, y = Math.floor(n / columns) * height, called = `${key}-${i}`;
    for (let v = 0; v < height; v++) for (let u = 0; u < width; u++) { const from = (v * width + u) * 4; if (image.data[from + 3]) sheet.set(image.data.subarray(from, from + 4), ((y + v) * columns * width + x + u) * 4); }
    frames[called] = { frame: { x, y, w: width, h: height }, duration: ms }; (played[key] ??= []).push(called);
  });
  const moving = Object.entries(played).filter(([key, f]) => f.length > 1 || animations[key].loop !== undefined);
  const { recipe } = importPNG(encodePNG(sheet, columns * width, rows * height), { name, atlas: { frames, animations: Object.fromEntries(moving.map(([key, f]) => [key, { frames: f, loop: animations[key].loop ?? true }])) } });
  if (!moving.length) recipe.animations = {};
  return recipe;
}

// Writes the bundle to `directory`, as `render` does, with a GIF of each animation at `scale`. An existing file stops it
// unless `force`. `normals` adds normal maps guessed from the drawing; `inputs` are files it must never write over.
export async function savePack(directory, name, animations, { scale = 3, background, normals = false, force = false, inputs = [] } = {}) {
  const recipe = packRecipe(name, animations), project = renderProject(recipe), bundle = await createBundle(recipe, { plain: !normals });
  // Past 256 colours a recipe is a list of single pixels, hundreds of megabytes for a scene, and no use to edit.
  if (!recipe.palette) bundle.files.delete(`${name}.pixel.json`);
  let changed = 0, at = 0;
  for (const a of Object.values(animations)) for (const image of a.frames) {
    const out = project.frames[at++].data;
    for (let i = 0; i < out.length; i += 4) if ((image.data[i + 3] || out[i + 3]) && (image.data[i] !== out[i] || image.data[i + 1] !== out[i + 1] || image.data[i + 2] !== out[i + 2] || image.data[i + 3] !== out[i + 3])) changed++;
  }
  if (changed) fail('pack', `${changed} pixels came out differently; this is a fault in pack, not in the frames`);
  // A picture a GIF cannot hold (past 256 colours in a frame, or too large) still has its sheet, frames and player.
  const notes = [];
  for (const key of Object.keys(recipe.animations ?? {})) try { bundle.files.set(`gifs/${key}.gif`, Buffer.from(animationGIF(project, key, { scale, background }).data)); }
  catch (error) { if (!(error instanceof PixelError) || /scale|background/.test(error.path)) throw error; notes.push(`no GIF of ${key}: ${error.message.replace(/^gif: /, '')}`); }
  const files = await writeBundle(bundle, directory, { force, inputs });
  return { name, width: recipe.width, height: recipe.height, frames: recipe.frames.length, animations: Object.fromEntries(Object.entries(project.stills ? {} : project.animations).map(([key, a]) => [key, { frames: a.frames.length, duration: a.frames.reduce((n, k) => n + project.frames[k].duration, 0), loop: a.loop }])), colors: Object.keys(recipe.palette ?? {}).length || 'more than 256', files, ...(notes.length && { notes }) };
}

// The animations in a folder of PNGs. walk_00.png, walk_01.png … are the frames of "walk" in number order, and so are
// the numbered files in a folder called walk; a PNG with no number is a still under its own name.
export function readFrames(directory) {
  const groups = new Map(), files = [], notes = [];
  const list = where => { try { return readdirSync(where, { withFileTypes: true }); } catch (error) { return fail('pack', error.code === 'ENOENT' ? `no folder at ${path.resolve(where)}` : error.code === 'ENOTDIR' ? `${where} is a file; give the folder that holds the frames` : `cannot read ${where}: ${error.message}`); } };
  const add = (where, folder) => {
    for (const entry of list(where)) {
      if (!entry.isFile() || !/\.png$/i.test(entry.name)) continue;
      const m = /^(.*?)[-_. ]*(\d{1,15})\.png$/i.exec(entry.name), key = (folder && (!m || !m[1] || m[1].toLowerCase() === folder.toLowerCase()) && m ? folder : m ? m[1] || 'frames' : entry.name.replace(/\.png$/i, '')), called = key.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^[^A-Za-z]+/, '').slice(0, 56) || 'frames';
      if (!groups.has(called)) groups.set(called, []);
      groups.get(called).push({ number: m ? Number(m[2]) : 0, file: path.join(where, entry.name) });
    }
  };
  add(directory);
  // Finished sheets on top and the frames in folders below: the frames are what is meant.
  if (![...groups.values()].some(group => group.length > 1)) {
    const top = [...groups.values()].flat().map(({ file }) => path.basename(file)); groups.clear();
    for (const entry of list(directory)) if (entry.isDirectory()) add(path.join(directory, entry.name), entry.name);
    if (![...groups.values()].some(group => group.length > 1)) { groups.clear(); add(directory); }
    else if (top.length) notes.push(`${top.slice(0, 4).join(', ')}${top.length > 4 ? ', …' : ''} left out: the frames are in the folders below`);
  }
  if (!groups.size) fail('pack', `no PNG frames in ${path.resolve(directory)}; name them walk_00.png, walk_01.png and so on, or put each animation's in a folder of its own`);
  const animations = {};
  for (const [key, group] of groups) {
    group.sort((a, b) => a.number - b.number || (a.file < b.file ? -1 : 1));
    for (let i = 1; i < group.length; i++) {
      const [a, b] = [group[i - 1], group[i]];
      if (a.number === b.number) fail('pack', `${[a, b].map(({ file }) => path.relative(directory, file).split(path.sep).join('/')).join(' and ')} are both frame ${a.number} of "${key}"; give a folder with one set of frames`);
      if (b.number > a.number + 1) notes.push(`"${key}" goes from ${path.basename(a.file)} to ${path.basename(b.file)}; the frames that exist are packed in order`);
    }
    animations[key] = { frames: group.map(({ file }) => { files.push(file); try { return { ...decodePNG(readFileSync(file)), file: path.basename(file) }; } catch (error) { return fail(`pack.${path.basename(file)}`, error instanceof PixelError ? error.message.replace(/^import: /, '') : error.message); } }) };
  }
  // A finished sheet left beside its frames is no frame: a still of another size, named after what is packed.
  const sizes = new Map();
  for (const a of Object.values(animations)) for (const f of a.frames) sizes.set(`${f.width}x${f.height}`, (sizes.get(`${f.width}x${f.height}`) ?? 0) + 1);
  const usual = [...sizes].sort((a, b) => b[1] - a[1])[0][0];
  for (const [key, a] of Object.entries(animations)) if (a.frames.length === 1 && `${a.frames[0].width}x${a.frames[0].height}` !== usual) { notes.push(`${a.frames[0].file} was left out: it is ${a.frames[0].width}×${a.frames[0].height}, not ${usual.replace('x', '×')} like the frames`); delete animations[key]; }
  return { animations, files, notes };
}

// How long frames stay: `timing` is { walk: 90, attack: [80, 40, 120], jump: { ms: 80, loop: false } }, `fps` one rate for
// the rest, 10 a second when neither says.
export function timed(animations, { timing = {}, fps } = {}) {
  if (!timing || typeof timing !== 'object' || Array.isArray(timing)) fail('timing', 'expected { "walk": 90, "attack": [80, 40, 120], "jump": { "ms": 80, "loop": false } }, times in milliseconds');
  for (const key of Object.keys(timing)) if (!Object.hasOwn(animations, key)) fail(`timing.${key}`, `the folder has no animation of that name; it has ${Object.keys(animations).join(', ')}`);
  const rate = fps === undefined ? { numerator: 10, denominator: 1 } : parseFrameRate(fps, 'fps');
  return Object.fromEntries(Object.entries(animations).map(([key, a]) => {
    const own = timing[key], given = own && typeof own === 'object' && !Array.isArray(own) ? own : { ms: own };
    for (const field of Object.keys(given)) if (field !== 'ms' && field !== 'loop') fail(`timing.${key}.${field}`, 'expected ms and loop only');
    if (given.loop !== undefined && typeof given.loop !== 'boolean') fail(`timing.${key}.loop`, 'expected true or false');
    if (Array.isArray(given.ms) && given.ms.length !== a.frames.length) fail(`timing.${key}`, `${given.ms.length} times for ${a.frames.length} frames; give one time for each, or one number for all`);
    const start = i => Math.floor((2 * i * 1000 * rate.denominator + rate.numerator) / (2 * rate.numerator));
    return [key, { ...a, ms: given.ms ?? a.frames.map((_, i) => start(i + 1) - start(i)), ...(given.loop !== undefined && { loop: given.loop }) }];
  }));
}
