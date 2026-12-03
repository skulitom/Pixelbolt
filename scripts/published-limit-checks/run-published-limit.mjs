// Measure the actual product checkout while the detached harness and its inputs stay separately identifiable.
import assert from 'node:assert/strict';
import {spawnSync,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const [kind,left,right,revision,file,label,rounds]=process.argv.slice(2),folder=fileURLToPath(new URL('.',import.meta.url));
const wanted=revision==='published-sha'?process.env.PIXELBOLT_PUBLISHED_SHA:revision;
const baseline='c41222eed6b1f984ad80cae2a47311b5d0292be9';
const expectedSizes={fx:4,powder:4,sequence:6};
assert.ok(Object.hasOwn(expectedSizes,kind)&&/^[0-9a-f]{40}$/.test(wanted)&&wanted!==baseline);
assert.ok(label?Number.isInteger(Number(rounds))&&Number(rounds)>0:rounds===undefined);
const roots=[left,right].map(x=>path.resolve(x)),hash=x=>createHash('sha256').update(x).digest('hex');
function commits(){
  return roots.map((root,i)=>{
    const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
    const sha=git('rev-parse','HEAD');
    assert.equal(sha,[baseline,wanted][i]);assert.equal(git('status','--porcelain'),'');return sha;
  });
}
const proof=JSON.parse(readFileSync(new URL('./sources.json',import.meta.url)));
for(const [name,meta] of Object.entries(proof))assert.equal(hash(readFileSync(path.join(folder,name))),meta.harnessSHA256);
const target=path.resolve(file),before=commits();
assert.ok(!existsSync(target)&&!existsSync(target+'.provenance.json'));
const args=[path.join(folder,'bench-'+kind+'-allowance.mjs'),...roots,target,...(label?[label,rounds]:[])];
const call=spawnSync(process.execPath,args,{stdio:'inherit',windowsHide:true});
const after=commits();assert.deepEqual(before,after);
const metadata={kind,baseline,candidate:wanted,before,after,platform:process.platform,architecture:process.arch,node:process.version,
  exit:call.status,signal:call.signal,driverSHA256:hash(readFileSync(fileURLToPath(import.meta.url))),hashes:proof,reportSHA256:existsSync(target)?hash(readFileSync(target)):null,
  runId:process.env.GITHUB_RUN_ID??null,attempt:process.env.GITHUB_RUN_ATTEMPT??null,labels:label?[label]:null,rounds:Number(rounds??5)};
writeFileSync(target+'.provenance.json',JSON.stringify(metadata,null,2)+'\n',{flag:'wx'});
if(call.error)throw call.error;
assert.equal(call.status,0);
const report=JSON.parse(readFileSync(target));
assert.equal(report.rounds,metadata.rounds);assert.equal(Object.keys(report.cases).length,label?1:expectedSizes[kind]);
for(const c of Object.values(report.cases)){
  assert.ok(c.refused&&c.same&&!c.error);
  const mode=kind==='sequence'?'action':'compile';
  for(const [side,rows] of Object.entries(c.observations)){
    assert.equal(rows.length,report.rounds);
    for(const row of rows){
      assert.ok(row[mode].hash&&row[mode].ms>=0&&row[mode].peakMB>0);
      if(side==='original'){
        assert.equal(row[mode].hash,c.same[mode].hash);
        if(!row.mcp.deadline)assert.equal(row.mcp.tool,c.same.mcp.tool);
      }
      assert.ok(Array.isArray(row.memory.memory?.processes));
      assert.equal(row.memory.memory.processes.length,2);
      if(!row.mcp.deadline&&!row.memory.deadline)assert.equal(row.mcp.tool,row.memory.tool);
    }
  }
}
