import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { renderProject } from '../src/core.js';
import { encodePNG } from '../src/png.js';
import { importPNG } from '../src/import.js';
import { importAction } from '../src/actions.js';
import { pixelize } from '../src/pixelize.js';
import { goldens } from '../scripts/goldens.mjs';

// The recipes pixelize imports from enlarged sheets, in test/goldens/pixelize.json: node scripts/goldens.mjs pixelize
// draws them before and after a change, and --write updates them.
const golden = goldens(new URL('./goldens/pixelize.json', import.meta.url));
const sha = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const example = async name => renderProject(JSON.parse(await readFile(new URL(`../examples/${name}.json`, import.meta.url), 'utf8')));

// A project's frames side by side on one transparent canvas, `gap` empty columns between them and a margin round all.
function sheetOf(frames, width, height, gap = 6, margin = 4) {
  const w = margin * 2 + frames.length * width + (frames.length - 1) * gap, h = margin * 2 + height, data = new Uint8ClampedArray(w * h * 4);
  frames.forEach((frame, n) => {
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4;
      if (frame.data[from + 3]) data.set(frame.data.subarray(from, from + 4), ((y + margin) * w + margin + n * (width + gap) + x) * 4);
    }
  });
  return { data, width: w, height: h };
}
// The picture as an image model or a soft export delivers it: `pitch` screen pixels to each art pixel, a screen pixel
// that straddles two art pixels a blend of them (alpha too), and every drawn channel off by up to `noise` levels.
function enlarge(image, pitch, noise = 0) {
  const w = Math.round(image.width * pitch), h = Math.round(image.height * pitch), out = new Uint8ClampedArray(w * h * 4);
  let seed = 12345;
  const jitter = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return noise ? (seed >> 16) % (2 * noise + 1) - noise : 0; };
  const parts = (at, size) => {
    const from = at / pitch, to = (at + 1) / pitch, a = Math.min(size - 1, Math.floor(from)), b = Math.min(size - 1, Math.floor(to - 1e-9));
    return a === b ? [[a, 1]] : [[a, (b - from) * pitch], [b, (to - b) * pitch]];
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, alpha = 0;
    for (const [cy, wy] of parts(y, image.height)) for (const [cx, wx] of parts(x, image.width)) {
      const from = (cy * image.width + cx) * 4, weight = wx * wy * image.data[from + 3] / 255;
      r += image.data[from] * weight; g += image.data[from + 1] * weight; b += image.data[from + 2] * weight; alpha += weight;
    }
    if (alpha > 0) out.set([r / alpha + jitter(), g / alpha + jitter(), b / alpha + jitter(), alpha * 255], (y * w + x) * 4);
  }
  return { data: out, width: w, height: h };
}
// What is drawn in frame n of a sheet of equal cells, from its top-left drawn pixel. Drawn is at least half opaque:
// pixelize makes alpha fully on or off, so a faint shadow under a sprite is left out.
function drawn(image, n, cellWidth) {
  const cells = [];
  for (let y = 0; y < image.height; y++) for (let x = 0; x < cellWidth; x++) {
    const at = (y * image.width + n * cellWidth + x) * 4;
    if (image.data[at + 3] >= 128) cells.push([x, y, image.data[at], image.data[at + 1], image.data[at + 2], image.data[at + 3]]);
  }
  const left = Math.min(...cells.map(c => c[0])), top = Math.min(...cells.map(c => c[1]));
  return { top, cells: cells.map(([x, y, ...colour]) => [x - left, y - top, ...colour]) };
}
function sameDrawing(actual, expected, within, label) {
  assert.equal(actual.cells.length, expected.cells.length, `${label}: drawn pixels`);
  actual.cells.forEach((cell, i) => {
    const want = expected.cells[i];
    assert.deepEqual(cell.slice(0, 2), want.slice(0, 2), `${label}: pixel ${i}`);
    assert.equal(cell[5], 255, `${label}: alpha is full`);
    for (let k = 2; k < 5; k++) assert.ok(Math.abs(cell[k] - want[k]) <= within, `${label}: colour at ${want[0]},${want[1]} is ${cell.slice(2, 5)}, drawn as ${want.slice(2, 5)}`);
  });
}

