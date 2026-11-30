import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { PassThrough } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { renderProject } from '../src/core.js';
import { importAction } from '../src/actions.js';
import { importPNG } from '../src/import.js';
import { startMCP } from '../src/mcp.js';
import { encodePNG } from '../src/png.js';
import { snapImage } from '../src/snap.js';
import { importCutoutPNG } from '../src/cutout-import.js';
import { FIXTURES, fixture, modelDrawn, shippedPicture } from './fixtures/model-drawn.js';

const png = image => encodePNG(image.data, image.width, image.height);
const clean = { noise: 0, haze: 0, body: 0, blur: 0 };
function picture(width, height, pixel) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(pixel(x, y), (y * width + x) * 4);
  return { data, width, height };
}
function trimmed({ data, width, height }) {
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3]) {
    left = Math.min(x, left); right = Math.max(x, right);
    top = Math.min(y, top); bottom = Math.max(y, bottom);
  }
  const pixels = [];
  for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
    const i = (y * width + x) * 4;
    pixels.push(Buffer.from(data.subarray(i, i + 4)).toString('hex'));
  }
  return { size: [right - left + 1, bottom - top + 1], pixels };
}

for (const f of FIXTURES) test(`snap recovers every ${f.name} cell up to a bijection of the palette`, () => {
  const { drawn, source } = fixture(f), { image, facts } = snapImage(drawn, true);
  assert.ok(Math.abs(facts.cell - f.scale) <= 0.02);
  assert.ok(facts.offset.every((offset, i) => Math.abs(offset - f.offset[i]) <= 0.5));
  assert.deepEqual(facts.grid, [image.width, image.height]);
  assert.deepEqual(image, snapImage(drawn, { cell: f.scale }).image);
  const expected = trimmed(source), actual = trimmed(image), mapping = new Map();
  assert.deepEqual(actual.size, expected.size);
  for (let i = 0; i < actual.pixels.length; i++) {
    const from = actual.pixels[i], to = expected.pixels[i];
    assert.equal(from.slice(-2), to.slice(-2), `alpha at trimmed pixel ${i}`);
    if (to.endsWith('00')) { assert.equal(from, '00000000'); continue; }
    if (!mapping.has(from)) mapping.set(from, to);
    assert.equal(mapping.get(from), to, `palette mapping at trimmed pixel ${i}`);
  }
  assert.equal(mapping.size, new Set(mapping.values()).size);
  assert.deepEqual(facts.colors, { found: mapping.size, kept: mapping.size });
  assert.ok(facts.edges.every(share => share >= 0.5 && share <= 1));
});

// Number opaque colours by their first occurrence. Equal sequences mean a bijection at every
// position, including one-cell shades. Zero records the transparent mask.
function paletteClasses({ pixels }) {
  const palette = new Map();
  const classes = pixels.map(pixel => {
    if (pixel === '00000000') return 0;
    assert.equal(pixel.slice(-2), 'ff');
    if (!palette.has(pixel)) palette.set(pixel, palette.size + 1);
    return palette.get(pixel);
  });
  return { classes, count: palette.size };
}

