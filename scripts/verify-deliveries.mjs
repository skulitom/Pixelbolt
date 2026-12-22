// Walk every file shipped in examples/, including the two nested guides' inputs. Read every
// delivery with its format's reader. --match narrows a developer run; CI always runs the full walk.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COMPILERS } from '../src/presets.js';
import { resolveReferences } from '../src/resolve.js';
import { compileAction, patchAction } from '../src/actions.js';
import { importPNG } from '../src/import.js';
import { renderProject } from '../src/core.js';
import { Delivery, still } from './example-delivery.mjs';
import { spriteDelivery } from './example-sprite.mjs';
import { sceneDelivery } from './example-scene.mjs';
import { openResources } from './read-delivery-engines.mjs';

const repo = fileURLToPath(new URL('../', import.meta.url)), examples = path.join(repo, 'examples');
const version = JSON.parse(await readFile(path.join(repo, 'package.json'), 'utf8')).version;
const read = async name => JSON.parse(await readFile(path.join(examples, name), 'utf8'));
const companions = new Map([
  ['fix-one-frame/base-edit.json', 'change list'], ['fix-one-frame/blink-fix.json', 'change list'],
  ['quality/fern-correction.json', 'overlay'], ['quality/skink.meta.json', 'pose metadata']
]);
const briefs = ['fox.brief.md', 'hero.brief.md', 'knight.brief.md', 'sprite-walk.brief.md', 'quality/brief.md'];
const kinds = {
  'Sprite sheet': /^[^/]+\.png$/, 'Atlas JSON': /(?:\.atlas\.json|\/atlas\.json)$/,
  'Still PNG': /^frames\/.*\.png$/, 'Animated PNG': /^animations\/.*\.png$/,
  'SpriteFrames': /(?:^([^/]+)(?<!\.tileset)(?<!\.canvas)\.tres$|\/sprite_frames\.tres$)/,
  'TileSet': /(?:\.tileset|^tileset(?:_iso)?)\.tres$/, 'Tiled tileset': /\.tsx$/,
  'Normal map': /(?:\.normal|\/normal)\.png$/, 'Y-up normal map': /(?:\.normal_y_up|\/normal_y_up)\.png$/,
  'CanvasTexture': /(?:\.canvas|\/canvas_texture)\.tres$/, 'CSS': /\.css$/, 'JavaScript player': /(?:^player\.js|\/scene-player\.js)$/,
  'HTML preview': /^preview\.html$/, 'Recipe JSON': /(?:\.pixel\.json|^scene\.json)$/, 'ZIP': /^delivery\.zip$/,
  'Contact sheet': /^look\.png$/, 'GIF': /(?:^gifs\/.+|^scene)\.gif$/, 'Numbered PNGs': /^sequence\/.+\.png$/,
  'Sequence JSON': /^sequence\/sequence\.json$/, 'GIF from numbered PNGs': /^numbered\.gif$/,
  'Share link': /^share\.url$/, 'Embedded recipe': /^embedded\.png$/, 'Import and re-export': /^round-trip\/imported\.png$/,
  'Stack slices': /^slices\/.+\.png$/, 'Lit scene': /^scene\.png$/, 'Unlit scene': /^unlit\.png$/,
  'Scene passes': /^assets\/\d+\/color\.png$/, 'Scene planes': /^planes\/.+\.png$/, 'Scene records': /^alignment\.json$/,
  'Godot scene': /^scene\.tscn$/, 'Tiled map': /^scene\.tmx$/, 'Grayscale scene': /^views\/grayscale\.png$/,
  'Depth scene': /^views\/depth\.png$/, 'Scene review': /^review\.json$/, 'Emissive pass': /\/emissive\.png$/,
  'Compiler metadata': /^compile\/metadata\.json$/, 'Autotile test map': /^compile\/test-map\.png$/
};
const sceneOnly = ['Lit scene', 'Unlit scene', 'Scene passes', 'Scene planes', 'Scene records', 'Godot scene', 'Tiled map', 'Grayscale scene', 'Depth scene', 'Scene review', 'Emissive pass'];
const spriteOnly = ['Sprite sheet', 'Still PNG', 'Animated PNG', 'Contact sheet', 'Stack slices', 'Import and re-export'];

