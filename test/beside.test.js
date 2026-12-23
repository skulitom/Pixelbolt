// Several recipes in one inspection image: `inspect --beside` and MCP pixel_inspect's `beside` draw the same view of
// each, one sheet under another, so variants (a sprite in three team colours) are compared with one look.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { PassThrough } from 'node:stream';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderProject, inspectProject, stackViews, paletteUse, decodePNG } from '../src/index.js';
import { startMCP } from '../src/mcp.js';
import { compileAction, inspectAction } from '../src/actions.js';
import { YARDSTICKS, yardsticks, tintOf, findPreset, loadPreset } from '../src/presets.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const sprite = (name, color, width = 4) => ({ version: 1, name, width, height: 4, palette: { a: color }, frames: [{ name: 'one', ops: [{ op: 'rect', x: 0, y: 0, w: width, h: 4, color: 'a' }] }, { name: 'two', ops: [{ op: 'pixel', x: 1, y: 1, color: 'a' }] }] });
const pixel = (sheet, x, y) => [...sheet.data.subarray((y * sheet.width + x) * 4, (y * sheet.width + x) * 4 + 4)];
// What `weak` holds of a new animation (one whose frames are no shipped preset's) in which nothing measured is short:
// which draft it is (and that a look of frames looked at before adds none), and no more (looks.test.js).
const unmeasured = /^[a-z-]+\.json is draft \d of the eight or more a new animation takes(?: \(its frames were looked at before, so this look adds none\))?, and not yet one to deliver: its numbers clear only the floor \(size, weight, light\)\. /;

test('stacked views keep every sheet whole, each under the one before and under its name', () => {
  const views = [sprite('red', '#ff0000'), sprite('blue', '#0000ff', 8)].map(recipe => ({ ...inspectProject(renderProject(recipe), { scale: 2 }), name: recipe.name }));
  const [red, blue] = views.map(view => view.sheet), stacked = stackViews(views);
  // A band above each sheet holds its name.
  const band = stacked.stack[0].y;
  assert.ok(band >= 9 && band <= 16, `${band}`);
  assert.deepEqual([stacked.sheet.width, stacked.sheet.height], [Math.max(red.width, blue.width), red.height + blue.height + 2 * band]);
  assert.deepEqual(stacked.stack, [{ name: 'red', y: band, height: red.height }, { name: 'blue', y: 2 * band + red.height, height: blue.height }]);
  // Every pixel of each sheet is where the stack says, and what the narrower sheet leaves is the sheet's background.
  for (const [sheet, top] of [[red, band], [blue, 2 * band + red.height]]) for (let y = 0; y < sheet.height; y++) for (let x = 0; x < sheet.width; x++) assert.deepEqual(pixel(stacked.sheet, x, top + y), pixel(sheet, x, y));
  assert.deepEqual(pixel(stacked.sheet, stacked.sheet.width - 1, band), pixel(red, 0, 0));
  // The names are written in the bands, in a light colour on the sheet's background, and nowhere else in them.
  const lit = top => { let count = 0; for (let y = top; y < top + band; y++) for (let x = 0; x < stacked.sheet.width; x++) if (pixel(stacked.sheet, x, y)[0] > 200) count++; return count; };
  assert.ok(lit(0) > 12 && lit(band + red.height) > 16 && lit(band + red.height) > lit(0), `${lit(0)} ${lit(band + red.height)}`);
  // Everything else, the bands round the names and what the narrower sheet leaves, is that background, to the last row.
  const inSheet = (x, y) => [[red, band], [blue, 2 * band + red.height]].some(([sheet, top]) => y >= top && y < top + sheet.height && x < sheet.width);
  for (let y = 0; y < stacked.sheet.height; y++) for (let x = 0; x < stacked.sheet.width; x++) if (!inSheet(x, y) && pixel(stacked.sheet, x, y)[0] <= 200) assert.deepEqual(pixel(stacked.sheet, x, y), pixel(red, 0, 0), `${x},${y}`);
  assert.deepEqual([stacked.cells, stacked.name], [views[0].cells, undefined]);
});

test('a version that renamed its frames is held against the older one place for place', () => {
  const picture = (names, xs) => ({ version: 1, name: 'plum', width: 8, height: 4, palette: { a: '#ff0000' }, frames: names.map((name, i) => ({ name, ops: [{ op: 'rect', x: xs[i], y: 0, w: 2, h: 4, color: 'a' }] })) });
  const look = (project, other, frames) => inspectAction(project, { inspection: { frames, scale: 1 }, beside: [{ id: 'old', recipe: other }], call: 'cli' }).drawn;
  const now = picture(['g1', 'g2'], [0, 6]), old = picture(['f1', 'f2'], [0, 6]);
  const drawn = look(now, old, ['g2']), [first, second] = drawn.stack;
  // The second row draws the old version's own second frame: the same picture as the first row's.
  const rows = ({ y, height }) => drawn.sheet.data.subarray(y * drawn.sheet.width * 4, (y + height) * drawn.sheet.width * 4);
  assert.deepEqual(rows(second), rows(first));
  // Swapped names are names both have, and mean what each calls so; with another number of frames, no place is meant.
  assert.doesNotThrow(() => look(picture(['f2', 'f1'], [0, 6]), old, ['f2']));
  assert.throws(() => look(now, picture(['f1', 'f2', 'f3'], [0, 3, 6]), ['g2']), /unknown frame "g2"/);
});

