// Native, uncomposited silhouettes. Learn the rim colour and exposed sides
// across the entire clip before recolouring. The mask, alpha, holes, accents
// and draw order are authoritative. Measurements never change the drawing.
const light = (rgb) => (rgb >>> 16) * 3 + ((rgb >> 8) & 255) * 6 + (rgb & 255);
const rgbAt = (d, i) => (d[4 * i] << 16) | (d[4 * i + 1] << 8) | d[4 * i + 2];

// Use only the dirty rectangle. A run contributes its thickness along
// the shorter axis, a native-pixel measure independent of translation.
export function sampleInk(data, width, bounds, learn, rule, report) {
  const [left, top, right, bottom] = bounds,
    w = right - left + 1,
    h = bottom - top + 1;
  if (w <= 0 || h <= 0) return;
  const stride = w + 2,
    cells = stride * (h + 2),
    mask = new Uint8Array(cells);
  const runs = report ? new Uint16Array(cells) : null;
  const steps = [-1, 1, -stride, stride];
  let area = 0,
    sumSpan = 0,
    max = 0;
  for (let y = 0; y < h; y++) {
    let start = 0;
    for (let x = 0; x <= w; x++) {
      const i = (y + 1) * stride + x + 1;
      if (x < w && data[((y + top) * width + x + left) * 4 + 3]) {
        mask[i] = 1;
        if (learn || rule) max = Math.max(max, light(rgbAt(data, (y + top) * width + x + left)));
        area++;
      } else {
        if (runs && start < x) runs.fill(x - start, i - x + start, i);
        start = x + 1;
      }
    }
  }
  if (!area) return;
  if (runs)
    for (let x = 1; x <= w; x++) {
      let n = 0;
      for (let y = 1; y <= h + 1; y++) {
        const i = y * stride + x;
        if (mask[i]) n++;
        else {
          for (let j = 1; j <= n; j++) sumSpan += Math.min(n, runs[i - stride * j]);
          n = 0;
        }
      }
    }
  const pixel = (i) => (top + Math.floor(i / stride) - 1) * width + left + (i % stride) - 1;
  const counts = new Map(),
    sides = [0, 0, 0, 0],
    boundary = new Uint32Array(area);
  let count = 0;
  for (let y = 1; y <= h; y++)
    for (let x = 1; x <= w; x++) {
      const i = y * stride + x;
      if (!mask[i] || (mask[i - 1] && mask[i + 1] && mask[i - stride] && mask[i + stride])) continue;
      const at = pixel(i);
      if (data[at * 4 + 3] !== 255) continue;
      const rgb = rgbAt(data, at);
      if (!counts.has(rgb) && counts.size < 256) counts.set(rgb, { count: 0, sides: [0, 0, 0, 0] });
      const row = counts.get(rgb);
      if (row) row.count++;
      for (let j = 0; j < 4; j++)
        if (!mask[i + steps[j]]) {
          sides[j]++;
          if (row) row.sides[j]++;
        }
      boundary[count++] = i;
    }
  // A moving stamp with little interior is often a small joint or detail.
  // Its neighbouring shades cannot reliably predict the intended contour.
  const edge = boundary.subarray(0, count);
  const broad = area >= edge.length * 4;
  let dominant = null;
  for (const [rgb, row] of counts) {
    if (
      dominant === null ||
      row.count > counts.get(dominant).count ||
      (row.count === counts.get(dominant).count && light(rgb) < light(dominant))
    )
      dominant = rgb;
  }
  if (learn && (!learn.cel || broad) && dominant !== null && max - light(dominant) >= 180 && edge.length >= 12) {
    const candidate = counts.get(dominant);
    if (candidate.count * 5 >= edge.length) {
      if (!learn.votes.has(dominant))
        learn.votes.set(dominant, { rgb: dominant, total: [0, 0, 0, 0], hits: [0, 0, 0, 0], frames: 0 });
      const vote = learn.votes.get(dominant);
      vote.frames++;
      for (let j = 0; j < 4; j++) {
        vote.total[j] += sides[j];
        vote.hits[j] += candidate.sides[j];
      }
    }
  }
  // Test the original mask on every side. Never trim a broad dark region
  // or convert a narrow marking that carries no corresponding interior.
  let changed = 0;
  if (rule && (!rule.cel || broad) && counts.has(rule.rgb) && light(rule.rgb) + 180 <= max) {
    const ink = rule.rgb,
      writes = new Map();
    const isInk = (i) => rgbAt(data, pixel(i)) === ink;
    for (const i of edge) {
      for (let j = 0; j < 4; j++) {
        const step = steps[j],
          inside = i - step;
        if (mask[i + step] || !rule.sides[j] || !mask[inside] || !mask[inside - step]) continue;
        const under = inside - step;
        if (isInk(under) || data[pixel(inside) * 4 + 3] !== 255 || data[pixel(under) * 4 + 3] !== 255) continue;
        if (!isInk(i)) {
          const color = rgbAt(data, pixel(i));
          if (
            light(color) < light(ink) + (max - light(ink)) * 0.8 ||
            (counts.size <= 2 && color === rgbAt(data, pixel(inside)) && color === rgbAt(data, pixel(under)))
          )
            writes.set(i, ink);
        } else if (
          isInk(inside) &&
          mask[inside - 1] &&
          mask[inside + 1] &&
          mask[inside - stride] &&
          mask[inside + stride]
        ) {
          writes.set(inside, rgbAt(data, pixel(under)));
        }
      }
    }
    for (const [i, rgb] of writes) {
      const a = 4 * pixel(i);
      data[a] = rgb >> 16;
      data[a + 1] = (rgb >> 8) & 255;
      data[a + 2] = rgb & 255;
    }
    changed = writes.size;
  }
  if (!report) return;
  let rim = 0,
    doubled = 0;
  const ink = rule?.rgb ?? dominant;
  for (const i of edge)
    if (rgbAt(data, pixel(i)) === ink) {
      rim++;
      if (
        steps.some(
          (s) => !mask[i + s] && mask[i - s] && rgbAt(data, pixel(i - s)) === ink && steps.every((t) => mask[i - s + t])
        )
      )
        doubled++;
    }
  return { area, mean: Math.round((100 * sumSpan) / area) / 100, edge: edge.length, rim, doubled, ink, changed };
}

