// Test the published entry point as well as the local module used from a checkout.
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { sprite } from '../src/draw.js';
import { helpText } from '../src/help.js';
import drawFile, { sprite as installed, still, gif, apng, preset, sheet, printNotes } from 'pixelbolt/draw';
import { decodePNG } from '../src/import.js';
import { encodePNG, compactPNG, encodeAPNG } from '../src/png.js';
import { decodeGIF } from './fixtures/decode-gif.js';

async function folder(t) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-draw-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}
const picture = async (dir, file) => decodePNG(await readFile(path.join(dir, file)));
const pixel = ({ width, data }, x, y) => Buffer.from(data.subarray((y * width + x) * 4, (y * width + x + 1) * 4)).toString('hex');

test('a list of dots is identical to individual dabs in order, including overlaps and clipping', async t => {
  const dir = await folder(t);
  const xy = [-2,2, 1.3,2.1, 1,2, 3,6, 4,4.5, 12,4, 2,-1, 5.5,2];
  for (const name of ['many', 'one']) {
    await still(path.join(dir, name + '.png'), 10, 8, ({ dot, ink, layer, cut }) => {
      ink({ glaze: '#317fc980' });
      layer(1, 1, null, () => {
        if (name === 'many') dot('glaze', ...xy);
        else for (let i = 0; i < xy.length; i += 2) dot('glaze', xy[i], xy[i + 1]);
      });
      dot('gold6', 2, 7, 8, 1, 9, 4);
      cut(() => dot('#fff', 5, 6, 8, 1));
    });
  }
  const image = await picture(dir, 'many.png');
  assert.deepEqual(image.data, (await picture(dir, 'one.png')).data);
  assert.equal(pixel(image, 2, 3), '317fc9c0');
  assert.equal(pixel(image, 2, 7), 'fffbd8ff');
  assert.equal(pixel(image, 3, 3), '00000000');
  assert.equal(pixel(image, 5, 6), '00000000');
  assert.equal(pixel(image, 8, 1), '00000000');
});

test('catching an invalid dot list leaves the group untouched', async t => {
  const dir = await folder(t);
  await still(path.join(dir, 'dots.png'), 8, 8, p => {
    assert.throws(() => p.dot('gold', 1, 1, 2), /dot.*pairs/);
    for (const bad of [null, '1', Infinity, NaN, 16385]) {
      assert.throws(() => p.dot('gold', 1, 1, 3, 3, 4, bad), /coordinate/);
    }
    assert.ok(p.data.every(v => v === 0));
    p.dot('gold', 4, 4);
  });
});

test('Sketch in CLI and MCP help draws a two-pose smile with one clear pixel around both poses', async t => {
  const dir = await folder(t), cwd = new URL('../', import.meta.url);
  const guide = execFileSync(process.execPath, ['bin/pixelbolt.js', 'help', 'craft', 'Sketch'], { cwd, encoding: 'utf8' });
  assert.equal(guide.replaceAll('\r\n', '\n'), await helpText('craft', 'Sketch', 'mcp'));
  assert.ok(Buffer.byteLength(guide) < 670);
  const script = guide.split('```js\n')[1].split('```')[0].replace("'game'", 'process.argv[1]');
  assert.equal(execFileSync(process.execPath, ['--input-type=module', '-e', script, dir], { cwd, encoding: 'utf8' }).trim(), '[]');
  const frames = await Promise.all([0, 1].map(i => picture(dir, 'frames/idle-' + i + '.png')));
  for (const frame of frames) {
    assert.deepEqual([frame.width, frame.height], [16, 16]);
    for (let x = 0; x < 16; x++) for (const y of [0, 15]) {
      assert.equal(pixel(frame, x, y), '00000000');
      assert.equal(pixel(frame, y, x), '00000000');
    }
  }
  assert.equal(pixel(frames[0], 5, 6), '221144ff');
  assert.notEqual(pixel(frames[1], 5, 7), '221144ff');
  assert.equal(pixel(frames[1], 5, 8), '221144ff');
  const gif = decodeGIF(await readFile(path.join(dir, 'gifs/idle.gif')));
  assert.deepEqual([gif.width, gif.height, gif.loop], [64, 64, 0]);
  assert.deepEqual(gif.frames.map(f => f.delay), [760, 100]);
  const atlas = JSON.parse(await readFile(path.join(dir, 'orb.atlas.json')));
  assert.equal(atlas.animations.idle.duration, 860);
});

test('the short example draws the timed poses, game sheet and review sheet in one run', async t => {
  assert.equal(installed, sprite);
  const dir = await folder(t);
  const guide = await readFile(new URL('../docs/agent-craft.md', import.meta.url), 'utf8');
  const example = guide.replaceAll('\r\n', '\n').split('\n## Drawing in Node\n')[1].split('\n## ')[0];
  assert.match(example, /import \{ sprite \} from 'pixelbolt\/draw'/);
  const script = example.split('```js\n')[1].split('```')[0].replace("'game'", 'process.argv[1]');
  const reply = execFileSync(process.execPath, ['--input-type=module', '-e', script + '\nconsole.log(JSON.stringify(r.animations))', dir], {
    cwd: new URL('../', import.meta.url), encoding: 'utf8'
  });
  assert.deepEqual(JSON.parse(reply.trim().split('\n').at(-1)), { idle: { frames: 4, duration: 870, loop: true } });
  const gif = decodeGIF(await readFile(path.join(dir, 'gifs/idle.gif')));
  assert.deepEqual([gif.width, gif.height, gif.loop], [128, 128, 0]);
  assert.deepEqual(gif.frames.map(f => f.delay), [420,180,90,180]);
  const first = await picture(dir, 'frames/idle-0.png'), blink = await picture(dir, 'frames/idle-2.png');
  assert.equal(pixel(first, 9, 14), 'fbd8ffff');
  assert.equal(pixel(blink, 9, 14), 'b17cffff');
  assert.equal(pixel(blink, 9, 15), '1c163aff');
  assert.equal(pixel(first, 14, 6), '1c163aff');
  assert.equal(pixel(await picture(dir, 'frames/idle-1.png'), 14, 4), '1c163aff');
  assert.equal(pixel(first, 13, 20), '6433b0ff');
  assert.ok((await picture(dir, 'look.png')).width > (await picture(dir, 'wisp.png')).width);
  const atlas = JSON.parse(await readFile(path.join(dir, 'wisp.atlas.json')));
  assert.equal(atlas.animations.idle.duration, 870);
  assert.match(await readFile(path.join(dir, 'wisp.tres'), 'utf8'), /wisp\.png/);
  await assert.rejects(sprite(dir, 'wisp', 32, 32, { idle: 90 }, p => p.dot('#eee', 0, 0)), /already exists/i);
  assert.deepEqual(await picture(dir, 'frames/idle-0.png'), first);
});

test('seal fills every trapped pocket of a silhouette and cut can reopen a window', async t => {
  const dir = await folder(t);
  await still(path.join(dir, 'lock.png'), 24, 18, p => {
    const border = () => p.line('snow6', 1, 2, 2, 18, 2, 18, 12, 2, 12, 2, 2);
    p.layer(1, 1, null, () => {
      p.seal('navy0', () => {
        border();
        p.line('snow6', 1, 8, 2, 8, 12);
        p.dot('ff000080', 5, 7);
      });
      p.cut(() => p.box('#fff', 12, 5, 4, 5));
    });
  });
  const image = await picture(dir, 'lock.png');
  for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
    const i = x - 1, j = y - 1, outside = Math.max(0, 2 - i, i - 18) + Math.max(0, 2 - j, j - 12);
    const clear = outside > 1 || (i >= 12 && i <= 15 && j >= 5 && j <= 9);
    const original = !outside && (i === 2 || i === 8 || i === 18 || j === 2 || j === 12);
    assert.equal(pixel(image, x, y), clear ? '00000000' : original ? 'ffffffff'
      : i === 5 && j === 7 ? 'ff000080' : '0b0620ff', x + ',' + y);
  }
});

test('only paths through clear neighbours to the edge count, even on top of other marks', async t => {
  const dir = await folder(t);
  // The parent draws a lid over both openings. Only the second U has its own
  // lid. Its contour meets both neighbours diagonally, blocking a four-way exit.
  const render = (p, closed) => {
    p.line('ruby', 1, 2, 2, 10, 2);
    p.seal('fedcba80', () => {
      p.line('ice', 1, 2, 2, 2, 10, 10, 10, 10, 2);
      if (closed) p.dot('ice', 4, 2, 7, 1);
    });
  };
  for (const closed of [true, false]) {
    await still(path.join(dir, closed + '.png'), 13, 13, p => render(p, closed));
    const img = await picture(dir, closed + '.png');
    assert.equal(pixel(img, 6, 7), closed ? 'fedcba80' : '00000000');
    assert.equal(pixel(img, 6, 0), '00000000');
    assert.equal(pixel(img, 1, 7), 'fedcba80');
  }
});

test('seal respects group offsets and restores its parent after a failed or empty drawing', async t => {
  const dir = await folder(t);
  await still(path.join(dir, 'test.png'), 17, 13, p => {
    assert.throws(() => p.seal('coal', null), /seal.*function/);
    assert.throws(() => p.seal('coal', async () => p.dot('#fff', 2, 2)), /seal.*synchronously/);
    assert.throws(() => p.seal('coal', () => { throw new Error('cancel'); }), /cancel/);
    p.seal('coal', () => {});
    p.seal('coal', () => p.dot('gold', -1, -1));
    assert.ok(p.data.every(v => !v));
    p.layer(2, 1, null, () => p.mirror(6, () => p.seal('coal0', () => p.box('wood', 0, 3, 2, 4))));
  });
  const img = await picture(dir, 'test.png');
  for (let x = 0; x <= 8; x++) for (let y = 0; y < 13; y++) {
    assert.equal(pixel(img, x, y), pixel(img, 16 - x, y));
  }
  assert.equal(pixel(img, 1, 5), '000000ff');
  assert.equal(pixel(img, 5, 6), '00000000');
});

test('a rim lights the outside of a group and the inside of a hole without touching its paint', async t => {
  const dir = await folder(t);
  await still(path.join(dir, 'rim.png'), 24, 22, p => {
    p.layer(2, 1, null, () => p.rim('gold', () => {
      p.box('42759d80', 3, 3, 14, 13);
      p.cut(() => p.box('#fff', 6, 6, 7, 7));
      p.dot('#f0c', 9, 9);
    }));
  });
  const img = await picture(dir, 'rim.png'), at = (x, y) => pixel(img, x + 2, y + 1);
  assert.equal(at(8, 0), '00000000');
  assert.equal(at(8, 1), '571435ff'); // outer line
  assert.equal(at(8, 2), 'ffe178ff'); // top of the face
  assert.equal(at(8, 3), '42759d80');
  assert.equal(at(2, 9), 'ffc940ff');
  assert.equal(at(17, 9), 'f68c22ff');
  assert.equal(at(8, 16), 'c45522ff');
  assert.equal(at(9, 6), 'c45522ff'); // underside of the same strip
  assert.equal(at(9, 7), '571435ff');
  assert.equal(at(9, 9), 'ff00ccff');
  assert.equal(at(9, 12), 'ffe178ff');
  assert.equal(at(9, 13), '42759d80');
});

test('rims share the layer footprint across clipping and can use three custom inks', async t => {
  const dir = await folder(t);
  await still(path.join(dir, 'clipped.png'), 13, 11, p => {
    p.ink('klh', '#1378 #08f8 #efa8');
    const block = () => p.box('white', -2, 3, 7, 5);
    p.ink({ white: '#fff' });
    assert.throws(() => p.rim('gold0', block), /rim/);
    assert.throws(() => p.rim('gold', async () => p.dot('#000', 10, 4)), /rim.*synchronously/);
    p.rim('klh', block);
    p.rim('gold', () => {});
    p.dot('#fff', 10, 9);
  });
  const img = await picture(dir, 'clipped.png');
  assert.equal(pixel(img, 2, 1), '11337788');
  assert.equal(pixel(img, 2, 2), 'eeffaa88');
  assert.equal(pixel(img, 2, 3), 'ffffffff');
  assert.equal(pixel(img, 5, 4), '0088ff88');
  assert.equal(pixel(img, 2, 8), '11337788');
  assert.equal(pixel(img, 10, 9), 'ffffffff');
  for (let y = 0; y < img.height; y++) assert.equal(pixel(img, 12, y), '00000000');
});

test('a layer outlines the union once, restores its local origin and clips without row wrap', async t => {
  const dir = await folder(t);
  const { animations } = await sprite(dir, 'pin', 8, 8, { icon: 80 }, ({ stamp, dot, box, layer, ink }) => {
    ink({ a: '123456', b: '#fff' });
    layer(1, 1, '#000', () => {
      box('b', -1, 2, 3, 2);
      layer(2, 2, null, () => stamp(0, 0, ['a.a', 'baa']));
      dot('a', 0, 3);
    });
    dot('a', 6.75, .2);
  });
  assert.deepEqual(animations, {});
  const im = await picture(dir, 'frames/icon-0.png');
  assert.equal(pixel(im, 7, 2), '00000000');
  assert.equal(pixel(im, 2, 3), 'ffffffff');
  assert.equal(pixel(im, 3, 3), '123456ff');
  assert.equal(pixel(im, 4, 3), '000000ff');
  assert.equal(pixel(im, 1, 4), '123456ff');
  assert.equal(pixel(im, 7, 0), '123456ff');
});

test('glows fade in bands, strokes do not darken at joints and the shaded crop keeps its tones', async t => {
  const dir = await folder(t), poses = [];
  const result = await sprite(dir, 'star', 16, 16, { flash: { ms: [50,80], loop: false }, rest: 100 }, async (p, i, key) => {
    poses.push([key, i]);
    if (key === 'rest') return p.dot('ffffff', 12, 12);
    await Promise.resolve();
    p.layer(-i * 4, -i * 4, null, () => {
      p.poly(['#246','#458','#ace'], 1,1, 12,1, 12,11, 1,11);
    });
    p.glow('#f00', 13, 13, 2, 1);
    p.line('#fff8', 1, 0,15, 4,15, 4,13);
  });
  assert.deepEqual(poses, [['flash',0],['flash',1],['rest',0]]);
  assert.deepEqual(result.animations, { flash: { frames: 2, duration: 130, loop: false } });
  assert.match(result.notes.join(), /partly transparent/);
  const a = await picture(dir, 'frames/flash-0.png'), b = await picture(dir, 'frames/flash-1.png');
  for (let y=0; y<8; y++) for (let x=0; x<9; x++) assert.equal(pixel(a,x+4,y+4), pixel(b,x,y));
  assert.equal(pixel(a, 4, 15), 'ffffff88');
  assert.equal(pixel(a, 13, 13), 'ff0000ff');
  assert.equal(pixel(a, 14, 13), 'ff000080');
  assert.equal(pixel(a, 15, 13), '00000000');
  assert.equal(pixel(await picture(dir, 'frames/rest-0.png'), 4, 15), '00000000');
});

test('malformed drawings and timing cannot publish part of a job', async t => {
  const dir = await folder(t);
  const run = (draw, timing = { idle: [90,100] }, opts) => sprite(dir, 'hero', 8, 8, timing, draw, opts);
  await assert.rejects(run(p => p.ink('ab','123456')), /one per key/);
  await assert.rejects(run(p => p.ink('aa','123456 234567')), /different/);
  await assert.rejects(run(p => p.ink('a.','123456 234567')), /dots/);
  await assert.rejects(run(p => p.layer(0,0,Array(256).fill('#fff'),()=>{})), /contour bands/);
  await assert.rejects(run(p => p.mirror(0,async () => {})), /synchronously/);
  await assert.rejects(run(p => p.line(['#222','#777'],2,1,1,1,2)), /shadow/);
  await assert.rejects(run(p => p.line('#fff',[3],1,1,1,2)), /one width/);
  await assert.rejects(run(p => p.line('#fff',[1,0],1,1,1,2)), /line.width/);
  await assert.rejects(run(p => p.dot('missing', 3, 3)), /unknown color/);
  await assert.rejects(run(p => p.poly('#fff', 1,2,3,4)), /three or more/);
  await assert.rejects(run(p => p.box(['#fff'], 1,2,3,4)), /shadow/);
  await assert.rejects(run(p => p.line('#fff', 2, 1,0,NaN,2)), /coordinate/);
  await assert.rejects(run(p => p.oval('#fff', 1,2,-1)), /radii/);
  await assert.rejects(run(p => p.glow('#fff', 1,2,3,2)), /strength/);
  await assert.rejects(run(p => p.layer(1,2,null,async () => {})), /synchronously/);
  await assert.rejects(run(p => p.layer(0,0,null,async () => { throw Error('late error'); })), /synchronously/);
  await assert.rejects(run(() => assert.fail('must reject before drawing'), { Walk: 90, walk: 90 }), /unique ignoring case: Walk and walk/);
  await assert.rejects(run(() => {}, { idle: [] }), /1 to 256/);
  await assert.rejects(run(() => {}, { idle: [80,0] }), /idle\[1\]/);
  await assert.rejects(run(() => {}, { idle: [90] }, { force: true }), /options.force/);
  await assert.rejects(run((p,i) => { if (i) throw Error('interrupted'); }), /interrupted/);
  assert.deepEqual(await readdir(dir), []);
});

