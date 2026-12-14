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

test('fractional strokes sample the actual slope in both directions and on a resized canvas', () => {
  const points = [[1,1.4],[9,3.4],[1,6.4]];
  const line = (a,b) => ({ op:'line',x:a[0],y:a[1],x2:b[0],y2:b[1],color:'a' });
  const draw = op => stable({ ...base, frames:[{name:'pose',ops:[op]}] });
  const p = draw(line(points[0],points[1]));
  assert.deepEqual(p.frames[0].data,draw(line(points[1],points[0])).frames[0].data);
  assert.equal(red(p,0,2,2),254);
  assert.equal(red(p,0,2,1),0);
  const s = { ...base, stableMotion:true, frames:[{name:'pose',groups:{root:[0,.2]},layers:[
    {name:'joint',group:'root',y:.2,ops:[line([1,1],[9,3])]}]}] };
  assert.deepEqual(renderProject(s).frames[0].data,p.frames[0].data);
  const {recipe,resized:{offset:[x,y]}} = resizeRecipe(s,[16,12]);
  const resized = renderProject(recipe);
  for (let i=0;i<12;i++) for (let j=0;j<8;j++) assert.equal(red(resized,0,i-x,j-y),red(p,0,i,j));
  const polygon = { op:'polygon',points,color:'#ed001280' };
  const shape = draw(polygon).frames[0].data;
  assert.deepEqual(shape,draw({ ...polygon,points:points.slice().reverse() }).frames[0].data);
  assert.equal(shape[(12+2)*4+3],0);
  assert.equal(shape[(24+2)*4+3],128);
  for (let i=3;i<shape.length;i+=4) assert.ok(shape[i]===0 || shape[i]===128);
  const part = { ...base,parts:{stroke:{ops:[line([0,0],[4,2])]}},
    frames:[{name:'pose',layers:[{part:'stroke',x:9,y:1.4,scale:[2,1],flipX:true}]}] };
  assert.deepEqual(stable(part).frames[0].data,draw(line([9,1.4],[1,3.4])).frames[0].data);
});

test('each fractional line keeps both endpoints and one cell per major step', () => {
  const from = [5.3,3.6], to = [19.7,14.4];
  for (const horizontal of [true,false]) for (const mirror of [true,false]) {
    const transform = ([x,y]) => horizontal ? [mirror ? 22-x : x,y] : [y,mirror ? 22-x : x];
    const [x,y] = transform(from), [x2,y2] = transform(to);
    const s = { ...base,width:24,height:24,frames:[{name:'pose',ops:[{op:'line',x,y,x2,y2,color:'a'}]}] };
    const p = stable(s);
    assert.equal(red(p,0,Math.round(x),Math.round(y)),254);
    assert.equal(red(p,0,Math.round(x2),Math.round(y2)),254);
    assert.equal(new Uint32Array(p.frames[0].data.buffer).filter(Boolean).length,16);
  }
});

// The red underpaint is visible only through a gap between two inclusive edges.
function stripe(start, gap, slope = 0, vertical = false) {
  const box = (a,b,color) => ({ op:'polygon', color,
    points:[[0,a],[11,a],[11,b],[0,b]].map(([x,y]) => vertical ? [y+slope*x,x] : [x,y+slope*x]) });
  return [box(-3,11,'a'), box(-3,start,'b'), box(start+gap,11,'#0000fe')];
}

test('narrow paint stays continuous without doubling as either axis crosses the pixel grid', () => {
  for (const vertical of [false,true]) for (const slope of [0,.25,-.25]) for (const gap of [.5,1,2]) {
    const frames = Array.from({length:16}, (_,i) => {
      const ops = stripe(5+i/16,gap,slope,vertical);
      if (i%2) ops.forEach(op => op.points.reverse());
      if (i%3) [ops[1],ops[2]] = [ops[2],ops[1]];
      return {name:'pose'+i,layers:[{name:'stripe',ops}]};
    });
    const s = {...base,height:12,frames}, p = stable(s);
    for (const [i,f] of p.frames.entries()) for (let x=1;x<11;x++) {
      let count = 0;
      for (let y=0;y<12;y++) {
        const j = (vertical ? x*12+y : y*12+x)*4;
        if (f.data[j] === 254) {
          count++;
          assert.ok(Math.abs(y-(5+i/16+slope*x+gap/2)) <= gap/2+.25*(1+Math.abs(slope)),JSON.stringify({x,y,slope,vertical,gap,i}));
        }
      }
      assert.equal(count,Math.ceil(gap),JSON.stringify({x,slope,vertical,gap,i}));
    }
  }
});

