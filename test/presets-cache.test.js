import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, readFile, writeFile, readdir, cp, utimes, appendFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { presetEntries, loadPreset } from '../src/presets.js';

// The presets listing compiles every shipped preset to measure it (P-066: about 14 s here for 58 presets, more on CI
// runners). With a cache folder each preset is measured once per engine and source. A 1.5 s budget keeps each listing
// short: the presets past it are listed by name, and the next listing measures more of them.
const BUDGET = 1500, root = fileURLToPath(new URL('../', import.meta.url));
const temp = async t => {
  const base = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(base, 'pixelbolt-presets-cache-'));
  t.after(async () => { assert.ok(dir.startsWith(base + path.sep)); await rm(dir, { recursive: true, force: true }); });
  return dir;
};
// The cache needs some presets measured, not every shipped one: with the shipped folder each listing here waited 10 to
// 30 s for its in-flight presets (blade-bloom alone takes 7 s). So each test lists a copy of the package that holds a
// small preset of each kind, one with more than 12 animations (holy-spells) and the files they name. presets.test.js
// compiles and renders every shipped preset and checks the facts its listing gives. A kind left without one of these
// names gets its first preset.
const SMALL = ['bouncing-pixel', 'coin', 'holy-spells', 'interference', 'smoke-puff', 'snowflakes', 'swing', 'swing-trail'];
const smallPackage = async dir => {
  const pkg = path.join(dir, 'pkg'), entries = await presetEntries(), picked = entries.filter(entry => SMALL.includes(entry.name));
  for (const kind of new Set(entries.map(entry => entry.kind))) if (!picked.some(entry => entry.kind === kind)) picked.push(entries.find(entry => entry.kind === kind));
  // Exercise real cache misses in the fixture; the shipped-facts test installs its own index.
  for (const part of ['src', 'package.json', 'studio/effects-controls.js', 'studio/fluid-controls.js', 'studio/powder-controls.js']) {
    await cp(path.join(root, part), path.join(pkg, part), { recursive: true, filter: file => path.basename(file) !== 'preset-facts.json' });
  }
  for (const entry of picked) for (const file of [`examples/${entry.file}`, ...(await loadPreset(entry)).inlined]) await cp(path.join(root, file), path.join(pkg, file));
  return { pkg, ...await import(pathToFileURL(path.join(pkg, 'src', 'presets.js')).href) };
};
// In a folder of its own, so the folders a test lists into hold only what the listing wrote.
const small = async t => smallPackage(await temp(t));
const engineFiles = async dir => (await readdir(dir).catch(() => [])).filter(name => /^[0-9a-f]{64}\.json$/.test(name));
const cacheFile = async dir => {
  const names = await engineFiles(dir);
  assert.equal(names.length, 1, `one cache file: ${names.join(', ')}`);
  return path.join(dir, names[0]);
};
const measured = listing => listing.presets.filter(entry => !entry.unmeasured && !entry.error);
const factsOf = ({ name, kind, file: _, ...rest }) => rest;

