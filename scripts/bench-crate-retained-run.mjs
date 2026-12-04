// Compare the original amount with all later observations in fresh compiler processes on the hosts that returned both values.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [reference,product,destination]=process.argv.slice(2);
const root=resolve(destination);
mkdirSync(root,{recursive:true});
function git(cwd,...args) {
  const r=spawnSync('git',args,{cwd,encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout.trim();
}
const sha=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const local=path=>fileURLToPath(new URL(path,import.meta.url));
const runner=local('./bench-crate-retained-observe.mjs');
const input=local('./fluid-boundary-inputs.json');
const expected=local('./crate-pinned-ordered-cells.json');
const roots=[['original',reference],['product',product]];
const revisions=Object.fromEntries(roots.map(([side,r])=>[side,git(r,'rev-parse','HEAD')]));
assert.equal(revisions.original,'c41222eed6b1f984ad80cae2a47311b5d0292be9');
assert.equal(revisions.product,'7376928db63530e07514c1690d7e8af540b9f3ee');
assert.ok(roots.every(([,r])=>git(r,'status','--porcelain')===''));
const notes={cpu:cpus()[0].model,node:process.version,arch:process.arch,platform:process.platform,
  revisions,driver:sha(runner),inputs:sha(input),reference:sha(expected),observations:[]};
for(const [mode,n] of [['prefix',24],['full',4]]) {
  for(let i=0;i<n;i++) {
    for(const [side,path] of (i%2 ? roots.slice().reverse() : roots)) {
      const member=mode+'-'+i+'-'+side+'.json';
      const file=join(root,member);
      const p=spawnSync(process.execPath,[runner,path,input,expected,mode,file],{encoding:'utf8',timeout:120000});
      if(p.error)throw p.error;
      assert.equal(p.status,0,p.stderr);
      const obs=JSON.parse(readFileSync(file));
      assert.equal(obs.mode,mode);assert.equal(obs.visits,mode==='prefix'?12:145);
      notes.observations.push({side,mode,round:i,member,hash:sha(file),visits:obs.visits,reads:obs.reads,
        departures:obs.different.length,fields:obs.prefixFieldChanges.length});
    }
  }
}
writeFileSync(join(root,'manifest.json'),JSON.stringify(notes,null,2)+'\n',{flag:'wx'});
console.log(notes.observations.length,'fresh compiles',notes.observations.reduce((n,r)=>n+r.visits,0),'frame measurements');