test('an enlarged sheet comes back as the pixels it was drawn in, at whole and half-pixel pitches, soft and noisy', async () => {
  const spirit = await example('forest-spirit'), sheet = sheetOf(spirit.frames, spirit.width, spirit.height);
  const originals = spirit.frames.map(frame => drawn({ data: frame.data, width: spirit.width, height: spirit.height }, 0, spirit.width));
  for (const [pitch, noise] of [[2, 0], [3, 0], [3.5, 0], [4, 3], [5.25, 3], [8, 0], [10.5, 3]]) {
    const result = pixelize(enlarge(sheet, pitch, noise)), label = `pitch ${pitch}, noise ${noise}`;
    assert.equal(result.grid.pitch, pitch, label);
    assert.deepEqual(result.grid.canvas, [sheet.width, sheet.height], label);
    assert.equal(result.frames, spirit.frames.length, label);
    assert.equal(result.image.width, result.frame[0] * result.frames, label);
    const tops = [];
    spirit.frames.forEach((frame, n) => {
      const found = drawn(result.image, n, result.frame[0]);
      sameDrawing(found, originals[n], noise ? 2 : 0, `${label}, frame ${n}`);
      tops.push(found.top - originals[n].top);
    });
    // Frames keep their heights against each other: the spirit still bobs.
    assert.equal(new Set(tops).size, 1, `${label}: frames moved against each other`);
    if (!noise) assert.equal(result.grid.colors.kept, result.grid.colors.found, `${label}: clean colours are kept as they are`);
  }
});