test('compact ink, mirrored stamps and contour bands work in local coordinates', async t => {
  const dir = await folder(t);
  let calls = 0;
  await sprite(dir, 'mask', 16, 12, { icon: 80 }, ({ ink, layer, mirror, dot, stamp }) => {
    ink('kac', '123456  #fff\n 00aa7780');
    layer(2, 1, null, () => {
      mirror(4.5, () => {
        calls++;
        layer(0, 0, ['k', 'c'], () => stamp(2, 3, 'aa .c'));
      });
      mirror(4, () => { dot('c', 4, 8); dot('k', 3, 8); dot('a', 5, 8); });
    });
  });
  const im = await picture(dir, 'frames/icon-0.png');
  assert.equal(calls, 1);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 14; x++) assert.equal(pixel(im,x,y), pixel(im,13-x,y));
  assert.equal(pixel(im,4,4), 'ffffffff');
  assert.equal(pixel(im,3,4), '123456ff');
  assert.equal(pixel(im,2,4), '00aa7780');
  assert.equal(pixel(im,1,4), '00000000');
  assert.equal(pixel(im,5,5), '00aa7780');
  assert.equal(pixel(im,5,9), '123456ff');
  assert.equal(pixel(im,6,9), '00aa7780');
  assert.equal(pixel(im,7,9), '123456ff');
});

test('a tapered stroke interpolates between widths in either direction without darkening', async t => {
  const dir = await folder(t);
  await sprite(dir, 'ribbon', 17, 14, { arc: [60,60] }, ({ line }, i) => {
    if (i) line('ffaa4480', [1,5,1], 14,10, 8,4, 2,4);
    else line('ffaa4480', [1,5,1], 2,4, 8,4, 14,10);
    line('ffffff', [3,1], 2,11, 2,11);
  });
  const a = await picture(dir,'frames/arc-0.png'), b = await picture(dir,'frames/arc-1.png');
  assert.deepEqual(a,b);
  assert.equal(pixel(a,2,4), 'ffaa4480');
  assert.equal(pixel(a,2,3), '00000000');
  assert.equal(pixel(a,5,3), 'ffaa4480');
  assert.equal(pixel(a,8,2), 'ffaa4480');
  assert.equal(pixel(a,8,4), 'ffaa4480');
  assert.equal(pixel(a,1,11), 'ffffffff');
});

test('a glow can keep a patterned edge in the GIF while staying soft in the PNG', async t => {
  const dir = await folder(t);
  const result = await sprite(dir, 'light', 16, 16, { pulse:[80,80] }, ({ glow }) => glow('#fff', 8, 8, 7, .4), { dither:true, scale:1 });
  assert.match(result.notes.join(), /ordered dithering/);
  const gif = decodeGIF(await readFile(path.join(dir, 'gifs/pulse.gif')));
  assert.deepEqual(gif.frames[0].pixels, gif.frames[1].pixels);
  assert.ok(gif.frames[0].pixels.includes('ffffff') && gif.frames[0].pixels.includes('clear'));
  const original = await picture(dir, 'frames/pulse-0.png');
  assert.ok(original.data[4 * (8 * 16 + 8) + 3] < 128);
});

test('an opt-in margin rescues a contour and shifts every clip together without replaying the drawing', async t => {
  const dir = await folder(t);
  let calls = 0;
  const result = await sprite(dir,'pin',12,10,{ move:[70,80], hold:90 }, ({ dot, layer }, i, key) => {
    calls++;
    if (key === 'hold') dot('aaffbb80', 8, 3);
    else layer(0, 0, '#123', () => dot('#fff', i, 8 - i));
  }, { margin: 1 });
  assert.equal(calls, 3);
  assert.match(result.notes.join(), /every frame by \[2,-1\]/);
  const first = await picture(dir,'frames/move-0.png'), last = await picture(dir,'frames/hold-0.png');
  assert.deepEqual([first.width,first.height],[12,10]);
  assert.equal(pixel(first,1,7),'112233ff');
  assert.equal(pixel(first,2,7),'ffffffff');
  assert.equal(pixel(first,2,8),'112233ff');
  assert.equal(pixel(await picture(dir,'frames/move-1.png'),3,6),'ffffffff');
  assert.equal(pixel(last,10,2),'aaffbb80');
});

test('a margin does not shrink or split a set that cannot fit, including marks past the guard', async t => {
  const dir = await folder(t);
  for (const [name, end] of [['full',7], ['outside',9]]) {
    const result = await sprite(path.join(dir,name),name,8,8,{ arc:[80,90] },
      ({ dot },i) => dot('ffddee', i ? end : 0, 3), { margin:1 });
    assert.match(result.notes[0], end === 7 ? /Reduce the drawing/ : /closer to the canvas/);
    assert.equal(pixel(await picture(path.join(dir,name),'frames/arc-0.png'),0,3),'ffddeeff');
  }
  await assert.rejects(sprite(dir,'bad',8,8,{ icon:80 },() => {},{ margin:4 }), /margin/);
});

test('an empty frame and a shift wider than the captured margin retain clean sides', async t => {
  const dir = await folder(t);
  await sprite(dir,'shift',12,12,{ arc:[80,90] },({ dot, mirror },i)=>{
    if (i) mirror(1.5, () => dot('ffaa22', -2, 13));
  },{margin:2});
  const first=await picture(dir,'frames/arc-0.png'), last=await picture(dir,'frames/arc-1.png');
  assert.ok(!first.data.some(Boolean));
  assert.equal(pixel(last,2,9),'ffaa22ff');
  assert.equal(pixel(last,9,9),'ffaa22ff');
  assert.equal(last.data.filter((v,i)=>i%4===3 && v).length,2);
});

test('a full bleed effect keeps its native crop and GIF notes if the margin would not fit', async t => {
  const dir = await folder(t);
  const paint = ({ box, oval }, i) => {
    box('17223380', -1, -1, 11, 11);
    oval('#f85', 8 - i, 4, 3, 3);
  };
  const render = (name, margin) => sprite(path.join(dir,name),name,9,9,{ pulse:[80,80] },paint,{ margin, dither:true });
  const plain = await render('plain',0), guarded = await render('guarded',1);
  assert.match(guarded.notes[0], /Kept the original position/);
  assert.deepEqual(guarded.notes.slice(1), plain.notes);
  for (const file of ['frames/pulse-0.png','frames/pulse-1.png','gifs/pulse.gif']) {
    assert.deepEqual(await readFile(path.join(dir,'plain',file)), await readFile(path.join(dir,'guarded',file)));
  }
});

test('one rounded stroke has continuous bands across a joint and blends only once', async t => {
  const dir = await folder(t);
  await sprite(dir, 'wand', 17,15,{ icon:80 }, ({ line }) => {
    line(['#3368','#5598','#bbf8'], 7, 4,7, 10,7, 12,7, 4,7);
  });
  const im = await picture(dir, 'frames/icon-0.png');
  for (let x = 4; x <= 11; x++) {
    assert.equal(pixel(im,x,4), 'bbbbff88');
    assert.equal(pixel(im,x,7), '55559988');
    assert.equal(pixel(im,x,10), '33336688');
  }
});

test('shading respects the flat silhouette, clipping, reversal and even widths in local coordinates', async t => {
  const dir = await folder(t);
  await sprite(dir, 'tail', 24,21,{ turn:[80,80,80,80] }, ({ line, layer }, i) => {
    const c = i === 3 ? '#fed' : ['#345','#78a','#def'];
    layer(i === 2 ? -7 : 0, i === 2 ? -6 : 0, null, () => {
      if (i === 1) line(c,[2,8,5,3], 21,12, 15,6, 5,15, 3,8);
      else line(c,[3,5,8,2], 3,8, 5,15, 15,6, 21,12);
      line(['#345','#78a','#def'],3,-11,5,-4,8);
    });
  });
  const [a,b,c,d] = await Promise.all([0,1,2,3].map(i => picture(dir, `frames/turn-${i}.png`)));
  assert.deepEqual(a, b);
  assert.deepEqual(a.data.filter((_,i) => i%4===3), d.data.filter((_,i) => i%4===3));
  for (let y = 0; y < 15; y++) for (let x = 0; x < 17; x++) assert.equal(pixel(a,x+7,y+6), pixel(c,x,y));
});

test('clip locks the existing alpha and cut erases by the coverage of the mask', async t => {
  const dir = await folder(t);
  await sprite(dir, 'drop', 9, 6, { glass: 80 }, ({ box, clip, cut, dot, line }) => {
    box('0000ff80', 1, 1, 6, 3);
    clip(() => {
      line('ff000080', 1, 0, 1, 8, 1, 0, 1);
      box('#fff', 3, 2, 5, 2);
    });
    cut(() => {
      dot('12345680', 1, 3);
      dot('#fff', 2, 3);
      dot('#0000', 3, 3);
    });
  });
  const first = await picture(dir, 'frames/glass-0.png');
  assert.equal(pixel(first, 0, 1), '00000000');
  assert.equal(pixel(first, 1, 1), '80007f80');
  assert.equal(pixel(first, 2, 2), '0000ff80');
  assert.equal(pixel(first, 3, 2), 'ffffff80');
  assert.equal(pixel(first, 7, 2), '00000000');
  assert.equal(pixel(first, 1, 3), '0000ff40');
  assert.equal(pixel(first, 2, 3), '00000000');
  assert.equal(pixel(first, 3, 3), 'ffffff80');
});

test('a clipped glint moves inside the silhouette and a cut receives an inner contour', async t => {
  const dir = await folder(t);
  await sprite(dir, 'jewel', 16, 12, { turn: [90, 100] }, ({ layer, oval, clip, cut, box, mirror, dot }, i) => {
    box('113355', 0, 0, 16, 12);
    layer(7, 5, '#000', () => {
      oval('#469', 0, 0, 5, 4);
      clip(() => box('#fc3', -8, -2 + i, 18, 1));
      cut(() => mirror(0, () => dot('#fff', -2, 1)));
    });
  });
  const a = await picture(dir, 'frames/turn-0.png'), b = await picture(dir, 'frames/turn-1.png');
  assert.equal(pixel(a, 7, 3), 'ffcc33ff');
  assert.equal(pixel(a, 7, 4), '446699ff');
  assert.equal(pixel(b, 7, 3), '446699ff');
  assert.equal(pixel(b, 7, 4), 'ffcc33ff');
  for (const frame of [a, b]) {
    assert.equal(pixel(frame, 0, 3), '113355ff');
    assert.equal(pixel(frame, 1, 5), '000000ff');
    for (const x of [5, 9]) assert.equal(pixel(frame, x, 6), '000000ff');
  }
});

test('a mask can reveal earlier paint but never erase it, and a failed mask discards its marks', async t => {
  const dir = await folder(t);
  await sprite(dir, 'hole', 6, 6, { idle: 90 }, ({ clip, cut, box, layer, dot }) => {
    box('#abc', 0, 0, 6, 6);
    layer(1, 1, null, () => {
      clip(() => box('#ccc', 0, 0, 5, 5));
      box('#def', 0, 0, 2, 2);
      cut(() => dot('#000', 1, 1));
      assert.throws(() => clip(() => { dot('#f00', 0, 0); throw new Error('cancel'); }), /cancel/);
      assert.throws(() => cut(async () => dot('#f00', 0, 0)), /synchronously/);
      dot('#123', 0, 1);
    });
  });
  const frame = await picture(dir, 'frames/idle-0.png');
  assert.equal(pixel(frame, 1, 1), 'ddeeffff');
  assert.equal(pixel(frame, 1, 2), '112233ff');
  assert.equal(pixel(frame, 2, 2), 'aabbccff');
  assert.equal(pixel(frame, 3, 3), 'aabbccff');
});

test('arcs follow an oval from the inside, with one continuous pixel across diagonal steps', async t => {
  const dir = await folder(t), w = 36, h = 35, times = { sample: Array(3).fill(100) };
  const tones = ['#9278', '#17a8', '#eb98'];
  await sprite(dir, 'brass', w, h, times, ({ oval, arc }, i) => {
    if (i === 0) oval(tones, 18, 17, 15);
    else arc(tones, 18, 17, 15, i);
  });
  const [disk, rim, band] = await Promise.all([0, 1, 2].map(i => picture(dir, 'frames/sample-' + i + '.png')));
  const clear = '00000000';
  for (const [width, image] of [[1, rim], [2, band]]) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const original = pixel(disk, x, y);
      const near = original !== clear && [[width,0],[-width,0],[0,width],[0,-width]]
        .some(([a,b]) => pixel(disk, x + a, y + b) === clear);
      assert.equal(pixel(image, x, y), near ? original : clear, [width, x, y].join(','));
      if (width !== 1 || !near) continue;
      // Exactly two neighbours on the rim. A doubled corner would have at least three.
      let neighbours = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((dx || dy) && pixel(rim, x + dx, y + dy) !== clear) neighbours++;
      }
      assert.equal(neighbours, 2);
    }
  }
});

test('arcs sweep clockwise, keep both end rays, and cross zero in local coordinates', async t => {
  const dir = await folder(t);
  await sprite(dir, 'time', 17, 17, { sweep: [80, 80, 80, 80, 80, 80] }, ({ layer, arc, polar, dot }, i) => {
    layer(8, 8, null, () => {
      const [a,b] = [[315,45], [45,315], [-45,45], [15,15], [555,195], [0,360]][i];
      arc('#f008', 0, 0, 7, 2, a, b);
      for (let j = 0; j < 4; j++) dot('#fff', ...polar(0, 0, 3, 90 * j));
    });
  });
  const frames = await Promise.all(Array.from({ length: 6 }, (_, i) => picture(dir, 'frames/sweep-' + i + '.png')));
  assert.deepEqual(frames[0], frames[2]);
  assert.deepEqual(frames[4], frames[5]);
  for (let y = 0; y < 17; y++) for (let x = 0; x < 17; x++) {
    const full = pixel(frames[5], x, y), blank = pixel(frames[3], x, y);
    const dx = x - 8, dy = y - 8;
    const dot = Math.abs(dx) + Math.abs(dy) === 3 && (!dx || !dy);
    assert.equal(blank, dot ? 'ffffffff' : '00000000');
    assert.equal(pixel(frames[0], x, y), dx >= Math.abs(dy) ? full : blank);
    assert.equal(pixel(frames[1], x, y), dx <= Math.abs(dy) ? full : blank);
  }
  assert.equal(pixel(frames[0], 13, 13), 'ff000088');
  assert.equal(pixel(frames[0], 13, 3), 'ff000088');
  assert.equal(pixel(frames[0], 15, 8), 'ff000088');
  assert.equal(pixel(frames[1], 8, 15), 'ff000088');
});

test('turn keeps one pivot and angle for a whole path, including half-pixel ties', async t => {
  const dir = await folder(t);
  await still(path.join(dir, 'turn.png'), 14, 14, ({ turn, dot, line, poly, layer }) => {
    const right = turn(1.25, 2.5, 450);
    assert.deepEqual(right(-3), [1.25, -.5]);
    assert.deepEqual(right(0, 0, 2, -3, -.5, .25), [1.25, 2.5, 4.25, 4.5, 1, 2]);
    assert.deepEqual(turn(2, 5, -90)(3, -1), [1, 2]);
    for (const angle of [45, 135, 225, 315]) {
      const p = turn(5.5, 4.5, angle);
      for (const d of [-16384, -6.5, 23, 16384]) {
        const [x, y] = p(d, d), [a, b] = p(d, -d);
        assert.deepEqual(angle % 180 === 45 ? [x, b] : [a, y], [5.5, 4.5]);
      }
    }
    assert.equal(turn(0, 0, 30)(3)[1], 1.5);
    assert.equal(turn(0, 0, -120)(7)[0], -3.5);
    const pivot = turn(5.5, 5.5, 45);
    layer(1, -1, null, () => dot('#fff', ...pivot(4, 4)));
    const blade = turn(5, 3, 90);
    poly('#e33', ...blade(0, -2, 4, 0, 0, 2));
    line('#03c', 1, ...blade(0, 0, 4, 0));
    assert.throws(() => right(), /turn/);
    assert.throws(() => right(1, 2, 3), /turn/);
    assert.throws(() => right(1, 2, 3, Infinity), /coordinate/);
    assert.throws(() => turn('1', 2, 3), /turn.x/);
    assert.throws(() => turn(0, -16385, 0), /turn.y/);
    assert.throws(() => turn(2, 3, NaN), /angle/);
  });
  const im = await picture(dir, 'turn.png');
  assert.equal(pixel(im, 7, 10), 'ffffffff');
  assert.equal(pixel(im, 5, 7), '0033ccff');
  assert.equal(pixel(im, 6, 3), 'ee3333ff');
});

test('rotate takes existing canvas points and keeps the pivot fixed', async t => {
  const dir = await folder(t);
  await still(path.join(dir, 'tilt.png'), 46, 46, ({ rotate, turn, line, poly }) => {
    const tilt = rotate(12, 15, 90);
    assert.deepEqual(tilt(12, 5, 12, 15, 12, 26), [22, 15, 12, 15, 1, 15]);
    assert.deepEqual(rotate(6.5, 7.5, -90)(7, 8), [7, 7]);
    assert.deepEqual(rotate(16384, -16384, 720)(.1, -.3), [.1, -.3]);
    for (const a of [-375, 0, 30, 45, 90, 120, 180, 240, 300, 375]) {
      const place = rotate(22, 22, a);
      assert.deepEqual(place(22, 22), [22, 22]);
      assert.deepEqual(place(34, 22, 31, 35, 38, 24, 36, 14), turn(22, 22, a)(12, 0, 9, 13, 16, 2, 14, -8));
    }
    line('#ec0', 1, ...tilt(12, 5, 12, 26));
    poly('#f70', ...rotate(22, 22, 180)(32, 22, 36, 26, 36, 18));
    assert.throws(() => tilt(), /rotate/);
    assert.throws(() => tilt(5), /rotate/);
    assert.throws(() => tilt(2, 3, 4), /rotate/);
    assert.throws(() => rotate(0, 0, 0)(2, '3'), /coordinate/);
    assert.throws(() => rotate(16385, 0, 0), /rotate.x/);
    assert.throws(() => rotate(0, Infinity, 0), /rotate.y/);
    assert.throws(() => rotate(0, 0, NaN), /angle/);
  });
  const im = await picture(dir, 'tilt.png');
  assert.equal(pixel(im, 22, 15), 'eecc00ff');
  assert.equal(pixel(im, 12, 15), 'eecc00ff');
  assert.equal(pixel(im, 9, 22), 'ff7700ff');
});

