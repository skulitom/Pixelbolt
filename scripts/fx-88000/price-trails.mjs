// Compare the same published kernel as the full native matrix, with all six orderings balanced twice.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync,writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { resolve } from 'node:path';
const [original,current,trial,sampler,out,...limits]=process.argv.slice(2);
const n=Number(limits[0]??12);assert.ok([6,12].includes(n));
function git(root,...args){const p=spawnSync('git',args,{cwd:root});assert.equal(p.status,0);return p.stdout;}
const revisions=[original,current,trial].map(root=>git(root,'rev-parse','HEAD').toString().trim());
assert.equal(revisions[0],'c41222eed6b1f984ad80cae2a47311b5d0292be9');assert.equal(revisions[1],'7376928db63530e07514c1690d7e8af540b9f3ee');assert.equal(revisions[2],revisions[1]);
assert.equal(git(original,'status','--porcelain').length,0);assert.equal(git(current,'status','--porcelain').length,0);
assert.equal(git(trial,'diff','--name-only').toString().trim(),'src/fx.js');
const sha=b=>createHash('sha256').update(b).digest('hex');
const probe=(root,size,refuse=false)=>{
  const p=spawnSync(process.execPath,[resolve(sampler),'--sample',resolve(root),'trail',size,refuse?'refuse':'admit'],{encoding:'utf8',windowsHide:true});
  assert.equal(p.status,0,p.stderr);assert.equal(p.stderr,'');return JSON.parse(p.stdout);
};
const pin=probe(original,'old'),same=probe(current,'old'),sameTrial=probe(trial,'old'),proposed=probe(current,'new'),proposedTrial=probe(trial,'new');
assert.equal(pin.hash,same.hash);assert.equal(same.hash,sameTrial.hash);assert.equal(proposed.hash,proposedTrial.hash);
const over=probe(current,'over',true),overTrial=probe(trial,'over',true);
assert.deepEqual(over,overTrial);
const originalRefusal=probe(original,'new',true);
const orders=[[0,1,2],[2,1,0],[1,2,0],[0,2,1],[2,0,1],[1,0,2]];
const configs=[[original,'old',pin.hash],[current,'new',proposed.hash],[trial,'new',proposed.hash]];
const rounds=[];
for(let i=0;i<n;i++) {
  const order=orders[i%orders.length];
  const values=[];
  for(const j of order) {
    const [root,size,expected]=configs[j];
    const v=probe(root,size);
    assert.equal(v.hash,expected);assert.equal(v.frames,200);assert.ok(v.ms>0&&v.peakMB>0);
    values[j]=v;
  }
  rounds.push({order,values});
}
const report={node:process.version,platform:process.platform,arch:process.arch,cpu:cpus()[0].model,
  revisions,source:configs.map(([root])=>sha(readFileSync(resolve(root,'src/fx.js')))),sampler:sha(readFileSync(sampler)),
  controls:{pin,same,sameTrial,proposed,proposedTrial,over,overTrial,originalRefusal},rounds};
writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(n,'balanced three-way compiler rounds');
