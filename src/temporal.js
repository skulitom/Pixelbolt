// Motion is measured at playback occurrences, never in declaration order. Resolve fractional
// placements into ordinary integer drawing instructions before rasterization. Keep shared,
// held and turnaround poses fixed. No mutable state survives a render or depends on seek order.
const positions = new Set(['pixel', 'line', 'polygon', 'rect', 'ellipse', 'grid', 'stamp', 'copy']);
const editable = new Set(['pixel', 'line', 'polygon', 'rect', 'ellipse']);

// A frame reused with different neighbours has no unique correction. A duration change
// may be a deliberate accent. Keep such frames as endpoints, just like a non-looping cut.
function neighbours(frames, animations) {
  const links = new Map();
  for (const [animation, clip] of Object.entries(animations)) {
    const seq = clip.frames, n = seq.length;
    for (const [t, i] of seq.entries()) {
      const left = seq[t - 1] ?? (clip.loop ? seq[n - 1] : undefined);
      const right = seq[t + 1] ?? (clip.loop ? seq[0] : undefined);
      const duration = j => frames[j]?.duration ?? 100;
      const old = links.get(i);
      if (left === undefined || right === undefined || i === left || i === right || left === right ||
          duration(i) !== duration(left) || duration(i) !== duration(right) ||
          (links.has(i) && (old?.left !== left || old?.right !== right))) links.set(i, null);
      else links.set(i, { left, right, animation, position: t + 1 });
    }
  }
  return links;
}

function coordinate(value, path, fail) {
  if (!Number.isFinite(value) || Math.abs(value) > 4096) fail(path, 'expected a coordinate from -4096 to 4096');
  return value;
}

function pair(point, path, fail) {
  if (!Array.isArray(point) || point.length !== 2) fail(path, 'expected [x, y]');
  return point.map((v, i) => coordinate(v, `${path}[${i}]`, fail));
}

// Retain the fractional remainder after translating the layer. A polygon's own x/y is
// another transform, so each vertex gets that remainder too. Never round a width or a crop.
function snapDrawing(ops, shift, path, fail) {
  if (!Array.isArray(ops) || ops.length > 2048) return;
  for (const [i, op] of ops.entries()) {
    if (!positions.has(op?.op)) continue;
    const p = `${path}[${i}]`;
    for (const [axis, k] of ['x','y'].entries()) {
      const offset = shift[axis] - Math.round(shift[axis]);
      const value = coordinate(op[k] === undefined ? 0 : op[k], `${p}.${k}`, fail) + offset;
      const base = Math.round(value);
      if (op[k] !== undefined || base) op[k] = base;
      if (op.op === 'line') op[k+'2'] = Math.round(coordinate(op[k+'2'], `${p}.${k}2`, fail) + offset);
      if (op.op === 'polygon' && Array.isArray(op.points) && op.points.length <= 256) {
        for (const [j, pt] of op.points.entries()) {
          const place = `${p}.points[${j}]`;
          if (!Array.isArray(pt) || pt.length !== 2) fail(place, 'expected [x, y]');
          pt[axis] = Math.round(coordinate(pt[axis], place, fail) + value) - base;
        }
      }
    }
  }
}

export function snapFrame(frame, index, fail, residuals = new Map()) {
  // Copy only mutable geometry. The same source op, layer or point can legitimately
  // occur twice with different transforms. Each use needs its own pixel decision.
  const copyOps = ops => ops.map(op => {
    if (!positions.has(op?.op)) return op;
    return op.op === 'polygon' && Array.isArray(op.points) && op.points.length <= 256
      ? { ...op, points: op.points.map(p => Array.isArray(p) && p.length === 2 ? p.slice() : p) }
      : { ...op };
  });
  frame = { ...frame };
  if (frame.ops) frame.ops = copyOps(frame.ops);
  if (frame.layers) frame.layers = frame.layers.map(l => ({ ...l, ...(l.ops && { ops: copyOps(l.ops) }) }));
  const path = `project.frames[${index}]`, groups = new Map();
  for (const key of ['groups','points']) {
    if (frame[key] === undefined) continue;
    frame[key] = { ...frame[key] };
    for (const [name, value] of Object.entries(frame[key])) {
      const raw = pair(value, `${path}.${key}.${name}`, fail);
      if (key === 'groups') groups.set(name, raw);
      frame[key][name] = raw.map(Math.round);
    }
  }
  snapDrawing(frame.ops, [0,0], path+'.ops', fail);
  if (!frame.layers) return frame;
  for (const [i, layer] of frame.layers.entries()) {
    if (!layer || typeof layer !== 'object') continue;
    const p = `${path}.layers[${i}]`, group = groups.get(layer.group) ?? [0,0];
    const shift = ['x','y'].map((k,a) => {
      const value = coordinate(layer[k] === undefined ? 0 : layer[k], `${p}.${k}`, fail) + group[a];
      if (layer[k] !== undefined) layer[k] = Math.round(value) - Math.round(group[a]);
      return value;
    });
    if (layer.part !== undefined) residuals.set(layer, shift.map(v => v - Math.round(v)));
    // Part operations are in canvas space. Only the part itself uses the layer offset.
    snapDrawing(layer.ops, layer.part === undefined ? shift : [0,0], p+'.ops', fail);
  }
  return frame;
}

