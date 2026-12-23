// Figures built from posed masses (pixelforge-sculpt). Limbs, balls and boxes given in three dimensions blend into one
// body where they share a group and stay apart where they do not; sheets of skin hang between ribs. Every pixel traces
// one ray to the nearest surface, and one light, its shadows and the shade where masses meet choose a colour from that
// surface's material, always one of the palette's. Lamps near the figure (its own fire, a lantern) add to that light.
// Marks (an eye, teeth, a seam) are drawn on last, in pixels, held to a point of the model. A pose turns joints and bends limbs, so one figure gives every heading and every frame.
// The axes, headings, directions and animation names are the sprite stack's (stack.js): x to the right, y to the front,
// z up, heading 0 shows the front. What must stay true: the output is a palette grid a frame, the same on every engine
// (craft.js trigonometry, + − × ÷ and sqrt), the canvas and the ground point stay still through every frame, and the
// shading's distances grow with the figure, so a figure drawn at another scale is lit the same way.
import { fail, frameAreaProblem, frameTotalProblem, isObject, parseColor, portableName, readRows, renderProject, sourceVersion, CANVAS_SIDE } from './core.js';
import { own, polygonSpans } from './recipe.js';
import { boolean, fields, integer, number, pair } from './authoring.js';
import { sinDeg, cosDeg, atan2Deg, ease, EASINGS, hash, random, traceLine } from './craft.js';
import { readHeadingList, readDirections, readClip, clipVariants, facingOnScreen } from './headings.js';

export const SCULPT_PATTERNS = ['scales', 'plates', 'cells', 'fur', 'veins'];
const SOURCE = ['format', 'version', 'name', 'width', 'height', 'palette', 'scale', 'origin', 'pitch', 'light', 'shadows', 'lamps', 'headings', 'directions', 'duration', 'outline', 'materials', 'joints', 'masses', 'sheets', 'marks', 'animations'];
const SHAPES = ['points', 'ball', 'box'];
const LIMITS = { masses: 128, joints: 64, sheets: 32, marks: 256, materials: 32, lamps: 16, points: 32, pieces: 1024, triangles: 40000 };
// The most distance measurements a source may take, over all of its frames.
export const SCULPT_WORK = 1_000_000_000;
const FAR = 1e9, TILE = 8;

const triple = (value, path, bound = 2048) => {
  if (!Array.isArray(value) || value.length !== 3) fail(path, 'expected [x, y, z]');
  return value.map((n, i) => number(n, `${path}[${i}]`, -bound, bound));
};
const named = (value, path, most, what) => {
  if (value === undefined) return [];
  if (!isObject(value) || Object.keys(value).length > most) fail(path, `expected at most ${most} named ${what}`);
  return Object.entries(value).map(([name, entry]) => {
    portableName(name, `${path}.${name}`);
    if (/^[0-9]+$/.test(name)) fail(`${path}.${name}`, 'use a name with a letter in it; names that are numbers do not keep their order');
    return [name, entry, `${path}.${name}`];
  });
};
const length3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// ---- rigid motion: twelve numbers, a 3×3 turn by rows and then where the origin goes
const STILL = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
const move = (m, [x, y, z]) => [m[0] * x + m[1] * y + m[2] * z + m[9], m[3] * x + m[4] * y + m[5] * z + m[10], m[6] * x + m[7] * y + m[8] * z + m[11]];
const steer = (m, [x, y, z]) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
const chain = (a, b) => {
  const out = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out.push(a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]);
  return [...out, ...move(a, [b[9], b[10], b[11]])];
};
// A turn about x, then y, then z, in degrees. About each axis it goes the way a stack's socket does (stack-facets.js).
const turned = ([x, y, z]) => {
  const about = (a, b, angle) => { const m = STILL.slice(), c = cosDeg(angle), s = sinDeg(angle); m[a * 3 + a] = c; m[b * 3 + b] = c; m[a * 3 + b] = -s; m[b * 3 + a] = s; return m; };
  let m = STILL;
  if (x) m = about(1, 2, x);
  if (y) m = chain(about(2, 0, y), m);
  if (z) m = chain(about(0, 1, z), m);
  return m;
};
const turnAt = (at, angles, shift = [0, 0, 0]) => {
  if (angles.every(a => !a)) return shift.every(v => !v) ? STILL : [1, 0, 0, 0, 1, 0, 0, 0, 1, ...shift];
  const m = turned(angles), [x, y, z] = steer(m, at);
  return [...m.slice(0, 9), at[0] - x + shift[0], at[1] - y + shift[1], at[2] - z + shift[2]];
};

// ---- reading the source
const paletteKey = (key, path, palette) => {
  if (typeof key !== 'string' || key.length !== 1 || key === '.' || key === ' ' || !own(palette, key)) fail(path, 'expected a single-character key in the palette');
  return key;
};

// Where a material's colours change, for a light from 0 to 1: even to the eye rather than evenly spaced, so the middle
// colours cover the most and the ends are kept for the deepest shade and the highlight.
const CURVE = [0, .18, .46, .86, 1.1];
const spread = n => Array.from({ length: n - 1 }, (_, i) => { const q = (i + 1) / n * 4, k = Math.min(3, Math.floor(q)); return CURVE[k] + (CURVE[k + 1] - CURVE[k]) * (q - k); });

function readMaterial(material, path, palette) {
  fields(material, ['colors', 'levels', 'edge', 'shine', 'glow', 'pattern'], path);
  if (!Array.isArray(material.colors) || !material.colors.length || material.colors.length > 16) fail(`${path}.colors`, 'expected 1–16 palette keys, from the darkest shade to the brightest');
  const colors = material.colors.map((key, i) => paletteKey(key, `${path}.colors[${i}]`, palette)), n = colors.length;
  let levels = spread(n);
  if (material.levels !== undefined) {
    if (!Array.isArray(material.levels) || material.levels.length !== n - 1) fail(`${path}.levels`, `expected ${n - 1} rising numbers from 0 to 2: the light at which each colour gives way to the next`);
    levels = material.levels.map((v, i) => number(v, `${path}.levels[${i}]`, i ? material.levels[i - 1] : 0, 2));
  }
  let pattern = null;
  if (material.pattern !== undefined) {
    const p = `${path}.pattern`;
    fields(material.pattern, ['type', 'size', 'steps', 'from', 'to'], p);
    if (!SCULPT_PATTERNS.includes(material.pattern.type)) fail(`${p}.type`, `expected ${SCULPT_PATTERNS.join(', ')}`);
    pattern = { type: material.pattern.type, size: number(material.pattern.size ?? 7, `${p}.size`, 1, 128), steps: integer(material.pattern.steps ?? (material.pattern.type === 'plates' ? 2 : 1), `${p}.steps`, 1, 8),
      from: number(material.pattern.from ?? (material.pattern.type === 'plates' ? 0 : .17), `${p}.from`, 0, 2), to: number(material.pattern.to ?? (material.pattern.type === 'plates' ? 2 : .66), `${p}.to`, 0, 2) };
    if (pattern.to < pattern.from) fail(`${p}.to`, 'expected to at or above from');
  }
  return { codes: colors.map(key => key.charCodeAt(0)), colors, levels, pattern, edge: (material.edge === undefined ? colors[0] : paletteKey(material.edge, `${path}.edge`, palette)).charCodeAt(0),
    shine: number(material.shine ?? 0, `${path}.shine`, 0, 1), glow: boolean(material.glow ?? false, `${path}.glow`) };
}

const flip = ([x, ...rest]) => [-x, ...rest];
const MIRROR = '-mirror';

