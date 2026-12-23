// A look beside others counts the drafts of a new animation, and `weak` stays until the eighth: the CLI counts by
// the look images in the folder (looks.js), the MCP server by its store, and a render says where its draft stands,
// as a problem of its check where it is checked against what was asked for. Which animation is new is told by its
// frames: a shipped preset's drawing, in whatever colours, timing, frames or canvas, is no draft; one that keeps a
// quarter of a preset's frames is told what each kind takes until its third draft that differs in more than colour;
// any other is a new animation's from its first look.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { PassThrough } from 'node:stream';
import { createInterface } from 'node:readline';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG, renderProject } from '../src/index.js';
import { pictured } from '../src/actions.js';
import { loadPreset, presetEntries } from '../src/presets.js';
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
// The same canvas with six squares 8 pixels a side that shift by a pixel, and with `lead` one body larger than all
// of them together: several small things with nothing to belong to, and the same with something that leads.
const pieces = (name, lead) => ({ ...draft(1, name), frames: names.map((frame, index) => ({ name: frame, ops: [[1, 2], [11, 2], [21, 2], [31, 2], [1, 14], [11, 14]].map(([x, y], at) => ({ op: 'rect', x: x + (index & 1), y, w: 8, h: 8, color: 'a' })).concat(lead ? [{ op: 'rect', x: 22, y: 12, w: 24, h: 19, color: 'a' }] : []) })) });
const said = 'of twenty requests for one, each made three times over, blind judges marked those stopped at about four drafts 5.6 of 10, those stopped at about six 6.0 and those taken past eight 6.4', marks = said.replace(/\./g, '\\.');
// The part of it each draft is sent to look at enlarged, by turns, and what it is asked of those frames: a kind of
// fault each turn.
const asks = {
  middle: 'would someone who never read the request name the thing from these alone, is each a step of it, and does each part stand off a dark scene and off the part it lies on \\(no see-through mud, no blur or dither that reads as noise\\)\\?',
  start: 'does the thing start whole and inside the frame \\(nothing cut by an edge, no stub of it\\), on a shape that reads at once\\?',
  end: 'does it end clean, with nothing left hanging and no lump or speck where the thing was\\?',
  loop: 'does the loop turn without a jump, nothing popping in whole or gone at once\\?',
  still: 'is each a different step, and is the thing in any of them a stick, a sliver or a lump\\?',
  full: 'do its pieces stay apart \\(none touching or blurring into the next\\), does any glow read as light and not as mud or bands, and is there one place to look\\?'
};
const turns = [['its middle frames', '3-6', asks.middle], ['how it starts', '0-3', asks.start], ['how it ends', '6-9', asks.end], ['the frames of it that change least', '5-8', asks.still], ['its fullest frames', '1-4', asks.full], ['its middle frames', '3-6', asks.middle], ['how it starts', '0-3', asks.start]];
// A look of frames that were looked at before says that it adds no draft.
const relooked = ' \\(its frames were looked at before, so this look adds none\\)';
const asked = { width: 48, height: 32, frames: 10 };
// What a draft that keeps part of a shipped preset's frames is told: it may be that preset, changed.
const tuned = 'a shipped preset changed for a request it covers takes two';
const unsure = `looked at beside others, of the eight or more a new animation takes before it is delivered \\(${tuned}\\)`;
// What one that keeps none of them is told, from its first look.
const flat = 'of the eight or more a new animation takes, and not yet one to deliver';
// What the line asks for at every draft, and what `next` says after an animation's first look: beside that line,
// only how the image is read and where the next draft goes.
const sentence = 'Write down the part a stranger would point at first \\(one sentence a draft, handed over with it\\) and the three words that stranger would call the row';
// What the request is read for once more before one is delivered.
const request = 'everything it names is there, as many, in the colours and in the order it gives, and nothing it did not name is drawn where the game\'s own art goes \\(a ground, a base, a backdrop\\)';
// What a draft of several small things with nothing to belong to is told.
const apartAgain = (frames, drawn) => `In ${frames} of the ${drawn} frames it draws in it is several small things with nothing to belong to \\(4 pieces or more, none of them half of what is drawn\\): one of them near and large gives the eye something to follow, and no ground, base or line joining them that the request does not name \\(pixelbolt help craft "New effects", step 5, "Many small things"\\)\\.`;
const apart = (frames, drawn, help = 'pixelbolt help craft "New effects"') => `In ${frames} of the ${drawn} frames it draws in, it is 4 pieces or more with none of them half of what is drawn: several small things with nothing to belong to, which people who do not have the request call specks or clutter, whatever they are\\. Give the eye one thing to follow: one of them drawn near and large and kept in view through the whole action, and what the request says they land on or come out of, but no ground, base or line joining them that it does not name; pieces it names that make one shape \\(four brackets round a target\\) are each drawn larger instead \\(${help}, step 5, "Many small things"\\)\\.`;
const again = draft => `As at its first look, read the image as someone would who does not have the request and is not told which row is new; draft ${draft} goes in files of its own.`;
// What goes to the user with a new animation delivered, and what a look says of a shipped preset's drawing.
const handed = count => `A new animation, ${count} drafts of it looked at beside shipped effects: the sentence written of each draft's weakest part is handed over with it, with the three words a stranger would call each, and what the weakest part of this one still is.`;
const shippedNext = 'Its frames are a shipped preset\'s, whatever the colours, timing or canvas, so it is no draft of a new animation: compare it with what the request names (the subject, how it moves, its size and colours), and tune what differs.';
// What the check of a render says of a new animation short of its eighth draft.
const short = (count, file = 'slide') => ({ file: `${file}.png, frames/ and animations/`, asked: 'a new animation delivered after eight drafts or more looked at beside others', got: `${count} draft${count === 1 ? '' : 's'} looked at`, fix: `go on from the reply of this draft's look: draft ${count + 1} fixes the part it points at and is looked at the same way, and the eighth or a later one is rendered to deliver (${said})` });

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
    const reply = look(n), [what, frames, ask] = turns[n - 1];
    // The line is which draft this is, that it clears only the floor, and what to do now; the first says once why it
    // is a new animation's, what that holds for, what judges made of drafts and what its render is held to.
    assert.match(reply.weak, new RegExp(`^v${n}\\.json is draft ${n} ${flat}: its numbers clear only the floor \\(size, weight, light\\)\\.${n === 1 ? ` No shipped preset draws these frames, so that holds whatever it shows and however it is drawn \\(the look images in its folder keep the count\\): ${marks}\\. Until the eighth, a render checked against the request fails that check\\.` : ''} Now look at ${what} enlarged \\(pixelbolt inspect v${n}\\.json --frames ${frames} --scale 8 --out v${n}\\.zoom\\.png\\): ${ask} ${sentence}, and fix that part in draft ${n + 1}\\.$`));
    // `next` is in full at the first look, and after it one sentence of what the line does not say.
    if (n === 1) assert.match(reply.next, new RegExp(`^Read the image as someone would who does not have the request and is not told which row is new: shapes that read at this size, beats, colour and finish\\. Then write down, to hand over with it, one sentence, "The weakest part of my row is \\.\\.\\." \\(the part that person would point at first: [^)]+\\), and the three words that person would call your row: where those are not the request's subject, the drafts that follow change the drawing until they are\\. Draft 2, in files of its own, fixes that part or replaces it with a piece of a shipped effect, and is looked at this way again\\. The one delivered, from the eighth on, is not the weakest row here, or has no part left that such a person would point at, and it shows the request: ${request}\\. The rows under yours are what it is held to `));
    else assert.equal(reply.next, again(n + 1));
    assert.ok(Object.keys(reply).indexOf('weak') < Object.keys(reply).indexOf('next') && Object.keys(reply).indexOf('next') < Object.keys(reply).indexOf('cells'));
    // The closer look runs as the line gives it.
    assert.equal(done('inspect', `v${n}.json`, '--frames', frames, '--scale', '8', '--out', `v${n}.zoom.png`).ok, true);
  }
  // Looked at again, the first does not say again what it said once, and says that the look adds no draft.
  assert.match(done('inspect', 'v1.json', '--beside', 'puff.json', '--out', 'v1.look.png', '--force').weak, new RegExp(`^v1\\.json is draft 7 of the eight or more a new animation takes${relooked}, and not yet one to deliver: its numbers clear only the floor \\(size, weight, light\\)\\. Now look at `));
  // The same draft under another file name, beside other rows, is the same draft.
  await save('copy.json', draft(7));
  assert.match(done('inspect', 'copy.json', '--beside', 'puff.json,smoke-puff', '--out', 'copy.look.png').weak, new RegExp(`^copy\\.json is draft 7 of the eight or more a new animation takes${relooked}, `));
  // From the eighth on the line is gone, and what is left to say is when one is ready.
  const eighth = look(8);
  assert.equal(eighth.weak, undefined);
  // It goes on sending each draft to four frames with a question, and has the request read once more before one goes.
  assert.match(eighth.next, new RegExp(`^Draft 8 of slide looked at beside others\\. Read the image as someone would who does not have the request and is not told which row is new, and look at how it ends enlarged \\(pixelbolt inspect v8\\.json --frames 6-9 --scale 8 --out v8\\.zoom\\.png\\): ${asks.end} Where your row is the weakest here, or has a part that person would point at first \\(.+\\), write that part down and fix it in the next draft, looked at this way again\\. Where it has none and the three words that person would call your row are the request's subject, read the request once more beside the frames: ${request}\\. Then this one is ready to deliver, with the sentence and the three words written of each draft; a spell, an attack or an explosion is also shown staged, in a second file: a caster, a target and lit ground \\(pixelbolt help craft Effects\\)\\. The rows under yours are what it is held to `));
  // What a look image says is in its first bytes, and it is still the image.
  const image = await readFile(path.join(dir, 'v3.look.png')), kept = lookOf(image.subarray(0, 4096));
  assert.deepEqual([kept.name, kept.drafts.length, decodePNG(image).width > 48], ['slide', 3, true]);
  assert.equal((await looksIn([dir, dir])).filter(each => each.name === 'slide').length, 9);
  // A render is where a draft is delivered. One that was not looked at says so, with the looks its animation has had;
  // the eighth looked at has nothing left to be told, its check passes, and the notes of that check say what goes to
  // the user with it.
  assert.match(done('render', 'v9.json', '--out', 'out9').weak, /^slide as it is rendered here has not been looked at beside shipped effects, where 8 earlier drafts of it have: pixelbolt inspect v9\.json --beside shipped --out v9\.look\.png\.$/);
  const last = done('render', 'v8.json', '--name', 'slide_sheet', '--out', 'out8', '--expect', JSON.stringify(asked));
  assert.deepEqual([last.name, last.weak, last.next, last.check.ok, last.check.problems, last.check.notes.at(-1)], ['slide_sheet', undefined, undefined, true, undefined, handed(8)]);
  assert.equal(done('render', 'v8.json', '--out', 'out8-plain').check.notes.at(-1), handed(8));
  // Checked against what was asked for, a render is a delivery: of a draft that was not looked at, that is a problem
  // of the check, said there and not in `weak` as well.
  const unlooked = done('render', 'v9.json', '--out', 'out9e', '--expect', JSON.stringify(asked));
  assert.deepEqual([unlooked.weak, unlooked.check.ok, unlooked.check.problems], [undefined, false, [{ file: 'slide.png, frames/ and animations/', asked: 'the draft delivered to be one that was looked at beside shipped effects', got: 'not looked at, where 8 earlier drafts of it were', fix: 'pixelbolt inspect v9.json --beside shipped --out v9.look.png, and do what its reply says before it is rendered again' }]]);
  assert.ok(!(unlooked.check.notes ?? []).some(note => note.startsWith('A new animation')));
  // A new animation is one from its first look, and so is its render: checked against what was asked for, one
  // looked-at draft in is a problem of the check, and so is a second draft that was not looked at.
  await mkdir(path.join(dir, 'few'));
  const few = n => done('inspect', `few/a${n}.json`, '--beside', 'puff.json', '--out', `few/a${n}.look.png`).weak;
  for (let n = 1; n <= 3; n++) await save(`few/a${n}.json`, draft(n, 'few'));
  assert.match(few(1), new RegExp(`^a1\\.json is draft 1 ${flat}: `));
  const first = done('render', 'few/a1.json', '--out', 'few/out-first', '--expect', JSON.stringify(asked));
  assert.deepEqual([first.weak, first.next, first.check.ok, first.check.problems], [undefined, undefined, false, [short(1, 'few')]]);
  const second = done('render', 'few/a2.json', '--out', 'few/out-second', '--expect', JSON.stringify(asked));
  assert.deepEqual([second.weak, second.check.ok, second.check.problems], [undefined, false, [{ file: 'few.png, frames/ and animations/', asked: 'the draft delivered to be one that was looked at beside shipped effects', got: 'not looked at, where an earlier draft of it was', fix: 'pixelbolt inspect few/a2.json --beside shipped --out few/a2.look.png, and do what its reply says before it is rendered again' }]]);
  // Not checked against anything, it says the same in `weak`.
  assert.equal(done('render', 'few/a2.json', '--out', 'few/out-second-plain').weak, 'few as it is rendered here has not been looked at beside shipped effects, where an earlier draft of it has: pixelbolt inspect few/a2.json --beside shipped --out few/a2.look.png.');
  for (let n = 2; n <= 3; n++) assert.match(few(n), new RegExp(`^a${n}\\.json is draft ${n} ${flat}: `));
  // One short of the eighth says how many were looked at, whatever the export is called, and not what `next` would
  // repeat: in `weak` where nothing was asked for, and as the first problem of the check where something was.
  const soon = done('render', 'few/a3.json', '--name', 'few_sheet', '--out', 'few/out');
  assert.match(soon.weak, new RegExp(`^few is rendered after 3 drafts looked at beside others, of the eight or more that an animation no preset covers takes before it is delivered \\(${marks}\\)\\. Rendered to deliver, it is early: the reply of its look says what the next draft fixes\\.$`));
  assert.deepEqual([soon.next, soon.check.ok, Object.keys(soon).indexOf('weak') < Object.keys(soon).indexOf('check')], [undefined, undefined, true]);
  const gated = done('render', 'few/a3.json', '--name', 'few_sheet', '--out', 'few/out-asked', '--expect', JSON.stringify({ ...asked, frames: 12 }));
  assert.deepEqual([gated.weak, gated.next, gated.check.ok, gated.check.problems.length], [undefined, undefined, false, 2]);
  assert.deepEqual(gated.check.problems[0], short(3, 'few_sheet'));
  assert.equal(gated.check.problems[1].asked, 12);
  // The count follows an animation through its names. The copy named for the sheet a request asks for is the draft
  // its pixels are, and a later draft under that name, or under one that differs in case or punctuation, is the next.
  await save('few/few_sheet.json', draft(3, 'few_sheet'));
  assert.match(done('render', 'few/few_sheet.json', '--out', 'few/out-sheet').weak, /^few_sheet is rendered after 3 drafts looked at beside others, /);
  assert.equal(done('render', 'few/few_sheet.json', '--out', 'few/out-sheet-asked', '--expect', JSON.stringify(asked)).check.problems[0].got, '3 drafts looked at');
  await save('few/renamed.json', draft(3, 'another'));
  assert.match(done('render', 'few/renamed.json', '--out', 'few/out-renamed').weak, /^another is rendered after 3 drafts looked at beside others, /);
  await save('few/b4.json', draft(4, 'Few-Sheet'));
  assert.match(done('inspect', 'few/b4.json', '--beside', 'puff.json', '--out', 'few/b4.look.png').weak, /^b4\.json is draft 4 of the eight or more a new animation takes, .+ Now look at the frames of it that change least enlarged \(pixelbolt inspect few\/b4\.json --frames 5-8 /);
  assert.match(done('render', 'few/a2.json', '--out', 'few/out-a2').weak, /^few is rendered after 4 drafts looked at beside others, of the eight /);
  // Another animation in the same folder is counted apart.
  await save('few/else.json', draft(5, 'spark'));
  assert.match(done('inspect', 'few/else.json', '--beside', 'puff.json', '--out', 'few/else.look.png').weak, new RegExp(`^else\\.json is draft 1 ${flat}: `));
  // A draft that keeps a quarter or more of a shipped preset's frames may be that preset, changed for a request it
  // covers: here cut by a smaller canvas, which leaves the frames that fit it. Its line says what each kind takes,
  // and so does its render, whose check has nothing to add.
  await mkdir(path.join(dir, 'cut'));
  // (The first is looked at beside the shipped effects nearest it, the rest beside the puff compiled above.)
  const cut = (file, size, ...options) => { done('compile', '--preset', 'smoke-puff', '--size', `${size}x${size}`, ...options, '--name', 'frost_puff', '--out', `cut/${file}.json`); return done('inspect', `cut/${file}.json`, '--beside', file === 'c1' ? 'shipped' : 'puff.json', '--out', `cut/${file}.look.png`); };
  const partial = cut('c1', 24);
  assert.match(partial.weak, new RegExp(`^c1\\.json is draft 1 ${unsure}: its numbers clear only the floor \\(size, weight, light\\)\\. That holds whatever it shows and however it is drawn \\(the look images in its folder keep the count\\): ${marks}\\. Now look at its middle frames enlarged \\(pixelbolt inspect cut/c1\\.json --frames \\d+-\\d+ --scale 8 --out cut/c1\\.zoom\\.png\\): ${asks.middle} ${sentence}, and fix that part in draft 2\\.$`));
  assert.match(partial.next, /\. The one delivered, from the eighth on \(the second of a shipped preset changed for a request it covers\), is not the weakest row here, /);
  const soft = count => `frost_puff is rendered after ${count} draft${count === 1 ? '' : 's'} looked at beside others, where a new animation takes eight or more before it is delivered and ${tuned}: the reply of its look says what the next draft fixes.`;
  const once = done('render', 'cut/c1.json', '--out', 'cut/out1', '--expect', JSON.stringify({ width: 24, height: 24 }));
  assert.deepEqual([once.weak, once.next, once.check.ok], [soft(1), undefined, true]);
  // Drafts that differ in colour alone are drafts, and never make a new animation of it: the fourth is still told
  // both, and its render is checked for nothing but what was asked for.
  for (const [n, theme] of ['frost', 'poison', 'rose'].entries()) assert.match(cut(`c${n + 2}`, 24, '--recolor', theme).weak, new RegExp(`^c${n + 2}\\.json is draft ${n + 2} ${unsure}: its numbers clear only the floor \\(size, weight, light\\)\\. Now look at `));
  const tinted = done('render', 'cut/c4.json', '--out', 'cut/out4', '--expect', JSON.stringify({ width: 24, height: 24 }));
  assert.deepEqual([tinted.weak, tinted.check.ok], [soft(4), true]);
  // The third that differs in more than colour makes a new animation of it: its line is flat and says what its
  // render is held to, and its check fails.
  assert.match(cut('c5', 26).weak, new RegExp(`^c5\\.json is draft 5 ${unsure}: `));
  assert.match(cut('c6', 28).weak, new RegExp(`^c6\\.json is draft 6 ${flat}: its numbers clear only the floor \\(size, weight, light\\)\\. Until the eighth, a render checked against the request fails that check\\. Now look at `));
  assert.deepEqual(done('render', 'cut/c6.json', '--out', 'cut/out6', '--expect', JSON.stringify({ width: 28, height: 28 })).check.problems, [short(6, 'frost_puff')]);
  // Cut until under a quarter of its frames are left, it is a new animation's from the first.
  await mkdir(path.join(dir, 'less'));
  done('compile', '--preset', 'smoke-puff', '--size', '20x20', '--name', 'stub', '--out', 'less/stub.json');
  assert.match(done('inspect', 'less/stub.json', '--beside', 'puff.json', '--out', 'less/stub.look.png').weak, /^stub\.json(, before any marks are given: .+ It)? is draft 1 of the eight or more a new animation takes(, and not yet one to deliver: | before it is delivered; until the eighth, )/);
  // A look written over the last one keeps what that one said: three drafts, one image. Of a loop, the third is sent
  // to the turn of it, and those frames are taken as the line gives them.
  await mkdir(path.join(dir, 'one'));
  for (let n = 1; n <= 3; n++) { await save(`one/d${n}.json`, draft(n, 'over', true)); assert.match(done('inspect', `one/d${n}.json`, '--beside', 'puff.json', '--out', 'one/look.png', '--force').weak, new RegExp(`^d${n}\\.json is draft ${n} ${n < 3 ? flat : 'of the eight .+ Now look at the turn of its loop \\(its last two frames, then its first two\\) enlarged \\(pixelbolt inspect one/d3\\.json --frames 8,9,0,1 --scale 8 --out one/d3\\.zoom\\.png --force\\): ' + asks.loop + ' Write down '}`)); }
  assert.deepEqual(done('inspect', 'one/d3.json', '--frames', '8,9,0,1', '--scale', '8', '--out', 'one/d3.zoom.png').cells, ['f8, f9, f0, f1: 100 ms each']);
  // One that is measured weak is told what to change first, and then which draft it is; the closer look is then in
  // `next`, with what it shows.
  await save('thin.json', { ...draft(1, 'thin'), frames: names.map((frame, index) => ({ name: frame, ops: [{ op: 'rect', x: 2 + index, y: 2, w: 30, h: 3, color: 'a' }] })) });
  const thin = done('inspect', 'thin.json', '--beside', 'puff.json', '--out', 'thin.look.png');
  assert.match(thin.weak, new RegExp(`^thin\\.json, before any marks are given: .+ \\(pixelbolt help craft "New effects", steps 5 and 6\\)\\. It is draft 1 of the eight or more a new animation takes before it is delivered; until the eighth, a render checked against the request fails that check\\.$`));
  assert.match(thin.next, /\(the part that person would point at first: [^)]+\), and the three words that person would call your row: [^.]+\. Look at the weakest part enlarged \(pixelbolt inspect thin\.json --frames 3-6 --scale 8 --out thin\.zoom\.png shows its middle frames; give it the frames the part is in\)\. Draft 2, in files of its own, /);
  // The second such draft is told it in a sentence, and the closer look is still `next`'s to give.
  await save('thin2.json', { ...draft(1, 'thin'), frames: names.map((frame, index) => ({ name: frame, ops: [{ op: 'rect', x: 3 + index, y: 5, w: 30, h: 3, color: 'a' }] })) });
  assert.match(done('inspect', 'thin2.json', '--beside', 'puff.json', '--out', 'thin2.look.png').next, /^As at its first look: read the image as someone would who does not have the request and is not told which row is new, write down the weakest part of your row in one sentence and the three words that person would call your row, look at that part enlarged \(pixelbolt inspect thin2\.json --frames 0-3 --scale 8 --out thin2\.zoom\.png shows how it starts; give it the frames the part is in\), and fix that part in draft 3, in files of its own\.$/);
  // A draft of several small things with none that leads is told so in its line, with what gives such a row
  // something to belong to, and is asked no other question that turn; one where a piece leads is asked the turn's.
  await mkdir(path.join(dir, 'many'));
  await save('many/m1.json', pieces('hail'));
  const many = done('inspect', 'many/m1.json', '--beside', 'puff.json', '--out', 'many/m1.look.png');
  assert.match(many.weak, new RegExp(`^m1\\.json is draft 1 ${flat}: its numbers clear only the floor \\(size, weight, light\\)\\. No shipped preset draws these frames, .+ fails that check\\. ${apart(10, 10)} Now look at its middle frames enlarged \\(pixelbolt inspect many/m1\\.json --frames 3-6 --scale 8 --out many/m1\\.zoom\\.png\\), write down the part a stranger would point at first \\(one sentence a draft, handed over with it\\) and the three words that stranger would call the row, and fix that part in draft 2\\.$`));
  assert.ok(!many.next.includes('several small things'));
  // It is said of a drawing that is nobody's but the draft's own: a shipped effect of flying shards, cut to a smaller
  // canvas, is that in six of its frames and is not told so.
  done('compile', '--preset', 'ice-shatter', '--size', '48x48', '--name', 'shards', '--out', 'many/shards.json');
  const shards = done('inspect', 'many/shards.json', '--beside', 'puff.json', '--out', 'many/shards.look.png');
  assert.match(shards.weak, new RegExp(`^shards\\.json is draft 1 ${unsure}: `));
  assert.ok(!shards.weak.includes('nothing to belong to') && !shards.next.includes('nothing to belong to'));
  // The look after it says it in a line, and asks that turn's question as well.
  await save('many/m1b.json', { ...pieces('hail'), palette: { a: '#80c0ff' }, frames: pieces('hail').frames.map((frame, index) => ({ ...frame, ops: frame.ops.map(op => ({ ...op, y: op.y + 1 + (index & 1) })) })) });
  assert.match(done('inspect', 'many/m1b.json', '--beside', 'puff.json', '--out', 'many/m1b.look.png').weak, new RegExp(`^m1b\\.json is draft 2 ${flat}: its numbers clear only the floor \\(size, weight, light\\)\\. ${apartAgain(10, 10)} Now look at how it starts enlarged \\(pixelbolt inspect many/m1b\\.json --frames 0-3 --scale 8 --out many/m1b\\.zoom\\.png\\): ${asks.start} ${sentence}, and fix that part in draft 3\\.$`));
  await save('many/m2.json', pieces('hail', true));
  assert.match(done('inspect', 'many/m2.json', '--beside', 'puff.json', '--out', 'many/m2.look.png').weak, new RegExp(`^m2\\.json is draft 3 ${flat}: its numbers clear only the floor \\(size, weight, light\\)\\. Now look at how it ends enlarged \\(pixelbolt inspect many/m2\\.json --frames 6-9 --scale 8 --out many/m2\\.zoom\\.png\\): ${asks.end} ${sentence}, and fix that part in draft 4\\.$`));
  // A sheet of several animations is no draft of one: a look at one of them counts nothing.
  await save('pair.json', { ...draft(1, 'pair'), animations: { rise: { frames: names.slice(0, 5), loop: false }, fall: { frames: names.slice(5), loop: false } } });
  assert.doesNotMatch(done('inspect', 'pair.json', '--animation', 'rise', '--beside', 'smoke-puff', '--out', 'pair.look.png').weak ?? '', /draft/);
  assert.equal(lookOf(await readFile(path.join(dir, 'pair.look.png'))), null);
  // With no image written there is nothing to count by, and one never looked at beside others is told how, as before:
  // its check has nothing to say of drafts.
  const unseen = done('inspect', 'v9.json', '--beside', 'puff.json');
  assert.equal(unseen.weak, undefined);
  assert.match(unseen.next, /until they are\. The next draft, in files of its own, fixes that part .+ \(the shipped effects each took more\) before one is delivered, /);
  await mkdir(path.join(dir, 'new')); await save('new/fresh.json', draft(1, 'fresh'));
  const fresh = done('render', 'new/fresh.json', '--out', 'new/out', '--expect', JSON.stringify(asked));
  assert.deepEqual([fresh.weak, fresh.check.ok], [undefined, true]);
  assert.match(fresh.next, /^An animation you built or changed is looked at beside shipped effects after every draft, /);
  // A recipe that goes by a shipped preset's name is that preset, not a draft: its look counts nothing.
  done('compile', '--preset', 'ice-shatter', '--out', 'shatter.json');
  const shatter = done('inspect', 'shatter.json', '--beside', 'puff.json', '--out', 'shatter.look.png');
  assert.deepEqual([shatter.weak, shatter.next], [undefined, shippedNext]);
  assert.equal(lookOf(await readFile(path.join(dir, 'shatter.look.png'))), null);
  // And so is a shipped preset's drawing under any name: recoloured, with fewer frames or on a larger canvas, its
  // frames are still that preset's by their shapes. Its look counts nothing and says what it is, and its render is
  // told nothing of drafts, nor of the look an animation that was built is sent to.
  await mkdir(path.join(dir, 'tuned'));
  for (const [file, ...options] of [['frost', '--recolor', 'frost'], ['short', '--frames', '8'], ['wide', '--size', '48x48']]) {
    done('compile', '--preset', 'smoke-puff', ...options, '--name', 'frost_puff', '--out', `tuned/${file}.json`);
    const looked = done('inspect', `tuned/${file}.json`, '--beside', file === 'frost' ? 'shipped' : 'puff.json', '--out', `tuned/${file}.look.png`);
    assert.deepEqual([file, looked.weak, looked.next], [file, undefined, shippedNext]);
    assert.equal(lookOf(await readFile(path.join(dir, `tuned/${file}.look.png`))), null);
    const out = done('render', `tuned/${file}.json`, '--out', `tuned/out-${file}`, '--expect', JSON.stringify(file === 'wide' ? { width: 48, height: 48 } : { width: 32, height: 32 }));
    assert.deepEqual([file, out.weak, out.next, out.check.ok, (out.check.notes ?? []).filter(note => /draft/.test(note))], [file, undefined, undefined, true, []]);
    assert.equal(done('inspect', `tuned/${file}.json`).next, undefined);
  }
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
  // A new animation's from its first look. The closer look is named as this server takes it, and the frames are
  // taken as written.
  assert.match(first.weak, new RegExp(`^This is draft 1 ${flat}: its numbers clear only the floor \\(size, weight, light\\)\\. No shipped preset draws these frames, so that holds whatever it shows and however it is drawn: ${marks}\\. Until the eighth, a render checked against the request fails that check\\. Now look at its middle frames enlarged \\(pixel_inspect with this revision, "frames": \\["3-6"\\] and "scale": 8\\): ${asks.middle} ${sentence}, and fix that part in draft 2\\.$`));
  assert.match(first.next, /^Read the image as someone would [^)]+\), and the three words that person would call your row: where those are not the request's subject, the drafts that follow change the drawing until they are\. Draft 2, in files of its own, .+ whatever they show: pixel_compile with "preset": "<name>" gives another of its kind as a revision to put in "beside" \(pixel_help with topic "presets" and find lists them\)\.$/);
  assert.equal((await tool('pixel_inspect', { revision: first.revision, frames: ['3-6'], scale: 8 })).ok, true);
  // One looked-at draft in, a render checked against what was asked for is early: the first problem of its check.
  const told = problems => problems.map(problem => [problem.asked, problem.got]);
  const one = await tool('pixel_render', { revision: first.revision, expect: asked });
  assert.deepEqual([one.weak, one.check.ok, told(one.check.problems)], [undefined, false, [[short(1).asked, short(1).got]]]);
  // Looked at again it is the same draft; the next one is the second, beside a revision as much as beside "shipped".
  assert.match((await tool('pixel_inspect', { revision: first.revision, beside: ['shipped'] })).weak, new RegExp(`^This is draft 1 of the eight or more a new animation takes${relooked}, and not yet one to deliver: its numbers clear only the floor \\(size, weight, light\\)\\. Now look at `));
  const puff = (await tool('pixel_compile', { preset: 'smoke-puff' })).revision;
  const second = await tool('pixel_inspect', { project: draft(2), beside: [puff] });
  assert.match(second.weak, new RegExp(`^This is draft 2 ${flat}: its numbers clear only the floor \\(size, weight, light\\)\\. Now look at how it starts enlarged \\(pixel_inspect with this revision, "frames": \\["0-3"\\] and "scale": 8\\): ${asks.start} ${sentence}, and fix that part in draft 3\\.$`));
  assert.equal(second.next, again(3));
  // A draft of several small things with none that leads is told so over MCP too, and sent to the help tool for it.
  assert.match((await tool('pixel_inspect', { project: pieces('hail'), beside: [puff] })).weak, new RegExp(` fails that check\\. ${apart(10, 10, 'pixel_help with topic "craft" and name "New effects"')} Now look at its middle frames enlarged `));
  // Two drafts in, a render says how many were looked at, and of one not looked at that it was not: in `weak`, or,
  // checked against what was asked for, as a problem of its check.
  const soon = new RegExp(`^slide is rendered after 2 drafts looked at beside others, of the eight or more that an animation no preset covers takes before it is delivered \\(${marks}\\)\\. Rendered to deliver, it is early: the reply of its look says what the next draft fixes\\.$`);
  const plain = await tool('pixel_render', { revision: second.revision });
  assert.match(plain.weak, soon);
  assert.equal(plain.next, undefined);
  const checked = await tool('pixel_render', { revision: second.revision, expect: asked });
  assert.deepEqual([checked.weak, checked.check.ok, told(checked.check.problems)], [undefined, false, [[short(2).asked, short(2).got]]]);
  const unlooked = /^slide as it is rendered here has not been looked at beside shipped effects, where 2 earlier drafts of it have: pixel_inspect with this revision and "beside": \["shipped"\]\.$/;
  assert.match((await tool('pixel_render', { project: draft(3) })).weak, unlooked);
  assert.deepEqual((await tool('pixel_render', { project: draft(3), expect: asked })).check.problems.map(problem => [problem.got, problem.fix]), [['not looked at, where 2 earlier drafts of it were', 'pixel_inspect with this revision and "beside": ["shipped"], and do what its reply says before it is rendered again']]);
  // Under the name of the sheet it is delivered as, it is the draft its pixels are.
  assert.match((await tool('pixel_render', { project: draft(2, 'slide_sheet') })).weak, /^slide_sheet is rendered after 2 drafts looked at beside others, /);
  // The count is in the store, not in the server: another one on the same directory goes on from it.
  const other = start();
  await other.ready;
  const late = await other.tool('pixel_inspect', { project: draft(3), beside: ['shipped'] });
  assert.match(late.weak, /^This is draft 3 of the eight or more a new animation takes, and not yet one to deliver: /);
  const gated = await tool('pixel_render', { revision: late.revision, expect: asked });
  assert.deepEqual([gated.weak, gated.check.ok, told(gated.check.problems)], [undefined, false, [[short(3).asked, short(3).got]]]);
  assert.match((await tool('pixel_render', { revision: late.revision })).weak, /^slide is rendered after 3 drafts looked at beside others, of the eight or more that an animation no preset covers takes before it is delivered \(.+\)\. Rendered to deliver, it is early: the reply of its look says what the next draft fixes\.$/);
  assert.deepEqual((await tool('pixel_render', { project: draft(4), expect: asked })).check.problems.map(problem => [problem.got, problem.fix]), [['not looked at, where 3 earlier drafts of it were', 'pixel_inspect with this revision and "beside": ["shipped"], and do what its reply says before it is rendered again']]);
  // A shipped preset by its name is no draft, and neither is a plain look.
  const shipped = await tool('pixel_inspect', { revision: (await tool('pixel_compile', { preset: 'ice-shatter' })).revision, beside: [puff] });
  assert.equal(shipped.weak, undefined);
  assert.match((await tool('pixel_inspect', { project: draft(4) })).next, /^An animation you built or changed is looked at beside shipped effects after every draft, /);
  assert.match((await tool('pixel_inspect', { project: draft(4), beside: ['shipped'] })).weak, /^This is draft 4 of the eight/);
  // The eighth looked at is delivered with a note of what goes to the user with it.
  let eighth;
  for (let n = 5; n <= 8; n++) eighth = await tool('pixel_inspect', { project: draft(n), beside: ['shipped'] });
  assert.equal(eighth.weak, undefined);
  const delivered = await tool('pixel_render', { revision: eighth.revision, expect: asked });
  assert.deepEqual([delivered.weak, delivered.check.ok, delivered.check.notes.at(-1)], [undefined, true, handed(8)]);
  // A shipped preset's drawing under a name of its own is no draft here either: nothing is counted, and its render
  // is told nothing of drafts or of the look.
  const compiled = async (file, ...options) => {
    const made = spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), 'compile', '--preset', 'smoke-puff', ...options, '--out', file], { encoding: 'utf8', cwd: dir });
    assert.equal(made.status, 0, made.stderr + made.stdout);
    return JSON.parse(await readFile(path.join(dir, file), 'utf8'));
  };
  const frost = await compiled('frost.json', '--recolor', 'frost', '--name', 'frost_puff');
  const looked = await tool('pixel_inspect', { project: frost, beside: ['shipped'] });
  assert.deepEqual([frost.name, looked.weak, looked.next], ['frost_puff', undefined, shippedNext]);
  const out = await tool('pixel_render', { revision: looked.revision, expect: { width: 32, height: 32 } });
  assert.deepEqual([out.weak, out.next, out.check.ok], [undefined, undefined, true]);
  // One that keeps part of a shipped preset's frames is told what each kind takes, and its render passes its check.
  const part = await tool('pixel_inspect', { project: await compiled('cut.json', '--size', '24x24', '--name', 'cut_puff'), beside: ['shipped'] });
  assert.match(part.weak, new RegExp(`^This is draft 1 ${unsure}: its numbers clear only the floor \\(size, weight, light\\)\\. That holds whatever it shows and however it is drawn: ${marks}\\. Now look at `));
  const partly = await tool('pixel_render', { revision: part.revision, expect: { width: 24, height: 24 } });
  assert.deepEqual([partly.weak, partly.check.ok], [`cut_puff is rendered after 1 draft looked at beside others, where a new animation takes eight or more before it is delivered and ${tuned}: the reply of its look says what the next draft fixes.`, true]);
});