function matrix(files, scene, restrictions) {
  return Object.fromEntries(Object.entries(kinds).map(([kind, match]) => {
    let count = files.filter(f => match.test(f)).length;
    if (kind === 'Sprite sheet') count = scene ? 0 : files.filter(f => !f.includes('/') && f.endsWith('.png') && !['look.png', 'embedded.png', 'input.png'].includes(f) && !/\.normal(?:_y_up)?\.png$/.test(f)).length;
    if (kind === 'SpriteFrames') count = files.filter(f => f.endsWith('.tres') && !/tileset|canvas/.test(f)).length;
    if (count) return [kind, count];
    if (sceneOnly.includes(kind) && !scene) return [kind, 'Requires scene placements.'];
    if (spriteOnly.includes(kind) && scene) return [kind, 'A scene delivers its composed view and asset passes.'];
    if (kind === 'Stack slices') return [kind, restrictions.get('stack-slices')];
    if (kind === 'Emissive pass') return [kind, 'No scene asset supplies an emissive pass.'];
    if (kind === 'Compiler metadata') return [kind, scene ? 'Scenes deliver alignment and review records.' : restrictions.get('compiler-metadata')];
    if (kind === 'Autotile test map') return [kind, scene ? 'Scene exports describe the placed map.' : restrictions.get('test-map')];
    if (['Normal map', 'Y-up normal map', 'CanvasTexture'].includes(kind) && scene) return [kind, 'Scene has no asset with a normal pass.'];
    if (kind === 'Scene planes' && scene) return [kind, 'There are no baked plane images in the placement groups.'];
    if (['TileSet', 'Tiled tileset'].includes(kind)) return [kind, scene ? 'No asset or isometric placement supplies a compatible tile grid.' : restrictions.get('tile-resources')];
    if (['SpriteFrames', 'Animated PNG', 'CSS', 'JavaScript player'].includes(kind)) return [kind, restrictions.get('animated-bundle')];
    if (kind === 'Share link') return [kind, restrictions.get('share-link')];
    if (kind === 'Embedded recipe') return [kind, restrictions.get('embedded-png')];
    if (['Numbered PNGs', 'Sequence JSON'].includes(kind)) return [kind, restrictions.get('sequence')];
    if (kind === 'GIF from numbered PNGs') return [kind, restrictions.get('sequence') ?? restrictions.get('numbered.gif')];
    if (kind === 'GIF') return [kind, restrictions.get('gif') ?? [...restrictions].find(([name]) => /^(gifs\/|scene\.gif)/.test(name))?.[1]];
    throw Error('No classification for ' + kind);
  }));
}

function refusedInput(name) {
  const child = spawnSync(process.execPath, [path.join(repo, 'bin/pixelbolt.js'), 'validate', path.join(examples, name)],
    { encoding: 'utf8', windowsHide: true });
  assert.equal(child.status, 1, name + ' unexpectedly validated: ' + child.stdout);
  assert.ok(child.stderr.trim(), name + ' did not explain the refusal');
}

async function input(name, delivery) {
  if (briefs.includes(name)) {
    refusedInput(name);
    assert.ok((await readFile(path.join(examples, name), 'utf8')).trim());
    return null;
  }
  if (name === 'sprite-walk.png') {
    const bytes = await readFile(path.join(examples, name));
    const recipe = importPNG(bytes, { name: 'sprite-walk' }).recipe;
    const project = renderProject(recipe);
    await delivery.image('input.png', bytes, still({ ...project.frames[0], width: project.width, height: project.height }));
    return recipe;
  }
  assert.ok(name.endsWith('.json'), 'unclassified example ' + name);
  const data = await read(name);
  if (!companions.has(name)) {
    assert.ok(data.format === 'pixelforge-scene' || Object.hasOwn(COMPILERS, data.format) || (!data.format && Array.isArray(data.frames)), 'unclassified JSON ' + name);
    return data;
  }
  refusedInput(name);
  if (name === 'quality/skink.meta.json') {
    const poses = await read('quality/skink.poses.json');
    assert.deepEqual(compileAction(poses).metadata, data);
    return poses;
  }
  if (name === 'quality/fern-correction.json') return patchAction(await read('quality/fern-base.json'), { overlay: data }).recipe;
  const base = await read('fix-one-frame/mossling.json');
  const starting = name.endsWith('blink-fix.json') ? patchAction(base, { changes: await read('fix-one-frame/base-edit.json') }).recipe : base;
  return patchAction(starting, { changes: data }).recipe;
}

