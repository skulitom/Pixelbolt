// Bind the measured output to clean product trees and both complete evidence files.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const mode = process.argv[2], candidate = process.env.PIXELBOLT_PRODUCT_SHA;
assert.ok(['before','after'].includes(mode) && /^[0-9a-f]{40}$/.test(candidate));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (root,...args) => execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
const revisions = {baseline:'c41222eed6b1f984ad80cae2a47311b5d0292be9',published:'1cefe06ee7517880a958e990b32063af0c57ac7c',candidate,reference:'c41222eed6b1f984ad80cae2a47311b5d0292be9',harness:process.env.GITHUB_SHA};
for (const [root,expected] of Object.entries(revisions)) {
  assert.equal(git(root,'rev-parse','HEAD'),expected);
  if (mode === 'after' && root === 'reference') {
    assert.equal(git(root,'diff','--name-only'),'src/fx.js');
    assert.equal(git(root,'ls-files','--others','--exclude-standard'),'');
    const orig = execFileSync('git',['show','HEAD:src/fx.js'],{cwd:root,encoding:'utf8'});
    assert.equal(readFileSync(root+'/src/fx.js','utf8').replaceAll('\r\n','\n'), orig.replace('simulated: 80000','simulated: 88000'));
  } else assert.equal(git(root,'status','--porcelain'),'');
}
const files = {};
if (mode === 'after') for (const name of ['fx-controls.json','fx-limits.json','fx-before.json']) if (existsSync(name)) files[name]=sha(readFileSync(name));
writeFileSync('fx-'+mode+'.json',JSON.stringify({mode,revisions,files,run:process.env.GITHUB_RUN_ID,attempt:process.env.GITHUB_RUN_ATTEMPT,node:process.version,platform:process.platform})+'\n',{flag:'wx'});
