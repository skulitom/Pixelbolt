// A look beside others counts the drafts of a new animation, and `weak` stays until the eighth: the CLI counts by
// the look images in the folder (looks.js), the MCP server by its store, and a render says where its draft stands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { PassThrough } from 'node:stream';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG } from '../src/index.js';
import { encodePNG } from '../src/png.js';
import { embedLook, lookOf, looksIn } from '../src/looks.js';
import { startMCP } from '../src/mcp.js';

const root = fileURLToPath(new URL('../', import.meta.url));
// Six frames of a square 16 pixels a side that slides over a canvas 48 by 32, and a smaller one whose place makes
// each draft its own: nothing in it is small, thin, scattered or dim beside a shipped effect.
const names = Array.from({ length: 6 }, (_, index) => `f${index}`);
const draft = (mark, name = 'slide') => ({ version: 1, name, width: 48, height: 32, palette: { a: '#ff8000' }, frames: names.map((frame, index) => ({ name: frame, ops: [{ op: 'rect', x: 2 + index, y: 2, w: 16, h: 16, color: 'a' }, { op: 'rect', x: 30, y: 2 + mark, w: 8, h: 8, color: 'a' }] })), animations: { play: { frames: names, loop: false } } });
const marks = 'of twenty requests for one, each made three times over, blind judges marked those stopped at about four drafts 5\\.6 of 10, those stopped at about six 6\\.0 and those taken past eight 6\\.4';

test('a look image carries what it showed and stays the PNG it was; anything else says nothing', () => {
  const data = new Uint8Array(4 * 6 * 5).fill(200), png = encodePNG(data, 6, 5);
  const look = { name: 'slide', drafts: ['0123456789ab', 'ba9876543210'] }, marked = embedLook(png, look);
  assert.deepEqual(lookOf(marked), look);
  const read = decodePNG(marked);
  assert.deepEqual([read.width, read.height, Buffer.from(read.data).equals(Buffer.from(data))], [6, 5, true]);
  // Written a second time, it is the second that is read: the chunk goes right after the header.
  assert.deepEqual(lookOf(embedLook(marked, { name: 'slide', drafts: ['ba9876543210'] })).drafts, ['ba9876543210']);
  // A PNG without one, a head cut short, a damaged one, a file that is no PNG and what is no buffer say nothing.
  assert.equal(lookOf(png), null);
  assert.equal(lookOf(marked.subarray(0, 60)), null);
  const damaged = Buffer.from(marked); damaged[60] ^= 1;
  assert.equal(lookOf(damaged), null);
  assert.equal(lookOf(Buffer.from('not a PNG at all, only text that is long enough to be taken for the head of one')), null);
  assert.equal(lookOf('text'), null);
  // A name outside ASCII comes back as it was, and a list too long to be read from the head is left out.
  const named = { name: 'éclat ✦', drafts: ['0123456789ab'] };
  assert.deepEqual(lookOf(embedLook(png, named)), named);
  assert.ok(embedLook(png, { name: 'slide', drafts: Array.from({ length: 400 }, (_, index) => index.toString(16).padStart(12, '0')) }).equals(png));
});

