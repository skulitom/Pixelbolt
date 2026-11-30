// Filling a frame with one colour and repeating a tile 3 × 3 copy whole rows, not pixels (P-190): a 1080p video frame on
// a background is 2,073,600 pixels, and setting them one by one took longer than everything else drawing it. The work is
// counted here, never timed, and the pixels are checked against a copy made the slow way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fillColor, renderProject, tileRepeat } from '../src/core.js';
import { prepareScene, renderScene } from '../src/scene.js';
import { createSequence } from '../src/sequence.js';
import { decodePNG } from '../src/index.js';

// Typed arrays that count the copies asked of them, by how many bytes each one copies.
const counting = Base => class extends Base {
  static copies = 0;
  static get [Symbol.species]() { return Base; }
  set(...args) { this.constructor.copies++; return super.set(...args); }
  copyWithin(...args) { this.constructor.copies++; return super.copyWithin(...args); }
  subarray(...args) { this.constructor.copies++; return super.subarray(...args); }
};

// How many copies a call makes on any typed array, wherever it makes them.
const copiesOf = call => {
  const shared = Object.getPrototypeOf(Uint8Array.prototype), { set } = shared;
  let copies = 0;
  shared.set = function (...args) { copies++; return set.apply(this, args); };
  try { return [call(), copies]; } finally { shared.set = set; }
};

test('fillColor writes every pixel of any size, with one write and the fewest doublings', () => {
  for (const Base of [Uint8Array, Uint8ClampedArray]) for (const pixels of [1, 2, 3, 4, 5, 7, 8, 63, 64, 65, 1000]) for (const color of [[1, 2, 3, 255], [200, 100, 50, 128], [0, 0, 0, 0]]) {
    const Counted = counting(Base), data = new Counted(pixels * 4), expected = new Base(pixels * 4);
    for (let i = 0; i < expected.length; i += 4) expected.set(color, i);
    assert.equal(fillColor(data, color), data);
    assert.deepEqual([...data], [...expected], `${Base.name} of ${pixels} pixels`);
    assert.equal(Counted.copies, 1 + Math.ceil(Math.log2(pixels)), `${pixels} pixels`);
  }
  // A view into a larger buffer is filled, and nothing around it.
  const around = new Uint8ClampedArray(40).fill(9);
  fillColor(around.subarray(8, 28), [1, 2, 3, 4]);
  assert.deepEqual([...around], [...Array(8).fill(9), ...Array(5).fill([1, 2, 3, 4]).flat(), ...Array(12).fill(9)]);
});

test('tileRepeat draws the frame three times each way, reading it a row at a time', () => {
  let seed = 7;
  const next = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 24;
  for (const [width, height] of [[1, 1], [1, 5], [5, 1], [2, 3], [3, 2], [16, 9], [24, 24], [33, 17]]) {
    const pixels = Uint8ClampedArray.from({ length: width * height * 4 }, next), expected = new Uint8ClampedArray(pixels.length * 9);
    for (let y = 0; y < height * 3; y++) for (let x = 0; x < width * 3; x++) for (let c = 0; c < 4; c++) expected[(y * width * 3 + x) * 4 + c] = pixels[((y % height) * width + x % width) * 4 + c];
    assert.deepEqual(tileRepeat(pixels, width, height), expected, `${width}×${height}`);
    const Counted = counting(Uint8ClampedArray);
    assert.deepEqual(tileRepeat(new Counted(pixels), width, height), expected);
    assert.equal(Counted.copies, height * 3, `${width}×${height}`);
    // A frame inside a larger buffer, as a view of one.
    const around = new Uint8ClampedArray(pixels.length + 12);
    around.set(pixels, 8);
    assert.deepEqual(tileRepeat(around.subarray(8, 8 + pixels.length), width, height), expected);
  }
});

test('a recipe, a scene and a video frame on a background start from it, whatever their size', () => {
  for (const [width, height] of [[1, 1], [3, 1], [1, 7], [17, 5]]) {
    for (const [color, rgba] of [['#102030', [16, 32, 48, 255]], ['#10203080', [16, 32, 48, 128]]]) {
      const { frames } = renderProject({ version: 1, name: 'sky', width, height, background: 'k', palette: { k: color }, frames: [{ name: 'a', duration: 100, ops: [] }, { name: 'b', duration: 100, ops: [] }] });
      for (const frame of frames) assert.deepEqual([...frame.data], Array(width * height).fill(rgba).flat());
    }
    const scene = renderScene(prepareScene({ format: 'pixelforge-scene', version: 1, name: 'sky', width, height, duration: 1000, background: '#102030', assets: {}, instances: [] }), { time: 0 });
    assert.deepEqual([...scene.data], Array(width * height).fill([16, 32, 48, 255]).flat());
  }
  const dot = renderProject({ version: 1, name: 'dot', width: 1, height: 1, palette: { r: '#ff0000' }, frames: [{ name: 'a', duration: 100, ops: [{ op: 'pixel', x: 0, y: 0, color: 'r' }] }], animations: { a: { frames: ['a'] } } });
  const { files } = createSequence(dot, { fps: 10, size: '5x3', scale: 1, background: '#102030' });
  const image = decodePNG(files.get('dot-a_0001.png'));
  assert.deepEqual([...image.data], Array.from({ length: 15 }, (_, i) => (i === 7 ? [255, 0, 0, 255] : [16, 32, 48, 255])).flat());
  // Not a pixel at a time: a 128 × 128 picture has 16,384 of them, and each takes fewer than two copies a row.
  const sky = { version: 1, name: 'sky', width: 128, height: 128, background: 'k', palette: { k: '#102030' }, frames: [{ name: 'a', duration: 100, ops: [] }] };
  const yard = prepareScene({ format: 'pixelforge-scene', version: 1, name: 'sky', width: 128, height: 128, duration: 1000, background: '#102030', assets: {}, instances: [] });
  for (const [what, call] of Object.entries({ recipe: () => renderProject(sky), scene: () => renderScene(yard, { time: 0 }), sequence: () => createSequence(dot, { fps: 10, size: '128x128', scale: 1, background: '#102030' }) })) {
    const [, copies] = copiesOf(call);
    assert.ok(copies < 256, `${what}: ${copies} copies`);
  }
});
