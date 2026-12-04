// Exercise the exact two compiler blocks on every pair of integer points in and around a small canvas.
import assert from 'node:assert/strict';
import { readFileSync,writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
const [original,trial,out]=process.argv.slice(2);
const widths=[1,2,7],heights=[1,3,5],prefix='        const [fromX, fromY] = p.trail[Math.max(0, p.trail.length - 1 - e.trail.length)];';
function block(root) {
  const src=readFileSync(resolve(root,'src/fx.js'),'utf8');
  assert.equal(src.split(prefix).length,2);
  const head=src.indexOf(prefix)+prefix.length;
  const tail=src.indexOf('\n      }\n      // Tint',head);
  assert.ok(tail>head);
  const lines=src.slice(head,tail);
  return Function('traceLine','inside','fromX','fromY','X','Y','e','ops','operations',lines+'\n return operations;');
}
const [before,after]=[block(original),block(trial)];
const {traceLine}=await import(pathToFileURL(resolve(original,'src/craft.js')));
const types={stationary:0,line:0,clipped:0,outside:0},digest=createHash('sha256');
for(const W of widths)for(const H of heights) {
  const inside=(x,y)=>0<=x&&x<W&&0<=y&&y<H;
  for(let sx=-3;sx<W+3;sx++)for(let sy=-3;sy<H+3;sy++)for(let x=-3;x<W+3;x++)for(let y=-3;y<H+3;y++) {
    const seen=[before,after].map(run=>{const ops=[];const operations=run(traceLine,inside,sx,sy,x,y,{trail:{color:'λ'}},ops,173);return {ops,operations};});
    assert.deepEqual(seen[1],seen[0]);assert.equal(seen[0].operations,173+seen[0].ops.length);
    const kind=x===sx&&y===sy?'stationary':seen[0].ops[0]?.op==='line'?'line':seen[0].ops.length?'clipped':'outside';
    types[kind]++;digest.update(JSON.stringify([W,H,sx,sy,x,y,seen[0]]));
  }
}
assert.ok(Object.values(types).every(v=>v>0));
writeFileSync(out,JSON.stringify({types,cases:Object.values(types).reduce((a,b)=>a+b,0),sha256:digest.digest('hex')},null,2)+'\n',{flag:'wx'});
console.log(types);
