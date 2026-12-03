import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
export function processMemory(directory, coordinator) {
  const events = [], processes = [];
  for (const file of readdirSync(directory)) {
    const { pid, ppid, peakKB, samples } = JSON.parse(readFileSync(path.join(directory, file), 'utf8'));
    if (!(peakKB > 0) || !samples?.length) throw new Error('incomplete benchmark memory record for PID ' + pid);
    processes.push({ pid, ppid, peakRssMB: peakKB / 1024 });
    let previous = 0;
    for (const [time, bytes] of samples) {
      events.push([time, bytes - previous]);
      previous = bytes;
    }
    events.push([samples.at(-1)[0], -previous]);
  }
  if (!processes.some(({ pid }) => pid === coordinator)) throw new Error('missing coordinator memory record');
  let current = 0, sampled = 0;
  for (const [, delta] of events.sort((a, b) => a[0] - b[0])) {
    current += delta;
    sampled = Math.max(sampled, current);
  }
  const peaks = processes.map(item => item.peakRssMB);
  return { coordinator, processes, lowerBoundMB: Math.max(...peaks), sampledPeakMB: sampled / 2 ** 20,
    upperBoundMB: peaks.reduce((total, peak) => total + peak, 0) };
}
