// Capture bytes at the original per-frame measurement and compare the figure again after each subsequent frame.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [root, fixtures, expectedFile, mode, out] = process.argv.slice(2);
assert.ok(['prefix','full'].includes(mode));
const sourceURL = pathToFileURL(resolve(root,'src/fluid.js'));
const original = readFileSync(sourceURL,'utf8');
const marker='figures[frame] = measureFrame(chars[frame], base, run.view.solid, width, height, liquid ? state.n : null);';
assert.equal(original.split(marker).length,2);
const observed=original.replace(/from '(\.\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(new URL(p,sourceURL).href))
  .replace(marker, marker+'\n    globalThis.captureCrateAmount(frame, figures, base[0], run.view.solid);');
const input=JSON.parse(readFileSync(fixtures))['crate-splash'].old;
const expected=JSON.parse(readFileSync(expectedFile)).frames;
const frames=input.source.effects['crate-splash'].frames;
const accepted=mode==='prefix'?12:frames;
assert.equal(frames,145);
const immediate=Buffer.alloc(8*accepted), ordered=Buffer.alloc(8*accepted);
const hash=b=>createHash('sha256').update(b).digest('hex');
const rawFieldHash=view=>hash(Buffer.from(view.buffer,view.byteOffset,view.byteLength));
let visits=0, reads=0;
const different=[], prefixFieldChanges=[];
const seen=new Set();
function inspect(when,frame,observation,value,baseline) {
  if(Object.is(value,baseline))return;
  const key=JSON.stringify([observation,frame,value,baseline]);
  if(!seen.has(key)) {
    seen.add(key);different.push({when,frame,observation,value,baseline});
  }
}
const end=Symbol('observed prefix');
globalThis.captureCrateAmount=(frame,figures,density,solid)=>{
  assert.equal(frame,visits++);assert.ok(visits<=accepted);
  immediate.writeDoubleLE(figures[frame].amount,8*frame);
  let sum=0;
  for(let i=0;i<density.length;i++)if(!solid[i]&&density[i]>0)sum+=density[i];
  const cents=Math.round(sum*100)/100;
  ordered.writeDoubleLE(cents,8*frame);
  inspect(frame,frame,'immediate versus ordered cells',immediate.readDoubleLE(8*frame),cents);
  if(frame<expected.length) {
    const reference=expected[frame];
    const inputs={density:rawFieldHash(density),solid:rawFieldHash(solid)};
    for(const k of Object.keys(inputs))if(inputs[k]!==reference.cellHash[k])prefixFieldChanges.push({frame,k,hash:inputs[k]});
    inspect(frame,frame,'ordered cells versus archived cells',cents,reference.orderedAmount);
  }
  for(let j=0;j<=frame;j++) {
    reads++;inspect(frame,j,'retained figure versus its immediate copy',figures[j].amount,immediate.readDoubleLE(8*j));
  }
  if(visits===accepted && mode==='prefix')throw end;
};
let delivered;
try {
  const {compileFluid}=await import('data:text/javascript;base64,'+Buffer.from(observed).toString('base64'));
  const value=compileFluid(input.source);
  assert.equal(mode,'full');
  const amounts=value.metadata.effects['crate-splash'].figures.amount;
  assert.equal(amounts.length,accepted);
  for(const [frame,n] of amounts.entries())inspect(accepted,frame,'returned column versus its immediate copy',n,immediate.readDoubleLE(8*frame));
  delivered={amount:hash(Buffer.from(JSON.stringify(amounts))),result:hash(Buffer.from(JSON.stringify(value)))};
} catch(error) {
  if(error!==end)throw error;
} finally {
  delete globalThis.captureCrateAmount;
}
assert.equal(visits,accepted);
assert.equal(reads,accepted*(accepted+1)/2);
const result={mode,node:process.version,platform:process.platform,arch:process.arch,visits,reads,
  source:hash(Buffer.from(original)),input:hash(Buffer.from(JSON.stringify(input.source))),immediate:hash(immediate),ordered:hash(ordered),
  at4:immediate.readDoubleLE(4*8),orderedAt4:ordered.readDoubleLE(4*8),different,prefixFieldChanges,...(delivered&&{delivered})};
writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log(mode,visits,'frames',reads,'retained observations',different.length,'differences');
