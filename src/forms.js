// The `forms` operation: a drawing given as shapes and local colours, painted as volumes under one light.
//
// A caller says where things are and what colour they are in plain light; this module does what a pixel artist does
// next. Each shape gets a surface (rounded, flat, or turned about an axis), its tone moves along its colour's ramp as
// that surface turns from the light, shapes shade what they lie over, marks laid `on` a shape take its light, texture
// shows where light turns to shade and leaves the rest quiet, and the outline takes each material's own dark.
//
// What must stay true: the result is palette keys only (never a new colour); the same input gives the same cells on
// every engine (+ - * / and sqrt, craft's trigonometry and hashing, fixed iterations); a colour on no ramp is drawn
// flat; a later shape covers an earlier one. Coordinates are canvas pixels, a whole number being a pixel's centre.
import { cosDeg, sinDeg, atan2Deg, random, turnRows } from './craft.js';

export const FORM_KINDS = ['round', 'flat', 'column', 'roll'];
export const FORM_TEXTURES = ['grain', 'hair', 'leaves', 'stone', 'planks', 'bricks', 'tiles'];
// Those laid in courses, which go round a turned shape, and those `bend` curves round one.
const COURSES = ['planks', 'bricks', 'tiles'], BENT = [...COURSES, 'stone'];
export const FORM_LIMIT = 256;
const SHAPE_FIELDS = ['name', 'points', 'limb', 'ellipse', 'puffs', 'rows', 'at', 'holes', 'curve', 'turn', 'mirror', 'color', 'tone', 'form', 'bevel', 'facing', 'bulge', 'on', 'lift', 'shine', 'texture', 'glow', 'outline'];
// What a typed mark (`rows`) takes: it is flat, and its characters are its colours.
const TYPED_FIELDS = ['name', 'rows', 'at', 'turn', 'mirror', 'tone', 'on', 'glow'];
const LIGHT = [-0.5, -0.62, 0.8];
// Where the tone steps, by how squarely a surface faces the light. A surface facing the viewer sits in the middle of
// `color` itself.
const LIT = 0.88, HALF = 0.42, DARK = 0.02;
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

// ---- Reading ----------------------------------------------------------------------------------------------------

function num(value, path, min, max, fail) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) fail(path, `expected a number from ${min} to ${max}`);
  return value;
}
function tuple(value, path, size, min, max, fail, what) {
  if (!Array.isArray(value) || value.length !== size) fail(path, `expected ${what}`);
  return value.map((n, i) => num(n, `${path}[${i}]`, min, max, fail));
}

// The lamps of a drawing, or of one part of a figure: what each lifts along its ramp, most at its centre.
export function readLamps(lamps, path, { fail, object }) {
  if (lamps !== undefined && (!Array.isArray(lamps) || lamps.length > 32)) fail(path, 'expected up to 32 {x, y, radius, steps}');
  return (lamps ?? []).map((lamp, i) => {
    const p = `${path}[${i}]`;
    object(lamp, p, ['x', 'y', 'radius', 'steps']);
    return { x: num(lamp.x, `${p}.x`, -4096, 4096, fail), y: num(lamp.y, `${p}.y`, -4096, 4096, fail), radius: num(lamp.radius, `${p}.radius`, 1, 1024, fail), steps: num(lamp.steps ?? 1, `${p}.steps`, 0, 4, fail) };
  });
}
// A mark typed as rows of palette keys (a crest, a number, an eye, a mouth) about its middle, `at`. As polygons those few
// pixels came out different in every frame of a body that moves, and two artists built tables of rectangles to stop it.
function readTyped(shape, path, names, { fail, ramps }) {
  const { rows, at } = shape, extra = SHAPE_FIELDS.find(key => shape[key] !== undefined && !TYPED_FIELDS.includes(key));
  if (extra) fail(`${path}.${extra}`, `a typed mark takes ${TYPED_FIELDS.join(', ')}; its rows give its colours and its outline`);
  if (!Array.isArray(rows) || !rows.length || rows.length > 64 || rows.some(row => typeof row !== 'string' || !row.length || row.length > 64 || row.length !== rows[0].length)) fail(`${path}.rows`, 'expected 1 to 64 rows of one width, up to 64 palette keys each, with a dot where the shape shows');
  const keys = [...new Set(rows.join(''))].filter(key => key !== '.' && key !== ' ');
  if (!keys.length) fail(`${path}.rows`, 'expected at least one palette key');
  if (!names.has(shape.on)) fail(`${path}.on`, `a typed mark lies on an earlier shape: expected its name${names.size ? `, one of ${[...names.keys()].join(', ')}` : ', and none has a name yet'}. A drawing of its own is a grid operation after forms`);
  if (shape.glow !== undefined && typeof shape.glow !== 'boolean') fail(`${path}.glow`, 'expected a boolean');
  const tone = num(shape.tone ?? 0, `${path}.tone`, -8, 8, fail);
  if (!Number.isInteger(tone)) fail(`${path}.tone`, 'expected whole steps along the ramp');
  return { path, kind: 'rows', rows, points: [tuple(at, `${path}.at`, 2, -4096, 4096, fail, '[x, y], the middle of the mark')], turn: num(shape.turn ?? 0, `${path}.turn`, -360, 360, fail), flip: false,
    ...(shape.mirror !== undefined && { mirror: num(shape.mirror, `${path}.mirror`, -4096, 4096, fail) }), on: names.get(shape.on), glow: shape.glow === true, tone, form: 'flat', facing: [0, 0], bevel: 0, bulge: 1, shine: 0, curve: false,
    inks: keys.map(key => { const ramp = ramps.find(list => list.includes(key)) ?? [key]; return { only: key, color: key, ramp, base: ramp.indexOf(key) }; }) };
}
// The points a shape is given by, as [x, y, ...radii], whatever its kind.
export const spotsOf = shape => shape?.ellipse ? [shape.ellipse] : shape?.points ?? shape?.limb ?? shape?.puffs ?? (shape?.rows ? [shape.at] : undefined);
function readShape(shape, path, names, { fail, object, ramps }) {
  object(shape, path, SHAPE_FIELDS);
  if (shape.rows !== undefined) return readTyped(shape, path, names, { fail, ramps });
  if (shape.at !== undefined) fail(`${path}.at`, 'at is the middle of a typed mark; it goes with rows');
  const given = ['points', 'limb', 'ellipse', 'puffs'].filter(key => shape[key] !== undefined);
  if (given.length !== 1) fail(path, `expected one of points (a closed outline), limb ([x, y, radius] along a line), ellipse ([cx, cy, rx, ry]) puffs ([x, y, radius] each, one cloud) or rows (a mark typed in palette keys, on a shape)${given.length ? `, not ${given.join(' and ')}` : ''}`);
  const out = { path, kind: given[0] };
  if (shape.points !== undefined) {
    if (!Array.isArray(shape.points) || shape.points.length < 3 || shape.points.length > 128) fail(`${path}.points`, 'expected 3 to 128 [x, y] points');
    out.points = shape.points.map((p, i) => tuple(p, `${path}.points[${i}]`, 2, -4096, 4096, fail, '[x, y]'));
  } else if (shape.limb !== undefined) {
    if (!Array.isArray(shape.limb) || shape.limb.length < 2 || shape.limb.length > 64) fail(`${path}.limb`, 'expected 2 to 64 [x, y, radius] points');
    out.points = shape.limb.map((p, i) => tuple(p, `${path}.limb[${i}]`, 3, -4096, 4096, fail, '[x, y, radius]'));
    out.points.forEach((p, i) => num(p[2], `${path}.limb[${i}][2]`, 0, 256, fail));
  } else if (shape.puffs !== undefined) {
    if (!Array.isArray(shape.puffs) || !shape.puffs.length || shape.puffs.length > 64) fail(`${path}.puffs`, 'expected 1 to 64 [x, y, radius] puffs');
    out.points = shape.puffs.map((p, i) => tuple(p, `${path}.puffs[${i}]`, 3, -4096, 4096, fail, '[x, y, radius]'));
    out.points.forEach((p, i) => num(p[2], `${path}.puffs[${i}][2]`, 0, 256, fail));
  } else {
    out.points = [tuple(shape.ellipse, `${path}.ellipse`, 4, -4096, 4096, fail, '[cx, cy, rx, ry]')];
    out.points[0].slice(2).forEach((r, i) => num(r, `${path}.ellipse[${i + 2}]`, 0, 1024, fail));
  }
  if (shape.glow !== undefined && typeof shape.glow !== 'boolean') fail(`${path}.glow`, 'expected a boolean');
  out.glow = shape.glow === true;
  if (shape.outline !== undefined && typeof shape.outline !== 'boolean') fail(`${path}.outline`, 'expected a boolean: false leaves the line round the drawing off this shape. Its colour is the outline of the operation or the source');
  out.bare = shape.outline === false;
  if (shape.curve !== undefined && typeof shape.curve !== 'boolean') fail(`${path}.curve`, 'expected a boolean');
  if (shape.curve !== undefined && ['ellipse', 'puffs'].includes(out.kind)) fail(`${path}.curve`, 'curve goes with points or limb');
  if (shape.turn !== undefined && out.kind !== 'ellipse') fail(`${path}.turn`, 'turn goes with ellipse; give points where they are');
  out.curve = shape.curve ?? out.kind === 'limb';
  out.turn = num(shape.turn ?? 0, `${path}.turn`, -360, 360, fail);
  if (shape.holes !== undefined) {
    const p = `${path}.holes`;
    if (!['points', 'ellipse'].includes(out.kind)) fail(p, 'holes go in a shape of points or an ellipse; a ring can also be a limb that ends where it starts');
    if (!Array.isArray(shape.holes) || !shape.holes.length || shape.holes.length > 16) fail(p, 'expected 1 to 16 holes, each {points} or {ellipse}');
    out.holes = shape.holes.map((hole, i) => {
      object(hole, `${p}[${i}]`, ['points', 'ellipse', 'curve', 'turn']);
      return readShape({ ...hole, color: shape.color, form: 'flat' }, `${p}[${i}]`, names, { fail, object, ramps });
    });
  }
  if (shape.mirror !== undefined) out.mirror = num(shape.mirror, `${path}.mirror`, -4096, 4096, fail);
  if (typeof shape.color !== 'string') fail(`${path}.color`, 'expected a palette key: the colour in plain light');
  out.color = shape.color;
  const ramp = ramps.find(keys => keys.includes(shape.color));
  out.ramp = ramp ?? [shape.color];
  out.base = out.ramp.indexOf(shape.color);
  out.tone = num(shape.tone ?? 0, `${path}.tone`, -8, 8, fail);
  if (!Number.isInteger(out.tone)) fail(`${path}.tone`, 'expected whole steps along the ramp');
  out.form = shape.form ?? 'round';
  if (!FORM_KINDS.includes(out.form)) fail(`${path}.form`, `expected ${FORM_KINDS.join(', ')}`);
  if (shape.bevel !== undefined && out.form !== 'flat') fail(`${path}.bevel`, 'bevel rounds the edges of a flat form; set "form": "flat"');
  if (shape.facing !== undefined && out.form !== 'flat') fail(`${path}.facing`, 'facing turns a flat form; set "form": "flat"');
  out.bevel = num(shape.bevel ?? 0, `${path}.bevel`, 0, 64, fail);
  out.facing = shape.facing === undefined ? [0, 0] : tuple(shape.facing, `${path}.facing`, 2, -2, 2, fail, '[x, y], which way the face leans: [0, -1] up, [1, 0] right');
  out.bulge = num(shape.bulge ?? 1, `${path}.bulge`, 0, 3, fail);
  if (shape.on !== undefined) {
    if (!names.has(shape.on)) fail(`${path}.on`, names.size ? `expected the name of an earlier shape: ${[...names.keys()].join(', ')}` : 'expected the name of an earlier shape; none has a name yet');
    out.on = names.get(shape.on);
  }
  if (shape.lift !== undefined) out.lift = num(shape.lift, `${path}.lift`, 0, 32, fail);
  if (out.lift !== undefined && out.on) fail(`${path}.lift`, 'a mark laid on a shape has no height of its own; leave out lift, or leave out on');
  out.shine = num(shape.shine ?? 0, `${path}.shine`, 0, 1, fail);
  if (shape.texture !== undefined) {
    const p = `${path}.texture`, texture = typeof shape.texture === 'string' ? { type: shape.texture } : shape.texture;
    object(texture, p, ['type', 'size', 'depth', 'along', 'plane', 'bend', 'seed']);
    if (!FORM_TEXTURES.includes(texture.type)) fail(typeof shape.texture === 'string' ? p : `${p}.type`, `expected ${FORM_TEXTURES.join(', ')}`);
    out.texture = { type: texture.type, size: num(texture.size ?? (texture.type === 'grain' ? 2 : texture.type === 'hair' ? 1.5 : 6), `${p}.size`, 1, 64, fail),
      depth: num(texture.depth ?? 0.5, `${p}.depth`, 0, 1, fail), along: texture.along === undefined ? undefined : num(texture.along, `${p}.along`, -360, 360, fail),
      seed: num(texture.seed ?? 0, `${p}.seed`, 0, 2147483647, fail) };
    if (texture.plane !== undefined) {
      if (!BENT.includes(texture.type)) fail(`${p}.plane`, `plane lays courses on a slanting face: it goes with ${BENT.join(', ')}`);
      if (texture.along !== undefined || texture.bend !== undefined || shape.form === 'column') fail(`${p}.plane`, 'plane gives the directions of a flat face: leave out along and bend, and do not use it on a column');
      out.texture.plane = plane(texture.plane, `${p}.plane`, fail);
    }
    if (texture.bend !== undefined) {
      if (!BENT.includes(texture.type)) fail(`${p}.bend`, `bend curves courses: it goes with ${BENT.join(', ')}`);
      out.texture.bend = num(texture.bend, `${p}.bend`, -1, 1, fail);
    }
    if (!Number.isInteger(out.texture.seed)) fail(`${p}.seed`, 'expected a whole number');
  }
  return out;
}

