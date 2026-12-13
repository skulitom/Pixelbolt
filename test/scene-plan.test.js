import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { planScene } from '../src/scene-plan.js';
import { resolveReferences } from '../src/resolve.js';
import { COMPILERS } from '../src/presets.js';
import { compileScene } from '../src/scene-bake.js';
import { createSceneBundle } from '../src/scene-export.js';
import { renderScene, prepareScene } from '../src/scene.js';
import { renderProject } from '../src/core.js';
import { compileBodies, bodiesFrames } from '../src/bodies.js';
import { outranks, planScatter } from '../src/scatter.js';
import { dust } from '../showcase/organic/reactions.mjs';
import { hut } from '../showcase/organic/sky.mjs';
import { compilePowder } from '../src/powder.js';
import { reduceBurn } from '../src/field-routes.js';
import { compileFluid, createLiveFluid } from '../src/fluid.js';

const fixture = name => JSON.parse(readFileSync(new URL('../examples/' + name + '.json', import.meta.url)));
const dot = { version: 1, name: 'dot', width: 1, height: 1, palette: { r: '#fc3020' },
  frames: [{ name: 'red', duration: 71, ops: [{ op: 'pixel', x: 0, y: 0, color: 'r' }] }],
  animations: { play: { loop: false, frames: ['red'] } } };
function sceneFor(input) {
  const [animation, effect] = Object.entries(input.effects)[0];
  return { format: 'pixelforge-scene', name: 'reaction', version: 1,
    width: input.width, height: input.height, duration: effect.duration * effect.frames,
    assets: { sim: input, dot },
    instances: [{ name: 'world', asset: 'sim', at: [0, 0], animation }],
    reactions: [{ id: 'blink', source: 'world', asset: 'dot', animation: 'play', anchor: [0, 0], on: 'break' }] };
}
function forced() {
  const body = { format:'pixelforge-bodies', version:1, name:'world', width:20, height:20, palette:{ w:'#fff' },
    effects:{ play:{ frames:5, duration:40, bodies:[{ name:'tile', shape:'box', size:[6,6], at:[10,9], fill:'w', fixed:true }],
      events:[{ frame:1, body:'tile', power:'break', count:3 }] } } };
  return sceneFor(body);
}
test('the shared CLI and MCP resolver defers simulation until the reaction collector is attached', async () => {
  const source = forced();
  const editable = await resolveReferences(source);
  assert.deepEqual(editable.document, source);
  const result = await resolveReferences(source, { compilers: COMPILERS });
  const direct = planScene(source);
  assert.deepEqual(result.plan, direct.plan);
  assert.deepEqual(result.document, direct.document);
  assert.equal(result.plan.reactions.events.length, 1);
});

test('contacts reduce per pair and frame, thresholds and cooldown are independent of breaks and sparse sampling', () => {
  for (const [name, raw, winners, weak, strong] of [
    ['crate-smash',767,540,159,63], ['crate-topple',40,35,10,2], ['bouncing-pixel',11,11,3,0], ['wrecking-ball',25,20,10,5]
  ]) {
    const src = fixture(name + '.bodies');
    const { hits, breaks, ...plain } = compileBodies(src, { recordHits: true, recordBreaks: true });
    assert.deepEqual(plain, compileBodies(src));
    const stream = bodiesFrames(src, undefined, { recordHits: true, recordBreaks: true });
    const full = renderProject(plain.recipe);
    for (let i = 0; i < stream.frames; i += 7) assert.deepEqual(stream.image(i), full.frames[i].data);
    stream.image(stream.frames - 1);
    assert.deepEqual(stream.recordedHits(), hits);
    assert.deepEqual(stream.recordedBreaks(), breaks);
    assert.deepEqual([hits.points, hits.events.length], [raw, winners]);
    const s = sceneFor(src);
    s.reactions.push(...[1,2].map(minSpeed => ({ ...s.reactions[0], on:'hit', id:'hit'+minSpeed, minSpeed })));
    const { plan } = planScene(s);
    assert.deepEqual(plan.reactions.bindings.map(b => b.accepted), [breaks.length,weak,strong]);
    for (const row of plan.reactions.bindings.slice(1))
      assert.equal(row.accepted + row.cooling + row.slow, winners);
    if (name === 'crate-smash') {
      assert.equal(plan.reactions.events.filter(e => e.frame === 13 && e.kind === 'break').length, 2);
      assert.deepEqual(breaks[0].at256, [8560,11817]);
    }
  }
});

