import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, copyFile, cp, link, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, stat, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SKILL_MANIFEST, SKILL_NAME, skillCommand, skillFiles, standaloneProblems } from '../src/skill.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const command = skillCommand(version);
// The real path: macOS's temp folder is behind a link (/var is /private/var), and the CLI's working folder is real.
const temp = async t => {
  const base = await realpath(os.tmpdir()), dir = await mkdtemp(path.join(base, 'pixelbolt-skill-'));
  t.after(async () => { assert.ok(dir.startsWith(base + path.sep)); await rm(dir, { recursive: true, force: true }); });
  const home = path.join(dir, 'home'), project = path.join(dir, 'project');
  await mkdir(home); await mkdir(project);
  return { dir, home, project, skill: path.join(home, '.claude', 'skills', SKILL_NAME) };
};
// The CLI with a stand-in home folder: Node reads HOME on macOS and Linux and USERPROFILE on Windows.
const cli = (args, { project, home }) => spawnSync(process.execPath, [path.join(root, 'bin', 'pixelbolt.js'), ...args], { cwd: project, encoding: 'utf8', env: { ...process.env, HOME: home, USERPROFILE: home } });
const ok = result => { assert.equal(result.status, 0, result.stderr); return JSON.parse(result.stdout); };
const refused = (result, pattern) => {
  assert.equal(result.status, 1, result.stdout);
  const reply = JSON.parse(result.stderr);
  assert.equal(reply.ok, false); assert.match(reply.error, pattern);
};
const exists = file => access(file).then(() => true, () => false);
async function listed(folder, prefix = '') {
  const found = [];
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    if (entry.isDirectory()) found.push(...await listed(path.join(folder, entry.name), `${prefix}${entry.name}/`)); else found.push(`${prefix}${entry.name}`);
  }
  return found.sort();
}
// Splits a command as a POSIX shell would for these simple lines: spaces separate words, single quotes group them.
const words = line => [...line.matchAll(/'([^']*)'|(\S+)/g)].map(match => match[1] ?? match[2]);

test('skill install writes a standalone skill to Claude Code\'s skills folder in the home folder, the project or a named folder', async t => {
  const where = await temp(t);
  const { warning, ...installed } = ok(cli(['skill', 'install'], where));
  assert.deepEqual(installed, { ok: true, status: 'installed', skill: where.skill, version, command, files: installed.files });
  // From a checkout (as here), npx's release of the same number may lack the checkout's later work, and it says so.
  assert.equal(warning !== undefined, await exists(path.join(root, '.git')));
  if (warning) assert.match(warning, /^Installed from a Pixelbolt checkout: the copy runs npx -y pixelbolt@\S+ from npm, .* run npx -y pixelbolt@latest skill install\.$/);
  const skill = await readFile(path.join(where.skill, 'SKILL.md'), 'utf8');
  const front = /^---\r?\nname: (.+)\r?\ndescription: (.+)\r?\n---\r?\n/.exec(skill);
  assert.ok(front, 'SKILL.md starts with name and description front matter');
  assert.equal(front[1], SKILL_NAME); assert.equal(path.basename(where.skill), SKILL_NAME);
  assert.ok(front[2].length > 0 && front[2].length <= 1024, 'a skill description is 1 to 1,024 characters');
  assert.deepEqual(standaloneProblems(skill), []);
  assert.ok(skill.includes(`npm install --prefix . --no-save pixelbolt@${version}`));
  assert.doesNotMatch(skill, /Run its CLI with Node/);
  assert.match(skill, new RegExp(`through \`${command.replace(/[.@]/g, '\\$&')}\``));
  // The folder holds exactly what the manifest lists, so the next install can tell what changed.
  const manifest = JSON.parse(await readFile(path.join(where.skill, SKILL_MANIFEST), 'utf8'));
  assert.equal(manifest.version, version); assert.equal(manifest.command, command);
  assert.deepEqual(await listed(where.skill), [...Object.keys(manifest.files), SKILL_MANIFEST].sort());
  assert.equal(Object.keys(manifest.files).length, installed.files);

  assert.equal(ok(cli(['skill', 'install'], where)).status, 'unchanged');
  assert.equal(ok(cli(['skill', 'install', '--project'], where)).skill, path.join(where.project, '.claude', 'skills', SKILL_NAME));
  assert.equal(ok(cli(['skill', 'install', '--dir', 'agent-skills'], where)).skill, path.join(where.project, 'agent-skills', SKILL_NAME));
  assert.ok(await exists(path.join(where.project, 'agent-skills', SKILL_NAME, 'SKILL.md')));
  refused(cli(['skill', 'install', '--project', '--dir', 'x'], where), /one of --project and --dir/);
  refused(cli(['skill'], where), /pixelbolt skill install/);
  refused(cli(['skill', 'remove'], where), /pixelbolt skill install/);
  refused(cli(['skill', 'install', '--out', 'x'], where), /--out is not supported by skill/);
  assert.match(cli(['help'], where).stdout, /pixelbolt skill install \[--project \| --dir folder\] \[--force\]/);
});