test('touching or overlapping fills hide the band, including exact shared sample positions', () => {
  for (const gap of [0,-.5]) for (const slope of [0,.25,-.25]) for (const start of [4,4.25,4.5,4.75]) {
    const ops = stripe(start,gap,slope);
    const p = stable({...base,frames:[{name:'pose',ops}]});
    for (let x=0;x<12;x++) for (let y=0;y<8;y++) assert.equal(red(p,0,x,y),0);
  }
});

test('a shared jagged edge occludes the underpaint even beside the traced span', () => {
  const edge = [[-1,17.39],[3.25,8.3],[7.5,13.47],[11.75,16.38],[16,11.8],[20.25,14.78],[24.5,8.92]];
  const panel = (points,color) => ({op:'polygon',points,color});
  const bottom = panel([...edge,[24.5,24],[-1,24]],'b');
  const top = panel([...edge,[24.5,-1],[-1,-1]],'#0000fe');
  const paper = panel([[0,0],[23,0],[23,23],[0,23]],'a');
  for (const pair of [[top,bottom],[bottom,top]]) {
    const draw = ops => stable({...base,width:24,height:24,frames:[{name:'pose',ops}]}).frames[0].data;
    assert.deepEqual(draw([paper,...pair]),draw(pair));
  }
});

test('paint bands respect explicit marks, translucent paint, the perimeter and the motion switch', () => {
  const ops = stripe(3,1);
  const draw = (ops,stableMotion=true) => renderProject({...base,stableMotion,frames:[{name:'pose',ops}]});
  const p = draw(ops), raw = draw(ops,false);
  assert.equal(red(raw,0,5,3),0);
  assert.equal(red(p,0,5,3),254);
  assert.equal(red(p,0,0,3),0);
  assert.equal(red(p,0,11,3),0);
  for (const mark of [{op:'pixel',x:5,y:3},{op:'line',x:2,y:3,x2:9,y2:3},
    {op:'rect',x:4,y:2,w:16,h:16},{op:'ellipse',x:4,y:2,w:3,h:3},
    {...ops[1],filled:false}]) {
    const s = [...ops,{...mark,color:'b'}];
    assert.equal(red(draw(s),0,5,3),0);
  }
  const tint = [...ops,{op:'pixel',x:5,y:3,color:'#fe000080'}];
  assert.equal(red(draw(tint),0,5,3),red(draw(tint,false),0,5,3));
  const wash = [{...ops[0],color:'#fe000080'},...ops.slice(1)];
  assert.deepEqual(draw(wash).frames[0].data,draw(wash,false).frames[0].data);
});

test('an earlier stroke cannot punch through the border of the next overlapping shape', () => {
  const panel = (top,color) => ({op:'polygon',color,points:[[0,top],[11,top],[11,7],[0,7]]});
  const ops = [panel(0,'a'),{op:'line',x:0,y:2,x2:11,y2:2,color:'#0000fe'},panel(3.25,'b'),panel(4.25,'a')];
  const p = stable({...base,frames:[{name:'pose',layers:[{name:'feathers',ops}]}]});
  for (let x=0;x<12;x++) assert.equal(red(p,0,x,3),0);
});

test('a highlight on the silhouette stays attached to the fill beneath it', () => {
  const panel = (top,color) => ({op:'polygon',color,points:[[0,top],[11,top],[11,6],[0,6]]});
  const ops = [panel(1,'a'),panel(4,'b'),panel(2.25,'b'),{op:'line',x:0,y:1,x2:11,y2:1,color:'#0000fe'}];
  const p = stable({...base,frames:[{name:'pose',layers:[{name:'fin',ops}]}]});
  for (let x=0;x<12;x++) assert.equal(red(p,0,x,2),0);
});

test('settle an interior colour boundary in canvas space while protecting isolated accents', () => {
  const s = series([0,0,0]);
  for (const [i,f] of s.frames.entries()) {
    const shift = i===1 ? 0 : 1;
    const box = (left,top,right,bottom,color) => ({op:'polygon',color,
      points:[[left,top],[right,top],[right,bottom],[left,bottom]].map(([x,y])=>[x-shift,y])});
    f.groups={ body:[shift,0] };
    f.layers=[{name:'joint',group:'body',ops:[box(1,1,8+i,6,'a'),box(2,2,i===1?5:4,5,'b'),pixel(3-shift,3)]}];
  }
  const p=stable(s);
  assert.equal(red(renderProject(s),1,5,4),0);
  assert.equal(red(p,1,5,4),254);
  assert.equal(red(p,1,3,3),254);
  assert.ok(p.jitter.boundaryPixels>0);
  s.frames[1].duration=150;
  assert.equal(red(stable(s),1,5,4),0);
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
