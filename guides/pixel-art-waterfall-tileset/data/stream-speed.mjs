// node stream-speed.mjs   (beside sim.json, with pixelbolt installed; writes stream-speed.txt)
// How fast the simulated stream moves near row 48, where the top tile ends: the left and right edge (x) of every row
// from 34 to 58 in frame t is matched against frame t+1 moved down 0 to 6 pixels, and the shifts with the smallest
// mean edge mismatch are the best. A pair where several shifts tie is reported as tied, not as the smallest shift.
import { readFileSync, writeFileSync } from 'node:fs';
import { renderProject } from 'pixelbolt';

const sim = renderProject(JSON.parse(readFileSync('sim.json', 'utf8')));
const W = sim.width, N = sim.frames.length;
const edges = f => Array.from({ length: sim.height }, (_, y) => {
  let a = -1, b = -1;
  for (let x = 0; x < W; x++) if (f.data[(y * W + x) * 4 + 3]) { if (a < 0) a = x; b = x; }
  return [a, b];
});
const E = sim.frames.map(edges);
const lines = [], single = [], allTied = [], twoAmongBest = [];
for (let t = 0; t < N; t++) {
  const a = E[t], b = E[(t + 1) % N], scores = [];
  for (let d = 0; d <= 6; d++) {
    let s = 0, n = 0;
    for (let y = 34; y <= 58; y++) { s += Math.abs(a[y][0] - b[y + d][0]) + Math.abs(a[y][1] - b[y + d][1]); n++; }
    scores.push(s / n);
  }
  const min = Math.min(...scores), best = scores.flatMap((s, d) => (s === min ? [d] : []));
  if (best.includes(2)) twoAmongBest.push(t);
  if (best.length === 1) single.push(best[0]); else if (best.length === 7) allTied.push(t);
  lines.push(`frames ${t} -> ${(t + 1) % N}: best ${best.length === 1 ? best[0] + ' px' : best.length === 7 ? 'every shift fits equally well' : 'tied: ' + best.join(', ') + ' px'} (mismatch ${scores.map((s, d) => `${d}:${s.toFixed(2)}`).join(' ')})`);
}
const count = d => single.filter(x => x === d).length;
lines.push(`pairs with one best shift: ${single.length} of ${N} (${[...new Set(single)].sort().map(d => `${d} px: ${count(d)}`).join(', ')}); ` +
  `pairs where every shift ties: ${allTied.length}; other tied pairs: ${N - single.length - allTied.length}; 2 px is among the best in ${twoAmongBest.length} of ${N}`);
writeFileSync('stream-speed.txt', 'Stream outline (left and right edge x, rows 34-58), frame t against frame t+1 moved down 0-6 px; sim.json\n' + lines.join('\n') + '\n');
console.log(lines.at(-1));