test('a listing keeps each measured preset\'s facts, and the next listing reads them instead of compiling', async t => {
  const { pkg, listPresets, presetEntries: copied } = await small(t);
  const dir = path.join(await temp(t), '.presets'), first = await listPresets({ budget: BUDGET, cache: dir });
  const done = measured(first);
  assert.ok(done.length > 0, 'at least one preset is measured within the budget');
  const file = await cacheFile(dir), cached = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(Object.keys(cached).length, done.length, 'one entry per measured preset');
  assert.deepEqual(Object.values(cached).map(entry => JSON.stringify(entry)).sort(), done.map(entry => JSON.stringify(factsOf(entry))).sort());
  // A changed entry shows in the next listing, so the facts came from the cache, not from compiling again.
  for (const entry of Object.values(cached)) entry.colors = 99999;
  await writeFile(file, JSON.stringify(cached));
  const second = await listPresets({ budget: BUDGET, cache: dir }), byName = new Map(second.presets.map(entry => [entry.name, entry]));
  for (const entry of done) assert.equal(byName.get(entry.name).colors, 99999, entry.name);
  assert.ok(measured(second).length >= done.length, 'a later listing measures at least as many');
  // Past the budget, cached presets are still listed with their facts; only the rest are unmeasured, such as a preset
  // added since.
  const [extra] = await copied(), added = `late-${extra.file}`;
  await cp(path.join(pkg, 'examples', extra.file), path.join(pkg, 'examples', added));
  const late = await listPresets({ budget: -1, cache: dir });
  assert.equal(measured(late).length, measured(second).length);
  assert.equal(late.presets.find(entry => entry.file === `examples/${added}`)?.unmeasured, true, 'a preset no listing measured is listed unmeasured');
  assert.ok(measured(late).every(entry => entry.colors === 99999 || measured(second).some(other => other.name === entry.name && other.colors === entry.colors)));
  assert.equal(Object.keys(JSON.parse(await readFile(file, 'utf8'))).length, measured(second).length, 'nothing cached is dropped past the budget');
});

test('the CLI reuses measured preset facts in an existing project output directory', async t => {
  const { pkg } = await small(t), cwd = await temp(t), cli = path.join(pkg, 'bin', 'pixelbolt.js');
  await cp(path.join(root, 'bin', 'pixelbolt.js'), cli);
  const list = (...args) => JSON.parse(execFileSync(process.execPath, [cli, 'presets', ...args], { cwd, encoding: 'utf8', windowsHide: true }));
  list('--find', 'coin');
  assert.deepEqual(await readdir(cwd), [], 'discovery alone leaves a fresh project empty');
  const output = path.join(cwd, 'output');
  await mkdir(output);
  const first = list('--full');
  const file = await cacheFile(path.join(output, '.presets'));
  const cached = JSON.parse(await readFile(file, 'utf8'));
  const coin = first.presets.find(preset => preset.name === 'coin');
  const stored = Object.values(cached).find(facts => JSON.stringify(facts) === JSON.stringify(factsOf(coin)));
  assert.ok(stored);
  stored.colors = 9876;
  await writeFile(file, JSON.stringify(cached));
  assert.equal(list('--full').presets.find(preset => preset.name === 'coin').colors, 9876);
  assert.match(JSON.stringify(list('--find', 'coin')), /9876 colours/);
});

test('the catalog available before compilation contains cached facts and marks every miss', async t => {
  const { pkg, listPresets } = await small(t), directory = path.join(await temp(t), '.presets');
  const first = await listPresets({ budget: Infinity, cache: directory, concurrency: 1 });
  const known = measured(first);
  assert.ok(known.length > 0);
  const [extra] = known;
  await cp(path.join(pkg, extra.file), path.join(pkg, 'examples', 'late-' + path.basename(extra.file)));
  let catalog;
  const next = await listPresets({ budget: BUDGET, cache: directory, concurrency: 1, onCatalog: listing => { catalog = listing; } });
  assert.deepEqual(catalog?.presets.map(entry => entry.name), next.presets.map(entry => entry.name));
  for (const entry of known) assert.deepEqual(catalog.presets.find(preset => preset.name === entry.name), entry);
  assert.ok(catalog.presets.some(entry => entry.unmeasured));
  assert.match(catalog.note, /listed without measuring/);
});

