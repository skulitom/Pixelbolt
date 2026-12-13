import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planSequence, parseFrameRate, createSequence, createSceneSequence, renderProject, renderScene, planScene,
  compileEffects, bakeEvents, eventCursor, readEvents, createBodiesSequence} from '../src/index.js';
import {decodePNG} from '../src/import.js';
import {dust} from '../showcase/organic/reactions.mjs';

const load=name=>JSON.parse(readFileSync(new URL('../examples/'+name+'.json',import.meta.url)));
function study(holds,hz,opts={},given) {
  let t=0;
  const settings={fps:parseFrameRate(hz),...opts};
  const cues=given??holds.map((h,position)=>{const ms=t;t+=h;return {position,ms};});
  return bakeEvents(planSequence(holds,settings),holds,settings,cues);
}
test('five native timings at six rates agree with exact cross multiplication',()=>{
  const p=renderProject(compileEffects(load('fire-spells.fx')).recipe);
  const impact=p.animations.impact.frames.map(i=>p.frames[i].duration);
  for(const holds of [impact,Array(8).fill(80),[40,4,56],[41,59,41],[1]]) for(const hz of [12,24,25,'30000/1001',30,60]) {
    const r=study(holds,hz),[n,d]=r.rate.map(BigInt),unit=d*1000n;
    const sum=i=>BigInt(holds.slice(0,i).reduce((a,b)=>a+b,0))*n;
    const ref=[];
    for(let now=0n;now<sum(holds.length);now+=unit) ref.push(holds.findIndex((_,i)=>sum(i+1)>now));
    assert.deepEqual(r.occurrences,ref);
    assert.deepEqual(r.omitted,holds.flatMap((_,i)=>ref.includes(i)?[]:[i]));
    assert.equal(r.events.length+r.terminal.length,holds.length);
    for(const e of r.events) {
      assert.equal(BigInt(e.sample),(sum(e.position)+unit-1n)/unit);
      assert.equal(BigInt(e.late),BigInt(e.sample)*unit-sum(e.position));
    }
    for(const e of r.terminal) assert.ok(sum(e.position)>unit*BigInt(ref.length-1));
  }
  assert.deepEqual(study(impact,12).omitted,[1,3,5,9]);
  assert.deepEqual(study([40,4,56],60).omitted,[1]);
  assert.equal(study([40,4,56],30).events[1].visible,false);
});

test('one shot terminal flush, simultaneous pulses, explicit trims, repeated passes and held clock',()=>{
  const r=study([41,59,41],12,{loop:false}), p=eventCursor(r);
  assert.deepEqual(r.terminal.map(e=>e.at),[100]);
  assert.deepEqual(p.advance(0).map(e=>e.at),[0]);
  assert.deepEqual(p.advance(1).map(e=>e.at),[41]);
  assert.deepEqual(p.flush().map(e=>e.at),[100]);
  assert.deepEqual(p.flush(),[]);
  assert.deepEqual(p.seek(1),[]);
  assert.deepEqual(study([41,59,41],12,{seconds:0.1}).terminal.map(e=>e.at),[41]);
  const long=study([41,59,41],12,{loop:false,seconds:2});
  assert.equal(long.events.length,3);
  assert.equal(long.occurrences.at(-1),2);
  const twins=study([40,60],25,{},[{ms:40,name:'hit'},{ms:40,name:'hit'}]);
  assert.deepEqual(twins.events.map(e=>[e.sample,e.late,e.id]),[[1,0,'0/0'],[1,0,'0/1']]);
  const walk=study(Array(8).fill(80),30,{loops:5,step:2});
  assert.deepEqual([walk.count,walk.loopsThatFit,walk.closes],[96,5,true]);
  const a=eventCursor(walk),b=eventCursor(walk);
  assert.deepEqual([...a.advance(21),...a.advance(95),...a.flush()],b.flush());
  assert.equal(study([10,90],30,{step:2}).closes,false);
  assert.equal(study([1],'9999999/9999998').count,1);
  assert.throws(()=>study([75001],240),/18001/);
  assert.throws(()=>study([Number.MAX_SAFE_INTEGER],30),/safe integer/);
  for(const bad of [[],[1,0],[1.2],[-1]]) assert.throws(()=>study(bad,25),/holds/);
});

test('a repeated drawing gets a separate occurrence, optional files leave old PNGs intact',()=>{
  const p=renderProject({name:'echo',version:1,width:2,height:2,
    frames:[{name:'a',duration:41},{name:'b',duration:59}],animations:{play:{loop:false,frames:['a','b','a']}}});
  const before=createSequence(p,{fps:12}), after=createSequence(p,{fps:12,events:true});
  for(const [key,value] of before.files) if(key.endsWith('.png')) assert.deepEqual(after.files.get(key),value);
  assert.equal(before.files.has('events.json'),false);
  const file=after.files.get('events.json');
  assert.deepEqual(readEvents(file,after.info).omitted,[2]);
  assert.throws(()=>readEvents(Buffer.concat([file,Buffer.of(32)]),after.info),/stale/);
});

test('event files follow the actual scene clock and the simulation through sparse delivery',()=>{
  const src=load('crate-smash.bodies');
  const {scene,plan}=planScene(dust(src).authored);
  const a=createSceneSequence(scene,'glass',{fps:12,events:true},plan);
  const b=createBodiesSequence(src,{fps:12,events:true});
  for(const delivery of [a,b]){
    const r=readEvents(delivery.files.get('events.json'),delivery.info);
    assert.deepEqual(r.events.map(e=>e.at),[200,360,400,440,480,520,520,720,840]);
  }
  let i=0;
  for(const [f,data] of a.files) if(f.endsWith('.png')) {
    const actual=decodePNG(data), expected=renderScene(scene,{time:i++*1000/12});
    assert.deepEqual(Buffer.from(actual.data),Buffer.from(expected.data));
  }
  assert.equal(i,73);
});
