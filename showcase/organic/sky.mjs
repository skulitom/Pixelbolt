// Two optional scene studies. Keep the particle and field solvers independent
// and use global coordinates for decorations, including the margin of a crop.
import { hash } from '../../src/craft.js';
import { renderProject } from '../../src/core.js';
import { compileFluid } from '../../src/fluid.js';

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

const puff = { radius: 1.8, density: 1, temperature: 0.9 };
function receiver(source) {
  const gas = { ...structuredClone(source), width: 64, height: 36 };
  const effect = gas.effects['smoke-puff'];
  delete effect.emitters;
  Object.assign(effect, { receiver: true, frames: 120, buoyancy: 0.18, residue: true });
  return gas;
}

export function hut(source, smoke) {
  const fire = { ...source, clips: { burn: { start: 1, frames: 120, every: 1, duration: 60 } } };
  return {
    format: 'pixelforge-scene', version: 1, name: 'hut', width: 192, height: 108, duration: 7200,
    assets: { fire, gas: receiver(smoke) },
    fieldRoutes: [{ id: 'rise', from: 'fire', to: 'gas', signal: 'burn-enter', puff }],
    instances: [
      { asset: 'fire', at: [0, 0], animation: 'burn' },
      { asset: 'gas', at: [0, 0], animation: 'smoke-puff', scale: 3 }
    ]
  };
}

export function smokeClip(source, puffs) {
  return renderProject(compileFluid(receiver(source), { puffs }).recipe);
}
