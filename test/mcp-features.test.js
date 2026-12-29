import { village } from '../showcase/organic/models.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs, { mkdtemp, rm, writeFile, readFile, readdir, mkdir } from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { PassThrough } from 'node:stream';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createToolRunner, startMCP, MAX_ARGUMENT_DEPTH } from '../src/mcp.js';
import { tools } from '../src/mcp-stdio.js';
import { mcpRequests } from '../scripts/check-cli.mjs';
import { MAX_REQUEST_BYTES } from '../src/core.js';
import { createBodiesSequence } from '../src/sequence.js';
import { decodeGIF } from './fixtures/decode-gif.js';
import { encodePNG } from '../src/png.js';
import { createOverlay } from '../src/overlays.js';
import { skinkRig, heroRig } from '../scripts/figure-rigs.mjs';
import { MOCK_TOOLS, MOCK_SERVER, mockTools, mockServer } from '../scripts/eval-mock.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const temp = async (t, label) => {
  const base = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(base, `pixelbolt-${label}-`));
  t.after(async () => { assert.ok(dir.startsWith(base + path.sep)); await rm(dir, { recursive: true, force: true }); });
  return dir;
};
function session(options) {
  const input = new PassThrough(), output = new PassThrough(), waiting = new Map(); let buffer = '', next = 0;
  output.on('data', chunk => { buffer += chunk; for (let end; (end = buffer.indexOf('\n')) !== -1; buffer = buffer.slice(end + 1)) { const message = JSON.parse(buffer.slice(0, end)); waiting.get(message.id)?.(message); } });
  const running = startMCP({ input, output, ...options });
  const request = (method, params) => new Promise(resolve => { waiting.set(++next, resolve); input.write(JSON.stringify({ jsonrpc: '2.0', id: next, method, params }) + '\n'); });
  const call = async (name, args) => { const result = (await request('tools/call', { name, arguments: args })).result; return { result, info: JSON.parse(result.content[0].text) }; };
  return { input, running, request, call, waiting, init: () => request('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '1' } }) };
}
const strip = { version: 1, name: 'strip', width: 4, height: 2, palette: { k: '#000' }, frames: [{ name: 'a', ops: [{ op: 'pixel', x: 3, y: 1, color: 'k' }] }, { name: 'b', duration: 90 }] };

test('short CLI help recovers and retimes the shipped example without the recipe file', async t => {
  const dir = await temp(t, 'cli-recovery');
  const run = (...args) => {
    const p = spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), ...args], { cwd: dir, encoding: 'utf8' });
    assert.equal(p.status, 0, p.stderr);
    return p.stdout;
  };
  const overview = run('--help');
  assert.ok(overview.length < 2500);
  assert.match(overview, /help craft "Drawing in Node"/);
  assert.match(overview, /presets --find flame --brief/);
  assert.match(overview, /--from-png.*blink.*--gif-scale 1/);
  assert.ok(run('help').length > overview.length);
  run('init', 'sprite.json');
  run('render', 'sprite.json', '--embed-recipe', '--gif-scale', '1', '--out', 'first');
  await rm(path.join(dir, 'sprite.json'));
  const render = ms => JSON.parse(run('render', '--from-png', 'first/forest-spirit.png',
    '--changes', JSON.stringify([{set:'frames[blink].duration', value:ms}]), '--embed-recipe',
    '--gif-scale', '1', '--out', 'next-' + ms)).change.verified;
  assert.equal(render(150).gifMatchesFrameDurations, true);
  assert.equal(render(153).gifMatchesFrameDurations, false);
});

test('render a preset, reopen the PNG and change one named frame through CLI and MCP', async t => {
  const dir = await temp(t, 'editable'), mcp = session({ root: dir, directory: dir });
  t.after(() => { mcp.input.end(); return mcp.running; });
  await mcp.init();
  const cli = (args, success = true) => {
    const child = spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), 'render', ...args],
      { cwd: dir, encoding: 'utf8' });
    assert.equal(child.status, success ? 0 : 1, child.stderr + child.stdout);
    return JSON.parse(success ? child.stdout : child.stderr);
  };
  const expect = { width: 32, height: 32, frames: 24 }, changes = [{ set: 'frames[campfire-0].duration', value: 120 }];
  const flags = ['--gif', '--embed-recipe', '--look', '--expect', JSON.stringify(expect)];
  const options = { gif: {}, embedRecipe: true, expect };
  const first = cli(['--preset', 'campfire', '--size', '32x32', '--out', 'first', ...flags]);
  const fromPng = 'first/campfire.png', file = path.join(dir, fromPng), original = await readFile(file);
  const a = await mcp.call('pixel_render', { ...options, preset: 'campfire', size: '32x32' });
  assert.ok(a.info.ok, a.info.error);
  assert.equal(a.info.revision, first.revision);
  assert.deepEqual(await readFile(path.join(a.info.directory, 'campfire.png')), original);
  const follow = ['--from-png', fromPng, '--base', first.revision, '--changes', JSON.stringify(changes)];
  const second = cli([...follow, '--out', 'second', ...flags]);
  assert.equal(second.change.base, first.revision);
  assert.equal(second.change.edits[0].before, 70);
  assert.equal(second.change.verified.recipeReopened, true);
  assert.equal(second.change.verified.onlyDurationsChanged, true);
  assert.deepEqual(second.change.verified.changedFrames, [{frame:'campfire-0', before:70, after:120}]);
  assert.equal(second.change.verified.gifPlaybackChecked, true);
  assert.equal(second.change.verified.gifMatchesFrameDurations, true);
  assert.equal(second.change.verified.samePixels, true);
  assert.deepEqual(second.change.verified.playback, [{ animation: 'campfire', frames: 24, duration: 1730, loop: true }]);
  assert.notEqual(first.revision, second.revision);
  const b = await mcp.call('pixel_render', { ...options, fromPng, base: first.revision, changes });
  assert.ok(b.info.ok, b.info.error);
  assert.equal(b.info.revision, second.revision);
  assert.deepEqual(b.info.change, second.change);
  assert.equal(b.result.content.filter(c => c.type === 'image').length, 1);
  const newFiles = ['campfire.png', 'campfire.pixel.json', 'gifs/campfire.gif', 'campfire.atlas.json'];
  for (const name of newFiles) assert.deepEqual(await readFile(path.join(b.info.directory, name)), await readFile(path.join(dir, 'second', name)));
  const replay = await mcp.call('pixel_render', { ...options, revision: first.revision, changes });
  assert.equal(replay.info.revision, second.revision);
  const read = async name => JSON.parse(await readFile(path.join(dir, name, 'campfire.pixel.json')));
  const expected = await read('first');
  expected.frames[0].duration = 120;
  assert.deepEqual(await read('second'), expected);
  const resized = await mcp.call('pixel_render', { fromPng, scale: 2, embedRecipe: true });
  assert.equal(resized.info.change.verified.samePixels, false);
  assert.equal(resized.info.change.verified.recipeReopened, true);
  const before = await readdir(dir);
  for (const [bad, issue] of [
    [{ fromPng, base: second.revision }, /stale recipe/i],
    [{ fromPng, base: 'exports' }, /saveAs|12-hex|pattern/],
    [{ fromPng, changes: [{ set: 'frames[missing].duration', value: 100 }] }, /missing/],
    [{ fromPng, preset: 'campfire' }, /just one/],
    [{ fromPng: 'first/look.png' }, /no embedded recipe/i],
    [{ fromPng: '../outside.png' }, /must stay inside/i],
    [{ fromPng, overwrite: true, saveAs: { sheet: fromPng } }, /asset file this recipe references/i]
  ]) {
    const rejected = await mcp.call('pixel_render', bad);
    assert.ok(rejected.result.isError, JSON.stringify(bad));
    assert.match(rejected.info.error, issue);
  }
  assert.match(cli(['--from-png', fromPng, '--base', second.revision, '--out', 'stale'], false).error, /stale recipe/i);
  cli([...follow, '--out', 'second', ...flags], false);
  assert.deepEqual(await readdir(dir), before);
  assert.deepEqual(await readFile(file), original);
});

test('pixel_compile bakes a timed assembly and pixel_inspect compares point chains across revisions', async t => {
  const dir = await temp(t,'motion-review'), mcp=session({directory:dir,root:dir});
  t.after(()=>{mcp.input.end();return mcp.running;});
  await mcp.init();
  const source=village();
  const first=await mcp.call('pixel_compile',{source,metadata:true});
  assert.ok(first.info.ok,first.info.error);
  assert.equal(first.info.metadata.work.operations,360);
  source.instances[0].phase=80;
  const second=await mcp.call('pixel_compile',{source});
  const {info,result}=await mcp.call('pixel_inspect',{revision:second.info.revision,reference:first.info.revision,
    view:'motion',animation:'play',track:{chain:['carrier-deck','house-mast']}});
  assert.ok(info.ok,info.error);
  assert.equal(info.motion.reference.duration,5760);
  const {directory,playback}=JSON.parse(result.content.at(-1).text);
  assert.deepEqual(playback,['review.html','trace.json','A.gif','B.gif']);
  for(const name of playback) assert.ok((await readFile(path.join(directory,name))).length>100);
});

