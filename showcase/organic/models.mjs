// Small drawings for the portable study. These are inputs a person can
// edit, with no dependency on the large local lighthouse artwork.
import { compilePoses } from '../../src/authoring.js';
import { sinDeg, cosDeg } from '../../src/craft.js';

export const palette = {
  k: '#131a33',
  b: '#28375b',
  v: '#514579',
  p: '#be5985',
  r: '#f17f68',
  o: '#ffb173',
  y: '#ffe09a',
  w: '#fff2cf',
  c: '#91f5df',
  t: '#33c4c2',
  a: '#20748b',
  d: '#144465',
  g: '#679871',
  l: '#c7df76'
};
const paint = (op, color, points) => ({ op, color, points });
export function study(name, branches, extra = {}) {
  return {
    format: 'pixelforge-poses',
    version: 1,
    name,
    width: 96,
    height: 80,
    palette,
    stroke: {
      name: 'sway',
      frames: 36,
      duration: 80,
      drive: [
        [0, 0],
        [8, -1],
        [16, -0.23],
        [25, 1],
        [32, 0.5]
      ],
      outline: 'k',
      branches,
      ...extra
    }
  };
}
// The rest drawing hooks up. Both leaves must still sweep through level,
// following the end of the stem even when it is held or delayed.
export function fan() {
  const stem = {
    name: 'stem',
    spine: [[9, 40], [30, 40], [43, 38], [51, 32], [51, 23]],
    widths: [14, 12, 8, 6, 5],
    fill: 'a',
    headings: [[0, 0], [-3, 3], [-19, 19], [-57, 57], [-90, 90]],
    delay: [0, 0, 1, 2, 3],
    points: { base: [9, 40], neck: [51, 32], joint: [51, 23] },
    paint: [paint('line', 'c', [[9, 38], [30, 38], [43, 36], [50, 32], [50, 23]])]
  };
  const blade = (name, sign) => ({
    name,
    parent: 'stem',
    spine: [[51, 23], [51 - sign * 5, 17], [51 - sign * 11, 12]],
    widths: [5, 8, 2],
    fill: sign > 0 ? 't' : 'o',
    headings: [[0, 0], [sign * 56, sign * 56], [sign * 20, sign * 20]],
    edgeOn: 0,
    points: { [name]: [51 - sign * 11, 12] }
  });
  return study('fan', [stem, blade('left', 1), blade('right', -1)], {
    drive: [[0, -1], [9, 0], [18, 1], [27, 0]]
  });
}

