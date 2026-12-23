import test from 'node:test';
import assert from 'node:assert/strict';
import { renderProject, PixelError } from '../src/core.js';
import { rippleRows } from '../src/reflect.js';

const palette = { s: '#101830', w: '#203060', r: '#c04030', y: '#ffe080', g: '#30a050' }, water = { op: 'rect', x: 0, y: 16, w: 32, h: 16, color: 'w' };
const scene = [{ op: 'rect', x: 0, y: 0, w: 32, h: 16, color: 's' }, { op: 'rect', x: 10, y: 6, w: 12, h: 10, color: 'r' }, { op: 'rect', x: 14, y: 9, w: 4, h: 4, color: 'y' }];
const recipe = (ops, layers) => ({ version: 1, name: 'pond', width: 32, height: 32, palette, frames: [{ name: 'f', ops, ...(layers && { layers }) }] });
const keys = new Map(Object.entries(palette).map(([key, hex]) => [hex, key]));
const rows = project => {
  const { data } = renderProject(project).frames[0];
  return Array.from({ length: 32 }, (_, y) => Array.from({ length: 32 }, (_, x) => {
    const at = (y * 32 + x) * 4;
    return data[at + 3] ? keys.get(`#${[0, 1, 2].map(k => data[at + k].toString(16).padStart(2, '0')).join('')}`) ?? '?' : '.';
  }).join(''));
};
const reflect = more => ({ op: 'reflect', y: 16, color: 'w', ...more });
const refused = (more, where, pattern) => assert.throws(() => renderProject(recipe([...scene, water, reflect(more)])), error => error instanceof PixelError && error.path === `project.frames[0].ops[4]${where}` && pattern.test(error.message));

test('a still surface is a mirror, upside down, and reach fits more of the scene into it', () => {
  const still = { wave: 0, gap: 0, strength: 0 }, mirror = rows(recipe([...scene, water, reflect({ ...still, reach: 16 })])), ripples = rippleRows(16);
  // Each ripple shows the row of the scene as far above the waterline as its middle lies below it.
  for (let j = 0; j < 16; j++) {
    const top = ripples.indexOf(ripples[j]), end = ripples.lastIndexOf(ripples[j]) + 1;
    assert.equal(mirror[16 + j], mirror[15 - Math.floor((top + end) / 2)], `row ${j}`);
  }
  // The house is 10 rows tall and mirrored whole; with half the reach the water shows only its foot.
  assert.ok(mirror.slice(16).some(row => !/r/.test(row)));
  assert.ok(rows(recipe([...scene, water, reflect({ ...still, reach: 8 })])).slice(16).every(row => /r/.test(row)));
});

test('a reflection keeps the palette, leaves the scene alone and comes back round at the end of its phase', () => {
  const plain = rows(recipe([...scene, water])), at = phase => rows(recipe([...scene, water, reflect({ phase, seed: 4 })]));
  assert.deepEqual(at(0).slice(0, 16), plain.slice(0, 16));
  for (const phase of [0, 0.25, 0.6]) assert.doesNotMatch(at(phase).join(''), /[?.]/);
  assert.notDeepEqual(at(0), plain); assert.notDeepEqual(at(0.25), at(0)); assert.deepEqual(at(1), at(0));
  assert.notDeepEqual(rows(recipe([...scene, water, reflect({ seed: 5 })])), at(0));
  // A gap leaves the water as it was drawn.
  assert.deepEqual(rows(recipe([...scene, water, reflect({ gap: 1, strength: 0 })])).slice(24), plain.slice(24));
});

