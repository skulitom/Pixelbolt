// Recover a square pixel grid from straight RGBA. Both axes must concentrate at least 50% of their squared
// premultiplied edge energy on its lines: softened sprite edges clear this on both axes, noise and smooth
// shading follow the area covered by the lines (6%/6% for test noise, 45%/47% for the disc, 81% or more on
// the three sprites). Require a 12 percentage point gain over that area too, so a
// small cell cannot pass just by putting a line near every pixel. Keep sampling and palette ties deterministic.
import { fail, isObject } from './core.js';
import { cosDeg, sinDeg } from './craft.js';

const refuse = message => fail('import', 'snap: ' + message);
const rounded = value => Math.round(value * 100) / 100;
const SPARSE_COLORS = 65536;

function edgeProfiles({ data, width, height }) {
  const cols = new Float64Array(width), rows = new Float64Array(height), above = new Int32Array(width * 4);
  const lastX = new Int32Array(width * 4), olderX = new Int32Array(width * 4);
  const lastY = new Int32Array(4), olderY = new Int32Array(4);
  for (let y = 0, at = 0; y < height; y++) {
    for (let x = 0; x < width; x++, at += 4) {
      const alpha = data[at + 3];
      let dx = 0, dy = 0;
      for (let c = 0; c < 4; c++) {
        const i = x * 4 + c, v = (c === 3 ? 255 : data[at + c]) * alpha;
        // Average three differences along the edge before squaring (the common divisor cancels in a share).
        // This suppresses uncorrelated haze inside large cells without moving the edge across a grid line.
        const horizontal = x ? v - above[i - 4] : 0, vertical = y ? v - above[i] : 0;
        const sx = horizontal + lastX[i] + olderX[i], sy = vertical + lastY[c] + olderY[c];
        if (y >= 2) dx += sx * sx;
        if (x >= 2) dy += sy * sy;
        olderX[i] = lastX[i]; lastX[i] = horizontal;
        olderY[c] = lastY[c]; lastY[c] = vertical;
        above[i] = v;
      }
      cols[x] += dx;
      rows[y] += dy;
    }
  }
  return [cols, rows];
}

// Peaks of the line-spacing spectrum propose periods, including harmonics. Zero-padding resolves nearby
// frequencies without a quadratic sweep of size × offset × image width. The subsequent fit uses the original edges.
function periods(profile) {
  let n = 2;
  while (n < profile.length * 8) n *= 2;
  const re = new Float64Array(n), im = new Float64Array(n);
  const mean = profile.reduce((a, b) => a + b) / (profile.length - 1);
  // Bit-reversed input to a radix-2 Fourier transform.
  for (let i = 0, j = 0; i < profile.length; i++) {
    if (i) re[j] = profile[i] - mean;
    let bit = n >> 1;
    while (j & bit) { j ^= bit; bit >>= 1; }
    j ^= bit;
  }
  for (let span = 2; span <= n; span *= 2) {
    const half = span / 2, cos = cosDeg(360 / span), sin = sinDeg(360 / span);
    for (let k = 0, u = 1, v = 0; k < half; k++) {
      for (let i = k; i < n; i += span) {
        const j = i + half, r = u * re[j] - v * im[j], s = u * im[j] + v * re[j];
        re[j] = re[i] - r; im[j] = im[i] - s;
        re[i] += r; im[i] += s;
      }
      const next = u * cos - v * sin;
      v = v * cos + u * sin; u = next;
    }
  }
  const first = Math.max(1, Math.ceil(n / 64)), last = n / 2, peaks = [];
  const power = k => re[k] * re[k] + im[k] * im[k];
  for (let k = first; k <= last; k++) {
    const left = power(k - 1), mid = power(k), right = power(k + 1);
    if (mid > 0 && (k === first || mid >= left) && (k === last || mid > right)) {
      const shift = k === first || k === last ? 0 : (right - left) / (2 * (2 * mid - left - right));
      peaks.push({ cell: n / (k + shift), power: mid });
    }
  }
  // A sharp grid has many equally strong harmonics. Rounding a frequency to an FFT bin can put eight of
  // them just above the fundamental. Retain the longest nearly equal peaks as well as the strongest peaks.
  if (!peaks.length) return [];
  const strongest = peaks.slice().sort((a, b) => b.power - a.power || b.cell - a.cell);
  const fundamentals = peaks.filter(p => p.power >= strongest[0].power * 0.9);
  return [...strongest.slice(0, 8), ...fundamentals.slice(0, 8)].map(p => p.cell);
}

