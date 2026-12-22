// Positive controls are real historical outputs. Negative controls and hand-written faults
// run against a disposable copy. Never edit an engine or intercept the comparator's results.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { capture, engine } from './output-engine.mjs';
import { compareResults } from './output-result.mjs';

const compilers = {
  poses: 'authoring.compilePoses', autotile: 'authoring.compileAutotile', normals: 'authoring.compileNormals',
  fx: 'fx.compileEffects', fluid: 'fluid.compileFluid', wave: 'wave.compileWaves', crystal: 'crystal.compileCrystals',
  powder: 'powder.compilePowder', bodies: 'bodies.compileBodies', stack: 'stack.compileStack', sculpt: 'sculpt.compileSculpt'
};
const damage = {
  render: ['recipe.renderProject', 'r.frames[0].duration++'],
  atlas: ['recipe.buildAtlas', 'r.metadata.meta.image += ".png"'],
  'export/bundle': ['export.createBundle', 'r.files.delete(r.files.keys().next().value)'],
  'export/gif': ['gif.animationGIF', 'r.data[10] ^= 1'],
  'export/apng': ['png.encodeAPNG', 'r[12] ^= 1'],
  'export/godot': ['godot.spriteFrames', 'r.text = r.text.slice(1)'],
  'export/tiled': ['tiled.tiledTileset', 'r.text += " "'],
  'export/sequence': ['sequence.createSequence', 'r.files.delete(r.files.keys().next().value)'],
  'export/scene': ['scene-export.createSceneBundle', 'r.files.get("scene.json")[1] ^= 1'],
  'export/zip': ['export.createZip', 'r[8] ^= 1'],
  'export/share': ['share.shareLink', 'r = r.slice(0,-1)'],
  'export/embedded': ['share.embedRecipe', 'r[35] ^= 1'],
  'export/still': ['png.encodePNG', 'r[20] ^= 1'],
  patch: ['patch.patchRecipe', 'r.recipe.frames[0].duration++'],
  resize: ['resize.resizeRecipe', 'r.recipe.width++'],
  import: ['import.importPNG', 'r.recipe.name += "x"'],
  cutout: ['cutout-import.importCutoutPNG', 'r.recipe.height++'],
  folder: ['frame-folder.folderGIF', 'r.data[10] ^= 1'],
  presets: ['presets.listPresets', 'r.presets.pop()'],
  search: ['presets.findListing', 'r.guide += " "'],
  help: ['help.helpText', 'r = r.slice(1)'],
  'live/fluid': ['fluid.createLiveFluid', 'const m = r.measure; r.measure = () => ({ ...m(), amount: -1 })'],
  'live/powder': ['powder.createLivePowder', 'const m = r.measure; r.measure = () => ({ ...m(), burning: -1 })'],
  'live/bodies': ['bodies.createBodyWorld', 'r.stats.hits += 1'],
  'live/territory': ['bodies.createBodyWorld', 'r.turf.stats.lost = 1']
};

const key = Symbol.for('pixelbolt.test.fault');
function install(folder, list) {
  const injections = new Map();
  for (const { kind } of list) {
    const [group, name] = kind.split('/');
    const fault = group === 'compile' ? [compilers[name], 'r.recipe.name += "x"'] :
      group === 'inspect' ? ['actions.inspectAction', 'r.project.frames[0].duration++'] : damage[kind];
    if (!fault) continue;
    const [target, change] = fault;
    if (!injections.has(target)) injections.set(target, []);
    injections.get(target).push('if (globalThis[Symbol.for("pixelbolt.test.fault")] === ' + JSON.stringify(kind) + ') { ' + change + '; }');
  }
  for (const [target, changes] of injections) {
    const [mod, name] = target.split('.'), file = path.join(folder, 'src', mod + '.js');
    const source = readFileSync(file, 'utf8');
    const async = source.includes('export async function ' + name + '(');
    const head = (async ? 'async ' : '') + 'function ', marker = 'export ' + head + name + '(';
    assert.equal(source.split(marker).length, 2, target);
    const wrapper = marker + '...args) { let r = ' + (async ? 'await ' : '') + 'original_' + name +
      '(...args); ' + changes.join(' ') + ' return r; }\n';
    writeFileSync(file, source.replace(marker, wrapper + head + 'original_' + name + '('));
  }
  const file = path.join(folder, 'src/mcp.js');
  const marker = 'ok: true, revision: await keep(recipe, sources), ...rest, timing:';
  const src = readFileSync(file, 'utf8');
  assert.ok(src.includes(marker));
  writeFileSync(file, src.replace(marker, marker.replace('ok: true', 'ok: globalThis[Symbol.for("pixelbolt.test.fault")] !== "protocol"')));
}

