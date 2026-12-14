// Build a fresh project for every documented manifest and every showcase manifest twice.
// Check the input/output matrix against independent image and engine readers. The layered
// file check uses our own format parser until an external editor is available.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { copyFile, cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../src/build.js';
import { OUTPUT_OPTIONS } from '../src/build-options.js';
import { readAseprite } from '../test/read-aseprite.js';
import { browserRead } from './read-build-browser.mjs';
import { buildInputs } from './build-cases.mjs';
import { runCLI } from './check-cli.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = 'pixelbolt.build.json', record = 'pixelbolt.build.lock.json';
const json = async name => JSON.parse(await readFile(name, 'utf8'));
const put = (dir, name, data) => writeFile(path.join(dir, name), JSON.stringify(data));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

async function walk(dir, prefix = '') {
  const names = [];
  for (const item of await readdir(path.join(dir, prefix), { withFileTypes: true })) {
    const file = path.posix.join(prefix, item.name);
    if (item.isDirectory()) names.push(...await walk(dir, file));
    else if (item.isFile()) names.push(file);
  }
  return names.sort();
}

async function twice(work, key, prepare) {
  let first;
  for (const pass of [1, 2]) {
    const folder = path.join(work, key + '-' + pass);
    await mkdir(folder);
    await prepare(folder);
    const result = await build(folder);
    assert.equal(result.ok, true, key + ' ' + JSON.stringify(result.failed ?? result.refused));
    assert.ok(result.written?.length, key + ' should deliver files in an empty project');
    const check = await build(folder, { check: true });
    assert.ok(check.ok, JSON.stringify(check.problems));
    assert.deepEqual(check.stats, { compiled: 0, rendered: 0 });
    const hashes = {};
    for (const name of [...result.written, record].sort()) hashes[name] = digest(await readFile(path.join(folder, name)));
    if (first) assert.deepEqual(hashes, first, key + ' changed between fresh builds');
    else first = hashes;
  }
  return path.join(work, key + '-1');
}

// Both the docs verifier and the matrix run these blocks. The first walkthrough has its
// own three input files. Later examples use the small layered sign in build-cases.
export async function documentedBuilds(work) {
  let n = 0;
  for (const page of ['README.md', ...[...await walk(path.join(root, 'docs'))].filter(p => p.endsWith('.md')).map(p => 'docs/' + p)]) {
    const text = await readFile(path.join(root, page), 'utf8');
    for (const [, data] of text.matchAll(/^```json\s*\n([\s\S]*?)^```/gm)) {
      if (!data.includes('"entries"') || !data.includes('"outputs"')) continue;
      const spec = JSON.parse(data);
      if (!Array.isArray(spec.entries)) continue;
      await twice(work, 'guide-' + ++n, async folder => {
        await buildInputs(folder);
        await put(folder, manifest, spec);
        if (spec.entries.some(e => e.file === 'art/hero.pixel.json')) {
          await copyFile(path.join(root, 'examples/forest-spirit.json'), path.join(folder, 'art/hero.pixel.json'));
          await copyFile(path.join(root, 'examples/smoke-puff.fluid.json'), path.join(folder, 'art/smoke.fluid.json'));
          await put(folder, 'art/logo.pixel.json', { version: 1, name: 'logo', width: 32, height: 32,
            palette: { k: '#000' }, frames: [{ name: 'on', ops: [{ op: 'fill', color: 'k' }] }] });
        }
      });
    }
  }
  assert.ok(n, 'the guide should have a complete build manifest');
  return n;
}

async function showcases(work) {
  const base = path.join(root, 'showcase');
  let n = 0;
  for (const name of (await walk(base)).filter(key => path.basename(key) === manifest)) {
    const source = path.dirname(path.join(base, name));
    const lock = path.join(source, record), skip = new Set([record]);
    if (existsSync(lock)) for (const entry of Object.values((await json(lock)).entries))
      for (const output of Object.values(entry.outputs)) for (const key of Object.keys(output.files)) skip.add(key);
    await twice(work, 'showcase-' + ++n, folder => cp(source, folder, {
      recursive: true, filter: p => !skip.has(path.relative(source, p).split(path.sep).join('/'))
    }));
  }
  assert.ok(n);
  return n;
}

