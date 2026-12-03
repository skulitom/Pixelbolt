// Confirm both previously published limits, the newly admitted bytes against a cap-only pin and the next refusal.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [pin, previous, proposal, rawReference, out] = process.argv.slice(2);
const bench=fileURLToPath(new URL('./bench-fx-allowance.mjs',import.meta.url));
const cases=JSON.parse(readFileSync(new URL('./fx-cases.json',import.meta.url)));
const reference=path.resolve(rawReference);
assert.equal(path.basename(reference),'reference');
assert.equal(process.env.GITHUB_ACTIONS,'true');
const fx=path.join(reference,'src/fx.js'),raw=readFileSync(fx,'utf8'),old='operations: 20000, simulated: 80000';
assert.equal(raw.split(old).length,2);
writeFileSync(fx,raw.replace(old,'operations: 20000, simulated: 88000'));
function observe(key,root,look,size,expect) {
  const r=spawnSync(process.execPath,[bench,key,path.resolve(root),look,size,expect],{windowsHide:true,timeout:95000,maxBuffer:32<<20,encoding:'utf8'});
  assert.equal(r.status,0,r.stderr || r.error?.message);return JSON.parse(r.stdout);
}
const results={};
writeFileSync(out,'{}\n',{flag:'wx'});
for(const name of Object.keys(cases)) {
  const rows=results[name]={};
  for(const [label,root,size,expect] of [
    ['before',pin,'old','admit'],['previous',previous,'current','admit'],['same-previous',proposal,'current','admit'],
    ['reference',reference,'new','admit'],['larger',proposal,'new','admit'],['pinned-refusal',pin,'new','refuse'],
    ['previous-refusal',previous,'new','refuse'],['next-refusal',proposal,'over','refuse']
  ]) {
    const r=rows[label]={compile:observe('--sample',root,name,size,expect),tool:observe(expect==='refuse'?'--check-mcp':'--plain',root,name,size,expect)};
    assert.ok(r.tool.ms<50000 && !r.tool.deadline && !r.tool.incomplete);
    if(expect==='refuse') {
      const cap={'pinned-refusal':'80,000','previous-refusal':'84,000','next-refusal':'88,000'}[label]+' a compile may simulate';
      assert.ok(r.compile.error.message.includes(cap) && JSON.stringify(r.tool.refusal).includes(cap));
    }
    writeFileSync(out,JSON.stringify(results)+'\n');
  }
  for(const [a,b] of [['previous','same-previous'],['reference','larger']]) {
    assert.equal(rows[a].compile.hash,rows[b].compile.hash);
    assert.equal(rows[a].tool.tool,rows[b].tool.tool);
    assert.equal(rows[a].tool.raw.split('\n')[1],rows[b].tool.raw.split('\n')[1]);
    assert.deepEqual(rows[a].tool.files,rows[b].tool.files);
  }
  console.log(name,'passed both limits and the pinned output comparison');
}