// Exercise process status separately from its output, and a changed file with both streams identical.
function spoilCLI(folder) {
  const file = path.join(folder, 'bin/pixelbolt.js');
  writeFileSync(file, readFileSync(file, 'utf8') + `
if (process.argv[2] === 'version') process.stdout.write('x');
if (process.argv[2] === 'mcp') process.stderr.write('fault');
if (process.argv[2] === 'validate') process.exitCode = 2;
if (process.argv[2] === 'render') (await import('node:fs')).appendFileSync('out/coin.png', 'x');
`);
}

function valid(item, result) {
  assert.equal(result.error, undefined, item.kind + ' ' + JSON.stringify(result.error));
  if (item.via === 'cli') assert.equal(result.value.status, item.kind === 'bad-input' ? 1 : 0, item.kind);
  if (item.via === 'stdio') {
    assert.equal(result.value.status, 0);
    const replies = result.value.stdout.toString().trim().split('\n').map(line => JSON.parse(line));
    assert.ok(replies.some(r => r.id === 2 && r.result && !r.result.isError));
  }
  if (item.via === 'mcp') assert.ok(!result.value.isError && result.value.content.length, item.kind);
  if (item.steps) assert.equal(result.value.length, item.steps.length);
  if (item.kind === 'presets') assert.ok(result.value.presets.length);
  if (item.kind === 'search') assert.ok(Object.keys(result.value.presets).length);
}

export async function trust({ old, current, list, write, compareCase }) {
  const scratch = mkdtempSync(path.join(tmpdir(), 'pixelbolt-faults-'));
  let historical = 0, planted = 0, equal = 0;
  try {
    for (const part of ['package.json', 'src', 'bin', 'studio', 'examples', 'docs'])
      cpSync(path.join(current.root, part), path.join(scratch, part), { recursive: true });
    install(scratch, list);
    const trial = engine(scratch);
    for (const item of list) {
      const { kind } = item;
      if (kind === 'version' || kind === 'atlas' || kind.startsWith('limit/')) {
        const { row, a, b } = await compareCase(old, current, item);
        valid(item, b);
        if (kind === 'version') {
          assert.equal(a.value.stdout.toString().trim(), '0.22.0');
          assert.equal(b.value.stdout.toString().trim(), '0.23.0');
          assert.equal(row.difference.byte, 3);
        } else if (kind === 'atlas') {
          assert.match(row.difference.field, /frameTags\/0\/loop$/);
          assert.equal(typeof b.value.metadata.meta.frameTags[0].loop, 'boolean');
        } else {
          const [error, frames] = { 'limit/fx': [/88,000.*80,000/, 200], 'limit/powder': [/210 million.*200 million/, 100],
            'limit/sequence': [/250 different frames.*227/, 250] }[kind];
          assert.match(a.error.message, error);
          assert.equal(b.value.frames, frames);
          if (kind === 'limit/sequence') assert.equal(b.files.size, 252);
          assert.ok(row.difference);
        }
        write({ control: 'historical', ...row });
        historical++;
      }
    }
    for (const item of list.filter(c => !c.kind.startsWith('limit/'))) {
      const { row, a, b } = await compareCase(current, trial, item);
      valid(item, a);
      valid(item, b);
      assert.ok(!row.difference, 'Clean scratch differs ' + JSON.stringify(row));
      write({ control: 'clean', ...row });
      equal++;
    }
    spoilCLI(scratch);
    for (const item of list.filter(c => !c.kind.startsWith('limit/'))) {
      const a = await capture(current, item);
      globalThis[key] = item.kind;
      let b;
      try { b = await capture(trial, item); } finally { delete globalThis[key]; }
      assert.equal(b.error, undefined, item.kind + ' broke the call ' + b.error?.message);
      const row = compareResults(a, b);
      assert.ok(row.difference, 'Missed ' + item.kind);
      if (item.kind === 'write') assert.equal(row.difference.file, 'out/coin.png');
      if (item.kind === 'wire') assert.equal(row.difference.field, '/value/stderr');
      if (item.kind === 'bad-input') assert.equal(row.difference.field, '/value/status');
      if (item.kind === 'protocol') assert.match(row.difference.field, /^\/value\/content/);
      write({ control: 'planted', id: item.id, kind: item.kind, via: item.via ?? 'api', ...row });
      planted++;
    }
    assert.equal(historical, 5);
    assert.equal(equal, planted);
    return { historical, equal, planted };
  } finally { rmSync(scratch, { recursive: true, force: true, maxRetries: 5 }); }
}