// Past the bar. Noise 8 alone comes back exact at the default colours. With heavier blur, bell-shaped grain or smaller
// cells the grid and every pixel's class still come back, but a few edge cells can add near-duplicate colours
// (at most a handful with grain), so those cases give colors the sprite's own count, as the docs tell a user to.
// given: pass colors, the sprite's own count; else the default colours must find that count exactly, or at most
// `spare` more (and then only the count is checked).
const recovers = (f, settings, { given = false, spare = 0 } = {}) => {
  const { drawn, source } = fixture({ ...f, ...settings }), expected = trimmed(source), sourceClasses = paletteClasses(expected);
  if (!given) {
    const { found } = snapImage(drawn, true).facts.colors;
    assert.ok(found >= sourceClasses.count && found <= sourceClasses.count + spare, `${found} colours found for ${sourceClasses.count}`);
    if (spare) return;
  }
  const { image, facts } = snapImage(drawn, given ? { colors: sourceClasses.count } : true), actual = trimmed(image);
  assert.deepEqual(actual.size, expected.size);
  assert.equal(facts.colors.kept, sourceClasses.count);
  assert.deepEqual(paletteClasses(actual), sourceClasses);
};
for (const f of FIXTURES) {
  test(`snap recovers the ${f.name} mask and palette at noise 8 with the default colours`, () => recovers(f, { noise: 8, seed: f.seed + 20 }));
  test(`snap recovers the ${f.name} mask and palette under bell-shaped grain, at most four colours over by default`, () => {
    recovers(f, { noise: 0, grain: 4 }, { spare: 4 });
    recovers(f, { noise: 0, grain: 4 }, { given: true });
  });
  test(`snap recovers the ${f.name} mask and palette at blur 2, given its colour count`, () => recovers(f, { blur: 2 }, { given: true }));
}
test('snap recovers the fox at 4 and 5.25 px a cell, given its colour count', () => {
  for (const scale of [4, 5.25]) recovers(FIXTURES[2], { scale }, { given: true });
});

test('a grid first found at half the cell is snapped again at the whole cell, never returned at twice the size', () => {
  // The knight's 2-pixel features make 24 px a strong harmonic of its 48 px cells.
  const source = shippedPicture('examples/four-way-knight.poses.json'), { image, facts } = snapImage(modelDrawn(source, { scale: 48, offset: [3, 2] }), true);
  assert.ok(Math.abs(facts.cell - 48) <= 0.05, `cell ${facts.cell}`);
  assert.deepEqual(facts.grid, [24, 24]);
  assert.deepEqual(paletteClasses(trimmed(image)), paletteClasses(trimmed(source)));
});

test('a colour limit never coarsens the grid: the whole-cell check runs before it', () => {
  // Two families of two shades, each nearer its twin than the other family: every pixel differs from its neighbours,
  // but with colors 2 the twins merge and the picture is 2 × 2 blocks of one colour.
  const shades = [[[0, 0, 0], [150, 0, 0]], [[0, 180, 0], [150, 180, 0]]];
  const source = picture(16, 16, (x, y) => [...shades[(Math.floor(x / 2) + Math.floor(y / 2)) % 2][(x + y) % 2], 255]);
  const drawn = modelDrawn(source, { scale: 6, offset: [2, 3], ...clean });
  const plain = snapImage(drawn, true).facts, limited = snapImage(drawn, { colors: 2 }).facts;
  assert.deepEqual([plain.cell, plain.colors.found], [6, 4]);
  assert.deepEqual([limited.grid, limited.cell, limited.colors], [plain.grid, 6, { found: 4, kept: 2 }]);
});

test('a snapped cutout reads opaque colours as opaque: joint overlaps and extended feet work as on a plain import', () => {
  // A 12 × 16 figure: body rows, two feet, a coat hem over them; the overlap row and extendFeet both need opaque pixels.
  const source = picture(12, 16, (x, y) => y < 4 || x < 2 || x > 9 ? [0, 0, 0, 0] : y < 12 ? [100, 150, 120, 255] : (x >= 3 && x <= 4) || (x >= 7 && x <= 8) ? [60, 40, 30, 255] : [0, 0, 0, 0]);
  const cutout = { views: { right: { feet: [[3, 12, 2, 4], [7, 12, 2, 4]], overlap: [[2, 11, 8, 1]], extendFeet: 2 } } };
  const plain = importCutoutPNG(png(source), { cutout });
  const snapped = importCutoutPNG(png(source), { cutout, snap: { cell: 1 } });
  assert.deepEqual(renderProject(snapped.recipe).frames.map(frame => frame.data), renderProject(plain.recipe).frames.map(frame => frame.data));
});

