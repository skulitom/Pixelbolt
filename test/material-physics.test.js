// Exercise automatic object states through the real compositor. Each control
// changes a cause, never the resulting frame or the state it should produce.
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderProject} from '../src/index.js';

const box=(x,y,w=4,h=6,color='#887560')=>({op:'rect',x,y,w,h,color});
const layer=(name,...ops)=>({name,ops});
const plate=(x,y=9)=>layer('plate',box(x,y));
const oven=(x=4)=>layer('oven',box(x,9,5,6,'#848489'));
const hot={type:'metal',physics:{power:2,range:16}};
const recipe=(materials,draw,n=12,duration=120)=>{
  const frames=Array.from({length:n},(_,i)=>({name:'f'+i,duration,layers:draw(i)}));
  return {version:1,width:44,height:26,name:'lab',materials,frames,
    animations:{take:{frames:frames.map(f=>f.name),loop:false}}};
};
const run=spec=>renderProject(spec,{stats:true,normals:true});
const heat=(type='fabric',x=10)=>recipe({oven:hot,plate:{type,physics:true}},()=>[oven(),plate(x)],32);
const px=(frame,x,y)=>Array.from(frame.data.slice((y*44+x)*4,(y*44+x)*4+4));

test('power, radius and clear pixel gaps govern ignition, independently of the paint order',()=>{
  const s=heat(), source=structuredClone(s), full=run(s);
  assert.deepEqual(s,source);
  assert.equal(full.physics[0].plate.burn,0);
  const lit=full.physics.find(state=>state.plate.burn>0);
  assert.equal(lit.plate.source,'oven');
  assert.equal(lit.plate.origin[0],0);
  assert.equal(full.physics.at(-1).plate.burn,1);
  assert.equal(px(full.frames.at(-1),12,11)[3],0);
  assert.equal(full.frames.at(-1).normals[(11*44+12)*4+3],0);
  for (const frame of s.frames) frame.layers.reverse();
  assert.deepEqual(run(s).physics,full.physics);
  for (const physics of [{power:0},{power:2,range:1},{power:2,group:'other'}]) {
    s.materials.oven={type:'metal',physics};
    const control=run(s);
    assert.equal(control.physics.at(-1).plate.burn,0);
    assert.equal(px(control.frames.at(-1),12,11)[3],255);
  }
  assert.equal(run(heat('fabric',35)).physics.at(-1).plate.temperature,0);
  const isolated=renderProject(source,{stats:true,layers:['plate']});
  assert.equal(isolated.physics.at(-1).plate.burn,0);
  assert.deepEqual(run(source).frames.at(-1).data,full.frames.at(-1).data);
});

test('heat flows between bodies, ignites secondary fuel and relaxes when a source disappears',()=>{
  const spec=recipe({oven:{type:'solid',physics:{temperature:2,power:2,range:1}},
    plate:{type:'fabric',physics:true},second:{type:'wood',physics:true}},
    i=>[...(i<4?[oven(5)]:[]),plate(9),layer('second',box(15,9,3,6))],42);
  const {physics}=run(spec);
  assert(physics[2].plate.temperature>0);
  assert.equal(physics[2].second.burn,0);
  assert.equal(physics.at(-1).second.source,'plate');
  assert(physics.at(-1).second.burn>0);
  const warm=run(recipe({oven:{type:'solid',physics:{temperature:2}},plate:{type:'metal',physics:true}},
    i=>[...(i<2?[oven()]:[]),plate(9)])).physics;
  assert(warm[2].plate.temperature>warm.at(-1).plate.temperature);
  assert(warm[1].oven.temperature<2);
});

test('ice absorbs latent heat at the melting point, with no cold long-range heater',()=>{
  const s=heat('ice');
  const {physics,frames}=run(s);
  const first=physics.findIndex(t=>t.plate.melt>0);
  assert(first>0);
  assert.equal(physics[first].plate.temperature,-.5);
  assert.equal(physics.at(-1).plate.melt,1);
  assert.equal(px(frames.at(-1),12,12)[3],0);
  assert.equal(px(frames.at(-1),12,15)[3],255);
  s.materials.plate.physics={range:0};
  s.materials.oven={type:'metal',physics:{power:0,range:100}};
  assert.equal(run(s).physics.at(-1).plate.melt,0);
  s.materials.plate.physics.temperature=1;
  assert.equal(run(s).physics[1].plate.melt,1);
});

