// What the idle and gait templates do beyond the legs: loose parts that sway, an idle that dips, blinks and acts, a
// staff that stands on the ground, an arm that carries, equal steps and knees that point back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compilePoses, expandPoses, motionPoses } from '../src/authoring.js';
import { renderProject } from '../src/core.js';

const read = async name => JSON.parse(await readFile(new URL(`../examples/${name}.poses.json`, import.meta.url), 'utf8'));
const hero = await read('hero'), knight = await read('knight');
const angle = (pose, name) => pose.parts.find(part => part.name === name).angle;
const shown = ({ recipe }, name) => { const project = renderProject(recipe); return project.animations[name].frames.map(index => project.frames[index]); };
// The rows of a frame from the ankles down: the boots, and nothing that hangs or swings.
const soles = ({ data }) => Buffer.from(data).subarray((hero.rig.ground + 1) * hero.width * 4).toString('hex');

test('a walk sways what is loose once a step, further out than in, and 0 leaves it to its springs', () => {
  const walk = sway => { const source = structuredClone(hero); source.motions = { walk: { ...source.motions.walk, ...(sway !== undefined && { sway }) } }; return expandPoses(source).poses.filter(pose => pose.name.startsWith('walk')).map(pose => angle(pose, 'tail')); };
  const still = walk(), swung = walk(10), by = swung.map((at, i) => at - still[i]);
  assert.deepEqual(walk(0), still);
  assert.deepEqual(by.slice(0, 4), by.slice(4), 'both steps alike');
  const far = Math.max(...by.map(Math.abs)), side = Math.sign(by.find(at => Math.abs(at) === far));
  assert.ok(far >= 10 && far <= 16 && Math.max(...by.map(at => -side * at)) <= 6, `${by}`);
  const bare = structuredClone(hero); delete bare.rig.tail; bare.motions = { walk: { template: 'walk', sway: 5 } };
  assert.throws(() => compilePoses(bare), error => error.path === 'poses.motions.walk.sway' && /rig\.tail/.test(error.message));
});

test('a walk steps equally with either foot, its body dips and rises evenly, and its poses written out draw the same', () => {
  const walker = (motion, apart = 0) => {
    const source = structuredClone(hero); source.motions = { walk: { template: 'walk', ...motion } };
    for (const part of source.poses.find(pose => pose.name === 'stand').parts) if (part.name === 'farThigh') part.at = [-apart, 0];
    return source;
  };
  const spread = (source, frame) => { const { parts } = compilePoses(source).metadata.poses[frame], [near, far] = source.rig.legs.map(leg => parts[leg.at(-1)].joints.end[0]); return near - far; };
  const heights = source => { const { poses, animations } = expandPoses(source); return animations.walk.frames.map(name => poses.find(pose => pose.name === name).origin[1]); };
  for (const apart of [0, 3]) for (const motion of [{}, { speed: 24, stride: 12 }, { speed: -40 }]) {
    const source = walker(motion, apart), one = spread(source, 'walk-contact-a'), two = spread(source, 'walk-contact-b'), bob = heights(source);
    assert.ok(Math.sign(one) === -Math.sign(two) && Math.abs(one + two) <= 1, `${JSON.stringify(motion)} ${apart}: ${one} and ${two}`);
    assert.deepEqual(bob.slice(0, 4), bob.slice(4), `${bob}`);
  }
  for (const speed of [24, 36, 48]) {
    const bob = heights(walker({ speed, stride: speed * .4 })).slice(0, 4), low = bob.indexOf(Math.max(...bob)), high = bob.lastIndexOf(Math.min(...bob)), most = Math.ceil((bob[low] - bob[high]) / (high - low));
    for (let i = low + 1; i <= high; i++) assert.ok(bob[i - 1] - bob[i] <= most, `${speed}: ${bob}`);
  }
  const source = walker({}), made = motionPoses(source);
  assert.equal(made.length, 8);
  assert.deepEqual(compilePoses({ ...source, poses: [...source.poses, ...made] }).recipe, compilePoses(source).recipe);
});

// An idle of the hero whose head can be swapped for one with its eyes shut.
const idle = (motion, change = source => source) => {
  const source = structuredClone(hero); source.parts.shut = { ...source.parts.head, rows: source.parts.head.rows.map((row, y) => y === 5 ? row.replace(/[^.]/g, 'k') : row) };
  delete source.animations; source.motions = { idle: { template: 'idle', frames: 8, duration: 100, ...motion } };
  return compilePoses(change(source));
};