test('pixelize refuses a picture with no pixel grid and names the nearest pitch, and takes a given one', async () => {
  const coin = await example('coin'), sheet = sheetOf(coin.frames, coin.width, coin.height);
  // Art at its own size has no grid coarser than its pixels, and a sprite 15 pixels tall is too small to look in.
  const shrine = await example('shrine');
  assert.throws(() => pixelize({ data: shrine.frames[0].data, width: shrine.width, height: shrine.height }), /found no pixel grid: the picture is smooth, blurred or already at its own size.* To shrink it anyway give pitch \(--pitch\), the picture's width divided by the width of the canvas you want; 1 keeps every pixel/);
  assert.throws(() => pixelize(sheet), /what is drawn is 160×15 pixels, too small to find a pixel grid in \(it takes 16 each way\)\. To import it anyway give pitch \(--pitch\)/);
  // A big picture gets a worked example: a canvas 512 wide is the picture's 1344 over 2.625.
  const smooth = { width: 1344, height: 64, data: new Uint8ClampedArray(1344 * 64 * 4) };
  for (let y = 0; y < 64; y++) for (let x = 0; x < 1344; x++) smooth.data.set([x >> 3, 255 - (x >> 3), y * 3, 255], (y * 1344 + x) * 4);
  assert.throws(() => pixelize(smooth), /the canvas you want \(1344 ÷ 512 is 2\.625\)/);
  const kept = pixelize(sheet, { pitch: 1 });
  assert.deepEqual([kept.grid.pitch, kept.grid.canvas, kept.frames], [1, [sheet.width, sheet.height], coin.frames.length]);
  assert.equal(kept.grid.sure, undefined);
  // A smooth ramp steps one way only, and a blank picture has nothing to find.
  const ramp = { width: 240, height: 160, data: new Uint8ClampedArray(240 * 160 * 4) };
  for (let y = 0; y < 160; y++) for (let x = 0; x < 240; x++) ramp.data.set([x, y, 128, 255], (y * 240 + x) * 4);
  assert.throws(() => pixelize(ramp), /found no pixel grid/);
  assert.throws(() => pixelize({ width: 8, height: 8, data: new Uint8ClampedArray(256) }), /nothing drawn/);
  // A given pitch is used as it is, and the grid's place is still found.
  const given = pixelize(enlarge(sheet, 6), { pitch: 6 });
  assert.deepEqual([given.grid.pitch, given.grid.canvas, given.frames], [6, [sheet.width, sheet.height], coin.frames.length]);
  for (const [options, message] of [[{ colors: 1 }, /colors: expected the most colours to keep, a whole number from 2 to 256/], [{ colors: 2.5 }, /colors:/], [{ pitch: 0.5 }, /pitch: expected .* a number from 1 to 64/], [{ pitch: '4' }, /pitch:/], [{ frames: 0 }, /frames: expected a whole number from 1 to 256/]]) assert.throws(() => pixelize(sheet, options), message);
});

test('a smooth sheet laid out in cells is refused, not read on a grid that divides its cells', () => {
  // As an image model paints a sheet: soft, anti-aliased creatures with dark rims and eyes, one to each 128-pixel
  // cell. The cells repeat as gridlines do, so a pitch of 32 met every creature's edge, and the sheet came back as one
  // blob of 17×16 art pixels (PIXELBOLT-BUGS P-263). Each creature is a few art pixels across at such a pitch, too
  // few to have shown a grid of its own.
  const cell = 128, count = 15, sheet = { width: cell * 4, height: cell * 4 };
  sheet.data = new Uint8ClampedArray(sheet.width * sheet.height * 4);
  for (let n = 0; n < count; n++) {
    const cx = (n % 4) * cell + cell / 2 + (n % 3 - 1) * cell / 32, cy = Math.floor(n / 4) * cell + cell * 0.55, rx = cell * (0.36 + (n % 4) * 0.01), ry = cell * 0.3;
    for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
      const across = (x + 0.5 - cx) / rx, down = (y + 0.5 - cy) / ry, edge = (1 - Math.sqrt(across * across + down * down)) * ry;
      if (edge <= -1) continue;
      const up = y - cy + ry / 3, eye = cell / 24 - Math.sqrt(Math.min((x - cx + rx / 3) ** 2, (x - cx - rx / 3) ** 2) + up * up);
      const dark = Math.min(1, Math.max(0, (cell / 32 - edge) / 2, eye)), shade = (y - cy + ry) / (2 * ry);
      sheet.data.set([(180 - 60 * shade) * (1 - dark) + 24 * dark, (190 - 50 * shade) * (1 - dark) + 28 * dark, 90 * (1 - dark) + 20 * dark, 255 * Math.min(1, edge + 1)], (y * sheet.width + x) * 4);
    }
  }
  assert.throws(() => pixelize(sheet), /found no pixel grid: the picture is smooth, blurred or already at its own size \(32 pixels to an art pixel fits how its sprites are spaced, not their pixels: no sprite comes out 8 art pixels long\)\. To shrink it anyway give pitch/);
  // Shrunk at a pitch given, every creature is a frame, and the notes send nobody back to the false grid.
  const { notes, recipe } = importPNG(encodePNG(sheet.data, sheet.width, sheet.height), { pixelize: true, pitch: 4 });
  assert.equal(recipe.frames.length, count);
  assert.ok(!notes.some(note => /clear pixel grid/.test(note)), notes.join('\n'));
  // Real grids on small sprites are still read: four 7×7 chequered sprites at a pitch of 4, four 8×8 ones at 3.5, and
  // four 12×12 ones split by an empty middle row and column, which belong to one sprite each, at 8.
  const chequer = (side, split) => {
    const art = { width: 4 + 2 * side + 6 + 4, height: 4 + 2 * side + 6 + 4 };
    art.data = new Uint8ClampedArray(art.width * art.height * 4);
    for (let n = 0; n < 4; n++) for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      if (split && (x === side >> 1 || y === side >> 1)) continue;
      art.data.set((x + y) % 2 ? [40, 90, 200, 255] : [230, 200, 60, 255], ((4 + (n >> 1) * (side + 6) + y) * art.width + 4 + (n & 1) * (side + 6) + x) * 4);
    }
    return art;
  };
  for (const [side, split, at] of [[7, false, 4], [8, false, 3.5], [12, true, 8]]) {
    const result = pixelize(enlarge(chequer(side, split), at));
    assert.deepEqual([result.grid.pitch, result.frames, result.frame], [at, 4, [side + 2, side + 2]], `${side}×${side} at ${at}`);
  }
});

