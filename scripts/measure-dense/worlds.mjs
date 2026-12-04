import assert from 'node:assert/strict';
import * as A from '../../../baseline/src/bodies.js';
import {readFileSync} from 'node:fs';
const file = new URL('../../src/bodies.js',import.meta.url);
const instrumented=readFileSync(file,'utf8').replaceAll(/from '(\.\/[^']+)'/g, (_,rel) => "from '" + new URL(rel,file).href + "'")
  .replace('if (packed) packed(true, iterations);', 'if (packed) { globalThis.packedSubsteps++; globalThis.packedContacts+=contacts.length; packed(true, iterations); }');
globalThis.packedSubsteps=0;globalThis.packedContacts=0;
const B=await import('data:text/javascript;base64,'+Buffer.from(instrumented).toString('base64'));
const base=A.compileBodies,trial=B.compileBodies;
let count=0;
for (const total of [1,2,7,30,31,32,33,34,62,63,64,65,95,96,97,127,128,129,191,192,193,255,256]) {
  for (const mode of ['circle','box','mixed','staggered']) {
    const bodies=[];
    for(let first=0;first<total;first+=16) {
      const n=Math.min(16,total-first), row=first/16, box=mode==='box'||(mode==='mixed'&&row%2===1), step=mode==='staggered'?3.7:2.3;
      bodies.push({shape:box?'box':'circle', ...(box?{size:[2.8,3]}:{radius:1.65}),
        fill:row%2?'a':'b', at:[4+(row%3)*0.5,3+row*2.8],
        grid:{count:[n,1],step:[step,0]}, ...(mode==='staggered'&&row%3===1?{asleep:true}:{velocity:[row%3-1,0.5]})});
    }
    const doc={format:'pixelforge-bodies',version:1,name:'pile',width:68,height:64,palette:{a:'#567',b:'#eda'},effects:{pile:{frames:4,substeps:2,iterations:6,gravity:[0,0.3],bodies}}};
    const a=base(doc,{stats:true}),b=trial(doc,{stats:true});
    assert.deepEqual(b,a,total+' '+mode); count++;
  }
}
console.log(count+' complete body outputs and work figures match across bit boundaries and overlapping bins');

const context={width:80,height:64,symbols:{},palette:{k:'#332211',w:'#ffffff'}};
for (const lead of ['circle','box']) for (const gravity of [[0,0],[0,.3],[-.2,.15]]) for(const flip of [false,true]){
  const b=[{shape:lead,...(lead==='circle'?{radius:3}:{size:[6,6]}),at:[17,32],velocity:[1.7,.03],fill:'w'}];
  for(let k=0;k<8;k++)b.push({shape:'box',size:[4,4],at:[25+k*4,32],asleep:true,fill:'k'});
  if(flip)b.reverse();
  const make=mod=>mod.createBodyWorld({frames:90,substeps:4,iterations:6,obstacles:[],walls:{left:true,right:true,bottom:true,top:true},gravity,
    bodies:mod.readBodies(structuredClone(b),'bodies',context)},context);
  const original=make(A),changed=make(B);
  for(let frame=1;frame<=90;frame++){
    for(const world of [original,changed]){
      if(frame===45){const last=world.bodies[flip?0:8];last.asleep=false;last.sleepy=0;last.vx=-3.4;}
      world.advance(frame);
    }
    const values=world=>world.bodies.map(v=>[v.x,v.y,v.c,v.s,v.vx,v.vy,v.w,v.asleep,v.sleepy]);
    assert.deepEqual(values(changed),values(original));
    assert.deepEqual(changed.stats,original.stats);
  }
}
console.log('1080 complete wake-chain states and solver counters match');

// Existing piles exercise the object path. Compare the real dense source with the same short frame range.
const packedDoc = JSON.parse(readFileSync(new URL('../../../driver/scripts/body-cases.json',import.meta.url))).subpixels.old;
packedDoc.effects.fall.frames=3;
assert.deepEqual(trial(packedDoc,{stats:true}),base(packedDoc,{stats:true}));
assert.ok(globalThis.packedSubsteps>0 && globalThis.packedContacts>1000);
console.log(JSON.stringify({packedSubsteps:globalThis.packedSubsteps,packedContacts:globalThis.packedContacts}));
