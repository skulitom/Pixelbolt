import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { PassThrough } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { startMCP } from '../src/mcp.js';
import { parseFrontmatter } from '../src/mcp-skills.js';
import { standaloneProblems } from '../src/skill.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const { version } = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const name = 'pixelbolt-pixel-art', uri = `skill://${name}/SKILL.md`, viewer = 'ui://pixelbolt/viewer';
const source = (await readFile(path.join(root, 'skills', name, 'SKILL.md'), 'utf8')).replace(/\r\n/g, '\n');
const skills = { extensions: { 'io.modelcontextprotocol/skills': {} } };
const apps = { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } };
const meta = (capabilities = {}, protocol = '2026-07-28') => ({ 'io.modelcontextprotocol/protocolVersion': protocol, 'io.modelcontextprotocol/clientCapabilities': capabilities });
const cli = (args, input) => spawnSync(process.execPath, [path.join(root, 'bin', 'pixelbolt.js'), ...args], { input, encoding: 'utf8' });

function session(t, options) {
  const input = new PassThrough(), output = new PassThrough();
  const lines = createInterface({ input: output })[Symbol.asyncIterator]();
  const running = startMCP({ input, output, ...options });
  t.after(async () => { input.end(); await running; output.end(); });
  let id = 0;
  const request = async (method, params) => {
    input.write(JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) + '\n');
    return JSON.parse((await lines.next()).value);
  };
  const modern = (method, params, capabilities) => request(method, { ...params, _meta: meta(capabilities) });
  return { request, modern };
}

async function tempSkill(t) {
  const base = path.resolve(os.tmpdir()), folder = await mkdtemp(path.join(base, 'pixelbolt-mcp-skill-'));
  t.after(async () => { assert.ok(folder.startsWith(base + path.sep)); await rm(folder, { recursive: true, force: true }); });
  return folder;
}

