// Keep the caller's observable body traversal on the public world while pricing the identical owned work.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import * as base from '../../../baseline/src/bodies.js';
const url = new URL('../../src/bodies.js', import.meta.url);
const marker = 'if (packed) packed(true, iterations);';
const code = readFileSync(url, 'utf8');
assert.equal(code.split(marker).length, 2);
const active = { sweeps: 0, contacts: 0 };
globalThis.observePackedContacts = n => { active.sweeps++; active.contacts += n; };
const instrumented = code.replace(/from '(\.\/[^']+)'/g, (_, rel) => 'from ' + JSON.stringify(new URL(rel, url).href))
  .replace(marker, 'if (packed) { globalThis.observePackedContacts(contacts.length); packed(true, iterations); }');
const trial = await import('data:text/javascript;base64,' + Buffer.from(instrumented).toString('base64'));
const full = JSON.parse(readFileSync(new URL('../../../driver/scripts/body-cases.json', import.meta.url))).subpixels.old;
assert.equal(full.effects.fall.frames, 223);
const source = structuredClone(full);
source.effects.fall.frames = 3;
source.effects.fall.substeps = 2;
const captured = mod => {
  const ctx = { width: source.width, height: source.height, symbols: {}, palette: source.palette };
  const def = structuredClone(source.effects.fall);
  const bodies = mod.readBodies(def.bodies, 'bodies', ctx);
  const world = mod.createBodyWorld({ ...def, bodies, walls: { left: true, right: true, bottom: true, top: false }, obstacles: [] }, ctx);
  // Record the ordinary order of reads and writes on one caller-owned body throughout a dense solve.
  const hash = createHash('sha256'); const cell = Buffer.alloc(9);
  let writes = 0, reads = 0;
  for (const [id, name] of ['vx', 'vy', 'w'].entries()) {
    const object = world.bodies[Math.floor(world.bodies.length / 2)];
    let value = object[name];
    const record = (tag, v) => { cell[0] = tag; cell.writeDoubleLE(v, 1); hash.update(cell); };
    Object.defineProperty(object, name, {
      configurable: true, enumerable: true,
      get() { record(id, value); reads++; return value; },
      set(v) { record(id + 3, v); writes++; value = v; }
    });
  }
  const states = [];
  for (let frame = 1; frame < 3; frame++) {
    world.advance(frame);
    states.push(world.bodies.map(b => [b.x, b.y, b.c, b.s, b.vx, b.vy, b.w, b.asleep, b.sleepy]));
  }
  return { states, stats: world.stats, trace: hash.digest('hex'), reads, writes };
};
const expected = captured(base);
assert.deepStrictEqual(captured(trial), expected);
assert.ok(expected.reads > 100 && expected.writes > 10);
assert.deepEqual(active, { sweeps: 0, contacts: 0 });
const compiled = base.compileBodies(source, { stats: true });
assert.deepStrictEqual(trial.compileBodies(source, { stats: true }), compiled);
const baked = { ...active }; assert.ok(baked.sweeps >= 2 && baked.contacts > 1000);
const make = m => m.bodiesFrames(source, undefined, { scale: 2 });
const original = make(base), candidate = make(trial); let pixels = 0;
for (const index of [0, 2, 2]) {
  const a = original.image(index), b = candidate.image(index);
  assert.deepStrictEqual(b, a); pixels += b.length / 4;
  assert.deepStrictEqual(candidate.figures(), original.figures());
}
const video = { sweeps: active.sweeps - baked.sweeps, contacts: active.contacts - baked.contacts };
assert.ok(video.sweeps >= 2 && video.contacts > 1000);
delete globalThis.observePackedContacts;
const receipt = { node: process.version, public: { frames: expected.states.length, bodies: expected.states[0].length, reads: expected.reads, writes: expected.writes, trace: expected.trace }, compiled: baked, video: { ...video, pixels }, originalFrames: full.effects.fall.frames };
const output = 'diagnostics/ownership.json';
writeFileSync(output, JSON.stringify(receipt,null,2)+'\n', { flag: 'wx' }); console.log(JSON.stringify(receipt));
