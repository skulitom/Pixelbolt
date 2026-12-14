// Automatic passes must fit the colour atlas, including opaque backgrounds,
// moving masks, partial coverage and rotated or inherited drawings.
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderProject, displayPixels, createBundle, decodePNG, prepareScene, renderScene } from '../src/index.js';
import { createSceneBundle } from '../src/scene-export.js';
import { keepFrames } from '../src/resize.js';
import { relight } from '../src/materials.js';

const rect = (x,y,w,h,color) => ({op:'rect',x,y,w,h,color});
const water = {type:'water',affects:['minnow'],surfaceY:4,period:800};
const pond = {name:'pond', version:1,width:20,height:12,palette:{a:'#f85734',b:'#334479',c:'#fff'},
  background:'c',materials:{lake:water,minnow:{type:'solid',bevel:4}},
  frames:[0,1,2,3].map(i=>({name:'swim'+i,duration:100,layers:[
    {name:'lake',x:3,ops:[rect(0,0,10,12,'b')]},
    {name:'minnow',x:1+i,ops:[rect(0,2,14,8,'a'),rect(5,4,2,3,'c')]},
    {name:'reeds',ops:[rect(10,3,1,6,'c')]}
  ]}))};
const at = (data,x,y,w=20) => [...data.slice((x+y*w)*4,(x+y*w)*4+4)];
const first = (spec,options) => renderProject(spec,options).frames[0];

test('media sample their own translated coverage across the waterline and preserve foreground and isolation',()=>{
  const dry = first({...pond,materials:undefined}), wet = first(pond,{depth:true});
  for (let y=0;y<12;y++) for (let x=0;x<20;x++) {
    const submerged = x>=3 && x<13 && (x!==10 || y>=9) && y>=4 && y<10;
    assert.equal(wet.blendMask[y*20+x]===1,submerged,[x,y].join());
    assert.equal(at(wet.data,x,y).join() !== at(dry.data,x,y).join(),submerged);
  }
  assert.deepEqual(at(wet.data,4,5),at(wet.depth.layers[1].data,3,3,14));
  assert.deepEqual(at(first(pond,{layers:['minnow']}).data,4,5),at(dry.data,4,5));
  assert.deepEqual(at(first(pond,{layers:['minnow','lake']}).data,4,5),at(wet.data,4,5));
  for (const type of ['fog','glass','smoke','water']) {
    const made = layer => ({...pond,materials:{lake:{...water,type,...layer}}});
    assert.notDeepEqual(first(made({})).data,dry.data);
    assert.deepEqual(first(made({strength:0})).data,dry.data);
    const hidden = structuredClone(made({}));
    hidden.frames[0].layers[0].visible = false;
    assert.deepEqual(at(first(hidden).data,4,5),at(dry.data,4,5));
  }
});

test('time, filtering, fractional display placement and masks stay deterministic',()=>{
  const spec = structuredClone(pond);
  spec.stableMotion = true;
  spec.frames.forEach(f=>{f.layers[1].x += .25;});
  const wet = renderProject(spec), dry = renderProject({...spec,materials:undefined});
  const screen = frame=>displayPixels(frame.data,20,12,4);
  assert.notDeepEqual(screen(wet.frames[0]),screen(dry.frames[0]));
  const held = {...pond,frames:[0,200,800].map(time=>({...pond.frames[0],name:'t'+time,time}))};
  const frames = renderProject(held).frames;
  assert.deepEqual(frames[0].data,frames[2].data);
  assert.notDeepEqual(frames[0].data,frames[1].data);
  const kept = renderProject(keepFrames(spec,2).recipe);
  for (const f of kept.frames) assert.deepEqual(f.data,wet.frames.find(a=>a.name===f.name).data);
});

test('materials reject bad links, duplicate media, order and invalid settings with paths',()=>{
  for (const rule of [{type:'rain'},{type:'solid',affects:['minnow']},{...water,affects:['lake']},
    {...water,affects:['typo']},{...water,tint:'transparent'},{...water,strength:1.1},{...water,refraction:.5},
    {...water,period:-1},{...water,bevel:33}]) {
    assert.throws(()=>renderProject({...pond,materials:{lake:rule}}),/project\.materials\.lake/);
  }
  const reversed = structuredClone(pond);
  reversed.frames[0].layers.reverse();
  assert.throws(()=>renderProject(reversed),/before/);
  assert.doesNotThrow(()=>renderProject({...reversed,depth:{lake:{behind:['minnow']}}}));
  const twice = structuredClone(pond);
  twice.frames[0].layers.splice(1,0,twice.frames[0].layers[0]);
  assert.throws(()=>renderProject(twice),/unique/);
});