test('pixelize keeps at most the colours asked for, gathering the near-equal ones first', async () => {
  const spirit = await example('forest-spirit'), sheet = sheetOf(spirit.frames, spirit.width, spirit.height), noisy = enlarge(sheet, 4, 3);
  const colours = image => { const seen = new Set(); for (let at = 0; at < image.data.length; at += 4) if (image.data[at + 3] >= 128) seen.add(image.data.subarray(at, at + 3).join()); return seen.size; };
  const drawnIn = colours(sheet), full = pixelize(noisy), few = pixelize(noisy, { colors: 3 });
  // Noise made hundreds of colours of the six it was drawn in; sixteen are allowed and six come back.
  assert.ok(full.grid.colors.found > 100, `${full.grid.colors.found} colours before`);
  assert.deepEqual([full.grid.colors.kept, colours(full.image)], [drawnIn, drawnIn]);
  assert.deepEqual([few.grid.colors.kept, colours(few.image)], [3, 3]);
});

test('a small palette gives up a step of a ramp before a detail of a hue of its own', () => {
  // Two browns of one ramp, a grey, and a leaf's green on fewer pixels than any of them. In red, green and blue the
  // green is nearer the grey than the browns are to each other, and it used to be the first colour to go.
  const browns = [[131, 84, 48], [172, 118, 60]], grey = [78, 78, 82], green = [60, 107, 44], width = 12;
  const rows = [[browns[0], 5], [browns[1], 5], [grey, 5], [green, 2]], picture = { width: width + 4, height: 21 };
  picture.data = new Uint8ClampedArray(picture.width * picture.height * 4);
  let y = 2;
  for (const [colour, tall] of rows) for (let row = 0; row < tall; row++, y++) for (let x = 0; x < width; x++) picture.data.set([...colour, 255], (y * picture.width + x + 2) * 4);
  const colours = limit => {
    const result = pixelize(picture, { pitch: 1, colors: limit }), found = new Map();
    for (const [, , ...colour] of drawn(result.image, 0, result.frame[0]).cells) found.set(colour.slice(0, 3).join(), (found.get(colour.slice(0, 3).join()) ?? 0) + 1);
    return found;
  };
  assert.deepEqual([...colours(4)].sort(), [[browns[0].join(), 60], [browns[1].join(), 60], [grey.join(), 60], [green.join(), 24]].sort());
  const three = colours(3);
  assert.equal(three.get(green.join()), 24, 'the leaf keeps its green');
  assert.equal(three.get(grey.join()), 60);
  assert.equal(three.get(browns[0].map((v, k) => Math.round((v + browns[1][k]) / 2)).join()), 120, 'the two browns became the one between them');
  // A hue is not kept at any price: with two colours left the leaf goes with the grey.
  assert.equal(colours(2).size, 2);
});

test('pixelize cuts sprites apart by their gaps, joins a thin frame in pieces, and takes a count', () => {
  // Four frames at even steps, the last one two wisps four columns apart; 4 screen pixels to an art pixel.
  const canvas = { width: 72, height: 14, data: new Uint8ClampedArray(72 * 14 * 4) };
  const block = (x0, y0, w, h, colour) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) canvas.data.set([...colour, 255], (y * canvas.width + x) * 4); };
  for (const x of [2, 20, 38]) { block(x, 2, 10, 10, [200, 60, 40]); block(x + 2, 4, 6, 6, [250, 220, 90]); }
  block(56, 3, 3, 3, [120, 120, 130]); block(63, 8, 3, 3, [120, 120, 130]);
  // Flat blocks have too few edges to find a grid by, so the pitch is given.
  const sheet = enlarge(canvas, 4), cut = options => pixelize(sheet, { pitch: 4, ...options }), found = cut();
  assert.throws(() => pixelize(sheet), /found no pixel grid/);
  assert.equal(found.frames, 4);
  assert.equal(cut({ frames: 2 }).frames, 2);
  assert.throws(() => cut({ frames: 6 }), /frames: expected at most 5; the picture has 5 separate sprites/);
  assert.equal(cut({ frames: 5 }).frames, 5);
  // Two rows of sprites read left to right, top to bottom, and a count cannot join one row to the next.
  const rows = { width: 30, height: 30, data: new Uint8ClampedArray(30 * 30 * 4) };
  // Each a square with a darker checker inside: a flat block has no pixels to find a grid by.
  const dot = (x0, y0, colour) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) rows.data.set([...(x && y && x < 7 && y < 7 && (x + y) % 2 ? colour.map(v => v >> 1) : colour), 255], ((y0 + y) * 30 + x0 + x) * 4); };
  dot(2, 2, [255, 0, 0]); dot(18, 2, [0, 255, 0]); dot(2, 18, [0, 0, 255]); dot(18, 18, [255, 255, 0]);
  const grid = pixelize(enlarge(rows, 5)), firstOf = n => [...grid.image.data.subarray((grid.image.width + n * grid.frame[0] + 1) * 4, (grid.image.width + n * grid.frame[0] + 1) * 4 + 3)];
  assert.deepEqual([grid.frames, grid.frame], [4, [10, 10]]);
  assert.deepEqual([0, 1, 2, 3].map(firstOf), [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0]]);
  assert.throws(() => pixelize(enlarge(rows, 5), { frames: 1 }), /frames: 1 would join sprites on different rows of the sheet; the picture has 2 rows of sprites/);
});

