import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {memoryEnvironment,memoryRecord} from './bench-boundary-observation.mjs';
const tmp=mkdtempSync(path.join(tmpdir(),'pixelbolt-measure-self-'));
try {
  const coordinator=path.join(tmp,'coordinator.mjs');
  writeFileSync(path.join(tmp,'mcp-worker.js'),`
    const held=Buffer.alloc(24*1024*1024,11);
    process.on('message', command=>{
      if(command==='close') process.disconnect();
      else process.send([held[0],process.resourceUsage().maxRSS]);
    });
  `);
  writeFileSync(coordinator,`
    import cp from 'node:child_process';
    const f=cp.fork(new URL('./mcp-worker.js',import.meta.url),[],{execArgv:[],stdio:['ignore','pipe','inherit','ipc'],serialization:'advanced'});
    f.on('message', async ([byte, peak])=>{
      if(byte!==11) throw Error('IPC');
      console.log(peak);
      if(process.argv[2]==='killed') f.kill('SIGKILL');
      else f.send('close');
    });
    f.send('size');
  `);
  for (const mode of ['normal','killed','normal','killed']) {
    const mem=mkdtempSync(path.join(tmp,'mem-')),env=memoryEnvironment(mem);
    const run=spawnSync(process.execPath,[coordinator,mode],{env,encoding:'utf8',timeout:10000});
    assert.equal(run.status,0,run.stderr);assert.equal(run.stderr,'');
    const {memory}=memoryRecord(mem,run.pid,env.PIXELBOLT_BENCH_OS_DIR);
    assert.equal(memory.processes.length,2);
    const [os]=memory.osWait;
    assert.equal(os.status,mode==='normal'?0:-9);
    assert.ok(os.peakKB>=Number(run.stdout.trim()));
    assert.ok(memory.sampledPeakMB>0 && memory.sampledPeakMB<=memory.upperBoundMB+.01);
    console.log(JSON.stringify({mode,earlySelfPeak: Number(run.stdout.trim()),waitPeak:os.peakKB,combinedPeak:memory.sampledPeakMB,upperBound:memory.upperBoundMB,workerExit:os.status}));
  }
  const mem=mkdtempSync(path.join(tmp,'validation-')), env=memoryEnvironment(mem);
  const cli=fileURLToPath(new URL('../../bin/pixelbolt.js',import.meta.url));
  const messages=[{jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'peak-check',version:'1'}}},
    {jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'pixel_validate',arguments:{project:{version:1,name:'dot',width:2,height:2,palette:{a:'#fff'},frames:[{name:'f'}]}}}}];
  const args=[cli,'mcp','--root','.','--out','out','--no-skill'];
  const settings={cwd:tmp,encoding:'utf8',input:messages.map(v=>JSON.stringify(v)).join('\n')+'\n',timeout:30000};
  const plain=spawnSync(process.execPath,args,settings), measured=spawnSync(process.execPath,args,{...settings,env});
  assert.equal(plain.status,0,plain.stderr);assert.equal(measured.status,0,measured.stderr);
  assert.equal(plain.stdout,measured.stdout);assert.ok(!JSON.parse(plain.stdout.trim().split('\n')[1]).result.isError);
  const {memory}=memoryRecord(mem,measured.pid,env.PIXELBOLT_BENCH_OS_DIR);
  assert.equal(memory.osWait[0].status,0);
  assert.equal(memory.processes.length,2);
  console.log('Real public MCP handshake and validation reply match, including all fields.',JSON.stringify(memory.osWait));
} finally {rmSync(tmp,{recursive:true,force:true});}
