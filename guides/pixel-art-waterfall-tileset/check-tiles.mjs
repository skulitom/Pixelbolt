// Checks the three tiles against the simulation they were cut from, with Pixelbolt's own renderer.
//
//   node check-tiles.mjs        (after build-tiles.mjs, in the same folder; writes check.txt)
//
// Every comparison is of rendered RGBA bytes. It stops with an error on the first failure.
import { readFileSync, writeFileSync } from 'node:fs';
import { renderProject, inspectTile } from 'pixelbolt';

const load = file => renderProject(JSON.parse(readFileSync(file, 'utf8')));
const sim = load('sim.json'), top = load('top.json'), middle = load('middle.json'), splash = load('splash.json');
const tiles = load('tiles.json'), stack = load('stack.json');
const W = 48, H = 48, SEAM = 48, STEP = 2, N = sim.frames.length;
const lines = [];
const ok = (condition, text) => { if (!condition) throw new Error('FAILED: ' + text); lines.push('ok   ' + text); };
const rowBytes = (frame, width, y) => Buffer.from(frame.data.buffer, frame.data.byteOffset + y * width * 4, width * 4);
const rowsOf = (frame, width, from, count) => Buffer.concat(Array.from({ length: count }, (_, i) => rowBytes(frame, width, from + i)));
const same = (a, b) => Buffer.compare(a, b) === 0;
const tile = (project, t) => rowsOf(project.frames[t], W, 0, H);

ok(N === 24 && sim.width === W && sim.height === 2 * H, `the simulation is ${sim.width} x ${sim.height} with ${N} frames`);
for (const [name, p] of [['top', top], ['middle', middle], ['splash', splash]]) {
  ok(p.width === W && p.height === H && p.frames.length === N && p.frames.every(f => f.duration === 60),
    `${name}: ${p.width} x ${p.height}, ${p.frames.length} frames of 60 ms`);
}
ok(top.frames.every((f, t) => same(tile(top, t), rowsOf(sim.frames[t], W, SEAM - H, H))),
  'top, every frame: equal to the simulation\'s rows 0-47 in the same frame');
ok(splash.frames.every((f, t) => same(tile(splash, t), rowsOf(sim.frames[t], W, SEAM, H))),
  'splash, every frame: equal to the simulation\'s rows 48-95 in the same frame');
ok(middle.frames.every((f, t) => same(rowsOf(f, W, 0, STEP), rowsOf(sim.frames[t], W, SEAM, STEP))),
  'middle, every frame: its rows 0-1 equal the simulation\'s rows 48-49 in the same frame (so it joins the top exactly)');
const moved = (t, by) => Buffer.concat(Array.from({ length: H }, (_, y) => rowBytes(middle.frames[t], W, ((y - by) % H + H) % H)));
ok(middle.frames.every((f, t) => same(tile(middle, (t + 1) % N), moved(t, STEP))),
  'middle, every frame including 23 to 0: the next frame is this one moved down 2 pixels, wrapping (so it loops)');
ok(middle.frames.every((f, t) => same(rowsOf(splash.frames[t], W, 0, STEP), rowsOf(f, W, 0, STEP))),
  'splash rows 0-1 equal middle rows 0-1 in every frame: below a middle\'s last row comes what comes below the top\'s');
// A stack of n middles: the strip under each middle's last row is the next middle's first row, wrapping, so a
// column of any height is one strip moving 2 pixels a frame. Checked for 1 to 8 middles, every frame.
for (let n = 1; n <= 8; n++) {
  const good = middle.frames.every((f, t) => {
    const column = Buffer.concat(Array.from({ length: n }, () => tile(middle, t)));
    const strip = tile(middle, 0); // frame 0 is the strip itself
    return Array.from({ length: n * H }, (_, y) => same(
      Buffer.from(column.buffer, column.byteOffset + y * W * 4, W * 4),
      Buffer.from(strip.buffer, strip.byteOffset + (((y - STEP * t) % H + H) % H) * W * 4, W * 4))).every(Boolean);
  });
  ok(good, `${n} middle${n > 1 ? 's' : ''} stacked, every frame: the column is the strip moved down 2t pixels, with no break`);
}
ok(tiles.frames.length === 3 * N && tiles.frames.every((f, i) => same(tile(tiles, i), tile([top, middle, splash][Math.floor(i / N)], i % N))),
  'tiles.json: 72 frames, the top, middle and splash frames in that order');
