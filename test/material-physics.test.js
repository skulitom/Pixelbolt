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
  // Without a receiving surface, the meltwater drains off the canvas.
  assert.equal(px(frames.at(-1),12,15)[3],0);
  assert.equal(physics.at(-1).plate.support.pools,0);
  assert(physics.some(t=>t.plate.support?.drops>0));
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

const shelf=(y=16)=>layer('shelf',box(9,y,14,1,'#443344'));
const rest=(p=true,y=16)=>recipe({plate:{type:'ice',physics:p},shelf:{type:'solid'}},
  ()=>[plate(10),shelf(y)],6,80);

test('a placement warning identifies a one-cell gap once, even with a painted backdrop and reversed order',()=>{
  const s=rest();
  s.materials.wall={type:'solid'};
  for (const f of s.frames) f.layers.unshift(layer('wall',box(0,0,44,26)));
  const before=structuredClone(s),p=run(s);
  assert.deepEqual(s,before);
  assert.equal(p.warnings.length,1);
  assert.match(p.warnings[0],/f0.*plate.*1 px above "shelf".*closed/);
  assert.deepEqual(p.physics[0].plate.support.on,['shelf']);
  assert(!p.physics[0].shelf);
  delete s.materials.wall;
  for (const f of s.frames) f.layers=[f.layers[2],f.layers[1]];
  const reversed=run(s);
  assert.deepEqual(reversed.physics,p.physics);
  assert.deepEqual(reversed.warnings,p.warnings);
  for (const f of reversed.frames) {
    assert.equal(px(f,11,9)[3],0);
    assert.equal(px(f,11,15)[3],255);
    assert.equal(f.normals[(15*44+11)*4+3],255);
  }
  const isolated=renderProject(s,{layers:['plate']});
  assert.equal(px(isolated.frames[0],11,15)[3],0);
  assert.deepEqual(isolated.warnings,[]);
});

test('placement advice respects authored motion, narrow and deliberate overhangs, and disabled physics',()=>{
  for (const s of [rest(false),rest(true,18)]) {
    const p=run(s);
    assert.match(p.warnings[0],/above "shelf".*intentional/);
    assert.equal(px(p.frames.at(-1),11,9)[3],255);
  }
  for (const s of [rest({support:false}),rest(true,15),rest({group:'behind'})]) {
    assert.deepEqual(run(s).warnings,[]);
  }
  const s=rest();
  for (const [i,f] of s.frames.entries()) f.layers[0].x=i;
  assert.deepEqual(run(s).warnings,[]);
  assert.equal(px(run(s).frames[2],13,9)[3],255);
  for (const f of s.frames) f.layers=[plate(10),layer('shelf',box(13,15,1,1))];
  const overhang=run(s);
  assert.deepEqual(overhang.warnings,[]);
  assert.equal(overhang.physics.at(-1).plate.support.falling,0);
  for (const f of s.frames) f.layers[1].visible=false;
  assert.deepEqual(run(s).warnings,[]);
});

test('named attachments hold through diagonal links and release when the supporting paint disappears',()=>{
  const s=recipe({plate:{type:'metal',physics:{support:'pipe'}},shelf:{type:'solid'}},
    i=>[layer('pipe',box(9,3,1,2)),layer('plate',box(10,4,1,1),box(11,5,1,1),box(12,6,1,1)),shelf()],6,80);
  for (const f of s.frames.slice(2)) f.layers[0].visible=false;
  const p=run(s);
  assert.deepEqual(p.warnings,[]);
  assert.deepEqual(p.physics[1].plate.support.on,['pipe']);
  assert.equal(p.physics[2].plate.support.falling,3);
  for (const [i,y] of [4,4,5,9,13,13].entries()) assert.equal(px(p.frames[i],10,y)[3],255);
  assert.deepEqual(p.physics.at(-1).plate.support.on,['shelf']);
  s.frames[0].layers[0].visible=false;
  assert.match(run(s).warnings[0],/plate.*named support "pipe"/);
  assert.doesNotThrow(()=>renderProject(s,{layers:['plate']}));
  for (const support of ['plate','unknown',23,null]) {
    s.materials.plate.physics.support=support;
    assert.throws(()=>run(s),/plate.physics.support/);
  }
  s.materials.plate.physics.support='pipe';
  s.materials.pipe={type:'water'};
  assert.throws(()=>run(s),/plate.physics.support/);
  s.materials.pipe={type:'solid',physics:{group:'other'}};
  assert.throws(()=>run(s),/plate.physics.support/);
});