// Fold the profile into one cell. A line covers at most 2.8 PNG pixels (44% of a small cell). A pixel
// partly inside the band contributes in proportion to the overlap. Subtract its coverage of a uniform profile.
function alignment(profile, cell) {
  const bins = Math.max(4, Math.ceil(cell * 8)), energy = new Float64Array(bins), positions = new Float64Array(bins);
  let total = 0;
  for (let x = 1; x < profile.length; x++) {
    const bin = Math.round((x % cell) * bins / cell) % bins;
    energy[bin] += profile[x]; positions[bin]++; total += profile[x];
  }
  const radius = Math.min(1.4, cell * 0.22);
  let best = { offset: 0, score: -Infinity };
  for (let phase = 0; phase < bins; phase++) {
    let signal = 0, covered = 0;
    const reach = Math.ceil((radius + 0.5) * bins / cell);
    for (let d = -reach; d <= reach; d++) {
      const weight = Math.max(0, Math.min(1, 2 * radius, radius + 0.5 - Math.abs(d) * cell / bins));
      const bin = (phase + d + bins) % bins;
      signal += weight * energy[bin]; covered += weight * positions[bin];
    }
    const score = (total ? signal / total : 0) - covered / (profile.length - 1);
    if (score > best.score) best = { offset: phase * cell / bins, score };
  }
  return best.offset;
}

// Measure the final bands at their actual positions. Three supported lines give two intervals to check
// when detecting a period. One bright outline alone could fit dozens of periods, including one giant cell.
function measure(profile, cell, offset) {
  const radius = Math.min(1.4, cell * 0.22);
  // Even bands are grid lines, odd bands are halfway between. Allow a band outside either image edge.
  const energy = new Float64Array(2 * Math.ceil(profile.length / cell) + 5), width = new Float64Array(energy.length);
  const overlap = d => Math.max(0, Math.min(1, 2 * radius, radius + 0.5 - d));
  let total = 0, signal = 0, covered = 0;
  for (let x = 1; x < profile.length; x++) {
    const position = (x - offset) / cell, k = Math.round(position), d = Math.abs(x - (k * cell + offset));
    const weight = overlap(d) + overlap(cell - d);
    const line = 2 * k + 2, gap = 2 * Math.floor(position) + 3;
    const gapWeight = overlap(cell / 2 - d);
    energy[line] += weight * profile[x]; width[line] += weight;
    energy[gap] += gapWeight * profile[x]; width[gap] += gapWeight;
    signal += weight * profile[x]; covered += weight; total += profile[x];
  }
  const share = total ? signal / total : 0, score = share - covered / Math.max(1, profile.length - 1);
  for (let i = 0; i < energy.length; i++) if (width[i]) energy[i] /= width[i];
  // The shoulder of a curved outline has energy in several bands but no valley between them. Count a
  // line by its prominence over both adjoining gaps, ignoring ripples below 5% of the strongest peak.
  // A line between entirely flat gaps counts even at low contrast (a sheet may have one very bright seam).
  let peak = 0, supported = 0;
  for (let i = 0; i < energy.length; i += 2) {
    const gaps = Math.max(energy[i - 1] ?? 0, energy[i + 1] ?? 0);
    energy[i] -= gaps;
    peak = Math.max(peak, energy[i]);
    if (gaps === 0 && energy[i] > 0) { supported++; energy[i] = 0; }
  }
  for (let i = 0; i < energy.length; i += 2) if (energy[i] > peak * 0.05) supported++;
  // For narrow cells the band shrinks with the pitch. A small cost per line still distinguishes a
  // fundamental from a harmonic that covers the same energy with twice as many lines.
  return { offset, share, score, rank: share * (score - 0.2 / cell), supported };
}

