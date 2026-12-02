// Compare the admitted body workload before and after a proposed body allowance, using
// fresh processes for the compiler and for the actual MCP tool. Keep every timed sample.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resultHash } from './bench-hash.mjs';
import { memoryEnvironment, memoryRecord, observation } from './bench-boundary-observation.mjs';

const self = fileURLToPath(import.meta.url);
const cases = JSON.parse(readFileSync(new URL('./body-cases.json', import.meta.url)));
const shapes = Object.keys(cases);
const fixture = (shape, size) => cases[shape][size];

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
    let error;
    try { compileBodies(source, { stats:true }); }
    catch (e) { error = {message: e.message, ...Object.fromEntries(Object.entries(e))}; }
    assert.deepEqual(error, cases[shape].expectedOldRefusal.refused);
    return { error, hash: resultHash(error) };
  }
  const start = performance.now(), value = compileBodies(source, { stats:true });
  const ms = performance.now() - start, peakMB = process.resourceUsage().maxRSS / 1024;
  const hash = resultHash(value);
  assert.equal(value.work.estimatedUpdates, cases[shape].price[size]);
  if (size === 'old') assert.equal(hash, cases[shape].expectedOldHash);
  return { ms, peakMB, frames: value.recipe.frames.length, hash };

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
    const env = memoryEnvironment(tree);
    const start = performance.now();
    const child = run([path.join(root, 'bin/pixelbolt.js'), 'mcp', ...included], { input, cwd, env });
    const ms = performance.now() - start;
    const raw = child.stdout.trim();
    const [init, call] = raw.split(/\r?\n/).map(line => JSON.parse(line));
    assert.equal(init.result.protocolVersion, '2025-11-25');
    assert.equal(call.id, 2);
    if (refusal) { assert.equal(call.result.isError, true); assert.match(JSON.stringify(call.result), /more than 400 million/); }
    else if (call.result.isError) {
      assert.match(JSON.stringify(call.result), /pixel_compile took longer than 50 s and was stopped/);
      return { ms, raw, deadline: call, tool: resultHash(call), ...memoryRecord(tree, child.pid, env.PIXELBOLT_BENCH_OS_DIR) };
    } else assert.ok(call.result.content && !call.result.isError, JSON.stringify(call.result));
    const measured = memoryRecord(tree, child.pid, env.PIXELBOLT_BENCH_OS_DIR);
    return { ms, raw, handshake: resultHash(init), tool: resultHash(call), ...(refusal && { refusal: call.result }),
      ...measured };
  } finally { rmSync(cwd, { recursive: true, force: true }); }
}

function sample(root, shape, size, refusal = false) {
  return JSON.parse(run([self, '--sample', root, shape, size, refusal ? 'refuse' : 'admit']).stdout);
}

const args = process.argv.slice(2);
if (args[0] === '--sample') {
  console.log(JSON.stringify(await compile(path.resolve(args[1]), args[2], args[3], args[4] === 'refuse')));
} else if (args[0] === '--plain') {
  console.log(JSON.stringify(checkMCP(path.resolve(args[1]), args[2], args[3], false, false)));
} else if (args[0] === '--check-mcp') {
  console.log(JSON.stringify(checkMCP(path.resolve(args[1]), args[2], args[3], true, args[4] === 'refuse')));
} else {
  const [base, candidate, output] = args.slice(0,3).map(arg => path.resolve(arg));
  const selected = args[3] ? [args[3]] : shapes;
  assert.ok(selected.every(shape => shapes.includes(shape)));
  const rounds = Number(args[4] ?? 5);
  assert.ok(Number.isSafeInteger(rounds) && rounds > 0);
  const report = { node: process.version, platform: process.platform, arch: process.arch, rounds, cases: {} };
  const sides = { original: [base, 'old'], proposed: [candidate, 'new'] };
  writeFileSync(output, JSON.stringify(report) + '\n', { flag: 'wx' });
  const save = () => writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
  for (const shape of selected) {
    const observations = { original: [], proposed: [] };
    const found = report.cases[shape] = { observations };
    try {
      found.refused = { compile: observation(() => sample(base, shape, 'new', true)), mcp: observation(() => checkMCP(base, shape, 'new', false, true)) };
      found.same = { compile: observation(() => sample(candidate, shape, 'old')), mcp: observation(() => checkMCP(candidate, shape, 'old', false, false)) };
      save();
      for (let round = 0; round < report.rounds; round++) {
        for (const side of round % 2 ? ['proposed', 'original'] : ['original', 'proposed']) {
          const [root, size] = sides[side], row = {};
          observations[side].push(row);
          row.compile = observation(() => sample(root, shape, size));
          save();
          row.mcp = observation(() => checkMCP(root, shape, size, false, false));
          save();
          row.memory = observation(() => checkMCP(root, shape, size, true, false));
          save();
        }
      }
      for (const [side, rows] of Object.entries(observations)) {
        const anchor = side === 'original' ? found.same : rows[0];
        for (const row of rows) {
          assert.equal(row.compile.hash, anchor.compile.hash);
          assert.ok(!row.mcp.deadline && !row.memory.deadline, 'tool deadline');
          assert.equal(row.mcp.tool, anchor.mcp.tool);
          if (side === 'proposed') {
            assert.ok(row.mcp.ms < 50000 && row.memory.ms < 50000, 'MCP time');
            assert.ok(row.memory.memory.upperBoundMB < 2048, 'combined process memory');
          }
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
