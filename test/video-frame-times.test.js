import test from 'node:test';
import assert from 'node:assert/strict';
import { planSequence, parseFrameRate, frameGrid, createSequence, createSceneSequence, prepareScene, renderProject, bakeEvents, sceneGIF } from '../src/index.js';
import { decodePNG } from '../src/import.js';
import { decodeGIF } from './fixtures/decode-gif.js';
import { cueGrid } from '../src/trail-view.js';

// A recipe's times are whole milliseconds and most video frames last a fraction of one, so an author who wants a pose a
// video frame rounds: 33, 34, 33. Two seconds of that at 30 fps lost 20 of 60 poses, since a pose due at 66.67 ms and
// written as 67 was a third of a millisecond late for its frame.
const RATES = ['23.976', 24, '29.97', 30, '59.94', 60, 12, 15, 25, 50, 90, 240];
const ROUND = { down: Math.floor, nearest: Math.round, up: Math.ceil };
const split = (rate, count, round) => { const at = k => round(k * 1000 * rate.denominator / rate.numerator); return Array.from({ length: count }, (_, k) => at(k + 1) - at(k)); };
const clip = (holds, loop = false) => renderProject({ version: 1, name: 'clip', width: 60, height: 1, palette: { a: '#ffffff' },
  frames: holds.map((duration, i) => ({ name: `p${i}`, duration, ops: [{ op: 'pixel', x: i % 60, y: 0, color: 'a' }] })), animations: { play: { frames: holds.map((_, i) => `p${i}`), loop } } });

test('one pose a video frame, rounded to milliseconds in any direction, shows every pose once', () => {
  for (const value of RATES) for (const [name, round] of Object.entries(ROUND)) {
    const fps = parseFrameRate(value), holds = split(fps, 60, round), plan = planSequence(holds, { fps, loop: false }), label = `${value} fps, rounded ${name}`;
    assert.deepEqual(plan.poses, holds.map((_, i) => i), label);
    assert.deepEqual(plan.timing.map(entry => entry.frames), holds.map(() => 1), label);
    // A second pass starts at the first pose again: no frame is left over between them.
    assert.deepEqual(planSequence(holds, { fps, loops: 2 }).poses.slice(0, 61), [...holds.keys(), 0], label);
  }
  // The same thirds in every order they can be written.
  for (const thirds of [[33, 33, 34], [33, 34, 33], [34, 33, 33]]) assert.deepEqual(planSequence(Array(20).fill(thirds).flat(), { fps: parseFrameRate(30) }).poses, [...Array(60).keys()], String(thirds));
});

test('validate --fps, the exported frames and the event files give one account of a rounded clip', () => {
  const fps = parseFrameRate(30), holds = split(fps, 60, Math.round), project = clip(holds);
  assert.equal(frameGrid(project, 30).animations.play.neverShown, undefined);
  const { info, files } = createSequence(project, { fps: 30, events: true });
  assert.deepEqual([info.frames, info.differentFrames, info.notes.some(note => /never shown/.test(note))], [60, 60, false]);
  assert.deepEqual([...files.keys()].filter(name => name.endsWith('.png')).map(name => { const { data } = decodePNG(files.get(name)); return data.findIndex((value, i) => i % 4 === 3 && value) >> 2; }), [...Array(60).keys()]);
  // A cue is sent on the video frame that first shows its pose, and is never early.
  const report = JSON.parse(files.get('events.json'));
  assert.deepEqual([report.omitted, report.events.map(event => event.sample), report.events.every(event => event.visible && event.late >= 0 && event.lateMs >= 0)], [[], [...Array(60).keys()], true]);
  let ms = 0;
  const samples = holds.map((hold, position) => { const sample = { position, name: `p${position}`, ms, hold }; ms += hold; return sample; }), grid = cueGrid(samples, ms, 30, samples);
  assert.deepEqual([grid.count, grid.omittedCount, grid.dispatch.map(cue => cue.sample), grid.dispatch.every(cue => cue.lateMs >= 0)], [60, 0, [...Array(60).keys()], true]);
});

test('a loop a fraction of a millisecond over its frames ends on its last pose', () => {
  // Five poses rounded to 167 ms are 5.01 video frames at 30 fps: five frames, not a sixth that holds the last pose.
  const fps = parseFrameRate(30), holds = split(fps, 5, Math.round);
  assert.equal(holds.reduce((sum, hold) => sum + hold, 0), 167);
  assert.deepEqual(planSequence(holds, { fps }).poses, [0, 1, 2, 3, 4]);
  assert.deepEqual(planSequence(holds, { fps, loops: 2 }).poses, [0, 1, 2, 3, 4, 0, 1, 2, 3, 4]);
  const settings = { fps, loops: 2 }, report = bakeEvents(planSequence(holds, settings), holds, settings, []);
  assert.deepEqual([report.occurrences, report.omitted], [[...Array(10).keys()], []]);
  // It closes, and every account of it says so.
  const project = clip(holds, true), { info } = createSequence(project, { fps: 30, events: true }), grid = frameGrid(project, 30).animations.play;
  assert.deepEqual([info.loop.seamless, info.events.closes, info.events.loopsThatFit, grid.closes, grid.loopsThatFit, cueGrid([], 167, 30).closes], [true, true, 1, true, undefined, true]);
  assert.ok(!info.notes.some(note => /hitch/.test(note)));
  // The third pass is a whole millisecond past fifteen frames, which is a frame more.
  assert.equal(planSequence(holds, { fps, loops: 3 }).count, 16);
  assert.ok(createSequence(project, { fps: 30, loops: 3 }).info.notes.some(note => /will hitch.* 100 loops fit the frame grid exactly/.test(note)));
});

test('a pose that really is shorter than a video frame is still reported, and whole-millisecond rates keep their times', () => {
  assert.deepEqual(planSequence([100, 10, 90], { fps: parseFrameRate(10) }).timing.map(entry => entry.frames), [1, 1, 0]);
  assert.deepEqual(planSequence([65, 3, 132], { fps: parseFrameRate(30) }).timing.map(entry => entry.frames), [2, 1, 3]);
  assert.deepEqual(planSequence([69, 10, 121], { fps: parseFrameRate(30) }).timing.map(entry => entry.frames), [3, 0, 3]);
  // At 25 fps a frame is 40 ms: a pose one millisecond late waits for the next frame, as before.
  assert.deepEqual(planSequence([41, 39, 40], { fps: parseFrameRate(25) }).poses, [0, 0, 2]);
});

test('a scene shows the same poses, in its frames and its GIF', () => {
  const holds = split(parseFrameRate(30), 60, Math.round), recipe = { version: 1, name: 'clip', width: 60, height: 1, palette: { a: '#ffffff' },
    frames: holds.map((duration, i) => ({ name: `p${i}`, duration, ops: [{ op: 'pixel', x: i, y: 0, color: 'a' }] })), animations: { play: { frames: holds.map((_, i) => `p${i}`) } } };
  const scene = prepareScene({ format: 'pixelforge-scene', version: 1, name: 'shot', width: 60, height: 1, duration: 2000, background: '#000000', assets: { clip: recipe }, instances: [{ asset: 'clip', at: [0, 0], animation: 'play' }] });
  const { info } = createSceneSequence(scene, 'shot', { fps: 30 });
  assert.deepEqual([info.frames, info.differentFrames], [60, 60]);
  const gif = decodeGIF(sceneGIF(scene, { fps: 30 }).data);
  assert.equal(new Set(gif.frames.map(frame => frame.pixels.join())).size, 60);
});
