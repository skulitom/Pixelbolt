// Generate small, reproducible documents and change one field at a time. Dimensions, names, colours,
// frame counts and geometry vary independently. Each source's nested faults address a real object it uses.
import { hash } from '../src/craft.js';

export const SEEDS = [7, 19, 37, 61, 103, 211, 433, 877];

function sources(seed) {
  let draw = 0;
  const integer = (lo, hi) => lo + hash(seed, draw++) % (hi - lo + 1);
  const width = integer(8, 14), height = integer(8, 14), count = integer(1, 4);
  const point = () => [integer(1, width - 3), integer(1, height - 3)];
  const colour = () => '#' + integer(0, 0xffffff).toString(16).padStart(6, '0');
  const palette = { a: colour(), b: colour() }, name = ['CON-edge', 'LPT0', 'COM10', 'AUX_fill'][integer(0, 3)] + '-' + seed;
  const core = { version: 1, name, width, height, palette };
  const pixel = () => { const [x, y] = point(); return { op: 'pixel', x, y, color: 'a' }; };
  const shapes = [
    () => ({ op: 'rect', w: integer(1, 3), h: integer(1, 3), color: 'b' }),
    () => ({ op: 'ellipse', w: integer(1, 5), h: integer(1, 5), filled: Boolean(integer(0, 1)), color: 'a' }),
    () => ({ op: 'line', x2: integer(0, width - 1), y2: integer(0, height - 1), color: 'b' }),
    () => ({ op: 'polygon', points: [[0, 0], [integer(1, 3), 0], [0, integer(1, 3)]], color: 'a' }),
    () => ({ op: 'grid', rows: ['ab', 'ba'], rotate: 90 * integer(0, 3) }),
    () => ({ op: 'stamp', symbol: 'dot', flipX: Boolean(integer(0, 1)) }),
    () => ({ op: 'forms', shapes: [{ name: 'ball', ellipse: [3, 3, integer(1, 3), 2], color: 'a', turn: integer(0, 90) }, { on: 'ball', limb: [[2, 2, 0.5], [4, 3, 0.5]], color: 'b' }], ...(integer(0, 1) && { outline: 'b' }) })
  ];
  const frames = Array.from({ length: count }, (_, i) => {
    const ops = [pixel(), { x: integer(0, 3), y: integer(0, 3), ...shapes[integer(0, shapes.length - 1)]() }];
    return { name: 'f' + i, duration: integer(3, 10) * 10, ...(i % 2 ? { layers: [{ name: 'ink', ops }] } : { ops }) };
  });
  const recipe = { ...core, symbols: { dot: ['ab'] }, frames, animations: { play: { frames: frames.map(f => f.name), loop: Boolean(integer(0, 1)) } } };
  const source = (type, properties) => ({ format: 'pixelforge-' + type, ...core, ...properties });
  const effect = (type, properties, extra) => source(type, { ...extra, effects: { run: { frames: count, ...properties } } });
  const tile = integer(1, 3) * 2;
  const rows = Array.from({ length: tile * 3 }, () => Array.from({ length: tile * 2 }, () => integer(0, 1) ? 'a' : 'b').join(''));
  const part = { rows: ['ab', 'ba'], anchor: [0, 0] };
  const direction = 90 * integer(0, 3);
  // For each document give a closed object, a numeric leaf, a required field and an out-of-range value.
  // These expectations come from the format contracts, independent of either validator.
  return {
    recipe: [recipe, 'frames[0].ops[0]', 'frames[0].ops[0].x', 'width', ['width', 0]],
    poses: [source('poses', { ramps: [['a', 'b']], parts: { hand: part, ...(seed % 2 && { head: { shapes: [{ ellipse: [0, 0, integer(1, 3), 2], color: 'b' }] }, far: { like: 'head', tone: -1 } }) },
      poses: [{ name: 'stand', origin: point(), parts: [{ name: 'hand', part: 'hand', at: [1, 2] }, ...(seed % 2 ? [{ name: 'far', part: 'far', at: [2, 1] }, { name: 'head', part: 'head', at: [1, 1] }] : [])] }] }),
      'poses[0]', 'poses[0].origin[0]', 'poses', ['width', 0]],
    autotile: [{ format: 'pixelforge-autotile', version: 1, name, tile, palette, mode: 'cardinal', template: rows, frame: 'tile-{mask}', ops: [pixel()] },
      'ops[0]', 'ops[0].x', 'tile', ['tile', tile + 1]],
    fx: [effect('fx', { seed, emitters: [{ at: point(), burst: integer(1, 3), shapes: ['dot'] }] }, { symbols: { dot: ['a'] } }),
      'effects.run.emitters[0]', 'effects.run.emitters[0].burst', 'width', ['effects.run.frames', 0]],
    fluid: [effect('fluid', { emitters: [{ at: point(), radius: integer(1, 2), rate: 1 }], look: [{ field: 'density', colors: ['a', 'b'], thresholds: [0.1, 0.5] }] }),
      'effects.run.emitters[0]', 'effects.run.emitters[0].radius', 'width', ['effects.run.frames', 0]],
    wave: [effect('wave', { frames: count + 4, sources: [{ kind: integer(0, 1) ? 'radial' : 'directional', at: point(), wavelength: integer(2, 6) }], look: { colors: ['a', 'b'], thresholds: [0.1, 0.5] } }, { sheet: { trim: false } }),
      'effects.run.sources[0]', 'effects.run.sources[0].wavelength', 'width', ['effects.run.frames', 0]],
    crystal: [effect('crystal', { frames: count + 1, crystals: [{ habit: integer(0, 1) ? 'cube' : 'octahedron', at: point(), size: integer(2, 4), look: 'gem' }] },
      { looks: { gem: { colors: ['a', 'b'] } } }), 'effects.run.crystals[0]', 'effects.run.crystals[0].size', 'looks', ['effects.run.frames', 0]],
    powder: [{ format: 'pixelforge-powder', version: 1, name, width, height, base: 'sandbox', seed, clips: { run: { frames: count, duration: integer(3, 10) * 10 } } },
      'clips.run', 'clips.run.frames', 'height', ['clips.run.frames', 0]],
    bodies: [effect('bodies', { bodies: [{ shape: 'circle', at: point(), radius: integer(1, 2), fill: 'a' }] }),
      'effects.run.bodies[0]', 'effects.run.bodies[0].radius', 'effects', ['effects.run.frames', 0]],
    stack: [{ format: 'pixelforge-stack', version: 1, name, palette, slices: Array.from({ length: integer(1, 3) }, () => ['ab', 'ba']),
      headings: [direction, (direction + 90) % 360], sockets: { hinge: { at: [0, 0, 0] } } },
      'sockets.hinge', 'headings[0]', 'slices', ['headings[0]', 360]],
    sculpt: [source('sculpt', { materials: { skin: { colors: ['a', 'b'] } }, pitch: integer(0, 30), headings: [direction], joints: { hip: { at: [0, 0, 1] } },
      masses: { body: { points: [[0, 0, 2, integer(1, 3)]], on: 'hip' } } }),
      'masses.body', 'pitch', 'masses', ['headings[0]', 360]],
    normals: [{ format: 'pixelforge-normals', version: 1, name, recipe, bevel: integer(1, 3), detail: { amount: integer(0, 4) / 4 } },
      'detail', 'detail.amount', 'recipe', ['bevel', 0]],
    scene: [source('scene', { assets: { actor: recipe }, instances: [{ asset: 'actor', at: point() }], duration: integer(4, 10) * 10 }),
      'instances[0]', 'instances[0].at[0]', 'instances', ['width', 0]]
  };
}

