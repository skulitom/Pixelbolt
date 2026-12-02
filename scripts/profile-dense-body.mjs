// Profile just the dense-body compiler call that reached the public tool deadline on this runner.
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { Session } from 'node:inspector';
import os from 'node:os';
import path from 'node:path';
import { compileBodies } from '../src/bodies.js';
import { resultHash } from './bench-hash.mjs';

const [mode, out, expected] = process.argv.slice(2);
assert.ok(['cpu','heap'].includes(mode));
mkdirSync(out, { recursive: true });
const { subpixels } = JSON.parse(readFileSync(new URL('./body-cases.json', import.meta.url), 'utf8'));
const session = new Session();
session.connect();
const post = (method, params = {}) => new Promise((resolve, reject) =>
  session.post(method, params, (error, value) => error ? reject(error) : resolve(value)));
let report, elapsed, peakMiB;
try {
  if (mode === 'cpu') { await post('Profiler.enable'); await post('Profiler.start'); }
  else await post('HeapProfiler.startSampling', { samplingInterval: 32768 });
  const start = performance.now();
  const output = compileBodies(subpixels.new, { stats: true });
  elapsed = performance.now() - start;
  peakMiB = process.resourceUsage().maxRSS / 1024;
  report = (await post(mode === 'cpu' ? 'Profiler.stop' : 'HeapProfiler.stopSampling')).profile;
  assert.equal(output.work.estimatedUpdates,404955840);
  assert.equal(resultHash(output),expected);
} finally { session.disconnect(); }
writeFileSync(path.join(out, 'operation.'+(mode === 'cpu' ? 'cpuprofile' : 'heapprofile')),JSON.stringify(report),{ flag:'wx' });
const info = {mode, node:process.version, v8:process.versions.v8, platform:process.platform,arch:process.arch,
  cpu:os.cpus()[0]?.model, count:os.cpus().length, elapsedMs:elapsed, peakMiB, hash:expected};
writeFileSync(path.join(out,mode+'-system.json'),JSON.stringify(info,null,2)+'\n',{flag:'wx'});
console.log(info);