// Measure each predicted edge's centroid above its local floor, then fit position = offset + index × cell.
// A shared slope with a separate intercept for each axis avoids bias from one axis's stronger contrast.
function lineFit(profile, cell, offset) {
  let weight = 0, indices = 0, positions = 0, squares = 0, products = 0;
  const radius = Math.min(cell * 0.48, 3);
  for (let k = 0; offset + k * cell < profile.length; k++) {
    const center = offset + k * cell, lo = Math.ceil(center - radius), hi = Math.floor(center + radius);
    if (lo < 1 || hi >= profile.length) continue;
    // For narrow cells there may be only one sampled position.
    const floor = Math.min(profile[Math.max(1, lo - 1)], profile[Math.min(profile.length - 1, hi + 1)]);
    for (let x = lo; x <= hi; x++) {
      const w = Math.max(0, profile[x] - floor);
      weight += w; indices += w * k; positions += w * x; squares += w * k * k; products += w * k * x;
    }
  }
  if (!weight) return { index: 0, position: offset, variance: 0, covariance: 0 };
  return { index: indices / weight, position: positions / weight,
    variance: Math.max(0, squares - indices * indices / weight), covariance: products - indices * positions / weight };
}

function fitGrid(profiles, seed, fixed) {
  let cell = seed, offsets = profiles.map(p => alignment(p, cell));
  for (let pass = 0; pass < 2; pass++) {
    const fits = profiles.map((p, i) => lineFit(p, cell, offsets[i]));
    const variance = fits[0].variance + fits[1].variance;
    if (!fixed && variance > 0) {
      cell = Math.max(2, Math.min(64, (fits[0].covariance + fits[1].covariance) / variance));
      // Prefer a whole or half-pixel pitch when even the last line differs by less than half a PNG pixel.
      const half = Math.round(cell * 2) / 2;
      if (Math.abs(cell - half) * Math.max(...profiles.map(p => p.length)) / cell < 0.5) cell = half;
    }
    offsets = fits.map(fit => {
      let phase = fit.position - cell * fit.index;
      // A whole-pixel cell keeps every line on a pixel boundary, so its phase can snap to one; a fractional cell's
      // lines fall between pixels by design, and moving its phase would move the rounded boundaries with it.
      if (Number.isInteger(cell) && Math.abs(phase - Math.round(phase)) < 0.32) phase = Math.round(phase);
      return ((phase % cell) + cell) % cell;
    });
  }
  // A small fractional cell (under 3 PNG pixels) is sampled between rounded boundaries one or two pixels apart, so
  // its phase is settled on those: within half a PNG pixel of the fit, in 32nds, the one whose rounded boundaries
  // carry the most edge energy (the nearer on a tie). Larger cells keep the fit: blur spreads each edge over several
  // pixels there, and the busiest rounded position can sit a pixel off the line.
  if (!Number.isInteger(cell) && cell < 3) offsets = profiles.map((p, i) => rasterPhase(p, cell, offsets[i]));
  const axes = profiles.map((p, i) => measure(p, cell, offsets[i]));
  return { cell, axes, rank: (axes[0].rank + axes[1].rank) / 2 };
}

function rasterPhase(profile, cell, fitted) {
  let best = fitted, most = -1;
  for (const step of [0, ...Array.from({ length: 16 }, (_, i) => [i + 1, -(i + 1)]).flat()]) {
    const phase = fitted + step / 32;
    let energy = 0;
    for (let k = Math.ceil(-phase / cell); phase + k * cell < profile.length; k++) {
      const i = Math.round(phase + k * cell);
      if (i >= 1 && i < profile.length) energy += profile[i];
    }
    if (energy > most) { most = energy; best = phase; }
  }
  return ((best % cell) + cell) % cell;
}