// ---- Outlines and surfaces --------------------------------------------------------------------------------------

// A smooth line through every point (Catmull-Rom). A point given twice is a corner.
function smooth(points, closed) {
  const n = points.length, out = [], at = i => closed ? points[(i + n) % n] : points[clamp(i, 0, n - 1)];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    if (b[0] === c[0] && b[1] === c[1]) { out.push(b); continue; }
    const span = Math.sqrt((c[0] - b[0]) ** 2 + (c[1] - b[1]) ** 2), steps = clamp(Math.ceil(span / 1.5), 2, 24);
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t;
      out.push(b.map((_, j) => Math.max(j === 2 ? 0 : -Infinity, 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))));
    }
  }
  if (!closed) out.push(points[n - 1]);
  return out;
}

const reflect = (shape, axis) => ({ ...shape, turn: -shape.turn, axis, flip: !shape.flip, facing: [-shape.facing[0], shape.facing[1]],
  points: shape.points.map(p => [2 * axis - p[0], ...p.slice(1)]), ...(shape.holes && { holes: shape.holes.map(hole => reflect(hole, axis)) }) });

// Where a spot of a part lies on the canvas, given how the part stands there; `faced` is its direction alone.
const faced = ({ angle = 0, flipX = false }, x, y) => { const c = cosDeg(angle), s = sinDeg(angle), side = flipX ? -1 : 1; return [side * x * c - y * s, side * x * s + y * c]; };
// A part that curls turns further the farther out it is, by `curl` degrees at `far` pixels from its joint.
const curled = ({ curl, far }, x, y) => curl ? curl * Math.min(1, Math.sqrt(x * x + y * y) / far) : 0;
// A bone that swells is wider by a share of its width, none at its joint and all of it from `full` pixels along.
const swollen = ({ swell }, x) => swell ? 1 + swell.by * clamp(x / swell.full, 0, 1) : 1;
export const settled = (frame, x, y) => {
  const [sx, sy] = frame.stretch ?? [1, 1], [u, v] = faced(frame, x * sx, y * sy * swollen(frame, x)), more = curled(frame, x, y);
  if (!more) return [frame.at[0] + u, frame.at[1] + v];
  const c = cosDeg(more), s = sinDeg(more);
  return [frame.at[0] + u * c - v * s, frame.at[1] + u * s + v * c];
};

// A shape given about a joint, set on the canvas (src/pose-forms.js): stretched, flipped, turned, then moved to `at`.
function settle(shape, frame) {
  const { at: [ax, ay], angle = 0, flipX = false, stretch: [sx, sy] = [1, 1], group, socket } = frame;
  const c = cosDeg(angle), s = sinDeg(angle), side = flipX ? -1 : 1;
  const face = ([x, y]) => faced(frame, x, y), place = ([x, y]) => settled(frame, x, y);
  // A typed mark is written as it is seen on the figure at rest (`stood`), whichever way its bone lies there: a number on a
  // chest whose bone points up is typed upright.
  if (shape.kind === 'rows') { const rest = frame.stood ?? {}, turned = flipX !== (rest.flipX ?? false); return { ...shape, group, socket: false, flip: shape.flip !== turned, turn: (turned ? -shape.turn : shape.turn) + angle + (turned ? 1 : -1) * (rest.angle ?? 0), points: shape.points.map(place) }; }
  return { ...shape, ...(shape.holes && { holes: shape.holes.map(hole => settle(hole, { ...frame, group: undefined, socket: undefined })) }), group, socket: socket && shape.kind === 'limb' && shape.points[0][0] === 0, facing: face(shape.facing), turn: side * shape.turn + angle + (shape.kind === 'ellipse' ? curled(frame, ...shape.points[0]) : 0),
    points: shape.points.map(p => shape.kind === 'ellipse' ? [...place(p), p[2] * sx, p[3] * sy * swollen(frame, p[0])] : [...place(p), ...p.slice(2)]),
    // Texture is read in the part's own frame, so it turns with the part and does not crawl over it.
    local: { cell: (x, y) => { const u = x - ax, v = y - ay; const along = side * (u * c + v * s) / sx; return [along, (v * c - u * s) / sy / swollen(frame, along)]; }, run: a => flipX ? 180 - (a - angle) : a - angle, out: face } };
}

