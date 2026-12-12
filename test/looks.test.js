// A look beside others counts the drafts of an animation, and once it is taken for a new one (three drafts that
// differ in more than colour) `weak` stays until the eighth: the CLI counts by the look images in the folder
// (looks.js), the MCP server by its store, and a render says where its draft stands, as a problem of its check
// where it is checked against what was asked for.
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
// Ten frames of a square 16 pixels a side that crosses a canvas 48 by 32 and holds still in frames 5 to 8, with one
// more piece in frame 2, and a smaller square whose place makes each draft its own: nothing in it is small, thin,
// scattered or dim beside a shipped effect, and its start, its middle, its end, the frames that change least and
// its fullest frames are five different runs.
const names = Array.from({ length: 10 }, (_, index) => `f${index}`), across = [0, 2, 4, 6, 8, 10, 10, 10, 10, 12];
const draft = (mark, name = 'slide', loop = false) => ({ version: 1, name, width: 48, height: 32, palette: { a: '#ff8000' }, frames: names.map((frame, index) => ({ name: frame, ops: [{ op: 'rect', x: 2 + across[index], y: 2, w: 16, h: 16, color: 'a' }, { op: 'rect', x: 34, y: 2 + mark, w: 8, h: 8, color: 'a' }, ...(index === 2 ? [{ op: 'rect', x: 34, y: 22, w: 6, h: 6, color: 'a' }] : [])] })), animations: { play: { frames: names, loop } } });
const said = 'of twenty requests for one, each made three times over, blind judges marked those stopped at about four drafts 5.6 of 10, those stopped at about six 6.0 and those taken past eight 6.4', marks = said.replace(/\./g, '\\.');
// The part of it each draft is sent to look at enlarged, by turns.
const turns = [['its middle frames', '3-6'], ['how it starts', '0-3'], ['how it ends', '6-9'], ['the frames of it that change least', '5-8'], ['its fullest frames', '1-4'], ['its middle frames', '3-6'], ['how it starts', '0-3']];
const asked = { width: 48, height: 32, frames: 10 };
// What goes to the user with the one delivered.
const handed = count => `A new animation, ${count} drafts of it looked at beside shipped effects: the sentence written of each draft's weakest part is handed over with it, and what the weakest part of this one still is.`;
// And with one not taken for a new animation, of which fewer than eight drafts were looked at.
const few = count => `Rendered after ${count} draft${count === 1 ? '' : 's'} looked at beside shipped effects: in order for a shipped preset or example tuned to a request it covers, where an animation no preset covers takes eight or more before it is delivered.`;

