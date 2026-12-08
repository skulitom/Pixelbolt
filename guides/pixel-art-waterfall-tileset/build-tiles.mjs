// Cuts one simulated waterfall into three tiles: a top, a middle that stacks to any height, and a splash.
//
//   npm install pixelbolt@0.23.0
//   npx pixelbolt compile waterfall-tiles.fluid.json --out sim.json
//   node build-tiles.mjs sim.json
//
// Writes top.json, middle.json, splash.json (one 48 x 48 tile each, 24 frames at 60 ms), tiles.json (the three
// in one recipe, one row each, for a tile set) and stack.json (a preview: top, two middles, splash).
// All five are ordinary Pixelbolt recipes: `npx pixelbolt render <recipe> --out <folder>` exports them.
//
// How the middle is made: the simulated water falls about 2 pixels a frame where the top tile ends (row 48).
// Rows 48 and 49 of each of the 24 frames, newest first, are stacked into a 48-row strip, so the strip is
// one loop of that band of water laid out in space. Frame t of the middle is that strip moved down 2t pixels
// with Pixelbolt's `translate` and `wrap`; after 24 frames it has moved 48 pixels, one whole tile, so it loops.
// Because the strip wraps, its bottom row always runs on into its top row: any number of middles stack.
// Its top two rows in frame t are the simulation's rows 48 and 49 in frame t, so it joins the top tile
// exactly, and the splash tile starts at the same row 48, so it joins the middle (or the top) the same way.
import { readFileSync, writeFileSync } from 'node:fs';
import { renderProject } from 'pixelbolt';

const SIZE = 48;     // tile width and height in pixels
const SEAM = 48;     // the simulation row where the top tile ends and the splash tile begins
const STEP = 2;      // pixels the middle moves down each frame
const sim = JSON.parse(readFileSync(process.argv[2] ?? 'sim.json', 'utf8'));
const rendered = renderProject(sim);
const frames = rendered.frames.length;
if (sim.width !== SIZE || sim.height !== 2 * SIZE) throw new Error(`expected a ${SIZE} x ${2 * SIZE} simulation`);
if (frames * STEP !== SIZE) throw new Error(`${frames} frames x ${STEP} px must equal ${SIZE}`);

// Each rendered frame back to rows of palette keys ('.' is transparent). Every colour is opaque, so this is exact.
const keyOf = new Map(Object.entries(sim.palette).map(([key, hex]) => [hex.toLowerCase(), key]));
const toKeys = data => Array.from({ length: sim.height }, (_, y) => Array.from({ length: SIZE }, (_, x) => {
  const i = (y * SIZE + x) * 4;
  if (data[i + 3] === 0) return '.';
  if (data[i + 3] !== 255) throw new Error(`partly transparent pixel at ${x},${y}`);
  const hex = '#' + [data[i], data[i + 1], data[i + 2]].map(v => v.toString(16).padStart(2, '0')).join('');
  const key = keyOf.get(hex);
  if (!key) throw new Error(`colour ${hex} is not in the palette`);
  return key;
}).join(''));
const rows = rendered.frames.map(frame => toKeys(frame.data));
const duration = rendered.frames.map(frame => frame.duration);

const grid = gridRows => ({ op: 'grid', x: 0, y: 0, rows: gridRows });
const recipe = (name, height, pieces) => ({
  version: 1, name, width: SIZE, height, palette: sim.palette,
  sheet: { columns: frames },
  frames: pieces.flatMap(piece => piece.frames),
  animations: Object.fromEntries(pieces.map(piece => [piece.name, { frames: piece.frames.map(f => f.name) }]))
});
const cut = (name, from) => ({
  name, frames: rows.map((frameRows, t) => ({ name: `${name}-${t}`, duration: duration[t], ops: [grid(frameRows.slice(from, from + SIZE))] }))
});

// The middle's strip: block j (rows STEP*j to STEP*j + STEP - 1) is the band at the seam in frame -j (mod frames).
const strip = [];
for (let j = 0; j < frames; j++) strip.push(...rows[(frames - j) % frames].slice(SEAM, SEAM + STEP));
const middle = {
  name: 'middle',
  frames: rows.map((_, t) => t === 0
    ? { name: 'middle-0', duration: duration[0], ops: [grid(strip)] }
    : { name: `middle-${t}`, duration: duration[t], from: 'middle-0', translate: [0, STEP * t], wrap: true })
};
const top = cut('top', SEAM - SIZE), splash = cut('splash', SEAM);

const write = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
write('top.json', recipe('top', SIZE, [top]));
write('middle.json', recipe('middle', SIZE, [middle]));
write('splash.json', recipe('splash', SIZE, [splash]));
write('tiles.json', recipe('tiles', SIZE, [top, middle, splash]));

// The preview: top, two middles and the splash, one above the other, frame by frame.
const middleRows = t => Array.from({ length: SIZE }, (_, y) => strip[((y - STEP * t) % SIZE + SIZE) % SIZE]);
const stack = {
  name: 'stack',
  frames: rows.map((frameRows, t) => ({
    name: `stack-${t}`, duration: duration[t],
    ops: [grid([...frameRows.slice(SEAM - SIZE, SEAM), ...middleRows(t), ...middleRows(t), ...frameRows.slice(SEAM, SEAM + SIZE)])]
  }))
};
write('stack.json', recipe('stack', 4 * SIZE, [stack]));
console.log(`wrote top.json, middle.json, splash.json, tiles.json and stack.json from ${frames} frames`);
