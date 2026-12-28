// Free drawing in a Node script. The caller supplies the poses and colours in ordinary JS. Each
// callback paints one transparent native frame, then pack writes the finished buffers as a group.
// Coordinates round once per local space. The contour is outside the union of a layer's marks,
// and highlights follow the shape's spans. Moving a shape must never change its light.
import { fail, isObject, optionColor, portableName, CANVAS_SIDE } from './core.js';
import { fields, integer, number, boolean } from './authoring.js';
import { blend, polygonSpans, PNG_PIXELS } from './recipe.js';
import { paintLine } from './craft.js';
import { savePack, timed } from './pack.js';

const coord = n => Math.round(number(n, 'coordinate', -16384, 16384));

function canvas(width, height) {
  let data = new Uint8ClampedArray(width * height * 4), left = 0, top = 0;
  const palette = new Map(), color = c => palette.get(c) ?? optionColor(c);
  const at = (x, y) => (y * width + x) * 4;
  const inside = (x, y) => x >= 0 && x < width && y >= 0 && y < height;
  function ink(colors) {
    if (!isObject(colors)) fail('ink', 'expected a map from names to hex colours');
    for (const [key, value] of Object.entries(colors)) palette.set(key, optionColor(value, {}, 'ink.' + key));
  }
  function paint(x, y, rgba, strength = 1) {
    x += left; y += top;
    if (inside(x, y)) blend(data, at(x, y), rgba, strength);
  }
  function dot(c, x, y) { paint(coord(x), coord(y), color(c)); }
  function stamp(x, y, rows) {
    x = coord(x); y = coord(y);
    if (typeof rows === 'string') rows = rows.trim().split(/\s+/);
    if (!Array.isArray(rows) || rows.some(row => typeof row !== 'string')) fail('stamp', 'expected a string or a list of rows');
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] !== '.' && row[i] !== ' ') paint(x + i, y + j, color(row[i]));
    });
  }

  // Three tones or one flat colour. Measure each visible column over the full shape, including
  // off-canvas rows. Spans come in top to bottom order. Only visit pixels that could be visible.
  function fill(c, rows) {
    const ramp = Array.isArray(c), columns = new Map();
    if (ramp && c.length !== 3) fail('shade', 'expected [shadow, midtone, light]');
    const tones = ramp ? c.map(color) : [color(c)];
    if (ramp) for (const [y, x0, x1] of rows) {
      for (let x = Math.max(x0, -left); x <= Math.min(x1, width - 1 - left); x++) {
        const col = columns.get(x);
        if (col) col[1] = y; else columns.set(x, [y, y]);
      }
    }
    for (const [y, x0, x1] of rows) {
      if (y + top < 0 || y + top >= height) continue;
      for (let x = Math.max(x0, -left); x <= Math.min(x1, width - 1 - left); x++) {
        if (!ramp) { paint(x, y, tones[0]); continue; }
        const [y0, y1] = columns.get(x), u = (x - x0 + .5) / (x1 - x0 + 1), v = (y - y0 + .5) / (y1 - y0 + 1);
        const depth = u * .42 + v * .58;
        paint(x, y, tones[depth < .30 ? 2 : depth > .61 ? 0 : 1]);
      }
    }
  }
  function box(c, x, y, w, h) {
    x = coord(x); y = coord(y); w = coord(w); h = coord(h);
    if (w < 0 || h < 0) fail('box', 'expected nonnegative width and height');
    fill(c, Array.from({ length: h }, (_, i) => [y + i, x, x + w - 1]));
  }
  function oval(c, x, y, rx, ry = rx) {
    x = coord(x); y = coord(y); rx = coord(rx); ry = coord(ry);
    if (rx < 0 || ry < 0) fail('oval', 'expected nonnegative radii');
    const rows = [];
    for (let i = -ry; i <= ry; i++) {
      const dx = Math.floor((rx + .5) * Math.sqrt(1 - i * i / ((ry + .5) * (ry + .5))));
      rows.push([y + i, x - dx, x + dx]);
    }
    fill(c, rows);
  }
  function poly(c, ...xy) {
    if (xy.length < 6 || xy.length % 2) fail('poly', 'expected three or more x,y pairs');
    const points = [], rows = [];
    for (let i = 0; i < xy.length; i += 2) points.push([coord(xy[i]), coord(xy[i + 1])]);
    polygonSpans(points, true, () => {}, (y, a, b) => rows.push([y, a, b]));
    fill(c, rows);
  }
  // Sweep a round nib. Overlapping marks of the same stroke take alpha only once.
  function line(c, w, ...xy) {
    if (xy.length < 4 || xy.length % 2) fail('line', 'expected two or more x,y pairs');
    xy = xy.map(coord);
    integer(w, 'line.width', 1, CANVAS_SIDE);
    const rgba = color(c), r = (w - 1) / 2, offset = Math.floor(r), seen = rgba[3] < 255 ? new Set() : null;
    function mark(x, y) {
      x += left - offset; y += top - offset;
      for (let j = Math.max(0, -y); j < Math.min(w, height - y); j++) for (let i = Math.max(0, -x); i < Math.min(w, width - x); i++) {
        if ((i - r) * (i - r) + (j - r) * (j - r) > w * w / 4) continue;
        const pos = at(x + i, y + j);
        if (seen?.has(pos)) continue;
        seen?.add(pos);
        blend(data, pos, rgba);
      }
    }
    for (let i = 2; i < xy.length; i += 2) paintLine(xy[i - 2], xy[i - 1], xy[i], xy[i + 1], mark);
  }
  function layer(dx, dy, edge, draw) {
    dx = coord(dx); dy = coord(dy);
    const dest = data, src = new Uint8ClampedArray(data.length), border = edge == null ? null : color(edge);
    left += dx; top += dy; data = src;
    try {
      const result = draw();
      if (typeof result?.then === 'function') {
        // The caller gets the synchronous layer error even if the abandoned callback later rejects.
        Promise.resolve(result).catch(() => {});
        fail('layer', 'draw a layer synchronously');
      }
    } finally { data = dest; left -= dx; top -= dy; }
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const i = at(x, y);
      if (src[i + 3]) blend(dest, i, src.subarray(i, i + 4));
      else if (border && (x && src[i - 1] || x + 1 < width && src[i + 7] || src[i - width * 4 + 3] || src[i + width * 4 + 3])) blend(dest, i, border);
    }
  }
  function glow(c, x, y, radius, strength = .6) {
    x = coord(x); y = coord(y);
    number(radius, 'glow.radius', 1, 4096);
    number(strength, 'glow.strength', 0, 1);
    const light = color(c), r = Math.ceil(radius);
    for (let j = Math.max(-r, -top - y); j <= Math.min(r, height - 1 - top - y); j++) {
      for (let i = Math.max(-r, -left - x); i <= Math.min(r, width - 1 - left - x); i++) {
        const d = Math.sqrt(i * i + j * j) / radius;
        if (d < 1) paint(x + i, y + j, light, Math.round((1 - d) * strength * 16) / 16);
      }
    }
  }
  return { ink, dot, stamp, box, oval, poly, line, layer, glow, get data() { return data; } };
}