test('a late GIF write failure preserves the folder for both render and scene', async t => {
  const dir = await temp(t, 'failed-delivery'), output = path.join(dir, 'exports');
  const previous = path.join(output, 'earlier.bin'), original = Buffer.from([17, 0, 255, 182]);
  await mkdir(output); await writeFile(previous, original);
  const write = fs.writeFile;
  const failedFiles = [];
  const fail = t.mock.method(fs, 'writeFile', async (file, bytes, options) => {
    if (!String(file).endsWith('.gif')) return write(file, bytes, options);
    // A disk can fill after accepting the beginning of a file.
    await write(file, Buffer.from(bytes).subarray(0, 3), options);
    failedFiles.push(path.basename(file));
    throw Object.assign(new Error('disk full'), { code: 'ENOSPC', path: file });
  });
  syncBuiltinESMExports();
  t.after(() => { fail.mock.restore(); syncBuiltinESMExports(); });
  const render = createToolRunner({ directory: output, root: dir, version: '1.0.0' });
  const result = await render('pixel_render', { project: strip, gif: {} });
  assert.equal(result.isError, true);
  assert.equal(failedFiles.length, 1);
  assert.deepEqual(await readdir(output), ['earlier.bin'], 'a failed render left an export or revision');
  assert.deepEqual(await readFile(previous), original);
  const error = JSON.parse(result.content[0].text);
  assert.match(error.error, /disk.*full/i);
  assert.ok(error.error.includes(failedFiles[0]));
  assert.match(error.error, /writable|free .*space/i);

  const subdir = path.join(dir, 'new', 'exports');
  const sceneTool = createToolRunner({ directory: subdir, root: dir, version: '1.0.0' });
  const scene = { format: 'pixelforge-scene', version: 1, name: 'stage', width: 4, height: 2,
    duration: 80, assets: { strip }, instances: [{ asset: 'strip', at: [0, 0] }] };
  const view = await sceneTool('pixel_scene', { scene, gif: {}, export: true });
  assert.equal(view.isError, true);
  assert.deepEqual(failedFiles.slice(1), ['stage.gif']);
  assert.deepEqual(await readdir(dir), ['exports'], 'a failed scene left new output directories');
  const detail = JSON.parse(view.content[0].text);
  assert.ok(detail.error.includes('stage.gif'));
  assert.match(detail.error, /writable|free .*space/i);
  fail.mock.restore(); syncBuiltinESMExports();
  const saved = JSON.parse((await render('pixel_render', { project: strip, gif: {} })).content[0].text);
  assert.ok(saved.ok, saved.error);
  assert.match(saved.revision, /^[0-9a-f]{12}$/);
  assert.deepEqual(await readFile(previous), original);
});

test('pose matrix axes and pixels agree across CLI, MCP and a reused stack revision', async t => {
  const dir=await temp(t,'pose-matrix'), mcp=session({directory:dir,root:dir});
  t.after(()=>{mcp.input.end();return mcp.running;});
  await mcp.init();
  const source={format:'pixelforge-stack',version:1,name:'matrix',palette:{k:'#fffa'},slices:[['.']],
    paths:{digit:{colors:'k',nodes:[{name:'base',radius:1,at:[0,0,1]},{name:'tip',radius:0,at:[0,0,5]}]}},
    poses:{open:{},curl:{digit:{base:50}}}};
  const poseSheet={poses:['curl','open'],headings:[15,60,120],focus:'digit',size:28};
  const first=await mcp.call('pixel_inspect',{source,poseSheet,scale:1});
  assert.ok(first.info.ok,first.info.error);
  assert.deepEqual([first.info.sheet.rows,first.info.sheet.columns],[2,3]);
  assert.deepEqual(first,await mcp.call('pixel_inspect',{revision:first.info.sourceRevision,poseSheet,scale:1}));
  assert.equal((await mcp.call('pixel_compile',{source})).info.sourceRevision,first.info.sourceRevision);
  const output=path.join(dir,'sheet.png');
  const cli=spawnSync(process.execPath,[path.join(root,'bin/pixelbolt.js'),'inspect','-','--pose-sheet',JSON.stringify(poseSheet),'--scale','1','--out',output],{input:JSON.stringify(source),encoding:'utf8'});
  assert.equal(cli.status,0,cli.stderr);
  assert.deepEqual(JSON.parse(cli.stdout).headings,poseSheet.headings);
  assert.equal((await readFile(output)).toString('base64'),first.result.content[1].data);
});

test('an agent inspects a socket sweep, reuses the model by id and gets the same pixels as the CLI', async t => {
  const dir = await temp(t, 'spin'), mcp = session({ directory:dir, root:dir });
  t.after(() => { mcp.input.end(); return mcp.running; });
  await mcp.init();
  const source = { format:'pixelforge-stack', version:1, name:'rotor', slices:[['k.','..']], palette:{k:'#fff'},
    sockets:{bit:{at:[1,1,2],axis:'x'}}, facets:[{socket:'bit',color:'k',points:[[1,0,0],[3,3,0],[3,2,1]],twoSided:true}],
    contours:{lip:[[0,0,1],[1,0,2],[3,1,2]],chin:[[0,1,0],[2,2,0],[3,1,2]]},
    lofts:[{socket:'bit',contours:['lip','chin'],bands:['k'],mirror:'x',twoSided:true}],
    reliefs:[{face:'south',ramp:'k',points:[[.1,.25,0,0],[.52,.48,.12,.33],[.83,.72,0,0]]}] };
  const rotate = { socket:'bit', heading:35, degrees:[0,45,90] };
  const first = await mcp.call('pixel_inspect',{source,rotate,scale:1});
  assert.ok(first.info.ok, first.info.error);
  assert.equal(first.info.frames,3);
  assert.notEqual(first.info.sourceRevision,first.info.revision);
  const again = await mcp.call('pixel_inspect',{revision:first.info.sourceRevision,rotate,scale:1});
  assert.deepEqual(again,first);
  const made = await mcp.call('pixel_compile',{source});
  assert.equal(made.info.sourceRevision,first.info.sourceRevision);
  const still = await mcp.call('pixel_validate',{revision:first.info.revision});
  assert.equal(still.info.frames,3);
  const output = path.join(dir,'quarter.png');
  const cli = spawnSync(process.execPath,[path.join(root,'bin/pixelbolt.js'),'inspect','-','--rotate','bit,35,0,45,90','--scale','1','--out',output],
    {input:JSON.stringify(source),encoding:'utf8'});
  assert.equal(cli.status,0,cli.stderr);
  assert.deepEqual(Buffer.from(first.result.content.find(item=>item.type==='image').data,'base64'),await readFile(output));
  for (const options of [{revision:made.info.revision,rotate},{source,rotate:{...rotate,degrees:[]}},
    {source,rotate:{...rotate,degrees:[0,0]}},{source,rotate,view:'motion'}]) {
    assert.equal((await mcp.call('pixel_inspect',options)).result.isError,true);
  }
});

test('the patch in a render check can be sent directly and fixes the reported mismatch', async t => {
  const dir = await temp(t, 'render-repair'), mcp = session({ directory: dir, root: dir });
  t.after(() => { mcp.input.end(); return mcp.running; });
  await mcp.init();
  const project = { ...strip, frames: ['a', 'b'].map(name => ({ name, ops: [{ op: 'pixel', x: 0, y: 0, color: 'k' }] })) };
  for (const expect of [{ width: 8, height: 4 }, { width: 3, height: 3 }, { sheet: { columns: 3 } }, { loop: false }]) {
    const { info } = await mcp.call('pixel_render', { project, expect });
    assert.equal(info.check.ok, false);
    const fix = info.check.problems[0].fix;
    const example = /pixel_patch (\{.*\})(?:, then render again|\), fit the drawing)/.exec(fix);
    assert.ok(example, fix);
    const args = JSON.parse(example[1]);
    const reply = await mcp.request('tools/call', { name: 'pixel_patch', arguments: args });
    assert.ok(!reply.error, JSON.stringify(reply.error));
    const edit = JSON.parse(reply.result.content[0].text);
    assert.ok(edit.ok, edit.error);
    assert.equal(args.revision, info.revision);
    assert.ok(Array.isArray(args.changes));
    const checked = await mcp.call('pixel_render', { revision: edit.revision, expect });
    assert.equal(checked.info.check.ok, true, JSON.stringify(checked.info.check));
  }
});

test('the advertised patch examples return a timing report and a visual comparison', async t => {
  const dir = await temp(t, 'patch-examples'), mcp = session({ directory: dir, root: dir });
  t.after(() => { mcp.input.end(); return mcp.running; });
  await mcp.init();
  const tools = (await mcp.request('tools/list', {})).result.tools;
  const { description } = tools.find(tool => tool.name === 'pixel_patch');
  const changes = [...description.matchAll(/\{"(?:set|paint)":.*?\}(?= or |;|\.)/g)].map(match => JSON.parse(match[0]));
  assert.equal(changes.length, 2);
  const project = { version: 1, name: 'patch-demo', width: 10, height: 8, palette: { k: '#000' }, frames: [{ name: 'blink', duration: 80 }] };
  const timed = await mcp.call('pixel_patch', { project, changes: [changes[0]] });
  assert.ok(timed.info.ok, timed.info.error);
  assert.notEqual(timed.info.base, timed.info.revision);
  assert.deepEqual(timed.result.content.map(part => part.type), ['text']);
  assert.deepEqual(timed.info.frames.durations, [{ frame: 'blink', from: 80, to: changes[0].value }]);
  const painted = await mcp.call('pixel_patch', { revision: timed.info.revision, changes: [changes[1]] });
  assert.ok(painted.info.ok, painted.info.error);
  assert.equal(painted.info.frames.changed[0].pixels, 1);
  assert.equal(painted.result.content.find(part => part.type === 'image')?.mimeType, 'image/png');
  const quick = (await mcp.request('tools/call', { name: 'pixel_help', arguments: {} })).result.content[0].text;
  for (const advice of [description, quick, await readFile(path.join(root, 'README.md'), 'utf8')]) {
    assert.match(advice, /frames\.durations/, 'explain where the timing-only patch result is reported');
  }
});