// The cells a shape covers and the surface normal at each. `along` is the direction its texture runs, in degrees,
// where the shape has one of its own (a limb).
function surface(shape, width, height, light) {
  if (shape.kind === 'rows') return typed(shape);
  let line = shape.points;
  if (shape.curve) line = smooth(line, shape.kind === 'points');
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of line) {
    const rx = shape.kind === 'limb' || shape.kind === 'puffs' ? p[2] : shape.kind === 'ellipse' ? Math.max(p[2], p[3]) : 0;
    x0 = Math.min(x0, p[0] - rx); y0 = Math.min(y0, p[1] - rx); x1 = Math.max(x1, p[0] + rx); y1 = Math.max(y1, p[1] + rx);
  }
  // The whole shape, even where it leaves the canvas, so its surface does not change as it does. Far outside is dropped.
  x0 = Math.max(Math.floor(x0) - 1, -width); y0 = Math.max(Math.floor(y0) - 1, -height); x1 = Math.min(Math.ceil(x1) + 1, 2 * width); y1 = Math.min(Math.ceil(y1) + 1, 2 * height);
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  if (w <= 0 || h <= 0) return { x0, y0, w: 0, h: 0, area: 0 };
  const mask = new Uint8Array(w * h), nx = new Float64Array(w * h), ny = new Float64Array(w * h), run = shape.kind === 'limb' ? new Float64Array(w * h) : null;
  let area = 0, even;
  if (shape.kind === 'ellipse') {
    const [cx, cy, rx, ry] = line[0], c = cosDeg(shape.turn), s = sinDeg(shape.turn), a = rx + 0.25, b = ry + 0.25;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const dx = x + x0 - cx, dy = y + y0 - cy, u = (dx * c + dy * s) / a, v = (dy * c - dx * s) / b;
      if (u * u + v * v > 1) continue;
      mask[i] = 1; area++; nx[i] = u * c - v * s; ny[i] = u * s + v * c;
    }
    area -= rounded(mask, w, h);
    // A ring is round about its own band, not about the middle that is gone.
    if (shape.holes) { area -= pierce(shape.holes, x0, y0, w, h, mask, width, height); nx.fill(0); ny.fill(0); if (shape.form === 'round') inflate(mask, w, h, nx, ny); }
  } else if (shape.kind === 'puffs') {
    area = billow(line, x0, y0, w, h, mask, nx, ny);
    if (!shape.texture && shape.form === 'round') { area += mended(line, w, h, mask); even = lobed(line, x0, y0, w, h, mask, light, shape.bulge); }
  }
  else if (shape.kind === 'limb' && line.every(p => p[2] < 0.25)) {
    for (const [x, y, angle] of thread(line)) { const i = (y - y0) * w + x - x0; if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && !mask[i]) { mask[i] = 1; run[i] = angle; area++; } }
  } else if (shape.kind === 'limb') {
    const best = new Float64Array(w * h).fill(Infinity);
    for (let k = 0; k + 1 < line.length; k++) {
      const [ax, ay, ar] = line[k], [bx, by, br] = line[k + 1], dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy, r = Math.max(ar, br) + 1;
      const angle = atan2Deg(dy, dx);
      for (let y = Math.max(0, Math.floor(Math.min(ay, by) - r) - y0); y <= Math.min(h - 1, Math.ceil(Math.max(ay, by) + r) - y0); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - r) - x0); x <= Math.min(w - 1, Math.ceil(Math.max(ax, bx) + r) - x0); x++) {
        const px = x + x0 - ax, py = y + y0 - ay, t = len ? clamp((px * dx + py * dy) / len, 0, 1) : 0, ox = px - dx * t, oy = py - dy * t, radius = ar + (br - ar) * t + 0.25;
        const off = Math.sqrt(ox * ox + oy * oy) - radius, i = y * w + x;
        if (off >= best[i]) continue;
        best[i] = off; run[i] = angle; nx[i] = ox / radius; ny[i] = oy / radius;
        // Where a limb continues another its end is no cap: the tone runs on across the joint.
        if (shape.socket && k === 0 && t === 0 && len) { const back = (nx[i] * dx + ny[i] * dy) / len; nx[i] -= back * dx; ny[i] -= back * dy; }
      }
    }
    for (let i = 0; i < best.length; i++) if (best[i] <= 0) { mask[i] = 1; area++; }
    area -= hanging(mask, w, h);
  } else {
    // Even-odd on pixel centres, and any centre within a third of a pixel of the line, so a given corner is drawn.
    const near = 0.33 * 0.33;
    for (let k = 0; k < line.length; k++) {
      const [ax, ay] = line[k], [bx, by] = line[(k + 1) % line.length], dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
      for (let y = Math.max(0, Math.ceil(Math.min(ay, by)) - y0); y < h && y + y0 < Math.max(ay, by); y++) {
        const cross = ax + (y + y0 - ay) * dx / dy;
        for (let x = Math.max(0, Math.floor(cross) - x0 + 1); x < w; x++) mask[y * w + x] ^= 1;
      }
      for (let y = Math.max(0, Math.floor(Math.min(ay, by)) - y0); y <= Math.min(h - 1, Math.ceil(Math.max(ay, by)) - y0); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx)) - x0); x <= Math.min(w - 1, Math.ceil(Math.max(ax, bx)) - x0); x++) {
        const px = x + x0 - ax, py = y + y0 - ay, t = len ? clamp((px * dx + py * dy) / len, 0, 1) : 0;
        if ((px - dx * t) ** 2 + (py - dy * t) ** 2 <= near) mask[y * w + x] |= 2;
      }
    }
    for (let i = 0; i < mask.length; i++) if (mask[i]) { mask[i] = 1; area++; }
    if (shape.holes) area -= pierce(shape.holes, x0, y0, w, h, mask, width, height);
    area -= hanging(mask, w, h);
    if (shape.form === 'round') inflate(mask, w, h, nx, ny);
  }
  // A glint or a fang smaller than a pixel may fall between the centres of all of them: it takes the pixel it is nearest.
  if (!area && !shape.holes && !(shape.kind === 'puffs' && line.every(p => !p[2]))) {
    const middle = axis => shape.kind === 'ellipse' ? line[0][axis] : line.reduce((sum, p) => sum + p[axis], 0) / line.length, x = Math.floor(middle(0) + 0.5) - x0, y = Math.floor(middle(1) + 0.5) - y0;
    if (x >= 0 && y >= 0 && x < w && y < h) { mask[y * w + x] = 1; area = 1; }
  }
  if (shape.form === 'column' || shape.form === 'roll') turned(mask, w, h, shape.form === 'column', nx, ny);
  if (shape.form === 'flat') flat(mask, w, h, shape, nx, ny);
  if (shape.form !== 'flat' && shape.bulge !== 1) for (let i = 0; i < mask.length; i++) { nx[i] *= shape.bulge; ny[i] *= shape.bulge; }
  return { x0, y0, w, h, mask, nx, ny, run, area, even };
}

// A typed mark's cells in one of its colours. It stands on whole pixels and is the same picture wherever it moves. A
// body's sway leaves it upright (within 10 degrees); further round it turns by whole pixels, 15 degrees at a time.
const pictures = new WeakMap();
// Between quarter turns, each piece of the mark (pixels that touch) up to 5 long keeps the pixels it was typed with and is
// carried round the mark's middle: an eye stays an eye and a digit legible, where turning so few pixels one by one
// scrambles them. Longer pieces turn. The result has turnRows' form: rows, and where their corner stands from the mark's.
function tilt(rows, degrees, quarter) {
  const H = rows.length, W = rows[0].length, c = cosDeg(degrees), s = sinDeg(degrees);
  const empty = (x, y) => x < 0 || y < 0 || x >= W || y >= H || rows[y][x] === '.' || rows[y][x] === ' ', seen = new Uint8Array(W * H), put = [];
  for (let i = 0; i < W * H; i++) {
    if (seen[i] || empty(i % W, Math.floor(i / W))) continue;
    const piece = [[i % W, Math.floor(i / W)]]; seen[i] = 1;
    for (const [x, y] of piece) for (let v = y - 1; v <= y + 1; v++) for (let u = x - 1; u <= x + 1; u++) if (!empty(u, v) && !seen[v * W + u]) { seen[v * W + u] = 1; piece.push([u, v]); }
    const xs = piece.map(p => p[0]), ys = piece.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 + 1, h = Math.max(...ys) - y0 + 1;
    const own = Array.from({ length: h }, () => new Array(w).fill('.'));
    for (const [x, y] of piece) own[y - y0][x - x0] = rows[y][x];
    const { rows: turned, origin } = turnRows(own.map(row => row.join('')), Math.max(w, h) <= 5 ? quarter : degrees);
    const mx = x0 + w / 2 - W / 2, my = y0 + h / 2 - H / 2, left = Math.floor(x0 + mx * c - my * s - mx + origin[0] + 0.5), top = Math.floor(y0 + mx * s + my * c - my + origin[1] + 0.5);
    turned.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] !== '.' && row[x] !== ' ') put.push([left + x, top + y, row[x]]); });
  }
  const x0 = Math.min(...put.map(p => p[0])), y0 = Math.min(...put.map(p => p[1])), out = Array.from({ length: Math.max(...put.map(p => p[1])) - y0 + 1 }, () => new Array(Math.max(...put.map(p => p[0])) - x0 + 1).fill('.'));
  for (const [x, y, key] of put) out[y - y0][x - x0] = key;
  return { rows: out.map(row => row.join('')), origin: [x0, y0] };
}
function typed({ rows, points: [[cx, cy]], turn, flip, only }) {
  const angle = ((turn % 360) + 360) % 360, quarter = Math.round(angle / 90) * 90, step = (Math.abs(angle - quarter) <= 10 ? quarter : Math.round(angle / 15) * 15) % 360, id = `${step} ${quarter} ${flip}`;
  if (!pictures.has(rows)) pictures.set(rows, new Map());
  const known = pictures.get(rows);
  if (!known.has(id)) known.set(id, (step % 90 ? tilt : turnRows)(flip ? rows.map(row => [...row].reverse().join('')) : rows, step, quarter));
  const { rows: drawn, origin } = known.get(id), place = (middle, size, off) => Math.floor(Math.floor(middle - (size - 1) / 2 + 0.5) + off + 0.5) - 1;
  const x0 = place(cx, rows[0].length, origin[0]), y0 = place(cy, rows.length, origin[1]), w = drawn[0].length + 2, h = drawn.length + 2, mask = new Uint8Array(w * h);
  let area = 0;
  drawn.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === only) { mask[(y + 1) * w + x + 1] = 1; area++; } });
  return { x0, y0, w, h, mask, nx: new Float64Array(w * h), ny: new Float64Array(w * h), run: null, area };
}

// What holes take out of a shape: the counter of a letter, a ring, a handle, a window. Returns how many cells went.
function pierce(holes, x0, y0, w, h, mask, width, height) {
  let gone = 0;
  for (const hole of holes) {
    const cut = surface(hole, width, height);
    for (let y = 0, i = 0; y < cut.h; y++) for (let x = 0; x < cut.w; x++, i++) {
      const X = x + cut.x0 - x0, Y = y + cut.y0 - y0;
      if (cut.mask[i] && X >= 0 && Y >= 0 && X < w && Y < h && mask[Y * w + X]) { mask[Y * w + X] = 0; gone++; }
    }
  }
  return gone;
}