// How many times finer the true grid is (2 to 8), when the found one is a multiple of it: real edges then fall at the
// lines' halves (thirds, quarters...) on both axes, far above the edge energy at the positions no grid of cell / k
// uses. Noise and a blurred line's shoulder reach those positions about equally, so a sprite at its true cell stays
// put. The smallest k that passes wins: at a quarter of the cell the halves' in-between positions hold edges too, so
// k = 2 fails there and k = 4 passes, while a true half passes at k = 2 before k = 4 could halve it again.
function finerGrid(profiles, cell, offsets) {
  const at = (profile, position) => { const i = Math.round(position); return i >= 1 && i < profile.length ? profile[i] : 0; };
  for (const k of [2, 3, 4, 5, 6, 7, 8]) {
    if (cell / k < 2) return 0;
    const sharp = profiles.every((profile, axis) => {
      let between = 0, away = 0, lines = 0, count = 0;
      for (let j = Math.floor(-offsets[axis] / cell) - 1; offsets[axis] + j * cell < profile.length; j++) {
        const start = offsets[axis] + j * cell;
        if (start + cell < 1) continue;
        lines += at(profile, start); count++;
        for (let m = 1; m < k; m++) between += at(profile, start + m * cell / k);
        // The midpoints between the finer lines: no grid of cell / k draws an edge there.
        for (let m = 0; m < k; m++) away += at(profile, start + (m + 0.5) * cell / k);
      }
      between /= count * (k - 1); away /= count * k; lines /= count;
      // Squared energies: 1/4096 of the lines is detail at 1/64 of their contrast, which still counts.
      return between > 8 * away && between > lines / 4096;
    });
    if (sharp) return k;
  }
  return 0;
}

// refining: the cell was picked here on a finer grid's evidence, not given, so a still finer one is looked for too.
function findGrid(image, fixed, refining = false) {
  if (fixed === 1) return { cell: 1, offset: [0, 0], edges: [1, 1], inset: [0, 0] };
  const profiles = edgeProfiles(image);
  const seeds = fixed === undefined ? [...new Set([...profiles.flatMap(periods), 2, 64])] : [fixed];
  const candidates = seeds.map(seed => fitGrid(profiles, seed, fixed !== undefined));
  const supported = candidates.filter(g => g.axes.every(a => a.supported >= 3));
  const grids = !fixed && supported.length ? supported : candidates;
  // Prefer the fundamental: a divisor can hit the same edges but spends more of its line band on empty space.
  grids.sort((a, b) => b.rank - a.rank || b.cell - a.cell);
  const { cell, axes } = grids[0], edges = axes.map(a => a.share);
  // Each axis gets to object independently: a 32×16 grid can explain both profiles at 16, but the 32 px
  // alternative only has to show persistent peaks on its own axis to expose that harmonic.
  const preferred = axes.map((common, i) => candidates.reduce((best, g) => {
    const axis = g.axes[i];
    // A few widely separated bright lines can win on band coverage alone. They do not contradict the
    // common grid when they explain both fewer peaks and less of the edge energy.
    const comparable = axis.supported >= common.supported || axis.share >= common.share;
    return comparable && axis.supported >= 3 && axis.rank > best.axes[i].rank ? g : best;
  }, grids[0]));
  const disagree = preferred.some((g, i) => Math.abs(g.cell - cell) > cell * 0.04 && g.axes[i].rank > axes[i].rank + 0.02);
  const sparse = !fixed && !supported.length;
  if (axes.some(a => a.share < 0.5 || a.score < 0.12) || disagree || sparse) {
    let reason = 'need at least 50% on each axis and 12 percentage points above its band coverage';
    if (disagree) reason = `axes favour ${preferred.map(g => rounded(g.cell)).join(' and ')} px`;
    if (sparse) reason = 'too few distinct lines to establish a spacing on both axes';
    // With a size given, the advice is to check it: telling the caller to give the size they gave goes round in a circle.
    const tryNext = fixed === undefined
      ? 'Crop the PNG to the sprite, give --cell <px> (MCP snap.cell) if you know the size (1 for a PNG already at one pixel a cell), or import without --snap to keep every pixel'
      : 'Check the cell size given (--cell, MCP snap.cell), crop the PNG to the sprite, or import without --snap to keep every pixel';
    refuse(`no consistent pixel grid (${fixed === undefined ? 'best guess' : 'given'} ${rounded(cell)} px a cell, ${edges.map(e => Math.round(100 * e) + '%').join(' / ')} of edge energy on x / y lines, ${reason}). ${tryNext}`);
  }
  const offset = axes.map(a => a.offset);
  const finer = fixed === undefined || refining ? finerGrid(profiles, cell, offset) : 0;
  // A coarse pitch can fit just a few bright outlines. If a finer candidate explains more
  // distinct lines and substantially more edge energy on both axes, the spacing is ambiguous.
  if (fixed === undefined && !finer) {
    const ambiguous = supported.some(g => g.cell < cell / 1.5 && g.rank >= grids[0].rank * 0.6 &&
      g.axes.every((a, i) => a.supported >= axes[i].supported && a.share > axes[i].share) &&
      g.axes.some((a, i) => a.supported > axes[i].supported) &&
      g.axes[0].share + g.axes[1].share > edges[0] + edges[1] + 0.08);
    if (ambiguous) refuse(`a finer pitch also fits the image at the detected ${rounded(cell)} px spacing. Give --cell <px> (MCP snap.cell) if you know the size.`);
  }
  return { cell, offset, edges, inset: profiles.map((p, i) => blurInset(p, cell, offset[i])), finer };
}