test('Skills discovery is independent of client capabilities and never changes initialize', async t => {
  for (const capabilities of [{}, apps, skills]) {
    const { modern, request } = session(t);
    assert.deepEqual((await modern('server/discover', {}, capabilities)).result.capabilities, { tools: {}, resources: {}, ...skills });
    const legacy = { tools: {}, ...(capabilities === apps && { resources: {} }) };
    assert.deepEqual((await request('initialize', { protocolVersion: '2025-11-25', capabilities })).result.capabilities, legacy);
    for (const older of ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']) assert.deepEqual((await request('server/discover', { _meta: meta(capabilities, older) })).result.capabilities, legacy, older);
    for (const method of ['skills/list', 'skills/get']) {
      assert.equal((await request(method, { uri })).error.code, -32601);
      assert.equal((await request(method, { uri, _meta: { progressToken: 1 } })).error.code, -32601);
    }
    assert.equal((await request('resources/read', { uri })).error.code, capabilities === apps ? -32002 : -32601);
    if (capabilities === apps) assert.deepEqual((await request('resources/list')).result.resources.map(r => r.uri), [viewer]);
  }
});

test('skill entries and resource discovery describe exactly the Markdown served', async t => {
  const { modern } = session(t);
  const list = (await modern('skills/list', { cursor: 'ignored' })).result, get = (await modern('skills/get', { uri })).result;
  for (const reply of [list, get]) {
    assert.equal(reply.resultType, 'complete'); assert.equal(reply.ttlMs, 0); assert.equal(reply.cacheScope, 'private');
    assert.equal(reply.nextCursor, undefined);
  }
  assert.deepEqual(list.skills, [get.skill]);
  const { contents } = (await modern('resources/read', { uri })).result, [{ text }] = contents;
  assert.deepEqual(contents, [{ uri, mimeType: 'text/markdown', text }]);
  const bytes = Buffer.from(text, 'utf8'), size = bytes.length, digest = 'sha256:' + createHash('sha256').update(bytes).digest('hex');
  assert.equal(text.includes('\r'), false);
  assert.ok(text.startsWith(/^---\n[\s\S]*?\n---\n/.exec(source)[0]));
  const frontmatter = parseFrontmatter(text);
  assert.deepEqual(get.skill, { uri, frontmatter, resources: [{ uri, size, digest }] });
  assert.equal(path.posix.basename(path.posix.dirname(get.skill.uri)), frontmatter.name);
  const resource = { uri, name, description: frontmatter.description, mimeType: 'text/markdown', size };
  for (const capabilities of [{}, apps]) {
    const { resources } = (await modern('resources/list', {}, capabilities)).result;
    assert.deepEqual(resources.filter(r => r.uri !== viewer), [resource]);
    assert.equal(resources.length, capabilities === apps ? 2 : 1);
    assert.deepEqual((await modern('resources/read', { uri }, capabilities)).result.contents, contents);
    assert.deepEqual((await modern('resources/templates/list', {}, capabilities)).result.resourceTemplates, []);
    for (const bad of ['skill://unknown/SKILL.md', undefined, 42, { uri }, `${uri}?x`, `${uri}/`, `${uri}#top`, `skill://${name}`, `skill://${name}/docs/agent-guide.md`, uri.toUpperCase()]) {
      for (const method of ['skills/get', 'resources/read']) assert.equal((await modern(method, { uri: bad }, capabilities)).error.code, -32602);
    }
  }
  assert.equal((await modern('resources/read', { uri: viewer })).error.code, -32602);
});

test('the standalone Markdown names real tools, CLI commands and versioned repository files', async t => {
  const { modern } = session(t), [{ text }] = (await modern('resources/read', { uri })).result.contents;
  assert.deepEqual(standaloneProblems(text), []);
  assert.ok(text.includes(`npm install --prefix . --no-save pixelbolt@${version}`));
  assert.doesNotMatch(text, /Run its CLI with Node/);
  assert.ok(text.includes(`# Pixelbolt pixel art\n\nThis copy of the skill came from Pixelbolt ${version}'s own MCP server`));
  assert.doesNotMatch(text, /In the Claude Code plugin|In the portable Pixelbolt Studio build|npx skills add|pixelbolt@latest/);
  const tools = (await modern('tools/list')).result.tools.map(tool => tool.name);
  for (const [tool] of text.matchAll(/\bpixel_\w+/g)) assert.ok(tools.includes(tool), tool);
  const help = cli(['help']);
  assert.equal(help.status, 0, help.stderr);
  const commands = new Set([...help.stdout.matchAll(/^  pixelbolt ([\w-]+)/gm)].map(match => match[1]));
  for (const [, release, command] of text.matchAll(/npx -y pixelbolt@([^\s`]+) ([^\s`]+)/g)) {
    assert.equal(release, version);
    assert.ok(command === '<command>' || commands.has(command), command);
  }
  // No supporting files come with it: every path it names is in the repository, under the address the intro gives.
  assert.ok(text.includes(`https://raw.githubusercontent.com/skulitom/Pixelbolt/v${version}/`));
  assert.ok(text.includes('`help craft "Recipe starters"`'));
  const starter = (await modern('tools/call', { name: 'pixel_help', arguments: { topic: 'craft', name: 'Recipe starters' } })).result;
  assert.ok(!starter.isError);
  const references = text + '\n' + starter.content[0].text;
  const files = new Set([...references.matchAll(/`((?:docs|examples)\/[\w.-]+|(?:[\w-]+\.)?schema\.json)`/g)].map(match => match[1]));
  assert.ok(files.size > 10);
  for (const file of files) await access(path.join(root, file));
  for (const [, link] of references.matchAll(/\]\(([^)\s]+)\)/g)) assert.ok(link.startsWith(`https://github.com/skulitom/Pixelbolt/blob/v${version}/`), link);
  assert.doesNotMatch(text, /if configured/);
});

