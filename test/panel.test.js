// The `panel` operation (src/recipe.js) and the interface example built with it: corners stay as drawn, the middle
// repeats, and the example's pieces stretch as its margins say.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PixelError, inspectProject, renderProject } from '../src/core.js';
import { renderAction } from '../src/actions.js';
import { rpgInterface } from '../scripts/interface-example.mjs';
import { tinyDungeon } from '../scripts/small-example.mjs';
import { timberCottage } from '../scripts/iso-example.mjs';
import { villageYard } from '../scripts/topdown-example.mjs';

const palette = { a: '#102030', b: '#405060', c: '#708090', d: '#a0b0c0', e: '#d0e0f0' }, symbols = { box: ['abcd', 'b.ec', 'cdeb', 'dcba'] };
const recipe = (more, size = 16) => ({ version: 1, name: 'p', width: size, height: size, palette, symbols, frames: [{ name: 'f', ops: [{ op: 'panel', symbol: 'box', slice: 1, ...more }] }] });
const rows = ({ palette, width, height, ...rest }, frame = 0) => {
  const data = renderProject({ palette, width, height, ...rest }).frames[frame].data, by = new Map(Object.entries(palette).map(([key, hex]) => [hex, key]));
  return Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => { const i = (y * width + x) * 4; return data[i + 3] ? by.get('#' + [...data.slice(i, i + 3)].map(v => v.toString(16).padStart(2, '0')).join('')) : '.'; }).join(''));
};

test('a panel keeps its corners and repeats what lies between its margins', () => {
  assert.deepEqual(rows(recipe({ w: 7, h: 6 }, 8)).slice(0, 6), ['abcbcbd.', 'b.e.e.c.', 'cdededb.', 'b.e.e.c.', 'cdededb.', 'dcbcbca.']);
  assert.deepEqual(rows(recipe({}, 4)), symbols.box);
  assert.deepEqual(rows(recipe({ w: 2, h: 2 }, 2)), ['ad', 'da']);
  // Each side its own margin; none at all repeats the whole symbol.
  assert.deepEqual(rows(recipe({ slice: [1, 0, 0, 2], w: 6, h: 2 }, 6)).slice(0, 2), ['abcdcd', 'b.ecec']);
  assert.deepEqual(rows(recipe({ slice: 0, w: 6, h: 5 }, 6)).slice(0, 5), ['abcdab', 'b.ecb.', 'cdebcd', 'dcbadc', 'abcdab']);
  assert.equal(rows(recipe({ w: 4, h: 4, remap: { a: 'e' } }, 4))[0], 'ebcd');
  assert.equal(rows(recipe({ w: 5, h: 4, scale: 2 }, 10))[0], 'aabbccbbdd');
});

test('a panel says what is wrong with its size and margins', () => {
  const refused = (more, where, pattern) => assert.throws(() => renderProject(recipe(more)), error => error instanceof PixelError && error.path === `project.frames[0].ops[0]${where}` && pattern.test(error.message), JSON.stringify(more));
  refused({ slice: 2 }, '.slice', /take 4 columns of a symbol 4 wide; leave at least one/);
  refused({ slice: [2, 1, 2, 1] }, '.slice', /take 4 rows of a symbol 4 tall/);
  refused({ slice: [1, 1] }, '.slice', /\[top, right, bottom, left\]/); refused({ slice: undefined }, '.slice', /expected the margin/);
  refused({ slice: [1, -1, 1, 1] }, '.slice[1]', /./); refused({ w: 1 }, '.w', /corners alone are 2 wide/); refused({ h: 1 }, '.h', /corners alone are 2 tall/);
  refused({ symbol: 'none' }, '.symbol', /unknown symbol "none"/); refused({ w: 5000 }, '.w', /./);
});

test('the interface example draws without a warning, and its panel stretches cleanly', async () => {
  const project = renderProject(rpgInterface);
  assert.deepEqual(project.warnings, []);
  assert.deepEqual(JSON.parse(await readFile(new URL('../examples/rpg-interface.json', import.meta.url), 'utf8')), rpgInterface);
  // Every row and column between the margins of the exported panel is the same, so an engine may stretch or tile it.
  const drawn = rows(rpgInterface, 1).slice(0, 48).map(row => row.slice(0, 48));
  for (const row of drawn) assert.equal(new Set(row.slice(12, 36)).size, 1);
  for (const row of drawn.slice(12, 36)) assert.equal(row, drawn[12]);
});

test('an inspection takes the columns it is asked for, and no more than it has cells', () => {
  const project = renderProject({ ...recipe({}), frames: Array.from({ length: 6 }, (_, i) => ({ name: `f${i}`, ops: [] })) }), sheet = columns => inspectProject(project, { columns, native: true });
  assert.deepEqual([[sheet(4).sheet.columns, sheet(4).sheet.rows], [sheet(1).sheet.columns, sheet(1).sheet.rows], sheet(40).sheet.columns, sheet(4).nativeSheet.columns], [[4, 2], [1, 6], 6, 4]);
  assert.equal(inspectProject(project, { columns: 2, view: 'tile' }).sheet.columns, 2);
  for (const columns of [0, 257, 1.5]) assert.throws(() => sheet(columns), error => error.path === 'inspect.columns');
});