test('where the shipped frames are not known, every animation is told what each kind takes until its third draft', async t => {
  // A copy of the package without the facts shipped with it: nothing can be held against the shipped frames there.
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-looks-bare-')), pkg = path.join(dir, 'pkg'); t.after(() => rm(dir, { recursive: true, force: true }));
  for (const part of ['bin', 'src', 'examples', 'package.json', 'studio/effects-controls.js', 'studio/fluid-controls.js', 'studio/powder-controls.js']) await cp(path.join(root, part), path.join(pkg, part), { recursive: true, filter: file => path.basename(file) !== 'preset-facts.json' });
  const done = (...args) => { const result = spawnSync(process.execPath, [path.join(pkg, 'bin/pixelbolt.js'), ...args], { encoding: 'utf8', cwd: dir }); assert.equal(result.status, 0, result.stderr + result.stdout); return JSON.parse(result.stdout); };
  for (let n = 1; n <= 3; n++) await writeFile(path.join(dir, `v${n}.json`), JSON.stringify(draft(n)));
  done('compile', '--preset', 'smoke-puff', '--out', 'puff.json');
  const look = n => done('inspect', `v${n}.json`, '--beside', 'puff.json', '--out', `v${n}.look.png`);
  assert.match(look(1).weak, new RegExp(`^v1\\.json is draft 1 ${unsure}: its numbers clear only the floor \\(size, weight, light\\)\\. That holds whatever it shows and however it is drawn \\(the look images in its folder keep the count\\): ${marks}\\. Now look at `));
  assert.match(look(2).weak, new RegExp(`^v2\\.json is draft 2 ${unsure}: `));
  const second = done('render', 'v2.json', '--out', 'out2', '--expect', JSON.stringify(asked));
  assert.deepEqual([second.weak, second.check.ok], [`slide is rendered after 2 drafts looked at beside others, where a new animation takes eight or more before it is delivered and ${tuned}: the reply of its look says what the next draft fixes.`, true]);
  assert.match(look(3).weak, new RegExp(`^v3\\.json is draft 3 ${flat}: `));
  assert.deepEqual(done('render', 'v3.json', '--out', 'out3', '--expect', JSON.stringify(asked)).check.problems, [short(3)]);
});