// The mapping the served text opens with: each command it sends to a tool, and each help topic, does what it says.
test('every tool, option and help topic the intro maps a command to exists', async t => {
  const { modern } = session(t, { directory: await tempSkill(t) }), [{ text }] = (await modern('resources/read', { uri })).result.contents;
  const tools = new Map((await modern('tools/list')).result.tools.map(tool => [tool.name, Object.keys(tool.inputSchema.properties)]));
  for (const [command, tool] of [['compile', 'pixel_compile'], ['validate', 'pixel_validate'], ['inspect', 'pixel_inspect'], ['patch', 'pixel_patch'], ['render', 'pixel_render'], ['scene', 'pixel_scene'], ['import', 'pixel_import'], ['autotile', 'pixel_compile']]) {
    assert.ok(text.includes(`\`${command}\` is \`${tool}\``), command); assert.ok(tools.has(tool), tool);
  }
  for (const [tool, options] of [['pixel_compile', ['preset', 'source']], ['pixel_render', ['gif', 'sequence', 'project', 'revision']], ['pixel_help', ['topic', 'name', 'find']]]) for (const option of options) assert.ok(tools.get(tool).includes(option), `${tool} ${option}`);
  const help = async args => (await modern('tools/call', { name: 'pixel_help', arguments: args })).result;
  const autotile = JSON.parse(await readFile(path.join(root, 'examples', 'meadow.autotile.json'), 'utf8'));
  assert.notEqual((await modern('tools/call', { name: 'pixel_compile', arguments: { source: autotile } })).result.isError, true);
  for (const phrase of ['(`compile --preset <name>` is its `preset`)', '(its `gif` makes the GIF and its `sequence` the video frames)', '`autotile` is `pixel_compile` with the template as `source`',
    '`help <topic> "<section>"` is `pixel_help` with `topic` and `name` (`help quickstart` is `pixel_help` alone)', 'Send recipe JSON as `project`', 'come back in the replies of `pixel_render` and `pixel_inspect`',
    'with the `pixelbolt` launcher in a portable Pixelbolt Studio folder', "don't come with this copy"]) assert.ok(text.includes(phrase), phrase);
  assert.ok(text.includes('its topic `presets` with `find`') && text.includes('its topic `preset` with `name`'));
  for (const args of [{}, { topic: 'preset', name: 'examples/hero.poses.json' }, { topic: 'guide', name: 'cutout' }, { topic: 'craft', name: 'Characters' }, { topic: 'schema' }]) assert.notEqual((await help(args)).isError, true, JSON.stringify(args));
});

test('frontmatter preserves every plain string in the shipped header', () => {
  assert.deepEqual(parseFrontmatter(source), { name, description: /^description: (.+)$/m.exec(source)[1] });
  assert.deepEqual(parseFrontmatter('---\nname: café\nlicense: MIT\nhome-page: https://example.com/#art\n---\n'), {
    name: 'café', license: 'MIT', 'home-page': 'https://example.com/#art'
  });
});

test('frontmatter refuses ambiguous YAML and incomplete headers', () => {
  const refused = ['"quoted"', "'quoted'", '|', '>', '- item', '? key', ': value', ',item', '[one]', '{k: v}', '&anchor', '*alias',
    '!tag', '%directive', '@reserved', '`reserved', '# comment', 'word # comment', 'a: b', 'ends:', 'yes', 'y', 'N', 'OFF', 'True', 'false',
    'NULL', '~', '0', '42', '-3', '+0xA', '0o75', '0b01', '01_000', '.5', '1.2e3', '.NaN', '+.inf', '12:34:56', '2001-12-15', '<<', '=', 'trailing ', 'tab\t', 'a\ufeffb', 'a\u0007b', '-1:30', '2001-1-2T03:04'];
  for (const value of refused) assert.throws(() => parseFrontmatter(`---\nkey: ${value}\n---\n`), undefined, value);
  for (const field of ['key:', 'key:\n  nested: map', 'key:\n  - list', 'key: first\nkey: second', 'key: first\n  continuation']) {
    assert.throws(() => parseFrontmatter(`---\n${field}\n---\n`), undefined, field);
  }
  for (const field of ['on: v', '1: v', 'a b: v', 'key:\tv', 'true: v']) assert.throws(() => parseFrontmatter(`---\n${field}\n---\n`), undefined, field);
  for (const text of ['name: absent', '---\nname: unfinished\n', '---\nname: bad\n---suffix\n']) assert.throws(() => parseFrontmatter(text));
});

