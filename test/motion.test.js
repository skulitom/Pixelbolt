import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compilePoses } from '../src/authoring.js';
import { PixelError, renderProject, scalePixels } from '../src/core.js';
import { inspectMotion } from '../src/motion.js';
import { crossedContacts } from '../src/contact-track.js';
import { skinkRig } from '../scripts/figure-rigs.mjs';

function fixture(points, { contacts = points.map(() => ['foot']), angles = points.map(() => 0), loop = false, durations = points.map(() => 100) } = {}) {
  const recipe = { version: 1, name: 'motion', width: 16, height: 16, palette: { a: '#f00' },
    frames: points.map((p, i) => ({ name: `f${i}`, duration: durations[i], ops: [{ op: 'pixel', x: p[0], y: p[1], color: 'a' }] })),
    animations: { move: { frames: points.map((_, i) => `f${i}`), loop } } };
  const metadata = { format: 'pixelforge-pose-metadata', version: 1, rig: { ground: 12 },
    poses: Object.fromEntries(points.map((at, i) => [`f${i}`, { markers: [{ name: 'foot', at }], contacts: contacts[i], parts: { shin: { worldAngle: angles[i] } } }])) };
  const project = renderProject(recipe);
  return { project, metadata, review: options => inspectMotion(project, { animation: 'move', metadata, speed: 0, ...options }) };
}

test('plant cues survive a wrap, repeat exactly once, and preserve missed onsets at export', () => {
  const cycle=fixture([[6,12],[4,12],[5,8],[7,12],[8,8]],{loop:true, contacts:[['foot'],['foot'],[],['foot'],[]]});
  const {contactTrack:track}=cycle.review({speed:20, track:{contacts:true,travel:true,fps:5}}).motion;
  assert.deepEqual(track.cues.map(e=>e.ms),[0,300]);
  assert.deepEqual(track.travel.steps,[512,512,512,512,512]);
  assert.deepEqual(track.grid.omitted,[1,3]);
  assert.deepEqual(track.grid.dispatch.map(c=>[c.sample,c.lateMs]),[[0,0],[2,100]]);
  assert.deepEqual(crossedContacts(track,0,1000).map(c=>c.absolute),[300,500,800,1000]);
  assert.deepEqual(crossedContacts(track,0,1000),[...crossedContacts(track,0,500),...crossedContacts(track,500,1000)]);
  assert.throws(()=>crossedContacts(track,0,999999),/256/);
  assert.throws(()=>crossedContacts(track,5,4),/forward/);
  const once=fixture([[6,12],[6,10],[6,12]],{contacts:[['foot'],[],['foot']],durations:[41,59,41]});
  const single=once.review({track:{contacts:true,fps:12}}).motion.contactTrack;
  assert.deepEqual(single.cues.map(c=>c.ms),[100]);
  assert.equal(single.grid.dispatch[0].sample,null);
  assert.throws(()=>once.review({track:{contacts:true,travel:true}}),/loop/);
});

test('a motion sheet writes its background colour once', t => {
  const { project } = fixture([[1, 2], [3, 4]]);
  const writes = [], original = Uint8ClampedArray.prototype.set;
  t.mock.method(Uint8ClampedArray.prototype, 'set', function (source, offset) {
    if (source.length === 4 && source[0] === 17 && source[1] === 34 && source[2] === 51 && source[3] === 68) writes.push(this);
    return original.call(this, source, offset);
  });
  const { nativeSheet } = inspectMotion(project, { animation: 'move', background: '#1234', scale: 1 });
  assert.deepEqual([...nativeSheet.data.slice(0, 4)], [17, 34, 51, 68]);
  assert.ok(writes.filter(target => target === nativeSheet.data).length <= 1, 'one seed colour suffices to fill the sheet');
});

test('motion measures planted movement, signed height and pose differences in pixels without editing inputs', () => {
  const f = fixture([[8, 12], [6, 12], [4, 12]]), before = structuredClone(f.metadata);
  assert.equal(f.review({ speed: 20 }).motion.slide[0].pixels, 0);
  assert.equal(f.review({ speed: 10 }).motion.slide[0].pixels, 2);
  assert.deepEqual(f.review().motion.groundErrors.map(e => e.pixels), [0, 0, 0]);
  const bad = fixture([[4, 10], [7, 14]]);
  assert.equal(bad.review().motion.slide[0].pixels, 5);
  assert.deepEqual(bad.review().motion.groundErrors.map(e => e.pixels), [2, -2]);
  assert.equal(bad.review().motion.checks.ground, false);
  assert.deepEqual(bad.review().motion.poseSpread[0], { from: 'f0', to: 'f1', changed: 2, opaque: 2, share: 1, minimum: .2, pass: true });
  assert.equal(fixture([[2, 12], [4, 12]]).review({ speed: -20 }).motion.slide[0].pixels, 0);
  assert.deepEqual(f.metadata, before);
});

