// Execute the fenced shell walkthroughs, cutout tutorial, quick-start command templates, inline help commands and
// literal MCP calls against this checkout. Each call starts in a fresh folder with its inputs.
// Run one guide with `node scripts/verify-docs.mjs docs/agent-quick-start.md` or omit it for all.
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { copyFile, cp, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createBundle } from '../src/export.js';
import { BLOB_MASKS } from '../src/autotile.js';
import { decodePNG } from '../src/import.js';
import { HELP_TOPICS, isSchema } from '../src/help.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const cli = path.join(root, 'bin/pixelbolt.js');
export async function previewSource(args, cwd, route = '/project.json') {
  const child = spawn(process.execPath, [cli, ...args], { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
  const closed = once(child, 'close');
  let errors = '';
  child.stderr.on('data', chunk => { errors += chunk; });
  try {
    for await (const line of createInterface({ input: child.stdout })) {
      const address = /^Pixelbolt studio: (http:\/\/127\.0\.0\.1:\d+)$/.exec(line);
      if (address) {
        const response = await fetch(address[1] + route);
        assert.equal(response.status, 200);
        return await response.json();
      }
    }
    throw new Error(`preview failed to start: ${errors}`);
  } finally {
    child.kill();
    await closed;
  }
}

const outputFlags = ['--out', '--image', '--preview', '--metadata', '--sheet'];

// These examples invoke other applications or a separate repository workflow. A new shell
// command must run or match an explicit entry here. Report each exclusion with its location.
const skips = [
  [/^inspect --region$/, 'option reference without a recipe or coordinates'],
  [/^git clone |^cd Pixelbolt$/, 'setup for a checkout, which the runner already has'],
  [/^(?:claude plugin install|codex plugin (?:add|marketplace add)) /, 'installs into an external client'],
  [/^npm (?:test|run demo)$/, 'repository maintenance command'],
  [/^(?:gh |node scripts\/(?:build|verify)-(?:studio|mcpb)\.mjs\b|npx --yes @anthropic-ai\/mcpb@)/, 'packaging or release workflow'],
  [/^(?:node bin\/pixelbolt\.js|pixelbolt) preview\b.* --open\b/, 'opens the user’s default browser; Studio QA exercises the browser separately']
];

// Supply the shore asset named by the workflow's tilemap placement. A one-pixel tile
// makes the rendered image readable cell by cell. Pink exposes a disconnected shore.
function workflowTilemap(text) {
  const sample = /^### Tilemaps\n[\s\S]*?^```json\n([\s\S]+?)\n```/m.exec(text);
  assert.ok(sample, 'missing workflow tilemap placement');
  const placement = JSON.parse(sample[1]);
  const palette = { w: '#0000ff', s: '#ffff00', x: '#ff00ff' };
  const frames = [['water-a0', 'w'], ['water-b0', 'w'], ['sand', 's'], ['isolated', 'x']].map(([name, color]) => ({
    name, ops: [{ op: 'pixel', x: 0, y: 0, color }]
  }));
  const animations = Object.fromEntries(BLOB_MASKS.map(mask => ['shore-' + mask, { frames: [mask ? 'sand' : 'isolated'] }]));
  const shore = { version: 1, name: 'shore', width: 1, height: 1, palette, frames, animations };
  const scene = { format: 'pixelforge-scene', version: 1, name: 'shore-map', width: 4, height: 3, assets: { shore }, instances: [placement] };
  return { line: text.slice(0, sample.index).split('\n').length, tool: 'pixel_scene', command: 'pixel_scene (Tilemaps placement)',
    args: { scene, scale: 1 }, check: checkTilemap };
}

function checkTilemap(parts, answer) {
  assert.deepEqual(JSON.parse(answer).tilemaps, [{ name: 'ground', tiles: 12 }]);
  const png = parts.find(part => part.type === 'image');
  assert.ok(png, 'the scene must return its preview');
  const { width, height, data } = decodePNG(Buffer.from(png.data, 'base64'));
  assert.deepEqual([width, height], [4, 3]);
  const rows = ['wwss', 'wsss', 'wwss'];
  for (const [y, row] of rows.entries()) {
    for (let x = 0; x < width; x++) {
      const offset = 4 * (y * width + x);
      const expected = row[x] === 'w' ? [0, 0, 255, 255] : [255, 255, 0, 255];
      assert.deepEqual([...data.subarray(offset, offset + 4)], expected, 'shore map at ' + [x, y]);
    }
  }
}

// The README supplies a project placeholder and an optional frame rate. One extra clipped
// operation makes both the location list and its omission count observable in the same reply.
function readmeValidation(line) {
  const spans = [...line.matchAll(/`([^`]+)`/g)].map(match => match[1]);
  const [tool, projectTemplate] = spans;
  const fps = spans.find(span => span.startsWith('"fps"'));
  const ops = Array.from({ length: 17 }, (_, i) => ({ op: 'pixel', x: i + 1, y: 0, color: '#fff' }));
  const project = { version: 1, name: 'clipped', width: 1, height: 1, frames: [{ name: 'still', duration: 50, ops }] };
  const args = { ...JSON.parse(projectTemplate.replace('...', JSON.stringify(project))), ...JSON.parse('{' + fps + '}') };
  return { tool, args, command: tool + ' ' + projectTemplate + ' with ' + fps, check(_parts, answer) {
    const report = JSON.parse(answer);
    assert.equal(report.ok, true);
    assert.match(report.revision, /^[0-9a-f]{12}$/);
    assert.deepEqual(report.clipping, ops.slice(0, 16).map((_, i) => ({ path: 'project.frames[0].ops[' + i + ']', pixels: 1 })));
    assert.equal(report.clippingOmitted, ops.length - report.clipping.length);
    assert.deepEqual(report.frameGrid.offGrid, [{ frame: 'still', duration: 50, videoFrames: 1.5 }]);
    assert.match(line, /first 16\b/i, 'give the clipping limit in the tool reference');
    assert.ok(line.includes('clippingOmitted'), 'name the field that counts omitted locations');
  } };
}

function examples(page, text) {
  const found = [];
  let fence = null, start = 0, section;
  for (const [i, line] of text.split(/\r?\n/).entries()) {
    if (/^```/.test(line)) {
      fence = fence === null ? line.slice(3).trim() : null;
      start = i;
    } else if (['sh', 'bash', 'shell', 'console'].includes(fence) && line.trim() && !line.trimStart().startsWith('#')) {
      found.push({ line: i + 1, block: start, command: line.trim() });
    } else if (fence === null) {
      if (line.startsWith('## ')) section = line.slice(3).trim();
      if (page === 'README.md' && line.startsWith('- **`pixel_validate`**')) {
        found.push({ line: i + 1, ...readmeValidation(line) });
      }
      // These guides show MCP arguments in consecutive code spans, e.g. pixel_help with
      // topic "wave" and name "all". Run the printed combination and check its promised format.
      const helpCalls = /`pixel_help` (?:topic `([\w-]+)`|with `topic: "([\w-]+)"`)(?: and `(name|find)(?:: "([^"]+)")?`)?/g;
      for (const match of line.matchAll(helpCalls)) {
        const [, bare, quoted, key, value] = match;
        const args = { topic: bare ?? quoted };
        if (key) args[key] = value ?? (key === 'find' ? 'torch' : 'Rules');
        const promise = line.slice(match.index + match[0].length);
        const fullSchema = /^ returns (?:their|the) (?:JSON )?schema\b/.test(promise);
        found.push({ line: i + 1, tool: 'pixel_help', command: match[0], args, fullSchema });
        if (fullSchema && /Omit `name` for an outline|The topic alone gives an outline/.test(promise)) {
          found.push({ line: i + 1, tool: 'pixel_help', command: 'pixel_help topic ' + args.topic, args: { topic: args.topic }, outline: true });
        }
      }
      for (const [, span] of line.matchAll(/`([^`]+)`/g)) {
        const help = /^(?:pixelbolt |node bin\/pixelbolt\.js |npx -y pixelbolt@\S+ )?help(?: |$)/.test(span);
        const tool = /^(pixel_\w+) (\{.*\})$/.exec(span);
        const quick = page === 'docs/agent-quick-start.md' && /^(?:pixelbolt presets$|<command> --help|(?:pixelbolt |node bin\/pixelbolt\.js )?(?:validate|inspect|patch|render|gif|sequence|compile|autotile|scene|import|presets) )/.test(span);
        const patchGuide = ['README.md', 'docs/agent-quick-start.md', 'llms.txt'].includes(page)
          && /^(?:node bin\/pixelbolt\.js )?patch \S+ --changes /.test(span);
        const publicIndex = page === 'llms.txt' && span.startsWith('node bin/pixelbolt.js ');
        const sweep = /^(?:pixelbolt )?inspect (\S+) --rotate /.exec(span);
        const craftScene = page === 'docs/agent-craft.md' && section === 'Tiles and scenes'
          && /^(?:pixelbolt )?(?:scene|gif) .*(?:--image|--out) /.test(span);
        const skillStart = page === 'skills/pixelbolt-pixel-art/SKILL.md' && section === 'Where to start'
          && /^(?:presets |compile |autotile |gif (?:--preset |<scene.json> )|scene |render <recipe> |init |import <image.png> |inspect <recipe> )/.test(span);
        const skillLoop = page === 'skills/pixelbolt-pixel-art/SKILL.md' && section === 'The loop'
          && /^(?:node bin\/pixelbolt\.js (?:validate|inspect|patch|render|gif) |inspect <recipe> )/.test(span);
        const tutorial = page === 'docs/animate-your-sprite.md' || page === 'docs/fix-one-frame.md'
          || (page === 'docs/agent-guide.md' && section === 'Cutout walks from a PNG');
        if (tutorial && span.startsWith('pixelbolt ')) {
          found.push({ line: i + 1, block: section, command: span });
        } else if (tool) found.push({ line: i + 1, tool: tool[1], command: span, args: JSON.parse(tool[2]) });
        else if (quick || help || craftScene || skillStart || skillLoop || publicIndex || patchGuide || sweep) {
          found.push({ line: i + 1, block: 'inline-' + found.length, inline: true, command: span,
            ...(patchGuide && { patchGuide: line.slice(line.indexOf(span) + span.length) }) });
          if (sweep) {
            const rotation = /`(?:"rotate":|rotate:\s*)(\{[^`]+\})`/.exec(line);
            if (rotation) found.push({ line: i + 1, command: 'pixel_inspect ' + rotation[0],
              tool: 'pixel_inspect', args: { rotate: JSON.parse(rotation[1]) }, sourceFile: sweep[1],
              compareImage: atFlag(words(inlineCommand(span)), '--out') });
          }
        }
      }
    }
  }
  if (page === 'docs/art-workflow.md') found.push(workflowTilemap(text));
  return found;
}

