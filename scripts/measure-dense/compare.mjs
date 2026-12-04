// Run each full dense pile in an independent compiler process, balancing all six orders of the three implementations.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const [mode,...args]=process.argv.slice(2), self=fileURLToPath(import.meta.url);
const plan=JSON.parse(readFileSync(new URL('./plan.json',import.meta.url)));
const files=JSON.parse(readFileSync(new URL('./body-cases.json',import.meta.url)));
const sha=b=>createHash('sha256').update(b).digest('hex');
if(mode==='sample'){
  const [root,label,size]=args;
  assert.equal(sha(readFileSync(resolve(root,'src/bodies.js'))),plan.sources[label]);
  const source=files.subpixels[size];
  assert.equal(source.effects.fall.frames,size==='new'?226:223);
  const { compileBodies }=await import(pathToFileURL(resolve(root,'src/bodies.js')));
  const { resultHash }=await import(pathToFileURL(resolve(root,'scripts/bench-hash.mjs')));
  const start=performance.now(), value=compileBodies(source,{stats:true});
  const ms=performance.now()-start,peakMiB=process.resourceUsage().maxRSS/1024;
  const hash=resultHash(value);
  assert.equal(hash,plan.hashes[size]);assert.equal(value.work.estimatedUpdates,files.subpixels.price[size]);
  console.log(JSON.stringify({label,size,work:value.work.estimatedUpdates,hash,frames:value.recipe.frames.length,peakMiB,ms}));
}else{
  assert.equal(mode,'measure');
  const [out,...dirs]=args;assert.equal(dirs.length,3);
  const labels=['published','velocities','adjacent'];
  const roots=Object.fromEntries(labels.map((s,i)=>[s,resolve(dirs[i])]));
  const rows=[];const orders=['012','120','201','210','021','102'];
  assert.equal(new Set(orders).size,6);
  for(const [i,order] of orders.entries()) {
    for(const id of order){
      const label=labels[Number(id)];
      const proc=spawnSync(process.execPath,[self,'sample',roots[label],label,plan.measuredSize],{encoding:'utf8',timeout:240000,maxBuffer:1024*1024,windowsHide:true});
      if(proc.error)throw proc.error;
      assert.equal(proc.status,0,proc.stderr||proc.stdout);assert.equal(proc.stderr,'');
      const v=JSON.parse(proc.stdout.trim());assert.equal(v.label,label);
      rows.push({round:i,order,...v});console.log(i,label,Math.round(v.ms),v.peakMiB.toFixed(1));
      const report={plan,workflow:process.env.GITHUB_SHA,node:process.version,platform:process.platform,arch:process.arch,rows};
      writeFileSync(out+'.tmp',JSON.stringify(report,null,2)+'\n');renameSync(out+'.tmp',out);
    }
  }
}
