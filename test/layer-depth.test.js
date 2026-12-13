// Regression cases for the shared renderer, visibility checks and Studio's temporary composites.
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderProject, depthPixel, previewDepth } from '../src/index.js';
import { validateAction } from '../src/validate.js';
import { createSceneBundle } from '../src/scene-export.js';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import path from 'node:path';

const bar = (name, x, color, w = 1) => ({ name, ops: [{ op: 'rect', x, y: 0, w, h: 1, color }] });
const sample = depth => ({ version: 1, name: 'swim', width: 5, height: 2, background: '#123456',
  ...(depth && { depth }),
  frames: [{ name: 'dip', groups: { swim: [1,0] }, layers: [
    { ...bar('tail', 0, '#ffeeaa', 2), group: 'swim' },
    bar('fin', 3, '#334455'),
    bar('cloud', 2, '#abcdef', 2)
  ] }] });
const draw = spec => renderProject(spec, { depth: true, owners: true });
const hit = (p, x) => depthPixel(p.frames[0].depth, x, 0);
const owner = (p,x) => p.ownerNames[p.frames[0].owners[x]-1];

test('clicking through opaque and translucent paint, hiding and soloing preserve the render', () => {
  const spec = sample(), normal = renderProject(spec);
  assert.equal(normal.frames[0].depth, undefined);
  assert.equal(normal.visibility, undefined);
  spec.frames[0].layers.push({ ...bar('mist', 2, '#111111'), opacity: .5 });
  const p = draw(spec), { depth, data } = p.frames[0];
  assert.deepEqual(hit(p,2).map(h => [h.name, h.order, h.state, h.alpha]), [
    ['mist',4,'translucent',.5], ['cloud',3,'visible',1], ['tail',1,'covered',1], ['background',0,'covered',1]
  ]);
  assert.deepEqual(depthPixel(depth,-1,0),[]);
  assert.deepEqual(previewDepth(depth), data);
  assert.deepEqual([...previewDepth(depth,{hidden:[3,4]}).slice(8,12)],[255,238,170,255]);
  assert.deepEqual([...previewDepth(depth,{solo:1}).slice(12,16)],[0,0,0,0]);
  assert.deepEqual([...previewDepth(depth,{highlight:1,blocker:3}).slice(8,12)],[255,106,66,255]);
  assert.deepEqual(previewDepth(depth,{highlight:1,blocker:4}),data);
  assert.deepEqual(data,renderProject(spec).frames[0].data);
});

test('selective protection restores the tail without changing its neighbor, even in owner and filtered views', () => {
  const base = draw(sample()), spec = sample({ tail: { protectFrom: ['cloud'], requireVisible: true } });
  const p = draw(spec), { depth, data } = p.frames[0];
  assert.deepEqual(p.visibility, []);
  assert.equal(owner(p,2),'tail'); assert.equal(owner(p,3),'cloud');
  assert.equal(hit(p,2)[0].protectedBy,'tail');
  assert.equal(hit(p,2)[0].state,'masked');
  assert.equal(depth.layers[2].masked,1);
  assert.deepEqual(data.slice(12), base.frames[0].data.slice(12));
  assert.deepEqual(previewDepth(depth),data);
  assert.equal(renderProject(spec,{layers:['tail','cloud']}).frames[0].data[8], 255);
  assert.equal(renderProject(spec,{layers:['cloud']}).frames[0].data[8], 171);
  spec.frames[0].layers[0].opacity = .5;
  assert.equal(owner(draw(spec),2),'cloud');
  spec.frames[0].layers[0].visible = false;
  assert.equal(hit(draw(spec),2)[0].state,'visible');
});

test('named prerequisites preserve unrelated order and source indices, reject cycles and never sort the input', () => {
  for (const depth of [{ tail: { inFrontOf: ['cloud'] } }, { cloud: { behind:['tail'] } }]) {
    const spec = sample(depth), copy = structuredClone(spec);
    spec.frames.push({ name:'clear', layers: [bar('tail',2,'#000000')] });
    const p = draw(spec);
    assert.deepEqual(p.frames[0].depth.layers.map(l => [l.name,l.index]), [['cloud',2],['tail',0],['fin',1]]);
    assert.equal(owner(p,2),'tail'); assert.equal(owner(p,3),'fin');
    assert.deepEqual(spec.frames[0],copy.frames[0]);
    assert.equal(renderProject(spec,{layers:['tail','cloud']}).frames[0].data[8],255);
  }
  assert.throws(() => draw(sample({ tail:{behind:['fin']}, fin:{behind:['cloud']}, cloud:{behind:['tail']} })),/cycle/);
  const bad = sample({ tail:{inFrontOf:['cloud']} });
  bad.frames[0].layers[2].ops[0].w = -1;
  assert.throws(() => draw(bad),/layers\[2\].ops\[0\].w/);
});