test('heat splits a painted column and disconnected ice or wood falls onto its surviving base',()=>{
  for (const type of ['ice','wood']) {
    const s=recipe({plate:{type,physics:{range:0,temperature:type==='ice'?-.25:1}},shelf:{type:'solid'}},
      ()=>[layer('plate',box(10,3,3,13)),shelf()],10,80);
    const p=run(s), first=p.physics.findIndex(t=>t.plate.support.falling>0);
    assert(first>0);
    assert.equal(px(p.frames[first],11,3)[3],0);
    assert.equal(px(p.frames[first],11,15)[3],255);
    assert.equal(p.physics.at(-1).plate.support.falling,0);
    assert(p.physics.at(-1).plate.support.cells>0);
    for (const f of p.frames) for (let i=3;i<f.data.length;i+=4) assert.equal(f.normals[i],f.data[i]);
    s.materials.plate.physics.temperature=type==='ice' ? -1 : 0;
    assert(run(s).physics.every(t=>t.plate.support.falling===0 && t.plate.support.cells===39));
  }
});

test('a translated melting object deposits film only on painted surfaces and loses it when they disappear',()=>{
  const s=recipe({plate:{type:'ice',physics:{temperature:1}},shelf:{type:'solid'}},
    i=>[{...plate(0,1),x:10,y:8},layer('shelf',...(i<4?[box(10,15,2,1),box(13,20,1,1)]:[]))],7,160);
  const p=run(s);
  assert.equal(p.physics[1].plate.melt,1);
  assert.equal(p.physics[3].plate.support.pools,3);
  for (const [x,y] of [[10,14],[11,14],[13,19]]) assert.equal(px(p.frames[3],x,y)[3],255);
  for (let y=0;y<26;y++) assert.equal(px(p.frames[3],12,y)[3],0);
  assert.equal(p.physics[4].plate.support.pools,0);
  assert.equal(p.frames.at(-1).data.some(Boolean),false);
  assert.equal(p.frames.at(-1).normals.some(Boolean),false);
});

test('gravity sweeps holes at long holds and participates in contact on the resolved pose',()=>{
  const s=recipe({plate:{type:'solid',physics:{support:true}},shelf:{type:'solid'},water:{type:'water',physics:true}},
    ()=>[layer('plate',box(10,2,1,1),box(13,2,1,1)),layer('shelf',box(9,16,3,1)),
      layer('water',box(10,15,1,1))],3,600);
  const result=run(s);
  assert.equal(result.physics[0].plate.wet,0);
  assert.equal(result.physics[1].plate.wet,1);
  assert.equal(result.physics[1].plate.support.cells,1);
  assert.equal(px(result.frames[1],10,2)[3],0);
  assert.equal(px(result.frames[1],13,15)[3],0);
  s.animations.take.frames=['f1','f1','f0'];
  const replay=run(s);
  assert.equal(replay.physics[1].plate.support.cells,2);
  assert.equal(replay.physics[0].plate.support.cells,1);
  assert.equal(replay.physics[2].plate.support.cells,2);
});

test('melted or depth-masked ice cannot support the object above it, even with water left below',()=>{
  const s=recipe({
    plate:{type:'solid',physics:{support:true,range:0}},
    block:{type:'ice',physics:{temperature:1,range:0}},shelf:{type:'solid'}
  },()=>[layer('plate',box(10,5,2,2)),layer('block',box(10,7,2,9)),shelf()],5,80);
  const p=run(s).physics;
  assert.deepEqual(p[0].plate.support.on,['block']);
  assert.equal(p[1].block.support.cells,0);
  assert.equal(p[1].plate.support.falling,4);
  assert.equal(p.at(-1).block.support.pools,2);
  assert.deepEqual(p.at(-1).plate.support.on,['shelf']);
  s.depth={cut:{protectFrom:['block'],behind:['block']}};
  for (const f of s.frames) f.layers.push(layer('cut',box(10,7,2,9)));
  const masked=run(s).physics;
  assert.equal(masked[0].block,undefined);
  assert.equal(masked[0].plate.support.falling,4);
  assert.deepEqual(masked.at(-1).plate.support.on,['shelf']);
});