function readModel(source) {
  fields(source, SOURCE, 'sculpt');
  sourceVersion(source, 'sculpt');
  const { palette } = source;
  if (!isObject(palette)) fail('sculpt.palette', 'expected a palette of colours');
  const width = integer(source.width, 'sculpt.width', 1, CANVAS_SIDE), height = integer(source.height, 'sculpt.height', 1, CANVAS_SIDE);
  const large = frameAreaProblem(width, height);
  if (large) fail('sculpt', large);
  renderProject({ version: 1, name: source.name, width: 1, height: 1, palette, frames: [{ name: 'check' }] });
  for (const [key, color] of Object.entries(palette)) parseColor(color, {}, `sculpt.palette.${key}`);
  const scale = number(source.scale ?? 1, 'sculpt.scale', .05, 16), origin = source.origin === undefined ? [width / 2, Math.round(height * .85)] : pair(source.origin, 'sculpt.origin', -4096, 4096);
  const pitch = number(source.pitch ?? 10, 'sculpt.pitch', 0, 90), light = triple(source.light ?? [-1, 1, 2], 'sculpt.light');
  if (!length3(...light)) fail('sculpt.light', 'light direction must be nonzero');
  const outline = source.outline === undefined ? null : paletteKey(source.outline, 'sculpt.outline', palette).charCodeAt(0);

  const materials = new Map(named(source.materials, 'sculpt.materials', LIMITS.materials, 'materials').map(([name, material, path]) => [name, readMaterial(material, path, palette)]));
  if (!materials.size) fail('sculpt.materials', 'expected at least one material, such as {"skin": {"colors": ["d", "m", "l"]}}, darkest first');
  const materialOf = (name, path) => {
    if (name === undefined && materials.size === 1) return [...materials.values()][0];
    if (typeof name !== 'string' || !materials.has(name)) fail(path, `expected one of the materials ${[...materials.keys()].join(', ')}`);
    return materials.get(name);
  };

  // Everything that can carry something else: a joint, or a mass. `on` names what it rides, and `point` which point of
  // a limb, the last when left out.
  const nodes = new Map(), masses = [];
  const node = (name, value, path) => {
    if (nodes.has(name)) fail(path, `${name} is already the name of ${nodes.get(name).what}; joints and masses share their names`);
    if (name.endsWith(MIRROR)) fail(path, `names ending in ${MIRROR} are the mirrored copies'`);
    const entry = { name, path, ...value };
    nodes.set(name, entry);
    if (value.mirror) nodes.set(name + MIRROR, { ...entry, name: name + MIRROR, twin: name, at: flip(value.at), ...(value.points && { points: value.points.map(flip) }) });
  };
  const rides = (entry, path) => ({ on: entry.on, point: entry.point === undefined ? undefined : integer(entry.point, `${path}.point`, 0, LIMITS.points - 1), rides: path });
  for (const [name, joint, path] of named(source.joints, 'sculpt.joints', LIMITS.joints, 'joints')) {
    fields(joint, ['at', 'on', 'point', 'mirror'], path);
    node(name, { what: 'a joint', at: triple(joint.at, `${path}.at`), mirror: boolean(joint.mirror ?? false, `${path}.mirror`), ...rides(joint, path) }, path);
  }
  for (const [name, mass, path] of named(source.masses, 'sculpt.masses', LIMITS.masses, 'masses')) {
    fields(mass, ['material', 'group', 'blend', 'on', 'point', 'mirror', 'tone', 'facing', 'curve', ...SHAPES], path);
    const kinds = SHAPES.filter(kind => mass[kind] !== undefined);
    if (kinds.length !== 1) fail(path, 'choose one of points (a limb: [[x, y, z, radius], …]), ball or box');
    const [kind] = kinds, shape = {};
    let points = null, at;
    if (kind === 'points') {
      if (!Array.isArray(mass.points) || !mass.points.length || mass.points.length > LIMITS.points) fail(`${path}.points`, `expected 1–${LIMITS.points} points [x, y, z, radius]`);
      points = mass.points.map((p, i) => {
        if (!Array.isArray(p) || p.length !== 4) fail(`${path}.points[${i}]`, 'expected [x, y, z, radius]');
        return [...triple(p.slice(0, 3), `${path}.points[${i}]`), number(p[3], `${path}.points[${i}][3]`, 0, 1024)];
      });
      at = points[0].slice(0, 3);
      shape.curve = boolean(mass.curve ?? false, `${path}.curve`);
    } else {
      if (mass.curve !== undefined) fail(`${path}.curve`, 'curve rounds a limb through its points');
      const body = mass[kind], p = `${path}.${kind}`;
      fields(body, kind === 'box' ? ['at', 'size', 'angle', 'cut'] : ['at', 'size', 'angle'], p);
      at = triple(body.at, `${p}.at`);
      shape.size = typeof body.size === 'number' ? Array(3).fill(number(body.size, `${p}.size`, .1, 2048)) : triple(body.size, `${p}.size`).map((v, i) => number(v, `${p}.size[${i}]`, .1, 2048));
      shape.angle = triple(body.angle ?? [0, 0, 0], `${p}.angle`, 3600);
      if (kind === 'box') shape.cut = number(body.cut ?? .15, `${p}.cut`, 0, 1);
    }
    let facing = null;
    if (mass.facing !== undefined) {
      const p = `${path}.facing`;
      fields(mass.facing, ['toward', 'material', 'above'], p);
      const toward = triple(mass.facing.toward, `${p}.toward`), size = length3(...toward);
      if (!size) fail(`${p}.toward`, 'the direction must be nonzero');
      facing = { toward: toward.map(v => v / size), material: materialOf(mass.facing.material, `${p}.material`), above: number(mass.facing.above ?? .5, `${p}.above`, -1, 1) };
    }
    if (mass.group !== undefined) portableName(mass.group, `${path}.group`);
    const mirror = boolean(mass.mirror ?? false, `${path}.mirror`);
    node(name, { what: 'a mass', at, points, mirror, ...rides(mass, path) }, path);
    const entry = { name, kind, points, at, ...shape, material: materialOf(mass.material, `${path}.material`), group: mass.group ?? name, blend: number(mass.blend ?? 2, `${path}.blend`, 0, 256), tone: number(mass.tone ?? 0, `${path}.tone`, -1, 1), facing };
    masses.push(entry);
    // The copy across the figure's middle. Copies of a group that has a name join it; one without is a group of its own.
    if (mirror) masses.push({ ...entry, name: name + MIRROR, at: flip(at), points: points?.map(flip) ?? null, group: mass.group ?? name + MIRROR, ...(shape.angle && { angle: [shape.angle[0], -shape.angle[1], -shape.angle[2]] }), ...(facing && { facing: { ...facing, toward: flip(facing.toward) } }) });
  }
  if (!masses.length) fail('sculpt.masses', 'expected at least one mass, such as {"body": {"points": [[0, 0, 10, 8]]}}');

  // What a node rides, once every name is known. A mirrored copy rides its carrier's mirrored copy where there is one.
  const carrier = (name, point, twin, path) => {
    if (name === undefined) { if (point !== undefined) fail(`${path}.point`, 'point picks a point of the limb it rides; name that limb in on'); return null; }
    if (typeof name !== 'string' || !nodes.has(name)) fail(`${path}.on`, `unknown joint or mass; there are ${[...nodes.keys()].slice(0, 40).join(', ')}`);
    const target = nodes.get(twin && nodes.has(name + MIRROR) ? name + MIRROR : name);
    if (point !== undefined && (!target.points || point >= target.points.length)) fail(`${path}.point`, target.points ? `${name} has points 0 to ${target.points.length - 1}` : `${name} is not a limb with points`);
    return { target, point };
  };
  for (const entry of nodes.values()) entry.carrier = carrier(entry.on, entry.point, Boolean(entry.twin), entry.rides);
  const order = [], state = new Map();
  const visit = entry => {
    if (state.get(entry) === 2) return;
    if (state.get(entry) === 1) fail(`${entry.path}.on`, 'things that ride one another go round in a circle');
    state.set(entry, 1);
    if (entry.carrier) visit(entry.carrier.target);
    state.set(entry, 2); order.push(entry);
  };
  for (const entry of nodes.values()) visit(entry);

  const sheets = [];
  for (const [name, sheet, path] of named(source.sheets, 'sculpt.sheets', LIMITS.sheets, 'sheets')) {
    fields(sheet, ['ribs', 'material', 'on', 'point', 'mirror', 'scallop', 'sag', 'tone'], path);
    if (!Array.isArray(sheet.ribs) || sheet.ribs.length < 2 || sheet.ribs.length > 16) fail(`${path}.ribs`, 'expected 2–16 ribs, each a line of points from the root to the free edge');
    const ribs = sheet.ribs.map((rib, i) => {
      const p = `${path}.ribs[${i}]`, whole = Array.isArray(rib) ? { points: rib } : rib;
      fields(whole, ['points', 'on', 'point'], p);
      if (!Array.isArray(whole.points) || whole.points.length < 2 || whole.points.length > 16) fail(Array.isArray(rib) ? p : `${p}.points`, 'expected 2–16 points [x, y, z]');
      return { points: whole.points.map((at, k) => triple(at, `${Array.isArray(rib) ? p : `${p}.points`}[${k}]`)), on: whole.on ?? sheet.on, point: whole.on === undefined ? sheet.point : whole.point, path: whole.on === undefined && whole.point === undefined ? path : p };
    });
    const entry = { name, material: materialOf(sheet.material, `${path}.material`), scallop: number(sheet.scallop ?? .2, `${path}.scallop`, 0, .9), sag: number(sheet.sag ?? 0, `${path}.sag`, -512, 512), tone: number(sheet.tone ?? 0, `${path}.tone`, -1, 1) };
    const ride = twin => ribs.map(rib => ({ points: twin ? rib.points.map(flip) : rib.points, carrier: carrier(rib.on, rib.point, twin, rib.path) }));
    sheets.push({ ...entry, ribs: ride(false) });
    if (boolean(sheet.mirror ?? false, `${path}.mirror`)) sheets.push({ ...entry, name: name + MIRROR, sag: -entry.sag, ribs: ride(true) });
  }

  const groups = new Map();
  for (const mass of masses) if (!groups.has(mass.group)) groups.set(mass.group, groups.size);
  // A group's masses are measured one after another, in the order they are written.
  masses.sort((a, b) => groups.get(a.group) - groups.get(b.group));

  const headings = readHeadingList(source.headings ?? [0], 'sculpt.headings'), directions = readDirections(source.directions, 'sculpt.directions');
  const duration = integer(source.duration ?? 100, 'sculpt.duration', 1, 60000);
  const clips = named(source.animations, 'sculpt.animations', 32, 'animations').map(([name, clip, path]) => {
    const timing = readClip(name, clip, path, ['motion'], { duration, headings });
    return { ...timing, motion: readMotion(clip.motion ?? {}, `${path}.motion`, nodes, timing.count) };
  });

  const marks = [];
  if (source.marks !== undefined && (!Array.isArray(source.marks) || source.marks.length > LIMITS.marks)) fail('sculpt.marks', `expected at most ${LIMITS.marks} marks`);
  (source.marks ?? []).forEach((mark, i) => readMark(mark, `sculpt.marks[${i}]`, { palette, groups, masses, carrier, clips }, marks));
  if (source.lamps !== undefined && (!Array.isArray(source.lamps) || source.lamps.length > LIMITS.lamps)) fail('sculpt.lamps', `expected at most ${LIMITS.lamps} lamps`);
  const lamps = (source.lamps ?? []).map((lamp, i) => {
    const path = `sculpt.lamps[${i}]`;
    fields(lamp, ['at', 'on', 'point', 'radius', 'strength', 'during'], path);
    return { at: triple(lamp.at, `${path}.at`), radius: number(lamp.radius, `${path}.radius`, 1, 2048), strength: number(lamp.strength ?? 1, `${path}.strength`, 0, 2), during: readDuring(lamp.during, `${path}.during`, clips), carrier: carrier(lamp.on, lamp.point, false, path) };
  });
  return { lamps, width, height, scale, origin, pitch, light, outline, shadows: boolean(source.shadows ?? true, 'sculpt.shadows'), masses, order, sheets, groups, marks, headings, directions, duration, clips, materials };
}