test('a look image carries what it showed and stays the PNG it was; anything else says nothing', () => {
  const data = new Uint8Array(4 * 6 * 5).fill(200), png = encodePNG(data, 6, 5);
  const look = { name: 'slide', drafts: ['0123456789abcdef01', 'ba9876543210fedcba'] }, marked = embedLook(png, look);
  assert.deepEqual(lookOf(marked), look);
  const read = decodePNG(marked);
  assert.deepEqual([read.width, read.height, Buffer.from(read.data).equals(Buffer.from(data))], [6, 5, true]);
  // Written a second time, it is the second that is read: the chunk goes right after the header.
  assert.deepEqual(lookOf(embedLook(marked, { name: 'slide', drafts: ['ba9876543210fedcba'] })).drafts, ['ba9876543210fedcba']);
  // A PNG without one, a head cut short, a damaged one, a file that is no PNG and what is no buffer say nothing.
  assert.equal(lookOf(png), null);
  assert.equal(lookOf(marked.subarray(0, 60)), null);
  const damaged = Buffer.from(marked); damaged[60] ^= 1;
  assert.equal(lookOf(damaged), null);
  assert.equal(lookOf(Buffer.from('not a PNG at all, only text that is long enough to be taken for the head of one')), null);
  assert.equal(lookOf('text'), null);
  // A name outside ASCII comes back as it was, and a list too long to be read from the head is left out.
  const named = { name: 'éclat ✦', drafts: ['0123456789abcdef01'] };
  assert.deepEqual(lookOf(embedLook(png, named)), named);
  assert.ok(embedLook(png, { name: 'slide', drafts: Array.from({ length: 400 }, (_, index) => index.toString(16).padStart(18, '0')) }).equals(png));
  // A key of another length is not one of these.
  assert.equal(lookOf(embedLook(png, { name: 'slide', drafts: ['0123456789ab'] })), null);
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
    const reply = look(n), [what, frames] = turns[n - 1], zoom = `pixelbolt inspect v${n}\\.json --frames ${frames} --scale 8 --out v${n}\\.zoom\\.png`;
    const sentence = 'Then write down one sentence to hand over with it, "The weakest part of my row is \\.\\.\\." \\(the part that person would point at first: [^)]+\\)';
    if (n < 3) {
      // Two drafts in, it may be a preset tuned under a name of its own: nothing is said of drafts in `weak`, and
      // `next` has the closer look.
      assert.equal(reply.weak, undefined);
      assert.match(reply.next, new RegExp(`^Read the image as someone would who does not have the request and is not told which row is new: shapes that read at this size, beats, colour and finish\\. ${sentence}, and look at that part enlarged \\(${zoom} shows ${what}; give it the frames the part is in\\)\\. Draft ${n + 1}, in files of its own, fixes that part`));
    } else {
      // From the third that differs in more than colour it is a new animation's: the line is which draft this is,
      // that it clears only the floor, and what to do now. The first such line says once what it holds for and
      // what judges made of drafts.
      assert.match(reply.weak, new RegExp(`^v${n}\\.json is draft ${n} of the eight or more a new animation takes, and not yet one to deliver: its numbers clear only the floor \\(size, weight, light\\)\\.${n === 3 ? ` That holds whatever it shows and however it is drawn \\(the look images in its folder keep the count\\): ${marks}\\.` : ''} Now look at ${what} enlarged \\(${zoom}\\), write down the part a stranger would point at first \\(one sentence a draft, handed over with it\\), and fix that in draft ${n + 1}\\.$`));
      assert.match(reply.next, new RegExp(`^Read the image as someone would who does not have the request and is not told which row is new: shapes that read at this size, beats, colour and finish\\. ${sentence}\\. Draft ${n + 1}, in files of its own, fixes that part`));
      assert.ok(Object.keys(reply).indexOf('weak') < Object.keys(reply).indexOf('next'));
      // Looked at again, it does not say again what it said once.
      if (n === 3) assert.match(done('inspect', 'v3.json', '--beside', 'puff.json', '--out', 'v3.look.png', '--force').weak, /^v3\.json is draft 3 of the eight or more a new animation takes, and not yet one to deliver: its numbers clear only the floor \(size, weight, light\)\. Now look at /);
    }
    assert.ok(Object.keys(reply).indexOf('next') < Object.keys(reply).indexOf('cells'));
    // The closer look runs as it is given.
    assert.equal(done('inspect', `v${n}.json`, '--frames', frames, '--scale', '8', '--out', `v${n}.zoom.png`).ok, true);
  }
  // The same draft under another file name, beside other rows, is the same draft.
  await save('copy.json', draft(7));
  assert.match(done('inspect', 'copy.json', '--beside', 'puff.json,smoke-puff', '--out', 'copy.look.png').weak, /^copy\.json is draft 7 of the eight or more a new animation takes, /);
  // From the eighth on the line is gone, and what is left to say is when one is ready.
  const eighth = look(8);
  assert.equal(eighth.weak, undefined);
  assert.match(eighth.next, /^Draft 8 of slide looked at beside others\. Read the image as someone would who does not have the request and is not told which row is new: where your row is the weakest here, or has a part that person would point at first \(.+\), write that part down and fix it in the next draft, looked at this way again; where it has none, this one is ready to deliver, with the sentence written of each draft\. The rows under yours are what it is held to /);
  // What a look image says is in its first bytes, and it is still the image.
  const image = await readFile(path.join(dir, 'v3.look.png')), kept = lookOf(image.subarray(0, 4096));
  assert.deepEqual([kept.name, kept.drafts.length, decodePNG(image).width > 48], ['slide', 3, true]);
  assert.equal((await looksIn([dir, dir])).filter(each => each.name === 'slide').length, 9);
  // A render is where a draft is delivered. One that was not looked at says so, with the looks its animation has had;
  // the eighth looked at has nothing left to be told, its check passes, and the notes of that check say what goes
  // to the user with it.
  assert.match(done('render', 'v9.json', '--out', 'out9').weak, /^slide as it is rendered here has not been looked at beside shipped effects, where 8 earlier drafts of it have: pixelbolt inspect v9\.json --beside shipped --out v9\.look\.png\.$/);
  const last = done('render', 'v8.json', '--name', 'slide_sheet', '--out', 'out8', '--expect', JSON.stringify(asked));
  assert.deepEqual([last.name, last.weak, last.next, last.check.ok, last.check.problems, last.check.notes.at(-1)], ['slide_sheet', undefined, undefined, true, undefined, handed(8)]);
  assert.equal(done('render', 'v8.json', '--out', 'out8-plain').check.notes.at(-1), handed(8));
  // Checked against what was asked for, a render is a delivery: of a draft that was not looked at, that is a problem
  // of the check, said there and not in `weak` as well.
  const unlooked = done('render', 'v9.json', '--out', 'out9e', '--expect', JSON.stringify(asked));
  assert.deepEqual([unlooked.weak, unlooked.check.ok, unlooked.check.problems], [undefined, false, [{ file: 'slide.png, frames/ and animations/', asked: 'the draft delivered to be one that was looked at beside shipped effects', got: 'not looked at, where 8 earlier drafts of it were', fix: 'pixelbolt inspect v9.json --beside shipped --out v9.look.png, and do what its reply says before it is rendered again' }]]);
  assert.ok(!(unlooked.check.notes ?? []).some(note => note.startsWith('A new animation')));
  // Two drafts in, a render has no `weak` and no problem of drafts, checked or not: it may be a preset tuned,
  // delivered at its second. The notes of its check say how many were looked at and what that is in order for.
  // One not looked at is told of the look, as any animation is.
  await mkdir(path.join(dir, 'few'));
  const lookFew = n => done('inspect', `few/a${n}.json`, '--beside', 'puff.json', '--out', `few/a${n}.look.png`).weak;
  for (let n = 1; n <= 3; n++) await save(`few/a${n}.json`, draft(n, 'few'));
  assert.equal(lookFew(1), undefined);
  assert.deepEqual(done('render', 'few/a1.json', '--out', 'few/out-first').check.notes, [few(1)]);
  assert.equal(lookFew(2), undefined);
  const second = done('render', 'few/a2.json', '--out', 'few/out-second', '--expect', JSON.stringify(asked));
  assert.deepEqual([second.weak, second.next, second.check.ok, second.check.notes], [undefined, undefined, true, [few(2)]]);
  const third = done('render', 'few/a3.json', '--out', 'few/out-third', '--expect', JSON.stringify(asked));
  assert.deepEqual([third.weak, third.check.ok, third.check.notes], [undefined, true, undefined]);
  assert.match(third.next, /^An animation you built or changed is looked at beside shipped effects after every draft, /);
  // From the third that differs in more than colour it is a new animation's draft. One short of the eighth says how
  // many were looked at, whatever the export is called, and not what `next` would repeat: in `weak` where nothing
  // was asked for, and as the first problem of the check where something was.
  assert.match(lookFew(3), new RegExp(`^a3\\.json is draft 3 of the eight or more a new animation takes, and not yet one to deliver: its numbers clear only the floor \\(size, weight, light\\)\\. That holds whatever it shows and however it is drawn \\(the look images in its folder keep the count\\): ${marks}\\. Now look at how it ends enlarged `));
  const early = done('render', 'few/a3.json', '--name', 'few_sheet', '--out', 'few/out');
  assert.match(early.weak, new RegExp(`^few is rendered after 3 drafts looked at beside others, of the eight or more that an animation no preset covers takes before it is delivered \\(${marks}\\)\\. Rendered to deliver, it is early: the reply of its look says what the next draft fixes\\.$`));
  assert.deepEqual([early.next, early.check.ok, early.check.notes, Object.keys(early).indexOf('weak') < Object.keys(early).indexOf('check')], [undefined, undefined, undefined, true]);
  const gated = done('render', 'few/a3.json', '--name', 'few_sheet', '--out', 'few/out-asked', '--expect', JSON.stringify({ ...asked, frames: 12 }));
  assert.deepEqual([gated.weak, gated.next, gated.check.ok, gated.check.problems.length], [undefined, undefined, false, 2]);
  assert.deepEqual(gated.check.problems[0], { file: 'few_sheet.png, frames/ and animations/', asked: 'a new animation delivered after eight drafts or more looked at beside others', got: '3 drafts looked at', fix: `go on from the reply of this draft's look: draft 4 fixes the part it points at and is looked at the same way, and the eighth or a later one is rendered to deliver (${said})` });
  assert.equal(gated.check.problems[1].asked, 12);
  // The count follows an animation through its names. The copy named for the sheet a request asks for is the draft
  // its pixels are, and a later draft under that name, or under one that differs in case or punctuation, is the next.
  await save('few/few_sheet.json', draft(3, 'few_sheet'));
  assert.match(done('render', 'few/few_sheet.json', '--out', 'few/out-sheet').weak, /^few_sheet is rendered after 3 drafts looked at beside others, /);
  assert.equal(done('render', 'few/few_sheet.json', '--out', 'few/out-sheet-asked', '--expect', JSON.stringify(asked)).check.problems[0].got, '3 drafts looked at');
  await save('few/renamed.json', draft(3, 'another'));
  assert.match(done('render', 'few/renamed.json', '--out', 'few/out-renamed').weak, /^another is rendered after 3 drafts looked at beside others, /);
  await save('few/b4.json', draft(4, 'Few-Sheet'));
  assert.match(done('inspect', 'few/b4.json', '--beside', 'puff.json', '--out', 'few/b4.look.png').weak, /^b4\.json is draft 4 of the eight or more a new animation takes, and not yet one to deliver: its numbers clear only the floor \(size, weight, light\)\. Now look at the frames of it that change least enlarged \(pixelbolt inspect few\/b4\.json --frames 5-8 /);
  assert.match(done('render', 'few/a2.json', '--out', 'few/out-a2').weak, /^few is rendered after 4 drafts looked at beside others, of the eight /);
  // Another animation in the same folder is counted apart.
  await save('few/else.json', draft(5, 'spark'));
  assert.equal(done('inspect', 'few/else.json', '--beside', 'puff.json', '--out', 'few/else.look.png').weak, undefined);
  assert.deepEqual(lookOf(await readFile(path.join(dir, 'few/else.look.png'))).drafts.length, 1);
  // Drafts that differ in colour alone are drafts, and never make a new animation of what may be a preset recoloured:
  // the fourth of them is told nothing of drafts, and its render is checked for nothing but what was asked for.
  await mkdir(path.join(dir, 'hue'));
  for (const [n, color] of ['#ff8000', '#00a0ff', '#40ff40', '#ff40c0'].entries()) {
    await save(`hue/c${n + 1}.json`, { ...draft(1, 'hue'), palette: { a: color } });
    assert.equal(done('inspect', `hue/c${n + 1}.json`, '--beside', 'puff.json', '--out', `hue/c${n + 1}.look.png`).weak, undefined);
  }
  assert.equal(lookOf(await readFile(path.join(dir, 'hue/c4.look.png'))).drafts.length, 4);
  const tinted = done('render', 'hue/c4.json', '--out', 'hue/out', '--expect', JSON.stringify(asked));
  assert.deepEqual([tinted.weak, tinted.next, tinted.check.ok, tinted.check.notes], [undefined, undefined, true, [few(4)]]);
  // A look written over the last one keeps what that one said: three drafts, one image. Of a loop, the third is sent
  // to the turn of it, and those frames are taken as the line gives them.
  await mkdir(path.join(dir, 'one'));
  for (let n = 1; n <= 3; n++) {
    await save(`one/d${n}.json`, draft(n, 'over', true));
    const over = done('inspect', `one/d${n}.json`, '--beside', 'puff.json', '--out', 'one/look.png', '--force').weak;
    if (n < 3) assert.equal(over, undefined);
    else assert.match(over, /^d3\.json is draft 3 of the eight .+ Now look at the turn of its loop \(its last two frames, then its first two\) enlarged \(pixelbolt inspect one\/d3\.json --frames 8,9,0,1 --scale 8 --out one\/d3\.zoom\.png --force\), /);
  }
  assert.deepEqual(done('inspect', 'one/d3.json', '--frames', '8,9,0,1', '--scale', '8', '--out', 'one/d3.zoom.png').cells, ['f8, f9, f0, f1: 100 ms each']);
  // One that is measured weak is told what to change first, with the closer look in `next`; and once it is a new
  // animation's draft, which draft it is, after that.
  const thin = (name, y) => ({ ...draft(1, name), frames: names.map((frame, index) => ({ name: frame, ops: [{ op: 'rect', x: 2 + index, y, w: 30, h: 3, color: 'a' }] })) });
  for (const [n, y] of [2, 8, 14].entries()) await save(`thin${n + 1}.json`, thin('thin', y));
  const slim = n => done('inspect', `thin${n}.json`, '--beside', 'puff.json', '--out', `thin${n}.look.png`);
  const first = slim(1);
  assert.match(first.weak, /^thin1\.json, before any marks are given: .+ \(pixelbolt help craft "New effects", steps 5 and 6\)\.$/);
  assert.match(first.next, /\(the part that person would point at first: [^)]+\), and look at that part enlarged \(pixelbolt inspect thin1\.json --frames 3-6 --scale 8 --out thin1\.zoom\.png shows its middle frames; give it the frames the part is in\)\. Draft 2, in files of its own, /);
  slim(2);
  assert.match(slim(3).weak, /^thin3\.json, before any marks are given: .+ \(pixelbolt help craft "New effects", steps 5 and 6\)\. It is draft 3 of the eight or more a new animation takes before it is delivered\.$/);
  // A sheet of several animations is no draft of one: a look at one of them counts nothing.
  await save('pair.json', { ...draft(1, 'pair'), animations: { rise: { frames: names.slice(0, 5), loop: false }, fall: { frames: names.slice(5), loop: false } } });
  assert.doesNotMatch(done('inspect', 'pair.json', '--animation', 'rise', '--beside', 'smoke-puff', '--out', 'pair.look.png').weak ?? '', /draft/);
  assert.equal(lookOf(await readFile(path.join(dir, 'pair.look.png'))), null);
  // With no image written there is nothing to count by, and one never looked at beside others is told how, as before:
  // its check has nothing to say of drafts.
  const unseen = done('inspect', 'v9.json', '--beside', 'puff.json');
  assert.equal(unseen.weak, undefined);
  assert.match(unseen.next, /Then write down one sentence, "The weakest part of my row is \.\.\." \([^)]+\)\. The next draft, in files of its own, fixes that part .+ \(the shipped effects each took more\) before one is delivered, /);
  await mkdir(path.join(dir, 'new')); await save('new/fresh.json', draft(1, 'fresh'));
  const fresh = done('render', 'new/fresh.json', '--out', 'new/out', '--expect', JSON.stringify(asked));
  assert.deepEqual([fresh.weak, fresh.check.ok], [undefined, true]);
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
  // Two drafts in, nothing is said of drafts in `weak`; the closer look is in `next`, named as this server takes it,
  // and the frames are taken as written.
  const first = await tool('pixel_inspect', { project: draft(1), beside: ['shipped'] });
  assert.equal(first.weak, undefined);
  assert.match(first.next, /^Read the image as someone would [^)]+\), and look at that part enlarged \(pixel_inspect with this revision, "frames": \["3-6"\] and "scale": 8 shows its middle frames; give it the frames the part is in\)\. Draft 2, in files of its own, .+ whatever they show: pixel_compile with "preset": "<name>" gives another of its kind as a revision to put in "beside" \(pixel_help with topic "presets" and find lists them\)\.$/);
  assert.equal((await tool('pixel_inspect', { revision: first.revision, frames: ['3-6'], scale: 8 })).ok, true);
  // Looked at again it is the same draft; the next one is the second, beside a revision as much as beside "shipped".
  assert.match((await tool('pixel_inspect', { revision: first.revision, beside: ['shipped'] })).next, /\)\. Draft 2, in files of its own, /);
  const puff = (await tool('pixel_compile', { preset: 'smoke-puff' })).revision;
  const second = await tool('pixel_inspect', { project: draft(2), beside: [puff] });
  assert.equal(second.weak, undefined);
  assert.match(second.next, /\)\. Draft 3, in files of its own, /);
  // A render then says nothing of drafts, checked or not: it may be a preset tuned. One not looked at is told of
  // the look, as any animation is.
  const early = await tool('pixel_render', { revision: second.revision });
  assert.deepEqual([early.weak, early.next, early.check.notes], [undefined, undefined, [few(2)]]);
  const passed = await tool('pixel_render', { revision: second.revision, expect: asked });
  assert.deepEqual([passed.weak, passed.check.ok, passed.check.notes], [undefined, true, [few(2)]]);
  const third = await tool('pixel_render', { project: draft(3), expect: asked });
  assert.deepEqual([third.weak, third.check.ok], [undefined, true]);
  assert.match(third.next, /^An animation you built or changed is looked at beside shipped effects after every draft, /);
  // The count is in the store, not in the server: another one on the same directory goes on from it. The third that
  // differs in more than colour is a new animation's draft, and its line says once what that holds for.
  const other = start();
  await other.ready;
  const late = await other.tool('pixel_inspect', { project: draft(3), beside: ['shipped'] });
  assert.match(late.weak, new RegExp(`^This is draft 3 of the eight or more a new animation takes, and not yet one to deliver: its numbers clear only the floor \\(size, weight, light\\)\\. That holds whatever it shows and however it is drawn: ${marks}\\. Now look at how it ends enlarged \\(pixel_inspect with this revision, "frames": \\["6-9"\\] and "scale": 8\\), write down the part a stranger would point at first \\(one sentence a draft, handed over with it\\), and fix that in draft 4\\.$`));
  // From then on a render checked against what was asked for is a delivery: one short of the eighth, and one that was
  // not looked at, are the first problem of its check, and `weak` does not say it again.
  const gated = await tool('pixel_render', { revision: late.revision, expect: asked });
  assert.deepEqual([gated.weak, gated.check.ok, gated.check.problems.length, gated.check.problems[0].asked, gated.check.problems[0].got], [undefined, false, 1, 'a new animation delivered after eight drafts or more looked at beside others', '3 drafts looked at']);
  assert.match((await tool('pixel_render', { revision: late.revision })).weak, /^slide is rendered after 3 drafts looked at beside others, of the eight or more that an animation no preset covers takes before it is delivered \(.+\)\. Rendered to deliver, it is early: the reply of its look says what the next draft fixes\.$/);
  assert.deepEqual((await tool('pixel_render', { project: draft(4), expect: asked })).check.problems.map(problem => [problem.got, problem.fix]), [['not looked at, where 3 earlier drafts of it were', 'pixel_inspect with this revision and "beside": ["shipped"], and do what its reply says before it is rendered again']]);
  assert.match((await tool('pixel_render', { project: draft(4) })).weak, /^slide as it is rendered here has not been looked at beside shipped effects, where 3 earlier drafts of it have: pixel_inspect with this revision and "beside": \["shipped"\]\.$/);
  // Under the name of the sheet it is delivered as, it is the draft its pixels are.
  assert.match((await tool('pixel_render', { project: draft(2, 'slide_sheet') })).weak, /^slide_sheet is rendered after 3 drafts looked at beside others, /);
  // A shipped preset by its name is no draft, and neither is a plain look.
  const shipped = await tool('pixel_inspect', { revision: (await tool('pixel_compile', { preset: 'ice-shatter' })).revision, beside: [puff] });
  assert.equal(shipped.weak, undefined);
  assert.match((await tool('pixel_inspect', { project: draft(4) })).next, /^An animation you built or changed is looked at beside shipped effects after every draft, /);
  // The eighth looked at is delivered with a note of what goes to the user with it.
  let eighth;
  for (let n = 4; n <= 8; n++) eighth = await tool('pixel_inspect', { project: draft(n), beside: ['shipped'] });
  assert.equal(eighth.weak, undefined);
  const delivered = await tool('pixel_render', { revision: eighth.revision, expect: asked });
  assert.deepEqual([delivered.weak, delivered.check.ok, delivered.check.notes.at(-1)], [undefined, true, handed(8)]);
});