// Valid, independently generated starting points for the checkout comparison.
export function sampleDocuments(seed) {
  return Object.fromEntries(Object.entries(sources(seed)).map(([kind, [doc]]) => [kind, doc]));
}

const REMOVE = Symbol('remove');
function changed(original, path, value) {
  const doc = structuredClone(original);
  const parts = path.match(/[a-zA-Z0-9_-]+/g);
  let parent = doc;
  for (const key of parts.slice(0, -1)) parent = parent[key];
  const key = parts.at(-1);
  if (value === REMOVE) delete parent[key];
  else parent[key] = value;
  return doc;
}

const otherFaults = {
  recipe: ['animations.play.loop', 'false'], poses: ['poses[0].parts[0].flipX', 'false'],
  autotile: ['collision', 'false'], fx: ['effects.run.loop', 'false'], fluid: ['effects.run.loop', 'false'],
  wave: ['sheet.trim', 'false'], crystal: ['effects.run.crystals[0].double', 'false'], powder: ['base', 'unknown'],
  bodies: ['effects.run.bodies[0].fixed', 'false'], stack: ['lightTurns', 'false'], sculpt: ['shadows', 'false'],
  normals: ['axis', 'diagonal'], scene: ['instances[0].hidden', 'false']
};

// These names are supplied by the document itself. Standard JSON Schema checks the string's shape;
// the runtime resolves it. Change the declaration too for a positive control with the very same reference.
const references = {
  recipe: ['animations.play.frames[0]', (doc, name) => { doc.frames[0].name = name; }],
  poses: ['poses[0].parts[0].part', (doc, name) => { doc.parts = { ...doc.parts, [name]: doc.parts.hand }; }],
  scene: ['instances[0].asset', (doc, name) => { doc.assets = { [name]: doc.assets.actor }; }]
};

export function recipeCases() {
  const cases = [];
  for (const seed of SEEDS) {
    for (const [format, [doc, nested, number, required, [bound, outside]]] of Object.entries(sources(seed))) {
      cases.push({ format, seed, label: 'valid', doc });
      const faults = [
        ['unknown root field', 'misspelt', 3], ['unknown nested field', nested + '.misspelt', 3],
        ['numeric string', number, '2'], ['missing field', required, REMOVE],
        ['outside bounds', bound, outside], ['unsupported version', 'version', 2],
        ['reserved filename', 'name', ['con', 'AuX', 'LPT9', 'Com1'][hash(seed) % 4]],
        ['mistyped flag or enum', ...otherFaults[format]], ['null required value', 'version', null],
        ['invalid identifier', 'name', '9bad']
      ];
      for (const [label, path, value] of faults) cases.push({ format, seed, label, path, doc: changed(doc, path, value) });
      if (format === 'recipe') {
        const name = 'PrN';
        const frame = changed(doc, 'frames[0].name', name);
        frame.animations.play.frames[0] = name;
        const layer = structuredClone(doc);
        layer.frames[0].layers = [{ name, ops: layer.frames[0].ops }];
        delete layer.frames[0].ops;
        cases.push({ format, seed, label: 'reserved layer name', path: 'frames[0].layers[0].name', doc: layer },
          { format, seed, label: 'reserved frame name', path: 'frames[0].name', doc: frame },
          { format, seed, label: 'reserved animation name', path: 'animations.' + name,
            doc: { ...structuredClone(doc), animations: { [name]: doc.animations.play } } });
      }
      if (Object.hasOwn(references, format)) {
        const [path, rename] = references[format], name = 'other-' + seed;
        const missing = changed(doc, path, name), renamed = structuredClone(missing);
        rename(renamed, name);
        cases.push({ format, seed, label: 'undefined reference', path, semantic: true, doc: missing },
          { format, seed, label: 'renamed reference', doc: renamed });
      }
    }
  }
  return cases;
}