test('a damaged cache, a malformed entry and presets no longer listed are measured again or dropped', async t => {
  const { listPresets } = await small(t), dir = path.join(await temp(t), '.presets'), first = await listPresets({ budget: BUDGET, cache: dir }), done = measured(first);
  const file = await cacheFile(dir), cached = JSON.parse(await readFile(file, 'utf8'));
  // A malformed entry (a missing fact, or a key that isn't a fact) is measured again; a key no preset has is dropped.
  const [key, second] = Object.keys(cached), original = cached[key];
  cached[key] = { colors: 1 };
  if (second) cached[second] = { ...cached[second], name: 'other' };
  cached['0'.repeat(64)] = original;
  await writeFile(file, JSON.stringify(cached));
  const again = await listPresets({ budget: BUDGET, cache: dir });
  const kept = JSON.parse(await readFile(file, 'utf8'));
  assert.deepEqual(kept[key], original, 'the malformed entry was measured again');
  if (second) assert.equal(kept[second]?.name, undefined, 'an entry that would rename a preset is measured again (or, past the budget, not kept)');
  assert.equal(kept['0'.repeat(64)], undefined, 'a key no listed preset has is dropped');
  assert.ok(again.presets.some(entry => JSON.stringify(factsOf(entry)) === JSON.stringify(original)), 'the listing shows the re-measured facts');
  assert.ok(again.presets.every(entry => entry.name !== 'other'));
  // A file that isn't JSON is measured afresh and replaced.
  await writeFile(file, '{"oops');
  const fresh = await listPresets({ budget: BUDGET, cache: dir });
  assert.deepEqual(fresh.presets.find(entry => entry.name === done[0].name), done[0]);
  assert.ok(Object.keys(JSON.parse(await readFile(file, 'utf8'))).length > 0, 'the damaged file was replaced');
});

test('the folder keeps the newest three engines\' files and sweeps temp files a killed call left', async t => {
  const { listPresets } = await small(t), dir = path.join(await temp(t), '.presets');
  await listPresets({ budget: BUDGET, cache: dir });
  const file = await cacheFile(dir), hour = 3600, now = Date.now() / 1000;
  const others = ['a', 'b', 'c'].map((digit, i) => ({ file: path.join(dir, `${digit.repeat(64)}.json`), age: (i + 1) * 60 }));
  for (const other of others) { await writeFile(other.file, '{}'); await utimes(other.file, now - other.age, now - other.age); }
  const stale = path.join(dir, '00000000-0000-4000-8000-000000000000.tmp'), recent = path.join(dir, '11111111-1111-4111-8111-111111111111.tmp');
  await writeFile(stale, ''); await utimes(stale, now - 2 * hour, now - 2 * hour);
  await writeFile(recent, '');
  // Drop one entry, so the next listing measures it and writes the file.
  const cached = JSON.parse(await readFile(file, 'utf8'));
  delete cached[Object.keys(cached)[0]];
  await writeFile(file, JSON.stringify(cached));
  await listPresets({ budget: BUDGET, cache: dir });
  const names = await readdir(dir);
  assert.deepEqual((await engineFiles(dir)).sort(), [path.basename(file), `${'a'.repeat(64)}.json`, `${'b'.repeat(64)}.json`].sort(), 'the current file and the two newest others');
  assert.ok(!names.includes(path.basename(stale)), 'an hour-old temp file is swept');
  assert.ok(names.includes(path.basename(recent)), 'another call\'s fresh temp file is left alone');
});

test('a server whose engine files changed after it loaded neither reads nor writes the cache', async t => {
  // A copy of the package stands in for a server's checkout, updated under it after it started.
  const dir = await temp(t), { pkg, listPresets: running } = await smallPackage(dir);
  const before = path.join(dir, 'before'), after = path.join(dir, 'after');
  await running({ budget: BUDGET, cache: before });
  assert.equal((await engineFiles(before)).length, 1, 'unchanged files: the cache works');
  await appendFile(path.join(pkg, 'src', 'craft.js'), '\n// updated under the running server\n');
  const listing = await running({ budget: BUDGET, cache: after });
  assert.ok(measured(listing).length > 0, 'it still measures');
  assert.deepEqual(await engineFiles(after), [], 'old code never files facts under the new code\'s name');
});

test('a cache folder that can\'t be written costs only speed', async t => {
  const { listPresets } = await small(t), dir = await temp(t), blocker = path.join(dir, 'file');
  await writeFile(blocker, 'not a folder');
  const listing = await listPresets({ budget: BUDGET, cache: path.join(blocker, '.presets') });
  assert.ok(measured(listing).length > 0);
  assert.deepEqual(await readdir(dir), ['file']);
});