test('bound effects preserve the source, stop at the exact endpoint, revalidate saved plans and reject bad bindings', () => {
  const s = forced(), input = structuredClone(s);
  const { document, plan, scene } = planScene(s);
  assert.deepEqual(s, input);
  assert.deepEqual(planScene(s, { expected: JSON.parse(JSON.stringify(plan)) }).document, document);
  const draws = time => renderScene(scene, { time, draws: true }).draws.map(d => d.asset);
  assert.deepEqual(draws(39), ['sim']);
  assert.deepEqual(draws(110), ['sim','dot']);
  assert.deepEqual(draws(111), ['sim']);
  const baked = compileScene(s);
  assert.deepEqual(baked.metadata.authoring, plan);
  assert.ok(baked.metadata.plan.times.includes(111));
  s.assets.sim.effects.play.most = 1;
  assert.equal(planScene(s).plan.reactions.events.length, 0);
  delete s.assets.sim.effects.play.most;
  s.assets.dot = { ...dot, palette: { r:'#0099ff' } };
  assert.throws(() => planScene(s, { expected: plan }), /stale/);
  for (const patch of [{ body:'lost' },{ except:['lost'] },{ body:'tile', except:['tile'] },{ asset:'absent' },
    { id:'' },{ animation:'absent' },{ source:'unknown' },{ on:'hit' },{ on:'break',cooldown:0 },{ typo:1 }])
    assert.throws(() => planScene({ ...s, reactions:[{ ...s.reactions[0], ...patch }] }), /reactions/);
  assert.throws(() => planScene({ ...s, reactions:[...s.reactions,...s.reactions] }), /duplicate/);
});

test('subpixels, fixed anchor, scale and authored offsets apply once, even offscreen', () => {
  const s = forced();
  s.assets.sim.subpixels = 2;
  Object.assign(s.instances[0], { at:[-40,-40], anchor:[2,3], scale:2, lift:1 });
  Object.assign(s.reactions[0], { offset:[-1,4], behind:true });
  const { document, plan } = planScene(s);
  assert.deepEqual(plan.reactions.events[0].at, [-5,-7]);
  assert.ok(plan.reactions.events[0].clipped);
  assert.equal(document.instances[0].asset, 'dot');
  s.instances[0].at = [10,10];
  const d = renderScene(planScene(s).scene, { time:40, draws:true }).draws[0];
  assert.deepEqual([d.x,d.y,d.scale], [45,43,2]);
});

test('field routing uses actual steps, replays independently of seeks and keeps the donor unchanged', () => {
  const input = hut(fixture('hut-fire.powder'),fixture('smoke-puff.fluid'));
  const { plan, scene, document } = planScene(input);
  const { sources, routes, receivers, scans } = plan.fields;
  assert.deepEqual([scans,sources[0].entries,sources[0].ignitions,routes[0].counts.sent],[2488320,107,107,14]);
  assert.deepEqual(document.assets.fire,compilePowder(input.assets.fire).recipe);
  const puffs = JSON.parse(JSON.stringify(receivers[0].puffs)), gas = input.assets.gas;
  assert.deepEqual(document.assets.gas,compileFluid(gas,{puffs}).recipe);
  const frames = scene.assets.gas.recipe.frames;
  const hash = createHash('sha256');
  const live = createLiveFluid(gas,{warmup:0});
  for(const [i,f] of frames.entries()) {
    for(const {frame,...point} of puffs) if(frame===i) live.puff(point);
    live.step();
    assert.deepEqual(Buffer.from(live.render().rgba),Buffer.from(f.data));
    hash.update(f.data);
  }
  assert.equal(hash.digest('hex'),'b899af5d2adf707af813a78555a9fd1f49f17ceebc64791d2cb0b3a5647434c4');
  assert.equal(frames.filter(f=>f.data.some(v=>v)).length,66);
  const samples=[0,600,2100,7140].map(time=>renderScene(scene,{time}).data);
  for(const [i,time] of [7140,2100,600,0].entries()) assert.deepEqual(renderScene(scene,{time}).data,samples[3-i]);
  input.fieldRoutes.push({...input.fieldRoutes[0],id:'back',from:'gas',to:'fire'});
  assert.throws(()=>planScene(input),/rise.*back/);
  input.fieldRoutes.pop();
  input.assets.fire.scene=[];
  input.assets.fire.inputs=[];
  const muted=planScene(input);
  assert.equal(muted.plan.fields.routes[0].requests.length,0);
  assert.ok(muted.scene.assets.gas.recipe.frames.every(f=>!f.data.some(v=>v)));
  assert.throws(()=>compileFluid(gas,{puffs:Array(257).fill(puffs[0])}),/256 puffs/);
});

