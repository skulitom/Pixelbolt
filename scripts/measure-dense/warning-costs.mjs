// Count ordered initial warnings on the original fixture and measure full, unprofiled body compiles.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const hash = raw => createHash('sha256').update(raw).digest('hex');
const [mode, driverArg, aArg, bArg, destArg] = process.argv.slice(2);
const driver = path.resolve(driverArg), a = path.resolve(aArg), b = path.resolve(bArg);
const fixtures = JSON.parse(readFileSync(path.join(driver,'scripts/body-cases.json')));
const original = fixtures.subpixels.old;
const sample = async (root, input) => {
  const { compileBodies } = await import(pathToFileURL(path.join(root,'src/bodies.js')));
  return compileBodies(input,{stats:true});
};
function fixture(shape, count, gap) {
  const s = structuredClone(original), effect = s.effects.fall, [body] = effect.bodies;
  effect.frames=1;
  body.grid={count,step:[gap,gap]};
  if(count[0]===1)body.at=[s.width/2,s.height/2];
  if(shape==='circle'){body.shape='circle';body.radius=6;delete body.angle;delete body.size;}
  return s;
}
if(mode==='checks'){
  const rows=[];
  for(const shape of ['circle','box'])for(const count of [[1,1],[2,2],[5,3],[9,5]])for(const gap of [2,8,30]){
    const input=fixture(shape,count,gap);
    const first=await sample(a,input),second=await sample(b,input);
    assert.deepEqual(first,second);assert.equal(JSON.stringify(first),JSON.stringify(second));
    const warnings=first.metadata.effects.fall.warnings??[];
    const overlaps=warnings.filter(w=>w.includes(' starts inside '));
    assert.equal(new Set(overlaps).size,overlaps.length);
    rows.push({shape,count,gap,warnings:overlaps.length,order:hash(JSON.stringify(overlaps)),value:hash(JSON.stringify(first))});
  }
  assert.ok(rows.some(v=>v.warnings===0) && rows.some(v=>v.warnings>50));
  mkdirSync(destArg,{recursive:true});writeFileSync(path.join(destArg,'warning-controls.json'),JSON.stringify(rows,null,2)+'\n',{flag:'wx'});
}else if(mode==='startup'){
  const input=structuredClone(original);input.effects.fall.frames=1;
  const { compileBodies }=await import(pathToFileURL(path.join(a,'src/bodies.js')));
  const start=performance.now(), result=compileBodies(input,{stats:true}), ms=performance.now()-start;
  const warnings=result.metadata.effects.fall.warnings??[];
  const overlaps=warnings.filter(s=>s.includes(' starts inside '));
  assert.ok(overlaps.length>1000 && new Set(overlaps).size===overlaps.length);
  console.log(JSON.stringify({ms,peakMB:process.resourceUsage().maxRSS/1024,warningCount:overlaps.length,order:hash(JSON.stringify(overlaps)),hash:hash(JSON.stringify(result))}));
}else{
  assert.equal(mode,'prices');const rows=[];mkdirSync(destArg,{recursive:true});
  for(let round=1;round<=5;round++)for(const side of round%2?['baseline','candidate']:['candidate','baseline']){
    const root=side==='baseline'?a:b;
    for(const workload of ['startup','full']){
      const args=workload==='full'?[path.join(driver,'scripts/bench-body-contacts.mjs'),'--sample',root,'subpixels','old','admit']:[process.argv[1],'startup',driver,root,root];
      const cp=spawnSync(process.execPath,args,{encoding:'utf8',windowsHide:true});assert.ifError(cp.error);assert.equal(cp.status,0,cp.stderr);assert.equal(cp.stderr,'');
      const result=JSON.parse(cp.stdout);assert.ok(result.ms>0 && result.peakMB>0);
      if(workload==='full')assert.equal(result.hash,fixtures.subpixels.expectedOldHash);
      else if(rows.length){const previous=rows.find(v=>v.workload===workload);assert.equal(result.order,previous.order);assert.equal(result.hash,previous.hash);}
      rows.push({round,side,workload,...result});writeFileSync(path.join(destArg,'compiler.json'),JSON.stringify(rows,null,2)+'\n');
      console.log(round,side,workload,Math.round(result.ms),result.warningCount??result.frames);
    }
  }
}