function layersOf(frame) {
  const layers = new Map();
  if (Array.isArray(frame.layers) && frame.layers.length <= 64) for (const layer of frame.layers) {
    if (typeof layer?.name !== 'string') continue;
    layers.set(layer.name, layers.has(layer.name) || layer.visible === false || layer.opacity === 0 ? null : layer);
  }
  return layers;
}

const reversal = (a,b,c) => a === c && Math.abs(a-b) === 1;
function review(spec, links, layers, adjust, rows) {
  const report = { before: 0, reversals: 0, adjusted: 0, examples: [] };
  // Only edit a repeated one-pixel backtrack. A single up/down gesture, a key,
  // or a detail blinking for one exposure is evidence for inspection, not permission to erase it.
  // Resolve competing edits in a fixed order. Reversing a clip or choosing a
  // different starting entry for the same loop must give the same cels.
  const order = [...links].sort(([a],[b]) => a-b);
  function scan(pass, strong = false) {
    for (const [i, link] of pass === 'adjust' ? order : links) {
      if (!link) continue;
      const { left, right, animation, position } = link;
      const ids = [links.get(left)?.left, left, i, right, links.get(right)?.right];
      const frames = ids.map(j => spec.frames[j]), frame = frames[2];
      const safe = pass === 'adjust' && new Set(ids).size === 5 && !ids.includes(undefined);
      function track(label, feature, series, change, layer) {
        if (!series[1] || !series[2] || !series[3]) return;
        for (let axis = 0; axis < 2; axis++) {
          const [a,b,c,d,e] = series.map(p => p?.[axis]);
          if (!reversal(b,c,d)) continue;
          if (pass === 'adjust') {
            if (!safe || !change || !(a === c || e === c)) continue;
            if (strong && !(a === c && e === c)) continue;
            if (Object.values(frame.points ?? {}).some(p => p[0] === series[2][0] && p[1] === series[2][1])) continue;
            // Stop at clip boundaries. Both the old and replacement value already occur
            // on this trajectory. Never create another unit reversal next to the edit.
            if (a === undefined || e === undefined) continue;
            if (change(axis, b-c)) report.adjusted++;
          } else {
            report[pass]++;
            if (pass !== 'reversals') continue;
            if (layer) rows[i].set(layer, (rows[i].get(layer) ?? 0) + 1);
            if (report.examples.length < 8)
              report.examples.push({ animation, position, frame:frame.name, layer:label, feature, axis:'xy'[axis], values:[b,c,d] });
          }
        }
      }
      if (pass !== 'adjust') for (const name of Object.keys(frame.points ?? {})) {
        track('points', name, frames.map(f => f?.points?.[name]));
      }
      for (const [name, layer] of layers[i]) {
        if (!layer || layer.part || !Array.isArray(layer.ops) || layer.ops.length > 2048) continue;
        const list = ids.map(j => layers[j]?.get(name));
        const delta = list.map((l,j) => {
          if (!l || l.part || !Array.isArray(l.ops) || l.ops.length !== layer.ops.length) return;
          const g = frames[j].groups?.[l.group] ?? [0,0];
          return [(l.x ?? 0)+g[0], (l.y ?? 0)+g[1]];
        });
        if (!delta[1] || !delta[3]) continue;
        for (const [k, op] of layer.ops.entries()) {
          if (!positions.has(op?.op)) continue;
          const edit = adjust && editable.has(op.op) && !layer.sort && !frame.from && !frame.pixels?.length;
          if (pass === 'adjust' && !edit) continue;
          const ops = list.map((l,j) => {
            const other = l?.ops?.[k];
            if (!delta[j] || other?.op !== op.op || other.color !== op.color || other.w !== op.w || other.h !== op.h ||
                other.symbol !== op.symbol || other.points?.length !== op.points?.length) return;
            return other;
          });
          if (!ops[1] || !ops[3]) continue;
          const visit = (suffix, vertex) => {
            const coords = ops.map((o,j) => {
              if (!o) return;
              const point = vertex === undefined ? [0,0] : o.points?.[vertex];
              if (point) return [delta[j][0]+(o['x'+suffix]??0)+point[0],delta[j][1]+(o['y'+suffix]??0)+point[1]];
            });
            track(name, `ops[${k}]${vertex === undefined ? suffix ? '.end' : '.start' : '.points['+vertex+']'}`, coords,
              // A rigid piece moving with its parent must keep its shape.
              edit && ((axis, by) => {
                if (!coords.some((p,j) => p && p[axis]-delta[j][axis] !== coords[2][axis]-delta[2][axis])) return false;
                if (vertex !== undefined) op.points[vertex][axis] += by;
                else { const field = 'xy'[axis]+suffix; op[field] = (op[field] ?? 0) + by; }
                return true;
              }), layer);
          };
          if (op.op === 'polygon') {
            if (Array.isArray(op.points) && op.points.length <= 256) for (let v=0; v<op.points.length; v++) visit('',v);
          } else {
            visit('');
            if (op.op === 'line') visit('2');
          }
        }
      }
    }
  }
  if (adjust) {
    scan('before');
    scan('adjust',true); // An alternating run on both sides removes three reversals at once.
    scan('adjust');
  }
  scan('reversals');
  if (!adjust) report.before = report.reversals;
  return report;
}