const MOVES = { turn: [3600, 'degrees'], move: [2048, 'units'], bend: [3600, 'degrees'] };
function readMoves(value, path, node) {
  const out = {};
  for (const [key, [bound]] of Object.entries(MOVES)) if (value[key] !== undefined) out[key] = triple(value[key], `${path}.${key}`, bound);
  if (out.bend && !(node.points?.length > 1)) fail(`${path}.bend`, `bend curls a limb along its points, and ${node.name} is not a limb of two or more; use turn`);
  if (value.swell !== undefined) {
    if (node.what !== 'a mass') fail(`${path}.swell`, 'swell grows a mass, and this is a joint');
    out.swell = number(value.swell, `${path}.swell`, -1, 4);
  }
  return out;
}
// What moves in an animation: `keys` by frame, a `sway` that comes and goes with the loop, or both added together.
function readMotion(motion, path, nodes, count) {
  if (!isObject(motion) || !Object.keys(motion).length) fail(path, 'expected at least one joint or mass to move, such as {"tail": {"sway": {"bend": [0, 0, 20]}}}');
  const moving = new Map();
  for (const [name, entry] of Object.entries(motion)) {
    const p = `${path}.${name}`;
    if (!nodes.has(name)) fail(p, `unknown joint or mass; there are ${[...nodes.keys()].slice(0, 40).join(', ')}`);
    const node = nodes.get(name), out = {};
    fields(entry, ['keys', 'sway'], p);
    if (entry.keys === undefined && entry.sway === undefined) fail(p, 'expected keys, sway or both');
    if (entry.keys !== undefined) {
      if (!Array.isArray(entry.keys) || !entry.keys.length || entry.keys.length > 64) fail(`${p}.keys`, 'expected 1–64 keys');
      let before = -1;
      out.keys = entry.keys.map((key, i) => {
        const at = `${p}.keys[${i}]`;
        fields(key, ['frame', 'ease', 'turn', 'move', 'bend', 'swell'], at);
        before = integer(key.frame, `${at}.frame`, before + 1, count);
        if (key.ease !== undefined && !EASINGS.includes(key.ease)) fail(`${at}.ease`, `expected ${EASINGS.join(', ')}`);
        return { frame: before, ease: key.ease, ...readMoves(key, at, node) };
      });
    }
    if (entry.sway !== undefined) {
      const at = `${p}.sway`;
      fields(entry.sway, ['cycles', 'phase', 'lag', 'turn', 'move', 'bend', 'swell'], at);
      const moves = readMoves(entry.sway, at, node);
      if (!Object.keys(moves).length) fail(at, 'expected turn, move, bend or swell: how far it goes either way');
      out.sway = { cycles: integer(entry.sway.cycles ?? 1, `${at}.cycles`, 1, 32), phase: number(entry.sway.phase ?? 0, `${at}.phase`, -1, 1), lag: number(entry.sway.lag ?? 0, `${at}.lag`, -2, 2), ...moves };
      if (out.sway.lag && !moves.bend) fail(`${at}.lag`, 'lag makes the end of a bending limb follow its start; give bend');
    }
    moving.set(name, out);
  }
  // A mirrored copy moves as its original does, seen in the mirror, unless it has a motion of its own.
  const reflect = v => { const m = { ...v }; if (v.turn) m.turn = [v.turn[0], -v.turn[1], -v.turn[2]]; if (v.bend) m.bend = [v.bend[0], -v.bend[1], -v.bend[2]]; if (v.move) m.move = flip(v.move); return m; };
  for (const [name, out] of [...moving]) if (nodes.has(name + MIRROR) && !moving.has(name + MIRROR)) moving.set(name + MIRROR, { ...(out.keys && { keys: out.keys.map(reflect) }), ...(out.sway && { sway: reflect(out.sway) }) });
  return moving;
}

// The frames of the animations in which a mark is drawn or a lamp burns; undefined is always.
function readDuring(during, path, clips) {
  if (during === undefined) return undefined;
  if (!isObject(during)) fail(path, 'expected animations and their frames, such as {"idle": [12, 13]}');
  return new Map(Object.entries(during).map(([name, list]) => {
    const clip = clips.find(c => c.name === name);
    if (!clip) fail(`${path}.${name}`, `unknown animation; there are ${clips.map(c => c.name).join(', ') || 'none'}`);
    if (!Array.isArray(list) || !list.length) fail(`${path}.${name}`, 'expected frame numbers, counted from 0');
    return [name, new Set(list.map((f, i) => integer(f, `${path}.${name}[${i}]`, 0, clip.count - 1)))];
  }));
}
const isDuring = ({ during }, step) => !during || Boolean(during.get(step.clip?.name)?.has(step.frame));