test('ambiguous softened outlines never return a coarser sprite', () => {
  for (const [file, scale, offset, margin, seed] of [
    ['examples/shrine.json', 6, [1, 0], [1, 2], 7],
    ['examples/ember.json', 4, [0, 0], [0, 0], 0],
    ['examples/forest-spirit-normal.json', 4, [0, 2], [0, 0], 2],
  ]) {
    const { drawn, source } = fixture({ file, scale, offset, margin, seed });
    let result;
    try { result = snapImage(drawn, true); }
    catch (error) { assert.match(error.message, /cell/i); continue; }
    assert.deepEqual(trimmed(result.image).size, trimmed(source).size);
  }
});

test('a grid at a multiple of the cell is not kept when sharp edges fall between its lines, however faint', () => {
  // Low-contrast detail every pixel (red 0 and red) inside high-contrast blocks (green 0 or 180): the blocks' edges
  // rank a multiple of the cell first, but the detail's edges sit between those lines. Faint detail (red 16, 8),
  // 6 × 6 blocks (36 px, then 18, then 6) and 4 × 4 and 5 × 5 blocks (a quarter, a fifth) all come back at the cell.
  for (const [red, block, side] of [[64, 2, 16], [16, 2, 16], [8, 2, 16], [64, 6, 36], [32, 4, 32], [32, 5, 40]]) for (const offset of [[2, 3], [0, 0]]) {
    const source = picture(side, side, (x, y) => [(x + y) % 2 * red, (Math.floor(x / block) + Math.floor(y / block)) % 2 * 180, 0, 255]);
    const { image, facts } = snapImage(modelDrawn(source, { scale: 6, offset, ...clean }), true);
    assert.deepEqual([facts.cell, facts.colors.found], [6, 4], `red ${red}, ${block} × ${block} blocks from ${offset}`);
    assert.deepEqual(trimmed(image), trimmed(source));
  }
});

test('a fractional cell keeps its fitted phase: an enlargement sampled at pixel centres comes back exact', () => {
  // Nearest-neighbour at each pixel's centre, (X - pad + 0.5) / scale, puts the 2.5 px cells' boundaries at 1, 3, 6,
  // 8, 11...: a phase near 0.8, which rounding to 1 would move to 1, 4, 6, 9, 11.
  const colours = [[200, 30, 30, 255], [30, 200, 30, 255], [30, 30, 200, 255], [220, 220, 40, 255]];
  const source = picture(16, 16, (x, y) => colours[(x * 7 + y * 3 + x * y % 5) % 4]);
  for (const [scale, pad] of [[2.5, 1], [2.5, 2], [2.25, 1]]) {
    const side = Math.ceil(16 * scale) + 2 * pad, at = v => Math.floor((v - pad + 0.5) / scale);
    const drawn = picture(side, side, (x, y) => at(x) >= 0 && at(y) >= 0 && at(x) < 16 && at(y) < 16 ? colours[(at(x) * 7 + at(y) * 3 + at(x) * at(y) % 5) % 4] : [0, 0, 0, 0]);
    for (const options of [true, { cell: scale }]) assert.deepEqual(trimmed(snapImage(drawn, options).image), trimmed(source), `${scale} px from ${pad}`);
  }
});

test('a small fractional cell given by size settles its phase on the rounded boundaries', () => {
  // 2.25 px cells from (1, 1): the line fit's phase rounded the second row's boundary into the wrong pixel (0011).
  const rows = ['0000', '0111', '1001', '0010'], colours = [[0xd8, 0x4b, 0x20, 255], [0x1c, 0x5c, 0xb1, 255]];
  const source = picture(4, 4, (x, y) => colours[rows[y][x]]);
  for (const offset of [[1, 1], [0, 0]]) assert.deepEqual(trimmed(snapImage(modelDrawn(source, { scale: 2.25, offset, ...clean }), { cell: 2.25 }).image), trimmed(source), `from ${offset}`);
});

