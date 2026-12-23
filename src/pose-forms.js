// Posed figures painted from shapes: what a part of a pixelforge-poses source looks like when it has `shapes`.
//
// A part's shapes are those of the `forms` operation (src/forms.js), given about the part's own joint: for a bone, x
// runs along it from its start and y across it; for a mass, from its centre; for a part of shapes alone, x right and y
// down from its anchor before it is turned. The pose compiler still solves the joints. Here every part of a pose is set
// on the canvas at its angle and the whole figure is painted in one go, so one light falls on it at every angle, an arm
// shades the chest it crosses, and one outline goes round it.
//
// What must stay true: a source without shapes is untouched; a bone or mass with none of its own is drawn as a plain
// limb or ellipse; a part's `lamps` stand where the part does and light whatever is near them, and an instance's `curl`
// bends its part; a grid part of a painted figure is stamped over the painting, and the painted parts listed after it
// are laid over it again where they cross it, so the list is back to front for every part; a mirrored pose is its
// source's picture flipped. Browser-compatible, and deterministic as forms.js is.
import { parseColor, fail, isObject, object } from './recipe.js';
import { paintForms, readLamps, settled as settledAt, spotsOf } from './forms.js';
import { atan2Deg, cosDeg, sinDeg } from './craft.js';

// Room round the canvas, so a figure that leaves it is counted as clipped rather than cut off unsaid.
const ROOM = 24;

const brightnessOf = palette => {
  const seen = new Map();
  return key => {
    if (!seen.has(key)) { const [r, g, b] = parseColor(key, palette, 'poses.palette'); seen.set(key, (r * 3 + g * 6 + b) / 2550); }
    return seen.get(key);
  };
};
const crop = (cells, width, height) => {
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  cells.forEach((key, i) => { if (key !== null) { const x = i % width, y = Math.floor(i / width); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } });
  if (x1 < 0) return { x: 0, y: 0, rows: ['.'] };
  return { x: x0, y: y0, rows: Array.from({ length: y1 - y0 + 1 }, (_, y) => cells.slice((y + y0) * width + x0, (y + y0) * width + x1 + 1).map(key => key ?? '.').join('')) };
};
const rampsOf = source => (Array.isArray(source.ramps) ? source.ramps : []).filter(Array.isArray);

// A part's shapes painted alone, unturned: what a motion template measures it by, and where its mistakes are found.
const alone = new WeakMap();
function drawAlone(shapes, path, source) {
  if (!Array.isArray(shapes) || !shapes.length) fail(`${path}.shapes`, 'expected a list of shapes, back to front');
  const palette = isObject(source.palette) ? source.palette : {}, known = alone.get(shapes);
  if (known?.palette === source.palette && known.ramps === source.ramps) return known.drawn;
  let far = 0;
  shapes.forEach((shape, i) => {
    if (shape?.color !== undefined && (typeof shape.color !== 'string' || shape.color.length !== 1 || !Object.hasOwn(palette, shape.color))) fail(`${path}.shapes[${i}].color`, 'expected a one-character palette key');
    const list = spotsOf(shape);
    if (shape?.rows !== undefined) for (const key of new Set([shape.rows].flat().join(''))) if (key !== '.' && key !== ' ' && !Object.hasOwn(palette, key)) fail(`${path}.shapes[${i}].rows`, `"${key}" is not a palette key`);
    for (const p of Array.isArray(list) ? list : []) if (Array.isArray(p)) far = Math.max(far, ...p.slice(0, 2).map(n => Math.abs(Number(n) || 0) + Math.max(0, ...p.slice(2).map(r => Number(r) || 0)) + Math.abs(2 * (Number(shape.mirror) || 0))));
  });
  if (far > 120) fail(`${path}.shapes`, 'a part reaches at most 120 pixels from its joint; coordinates count from there, not from the canvas corner');
  const reach = Math.ceil(far * 1.3) + 3, side = reach * 2 + 1;
  const { cells } = paintForms({ shapes }, { path, width: side, height: side, ramps: rampsOf(source), brightness: brightnessOf(palette), fail, object, placed: shapes.map((_, i) => ({ at: [reach, reach], path: `${path}.shapes[${i}]` })) });
  const { x, y, rows } = crop(cells, side, side), drawn = { rows, at: [reach - x, reach - y] };
  alone.set(shapes, { palette: source.palette, ramps: source.ramps, drawn });
  return drawn;
}