test('visibility issues name the covering layer and location, skip allowed covers and distinguish missing paint', () => {
  const spec = sample({ tail: { requireVisible: true } });
  const { summary } = validateAction(spec);
  assert.deepEqual(summary.visibility, { issues: 1, coveredFrames: 1, clippedFrames: 0, examples: [{ frame:'dip', layer:'tail', covered:[{by:'cloud', pixels:1, at:[2,0]}] }] });
  assert.match(summary.warnings[0],/tail.*dip.*cloud/);
  spec.frames[0].layers[2].opacity = .25;
  assert.deepEqual(draw(spec).visibility,[]);
  spec.frames[0].layers[2].opacity = 1;
  spec.depth.tail.allowCoverBy = ['cloud'];
  spec.frames.push({ name:'off', layers:[{name:'tail',visible:false}] },{name:'missing'},{name:'blank',layers:[{name:'tail'}]});
  assert.deepEqual(draw(spec).visibility,[
    {frame:'off',layer:'tail',disabled:true},{frame:'missing',layer:'tail',missing:true},{frame:'blank',layer:'tail',empty:true}
  ]);
});

test('local buffer losses are counted before group offsets and final canvas losses are distinct', () => {
  const spec = sample({ tail: { requireVisible:true } });
  spec.frames[0].layers = [{ ...bar('tail',-1,'#000000',7), group:'swim' }];
  const p = draw(spec), l = p.frames[0].depth.layers[0];
  assert.equal(l.visible,4);
  assert.deepEqual(p.visibility,[{frame:'dip', layer:'tail', clipped:{local:2,canvas:1}}]);
  assert.equal(l.clipped,3);
  spec.frames[0].layers[0].ops[0].x = 10;
  assert.equal(draw(spec).frames[0].depth.layers[0].localClip,7);
});

test('replacement and erase are explicit in the stack, inherited paint is a flattened base', () => {
  const spec = sample({ tail:{requireVisible:true} });
  spec.frames[0].pixels = [{x:1,y:0,color:'transparent'}, {x:2,y:0,color:'#abcdef'}];
  spec.frames.push({name:'next',from:'dip',translate:[1,0]});
  const p = draw(spec);
  assert.equal(hit(p,1)[0].state,'erase'); assert.equal(hit(p,2)[0].state,'replacement');
  assert.equal(p.visibility[0].covered[0].by,'frame.pixels');
  assert.equal(depthPixel(p.frames[1].depth,3,0)[0].name,'from dip');
  for (const frame of p.frames) assert.deepEqual(previewDepth(frame.depth),frame.data);
});

test('rules reject invalid names, ambiguous subjects and unsupported settings', () => {
  for (const rule of [{behind:['bogus']},{inFrontOf:['tail']},{protectFrom:[]},{behind:['fin','fin']},
    {requireVisible:1},{allowCoverBy:['fin']},{unknown:true},{protectFrom:'cloud'}])
    assert.throws(() => draw(sample({tail:rule})),/project.depth.tail/);
  assert.throws(() => draw(sample({typo:{}})),/unknown layer/);
  const duplicate = sample({tail:{requireVisible:true}});
  duplicate.frames[0].layers.push(bar('tail',1,'#aaaabb'));
  assert.throws(() => draw(duplicate),/ambiguous/);
  delete duplicate.depth;
  assert.equal(hit(draw(duplicate),1).filter(h => h.name === 'tail').length,2);
});

test('a protected layer hidden behind a solid neighbor cannot exclude paint over that neighbor', () => {
  const spec = sample({ tail: { protectFrom: ['cloud'] } });
  spec.frames[0].layers[1].ops[0].x = 2;
  const p = draw(spec);
  assert.equal(owner(p,2),'cloud');
  assert.equal(hit(p,2)[0].state,'visible');
  assert.deepEqual(previewDepth(p.frames[0].depth),p.frames[0].data);
});

test('offline scene player loads the current compositor for depth and stable rims', async t => {
  const where = await mkdtemp(path.join(tmpdir(), 'pixelbolt-depth-'));
  t.after(() => rm(where, { force:true, recursive:true }));
  const asset = sample({tail:{protectFrom:['cloud']}});
  const source = { format:'pixelforge-scene', version:1, name:'yard', width:5, height:2,
    assets:{swimmer:asset}, instances:[{asset:'swimmer', at:[0,0]}] };
  const { files } = await createSceneBundle(source);
  await writeFile(path.join(where,'package.json'),'{"type":"module"}');
  for (const [name, bytes] of files) if (name.startsWith('player/') && name.endsWith('.js'))
    await writeFile(path.join(where,path.basename(name)),bytes);
  const player = await import(pathToFileURL(path.join(where,'scene.js')));
  const scene = player.prepareScene(source), view = player.renderScene(scene);
  assert.deepEqual([...view.data], [...renderProject(asset).frames[0].data]);
  source.assets.swimmer = { ...sample(), stableRims:true };
  assert.ok((await createSceneBundle(source)).files.has('player/depth.js'));
});
