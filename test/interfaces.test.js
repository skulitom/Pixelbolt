import test from 'node:test';
import { heroRig, skinkRig } from '../scripts/figure-rigs.mjs';
import { compilePoses } from '../src/authoring.js';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cliReply } from './fixtures/cli-reply.js';
import http from 'node:http';
import { readFile, writeFile, readdir, mkdir, mkdtemp, rm, access, realpath } from 'node:fs/promises';
import { PassThrough } from 'node:stream';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startMCP } from '../src/mcp.js';
import { startStudio, STUDIO_PATHS, REFUSED_PORTS } from '../src/server.js';
import { renderProject, inspectProject } from '../src/core.js';
import { resolveTopic, helpText, SUBJECTS } from '../src/help.js';
import { encodePNG } from '../src/png.js';
import { createSequence, SEQUENCE_SIDE, SEQUENCE_CANVAS_PIXELS } from '../src/sequence.js';
import { readZip } from '../scripts/build-studio.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const tiny = { version: 1, name: 'dot', width: 1, height: 1, frames: [{ name: 'idle', ops: [{ op: 'pixel', color: '#fff' }] }] };
const strip = { version: 1, name: 'strip', width: 12, height: 2, palette: { k: '#000' }, frames: [{ name: 'a', ops: [{ op: 'pixel', x: 11, y: 1, color: 'k' }] }, { name: 'b' }] };
// CLI runs that write no file are shared by the tests that make the same run, so each process starts once.
const quietRuns = new Map();
const quietCLI = (bin, args, input) => {
  const key = JSON.stringify([bin, args, input ?? null]);
  if (!quietRuns.has(key)) {
    const result = spawnSync(process.execPath, [path.join(root, 'bin', `${bin}.js`), ...args], { cwd: root, input, encoding: 'utf8' });
    assert.equal(result.error, undefined);
    quietRuns.set(key, Object.freeze({ status: result.status, stdout: result.stdout, stderr: result.stderr }));
  }
  return quietRuns.get(key);
};
test('studio validates pose sources and serves the editable rig instead of discarding it', async t => {
  const source = heroRig(), server = await startStudio({ port: 0, project: source, quiet: true });
  t.after(() => { server.closeAllConnections(); server.close(); });
  assert.deepEqual(await (await fetch(`http://127.0.0.1:${server.address().port}/project.json`)).json(), source);
  const invalid = structuredClone(source); invalid.rig.body = 'missing';
  await assert.rejects(startStudio({ port: 0, project: invalid, quiet: true }), /poses\.rig: unknown rest-pose instance missing/);
});
function exchangeMCP(directory, messages, bin = 'pixelbolt') {
  const result = spawnSync(process.execPath, [`bin/${bin}.js`, 'mcp', '--out', directory], { cwd: root, input: messages.map(m => JSON.stringify(m)).join('\n') + '\n', encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  return result.stdout.trim().split('\n').map(line => JSON.parse(line));
}
function runMCP(directory, calls) {
  const messages = [{ jsonrpc: '2.0', id: 0, method: 'initialize', params: { protocolVersion: '2025-11-25' } }, ...calls.map(([name, args], i) => ({ jsonrpc: '2.0', id: i + 1, method: 'tools/call', params: { name, arguments: args } }))];
  return exchangeMCP(directory, messages).slice(1).map(message => message.result);
}

test('the legacy CLI agrees on help, stdin validation, errors and every rendered byte', async t => {
  const tempRoot = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(tempRoot, 'pixelbolt-alias-'));
  t.after(async () => { assert.ok(dir.startsWith(tempRoot + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const run = (bin, args, input) => {
    const result = spawnSync(process.execPath, [path.join(root, 'bin', `${bin}.js`), ...args], { cwd: dir, input, encoding: 'utf8' });
    assert.equal(result.error, undefined); return { status: result.status, stdout: result.stdout, stderr: result.stderr };
  };
  for (const [args, input, status] of [[[], undefined, 0], [['help'], undefined, 0], [['--help'], undefined, 0], [['validate', '-'], JSON.stringify(tiny), 0], [['validate', '-'], '{', 1], [['unknown'], undefined, 1]]) {
    const current = quietCLI('pixelbolt', args, input);
    assert.equal(current.status, status, current.stderr);
    assert.deepEqual(quietCLI('pixelforge', args, input), current);
  }
  const args = ['render', '-', '--out', 'rendered'], input = JSON.stringify(tiny);
  const first = run('pixelbolt', args, input); assert.equal(first.status, 0, first.stderr);
  const files = (await readdir(path.join(dir, 'rendered'), { recursive: true, withFileTypes: true })).filter(entry => entry.isFile());
  const bytes = new Map();
  for (const entry of files) { const file = path.join(entry.parentPath ?? entry.path, entry.name); bytes.set(file, await readFile(file)); }
  assert.ok(bytes.size > 5);
  assert.deepEqual(run('pixelforge', [...args, '--force'], input), first);
  for (const [file, expected] of bytes) assert.deepEqual(await readFile(file), expected, file);
});

test('both CLI names initialize Pixelbolt and expose the same eight MCP tools and schemas', async t => {
  const tempRoot = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(tempRoot, 'pixelbolt-alias-mcp-'));
  t.after(async () => { assert.ok(dir.startsWith(tempRoot + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const messages = [{ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25' } }, { jsonrpc: '2.0', id: 2, method: 'tools/list' }];
  const current = exchangeMCP(dir, messages);
  assert.deepEqual(exchangeMCP(dir, messages, 'pixelforge'), current);
  assert.deepEqual(current[0].result.serverInfo, { name: 'pixelbolt', version: JSON.parse(await readFile(path.join(root, 'package.json'))).version });
  assert.deepEqual(current[1].result.tools.map(tool => tool.name), ['pixel_help', 'pixel_validate', 'pixel_inspect', 'pixel_patch', 'pixel_render', 'pixel_compile', 'pixel_scene', 'pixel_import']);
});
test('CLI motion inspection reads sources and explicit metadata without overwriting output files', async t => {
  const tempRoot = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(tempRoot, 'pixelbolt-motion-'));
  t.after(async () => { assert.ok(dir.startsWith(tempRoot + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const run = args => spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), 'inspect', ...args], { cwd: root, encoding: 'utf8' });
  // The bone skink is a test fixture, written here rather than shipped as an example.
  const source = skinkRig(), compiled = compilePoses(source), file = name => path.join(dir, `skink-bones${name}.json`);
  await writeFile(file('.poses'), JSON.stringify(source)); await writeFile(file(''), JSON.stringify(compiled.recipe)); await writeFile(file('.meta'), JSON.stringify(compiled.metadata));
  const out = path.join(dir, 'motion.png'), args = [file('.poses'), '--motion', 'run', '--speed', '48', '--scale', '1'];
  const direct = run([...args, '--out', out]); assert.equal(direct.status, 0, direct.stderr);
  const view = JSON.parse(direct.stdout);
  assert.deepEqual(view.motion.checks, { slide: true, ground: true, poseSpread: true, loopSeam: true, armSwing: null, contactLegs: null, kneeLift: null });
  assert.ok((await readFile(out)).length > 100); assert.ok((await readFile(out.replace('.png', '.native.png'))).length > 100);
  const saved = run([file(''), '--metadata', file('.meta'), '--motion', 'run', '--speed', '48', '--scale', '1']);
  assert.equal(saved.status, 0, saved.stderr); assert.deepEqual(JSON.parse(saved.stdout).motion, view.motion);
  const refused = run([...args, '--out', out]); assert.equal(refused.status, 1); assert.match(refused.stderr, /already exists/);
  const bad = run([...args, '--frames', 'idle']); assert.equal(bad.status, 1); assert.match(bad.stderr, /cannot be combined/);
});

test('CLI --expand prints an editable source that compiles to identical recipe and metadata', () => {
  const source = heroRig(), result = spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), 'compile', '-', '--expand'], { cwd: root, input: JSON.stringify(source), encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const expanded = JSON.parse(result.stdout);
  assert.equal(expanded.motions, undefined); assert.equal(expanded.poses.length, 40);
  assert.deepEqual(compilePoses(expanded), compilePoses(source));
});

test('version and its global alias identify the CLI, and inspect explains the stored travel speed', async () => {
  const expected = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8')).version;
  for (const spelling of ['version', '--version']) {
    const result = quietCLI('pixelbolt', [spelling]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trimEnd(), expected);
    assert.equal(result.stderr, '');
    assert.equal(quietCLI('pixelbolt', [spelling, 'extra']).status, 1);
    assert.equal(quietCLI('pixelbolt', [spelling, '--force']).status, 1);
  }
  const help = quietCLI('pixelbolt', ['inspect', '--help']);
  assert.match(help.stdout, /stored travel speed/i);
  const walk = ['inspect', 'examples/hero.poses.json', '--motion', 'walk'];
  for (const [args, speed] of [[[], 24], [['--speed', '32'], 32]]) {
    const result = quietCLI('pixelbolt', [...walk, ...args]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).motion.speed, speed);
  }
});

test('CLI help describes its text output and commands for checkout and portable builds', () => {
  const result = quietCLI('pixelbolt', ['help']);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.ok(result.stdout.includes('Command results except help, version and the preview server are JSON. Errors exit with code 1.\n'));
  assert.ok(result.stdout.includes('Checkout: node bin/pixelbolt.js <command>. Portable build folder: .\\pixelbolt (Windows) or ./pixelbolt (macOS/Linux).\n'));
  assert.doesNotMatch(result.stdout, /All command results except the preview server are JSON|No installation needed:/);
});

test('CLI help topics print what pixel_help returns, and one section of a long guide', () => {
  const help = (...args) => quietCLI('pixelbolt', ['help', ...args]);
  const quick = help('quickstart');
  assert.equal(quick.status, 0, quick.stderr);
  assert.match(quick.stdout, /^# Pixelbolt quick start\n/);
  // A shell reads the commands, not the MCP tools, and every command it names is one the CLI has.
  assert.ok(quick.stdout.includes('\n## The commands\n') && !quick.stdout.includes('\n## The tools\n'));
  const named = [...quick.stdout.slice(quick.stdout.indexOf('## The commands'), quick.stdout.indexOf('## Changes and sources')).matchAll(/`([a-z][a-z-]*) (?:<|--preset)/g)].map(match => match[1]);
  assert.deepEqual([...new Set(named)].sort(), ['autotile', 'compile', 'gif', 'import', 'inspect', 'patch', 'render', 'scene', 'sequence', 'validate']);
  for (const command of new Set(named)) assert.doesNotMatch(quietCLI('pixelbolt', [command]).stderr, /Unknown command/);
  // A long guide lists its sections with the shell's way to ask for one; a section prints alone under the title.
  const workflow = help('workflow');
  assert.match(workflow.stdout, /^# .*\n\n> \d+ KB in all\. To read one section, run pixelbolt help workflow "<heading>" .*Particle effects \(\d+ KB\)/);
  const section = help('workflow', 'Particle', 'effects');
  assert.equal(section.status, 0, section.stderr);
  assert.match(section.stdout, /^# .*\n\n## Particle effects\n/);
  assert.doesNotMatch(section.stdout, /\n## Fluid effects\n/);
  assert.match(help('guide', 'oper').stdout, /\n## Operations\n/);
  // The whole of a long guide is never printed unasked: its opening and sections, a long section's parts, a part,
  // or the paragraphs that mention a word.
  assert.ok(workflow.stdout.length < 2048 && help('guide').stdout.length < 3072);
  assert.match(help('workflow', 'particle').stdout, /^# .*\n\n## Particle effects\n\n> \d+ KB in this section, so here is its opening\. Its parts, .*Spell library \(\d KB\)/);
  assert.match(help('workflow', 'spell', 'library').stdout, /^# .*\n\n## Particle effects\n\n### Spell library\n/);
  // A part is also reached through its section: help workflow "Rigid bodies" "Shapes".
  assert.match(help('workflow', 'Rigid bodies', 'Shapes').stdout, /^# .*\n\n## Rigid bodies\n\n### Shapes, materials and walls\n/);
  assert.match(help('guide', 'gifScale').stdout, /> No section of guide starts with "gifScale"\. The \d+ paragraphs that mention it/);
  // A word one document never uses may be another's (the guide is about recipes, the workflow about sources and their
  // fields): the reply names the documents that have it and the call that reads the first.
  assert.match(JSON.parse(help('guide', 'sway').stderr).error, /^name: topic guide has no section "sway" and no paragraph that mentions it; its sections are .+\. Topic workflow( and topic craft)? ha(s|ve) it: run pixelbolt help workflow sway$/);
  assert.match(JSON.parse(help('craft', 'zzzzqq').stderr).error, /and no paragraph that mentions it; its sections are [^.]+$/);
  // What is to be drawn opens with where the craft notes say how, whether the guide mentions the word or not; a
  // heading of that name is the heading.
  assert.match(help('guide', 'portraits').stdout, /^# .*\n\n> To draw this \(portraits\) where you can run a script, draw it in your own code and pack the frames: run pixelbolt help craft "Drawing freely"\. As a recipe, run pixelbolt help craft "Painted forms", and start from the preset "captain" where one is near\.\n$/);
  assert.match(help('guide', 'icon').stdout, /^# .*\n\n> To draw this \(icon\) where you can run a script, .*\n>\n> No section of guide starts with "icon"\./);
  assert.match(help('guide', 'Walk', 'cycle').stdout, /help craft "Painted characters"/);
  assert.doesNotMatch(help('craft', 'Characters').stdout, /To draw this/);
  assert.ok(help('workflow', 'all').stdout.length > 200000);
  // JSON topics print their file, and presets read as the presets command does.
  // A schema prints its outline, one part by a path, or all of it.
  assert.equal(JSON.parse(help('fx', 'all').stdout).title, 'Pixelbolt particle effects');
  assert.match(help('fx').stdout, /^# Pixelbolt particle effects\n\n> A schema of \d+ KB, outlined\. To read one part as an outline, run pixelbolt help fx effects /);
  assert.ok(help('fx').stdout.length < 4096 && Object.hasOwn(JSON.parse(help('bodies', 'effects.bodies').stdout).items.properties, 'radius'));
  assert.match(JSON.parse(help('bodies', 'effects.pins').stderr).error, /the bodies schema has no "effects\.pins"; effects holds frames, duration/);
  // A part printed as JSON names what its fields share by reference ("$ref": "#/$defs/layer-power"): that is a path too,
  // written as the reference or as $defs.<name>, and it reads what the field itself does.
  assert.match(help('fx', 'effects.layers.0').stdout, /"\$ref": "#\/\$defs\/layer-power"/);
  assert.equal(help('fx', '$defs.layer-power').stdout, help('fx', 'effects.layers.0.power').stdout);
  assert.equal(help('fx', '#/$defs/layer-power').stdout, help('fx', '$defs.layer-power').stdout);
  assert.match(JSON.parse(help('fx', '$defs.layer-power').stdout).description, /^Multiplies the field/);
  assert.match(JSON.parse(help('fx', '$defs.nope').stderr).error, /the fx schema has no "\$defs"/);
  // A field asked by its name alone is not at the top: the reply says where it is and the call that reads it. And a
  // path's parts may come as several words, as a shell passes them.
  const lost = JSON.parse(help('fx', 'sway').stderr).error;
  assert.match(lost, /the fx schema has no "sway"; it holds format, .+ A field of that name is at effects\.emitters\.sway, effects\.layers\.\d+\.sway: run pixelbolt help fx effects\.emitters\.sway$/);
  assert.equal(help('fx', 'effects.emitters.sway').status, 0);
  assert.doesNotMatch(JSON.parse(help('fx', 'nonsense').stderr).error, /A field of that name/);
  assert.equal(help('fx', 'effects', 'emitters', 'sway').stdout, help('fx', 'effects.emitters.sway').stdout);
  assert.equal(JSON.parse(help('preset', 'smoke-puff').stdout).name, 'smoke-puff');
  // P-169: words that are another topic's part or its other name are taken as that topic: terrain is the autotile
  // schema's terrain part, tiles and tileset the autotile topic. They are not listed among the topics.
  assert.equal(help('terrain').stdout, help('autotile', 'terrain').stdout);
  assert.ok(Object.hasOwn(JSON.parse(help('terrain').stdout).properties, 'fill'));
  // (A part named after it is read as a path in the autotile schema, as after autotile itself.)
  assert.equal(help('terrain', 'terrain.fill').stdout, help('autotile', 'terrain.fill').stdout);
  // A name after the alias is a path inside its part: the fill of what `help terrain` just printed. "all" is still the
  // whole schema, and a path that is not there names what terrain holds.
  assert.equal(help('terrain', 'fill').stdout, help('autotile', 'terrain.fill').stdout);
  assert.equal(help('terrain', 'all').stdout, help('autotile', 'all').stdout);
  assert.match(JSON.parse(help('terrain', 'tile').stderr).error, /the autotile schema has no "terrain\.tile"; terrain holds seed, fill, edges, round, inner/);
  assert.equal(help('tiles').stdout, help('autotile').stdout);
  assert.equal(help('tileset').stdout, help('autotile').stdout);
  assert.doesNotMatch(JSON.parse(help('nope').stderr).error, /terrain|tileset/);
  // A topic in the other number is that topic (help scene cost a cold agent a call), aliases included.
  for (const [asked, topic] of [['scene', 'scenes'], ['pose', 'poses'], ['body', 'bodies'], ['examples', 'example'], ['guides', 'guide'], ['tile', 'autotile']]) assert.equal(help(asked).stdout, help(topic).stdout, asked);
  assert.equal(help('scene', 'instances').stdout, help('scenes', 'instances').stdout);
  // A topic asked as a part of another schema says to ask for that topic instead.
  assert.match(JSON.parse(help('schema', 'scenes').stderr).error, /the recipe schema has no "scenes": scenes is a help topic of its own, so run pixelbolt help scenes$/);
  assert.match(JSON.parse(help('schema', 'scene').stderr).error, /run pixelbolt help scenes$/);
  assert.match(JSON.parse(help('fx', 'fluid').stderr).error, /the fx schema has no "fluid": fluid is a help topic of its own/);
  // preset without a name is the listing (help presets), so the schema's redirect for it names presets.
  assert.deepEqual(resolveTopic('preset'), ['presets', undefined]);
  assert.deepEqual(resolveTopic('preset', 'smoke-puff'), ['preset', 'smoke-puff']);
  assert.match(JSON.parse(help('schema', 'preset').stderr).error, /the recipe schema has no "preset": presets is a help topic of its own, so run pixelbolt help presets$/);
  for (const [args, message] of [[['nope'], /Unknown help topic "nope"; topics: quickstart, guide, workflow/], [['workflow', 'no such part'], /has no section "no such part" and no paragraph that mentions it; its sections are /], [['example', 'x'], /help example has no sections; guide, workflow and craft do, and a schema takes a path/], [['schema', 'x'], /the recipe schema has no "x"; it holds \$schema, version, name, width/]]) {
    const out = help(...args);
    assert.deepEqual([out.status, out.stdout], [1, ''], args.join(' '));
    assert.match(JSON.parse(out.stderr).error, message);
  }
  // help with no topic, and --help after a topic, still print the command list.
  assert.match(help('workflow', '--help').stdout, /pixelbolt help \[topic\] \[section\]/);
});

test('every subject a search knows names a section that is there and presets that load', async () => {
  const { findPreset } = await import('../src/presets.js'), seen = new Set();
  for (const { words, section, presets } of SUBJECTS) {
    assert.ok((await helpText('craft', section)).split('\n').some(line => line.replace(/^#+ /, '') === section && line.startsWith('##')), section);
    for (const name of presets) assert.equal((await findPreset(name)).name, name);
    for (const word of words) { assert.ok(!seen.has(word), `${word} is listed once`); seen.add(word); }
  }
});

test('CLI consumes stdin, emits machine-readable diagnostics and handles unknown flags', () => {
  const result = quietCLI('pixelbolt', ['validate', '-'], JSON.stringify(tiny));
  assert.equal(result.status, 0); assert.equal(JSON.parse(result.stdout).frames, 1);
  const bad = quietCLI('pixelbolt', ['validate', '-'], '{');
  assert.equal(bad.status, 1); assert.equal(JSON.parse(bad.stderr).ok, false);
  const flags = quietCLI('pixelbolt', ['validate', '-', '--typo']);
  assert.equal(flags.status, 1); assert.match(JSON.parse(flags.stderr).error, /Unknown option/);
  // Several broken operations come back together, each said once and starting with its path.
  const broken = { ...tiny, frames: [{ name: 'a', ops: [{ op: 'circle' }, { op: 'pixel', x: 0, y: 0, color: 'nope' }] }], animations: undefined };
  const both = quietCLI('pixelbolt', ['validate', '-'], JSON.stringify(broken)), reply = JSON.parse(both.stderr);
  assert.equal(both.status, 1); assert.equal(reply.error, '2 errors: fix every one in errors, then try again');
  assert.deepEqual(reply.errors.map(item => item.split(': ')[0]), ['project.frames[0].ops[0].op', 'project.frames[0].ops[1].color']);
  assert.equal(both.stderr.split('unknown color').length, 2);
});

test('validation guidance distinguishes a structural error from a group of broken operations', async () => {
  const recipe = { ...tiny, width: 0, height: 0 };
  for (const dimension of ['width', 'height']) {
    const result = quietCLI('pixelbolt', ['validate', '-'], JSON.stringify(recipe));
    assert.deepEqual([result.status, result.stdout], [1, '']);
    const error = JSON.parse(result.stderr);
    assert.equal(error.path, 'project.' + dimension);
    assert.equal(error.errors, undefined);
    recipe[dimension] = tiny[dimension];
  }
  const skill = await readFile(path.join(root, 'skills/pixelbolt-pixel-art/SKILL.md'), 'utf8');
  for (const text of [skill, quietCLI('pixelbolt', ['help', 'quickstart']).stdout, quietCLI('pixelbolt', ['help', 'craft', 'Rules']).stdout]) {
    assert.match(text, /first structural error/i, 'explain which structural error the reader can fix now');
    assert.match(text, /(?:operations|operation errors)[^.\n]*up to ten|up to ten (?:broken operations|operation errors)/i);
  }
});

test('CLI init protects an existing recipe with an actionable JSON error and honours --force', async t => {
  const tempRoot = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(tempRoot, 'pixelbolt-init-'));
  t.after(async () => { assert.ok(dir.startsWith(tempRoot + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const file = path.join(dir, 'hero.json');
  const run = (...args) => spawnSync(process.execPath, [path.join(root, 'bin', 'pixelbolt.js'), 'init', 'hero.json', ...args], { cwd: dir, encoding: 'utf8' });
  const first = run();
  assert.equal(first.status, 0, first.stderr);
  const original = await readFile(file), edited = Buffer.from(JSON.stringify({ ...JSON.parse(original), name: 'my-hero' }) + '\n');
  await writeFile(file, edited);
  const again = run();
  assert.equal(again.status, 1);
  const refused = JSON.parse(again.stderr), shown = /^Output already exists: (.+)\. Choose a new file or pass --force\.$/.exec(refused.error);
  // The CLI names the file from its working folder, which macOS reports through /private/var, not /var.
  assert.equal(refused.ok, false); assert.ok(shown, refused.error); assert.equal(await realpath(shown[1]), await realpath(file));
  assert.deepEqual(await readFile(file), edited);
  const forced = run('--force');
  assert.equal(forced.status, 0, forced.stderr);
  assert.deepEqual(JSON.parse(forced.stdout), { ok: true, file: 'hero.json' });
  const nested = spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), 'init', 'art/hero.json'], { cwd: dir, encoding: 'utf8' });
  assert.equal(nested.status, 0, nested.stderr);
  assert.deepEqual(await readFile(path.join(dir, 'art', 'hero.json')), original);
  const godot = spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), 'init', 'hero.pixelbolt'], { cwd: dir, encoding: 'utf8' });
  assert.equal(godot.status, 0, godot.stderr);
  assert.deepEqual(await readFile(path.join(dir, 'hero.pixelbolt')), original);
  assert.deepEqual(await readFile(file), original);
});

test('MCP handshake, discovery, help, errors and render work over stdio', async t => {
  const tempRoot = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(tempRoot, 'pixelbolt-mcp-'));
  t.after(async () => { assert.ok(dir.startsWith(tempRoot + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const input = new PassThrough(), output = new PassThrough(); let text = '';
  output.on('data', chunk => { text += chunk; });
  const running = startMCP({ input, output, directory: dir });
  const messages = [
    { id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '1' } } },
    { method: 'notifications/initialized' },
    { id: 2, method: 'tools/list' },
    { id: 3, method: 'tools/call', params: { name: 'pixel_validate', arguments: { project: tiny } } },
    { id: 4, method: 'tools/call', params: { name: 'pixel_render', arguments: { project: tiny } } },
    { id: 5, method: 'tools/call', params: { name: 'pixel_validate', arguments: { project: {} } } },
    { id: 6, method: 'tools/call', params: { name: 'pixel_help' } },
    { id: 7, method: 'bogus' }
  ];
  for (const message of messages) input.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
  input.end('not json\n'); await running;
  const results = text.trim().split('\n').map(line => JSON.parse(line));
  assert.equal(results.length, 8); assert.equal(results[0].result.protocolVersion, '2025-11-25');
  assert.equal(results[0].result.serverInfo.version, JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8')).version);
  assert.equal(results[1].result.tools.length, 8); assert.equal(JSON.parse(results[2].result.content[0].text).ok, true);
  const render = results[3].result;
  assert.equal(render.content[1].mimeType, 'image/png');
  const written = JSON.parse(render.content[0].text); assert.ok(written.directory.startsWith(dir + path.sep));
  assert.ok((await readFile(path.join(written.directory, written.files[0]))).length > 0);
  assert.deepEqual([written.folders, written.files.filter(file => file.startsWith('frames/'))], [undefined, ['frames/<frame name>.png']]);
  assert.equal(results[4].result.isError, true); assert.match(results[5].result.content[0].text, /Pixelbolt/);
  assert.equal(results[6].error.code, -32601); assert.equal(results[7].error.code, -32700);
});
test('MCP pixel_inspect returns a contact sheet and ruled grids, saving only its revision', async t => {
  const tempRoot = path.resolve(os.tmpdir()), parent = await mkdtemp(path.join(tempRoot, 'pixelbolt-inspect-')), dir = path.join(parent, 'renders');
  t.after(async () => { assert.ok(parent.startsWith(tempRoot + path.sep)); await rm(parent, { recursive: true, force: true }); });
  const input = new PassThrough(), output = new PassThrough(); let text = '';
  output.on('data', chunk => { text += chunk; });
  const running = startMCP({ input, output, directory: dir });
  const call = (id, args) => ({ id, method: 'tools/call', params: { name: 'pixel_inspect', arguments: args } });
  for (const message of [
    { id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '1' } } },
    call(2, { project: strip, grid: true }), call(3, { project: strip, zoom: 2 }), call(4, { project: strip, frames: ['missing'] })
  ]) input.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
  input.end(); await running;
  const [, inspect, extra, missing] = text.trim().split('\n').map(line => JSON.parse(line));
  const [summary, image, grids] = inspect.result.content, info = JSON.parse(summary.text);
  assert.deepEqual(info.cells, ['a, b: 100 ms each']);
  assert.equal(image.mimeType, 'image/png');
  assert.equal(Buffer.from(image.data, 'base64').readUInt32BE(16), info.sheet.width);
  assert.match(grids.text, /^ {13}11$/m); assert.match(grids.text, /^ {3}012345678901$/m); assert.match(grids.text, /^1 {2}\.{11}k$/m);
  assert.equal(extra.error.code, -32602);
  assert.equal(missing.result.isError, true); assert.equal(JSON.parse(missing.result.content[0].text).path, 'inspect.frames[0]');
  assert.deepEqual(await readdir(dir), ['.revisions']);
  const entries = await readdir(path.join(dir, '.revisions'));
  assert.equal(entries.length, 1);
  assert.ok([info.revision, info.revision + '.json'].includes(entries[0]), entries[0]);
});
test('MCP revisions let pixel_patch edit, compare and export without resending the recipe', async t => {
  const tempRoot = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(tempRoot, 'pixelbolt-patch-'));
  t.after(async () => { assert.ok(dir.startsWith(tempRoot + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const input = new PassThrough(), output = new PassThrough(), waiting = new Map();
  let buffer = '', next = 0;
  output.on('data', chunk => {
    buffer += chunk;
    for (let end; (end = buffer.indexOf('\n')) !== -1; buffer = buffer.slice(end + 1)) { const message = JSON.parse(buffer.slice(0, end)); waiting.get(message.id)(message); }
  });
  const running = startMCP({ input, output, directory: dir });
  const request = (method, params) => new Promise(resolve => { waiting.set(++next, resolve); input.write(JSON.stringify({ jsonrpc: '2.0', id: next, method, params }) + '\n'); });
  const call = async (name, args) => (await request('tools/call', { name, arguments: args })).result;
  const failure = async (name, args) => { const result = await call(name, args); assert.equal(result.isError, true); return JSON.parse(result.content[0].text); };
  await request('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
  const { revision: base } = JSON.parse((await call('pixel_validate', { project: strip })).content[0].text);
  const patched = await call('pixel_patch', { revision: base, changes: [{ set: 'frames[a].ops[0].x', value: 10 }, { set: 'frames[b].duration', value: 150 }] });
  const report = JSON.parse(patched.content[0].text);
  assert.equal(report.base, base); assert.notEqual(report.revision, base);
  assert.deepEqual(report.edits, [{ set: 'frames[a].ops[0].x', at: 'frames[0].ops[0].x', before: 11 }, { set: 'frames[b].duration', at: 'frames[1].duration', created: true }]);
  assert.deepEqual(report.frames, { changed: [{ frame: 'a', pixels: 2, box: { x: 10, y: 1, w: 2, h: 1 }, changes: [{ x: 10, y: 1, from: '.', to: 'k' }, { x: 11, y: 1, from: 'k', to: '.' }] }], unchanged: ['b'], durations: [{ frame: 'b', from: 100, to: 150 }] });
  assert.equal(patched.content[1].mimeType, 'image/png');
  const rendered = JSON.parse((await call('pixel_render', { revision: report.revision })).content[0].text);
  const saved = JSON.parse(await readFile(path.join(rendered.directory, rendered.files.find(file => file.endsWith('.pixel.json'))), 'utf8'));
  assert.deepEqual([rendered.revision, saved.frames[0].ops[0].x], [report.revision, 10]);
  assert.equal(JSON.parse((await call('pixel_inspect', { revision: base })).content[0].text).revision, base);
  const review = await call('pixel_inspect', { revision: report.revision, reference: base, native: true, view: 'silhouette', diagnostics: true });
  assert.ok(!review.isError); assert.equal(review.content.filter(c => c.type === 'image').length, 3);
  assert.deepEqual(JSON.parse(review.content.find(c => c.type === 'text' && c.text.includes('comparison')).text).comparison.frames.changed.map(f => f.frame), ['a']);
  assert.equal((await failure('pixel_patch', { revision: 'missing', changes: [{ remove: 'frames[b]' }] })).path, 'revision');
  assert.equal((await failure('pixel_validate', { project: strip, revision: base })).path, 'arguments');
  assert.equal((await failure('pixel_patch', { revision: base, changes: [{ set: 'frames[a].duration', value: 0 }] })).path, 'project.frames[0].duration');
  assert.equal((await failure('pixel_patch', { revision: base, changes: [{ set: 'frames[zzz].duration', value: 1 }] })).path, 'changes[0].set');
  input.end(); await running;
});

test('MCP revisions from validate, inspect and paint survive process restarts before export', async t => {
  const tempRoot = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(tempRoot, 'pixelbolt-restart-'));
  t.after(async () => { assert.ok(dir.startsWith(tempRoot + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const changes = [{ paint: 'frames[a]', value: [{ x: 11, y: 1, color: 'transparent' }, { x: 10, y: 1, color: 'k' }] }];
  const initial = runMCP(dir, [['pixel_validate', { project: tiny }], ['pixel_inspect', { project: strip }], ['pixel_patch', { project: strip, changes }]]);
  const summaries = initial.map(response => { assert.ok(!response.isError); return JSON.parse(response.content[0].text); });
  const ids = summaries.map(summary => summary.revision);
  assert.deepEqual(await readdir(dir), ['.revisions']);
  const restarted = runMCP(dir, [...ids.map(revision => ['pixel_inspect', { revision, grid: true }]), ['pixel_render', { revision: ids[2] }]]);
  restarted.forEach((result, i) => { assert.ok(!result.isError, JSON.stringify(result)); assert.equal(JSON.parse(result.content[0].text).revision, ids[Math.min(i, 2)]); });
  const rendered = JSON.parse(restarted[3].content[0].text), saved = JSON.parse(await readFile(path.join(rendered.directory, rendered.files.find(file => file.endsWith('.pixel.json'))), 'utf8'));
  assert.deepEqual(saved.frames[0].pixels, changes[0].value);
  assert.deepEqual(rendered.preview.cells, ['a, b: 100 ms each']);
  assert.match(restarted[2].content[2].text, /k\.$/m);
  const third = runMCP(dir, [['pixel_validate', { revision: rendered.revision }], ['pixel_validate', { revision: ids[1] }]]);
  assert.ok(third.every(result => !result.isError));
});

test('MCP render previews every frame or an animation in playback order, with exact timing and cells', async t => {
  const tempRoot = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(tempRoot, 'pixelbolt-preview-'));
  t.after(async () => { assert.ok(dir.startsWith(tempRoot + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const project = { ...tiny, name: 'sequence', frames: ['#f00', '#0f0', '#00f'].map((color, i) => ({ name: `pose${i}`, duration: 70 + i * 30, ops: [{ op: 'pixel', color }] })), animations: { idle: { frames: ['pose0', 'pose1', 'pose2'], direction: 'pingpong', loop: false } } };
  const results = runMCP(dir, [['pixel_render', { project }], ['pixel_render', { project, animation: 'idle' }]]);
  for (const [i, result] of results.entries()) {
    assert.ok(!result.isError, JSON.stringify(result));
    const info = JSON.parse(result.content[0].text), view = inspectProject(renderProject(project), i ? { animation: 'idle' } : {});
    assert.deepEqual(info.preview.cells, ['pose0: 70 ms', 'pose1: 100 ms', 'pose2: 130 ms', ...(i ? ['pose1: 100 ms'] : [])]);
    assert.deepEqual(Buffer.from(result.content[1].data, 'base64'), encodePNG(view.sheet.data, view.sheet.width, view.sheet.height));
    assert.equal(info.preview.sheet.width, view.sheet.width);
    assert.ok(info.files.includes('animations/idle.png'));
  }
  assert.notEqual(JSON.parse(results[0].content[0].text).directory, JSON.parse(results[1].content[0].text).directory);
  const invalidDir = path.join(dir, 'invalid');
  assert.equal(runMCP(invalidDir, [['pixel_render', { project, animation: 'missing' }]])[0].isError, true);
  await assert.rejects(access(invalidDir), { code: 'ENOENT' });
});
test('CLI patch previews by default and writes only the requested recipe and image', async t => {
  const tempRoot = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(tempRoot, 'pixelbolt-patch-'));
  t.after(async () => { assert.ok(dir.startsWith(tempRoot + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const source = path.join(dir, 'strip.json'), out = path.join(dir, 'strip-v2.json'), image = path.join(dir, 'diff.png');
  await writeFile(source, JSON.stringify(strip));
  const run = (...args) => spawnSync(process.execPath, ['bin/pixelbolt.js', 'patch', source, '--changes', '-', ...args], { cwd: root, input: JSON.stringify([{ set: 'frames[a].ops[0].x', value: 10 }]), encoding: 'utf8' });
  const preview = run();
  assert.equal(preview.status, 0); assert.equal(JSON.parse(preview.stdout).frames.changed[0].pixels, 2);
  assert.deepEqual(await readdir(dir), ['strip.json']);
  const written = JSON.parse(run('--out', out, '--image', image).stdout);
  assert.deepEqual([written.recipe, written.image.file].map(file => path.resolve(root, file)), [out, image]);
  assert.equal(JSON.parse(await readFile(out, 'utf8')).frames[0].ops[0].x, 10);
  assert.equal((await readFile(image)).toString('latin1', 1, 4), 'PNG');
  assert.match(JSON.parse(run('--out', out).stderr).error, /already exists/);
  assert.match(JSON.parse(run('--out', path.join(dir, 'next.txt')).stderr).error, /\.json/);
  const both = spawnSync(process.execPath, ['bin/pixelbolt.js', 'patch', '-', '--changes', '-'], { cwd: root, input: '[]', encoding: 'utf8' });
  assert.match(JSON.parse(both.stderr).error, /stdin/);
});
test('a requested CLI patch image is written for timing edits, and a failed comparison preserves both outputs', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-timing-image-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(path.join(dir, 'source.json'), JSON.stringify(tiny));
  const patch = (change, ...options) => spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), 'patch', 'source.json', '--changes', '-', '--image', 'diff.png', ...options],
    { cwd: dir, input: JSON.stringify([change]), encoding: 'utf8' });
  const timing = patch({ set: 'frames[idle].duration', value: 200 }, '--out', 'saved.json');
  assert.equal(timing.status, 0, timing.stderr);
  const info = JSON.parse(timing.stdout);
  assert.deepEqual(info.frames.durations, [{ frame: 'idle', from: 100, to: 200 }]);
  assert.deepEqual(info.image?.frames, [{ frame: 'idle', status: 'timing' }]);
  assert.match(info.imageNote, /pixels match.*frames\.durations/);
  const saved = await readFile(path.join(dir, 'saved.json')), image = await readFile(path.join(dir, 'diff.png'));
  assert.equal(image.toString('ascii', 1, 4), 'PNG');
  const resized = patch({ set: 'width', value: 2 }, '--out', 'saved.json', '--force');
  assert.equal(resized.status, 1);
  assert.match(JSON.parse(resized.stderr).error, /different canvas sizes.*Omit --image/);
  assert.deepEqual(await readFile(path.join(dir, 'saved.json')), saved);
  assert.deepEqual(await readFile(path.join(dir, 'diff.png')), image);
  const same = patch({ set: 'name', value: 'new-name' }, '--force');
  assert.equal(same.status, 0, same.stderr);
  assert.deepEqual(JSON.parse(same.stdout).image.frames, [{ frame: 'idle', status: 'unchanged' }]);
});
test('MCP exports a maximum-length animation with a bounded, explicit sampled preview', async t => {
  const tempRoot = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(tempRoot, 'pixelbolt-long-'));
  t.after(async () => { assert.ok(dir.startsWith(tempRoot + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const project = { ...tiny, width: 128, height: 128, animations: { hold: { frames: Array(1024).fill('idle') } } };
  const [result] = runMCP(dir, [['pixel_render', { project, animation: 'hold' }]]);
  assert.ok(!result.isError, JSON.stringify(result));
  const info = JSON.parse(result.content[0].text);
  assert.equal(info.preview.sampling.omitted, 768); assert.equal(info.preview.sampling.positions.at(-1), 1023);
  const atlas = JSON.parse(await readFile(path.join(info.directory, info.files.find(file => file.endsWith('.atlas.json'))), 'utf8'));
  assert.equal(atlas.animations.hold.frames.length, 1024); await access(info.playback);
});
test('CLI inspect prints cells and grids, and writes a PNG only when asked', async t => {
  // A child process resolves symlinks in its working directory (including /var on macOS).
  const tempRoot = await realpath(os.tmpdir()), dir = await mkdtemp(path.join(tempRoot, 'pixelbolt-inspect-'));
  t.after(async () => { assert.ok(dir.startsWith(tempRoot + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const cwd = path.join(dir, 'work');
  await mkdir(cwd);
  const run = (...args) => spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), 'inspect', '-', ...args], { cwd, input: JSON.stringify(strip), encoding: 'utf8' });
  const read = run('--grid', '--region', '10,0,2,2', '--frames', 'a');
  assert.equal(read.status, 0);
  const result = JSON.parse(read.stdout);
  assert.deepEqual(result.grids, [{ frame: 'a', rows: ['..', '.k'] }]); assert.equal(result.image, undefined);
  const file = path.join(dir, 'nested', 'sheet.png'), written = run('--out', file);
  assert.equal(written.status, 0); assert.equal(JSON.parse(written.stdout).image, file);
  const inside = run('--out', path.join(cwd, 'nested', 'sheet.png'));
  assert.equal(inside.status, 0, inside.stderr);
  assert.equal(JSON.parse(inside.stdout).image, 'nested/sheet.png');
  assert.equal((await readFile(file)).readUInt32BE(16), JSON.parse(written.stdout).sheet.width);
  assert.match(JSON.parse(run('--out', file).stderr).error, /already exists/);
  assert.equal(run('--out', file, '--force').status, 0);
  assert.match(JSON.parse(run('--out', path.join(dir, 'sheet.txt')).stderr).error, /\.png/);
  assert.match(JSON.parse(run('--region', '1,2').stderr).error, /x,y,w,h/);
  assert.equal(JSON.parse(run('--frames', 'missing').stderr).path, 'inspect.frames[0]');
});
test('a studio on any free port never takes one a browser refuses to open', async t => {
  // The list is what fetch refuses before it connects: nothing listens on these.
  for (const port of REFUSED_PORTS) await assert.rejects(fetch(`http://127.0.0.1:${port}/`), error => error.cause?.message === 'bad port', `${port}`);
  // Where the system's free ports start at 1024 it hands these out too, in order, so a run of studios crosses them.
  const servers = [];
  t.after(() => { for (const server of servers) { server.closeAllConnections(); server.close(); } });
  for (let i = 0; i < 12; i++) servers.push(await startStudio({ port: 0, quiet: true }));
  assert.deepEqual(servers.map(server => server.address().port).filter(port => REFUSED_PORTS.has(port)), []);
});

test('a busy studio port can be refused or serve a second studio at a new address', async t => {
  const running = [];
  t.after(async () => {
    for (const server of running) {
      if (server.listening) {
        server.closeAllConnections();
        await new Promise(resolve => server.close(resolve));
      }
    }
  });
  const first = await startStudio({ port: 0, project: tiny, quiet: true });
  running.push(first);
  const port = first.address().port;
  await assert.rejects(startStudio({ port, quiet: true }), { code: 'EADDRINUSE' });
  const second = await startStudio({ port, fallback: true, project: strip, quiet: true });
  running.push(second);
  assert.notEqual(second.address().port, port);
  for (const [server, expected] of [[first, tiny], [second, strip]]) {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/project.json');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), expected);
  }
  second.closeAllConnections();
  await new Promise(resolve => second.close(resolve));
  assert.equal(second.listening, false);
  assert.equal(first.listening, true);
});

test('a run of browser-refused free ports closes the listener and explains how to pick a port', async t => {
  // Let the OS bind normally. Model a platform which repeatedly hands out one of the browser's reserved numbers.
  const create = http.createServer;
  let listener;
  t.mock.method(http, 'createServer', (...args) => {
    listener = create(...args);
    const address = listener.address.bind(listener);
    t.mock.method(listener, 'address', () => {
      const current = address();
      return current && { ...current, port: 6000 };
    });
    return listener;
  });
  t.after(async () => {
    if (listener?.listening) await new Promise(resolve => listener.close(resolve));
  });
  await assert.rejects(startStudio({ port: 0, quiet: true }), /browser.*--port/i);
  assert.equal(listener.listening, false);
});

test('studio serves only its assets and exports ZIP over same-origin requests', async t => {
  const server = await startStudio({ port: 0, quiet: true });
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(base)).status, 200);
  for (const route of STUDIO_PATHS) assert.equal((await fetch(base + route)).status, 200, route);
  assert.equal((await fetch(base + '/package.json')).status, 404);
  const foreignHost = await new Promise((resolve, reject) => {
    const req = http.get(base, { headers: { Host: 'evil.example' } }, res => { res.resume(); resolve(res.statusCode); }); req.on('error', reject);
  });
  assert.equal(foreignHost, 403);
  assert.equal((await fetch(base + '/api/export', { method: 'POST', headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' }, body: JSON.stringify(tiny) })).status, 403);
  const res = await fetch(base + '/api/export', { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify(tiny) });
  assert.equal(res.status, 200); assert.equal(res.headers.get('content-type'), 'application/zip');
  assert.equal(Buffer.from(await res.arrayBuffer()).readUInt32LE(0), 0x04034b50);
  const bad = await fetch(base + '/api/export', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(bad.status, 400); assert.match((await bad.json()).error, /version/);
});
test('studio returns frames for a video editor as one ZIP, built as the sequence command builds them', async t => {
  const server = await startStudio({ port: 0, quiet: true });
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (body, headers = {}) => fetch(base + '/api/sequence', { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const response = await post({ project: strip, sequence: { fps: 10, scale: 2 } });
  assert.deepEqual([response.status, response.headers.get('content-type'), response.headers.get('content-disposition')], [200, 'application/zip', 'attachment; filename="strip-default-frames.zip"']);
  assert.deepEqual(JSON.parse(response.headers.get('x-pixelforge-sequence')), { frames: 2, width: 24, height: 4, fps: '10', notes: 0 });
  // The ZIP holds one folder with exactly the files the command would write.
  const entries = readZip(Buffer.from(await response.arrayBuffer())), expected = createSequence(renderProject(strip), { fps: 10, scale: 2 });
  assert.deepEqual([...entries.keys()], [...expected.files.keys()].map(name => `strip-default/${name}`));
  for (const [name, bytes] of expected.files) assert.ok(entries.get(`strip-default/${name}`).read().equals(bytes), name);
  // Refusals are JSON with the path of what was wrong, and nothing is ever written by the server.
  for (const [body, message] of [[{ project: strip }, /sequence\.fps/], [{ project: strip, sequence: { fps: 30, size: '8k' } }, /sequence\.size/], [{ project: {}, sequence: { fps: 30 } }, /project/], [{ project: strip, sequence: { fps: 30 }, out: 'C:/x' }, /request/], [[strip], /request/]]) {
    const refused = await post(body); assert.equal(refused.status, 400); assert.match((await refused.json()).error, message);
  }
  assert.equal((await post({ project: strip, sequence: { fps: 10 } }, { Origin: 'https://evil.example' })).status, 403);
  // The address only answers a POST: reading it finds nothing, and other methods are refused.
  assert.deepEqual([(await fetch(base + '/api/sequence')).status, (await fetch(base + '/api/sequence', { method: 'PUT', headers: { Origin: base } })).status], [404, 405]);
});
test('the studio\'s copy of the sequence canvas limits matches sequence.js', async () => {
  // studio.js cannot import sequence.js (it encodes PNGs with node:zlib), so its Frames dialog keeps a copy of
  // placeSprite's limits; a change to either side that leaves the other behind fails here.
  const script = await readFile(path.join(root, 'studio', 'studio.js'), 'utf8');
  const copy = script.match(/^const SEQUENCE_SIDE = (\d+), SEQUENCE_CANVAS_PIXELS = (\d+);$/m);
  assert.ok(copy, 'studio.js declares SEQUENCE_SIDE and SEQUENCE_CANVAS_PIXELS on one line');
  assert.deepEqual(copy.slice(1).map(Number), [SEQUENCE_SIDE, SEQUENCE_CANVAS_PIXELS]);
});
test('every sample the studio lists is served, and the sidebar counts the list itself', async () => {
  const script = await readFile(path.join(root, 'studio', 'studio.js'), 'utf8'), page = await readFile(path.join(root, 'studio', 'index.html'), 'utf8');
  const samples = [...script.match(/const examples = \[.*\];/)[0].matchAll(/file: '([^']+)'/g)].map(match => match[1]);
  assert.ok(samples.length >= 7);
  for (const sample of samples) assert.ok(STUDIO_PATHS.includes(`/examples/${sample}.json`), sample);
  // A number typed into the page went stale when samples were added, so the heading is filled in from the list.
  assert.match(page, /<h2>Projects<\/h2><span id="example-count"><\/span>/); assert.match(script, /\$\('example-count'\)\.textContent = String\(\$\('examples'\)\.children\.length\)/);
});

test('CLI render --look writes the frames enlarged, and --gif a GIF of each animation, checked like the rest', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-look-')); t.after(() => rm(dir, { recursive: true, force: true }));
  const cli = (...args) => spawnSync(process.execPath, [path.join(root, 'bin', 'pixelbolt.js'), ...args], { cwd: dir, encoding: 'utf8' });
  const coin = path.join(root, 'examples', 'coin.json');
  const made = cliReply(cli('render', coin, '--out', 'made', '--look', '--gif-scale', '4', '--expect', '{"width":24,"height":24,"gifScale":4}'));
  assert.deepEqual([made.look, made.gifs, made.check.ok, made.check.delivered.gifs], ['made/look.png', { scale: 4, width: 96, height: 96 }, true, [96, 96]]);
  assert.ok(made.files.includes('look.png') && made.files.includes('gifs/spin.gif'));
  // look.png is the contact sheet inspect draws; the sprite sheet beside it stays at the frames' own size.
  const look = await readFile(path.join(dir, 'made', 'look.png')), view = inspectProject(renderProject(JSON.parse(await readFile(coin, 'utf8')))).sheet;
  assert.deepEqual(look, encodePNG(view.data, view.width, view.height));
  assert.ok(look.readUInt32BE(16) > (await readFile(path.join(dir, 'made', 'coin.png'))).readUInt32BE(16));
  assert.equal((await readFile(path.join(dir, 'made', 'gifs', 'spin.gif'))).subarray(0, 6).toString('latin1'), 'GIF89a');
  // --gif alone is the frames' own size, and a GIF of another size than expect's gifScale asks for is a problem with its fix.
  const plain = cliReply(cli('render', coin, '--out', 'plain', '--gif', '--expect', '{"width":24,"height":24,"gifScale":4}'));
  assert.deepEqual([plain.gifs, plain.look, plain.check.ok, plain.check.problems[0].file], [{ scale: 1, width: 24, height: 24 }, undefined, false, 'gifs/spin.gif']);
  // Without either, the folder and the reply are as they were.
  const bare = cliReply(cli('render', coin, '--out', 'bare'));
  assert.deepEqual([bare.gifs, bare.look, bare.files.some(file => file.startsWith('gifs/') || file === 'look.png')], [undefined, undefined, false]);
  assert.match(cli('render', coin, '--out', 'bad', '--gif-scale', 'big').stderr, /--gif-scale expects a whole number from 1 to 16/);
  // A recipe named "look" exports its sprite sheet as look.png, which --look drew its contact sheet over.
  await writeFile(path.join(dir, 'look.json'), JSON.stringify({ ...JSON.parse(await readFile(coin, 'utf8')), name: 'look' }));
  assert.match(cliReply(cli('render', 'look.json', '--out', 'named', '--look'), 'stderr').error, /--look writes look\.png, which this export already has \(the sprite sheet of a recipe named "look"\)/);
  assert.equal(cliReply(cli('render', 'look.json', '--out', 'named')).sheet, 'look.png');
  assert.match(cli('render', coin, '--out', 'bad', '--gif-scale', '40').stderr, /scale/);
  assert.match(cli('validate', coin, '--gif').stderr, /--gif is not supported by validate/);
});

test('CLI replies stay small: render names its folder once, compile keeps metadata out, clipping lists 16 places', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-replies-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const cli = (...args) => spawnSync(process.execPath, [path.join(root, 'bin', 'pixelbolt.js'), ...args], { cwd: dir, encoding: 'utf8' });
  const coin = path.join(root, 'examples', 'coin.json');
  const short = JSON.parse(cli('render', coin, '--out', 'short').stdout), every = JSON.parse(cli('render', coin, '--out', 'every', '--list-files').stdout);
  // A folder inside the working directory is named from it, as it was asked for.
  assert.equal(short.directory, 'short');
  assert.ok(!short.files.some(file => path.isAbsolute(file)) && short.files.includes('coin.png'));
  // The frames are one entry, said once: two agents found frames/ only by listing the folder.
  assert.deepEqual(short.files.filter(file => file.startsWith('frames/')), ['frames/<frame name>.png']);
  assert.equal(every.files.includes('frames/<frame name>.png'), false);
  assert.equal(every.files.filter(file => file.startsWith('frames/')).length, short.frames);
  for (const file of every.files) await access(path.join(dir, every.directory, file));
  // A rig's metadata runs to a hundred kilobytes: it goes to --metadata or nowhere.
  await writeFile(path.join(dir, 'hero.poses.json'), await readFile(path.join(root, 'examples', 'hero.poses.json')));
  const compiled = cli('compile', 'hero.poses.json', '--out', 'hero.json');
  assert.equal(compiled.status, 0, compiled.stderr); assert.ok(compiled.stdout.length < 1200, compiled.stdout);
  // warnings is always there, empty when there are none, so a clean compile reads as checked.
  // And it says what it made: the size, the frames, each animation.
  assert.deepEqual(Object.keys(JSON.parse(compiled.stdout)), ['ok', 'recipe', 'name', 'width', 'height', 'frames', 'animations', 'warnings', 'hint']);
  assert.deepEqual([JSON.parse(compiled.stdout).width, Object.keys(JSON.parse(compiled.stdout).animations).includes('walk')], [32, true]);
  // Forty clipped operations: the warning counts them, the list keeps the first 16.
  const over = { version: 1, name: 'over', width: 4, height: 4, palette: { r: '#f00' }, frames: [{ name: 'a', ops: Array.from({ length: 40 }, (_, i) => ({ op: 'pixel', x: 4 + i, y: 0, color: 'r' })) }] };
  await writeFile(path.join(dir, 'over.json'), JSON.stringify(over));
  const validated = JSON.parse(cli('validate', 'over.json').stdout);
  assert.equal(validated.clipping.length, 16); assert.equal(validated.clippingOmitted, 24); assert.match(validated.warnings[0], /and 39 more locations/);
});

test('CLI inspect prints a row to a line and sums a long sheet\'s diagnostics unless --full', () => {
  const long = { version: 1, name: 'long', width: 8, height: 4, palette: { k: '#000' }, frames: Array.from({ length: 10 }, (_, i) => ({ name: `f${i}`, ops: [{ op: 'rect', x: 0, y: 0, w: 2, h: 2, color: 'k' }, ...(i === 3 ? [{ op: 'pixel', x: 6, y: 3, color: 'k' }] : [])] })) };
  const run = (...args) => spawnSync(process.execPath, ['bin/pixelbolt.js', 'inspect', '-', ...args], { cwd: root, input: JSON.stringify(long), encoding: 'utf8' });
  const brief = run('--diagnostics'), reply = JSON.parse(brief.stdout);
  assert.equal(brief.status, 0);
  assert.deepEqual(reply.diagnostics.frameTotals, { frames: 10, visible: [4, 5], colors: [1, 1], corners: 0, strays: 1 });
  assert.deepEqual(reply.diagnostics.frames, [{ frame: 'f3', visible: 5, colors: 1, corners: 0, strays: 1 }]);
  assert.equal(reply.diagnostics.omitted, 9);
  // One line per cell and per frame row, not one per field.
  assert.match(brief.stdout, /^  "cells": \["f0 … f9: 100 ms each"\],$/m);
  assert.match(brief.stdout, /^  "sheet": \{"columns":5,"rows":2,[^\n]*\},$/m);
  assert.match(brief.stdout, /^    "frames": \[\{"frame":"f3","visible":5,"colors":1,"corners":0,"strays":1\}\],$/m);
  const full = run('--diagnostics', '--full'), every = JSON.parse(full.stdout).diagnostics;
  assert.equal(every.frames.length, 10); assert.equal(every.frameTotals, undefined);
  assert.ok(brief.stdout.length < full.stdout.length);
  const alone = run('--full');
  assert.equal(alone.status, 1); assert.match(JSON.parse(alone.stderr).error, /--full goes with --diagnostics/);
  // Grid rows stay a line each, so columns line up under each other.
  const grid = run('--grid', '--frames', 'f3');
  assert.match(grid.stdout, /^        "kk\.{6}",\n        "kk\.{6}",\n        "\.{8}",\n        "\.{6}k\."$/m);
  assert.deepEqual(JSON.parse(grid.stdout).grids[0].rows, ['kk......', 'kk......', '........', '......k.']);
});

test('help finds a word inside a heading, puts what explains a word first, and validate cuts a long list of harmless clipping', async () => {
  const { helpDocument } = await import('../src/help.js'), { validateAction } = await import('../src/validate.js');
  const guide = '# Guide\n\nOpening.\n\n## Frames and layers\n\nA frame has them.\n\n## Colour\n\nWrite `shade` with a ramp.\n\n## Operations\n\n- `shade` moves a colour along its ramp.\n';
  assert.match(helpDocument('guide', guide, 'layers'), /^# Guide\n\n## Frames and layers\n\nA frame has them\.\n$/);
  const found = helpDocument('guide', guide, 'shade');
  assert.match(found, /No section of guide starts with "shade"/); assert.ok(found.indexOf('moves a colour') < found.indexOf('with a ramp'), found);
  const line = x => ({ op: 'rect', x, y: 3, w: 4, h: 1, color: 'b' });
  const scene = first => validateAction({ version: 1, name: 'scene', width: 8, height: 8, palette: { a: '#101020', b: '#ffffff' }, frames: [{ name: 'f', ops: [...first, ...Array.from({ length: 6 }, (_, i) => line(5 + i))] }] }).summary;
  const full = scene([{ op: 'rect', x: 0, y: 0, w: 8, h: 8, color: 'a' }]);
  assert.deepEqual(full.warnings, []); assert.equal(full.clipping.length, 3); assert.equal(full.clippingOmitted, 3);
  const open = scene([]); assert.equal(open.clippingOmitted, undefined); assert.equal(open.clipping.length, 6);
});