export function motionPlan(source, animations, fail) {
  const adjust = !!source.stableMotion;
  const residuals = new Map(), rows = source.frames.map(() => new Map());
  const spec = adjust ? { ...source, frames: source.frames.map((f,i) => snapFrame(f,i,fail,residuals)) } : source;

  const links = neighbours(spec.frames,animations);
  const layers = spec.frames.map(layersOf);
  const report = review(spec,links,layers,adjust,rows);
  return { spec, report, links, layers, rows, residuals, samples: spec.frames.map(() => new Map()) };
}

// Keep native, uncomposited colors for animated painted parts. Transparent samples
// and explicit palette changes are never candidates. Movement of a whole layer is
// already factored out in this space. A fixed stamp should always move as one piece.
export function sampleMotion(plan, index, layer, bounds, pixels, width) {
  const key = layer.name, ops = layer.ops;
  if (!key || !ops?.length || !plan.layers[index].get(key) || layer.palette || layer.part || layer.sort ||
      plan.spec.frames[index].from || plan.spec.frames[index].pixels?.length ||
      plan.spec.frames[index].palette || (layer.opacity ?? 1) !== 1) return;
  const stamp = ops.length === 1 && ops[0].op === 'stamp';
  if (!stamp && !(ops[0].op === 'polygon' && ops.every(o => editable.has(o.op)))) return;
  const [x,y,right,bottom] = bounds, w = right-x+1, h = bottom-y+1;
  const data = new Uint32Array(w*h), source = new Uint32Array(pixels.buffer);
  for (let j=0; j<h; j++) {
    const k = (j+y)*width + x;
    data.set(source.subarray(k,k+w),j*w);
  }
  plan.samples[index].set(key, { x,y,w,h,data,stamp, shape:stamp ? ops[0].symbol : JSON.stringify(ops[0].points) });
}

function lookup(sample,x,y) {
  x -= sample.x; y -= sample.y;
  return x < 0 || y < 0 || x >= sample.w || y >= sample.h ? 0 : sample.data[y*sample.w+x];
}

// Two adjacent colors exchanged for exactly one exposure, in a moving drawing.
// Require agreement on both sites from both sides. Swap only fully opaque paint
// within the same edge class. Neither the silhouette nor color counts can change.
export function settlePaint(plan, index, layer, pixels, width, origins) {
  const link = plan.links.get(index), key = layer.name;
  if (!link) return;
  const prev = plan.samples[link.left].get(key), curr = plan.samples[index].get(key), next = plan.samples[link.right].get(key);
  if (!prev || !curr || !next || curr.stamp !== prev.stamp || curr.stamp !== next.stamp) return;
  if (prev.shape === curr.shape || next.shape === curr.shape || prev.shape === next.shape) return;
  const { x,y,w,h,data } = curr, paint = new Uint32Array(pixels.buffer);
  const edge = (i,j) => i === 0 || j === 0 || i === w-1 || j === h-1 ||
    !data[j*w+i-1] || !data[j*w+i+1] || !data[(j-1)*w+i] || !data[(j+1)*w+i];
  for (let j=0; j<h; j++) for (let i=0; i<w; i++) {
    const a = (j+y)*width + x+i, c = data[j*w+i];
    if (!c || pixels[a*4+3] !== 255 || paint[a] !== c || origins.mask?.[a]) continue;
    const other = lookup(prev,x+i,y+j);
    if (!other || c === other || other !== lookup(next,x+i,y+j)) continue;
    for (let axis=0; axis<2; axis++) {
      const u = i+1-axis, v = j+axis, b = a+(axis ? width : 1);
      if (u >= w || v >= h || data[v*w+u] !== other || paint[b] !== other ||
          pixels[b*4+3] !== 255 || origins.mask?.[b] || edge(i,j) !== edge(u,v)) continue;
      if (lookup(prev,x+u,y+v) !== c || lookup(next,x+u,y+v) !== c) continue;
      paint[a] = other; paint[b] = c;
      plan.report.paintSwaps = (plan.report.paintSwaps ?? 0)+1;
      break;
    }
  }
}
