// showcase/branding/: a favicon, app icons, maskable icons, a 1200 x 630 share card and a README banner from three
// recipes, one palette and one manifest. Rebuilds the folder in a temporary copy and checks that the committed outputs
// are what the recipes draw at their documented sizes, that the maskable frame keeps its art inside the safe zone, and
// that each command the folder's README lists writes the same bytes as the build.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG } from '../src/import.js';
import { decodeGIF } from './fixtures/decode-gif.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const cli = fileURLToPath(new URL('../bin/pixelbolt.js', import.meta.url));
const folder = path.join(root, 'showcase', 'branding');
const pngs = {
  'public/favicon-32.png': [32, 32], 'public/icon-192.png': [192, 192], 'public/icon-512.png': [512, 512],
  'public/maskable-192.png': [192, 192], 'public/maskable-512.png': [512, 512], 'public/share-card.png': [1200, 630]
};
const banner = 'docs/banner.gif';

function run(args, cwd) {
  const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return JSON.parse(result.stdout);
}

// The recipes, the palette and the manifest, without the committed outputs and record, built by this checkout.
async function built(t) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-branding-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  for (const name of await readdir(folder)) {
    if (name.endsWith('.json') && name !== 'pixelbolt.build.lock.json') await copyFile(path.join(folder, name), path.join(dir, name));
  }
  // A version pin in the manifest names a release; this checkout builds as whatever version it is.
  const manifest = JSON.parse(await readFile(path.join(dir, 'pixelbolt.build.json'), 'utf8'));
  delete manifest.pixelbolt;
  await writeFile(path.join(dir, 'pixelbolt.build.json'), JSON.stringify(manifest, null, 2) + '\n');
  const reply = run(['build'], dir);
  assert.deepEqual([...reply.written].sort(), [...Object.keys(pngs), banner].sort());
  return dir;
}

const png = async file => decodePNG(await readFile(file));

test('branding: the committed outputs are what the recipes draw, at their documented sizes', async t => {
  const dir = await built(t);
  for (const [file, [width, height]] of Object.entries(pngs)) {
    const fresh = await png(path.join(dir, file)), committed = await png(path.join(folder, file));
    assert.deepEqual([fresh.width, fresh.height], [width, height], file);
    assert.deepEqual([committed.width, committed.height], [width, height], file);
    assert.ok(Buffer.from(fresh.data).equals(Buffer.from(committed.data)), `${file}: rebuild it with pixelbolt build in showcase/branding`);
  }
  const fresh = decodeGIF(await readFile(path.join(dir, banner))), committed = decodeGIF(await readFile(path.join(folder, banner)));
  assert.deepEqual([fresh.width, fresh.height, fresh.frames.length], [704, 160, 8]);
  assert.deepEqual(fresh.frames.map(frame => frame.delay), Array(8).fill(100));
  assert.deepEqual(fresh.frames.map(frame => frame.pixels), committed.frames.map(frame => frame.pixels), `${banner}: rebuild it`);
});

test('branding: the maskable icons fill the square and keep the art inside the 40% safe-zone circle', async () => {
  for (const size of [192, 512]) {
    const { data, width } = await png(path.join(folder, `public/maskable-${size}.png`));
    const at = (x, y) => data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4);
    const background = Buffer.from(at(0, 0)), radius = 0.4 * size;
    let art = 0;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const pixel = at(x, y);
      assert.equal(pixel[3], 255, `maskable-${size}: pixel ${x},${y} is not opaque`);
      if (Buffer.from(pixel).equals(background)) continue;
      art++;
      const dx = x + 0.5 - size / 2, dy = y + 0.5 - size / 2;
      assert.ok(dx * dx + dy * dy <= radius * radius, `maskable-${size}: art at ${x},${y} is outside the safe zone`);
    }
    assert.ok(art > size * size / 20, `maskable-${size}: the bolt is missing`);
    // The ordinary icon is a rounded tile on a transparent square.
    const icon = await png(path.join(folder, `public/icon-${size}.png`));
    for (const [x, y] of [[0, 0], [size - 1, 0], [0, size - 1], [size - 1, size - 1]]) assert.equal(icon.data[(y * size + x) * 4 + 3], 0, `icon-${size}: corner ${x},${y}`);
  }
});

test('branding: each command in the README writes the same bytes as pixelbolt build', async t => {
  const dir = await built(t);
  const readme = (await readFile(path.join(folder, 'README.md'), 'utf8')).replace(/\r\n/g, '\n');
  const versions = [...readme.matchAll(/npx -y pixelbolt@([0-9][0-9A-Za-z.-]*) /g)].map(match => match[1]);
  assert.ok(versions.length > 5 && versions.every(version => version === versions[0]), 'every command names the same release');
  assert.match(readme, /^```sh\nnpx -y pixelbolt@[0-9.]+ build\n```$/m);
  const manifest = JSON.parse(await readFile(path.join(folder, 'pixelbolt.build.json'), 'utf8'));
  const outputs = manifest.entries.flatMap(entry => entry.outputs.map(output => output.still ?? output.gif));
  const covered = [];
  for (const line of readme.split('\n').filter(row => row.startsWith('| ') && row.includes('`npx -y pixelbolt@'))) {
    const [names, command, files] = line.split(' | ').map(cell => cell.replace(/^\| |\s*\|$/g, ''));
    const args = command.replace(/^`npx -y pixelbolt@[^ ]+ /, '').replace(/`$/, '').split(' ');
    run(args, dir);
    const written = [...files.matchAll(/`([^`]+)`/g)].map(match => match[1]);
    const named = names.split(', ');
    assert.equal(written.length, named.length, line);
    for (const [i, name] of named.entries()) {
      const output = outputs.find(file => path.posix.basename(file) === name);
      assert.ok(output, `${name} is not an output of pixelbolt.build.json`);
      covered.push(output);
      assert.ok((await readFile(path.join(dir, written[i]))).equals(await readFile(path.join(dir, output))), `${written[i]} differs from ${output}`);
    }
  }
  assert.deepEqual(covered.sort(), [...outputs].sort(), 'the README gives one command for every output');
});

test('branding: the card and the banner stamp the same tile and bolt as the app icon', async () => {
  const symbols = async file => JSON.parse(await readFile(path.join(folder, file), 'utf8')).symbols;
  const icon = await symbols('app-icon.pixel.json');
  assert.deepEqual(Object.keys(icon).sort(), ['bolt', 'tile']);
  for (const file of ['share-card.pixel.json', 'banner.pixel.json']) assert.deepEqual(await symbols(file), icon, `${file}: paste the edited symbols from app-icon.pixel.json`);
});

test('branding: the committed record matches the committed files and the release the README names', async () => {
  const record = JSON.parse(await readFile(path.join(folder, 'pixelbolt.build.lock.json'), 'utf8'));
  const readme = await readFile(path.join(folder, 'README.md'), 'utf8');
  const named = /npx -y pixelbolt@([0-9][0-9A-Za-z.-]*) build/.exec(readme)[1];
  const files = [];
  for (const entry of Object.values(record.entries)) for (const output of Object.values(entry.outputs)) {
    assert.equal(output.pixelbolt, named, 'rebuild the folder with the release the README names');
    for (const [file, hash] of Object.entries(output.files)) {
      files.push(file);
      const bytes = await readFile(path.join(folder, file));
      assert.equal('sha256:' + createHash('sha256').update(bytes).digest('hex'), hash, `${file} differs from the record`);
    }
  }
  assert.deepEqual(files.sort(), [...Object.keys(pngs), banner].sort());
});
