// Sculpt presets for examples/: each is an ordinary pixelforge-sculpt source; scripts/generate-examples.js writes them.
// The dragon is a whole creature on a crag (limbs, sheets, marks, an idle), the bear a small animal that walks at eight
// headings, the golem a figure of cut boxes. Points are [x, y, z] with x to the right, y to the front and z up.
const tidy = value => JSON.parse(JSON.stringify(value), (key, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v));
const between = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function dragon() {
  const masses = {}, skull = { on: 'skull', point: 0 };
  // One long body: chest and neck are two limbs, so the neck bends alone; the belly plates run on from one to the other.
  const belly = { toward: [0, .91, -.41], material: 'belly', above: .3 };
  masses.body = { material: 'hide', group: 'trunk', blend: 6, facing: belly, points: [[0, -20, 22, 17], [0, -10, 36, 15.5], [0, 5, 52, 16], [0, 8, 66, 12]] };
  masses.neck = { material: 'hide', group: 'trunk', blend: 6, facing: belly, on: 'body', points: [[0, 8, 66, 12], [0, 1, 80, 9.5], [0, -1, 93, 8.5], [0, 7, 105, 8]] };
  masses.skull = { material: 'skin', group: 'head', blend: 3, on: 'neck', points: [[0, 9, 107, 8.6], [0, 20, 108, 7.2], [0, 31, 104, 5], [0, 38, 101, 4]] };
  masses.brow = { material: 'skin', group: 'head', blend: 2, ...skull, mirror: true, points: [[4, 14, 113, 3], [4.6, 27, 110, 1.8]] };
  masses.cheek = { material: 'skin', group: 'head', blend: 3, ...skull, mirror: true, points: [[6, 10, 103, 4], [5, 18, 100, 2.6]] };
  masses.jaw = { material: 'skin', blend: 2, ...skull, points: [[0, 10, 102, 6.5], [0, 20, 95, 4.6], [0, 32, 90, 3]] };
  masses.horn = { material: 'bone', curve: true, ...skull, mirror: true, points: [[5, 7, 113, 4], [9, -3, 121, 3.2], [12, -13, 125, 2.2], [13, -22, 124, .8]] };
  [[[7, 4, 107, 2], [13, -6, 109, .4]], [[7, 5, 102, 1.8], [13, -3, 101, .4]], [[6, 8, 97, 1.5], [11, 2, 93, .4]]].forEach((points, i) => { masses[`frill-${i}`] = { material: 'bone', ...skull, points }; });
  masses.foreleg = { material: 'hide', blend: 5, mirror: true, points: [[10, 7, 50, 11], [15, 1, 32, 7], [15, 6, 16, 4.8], [15, 9, 7, 4.6]] };
  [-4.5, 0, 4.5].forEach((t, i) => {
    masses[`finger-${i}`] = { material: 'hide', mirror: true, points: [[15 + t / 2, 9, 5, 3.4], [15 + t, 17, 3.4, 2.8]] };
    masses[`claw-${i}`] = { material: 'bone', mirror: true, points: [[15 + t * 1.05, 18, 4, 1.9], [15 + t * 1.15, 23, .4, .4]] };
  });
  masses.thigh = { material: 'hide', blend: 5, mirror: true, points: [[13, -20, 24, 14.5], [17, -9, 21, 9.5]] };
  masses.shin = { material: 'hide', blend: 4, mirror: true, points: [[18, -6, 18, 8], [19, -23, 8, 5.5]] };
  masses.foot = { material: 'hide', blend: 3, mirror: true, points: [[19, -23, 6, 5.5], [20, -10, 5, 5], [21, -1, 4.4, 4.4]] };
  [-5, 0, 5].forEach((t, i) => {
    masses[`toe-${i}`] = { material: 'hide', points: [[21 + t * .4, -2, 4.5, 3.5], [21 + t, 6, 3.2, 2.7]] };
    if (i) masses[`nail-${i}`] = { material: 'bone', points: [[21 + t * 1.05, 7, 3.8, 1.9], [21 + t * 1.15, 12, .2, .4]] };
  });
  masses.tail = { material: 'hide', blend: 5, curve: true, on: 'body', point: 0, points: [[0, -32, 18, 13], [4, -50, 11, 10.5], [22, -63, 5, 8.6], [42, -60, -8, 7.2], [52, -44, -17, 5.8], [56, -24, -18, 4.4], [57, -7, -15, 2.8]] };
  masses.spade = { material: 'skin', on: 'tail', points: [[57, -8, -15, 4], [57, 1, -12, 4], [56, 11, -8, .4]] };
  // Spines down the neck and the back, each riding the point of the limb beneath it.
  [['neck', 3, -5, 103, 7], ['neck', 2, -9.5, 94, 8], ['neck', 1, -9, 84, 9], ['body', 3, -5, 75, 9], ['body', 3, -7, 66, 8], ['body', 2, -15, 57, 8], ['body', 1, -23, 48, 7], ['body', 0, -31, 39, 6]].forEach(([on, point, y, z, rise], i) => {
    masses[`spine-${i}`] = { material: 'bone', on, point, points: [[0, y + 3, z - 1, 3.4], [0, y - 11, z + rise * .8, .4]] };
  });
  // Each wing is an arm, three fingers and a sheet of skin that hangs between them.
  const sheets = {};
  for (const [side, tone, sag, shoulder, elbow, wrist, tips, root] of [
    ['near', 0, 8, [9, -4, 60], [18, -22, 82], [28, -14, 113], [[50, -60, 118], [54, -68, 82], [44, -56, 48]], [8, -28, 42]],
    ['far', -.18, -8, [-9, -2, 60], [-26, -4, 84], [-38, 8, 110], [[-88, 12, 116], [-94, 2, 84], [-72, -8, 56]], [-8, -18, 46]]
  ]) {
    const arm = `arm-${side}`, group = `wing-${side}`;
    masses[arm] = { material: 'skin', group, on: 'body', tone, points: [[...shoulder, 6.5], [...elbow, 4.4], [...wrist, 2.8]] };
    masses[`thumb-${side}`] = { material: 'bone', on: arm, points: [[...wrist, 2.2], [wrist[0] + 2, wrist[1] + 7, wrist[2] + 7, .4]] };
    const ribs = tips.map((tip, i) => {
      const points = [0, .25, .5, .75, 1].map((t, k) => { const [x, y, z] = between(wrist, tip, t); return [x, y, z + [0, 3.5, 5, 3.5, 0][k]]; });
      masses[`digit-${side}-${i}`] = { material: 'skin', group, on: arm, blend: .6, tone, points: points.map((p, k) => [...p, 2.5 - k * .3]) };
      return { on: arm, points };
    });
    ribs.push({ on: arm, points: [wrist, between(wrist, elbow, .5), elbow, between(elbow, root, .5), root] });
    sheets[`web-${side}`] = { material: 'web', ribs, scallop: .24, sag, tone };
  }
  // The crag, a pile of cut blocks: right, near and up of the camera's heading, half sizes and a turn; all of them end at the foot of the crag.
  [[0, -6, -22, 48, 30, 22, 0], [-34, 8, -26, 20, 22, 22, .5], [2, 16, -30, 24, 16, 26, -.25], [34, 8, -30, 22, 24, 24, .35], [-14, 24, -46, 26, 16, 28, .3], [24, 26, -50, 24, 16, 30, -.4], [-48, 4, -46, 20, 24, 26, .2], [50, 2, -52, 20, 24, 30, -.2]].forEach(([right, near, up, a, b, c, turn], i) => {
    const top = up + c - .5, foot = -40 - i % 3 * 2;
    masses[`crag-${i}`] = { material: 'rock', group: 'crag', blend: .1, box: { at: [right * .5592 + near * .829, near * .5592 - right * .829, (top + foot) / 2], size: [a * 2, b * 2, top - foot], angle: [0, 0, -56 - turn * 57.3], cut: .3 } };
  });
  const face = { ...skull, drawn: 56, mirror: true }, mouth = { ...face, at: [6, 14, 98] };
  return { format: 'pixelforge-sculpt', version: 1, name: 'perched-dragon', width: 184, height: 196, origin: [90, 142], pitch: 9, light: [-.62, .62, .62], outline: 'k', headings: [56],
    palette: { k: '#120c18', 0: '#2a0f22', 1: '#4d162c', 2: '#7c2031', 3: '#ad3134', 4: '#d5523c', 5: '#f0875a', 6: '#ffc08a', a: '#3a1c2c', b: '#6e3a35', c: '#a8683f', d: '#d89e55', e: '#f5d38c',
      m: '#2e1230', n: '#562040', o: '#8a3346', p: '#bd5449', q: '#e38a58', u: '#5a4a55', v: '#9a8a86', w: '#d8cbb4', x: '#fbf3da', r: '#181a2c', s: '#292d44', t: '#42485f', y: '#666e83', z: '#939cab', g: '#ffe14a', h: '#ff9a2a' },
    materials: {
      hide: { colors: [...'0123456'], pattern: { type: 'scales', size: 7 } }, skin: { colors: [...'0123456'] },
      belly: { colors: [...'abcde'], pattern: { type: 'plates', size: 7 } }, bone: { colors: [...'uvwx'] },
      web: { colors: [...'mnopq'], pattern: { type: 'veins' } }, rock: { colors: [...'rstyz'], levels: [.2, .42, .66, .95], edge: 'k' } },
    masses, sheets,
    marks: [
      { name: 'mouth', ...mouth, polygon: [[-23, 3], [-15, 2], [-5, -1], [0, -1], [-7, 4], [-15, 7], [-20, 7]], color: '0' },
      { name: 'fire', ...mouth, polygon: [[-17, 5], [-10, 2], [-4, 0], [-6, 3], [-13, 6]], color: 'h' },
      { name: 'teeth', ...mouth, anchor: [25, 1], rows: ['x...x....x...x.....', 'xx..xx..xx..xx.....', 'xx..xx..xx..xx.....', 'x...x....x...x.....'] },
      { name: 'nostril', ...face, at: [3, 37, 104], anchor: [1, 1], rows: ['.00', '000', '00.'] },
      { name: 'eye', ...face, at: [6, 22, 109], anchor: [8, 3], rows: ['..55555555.......', '..0000000000.....', '.000000000000....', '000gxgkkhhg0000..', '..00ggkkhg000....', '....0000000......'] },
      { name: 'blink', ...face, at: [6, 22, 109], anchor: [8, 3], during: { idle: [11] }, rows: ['..55555555.......', '..4444444433.....', '.334444443333....', '003333333330000..', '..0000000000.....', '....0000000......'] }],
    animations: { idle: { frames: 16, duration: 140, motion: {
      body: { sway: { swell: .025 } }, neck: { sway: { bend: [5, 0, 4], lag: .25 } }, skull: { sway: { turn: [4, 0, 3], phase: -.25 } },
      jaw: { keys: [{ frame: 0 }, { frame: 4 }, { frame: 7, turn: [6, 0, 0], ease: 'inOut' }, { frame: 10, turn: [6, 0, 0] }, { frame: 14, ease: 'inOut' }] },
      tail: { sway: { bend: [0, 0, 12], lag: .35 } }, 'arm-near': { sway: { turn: [0, 5, 4], phase: -.1 } }, 'arm-far': { sway: { turn: [0, -5, -4], phase: -.1 } } } } } };
}