const PAINTS = ['rows', 'polygon', 'line', 'path'];
function readMark(mark, path, { palette, groups, masses, carrier, clips }, out) {
  fields(mark, ['name', 'at', 'on', 'point', 'mirror', 'color', 'shift', 'clip', 'reach', 'drawn', 'headings', 'during', 'anchor', ...PAINTS], path);
  if (mark.name !== undefined) portableName(mark.name, `${path}.name`);
  const kinds = PAINTS.filter(kind => mark[kind] !== undefined);
  if (kinds.length !== 1) fail(path, 'choose one of rows, polygon, line (pixels from at) or path (points of the model)');
  const [kind] = kinds, entry = { index: out.length, kind, name: mark.name ?? path.slice('sculpt.'.length) };
  if (kind === 'path') {
    if (mark.at !== undefined) fail(`${path}.at`, 'a path is given in points of the model; leave at out');
    if (!Array.isArray(mark.path) || mark.path.length < 2 || mark.path.length > 64) fail(`${path}.path`, 'expected 2–64 points [x, y, z]');
    entry.points = mark.path.map((p, i) => triple(p, `${path}.path[${i}]`));
  } else entry.points = [triple(mark.at, `${path}.at`)];
  if (kind === 'rows') {
    if (mark.color !== undefined || mark.shift !== undefined) fail(`${path}.${mark.color !== undefined ? 'color' : 'shift'}`, 'rows carry their own colours');
    const grid = readRows(mark.rows, `${path}.rows`, palette, 256);
    entry.rows = grid.rows;
    entry.anchor = mark.anchor === undefined ? [Math.floor(grid.width / 2), Math.floor(grid.height / 2)] : pair(mark.anchor, `${path}.anchor`, -512, 512).map((v, i) => integer(v, `${path}.anchor[${i}]`, -512, 512));
  } else {
    if (mark.anchor !== undefined) fail(`${path}.anchor`, 'anchor places rows; a polygon or a line is already measured from at');
    if ((mark.color === undefined) === (mark.shift === undefined)) fail(path, 'give color, a palette key, or shift, how many colours lighter (or, below zero, darker) the surface goes');
    if (mark.color !== undefined) entry.color = paletteKey(mark.color, `${path}.color`, palette).charCodeAt(0);
    else entry.shift = integer(mark.shift, `${path}.shift`, -16, 16);
    if (kind !== 'path') {
      const least = kind === 'line' ? 1 : 3;
      if (!Array.isArray(mark[kind]) || mark[kind].length < least || mark[kind].length > 64) fail(`${path}.${kind}`, `expected ${least}–64 points [x, y] in pixels from at, y down`);
      entry.pixels = mark[kind].map((p, i) => pair(p, `${path}.${kind}[${i}]`, -512, 512).map((v, k) => integer(v, `${path}.${kind}[${i}][${k}]`, -512, 512)));
    }
  }
  if (mark.clip !== undefined) {
    const known = new Map(masses.map(mass => [mass.name, mass.group]));
    if (typeof mark.clip !== 'string' || !(groups.has(mark.clip) || known.has(mark.clip))) fail(`${path}.clip`, `expected a mass or a group: ${[...new Set([...groups.keys(), ...known.keys()])].slice(0, 40).join(', ')}`);
    entry.clip = groups.get(groups.has(mark.clip) ? mark.clip : known.get(mark.clip));
  }
  entry.reach = number(mark.reach ?? 5, `${path}.reach`, 0, 1024);
  if (mark.drawn !== undefined) {
    if (kind === 'path') fail(`${path}.drawn`, 'a path lies on the model already; drawn turns pixels with it');
    entry.drawn = integer(mark.drawn, `${path}.drawn`, 0, 359);
  }
  if (mark.headings !== undefined) entry.headings = new Set(readHeadingList(mark.headings, `${path}.headings`));
  entry.during = readDuring(mark.during, `${path}.during`, clips);
  out.push({ ...entry, carrier: carrier(mark.on, mark.point, false, path) });
  if (boolean(mark.mirror ?? false, `${path}.mirror`)) {
    const other = entry.clip === undefined ? undefined : [...groups].find(([, i]) => i === entry.clip)[0] + MIRROR;
    out.push({ ...entry, name: entry.name + MIRROR, points: entry.points.map(flip), carrier: carrier(mark.on, mark.point, true, path), ...(entry.rows && { rows: entry.rows.map(row => [...row].reverse().join('')), anchor: [entry.rows[0].length - 1 - entry.anchor[0], entry.anchor[1]] }),
      ...(entry.pixels && { pixels: entry.pixels.map(([x, y]) => [-x, y]) }), ...(entry.drawn !== undefined && { drawn: (360 - entry.drawn) % 360 }), ...(other !== undefined && groups.has(other) && { clip: groups.get(other) }) });
  }
}

// ---- a pose: how every node stands in one frame
function movesAt(moving, frame, count, part = 0) {
  const out = { turn: [0, 0, 0], move: [0, 0, 0], bend: [0, 0, 0], swell: 0 };
  const add = (from, k) => { for (const key of ['turn', 'move', 'bend']) if (from[key]) for (let i = 0; i < 3; i++) out[key][i] += from[key][i] * k; if (from.swell) out.swell += from.swell * k; };
  if (moving?.keys) {
    const { keys } = moving;
    let b = keys.findIndex(key => key.frame > frame);
    if (b === 0) add(keys[0], 1);
    else if (b < 0) add(keys[keys.length - 1], 1);
    else { const a = keys[b - 1], t = ease(keys[b].ease ?? 'linear', (frame - a.frame) / (keys[b].frame - a.frame)); add(a, 1 - t); add(keys[b], t); }
  }
  if (moving?.sway) { const { cycles, phase, lag } = moving.sway; add(moving.sway, sinDeg(360 * (cycles * frame / count + phase - lag * part))); }
  return out;
}

function pose(model, timed) {
  const placed = new Map();
  const ride = ({ target, point }) => { const { steps, tip } = placed.get(target.name); return point === undefined ? tip : steps[Math.min(point, steps.length - 1)]; };
  for (const node of model.order) {
    const base = node.carrier ? ride(node.carrier) : STILL, moving = timed?.clip.motion.get(node.name), moves = movesAt(moving, timed?.frame, timed?.clip.count);
    let at = chain(base, turnAt(node.at, moves.turn, moves.move));
    const steps = [at];
    // A bend shares its turn out along the limb: each point turns what comes after it a little more.
    if (node.points?.length > 1) {
      const n = node.points.length - 1;
      for (let i = 0; i < n; i++) {
        const { bend } = moving?.sway?.lag ? movesAt(moving, timed.frame, timed.clip.count, i / n) : moves;
        if (bend.some(v => v)) at = chain(at, turnAt(node.points[i].slice(0, 3), bend.map(v => v / n)));
        steps[i] = at;
      }
      steps[n] = at;
    }
    placed.set(node.name, { steps, tip: at, swell: Math.max(.02, 1 + moves.swell) });
  }
  return { placed, ride: carrier => (carrier ? ride(carrier) : STILL) };
}

// ---- one view of a pose, in pixels: x right, y down, z toward the viewer
const PIECE = 24; // the numbers each piece has in `data`: see `piece`
function view(model, heading, scale, origin) {
  const c = cosDeg(heading), s = sinDeg(heading), cp = cosDeg(model.pitch), sp = sinDeg(model.pitch);
  const spin = ([x, y, z]) => { const right = c * x - s * y, near = s * x + c * y; return [right, near * sp - z * cp, near * cp + z * sp]; };
  const [lx, ly, lz] = model.light, size = length3(lx, ly, lz);
  return { spin, place: p => { const [x, y, z] = spin(p); return [x * scale + origin[0], y * scale + origin[1], z * scale]; }, scale,
    light: [lx / size, (ly * sp - lz * cp) / size, (ly * cp + lz * sp) / size], up: [0, -cp, sp] };
}

// The masses of a pose as pieces a ray can measure: a round cone between two points, an ellipsoid or a box.
function build(model, posed, seen) {
  const data = [], piece = [], { scale } = seen, ends = new Map(), riding = new Map(model.order.map(node => [node.name, node.carrier]));
  const add = (kind, mass, numbers, more) => { piece.push({ kind, mass, group: model.groups.get(mass.group), blend: mass.blend * scale, ...more }); while (numbers.length < PIECE) numbers.push(0); data.push(...numbers); };
  for (const mass of model.masses) {
    const { steps, swell } = posed.placed.get(mass.name);
    const toward = m => mass.facing && seen.spin(steer(m, mass.facing.toward));
    if (mass.kind === 'points') {
      const n = mass.points.length;
      let spots = mass.points.map((p, i) => [...seen.place(move(steps[Math.max(0, Math.min(i - 1, steps.length - 1))] ?? steps[0], p.slice(0, 3))), p[3] * swell * scale]), turns = mass.points.map((_, i) => Math.min(i, Math.max(0, n - 2)));
      if (mass.curve && n > 2) {
        const round = [], own = [];
        for (let i = 0; i < n - 1; i++) for (let k = 0; k < 4; k++) {
          const t = k / 4, a = spots[Math.max(0, i - 1)], b = spots[i], d = spots[i + 1], e = spots[Math.min(n - 1, i + 2)];
          round.push(b.map((v, j) => Math.max(j === 3 ? 0 : -FAR, .5 * (2 * v + (d[j] - a[j]) * t + (2 * a[j] - 5 * v + 4 * d[j] - e[j]) * t * t + (3 * v - a[j] - 3 * d[j] + e[j]) * t * t * t)))); own.push(i);
        }
        round.push(spots[n - 1]); own.push(n - 2); spots = round; turns = own;
      }
      // Patterns run along the limb and round it from one side, which is carried from piece to piece so rows stay level.
      // A limb at the tip of another in its group goes on where that one ends.
      const { target, point } = riding.get(mass.name) ?? {}, before = target && (point === undefined || point === target.points?.length - 1) ? ends.get(target.name) : undefined, joined = before?.group === mass.group ? before : null;
      let along = joined?.along ?? 0, side = seen.spin(steer(steps[0], [1, 0, 0])), mean = joined?.mean ?? 0;
      if (!joined) for (const spot of spots) mean += spot[3] / spots.length;
      for (let i = 0; i < Math.max(1, spots.length - 1); i++) {
        const a = spots[i], b = spots[Math.min(i + 1, spots.length - 1)], ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], len = length3(ax, ay, az), u = len ? [ax / len, ay / len, az / len] : [0, 0, 1];
        let d = side[0] * u[0] + side[1] * u[1] + side[2] * u[2], r = side.map((v, k) => v - u[k] * d), size = length3(...r);
        if (size < .05) { r = Math.abs(u[0]) < .7 ? [1 - u[0] * u[0], -u[0] * u[1], -u[0] * u[2]] : [-u[1] * u[0], 1 - u[1] * u[1], -u[1] * u[2]]; size = length3(...r); }
        side = r.map(v => v / size);
        const q = [u[1] * side[2] - u[2] * side[1], u[2] * side[0] - u[0] * side[2], u[0] * side[1] - u[1] * side[0]];
        add(0, mass, [a[0], a[1], a[2], ax, ay, az, len * len, a[3], b[3] - a[3], ...side, ...q], { along, len, mean, toward: toward(steps[turns[i]]), low: Math.max(a[3], b[3]), first: !i && !joined, last: i >= spots.length - 2 });
        along += len;
      }
      ends.set(mass.name, { along, mean, group: mass.group });
    } else {
      const m = chain(steps[0], turnAt(mass.at, mass.angle)), centre = seen.place(move(steps[0], mass.at)), axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].flatMap(axis => seen.spin(steer(m, axis))), half = mass.size.map(v => v / (mass.kind === 'box' ? 2 : 1) * swell * scale);
      add(mass.kind === 'box' ? 2 : 1, mass, [...centre, ...axes, ...half, mass.cut ?? 0], { toward: toward(steps[0]), low: length3(...half) });
    }
  }
  if (piece.length > LIMITS.pieces) fail('sculpt.masses', `the masses make ${piece.length} pieces, more than ${LIMITS.pieces}; use fewer points, or curve on fewer limbs`);
  return { data: Float64Array.from(data), piece, group: Int32Array.from(piece, p => p.group), kind: Uint8Array.from(piece, p => p.kind), blend: Float64Array.from(piece, p => Math.max(1e-6, p.blend)) };
}

