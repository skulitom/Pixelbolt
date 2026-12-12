import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { prepareScene, renderScene } from '../src/scene.js';
import { createSceneBundle } from '../src/scene-export.js';
import { compileScene } from '../src/scene-bake.js';
import { renderProject } from '../src/core.js';
import { village } from '../showcase/organic/models.mjs';

async function folder(t) {
  const base = path.resolve(tmpdir()),
    dir = await mkdtemp(path.join(base, 'pixelbolt-assembly-'));
  t.after(async () => {
    assert.equal(path.dirname(dir), base);
    await rm(dir, { recursive: true, force: true });
  });
  return dir;
}
function compare(source) {
  const scene = prepareScene(source),
    { recipe, metadata } = compileScene(source),
    project = renderProject(recipe);
  let ms = 0;
  for (const f of project.frames) {
    for (const time of [ms, ms + f.duration - 1]) assert.deepEqual(f.data, renderScene(scene, { time }).data);
    ms += f.duration;
  }
  assert.equal(ms, source.duration);
  return { recipe, metadata, project };
}
test('a 24/36/72 assembly bakes on the source clock and keeps editable layers, attached points and reused cells', () => {
  const s = village(),
    { recipe, metadata, project } = compare(s);
  assert.equal(project.frames.length, 72);
  assert.equal(project.animations.play.loop, true);
  assert.equal(metadata.work.operations, 360);
  assert.ok(metadata.symbols < 100);
  assert.deepEqual(
    recipe.frames[0].layers.map((l) => l.name),
    s.instances.map((p) => p.name)
  );
  const at = (r, i) => r.frames[i].layers.find((l) => l.name === 'smoke').ops[0];
  const edit = structuredClone(s);
  edit.assets.house.frames[0].points.chimney[0] += 2;
  const moved = compileScene(edit).recipe;
  for (const i of [0, 36, 71]) {
    assert.equal(at(moved, i).x, at(recipe, i).x + 2);
    assert.equal(at(moved, i).symbol, at(recipe, i).symbol);
    assert.equal(moved.frames[i].points['house-chimney'][0], recipe.frames[i].points['house-chimney'][0] + 2);
  }
  assert.equal(at(recipe, 0).symbol, at(recipe, 36).symbol);
});
test('offsets, finite cues, translucent layers, later parents and missing points use the live placement rules', () => {
  const s = village();
  s.duration = 317;
  s.instances.reverse();
  const flag = s.instances.find((p) => p.asset === 'flag');
  flag.phase = 29;
  flag.scale = 2;
  flag.lift = 1;
  s.assets.house.palette.w = '#ffffff7f';
  delete s.assets.carrier.frames[1].points.deck;
  const smoke = s.instances.find((p) => p.asset === 'smoke');
  delete smoke.animation;
  smoke.hidden = true;
  smoke.sequence = [
    { time: 32, animation: 'default' },
    { time: 235, hide: true }
  ];
  const { metadata, recipe, project } = compare(s);
  assert.equal(project.animations.play.loop, false);
  assert.deepEqual(metadata.plan.times.slice(0, 4), [0, 32, 51, 80]);
  assert.deepEqual(
    recipe.frames[3].layers.map((l) => l.name),
    ['carrier']
  );
  assert.ok(!recipe.frames.at(-1).layers.some((l) => l.name === 'smoke'));
  assert.ok(recipe.frames[1].layers.some((l) => l.name === 'smoke'));
});
test('baking requires a finite supported scene and rejects cycles or excessive unions before drawing', () => {
  const s = village();
  assert.throws(() => compileScene({ ...s, duration: undefined }), /duration/);
  s.instances[0].attach = { instance: 'house', point: 'chimney' };
  assert.throws(() => prepareScene(s), /carrier -> house -> carrier/);
  delete s.instances[0].attach;
  s.instances[0].phase = 1.5;
  assert.throws(() => prepareScene(s), /phase/);
  s.instances.forEach((p, i) => (p.phase = i));
  assert.throws(() => compileScene(s), /256 frames/);
});
test('the installed offline scene modules reproduce nested and phased frames', async (t) => {
  const dir = await folder(t),
    s = village();
  s.instances[2].phase = 137;
  const { files } = await createSceneBundle(s);
  await writeFile(path.join(dir, 'package.json'), '{"type":"module"}');
  for (const [name, bytes] of files) if (name.startsWith('player/')) await writeFile(path.join(dir, path.basename(name)), bytes);
  const player = await import(pathToFileURL(path.join(dir, 'scene.js')));
  const actual = player.prepareScene(JSON.parse(files.get('scene.json'))),
    expected = prepareScene(s);
  for (const time of [0, 22, 23, 79, 80, 5759])
    assert.deepEqual(player.renderScene(actual, { time }).data, renderScene(expected, { time }).data);
});
test('CLI compiles scene input and writes a synchronized point comparison beside inspect', async (t) => {
  const cwd = await folder(t);
  const cli = (...args) => {
    const r = spawnSync(process.execPath, [fileURLToPath(new URL('../bin/pixelbolt.js', import.meta.url)), ...args], {
      cwd,
      encoding: 'utf8'
    });
    assert.equal(r.status, 0, r.stderr + r.stdout);
    return JSON.parse(r.stdout);
  };
  await writeFile(path.join(cwd, 'ship.scene.json'), JSON.stringify(village()));
  cli('compile', 'ship.scene.json', '--out', 'a.json');
  const result = cli(
    'inspect',
    'a.json',
    '--motion',
    'play',
    '--reference',
    'a.json',
    '--track',
    JSON.stringify({ chain: ['carrier-deck', 'house-mast'] }),
    '--out',
    'pair.png'
  );
  assert.deepEqual(result.motion.traces, result.motion.reference.traces);
  for (const name of ['pair.A.gif', 'pair.B.gif', 'pair.png', 'pair.review.html'])
    assert.ok((await readFile(path.join(cwd, name))).length > 100);
});