test('a listing never creates the export directory: pixel_help writes only into one something else made', async t => {
  const { listPresets } = await small(t), dir = await temp(t), out = path.join(dir, 'output');
  const listing = await listPresets({ budget: BUDGET, cache: path.join(out, '.presets') });
  assert.ok(measured(listing).length > 0);
  assert.deepEqual(await readdir(dir), [], 'no output folder made');
});

test('a listing past its budget still measures one preset, with worker threads as without, so every listing makes progress', async t => {
  // Workers that start slowly on a busy machine (a CI runner) once measured nothing within the budget, so the cache never
  // filled. Whatever the clock does, the first preset handed out is measured, as the serial listing measures its first.
  const { listPresets } = await small(t);
  for (const concurrency of [1, 4]) {
    const dir = path.join(await temp(t), '.presets'), listing = await listPresets({ budget: 1, cache: dir, concurrency });
    assert.equal(measured(listing).length >= 1, true, `concurrency ${concurrency}`);
    assert.equal(Object.keys(JSON.parse(await readFile(await cacheFile(dir), 'utf8'))).length, measured(listing).length, `concurrency ${concurrency}: cached`);
  }
});


test('the first listing uses intact shipped facts only for the matching engine and resolved source', async t => {
  const { pkg, listPresets } = await small(t);
  const dir = await temp(t), file = path.join(pkg, 'src/preset-facts.json');
  const coinFile = path.join(pkg, 'examples/coin.json'), source = JSON.parse(await readFile(coinFile, 'utf8'));
  const list = options => listPresets({ budget: Infinity, only: entry => entry.name === 'coin', ...options });
  const actual = (await list()).presets[0];
  // A disk-cache miss and one actual compile give the engine and resolved-source identities.
  await listPresets({ budget: Infinity, cache: dir, concurrency: 1 });
  const cached = await cacheFile(dir), facts = JSON.parse(await readFile(cached, 'utf8'));
  const coin = Object.values(facts).find(entry => JSON.stringify(entry) === JSON.stringify(factsOf(actual)));
  assert.ok(coin);
  coin.size = 'shipped measurement';
  const index = { engine: path.basename(cached, '.json'), checksum: createHash('sha256').update(JSON.stringify(facts)).digest('hex'), facts };
  await writeFile(file, JSON.stringify(index));
  for (const concurrency of [1, 4]) {
    let early;
    const [entry] = (await list({ concurrency, onCatalog: listing => { early = listing; } })).presets;
    assert.equal(entry.size, coin.size);
    assert.equal(early.presets[0].unmeasured, true);
    entry.animations.changed = 'local edit';
    const [again] = (await list({ concurrency })).presets;
    assert.equal(again.size, coin.size);
    assert.deepEqual(again.animations, actual.animations);
  }
  const supervised = () => listPresets({
    only: entry => entry.name === 'coin' || entry.name === 'interference',
    budget: Infinity, concurrency: 4, onCatalog: listing => {
      assert.equal(listing.presets.length, 2);
      assert.ok(listing.presets.every(entry => entry.unmeasured));
    }
  });
  assert.equal((await supervised()).presets.find(entry => entry.name === 'coin').size, coin.size);
  assert.equal((await list({ budget: -1 })).presets[0].unmeasured, true);
  await writeFile(file, JSON.stringify({ ...index, checksum: 'damaged' }));
  assert.deepEqual((await list()).presets[0], actual);
  await writeFile(file, JSON.stringify(index));
  await writeFile(coinFile, JSON.stringify({ ...source, width: source.width + 1 }));
  assert.equal((await list()).presets[0].size, `${source.width + 1}x${source.height}`);
  assert.equal((await supervised()).presets.find(entry => entry.name === 'coin').size, `${source.width + 1}x${source.height}`);
  await writeFile(coinFile, JSON.stringify(source));
  const engineFile = path.join(pkg, 'src/craft.js');
  const original = await readFile(engineFile, 'utf8');
  await writeFile(engineFile, original.replace(/\r?\n/g, '\r\n'));
  assert.equal((await list()).presets[0].size, coin.size, 'packaging normalizes line endings');
  await appendFile(engineFile, '\n// changed under the running engine\n');
  assert.deepEqual((await list()).presets[0], actual);
});

