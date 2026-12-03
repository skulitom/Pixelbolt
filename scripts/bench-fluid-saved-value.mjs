// Measure one ordinary compile or one real stdio tool request, then hash everything it delivered.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,mkdtempSync,readdirSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {resultHash} from './bench-hash.mjs';
import {memoryEnvironment,memoryRecord} from './bench-boundary-observation.mjs';
const [mode,location,name,size,expect='admit']=process.argv.slice(2),root=path.resolve(location);
const fixtures=JSON.parse(readFileSync(new URL('./fluid-boundary-inputs.json',import.meta.url)));
const {source,hash:sourceHash,meter}=fixtures[name][size];
assert.ok(['kernel','mcp','memory'].includes(mode) && ['old','new'].includes(size) && ['refuse','admit'].includes(expect));
assert.equal(resultHash(source),sourceHash);
const hash=b=>createHash('sha256').update(b).digest('hex');
function delivered(root, prefix='') {
  return readdirSync(root,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0).flatMap(entry=>{
    if(!prefix&&(entry.name==='rss'||entry.name.startsWith('rss-os-')))return [];
    const full=path.join(root,entry.name),name=prefix+entry.name;
    if(entry.isDirectory())return delivered(full,name+'/');
    assert.ok(entry.isFile());
    const b=readFileSync(full);return [[name,b.length,hash(b)]];
  });
}
const {compileFluid}=await import(pathToFileURL(path.join(root,'src/fluid.js')));
if(mode==='kernel'){
  const start=performance.now();let value,error;
  try{value=compileFluid(source);}catch(e){error={name:e.name,message:e.message,...e};}
  const ms=performance.now()-start,peakMiB=process.resourceUsage().maxRSS/1024;
  assert.equal(Boolean(error),expect==='refuse');
  if(error){assert.equal(error.name,'PixelError');assert.match(error.message,/more than 400 million/);}
  else assert.equal(value.recipe.frames.length,Object.values(source.effects)[0].frames);
  console.log(JSON.stringify({mode,sourceHash,work:meter.work,ms,peakMiB,frames:value?.recipe.frames.length??0,hash:resultHash(value??error),...(error&&{error})}));
  const {writeFileSync}=await import('node:fs');
  writeFileSync(process.env.PIXELBOLT_CRATE_TRACE, JSON.stringify(value), {flag:'wx'});
}else{
  const cwd=mkdtempSync(path.join(tmpdir(),'pixelbolt-fluid-native-'));
  try{
    const dir=mode==='memory'?path.join(cwd,'rss'):null;
    if(dir){const {mkdirSync}=await import('node:fs');mkdirSync(dir);}
    const env=memoryEnvironment(dir);
    const init={jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'fluid-allowance',version:'1'}}};
    const call={jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'pixel_compile',arguments:{source}}};
    const input=[init,call].map(r=>JSON.stringify(r)).join('\n')+'\n';
    const start=performance.now();
    const p=spawnSync(process.execPath,[path.join(root,'bin/pixelbolt.js'),'mcp','--root','.','--out','out','--no-skill'],{cwd,env,input,encoding:'utf8',windowsHide:true,timeout:85000,maxBuffer:48<<20});
    const ms=performance.now()-start;if(p.error)throw p.error;assert.equal(p.status,0,p.stderr);assert.equal(p.stderr,'');
    const lines=p.stdout.trimEnd().split(/\r?\n/);assert.equal(lines.length,2);
    const [hello,answer]=lines.map(s=>JSON.parse(s)),text=JSON.parse(answer.result.content[0].text);
    assert.equal(hello.result.protocolVersion,'2025-11-25');assert.equal(answer.id,2);
    const files=delivered(cwd);const deadline=answer.result.isError===true&&/longer than 50 s/.test(text.error);
    if(expect==='refuse'){assert.ok(answer.result.isError);assert.match(text.error,/more than 400 million/);assert.deepEqual(files,[]);}
    else if(!deadline){
      assert.ok(!answer.result.isError&&text.ok);assert.match(text.revision,/^[a-f0-9]{12}$/);
      assert.ok(files.some(([name])=>name.includes(text.revision)&&name.endsWith('.json')));
      assert.ok(answer.result.content.some(x=>x.type==='image'&&x.mimeType==='image/png'&&x.data.length>0));
    }
    const version=hello.result.serverInfo.version;hello.result.serverInfo.version='<release>';
    const memory=dir?memoryRecord(dir,p.pid,env.PIXELBOLT_BENCH_OS_DIR):{};
    if(dir){assert.ok(!memory.incomplete&&memory.memory.processes.length===2);assert.ok(memory.memory.sampledPeakMB<=memory.memory.upperBoundMB+0.1);}
    console.log(JSON.stringify({mode,sourceHash,work:meter.work,ms,deadline,version,rawInit:lines[0],handshakeControl:resultHash(hello),replyHash:hash(lines[1]),replyBytes:Buffer.byteLength(lines[1]),
      files,filesHash:resultHash(files),...(expect==='refuse'||deadline?{rawFailure:lines[1]}:{revision:text.revision}),...memory}));
  }finally{assert.equal(path.dirname(path.resolve(cwd)),path.resolve(tmpdir()));rmSync(cwd,{recursive:true,force:true});}
}
