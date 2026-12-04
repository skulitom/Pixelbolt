// Exercise the packed solve with fixed and moving bodies and with real obstacle and canvas faces.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as control from '../../../baseline/src/bodies.js';
import * as trial from '../../src/bodies.js';
const fixture = JSON.parse(readFileSync(new URL('../../../driver/scripts/body-cases.json', import.meta.url))).subpixels.old;
const rows = [];
const hash = value => createHash('sha256').update(value).digest('hex');
for (const sign of [-1, 1]) for (const spin of [0, 4]) for (const enabled of [false, true]) {
  const source = structuredClone(fixture), effect = source.effects.fall;
  effect.frames = 4; effect.iterations = 6; effect.substeps = 2;
  source.symbols = { ledge: ['rrrrrrrrrrrrrrrr', 'rrrrrrrrrrrrrrrr'] };
  if (enabled) effect.obstacles = [{ symbol: 'ledge', x: 6, y: 18, draw: 'under' }];
  effect.bodies.push({ name: 'paddle', shape:'box', at:[15,16], size:[16,3], fixed:true,
    velocity: [sign * 0.5, 0], spin: sign * spin, fill:'r' });
  const a = control.compileBodies(source, {stats:true}), b = trial.compileBodies(source, {stats:true});
  assert.deepStrictEqual(a,b); assert.equal(JSON.stringify(a),JSON.stringify(b));
  const x = control.bodiesFrames(source), y = trial.bodiesFrames(source), images=[];
  for (const frame of [0,1,3,3]) {
    const original=x.image(frame), candidate=y.image(frame);
    assert.deepStrictEqual(candidate, original); assert.deepStrictEqual(y.figures(),x.figures());
    images.push(hash(original));
  }
  rows.push({ sign, spin, obstacle:enabled, value:hash(JSON.stringify(a)), images });
}
writeFileSync('diagnostics/varied.json',JSON.stringify(rows,null,2)+'\n',{flag:'wx'});
console.log(rows.length+' dense fixtures and '+rows.flatMap(r=>r.images).length+' streamed images and figures match.');
