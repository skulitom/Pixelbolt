import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { cliReply } from './fixtures/cli-reply.js';
import { renderProject, inspectProject, analyzeProject, wildcard, onionPixels } from '../src/core.js';

test('onion compositing preserves each alpha without making a source view per pixel', t => {
  const frame = bytes => ({ data: new Uint8ClampedArray(bytes) });
  const project = { width: 3, height: 1, frames: [
    frame([9, 8, 7, 255, 0, 0, 0, 120, 1, 2, 3, 0]),
    frame([1, 2, 3, 0, 10, 20, 30, 100, 50, 60, 70, 255]),
    frame([8, 8, 8, 0, 9, 9, 9, 200, 0, 0, 0, 255])
  ] };
  const views = t.mock.method(project.frames[1].data, 'subarray');
  const image = onionPixels(project, { frames: [0, 1, 2], loop: false }, 1);
  assert.deepEqual([...image], [240, 83, 120, 100, 53, 79, 101, 167, 50, 60, 70, 255]);
  assert.equal(views.mock.callCount(), 0);
});

const pixel = (sheet, x, y) => [...sheet.data.slice((y * sheet.width + x) * 4, (y * sheet.width + x) * 4 + 4)];
test('grids read pixels back as palette keys, transparency and one shared legend', () => {
  const project = renderProject({ version: 1, name: 'probe', width: 3, height: 2, palette: { r: '#f00', 0: '#0f0', gold: '#fc0' }, frames: [
    { name: 'a', ops: [{ op: 'pixel', color: 'r' }, { op: 'pixel', x: 1, color: '0' }, { op: 'pixel', x: 2, color: 'gold' }, { op: 'pixel', y: 1, color: '#00f' }, { op: 'pixel', x: 1, y: 1, color: '#f008' }] },
    { name: 'b', from: 'a', ops: [{ op: 'pixel', x: 2, y: 1, color: '#00f' }] }
  ], animations: { loop: { frames: ['a', 'b', 'a'] } } });
  const view = inspectProject(project, { animation: 'loop', grid: true });
  assert.deepEqual(view.cells.map(c => c.frame), ['a', 'b', 'a']);
  // Legend symbols skip the palette's own "0" key; repeated frames get one grid.
  assert.deepEqual(view.grids, [{ frame: 'a', rows: ['r01', '23.'] }, { frame: 'b', rows: ['r01', '232'] }]);
  assert.deepEqual(view.legend, { 1: { color: '#ffcc00', palette: 'gold' }, 2: { color: '#0000ff' }, 3: { color: '#ff000088' } });
  // Symbols belong to the revision, not the selection: frame b alone still reads #00f as 2.
  const alone = inspectProject(project, { frames: ['b'], region: { x: 0, y: 1, w: 3, h: 1 }, grid: true });
  assert.deepEqual([alone.grids[0].rows, alone.legend], [['232'], { 2: { color: '#0000ff' }, 3: { color: '#ff000088' } }]);
});
test('inspection keeps frame order, crops regions and rejects bad options with paths', () => {
  const project = renderProject({ version: 1, name: 'probe', width: 4, height: 3, palette: { k: '#000' }, frames: [{ name: 'a', duration: 80, ops: [{ op: 'pixel', x: 3, y: 2, color: 'k' }] }, { name: 'b' }] });
  const view = inspectProject(project, { frames: ['b', 'a'], region: { x: 2, y: 1, w: 2, h: 2 }, grid: true });
  assert.deepEqual(view.cells, [{ frame: 'b', duration: 100 }, { frame: 'a', duration: 80 }]);
  assert.deepEqual(view.grids.map(g => g.rows), [['..', '..'], ['..', '.k']]);
  for (const [options, message] of [
    [{ frames: ['a'], animation: 'default' }, /inspect: choose frames or animation, not both: frames picks the named frames in the order named, animation one animation's frames in play order$/], [{ frames: ['missing'] }, /inspect\.frames\[0\]: unknown frame/],
    [{ animation: 'missing' }, /inspect\.animation/], [{ region: { x: 3, y: 0, w: 2, h: 1 } }, /inspect\.region\.w/],
    [{ region: { x: 0, y: 0, w: 1 } }, /inspect\.region\.h/], [{ scale: 17 }, /inspect\.scale/],
    [{ zoom: 2 }, /inspect\.zoom: unknown field/], [{ grid: null }, /null is not supported/], [{ background: 'nope' }, /inspect\.background/]
  ]) assert.throws(() => inspectProject(project, options), message);
});
test('contact sheet scales cells exactly over a checkerboard inside dark gutters', () => {
  const project = renderProject({ version: 1, name: 'probe', width: 2, height: 1, palette: { r: '#f00' }, frames: [{ name: 'a', ops: [{ op: 'pixel', color: 'r' }] }, { name: 'b', ops: [{ op: 'pixel', x: 1, color: '#f008' }] }] });
  const { data, ...layout } = inspectProject(project, { scale: 3 }).sheet, sheet = { data, ...layout };
  assert.deepEqual(layout, { columns: 2, rows: 1, scale: 3, gap: 3, width: 21, height: 9 });
  assert.deepEqual(pixel(sheet, 0, 0), [23, 25, 29, 255]);
  assert.deepEqual(pixel(sheet, 3, 3), [255, 0, 0, 255]); assert.deepEqual(pixel(sheet, 5, 5), [255, 0, 0, 255]);
  assert.deepEqual(pixel(sheet, 6, 3), [143, 145, 151, 255]);
  assert.deepEqual(pixel(sheet, 15, 3), [203, 68, 70, 255]);
  const plain = inspectProject(project, { scale: 3, background: 'transparent' }).sheet;
  assert.deepEqual(pixel(plain, 15, 3), [255, 0, 0, 136]); assert.deepEqual(pixel(plain, 12, 3), [0, 0, 0, 0]);
  assert.deepEqual(pixel(inspectProject(project, { scale: 3, background: 'r' }).sheet, 12, 3), [255, 0, 0, 255]);
});
test('automatic layout picks the largest readable scale and enforces size limits', () => {
  const spirit = renderProject(JSON.parse(readFileSync(new URL('../examples/forest-spirit.json', import.meta.url), 'utf8')));
  const { columns, rows, scale, width, height } = inspectProject(spirit).sheet;
  assert.deepEqual({ columns, rows, scale, width, height }, { columns: 3, rows: 2, scale: 10, width: 760, height: 510 });
  assert.equal(inspectProject(spirit, { region: { x: 7, y: 8, w: 10, h: 6 } }).sheet.scale, 16);
  const big = renderProject({ version: 1, name: 'big', width: 256, height: 256, frames: [{ name: 'a' }] });
  assert.throws(() => inspectProject(big, { scale: 16 }), /4096-pixel limit/);
  assert.throws(() => inspectProject(big, { grid: true }), /inspect\.grid: grids are limited/);
  assert.equal(inspectProject(big, { grid: true, region: { x: 0, y: 0, w: 128, h: 128 } }).grids[0].rows.length, 128);
});
test('a sheet keeps an animation whole in its rows, or in even parts, where that costs little of the scale', () => {
  const project = (side, ...lengths) => {
    const names = lengths.map((n, a) => Array.from({ length: n }, (_, i) => `a${a}-${i}`));
    return renderProject({ version: 1, name: 'walks', width: side, height: side, frames: names.flat().map(name => ({ name, ops: [{ op: 'pixel', x: 1, y: 1, color: '#fff' }] })), animations: Object.fromEntries(names.map((frames, a) => [`a${a}`, { frames }])) });
  };
  const layout = (view, options) => { const { columns, rows, scale } = inspectProject(view, options).sheet; return [columns, rows, scale]; };
  const four = project(32, 8, 8, 8, 8);
  assert.deepEqual(layout(four), [8, 4, 4], 'a walk to a row, where six to a row were drawn');
  assert.deepEqual(layout(four, { animation: 'a1' }), [4, 2, 8], 'half a walk to a row');
  // Frames picked by name, animations of unlike lengths and a length no row can hold keep the largest scale.
  assert.deepEqual(layout(four, { frames: ['a1-*'] }), [3, 3, 8]);
  assert.deepEqual(layout(project(32, 8, 6)), layout(project(32, 14), { frames: ['*'] }));
  assert.deepEqual(layout(project(64, 13)), layout(project(64, 13), { frames: ['*'] }));
});
test('every draws a cell per stretch of playback and timing counts the pixels each step changes', () => {
  const frames = [{ name: 'rest', duration: 300, ops: [{ op: 'pixel', color: '#000' }] }, { name: 'flash', duration: 100, ops: [{ op: 'rect', w: 2, h: 2, color: '#fff' }] }, { name: 'held', from: 'rest', duration: 200 }];
  const project = renderProject({ version: 1, name: 'pace', width: 2, height: 2, frames, animations: { blink: { frames: ['rest', 'flash', 'held'] }, once: { frames: ['rest', 'flash'], loop: false } } });
  const view = inspectProject(project, { animation: 'blink', every: 100 });
  assert.deepEqual(view.cells.map(cell => cell.frame), ['rest', 'rest', 'rest', 'flash', 'held', 'held']);
  assert.deepEqual([view.sampling.every, view.sampling.positions, view.sampling.method], [100, [0, 0, 0, 1, 2, 2], 'one cell per 100 ms of playback; a frame fills a cell for each 100 ms it is held']);
  // The loop's first step is compared with its last frame; rest and held are one drawing.
  assert.deepEqual(view.timing.entries.map(entry => entry.changed), [0, 4, 4]);
  assert.deepEqual(inspectProject(project, { animation: 'once', diagnostics: true }).timing.entries.map(entry => entry.changed), [undefined, 4]);
  // A step that is not a whole number of cells still ends the sheet inside the animation.
  assert.deepEqual(inspectProject(project, { animation: 'blink', every: 250 }).sampling.positions, [0, 0, 2]);
  assert.throws(() => inspectProject(project, { every: 100 }), /needs an animation/);
  assert.throws(() => inspectProject(project, { animation: 'blink', every: 100, step: 2 }), /omit step and offset/);
  const long = renderProject({ version: 1, name: 'long', width: 1, height: 1, frames: [{ name: 'a', duration: 60000 }, { name: 'b', duration: 60000 }] });
  assert.throws(() => inspectProject(long, { animation: 'default', every: 100 }), /1200 cells; at most 256, so choose every 469 or more/);
});
test('a stride picks the A or B frames of a strobe that evenly spaced samples would mix', () => {
  // 192 frames alternate between an A pose and a B pose, as a strobe does.
  const frames = Array.from({ length: 192 }, (_, i) => ({ name: `${i % 2 ? 'b' : 'a'}-${i}`, ops: [{ op: 'pixel', color: i % 2 ? '#fff' : '#000' }] }));
  const project = renderProject({ version: 1, name: 'strobe', width: 2, height: 2, frames, animations: { flash: { frames: frames.map(frame => frame.name) } } });
  const kinds = view => [...new Set(view.cells.map(cell => cell.frame[0]))];
  assert.deepEqual(kinds(inspectProject(project, { maxCells: 16 })), ['a', 'b']);
  const a = inspectProject(project, { step: 2 }), b = inspectProject(project, { animation: 'flash', step: 2, offset: 1, maxCells: 12 });
  assert.deepEqual([kinds(a), a.cells.length, a.sampling.positions.slice(0, 3), a.sampling.step, a.sampling.offset, a.sampling.method], [['a'], 96, [0, 2, 4], 2, 0, 'every 2nd position from 0; durations are original, not playback timing']);
  // The stride comes first, then maxCells samples what it kept; positions stay those of the whole selection.
  assert.deepEqual([kinds(b), b.cells.length, b.sampling.total, b.sampling.positions.slice(0, 3), b.sampling.positions.at(-1), b.sampling.method], [['b'], 12, 192, [1, 17, 35], 191, 'every 2nd position from 1, then evenly spaced, including endpoints; durations are original, not playback timing']);
  // Onion neighbours follow the original playback positions.
  const onion = inspectProject(project, { animation: 'flash', view: 'onion', step: 96, offset: 1, scale: 1, background: 'transparent' });
  assert.deepEqual([onion.cells.map(cell => cell.frame), onion.sampling.positions], [['b-1', 'b-97'], [1, 97]]);
  assert.deepEqual([inspectProject(project, { step: 13 }).sampling.method, inspectProject(project, { step: 21 }).sampling.method, inspectProject(project, { offset: 190 }).cells.map(cell => cell.frame)], ['every 13th position from 0; durations are original, not playback timing', 'every 21st position from 0; durations are original, not playback timing', ['a-190', 'b-191']]);
  assert.equal(inspectProject(project, { step: 1, offset: 0 }).sampling, undefined);
  // * and ? in a frame name select every matching frame, in project order.
  assert.deepEqual(inspectProject(project, { frames: ['b-1?', 'a-0'] }).cells.map(cell => cell.frame), ['b-11', 'b-13', 'b-15', 'b-17', 'b-19', 'a-0']);
  assert.equal(inspectProject(project, { frames: ['a-*'] }).cells.length, 96);
  // A whole number that names no frame is a position from 0, and 3-5 that run; a frame named by a number is itself.
  assert.deepEqual(inspectProject(project, { frames: ['0', '3-5', '191'] }).cells.map(cell => cell.frame), ['a-0', 'b-3', 'a-4', 'b-5', 'b-191']);
  const numbered = { ...project, frames: project.frames.map((frame, index) => (index === 7 ? { ...frame, name: '2' } : frame)) };
  assert.deepEqual(inspectProject(numbered, { frames: ['2', '1'] }).cells.map(cell => cell.frame), ['2', 'b-1']);
  for (const [frames, message] of [[['192'], /inspect\.frames\[0\]: unknown frame "192": no frame has that name, and as a position it runs from 0 to 191$/], [['5-3'], /inspect\.frames\[0\]: unknown frame "5-3": no frame has that name/], [['a-0', '3-900'], /inspect\.frames\[1\]: unknown frame "3-900": /]]) assert.throws(() => inspectProject(project, { frames }), message);
  for (const [options, message] of [[{ offset: 192 }, /inspect\.offset: the selection has 192 positions, numbered from 0; choose an offset below 192/], [{ step: 0 }, /inspect\.step/], [{ step: 1.5 }, /inspect\.step/], [{ frames: ['c-*'] }, /inspect\.frames\[0\]: no frame matches "c-\*"/], [{ frames: ['a.*'] }, /inspect\.frames\[0\]: unknown frame/]]) assert.throws(() => inspectProject(project, options), message);
  assert.equal(inspectProject(project, { frames: Array(5).fill('*'), maxCells: 4 }).sampling.total, 960);
  assert.throws(() => inspectProject(project, { frames: Array(6).fill('*') }), /inspect\.frames: the names and patterns select 1152 frames; at most 1,024 cells/);
});
test('frame-name patterns match as * and ? always did, in time proportional to pattern × name', () => {
  // Seeded random patterns and names over a small alphabet agree with the regular expression the matcher replaced.
  let seed = 7;
  const next = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const word = (alphabet, length) => Array.from({ length }, () => alphabet[next(alphabet.length)]).join('');
  for (let i = 0; i < 4000; i++) {
    const pattern = word('ab*?', 1 + next(7)), name = word('ab', next(9));
    assert.equal(wildcard(pattern, name), new RegExp(`^${pattern.replaceAll('*', '.*').replaceAll('?', '.')}$`).test(name), `${pattern} ${name}`);
  }
  // The regular expression backtracked through every *: against this name, six *a took about 4 s and eight ran for
  // over a minute. This pattern has nine.
  // Matching it now takes about a millisecond. The bound is this process's own CPU time, so other work on a busy runner
  // can't trip it; the backtracking it guards against would take minutes.
  const project = renderProject({ version: 1, name: 'long', width: 1, height: 1, frames: [{ name: 'a'.repeat(64) }] });
  const cpu = process.cpuUsage();
  assert.throws(() => inspectProject(project, { frames: ['*a*a*a*a*a*a*a*a*a*b'] }), /no frame matches/);
  const used = process.cpuUsage(cpu);
  assert.ok(used.user + used.system < 10e6, `matching took ${(used.user + used.system) / 1000} ms of CPU`);
});
test('CLI inspect takes --step and --offset', () => {
  const run = (...args) => spawnSync(process.execPath, ['bin/pixelbolt.js', 'inspect', 'examples/forest-spirit.json', ...args], { cwd: new URL('../', import.meta.url), encoding: 'utf8' });
  const view = cliReply(run('--animation', 'idle', '--step', '2', '--offset', '1'));
  assert.deepEqual([view.cells.flatMap(line => line.split(':')[0].split(', ')), view.sampling.positions], [['rise', 'blink', 'fall'], [1, 3, 5]]);
  assert.match(cliReply(run('--step', '2x'), 'stderr').error, /--step expects a whole number/);
  assert.match(cliReply(run('--offset', '1.5'), 'stderr').error, /--offset expects a whole number/);
  // --frames and --animation pick cells two ways: the help says so, and the refusal says what each does.
  assert.match(run('--help').stdout, /--frames a,b or --animation name \(one or the other\) picks cells/);
  assert.match(cliReply(run('--frames', 'rest', '--animation', 'idle'), 'stderr').error, /not both: frames picks the named frames in the order named, animation one animation's frames in play order/);
});

test('diagnostics give a loop its boundary and leave it out of a one-shot, which never plays its last frame into its first', () => {
  const recipe = loop => ({ version: 1, name: 'intro', width: 8, height: 4, palette: { k: '#000' }, frames: Array.from({ length: 3 }, (_, i) => ({ name: `f${i}`, ops: [{ op: 'rect', x: 0, y: 0, w: 2 + i * 3, h: 4, color: 'k' }] })), animations: { play: { frames: ['f0', 'f1', 'f2'], loop } } });
  const [once] = analyzeProject(renderProject(recipe(false))).animations, [looped] = analyzeProject(renderProject(recipe(true))).animations;
  assert.deepEqual(once, { animation: 'play', duration: 300, entries: 3, repeatedAdjacent: 0 });
  assert.deepEqual(looped.boundary, { pixels: 24, box: { x: 2, y: 0, w: 6, h: 4 } });
  // The CLI reply is the same.
  const made = spawnSync(process.execPath, ['bin/pixelbolt.js', 'inspect', '-', '--diagnostics'], { cwd: new URL('../', import.meta.url), input: JSON.stringify(recipe(false)), encoding: 'utf8' });
  assert.equal(made.status, 0, made.stderr);
  assert.equal(JSON.parse(made.stdout).diagnostics.animations[0].boundary, undefined);
});