export function matrix() {
  const entries = [];
  for (const name of ['file', 'module', 'preset']) {
    const preset = name === 'preset', size = preset ? 32 : 8;
    const input = preset ? { preset: 'hero', compile: { size: '32x32', frames: 2, animation: 'idle' } }
      : name === 'file' ? { file: 'art/sign.json' } : { module: 'art/sign.mjs' };
    const frame = preset ? 'idle-rest' : 'up', animation = preset ? 'idle' : 'wave';
    const layers = ['detail'], background = '#345678', order = [animation];
    const outputs = [
      { sheet: name, filename: 'parts.png', order, godot: true, scale: 2, columns: 2, background, layers, omitColors: ['k'] },
      { sheet: name, filename: 'ink.png', keepColors: ['k'] },
      { bundle: name + '/bundle', columns: 2, scale: 1, paper2d: true, plain: name === 'file',
        motionTrack: { animation, contacts:[[],[]], cues:[{ name:'lift', position:1 }] } },
      { still: name + '/art.png', frame, scale: 1 }, { still: name + '/mask.png', frame, omitColors: ['k'] },
      { still: name + '/detail.png', frame, keepColors: ['k'], layers, background },
      { gif: name + '/loop.gif', animation, background, scale: 2 },
      { ico: name + '/art.ico', frame, sizes: [size, { size: size * 2, entry: name, frame }] },
      { svg: name + '/art.svg', frame }, { svg: name + '/blink.svg', frame, blink: ['k'] },
      { aseprite: name + '/art.aseprite', layers: [{ name: 'part', layers }, { name: 'ink', keepColors: ['k'] },
        { name: 'ref', entry: name, frames: [frame, frame] }], swatches: ['#123456'] },
      { aseprite: name + '/source.aseprite' }
    ];
    entries.push({ name, ...input, palette: name === 'module' ? { $ref: 'art/colors.json' } : { k: '#445566' },
      layerGroups: { detail: [preset ? 'tail' : 'post'] }, metadata: { anchor: [2, 3], points: { [frame]: { top: [1, 1] } } }, outputs });
  }
  entries.push({ name: 'scene', file: 'art/hill.json', outputs: [{ bundle: 'scene' },
    { gif: 'scene.gif', scale: 2, fps: 20, background: '#234567' }] });
  for (const entry of entries) for (const [kind, options] of Object.entries(OUTPUT_OPTIONS)) {
    const outputs = entry.outputs.filter(o => o[kind]);
    if (entry.name === 'scene' && !['gif', 'bundle'].includes(kind)) continue;
    assert.ok(outputs.length, entry.name + ' needs ' + kind);
    for (const key of options) {
      if (entry.name === 'scene' ? kind === 'bundle' || key === 'animation' : key === 'fps') continue;
      assert.ok(outputs.some(o => Object.hasOwn(o, key)), entry.name + ' needs ' + kind + '.' + key);
    }
  }
  return { entries };
}

async function readImages(folder) {
  const python = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  const result = spawnSync(python, [path.join(root, 'scripts/read-build-images.py'), folder], { encoding: 'utf8', windowsHide: true });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout).images;
}