// `like` copies another part's definition, and a part of shapes alone gets the rows it is measured by. Already done
// (rows beside shapes, as an expanded source has them), it is left as it is.
export function shapedParts(source) {
  if (!isObject(source?.parts) || !Object.values(source.parts).some(part => part?.shapes !== undefined || part?.like !== undefined)) return source;
  const parts = {};
  for (const [name, written] of Object.entries(source.parts)) {
    const path = `poses.parts.${name}`;
    let part = written;
    if (part?.like !== undefined) {
      const { like, ...own } = part, base = source.parts[like];
      if (typeof like !== 'string' || !Object.hasOwn(source.parts, like) || like === name || base?.like !== undefined) fail(`${path}.like`, 'expected the name of another part, one that is not itself like a third');
      part = { ...base, ...own };
    }
    if (part?.tone !== undefined && (!Number.isInteger(part.tone) || Math.abs(part.tone) > 8)) fail(`${path}.tone`, 'expected whole steps along the ramps from -8 to 8: -1 for a far limb');
    if (part?.lamps !== undefined) readLamps(part.lamps, `${path}.lamps`, { fail, object });
    if (part?.shapes !== undefined) {
      const { rows, at } = drawAlone(part.shapes, path, source);
      if (part.views !== undefined) fail(`${path}.views`, 'views belong to grid parts; shapes are painted afresh at every angle');
      if (part.bone === undefined && part.mass === undefined && part.rows === undefined) {
        if (part.anchor !== undefined) fail(`${path}.anchor`, 'shapes are given about the anchor: their [0, 0] is it');
        const move = p => Array.isArray(p) && p.length === 2 ? [p[0] + at[0], p[1] + at[1]] : p;
        part = { ...part, rows, anchor: at, ...(isObject(part.points) && { points: Object.fromEntries(Object.entries(part.points).map(([key, p]) => [key, move(p)])) }) };
      }
    }
    parts[name] = part;
  }
  return { ...source, parts };
}

// Parts whose rows are neither drawn (their shapes are) nor of the outline their shapes give: an edit that changes
// nothing. Only the outline is compared, since a source expanded by an older engine holds rows of another shading.
const outline = rows => rows.join('\n').replace(/[^.\n]/g, '#');
export const unusedRows = source => Object.entries(source.parts).filter(([name, part]) => part.shapes && Array.isArray(part.rows) && outline(part.rows) !== outline(drawAlone(part.shapes, `poses.parts.${name}`, source).rows)).map(([name]) => name);

// How wide a bone's shapes are across it, by their points: what its `swell` is a share of.
const widths = new WeakMap();
const acrossOf = shapes => {
  if (!widths.has(shapes)) {
    let low = 0, high = 0;
    for (const shape of shapes) for (const [, y, r = 0, ry = r] of spotsOf(shape)) { low = Math.min(low, y - ry); high = Math.max(high, y + ry); }
    widths.set(shapes, Math.max(1, high - low));
  }
  return widths.get(shapes);
};
// How far a part's shapes reach from its joint, by their points: where its `curl` is whole.
const farOf = shapes => Math.max(1, ...shapes.flatMap(shape => spotsOf(shape).map(([x, y]) => Math.sqrt(x * x + y * y))));

// What a bone or mass without shapes of its own looks like.
function plainShapes(part, ramps) {
  const shape = part.bone ?? part.mass, color = ramps[shape.ramp][shape.base];
  if (part.bone) {
    const { length, width } = shape, last = width.length - 1;
    return [{ limb: width.map((w, i) => [length * i / last, 0, Math.max(0, w / 2 - 0.25)]), curve: false, color }];
  }
  const [w, h] = shape.size, rx = w / 2 - 0.25;
  if (!shape.flat) return [{ ellipse: [0, 0, rx, h / 2 - 0.25], color }];
  return [{ points: [[-rx, 0], [-rx, 0], [-rx * 0.75, -h * 0.66], [0, -h + 0.5], [rx * 0.75, -h * 0.66], [rx, 0], [rx, 0]], curve: true, color }];
}

