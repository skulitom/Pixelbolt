// Read the private Port of Clouds benchmark as data. Never run a drawing
// program supplied by an artist or change the study. Extract the resting ink.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { renderProject } from '../../src/core.js';
import { measureTrail } from '../../src/trace.js';
import { sinDeg } from '../../src/craft.js';

export const chain = ['base', 'early', 'middle', 'fork', 'right'];
export const layer = (f) => f.layers.find((l) => l.name === 'tail');
export const offset = ([x, y], [u, v]) => [x + u, y + v];
export function measure(source) {
  const full = renderProject(source, { stats: true });
  const { samples, report } = measureTrail(full, 'passage', chain, 'body');
  const { report: left } = measureTrail(full, 'passage', [...chain.slice(0, -1), 'left'], 'body');
  const pitch = Object.fromEntries(
    ['left', 'right'].map((key) => {
      const y = source.frames.map((f) => f.points[key][1] - f.points.joint[1]);
      return [
        key,
        {
          min: Math.min(...y),
          max: Math.max(...y),
          below: y.filter((v) => v > 0).length,
          crossings: y.flatMap((v, i) => (v > 0 !== y[(i + y.length - 1) % y.length] > 0 ? [i] : []))
        }
      ];
    })
  );
  let stroke;
  if (source.frames[0].points.neck) {
    const path = ['root', 'neck', 'joint', 'right'];
    const { report } = measureTrail(full, 'passage', path, 'body');
    const through = (sign) => source.frames.flatMap(({ points: p }, i) => {
      const y = (a, b) => sign * (p[b][1] - p[a][1]);
      return y('root', 'neck') > 0 && y('neck', 'joint') > 0 &&
        y('joint', 'left') > 0 && y('joint', 'right') > 0 ? [i] : [];
    });
    stroke = { stalk: report.traces[2].fromPreviousY, up: through(-1), down: through(1) };
  }
  return { full, report: { ...report, left: left.traces.at(-1), pitch, stroke, work: full.work }, samples };
}
export function readPort(folder) {
  const get = (file) => readFileSync(join(folder, file), 'utf8');
  const original = JSON.parse(get('port-of-clouds.json'));
  const untouched = renderProject(original);
  const script = get('paint.mjs'),
    part = script.slice(script.indexOf('function tail('), script.indexOf('function fin('));
  assert.equal(original.frames.length, 72);
  for (const [i, f] of original.frames.entries()) {
    const source = layer(f).ops,
      back = source[40].points,
      fins = source[0].points;
    f.points = {
      body: f.groups.whale,
      joint: offset([266 + Math.round(3 * sinDeg(i * 10 + 290)), 72 + Math.round(16 * sinDeg(i * 10 + 225))], f.groups.whale)
    };
    for (const [i, k] of [1, 3, 5, 11].entries()) f.points[chain[i]] = offset(back[k], f.groups.whale);
    f.points.left = offset(fins[7], f.groups.whale);
    f.points.right = offset(fins[17], f.groups.whale);
  }
  const control = measure(original);
  assert.deepEqual(
    control.report.traces.map((p) => p.y.range),
    [0, 2, 10, 32, 44]
  );
  assert.equal(control.report.work.operations, 16801);
  for (const [i, f] of untouched.frames.entries()) {
    assert.deepEqual(control.full.frames[i].data, f.data);
    assert.equal(control.full.frames[i].duration, f.duration);
  }
  const top = JSON.parse(part.match(/const top=(\[.*\]);/)[1]);
  const paint = { left: [], right: [], tail: [] };
  for (const [, kind, color, raw] of part.matchAll(/^\s*(tip|seam|shape|rim)\('(\w)',(.+)\);/gm)) {
    const value = raw
      .replace('...top.slice(4,-1)', JSON.stringify(top.slice(4, -1)).slice(1, -1))
      .replace('...top', JSON.stringify(top).slice(1, -1));
    const p = value.startsWith('top.slice') ? (value.includes('1,5') ? top.slice(1, 5) : top.slice(4, -1)) : JSON.parse(value);
    const op = kind === 'tip' || kind === 'shape' ? 'polygon' : 'line';
    if (kind === 'shape' || kind === 'rim') paint.tail.push({ op, color, points: p });
    else if (color === 'A') {
      paint.left.push({ op, color, points: p.slice(0, 13).concat([[268, 71]]) });
      paint.right.push({ op, color, points: [[264, 75], ...p.slice(12)] });
    } else paint[p.some(([x]) => x > 272) ? 'right' : 'left'].push({ op, color, points: p });
  }
  const [dots, spots] = [...part.matchAll(/for\(const \[x,y\] of (\[\[.+\]\])\)/g)].map((m) => JSON.parse(m[1]));
  for (const p of dots) paint[p[0] < 264 ? 'left' : 'right'].push({ op: 'pixel', color: 'J', points: [p] });
  for (const [x, y] of spots)
    paint.tail.push({
      op: x % 3 === 0 ? 'line' : 'pixel',
      color: x % 2 ? 'H' : 'J',
      points:
        x % 3 === 0
          ? [
              [x, y],
              [x + 1, y]
            ]
          : [[x, y]]
    });
  const shapes = [
    {
      name: 'left',
      parent: 'tail',
      spine: [
        [264, 72],
        [253, 57],
        [239, 50],
        [222, 41]
      ],
      paint: paint.left,
      points: { left: [222, 41] }
    },
    {
      name: 'right',
      parent: 'tail',
      spine: [
        [264, 72],
        [275, 59],
        [292, 48],
        [304, 31]
      ],
      paint: paint.right,
      points: { right: [304, 31] }
    },
    {
      name: 'tail',
      spine: [
        [179, 100],
        [193, 99],
        [212, 97],
        [232, 94],
        [249, 89],
        [258, 82],
        [264, 72]
      ],
      paint: paint.tail,
      points: { base: top[1], early: top[3], middle: top[5], fork: top[11] }
    }
  ];
  assert.equal(
    shapes.reduce((n, s) => n + s.paint.filter((a) => a.op === 'polygon').length, 0),
    21
  );
  return { original, control, shapes, scriptBytes: Buffer.byteLength(part) };
}