// Fold edge energy by distance to the nearest rasterized line. Energy halfway to the next line is the
// noise floor. Discard each successive ring that still carries over 1/16 of the peak above that floor.
function blurInset(profile, cell, offset) {
  const half = Math.floor(cell / 2), energy = new Float64Array(half + 1), count = new Uint32Array(half + 1);
  for (let i = 1; i < profile.length; i++) {
    const line = Math.round(offset + cell * Math.round((i - offset) / cell));
    const d = Math.min(half, Math.abs(i - line));
    energy[d] += profile[i]; count[d]++;
  }
  for (let d = 0; d <= half; d++) energy[d] /= Math.max(1, count[d]);
  const threshold = energy[half] + (energy[0] - energy[half]) / 16;
  let inset = 0;
  while (inset + 1 < half && energy[inset + 1] > threshold) inset++;
  return inset;
}

// Keep cells whose centres are in [0, length). Round shared boundaries to PNG pixel boundaries.
// The measured blur can remove at most the outer pixels on each side, leaving at least one sample.
function spans(length, cell, offset, inset) {
  const spans = [];
  const first = Math.ceil(-offset / cell - 0.5);
  for (let k = first; ; k++) {
    const center = offset + (k + 0.5) * cell;
    if (center >= length) return spans;
    const left = Math.round(offset + k * cell), right = Math.round(offset + (k + 1) * cell);
    const margin = Math.min(inset, Math.floor((right - left - 1) / 2));
    const lo = Math.max(0, Math.min(length - 1, left + margin));
    spans.push([lo, Math.max(lo + 1, Math.min(length, right - margin))]);
  }
}