test('every advertised schema help path fits in a single section', async () => {
  const { HELP_TOPICS, isSchema, helpSchema } = await import('../src/help.js');
  for (const [topic, file] of Object.entries(HELP_TOPICS).filter(([name]) => isSchema(name))) {
    const schema = await readFile(path.join(root, 'src', file), 'utf8');
    const paths = [''];
    for (const name of paths) {
      const text = helpSchema(topic, schema, name);
      assert.ok(Buffer.byteLength(text) < 12288, `${topic} ${name} exceeds the section budget`);
      if (text.startsWith('# ')) {
        for (const [, key] of text.matchAll(/^- `([^`]+)`/gm)) paths.push(name ? name + '.' + key : key);
      }
    }
  }
});

test('draw help returns a complete Node module for just the requested delivery', async t => {
  const dir = await temp(t, 'module'), mcp = session({ directory: dir, root: dir, brief: true });
  t.after(() => { mcp.input.end(); return mcp.running; });
  await mcp.init();
  const cli = (args, cwd = dir) => spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
  const draw = async name => (await mcp.request('tools/call', { name: 'pixel_help', arguments: { topic: 'draw', name } })).result;
  const plans = [
    ['png', 330, 'coin.png'], ['gif', 420, 'sun.gif'], ['apng', 420, 'ice.apng'], ['sheet', 435, 'out/sun.atlas.json'],
    ['walk', 950, 'march.gif'], ['game', 760, 'game/wisp.atlas.json']
  ];
  for (const [name, limit, output] of plans) {
    const p = cli([path.join(root, 'bin/pixelbolt.js'), 'help', 'draw', name]);
    assert.equal(p.status, 0, p.stderr);
    const script = p.stdout.replaceAll('\r\n', '\n');
    const reply = await draw(name.toUpperCase());
    assert.ok(!reply.isError, reply.content[0].text);
    assert.equal(reply.content[0].text, script);
    assert.match(script, /^\/\/ node draw\.mjs\nimport .+ from 'pixelbolt\/draw'/);
    assert.match(script, /Ramps gold copper .*slate/);
    if (['png', 'gif', 'apng', 'sheet'].includes(name)) {
      assert.ok(script.includes("import draw from 'pixelbolt/draw'"));
      assert.ok(script.includes('{fit:0}'));
    }
    assert.ok(script.includes('eye/orb(c,x,y,rx,ry)'));
    if (['gif', 'apng', 'sheet'].includes(name)) {
      assert.ok(script.includes('star(c,x,y,r,tips)'));
      assert.ok(script.includes('tween(from,to)'));
    }
    assert.ok(Buffer.byteLength(script) < limit);
    assert.doesNotMatch(script, /```/);
    if (name === 'sheet') assert.equal((await draw()).content[0].text, script);
    const dest = path.join(dir, name);
    await mkdir(dest);
    // Resolve the import in the checkout but write the output to its own fresh folder.
    const run = cli(['--input-type=module', '-e', 'process.chdir(process.argv[1]);\n' + script, dest], root);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout, '', name);
    assert.ok((await readFile(path.join(dest, output))).length > 0);
    if (['png', 'gif', 'apng', 'walk'].includes(name)) assert.deepEqual(await readdir(dest), [output]);
    if (name === 'png') for (const [x, note] of [[5, 'Shifted the drawing'], [1, 'Could not leave']]) {
      const shifted = script.replace('coin.png', `rim${x}.png`).replace('7,7,5,3', `${x},7,5,3`);
      const edit = cli(['--input-type=module', '-e', 'process.chdir(process.argv[1]);\n' + shifted, dest], root);
      assert.equal(edit.status, 0, edit.stderr);
      assert.ok(edit.stdout.startsWith(note), edit.stdout);
      assert.equal(edit.stdout.trim().split('\n').length, 1);
    }
  }
  for (const [word, key] of [['icon', 'png'], ['still', 'png'], ['sprite', 'sheet'], ['sprite sheet', 'sheet'], ['spritesheet', 'sheet']])
    assert.deepEqual((await draw(word)).content, (await draw(key)).content);
  for (const name of ['', 'unknown', 'constructor', '__proto__', 'sheet\nthrow 1']) {
    const reply = await draw(name);
    assert.ok(reply.isError);
    assert.equal(JSON.parse(reply.content[0].text).path, 'name');
    assert.match(reply.content[0].text, /choose png, gif, apng, sheet, walk or game/);
    assert.doesNotMatch(reply.content[0].text, /throw 1|import /);
  }
});

