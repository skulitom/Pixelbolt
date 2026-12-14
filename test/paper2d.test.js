import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createBundle, decodePNG } from '../src/index.js';
import { embedBundleRecipe } from '../src/export.js';

const sprite = (a, b, x = 0) => ({
  version: 1, name: 'orb', width: 3, height: 2, sheet: { columns: 2, scale: 2, padding: 0 },
  palette: { r: '#ff0000', g: '#00ff00' },
  frames: [a,b].map((color,i) => ({ name: 'f' + i, duration: 41 + i * 18,
    ops: [{ op: 'pixel', x, y: 1, color }] }))
});
const spec = sprite('r','r'), normal = sprite('g','r'), emissive = sprite('r','g',2);
const settings = { paper2d: true, normal, emissive };

test('Paper2D layers preserve distinct data and outlying light, including after embedding', async () => {
  const plain = await createBundle(spec);
  assert.equal(plain.files.has('pixelbolt_paper2d.py'), false);
  const bundle = await createBundle(spec, settings);
  const { files } = bundle;
  assert.ok(files.has('pixelbolt_paper2d.py'));
  const { width, height, data } = decodePNG(files.get('orb.emissive.png'));
  assert.deepEqual([width,height],[12,4]);
  const pixel = x => Array.from(data.slice((width * 2 + x) * 4, (width * 2 + x + 1) * 4));
  assert.deepEqual(pixel(4),[255,0,0,255]);
  assert.deepEqual(pixel(11),[0,255,0,255]);
  for (const embed of [false,true]) {
    if (embed) await embedBundleRecipe(bundle,spec,'1.0.0');
    const manifest = JSON.parse(files.get('orb.paper2d.json'));
    assert.deepEqual(manifest.slots,['orb.normal.png','orb.emissive.png']);
    assert.deepEqual(Object.keys(manifest.hashes),['orb.atlas.json','orb.png',...manifest.slots]);
    for (const [path,hash] of Object.entries(manifest.hashes))
      assert.equal(hash,createHash('sha256').update(files.get(path)).digest('hex'));
  }
});

test('Paper2D refuses missing, reordered and ambiguous passes', async () => {
  await assert.rejects(createBundle(spec,{plain:true,paper2d:true,emissive}),/normal map/);
  const {files} = await createBundle({...spec,sheet:{trim:false}},{paper2d:true,emissive});
  assert.deepEqual(JSON.parse(files.get(spec.name+'.paper2d.json')).slots,[spec.name+'.normal.png',spec.name+'.emissive.png']);
  await assert.rejects(createBundle(spec,{...settings,emissive:{...emissive,frames:[...emissive.frames].reverse()}}),/ordered frame names/);
  await assert.rejects(createBundle(spec,{...settings,normal:{...normal,width:4}}),/normal pass/);
  const trimmed = {...spec,sheet:{trim:true}};
  await assert.rejects(createBundle(trimmed,settings),/normals differ/);
  await assert.rejects(createBundle(trimmed,{...settings,normal:spec}),/trim to false/);
});