test('no phantom contact through empty, clipped, disabled or depth-protected paint',()=>{
  const rules={oven:{type:'solid',physics:{power:2,range:0}},plate:{type:'metal',physics:{range:0}}};
  const s=recipe(rules,()=>[layer('oven',box(2,9),box(20,9)),plate(10)]);
  assert.equal(run(s).physics.at(-1).plate.temperature,0);
  for (const frame of s.frames) frame.layers[0].x=8;
  assert(run(s).physics.at(-1).plate.temperature>0);
  for (const overrides of [{opacity:0},{visible:false},{x:-30}]) {
    const muted=structuredClone(s);
    for (const f of muted.frames) Object.assign(f.layers[0],overrides);
    assert.equal(run(muted).physics.at(-1).plate.temperature,0);
  }
  s.depth={plate:{protectFrom:['oven'],behind:['oven']}};
  assert.equal(run(s).physics.at(-1).plate.temperature,0);
});

test('water takes up heat, wets on actual coverage and stops ignition through a long hold',()=>{
  const s=recipe({water:{type:'water',surfaceY:12,physics:{range:0}},
    plate:{type:'fabric',physics:{temperature:1,range:0}}},
    i=>[layer('water',box(0,0,44,26)),plate(10,i===0?2:i===1?14:5)],4,1400);
  s.frames[0].duration=80; // Catch it just after ignition, before all fuel is gone.
  const p=run(s).physics;
  assert.equal(p[0].plate.wet,0);
  assert.equal(p[1].plate.wet,1);
  assert.equal(p[2].plate.burn,p[1].plate.burn);
  assert(p[2].plate.temperature<p[1].plate.temperature);
  assert(p[2].water.temperature>p[1].water.temperature);
  assert.equal(p[3].plate.wet,0);
});

const blow=(xs,ms=80,extra={})=>recipe({
  glass:{type:'glass',strength:.9,physics:extra,affects:['image']},
  ball:{type:'solid',physics:true}
},i=>[layer('glass',box(20,3,10,20)),layer('image',box(20,3,10,20,'#201431')),
      layer('ball',box(xs[i],7,3,3))],xs.length,ms);

test('relative entry speed fractures at the actual impact, carried through a moving image',()=>{
  const s=blow([9,18,12,8,4]), result=run(s), p=result.physics;
  assert.equal(p[0].glass.crack,0);
  assert.equal(p[1].glass.hit.by,'ball');
  assert.equal(p[1].glass.hit.speed,112.5);
  assert.deepEqual(p[1].glass.hit.point,[0,4/19]);
  assert(p.at(-1).glass.crack>p[1].glass.crack);
  const slow=run(blow([9,18,12,8,4],500));
  assert.equal(slow.physics.at(-1).glass.crack,0);
  assert.notDeepEqual(px(result.frames[4],20,7),px(slow.frames[4],20,7));
  for (const spec of [blow([18,20,28]),blow([8,18],80,{breakSpeed:200}),blow([8,15,16])]) {
    assert.equal(run(spec).physics.at(-1).glass.crack,0);
  }
  const moving=blow([6,14,22]);
  for (const [i,f] of moving.frames.entries()) f.layers[0].x=i*8-8;
  assert.equal(run(moving).physics.at(-1).glass.crack,0);
});

test('a fast translation sweeps a one-pixel pane and respects a hole in it',()=>{
  const s=blow([3,32]);
  for (const f of s.frames) f.layers[0].ops=[box(21,3,1,18)];
  assert(run(s).physics[1].glass.crack>0);
  for (const f of s.frames) f.layers[0].ops=[box(21,3,1,4),box(21,10,1,11)];
  assert.equal(run(s).physics[1].glass.crack,0);
});

test('clip direction, holds, repeats and resets drive physics independently of source frame order',()=>{
  const s=recipe({oven:hot},()=>[oven()],6,100);
  s.animations={one:{frames:['f0','f1','f2'],direction:'reverse',loop:false},
    two:{frames:['f3','f3','f4'],loop:true}};
  const p=run(s).physics;
  assert.equal(p[2].oven.temperature,0);
  assert.equal(p[3].oven.temperature,0);
  assert.equal(p[5].oven.temperature,0);
  assert.equal(p[0].oven.temperature,p[4].oven.temperature);
  assert(p[0].oven.temperature>p[1].oven.temperature);
});

test('physics is optional and incompatible settings fail on their actual fields',()=>{
  const s=heat();
  s.materials.oven={type:'metal'};
  s.materials.plate={type:'fabric',state:{kind:'burn',duration:400}};
  const old=run(s);
  assert(!('physics' in old));
  s.materials.plate.physics=false;
  assert.deepEqual(run(s).frames.map(f=>f.data),old.frames.map(f=>f.data));
  s.materials.plate.physics=true;
  assert.throws(()=>run(s),/plate.state/);
  for (const [key,value] of [['temperature',5],['power',-5],['range',-1],['group',''],['breakSpeed',5],['unknown',1]]) {
    s.materials.plate={type:'metal',physics:{[key]:value}};
    assert.throws(()=>run(s),new RegExp('plate.physics.'+key));
  }
  s.materials.plate={type:'smoke',physics:true};
  assert.throws(()=>run(s),/physics/);
});