test('polar coordinates retain fractions until painted and arcs validate even off canvas', async t => {
  const dir = await folder(t);
  await sprite(dir, 'point', 5, 6, { dot: 50 }, ({ arc, polar }) => {
    assert.deepEqual(polar(1.25, 2.5, .5, 90), [1.25, 3]);
    assert.deepEqual(polar(1.25, 2.5, .5, -90), [1.25, 2]);
    assert.deepEqual(polar(4, 7, -1, 0), [3, 7]);
    assert.deepEqual(polar(...polar(4, 7, -1.75, 90), -2.5, 180), [6.5, 5.25]);
    assert.deepEqual(polar(0, 0, -16384, 0), [-16384, 0]);
    for (const r of [-16385, 16385, NaN, '-2']) assert.throws(() => polar(4, 7, r, 0), /radius/);
    assert.throws(() => polar(0, 0, 2, Infinity), /angle/);
    assert.throws(() => arc('#fff', 40, 3, 2, 0), /width/);
    assert.throws(() => arc('#fff', 40, 3, -1), /radius/);
    assert.throws(() => arc('#fff', 40, 3, 2, 1, '45', 180), /angle/);
    assert.throws(() => arc('missing', 40, 3, 2, 1, 90, 90), /color/);
    arc('#c0a', ...polar(0, 3, 1.75, 360), 0);
  });
  assert.equal(pixel(await picture(dir, 'frames/dot-0.png'), 2, 3), 'cc00aaff');
});

test('sparse groups share no visible pixels and exposed arrays stay private', async t => {
  const dir = await folder(t);
  let saved;
  await sprite(dir, 'postmark', 50, 42, { stamp: 100 }, p => {
    p.layer(0, 0, '#fff', () => {
      p.layer(0, 0, null, () => {
        p.dot('#ff08', 3, 2);
        saved = p.data;
        saved.set([42, 76, 244, 255], 4 * (40 * 50 + 49));
      });
      p.layer(0, 0, null, () => {
        saved.fill(0);
        p.dot('#abc', 35, 37);
      });
    });
    p.mirror(24.5, () => p.dot('#00f8', 12, 4));
    p.layer(0, 0, null, () => {
      p.dot('#9c4', 40, 19);
      p.clip(() => p.data.set([255, 32, 8, 255], 4 * (19 * 50 + 40)));
    });
    p.layer(0, 0, ['#789', '#567'], () => p.dot('#00f8', 21, 36));
    p.layer(0, 0, '#aaa', () => {});
    p.layer(0, 0, null, () => p.dot('#fff', -4, 4));
    p.layer(0, 0, null, () => p.dot('#fa0', 0, 0));
  });
  assert.ok(saved.every(byte => byte === 0));
  const first = await picture(dir, 'frames/stamp-0.png');
  const at = (x, y) => pixel(first, x, y);
  assert.equal(at(49, 40), '2a4cf4ff');
  assert.equal(at(48, 40), 'ffffffff');
  assert.equal(at(3, 2), 'ffff0088');
  assert.equal(at(35, 37), 'aabbccff');
  assert.equal(at(40, 19), 'ff2008ff');
  assert.equal(at(12, 4), '0000ff88');
  assert.equal(at(37, 4), '0000ff88');
  assert.equal(at(21, 36), '0000ff88');
  assert.equal(at(21, 35), '778899ff');
  assert.equal(at(22, 35), '556677ff');
  assert.equal(at(0, 0), 'ffaa00ff');
  assert.equal(at(0, 1), '00000000');
  assert.equal(at(49, 39), 'ffffffff');
});

test('rounded boxes stay inside the requested size, share corner steps and blend each pixel once', async t => {
  const dir = await folder(t);
  await still(path.join(dir, 'corners.png'), 36, 24, p => {
    const at = (x, y) => p.data[(36 * y + x) * 4 + 3];
    for (const [w, h, r] of [[0, 5, 2], [1, 6, 5], [2, 2, 2], [3, 3, 1], [6, 4, 1],
      [11, 9, 4], [14, 8, 16384], [28, 17, 6.5], [25, 18, 0]]) {
      p.data.fill(0);
      p.layer(1, 2, null, () => p.box('88aaff80', 1, 1, w, h, r));
      const radius = Math.max(0, Math.min(Math.round(r), Math.floor((Math.min(w, h) - 1) / 2)));
      for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
        const dx = Math.max(0, radius - x, x + radius + 1 - w);
        const dy = Math.max(0, radius - y, y + radius + 1 - h);
        const covered = dx * dx + dy * dy <= (radius === 1 ? 1 : radius * (radius + 1));
        assert.equal(at(x + 2, y + 3), covered ? 128 : 0, [w, h, r, x, y].join(','));
      }
    }
    for (const r of [-.1, 16385, Infinity, '1']) assert.throws(() => p.box('#fff', 0, 0, 8, 6, r), /box.radius/);
  });
});

test('a clipped rounded box keeps the lighting of the complete pill', async t => {
  const dir = await folder(t);
  const draw = (p, x, y) => {
    p.box('gold', x, y, 26, 11, 5);
    p.box('leaf', x + 3, y + 2, 20, 7, 3);
  };
  await still(path.join(dir, 'pill.png'), 28, 13, p => draw(p, 1, 1));
  const pill = await picture(dir, 'pill.png');
  for (const [x, y] of [[0, 0], [16, 4], [18, 6]]) {
    const name = x + '.png';
    await still(path.join(dir, name), 10, 7, p => draw(p, 1 - x, 1 - y));
    const crop = await picture(dir, name);
    for (let j = 0; j < 7; j++) for (let i = 0; i < 10; i++) {
      assert.equal(pixel(crop, i, j), pixel(pill, x + i, y + j));
    }
  }
});

test('a narrow crop uses the light of the entire ellipse and box', async t => {
  const dir = await folder(t);
  await sprite(dir, 'edge', 8, 12, { test: [90, 90] }, ({ box, oval }, i) => {
    const tones = ['#222', '#aaa', '#fff'];
    if (i) oval(tones, -16380, 6, 16384, 8);
    else box(tones, -16370, 0, 16384, 12);
  });
  const [wall, tip] = await Promise.all([0, 1].map(i => picture(dir, 'frames/test-' + i + '.png')));
  assert.equal(pixel(wall, 0, 0), 'aaaaaaff');
  assert.equal(pixel(wall, 7, 11), '222222ff');
  assert.equal(pixel(tip, 0, 5), '00000000');
  assert.equal(pixel(tip, 0, 6), '222222ff');
  assert.equal(pixel(tip, 4, 6), '222222ff');
  assert.equal(pixel(tip, 5, 6), '00000000');
});

test('the short still guide delivers one native PNG in a new folder', async t => {
  const dir = await folder(t), cwd = new URL('../', import.meta.url);
  const guide = execFileSync(process.execPath, ['bin/pixelbolt.js', 'help', 'craft', 'Still'], { cwd, encoding: 'utf8' }).replaceAll('\r\n', '\n');
  assert.equal(guide, await helpText('craft', 'Still', 'mcp'));
  assert.ok(Buffer.byteLength(guide) < 280);
  const script = guide.split('```js\n')[1].split('```')[0].replace("'coin.png'", 'process.argv[1]');
  const file = path.join(dir, 'my art', 'coin.png');
  execFileSync(process.execPath, ['--input-type=module', '-e', script, file], { cwd });
  assert.deepEqual(await readdir(path.dirname(file)), ['coin.png']);
  const image = await picture(dir, 'my art/coin.png');
  assert.deepEqual([image.width, image.height], [16, 16]);
  for (let i = 0; i < 16; i++) for (const edge of [0, 15]) {
    assert.equal(pixel(image, i, edge), '00000000');
    assert.equal(pixel(image, edge, i), '00000000');
  }
  assert.equal(pixel(image, 9, 2), '571435ff'); // outline
  assert.equal(pixel(image, 7, 4), 'fffbd8ff'); // reflection
  assert.equal(pixel(image, 7, 7), 'ffc940ff');
  assert.equal(pixel(image, 11, 7), 'c45522ff');
  // The runnable example leaves room for the whole outline after an edit near the edge.
  const edit = (await helpText('draw', 'png', 'mcp')).replace("'coin.png'", 'process.argv[1]')
    .replace('7,7,5,3,-30', '11,7,4,3,0');
  const notes = execFileSync(process.execPath, ['--input-type=module', '-e', edit, path.join(dir, 'edit.png')], { cwd, encoding: 'utf8' });
  assert.match(notes, /^Shifted the drawing by \[-2,0\] for a 1 px margin\./);
  const changed = await picture(dir, 'edit.png');
  assert.equal(pixel(changed, 14, 7), '571435ff');
  for (let i = 0; i < 16; i++) assert.equal(pixel(changed, 15, i), '00000000');
  await assert.rejects(still(file, 16, 16, () => {}), /already exists/);
  assert.deepEqual(await picture(dir, 'my art/coin.png'), image);
  assert.deepEqual(await readdir(path.dirname(file)), ['coin.png']);
});

test('a single PNG shares the drawing tools and complete margin with a packed pose', async t => {
  const dir = await folder(t), file = path.join(dir, 'blue.PNG');
  let calls = 0;
  const draw = async p => {
    calls++;
    await Promise.resolve();
    p.ink('dbw', '#346 #58e #ffb');
    p.layer(0, 0, 'd', () => {
      p.oval(['d', 'b', 'w'], 4, 5, 4, 3);
      p.cut(() => p.dot('d', 4, 5));
    });
    p.glow('w', 8, 4, 3, .4);
  };
  const r = await still(file, 16, 13, draw, { margin: 1 });
  assert.equal(calls, 1);
  assert.deepEqual([r.file, r.width, r.height], [file, 16, 13]);
  assert.match(r.notes[0], /\[2,0\]/);
  await sprite(path.join(dir, 'set'), 'test', 16, 13, { orb: 80 }, draw, { margin: 1 });
  const single = await picture(dir, 'blue.PNG'), frame = await picture(dir, 'set/frames/orb-0.png');
  assert.deepEqual([single.width, single.height, single.data], [frame.width, frame.height, frame.data]);
});

test('frame-sized drawings try an exact PNG palette while larger stills compress just once', async t => {
  const dir = await folder(t);
  for (const [width, height, spriteSize] of [[49, 47, true], [512, 512, true], [513, 512, false], [1025, 10, false]]) {
    const file = path.join(dir, width + '.png');
    const pixels = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < width * height; i++) {
      const k = (i * 71 ^ i >> 4 ^ i >> 7) & 7;
      pixels.set([k * 31, 30 + k, k * 25, [255, 207, 0, 78][k % 4]], 4 * i);
    }
    await still(file, width, height, p => p.data.set(pixels));
    const bytes = await readFile(file), rgba = encodePNG(pixels, width, height);
    const compact = compactPNG(pixels, width, height);
    assert.ok(compact.length < rgba.length);
    assert.deepEqual(bytes, spriteSize ? compact : rgba);
    assert.deepEqual(decodePNG(bytes).data, pixels);
  }
});

test('large stills honor the recipe area limit and failed draws leave no files', async t => {
  const dir = await folder(t), file = path.join(dir, 'wide.png');
  const unused = () => assert.fail('invalid drawing should not run');
  await assert.rejects(still(file, 4097, 1, unused), /width/);
  await assert.rejects(still(file, 4096, 1025, unused), /size/);
  await assert.rejects(still(file, 32, 32, unused, { dither: false }), /dither/);
  await assert.rejects(still(file, 32, 32, unused, { margin: 16 }), /margin/);
  await assert.rejects(still(path.join(dir, 'mix.gif'), 1, 1, unused), /\.png/);
  await assert.rejects(still(file, 32, 32, async p => { p.dot('#fff', 0, 0); throw new Error('incomplete'); }), /incomplete/);
  assert.deepEqual(await readdir(dir), []);
  await still(file, 4096, 1, p => p.dot('12345680', 4095, 0));
  assert.equal(pixel(await picture(dir, 'wide.png'), 4095, 0), '12345680');
});

test('three ink keys shade each brush and a short layer stays in its parent’s coordinates', async t => {
  const dir = await folder(t);
  await sprite(dir, 'shade', 38, 34, { pair: [100, 100] }, ({ ink, layer, box, oval, poly, line, arc }, i) => {
    ink('krph', '#214 #b15 #f47 #fed');
    const c = i ? ['r', 'p', 'h'] : 'rph';
    layer(3, 1, null, () => {
      const draw = () => {
        box(c, 0, 1, 8, 9);
        oval(c, 16, 7, 7, 6);
        poly(c, 5, 12, 13, 16, 4, 22);
        line(c, [3, 6, 1], 13, 15, 17, 21, 31, 26);
        arc(c, 26, 13, 6, 2);
      };
      if (i) layer(0, 0, ['k', 'p'], draw);
      else layer(['k', 'p'], draw);
    });
  });
  const a = await picture(dir, 'frames/pair-0.png'), b = await picture(dir, 'frames/pair-1.png');
  assert.deepEqual(a.data, b.data);
  assert.equal(pixel(a, 1, 2), 'ff4477ff');
  assert.equal(pixel(a, 2, 2), '221144ff');
  assert.equal(pixel(a, 3, 2), 'ffeeddff');
  assert.equal(pixel(a, 10, 10), 'bb1155ff');
});

test('exact names win over three keys, and only brushes use the shorthand', async t => {
  const dir = await folder(t);
  await still(path.join(dir, 'card.png'), 16, 8, ({ ink, layer, box, dot, glow }) => {
    ink('red', '#033 #069 #cff');
    box('red', 0, 0, 5, 5);
    assert.throws(() => dot('red', 4, 3), /unknown color/);
    assert.throws(() => glow('red', 3, 3, 1), /unknown color/);
    assert.throws(() => layer('red', () => {}), /unknown color/);
    assert.throws(() => box('rex', 0, 0, 1, 1), /unknown color/);
    assert.throws(() => layer(null, async () => {}), /synchronously/);
    ink({ red: '#c21' });
    layer('red', () => box('red', 6, 1, 4, 5));
    box('ddd', 11, 1, 4, 4);
    box('#def', 11, 5, 4, 2);
  });
  const a = await picture(dir, 'card.png');
  assert.equal(pixel(a, 0, 0), 'ccffffff');
  assert.equal(pixel(a, 4, 4), '003333ff');
  for (let y = 1; y <= 5; y++) for (let x = 5; x <= 10; x++) assert.equal(pixel(a, x, y), 'cc2211ff');
  assert.equal(pixel(a, 12, 1), 'ccffffff');
  assert.equal(pixel(a, 11, 6), 'ddeeffff');
});

test('Drawing with a preset runs as printed, including iterating the notes of a clean export', async t => {
  const dir = await folder(t), cwd = new URL('../', import.meta.url), name = 'Drawing with a preset';
  const guide = execFileSync(process.execPath, ['bin/pixelbolt.js', 'help', 'craft', name], { cwd, encoding: 'utf8' }).replaceAll('\r\n', '\n');
  assert.equal(guide, await helpText('craft', name, 'mcp'));
  assert.ok(Buffer.byteLength(guide) < 850);
  const script = guide.split('```js\n')[1].split('```')[0].replace("'game'", 'process.argv[1]');
  assert.equal(execFileSync(process.execPath, ['--input-type=module', '-e', script, dir], { cwd, encoding: 'utf8' }).trim(), '[]');
  const gif = decodeGIF(await readFile(path.join(dir, 'gifs/idle.gif')));
  assert.deepEqual([gif.width, gif.height, gif.loop], [256, 192, 0]);
  assert.deepEqual(gif.frames.map(f => f.delay), [210, 210, 280, 210, 210, 210, 140, 210]);
  const first = await picture(dir, 'frames/idle-0.png');
  assert.equal(pixel(first, 0, 0), '221144ff');
  assert.notEqual(pixel(first, 32, 38), '221144ff');
  const next = await picture(dir, 'frames/idle-1.png');
  assert.notDeepEqual(first.data, next.data);
});

test('drawn scenes can use a preset on its own clock or sample it on another', async () => {
  const fox = await preset('fox', { animation: 'walk' });
  assert.deepEqual([fox.width, fox.height, fox.animation, fox.duration], [48, 32, 'walk', 840]);
  assert.deepEqual(fox.timing, { ms: Array(12).fill(70), loop: true });
  assert.equal(fox.frames[0].name, 'walk-contact-a');
  assert.equal(fox.frameAt(-1), fox.frames.at(-1));
  assert.equal(fox.frameAt(69.9), fox.frames[0]);
  assert.equal(fox.frameAt(70), fox.frames[1]);
  assert.equal(fox.frameAt(fox.duration), fox.frames[0]);
  assert.throws(() => fox.frameAt(NaN), /milliseconds/);

  const flash = await preset('fire-spells:impact', { frames: 4 });
  assert.equal(flash.animation, 'impact');
  assert.equal(flash.timing.loop, false);
  assert.equal(flash.frames.length, 4);
  assert.equal(flash.duration, flash.timing.ms.reduce((a, b) => a + b));
  let time = 0;
  for (const [i, f] of flash.frames.entries()) {
    assert.equal(flash.frameAt(time), f);
    assert.equal(f.duration, flash.timing.ms[i]);
    time += f.duration;
    assert.equal(flash.frameAt(time - .01), f);
  }
  assert.equal(flash.frameAt(-1), flash.frames[0]);
  assert.equal(flash.frameAt(time * 3), flash.frames.at(-1));
  const frost = await preset('fire-spells:impact', { frames: 4, recolor: 'frost' });
  assert.deepEqual(frost.timing, flash.timing);
  assert.ok(frost.frames.some((f, i) => f.data.some((v, j) => v !== flash.frames[i].data[j])));
  const crop = await preset('coin', { size: [12, 12] });
  assert.match(crop.notes.join(), /leaves out/);
  assert.ok(crop.frames.every(f => f.width === 12 && f.height === 12 && f.data.length === 576));
});

