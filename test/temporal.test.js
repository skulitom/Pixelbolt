import test from 'node:test';
import assert from 'node:assert/strict';
import { renderProject, inspectProject, previewDepth, briefDiagnostics } from '../src/core.js';
import { compilePoses } from '../src/authoring.js';
import { resizeRecipe } from '../src/resize.js';

const base = { version:1, name:'motion', width:12, height:8, palette:{ a:'#fe0000', b:'#00fe00' } };
const pixel = (x,y=1) => ({ op:'pixel', x, y, color:'a' });
const red = (p,i,x,y=1) => p.frames[i].data[(y*p.width+x)*4];
const series = xs => ({ ...base, frames:xs.map((x,i) => ({ name:'f'+i, layers:[{ name:'wing', ops:[pixel(x)] }] })),
  animations:{ flap:{ frames:xs.map((_,i) => 'f'+i), loop:false } } });
const stable = spec => renderProject({ ...spec, stableMotion:true },{ depth:true });

test('one snap for group, layer, op, shared vertices and both line endpoints', () => {
  const shared = [.2, 0];
  const polygon = { op:'polygon', color:'a', x:.2, y:4, points:[shared,[2.2,0],[.2,2]] };
  const layer = { name:'fin', group:'body', x:.3, ops:[pixel(.6),
    { op:'line', color:'a', x:.6, y:2, x2:2.6, y2:2 }, polygon] };
  const s = { ...base, frames:[{ name:'a', groups:{ body:[.3,0] }, points:{ tip:[1.2,1] },
    layers:[layer,{ ...layer, name:'other', x:5.4, ops:[polygon] }] }] };
  const original = structuredClone(s);
  assert.throws(() => renderProject(s), /integer/);
  const p = stable(s);
  assert.deepEqual(s,original);
  assert.deepEqual(p.frames[0].points.tip, [1,1]);
  assert.equal(red(p,0,1),254);
  assert.equal(red(p,0,2),0);
  assert.equal(red(p,0,1,2),254);
  assert.equal(red(p,0,3,2),254);
  assert.equal(red(p,0,4,2),0);
  assert.equal(red(p,0,1,4),254);
  assert.equal(red(p,0,6,4),254);
  assert.equal(red(p,0,5,4),0);
  assert.deepEqual(p.frames[0].data,previewDepth(p.frames[0].depth));
  assert.deepEqual(p.frames[0].data,stable(JSON.parse(JSON.stringify(s))).frames[0].data);
});

test('opposite camera and sprite motions cancel even across snap thresholds', () => {
  const s = series([0,0,0,0,0,0,0]);
  s.symbols = { dot:['a'] };
  for (const [i,x] of [-.68,-.5,-.32,0,.32,.5,.68].entries()) {
    s.frames[i].groups = { camera:[x,-x] };
    s.frames[i].layers = [{ name:'body', group:'camera', x:-x/2, y:x/2,
      ops:[{op:'stamp',symbol:'dot',x:3-x/2,y:2+x/2}] }];
  }
  const p = stable(s);
  assert.equal(p.jitter.before,0);
  for (const f of p.frames) assert.deepEqual(f.data,p.frames[0].data);
  assert.equal(red(p,0,3,2),254);
});

test('scaled parts project a fractional pivot after reflection, including on resize', () => {
  const s = { ...base, stableMotion:true, parts:{ pin:{ ops:[pixel(1,0)] } },
    frames:[{ name:'a', layers:[{ part:'pin', x:4.3, y:2, scale:1.4 },
      { part:'pin', x:4.7, y:4, scale:1.4, flipX:true }] }] };
  const p = renderProject(s);
  assert.equal(red(p,0,6,2),254);
  assert.equal(red(p,0,3,4),254);
  const {recipe,resized:{offset:[x,y]}} = resizeRecipe(s,[14,12]);
  assert.equal(red(renderProject(recipe),0,6-x,2-y),254);
  assert.equal(red(renderProject(recipe),0,3-x,4-y),254);
});

test('jitter is advisory until enabled, and follows playback through a loop seam', () => {
  const s = series([1,2,1,2,1]);
  const old = renderProject(s);
  assert.equal(old.jitter,undefined);
  const p = renderProject(s,{ jitter:true, depth:true });
  assert.equal(p.jitter.reversals,3);
  assert.equal(p.frames[2].depth.layers[0].jitter,1);
  assert.deepEqual(p.jitter.examples[0].values,[1,2,1]);
  const { diagnostics } = inspectProject(p,{diagnostics:true});
  assert.deepEqual(diagnostics.jitter,p.jitter);
  assert.deepEqual(briefDiagnostics(diagnostics).jitter.examples,[p.jitter.examples[0]]);
  assert.deepEqual(p.frames[2].data,old.frames[2].data);
  const fixed = stable(s);
  assert.equal(fixed.jitter.adjusted,1);
  assert.equal(fixed.jitter.reversals,0);
  assert.equal(red(fixed,2,2),254);
  s.frames.reverse();
  s.animations.flap.direction = 'reverse';
  assert.equal(red(stable(s),2,2),254);
  s.animations.flap = { frames:['f2','f3','f4','f0','f1'], loop:true };
  assert.equal(stable(s).jitter.reversals,0);
});

