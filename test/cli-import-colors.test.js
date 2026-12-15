// import --pixelize --colors <file> through the real CLI: the palette file it reads is an input, so no output may name it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const executable = fileURLToPath(new URL('../bin/pixelbolt.js', import.meta.url));
const cli = args => spawnSync(process.execPath, [executable, ...args], { cwd: root, encoding: 'utf8' });
const accepted = out => { assert.equal(out.status, 0, out.stderr || out.error?.message); return JSON.parse(out.stdout); };
const refused = out => { assert.equal(out.status, 1, out.stdout || out.error?.message); assert.equal(out.stdout, ''); const reply = JSON.parse(out.stderr); assert.equal(reply.ok, false); return reply; };
const temp = async t => { const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-import-colors-')); t.after(() => rm(dir, { recursive: true, force: true })); return dir; };
const colours = JSON.stringify(['#000000', '#ffd75e', '#c8891e', '#fff4b8', '#7a4a12']);

test('import never writes over the --colors palette file it read, even with --force', async t => {
  const dir = await temp(t), picture = path.join(dir, 'coin8.png'), palette = path.join(dir, 'palette.json');
  accepted(cli(['still', 'examples/coin.json', '--out', picture, '--scale', '8']));
  await writeFile(palette, colours);
  const before = await readFile(palette);
  for (const outputs of [['--out', palette], ['--out', path.join(dir, 'recipe.json'), '--metadata', palette]]) {
    const { error } = refused(cli(['import', picture, '--pixelize', '--colors', palette, ...outputs, '--force']));
    assert.equal(error, `${palette} is a file this command reads; even --force never writes over it. Choose another file; no files were written.`);
    assert.deepEqual(await readFile(palette), before);
    assert.deepEqual((await readdir(dir)).sort(), ['coin8.png', 'palette.json']);
  }
  // The same palette read as an input only still imports, snapped to its colours.
  const recipe = path.join(dir, 'coin.json');
  accepted(cli(['import', picture, '--pixelize', '--colors', palette, '--out', recipe, '--force']));
  const used = Object.values(JSON.parse(await readFile(recipe, 'utf8')).palette).map(colour => colour.toLowerCase());
  assert.ok(used.length && used.every(colour => JSON.parse(colours).includes(colour.slice(0, 7))), used.join());
  assert.deepEqual(await readFile(palette), before);
});