test('a stamp selects one shipped clip and rejects ambiguous or malformed requests', async () => {
  await assert.rejects(preset('fox'), /choose one animation.*idle.*walk/);
  await assert.rejects(preset('fox', { animation: 'sky' }), /no animation.*sky/);
  await assert.rejects(preset('fox', { animation: ['idle'] }), /one animation/);
  await assert.rejects(preset('coin', { frames: 0 }), /frames/);
  await assert.rejects(preset('coin', { recolor: 'frost' }), /recolor/);
  await assert.rejects(preset('../coin'), /no preset/);
  await assert.rejects(preset('coin:spin'), /no effects/);
  await assert.rejects(preset('fire-spells:spin'), /no effect/);
  await assert.rejects(preset('coin', { scale: 2 }), /preset.scale/);
});

test('fitting a preset keeps its native clock, shared poses and moving landmarks', async () => {
  const options = { animation: 'walk' };
  const full = await preset('fox', options);
  const half = await preset('fox', { ...options, fit: 24 });
  const box = await preset('fox', { ...options, fit: '24x21', flipX: true });
  assert.deepEqual([half.width, half.height, box.width, box.height], [24, 16, 24, 21]);
  assert.deepEqual(half.timing, full.timing);
  assert.deepEqual(box.timing, full.timing);
  assert.ok(full.travel?.some(x => x > 0));
  assert.deepEqual(half.travel, full.travel.map(n => n / 2));
  assert.deepEqual(box.travel, full.travel.map(n => n ? -n / 2 : 0));
  let ms = 0;
  for (const [i, old] of full.frames.entries()) {
    const f = half.frames[i], g = box.frames[i];
    assert.equal(box.frameAt(ms), g);
    ms += old.duration;
    assert.equal(g.duration, old.duration);
    assert.deepEqual(f.anchor, old.anchor.map(n => n / 2));
    const transform = ([x, y]) => [24 - x / 2, 2 + y / 2];
    assert.deepEqual(g.anchor, transform(old.anchor));
    for (const [name, point] of Object.entries(old.points)) assert.deepEqual(g.points[name], transform(point));
    for (let y = 0; y < g.height; y++) for (let x = 0; x < g.width; x++) {
      assert.equal(pixel(g, x, y), y >= 2 && y < 18 ? pixel(f, 23 - x, y - 2) : '00000000');
    }
  }
  const hero = await preset('hero', { animation: 'attack', fit: [64, 73] });
  assert.equal(hero.width, 64);
  assert.equal(hero.height, 73);
  assert.ok(new Set(hero.frames).size < hero.frames.length);
  assert.equal(hero.timing.loop, false);
  const coin = await preset('coin'), limit = await preset('coin', { fit: 40 });
  const padded = await preset('coin', { fit: [40, 30] });
  assert.deepEqual(limit.frames, coin.frames);
  for (const [i, f] of padded.frames.entries()) for (let y = 0; y < 30; y++) for (let x = 0; x < 40; x++) {
    assert.equal(pixel(f, x, y), x >= 8 && x < 32 && y >= 3 && y < 27 ? pixel(coin.frames[i], x - 8, y - 3) : '00000000');
  }
  for (const fit of [0, -1, 4.5, 1025, null, [0, 2], '32x', [513, 512], [1, '2'], Array(2)]) {
    await assert.rejects(preset('coin', { fit }), /fit/);
  }
  await assert.rejects(preset('coin', { fit: 10, size: [12, 12] }), /choose fit or size/);
  await assert.rejects(preset('coin', { fit: 1, transparent: true }), /fit:.*no clear pixel/);
});

test('fit samples the local palette, preserves an isolated spark and leaves blank pauses clear', async () => {
  const { fitClip } = await import('../src/draw-fit.js');
  const frame = { width: 8, height: 6, data: new Uint8ClampedArray(8 * 6 * 4) };
  const empty = { ...frame, data: frame.data.slice() };
  empty.data.set([9, 9, 9, 0], 4);
  const red = [230, 2, 1, 200], blue = [1, 2, 200, 200], star = [255, 240, 130, 120];
  for (const i of [0, 1, 8]) frame.data.set(red, i * 4);
  frame.data.set(blue, 9 * 4);
  frame.data.set(star, (4 * 8 + 6) * 4);
  const before = frame.data.slice();
  const fitted = fitClip([frame, empty, frame], undefined, 4).frames;
  assert.equal(fitted[0], fitted[2]);
  assert.equal(pixel(fitted[0], 0, 0), 'e60201c8');
  assert.equal(pixel(fitted[0], 3, 2), 'fff08278');
  assert.equal(fitted[1].data.some(Boolean), false);
  assert.equal(pixel(fitClip([frame], undefined, 1).frames[0], 0, 0), 'e60201c8');
  assert.deepEqual(frame.data, before);
  assert.throws(() => fitClip(Array(17).fill(frame), undefined, [512, 512]), /fit:.*17 frames/);
});

test('RGBA stamps respect local bounds, clipping, outlines, transparent pixels and overlap', async t => {
  const dir = await folder(t);
  const pixels = new Uint8Array([20, 30, 40, 0, 255, 0, 0, 128, 0, 255, 0, 255]);
  const stripe = { width: 3, height: 1, data: pixels };
  const result = await still(path.join(dir, 'stamps.png'), 8, 6, p => {
    p.box('#00f', 0, 0, 8, 1);
    p.stamp(-1, 0, stripe);
    p.layer(2, 3, '#fff', () => {
      p.stamp(0, 0, stripe);
      p.clip(() => p.dot('#aaa', 0, 0));
    });
    p.stamp(6, 5, stripe);
    p.stamp(5, -1, stripe);
    p.stamp(0, 6, stripe);
    p.stamp(80, 0, stripe);
    // Copy the first two pixels into overlapping columns. The write cannot feed itself.
    p.stamp(1, 0, { width: 2, height: 1, data: p.data.subarray(0, 8) });
    assert.throws(() => p.stamp(0, 0, { ...stripe, width: 0 }), /stamp.width/);
    assert.throws(() => p.stamp(0, 0, { ...stripe, data: [...pixels] }), /RGBA/);
    assert.throws(() => p.stamp(0, 0, { ...stripe, data: pixels.subarray(0, 8) }), /RGBA/);
  });
  assert.deepEqual(result.notes, []);
  const out = await picture(dir, 'stamps.png');
  assert.deepEqual([0, 1, 2, 3].map(x => pixel(out, x, 0)), ['80007fff', '80007fff', '00ff00ff', '0000ffff']);
  assert.deepEqual([1, 2, 3, 4, 5].map(x => pixel(out, x, 3)), ['00000000', 'ffffffff', 'ff000080', '00ff00ff', 'ffffffff']);
  assert.equal(pixel(out, 7, 5), 'ff000080');
  assert.equal(pixel(out, 6, 5), '00000000');
  assert.deepEqual([...pixels], [20, 30, 40, 0, 255, 0, 0, 128, 0, 255, 0, 255]);
});

test('stamp returns its own visible extent in local coordinates before outlines and framing', async t => {
  const dir = await folder(t);
  const rgba = new Uint8ClampedArray(4 * 4 * 3);
  rgba.set([1, 2, 3, 0], 0);
  rgba.set([1, 2, 3, 1], 4);
  rgba.set([4, 5, 6, 255], 28);
  const image = { width: 4, height: 3, data: rgba };
  for (const margin of [0, 1]) {
    await still(path.join(dir, 'extent' + margin + '.png'), 12, 10, p => {
      p.ink({ a: '#01020301', b: '#040506', c: '#ffffff00' });
      p.box('#678', 1, 1, 10, 8);
      for (const stamp of [image, 'ca.. ...b ....', ['ca..', '   b', '....']]) {
        assert.deepEqual(p.stamp(3.6, 2.1, stamp), { left: 5, top: 2, right: 7, bottom: 3, cx: 6, cy: 2.5 });
        p.layer(2, -1, '#fda', () => {
          const b = p.stamp(-1, 2, stamp);
          assert.deepEqual(b, { left: 0, top: 2, right: 2, bottom: 3, cx: 1, cy: 2.5 });
          p.dot('#0ff', b.cx, b.top - 1);
        });
        assert.deepEqual(p.stamp(-2, 1, stamp), { left: 1, top: 2, right: 1, bottom: 2, cx: 1, cy: 2 });
        assert.deepEqual(p.stamp(10, 9, stamp), { left: 11, top: 9, right: 11, bottom: 9, cx: 11, cy: 9 });
        assert.equal(p.stamp(-4, 2, stamp), null);
        assert.equal(p.stamp(3, -2, stamp), null);
        assert.equal(p.stamp(11, 1, stamp), null);
        assert.equal(p.stamp(1, 10, stamp), null);
      }
      assert.equal(p.stamp(1, 1, ['.c', ' ']), null);
      assert.equal(p.stamp(1, 1, { ...image, data: new Uint8Array(rgba.length) }), null);
    }, { margin });
  }
});

test('a missed margin points to the worst poses across clips, without treating the guard as an exact edge', async t => {
  const dir = await folder(t);
  const { notes } = await sprite(dir, 'steps', 10, 12, { idle: [80, 90, 100], leap: [120, 60, 70] }, ({ dot }, i, key) => {
    if (key === 'idle') {
      if (i) dot('#fff', i === 1 ? 1 : 0, 4);
    } else dot('#fff', i === 1 ? 12 : 8, i === 2 ? 0 : 6);
  }, { margin: 2 });
  assert.equal(notes.length, 1);
  assert.match(notes[0], /5\+ px at the right in leap\[1\]/);
  assert.match(notes[0], /2 px at the left in idle\[2\]/);
  assert.match(notes[0], /1 px at the right and 2 px at the top in leap\[2\]/);
  assert.match(notes[0], /plus 2 more/);
  assert.doesNotMatch(notes[0], /idle\[0\]/);
  assert.equal(pixel(await picture(dir, 'frames/idle-2.png'), 0, 4), 'ffffffff');
});

test('identical margin shortfalls group consecutive poses without crossing clips or clear poses', async t => {
  const dir = await folder(t);
  const { notes } = await sprite(dir, 'skirt', 8, 8, { sway: [60, 60, 90, 60], lift: [80, 80, 80] }, ({ box }, i, key) => {
    if (key !== 'sway' || i !== 2) box('#fff', 0, 1, 8, 5);
  }, { margin: 1 });
  assert.match(notes[0], /sway\[0\.\.1\].*sway\[3\].*lift\[0\.\.2\]/);
  assert.ok(!notes[0].includes('more'));
});

test('a still reports the offending edge or shift without a clip name', async t => {
  const dir = await folder(t);
  const ink = p => p.box('#123', 3, 3, 4, 8);
  const result = await still(path.join(dir, 'blocked.png'), 10, 10, ink, { margin: 2 });
  assert.match(result.notes[0], /3 px at the bottom\./);
  assert.doesNotMatch(result.notes[0], /undefined|frame/);
  const shifted = await still(path.join(dir, 'shift.png'), 10, 14, p => p.dot('#fff', 0, 4), { margin: 2 });
  assert.match(shifted.notes[0], /Shifted the drawing by \[2,0\]/);
});

test('the fourth drawing argument samples another clock and resets between clips', async t => {
  const dir = await folder(t), coin = await preset('coin');
  const calls = [];
  await sprite(dir, 'sample', 24, 24, { turn: [100, 10, 130], hold: 710, loop: [660, 90] },
    async (p, i, key, ms) => {
      calls.push([key, i, ms]);
      p.stamp(0, 0, coin.frameAt(ms));
    });
  assert.deepEqual(calls, [
    ['turn', 0, 0], ['turn', 1, 100], ['turn', 2, 110],
    ['hold', 0, 0], ['loop', 0, 0], ['loop', 1, 660]
  ]);
  for (const [key, i, ms] of calls) {
    const frame = await picture(dir, `frames/${key}-${i}.png`);
    assert.deepEqual(Buffer.from(frame.data), Buffer.from(coin.frames[ms === 110 ? 1 : 0].data));
  }
  assert.equal(coin.travel, undefined);
});

test('a walk gives signed distance from planted feet and final points after padding', async () => {
  const fox = await preset('fox', { animation: 'walk', size: [54, 42] });
  assert.deepEqual(fox.travel, Array.from({ length: 13 }, (_, i) => i));
  const a = fox.frames[0], b = fox.frames[1];
  assert.deepEqual(a.anchor, [27, 35]);
  assert.deepEqual(a.points.nearHindFoot, [26, 33]);
  assert.equal(a.points.nearHindFoot[0] - a.anchor[0] + fox.travel[0],
    b.points.nearHindFoot[0] - b.anchor[0] + fox.travel[1]);
  const left = await preset('sprite-walk', { animation: 'walk-left' });
  assert.equal(left.travel.length, left.frames.length + 1);
  assert.deepEqual(left.travel, [0, -2, -4, -6, -8, -10, -12, -14, -16]);
  const knight = await preset('knight', { animation: 'walk' });
  assert.deepEqual(knight.travel, [0, 1, 3, 5, 6, 7, 9, 11, 12]);
  const thinned = await preset('fox', { animation: 'walk', frames: 4 });
  assert.equal(thinned.frames.length, 4);
  assert.equal(thinned.travel, undefined);
  assert.deepEqual(thinned.frames[0].anchor, [24, 30]);
  assert.equal((await preset('fox', { animation: 'jump' })).travel, undefined);
});

test('Ink lists all sixteen ordered drawing palettes and each shorter call selects real swatches', async t => {
  const dir = await folder(t), cwd = new URL('../', import.meta.url);
  const guide = execFileSync(process.execPath, ['bin/pixelbolt.js', 'help', 'craft', 'Ink'], { cwd, encoding: 'utf8' }).replaceAll('\r\n', '\n');
  assert.equal(guide, await helpText('craft', 'Ink', 'mcp'));
  assert.ok(Buffer.byteLength(guide) < 420);
  const inks = ['gold', 'copper', 'ember', 'ruby', 'rose', 'plum', 'navy', 'blue', 'ice', 'mint', 'leaf', 'steel', 'wood', 'slate', 'coal', 'snow'];
  const file = path.join(dir, 'swatches.png');
  const keys = 'abcdefg';
  await still(file, 28, inks.length, ({ ink, stamp }) => {
    for (const [i, name] of inks.entries()) {
      assert.ok(guide.includes(name));
      let x = 0;
      for (let n = 7; n >= 1; n--) {
        ink(keys.slice(0, n), name);
        stamp(x, i, keys.slice(0, n));
        x += n;
      }
    }
  });
  const image = await picture(dir, 'swatches.png');
  assert.equal(pixel(image, 0, inks.indexOf('coal')), '000000ff');
  assert.equal(pixel(image, 6, inks.indexOf('snow')), 'ffffffff');
  const brightness = hex => {
    const [r, g, b, a] = Buffer.from(hex, 'hex');
    assert.equal(a, 255);
    return (299 * r + 587 * g + 114 * b) / 1000;
  };
  for (const [i, name] of inks.entries()) {
    let full, x = 0;
    for (let n = 7; n >= 1; n--) {
      const paints = Array.from({ length: n }, () => pixel(image, x++, i));
      full ??= paints;
      assert.ok(paints.every(v => full.includes(v)), name);
      const levels = paints.map(brightness);
      for (let j = 1; j < n; j++) assert.ok(levels[j] - levels[j - 1] >= 18, name);
    }
  }
});

test('a dot skips a named swatch, explicit hex colours and exact names keep their meaning', async t => {
  const dir = await folder(t);
  await still(path.join(dir, 'inks.png'), 6, 2, ({ ink, stamp, oval }) => {
    ink('abc', 'gold');
    ink('kd.....', 'NAVY');
    ink('w', 'abcd00');
    stamp(0, 0, 'abckdw');
    ink({ abc: '#abc' });
    oval('abc', 0, 1, 0);
    assert.throws(() => ink('k.d', '#123 #234 #345'), /dots/);
    assert.throws(() => ink('a.a', 'ice'), /different/);
    assert.throws(() => ink('...', 'rose'), /keys/);
    assert.throws(() => ink('abcdefgh', 'leaf'), /one to seven/);
    assert.throws(() => ink('abc', 'constructor'), /one per key/);
  });
  const frame = await picture(dir, 'inks.png');
  assert.deepEqual(Array.from({ length: 6 }, (_, i) => pixel(frame, i, 0)),
    ['c45522ff', 'f68c22ff', 'ffe178ff', '0b0620ff', '1c2055ff', 'abcd00ff']);
  assert.equal(pixel(frame, 0, 1), 'aabbccff');
});

