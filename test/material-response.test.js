// Exercise actual recipe composition, including alpha and layer ownership.
// The same silhouettes, timing and colours must work across media and poses.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderProject, displayPixels, createBundle, decodePNG, compilePoses} from '../src/index.js';
import {resizeRecipe} from '../src/resize.js';
import {FINISHES} from '../src/finishes.js';

const rect=(x,y,w,h,color)=>({op:'rect',x,y,w,h,color});
const alpha=data=>data.filter((_,i)=>i%4===3);
const rgb=(data,w,x,y)=>[...data.slice((y*w+x)*4,(y*w+x)*4+3)];
const count=(data,test)=>new Uint32Array(data.buffer).reduce((n,c,i)=>n+Number(test(c,i)),0);
const pose=(type,extra={},times=[0,250,1000])=>({
  name:'sample',version:1,width:40,height:40,palette:{p:'#96a0ac',q:'#161929'},
  materials:{body:{type,...extra}}, frames:times.map((time,i)=>({name:'p'+i,time,
    layers:[{name:'body',ops:[rect(6,6,28,24,'q'),rect(7,7,26,22,'p')]}]}))
});
const first=spec=>renderProject(spec).frames[0].data;
const pool=(positions,opts={})=>{
  const {type='water',loop=false,ms=80,react=true}=opts;
  const frames=positions.map(([x,y],i)=>({name:'p'+i,duration:ms,layers:[
    {name:'pool',ops:[rect(1,18,54,21,'#274e69')]},
    {name:'object',ops:[rect(x,y,9,8,'#d37e56')]},
    {name:'post',ops:[rect(40,0,1,40,'#171a22')]}
  ]}));
  return {name:'pool',version:1,width:56,height:40,frames,
    materials:{pool:{type,affects:['object'],surfaceY:18,period:0,react}},
    animations:{test:{frames:frames.map(f=>f.name),loop}}};
};
const layer=(frame,n)=>frame.depth.layers[n];
const lake=(spec)=>renderProject(spec,{depth:true}).frames.map(f=>layer(f,0));
const liquid=[39,78,105];
const marks=data=>count(data,c=>c!==0 && c!==0xff694e27);

test('all finishes distinguish the same paint, preserve silhouettes and dark ink and respond to a shared light',()=>{
  const dry=first(pose('solid')), looks=new Set();
  for(const type of FINISHES) {
    const spec=pose(type,{period:1000}), {frames:[a,b,c]}=renderProject(spec,{normals:true});
    looks.add(Buffer.from(a.data).toString('hex'));
    assert.deepEqual(alpha(a.data),alpha(dry),type);
    assert.deepEqual(alpha(a.data),alpha(a.normals),type);
    assert.deepEqual(rgb(a.data,40,6,12),[22,25,41],type);
    assert.deepEqual(c.data,a.data,type);
    assert.deepEqual(first(pose(type,{strength:0})),dry);
    assert.notDeepEqual(first({...spec,materialStyle:{light:[60,60]}}),a.data,type);
    if (['metal','wet','crystal','ice','scales'].includes(type)) assert.notDeepEqual(b.data,a.data,type);
  }
  assert.equal(looks.size,8);
});

test('moving wood keeps its local grain and palette choices are independent of seeking order',()=>{
  const spec=pose('wood',{period:0});
  spec.frames[1].layers[0].x=3;
  const [a,b]=renderProject(spec,{depth:true}).frames;
  assert.deepEqual(layer(a,0).data,layer(b,0).data);
  assert.notDeepEqual(a.data,first({...spec,materialStyle:{pitch:2}}));
  assert.notDeepEqual(a.data,first({...spec,materialStyle:{resolution:'low'}}));
  spec.materialStyle={palette:true};
  spec.palette.light='#fff';
  const locked=renderProject(spec), reverse=renderProject({...spec,frames:spec.frames.toReversed()});
  for(const f of locked.frames) {
    assert.deepEqual(f.data,reverse.frames.find(x=>x.name===f.name).data);
    assert.equal(count(f.data,c=>![0,0xffaca096,0xff291916,0xffffffff].includes(c)),0);
  }
});