// Smoke, dust, steam, spray and cloud: puffs that are one mass. Each cell shows the puff that stands highest there, and
// most of its light comes from where it lies across the mass about it, so a plume is lit along one side and dim along the
// other however it winds, and its lobes are folds in it. Drawn as balls of their own they were a heap of stones, and
// measured against the whole mass a long plume's still were.
const MASS = 0.65, NEAR = 2.2;
function billow(list, x0, y0, w, h, mask, nx, ny) {
  // One that has shrunk to nothing is gone, so an animation keeps its list and moves the numbers.
  const puffs = list.filter(p => p[2] > 0); let area = 0;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    let high = -1, u = 0, v = 0, cx = 0, cy = 0, broad = 0, all = 0;
    for (const [px, py, pr] of puffs) {
      const r = pr + 0.25, dx = x + x0 - px, dy = y + y0 - py, d = dx * dx + dy * dy, z = r * r - d;
      if (z >= 0 && z > high) { high = z; u = dx / r; v = dy / r; }
      // The mass about a cell: the puffs within a little more than twice their size, the near and the large most.
      const near = 1 - d / (NEAR * NEAR * r * r), weight = near > 0 ? near * near * r : 0;
      cx += px * weight; cy += py * weight; broad += r * weight; all += weight;
    }
    if (high < 0) continue;
    const reach = broad / all * 1.35;
    let a = (x + x0 - cx / all) / reach, b = (y + y0 - cy / all) / reach;
    const l = Math.sqrt(a * a + b * b);
    if (l > 0.95) { a *= 0.95 / l; b *= 0.95 / l; }
    mask[i] = 1; area++; nx[i] = u * (1 - MASS) + a * MASS; ny[i] = v * (1 - MASS) + b * MASS;
  }
  return area;
}

// The chinks left between puffs that meet round a point are filled: too small to be a gap in the cloud. A ring of smoke
// keeps its middle. Returns how many cells were added.
function mended(list, w, h, mask) {
  const puffs = list.filter(p => p[2] > 0), seen = new Uint8Array(w * h), most = puffs.reduce((sum, p) => sum + p[2] * p[2], 0) / (puffs.length || 1) * 0.4; let more = 0;
  for (let from = 0; from < mask.length; from++) {
    if (mask[from] || seen[from]) continue;
    const cells = [from]; let open = false;
    seen[from] = 1;
    for (let k = 0; k < cells.length; k++) {
      const i = cells[k], x = i % w, y = (i - x) / w;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) open = true;
      for (const [on, j] of [[x > 0, i - 1], [x < w - 1, i + 1], [y > 0, i - w], [y < h - 1, i + w]]) if (on && !mask[j] && !seen[j]) { seen[j] = 1; cells.push(j); }
    }
    if (!open && cells.length <= most) for (const i of cells) { mask[i] = 1; more++; }
  }
  return more;
}

// How a cloud takes the light, 1 lit, 0.65 plain and 0.2 in shade, before any texture: flat within, with the light as an
// edge that follows the lobes on the side it comes from and the shade as one on the other. A lobe in front of the mass
// has an edge of its own where it stands near the lit side. Lit as a ball each, or as one round body, lobes met in
// straight creases and were cut across by the light, which is a heap of stones. Measured in the lobe's own radius.
const SUN = 0.6, OWN = 0.35, AWAY = 0.85, DEEP = 2.4;
function lobed(list, x0, y0, w, h, mask, [lx, ly], bulge) {
  // The one lowest down is the nearest, and is seen whole.
  const puffs = list.filter(p => p[2] > 0).sort((p, q) => p[1] - q[1]), out = new Float64Array(w * h);
  // How clear each stands of the rest, 0 to 1: packed close they are one billow, and an edge on each would be a coil.
  const clear = puffs.map(([px, py, pr], k) => puffs.reduce((least, [qx, qy, qr], j) => j === k ? least : Math.min(least, clamp((Math.sqrt((px - qx) ** 2 + (py - qy) ** 2) / Math.max(pr, qr) - 0.6) / 0.4, 0, 1)), 1));
  const covered = (x, y) => { const i = Math.floor(x + 0.5), j = Math.floor(y + 0.5); return i >= 0 && j >= 0 && i < w && j < h && mask[j * w + i] === 1; };
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    if (!mask[i]) continue;
    let own = 0, best = Infinity;
    for (let k = 0; k < puffs.length; k++) {
      const [px, py, pr] = puffs[k], off = Math.max(0, Math.sqrt((x + x0 - px) ** 2 + (y + y0 - py) ** 2) - pr - 0.25);
      if (off <= best) { best = off; own = k; }
    }
    const [px, py, pr] = puffs[own], within = far => covered(x + lx * pr * far, y + ly * pr * far), step = pr * OWN * bulge * clear[own];
    if (!within(SUN * bulge)) out[i] = 1;
    else if (!within(-AWAY * bulge)) out[i] = 0.2;
    else out[i] = step > 0 && (x + x0 + lx * step - px) ** 2 + (y + y0 + ly * step - py) ** 2 > (pr + 0.25) ** 2 && !within(DEEP) ? 1 : 0.65;
  }
  return out;
}

// A tip that hangs on by its corner alone (the point of a sword at 45 degrees) takes an outline on all four sides and
// comes out as a little cross. It is taken off where the shape beside it is solid; a line one pixel thin keeps its end.
function hanging(mask, w, h) {
  const beside = (x, y) => (x > 0 && mask[y * w + x - 1]) + (x < w - 1 && mask[y * w + x + 1]) + (y > 0 && mask[(y - 1) * w + x]) + (y < h - 1 && mask[(y + 1) * w + x]), off = [];
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (mask[i] && !beside(x, y)) {
    let solid = 0, touching = 0;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h && mask[i + dy * w + dx]) { touching++; if (beside(x + dx, y + dy) > 1) solid++; }
    if (touching === 1 && solid === 1) off.push(i);
  }
  for (const i of off) mask[i] = 0;
  return off.length;
}

// A four pixel ellipse whose corner centres all lie just inside it would come out a square: its corners are taken off.
function rounded(mask, w, h) {
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (mask[i]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 - x0 < 3 || y1 - y0 < 3) return 0;
  let off = 0;
  for (const i of [y0 * w + x0, y0 * w + x1, y1 * w + x0, y1 * w + x1]) { off += mask[i]; mask[i] = 0; }
  return off;
}
// A limb of no width: one unbroken line a pixel wide, wherever between the pixels it runs, with no doubled corners.
function thread(line) {
  const cells = [];
  for (let k = 0; k + 1 < line.length; k++) {
    const [ax, ay] = line[k], [bx, by] = line[k + 1], steps = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 4)), angle = atan2Deg(by - ay, bx - ax);
    for (let s = 0; s <= steps; s++) {
      const x = Math.floor(ax + (bx - ax) * s / steps + 0.5), y = Math.floor(ay + (by - ay) * s / steps + 0.5), last = cells.at(-1), before = cells.at(-2);
      if (last && last[0] === x && last[1] === y) continue;
      if (before && Math.abs(before[0] - x) === 1 && Math.abs(before[1] - y) === 1) cells.pop();
      cells.push([x, y, angle]);
    }
  }
  return cells;
}

// Any outline as a smooth swelling: the height that solves a constant curvature inside it, whose square root is a
// hemisphere over a circle. It has no ridge down the middle, which a distance to the edge would leave. A shape larger
// than COARSE is solved on every k-th cell and read back smoothly, so a mountain costs what a barrel does.
const COARSE = 96;
function swell(mask, w, h) {
  const z = new Float64Array(w * h), n = Math.max(w, h), over = 2 / (1 + sinDeg(180 / Math.max(4, n))), sweeps = Math.max(24, n * 2);
  for (let k = 0; k < sweeps; k++) for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) {
    if (mask[i]) z[i] += over * ((z[i - 1] + z[i + 1] + z[i - w] + z[i + w] + 1) / 4 - z[i]);
  }
  return z;
}
function inflate(mask, w, h, nx, ny) {
  const k = Math.ceil(Math.max(w, h) / COARSE);
  let z;
  if (k === 1) z = swell(mask, w, h);
  else {
    const W = Math.ceil(w / k) + 2, H = Math.ceil(h / k) + 2, small = new Uint8Array(W * H), mid = (k - 1) / 2;
    for (let Y = 1; Y < H - 1; Y++) for (let X = 1; X < W - 1; X++) {
      const x = Math.min(w - 1, (X - 1) * k + (k >> 1)), y = Math.min(h - 1, (Y - 1) * k + (k >> 1));
      small[Y * W + X] = mask[y * w + x];
    }
    const Z = swell(small, W, H);
    z = new Float64Array(w * h);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (mask[i]) {
      const u = (x - mid) / k + 1, v = (y - mid) / k + 1, X = Math.floor(u), Y = Math.floor(v), a = u - X, b = v - Y, j = Y * W + X;
      // Never quite nothing inside, where the coarse grid missed a thin tip.
      z[i] = Math.max(0.1, k * k * ((Z[j] * (1 - a) + Z[j + 1] * a) * (1 - b) + (Z[j + W] * (1 - a) + Z[j + W + 1] * a) * b));
    }
  }
  for (let i = 0; i < z.length; i++) z[i] = 2 * Math.sqrt(Math.max(0, z[i]));
  const slope = (a, b, c, inA, inC) => inA && inC ? (a - c) / 2 : inA ? a - b : inC ? b - c : 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) if (mask[i]) {
    const gx = slope(z[i - 1], z[i], z[i + 1], mask[i - 1], mask[i + 1]), gy = slope(z[i - w], z[i], z[i + w], mask[i - w], mask[i + w]), l = Math.sqrt(gx * gx + gy * gy + 1);
    nx[i] = gx / l; ny[i] = gy / l;
  }
  soften(mask, w, h, nx, ny);
}
// One pass over neighbours of the shape, against the stair steps of its edge.
function soften(mask, w, h, nx, ny) {
  for (const field of [nx, ny]) {
    const was = field.slice();
    for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) if (mask[i]) {
      let sum = was[i] * 2, weight = 2;
      for (const j of [i - 1, i + 1, i - w, i + w]) if (mask[j]) { sum += was[j]; weight++; }
      field[i] = sum / weight;
    }
  }
}
// Turned about an axis: a bottle, a trunk and a tower (column), a hull, a log and a barrel on its side (roll).
function turned(mask, w, h, upright, nx, ny) {
  const lines = upright ? h : w, cells = upright ? w : h, at = (line, cell) => upright ? line * w + cell : cell * w + line;
  for (let line = 0; line < lines; line++) {
    let from = -1, to = -1;
    for (let cell = 0; cell < cells; cell++) if (mask[at(line, cell)]) { if (from < 0) from = cell; to = cell; }
    if (from < 0) continue;
    const mid = (from + to) / 2, half = (to - from) / 2 + 0.75;
    for (let cell = from; cell <= to; cell++) { const i = at(line, cell); if (mask[i]) { nx[i] = upright ? (cell - mid) / half : 0; ny[i] = upright ? 0 : (cell - mid) / half; } }
  }
}
function flat(mask, w, h, { facing, bevel }, nx, ny) {
  const l = Math.sqrt(facing[0] ** 2 + facing[1] ** 2 + 1.44), fx = facing[0] / l, fy = facing[1] / l, reach = Math.ceil(bevel);
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x];
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (mask[i]) {
    let ex = 0, ey = 0;
    for (let d = 1; d <= reach; d++) {
      const push = 0.8 * (1 - (d - 1) / bevel);
      if (push <= 0) break;
      if (!ex) ex = (inside(x + d, y) ? 0 : push) - (inside(x - d, y) ? 0 : push);
      if (!ey) ey = (inside(x, y + d) ? 0 : push) - (inside(x, y - d) ? 0 : push);
    }
    nx[i] = clamp(fx + ex, -0.95, 0.95); ny[i] = clamp(fy + ey, -0.95, 0.95);
  }
}