test('a cell straddling two colours keeps the one that covers most of it, never a blend', () => {
  const source = picture(12, 12, (x, y) => (x + y) % 2 ? [216, 75, 32, 255] : [28, 92, 177, 255]);
  const drawn = modelDrawn(source, { scale: 8, ...clean });
  // The cell at (4, 4) is blue with its first 3 of 8 columns painted orange.
  for (let y = 32; y < 40; y++) for (let x = 32; x < 35; x++) drawn.data.set([216, 75, 32, 255], (y * drawn.width + x) * 4);
  const { image, facts } = snapImage(drawn, true);
  assert.deepEqual(image, source);
  assert.deepEqual(facts.colors, { found: 2, kept: 2 });
});

test('a clean enlargement returns its exact RGBA, including close colours', () => {
  const { drawn, source } = fixture({ ...FIXTURES[0], ...clean });
  assert.deepEqual(trimmed(snapImage(drawn).image), trimmed(source));
});

test('sharp periodic edges recover the fundamental from 2 through 64 px, including strong harmonics', () => {
  const source = picture(16, 16, (x, y) => [(x + y) % 2 * 255, 0, 120, 255]);
  for (const scale of [2, 6, 27, 41, 64]) {
    const result = snapImage(modelDrawn(source, { scale, offset: [1, 1], ...clean }));
    assert.equal(result.facts.cell, scale);
    assert.deepEqual(trimmed(result.image), trimmed(source));
  }
});

test('cell 1 preserves the native grid and thresholds alpha inclusively, erasing hidden RGB', () => {
  const before = picture(4, 5, (x, y) => [40 + x, 100 + y, 180, [0, 127, 128, 254][x]]);
  const { image, facts } = snapImage(before, { cell: 1 });
  assert.deepEqual(facts, { cell: 1, offset: [0, 0], grid: [4, 5], colors: { found: 10, kept: 10 }, alpha: 128, edges: [1, 1] });
  assert.deepEqual(image, picture(4, 5, (x, y) => x < 2 ? [0, 0, 0, 0] : [40 + x, 100 + y, 180, 255]));
  const limited = snapImage(before, { cell: 1, colors: 2, alpha: 254 });
  assert.deepEqual(limited.facts.colors, { found: 5, kept: 2 });
  assert.equal(limited.image.data.filter((a, i) => i % 4 === 3 && a === 255).length, 5);
});

test('a dense native palette reduces to the requested number of source representatives', () => {
  const native = picture(257, 256, (x, y) => {
    const rgb = y * 257 + x;
    return [rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255];
  });
  const { facts, image } = snapImage(native, { cell: 1, colors: 16 });
  assert.deepEqual(facts.colors, { found: 257 * 256, kept: 16 });
  const kept = new Set();
  for (let i = 0; i < image.data.length; i += 4) {
    const rgb = image.data[i] * 65536 + image.data[i + 1] * 256 + image.data[i + 2];
    assert.ok(rgb < facts.colors.found && image.data[i + 3] === 255);
    kept.add(rgb);
  }
  assert.equal(kept.size, 16);
});

test('the shared grid must explain both axes of noise, a smooth disc and unequal pixel spacings', () => {
  let state = 17;
  const noise = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state >>> 24; };
  const disc = (side, cx, cy, radius) => picture(side, side, (x, y) =>
    [180, 92, 40, 255 * (radius - Math.sqrt((x - cx) ** 2 + (y - cy) ** 2))]);
  const pictures = [
    picture(160, 160, () => [noise(), noise(), noise(), 255]),
    disc(160, 77.25, 82.5, 49.7),
    disc(64, 31.9, 31.7, 19.7),
    picture(180, 180, (x, y) => { const v = (Math.floor(x / 6) + Math.floor(y / 9)) % 2 * 255; return [v, v, v, 255]; }),
    picture(320, 320, (x, y) => [0, 0, (Math.floor(x / 16) + Math.floor(y / 32)) % 2 * 255, 255]),
    picture(200, 200, (x, y) => [250, 20, 0, x >= 30 && x < 70 && y >= 40 && y < 80 ? 255 : 0]),
    picture(100, 100, (x, y) => [x % 8 * 30, y % 8 * 30, noise(), 0])
  ];
  for (const image of pictures) assert.throws(() => importPNG(png(image), { snap: true }),
    /import: snap: no consistent pixel grid .*best guess .*% \/ .*%.*Crop.*--cell.*snap\.cell.*without --snap/);
});

