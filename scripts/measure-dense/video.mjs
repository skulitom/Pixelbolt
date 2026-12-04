import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createBodiesSequence as base } from '../../../baseline/src/sequence.js';
import { createBodiesSequence as candidate } from '../../src/sequence.js';
const seed = JSON.parse(readFileSync(new URL('../../examples/bouncing-pixel.bodies.json', import.meta.url)));
let count = 0;
async function delivered(build, source, opts, limits = {}) {
  const value = await build(source, opts, limits), files = [];
  for (const [name, item] of value.files) files.push([name, typeof item === 'function' ? await item() : item]);
  return { files, info: value.info, owns: value.owns };
}
for (const alpha of ['00','01','80','ff']) for (const frames of [2,3,4]) {
  const source = structuredClone(seed), effect = Object.values(source.effects)[0];
  effect.frames = frames;
  source.palette.y = '#b339ea' + alpha;
  for (const settings of [{scale:1},{scale:2},{size:[163,149]},{size:[411,210],fit:'cover',offset:[-5,8]},{size:[70,50],fit:'cover',align:'bottom-right',offset:[3,-6]},{size:[256,132],background:'#907897'},{size:[297,145],fps:60,seconds:0.3}]) {
    const options = {fps:25,...settings};
    assert.deepEqual(await delivered(candidate,source,options), await delivered(base,source,options)); count++;
  }
}
for (const [options, limits] of [[{fps:25,size:[2000,1000]}, {budget:100}], [{fps:0},{}], [{fps:25,size:[5000,5000]},{}], [{fps:25, loops:2},{}]]) {
  const collect = async fn => {try { return await delivered(fn,seed,options,limits); } catch (e) { return {error:e.message,path:e.path,code:e.code}; }};
  assert.deepEqual(await collect(candidate), await collect(base)); count++;
}
console.log(count + ' body deliveries and refusal controls matched, including metadata, ownership and numbered PNGs.');