test('inspect --beside counts the drafts of a new animation by the look images, and render says where one stands', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-looks-')); t.after(() => rm(dir, { recursive: true, force: true }));
  const cli = (...args) => spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), ...args], { encoding: 'utf8', cwd: dir });
  const done = (...args) => { const result = cli(...args); assert.equal(result.status, 0, result.stderr + result.stdout); return JSON.parse(result.stdout); };
  const save = (file, recipe) => writeFile(path.join(dir, file), JSON.stringify(recipe));
  done('compile', '--preset', 'smoke-puff', '--out', 'puff.json');
  for (let n = 1; n <= 9; n++) await save(`v${n}.json`, draft(n));
  // The first beside the shipped effects nearest it, the rest beside one named: any look beside others counts.
  const look = n => done('inspect', `v${n}.json`, '--beside', n === 1 ? 'shipped' : 'puff.json', '--out', `v${n}.look.png`);
  for (let n = 1; n <= 7; n++) {
    const reply = look(n);
    assert.match(reply.weak, new RegExp(`^v${n}\\.json is draft ${n} of slide looked at beside others, by the look images in its folder, and not yet one to deliver\\. Nothing measured is short beside the rows under it, which is the floor \\(size, weight, light\\) and not the finish: shape, beats and colour are read from the image\\. An animation no preset covers, whatever it shows and however it is drawn, is delivered after eight drafts or more: ${marks}, and the agents who stopped named the weak part of what they delivered in their own reports\\. \`next\` says what to do with this draft\\.$`));
    assert.match(reply.next, new RegExp(`, and look at that part enlarged \\(pixelbolt inspect v${n}\\.json --frames 1-4 --scale 8 --out v${n}\\.zoom\\.png, with the frames it is in\\)\\. Draft ${n + 1}, in files of its own, fixes that part`));
    assert.ok(Object.keys(reply).indexOf('weak') < Object.keys(reply).indexOf('next') && Object.keys(reply).indexOf('next') < Object.keys(reply).indexOf('cells'));
  }
  // The same draft under another file name, beside other rows, is the same draft; and the closer look runs as written.
  await save('copy.json', draft(7));
  assert.match(done('inspect', 'copy.json', '--beside', 'puff.json,smoke-puff', '--out', 'copy.look.png').weak, /^copy\.json is draft 7 of slide looked at beside others, /);
  assert.equal(done('inspect', 'v7.json', '--frames', '1-4', '--scale', '8', '--out', 'v7.zoom.png').ok, true);
  // From the eighth on the line is gone, and what is left to say is when one is ready.
  const eighth = look(8);
  assert.equal(eighth.weak, undefined);
  assert.match(eighth.next, /^Draft 8 of slide looked at beside others\. Read the image as someone would who does not have the request and is not told which row is new: where your row is the weakest here, or has a part that person would point at first \(.+\), write that part down and fix it in the next draft, looked at this way again; where it has none, this one is ready to deliver\. The rows under yours are what it is held to /);
  // What a look image says is in its first bytes, and it is still the image.
  const image = await readFile(path.join(dir, 'v3.look.png')), said = lookOf(image.subarray(0, 4096));
  assert.deepEqual([said.name, said.drafts.length, decodePNG(image).width > 48], ['slide', 3, true]);
  assert.equal((await looksIn([dir, dir])).filter(each => each.name === 'slide').length, 9);
  // A render is where a draft is delivered. One that was not looked at says so, with the looks its animation has had;
  // the eighth looked at has nothing left to be told.
  assert.match(done('render', 'v9.json', '--out', 'out9').weak, /^slide as it is rendered here has not been looked at beside shipped effects, where 8 earlier drafts of it have: pixelbolt inspect v9\.json --beside shipped --out v9\.look\.png\.$/);
  const last = done('render', 'v8.json', '--name', 'slide_sheet', '--out', 'out8');
  assert.deepEqual([last.name, last.weak, last.next], ['slide_sheet', undefined, undefined]);
  // One short of the eighth says which it is, whatever the export is called, and not what `next` would repeat.
  await mkdir(path.join(dir, 'few'));
  for (let n = 1; n <= 3; n++) { await save(`few/a${n}.json`, draft(n, 'few')); assert.match(done('inspect', `few/a${n}.json`, '--beside', 'puff.json', '--out', `few/a${n}.look.png`).weak, new RegExp(`^a${n}\\.json is draft ${n} of few looked`)); }
  const early = done('render', 'few/a3.json', '--name', 'few_sheet', '--out', 'few/out');
  assert.match(early.weak, new RegExp(`^few is rendered after 3 drafts looked at beside others, of the eight or more that an animation no preset covers takes before it is delivered \\(${marks}\\)\\. Rendered to deliver, it is early: the reply of its look says what the next draft fixes\\.$`));
  assert.deepEqual([early.next, Object.keys(early).indexOf('weak') < Object.keys(early).indexOf('check')], [undefined, true]);
  // The count follows an animation through its names. The copy named for the sheet a request asks for is the draft
  // its pixels are, and a later draft under that name, or under one that differs in case or punctuation, is the next.
  await save('few/few_sheet.json', draft(3, 'few_sheet'));
  assert.match(done('render', 'few/few_sheet.json', '--out', 'few/out-sheet').weak, /^few_sheet is rendered after 3 drafts looked at beside others, /);
  await save('few/renamed.json', draft(3, 'another'));
  assert.match(done('render', 'few/renamed.json', '--out', 'few/out-renamed').weak, /^another is rendered after 3 drafts looked at beside others, /);
  await save('few/b4.json', draft(4, 'Few-Sheet'));
  assert.match(done('inspect', 'few/b4.json', '--beside', 'puff.json', '--out', 'few/b4.look.png').weak, /^b4\.json is draft 4 of Few-Sheet looked at beside others, /);
  assert.match(done('render', 'few/a2.json', '--out', 'few/out-a2').weak, /^few is rendered after 4 drafts looked at beside others, /);
  // Another animation in the same folder is counted apart.
  await save('few/else.json', draft(5, 'spark'));
  assert.match(done('inspect', 'few/else.json', '--beside', 'puff.json', '--out', 'few/else.look.png').weak, /^else\.json is draft 1 of spark looked at beside others, /);
  // A look written over the last one keeps what that one said: three drafts, one image.
  await mkdir(path.join(dir, 'one'));
  for (let n = 1; n <= 3; n++) { await save(`one/d${n}.json`, draft(n, 'over')); assert.match(done('inspect', `one/d${n}.json`, '--beside', 'puff.json', '--out', 'one/look.png', '--force').weak, new RegExp(`^d${n}\\.json is draft ${n} of over looked`)); }
  // One that is measured weak is told what to change first, and then which draft it is.
  await save('thin.json', { ...draft(1, 'thin'), frames: names.map((frame, index) => ({ name: frame, ops: [{ op: 'rect', x: 2 + index, y: 2, w: 30, h: 3, color: 'a' }] })) });
  assert.match(done('inspect', 'thin.json', '--beside', 'puff.json', '--out', 'thin.look.png').weak, /^thin\.json, before any marks are given: .+ \(pixelbolt help craft "New effects", steps 5 and 6\)\. It is draft 1 of thin looked at beside others, by the look images in its folder, of the eight or more that an animation no preset covers takes before it is delivered \(`next`\)\.$/);
  // With no image written there is nothing to count by, and one never looked at beside others is told how, as before.
  const unseen = done('inspect', 'v9.json', '--beside', 'puff.json');
  assert.equal(unseen.weak, undefined);
  assert.match(unseen.next, /\)\. The next draft, in files of its own, fixes that part .+ \(the shipped effects each took more\) before one is delivered, /);
  await mkdir(path.join(dir, 'new')); await save('new/fresh.json', draft(1, 'fresh'));
  const fresh = done('render', 'new/fresh.json', '--out', 'new/out');
  assert.equal(fresh.weak, undefined);
  assert.match(fresh.next, /^An animation you built or changed is looked at beside shipped effects after every draft, /);
  // A recipe that goes by a shipped preset's name is that preset, not a draft: its look counts nothing.
  done('compile', '--preset', 'ice-shatter', '--out', 'shatter.json');
  assert.equal(done('inspect', 'shatter.json', '--beside', 'puff.json', '--out', 'shatter.look.png').weak, undefined);
  assert.equal(lookOf(await readFile(path.join(dir, 'shatter.look.png'))), null);
});