// Identical grey rectangles make the material responsible for every
// difference. The subject stays still while its surroundings change.
const sample = (type, options = {}) => ({
  name:'sample', version:1, width:38, height:29, palette:{},
  materials:{medium:{type,affects:['actor'],...options}},
  frames:[0,750,3000].map(time=>({name:'pose'+time,time,layers:[
    {name:'medium',ops:[rect(0,0,38,29,'#435365')]},
    {name:'actor',ops:[rect(8,2,22,26,'#909090')]}
  ]}))
});
const colour = (frame,x,y) => at(frame.data,x,y,38);
const brightness = rgb => rgb[0]+rgb[1]+rgb[2];

test('single-colour masks give four distinct responses, including moving water, rising smoke and slow fog',()=>{
  const staticFrames = [], animated = new Set();
  for (const type of ['glass','water','fog','smoke']) {
    const spec = sample(type,{paintSurface:true});
    const [a,b] = renderProject(spec).frames;
    staticFrames.push(a);
    if (a.data.some((v,i)=>v!==b.data[i])) animated.add(type);
    const fixed = renderProject(sample(type,{paintSurface:true,period:0})).frames;
    assert.deepEqual(fixed[0].data,fixed[1].data);
    const loop = renderProject(sample(type,{paintSurface:true,period:3000}),{normals:true}).frames;
    assert.deepEqual(loop[0].data,loop[2].data);
    assert.deepEqual(loop[0].normals,loop[2].normals);
    const unpainted = first(sample(type));
    assert.deepEqual(colour(unpainted,0,5),[67,83,101,255]);
    // The same reflection crosses the actor regardless of the backdrop mode.
    for (let y=2;y<28;y++) for (let x=8;x<30;x++) assert.deepEqual(colour(a,x,y),colour(unpainted,x,y));
  }
  assert.deepEqual(animated,new Set(['water','fog','smoke']));
  const [glass,water,fog,smoke] = staticFrames;
  assert.ok(brightness(colour(glass,0,4))>brightness(colour(glass,37,4)));
  // Glass has strong diagonal reflections and clear regions on the same row.
  const row = Array.from({length:22},(_,i)=>brightness(colour(glass,i+8,13)));
  assert.ok(Math.max(...row)-Math.min(...row)>90);
  assert.ok(brightness(colour(water,0,0))>brightness(colour(water,0,1)));
  const [red,,blue] = colour(water,15,24);
  assert.ok(blue>red+30);
  assert.ok(brightness(colour(fog,18,26))>brightness(colour(fog,18,2))+100);
  const puffs = Array.from({length:22},(_,i)=>brightness(colour(smoke,8+i,14)));
  assert.ok(Math.max(...puffs)-Math.min(...puffs)>90);
});

test('dense fog covers relief while clear glass keeps it and a painted highlight stays on the pane',()=>{
  const fog = first(sample('fog',{strength:1}),{normals:true});
  assert.deepEqual(at(fog.normals,8,26,38),[128,128,255,255]);
  assert.ok(at(fog.normals,8,3,38)[0]<110);
  const glass = sample('glass');
  for (const frame of glass.frames) frame.layers[0].ops.push(rect(15,0,1,29,'#ffffff'));
  glass.frames[1].layers[1].x = 2;
  const [a,b] = renderProject(glass,{normals:true}).frames;
  assert.ok(at(a.normals,8,10,38)[0]<100);
  assert.deepEqual(colour(a,15,10),colour(b,15,10));
  assert.ok(brightness(colour(a,15,10))>brightness(colour(a,16,10))+90);
});

test('surface paint honours cutouts, masked coverage, opacity, isolation and zero strength',()=>{
  const spec = sample('water',{paintSurface:true,surfaceY:5});
  spec.depth = {stone:{protectFrom:['medium']}};
  for (const frame of spec.frames) {
    frame.layers.unshift({name:'stone',ops:[rect(10,10,2,2,'#222')]});
    frame.layers[1].ops = [rect(0,0,15,29,'#435365'),rect(16,0,22,29,'#435365')];
    frame.layers[1].opacity = .5;
  }
  const wet = first(spec,{depth:true}), clear = first({...spec,materials:undefined});
  for (const [x,y] of [[1,1],[10,10],[15,12],[11,3]]) assert.deepEqual(colour(wet,x,y),colour(clear,x,y));
  assert.notDeepEqual(colour(wet,2,5),colour(clear,2,5));
  assert.equal(colour(wet,2,5)[3],128);
  assert.deepEqual(colour(first(spec,{layers:['medium']}),2,5),colour(wet,2,5));
  assert.notDeepEqual(colour(wet,12,10),colour(clear,12,10));
  spec.materials.medium.strength = 0;
  assert.deepEqual(first(spec).data,clear.data);
  assert.throws(()=>first(sample('water',{paintSurface:'yes'})),/paintSurface/);
  const solid = sample('solid',{paintSurface:true});
  delete solid.materials.medium.affects;
  assert.throws(()=>first(solid),/paintSurface/);
});