test('metadata from a resized canvas (resized.offset) is moved onto it, without editing the metadata', () => {
  const f = fixture([[8, 12], [6, 12]]), before = structuredClone(f.metadata);
  // The drawing moved 2 right and 1 up: the canvas starts at [-2, 1] in the old one.
  const moved = fixture([[10, 11], [8, 11]]), metadata = { ...f.metadata, rig: { ground: 12 }, resized: { from: [16, 16], offset: [-2, 1], cut: 0 } };
  const review = inspectMotion(moved.project, { animation: 'move', metadata, speed: 0 }).motion;
  assert.deepEqual([review.ground, review.slide[0].samples.map(s => s.at), review.groundErrors.map(e => e.pixels)], [11, [[10, 11], [8, 11]], [0, 0]]);
  assert.deepEqual(f.metadata, before);
  assert.throws(() => inspectMotion(moved.project, { animation: 'move', metadata: { ...metadata, resized: { offset: [1.5, 0] } } }), /resized\.offset must be two integers/);
  // A ground the resize put outside the canvas says so.
  assert.throws(() => inspectMotion(moved.project, { animation: 'move', metadata: { ...metadata, resized: { offset: [0, -4] } } }), /row 16 on this canvas after its resize, is outside it; pass ground/);
});

test('contact phases merge across a loop seam, split on lifts and include the next cycle for continuously planted feet', () => {
  const wrapped = fixture([[4, 12], [5, 10], [8, 12], [6, 12]], { loop: true, contacts: [['foot'], [], ['foot'], ['foot']] }).review({ speed: 20 }).motion;
  assert.equal(wrapped.slide.length, 1);
  assert.deepEqual(wrapped.slide[0].samples.map(s => s.position), [2, 3, 0]);
  assert.equal(wrapped.slide[0].pixels, 0);
  const planted = fixture([[4, 12], [2, 12]], { loop: true }).review({ speed: 20 }).motion;
  assert.equal(planted.slide[0].pixels, 4); // The reset at the next loop is real slide.
  assert.deepEqual(planted.slide[0].samples.map(s => s.time), [0, 100, 200]);
  const split = fixture([[4, 12], [5, 10], [8, 12]], { contacts: [['foot'], [], ['foot']] }).review().motion;
  assert.equal(split.slide.length, 2);
});

test('contact diameter agrees with exhaustive pairs, including duplicate and collinear samples', () => {
  for (let seed = 1; seed <= 25; seed++) {
    let state = seed;
    const next = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state % 16; };
    const points = Array.from({ length: 25 }, () => [next(), next()]);
    if (seed === 1) points.fill([3, 3]);
    if (seed === 2) points.forEach((p, i) => { p[0] = i % 16; p[1] = 3; });
    const speed = seed - 12, world = points.map((p, i) => [p[0] + speed * i / 10, p[1]]);
    let expected = 0;
    for (const a of world) for (const b of world) expected = Math.max(expected, Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2));
    assert.equal(fixture(points).review({ speed, scale: 1 }).motion.slide[0].pixels, Math.round(expected * 1e6) / 1e6);
  }
});

test('loop angle review uses shortest arcs and compares each joint with its own internal jumps', () => {
  const f = fixture([[4, 12], [5, 12], [6, 12]], { loop: true, angles: [350, 0, 30] });
  for (const [i, pose] of Object.values(f.metadata.poses).entries()) pose.parts.arm = { worldAngle: [0, 120, 0][i] };
  const seam = f.review().motion.loopSeam;
  assert.equal(seam.maximum, 40); assert.equal(seam.largestInternal, 120);
  assert.equal(seam.joints.find(j => j.name === 'shin').largestInternal, 30);
  assert.equal(seam.pass, false); // Another joint's large jump must not hide the shin's bad seam.
  assert.equal(fixture([[2, 12], [3, 12]], { angles: [0, 90] }).review().motion.checks.loopSeam, null);
});

