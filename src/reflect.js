// What stands above a waterline mirrored in the water below it (the `reflect` operation), for a lake, a river, a wet
// street or ice. Browser-compatible and pure: it reads one picture and says which colour each water pixel becomes.
//
// Water is not a mirror. The image leans to the water's own colour, swings from side to side on ripples and breaks into
// dashes that show the water between them; all three grow from the waterline towards the viewer, where the ripples are
// also taller. Every colour is one of the candidates given, so a palette is kept. What must stay true: only craft's
// hashing and trigonometry, and a `phase` that goes from 0 to 1 returns to the same picture, so a loop has no seam.
import { random, sinDeg, nearestColor } from './craft.js';

// The rows of the water as ripples: which one each row is part of. One row tall at the waterline, up to three at the end.
export function rippleRows(h) {
  const rows = new Uint16Array(h);
  for (let j = 0, ripple = 0; j < h; ripple++) for (let tall = 1 + Math.floor(j / h * Math.min(3, 1 + h / 32)); tall > 0 && j < h; tall--) rows[j++] = ripple;
  return rows;
}

// Calls paint(i, j, [r, g, b, a]) for each pixel of a w by h water that shows something, j rows under the waterline.
// `read(i, up)` is the picture `up` rows above the waterline at column i, or null; `reach` is how many of those rows the
// water shows. Where the waterline slants (a hull seen from above) the caller counts both from each column's own row.
export function reflection({ w, h, reach, water, strength, wave, gap, phase, seed, smear, candidates, read, spend }, paint) {
  const ripples = rippleRows(h), mixed = new Map(), row = new Array(w), key = c => (c ? c[0] * 65536 + c[1] * 256 + c[2] : -1);
  const bright = c => c[0] * 3 + c[1] * 6 + c[2];
  // What is bright keeps more of its colour: a lamp's yellow half mixed with blue water is olive.
  const toned = c => {
    let tone = mixed.get(key(c));
    if (!tone) {
      spend(candidates.length);
      const share = strength * (1.25 - bright(c) / 2550);
      mixed.set(key(c), tone = nearestColor([0, 1, 2].map(k => c[k] + (water[k] - c[k]) * share), candidates));
    }
    return tone;
  };
  // On a rough wet ground a light is drawn out up and down: the colours within `smear` rows and a pixel to each side,
  // the bright ones counting most, so a sign with white letters glows in the sign's colour.
  const glow = (i, up) => {
    spend(candidates.length);
    let r = 0, g = 0, b = 0, all = 0;
    for (let k = Math.max(0, up - smear); k <= Math.min(reach - 1, up + smear); k++) for (let across = -1; across <= 1; across++) {
      const c = read(i + across, k);
      if (!c) continue;
      const weight = bright(c) * bright(c) + 1;
      r += c[0] * weight; g += c[1] * weight; b += c[2] * weight; all += weight;
    }
    return all ? nearestColor([r / all, g / all, b / all], candidates) : null;
  };
  for (let top = 0, end; top < h; top = end) {
    const ripple = ripples[top];
    for (end = top + 1; end < h && ripples[end] === ripple;) end++;
    // A ripple shows one row of the picture, so its own rows are alike and it reads as one stroke.
    const near = (top + end) / 2 / h, up = Math.min(reach - 1, Math.floor(near * reach));
    const shift = Math.round(wave * (.2 + .8 * near) * sinDeg(360 * (ripple * .29 + phase)));
    const dash = 4 + Math.floor(near * 8), from = Math.floor(random(seed, ripple, 1) * dash), open = gap * (.2 + 1.6 * near), stir = Math.min(.18, open * .6);
    for (let i = 0; i < w; i++) row[i] = smear ? glow(i + shift, up) : read(i + shift, up);
    // One or two pixels of a colour take the one on their left: a window up there is a crumb down here.
    for (let i = 1, run; i < w; i += run) {
      for (run = 1; i + run < w && key(row[i + run]) === key(row[i]);) run++;
      if (run < 3 && row[i] && row[i - 1]) row.fill(row[i - 1], i, i + run);
    }
    const shows = i => {
      const piece = Math.floor((i + from) / dash);
      return i >= 0 && i < w && row[i] && random(seed, ripple, piece, 2) + stir * sinDeg(360 * (phase + random(seed, ripple, piece, 3))) >= open;
    };
    for (let i = 0; i < w; i++) if (shows(i)) {
      const tone = toned(row[i]), tip = (i > 0 && !shows(i - 1)) || (i < w - 1 && !shows(i + 1));
      // Under a stroke's first row its ends draw in by a pixel, so it is a lens and not a block.
      for (let j = top; j < end; j++) if (j === top || !tip) paint(i, j, tone);
    }
  }
}