test('solid relief survives an opaque backdrop, a mirror, partial coverage and the full sprite canvas',async()=>{
  const art = {...pond,width:320,height:100,frames:[pond.frames[0],{name:'left',from:'swim0',flipX:true}]};
  const {project,files} = await createBundle(art);
  const [a,b] = project.frames;
  const edge = at(a.normals,1,5,320);
  assert.ok(edge[0]<100);
  assert.equal(at(b.normals,318,5,320)[0],256-edge[0]);
  assert.deepEqual(at(a.normals,220,60,320),[128,128,255,255]);
  assert.notDeepEqual(relight(a.data,a.normals,1,0),relight(a.data,a.normals,-1,0));
  assert.deepEqual(a.data,first(art).data);
  assert.match(files.get('pond.tres').toString(),/path="pond.png"/);
  assert.match(files.get('pond.lit.tres').toString(),/path="pond.canvas.tres"/);
  const translucent = structuredClone(pond);
  translucent.frames[0].layers[1].opacity = .5;
  const partial = at(first(translucent,{normals:true}).normals,1,5);
  assert.ok(partial[0]>edge[0] && partial[0]<128);
});

test('an offset sky spanning the canvas does not light up like a raised picture frame',()=>{
  const sky = {name:'sky',y:1,ops:[rect(0,0,20,8,'b')]};
  const spec = {...pond,materials:undefined,frames:[{name:'dusk',layers:[sky]}]};
  const flat = first(spec,{normals:true}).normals;
  for (const [x,y] of [[0,2],[10,1],[19,5],[10,8]]) assert.deepEqual(at(flat,x,y),[128,128,255,255]);
  spec.materials = {sky:{type:'solid',bevel:3}};
  assert.ok(at(first(spec,{normals:true}).normals,0,2)[0]<128);
});

test('generated maps follow trimmed, shared, padded and magnified cells including clears',async()=>{
  const a = {name:'a',ops:[rect(2,1,5,4,'#d3456580')]};
  const art = {...pond,background:'transparent',materials:undefined,sheet:{trim:true,scale:3,padding:2},
    frames:[a,{name:'b',from:'a',translate:[2,3]},{name:'c',from:'a',pixels:[{x:3,y:2,color:'transparent'}]},{name:'empty'}]};
  const {files} = await createBundle(art);
  const [rgb,n,up] = ['.png','.normal.png','.normal_y_up.png'].map(ext=>decodePNG(files.get('pond'+ext)));
  for (const pass of [n,up]) assert.deepEqual([pass.width,pass.height],[rgb.width,rgb.height]);
  for (let i=0;i<n.data.length;i+=4) {
    assert.equal(n.data[i+3],rgb.data[i+3]);
    if (n.data[i+3]) assert.equal(n.data[i+1]+up.data[i+1],255);
    else assert.equal(n.data[i]+n.data[i+1]+n.data[i+2],0);
  }
  const plain = await createBundle(art,{plain:true});
  assert.deepEqual(plain.files.get('pond.png'),files.get('pond.png'));
  assert.ok(![...plain.files.keys()].some(k=>/normal|canvas|lit\.tres/.test(k)));
  await assert.rejects(createBundle(art,{normal:art,plain:true}),/plain/);
});

test('scene lighting takes generated material normals, authored passes keep priority, and offline viewers carry the renderer',async()=>{
  const scene = {format:'pixelforge-scene',version:1,name:'bank',background:'transparent',width:20,height:12,
    duration:400,assets:{fish:pond},instances:[{name:'subject',asset:'fish',animation:'default',at:[0,0]}],
    lighting:{ambient:.4,lights:[{sun:[-.8,1.5],strength:.9,color:'#ffffff'}]}};
  const prepared = prepareScene(scene);
  assert.deepEqual(prepared.assets.fish.normal.frames[0].data,first(pond,{normals:true}).normals);
  assert.notDeepEqual(renderScene(prepared).data,renderScene(prepared,{lit:false}).data);
  const off = prepareScene({...scene,lighting:{...scene.lighting,normals:false}});
  assert.equal(off.assets.fish.normal,undefined);
  const explicit = prepareScene({...scene,assets:{fish:{recipe:pond,normal:pond}}});
  assert.deepEqual(explicit.assets.fish.normal.frames[0].data,first(pond).data);
  const {files} = await createSceneBundle(scene);
  for (const file of ['assets/0/normal.png','assets/0/normal_y_up.png','player/materials.js','player/material-physics.js','player/material-support.js','player/scene.js']) assert.ok(files.has(file),file);
});