test('inspect --beside takes a shipped preset by its name, whole or one animation of it, with its own frames', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-beside-preset-')); t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(path.join(dir, 'red.json'), JSON.stringify({ ...sprite('red', '#ff0000'), animations: { blink: { frames: ['one', 'two'] } } }));
  const cli = (...args) => spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), ...args], { encoding: 'utf8', cwd: dir });
  const done = (...args) => { const result = cli(...args); assert.equal(result.status, 0, result.stderr + result.stdout); return JSON.parse(result.stdout); };
  // Each preset is named in the stack and drawn whole, though the first recipe is asked for one frame of its own.
  const reply = done('inspect', 'red.json', '--frames', 'one', '--beside', 'smoke-puff,ice-spells:impact', '--out', 'beside.png');
  assert.deepEqual(reply.stack.map(each => each.name), ['red.json', 'smoke-puff', 'ice-spells impact']);
  // One animation of a preset is that animation compiled alone, as a file of it draws.
  done('compile', '--preset', 'ice-spells', '--animation', 'impact', '--out', 'impact.json');
  done('compile', '--preset', 'smoke-puff', '--out', 'puff.json');
  const whole = done('inspect', 'red.json', '--beside', 'smoke-puff,ice-spells:impact', '--out', 'whole.png'), files = done('inspect', 'red.json', '--beside', 'puff.json,impact.json', '--out', 'files.png');
  assert.deepEqual(files.stack.map(({ y, height }) => [y, height]), whole.stack.map(({ y, height }) => [y, height]));
  const alone = file => done('inspect', file, '--out', `alone-${file.replace('.json', '.png')}`).sheet.height;
  assert.deepEqual(reply.stack.slice(1).map(each => each.height), [alone('puff.json'), alone('impact.json')]);
  assert.deepEqual([reply.look, reply.next], [undefined, undefined]);
  // With nothing asked about frames or scale, different animations are each one row of the same number of frames at
  // one scale (the widest canvas here is 64 pixels: eight cells at three times), and each row says what it amounts to.
  assert.deepEqual([whole.sheet.rows, whole.sheet.scale, whole.stack.map(row => [row.canvas, row.height])], [1, 3, [['4x4', 18], ['32x32', 102], ['64x64', 198]]]);
  assert.match(whole.look, /^Each row is up to 8 frames of what it plays, evenly spaced, every row at scale 3\. They are on a dark ground, where most effects are seen and a dark one must still show; background gives another\. draws: .+; holds: that side in half of its frames or more; loose: .+; stands: how far its strongest colours are from the ground's, of 255; shows: the most of its canvas that is 96 or more from it in one frame\.$/);
  // What to do with the look is said before the rows, not at the end of that legend: a sentence naming the weakest
  // part of the first row after each look, a closer look at it, the draft that comes next, and which one is delivered
  // (how many drafts that takes is in `weak`, with the count).
  assert.match(whole.next, /^Read the image as someone would who does not have the request and is not told which row is new: shapes that read at this size, beats, colour and finish\. Then write down, to hand over with it, one sentence, "The weakest part of my row is \.\.\." \(the part that person would point at first: .+\), and the three words that person would call your row: where those are not the request's subject, the drafts that follow change the drawing until they are\. Look at the weakest part enlarged \(pixelbolt inspect red\.json --frames 0-1 --scale 8 --out red\.zoom\.png shows its frames; give it the frames the part is in\)\. Draft 2, in files of its own, fixes that part or replaces it with a piece of a shipped effect, and is looked at this way again\. The one delivered, from the eighth on, is not the weakest row here, or has no part left that such a person would point at, and it shows the request: everything it names is there, as many, in the colours and in the order it gives, and nothing it did not name is drawn where the game's own art goes \(a ground, a base, a backdrop\)\. The rows under yours are what it is held to for size, weight and finish, whatever they show: --beside <name>,<name>:<animation> puts others of its kind there \(pixelbolt presets --find <word> lists them\)\.$/);
  assert.ok(Object.keys(whole).indexOf('next') < Object.keys(whole).indexOf('cells'));
  for (const row of whole.stack.slice(1)) { assert.ok(Number.isInteger(row.draws) && row.draws > 100, JSON.stringify(row)); assert.match(row.fills, /^\d+%$/); assert.match(row.loose, /^\d+%$/); assert.ok(Number.isInteger(row.thickest) && row.thickest >= 8, JSON.stringify(row)); assert.ok(Number.isInteger(row.holds) && row.holds >= 3 && row.holds <= row.thickest, JSON.stringify(row)); assert.ok(Number.isInteger(row.stands) && row.stands >= 120, JSON.stringify(row)); assert.match(row.shows, /^\d+%$/); }
  // The first is told in words when it is plainly the thin one: nothing in it 7 pixels thick, and half or less of
  // the least of the others. It fills its own canvas, so it is not told to draw more there.
  assert.deepEqual([whole.stack[0].draws, whole.stack[0].fills], [16, '100%']);
  assert.match(whole.weak, /^red\.json, before any marks are given: nothing in it is more than 4 pixels thick where theirs are \d+ and \d+, and of the new effects blind judges have marked, those with nothing 7 pixels thick averaged 4\.3 of 10 where the rest averaged 6\.2\. Change that first: give its main shape a filled body 8 pixels or more thick with a light side, a dark side and an outline \(a streak, a line or a chain is drawn as a ribbon that thick which tapers at its ends, or lies on such a body: a cloud, a glow\) \(pixelbolt help craft "New effects", steps 5 and 6\)\. It is draft 1 of the eight or more a new animation takes before it is delivered(; until the eighth, a render checked against the request fails that check)?\.$/);
  const named = decodePNG(await readFile(path.join(dir, 'whole.png'))), filed = decodePNG(await readFile(path.join(dir, 'files.png')));
  assert.deepEqual([named.width, named.height], [filed.width, filed.height]);
  // The impact's twelve frames are eight cells of 64 pixels at three times, with their gutters.
  assert.equal(named.width, 8 * 64 * 3 + 9 * 3);
  for (const { y, height } of whole.stack) assert.ok(Buffer.from(named.data.subarray(y * named.width * 4, (y + height) * named.width * 4)).equals(Buffer.from(filed.data.subarray(y * filed.width * 4, (y + height) * filed.width * 4))), `the sheet at ${y}`);
  // A first recipe of more frames than a row holds is drawn whole above the others, every frame in lines of a row's
  // cells: what is being worked on is seen frame by frame and beside the shipped ones in the one look.
  done('compile', '--preset', 'ice-shatter', '--out', 'shatter.json');
  const lines = done('inspect', 'shatter.json', '--beside', 'smoke-puff', '--out', 'lines.png');
  assert.deepEqual([lines.sheet.columns, lines.sheet.rows, lines.sheet.scale, lines.stack.map(each => [each.canvas, each.height])], [8, 2, 3, [['64x64', 2 * 64 * 3 + 3 * 3], ['32x32', 32 * 3 + 2 * 3]]]);
  assert.match(lines.look, /^The first is every frame it plays \(16\), 8 to a line; each of the others is one row of up to 8 of its frames, evenly spaced; all at scale 3\. They are on a dark ground, /);
  const drawn = decodePNG(await readFile(path.join(dir, 'lines.png')));
  assert.equal(drawn.width, 8 * 64 * 3 + 9 * 3);
  assert.equal(lines.weak, undefined);
  // The rows are on a dark ground, where a dark effect has to show as a light one does, unless a background is asked
  // for: then they are on that, and nothing is said of how far each stands from it.
  assert.deepEqual(pixel(drawn, lines.sheet.gap, lines.stack[0].y + lines.sheet.gap), [35, 37, 46, 255]);
  const grey = done('inspect', 'shatter.json', '--beside', 'smoke-puff', '--background', '808080', '--out', 'grey.png');
  assert.deepEqual(pixel(decodePNG(await readFile(path.join(dir, 'grey.png'))), grey.sheet.gap, grey.stack[0].y + grey.sheet.gap), [128, 128, 128, 255]);
  assert.deepEqual([grey.stack.map(row => row.stands), /dark ground|stands/.test(grey.look), grey.stack.map(row => row.holds)], [[undefined, undefined], false, lines.stack.map(row => row.holds)]);
  // Its lines are as wide as a row, so a canvas narrower than the widest has more of its own cells to a line. A
  // canvas smaller than the others' is drawn larger than they are, up to scale 8, its cells no larger than theirs:
  // forty frames of a sprite 4 pixels wide are two lines of twenty at scale 8 above the puff's eight cells at 5.
  const forty = Array.from({ length: 40 }, (_, index) => `f${index}`);
  await writeFile(path.join(dir, 'long.json'), JSON.stringify({ ...sprite('long', '#4aa8e8'), frames: forty.map((name, index) => ({ name, ops: [{ op: 'pixel', x: index % 4, y: (index >> 2) % 4, color: 'a' }] })), animations: { all: { frames: forty } } }));
  const long = done('inspect', 'long.json', '--beside', 'smoke-puff', '--out', 'long.png');
  assert.deepEqual([long.sheet.columns, long.sheet.rows, long.sheet.scale, long.stack.map(each => [each.canvas, each.height])], [20, 2, 8, [['4x4', 2 * 4 * 8 + 3 * 8], ['32x32', 32 * 5 + 2 * 5]]]);
  assert.match(long.look, /^The first is every frame it plays \(40\), 20 to a line; each of the others is one row of up to 8 of its frames, evenly spaced; the first at scale 8 and the others at scale 5: its canvas is smaller than theirs, so it is drawn larger here for its pixels to show \(its cells no larger than theirs\), one of its pixels 1\.6 times as large as one of theirs; where it is used and judged it is at their scale, that much smaller than it looks here\. They are on a dark ground, /);
  // A draft 32 pixels a side above rows 64 a side at scale 3 is at scale 5, sixteen frames in two lines of eight:
  // at 6 its cells would be as large as theirs and the image past what is read as drawn. The image is as wide as
  // the rows, and each row says its own canvas, so the numbers are of the art and not of how large it is shown.
  const half = Array.from({ length: 16 }, (_, index) => `f${index}`);
  await writeFile(path.join(dir, 'half.json'), JSON.stringify({ version: 1, name: 'half', width: 32, height: 32, palette: { a: '#ff8000' }, frames: half.map((name, index) => ({ name, ops: [{ op: 'rect', x: 2 + index, y: 6, w: 12, h: 12, color: 'a' }] })), animations: { all: { frames: half, loop: false } } }));
  const small = done('inspect', 'half.json', '--beside', 'shatter.json,impact.json', '--out', 'half.png');
  assert.deepEqual([small.sheet.columns, small.sheet.rows, small.sheet.scale, small.stack.map(each => [each.canvas, each.height])], [8, 2, 5, [['32x32', 2 * 32 * 5 + 3 * 5], ['64x64', 198], ['64x64', 198]]]);
  assert.match(small.look, /; the first at scale 5 and the others at scale 3: its canvas is smaller than theirs, so it is drawn larger here for its pixels to show \(its cells no larger than theirs\), one of its pixels 1\.7 times as large as one of theirs; where it is used and judged it is at their scale, that much smaller than it looks here\. /);
  const halved = decodePNG(await readFile(path.join(dir, 'half.png')));
  assert.equal(halved.width, 8 * 64 * 3 + 9 * 3);
  // Its first frame's square is 12 of its pixels a side, 60 on the image, from 2 and 6 pixels inside its cell.
  const corner = [small.sheet.gap + 2 * 5, small.stack[0].y + small.sheet.gap + 6 * 5];
  assert.deepEqual([pixel(halved, corner[0], corner[1]), pixel(halved, corner[0] + 59, corner[1] + 59), pixel(halved, corner[0] - 1, corner[1]), pixel(halved, corner[0] + 60, corner[1])], [[255, 128, 0, 255], [255, 128, 0, 255], [35, 37, 46, 255], [35, 37, 46, 255]]);
  // The same draft beside a canvas no larger than its own, or with a scale asked for, is drawn as the rows are.
  assert.match(done('inspect', 'half.json', '--beside', 'smoke-puff', '--out', 'level.png').look, /; all at scale \d\. /);
  assert.equal(done('inspect', 'half.json', '--beside', 'shatter.json', '--scale', '2', '--out', 'asked.png').look, undefined);
  // More frames than the image holds at the rows' scale are drawn at a smaller one, down to 2, in six lines at most,
  // evenly spaced past that; the reply says how many of them are shown.
  const sixty = Array.from({ length: 60 }, (_, index) => `f${index}`), box = (x, name) => ({ name, ops: [{ op: 'rect', x, y: 8, w: 24, h: 24, color: 'a' }] });
  await writeFile(path.join(dir, 'big.json'), JSON.stringify({ version: 1, name: 'big', width: 64, height: 64, palette: { a: '#ff0000' }, frames: sixty.map((name, index) => box(4 + index % 32, name)), animations: { all: { frames: sixty } } }));
  const big = done('inspect', 'big.json', '--beside', 'shatter.json', '--out', 'big.png');
  // Nothing measured is short in it, and nothing of it reaches an edge: what `weak` holds is only which draft it is.
  assert.deepEqual([big.sheet.columns, big.sheet.rows, big.sheet.scale, big.edges], [8, 6, 2, undefined]);
  assert.match(big.weak, unmeasured);
  assert.match(big.look, /^The first is 48 of the 60 frames it plays, evenly spaced, 8 to a line; each of the others is one row of up to 8 of its frames, evenly spaced; all at scale 2\. /);
  // Where the first draws along the canvas's top, left or right edge the reply says so apart from `weak`: a recipe
  // does not say which sides its effect is meant to leave by, so it is told and not called weak for it.
  await writeFile(path.join(dir, 'edge.json'), JSON.stringify({ version: 1, name: 'edge', width: 64, height: 64, palette: { a: '#ff0000' }, frames: [box(40, 'one'), box(30, 'two')], animations: { all: { frames: ['one', 'two'] } } }));
  const edge = done('inspect', 'edge.json', '--beside', 'shatter.json', '--out', 'edge.png');
  assert.match(edge.weak, unmeasured);
  assert.match(edge.edges, /^edge\.json draws along 24 pixels of the canvas's right edge, and whatever reaches past an edge is cut off there: right where it is meant to come from or leave by that side \(.+\), and where it is not, keep it inside or grow the canvas that way\.$/);
  // One as thick as the others for a frame and thin for the rest is the weak one by what it holds: the side of the
  // largest square it fills in the middle one of its frames. A puff 16 pixels thick for two frames of seventeen, and
  // loose grains after, was marked as the grains.
  const brief = Array.from({ length: 9 }, (_, index) => ({ name: `f${index}`, ops: [{ op: 'rect', x: 20, y: 20, w: 24, h: index ? 2 : 24, color: 'a' }] }));
  await writeFile(path.join(dir, 'brief.json'), JSON.stringify({ version: 1, name: 'brief', width: 64, height: 64, palette: { a: '#ff0000' }, frames: brief, animations: { all: { frames: brief.map(frame => frame.name) } } }));
  const held = done('inspect', 'brief.json', '--beside', 'shatter.json,smoke-puff', '--out', 'brief.png');
  assert.deepEqual([held.stack[0].thickest, held.stack[0].holds], [24, 2]);
  assert.match(held.weak, /^brief\.json, before any marks are given: in half of the frames it draws in, nothing is more than 2 pixels thick where theirs hold \d+ and \d+\. Change that first: keep a filled body \(a cloud, a glow, a ring with width\) through the main action, with the small things coming from it \(pixelbolt help craft "New effects", steps 5 and 6\)\. It is draft \d of the eight or more a new animation takes before it is delivered(; until the eighth, a render checked against the request fails that check)?\.$/);
  // Thickness is said only of one with nothing 7 pixels thick, with what judges made of such rows and what clears
  // it. A bar 6 thick is told; one 7 thick beside the same two, still half or less of theirs, is not.
  const bar = (name, thick) => ({ version: 1, name, width: 32, height: 32, palette: { a: '#ff0000' }, frames: [0, 1].map(index => ({ name: `f${index}`, ops: [{ op: 'rect', x: 1, y: 4 + index, w: 30, h: thick, color: 'a' }] })), animations: { all: { frames: ['f0', 'f1'] } } });
  await writeFile(path.join(dir, 'thin.json'), JSON.stringify(bar('thin', 6))); await writeFile(path.join(dir, 'stout.json'), JSON.stringify(bar('stout', 7)));
  const thin = done('inspect', 'thin.json', '--beside', 'shatter.json,smoke-puff', '--out', 'thin.png'), stout = done('inspect', 'stout.json', '--beside', 'shatter.json,smoke-puff', '--out', 'stout.png');
  assert.match(thin.weak, /^thin\.json, before any marks are given: nothing in it is more than 6 pixels thick where theirs are \d+ and \d+, and of the new effects blind judges have marked, those with nothing 7 pixels thick averaged 4\.3 of 10 where the rest averaged 6\.2\. Change that first: give its main shape a filled body 8 pixels or more thick with /);
  assert.deepEqual([thin.stack[0].thickest, stout.stack[0].thickest, stout.stack.slice(1).every(row => row.thickest >= 14), unmeasured.test(stout.weak)], [6, 7, true, true]);
  // One with nothing light in it is all but lost on the dark ground, whatever its size; on a ground it asks for
  // it is not held to that.
  await writeFile(path.join(dir, 'dim.json'), JSON.stringify({ version: 1, name: 'dim', width: 64, height: 64, palette: { a: '#2f2840' }, frames: [box(20, 'one'), box(21, 'two')], animations: { all: { frames: ['one', 'two'] } } }));
  const dim = done('inspect', 'dim.json', '--beside', 'shatter.json,smoke-puff', '--out', 'dim.png');
  assert.equal(dim.stack[0].stands, 18);
  assert.match(dim.weak, /^dim\.json, before any marks are given: on this dark ground nearly all of it is within 18 levels \(of 255\) of the ground's colour, where the strongest colours of theirs stand \d+ and \d+ off it\. Change that first: give it a rim, a core or highlights 96 levels or more off that colour, light enough to show on a dark scene \(a dark effect keeps its dark body inside them\) \(/);
  assert.match(done('inspect', 'dim.json', '--beside', 'shatter.json,smoke-puff', '--background', 'ffffff', '--out', 'dim-light.png').weak, unmeasured);
  // One whose fullest frame fills little of its canvas is told what it fills, what judges made of frames like it,
  // that a request's "small" is not seen, and how much larger each way clears it, to 12% of its canvas: a square of 8 at 2.8 times is 23.
  const boxed = (name, side, size = 64) => ({ version: 1, name, width: size, height: size, palette: { a: '#ff0000' }, frames: [0, 1].map(index => ({ name: `f${index}`, ops: [{ op: 'rect', x: 4 + index, y: 4, w: side, h: side, color: 'a' }] })), animations: { all: { frames: ['f0', 'f1'] } } });
  await writeFile(path.join(dir, 'speck.json'), JSON.stringify(boxed('speck', 8))); await writeFile(path.join(dir, 'slight.json'), JSON.stringify(boxed('slight', 20))); await writeFile(path.join(dir, 'filled.json'), JSON.stringify(boxed('filled', 8, 16)));
  const speck = done('inspect', 'speck.json', '--beside', 'shatter.json,smoke-puff', '--out', 'speck.png');
  assert.deepEqual([speck.stack[0].draws, speck.stack[0].fills], [64, '1%']);
  assert.match(speck.weak, /^speck\.json, before any marks are given: its fullest frame draws 64 pixels, 1% of its 64x64 canvas, where theirs draw \d+ and \d+ \(\d+% and \d+% of theirs\), and of the effects blind judges have marked, those that filled under 8% of their canvas averaged 4 of 10 where the rest averaged 6\.5\. Change that first: draw what is in it about 2\.8 times as large each way inside its canvas, its largest piece 23 by 23 pixels or more where it is 8 by 8 now, so that the frame draws 492 pixels or more \(12% of the canvas, where the marks of new effects levelled off; a fifth of it is 819\), however small, thin or tiny the request calls the thing and whatever kind it is \(of nine new effects each made four times, the four of small things, sparks, beads of rain, a swarm and a spent casing, were the four judges marked lowest: 3\.5 of 10 where the other five averaged 6\.3\); the request's word is about the thing in its scene, and the drawing is seen at this size by people who do not have the request; only a size in pixels the request gives for the thing itself stands against this; what shipped small things have around them counts toward it \(a flash where it starts, a glow that stays where it hit, a streak behind it, a puff or a glint where it lands\) \(pixelbolt help craft "New effects", steps 5 and 6\)\. It is draft \d of the eight or more a new animation takes before it is delivered(; until the eighth, a render checked against the request fails that check)?\.$/);
  // One that fills under 12% and draws half or less of the least of theirs is told to draw more, on a larger canvas
  // where the size is open: half of the least of theirs and one pixel clear it, or 12% of its own canvas if that is
  // less (492 of 64 by 64), which is as far as the judges' marks followed the count.
  const slight = done('inspect', 'slight.json', '--beside', 'fire-explosion,teleport-in', '--out', 'slight.png'), least = Math.min(...slight.stack.slice(1).map(row => row.draws));
  assert.ok(least >= 800 && least < 2048, `${least}`);
  assert.match(slight.weak, new RegExp(`^slight\\.json, before any marks are given: its fullest frame draws 400 pixels, 9% of its 64x64 canvas, where theirs draw \\d+ and \\d+ \\(\\d+% and \\d+% of theirs\\)\\. Change that first: draw what is in it about 1\\.[12] times as large each way \\(on a larger canvas where the request leaves the size open, inside this one where it names it\\), its largest piece 2[24] by 2[24] pixels or more where it is 20 by 20 now, so that the frame draws ${Math.min(Math.floor(least / 2) + 1, 492)} pixels or more \\(1[012]% of the canvas\\) \\(pixelbolt help craft "New effects", steps 5 and 6\\)\\. It is draft 1 of the eight or more a new animation takes before it is delivered(; until the eighth, a render checked against the request fails that check)?\\.$`));
  // One that fills 12% or more of its own canvas is not told to draw more there, however little that is beside
  // theirs: a count of pixels holds a small canvas the request named to effects on larger ones, and an agent held to
  // that stops believing the rest. 100 pixels of 32 by 32 are 9% and are asked for 123; 144 are 14% and are not.
  const filled = done('inspect', 'filled.json', '--beside', 'shatter.json,smoke-puff', '--out', 'filled.png');
  assert.deepEqual([filled.stack[0].draws, filled.stack[0].fills, unmeasured.test(filled.weak)], [64, '25%', true]);
  await writeFile(path.join(dir, 'low.json'), JSON.stringify(boxed('low', 10, 32))); await writeFile(path.join(dir, 'fair.json'), JSON.stringify(boxed('fair', 12, 32)));
  assert.match(done('inspect', 'low.json', '--beside', 'fire-explosion,teleport-in', '--out', 'low.png').weak, /^low\.json, before any marks are given: its fullest frame draws 100 pixels, 9% of its 32x32 canvas, where theirs draw \d+ and \d+ \(\d+% and \d+% of theirs\)[;.].* draw what is in it about 1\.2 times as large each way \(on a larger canvas where the request leaves the size open, inside this one where it names it\), its largest piece 12 by 12 pixels or more where it is 10 by 10 now, so that the frame draws 123 pixels or more \(12% of the canvas\)[; ]/);
  const fair = done('inspect', 'fair.json', '--beside', 'fire-explosion,teleport-in', '--out', 'fair.png');
  assert.deepEqual([fair.stack[0].fills, /its fullest frame/.test(fair.weak ?? '')], ['14%', false]);
  // A canvas too wide for five frames at scale 1 (an overlay 320 across) is still compared, in rows of four or three.
  const across = (name, width) => writeFile(path.join(dir, name), JSON.stringify({ version: 1, name: 'wide', width, height: 90, palette: { a: '#ffffff' }, frames: [box(40, 'one'), box(60, 'two')], animations: { all: { frames: ['one', 'two'] } } }));
  await across('wide.json', 320); await across('wider.json', 400); await across('widest.json', 600);
  const wide = done('inspect', 'wide.json', '--beside', 'smoke-puff', '--out', 'wide.png');
  assert.match(wide.look, /^Each row is up to 4 frames of what it plays, evenly spaced, every row at scale 1\. /);
  assert.deepEqual([wide.stack[0].canvas, wide.stack[0].draws, wide.stack[0].thickest], ['320x90', 576, 24]);
  assert.match(done('inspect', 'wider.json', '--beside', 'smoke-puff', '--out', 'wider.png').look, /^Each row is up to 3 frames of what it plays, evenly spaced, every row at scale 1\. /);
  assert.equal(done('inspect', 'widest.json', '--beside', 'smoke-puff', '--out', 'widest.png').look, undefined);
  // shipped stands for the two shipped effects nearest the recipe (here a loop in blues on a square canvas), once.
  assert.deepEqual(done('inspect', 'long.json', '--beside', 'shipped', '--out', 'shipped.png').stack.map(each => each.name), ['long.json', 'ice-crystal', 'rain-splash']);
  assert.deepEqual(done('inspect', 'long.json', '--beside', 'rain-splash,shipped,shipped', '--out', 'named.png').stack.map(each => each.name), ['long.json', 'rain-splash', 'ice-crystal']);
  // Where the first recipe shows one animation, a preset shows the one named or its only one, paced the same way.
  const paced = done('inspect', 'red.json', '--animation', 'blink', '--every', '100', '--beside', 'smoke-puff,ice-spells:impact', '--out', 'paced.png');
  assert.deepEqual(paced.stack.map(each => each.name), ['red.json', 'smoke-puff', 'ice-spells impact']);
  // A file by that name is the file; a name that is neither says so, and so does an animation the preset lacks.
  await writeFile(path.join(dir, 'smoke-puff'), JSON.stringify(sprite('mine', '#00ff00')));
  const own = done('inspect', 'red.json', '--beside', 'red.json', '--out', 'twice.png').stack[0].height;
  assert.deepEqual(done('inspect', 'red.json', '--beside', 'smoke-puff', '--out', 'file.png').stack.map(({ name, height }) => [name, height]), [['red.json', own], ['smoke-puff', own]]);
  const said = (...args) => { const result = cli(...args); assert.equal(result.status, 1); return JSON.parse(result.stdout || result.stderr).error; };
  assert.match(said('inspect', 'red.json', '--beside', 'smoke'), /^--beside smoke: no file by that name in .+, and no preset named "smoke"; did you mean .*"smoke-puff"/);
  assert.match(said('inspect', 'red.json', '--beside', 'ice-spells:nope'), /^--beside ice-spells:nope: no animation "nope"; this one has projectile-0, .*impact, area, buff/);
});

test('beside others an effect shows what plays, not the halves it is also compiled to for drawing round a character', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-beside-halves-')); t.after(() => rm(dir, { recursive: true, force: true }));
  const cli = (...args) => spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), ...args], { encoding: 'utf8', cwd: dir });
  const done = (...args) => { const result = cli(...args); assert.equal(result.status, 0, result.stderr + result.stdout); return JSON.parse(result.stdout); };
  // A ring round a character's feet: the compile makes the whole, and the half behind and the half in front.
  await writeFile(path.join(dir, 'halo.fx.json'), JSON.stringify({ format: 'pixelforge-fx', version: 1, name: 'halo', width: 32, height: 32, palette: { y: '#ffd166', w: '#ffffff' },
    effects: { halo: { frames: 4, loop: true, looks: { warm: { colors: ['y', 'w'], thresholds: [0.2, 0.6] } }, layers: [{ kind: 'ring', look: 'warm', at: [16, 16], radius: 10, width: 6, depth: 'split' }] } } }));
  await writeFile(path.join(dir, 'red.json'), JSON.stringify(sprite('red', '#ff0000')));
  assert.deepEqual(Object.keys(done('compile', 'halo.fx.json', '--out', 'halo.json').animations), ['halo', 'halo-back', 'halo-front']);
  const cells = reply => reply.cells.join(' ');
  // Alone, every frame is there to look at; beside others, the four that play, as asking for that animation gives.
  assert.match(cells(done('inspect', 'halo.json', '--out', 'alone.png')), /halo-back-0.*halo-front-0/);
  const beside = done('inspect', 'halo.json', '--beside', 'smoke-puff', '--out', 'beside.png'), asked = done('inspect', 'halo.json', '--animation', 'halo', '--beside', 'smoke-puff', '--out', 'asked.png');
  assert.doesNotMatch(cells(beside), /back|front/);
  assert.match(cells(beside), /halo-0.*halo-3/);
  assert.deepEqual(beside.stack, asked.stack);
  assert.ok(Buffer.from(decodePNG(await readFile(path.join(dir, 'beside.png'))).data).equals(Buffer.from(decodePNG(await readFile(path.join(dir, 'asked.png'))).data)));
  // A half is still shown when it is asked for, by its animation or its frames.
  assert.match(cells(done('inspect', 'halo.json', '--animation', 'halo-back', '--beside', 'smoke-puff', '--out', 'back.png')), /halo-back-0/);
  assert.match(cells(done('inspect', 'halo.json', '--frames', 'halo-front-*', '--beside', 'smoke-puff', '--out', 'front.png')), /halo-front-0/);
  // And the effect is drawn the same way when it is the one beside: as tall as its four frames, not its twelve.
  const under = done('inspect', 'red.json', '--beside', 'halo.json', '--out', 'under.png');
  assert.equal(under.stack[1].height, beside.stack[0].height);
  // Where a scale is asked for, each recipe is drawn whole at it, and the effect is still its four frames.
  const whole = done('inspect', 'red.json', '--scale', '2', '--beside', 'halo.json', '--out', 'whole.png');
  assert.deepEqual([whole.look, whole.stack[1].height], [undefined, done('inspect', 'halo.json', '--animation', 'halo', '--scale', '2', '--out', 'four.png').sheet.height]);
});