test('plain drawing copies reuse measurements only with a matching engine and source', async t => {
  const { pkg, listPresets, drawingFacts } = await small(t);
  const cache = await temp(t);
  await listPresets({ budget: Infinity, cache, concurrency: 1 });
  const file = await cacheFile(cache), facts = JSON.parse(await readFile(file, 'utf8'));
  for (const fact of Object.values(facts)) fact.size = 'cached';
  const index = { engine: path.basename(file, '.json'), checksum: createHash('sha256').update(JSON.stringify(facts)).digest('hex'), facts };
  const original = path.join(pkg, 'src/preset-facts.json');
  const files = new Map([['package.json', Buffer.from('{"private":true,"type":"module"}')]]);
  for (const dir of ['src', 'studio']) for (const name of await readdir(path.join(pkg, dir))) {
    if (name.endsWith('.js') && name !== 'server.js') files.set(dir + '/' + name, await readFile(path.join(pkg, dir, name)));
  }
  assert.equal(await drawingFacts(files), undefined);
  await writeFile(original, JSON.stringify({ ...index, checksum: 'broken' }));
  assert.equal(await drawingFacts(files), undefined);
  await writeFile(original, JSON.stringify(index));
  const changed = new Map(files);
  changed.set('src/draw.js', Buffer.from('// different engine'));
  assert.equal(await drawingFacts(changed), undefined);
  const ready = await drawingFacts(files);
  assert.notEqual(ready.engine, index.engine);
  assert.deepEqual(ready.facts, facts);
  await writeFile(path.join(pkg, 'package.json'), files.get('package.json'));
  await writeFile(original, JSON.stringify(ready));
  const lookup = () => execFileSync(process.execPath, ['--input-type=module', '-e',
    "import {drawSearch} from './src/preset-catalog.js';console.log((await drawSearch('coin spin')).coin.spin)"],
    { cwd: pkg, encoding: 'utf8' });
  assert.match(lookup(), /^cached,/);
  const coinFile = path.join(pkg, 'examples/coin.json'), coin = JSON.parse(await readFile(coinFile, 'utf8'));
  coin.width++;
  await writeFile(coinFile, JSON.stringify(coin));
  assert.ok(lookup().startsWith(`${coin.width}x${coin.height},`));
});

test('a fresh process imports the compilers for a missing or edited preset but skips them on a cache hit', async t => {
  const { pkg } = await small(t);
  // Instrument only the private copy, before starting any child process.
  await appendFile(path.join(pkg, 'src/presets.js'), "\nconsole.log('compilers');\n");
  const script = `import { listPresets } from './src/preset-catalog.js';
    const { presets } = await listPresets({ cache: 'cached', concurrency: 1, budget: Infinity });
    if (!presets.length || presets.some(p => p.error || p.unmeasured)) throw new Error(JSON.stringify(presets));
    console.log(presets.find(p => p.name === 'coin').size);`;
  const run = () => execFileSync(process.execPath, ['--input-type=module', '-e', script],
    { cwd: pkg, encoding: 'utf8' }).trim().split(/\r?\n/);
  const file = path.join(pkg, 'examples/coin.json'), coin = JSON.parse(await readFile(file, 'utf8'));
  const size = () => `${coin.width}x${coin.height}`;
  assert.deepEqual(run(), ['compilers', size()]);
  assert.deepEqual(run(), [size()]);
  coin.width++;
  await writeFile(file, JSON.stringify(coin));
  assert.deepEqual(run(), ['compilers', size()]);
  assert.deepEqual(run(), [size()]);
});
