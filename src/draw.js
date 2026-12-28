// Free drawing in a Node script. The caller supplies the poses and colours in ordinary JS. Each
// callback paints one transparent native frame, then pack writes the finished buffers as a group.
// Coordinates round once per local space. The contour is outside the union of a layer's marks,
// and highlights follow the shape's spans. Moving a shape must never change its light. A reflection copies
// the finished left half, including the lighting. A stroke blends just once. Shade its whole surface
// including one pixel beyond the crop. Clip and cut affect only the current group's pixels.
// A ring follows the inside of an oval in four-connected steps. All angles go clockwise from the right.
// An optional clear margin moves the whole set together. Never shift poses independently or redraw a callback.
import { fail, isObject, optionColor, portableName, CANVAS_SIDE } from './core.js';
import { fields, integer, number, boolean } from './authoring.js';
import { blend, polygonSpans, PNG_PIXELS } from './recipe.js';
import { paintLine, cosDeg, sinDeg } from './craft.js';
import { savePack, timed } from './pack.js';

const coord = n => Math.round(number(n, 'coordinate', -16384, 16384));

function canvas(width, height, pad) {
  let data = new Uint8ClampedArray(width * height * 4), left = pad, top = pad;
  const palette = new Map(), color = c => palette.get(c) ?? optionColor(c);
  const at = (x, y) => (y * width + x) * 4;
  const inside = (x, y) => x >= 0 && x < width && y >= 0 && y < height;
  // Single-character stamp keys in order, or an object when the names should read as words.
  function ink(colors, swatches) {
    if (typeof colors === 'string') {
      if (!colors || /[.\s]/.test(colors) || new Set(colors).size !== colors.length) fail('ink', 'use different one-character keys without spaces or dots');
      const values = typeof swatches === 'string' ? swatches.trim().split(/\s+/) : [];
      if (colors.length !== values.length) fail('ink', `expected ${colors.length} hex colours separated by spaces, one per key in "${colors}"`);
      colors = Object.fromEntries(values.map((v, i) => [colors[i], v]));
    }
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

  // A solid colour or three tones from dark to light.
  function shades(c) {
    if (!Array.isArray(c)) return [color(c)];
    if (c.length !== 3) fail('shade', 'expected [shadow, midtone, light]');
    return Array.from(c, color);
  }
  // Measure the full shape, including off-canvas rows. Spans come in top to bottom order.
  function fill(c, rows, keep) {
    const tones = shades(c), ramp = tones.length > 1, columns = new Map();
    if (ramp) for (const [y, x0, x1] of rows) {
      for (let x = Math.max(x0, -left); x <= Math.min(x1, width - 1 - left); x++) {
        const col = columns.get(x);
        if (col) col[1] = y; else columns.set(x, [y, y]);
      }
    }
    for (const [y, x0, x1] of rows) {
      if (y + top < 0 || y + top >= height) continue;
      for (let x = Math.max(x0, -left); x <= Math.min(x1, width - 1 - left); x++) {
        if (keep && !keep(x, y)) continue;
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
  function ellipse(c, x, y, rx, ry, keep) {
    if (rx < 0 || ry < 0) fail('oval', 'expected nonnegative radii');
    const rows = [];
    for (let i = -ry; i <= ry; i++) {
      const dx = Math.floor((rx + .5) * Math.sqrt(1 - i * i / ((ry + .5) * (ry + .5))));
      rows.push([y + i, x - dx, x + dx]);
    }
    fill(c, rows, keep);
  }
  function oval(c, x, y, rx, ry = rx) {
    ellipse(c, coord(x), coord(y), coord(rx), coord(ry));
  }
  const degrees = n => number(n, 'angle', -3600000, 3600000);
  function polar(x, y, r, angle) {
    number(x, 'polar.x', -16384, 16384); number(y, 'polar.y', -16384, 16384);
    number(r, 'polar.radius', 0, 16384); degrees(angle);
    return [x + r * cosDeg(angle), y + r * sinDeg(angle)];
  }
  function arc(c, x, y, radius, w = 1, from = 0, to = 360) {
    x = coord(x); y = coord(y);
    const r = Math.round(number(radius, 'arc.radius', 0, 16384));
    integer(w, 'arc.width', 1, 16385);
    const turn = degrees(to) - degrees(from), full = Math.abs(turn) >= 360;
    const ax = cosDeg(from), ay = sinDeg(from), bx = cosDeg(to), by = sinDeg(to);
    const wide = (turn < 0 ? turn + 360 : turn) > 180;
    const outer = (r + .5) * (r + .5);
    // Shrink the disk by w horizontal/vertical steps. The farthest point at that distance
    // lies on the longer axis. A one-pixel rim has no doubled corners at diagonal steps.
    // Test a clockwise sweep by its two boundary rays, including pixels on either ray.
    ellipse(c, x, y, r, r, (u, v) => {
      const dx = u - x, dy = v - y;
      if (dx * dx + dy * dy + w * (2 * Math.max(Math.abs(dx), Math.abs(dy)) + w) <= outer) return false;
      if (full) return true;
      if (!turn) return false;
      const after = ax * dy - ay * dx >= -1e-9, before = by * dx - bx * dy >= -1e-9;
      return wide ? after || before : after && before;
    });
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
    const sizes = Array.isArray(w) ? w : null;
    if (sizes) {
      if (sizes.length * 2 !== xy.length) fail('line.width', 'give one width per x,y pair');
      for (const size of sizes) integer(size, 'line.width', 1, CANVAS_SIDE);
    } else integer(w, 'line.width', 1, CANVAS_SIDE);
    const tones = shades(c), rgba = tones[0], ramp = tones.length > 1;
    const seen = !ramp && rgba[3] < 255 ? new Set() : null;
    // A shaded stroke is the union of round brush marks. Keep the deepest point at each pixel,
    // with one extra pixel for the lighting across a crop. A flat opaque line needs no mask.
    let x0 = 0, y0 = 0, pitch = width, tall = height;
    if (ramp) {
      // Only allocate and light the rectangle this stroke can cover, even on a large sheet.
      const radius = Math.floor((sizes ? sizes.reduce((a, b) => Math.max(a, b)) : w) / 2);
      let x1 = 0, y1 = 0;
      x0 = width; y0 = height;
      for (let i = 0; i < xy.length; i += 2) {
        const x = xy[i] + left, y = xy[i + 1] + top;
        x0 = Math.min(x0, x - radius); x1 = Math.max(x1, x + radius + 1);
        y0 = Math.min(y0, y - radius); y1 = Math.max(y1, y + radius + 1);
      }
      x0 = Math.max(0, x0) - 1; y0 = Math.max(0, y0) - 1;
      pitch = Math.min(width, x1) - x0 + 1; tall = Math.min(height, y1) - y0 + 1;
      if (pitch <= 2 || tall <= 2) return;
    }
    const depth = ramp ? new Float32Array(pitch * tall) : null;
    function mark(x, y, w) {
      const r = (w - 1) / 2, offset = Math.floor(r);
      x += left - x0 - offset; y += top - y0 - offset;
      for (let j = Math.max(0, -y); j < Math.min(w, tall - y); j++) for (let i = Math.max(0, -x); i < Math.min(w, pitch - x); i++) {
        const dx = 2 * i - w + 1, dy = 2 * j - w + 1, z = w * w - dx * dx - dy * dy;
        if (z < 0) continue;
        const k = (y + j) * pitch + x + i;
        if (depth) { if (z > depth[k]) depth[k] = z; continue; }
        const pos = k * 4;
        if (seen?.has(pos)) continue;
        seen?.add(pos);
        blend(data, pos, rgba);
      }
    }
    for (let i = 2; i < xy.length; i += 2) {
      const x = xy[i - 2], y = xy[i - 1], x2 = xy[i], y2 = xy[i + 1];
      const a = sizes ? sizes[i / 2 - 1] : w, b = sizes ? sizes[i / 2] : w;
      if (a === b) { paintLine(x, y, x2, y2, (u, v) => mark(u, v, a)); continue; }
      // A Bresenham step advances one pixel on the longer axis, regardless of visiting order.
      const length = Math.max(Math.abs(x2 - x), Math.abs(y2 - y));
      paintLine(x, y, x2, y2, (u, v) => {
        const d = Math.max(Math.abs(u - x), Math.abs(v - y));
        mark(u, v, length ? Math.round((a * (length - d) + b * d) / length) : Math.max(a, b));
      });
    }
    if (depth) {
      // The height in half pixels. A weighted difference across the eight neighbours lights the
      // top left. Taking the slope after the whole stroke avoids seams at joints and tapers.
      for (let i = 0; i < depth.length; i++) if (depth[i]) depth[i] = Math.sqrt(depth[i]);
      for (let y = 1; y < tall - 1; y++) for (let x = 1; x < pitch - 1; x++) {
        const p = y * pitch + x;
        if (!depth[p]) continue;
        const slope = step => depth[p + step] - depth[p - step];
        const light = slope(1) + 4 * slope(pitch) + 3 * slope(pitch + 1) + 2 * slope(pitch - 1);
        blend(data, at(x + x0, y + y0), tones[light >= 16 ? 2 : light <= -12 ? 0 : 1]);
      }
    }
  }
  // A group paints once in isolation. Even a failed or asynchronous callback must restore its parent.
  function isolate(dx, dy, draw, path) {
    const dest = data, src = new Uint8ClampedArray(data.length);
    left += dx; top += dy; data = src;
    try {
      const result = draw();
      if (typeof result?.then === 'function') {
        // The caller gets the synchronous layer error even if the abandoned callback later rejects.
        Promise.resolve(result).catch(() => {});
        fail(path, 'draw the group synchronously');
      }
    } finally { data = dest; left -= dx; top -= dy; }
    return src;
  }
  // Composite a group once against the existing paint. Clip keeps destination alpha
  // (source atop), and cut takes away the coverage of the drawn mask (destination out).
  function mask(draw, erase) {
    const src = isolate(0, 0, draw, erase ? 'cut' : 'clip');
    for (let i = 0; i < src.length; i += 4) {
      const a = data[i + 3], coverage = src[i + 3];
      if (!a || !coverage) continue;
      if (erase) {
        data[i + 3] = Math.round(a * (255 - coverage) / 255);
        if (!data[i + 3]) data.fill(0, i, i + 3);
      } else {
        data[i + 3] = 255;
        blend(data, i, src.subarray(i, i + 4));
        data[i + 3] = a;
      }
    }
  }
  // Reflect the left half of the finished group across x. This mirrors stamps, contours and even-width
  // strokes exactly. A half-integer axis runs between columns. A pixel on the axis blends just once.
  function mirror(x, draw) {
    const twice = Math.round(number(x, 'mirror.x', -16384, 16384) * 2) + 2 * left;
    const src = isolate(0, 0, draw, 'mirror');
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const from = Math.min(x, twice - x);
      if (from < 0) continue;
      const j = at(from, y);
      if (src[j + 3]) blend(data, at(x, y), src.subarray(j, j + 4));
    }
  }
  function layer(dx, dy, edge, draw) {
    const bands = edge == null ? [] : Array.isArray(edge) ? edge : [edge];
    if (bands.length > 255) fail('layer', 'at most 255 contour bands');
    const tones = Array.from(bands, color);
    const src = isolate(coord(dx), coord(dy), draw, 'layer');
    // Distance in horizontal and vertical steps from the union. Two sweeps, independent of band count.
    const dist = tones.length ? new Uint16Array(width * height) : null;
    if (dist) {
      const far = tones.length + 1;
      for (let i = 0; i < dist.length; i++) if (!src[4 * i + 3]) {
        dist[i] = Math.min(far, i % width ? dist[i - 1] + 1 : far, i >= width ? dist[i - width] + 1 : far);
      }
      for (let i = dist.length - 1; i >= 0; i--) if (dist[i]) {
        dist[i] = Math.min(dist[i], (i + 1) % width ? dist[i + 1] + 1 : far, i + width < dist.length ? dist[i + width] + 1 : far);
      }
    }
    for (let i = 0; i < src.length; i += 4) {
      if (src[i + 3]) blend(data, i, src.subarray(i, i + 4));
      else if (dist && dist[i / 4] <= tones.length) blend(data, i, tones[dist[i / 4] - 1]);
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
  return { ink, dot, stamp, box, oval, arc, polar, poly, line, layer, mirror, glow, clip: draw => mask(draw, false), cut: draw => mask(draw, true), get data() { return data; } };
}

// Draw one margin past each edge, plus one guard pixel to catch a cut-off stroke. The union includes
// translucent marks. Choose the smallest whole-pixel shift that leaves the requested space on all sides.
// When the artwork is too large or crosses the guard, keep the original window and tell the caller.
function frameTogether(clips, w, h, margin, pad) {
  const frames = Object.values(clips).flatMap(clip => clip.frames);
  const width = w + 2 * pad, height = h + 2 * pad;
  let left = width, top = height, right = -1, bottom = -1;
  for (const { data } of frames) for (let i = 0; i < data.length; i += 4) if (data[i + 3]) {
    const x = i / 4 % width, y = Math.floor(i / 4 / width);
    left = Math.min(left, x); top = Math.min(top, y);
    right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  let dx = 0, dy = 0, note;
  const cut = left === 0 || top === 0 || right === width - 1 || bottom === height - 1;
  if (cut || right - left + 1 > w - 2 * margin || bottom - top + 1 > h - 2 * margin) {
    note = `Could not leave a ${margin} px margin. Kept the original position. ` +
      (cut ? 'Move marks closer to the canvas.' : 'Reduce the drawing or its range of motion.');
  } else if (right >= 0) {
    dx = Math.max(pad + margin - left, Math.min(0, pad + w - margin - 1 - right));
    dy = Math.max(pad + margin - top, Math.min(0, pad + h - margin - 1 - bottom));
    if (dx || dy) note = `Shifted every frame by [${dx},${dy}] for a ${margin} px margin.`;
  }
  const x0 = Math.max(0, pad - dx), x1 = Math.min(width, pad - dx + w);
  for (const frame of frames) {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = Math.max(0, pad - dy); y < Math.min(height, pad - dy + h); y++) {
      const start = y * width + x0;
      data.set(frame.data.subarray(start * 4, (start + x1 - x0) * 4), ((y + dy - pad) * w + x0 + dx - pad) * 4);
    }
    frame.data = data;
  }
  return note;
}

// A duration makes one still, a list gives each pose its time. The object form sets loop like pack.
export async function sprite(directory, name, width, height, timing, draw, options = {}) {
  portableName(name, 'name');
  integer(width, 'width', 1, CANVAS_SIDE);
  integer(height, 'height', 1, CANVAS_SIDE);
  fields(options, ['scale', 'background', 'dither', 'look', 'margin'], 'options');
  const { margin = 0, ...pack } = options;
  integer(margin, 'margin', 0, Math.floor((Math.min(width, height) - 1) / 2));
  const pad = margin ? margin + 1 : 0;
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
      const p = canvas(width + 2 * pad, height + 2 * pad, pad);
      await draw(p, i, key);
      frames[i] = { data: p.data, width, height };
    }
  }
  const note = margin && frameTogether(clips, width, height, margin, pad);
  const result = await savePack(directory, name, clips, { ...pack, autoScale: 4 });
  if (note) (result.notes ??= []).unshift(note);
  return result;
}