test('compiling an effect written by hand gives the command that draws it above the shipped effects nearest it in colour and shape', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-judged-')); t.after(() => rm(dir, { recursive: true, force: true }));
  const cli = (...args) => spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), ...args], { encoding: 'utf8', cwd: dir });
  const done = (...args) => { const result = cli(...args); assert.equal(result.status, 0, result.stderr + result.stdout); return JSON.parse(result.stdout); };
  const effect = (loop, width, height, palette) => ({ format: 'pixelforge-fx', version: 1, name: 'mine', width, height, palette, symbols: { dot: ['ab', 'ca'] },
    effects: { mine: { frames: 6, ...(loop && { loop: true }), emitters: [{ at: [8, 8], rate: 1, life: 2, speed: 1, shapes: ['dot'] }] } } });
  // The colour family most of a palette is in; near blacks, near whites and what is mostly see-through say nothing.
  const fire = { a: '#a3200c', b: '#e8590c', c: '#ffa94d' }, ice = { a: '#1d2f6b', b: '#4aa8e8', c: '#d8f6ff' }, plain = { a: '#ffffff', b: '#f4f4f4', c: '#101010' };
  assert.deepEqual([fire, ice, plain, { a: '#7a5a3c', b: '#a8825a' }, { a: '#ffc93c', b: '#c98a00' }, { a: '#3fa34d' }, { a: '#8a4fd8' }, { a: '#8a8a92' }, { a: '#e8590c20', b: 'transparent' }, undefined].map(tintOf),
    ['warm', 'blue', undefined, 'earth', 'gold', 'green', 'purple', 'grey', undefined, undefined]);
  // A hero's colours don't put the healing spell round the hero beside fire.
  const hero = { a: '#c94a3f', b: '#ee7a50', c: '#c9805c', d: '#efb184', e: '#55d465' };
  assert.deepEqual([yardsticks(false, 64, 64, hero)[0], yardsticks(false, 64, 64, hero, 'healing-burst')[0]], ['fire-spells:impact', 'healing-circle']);
  // An effect is put beside those of its colours first, and among them the ones whose canvas is nearest its own in
  // shape: fire beside fire, a wide one beside the low one, a tall one beside the column. A family with one effect
  // to go beside takes its second from the family next to it (gold from fire), and with no colour to go by, shape
  // alone chooses.
  let first = true;
  for (const [loop, width, height, palette, beside] of [[false, 16, 16, fire, ['fire-spells:impact', 'fire-explosion']], [false, 96, 48, fire, ['lava-bubble', 'fire-spells:impact']], [true, 32, 48, fire, ['wall-torch', 'fire-spells:buff']],
    [false, 64, 64, ice, ['ice-shatter', 'slash-hit']], [true, 64, 24, ice, ['rain-splash', 'ice-crystal']], [true, 80, 64, { a: '#c98a00', b: '#ffc93c', c: '#ffe58a' }, ['stun-stars', 'fire-spells:buff']], [false, 24, 48, plain, ['level-up', 'teleport-in']], [true, 16, 16, plain, ['fire-spells:buff', 'vortex']]]) {
    assert.deepEqual(yardsticks(loop, width, height, palette), beside);
    await writeFile(path.join(dir, 'mine.fx.json'), JSON.stringify(effect(loop, width, height, palette)));
    // The look is named after the recipe, and written over an earlier one only where the compile was.
    if (first) assert.match(done('compile', 'mine.fx.json', '--out', 'mine.json').hint, /^Look at it with pixelbolt inspect mine\.json --beside shipped --out mine\.look\.png: its frames in lines above /);
    const { hint } = done('compile', 'mine.fx.json', '--out', 'mine.json', '--force');
    const command = /^Look at it with pixelbolt (inspect mine\.json --beside shipped --out mine\.look\.png --force): its frames in lines above a row each of (\S+) and (\S+), shipped effects in its colours that it is held to for size, weight and finish whatever their subject \(--beside <name>,<name> for others\), at one scale/.exec(hint);
    assert.ok(command, hint);
    assert.deepEqual([command[2], command[3]], beside);
    assert.match(hint, /That is the look for anything built or changed by hand, after every draft \(eight drafts or more of what no preset covers, two of a preset tuned to a request it covers\): its reply says what to do with it, and pixelbolt help craft "New effects" \(step 7\) what to look for\.$/);
    // The command runs as it is written, and draws this effect above those two.
    assert.deepEqual(done(...command[1].split(' ')).stack.map(each => each.name), ['mine.json', ...beside.map(name => name.replace(':', ' '))]);
    first = false;
  }
  // Each of the effects named is a preset that plays that way, on that canvas, in those colours (compiled here, as the
  // CLI and inspect --beside compile them); a preset compiled as it ships, a fluid whole or one animation of an fx set,
  // has nothing to be judged by.
  for (const [kind, each] of Object.entries(YARDSTICKS)) for (const [name, width, height, tint] of each) {
    const [preset, animation] = name.split(':'), { source } = await loadPreset(await findPreset(preset));
    const { recipe } = compileAction(source, { preset, ...(animation && { animation: [animation] }), call: 'cli' });
    assert.equal(Object.values(recipe.animations)[0].loop !== false, kind === 'loop', name);
    assert.deepEqual([recipe.width, recipe.height, tintOf(recipe.palette)], [width, height, tint], name);
  }
  for (const options of [['smoke-puff'], ['fire-spells', '--animation', 'buff']]) assert.equal(done('compile', '--preset', ...options, '--out', `${options[0]}.json`).hint, undefined);
  // A character is not an effect: its hint is about its own review, never this one.
  assert.doesNotMatch(done('compile', path.join(root, 'examples/hero.poses.json'), '--out', 'hero.json').hint ?? '', /beside/);
});

