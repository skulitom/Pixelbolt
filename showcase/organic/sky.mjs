// Two optional scene studies. Keep the particle and field solvers independent
// and use global coordinates for decorations, including the margin of a crop.
import { hash } from '../../src/craft.js';
import { createLivePowder } from '../../src/powder.js';
import { createLiveFluid } from '../../src/fluid.js';

export function stars(seed, x0, y0, w, h) {
  if (![seed, x0, y0, w, h].every(Number.isSafeInteger) || w < 1 || h < 1 || w > 256 || h > 256)
    throw Error('expected an integer crop up to 256 pixels a side');
  const radius = 7,
    dots = [];
  // A brighter candidate wins within its radius even when it falls outside
  // this particular window. Break ties in global reading order.
  const weight = (x, y) => hash(seed, x, y) >>> 0;
  function wins(x, y, rank) {
    for (let j = -radius; j <= radius; j++)
      for (let i = -radius; i <= radius; i++) {
        if (i * i + j * j > radius * radius) continue;
        const other = weight(x + i, y + j);
        if (other > rank || (other === rank && (j < 0 || (!j && i < 0)))) return false;
      }
    return true;
  }
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0; x < x0 + w; x++) {
      const rank = weight(x, y);
      if (rank > 0xf8000000 && wins(x, y, rank)) dots.push([x, y]);
    }
  return dots;
}

// A rise in visible burning cells is activity. Fuel can also move between
// cells. Save the actual sampled inputs for replay without the powder world.
export function activity(source) {
  const world = createLivePowder(source),
    { width: w, height: h } = world;
  if (w !== 192 || h !== 108) throw Error('the study uses a 192 by 108 source at 3 pixels per gas cell');
  const hot = new Uint8Array(w * h),
    last = new Map(),
    events = [];
  for (let i = 0; i < hot.length; i++) hot[i] = Number(world.at(i % w, Math.floor(i / w)).burning);
  for (let tick = 1; tick <= 120; tick++) {
    world.step();
    const buckets = new Map();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x,
          burning = Number(world.at(x, y).burning);
        if (burning && !hot[i]) {
          const id = (y >> 3) * 24 + (x >> 3);
          const g = buckets.get(id) ?? { id, n: 0, x: 0, y: 0 };
          g.n++;
          g.x += x;
          g.y += y;
          buckets.set(id, g);
        }
        hot[i] = burning;
      }
    const eligible = [...buckets.values()].filter((g) => g.n >= 2 && tick - (last.get(g.id) ?? -6) >= 6);
    eligible.sort((a, b) => b.n - a.n || a.id - b.id);
    for (const g of eligible.slice(0, 3)) {
      last.set(g.id, tick);
      events.push({ tick, x: (g.x / g.n + 0.5) / 3, y: (g.y / g.n + 0.5) / 3 });
    }
  }
  return events;
}
export function smokeClip(source, events) {
  if (
    !Array.isArray(events) ||
    events.length > 360 ||
    events.some(
      (e) =>
        !Number.isInteger(e.tick) ||
        e.tick < 1 ||
        e.tick > 120 ||
        !Number.isFinite(e.x) ||
        !Number.isFinite(e.y) ||
        e.x < 0 ||
        e.x >= 64 ||
        e.y < 0 ||
        e.y >= 36
    )
  )
    throw Error('invalid replay');
  const gas = structuredClone(source);
  gas.width = 64;
  gas.height = 36;
  Object.assign(gas.effects['smoke-puff'], {
    frames: 120,
    emitters: [{ name: 'pilot', at: [16, 16], radius: 1, rate: 1, density: 1 }],
    buoyancy: 0.18
  });
  const sim = createLiveFluid(gas, { warmup: 0 }),
    frames = [];
  sim.boost('pilot', 0, 120);
  for (let tick = 1; tick <= 120; tick++) {
    for (const e of events) if (e.tick === tick) sim.puff({ x: e.x, y: e.y, radius: 1.8, density: 1, temperature: 0.9 });
    sim.step();
    frames.push({ data: new Uint8ClampedArray(sim.render().rgba), duration: 60 });
  }
  return { frames, width: 64, height: 36 };
}
