// Time ordinary public MCP calls with the production timeout on the two previously affected runner types.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const [base,candidate,output]=process.argv.slice(2).map(x=>path.resolve(x));
const script=fileURLToPath(new URL('./bench-body-domain.mjs',import.meta.url));
const report={node:process.version,platform:process.platform,arch:process.arch,samples:[]};
writeFileSync(output,JSON.stringify(report)+'\n',{flag:'wx'});
for(let round=0;round<3;round++){
  const entries=round%2?[['proposed',candidate,'new'],['original',base,'old']]:[['original',base,'old'],['proposed',candidate,'new']];
  for(const [side,root,size] of entries){
    const call=spawnSync(process.execPath,[script,'--plain',root,'subpixels',size],{encoding:'utf8',windowsHide:true,timeout:90000});
    assert.equal(call.status,0,call.error?.message||call.stderr);
    const result=JSON.parse(call.stdout);
    report.samples.push({round:round+1,side,...result});
    writeFileSync(output,JSON.stringify(report,null,2)+'\n');
    console.log(side,round+1,Math.round(result.ms),result.deadline?'public deadline':'completed');
  }
}