test('inspect --beside and pixel_inspect beside draw the variants in one image and say where each starts', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-beside-')); t.after(() => rm(dir, { recursive: true, force: true }));
  const files = {};
  for (const [name, color] of [['red', '#ff0000'], ['blue', '#0000ff'], ['green', '#00ff00']]) { files[name] = path.join(dir, `${name}.json`); await writeFile(files[name], JSON.stringify(sprite(name, color))); }
  const cli = (...args) => spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), ...args], { encoding: 'utf8', cwd: dir });
  const out = path.join(dir, 'all.png'), made = cli('inspect', 'red.json', '--beside', 'blue.json,green.json', '--frames', 'one', '--scale', '2', '--out', 'all.png');
  assert.equal(made.status, 0, made.stderr + made.stdout);
  const reply = JSON.parse(made.stdout), alone = inspectProject(renderProject(sprite('red', '#ff0000')), { frames: ['one'], scale: 2 }).sheet;
  const band = reply.stack[0].y;
  assert.deepEqual(reply.stack, ['red.json', 'blue.json', 'green.json'].map((name, index) => ({ name, y: band + index * (band + alone.height), height: alone.height })));
  assert.deepEqual([reply.sheet.height, reply.cells], [(band + alone.height) * 3, ['one: 100 ms']]);
  const image = decodePNG(await readFile(out)), centre = index => pixel(image, alone.gap + 2, reply.stack[index].y + alone.gap + 2);
  assert.deepEqual([image.width, image.height, centre(0), centre(1), centre(2)], [reply.sheet.width, (band + alone.height) * 3, [255, 0, 0, 255], [0, 0, 255, 255], [0, 255, 0, 255]]);
  // What reads one recipe at a time is refused, and a file that is not there is named.
  const said = (...args) => { const result = cli(...args); assert.equal(result.status, 1); return result.stdout + result.stderr; };
  assert.match(said('inspect', 'red.json', '--beside', 'blue.json', '--grid'), /--beside draws several recipes in one image, and --grid writes one recipe's pixels as text: run inspect --grid on that recipe without --beside/);
  // --native still gives the first recipe's own sheet at its true size, beside the stacked image. Variants of one
  // drawing are compared whole, with no marks to give.
  const native = JSON.parse(cli('inspect', 'red.json', '--beside', 'blue.json', '--native', '--out', 'native.png').stdout);
  assert.deepEqual([native.ok, native.nativeSheet.scale, native.stack.length, native.look, decodePNG(await readFile(path.join(dir, 'native.native.png'))).width], [true, 1, 2, undefined, native.nativeSheet.width]);
  assert.match(said('inspect', 'red.json', '--beside', 'missing.json'), /missing\.json/);
  // A recipe that lacks the frame asked for is named, where the error named only the frame.
  await writeFile(path.join(dir, 'short.json'), JSON.stringify({ ...sprite('short', '#ffffff'), frames: sprite('short', '#ffffff').frames.slice(0, 1) }));
  assert.match(said('inspect', 'red.json', '--beside', 'short.json', '--frames', 'two'), /--beside short\.json: inspect\.frames\[0\]: unknown frame/);
  assert.match(said('inspect', 'red.json', '--beside', 'blue.json', '--motion', 'idle'), /--beside cannot be combined with --motion/);

  const input = new PassThrough(), output = new PassThrough(), waiting = new Map();
  let buffer = '', id = 0;
  output.on('data', chunk => { buffer += chunk; for (let end; (end = buffer.indexOf('\n')) !== -1; buffer = buffer.slice(end + 1)) { const message = JSON.parse(buffer.slice(0, end)); waiting.get(message.id)?.(message); } });
  startMCP({ input, output, root: dir, directory: path.join(dir, 'output') }); t.after(() => input.end());
  const call = (method, params) => new Promise(resolve => { waiting.set(++id, resolve); input.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  await call('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'beside-test', version: '1' } });
  const tool = async (name, args) => { const result = (await call('tools/call', { name, arguments: args })).result; return { ...result, info: JSON.parse(result.content[0].text) }; };
  const blue = (await tool('pixel_validate', { project: sprite('blue', '#0000ff') })).info.revision, green = (await tool('pixel_validate', { project: sprite('green', '#00ff00') })).info.revision;
  const both = await tool('pixel_inspect', { project: sprite('red', '#ff0000'), beside: [blue, green], frames: ['one'], scale: 2 });
  assert.deepEqual(both.info.stack, [{ name: 'red', y: band, height: alone.height }, { name: `blue ${blue}`, y: 2 * band + alone.height, height: alone.height }, { name: `green ${green}`, y: 3 * band + alone.height * 2, height: alone.height }]);
  const picture = decodePNG(Buffer.from(both.content.find(item => item.type === 'image').data, 'base64'));
  assert.deepEqual(pixel(picture, alone.gap + 2, both.info.stack[2].y + alone.gap + 2), [0, 255, 0, 255]);
  const refused = await tool('pixel_inspect', { project: sprite('red', '#ff0000'), beside: ['nosuchrevision'] });
  assert.equal(refused.isError, true);
  // Over MCP too, different animations are rows of the same number of frames at one scale (the first, where its
  // canvas is the smaller, larger than the rest), each with what it amounts to; the variants above, one drawing in
  // three colours, had no marks to give.
  assert.equal(both.info.look, undefined);
  const puff = (await tool('pixel_compile', { preset: 'smoke-puff' })).info.revision, shatter = (await tool('pixel_compile', { preset: 'ice-shatter' })).info.revision;
  const rows = await tool('pixel_inspect', { revision: puff, beside: [shatter] });
  assert.match(rows.info.look, /^The first is every frame it plays \(19\), 7 to a line; each of the others is one row of up to 8 of its frames, evenly spaced; the first at scale 6 and the others at scale 3: its canvas is smaller than theirs, so it is drawn larger here for its pixels to show \(its cells no larger than theirs\), one of its pixels 2 times as large as one of theirs; where it is used and judged it is at their scale, that much smaller than it looks here\./);
  assert.deepEqual(rows.info.stack.map(row => [row.canvas, row.height, Object.keys(row).join()]), [['32x32', 3 * 32 * 6 + 4 * 6, 'name,y,height,canvas,draws,fills,thickest,holds,loose,stands,shows'], ['64x64', 198, 'name,y,height,canvas,draws,fills,thickest,holds,loose,stands,shows']]);
  // "shipped" in place of a revision is the two shipped effects nearest the recipe, and compiling a source written by
  // hand names that call; a preset compiled as it ships has nothing to be judged by.
  const mine = await tool('pixel_compile', { source: JSON.parse(await readFile(path.join(root, 'examples/ice-shatter.fx.json'), 'utf8')) });
  assert.match(mine.info.hint, /^Look at it with pixel_inspect: this revision and "beside": \["shipped"\] draw its frames in lines above a row each of ice-shatter and slash-hit, shipped effects in its colours that it is held to for size, weight and finish whatever their subject, /);
  assert.match(mine.info.hint, /after every draft \(eight drafts or more of what no preset covers, two of a preset tuned to a request it covers\): its reply says what to do with it, and pixel_help with topic "craft" and name "New effects" \(step 7\) what to look for\.$/);
  assert.equal((await tool('pixel_compile', { preset: 'ice-shatter' })).info.hint, undefined);
  const nearest = (await tool('pixel_inspect', { revision: mine.info.revision, beside: ['shipped', 'shipped'] })).info;
  assert.deepEqual([nearest.stack.map(row => row.name), nearest.weak], [['ice-shatter', 'ice-shatter', 'slash-hit'], undefined]);
  // Over MCP the weak one is sent to the help tool, not to a shell command.
  const small = (await tool('pixel_inspect', { project: { ...sprite('red', '#ff0000'), animations: { blink: { frames: ['one', 'two'] } } }, beside: ['shipped'] })).info;
  assert.match(small.weak, /^red, before any marks are given: nothing in it is more than 4 pixels thick where theirs are \d+ and \d+, and of the new effects blind judges have marked, those with nothing 7 pixels thick averaged 4\.3 of 10 where the rest averaged 6\.2\. Change that first: .+ \(pixel_help with topic "craft" and name "New effects", steps 5 and 6\)\. It is draft 1 of the eight or more a new animation takes before it is delivered(; until the eighth, a render checked against the request fails that check)?\.$/);
  // An option a tool lacks is named, with the options it has.
  const guessed = await call('tools/call', { name: 'pixel_inspect', arguments: { project: sprite('red', '#ff0000'), besides: [blue], colours: true } });
  assert.equal(guessed.error.code, -32602);
  assert.match(guessed.error.message, /^Invalid tool arguments: pixel_inspect has no option "besides", "colours"; its options are .*\bbeside\b.*\bpalette\b/);
});

test('render and inspect say unasked what an effect lacks alone, and name the look beside shipped effects', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-weak-alone-')); t.after(() => rm(dir, { recursive: true, force: true }));
  const cli = (...args) => spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), ...args], { encoding: 'utf8', cwd: dir });
  const done = (...args) => { const result = cli(...args); assert.equal(result.status, 0, result.stderr + result.stdout); return JSON.parse(result.stdout); };
  // Six frames of a square that slides, on a canvas 48 by 32: 36 pixels fill 2% of it, 144 fill 9%.
  const names = count => Array.from({ length: count }, (_, index) => `f${index}`);
  const effect = (name, side, { color = '#ff8000', count = 6, width = 48, height = 32, extra = [] } = {}) => ({ version: 1, name, width, height, palette: { a: color }, frames: names(count).map((frame, index) => ({ name: frame, ops: [{ op: 'rect', x: 2 + index, y: 2, w: side, h: side, color: 'a' }, ...extra] })), animations: { play: { frames: names(count), loop: false } } });
  const save = async (file, recipe) => { await writeFile(path.join(dir, file), JSON.stringify(recipe)); return file; };
  const sparse = /^speck as an effect, before any marks are given: its fullest frame draws 36 pixels, 2% of its 48x32 canvas, where the shipped effects fill 8% to 48% of theirs, a fifth in the middle, and of the effects blind judges have marked, those that filled under 8% of their canvas averaged 4 of 10 where the rest averaged 6\.5\. Change that first: draw what is in it about 2\.3 times as large each way inside its canvas, its largest piece 14 by 14 pixels or more where it is 6 by 6 now, so that the frame draws 185 pixels or more \(12% of the canvas, where the marks of new effects levelled off; a fifth of it is 307\), however small, thin or tiny the request calls the thing and whatever kind it is \(of nine new effects each made four times, the four of small things, sparks, beads of rain, a swarm and a spent casing, were the four judges marked lowest: 3\.5 of 10 where the other five averaged 6\.3\); the request's word is about the thing in its scene, and the drawing is seen at this size by people who do not have the request; only a size in pixels the request gives for the thing itself stands against this; what shipped small things have around them counts toward it \(a flash where it starts, a glow that stays where it hit, a streak behind it, a puff or a glint where it lands\) \(pixelbolt help craft "New effects", steps 5 and 6\)\. Then look at it beside shipped effects: pixelbolt inspect speck\.json --beside shipped --out speck\.look\.png\.$/;
  await save('speck.json', effect('speck', 6));
  // Every recipe is rendered on its way out, looked at or not: the reply says it there, before the check of the files.
  const rendered = done('render', 'speck.json', '--out', 'speck-out');
  assert.match(rendered.weak, sparse);
  assert.deepEqual([rendered.ok, Object.keys(rendered).indexOf('weak') < Object.keys(rendered).indexOf('check')], [true, true]);
  assert.match(done('inspect', 'speck.json', '--out', 'speck.png').weak, sparse);
  // In an inspect reply it comes before what was drawn: under a list of --diagnostics, agents did not read as far as it.
  const told = Object.keys(done('inspect', 'speck.json', '--diagnostics', '--out', 'speck-told.png'));
  assert.deepEqual([told.includes('diagnostics'), told.indexOf('weak') < told.indexOf('cells'), told.indexOf('weak') < told.indexOf('diagnostics')], [true, true, true]);
  // The command it ends with runs as written, and says the same of it beside the two shipped effects nearest it.
  const beside = done(...sparse.source.match(/pixelbolt (inspect .+?\.png)/)[1].replace(/\\/g, '').split(' '));
  assert.match(beside.weak, /^speck\.json, before any marks are given: its fullest frame draws 36 pixels, 2% of its 48x32 canvas, where theirs draw \d+ and \d+ \(\d+% and \d+% of theirs\), and of the effects blind judges have marked, /);
  assert.equal(beside.stack.length, 3);
  // One that fills 8% or more, stands off a dark scene and is not in bits is told nothing.
  await save('body.json', effect('body', 12));
  assert.deepEqual([done('render', 'body.json', '--out', 'body-out').weak, done('inspect', 'body.json', '--out', 'body.png').weak], [undefined, undefined]);
  // How a new animation is worked on is said of every recipe that plays one animation, weak or not, by render and by
  // a plain look, before what was drawn; not by a look at a region, a grid, chosen frames or the palette.
  const routine = /^An animation you built or changed is looked at beside shipped effects after every draft, whatever it shows \(an effect, an icon or a piece of UI that moves, a pickup, a prop, weather\) and however it was made \(a source compiled, a recipe written by hand or by a script\): pixelbolt inspect body\.json --beside shipped --out body\.look\.png\. That reply says what to do with the look, through eight drafts or more of an animation no preset covers\. A preset or an example as it ships, and a character's poses, need none\.$/;
  const again = done('render', 'body.json', '--out', 'body-next'), plain = done('inspect', 'body.json', '--out', 'body-plain.png');
  assert.match(again.next, routine); assert.match(plain.next, routine);
  assert.ok(Object.keys(again).indexOf('next') < Object.keys(again).indexOf('check') && Object.keys(plain).indexOf('next') < Object.keys(plain).indexOf('cells'));
  for (const more of [['--region', '0,0,8,8'], ['--grid'], ['--frames', 'f0,f1'], ['--palette']]) assert.equal(done('inspect', 'body.json', ...more).next, undefined, more[0]);
  assert.match(done('inspect', 'speck.json').next, /--out speck\.look\.png\. That reply says what to do with the look, through eight drafts/);
  // One with nothing light in it is lost on a dark scene, and is told how far off that colour clears it.
  await save('dark.json', effect('dark', 12, { color: '#2f2840' }));
  assert.match(done('render', 'dark.json', '--out', 'dark-out').weak, /^dark as an effect, before any marks are given: on a dark scene \(#23252e\) nearly all of it is within 18 levels \(of 255\) of the scene's colour, where the strongest colours of the shipped effects stand 149 or more off it\. Change that first: give it a rim, a core or highlights 96 levels or more off that colour, light enough to show on a dark scene \(a dark effect keeps its dark body inside them\) \(pixelbolt help craft "New effects", steps 5 and 6\)\. Then look at it beside shipped effects: pixelbolt inspect dark\.json --beside shipped --out dark\.look\.png\.$/);
  // One that stands off the scene by a highlight alone is the dim one: a body 71 levels off it with four white pixels
  // shows on none of its canvas, and is told how many pixels of it must be light (6% of 48 by 32 is 93).
  await save('muddy.json', { ...effect('muddy', 12, { color: '#6a2a33', extra: [{ op: 'rect', x: 6, y: 6, w: 2, h: 2, color: 'w' }] }), palette: { a: '#6a2a33', w: '#ffffff' } });
  assert.match(done('render', 'muddy.json', '--out', 'muddy-out').weak, /^muddy as an effect, before any marks are given: no frame of it has more than 4 pixels, 0% of its canvas, that are 96 levels \(of 255\) or more off a dark scene's colour \(#23252e\), and of the new effects blind judges have marked, those with under 4% of their canvas that far off it averaged 4 of 10 where the rest averaged 6\.3\. Change that first: make more of it light, until a frame has 93 pixels or more that far off that colour \(6% of the canvas, where those marks levelled off\): a lighter main colour, a lit side or a bright core on its main shape, or a light rim 2 pixels wide round a body that is dark by nature \(dark red drops and a dark grey key, each with a highlight of a few pixels, were called muddy and marked 4 and 5\) \(pixelbolt help craft "New effects", steps 5 and 6\)\. Then look at it beside shipped effects: pixelbolt inspect muddy\.json --beside shipped --out muddy\.look\.png\.$/);
  const muddy = done('inspect', 'muddy.json', '--beside', 'shipped', '--out', 'muddy.look.png');
  assert.deepEqual([muddy.stack[0].stands, muddy.stack[0].shows], [220, '0%']);
  assert.match(muddy.weak, /no frame of it has more than 4 pixels, 0% of its canvas, that are 96 levels \(of 255\) or more off this dark ground's colour, where theirs have \d+% and \d+% of theirs, and of the new effects blind judges have marked, /);
  // One whose frames draw and do not show: a dark panel 25 levels off the scene in five of its six frames, and a
  // bright one in the last. Its strongest colours and its best frame clear the two checks above, and nothing more is
  // said of the five: what cleared a line about them was a rim or an outline the request had not asked for.
  const shade = name => { const made = effect(name, 16, { color: '#3c3e47' }); made.palette.b = '#ffd060'; made.frames[5].ops[0].color = 'b'; return made; };
  await save('shade.json', shade('shade'));
  assert.deepEqual([done('render', 'shade.json', '--out', 'shade-out').weak, done('inspect', 'shade.json', '--out', 'shade.png').weak], [undefined, undefined]);
  const shaded = done('inspect', 'shade.json', '--beside', 'shipped', '--out', 'shade.look.png');
  assert.deepEqual([shaded.stack[0].stands, shaded.stack[0].shows], [220, '16%']);
  assert.ok(!(shaded.weak ?? '').includes('before any marks are given'), shaded.weak);
  // One of which a fifth or more is bits of a few pixels is told to draw fewer, bigger things: 40 dots round a body of 144.
  const dots = Array.from({ length: 40 }, (_, index) => ({ op: 'pixel', x: 20 + 2 * (index % 10), y: 20 + 2 * (index >> 3), color: 'a' }));
  await save('bits.json', effect('bits', 12, { extra: dots }));
  assert.match(done('render', 'bits.json', '--out', 'bits-out').weak, /^bits as an effect, before any marks are given: 2\d% of what it draws is bits of 6 pixels or fewer\. Change that first: draw fewer, bigger things \(/);
  // Not an effect's to answer: fewer than four frames, several animations, a screen of small things (a canvas over
  // 128 pixels a side), a simulation of more than 128 frames, and layers picked out of the drawing.
  await save('brief.json', effect('brief', 6, { count: 3 }));
  await save('long.json', effect('long', 6, { count: 129 }));
  await save('two.json', { ...effect('two', 6), animations: { open: { frames: names(6) }, close: { frames: names(6).reverse() } } });
  await save('screen.json', effect('screen', 6, { width: 160, height: 90 }));
  for (const file of ['brief.json', 'two.json', 'screen.json', 'long.json']) assert.equal(done('render', file, '--out', `${file}-out`).weak, undefined, file);
  // The routine is for what plays one animation as an effect does: a screen of small things too, however large.
  assert.deepEqual(['brief.json', 'two.json', 'screen.json', 'long.json'].map(file => typeof done('inspect', file).next), ['undefined', 'undefined', 'string', 'undefined']);
  await save('layered.json', { ...effect('layered', 6), frames: names(6).map((frame, index) => ({ name: frame, layers: [{ name: 'dot', ops: [{ op: 'rect', x: 2 + index, y: 2, w: 6, h: 6, color: 'a' }] }] })) });
  assert.deepEqual([typeof done('inspect', 'layered.json', '--out', 'layered.png').weak, done('inspect', 'layered.json', '--layers', 'dot', '--out', 'dot.png').weak], ['string', undefined]);
  // Over MCP the look it names is pixel_inspect's, for render and inspect alike.
  const input = new PassThrough(), output = new PassThrough(), waiting = new Map();
  let buffer = '', id = 0;
  output.on('data', chunk => { buffer += chunk; for (let end; (end = buffer.indexOf('\n')) !== -1; buffer = buffer.slice(end + 1)) { const message = JSON.parse(buffer.slice(0, end)); waiting.get(message.id)?.(message); } });
  startMCP({ input, output, root: dir, directory: path.join(dir, 'output') }); t.after(() => input.end());
  const call = (method, params) => new Promise(resolve => { waiting.set(++id, resolve); input.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  await call('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'weak-test', version: '1' } });
  const tool = async (name, args) => JSON.parse((await call('tools/call', { name, arguments: args })).result.content[0].text);
  const over = /^speck as an effect, before any marks are given: its fullest frame draws 36 pixels, 2% of its 48x32 canvas, .+ \(pixel_help with topic "craft" and name "New effects", steps 5 and 6\)\. Then look at it beside shipped effects: pixel_inspect with this revision and "beside": \["shipped"\]\.$/;
  const sent = await tool('pixel_render', { project: effect('speck', 6) });
  assert.match(sent.weak, over);
  assert.match((await tool('pixel_inspect', { revision: sent.revision })).weak, over);
  const routineOver = /^An animation you built or changed is looked at beside shipped effects after every draft, .+: pixel_inspect with this revision and "beside": \["shipped"\]\. That reply says what to do with the look, through eight drafts or more of an animation no preset covers\. /;
  assert.match(sent.next, routineOver); assert.match((await tool('pixel_inspect', { revision: sent.revision })).next, routineOver);
  assert.match((await tool('pixel_inspect', { revision: sent.revision, beside: ['shipped'] })).next, /^Read the image as someone would who does not have the request .+ whatever they show: pixel_compile with "preset": "<name>" gives another of its kind as a revision to put in "beside" \(pixel_help with topic "presets" and find lists them\)\.$/);
  const heard = Object.keys(await tool('pixel_inspect', { revision: sent.revision, diagnostics: true }));
  assert.deepEqual([heard.includes('diagnostics'), heard.indexOf('weak') < heard.indexOf('cells'), heard.indexOf('weak') < heard.indexOf('diagnostics')], [true, true, true]);
  assert.match((await tool('pixel_inspect', { revision: sent.revision, beside: ['shipped'] })).weak, /^speck, before any marks are given: its fullest frame draws 36 pixels, 2% of its 48x32 canvas, where theirs draw /);
  assert.equal((await tool('pixel_render', { project: effect('body', 12) })).weak, undefined);
});

test('the palette report says which keys colour which layers, ramps together, for a colour variant', async t => {
  const figure = { version: 1, name: 'figure', width: 6, height: 6, palette: { k: '#101010', a: '#802020', b: '#c04040', s: '#e0b090', x: '#00ff00', glass: '#4080ff80' }, ramps: [['a', 'b']],
    frames: [{ name: 'stand', layers: [
      { name: 'coat', ops: [{ op: 'rect', x: 0, y: 2, w: 4, h: 4, color: 'a' }, { op: 'rect', x: 1, y: 3, w: 2, h: 2, color: 'b' }] },
      { name: 'head', ops: [{ op: 'rect', x: 1, y: 0, w: 2, h: 2, color: 's' }, { op: 'pixel', x: 1, y: 0, color: 'k' }, { op: 'pixel', x: 2, y: 3, color: 'a' }] },
      { name: 'visor', ops: [{ op: 'pixel', x: 2, y: 0, color: 'glass' }] }] }] };
  const use = paletteUse(renderProject(figure, { owners: true }));
  // The coat's ramp dark to light with the layers each key colours, most first; then the rest by pixels; then what
  // draws nothing; a translucent key over another colour is a blend that no key names.
  assert.deepEqual(use, { ramps: [['a #802020: 13 px on coat, head', 'b #c04040: 3 px on coat']], others: ['s #e0b090: 2 px on head', 'k #101010: 1 px on head'], unused: ['x', 'glass'], blended: 1, layers: 'coat, head, visor', counted: 'every pixel of the one frame, whatever the view shows' });
  assert.throws(() => paletteUse(renderProject(figure)), /palette needs the project rendered with \{ owners: true \}/);
  // Two keys of one colour can't be told apart in the pixels: the first is counted, and `same` says so.
  const twin = paletteUse(renderProject({ ...figure, palette: { ...figure.palette, x: '#802020' } }, { owners: true }));
  assert.deepEqual([twin.same, twin.unused, twin.ramps], [['x is the colour of a, and counted there'], ['glass'], use.ramps]);
  // A key may hold a space, and is still named once (it was listed under `same` and under `unused` too).
  const spaced = paletteUse(renderProject({ ...figure, palette: { ...figure.palette, 'dark red': '#802020' } }, { owners: true }));
  assert.deepEqual([spaced.same, spaced.unused], [['dark red is the colour of a, and counted there'], ['x', 'glass']]);
  // A recipe without ramps lists its keys under `keys`.
  assert.deepEqual(Object.keys(paletteUse(renderProject({ ...figure, ramps: undefined }, { owners: true }))), ['keys', 'unused', 'blended', 'layers', 'counted']);
  // inspect --palette and pixel_inspect palette carry it.
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-palette-')); t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(path.join(dir, 'figure.json'), JSON.stringify(figure));
  const made = spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), 'inspect', 'figure.json', '--palette'], { encoding: 'utf8', cwd: dir });
  assert.deepEqual(JSON.parse(made.stdout).palette, use, made.stderr);
  const input = new PassThrough(), output = new PassThrough(), waiting = new Map();
  let buffer = '', id = 0;
  output.on('data', chunk => { buffer += chunk; for (let end; (end = buffer.indexOf('\n')) !== -1; buffer = buffer.slice(end + 1)) { const message = JSON.parse(buffer.slice(0, end)); waiting.get(message.id)?.(message); } });
  startMCP({ input, output, root: dir, directory: path.join(dir, 'output') }); t.after(() => input.end());
  const call = (method, params) => new Promise(resolve => { waiting.set(++id, resolve); input.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  await call('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'palette-test', version: '1' } });
  const inspected = (await call('tools/call', { name: 'pixel_inspect', arguments: { project: figure, palette: true } })).result;
  assert.deepEqual(JSON.parse(inspected.content[0].text).palette, use);
  assert.equal(JSON.parse((await call('tools/call', { name: 'pixel_inspect', arguments: { project: figure } })).result.content[0].text).palette, undefined);
});