const ribbon = {
  name: 'stem',
  spine: [
    [10, 40],
    [28, 40],
    [49, 40],
    [64, 40]
  ],
  widths: [8, 8, 7, 5],
  fill: 'r',
  swing: [0, 17, 29, 34],
  delay: [0, 3, 6, 9],
  points: { root: [10, 40], first: [28, 40], middle: [49, 40], split: [64, 40] },
  paint: [
    paint('line', 'y', [
      [10, 38],
      [28, 38],
      [49, 38],
      [64, 38]
    ]),
    paint('polygon', 'p', [
      [12, 42],
      [34, 40],
      [55, 41],
      [14, 43]
    ])
  ]
};
const ribbonFork = (name, sign) => ({
  name,
  parent: 'stem',
  spine: [
    [64, 40],
    [73, 40 + sign * 3],
    [83, 40 + sign * 8]
  ],
  widths: [5, 5, 3],
  fill: sign < 0 ? 'p' : 'o',
  swing: [0, 17, 28],
  delay: [9, sign < 0 ? 10 : 13, sign < 0 ? 13 : 16],
  points: { [name]: [83, 40 + sign * 8] }
});
const frond = {
  name: 'blade',
  spine: [
    [49, 74],
    [46, 59],
    [50, 43],
    [43, 27],
    [48, 8]
  ],
  widths: [6, 10, 13, 9, 2],
  fill: 'g',
  swing: [0, 18, 24, 30, 40],
  delay: [0, 1, 3, 6, 9],
  points: { root: [49, 74], knee: [46, 59], neck: [50, 43], tip: [48, 8] },
  paint: [
    paint('polygon', 'l', [
      [48, 9],
      [47, 22],
      [50, 34],
      [54, 41],
      [55, 47],
      [49, 61],
      [48, 51],
      [50, 42],
      [44, 29],
      [44, 20]
    ]),
    paint('line', 'a', [
      [48, 74],
      [45, 60],
      [47, 49],
      [49, 43],
      [43, 28],
      [47, 14]
    ])
  ]
};
const creature = {
  name: 'back',
  spine: [
    [10, 40],
    [24, 40],
    [36, 40],
    [48, 40],
    [61, 40],
    [73, 40],
    [86, 40]
  ],
  widths: [4, 7, 7, 6, 5, 4, 2],
  fill: 't',
  swing: [0, 8, 20, 34, 44, 51, 53],
  delay: [0, 2, 5, 9, 13, 17, 21],
  points: { head: [13, 40], shoulder: [24, 40], rib: [36, 40], waist: [48, 40], bend: [61, 40], ankle: [73, 40], tip: [86, 40] },
  paint: [
    paint('line', 'c', [
      [12, 39],
      [24, 38],
      [34, 38],
      [47, 39],
      [62, 39],
      [74, 40]
    ]),
    paint('pixel', 'k', [[15, 40]]),
    paint('pixel', 'w', [
      [14, 40],
      [26, 39],
      [36, 39],
      [44, 40]
    ])
  ]
};
export function subjects() {
  return {
    eel: study('eel', [creature]),
    fish: study('fish', [
      {
        ...creature,
        widths: [8, 23, 23, 15, 7, 15, 31],
        swing: [0, 4, 9, 18, 26, 30, 34],
        paint: [
          paint('polygon', 'a', [
            [9, 40],
            [24, 35],
            [36, 35],
            [58, 39],
            [77, 35],
            [87, 27],
            [87, 48],
            [66, 42],
            [17, 51]
          ]),
          paint('polygon', 'o', [
            [10, 43],
            [27, 46],
            [54, 42],
            [44, 50],
            [20, 54]
          ]),
          paint('line', 'c', [
            [14, 36],
            [23, 31],
            [33, 31],
            [47, 35],
            [59, 38]
          ]),
          paint('polygon', 'k', [
            [16, 36],
            [20, 36],
            [21, 40],
            [17, 41]
          ]),
          paint('pixel', 'w', [
            [17, 37],
            [26, 36],
            [29, 35],
            [37, 37],
            [44, 37]
          ]),
          paint('polygon', 'r', [
            [68, 38],
            [84, 32],
            [83, 39],
            [72, 40]
          ])
        ]
      }
    ]),
    kelp: study('kelp', [frond]),
    tentacle: study('tentacle', [
      {
        ...frond,
        fill: 'v',
        widths: [19, 14, 12, 9, 4],
        swing: [0, 19, 37, 57, 78],
        delay: [0, 3, 7, 10, 14],
        follow: { stiffness: 190, damping: 0.72 },
        paint: [
          paint('line', 'p', [
            [44, 72],
            [42, 63],
            [43, 54],
            [47, 44],
            [41, 27],
            [47, 10]
          ]),
          paint('pixel', 'o', [
            [46, 71],
            [45, 66],
            [44, 60],
            [45, 55],
            [48, 48],
            [49, 43],
            [47, 37],
            [44, 32],
            [43, 25],
            [44, 20]
          ])
        ]
      }
    ]),
    ribbon: study('ribbon', [ribbon, ribbonFork('blue', -1), ribbonFork('gold', 1)]),
    brush: study('brush', [
      {
        ...ribbon,
        name: 'brush',
        spine: [
          [12, 55],
          [27, 51],
          [42, 47],
          [59, 44],
          [75, 34]
        ],
        widths: [6, 12, 21, 24, 4],
        fill: 'r',
        swing: [0, 9, 21, 32, 40],
        delay: [0, 1, 3, 4, 5],
        points: { hip: [12, 55], middle: [42, 47], tip: [75, 34] },
        follow: { stiffness: 160, damping: 0.7, inertia: 1.4 },
        pins: [{ joint: 4, at: 24, angle: -8, hold: 2, blend: 5 }],
        paint: [
          paint('polygon', 'p', [
            [11, 55],
            [28, 52],
            [51, 49],
            [66, 47],
            [51, 63],
            [24, 61]
          ]),
          paint('polygon', 'w', [
            [57, 32],
            [60, 40],
            [57, 44],
            [61, 52],
            [82, 40],
            [79, 22]
          ]),
          paint('line', 'o', [
            [29, 48],
            [42, 40],
            [56, 35]
          ])
        ]
      }
    ])
  };
}