test('brief help gives a runnable blink and a reusable revision in either MCP listing', async t => {
  const dir = await temp(t, 'first-recipe'), normal = session({ directory: dir, root: dir }), short = session({ directory: dir, root: dir, brief: true });
  for (const client of [normal, short]) t.after(() => { client.input.end(); return client.running; });
  const help = async (client, args) => {
    const { result } = await client.request('tools/call', { name: 'pixel_help', arguments: args });
    assert.ok(!result.isError, result.content[0].text);
    return result.content[0].text;
  };
  await normal.init(); await short.init();
  const guide = await help(normal, { brief: true });
  assert.equal(guide, await help(short, { brief: true }));
  assert.equal(await help(normal, { brief: false }), await help(short, {}));
  assert.equal(guide, await help(short, { topic: 'craft', name: 'A first recipe' }));
  assert.ok(Buffer.byteLength(guide) <= 1200);
  const [, tool, args] = guide.match(/\n(pixel_\w+) (\{[\s\S]*?\})\n```/);
  const { info } = await short.call(tool, JSON.parse(args));
  assert.ok(info.ok, info.error);
  assert.deepEqual(info.check.delivered.size, [16, 16]);
  assert.deepEqual(info.check.delivered.animations.default, { frames: 2, loop: true });
  const gif = decodeGIF(await readFile(path.join(info.directory, info.gifs.files[0])));
  assert.deepEqual([gif.width, gif.height, gif.loop], [64, 64, 0]);
  assert.deepEqual(gif.frames.map(frame => frame.delay), [860, 110]);
  const { info: edit } = await short.call('pixel_patch', {
    revision: info.revision, changes: [{ set: 'frames[blink].duration', value: 80 }]
  });
  assert.ok(edit.revision && edit.revision !== info.revision, edit.error);
});

test('brief MCP discovery agrees with the CLI and distinguishes a colour match from a subject', async t => {
  const dir = await temp(t, 'short-presets'), mcp = session({ directory: dir, root: dir });
  t.after(() => { mcp.input.end(); return mcp.running; });
  await mcp.init();
  const lookup = args => mcp.call('pixel_help', { topic: 'presets', brief: true, ...args });
  const cli = (...args) => spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), 'presets', '--brief', ...args],
    { cwd: dir, encoding: 'utf8' });
  const all = await lookup({});
  assert.ok(all.info.kinds.fluid.includes('campfire'));
  assert.deepEqual(all.info, JSON.parse(cli().stdout));
  assert.ok(Buffer.byteLength(all.result.content[0].text) < 4096);
  const hit = await lookup({ find: 'blue torch' });
  assert.deepEqual(hit.info, JSON.parse(cli('--find', 'blue torch').stdout));
  assert.equal(hit.info.recolor.torch, 'blue');
  // Ring is also a synonym for other presets. An exact clip must survive the name-only prefilter.
  for (const [find, name, animation, line] of [
    ['water ring', 'water', 'ring', 'fx, 64x68, 15 frames, one-shot, 1245 ms'],
    ['run fox', 'fox', 'run', 'poses, 48x32, 8 frames, loop, 480 ms'],
    ['running fox GIF', 'fox', 'run', 'poses, 48x32, 8 frames, loop, 480 ms'],
    ['water ring sprite sheet', 'water', 'ring', 'fx, 64x68, 15 frames, one-shot, 1245 ms'],
    ['iso-cannon fire-315', 'iso-cannon', 'fire-315', 'stack, 36x29, 5 frames, one-shot, 530 ms']
  ]) {
    const found = await lookup({ find });
    assert.deepEqual(found.info, { presets: { [name]: line }, animation });
    assert.deepEqual(found.info, JSON.parse(cli('--find', find).stdout));
    assert.ok(Buffer.byteLength(found.result.content[0].text) < 160);
  }
  const miss = await lookup({ find: 'orange bat' });
  assert.ok(!miss.info.presets);
  assert.ok(miss.info.relatedByColour.includes('campfire'));
  assert.match(miss.info.guide, /pixel_help.*"draw".*"sheet".*"gif".*"png"/);
  const absent = await lookup({ find: 'frog walk' });
  assert.ok(!absent.info.presets);
  assert.match(absent.info.guide, /pixel_help.*"draw"/);
  assert.ok(Buffer.byteLength(miss.result.content[0].text) < 512);
  assert.ok((await lookup({ find: 'torch', brief: false })).info.guide);
  for (const args of [{ full: true }, { topic: 'craft' }, { brief: 'yes' }, { find: '' }]) {
    const bad = await lookup(args);
    assert.ok(bad.result.isError);
    assert.equal(bad.info.path, args.find === '' ? 'find' : 'brief');
  }
  for (const args of [['--full'], ['campfire']]) {
    const bad = cli(...args);
    assert.notEqual(bad.status, 0);
    assert.match(bad.stderr, /--brief/);
  }
});

test('mcp --brief defers field details but keeps tool names, option types, annotations and validation', async t => {
  const dir = await temp(t, 'brief');
  const call = (name, args) => ({ method: 'tools/call', params: { name, arguments: args } });
  const help = args => call('pixel_help', args);
  const [list, field, good, bad, unknown, ...rest] = mcpRequests([
    { method: 'tools/list' },
    help({ tool: 'pixel_render', name: 'gif' }),
    call('pixel_render', { project: strip, gif: { scale: 2 } }),
    call('pixel_render', { project: strip, gif: { scale: true } }),
    call('pixel_render', { project: strip, wrong: true }),
    ...tools.map(({ name }) => help({ tool: name })),
    ...[{ tool: 'absent' }, { tool: 1 }, { tool: 'pixel_render', name: '__proto__' },
        { tool: 'pixel_import', topic: 'guide' }, { tool: 'pixel_help', find: '' }].map(help)
  ], dir, ['--brief', '--out', dir]);
  assert.ok(Buffer.byteLength(JSON.stringify(list.result)) < 7000, 'keep details on demand');
  assert.deepEqual(list.result.tools.map(o => o.name), tools.map(o => o.name));
  const info = reply => JSON.parse(reply.result.content[0].text);
  for (const [i, full] of tools.entries()) {
    const short = list.result.tools[i];
    assert.ok(short.description);
    assert.deepEqual(short.annotations, full.annotations);
    assert.deepEqual(short.inputSchema.required, full.inputSchema.required);
    assert.equal(short.inputSchema.additionalProperties, false);
    const options = short.inputSchema.properties;
    assert.deepEqual(Object.keys(options), Object.keys(full.inputSchema.properties));
    for (const [k, v] of Object.entries(options)) {
      const real = full.inputSchema.properties[k];
      assert.deepEqual(v.type, real.type);
      assert.deepEqual(v.enum, real.enum);
      assert.deepEqual(v.items?.type, real.items?.type);
    }
    assert.deepEqual(info(rest[i]), full);
  }
  assert.deepEqual(info(field), tools.find(o => o.name === 'pixel_render').inputSchema.properties.gif);
  assert.equal(info(good).gifs.scale, 2);
  assert.equal(info(bad).path, 'gif.scale');
  assert.equal(unknown.error.code, -32602);
  for (const reply of rest.slice(tools.length)) assert.equal(reply.result.isError, true);
});

test('MCP keeps what an agent reads small: brief tool schemas, a quick start, and the long documents as topics', async t => {
  const dir = await temp(t, 'help'), mcp = session({ directory: dir }); await mcp.init();
  try {
    // With the recipe schema embedded in four tools the listing was 133 KB, about 36,000 tokens on every connect.
    const listed = (await mcp.request('tools/list', {})).result.tools, bytes = Buffer.byteLength(JSON.stringify(listed));
    assert.ok(bytes < 24576, `${bytes} bytes of tool listings`);
    assert.ok(listed.every(tool => !JSON.stringify(tool.inputSchema).includes('$defs')));
    // The plugin evals' mock server answers with this same listing.
    assert.equal(await readFile(MOCK_TOOLS, 'utf8'), await mockTools(), 'evals/mocks/pixelbolt/_tools.json is behind the server: run node scripts/eval-mock.mjs');
    // And its instructions name the real operations, help topics and presets, and quote the real errors (P-130: they
    // still described 0.14.0, 17 operations and half the presets).
    const instructions = await readFile(MOCK_SERVER, 'utf8');
    assert.equal(instructions, await mockServer(instructions), 'evals/mocks/pixelbolt/_server.md is behind the server: run node scripts/eval-mock.mjs');
    const help = async topic => (await mcp.request('tools/call', { name: 'pixel_help', arguments: topic ? { topic } : {} })).result.content.map(block => block.text);
    const [quick, ...more] = await help();
    assert.equal(more.length, 0);
    assert.match(quick, /^# Pixelbolt quick start/);
    // An MCP client reads the tools, not the shell's commands; the file holds both.
    assert.ok(quick.includes('\n## The tools\n') && !quick.includes('\n## The commands\n'));
    assert.ok(Buffer.byteLength(quick) < 12288, `${Buffer.byteLength(quick)} bytes of quick start`);
    // Every topic the tool offers is named in the quick start and serves its document.
    const topics = listed.find(tool => tool.name === 'pixel_help').inputSchema.properties.topic.enum;
    assert.deepEqual(topics, ['guide', 'workflow', 'craft', 'draw', 'schema', 'example', 'stack', 'poses', 'scenes', 'autotile', 'fx', 'fluid', 'wave', 'crystal', 'powder', 'bodies', 'normals', 'presets', 'preset']);
    for (const topic of topics) assert.ok(quick.includes(`\`${topic}\``), `the quick start names topic ${topic}`);
    assert.match((await help('draw'))[0], /^\/\/ node draw\.mjs\nimport draw from/);
    assert.match((await help('guide'))[0], /^# Pixelbolt agent authoring guide/);
    assert.match((await help('workflow'))[0], /^# Deliberate pixel art/);
    // No reply is a whole long document unless it is asked for. Without a name, a document is its opening and the list
    // of its sections; a section over 12 KB is its opening and the list of its parts; a part is read as a section is;
    // and a word that starts no heading returns the paragraphs that mention it.
    const workflow = (await help('workflow'))[0];
    assert.match(workflow.split('\n')[2], /KB in all\. To read one section, .*Fluid effects \(\d+ KB\)/);
    const section = async (topic, name) => (await mcp.request('tools/call', { name: 'pixel_help', arguments: { topic, name } })).result.content[0].text;
    const size = value => Buffer.byteLength(value), everything = await section('workflow', 'all');
    assert.ok(size(everything) > 200000 && size(workflow) < 2048 && size((await help('guide'))[0]) < 3072 && size((await help('craft'))[0]) < 2048);
    const fluidText = await section('workflow', 'fluid');
    assert.match(fluidText, /^# Deliberate pixel art[^\n]*\n\n## Fluid effects\n\n> \d+ KB in this section, so here is its opening\. Its parts, [^\n]*Gases \(\d KB\); [^\n]*Whitewater \(\d KB\)[^\n]*"Fluid effects all" is the whole section\.\n/);
    assert.ok(!fluidText.includes('\n### ') && size(fluidText) < 4096);
    const part = await section('workflow', 'whitewater'), wholeFluid = await section('workflow', 'Fluid effects all');
    assert.match(part, /^# Deliberate pixel art[^\n]*\n\n## Fluid effects\n\n### Whitewater\n\n`whitewater` \(liquids/);
    assert.ok(!part.includes('\n### Air pockets') && size(part) < 4096 && wholeFluid.includes(part.slice(part.indexOf('### Whitewater'))) && wholeFluid.includes('\n### Live fluids\n') && !wholeFluid.includes('\n## Rigid bodies'));
    // Every section's parts add up to it, so nothing is out of reach: each part of the workflow is in the whole text.
    for (const heading of [...everything.matchAll(/^### (.*)$/gm)].map(match => match[1])) {
      const text = await section('workflow', heading);
      assert.ok(text.includes(`\n### ${heading}\n`) && everything.includes(text.slice(text.indexOf(`### ${heading}`)).trimEnd()), heading);
      assert.ok(size(text) < 16384, `${heading}: ${size(text)} bytes`);
    }
    // Every documented heading returns guidance within the reply budget, including the skill's craft checklists.
    for (const topic of ['guide', 'workflow', 'craft']) for (const heading of [...(await section(topic, 'all')).matchAll(/^###? (.*)$/gm)].map(match => match[1])) {
      const text = await section(topic, heading);
      assert.ok(text.includes(`# ${heading}\n`) && size(text) < 12288, `${topic} ${heading}: ${size(text)} bytes`);
      assert.ok(text.split('\n').some(line => line.trim() && !line.startsWith('#')), `${topic} "${heading}" only returned headings`);
    }
    assert.match(await section('guide', 'Calling the tool'), /\n## Calling the tool\n/);
    assert.match(await section('workflow', 'Depth'), /\n## Depth and perspective\n\n[^>]/);
    // A word: the table row and the paragraph that name the text operation come first, cut to what mentions it.
    const found = await section('guide', 'text');
    assert.match(found, /^# Pixelbolt agent authoring guide\n\n> No section of guide starts with "text"\. The \d+ paragraphs that mention it/);
    assert.match(found, /\n## Operations\n\n\| op \| Properties \| Behavior \|\n\| --- \| --- \| --- \|\n\| `text` \|[^\n]*\n\n`text` draws the built-in font/);
    assert.ok(!found.includes('| `rect` |') && size(found) < 8192);
    const apex = await section('workflow', 'apex');
    assert.match(apex, /\| `jump` \| `crouch:0\.8`, `stretch:1\.15`, `apex:4`/);
    assert.ok(size(await section('workflow', 'the')) < 10240);
    const missing = await mcp.call('pixel_help', { topic: 'guide', name: 'no such part' });
    assert.equal(missing.result.isError, true); assert.equal(missing.info.path, 'name'); assert.match(missing.info.error, /no section "no such part" and no paragraph that mentions it; its sections are Project, Frames and layers/);
    // A schema is read as the guides are: an outline, one part by its path, or all of it.
    const outline = (await help('schema'))[0], whole = JSON.parse(await section('schema', 'all'));
    assert.equal(whole.title, 'Pixelbolt project');
    assert.match(outline, /^# Pixelbolt project\n\n> A schema of \d+ KB, outlined\. To read one part as JSON, call pixel_help with topic "schema" and name "[a-z.]+"/);
    for (const key of Object.keys(whole.properties)) assert.ok(outline.includes(`- \`${key}\``), key);
    assert.ok(size(outline) < 6144, `${size(outline)} bytes of schema outline`);
    for (const topic of topics.filter(each => !['guide', 'workflow', 'craft', 'draw', 'example', 'presets', 'preset'].includes(each))) {
      const text = (await help(topic))[0];
      assert.ok(/^# /.test(text) && size(text) < 8192, `${topic}: ${size(text)} bytes of outline`);
    }
    // A source format's outline names the presets written in it: the examples of the format.
    assert.match((await help('wave'))[0], /Shipped sources in this format, to start from \(pixel_help with topic "preset" and name\): interference, portal\./);
    assert.doesNotMatch(outline, /Shipped sources/);
    // Named parts fit the help budget on both interfaces, including arrays whose items have alternative shapes.
    for (const [topic, name] of [['autotile', 'terrain'], ['autotile', 'terrain.edges'], ['fluid', 'effects.emitters'], ['crystal', 'effects'], ['powder', 'materials']]) {
      const part = await section(topic, name);
      const cli = spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), 'help', topic, name], { encoding: 'utf8' });
      assert.equal(cli.status, 0, cli.stderr);
      for (const text of [cli.stdout, part]) {
        assert.ok(size(text) < 12288, `${topic} ${name}: ${size(text)} bytes`);
        assert.deepEqual(JSON.parse(text), JSON.parse(part));
      }
    }
    for (const [topic, name] of [['fx', 'effects.layers'], ['crystal', 'effects.crystals']]) {
      const group = await section(topic, name);
      assert.ok(size(group) < 12288, `${topic} ${name}: ${size(group)} bytes`);
      const schema = JSON.parse(await readFile(path.join(root, topic + '.schema.json')));
      const alternatives = schema.properties.effects.additionalProperties.properties[name.split('.')[1]].items.oneOf;
      if (topic === 'crystal') {
        assert.deepEqual(JSON.parse(group).items.oneOf, alternatives);
        continue;
      }
      const choices = [...group.matchAll(/^- `(\d+)`:/gm)].map(match => match[1]);
      assert.deepEqual(choices, alternatives.map((_, index) => String(index)));
      for (const index of choices) {
        const branch = await section(topic, name + '.' + index);
        assert.ok(size(branch) < 12288);
        assert.deepEqual(JSON.parse(branch), alternatives[index]);
      }
    }
    // One part: a body's fields as JSON, under 12 KB; a path that is not there names what is.
    const body = JSON.parse(await section('bodies', 'effects.bodies'));
    assert.ok(body.type === 'array' && Object.hasOwn(body.items.properties, 'radius') && size(await section('bodies', 'effects.bodies')) < 12288);
    assert.match(await section('fx', 'effects'), /^# [^\n]*: effects\n\n> A schema of \d+ KB, outlined/);
    const lost = await mcp.call('pixel_help', { topic: 'bodies', name: 'effects.body' });
    assert.equal(lost.result.isError, true); assert.match(lost.info.error, /the bodies schema has no "effects\.body"; effects holds frames, duration, .*\bbodies\b/);
    // A topic asked as a schema's part is sent to its own topic, and a topic in the other number is that topic.
    const elsewhere = await mcp.call('pixel_help', { topic: 'schema', name: 'scenes' });
    assert.equal(elsewhere.result.isError, true); assert.match(elsewhere.info.error, /the recipe schema has no "scenes": scenes is a help topic of its own, so call pixel_help with topic "scenes"$/);
    assert.equal((await help('scene'))[0], (await help('scenes'))[0]);
    // A word the server takes without listing it among the tool's topics is sent on by the topic and part it stands
    // for, which every client can send; and a name that is no text is refused by its path, not as a TypeError.
    const alias = await mcp.call('pixel_help', { topic: 'schema', name: 'terrain' });
    assert.match(alias.info.error, /the recipe schema has no "terrain": terrain is a help topic of its own, so call pixel_help with topic "autotile" and name "terrain"$/);
    assert.equal(await section('terrain', 'fill'), await section('autotile', 'terrain.fill'));
    const number = await mcp.call('pixel_help', { topic: 'guide', name: 5 });
    assert.equal(number.result.isError, true); assert.match(number.info.error, /^name: expected text/);
    // The quick start's recipe and the example topic are valid recipes that draw without warnings.
    const recipe = JSON.parse(quick.match(/```json\n([\s\S]*?)\n```/)[1]), example = JSON.parse((await help('example'))[0]);
    for (const project of [recipe, example]) {
      const checked = await mcp.call('pixel_validate', { project });
      assert.equal(checked.info.ok, true, JSON.stringify(checked.info)); assert.deepEqual(checked.info.warnings, []);
    }
    // The tool schemas no longer describe the recipe in detail; the server still rejects a mistake with its path.
    const wrong = await mcp.call('pixel_validate', { project: { ...recipe, animations: undefined, frames: [{ name: 'a', ops: [{ op: 'circle' }] }] } });
    assert.equal(wrong.result.isError, true); assert.equal(wrong.info.path, 'project.frames[0].ops[0].op'); assert.equal(wrong.info.errors, undefined);
    // Every broken operation in one reply.
    const twice = await mcp.call('pixel_validate', { project: { ...recipe, animations: undefined, frames: [{ name: 'a', ops: [{ op: 'circle' }, { op: 'rect', x: 0, y: 0, w: 0, h: 1, color: 'k' }] }] } });
    assert.deepEqual(twice.info.errors.map(item => item.split(': ')[0]), ['project.frames[0].ops[0].op', 'project.frames[0].ops[1].w']);
    assert.deepEqual([twice.info.error, twice.info.path], ['2 errors: fix every one in errors, then try again', undefined]);
  } finally { mcp.input.end(); await mcp.running; }
});

// C-147, P-128: told to use Pixelbolt, agents delivered a valid first draft or a nearby preset in about 9 turns, and a
// blind judge preferred a rival whose guide has the agent look at its frames and fix the worst thing before delivering.
// Each place an agent starts from asks for that loop: the server's instructions, the quick start (both readers) and
// the skill, whose preset row no longer says to deliver a preset as it ships.
test('the instructions, the quick start and the skill ask the agent to look and refine before it delivers', async t => {
  const dir = await temp(t, 'refine'), mcp = session({ directory: dir });
  t.after(async () => { mcp.input.end(); await mcp.running; });
  const { instructions } = (await mcp.init()).result;
  assert.match(instructions, /Before you deliver, look and refine: compare the contact sheet from pixel_compile, pixel_inspect or pixel_render with what the request names \(the subject and where it is, how it moves, its size and colours\), fix the worst difference, and look again, at least twice for a preset you changed; an animation you built is looked at with pixel_inspect and beside \["shipped"\] after every draft, eight drafts or more \(its reply says how\); a preset the user named, as it ships, needs one look\./);
  assert.match(instructions, /A preset or first draft that passes expect has the right files, not yet the right picture\.$/);
  const quick = (await mcp.request('tools/call', { name: 'pixel_help', arguments: {} })).result.content[0].text;
  const shell = spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), 'help', 'quickstart'], { cwd: dir, encoding: 'utf8' }).stdout;
  for (const [reader, text] of [['MCP', quick], ['shell', shell]]) {
    const from = text.indexOf('\n## Working well\n'), habits = text.slice(from, text.indexOf('\n## ', from + 1));
    assert.ok(from >= 0, reader);
    assert.match(habits, /\n- Before you deliver, look and refine\. Write down what the request names: the subject and where it is, how it moves, its size and colours\./, reader);
    assert.match(habits, /do two rounds or more, and eight of an animation you built\. A preset is a first draft/, reader);
  }
  // The craft notes' Effects checklist, which the skill sends effects to, says the same.
  const effects = (await mcp.request('tools/call', { name: 'pixel_help', arguments: { topic: 'craft', name: 'Effects' } })).result.content[0].text;
  assert.ok(!effects.includes('Deliver the preset as shipped first'));
  assert.match(effects, /A preset is a first draft: deliver it as it ships when it shows what was asked, or when the user named it; otherwise edit its source\./);
  const skill = await readFile(path.join(root, 'skills/pixelbolt-pixel-art/SKILL.md'), 'utf8');
  assert.ok(!skill.includes('Deliver it as shipped first'));
  assert.match(skill, /A preset is a first draft\. Tune what differs from the request\. A named preset as shipped needs one look\./);
  assert.match(skill, /Check `look.png` against the brief, fix the worst difference and look again, at least twice for a tuned preset/);
  // Keep these rules in the skill. When only the craft notes carried them, agents skipped the
  // comparison for new recipe animations that weren't particle effects.
  const rules = skill.split('\n### A new animation\n')[1];
  assert.match(rules, /new recipe animation, including UI, status icons, pickups, props, weather and effects/);
  assert.match(rules, /includes repurposed presets\. Packed drawings, character poses, tiles, stills, moving details of a picture and presets that already cover the request are exempt/);
  assert.match(rules, /1\. After every draft run `node bin\/pixelbolt\.js inspect <recipe> --beside shipped --out <look\.png>` or `pixel_inspect` with `beside: \["shipped"\]`/);
  assert.match(rules, /2\. Follow any `weak` advice first/);
  assert.match(rules, /3\. Record the weakest part in one sentence and what a stranger would call the subject in three words\. Fix that weakness and any mismatch next/);
  assert.match(rules, /4\. Make eight drafts or more, each with its own recipe and look image\..*counts those images.*frames to enlarge.*fails `--expect`/);
  assert.match(rules, /5\. Deliver only once the look has no `weak` line, the row holds up beside the others and the brief is met\..*Include those sentences and words and any remaining weakness/);
  // And the craft notes' steps end in them.
  const made = (await mcp.request('tools/call', { name: 'pixel_help', arguments: { topic: 'craft', name: 'New effects' } })).result.content[0].text;
  assert.match(made, /After each look write down one sentence, "The weakest part of my row is \.\.\." \(the part that stranger would point at first\), and make the next draft fix that part; .+ Make eight drafts or more this way \(the shipped ones each took more\): the look counts them, and its `weak` stays until the eighth, each time with a question about four of your frames enlarged\. Deliver, with those sentences and words, when yours is not the weakest row there, or when you can no longer name such a part, and the request, read again beside the frames, is all there, with nothing added where the game's own art goes\./);
  // What a draft of several small things is told by its look is drawn as the notes say: one that leads, and what the
  // request itself puts them on, with no ground or base it does not name.
  assert.match(made, /\n   - \*\*Many small things\*\* \([^)]+\): few and drawn, not hundreds of dots\. .+ So one of them leads: near, twice the others' size or more, in view through the whole action\. What the request says they land on or come out of \([^)]+\) is drawn too, .+; no ground, base, backdrop or line joining them that it does not name, least of all under an effect laid over the game's own art \(a status over a character, rain over a screen\)\. /);
});

test('MCP compiles the full 39-frame hero with metadata and images below one MiB', async t => {
  const dir = await temp(t, 'hero-response'), mcp = session({ directory: dir }); await mcp.init();
  try {
    const response = await mcp.call('pixel_compile', { source: heroRig(), metadata: true });
    assert.ok(!response.result.isError, JSON.stringify(response.info));
    assert.equal(response.info.frames, 39);
    const bytes = Buffer.byteLength(JSON.stringify(response.result));
    assert.ok(bytes <= 1048576, `${bytes} response bytes`);
    t.diagnostic(`R2 pixel_compile response with metadata: ${bytes} bytes`);
  } finally { mcp.input.end(); await mcp.running; }
});

test('whole-walk inspection agrees across CLI, MCP and saved pose sources and refuses partial selections', async t => {
  const dir = await temp(t, 'whole-walk'), mcp = session({ directory: dir, root: dir });
  t.after(() => { mcp.input.end(); return mcp.running; });
  await mcp.init();
  const sourcePath = path.join(root, 'examples/four-way-knight.poses.json');
  const source = JSON.parse(await readFile(sourcePath, 'utf8'));
  const cli = (...args) => spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), ...args], { encoding: 'utf8' });
  const output = path.join(dir, 'view.png'), recipe = path.join(dir, 'actor.json'), metadata = path.join(dir, 'metadata.json');
  const options = { view: 'walks', scale: 1, background: '#807060' };
  const draw = await mcp.call('pixel_inspect', { source, ...options });
  assert.ok(draw.info.ok, draw.info.error);
  assert.equal(draw.info.mode, 'walks');
  assert.deepEqual(draw.info.walkReview.clips.map(row => row.clip), ['walk-down','walk-up','walk-right','walk-left']);
  assert.ok(draw.info.walkReview.clips.every(row => row.frames === 8));
  assert.deepEqual(await mcp.call('pixel_inspect', { revision: draw.info.sourceRevision, ...options }), draw);
  const compiled = (await mcp.call('pixel_compile', { source, metadata: true })).info;
  assert.equal(compiled.sourceRevision, draw.info.sourceRevision);
  const saved = await mcp.call('pixel_inspect', { revision: compiled.revision, metadata: compiled.metadata, ...options });
  assert.deepEqual(saved.info.walkReview, draw.info.walkReview);
  assert.deepEqual(saved.result.content[1], draw.result.content[1]);
  const cliOptions = ['--view','walks','--scale','1','--background',options.background];
  const fromSource = cli('inspect', sourcePath, ...cliOptions, '--out', output);
  assert.equal(fromSource.status, 0, fromSource.stdout + fromSource.stderr);
  assert.deepEqual(JSON.parse(fromSource.stdout).walkReview, draw.info.walkReview);
  assert.deepEqual(await readFile(output), Buffer.from(draw.result.content[1].data, 'base64'));
  assert.equal(cli('compile', sourcePath, '--out', recipe, '--metadata', metadata).status, 0);
  const fromRecipe = cli('inspect', recipe, ...cliOptions, '--metadata', metadata);
  assert.equal(fromRecipe.status, 0, fromRecipe.stdout + fromRecipe.stderr);
  assert.deepEqual(JSON.parse(fromRecipe.stdout).walkReview, draw.info.walkReview);
  for (const [flag, value] of [['animation','walk-right'], ['step','2'], ['track','unused.json'], ['motion','walk-up']]) {
    const refused = cli('inspect', sourcePath, ...cliOptions, '--'+flag, value);
    assert.notEqual(refused.status, 0);
    assert.match(refused.stdout + refused.stderr, /cannot be combined with --view walks/);
  }
  for (const extra of [{ animation: 'walk-right' }, { region:{x:0,y:0,w:1,h:1} }, {track:{}}, {layers:['body']}, {palette:true}]) {
    assert.equal((await mcp.call('pixel_inspect', { source, ...options, ...extra })).result.isError, true);
  }
  assert.equal((await mcp.call('pixel_inspect', { revision: compiled.revision, ...options })).result.isError, true);
  assert.equal((await mcp.call('pixel_inspect', { revision: compiled.sourceRevision, ...options, metadata: compiled.metadata })).result.isError, true);
});

test('MCP motion review accepts a pose source or a revision with explicit compile metadata', async t => {
  const dir = await temp(t, 'motion'), mcp = session({ directory: dir, root: dir }); await mcp.init();
  try {
    const source = skinkRig(), compiled = await mcp.call('pixel_compile', { source, metadata: true });
    const options = { view: 'motion', animation: 'run', speed: 48, scale: 1 };
    const direct = await mcp.call('pixel_inspect', { source, ...options });
    const saved = await mcp.call('pixel_inspect', { revision: compiled.info.revision, metadata: compiled.info.metadata, ...options });
    assert.ok(!direct.result.isError, JSON.stringify(direct.info));
    assert.deepEqual(direct.result, saved.result);
    assert.deepEqual(direct.info.motion.checks, { slide: true, ground: true, poseSpread: true, loopSeam: true, armSwing: null, contactLegs: null, kneeLift: null });
    assert.equal(direct.result.content.filter(c => c.type === 'image').length, 2);
    // The reply describes the arcs drawn into the image: what each traced path is and where feet land.
    assert.equal(direct.info.arcs.shown, true);
    // The skink's rig names no limbs, so its four foot markers are traced, each in a colour of its own.
    assert.deepEqual(direct.info.arcs.tracks.map(t => [t.kind, t.part]), ['nearHindFoot', 'nearForeFoot', 'farHindFoot', 'farForeFoot'].map(name => ['marker', name]));
    assert.equal(new Set(direct.info.arcs.tracks.map(t => t.color)).size, 4);
    assert.ok(direct.info.arcs.landings.length > 0);
    // The parts view of the same source: a legend in the reply, part keys in the grid text.
    const parts = await mcp.call('pixel_inspect', { source, view: 'parts', frames: [direct.info.cells[0].frame], grid: true, scale: 2 });
    assert.ok(!parts.result.isError, JSON.stringify(parts.info));
    assert.equal(parts.info.mode, 'parts');
    assert.ok(parts.info.parts.length > 3 && parts.info.parts.every(part => /^#[0-9a-f]{6}$/.test(part.color) && part.pixels > 0));
    const grid = parts.result.content.find(c => c.type === 'text' && c.text.startsWith('Part-key grids')).text;
    assert.ok(grid.includes(`= ${parts.info.parts[0].name} ${parts.info.parts[0].color}`), grid.slice(0, 400));
    const unknown = await mcp.call('pixel_inspect', { revision: compiled.info.revision, ...options });
    assert.equal(unknown.info.motion.checks.slide, null);
    const conflicting = await mcp.call('pixel_inspect', { source, revision: compiled.info.revision, ...options });
    assert.equal(conflicting.result.isError, true);
    const invalid = await mcp.call('pixel_inspect', { source, frames: ['idle'], ...options });
    assert.equal(invalid.result.isError, true);
  } finally { mcp.input.end(); await mcp.running; }
});

test('MCP answers an oversized request with an error, recovers its id and keeps serving', async t => {
  const dir = await temp(t, 'oversize'), { input, running, request, init, waiting } = session({ directory: dir });
  t.after(() => input.end());
  await init();
  const errored = new Promise(resolve => waiting.set(7, resolve));
  // No newline for well over the limit: the server discards it chunk by chunk, then answers once the line ends.
  input.write('{"jsonrpc":"2.0","id":7,"method":"tools/call","params":{"name":"pixel_validate","arguments":{"project":"');
  const chunk = 'x'.repeat(4 * 1024 * 1024);
  for (let sent = 0; sent <= MAX_REQUEST_BYTES; sent += chunk.length) input.write(chunk);
  input.write('"}}}\n');
  const reply = await errored;
  assert.equal(reply.id, 7); assert.equal(reply.error.code, -32600); assert.match(reply.error.message, /exceeds/);
  assert.deepEqual((await request('ping')).result, {});
  input.end(); await running;
});

test('MCP answers a deeply nested request with an error and keeps serving', async t => {
  const dir = await temp(t, 'deep'), { input, running, request, call, init, waiting } = session({ directory: dir });
  await init();
  try {
    // About 12 KB nested 6,000 deep: copying it to the tool worker overflowed the stack, and the server exited.
    const answered = new Promise(resolve => waiting.set(90, resolve)), nested = depth => '['.repeat(depth) + ']'.repeat(depth);
    input.write(`{"jsonrpc":"2.0","id":90,"method":"tools/call","params":{"name":"pixel_validate","arguments":{"project":${nested(6000)}}}}\n`);
    const reply = await answered;
    assert.equal(reply.id, 90); assert.equal(reply.error.code, -32602);
    assert.equal(reply.error.message, `Invalid tool arguments: nested more than ${MAX_ARGUMENT_DEPTH} levels deep`);
    // One level inside the limit reaches the tool, which names the mistake as usual.
    const inside = await call('pixel_validate', { project: JSON.parse(nested(MAX_ARGUMENT_DEPTH - 1)) });
    assert.equal(inside.result.isError, true); assert.match(inside.info.error, /^project/);
    assert.deepEqual((await request('ping')).result, {});
    assert.equal((await call('pixel_validate', { project: strip })).info.ok, true);
  } finally { input.end(); await running; }
});

test('MCP stops a tool call that runs past its time limit or out of memory, and keeps serving', async t => {
  // The time limit is a timer in this process, so the test moves a mocked clock: the slow call is stopped when the
  // clock passes 0.3 s, and the calls after it take as long as the machine needs. On a real clock the next call, in a
  // fresh worker, was held to 0.3 s too, and a busy Windows runner once took longer (P-048).
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const dir = await temp(t, 'limits'), slow = session({ directory: dir, timeLimit: 300 }); await slow.init();
  try {
    // A thick liquid this size takes most of a minute to simulate, well inside the compiler's own work budget.
    const goo = { kind: 'liquid', frames: 256, loop: true, warmup: 7, substeps: 4, iterations: 1, viscosity: 64, yield: 16, apic: true, walls: ['left', 'right', 'bottom', 'top'],
      fill: [{ x: 0, y: 0, w: 64, h: 52 }], emitters: [], look: [{ field: 'density', colors: ['a', 'b'], thresholds: [0.3, 0.6] }] };
    const source = { format: 'pixelforge-fluid', version: 1, name: 'slow', width: 64, height: 52, palette: { a: '#123', b: '#456' }, effects: { goo } };
    // The limit's timer starts once the worker has loaded. A first call loads it, so the slow call's timer starts at
    // once, and the clock moves on until the slow call is answered.
    assert.equal((await slow.call('pixel_validate', { project: strip })).info.ok, true);
    let stopped;
    const answered = slow.call('pixel_compile', { source }).then(reply => { stopped = reply; });
    while (!stopped) { t.mock.timers.tick(300); await new Promise(resolve => setImmediate(resolve)); }
    await answered;
    assert.equal(stopped.result.isError, true);
    assert.match(stopped.info.error, /^pixel_compile took longer than 0\.3 s and was stopped\. Make the work smaller/);
    // The protocol kept answering, and the next call runs in a fresh worker.
    assert.deepEqual((await slow.request('ping')).result, {});
    const next = await slow.call('pixel_validate', { project: strip });
    assert.equal(next.info.error, undefined); assert.equal(next.info.ok, true);
  } finally { slow.input.end(); await slow.running; t.mock.timers.reset(); }
  // A call that needs more JavaScript objects than the memory limit allows is stopped the same way. The worker starts
  // in about 11 MB; this recipe's 400,000 operations take about 24 MB more before any drawing.
  const small = session({ directory: dir, memoryLimit: 24 }); await small.init();
  try {
    const ops = Array.from({ length: 400000 }, (_, i) => ({ op: 'pixel', x: i % 4, y: i % 2, color: 'k' }));
    const stopped = await small.call('pixel_validate', { project: { ...strip, frames: [{ name: 'a', ops }] } });
    assert.equal(stopped.result.isError, true);
    assert.match(stopped.info.error, /^pixel_validate ran out of memory \(24 MB\) and was stopped/);
    assert.equal((await small.call('pixel_validate', { project: strip })).info.ok, true);
  } finally { small.input.end(); await small.running; }
});

test('MCP refuses a video sequence over 512 MB before writing anything', async t => {
  const dir = await temp(t, 'sequence-cap'), mcp = session({ directory: dir }); await mcp.init();
  try {
    // Five minutes of 4K at 60 fps: 18,000 PNGs, about 660 MB, which one call used to write without a question.
    const refused = await mcp.call('pixel_render', { project: strip, sequence: { fps: 60, seconds: 300, size: '4k' } });
    assert.equal(refused.result.isError, true);
    assert.equal(refused.info.path, 'sequence');
    assert.match(refused.info.error, /these 18000 frames come to \d+ MB, more than one call writes \(512 MB\).*pixelbolt sequence/);
    assert.deepEqual(await readdir(dir), []);
  } finally { mcp.input.end(); await mcp.running; }
});

test('MCP compiles pose sources and autotile templates into revisions it can render and review in scenes', async t => {
  const dir = await temp(t, 'compile'), mcp = session({ directory: dir, root: dir });
  t.after(() => { mcp.input.end(); return mcp.running; });
  const { instructions } = (await mcp.init()).result;
  const poses = { format: 'pixelforge-poses', version: 1, name: 'actor', width: 6, height: 4, palette: { a: '#f00' }, parts: { body: { rows: ['aa', 'a.'], points: { hand: [1, 0] } } },
    poses: [{ name: 'right', origin: [2, 3], parts: [{ name: 'body', part: 'body' }], markers: [{ name: 'hand', part: 'body', point: 'hand' }] }, { name: 'left', mirror: 'right' }] };
  const compiled = await mcp.call('pixel_compile', { source: poses, metadata: true });
  assert.ok(!compiled.result.isError, JSON.stringify(compiled.info)); assert.equal(compiled.result.content[1].mimeType, 'image/png');
  assert.equal(compiled.info.frames, 2); assert.deepEqual(compiled.info.metadata.poses.left.markers[0].at, [0, 3]); // hand (3, 3) reflected around the origin corner x = 2
  const template = Array.from({ length: 6 }, () => 'gggg');
  const tiles = await mcp.call('pixel_compile', { source: { format: 'pixelforge-autotile', version: 1, name: 'turf', tile: 2, palette: { g: '#0a0' }, template, frame: 'turf-{mask}' } });
  assert.equal(tiles.info.frames, 47);
  const scene = { format: 'pixelforge-scene', version: 1, name: 'field', width: 8, height: 6, assets: { turf: { revision: tiles.info.revision }, actor: { revision: compiled.info.revision } },
    instances: [{ name: 'ground', asset: 'turf', at: [0, 0], tilemap: { rows: ['tttt', 'tttt'], legend: { t: { frame: 'turf-{mask}', autotile: 'blob' } } } }, { name: 'hero', asset: 'actor', at: [4, 5], anchor: [2, 3], frame: 'left' }] };
  const view = await mcp.call('pixel_scene', { scene, scale: 2, export: true });
  assert.ok(!view.result.isError, JSON.stringify(view.info));
  assert.deepEqual(view.info.tilemaps, [{ name: 'ground', tiles: 8 }]);
  assert.ok(view.info.directory.startsWith(dir + path.sep)); assert.ok(view.info.files.includes('scene.png'));
  assert.equal(Buffer.from(view.result.content[1].data, 'base64').readUInt32BE(16), 16);
  const bad = await mcp.call('pixel_compile', { source: { format: 'other' } });
  assert.equal(bad.result.isError, true); assert.equal(bad.info.path, 'source.format');
  assert.equal(view.info.revision, undefined);
  const listed = (await mcp.request('tools/list', {})).result.tools;
  const recipeTools = listed.filter(tool => tool.inputSchema.properties.project);
  assert.ok(recipeTools.length);
  for (const tool of recipeTools) assert.ok(tool.inputSchema.properties.revision, tool.name);
  const sceneTool = listed.find(tool => tool.name === 'pixel_scene');
  assert.deepEqual(sceneTool.inputSchema.required, ['scene']);
  assert.equal(sceneTool.inputSchema.properties.revision, undefined);
  const craft = (await mcp.request('tools/call', { name: 'pixel_help', arguments: { topic: 'craft', name: 'MCP' } })).result.content[0].text;
  for (const advice of [instructions, craft]) {
    assert.match(advice, /scene manifest/i);
    assert.match(advice, /assets?[^.]*\{["`]?revision["`]?:/i);
  }
});

test('CLI and MCP cut the same editable pose source and render identical Godot files', async t => {
  const dir = await temp(t, 'cutout'), mcp = session({ directory: path.join(dir, 'mcp'), root: dir });
  t.after(() => { mcp.input.end(); return mcp.running; });
  await mcp.init();
  const png = await readFile(path.join(root, 'examples/sprite-walk.png'));
  await writeFile(path.join(dir, 'walker.png'), png);
  const cutout = { views: { right: { feet: [[12,23,5,8],[17,23,5,8]], mirror: true } } };
  const manifest = JSON.stringify(cutout);
  await writeFile(path.join(dir, 'cuts.json'), manifest);
  const cli = (...args) => spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), ...args], { cwd: dir, encoding: 'utf8' });
  const run = (...args) => {
    const result = cli(...args);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    return JSON.parse(result.stdout);
  };
  assert.notEqual(cli('import','walker.png','--cutout','cuts.json','--out','cuts.json','--force').status, 0);
  assert.equal(await readFile(path.join(dir, 'cuts.json'), 'utf8'), manifest);
  const saved = run('import','walker.png','--cutout','cuts.json','--out','walker.poses.json');
  const imported = await mcp.call('pixel_import', { path: 'walker.png', cutout });
  assert.ok(imported.info.ok, imported.info.error);
  assert.deepEqual(await readFile(imported.info.sourceFile), await readFile(path.resolve(dir, saved.source)));
  const review = await mcp.call('pixel_inspect', { revision: imported.info.sourceRevision, view: 'motion', animation: 'walk-left' });
  assert.ok(review.info.ok, review.info.error);
  assert.deepEqual(review.info.motion.cutout.profile, { opposite: 'walk-right', authored: false, exactMirror: true });
  // A generated mirror still starts from the supplied, unmirrored standing coordinates.
  const mask = { part: 'footA', pivot: [16,32], rects: [[12,23,5,8]] };
  await writeFile(path.join(dir, 'mask.png'), JSON.stringify(mask));
  const tracked = run('inspect','walker.poses.json','--motion','walk-left','--track','mask.png');
  const rpc = await mcp.call('pixel_inspect', { revision: imported.info.sourceRevision, view:'motion', animation:'walk-left', track:mask });
  assert.deepEqual(tracked.motion.cutout.track, rpc.info.motion.cutout.track);
  assert.ok(rpc.info.motion.cutout.track.passed);
  assert.ok(rpc.info.motion.cutout.track.checked > 0);
  assert.notEqual(cli('inspect','walker.poses.json','--motion','walk-left','--track','mask.png','--out','mask.png','--force').status, 0);
  assert.equal(await readFile(path.join(dir, 'mask.png'), 'utf8'), JSON.stringify(mask));
  const data = await mcp.call('pixel_import', { data: png.toString('base64'), name: 'walker', cutout });
  assert.equal(imported.info.revision, data.info.revision);
  run('compile','walker.poses.json','--out','walker.pixel.json');
  run('render','walker.pixel.json','--out','game');
  const rendered = await mcp.call('pixel_render', { revision: imported.info.revision });
  assert.ok(rendered.info.ok, rendered.info.error);
  for (const name of ['walker.png','walker.atlas.json','walker.tres'])
    assert.deepEqual(await readFile(path.join(rendered.info.directory, name)), await readFile(path.join(dir, 'game', name)));
});

test('MCP imports PNGs, applies overlays, explains topics and resolves palettes only inside its root', async t => {
  const dir = await temp(t, 'imports'), mcp = session({ directory: path.join(dir, 'out'), root: dir });
  await mcp.init();
  const png = encodePNG(new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]), 2, 1);
  const imported = await mcp.call('pixel_import', { data: png.toString('base64'), name: 'pair' });
  assert.equal(imported.info.provenance.lossless, true); assert.match(imported.info.revision, /^[a-f0-9]{12}$/);
  await writeFile(path.join(dir, 'pair.png'), png);
  assert.equal((await mcp.call('pixel_import', { path: 'pair.png' })).info.revision.length, 12);
  assert.equal((await mcp.call('pixel_import', { path: '../outside.png' })).info.path, 'path');
  const overlay = createOverlay(strip, [{ paint: 'frames[a]', value: [{ x: 0, y: 0, color: 'k' }] }]);
  const edited = structuredClone(strip); edited.frames[1].duration = 120;
  const patched = await mcp.call('pixel_patch', { project: edited, overlay });
  assert.equal(patched.info.rebased, true); assert.deepEqual(patched.info.frames.changed.map(f => f.frame), ['a']);
  assert.equal((await mcp.call('pixel_patch', { project: strip })).info.path, 'arguments');
  const topic = (await mcp.request('tools/call', { name: 'pixel_help', arguments: { topic: 'autotile', name: 'all' } })).result;
  assert.equal(JSON.parse(topic.content[0].text).title, 'Pixelbolt autotile template');
  await writeFile(path.join(dir, 'shared.json'), JSON.stringify({ palette: { k: '#123456', w: '#fff' } }));
  const linked = await mcp.call('pixel_validate', { project: { ...strip, palette: { $ref: 'shared.json', x: '#f0f' } } });
  assert.deepEqual(linked.info.resolved, ['shared.json']);
  const escaped = await mcp.call('pixel_validate', { project: { ...strip, palette: { $ref: '../elsewhere.json' } } });
  assert.equal(escaped.result.isError, true); assert.match(escaped.info.error, /must stay inside/);
  const tile = await mcp.call('pixel_inspect', { revision: linked.info.revision, view: 'tile', frames: ['a'] });
  assert.equal(tile.info.mode, 'tile'); assert.equal(tile.info.tiles[0].frame, 'a');
  mcp.input.end(); await mcp.running;
});

test('CLI resolves shared palettes, keeps the link when writing edits, builds autotiles and reports clipping', async t => {
  const dir = await temp(t, 'cli');
  const run = (...args) => spawnSync(process.execPath, ['bin/pixelbolt.js', ...args], { cwd: root, encoding: 'utf8' });
  await mkdir(path.join(dir, 'art'), { recursive: true });
  await writeFile(path.join(dir, 'palette.json'), JSON.stringify({ k: '#000000', r: '#ff0000' }));
  const recipe = { version: 1, name: 'linked', width: 3, height: 1, palette: { $ref: '../palette.json', g: '#00ff00' }, frames: [{ name: 'a', ops: [{ op: 'grid', rows: ['krg'] }, { op: 'pixel', x: 5, color: 'k' }] }] };
  await writeFile(path.join(dir, 'art', 'linked.json'), JSON.stringify(recipe));
  const validated = JSON.parse(run('validate', path.join(dir, 'art', 'linked.json')).stdout);
  assert.deepEqual(validated.clipping, [{ path: 'project.frames[0].ops[1]', pixels: 1 }]);
  assert.deepEqual(validated.resolved.map(file => path.resolve(root, file)), [path.join(dir, 'palette.json')]);
  await writeFile(path.join(dir, 'fix.json'), JSON.stringify([{ set: 'palette.b', value: '#0000ff' }, { remove: 'frames[a].ops[1]' }]));
  const patched = run('patch', path.join(dir, 'art', 'linked.json'), '--changes', path.join(dir, 'fix.json'), '--out', path.join(dir, 'art', 'fixed.json'));
  assert.equal(patched.status, 0, patched.stderr);
  assert.deepEqual(JSON.parse(await readFile(path.join(dir, 'art', 'fixed.json'), 'utf8')).palette, { $ref: '../palette.json', g: '#00ff00', b: '#0000ff' });
  const template = { format: 'pixelforge-autotile', version: 1, name: 'rock', tile: 2, mode: 'cardinal', palette: { $ref: 'palette.json' }, template: Array.from({ length: 6 }, () => 'kkrr'), frame: 'rock-{mask}' };
  await writeFile(path.join(dir, 'rock.autotile.json'), JSON.stringify(template));
  const built = run('autotile', path.join(dir, 'rock.autotile.json'), '--out', path.join(dir, 'art', 'rock.json'));
  assert.equal(built.status, 0, built.stderr);
  const rock = JSON.parse(await readFile(path.join(dir, 'art', 'rock.json'), 'utf8'));
  assert.equal(rock.frames.length, 16); assert.deepEqual(rock.palette, { $ref: '../palette.json' });
  const tiled = JSON.parse(run('inspect', path.join(dir, 'art', 'rock.json'), '--view', 'tile', '--frames', 'rock-15', '--out', path.join(dir, 'tile.png')).stdout);
  assert.equal(tiled.tiles[0].frame, 'rock-15'); assert.deepEqual(await readdir(dir).then(files => files.includes('tile.png')), true);
});

test('MCP compiles particle effects, explains the fx topic and previews cleanup patches', async t => {
  const dir = await temp(t, 'fx'), mcp = session({ directory: dir, root: dir });
  await mcp.init();
  const source = { format: 'pixelforge-fx', version: 1, name: 'sparks', width: 16, height: 16, palette: { w: '#fff', o: '#e83' }, symbols: { hot: ['w'], cool: ['o'] },
    effects: { pop: { frames: 4, seed: 5, emitters: [{ at: [8, 8], burst: 5, speed: [1, 2], life: 4, shapes: ['hot', 'cool'], trail: { color: 'o', length: 1 } }] } } };
  const compiled = await mcp.call('pixel_compile', { source, metadata: true });
  assert.ok(!compiled.result.isError, JSON.stringify(compiled.info));
  assert.deepEqual([compiled.info.frames, Object.keys(compiled.info.animations), compiled.info.metadata.effects.pop.emitters[0].spawned], [4, ['pop'], 5]);
  assert.equal(compiled.result.content[1].mimeType, 'image/png');
  const topic = (await mcp.request('tools/call', { name: 'pixel_help', arguments: { topic: 'fx', name: 'all' } })).result;
  assert.equal(JSON.parse(topic.content[0].text).title, 'Pixelbolt particle effects');
  const stair = { version: 1, name: 'stair', width: 5, height: 4, palette: { k: '#000' }, frames: [{ name: 'a', ops: [{ op: 'grid', rows: ['k....', 'kk...', '.kk..', '..k..'] }] }] };
  const inspected = await mcp.call('pixel_inspect', { project: stair, diagnostics: true });
  assert.deepEqual(inspected.info.diagnostics.frames[0], { frame: 'a', visible: 6, colors: 1, corners: 2, strays: 0 });
  const fixed = await mcp.call('pixel_patch', { revision: inspected.info.revision, changes: [{ cleanup: 'frames[a]', value: { corners: true } }] });
  assert.deepEqual(fixed.info.edits, [{ cleanup: 'frames[a]', at: 'frames[0]', pixels: 2, corners: 2, strays: 0 }]);
  assert.equal(fixed.info.frames.changed[0].pixels, 2);
  mcp.input.end(); await mcp.running;
});

test('MCP writes every fine body frame and sidecar in sequence order', async t => {
  const root = await temp(t, 'fine-body-frames'), directory = path.join(root, 'exports');
  const source = JSON.parse(await readFile(new URL('../examples/bouncing-pixel.bodies.json', import.meta.url), 'utf8'));
  const effect = Object.values(source.effects)[0];
  effect.frames = 8;
  effect.duration = 40;
  const sequence = { fps: 50, size: '400x360' };
  const expected = createBodiesSequence(source, sequence);
  const mcp = session({ root, directory });
  t.after(async () => { mcp.input.end(); await mcp.running; });
  await mcp.init();
  const { info: reply } = await mcp.call('pixel_compile', { source, sequence });
  assert.equal(reply.ok, true);
  assert.equal(reply.sequence.frames, 16);
  assert.equal(expected.info.differentFrames, 8);
  const output = path.join(reply.directory, 'sequence');
  assert.deepEqual((await readdir(output)).sort(), [...expected.files.keys()].sort());
  for (const [name, bytes] of expected.files) {
    assert.deepEqual(await readFile(path.join(output, name)), bytes, name);
  }
});