golden.test('import with pixelize makes an ordinary recipe of an enlarged sheet and says what it found', async () => {
  const spirit = await example('forest-spirit'), sheet = sheetOf(spirit.frames, spirit.width, spirit.height);
  for (const [name, pitch, noise] of [['spirit-3.5', 3.5, 0], ['spirit-5.25-noisy', 5.25, 3]]) {
    const big = enlarge(sheet, pitch, noise), bytes = encodePNG(big.data, big.width, big.height);
    const imported = importAction(bytes, { name: 'spirit', pixelize: true }), project = renderProject(imported.recipe);
    golden.equal(name, sha(imported.recipe), { recipe: imported.recipe });
    assert.deepEqual([project.frames.length, project.frames[0].name, Object.keys(imported.recipe.palette).length], [6, 'spirit-0', 6]);
    assert.equal(imported.provenance.lossless, false);
    assert.deepEqual([imported.provenance.width, imported.provenance.height], [big.width, big.height]);
    assert.deepEqual(imported.provenance.pixelize, { pitch, canvas: [sheet.width, sheet.height], colors: { found: imported.provenance.pixelize.colors.found, kept: 6 }, sure: imported.provenance.pixelize.sure, frames: 6, frame: [project.width, project.height] });
    assert.match(imported.notes[0], new RegExp(`^pixelize: ${pitch} pixels to an art pixel, a ${sheet.width}×${sheet.height} canvas; 6 frames of ${project.width}×${project.height}; \\d+ colours made 6\\. Look at the frames`));
    assert.equal(imported.notes.length, 1);
  }
  const big = enlarge(sheet, 4), bytes = encodePNG(big.data, big.width, big.height);
  // One sprite is one frame at its own size, and a plain import stays exact.
  assert.equal(importPNG(bytes, { pixelize: true, frames: 1 }).recipe.frames.length, 1);
  assert.equal(importPNG(bytes).provenance.lossless, true);
  assert.equal(importPNG(bytes, { pixelize: false }).recipe.width, big.width);
  for (const [options, message] of [
    [{ colors: 8 }, /colors: goes with pixelize/], [{ pitch: 4 }, /pitch: goes with pixelize/], [{ pixelize: 'yes' }, /pixelize: expected true or false/],
    [{ pixelize: true, frame: [24, 24] }, /frame: pixelize finds the frames itself/], [{ pixelize: true, atlas: { frames: {} } }, /atlas: pixelize finds the frames itself/], [{ pixelize: true, padding: 1 }, /padding: pixelize finds the frames itself/]
  ]) assert.throws(() => importPNG(bytes, options), message);
});