test('the short GIF guide runs on its own and leaves just the looping GIF', async t => {
  const dir = await folder(t), cwd = new URL('../', import.meta.url);
  const guide = execFileSync(process.execPath, ['bin/pixelbolt.js', 'help', 'craft', 'GIF'], { cwd, encoding: 'utf8' }).replaceAll('\r\n', '\n');
  assert.equal(guide, await helpText('craft', 'GIF', 'mcp'));
  assert.ok(Buffer.byteLength(guide) < 435);
  const script = guide.split('```js\n')[1].split('```')[0].replace("'sun.gif'", 'process.argv[1]');
  const file = path.join(dir, 'sun.gif');
  assert.equal(execFileSync(process.execPath, ['--input-type=module', '-e', script, file], { cwd, encoding: 'utf8' }).trim(), '[]');
  assert.deepEqual(await readdir(dir), ['sun.gif']);
  const image = decodeGIF(await readFile(file));
  assert.deepEqual([image.width, image.height, image.loop], [64, 64, 0]);
  assert.deepEqual(image.frames.map(f => f.delay), [120, 180]);
});

test('a direct GIF uses the same clock, placement and colour choices as a packed animation', async t => {
  const dir = await folder(t), timing = { ms: [5, 86, 114], loop: false };
  for (const [n, options] of [{}, { dither: true, scale: 1 }, { background: '#112233', scale: 3 }].entries()) {
    const file = path.join(dir, 'direct ' + n + '.GIF'), seen = [];
    const paint = async ({ oval }, i, key, elapsed) => {
      seen.push([i, key, elapsed]);
      await Promise.resolve();
      oval('#fe6a', i % 2 + 2, 4, 2);
    };
    const result = await gif(file, 8, 8, timing, paint, { margin: 1, ...options });
    assert.deepEqual(seen, [[0,'gif',0],[1,'gif',5],[2,'gif',91]]);
    const bytes = await readFile(file), image = decodeGIF(bytes), scale = options.scale ?? 4;
    assert.equal(image.loop, null);
    assert.deepEqual(image.frames.map(f => f.delay), [20, 90, 110]);
    assert.deepEqual(result, { file, width: 8 * scale, height: 8 * scale, scale, frames: 3, duration: 220, loop: false, notes: result.notes });
    assert.match(result.notes[0], /Shifted every frame/);
    assert.match(result.notes.at(-1), /20 ms minimum/);
    if (options.dither) assert.match(result.notes[1], /ordered dithering/);
    else if (options.background) assert.equal(result.notes.length, 2);
    else assert.match(result.notes[1], /partly transparent/);
    const dest = path.join(dir, 'packed' + n);
    const packed = await sprite(dest, 'art', 8, 8, { pulse: timing }, paint, { margin: 1, ...options });
    assert.deepEqual(await readFile(path.join(dest, 'gifs/pulse.gif')), bytes);
    assert.deepEqual(packed.notes.map(note => note.replace('gifs/pulse.gif', 'GIF')), result.notes);
    await assert.rejects(gif(file, 8, 8, [50], () => {}), /already exists/);
    assert.deepEqual(await readFile(file), bytes);
  }
});

test('a GIF on its own reports palette reduction without promising a sheet', async t => {
  const dir = await folder(t), file = path.join(dir, 'many.gif');
  const result = await gif(file, 32, 32, [90, 100], ({ data }, i) => {
    for (let j = 0; j < 1024; j++) data.set([j % 256, j >> 2, i * 127, 255], j * 4);
  });
  assert.equal(result.notes.length, 1);
  assert.match(result.notes[0], /close colours.*2 of 2/);
  assert.doesNotMatch(result.notes[0], /sheet|keep every/);
  assert.equal(decodeGIF(await readFile(file)).frames.length, 2);
  assert.deepEqual(await readdir(dir), ['many.gif']);
});

test('printNotes logs each note once and hands back the drawing result', t => {
  const log = t.mock.method(console, 'log', () => {});
  const result = { notes: ['First adjustment', 'Second adjustment'] };
  printNotes({ notes: [] });
  assert.equal(printNotes(result), result);
  assert.deepEqual(log.mock.calls.map(call => call.arguments), [['First adjustment'], ['Second adjustment']]);
});

test('direct GIF errors leave no file and do not turn into missing-file notes', async t => {
  const dir = await folder(t), file = path.join(dir, 'wrong.gif');
  const run = (ms, options) => gif(file, 8, 8, ms, () => assert.fail('invalid options reached the drawing'), options);
  await assert.rejects(gif(file + '.png', 8, 8, [60], () => {}), /\.gif/);
  await assert.rejects(run([], {}), /256 frames/);
  await assert.rejects(run([60,0]), /gif\[1\]/);
  await assert.rejects(run({ ms: [100], loop: 0 }), /loop/);
  await assert.rejects(run(50, { look: true }), /look/);
  await assert.rejects(run(50, { scale: 0 }), /scale/);
  await assert.rejects(run(50, { dither: true, background: '#fff' }), /dithering or an opaque/);
  await assert.rejects(gif(file, 8, 8, 50, () => {}, { background: '#fff0' }), /opaque/);
  await assert.rejects(gif(file, 8, 8, [90,60], (_, i) => { if (i) throw new Error('stopped'); }), /stopped/);
  assert.deepEqual(await readdir(dir), []);
});

test('the Brushes card lists real drawing palettes and its single script writes a timed sheet', async t => {
  const dir = await folder(t), cwd = new URL('../', import.meta.url);
  const text = execFileSync(process.execPath, ['bin/pixelbolt.js', 'help', 'craft', 'Brushes'], { cwd, encoding: 'utf8' }).replaceAll('\r\n','\n');
  assert.equal(text, await helpText('craft', 'Brushes', 'mcp'));
  assert.ok(Buffer.byteLength(text) < 510);
  const example = text.split('```js\n')[1].split('```')[0].replace("'out'", 'process.argv[1]');
  execFileSync(process.execPath, ['--input-type=module', '-e', example, dir], { cwd });
  const image = decodeGIF(await readFile(path.join(dir, 'gifs/idle.gif')));
  assert.deepEqual([image.width, image.height, image.loop], [96, 96, 0]);
  assert.deepEqual(image.frames.map(f => f.delay), [80, 120]);
  const inks = (await helpText('craft', 'Ink')).match(/^Choose ([^.]+)\./m)[1].replaceAll(',', '').replace(' or ', ' ');
  assert.ok(text.includes(inks));
});

test('fit can follow a repeated colour across a slope in a still and a direct GIF', async t => {
  const dir = await folder(t);
  const draw = ({ ink, stamp }) => {
    ink('abcde', '#100 #200 #300 #400 #500');
    stamp(0, 1, 'aabcde abbcde abccde abcdde');
  };
  const file = path.join(dir, 'slant.png'), gifFile = path.join(dir, 'slant.gif');
  const result = await still(file, 7, 6, draw, { fit: 1 });
  const clip = await gif(gifFile, 7, 6, [70], draw, { fit: 1, scale: 1 });
  assert.match(result.notes[0], /1 vertical/);
  assert.equal(clip.notes[0], result.notes[0]);
  const png = await picture(dir, 'slant.png'), frame = decodeGIF(await readFile(gifFile)).frames[0];
  for (let y = 0; y < 6; y++) for (let x = 0; x < 7; x++) {
    const on = x > 0 && x < 6 && y > 0 && y < 5;
    assert.equal(pixel(png, x, y), on ? String(x).repeat(2) + '0000ff' : '00000000');
    assert.equal(frame.pixels[7 * y + x], on ? String(x).repeat(2) + '0000' : 'clear');
  }
});

test('both axes fit once across all clips, preserving each distinct sequence of RGBA colours', async t => {
  const dir = await folder(t), original = [];
  const r = await sprite(dir, 'move', 10, 8, { up: [50, 70], down: 90 }, ({ data, box, dot }, i, key) => {
    box('ff7733', 0, 0, 10, 8);
    dot('12ee3999', key === 'up' ? i + 3 : 5, 3);
    dot('#45d', 5, 4);
    original.push({ width: 14, data });
  }, { fit: 1 });
  assert.equal(original.length, 3);
  assert.match(r.notes[0], /2 vertical and 2 horizontal/);
  const result = await Promise.all(['up-0', 'up-1', 'down-0'].map(name => picture(dir, 'frames/' + name + '.png')));
  const sequences = (poses, w, h) => {
    const found = new Set();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      found.add(poses.map(p => pixel(p, x, y)).join(' '));
    }
    return found;
  };
  assert.deepEqual(sequences(result, 10, 8), sequences(original, 14, 12));
  for (const p of result) for (let y = 0; y < 8; y++) for (let x = 0; x < 10; x++) {
    assert.equal(pixel(p, x, y) === '00000000', !x || x === 9 || !y || y === 7);
  }
});

test('fit never trades a pixel of motion for a margin or applies just part of a failed fit', async t => {
  const dir = await folder(t);
  // A middle pixel matches its left neighbour in one pose and the right in the other.
  // Removing it would make both rows identical.
  const r = await sprite(dir, 'step', 5, 6, { walk: [70, 80] }, ({ ink, stamp }, i) => {
    ink('abc', '#100 #200 #300');
    stamp(0, 3, i ? 'abbc' : 'aabc');
  }, { fit: 1 });
  assert.match(r.notes[0], /Kept the original/);
  for (let i = 0; i < 2; i++) assert.equal(pixel(await picture(dir, 'frames/walk-' + i + '.png'), 1, 3), i ? '220000ff' : '110000ff');
  const draw = ({ box }) => {
    for (let y = 0; y < 6; y++) box(y % 2 ? '#fff' : '#456', 0, y, 8, 1);
  };
  const file = path.join(dir, 'stripes.png');
  const stripes = await still(file, 8, 6, draw, { fit: 1 });
  assert.match(stripes.notes[0], /Kept the original/);
  await still(path.join(dir, 'reference.png'), 8, 6, draw);
  assert.deepEqual(await readFile(file), await readFile(path.join(dir, 'reference.png')));
});

test('fit translates first, respects the guard and rejects ambiguous inset options before drawing', async t => {
  const dir = await folder(t);
  const left = ({ dot }) => dot('#abc', -1, 2);
  const r = await still(path.join(dir, 'moved.png'), 8, 6, left, { fit: 1 });
  assert.match(r.notes[0], /Shifted the drawing by \[2,0\]/);
  for (const [x, w] of [[-2, 5], [-1, 9]]) {
    const out = await still(path.join(dir, 'wide' + w + '.png'), 8, 6, p => p.box('#fff', x, 3, w, 1), { fit: 1 });
    assert.match(out.notes[0], /Kept the original/);
  }
  const bad = () => assert.fail('should not draw');
  for (const fit of [3, -1, 1.2, true, null]) await assert.rejects(still(path.join(dir, 'bad.png'), 8, 6, bad, { fit }), /fit/);
  await assert.rejects(gif(path.join(dir, 'bad.gif'), 8, 6, [90], bad, { fit: 1, margin: 0 }), /either margin or fit/);
});

test('a direct drawing sheet keeps only the native frames, timed atlas and GIFs of a sprite', async t => {
  const dir = await folder(t), timing = { fall: { ms: [40, 90, 80], loop: false }, wait: [250, 90], icon: 100 };
  const draw = ({ ink, box, oval }, i, key) => {
    ink('abc', 'blue');
    box('abc', 1, 3, 23, 5);
    oval(key === 'wait' ? '#ffa6' : 'a', 8 + 4 * i, 5, 3);
  };
  const options = { dither: true, scale: 2, margin: 1 };
  const full = path.join(dir, 'all'), out = path.join(dir, 'small');
  const a = await sprite(full, 'unit', 28, 12, timing, draw, options);
  const b = await sheet(out, 'unit', 28, 12, timing, draw, options);
  assert.deepEqual(b.animations, a.animations);
  assert.deepEqual(b.notes, a.notes);
  assert.deepEqual([b.name, b.width, b.height, b.frames], ['unit', 28, 12, 6]);
  assert.deepEqual((await readdir(out)).sort(), ['frames', 'gifs', 'unit.atlas.json', 'unit.png']);
  assert.deepEqual((await readdir(path.join(out, 'gifs'))).sort(), ['fall.gif', 'wait.gif']);
  assert.equal(b.files.length, 10);
  for (const file of b.files) {
    const rel = path.relative(out, file);
    const first = await readFile(path.join(full, rel)), other = await readFile(file);
    if (rel.endsWith('.json')) {
      assert.deepEqual(JSON.parse(other), JSON.parse(first));
      assert.ok(other.length < first.length);
    } else if (rel.endsWith('.png')) {
      assert.ok(other.length <= first.length);
      const src = decodePNG(first), dest = decodePNG(other);
      assert.deepEqual([dest.width, dest.height, dest.data], [src.width, src.height, src.data]);
    } else assert.deepEqual(other, first);
  }
});

test('a sheet of stills has no flipbook and a single named play retains its clock', async t => {
  const dir = await folder(t);
  const draw = ({ dot }) => dot('#abc', 0, 0);
  const result = await sheet(dir, 'tiles', 8, 8, { green: 90, blue: 160 }, draw, { fit: 1 });
  assert.match(result.notes[0], /Shifted every frame by \[1,1\]/);
  assert.deepEqual(result.animations, {});
  const atlas = JSON.parse(await readFile(path.join(dir, 'tiles.atlas.json')));
  assert.ok(!('animations' in atlas) && !('frameTags' in atlas.meta));
  assert.equal(atlas.frames['blue-0'].duration, 160);
  assert.equal(result.files.length, 4);
  assert.equal(pixel(await picture(dir, 'frames/green-0.png'), 1, 1), 'aabbccff');
  const once = await sheet(path.join(dir, 'one'), 'art', 4, 4, { hit: { ms: 91, loop: false } }, draw);
  assert.deepEqual(once.animations, { hit: { frames: 1, duration: 91, loop: false } });
  const gif = decodeGIF(await readFile(path.join(dir, 'one/gifs/hit.gif')));
  assert.equal(gif.loop, null);
  assert.equal(gif.frames[0].delay, 90);
  assert.match(once.notes.join(), /gifs\/hit.gif/);
});

test('a sheet keeps all colours in the PNG and reports any GIF reduction, without a recipe warning', async t => {
  const dir = await folder(t), data = new Uint8ClampedArray(24 * 16 * 4);
  for (let i = 0; i < 24 * 16; i++) data.set([i & 255, i >> 8, 140, 255], 4 * i);
  const r = await sheet(dir, 'many', 24, 16, { fade: [80, 90] }, p => p.data.set(data));
  const frame = await picture(dir, 'frames/fade-0.png');
  assert.deepEqual([...frame.data], [...data]);
  assert.match(r.notes.join(), /shows close colours/);
  assert.doesNotMatch(r.notes.join(), /recipe/);
  assert.equal(decodeGIF(await readFile(path.join(dir, 'gifs/fade.gif'))).frames.length, 2);
});

test('a sheet checks output names and fails as a group on a late collision or GIF error', async t => {
  const dir = await folder(t), out = path.join(dir, 'new');
  const skipped = () => assert.fail('invalid options reached the callback');
  await assert.rejects(sheet(out, '../name', 6, 6, { run: 80 }, skipped), /name/);
  await assert.rejects(sheet(out, 'a', 6, 6, { run: 80 }, skipped, { look: true }), /look/);
  await assert.rejects(sheet(out, 'a', 6, 6, { Run: 80, run: 90 }, skipped), /unique/);
  const paint = ({ dot }, i) => dot('#123', i + 1, 1);
  await assert.rejects(sheet(out, 'a', 6, 6, { run: [80, 90] }, paint, { background: '#fff0' }), /opaque/);
  assert.deepEqual(await readdir(dir), []);
  const existing = path.join(out, 'gifs/run.gif');
  await gif(existing, 6, 6, 180, paint);
  const before = await readFile(existing);
  await assert.rejects(sheet(out, 'a', 6, 6, { run: [80, 90] }, paint), /already exists/);
  assert.deepEqual(await readdir(out), ['gifs']);
  assert.deepEqual(await readdir(path.dirname(existing)), ['run.gif']);
  assert.deepEqual(await readFile(existing), before);
});

test('palette names and suffixes agree with assigned keys, including solid stamps', async t => {
  const dir = await folder(t);
  const names = (await helpText('craft', 'Ink')).match(/^Choose ([^.]+)\./m)[1].replaceAll(',', '').replace(' or ', ' ').split(' ');
  for (const named of [false, true]) {
    const file = path.join(dir, named + '.png');
    await still(file, 52, 13 * names.length, ({ ink, dot, line, stamp, layer, box, oval, arc }) => {
      for (const [j, name] of names.entries()) {
        const y = 6 + 13 * j;
        ink('abcdefg', name);
        ink('z', name);
        ink('rst', name);
        const reflective = ['gold', 'steel', 'copper'].includes(name);
        const paint = named || reflective ? name : 'rst';
        for (let q = 0; q < 7; q++) dot(named ? name + q : 'abcdefg'[q], q, y);
        dot(named ? name : 'z', 3, y - 2);
        if (named) ink({ u: name + '0', v: name, w: name + '6' });
        stamp(2, y + 2, named ? 'uvw' : 'azg');
        layer(named ? name + '0' : 'a', () => oval(paint, 13, y, 4));
        line(paint, [2, 5, 1], 20, y + 3, 24, y - 3, 29, y + 2);
        box(paint, 30, y - 3, 7, 7);
        arc(paint, 44, y, 5, 3);
      }
    });
  }
  assert.deepEqual(await readFile(path.join(dir, 'true.png')), await readFile(path.join(dir, 'false.png')));
});