async function verify(work) {
  const spec = matrix();
  const dir = await twice(work, 'matrix', async folder => {
    await buildInputs(folder);
    await put(folder, manifest, spec);
  });
  const inputs = [], bytes = file => readFile(path.join(dir, file));
  for (const { name } of spec.entries.slice(0, 3)) {
    const png = (await bytes(name + '/art.png')).toString('base64');
    const mask = (await bytes(name + '/mask.png')).toString('base64');
    const plain = String(await bytes(name + '/art.svg')), blink = String(await bytes(name + '/blink.svg'));
    inputs.push({ png, mask, plain, blink });
    const atlas = JSON.parse(await bytes(name + '/parts.atlas.json'));
    assert.equal(atlas.meta.image, 'parts.png');
    assert.equal(atlas.meta.frameTags[0].loop, Object.values(atlas.animations)[0].loop);
    // A pose compiler supplies per-frame origins which take precedence over the default.
    const recipeName = (await readdir(path.join(dir, name, 'bundle'))).find(file => file.endsWith('.pixel.json'));
    const artifact = suffix => readFile(path.join(dir,name,'bundle',recipeName.replace('.pixel.json',suffix)));
    assert.equal(JSON.parse(await artifact('.motion.json')).cues[0].position,1);
    assert.equal(JSON.parse(await artifact('.paper2d.json')).atlas, recipeName.replace('.pixel.json','.atlas.json'));
    assert.match(String(await artifact('.motion.sha256')), /^[a-f0-9]{64}\n$/);
    const recipe = JSON.parse(await bytes(name + '/bundle/' + recipeName));
    const [x, y] = recipe.frames[0].anchor ?? recipe.anchor;
    assert.deepEqual(Object.values(atlas.frames)[0].anchorPx, { x: x * 2, y: y * 2 });
    assert.deepEqual(Object.values(atlas.frames)[0].points.top, { x: 2, y: 2 });
    assert.ok(atlas.meta.layerGroups.detail.length);
    const drawing = readAseprite(await bytes(name + '/art.aseprite'));
    assert.deepEqual(drawing.layers.map(l => l.visible), [true, true, false]);
    assert.deepEqual(drawing.palette[0].rgba, [18, 52, 86, 255]);
    assert.equal(drawing.frames.length, 2);
    assert.equal(drawing.tags[0].loop, atlas.meta.frameTags[0].loop);
    assert.ok(readAseprite(await bytes(name + '/source.aseprite')).layers.length >= 2);
    const imported = runCLI(['import', name + '/ink.png', '--atlas', name + '/ink.atlas.json', '--out', name + '/again.json'], dir);
    assert.equal(imported.status, 0, imported.stderr);
    assert.equal(JSON.parse(await bytes(name + '/again.json')).frames.length, 2);
  }
  for (const kind of Object.keys(OUTPUT_OPTIONS).filter(k => !['bundle', 'gif'].includes(k))) {
    const example = spec.entries[0].outputs.find(o => o[kind]);
    const invalid = { entries: [{ ...spec.entries.at(-1), outputs: [example] }] };
    await put(dir, manifest, invalid);
    const failed = await build(dir);
    assert.equal(failed.ok, false);
    assert.match(JSON.stringify(failed.failed), /scene takes bundle or gif/);
  }
  await put(dir, manifest, spec);
  const program = process.env.PIXELBOLT_BROWSER || {
    win32: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    linux: 'google-chrome'
  }[process.platform];
  const n = await browserRead(program, async inputs => {
    const { Image, document, DOMParser, XMLSerializer } = globalThis;
    async function pixels(type, src, scale) {
      const img = new Image();
      // Image loads hold the page open for --dump-dom. decode() can finish after Chromium dumps it.
      const ready = new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(Error('could not load ' + type));
      });
      img.src = type === 'png' ? 'data:image/png;base64,' + src : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
      await ready;
      const canvas = document.createElement('canvas');
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    }
    let count = 0;
    for (const { png, mask, plain, blink } of inputs) for (const scale of [1, 4]) {
      for (const [svg, state, source] of [[plain, null, png], [blink, 0, png], [blink, 1, mask]]) {
        const doc = new DOMParser().parseFromString(svg, 'image/svg+xml'), root = doc.documentElement;
        if (root.getAttribute('shape-rendering') !== 'crispEdges') throw Error('missing crisp edges');
        if (state !== null) {
          doc.querySelector('style').remove();
          doc.querySelectorAll('g')[1 - state].remove();
        }
        for (const key of ['width', 'height']) root.setAttribute(key, Number(root.getAttribute(key)) * scale);
        const a = await pixels('svg', new XMLSerializer().serializeToString(root), 1), b = await pixels('png', source, scale);
        if (a.length !== b.length || a.some((value, i) => value !== b[i])) throw Error('SVG pixels at scale ' + scale);
        count++;
      }
    }
    return count;
  }, inputs);
  assert.equal(n, 18);
  if (process.argv.includes('--engines')) {
    const { verifyGodot } = await import('./verify-godot.mjs');
    await verifyGodot();
    const { engineInputs, openResources } = await import('./read-delivery-engines.mjs');
    const engines = path.join(work, 'engines'), assets = new Map();
    for (const file of await walk(dir)) if (/\.(png|tres|tscn|tmx|tsx)$/.test(file) && !file.includes('/animations/'))
      assets.set(file, await bytes(file));
    const refs = await engineInputs(engines, 'matrix', assets);
    const counts = await openResources(engines, refs);
    assert.ok(counts.godot >= 3 && counts.tiled >= 1);
    console.log('Engine resources', counts);
  }
  const guides = await documentedBuilds(work), demos = await showcases(work);
  const count = await readImages(work);
  console.log('Build matrix passed. Four inputs,', Object.keys(OUTPUT_OPTIONS).length, 'outputs,', guides,
    'guide manifests and', demos, 'showcases built twice.', count, 'Pillow reads,', n, 'browser comparisons. Aseprite uses a local parser.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const work = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-build-check-'));
  try { await verify(work); }
  finally { await rm(work, { recursive: true, force: true, maxRetries: 5 }); }
}