test('a water crossing emits droplets, then expanding rings. Grazes and slow entries are weaker',()=>{
  const path=[[18,8],[18,16],[18,19],[18,20],[18,20]];
  const fast=lake(pool(path)), slow=lake(pool(path,{ms:640}));
  assert.equal(marks(fast[0].data),0);
  assert.ok(fast[2].y<18);
  assert.ok(fast[2].y<slow[2].y);
  assert.ok(marks(fast[3].data)>marks(slow[3].data));
  const graze=lake(pool([[18,10],[18,11],[18,10]]));
  assert.ok(marks(graze[1].data)<marks(fast[2].data));
  const scene=pool(path), made=renderProject(scene,{owners:true,normals:true,depth:true});
  for(const f of made.frames) {
    assert.deepEqual(alpha(f.data),alpha(f.normals));
    for(let y=0;y<40;y++) {
      assert.deepEqual(rgb(f.data,56,40,y),[23,26,34]);
      assert.equal(made.ownerNames[f.owners[56*y+40]-1],'post');
    }
  }
  const f=made.frames[2];
  assert.ok(count(f.data,(c,k)=>c && k<18*56 && made.ownerNames[f.owners[k]-1]==='pool')>0);
  const held=lake(pool([[18,21],[18,21],[18,21]]));
  assert.deepEqual(held[0].data,held[2].data);
  assert.notDeepEqual(held[2].data,lake(pool([[14,21],[16,21],[18,21]]))[2].data);
});

test('translating the lake leaves the same space for spray, including with a protected foreground',()=>{
  const scene=pool([[18,8],[18,16],[18,19],[18,20],[18,20]]);
  const shifted=structuredClone(scene);
  for(const f of shifted.frames) {
    const s=f.layers[0];
    s.y=18; s.x=1;
    s.ops[0].x=0; s.ops[0].y=0;
  }
  for (const spec of [scene,shifted]) {
    spec.depth={fence:{protectFrom:['pool']}};
    for (const f of spec.frames) f.layers.unshift({name:'fence',ops:[rect(11,5,4,23,'#191920')]});
  }
  const draw=spec=>renderProject(spec,{normals:true,owners:true}).frames;
  assert.deepEqual(draw(shifted),draw(scene));
});

test('wet sheen dries over elapsed time and looped history crosses the seam only for looping clips',()=>{
  const path=[[18,20],[18,13],[18,6],...Array(18).fill([18,6])];
  const spec=pool(path);
  const dry=pool(path,{react:false});
  const frames=s=>renderProject(s,{depth:true}).frames;
  const wet=frames(spec), clear=frames(dry);
  assert.notDeepEqual(layer(wet[2],1).data,layer(clear[2],1).data);
  assert.deepEqual(layer(wet.at(-1),1).data,layer(clear.at(-1),1).data);
  assert.deepEqual(layer(wet.at(-1),0).data,layer(clear.at(-1),0).data);
  const jump=[[18,16],[18,20],[18,10],[18,7]];
  assert.ok(lake(pool(jump,{loop:true}))[0].y<18);
  assert.equal(lake(pool(jump))[0].y,18);
  const loop=pool(jump,{loop:true}), shifted=structuredClone(loop);
  shifted.animations.test.frames.push(shifted.animations.test.frames.shift());
  assert.deepEqual(lake(loop).map(f=>f.data),lake(shifted).map(f=>f.data));
});

test('separate feet cast separate shadows, masked surfaces and hidden actors cannot disturb water',()=>{
  const scene=pool([[4,15],[4,15]]);
  for(const f of scene.frames) f.layers[1].ops.push(rect(29,15,9,8,'#d37e56'));
  const water=lake(scene)[0];
  assert.deepEqual(rgb(water.data,water.w,20,3),liquid);
  for(const x of [8,33]) assert.notDeepEqual(rgb(water.data,water.w,x-1,4),liquid);
  const hidden=structuredClone(scene);
  hidden.frames.forEach(f=>f.layers[1].visible=false);
  assert.equal(marks(lake(hidden)[0].data),0);
  const blocked=structuredClone(scene);
  blocked.depth={floor:{protectFrom:['pool']}};
  blocked.frames.forEach(f=>f.layers.unshift({name:'floor',ops:[rect(0,18,56,22,'#222')]}));
  const covered=renderProject(blocked,{depth:true});
  assert.equal(marks(layer(covered.frames[0],1).data),0);
  assert.deepEqual(first(blocked),first({...blocked,materials:undefined}));
  const isolated=renderProject(scene,{layers:['pool']});
  assert.equal(marks(isolated.frames[0].data),0);
});