test('one moving burning grain enters without new ignition even across skipped samples', () => {
  const source={format:'pixelforge-powder',name:'grain',version:1,width:8,height:8,base:'sandbox',
    scene:[{material:'oil',rect:[3,1,1,1],burning:true}],clips:{step:{frames:2,every:3}}};
  const {activity,...plain}=compilePowder(source,{recordActivity:true});
  assert.deepEqual(plain,compilePowder(source));
  assert.deepEqual(activity.entries.map(e=>[e.tick,e.x,e.y]),[[1,3,2],[2,3,3],[3,3,4]]);
  assert.deepEqual(activity.ignitions,[]);
});

test('field admission has strict clocks, ties, cooldown, off-grid and final-step accounting', () => {
  const rule={bin:8,threshold:2,cooldown:6,limit:3,offset:[0,0]};
  const src={clip:{start:1,duration:40,every:3},width:32,height:8}, dst={width:16,height:4,durations:[40,20,20,20]};
  const reduce=(points,other={})=>reduceBurn(points,src,dst,{...rule,...other});
  const pair=(tick,x=0)=>[{tick,x,y:0},{tick,x:x+1,y:0}];
  assert.equal(reduce(pair(1,7)).counts.small,2);
  const four = reduce([0,8,16,24].flatMap(x=>pair(1,x)).concat(pair(2,24)));
  assert.deepEqual(four.requests.map(r=>r.bucket),[0,1,2,3]);
  assert.equal(four.counts.limited,1);
  const r=reduce([1,6,7].flatMap(t=>pair(t)));
  assert.deepEqual(r.requests.map(e=>[e.tick,e.status]),[[1,'sent'],[7,'late']]);
  assert.equal(r.counts.cooling,1);
  const full=reduceBurn([1,6,7].flatMap(t=>pair(t)),src,{...dst,durations:Array(10).fill(20)},rule);
  assert.deepEqual(full.requests.map(e=>[e.tick,e.frame]),[[1,1],[7,5]]);
  assert.equal(reduce(pair(4)).requests[0].time,60);
  assert.equal(reduce(pair(1),{offset:[-100,0]}).counts.outside,1);
});

test('surface births match cold live playback, use variable holds and scale Q8 locations once', () => {
  const water=fixture('crate-splash.fluid'), s=sceneFor(water);
  s.width*=3; s.height*=3; s.reactions[0].on='spray';
  const { spray,...plain }=compileFluid(water,{recordSpray:true});
  assert.deepEqual(plain,compileFluid(water));
  const live=createLiveFluid(water,{warmup:0,recordSpray:true}), recorded=[];
  const amounts=new Set();
  for(let i=0;i<live.frames;i++){live.step(); recorded.push(...live.takeSpray()); amounts.add(live.particles);}
  assert.equal(amounts.size,1);
  assert.deepEqual(recorded,spray);
  assert.equal(spray.length,23);
  assert.deepEqual([spray[0].frame,...spray[0].at256],[9,13119,8176]);
  const e=Object.values(water.effects)[0];
  e.duration=[70,...Array(119).fill(50)];
  const result=planScene(s);
  const a=result.plan.reactions.events[0];
  assert.deepEqual([a.time,...a.at],[470,154,96]);
  delete e.whitewater;
  assert.throws(()=>planScene(s),/surface spray/);
  const dry=Object.values(compileFluid(water).metadata.effects)[0];
  assert.deepEqual(dry.bodies.paths,Object.values(plain.metadata.effects)[0].bodies.paths);
});

test('capacity includes existing placements and never truncates a break', () => {
  const s = forced();
  const spare = { asset:'dot', at:[1,1] };
  s.instances.push(...Array(254).fill(spare));
  assert.equal(planScene(s).scene.instances.length,256);
  s.instances.push(spare);
  assert.throws(() => planScene(s), /256 placements at frame 1/);
});

test('moved pane effects replay independently of seek order and changes stay within their own windows', () => {
  const { authored, scene } = dust(fixture('crate-smash.bodies'));
  const resolved = planScene(authored);
  const full = prepareScene(scene), base = prepareScene({ ...scene, instances:[scene.instances[0]] });
  const originals = [];
  let changed = 0;
  for (let i = 0; i < 152; i++) {
    const time = i * 40, rgba = renderScene(full, { time }).data;
    if (i < 40) originals.push(rgba);
    const overlay = resolved.plan.reactions.events.some(e => e.time <= time && time < e.end);
    if (!overlay) assert.deepEqual(rgba,renderScene(base,{time}).data);
    if (rgba.some((v,j) => v !== base.assets.base.recipe.frames[i].data[j])) changed++;
  }
  assert.equal(changed,25);
  for (let i = originals.length - 1; i >= 0; i--)
    assert.deepEqual(renderScene(resolved.scene,{time:i*40}).data,originals[i]);
});