// How far a point is from the nearest group, whose pieces blend into one another. Sets hit.piece to the nearest piece.
const hit = { piece: -1 };
let measured = 0;
function distance(built, list, px, py, pz) {
  const { data: D, group, kind, blend } = built;
  let best = FAR, who = -1, d = FAR, near = FAR, own = -1, current = -1;
  measured += list.length;
  for (let n = 0; n < list.length; n++) {
    const i = list[n], o = i * PIECE;
    if (group[i] !== current) { if (d < best) { best = d; who = own; } current = group[i]; d = near = FAR; own = -1; }
    const x = px - D[o], y = py - D[o + 1], z = pz - D[o + 2];
    let e;
    if (kind[i] === 0) {
      const ax = D[o + 3], ay = D[o + 4], az = D[o + 5], bb = D[o + 6];
      let t = bb ? (x * ax + y * ay + z * az) / bb : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = x - ax * t, ey = y - ay * t, ez = z - az * t;
      e = Math.sqrt(ex * ex + ey * ey + ez * ez) - D[o + 7] - D[o + 8] * t;
    } else {
      const u = x * D[o + 3] + y * D[o + 4] + z * D[o + 5], v = x * D[o + 6] + y * D[o + 7] + z * D[o + 8], w = x * D[o + 9] + y * D[o + 10] + z * D[o + 11], a = D[o + 12], b = D[o + 13], c = D[o + 14];
      if (kind[i] === 1) {
        const p = u / a, q = v / b, r = w / c, k = Math.sqrt(p * p + q * q + r * r), l = Math.sqrt(p * p / (a * a) + q * q / (b * b) + r * r / (c * c));
        e = l > 1e-12 ? k * (k - 1) / l : -Math.min(a, b, c);
      } else {
        const A = Math.abs(u) - a, B = Math.abs(v) - b, C = Math.abs(w) - c, cut = D[o + 15] * Math.min(a, b, c) * .70711;
        e = Math.max(A, B, C, (A + B) * .70711 + cut, (A + C) * .70711 + cut, (B + C) * .70711 + cut);
      }
    }
    if (own < 0) { d = near = e; own = i; continue; }
    const k = blend[i];
    let h = .5 + .5 * (d - e) / k;
    h = h < 0 ? 0 : h > 1 ? 1 : h;
    d += (e - d) * h - k * h * (1 - h);
    if (e < near) { near = e; own = i; }
  }
  if (d < best) { best = d; who = own; }
  hit.piece = who;
  return best;
}

// The pieces near each square of the picture, so a ray measures only those. `axes` are the picture's right and down.
function tiles(built, right, down, width, height, left, top, margin) {
  const across = Math.ceil(width / TILE), tall = Math.ceil(height / TILE), lists = Array.from({ length: across * tall }, () => []);
  built.piece.forEach((piece, i) => {
    const o = i * PIECE, D = built.data, flat = (x, y, z) => [x * right[0] + y * right[1] + z * right[2] - left, x * down[0] + y * down[1] + z * down[2] - top];
    const a = flat(D[o], D[o + 1], D[o + 2]), b = piece.kind ? a : flat(D[o] + D[o + 3], D[o + 1] + D[o + 4], D[o + 2] + D[o + 5]), r = piece.low + piece.blend + margin;
    const x0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - r) / TILE)), x1 = Math.min(across - 1, Math.floor((Math.max(a[0], b[0]) + r) / TILE)), y0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - r) / TILE)), y1 = Math.min(tall - 1, Math.floor((Math.max(a[1], b[1]) + r) / TILE));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) lists[y * across + x].push(i);
  });
  return (x, y) => { const tx = Math.floor((x - left) / TILE), ty = Math.floor((y - top) / TILE); return tx < 0 || ty < 0 || tx >= across || ty >= tall ? NONE : lists[ty * across + tx]; };
}
const NONE = [];

// Sheets as small triangles: each panel hangs between two ribs, sags off them and cuts in along its free edge.
function weave(model, posed, seen) {
  const triangles = [];
  for (const sheet of model.sheets) {
    const ribs = sheet.ribs.map(rib => { const m = posed.ride(rib.carrier); return rib.points.map(p => seen.place(move(m, p))); });
    const along = (rib, t) => { const q = clamp(t, 0, 1) * (rib.length - 1), i = Math.min(rib.length - 2, Math.floor(q)), k = q - i; return rib[i].map((v, j) => v + (rib[i + 1][j] - v) * k); };
    const span = rib => rib.slice(1).reduce((sum, p, i) => sum + length3(p[0] - rib[i][0], p[1] - rib[i][1], p[2] - rib[i][2]), 0);
    for (let i = 0; i < ribs.length - 1; i++) {
      const A = ribs[i], B = ribs[i + 1], a0 = A[0], a1 = along(A, 1), b1 = along(B, 1), long = Math.max(span(A), span(B)), wide = Math.max(length3(...a0.map((v, k) => v - B[0][k])), length3(...a1.map((v, k) => v - b1[k])));
      const N = clamp(Math.ceil(long / 4), 2, 32), Q = clamp(Math.ceil(wide / 4), 4, 24), u = a1.map((v, k) => v - a0[k]), w = b1.map((v, k) => v - a0[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], size = length3(...n) || 1;
      const grid = [];
      for (let y = 0; y <= N; y++) for (let x = 0; x <= Q; x++) {
        const v = x / Q, bow = 4 * v * (1 - v), t = y / N * (1 - sheet.scallop * bow), p = along(A, t), q = along(B, t), off = sheet.sag * seen.scale * bow * t;
        grid.push([...p.map((value, k) => value + (q[k] - value) * v + n[k] / size * off), t, v]);
      }
      for (let y = 0; y < N; y++) for (let x = 0; x < Q; x++) { const k = y * (Q + 1) + x; triangles.push([sheet, i, grid[k], grid[k + 1], grid[k + Q + 2]], [sheet, i, grid[k], grid[k + Q + 2], grid[k + Q + 1]]); }
    }
    if (triangles.length > LIMITS.triangles) fail('sculpt.sheets', 'the sheets are too large or too many; use fewer ribs');
  }
  return triangles;
}
// Every pixel a triangle covers, with its depth and how far along and across the panel it lies.
function cover(a, b, d, x0, y0, x1, y1, visit) {
  const area = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
  if (Math.abs(area) < 1e-9) return;
  const left = Math.max(x0, Math.floor(Math.min(a[0], b[0], d[0]))), right = Math.min(x1, Math.ceil(Math.max(a[0], b[0], d[0]))), top = Math.max(y0, Math.floor(Math.min(a[1], b[1], d[1]))), bottom = Math.min(y1, Math.ceil(Math.max(a[1], b[1], d[1])));
  for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
    const X = x + .5 - a[0], Y = y + .5 - a[1], p = (X * (d[1] - a[1]) - Y * (d[0] - a[0])) / area, q = ((b[0] - a[0]) * Y - (b[1] - a[1]) * X) / area;
    if (p < -1e-6 || q < -1e-6 || p + q > 1 + 1e-6) continue;
    visit(x, y, a[2] + p * (b[2] - a[2]) + q * (d[2] - a[2]), p, q);
  }
}