function bear() {
  const leg = (x, y, r) => [[x, y, 17, r], [x * 1.05, y + 1, 8, r * .62], [x * 1.05, y + 1.5, 3, r * .6]], stride = phase => ({ sway: { turn: [23, 0, 0], phase } });
  const fur = { material: 'fur' }, trunk = { ...fur, group: 'bear', blend: 5 };
  return { format: 'pixelforge-sculpt', version: 1, name: 'walking-bear', width: 76, height: 54, origin: [38, 43], pitch: 20, outline: 'k', headings: [0, 45, 90, 135, 180, 225, 270, 315],
    directions: { s: 0, sw: 45, w: 90, nw: 135, n: 180, ne: 225, e: 270, se: 315 },
    palette: { k: '#1a1016', a: '#38202a', b: '#5a3230', c: '#824a38', d: '#a96a48', e: '#cf9562', f: '#7d5a4a', g: '#b98d6c', h: '#e2c096', n: '#22141c' },
    materials: { fur: { colors: [...'abcde'], pattern: { type: 'fur', size: 4, from: .25, to: .8 } }, muzzle: { colors: [...'bfgh'] } },
    masses: {
      torso: { ...trunk, points: [[0, -12, 20, 10.5], [0, -2, 20, 9.6], [0, 9, 21, 9.8]] }, hump: { ...trunk, on: 'torso', point: 2, ball: { at: [0, 7, 25], size: [6, 7, 6] } },
      head: { ...trunk, blend: 4, on: 'torso', points: [[0, 13, 24, 7], [0, 19, 25, 7]] }, muzzle: { material: 'muzzle', blend: 1, on: 'head', points: [[0, 22, 23, 4.4], [0, 26.5, 22.4, 3.2]] },
      ear: { ...fur, on: 'head', mirror: true, ball: { at: [5.4, 17.5, 30.6], size: [2.5, 2.1, 2.5] } }, tail: { ...trunk, on: 'torso', point: 0, ball: { at: [0, -22, 24], size: 2.2 } },
      arm: { ...fur, blend: 3, mirror: true, points: leg(6, 10, 5.4) }, paw: { ...fur, blend: 1, mirror: true, on: 'arm', ball: { at: [6.3, 12.8, 2.6], size: [3.4, 4.4, 2.6] } },
      leg: { ...fur, blend: 3, mirror: true, points: leg(6, -12, 6) }, foot: { ...fur, blend: 1, mirror: true, on: 'leg', ball: { at: [6.3, -9.2, 2.6], size: [3.4, 4.6, 2.6] } } },
    marks: [{ name: 'nose', on: 'head', at: [0, 29, 24.2], rows: ['nn', 'nn'], anchor: [1, 0], reach: 2, clip: 'muzzle' }, { name: 'eye', on: 'head', mirror: true, at: [4.6, 23.8, 27.4], rows: ['n', 'n'], reach: 2 }],
    animations: { walk: { frames: 12, duration: 80, motion: {
      arm: stride(0), 'arm-mirror': stride(.5), leg: stride(.25), 'leg-mirror': stride(.75),
      torso: { sway: { cycles: 2, move: [0, 0, .8], turn: [1.5, 0, 0] } }, head: { sway: { cycles: 2, phase: .2, turn: [3, 0, 0] } } } } } };
}