// ---- Texture ----------------------------------------------------------------------------------------------------

// A face seen at a slant (an isometric wall or roof), from the directions its courses and its upright joints run in on
// the canvas: how a pixel lies on it, along the courses and down across them, in canvas pixels measured each along its
// own direction. `joint` and `seam` are how far a step of one pixel goes there, the least that draws an unbroken line.
function plane(value, path, fail) {
  if (!Array.isArray(value) || value.length !== 2) fail(path, 'expected two directions, [[x, y], [x, y]]: the way the courses run and the way the joints between them do, [[2, 1], [0, 1]] for a wall that faces left in an isometric view');
  const [[cx, cy], [ax, ay]] = value.map((each, i) => { const [x, y] = tuple(each, `${path}[${i}]`, 2, -100, 100, fail, '[x, y], a direction'), l = Math.sqrt(x * x + y * y); return l ? [x / l, y / l] : fail(`${path}[${i}]`, 'expected a direction, not [0, 0]'); });
  const wide = cx * ay - cy * ax;
  if (Math.abs(wide) < 0.17) fail(path, 'the two directions are nearly the same, so the face is seen from its edge; turn one of them at least 10 degrees from the other');
  const u = [ay / wide, -ax / wide], v = [-cy / Math.abs(wide), cx / Math.abs(wide)], step = ([x, y]) => Math.max(Math.abs(x), Math.abs(y));
  return { at: (x, y) => [x * u[0] + y * u[1], x * v[0] + y * v[1]], joint: step(u), seam: step(v) };
}
// Smooth seeded noise, about one feature a cell.
function noise(x, y, seed) {
  const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  const top = random(seed, X, Y) * (1 - u) + random(seed, X + 1, Y) * u, low = random(seed, X, Y + 1) * (1 - u) + random(seed, X + 1, Y + 1) * u;
  return top * (1 - v) + low * v;
}
// Seams are drawn whole at full depth and break off in patches below it, which leaves the eye somewhere to rest.
const kept = (x, y, size, depth, seed) => depth >= 0.8 || noise(x / (size * 1.6), y / (size * 1.6), seed + 9) < 0.25 + depth * 0.7;
// The middle and half width of each row of a turned shape (a tower, a barrel, a cone roof), evened over the rows by it, or
// courses would jump where the edge steps.
function spans({ mask, w, h }) {
  const rows = Array.from({ length: h }, (_, y) => {
    let from = -1, to = -1;
    for (let x = 0; x < w; x++) if (mask[y * w + x]) { if (from < 0) from = x; to = x; }
    return from < 0 ? null : [(from + to) / 2, (to - from + 1) / 2];
  });
  return rows.map((row, y) => {
    if (!row) return null;
    let mid = 0, half = 0, n = 0;
    for (let k = -3; k <= 3; k++) if (rows[y + k]) { mid += rows[y + k][0]; half += rows[y + k][1]; n++; }
    return [mid / n, half / n];
  });
}
// Where across a row a cell is seen: as pixels round the front from its middle, and how far that stands toward the viewer.
const turnedBy = (x, [mid, half], broad = half) => { const s = clamp((x - mid) / half, -1, 1), c = Math.sqrt(1 - s * s); const angle = atan2Deg(Math.abs(s), c) / 180 * Math.PI; return [(s < 0 ? -angle : angle) * broad, half * c]; };
// How far a cell of a turned shape is from where its courses would be on flat paper: they narrow toward its sides, and
// seen from above by `bend` they hang lowest in the middle (negative, from below).
function around(form, { bend = 0, type }) {
  const even = spans(form), { h } = form;
  // Boards run the length of a barrel and narrow together toward its ends; bricks and tiles keep their size, and a
  // narrower row has fewer.
  const widest = even.reduce((most, row) => row && row[1] > most[1] ? row : most, [0, 0]), staves = type === 'planks';
  // A row that is suddenly narrower than the one above, or below, is the curved end of the shape and not its side.
  const wide = even.map(row => row?.[1] ?? 0);
  for (let y = 1; y < h; y++) wide[y] = Math.max(wide[y], wide[y - 1] - 0.25);
  for (let y = h - 2; y >= 0; y--) wide[y] = Math.max(wide[y], wide[y + 1] - 0.25);
  return (x, y) => {
    // The ring a cell is on lies higher on the shape than the cell, and is as wide as the shape is there: the curved foot
    // of a tower seen from above is not the tower growing narrow.
    const ring = bend ? even[clamp(Math.round(y - bend * turnedBy(x, even[y])[1]), 0, h - 1)] ?? even[y] : [even[y][0], wide[y]];
    const [round, out] = turnedBy(x, ring, staves ? widest[1] : undefined);
    return [(staves ? widest : ring)[0] + round - x, -bend * out];
  };
}
// Bricks and tiles, laid whole: each takes the light at its middle and has a tone of its own, so the edge of the shade
// steps from one to the next as it does on masonry drawn by hand and never cuts through them. Bricks lie half over the
// two below and differ a little in length. Tiles have round ends that overlap the row below, with a dark line under each
// end and up its sides. On a turned shape a row is a ring as wide as the shape is there, spaced evenly down its front:
// laid by rows of pixels, a cone's tiles were sheared into specks. `lightAt(i)` is how a cell of the form faces the light.
function laid(form, { type, size, depth, along = 0, plane, bend = 0, seed }, cellOf, turned, lightAt) {
  const { mask, w, h } = form, bricks = type === 'bricks', long = size * (bricks ? 2 : 1.2), course = new Int32Array(w * h), piece = new Int32Array(w * h).fill(-1), foot = new Uint8Array(w * h);
  // Which piece of a row, and where its lower end is there.
  const across = (round, row) => {
    const at = round / long + (row & 1) * 0.5 + (bricks ? random(seed, row, 8) * 0.24 : 0.2); let cell = Math.floor(at);
    if (bricks) { if (at - cell < 0.3 * random(seed, row, cell, 7)) cell--; return [cell, 0]; }
    const side = (at - cell) * 2 - 1;
    return [cell, 0.6 * size * Math.sqrt(1 - side * side)];
  };
  const c = cosDeg(along), s = sinDeg(along);
  let find;
  if (turned) {
    const even = spans(form), last = even.findLastIndex(Boolean), first = even.findIndex(Boolean), ring = y => even[clamp(Math.round(y), first, last)] ?? even[last];
    // How far down its front each ring hangs; one that would lie above the ring before is no lower than it. The curved
    // foot of a tower seen from above is not the tower growing narrow, so the last rings are as wide as the one above.
    const front = [], wide = [];
    for (let y = first; y <= last; y++) { wide[y] = bend > 0 && y > first ? Math.max(ring(y)[1], wide[y - 1] - 0.6) : ring(y)[1]; front[y] = Math.max(y + Math.max(0, bend) * wide[y], front[y - 1] ?? -Infinity); }
    let low = last; while (low > first && front[low] > last + 1) low--;
    // The rows from the lowest up, each `size` above the next where it hangs lowest.
    const rows = [], end = bricks ? 0 : 0.6 * size;
    for (let want = last + 1 - end, y = low; want > first - size; want -= size) { while (y > first && front[y] > want) y--; rows.unshift(want - front[y] + y); }
    const hold = rows.map(y => [ring(y)[0], wide[clamp(Math.round(y), first, last)]]);
    find = (x, y) => {
      // From the first row that can reach down to this cell.
      for (let row = clamp(Math.floor((y - first) / size) - Math.ceil(end / size) - 1, 0, rows.length - 1); ; row++) {
        const [round, out] = turnedBy(x, hold[row]), [cell, more] = across(round, row), left = rows[row] + bend * out + more - y;
        if (left > 0 || row === rows.length - 1) return [row, cell, left];
      }
    };
  } else {
    find = (x, y) => {
      const [px, py] = cellOf(x, y), [round, v] = plane ? plane.at(px, py) : [px * c + py * s, py * c - px * s];
      for (let row = Math.floor(v / size) - (bricks ? 0 : 1); ; row++) { const [cell, more] = across(round, row), left = (row + 1) * size + more - v; if (left > 0) return [row, cell, left]; }
    };
  }
  // A slanting face takes one light all over, which is as likely as not to lie at the edge between two tones, where the
  // least difference turned whole patches of a roof. So there a few pieces are a step lighter; a
  // darker one runs into the dark lines round it and is a blot, so only a fully lit face, which has no lighter, has those.
  const odd = (row, cell) => random(seed, row, cell) < 0.28 * depth ? 1 : 0;
  const pieces = new Map(), light = [], cells = [], own = [];
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (mask[i]) {
    const [row, cell, left] = find(x, y), key = `${row} ${cell}`;
    let n = pieces.get(key);
    if (n === undefined) { pieces.set(key, n = light.length); light.push(0); cells.push(0); own.push(plane ? odd(row, cell) : (random(seed, row, cell) - 0.5) * 0.9 * depth); }
    course[i] = row; piece[i] = n; foot[i] = left <= 1.5 ? 1 : 0; light[n] += lightAt(i); cells[n]++;
  }
  const steep = Math.abs(s) > 0.7072, row = (i, j) => mask[j] && course[j] !== course[i], over = (i, j) => mask[j] && course[j] < course[i];
  const edge = (x, y) => {
    const i = y * w + x, up = y ? i - w : -1, back = x ? i - 1 : -1;
    if (!bricks) return up >= 0 && over(i, up) || y < h - 1 && over(i, i + w) || back >= 0 && over(i, back) || x < w - 1 && over(i, i + 1);
    const [above, beside] = steep ? [back, up] : [up, back];
    return above >= 0 && row(i, above) || beside >= 0 && mask[beside] && course[beside] === course[i] && piece[beside] !== piece[i];
  };
  return (x, y) => {
    const i = y * w + x, n = piece[i];
    if (plane) return depth && edge(x, y) ? { cut: true } : { step: own[n] };
    return depth && edge(x, y) ? { cut: true, light: light[n] / cells[n] } : { tip: own[n] + (foot[i] ? 0.3 * depth : 0), light: light[n] / cells[n] };
  };
}
// How a texture tips a surface at one cell: a change to how squarely it faces the light, or a seam (`cut`).
function textured({ type, size, depth, along, plane, seed }, x, y, run) {
  const angle = along ?? run ?? (type === 'grain' ? 0 : 90), c = cosDeg(angle), s = sinDeg(angle);
  if (type === 'grain' || type === 'hair') {
    const u = x * c + y * s, v = y * c - x * s, long = type === 'hair' ? 7 : 5;
    // Strands: a fine row to row change carried a long way, over a broad one that gathers them into locks.
    const fine = noise(u / (size * long), v / size, seed) - 0.5, broad = noise(u / (size * long * 1.5), v / (size * 3), seed + 1) - 0.5;
    return { tip: (fine * 1.3 + broad * (type === 'hair' ? 0.8 : 0.3)) * depth };
  }
  if (type === 'planks') {
    const turn = along ?? 0, tc = cosDeg(turn), ts = sinDeg(turn), [u, v] = plane ? plane.at(x, y) : [x * tc + y * ts, y * tc - x * ts], { joint, seam: thin } = plane ?? { joint: 1, seam: 1 };
    const row = Math.floor(v / size), long = size * 14, shift = random(seed, row, 5) * long, cell = Math.floor((u + shift) / long);
    const inRow = v - row * size, seam = inRow < thin || u + shift - cell * long < joint;
    // Boards: seams that run long before they stop (short dashes read as bricks), a tone for each board that differs
    // from its neighbours' (the golden ratio's steps), and grain that stays within its board.
    if (seam && (depth >= 0.6 || noise(u / (size * 5), row * 7.3, seed + 9) < 0.35 + depth * 0.7)) return { cut: true };
    const step = row * 0.618 + random(seed, cell, 11) * 0.35, tone = step - Math.floor(step) - 0.5, grain = noise(u / (size * 3), inRow / 1.1 + row * 17 + cell * 9, seed + 1);
    // On a slanting face whole boards are a step off, as whole bricks are (laid).
    if (plane) return { step: tone > 0.5 - 0.6 * depth ? 1 : 0 };
    return { tip: (tone * 1.1 + (inRow < 2 * thin ? 0.4 : 0.12) - (grain > 0.68 ? 0.55 : 0)) * depth };
  }
  // Leaves and stones: each cell the nearest of points scattered one to a square, domed toward the viewer.
  if (plane) [x, y] = plane.at(x, y);
  let best = Infinity, next = Infinity, dx = 0, dy = 0, id = 0;
  const X = Math.floor(x / size), Y = Math.floor(y / size);
  for (let j = Y - 1; j <= Y + 1; j++) for (let i = X - 1; i <= X + 1; i++) {
    const px = (i + 0.15 + 0.7 * random(seed, i, j, 1)) * size - x, py = (j + 0.15 + 0.7 * random(seed, i, j, 2)) * size - y, d = px * px + py * py;
    if (d < best) { next = best; best = d; dx = -px; dy = -py; id = random(seed, i, j, 3); } else if (d < next) next = d;
  }
  if (type === 'stone' && !plane && Math.sqrt(next) - Math.sqrt(best) < 1 && kept(x, y, size, depth, seed)) return { cut: true };
  if (plane) return Math.sqrt(next) - Math.sqrt(best) < Math.max(plane.joint, plane.seam) ? { cut: true } : { step: id < 0.35 * depth ? 1 : 0 };
  const k = (type === 'leaves' ? 1.5 : 0.8) * depth / size;
  return { nx: dx * k, ny: dy * k, tip: (id - 0.5) * 0.3 * depth };
}