const pixel = (x, y, color) => ({ op: 'pixel', x, y, color });
const rect = (x, y, w, h, color) => ({ op: 'rect', x, y, w, h, color });
function clip(name, width, height, count, frame) {
  return {
    version: 1,
    name,
    width,
    height,
    palette,
    frames: Array.from({ length: count }, (_, i) => ({
      name: 'f' + i,
      duration: 80,
      ...frame((i * 360) / count, i)
    }))
  };
}
export function village() {
  const carrier = clip('carrier', 68, 16, 36, (t) => {
    const y = 4 + Math.round(2 * sinDeg(t));
    return {
      points: { deck: [32, y] },
      ops: [
        rect(2, y, 64, 3, 'k'),
        rect(5, y + 1, 58, 4, 'a'),
        rect(12, y + 5, 45, 2, 'd'),
        rect(17, y + 7, 29, 1, 'b'),
        rect(6, y + 1, 54, 1, 't'),
        rect(13, y + 3, 2, 1, 'y'),
        rect(22, y + 3, 2, 1, 'y')
      ]
    };
  });
  const house = clip('house', 50, 29, 1, () => ({
    points: { chimney: [11, 13], mast: [41, 7], lens: [28, 5] },
    ops: [
      rect(1, 19, 44, 10, 'v'),
      rect(4, 15, 13, 12, 'o'),
      rect(0, 14, 20, 3, 'r'),
      rect(10, 12, 3, 4, 'b'),
      rect(21, 10, 15, 19, 'w'),
      rect(24, 7, 9, 9, 'y'),
      rect(20, 6, 17, 2, 'r'),
      rect(24, 2, 9, 4, 'w'),
      rect(26, 1, 5, 1, 'y'),
      rect(23, 21, 10, 8, 'p'),
      rect(8, 21, 4, 6, 'b'),
      pixel(10, 23, 'y'),
      rect(40, 6, 1, 23, 'y')
    ]
  }));
  const smoke = clip('smoke', 12, 13, 36, (t, i) => ({
    ops: Array.from({ length: 3 }, (_, j) => {
      const age = (i + 12 * j) % 36;
      return rect(
        4 + Math.round(sinDeg(t + 120 * j) * 2),
        11 - Math.floor(age / 3),
        age < 18 ? 2 : 3,
        age < 16 ? 2 : 1,
        age < 24 ? 'w' : 'c'
      );
    })
  }));
  const light = clip('beacon', 7, 5, 72, (t) => ({
    ops: [
      rect(2, 1, 3, 3, 'o'),
      rect(3 + Math.round(2 * cosDeg(t)), 1, 1, 3, 'w'),
      ...(sinDeg(t) > 0.92 ? [rect(0, 2, 7, 1, 'y'), rect(3, 0, 1, 5, 'w')] : [])
    ]
  }));
  const cloth = study(
    'flag',
    [
      {
        name: 'cloth',
        spine: [
          [1, 7],
          [6, 7],
          [11, 7],
          [16, 7]
        ],
        widths: [7, 6, 6, 4],
        fill: 'r',
        swing: [0, 19, 30, 42],
        delay: [0, 3, 6, 9],
        paint: [
          paint('line', 'y', [
            [1, 6],
            [6, 6],
            [11, 6],
            [16, 6]
          ])
        ]
      }
    ],
    {
      frames: 24,
      drive: [
        [0, 0],
        [6, 1],
        [12, 0],
        [18, -1]
      ],
      outline: undefined
    }
  );
  const flag = compilePoses({ ...cloth, width: 20, height: 16 }).recipe;
  const place = (name, at, instance, point, animation = 'default') => ({
    asset: name,
    name,
    at,
    animation,
    ...(instance && { attach: { instance, point } })
  });
  return {
    format: 'pixelforge-scene',
    version: 1,
    name: 'cloudship',
    width: 96,
    height: 64,
    duration: 5760,
    background: '#24274c',
    assets: { carrier, house, smoke, beacon: light, flag },
    instances: [
      place('carrier', [11, 41]),
      place('house', [-25, -29], 'carrier', 'deck'),
      place('flag', [0, -7], 'house', 'mast', 'sway'),
      place('smoke', [-5, -13], 'house', 'chimney'),
      place('beacon', [-3, -3], 'house', 'lens')
    ]
  };
}
