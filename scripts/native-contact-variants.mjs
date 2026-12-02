// Compare three solver changes on the same admitted pile. Each sample starts a fresh node process.
// Keep the original input, work charge and complete output hash in every row.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {cpSync,mkdtempSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {tmpdir,cpus} from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resultHash} from './bench-hash.mjs';

const here=fileURLToPath(new URL('.', import.meta.url));
const self=fileURLToPath(import.meta.url);
const manifest=JSON.parse(readFileSync(path.join(here,'contact-variants/reference.json')));
function launch(executable,args,cwd){
 const child=spawnSync(executable,args,{cwd,encoding:'utf8',windowsHide:true,maxBuffer:8<<20});
 if(child.error)throw child.error;
 assert.equal(child.status,0,child.stderr||child.stdout);
 return child.stdout;
}
if(process.argv[2]==='--sample'){
 const {compileBodies}=await import(pathToFileURL(path.resolve(process.argv[3],'src/bodies.js')));
 const start=performance.now(),cpu=process.cpuUsage();
 const value=compileBodies(manifest.source,{stats:true});
 const ms=performance.now()-start,cost=process.cpuUsage(cpu),peakMiB=process.resourceUsage().maxRSS/1024;
 assert.equal(value.work.estimatedUpdates,399580320);
 const hash=resultHash(value);
 assert.equal(hash,manifest.hash);
 console.log(JSON.stringify({ms,cpuMs:(cost.user+cost.system)/1000,peakMiB,hash,frames:value.recipe.frames.length,work:value.work.estimatedUpdates}));
}else{
 const root=path.resolve(here,'..'),out=path.resolve(process.argv[2]);
 const folder=mkdtempSync(path.join(tmpdir(),'pixelbolt-contact-choices-'));
 const roots={},variants=['release','points','awake','sweep'];
 const report={parent:manifest.parent,host:process.platform,arch:process.arch,node:process.version,cpu:cpus()[0].model,sourceHash:resultHash(manifest.source),controls:{},rounds:[]};
 writeFileSync(out,JSON.stringify(report)+'\n',{flag:'wx'});
 const save=()=>writeFileSync(out,JSON.stringify(report,null,2)+'\n');
 for(const name of variants){
  const dir=roots[name]=path.join(folder,name);
  mkdirSync(dir);
  cpSync(path.join(root,'src'),path.join(dir,'src'),{recursive:true});
  cpSync(path.join(root,'package.json'),path.join(dir,'package.json'));
  if(name!=='release')launch('git',['apply','--no-index','--whitespace=error',path.join(here,'contact-variants',name+'.patch')],dir);
  const sha=createHash('sha256').update(readFileSync(path.join(dir,'src/bodies.js'))).digest('hex');
  assert.equal(sha,manifest.modules[name]);
  if(name!=='release'){
   report.controls[name]=launch(process.execPath,[path.join(here,'contact-variants/control.mjs'),roots.release,dir],root).trim();
   assert.match(report.controls[name],/92 complete body outputs/);assert.match(report.controls[name],/1080 complete wake-chain states/);save();
  }
 }
 const orders=[[0,1,3,2],[1,2,0,3],[2,3,1,0],[3,0,2,1]];
 for(const order of [...orders,...orders.slice().reverse()]){
  const round={};report.rounds.push(round);
  for(const i of order){
   const name=variants[i];
   try{round[name]=JSON.parse(launch(process.execPath,[self,'--sample',roots[name]],root));console.log(report.rounds.length,name,Math.round(round[name].ms)+' ms');}
   catch(error){round[name]={error:error.stack};process.exitCode=1;}
   save();
  }
 }
}
