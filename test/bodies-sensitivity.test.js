import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { compileBodies } from '../src/bodies.js';

const root = fileURLToPath(new URL('../', import.meta.url));

// docs/physics-model.md section 13 tells readers to judge a bodies setup over nearby sizes, with ring-escape's ball as
// the example. Same source, same frames; half a pixel of radius, another match.
test('the documented ring-escape radii give the escapes the physics model names', async () => {
  const source = JSON.parse(await readFile(new URL('../examples/ring-escape.bodies.json', import.meta.url), 'utf8'));
  const escaped = radius => {
    const copy = structuredClone(source);
    copy.effects['ring-escape'].bodies[0].radius = radius;
    return compileBodies(copy).metadata.effects['ring-escape'].escaped;
  };
  assert.deepEqual(escaped(3), [{ body: 'ball', frame: 185 }]);
  assert.deepEqual(escaped(3.5), [{ body: 'ball', frame: 175 }]);
  assert.deepEqual(escaped(3.25), []);
  assert.deepEqual(escaped(3), [{ body: 'ball', frame: 185 }], 'the same source gives the same match again');
  const model = await readFile(`${root}docs/physics-model.md`, 'utf8');
  assert.match(model, /`ring-escape` example a ball of radius 3 gets out of the ring on frame 185, one of 3\.5 on frame 175, and one of 3\.25 not at all/);
});