test('an idle dips onto planted feet, follows with the arms and blinks once', () => {
  const still = shown(idle({ dip: 1 }), 'idle'), swaying = shown(idle({ dip: 1, sway: 12 }), 'idle'), blinking = shown(idle({ dip: 1, blink: { head: 'shut' } }), 'idle');
  assert.equal(new Set(swaying.map(soles)).size, 1, 'the soles stay where they are');
  assert.ok(swaying.some((frame, i) => !Buffer.from(frame.data).equals(Buffer.from(still[i].data))));
  assert.deepEqual(still.flatMap((frame, i) => Buffer.from(frame.data).equals(Buffer.from(blinking[i].data)) ? [] : [i]), [6]);
  for (const [motion, message] of [[{ blink: { head: 'nothing' } }, /blink\.head: expected the part/], [{ blink: { nobody: 'shut' } }, /blink/], [{ dip: 9 }, /dip/], [{ sway: -1 }, /sway/]]) assert.throws(() => idle(motion), message);
});

test('an idle acts once after its breathing, each pose its own time, on the same planted feet', () => {
  const loose = source => { delete source.rig.tail; return source; };
  const act = [{ dip: 1, turn: { nearUpper: 12 } }, { turn: { nearUpper: -20 }, move: { head: [1, 0] }, swap: { head: 'shut' }, duration: 400 }, { dip: -1, turn: { chest: -4 }, duration: 90 }];
  const acting = shown(idle({ dip: 1, act }, loose), 'idle'), plain = shown(idle({ dip: 1 }, loose), 'idle');
  assert.deepEqual(acting.slice(8).map(frame => frame.duration), [100, 400, 90]);
  assert.equal(new Set(acting.map(soles)).size, 1, 'the soles stay where they are');
  plain.forEach((frame, i) => assert.deepEqual(acting[i].data, frame.data, `breathing ${i}`));
  assert.throws(() => idle({ act: [] }), /1 to 16 poses/);
  for (const [beat, message] of [[{ turn: { nobody: 4 } }, /act\[0\]\.turn\.nobody: unknown/], [{ turn: { nearThigh: 4 } }, /planted foot; dip/], [{ turn: { tail: 4 } }, /rig\.tail/], [{ move: { farFore: [1, 0] } }, /turn it instead/],
    [{ move: { head: [1] } }, /\[x, y\]/], [{ swap: { head: 'none' } }, /one of poses\.parts/], [{ dip: 9 }, /dip/], [{ hold: 3 }, /unknown field/], [{ duration: 0 }, /duration/]]) assert.throws(() => idle({ act: [beat] }), message);
});

// The hero with a staff in the near hand, `bottom` its lowest row, and that arm left out of rig.arms. The staff is drawn
// last in a colour of its own, so its pixels are its place.
const withStaff = (bottom, motions) => {
  const source = structuredClone(hero); delete source.animations; source.palette['!'] = '#ff00ff'; source.rig.arms = source.rig.arms.slice(1);
  const rest = source.poses.find(pose => pose.name === 'stand');
  rest.parts.find(part => part.name === 'nearFore').angle = -70;
  const still = structuredClone(source); delete still.motions; delete still.rig; still.animations = { still: { frames: ['stand'] } }; still.poses = [structuredClone(rest)];
  const [, hand] = compilePoses(still).metadata.poses.stand.parts.nearFore.joints.end;
  source.parts.staff = { rows: Array(bottom - hand + 9).fill('!'), anchor: [0, 8] };
  rest.parts.push({ name: 'staff', part: 'staff', attach: { part: 'nearFore', point: 'end' }, at: [5, 0], angle: 0 });
  const compiled = compilePoses({ ...source, motions });
  return { ...compiled, staff: shown(compiled, Object.keys(motions)[0]).map(({ data }) => { const at = []; for (let i = 0; i < data.length; i += 4) if (data[i] === 255 && data[i + 1] === 0 && data[i + 2] === 255) at.push(i / 4); return at; }) };
};
const row = at => Math.floor(at / hero.width), lowest = staff => row(Math.max(...staff)), ground = hero.rig.ground + 1;

test('a staff that stands on the ground stays there while an idle breathes, and a gesture may only lift it', () => {
  const breathing = (bottom, act) => withStaff(bottom, { idle: { template: 'idle', frames: 8, dip: 1, sway: 8, ...(act && { act }) } }).staff;
  const stands = breathing(ground), carried = breathing(ground - 8);
  assert.ok(stands[0].length > 14);
  assert.equal(new Set(stands.map(String)).size, 1, 'the staff stays in its place');
  assert.ok(new Set(carried.map(String)).size > 1, 'one that ends above the ground moves with the hand');
  const gesture = breathing(ground, [{ dip: 1 }, { turn: { nearUpper: -50 } }]).slice(8);
  assert.equal(lowest(gesture[0]), lowest(stands[0]), 'a crouch leaves it on the ground');
  assert.ok(lowest(gesture[1]) < lowest(stands[0]), 'a raised arm lifts it');
});