test('a picture is asked for its finishing rounds once it is rendered, until each has been compared', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-drafts-')); t.after(() => rm(dir, { recursive: true, force: true }));
  const cli = (...args) => { const run = spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), ...args], { cwd: dir, encoding: 'utf8' }); assert.equal(run.status, 0, run.stderr); return JSON.parse(run.stdout); };
  const picture = (color, name = 'plum') => JSON.stringify({ version: 1, name, width: 24, height: 24, palette: { a: '#201020', b: '#604080', c: '#a070c0' }, ramps: [['a', 'b', 'c']], frames: [{ name: 'f', ops: [{ op: 'forms', shapes: [{ ellipse: [12, 12, color, 8], color: 'b' }] }] }] });
  for (let n = 1; n <= 5; n++) await writeFile(path.join(dir, `draft-${n}.json`), picture(3 + n));
  await writeFile(path.join(dir, 'final.json'), picture(8));
  // Draft 5 is the final one, so 2 lies halfway back: the first round is held against it too.
  const { next } = cli('render', 'final.json', '--out', 'one');
  assert.match(next, /^Not finished: two rounds are left .* pixelbolt inspect final-2\.json --beside final\.json,draft-2\.json --native --out final-2\.compare\.png, .* The reply gives the next round\.$/);
  assert.match(cli('inspect', 'final.json', '--out', 'a.png').next, /--beside final\.json,draft-2\.json/);
  assert.equal(cli('inspect', 'draft-5.json', '--out', 'b.png').next, undefined, 'a numbered draft is only being looked at');
  assert.match(cli('render', 'draft-3.json', '--out', 'two').next ?? 'begun', /^begun$/, 'the draft after it is there');
  // Another picture's numbered files are not its drafts.
  await writeFile(path.join(dir, 'pear.json'), picture(8, 'pear'));
  assert.equal(cli('render', 'pear.json', '--out', 'three').next, undefined);
  await writeFile(path.join(dir, 'final-2.json'), picture(7));
  assert.equal(cli('render', 'final.json', '--out', 'six').next, undefined, 'its first round is begun');
  cli('inspect', 'final-2.json', '--beside', 'final.json', '--out', 'final-2.compare.png');
  assert.match(cli('render', 'final-2.json', '--out', 'seven').next, /^Not finished: two rounds .* inspect final-3\.json --beside final-2\.json /, 'not compared at its own size, it was no round');
  // Each round's own comparison is counted once, however often it is made, and after two it stops.
  assert.match(cli('inspect', 'final-2.json', '--beside', 'final.json,draft-2.json', '--native', '--out', 'r1.png').next, /^Not finished: one round is left\. .* inspect final-3\.json --beside final-2\.json --native .* After that, render it and hand it over\.$/, 'the reply of the comparison goes on to the next');
  cli('inspect', 'final-2.json', '--beside', 'final.json', '--native', '--out', 'r1b.png');
  assert.match(cli('render', 'final-2.json', '--out', 'eight').next, /^Not finished: one round is left\./);
  await writeFile(path.join(dir, 'final-3.json'), picture(6));
  cli('inspect', 'final-3.json', '--beside', 'final-2.json', '--native', '--out', 'r2.png');
  assert.equal(cli('render', 'final-3.json', '--out', 'nine').next, undefined);
  // One that moves has a round of its own for its movement, between the two.
  await mkdir(path.join(dir, 'moving'));
  const moving = size => { const project = JSON.parse(picture(size)); return JSON.stringify({ ...project, frames: [project.frames[0], { ...project.frames[0], name: 'g' }], animations: { sway: { frames: ['f', 'g'] } } }); };
  for (const n of [1, 2]) await writeFile(path.join(dir, `moving/v-${n}.json`), moving(4 + n));
  assert.match(cli('inspect', 'moving/v-2.json', '--beside', 'moving/v-1.json', '--native', '--out', 'moving/r2.png').next, /^Not finished: two rounds are left\. This one is for how it moves alone: .* it is a swell, not a bob .* inspect moving\/v-3\.json --beside moving\/v-2\.json --native /);
  for (const [n, says] of [[3, /^Not finished: one round is left\. Look at it enlarged/], [4, /^undefined$/]]) {
    await writeFile(path.join(dir, `moving/v-${n}.json`), moving(4 + n));
    assert.match(String(cli('inspect', `moving/v-${n}.json`, '--beside', `moving/v-${n - 1}.json`, '--native', '--out', `moving/r${n}.png`).next), says);
  }
  assert.equal(cli('render', 'moving/v-4.json', '--out', 'eleven').next, undefined);
  // Rendered before it is compared, a version is asked for its comparison and not for the round again.
  await mkdir(path.join(dir, 'early'));
  for (const n of [1, 2, 3]) await writeFile(path.join(dir, `early/v-${n}.json`), picture(4 + n));
  cli('inspect', 'early/v-2.json', '--beside', 'early/v-1.json', '--native', '--out', 'early/r2.png');
  assert.match(cli('render', 'early/v-3.json', '--out', 'twelve').next, /^Not finished: this version is not compared .* Now pixelbolt inspect early\/v-3\.json --beside early\/v-2\.json --native .* After that, hand it over\.$/);
  cli('inspect', 'early/v-3.json', '--beside', 'early/v-2.json', '--native', '--out', 'early/r3.png');
  assert.equal(cli('render', 'early/v-3.json', '--out', 'thirteen').next, undefined);
});