// A duration makes one still, a list gives each pose its time. The object form sets loop like pack.
export async function sprite(directory, name, width, height, timing, draw, options = {}) {
  portableName(name, 'name');
  integer(width, 'width', 1, CANVAS_SIDE);
  integer(height, 'height', 1, CANVAS_SIDE);
  fields(options, ['scale', 'background', 'dither', 'look'], 'options');
  if (options.dither !== undefined) boolean(options.dither, 'dither');
  if (options.look !== undefined) boolean(options.look, 'look');
  if (options.scale !== undefined) integer(options.scale, 'scale', 1, 16);
  if (!isObject(timing) || !Object.keys(timing).length) fail('timing', 'expected a named still or animation with its frame times');
  let count = 0;
  const animations = Object.fromEntries(Object.entries(timing).map(([key, spec]) => {
    portableName(key, 'animation');
    if (key.length > 60) fail('animation', 'leave room for the frame number by using at most 60 characters');
    const ms = isObject(spec) ? spec.ms : spec, n = Array.isArray(ms) ? ms.length : 1;
    count += n;
    if (!n || count > 256 || count * width * height > PNG_PIXELS) fail(key, 'expected 1 to 256 frames within one sheet');
    for (let i = 0; i < n; i++) integer(Array.isArray(ms) ? ms[i] : ms, key + '[' + i + ']', 1, 60000);
    return [key, { frames: new Array(n) }];
  }));
  const clips = timed(animations, { timing });
  for (const [key, { frames }] of Object.entries(clips)) {
    for (let i = 0; i < frames.length; i++) {
      const p = canvas(width, height);
      await draw(p, i, key);
      frames[i] = { data: p.data, width, height };
    }
  }
  return savePack(directory, name, clips, { ...options, autoScale: 4 });
}