function golem() {
  const block = (at, size, more = {}, angle) => ({ material: 'stone', box: { at, size, ...(angle && { angle }), cut: .3 }, ...more }), moss = { toward: [0, 0, 1], material: 'moss', above: .75 };
  return { format: 'pixelforge-sculpt', version: 1, name: 'moss-golem', width: 88, height: 88, origin: [44, 80], pitch: 18, outline: 'k', headings: [30],
    palette: { k: '#0e1118', a: '#1f2734', b: '#354254', c: '#52647a', d: '#7a8f9f', e: '#a9bcc0', f: '#dbe6dc', m: '#1d3a2c', n: '#33603a', o: '#5d8f45', p: '#9cc25c', g: '#5ef0d0' },
    materials: { stone: { colors: [...'abcdef'] }, moss: { colors: [...'mnop'] }, glow: { colors: ['g'], glow: true } },
    masses: {
      hips: block([0, 0, 24], [22, 15, 12]), chest: block([0, 1, 44], [36, 22, 26], { on: 'hips', facing: moss }),
      head: block([0, 8, 62], [17, 15, 13], { on: 'chest', facing: moss }), brow: block([0, 16, 64.5], [15, 3, 3], { on: 'head', group: 'head', blend: .5 }),
      core: { material: 'glow', on: 'chest', ball: { at: [0, 12, 44], size: [4.5, 1.5, 4.5] } },
      shoulder: block([23, 1, 52], [15, 17, 15], { on: 'chest', mirror: true, facing: moss }, [0, 20, 0]),
      arm: block([27, 2, 38], [9, 10, 15], { on: 'shoulder', mirror: true }), fist: block([28, 5, 22], [15, 17, 18], { on: 'arm', mirror: true }, [0, 0, 12]),
      thigh: block([8, 1, 15], [10, 11, 11], { mirror: true }), boot: block([9, 3, 5], [14, 18, 10], { mirror: true }) },
    marks: [
      { name: 'eye', on: 'head', mirror: true, drawn: 0, reach: 3, at: [4, 16.5, 60.5], polygon: [[-1, 0], [2, 0], [2, 1], [-1, 1]], color: 'g' },
      { name: 'crack', on: 'chest', path: [[14, 12.5, 54], [9, 12.5, 49], [11, 12.5, 45], [7, 12.5, 38]], shift: -2 },
      { name: 'chip', on: 'fist', path: [[26, 14, 28], [29, 14, 22], [27, 14, 17]], shift: -2 }],
    animations: { sway: { frames: 16, duration: 90, motion: { hips: { sway: { move: [0, 0, 1] } }, shoulder: { sway: { turn: [9, 0, 0] } }, 'shoulder-mirror': { sway: { turn: [9, 0, 0], phase: .5 } }, head: { sway: { turn: [0, 0, 8] } } } } } };
}

export const sculptPresets = { 'perched-dragon': tidy(dragon()), 'walking-bear': tidy(bear()), 'moss-golem': tidy(golem()) };