// Scales and plates are drawn where one ends and the next begins, so their lines are one unbroken pixel wide: this is
// the number of the scale or plate a surface point lies in. `u` counts them round the piece and `v` along it.
function cellOf(type, u, v, around) {
  if (type === 'plates') return 1 + ((Math.floor(v) % 9973) + 9973) % 9973;
  let row = Math.floor(v), at = u + (row & 1 ? .5 : 0), col = Math.floor(at);
  const off = at - col - .5;
  // Below the round lower edge of a scale shows the one behind it, half a scale to the side in the next row.
  if (v - row > 1 - 2.6 * off * off) { row++; at = u + (row & 1 ? .5 : 0); col = Math.floor(at); }
  return 1 + (((row % 997) + 997) % 997) * 4096 + ((col % around) + around) % around % 4096;
}
// Uneven patches, as on a turtle's shell or a giraffe: the number of the nearest of points scattered one to a unit cube.
function patchOf(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  let best = FAR, id = 0;
  for (let k = Z - 1; k <= Z + 1; k++) for (let j = Y - 1; j <= Y + 1; j++) for (let i = X - 1; i <= X + 1; i++) {
    const spot = hash(i, j, k, 17), a = i + .15 + .7 * (spot & 1023) / 1023 - x, b = j + .15 + .7 * (spot >>> 10 & 1023) / 1023 - y, c = k + .15 + .7 * (spot >>> 20 & 1023) / 1023 - z, d = a * a + b * b + c * c;
    if (d < best) { best = d; id = 1 + (hash(i, j, k, 23) & 0x3fffffff); }
  }
  return id;
}
// Fur: short leaning strokes, some lighter and most darker. `size` is the length of a cell in pixels.
function strand(u, v, around, size) {
  const row = Math.floor(v), w = v - row, shifted = u + (row & 1 ? .5 : 0), col = Math.floor(shifted), at = shifted - col - .5, c = ((col % around) + around) % around;
  const lean = random(c * 97 + row * 131, 7), root = random(c * 53 + row * 71, 11);
  return Math.abs(at - (lean - .5) * .5 - w * .2) < .5 / size && w > root * .4 && w < .55 + root * .4 ? (lean > .6 ? 1 : -1) : 0;
}

