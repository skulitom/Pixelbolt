import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileBodies, bodiesFrames } from '../src/bodies.js';
import { prepareScene, renderScene } from '../src/scene.js';
import { dust, reactions } from '../showcase/organic/reactions.mjs';
import { hut, stars, smokeClip } from '../showcase/organic/sky.mjs';
import { planScene } from '../src/scene-plan.js';

const fixture = (name) => JSON.parse(readFileSync(new URL('../examples/' + name + '.bodies.json', import.meta.url)));
test('field activity replays independently and sparse decoration agrees across crops', () => {
  const read = (name) => JSON.parse(readFileSync(new URL('../examples/' + name + '.json', import.meta.url)));
  const gas = read('smoke-puff.fluid');
  const events = planScene(hut(read('hut-fire.powder'), gas)).plan.fields.receivers[0].puffs;
  assert.equal(events.length, 14);
  const puff = smokeClip(gas, events);
  assert.ok(puff.frames.some((f) => f.data.some((v, i) => i % 4 === 3 && v)));
  assert.deepEqual(puff, smokeClip(gas, JSON.parse(JSON.stringify(events))));
  const dots = stars(12, 0, 0, 96, 64);
  assert.deepEqual(
    stars(12, 40, 0, 56, 64),
    dots.filter(([x]) => x >= 40)
  );
  for (const [i, [x, y]] of dots.entries()) for (const [u, v] of dots.slice(i + 1)) assert.ok((u - x) ** 2 + (v - y) ** 2 > 49);
});

test('successful splits are stable across streaming gaps and opt-in recording preserves old output', () => {
  for (const name of ['crate-smash', 'crate-topple', 'bouncing-pixel', 'wrecking-ball']) {
    const source = fixture(name);
    const { breaks, ...result } = compileBodies(source, { recordBreaks: true });
    assert.deepEqual(result, compileBodies(source));
    const stream = bodiesFrames(source, undefined, { recordBreaks: true });
    for (let i = 0; i < stream.frames; i += 7) stream.image(i);
    stream.image(stream.frames - 1);
    assert.deepEqual(stream.recordedBreaks(), breaks);
    if (name === 'crate-smash')
      assert.deepEqual(
        breaks.map((b) => b.frame),
        [5, 9, 10, 11, 12, 13, 13, 18, 21]
      );
  }
});
test('a pane edit moves the burst without any change to its timing or placement rule', () => {
  const s = fixture('crate-smash');
  for (const [x, t, y] of [
    [36, 200, 46],
    [45, 240, 47]
  ]) {
    Object.values(s.effects)[0].bodies.find((b) => b.name === 'pane').at[0] = x;
    const { scene } = dust(s);
    const p = prepareScene(scene);
    const glass = (time) => renderScene(p, { time, draws: true }).draws.find((d) => d.asset === 'glass');
    assert.equal(glass(t - 1), undefined);
    assert.deepEqual([glass(t).x + 16, glass(t).y + 16], [x - 3, y]);
    assert.equal(glass(t + 400), undefined);
    if (x === 36) assert.equal(scene.instances.length, 10);
  }
  const child = {
    version: 1,
    name: 'glint',
    width: 1,
    height: 1,
    palette: { w: '#fff' },
    frames: [{ name: 'lit', duration: 71, ops: [{ op: 'pixel', x: 0, y: 0, color: 'w' }] }],
    animations: { blink: { frames: ['lit'], loop: false } }
  };
  const rule = { body: 'pane', asset: 'glint', animation: 'blink', anchor: [0, 0], behind: true };
  const p = prepareScene(reactions(s, { glint: child }, [rule]).scene);
  const order = (time) => renderScene(p, { time, draws: true }).draws.map((d) => d.asset);
  assert.deepEqual(order(310), ['glint', 'base']);
  assert.deepEqual(order(311), ['base']);
  child.animations.blink.loop = true;
  assert.throws(() => reactions(s, { glint: child }, [rule]), /one-shot/);
  assert.throws(() => compileBodies(fixture('flag'), { recordBreaks: true }), /non-looping/);
});