test('a drawing that mostly keeps still is a picture, and an effect in a still vessel is not', () => {
  const drawing = (colours, still) => {
    const palette = Object.fromEntries([...Array(colours)].map((_, i) => [String.fromCharCode(97 + i), `#${(0x204060 + i * 0x050301).toString(16)}`]));
    const ops = Object.keys(palette).map((color, i) => ({ op: 'rect', x: i, y: 4, w: 1, h: still, color }));
    return renderProject({ version: 1, name: 'house', width: 40, height: 40, palette, frames: [0, 1, 2, 3].map(k => ({ name: `f${k}`, ops: [...ops, { op: 'rect', x: 30, y: 20 - k * 5, w: 6, h: 5, color: 'a' }] })), animations: { smoke: { frames: ['f0', 'f1', 'f2', 'f3'] } } });
  };
  assert.equal(pictured(drawing(24, 20)), true);
  assert.equal(pictured(drawing(16, 30)), false, 'few colours: a tank, a rock');
  assert.equal(pictured(drawing(24, 2)), false, 'more of it moves');
});

test('a figure with shading ramps is a picture however much of it moves, and no shipped effect has them', async () => {
  const moving = extra => renderProject({ version: 1, name: 'dragon', width: 40, height: 40, palette: { a: '#401020', b: '#a03030' }, ...extra, frames: [0, 1, 2, 3].map(k => ({ name: `f${k}`, ops: [{ op: 'rect', x: 4 + k * 8, y: 8, w: 8, h: 20, color: 'b' }] })), animations: { sway: { frames: ['f0', 'f1', 'f2', 'f3'] } } });
  assert.equal(pictured(moving({ ramps: [['a', 'b']] })), true);
  assert.equal(pictured(moving({})), false);
  // A figure typed in rows has no ramps, and says what it is by what it does.
  const plays = name => ({ ...moving({}), animations: { [name]: { frames: [0, 1, 2, 3] } } });
  for (const name of ['walk-down', 'run', 'Attack_1', 'jump2', 'idle']) assert.equal(pictured(plays(name)), true, name);
  for (const name of ['rune', 'flying-embers', 'slash', 'burst']) assert.equal(pictured(plays(name)), false, name);
  for (const entry of await presetEntries()) if (['fx', 'fluid', 'powder', 'bodies', 'wave'].includes(entry.kind)) {
    const { source } = await loadPreset(entry);
    assert.equal(source.ramps, undefined, entry.name);
  }
});

