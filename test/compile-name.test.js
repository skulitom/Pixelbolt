// A compile under another name (compile --name, a build entry's compile.name): a preset in another theme's colours
// is a thing of its own, and its sheet, atlas, animation and frames all say so. Asked for a poison nova, agents
// compiled frost-nova and then renamed frost-nova.png and edited the atlas by hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, readdir, mkdtemp, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';
import { renderProject, PixelError } from '../src/core.js';
import { compileAction, renderAction } from '../src/actions.js';
import { findPreset, loadPreset, presetEntries } from '../src/presets.js';
import { build } from '../src/build.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const cli = (cwd, ...args) => spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), ...args], { cwd, encoding: 'utf8' });
const temp = async t => { const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-name-')); t.after(() => rm(dir, { recursive: true, force: true })); return dir; };
const made = async (preset, options = {}) => compileAction((await loadPreset(await findPreset(preset))).source, { preset, call: 'cli', ...options });
const compiled = async (preset, options) => (await made(preset, options)).recipe;
const pixels = recipe => renderProject(recipe).frames.map(frame => [frame.duration, Buffer.from(frame.data).toString('base64')]);

test('a name names the recipe, the animation that was named for it and its frames, and draws the same', async () => {
  const plain = await compiled('frost-nova'), named = await compiled('frost-nova', { name: 'poison-nova' });
  assert.deepEqual([plain.name, Object.keys(plain.animations), plain.frames[0].name, plain.frames.at(-1).name], ['frost-nova', ['frost-nova'], 'frost-nova-0', 'frost-nova-23']);
  assert.deepEqual([named.name, Object.keys(named.animations), named.frames[0].name, named.frames.at(-1).name], ['poison-nova', ['poison-nova'], 'poison-nova-0', 'poison-nova-23']);
  assert.deepEqual(named.animations['poison-nova'].frames, named.frames.map(frame => frame.name));
  assert.deepEqual(pixels(named), pixels(plain));
  // Everything else is as it was: only names changed.
  const unnamed = value => JSON.stringify(value).replaceAll('poison-nova', 'frost-nova');
  assert.equal(unnamed(named), JSON.stringify(plain));
  // What has a name of its own keeps it: a set's animations, a rig's poses, a stack's headings.
  for (const [preset, animations, frame] of [['fire-spells', 11, 'projectile-0-0'], ['hero', 6, 'idle-rest'], ['iso-crate', 1, 'heading-0'], ['coin', 1, 'turn-0']]) {
    const set = await compiled(preset, { name: 'mine' }), was = await compiled(preset);
    assert.deepEqual([set.name, Object.keys(set.animations), set.frames[0].name], ['mine', Object.keys(was.animations), frame], preset);
    assert.equal(Object.keys(set.animations).length, animations, preset);
    assert.deepEqual(pixels(set), pixels(was), preset);
  }
  // A name too long for its frames to carry names the recipe alone.
  const long = 'n'.repeat(63), kept = await compiled('frost-nova', { name: long });
  assert.deepEqual([kept.name, Object.keys(kept.animations), kept.frames[0].name], [long, ['frost-nova'], 'frost-nova-0']);
  // It goes with the other fittings, and is refused where it is given.
  const fitted = await compiled('frost-nova', { name: 'small-nova', frames: 6, size: '96x64', recolor: 'poison' });
  assert.deepEqual([fitted.name, fitted.width, fitted.height, fitted.frames.length, fitted.frames.every(frame => /^small-nova-\d+$/.test(frame.name)), Object.keys(fitted.animations)], ['small-nova', 96, 64, 6, true, ['small-nova']]);
  for (const [name, call, where] of [['poison nova', 'cli', '--name'], ['9lives', 'mcp', 'name'], ['con', 'cli', '--name'], [7, 'cli', '--name']]) {
    await assert.rejects(compiled('frost-nova', { name, call }), error => error instanceof PixelError && error.path === where && /1–64 letters|reserved filename/.test(error.message), String(name));
  }
});

// A fluid or powder preset's golden pins what it compiles to (test/goldens/<kind>.json), and a rename meets the same
// recipe in every one: one animation and its frames, all of the preset's name, as in most effects. So, as
// pixel_compile's preset test does, those are compiled here for their kind, not for each preset: their compiles were
// most of this test's time. KEPT are compiled too: two that draw what no other preset here does (sand-slide copy
// operations, one scaled; plank-tip a scaled grid) and eight quick ones, so the count below still notices fluids losing
// their own-name animation. Were one renamed, every preset is compiled again.
// KEEPS finds the sources whose drawings outlive a compile: bodies.js keeps its pictures and discs for a worker's whole
// life, and craft.js its bones and masses. That is every rigid body and pose, a fluid that holds bodies and an effect that
// takes a figure from poses. A second compile of one in the same process is a check of its own, so they are compiled again
// under the name, as is the first preset of any other kind. The rest name what their plain compile made, since a name is
// given to the compiled recipe (actions.js renameRecipe); a second compile of those is not checked here.
const PINNED = { fluid: 'smoke-puff', powder: 'quarry-blast' };
const KEEPS = /"bodies":|"pixelforge-(?:bodies|poses)"/;
const KEPT = ['sand-slide', 'plank-tip', 'torch', 'drip', 'dust-wave', 'campfire', 'steam-vent', 'explosion', 'magic-swirl', 'splash'];

test('every preset compiles under another name to the same pixels', async () => {
  const entries = await presetEntries();
  const goldenCases = new Map(await Promise.all(Object.keys(PINNED).map(async kind => [kind, Object.keys(JSON.parse(await readFile(path.join(root, 'test', 'goldens', `${kind}.json`), 'utf8')))])));
  const kept = entries.filter(entry => KEPT.includes(entry.name));
  const picks = new Set([...Object.entries(PINNED).map(([kind, name]) => entries.find(entry => entry.kind === kind && entry.name === name) ?? entries.find(entry => entry.kind === kind)), ...kept]);
  const pinned = item => kept.length === KEPT.length && goldenCases.get(item.kind)?.includes(item.base) && !picks.has(item);
  const kinds = new Set();
  let moved = 0;
  for (const entry of entries.filter(item => !pinned(item))) {
    // The plain recipe is drawn before it is named, so a rename that changed its drawing in place would show.
    const plain = await made(entry.name), drawn = pixels(plain.recipe);
    const again = !kinds.has(entry.kind) || KEEPS.test(JSON.stringify((await loadPreset(await findPreset(entry.name))).source));
    kinds.add(entry.kind);
    const named = await compiled(entry.name, { name: 'renamed-thing', ...(!again && { compiler: () => plain }) });
    assert.deepEqual(pixels(named), drawn, entry.name);
    assert.equal(named.name, 'renamed-thing');
    assert.ok(!named.frames.some(frame => frame.name === entry.name || frame.name.startsWith(`${entry.name}-`)) || Object.hasOwn(named, 'headings'), `${entry.name} keeps frames of the old name`);
    if (Object.hasOwn(named.animations ?? {}, 'renamed-thing')) moved++;
  }
  assert.ok(moved >= 45, `${moved} presets hold an animation of their own name`);
});

test('compile --name names every file a render writes', async t => {
  const dir = await temp(t);
  const made = cli(dir, 'compile', '--preset', 'frost-nova', '--recolor', 'poison', '--name', 'poison-nova', '--out', 'nova.json');
  assert.equal(made.status, 0, made.stderr);
  const reply = JSON.parse(made.stdout);
  assert.deepEqual([reply.name, Object.keys(reply.animations), reply.recolored.theme], ['poison-nova', ['poison-nova'], 'poison']);
  const rendered = cli(dir, 'render', 'nova.json', '--out', 'out', '--gif');
  assert.equal(rendered.status, 0, rendered.stderr);
  const files = (await readdir(path.join(dir, 'out'), { recursive: true })).map(file => file.replaceAll('\\', '/'));
  for (const file of ['poison-nova.png', 'poison-nova.atlas.json', 'poison-nova.tres', 'animations/poison-nova.png', 'gifs/poison-nova.gif', 'frames/poison-nova-0.png']) assert.ok(files.includes(file), `${file} of ${files.join(', ')}`);
  assert.deepEqual(files.filter(file => file.includes('frost')), []);
  const atlas = JSON.parse(await readFile(path.join(dir, 'out', 'poison-nova.atlas.json'), 'utf8'));
  assert.deepEqual([atlas.meta.image, Object.keys(atlas.frames)[0]], ['poison-nova.png', 'poison-nova-0']);
  for (const [args, pattern] of [
    [['compile', '--preset', 'frost-nova', '--name', 'poison nova', '--out', 'no.json'], /--name: use 1–64 letters, digits, underscores or hyphens, starting with a letter/],
    [['compile', '--preset', 'hero', '--name', 'mine', '--expand'], /--animation, --slices, --recolor and --name go with a compile that writes a recipe/]
  ]) {
    const refused = cli(dir, ...args);
    assert.equal(refused.status, 1);
    assert.match(JSON.parse(refused.stderr).error, pattern);
  }
});

// Asked for land_dust_sheet.png with land_dust_sheet.json beside it, all 13 agents in two rounds of trials rendered the
// recipe under its own name and renamed the files by hand. Nine edited the atlas's image to match; four delivered an
// atlas that named a PNG no longer there. A render had no name to take.
test('render --name names the export\'s own files, and frames and animations keep theirs', async t => {
  const dir = await temp(t);
  const drawn = { version: 1, name: 'lava-bubble', width: 4, height: 4, palette: { r: '#d6402b', y: '#ffd34d' },
    frames: [
      { name: 'f00', ops: [{ op: 'pixel', x: 1, y: 1, color: 'r' }] },
      { name: 'lava-bubble-rise', from: 'f00', ops: [{ op: 'pixel', x: 2, y: 1, color: 'y' }] },
      { name: 'pop', ops: [{ op: 'copy', from: 'lava-bubble-rise' }] }
    ],
    animations: { 'lava-bubble': { frames: ['f00', 'lava-bubble-rise', 'pop'], loop: false } } };
  await writeFile(path.join(dir, 'lava.json'), JSON.stringify(drawn));
  const plain = cli(dir, 'render', 'lava.json', '--out', 'plain', '--gif'), named = cli(dir, 'render', 'lava.json', '--out', 'named', '--name', 'lava_bubble_sheet', '--gif');
  assert.equal(plain.status, 0, plain.stderr);
  assert.equal(named.status, 0, named.stderr);
  assert.equal(JSON.parse(named.stdout).name, 'lava_bubble_sheet');
  const listed = async folder => (await readdir(path.join(dir, folder), { recursive: true })).map(file => file.replaceAll('\\', '/')).sort();
  const files = await listed('named');
  // What was named for the recipe takes the name; a frame or an animation keeps its own, even one that starts like it.
  for (const file of ['lava_bubble_sheet.png', 'lava_bubble_sheet.atlas.json', 'lava_bubble_sheet.tres', 'gifs/lava-bubble.gif', 'frames/f00.png', 'frames/lava-bubble-rise.png', 'frames/pop.png']) assert.ok(files.includes(file), `${file} of ${files.join(', ')}`);
  assert.deepEqual(files, (await listed('plain')).map(file => (file.includes('/') ? file : file.replace(/^lava-bubble(?=\.)/, 'lava_bubble_sheet'))).sort());
  // The atlas names its sheet, and is otherwise the one the recipe's own name gives; the sheet has the same bytes.
  const atlas = async (folder, name) => JSON.parse(await readFile(path.join(dir, folder, `${name}.atlas.json`), 'utf8'));
  const mine = await atlas('named', 'lava_bubble_sheet'), theirs = await atlas('plain', 'lava-bubble');
  assert.deepEqual([mine.meta.image, theirs.meta.image, Object.keys(mine.frames)], ['lava_bubble_sheet.png', 'lava-bubble.png', ['f00', 'lava-bubble-rise', 'pop']]);
  assert.deepEqual({ ...mine, meta: { ...mine.meta, image: theirs.meta.image } }, theirs);
  assert.deepEqual(await readFile(path.join(dir, 'named', 'lava_bubble_sheet.png')), await readFile(path.join(dir, 'plain', 'lava-bubble.png')));
  // A compiled effect keeps the animation and the frames its compiler named, which compile --name is for.
  const nova = (await renderAction(await compiled('frost-nova'), { name: 'nova_sheet', call: 'cli' })).bundle;
  assert.equal(nova.project.name, 'nova_sheet');
  for (const file of ['nova_sheet.png', 'nova_sheet.atlas.json', 'animations/frost-nova.png', 'frames/frost-nova-0.png']) assert.ok(nova.files.has(file), file);
  assert.deepEqual([...nova.files.keys()].filter(file => /^frost-nova\b/.test(file)), []);
  // A name that is none is refused as the option, and a recipe that is none as it is without the option.
  await writeFile(path.join(dir, 'bad.json'), JSON.stringify({ ...drawn, frames: [null, { name: 7, ops: 'x', layers: [1] }], animations: [] }));
  const refusal = (...args) => { const refused = cli(dir, 'render', ...args); assert.equal(refused.status, 1); return JSON.parse(refused.stderr).error; };
  assert.match(refusal('lava.json', '--out', 'no', '--name', 'lava bubble'), /^--name: use 1–64 letters, digits, underscores or hyphens, starting with a letter/);
  assert.match(refusal('bad.json', '--out', 'no'), /^project\.\w+(\[0\])?: expected an object/);
  assert.equal(refusal('bad.json', '--out', 'no', '--name', 'fine'), refusal('bad.json', '--out', 'no'));
  await assert.rejects(renderAction(drawn, { name: '9lives' }), error => error instanceof PixelError && error.path === 'name');
});

test('a build entry compiles under a name, and its bundle is named for it', async t => {
  const dir = await temp(t);
  const manifest = entries => writeFile(path.join(dir, 'pixelbolt.build.json'), JSON.stringify({ entries }));
  await manifest([{ name: 'nova', preset: 'frost-nova', compile: { recolor: 'poison', name: 'poison-nova', frames: 4 }, outputs: [{ bundle: 'out/nova' }, { sheet: 'out/sheets' }] }]);
  const result = await build(dir, {});
  assert.deepEqual(result.failed ?? [], []);
  const files = (await readdir(path.join(dir, 'out'), { recursive: true })).map(file => file.replaceAll('\\', '/'));
  for (const file of ['nova/poison-nova.png', 'nova/poison-nova.atlas.json', 'nova/poison-nova.pixel.json', 'nova/animations/poison-nova.png']) assert.ok(files.includes(file), `${file} of ${files.join(', ')}`);
  assert.deepEqual(files.filter(file => file.includes('frost')), []);
  // Built again, nothing is stale; checked, nothing is missing.
  const again = await build(dir, {});
  assert.deepEqual([again.failed ?? [], again.rendered ?? []], [[], []]);
  await manifest([{ name: 'bad', preset: 'frost-nova', compile: { name: 'poison nova' }, outputs: [{ bundle: 'out/bad' }] }]);
  await assert.rejects(build(dir, {}), error => error.path === 'entries.bad.compile.name' && /1–64 letters/.test(error.message));
});
