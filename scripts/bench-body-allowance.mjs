// Compare the admitted body workload before and after a proposed work allowance, using
// fresh processes for the compiler and for the actual MCP tool. Keep every timed sample.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resultHash } from './bench-hash.mjs';
import { processMemory } from './bench-interfaces.mjs';
import { example } from './bench-sources.mjs';
import { workSource } from './bench-work.mjs';

const self = fileURLToPath(import.meta.url);
const steps = { spaced: [3, 2], touching: [1, 1], crowded: [0.125, 0.125] };
const shapes = [...Object.keys(steps), 'moving-match'];

function fixture(shape, size) {
  const larger = size === 'new';
  if (shape === 'moving-match') {
    const source = example('blade-bloom.bodies.json');
    Object.assign(source.effects['blade-bloom'], { frames: 256, most: larger ? 1094 : 971 });
    return source;
  }
  const source = workSource('bodies'), effect = source.effects.fall;
  Object.assign(source, { width: 84, height: 64, symbols: { post: ['y.y', '.y.'] } });
  Object.assign(effect, { frames: larger ? 225 : 200, substeps: 14, iterations: 13, obstacles: [{ symbol: 'post', x: 15, y: 17 }] });
  effect.bodies[0].grid = { count: [16, 16], step: steps[shape] };
  return source;
}

function run(args, options = {}) {
  const child = spawnSync(process.execPath, args, { windowsHide: true, encoding: 'utf8', maxBuffer: 32 << 20, ...options });
  if (child.error) throw child.error;
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  return child;
}

async function compile(root, shape, size, refusal) {
  const source = fixture(shape, size);
  const { compileBodies } = await import(pathToFileURL(path.join(root, 'src/bodies.js')).href);
  if (refusal) {
    try { compileBodies(source, { stats: true }); }
    catch (error) {
      assert.match(error.message, /more than 400 million/);
      return { error: { name: error.name, path: error.path, message: error.message } };
    }
    throw new Error('the original compiler unexpectedly admitted the proposed boundary');
  }
  const start = performance.now(), value = compileBodies(source, { stats: true });
  const ms = performance.now() - start, peakMB = process.resourceUsage().maxRSS / 1024;
  const limit = size === 'new' ? 450000000 : 400000000;
  const price = value.work.estimatedUpdates;
  if (shape === 'moving-match') assert.ok(price <= limit && price > limit - 200000);
  else assert.equal(price, limit);
  return { ms, peakMB, price, frames: value.recipe.frames.length, hash: resultHash(value) };
}

function checkMCP(root, shape, size, memory, refusal) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'pixelbolt-body-proof-'));
  try {
    const included = ['--root', '.', '--out', 'out', '--no-skill'];
    const messages = [
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'body-allowance', version: '1' } } },
      { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'pixel_compile', arguments: { source: fixture(shape, size) } } }
    ];
    const input = messages.map(message => JSON.stringify(message)).join('\n') + '\n';
    const tree = memory ? mkdtempSync(path.join(cwd, 'memory-')) : null;
    const env = tree ? { ...process.env, PIXELBOLT_BENCH_MEMORY_DIR: tree,
      NODE_OPTIONS: [process.env.NODE_OPTIONS, '--import=' + new URL('./bench-process-memory.mjs', import.meta.url).href].filter(Boolean).join(' ') } : process.env;
    const start = performance.now();
    const child = run([path.join(root, 'bin/pixelbolt.js'), 'mcp', ...included], { input, cwd, env });
    const ms = performance.now() - start;
    const [init, call] = child.stdout.trim().split(/\r?\n/).map(line => JSON.parse(line));
    assert.equal(init.result.protocolVersion, '2025-11-25');
    assert.equal(call.id, 2);
    if (refusal) { assert.equal(call.result.isError, true); assert.match(JSON.stringify(call.result), /more than 400 million/); }
    else assert.ok(call.result.content && !call.result.isError, JSON.stringify(call.result));
    const measured = tree && processMemory(tree, child.pid);
    if (measured) assert.ok(measured.processes.length >= 2);
    return { ms, handshake: resultHash(init), tool: resultHash(call), ...(refusal && { refusal: call.result }),
      ...(measured && { memory: measured }) };
  } finally { rmSync(cwd, { recursive: true, force: true }); }
}

function sample(root, shape, size, refusal = false) {
  return JSON.parse(run([self, '--sample', root, shape, size, refusal ? 'refuse' : 'admit']).stdout);
}

const args = process.argv.slice(2);
if (args[0] === '--prepare-disposable-checkout') {
  const root = path.resolve(args[1]);
  assert.equal(path.basename(root), 'allowance');
  assert.equal(process.env.GITHUB_ACTIONS, 'true');
  const file = path.join(root, 'src/bodies.js'), text = readFileSync(file, 'utf8');
  const original = 'frames: 256, work: 400000000';
  assert.equal(text.split(original).length, 2);
  writeFileSync(file, text.replace(original, 'frames: 256, work: 450000000'));
} else if (args[0] === '--sample') {
  console.log(JSON.stringify(await compile(path.resolve(args[1]), args[2], args[3], args[4] === 'refuse')));
} else if (args[0] === '--check-mcp') {
  console.log(JSON.stringify(checkMCP(path.resolve(args[1]), args[2], args[3], true, args[4] === 'refuse')));
} else {
  const [base, candidate, output] = args.map(arg => path.resolve(arg));
  const report = { node: process.version, platform: process.platform, arch: process.arch, rounds: 5, cases: {} };
  const sides = { original: [base, 'old'], proposed: [candidate, 'new'] };
  writeFileSync(output, JSON.stringify(report) + '\n', { flag: 'wx' });
  const save = () => writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
  for (const shape of shapes) {
    const observations = { original: [], proposed: [] };
    const found = report.cases[shape] = { observations };
    try {
      found.refused = { compile: sample(base, shape, 'new', true), mcp: checkMCP(base, shape, 'new', false, true) };
      found.same = { compile: sample(candidate, shape, 'old'), mcp: checkMCP(candidate, shape, 'old', false, false) };
      save();
      for (let round = 0; round < report.rounds; round++) {
        for (const side of round % 2 ? ['proposed', 'original'] : ['original', 'proposed']) {
          const [root, size] = sides[side], row = {};
          observations[side].push(row);
          row.compile = sample(root, shape, size);
          save();
          row.mcp = checkMCP(root, shape, size, false, false);
          row.memory = checkMCP(root, shape, size, true, false);
          save();
        }
      }
      for (const [side, rows] of Object.entries(observations)) {
        const anchor = side === 'original' ? found.same : rows[0];
        for (const row of rows) {
          assert.equal(row.compile.hash, anchor.compile.hash);
          assert.equal(row.mcp.tool, anchor.mcp.tool);
          assert.equal(row.memory.tool, row.mcp.tool);
        }
      }
      console.log(shape + ' passed the original-limit and proposed-limit output checks');
    } catch (error) {
      found.error = error.stack;
      console.error(shape, error.message);
      process.exitCode = 1;
    }
    save();
  }
}