test('pixel_inspect counts the drafts looked at over MCP in the server\'s store, and pixel_render says where one stands', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-looks-mcp-')); t.after(() => rm(dir, { recursive: true, force: true }));
  const start = () => {
    const input = new PassThrough(), output = new PassThrough(), waiting = new Map();
    let buffer = '', id = 0;
    output.on('data', chunk => { buffer += chunk; for (let end; (end = buffer.indexOf('\n')) !== -1; buffer = buffer.slice(end + 1)) { const message = JSON.parse(buffer.slice(0, end)); waiting.get(message.id)?.(message); } });
    startMCP({ input, output, root: dir, directory: path.join(dir, 'output') }); t.after(() => input.end());
    const call = (method, params) => new Promise(resolve => { waiting.set(++id, resolve); input.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
    return { ready: call('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'looks-test', version: '1' } }), tool: async (name, args) => JSON.parse((await call('tools/call', { name, arguments: args })).result.content[0].text) };
  };
  const { ready, tool } = start();
  await ready;
  const first = await tool('pixel_inspect', { project: draft(1), beside: ['shipped'] });
  assert.match(first.weak, new RegExp(`^This is draft 1 of slide looked at beside others, and not yet one to deliver\\. Nothing measured is short beside the rows under it, .+ is delivered after eight drafts or more: ${marks}, `));
  // The closer look and the rows of its kind are named as this server takes them, and the frames are taken as written.
  assert.match(first.next, /, and look at that part enlarged \(pixel_inspect with this revision, "frames": \["1-4"\] and "scale": 8, with the frames it is in\)\. Draft 2, in files of its own, .+ whatever they show: pixel_compile with "preset": "<name>" gives another of its kind as a revision to put in "beside" \(pixel_help with topic "presets" and find lists them\)\.$/);
  assert.equal((await tool('pixel_inspect', { revision: first.revision, frames: ['1-4'], scale: 8 })).ok, true);
  // Looked at again it is the same draft; the next one is the second, beside a revision as much as beside "shipped".
  assert.match((await tool('pixel_inspect', { revision: first.revision, beside: ['shipped'] })).weak, /^This is draft 1 of slide looked/);
  const puff = (await tool('pixel_compile', { preset: 'smoke-puff' })).revision;
  const second = await tool('pixel_inspect', { project: draft(2), beside: [puff] });
  assert.match(second.weak, /^This is draft 2 of slide looked/);
  // A render of a draft short of the eighth says which it is, and of one not looked at that it was not.
  const early = await tool('pixel_render', { revision: second.revision });
  assert.match(early.weak, /^slide is rendered after 2 drafts looked at beside others, of the eight or more that an animation no preset covers takes before it is delivered \(.+\)\. Rendered to deliver, it is early: the reply of its look says what the next draft fixes\.$/);
  assert.equal(early.next, undefined);
  assert.match((await tool('pixel_render', { project: draft(3) })).weak, /^slide as it is rendered here has not been looked at beside shipped effects, where 2 earlier drafts of it have: pixel_inspect with this revision and "beside": \["shipped"\]\.$/);
  // Under the name of the sheet it is delivered as, it is the draft its pixels are.
  assert.match((await tool('pixel_render', { project: draft(2, 'slide_sheet') })).weak, /^slide_sheet is rendered after 2 drafts looked at beside others, /);
  // The count is in the store, not in the server: another one on the same directory goes on from it.
  const other = start();
  await other.ready;
  assert.match((await other.tool('pixel_inspect', { project: draft(3), beside: ['shipped'] })).weak, /^This is draft 3 of slide looked/);
  // A shipped preset by its name is no draft, and neither is a plain look.
  const shipped = await tool('pixel_inspect', { revision: (await tool('pixel_compile', { preset: 'ice-shatter' })).revision, beside: [puff] });
  assert.equal(shipped.weak, undefined);
  assert.match((await tool('pixel_inspect', { project: draft(4) })).next, /^An animation you built or changed is looked at beside shipped effects after every draft, /);
  assert.match((await tool('pixel_inspect', { project: draft(4), beside: ['shipped'] })).weak, /^This is draft 4 of slide looked/);
});