// Replaces each frame's parts with one layer, `figure`, holding the painted whole.
export function paintFigure(source, frames, poses, symbols, turns) {
  const { width, height } = source, palette = source.palette ?? {}, ramps = rampsOf(source), brightness = brightnessOf(palette), W = width + 2 * ROOM, H = height + 2 * ROOM;
  if (source.outline !== undefined && source.outline !== false && source.outline !== 'self' && (typeof source.outline !== 'string' || source.outline.length !== 1 || !Object.hasOwn(palette, source.outline))) fail('poses.outline', 'expected "self" (each material\'s own dark), a one-character palette key, or false');
  const light = source.light === undefined ? undefined : [0.8 * cosDeg(source.light), 0.8 * sinDeg(source.light), 0.8];
  const plain = new Map(), pictures = new Map(), stamps = new Map(), settled = new Map();
  const picture = rows => {
    const key = rows.join('\n');
    if (!pictures.has(key)) {
      const symbol = `figure-${pictures.size}`;
      if (Object.hasOwn(source.parts, symbol)) fail(`poses.parts.${symbol}`, 'the painted figure needs this name; rename the part');
      symbols[symbol] = rows; pictures.set(key, symbol);
    }
    return pictures.get(key);
  };
  const flipped = (stamp, origin) => ({ op: 'stamp', symbol: stamp.symbol, x: 2 * origin - stamp.x - symbols[stamp.symbol][0].length, y: stamp.y, ...(!stamp.flipX && { flipX: true }) });
  // How a placed part stands, and how it does in the rest pose, or in the first pose that has it.
  const reachOf = at => at.joints.end.map((v, axis) => v - at.joints.start[axis]), longOf = at => { const [dx, dy] = reachOf(at); return Math.sqrt(dx * dx + dy * dy); };
  const angleOf = (at, part) => { if (!part.bone || !longOf(at)) return at.rotate ?? 0; const [dx, dy] = reachOf(at); return atan2Deg(dy, dx) + (at.flipX === true ? 180 : 0); };
  const resting = new Map(), stood = (name, part) => {
    if (!resting.has(name)) { const at = [poses[source.rig?.rest], ...Object.values(poses)].find(pose => pose?.placed?.[name])?.placed[name]; resting.set(name, at ? { angle: angleOf(at, part), flipX: at.flipX === true } : {}); }
    return resting.get(name);
  };
  frames.forEach((frame, index) => {
    const pose = source.poses[index], overlays = frame.layers.filter(layer => source.parts[poses[frame.name].placed[layer.name].definition].shapes === undefined && source.parts[poses[frame.name].placed[layer.name].definition].rows);
    const from = pose.mirror !== undefined && !pose.relight ? stamps.get(pose.mirror) : undefined;
    let stamp, covers = new Map();
    if (from) {
      const origin = poses[frame.name].origin[0];
      stamp = flipped(from.stamp, origin);
      covers = new Map([...from.covers].map(([name, cover]) => [name, flipped(cover, origin)]));
    } else {
      const shapes = [], placed = [], lamps = [], depths = [], groups = new Map(), attached = new Map((poses[frame.name].inputs?.parts ?? []).map(part => [part.name, part.attach]));
      const shine = (part, where) => { for (const lamp of part.lamps ?? []) { const [x, y] = settledAt(where, lamp.x, lamp.y); lamps.push({ ...lamp, x: x + ROOM, y: y + ROOM }); } };
      for (const [depth, layer] of frame.layers.entries()) {
        const at = poses[frame.name].placed[layer.name], part = source.parts[at.definition];
        if (!part.shapes && part.rows) { shine(part, { at: at.anchor, angle: at.rotate ?? 0, flipX: at.flipX === true }); continue; }
        const parent = attached.get(layer.name), host = parent && source.parts[poses[frame.name].placed[parent.part].definition], continues = Boolean(part.bone && host?.bone && host.points?.[parent.point] === 'end');
        const group = continues ? root(attached, parent.part, source, poses[frame.name].placed) : layer.name;
        groups.set(layer.name, group);
        let where = { at: at.anchor, angle: at.rotate ?? 0, flipX: at.flipX === true, stretch: [1, 1], ...(at.curl && { curl: at.curl, far: farOf(part.shapes ?? plainShapes(part, ramps)) }) };
        if (part.shapes?.some(shape => shape.rows)) where.stood = stood(layer.name, part);
        if (part.bone) {
          // From joint to joint as they were placed, so neighbours always meet.
          const long = longOf(at);
          if (long) where = { ...where, at: at.joints.start, angle: angleOf(at, part), stretch: [long / part.bone.length, 1] };
          if (at.swell) where.swell = { by: at.swell / acrossOf(part.shapes), full: part.bone.length / 2 };
        } else if (part.mass) where.stretch = [1 / (at.squash ?? 1), at.squash ?? 1];
        shine(part, where);
        if (!part.shapes && !plain.has(at.definition)) plain.set(at.definition, plainShapes(part, ramps));
        (part.shapes ?? plain.get(at.definition)).forEach((shape, i) => {
          shapes.push(shape); depths.push(depth);
          placed.push({ ...where, at: where.at.map(v => v + ROOM), group: `limb ${group}`, socket: continues, scope: layer.name, tone: part.tone, path: `poses.parts.${at.definition}.shapes[${i}]` });
        });
      }
      // A group of one is no limb: its shapes shade and part from one another as those of any drawing do.
      const sizes = new Map();
      for (const group of groups.values()) sizes.set(`limb ${group}`, (sizes.get(`limb ${group}`) ?? 0) + 1);
      for (const one of placed) if (sizes.get(one.group) < 2) delete one.group;
      if (shapes.length) {
        const { cells, from: shapeAt } = paintForms({ shapes, ...(lamps.length && { lamps }), ...(light && { light }), ...(source.outline !== undefined && { outline: source.outline }) }, { path: `poses.poses (${frame.name})`, width: W, height: H, ramps, brightness, fail, object, placed, settled });
        const { x, y, rows } = crop(cells, W, H);
        stamp = { op: 'stamp', symbol: picture(rows), x: x - ROOM, y: y - ROOM };
        // Where a painted part listed after a grid part crosses it, the painting shows again. A line of the outline
        // belongs to the nearest part it goes round.
        const depthAt = i => { const shape = shapeAt(i); return shape < 0 ? -1 : depths[shape]; };
        const nearest = i => { const own = depthAt(i); return own >= 0 ? own : Math.max(depthAt(i - 1), depthAt(i + 1), depthAt(i - W), depthAt(i + W)); };
        for (const layer of overlays) {
          const { symbol, x: left, y: top, flipX } = layer.ops[0], grid = symbols[symbol], depth = frame.layers.indexOf(layer), over = new Array(W * H).fill(null);
          let any = false;
          grid.forEach((row, v) => { for (let u = 0; u < row.length; u++) {
            const X = left + u + ROOM, Y = top + v + ROOM, i = Y * W + X;
            if ('. '.includes(row[flipX ? row.length - 1 - u : u]) || X < 1 || Y < 1 || X >= W - 1 || Y >= H - 1 || cells[i] === null || nearest(i) <= depth) continue;
            over[i] = cells[i]; any = true;
          } });
          if (any) { const part = crop(over, W, H); covers.set(layer.name, { op: 'stamp', symbol: picture(part.rows), x: part.x - ROOM, y: part.y - ROOM }); }
        }
      }
    }
    if (stamp) stamps.set(frame.name, { stamp, covers });
    frame.layers = [...(stamp ? [{ name: 'figure', ops: [stamp] }] : []), ...overlays.flatMap((layer, k) => covers.has(layer.name) ? [layer, { name: `figure-over-${k}`, ops: [covers.get(layer.name)] }] : [layer])];
  });
  // A turned symbol is written as a turn of the part it came from, so that part stays while a turned one is drawn.
  const drawn = new Set(frames.flatMap(frame => frame.layers.map(layer => layer.ops[0].symbol)));
  for (const name of [...drawn]) if (turns.has(name)) drawn.add(turns.get(name).source);
  for (const name of Object.keys(symbols)) if (!pictures.size || !drawn.has(name)) delete symbols[name];
}
// The first bone of the limb a bone belongs to.
function root(attached, name, source, placed) {
  for (;;) {
    const parent = attached.get(name), host = parent && source.parts[placed[parent.part].definition];
    if (!source.parts[placed[name].definition].bone || !host?.bone || host.points?.[parent.point] !== 'end') return name;
    name = parent.part;
  }
}
