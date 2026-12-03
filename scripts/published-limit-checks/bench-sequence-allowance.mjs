// Exercise each video boundary through the sequence action and real stdio exports.
// File hashing and separate whole-process memory sampling are outside ordinary request timing.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resultHash } from './bench-hash.mjs';
import { memoryEnvironment, memoryRecord, observation } from './bench-boundary-observation.mjs';
const reference = JSON.parse(readFileSync(new URL('./sequence-reference.json',import.meta.url)));

const cases = JSON.parse(readFileSync(new URL('./sequence-cases.json', import.meta.url)));
const self = fileURLToPath(import.meta.url);
const budget = size => size === 'new' ? 550000000 : 500000000;
const settings = (label, size) => ({
  fps: 25, size: [size === 'new' ? 2200 : 2000, 1000],
  ...(label === 'opaque-spoke' && { background: '#817233' })
});
function launch(args, extra) {
  const child = spawnSync(process.execPath, args, { encoding: 'utf8', windowsHide: true, maxBuffer: 32 << 20, ...extra });
  if (child.error) throw child.error;
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  return child;
}
function fileDigest(entries) {
  const records = entries.map(([name,bytes]) => [name, createHash('sha256').update(bytes).digest('hex')]);
  records.sort((a,b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  const pngs = records.filter(([name]) => name.endsWith('.png'));
  assert.equal(pngs.length, 250);
  return { hash: resultHash(records), count: records.length, pngs: pngs.length, distinctPngs: new Set(pngs.map(r => r[1])).size };
}
function files(directory, prefix = '') {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const name = prefix + entry.name, full = path.join(directory, entry.name);
    if (entry.isDirectory()) return files(full, name + '/');
    assert.ok(entry.isFile());
    return [[name,readFileSync(full)]];
  });
}
async function action(root, label, size, refusal) {
  const { sequenceAction } = await import(pathToFileURL(path.join(root,'src/actions.js')).href);
  const source = cases[label], options = settings(label,size);
  const start = performance.now();
  if (refusal) {
    let failure;
    try { sequenceAction(source, options, { budget: budget('old') }); }
    catch (error) { failure = { name: error.name, path: error.path, message: error.message }; }
    assert.equal(failure?.path, 'sequence');
    assert.match(failure.message, /250 different frames at 2200×1000.*about 227 at that size/);
    return { ms: performance.now() - start, failure };
  }
  const result = sequenceAction(source, options, { budget: budget(size) });
  const ms = performance.now() - start, peakMB = process.resourceUsage().maxRSS / 1024;
  assert.equal(result.info.differentFrames,250);
  const delivered = fileDigest([...result.files]);
  if (label.includes('spoke')) assert.equal(delivered.distinctPngs, 250);
  return { ms, peakMB, hash: resultHash(result), delivered };
}
function request(root, label, size, memory, refusal = false) {
  const source = cases[label], cwd = realpathSync(mkdtempSync(path.join(tmpdir(),'pixelbolt-sequence-')));
  try {
    const messages = [
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion:'2025-11-25', capabilities:{}, clientInfo:{name:'sequence-allowance',version:'1'} } },
      { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name:'pixel_compile', arguments:{ source, sequence:{...settings(label,size), size:settings(label,size).size.join('x')} } } }
    ];
    const dir = memory && mkdtempSync(path.join(cwd,'memory-'));
    const input = messages.map(v => JSON.stringify(v)).join('\n') + '\n';
    const env = memoryEnvironment(dir);
    const start = performance.now();
    const child = launch([path.join(root,'bin/pixelbolt.js'),'mcp','--root','.','--out','out','--no-skill'], {cwd,env,input});
    const ms = performance.now() - start;
    const raw = child.stdout.trim().split(/\r?\n/), [init,call] = raw.map(line => JSON.parse(line));
    assert.equal(raw.length, 2);
    assert.equal(init.result.protocolVersion,'2025-11-25');
    assert.equal(call.id, 2);
    const text = call.result.content[0].text, value = JSON.parse(text);
    const row = { ms, init, rawCall: raw[1], rawToolHash:resultHash(call), rawInit:raw[0], ...memoryRecord(dir, child.pid, env.PIXELBOLT_BENCH_OS_DIR) };
    if (row.memory) assert.ok(row.memory.processes.length >= 2);
    if (call.result.isError) {
      if (refusal) assert.match(value.error,/250 different frames at 2200×1000.*about 227 at that size/);
      else { assert.match(value.error,/longer than 50 s/); row.deadline = true; }
      return row;
    }
    assert.ok(!refusal && value.ok);
    assert.equal(value.name,source.name);
    assert.equal(path.dirname(value.directory),path.join(cwd,'out'));
    assert.ok(path.basename(value.directory).startsWith(source.name + '-'));
    row.delivered = fileDigest(files(path.join(value.directory,'sequence')));
    // mkdtemp creates a fresh path on every call. Check the actual path and keep its raw reply.
    // The same-input comparison replaces only that machine-created path in the response JSON.
    const where = JSON.stringify(value.directory), at = text.indexOf(where);
    assert.ok(at >= 0 && text.lastIndexOf(where) === at);
    const message = structuredClone(call);
    message.result.content[0].text = text.slice(0,at) + '"<export-directory>"' + text.slice(at + where.length);
    row.tool = resultHash(message);
    return row;
  } finally { rmSync(cwd, {recursive:true,force:true}); }
}
function sample(root, label, size, refusal = false) {
  return JSON.parse(launch([self,'--sample',root,label,size,refusal?'refuse':'admit']).stdout);
}
const args = process.argv.slice(2);
if (args[0] === '--sample') {
  console.log(JSON.stringify(await action(path.resolve(args[1]),args[2],args[3],args[4]==='refuse')));
} else {
  const [base, candidate, output] = args.slice(0,3).map(v=>path.resolve(v));
  const labels = args[3] ? [args[3]] : Object.keys(cases);
  const report = { node:process.version, platform:process.platform, arch:process.arch, rounds:Number(args[4]??5), cases:{} };
  assert.ok(labels.every(label => Object.hasOwn(cases,label)) && Number.isSafeInteger(report.rounds) && report.rounds>0);
  writeFileSync(output,JSON.stringify(report)+'\n',{flag:'wx'});
  const save = ()=>writeFileSync(output,JSON.stringify(report,null,2)+'\n');
  for (const label of labels) {
    const observations = {original:[],proposed:[]}, record = report.cases[label] = {observations};
    try {
      const expected = reference[label];
      record.refused={action:observation(()=>sample(base,label,'new',true)),mcp:observation(()=>request(base,label,'new',false,true))};
      save();
      record.same = {action:observation(()=>sample(candidate,label,'old')),mcp:observation(()=>request(candidate,label,'old',false))};
      save();
      for(let round=0;round<report.rounds;round++) {
        const order=round%2===0?['original','proposed']:['proposed','original'];
        for(const side of order){
          const root=side==='original'?base:candidate,size=side==='proposed'?'new':'old';
          const row={};observations[side].push(row);
          row.action=observation(()=>sample(root,label,size));save();
          row.mcp=observation(()=>request(root,label,size,false));save();
          row.memory=observation(()=>request(root,label,size,true));save();
        }
      }
      assert.equal(record.same.action.hash,expected.original.hash);
      assert.deepEqual(record.same.action.delivered,expected.original.files);
      assert.equal(record.same.mcp.tool,expected.original.tool);
      assert.deepEqual(record.same.mcp.delivered,expected.original.files);
      assert.deepEqual(record.refused.action.failure,expected.refused);
      assert.equal(record.refused.mcp.rawToolHash,expected.refusedCall);
      for(const [side,rows] of Object.entries(observations)){
        assert.equal(rows.length,report.rounds);
        const expect=expected[side==='proposed'?'proposed':'original'];
        for(const row of rows){
          assert.equal(row.action.hash,expect.hash);
          assert.deepEqual(row.action.delivered,expect.files);
          assert.ok(row.action.ms>0 && row.action.peakMB>0);
          for(const mode of ['mcp','memory']){
            const call=row[mode];
            assert.ok(!call.incomplete && call.ms>0);
            if(!call.deadline){assert.equal(call.tool,expect.tool);assert.deepEqual(call.delivered,expect.files);}
            if(side!=='original')assert.ok(!call.deadline && call.ms<50000,'candidate deadline');
          }
          assert.equal(row.memory.memory.processes.length,2);
          if(side!=='original')assert.ok(row.memory.memory.upperBoundMB<2048);
        }
      }
      console.log(label+' passed the action, tool reply and complete on-disk file checks');
    } catch(error) { record.error=error.stack; console.error(label,error.message); process.exitCode=1; }
    save();
  }
}