// Each cell's colour from its samples: a trimmed midrange estimates a flat colour under bounded jitter, and the
// median serves at a clipped endpoint (the missing half of the noise would move pure black or white inward) and in a
// cell whose samples spread far past the picture's own noise (more than twice its median spread and 4 more): such a
// cell straddles two colours, and the median keeps the one that holds most of it where a midrange would blend them.
function sampleCells(input, cell, xs, ys, alpha) {
  const width = xs.length, height = ys.length, data = new Uint8ClampedArray(width * height * 4);
  const median = new Uint8Array(width * height * 4), widest = new Uint8Array(width * height);
  const spread = new Uint32Array(256), samples = [[], [], [], []];
  let measured = 0;
  for (let y = 0, at = 0; y < height; y++) for (let x = 0; x < width; x++, at += 4) {
    if (cell === 1) {
      if (input.data[at + 3] < alpha) continue;
      for (let c = 0; c < 3; c++) data[at + c] = input.data[at + c];
    } else {
      for (const channel of samples) channel.length = 0;
      for (let py = ys[y][0]; py < ys[y][1]; py++) for (let px = xs[x][0]; px < xs[x][1]; px++) {
        const i = (py * input.width + px) * 4;
        for (let c = 0; c < 4; c++) samples[c].push(input.data[i + c]);
      }
      const n = samples[3].length, mid = Math.floor(n / 2);
      samples[3].sort((a, b) => a - b);
      if ((samples[3][mid] + samples[3][n - 1 - mid]) / 2 < alpha) continue;
      for (let c = 0; c < 3; c++) {
        const values = samples[c].sort((a, b) => a - b);
        const trim = Math.floor(n / 16), low = values[trim], high = values[n - 1 - trim];
        median[at + c] = Math.round((values[mid] + values[n - 1 - mid]) / 2);
        data[at + c] = low === 0 || high === 255 ? median[at + c] : Math.round((low + high) / 2);
        widest[at / 4] = Math.max(widest[at / 4], high - low);
        if (n >= 4) { spread[high - low]++; measured++; }
      }
    }
    data[at + 3] = 255;
  }
  let range = 0, seen = spread[0];
  while (seen < measured / 2) seen += spread[++range];
  const counts = new Map();
  for (let at = 0; at < data.length; at += 4) if (data[at + 3]) {
    if (widest[at / 4] > 2 * range + 4) for (let c = 0; c < 3; c++) data[at + c] = median[at + c];
    const rgb = (data[at] << 16) | (data[at + 1] << 8) | data[at + 2];
    counts.set(rgb, (counts.get(rgb) ?? 0) + 1);
  }
  return { image: { width, height, data }, counts, noise: range / 2 };
}

const distance = (a, b) => {
  const dr = (a >> 16) - (b >> 16), dg = ((a >> 8) & 255) - ((b >> 8) & 255), db = (a & 255) - (b & 255);
  return dr * dr + dg * dg + db * db;
};

// RGB buckets one search radius wide. Only these 27 buckets can contain a neighbour in the ball.
function bucket(rgb, side) {
  return (Math.floor((rgb >> 16) / side) << 18) + (Math.floor(((rgb >> 8) & 255) / side) << 9) + Math.floor((rgb & 255) / side);
}
function nearby(buckets, key, visit) {
  for (let r = -1; r <= 1; r++) for (let g = -1; g <= 1; g++) for (let b = -1; b <= 1; b++) {
    const list = buckets.get(key + (r << 18) + (g << 9) + b);
    if (list) for (const entry of list) visit(entry);
  }
}
function insert(buckets, key, entry) {
  if (!buckets.has(key)) buckets.set(key, []);
  buckets.get(key).push(entry);
}

// Strong local modes seed the noise clusters. Assign each cell colour to the nearest seed, so adjacent
// shades can have overlapping noise balls. Equal counts prefer lower RGB, equal distances the earlier seed.
function noiseClusters(entries, radius) {
  if (radius < 1) return entries;
  const buckets = new Map(), seeds = [], side = Math.ceil(radius);
  const nearest = entry => {
    let best, least = radius * radius;
    nearby(buckets, bucket(entry.rgb, side), seed => {
      const d = distance(entry.rgb, seed.rgb);
      if (d < least || (d === least && (!best || seed.rank < best.rank))) { least = d; best = seed; }
    });
    return best;
  };
  entries.sort((a, b) => b.mass - a.mass || a.rgb - b.rgb);
  for (const entry of entries) if (!nearest(entry)) {
    entry.rank = seeds.length;
    seeds.push(entry);
    insert(buckets, bucket(entry.rgb, side), entry);
  }
  for (const entry of entries) if (entry.rank === undefined) {
    entry.parent = nearest(entry);
    entry.parent.mass += entry.mass;
  }
  return seeds;
}