export function rimRules(pools) {
  const rules = new Map();
  for (const [name, pool] of pools) {
    if (!pool.painted || !pool.votes.size) continue;
    const [p] = [...pool.votes.values()].sort((a, b) => b.frames - a.frames || a.rgb - b.rgb);
    const sides = p.hits.map((n, j) => n > 0 && n * 3 >= p.total[j]);
    if (sides.some(Boolean)) rules.set(name, { rgb: p.rgb, sides, cel: pool.cel });
  }
  return rules;
}

// Follow a named layer through displayed occurrences. Compare only the
// same edge colour and keep absent layers as gaps. Report the largest
// changes with frame names so a deliberate squash is easy to distinguish.
export function widthReview(project) {
  const { inkSamples, frames, animations } = project;
  if (!inkSamples || project.stills) return [];
  const results = [];
  for (const [animation, clip] of Object.entries(animations)) {
    const widths = new Map();
    for (let k = 1; k < clip.frames.length + Number(clip.loop); k++) {
      const a = clip.frames[k - 1],
        b = clip.frames[k % clip.frames.length];
      if (a === b) continue;
      for (const [part, old] of inkSamples[a]) {
        const next = inkSamples[b].get(part);
        if (!next || Math.min(old.area, next.area) < 4) continue;
        const delta = Math.abs(old.mean - next.mean);
        const same = old.ink === next.ink && Math.min(old.edge, next.edge) > 0;
        const rim = same ? Math.abs(old.rim / old.edge - next.rim / next.edge) : 0;
        const score = Math.max(delta / Math.min(old.mean, next.mean), rim);
        if (score < 0.15 || score <= (widths.get(part)?.score ?? 0)) continue;
        widths.set(part, {
          part,
          from: frames[a].name,
          to: frames[b].name,
          position: k % clip.frames.length,
          meanSpan: [old.mean, next.mean],
          area: [old.area, next.area],
          score,
          ...(same && { edgeInk: [old.rim, next.rim], edge: [old.edge, next.edge], double: [old.doubled, next.doubled] })
        });
      }
    }
    for (const row of widths.values()) results.push({ animation, ...row });
  }
  return results
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
    .map(({ score, ...row }) => row);
}
