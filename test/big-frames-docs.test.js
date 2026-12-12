import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { renderProject } from '../src/core.js';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { inspectProject } from '../src/core.js';
import { createSceneBundle } from '../src/scene-export.js';
import { compileEffects } from '../src/fx.js';
import { helpText } from '../src/help.js';
import { compilePreset } from '../src/presets.js';
import { keepFrames } from '../src/resize.js';
import { prepareScene } from '../src/scene.js';

// What the docs and the generated schema tell an agent making a full-screen overlay, followed as written.
const read = async file => (await readFile(new URL(`../${file}`, import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
const recipe = (name, width, height, frames) => ({ version: 1, name, width, height, palette: { d: '#9fb8d8' }, frames: Array.from({ length: frames }, (_, i) => ({ name: `${name}-${i}`, ops: [{ op: 'pixel', x: i % width, y: 0, color: 'd' }] })) });
const overScene = (width, height, frames) => prepareScene({ format: 'pixelforge-scene', version: 1, name: 's', width, height, assets: { bg: recipe('bg', width, height, 1), rain: recipe('rain', width, height, frames) }, instances: [{ name: 'bg', asset: 'bg', at: [0, 0] }, { name: 'rain', asset: 'rain', at: [0, 0] }] });

test('the guides describe explicit maxCells on timed sheets and the interval a stack accepts', async () => {
  for (const file of ['docs/agent-guide.md', 'docs/art-workflow.md']) {
    const text = await read(file);
    assert.match(text, /\x60maxCells\x60 selects evenly spaced cells from those ticks/, file);
    assert.match(text, /one interval that fits the whole stack/, file);
  }
  const source = recipe('tick', 8, 8, 4);
  const project = renderProject(source);
  const view = inspectProject(project, { animation: 'default', every: 50, maxCells: 3 });
  assert.deepEqual(view.sampling.positions, [0, 1, 3]);
  assert.equal(view.sampling.shown, 3);
});

test('an overlay over a still backdrop in a scene gets one frame fewer: 71 of 320x180, 31 of 480x270', async () => {
  const craft = await read('docs/agent-craft.md'), scene = JSON.parse(await read('scene.schema.json'));
  for (const text of [craft, await read('docs/art-workflow.md'), scene.properties.assets.description]) assert.match(text, /one frame fewer[^.]*71 of 320 ?× ?180, 31 of 480 ?× ?270/);
  for (const [width, height, fits] of [[320, 180, 71], [480, 270, 31]]) {
    assert.ok(overScene(width, height, fits), `${fits} frames of ${width}x${height} sit over the backdrop`);
    assert.throws(() => overScene(width, height, fits + 1), { message: /^scene\.assets\.rain: a scene's assets render at most 4,194,304 pixels in all/ });
  }
});

test('the fx canvas size says a source with more frames than fit compiles with frames, and it does', async () => {
  const width = JSON.parse(await read('fx.schema.json')).properties.width.description;
  assert.match(width, /\(72 of 320×180\); a source with more compiles with frames \(--frames\), and a count that divides a loop's frames keeps an even step\.$/);
  // help fx and MCP pixel_help fx shorten a description past 220 characters, which hid the --frames route.
  assert.ok(width.length <= 220, `${width.length} characters`);
  assert.ok((await helpText('fx')).includes(width) && (await helpText('fx', undefined, 'cli')).includes(width));
  const rain = frames => ({ format: 'pixelforge-fx', version: 1, name: 'rain', width: 320, height: 180, palette: { d: '#9fb8d8' }, symbols: { drop: ['d'] },
    effects: { rain: { frames, duration: 60, loop: true, seed: 7, edges: ['top', 'left', 'right'], emitters: [{ at: [150, -8], area: [400, 1], rate: 2, angle: [100, 102], speed: [8, 9], life: [16, 21], shapes: ['drop'] }] } } });
  assert.throws(() => compileEffects(rain(96)), /72 frames of 320×180 fit/);
  const thinned = keepFrames(compilePreset(rain(96), { frames: 72 }).recipe, 72);
  assert.equal(renderProject(thinned.recipe).frames.length, 72);
  // A count that divides the loop's 96 frames keeps an even step; 72 does not, and the compile says so.
  const uneven = warnings => (warnings ?? []).filter(warning => /thins its 96-frame loop unevenly/.test(warning));
  assert.match(uneven(compilePreset(rain(96), { frames: 72 }).warnings)[0], /frames 48, 32 or 24 keep an even step/);
  for (const frames of [48, 32]) {
    const even = compilePreset(rain(96), { frames });
    assert.deepEqual(uneven(even.warnings), []);
    assert.equal(new Set(even.recipe.frames.map(frame => frame.duration)).size, 1, `${frames} frames last alike`);
  }
});

test('every doc that says --frames thins a loop says when it is even: a count that divides its frames', async () => {
  const said = { 'docs/art-workflow.md': /A loop keeps an even step only when the count divides its frames \(a 96-frame loop to 48 or 32, not 72\); otherwise the compile warns/,
    'docs/agent-quick-start.md': /a loop at an even step if 8 divides its frames \(fx warns otherwise\)/, 'docs/agent-craft.md': /a loop at an even step when 8 divides its frames \(an fx source warns otherwise\)/,
    'skills/pixelbolt-pixel-art/SKILL.md': /`--frames 8` down to 8 frames \(an even step when 8 divides a loop's frames\)/ };
  for (const [file, sentence] of Object.entries(said)) {
    const text = await read(file);
    assert.match(text, sentence, file);
    assert.doesNotMatch(text, /keeps? (?:that many|8) evenly spaced frames|down to 8 evenly spaced/, file);
  }
  // The quick start an MCP client reads on connect stays within its cap.
  assert.ok(Buffer.byteLength(await helpText()) < 12288);
});

test('an overlay in a scene: scene.tscn plays it over the backdrop\'s plane, and scene.tmx animates it', async () => {
  assert.match(await read('docs/agent-craft.md'), /In a scene, `scene --out` exports the overlay animated for both engines: `scene\.tscn` plays it on an `AnimatedSprite2D` over the backdrop's plane, and `scene\.tmx` as a tile animation\. Keep it still in the scene \(no `trajectory`, `sequence` or attachment\), or it is baked into a plane as it is at the start\./);
  const rain = { ...recipe('rain', 320, 180, 12), animations: { rain: { frames: Array.from({ length: 12 }, (_, i) => `rain-${i}`) } } };
  const backdrop = { version: 1, name: 'bg', width: 320, height: 180, palette: { g: '#30402a' }, frames: [{ name: 'bg', ops: [{ op: 'rect', x: 0, y: 0, w: 320, h: 180, color: 'g', filled: true }] }] };
  const scene = placed => ({ format: 'pixelforge-scene', version: 1, name: 's', width: 320, height: 180, assets: { bg: backdrop, ...(placed && { rain }) },
    instances: [{ name: 'bg', asset: 'bg', at: [0, 0] }, ...(placed ? [{ name: 'rain', asset: 'rain', at: [0, 0], animation: 'rain', ...placed }] : [])] });
  const exported = async placed => { const files = (await createSceneBundle(scene(placed))).files, alignment = JSON.parse(files.get('alignment.json')); return { files, alignment, planes: alignment.planes.map(plane => plane.placements) }; };
  // As placed, the overlay is in no plane: the backdrop's plane is the scene without it, pixel for pixel.
  const shown = await exported({}), alone = await exported(null);
  assert.deepEqual(shown.planes, [['bg']]);
  assert.equal(Buffer.compare(shown.files.get('planes/0.png'), alone.files.get('planes/0.png')), 0);
  // Godot plays it over the plane from its asset's SpriteFrames, all 12 frames; Tiled's map animates it.
  assert.deepEqual(shown.alignment.sprites, [{ placement: 'rain', frames: 'assets/1/sprite_frames.tres', animation: 'rain', parallax: [1, 1], scale: 1, at: [[0, 0]] }]);
  const tscn = shown.files.get('scene.tscn').toString();
  assert.ok(tscn.indexOf('type="AnimatedSprite2D" parent="rain"') > tscn.indexOf('type="Sprite2D" parent="bg"'), 'drawn over the backdrop');
  assert.match(tscn, /\[ext_resource type="SpriteFrames" path="assets\/1\/sprite_frames\.tres" id="2_frames"\][^]*sprite_frames = ExtResource\("2_frames"\)\nanimation = &"rain"\nautoplay = "rain"\n/);
  assert.equal(shown.files.get('assets/1/sprite_frames.tres').toString().match(/"texture": /g)?.length, 12);
  assert.match(shown.files.get('scene.tmx').toString(), /name="rain"/);
  assert.match(shown.files.get('assets/1/tileset.tsx').toString(), /<animation>/);
  // Hidden, it is in neither: nothing plays at the start.
  const hidden = await exported({ hidden: true });
  assert.deepEqual([hidden.planes, hidden.alignment.sprites], [[['bg']], undefined]);
});

test('a small region of a few frames is enlarged by itself, and --scale zooms the rest, as the docs say', async () => {
  // Before: "up to about 128 px a side by itself", which held for a few frames only: the sheet stays within 1024
  // pixels, so a 64-pixel region of 64 frames shows at scale 1.
  const said = /by itself for a small region of a few frames[^.;]*`--scale 4`/;
  assert.match(await read('skills/pixelbolt-pixel-art/SKILL.md'), said);
  assert.match(await read('docs/agent-quick-start.md'), said);
  assert.match(await read('docs/agent-guide.md'), /A small region of a few frames is enlarged by itself, each cell up to 256 pixels within a sheet of 1024 \(a 64-pixel region of 4 frames at scale 4, of 64 frames at scale 1\); otherwise pass `scale` \(CLI `--scale`\)\./);
  for (const file of ['skills/pixelbolt-pixel-art/SKILL.md', 'docs/agent-quick-start.md', 'docs/agent-guide.md']) assert.doesNotMatch(await read(file), /about 128/, file);
  const at = (frames, w, h, scale) => inspectProject(renderProject(recipe('rain', 320, 180, frames)), { region: { x: 0, y: 0, w, h }, scale }).sheet.scale;
  assert.deepEqual([at(4, 120, 80), at(4, 128, 72), at(4, 160, 80), at(4, 160, 80, 4)], [2, 2, 1, 4]);
  assert.deepEqual([at(4, 64, 64), at(64, 64, 64), at(64, 64, 64, 4)], [4, 1, 4]);
});

test('help on a command name prints its options, as the command with --help does', () => {
  const run = args => spawnSync(process.execPath, [fileURLToPath(new URL('../bin/pixelbolt.js', import.meta.url)), ...args], { encoding: 'utf8' });
  const options = run(['inspect', '--help']);
  assert.equal(options.status, 0);
  assert.match(options.stdout, /pixelbolt inspect .*--region/s);
  // Agents asked this way first, and were sent to ask again the other way: both are now the same lines.
  for (const command of ['inspect', 'render', 'compile']) assert.deepEqual([run(['help', command]).status, run(['help', command]).stdout], [0, run([command, '--help']).stdout], command);
  // A topic that is also a command is the topic, and a section of a command is still no topic.
  assert.match(run(['help', 'presets']).stdout, /^\{/);
  assert.match(JSON.parse(run(['help', 'inspect', 'region']).stderr).error, /^Unknown help topic "inspect"; topics: quickstart, .*; for a command's options run pixelbolt inspect --help$/);
  assert.doesNotMatch(JSON.parse(run(['help', 'nope']).stderr).error, /--help/);
});

test('the guide\'s sentence on text in a sorted layer reads right on its own', async () => {
  const guide = await read('docs/agent-guide.md');
  // Before: "Text needs `ground`.", which a word search for text showed alone, though text outside a sorted layer needs none.
  assert.doesNotMatch(guide, /Text needs `ground`\./);
  const sentence = guide.match(/[^.]*text`? operation in a sorted layer[^.]*\./)?.[0];
  assert.match(sentence, /A `text` operation in a sorted layer has no lowest row of its own, so it needs `ground` there\./);
  // Following it: text with ground in a sorted layer renders, as the core's refusal without it asks.
  const sorted = ground => ({ version: 1, name: 't', width: 32, height: 16, palette: { d: '#123456' }, frames: [{ name: 'f', layers: [{ name: 'l', sort: 'ground', ops: [{ op: 'text', x: 1, y: 1, text: 'HI', color: 'd', ...(ground !== undefined && { ground }) }] }] }] });
  assert.throws(() => renderProject(sorted()), /needs ground/);
  assert.equal(renderProject(sorted(6)).frames.length, 1);
  assert.ok((await helpText('guide', 'text')).includes('has no lowest row of its own'));
});