// Draws one frame. `unit` is the length shading is measured in: one pixel for a figure about 140 pixels tall.
function draw(model, posed, seen, unit, step, budget, report) {
  const { width: W, height: H } = model, built = build(model, posed, seen), area = W * H, { light: L, up } = seen;
  const depth = new Float64Array(area).fill(-FAR), codes = new Uint16Array(area).fill(46), owner = new Int32Array(area).fill(-1), painted = new Uint8Array(area), kinds = new Array(area), value = new Float64Array(area), web = new Array(area), cells = new Int32Array(area);
  const wide = 14 * unit, spent = measured, pieces = tiles(built, [1, 0, 0], [0, 1, 0], W, H, 0, 0, 1), around = tiles(built, [1, 0, 0], [0, 1, 0], W, H, 0, 0, wide);
  // The way the light sees the figure, for the pieces that could shade a point and the sheets that do.
  const across = length3(L[1], -L[0], 0) > .05 ? [L[1], -L[0], 0] : [0, L[2], -L[1]], size = length3(...across), right = across.map(v => v / size), down = [L[1] * right[2] - L[2] * right[1], L[2] * right[0] - L[0] * right[2], L[0] * right[1] - L[1] * right[0]];
  const triangles = weave(model, posed, seen), lit = p => [p[0] * right[0] + p[1] * right[1] + p[2] * right[2], p[0] * down[0] + p[1] * down[1] + p[2] * down[2], p[0] * L[0] + p[1] * L[1] + p[2] * L[2]];
  let x0 = FAR, y0 = FAR, x1 = -FAR, y1 = -FAR, front = -FAR, back = FAR;
  built.piece.forEach((piece, i) => {
    const D = built.data, o = i * PIECE, r = piece.low + piece.blend * .25;
    for (const k of piece.kind ? [0] : [0, 1]) {
      const p = [D[o] + D[o + 3] * k, D[o + 1] + D[o + 4] * k, D[o + 2] + D[o + 5] * k], [u, v] = lit(p);
      x0 = Math.min(x0, u - r); y0 = Math.min(y0, v - r); x1 = Math.max(x1, u + r); y1 = Math.max(y1, v + r); front = Math.max(front, p[2] + r); back = Math.min(back, p[2] - r);
    }
  });
  for (const [, , ...corners] of triangles) for (const corner of corners) { const [u, v] = lit(corner); x0 = Math.min(x0, u); y0 = Math.min(y0, v); x1 = Math.max(x1, u); y1 = Math.max(y1, v); }
  x0 = Math.floor(x0); y0 = Math.floor(y0);
  const sunW = Math.min(4096, Math.ceil(x1 - x0) + 2), sunH = Math.min(4096, Math.ceil(y1 - y0) + 2), casting = model.shadows ? tiles(built, right, down, sunW, sunH, x0, y0, 2 * unit) : null;
  const sheetSun = model.shadows && triangles.length ? new Float64Array(sunW * sunH).fill(-FAR) : null;
  if (sheetSun) for (const [, , a, b, d] of triangles) { const flat = p => { const [u, v, w] = lit(p); return [u - x0, v - y0, w]; }; cover(flat(a), flat(b), flat(d), 0, 0, sunW - 1, sunH - 1, (x, y, z) => { if (z > sheetSun[y * sunW + x]) sheetSun[y * sunW + x] = z; }); }
  // How much of the light reaches a point: none behind a mass, half through a sheet of skin, softer the farther it falls.
  const reaches = (x, y, z) => {
    if (!casting) return 1;
    const [u, v, w] = lit([x, y, z]), list = casting(u, v);
    let open = 1;
    for (let i = 0, t = 2.2 * unit; i < 48 && t < 260 * unit && list.length; i++) {
      const d = distance(built, list, x + L[0] * t, y + L[1] * t, z + L[2] * t);
      if (d < .05 * unit) return 0;
      open = Math.min(open, d * 7 / t);
      if (d > FAR / 2) break;
      t += Math.max(.9 * unit, d);
    }
    if (sheetSun) { const sx = Math.floor(u - x0), sy = Math.floor(v - y0); if (sx >= 0 && sy >= 0 && sx < sunW && sy < sunH && sheetSun[sy * sunW + sx] > w + 5 * unit) open *= .45; }
    return open;
  };
  // What the lamps that burn in this frame add at a point: less the farther it is, none on a surface turned well away.
  const lamps = model.lamps.filter(lamp => isDuring(lamp, step)).map(lamp => ({ ...lamp, spot: seen.place(move(posed.ride(lamp.carrier), lamp.at)), radius: lamp.radius * seen.scale }));
  const glowing = (x, y, z, nx, ny, nz, thin) => {
    let sum = 0;
    for (const { spot, radius, strength } of lamps) {
      const dx = spot[0] - x, dy = spot[1] - y, dz = spot[2] - z, far = length3(dx, dy, dz);
      if (far >= radius) continue;
      const face = far > .01 ? (nx * dx + ny * dy + nz * dz) / far : 1;
      sum += strength * (1 - far / radius) * Math.max(0, .25 + .75 * (thin ? Math.abs(face) : face));
    }
    return sum;
  };
  const crowded = (list, x, y, z, nx, ny, nz) => {
    let sum = 0;
    for (const h of [2 * unit, 5 * unit, 9 * unit]) sum += Math.max(0, h - distance(built, list, x + nx * (h + .2 * unit), y + ny * (h + .2 * unit), z + nz * (h + .2 * unit))) / h;
    return clamp(1 - sum * .27, .3, 1);
  };
  // Masses: walk each pixel's ray in from the front by the distance left to the nearest surface.
  const close = .05, E = .35;
  const within = y => { if (budget.spent + measured - spent > budget.most) fail('sculpt', `drawing this figure takes more than ${budget.most / 1e6} million measurements, reached in ${step.name} at row ${y}; use fewer frames or headings, a smaller scale or fewer masses`); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!x) within(y);
    const px = x + .5, py = y + .5, list = pieces(px, py);
    if (!list.length) continue;
    let z = front + 1, d = FAR;
    for (let i = 0; i < 160 && z > back - 1; i++) { d = distance(built, list, px, py, z); if (d < close) break; z -= Math.max(close, d * .85); }
    if (d >= close || z <= back - 1) continue;
    const who = hit.piece, i = y * W + x;
    // Four measurements round the point give the way the surface faces.
    const a = distance(built, list, px + E, py - E, z - E), b = distance(built, list, px - E, py - E, z + E), c = distance(built, list, px - E, py + E, z - E), e = distance(built, list, px + E, py + E, z + E);
    let nx = a - b - c + e, ny = -a - b + c + e, nz = -a + b - c + e;
    const n = length3(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
    depth[i] = z; owner[i] = built.group[who];
    const piece = built.piece[who], { mass } = piece;
    let { material } = mass;
    if (piece.toward && nx * piece.toward[0] + ny * piece.toward[1] + nz * piece.toward[2] > mass.facing.above) ({ material } = mass.facing);
    kinds[i] = material; report.mass(mass.name, x, y);
    if (material.glow) { value[i] = 1; continue; }
    const face = nx * L[0] + ny * L[1] + nz * L[2], open = face > 0 ? reaches(px + nx * .8 * unit, py + ny * .8 * unit, z + nz * .8 * unit) : 0;
    let shade = .13 + .17 * ((nx * up[0] + ny * up[1] + nz * up[2]) * .5 + .5) + .78 * Math.max(0, face) * (.18 + .82 * open);
    shade *= crowded(around(px, py), px, py, z, nx, ny, nz);
    if (material.shine && open > .2) { let g = Math.max(0, 2 * face * nz - L[2]); g *= g; g *= g; g *= g; shade += material.shine * g * open; }
    if (lamps.length) shade += glowing(px, py, z, nx, ny, nz);
    shade += mass.tone; value[i] = shade;
    const { pattern } = material;
    // A pattern whose cells are under three pixels, or seen edge on, would be noise.
    if (pattern && pattern.type !== 'veins' && shade >= pattern.from && shade <= pattern.to && nz > .3 && pattern.size * seen.scale >= 3) {
      const o = who * PIECE, D = built.data, X = px - D[o], Y = py - D[o + 1], Z = z - D[o + 2], cell = pattern.size * seen.scale;
      let u, v, round = 1 << 20;
      const dot = k => X * D[o + k] + Y * D[o + k + 1] + Z * D[o + k + 2];
      if (piece.kind === 0) { round = Math.max(3, Math.round(6.2832 * piece.mean / cell)); u = atan2Deg(dot(12), dot(9)) / 360 * round; v = (piece.along + clamp(piece.len ? dot(3) / piece.len : dot(3), piece.first ? -FAR : 0, piece.last ? FAR : piece.len)) / cell; }
      else {
        const p = dot(3), q = dot(6), r = dot(9);
        if (piece.kind === 1) { round = Math.max(3, Math.round(6.2832 * (D[o + 12] + D[o + 14]) / 2 / cell)); u = atan2Deg(r, p) / 360 * round; v = q / cell; }
        else { const fx = Math.abs(nx * D[o + 3] + ny * D[o + 4] + nz * D[o + 5]), fy = Math.abs(nx * D[o + 6] + ny * D[o + 7] + nz * D[o + 8]), fz = Math.abs(nx * D[o + 9] + ny * D[o + 10] + nz * D[o + 11]); [u, v] = (fz >= fx && fz >= fy ? [p, q] : fx >= fy ? [q, r] : [p, r]).map(w => w / cell); }
      }
      if (pattern.type === 'cells') cells[i] = patchOf(...(piece.kind === 0 ? [dot(9), dot(12), piece.along + dot(3) / (piece.len || 1)] : [dot(3), dot(6), dot(9)]).map(w => w / cell));
      else if (pattern.type === 'fur') web[i] = strand(u, v, round, cell) * pattern.steps;
      else cells[i] = cellOf(pattern.type, u, v, round);
    }
  }
  for (let i = 0; i < area; i++) if (cells[i]) {
    const { pattern } = kinds[i], differs = j => cells[j] && cells[j] !== cells[i] && kinds[j] === kinds[i] && owner[j] === owner[i];
    if ((i + W < area && differs(i + W)) || (pattern.type !== 'plates' && i % W < W - 1 && differs(i + 1))) web[i] = -pattern.steps;
    else if (pattern.type === 'plates' && i >= W && differs(i - W)) web[i] = 1;
  }
  // Sheets: lit from either side, brightest beside the rib they hang from and darkest where they sag between two.
  const skins = new Map(model.sheets.map((sheet, i) => [sheet, model.groups.size + i]));
  for (const [sheet, panel, a, b, d] of triangles) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], long = length3(...n) || 1, face = Math.abs(n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / long, way = n.map(v => v / long);
    cover(a, b, d, 0, 0, W - 1, H - 1, (x, y, z, p, q) => {
      const i = y * W + x;
      if (z <= depth[i]) return;
      depth[i] = z; owner[i] = skins.get(sheet); kinds[i] = sheet.material; value[i] = -1;
      web[i] = [sheet, panel, a[3] + p * (b[3] - a[3]) + q * (d[3] - a[3]), a[4] + p * (b[4] - a[4]) + q * (d[4] - a[4]), face, way];
    });
  }
  for (let i = 0; i < area; i++) if (Array.isArray(web[i])) {
    const [sheet, , along, over, face, way] = web[i], x = i % W, y = Math.floor(i / W), material = kinds[i], first = 1 - over;
    report.mass(sheet.name, x, y); web[i] = 0;
    if (material.glow) { value[i] = 1; continue; }
    const open = reaches(x + .5 + L[0] * unit, y + .5 + L[1] * unit, depth[i] + L[2] * unit);
    value[i] = .12 + .34 * face * (.45 + .55 * open) + .3 * first * Math.sqrt(first) + .16 * along - .12 * 4 * over * first + sheet.tone;
    if (lamps.length) value[i] += glowing(x + .5, y + .5, depth[i], ...way, true);
    if (material.pattern?.type === 'veins' && along > .28 && along < .94) for (const [at, curl] of [[.3, .12], [.55, -.1], [.78, .08]]) if (Math.abs(over - at - curl * (along - .5) * (along - .5) * 4) < .017 / along * Math.max(1, unit)) web[i] = -material.pattern.steps;
  }
  // Colours, and then a tidy: a pixel alone in its colour takes the one most of its neighbours on that surface have.
  const band = new Uint8Array(area);
  for (let i = 0; i < area; i++) if (kinds[i]) { const { levels } = kinds[i]; let k = 0; while (k < levels.length && value[i] > levels[k]) k++; band[i] = k; }
  const near = [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1];
  for (let pass = 0; pass < 2; pass++) {
    const old = band.slice();
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (!kinds[i]) continue;
      let alike = 0, count = 0;
      const votes = new Uint8Array(16);
      for (const k of near) if (kinds[i + k] === kinds[i]) { count++; votes[old[i + k]]++; if (old[i + k] === old[i]) alike++; }
      if (alike <= 1 && count > 4) { let best = old[i]; for (let k = 0; k < 16; k++) if (votes[k] > votes[best]) best = k; band[i] = best; }
    }
  }
  for (let i = 0; i < area; i++) if (kinds[i]) codes[i] = kinds[i].codes[clamp(band[i] + (web[i] || 0), 0, kinds[i].codes.length - 1)];

  // Marks, in the order they are written: each pixel shows unless something of the figure stands in front of its point.
  for (const mark of model.marks) {
    if ((mark.headings && !mark.headings.has(step.heading)) || !isDuring(mark, step)) continue;
    const m = posed.ride(mark.carrier), spots = mark.points.map(p => seen.place(move(m, p))), reach = mark.reach * seen.scale;
    const dab = (x, y, z, code) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const i = y * W + x;
      if (depth[i] > z + reach || (mark.clip !== undefined && owner[i] !== mark.clip)) return;
      if (mark.shift !== undefined) { if (!kinds[i]) return; const { codes: ramp } = kinds[i], k = ramp.indexOf(codes[i]); if (k < 0) return; codes[i] = ramp[clamp(k + mark.shift, 0, ramp.length - 1)]; }
      else { codes[i] = code; if (!kinds[i]) painted[i] = 1; }
      report.mark(mark.index);
    };
    // A shift moves each pixel once, however often the mark's lines cross it.
    const once = new Set(), put = (x, y, z, code) => { const i = y * 65536 + x; if (!once.has(i)) { once.add(i); dab(x, y, z, code); } };
    if (mark.kind === 'path') {
      for (let k = 0; k < spots.length - 1; k++) { const [a, b] = [spots[k], spots[k + 1]], n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])))); for (let j = 0; j <= n; j++) put(Math.floor(a[0] + (b[0] - a[0]) * j / n), Math.floor(a[1] + (b[1] - a[1]) * j / n), a[2] + (b[2] - a[2]) * j / n, mark.color); }
      continue;
    }
    const [x, y, z] = [Math.floor(spots[0][0]), Math.floor(spots[0][1]), spots[0][2]];
    // The point itself must be in view: an eye on the far side of a head stays there.
    if (x >= 0 && y >= 0 && x < W && y < H && depth[y * W + x] > z + reach) continue;
    // Pixels drawn for one heading lie flat on the model there, so they narrow as it turns away and are gone side on.
    const away = mark.drawn === undefined ? 0 : step.heading - mark.drawn, k = cosDeg(away), slope = sinDeg(away) * cosDeg(model.pitch);
    if (k < .2) continue;
    const shrink = u => Math.round(u * k);
    if (mark.kind === 'rows') {
      const from = shrink(-mark.anchor[0]), to = shrink(mark.rows[0].length - 1 - mark.anchor[0]);
      mark.rows.forEach((row, v) => { for (let u = from; u <= to; u++) { const c = Math.round(u / k) + mark.anchor[0]; if (c >= 0 && c < row.length && row[c] !== '.' && row[c] !== ' ') put(x + u, y + v - mark.anchor[1], z + u / k * slope, row.charCodeAt(c)); } });
    } else {
      const flat = mark.pixels.map(([u, v]) => [shrink(u), v]), deep = u => z + u / k * slope;
      if (mark.kind === 'polygon') polygonSpans(flat, true, () => {}, (row, a, b) => { for (let u = a; u <= b; u++) put(x + u, y + row, deep(u), mark.color); });
      else flat.forEach(([u, v], n) => { const [e, f] = flat[Math.min(n + 1, flat.length - 1)]; if (n < flat.length - 1 || !n) traceLine(u, v, e, f, (a, b) => put(x + a, y + b, deep(a), mark.color)); });
    }
  }

  // Lines: round the whole figure, and on the farther side wherever one part passes in front of another.
  const flat = codes.slice(), steep = 3.2 * unit, solid = i => kinds[i] !== undefined || painted[i];
  // One part seen along its length falls away steeply without a break: how fast it does on either side of a step says so.
  const runs = (i, x, y, sign) => { if (x < 0 || y < 0 || x >= W || y >= H) return 0; const j = y * W + x; return owner[j] === owner[i] ? Math.max(0, sign * (depth[j] - depth[i])) : 0; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (painted[i]) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const j = Y * W + X;
      if (!kinds[i]) { if (model.outline !== null && solid(j)) { flat[i] = model.outline; break; } continue; }
      if (!kinds[j] || codes[i] !== kinds[i].codes[clamp(band[i] + (web[i] || 0), 0, kinds[i].codes.length - 1)]) continue;
      const gap = depth[j] - depth[i], skin = owner[i] >= model.groups.size && owner[j] >= model.groups.size;
      if (gap > (skin ? 2 : 1) * steep && (owner[i] !== owner[j] || gap > 7 * unit + 2 * Math.max(runs(j, X + dx, Y + dy, 1), runs(i, x - dx, y - dy, -1)))) { flat[i] = kinds[i].edge; break; }
    }
  }
  budget.spent += measured - spent;
  for (let i = 0; i < area; i++) if (flat[i] !== 46) report.any(i % W, Math.floor(i / W));
  return Array.from({ length: H }, (_, y) => String.fromCharCode(...flat.subarray(y * W, y * W + W)));
}