test('the 16 by 16 example fills its squares, stands out from its floor and is the file shipped', async () => {
  assert.deepEqual(JSON.parse(await readFile(new URL('../examples/tiny-dungeon.json', import.meta.url), 'utf8')), tinyDungeon);
  const project = renderProject(tinyDungeon), tiles = ['floor', 'wall', 'door'];
  assert.deepEqual(project.warnings, []);
  for (const { name, data } of project.frames) {
    const cells = Array.from({ length: 256 }, (_, i) => i).filter(i => data[i * 4 + 3]), across = cells.map(i => i % 16), down = cells.map(i => i >> 4);
    if (tiles.includes(name)) { assert.equal(cells.length, 256, name); continue; }
    assert.ok(Math.max(Math.max(...across) - Math.min(...across), Math.max(...down) - Math.min(...down)) + 1 >= 14, `${name} fills its square one way`);
  }
});

test('a render of stills keeps the columns asked for in its preview, and solid tiles in a set are told of', async () => {
  const made = more => renderAction(tinyDungeon, { previewView: true, ...more });
  const [five, two] = [await made({ columns: 5 }), await made({ columns: 2 })];
  assert.notDeepEqual([five.view.sheet.width, five.view.sheet.height], [two.view.sheet.width, two.view.sheet.height]);
  assert.ok(two.view.sheet.height > two.view.sheet.width);
  // A recipe's own columns show without being asked for again.
  const own = await renderAction({ ...tinyDungeon, sheet: { ...tinyDungeon.sheet, columns: 2 } }, { previewView: true });
  assert.deepEqual([own.view.sheet.width, own.view.sheet.height], [two.view.sheet.width, two.view.sheet.height]);
  const { check } = await made({ expect: { transparent: true } });
  // Tiles in a set of sprites are solid by nature: said, and no failure.
  assert.equal(check.ok, true);
  assert.match(check.notes.join(' '), /sprites are transparent, as asked; .*as a tile has none/);
  // So are the tiles beside something animated, but a frame that an animation plays is a sprite.
  const set = fills => ({ version: 1, name: 'set', width: 8, height: 8, palette: { a: '#805020', b: '#ffb040' }, animations: { flame: { frames: ['flame-0', 'flame-1'] } },
    frames: [{ name: 'wall', ops: [{ op: 'fill', color: 'a' }] }, { name: 'flame-0', ops: [{ op: 'rect', x: 2, y: 2, w: 3, h: 5, color: 'b' }] }, { name: 'flame-1', ops: [fills ? { op: 'fill', color: 'b' } : { op: 'rect', x: 3, y: 1, w: 3, h: 6, color: 'b' }] }] });
  const beside = await renderAction(set(false), { expect: { transparent: true } }), filled = await renderAction(set(true), { expect: { transparent: true } });
  assert.match(beside.check.notes.join(' '), /"wall" has no transparent pixel, as a tile has none/);
  assert.equal(beside.check.ok, true);
  assert.match(filled.check.problems.map(problem => problem.got).join(), /"wall".*"flame-1"/);
});

test('the isometric example is the file shipped, warns of nothing and is turned to the light by its faces', async () => {
  assert.deepEqual(JSON.parse(await readFile(new URL('../examples/timber-cottage.json', import.meta.url), 'utf8')), timberCottage);
  const project = renderProject(timberCottage), { data } = project.frames[0], bright = (x0, y0, x1, y1) => {
    let sum = 0, n = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const at = (y * 128 + x) * 4; if (data[at + 3]) { sum += data[at] + data[at + 1] + data[at + 2]; n++; } }
    return sum / n;
  };
  assert.deepEqual(project.warnings, []);
  assert.ok(bright(45, 86, 47, 92) > bright(80, 95, 84, 101), 'the wall facing the light is the brighter');
});

test('the top-down example is the file shipped, warns of nothing, and sorts and joins what it lays', async () => {
  assert.deepEqual(JSON.parse(await readFile(new URL('../examples/village-yard.json', import.meta.url), 'utf8')), villageYard);
  const project = renderProject(villageYard), [pieces, yard] = project.frames;
  assert.deepEqual(project.warnings, []);
  for (let i = 3; i < yard.data.length; i += 4) assert.equal(yard.data[i], 255, 'the map covers its canvas');
  let clear = 0;
  for (let i = 3; i < pieces.data.length; i += 4) if (!pieces.data[i]) clear++;
  assert.ok(clear > 208 * 160 * 0.3, 'the pieces stand on clear ground');
  // Whatever order the things are listed in, the one that stands lower down is drawn in front.
  const turned = structuredClone(villageYard), things = turned.frames[1].layers.find(layer => layer.name === 'things');
  things.ops.reverse();
  assert.deepEqual(renderProject(turned).frames[1].data, yard.data);
});