test('pixelize stands sprites as the sheet has them, on one ground line, or centred', () => {
  // Three checkered squares at uneven heights and one short bar off to the side of its cell.
  const canvas = { width: 60, height: 20, data: new Uint8ClampedArray(60 * 20 * 4) };
  const dot = (x0, y0, w, h, colour) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) canvas.data.set([...((x + y) % 2 ? colour.map(v => v >> 1) : colour), 255], ((y0 + y) * 60 + x0 + x) * 4); };
  dot(2, 2, 8, 8, [255, 0, 0]); dot(18, 8, 8, 8, [0, 255, 0]); dot(34, 5, 8, 8, [0, 0, 255]); dot(50, 3, 4, 3, [255, 255, 0]);
  const big = enlarge(canvas, 5);
  const boxes = result => Array.from({ length: result.frames }, (_, n) => {
    let left = Infinity, right = -1, top = Infinity, bottom = -1;
    for (let y = 0; y < result.frame[1]; y++) for (let x = 0; x < result.frame[0]; x++) if (result.image.data[(y * result.image.width + n * result.frame[0] + x) * 4 + 3]) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
    return { left, right, top, bottom };
  });
  const sheet = pixelize(big, { pitch: 5 }), ground = pixelize(big, { pitch: 5, align: 'ground' }), center = pixelize(big, { pitch: 5, align: 'center' });
  // As the sheet has them: the squares keep their heights against each other, in a cell tall enough for the row.
  assert.deepEqual([sheet.frames, sheet.frame], [4, [10, 16]]);
  assert.deepEqual(boxes(sheet).map(box => box.top), [1, 7, 4, 2]);
  assert.deepEqual(pixelize(big, { pitch: 5, align: 'sheet' }).image, sheet.image);
  // On one ground line: every sprite's lowest pixel is on the cell's last drawn row, in a cell as tall as the tallest.
  assert.deepEqual(ground.frame, [10, 10]);
  assert.deepEqual(boxes(ground).map(box => box.bottom), [8, 8, 8, 8]);
  assert.deepEqual(boxes(ground).map(box => box.top), [1, 1, 1, 6]);
  // Centred: each sprite's outline in the middle of the cell both ways.
  assert.deepEqual(center.frame, [10, 10]);
  assert.deepEqual(boxes(center), [{ left: 1, right: 8, top: 1, bottom: 8 }, { left: 1, right: 8, top: 1, bottom: 8 }, { left: 1, right: 8, top: 1, bottom: 8 }, { left: 3, right: 6, top: 3, bottom: 5 }]);
  assert.throws(() => pixelize(big, { pitch: 5, align: 'feet' }), /align: expected sheet, center or ground/);
  const bytes = encodePNG(big.data, big.width, big.height);
  assert.equal(importPNG(bytes, { pixelize: true, pitch: 5, align: 'ground' }).recipe.height, 10);
  assert.throws(() => importPNG(bytes, { align: 'ground' }), /align: goes with pixelize/);
});

test('a given pitch is used, and the notes say when the picture has another grid or none there', async () => {
  const spirit = await example('forest-spirit'), sheet = sheetOf(spirit.frames, spirit.width, spirit.height);
  // Two rows of the sheet, so there is enough drawn to be sure of the grid.
  const tall = { width: sheet.width, height: sheet.height * 2, data: new Uint8ClampedArray(sheet.data.length * 2) };
  tall.data.set(sheet.data); tall.data.set(sheet.data, sheet.data.length);
  const big = enlarge(tall, 4), bytes = encodePNG(big.data, big.width, big.height);
  assert.equal(importPNG(bytes, { pixelize: true }).notes.length, 1);
  assert.equal(importPNG(bytes, { pixelize: true, pitch: 4 }).notes.length, 1);
  const coarse = importPNG(bytes, { pixelize: true, pitch: 8 });
  assert.equal(coarse.provenance.pixelize.pitch, 8);
  assert.match(coarse.notes[1], /^the picture has a clear pixel grid at 4 pixels to an art pixel: leave pitch out to use it$/);
  // A smooth picture shrinks to the pitch asked for, and the notes say it had no grid to follow.
  const smooth = { width: 240, height: 160, data: new Uint8ClampedArray(240 * 160 * 4) };
  for (let y = 0; y < 160; y++) for (let x = 0; x < 240; x++) smooth.data.set([x, y, 128, 255], (y * 240 + x) * 4);
  const shrunk = importPNG(encodePNG(smooth.data, 240, 160), { pixelize: true, pitch: 4, colors: 32 });
  assert.deepEqual([shrunk.recipe.width, shrunk.recipe.height], [62, 42]);
  assert.match(shrunk.notes[1], /^the picture has no pixel grid at this pitch, so each art pixel is the middle colour of its cell/);
  // A fine, soft grid is still found: 2.625 screen pixels to an art pixel is a 512-wide canvas in a 1344-wide picture.
  const soft = pixelize(enlarge(tall, 2.625, 3));
  assert.ok(Math.abs(soft.grid.pitch - 2.625) < 0.01, `found ${soft.grid.pitch}`);
  assert.deepEqual([soft.grid.canvas, soft.frames], [[tall.width, tall.height], 12]);
  // A recipe handed over where a picture goes is told the way to a picture.
  assert.throws(() => importPNG(Buffer.from('{"version":1}')), /expected a PNG, and this is JSON: to import a recipe’s drawing, write a frame of it with still <recipe\.json> --out <new\.png>/);
});

