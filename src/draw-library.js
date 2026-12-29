// Optional drawing skill entry point. An install prepares native clips once. Load only this
// file's sibling archive, check its contents before looking anything up and inflate a single
// clip per call. Search only the archived clips, even when sources move. A miss goes to
// the usual compiler. Never share mutable poses between calls.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { brotliCompressSync, brotliDecompressSync, constants } from 'node:zlib';
import { FRAME_AREA, fail } from './raster.js';
import { nativePresets, readPreset } from './draw-preset.js';
export { default, sprite, still, gif, apng, sheet, printNotes } from './draw.js';

// Both the library and each clip have a length-prefixed JSON header and binary data.
// Store each distinct frame once, with a separate list of occurrences for holds.
function pack(header, data) {
  const text = Buffer.from(JSON.stringify(header)), size = Buffer.alloc(4);
  size.writeUInt32LE(text.length);
  return Buffer.concat([size, text, ...data]);
}
function unpack(bytes) {
  const end = 4 + bytes.readUInt32LE(0);
  return [JSON.parse(bytes.toString('utf8', 4, end)), bytes.subarray(end)];
}

const digest = bytes => createHash('sha256').update(bytes).digest();
const limit = FRAME_AREA * 4 + 4 * 1024 * 1024;
export async function prepareLibrary() {
  const index = Object.create(null), catalog = [], parts = [];
  let offset = 0;
  for await (const [name, { frames, ...clip }] of nativePresets(catalog)) {
    const poses = [...new Set(frames)], positions = new Map(poses.map((f, i) => [f, i]));
    const order = frames.map(f => positions.get(f));
    const metadata = poses.map(({ name, duration, anchor, points }) => ({ name, duration, anchor, points }));
    const raw = pack({ ...clip, order, metadata }, poses.map(f => Buffer.from(f.data)));
    if (raw.length > limit) fail('preload', `${name} is too large. Install with --draw alone.`);
    const part = brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } });
    const clips = index[name] ??= Object.create(null);
    clips[clip.animation] = [offset, part.length];
    parts.push(part);
    offset += part.length;
  }
  const data = pack({ index, catalog }, parts);
  return Buffer.concat([digest(data), data]);
}

async function open() {
  const bytes = await readFile(new URL('./poses.bin', import.meta.url)).catch(error => {
    if (error.code === 'ENOENT') fail('preload', 'missing preset library. Install a fresh copy of the drawing skill.');
    throw error;
  });
  const data = bytes.subarray(32);
  if (!digest(data).equals(bytes.subarray(0, 32))) fail('preload', 'damaged preset library. Install a fresh copy of the drawing skill.');
  return unpack(data);
}

let library;
function archive() {
  return library ??= open().catch(error => { library = undefined; throw error; });
}

export async function search(find) {
  const [{ catalog }] = await archive();
  const { drawSearch } = await import('./preset-catalog.js');
  return drawSearch(find, catalog);
}

async function lookup(name, animation) {
  const [{ index }, bytes] = await archive();
  if (!Object.hasOwn(index, name)) return;
  const clips = index[name];
  if (animation === undefined) {
    const keys = Object.keys(clips);
    if (keys.length !== 1) return;
    animation = keys[0];
  }
  if (!Object.hasOwn(clips, animation)) return;
  const [start, length] = clips[animation];
  const raw = brotliDecompressSync(bytes.subarray(start, start + length), { maxOutputLength: limit });
  const [{ order, metadata, ...clip }, pixels] = unpack(raw);
  const { width, height } = clip, size = width * height * 4;
  const poses = metadata.map(({ name, ...rest }, i) => ({
    name, width, height, data: new Uint8ClampedArray(pixels.subarray(i * size, (i + 1) * size)), ...rest
  }));
  return { ...clip, frames: order.map(i => poses[i]) };
}

export function preset(name, options) {
  return readPreset(name, options, lookup);
}