test('a scene that fills its canvas is finished in rounds and not held beside effects', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-scene-')); t.after(() => rm(dir, { recursive: true, force: true }));
  const cli = (...args) => { const run = spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), ...args], { cwd: dir, encoding: 'utf8' }); assert.equal(run.status, 0, run.stderr); return JSON.parse(run.stdout); };
  const scene = (at, gap = 0) => JSON.stringify({ version: 1, name: 'dusk', width: 24, height: 24, palette: { a: '#201020', b: '#604080' }, frames: [0, 1, 2, 3].map(k => ({ name: `f${k}`, ops: [{ op: 'rect', x: 0, y: 0, w: 24 - gap, h: 24, color: 'a' }, { op: 'rect', x: at + k, y: 6, w: 4, h: 4, color: 'b' }] })), animations: { flow: { frames: ['f0', 'f1', 'f2', 'f3'] } } });
  for (let n = 1; n <= 4; n++) await writeFile(path.join(dir, `v${n}.json`), scene(n));
  const seen = cli('render', 'v4.json', '--out', 'four');
  assert.match(seen.next, /^Not finished: three rounds are left /);
  assert.equal(seen.weak, undefined);
  await writeFile(path.join(dir, 'open.json'), scene(3, 6));
  assert.match(cli('inspect', 'open.json', '--out', 'open.png').next, /beside shipped effects/, 'with empty canvas round it, it is an effect as before');
});

