// Compare the published options with the live CLI and MCP, including defaults a client can observe.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { mcpRequests, rejectedPreview, runCLI } from './check-cli.mjs';
import { previewSource } from './verify-docs.mjs';
import { TOOL_TIME_LIMIT } from '../src/mcp.js';
import { STUDIO_PORT } from '../src/server.js';
import { createRevisionStore } from '../src/revisions.js';

const dir = await mkdtemp(path.join(await realpath(os.tmpdir()), 'pixelbolt-option-reference-'));
const scene = { format: 'pixelforge-scene', version: 1, name: 'clock', width: 2, height: 2,
  assets: { dot: { version: 1, name: 'dot', width: 1, height: 1, palette: { k: '#123' },
    frames: [{ name: 'one', ops: [{ op: 'pixel', x: 0, y: 0, color: 'k' }] }] } },
  instances: [{ asset: 'dot', at: [0, 0] }] };
const call = (name, args) => ({ method: 'tools/call', params: { name, arguments: args } });

function checkDescriptions(tools) {
  const missing = [];
  function visit(schema, at) {
    for (const [key, child] of Object.entries(schema.properties ?? {})) {
      const field = at + '.' + key;
      if (!child.description?.trim()) missing.push(field);
      visit(child, field);
    }
    if (schema.items) visit(schema.items, at + '[]');
    if (typeof schema.additionalProperties === 'object') visit(schema.additionalProperties, at + '.*');
    for (const child of schema.oneOf ?? []) visit(child, at);
  }
  for (const tool of tools) visit(tool.inputSchema, tool.name);
  assert.deepEqual(missing, [], 'Describe the following named options in tools/list');
}