ok(stack.width === W && stack.height === 4 * H && stack.frames.every((f, t) => same(rowsOf(f, W, 0, 4 * H),
  Buffer.concat([tile(top, t), tile(middle, t), tile(middle, t), tile(splash, t)]))),
  'stack.json (the preview): every frame is top, middle, middle, splash');
const colours = new Set();
for (const p of [top, middle, splash]) for (const f of p.frames) for (let i = 0; i < f.data.length; i += 4) if (f.data[i + 3]) colours.add(`${f.data[i]},${f.data[i + 1]},${f.data[i + 2]}`);
const alphas = new Set();
for (const p of [top, middle, splash]) for (const f of p.frames) for (let i = 3; i < f.data.length; i += 4) alphas.add(f.data[i]);
ok([...alphas].every(a => a === 0 || a === 255), `only fully transparent or fully opaque pixels (alphas: ${[...alphas].sort((a, b) => a - b).join(', ')})`);
lines.push(`info ${colours.size} opaque colours across the three tiles`);
// Pixelbolt's own advisory seam check on the middle, every frame (it looks for doubled lines and steps at the wrap).
const report = middle.frames.map(f => inspectTile(middle, f.name));
const framesWith = pick => report.map((r, t) => [t, pick(r)]).filter(([, v]) => v);
const doubledColumns = framesWith(r => r.topBottom.doubledColumns.length && r.topBottom.doubledColumns.join(' '));
lines.push(`info inspectTile on the middle, 24 frames: suspicious at the top/bottom wrap in ${framesWith(r => r.topBottom.suspicious).length}, ` +
  `at the left/right wrap in ${framesWith(r => r.leftRight.suspicious).length}; doubled columns at the top/bottom wrap in ` +
  `${doubledColumns.length} (${doubledColumns.map(([t, c]) => `frame ${t}: column ${c}`).join('; ') || 'none'}); ` +
  `doubled rows at the left/right wrap in ${framesWith(r => r.leftRight.doubledRows.length).length}`);
// How smooth is the strip inside? It is 24 two-row bands from 24 frames. Count the pixels that change from one row to
// the next across each band boundary (rows 1|2, 3|4 ... 47|0), and the same between neighbouring rows of the
// simulation itself (rows 24 to 72, every frame), where the stream falls straight.
const changed = (a, ya, b, yb) => { let n = 0; for (let x = 0; x < W; x++) { const i = (ya * W + x) * 4, j = (yb * W + x) * 4; if (a.data[i] !== b.data[j] || a.data[i + 1] !== b.data[j + 1] || a.data[i + 2] !== b.data[j + 2] || a.data[i + 3] !== b.data[j + 3]) n++; } return n; };
const strip0 = middle.frames[0];
const across = Array.from({ length: N }, (_, k) => changed(strip0, (2 * k + 1) % H, strip0, (2 * k + 2) % H));
const inside = sim.frames.flatMap(f => Array.from({ length: 48 }, (_, i) => changed(f, 24 + i, f, 25 + i)));
const mean = a => (a.reduce((p, q) => p + q, 0) / a.length).toFixed(2);
lines.push(`info pixels that change from one row to the next: across the strip's 24 band boundaries mean ${mean(across)} (max ${Math.max(...across)}); ` +
  `between neighbouring rows 24-72 of the simulation, all frames, mean ${mean(inside)} (max ${Math.max(...inside)})`);
const water = f => { let n = 0; for (let i = 3; i < f.data.length; i += 4) if (f.data[i]) n++; return n; };
lines.push(`info opaque pixels per frame: top ${Math.min(...top.frames.map(water))}-${Math.max(...top.frames.map(water))}, ` +
  `middle ${Math.min(...middle.frames.map(water))}-${Math.max(...middle.frames.map(water))}, ` +
  `splash ${Math.min(...splash.frames.map(water))}-${Math.max(...splash.frames.map(water))}`);
writeFileSync('check.txt', lines.join('\n') + '\n');
console.log(lines.join('\n'));