test('over MCP a picture is asked for the same rounds', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-paintings-')); t.after(() => rm(dir, { recursive: true, force: true }));
  const input = new PassThrough(), output = new PassThrough(), waiting = new Map(); let id = 0;
  t.after(() => input.end());
  createInterface({ input: output }).on('line', line => { const reply = JSON.parse(line); waiting.get(reply.id)?.(reply); });
  startMCP({ input, output, root: dir, directory: path.join(dir, 'output') });
  const call = (method, params) => new Promise(resolve => { waiting.set(++id, resolve); input.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  const tool = async (name, args) => { const text = (await call('tools/call', { name, arguments: args })).result.content[0].text, reply = JSON.parse(text); assert.equal(reply.ok, true, text); return reply; };
  await call('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'paintings-test', version: '1' } });
  const picture = (size, name = 'plum') => ({ version: 1, name, width: 24, height: 24, palette: { a: '#201020', b: '#604080', c: '#a070c0' }, ramps: [['a', 'b', 'c']], frames: [{ name: 'f', ops: [{ op: 'forms', shapes: [{ ellipse: [12, 12, size, 8], color: 'b' }] }] }] });
  // A name a shipped preset has is a name like any other here.
  for (const size of [4, 5]) await tool('pixel_inspect', { project: picture(size, 'knight') });
  assert.match((await tool('pixel_render', { project: picture(6, 'knight') })).next, /^Not finished: two rounds are left before/);
  const looked = async (...args) => (await tool('pixel_inspect', { project: picture(...args) })).revision;
  const drafts = [await looked(4), await looked(5)], pear = await looked(5, 'pear');
  assert.equal((await tool('pixel_render', { project: picture(5) })).next, undefined, 'one earlier draft is not two');
  drafts.push(await looked(6), await looked(7));
  const final = await tool('pixel_inspect', { project: picture(8) });
  assert.equal(final.next, undefined, 'a draft that is only looked at is left to be drawn');
  const { next } = await tool('pixel_render', { revision: final.revision });
  assert.match(next, new RegExp(`^Not finished: two rounds are left before .* pixel_inspect with its revision and "beside": \\["${final.revision}","${drafts[1]}"\\], "native": true, and put back`));
  // Another picture beside it is a reference, and leaves the rounds to be made.
  assert.match((await tool('pixel_inspect', { revision: final.revision, beside: [pear] })).next, /^Not finished: two rounds are left/);
  // Rendered before it is compared, the version made for the first round is told what counts that round.
  const figs = [await looked(4, 'medlar'), await looked(5, 'medlar'), (await tool('pixel_render', { project: picture(6, 'medlar') })).revision];
  const early = await tool('pixel_render', { project: picture(7, 'medlar') });
  assert.match(early.next, new RegExp(`^Not finished: this version is not compared .* pixel_inspect with revision "${early.revision}" and "beside": \\["${figs[2]}","${figs[0]}"\\], "native": true, .* The reply gives the next round\\.$`));
  assert.match((await tool('pixel_inspect', { revision: early.revision, beside: [figs[2], figs[0]], native: true })).next, /^Not finished: one round is left\. /);
  // Several versions beside the same one are one round, and the second is told which one it comes after.
  const ninth = await tool('pixel_inspect', { project: picture(9), beside: [final.revision], native: true });
  assert.match(ninth.next, /^Not finished: one round is left\. /);
  assert.match((await tool('pixel_inspect', { project: picture(10), beside: [final.revision], native: true })).next, new RegExp(`^Not finished: this version is not compared .* "beside": \\["${ninth.revision}"\\], "native": true, .* After that, hand it over\\.$`));
  const second = await looked(10);
  // Rendered before it is compared, a version is asked for its comparison and not for the round again.
  const third = await looked(12);
  assert.match((await tool('pixel_render', { revision: third })).next, new RegExp(`^Not finished: this version is not compared .* Now pixel_inspect with revision "${third}" and "beside": \\["${second}"\\], "native": true, `));
  assert.equal((await tool('pixel_inspect', { project: picture(11), beside: [second], native: true })).next, undefined);
  assert.equal((await tool('pixel_render', { project: picture(11) })).next, undefined);
  assert.equal((await tool('pixel_render', { project: picture(6, 'pear') })).next, undefined, 'a picture is counted by its own name');
  // One that moves goes on to a round for its movement.
  const moving = size => { const project = picture(size, 'fig'); return { ...project, frames: [project.frames[0], { ...project.frames[0], name: 'g' }], animations: { sway: { frames: ['f', 'g'] } } }; };
  let before = (await tool('pixel_inspect', { project: moving(4) })).revision; const asked = [];
  for (const size of [5, 6, 7]) { const reply = await tool('pixel_inspect', { project: moving(size), beside: [before], native: true }); before = reply.revision; asked.push(/ (one|two) rounds? .* left\. (This one is for how it moves|Look at it)/.exec(reply.next)?.slice(1).join(': ')); }
  assert.deepEqual(asked, ['two: This one is for how it moves', 'one: Look at it', undefined]);
  // Without "native", a version beside the one before is a look like any other until a render has asked for rounds,
  // and a round from then on.
  const quince = size => picture(size, 'quince');
  let last = (await tool('pixel_inspect', { project: quince(4) })).revision;
  for (const size of [5, 6]) last = (await tool('pixel_inspect', { project: quince(size), beside: [last] })).revision;
  assert.match((await tool('pixel_render', { revision: last })).next, /^Not finished: two rounds are left before/);
  const mended = await tool('pixel_inspect', { project: quince(7), beside: [last] });
  assert.match(mended.next, /^Not finished: one round is left\. /);
  assert.equal((await tool('pixel_inspect', { project: quince(8), beside: [mended.revision] })).next, undefined);
  assert.equal((await tool('pixel_render', { project: quince(8) })).next, undefined);
});