// ---- Painting ---------------------------------------------------------------------------------------------------

// Paints `op` on a width x height canvas. Returns the palette key of each cell it covers (null elsewhere), and the
// shapes that left no cell; `from(cell)` is which of op.shapes a cell shows (-1 for the outline and where nothing is).
// `brightness(key)` is a colour's lightness from 0 to 1.
// `placed` (a compiler's own) sets each shape on the canvas from the frame of the part it belongs to. `settled` is kept
// by the caller from one frame of an animation to the next: what contact() decided for a pair of shapes stays decided.
export function paintForms(op, { path, width, height, ramps, brightness, fail, object, spend = () => {}, placed, settled = new Map() }) {
  if (!Array.isArray(op.shapes) || !op.shapes.length || op.shapes.length > FORM_LIMIT) fail(`${path}.shapes`, `expected 1 to ${FORM_LIMIT} shapes, back to front`);
  const names = new Map(), read = [];
  // Whether the shape seen at a pixel is one of `on`, or a mark lying on one: a pupil goes over the iris on its eye.
  const lies = (index, on) => index >= 0 && (on.has(index) || [...read[index].on ?? []].some(under => under < index && lies(under, on)));
  const ox = op.x ?? 0, oy = op.y ?? 0;
  op.shapes.forEach((source, i) => {
    const frame = placed?.[i], at = frame?.path ?? `${path}.shapes[${i}]`, scope = frame?.scope ?? '';
    if (!names.has(scope)) names.set(scope, new Map());
    const known = names.get(scope), shape = readShape(source, at, known, { fail, object, ramps });
    // What a warning calls it: counting to shapes[22] in a list of forty is slow.
    shape.says = `${at} (${source.name ? `"${source.name}", ` : ''}${shape.kind} at ${shape.points[0].slice(0, 2).join(', ')} ${source.rows ? '' : `in ${JSON.stringify(source.color)}`}${source.on ? `, on "${source.on}"` : ''})`;
    // A part's own `tone` (a far limb's) moves its shapes from the colours they were given (`own`, `sunk` below).
    if (frame?.tone) { shape.own = shape.base + shape.tone; shape.tone += frame.tone; }
    for (const each of [shape, ...shape.holes ?? []]) each.points = each.points.map(([x, y, ...rest]) => [x + ox, y + oy, ...rest]);
    if (shape.mirror !== undefined) shape.mirror += ox;
    const index = read.length, both = shape.mirror === undefined ? [shape] : [shape, reflect(shape, shape.mirror)];
    // The name a shape keeps from frame to frame: which part it is of and which shape of that part.
    both.forEach((one, k) => { const set = frame ? settle(one, frame) : one; for (const ink of one.inks ?? [{}]) read.push({ ...set, ...ink, ...(one.inks && frame?.tone && { own: ink.base + set.tone - frame.tone }), index: read.length, from: i, scope, key: `${scope || i}${frame ? `:${at}` : ''}${k ? ':mirror' : ''}${ink.only ?? ''}` }); });
    if (source.name !== undefined) {
      if (typeof source.name !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(source.name)) fail(`${at}.name`, 'use 1-64 letters, digits, underscores or hyphens, starting with a letter');
      if (known.has(source.name)) fail(`${at}.name`, `"${source.name}" is taken; name each shape once`);
      known.set(source.name, new Set(Array.from({ length: read.length - index }, (_, k) => index + k)));
    }
  });
  const light = op.light === undefined ? LIGHT : tuple(op.light, `${path}.light`, 3, -100, 100, fail, '[x, y, z]: x right, y down, z toward the viewer');
  const long = Math.sqrt(light[0] ** 2 + light[1] ** 2 + light[2] ** 2);
  if (!long) fail(`${path}.light`, 'expected a direction, not [0, 0, 0]');
  const [lx, ly, lz] = light.map(n => n / long), across = Math.sqrt(lx * lx + ly * ly);
  const lamps = readLamps(op.lamps, `${path}.lamps`, { fail, object }).map(lamp => ({ ...lamp, x: lamp.x + ox, y: lamp.y + oy }));

  // What is seen of the shapes in the end. A typed mark is seen when any of its colours is.
  const seen = new Set();
  const lost = new Map();
  const size = width * height, owner = new Int32Array(size).fill(-1), body = new Int32Array(size).fill(-1), tone = new Int8Array(size), facing = new Float64Array(size), leanX = new Float64Array(lamps.length ? size : 0), leanY = new Float64Array(leanX.length), hot = new Uint8Array(size), cut = new Uint8Array(size), empty = [];
  // Tones relative to a shape's own colour: 1 lit, 0 plain, -1 half shade, -2 dark. `body` is the shape whose surface a
  // cell shows, which a mark laid on it does not change.
  for (const shape of read) {
    const form = surface(shape, width, height, across ? [lx / across, ly / across] : [0, 0]);
    spend(form.w * form.h * (shape.kind === 'points' && shape.form === 'round' ? 8 : 1));
    // Along its axis a turned form cannot face the light, so only the rest of the light is weighed.
    const part = shape.form === 'column' ? Math.sqrt(lx * lx + lz * lz) : shape.form === 'roll' ? Math.sqrt(ly * ly + lz * lz) : 1, full = part || 1;
    let drawn = 0;
    shape.thick = thickness(form); shape.area = form.area;
    // Counted from the shape's own corner, so a texture travels with a shape that moves.
    const flip = shape.axis === undefined ? 1 : -1, cellOf = (x, y) => {
      const [u, v] = shape.local ? shape.local.cell(x + form.x0, y + form.y0) : [x + (flip < 0 ? form.x0 : 0), y];
      return [flip < 0 ? 2 * shape.axis - u : u, v];
    };
    const { texture } = shape, turned = !shape.on && texture && (texture.bend !== undefined || shape.form === 'column' && COURSES.includes(texture.type));
    const lightAt = i => { const a = form.nx[i], b = form.ny[i]; return (a * lx + b * ly + Math.sqrt(Math.max(0.01, 1 - a * a - b * b)) * lz) / full; };
    const whole = !shape.on && form.area && ['bricks', 'tiles'].includes(texture?.type) ? laid(form, texture, cellOf, turned, lightAt) : undefined, round = turned && !whole ? around(form, texture) : undefined;
    shape.lift ??= shape.on ? 0 : clamp(Math.round(Math.sqrt(form.area) / 12), 1, 3);
    for (let y = 0, i = 0; y < form.h; y++) for (let x = 0; x < form.w; x++, i++) {
      if (!form.mask[i]) continue;
      const cx = x + form.x0, cy = y + form.y0;
      if (cx < 0 || cy < 0 || cx >= width || cy >= height) { if (!shape.on) lost.set(shape.says, (lost.get(shape.says) ?? 0) + 1); continue; }
      const at = cy * width + cx;
      if (shape.on) { if (!shape.on.has(body[at]) && !lies(owner[at], shape.on)) continue; owner[at] = shape.index; drawn++; continue; }
      let a = form.nx[i], b = form.ny[i], tip = 0, even, bump;
      if (shape.texture) {
        const [du, dv] = round ? round(x, y) : [0, 0], [u, v] = cellOf(x + du, y + dv);
        let run = form.run?.[i];
        if (run !== undefined && shape.local) run = shape.local.run(run);
        bump = whole ? whole(x, y) : textured(texture, u, v, run);
        const [bx, by] = shape.local ? shape.local.out([(bump.nx ?? 0) * flip, bump.ny ?? 0]) : [(bump.nx ?? 0) * flip, bump.ny ?? 0];
        a += bx; b += by; tip = bump.tip ?? 0; even = bump.light; cut[at] = bump.cut ? 1 : 0;
      } else cut[at] = 0;
      const l = Math.sqrt(a * a + b * b);
      if (l > 0.995) { a *= 0.995 / l; b *= 0.995 / l; }
      const n = Math.sqrt(1 - a * a - b * b), squarely = (a * lx + b * ly + n * lz) / full, d = form.even ? form.even[i] : squarely;
      owner[at] = body[at] = shape.index; facing[at] = d; if (lamps.length) { leanX[at] = form.nx[i]; leanY[at] = form.ny[i]; } drawn++;
      const lit = (even ?? d) + tip;
      tone[at] = lit > LIT ? 1 : lit > HALF ? 0 : lit > DARK ? -1 : -2;
      // Light thrown back from below lifts the last of the shaded edge out of the darkest tone.
      if (tone[at] === -2 && l > 0.86 && -(a * lx + b * ly) > 0.8 * across) tone[at] = -1;
      if (bump?.step) tone[at] += tone[at] > 0 ? -1 : 1;
      hot[at] = shape.shine && 2 * squarely * n - lz > 1 - 0.16 * shape.shine ? 1 : 0;
    }
    shape.drawn = drawn;
    if (!drawn && !empty.includes(shape.says)) empty.push(shape.says);
  }
  // A mark that a later shape covers whole is as lost as one that missed its shape: a nose under the muzzle. Told
  // by its colour, which nothing in sight has: feathers, scales and the stripes of a lance are laid over each other too.
  for (const i of new Set(owner)) if (i >= 0) seen.add(read[i].says);
  const inks = new Set(read.filter(shape => seen.has(shape.says)).map(shape => shape.color));
  for (const shape of read) if (shape.on && shape.drawn && shape.drawn <= 40 && !seen.has(shape.says) && !empty.includes(shape.says) && !inks.has(shape.color)) empty.push(shape.says);
  tidy(tone, body, width, height);
  // A small form goes one step dark and no further, or its shade is a black speck; it keeps its lights, which are what
  // make a buckle gold and a boot round at its own size.
  for (let i = 0; i < size; i++) if (body[i] >= 0 && read[body[i]].thick <= 6) tone[i] = Math.max(tone[i], -1);

  // Parts of one limb neither shade nor outline each other.
  const same = (a, b) => read[a].group !== undefined && read[a].group === read[b].group;
  // What lies over a cell on the side the light comes from throws a shadow on it as long as it stands proud.
  const shaded = new Uint8Array(size), ux = across ? lx / across : 0, uy = across ? ly / across : 0;
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i++) {
    if (body[i] < 0) continue;
    for (let d = 1; d <= 32; d++) {
      const px = Math.round(x + ux * d), py = Math.round(y + uy * d);
      if (px < 0 || py < 0 || px >= width || py >= height) break;
      const over = body[py * width + px];
      if (over > body[i] && read[over].lift >= d && !same(over, body[i])) { shaded[i] = 1; break; }
    }
  }
  evenShadow({ shaded, body, read, same, width, height, ux, uy });
  // The first key of a ramp of four or more that begins in the dark is kept for lines and cuts: shade that reached it ran
  // into the outline, and limbs, undersides and overlaps sank into one black mass. A colour chosen that dark stays so.
  // A part whose largest shape a `tone` takes down to that first key would be one flat black patch, as far boots and
  // trousers of a dark material were: it keeps two keys, the second for its lit and plain faces and the first for its
  // shade. Judged blind on four figures this won 12 votes of 12. Where only a detail goes that far, the sole of a boot,
  // it stays dark.
  const inked = shape => shape.ramp.length > 3 && brightness(shape.ramp[0]) <= INK;
  const largest = new Map(), black = shape => inked(shape) && shape.own > 0 && shape.base + shape.tone < 1;
  for (const shape of read) if (shape.own !== undefined && !shape.on && !(shape.area <= largest.get(shape.scope)?.area)) largest.set(shape.scope, shape);
  const sunk = shape => black(shape) && black(largest.get(shape.scope) ?? shape);
  const at = (shape, n) => sunk(shape) ? n < 0 ? 0 : 1 : clamp(shape.base + shape.tone + n, 0, shape.ramp.length - 1), keyAt = (shape, n) => shape.ramp[at(shape, n)];
  const kept = shape => sunk(shape) ? 0 : inked(shape) ? Math.min(1, at(shape, 0)) : 0;
  const step = new Int8Array(size), cellAt = i => { const shape = read[owner[i]]; return shape.glow ? at(shape, 0) : Math.max(at(shape, step[i]), cut[i] ? 0 : kept(shape)); };
  const glow = lamplight({ lamps, body, leanX, leanY, width, height });
  for (let i = 0; i < size; i++) if (body[i] >= 0) {
    let n = tone[i];
    if (shaded[i]) n = n > -1 ? -1 : -2;
    else if (hot[i]) n = 2;
    if (cut[i]) n = Math.min(n, 0) - 1;
    n += glow[i];
    // An eye, a nose or a mouth is already the colour it should be: in shade it goes one step down, not to a black blot.
    if (read[owner[i]].on && read[owner[i]].thick <= 3) n = Math.max(n, -1);
    step[i] = clamp(n, -3, 3);
  }
  contact({ body, owner, read, step, width, height, brightness, same, cellAt, ux, uy, settled });
  const typedSeen = new Set(read.filter(shape => shape.only && seen.has(shape.says)).map(shape => shape.says));
  const cells = new Array(size).fill(null);
  for (let i = 0; i < size; i++) if (owner[i] >= 0) cells[i] = read[owner[i]].ramp[cellAt(i)];

  const joined = seams({ cells, body, read, owner, width, height, brightness, same, cellAt, at });
  outline(op.outline ?? 'self', { cells: joined, body, read, width, height, ux, uy, brightness });
  return { cells: joined, empty: empty.filter(says => !typedSeen.has(says)), lost, from: i => body[i] < 0 ? -1 : read[body[i]].from };
}

