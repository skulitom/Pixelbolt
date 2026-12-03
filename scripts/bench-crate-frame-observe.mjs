// Capture the exact arguments to the Crate Splash metadata calculation and independently sum the cell densities.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const [root,fixtures,size,save,values]=process.argv.slice(2);
const src=pathToFileURL(resolve(root,'src/fluid.js'));
const raw=readFileSync(src,'utf8');
const at='figures[frame] = measureFrame(chars[frame], base, run.view.solid, width, height, liquid ? state.n : null);';
assert.equal(raw.split(at).length,2);
const instrumented=raw.replace(/from '(\.\/[^']+)'/g,(_,file)=>'from '+JSON.stringify(new URL(file,src).href))
  .replace(at,at+' globalThis.observeCrateFigure(frame,chars[frame],base,run.view.solid,width,height,liquid ? state.n : null,figures[frame]);');
const input=JSON.parse(readFileSync(fixtures))['crate-splash'][size];
const hash=buf=>createHash('sha256').update(buf).digest('hex');
const bytes=v=>Buffer.from(v.buffer,v.byteOffset,v.byteLength);
const note={size,frames:[],node:process.version,platform:process.platform,arch:process.arch,sourceSHA256:hash(Buffer.from(raw)),work:input.meter.work};
const saved=[];const enough=Symbol('collected the measured frames');
globalThis.observeCrateFigure=(index,chars,base,solid,width,height,particles,figure)=>{
  assert.equal(index,note.frames.length);
  const [density,,speed]=base;
  assert.equal(width*height,density.length);assert.equal(width*height,solid.length);
  let mass=0;
  for(let i=0;i<density.length;i++){
    if(!solid[i]&&density[i]>0)mass+=density[i];
  }
  const drawn=Uint8Array.from(chars,code=>code?1:0);
  const fields={density:bytes(density),solid:bytes(solid),speed:bytes(speed),drawn:bytes(drawn)};
  const cellHash=Object.fromEntries(Object.entries(fields).map(([name,buf])=>[name,hash(buf)]));
  const ref=Math.floor(mass*100+0.5)/100;
  note.frames.push({index,figure,rawMass:mass,orderedAmount:ref,cellHash});
  if(values)saved.push({index,width,height,particles,types:{density:density.constructor.name,solid:solid.constructor.name,speed:speed.constructor.name},
    chars,fields:Object.fromEntries(Object.entries(fields).map(([name,b])=>[name,b.toString('base64')]))});
  if(index===11)throw enough;
};
const {compileFluid}=await import('data:text/javascript;base64,'+Buffer.from(instrumented).toString('base64'));
try{compileFluid(input.source);assert.fail('The observation ended before the last requested frame');}
catch(e){if(e!==enough)throw e;}
finally{delete globalThis.observeCrateFigure;}
assert.equal(note.frames.length,12);
if(values)writeFileSync(values,gzipSync(JSON.stringify(saved)),{flag:'wx'});
writeFileSync(save,JSON.stringify(note)+'\n',{flag:'wx'});
console.log(JSON.stringify(note.frames.map(r=>[r.figure.amount,r.orderedAmount])));
