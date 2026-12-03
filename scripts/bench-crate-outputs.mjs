// Repeat the native crate compile in fresh processes. Keep each distinct complete value and its provenance.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync,existsSync,unlinkSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {resultHash} from './bench-hash.mjs';

const [baseline,candidate,destination]=process.argv.slice(2);
const folder=path.resolve(destination);
mkdirSync(folder,{recursive:true});
const ordinary=fileURLToPath(new URL('./bench-fluid-sample.mjs',import.meta.url));
const captured=fileURLToPath(new URL('./bench-fluid-saved-value.mjs',import.meta.url));
const ledger={node:process.version,arch:process.arch,platform:process.platform,cpu:os.cpus()[0].model,reads:[]};
const raw=path.join(folder,'working.json');
for(const size of ['old','new']){
  const rounds=size==='new'?8:2;
  for(let round=0;round<rounds;round++){
    const sides=[['reference',baseline],['candidate',candidate]];
    for(const [side,root] of (round%2?sides.reverse():sides)){
      const capture=round>0;
      const x=spawnSync(process.execPath,[capture?captured:ordinary,'kernel',root,'crate-splash',size],{
        env:{...process.env,PIXELBOLT_CRATE_TRACE:raw},encoding:'utf8',windowsHide:true,timeout:100000
      });
      if(x.error)throw x.error;
      assert.equal(x.status,0,x.stderr);
      const row=JSON.parse(x.stdout);
      assert.equal(row.frames,size==='old'?145:148);
      if(capture){
        const body=readFileSync(raw);const v=JSON.parse(body);
        assert.equal(resultHash(v),row.hash);
        const file=path.join(folder,row.hash+'.json.gz');
        if(!existsSync(file))writeFileSync(file,gzipSync(body),{flag:'wx'});
        row.jsonSHA256=createHash('sha256').update(body).digest('hex');
        row.recipe=resultHash(v.recipe);row.metadata=resultHash(v.metadata);
        unlinkSync(raw);
      }
      ledger.reads.push({side,size,round,capture,...row});
      writeFileSync(path.join(folder,'results.json'),JSON.stringify(ledger,null,2));
      console.log(size,round,side,row.hash);
    }
  }
}
