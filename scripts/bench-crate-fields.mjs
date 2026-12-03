// Compare the original 145-frame Crate Splash input on the two published revisions.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const [base,main,dest]=process.argv.slice(2);
const root=path.resolve(dest),work=path.resolve('measured-fields');
mkdirSync(root,{recursive:true});mkdirSync(work,{recursive:true});
const here=name=>fileURLToPath(new URL(name,import.meta.url));
const read=f=>JSON.parse(readFileSync(f));
const hash=b=>createHash('sha256').update(b).digest('hex');
const scalar=read(here('./crate-pinned-ordered-cells.json')).frames;
const sha=cwd=>{const p=spawnSync('git',['rev-parse','HEAD'],{cwd,encoding:'utf8'});assert.equal(p.status,0,p.stderr);return p.stdout.trim();};
const result={cpu:os.cpus()[0].model,platform:process.platform,arch:process.arch,node:process.version,revisions:{reference:sha(base),main:sha(main)},captures:[],replays:[]};
function run(args){const p=spawnSync(process.execPath,args,{encoding:'utf8',timeout:100000});if(p.error)throw p.error;assert.equal(p.status,0,p.stderr);}
function checkpoint(){writeFileSync(path.join(root,'results.json'),JSON.stringify(result));}
const replays={};
for(let round=0;round<14;round++){
  const roots=[['reference',base],['main',main]];
  for(const [side,repo] of (round%2?roots.reverse():roots)){
    const target=path.join(work,side+'-'+round);const file=target+'.json',buffer=target+'.json.gz';
    run([here('./bench-crate-frame-observe.mjs'),repo,here('./fluid-boundary-inputs.json'),'old',file,buffer]);
    const value=read(file),bytes=readFileSync(buffer),digest=hash(bytes);
    const stored=path.join(root,digest+'.json.gz');
    if(!existsSync(stored))writeFileSync(stored,bytes,{flag:'wx'});
    assert.equal(value.frames.length,12);
    const changes=value.frames.flatMap((v,i)=>{
      const wanted=scalar[i],fields=Object.keys(wanted.cellHash).filter(k=>wanted.cellHash[k]!==v.cellHash[k]);
      const figureMatches=JSON.stringify(wanted.figure)===JSON.stringify(v.figure);
      return !fields.length&&figureMatches&&v.rawMass===wanted.rawMass&&v.figure.amount===v.orderedAmount?[]:
        [{index:i,fields,expectedAmount:wanted.figure.amount,amount:v.figure.amount,orderedAmount:v.orderedAmount,originalOrdered:wanted.orderedAmount,figureMatches}];
    });
    result.captures.push({side,round,digest,changes,value});checkpoint();
    replays[digest]??={buffer,file};
  }
}
for(const [id,{buffer,file}] of Object.entries(replays)){
  for(const [side,repo] of [['reference',base],['main',main]])for(let round=0;round<6;round++){
    const out=path.join(work,id+'-'+side+'-'+round+'.json');
    run([here('./bench-crate-measure-replay.mjs'),repo,buffer,file,out]);
    result.replays.push({id,side,round,...read(out)});checkpoint();
  }
}
console.log(result.captures.length+' twelve-frame observations, '+Object.keys(replays).length+' distinct input captures and '+result.replays.length+' frame replay checks');