test('the installed skill reaches every guide, schema and example it names, and runs every command through npx at this version', async () => {
  const files = await skillFiles(version);
  // Every example the package ships comes with it: the skill tells the agent to begin from one. The quality lab's
  // files, which the package leaves out and no guide starts from, stay in the repository.
  const examples = (await listed(path.join(root, 'examples'))).map(file => `examples/${file.split(path.sep).join('/')}`).filter(file => file.endsWith('.json'));
  const lab = examples.filter(file => file.startsWith('examples/quality/'));
  assert.ok(lab.length > 0 && lab.every(file => !files.has(file)));
  for (const file of lab) examples.splice(examples.indexOf(file), 1);
  for (const file of [...examples, 'schema.json', 'docs/agent-guide.md', 'docs/art-workflow.md', 'docs/agent-craft.md', 'docs/agent-quick-start.md', 'LICENSE']) assert.ok(files.has(file), `${file} is installed`);
  for (const [file, data] of files) {
    if (!file.endsWith('.md')) continue;
    const text = data.toString('utf8'), from = path.posix.dirname(file);
    assert.deepEqual(standaloneProblems(text, { skill: file === 'SKILL.md' }), [], file);
    for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(?:[a-z][a-z0-9+.-]*:|#)/i.test(target)) continue;
      const resolved = path.posix.normalize(path.posix.join(from, target.split('#')[0])).replace(/\/$/, '');
      assert.ok(!resolved.startsWith('..') && (files.has(resolved) || [...files.keys()].some(copy => copy.startsWith(`${resolved}/`))), `${file} links to ${target}, which is not in the skill`);
    }
    for (const [, runner] of text.matchAll(/npx -y (pixelbolt@[^\s`]*)/g)) assert.equal(runner, `pixelbolt@${version}`, `${file} runs ${runner}`);
  }
  // The skill, its recipe starters and the quick start point only at files the install includes.
  for (const file of ['SKILL.md', 'docs/agent-craft.md', 'docs/agent-quick-start.md']) {
    let text = files.get(file).toString('utf8').replaceAll('\r\n', '\n');
    if (file === 'docs/agent-craft.md') text = text.split('\n## Recipe starters\n')[1].split('\n## ')[0];
    for (const [, named] of text.matchAll(/`((?:docs|examples)\/[^`\s*<]+?\.(?:md|json)|[a-z]*\.?schema\.json)(?:#[^`]*)?`/g)) {
      assert.ok(files.has(named), `${file} names ${named}, which is not in the skill`);
    }
  }
  // The shipped skill keeps its checkout and plugin layout; only the copy changes.
  const shipped = await readFile(path.join(root, 'skills', 'pixelbolt-pixel-art', 'SKILL.md'), 'utf8');
  assert.match(shipped, /two directories above this skill's directory/);
  assert.match(shipped, /node bin\/pixelbolt\.js validate/);
  // `npx skills add` copies SKILL.md alone, so the shipped file says how to run and read Pixelbolt without a checkout;
  // this copy has the files beside it and runs a pinned version, so it leaves that paragraph out.
  assert.match(shipped, /^In a copy of this file alone, as `npx skills add skulitom\/Pixelbolt` installs it, .*`npx -y pixelbolt@latest <command>`.*raw\.githubusercontent\.com\/skulitom\/Pixelbolt\/main\//m);
  assert.doesNotMatch(files.get('SKILL.md').toString('utf8'), /a copy of this file alone|pixelbolt@latest|github:skulitom|raw\.githubusercontent/);
  // The same SKILL.md ships in the npm package, the Claude Code plugin and Studio, so that paragraph says where it
  // doesn't apply, claims main only for the SKILL.md-only copy, and runs only released code: a package from npm,
  // never a GitHub branch (P-073).
  const alone = shipped.split(/\n{2,}/).find(paragraph => paragraph.startsWith('In a copy of this file alone,'));
  assert.ok(alone.includes('npm install --prefix . --no-save pixelbolt@latest'));
  assert.match(alone, /Skip this paragraph where `bin\/pixelbolt\.js` is two directories above this file/);
  assert.match(alone, /That copy comes from Pixelbolt's main branch/);
  assert.doesNotMatch(shipped, /This file follows Pixelbolt's main/);
  assert.doesNotMatch(shipped, /\bgithub:|\bgit\+(?:https?|ssh):|npx (?:-y |--yes )?skulitom\//);
});

test('the installed skill\'s validate, inspect, render and gif commands work on a bundled example from the user\'s project, offline', async t => {
  const where = await temp(t);
  ok(cli(['skill', 'install'], where));
  const skill = await readFile(path.join(where.skill, 'SKILL.md'), 'utf8');
  const lines = [...skill.matchAll(/`(npx -y pixelbolt@[^`]+)`/g)].map(match => match[1]);
  // As the skill says, the agent copies an example into the project before using it.
  await copyFile(path.join(where.skill, 'examples', 'forest-spirit.json'), path.join(where.project, 'sprite.json'));
  const values = { '<recipe>': 'sprite.json', '<frames.png>': 'frames.png', '<directory>': 'sprite-assets', '<new.gif>': 'sprite.gif' };
  const replies = {};
  for (const name of ['validate', 'inspect', 'render', 'gif']) {
    const line = lines.find(candidate => words(candidate)[3] === name);
    assert.ok(line, `the skill names a ${name} command`);
    const [npx, yes, runner, ...args] = words(line);
    assert.deepEqual([npx, yes, runner], ['npx', '-y', `pixelbolt@${version}`]);
    const filled = args.map((word, i) => args[i - 1] === '--expect' ? JSON.stringify({ width: 24, height: 24 }) : values[word] ?? word);
    assert.deepEqual(filled.filter(word => /^<.*>$/.test(word)), [], `${line} has a placeholder this test fills`);
    // npx would run this same package; the checkout's own bin runs it without a network.
    replies[name] = ok(spawnSync(process.execPath, [path.join(root, 'bin', 'pixelbolt.js'), ...filled], { cwd: where.project, encoding: 'utf8' }));
    assert.equal(replies[name].ok, true, line);
  }
  assert.equal(replies.validate.name, 'forest-spirit');
  assert.equal(replies.render.check.ok, true, JSON.stringify(replies.render.check));
  for (const file of ['frames.png', 'frames.native.png', 'sprite.gif', path.join('sprite-assets', 'forest-spirit.png')]) assert.ok(await exists(path.join(where.project, file)), `${file} was written`);
});

test('skill install keeps a changed copy unless --force, updates its own, keeps other files and never writes through a link', async t => {
  const where = await temp(t), skillFile = path.join(where.skill, 'SKILL.md');
  ok(cli(['skill', 'install'], where));
  const original = await readFile(skillFile, 'utf8');
  await writeFile(path.join(where.skill, 'notes.md'), 'mine\n');
  // A second name for SKILL.md: editing through it changes the copy, and the reinstall replaces the file, not the link.
  const other = path.join(where.dir, 'other.md');
  await link(skillFile, other); await writeFile(other, `${original}\nMy own rule.\n`);
  refused(cli(['skill', 'install'], where), /has changes since Pixelbolt .* installed it \(SKILL\.md\)\. Pass --force/);
  assert.match(await readFile(skillFile, 'utf8'), /My own rule\./);
  const forced = ok(cli(['skill', 'install', '--force'], where));
  assert.equal(forced.status, 'replaced'); assert.deepEqual(forced.overwrote, ['SKILL.md']);
  assert.equal(await readFile(skillFile, 'utf8'), original);
  assert.match(await readFile(other, 'utf8'), /My own rule\./);
  assert.equal(await readFile(path.join(where.skill, 'notes.md'), 'utf8'), 'mine\n');

  // An earlier version's untouched copy is updated without --force, and a file it had that this one lacks goes.
  const manifestFile = path.join(where.skill, SKILL_MANIFEST), manifest = JSON.parse(await readFile(manifestFile, 'utf8'));
  await writeFile(path.join(where.skill, 'docs', 'old.md'), 'old\n');
  manifest.version = '0.0.1'; manifest.files['docs/old.md'] = 'ca4f3ddea1e4fc7cb2f2cc8b1b8e6b1e4c9f05b9a0fa6c6b3f0ef9ca2b4a1b3c';
  await writeFile(manifestFile, JSON.stringify(manifest));
  refused(cli(['skill', 'install'], where), /docs\/old\.md/);
  manifest.files['docs/old.md'] = createHash('sha256').update('old\n').digest('hex');
  await writeFile(manifestFile, JSON.stringify(manifest));
  const updated = ok(cli(['skill', 'install'], where));
  assert.equal(updated.status, 'updated'); assert.equal(updated.from, '0.0.1'); assert.deepEqual(updated.removed, ['docs/old.md']);
  assert.ok(!await exists(path.join(where.skill, 'docs', 'old.md')));

  // A folder this command didn't write is someone else's.
  const foreign = path.join(where.project, 'skills', SKILL_NAME);
  await mkdir(foreign, { recursive: true }); await writeFile(path.join(foreign, 'SKILL.md'), 'hand-made\n');
  refused(cli(['skill', 'install', '--dir', 'skills'], where), /already holds files this command didn't write/);
  assert.equal(await readFile(path.join(foreign, 'SKILL.md'), 'utf8'), 'hand-made\n');
  assert.equal(ok(cli(['skill', 'install', '--dir', 'skills', '--force'], where)).status, 'replaced');

  // A skill folder that is a link (a checkout's skills/pixelbolt-pixel-art, say) is never written through, even with --force.
  const target = path.join(where.dir, 'checkout-skill'), linked = path.join(where.project, 'linked', SKILL_NAME);
  await mkdir(target); await writeFile(path.join(target, 'SKILL.md'), 'checkout\n'); await mkdir(path.dirname(linked));
  try { await symlink(target, linked, process.platform === 'win32' ? 'junction' : 'dir'); } catch (error) { t.diagnostic(`no folder link here (${error.code})`); return; }
  for (const force of [[], ['--force']]) refused(cli(['skill', 'install', '--dir', 'linked', ...force], where), /is a link/);
  assert.deepEqual(await readdir(target), ['SKILL.md']);
  assert.equal(await readFile(path.join(target, 'SKILL.md'), 'utf8'), 'checkout\n');
  // Nor is a folder inside it.
  await rm(path.join(where.skill, 'examples'), { recursive: true });
  await symlink(target, path.join(where.skill, 'examples'), process.platform === 'win32' ? 'junction' : 'dir');
  refused(cli(['skill', 'install', '--force'], where), /examples is a link; remove it/);
  assert.deepEqual(await readdir(target), ['SKILL.md']);
});

test('skill install trusts no manifest path outside the skill, removes nothing through a link, finishes an interrupted update and keeps a file of the user\'s that a new version also ships', async t => {
  const where = await temp(t), manifestFile = path.join(where.skill, SKILL_MANIFEST), sha = text => createHash('sha256').update(text).digest('hex');
  ok(cli(['skill', 'install'], where));
  const fresh = await readFile(manifestFile, 'utf8'), edit = async change => { const manifest = JSON.parse(fresh); change(manifest); await writeFile(manifestFile, JSON.stringify(manifest)); };

  // A manifest naming a file outside the skill (one a repository could ship in .claude/skills) is no manifest at all.
  const victim = path.join(where.dir, 'victim.txt');
  await writeFile(victim, 'keep\n');
  await edit(manifest => { manifest.files['../../../../victim.txt'] = sha('keep\n'); });
  refused(cli(['skill', 'install'], where), /already holds files this command didn't write/);
  assert.equal(ok(cli(['skill', 'install', '--force'], where)).status, 'replaced');
  assert.equal(await readFile(victim, 'utf8'), 'keep\n');
  assert.equal(await readFile(manifestFile, 'utf8'), fresh);

  // An earlier version's file behind a linked folder is not removed through the link, even with --force.
  const elsewhere = path.join(where.dir, 'elsewhere');
  await mkdir(elsewhere); await writeFile(path.join(elsewhere, 'x.json'), '{}\n');
  let linked = true;
  try { await symlink(elsewhere, path.join(where.skill, 'old'), process.platform === 'win32' ? 'junction' : 'dir'); } catch (error) { linked = false; t.diagnostic(`no folder link here (${error.code})`); }
  if (linked) {
    await edit(manifest => { manifest.version = '0.0.1'; manifest.files['old/x.json'] = sha('{}\n'); });
    for (const force of [[], ['--force']]) refused(cli(['skill', 'install', ...force], where), /old is a link/);
    assert.equal(await readFile(path.join(elsewhere, 'x.json'), 'utf8'), '{}\n');
    await rm(path.join(where.skill, 'old'));
    await writeFile(manifestFile, fresh);
  }

  // An update cut short leaves files already holding this version's bytes: they count as unchanged.
  await edit(manifest => { manifest.version = '0.0.1'; manifest.files['SKILL.md'] = sha('the older skill\n'); });
  const resumed = ok(cli(['skill', 'install'], where));
  assert.equal(resumed.status, 'updated'); assert.equal(resumed.from, '0.0.1'); assert.equal(resumed.overwrote, undefined);

  // A file the earlier install didn't write, which this version ships, is the user's until --force.
  await edit(manifest => { delete manifest.files['examples/coin.json']; });
  await writeFile(path.join(where.skill, 'examples', 'coin.json'), '{"mine": true}\n');
  refused(cli(['skill', 'install'], where), /\(examples\/coin\.json\)\. Pass --force/);
  assert.equal(await readFile(path.join(where.skill, 'examples', 'coin.json'), 'utf8'), '{"mine": true}\n');
  assert.deepEqual(ok(cli(['skill', 'install', '--force'], where)).overwrote, ['examples/coin.json']);

  // A first install stopped before its manifest finishes; so does an update stopped while removing old files, and a
  // deleted file comes back even at the same version.
  const first = path.join(where.project, 'first', SKILL_NAME), firstManifest = path.join(first, SKILL_MANIFEST);
  ok(cli(['skill', 'install', '--dir', 'first'], where));
  await rm(firstManifest); await rm(path.join(first, 'LICENSE'));
  assert.equal(ok(cli(['skill', 'install', '--dir', 'first'], where)).status, 'installed');
  assert.ok(await exists(path.join(first, 'LICENSE')));
  const earlier = JSON.parse(await readFile(firstManifest, 'utf8'));
  earlier.version = '0.0.1'; earlier.files['docs/old.md'] = sha('old\n');
  await writeFile(firstManifest, JSON.stringify(earlier)); await rm(path.join(first, 'examples', 'coin.json'));
  const finished = ok(cli(['skill', 'install', '--dir', 'first'], where));
  assert.equal(finished.status, 'updated'); assert.equal(finished.removed, undefined);
  assert.ok(await exists(path.join(first, 'examples', 'coin.json')));
  await rm(path.join(first, 'examples', 'coin.json'));
  assert.equal(ok(cli(['skill', 'install', '--dir', 'first'], where)).status, 'updated');
  assert.ok(await exists(path.join(first, 'examples', 'coin.json')));
  assert.equal(ok(cli(['skill', 'install', '--dir', 'first'], where)).status, 'unchanged');
});

test('skill install --draw works after a move with Node alone, including presets and protected updates', async t => {
  const where = await temp(t), args = ['skill', 'install', '--draw', '--project'];
  const full = ok(cli(['skill', 'install', '--project'], where));
  const installed = ok(cli(args, where)), { skill } = installed;
  assert.equal(skill, path.join(path.dirname(full.skill), 'pixelbolt-draw'));
  assert.equal(installed.status, 'installed');
  assert.equal(installed.warning, undefined);
  assert.equal(installed.command, 'node "<skill-folder>/run.mjs" draw.mjs');
  assert.equal(ok(cli(args, where)).status, 'unchanged');
  const manifest = JSON.parse(await readFile(path.join(skill, SKILL_MANIFEST), 'utf8'));
  assert.equal(manifest.command, installed.command);
  assert.deepEqual(await listed(skill), [...Object.keys(manifest.files), SKILL_MANIFEST].sort());
  const skillText = await readFile(path.join(skill, 'SKILL.md'), 'utf8');
  const guide = await readFile(path.join(skill, 'DRAWING.md'), 'utf8');
  assert.match(skillText, /^---\nname: pixelbolt-draw\ndescription: .+\n---\n/);
  assert.ok(Buffer.byteLength(skillText) < 650);
  assert.match(skillText, /fox\.gif --preset fox walk/);
  assert.match(guide, /node "<skill-folder>\/run\.mjs" pendulum\.apng --preset lantern --ping-pong/);
  assert.match(guide, /--preset fireball right --recolor frost/);
  assert.match(skillText, /gold copper.*slate/);
  assert.doesNotMatch(skillText + guide, /npx|npm |node bin|checkout/);
  assert.match(await readFile(path.join(skill, 'PRESETS.txt'), 'utf8'), /\bcampfire\b/);
  assert.ok(await exists(path.join(skill, 'LICENSE')));
  assert.ok(!(await exists(path.join(skill, 'examples', 'quality'))));
  const engine = path.join(skill, 'src', 'draw.js'), original = await readFile(engine);
  await writeFile(engine, 'local edit');
  refused(cli(args, where), /src\/draw\.js/);
  assert.equal(await readFile(engine, 'utf8'), 'local edit');
  assert.deepEqual(ok(cli([...args, '--force'], where)).overwrote, ['src/draw.js']);
  assert.deepEqual(await readFile(engine), original);
  assert.equal(ok(cli(['skill', 'install', '--project'], where)).status, 'unchanged');

  // Moving the entire installed folder must not leave a path into the checkout or its first home.
  const moved = path.join(where.dir, "spaces #é 10% ' & +");
  await rename(skill, moved);
  // Parse fenced examples as separate Markdown blocks, including the one in SKILL.md.
  const scripts = [skillText, guide].flatMap(text => [...text.matchAll(/^```js\n([\s\S]*?)^```$/gm)]);
  const expected = ['out/gifs/idle.gif', 'loot.apng', 'out/gifs/idle.gif', 'game/gifs/idle.gif', 'coin.png', 'sun.gif', 'march.gif', 'game/gifs/idle.gif', 'game/gifs/idle.gif'];
  assert.equal(scripts.length, expected.length);
  for (const [i, [, script]] of scripts.entries()) {
    const cwd = path.join(where.dir, 'job ' + i);
    await mkdir(cwd);
    const name = "test #é 35% ' & +.mjs";
    assert.match(script, /^export default /);
    await writeFile(path.join(cwd, name), script);
    const result = spawnSync(process.execPath, [path.relative(cwd, path.join(moved, 'run.mjs')), name], { cwd, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.ok(await exists(path.join(cwd, expected[i])), expected[i]);
  }
  const run = (...args) => spawnSync(process.execPath, [path.join(moved, 'run.mjs'), ...args],
    { cwd: where.project, encoding: 'utf8' });
  assert.match(run().stderr, /Pass a drawing script/);
  const file = path.join(where.project, 'draw.mjs');
  await writeFile(file, 'export const value = 0');
  assert.match(run(file).stderr, /export default/);
  await writeFile(file, "export default ({still})=>still('a.png',7,7,p=>p.dot('leaf',0,3),{fit:1})");
  const first = run(file), png = path.join(where.project, 'a.png');
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /Shifted the drawing/);
  const before = await readFile(png);
  assert.match(run(file).stderr, /already exists/);
  assert.deepEqual(await readFile(png), before);
});

async function drawingLaunchers(t) {
  const where = await temp(t);
  const tool = path.join(root, 'bin', 'draw.mjs');
  const { skill } = ok(cli(['skill', 'install', '--project', '--draw'], where));
  const moved = path.join(where.dir, 'kit #1');
  await rename(skill, moved);
  const installed = path.join(moved, 'run.mjs');
  const run = (file, cwd, ...args) => spawnSync(process.execPath, [file, ...args], { cwd, encoding: 'utf8' });
  const script = "coin #1 é 10%.mjs";
  return { where, tool, moved, installed, run, script };
}

test('search in both drawing launchers locates a clip, lists choices and never runs a query', async t => {
  const { where, tool, installed, run, script } = await drawingLaunchers(t);
  const here = where.project;
  await writeFile(path.join(here, script), "throw Error('never execute a search')");
  const before = await listed(here);
  const fox = { fox: { walk: '48x32, 12 frames, loop, 840 ms' } };
  for (const launcher of [tool, installed]) {
    const search = (...query) => ok(run(launcher, here, '--find', ...query));
    assert.deepEqual(search('walking', 'fox', '48x32'), fox);
    assert.deepEqual(search('fox walk 18 fps'), fox);
    assert.deepEqual(search('fox').fox.clips, ['idle', 'walk', 'trot', 'run', 'jump', 'hurt']);
    assert.deepEqual(search('swinging lantern'), { lantern: { lantern: '48x64, 76 frames, one-shot, 3040 ms' } });
    assert.deepEqual(search('waving flag'), { flag: { flag: '64x48, 24 frames, loop, 960 ms, opaque (try --transparent)' } });
    assert.deepEqual(search('fireball', 'right'), { fireball: { 'fireball-0': '56x56, 8 frames, loop, 480 ms' } });
    assert.ok(search('water splash').matches.includes('splash'));
    assert.match(search('jumping frog').guide, /--help png/);
    assert.ok(search(script));
    assert.match(run(launcher, here, '--find').stderr, /^--find: expected words/);
  }
  assert.deepEqual(await listed(here), before);
});

test('the launcher can take a projectile direction in place of its angle', async t => {
  const { where, tool, installed, run } = await drawingLaunchers(t);
  for (const [launcher, file, clip] of [[tool, 'angle', 'fireball-315'], [installed, 'dir', 'up-right']]) {
    const result = run(launcher, where.project, file + '.apng', '--preset', 'fireball', clip);
    assert.equal(result.status, 0, result.stderr);
  }
  const read = name => readFile(path.join(where.project, name + '.apng'));
  assert.deepEqual(await read('dir'), await read('angle'));
  const bad = run(installed, where.project, 'no.gif', '--preset', 'fireball', 'forward');
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /no animation "forward"/);
});

test('a preset command exports only one native clip, including landmarks and play times', async t => {
  const { where, tool, installed, run, script } = await drawingLaunchers(t);
  const args = ['--preset', 'fox', 'walk'], cwd = where.project;
  const hint = run(tool, cwd, '--help', 'preset');
  assert.equal(hint.status, 0, hint.stderr);
  assert.match(hint.stdout, /^out\.gif --preset fox walk\n/);
  assert.ok(Buffer.byteLength(hint.stdout) <= 165);
  for (const word of ['.apng', '.atlas.json', '--fit', '--keyframes', '--transparent', '--flip-x',
    '--recolor', '--once|--loop|--ping-pong', '--ms', '--scale']) assert.ok(hint.stdout.includes(word));
  assert.equal(run(installed, cwd, '--help', 'preset').stdout, hint.stdout);
  const deliver = (file, ...tail) => {
    const written = run(file.endsWith('.gif') || file.endsWith('.apng') ? installed : tool, cwd, file, ...args, ...tail);
    assert.equal(written.status, 0, written.stderr);
    assert.equal(written.stdout, '');
  };
  const { preset } = await import('../src/draw.js');
  const { decodePNG } = await import('../src/import.js');
  const first = await preset('fox', { animation: 'walk', keyframes: 1 });
  deliver('pose.png');
  const pose = decodePNG(await readFile(path.join(cwd, 'pose.png')));
  assert.deepEqual([...pose.data], [...first.frames[0].data]);
  const fox = await preset('fox', { animation: 'walk', keyframes: 5 });
  const cap = ['--keyframes', '5'];
  deliver('game/art.atlas.json', ...cap);
  const inGame = file => readFile(path.join(cwd, 'game', file));
  const atlas = JSON.parse(await inGame('art.atlas.json'));
  assert.deepEqual(Object.keys(atlas.animations), ['walk']);
  assert.equal(atlas.animations.walk.duration, fox.duration);
  assert.equal(atlas.animations.walk.loop, fox.timing.loop);
  assert.equal(atlas.animations.walk.frames.length, 5);
  for (const [i, name] of atlas.animations.walk.frames.entries()) {
    const frame = atlas.frames[name], pose = fox.frames[i];
    assert.equal(frame.duration, pose.duration);
    assert.deepEqual(frame.anchorPx, { x: pose.anchor[0], y: pose.anchor[1] });
    for (const [point, [x, y]] of Object.entries(pose.points)) assert.deepEqual(frame.points[point], { x, y });
    assert.deepEqual([...decodePNG(await inGame('frames/' + name + '.png')).data], [...pose.data]);
  }
  deliver('walk.apng', ...cap);
  const { encodeAPNG } = await import('../src/png.js');
  const animation = encodeAPNG(fox.frames, fox.width, fox.height, fox.timing.loop);
  assert.deepEqual(await readFile(path.join(cwd, 'walk.apng')), animation);
  assert.match(run(tool, cwd, 'walk.apng').stderr, /script alone/);
  assert.match(run(installed, cwd, 'walk.apng', ...args).stderr, /already exists/);
  assert.deepEqual(await readFile(path.join(cwd, 'walk.apng')), animation);
  deliver('walk.gif', ...cap);
  const gif = await inGame('gifs/walk.gif');
  assert.deepEqual(await readFile(path.join(cwd, 'walk.gif')), gif);
  assert.deepEqual([gif.readUInt16LE(6), gif.readUInt16LE(8)], [fox.width, fox.height]);
  // A collision at the last file blocks the whole group, including the individual frames.
  await mkdir(path.join(cwd, 'gifs'));
  await writeFile(path.join(cwd, 'gifs/walk.gif'), 'original');
  assert.match(run(installed, cwd, 'art.atlas.json', ...args).stderr, /already exists/);
  assert.equal(await readFile(path.join(cwd, 'gifs/walk.gif'), 'utf8'), 'original');
  for (const name of ['art.atlas.json', 'art.png', 'frames']) assert.ok(!await exists(path.join(cwd, name)));
  await writeFile(path.join(cwd, script), "throw Error('must not run')");
  assert.match(run(tool, cwd, script, ...args).stderr, /^file: choose/);
  assert.match(run(tool, cwd, 'bad.gif', '--preset', 'fox').stderr, /choose one animation.*walk/);
  assert.match(run(tool, cwd, 'bad.gif', '--preset', 'ground').stderr, /tile set/);
  assert.match(run(tool, cwd, 'bad.gif', ...args, '--keyframes', '0').stderr, /^keyframes:/);
  assert.match(run(tool, cwd, 'bad.png', ...args, ...cap).stderr, /^keyframes:/);
  assert.match(run(tool, cwd, 'bad.gif', ...args, '--extra').stderr, /^preset:/);
  assert.ok(!await exists(path.join(cwd, 'bad.gif')) && !await exists(path.join(cwd, 'bad.png')));
});

test('one preset timeline drives APNG, the game files and the scaled GIF', async t => {
  const { where, tool, installed, run } = await drawingLaunchers(t);
  const cwd = where.project, read = file => readFile(path.join(cwd, file));
  const { preset } = await import('../src/draw.js');
  const { encodeAPNG } = await import('../src/png.js');
  const { decodePNG } = await import('../src/import.js');
  const fox = await preset('fox', { animation: 'walk', keyframes: 4 });
  const delays = [120, 90, 70, 60, 80, 130], order = [0, 1, 2, 3, 2, 1];
  const frames = order.map((index, i) => ({ ...fox.frames[index], duration: delays[i] }));
  const args = ['--preset', 'fox', 'walk', '--ping-pong', '--ms', delays.join(','), '--keyframes', '7'];
  const deliver = (launcher, ...file) => {
    const result = run(launcher, cwd, ...file);
    assert.equal(result.status, 0, result.stderr);
  };
  deliver(installed, 'fox.apng', ...args);
  assert.deepEqual(await read('fox.apng'), encodeAPNG(frames, fox.width, fox.height, true));
  deliver(tool, 'fox.gif', ...args, '--scale', '4');
  const large = await read('fox.gif');
  assert.deepEqual([large.readUInt16LE(6), large.readUInt16LE(8)], [fox.width * 4, fox.height * 4]);
  deliver(installed, 'game/fox.atlas.json', ...args, '--scale', '4');
  assert.deepEqual(await read('game/gifs/walk.gif'), large);
  const atlas = JSON.parse(await read('game/fox.atlas.json'));
  const walk = atlas.animations.walk;
  assert.equal(walk.loop, true);
  assert.equal(walk.duration, delays.reduce((a, b) => a + b));
  assert.equal(walk.frames.length, frames.length);
  for (const [i, id] of walk.frames.entries()) {
    const record = atlas.frames[id], expected = frames[i];
    assert.equal(record.duration, delays[i]);
    assert.deepEqual(record.anchorPx, { x: expected.anchor[0], y: expected.anchor[1] });
    assert.deepEqual([...decodePNG(await read('game/frames/' + id + '.png')).data], [...expected.data]);
  }
  for (const [name, loop] of [['coin', false], ['dust-puff', true]]) {
    const clip = await preset(name), file = name + '.apng';
    const expected = clip.frames.map(f => ({ ...f, duration: 81 }));
    deliver(tool, file, '--preset', name, '--ms', '81', loop ? '--loop' : '--once');
    assert.deepEqual(await read(file), encodeAPNG(expected, clip.width, clip.height, loop));
  }
  const coin = await preset('coin');
  deliver(tool, 'back.apng', '--preset', 'coin', '--ping-pong');
  const round = [...coin.frames, ...coin.frames.slice(1, -1).reverse()];
  assert.deepEqual(await read('back.apng'), encodeAPNG(round, coin.width, coin.height, true));
  for (const [file, field, ...words] of [
    ['bad.gif', 'playback', '--loop', '--once'], ['bad.gif', 'playback', '--ping-pong', '--loop'],
    ['bad.gif', 'scale', '--scale', '17'], ['bad.apng', 'scale', '--scale', '2'],
    ['bad.gif', 'ms', '--ms', '1,,2'], ['bad.gif', 'ms', '--ms', '30,50'],
    ['bad.gif', 'ms', '--ms', '60001'], ['bad.png', 'playback', '--once'],
    ['bad.gif', 'keyframes', '--keyframes', '8', '--keyframes', '7']
  ]) {
    const bad = run(tool, cwd, file, '--preset', 'coin', ...words);
    assert.equal(bad.status, 1);
    assert.ok(bad.stderr.startsWith(field + ':'), bad.stderr);
    assert.ok(!await exists(path.join(cwd, file)));
  }
});

test('the preset launcher fits complete poses to a side or an exact canvas before exporting', async t => {
  const { where, tool, installed, run, script } = await drawingLaunchers(t);
  const cwd = where.project, read = name => readFile(path.join(cwd, name));
  const { preset } = await import('../src/draw.js');
  const { encodeAPNG } = await import('../src/png.js');
  const { decodePNG } = await import('../src/import.js');
  const args = ['--preset', 'fox', 'walk', '--flip-x', '--fit'];
  const fitted = await preset('fox', { animation: 'walk', fit: 24, flipX: true });
  const apng = run(installed, cwd, 'a.apng', ...args, '24');
  assert.equal(apng.status, 0, apng.stderr);
  assert.deepEqual(await read('a.apng'), encodeAPNG(fitted.frames, 24, 16, true));
  const png = run(tool, cwd, 'a.png', ...args, '18x19');
  assert.equal(png.status, 0, png.stderr);
  const still = decodePNG(await read('a.png'));
  assert.deepEqual([still.width, still.height], [18, 19]);
  const exact = await preset('fox', { animation: 'walk', fit: [24, 21], flipX: true });
  const sheet = run(tool, cwd, 'g/b.atlas.json', ...args, '24x21', '--scale', '3');
  assert.equal(sheet.status, 0, sheet.stderr);
  const atlas = JSON.parse(await read('g/b.atlas.json'));
  for (const [i, key] of atlas.animations.walk.frames.entries()) {
    const f = atlas.frames[key], pose = exact.frames[i];
    assert.deepEqual(f.anchorPx, { x: pose.anchor[0], y: pose.anchor[1] });
    for (const [point, [x, y]] of Object.entries(pose.points)) assert.deepEqual(f.points[point], { x, y });
    assert.deepEqual([...decodePNG(await read('g/frames/' + key + '.png')).data], [...pose.data]);
  }
  const gif = await read('g/gifs/walk.gif');
  assert.deepEqual([gif.readUInt16LE(6), gif.readUInt16LE(8)], [72, 63]);
  await writeFile(path.join(cwd, script), "export default ['st.apng',24,21,{preset:'fox',animation:'walk',flipX:true,fit:[24,21]},p=>p.stamp(0,0,p.frame),{fit:0}]");
  const composed = run(installed, cwd, script);
  assert.equal(composed.status, 0, composed.stderr);
  assert.deepEqual(await read('st.apng'), encodeAPNG(exact.frames, 24, 21, true));
  for (const tail of [[], ['24', '--fit', '30'], ['--loop'], ['0'], ['4x0'], ['xy'], ['4.5']]) {
    const bad = run(tool, cwd, 'no.png', ...args, ...tail);
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /^fit:/);
  }
  assert.equal(await exists(path.join(cwd, 'no.png')), false);
});

test('a stamp script keeps one clip clock or retimes the poses to the requested delays', async t => {
  const { where, tool, installed, run, script } = await drawingLaunchers(t);
  const { preset } = await import('../src/draw.js');
  const { encodeAPNG } = await import('../src/png.js');
  const cwd = where.project;
  async function launch(app, file, clock, body = 'p.stamp(0,0,p.frame)', size = [24, 24]) {
    await writeFile(path.join(cwd, script),
      `export default ['${file}',${size},${JSON.stringify(clock)},(p,i)=>{${body}},{fit:0}]`);
    return run(app, cwd, script);
  }
  async function same(app, name, clock, clip, delays, indices, loop) {
    const file = name + '.apng';
    const result = await launch(app, file, clock, undefined, [clip.width, clip.height]);
    assert.equal(result.status, 0, result.stderr);
    const frames = indices.map((index, i) => ({ ...clip.frames[index], duration: delays[i] }));
    assert.deepEqual(await readFile(path.join(cwd, file)), encodeAPNG(frames, clip.width, clip.height, loop));
  }
  const coin = await preset('coin');
  await same(tool, 'normal', { preset: 'coin' }, coin, coin.timing.ms, [0, 1, 2, 3, 4, 5], true);
  const long = [40, 50, 60, 70, 80, 90, 100, 110];
  await same(installed, 'long', { preset: 'coin', ms: long, loop: false }, coin, long, [0, 0, 1, 2, 3, 3, 4, 5], false);
  const action = { animation: 'attack', flipX: true }, attack = await preset('hero', { ...action, keyframes: 3 });
  const small = [90, 100, 60];
  await same(tool, 'attack', { preset: 'hero', ...action, ms: small }, attack, small, [0, 1, 2], false);
  await same(installed, 'repeat', { preset: 'hero', ...action, keyframes: 3, ms: 70, loop: true },
    attack, [70, 70, 70], [0, 1, 2], true);
  const gif = await launch(tool, 'single.gif', { preset: 'coin', ms: [40, 80] },
    "const b=p.stamp(0,0,p.frame);p.dot('#000',b.cx,b.top)");
  assert.equal(gif.status, 0, gif.stderr);
  assert.equal((await readFile(path.join(cwd, 'single.gif'))).subarray(0, 3).toString(), 'GIF');
  // An atlas can contain any valid animation name, including "preset".
  const atlas = await launch(tool, 'game.atlas.json', { preset: [100, 120] }, "p.dot('rose',6,6)");
  assert.equal(atlas.status, 0, atlas.stderr);
  assert.equal(JSON.parse(await readFile(path.join(cwd, 'game.atlas.json'))).animations.preset.duration, 220);
  for (const [options, error] of [
    [{ ms: [] }, /ms.length/], [{ ms: [20, 0] }, /ms\[1\]/], [{ ms: 70000 }, /ms/],
    [{ ms: Array(257).fill(1) }, /ms.length/], [{ keyframes: -1 }, /keyframes/],
    [{ preset: false }, /preset/], [{ loop: 0 }, /loop/], [{ extra: 1 }, /extra/]
  ]) {
    const bad = await launch(installed, 'no.apng', { preset: 'coin', ...options }, "throw Error('should not run')");
    assert.notEqual(bad.status, 0);
    assert.match(bad.stderr, error);
    assert.doesNotMatch(bad.stderr, /should not run/);
  }
  assert.equal(await exists(path.join(cwd, 'no.apng')), false);
});

test('launchers can recolor effects and mirror their output, with the same clock', async t => {
  const { where, installed, tool, run } = await drawingLaunchers(t);
  const { preset } = await import('../src/draw.js');
  const { encodeAPNG } = await import('../src/png.js');
  const cast = await preset('fireball', { animation: 'fireball-0', flipX: true, recolor: 'frost' });
  const expected = encodeAPNG(cast.frames, cast.width, cast.height, cast.timing.loop);
  for (const [file, launcher] of [['a.apng', installed], ['b.apng', tool]]) {
    const p = run(launcher, where.project, file, '--preset', 'fireball', 'right', '--recolor', 'frost', '--flip-x');
    assert.equal(p.status, 0, p.stderr);
    assert.deepEqual(await readFile(path.join(where.project, file)), expected);
  }
  for (const args of [['--recolor'], ['--recolor', '--flip-x'], ['--recolor', 'frost'], ['--flip-x', '--flip-x']]) {
    const r = run(tool, where.project, 'bad.gif', '--preset', 'coin', ...args);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /recolor|flip-x/);
  }
  assert.ok(!await exists(path.join(where.project, 'bad.gif')));
});

test('a transparent preset uses declared backdrops only and rejects an opaque painted frame', async t => {
  const { where, installed, moved, run } = await drawingLaunchers(t);
  const { decodePNG } = await import('../src/import.js');
  const here = where.project;
  const launch = (...args) => run(installed, here, ...args);
  const result = launch('flag.png', '--preset', 'flag', '--transparent');
  assert.equal(result.status, 0, result.stderr);
  const frame = decodePNG(await readFile(path.join(here, 'flag.png')));
  assert.equal(frame.data[3], 0);
  assert.ok(frame.data.some((v, i) => i % 4 === 3 && v));
  const custom = { version: 1, name: 'coin', width: 2, height: 2, palette: { a: '#d69f64', b: '#dbd3a0' },
    frames: ['idle', 'flash'].map((name, i) => ({ name,
      ops: [{ op: 'rect', x: 0, y: 0, w: 2, h: 2, color: i ? 'b' : 'a' }] })),
    animations: { spin: { frames: ['idle', 'flash'], loop: true } } };
  await writeFile(path.join(moved, 'examples/coin.json'), JSON.stringify(custom));
  assert.match(ok(launch('--find', 'coin')).coin.spin, /opaque/);
  const blocked = launch('solid.png', '--preset', 'coin', '--transparent');
  assert.equal(blocked.status, 1);
  assert.match(blocked.stderr, /^transparent: a frame still fills/);
  assert.match(launch('solid.png', '--preset', 'coin', '--transparent', '--fit', '8x8').stderr, /^transparent: a frame still fills/);
  assert.ok(!await exists(path.join(here, 'solid.png')));
});

test('shape commands guard output paths, run after a move and match the script brushes', async t => {
  const { where, tool, moved, installed, run, script } = await drawingLaunchers(t);
  await writeFile(path.join(where.project, script), "throw Error('must not run')");
  assert.match(run(tool, where.project, script, '8', '8', 'eye', 'ice', '2', '3').stderr, /script alone/);
  assert.match(run(tool, where.project, '--help', 'glyph', script).stderr, /Use --help png/);
  for (const args of ['8', '8 8', '08px 8 dot ice 3 3', '8 8 dot 444444 2 2 constructor gold 2 2',
    '8 8 cut ice 1 1', '8 8 box 4422cc 1 2 3', '8 8 eye coal 2 3 2 3 5',
    '8 8 dot lake 2 2', '8 8 poly green 0 2 3 2 4 7 5', '8 8 dot ice 3 .', '8 8 line clear 1 1']) {
    const bad = run(tool, where.project, 'bad.png', ...args.split(' '));
    assert.equal(bad.status, 1, args);
    assert.match(bad.stderr, /^[^\n]+\n$/);
    assert.ok(!await exists(path.join(where.project, 'bad.png')));
  }
  // Shape commands share the script brushes, including decimal positions and cuts.
  const hint = run(tool, where.project, '--help', 'glyph');
  assert.equal(hint.status, 0);
  assert.match(hint.stdout, /^out\.png W H box HEX .*oval clear .*line HEX w /);
  assert.equal(hint.stdout, run(installed, where.project, '--help', 'glyph').stdout);
  assert.match(await readFile(path.join(moved, 'SKILL.md'), 'utf8'), /--help glyph/);
  const shapes = [
    'box 2288ff 1 1 14 14 3', 'oval clear 7 7 3', 'poly 111111 1 17 9 17 3 23',
    'line leaf 3 18 10 27 9', 'curve gold 2 12 17 20 21 24 14', 'eye ember 19 5',
    'orb ice 25 5 3', 'star 7040be 17 25 4 5 2 -18.5', 'arc snow 26 24 4 2 -90 270',
    'dot ffff0080 4 4 4 4 +2.5 5'
  ];
  const file = path.join(where.project, script);
  for (const [index, launcher] of [tool, installed].entries()) {
    const name = 'icon #1 ' + index + '.PNG';
    const args = [name, '32', '32', ...shapes.join(' ').split(' ')];
    const saved = run(launcher, where.project, ...args);
    assert.equal(saved.status, 0, saved.stderr);
    assert.equal(saved.stdout, '');
    const first = await readFile(path.join(where.project, name));
    assert.match(run(launcher, where.project, ...args).stderr, /already exists/);
    assert.deepEqual(await readFile(path.join(where.project, name)), first);
    if (index) assert.deepEqual(first, await readFile(path.join(where.project, 'icon #1 0.PNG')));
  }
  await writeFile(file, `export default ['expected.png',32,32,p=>{
    p.box('2288ff',1,1,14,14,3); p.cut(()=>p.oval('coal',7,7,3)); p.poly('111111',1,17,9,17,3,23)
    p.line('leaf',3,18,10,27,9); p.curve('gold',2,12,17,20,21,24,14); p.eye('ember',19,5)
    p.orb('ice',25,5,3); p.star('7040be',17,25,4,5,2,-18.5); p.arc('snow',26,24,4,2,-90,270)
    p.dot('ffff0080',4,4,4,4,2.5,5)
  }]`);
  assert.equal(run(installed, where.project, script).status, 0);
  assert.deepEqual(await readFile(path.join(where.project, 'expected.png')), await readFile(path.join(where.project, 'icon #1 0.PNG')));
  const dot = run(installed, where.project, 'dot.png', '8', '8', 'dot', 'ice', '0', '4');
  assert.equal(dot.status, 0, dot.stderr);
  assert.equal(dot.stdout.match(/Shifted the drawing/g)?.length, 1);
});

test('the local launcher and a moved drawing skill give the same examples, images and notes', async t => {
  const { where, tool, installed, run, script } = await drawingLaunchers(t);
  // Both launchers run trusted local code, even outside a checkout. A help request never imports it.
  await writeFile(path.join(where.project, script), "throw Error('must not run')");
  for (const file of [tool, installed]) {
    assert.match(run(file, where.project, '--help', script).stderr, /Use --help png/);
    assert.match(run(file, where.project, '--help', 'constructor').stderr, /Use --help png/);
    assert.match(run(file, where.project).stderr, /Pass a drawing script/);
    assert.equal(run(file, where.project, '--help').stdout, run(file, where.project, '--help', 'sheet').stdout);
  }
  for (const [kind, image] of [['png', 'coin.png'], ['icon', 'gem.png'], ['gif', 'sun.gif'], ['apng', 'ice.apng'], ['stamp', 'loot.apng'], ['sheet', 'out/sun.atlas.json']]) {
    const direct = run(tool, where.project, '--help', kind), copy = run(installed, where.project, '--help', kind);
    assert.equal(direct.status, 0, direct.stderr);
    assert.equal(copy.status, 0, copy.stderr);
    assert.ok(direct.stdout.startsWith('// node bin/draw.mjs draw.mjs\nexport default ['));
    assert.ok(copy.stdout.startsWith('// node "<skill-folder>/run.mjs" draw.mjs\n'));
    assert.equal(copy.stdout.slice(copy.stdout.indexOf('\n')), direct.stdout.slice(direct.stdout.indexOf('\n')));
    if (kind !== 'stamp') assert.match(copy.stdout, /gold copper .*snow/);
    if (kind === 'stamp') {
      assert.ok(copy.stdout.includes('p.frame'));
      assert.ok(copy.stdout.includes('b.top'));
      assert.ok(copy.stdout.includes('loop:false'));
      assert.ok(Buffer.byteLength(direct.stdout) < 300);
    } else if (kind === 'icon') {
      assert.ok(copy.stdout.includes('seal(c,fn) fills holes. cut(fn) last. rim(c,fn) mirror(x,fn)'));
      assert.ok(Buffer.byteLength(direct.stdout) < 300);
    } else if (kind === 'png') {
      assert.ok(copy.stdout.includes('box(c,x,y,w,h,r=0) rim(c,fn) 2px'));
    } else {
      assert.ok(copy.stdout.includes('rotate(cx,cy,deg)(...xy)'));
    }
    const draw = async (file, example, folder) => {
      const cwd = path.join(where.dir, kind + folder);
      await mkdir(cwd);
      await writeFile(path.join(cwd, script), example);
      const result = run(file, cwd, path.resolve(cwd, script));
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stdout, '');
      const contents = await readFile(path.join(cwd, image));
      assert.ok(contents.length);
      return contents;
    };
    assert.deepEqual(await draw(tool, direct.stdout, ' a'), await draw(installed, copy.stdout, ' b'));
  }
  const file = path.join(where.project, script);
  await writeFile(file, "export default ['test.png',8,8,p=>p.dot('ice',0,4)]");
  const shifted = run(tool, where.project, script);
  assert.equal(shifted.status, 0, shifted.stderr);
  assert.equal(shifted.stdout.match(/Shifted the drawing/g)?.length, 1);
  const png = path.join(where.project, 'test.png'), first = await readFile(png);
  const occupied = run(installed, where.project, script);
  assert.equal(occupied.status, 1);
  assert.match(occupied.stderr, /already exists/);
  assert.deepEqual(await readFile(png), first);
  await writeFile(file, "export default ['test.unknown',8,8,()=>{}]");
  const bad = run(tool, where.project, script);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /^file: use a \.png, \.gif, \.apng or \.atlas\.json output path\r?\n$/);
  await writeFile(file, "export default ['bad.png',8,8,()=>{ throw Error('bug in drawing') }]");
  const bug = run(tool, where.project, script);
  assert.equal(bug.status, 1);
  assert.match(bug.stderr, /Error: bug in drawing/);
  assert.match(bug.stderr, /\.mjs:1:/);
  assert.ok(!await exists(path.join(where.project, 'bad.png')));
});

// Run the real installer on a small shipped catalog so the suite needn't bake every simulation.
test('preload saves native stamps with independent data and leaves custom work to the compiler', async t => {
  const where = await temp(t), local = path.join(where.dir, 'app');
  const args = ['skill', 'install', '--dir', 'prepared', '--draw'];
  refused(cli(['skill', 'install', '--preload'], where), /--preload needs --draw/);
  for (const file of ['package.json', 'LICENSE', 'bin/pixelbolt.js', 'src', 'docs/agent-craft.md',
    'studio/effects-controls.js', 'studio/fluid-controls.js', 'studio/powder-controls.js',
    'examples/holy-spells.fx.json', 'examples/coin.json', 'examples/fox.poses.json', 'examples/hero.poses.json',
    'examples/shrine.json', 'examples/campfire.fluid.json', 'examples/ground.autotile.json']) {
    await cp(path.join(root, file), path.join(local, file), { recursive: true });
  }
  const install = (...extra) => spawnSync(process.execPath, [path.join(local, 'bin', 'pixelbolt.js'), ...args, ...extra],
    { cwd: where.project, encoding: 'utf8' });
  const { skill } = ok(install('--preload'));
  const file = path.join(skill, 'src', 'poses.bin');
  const saved = await readFile(file);
  const manifest = JSON.parse(await readFile(path.join(skill, SKILL_MANIFEST), 'utf8'));
  assert.equal(manifest.files['src/poses.bin'], createHash('sha256').update(saved).digest('hex'));
  assert.match(await readFile(path.join(skill, 'run.mjs'), 'utf8'), /src\/draw-library\.js/);
  assert.equal(ok(install('--preload')).status, 'unchanged');
  const { preset } = await import(pathToFileURL(path.join(skill, 'src', 'draw-library.js')));
  const { preset: source } = await import('../src/draw.js');
  async function compare(name, options) {
    const { frameAt, ...actual } = await preset(name, options);
    const { frameAt: at, ...expected } = await source(name, options);
    assert.deepEqual(actual, expected);
    for (const ms of [-1, 0, actual.duration / 2, actual.duration - 1, actual.duration]) {
      assert.equal(actual.frames.indexOf(frameAt(ms)), expected.frames.indexOf(at(ms)));
    }
    return actual;
  }
  await compare('coin', { frames: 2 });
  await compare('coin', { size: [24, 24] });
  await compare('holy-spells:impact', { recolor: 'frost' });
  await assert.rejects(preset('holy-spells:buff'), /choose one animation/);
  await assert.rejects(preset('hero'), /choose one animation/);
  await assert.rejects(preset('ground', { keyframes: 2 }), /tile set/);
  await assert.rejects(preset('coin', { bad: 1 }), /bad/);
  // With the installed examples out of reach, the saved data must be sufficient.
  await rename(path.join(skill, 'examples'), path.join(where.dir, 'sources'));
  await compare('coin');
  await compare('coin', { transparent: true });
  await compare('holy-spells', { animation: 'projectile-135', recolor: 'frost', keyframes: 4, flipX: true });
  await compare('holy-spells', { animation: 'impact', recolor: 'ba2755', fit: 24 });
  const fire = await compare('campfire', { recolor: 'nature greys', transparent: true });
  const plain = await compare('campfire');
  assert.notDeepEqual(plain.frames[0].data, fire.frames[0].data);
  fire.frames[0].data.fill(0);
  await compare('campfire', { recolor: 'nature greys', transparent: true });
  await assert.rejects(preset('campfire', { recolor: 'mistberry' }), /no theme named/);
  await assert.rejects(preset('campfire', { recolor: 'frost +absent' }), /names no palette key/);
  await compare('fox', { animation: 'walk', transparent: true, flipX: true, fit: 32 });
  const clear = await compare('shrine', { transparent: true });
  const shrine = await compare('shrine');
  assert.notDeepEqual(shrine.frames[0].data, clear.frames[0].data);
  clear.frames[0].data.fill(0);
  await compare('shrine', { transparent: true, keyframes: 3, flipX: true });
  await compare('shrine', { transparent: true });
  await assert.rejects(preset('coin', { fit: 1, transparent: true }), /fit:.*no clear pixel/);
  const fromArchive = spawnSync(process.execPath, [path.join(skill, 'run.mjs'), '--find', 'fox', 'walk'],
    { cwd: where.project, encoding: 'utf8' });
  assert.deepEqual(ok(fromArchive), { fox: { walk: '48x32, 12 frames, loop, 840 ms' } });
  const angled = spawnSync(process.execPath, [path.join(skill, 'run.mjs'), 'aim.apng', '--preset',
    'holy-spells', 'projectile-down-left'], { cwd: where.project, encoding: 'utf8' });
  assert.equal(angled.status, 0, angled.stderr);
  const arrow = await compare('holy-spells', { animation: 'projectile-135' });
  const { encodeAPNG } = await import('../src/png.js');
  assert.deepEqual(await readFile(path.join(where.project, 'aim.apng')),
    encodeAPNG(arrow.frames, arrow.width, arrow.height, arrow.timing.loop));
  await writeFile(path.join(where.project, 'stamp.mjs'), "export default ['stamp.apng'," +
    arrow.width + ',' + arrow.height + ",{preset:'holy-spells',animation:'projectile-135'},p=>p.stamp(0,0,p.frame),{fit:0}]");
  const composed = spawnSync(process.execPath, [path.join(skill, 'run.mjs'), 'stamp.mjs'], { cwd: where.project, encoding: 'utf8' });
  assert.equal(composed.status, 0, composed.stderr);
  assert.deepEqual(await readFile(path.join(where.project, 'stamp.apng')), await readFile(path.join(where.project, 'aim.apng')));
  const savedClip = spawnSync(process.execPath, [path.join(skill, 'run.mjs'), 'strike.atlas.json',
    '--preset', 'hero', 'attack'], { cwd: where.project, encoding: 'utf8' });
  assert.equal(savedClip.status, 0, savedClip.stderr);
  const atlas = JSON.parse(await readFile(path.join(where.project, 'strike.atlas.json')));
  const hero = await compare('hero', { animation: 'attack' });
  assert.equal(atlas.animations.attack.loop, false);
  assert.equal(atlas.animations.attack.duration, hero.duration);
  assert.equal(atlas.animations.attack.frames.length, hero.frames.length);
  assert.ok(new Set(hero.frames).size < hero.frames.length);
  await compare('fox', { animation: 'walk', flipX: true });
  await compare('fox', { animation: 'walk', flipX: true, fit: [24, 21] });
  await compare('hero', { animation: 'attack', flipX: true });
  const walk = await compare('fox', { animation: 'walk' });
  walk.frames[0].data.fill(0);
  walk.frames[0].anchor[0]++;
  walk.travel.fill(-1);
  walk.notes.push('edited');
  await compare('fox', { animation: 'walk' });
  await compare('fox', { animation: 'walk', keyframes: 3 });
  await rename(path.join(where.dir, 'sources'), path.join(skill, 'examples'));
  await writeFile(file, saved.subarray(0, 128));
  const damaged = await import(pathToFileURL(path.join(skill, 'src', 'draw-library.js')).href + '?damaged');
  await assert.rejects(damaged.preset('coin'), /damaged preset library/);
  await assert.rejects(damaged.search('coin'), /damaged preset library/);
  refused(install('--preload'), /poses\.bin/);
  assert.deepEqual(await readFile(file), saved.subarray(0, 128));
  await writeFile(file, saved);
  assert.ok((await damaged.preset('coin')).frames.length);
  // Removing the snapshot should leave loaded engine files in place, even on systems
  // that refuse to replace a module while another process is using it.
  const loaded = path.join(skill, 'src', 'draw-library.js');
  const original = await stat(loaded, { bigint: true });
  assert.ok(ok(install()).removed.includes('src/poses.bin'));
  assert.equal((await stat(loaded, { bigint: true })).ino, original.ino);
  assert.equal(await exists(file), false);
});
