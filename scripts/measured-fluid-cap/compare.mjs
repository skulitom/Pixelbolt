// Compare complete outputs for the 145-frame and 146-frame Crate Splash on fresh native runtimes.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {cpus} from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {gzipSync,gunzipSync} from 'node:zlib';

const [command,...args]=process.argv.slice(2);
const script=fileURLToPath(import.meta.url);
const fixtures=JSON.parse(readFileSync(new URL('./crate.json',import.meta.url)));
const revisions=['c41222eed6b1f984ad80cae2a47311b5d0292be9','1cefe06ee7517880a958e990b32063af0c57ac7c'];
const git=(root,...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const mod=(root,relative)=>import(pathToFileURL(path.resolve(root,relative)));
function keep(file,data) {
  if(existsSync(file))assert.deepEqual(readFileSync(file),Buffer.from(data));
  else writeFileSync(file,data,{flag:'wx'});
}
function sample(root,mode,folder) {
  const argv=[script,'sample',root,mode,folder];
  return JSON.parse(execFileSync(process.execPath,argv,{encoding:'utf8',windowsHide:true,timeout:120000,maxBuffer:2**22}));
}
if(command==='sample') {
  const [root,mode,folder]=args;
  const {compileFluid}=await mod(root,'src/fluid.js');
  const {resultHash}=await mod(path.resolve(process.env.PIXELBOLT_HASH_ROOT),'scripts/bench-hash.mjs');
  const spec=mode==='refuse'?fixtures.new:fixtures[mode];
  const tiny={format:'pixelforge-fluid',version:1,name:'test',width:8,height:8,palette:{s:'#888'},effects:{gas:{kind:'gas',frames:2,emitters:[{at:[4,4],radius:1,rate:1,density:1}],look:[{field:'density',colors:['s'],thresholds:[0.2]}]}}};
  const source=mode==='smoke'?tiny:spec.source;
  if(spec)assert.equal(resultHash(source),spec.hash);
  if(mode==='refuse') {
    let failure;try{compileFluid(source);}catch(error){failure={name:error.name,path:error.path,message:error.message};}
    assert.equal(failure?.name,'PixelError');assert.match(failure.message,/more than 400 million/);
    console.log(JSON.stringify({failure,source:spec.hash}));
  }else {
    const value=compileFluid(source),bytes=Buffer.from(JSON.stringify(value)),hash=resultHash(value);
    assert.equal(value.recipe.frames.length,mode==='old'?145:mode==='new'?146:2);
    const dest=path.join(folder,hash+'.json.gz');
    if(existsSync(dest))assert.deepEqual(gunzipSync(readFileSync(dest)),bytes);else keep(dest,gzipSync(bytes));
    console.log(JSON.stringify({hash,source:resultHash(source),jsonSHA256:sha256(bytes),recipe:resultHash(value.recipe),metadata:resultHash(value.metadata),frames:value.recipe.frames.length}));
  }
}else{
  assert.ok(['run','smoke'].includes(command));
  const [pin,product,folder]=args.map(v=>path.resolve(v));
  assert.notEqual(pin,product);assert.ok(!folder.startsWith(pin+path.sep) && !folder.startsWith(product+path.sep));
  mkdirSync(folder,{recursive:true});
  const roots=[pin,product];process.env.PIXELBOLT_HASH_ROOT=product;
  const report={node:process.version,platform:process.platform,arch:process.arch,cpu:cpus()[0].model,
    commit:revisions,fixtureSHA256:sha256(readFileSync(new URL('./crate.json',import.meta.url))),controls:{},changes:[],rows:[]};
  for(const [i,root] of roots.entries()) {
    assert.equal(git(root,'rev-parse','HEAD'),revisions[i]);assert.equal(git(root,'status','--porcelain','--untracked-files=no'),'');
    report.controls[i]={newRefusal:sample(root,'refuse',folder),original:sample(root,command==='smoke'?'smoke':'old',folder)};
  }
  assert.deepEqual(report.controls[0].newRefusal,report.controls[1].newRefusal);
  if(command==='smoke'){
    assert.deepEqual(report.controls[0].original,report.controls[1].original);console.log(JSON.stringify(report.controls));
  }else{
    for(const root of roots) {
      const name='src/fluid-grid.js',file=path.join(root,name),before=readFileSync(file,'utf8'),needle='work: 400000000 }';
      assert.equal(before.split(needle).length,2);
      const after=before.replace(needle,'work: 404000000 }');writeFileSync(file,after);
      assert.equal(git(root,'diff','--name-only'),name);assert.equal(git(root,'diff','--check'),'');
      report.changes.push({before:sha256(before),after:sha256(after)});
    }
    for(const [mode,count] of [['old',2],['new',8]])for(let round=0;round<count;round++){
      for(const side of round%2?[1,0]:[0,1]){
        const output=sample(roots[side],mode,folder);
        report.rows.push({mode,round,side,output});
        writeFileSync(path.join(folder,'observations.json'),JSON.stringify(report,null,2)+'\n');
      }
    }
    report.distinct={};
    for(const mode of ['old','new']){
      const values=report.rows.filter(r=>r.mode===mode).map(r=>r.output.hash);
      if(mode==='old')values.push(...Object.values(report.controls).map(v=>v.original.hash));
      report.distinct[mode]=[...new Set(values)].sort();
    }
    report.passed=Object.values(report.distinct).every(values=>values.length===1);
    keep(path.join(folder,'checked.json'),JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify(report.distinct));
    if(!report.passed)process.exitCode=1;
  }
}