// The CLI keeps its option declarations as literal data in the executable. Parse that small grammar
// and fail on new syntax so an unrecognized declaration cannot disappear from the coverage count.
function cliDeclarations(source) {
  function read(pattern) {
    const literal = source.match(pattern)?.[1];
    assert.ok(literal, 'missing CLI declaration ' + pattern);
    return JSON.parse(literal.replaceAll("'", '"').replace(/([{,]\s*)([a-z][a-zA-Z]*):/g, '$1"$2":'));
  }
  return { options: read(/const OPTIONS = (\{[\s\S]*?\n\});/), flags: new Set(read(/const FLAGS = new Set\((\[[^;]+\])\);/)),
    lists: read(/const LIST_OPTIONS = (\{[^;]+\});/) };
}

function schemaType(schema) {
  if (schema.oneOf) return schema.oneOf.map(schemaType).join(' or ');
  if (schema.enum) return schema.enum.join(', ');
  return [schema.type ?? 'any'].flat().map(type => {
    if (type === 'object' && schema.additionalProperties && typeof schema.additionalProperties === 'object') {
      return 'map of ' + schemaType(schema.additionalProperties);
    }
    if (type === 'array') {
      let items = '';
      const { minItems: min, maxItems: max } = schema;
      if (min !== undefined && min === max) items = ' (' + min + ' items)';
      else if (min !== undefined && max !== undefined) items = ' (' + min + '–' + max + ' items)';
      else if (min !== undefined) items = ' (≥' + min + ' items)';
      else if (max !== undefined) items = ' (≤' + max + ' items)';
      return 'array of ' + (schema.items ? schemaType(schema.items) : 'any') + items;
    }
    if (type !== 'integer' && type !== 'number') return type;
    const { minimum: min, maximum: max, exclusiveMinimum } = schema;
    if (min !== undefined && max !== undefined) return type + ' (' + min + '–' + max + ')';
    if (min !== undefined) return type + ' (≥' + min + ')';
    if (exclusiveMinimum !== undefined) return type + ' (>' + exclusiveMinimum + (max !== undefined ? ', ≤' + max : '') + ')';
    if (max !== undefined) return type + ' (≤' + max + ')';
    return type;
  }).join(' or ');
}

function toolFields(tools) {
  const fields = new Map();
  function visit(schema, at) {
    for (const [name, child] of Object.entries(schema.properties ?? {})) {
      const key = at + '.' + name;
      assert.ok(!fields.has(key), 'duplicate tool field ' + key);
      fields.set(key, { schema: child, type: (schema.required?.includes(name) ? 'required ' : '') + schemaType(child) });
      visit(child, key);
    }
    if (schema.items) visit(schema.items, at + '[]');
    if (schema.additionalProperties && typeof schema.additionalProperties === 'object') visit(schema.additionalProperties, at + '.*');
    for (const choice of schema.oneOf ?? []) visit(choice, at);
  }
  for (const tool of tools) visit(tool.inputSchema, tool.name);
  return fields;
}

function documentedSections(guide) {
  const reference = guide.match(/^## Option reference\n([\s\S]*?)(?=^## |(?![\s\S]))/m)?.[1];
  assert.ok(reference, 'missing Option reference in the authoring guide');
  const sections = reference.split(/^### /m);
  const noSwitches = sections.shift().match(/The (.+) commands have no command-specific switches\./)?.[1];
  assert.ok(noSwitches, 'list the commands without switches');
  return { bare: [...noSwitches.matchAll(/`([a-z-]+)`/g)].map(match => match[1]),
    sections: sections.map(text => {
      const title = text.slice(0, text.indexOf('\n'));
      const [, command, tool] = text.match(/^Shell `([a-z-]+)`(?: · MCP `(pixel_[a-z]+)`)?$/m) ?? [];
      assert.ok(command, title + ' needs a command');
      const rows = text.trimEnd().split('\n').filter(line => line.startsWith('| ')).slice(1);
      assert.ok(rows.length, title + ' needs option rows');
      return { title, command, tool, rows, text: '### ' + text.trimEnd() };
    }) };
}

function agreement(cli, tools, reference) {
  const pending = toolFields(tools), seen = new Set(reference.bare);
  let count = 0, defaults = 0;
  for (const command of reference.bare) assert.deepEqual(cli.options[command], [], command + ' has no switches');
  for (const { title, command, tool, rows } of reference.sections) {
    assert.ok(!seen.has(command) && cli.options[command], title + ' command');
    seen.add(command);
    const switches = new Set(cli.options[command]);
    for (const line of rows) {
      const cells = line.slice(2, -2).split(' | ');
      assert.equal(cells.length, 5, line);
      const [shell, operand, field, type, omission] = cells;
      const flag = shell.match(/^`--([a-z][a-z0-9-]*)`$/)?.[1];
      const member = field.match(/^`([\w.[\]*]+)`$/)?.[1];
      assert.ok(flag || member, line);
      assert.ok(omission.trim(), title + ' missing omission behavior');
      if (flag) {
        const at = command + ' --' + flag;
        assert.ok(switches.delete(flag), at + ' duplicated or unknown');
        assert.equal(operand === 'flag', cli.flags.has(flag), at + ' presence flag');
        const list = Object.hasOwn(cli.lists, flag) && (cli.lists[flag]?.includes(command) ?? true);
        assert.equal(operand.endsWith(' list'), list, at + ' list operand');
      } else assert.deepEqual([shell, operand], ['—', '—'], line);
      if (member) {
        const at = tool + '.' + member, actual = pending.get(at);
        assert.ok(actual, at + ' duplicated or unknown');
        pending.delete(at);
        assert.equal(type, actual.type, at + ' JSON type');
        if (flag) {
          const camel = flag.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
          const mapped = command === 'sequence' ? 'sequence.' + camel : flag === 'gif-scale' ? 'gif.scale' : camel;
          assert.equal(member, mapped, command + ' --' + flag + ' tool binding');
          if (operand === 'integer' || operand === 'milliseconds') assert.equal(actual.schema.type, 'integer', at);
          if (operand === 'number') assert.equal(actual.schema.type, 'number', at);
          if (operand === 'flag' && member !== 'gif') assert.equal(actual.schema.type, 'boolean', at);
        }
        const literal = omission.match(/^`([^`]+)`/);
        assert.deepEqual(actual.schema.default, literal ? JSON.parse(literal[1]) : undefined, at + ' default');
        if (literal) defaults++;
      } else assert.deepEqual([field, type], ['—', '—'], line);
      count++;
    }
    assert.deepEqual([...switches], [], command + ' undocumented CLI options');
  }
  assert.deepEqual([...seen].sort(), Object.keys(cli.options).sort(), 'document every command');
  assert.deepEqual([...pending.keys()], [], 'undocumented tool fields');
  return { count, defaults };
}

async function optionReference(tools) {
  const [bin, guide] = await Promise.all(['../bin/pixelbolt.js', '../docs/agent-guide.md'].map(file => readFile(new URL(file, import.meta.url), 'utf8')));
  const cli = cliDeclarations(bin), reference = documentedSections(guide), result = agreement(cli, tools, reference);
  const topics = mcpRequests(reference.sections.map(({ title }) => call('pixel_help', { topic: 'guide', name: title })), dir);
  for (const [i, { title, text }] of reference.sections.entries()) {
    const help = runCLI(['help', 'guide', title], dir);
    assert.equal(help.status, 0, help.stderr);
    const topic = topics[i].result;
    assert.ok(!topic.isError, topic.content[0].text);
    for (const published of [help.stdout, topic.content[0].text]) {
      assert.ok(Buffer.byteLength(published) < 12 * 1024, title + ' help size');
      assert.ok(published.replaceAll('\r\n', '\n').trimEnd().endsWith(text), title + ' help differs from guide');
    }
  }
  commandHelp(cli);
  return { ...result, reference };
}

function commandHelp(cli) {
  const usage = runCLI(['help'], dir).stdout;
  const commands = new Set([...usage.matchAll(/^  pixelbolt ([a-z][a-z-]*)\b/gm)].map(match => match[1]));
  commands.delete('help');
  assert.deepEqual([...commands].sort(), Object.keys(cli.options).sort(), 'global help and OPTIONS');
  const unknown = [];
  for (const command of commands) {
    const reply = runCLI([command, '--help'], dir);
    assert.equal(reply.status, 0, reply.stderr);
    const supported = cli.options[command];
    const flags = new Set([...reply.stdout.matchAll(/--([a-z][a-z0-9-]*)/g)].map(match => match[1]));
    for (const flag of supported) assert.ok(flags.has(flag), command + ' help lacks --' + flag);
    for (const match of reply.stdout.matchAll(/--([a-z][a-z0-9-]*)/g)) {
      const flag = match[1];
      const preceding = reply.stdout.slice(0, match.index).match(/\b([a-z][a-z-]*) $/)?.[1];
      const owner = commands.has(preceding) ? preceding : command;
      if (flag === 'help' || cli.options[owner].includes(flag)) continue;
      if (command === 'version' && flag === 'version') {
        const alias = runCLI(['--version'], dir), named = runCLI(['version'], dir);
        assert.equal(alias.status, 0, alias.stderr);
        assert.equal(alias.stdout, named.stdout);
      } else {
        unknown.push(command + ' help offers ' + owner + ' --' + flag);
      }
    }
    assert.equal(reply.stdout.includes('--force allows overwriting'), supported.includes('force'), command + ' force guidance');
    assert.match(reply.stdout, /pixelbolt help guide "Option reference"/);
  }
  assert.deepEqual(unknown, [], 'qualify an option that belongs to a different command');
}

// Run each numeric or coordinate operand in the context that consumes it. One accepted value guards
// against mistaking an unrelated missing input or output error for validation of the option.
async function shellOperands(reference) {
  const samples = {
    integer: ['1', '1.5'], number: ['1.5', 'letters'], milliseconds: ['40', '0.5'], seconds: ['2', 'letters'],
    rate: ['25', 'letters'], WxH: ['2x2', '2xnone'], 'x,y': ['0,0', '0,'], 'x,y,w,h': ['0,0,1,1', '0,,1,1']
  };
  await writeFile(path.join(dir, 'walk.json'), await readFile(new URL('../examples/sprite-walk.poses.json', import.meta.url)));
  const plans = {
    validate: () => ['dot.json'],
    inspect: flag => ['speed', 'ground'].includes(flag) ? ['walk.json', '--motion', 'walk']
      : ['dot.json', ...(flag === 'every' ? ['--animation', 'default'] : [])],
    render: (flag, out) => [...(['size', 'frames'].includes(flag) ? ['--preset', 'coin'] : ['dot.json']), '--out', out],
    gif: (flag, out) => [flag === 'fps' ? 'animated.json' : 'dot.json', '--out', out + '.gif'],
    'gif-frames': (flag, out) => ['numbered', '--out', out + '.gif', ...(flag === 'fps' ? [] : ['--fps', '25'])],
    pack: (flag, out) => ['numbered', '--out', out],
    still: (flag, out) => ['dot.json', '--out', out + '.png'],
    sequence: (flag, out) => ['dot.json', '--out', out, ...(flag === 'fps' ? [] : ['--fps', '25'])],
    preview: () => ['dot.json'], mcp: () => [],
    compile: (flag, out) => ['--preset', 'coin', '--out', out + '.json'],
    scene: (flag, out) => ['animated.json', '--image', out + '.png'],
    import: (flag, out) => ['numbered/dot-default_0001.png', '--out', out + '.json', ...(flag === 'frame' ? [] : ['colors', 'pitch'].includes(flag) ? ['--pixelize', ...(flag === 'pitch' ? [] : ['--pitch', '1'])] : ['--frame', '6x5'])]
  };
  let count = 0;
  for (const { command, rows } of reference.sections) {
    for (const row of rows) {
      const [switchCell, type] = row.slice(2, -2).split(' | ');
      if (!Object.hasOwn(samples, type)) continue;
      const flag = switchCell.slice(3, -1);
      const [sample, invalid] = samples[type], value = command === 'preview' ? '0' : command === 'import' && flag === 'frame' ? '6x5'
        : command === 'import' && flag === 'padding' ? '0' : command === 'import' && flag === 'colors' ? '2' : flag === 'offset' && command === 'inspect' ? '0' : sample;
      for (const [valid, operand] of [[true, value], [false, invalid]]) {
        const args = [command, ...plans[command](flag, [command, flag, valid].join('-')), '--' + flag, operand];
        if (command === 'preview' && valid) {
          const loaded = await previewSource(args, dir);
          assert.equal(loaded.name, 'dot');
          continue;
        }
        const reply = command === 'preview' ? await rejectedPreview(args, dir) : runCLI(args, dir);
        if (valid) assert.equal(reply.status, 0, args.join(' ') + ' ' + reply.stderr);
        else {
          assert.equal(reply.status, 1, args.join(' ') + ' should reject ' + operand);
          const problem = JSON.parse(reply.stderr);
          const detail = (problem.path + ' ' + problem.error).toLowerCase().replaceAll('-', '');
          assert.ok(detail.includes(flag.replaceAll('-', '')), args.join(' ') + ': ' + problem.error);
        }
      }
      count++;
    }
  }
  return count;
}

async function cliDefaults(reference) {
  function omission(command, flag) {
    const group = reference.sections.find(section => section.command === command);
    const row = group.rows.find(line => line.startsWith('| `--' + flag + '` |'));
    assert.ok(row, command + ' --' + flag);
    return row.slice(2, -2).split(' | ').at(-1);
  }
  const rate = omission('gif', 'fps').match(/^`(\d+)` for a scene\./)[1];
  const duration = cliJSON(['gif', 'animated.json', '--fps', rate, '--out', 'explicit-clock.gif']);
  assert.equal(duration.fps.label ?? duration.fps, rate);
  const bytes = file => readFile(path.join(dir, file));
  assert.deepEqual(await bytes('clock.gif'), await bytes('explicit-clock.gif'));
  cliJSON(['gif', 'dot.json', '--out', 'explicit-dot.gif', '--scale', omission('gif', 'scale')]);
  assert.deepEqual(await bytes('dot.gif'), await bytes('explicit-dot.gif'));
  const loop = omission('gif-frames', 'loops');
  const folder = ['gif-frames', 'numbered', '--fps', '25'];
  const automatic = cliJSON([...folder, '--out', 'auto-loop.gif']);
  const supplied = cliJSON([...folder, '--out', 'explicit-loop.gif', '--loops', loop]);
  assert.equal(automatic.loops, Number(loop));
  assert.equal(supplied.loops, automatic.loops);
  assert.deepEqual(await bytes('auto-loop.gif'), await bytes('explicit-loop.gif'));

  const serverRoot = await mkdtemp(path.join(dir, 'server-'));
  await writeFile(path.join(serverRoot, 'input.png'), await readFile(path.join(dir, 'auto.png')));
  const [imported] = mcpRequests([call('pixel_import', { path: 'input.png' })], serverRoot, []);
  assert.ok(!imported.result.isError, imported.result.content[0].text);
  const saved = JSON.parse(imported.result.content[0].text);
  const store = createRevisionStore(path.join(serverRoot, omission('mcp', 'out')));
  assert.equal((await store.read(saved.revision)).name, saved.name);
  assert.equal(Number(omission('mcp', 'time-limit')) * 1000, TOOL_TIME_LIMIT);
  assert.equal(Number(omission('preview', 'port').match(/^Try (\d+),/)[1]), STUDIO_PORT);
}

function cliJSON(args) {
  const reply = runCLI(args, dir);
  assert.equal(reply.status, 0, args.join(' ') + '\n' + reply.stderr);
  return JSON.parse(reply.stdout);
}

function toolPair(name, omitted, supplied) {
  return mcpRequests([omitted, supplied].map(args => call(name, args)), dir).map(reply => {
    assert.ok(!reply.error && !reply.result.isError, JSON.stringify(reply.error ?? reply.result.content[0]));
    const { content } = reply.result;
    return { info: JSON.parse(content[0].text), images: content.slice(1).map(part => part.data) };
  });
}

async function observedDefaults(tools) {
  // Send the defaults advertised to a real client. A matching edit to the guide and the schema must
  // still agree with the behavior of an omitted option. Exercise conditional defaults in their own mode.
  const fields = toolFields(tools);
  function defaultsAt(group) {
    const prefix = group + '.', values = {};
    for (const [key, { schema }] of fields) {
      if (!key.startsWith(prefix) || !Object.hasOwn(schema, 'default')) continue;
      const name = key.slice(prefix.length);
      if (!name.includes('.')) values[name] = schema.default;
    }
    return values;
  }
  const project = { ...scene.assets.dot, width: 2, height: 2, frames: [
    { name: 'one', duration: 80, ops: [{ op: 'pixel', x: 0, y: 1, color: 'k' }] },
    { name: 'two', from: 'one', duration: 40, ops: [{ op: 'pixel', x: 1, y: 0, color: 'k' }] }
  ] };
  const source = { format: 'pixelforge-stack', version: 1, name: 'matrix', palette: { k: '#123' }, slices: [['.']],
    paths: { digit: { colors: 'k', nodes: [{ name: 'base', radius: 1, at: [0, 0, 1] }, { name: 'tip', radius: 0, at: [0, 0, 5] }] } }, poses: { open: {} } };
  const put = (file, data) => writeFile(path.join(dir, file), JSON.stringify(data));
  const bytes = (...parts) => readFile(path.join(dir, ...parts));
  await put('dot.json', project);
  await put('matrix.json', source);

  // The CLI fills the cache only in an existing output folder. Both MCP calls then see the same facts.
  await mkdir(path.join(dir, 'output'), { recursive: true });
  const catalog = cliJSON(['presets']);
  assert.equal(typeof catalog.presets.coin, 'string', 'the default CLI listing describes each preset in one line');
  const [short, explicit] = toolPair('pixel_help', { topic: 'presets' }, { topic: 'presets', ...defaultsAt('pixel_help') });
  assert.deepEqual(short.info, catalog);
  assert.deepEqual(short, explicit);
  const base = { project, scale: 1 };
  const [inspect, styled] = toolPair('pixel_inspect', base, { ...base, ...defaultsAt('pixel_inspect') });
  assert.deepEqual(inspect, styled);
  cliJSON(['inspect', 'dot.json', '--scale', '1', '--out', 'cells.png']);
  assert.equal((await bytes('cells.png')).toString('base64'), inspect.images[0]);

  const poseSheet = { poses: ['open'], headings: [0], focus: 'digit' };
  const [pose, focused] = toolPair('pixel_inspect', { source, poseSheet, scale: 1 },
    { source, poseSheet: { ...poseSheet, ...defaultsAt('pixel_inspect.poseSheet') }, scale: 1 });
  assert.deepEqual(pose, focused);
  const posed = cliJSON(['inspect', 'matrix.json', '--pose-sheet', JSON.stringify(poseSheet), '--scale', '1', '--out', 'pose.png']);
  assert.deepEqual([posed.width, posed.height], [64, 64]);
  assert.equal((await bytes('pose.png')).toString('base64'), pose.images[0]);

  const [compiled, baked] = toolPair('pixel_compile', { source }, { source, ...defaultsAt('pixel_compile') });
  assert.deepEqual(compiled, baked);
  const painting = { paint: 'frames[one]', value: [{ x: 0, y: 0, color: 'k' }] };
  const [patch, inherited] = toolPair('pixel_patch', { project, changes: [painting] },
    { project, changes: [{ ...painting, ...defaultsAt('pixel_patch.changes[]') }] });
  assert.equal(patch.info.revision, inherited.info.revision);
  assert.deepEqual(patch.info.frames, inherited.info.frames);
  assert.deepEqual(patch.info.frames.changed.map(change => change.frame), ['one', 'two']);
  await put('stroke.json', [painting]);
  const applied = cliJSON(['patch', 'dot.json', '--changes', 'stroke.json', '--out', 'painted.json']);
  assert.deepEqual(applied.frames, patch.info.frames);

  const sequence = { fps: 25, size: '6x5' };
  const [render, configured] = toolPair('pixel_render', { project, gif: {}, sequence, saveAs: { sheet: 'auto.png' } },
    { project, ...defaultsAt('pixel_render'), gif: defaultsAt('pixel_render.gif'),
      sequence: { ...sequence, ...defaultsAt('pixel_render.sequence') }, saveAs: { sheet: 'explicit.png' } });
  for (const key of ['files', 'revision', 'gifs', 'sequence', 'share']) assert.deepEqual(render.info[key], configured.info[key], key);
  assert.deepEqual(render.images, configured.images);
  assert.deepEqual(await bytes('auto.png'), await bytes('explicit.png'));
  const [refused] = mcpRequests([call('pixel_render', { project, saveAs: { sheet: 'explicit.png' },
    overwrite: fields.get('pixel_render.overwrite').schema.default })], dir);
  assert.equal(refused.result.isError, true, 'default overwrite must refuse an existing copy');
  assert.match(refused.result.content[0].text, /explicit\.png/);
  const renderFile = (file, result) => readFile(path.join(result.info.directory, file));
  const files = ['gifs/default.gif', 'sequence/sequence.json', 'sequence/dot-default_0001.png', 'sequence/dot-default_0003.png'];
  for (const file of files) assert.deepEqual(await renderFile(file, render), await renderFile(file, configured), file);
  cliJSON(['gif', 'dot.json', '--out', 'dot.gif']);
  assert.deepEqual(await bytes('dot.gif'), await renderFile(files[0], render));
  cliJSON(['sequence', 'dot.json', '--fps', '25', '--size', '6x5', '--out', 'numbered']);
  for (const file of files.slice(1)) assert.deepEqual(await bytes('numbered', path.basename(file)), await renderFile(file, render), file);

  const animated = { ...scene, width: 3, height: 3, duration: 120, assets: { dot: project },
    lighting: { ambient: 0.25, bands: 4, scope: 'all', lights: [] } };
  const [view, defaults] = toolPair('pixel_scene', { scene: animated, scale: 1, gif: {} }, { scene: animated, scale: 1,
    ...defaultsAt('pixel_scene'), gif: defaultsAt('pixel_scene.gif') });
  assert.deepEqual(view.images, defaults.images);
  assert.deepEqual(await readFile(view.info.gif.file), await readFile(defaults.info.gif.file));
  assert.equal(view.info.gif.fps, '25');
  assert.ok(!view.info.bundle && !defaults.info.bundle);
  await put('animated.json', animated);
  cliJSON(['gif', 'animated.json', '--out', 'clock.gif']);
  assert.deepEqual(await bytes('clock.gif'), await readFile(view.info.gif.file));
}

async function sceneTime() {
  await writeFile(path.join(dir, 'scene.json'), JSON.stringify(scene));
  const times = [undefined, 0, 0.5, -1, 60000, 60001];
  const [listing, ...calls] = mcpRequests([{ method: 'tools/list', params: {} }, ...times.map(time =>
    call('pixel_scene', { scene, time, scale: 1 }))], dir);
  checkDescriptions(listing.result.tools);
  const declared = listing.result.tools.find(tool => tool.name === 'pixel_scene').inputSchema.properties.time;
  assert.equal(declared.type, 'integer');
  assert.equal(declared.minimum, 0);
  assert.equal(declared.maximum, undefined, 'scene time has no upper limit at 60,000 ms');
  assert.equal(declared.default, 0);
  const help = runCLI(['scene', '--help'], dir);
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /--time whole milliseconds \(0 by default\)/);
  const guide = runCLI(['help', 'guide', 'Sources, scenes and imports'], dir);
  assert.equal(guide.status, 0, guide.stderr);
  assert.match(guide.stdout, /nonnegative whole milliseconds from the start\. It defaults to 0/);
  for (const [i, time] of times.entries()) {
    const file = 'frame-' + i + '.png', args = ['scene', 'scene.json', '--image', file, '--scale', '1'];
    if (time !== undefined) args.push('--time', String(time));
    const cli = runCLI(args, dir), reply = calls[i].result;
    if (time !== undefined && (!Number.isInteger(time) || time < 0)) {
      assert.equal(cli.status, 1);
      assert.match(JSON.parse(cli.stderr).error, /time/);
      assert.equal(reply.isError, true);
      assert.match(reply.content[0].text, /time/);
    } else {
      assert.equal(cli.status, 0, cli.stderr);
      assert.ok(!reply.isError, reply.content[0].text);
      assert.equal(JSON.parse(cli.stdout).time, time ?? 0);
      assert.equal(JSON.parse(reply.content[0].text).time, time ?? 0);
      assert.deepEqual(await readFile(path.join(dir, file)), Buffer.from(reply.content.find(item => item.type === 'image').data, 'base64'));
    }
  }
  return listing.result.tools;
}

try {
  const tools = await sceneTime();
  const { count, defaults, reference } = await optionReference(tools);
  await observedDefaults(tools);
  await cliDefaults(reference);
  const operands = await shellOperands(reference);
  console.log(count + ' option rows agree across CLI, MCP, guide and help, including ' + defaults + ' tool defaults.');
  console.log(operands + ' numeric and coordinate shell options accepted valid values and rejected invalid ones.');
} finally { await rm(dir, { recursive: true, force: true }); }