test('a layer reflects the layers under it and its own drawing, over and skip keep colours out', () => {
  const flat = rows(recipe([...scene, water, reflect({ seed: 2 })]));
  assert.deepEqual(rows(recipe(undefined, [{ name: 'scene', ops: scene }, { name: 'water', ops: [water] }, { name: 'mirror', ops: [reflect({ seed: 2 })] }])), flat);
  assert.deepEqual(rows(recipe(undefined, [{ name: 'scene', ops: scene }, { name: 'water', ops: [water, reflect({ seed: 2 })] }])), flat);
  // A layer moved by its x and y still reads what lies under it on the canvas, and lands where it is moved to.
  const moved = rows(recipe([...scene, water], [{ name: 'mirror', x: 0, y: 4, ops: [reflect({ y: 12, h: 16, reach: 12, wave: 0, gap: 0, strength: 0 })] }]));
  assert.deepEqual(moved.slice(0, 16), flat.slice(0, 16)); assert.match(moved[16], /^s{10}r{12}s{10}$/);
  const bank = { op: 'rect', x: 0, y: 16, w: 8, h: 16, color: 'g' }, sure = { wave: 0, gap: 0, strength: 0 };
  assert.ok(rows(recipe([...scene, water, bank, reflect({ ...sure, over: 'w' })])).slice(16).every(row => row.startsWith('gggggggg')));
  assert.doesNotMatch(rows(recipe([...scene, water, reflect({ ...sure, skip: ['s'] })])).slice(16).join(''), /s/);
});

test('a slanted waterline is followed column by column, and own mirrors one layer alone', () => {
  const sure = { wave: 0, gap: 0, strength: 0, color: 'w' }, sea = [{ op: 'rect', x: 0, y: 0, w: 32, h: 32, color: 'w' }];
  // A hull whose foot runs from row 10 down to row 18: each column's first row of water shows the hull's last one.
  const hull = { op: 'polygon', points: [[4, 4], [20, 4], [20, 17], [4, 9]], color: 'r' }, line = [[4, 10], [20, 18]];
  const drawn = rows(recipe([...scene.slice(0, 1), ...sea], [{ name: 'boat', ops: [hull, { op: 'reflect', line, own: true, ...sure }] }]));
  const foot = x => Math.round(10 + 8 * (x - 4) / 16), bare = rows(recipe(sea, [{ name: 'boat', ops: [hull] }]));
  for (let x = 4; x <= 20; x++) { assert.equal(bare[foot(x) - 1][x], 'r'); assert.equal(drawn[foot(x)][x], 'r', `column ${x}`); }
  assert.ok(drawn.every(row => /^w{4}/.test(row) && /w{11}$/.test(row)));
  // Without own the sky behind the boat comes with it; with it, nothing but the boat does.
  const sky = { op: 'rect', x: 0, y: 0, w: 32, h: 16, color: 's' }, under = [sky, water], boat = { op: 'rect', x: 12, y: 12, w: 8, h: 6, color: 'r' };
  const mirrored = own => rows(recipe(under, [{ name: 'boat', ops: [boat, { op: 'reflect', y: 18, ...sure, reach: 16, own }] }])).slice(18).join('');
  assert.match(mirrored(false), /s/); assert.doesNotMatch(mirrored(true), /s/); assert.match(mirrored(true), /r/);
  for (const [more, where, pattern] of [[{ line: [[4, 10]] }, '.line', /2 to 64/], [{ line: [[9, 10], [4, 12]] }, '.line[1]', /left to right/], [{ line: [[4, 0], [9, 12]] }, '.line[0]', /on the canvas/], [{ line, x: 3 }, '.x', /itself/], [{ line, y: 3 }, '', /waterline/]]) {
    assert.throws(() => renderProject(recipe([...sea, { op: 'reflect', ...sure, ...more }])), error => error instanceof PixelError && error.path === `project.frames[0].ops[1]${where}` && pattern.test(error.message), JSON.stringify(more));
  }
});

test('smear draws a light out up and down in the light\'s own colour', () => {
  const night = [{ op: 'rect', x: 0, y: 0, w: 32, h: 16, color: 's' }, { op: 'rect', x: 12, y: 7, w: 8, h: 2, color: 'y' }], sure = { wave: 0, gap: 0, strength: 0, reach: 16 };
  const lit = smear => rows(recipe([...night, water, reflect({ ...sure, smear })])).slice(16), tall = drawn => drawn.filter(row => /y/.test(row)).length;
  assert.ok(tall(lit(4)) >= tall(lit(0)) + 4, `${tall(lit(0))} rows, smeared ${tall(lit(4))}`);
  assert.ok(lit(4).every(row => /^[sw]{10}/.test(row) && /[sw]{10}$/.test(row)));
  // White letters on a red sign glow red, not white.
  const sign = [...night.slice(0, 1), { op: 'rect', x: 8, y: 4, w: 16, h: 9, color: 'r' }, { op: 'rect', x: 15, y: 7, w: 1, h: 3, color: 'y' }];
  const glow = rows(recipe([...sign, water, reflect({ ...sure, smear: 6 })])).slice(16).join('');
  assert.match(glow, /r/); assert.doesNotMatch(glow, /y/);
});

