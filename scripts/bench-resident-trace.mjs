// A separate memory run samples resident memory. On POSIX the tool's parent keeps its exit peak.
import childProcess from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread } from 'node:worker_threads';

const directory = process.env.PIXELBOLT_BENCH_MEMORY_DIR;
const osDirectory = process.env.PIXELBOLT_BENCH_OS_DIR;
const supervised = osDirectory && ['linux','darwin'].includes(process.platform);
if (isMainThread && directory) {
  const file = path.join(directory, process.pid + '.json');
  const id = { pid: process.pid, ppid: process.ppid };
  writeFileSync(file, JSON.stringify(id), { flag: 'wx' });
  const samples = [], pending = [];
  const log = supervised && path.join(osDirectory, process.pid + '.samples');
  function sample() {
    const entry = [performance.timeOrigin + performance.now(), process.memoryUsage.rss()];
    samples.push(entry);
    if (log) pending.push(entry);
  }
  function flush() {
    if (pending.length) {
      appendFileSync(log, pending.map(row => JSON.stringify(row) + '\n').join(''));
      pending.length = 0;
    }
  }
  sample(); flush();
  const timer = setInterval(() => { sample(); if (pending.length >= 10) flush(); }, 10).unref();
  process.once('exit', () => {
    clearInterval(timer); sample(); flush();
    writeFileSync(file, JSON.stringify({ ...id, peakKB: process.resourceUsage().maxRSS, samples }));
  });
  if (supervised) {
    const fork = childProcess.fork;
    childProcess.fork = function (modulePath, args, options) {
      const name = modulePath instanceof URL ? fileURLToPath(modulePath) : modulePath;
      if (path.basename(name) !== 'mcp-worker.js') return fork.call(this, modulePath, args, options);
      const reap = fileURLToPath(new URL('./bench-wait-tool.py', import.meta.url));
      const child = fork.call(this, modulePath, args, { ...options, execPath: 'python3',
        execArgv: [reap, process.execPath, ...(options?.execArgv ?? process.execArgv)] });
      // Ordinary MCP requests are untouched. Here the handle's immediate child is the observer.
      // Send a cancellation to the real tool PID and let the observer reap its exit statistics.
      const owner = path.join(osDirectory, child.pid + '.pid');
      child.kill = (signal = 'SIGTERM') => {
        const send = () => {
          if (child.exitCode !== null || child.signalCode !== null) return false;
          if (!existsSync(owner)) { setTimeout(send, 2); return true; }
          try { return process.kill(Number(readFileSync(owner,'utf8')), signal); }
          catch (error) { if (error.code === 'ESRCH') return false; throw error; }
        };
        return send();
      };
      return child;
    };
  }
}
