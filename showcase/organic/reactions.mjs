// Author a reaction scene and keep the editable simulation beside the
// ordinary placements returned by the public planning pass.
import { compileEffects } from '../../src/fx.js';
import { planScene } from '../../src/scene-plan.js';

export function reactions(source, children, rules) {
  const [animation, effect] = Object.entries(source.effects)[0];
  const except = rules.flatMap(rule => rule.body ? [rule.body] : []);
  const authored = {
    format: 'pixelforge-scene', version: 1, name: 'reactions',
    width: source.width * (source.subpixels ?? 1), height: source.height * (source.subpixels ?? 1),
    duration: effect.frames * effect.duration,
    assets: { base: source, ...children },
    instances: [{ name: 'world', asset: 'base', animation, at: [0, 0] }],
    reactions: rules.map((rule, i) => ({
      id: 'chips-' + i, source: 'world', on: 'break', ...rule,
      ...(!rule.body && except.length && { except })
    }))
  };
  const { document: scene, plan, warnings: diagnostics } = planScene(authored);
  return { authored, scene, breaks: plan.reactions.events, diagnostics };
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