function mergeColors(a, b) {
  if (a.mass < b.mass || (a.mass === b.mass && a.rgb > b.rgb)) [a, b] = [b, a];
  a.mass += b.mass; b.parent = a;
}

// A dense native palette can have millions of entries one or two RGB steps apart. Visit that integer
// lattice directly in distance order, without allocating a bucket or a list of pairs for each colour.
// When it becomes sparse, return to the bucket search. Within a distance, visit higher endpoints in RGB
// order and their lower neighbours in RGB order. Only a surviving endpoint can participate in another pair.
function thinDensePalette(entries) {
  const index = new Int32Array(256 * 256 * 256);
  for (let i = 0; i < entries.length; i++) index[entries[i].rgb] = i + 1;
  let active = entries, kept = active.length;
  for (let d = 1; kept > SPARSE_COLORS; d++) {
    const radius = Math.floor(Math.sqrt(d)), steps = [];
    for (let r = -radius; r <= 0; r++) for (let g = -radius; g <= radius; g++) {
      const square = d - r * r - g * g;
      if (square < 0) continue;
      const b = Math.floor(Math.sqrt(square));
      if (b * b !== square) continue;
      for (const blue of b ? [-b, b] : [0]) {
        const delta = r * 65536 + g * 256 + blue;
        if (delta < 0) steps.push({ r, g, b: blue, delta });
      }
    }
    if (!steps.length) continue;
    for (const a of active) {
      const rgb = a.rgb, green = (rgb >> 8) & 255, blue = rgb & 255;
      for (const step of steps) {
        if ((rgb >> 16) + step.r < 0 || green + step.g < 0 || green + step.g > 255 || blue + step.b < 0 || blue + step.b > 255) continue;
        const id = index[rgb + step.delta];
        if (!id) continue;
        const b = entries[id - 1];
        mergeColors(a, b);
        index[a.parent ? rgb : b.rgb] = 0;
        if (--kept === SPARSE_COLORS) return active.filter(entry => !entry.parent);
        if (a.parent) break;
      }
    }
    active = active.filter(entry => !entry.parent);
  }
  return active;
}

// Exact closest-pair merges in increasing squared RGB distance. Retain the more populous cluster's colour
// (lower RGB on a tie), so a merge introduces no new distances. Doubling the search radius keeps a large native
// palette from needing an all-pairs distance matrix. Pairs at one distance follow RGB order of the later endpoint,
// then bucket visiting order. Parent links carry every original colour through all its merges.
function limitColors(seeds, limit) {
  if (seeds.length <= limit) return seeds.length;
  let active = seeds.slice().sort((a, b) => a.rgb - b.rgb);
  if (active.length > SPARSE_COLORS) active = thinDensePalette(active);
  let kept = active.length;
  for (let radius = 1; kept > limit; radius *= 2) {
    const buckets = new Map(), pairs = new Map();
    for (let i = 0; i < active.length; i++) {
      const key = bucket(active[i].rgb, radius);
      nearby(buckets, key, j => {
        const d = distance(active[i].rgb, active[j].rgb);
        if (d <= radius * radius) {
          if (!pairs.has(d)) pairs.set(d, []);
          pairs.get(d).push(i, j);
        }
      });
      insert(buckets, key, i);
    }
    for (const d of [...pairs.keys()].sort((a, b) => a - b)) {
      const list = pairs.get(d);
      for (let i = 0; i < list.length; i += 2) {
        const a = active[list[i]], b = active[list[i + 1]];
        if (a.parent || b.parent) continue;
        mergeColors(a, b);
        if (--kept === limit) return kept;
      }
    }
    active = active.filter(entry => !entry.parent);
  }
  return kept;
}

// Whether every k × k block of cells, at some phase, holds one colour (a block cut by an edge included).
function blocks({ data, width, height }, k) {
  for (let py = 0; py < k; py++) for (let px = 0; px < k; px++) {
    let same = true;
    for (let y = 0; y < height && same; y++) for (let x = 0; x < width && same; x++) {
      const first = (Math.max(0, y - (y + py) % k) * width + Math.max(0, x - (x + px) % k)) * 4, at = (y * width + x) * 4;
      for (let c = 0; c < 4; c++) if (data[first + c] !== data[at + c]) { same = false; break; }
    }
    if (same) return true;
  }
  return false;
}