test('each sprite is read on the grid it was drawn on: one set down off the sheet’s grid, one at a pixel size of its own', async () => {
  const spirit = await example('forest-spirit'), { width, height } = spirit;
  const originals = spirit.frames.map(frame => drawn({ data: frame.data, width, height }, 0, width));
  // A sheet as an image model lays out separate things: four frames enlarged four times on one grid, a fifth
  // enlarged four times and set down one screen pixel off that grid each way, and a sixth enlarged five times.
  const step = (width + 6) * 4, picture = { width: 16 + 5 * step + width * 5 + 16, height: 16 + height * 5 + 16 };
  picture.data = new Uint8ClampedArray(picture.width * picture.height * 4);
  spirit.frames.slice(0, 6).forEach((frame, n) => {
    const big = enlarge({ data: frame.data, width, height }, n === 5 ? 5 : 4), off = n === 4 ? 1 : 0;
    for (let y = 0; y < big.height; y++) for (let x = 0; x < big.width; x++) {
      const from = (y * big.width + x) * 4;
      if (big.data[from + 3]) picture.data.set(big.data.subarray(from, from + 4), ((16 + off + y) * picture.width + 16 + off + n * step + x) * 4);
    }
  });
  const result = pixelize(picture);
  assert.equal(result.grid.pitch, 4);
  assert.equal(result.frames, 6);
  for (let n = 0; n < 6; n++) sameDrawing(drawn(result.image, n, result.frame[0]), originals[n], 0, `frame ${n}`);
  // A sprite a dozen art pixels wide places its pitch to a few hundredths, which moves no pixel of it.
  assert.ok(result.grid.own.sprites === 1 && result.grid.own.from === result.grid.own.to && Math.abs(result.grid.own.from - 5) < 0.05, JSON.stringify(result.grid.own));
  const { notes } = importPNG(encodePNG(picture.data, picture.width, picture.height), { pixelize: true });
  assert.match(notes[1], /^1 of the 6 sprites is drawn on a pixel grid of its own \(5(?:\.0\d*)? pixels to an art pixel\) and read on it/);
  // A pitch that is given is every sprite's: none is read at another.
  assert.equal(pixelize(picture, { pitch: 4 }).grid.own, undefined);
});

test('an outline thinner than an art pixel is kept: a cell on the silhouette is read from its outer side', () => {
  // A square of sixteen art pixels a side, six screen pixels each, chequered in two colours, with a dark rim two
  // screen pixels wide: a third of each cell on the silhouette, where the cell's middle value is the body behind it.
  const side = 16, size = side * 6, rim = [40, 24, 48], body = [[208, 72, 56], [232, 160, 64]], picture = { width: size + 12, height: size + 12 };
  picture.data = new Uint8ClampedArray(picture.width * picture.height * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const outer = x < 2 || y < 2 || x >= size - 2 || y >= size - 2;
    picture.data.set([...(outer ? rim : body[((x / 6 | 0) + (y / 6 | 0)) % 2]), 255], ((y + 6) * picture.width + x + 6) * 4);
  }
  const result = pixelize(picture), found = drawn(result.image, 0, result.frame[0]);
  assert.equal(result.grid.pitch, 6);
  assert.equal(found.cells.length, side * side);
  for (const [x, y, ...colour] of found.cells) assert.deepEqual(colour.slice(0, 3), x === 0 || y === 0 || x === side - 1 || y === side - 1 ? rim : body[(x + y) % 2], `the art pixel at ${x},${y}`);
  // A sprite without an outline has the same colour along its edge, and keeps it.
  for (let at = 0; at < picture.data.length; at += 4) if (picture.data[at + 3]) picture.data.set(body[0], at);
  assert.equal(pixelize(picture, { pitch: 6 }).grid.colors.kept, 1);
});