// Shell examples use whole quoted arguments, including colours beginning with #. No shell is
// launched. Refuse syntax we cannot read, so the check cannot accidentally execute another command.
function words(line) {
  const result = [];
  let rest = line;
  while (rest && !rest.startsWith('#')) {
    const word = /^(?:"([^"]*)"|'([^']*)'|([^\s"';&|<>\x60]+))(?=\s|$)/.exec(rest);
    assert.ok(word, 'unsupported shell syntax in ' + line);
    result.push(word[1] ?? word[2] ?? word[3]);
    rest = rest.slice(word[0].length).trimStart();
  }
  return result;
}

function inside(dir, relative) {
  const file = path.resolve(dir, relative);
  assert.ok(file.startsWith(path.resolve(dir) + path.sep), 'expected a path inside the example folder: ' + relative);
  return file;
}
async function copy(from, to) {
  await mkdir(path.dirname(to), { recursive: true });
  await cp(from, to, { recursive: true });
}
const atFlag = (args, flag) => args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined;
const jsonFile = async file => JSON.parse(await readFile(file, 'utf8'));

function savedExamples(text) {
  const saved = new Map();
  for (const match of text.matchAll(/Save this (?:JSON )?as `([^`]+)`[^\n]*\n\n```(?:json|js)\n([\s\S]*?)^```/gmi)) saved.set(match[1], match[2]);
  return saved;
}

// Inputs the prose asks the reader to supply. Missing checkout paths and misspelled outputs from
// an earlier step must fail. Only the pages that introduce these particular inputs get a fixture.
async function userInputs(page, text, dir) {
  const saved = savedExamples(text);
  if (page === 'README.md') {
    // The CLI walkthrough creates hero.pixel.json with init. Supply the reader's edit to its palette.
    saved.set('fix.json', JSON.stringify([{ set: 'palette.k', value: '#112233' }]));
  }
  if (page === 'llms.txt') {
    const tile = { version: 1, name: 'tile', width: 8, height: 8, palette: { k: '#000000' },
      frames: [{ name: 'full', ops: [{ op: 'rect', w: 8, h: 8, color: 'k' }] }] };
    saved.set('sample.json', JSON.stringify(tile));
    saved.set('changes.json', JSON.stringify([{ set: 'palette.k', value: '#112233' }]));
  }
  if (page === 'skills/pixelbolt-pixel-art/SKILL.md') {
    // Its example delivery asks for 24 × 24 and six playback frames. Use the shipped
    // spirit's six distinct frames as one animation so that the promised check can pass.
    const spirit = await jsonFile(path.join(root, 'examples/forest-spirit.json'));
    spirit.animations = { idle: { frames: spirit.frames.map(frame => frame.name) } };
    saved.set('sample.json', JSON.stringify(spirit));
    saved.set('changes.json', JSON.stringify([{ set: 'frames[rest].duration', value: 150 }]));
  }
  if (page === 'docs/agent-guide.md') {
    const chapter = text.split('## Cutout walks from a PNG\n')[1].split('\n## ')[0];
    const manifest = chapter.match(/a cutout manifest for the bundled .*?`(examples\/[^`]+\.png)` is:\n\n```json\n([\s\S]*?)\n```/i);
    saved.set('cuts.json', manifest[2]);
    await copyFile(inside(root, manifest[1]), path.join(dir, 'sprite.png'));
    // The reader supplies a mask of visible pixels on their own drawing.
    saved.set('track.json', JSON.stringify({ part: 'body', rects: [[19, 9, 1, 1]] }));
    execFileSync(process.execPath, [cli, 'import', 'sprite.png', '--out', 'imported.pixel.json'], { cwd: dir });
  }
  if (page === 'docs/agent-quick-start.md') {
    saved.set('sample.json', text.match(/```json\n([\s\S]+?)\n```/)[1]);
    const paint = text.match(/^- `(\{"paint": [^`]+\})`/m);
    saved.set('changes.json', JSON.stringify([JSON.parse(paint[1])]));
    // The walkthrough recommends its first rig as the starting character. A different kind
    // of rig could make an inapplicable inspect command appear to work.
    const rig = text.match(/For a character that walks[^\n]*?`(examples\/[^`]+\.poses\.json)`/)[1];
    await copyFile(inside(root, rig), path.join(dir, 'actor.poses.json'));
  }
  if (['README.md', 'docs/agent-quick-start.md', 'skills/pixelbolt-pixel-art/SKILL.md'].includes(page)) {
    await mkdir(path.join(dir, 'shots/prism'), { recursive: true });
    for (const frame of ['prism_0001.png', 'prism_0002.png']) await copyFile(path.join(root, 'examples/sprite-walk.png'), path.join(dir, 'shots/prism', frame));
    for (const name of ['forest-spirit.json', 'forest-spirit-normal.json', 'forest-spirit-lit.scene.json']) {
      await copyFile(path.join(root, 'examples', name), path.join(dir, name === 'forest-spirit-lit.scene.json' ? 'room.scene.json' : name));
    }
  }
  if (page === 'docs/agent-craft.md') {
    const camera = JSON.parse(text.match(/`"camera": (\[[^`]+\])`/)[1]);
    saved.set('room.scene.json', JSON.stringify({ format: 'pixelforge-scene', version: 1, name: 'hills',
      width: 48, height: 32, duration: 1200, camera,
      assets: { hill: await jsonFile(path.join(root, 'examples/forest-spirit.json')) },
      instances: [{ name: 'background', asset: 'hill', at: [4, 4], frame: 'rest', parallax: 0.25 }] }));
  }
  if (page === 'docs/art-workflow.md') {
    await copyFile(path.join(root, 'examples/hero.poses.json'), path.join(dir, 'actor.poses.json'));
    for (const name of ['base.json', 'rebuilt-base.json']) await copyFile(path.join(root, 'examples/forest-spirit.json'), path.join(dir, name));
    saved.set('edits.json', JSON.stringify([{ paint: 'frames[rest]', value: [{ x: 0, y: 0, color: 'k' }] }]));
    saved.set('regions.json', JSON.stringify({ 'fern-tip': { space: 'canvas', x: 0, y: 0, w: 1, h: 1 } }));
    const sheet = await createBundle(await jsonFile(path.join(root, 'examples/forest-spirit.json')));
    for (const name of ['corrected.png', 'sheet.png']) await writeFile(path.join(dir, name), sheet.files.get('forest-spirit.png'));
    await writeFile(path.join(dir, 'optional.atlas.json'), sheet.files.get('forest-spirit.atlas.json'));
  }
  for (const [name, body] of saved) {
    const dest = inside(dir, name);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, body, { flag: 'wx' });
  }
  return saved;
}

async function checkOutput(dest) {
  if ((await stat(dest)).isDirectory()) {
    assert.ok((await readdir(dest)).length, 'empty export folder ' + dest);
  } else if (dest.endsWith('.json')) {
    await jsonFile(dest);
  } else {
    const bytes = await readFile(dest);
    assert.ok(bytes.length > 0, 'empty file ' + dest);
    if (dest.endsWith('.png')) assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], dest);
    if (dest.endsWith('.gif')) assert.match(bytes.toString('ascii', 0, 6), /^GIF8[79]a$/, dest);
  }
}

// Instantiate the documentation's metavariables. Preserve every literal argument and output name.
function inlineCommand(command) {
  const bindings = {
    '<recipe>': 'sample.json', '<new recipe>': 'patched.json', '<directory>': 'assets', '<frames.png>': 'frames.png',
    '<command>': 'validate', '<recipe.json>': 'sample.json', '<new-recipe.json>': 'patched.json', '<changes.json>': 'changes.json',
    '<sheet.png>': 'contact.png', '<new.json>': 'patched.json', '<diff.png>': 'diff.png', '<new.gif>': 'sprite.gif',
    '<new folder>': 'assets', '<fresh-directory>': 'assets', '<source.json>': command.startsWith('autotile ') ? 'examples/meadow.autotile.json' : 'actor.poses.json',
    '<map.png>': 'map.png', '<scene.json>': 'room.scene.json', '<start.png>': 'start.png', '<end.png>': 'end.png', '<view.png>': 'view.png', '<image.png>': 'examples/sprite-walk.png',
    '<source.poses.json>': 'examples/hero.poses.json', '<template.json>': 'examples/meadow.autotile.json',
    '<source>': 'examples/forest-spirit.normals.json', '<name>': 'smoke-puff',
    '<topic>': 'craft', '<heading>': 'Operations', '<word>': command.startsWith('presets ') ? 'smoke' : 'text',
    '<section>': command.includes('workflow') ? 'Fluid effects' : 'Rules'
  };
  const bound = command.replace('--out <recipe.json>', '--out result.json').replace('--out <source.json>', '--out preset-source.json')
    .replace(/^init <recipe.json>$/, 'init started.json')
    .replace(/\["?<section>"?\]|\[section\]/g, '"<section>"')
    .replace(/<[^>]+>/g, key => { assert.ok(Object.hasOwn(bindings, key), 'unbound placeholder ' + key); return bindings[key]; });
  return /^(?:node |npx |pixelbolt )/.test(bound) ? bound : 'pixelbolt ' + bound;
}

async function runTool(item, cwd, products) {
  const args = item.sourceFile ? { ...item.args, source: await jsonFile(inside(root, item.sourceFile)) } : item.args;
  const messages = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'docs', version: '1' } } },
    { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: item.tool, arguments: args } }
  ];
  const wire = execFileSync(process.execPath, [cli, 'mcp', '--root', cwd, '--out', 'exports'], {
    cwd, encoding: 'utf8', input: messages.map(m => JSON.stringify(m)).join('\n') + '\n', maxBuffer: 16 * 1024 * 1024
  });
  const reply = wire.trim().split('\n').map(line => JSON.parse(line)).find(message => message.id === 2);
  assert.ok(reply?.result && !reply.result.isError, item.command + ': ' + String(JSON.stringify(reply)).slice(0, 500));
  const answer = reply.result.content.find(part => part.type === 'text')?.text;
  assert.ok(answer?.trim(), item.command);
  if (item.fullSchema) {
    const schema = new URL(HELP_TOPICS[item.args.topic], new URL('../src/help.js', import.meta.url));
    assert.ok(answer.startsWith('{'), item.command + ' promises the schema but returned ' + answer.split('\n')[0]);
    assert.deepEqual(JSON.parse(answer), await jsonFile(schema));
  }
  if (item.outline) assert.match(answer, /^# [^\n]+\n\n> A schema .*outlined\./);
  if (item.check) item.check(reply.result.content, answer);
  if (item.compareImage) {
    const info = JSON.parse(answer), image = reply.result.content.find(part => part.type === 'image');
    assert.equal(info.frames, args.rotate.degrees.length);
    assert.match(info.sourceRevision, /^[0-9a-f]{12}$/);
    assert.ok(image && products.has(item.compareImage), 'expected both contact sheets');
    assert.deepEqual(Buffer.from(image.data, 'base64'), await readFile(products.get(item.compareImage).file));
  }
  if (item.tool === 'pixel_compile') {
    const info = JSON.parse(answer);
    assert.equal(info.ok, true);
    assert.match(info.revision, /^[\da-f]{12}$/);
    const recipe = await jsonFile(path.join(cwd, 'exports', '.revisions', info.revision + '.json'));
    assert.ok(recipe.frames.length, 'compiled revision has no frames');
  }
  return answer;
}

async function checkReply(argv, reply, cwd, command) {
  assert.equal(reply.ok, true, command);
  if (argv[0] === 'inspect' && argv.includes('--motion')) {
    assert.equal(reply.motion.animation, atFlag(argv, '--motion'));
    if (argv.includes('--track')) assert.ok(reply.motion.cutout.track, 'missing pixel tracking results');
  }
  if (argv[0] === 'inspect' && argv.includes('--rotate')) {
    assert.equal(reply.frames, atFlag(argv, '--rotate').split(',').length - 2);
  }
  if (argv[0] === 'skill') {
    assert.equal(reply.status, 'installed');
    const installed = inside(cwd, path.relative(cwd, path.join(reply.skill, 'SKILL.md')));
    assert.match(await readFile(installed, 'utf8'), /pixelbolt-pixel-art/);
  }
  if (argv[0] === 'render') {
    const folder = inside(cwd, atFlag(argv, '--out'));
    await checkOutput(inside(folder, reply.sheet));
    await checkOutput(inside(folder, reply.atlas));
    if (argv.includes('--look')) await checkOutput(path.join(folder, 'look.png'));
    if (argv.includes('--expect')) assert.equal(reply.check.ok, true, JSON.stringify(reply.check));
  }
  if (argv[0] === 'scene' && argv.includes('--out')) {
    const folder = inside(cwd, atFlag(argv, '--out'));
    for (const name of ['scene.png', 'scene.json']) {
      assert.ok(reply.files.includes(name), name);
      await checkOutput(inside(folder, name));
    }
  }
  if (argv[0] === 'sequence') {
    const folder = inside(cwd, atFlag(argv, '--out'));
    const manifest = await jsonFile(path.join(folder, 'sequence.json'));
    assert.equal((await readdir(folder)).filter(x => x.endsWith('.png')).length, manifest.frames);
    assert.equal(manifest.frames, reply.frames);
  }
}

async function executeCommand(page, item, cwd, argv, script) {
  if (argv[0] === 'preview') {
    const input = argv[1] ? await jsonFile(inside(cwd, argv[1])) : null;
    const route = input?.format === 'pixelforge-scene' ? '/scene-source.json' : '/project.json';
    const served = await previewSource(argv, cwd, route);
    if (!input || served?.format === input.format) assert.deepEqual(served, input);
    else assert.ok(served?.frames?.length && served.name === input.name, 'preview must serve the compiled example');
    return;
  }
  const env = { ...process.env, HOME: cwd, USERPROFILE: cwd };
  // The module guide illustrates the error that sends a reader from a misplaced schema
  // path to its own help topic. Follow the actual suggestion in a second invocation.
  if (page === 'docs/modules.md' && item.command === 'help schema scenes') {
    const misplaced = spawnSync(process.execPath, [cli, ...argv], { cwd, env, encoding: 'utf8' });
    assert.equal(misplaced.status, 1, item.command);
    const suggested = /run pixelbolt (help scenes)$/.exec(JSON.parse(misplaced.stderr).error);
    assert.ok(suggested, misplaced.stderr);
    assert.match(execFileSync(process.execPath, [cli, ...words(suggested[1])], { cwd, env, encoding: 'utf8' }), /schema/i);
    return;
  }
  const stdout = execFileSync(process.execPath, [script, ...argv], {
    cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 16 * 1024 * 1024, windowsHide: true
  });
  if (argv[0] === 'help' || argv.includes('--help') || argv[0] === 'presets') {
    assert.ok(stdout.trim(), 'expected help or preset text');
  } else if (script === cli) {
    const reply = JSON.parse(stdout);
    await checkReply(argv, reply, cwd, item.command);
    if (page === 'docs/agent-craft.md' && argv[0] === 'scene' && argv.includes('--out')) {
      const folder = inside(cwd, atFlag(argv, '--out'));
      const godot = await readFile(path.join(folder, 'scene.tscn'), 'utf8');
      assert.match(godot, /type="Camera2D"/);
      assert.match(godot, /type="Parallax2D"/);
      assert.match(await readFile(path.join(folder, 'scene.tmx'), 'utf8'), /<map\b/);
      const planes = await readdir(path.join(folder, 'planes'));
      assert.ok(planes.length);
      for (const plane of planes) await checkOutput(inside(folder, 'planes/' + plane));
    }
    if (item.patchGuide) {
      const changed = reply.frames.changed;
      const entries = Array.isArray(changed) ? changed : [changed];
      assert.ok(entries.length && entries.every(entry => entry.pixels > 0 && entry.box), 'patch must show the affected area');
      if (page === 'llms.txt') {
        const [tile] = entries;
        assert.deepEqual(tile.box, { x: 0, y: 0, w: 8, h: 8 });
        assert.equal(tile.pixels, 64);
        assert.equal(tile.changes, undefined);
        assert.deepEqual(tile.transitions, [{ from: '#000000', to: '#112233 (k)', pixels: 64 }]);
      }
      assert.match(item.patchGuide, /\bbox\b/i, 'show readers where to find the affected pixels');
      assert.match(item.patchGuide, /--region\b/, 'explain how to inspect the reported box');
    }
    if (page === 'docs/animate-your-sprite.md' && atFlag(argv, '--view') === 'walks') {
      const directions = reply.walkReview.clips.map(clip => clip.direction).sort();
      assert.deepEqual(directions, ['down', 'left', 'right', 'up']);
    }
    if (page === 'docs/animate-your-sprite.md' && item.block === 'Four-direction walks from drawn parts' && argv[0] === 'render') {
      const folder = inside(cwd, atFlag(argv, '--out'));
      const resource = await readFile(inside(folder, reply.name + '.tres'), 'utf8');
      for (const name of ['walk-down', 'walk-left', 'walk-right', 'walk-up']) assert.ok(resource.includes('"' + name + '"'), name);
    }
    if (page === 'llms.txt' && argv[0] === 'inspect' && argv.includes('--region')) {
      assert.deepEqual(reply.grids, [{ frame: 'full', rows: Array(8).fill('kkkkkkkk') }]);
      const saved = await jsonFile(inside(cwd, argv[1]));
      assert.equal(saved.palette.k, '#112233');
    }
    return reply;
  }
}

async function runShell(page, item, cwd, supplied, saved, products) {
  // Copy auxiliary files as a group, since, e.g., the scene reads its diffuse and normal assets.
  await cp(supplied, cwd, { recursive: true });
  const argv = words(item.inline ? inlineCommand(item.command) : item.command);
  const region = argv.indexOf('x,y,w,h');
  if (region >= 0 && argv[region - 1] === '--region') {
    const box = argv.map(name => products.get(name)?.box).find(Boolean);
    argv[region] = box ? [box.x, box.y, box.w, box.h].join(',') : '0,0,2,2';
  }
  const launcher = argv.shift();
  const script = launcher === 'node' ? argv.shift() : undefined;
  if (launcher === 'npx') assert.deepEqual(argv.splice(0, 2), ['-y', 'pixelbolt@latest']);
  else assert.ok(launcher === 'pixelbolt' || launcher === 'node', 'unknown launcher ' + launcher);
  if (script && script !== 'bin/pixelbolt.js') assert.ok(saved.has(script) && script.endsWith('.mjs'), 'undocumented script ' + script);

  const helper = saved.get(script);
  const names = helper ? [...helper.matchAll(/fs\.readFileSync\('([^']+)'/g)].map(m => m[1]) : argv;
  const outputs = helper ? [...helper.matchAll(/fs\.writeFileSync\('([^']+)'/g)].map(m => m[1])
    : outputFlags.map(flag => atFlag(argv, flag)).filter(Boolean);
  if (argv[0] === 'init') outputs.push(argv[1]);
  for (const name of outputs) inside(cwd, name);
  for (const name of new Set(names)) {
    if (name.startsWith('examples/') || name.startsWith('showcase/diorama/art/')) await copy(inside(root, path.dirname(name)), inside(cwd, path.dirname(name)));
    const prior = products.get(name);
    if (prior && (!outputs.includes(name) || prior.block === item.block)) await copy(prior.file, inside(cwd, name));
  }
  const reply = await executeCommand(page, item, cwd, argv, helper ? inside(cwd, script) : cli);
  for (const name of outputs) {
    const file = inside(cwd, name);
    await checkOutput(file);
    const changed = argv[0] === 'patch' && name === atFlag(argv, '--out') && reply?.frames.changed;
    const box = (Array.isArray(changed) ? changed[0] : changed)?.box;
    products.set(name, { file, block: item.block, box });
  }
}

async function runPage(page, text, tmp, skipsSeen) {
  const cases = examples(page, text);
  if (!cases.length) return 0;
  const supplied = await mkdtemp(path.join(tmp, 'inputs-'));
  const saved = await userInputs(page, text, supplied);
  const products = new Map();
  let count = 0;
  for (const item of cases) {
    const where = page + ':' + item.line;
    const skip = skips.find(([pattern]) => pattern.test(item.command));
    if (skip) { skipsSeen.push(where + ' ' + item.command + ' — ' + skip[1]); continue; }
    try {
      const cwd = await mkdtemp(path.join(tmp, 'call-'));
      if (item.tool) {
        await runTool(item, cwd, products);
        count++;
        continue;
      }
      await runShell(page, item, cwd, supplied, saved, products);
      count++;
    } catch (cause) {
      throw new Error(where + ' ' + item.command + '\n' + cause.message, { cause });
    }
  }
  return count;
}

// Follow the commands printed by the help implementation, including a large property's next outline.
async function generatedSchemaHelp(tmp) {
  let count = 0;
  for (const topic of Object.keys(HELP_TOPICS).filter(isSchema)) {
    const terminal = [];
    for (const via of ['cli', 'mcp']) {
      let name, promised;
      let args = [topic];
      while (true) {
        const cwd = await mkdtemp(path.join(tmp, 'help-'));
        const answer = via === 'cli'
          ? execFileSync(process.execPath, [cli, 'help', ...args], { cwd, encoding: 'utf8' })
          : await runTool({ tool: 'pixel_help', command: 'pixel_help ' + args.join(' '),
            args: { topic: args[0], name: args[1] } }, cwd);
        count++;
        const outline = answer.startsWith('# ');
        if (promised) assert.equal(outline ? 'an outline' : 'JSON', promised,
          via + ' help ' + args.join(' ') + ' promises ' + promised);
        if (!outline) {
          assert.ok(name, 'the root schema should have an outline');
          terminal.push({ name, schema: JSON.parse(answer) });
          break;
        }
        const heading = answer.split('\n').find(line => line.startsWith('> A schema'));
        const form = /To read one part as (JSON|an outline), /.exec(heading);
        assert.ok(form, 'the outline must say what its next example returns');
        promised = form[1];
        const next = via === 'cli' ? /run pixelbolt help (\S+) (\S+) \(/.exec(heading)
          : /call pixel_help with topic "([^"]+)" and name "([^"]+)"/.exec(heading);
        assert.ok(next, heading);
        args = next.slice(1);
        assert.equal(args[0], topic);
        assert.ok(args[1] && (!name || args[1].startsWith(name + '.')), 'the next path must go deeper');
        name = args[1];
      }
    }
    assert.deepEqual(terminal[0], terminal[1], topic);
  }
  return count;
}

async function main() {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-docs-'));
  try {
    const guides = (await readdir(path.join(root, 'docs'))).filter(name => name.endsWith('.md')).sort();
    const files = ['README.md', ...guides.map(name => 'docs/' + name), 'llms.txt', 'skills/pixelbolt-pixel-art/SKILL.md', 'src/help.js'];
    const requested = process.argv.slice(2);
    for (const page of requested) assert.ok(files.includes(page), 'unknown documentation file ' + page);
    const skipped = [];
    let count = 0;
    for (const page of requested.length ? requested : files) {
      const text = (await readFile(path.join(root, page), 'utf8')).replace(/\r\n/g, '\n');
      const checked = page === 'src/help.js' ? await generatedSchemaHelp(tmp) : await runPage(page, text, tmp, skipped);
      if (checked) console.log(page + ': ' + checked + ' passed');
      count += checked;
    }
    console.log('Passed ' + count + ' documentation calls.');
    for (const reason of skipped) console.log('Skipped ' + reason);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) await main();