test('smoke and fog open behind moving silhouettes, then close. A still or isolated actor stirs nothing',()=>{
  for(const type of ['smoke','fog']) {
    const spec=pool([[9,22],[13,22],[17,22],...Array(7).fill([17,22])],{type});
    const clouds=lake(spec);
    assert.ok(Math.min(...alpha(clouds[1].data))<175);
    assert.deepEqual(clouds[0].data,clouds.at(-1).data);
    const off=pool([[9,22],[13,22],[17,22]],{type,react:false});
    assert.deepEqual(lake(off)[2].data,clouds.at(-1).data);
    const f=renderProject(spec,{depth:true}).frames[2];
    assert.notDeepEqual(layer(f,1).data,layer(renderProject(off,{depth:true}).frames[2],1).data);
  }
});

test('timed states change wood, heat metal, melt ice, consume fabric and propagate glass fractures',()=>{
  for (const [type,kind] of [['wood','wet'],['metal','heat'],['ice','melt'],['fabric','burn'],['glass','crack']]) {
    const state={kind,start:100,duration:800}, spec=pose(type,{state,period:0},[0,100,500,900]);
    const [a,b,c,d]=renderProject(spec,{normals:true}).frames;
    assert.deepEqual(a.data,b.data);
    assert.notDeepEqual(b.data,c.data,kind);
    assert.notDeepEqual(c.data,d.data,kind);
    assert.deepEqual(alpha(c.data),alpha(c.normals));
    if (kind==='burn') assert.equal(d.data.some(Boolean),false);
    if (kind==='melt') {
      assert.ok(count(d.data,Boolean)<60);
      assert.ok(d.data[(30*40+14)*4+3]>0);
    }
    if (kind==='heat') assert.ok(rgb(d.data,40,10,14)[0]>rgb(b.data,40,10,14)[0]);
    const repeat=pose(type,{period:0,state:{...state,repeat:true}},[100,900]);
    const cycle=renderProject(repeat).frames;
    assert.deepEqual(cycle[0].data,cycle[1].data);
  }
});

test('a crack in a pane crosses the subject behind it, including in a native bundle',async()=>{
  const base=pose('glass',{state:{kind:'crack',duration:1000},affects:['face']});
  for (const f of base.frames) f.layers.push({name:'face',ops:[rect(7,7,26,22,'p')]});
  const {project,files}=await createBundle(base);
  assert.notDeepEqual(project.frames[0].data,project.frames[2].data);
  assert.deepEqual(decodePNG(files.get('frames/p2.png')).data,project.frames[2].data);
});

test('finished rotated pose uses original texels and stable subpixel placement',()=>{
  const poses={version:1,name:'tile',width:19,height:19,palette:{a:'#f44050',b:'#ffefde'},
    format:'pixelforge-poses',parts:{square:{rows:['aaaaaaa','abbbbaa','aaaaaaa','aaaaaaa','aaaaaaa','aaaaaaa','aaaaaaa'],anchor:[3,3]}},
    poses:[0,27,-27].map((rotate,i)=>({name:'spin'+i,origin:[9,9],parts:[{name:'tile',part:'square',rotate}]}))};
  const recipe=compilePoses(poses).recipe;
  const plain=renderProject(recipe);
  recipe.materials={tile:{type:'metal'}};
  const metal=renderProject(recipe);
  for (let i=0;i<3;i++) {
    const screen=f=>displayPixels(f.data,19,19,4);
    const a=screen(plain.frames[i]),b=screen(metal.frames[i]);
    assert.deepEqual(alpha(a),alpha(b));
    assert.notDeepEqual(a,b);
    assert.deepEqual(b,screen(metal.frames[i]));
  }
});

test('validation rejects invalid state, reaction, light and sampling controls, and resizing translates light',()=>{
  for (const rule of [{type:'metal',react:true},{type:'water',state:{kind:'burn'}},{type:'glass',state:{kind:'wet'}},
    {type:'glass',react:true},{type:'metal',state:{kind:'heat',duration:0}},{type:'wood',state:{kind:'burn',from:-1}},
    {type:'smoke',react:1},{type:'wet',strength:3}]) {
    assert.throws(()=>first(pose(rule.type,rule)),/materials.body/);
  }
  for(const style of [{light:[1]},{sun:'transparent'},{resolution:'x'},{pitch:9},{palette:1}])
    assert.throws(()=>first({...pose('metal'),materialStyle:style}),/materialStyle/);
  const lit={...pose('metal'),materialStyle:{light:[10,20]}};
  const padded=resizeRecipe(lit,[46,46]).recipe;
  assert.deepEqual(padded.materialStyle.light,[13,23]);
});