// Light that falls at a slant passes some cells under a stepped edge and strikes the next, so a thin shadow there came out
// dotted: the cuff of a boot turned by 15 to 30 degrees left dark specks on it. A cell just under the edge between two
// that are in shadow is in it as well, and one in shadow all alone is not.
function evenShadow({ shaded, body, read, same, width, height, ux, uy }) {
  const beside = i => {
    const x = i % width, y = (i - x) / width; let count = 0;
    for (let py = Math.max(0, y - 1); py <= Math.min(height - 1, y + 1); py++) for (let px = Math.max(0, x - 1); px <= Math.min(width - 1, x + 1); px++) {
      const j = py * width + px;
      if (j !== i && shaded[j] && body[j] === body[i]) count++;
    }
    return count;
  };
  const under = (i, j) => body[j] > body[i] && read[body[j]].lift > 0 && !same(body[j], body[i]), sx = Math.sign(ux), sy = Math.sign(uy), fill = [], clear = [];
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i++) {
    if (body[i] < 0) continue;
    if (shaded[i]) { if (!beside(i)) clear.push(i); continue; }
    const px = x + sx, py = y + sy;
    if ((sx && px >= 0 && px < width && under(i, i + sx) || sy && py >= 0 && py < height && under(i, i + sy * width)) && beside(i) > 1) fill.push(i);
  }
  for (const i of fill) shaded[i] = 1;
  for (const i of clear) shaded[i] = 0;
}

