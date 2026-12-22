// A case is data, independent of the engine evaluating it. Version, seed and ordinal
// fix the document, options and every live input. Never draw randomness from the clock.
import { SEEDS, sampleDocuments } from './recipe-cases.mjs';
import { example } from './bench-sources.mjs';
import { hash } from '../src/craft.js';
import { encodePNG } from '../src/png.js';

export const GENERATOR = 1;
export const formats = ['poses', 'autotile', 'fx', 'fluid', 'wave', 'crystal', 'powder', 'bodies', 'stack', 'sculpt', 'normals'];
export const exportsList = ['bundle', 'gif', 'apng', 'godot', 'tiled', 'sequence', 'scene', 'zip', 'share', 'embedded', 'still'];
export const inspections = ['color', 'silhouette', 'grayscale', 'onion', 'tile', 'parts', 'walks', 'motion',
  'diagnostics', 'palette', 'reference', 'beside', 'stack', 'under', 'native', 'grid', 'region', 'guides', 'layers', 'pin', 'rotate', 'poseSheet'];
export const operations = ['patch', 'resize', 'import', 'cutout', 'folder', 'presets', 'search', 'help'];
export const simulations = ['fluid', 'powder', 'bodies', 'territory'];
const originals = SEEDS.map(sampleDocuments);
const source = (name, i) => structuredClone(originals[i % originals.length][name]);

function png(seed) {
  const pixels = new Uint8Array(6 * 6 * 4);
  for (let y = 1; y < 6; y++) for (let x = 1; x < 5; x++) {
    if (y < 4 || x === 1 || x === 4) pixels.set([seed & 255, x * 40, y * 40, 255], (6 * y + x) * 4);
  }
  return encodePNG(pixels, 6, 6).toString('base64');
}

export function liveCase(kind, seed, steps) {
  const i = hash(seed, 0) % 8;
  const doc = kind === 'powder' || kind === 'fluid' ? source(kind, i) : {
    version: 1, name: 'trial', format: 'pixelforge-bodies', width: 32, height: 32,
    palette: { a: '#f40', b: '#05d', w: '#fff' }, effects: { play: {
      frames: steps, substeps: 2 + i % 3, iterations: 3, gravity: [0, 0], walls: ['left', 'right', 'top', 'bottom'],
      ...(kind === 'territory' && { territory: { cell: 4, split: 'columns', teams: [{ name: 'red', color: 'a' }, { name: 'blue', color: 'b' }] } }),
      bodies: [{ shape: 'circle', radius: 1.5, fill: 'w', at: [6, 5 + i], velocity: [1.5, 0.25], bounce: 1,
        ...(kind === 'territory' && { team: 'red' }) }] } }
  };
  return { kind: 'live/' + kind, doc,
    steps: Array.from({ length: steps }, (_, n) => [hash(seed, n, 1), hash(seed, n, 2), hash(seed, n, 3)]) };
}

export function studySource(mode, angle = 50) {
  const source = { format: 'pixelforge-stack', version: 1, name: 'study', palette: { k: '#fb6' }, slices: [['kk', 'kk']] };
  if (mode === 'poseSheet') return { ...source,
    paths: { bar: { colors: 'k', nodes: [{ name: 'base', radius: 1, at: [0, 0, 1] }, { name: 'tip', radius: 0, at: [0, 0, 5] }] } },
    poses: { rest: {}, bend: { bar: { base: angle } } } };
  if (mode === 'rotate') return { ...source, sockets: { bit: { at: [1, 1, 2], axis: 'x' } },
    facets: [{ socket: 'bit', color: 'k', points: [[1, 0, 0], [3, 3, 0], [3, 2, 1]], twoSided: true }] };
  return source;
}

export function controls(seed = 7, steps = 200) {
  const i = hash(seed, 1) % 8, recipe = source('recipe', i);
  const coin = example('coin.json'), rig = example('four-way-knight.poses.json');
  const cases = formats.map(key => ({ kind: 'compile/' + key, doc: source(key, i) }));
  cases.push({ kind: 'render', doc: recipe });
  for (const key of exportsList) cases.push({ kind: 'export/' + key,
    doc: key === 'tiled' ? source('autotile', i) : key === 'scene' ? source('scene', i) : coin });
  for (const key of inspections) cases.push({ kind: 'inspect/' + key, doc: ['motion', 'walks'].includes(key) ? rig :
    ['pin', 'rotate', 'poseSheet'].includes(key) ? studySource(key) : key === 'layers' ? { ...recipe, frames: [{ name: 'one', layers: [{ name: 'ink', ops: recipe.frames[0].ops }] }], animations: {} } : coin });
  for (const kind of operations) cases.push({ kind, doc: recipe,
    ...(['import', 'cutout', 'folder'].includes(kind) && { png: png(seed) }),
    ...(kind === 'cutout' && { cutout: { margin: 1, views: { down: { feet: [[1, 4, 1, 2], [4, 4, 1, 2]] } } } }),
    ...(kind === 'search' && { query: 'coin' }), ...(kind === 'help' && { topic: 'example' }) });
  for (const key of simulations) cases.push(liveCase(key, seed, steps));
  cases.push({ kind: 'version', via: 'cli', argv: ['version'] },
    { kind: 'wire', via: 'stdio', tool: 'pixel_validate', args: { project: recipe } },
    { kind: 'protocol', via: 'mcp', tool: 'pixel_validate', args: { project: recipe } },
    { kind: 'bad-input', via: 'cli', argv: ['validate', 'input.json'], doc: { ...recipe, width: -1 } },
    { kind: 'write', via: 'cli', argv: ['render', 'input.json', '--out', 'out'], doc: coin },
    { kind: 'atlas', doc: coin }, { kind: 'limit/fx' }, { kind: 'limit/powder' }, { kind: 'limit/sequence' });
  return cases.map((c, n) => ({ id: 'control-' + n + '-' + c.kind, ...c }));
}
