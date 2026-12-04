import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import * as base from '../../../baseline/src/bodies.js';
import * as trial from '../../src/bodies.js';
import {resolveReferences} from '../../../baseline/src/resolve.js';
import {fileURLToPath} from 'node:url';
const examples=new URL('../../../baseline/examples/',import.meta.url);let recipes=0,images=0,liveFrames=0,loopRefusals=0;
for(const file of readdirSync(examples).filter(q=>q.endsWith('.bodies.json'))) {
 const raw=JSON.parse(readFileSync(new URL(file,examples),'utf8'));const doc=(await resolveReferences(raw,{baseDir:fileURLToPath(examples)})).document;assert.deepStrictEqual(trial.compileBodies(doc,{stats:true}),base.compileBodies(doc,{stats:true}));recipes++;
}
const entries=[{name:'roll',shape:'circle',radius:3,at:[8,8],fill:'a',velocity:[1,0]},{name:'box',shape:'box',size:[5,6],at:[19,20],fill:'b',velocity:[-.75,0]}];const palette={a:'#eef',b:'#68c'};
for(const length of [0,1,16])for(const loop of [false,true])for(const scale of [1,3]){
 const bodies=structuredClone(entries);if(length)bodies[0].trail={color:'a',length};
 const source={format:'pixelforge-bodies',version:1,name:'histories',width:32,height:32,palette,effects:{clip:{frames:27,gravity:[0,.02],walls:['left','right','bottom'],loop,bodies}}};
 if(loop){
   const refusal=m=>{try{m.compileBodies(source,{stats:true});}catch(error){return {path:error.path,message:error.message};}throw Error('unexpected acceptance');};
   const old=refusal(base);assert.match(old.message,/loop is cloth/);assert.deepStrictEqual(refusal(trial),old);loopRefusals++;continue;
 }
 assert.deepStrictEqual(trial.compileBodies(source,{stats:true}),base.compileBodies(source,{stats:true}));recipes++;
 const x=base.bodiesFrames(source,'clip',{scale}),y=trial.bodiesFrames(source,'clip',{scale});
 for(const i of [0,1,5,16,16,18,25,26]){assert.deepStrictEqual(y.image(i),x.image(i));assert.deepStrictEqual(y.figures(),x.figures());images++;}
}
const context={palette,symbols:{},width:32,height:32};
function make(m){return m.createBodyWorld({substeps:4,iterations:4,gravity:[0,.02],walls:{},obstacles:[],bodies:m.readBodies(entries,'bodies',context)},context)}
const a=make(base),b=make(trial),held=[];
for(let f=0;f<48;f++){
 a.advance(f);b.advance(f);assert.deepStrictEqual(b.stats,a.stats);assert.deepStrictEqual(b.bodies,a.bodies);
 if(f===3)held.push([a.bodies[0].history,b.bodies[0].history,a.bodies[0].history[0],b.bodies[0].history[0]]);
 if(f===9){a.bodies[0].history[0][0]=-0;b.bodies[0].history[0][0]=-0;}
 for(const [ah,bh,ap,bp] of held){assert.deepStrictEqual(bh,ah);assert.deepStrictEqual(bp,ap);}
 liveFrames++;
}
assert.equal(b.bodies[0].history.length,18);console.log({recipes,images,liveFrames,loopRefusals});