// The figure's height or width at rest, whichever is more, in units: what the shading's distances are measured by.
function extent(model) {
  const lo = [FAR, FAR, FAR], hi = [-FAR, -FAR, -FAR], add = (p, r) => p.forEach((v, i) => { lo[i] = Math.min(lo[i], v - r); hi[i] = Math.max(hi[i], v + r); });
  for (const mass of model.masses) if (mass.points) for (const [x, y, z, r] of mass.points) add([x, y, z], r); else add(mass.at, Math.max(...mass.size) / (mass.kind === 'box' ? 2 : 1));
  for (const { ribs } of model.sheets) for (const { points } of ribs) for (const p of points) add(p, 0);
  return Math.max(...hi.map((v, i) => v - lo[i]));
}

// `work` lowers the limit on measurements, for a caller with less time.
export function compileSculpt(source, { work = SCULPT_WORK } = {}) {
  const model = readModel(source), { width, height, headings, clips, directions, duration } = model;
  const variants = clipVariants(clips, directions, 'sculpt.animations'), animated = variants.reduce((sum, { clip }) => sum + clip.count, 0), total = headings.length + animated;
  if (total > 256) fail('sculpt.animations', `${headings.length} headings and ${animated} frames of animations are ${total} frames; a recipe holds 256, so give an animation fewer headings (its own headings) or frames`);
  const large = frameTotalProblem(total, width, height);
  if (large) fail('sculpt', large);
  const plan = headings.map(heading => ({ name: `heading-${heading}`, duration, heading }));
  for (const { clip, heading, name } of variants) for (let frame = 0; frame < clip.count; frame++) plan.push({ name: `${name}-${frame}`, duration: clip.durations[frame], heading, clip, frame });
  const budget = { spent: 0, most: work }, unit = clamp(extent(model) * model.scale / 140, .3, 8), seenMasses = new Map(), seenMarks = new Set(), touched = new Map(), warnings = [];
  const spots = {};
  const frames = plan.map((step, index) => {
    const posed = pose(model, step.clip ? step : null), seen = view(model, step.heading, model.scale, model.origin);
    const rows = draw(model, posed, seen, unit, step, budget, {
      mass(name, x, y) { const box = seenMasses.get(name); if (!box) seenMasses.set(name, { frame: index, box: [x, y, x, y], pixels: 1 }); else if (box.frame === index) { box.box = [Math.min(box.box[0], x), Math.min(box.box[1], y), Math.max(box.box[2], x), Math.max(box.box[3], y)]; box.pixels++; } },
      mark: i => seenMarks.add(i),
      any(x, y) { for (const [side, at] of [['left', !x], ['top', !y], ['right', x === width - 1], ['bottom', y === height - 1]]) if (at) { if (!touched.has(side)) touched.set(side, new Set()); touched.get(side).add(step.name); } }
    });
    // Joints are named points of each frame, so a scene can hang fire at a mouth or a hat on a head.
    const points = {};
    for (const node of model.order) if (node.what === 'a joint') { const [x, y] = seen.place(move(posed.placed.get(node.name).tip, node.at)); if (Math.abs(x) <= 4096 && Math.abs(y) <= 4096) points[node.name] = [Math.floor(x), Math.floor(y)]; }
    if (!index) for (const node of model.order) spots[node.name] = seen.place(node.at).slice(0, 2).map(Math.floor);
    return { name: step.name, duration: step.duration, ...(Object.keys(points).length && { points }), ops: [{ op: 'grid', rows }] };
  });
  const cut = plan.map(step => step.name).filter(name => [...touched.values()].some(names => names.has(name)));
  if (touched.size) warnings.push(`sculpt: the figure reaches the ${['left', 'top', 'right', 'bottom'].filter(side => touched.has(side)).join(', ')} edge of the canvas in ${cut.length === 1 ? cut[0] : `${cut.length} frames, first ${cut[0]},`} and may be cut off; enlarge width or height, move origin or lower scale.`);
  const hidden = [...model.masses, ...model.sheets].map(part => part.name).filter(name => !seenMasses.has(name));
  if (hidden.length) warnings.push(`sculpt: never seen at any heading or frame: ${hidden.slice(0, 12).join(', ')}${hidden.length > 12 ? ` and ${hidden.length - 12} more` : ''}.`);
  const lost = model.marks.filter(mark => !mark.name.endsWith(MIRROR) && !seenMarks.has(mark.index)).map(mark => mark.name);
  if (lost.length) warnings.push(`sculpt: these marks draw nothing: ${lost.slice(0, 12).join(', ')}. Their point is hidden behind the figure or outside the canvas; move at toward the surface, raise reach, or check clip and headings.`);

  const animations = { turn: { frames: headings.map(heading => `heading-${heading}`), loop: true } };
  let at = headings.length;
  for (const { clip, name } of variants) { animations[name] = { frames: frames.slice(at, at + clip.count).map(f => f.name), loop: clip.loop }; at += clip.count; }
  const flatten = sinDeg(model.pitch), toward = heading => facingOnScreen([cosDeg(heading), sinDeg(heading)], flatten);
  const lookup = { frames: Object.fromEntries(headings.map(heading => [heading, `heading-${heading}`])),
    ...(clips.length && { animations: Object.fromEntries(clips.map(clip => [clip.name, Object.fromEntries(clip.headings.map(heading => [heading, `${clip.name}-${directions.get(heading) ?? heading}`]))])) }),
    toward: Object.fromEntries([...new Set(plan.map(step => step.heading))].map(heading => [heading, toward(heading)])) };
  // Materials whose colours no other shares are the recipe's ramps, so a scene's shadows move along them.
  const ramps = [], used = new Set();
  for (const { colors } of model.materials.values()) if (colors.length > 1 && new Set(colors).size === colors.length && !colors.some(key => used.has(key))) { colors.forEach(key => used.add(key)); ramps.push(colors); }
  const recipe = { version: 1, name: source.name, width, height, anchor: model.origin.map(Math.round), palette: source.palette, ...(ramps.length && { ramps }), frames, animations, headings: lookup };
  renderProject(recipe);
  const metadata = { format: 'pixelforge-sculpt-metadata', version: 1, headings,
    ...(clips.length && { animations: Object.fromEntries(clips.map(clip => [clip.name, { frames: clip.count, loop: clip.loop, headings: clip.headings }])) }),
    ...(directions.size && { directions: source.directions }),
    // Where each mass is seen in the first frame it shows in, as [x, y, width, height], to place marks by.
    masses: Object.fromEntries([...seenMasses].map(([name, { frame, box, pixels }]) => [name, { ...(frame && { frame: plan[frame].name }), box: [box[0], box[1], box[2] - box[0] + 1, box[3] - box[1] + 1], pixels }])), points: spots, measurements: budget.spent };
  return JSON.parse(JSON.stringify({ recipe, metadata, warnings }));
}