test('motion reports missing information instead of claiming contacts or angles passed; images are bounded', () => {
  const f = fixture([[4, 12], [6, 12]]);
  const unknown = inspectMotion(f.project, { animation: 'move' });
  assert.equal(unknown.motion.checks.slide, null); assert.equal(unknown.motion.checks.ground, null);
  assert.equal(unknown.motion.checks.loopSeam, null); assert.equal(unknown.trajectory.shown, false);
  assert.equal(unknown.nativeSheet.scale, 1); assert.equal(unknown.sheet.scale, 4);
  assert.deepEqual(unknown.sheet.data, scalePixels(unknown.nativeSheet.data, unknown.nativeSheet.width, unknown.nativeSheet.height, 4));
  const many = fixture(Array.from({ length: 40 }, () => [4, 12]), { durations: Array(40).fill(60000) }).review({ speed: 4096, scale: 16 });
  assert.equal(many.cells.length, 32); assert.deepEqual(many.sampling, { total: 40, shown: 32, omitted: 8, method: 'evenly spaced, including endpoints: at most 32' }); assert.equal(many.trajectory.shown, false);
  assert.ok(many.sheet.width * many.sheet.height <= 4194304);
  for (const options of [{ speed: Infinity }, { speed: '48' }, { ground: 16 }, { scale: 0 }, { animation: 'absent' }, { metadata: {} }, { frames: ['f0'] }]) assert.throws(() => f.review(options), /motion\./);
  f.metadata.poses.f0.contacts = ['absent']; assert.throws(() => f.review(), /invalid contacts/);
});

test('without a rig the arcs trace each marker; without metadata, or past the image limit, they are left out and say why', () => {
  const f = fixture([[4, 12], [6, 11], [8, 12]], { loop: true, contacts: [['foot'], [], ['foot']] }), review = f.review({ scale: 1 });
  assert.deepEqual(review.arcs.tracks, [{ kind: 'marker', part: 'foot', side: 'near', color: '#96e678' }]);
  assert.deepEqual(review.arcs.landings.map(l => [l.frame, l.side]), [['f2', 'near']]);
  // The arcs sit under the timing cells, inside the image, and the timing cells keep their places.
  const { origin, width, height } = review.arcs, sheet = review.nativeSheet;
  assert.ok(origin[1] >= review.cells.at(-1).timing[1] + 16 && origin[0] + width <= sheet.width && origin[1] + height <= sheet.height);
  assert.deepEqual(review.cells.map(c => c.timing), inspectMotion(f.project, { animation: 'move', speed: 0, scale: 1 }).cells.map(c => c.timing));
  const sample = ([x, y]) => [...sheet.data.slice(((origin[1] + (y + 1) * review.arcs.magnification + 1) * sheet.width + origin[0] + (x + 1) * review.arcs.magnification + 1) * 4).slice(0, 3)];
  assert.deepEqual(sample([6, 11]), [150, 230, 120]);
  assert.deepEqual(inspectMotion(f.project, { animation: 'move' }).arcs, { shown: false, reason: 'Arcs need pose metadata with a rig (legs, arms, head) or markers.' });
  // A 600-pixel canvas: its cell fits, but four times its size does not.
  const big = { version: 1, name: 'big', width: 600, height: 600, palette: { a: '#f00' }, frames: [{ name: 'f0', ops: [{ op: 'pixel', x: 4, y: 12, color: 'a' }] }], animations: { move: { frames: ['f0'] } } };
  const wide = inspectMotion(renderProject(big), { animation: 'move', metadata: { format: 'pixelforge-pose-metadata', version: 1, poses: { f0: { markers: [{ name: 'foot', at: [4, 12] }], parts: {} } } } });
  assert.deepEqual([wide.arcs.shown, /4,194,304/.test(wide.arcs.reason)], [false, true]);
  assert.ok(wide.nativeSheet.width * wide.nativeSheet.height <= 4194304);
});

test('the arcs key draws a marker name the font cannot draw with ?, and the review still runs', () => {
  const f = fixture([[4, 12], [6, 11], [8, 12]], { loop: true, contacts: [['foot'], [], ['foot']] });
  const renamed = name => {
    const metadata = structuredClone(f.metadata);
    for (const pose of Object.values(metadata.poses)) { pose.markers[0].name = name; pose.contacts = pose.contacts.map(() => name); }
    return inspectMotion(f.project, { animation: 'move', metadata, speed: 0, scale: 1 });
  };
  const review = renamed('tip·足');
  assert.deepEqual([review.arcs.shown, review.arcs.tracks.map(t => t.part), review.motion.slide.map(s => s.marker)], [true, ['tip·足'], ['tip·足']]);
  assert.deepEqual(review.nativeSheet.data, renamed('tip·?').nativeSheet.data);
});

