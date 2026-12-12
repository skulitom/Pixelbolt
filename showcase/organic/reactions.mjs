// A small one-way planner. Both its inputs and the scene it emits are ordinary
// Pixelbolt documents. Recompile after edits so no stale event file is consumed.
import { compileBodies } from '../../src/bodies.js';
import { compileEffects } from '../../src/fx.js';
import { prepareScene } from '../../src/scene.js';
import { fail, renderProject } from '../../src/core.js';
import { fields, point, identifier, boolean } from '../../src/source-fields.js';

export function reactions(source, children, rules) {
  const { recipe, breaks, warnings = [] } = compileBodies(source, { recordBreaks: true });
  const { width, height } = recipe,
    animation = Object.keys(recipe.animations)[0];
  const duration = recipe.frames.reduce((sum, f) => sum + f.duration, 0);
  if (duration > 60000) fail('duration', 'a scene holds 60 seconds');
  if (!Array.isArray(rules) || !rules.length || rules.length > 16) fail('rules', 'expected 1–16 filters');
  const assets = { base: recipe },
    before = [],
    after = [],
    diagnostics = [...warnings],
    clips = new Map();
  const filters = rules.map((r, i) => {
    const path = 'rules[' + i + ']';
    fields(r, ['body', 'asset', 'animation', 'anchor', 'behind'], path);
    if (r.behind !== undefined) boolean(r.behind, path + '.behind');
    if (r.body !== undefined) identifier(r.body, path + '.body');
    const key = identifier(r.asset, path + '.asset');
    if (!Object.hasOwn(children, key) || key === 'base') fail(path + '.asset', 'expected a named child recipe');
    if (!clips.has(key)) {
      assets[key] = children[key];
      clips.set(key, renderProject(children[key]));
    }
    const child = clips.get(key);
    identifier(r.animation, path + '.animation');
    if (!Object.hasOwn(child.animations, r.animation)) fail(path + '.animation', 'missing child clip');
    const clip = child.animations[r.animation];
    if (clip.loop) fail(path + '.animation', 'choose a one-shot child');
    point(r.anchor, path + '.anchor');
    return { ...r, child, clip };
  });
  for (const event of breaks)
    for (const [i, r] of filters.entries()) {
      if (r.body === undefined ? filters.some((f) => f.body === event.body) : r.body !== event.body) continue;
      if (before.length + after.length >= 255) fail('rules', 'too many bursts for one scene');
      const time = event.frame * recipe.frames[0].duration,
        end = time + r.clip.duration;
      const at = event.at256.map((v, d) => Math.round((v * (source.subpixels ?? 1)) / 256) - r.anchor[d]);
      const name = 'split-' + event.sequence + '-' + i;
      if (end > duration) diagnostics.push(name + ' ends after the clip');
      if (at[0] < 0 || at[1] < 0 || at[0] + r.child.width > width || at[1] + r.child.height > height)
        diagnostics.push(name + ' canvas crosses the scene edge');
      (r.behind ? before : after).push({
        name,
        asset: r.asset,
        at,
        hidden: true,
        sequence: [{ time, animation: r.animation }, ...(end < duration ? [{ time: end, hide: true }] : [])]
      });
    }
  const scene = {
    format: 'pixelforge-scene',
    version: 1,
    name: 'reactions',
    width,
    height,
    duration,
    assets,
    instances: [...before, { asset: 'base', animation, at: [0, 0] }, ...after]
  };
  prepareScene(scene);
  return { scene, breaks, diagnostics };
}

export function dust(source) {
  const particles = (name, colors, seed) =>
    compileEffects({
      name,
      format: 'pixelforge-fx',
      version: 1,
      width: 33,
      height: 33,
      palette: { a: colors[0], b: colors[1], c: colors[2] },
      symbols: { flash: ['.a.', 'aaa', '.a.'], chip: ['bb', 'cb'], dot: ['c'] },
      effects: {
        pop: {
          frames: 10,
          duration: 40,
          seed,
          loop: false,
          emitters: [
            {
              at: [16, 16],
              burst: 9,
              angle: [196, 344],
              speed: [1.1, 2.8],
              gravity: [0, 0.21],
              drag: 0.1,
              life: [5, 9],
              shapes: [
                ['flash', 'chip', 'chip', 'dot', 'dot'],
                ['chip', 'dot', 'dot']
              ]
            }
          ]
        }
      }
    }).recipe;
  const glass = particles('glass', ['#fafcff', '#8af6ff', '#39aaca'], 4),
    dust = particles('dust', ['#fff2ba', '#ffa954', '#b7653a'], 39);
  const hit = { animation: 'pop', anchor: [16, 16] };
  return reactions(source, { glass, dust }, [
    { ...hit, body: 'pane', asset: 'glass' },
    { ...hit, asset: 'dust' }
  ]);
}