test('metal paints keep a highlight on a face, a vertical bar and a horizontal bar', async t => {
  const dir = await folder(t);
  for (const name of ['gold', 'copper', 'steel']) {
    const file = name + '.png';
    await still(path.join(dir, file), 44, 32, ({ box, line, ink, dot }) => {
      ink('abcdefg', name);
      for (let i = 0; i < 7; i++) dot('abcdefg'[i], i, 0);
      box(name, 0, 2, 21, 21);
      box('cdf', 0, 24, 10, 8);
      line(name, 7, 28, 5, 28, 25);
      line(name, 7, 15, 28, 21, 28);
    });
    const image = await picture(dir, file);
    const swatch = i => pixel(image, i, 0);
    const row = Array.from({ length: 7 }, (_, i) => swatch(i));
    const shades = (x, y, w, h) => {
      const values = new Set();
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
        values.add(row.indexOf(pixel(image, i, j)));
      }
      return values;
    };
    assert.deepEqual(shades(0, 2, 21, 21), new Set([2, 3, 4, 5, 6]));
    assert.deepEqual(shades(25, 14, 7, 1), new Set([2, 3, 4, 5]));
    assert.deepEqual(shades(17, 25, 1, 7), new Set([2, 3, 4, 5, 6]));
    assert.equal(pixel(image, 20, 22), swatch(3));
    assert.deepEqual(shades(0, 24, 10, 8), new Set([2, 3, 5]));
  }
});


test('registered keys and colours win over a palette or swatch with the same name', async t => {
  const dir = await folder(t);
  await still(path.join(dir, 'priority.png'), 12, 8, ({ ink, box, dot }) => {
    ink('ice', '#123 #456 #789');
    box('ice', 0, 0, 5, 5);
    ink({ ice: '#fed', gold6: '#012', leaf: '#abc' });
    box('ice', 6, 0, 5, 5);
    dot('gold6', 0, 6);
    dot('leaf', 1, 6);
    assert.throws(() => dot('leaf7', 1, 1), /unknown color/);
    assert.throws(() => box('constructor', 0, 0, 1, 1), /unknown color/);
  });
  const image = await picture(dir, 'priority.png');
  assert.equal(pixel(image, 0, 0), '778899ff');
  assert.equal(pixel(image, 2, 2), '445566ff');
  assert.equal(pixel(image, 4, 4), '112233ff');
  assert.equal(pixel(image, 6, 0), 'ffeeddff');
  assert.equal(pixel(image, 10, 4), 'ffeeddff');
  assert.equal(pixel(image, 0, 6), '001122ff');
  assert.equal(pixel(image, 1, 6), 'aabbccff');
});

test('thin curves follow the arch without gaps, extra corners or double alpha', async t => {
  const dir = await folder(t);
  await still(path.join(dir, 'arch.png'), 13, 11, ({ curve }) => {
    curve('#fff8', 1, 1, 9, 6, -5, 11, 9);
  });
  const frame = await picture(dir, 'arch.png');
  const arch = [
    '.............',
    '.............',
    '.....###.....',
    '....#...#....',
    '...#.....#...',
    '...#.....#...',
    '..#.......#..',
    '..#.......#..',
    '.#.........#.',
    '.#.........#.',
    '.............'
  ];
  for (const [y, row] of arch.entries()) for (let x = 0; x < row.length; x++) {
    assert.equal(pixel(frame, x, y), row[x] === '#' ? 'ffffff88' : '00000000', x + ',' + y);
  }
});

test('cubic strokes keep their taper, light and alpha in either direction and across a crop', async t => {
  const dir = await folder(t), widths = Object.freeze([1, 8, 6, 2]);
  await sheet(dir, 'wave', 24, 20, { turn: [90, 90, 90, 90] }, ({ curve, layer }, i) => {
    const offset = i === 2 ? -6 : 0;
    layer(offset, offset, null, () => {
      const c = i === 3 ? '#ddd8' : ['#3458', '#78a8', '#def8'];
      if (i === 1) curve(c, widths, 19.5, 6, 16, 23, 4, -2, 3, 15);
      else curve(c, [2, 6, 8, 1], 3, 15, 4, -2, 16, 23, 19.5, 6);
    });
  });
  const [a, b, c, d] = await Promise.all([0, 1, 2, 3].map(i => picture(dir, `frames/turn-${i}.png`)));
  assert.deepEqual(a, b);
  const tones = new Set();
  for (let y = 0; y < 20; y++) for (let x = 0; x < 24; x++) {
    const color = pixel(a, x, y);
    tones.add(color);
    assert.equal(color.slice(-2), pixel(d, x, y).slice(-2));
    if (x >= 6 && y >= 6) assert.equal(color, pixel(c, x - 6, y - 6));
  }
  assert.deepEqual(tones, new Set(['00000000', '33445588', '7788aa88', 'ddeeff88']));
});

test('curves accept two end widths, retrace a half-pixel row and compose with masks', async t => {
  const dir = await folder(t);
  await still(path.join(dir, 'tail.png'), 16, 14, ({ curve, clip, cut }) => {
    curve('#fff', [5, 1], 3, 3, 7, 3, 11, 3);
    clip(() => curve('#f00', 1, -16384, 3, 16384, 3, -16384, 3, 16384, 3));
    cut(() => curve('#000', 1, 7, 3, 7, 3, 7, 3));
    curve('#ff08', 1, 1, 9.5, 13, 9.5, 13, 9.5, 1, 9.5);
  });
  const frame = await picture(dir, 'tail.png');
  assert.equal(pixel(frame, 3, 1), 'ffffffff');
  assert.equal(pixel(frame, 11, 4), '00000000');
  for (let x = 0; x < 16; x++) {
    assert.equal(pixel(frame, x, 3), x > 0 && x < 12 && x !== 7 ? 'ff0000ff' : '00000000');
    assert.equal(pixel(frame, x, 9), '00000000');
    assert.equal(pixel(frame, x, 10), x > 0 && x <= 10 ? 'ffff0088' : '00000000');
  }
});

test('curves reject incomplete coordinates and invalid brush sizes before writing', async t => {
  const dir = await folder(t);
  const run = (w, ...xy) => still(path.join(dir, 'bad.png'), 8, 8, ({ curve }) => curve('gold', w, ...xy));
  await assert.rejects(run(1, 0, 1, 2, 3), /curve.*controls/);
  await assert.rejects(run(1, 0, 1, 2, 3, 4, 5, 6), /curve.*controls/);
  await assert.rejects(run(1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9), /curve.*controls/);
  await assert.rejects(run(1, 0, 1, NaN, 3, 4, 5), /coordinate/);
  await assert.rejects(run([1, 2, 3], 0, 1, 2, 3, 4, 5, 6, 7), /curve.width/);
  for (const width of [0, 1025, [1], [1, 0], [1, 1.2, 3], [1, , 2]]) {
    await assert.rejects(run(width, 12, 12, 14, 12, 16, 12), /curve.width/);
  }
  assert.deepEqual(await readdir(dir), []);
});

test('flipped clips reflect pixels, attachment points and travel about the runtime pivot', async () => {
  await assert.rejects(preset('coin', { flipX: 1 }), /flipX.*true or false/);
  for (const [name, options] of [
    ['hero', { animation: 'walk' }], ['fox', { animation: 'trot' }],
    ['hero', { animation: 'attack', keyframes: 3 }], ['coin', {}]
  ]) {
    const a = await preset(name, options), b = await preset(name, { ...options, flipX: true });
    assert.deepEqual(b.timing, a.timing);
    assert.deepEqual(b.travel, a.travel?.map(x => x ? -x : 0));
    const w = a.width;
    let start = 0;
    for (const [index, pose] of a.frames.entries()) {
      const frame = b.frameAt(start);
      start += pose.duration;
      assert.equal(b.frames[index], frame);
      assert.equal(frame.name, pose.name);
      if (pose.anchor) assert.deepEqual(frame.anchor, [w - pose.anchor[0], pose.anchor[1]]);
      for (const [point, [x, y]] of Object.entries(pose.points ?? {})) {
        assert.deepEqual(frame.points[point], [w - x, y]);
        assert.equal(frame.points[point][0] - frame.anchor[0], pose.anchor[0] - x);
      }
      for (let y = 0; y < a.height; y++) for (let x = 0; x < w; x++) {
        const i = (w * y + x) * 4, j = (w * y + w - 1 - x) * 4;
        for (let k = 0; k < 4; k++) assert.equal(frame.data[i + k], pose.data[j + k]);
      }
    }
  }
});

test('transparent preset frames preserve the foreground, even with a painted sky or simulated background', async () => {
  await assert.rejects(preset('flag', { transparent: 'true' }), /transparent.*true or false/);
  for (const name of ['flag', 'quarry-blast', 'shrine', 'coin']) {
    const source = await preset(name), cutout = await preset(name, { transparent: true });
    assert.deepEqual(cutout.timing, source.timing);
    assert.equal(cutout.duration, source.duration);
    for (const [index, frame] of cutout.frames.entries()) {
      const original = source.frames[index];
      assert.equal(frame.name, original.name);
      let blank = 0, visible = 0;
      for (let i = 0; i < frame.data.length; i += 4) {
        if (!frame.data[i + 3]) blank++;
        else {
          visible++;
          for (let k = i; k < i + 4; k++) assert.equal(frame.data[k], original.data[k]);
        }
      }
      assert.ok(blank && visible);
      if (name === 'coin') assert.deepEqual(frame.data, original.data);
      else assert.ok(original.data.every((v, i) => i % 4 !== 3 || v === 255));
    }
  }
});

test('a single preset keyframe keeps the flare with the whole clock, leaving frames:1 on the opening pose', async () => {
  const name = 'frost-nova';
  const all = await preset(name), first = await preset(name, { frames: 1 }), still = await preset(name, { keyframes: 1 });
  assert.deepEqual(first.frames[0].data, all.frames[0].data);
  assert.deepEqual(still.timing, { ms: [all.duration], loop: false });
  const lit = f => f.data.reduce((total, x, i) => total + (i % 4 === 3 ? x : 0), 0);
  assert.ok(lit(still.frames[0]) > 5 * lit(first.frames[0]));
  const source = all.frames.find(f => f.name === still.frames[0].name);
  assert.deepEqual(still.frames[0], { ...source, duration: all.duration });
  assert.equal(still.frameAt(1e7), still.frames[0]);
  assert.equal(still.frameAt(-1), still.frames[0]);
});

test('adaptive preset timing groups whole occurrences, retaining the selected pose and the one-shot end state', async () => {
  for (const [name, animation, count] of [['fox', 'walk', 4], ['hero', 'attack', 3], ['sprite-walk', 'idle', 2]]) {
    const full = await preset(name, { animation }), cut = await preset(name, { animation, keyframes: count });
    assert.equal(cut.frames.length, count);
    assert.equal(cut.duration, full.duration);
    assert.equal(cut.timing.loop, full.timing.loop);
    assert.equal(cut.travel, undefined);
    assert.notDeepEqual(cut.frames[0].data, cut.frames[1].data);
    let elapsed = 0, source = 0;
    for (const [i, f] of cut.frames.entries()) {
      const start = source;
      let time = 0;
      while (time < f.duration) time += full.frames[source++].duration;
      assert.equal(time, cut.timing.ms[i]);
      const kept = full.frames.slice(start, source).find(original => original.name === f.name);
      assert.deepEqual(f, { ...kept, duration: time });
      assert.equal(cut.frameAt(elapsed), f);
      elapsed += time;
      assert.equal(cut.frameAt(elapsed - .01), f);
    }
    assert.equal(elapsed, full.duration);
    assert.equal(cut.frameAt(elapsed), cut.frames[cut.timing.loop ? 0 : count - 1]);
    if (!full.timing.loop) assert.deepEqual(cut.frames.at(-1).data, full.frames.at(-1).data);
  }
  const fox = await preset('fox', { animation: 'walk', keyframes: 20 });
  assert.equal(fox.frames.length, 12);
  assert.equal(fox.travel.length, 13);
  await assert.rejects(preset('coin', { frames: 4, keyframes: 2 }), /choose frames or keyframes/);
  await assert.rejects(preset('ground', { keyframes: 3 }), /keyframes.*tile set/);
  for (const keyframes of [false, 0, 3.5, 257]) await assert.rejects(preset('coin', { keyframes }), /keyframes/);
});

test('adaptive timing can omit a clear tail, retain a brief change and handle entirely clear crops', async () => {
  const { keyPoses } = await import('../src/draw-poses.js');
  const frame = (a, duration = 60) => ({ width: 1, height: 1, duration, data: Uint8Array.of(255, 0, 0, a) });
  const fade = [frame(255), frame(128), frame(50), frame(0), frame(0)];
  const three = keyPoses(fade, 3, false);
  assert.deepEqual(three, [frame(255), frame(128), frame(50, 180)]);
  const four = keyPoses(fade, 4, false);
  assert.equal(four.filter(f => f.data[3]).length, 3);
  const blank = keyPoses([frame(0), frame(0), frame(0)], 2, true);
  assert.equal(blank.length, 2);
  assert.equal(blank[0].duration + blank[1].duration, 180);
  const blink = keyPoses([frame(128, 200), frame(255, 50), frame(128, 200), frame(128, 200)], 2, true);
  assert.equal(blink.length, 2);
  assert.equal(new Set(blink.map(f => f.data[3])).size, 2);
});

test('tilting an oval keeps the full reflection across a crop and under equivalent turns', async t => {
  const dir = await folder(t);
  async function sample(name, x, y, ...shape) {
    await still(path.join(dir, name), 25, 25, ({ oval }) => oval('gold', x, y, ...shape));
    return picture(dir, name);
  }
  const tilted = await sample('tilt.png', 12, 12, 10, 3, 34);
  assert.equal(pixel(tilted, 6, 7), 'fffbd8ff');
  assert.equal(pixel(tilted, 12, 12), 'ffc940ff');
  assert.equal(pixel(tilted, 18, 16), 'c45522ff');
  assert.equal(pixel(tilted, 18, 7), '00000000');
  assert.deepEqual(await sample('swap.png', 12, 12, 3, 10, 124), tilted);
  assert.deepEqual(await sample('reverse.png', 12, 12, 10, 3, -146), tilted);
  assert.deepEqual(await sample('quarter.png', 12, 12, 3, 10, 90), await sample('flat.png', 12, 12, 10, 3));
  assert.deepEqual(await sample('round.png', 12, 12, 8, 8, -32.5), await sample('disk.png', 12, 12, 8));
  const cropped = await sample('part.png', 3, 5, 10, 3, 34);
  for (let y = 0; y < 18; y++) for (let x = 0; x < 16; x++) {
    assert.equal(pixel(cropped, x, y), pixel(tilted, x + 9, y + 7));
  }
});

test('tilted hairlines reach both tips with no skipped or double-painted pixels', async t => {
  const dir = await folder(t);
  await still(path.join(dir, 'hair.png'), 191, 191, p => {
    const { oval, data } = p;
    assert.throws(() => oval('#fff', 1, 2, 1, 2, NaN), /angle/);
    assert.throws(() => oval('#fff', 1, 2, 1, -2, 24), /radii/);
    for (const r of [0, 1]) for (const angle of [7, 17.5, 34, 55, 81, 96, 102.5, 135, 164]) {
      data.fill(0);
      oval('#fee8', 95, 95, 92, r, angle);
      const across = angle < 45 || angle > 135;
      let last, slices = 0;
      for (let i = 0; i < 191; i++) {
        let start, end;
        for (let j = 0; j < 191; j++) {
          const a = data[4 * (across ? i + j * 191 : j + i * 191) + 3];
          if (!a) continue;
          assert.equal(a, 136);
          start ??= j;
          end = j;
        }
        if (start === undefined) continue;
        if (last) assert.ok(i === last.i + 1 && start <= last.end + 1 && end >= last.start - 1);
        last = { i, start, end };
        slices++;
      }
      assert.ok(slices >= 131);
    }
  });
});

test('a procedural walk plants both feet against signed travel on an uneven native clock', async t => {
  const file = path.join(await folder(t), 'walk.gif');
  const ms = [85, 70, 95, 75, 40, 95, 60, 80], poses = [];
  await gif(file, 32, 20, ms, ({ dot, step, travel, wave }, i, key, at) => {
    assert.equal(at, ms.slice(0, i).reduce((a, b) => a + b, 0));
    const dx = travel(19);
    assert.equal(dx, Math.round(at * 19 / 600));
    assert.equal(travel(-19), -dx + 0);
    const feet = [0, .5].map(offset => {
      const [x, y] = step(15, 16, 19, 4, offset);
      assert.deepEqual(step(15, 16, -19, 4, offset), [30 - x, y]);
      assert.deepEqual(step(15, 16, 19, 4, offset - 1), [x, y]);
      dot('steel', x, y);
      return [x + dx, y];
    });
    poses.push(feet);
    if (!i) assert.equal(wave(2, 1, .25), 2);
    dot('copper', 15, 8 + wave(2, 2));
  });
  assert.equal(poses.length, 8);
  for (const [i, feet] of poses.entries()) {
    const front = i < 4 ? 0 : 1;
    assert.equal(feet[front][1], 16);
    assert.equal(feet[front][0], 20 + 9 * front);
    if (i) assert.ok(feet[1 - front][1] < 16);
  }
  assert.equal(poses[0][1][0] + 19, poses.at(-1)[1][0]);
  assert.deepEqual(decodeGIF(await readFile(file)).frames.map(f => f.delay), [90, 70, 90, 80, 40, 90, 60, 80]);
});

test('a fraction of a turn preserves contact and half-pixel rounding on either side of zero', async t => {
  const dir = await folder(t);
  const timing = { thirds: [110, 110, 110], tenths: [44, 22, 484] };
  await sheet(dir, 'feet', 16, 16, timing, ({ step, dot }, i, key) => {
    if (key === 'thirds') {
      for (const off of [0, -1, 1]) {
        if (i === 0) assert.deepEqual(step(8, 12, 15, 3, 1 / 3 + off, 1 / 3), [5, 12]);
        if (i === 1) assert.deepEqual(step(8, 12, 5, 3, 2 / 3 + off, 1 / 3), [8, 12]);
      }
    } else {
      // At 44 ms the foot has completed exactly .08 + .14 turns.
      const foot = step(8, 12, 5, 3, .14, .22);
      assert.equal(foot[1] === 12, i < 2);
    }
    dot('navy', 5 + i, 5);
  });
});

