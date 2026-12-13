// Produce small, editable inputs, a single-clock comparison and cost evidence.
// node showcase/organic/build.mjs NEW_DIRECTORY
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { dust } from './reactions.mjs';
import { hut, smokeClip, stars } from './sky.mjs';
import { planScene } from '../../src/scene-plan.js';
import { renderScene } from '../../src/scene.js';
import { join } from 'node:path';
import { fan, subjects, village } from './models.mjs';
import { compilePoses } from '../../src/authoring.js';
import { renderProject, scalePixels } from '../../src/core.js';
import { compileScene } from '../../src/scene-bake.js';
import { encodeGIF } from '../../src/gif.js';
import { encodePNG } from '../../src/png.js';
import { measureTrail } from '../../src/trace.js';
import { reviewFiles } from '../../src/review-files.js';
import { inspectMotion } from '../../src/motion.js';

const dir = process.argv[2];
if (!dir) throw Error('Choose a new output folder.');
mkdirSync(dir);
const write = (name, data) => writeFileSync(join(dir, name), data, { flag: 'wx' });
const json = (name, data) => write(name, JSON.stringify(data, null, 2) + '\n');
const bytes = (x) => Buffer.byteLength(JSON.stringify(x));
const gif = (name, { frames, width, height }) =>
  write(name + '.gif', encodeGIF(frames, width, height, { scale: 3, loop: true, background: [16, 22, 44] }).data);
const costs = {},
  drawings = subjects(),
  tests = {},
  projects = [];
for (const [name, source] of Object.entries(drawings)) {
  const { recipe, metadata, warnings } = compilePoses(source);
  const project = renderProject(recipe, { stats: true });
  const chain = source.stroke.branches.flatMap((b) => Object.keys(b.points));
  const { report } = measureTrail(project, 'sway', chain, chain[0], project);
  json(name + '.poses.json', source);
  gif(name, project);
  projects.push(project);
  costs[name] = {
    sourceBytes: bytes(source),
    recipeBytes: bytes(recipe),
    compile: metadata.stroke,
    render: project.work,
    warnings,
    report
  };
}
function montage(name, clips, cols) {
  const width = 96 * cols,
    height = 80 * Math.ceil(clips.length / cols);
  const frames = clips[0].frames.map(({ duration }, i) => {
    const data = new Uint8ClampedArray(4 * width * height);
    for (const [j, clip] of clips.entries()) {
      const src = clip.frames[i].data;
      for (let y = 0; y < 80; y++)
        data.set(src.subarray(y * 384, y * 384 + 384), 4 * ((80 * Math.floor(j / cols) + y) * width + 96 * (j % cols)));
    }
    return { data, duration };
  });
  gif(name, { frames, width, height });
  write(name + '.png', encodePNG(scalePixels(frames[6].data, width, height, 3), width * 3, height * 3));
}
montage('subjects', projects, 3);
const folding = fan();
json('fan.poses.json', folding);
gif('fan', renderProject(compilePoses(folding).recipe));
for (const [name, patch] of Object.entries({
  rigid: { swing: Array(7).fill(15), delay: Array(7).fill(0) },
  inPhase: { delay: Array(7).fill(0) },
  travelling: {},
  stiff: { follow: { stiffness: 900, damping: 1 } },
  loose: { follow: { stiffness: 110, damping: 0.6 } },
  held: { pins: [{ joint: 6, at: 34, hold: 4, angle: 20, blend: 5 }] }
})) {
  const source = structuredClone(drawings.eel);
  Object.assign(source.stroke.branches[0], patch);
  const { recipe, metadata } = compilePoses(source),
    project = renderProject(recipe, { stats: true });
  const chain = Object.keys(source.stroke.branches[0].points);
  tests[name] = { project, recipe };
  costs[name] = { compile: metadata.stroke, report: measureTrail(project, 'sway', chain, chain[0], project).report };
  json(name + '.poses.json', source);
}
montage(
  'controls',
  Object.values(tests).map((t) => t.project),
  3
);
const { playback } = inspectMotion(
  tests.travelling.project,
  { animation: 'sway', track: { chain: ['head', 'shoulder', 'rib', 'waist', 'bend', 'ankle', 'tip'], relative: 'head' } },
  tests.travelling.recipe,
  tests.rigid.recipe
);
write('controls.html', reviewFiles(playback).get('review.html'));
const scene = village(),
  { recipe, metadata } = compileScene(scene);
json('cloudship.scene.json', scene);
json('cloudship.json', recipe);
gif('cloudship', renderProject(recipe));
costs.cloudship = { sourceBytes: bytes(scene), recipeBytes: bytes(recipe), ...metadata };
const crate = JSON.parse(readFileSync(new URL('../../examples/crate-smash.bodies.json', import.meta.url)));
for (const x of [36, 45]) {
  Object.values(crate.effects)[0].bodies.find((b) => b.name === 'pane').at[0] = x;
  const { scene, authored, breaks, diagnostics } = dust(crate);
  const id = 'reaction-' + x;
  json(id + '.source.json', authored);
  json(id + '.scene.json', scene);
  costs[id] = { breaks, diagnostics };
  gif(id, renderProject(compileScene(scene).recipe));
}
const sky = {
  version: 1,
  width: 96,
  height: 64,
  name: 'sky',
  palette: { p: '#534c7b', w: '#99cbdd' },
  frames: [{ name: 'stars', ops: stars(12, 0, 0, 96, 64).map(([x, y], i) => ({ op: 'pixel', x, y, color: i % 4 ? 'p' : 'w' })) }]
};
scene.assets.sky = sky;
scene.instances.unshift({ name: 'sky', asset: 'sky', at: [0, 0] });
json('night.scene.json', scene);
gif('night', renderProject(compileScene(scene).recipe));
const example = (file) => JSON.parse(readFileSync(new URL('../../examples/' + file + '.json', import.meta.url)));
const house = hut(example('hut-fire.powder'), example('smoke-puff.fluid'));
// Vent above the fire. Use the source's own oranges for the flame and
// a narrow ash ramp for the plume so the hottest cells stay legible.
house.fieldRoutes[0].offset = [0, -5];
const smoke = house.assets.gas.effects['smoke-puff'];
delete smoke.outline;
smoke.look = [{ field:'density', colors:['d','m'], thresholds:[0.12,0.38], dither:0 }];
const study = planScene(house);
const events = study.plan.fields.receivers[0].puffs;
json('hut.scene.json', house);
gif('hut', renderProject(compileScene(study.document).recipe));
costs.fields = study.plan.fields;
json('puffs.json', events);
gif('smoke', smokeClip(house.assets.gas, events));
const glade = example('iso-glade.scene');
for (const asset of Object.values(glade.assets)) asset.recipe = example(asset.recipe.replace(/\.json$/, ''));
glade.scatter = {
  ground: 'ground', layers: ['things', 'shadows'], allow: 'g', variants: 'rb',
  seed: 7, density: [2, 3], radius: 1.5
};
const forest = planScene(glade);
json('glade.scene.json', glade);
json('glade-objects.json', forest.plan.scatter);
write('glade.png', encodePNG(renderScene(forest.scene).data, glade.width, glade.height));
json('measurements.json', costs);