test('preserve holds, distinct timings, intentional turns, reused poses, rigid layers and marked joints', () => {
  const check = change => {
    const s = series([1,2,1,2,1]);
    change(s,s.animations.flap);
    assert.equal(stable(s).jitter.adjusted,0);
  };
  check(s => { s.animations = {}; });
  check((s,c) => { c.frames.splice(2,0,'f2'); });
  check((s,c) => { c.direction='pingpong'; });
  check(s => { s.frames[2].duration=200; });
  check(s => { s.frames[2].points={ hold:[1,1] }; });
  check(s => { s.frames[1].layers[0].visible=false; });
  check(s => { s.animations.other={frames:['f1','f2','f0']}; });
  check(s => { for (const f of s.frames) {
    const l=f.layers[0]; l.x=l.ops[0].x; l.ops[0].x=0;
  } });
  assert.equal(stable(series([2,2,1,2,2])).jitter.adjusted,0);
  assert.equal(stable(series([1,2,1,2])).jitter.adjusted,0);
});

test('a one-frame exchange of neighbouring colours preserves alpha, palette counts and static stamps', () => {
  const s = series([0,0,0]);
  s.symbols={ first:['ab.'], second:['ba.'], third:['aba'] };
  for (const [i,f] of s.frames.entries()) f.layers[0].ops=[{op:'stamp',symbol:Object.keys(s.symbols)[i],x:1,y:1}];
  const p=stable(s), old=renderProject(s);
  assert.equal(p.jitter.paintSwaps,1);
  assert.equal(red(p,1,1),254);
  assert.equal(red(old,1,2),254);
  const colors = p => Array.from(new Uint32Array(p.frames[1].data.buffer)).sort();
  assert.deepEqual(colors(p),colors(old));
  s.frames[2].layers[0].ops[0].symbol='first';
  assert.equal(stable(s).jitter.paintSwaps,undefined);
  s.frames[2].layers[0].ops[0].symbol='third';
  s.frames[1].palette={a:'#112233'};
  assert.equal(stable(s).jitter.paintSwaps,undefined);
});

test('pose tweens and child sockets carry the remainder, while anchors stay integral', () => {
  const pose = (name,x) => ({name,origin:[x,2],parts:[{name:'root',part:'dot',at:[x-2,0]},
    {name:'joint',part:'dot',attach:{part:'root',point:'tip'},at:[.6,1]},
    {name:'end',part:'dot',attach:{part:'joint',point:'tip'}}]});
  const s = { ...base, format:'pixelforge-poses', parts:{dot:{rows:['a'],anchor:[0,0],points:{tip:[0,0]}}},
    poses:[pose('first',2),pose('last',3),{name:'mid',tween:{from:'first',to:'last',t:.3}}] };
  assert.throws(() => compilePoses(s),/integer/);
  const {recipe,metadata}=compilePoses({...s,stableMotion:true});
  assert.equal(recipe.stableMotion,true);
  const {parts,origin}=metadata.poses.mid;
  assert.deepEqual(origin,[2,2]);
  assert.deepEqual(parts.root.anchor,[3,2]);
  assert.deepEqual(parts.joint.anchor,[3,3]);
  assert.deepEqual(parts.end.anchor,parts.joint.points.tip);
  assert.equal(red(renderProject(recipe),2,3,3),254);
});

test('motion leaves dimensions, replacement pixels and unsupported ops on the integer grid', () => {
  const s = series([1]);
  assert.throws(() => renderProject({...s,stableMotion:1}),/boolean/);
  assert.throws(() => renderProject(s,{jitter:1}),/boolean/);
  s.frames[0].pixels=[{x:1.2,y:0,color:'a'}];
  assert.throws(() => stable(s),/integer/);
  delete s.frames[0].pixels;
  for (const op of [pixel(Infinity),{op:'rect',color:'a',w:1.5,h:2},{op:'clear',x:.25},{op:'polygon',points:[[1,2],[2,3],null]}]) {
    s.frames[0].layers[0].ops=[op];
    assert.throws(() => stable(s), /coordinate|integer|expected/);
  }
});
