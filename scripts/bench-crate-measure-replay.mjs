// Replay actual solver fields through the original per-frame reporter, checking every field in order.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const [root,source,reference,out]=process.argv.slice(2);
const {measureFrame}=await import(pathToFileURL(resolve(root,'src/fluid-render.js')));
const expected=JSON.parse(readFileSync(reference)).frames;
const fields=JSON.parse(gunzipSync(readFileSync(source))).map(r=>{
  const view=(key,ctor)=>{const b=Uint8Array.from(Buffer.from(r.fields[key],'base64'));return new ctor(b.buffer);};
  const n=r.width*r.height;
  const chars=Uint16Array.from({length:n},(_,i)=>r.chars[i]);
  const density=view('density',Float64Array),speed=view('speed',Float64Array),solid=view('solid',Uint8Array);
  assert.equal(density.length,n);assert.equal(speed.length,n);assert.equal(solid.length,n);
  return [chars,[density,new Float64Array(n),speed],solid,r.width,r.height,r.particles];
});
const report={node:process.version,platform:process.platform,arch:process.arch,frames:0,differences:[]};
for(let cycle=0;cycle<24;cycle++)for(const [index,args] of fields.entries()){
  const got=measureFrame(...args),want=expected[index].figure;report.frames++;
  if(JSON.stringify(got)!==JSON.stringify(want))report.differences.push({cycle,index,got,want});
}
writeFileSync(out,JSON.stringify(report)+'\n',{flag:'wx'});
console.log(report.frames+' replayed frame reports, '+report.differences.length+' differences');
