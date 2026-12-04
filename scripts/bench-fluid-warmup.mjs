// Price creation of the live runner at the same work ceilings as a complete fluid compile.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { resultHash } from './bench-hash.mjs';

const [root, name, form, mode, ceiling] = process.argv.slice(2);
assert.ok(['explicit','default'].includes(form));
assert.ok(['refused','newly-refused','old','proposed','stepped'].includes(mode));
const data=JSON.parse(readFileSync(new URL('./fluid-boundary-inputs.json',import.meta.url)))[name];
const {createLiveFluid} = await import(pathToFileURL(resolve(root,'src/fluid.js')));
const unit=data.old.meter.work / data.old.meter.steps;
const cap=Number(ceiling);
assert.ok([400000000,404000000].includes(cap) && Number.isInteger(unit));
const allowed=Math.floor(cap/unit);
const oldSteps=Math.floor(400000000/unit), newSteps=Math.floor(404000000/unit);
const refused=mode==='refused'||mode==='newly-refused';
const count=mode==='refused'?allowed+1:mode==='old'?oldSteps:newSteps;
assert.ok(data.old.meter.steps===oldSteps && data.new.meter.steps===newSteps);
const source=structuredClone(data.old.source);
assert.equal(resultHash(source),data.old.hash);
if(form==='default')Object.values(source.effects)[0].frames=count;
const options=form==='default'?{}:{warmup:count};
if(refused) {
  assert.ok(count>allowed);
  let error;
  try { createLiveFluid(source,options); } catch(e) { error={name:e.name,message:e.message,...e}; }
  const text='live.warmup: warming up '+count+' frames'+(form==='default'?' (the default: one cycle)':'')+
    ' needs about '+Math.round(count*unit/1e6)+' million cell updates, more than '+cap/1e6+
    ' million; warm up at most '+allowed+' frames, or lower substeps or iterations';
  assert.deepEqual(error,{name:'PixelError',message:text,path:'live.warmup'});
  console.log(JSON.stringify({name,form,mode,allowed,count,work:count*unit,error,hash:resultHash(error)}));
} else {
  assert.ok(mode!=='stepped'||cap===400000000);
  const t=performance.now();
  const live=createLiveFluid(source, mode==='stepped'?{warmup:oldSteps}:options);
  if(mode==='stepped')live.step(newSteps-oldSteps);
  const ms=performance.now()-t,peakMiB=process.resourceUsage().maxRSS/1024;
  const capture=()=>({
    state:Object.fromEntries(Object.entries(live).filter(([,v])=>typeof v!=='function')),
    methods:Object.keys(live).filter(k=>typeof live[k]==='function').sort(),
    figures:live.measure(),image:live.render()
  });
  assert.equal(live.frame,count);
  const first=capture();
  assert.equal(first.image.rgba.length,source.width*source.height*4);
  assert.equal(first.image.keys.length,source.height);
  assert.equal(first.image.fluid.length,source.height);
  live.step();const second=capture();
  assert.equal(second.state.frame,count+1);
  console.log(JSON.stringify({name,form,mode,count,work:count*unit,ms,peakMiB,hash:resultHash([first,second])}));
}