// refining is internal: a call made with a finer cell that this function chose itself.
export function snapImage(input, options = {}, refining = false) {
  if (options === true) options = {};
  if (!isObject(options)) refuse('expected true or an object with colors, alpha or cell');
  for (const key of Object.keys(options)) if (!['colors', 'alpha', 'cell'].includes(key)) refuse(`${key}: unknown option`);
  const { colors = 32, alpha = 128, cell: fixed } = options;
  if (!Number.isInteger(colors) || colors < 2 || colors > 256) refuse('colors: expected a whole number from 2 to 256');
  if (!Number.isInteger(alpha) || alpha < 1 || alpha > 255) refuse('alpha: expected a whole number from 1 to 255');
  // Detection works from 2 PNG pixels a cell; between 1 and 2, every other line falls on the next pixel and no band
  // tells them apart, so such a size is refused rather than sampled wrong.
  if (fixed !== undefined && (!Number.isFinite(fixed) || !(fixed === 1 || (fixed >= 2 && fixed <= 64)))) refuse('cell: expected 1 (a PNG already at one pixel a cell) or a number from 2 to 64');
  const { cell, offset, edges, inset, finer } = findGrid(input, fixed, refining);
  // Strong evidence for edges inside the chosen cells rules out the coarser result.
  if (finer) return snapImage(input, { ...options, cell: cell / finer }, true);
  const xs = spans(input.width, cell, offset[0], inset[0]), ys = spans(input.height, cell, offset[1], inset[1]);
  if (xs.length < 4 || ys.length < 4) refuse(`a ${rounded(cell)} px cell gives a ${xs.length}×${ys.length} grid. Need at least 4 cells on each axis. Check --cell (MCP snap.cell) or import without --snap`);
  const { image, counts, noise } = sampleCells(input, cell, xs, ys, alpha);
  const entries = Array.from(counts, ([rgb, mass]) => ({ rgb, mass }));
  const seeds = noiseClusters(entries, noise);
  // A grid found at a half or a third of the true cell gives a picture of 2 × 2 or 3 × 3 equal cells: snap again at the
  // whole cell, so a sprite never comes back at twice its size. Cells are compared with only the picture's own noise
  // merged, before the colour limit, which could make neighbours equal that the drawing keeps apart.
  if (fixed === undefined) {
    const seedOf = new Map(entries.map(entry => [entry.rgb, (entry.parent ?? entry).rgb])), data = new Uint8ClampedArray(image.data);
    for (let i = 0; i < data.length; i += 4) if (data[i + 3]) {
      const rgb = seedOf.get((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
      data[i] = rgb >> 16; data[i + 1] = (rgb >> 8) & 255; data[i + 2] = rgb & 255;
    }
    for (const k of [2, 3]) if (Math.min(image.width, image.height) >= 4 * k && cell * k <= 64 && blocks({ ...image, data }, k)) {
      // Should the whole cell fail the grid check after all, the finer grid stands.
      try { return snapImage(input, { ...options, cell: cell * k }); } catch { break; }
    }
  }
  const kept = limitColors(seeds, colors);
  if (kept < entries.length) {
    for (const entry of entries) {
      let root = entry;
      while (root.parent) root = root.parent;
      counts.set(entry.rgb, root.rgb);
    }
    const data = image.data;
    for (let i = 0; i < data.length; i += 4) if (data[i + 3]) {
      const rgb = counts.get((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
      data[i] = rgb >> 16; data[i + 1] = (rgb >> 8) & 255; data[i + 2] = rgb & 255;
    }
  }
  return { image, facts: { cell: rounded(cell), offset: offset.map(rounded), grid: [image.width, image.height],
    colors: { found: seeds.length, kept }, alpha, edges: edges.map(rounded) } };
}
