// Measure the common, already-admitted source through the ordinary server and its process-memory observer.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
const hash = data => createHash('sha256').update(data).digest('hex');
const plan = JSON.parse(readFileSync(new URL('./admitted-request-plan.json', import.meta.url)));
const [driverRoot, original, candidate, out] = process.argv.slice(2).map(x => path.resolve(x));
const fixture = JSON.parse(readFileSync(path.join(driverRoot,'scripts/body-cases.json')));
assert.equal(hash(JSON.stringify(fixture.subpixels.old)), plan.input);
assert.equal(fixture.subpixels.old.effects.fall.frames, 223);
assert.equal(fixture.subpixels.price.old, 399580320);
assert.equal(hash(readFileSync(path.join(original,'src/bodies.js'))),plan.solver.original);
assert.equal(hash(readFileSync(path.join(candidate,'src/bodies.js'))),plan.solver.candidate);
mkdirSync(out);
const results={ node:process.version, platform:process.platform, arch:process.arch, plan, rows:[] };
function preserve(raw) {
  const digest=hash(raw), file=path.join(out,digest+'.txt');
  if (!existsSync(file)) writeFileSync(file,raw,{flag:'wx'});
  else assert.equal(readFileSync(file,'utf8'),raw);
  return digest;
}
function sample(side, mode) {
  const cp=spawnSync(process.execPath,[path.join(driverRoot,'scripts/bench-body-contacts.mjs'),
    mode==='ordinary'?'--plain':'--check-mcp',side==='original'?original:candidate,'subpixels','old','admit'],
    { encoding:'utf8',maxBuffer:32<<20,windowsHide:true });
  assert.ifError(cp.error);assert.equal(cp.status,0,cp.stderr);assert.equal(cp.stderr,'');
  const {raw,ms,tool,deadline,memory,incomplete,...extra}=JSON.parse(cp.stdout);
  assert.ok(!incomplete && ms>0);
  const lines=raw.split(/\r?\n/);assert.equal(lines.length,2);
  const [init,call]=lines.map(preserve);assert.equal(init,plan.handshake[side]);
  const reply=JSON.parse(lines[1]);assert.equal(reply.id,2);
  if (deadline) { assert.deepEqual(reply,deadline);assert.equal(reply.result.isError,true);assert.match(lines[1],/took longer than 50 s and was stopped/); }
  else { assert.equal(call,plan.reply);assert.equal(tool,plan.tool); }
  if (mode==='instrumented') { assert.equal(memory.processes.length,2);assert.equal(memory.osWait.length,1); }
  else assert.equal(memory,undefined);
  return {side,mode,ms,init,call,tool,deadline:!!deadline,memory,...extra};
}
for (let round=0;round<5;round++) {
  for (const side of round%2?['candidate','original']:['original','candidate']) {
    for (const mode of ['ordinary','instrumented']) {
      const row=sample(side,mode); results.rows.push({round:round+1,...row});
      writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2)+'\n');
      console.log(round+1,side,mode,Math.round(row.ms)+' ms',row.deadline?'deadline':'complete');
    }
  }
}