test('short stances have flight, motion restarts by clip and a still samples time zero', async t => {
  const dir = await folder(t), timing = { run: Array(8).fill(60), wait: 500 };
  const seen = [];
  await sheet(dir, 'test', 32, 19, timing, ({ dot, step, travel, wave }, i, name) => {
    if (!i) assert.deepEqual([wave(), travel(16)], [0, 0]);
    const a = step(14, 15, 16, 4, 0, .25), b = step(14, 15, 16, 4, .5, .25);
    if (name === 'run') seen.push([wave(1, 2), a[1] === 15 || b[1] === 15]);
    dot('ruby', ...a);
    dot('blue', ...b);
  });
  assert.deepEqual(seen, [[0,true], [1,true], [0,true], [-1,false], [0,true], [1,true], [0,true], [-1,false]]);
  await still(path.join(dir, 'start.png'), 32, 19, ({ dot, wave, travel, step }) => {
    assert.equal(wave(2, 1, -.25), -2);
    assert.equal(travel(-7), 0);
    assert.deepEqual(step(12, 10, 16, 2), [16, 10]);
    for (const bad of [Infinity, '0', null]) {
      assert.throws(() => wave(2, bad), /wave.cycles/);
      assert.throws(() => step(0, 0, 16, 2, bad), /step.offset/);
    }
    for (const stance of [0, 1, -1, 1.1]) assert.throws(() => step(0, 0, 2, 1, 0, stance), /stance/);
    assert.throws(() => step(0, 0, 24, 0), /lift/);
    assert.throws(() => step(0, 0, 1.5, 1), /distance/);
    assert.throws(() => travel(NaN), /distance/);
    dot('steel', ...step(12, 10, 16, 2));
  });
});

test('the Footsteps example keeps a repeating ground and eight distinct poses', async t => {
  const guide = await helpText('craft', 'Footsteps', 'cli');
  const file = path.join(await folder(t), 'march.gif');
  const example = guide.split('```js\n')[1].split('```')[0].replace("'march.gif'", 'process.argv[1]');
  execFileSync(process.execPath, ['--input-type=module', '-e', example, file], { cwd: new URL('../', import.meta.url) });
  const { width, height, frames, loop } = decodeGIF(await readFile(file));
  assert.deepEqual([width, height, loop], [128, 112, 0]);
  assert.deepEqual(frames.map(f => f.delay), Array(8).fill(90));
  assert.equal(new Set(frames.map(f => f.pixels.slice(0, width * 100).join())).size, 8);
  frames.forEach(({ pixels }, i) => {
    for (let x = 0; x < 32; x++) assert.equal(pixels[104 * width + 4 * x] !== 'clear', (x + 3 * i) % 8 === 4);
  });
});

test('contain keeps a whole jump, the timing and intentional holds even across clips', async t => {
  const dir = await folder(t), timing = { leap: { ms: [60, 100, 80, 110], loop: false }, still: 90 };
  let calls = 0;
  const draw = ({ box }, i, key) => {
    calls++;
    const y = key === 'still' ? 3 : [7, -2, -2, 6][i];
    box('#39b', 2, y, 3, 2);
  };
  const result = await sheet(dir, 'jump', 10, 10, timing, draw, { contain: 1 });
  assert.equal(calls, 5);
  assert.deepEqual(result.notes, ['Fitted leap[1], leap[2] separately for a 1 px margin. Check alignment.']);
  const atlas = JSON.parse(await readFile(path.join(dir, 'jump.atlas.json')));
  assert.equal(atlas.animations.leap.loop, false);
  assert.deepEqual(atlas.animations.leap.frames.map(name => atlas.frames[name].duration), timing.leap.ms);
  for (const [i, top] of [7, 1, 1, 6, 3].entries()) {
    const img = await picture(dir, i < 4 ? `frames/leap-${i}.png` : 'frames/still-0.png');
    for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) {
      const painted = y >= top && y < top + 2 && x >= 2 && x < 5;
      assert.equal(pixel(img, x, y), painted ? '3399bbff' : '00000000');
    }
  }
});

test('contain matches either neighbour on a shared seam only if poses stay distinct', async t => {
  const dir = await folder(t);
  const draw = mark => ({ ink, stamp, dot }, i) => {
    ink('abc', '#100 #200 #300');
    stamp(0, 3, i ? 'abbc' : 'aabc');
    if (mark) dot(i ? '#1f2' : '#32f', 0, 1);
  };
  const original = await sheet(dir, 'original', 5, 6, { walk: [80, 90] }, draw(false), { contain: 1 });
  assert.match(original.notes[0], /Kept the original/);
  for (let i = 0; i < 2; i++) assert.equal(pixel(await picture(dir, 'frames/walk-' + i + '.png'), 1, 3), i ? '220000ff' : '110000ff');
  const dest = path.join(dir, 'marked');
  const fitted = await sheet(dest, 'unit', 5, 6, { walk: [80, 90] }, draw(true), { contain: 1 });
  assert.match(fitted.notes[0], /Removed 1 vertical seam/);
  for (let i = 0; i < 2; i++) {
    const img = await picture(dest, 'frames/walk-' + i + '.png');
    assert.deepEqual([0,1,2,3,4].map(x => pixel(img, x, 3)), ['00000000', '110000ff', '220000ff', '330000ff', '00000000']);
    assert.equal(pixel(img, 1, 1), i ? '11ff22ff' : '3322ffff');
  }
});

test('contain trims the same columns in a fixed platform below moving stripes, in either orientation', async t => {
  const dir = await folder(t);
  for (const vertical of [true, false]) {
    const dest = path.join(dir, String(vertical)), [w, h] = vertical ? [7, 6] : [6, 7];
    const result = await sheet(dest, 'stripes', w, h, { move: [80, 100] }, ({ ink, dot }, i) => {
      // To preserve every run, a common seam must take column 1 then
      // column 3. Independent trims change the middle bands of row 2.
      ink('abcde', '#100 #200 #300 #400 #500');
      const rows = i ? ['abbcde', 'abcdde', 'abbccd', 'd'] : ['aabcde', 'abccde', 'abbccd', 'c'];
      rows.forEach((row, y) => [...row].forEach((c, x) => vertical ? dot(c, x, y + 1) : dot(c, y + 1, x)));
    }, { contain: 1 });
    assert.match(result.notes[0], vertical ? /Removed 1 vertical seam/ : /Removed 1 horizontal seam/);
    for (let i = 0; i < 2; i++) {
      const image = await picture(dest, `frames/move-${i}.png`);
      const at = (x, y) => vertical ? pixel(image, x, y) : pixel(image, y, x);
      const expected = ['.......', '.12345.', '.12345.', '.12234.', i ? '.4.....' : '.3.....', '.......'];
      expected.forEach((row, y) => [...row].forEach((c, x) =>
        assert.equal(at(x, y), c === '.' ? '00000000' : c + c + '0000ff')));
    }
  }
});

test('a wider shared trim stops at an alpha edge on both ends of the step', async t => {
  const dir = await folder(t);
  const r = await sheet(dir, 'gap', 7, 6, { move: [80, 100] }, ({ ink, stamp }, i) => {
    ink('abcde', '#100 #200 #300 #400 #500');
    stamp(0, 1, i ? 'abbcde abcdde abbccd d.....' : 'aa.bc. abc..e abbccd c.....');
  }, { contain: 1 });
  assert.match(r.notes[0], /Kept the original/);
  const image = await picture(dir, 'frames/move-0.png');
  assert.equal(pixel(image, 0, 1), '110000ff');
  assert.equal(pixel(image, 2, 1), '00000000');
});

test('contain keeps the original group if a late pose fails or two independent shifts would collide', async t => {
  const dir = await folder(t);
  for (const [name, wide] of [['collision', false], ['stripe', true]]) {
    const draw = ({ dot }, i) => {
      if (i < 2) dot('#c89', i === 0 ? -1 : 8, 4);
      else if (!wide) dot('#c89', 1, 4);
      else for (let x = 0; x < 9; x++) dot(x % 2 ? '#447' : '#3fa', x, 4);
    };
    const options = { scale: 1 };
    const file = path.join(dir, name + '.gif'), original = path.join(dir, name + '-before.gif');
    const r = await gif(file, 9, 9, [70, 80, 90], draw, { ...options, contain: 1 });
    assert.match(r.notes[0], /Kept the original/);
    await gif(original, 9, 9, [70, 80, 90], draw, options);
    assert.deepEqual(await readFile(file), await readFile(original));
  }
});

test('contain respects its guard, reports large groups and checks options before drawing', async t => {
  const dir = await folder(t);
  const file = path.join(dir, 'edge.png'), edge = (p, x) => p.box('#ff36', x, 2, 6, 1);
  const r = await still(file, 9, 7, p => edge(p, -3), { contain: 1 });
  assert.match(r.notes[0], /Shifted the drawing by \[4,0\]/);
  const moved = await picture(dir, 'edge.png');
  for (let x = 1; x < 7; x++) assert.equal(pixel(moved, x, 2), 'ffff3366');
  const stopped = await still(path.join(dir, 'guard.png'), 9, 7, p => edge(p, -4), { contain: 1 });
  assert.match(stopped.notes[0], /Kept the original.*5\+ px at the left/);
  const changes = await gif(path.join(dir, 'five.gif'), 12, 10, Array(5).fill(90),
    (p, i) => p.dot('#391', i % 2 ? -1 : 12, 2 + i), { contain: 1 });
  assert.match(changes.notes[0], /gif\[0\], gif\[1\], gif\[2\] and 2 more separately/);
  const fail = () => assert.fail('unreachable');
  for (const contain of [-1, 4, true, null, 1.5]) await assert.rejects(still(file, 9, 7, fail, { contain }), /contain/);
  for (const other of ['margin', 'fit']) await assert.rejects(sprite(dir, 'name', 9, 7, { run: [60] }, fail, { contain: 1, [other]: 0 }), /use contain alone/);
});

test('distinct reports a repeated loop end between framing and GIF notes without touching playback', async t => {
  const dir = await folder(t), ms = [10, 80, 90], options = { contain: 1 };
  const draw = ({ dot }, i) => dot('#fcc', i % 2, 3);
  const one = await gif(path.join(dir, 'one.gif'), 8, 8, ms, draw, options);
  const two = await gif(path.join(dir, 'two.gif'), 8, 8, ms, draw, { ...options, distinct: true });
  assert.deepEqual(await readFile(one.file), await readFile(two.file));
  assert.equal(two.frames, 3);
  assert.match(one.notes[0], /Shifted every frame/);
  assert.match(one.notes[1], /20 ms minimum/);
  assert.deepEqual(two.notes, [one.notes[0], 'Repeated poses in gif[2] = [0]. Check for unintended holds.', one.notes[1]]);
});

test('distinct starts over per clip, ignores hidden RGB and limits its report', async t => {
  const dir = await folder(t);
  const draw = ({ dot, data }, i, key) => {
    dot('ruby', 3, key === 'walk' ? 2 + i : 2 + i % 2);
    data[0] = i;
  };
  const clips = { a: 60, walk: [50, 60], b: [80, 80], run: [80, 80, 80, 80, 80, 80], idle: [70, 80, 70] };
  const r = await sheet(dir, 'unit', 8, 8, clips, draw, { distinct: true });
  assert.deepEqual(r.notes, ['Repeated poses in run[2] = [0], run[3] = [1], run[4] = [0], and 2 more. Check for unintended holds.']);
  const quiet = await sprite(path.join(dir, 'game'), 'unit', 8, 8, { a: 60, walk: [50, 60], b: [80, 80] }, draw, { distinct: true });
  assert.deepEqual(quiet.notes, []);
});

test('distinct compares native frames, including low alpha and the final crop', async t => {
  const dir = await folder(t), ms = [60, 70];
  const tiny = ({ dot }, i) => {
    dot('#bee', 2, 2);
    dot(i ? '#abc1' : '#abc2', 3, 3);
  };
  const a = await gif(path.join(dir, 'tiny.gif'), 8, 8, ms, tiny, { distinct: true });
  assert.ok(!a.notes.some(note => note.includes('Repeated poses')));
  const r = await sprite(path.join(dir, 'game'), 'unit', 8, 8, { fall: ms }, ({ dot }, i) => {
    dot('#bee', 2, 2);
    dot('#abc', -1, i);
    dot('#def', 8, 3);
  }, { margin: 1, distinct: true });
  assert.match(r.notes[0], /Kept the original position/);
  assert.match(r.notes[1], /fall\[1\] = \[0\]/);
});

test('distinct is a boolean clip option checked before painting', async t => {
  const dir = await folder(t), fail = () => assert.fail('unexpected paint');
  for (const distinct of [0, 1, null, 'false']) {
    await assert.rejects(gif(path.join(dir, 'x.gif'), 8, 8, [50, 60], fail, { distinct }), /distinct/);
  }
  await assert.rejects(still(path.join(dir, 'x.png'), 8, 8, fail, { distinct: true }), /distinct/);
  const r = await sheet(dir, 'unit', 8, 8, { idle: [80, 80] }, ({ dot }) => dot('gold', 3, 3), { distinct: false });
  assert.deepEqual(r.notes, []);
});

test('four-point glints and zero-radius stars blend just once, including the centre', async t => {
  const dir = await folder(t);
  await still(path.join(dir, 'glint.png'), 11, 9, ({ star }) => {
    star('#fe68', 4, 4, 3, 4, 0);
    star('steel', 9, 1, 0);
  });
  const image = await picture(dir, 'glint.png');
  for (let y = 0; y < 9; y++) for (let x = 0; x < 11; x++) {
    const cross = (x === 4 || y === 4) && Math.abs(x - 4) + Math.abs(y - 4) <= 3;
    const expected = cross ? 'ffee6688' : x === 9 && y === 1 ? 'fffff1ff' : '00000000';
    assert.equal(pixel(image, x, y), expected);
  }
});

test('star facets survive one sector of rotation, a layer shift and cropping on either side', async t => {
  const dir = await folder(t);
  for (const [tips, r, angle, color] of [[5, 10, -90, 'gold'], [4, 8, 22.5, 'ice'], [7, 11, 12, ['#a41','#f94','#ffc']]]) {
    const file = n => path.join(dir, tips + '-' + n + '.png');
    const full = turn => ({ star }) => star(color, 13, 13, r, tips, r * .45, turn);
    await still(file(0), 27, 27, full(angle));
    await still(file(1), 27, 27, full(angle + 360 / tips));
    assert.deepEqual(await readFile(file(1)), await readFile(file(0)));
    const original = decodePNG(await readFile(file(0)));
    assert.ok(new Set(Array.from({ length: 27 * 27 }, (_, i) => pixel(original, i % 27, Math.floor(i / 27)))).size >= 4);
    for (const offset of [1, 10]) {
      await still(file(offset + 1), 15, 12, p => p.layer(-offset, -offset, null, () => full(angle)(p)));
      const cropped = decodePNG(await readFile(file(offset + 1)));
      for (let y = 0; y < 12; y++) for (let x = 0; x < 15; x++) {
        assert.equal(pixel(cropped, x, y), pixel(original, x + offset, y + offset));
      }
    }
  }
});

test('an even star has the same outline on opposite rays, with quarter turns on multiples of four', async t => {
  const dir = await folder(t), size = 35;
  const cases = [[6,7,7,9],[8,9,9,15],[10,6,2.7,45],[20,11.5,5,22.5],[32,6.5,2.9,0]];
  for (const [tips, r, inner, angle] of cases) {
    const file = path.join(dir, tips + '.png');
    await still(file, size, size, ({ star }) => star('#9eb9', 17, 17, r, tips, inner, angle));
    const im = decodePNG(await readFile(file));
    assert.equal(pixel(im, 17, 17), '99eebb99');
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const ink = pixel(im, x, y);
      assert.ok(ink === '00000000' || ink === '99eebb99');
      assert.equal(pixel(im, 34 - x, 34 - y), ink);
      if (tips % 4 === 0) assert.equal(pixel(im, y, 34 - x), ink);
    }
  }
});

test('star validates the rays and angles even outside the canvas', async t => {
  const dir = await folder(t);
  await still(path.join(dir, 'star.png'), 5, 5, ({ star }) => {
    for (const [args, error] of [[[-1], /radius/], [[1,2], /tips/], [[1,33], /tips/], [[1,3.5], /tips/],
      [[2,5,3], /inner/], [[2,5,-1], /inner/], [[3,5,1,NaN], /angle/]]) {
      assert.throws(() => star('rose', -20, 15, ...args), error);
    }
    star('rose', 2, 2, 2);
  });
});

