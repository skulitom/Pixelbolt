// Pair each existing fluid workload with the proposed larger one on this actual runner.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const [baseArg,newArg,capOnlyArg,out,...selected]=process.argv.slice(2);
const [base,candidate,capOnly]=[baseArg,newArg,capOnlyArg].map(p=>path.resolve(p));
const script=fileURLToPath(new URL('bench-fluid-sample.mjs',import.meta.url));
const inputs=JSON.parse(readFileSync(new URL('fluid-boundary-inputs.json',import.meta.url)));
const names=selected.length?selected:Object.keys(inputs);assert.ok(names.every(k=>Object.hasOwn(inputs,k)));
const build=root=>{const p=spawnSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'});assert.equal(p.status,0);return p.stdout.trim();};
const pin=build(base),head=build(candidate);assert.equal(build(capOnly),pin);
const report={node:process.version,platform:process.platform,cpu:os.cpus()[0].model,pin,head,rounds:5,cases:{}};
assert.ok(!existsSync(out));const save=()=>writeFileSync(out,JSON.stringify(report)+'\n');save();
function sample(mode,root,name,size,expect='admit'){
  const p=spawnSync(process.execPath,[script,mode,root,name,size,expect],{encoding:'utf8',windowsHide:true,timeout:110000,maxBuffer:48<<20});
  if(p.error)throw p.error;assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout);
}
const observe=f=>{try{return f();}catch(error){process.exitCode=1;return {incomplete:true,error:error.stack};}};
const common=(a,b,mode)=>{
  assert.equal(a.sourceHash,b.sourceHash);assert.equal(a.work,b.work);
  if(mode==='kernel'){assert.equal(a.hash,b.hash);assert.equal(a.frames,b.frames);return;}
  assert.equal(a.handshakeControl,b.handshakeControl);assert.equal(a.replyHash,b.replyHash);
  assert.equal(a.replyBytes,b.replyBytes);assert.deepEqual(a.files,b.files);assert.equal(a.filesHash,b.filesHash);
};
for(const name of names){
 const records=report.cases[name]={controls:{},refusals:{},observations:{original:[],proposed:[]}};
 try{
   // The unmodified pin checks old sizes. Its copy with the one numeric limit edited checks newly admitted outputs.
   // Use the current engine at the old size as a second control, including the complete tool handshake.
   for(const [size,ref,other] of [['old',base,candidate],['new',capOnly,candidate]]){
     const sides=records.controls[size]={};
     for(const [label,root] of [['reference',ref],['candidate',other]]){
       const x=sides[label]={};
       for(const mode of ['kernel','mcp']){x[mode]=observe(()=>sample(mode,root,name,size));save();}
     }
   }
   for(const mode of ['kernel','mcp']){records.refusals[mode]=observe(()=>sample(mode,base,name,'new','refuse'));save();}
   for(let round=0;round<5;round++){
     for(const side of round%2?['proposed','original']:['original','proposed']){
       const root=side==='original'?base:candidate,size=side==='original'?'old':'new',row={};
       records.observations[side].push(row);
       for(const mode of ['kernel','mcp','memory']){
         row[mode]=observe(()=>sample(mode,root,name,size));save();
       }
     }
   }
   for(const size of ['old','new']){
     const {reference,candidate:control}=records.controls[size];
     for(const mode of ['kernel','mcp']){
       assert.ok(!reference[mode].incomplete&&!control[mode].incomplete);
       assert.ok(!reference[mode].deadline&&!control[mode].deadline,'both same-size output controls must finish');
       common(reference[mode],control[mode],mode);
     }
   }
   assert.ok(records.refusals.kernel.error.message.includes('more than 400 million')&&records.refusals.mcp.rawFailure);
   assert.deepEqual(records.refusals.mcp.files,[]);
   for(const [side,rows] of Object.entries(records.observations)){
     assert.equal(rows.length,5);const ref=records.controls[side==='original'?'old':'new'].reference;
     for(const row of rows){
       for(const mode of ['kernel','mcp','memory']){
         const v=row[mode];assert.ok(!v.incomplete&&v.ms>0);
         const anchor=mode==='kernel'?ref.kernel:ref.mcp;
         if(!v.deadline&&!anchor.deadline)common(anchor,v,mode);
         if(side==='proposed'&&mode!=='kernel'){assert.ok(!v.deadline&&v.ms<50000);}
       }
       if(side==='proposed')assert.ok(row.kernel.peakMiB<2048&&row.memory.memory.upperBoundMB<2048);
     }
   }
   console.log(name+' verified original and expanded outputs, deadline and memory samples.');
 }catch(error){records.error=error.stack;process.exitCode=1;console.error(name,error.message);}finally{save();}
}

const liveScript=fileURLToPath(new URL('bench-fluid-warmup.mjs',import.meta.url));
function warm(root,name,form,mode,cap){
 const p=spawnSync(process.execPath,[liveScript,root,name,form,mode,String(cap)],{encoding:'utf8',windowsHide:true,timeout:110000,maxBuffer:8<<20});
 if(p.error)throw p.error;assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout);
}
report.live={};save();
for(const name of names.filter(n=>['campfire','water-wheel','lightning-pond'].includes(n)))for(const form of ['explicit','default']){
 const q=report.live[name+'-'+form]={original:[],proposed:[]};save();
 try{
  q.originalSize=observe(()=>warm(candidate,name,form,'old',404000000));q.extraSteps=observe(()=>warm(base,name,form,'stepped',400000000));save();
  q.pinnedRefusal=observe(()=>warm(base,name,form,'newly-refused',400000000));save();
  for(let round=0;round<5;round++){
   for(const side of round%2?['proposed','original']:['original','proposed']){
    const old=side==='original';q[side].push(observe(()=>warm(old?base:candidate,name,form,old?'old':'proposed',old?400000000:404000000)));save();
   }
  }
  for(const side of ['original','proposed']){
   const ref=side==='original'?q.originalSize:q.extraSteps;
   assert.equal(q[side].length,5);assert.ok(!ref.incomplete);
   for(const r of q[side]){assert.ok(!r.incomplete && r.ms>0 && r.peakMiB>0);assert.equal(r.hash,ref.hash);assert.equal(r.count,ref.count);assert.equal(r.work,ref.work);}
  }
  assert.ok(!q.pinnedRefusal.incomplete&&q.pinnedRefusal.error?.path==='live.warmup');
 }catch(error){q.error=error.stack;process.exitCode=1;console.error(name,form,error.message);}finally{save();}
}