test('the server reads the skill lazily, normalizes CRLF and keeps the first copy', async t => {
  const skillFolder = await tempSkill(t), file = path.join(skillFolder, 'SKILL.md'), { modern } = session(t, { skillFolder });
  assert.ok((await modern('tools/list')).result.tools.length);
  const header = `---\nname: ${name}\ndescription: A café sprite\nlicense: MIT\ncommand: Run node bin/pixelbolt.js help\n---\n`;
  await writeFile(file, (header + '\n# Pixel art\n\n[Guide](../../docs/agent-guide.md#operations)\n').replaceAll('\n', '\r\n'));
  const { skills } = (await modern('skills/list')).result;
  await writeFile(file, 'broken');
  const [{ text }] = (await modern('resources/read', { uri })).result.contents;
  assert.ok(text.startsWith(header)); assert.ok(!text.includes('\r'));
  assert.ok(text.includes(`/blob/v${version}/docs/agent-guide.md#operations)`));
  assert.deepEqual(skills[0].frontmatter, parseFrontmatter(header));
});

for (const state of ['missing', 'malformed', 'misnamed', 'undescribed', 'disabled']) test(`a ${state} skill leaves the tools and viewer available`, async t => {
  const skillFolder = await tempSkill(t), file = path.join(skillFolder, 'SKILL.md');
  if (state !== 'missing') await writeFile(file, { malformed: source.replace(/^description: .+$/m, 'description: [wrong]'), misnamed: source.replace(/^name: .+$/m, 'name: other-skill'), undescribed: source.replace(/^description: .+\n/m, ''), disabled: source }[state]);
  const { modern } = session(t, { skillFolder, skill: state !== 'disabled' });
  assert.deepEqual((await modern('server/discover')).result.capabilities, { tools: {} });
  await writeFile(file, source); // An unsuccessful first read is final for this server, too.
  assert.ok((await modern('tools/list')).result.tools.some(tool => tool.name === 'pixel_compile'));
  assert.deepEqual((await modern('server/discover', {}, apps)).result.capabilities, { tools: {}, resources: {} });
  assert.deepEqual((await modern('resources/list', {}, apps)).result.resources.map(r => r.uri), [viewer]);
  assert.equal((await modern('resources/list')).error.code, -32601);
  for (const method of ['skills/list', 'skills/get']) assert.equal((await modern(method, { uri }, skills)).error.code, -32601);
});

test('the three plugins launch with --no-skill and the real CLI accepts the flag alone', async () => {
  for (const file of ['.claude-plugin/plugin.json', 'mcp.json', 'gemini-extension.json']) {
    const { args } = JSON.parse(await readFile(path.join(root, file), 'utf8')).mcpServers.pixelbolt;
    assert.ok(args.includes('--no-skill'), file);
  }
  const requests = ['server/discover', 'skills/list'].map((method, id) => JSON.stringify({ jsonrpc: '2.0', id, method, params: { _meta: meta(skills) } }));
  const run = cli(['mcp', '--no-skill'], requests.join('\n') + '\n');
  assert.equal(run.status, 0, run.stderr);
  const [discover, list] = run.stdout.trim().split('\n').map(line => JSON.parse(line));
  assert.deepEqual(discover.result.capabilities, { tools: {} });
  assert.equal(list.error.code, -32601);
  assert.match(cli(['mcp', '--help']).stdout, /\[--no-skill\]/);
  for (const args of [['--no-skill', 'true'], ['--no-skill=false']]) assert.equal(cli(['mcp', ...args]).status, 1);
});
