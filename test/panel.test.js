// The `panel` operation (src/recipe.js) and the interface example built with it: corners stay as drawn, the middle
// repeats, and the example's pieces stretch as its margins say.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PixelError, inspectProject, renderProject } from '../src/core.js';
import { rpgInterface } from '../scripts/interface-example.mjs';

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