test('orbit samples native frame times and restarts each clip at its right edge', async t => {
  const dir = await folder(t);
  const timing = { lap: Array(12).fill(50), unequal: [75, 225, 150, 150] };
  const lap = [[2,0], [2,1], [1,2], [0,2], [-1,2], [-2,1], [-2,0], [-2,-1], [-1,-2], [0,-2], [1,-2], [2,-1]];
  const other = [[3,0], [2,1], [-3,0], [0,-1]];
  const result = await sheet(dir, 'float', 12, 12, timing, ({ layer, dot, orbit }, i, key) => {
    const [x,y] = key === 'lap' ? orbit(2) : orbit(3,1);
    assert.deepEqual([x,y], (key === 'lap' ? lap : other)[i]);
    if (key === 'unequal' && i === 1) assert.deepEqual(orbit(8), [6,6]); // native onset at 75 ms
    if (key === 'lap') {
      assert.deepEqual(orbit(2,2,-1), lap[(12 - i) % 12]);
      assert.deepEqual(orbit(2,2,1,1.25), lap[(i + 3) % 12]);
      assert.deepEqual(orbit(2,0,2), [lap[2 * i % 12][0], 0]);
      assert.deepEqual(orbit(2,2,1,-.5), lap[(i + 6) % 12]);
    }
    layer(x,y,null,()=>dot('gold',6,6));
  }, { distinct: true });
  assert.equal(result.notes.length, 1);
  assert.match(result.notes[0], /unequal.*75→80/);
  const { frames } = decodeGIF(await readFile(path.join(dir,'gifs/lap.gif')));
  for (const [i,[x,y]] of lap.entries()) {
    assert.notEqual(frames[i].pixels[(y + 6) * 4 * 48 + (x + 6) * 4], 'clear');
  }
});

test('orbit rounds half steps symmetrically and accepts a fixed position on a still', async t => {
  await still(path.join(await folder(t), 'fixed.png'), 8, 8, ({ orbit, dot }) => {
    assert.deepEqual(orbit(), [1,0]);
    assert.deepEqual(orbit(.5,.5,0,-.25), [0,-1]);
    assert.deepEqual(orbit(1,1,0,1/12), [1,1]);
    assert.deepEqual(orbit(1,1,0,7/12), [-1,-1]);
    assert.deepEqual(orbit(0), [0,0]);
    for (const n of [-1, 16385, NaN, null]) {
      assert.throws(() => orbit(n), /orbit.rx/);
      assert.throws(() => orbit(1,n), /orbit.ry/);
    }
    assert.throws(() => orbit(1,1,1025), /orbit.cycles/);
    assert.throws(() => orbit(1,1,0,Infinity), /orbit.offset/);
    dot('ruby', ...orbit(4,4,0,.125));
  });
});


test('opaque rows keep both clipped ends, clear reused groups and respect alpha and masks', async t => {
  const dir = await folder(t), w = 20, h = 13, seen = [];
  await sheet(dir, 'rows', w, h, { a: [90,110] }, (p, pose) => {
    const box = pose ? (c,x,y,width,height) => {
      for (let v = 0; v < height; v++) for (let u = 0; u < width; u++) p.dot(c, x + u, y + v);
    } : p.box;
    p.ink('ab', 'af321d 1d32af');
    p.layer(-3,2,'navy0',() => {
      box('a', 1,-1,13,4);
      box('b', 11,1,16,3);
      box('gold6', 8,2,1,1);
      box('snow6', 7,7,0,4);
      box('#fff', -7,2,3,5);
      box('#fff', 30,0,4,6);
      p.layer(1,-1,null,()=>box('a',5,4,1,6));
    });
    // Marks at opposite corners would expose any paint left in a pooled buffer.
    p.layer(null,() => {
      box('b',0,0,1,1);
      box('b',19,12,1,1);
      p.clip(()=>box('#69f8', 17,9,3,4));
    });
    p.cut(()=>box('a',12,0,2,13));
    box('#60de7a80',6,2,4,2);
    p.glow('a',13,10,2,.5);
    seen.push(p.data.slice());
  });
  assert.deepEqual(seen[0], seen[1]);
  const at = (x,y) => Array.from(seen[0].subarray((y*w+x)*4,(y*w+x)*4+4));
  assert.deepEqual(at(0,1), [175,50,29,255]);
  assert.deepEqual(at(19,5), [29,50,175,255]);
  assert.deepEqual(at(12,3), [0,0,0,0]);
  assert.deepEqual(at(13,10), [175,50,29,128]);
  assert.deepEqual(at(4,9), [11,6,32,255]);
  assert.deepEqual(at(5,9), [0,0,0,0]);
});

test('an eye keeps a dark pupil and rim, a glass orb transmits light and a blink leaves just a lid', async t => {
  const dir = await folder(t);
  await still(path.join(dir, 'eye.png'), 26, 11, ({ eye, orb }) => {
    eye('blue', 5, 5, 4, 4);
    orb('blue', 15, 5, 4);
    eye('coal0', 22, 3);
    eye('blue', 22, 9, 2, 0);
  });
  const image = await picture(dir, 'eye.png'), at = (x, y) => pixel(image, x, y);
  const lid = '100b29ff', shine = 'f1fffeff';
  for (const x of [5, 15]) {
    assert.equal(at(x - 1, 3), shine);
    assert.equal(at(x, 8), 'a4e9faff');
    for (const [i, j] of [[-4, 0], [3, -3], [0, 4], [4, 0], [0, -4]]) assert.equal(at(x + i, 5 + j), lid);
    assert.equal(at(x - 4, 1), '00000000');
  }
  assert.equal(at(5, 5), lid);
  assert.equal(at(15, 5), '66b5edff');
  assert.equal(at(22, 2), 'ffffffff');
  assert.equal(at(22, 3), '000000ff');
  for (let i = 20; i <= 24; i++) {
    assert.equal(at(i, 9), lid);
    for (const j of [8, 10]) assert.equal(at(i, j), '00000000');
  }
});

test('an eye and an orb respect custom inks, clipping and single coverage even at a reflection', async t => {
  const dir = await folder(t);
  for (const brush of ['eye', 'orb']) {
    const render = async (size, start) => {
      const name = brush + size + '.png';
      await still(path.join(dir, name), size, size, p => {
        p.ink('ice', '#3218 #5438 #fed8');
        p.layer(start, start, null, () => p[brush]('ice', 1, 1, 6, 7));
      });
      return picture(dir, name);
    };
    const big = await render(19, 8), clipped = await render(10, 0);
    const inks = new Set();
    for (let j = 0; j < 19; j++) for (let i = 0; i < 19; i++) {
      const rgba = pixel(big, i, j);
      if (i >= 8 && i < 18 && j >= 8 && j < 18) assert.equal(rgba, pixel(clipped, i - 8, j - 8));
      if (rgba !== '00000000') inks.add(rgba);
    }
    assert.deepEqual(inks, new Set(['33221188', '55443388', 'ffeedd88']));
  }
  await still(path.join(dir, 'custom.png'), 8, 7, ({ eye, orb, ink }) => {
    ink({ gold: '#5208' });
    eye('gold', 2, 3, 2, 3);
    orb('gold', 6, 3, 0);
    for (const brush of [eye, orb]) {
      assert.throws(() => brush('gold', -50, 1, -1), /nonnegative/);
      assert.throws(() => brush('gold', 1, 1, 2, -1), /nonnegative/);
      assert.throws(() => brush('gold', 1, 1, Infinity), /coordinate/);
      assert.throws(() => brush(['gold'], -1, -1, 1), /shadow/);
    }
  });
  const image = await picture(dir, 'custom.png');
  assert.equal(pixel(image, 1, 2), 'ffffff88');
  assert.equal(pixel(image, 2, 3), '55220088');
  assert.equal(pixel(image, 6, 3), '55220088');
});

test('tween follows native frame onsets and only lands before a final hold on a single play', async t => {
  const dir = await folder(t), ms = [40, 10, 60, 90], shots = [];
  await sheet(dir, 'chase', 25, 4, { run: ms, land: { ms, loop: false } }, ({ tween, dot }, i, key, elapsed) => {
    const x = tween(0, key === 'run' ? 20 : 22);
    shots.push([elapsed, x, tween(-2, 12, 'linear', 1, 3)]);
    dot('#ff5', x + 1, 2);
  });
  assert.deepEqual(shots, [
    [0, 0, -2], [40, 4, -2], [50, 5, 0], [110, 11, 12],
    [0, 0, -2], [40, 8, -2], [50, 10, 0], [110, 22, 12]
  ]);
  for (const [key, x] of [['run', 12], ['land', 23]]) {
    assert.equal(pixel(await picture(dir, 'frames/' + key + '-3.png'), x, 2), 'ffff55ff');
  }
  const phase = [];
  await gif(path.join(dir, 'timed.gif'), 5, 5, { ms: [15, 85, 910], loop: false }, ({ tween, dot }, i) => {
    phase.push(tween());
    dot('#ff5', 2, i + 1);
  });
  assert.deepEqual(phase, [0, .15, 1]);
});

test('tween clamps its time window, keeps fractional positions and shares the easing presets', async t => {
  const dir = await folder(t), values = [], modes = ['linear', 'in', 'out', 'inOut', 'hold', 'overshoot', 'bounce'];
  await gif(path.join(dir, 'turn.gif'), 6, 2, [70, 40, 120, 80, 80, 90], ({ tween, dot }, i) => {
    values.push(modes.map(mode => tween(0, 32, mode, 1, 4)));
    assert.equal(tween(3, 0, 'linear', 2, 4), [3, 3, 3, 1.2, 0, 0][i]);
    for (const [args, error] of [
      [[NaN, 3], /tween.from/], [[3, null], /tween.to/], [[3, 4, 'fast'], /tween.mode/],
      [[1, 2, 'in', .1], /tween.start/], [[1, 2, 'in', 0, 7], /tween.end/],
      [[1, 2, 'in', 4, 3], /after/], [[3, 2, 'in', 1, 1], /after/]
    ]) assert.throws(() => tween(...args), error);
    dot('#fff', i, 0);
  });
  assert.deepEqual(values[0], modes.map(() => 0));
  assert.deepEqual(values[1], values[0]);
  assert.deepEqual(values[4], modes.map(() => 32));
  assert.deepEqual(values[5], values[4]);
  assert.equal(values[2][0], 32 / 6);
  assert.equal(values[3][4], 0);
  assert.ok(values[2][1] < values[2][0] && values[2][0] < values[2][2]);
  assert.ok(values[3][3] > values[3][0]);
  assert.ok(values[3][5] > 32);
  assert.ok(values[3][6] > 0 && values[3][6] < 32);
  const pose = ({ tween, dot }) => {
    assert.equal(tween(3, 7), 3);
    dot('#f00', 1, 1);
  };
  await still(path.join(dir, 'single.png'), 3, 3, pose);
  await gif(path.join(dir, 'single.gif'), 3, 3, { ms: 90, loop: false }, pose);
});

test('the default drawing writer delivers the requested path and reports adjustments once', async t => {
  const dir = await folder(t), log = t.mock.method(console, 'log', () => {});
  assert.equal((await import('../src/draw-library.js')).default, drawFile);
  const stillFile = path.join(dir, 'snow.PNG'), mark = p => p.dot('snow6', 0, 1);
  const saved = await drawFile(stillFile, 5, 5, mark);
  assert.equal(saved.file, stillFile);
  assert.match(saved.notes[0], /Shifted the drawing/);
  const plain = path.join(dir, 'plain.png');
  await still(plain, 5, 5, mark, { contain: 1 });
  assert.deepEqual(await readFile(stillFile), await readFile(plain));
  await assert.rejects(drawFile(stillFile, 5, 5, mark), /already exists/);
  assert.deepEqual(await readFile(stillFile), await readFile(plain));
  const onEdge = path.join(dir, 'tile.png'), options = Object.freeze({ fit: 0 });
  await drawFile(onEdge, 5, 5, mark, options);
  assert.equal(pixel(await picture(dir, 'tile.png'), 0, 1), pixel(await picture(dir, 'plain.png'), 1, 1));
  assert.deepEqual((await drawFile(path.join(dir, 'thin.png'), 2, 3, mark)).notes, []);
  const clock = { ms: [70, 120, 80], loop: false };
  const route = path.join(dir, 'pass.GIF'), before = path.join(dir, 'before.gif');
  const paint = (p, i) => p.dot('gold', i === 1 ? 2 : 1, 2);
  const playback = await drawFile(route, 5, 5, clock, paint, Object.freeze({ scale: 2 }));
  assert.equal(playback.loop, false);
  assert.equal(playback.scale, 2);
  assert.equal(playback.duration, 270);
  assert.match(playback.notes[0], /Repeated poses.*gif\[2\] = \[0\]/);
  await gif(before, 5, 5, clock, paint, { scale: 2 });
  assert.deepEqual(await readFile(route), await readFile(before));
  const hold = await drawFile(path.join(dir, 'hold.gif'), 5, 5, clock, paint, { distinct: false });
  assert.deepEqual(hold.notes, []);
  assert.deepEqual(log.mock.calls.map(call => call.arguments), [[saved.notes[0]], [playback.notes[0]]]);
});

test('a single APNG keeps faint pixels, native milliseconds, loop and holds', async t => {
  const dir = await folder(t), log = t.mock.method(console, 'log', () => {});
  const ms = [55, 17, 42], calls = [];
  const paint = async (p, i, key, elapsed) => {
    await Promise.resolve();
    calls.push([i, key, elapsed]);
    p.dot('#12345633', i === 1 ? 3 : 2, 2);
  };
  const images = ms.map((duration, i) => {
    const data = new Uint8Array(6 * 5 * 4);
    data.set([18, 52, 86, 51], (12 + (i === 1 ? 3 : 2)) * 4);
    return { duration, data };
  });
  const file = path.join(dir, 'one.APNG');
  const one = await drawFile(file, 6, 5, { ms, loop: false }, paint);
  assert.deepEqual(calls, [[0, 'apng', 0], [1, 'apng', 55], [2, 'apng', 72]]);
  assert.deepEqual([one.width, one.height, one.duration, one.frames, one.loop], [6, 5, 114, 3, false]);
  assert.match(one.notes[0], /Repeated poses.*apng\[2\] = \[0\]/);
  assert.deepEqual(log.mock.calls.map(call => call.arguments), [[one.notes[0]]]);
  const once = encodeAPNG(images, 6, 5, false);
  assert.deepEqual(await readFile(file), once);
  await assert.rejects(apng(file, 6, 5, ms, paint), /already exists/);
  assert.deepEqual(await readFile(file), once);
  const again = await apng(path.join(dir, 'repeat.apng'), 6, 5, ms, paint);
  assert.equal(again.loop, true);
  assert.deepEqual(again.notes, []);
  assert.deepEqual(await readFile(again.file), encodeAPNG(images, 6, 5));
  assert.deepEqual((await readdir(dir)).sort(), ['one.APNG', 'repeat.apng']);
});

test('an atlas filename routes its clips to the named sheet writer with identical timings and files', async t => {
  const dir = await folder(t), log = t.mock.method(console, 'log', () => {});
  const first = path.join(dir, 'in a folder'), file = path.join(first, 'pet.atlas.json');
  const explicit = path.join(dir, 'named');
  const clock = { idle: [60, 80], leap: { ms: [90, 50, 110], loop: false } }, calls = [];
  const paint = async (p, i, key, ms) => {
    await Promise.resolve();
    calls.push([key, i, ms]);
    p.oval('ice', 4 + i, key === 'idle' ? 4 : 6, 1);
  };
  const result = await drawFile(file, 12, 10, clock, paint);
  assert.equal(result.name, 'pet');
  assert.deepEqual(calls, [['idle', 0, 0], ['idle', 1, 60], ['leap', 0, 0], ['leap', 1, 90], ['leap', 2, 140]]);
  assert.ok(result.files.includes(file));
  const other = await sheet(explicit, 'pet', 12, 10, clock, paint, { contain: 1, distinct: true });
  assert.equal(result.files.length, other.files.length);
  for (const f of result.files) {
    const from = path.join(explicit, path.relative(first, f));
    assert.deepEqual(await readFile(f), await readFile(from));
  }
  assert.equal(log.mock.calls.length, 0);
  await assert.rejects(drawFile(file, 12, 10, clock, paint), /already exists/);
  assert.deepEqual(await readFile(file), await readFile(path.join(explicit, 'pet.atlas.json')));
});

test('drawing by filename rejects ambiguous paths and misplaced arguments before painting', async t => {
  const dir = await folder(t), file = suffix => path.join(dir, 'art' + suffix);
  const paint = () => assert.fail('unexpected drawing');
  for (const target of [undefined, 5, {}, file(''), file('.gif.pngx'), file('.json'), file('.ATLAS.JSON')]) {
    await assert.rejects(drawFile(target, 8, 8, paint), /output path/);
  }
  await assert.rejects(drawFile(file('.png'), 8, 8, [80], paint), /drawing function/);
  await assert.rejects(drawFile(file('.gif'), 8, 8, paint), /timing/);
  await assert.rejects(drawFile(file('.apng'), 8, 8, paint), /timing/);
  await assert.rejects(apng(file('.png'), 8, 8, 55, paint), /\.apng/);
  await assert.rejects(apng(file('.apng'), 8, 8, [55, 60001], paint), /apng\[1\]/);
  for (const options of [{ scale: 2 }, { background: 'fff' }, { dither: true }, { look: true }]) {
    await assert.rejects(drawFile(file('.apng'), 8, 8, 55, paint, options), /options\./);
  }
  await assert.rejects(drawFile(file('.gif'), 8, 8, 60, paint, null), /options/);
  await assert.rejects(drawFile(file('.png'), 8, 8, paint, {}, 'extra'), /drawing function/);
  await assert.rejects(drawFile(file('.atlas.json'), 8, 8, [70], paint), /timing/);
  await assert.rejects(drawFile(file(' ?.atlas.json'), 8, 8, { run: [60] }, paint), /letters/);
  await assert.rejects(drawFile(file('.png'), 8, 8, paint, { distinct: true }), /options.distinct/);
  await assert.rejects(drawFile(file('.gif'), 8, 8, 60, paint, { fit: 0, margin: 1 }), /either margin or fit/);
  await assert.rejects(drawFile(file('.png'), 8, 8, async () => { throw new Error('paint failed'); }), /paint failed/);
  assert.deepEqual(await readdir(dir), []);
});