test('pixelize snaps to the colours a game already has, and an import names its frames', async () => {
  const spirit = await example('forest-spirit'), sheet = sheetOf(spirit.frames, spirit.width, spirit.height), big = enlarge(sheet, 4, 3);
  const given = ['#101820', '#ffffff', '#3a7', '#804020'], rgb = new Set(['16,24,32', '255,255,255', '51,170,119', '128,64,32']);
  const snapped = pixelize(big, { colors: given }), used = new Set();
  for (let at = 0; at < snapped.image.data.length; at += 4) if (snapped.image.data[at + 3]) used.add(snapped.image.data.subarray(at, at + 3).join());
  assert.ok(used.size > 1 && [...used].every(colour => rgb.has(colour)), `used ${[...used].join(' ')}`);
  assert.deepEqual([snapped.grid.colors.kept, snapped.grid.colors.given], [used.size, 4]);
  assert.deepEqual(snapped.grid.colors.spare, given.filter((colour, at) => !used.has([...rgb][at])));
  // The drawing is the one a count of colours gives: only the colours differ.
  const counted = pixelize(big);
  for (let at = 3; at < counted.image.data.length; at += 4) assert.equal(snapped.image.data[at], counted.image.data[at]);
  for (const colors of [[], ['red'], ['#12345'], Array(257).fill('#000000'), 1, 2.5]) assert.throws(() => pixelize(big, { colors }), /colors: expected the most colours to keep, a whole number from 2 to 256, or the colours to keep, 1 to 256 of them written like #1f5fa8/);
  const bytes = encodePNG(big.data, big.width, big.height), names = ['rise', 'peak', 'fall', 'dip', 'turn', 'rest'].slice(0, spirit.frames.length);
  const imported = importPNG(bytes, { pixelize: true, colors: given, names });
  assert.deepEqual(imported.recipe.frames.map(frame => frame.name), names);
  assert.match(imported.notes[0], snapped.grid.colors.spare.length ? / colours made \d of the 4 given \(nothing in the picture is nearest to #[0-9a-f#, ]+\)\. / : / colours made 4 of the 4 given\. /);
  assert.ok(Object.values(imported.recipe.palette).every(colour => ['#101820', '#ffffff', '#33aa77', '#804020'].includes(colour.slice(0, 7))), JSON.stringify(imported.recipe.palette));
  renderProject(imported.recipe);
  assert.throws(() => importPNG(bytes, { pixelize: true, names: ['one'] }), new RegExp(`names: expected ${names.length} names, one for each frame in reading order, and got 1`));
  assert.throws(() => importPNG(bytes, { pixelize: true, names: names.map(() => 'same') }), /names\[1\]: expected a name of its own that starts with a letter and holds letters, digits, - or _, at most 64; "same" would have to become "same-2"/);
  assert.throws(() => importPNG(bytes, { pixelize: true, names: 'rise' }), /names: expected a name for each frame, in reading order/);
  assert.throws(() => importPNG(bytes, { atlas: { frames: {} }, names }), /names: an atlas already names its frames/);
  // A sheet at its own size takes names too.
  const strip = { width: spirit.width * 2, height: spirit.height, data: new Uint8ClampedArray(spirit.width * 2 * spirit.height * 4) };
  for (let n = 0; n < 2; n++) for (let y = 0; y < spirit.height; y++) strip.data.set(spirit.frames[n].data.subarray(y * spirit.width * 4, (y + 1) * spirit.width * 4), (y * strip.width + n * spirit.width) * 4);
  const native = importPNG(encodePNG(strip.data, strip.width, strip.height), { frame: [spirit.width, spirit.height], names: ['left', 'right'] });
  assert.deepEqual(native.recipe.frames.map(frame => frame.name), ['left', 'right']);
});