test('pose contacts are validated, mirrored and copied into playback entries; tweens declare contacts explicitly', () => {
  const source = { format: 'pixelforge-poses', version: 1, name: 'contacts', width: 16, height: 16, palette: { a: '#f00' }, rig: { ground: 12 },
    parts: { dot: { rows: ['a'], points: { end: [0, 0] } } },
    poses: [{ name: 'a', origin: [4, 12], parts: [{ name: 'leg', part: 'dot' }], markers: [{ name: 'foot', part: 'leg', point: 'end' }], contacts: ['foot'] },
      { name: 'b', mirror: 'a' }, { name: 'between', tween: { from: 'a', to: 'a', t: .5 } }] };
  const { metadata } = compilePoses(source);
  assert.deepEqual(metadata.poses.b.contacts, ['foot']); assert.deepEqual(metadata.poses.b.markers[0].at, [3, 12]);
  assert.deepEqual(metadata.animations.default.entries[1].contacts, ['foot']);
  assert.equal(metadata.poses.between.contacts, undefined);
  for (const contacts of [['missing'], ['foot', 'foot'], null, 'foot']) {
    const bad = structuredClone(source); bad.poses[0].contacts = contacts; assert.throws(() => compilePoses(bad), /contacts/);
  }
  const bad = structuredClone(source); bad.poses[1].contacts = []; assert.throws(() => compilePoses(bad), /contacts/);
});

test('old skink fails pose spread while the bone skink passes every run motion check', async () => {
  const old = JSON.parse(await readFile(new URL('../examples/quality/skink.json', import.meta.url), 'utf8'));
  const oldView = inspectMotion(renderProject(old), { animation: 'run', speed: 48 });
  assert.equal(oldView.motion.checks.poseSpread, false);
  const { recipe, metadata } = compilePoses(skinkRig()), project = renderProject(recipe);
  // The review's 500 ms budget is measured by `npm run bench -- --budgets` (motion/skink-run), not here.
  const view = inspectMotion(project, { animation: 'run', speed: 48, metadata });
  assert.deepEqual(view.motion.checks, { slide: true, ground: true, poseSpread: true, loopSeam: true, armSwing: null, contactLegs: null, kneeLift: null });
  assert.equal(Math.max(...view.motion.slide.map(p => p.pixels)), .16);
});

test('a still whose one timing cell passes the image limit fails as motion.image, saying what to review instead', async t => {
  // A one-frame animation: 2040 a side is the largest square whose cell (8 more with its border) fits 4,194,304 pixels.
  const still = side => ({ version: 1, name: 'still', width: side, height: side, palette: { k: '#102030' },
    frames: [{ name: 'f0', duration: 100, ops: [{ op: 'rect', x: 0, y: 0, w: side, h: side, color: 'k' }] }], animations: { hold: { frames: ['f0'] } } });
  const fits = inspectMotion(renderProject(still(2040)), { animation: 'hold' });
  assert.deepEqual([fits.nativeSheet.width, fits.nativeSheet.height], [2048, 2048]);
  const message = 'motion.image: motion strip exceeds 4,194,304 pixels: one 2048×2048 frame takes 2056×2056 with its border; review the motion of an animation (frames up to 1024 a side always fit), or inspect a region of this frame instead';
  assert.throws(() => inspectMotion(renderProject(still(2048)), { animation: 'hold', speed: 20 }), error => error instanceof PixelError && error.path === 'motion.image' && error.message === message);
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-motion-still-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(path.join(dir, 'still.json'), JSON.stringify(still(2048)));
  const bin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'pixelbolt.js');
  const run = spawnSync(process.execPath, [bin, 'inspect', 'still.json', '--motion', 'hold', '--out', 'still.png'], { cwd: dir, encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.match(run.stderr + run.stdout, /motion strip exceeds 4,194,304 pixels: one 2048×2048 frame takes 2056×2056/);
  assert.doesNotMatch(run.stderr + run.stdout, /TypeError/);
});