test('a walk plants a staff that stands on the ground, back with the ground while it is down and lifted forward again', () => {
  const walk = bottom => {
    const { staff, metadata, recipe, warnings } = withStaff(bottom, { walk: { template: 'walk' } });
    assert.ok(!(warnings ?? []).some(w => /out of reach/.test(w.message ?? w)), 'the arm is never aimed further than it reaches');
    const tips = staff.map(at => { const y = lowest(at), xs = at.filter(cell => row(cell) === y).map(cell => cell % hero.width); return [xs.reduce((sum, x) => sum + x, 0) / xs.length, y]; });
    return { tips, step: metadata.animations.walk.speed * recipe.frames.find(frame => frame.name.startsWith('walk')).duration / 1000 };
  };
  const { tips, step } = walk(ground), floor = Math.max(...tips.map(tip => tip[1])), down = tips.map(tip => tip[1] === floor), first = down.findIndex((on, i) => on && !down.at(i - 1)), planted = down.filter(Boolean).length;
  assert.ok(planted >= 4 && planted < 8, `down in ${planted} of 8`);
  for (let k = 1; k < planted; k++) {
    const from = tips[(first + k - 1) % 8], to = tips[(first + k) % 8];
    assert.equal(to[1], floor, 'it stays down in one piece');
    assert.ok(Math.abs(from[0] - to[0] - step) <= 1.6, `back with the ground: ${from[0] - to[0]} of ${step}`);
  }
  const spread = ({ tips }) => Math.max(...tips.map(tip => tip[0])) - Math.min(...tips.map(tip => tip[0]));
  assert.ok(spread({ tips }) > spread(walk(ground - 8)) + 1, 'one that ends above the ground is carried');
});

test('an arm that carries something gives a little under each step of a walk, and a bare still arm stays as posed', () => {
  const arms = change => { const source = structuredClone(knight); change(source.poses.find(pose => pose.name === 'stand')); return expandPoses(source).poses.filter(pose => pose.name.startsWith('walk-')).map(pose => angle(pose, 'shieldFore')); };
  const gives = arms(() => {}), half = gives.length / 2;
  assert.ok(new Set(gives).size > 1, `${gives}`);
  assert.deepEqual(gives.slice(0, half), gives.slice(half), 'the same under both steps');
  assert.equal(new Set(arms(rest => { rest.parts = rest.parts.filter(part => part.name !== 'shield'); })).size, 1, 'a bare arm');
});

test('legs drawn with their knees back walk on them so, and legs bent to both sides or hardly at all as a person does', () => {
  const walker = (near, far = near, speed) => compilePoses({
    format: 'pixelforge-poses', version: 1, name: 'walker', width: 80, height: 72, palette: { a: '#1c1626', b: '#4a3040', c: '#8a5a4a' }, ramps: [['a', 'b', 'c']],
    parts: {
      body: { mass: { size: [20, 12], ramp: 0, base: 1, outline: null }, points: { near: [1, 3], far: [-1, 3] } },
      thigh: { bone: { length: 13, width: [6, 4], ramp: 0, base: 1, outline: null }, points: { end: 'end' } },
      shin: { bone: { length: 15, width: [4, 3], ramp: 0, base: 1, outline: null }, points: { end: 'end' } }
    },
    poses: [{ name: 'stand', duration: 200, origin: [40, 66], parts: [['far', far], ['near', near]].flatMap(([side, [thigh, shin]]) => [
      ...(side === 'near' ? [{ name: 'body', part: 'body', at: [0, -28] }] : []),
      { name: `${side}Thigh`, part: 'thigh', attach: { part: 'body', point: side }, angle: thigh }, { name: `${side}Shin`, part: 'shin', attach: { part: `${side}Thigh`, point: 'end' }, angle: shin }]) }],
    rig: { body: 'body', ground: 64, rest: 'stand', legs: [['nearThigh', 'nearShin'], ['farThigh', 'farShin']] }, motions: { walk: { template: 'walk', ...(speed && { speed }) } }
  });
  // How far the near knee stands from the line between its hip and its ankle over the walk: + right of it, - left.
  const knees = ({ metadata }) => Object.entries(metadata.poses).filter(([name]) => name.startsWith('walk')).map(([, { parts }]) => {
    const [hx, hy] = parts.nearThigh.joints.start, [kx, ky] = parts.nearShin.joints.start, [ax, ay] = parts.nearShin.joints.end;
    return ((kx - hx) * (ay - hy) - (ky - hy) * (ax - hx)) / Math.hypot(ax - hx, ay - hy);
  });
  const back = knees(walker([130, -70])), person = knees(walker([90, 0])), front = knees(walker([130, -70], [50, 70])), left = knees(walker([50, 70], [50, 70], -24));
  assert.ok(back.length >= 6 && back.every(off => off < .5) && Math.min(...back) < -3, `${back}`);
  for (const forward of [person, front]) assert.ok(forward.every(off => off > -.5) && Math.max(...forward) > .5, `${forward}`);
  assert.ok(left.every(off => off > -.5) && Math.max(...left) > 3, `drawn facing left, back is to the right: ${left}`);
});