async function list(dir, prefix = '') {
  const result = [];
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const name = prefix + item.name;
    if (item.isDirectory()) result.push(...await list(path.join(dir, item.name), name + '/'));
    else { assert.ok(item.isFile(), name); result.push(name); }
  }
  return result.sort();
}

const args = process.argv.slice(2), match = args.indexOf('--match'), save = args.indexOf('--report');
const filter = match >= 0 ? new RegExp(args[match + 1]) : null;
// The folder's README is a page about the examples, not one of them.
const names = (await list(examples)).filter(name => name !== 'README.md' && (!filter || filter.test(name)));
assert.ok(names.length, 'No matching examples');
const work = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-deliveries-'));
const engines = path.join(work, 'engines');
await mkdir(engines);
const results = {}, resources = [], failures = [], atlases = [];
const readers = process.env.PIXELBOLT_ATLAS_READERS;
const python = process.env.PYTHON ?? (process.platform === 'win32' ? 'python' : 'python3');
try {
  for (const [i, name] of names.entries()) {
    const id = 'example-' + i, dir = path.join(work, id);
    try {
      const delivery = new Delivery(dir, version);
      const original = await input(name, delivery);
      if (!original) {
        results[name] = Object.fromEntries(Object.keys(kinds).map(kind => [kind, 'A Markdown art brief has no renderable document. CLI validation refused the input.']));
        continue;
      }
      const { document } = await resolveReferences(original, { baseDir: path.dirname(path.join(examples, name)), compilers: COMPILERS });
      const scene = document.format === 'pixelforge-scene';
      const exported = await (scene ? sceneDelivery : spriteDelivery)(delivery, document, original, engines, id);
      await delivery.read(python);
      if (readers && delivery.atlas) atlases.push(delivery.atlas);
      const row = matrix(Object.keys(delivery.plan.files), scene, delivery.restrictions);
      assert.ok(Object.entries(row).every(([key, value]) => typeof value === 'string' || value > 0),
        'unclassified kinds: ' + Object.entries(row).filter(([, value]) => !value).map(([key]) => key).join(', '));
      results[name] = row;
      resources.push(...exported);
      console.log(name, Object.keys(delivery.plan.files).length, 'files decoded;', exported.length, 'engine resources');
    } catch (error) {
      failures.push(name + ': ' + error.stack);
      console.error(failures.at(-1));
    } finally { await rm(dir, { recursive: true, force: true }); }
  }
  if (atlases.length) {
    const { readAtlasEngines } = await import('./read-build-browser.mjs');
    assert.ok(process.env.PIXELBOLT_BROWSER, 'Set PIXELBOLT_BROWSER to the path of Chrome or Edge');
    await readAtlasEngines(readers, process.env.PIXELBOLT_BROWSER, atlases);
  }
  if (resources.length) {
    const counts = await openResources(engines, resources);
    console.log('Read', counts.godot, 'Godot resources and', counts.tiled, 'Tiled resources.');
  }
  assert.equal(failures.length, 0, failures.join('\n').slice(0, 24000));
  assert.equal(Object.keys(results).length, names.length);
  if (save >= 0) await writeFile(args[save + 1], JSON.stringify(results, null, 2) + '\n', { flag: 'wx' });
  console.log('Passed', names.length, 'examples ×', Object.keys(kinds).length, 'delivery kinds.');
} finally { await rm(work, { recursive: true, force: true }); }