test('native pixel art given snap is refused, never read as a coarser grid', () => {
  for (const file of ['examples/sprite-walk.png', 'examples/hero.poses.json', 'examples/fox.poses.json', 'examples/four-way-knight.poses.json', 'examples/four-way-mage.poses.json', 'examples/coin.json', 'examples/forest-spirit.json', 'examples/shrine.json', 'examples/hermit-chest.poses.json']) {
    assert.throws(() => snapImage(shippedPicture(file), true), /no consistent pixel grid/, file);
  }
});

test('a refusal with the cell size given says to check it, and one without names --cell 1 for a native PNG', () => {
  const blurred = modelDrawn(shippedPicture('examples/fox.poses.json'), { scale: 7, offset: [2, 3], blur: 8, noise: 20 });
  assert.throws(() => snapImage(blurred, { cell: 7 }), error => /no consistent pixel grid \(given 7 px a cell, .*Check the cell size given \(--cell, MCP snap\.cell\)/.test(error.message) && !/give --cell/.test(error.message));
  assert.throws(() => snapImage(shippedPicture('examples/sprite-walk.png'), true), /best guess .*give --cell <px> \(MCP snap\.cell\) if you know the size \(1 for a PNG already at one pixel a cell\)/);
});

test('snap refuses unknown keys, invalid options and fewer than four logical rows or columns', () => {
  const native = picture(4, 4, () => [64, 32, 16, 255]), bytes = png(native);
  for (const [options, error] of [
    [null, /snap: expected true or an object/], [{ colour: 4 }, /snap: colour: unknown/],
    ...[1, 257, 4.5, '4', null].map(colors => [{ colors }, /snap: colors:.*2 to 256/]),
    ...[0, 256, 1.5, '1', null].map(alpha => [{ alpha }, /snap: alpha:.*1 to 255/]),
    ...[0.9, 1.5, 1.99, 64.1, NaN, Infinity, '6', null].map(cell => [{ cell }, /snap: cell: expected 1 \(a PNG already at one pixel a cell\) or a number from 2 to 64/])
  ]) assert.throws(() => importAction(bytes, { snap: options }), error);
  assert.throws(() => importPNG(bytes, { snap: true, atlas: {} }), /snap:.*atlas/);
  const short = picture(7, 3, (x, y) => [(x + y) % 2 * 255, 0, 0, 255]);
  assert.throws(() => snapImage(modelDrawn(short, { scale: 8, ...clean }), { cell: 8 }), /7×3 grid.*at least 4 cells on each axis/);
});

test('omitted, undefined and false snap preserve the lossless recipe, provenance and reply shape', () => {
  const native = picture(4, 5, (x, y) => [10 * x, y, 255, x * 60]), bytes = png(native);
  const original = importPNG(bytes);
  assert.equal(original.provenance.lossless, true);
  assert.ok(!Object.hasOwn(original, 'notes') && !Object.hasOwn(original.provenance, 'snap'));
  assert.deepEqual(renderProject(original.recipe).frames[0].data, native.data);
  for (const snap of [undefined, false]) {
    assert.deepEqual(importPNG(bytes, { snap }), original);
    assert.deepEqual(importAction(bytes, { snap }), original);
  }
});

async function workspace(t) {
  const dir = await mkdtemp(path.join(tmpdir(), 'pixelbolt-snap-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}
const bin = fileURLToPath(new URL('../bin/pixelbolt.js', import.meta.url));
const cli = (dir, ...args) => spawnSync(process.execPath, [bin, ...args], { cwd: dir, encoding: 'utf8' });
function success(result) {
  assert.equal(result.status, 0, result.stderr);
  const reply = JSON.parse(result.stdout);
  assert.ok(reply.ok);
  return reply;
}

test('CLI import snaps a PNG to an inspectable palette recipe, limits colours and repeats byte for byte', async t => {
  const dir = await workspace(t), { drawn } = fixture(FIXTURES[0]), bytes = png(drawn);
  await writeFile(path.join(dir, 'hero.png'), bytes);
  const args = ['import', 'hero.png', '--snap', '--out', 'sprite.json', '--metadata', 'meta.json'];
  const reply = success(cli(dir, ...args)), read = file => readFile(path.join(dir, file), 'utf8');
  const recipe = JSON.parse(await read('sprite.json')), meta = JSON.parse(await read('meta.json'));
  assert.deepEqual(reply.notes, ['snapped the 231×231 PNG to 33×33 cells of 7 px from (3, 5); 20 of 20 colours kept; alpha 128 and up is opaque']);
  assert.deepEqual([recipe.width, recipe.height, Object.keys(recipe.palette).length], [33, 33, 20]);
  // Opaque, in the same #rrggbbaa form as an ordinary import, which the cutout's opacity checks read.
  assert.ok(Object.values(recipe.palette).every(color => /^#[0-9a-f]{6}ff$/.test(color)));
  assert.deepEqual(meta.encoding, { colorType: 'RGBA', bitDepth: 8, tRNS: false });
  assert.deepEqual([meta.width, meta.height, meta.lossless], [231, 231, false]);
  assert.equal(meta.sha256, createHash('sha256').update(bytes).digest('hex'));
  assert.deepEqual(meta.snap.grid, [33, 33]);
  success(cli(dir, 'inspect', 'sprite.json', '--out', 'inspect.png'));
  const run = () => success(cli(dir, ...args, '--colors', '4', '--force'));
  const first = run(), recipeText = await read('sprite.json'), metadata = await read('meta.json');
  assert.deepEqual(JSON.parse(metadata).snap.colors, { found: 20, kept: 4 });
  assert.equal(Object.keys(JSON.parse(recipeText).palette).length, 4);
  assert.deepEqual(run(), first);
  assert.equal(await read('sprite.json'), recipeText);
  assert.equal(await read('meta.json'), metadata);
});

test('CLI import help, dependent flags, invalid values and mutually exclusive options', async t => {
  const dir = await workspace(t);
  await writeFile(path.join(dir, 'a.png'), png(picture(4, 4, () => [0, 0, 0, 255])));
  const help = cli(dir, 'import', '--help');
  assert.equal(help.status, 0); assert.match(help.stdout, /--snap.*--colors.*--alpha.*--cell/);
  for (const [args, error] of [
    ...['colors', 'alpha', 'cell'].map(key => [[`--${key}`, '4'], new RegExp(`--${key} goes with --snap`)]),
    [['--snap', '--colors', '2.5'], /colors:.*2 to 256/], [['--snap', '--alpha', '256'], /alpha:.*1 to 255/],
    [['--snap', '--cell', 'n/a'], /cell:.*from 2 to 64/], [['--snap', '--atlas', 'rects.json'], /--snap.*--atlas/],
    [['--embedded', '--snap'], /--snap.*--embedded/],
    ...['colors', 'alpha', 'cell'].map(key => [['--embedded', `--${key}`, '4'], new RegExp(`--${key}.*--embedded`)])
  ]) {
    const result = cli(dir, 'import', 'a.png', '--out', 'recipe.json', ...args);
    assert.equal(result.status, 1, args.join(' ')); assert.match(JSON.parse(result.stderr).error, error);
  }
});

test('snapped sheet frame sizes and cutout selections use logical pixels', async t => {
  const dir = await workspace(t), sheet = picture(16, 8, (x, y) => [20 * (x % 8), 15 * y, x < 8 ? 0 : 255, 255]);
  await writeFile(path.join(dir, 'sheet.png'), png(modelDrawn(sheet, { scale: 6.5, ...clean })));
  const args = ['import', 'sheet.png', '--snap', '--colors', '256', '--frame', '8x8', '--out', 'sheet.json'];
  success(cli(dir, ...args));
  const detected = await readFile(path.join(dir, 'sheet.json'), 'utf8');
  success(cli(dir, ...args, '--cell', '6.5', '--force'));
  assert.equal(await readFile(path.join(dir, 'sheet.json'), 'utf8'), detected);
  const project = renderProject(JSON.parse(detected));
  assert.deepEqual([project.width, project.height, project.frames.length], [8, 8, 2]);
  for (const [i, frame] of project.frames.entries()) for (let y = 0; y < 8; y++) {
    const start = (y * 16 + i * 8) * 4;
    assert.deepEqual(frame.data.slice(y * 32, y * 32 + 32), sheet.data.slice(start, start + 32));
  }
  const cuts = { views: { right: { feet: [[12, 23, 5, 8], [17, 23, 5, 8]], mirror: true } } };
  const { drawn } = fixture(FIXTURES[0]);
  await writeFile(path.join(dir, 'cuts.json'), JSON.stringify(cuts));
  await writeFile(path.join(dir, 'sprite.png'), png(drawn));
  const reply = success(cli(dir, 'import', 'sprite.png', '--snap', '--cutout', 'cuts.json', '--out', 'hero.poses.json', '--metadata', 'cut.json'));
  assert.deepEqual(reply.animations.sort(), ['stand-left', 'stand-right', 'walk-left', 'walk-right']);
  assert.equal(reply.notes.length, 1); assert.match(reply.notes[0], /snapped the 231×231 PNG/);
  const meta = JSON.parse(await readFile(path.join(dir, 'cut.json'), 'utf8'));
  assert.deepEqual([meta.width, meta.height, meta.lossless, meta.snap.grid], [231, 231, false, [33, 33]]);
});

test('MCP pixel_import snaps base64 PNG bytes and reports the same provenance as the API', async t => {
  const directory = await workspace(t), input = new PassThrough(), output = new PassThrough();
  const running = startMCP({ directory, input, output });
  t.after(async () => { input.end(); await running; });
  const replies = createInterface({ input: output })[Symbol.asyncIterator]();
  let id = 0;
  async function request(method, params) {
    input.write(JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) + '\n');
    const { value } = await replies.next();
    return JSON.parse(value).result;
  }
  await request('initialize', { protocolVersion: '2025-11-25' });
  // The listing offers the cell sizes snapImage takes: exactly 1, or 2 to 64.
  const listed = (await request('tools/list', {})).tools.find(tool => tool.name === 'pixel_import');
  assert.deepEqual(listed.inputSchema.properties.snap.oneOf[1].properties.cell, { oneOf: [{ const: 1 }, { type: 'number', minimum: 2, maximum: 64 }] });
  const bytes = png(fixture(FIXTURES[2]).drawn), data = bytes.toString('base64');
  for (const snap of [true, { cell: 6.5, colors: 4, alpha: 145 }]) {
    const result = await request('tools/call', { name: 'pixel_import', arguments: { data, snap } });
    const reply = JSON.parse(result.content[0].text), api = importPNG(bytes, { snap });
    assert.ok(reply.ok, reply.error);
    assert.deepEqual(reply.notes, api.notes);
    assert.deepEqual(reply.provenance, api.provenance);
    assert.ok(reply.provenance.snap && reply.revision);
  }
});
