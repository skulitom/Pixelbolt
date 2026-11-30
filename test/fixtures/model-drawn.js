// Pictures that look drawn by an image model, made by this script from true-grid pictures of ours: each source pixel
// enlarged to `scale` PNG pixels a side (a whole or fractional number) from a sub-cell `offset`, softened by box-blur
// passes, given seeded noise, and with its alpha flattened (a faint haze over the background, the body a little
// translucent, the blurred edge a soft fringe). The snap tests recover the source from these; no image model is run
// and nothing is downloaded. Everything here is integer arithmetic and a seeded hash, so every run makes the same
// bytes.
import { readFileSync } from 'node:fs';
import { renderProject } from '../../src/core.js';
import { decodePNG } from '../../src/import.js';
import { COMPILERS } from '../../src/presets.js';

// A seeded integer hash of a pixel, a channel and a seed, from 0 to 2^32 - 1.
function hash(x, y, channel, seed) {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(channel + 1, 1274126177) ^ Math.imul(seed + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return (h ^ (h >>> 16)) >>> 0;
}
// A whole number from -amount to amount, the same for the same arguments.
const jitter = (x, y, channel, seed, amount) => amount ? hash(x, y, channel, seed) % (2 * amount + 1) - amount : 0;
// Bell-shaped noise with no hard bound in practice: half the sum of four such draws (from -2 × amount to 2 × amount,
// most near 0), as a camera or an image model's grain is, unlike jitter's flat spread.
const bell = (x, y, channel, seed, amount) => amount ? Math.round([8, 16, 24, 32].reduce((sum, k) => sum + jitter(x, y, channel + k, seed, amount), 0) / 2) : 0;

// One pass of a 3 × 3 box blur over straight RGBA, each channel rounded to the nearest whole number; the edge repeats
// its outermost pixels.
function boxBlur(data, width, height) {
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) for (let c = 0; c < 4; c++) {
    let sum = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const sx = Math.min(width - 1, Math.max(0, x + dx)), sy = Math.min(height - 1, Math.max(0, y + dy));
      sum += data[(sy * width + sx) * 4 + c];
    }
    out[(y * width + x) * 4 + c] = Math.floor((sum + 4) / 9);
  }
  return out;
}

// source: { data (straight RGBA), width, height }. scale: PNG pixels a source pixel (6, 7, 6.5...); offset: [x, y],
// where the source's top-left pixel starts in the new picture (0 up to the scale); margin: [right, bottom] transparent
// pixels past the last cell. blur: box-blur passes; noise: the most each colour channel moves; grain: bell-shaped
// noise added on top (see bell); haze: the most alpha a background pixel gains; body: the most alpha an opaque pixel
// loses.
export function modelDrawn(source, { scale, offset = [0, 0], margin = [0, 0], blur = 1, noise = 4, grain = 0, haze = 20, body = 24, seed = 1 }) {
  const width = Math.ceil(offset[0] + source.width * scale) + margin[0], height = Math.ceil(offset[1] + source.height * scale) + margin[1];
  let data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const sx = Math.floor((x - offset[0]) / scale), sy = Math.floor((y - offset[1]) / scale);
    if (x < offset[0] || y < offset[1] || sx >= source.width || sy >= source.height) continue;
    const from = (sy * source.width + sx) * 4;
    data.set(source.data.subarray(from, from + 4), (y * width + x) * 4);
  }
  for (let pass = 0; pass < blur; pass++) data = boxBlur(data, width, height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const at = (y * width + x) * 4, alpha = data[at + 3];
    if (alpha >= 128) {
      for (let c = 0; c < 3; c++) data[at + c] = data[at + c] + jitter(x, y, c, seed, noise) + bell(x, y, c, seed, grain);
      data[at + 3] = alpha - (body ? hash(x, y, 3, seed) % (body + 1) : 0);
    } else {
      if (alpha) for (let c = 0; c < 3; c++) data[at + c] = data[at + c] + jitter(x, y, c, seed, noise);
      data[at + 3] = Math.max(alpha, haze ? hash(x, y, 4, seed) % (haze + 1) : 0);
    }
  }
  return { data, width, height };
}

const root = new URL('../../', import.meta.url);
// The first frame of a shipped example: a PNG, a recipe or a source a shipped compiler compiles.
export function shippedPicture(file) {
  if (file.endsWith('.png')) { const { data, width, height } = decodePNG(readFileSync(new URL(file, root))); return { data, width, height }; }
  const document = JSON.parse(readFileSync(new URL(file, root), 'utf8'));
  const project = renderProject(Object.hasOwn(COMPILERS, document.format ?? '') ? COMPILERS[document.format](document).recipe : document);
  return { data: project.frames[0].data, width: project.width, height: project.height };
}

// The three fixtures the snap must recover, true grid and palette, on 3 of 3: a 20-colour sprite with two browns
// 6.3 apart at 7 pixels a cell, an 18-colour hero at 6, and an 8-colour fox at a fractional 6.5 (cells 6 and 7
// pixels wide in turn).
export const FIXTURES = [
  { name: 'sprite-walk', file: 'examples/sprite-walk.png', scale: 7, offset: [3, 5], margin: [4, 2], seed: 1 },
  { name: 'hero', file: 'examples/hero.poses.json', scale: 6, offset: [2, 4], margin: [3, 5], seed: 2 },
  { name: 'fox', file: 'examples/fox.poses.json', scale: 6.5, offset: [4, 1], margin: [2, 3], seed: 3 }
];
export const fixture = ({ file, ...settings }) => { const source = shippedPicture(file); return { source, drawn: modelDrawn(source, settings) }; };
