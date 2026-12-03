// Keep an incomplete observation and continue independent rounds. Any missing evidence fails the run.
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { processMemory } from './bench-interfaces.mjs';

export function observation(measure) {
  const start = performance.now();
  try { return measure(); }
  catch (error) {
    process.exitCode = 1;
    return { incomplete: true, error: error.stack, elapsedMs: performance.now() - start };
  }
}

export function memoryEnvironment(directory) {
  if (!directory) return process.env;
  const osDirectory = mkdtempSync(directory + '-os-');
  return { ...process.env, PIXELBOLT_BENCH_MEMORY_DIR: directory, PIXELBOLT_BENCH_OS_DIR: osDirectory,
    NODE_OPTIONS: [process.env.NODE_OPTIONS, '--import=' + new URL('./bench-resident-trace.mjs', import.meta.url).href].filter(Boolean).join(' ') };
}

export function memoryRecord(directory, coordinator, osDirectory) {
  if (!directory) return {};
  const measured = observation(() => {
    const observed = [];
    if (osDirectory && ['linux','darwin'].includes(process.platform)) {
      for (const file of readdirSync(osDirectory).filter(name => name.endsWith('.wait.json'))) {
        const os = JSON.parse(readFileSync(path.join(osDirectory,file),'utf8'));
        if (os.parent !== coordinator || !(os.peakKB > 0)) throw new Error('incomplete OS peak for tool PID ' + os.pid);
        const recordFile = path.join(directory, os.pid + '.json');
        const sample = JSON.parse(readFileSync(recordFile, 'utf8'));
        if (sample.ppid !== os.wrapper) throw new Error('OS peak belongs to a different parent');
        if (!sample.samples) {
          sample.samples = readFileSync(path.join(osDirectory,os.pid+'.samples'),'utf8').trimEnd().split('\n').map(line => JSON.parse(line));
          sample.samples.push([os.endMs, 0]);
        }
        if (!sample.samples.length) throw new Error('missing RSS samples for tool PID ' + os.pid);
        observed.push({ ...os, ...(sample.peakKB && { selfPeakKB:sample.peakKB }) });
        sample.peakKB = os.peakKB;
        writeFileSync(recordFile,JSON.stringify(sample));
      }
      if (observed.length !== 1) throw new Error('expected one supervised tool exit');
    }
    const memory = processMemory(directory, coordinator);
    if (observed.length) memory.osWait = observed;
    if (memory.processes.length < 2) throw new Error('missing tool process memory record');
    return { memory };
  });
  if (!measured.incomplete) return measured;
  const records = readdirSync(directory).map(file => ({
    file, contents: readFileSync(path.join(directory, file), 'utf8')
  }));
  return { incomplete: true, missingMemory: measured.error, coordinator, records };
}