test('its options are checked, and it is refused where layers sort by ground', () => {
  refused({ y: undefined }, '', /waterline: y, or line/); refused({ y: 0 }, '.y', /./); refused({ y: 32 }, '.y', /./); refused({ color: undefined }, '.color', /./);
  refused({ reach: 17 }, '.reach', /16/); refused({ strength: 2 }, '.strength', /./); refused({ wave: -1 }, '.wave', /./); refused({ gap: 1.5 }, '.gap', /./); refused({ smear: 33 }, '.smear', /./);
  refused({ phase: 2 }, '.phase', /./); refused({ skip: 'nope' }, '.skip', /./); refused({ ripple: 1 }, '.ripple', /./); refused({ h: 17 }, '.h', /16/);
  assert.throws(() => renderProject(recipe(undefined, [{ sort: 'ground', ops: [reflect()] }])), PixelError);
});

test('streaks draw each light as dashes under itself, in its own colour, and nothing of what is dark', () => {
  const street = more => rows(recipe([{ op: 'rect', x: 0, y: 0, w: 32, h: 16, color: 's' }, { op: 'rect', x: 4, y: 4, w: 6, h: 8, color: 'y' }, { op: 'rect', x: 22, y: 4, w: 6, h: 8, color: 'g' }, { op: 'rect', x: 0, y: 16, w: 32, h: 16, color: 's' }, { op: 'reflect', y: 16, color: 's', streaks: true, strength: 0, wave: 0, reach: 16, ...more }])).slice(16);
  const road = street({}), at = key => road.flatMap(row => [...row].flatMap((cell, x) => cell === key ? [x] : []));
  assert.ok(at('y').length > 12 && at('g').length > 12, road.join('\n'));
  // Under its own light, give or take the length of a dash; the road between them stays road.
  assert.ok(at('y').every(x => x < 16) && at('g').every(x => x > 15), road.join('\n'));
  assert.ok(road.every(row => row.slice(15, 17) === 'ss') && road.some(row => /^s+$/.test(row.slice(0, 16))));
  // The dim end of a yellow dash is this palette's red; the road keeps its own dark, whatever else is in the palette.
  assert.ok(road.every(row => !/w/.test(row) && !/r/.test(row.slice(16))));
  assert.deepEqual(street({ phase: 0 }), street({ phase: 1 }));
  assert.notDeepEqual(street({ phase: 0 }), street({ phase: 0.5 }));
  // Nothing that shines, nothing drawn.
  assert.ok(rows(recipe([{ op: 'rect', x: 0, y: 0, w: 32, h: 32, color: 's' }, reflect({ streaks: true })])).slice(16).every(row => row === 's'.repeat(32)));
  assert.throws(() => street({ streaks: 1 }), error => error instanceof PixelError && error.path.endsWith('.streaks'));
});

test('under a wall seen at an angle each dash is level and hangs from the waterline at its own middle', () => {
  const ops = [{ op: 'rect', x: 0, y: 0, w: 32, h: 32, color: 's' }, { op: 'rect', x: 12, y: 2, w: 9, h: 6, color: 'y' }, { op: 'reflect', line: [[0, 8], [31, 23]], color: 's', streaks: true, strength: 0, wave: 0, reach: 8, gap: 0 }];
  const drawn = rows(recipe(ops));
  let level = 0, slanted = 0;
  for (let y = 9; y < 31; y++) for (let x = 4; x < 29; x++) if (/[yr]/.test(drawn[y][x])) { if (drawn[y][x + 1] === drawn[y][x]) level++; else if (drawn[y + 1][x + 1] === drawn[y][x]) slanted++; }
  assert.ok(level > 20 && level > slanted * 3, `${level} level, ${slanted} slanted\n${drawn.join('\n')}`);
});