// Where a form lies over one of much the same lightness, the one behind goes a step darker for a pixel or two beside the
// join and the front one's edge toward the light goes a step lighter: depth between the two, with the middle of each
// left alone. Judged blind on 35 finished drawings against no such shading, it won 57 votes to 38; lightening the whole
// of a dark part lost, and so did a lit edge on thick parts alone. A flat face has no round edge to catch light, and a
// small feature on a surface of its own ramp (a nose, a wart) belongs to that surface. A form behind is never shaded
// over more than about a third of what shows of it: a white helmet round a visor turned grey.
const ALIKE = 0.13, SHADE = 0.35;
function contact({ body, owner, read, step, width, height, brightness, same, cellAt, ux, uy, settled }) {
  const size = body.length, seen = new Uint32Array(read.length), sum = new Float64Array(read.length), joins = new Map();
  const four = i => { const x = i % width; return [x ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i >= width ? i - width : -1, i < size - width ? i + width : -1]; };
  for (let i = 0; i < size; i++) if (body[i] >= 0) {
    const k = body[i];
    if (owner[i] === k) { seen[k]++; sum[k] += brightness(read[k].ramp[cellAt(i)]); }
    for (const j of four(i)) if (j >= 0 && body[j] > k && read[body[j]].lift && !same(k, body[j])) joins.set(k * read.length + body[j], (joins.get(k * read.length + body[j]) ?? 0) + 1);
  }
  const meets = new Set();
  for (const [key, long] of joins) {
    const front = key % read.length, back = (key - front) / read.length, a = read[back], b = read[front], name = `${a.key} ${b.key}`;
    if (!settled.has(name)) {
      if (long < 5 || !seen[back] || !seen[front]) continue;
      const feature = a.ramp === b.ramp && seen[front] * 5 < seen[back];
      settled.set(name, Math.min(a.thick, b.thick) >= 4 && !feature && Math.abs(sum[back] / seen[back] - sum[front] / seen[front]) < ALIKE);
    }
    if (settled.get(name)) meets.add(key);
  }
  if (!meets.size) return;
  // How far from the join each cell behind lies, as far as the shade may reach.
  const was = step.slice(), depth = new Uint8Array(size), counts = new Map();
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i++) {
    const k = body[i];
    if (k < 0 || owner[i] !== k) continue;
    const far = 2 + Math.min(2, Math.floor(read[k].thick / 12));
    let near = far + 1;
    for (let dy = -far; dy <= far; dy++) for (let dx = -far; dx <= far; dx++) {
      const d = Math.abs(dx) + Math.abs(dy), px = x + dx, py = y + dy;
      if (d >= near || px < 0 || py < 0 || px >= width || py >= height) continue;
      const over = body[py * width + px];
      if (over > k && meets.has(k * read.length + over)) near = d;
    }
    if (near > far) continue;
    depth[i] = near;
    if (!counts.has(k)) counts.set(k, [0, 0, 0, 0, 0]);
    counts.get(k)[near]++;
  }
  const reach = new Map();
  for (const [k, count] of counts) {
    const name = `${read[k].key} reach`;
    if (!settled.has(name)) { let far = 0, all = 0; while (far < 4 && all + count[far + 1] <= seen[k] * SHADE) all += count[++far]; settled.set(name, far); }
    reach.set(k, settled.get(name));
  }
  for (let i = 0; i < size; i++) {
    const k = body[i];
    if (k < 0 || owner[i] !== k || read[k].glow) continue;
    if (depth[i] && depth[i] <= reach.get(k)) step[i] = Math.min(was[i], Math.max(-2, was[i] - 1));
    if (read[k].form === 'flat') continue;
    for (const j of four(i)) if (j >= 0 && body[j] >= 0 && body[j] < k && meets.has(body[j] * read.length + k) && (j % width - i % width) * ux + (Math.floor(j / width) - Math.floor(i / width)) * uy > 0.3) step[i] = Math.max(step[i], Math.min(1, was[i] + 1));
  }
}

// How many cells across a form is at its thickest.
function thickness({ mask, w, h }) {
  const across = new Uint16Array(w * h);
  let most = 0;
  for (let y = 0; y < h; y++) for (let x = 0, from = 0; x <= w; x++) if (x === w || !mask[y * w + x]) { for (let k = from; k < x; k++) across[y * w + k] = x - from; from = x + 1; }
  for (let x = 0; x < w; x++) for (let y = 0, from = 0; y <= h; y++) if (y === h || !mask[y * w + x]) { for (let k = from; k < y; k++) most = Math.max(most, Math.min(across[k * w + x], y - from)); from = y + 1; }
  return most;
}

// Where a form meets one behind it in the same tone both would read as one, so the one behind goes dark along the join.
// A join is judged by the stretch, not the cell, or it breaks wherever the shade changes: a line that comes and goes is
// noise. Where what lies behind is as dark as it gets, the form in front is lit along the join instead.
const MERGE = 0.14;
function seams({ cells, body, read, owner, width, height, brightness, same, cellAt, at }) {
  const out = cells.slice(), light = cells.map(key => key === null ? 0 : brightness(key)), front = new Int32Array(body.length).fill(-1), low = new Uint8Array(body.length), line = new Uint8Array(body.length);
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i++) {
    if (body[i] < 0 || read[owner[i]].glow) continue;
    for (const j of [x ? i - 1 : -1, x < width - 1 ? i + 1 : -1, y ? i - width : -1, y < height - 1 ? i + width : -1]) {
      if (j < 0 || body[j] <= body[i] || !read[body[j]].lift || same(body[j], body[i])) continue;
      if (front[i] < 0 || body[j] > body[front[i]]) front[i] = j;
      if (Math.abs(light[i] - light[j]) < MERGE) low[i] = 1;
    }
  }
  const near = (i, reach, test) => {
    const x = i % width, y = (i - x) / width;
    for (let py = Math.max(0, y - reach); py <= Math.min(height - 1, y + reach); py++) for (let px = Math.max(0, x - reach); px <= Math.min(width - 1, x + reach); px++) {
      const j = py * width + px;
      if (front[j] >= 0 && body[j] === body[i] && body[front[j]] === body[front[i]]) test(j);
    }
  };
  for (let i = 0; i < body.length; i++) if (front[i] >= 0) {
    let all = 0, merged = 0;
    near(i, 3, j => { all++; merged += low[j]; });
    line[i] = merged * 2 >= all ? 1 : 0;
  }
  for (let i = 0; i < body.length; i++) if (line[i]) {
    // A join one cell long is a speck, not a line.
    let linked = false;
    near(i, 1, j => { if (j !== i && line[j]) linked = true; });
    if (!linked) continue;
    const shape = read[owner[i]], j = front[i], over = read[owner[j]];
    let n = Math.max(0, Math.min(cellAt(i), at(shape, -2)));
    while (n > 0 && brightness(shape.ramp[n]) > light[j] - 0.1) n--;
    out[i] = shape.ramp[n];
    if (brightness(out[i]) > light[j] - 0.06 && !over.glow) out[j] = over.ramp[Math.min(over.ramp.length - 1, cellAt(j) + 1)];
  }
  return out;
}

// What the lamps lift each cell by, in steps along its own ramp. Within its radius a lamp lifts everything a little; a
// surface turned toward it takes more, and as far as half the radius beyond. Before, light fell on a face turned away as
// on one turned toward it and hardly showed. An edge drawn in the lamp's own colour looked brilliant on one face and
// like gold piping on every belt and boot: judged blind on 13 pictures it lost 31 votes to 8, and this won 33 to 6.
const LAMP_FRONT = 5, LAMP_REACH = 1.5;
function lamplight({ lamps, body, leanX, leanY, width, height }) {
  const glow = new Int8Array(width * height);
  for (const { x, y, radius, steps } of lamps) {
    const reach = radius * LAMP_REACH;
    for (let i = 0; i < glow.length; i++) if (body[i] >= 0) {
      const dx = x - i % width, dy = y - Math.floor(i / width), d = Math.sqrt(dx * dx + dy * dy);
      if (d >= reach) continue;
      // The lamp hangs a little in front of the picture, so a surface that faces the viewer beside it is lit as well.
      const a = leanX[i], b = leanY[i], face = (a * dx + b * dy + Math.sqrt(Math.max(0, 1 - a * a - b * b)) * LAMP_FRONT) / Math.sqrt(d * d + LAMP_FRONT * LAMP_FRONT);
      const turned = (steps && steps + 0.6) * Math.min(1, (1 - d / reach) * 1.8) * Math.max(0, face * 1.25 - 0.25);
      glow[i] = Math.min(8, glow[i] + Math.max(Math.round(turned), Math.round(steps * Math.max(0, 1 - d / radius))));
    }
  }
  if (lamps.length) tidy(glow, body, width, height);
  return glow;
}

// Lone cells of a tone take the tone round them, twice, so shade falls in clean clusters.
function tidy(tone, body, width, height) {
  for (let pass = 0; pass < 2; pass++) {
    const was = tone.slice();
    for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i++) {
      if (body[i] < 0) continue;
      let same = 0, all = 0, sum = 0;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const px = x + dx, py = y + dy, j = py * width + px;
        if (px < 0 || py < 0 || px >= width || py >= height || body[j] !== body[i]) continue;
        all++; sum += was[j]; if (was[j] === was[i]) same++;
      }
      if (all > 1 && !same) tone[i] = Math.round(sum / all);
    }
  }
}

// A line round the whole drawing in each material's own dark, a step lighter where it faces the light and that is still
// dark. A ramp that starts light (glass, steel, cloud) borrows the darkest first key of the drawing, or its edge would
// melt into what is behind it. A given colour is kept for the side away from the light. A shape may go without (`bare`): a
// bowstring is one pixel wide, and lined on both sides it would be a dark bar.
const INK = 0.2;
function outline(setting, { cells, body, read, width, height, ux, uy, brightness }) {
  if (setting === false) return;
  const line = [], firsts = read.map(shape => shape.ramp).filter(ramp => ramp.length > 1).map(ramp => ramp[0]);
  const darkest = firsts.reduce((a, b) => a === undefined || brightness(b) < brightness(a) ? b : a, undefined);
  const dark = ramp => brightness(ramp[0]) > INK && darkest !== undefined && brightness(darkest) < brightness(ramp[0]) ? darkest : ramp[0];
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i++) {
    if (body[i] >= 0) continue;
    let from = -1, side = 0, by = i;
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const px = x + dx, py = y + dy;
      if (px < 0 || py < 0 || px >= width || py >= height || body[py * width + px] < 0 || read[body[py * width + px]].bare) continue;
      if (body[py * width + px] > from) { by = py * width + px; from = body[by]; }
      side -= dx * ux + dy * uy;
    }
    if (from < 0) continue;
    const { ramp } = read[from], lit = side > 0.3;
    // Never lighter than what it outlines.
    const soft = lit && ramp.length > 3 && brightness(ramp[1]) < Math.min(INK, brightness(cells[by]));
    line.push([i, setting === 'self' ? (soft ? ramp[1] : dark(ramp)) : lit && ramp.length > 2 ? ramp[0] : setting]);
  }
  for (const [i, key] of line) cells[i] = key;
}