const rule = { ground:'ground', allow:'g', layers:['things','shadows'], variants:'rb', seed:7, radius:1.5, density:[2,3] };
function glade() {
  const g = fixture('iso-glade.scene');
  for (const a of Object.values(g.assets)) a.recipe = fixture(a.recipe.slice(0,-5));
  return { ...g, scatter:structuredClone(rule) };
}
const order = (a,b) => a.y-b.y || a.x-b.x;
function picks(s, rule) {
  const report = {};
  planScatter(s,rule,report);
  return report.scatter.picks;
}
test('raised decoration stays on its ground, exports to Tiled once and plays without the planner',async()=>{
  const s=glade();
  for(const p of s.instances) if(p.tilemap) p.tilemap.heights=['000100','000000','000000','000000','000000','000000'];
  const baked=await createSceneBundle(s);
  const flat=JSON.parse(baked.files.get('scene.json'));
  assert.equal(flat.scatter,undefined);
  assert.deepEqual(renderScene(prepareScene(flat)).data,renderScene(planScene(s).scene).data);
  const plan=JSON.parse(baked.files.get('alignment.json')).authoring;
  assert.deepEqual(plan.scatter.picks,picks(s,rule));
  const count=files=>[...files.get('scene.tmx').toString().matchAll(/<object [^>]*name="things"/g)].length;
  delete s.scatter;
  const before=await createSceneBundle(s);
  assert.equal(count(baked.files)-count(before.files),plan.scatter.picks.length);
  assert.notDeepEqual(renderScene(baked.scene).data,renderScene(before.scene).data);
});

test('isometric scenery respects occupied silhouettes and shadows across translated partitions', () => {
  const s = glade(), original = structuredClone(s);
  const { scene, plan, document } = planScene(s);
  assert.deepEqual(s, original);
  assert.deepEqual([plan.scatter.available,plan.scatter.picks.length],[13,6]);
  assert.equal(createHash('sha256').update(renderScene(scene).data).digest('hex'),
    '8e6e41173fe3870e5a131f9860c493430fed43eb6c49965165a38d2f274fd852');
  for (const {x,y,key} of plan.scatter.picks)
    for (const name of rule.layers) assert.equal(document.instances.find(p=>p.name===name).tilemap.rows[y][x],key);
  for (let seed=0;seed<32;seed++) for (const size of [2,3]) {
    const parts=[];
    for(let y=0;y<6;y+=size) for(let x=0;x<6;x+=size)
      parts.unshift(...picks(s,{...rule,seed,region:[x,y,size,size]}));
    assert.deepEqual(parts.sort(order), picks(s,{...rule,seed}));
  }
  assert.ok(outranks(3,3,-1,0) && !outranks(3,3,0,1));
  const edited = glade();
  edited.instances.find(p=>p.name==='things').tilemap.rows[0] = 'TtTrBS';
  assert.throws(() => planScene(edited,{expected:plan}), /stale/);
  assert.throws(() => planScene({...s,scatter:{...rule,variants:'X'}}), /map key/);
});
test('sparse scenery on a negative grid is local, bounded, repeatable and independent of palette choices', () => {
  const s = glade();
  for(const p of s.instances) if(p.tilemap) p.tilemap.rows=Array(48).fill((p.name==='ground'?'g':'.').repeat(64));
  for(let seed=0;seed<12;seed++) for(const radius of [2,4,6]) {
    const config = {...rule,seed,radius,origin:[-32,-24]};
    const whole = picks(s,config), parts=[];
    for(let y=0;y<48;y+=16) for(let x=0;x<64;x+=16)
      parts.unshift(...picks(s,{...config,region:[x,y,16,16]}));
    assert.deepEqual(parts.sort(order),whole);
    for(const a of whole) for(const b of whole) if(a!==b) assert.ok((a.x-b.x)**2+(a.y-b.y)**2>radius*radius);
    const ids = entries=>entries.map(p=>[p.x,p.y]);
    assert.deepEqual(ids(picks(s,{...config,variants:'r'})), ids(whole));
    const far = p=>Math.abs(p.x-24)>radius || Math.abs(p.y-20)>radius;
    assert.deepEqual(whole.filter(far),picks(s,{...config,protect:[[24,20,1,1]]}).filter(far));
  }
  const spaced = picks(s,{...rule,radius:1,footprint:[2,1,2,1],protect:[[31,0,1,48]]});
  assert.ok(spaced.length && spaced.every(p=>Math.abs(p.x-31)>2));
  for(const a of spaced) for(const b of spaced) if(a!==b) assert.ok(Math.abs(a.x-b.x)>4 || Math.abs(a.y-b.y)>2);
  assert.deepEqual(picks(s,{...rule,protect:[[0,0,64,48]]}),[]);
  assert.deepEqual(picks(s,{...rule,density:[0,1]}),[]);
  assert.throws(()=>picks(s,{...rule,footprint:[32,32,32,32]}),/checks/);
});
