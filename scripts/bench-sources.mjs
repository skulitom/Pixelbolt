// Benchmark inputs come from the same shipped documents on both sides of a comparison. The three sizes
// vary each format's native unit. Reference resolution happens outside the timed compiler invocation.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const directory = fileURLToPath(new URL('../examples/', import.meta.url));
export const example = name => JSON.parse(readFileSync(path.join(directory, name), 'utf8'));
// Only the parent resolves the source catalog. Importing its resolver in every timing worker
// loads an extra copy of the current renderer when the measured checkout is elsewhere.
export async function resolvedExample(file, raw = example(file)) {
  const { resolveReferences } = await import('../src/resolve.js');
  return (await resolveReferences(raw, { baseDir: directory })).document;
}

export async function prepareSourceFiles(folder, selected) {
  const catalog = selected.has('*');
  const compilers = catalog && (await import('../src/presets.js')).COMPILERS;
  mkdirSync(folder);
  for (const file of catalog ? readdirSync(directory).filter(name => name.endsWith('.json')) : selected) {
    const raw = example(file);
    if (!catalog || Object.hasOwn(compilers, raw.format)) {
      writeFileSync(path.join(folder, file), JSON.stringify(await resolvedExample(file, raw)), { flag: 'wx' });
    }
  }
}

export const sizes = ['shipped', 'double', 'limit'];
const frameArea = 4194304;

// Nearest-neighbour at the input boundary keeps palettes and transparent cells in the fixtures.
function grid(rows, width, height) {
  const source = rows.map(row => [...row]);
  return Array.from({ length: height }, (_, y) => {
    const row = source[Math.floor(y * source.length / height)];
    return Array.from({ length: width }, (_, x) => row[Math.floor(x * row.length / width)]).join('');
  });
}

export function coin(size) {
  const recipe = example('coin.json');
  if (size === 'shipped') return recipe;
  const side = size === 'double' ? recipe.width * 2 : 512;
  const ratio = side / recipe.width;
  for (const frame of recipe.frames) for (const op of frame.ops) {
    for (const key of ['x', 'y', 'x2', 'y2', 'w', 'h']) if (key in op) op[key] = Math.round(op[key] * ratio);
  }
  recipe.width = recipe.height = side;
  return recipe;
}

// For an animated square, 512² reaches the per-frame pixel limit. Longer clips can encounter the
// total frame-area cap earlier. The powder compiler also emits grids whose row strings have a limit.
const sources = [
  ['fluid', 'campfire.fluid.json', 128],
  ['bodies', 'bouncing-pixel.bodies.json', 256],
  ['powder', 'rain-on-fire.powder.json', 256],
  ['fx', 'coin-sparkle.fx.json', 512],
  ['stack', 'iso-crate.stack.json', 128],
  ['poses', 'four-way-knight.poses.json', 256],
  ['tiles', 'ground.autotile.json', 84],
  ['normals', 'forest-spirit.normals.json', 256],
  ['wave', 'interference.wave.json', 128],
  ['crystal', 'snowflakes.crystal.json', 256],
  ['sculpt', 'moss-golem.sculpt.json', 256]
];

export const sourceFile = area => sources.find(([id]) => id === area)[1];

export async function sourceAt(area, size, { live = false, read = resolvedExample } = {}) {
  const [, file, maximum] = sources.find(([id]) => id === area);
  const source = await read(file);
  if (size === 'shipped') return source;
  if (area === 'tiles') {
    source.tile = size === 'double' ? source.tile * 2 : maximum;
    return source;
  }
  if (area === 'stack') {
    const side = size === 'double' ? source.slices[0].length * 2 : maximum;
    source.slices = source.slices.map(rows => grid(rows, side, side));
    return source;
  }
  const canvas = area === 'normals' ? source.recipe : source;
  const side = area === 'powder' && live ? 1024 : maximum;
  canvas.width = size === 'double' ? 2 * canvas.width : side;
  canvas.height = size === 'double' ? 2 * canvas.height : side;
  const capacity = Math.floor(frameArea / (canvas.width * canvas.height));
  if (area === 'bodies') {
    for (const effect of Object.values(source.effects)) effect.frames = Math.min(effect.frames, capacity);
  }
  if (area === 'powder' && !live) {
    for (const clip of Object.values(source.clips)) clip.frames = Math.min(clip.frames, capacity);
  }
  // A sculpted figure grows with its canvas, or most of the larger one would be empty.
  if (area === 'sculpt') {
    const by = canvas.width / 88;
    source.scale = by; source.origin = source.origin.map(v => v * by);
  }
  if (area === 'wave') {
    for (const effect of Object.values(source.effects)) effect.overlay = grid(effect.overlay, canvas.width, canvas.height);
  }
  return source;
}

export function compilerCases(read = resolvedExample) {
  const cases = sources.flatMap(([area, file]) => sizes.map(size => ({
    id: area + '/size-' + size, area, size, what: 'compile ' + file + ' (' + size + ')', sourceFiles: [file],
    setup: async load => {
      const source = await sourceAt(area, size, { read });
      const { COMPILERS } = await load('src/presets.js');
      return { source, compile: COMPILERS[source.format] };
    },
    run: ({ source, compile }) => {
      const value = compile(source);
      return { frames: value.recipe.frames.length, value };
    }
  })));
  // Keep individual profiles for costly shipped jobs hidden by the serial total. This set includes the
  // contact-heavy broad phase, burning powder, joints, moving voxel parts and layered glass at every heading.
  for (const [area, file] of [
    ['sculpt', 'perched-dragon.sculpt.json'], ['bodies', 'blade-bloom.bodies.json'], ['bodies', 'crate-smash.bodies.json'], ['bodies', 'rope-bridge.bodies.json'],
    ['powder', 'stilt-hut.powder.json'], ['powder', 'quarry-blast.powder.json'],
    ['stack', 'copper-rally.stack.json'], ['stack', 'lodekeeper-faceted.stack.json'], ['fx', 'fire-spells.fx.json']
  ]) cases.push({
    id: area + '/' + file.split('.')[0], area, size: 'shipped', what: 'compile ' + file, sourceFiles: [file],
    setup: async load => {
      const source = await read(file);
      return { source, compile: (await load('src/presets.js')).COMPILERS[source.format] };
    },
    run: ({ source, compile }) => {
      const value = compile(source);
      return { frames: value.recipe.frames.length, value };
    }
  });
  cases.push({
    id: 'compile/shipped-serial', area: 'serial compile', what: 'compile the entire top-level example source catalog in file order',
    runs: 1, warmup: 0, sourceFiles: ['*'],
    setup: async load => {
      const { COMPILERS } = await load('src/presets.js'), entries = [];
      for (const file of readdirSync(directory).filter(name => name.endsWith('.json')).sort()) {
        const raw = example(file), compile = COMPILERS[raw.format];
        if (!compile) continue;
        entries.push({ file, source: await read(file), compile });
      }
      const formats = new Set(entries.map(entry => entry.source.format));
      if (formats.size !== Object.keys(COMPILERS).length) throw new Error('the catalog must exercise every registered compiler');
      return entries;
    },
    // Compile serially and consume one result at a time. Retaining the entire catalog would measure a
    // different peak RSS from a sequence of independent calls. Observe includes every byte outside timing.
    run: (entries, observe) => {
      let frames = 0;
      for (const { file, compile, source } of entries) {
        const result = compile(source);
        frames += result.recipe.frames.length;
        observe(file, result);
      }
      return { frames, value: entries.length };
    }
  });
  return cases;
}
