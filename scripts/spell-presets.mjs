// Reviewed pixelforge-fx effects built from shape layers: fifteen spells (the fireball a seamless loop in eight directions),
// a set of cel-shaded water effects and five effects a game needs every day (a landing puff of dust, a bubble of lava
// that pops, a block of ice that shatters, a bubbling pool and a level-up), written to examples/<name>.fx.json by
// scripts/generate-examples.js. Their compiled pixels are pinned in test/shapes.test.js.
export const spellPresets = {
  'slash-hit': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "slash-hit",
    "width": 80,
    "height": 64,
    "palette": {
      "k": "#16182e",
      "b": "#2f4fb3",
      "c": "#4fa3f7",
      "p": "#aee6ff",
      "W": "#ffffff",
      "y": "#ffe066",
      "o": "#ff9a3c"
    },
    "symbols": { "spark": ["W"], "spark-y": ["y"], "spark-o": ["o"] },
    "effects": {
      "slash-hit": {
        "frames": 9,
        "duration": { "from": 40, "to": 90, "ease": "in" },
        "seed": 3,
        "looks": {
          "steel": { "colors": ["b", "c", "p", "W"], "thresholds": [0.15, 0.4, 0.65, 0.88] },
          "flash": { "colors": ["o", "y", "W"], "thresholds": [0.2, 0.5, 0.8] }
        },
        "cleanup": { "corners": true, "strays": true },
        "layers": [
          {
            "kind": "slash",
            "look": "steel",
            "at": [38, 42],
            "frames": [0, 8],
            "radius": 32,
            "width": [15, 11],
            "arc": [195, 345],
            "squash": [1, 0.68],
            "tilt": -16,
            "reveal": 0.3
          },
          {
            "kind": "star",
            "look": "flash",
            "at": [64, 27],
            "frames": [1, 6],
            "radius": [14, 5],
            "width": [3, 1],
            "points": 8,
            "ratio": 0.5,
            "power": [1.3, 0.6],
            "cue": "hit"
          },
          {
            "kind": "ring",
            "look": "flash",
            "at": [64, 27],
            "frames": [2, 7],
            "radius": [4, 13],
            "width": [4, 3, 2],
            "noise": 0.85,
            "scale": 4,
            "power": [1.2, 0.9, 0.3]
          }
        ],
        "emitters": [
          {
            "at": [64, 27],
            "burst": 12,
            "start": 2,
            "angle": [150, 390],
            "speed": [1.5, 2.9],
            "gravity": [0, 0.25],
            "drag": 0.05,
            "life": [4, 6],
            "shapes": ["spark", "spark-y", "spark-o"],
            "trail": { "color": "o", "length": 1 }
          }
        ]
      }
    }
  },
  'fire-explosion': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "fire-explosion",
    "width": 96,
    "height": 96,
    "palette": {
      "W": "#fffbe6",
      "y": "#ffd34d",
      "o": "#ff8a2b",
      "r": "#d6402b",
      "R": "#8f2a2e",
      "s": "#b3a5ad",
      "S": "#867882",
      "k": "#5a4e5b",
      "d": "#3b3140"
    },
    "symbols": {
      "ember-big": [
        "yW",
        "oy"
      ],
      "ember": ["y"],
      "ember-dim": ["o"],
      "ember-end": ["r"]
    },
    "effects": {
      "fire-explosion": {
        "frames": 19,
        "duration": { "from": 45, "to": 100, "ease": "in" },
        "seed": 7,
        "looks": {
          "shock": { "colors": ["o", "y", "W"], "thresholds": [0.25, 0.5, 0.8] },
          "fire": { "colors": ["R", "r", "o", "y", "W"], "thresholds": [0.18, 0.32, 0.46, 0.64, 0.84] },
          "smoke": {
            "colors": ["k", "S"],
            "thresholds": [0.3, 0.75],
            "lit": { "colors": ["s"], "thresholds": [0.2] },
            "shade": { "colors": ["k"], "thresholds": [0.15] },
            "outline": "d"
          }
        },
        "cleanup": { "corners": true, "strays": true },
        "layers": [
          {
            "kind": "ring",
            "look": "shock",
            "at": [48, 62],
            "frames": [1, 8],
            "radius": [10, 46],
            "width": [9, 5, 3],
            "squash": [1, 0.42],
            "noise": 0.85,
            "scale": 5,
            "power": [1.3, 0.9, 0.3]
          },
          {
            "kind": "star",
            "look": "fire",
            "at": [48, 56],
            "frames": [0, 2],
            "radius": [26, 14],
            "points": 8,
            "width": [4, 3],
            "ratio": 0.5,
            "power": 1.2,
            "cue": "boom"
          },
          {
            "kind": "burst",
            "look": "fire",
            "at": [48, 56],
            "frames": [0, 9],
            "radius": [10, 24, 26],
            "noise": 0.75,
            "scale": 5,
            "power": [1.5, 1.15, 0.5, 0.2]
          }
        ],
        "emitters": [
          {
            "name": "smoke",
            "at": [48, 48],
            "area": [32, 14],
            "burst": 18,
            "start": 4,
            "angle": [240, 300],
            "speed": [0.3, 0.9],
            "gravity": [0, -0.05],
            "drag": 0.1,
            "life": [10, 14],
            "blob": { "look": "smoke", "radius": [4, 6, 8, 7.5, 7, 4.75, 1.6] }
          },
          {
            "at": [48, 56],
            "burst": 14,
            "start": 1,
            "angle": [190, 350],
            "speed": [1.8, 3.6],
            "gravity": [0, 0.3],
            "drag": 0.03,
            "life": [7, 12],
            "floor": 78,
            "bounce": 0.3,
            "shapes": ["ember-big", "ember", "ember-dim", "ember-end"],
            "trail": { "color": "r", "length": 1 }
          }
        ]
      }
    }
  },
  'fireball': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "fireball",
    "width": 56,
    "height": 56,
    "palette": { "W": "#fffbe6", "y": "#ffd34d", "o": "#ff8a2b", "r": "#d6402b", "R": "#8f2a2e" },
    "symbols": { "ember-big": ["yW", "oy"], "ember": ["y"], "ember-dim": ["o"], "ember-end": ["r"] },
    "anchor": [28, 28],
    "effects": {
      "fireball": {
        "frames": 8,
        "duration": 60,
        "loop": true,
        "seed": 4,
        "turn": { "angles": [0, 45, 90, 135, 180, 225, 270, 315], "about": [28, 28] },
        "looks": {
          "fire": { "colors": ["R", "r", "o", "y", "W"], "thresholds": [0.12, 0.3, 0.5, 0.7, 0.88] }
        },
        "cleanup": { "corners": true, "strays": true },
        "layers": [
          {
            "kind": "beam",
            "look": "fire",
            "at": [29, 28],
            "to": [5, 28],
            "width": 12,
            "fade": 0.9,
            "wobble": 0.25,
            "wavelength": 7,
            "waves": 2,
            "noise": 0.5,
            "scale": 3,
            "power": 1.3
          },
          {
            "kind": "burst",
            "look": "fire",
            "at": [29, 28],
            "radius": 7.5,
            "noise": 0.3,
            "boil": 6,
            "power": 1.12,
            "seed": 4
          }
        ],
        "emitters": [
          {
            "at": [17, 28],
            "area": [14, 8],
            "rate": 0.7,
            "angle": [160, 200],
            "speed": [0.5, 1.3],
            "drag": 0.04,
            "life": [5, 8],
            "shapes": ["ember-big", "ember", "ember-dim", "ember-end"]
          }
        ]
      }
    }
  },
  'lightning-strike': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "lightning-strike",
    "width": 96,
    "height": 104,
    "palette": { "g": "#2b2433", "v": "#3b2a8c", "b": "#4f7cff", "c": "#8fe9ff", "W": "#ffffff" },
    "symbols": { "spark": ["W"], "spark-c": ["c"], "spark-b": ["b"] },
    "effects": {
      "lightning-strike": {
        "frames": 13,
        "edges": ["top"],
        "duration": { "from": 40, "to": 90, "ease": "in" },
        "seed": 5,
        "looks": {
          "scorch": { "colors": ["g"], "thresholds": [0.3] },
          "bolt": { "colors": ["v", "b", "c", "W"], "thresholds": [0.12, 0.3, 0.55, 0.85] }
        },
        "cleanup": { "corners": true },
        "layers": [
          {
            "kind": "ring",
            "look": "scorch",
            "at": [48, 85],
            "frames": [2, 12],
            "radius": 9,
            "width": 3,
            "fill": 1,
            "squash": [1, 0.35],
            "noise": [0.3, 0.3, 0.8],
            "power": [1, 1, 1, 0.55, 0.2],
            "ease": "linear"
          },
          {
            "kind": "bolt",
            "look": "bolt",
            "at": [52, 0],
            "to": [48, 82],
            "frames": [0, 6],
            "width": [3, 2, 1],
            "glow": [2, 1],
            "jag": 0.4,
            "branches": 3,
            "reroll": 2,
            "reveal": 0.25,
            "flicker": 0.35,
            "noise": 0.5,
            "scale": 3,
            "power": [1.4, 1.1, 0.45]
          },
          {
            "kind": "ring",
            "look": "bolt",
            "at": [48, 84],
            "frames": [1, 8],
            "radius": [3, 30],
            "width": [5, 4, 3],
            "squash": [1, 0.35],
            "noise": 0.85,
            "scale": 4,
            "power": [1.3, 0.8, 0.15]
          },
          {
            "kind": "star",
            "look": "bolt",
            "at": [48, 82],
            "frames": [1, 5],
            "radius": [20, 6],
            "points": 8,
            "width": [3, 1],
            "ratio": 0.45,
            "power": [1.3, 0.7],
            "cue": "strike"
          }
        ],
        "emitters": [
          {
            "at": [48, 82],
            "burst": 12,
            "start": 1,
            "angle": [200, 340],
            "speed": [1.4, 3],
            "gravity": [0, 0.3],
            "life": [6, 10],
            "floor": 86,
            "bounce": 0.4,
            "shapes": ["spark", "spark-c", "spark-b"]
          }
        ]
      }
    }
  },
  'healing-circle': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "healing-circle",
    "width": 96,
    "height": 72,
    "palette": {
      "d": "#14432f",
      "g": "#2a8a4f",
      "m": "#5fd37a",
      "l": "#b6f5a0",
      "W": "#f4ffe8",
      "y": "#ffe07a",
      "Y": "#fff6c4"
    },
    "symbols": {
      "sparkle-big": [
        ".Y.",
        "YWY",
        ".Y."
      ],
      "sparkle": ["Y"],
      "sparkle-dim": ["y"]
    },
    "effects": {
      "healing-circle": {
        "frames": 21,
        "duration": 70,
        "seed": 2,
        "looks": {
          "rune": { "colors": ["d", "g", "m", "l"], "thresholds": [0.1, 0.35, 0.6, 0.82], "dither": 0.8 },
          "light": { "colors": ["g", "m", "l", "W"], "thresholds": [0.1, 0.35, 0.6, 0.85], "dither": 0.3 }
        },
        "cleanup": { "corners": true },
        "layers": [
          {
            "kind": "glyph",
            "look": "rune",
            "at": [48, 52],
            "frames": [0, 20],
            "radius": 36,
            "inner": 0.64,
            "squash": [1, 0.42],
            "runes": 10,
            "double": true,
            "points": 4,
            "step": 1,
            "spin": [0, 26.67],
            "reveal": 0.315,
            "glow": 0,
            "power": [1, 1, 1, 0.957, 0.91, 0.557, 0.14, 0],
            "fill": [0, 0.029, 0.057, 0.06, 0.06, 0.037, 0.009, 0],
            "ease": "linear"
          },
          {
            "kind": "ring",
            "look": "rune",
            "at": [48, 52],
            "frames": [6, 12],
            "radius": [36, 44],
            "width": [5, 2],
            "squash": [1, 0.42],
            "noise": 0.5,
            "power": [0.9, 0.3]
          },
          {
            "kind": "beam",
            "look": "light",
            "at": [48, 52],
            "to": [48, 2],
            "frames": [5, 16],
            "width": [0, 18, 14, 0],
            "reveal": 0.25,
            "wobble": 0.06,
            "wavelength": 10,
            "waves": -4,
            "fade": 0.85,
            "power": [0.65, 0.65, 0.35],
            "ease": "linear",
            "squash": [1, 0.42]
          }
        ],
        "emitters": [
          {
            "at": [48, 48],
            "area": [56, 7],
            "rate": 0.6,
            "start": 4,
            "end": 11,
            "angle": [265, 275],
            "speed": [0.8, 1.4],
            "life": [6, 10],
            "shapes": ["sparkle-big", "sparkle", "sparkle-dim"],
            "behind": true
          },
          {
            "at": [48, 56],
            "area": [56, 7],
            "rate": 0.6,
            "start": 4,
            "end": 11,
            "angle": [265, 275],
            "speed": [0.8, 1.4],
            "life": [6, 10],
            "shapes": ["sparkle-big", "sparkle", "sparkle-dim"]
          }
        ]
      }
    }
  },
  'water': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "water",
    "width": 64,
    "height": 68,
    "palette": { "o": "#123c40", "d": "#2a7f86", "m": "#4fb3b5", "b": "#9fe3e0", "h": "#e8fffb" },
    "effects": {
      "geyser": {
        "frames": 18,
        "duration": 83,
        "seed": 6,
        "looks": {
          "water": {
            "colors": ["m", "b"],
            "thresholds": [0.2, 0.55],
            "light": [-1, -1],
            "lit": { "colors": ["h"], "thresholds": [0.45] },
            "shade": { "colors": ["d"], "thresholds": [0.4] },
            "outline": "o"
          }
        },
        "cleanup": { "corners": true, "strays": true },
        "layers": [
          {
            "kind": "stream",
            "at": [32, 58],
            "through": [[32, 34], [33, 10]],
            "frames": [0, 12],
            "width": [6, 11, 9, 5],
            "taper": [1, 0.8, 0.55, 0],
            "head": [0.25, 1, 1, 0.35],
            "tail": 0,
            "sway": 1.5,
            "wavelength": 18,
            "waves": 2,
            "noise": 0.7,
            "scale": 5,
            "power": [1.3, 1.3, 1.1, 0.4],
            "ease": "linear"
          },
          {
            "kind": "ring",
            "at": [32, 58],
            "frames": [1, 15],
            "radius": [5, 22],
            "width": [4, 2],
            "squash": [1, 0.28],
            "noise": 0.7,
            "power": [1.3, 0.25]
          }
        ],
        "emitters": [
          {
            "name": "crown",
            "at": [33, 12],
            "area": [6, 3],
            "burst": 10,
            "start": 6,
            "angle": [200, 340],
            "speed": [0.9, 2],
            "gravity": [0, 0.24],
            "floor": 58,
            "life": [9, 11],
            "blob": { "radius": [2.6, 2.2, 1.4] }
          },
          {
            "name": "spray",
            "at": [32, 40],
            "line": { "to": [33, 16] },
            "burst": 6,
            "start": 8,
            "angle": [180, 360],
            "speed": [0.3, 0.9],
            "gravity": [0, 0.2],
            "floor": 58,
            "life": [6, 9],
            "blob": { "radius": [1.9, 1.2] }
          }
        ]
      },
      "whip": {
        "frames": 15,
        "duration": 83,
        "seed": 4,
        "looks": {
          "water": {
            "colors": ["m", "b"],
            "thresholds": [0.2, 0.55],
            "light": [-1, -1],
            "lit": { "colors": ["h"], "thresholds": [0.45] },
            "shade": { "colors": ["d"], "thresholds": [0.4] },
            "outline": "o"
          }
        },
        "cleanup": { "corners": true, "strays": true },
        "layers": [
          {
            "kind": "stream",
            "at": [6, 46],
            "through": [[20, 30], [36, 36], [50, 22], [58, 10]],
            "frames": [0, 12],
            "width": [7, 9, 6],
            "taper": [0, 1, 0.6, 0],
            "head": [0.15, 1, 1],
            "tail": [0, 0.15, 1],
            "sway": 2.5,
            "wavelength": 20,
            "waves": 1.5,
            "noise": 0.6,
            "scale": 5,
            "power": [1.3, 1.2, 0.5],
            "ease": "linear"
          }
        ],
        "emitters": [
          {
            "name": "shed",
            "at": [14, 36],
            "line": { "to": [54, 16] },
            "burst": 10,
            "start": 6,
            "angle": [200, 340],
            "speed": [0.3, 1.1],
            "gravity": [0, 0.18],
            "life": [6, 8],
            "blob": { "radius": [2.2, 1.2] }
          }
        ]
      },
      "ring": {
        "frames": 15,
        "duration": 83,
        "seed": 2,
        "looks": {
          "water": {
            "colors": ["m", "b"],
            "thresholds": [0.2, 0.55],
            "light": [-1, -1],
            "lit": { "colors": ["h"], "thresholds": [0.45] },
            "shade": { "colors": ["d"], "thresholds": [0.4] },
            "outline": "o"
          }
        },
        "cleanup": { "corners": true, "strays": true },
        "layers": [
          {
            "kind": "ring",
            "at": [32, 32],
            "frames": [0, 11],
            "radius": [5, 17, 21],
            "width": [7, 6, 4],
            "noise": 1,
            "scale": 5,
            "power": [1.5, 1.2, 0.22]
          }
        ],
        "emitters": [
          {
            "name": "spray",
            "at": [32, 32],
            "ring": { "radius": 20, "outward": true },
            "burst": 12,
            "start": 7,
            "angle": [-20, 20],
            "speed": [0.4, 1],
            "gravity": [0, 0.1],
            "drag": 0.05,
            "life": [6, 7],
            "blob": { "radius": [2.4, 1.4] }
          }
        ]
      },
      "dome": {
        "frames": 18,
        "duration": 83,
        "seed": 8,
        "looks": {
          "water": {
            "colors": ["m", "b"],
            "thresholds": [0.2, 0.55],
            "light": [-1, -1],
            "lit": { "colors": ["h"], "thresholds": [0.45] },
            "shade": { "colors": ["d"], "thresholds": [0.4] },
            "outline": "o"
          },
          "shine": { "colors": ["h"], "thresholds": [0.4] }
        },
        "cleanup": { "corners": true, "strays": true },
        "layers": [
          {
            "kind": "burst",
            "look": "water",
            "at": [32, 56],
            "frames": [0, 8],
            "radius": [3, 14, 16],
            "noise": 0.08,
            "scale": 6,
            "boil": 0,
            "floor": 56,
            "power": [1.5, 1.4, 1.3]
          },
          {
            "kind": "burst",
            "look": "shine",
            "at": [28, 50],
            "frames": [2, 8],
            "radius": [2, 3.4],
            "noise": 0,
            "boil": 0,
            "drift": [0, -1]
          },
          {
            "kind": "ring",
            "at": [32, 56],
            "frames": [8, 16],
            "radius": [14, 28],
            "width": [4, 2],
            "squash": [1, 0.25],
            "noise": 0.7,
            "power": [1.3, 0.25],
            "look": "water"
          }
        ],
        "emitters": [
          {
            "name": "pop",
            "at": [32, 56],
            "ring": { "radius": 15, "arc": [190, 350], "even": true, "outward": true },
            "burst": 11,
            "start": 8,
            "angle": [-10, 10],
            "speed": [1.2, 2],
            "gravity": [0, 0.22],
            "floor": 57,
            "life": [7, 9],
            "blob": { "radius": [2.6, 1.6], "look": "water" }
          }
        ]
      },
      "curl": {
        "frames": 15,
        "duration": 83,
        "seed": 3,
        "looks": {
          "water": {
            "colors": ["m", "b"],
            "thresholds": [0.2, 0.55],
            "light": [-1, -1],
            "lit": { "colors": ["h"], "thresholds": [0.45] },
            "shade": { "colors": ["d"], "thresholds": [0.4] },
            "outline": "o"
          }
        },
        "cleanup": { "corners": true, "strays": true },
        "layers": [
          {
            "kind": "stream",
            "at": [8, 54],
            "through": [[34, 52], [50, 38], [44, 20], [30, 22], [32, 32]],
            "frames": [0, 12],
            "width": [8, 12, 9],
            "taper": [0.5, 1, 0.7, 0],
            "head": [0.2, 1, 1],
            "tail": [0, 0.1, 0.85],
            "noise": 0.6,
            "scale": 5,
            "power": [1.3, 1.2, 0.45],
            "ease": "linear"
          }
        ],
        "emitters": [
          {
            "name": "crest",
            "at": [42, 18],
            "area": [10, 4],
            "burst": 8,
            "start": 6,
            "angle": [200, 290],
            "speed": [0.5, 1.4],
            "gravity": [0, 0.18],
            "life": [6, 8],
            "blob": { "radius": [2.2, 1.3] }
          }
        ]
      }
    }
  },
  // A looping vortex: a boiling aura ring round a dark core, motes that swirl in (attract swirl) and wisps that
  // wander inside it (turbulence) and cool as they fade (blob power), drawn over the motes (front).
  'vortex': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "vortex",
    "width": 64,
    "height": 64,
    "anchor": [
      32,
      56
    ],
    "palette": {
      "k": "#140a26",
      "d": "#2b1452",
      "v": "#5a2a9c",
      "m": "#9a4ad8",
      "p": "#d58cff",
      "W": "#fbeaff",
      "o": "#3a1d66"
    },
    "symbols": {
      "mote": [
        "W"
      ],
      "mote-dim": [
        "p"
      ],
      "spark": [
        ".W.",
        "WpW",
        ".W."
      ],
      "fleck": [
        "m"
      ]
    },
    "effects": {
      "vortex": {
        "frames": 16,
        "duration": 70,
        "loop": true,
        "seed": 5,
        "looks": {
          "core": {
            "colors": [
              "k",
              "d"
            ],
            "thresholds": [
              0.15,
              0.5
            ]
          },
          "rim": {
            "colors": [
              "v",
              "m",
              "p",
              "W"
            ],
            "thresholds": [
              0.2,
              0.45,
              0.7,
              0.9
            ],
            "dither": 0.4,
            "outline": "o"
          },
          "wisp": {
            "colors": [
              "v",
              "m",
              "p"
            ],
            "thresholds": [
              0.3,
              0.6,
              0.9
            ],
            "front": true
          }
        },
        "layers": [
          {
            "kind": "burst",
            "look": "core",
            "at": [
              32,
              32
            ],
            "radius": 13,
            "squash": [
              0.62,
              1
            ],
            "noise": 0.35,
            "scale": 5,
            "boil": 6
          },
          {
            "kind": "aura",
            "look": "rim",
            "at": [
              32,
              32
            ],
            "around": [
              9,
              14
            ],
            "width": 3,
            "rise": 1,
            "noise": 0.5,
            "scale": 4,
            "boil": 8
          }
        ],
        "emitters": [
          {
            "at": [
              32,
              32
            ],
            "ring": {
              "radius": [
                17,
                24
              ],
              "outward": true
            },
            "angle": [
              80,
              100
            ],
            "rate": 2.6,
            "speed": [
              0.7,
              1
            ],
            "life": [
              10,
              14
            ],
            "attract": {
              "at": [
                32,
                32
              ],
              "strength": 0.24,
              "swirl": 0.2
            },
            "drag": 0.04,
            "trail": {
              "color": "v",
              "length": 2
            },
            "shapes": [
              "mote",
              "mote-dim",
              "fleck"
            ]
          },
          {
            "at": [
              32,
              32
            ],
            "ring": {
              "radius": [
                5,
                8
              ]
            },
            "rate": 0.9,
            "angle": [
              0,
              360
            ],
            "speed": [
              0.2,
              0.4
            ],
            "life": [
              10,
              14
            ],
            "drag": 0.06,
            "attract": {
              "at": [
                32,
                32
              ],
              "strength": 0.02,
              "swirl": 0.12
            },
            "turbulence": {
              "strength": 0.08,
              "scale": 7
            },
            "blob": {
              "look": "wisp",
              "radius": [
                2,
                2.8,
                1.6
              ],
              "power": [
                1.2,
                0.55
              ]
            }
          },
          {
            "at": [
              32,
              32
            ],
            "area": [
              12,
              22
            ],
            "rate": 0.25,
            "life": [
              3,
              4
            ],
            "speed": 0,
            "shapes": [
              "spark"
            ]
          }
        ]
      }
    }
  },
  // A one-shot meteor: a head that shares its path and window with the trail emitters, so smoke, a fire tail of
  // cooling blobs (blob power) and embers keep pace with it, then an impact with fiery debris, rock chips that tumble
  // (spin) and rising smoke (keyed rate).
  'meteor': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "meteor",
    "width": 64,
    "height": 64,
    "anchor": [
      40,
      54
    ],
    "palette": {
      "r": "#8a2a1a",
      "o": "#e0661e",
      "y": "#ffc23a",
      "W": "#fff6d8",
      "s": "#5e5458",
      "g": "#8a8084",
      "l": "#b8b0b0",
      "k": "#3e3438"
    },
    "symbols": {
      "ember": [
        "y"
      ],
      "ember-dim": [
        "o"
      ],
      "ember-out": [
        "r"
      ],
      "chip": [
        ".s",
        "sg"
      ],
      "chip-big": [
        ".ss",
        "sgg",
        "sg."
      ]
    },
    "effects": {
      "meteor": {
        "frames": 23,
        "edges": ["top"],
        "duration": 60,
        "seed": 3,
        "looks": {
          "smoke": {
            "colors": [
              "s",
              "g",
              "l"
            ],
            "thresholds": [
              0.3,
              0.6,
              0.95
            ],
            "lit": {
              "colors": [
                "l"
              ],
              "thresholds": [
                0.35
              ]
            },
            "shade": {
              "colors": [
                "k"
              ],
              "thresholds": [
                0.45
              ]
            },
            "reach": 2
          },
          "fire": {
            "colors": [
              "r",
              "o",
              "y",
              "W"
            ],
            "thresholds": [
              0.2,
              0.42,
              0.66,
              0.86
            ],
            "dither": 0.3
          }
        },
        "layers": [
          {
            "kind": "burst",
            "look": "fire",
            "path": [
              [
                6,
                4
              ],
              [
                22,
                26
              ],
              [
                40,
                54
              ]
            ],
            "frames": [
              0,
              9
            ],
            "radius": [
              4.5,
              6
            ],
            "noise": 0.3,
            "ease": "linear",
            "power": 1.4
          },
          {
            "kind": "burst",
            "look": "fire",
            "at": [
              40,
              54
            ],
            "frames": [
              8,
              15
            ],
            "radius": [
              4,
              13,
              9
            ],
            "noise": [
              0.2,
              0.7
            ],
            "hole": [
              0,
              0,
              0.6
            ],
            "power": [
              1.4,
              0.4
            ],
            "squash": [
              1,
              0.7
            ],
            "cue": "impact"
          },
          {
            "kind": "ring",
            "look": "fire",
            "at": [
              40,
              55
            ],
            "frames": [
              9,
              15
            ],
            "radius": [
              4,
              22
            ],
            "width": [
              4,
              2
            ],
            "squash": [
              1,
              0.35
            ],
            "noise": 0.5,
            "power": [
              1.1,
              0.5
            ]
          }
        ],
        "emitters": [
          {
            "path": [
              [
                6,
                4
              ],
              [
                22,
                26
              ],
              [
                40,
                54
              ]
            ],
            "rate": [
              1.4,
              3
            ],
            "end": 9,
            "angle": [
              250,
              290
            ],
            "speed": [
              0.1,
              0.25
            ],
            "life": [
              8,
              12
            ],
            "drag": 0.1,
            "turbulence": {
              "strength": 0.08,
              "scale": 6
            },
            "blob": {
              "look": "smoke",
              "radius": [
                1.8,
                3,
                2.2
              ],
              "size": [
                0.8,
                1.3
              ]
            }
          },
          {
            "path": [
              [
                6,
                4
              ],
              [
                22,
                26
              ],
              [
                40,
                54
              ]
            ],
            "rate": 3,
            "end": 9,
            "angle": [
              215,
              245
            ],
            "speed": [
              0.4,
              0.8
            ],
            "life": [
              3,
              5
            ],
            "drag": 0.1,
            "blob": {
              "look": "fire",
              "radius": [
                2.4,
                1.2
              ],
              "power": [
                1.5,
                0.3
              ]
            }
          },
          {
            "path": [
              [
                6,
                4
              ],
              [
                22,
                26
              ],
              [
                40,
                54
              ]
            ],
            "rate": 1,
            "end": 9,
            "angle": [
              200,
              250
            ],
            "speed": [
              0.5,
              1
            ],
            "life": [
              3,
              6
            ],
            "shapes": [
              "ember",
              "ember-dim",
              "ember-out"
            ]
          },
          {
            "at": [
              40,
              52
            ],
            "area": [
              6,
              2
            ],
            "burst": 14,
            "start": 9,
            "angle": [
              195,
              345
            ],
            "speed": [
              1.2,
              2.6
            ],
            "life": [
              8,
              13
            ],
            "gravity": [
              0,
              0.22
            ],
            "floor": 56,
            "bounce": 0.3,
            "blob": {
              "look": "fire",
              "radius": 1.3,
              "power": [
                1.6,
                0.5
              ]
            }
          },
          {
            "at": [
              40,
              52
            ],
            "area": [
              8,
              2
            ],
            "burst": 6,
            "start": 9,
            "angle": [
              200,
              340
            ],
            "speed": [
              1.4,
              2.4
            ],
            "life": [
              8,
              11
            ],
            "gravity": [
              0,
              0.25
            ],
            "floor": 57,
            "bounce": 0.25,
            "spin": [
              -90,
              90
            ],
            "shapes": [
              [
                "chip"
              ],
              [
                "chip-big"
              ]
            ],
            "dissolve": 0.4
          },
          {
            "at": [
              40,
              52
            ],
            "area": [
              18,
              3
            ],
            "rate": [
              3,
              0
            ],
            "start": 10,
            "end": 14,
            "angle": [
              255,
              285
            ],
            "speed": [
              0.5,
              0.9
            ],
            "life": [
              6,
              9
            ],
            "drag": 0.06,
            "turbulence": {
              "strength": 0.1,
              "scale": 7
            },
            "blob": {
              "look": "smoke",
              "radius": [
                2.4,
                4,
                1
              ],
              "size": [
                0.7,
                1.4
              ]
            }
          }
        ]
      }
    }
  },
  // A looping shield bubble: a ring whose breaks churn (boil) with a dithered glow round it (halo), a highlight arc,
  // glints spread evenly inside (ring fill) and motes that drift round it (attract swirl).
  'shield': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "shield",
    "width": 48,
    "height": 48,
    "anchor": [
      24,
      40
    ],
    "palette": {
      "n": "#1b2f6b",
      "b": "#2f6fd6",
      "c": "#5fc8ff",
      "W": "#e8fbff",
      "d": "#16244f"
    },
    "symbols": {
      "glint": [
        ".W.",
        "WcW",
        ".W."
      ],
      "mote": [
        "c"
      ],
      "mote-hot": [
        "W"
      ]
    },
    "effects": {
      "shield": {
        "frames": 12,
        "duration": 80,
        "loop": true,
        "seed": 4,
        "looks": {
          "bubble": {
            "colors": [
              "n",
              "b",
              "c",
              "W"
            ],
            "thresholds": [
              0.18,
              0.4,
              0.68,
              0.9
            ],
            "dither": 0.35,
            "halo": {
              "color": "d",
              "width": 2
            }
          },
          "shine": {
            "colors": [
              "c",
              "W"
            ],
            "thresholds": [
              0.3,
              0.75
            ]
          }
        },
        "layers": [
          {
            "kind": "ring",
            "look": "bubble",
            "at": [
              24,
              24
            ],
            "radius": 16,
            "width": 3,
            "noise": 0.45,
            "scale": 5,
            "boil": 10
          },
          {
            "kind": "slash",
            "look": "shine",
            "at": [
              24,
              24
            ],
            "radius": 13,
            "width": 2.5,
            "arc": [
              195,
              255
            ],
            "reveal": 0
          }
        ],
        "emitters": [
          {
            "at": [
              24,
              24
            ],
            "ring": {
              "radius": [
                6,
                15
              ],
              "fill": true
            },
            "rate": 0.4,
            "life": [
              3,
              4
            ],
            "speed": 0,
            "shapes": [
              "glint"
            ]
          },
          {
            "at": [
              24,
              24
            ],
            "ring": {
              "radius": 17,
              "outward": true
            },
            "angle": 90,
            "rate": 1.2,
            "speed": [
              0.6,
              0.9
            ],
            "life": [
              6,
              9
            ],
            "attract": {
              "at": [
                24,
                24
              ],
              "strength": 0.06,
              "swirl": 0.05
            },
            "shapes": [
              "mote-hot",
              "mote"
            ]
          }
        ]
      }
    }
  },
  // A looping portal in a stone arch, lit by its own light (shine): a glow that hugs the arch's frame (an aura round
  // the stones beside the opening, half of it hidden under the arch drawn over it) on a dark fill, with wisps and
  // sparks inside. The arch is drawn as it looks fully lit and is solid to the light, so its inner faces are lit,
  // the stone darkens further in and its outer side is left dark.
  'stone-portal': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "stone-portal",
    "width": 72,
    "height": 88,
    "anchor": [36, 87],
    "palette": {
      "S": "#a9b0c9",
      "s": "#7f87a6",
      "t": "#5f6789",
      "j": "#3b4162",
      "o": "#22263d",
      "k": "#140a26",
      "d": "#2b1452",
      "v": "#5a2a9c",
      "m": "#9a4ad8",
      "p": "#d58cff",
      "W": "#fbeaff",
      "D": "#0d0b2099",
      "u": "#0d0b2066",
      "n": "#0d0b2033",
      "z": "#00000000",
      "h": "#9a5cff4d",
      "i": "#b47cff80"
    },
    "symbols": {
      "arch": [
        ".............................oooooooooo.............................",
        "..........................oooSSSSSSSsSsooo..........................",
        ".......................oooSsSSsssStssssSSSooo.......................",
        "......................ooSSssSstsSsssssssssSSoo......................",
        "....................oojjsssssSsssssssssSssssjjoo....................",
        "...................ooSSjssssssssSssssssssstsjSSoo...................",
        "..................oSSssjjssSssstsssssssssssjjssSSo..................",
        ".................oSSssstjssssssssssssssssssjsSssSSo.................",
        "................osSssssssjssssssssssssssssjssssssSSo................",
        "...............ojjsssssssjjsssstsssssssssjjsssstssjjo...............",
        "..............oossjsstssssjsssstssssssStsjSstssssjsSoo..............",
        "..............oSsssjjtssssjjs..........sjjsSsssjjsssSo..............",
        ".............oSSssssjjsssss..............SssssjjssstSSo.............",
        ".............osssssttjjsss................sssjjssSsssso.............",
        "............oSSssstsssjjs..................SjjssssSssSSo............",
        "............ojtsssssstsS....................ssssssssssjo............",
        "............ojjjjstSsss......................Ssssssjjjjo............",
        "...........osSssjjjsss........................sssjjjtsSSo...........",
        "...........oSssssssjjj........................jjjtsssssSo...........",
        "...........oSssssSSssj........................jssssSsssSo...........",
        "...........ossssssSss..........................ssssssssSo...........",
        "...........oSssssssss..........................ssssssssSo...........",
        "...........oSssStssss..........................ssssssssSo...........",
        "...........oSSSSSSsSS..........................SSsSSSSsSo...........",
        "...........osssssSsss..........................ssttssssso...........",
        "...........osssssssss..........................ssssssssso...........",
        "...........ossSssssSs..........................ssssssssso...........",
        "...........osssssssss..........................sstssSSsso...........",
        "...........osssssssss..........................ssssssssso...........",
        "...........ojjjjjjjjj..........................jjjjjjjjjo...........",
        "...........oSSSSjSSSS..........................SSsSjSSSSo...........",
        "...........osSssjsSss..........................ssSsjssSso...........",
        "...........ossssjtsss..........................sssSjstsso...........",
        "...........ossssjstss..........................sstsjsSsso...........",
        "...........ossssjstss..........................ssssjsssso...........",
        "...........osstsjssts..........................ssssjsSsso...........",
        "...........ojjjjjjjjj..........................jjjjjjjjjo...........",
        "...........oSsssSSSsS..........................sSSsSsSSSo...........",
        "...........otssssssss..........................sSstsSssso...........",
        "...........osssSssssS..........................tsssssssso...........",
        "...........osssstssst..........................ssstssssso...........",
        "...........ossssssSst..........................ssssssssso...........",
        "...........osssssssss..........................ssssSsstso...........",
        "...........ojjjjjjjjj..........................jjjjjjjjjo...........",
        "...........oSSSSjSsSS..........................sSSsjSsSSo...........",
        "...........ossssjssss..........................sSssjsSsso...........",
        "...........ossssjssSs..........................ssssjsssso...........",
        "...........osstsjssss..........................stssjtssso...........",
        "...........ossstjssts..........................sSSsjsssso...........",
        "...........ottSsjSsss..........................ssssjsssso...........",
        "...........ojjjjjjjjj..........................jjjjjjjjjo...........",
        "...........oSSSsSSSSS..........................SSsSSSSSSo...........",
        "...........oSssssssss..........................SSssssssso...........",
        "...........osstsssSss..........................ssssssssso...........",
        "...........osstsssSss..........................sstSssssto...........",
        "...........ostststssS..........................ssssssssso...........",
        "...........osSsssssss..........................ssssssstso...........",
        "...........ojjjjjjjjj..........................jjjjjjjjjo...........",
        "...........oSSSSjSSSS..........................SSSsjSSSSo...........",
        "...........ostssjssSS..........................ssssjtssso...........",
        "...........oSsssjssss..........................ssssjstsso...........",
        "...........ossssjssss..........................ssssjsssso...........",
        "...........oSsssjssss..........................ssssjsssso...........",
        "...........ossssjssss..........................sStsjssSso...........",
        "...........ojjjjjjjjj..........................jjjjjjjjjo...........",
        "....oSSSSjSsssSSSsSsSjSSSSSSSSSSSjSSsSsSSSSSsjSsSsSSSSSsSjSsSSso....",
        "....ossssjstsssssstssjsssstssssssjstssstsssssjssssssSsttsjsSssso....",
        "....ossssjsssssssssssjsssssssstssjssssssSssssjsssssssssssjssssso....",
        "....ojjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjo....",
        "oSsjsSSSssSsSSsjSSSSSSSSSsSjsSSSSSSsSSSjSSSsSsSSSSSjSSSsSSSSSSSjSSSo",
        "otsjsstssssssssjtssssssSsstjsSssssssSssjssssstsssssjsssssssStssjssso",
        "ossjsssssssSsssjsssssssstssjsstssssssssjsssssssssssjsssssssssssjssso",
        "oooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooo"
      ],
      "frame": [
        "..........oooooooooo..........",
        "........oooooooooooooo........",
        "......oooo..........oooo......",
        ".....ooo..............ooo.....",
        "....ooo................ooo....",
        "...ooo..................ooo...",
        "..ooo....................ooo..",
        "..oo......................oo..",
        ".oo........................oo.",
        ".oo........................oo.",
        ".oo........................oo.",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oo..........................oo",
        "oooooooooooooooooooooooooooooo",
        "oooooooooooooooooooooooooooooo"
      ],
      "mote": ["W"],
      "mote-dim": ["p"],
      "fleck": ["m"],
      "spark": [
        ".W.",
        "WpW",
        ".W."
      ]
    },
    "effects": {
      "stone-portal": {
        "frames": 24,
        "duration": 70,
        "loop": true,
        "seed": 5,
        "edges": ["bottom"],
        "looks": {
          "void": { "colors": ["k"], "thresholds": [0.3] },
          "swirl": { "colors": ["d", "v"], "thresholds": [0.3, 0.72] },
          "rim": { "colors": ["v", "m", "p", "W"], "thresholds": [0.14, 0.36, 0.6, 0.84], "dither": 0.4 },
          "wisp": { "colors": ["v", "m", "p"], "thresholds": [0.3, 0.6, 0.9] }
        },
        "layers": [
          { "kind": "ring", "look": "void", "at": [35.5, 52], "radius": 36, "width": 3, "fill": 1, "squash": [0.62, 1] },
          {
            "kind": "burst",
            "look": "swirl",
            "at": [35.5, 52],
            "radius": 17,
            "squash": [0.6, 1],
            "noise": 0.6,
            "scale": 6,
            "boil": 6
          },
          {
            "kind": "aura",
            "look": "rim",
            "symbol": "frame",
            "at": [21, 24],
            "width": 6,
            "rise": 1,
            "noise": 0.6,
            "scale": 4,
            "boil": 8
          }
        ],
        "emitters": [
          { "name": "arch", "at": [2, 15], "sprite": { "symbol": "arch", "draw": true } },
          {
            "at": [35.5, 52],
            "ring": { "radius": [3, 9] },
            "rate": 0.75,
            "angle": [0, 360],
            "speed": [0.2, 0.4],
            "life": [10, 14],
            "drag": 0.06,
            "attract": { "at": [35.5, 52], "strength": 0.02, "swirl": 0.12 },
            "turbulence": { "strength": 0.08, "scale": 7 },
            "blob": { "look": "wisp", "radius": [2, 2.8, 1.6], "power": [1.2, 0.55] }
          },
          { "at": [35.5, 50], "area": [16, 40], "rate": 0.3, "life": [3, 4], "speed": 0, "shapes": ["spark"] },
          {
            "at": [35.5, 77],
            "area": [20, 3],
            "rate": 0.5,
            "angle": [260, 280],
            "speed": [0.5, 0.9],
            "life": [8, 12],
            "sway": { "amplitude": [1, 0], "period": 8 },
            "shapes": ["mote", "mote-dim", "fleck"]
          }
        ],
        "shine": {
          "keys": { "W": 1.5, "p": 1, "m": 0.6, "v": 0.2, "d": 0, "k": 0 },
          "reach": 26,
          "depth": 8,
          "ease": 0.5,
          "thresholds": [0.1, 0.22, 0.38, 0.56, 0.76],
          "colors": ["u", "n", "z", "h", "i"],
          "dark": "D",
          "solid": ["arch"],
          "dither": 0.45
        }
      }
    }
  },
  // A frost nova on open ground, seen from above and in front: a flash where the caster stands, a ring of frost that
  // runs out and leaves a see-through sheet of it on the ground, small ice popping up behind the front, and a crown
  // of tall ice where the front stops. The sheet melts from the middle out and the crown last. The ice is drawn as
  // symbols, one per step of a cluster's life (up past its full height, settled, standing, sinking and dulling), and
  // `ground: 0` stands every step on the row its particle was born on. Each half of the ellipse has its own emitters,
  // the far half first, so near ice is drawn over far ice. Drawn under a character it needs no parts.
  'frost-nova': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "frost-nova",
    "width": 144,
    "height": 96,
    "anchor": [72, 62],
    "palette": {
      "W": "#ffffff",
      "p": "#d8f6ff",
      "c": "#8fe0ff",
      "b": "#4aa8e8",
      "B": "#2f5fb3",
      "f": "#2f7fd866",
      "g": "#5cbcf58c",
      "h": "#aee8ffbf"
    },
    "symbols": {
      "glint-1": ["p"],
      "glint-3": [
        ".c.",
        "cWc",
        ".c."
      ],
      "glint-5": [
        "..c..",
        "..p..",
        "cpWpc",
        "..p..",
        "..c.."
      ],
      "fleck": ["c"],
      "fleck-dim": ["b"],
      "tall-0": [
        ".....W.......",
        ".....Wb......",
        "....WbB......",
        "....WcbB.....",
        "....pcbB.Wb..",
        ".Wb.pcbB.WbB.",
        ".pB.pcBB.pBB."
      ],
      "tall-1": [
        "....W........",
        "....W........",
        "....p........",
        "....Wb.......",
        "....Wb.......",
        "....WbB......",
        "....WbB......",
        "...WcbB......",
        "...pcbB......",
        "...pcbbB...W.",
        "...pcbbB..Wb.",
        "W..pcbbB..Wb.",
        "Wb.pcbbB.WbB.",
        "Wb.pcbbB.pcbB",
        "pbBpcbbBpcbB.",
        "pbBpcbbBpcbB.",
        ".pBBpcBBBcBB."
      ],
      "tall-2": [
        "....W........",
        "....W........",
        "....p........",
        "...Wb........",
        "...Wb........",
        "...Wb........",
        "...WbB.......",
        "...WbB.......",
        "...WbB.......",
        "...WcbB......",
        "...WcbB......",
        "..WcbbB......",
        "...pcbbB...W.",
        "...pcbbB...W.",
        "..pccbbB...p.",
        "..pccbbB..Wb.",
        "W.pccbbB..Wb.",
        "W.pccbbB..WbB",
        "Wb.pccbbBpbB.",
        "Wb.pccbbBpcbB",
        "WbBpccbbBpcbB",
        "pbBpccbbBcbB.",
        "pbBpccbbBcbB.",
        "pbBpccbbBcbB.",
        ".pBBccBBBcBB."
      ],
      "tall-3": [
        "....W........",
        "....W........",
        "....p........",
        "...Wb........",
        "...Wb........",
        "...WbB.......",
        "...WbB.......",
        "...WcbB......",
        "...WcbB......",
        "...WcbB......",
        "...pcbbB.....",
        "...pcbbB...W.",
        "..pccbbB...W.",
        "..pccbbB..Wb.",
        "W.pccbbB..Wb.",
        "W.pccbbB..WbB",
        "Wb.pccbbBpcbB",
        "Wb.pccbbBpcbB",
        "pbBpccbbBpcbB",
        "pbBpccbbBcbB.",
        "pbBpccbbBcbB.",
        ".pBBccBBBcBB."
      ],
      "tall-4": [
        "....W........",
        "....W........",
        "....p........",
        "...Wb........",
        "....Wb.......",
        "...WbB.......",
        "...WbB.......",
        "...WcbB......",
        "...WcbB......",
        "...WcbbB.....",
        "...pcbbB.....",
        "..pccbbB...W.",
        "..pccbbB...W.",
        "W.pccbbB..Wb.",
        "W.pccbbB..WbB",
        "Wb.pccbbBWbB.",
        "Wb.pccbbBpcbB",
        "pbBpccbbBpcbB",
        "pbBpccbbBcbB.",
        "pbBpccbbBcbB.",
        ".pBBccBBBcBB."
      ],
      "tall-5": [
        "....p........",
        "....p........",
        "....pb.......",
        "....pb.......",
        "...pbB.......",
        "...pbB.......",
        "...pcbB......",
        "...pcbB......",
        "...pcbbB.....",
        "...ccbbB...p.",
        "..cccbbB...p.",
        "p.cccbbB..pb.",
        "p..cccbbBpbB.",
        "pb.cccbbBpcbB",
        "pbBcccbbBccbB",
        "cbBcccbbBcbB.",
        "cbBcccbbBcbB.",
        ".cBBccBBBcBB."
      ],
      "tall-6": [
        "....p........",
        "....p........",
        "....pb.......",
        "....pb.......",
        "....pbB......",
        "....pbB......",
        "...pcbB......",
        "...ccbbB...p.",
        "...ccbbB..p..",
        ".p.ccbbB..pb.",
        ".p.ccbbB.pbB.",
        ".pbccbbB.cbB.",
        ".cbccbbB.cbB.",
        ".cB.ccBBBcBB."
      ],
      "tall-7": [
        ".....c.......",
        ".....c.......",
        "....cb.......",
        "....cbB......",
        "....cbbB.....",
        "....cbbB..c..",
        ".c..cbbB.cb..",
        ".cb.cbbB.cbB.",
        ".cB.cbBB.cBB."
      ],
      "tall-8": [
        ".....cb......",
        "....cbB......",
        ".cb.cbbB.cb..",
        ".cB.cbBB.cBB."
      ],
      "lean-0": [
        ".....W.....",
        ".....Wb....",
        ".W..WbB....",
        ".Wb.pbB....",
        ".pB.pBB...."
      ],
      "lean-1": [
        ".......W...",
        "......W....",
        "......p....",
        "......Wb...",
        ".....Wb....",
        ".....WbB...",
        ".....WbB...",
        "W...pcbB...",
        "W...pcbB...",
        "Wb..pcbB...",
        "WbBpcbB....",
        "pbBpcbB....",
        "pbBpcbB....",
        ".pBpcBB...."
      ],
      "lean-2": [
        ".......W...",
        ".......W...",
        ".......p...",
        "......Wb...",
        "......Wb...",
        "......Wb...",
        "......WbB..",
        ".....WbB...",
        ".....WbB...",
        ".....WcbB..",
        "....pcbB...",
        "W...pcbbB..",
        "W...pcbbB..",
        "p...pcbbB..",
        "Wb.pcbbB...",
        "Wb.pcbbB...",
        "pbBpcbbB...",
        "pbBpcbbB...",
        "pbBpcbbB...",
        "pbBpcbbB...",
        ".pBpcBBB..."
      ],
      "lean-3": [
        ".......W...",
        ".......W...",
        ".......p...",
        "......Wb...",
        "......Wb...",
        "......WbB..",
        ".....WbB...",
        ".....WcbB..",
        ".....WcbB..",
        "W...pcbB...",
        "W...pcbbB..",
        "Wb..pcbbB..",
        "Wb.pcbbB...",
        "WbBpcbbB...",
        "pbBpcbbB...",
        "pbBpcbbB...",
        "pbBpcbbB...",
        ".pBpcBBB..."
      ],
      "lean-4": [
        ".......W...",
        ".......W...",
        ".......p...",
        "......Wb...",
        "......Wb...",
        ".....WbB...",
        ".....WbB...",
        ".....WcbB..",
        "W...pcbB...",
        "W...pcbbB..",
        "Wb..pcbbB..",
        "Wb.pcbbB...",
        "WbBpcbbB...",
        "pbBpcbbB...",
        "pbBpcbbB...",
        "pbBpcbbB...",
        ".pBpcBBB..."
      ],
      "lean-5": [
        ".......p...",
        ".......p...",
        "......pb...",
        "......pb...",
        ".....pbB...",
        ".....pbB...",
        "....pcbB...",
        "....ccbB...",
        "p..ccbbB...",
        "p..ccbbB...",
        "pb.ccbbB...",
        "pbBccbbB...",
        "cbBccbbB...",
        "cbBccbbB...",
        ".cBccBBB..."
      ],
      "lean-6": [
        "......p....",
        "......p....",
        ".....pb....",
        ".....pb....",
        ".....pbB...",
        "p...ccbB...",
        ".p..ccbB...",
        "pb..ccbB...",
        ".cbccbB....",
        ".cbccbB....",
        ".cBccBB...."
      ],
      "lean-7": [
        "......c....",
        ".....cb....",
        "....cbB....",
        ".c..cbbB...",
        ".cbcbbB....",
        ".cbcbbB....",
        ".cBcbBB...."
      ],
      "lean-8": [
        ".....c.....",
        "....cb.....",
        ".cb.cbB....",
        ".cB.cBB...."
      ],
      "twin-0": [
        "..W........",
        "..Wb....W..",
        ".WbB...Wb..",
        ".pbB...pbB.",
        "..pBB..pBB."
      ],
      "twin-1": [
        ".W.........",
        ".W.........",
        ".Wb......W.",
        ".Wb......W.",
        ".WbB....Wb.",
        "pcbB...WbB.",
        "pcbB...WcbB",
        ".pcbB..pcbB",
        ".pcbB.pcbB.",
        ".pcbB.pcbB.",
        ".pcBB.pcBB."
      ],
      "twin-2": [
        ".W.........",
        ".W.........",
        ".p.........",
        "Wb.......W.",
        ".Wb......W.",
        "WbB......p.",
        "WbB.....Wb.",
        "WcbB....Wb.",
        "pcbB....WbB",
        "pcbbB...WbB",
        "pcbbB..pcbB",
        "pcbbB..pcbB",
        "pcbbB..pcbB",
        "pcbbB.pcbB.",
        "pcbbB.pcbB.",
        "pcbbB.pcbB.",
        ".pcBBBpcBB."
      ],
      "twin-3": [
        ".W.........",
        ".W.........",
        "Wb.........",
        ".Wb......W.",
        "WbB......W.",
        "WbB......Wb",
        "WcbB....Wb.",
        "pcbB....WbB",
        "pcbbB...WbB",
        "pcbbB..pcbB",
        "pcbbB..pcbB",
        "pcbbB..pcbB",
        "pcbbB.pcbB.",
        "pcbbB.pcbB.",
        ".pcBBBpcBB."
      ],
      "twin-4": [
        ".W.........",
        ".W.........",
        ".Wb........",
        ".Wb......W.",
        "WbB......W.",
        "WbB.....Wb.",
        "WcbB....Wb.",
        "pcbbB...WbB",
        "pcbbB..pcbB",
        "pcbbB..pcbB",
        "pcbbB..pcbB",
        "pcbbB.pcbB.",
        "pcbbB.pcbB.",
        ".pcBBBpcBB."
      ],
      "twin-5": [
        ".p.........",
        ".p.........",
        ".pb......p.",
        "pbB......p.",
        ".pbB....pb.",
        "pcbB...pbB.",
        "ccbbB..pbB.",
        "ccbbB..ccbB",
        "ccbbB.ccbB.",
        "ccbbB.ccbB.",
        "ccbbB.ccbB.",
        ".ccBBBccBB."
      ],
      "twin-6": [
        ".p.........",
        "..p........",
        ".pb......p.",
        ".pbB....p..",
        "pcbB....pb.",
        ".ccbB..pbB.",
        ".ccbB..cbB.",
        ".ccbB..cbB.",
        ".ccBB..cBB."
      ],
      "twin-7": [
        "..c........",
        ".cb.....c..",
        ".cbB...cb..",
        ".cbbB..cbB.",
        ".cbbB..cbB.",
        ".cbBB..cBB."
      ],
      "twin-8": [
        "..cb.......",
        ".cbB...cb..",
        "..cBB..cBB."
      ],
      "mid-0": [
        ".....W.....",
        "....Wb.....",
        ".Wb.pbB....",
        ".pB.pBB...."
      ],
      "mid-1": [
        ".....W.....",
        ".....W.....",
        ".....Wb....",
        "....WbB....",
        ".W.WcbB....",
        ".WbpcbB....",
        "WbBpcbB....",
        "pbBpcbB....",
        ".pBBcBB...."
      ],
      "mid-2": [
        ".....W.....",
        ".....W.....",
        ".....p.....",
        ".....Wb....",
        ".....Wb....",
        "....WbB....",
        "....WbB....",
        ".W.pcbB....",
        ".W.pcbB....",
        "Wb.pcbB....",
        "WbBpcbB....",
        "pbBpcbB....",
        "pbBpcbB....",
        ".pBBcBB...."
      ],
      "mid-3": [
        ".....W.....",
        ".....W.....",
        ".....Wb....",
        ".....Wb....",
        "....WbB....",
        "....WbB....",
        ".W.pcbB....",
        "Wb.pcbB....",
        ".WbpcbB....",
        "pbBpcbB....",
        "pbBpcbB....",
        ".pBBcBB...."
      ],
      "mid-4": [
        ".....W.....",
        ".....W.....",
        ".....Wb....",
        ".....Wb....",
        "....WbB....",
        ".W.pcbB....",
        "Wb.pcbB....",
        ".WbpcbB....",
        "pbBpcbB....",
        "pbBpcbB....",
        ".pBBcBB...."
      ],
      "mid-5": [
        ".....p.....",
        ".....p.....",
        ".....pb....",
        "....pbB....",
        "....pbB....",
        ".p.ccbB....",
        ".pbccbB....",
        "pbBccbB....",
        "cbBccbB....",
        ".cBBcBB...."
      ],
      "mid-6": [
        ".....p.....",
        ".....p.....",
        "....pb.....",
        ".p..pbB....",
        ".pb.cbB....",
        ".cb.cbB....",
        ".cB.cBB...."
      ],
      "mid-7": [
        ".....c.....",
        "....cb.....",
        "....cbB....",
        ".cb.cbB....",
        ".cB.cBB...."
      ],
      "mid-8": [
        "....cb.....",
        ".cB.cBB...."
      ],
      "low-0": [
        "..WbWb.",
        "..pBpB."
      ],
      "low-1": [
        "..W....",
        "..Wb.W.",
        ".WbBWb.",
        ".pbBpbB",
        "..pBpBB"
      ],
      "low-2": [
        "..W....",
        "..W....",
        ".Wb..W.",
        "..Wb.Wb",
        ".pbB.Wb",
        ".pbBpbB",
        ".pbBpbB",
        "..pBpBB"
      ],
      "low-3": [
        "..W....",
        "..W....",
        ".Wb..W.",
        ".WbB.Wb",
        ".pbBWbB",
        ".pbBpbB",
        "..pBpBB"
      ],
      "low-4": [
        "..W....",
        "..W....",
        ".Wb..W.",
        ".WbB.Wb",
        ".pbBWbB",
        ".pbBpbB",
        "..pBpBB"
      ],
      "low-5": [
        "..p....",
        ".pb....",
        "..pb.p.",
        ".cbBpb.",
        ".cbBcbB",
        "..cBcBB"
      ],
      "low-6": [
        "..p....",
        "..pb.p.",
        "..cbpb.",
        "..cBcB."
      ],
      "low-7": [
        "..c....",
        "..cbcb.",
        "..cBcB."
      ],
      "low-8": ["..cBcB."],
      "nub-0": [
        "Wb.",
        "pB."
      ],
      "nub-1": [
        ".W.",
        "Wb.",
        "WbB",
        "pbB",
        "pBB"
      ],
      "nub-2": [
        ".W.",
        ".W.",
        ".Wb",
        "WbB",
        "pbB",
        "pbB",
        "pBB"
      ],
      "nub-3": [
        ".W.",
        ".Wb",
        ".Wb",
        "pbB",
        "pbB",
        "pBB"
      ],
      "nub-4": [
        ".W.",
        ".Wb",
        "Wb.",
        "pbB",
        "pbB",
        "pBB"
      ],
      "nub-5": [
        ".p.",
        "pb.",
        "pbB",
        "cbB",
        "cBB"
      ],
      "nub-6": [
        ".p.",
        "pb.",
        "cb.",
        "cB."
      ],
      "nub-7": [
        "cb.",
        "cB."
      ],
      "nub-8": ["cB."]
    },
    "effects": {
      "frost-nova": {
        "frames": 24,
        "duration": { "from": 45, "to": 95, "ease": "in" },
        "seed": 4,
        "looks": {
          "sheet": { "colors": ["f", "g", "h"], "thresholds": [0.2, 0.5, 0.82] },
          "front": { "colors": ["B", "b", "c", "p", "W"], "thresholds": [0.16, 0.32, 0.5, 0.7, 0.88] }
        },
        "cleanup": { "corners": true, "strays": true },
        "layers": [
          {
            "kind": "burst",
            "look": "sheet",
            "at": [72, 62],
            "frames": [1, 23],
            "radius": [10, 54, 59, 60, 60],
            "squash": [1, 0.4],
            "hole": [0, 0, 0.3, 0.62, 0.9],
            "noise": 0.5,
            "scale": 7,
            "boil": 1,
            "power": [1.4, 1.4, 1.2, 0.9, 0.25],
            "ease": "linear"
          },
          {
            "kind": "ring",
            "look": "front",
            "at": [72, 62],
            "frames": [1, 11],
            "radius": [8, 60],
            "width": [9, 7, 4],
            "squash": [1, 0.4],
            "noise": [0.15, 0.4, 0.95],
            "scale": 5,
            "power": [1.6, 1.35, 0.45]
          },
          {
            "kind": "burst",
            "look": "front",
            "at": [72, 62],
            "frames": [0, 4],
            "radius": [6, 13, 7],
            "squash": [1, 0.55],
            "noise": 0.2,
            "scale": 4,
            "power": [1.6, 1.2, 0.4],
            "cue": "cast"
          },
          {
            "kind": "star",
            "look": "front",
            "at": [72, 62],
            "frames": [0, 5],
            "points": 4,
            "radius": [20, 8],
            "width": [4, 1],
            "core": 3,
            "squash": [1, 0.75],
            "power": [1.5, 0.5]
          }
        ],
        "emitters": [
          {
            "name": "crown-far",
            "at": [72, 62],
            "ring": { "radius": [51, 59], "squash": [1, 0.4], "arc": [196, 344], "even": true },
            "burst": 5,
            "start": 7,
            "speed": [0, 0],
            "life": [12, 15],
            "ground": 0,
            "play": "life",
            "shapes": [
              [
                "tall-0",
                "tall-1",
                "tall-2",
                "tall-3",
                "tall-3",
                "tall-3",
                "tall-3",
                "tall-3",
                "tall-4",
                "tall-5",
                "tall-6",
                "tall-7",
                "tall-8"
              ],
              [
                "tall-0",
                "tall-1",
                "tall-2",
                "tall-3",
                "tall-3",
                "tall-3",
                "tall-3",
                "tall-3",
                "tall-4",
                "tall-5",
                "tall-6",
                "tall-7",
                "tall-8"
              ],
              [
                "lean-0",
                "lean-1",
                "lean-2",
                "lean-3",
                "lean-3",
                "lean-3",
                "lean-3",
                "lean-3",
                "lean-4",
                "lean-5",
                "lean-6",
                "lean-7",
                "lean-8"
              ],
              [
                "twin-0",
                "twin-1",
                "twin-2",
                "twin-3",
                "twin-3",
                "twin-3",
                "twin-3",
                "twin-3",
                "twin-4",
                "twin-5",
                "twin-6",
                "twin-7",
                "twin-8"
              ]
            ]
          },
          {
            "name": "beside-far",
            "at": [72, 62],
            "ring": { "radius": [51, 59], "squash": [1, 0.4], "arc": [207, 319], "even": true },
            "burst": 4,
            "start": 8,
            "speed": [0, 0],
            "life": [12, 15],
            "ground": 0,
            "play": "life",
            "shapes": [
              [
                "mid-0",
                "mid-1",
                "mid-2",
                "mid-3",
                "mid-3",
                "mid-3",
                "mid-3",
                "mid-3",
                "mid-4",
                "mid-5",
                "mid-6",
                "mid-7",
                "mid-8"
              ],
              [
                "mid-0",
                "mid-1",
                "mid-2",
                "mid-3",
                "mid-3",
                "mid-3",
                "mid-3",
                "mid-3",
                "mid-4",
                "mid-5",
                "mid-6",
                "mid-7",
                "mid-8"
              ],
              [
                "low-0",
                "low-1",
                "low-2",
                "low-3",
                "low-3",
                "low-3",
                "low-3",
                "low-3",
                "low-4",
                "low-5",
                "low-6",
                "low-7",
                "low-8"
              ],
              [
                "twin-0",
                "twin-1",
                "twin-2",
                "twin-3",
                "twin-3",
                "twin-3",
                "twin-3",
                "twin-3",
                "twin-4",
                "twin-5",
                "twin-6",
                "twin-7",
                "twin-8"
              ]
            ]
          },
          {
            "name": "ripple-far",
            "at": [72, 62],
            "ring": { "radius": 60, "squash": [1, 0.4], "arc": [180, 360], "grow": [0.18, 0.82] },
            "rate": [2.2, 2.2, 1.6, 0],
            "start": 1,
            "end": 8,
            "ease": "out",
            "speed": [0, 0],
            "life": [5, 8],
            "ground": 0,
            "play": "life",
            "shapes": [
              [
                "mid-0",
                "mid-1",
                "mid-2",
                "mid-3",
                "mid-3",
                "mid-3",
                "mid-3",
                "mid-3",
                "mid-4",
                "mid-5",
                "mid-6",
                "mid-7",
                "mid-8"
              ],
              [
                "low-0",
                "low-1",
                "low-2",
                "low-3",
                "low-3",
                "low-3",
                "low-3",
                "low-3",
                "low-4",
                "low-5",
                "low-6",
                "low-7",
                "low-8"
              ],
              [
                "low-0",
                "low-1",
                "low-2",
                "low-3",
                "low-3",
                "low-3",
                "low-3",
                "low-3",
                "low-4",
                "low-5",
                "low-6",
                "low-7",
                "low-8"
              ],
              [
                "nub-0",
                "nub-1",
                "nub-2",
                "nub-3",
                "nub-3",
                "nub-3",
                "nub-3",
                "nub-3",
                "nub-4",
                "nub-5",
                "nub-6",
                "nub-7",
                "nub-8"
              ],
              [
                "nub-0",
                "nub-1",
                "nub-2",
                "nub-3",
                "nub-3",
                "nub-3",
                "nub-3",
                "nub-3",
                "nub-4",
                "nub-5",
                "nub-6",
                "nub-7",
                "nub-8"
              ]
            ]
          },
          {
            "name": "ripple-near",
            "at": [72, 62],
            "ring": { "radius": 60, "squash": [1, 0.4], "arc": [0, 180], "grow": [0.18, 0.82] },
            "rate": [2.2, 2.2, 1.6, 0],
            "start": 1,
            "end": 8,
            "ease": "out",
            "speed": [0, 0],
            "life": [5, 8],
            "ground": 0,
            "play": "life",
            "shapes": [
              [
                "mid-0",
                "mid-1",
                "mid-2",
                "mid-3",
                "mid-3",
                "mid-3",
                "mid-3",
                "mid-3",
                "mid-4",
                "mid-5",
                "mid-6",
                "mid-7",
                "mid-8"
              ],
              [
                "low-0",
                "low-1",
                "low-2",
                "low-3",
                "low-3",
                "low-3",
                "low-3",
                "low-3",
                "low-4",
                "low-5",
                "low-6",
                "low-7",
                "low-8"
              ],
              [
                "low-0",
                "low-1",
                "low-2",
                "low-3",
                "low-3",
                "low-3",
                "low-3",
                "low-3",
                "low-4",
                "low-5",
                "low-6",
                "low-7",
                "low-8"
              ],
              [
                "nub-0",
                "nub-1",
                "nub-2",
                "nub-3",
                "nub-3",
                "nub-3",
                "nub-3",
                "nub-3",
                "nub-4",
                "nub-5",
                "nub-6",
                "nub-7",
                "nub-8"
              ],
              [
                "nub-0",
                "nub-1",
                "nub-2",
                "nub-3",
                "nub-3",
                "nub-3",
                "nub-3",
                "nub-3",
                "nub-4",
                "nub-5",
                "nub-6",
                "nub-7",
                "nub-8"
              ]
            ]
          },
          {
            "name": "beside-near",
            "at": [72, 62],
            "ring": { "radius": [51, 59], "squash": [1, 0.4], "arc": [28, 138], "even": true },
            "burst": 4,
            "start": 8,
            "speed": [0, 0],
            "life": [12, 15],
            "ground": 0,
            "play": "life",
            "shapes": [
              [
                "mid-0",
                "mid-1",
                "mid-2",
                "mid-3",
                "mid-3",
                "mid-3",
                "mid-3",
                "mid-3",
                "mid-4",
                "mid-5",
                "mid-6",
                "mid-7",
                "mid-8"
              ],
              [
                "mid-0",
                "mid-1",
                "mid-2",
                "mid-3",
                "mid-3",
                "mid-3",
                "mid-3",
                "mid-3",
                "mid-4",
                "mid-5",
                "mid-6",
                "mid-7",
                "mid-8"
              ],
              [
                "low-0",
                "low-1",
                "low-2",
                "low-3",
                "low-3",
                "low-3",
                "low-3",
                "low-3",
                "low-4",
                "low-5",
                "low-6",
                "low-7",
                "low-8"
              ],
              [
                "twin-0",
                "twin-1",
                "twin-2",
                "twin-3",
                "twin-3",
                "twin-3",
                "twin-3",
                "twin-3",
                "twin-4",
                "twin-5",
                "twin-6",
                "twin-7",
                "twin-8"
              ]
            ]
          },
          {
            "name": "crown-near",
            "at": [72, 62],
            "ring": { "radius": [51, 59], "squash": [1, 0.4], "arc": [14, 166], "even": true },
            "burst": 5,
            "start": 8,
            "speed": [0, 0],
            "life": [12, 15],
            "ground": 0,
            "play": "life",
            "shapes": [
              [
                "tall-0",
                "tall-1",
                "tall-2",
                "tall-3",
                "tall-3",
                "tall-3",
                "tall-3",
                "tall-3",
                "tall-4",
                "tall-5",
                "tall-6",
                "tall-7",
                "tall-8"
              ],
              [
                "tall-0",
                "tall-1",
                "tall-2",
                "tall-3",
                "tall-3",
                "tall-3",
                "tall-3",
                "tall-3",
                "tall-4",
                "tall-5",
                "tall-6",
                "tall-7",
                "tall-8"
              ],
              [
                "lean-0",
                "lean-1",
                "lean-2",
                "lean-3",
                "lean-3",
                "lean-3",
                "lean-3",
                "lean-3",
                "lean-4",
                "lean-5",
                "lean-6",
                "lean-7",
                "lean-8"
              ],
              [
                "twin-0",
                "twin-1",
                "twin-2",
                "twin-3",
                "twin-3",
                "twin-3",
                "twin-3",
                "twin-3",
                "twin-4",
                "twin-5",
                "twin-6",
                "twin-7",
                "twin-8"
              ]
            ]
          },
          {
            "name": "chips",
            "at": [72, 62],
            "ring": { "radius": 60, "squash": [1, 0.4], "grow": [0.2, 1], "outward": true },
            "rate": [3, 3, 2, 0],
            "start": 1,
            "end": 10,
            "ease": "out",
            "angle": [-25, 25],
            "speed": [0.8, 1.8],
            "kick": [0, -1.6],
            "gravity": [0, 0.3],
            "ground": 0,
            "life": [4, 7],
            "play": "life",
            "shapes": [["fleck", "fleck", "fleck-dim"], ["glint-1", "fleck", "fleck-dim"]],
            "trail": { "color": "b", "length": 1 }
          },
          {
            "name": "glints",
            "at": [72, 62],
            "ring": { "radius": [10, 56], "squash": [1, 0.4], "fill": true },
            "rate": [0, 1.6, 1.6, 1.2, 0.8, 0],
            "start": 2,
            "end": 18,
            "angle": [255, 285],
            "speed": [0.3, 0.9],
            "drag": 0.03,
            "life": [4, 6],
            "play": "life",
            "shapes": [
              ["glint-1", "glint-3", "glint-5", "glint-3", "glint-1"],
              ["glint-1", "glint-3", "glint-1"],
              ["fleck", "glint-3", "fleck", "fleck-dim"]
            ]
          }
        ]
      }
    }
  },
  // A character arriving: two circles draw in to the spot while light gathers from round about, a thread of light
  // stands up and thickens into a column, the column flashes (the `arrive` cue, where a game shows the character),
  // and it bursts away in rays while a ring runs out over the ground. The column runs off the top edge: a beam's far
  // end is round, and a column of light has no cap. `wobble: 0` keeps its sides straight.
  'teleport-in': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "teleport-in",
    "width": 96,
    "height": 128,
    "anchor": [48, 110],
    "palette": {
      "W": "#ffffff",
      "y": "#e4fbff",
      "c": "#9be8ff",
      "b": "#49b8f0",
      "v": "#5a6cf0",
      "d": "#3a3aa8",
      "s": "#49b8f040",
      "t": "#7fd8ff66",
      "u": "#c8f4ff99"
    },
    "symbols": {
      "mote": ["c"],
      "mote-hot": ["W"],
      "mote-dim": ["v"],
      "glint-3": [
        ".c.",
        "cWc",
        ".c."
      ],
      "glint-5": [
        "..c..",
        "..y..",
        "cyWyc",
        "..y..",
        "..c.."
      ],
      "dash": [
        "W",
        "y",
        "c"
      ],
      "dash-dim": [
        "c",
        "b"
      ],
      "bit": ["y"]
    },
    "effects": {
      "teleport-in": {
        "frames": 23,
        "duration": 60,
        "seed": 7,
        "edges": ["top"],
        "looks": {
          "floor": { "colors": ["d", "v", "b", "c", "W"], "thresholds": [0.14, 0.3, 0.48, 0.68, 0.88] },
          "shaft": { "colors": ["s", "t", "u"], "thresholds": [0.14, 0.4, 0.7] },
          "core": { "colors": ["b", "c", "y", "W"], "thresholds": [0.3, 0.5, 0.7, 0.88] }
        },
        "cleanup": { "corners": true, "strays": true },
        "layers": [
          {
            "kind": "ring",
            "look": "floor",
            "at": [48, 110],
            "frames": [0, 12],
            "radius": [42, 15],
            "width": [2, 3, 5],
            "squash": [1, 0.36],
            "noise": [0.5, 0.1],
            "scale": 5,
            "power": [0.9, 1.2, 1.5],
            "ease": "in"
          },
          {
            "kind": "ring",
            "look": "floor",
            "at": [48, 110],
            "frames": [2, 11],
            "radius": [28, 7],
            "width": [2, 3],
            "squash": [1, 0.36],
            "noise": [0.4, 0.1],
            "scale": 5,
            "power": [0.7, 1.3],
            "ease": "in"
          },
          {
            "kind": "burst",
            "look": "floor",
            "at": [48, 110],
            "frames": [6, 17],
            "radius": [6, 14, 19, 12],
            "squash": [1, 0.36],
            "noise": 0.25,
            "scale": 4,
            "boil": 2,
            "power": [0.9, 1.4, 1.6, 0.5],
            "ease": "linear"
          },
          {
            "kind": "beam",
            "look": "shaft",
            "at": [48, 110],
            "to": [48, -28],
            "frames": [2, 12],
            "width": [2, 6, 10, 15, 22],
            "reveal": 0.3,
            "fade": 0.7,
            "wobble": 0,
            "power": [0.8, 1, 1.1, 1.2],
            "ease": "linear",
            "squash": [1, 0.36]
          },
          {
            "kind": "beam",
            "look": "core",
            "at": [48, 110],
            "to": [48, -28],
            "frames": [2, 12],
            "width": [1, 2, 4, 7, 11],
            "reveal": 0.3,
            "fade": 0.55,
            "wobble": 0.06,
            "wavelength": 28,
            "waves": -2,
            "power": [1, 1.1, 1.2, 1.3],
            "ease": "linear",
            "squash": [1, 0.36]
          },
          {
            "kind": "beam",
            "look": "shaft",
            "at": [48, 110],
            "to": [48, -28],
            "frames": [12, 16],
            "width": [36, 40, 22, 8],
            "fade": 0.7,
            "wobble": 0,
            "noise": [0, 0.2, 0.7],
            "scale": 5,
            "power": [1.5, 1.3, 0.8, 0.35],
            "ease": "linear",
            "squash": [1, 0.36]
          },
          {
            "kind": "beam",
            "look": "core",
            "at": [48, 110],
            "to": [48, -28],
            "frames": [12, 16],
            "width": [24, 20, 7, 2],
            "fade": 0.55,
            "wobble": 0,
            "noise": [0, 0.2, 0.8],
            "scale": 4,
            "power": [1.8, 1.5, 1, 0.5],
            "ease": "linear",
            "squash": [1, 0.36]
          },
          {
            "kind": "star",
            "look": "core",
            "at": [48, 78],
            "frames": [12, 16],
            "points": 8,
            "ratio": 0.7,
            "radius": [38, 14],
            "width": [5, 1],
            "core": [5, 1],
            "power": [1.7, 0.5],
            "cue": "arrive"
          },
          {
            "kind": "ring",
            "look": "floor",
            "at": [48, 110],
            "frames": [13, 22],
            "radius": [12, 45],
            "width": [7, 3],
            "squash": [1, 0.36],
            "noise": [0.2, 0.95],
            "scale": 5,
            "power": [1.6, 0.35]
          }
        ],
        "emitters": [
          {
            "name": "gather",
            "at": [48, 78],
            "ring": { "radius": [34, 46] },
            "rate": [5, 5, 4, 0],
            "start": 0,
            "end": 10,
            "speed": [0, 0.4],
            "attract": { "at": [48, 92], "strength": 0.6, "swirl": 0.3 },
            "drag": 0.1,
            "life": [6, 9],
            "play": "life",
            "shapes": [["mote", "mote", "mote-hot", "mote-hot"], ["mote-dim", "mote", "mote", "glint-3"]],
            "trail": { "color": "b", "length": 3 }
          },
          {
            "name": "rise",
            "at": [42, 108],
            "line": { "to": [54, 108] },
            "rate": [1, 2.5, 3, 0],
            "start": 4,
            "end": 14,
            "angle": [269, 271],
            "speed": [3.5, 6],
            "life": [5, 8],
            "play": "life",
            "shapes": [["dash", "dash", "dash-dim"], ["dash-dim", "dash", "dash-dim"]]
          },
          {
            "name": "rays",
            "at": [48, 78],
            "ring": { "radius": [3, 7], "arc": [152, 388], "even": true, "outward": true },
            "burst": 14,
            "start": 12,
            "angle": [-7, 7],
            "speed": [6.5, 12],
            "drag": 0.2,
            "life": [5, 8],
            "shapes": ["bit"],
            "tint": [{}, { "y": "W" }, {}, { "y": "c" }, { "y": "b" }, { "y": "v" }],
            "trail": { "color": "b", "length": 3 }
          },
          {
            "name": "scatter",
            "at": [48, 100],
            "line": { "to": [48, 34] },
            "burst": 14,
            "start": 13,
            "angle": [198, 342],
            "speed": [1.4, 3.8],
            "drag": 0.1,
            "gravity": [0, -0.03],
            "life": [6, 9],
            "play": "life",
            "shapes": [
              ["mote-hot", "mote", "mote", "mote-dim"],
              ["mote-hot", "glint-3", "mote", "mote-dim"],
              ["dash", "dash-dim", "mote-dim"]
            ]
          },
          {
            "name": "after",
            "at": [48, 84],
            "area": [48, 60],
            "rate": [0, 2.2, 1.6, 0],
            "start": 13,
            "end": 17,
            "angle": [262, 278],
            "speed": [0.3, 0.9],
            "life": [4, 6],
            "play": "life",
            "shapes": [
              ["mote", "glint-3", "glint-5", "glint-3", "mote-dim"],
              ["mote", "glint-3", "mote-dim"],
              ["mote-hot", "mote", "mote-dim"]
            ]
          }
        ]
      }
    }
  },
  // A coin picked up: a white star for two frames, a gold ring that breaks into dashes, and sparkles thrown out
  // that hang and twinkle as they go out. The sparkles are `behind`, so the ones born inside the flash come out from
  // under it instead of speckling its white middle.
  'coin-sparkle': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "coin-sparkle",
    "width": 64,
    "height": 64,
    "anchor": [32, 34],
    "palette": { "W": "#ffffff", "y": "#fff3b0", "g": "#ffd23f", "o": "#f59b1c" },
    "symbols": {
      "tw-1": ["y"],
      "tw-1d": ["o"],
      "tw-3": [
        ".g.",
        "gWg",
        ".g."
      ],
      "tw-5": [
        "..g..",
        "..y..",
        "gyWyg",
        "..y..",
        "..g.."
      ],
      "tw-7": [
        "...o...",
        "...g...",
        "..gyg..",
        "ogyWygo",
        "..gyg..",
        "...g...",
        "...o..."
      ],
      "tw-9": [
        "....o....",
        "....g....",
        "....y....",
        "...gWg...",
        "ogyWWWygo",
        "...gWg...",
        "....y....",
        "....g....",
        "....o...."
      ]
    },
    "effects": {
      "coin-sparkle": {
        "frames": 14,
        "duration": { "from": 40, "to": 75, "ease": "in" },
        "seed": 2,
        "looks": { "flash": { "colors": ["o", "g", "y", "W"], "thresholds": [0.22, 0.4, 0.62, 0.86] } },
        "cleanup": { "corners": true, "strays": true },
        "layers": [
          {
            "kind": "star",
            "look": "flash",
            "at": [32, 34],
            "frames": [0, 4],
            "points": 8,
            "ratio": 0.42,
            "radius": [13, 24, 9],
            "width": [5, 2],
            "core": [4, 1],
            "power": [1.7, 1.5, 0.6],
            "cue": "grab"
          },
          {
            "kind": "burst",
            "look": "flash",
            "at": [32, 34],
            "frames": [0, 4],
            "radius": [5, 8, 4],
            "noise": 0.15,
            "scale": 4,
            "power": [1.6, 1.2, 0.4]
          },
          {
            "kind": "ring",
            "look": "flash",
            "at": [32, 34],
            "frames": [1, 8],
            "radius": [5, 26],
            "width": [3, 2],
            "noise": [0.1, 0.95],
            "scale": 4,
            "power": [1.5, 0.35]
          }
        ],
        "emitters": [
          {
            "name": "thrown",
            "at": [32, 34],
            "ring": { "radius": [4, 6], "even": true, "outward": true },
            "burst": 8,
            "start": 1,
            "behind": true,
            "angle": [-12, 12],
            "speed": [3, 5],
            "drag": 0.2,
            "kick": [0, -0.5],
            "life": [9, 12],
            "play": "life",
            "shapes": [
              ["tw-3", "tw-7", "tw-9", "tw-7", "tw-9", "tw-7", "tw-5", "tw-3", "tw-1"],
              ["tw-3", "tw-5", "tw-7", "tw-5", "tw-7", "tw-5", "tw-3", "tw-1", "tw-1d"]
            ]
          },
          {
            "name": "between",
            "at": [32, 34],
            "ring": { "radius": [3, 5], "even": true, "outward": true },
            "burst": 7,
            "start": 2,
            "behind": true,
            "angle": [10, 40],
            "speed": [1.6, 3.4],
            "drag": 0.2,
            "kick": [0, -0.4],
            "life": [7, 10],
            "play": "life",
            "shapes": [
              ["tw-1", "tw-3", "tw-5", "tw-3", "tw-5", "tw-3", "tw-1", "tw-1d"],
              ["tw-1", "tw-3", "tw-1", "tw-3", "tw-1", "tw-1d"]
            ]
          },
          {
            "name": "glitter",
            "at": [32, 34],
            "ring": { "radius": [8, 22], "fill": true },
            "rate": [0, 1.2, 1, 0],
            "start": 5,
            "end": 9,
            "speed": [0, 0.2],
            "life": [3, 5],
            "play": "life",
            "shapes": [["tw-1", "tw-3", "tw-5", "tw-3", "tw-1"], ["tw-1", "tw-3", "tw-1"]]
          }
        ]
      }
    }
  },
  // A looping arc between two metal prongs: it strikes across from the left, thins, catches once more and lets go, then
  // comes back from the right, with a new path every frame (reroll 1) and sparks where it lands. The prongs and their
  // base are one sprite, drawn as they look fully lit and solid to the light: the arc's light (shine) lies on the metal
  // while it strikes and outlasts it by a few frames, and the dark is laid on them in the gaps. A thin bolt gives little
  // light, so its colours shine at 3 and 1.6.
  'electric-arc': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "electric-arc",
    "width": 96,
    "height": 72,
    "anchor": [48, 66],
    "palette": {
      "L": "#dfe6f5",
      "M": "#aab4cc",
      "m": "#7d88a6",
      "n": "#57617f",
      "k": "#353c57",
      "o": "#1c2034",
      "W": "#ffffff",
      "c": "#bfe9ff",
      "b": "#5fb4ff",
      "v": "#4d57d6",
      "D": "#070a1aa6",
      "u": "#070a1a73",
      "d": "#070a1a38",
      "z": "#00000000",
      "h": "#9fdcff59",
      "i": "#e6f7ff8c"
    },
    "symbols": {
      "rig": [
        "..................ooo......................ooo..................",
        ".................oLLMo....................oLLMo.................",
        ".................oLMmo....................oLMmo.................",
        ".................oMmno....................oMmno.................",
        ".................ooooo....................ooooo.................",
        ".................ommMo....................oMmno.................",
        ".................ommMo....................oMmno.................",
        ".................ommMo....................oMmno.................",
        "................ommMo......................oMmno................",
        "................ommMo......................oMmno................",
        "................ommMo......................oMmno................",
        "................ommMo......................oMmno................",
        "................ommMo......................oMmno................",
        "................ommMo......................oMmno................",
        "................ommMo......................oMmno................",
        "...............ommMo........................oMmno...............",
        "...............ommMo........................oMmno...............",
        "...............ommMo........................oMmno...............",
        "...............ommMo........................oMmno...............",
        "...............ommMo........................oMmno...............",
        "...............ommMo........................oMmno...............",
        "...............ommMo........................oMmno...............",
        "...............ommMo.........................oMmno..............",
        "..............ommMo..........................oMmno..............",
        "..............ommMo..........................oMmno..............",
        "..............ommMo..........................oMmno..............",
        "..............ommMo..........................oMmno..............",
        "..............ommMo..........................oMmno..............",
        "..............ommMo..........................oMmno..............",
        "..............ommMo..........................oMmno..............",
        ".............ommMo............................oMmno.............",
        ".............ommMo............................oMmno.............",
        "...........oMMMMMMMo........................oMMMMMMMo...........",
        "...........okkkkkkko........................okkkkkkko...........",
        "...........ooooooooo........................ooooooooo...........",
        ".............ommMo............................oMmno.............",
        "...........oMMMMMMMo........................oMMMMMMMo...........",
        "..........okkkkkkko..........................okkkkkkko..........",
        "..........ooooooooo..........................ooooooooo..........",
        "............ommMo..............................oMmno............",
        "............ommMo..............................oMmno............",
        ".oooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooo.",
        "oLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLo",
        "oMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMo",
        "oMMMMMkkMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMkkMMMMo",
        "ommmmmkommmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmkommmmo",
        "ommmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmo",
        "onnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnno",
        ".oooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooo."
      ],
      "spark": ["W"],
      "spark-c": ["c"],
      "spark-b": ["b"],
      "glint-3": [
        ".c.",
        "cWc",
        ".c."
      ]
    },
    "effects": {
      "electric-arc": {
        "frames": 24,
        "duration": 50,
        "loop": true,
        "seed": 6,
        "looks": { "arc": { "colors": ["v", "b", "c", "W"], "thresholds": [0.12, 0.3, 0.55, 0.85] } },
        "layers": [
          {
            "kind": "bolt",
            "look": "arc",
            "at": [35, 19],
            "to": [60, 19],
            "frames": [0, 8],
            "width": [2, 2, 2, 1],
            "glow": [1, 1, 0],
            "jag": 0.5,
            "branches": 1,
            "reroll": 1,
            "reveal": 0.15,
            "noise": 0.3,
            "scale": 3,
            "power": [1.9, 1.7, 1.4, 1, 0.5],
            "cue": "zap"
          },
          {
            "kind": "bolt",
            "look": "arc",
            "at": [35, 19],
            "to": [60, 19],
            "frames": [8, 10],
            "width": 1,
            "glow": [1, 0],
            "jag": 0.6,
            "branches": 1,
            "reroll": 1,
            "noise": 0.5,
            "scale": 3,
            "power": [1.2, 0.6],
            "seed": 21
          },
          {
            "kind": "bolt",
            "look": "arc",
            "at": [60, 19],
            "to": [35, 19],
            "frames": [12, 20],
            "width": [2, 2, 2, 1],
            "glow": [1, 1, 0],
            "jag": 0.55,
            "branches": 1,
            "reroll": 1,
            "reveal": 0.15,
            "noise": 0.3,
            "scale": 3,
            "power": [1.9, 1.7, 1.4, 1, 0.5],
            "seed": 9
          },
          {
            "kind": "bolt",
            "look": "arc",
            "at": [60, 17],
            "to": [35, 17],
            "frames": [14, 18],
            "width": 1,
            "glow": [1, 0],
            "jag": 0.7,
            "branches": 0,
            "reroll": 1,
            "noise": 0.5,
            "scale": 3,
            "power": [1.1, 0.7],
            "seed": 14
          },
          {
            "kind": "bolt",
            "look": "arc",
            "at": [60, 19],
            "to": [35, 19],
            "frames": [20, 22],
            "width": 1,
            "glow": [1, 0],
            "jag": 0.6,
            "branches": 1,
            "reroll": 1,
            "noise": 0.5,
            "scale": 3,
            "power": [1.2, 0.6],
            "seed": 27
          },
          {
            "kind": "star",
            "look": "arc",
            "at": [60, 19],
            "frames": [1, 4],
            "points": 6,
            "ratio": 0.5,
            "radius": [9, 4],
            "width": [2, 1],
            "core": 2,
            "power": [1.4, 0.6]
          },
          {
            "kind": "star",
            "look": "arc",
            "at": [35, 19],
            "frames": [13, 16],
            "points": 6,
            "ratio": 0.5,
            "radius": [9, 4],
            "width": [2, 1],
            "core": 2,
            "power": [1.4, 0.6]
          }
        ],
        "emitters": [
          { "name": "rig", "sprite": { "symbol": "rig", "draw": true }, "at": [16, 18] },
          {
            "at": [60, 19],
            "burst": 7,
            "start": 1,
            "angle": [-70, 60],
            "speed": [1.4, 3.4],
            "gravity": [0, 0.28],
            "drag": 0.04,
            "life": [4, 7],
            "play": "life",
            "shapes": [["spark", "spark", "spark-c", "spark-b"], ["spark", "spark-c", "spark-b"]],
            "trail": { "color": "b", "length": 1 }
          },
          {
            "at": [35, 19],
            "burst": 7,
            "start": 13,
            "angle": [120, 250],
            "speed": [1.4, 3.4],
            "gravity": [0, 0.28],
            "drag": 0.04,
            "life": [4, 7],
            "play": "life",
            "shapes": [["spark", "spark", "spark-c", "spark-b"], ["spark", "spark-c", "spark-b"]],
            "trail": { "color": "b", "length": 1 }
          },
          {
            "at": [35, 19],
            "area": [5, 5],
            "rate": 0.5,
            "speed": [0, 0.6],
            "life": [2, 3],
            "play": "life",
            "shapes": [["spark", "glint-3", "spark-c"], ["spark-c", "spark", "spark-b"]]
          },
          {
            "at": [60, 19],
            "area": [5, 5],
            "rate": 0.5,
            "speed": [0, 0.6],
            "life": [2, 3],
            "play": "life",
            "shapes": [["spark", "glint-3", "spark-c"], ["spark-c", "spark", "spark-b"]]
          }
        ],
        "shine": {
          "keys": { "W": 3, "c": 1.6, "b": 0.5, "v": 0 },
          "reach": 46,
          "depth": 12,
          "ease": 0.6,
          "thresholds": [0.08, 0.18, 0.32, 0.5, 0.72],
          "colors": ["u", "d", "z", "h", "i"],
          "dark": "D",
          "solid": ["rig"],
          "dither": 0.4
        }
      }
    }
  },
  // A looping cluster of ice crystals on a frosted rock, grown with the crystal compiler and kept here as two sprites
  // (the rock, and the ice the sparkles are born on). A small light at its heart swells and sinks once a cycle, and
  // its light (shine) lies on the crystals by how far it reaches: they are drawn as they look in full light, a deep
  // blue is laid where little reaches, and pale tints near the heart. The light's own colours are not the crystals',
  // so only the heart and the sparkles shine.
  'ice-crystal': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "ice-crystal",
    "width": 96,
    "height": 80,
    "anchor": [48, 77],
    "palette": {
      "K": "#141a2c",
      "R": "#27314d",
      "r": "#3c4a6c",
      "q": "#6f86ad",
      "o": "#152844",
      "a": "#2f6396",
      "b": "#5c9fd6",
      "c": "#a4d8f4",
      "d": "#e2f6ff",
      "G": "#f6feff",
      "g": "#c4f0ff",
      "e": "#7fd0ff",
      "D": "#0b2c5c61",
      "U": "#0b2c5c42",
      "u": "#0b2c5c21",
      "z": "#00000000",
      "h": "#bfeeff26",
      "i": "#e4f8ff40",
      "j": "#ffffff5c"
    },
    "symbols": {
      "rock": [
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        ".........................................................................",
        "...............................................................K.KK......",
        "...K.KKq.......................................................qKqqKK.K..",
        ".KKqKqqr.......................................................rqrrqqKqKK",
        ".qqrqrrrr.....................................................rrrrrrrqrqq",
        ".Krrrrrrr....rr......r...........r......r.......r...........rrrrrrrrrrrrK",
        ".Krrrrrrrr.rrrrr....rrr..rrr...rrrr....rrr.....rrrr..rrr....rrrrrrrrrrrrK",
        ".RRRRRRRRRRRRRRRR..RRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRR.RRRRRRRRRRRRRR",
        ".KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK"
      ],
      "ice": [
        "....................................o....................................",
        "...................................odo...................................",
        "...................................odo...................................",
        "...................................odo...................................",
        "..................................oddao..................................",
        "..................................oddao..................................",
        "..................................oddao..................................",
        ".................................oddddao.................................",
        ".................................oddddao.................................",
        "................................odddddaao................................",
        "................................odddddaao................................",
        "................................odddddaao................................",
        "...............................odddddddaao...............................",
        "...............................odddddddaao...............................",
        "..............................oddddddddaaao..............................",
        "..............................oddddddddaaao..............................",
        "..............................oddddddddaaao..............................",
        ".............................oddddccccccaaao......o......................",
        ".............................oddddccccccaaao.....odo.....................",
        ".............................oddddccccccaaao.....odo.....................",
        ".............................oddddccccccaaao....oddbo....................",
        ".............................oddddccccccaaaoo...oddbo....................",
        "........................o....oddddccccccaaaodo.oddddbo...................",
        ".......................odo...oddddccccccaaoddo.oddddbo...................",
        ".......................odbo..oddddccccccaaoddaodddddbbo..................",
        ".......................oddbo.oddddccccccaodddaodddddbbo..................",
        ".................o.....oddbo.oddddccccccaodddaoddddddbbo.................",
        "................obo...oddddbooddddccccccaoddddaocccccaao.................",
        ".o..............odbo..oddddbboddddccccccodddddaocccccaao.................",
        "odoo............oddo..odddddbbodddccccccodddddaaoccccaao.................",
        "oddco...........oddbo.odddddbaodddccccccodccccaaoccccaao..o..............",
        "odddco..........odddboodddcccaaoddccccccodccccaaoccccaao.odo.............",
        "oddddcoo........odddbboccccccaaoddccccccodccccaaoccccaao.odo.............",
        "oddddccco.......oddddbbocccccaaoddocccccodccccaaoccccaaooddo.............",
        "odddddccco..o..odddddbbbocccccaaoodoccccodccccaaoccccaaooddao............",
        "oddddddccboodoooddddddbbocccccaaoodbocccodccccaaoccccaaooddao............",
        "oddddddcbbboodbodddddddbboccccaaooddboccodccccaaoccccaaoddddao...........",
        "oddddcccbbbooddboddddddaaaoccccaaodddbocodccccaaoccccaaoddddao...........",
        "oddccccccbbboddbboddcccaaaoccccaaodddbocodccccaaoccccaodddddao...........",
        "occccccccbbbodddbbocccccaaoccccaaoddddboodccccaaoccccaodddddaao..........",
        ".occccccccbboddddbboccccaaaoccccaoddddbbodccccaaoccccaodddddaao..........",
        ".occccccccbbodddddbbocccaaaoccccaodddddbboccccaaoccccoddccccaao..........",
        "..occccccccboddddddbbocccaaoccccaodddddbbbocccaaoccccoddccccaao..........",
        "..occccccccboddddddbbboccaaaoccccodddddcaaocccaaoccccodoccccaao..........",
        "...occccccccoddddddobbbocaaaoccccoddccccaaococaaoccccoodocccaao..........",
        "...occccccccoddddcodobboccaaoccccocccccccaaodoaaoccccoddocccaao..........",
        "....occccooooddcccodcoobocaaaocccocccocccaaodboaocccoddaocccaao..........",
        "....occcodccooocccoddccoocaoaoccccocodoccaoddboaoccodcdaocccoao..........",
        ".....occcoddcccoccodddccooodooccccooddocccodddbooccodccaoccodoo..........",
        ".....occcocdddbbocodddcbooodboocccooddbocoddddbooccodccaocodcoo..........",
        "......occocddccbboodcccbbooddbocccodddbocodcccaoocodcccaoodccoo..........",
        "......occcocccccbbooccccboodddboccodccaocodcccaoocodccaoddccaoo..........",
        ".......occobbccccbboccccbbodddaaocodccaocodcccaoocodccaodcccaoo..........",
        ".......occcobbccccbboccccodccccaocodccaocodcccaooodcccoddcccaoo..........",
        "........occcobbccccboccccboccccaocodccaocodcccaooodccaodcccaaoo..........",
        "........occccobbccccboccccoccccaaoodccaocodcccaooodccoddcccaoao..........",
        ".........occcoobbccccoccccocccccaoodccaooodcccaoodcccodcccaaoo...........",
        ".........ocoo..obbcco.occooocccoo.odccao.odcccao.oocaoooccao.............",
        "..........o.....obbo...oo...ooo....oooo...ooooo....oo...ooao.............",
        ".................oo.......................................o..............",
        "........................................................................."
      ],
      "tw-1": ["g"],
      "tw-3": [
        ".g.",
        "gGg",
        ".g."
      ],
      "tw-5": [
        "..e..",
        "..g..",
        "egGge",
        "..g..",
        "..e.."
      ],
      "tw-7": [
        "...e...",
        "...g...",
        "...g...",
        "eggGgge",
        "...g...",
        "...g...",
        "...e..."
      ]
    },
    "effects": {
      "ice-crystal": {
        "frames": 32,
        "duration": 90,
        "loop": true,
        "seed": 3,
        "looks": { "core": { "colors": ["e", "g", "G"], "thresholds": [0.3, 0.55, 0.8], "front": true } },
        "layers": [
          {
            "kind": "burst",
            "look": "core",
            "at": [46, 62],
            "radius": [2.5, 5, 2.5],
            "squash": [1, 0.8],
            "noise": 0.25,
            "scale": 3,
            "boil": 2,
            "power": [0.6, 1.5, 0.6]
          }
        ],
        "emitters": [
          { "name": "rock", "sprite": { "symbol": "rock", "draw": true }, "at": [11, 17] },
          { "name": "ice", "sprite": { "symbol": "ice", "draw": true }, "at": [11, 17] },
          {
            "name": "sparkles",
            "sprite": { "symbol": "ice" },
            "at": [11, 17],
            "rate": 0.45,
            "speed": 0,
            "life": [5, 8],
            "play": "life",
            "shapes": [
              ["tw-1", "tw-3", "tw-5", "tw-7", "tw-5", "tw-3", "tw-1"],
              ["tw-1", "tw-3", "tw-5", "tw-3", "tw-1"],
              ["tw-1", "tw-3", "tw-1"]
            ]
          }
        ],
        "shine": {
          "keys": { "G": 1.2, "g": 0.7, "e": 0.3 },
          "reach": 58,
          "ease": 0.5,
          "thresholds": [0.08, 0.16, 0.27, 0.42, 0.6, 0.8],
          "colors": ["U", "u", "z", "h", "i", "j"],
          "dark": "D",
          "dither": 0.5
        }
      }
    }
  },
  // A looping waterfall for a forest: water runs over the top of a mossy rock shelf and falls as one curtain (a beam
  // whose noise flows down it, with whole waves along its edges), streaks run down its face, foam churns in a band
  // where it lands, spray is thrown out of it, ripples run out over a see-through pool between two rocks, and a thin
  // mist rises in front of the water. The rocks are sprites drawn behind the shapes, so the pool covers their feet.
  'forest-waterfall': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "forest-waterfall",
    "width": 96,
    "height": 112,
    "anchor": [48, 100],
    "palette": {
      "K": "#15161f",
      "R": "#343a4c",
      "r": "#555d75",
      "q": "#8791aa",
      "x": "#2a5a35",
      "y": "#4a9150",
      "Y": "#86c96c",
      "A": "#1f4f96",
      "B": "#3d86d8",
      "C": "#78c1f6",
      "E": "#c9eeff",
      "W": "#ffffff",
      "P": "#2a66b880",
      "Q": "#4a96e099",
      "M": "#d8f1ff38",
      "N": "#ffffff59"
    },
    "symbols": {
      "ledge": [
        ".................KK.........................................................................",
        "..............KKKYYKKKK.....................................................................",
        "............KKYYyYYYyYYKKK............................KKKKKK.KKKKKKKKKKKKKKKKK..............",
        "...........KyYYyyYYyyYYyyYKKKK...KKKKKKKKKKKKKKKKKKKKKYYyyYKKYyyYYyyYYyyYYyyYYKK............",
        ".........KKyxyyyxyyyxyyyxyyyxyKKKxyyyxyyyxyyyxyyyxyyyxyyyxyKyyyxyyyxyyyxyyyxyyyxKKK.........",
        ".......KKyyxqyyxryyxqyyxryyxryyxKqyxqqyxqqyxqqyxqryxqqyxrrKqyyxqyyxqyyxryyxqyyxryyxKKKK.....",
        "......KrqxxqqxxqqxxqqxxrrxxrrxxrrKqqqqqqrqqqqqqqqqrRrrrrrrKqxxrqxxqqxxqqxxrrxxrrxxrrxxrKK...",
        ".....KqqqrqqqqqqqqqqRrrrrrrrrrrRrKqqqqqqqqrqqrrrrrrrrRrrrrKqqqqqrqqqqqqqrrrRrrrrrrrrrRRRRK..",
        ".....KqqqqqrqqqqqqrrrrRrrrrrrrrRRRKKqqqqqrrrRrrrrrrrrrrRrKqqqqqqqqrqqqrrrrrrrRrrrrrRRRRRRK..",
        ".....KqqqqqqqrqqrrrrrrrrRrrrrRRRRRRRKrrrrrrrrrRrrrrrrrrrKrqqqqqqqqqqRrrrrrrrrrrRrRRRRRRRRK..",
        ".....KqqqqqqqqrRrrrrrrrrrrRRRRRRRRRRRKrrrrrrrrrrRrrrrrrRKqqrqqqqqqrrrrRrrrrrrrrRRRRRRRRRRK..",
        ".....KrqqqqqrrrrrRrrrrrrrRRRRRRRRRRRRRKRrrrrrrrrrrRRRRRRKqqqqrqqrrrrrrrrRrrrrRRRRRRRRRRRRK..",
        "....KqqqrqrrrrrrrrrRrrrRRRRRRRRRRRRRRRKrrRrrrrRRRRRRRRRRKqqqqqrRrrrrrrrrrrRRRRRRRRRRRRRRRK..",
        "..KKKqqqrrRrrrrrrrrrrRRRRRRRRRRRRRRRRRKrrRRRRRRRRRRRRRRRRKqqrrrrrRrrrrrrrRRRRRRRRRRRRRRRRK..",
        ".KyYyKKKKrrrRrrrrrrRRRRRRRRRRRRRRRRRRKRRRRRRRRRRRRRRRRRRRRKrrrrrrrrRrrrRRRRRRRRRRRRRRRRRK...",
        ".KqxxqrxxKrrrrRrrRRRRRRRRRRRRRRRRRRKKRRRRRRRRRRRRRRRRRRRRRRKrrrrrrrrrRRRRRRRRRRRRRRKKKKKKKK.",
        "KqqqrRrrrRKKrrrRRRRRRRRRRRRRRRRRRRKKKRRRRRRRRRRRRRRRRRRRRRRKRrrrrrrRRRRRRRRRRRRRRKKqqxxrrxK.",
        "KqqrrrrRRRRKrRRRRRRRRRRRRRRRRRRRRK...KKKKKRRRRRRRRRRRRRRKKKKrrRrrRRRRRRRRRRRRRRRRKqqrqrrrRK.",
        "KrrrrRRRRRKRRRRRRRRRRRRRRRRRRRRRK.........KKKKKKKKKKKKKK....KrrRRRRRRRRRRRRRRRRRKKKqrrRrRRRK",
        "KrrrRRRRRKKKRRRRRRRRRRKKKKKKKKKK............................KKRRRRRRRRRRRRRRRRRK..KrrrRRRRK.",
        ".KKKRRKKK...KKKKRKKKKK........................................KKKKKKKKRRRRRRRKK...KKrRRRRK..",
        "....KK..........K.....................................................KKKKKKK.......KRRKKK..",
        ".....................................................................................KK....."
      ],
      "stones": [
        "............KKKKKK...................................................................",
        "..........KKYyYYYyKK.............................................KKKKKK..............",
        "......KKKKYyyyYyyyYyKK.........................................KKYyYYYyKKKKK.........",
        "....KKyyxqyyxqyyxryyxrK.......................................KYyyyYyyyYyyyYKKK......",
        "....KrxxqqxxqqxxRrxxrrxK.....................................KqyyxqyyxqyyxryyxK......",
        "...KqqqrqqqqqrrrrrRrrrRK....................................KqrxxqqxxqqxxRrxxrrK.....",
        "..KqqqqqqrqrrrrrrrrrRRRK...................................KqqqqrqqqqqrrrrrRrrrrKK...",
        ".KqqqqqqqrrRrrrrrrrRRRRK..................................KqqqqqqqrqrrrrrrrrrRRRRRK..",
        "KqrqqqqqrrrrrRrrrRRRRRRK...................................KqqqqqqrrRrrrrrrrRRRRRRRKK",
        "KqqqrqrrrrrrrrrRRRRRRRRRK..................................KqqqqrrrrrrRrrrRRRRRRRRRRK",
        ".KqqrrRrrrrrrRRRRRRRRRRRK..................................KqrrrrrrrrrrrRRRRRRRRRRRK.",
        "..KrrrrrRrrRRRRRRRRRRRRRK.................................KqrrrRrrrrrrRRRRRRRRRRRRRK.",
        "...KKrrrrrRRRRRRRRRRRRRKKKKKKKKK..........................KrrrrrrRrrRRRRRRRRRRRRRRK..",
        ".....KrrRRRRRRRRRRRRRRKKxyyxxyyK.....................KKKKKKrrrrrrrRRRRRRRRRRRRRRRK...",
        "......KKKRRRRRRRRRRRRK.KqRrrrRRRK....................KxxyyxKKrrrRRRRRRRRRRRRRRRRK....",
        ".........KKKKKKRRRRKK..KrrrRRRRK.....................KqrrrRRKKKKRRRRRRRRRKKKKKKK.....",
        "...............KKKK.....KRRRRKK......................KrrRRRK....KKKRRRKKK............",
        ".........................KKKK........................KKKRKK........KKK...............",
        "........................................................K............................"
      ],
      "streak-5": [
        "E",
        "E",
        "W",
        "E",
        "C"
      ],
      "streak-7": [
        "C",
        "E",
        "E",
        "W",
        "W",
        "E",
        "C"
      ],
      "streak-3": [
        "E",
        "W",
        "C"
      ],
      "streak-dim": [
        "C",
        "C",
        "C",
        "B"
      ],
      "drop": ["W"],
      "drop-e": ["E"],
      "drop-c": ["C"],
      "ripple-3": ["ECE"],
      "ripple-5": ["CEWEC"],
      "ripple-7": ["CCEWECC"],
      "ripple-9": [".CCEEECC."],
      "ripple-dim": ["C.C.C"]
    },
    "effects": {
      "forest-waterfall": {
        "frames": 24,
        "duration": 70,
        "loop": true,
        "seed": 8,
        "looks": {
          "pool": { "colors": ["P", "Q"], "thresholds": [0.22, 0.6] },
          "water": { "colors": ["A", "B", "C"], "thresholds": [0.18, 0.42, 0.74] },
          "foam": { "colors": ["C", "E", "W"], "thresholds": [0.25, 0.45, 0.7], "dither": 0.6 },
          "mist": { "colors": ["M", "N"], "thresholds": [0.3, 0.68], "front": true }
        },
        "layers": [
          {
            "kind": "burst",
            "look": "pool",
            "at": [48, 100],
            "radius": 36,
            "squash": [1, 0.2],
            "noise": 0.2,
            "scale": 6,
            "boil": 3
          },
          {
            "kind": "beam",
            "look": "water",
            "at": [48, 6],
            "to": [48, 95],
            "width": 26,
            "wobble": 0.05,
            "wavelength": 29,
            "waves": -3,
            "noise": 0.4,
            "scale": 4,
            "flow": [0, 144],
            "power": 1.25,
            "squash": [1, 0.25]
          },
          {
            "kind": "beam",
            "look": "foam",
            "at": [38, 14],
            "to": [58, 14],
            "width": 3,
            "wobble": 0,
            "noise": 0.6,
            "scale": 3,
            "flow": [24, 0],
            "power": 0.6
          }
        ],
        "emitters": [
          { "name": "ledge", "sprite": { "symbol": "ledge", "draw": true }, "at": [2, 4], "behind": true },
          { "name": "stones", "sprite": { "symbol": "stones", "draw": true }, "at": [7, 90], "behind": true },
          {
            "name": "streaks",
            "at": [37, 17],
            "line": { "to": [59, 17] },
            "rate": 1.9,
            "angle": [90, 90],
            "speed": [3.4, 4.4],
            "gravity": [0, 0.14],
            "life": [12, 14],
            "floor": 93,
            "shapes": ["streak-5", "streak-7", "streak-3", "streak-dim", "streak-dim"]
          },
          {
            "name": "foam",
            "at": [34, 95],
            "line": { "to": [62, 95] },
            "rate": 3.6,
            "angle": [200, 340],
            "speed": [0.3, 1.2],
            "gravity": [0, 0.05],
            "drag": 0.1,
            "life": [4, 7],
            "blob": { "look": "foam", "radius": [2.4, 3.8, 1.5], "size": [0.8, 1.4] }
          },
          {
            "name": "spray",
            "at": [38, 94],
            "line": { "to": [58, 94] },
            "rate": 2,
            "angle": [205, 335],
            "speed": [1.3, 3.1],
            "gravity": [0, 0.3],
            "life": [5, 8],
            "play": "life",
            "shapes": [["drop", "drop", "drop-e", "drop-c"], ["drop-e", "drop-e", "drop-c"]]
          },
          {
            "name": "ripples-left",
            "at": [40, 100],
            "area": [8, 3],
            "rate": 0.45,
            "angle": [176, 184],
            "speed": [0.9, 1.5],
            "drag": 0.05,
            "life": [8, 11],
            "play": "life",
            "shapes": [["ripple-3", "ripple-5", "ripple-7", "ripple-9", "ripple-dim"]]
          },
          {
            "name": "ripples-right",
            "at": [56, 100],
            "area": [8, 3],
            "rate": 0.45,
            "angle": [-4, 4],
            "speed": [0.9, 1.5],
            "drag": 0.05,
            "life": [8, 11],
            "play": "life",
            "shapes": [["ripple-3", "ripple-5", "ripple-7", "ripple-9", "ripple-dim"]]
          },
          {
            "name": "mist",
            "at": [48, 92],
            "area": [22, 5],
            "rate": 1.5,
            "angle": [250, 290],
            "speed": [0.3, 0.75],
            "drag": 0.05,
            "life": [9, 13],
            "turbulence": { "strength": 0.07, "scale": 7 },
            "blob": { "look": "mist", "radius": [2.5, 4.5, 5.5], "size": [0.7, 1.3], "power": [1, 0.85, 0.55, 0.28] }
          }
        ]
      }
    }
  },
  'dust-puff': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "dust-puff",
    "width": 64,
    "height": 24,
    "palette": { "k": "#26150f", "d": "#80593f", "m": "#b8916a", "l": "#e0c69a", "w": "#f9f0d9" },
    "effects": {
      "dust-puff": {
        "frames": 12,
        "duration": 65,
        "seed": 5,
        "edges": ["bottom"],
        "looks": {
          "dust": {
            "colors": ["m", "l"],
            "thresholds": [0.15, 0.4],
            "lit": { "colors": ["w"], "thresholds": [0.7] },
            "shade": { "colors": ["d"], "thresholds": [0.7] },
            "reach": 2,
            "outline": "k"
          }
        },
        "cleanup": { "corners": true, "strays": true },
        "layers": [
          {
            "kind": "burst",
            "at": [31.5, 21.5],
            "frames": [0, 3],
            "ease": "linear",
            "radius": [6, 5.4, 4.4, 3.4],
            "power": [1, 1, 0.85, 0.7],
            "squash": [1.6, 0.75],
            "noise": 0,
            "floor": 22
          },
          {
            "kind": "burst",
            "at": [29, 20],
            "frames": [0, 10],
            "ease": "linear",
            "curve": true,
            "drift": [
              [0, 0],
              [-10.82, -1.19],
              [-15.78, -1.74],
              [-18.06, -1.99],
              [-19.11, -2.1],
              [-19.59, -2.16],
              [-19.81, -2.18],
              [-19.91, -2.19]
            ],
            "radius": [3.29, 5.92, 7.09, 7.38, 7.05, 6.11, 4.67, 4.22],
            "power": [1, 1, 1, 1, 0.93, 0.73, 0.56, 0.52],
            "noise": 0,
            "floor": 22
          },
          {
            "kind": "burst",
            "at": [29.5, 20.3],
            "frames": [0, 10],
            "ease": "linear",
            "curve": true,
            "drift": [
              [0, 0],
              [-4.95, -0.71],
              [-7.57, -1.08],
              [-8.95, -1.28],
              [-9.68, -1.38],
              [-10.07, -1.44],
              [-10.27, -1.47],
              [-10.38, -1.48]
            ],
            "radius": [3.06, 5.34, 6.18, 6.17, 5.69, 4.97, 4.12, 3.86],
            "power": [1, 1, 1, 0.97, 0.81, 0.65, 0.53, 0.5],
            "noise": 0,
            "floor": 22
          },
          {
            "kind": "burst",
            "at": [30, 20.8],
            "frames": [0, 6],
            "ease": "linear",
            "curve": true,
            "drift": [
              [0, 0],
              [-1.27, -0.25],
              [-2.14, -0.43],
              [-2.73, -0.55],
              [-3.13, -0.63],
              [-3.41, -0.68],
              [-3.6, -0.72],
              [-3.73, -0.75]
            ],
            "radius": [2.82, 3.73, 4.28, 4.47, 4.37, 4.06, 3.65, 3.65],
            "power": [1, 1, 0.93, 0.81, 0.69, 0.59, 0.52, 0.52],
            "noise": 0,
            "floor": 22
          },
          {
            "kind": "burst",
            "at": [18, 15],
            "frames": [2, 11],
            "ease": "linear",
            "curve": true,
            "drift": [
              [0, 0],
              [-2.77, -1.49],
              [-4.14, -2.64],
              [-4.83, -3.61],
              [-5.17, -4.48],
              [-5.33, -5.3],
              [-5.42, -6.1],
              [-5.46, -6.88]
            ],
            "radius": [2.59, 4.27, 5.21, 5.41, 5.23, 4.71, 3.99, 3.82],
            "power": [1, 1, 1, 1, 0.88, 0.73, 0.59, 0.56],
            "noise": 0,
            "floor": 22
          },
          {
            "kind": "burst",
            "at": [34, 20],
            "frames": [0, 10],
            "ease": "linear",
            "curve": true,
            "drift": [
              [0, 0],
              [10.54, -1.19],
              [15.39, -1.74],
              [17.61, -1.99],
              [18.63, -2.1],
              [19.1, -2.16],
              [19.32, -2.18],
              [19.42, -2.19]
            ],
            "radius": [3.39, 6.09, 7.31, 7.6, 7.27, 6.29, 4.81, 4.34],
            "power": [1, 1, 1, 1, 0.93, 0.73, 0.56, 0.52],
            "noise": 0,
            "floor": 22
          },
          {
            "kind": "burst",
            "at": [33.5, 20.3],
            "frames": [0, 10],
            "ease": "linear",
            "curve": true,
            "drift": [
              [0, 0],
              [5.28, -0.71],
              [8.07, -1.08],
              [9.55, -1.28],
              [10.33, -1.38],
              [10.74, -1.44],
              [10.96, -1.47],
              [11.07, -1.48]
            ],
            "radius": [2.94, 5.13, 5.94, 5.92, 5.46, 4.77, 3.96, 3.7],
            "power": [1, 1, 1, 0.97, 0.81, 0.65, 0.53, 0.5],
            "noise": 0,
            "floor": 22
          },
          {
            "kind": "burst",
            "at": [33, 20.8],
            "frames": [0, 6],
            "ease": "linear",
            "curve": true,
            "drift": [
              [0, 0],
              [1.4, -0.25],
              [2.35, -0.43],
              [3, -0.55],
              [3.45, -0.63],
              [3.75, -0.68],
              [3.96, -0.72],
              [4.1, -0.75]
            ],
            "radius": [2.74, 3.62, 4.15, 4.33, 4.24, 3.94, 3.54, 3.54],
            "power": [1, 1, 0.93, 0.81, 0.69, 0.59, 0.52, 0.52],
            "noise": 0,
            "floor": 22
          },
          {
            "kind": "burst",
            "at": [45, 15],
            "frames": [2, 11],
            "ease": "linear",
            "curve": true,
            "drift": [
              [0, 0],
              [2.77, -1.49],
              [4.14, -2.64],
              [4.83, -3.61],
              [5.17, -4.48],
              [5.33, -5.3],
              [5.42, -6.1],
              [5.46, -6.88]
            ],
            "radius": [2.54, 4.18, 5.11, 5.3, 5.13, 4.62, 3.91, 3.75],
            "power": [1, 1, 1, 1, 0.88, 0.73, 0.59, 0.56],
            "noise": 0,
            "floor": 22
          }
        ]
      }
    }
  },
  'lava-bubble': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "lava-bubble",
    "width": 48,
    "height": 40,
    "palette": { "k": "#4a0f14", "r": "#a3241b", "o": "#e2531c", "a": "#fa9422", "y": "#ffd447", "w": "#fff6c2" },
    "symbols": {
      "ballL": [
        "..kkk..",
        ".kaaok.",
        "kawaook",
        "kaaoork",
        "kooorrk",
        ".korrk.",
        "..kkk.."
      ],
      "tearL1": [
        "...k...",
        "..kak..",
        ".kaaok.",
        "kawaook",
        "kaaoork",
        "kooorrk",
        ".korrk.",
        "..kkk.."
      ],
      "tearL2": [
        "...k...",
        "..kak..",
        "..kak..",
        ".kaaok.",
        "kawaook",
        "kaaoork",
        "kooorrk",
        ".korrk.",
        "..kkk.."
      ],
      "ballM": [
        "..kk..",
        ".kayk.",
        "kaaook",
        "kooork",
        ".kork.",
        "..kk.."
      ],
      "tearM": [
        "..kk..",
        ".kaok.",
        ".kayk.",
        "kaaook",
        "kooork",
        ".kork.",
        "..kk.."
      ],
      "ballS": [
        ".kkk.",
        "kayok",
        "kaook",
        "koork",
        ".kkk."
      ],
      "tearS": [
        "..k..",
        ".kak.",
        ".kak.",
        "kayok",
        "kaook",
        "koork",
        ".kkk."
      ],
      "ballT": [
        ".kk.",
        "kyok",
        "kork",
        ".kk."
      ],
      "plopL": [
        ".y.....y.",
        "...kkk...",
        "..kaaok..",
        ".ykoorky.",
        "..yyyyy.."
      ],
      "plopS": [
        "y.....y",
        "..kkk..",
        ".ykoky.",
        "..yyy.."
      ],
      "rip1": [
        "..aaaaaaa..",
        "a.........a",
        "..aaaaaaa.."
      ],
      "rip0": [
        "..aaa..",
        "a.....a",
        "..aaa.."
      ],
      "rip0b": [
        "..oo.oo..",
        "o.......o",
        "...ooo..."
      ]
    },
    "effects": {
      "lava-bubble": {
        "frames": 16,
        "duration": [130, 120, 110, 100, 100, 170, 100, 80, 50, 60, 70, 70, 60, 80, 100, 100],
        "seed": 5,
        "looks": {
          "ripple": { "colors": ["r", "o", "y"], "thresholds": [0.25, 0.45, 0.65] },
          "lava": {
            "colors": ["o"],
            "thresholds": [0.1],
            "light": [-1, -1],
            "reach": 2,
            "shade": { "colors": ["r"], "thresholds": [0.5] },
            "outline": "k"
          },
          "glow": { "colors": ["a", "y", "w"], "thresholds": [0.25, 0.6, 0.9] }
        },
        "cleanup": { "corners": true, "strays": true },
        "layers": [
          {
            "kind": "burst",
            "look": "lava",
            "at": [23.5, 31],
            "frames": [0, 5],
            "ease": "linear",
            "radius": [6.7, 8.7, 10, 10.9, 11.8, 11.8],
            "squash": [[1, 0.4], [1, 0.6], [1, 0.8], [1, 1], [1, 1], [1, 1]],
            "drift": [[0, 0], [0, 0], [0, 0], [0, -1.2], [0, -3.5], [0, -3.5]],
            "noise": 0,
            "boil": 0,
            "floor": 31
          },
          {
            "kind": "burst",
            "look": "lava",
            "at": [23.5, 27.3],
            "frames": [5, 8],
            "ease": "linear",
            "radius": [11.6, 11.8, 12.2, 12.2],
            "squash": [[1, 1], [1, 1], [0.97, 1.05], [0.97, 1.05]],
            "drift": [[0, 0], [0, -0.3], [0, -0.8], [0, -0.8]],
            "noise": 0,
            "boil": 0,
            "floor": 31
          },
          {
            "kind": "burst",
            "look": "lava",
            "at": [23.5, 31],
            "frames": [0, 8],
            "ease": "linear",
            "radius": [6.7, 9, 10.3, 10.9, 10.9, 10.8, 10.7, 10.7],
            "squash": [[1, 0.16], [1, 0.2], [1, 0.24], [1, 0.28], [1, 0.28], [1, 0.28], [1, 0.28], [1, 0.28]],
            "noise": 0,
            "boil": 0
          },
          {
            "kind": "burst",
            "look": "glow",
            "at": [20.6, 26.5],
            "frames": [3, 8],
            "ease": "linear",
            "radius": [4.05, 5.2, 6.05, 6.94, 8.71, 8.71],
            "drift": [[0, 0], [-0.1, -2.4], [-0.2, -2.7], [0.4, -2.6], [1.1, -2.4], [1.1, -2.4]],
            "power": [0.45, 0.5, 0.55, 0.81, 0.984, 0.984],
            "noise": 0,
            "boil": 0
          },
          {
            "kind": "stream",
            "look": "glow",
            "at": [16.7, 26.6],
            "through": [[18.4, 24.3], [20.9, 22.8]],
            "frames": [3, 8],
            "ease": "linear",
            "width": [1.4, 2, 2.4, 2.4, 2.4, 2.4],
            "taper": [0.4, 1, 0.4],
            "drift": [[0, 0], [0, -2.3], [0, -2.5], [0, -2.8], [-0.3, -3.4], [-0.3, -3.4]],
            "power": 1.3
          },
          {
            "kind": "star",
            "look": "glow",
            "at": [23.5, 26.5],
            "frames": [8, 10],
            "ease": "linear",
            "radius": [15, 7, 7],
            "points": 8,
            "ratio": 0.8,
            "angle": 22.5,
            "width": [1.8, 1, 1],
            "core": [3.5, 1.5, 1.5],
            "power": [1.4, 0.7, 0.7],
            "floor": 31
          },
          {
            "kind": "slash",
            "look": "lava",
            "at": [23.5, 26.5],
            "frames": [8, 9],
            "radius": 12.5,
            "width": 4,
            "arc": [252, 288],
            "reveal": 0.3
          },
          {
            "kind": "slash",
            "look": "lava",
            "at": [23.5, 26.5],
            "frames": [8, 9],
            "radius": 12.5,
            "width": 4,
            "arc": [206, 240],
            "reveal": 0.3
          },
          {
            "kind": "slash",
            "look": "lava",
            "at": [23.5, 26.5],
            "frames": [8, 9],
            "radius": 12.5,
            "width": 4,
            "arc": [334, 300],
            "reveal": 0.3
          },
          {
            "kind": "slash",
            "look": "lava",
            "at": [23.5, 26.5],
            "frames": [8, 10],
            "ease": "linear",
            "radius": [12.5, 14, 14],
            "width": [4, 3, 3],
            "arc": [194, 160],
            "reveal": 0.3,
            "floor": 31
          },
          {
            "kind": "slash",
            "look": "lava",
            "at": [23.5, 26.5],
            "frames": [8, 10],
            "ease": "linear",
            "radius": [12.5, 14, 14],
            "width": [4, 3, 3],
            "arc": [346, 380],
            "reveal": 0.3,
            "floor": 31
          },
          {
            "kind": "ring",
            "look": "ripple",
            "at": [23.5, 31],
            "frames": [8, 15],
            "ease": "linear",
            "radius": [10.5, 12.5, 14.3, 16, 17.5, 18.8, 19.8, 19.8],
            "width": 5,
            "squash": [1, 0.3],
            "noise": [0, 0, 0.15, 0.4, 0.7, 0.9, 1, 1],
            "scale": 5,
            "power": [1.6, 1.6, 1.5, 1.3, 1.05, 0.8, 0.55, 0.55]
          }
        ],
        "emitters": [
          {
            "name": "drop-left",
            "at": [14.4, 14],
            "burst": 1,
            "start": 9,
            "angle": 252.3,
            "speed": 5.25,
            "gravity": [0, 4],
            "floor": 33,
            "rest": true,
            "life": 6,
            "shapes": ["ballL", "ballL", "tearL1", "tearL2", "plopL", "rip1"]
          },
          {
            "name": "drop-top",
            "at": [23.9, 10.8],
            "burst": 1,
            "start": 9,
            "angle": 275.4,
            "speed": 4.22,
            "gravity": [0, 4],
            "floor": 30,
            "rest": true,
            "life": 6,
            "shapes": ["ballS", "ballS", "tearS", "tearS", "plopS", "rip0"]
          },
          {
            "name": "drop-right",
            "at": [33, 14.4],
            "burst": 1,
            "start": 9,
            "angle": 288.1,
            "speed": 4.84,
            "gravity": [0, 4],
            "floor": 32,
            "rest": true,
            "life": 6,
            "shapes": ["ballM", "ballM", "tearM", "tearM", "plopL", "rip1"]
          },
          {
            "name": "drop-small",
            "at": [19.5, 19],
            "burst": 1,
            "start": 9,
            "angle": 259.7,
            "speed": 2.24,
            "gravity": [0, 4],
            "floor": 34,
            "rest": true,
            "life": 6,
            "shapes": ["ballT", "ballT", "ballT", "plopS", "rip0", "rip0b"]
          }
        ]
      }
    }
  },
  'ice-shatter': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "ice-shatter",
    "width": 64,
    "height": 64,
    "anchor": [32, 46],
    "palette": { "n": "#1d2f6b", "B": "#2f5fb3", "b": "#4aa8e8", "c": "#8fe0ff", "p": "#d8f6ff", "W": "#ffffff" },
    "symbols": {
      "block": [
        ".....nnnnnnnnnnnnnnn",
        "....nWWWWpppppppppnn",
        "...nWWpppppppppppnbn",
        "..nppppppppWWpppnbbn",
        ".npppppppWWpppcnbbbn",
        "nWWWWWWWWWWWWWWbbbbn",
        "ncccccWWccpcccpbbbbn",
        "nccccWWccpccccpbbbbn",
        "ncccWWccpcccccpbbbbn",
        "nccWWccpcccccbpbbBBn",
        "ncWWccpcccccbbpbBBBn",
        "nWWccpcccccbbbcBBBBn",
        "nWccpcccccbbbbcBBBBn",
        "nccpcccccbbbbbcBBBBn",
        "ncpcccccbbbbbBcBBBBn",
        "npcccccbbbbbBBcBBBn.",
        "nccccbbbbbBBBBcBBn..",
        "ncccbbbbbBBBBBcBn...",
        "nccbbbbbBBBBBBbn....",
        "nnnnnnnnnnnnnnn....."
      ],
      "block-cracked": [
        ".....nnnnnnnnnnnnnnn",
        "....nWWWWpnWppppppnn",
        "...nWWpppnpppppppnbn",
        "..nppppppnWWWpppnbbn",
        ".nppppppnWWpppcnbbbn",
        "nWWWWWWWnWWWWWWbbbbn",
        "ncccccWWnWpcccpbbbbn",
        "nccccWWnWpccccpbbbbn",
        "ncccWWcnpcccccpbbnnn",
        "nccWWccpnWcnnbpnnBBn",
        "ncWWccpccnncWnnbWBBn",
        "nWWccpccncWbbbcBBBBn",
        "nWnnpcnnWcbbbbcBBBBn",
        "nnWpnncnWbbbbbcBBBBn",
        "ncpcWcccnbbbbBcBBBBn",
        "npcccccbnWbbBBcBBBn.",
        "nccccbbnbbBBBBcBBn..",
        "ncccbbnWbBBBBBcBn...",
        "nccbbbnbBBBBBBbn....",
        "nnnnnnnnnnnnnnn....."
      ],
      "shard-0": [
        "..n.........",
        ".npnnnn.....",
        "npppWWpnnn..",
        "nccccWppppn.",
        "nbccccccccWn",
        ".nbbbbbnnnn.",
        "..nnnnn....."
      ],
      "shard-22h": [
        "..nn........",
        ".nppn.......",
        ".ncppnn.....",
        "nbccpWpn....",
        "nbccccppn...",
        ".nbbccccpn..",
        "..nnbbbbccn.",
        "....nnnnnnWn",
        "..........n."
      ],
      "shard-45": [
        "...n......",
        ".nnpn.....",
        "nccppn....",
        "nbcppn....",
        "nbccWWn...",
        "nbbccppn..",
        ".nbbccpn..",
        "..nnbccpn.",
        "....nnbcn.",
        "......nbWn",
        ".......nn."
      ],
      "shard-67h": [
        "..nnn..",
        ".nccbn.",
        "npccbn.",
        "npccbn.",
        "nppcbn.",
        "nWWccbn",
        ".nppcbn",
        "..npcbn",
        "...npbn",
        "...npcn",
        "....nWn",
        ".....n."
      ],
      "shard-90": [
        "..nnn..",
        ".npccn.",
        "npccbbn",
        "npccbn.",
        "nWccbn.",
        "nWccbn.",
        "npccbn.",
        ".npcn..",
        ".npbn..",
        ".npbn..",
        ".nWn...",
        "..n...."
      ],
      "shard-112h": [
        "....nn...",
        "...nppnn.",
        "..nppccbn",
        "..npccbbn",
        ".nWWccbn.",
        ".npWcbn..",
        ".npccbn..",
        ".npcbn...",
        ".npbn....",
        ".ncn.....",
        "nWn......",
        ".n......."
      ],
      "shard-135": [
        ".....nnnn..",
        "....npppcn.",
        "...nWpcccn.",
        "...nWWccbbn",
        "..nppccbbn.",
        "..npccbnn..",
        ".npcbbn....",
        "npcbnn.....",
        "nWnn.......",
        ".n........."
      ],
      "shard-157h": [
        "......nnnn..",
        ".....nWpppn.",
        "....npWpcccn",
        "..nnppcccccn",
        ".nppcccbbbbn",
        "nWcbbbbnnnn.",
        ".nnnnnn....."
      ],
      "shard-180": [
        ".....nnnnn..",
        ".nnnnpWWppn.",
        "nWpppcccccpn",
        ".nbbcccccccn",
        "..nnnbbbbbcn",
        ".....nnnnbn.",
        ".........n.."
      ],
      "shard-202h": [
        ".n..........",
        "nWnnnnnn....",
        ".ncppppWnn..",
        "..nbccWWppn.",
        "...nbccccppn",
        "....nbbcccpn",
        ".....nnbbcn.",
        ".......nbbn.",
        "........nn.."
      ],
      "shard-225": [
        ".nn.......",
        "nWpn......",
        ".ncpnn....",
        ".nbcppnn..",
        "..nbcpWWn.",
        "..nbccWppn",
        "...nbcccpn",
        "....nbccpn",
        "....nbbccn",
        ".....nbnn.",
        "......n..."
      ],
      "shard-247h": [
        ".n.....",
        "nWn....",
        "npbn...",
        "npcn...",
        "npcbn..",
        "npccbn.",
        "npWcbbn",
        ".nWccbn",
        ".npccbn",
        ".nppcbn",
        ".npccn.",
        "..nnn.."
      ],
      "shard-270": [
        "....n..",
        "...nWn.",
        "..npcn.",
        "..npcn.",
        "..npcn.",
        ".nppcbn",
        ".nWWcbn",
        ".nWccbn",
        ".npccbn",
        "nppccbn",
        ".npcbn.",
        "..nnn.."
      ],
      "shard-292h": [
        ".......n.",
        "......nWn",
        ".....ncn.",
        "....npcn.",
        "...npcbn.",
        "..nppcbn.",
        "..nWccbn.",
        ".nppccbn.",
        "nppccbn..",
        "npcccbn..",
        ".nnbbn...",
        "...nn...."
      ],
      "shard-315": [
        ".........n.",
        ".......nnWn",
        ".....nnpcbn",
        "....nppcbn.",
        "..nnWpccn..",
        ".nppWccbn..",
        "npppccbn...",
        ".ncccbbn...",
        ".ncbbbn....",
        "..nnnn....."
      ],
      "shard-337h": [
        ".....nnnnnn.",
        ".nnnnpppppWn",
        "npppWWcccbn.",
        "ncpccccbnn..",
        "nccccbbn....",
        ".nbbbbn.....",
        "..nnnn......"
      ],
      "mid-0": [
        ".nn.....",
        "nppnnn..",
        "ncppppn.",
        "nccccbWn",
        ".nbnnnn.",
        "..n....."
      ],
      "mid-22h": [
        "..n.....",
        ".npn....",
        "ncppn...",
        "ncccpn..",
        "nbbbccn.",
        ".nnnnbWn",
        ".....nn."
      ],
      "mid-45": [
        "..nn....",
        ".ncpn...",
        "nbcpn...",
        "nbccpn..",
        ".nbbcpn.",
        "..nnbcn.",
        "....nnWn",
        "......n."
      ],
      "mid-67h": [
        ".nnn.",
        "npcbn",
        "npcbn",
        "npcbn",
        ".npcn",
        "..ncn",
        "..nWn",
        "...n."
      ],
      "mid-90": [
        "..nnn.",
        ".npcbn",
        "nppcbn",
        ".npcn.",
        ".npbn.",
        ".npbn.",
        ".nWn..",
        "..n..."
      ],
      "mid-112h": [
        "..nnn..",
        ".nppcn.",
        ".npcbbn",
        ".npcbn.",
        ".ncbn..",
        "npcn...",
        "nWn....",
        ".n....."
      ],
      "mid-135": [
        "....nn..",
        "...nppn.",
        "..nppccn",
        "..npcbbn",
        ".npcbnn.",
        ".ncbn...",
        "nWnn....",
        ".n......"
      ],
      "mid-157h": [
        "....nnn.",
        "...npppn",
        ".nnpcccn",
        "nWccbbbn",
        ".nnnnnn."
      ],
      "mid-180": [
        ".....n..",
        ".nnnnpn.",
        "nWpppppn",
        ".nbbcccn",
        "..nnnbbn",
        ".....nn."
      ],
      "mid-202h": [
        ".nn.....",
        "nWpnnnn.",
        ".nccpppn",
        "..nbccpn",
        "...nbbcn",
        "....nbn.",
        ".....n.."
      ],
      "mid-225": [
        ".n......",
        "nWnn....",
        ".ncpnn..",
        ".nbcppn.",
        "..nbcppn",
        "...nbcpn",
        "...nbcn.",
        "....nn.."
      ],
      "mid-247h": [
        ".n...",
        "nWn..",
        "ncn..",
        "npbn.",
        "npcbn",
        "npccn",
        "npcbn",
        ".nnn."
      ],
      "mid-270": [
        "...n..",
        "..nWn.",
        ".npbn.",
        ".npcn.",
        ".npcn.",
        "nppcbn",
        "npccn.",
        ".nnn.."
      ],
      "mid-292h": [
        ".....n.",
        "....nWn",
        "...ncbn",
        "..npcn.",
        ".npcbn.",
        "nppcbn.",
        ".nccbn.",
        "..nnn.."
      ],
      "mid-315": [
        "......n.",
        "....nnWn",
        "...npcn.",
        ".nnpcbn.",
        "nppcbn..",
        "ncccbn..",
        ".nbbn...",
        "..nn...."
      ],
      "mid-337h": [
        ".nnnnnn.",
        "nppppcWn",
        "ncccbnn.",
        "nbcbn...",
        ".nnn...."
      ],
      "chip-0": [
        "ppp",
        "ccW"
      ],
      "chip-22h": [
        "p...",
        "cpp.",
        "cccW"
      ],
      "chip-45": [
        "cp.",
        "cpp",
        ".cW"
      ],
      "chip-67h": [
        "cc",
        "pc",
        "pc",
        ".W"
      ],
      "chip-90": [
        "pc",
        "pc",
        "Wc"
      ],
      "chip-112h": [
        "ppc",
        "pc.",
        "pc.",
        "W.."
      ],
      "chip-135": [
        ".pp",
        "pcc",
        "Wc."
      ],
      "chip-157h": [
        ".ppc",
        "Wccc"
      ],
      "chip-180": [
        "Wpp",
        "ccc"
      ],
      "chip-202h": [
        "Wppp",
        ".ccp",
        "...c"
      ],
      "chip-225": [
        "Wp.",
        "ccp",
        ".cp"
      ],
      "chip-247h": [
        "W.",
        "pc",
        "pc",
        "pp"
      ],
      "chip-270": [
        "pW",
        "pc",
        "pc"
      ],
      "chip-292h": [
        "..W",
        ".pc",
        ".pc",
        "pcc"
      ],
      "chip-315": [
        ".pW",
        "ppc",
        "cc."
      ],
      "chip-337h": [
        "pppW",
        "pcc."
      ],
      "sliver-0": [
        ".nnnnnnnnnn.",
        "nppppcppppWn",
        ".ncccbbbbbbn",
        "..nnnnnnnnn."
      ],
      "sliver-22h": [
        ".nn.........",
        "nppnnn......",
        "nccpppn.....",
        ".nbcccpnn...",
        "..nnbbccpnn.",
        "....nnnnbcWn",
        "........nnn."
      ],
      "sliver-45": [
        ".nn.......",
        "ncpnn.....",
        "nbcppn....",
        ".nbcpn....",
        "..nbcpn...",
        "...nbcpn..",
        "....nbcpn.",
        ".....nncn.",
        ".......nWn",
        "........n."
      ],
      "sliver-67h": [
        ".nn....",
        "npcn...",
        "npcbn..",
        "nppcbn.",
        ".npcbn.",
        "..npcn.",
        "..npcn.",
        "...ncbn",
        "...npbn",
        "....nWn",
        ".....n."
      ],
      "sliver-90": [
        "..n.",
        ".nbn",
        "npbn",
        "npbn",
        "npcn",
        "npcn",
        "npcn",
        "npcn",
        "npbn",
        "npbn",
        "nWbn",
        ".nn."
      ],
      "sliver-112h": [
        "....nn.",
        "...npbn",
        "..npcbn",
        "..npcn.",
        ".npcbn.",
        ".npcbn.",
        ".npbn..",
        ".ncn...",
        "npbn...",
        "ncn....",
        "nWn....",
        ".n....."
      ],
      "sliver-135": [
        ".......nn.",
        "......npcn",
        ".....npcbn",
        "....npcbn.",
        "...npccbn.",
        "..npcbnn..",
        "..ncbn....",
        ".ncbn.....",
        "nWnn......",
        ".n........"
      ],
      "sliver-157h": [
        ".......nnn.",
        "......npppn",
        "....nnppccn",
        "..nnppccbn.",
        ".npcccbbn..",
        "nWbbnnnn...",
        ".nnn......."
      ],
      "sliver-180": [
        ".nnnnnnnnn..",
        "nWppppppppn.",
        "nbbbccccbbbn",
        ".nnnnnnnnnn."
      ],
      "sliver-202h": [
        ".nnn........",
        "nWcpnnnn....",
        ".nnbcpppnn..",
        "...nnbccppn.",
        ".....nbbccpn",
        "......nnnbbn",
        ".........nn."
      ],
      "sliver-225": [
        ".n........",
        "nWn.......",
        ".ncnn.....",
        ".nbcpn....",
        "..nbcpn...",
        "...nbcpn..",
        "....nccpn.",
        "....nbbcpn",
        ".....nnbcn",
        ".......nn."
      ],
      "sliver-247h": [
        ".n.....",
        "nWn....",
        "npbn...",
        "npcn...",
        ".ncbn..",
        ".npcn..",
        ".npcbn.",
        ".nppcbn",
        "..npcbn",
        "...npbn",
        "....nn."
      ],
      "sliver-270": [
        ".nn.",
        "nWbn",
        "npbn",
        "npbn",
        "npbn",
        "npbn",
        "ncbn",
        "npcn",
        "npcn",
        "npcn",
        "npn.",
        ".n.."
      ],
      "sliver-292h": [
        ".....n.",
        "....nWn",
        "....ncn",
        "...npbn",
        "...ncn.",
        "..npcn.",
        ".npcbn.",
        ".npcbn.",
        ".npcn..",
        "npcbn..",
        "npcn...",
        ".nn...."
      ],
      "sliver-315": [
        "........n.",
        "......nnWn",
        ".....npcn.",
        "....npcn..",
        "..nnpcbn..",
        ".nppcbn...",
        ".npcbn....",
        "npcbn.....",
        "ncbn......",
        ".nn......."
      ],
      "sliver-337h": [
        ".......nnn.",
        "...nnnnppWn",
        "..npppccbn.",
        ".nppccbnn..",
        "npccbnn....",
        "nbbbn......",
        ".nnn......."
      ],
      "bit-0": ["cp"],
      "bit-45": [
        "c.",
        ".p"
      ],
      "bit-90": [
        "c",
        "p"
      ],
      "bit-135": [
        ".c",
        "p."
      ],
      "bit-180": ["pc"],
      "bit-225": [
        "p.",
        ".c"
      ],
      "bit-270": [
        "p",
        "c"
      ],
      "bit-315": [
        ".p",
        "c."
      ],
      "chunk-0": [
        "....nn....",
        ".nnnppnn..",
        "npppppppn.",
        "nppccccppn",
        "ncccccccn.",
        "nbbbbbbbn.",
        ".nbbbbbn..",
        "..nnnnn..."
      ],
      "chunk-45": [
        "...n.....",
        "..npnn...",
        ".ncpppn..",
        "nbccpppn.",
        "nbbcccppn",
        ".nbbccppn",
        "..nbbccpn",
        "...nbbbbn",
        "....nnnn."
      ],
      "chunk-90": [
        "..nnnn..",
        ".npccbn.",
        "nppccbn.",
        "nppccbn.",
        "nppccbbn",
        "nppcccbn",
        "nppccbn.",
        ".npccbn.",
        "..nncn..",
        "....n..."
      ],
      "chunk-135": [
        "....nn...",
        "...nppn..",
        "..nppccn.",
        ".nppcccbn",
        "npppccbn.",
        "npcccbbn.",
        "npcccbn..",
        "npbbbn...",
        ".nnnn...."
      ],
      "chunk-180": [
        "...nnnnn..",
        "..npppppn.",
        ".npppppppn",
        ".ncccccccn",
        "nccccccccn",
        ".nbbcbbbbn",
        "..nnbbnnn.",
        "....nn...."
      ],
      "chunk-225": [
        ".nnnn....",
        "nppppn...",
        "nbccppn..",
        "nbccpppn.",
        "nbccccppn",
        ".nbbcccpn",
        "..nbbccn.",
        "...nnbn..",
        ".....n..."
      ],
      "chunk-270": [
        "...n....",
        "..npnn..",
        ".nppcbn.",
        ".npccbbn",
        "nppccbbn",
        "nppccbbn",
        ".npccbbn",
        ".nppcbbn",
        ".nppcbn.",
        "..nnnn.."
      ],
      "chunk-315": [
        "....nnnn.",
        "...npppbn",
        "..npppcbn",
        ".nppcccbn",
        ".nppccbbn",
        "nppccbbn.",
        ".nccbbn..",
        "..nbbn...",
        "...nn...."
      ],
      "chunk-mid": [
        ".nnn.",
        "nppcn",
        "npcbn",
        ".nnn."
      ],
      "chunk-small": [
        "pc",
        "cb"
      ],
      "glint-1": ["p"],
      "glint-3": [
        ".c.",
        "cWc",
        ".c."
      ],
      "glint-5": [
        "..c..",
        "..p..",
        "cpWpc",
        "..p..",
        "..c.."
      ],
      "glint-7": [
        "...c...",
        "...p...",
        "..cWc..",
        "cpWWWpc",
        "..cWc..",
        "...p...",
        "...c..."
      ]
    },
    "effects": {
      "ice-shatter": {
        "frames": 16,
        "duration": [100, 100, 80, 60, 40, 40, 45, 50, 60, 70, 80, 90, 90, 90, 90, 90],
        "seed": 7,
        "looks": {
          "rays": { "colors": ["c", "p", "W"], "thresholds": [0.3, 0.55, 0.8] },
          "flash": { "colors": ["c", "p", "W"], "thresholds": [0.3, 0.55, 0.8], "front": true }
        },
        "cleanup": { "corners": true, "strays": true },
        "layers": [
          {
            "kind": "star",
            "look": "flash",
            "at": [31, 36],
            "frames": [3, 4],
            "points": 4,
            "ratio": 1,
            "radius": 5,
            "width": 1,
            "core": 1.5,
            "power": 1.2
          },
          {
            "kind": "star",
            "look": "rays",
            "at": [32, 36],
            "frames": [4, 8],
            "points": 8,
            "ratio": 0.55,
            "angle": 0,
            "ease": "linear",
            "radius": [16, 25, 17, 9, 4],
            "width": [1.6, 1.8, 1.4, 1, 0.8],
            "core": 0,
            "power": [1.3, 1.5, 1.1, 0.8, 0.5]
          },
          {
            "kind": "star",
            "look": "flash",
            "at": [32, 36],
            "frames": [4, 8],
            "points": 8,
            "ratio": 0.6,
            "angle": 22.5,
            "ease": "linear",
            "radius": [9, 13, 9, 5, 3],
            "width": [3.5, 4.5, 3, 2, 1],
            "core": [4, 7.5, 5, 2.5, 1],
            "power": [1.4, 1.6, 1.2, 0.9, 0.6]
          }
        ],
        "emitters": [
          {
            "name": "gleam",
            "at": [26, 28],
            "burst": 1,
            "start": 0,
            "life": 2,
            "play": "once",
            "shapes": ["glint-3", "glint-5"]
          },
          {
            "name": "block",
            "at": [32, 36],
            "burst": 1,
            "start": 0,
            "life": 3,
            "play": "once",
            "shapes": ["block", "block", "block-cracked"]
          },
          { "name": "jolt", "at": [33, 36], "burst": 1, "start": 3, "life": 1, "shapes": ["block-cracked"] },
          {
            "name": "slivers",
            "at": [32, 36],
            "ring": { "radius": 5, "arc": [250, 290], "even": true, "outward": true },
            "burst": 3,
            "start": 4,
            "cue": "break",
            "angle": [-6, 6],
            "speed": [9, 12],
            "gravity": [0, 1.3],
            "drag": 0.22,
            "floor": 45,
            "bounce": 0.25,
            "rest": true,
            "life": [8, 9],
            "face": true,
            "shapes": [
              ["sliver-0", "sliver-0", "sliver-0", "sliver-0", "sliver-0", "sliver-0", "sliver-0", "mid-0", "chip-0"],
              [
                "sliver-22h",
                "sliver-22h",
                "sliver-22h",
                "sliver-22h",
                "sliver-22h",
                "sliver-22h",
                "sliver-22h",
                "mid-22h",
                "chip-22h"
              ],
              [
                "sliver-45",
                "sliver-45",
                "sliver-45",
                "sliver-45",
                "sliver-45",
                "sliver-45",
                "sliver-45",
                "mid-45",
                "chip-45"
              ],
              [
                "sliver-67h",
                "sliver-67h",
                "sliver-67h",
                "sliver-67h",
                "sliver-67h",
                "sliver-67h",
                "sliver-67h",
                "mid-67h",
                "chip-67h"
              ],
              [
                "sliver-90",
                "sliver-90",
                "sliver-90",
                "sliver-90",
                "sliver-90",
                "sliver-90",
                "sliver-90",
                "mid-90",
                "chip-90"
              ],
              [
                "sliver-112h",
                "sliver-112h",
                "sliver-112h",
                "sliver-112h",
                "sliver-112h",
                "sliver-112h",
                "sliver-112h",
                "mid-112h",
                "chip-112h"
              ],
              [
                "sliver-135",
                "sliver-135",
                "sliver-135",
                "sliver-135",
                "sliver-135",
                "sliver-135",
                "sliver-135",
                "mid-135",
                "chip-135"
              ],
              [
                "sliver-157h",
                "sliver-157h",
                "sliver-157h",
                "sliver-157h",
                "sliver-157h",
                "sliver-157h",
                "sliver-157h",
                "mid-157h",
                "chip-157h"
              ],
              [
                "sliver-180",
                "sliver-180",
                "sliver-180",
                "sliver-180",
                "sliver-180",
                "sliver-180",
                "sliver-180",
                "mid-180",
                "chip-180"
              ],
              [
                "sliver-202h",
                "sliver-202h",
                "sliver-202h",
                "sliver-202h",
                "sliver-202h",
                "sliver-202h",
                "sliver-202h",
                "mid-202h",
                "chip-202h"
              ],
              [
                "sliver-225",
                "sliver-225",
                "sliver-225",
                "sliver-225",
                "sliver-225",
                "sliver-225",
                "sliver-225",
                "mid-225",
                "chip-225"
              ],
              [
                "sliver-247h",
                "sliver-247h",
                "sliver-247h",
                "sliver-247h",
                "sliver-247h",
                "sliver-247h",
                "sliver-247h",
                "mid-247h",
                "chip-247h"
              ],
              [
                "sliver-270",
                "sliver-270",
                "sliver-270",
                "sliver-270",
                "sliver-270",
                "sliver-270",
                "sliver-270",
                "mid-270",
                "chip-270"
              ],
              [
                "sliver-292h",
                "sliver-292h",
                "sliver-292h",
                "sliver-292h",
                "sliver-292h",
                "sliver-292h",
                "sliver-292h",
                "mid-292h",
                "chip-292h"
              ],
              [
                "sliver-315",
                "sliver-315",
                "sliver-315",
                "sliver-315",
                "sliver-315",
                "sliver-315",
                "sliver-315",
                "mid-315",
                "chip-315"
              ],
              [
                "sliver-337h",
                "sliver-337h",
                "sliver-337h",
                "sliver-337h",
                "sliver-337h",
                "sliver-337h",
                "sliver-337h",
                "mid-337h",
                "chip-337h"
              ]
            ]
          },
          {
            "name": "shards-left",
            "at": [32, 36],
            "ring": { "radius": 5, "arc": [206, 238], "even": true, "outward": true },
            "burst": 2,
            "start": 4,
            "angle": [-8, 8],
            "speed": [5, 6.6],
            "kick": [0, -2],
            "gravity": [-0.3, 1.3],
            "drag": 0.22,
            "floor": 45,
            "bounce": 0.25,
            "rest": true,
            "life": [9, 10],
            "face": true,
            "shapes": [
              ["shard-0", "shard-0", "shard-0", "shard-0", "shard-0", "shard-0", "shard-0", "mid-0", "mid-0", "chip-0"],
              [
                "shard-22h",
                "shard-22h",
                "shard-22h",
                "shard-22h",
                "shard-22h",
                "shard-22h",
                "shard-22h",
                "mid-22h",
                "mid-22h",
                "chip-22h"
              ],
              [
                "shard-45",
                "shard-45",
                "shard-45",
                "shard-45",
                "shard-45",
                "shard-45",
                "shard-45",
                "mid-45",
                "mid-45",
                "chip-45"
              ],
              [
                "shard-67h",
                "shard-67h",
                "shard-67h",
                "shard-67h",
                "shard-67h",
                "shard-67h",
                "shard-67h",
                "mid-67h",
                "mid-67h",
                "chip-67h"
              ],
              [
                "shard-90",
                "shard-90",
                "shard-90",
                "shard-90",
                "shard-90",
                "shard-90",
                "shard-90",
                "mid-90",
                "mid-90",
                "chip-90"
              ],
              [
                "shard-112h",
                "shard-112h",
                "shard-112h",
                "shard-112h",
                "shard-112h",
                "shard-112h",
                "shard-112h",
                "mid-112h",
                "mid-112h",
                "chip-112h"
              ],
              [
                "shard-135",
                "shard-135",
                "shard-135",
                "shard-135",
                "shard-135",
                "shard-135",
                "shard-135",
                "mid-135",
                "mid-135",
                "chip-135"
              ],
              [
                "shard-157h",
                "shard-157h",
                "shard-157h",
                "shard-157h",
                "shard-157h",
                "shard-157h",
                "shard-157h",
                "mid-157h",
                "mid-157h",
                "chip-157h"
              ],
              [
                "shard-180",
                "shard-180",
                "shard-180",
                "shard-180",
                "shard-180",
                "shard-180",
                "shard-180",
                "mid-180",
                "mid-180",
                "chip-180"
              ],
              [
                "shard-202h",
                "shard-202h",
                "shard-202h",
                "shard-202h",
                "shard-202h",
                "shard-202h",
                "shard-202h",
                "mid-202h",
                "mid-202h",
                "chip-202h"
              ],
              [
                "shard-225",
                "shard-225",
                "shard-225",
                "shard-225",
                "shard-225",
                "shard-225",
                "shard-225",
                "mid-225",
                "mid-225",
                "chip-225"
              ],
              [
                "shard-247h",
                "shard-247h",
                "shard-247h",
                "shard-247h",
                "shard-247h",
                "shard-247h",
                "shard-247h",
                "mid-247h",
                "mid-247h",
                "chip-247h"
              ],
              [
                "shard-270",
                "shard-270",
                "shard-270",
                "shard-270",
                "shard-270",
                "shard-270",
                "shard-270",
                "mid-270",
                "mid-270",
                "chip-270"
              ],
              [
                "shard-292h",
                "shard-292h",
                "shard-292h",
                "shard-292h",
                "shard-292h",
                "shard-292h",
                "shard-292h",
                "mid-292h",
                "mid-292h",
                "chip-292h"
              ],
              [
                "shard-315",
                "shard-315",
                "shard-315",
                "shard-315",
                "shard-315",
                "shard-315",
                "shard-315",
                "mid-315",
                "mid-315",
                "chip-315"
              ],
              [
                "shard-337h",
                "shard-337h",
                "shard-337h",
                "shard-337h",
                "shard-337h",
                "shard-337h",
                "shard-337h",
                "mid-337h",
                "mid-337h",
                "chip-337h"
              ]
            ]
          },
          {
            "name": "shards-right",
            "at": [32, 36],
            "ring": { "radius": 5, "arc": [302, 334], "even": true, "outward": true },
            "burst": 2,
            "start": 4,
            "angle": [-8, 8],
            "speed": [5, 6.6],
            "kick": [0, -2],
            "gravity": [0.3, 1.3],
            "drag": 0.22,
            "floor": 45,
            "bounce": 0.25,
            "rest": true,
            "life": [9, 10],
            "face": true,
            "shapes": [
              ["shard-0", "shard-0", "shard-0", "shard-0", "shard-0", "shard-0", "shard-0", "mid-0", "mid-0", "chip-0"],
              [
                "shard-22h",
                "shard-22h",
                "shard-22h",
                "shard-22h",
                "shard-22h",
                "shard-22h",
                "shard-22h",
                "mid-22h",
                "mid-22h",
                "chip-22h"
              ],
              [
                "shard-45",
                "shard-45",
                "shard-45",
                "shard-45",
                "shard-45",
                "shard-45",
                "shard-45",
                "mid-45",
                "mid-45",
                "chip-45"
              ],
              [
                "shard-67h",
                "shard-67h",
                "shard-67h",
                "shard-67h",
                "shard-67h",
                "shard-67h",
                "shard-67h",
                "mid-67h",
                "mid-67h",
                "chip-67h"
              ],
              [
                "shard-90",
                "shard-90",
                "shard-90",
                "shard-90",
                "shard-90",
                "shard-90",
                "shard-90",
                "mid-90",
                "mid-90",
                "chip-90"
              ],
              [
                "shard-112h",
                "shard-112h",
                "shard-112h",
                "shard-112h",
                "shard-112h",
                "shard-112h",
                "shard-112h",
                "mid-112h",
                "mid-112h",
                "chip-112h"
              ],
              [
                "shard-135",
                "shard-135",
                "shard-135",
                "shard-135",
                "shard-135",
                "shard-135",
                "shard-135",
                "mid-135",
                "mid-135",
                "chip-135"
              ],
              [
                "shard-157h",
                "shard-157h",
                "shard-157h",
                "shard-157h",
                "shard-157h",
                "shard-157h",
                "shard-157h",
                "mid-157h",
                "mid-157h",
                "chip-157h"
              ],
              [
                "shard-180",
                "shard-180",
                "shard-180",
                "shard-180",
                "shard-180",
                "shard-180",
                "shard-180",
                "mid-180",
                "mid-180",
                "chip-180"
              ],
              [
                "shard-202h",
                "shard-202h",
                "shard-202h",
                "shard-202h",
                "shard-202h",
                "shard-202h",
                "shard-202h",
                "mid-202h",
                "mid-202h",
                "chip-202h"
              ],
              [
                "shard-225",
                "shard-225",
                "shard-225",
                "shard-225",
                "shard-225",
                "shard-225",
                "shard-225",
                "mid-225",
                "mid-225",
                "chip-225"
              ],
              [
                "shard-247h",
                "shard-247h",
                "shard-247h",
                "shard-247h",
                "shard-247h",
                "shard-247h",
                "shard-247h",
                "mid-247h",
                "mid-247h",
                "chip-247h"
              ],
              [
                "shard-270",
                "shard-270",
                "shard-270",
                "shard-270",
                "shard-270",
                "shard-270",
                "shard-270",
                "mid-270",
                "mid-270",
                "chip-270"
              ],
              [
                "shard-292h",
                "shard-292h",
                "shard-292h",
                "shard-292h",
                "shard-292h",
                "shard-292h",
                "shard-292h",
                "mid-292h",
                "mid-292h",
                "chip-292h"
              ],
              [
                "shard-315",
                "shard-315",
                "shard-315",
                "shard-315",
                "shard-315",
                "shard-315",
                "shard-315",
                "mid-315",
                "mid-315",
                "chip-315"
              ],
              [
                "shard-337h",
                "shard-337h",
                "shard-337h",
                "shard-337h",
                "shard-337h",
                "shard-337h",
                "shard-337h",
                "mid-337h",
                "mid-337h",
                "chip-337h"
              ]
            ]
          },
          {
            "name": "shards-side",
            "at": [32, 36],
            "ring": { "radius": 5, "arc": [188, 352], "even": true, "outward": true },
            "burst": 2,
            "start": 4,
            "angle": [-5, 5],
            "speed": [4.2, 4.8],
            "kick": [0, -1],
            "gravity": [0, 1.3],
            "drag": 0.22,
            "floor": 45,
            "bounce": 0.25,
            "rest": true,
            "life": [8, 9],
            "face": true,
            "shapes": [
              ["mid-0", "mid-0", "mid-0", "mid-0", "mid-0", "mid-0", "mid-0", "chip-0", "chip-0"],
              ["mid-22h", "mid-22h", "mid-22h", "mid-22h", "mid-22h", "mid-22h", "mid-22h", "chip-22h", "chip-22h"],
              ["mid-45", "mid-45", "mid-45", "mid-45", "mid-45", "mid-45", "mid-45", "chip-45", "chip-45"],
              ["mid-67h", "mid-67h", "mid-67h", "mid-67h", "mid-67h", "mid-67h", "mid-67h", "chip-67h", "chip-67h"],
              ["mid-90", "mid-90", "mid-90", "mid-90", "mid-90", "mid-90", "mid-90", "chip-90", "chip-90"],
              [
                "mid-112h",
                "mid-112h",
                "mid-112h",
                "mid-112h",
                "mid-112h",
                "mid-112h",
                "mid-112h",
                "chip-112h",
                "chip-112h"
              ],
              ["mid-135", "mid-135", "mid-135", "mid-135", "mid-135", "mid-135", "mid-135", "chip-135", "chip-135"],
              [
                "mid-157h",
                "mid-157h",
                "mid-157h",
                "mid-157h",
                "mid-157h",
                "mid-157h",
                "mid-157h",
                "chip-157h",
                "chip-157h"
              ],
              ["mid-180", "mid-180", "mid-180", "mid-180", "mid-180", "mid-180", "mid-180", "chip-180", "chip-180"],
              [
                "mid-202h",
                "mid-202h",
                "mid-202h",
                "mid-202h",
                "mid-202h",
                "mid-202h",
                "mid-202h",
                "chip-202h",
                "chip-202h"
              ],
              ["mid-225", "mid-225", "mid-225", "mid-225", "mid-225", "mid-225", "mid-225", "chip-225", "chip-225"],
              [
                "mid-247h",
                "mid-247h",
                "mid-247h",
                "mid-247h",
                "mid-247h",
                "mid-247h",
                "mid-247h",
                "chip-247h",
                "chip-247h"
              ],
              ["mid-270", "mid-270", "mid-270", "mid-270", "mid-270", "mid-270", "mid-270", "chip-270", "chip-270"],
              [
                "mid-292h",
                "mid-292h",
                "mid-292h",
                "mid-292h",
                "mid-292h",
                "mid-292h",
                "mid-292h",
                "chip-292h",
                "chip-292h"
              ],
              ["mid-315", "mid-315", "mid-315", "mid-315", "mid-315", "mid-315", "mid-315", "chip-315", "chip-315"],
              [
                "mid-337h",
                "mid-337h",
                "mid-337h",
                "mid-337h",
                "mid-337h",
                "mid-337h",
                "mid-337h",
                "chip-337h",
                "chip-337h"
              ]
            ]
          },
          {
            "name": "chunks",
            "at": [32, 38],
            "ring": { "radius": 3, "arc": [225, 315], "even": true, "outward": true },
            "burst": 3,
            "start": 4,
            "angle": [-12, 12],
            "speed": [4.5, 7],
            "gravity": [0, 1.3],
            "drag": 0.22,
            "floor": 45,
            "bounce": 0.35,
            "rest": true,
            "life": [7, 9],
            "play": "loop",
            "shapes": [
              ["chunk-0", "chunk-45", "chunk-90", "chunk-135", "chunk-180", "chunk-225", "chunk-270", "chunk-315"],
              ["chunk-315", "chunk-270", "chunk-225", "chunk-180", "chunk-135", "chunk-90", "chunk-45", "chunk-0"]
            ]
          },
          {
            "name": "white",
            "at": [31, 36],
            "burst": 1,
            "start": 4,
            "life": 1,
            "shapes": ["block-cracked"],
            "tint": [{ "n": "b", "B": "c", "b": "p", "c": "W", "p": "W" }]
          },
          {
            "name": "bits",
            "at": [32, 36],
            "ring": { "radius": 6, "arc": [195, 345], "even": true, "outward": true },
            "burst": 8,
            "start": 5,
            "angle": [-10, 10],
            "speed": [5, 9],
            "gravity": [0, 0.6],
            "drag": 0.22,
            "life": [2, 4],
            "face": true,
            "shapes": [
              ["bit-0"],
              ["bit-45"],
              ["bit-45"],
              ["bit-90"],
              ["bit-90"],
              ["bit-135"],
              ["bit-135"],
              ["bit-180"],
              ["bit-180"],
              ["bit-225"],
              ["bit-225"],
              ["bit-270"],
              ["bit-270"],
              ["bit-315"],
              ["bit-315"],
              ["bit-0"]
            ],
            "trail": { "color": "b", "length": 1 }
          },
          {
            "name": "frost",
            "at": [32, 32],
            "area": [32, 24],
            "rate": [0, 0.8, 0.8, 0.5],
            "start": 6,
            "end": 11,
            "life": [3, 4],
            "shapes": [["glint-1", "glint-3", "glint-5", "glint-3", "glint-1"], ["glint-1", "glint-3", "glint-1"]]
          },
          {
            "name": "heart",
            "at": [32, 36],
            "burst": 1,
            "start": 8,
            "life": 4,
            "play": "once",
            "shapes": ["glint-5", "glint-7", "glint-5", "glint-3"]
          },
          {
            "name": "sliver-glints",
            "from": "slivers",
            "when": "death",
            "burst": 1,
            "life": 2,
            "play": "once",
            "shapes": ["glint-5", "glint-3"]
          },
          {
            "name": "crumbs",
            "from": "chunks",
            "when": "death",
            "burst": 1,
            "life": 2,
            "floor": 45,
            "play": "once",
            "shapes": ["chunk-mid", "chunk-small"]
          }
        ]
      }
    }
  },
  'toxic-pool': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "toxic-pool",
    "width": 64,
    "height": 48,
    "anchor": [32, 34],
    "palette": {
      "k": "#0f2227",
      "G": "#16584a",
      "g": "#30a84c",
      "l": "#a4e84c",
      "L": "#f2ffb4",
      "f": "#b9e87a80",
      "F": "#e6ffb0d9"
    },
    "symbols": {
      "dome": [
        "...........",
        "...........",
        "...........",
        "...........",
        "...........",
        "...........",
        ".....L.....",
        "....GlG....",
        "...........",
        "...........",
        "..........."
      ],
      "b3": [
        "...........",
        "...........",
        "...........",
        "...........",
        "...........",
        ".....G.....",
        "....GLG....",
        ".....G.....",
        "...........",
        "...........",
        "..........."
      ],
      "b4": [
        "...........",
        "...........",
        "...........",
        "...........",
        "....GG.....",
        "...GLlG....",
        "...GlgG....",
        "....GG.....",
        "...........",
        "...........",
        "..........."
      ],
      "b5": [
        "...........",
        "...........",
        "...........",
        "....GGG....",
        "...GLLlG...",
        "...GLlgG...",
        "...GlggG...",
        "....GGG....",
        "...........",
        "...........",
        "..........."
      ],
      "b6": [
        "...........",
        "...........",
        "....GG.....",
        "...GllG....",
        "..GlLlgG...",
        "..GlllgG...",
        "...GlgG....",
        "....GG.....",
        "...........",
        "...........",
        "..........."
      ],
      "b7": [
        "...........",
        "....GGG....",
        "...GlllG...",
        "..GlLLlgG..",
        "..GlLllgG..",
        "..GlllggG..",
        "...GlggG...",
        "....GGG....",
        "...........",
        "...........",
        "..........."
      ],
      "pop7": [
        "....GGG....",
        "..L.....L..",
        "...........",
        ".G.......G.",
        ".G.......G.",
        ".G.......G.",
        "...........",
        "..L.....L..",
        "....GGG....",
        "...........",
        "..........."
      ],
      "burst7": [
        "L.........L",
        "...........",
        ".....L.....",
        "...........",
        "...........",
        "...GGGGG...",
        "..G.....G..",
        "...GGGGG...",
        "...........",
        "...........",
        "..........."
      ],
      "ring7": [
        "...........",
        "...........",
        "...........",
        "...........",
        "...........",
        "..GG...GG..",
        "G.........G",
        "..GG...GG..",
        "...........",
        "...........",
        "..........."
      ],
      "pop5": [
        "...........",
        "...........",
        "....GGG....",
        "...L...L...",
        "..G.....G..",
        "..G.....G..",
        "..G.....G..",
        "...L...L...",
        "....GGG....",
        "...........",
        "..........."
      ],
      "burst5": [
        "...........",
        ".L.......L.",
        "...........",
        ".....L.....",
        "...........",
        "....GGG....",
        "...G...G...",
        "....GGG....",
        "...........",
        "...........",
        "..........."
      ],
      "ring5": [
        "...........",
        "...........",
        "...........",
        "...........",
        "...........",
        "...GG.GG...",
        ".G.......G.",
        "...GG.GG...",
        "...........",
        "...........",
        "..........."
      ],
      "pop3": [
        "...........",
        "...........",
        "...........",
        "...........",
        "...L...L...",
        "...........",
        "...........",
        "...........",
        "...L...L...",
        "...........",
        "..........."
      ]
    },
    "effects": {
      "toxic-pool": {
        "frames": 16,
        "duration": 95,
        "loop": true,
        "seed": 7,
        "looks": {
          "rim": { "colors": ["G"], "thresholds": [0.5], "outline": "k" },
          "body": { "colors": ["g"], "thresholds": [0.5] },
          "light": { "colors": ["l"], "thresholds": [0.3] },
          "glint": { "colors": ["L"], "thresholds": [0.6] },
          "fume": { "colors": ["f", "F"], "thresholds": [0.42, 0.58], "front": true }
        },
        "cleanup": { "corners": true, "strays": true },
        "layers": [
          { "kind": "burst", "look": "rim", "at": [31.5, 33.5], "radius": 38.4, "squash": [1, 0.372], "noise": 0 },
          { "kind": "burst", "look": "body", "at": [31.5, 33], "radius": 33.4, "squash": [1, 0.35], "noise": 0 },
          {
            "kind": "beam",
            "look": "light",
            "at": [22, 32],
            "to": [35, 32],
            "squash": [2.2, 1],
            "waves": 1,
            "width": 6,
            "wobble": 0.35,
            "wavelength": 11
          },
          {
            "kind": "beam",
            "look": "light",
            "at": [39, 33.5],
            "to": [27, 33.5],
            "squash": [2.2, 1],
            "waves": 1,
            "width": 6,
            "wobble": 0.35,
            "wavelength": 16
          },
          {
            "kind": "slash",
            "look": "glint",
            "at": [31.5, 33],
            "radius": 14.5,
            "width": 2.4,
            "arc": [208, 262],
            "squash": [1, 0.35]
          },
          {
            "kind": "stream",
            "look": "fume",
            "at": [26, 57],
            "through": [[25, 6]],
            "frames": [0, 12],
            "width": [2.8, 4, 4, 4, 4, 4],
            "taper": [0.1, 1, 0.8, 0.3],
            "head": [0.51, 0.608, 0.706, 0.804, 0.902, 1],
            "tail": [0.47, 0.47, 0.49, 0.588, 0.686, 0.784],
            "sway": 2.4,
            "wavelength": 12,
            "waves": 1.5,
            "fade": 0.3,
            "power": [1, 1, 1, 1, 0.69, 0.38],
            "ease": "linear"
          },
          {
            "kind": "stream",
            "look": "fume",
            "at": [17, 54],
            "through": [[19, 10]],
            "frames": [4, 14],
            "width": [2.52, 3.6, 3.6, 3.6, 3.6, 3.6],
            "taper": [0.1, 1, 0.8, 0.3],
            "head": [0.59, 0.672, 0.754, 0.836, 0.918, 1],
            "tail": [0.545, 0.545, 0.545, 0.586, 0.668, 0.75],
            "sway": 2,
            "wavelength": 11,
            "waves": 1.25,
            "fade": 0.3,
            "power": [1, 1, 1, 1, 0.69, 0.38],
            "ease": "linear"
          },
          {
            "kind": "stream",
            "look": "fume",
            "at": [37, 57],
            "through": [[38.5, 5]],
            "frames": [8, 16],
            "width": [2.8, 3.6, 4, 4, 4, 4],
            "taper": [0.1, 1, 0.8, 0.3],
            "head": [0.5, 0.566, 0.633, 0.7, 0.767, 0.833],
            "tail": [0.461, 0.461, 0.461, 0.488, 0.555, 0.622],
            "sway": 2.6,
            "wavelength": 13,
            "waves": 1,
            "fade": 0.3,
            "power": [1, 1, 1, 1, 1, 0.897],
            "ease": "linear"
          },
          {
            "kind": "stream",
            "look": "fume",
            "at": [37, 57],
            "through": [[38.5, 5]],
            "frames": [0, 4],
            "width": [4, 4, 4, 4, 4, 4],
            "taper": [0.1, 1, 0.8, 0.3],
            "head": [0.833, 0.867, 0.9, 0.933, 0.967, 1],
            "tail": [0.622, 0.655, 0.689, 0.722, 0.755, 0.789],
            "sway": 2.6,
            "wavelength": 13,
            "waves": 0.5,
            "fade": 0.3,
            "power": [0.897, 0.793, 0.69, 0.587, 0.483, 0.38],
            "ease": "linear"
          },
          {
            "kind": "stream",
            "look": "fume",
            "at": [46, 54],
            "through": [[44, 9]],
            "frames": [12, 16],
            "width": [2.52, 2.952, 3.384, 3.6, 3.6, 3.6],
            "taper": [0.1, 1, 0.8, 0.3],
            "head": [0.577, 0.611, 0.645, 0.679, 0.713, 0.746],
            "tail": [0.533, 0.533, 0.533, 0.533, 0.533, 0.533],
            "sway": 2,
            "wavelength": 11,
            "waves": 0.5,
            "fade": 0.3,
            "power": [1, 1, 1, 1, 1, 1],
            "ease": "linear"
          },
          {
            "kind": "stream",
            "look": "fume",
            "at": [46, 54],
            "through": [[44, 9]],
            "frames": [0, 6],
            "width": [3.6, 3.6, 3.6, 3.6, 3.6, 3.6],
            "taper": [0.1, 1, 0.8, 0.3],
            "head": [0.746, 0.797, 0.848, 0.899, 0.949, 1],
            "tail": [0.533, 0.553, 0.604, 0.654, 0.705, 0.756],
            "sway": -2,
            "wavelength": 11,
            "waves": 0.75,
            "fade": 0.3,
            "power": [1, 1, 0.938, 0.752, 0.566, 0.38],
            "ease": "linear"
          }
        ],
        "emitters": [
          {
            "name": "bubble-a",
            "at": [26, 35],
            "burst": 1,
            "start": 9,
            "speed": 0,
            "life": [10, 10],
            "play": "once",
            "shapes": [["dome", "b4", "b5", "b6", "b7", "b7", "b7", "pop7", "burst7", "ring7"]]
          },
          {
            "name": "bubble-b",
            "at": [17, 31],
            "burst": 1,
            "start": 15,
            "speed": 0,
            "life": [8, 8],
            "play": "once",
            "shapes": [["dome", "b4", "b5", "b5", "b5", "pop5", "burst5", "ring5"]]
          },
          {
            "name": "bubble-c",
            "at": [37, 35],
            "burst": 1,
            "start": 1,
            "speed": 0,
            "life": [10, 10],
            "play": "once",
            "shapes": [["dome", "b4", "b5", "b6", "b7", "b7", "b7", "pop7", "burst7", "ring7"]]
          },
          {
            "name": "bubble-d",
            "at": [46, 31],
            "burst": 1,
            "start": 7,
            "speed": 0,
            "life": [8, 8],
            "play": "once",
            "shapes": [["dome", "b4", "b5", "b5", "b5", "pop5", "burst5", "ring5"]]
          },
          {
            "name": "bubble-e",
            "at": [31, 29],
            "burst": 1,
            "start": 3,
            "speed": 0,
            "life": [4, 4],
            "play": "once",
            "shapes": [["dome", "b3", "b3", "pop3"]]
          },
          {
            "name": "bubble-f",
            "at": [42, 34],
            "burst": 1,
            "start": 11,
            "speed": 0,
            "life": [4, 4],
            "play": "once",
            "shapes": [["dome", "b3", "b3", "pop3"]]
          },
          {
            "name": "bubble-g",
            "at": [21, 36],
            "burst": 1,
            "start": 7,
            "speed": 0,
            "life": [4, 4],
            "play": "once",
            "shapes": [["dome", "b3", "b3", "pop3"]]
          },
          {
            "name": "bubble-h",
            "at": [38, 28],
            "burst": 1,
            "start": 15,
            "speed": 0,
            "life": [4, 4],
            "play": "once",
            "shapes": [["dome", "b3", "b3", "pop3"]]
          }
        ]
      }
    }
  },
  'level-up': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "level-up",
    "width": 64,
    "height": 96,
    "anchor": [32, 80],
    "palette": {
      "d": "#7c4a1e",
      "o": "#b8742a",
      "g": "#e0a83a",
      "y": "#ffd84d",
      "Y": "#fff3b0",
      "W": "#fffef0",
      "s": "#4a4e63"
    },
    "symbols": {
      "stand-in": [
        "....ssssssss....",
        "...ssssssssss...",
        "...ssssssssss...",
        "...ssssssssss...",
        "...ssssssssss...",
        "...ssssssssss...",
        "...ssssssssss...",
        "....ssssssss....",
        "......ssss......",
        "...ssssssssss...",
        "..ssssssssssss..",
        ".sss.ssssss.sss.",
        ".sss.ssssss.sss.",
        ".sss.ssssss.sss.",
        ".sss.ssssss.sss.",
        ".ss..ssssss..ss.",
        ".....ssssss.....",
        ".....ssssss.....",
        "....sss..sss....",
        "....sss..sss....",
        "....sss..sss....",
        "....sss..sss....",
        "....sss..sss....",
        "...ssss..ssss..."
      ],
      "chevron-13": [
        "......W......",
        ".....WWW.....",
        "....WWYWW....",
        "...WWY.YWW...",
        "..WWY...YWW..",
        ".WWY.....YWW.",
        "WWY.......YWW",
        "yy.........yy"
      ],
      "chevron-11": [
        ".....W.....",
        "....WWW....",
        "...WWYWW...",
        "..WWY.YWW..",
        ".WWY...YWW.",
        "WWY.....YWW",
        "yy.......yy"
      ],
      "chevron-9": [
        "....W....",
        "...WWW...",
        "..WWyWW..",
        ".WWy.yWW.",
        "WWy...yWW",
        "yy.....yy"
      ],
      "chevron-7": [
        "...W...",
        "..WWW..",
        ".WWyWW.",
        "WWy.yWW",
        "yy...yy"
      ],
      "chevron-5": [
        "..W..",
        ".WYW.",
        "WY.YW",
        "y...y"
      ],
      "star-11": [
        ".....g.....",
        ".....y.....",
        ".....y.....",
        ".....Y.....",
        "....yWy....",
        "gyyYWWWYyyg",
        "....yWy....",
        ".....Y.....",
        ".....y.....",
        ".....y.....",
        ".....g....."
      ],
      "star-9": [
        "....g....",
        "....y....",
        "....Y....",
        "...yWy...",
        "gyYWWWYyg",
        "...yWy...",
        "....Y....",
        "....y....",
        "....g...."
      ],
      "star-7": [
        "...y...",
        "...Y...",
        "..yYy..",
        "yYYWYYy",
        "..yYy..",
        "...Y...",
        "...y..."
      ],
      "star-5": [
        "..y..",
        "..Y..",
        "yYWYy",
        "..Y..",
        "..y.."
      ],
      "star-3": [
        ".Y.",
        "YWY",
        ".Y."
      ],
      "star-3y": [
        ".y.",
        "yYy",
        ".y."
      ],
      "streak-9": [
        "W",
        "W",
        "Y",
        "Y",
        "y",
        "y",
        "g",
        "o",
        "d"
      ],
      "streak-6": [
        "W",
        "Y",
        "y",
        "g",
        "o",
        "d"
      ],
      "streak-4": [
        "Y",
        "y",
        "g",
        "o"
      ],
      "streak-2": [
        "g",
        "o"
      ],
      "mote": ["Y"],
      "mote-g": ["g"]
    },
    "effects": {
      "level-up": {
        "frames": 20,
        "duration": { "from": 45, "to": 95, "ease": "in" },
        "seed": 1,
        "edges": ["top"],
        "looks": {
          "floor": { "colors": ["d", "o", "g", "y", "Y", "W"], "thresholds": [0.1, 0.2, 0.34, 0.52, 0.7, 0.9] },
          "glow": { "colors": ["o", "g", "y"], "thresholds": [0.07, 0.18, 0.36] },
          "core": { "colors": ["Y", "W"], "thresholds": [0.15, 0.55] }
        },
        "cleanup": { "corners": true, "strays": true },
        "layers": [
          {
            "kind": "star",
            "look": "floor",
            "at": [32, 80],
            "frames": [0, 3],
            "points": 4,
            "ratio": 1,
            "radius": [22, 29],
            "width": [2.5, 1],
            "core": 0,
            "squash": [1, 0.4],
            "power": [1.5, 0.5],
            "depth": "split"
          },
          {
            "kind": "burst",
            "look": "floor",
            "at": [32, 80],
            "frames": [0, 4],
            "radius": [13, 15, 13],
            "squash": [1, 0.4],
            "noise": 0.25,
            "scale": 4,
            "power": [2.2, 1.4, 0.5],
            "ease": "linear",
            "depth": "split"
          },
          {
            "kind": "ring",
            "look": "floor",
            "at": [32, 80],
            "frames": [1, 12],
            "radius": [8, 29],
            "width": [6, 5, 3.5],
            "squash": [1, 0.4],
            "noise": [0.1, 0.3, 0.6, 0.95],
            "scale": 5,
            "power": [1.8, 1.5, 1.2, 0.9, 0.55, 0.3],
            "depth": "split"
          },
          {
            "kind": "ring",
            "look": "floor",
            "at": [32, 80],
            "frames": [5, 13],
            "radius": [5, 19],
            "width": [3, 2.5, 2],
            "squash": [1, 0.4],
            "noise": [0.1, 0.4, 0.95],
            "scale": 5,
            "power": [1.3, 1, 0.6, 0.3],
            "depth": "split"
          },
          {
            "kind": "beam",
            "look": "glow",
            "at": [32, 80],
            "to": [32, -24],
            "frames": [1, 11],
            "width": [10, 24, 22, 22, 15, 8, 3, 0],
            "reveal": 0.4,
            "wobble": 0,
            "squash": [1, 0.4],
            "ease": "linear",
            "depth": "split",
            "cue": "rise"
          },
          {
            "kind": "beam",
            "look": "core",
            "at": [32, 80],
            "to": [32, -24],
            "frames": [1, 11],
            "width": [5, 12, 11, 11, 7.5, 4, 1.5, 0],
            "reveal": 0.4,
            "wobble": 0.18,
            "wavelength": 16,
            "waves": 4,
            "squash": [1, 0.4],
            "ease": "linear",
            "depth": "split"
          }
        ],
        "emitters": [
          {
            "name": "streaks-left",
            "at": [15, 78],
            "area": [10, 10],
            "rate": [0.8, 1, 0.9, 0.4, 0],
            "start": 1,
            "end": 9,
            "angle": [270, 270],
            "speed": [4.5, 7],
            "drag": 0.05,
            "life": [5, 7],
            "depth": "split",
            "shapes": [
              ["streak-9", "streak-9", "streak-6", "streak-6", "streak-4", "streak-2"],
              ["streak-6", "streak-6", "streak-4", "streak-2"]
            ]
          },
          {
            "name": "streaks-right",
            "at": [49, 78],
            "area": [10, 10],
            "rate": [0.8, 1, 0.9, 0.4, 0],
            "start": 1,
            "end": 9,
            "angle": [270, 270],
            "speed": [4.5, 7],
            "drag": 0.05,
            "life": [5, 7],
            "depth": "split",
            "shapes": [
              ["streak-9", "streak-9", "streak-6", "streak-6", "streak-4", "streak-2"],
              ["streak-6", "streak-6", "streak-4", "streak-2"]
            ]
          },
          {
            "name": "arrows",
            "at": [32, 51],
            "rate": 0.5,
            "start": 7,
            "end": 13,
            "angle": [270, 270],
            "speed": [7, 7],
            "drag": 0.03,
            "life": [7, 7],
            "shapes": [["chevron-13", "chevron-13", "chevron-13", "chevron-11", "chevron-9", "chevron-7", "chevron-5"]],
            "tint": [{}, {}, {}, {}, {}, { "W": "Y" }, { "W": "Y", "Y": "y", "y": "g" }]
          },
          {
            "name": "stars-left",
            "path": [[15, 70], [8, 62], [17, 55], [9, 47], [18, 40], [10, 32], [17, 24], [10, 16]],
            "area": [2, 2],
            "rate": 1,
            "start": 6,
            "end": 13,
            "angle": [268, 272],
            "speed": [0.5, 1.5],
            "drag": 0.03,
            "life": [6, 7],
            "depth": "split",
            "shapes": [
              ["star-3", "star-7", "star-11", "star-11", "star-9", "star-7", "star-5", "star-3y"],
              ["star-3", "star-5", "star-9", "star-9", "star-7", "star-5", "star-3y"],
              ["star-3", "star-5", "star-7", "star-7", "star-5", "star-3y"],
              ["mote", "star-3", "star-5", "star-5", "star-3y", "mote-g"]
            ]
          },
          {
            "name": "stars-right",
            "path": [[55, 66], [46, 59], [54, 51], [45, 44], [53, 36], [46, 28], [54, 21], [47, 13]],
            "area": [2, 2],
            "rate": 1,
            "start": 6,
            "end": 13,
            "angle": [268, 272],
            "speed": [0.5, 1.5],
            "drag": 0.03,
            "life": [6, 7],
            "depth": "split",
            "shapes": [
              ["star-3", "star-7", "star-11", "star-11", "star-9", "star-7", "star-5", "star-3y"],
              ["star-3", "star-5", "star-9", "star-9", "star-7", "star-5", "star-3y"],
              ["star-3", "star-5", "star-7", "star-7", "star-5", "star-3y"],
              ["mote", "star-3", "star-5", "star-5", "star-3y", "mote-g"]
            ]
          },
          { "name": "stand-in", "sprite": { "symbol": "stand-in", "draw": true }, "at": [24, 56], "depth": "between" }
        ]
      }
    }
  },
  'stun-stars': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "stun-stars",
    "width": 48,
    "height": 32,
    "anchor": [24, 15],
    "palette": { "k": "#2a1405", "d": "#8a3a0e", "o": "#e07e18", "g": "#f2b22c", "y": "#ffe45a", "W": "#fffbe2" },
    "symbols": {
      "star-big": [
        ".....k.....",
        "....kWk....",
        "...kyWgk...",
        ".kkkyWgkkk.",
        "kyyyyWgggok",
        ".kyyyWggok.",
        "..kyyygok..",
        "..kyyggok..",
        ".kyygkgook.",
        ".kyok.kook.",
        "..kk...kk.."
      ],
      "star-mid": [
        "....k....",
        "...kWk...",
        ".kkyWgkk.",
        "kyyyWggok",
        ".kyyygok.",
        "..kyyok..",
        ".kyyogok.",
        ".kyokook.",
        "..kk.kk.."
      ],
      "star-small": [
        "...k...",
        "..kyk..",
        ".kkykk.",
        "kggyook",
        ".kgyok.",
        ".kgkdk.",
        "..k.k.."
      ],
      "glint-11": [
        ".....g.....",
        ".....y.....",
        ".....y.....",
        ".....W.....",
        "....yWy....",
        "gyyWWWWWyyg",
        "....yWy....",
        ".....W.....",
        ".....y.....",
        ".....y.....",
        ".....g....."
      ],
      "glint-9": [
        "....g....",
        "....y....",
        "....W....",
        "...yWy...",
        "gyWWWWWyg",
        "...yWy...",
        "....W....",
        "....y....",
        "....g...."
      ],
      "glint-5": [
        "..y..",
        "..y..",
        "yyWyy",
        "..y..",
        "..y.."
      ],
      "glint-3": [
        ".y.",
        "yWy",
        ".y."
      ]
    },
    "effects": {
      "stun-stars": {
        "frames": 12,
        "duration": 80,
        "loop": true,
        "seed": 7,
        "cleanup": { "corners": true, "strays": true },
        "looks": { "ring-trail": { "colors": ["d", "o", "g", "y"], "thresholds": [0.1, 0.3, 0.55, 0.82] } },
        "layers": [
          {
            "kind": "trail",
            "look": "ring-trail",
            "at": [0, 0],
            "points": [
              [7, 15],
              [9.28, 18.25],
              [15.5, 20.63],
              [24, 21.5],
              [32.5, 20.63],
              [38.72, 18.25],
              [41, 15],
              [38.72, 11.75],
              [32.5, 9.37],
              [24, 8.5],
              [15.5, 9.37],
              [9.28, 11.75]
            ],
            "length": 4,
            "width": [3, 4.17, 4.46, 3.65, 2.35, 1.54, 1.83, 3],
            "power": [1.1, 1.33, 1.39, 1.23, 0.97, 0.81, 0.87, 1.1],
            "taper": [0, 1],
            "fade": 0.9
          },
          {
            "kind": "trail",
            "look": "ring-trail",
            "at": [0, 0],
            "points": [
              [32.5, 20.63],
              [38.72, 18.25],
              [41, 15],
              [38.72, 11.75],
              [32.5, 9.37],
              [24, 8.5],
              [15.5, 9.37],
              [9.28, 11.75],
              [7, 15],
              [9.28, 18.25],
              [15.5, 20.63],
              [24, 21.5]
            ],
            "length": 4,
            "width": [4.3, 3.22, 1.98, 1.5, 2.16, 3.44, 4.4, 4.3],
            "power": [1.36, 1.14, 0.9, 0.8, 0.93, 1.19, 1.38, 1.36],
            "taper": [0, 1],
            "fade": 0.9
          },
          {
            "kind": "trail",
            "look": "ring-trail",
            "at": [0, 0],
            "points": [
              [32.5, 9.37],
              [24, 8.5],
              [15.5, 9.37],
              [9.28, 11.75],
              [7, 15],
              [9.28, 18.25],
              [15.5, 20.63],
              [24, 21.5],
              [32.5, 20.63],
              [38.72, 18.25],
              [41, 15],
              [38.72, 11.75]
            ],
            "length": 4,
            "width": [1.7, 1.6, 2.56, 3.84, 4.5, 4.02, 2.78, 1.7],
            "power": [0.84, 0.82, 1.01, 1.27, 1.4, 1.3, 1.06, 0.84],
            "taper": [0, 1],
            "fade": 0.9
          }
        ],
        "emitters": [
          {
            "name": "star1-back",
            "path": [[32.5, 9.37], [24, 8.5], [15.5, 9.37], [11.43, 8.06], [9.28, 11.75]],
            "rate": 1,
            "start": 8,
            "end": 11,
            "life": 1,
            "shapes": ["star-small"]
          },
          {
            "name": "star2-back",
            "path": [[32.5, 9.37], [24, 8.5], [15.5, 9.37], [11.43, 8.06], [9.28, 11.75]],
            "rate": 1,
            "start": 4,
            "end": 7,
            "life": 1,
            "shapes": ["star-small"]
          },
          {
            "name": "star3-back",
            "path": [[32.5, 9.37], [24, 8.5], [15.5, 9.37], [11.43, 8.06], [9.28, 11.75]],
            "rate": 1,
            "start": 0,
            "end": 3,
            "life": 1,
            "shapes": ["star-small"]
          },
          {
            "name": "star1-left-first",
            "path": [[7, 15], [5.95, 18.16], [9.28, 18.25], [15.5, 20.63]],
            "rate": 1,
            "start": 0,
            "end": 2,
            "life": 1,
            "shapes": ["star-mid"]
          },
          {
            "name": "star1-right",
            "path": [[38.72, 18.25], [42.05, 18.16], [41, 15], [42.05, 11.84], [38.72, 11.75], [32.5, 9.37]],
            "rate": 1,
            "start": 5,
            "end": 8,
            "life": 1,
            "shapes": ["star-mid"]
          },
          {
            "name": "star1-left-last",
            "path": [[9.28, 11.75], [7, 15]],
            "rate": 1,
            "start": 11,
            "end": 12,
            "life": 1,
            "shapes": ["star-mid"]
          },
          {
            "name": "star2-right",
            "path": [[38.72, 18.25], [42.05, 18.16], [41, 15], [42.05, 11.84], [38.72, 11.75], [32.5, 9.37]],
            "rate": 1,
            "start": 1,
            "end": 4,
            "life": 1,
            "shapes": ["star-mid"]
          },
          {
            "name": "star2-left",
            "path": [[9.28, 11.75], [5.95, 11.84], [7, 15], [5.95, 18.16], [9.28, 18.25], [15.5, 20.63]],
            "rate": 1,
            "start": 7,
            "end": 10,
            "life": 1,
            "shapes": ["star-mid"]
          },
          {
            "name": "star3-left",
            "path": [[9.28, 11.75], [5.95, 11.84], [7, 15], [5.95, 18.16], [9.28, 18.25], [15.5, 20.63]],
            "rate": 1,
            "start": 3,
            "end": 6,
            "life": 1,
            "shapes": ["star-mid"]
          },
          {
            "name": "star3-right",
            "path": [[38.72, 18.25], [42.05, 18.16], [41, 15], [42.05, 11.84], [38.72, 11.75], [32.5, 9.37]],
            "rate": 1,
            "start": 9,
            "end": 12,
            "life": 1,
            "shapes": ["star-mid"]
          },
          {
            "name": "star1-front",
            "path": [[15.5, 20.63], [24, 21.5], [32.5, 20.63], [36.57, 21.94], [38.72, 18.25]],
            "rate": 1,
            "start": 2,
            "end": 5,
            "life": 1,
            "shapes": ["star-big"]
          },
          {
            "name": "star2-front-first",
            "path": [[32.5, 20.63], [38.72, 18.25]],
            "rate": 1,
            "start": 0,
            "end": 1,
            "life": 1,
            "shapes": ["star-big"]
          },
          {
            "name": "star2-front-last",
            "path": [[15.5, 20.63], [24, 21.5], [32.5, 20.63]],
            "rate": 1,
            "start": 10,
            "end": 12,
            "life": 1,
            "shapes": ["star-big"]
          },
          {
            "name": "star3-front",
            "path": [[15.5, 20.63], [24, 21.5], [32.5, 20.63], [36.57, 21.94], [38.72, 18.25]],
            "rate": 1,
            "start": 6,
            "end": 9,
            "life": 1,
            "shapes": ["star-big"]
          },
          {
            "name": "twinkle-back",
            "path": [[30.5, 7.37], [24, 3.63], [17.5, 7.37], [24, 3.63], [30.5, 7.37]],
            "rate": [1, 0, 1, 0],
            "start": 0,
            "end": 4,
            "life": 2,
            "shapes": [["glint-9", "glint-3"]]
          },
          {
            "name": "twinkle-front",
            "path": [
              [29.5, 17.63],
              [25.96, 3.05],
              [38, 12],
              [24, 6.61],
              [10, 12],
              [22.04, 3.05],
              [18.5, 17.63],
              [24, 3.67],
              [29.5, 17.63]
            ],
            "rate": [1, 0, 1, 0, 1, 0, 1, 0],
            "start": 4,
            "end": 12,
            "life": 2,
            "shapes": [["glint-11", "glint-5"]]
          }
        ]
      }
    }
  },
  'ground-slam': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "ground-slam",
    "width": 96,
    "height": 56,
    "palette": { "k": "#22141a", "r": "#4c3129", "d": "#7d5641", "m": "#b0865f", "l": "#dcbd8f", "w": "#fffbea" },
    "symbols": {
      "rock-big-0": [
        "..kkkkkk...",
        ".kllllddk..",
        ".klllddddk.",
        ".klldrddddk",
        "klldrrrrrrk",
        "kdddrrrrrrk",
        ".kddrrrrrk.",
        "..kdrrrrrk.",
        "...kkkkkk.."
      ],
      "rock-big-45": [
        ".....kk...",
        "...kkldk..",
        ".kklllddk.",
        "kmmllldddk",
        "kmmmmdrrrk",
        ".kmmddrrrk",
        ".kddddrrrk",
        ".kddddrrrk",
        "..kdddrrrk",
        "...kkdrkk.",
        ".....kk..."
      ],
      "rock-big-90": [
        "...kk....",
        "..klmkkk.",
        ".kllmmmmk",
        "kllllmmrk",
        "kmmmmlrrk",
        "kmmmmdrrk",
        "kmmmdrrrk",
        "kmmddrrrk",
        "kmdddrrk.",
        ".kkddrk..",
        "...kkk..."
      ],
      "rock-big-135": [
        "......kk...",
        "...kkkllk..",
        "..klllllk..",
        ".klllllddk.",
        ".klllllddk.",
        "klllllldddk",
        "kmmmmmrrrrk",
        ".kmmmrrrrk.",
        ".kmrrrrrk..",
        "..kkkkkk..."
      ],
      "rock-big-180": [
        "..kkkkkk...",
        ".kllllldk..",
        ".klllllddk.",
        "klllllldddk",
        "klllllldrrk",
        "kddddldrrk.",
        ".kddddrrrk.",
        "..kddrrrrk.",
        "...kkkkkk.."
      ],
      "rock-big-225": [
        "...kk.....",
        ".kkldkk...",
        "kllldddk..",
        "kmllddddk.",
        "kmllddddk.",
        "kmmlddrrk.",
        "kmmmdrrrrk",
        "kdddrrrrrk",
        ".kddrrrkk.",
        "..kdrkk...",
        "...kk....."
      ],
      "rock-big-270": [
        "...kkk...",
        "..klmmkk.",
        ".kllmmmdk",
        "klllmmddk",
        "klllmdddk",
        "kmlmddddk",
        "kmmrddddk",
        "kmrrrrrrk",
        "krrrrrrk.",
        ".kkkrrk..",
        "....kk..."
      ],
      "rock-big-315": [
        "...kkkkkk..",
        "..klmmmmdk.",
        ".kllmmdddk.",
        "klllmdddddk",
        "kdddrrrrrrk",
        ".kddrrrrrk.",
        ".kddrrrrrk.",
        "..krrrrrk..",
        "..krrkkk...",
        "...kk......"
      ],
      "rock-0": [
        "...kk....",
        "..kmmkk..",
        ".kllmmmk.",
        ".kllmrrrk",
        "klddrrrrk",
        "kddrrrrrk",
        ".kdrrrrrk",
        "..kkkkkk."
      ],
      "rock-45": [
        "..kkkkk..",
        ".klllddk.",
        "kmmmmddk.",
        "kmmddrddk",
        "kddddrrrk",
        ".kkddrrk.",
        "...kdrk..",
        "....kk..."
      ],
      "rock-90": [
        "..kk....",
        ".kldkk..",
        "klllddk.",
        "kmmlddrk",
        "kmmmrrrk",
        "kmmrrrk.",
        "kmrrrrk.",
        "krrrrk..",
        ".kkkk..."
      ],
      "rock-135": [
        "...kkk..",
        "..klmmk.",
        "..klmmrk",
        ".klllmrk",
        "kllllmrk",
        "kddddrrk",
        ".kddrrrk",
        "..kdrkk.",
        "...kk..."
      ],
      "rock-180": [
        ".kkkkkk..",
        "kmlllldk.",
        "kmmlllddk",
        "kmmmlddrk",
        "kmmmrrrk.",
        ".krrrrrk.",
        "..kkrrk..",
        "....kk..."
      ],
      "rock-225": [
        "...kk....",
        "..klmk...",
        ".kllmmkk.",
        "klllmmmmk",
        "kddlmmrrk",
        ".kddrrrrk",
        ".kddrrrk.",
        "..kkkkk.."
      ],
      "rock-270": [
        "...kkkk.",
        "..kmmmmk",
        ".klmmmdk",
        ".klmmddk",
        "kllldddk",
        "klddrddk",
        ".kddrrrk",
        "..kkdrk.",
        "....kk.."
      ],
      "rock-315": [
        "...kk...",
        ".kkldk..",
        "klllddk.",
        "kllddddk",
        "kmrrrrrk",
        "kmrrrrk.",
        "kmrrrk..",
        ".krrrk..",
        "..kkk..."
      ],
      "rock-small-0": [
        "..kkk..",
        ".klldk.",
        "kllddk.",
        "kddrrdk",
        ".kdrrrk",
        "..kdrk.",
        "...kk.."
      ],
      "rock-small-45": [
        ".kkk..",
        "kmmmk.",
        "kmmrrk",
        "kmrrrk",
        "kmrrrk",
        "krrrk.",
        ".kkk.."
      ],
      "rock-small-90": [
        "...kk..",
        "..kldk.",
        ".kllddk",
        "klddrdk",
        "kdddrrk",
        ".kdrkk.",
        "..kk..."
      ],
      "rock-small-135": [
        ".kkkkk.",
        "kmmmmrk",
        "kmmmrrk",
        "kmmrrrk",
        ".krrrk.",
        "..kkk.."
      ],
      "rock-small-180": [
        "..kk...",
        ".kldk..",
        "kllldk.",
        "kdllddk",
        ".kddrrk",
        ".kdrrk.",
        "..kkk.."
      ],
      "rock-small-225": [
        "..kkk.",
        ".kmmmk",
        "kmmmrk",
        "kmmmrk",
        "kmmrrk",
        ".krrrk",
        "..kkk."
      ],
      "rock-small-270": [
        "...kk..",
        ".kkldk.",
        "klldddk",
        "kdlddrk",
        "kddrrk.",
        ".kdrk..",
        "..kk..."
      ],
      "rock-small-315": [
        "..kkk..",
        ".kmmmk.",
        "kmmmrrk",
        "kmmrrrk",
        "kmrrrrk",
        ".kkkkk."
      ],
      "crack-left-1": [
        "............................ddd......",
        "..........................ddrrrdd..dd",
        "........................ddrrkkkrrddrr",
        "......................ddrrkkkkkkkrrkk",
        "......................rrkkkkkkkkkkkkk",
        "......................kkkkkklllkkkkkk",
        "......................kkllll...llkkll",
        "......................ll.........ll..",
        ".....................................",
        ".....................................",
        ".....................................",
        "....................................."
      ],
      "crack-left-2": [
        "............................ddd......",
        "..........................ddrrrdd..dd",
        "..................dddd..ddrrkkkrrddrr",
        "...............dddrrrrddrrkkkkkkkrrkk",
        "...............rrrkkkkrrkkkkkkkkkkkkk",
        ".........d...ddkkkkkkkkkkkkklllkkkkkk",
        ".........rdddrrkkklllkkkllll...llkkll",
        ".........krrrkklll..rkll.........ll..",
        ".........lkkkll...krkl...............",
        "..........lll...kklkl................",
        "................ll.l.................",
        "....................................."
      ],
      "crack-left-3": [
        "............................ddd......",
        "..........................ddrrrdd..dd",
        "..................dddd..ddrrkkkrrddrr",
        "...............dddrrrrddrrkkkkkkkrrkk",
        "...............rrrkkkkrrkkkkkkkkkkkkk",
        ".......ddd...ddkkkkkkkkkkkkklllkkkkkk",
        "dddddddrrrdddrrkkklllkkkllll...llkkll",
        "kkkkkrrkkkrrrkklll..rkll.........ll..",
        "lllllkklllkkkll...krkl...............",
        ".....ll...lll...kklkl................",
        "................ll.l.................",
        "....................................."
      ],
      "crack-left-4": [
        "............................ddd......",
        "..........................ddrrrdd..dd",
        "..........................rrkkkrrddrr",
        "..................dddd..ddkkkkkkkrrkk",
        "...............dddrrrrddrrkklllkkkkkk",
        "........dd...ddrrrkkkkrrkkll...llkkll",
        "........kkdddkkkkklllkkkll.......ll..",
        "........llkkklllll..klll.............",
        "..........lll.....kkl................",
        "................kkll.................",
        "................ll...................",
        "....................................."
      ],
      "crack-left-5": [
        "............................ddd......",
        "..........................ddrrrdd..dd",
        "..........................rrkkkrrddrr",
        "..................dddd..ddkkkkkkkrrkk",
        "..................rrrrddrrkklllkkkkkk",
        "..................kkkkrrkkll...llkkll",
        "..................llllkkll.......ll..",
        "......................ll.............",
        ".....................................",
        ".....................................",
        ".....................................",
        "....................................."
      ],
      "crack-right-1": [
        ".....................................",
        "..ddd................................",
        "ddrrrd..ddd..........................",
        "rrkkkrddrrrdd........................",
        "kkkkkkrrkkkrrdd......................",
        "kkkkkkkkkkkkkrr......................",
        "kklllkkkkkkkkkk......................",
        "ll...lkklllllkk......................",
        "......ll.....ll......................",
        ".....................................",
        "....................................."
      ],
      "crack-right-2": [
        ".....................................",
        "..ddd................................",
        "ddrrrd..ddd..........rkkk............",
        "rrkkkrddrrrdd...ddd.rklll............",
        "kkkkkkrrkkkrrdddrrrrkl...............",
        "kkkkkkkkkkkkkrrrkkkkl................",
        "kklllkkkkkkkkkkkkkkkrdddddd..........",
        "ll...lkklllllkkklllkkrrrrrrd.........",
        "......ll.....lll...lkkkkkkkr.........",
        "....................lllllllk.........",
        "...........................l........."
      ],
      "crack-right-3": [
        ".....................................",
        "..ddd................................",
        "ddrrrd..ddd..........rkkk............",
        "rrkkkrddrrrdd...ddd.rklll............",
        "kkkkkkrrkkkrrdddrrrrkl...............",
        "kkkkkkkkkkkkkrrrkkkkl................",
        "kklllkkkkkkkkkkkkkkkrdddddd....dddd..",
        "ll...lkklllllkkklllkkrrrrrrddddrrrkdd",
        "......ll.....lll...lkkkkkkkrrrrkkklkk",
        "....................lllllllkkkklll.ll",
        "...........................llll......"
      ],
      "crack-right-4": [
        ".....................................",
        "..ddd................................",
        "ddrrrd..ddd..........kkkk............",
        "rrkkkrddrrr.........kllll............",
        "kkkkkkrrkkkdd...dddkl................",
        "kklllkkkkkkrrdddrrrl.................",
        "ll...lkklllkkrrrkkkrddddddd..........",
        "......ll...llkkklllkrkkkkkkdd........",
        ".............lll...lkllllllkk........",
        "....................l......ll........",
        "....................................."
      ],
      "crack-right-5": [
        ".....................................",
        "..ddd................................",
        "ddrrrd..ddd..........................",
        "rrkkkrddrrr..........................",
        "kkkkkkrrkkkdd...ddd..................",
        "kklllkkkkkkrrdddrrr..................",
        "ll...lkklllkkrrrkkk..................",
        "......ll...llkkklll..................",
        ".............lll.....................",
        ".....................................",
        "....................................."
      ]
    },
    "effects": {
      "ground-slam": {
        "frames": 15,
        "duration": [40, 40, 50, 60, 65, 70, 75, 80, 85, 90, 95, 100, 110, 120, 120],
        "seed": 7,
        "looks": {
          "dust": {
            "colors": ["m", "l"],
            "thresholds": [0.15, 0.4],
            "lit": { "colors": ["w"], "thresholds": [0.55] },
            "shade": { "colors": ["d"], "thresholds": [0.5] },
            "reach": 2,
            "outline": "k",
            "front": true
          },
          "flash": {
            "colors": ["l", "w"],
            "thresholds": [0.15, 0.4],
            "shade": { "colors": ["m"], "thresholds": [0.6] },
            "reach": 2,
            "outline": "d",
            "front": true
          }
        },
        "cleanup": { "corners": true, "strays": true },
        "layers": [
          {
            "kind": "burst",
            "look": "dust",
            "at": [48, 45],
            "frames": [1, 8],
            "ease": "linear",
            "drift": [[0, 0], [0, -2], [0, -5], [0, -7]],
            "radius": [10, 11.5, 9.5, 7, 5, 3.5],
            "power": [1, 1, 0.95, 0.85, 0.7, 0.6],
            "squash": [[1.8, 0.8], [1.1, 1]],
            "noise": 0.2,
            "scale": 4,
            "floor": 47
          },
          {
            "kind": "burst",
            "look": "dust",
            "at": [45, 44],
            "frames": [2, 14],
            "ease": "linear",
            "curve": true,
            "drift": [
              [0, 0],
              [-16.86, -1.19],
              [-24.62, -1.74],
              [-28.18, -1.99],
              [-29.81, -2.1],
              [-30.56, -2.16],
              [-30.91, -2.18],
              [-31.07, -2.19]
            ],
            "radius": [4, 8.4, 10, 10.2, 9.6, 8.2, 6.4, 4.6],
            "power": [1, 1, 1, 1, 0.9, 0.75, 0.6, 0.5],
            "noise": 0.2,
            "scale": 4,
            "floor": 47
          },
          {
            "kind": "burst",
            "look": "dust",
            "at": [45.5, 44],
            "frames": [2, 12],
            "ease": "linear",
            "curve": true,
            "drift": [
              [0, 0],
              [-11.07, -0.95],
              [-16.16, -1.39],
              [-18.49, -1.59],
              [-19.56, -1.68],
              [-20.06, -1.73],
              [-20.29, -1.74],
              [-20.39, -1.75]
            ],
            "radius": [3.6, 7, 8.2, 8.2, 7.4, 6, 4.6, 3.4],
            "power": [1, 1, 1, 1, 0.9, 0.75, 0.6, 0.5],
            "noise": 0.2,
            "scale": 4,
            "floor": 47
          },
          {
            "kind": "burst",
            "look": "dust",
            "at": [37, 42],
            "frames": [3, 11],
            "ease": "linear",
            "curve": true,
            "drift": [
              [0, 0],
              [-4.16, -1.34],
              [-6.21, -2.38],
              [-7.25, -3.25],
              [-7.75, -4.03],
              [-8, -4.77],
              [-8.13, -5.49],
              [-8.19, -6.19]
            ],
            "radius": [2.8, 4.6, 5.4, 5.4, 5, 4.2, 3.4, 2.8],
            "power": [1, 1, 1, 1, 0.9, 0.75, 0.6, 0.5],
            "noise": 0.2,
            "scale": 4,
            "floor": 47
          },
          {
            "kind": "burst",
            "look": "dust",
            "at": [51, 44],
            "frames": [2, 14],
            "ease": "linear",
            "curve": true,
            "drift": [
              [0, 0],
              [16.86, -1.19],
              [24.62, -1.74],
              [28.18, -1.99],
              [29.81, -2.1],
              [30.56, -2.16],
              [30.91, -2.18],
              [31.07, -2.19]
            ],
            "radius": [4, 8.4, 10, 10.2, 9.6, 8.2, 6.4, 4.6],
            "power": [1, 1, 1, 1, 0.9, 0.75, 0.6, 0.5],
            "noise": 0.2,
            "scale": 4,
            "floor": 47
          },
          {
            "kind": "burst",
            "look": "dust",
            "at": [50.5, 44],
            "frames": [2, 12],
            "ease": "linear",
            "curve": true,
            "drift": [
              [0, 0],
              [11.07, -0.95],
              [16.16, -1.39],
              [18.49, -1.59],
              [19.56, -1.68],
              [20.06, -1.73],
              [20.29, -1.74],
              [20.39, -1.75]
            ],
            "radius": [3.6, 7, 8.2, 8.2, 7.4, 6, 4.6, 3.4],
            "power": [1, 1, 1, 1, 0.9, 0.75, 0.6, 0.5],
            "noise": 0.2,
            "scale": 4,
            "floor": 47
          },
          {
            "kind": "burst",
            "look": "dust",
            "at": [59, 42],
            "frames": [3, 11],
            "ease": "linear",
            "curve": true,
            "drift": [
              [0, 0],
              [4.16, -1.34],
              [6.21, -2.38],
              [7.25, -3.25],
              [7.75, -4.03],
              [8, -4.77],
              [8.13, -5.49],
              [8.19, -6.19]
            ],
            "radius": [2.8, 4.6, 5.4, 5.4, 5, 4.2, 3.4, 2.8],
            "power": [1, 1, 1, 1, 0.9, 0.75, 0.6, 0.5],
            "noise": 0.2,
            "scale": 4,
            "floor": 47
          },
          {
            "kind": "burst",
            "look": "flash",
            "at": [48, 46],
            "frames": [0, 3],
            "ease": "linear",
            "radius": [12, 11, 6],
            "power": [1.6, 1.2, 0.7],
            "squash": [1.4, 1],
            "noise": 0.15,
            "floor": 47
          },
          {
            "kind": "star",
            "look": "flash",
            "at": [48, 43],
            "frames": [0, 3],
            "points": 8,
            "ratio": 0.45,
            "radius": [28, 22, 12],
            "width": [5, 4, 2],
            "core": [7, 5, 2],
            "power": [1.5, 1.3, 0.8],
            "floor": 47,
            "cue": "impact"
          }
        ],
        "emitters": [
          {
            "name": "crack-left",
            "at": [29, 50],
            "burst": 1,
            "start": 1,
            "life": 12,
            "play": "life",
            "shapes": [
              [
                "crack-left-1",
                "crack-left-2",
                "crack-left-3",
                "crack-left-3",
                "crack-left-3",
                "crack-left-3",
                "crack-left-3",
                "crack-left-3",
                "crack-left-3",
                "crack-left-4",
                "crack-left-4",
                "crack-left-5"
              ]
            ]
          },
          {
            "name": "crack-right",
            "at": [67, 48],
            "burst": 1,
            "start": 1,
            "life": 12,
            "play": "life",
            "shapes": [
              [
                "crack-right-1",
                "crack-right-2",
                "crack-right-3",
                "crack-right-3",
                "crack-right-3",
                "crack-right-3",
                "crack-right-3",
                "crack-right-3",
                "crack-right-3",
                "crack-right-4",
                "crack-right-4",
                "crack-right-5"
              ]
            ]
          },
          {
            "name": "rocks-big",
            "at": [48, 42],
            "ring": { "radius": 7, "arc": [252, 288], "even": true, "outward": true, "squash": [1.3, 0.7] },
            "burst": 2,
            "start": 1,
            "angle": [-5, 5],
            "speed": [11, 11.5],
            "gravity": [0, 2.2],
            "drag": 0.06,
            "floor": 41,
            "bounce": 0.3,
            "rest": true,
            "life": 10,
            "play": "loop",
            "shapes": [
              [
                "rock-big-0",
                "rock-big-45",
                "rock-big-90",
                "rock-big-135",
                "rock-big-180",
                "rock-big-225",
                "rock-big-270",
                "rock-big-315"
              ],
              [
                "rock-big-0",
                "rock-big-315",
                "rock-big-270",
                "rock-big-225",
                "rock-big-180",
                "rock-big-135",
                "rock-big-90",
                "rock-big-45"
              ]
            ]
          },
          {
            "name": "rocks",
            "at": [48, 42],
            "ring": { "radius": 7, "arc": [234, 306], "even": true, "outward": true, "squash": [1.3, 0.7] },
            "burst": 2,
            "start": 1,
            "angle": [-5, 5],
            "speed": [7.2, 7.6],
            "gravity": [0, 1.7],
            "drag": 0.06,
            "floor": 42,
            "bounce": 0.3,
            "rest": true,
            "life": 10,
            "play": "loop",
            "shapes": [
              ["rock-0", "rock-45", "rock-90", "rock-135", "rock-180", "rock-225", "rock-270", "rock-315"],
              ["rock-0", "rock-315", "rock-270", "rock-225", "rock-180", "rock-135", "rock-90", "rock-45"]
            ]
          },
          {
            "name": "rocks-small",
            "at": [48, 42],
            "ring": { "radius": 7, "arc": [222, 318], "even": true, "outward": true, "squash": [1.3, 0.7] },
            "burst": 2,
            "start": 1,
            "angle": [-5, 5],
            "speed": [6, 7],
            "gravity": [0, 2],
            "drag": 0.06,
            "floor": 43,
            "bounce": 0.3,
            "rest": true,
            "life": 9,
            "play": "loop",
            "shapes": [
              [
                "rock-small-0",
                "rock-small-45",
                "rock-small-90",
                "rock-small-135",
                "rock-small-180",
                "rock-small-225",
                "rock-small-270",
                "rock-small-315"
              ],
              [
                "rock-small-0",
                "rock-small-315",
                "rock-small-270",
                "rock-small-225",
                "rock-small-180",
                "rock-small-135",
                "rock-small-90",
                "rock-small-45"
              ]
            ]
          },
          {
            "name": "rocks-big-puff",
            "from": "rocks-big",
            "when": "death",
            "burst": 1,
            "life": 3,
            "blob": { "look": "dust", "radius": [5.5, 5, 4], "power": [1.3, 1, 0.7] }
          },
          {
            "name": "rocks-puff",
            "from": "rocks",
            "when": "death",
            "burst": 1,
            "life": 3,
            "blob": { "look": "dust", "radius": [4.6, 4.2, 3.4], "power": [1.3, 1, 0.7] }
          },
          {
            "name": "rocks-small-puff",
            "from": "rocks-small",
            "when": "death",
            "burst": 1,
            "life": 3,
            "blob": { "look": "dust", "radius": [4, 3.4, 2.8], "power": [1.3, 1, 0.7] }
          }
        ]
      }
    }
  },
  'rain-splash': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "rain-splash",
    "width": 64,
    "height": 32,
    "palette": { "o": "#121436", "d": "#1f3878", "e": "#2b66ad", "m": "#3fa6d6", "b": "#94e6ee", "h": "#f2fffb" },
    "symbols": {
      "drop-big": [
        "..o..",
        ".obo.",
        ".obo.",
        ".oho.",
        ".oho.",
        "ohhbo",
        "ohbmo",
        "ohbmo",
        "obmeo",
        ".oeo.",
        "..o.."
      ],
      "drop-mid": [
        "..o..",
        ".obo.",
        ".oho.",
        ".oho.",
        "ohbmo",
        "obmeo",
        ".oeo.",
        "..o.."
      ],
      "drop-small": [
        ".o.",
        "obo",
        "oho",
        "oho",
        "obo",
        "oeo",
        ".o."
      ],
      "crown-big": [
        ".o.......o.",
        "ohbo...obmo",
        "ohbo...obmo",
        ".ohbo.obmo.",
        ".ohbbobbmo.",
        "ohbbbhbbmmo",
        "oebbbbbmmeo",
        "oeemmmmmeeo",
        ".ooeeeeeoo.",
        "...ooooo...",
        "...........",
        "...........",
        "...........",
        "...........",
        "...........",
        "...........",
        "...........",
        "...........",
        "..........."
      ],
      "crown-big-low": [
        "...........",
        "...........",
        "...........",
        ".o.......o.",
        "ohbo...obmo",
        ".ohbooobmo.",
        "oebbhhhbmeo",
        "oeembbbmeeo",
        ".ooeeeeeoo.",
        "...ooooo...",
        "...........",
        "...........",
        "...........",
        "...........",
        "...........",
        "...........",
        "...........",
        "...........",
        "..........."
      ],
      "crown-mid": [
        ".o.....o.",
        "ohbo.obmo",
        ".ohbobmo.",
        ".ohbhbmo.",
        "ohbbbbmmo",
        "oebbbbmeo",
        ".ooeeeoo.",
        "...ooo...",
        ".........",
        ".........",
        ".........",
        ".........",
        ".........",
        ".........",
        "........."
      ],
      "crown-mid-low": [
        ".........",
        ".........",
        ".o.....o.",
        "ohbo.obmo",
        "oebbhbbeo",
        "oeembmmeo",
        ".ooeeeoo.",
        "...ooo...",
        ".........",
        ".........",
        ".........",
        ".........",
        ".........",
        ".........",
        "........."
      ],
      "crown-small": [
        "h.....h",
        "bo...ob",
        "ohb.bmo",
        ".obhbo.",
        "oebbbeo",
        ".oeeeo.",
        "..ooo..",
        ".......",
        ".......",
        ".......",
        ".......",
        ".......",
        "......."
      ],
      "droplet": [
        "..o..",
        ".oho.",
        "ohbmo",
        "obmeo",
        ".ooo."
      ],
      "droplet-big": [
        "..oo..",
        ".ohbo.",
        "ohbbmo",
        "obbmeo",
        ".omeo.",
        "..oo.."
      ],
      "none": ["."],
      "ripple-mid-0": [
        "....ooooo....",
        "..oohhhhboo..",
        ".ohhbooobbbo.",
        "obboo...ooeeo",
        ".oeeeoooeeeo.",
        "..ooeeeeeoo..",
        "....ooooo...."
      ],
      "ripple-mid-1": [
        ".................",
        "....ooooooooo....",
        "..oohhhhhhhbboo..",
        ".ohhbbooooobbbbo.",
        "obbooo.....oooeeo",
        ".oeeeeoooooeeeeo.",
        "..ooeeeeeeeeeoo..",
        "....ooooooooo....",
        "................."
      ],
      "ripple-mid-2": [
        "......ooooooo......",
        "...ooobbbbbbbooo...",
        ".oobbbbbbbbbbmmmoo.",
        "obbbooooooooooommmo",
        "obbo...........oeeo",
        "oeeeoooooooooooeeeo",
        ".ooeeeeeeeeeeeeeoo.",
        "...oooeeeeeeeooo...",
        "......ooooooo......"
      ],
      "ripple-mid-3": [
        ".....................",
        ".....ddddddddddd.....",
        "...ddbbbbbmmmmmmdd...",
        ".ddbbmmmmmdmmmmmmmdd.",
        "dbbmdddddd.ddddddmmmd",
        "dmmd.............deed",
        "deeedddddd.ddddddeeed",
        ".ddeeeeeeedeeeeeeedd.",
        "...ddeeeeeeeeeeedd...",
        ".....ddddddddddd.....",
        "....................."
      ],
      "ripple-mid-4": [
        ".......................",
        ".......................",
        "......eeeeeeeeeee......",
        "...eeeeee.....eeeeee...",
        "..ee...............ee..",
        ".ee.................ee.",
        "..ee...............ee..",
        "...eeeeee.....eeeeee...",
        "......eeeeeeeeeee......",
        ".......................",
        "......................."
      ],
      "ripple-small-0": [
        "....ooo....",
        "..oohhhoo..",
        ".ohhooobbo.",
        "obbo...oeeo",
        ".oeeoooeeo.",
        "..ooeeeoo..",
        "....ooo...."
      ],
      "ripple-small-1": [
        "...............",
        "...ooooooooo...",
        ".oohhhhhhhbboo.",
        "ohhbbbooobbbbbo",
        "obbooo...oooeeo",
        "oeeeeeoooeeeeeo",
        ".ooeeeeeeeeeoo.",
        "...ooooooooo...",
        "..............."
      ],
      "ripple-small-2": [
        ".......ooooo.......",
        "...oooobbbbboooo...",
        "..obbbbbbbbbbmmmo..",
        ".obbbooooooooommmo.",
        "obboo.........ooeeo",
        ".oeeeoooooooooeeeo.",
        "..oeeeeeeeeeeeeeo..",
        "...ooooeeeeeoooo...",
        ".......ooooo......."
      ],
      "ripple-small-3": [
        "......ddddddddd......",
        "...dddbbbbmmmmmddd...",
        "..dbbbmmmmmmmmmmmmd..",
        ".dbmmdddddddddddmmmd.",
        "dmmdd...........ddeed",
        ".deeedddddddddddeeed.",
        "..deeeeeeeeeeeeeeed..",
        "...dddeeeeeeeeeddd...",
        "......ddddddddd......"
      ],
      "ripple-small-4": [
        ".....................",
        "......eeeeeeeee......",
        "...eeeeeeeeeeeeeee...",
        ".eee.............eee.",
        ".ee...............ee.",
        ".eee.............eee.",
        "...eeeeeeeeeeeeeee...",
        "......eeeeeeeee......",
        "....................."
      ],
      "splash-jet-rise": [
        ".....ooo.....",
        "....ohbmo....",
        "....ohbmo....",
        ".....obo.....",
        "...ooobooo...",
        ".oohohbmoboo.",
        "ohhbohbmobbbo",
        "obbooebeooeeo",
        "oeeeeoooeeeeo",
        ".ooeeeeeeeoo.",
        "...ooooooo...",
        ".............",
        ".............",
        ".............",
        "............."
      ],
      "splash-jet-pinch": [
        "........ooo........",
        ".......ohbmo.......",
        ".......obmeo.......",
        "........ooo........",
        "...................",
        ".......ooooo.......",
        "...oooohobohoooo...",
        "..ohhhhbobobbbbbo..",
        ".ohbbooohbmooobbbo.",
        "obboo..oebeo..ooeeo",
        ".oeeeoooooooooeeeo.",
        "..oeeeeeeeeeeeeeo..",
        "...ooooeeeeeoooo...",
        ".......ooooo.......",
        "...................",
        "...................",
        "...................",
        "...................",
        "..................."
      ],
      "ripple-big-0": [
        ".......................",
        "......ooooooooooo......",
        "...ooohhhhhhhhhbbooo...",
        "..ohhhbbbooooobbbbbbo..",
        ".ohbooooo.....ooooobbo.",
        "obbo...............oeeo",
        ".oeeooooo.....oooooeeo.",
        "..oeeeeeeoooooeeeeeeo..",
        "...oooeeeeeeeeeeeooo...",
        "......ooooooooooo......",
        "......................."
      ],
      "ripple-big-1": [
        "............o............",
        ".....ooooooobooooooo.....",
        "...oobbbbbbbbbbbbbmmoo...",
        "..obbbbbooooooooobmmmmo..",
        ".obboooo.........oooommo.",
        "obbo.................oeeo",
        ".oeeoooo.........ooooeeo.",
        "..oeeeeeoooooooooeeeeeo..",
        "...ooeeeeeeeeeeeeeeeoo...",
        ".....oooooooeooooooo.....",
        "............o............"
      ],
      "ripple-big-2": [
        ".........ddddddddd.........",
        ".....ddddbbbbmmmmmdddd.....",
        "...ddbbbbmmmmmmmmmmmmmdd...",
        "..dbbmmdddddddddddddmmmmd..",
        ".dbmddd.............dddmmd.",
        "dmmd...................deed",
        ".deeddd.............dddeed.",
        "..deeeedddddddddddddeeeed..",
        "...ddeeeeeeeeeeeeeeeeedd...",
        ".....ddddeeeeeeeeedddd.....",
        ".........ddddddddd........."
      ],
      "ripple-big-3": [
        "...........................",
        "........eeeeeeeeeee........",
        "....eeeeeeeeeeeeeeeeeee....",
        "..eeee...............eeee..",
        ".eee...................eee.",
        ".ee.....................ee.",
        ".eee...................eee.",
        "..eeee...............eeee..",
        "....eeeeeeeeeeeeeeeeeee....",
        "........eeeeeeeeeee........",
        "..........................."
      ]
    },
    "effects": {
      "rain-splash": {
        "frames": 20,
        "duration": [60, 60, 70, 110, 100, 90, 90, 90, 80, 80, 80, 80, 70, 70, 70, 80, 70, 70, 70, 70],
        "loop": true,
        "seed": 11,
        "looks": {
          "puddle": { "colors": ["d", "e"], "thresholds": [0.08, 0.22], "outline": "o" },
          "puddle-shine": { "colors": ["m"], "thresholds": [0.1] },
          "puddle-glint": { "colors": ["b"], "thresholds": [0.4] }
        },
        "cleanup": { "corners": true, "strays": true },
        "layers": [
          { "kind": "burst", "look": "puddle", "at": [32, 22.5], "radius": 31, "squash": [1, 0.25], "noise": 0 },
          { "kind": "burst", "look": "puddle-shine", "at": [30, 23.6], "radius": 22, "squash": [1, 0.2], "noise": 0 },
          {
            "kind": "slash",
            "look": "puddle-glint",
            "at": [32, 22.5],
            "radius": 26.5,
            "width": 2.4,
            "arc": [196, 236],
            "squash": [1, 0.25]
          },
          { "kind": "beam", "look": "puddle-glint", "at": [40, 26], "to": [48, 26], "width": 1.2, "squash": [2, 1] }
        ],
        "emitters": [
          {
            "name": "drop-a",
            "at": [31, 6],
            "burst": 1,
            "start": 0,
            "angle": 90,
            "speed": 6.5,
            "life": 3,
            "shapes": ["drop-big"]
          },
          {
            "name": "splash-a",
            "from": "drop-a",
            "when": "death",
            "burst": 1,
            "at": [0, 5],
            "speed": 0,
            "life": 9,
            "play": "once",
            "shapes": [
              [
                "crown-mid",
                "crown-big",
                "crown-big-low",
                "splash-jet-rise",
                "splash-jet-pinch",
                "ripple-big-0",
                "ripple-big-1",
                "ripple-big-2",
                "ripple-big-3"
              ]
            ]
          },
          {
            "name": "spray-a",
            "from": "drop-a",
            "when": "death",
            "burst": 3,
            "at": [0, -3],
            "ring": { "radius": 5, "arc": [210, 330], "even": true, "outward": true },
            "angle": [-10, 10],
            "speed": [1.6, 1.8],
            "kick": [0, -0.6],
            "gravity": [0, 1],
            "rest": true,
            "ground": 8,
            "life": 6,
            "shapes": [["none", "none", "droplet-big", "droplet-big", "droplet-big", "droplet-big"]]
          },
          {
            "name": "drop-b",
            "at": [51, 4],
            "burst": 1,
            "start": 4,
            "angle": 90,
            "speed": 7.5,
            "life": 3,
            "shapes": ["drop-small"]
          },
          {
            "name": "splash-b",
            "from": "drop-b",
            "when": "death",
            "burst": 1,
            "at": [0, 3],
            "speed": 0,
            "life": 7,
            "play": "once",
            "shapes": [
              [
                "crown-small",
                "crown-small",
                "ripple-small-0",
                "ripple-small-1",
                "ripple-small-2",
                "ripple-small-3",
                "ripple-small-4"
              ]
            ]
          },
          {
            "name": "spray-b",
            "from": "drop-b",
            "when": "death",
            "burst": 2,
            "at": [0, -2],
            "ring": { "radius": 3, "arc": [210, 330], "even": true, "outward": true },
            "angle": [-10, 10],
            "speed": [1.3, 1.5],
            "kick": [0, -0.3],
            "gravity": [0, 1],
            "rest": true,
            "ground": 5,
            "life": 5,
            "shapes": [["none", "droplet", "droplet", "droplet", "droplet"]]
          },
          {
            "name": "drop-c",
            "at": [15, 5],
            "burst": 1,
            "start": 8,
            "angle": 90,
            "speed": 6.5,
            "life": 3,
            "shapes": ["drop-mid"]
          },
          {
            "name": "splash-c",
            "from": "drop-c",
            "when": "death",
            "burst": 1,
            "at": [0, 4],
            "speed": 0,
            "life": 8,
            "play": "once",
            "shapes": [
              [
                "crown-mid",
                "crown-mid",
                "crown-mid-low",
                "ripple-mid-0",
                "ripple-mid-1",
                "ripple-mid-2",
                "ripple-mid-3",
                "ripple-mid-4"
              ]
            ]
          },
          {
            "name": "spray-c",
            "from": "drop-c",
            "when": "death",
            "burst": 2,
            "at": [0, -2],
            "ring": { "radius": 4, "arc": [210, 330], "even": true, "outward": true },
            "angle": [-10, 10],
            "speed": [1.3, 1.5],
            "kick": [0, -0.3],
            "gravity": [0, 1],
            "rest": true,
            "ground": 6,
            "life": 5,
            "shapes": [["none", "droplet", "droplet", "droplet", "droplet"]]
          },
          {
            "name": "drop-d",
            "at": [40, 4],
            "burst": 1,
            "start": 12,
            "angle": 90,
            "speed": 6,
            "life": 3,
            "shapes": ["drop-small"]
          },
          {
            "name": "splash-d",
            "from": "drop-d",
            "when": "death",
            "burst": 1,
            "at": [0, 3],
            "speed": 0,
            "life": 7,
            "play": "once",
            "shapes": [
              [
                "crown-small",
                "crown-small",
                "ripple-small-0",
                "ripple-small-1",
                "ripple-small-2",
                "ripple-small-3",
                "ripple-small-4"
              ]
            ]
          },
          {
            "name": "spray-d",
            "from": "drop-d",
            "when": "death",
            "burst": 2,
            "at": [0, -2],
            "ring": { "radius": 3, "arc": [210, 330], "even": true, "outward": true },
            "angle": [-10, 10],
            "speed": [1.3, 1.5],
            "kick": [0, -0.3],
            "gravity": [0, 1],
            "rest": true,
            "ground": 5,
            "life": 5,
            "shapes": [["none", "droplet", "droplet", "droplet", "droplet"]]
          },
          {
            "name": "drop-e",
            "at": [24, 5],
            "burst": 1,
            "start": 16,
            "angle": 90,
            "speed": 5,
            "life": 3,
            "shapes": ["drop-mid"]
          },
          {
            "name": "splash-e",
            "from": "drop-e",
            "when": "death",
            "burst": 1,
            "at": [0, 4],
            "speed": 0,
            "life": 8,
            "play": "once",
            "shapes": [
              [
                "crown-mid",
                "crown-mid",
                "crown-mid-low",
                "ripple-mid-0",
                "ripple-mid-1",
                "ripple-mid-2",
                "ripple-mid-3",
                "ripple-mid-4"
              ]
            ]
          },
          {
            "name": "spray-e",
            "from": "drop-e",
            "when": "death",
            "burst": 2,
            "at": [0, -2],
            "ring": { "radius": 4, "arc": [210, 330], "even": true, "outward": true },
            "angle": [-10, 10],
            "speed": [1.3, 1.5],
            "kick": [0, -0.3],
            "gravity": [0, 1],
            "rest": true,
            "ground": 6,
            "life": 5,
            "shapes": [["none", "droplet", "droplet", "droplet", "droplet"]]
          }
        ]
      }
    }
  },
  'regen-aura': {
    "format": "pixelforge-fx",
    "version": 1,
    "name": "regen-aura",
    "width": 48,
    "height": 58,
    "anchor": [24, 46],
    "palette": { "k": "#0c2418", "d": "#1b5e36", "g": "#2f9d4a", "m": "#6ccf52", "l": "#c0f07c", "W": "#f4ffdc" },
    "symbols": {
      "plus-9": [
        "..kkkkk..",
        "..kWWlk..",
        "kkkWlmkkk",
        "kWWlllWlk",
        "kWlllllmk",
        "klmlllmgk",
        "kkkllmkkk",
        "..klmgk..",
        "..kkkkk.."
      ],
      "plus-8": [
        "..kkkk..",
        "..kWlk..",
        "kkkWmkkk",
        "kWWllWlk",
        "klmllmgk",
        "kkklmkkk",
        "..kmgk..",
        "..kkkk.."
      ],
      "plus-7": [
        "..kkk..",
        "..kWk..",
        "kkklkkk",
        "kWllmgk",
        "kkkmkkk",
        "..kgk..",
        "..kkk.."
      ],
      "plus-5": [
        "..k..",
        ".kWk.",
        "kWlmk",
        ".kmk.",
        "..k.."
      ],
      "plus-3": [
        ".l.",
        "lWm",
        ".m."
      ],
      "mote-3": [
        ".m.",
        "mlg",
        ".g."
      ],
      "mote-l": ["l"],
      "mote-m": ["m"]
    },
    "effects": {
      "regen-aura": {
        "frames": 16,
        "duration": [70, 70, 80, 90, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 90, 80],
        "loop": true,
        "seed": 5,
        "looks": {
          "ground-glow": { "colors": ["d", "g", "m", "l", "W"], "thresholds": [0.04, 0.27, 0.5, 0.74, 1.08], "hold": 0 }
        },
        "cleanup": { "corners": true, "strays": true },
        "layers": [
          {
            "kind": "burst",
            "look": "ground-glow",
            "at": [24, 46],
            "radius": [16.5, 20.5, 19.5, 18.5, 17.5, 17, 16.5, 16.5],
            "power": [1, 1.6, 1.3, 1.02, 1, 0.98, 0.98, 1],
            "noise": 0,
            "squash": [1, 0.4],
            "depth": "split"
          }
        ],
        "emitters": [
          {
            "name": "plus-left",
            "at": [8, 45],
            "area": [2, 1],
            "burst": 1,
            "start": 1,
            "angle": 270,
            "speed": [3.25, 3.35],
            "drag": 0.015,
            "life": [12, 12],
            "depth": "back",
            "play": "life",
            "shapes": [
              [
                "plus-3",
                "plus-8",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-8",
                "plus-7",
                "plus-5"
              ]
            ]
          },
          {
            "name": "plus-left-motes",
            "from": "plus-left",
            "when": "life",
            "at": [0, 6],
            "area": [5, 1],
            "rate": 0.4,
            "angle": 270,
            "speed": [0.4, 0.7],
            "life": [3, 3],
            "play": "life",
            "shapes": [["mote-3", "mote-l", "mote-m"], ["mote-l", "mote-l", "mote-m"]]
          },
          {
            "name": "plus-right",
            "at": [40, 45],
            "area": [2, 1],
            "burst": 1,
            "start": 2,
            "angle": 270,
            "speed": [3.25, 3.35],
            "drag": 0.015,
            "life": [12, 12],
            "depth": "front",
            "play": "life",
            "shapes": [
              [
                "plus-3",
                "plus-8",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-8",
                "plus-7",
                "plus-5"
              ]
            ]
          },
          {
            "name": "plus-right-motes",
            "from": "plus-right",
            "when": "life",
            "at": [0, 6],
            "area": [5, 1],
            "rate": 0.4,
            "angle": 270,
            "speed": [0.4, 0.7],
            "life": [3, 3],
            "play": "life",
            "shapes": [["mote-3", "mote-l", "mote-m"], ["mote-l", "mote-l", "mote-m"]]
          },
          {
            "name": "plus-near-right",
            "at": [35, 51],
            "area": [2, 1],
            "burst": 1,
            "start": 4,
            "angle": 270,
            "speed": [3.3, 3.4],
            "drag": 0.015,
            "life": [10, 10],
            "depth": "front",
            "play": "life",
            "shapes": [
              ["plus-3", "plus-7", "plus-7", "plus-7", "plus-7", "plus-7", "plus-7", "plus-7", "plus-5", "plus-5"]
            ]
          },
          {
            "name": "plus-far-left",
            "at": [19, 40],
            "area": [2, 1],
            "burst": 1,
            "start": 6,
            "angle": 270,
            "speed": [3.25, 3.35],
            "drag": 0.015,
            "life": [12, 12],
            "depth": "back",
            "play": "life",
            "shapes": [
              [
                "plus-3",
                "plus-8",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-8",
                "plus-7",
                "plus-5"
              ]
            ]
          },
          {
            "name": "plus-far-left-motes",
            "from": "plus-far-left",
            "when": "life",
            "at": [0, 6],
            "area": [5, 1],
            "rate": 0.4,
            "angle": 270,
            "speed": [0.4, 0.7],
            "life": [3, 3],
            "play": "life",
            "shapes": [["mote-3", "mote-l", "mote-m"], ["mote-l", "mote-l", "mote-m"]]
          },
          {
            "name": "plus-near-left",
            "at": [13, 51],
            "area": [2, 1],
            "burst": 1,
            "start": 9,
            "angle": 270,
            "speed": [3.3, 3.4],
            "drag": 0.015,
            "life": [10, 10],
            "depth": "front",
            "play": "life",
            "shapes": [
              ["plus-3", "plus-7", "plus-7", "plus-7", "plus-7", "plus-7", "plus-7", "plus-7", "plus-5", "plus-5"]
            ]
          },
          {
            "name": "plus-far-right",
            "at": [29, 40],
            "area": [2, 1],
            "burst": 1,
            "start": 11,
            "angle": 270,
            "speed": [3.25, 3.35],
            "drag": 0.015,
            "life": [12, 12],
            "depth": "back",
            "play": "life",
            "shapes": [
              [
                "plus-3",
                "plus-8",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-9",
                "plus-8",
                "plus-7",
                "plus-5"
              ]
            ]
          },
          {
            "name": "plus-far-right-motes",
            "from": "plus-far-right",
            "when": "life",
            "at": [0, 6],
            "area": [5, 1],
            "rate": 0.4,
            "angle": 270,
            "speed": [0.4, 0.7],
            "life": [3, 3],
            "play": "life",
            "shapes": [["mote-3", "mote-l", "mote-m"], ["mote-l", "mote-l", "mote-m"]]
          }
        ]
      }
    }
  },
  // Things that turn, sweep, fill and point, each drawn with sector layers: a cooldown wipe over a slot, a gauge with
  // a needle, a radar's sweep, a fan and a spotlight.
  'dials': {
    "format": "pixelforge-fx", "version": 1, "name": "dials", "width": 48, "height": 48,
    "palette": {"k": "#14161f", "s": "#4a5266", "m": "#7c869c", "l": "#b4bdd0", "w": "#eef2fa", "n": "#17406e", "b": "#2a7fd0", "c": "#5fd0ff", "1": "#b8741a", "2": "#f2b93b", "3": "#ffe58a", "W": "#fffbe0", "g": "#0f3d2a", "h": "#1b6b45", "e": "#39c07a", "f": "#b6ffcf", "r": "#e0483c", "q": "#12141cc8", "o": "#ffb52e80", "y": "#ffd95ab8", "Y": "#fff3b0e6"},
    "symbols": {
      "tw-5": ["..3..", "..3..", "33W33", "..3..", "..3.."],
      "tw-3": [".3.", "3W3", ".3."],
      "tw-1": ["3"]
    },
    "effects": {
      "cooldown": {
        "frames": 20, "duration": [70, 70, 70, 70, 70, 70, 70, 70, 70, 70, 70, 70, 50, 50, 60, 70, 80, 90, 100, 110], "loop": false, "seed": 3, "cleanup": {"corners": true, "strays": true},
        "looks": {
          "shade": {"colors": ["q"], "thresholds": [0.3], "outline": "l"},
          "hand": {"colors": ["w"], "thresholds": [0.3]},
          "gold": {"colors": ["1", "2", "3", "W"], "thresholds": [0.12, 0.32, 0.58, 0.85]},
          "glint": {"colors": ["3", "W"], "thresholds": [0.25, 0.6]}
        },
        "layers": [
          {"kind": "sector", "look": "shade", "at": [23.5, 23.5], "radius": 30, "arc": [[-90, 270], 270], "box": [30, 30], "frames": [0, 13], "ease": "linear"},
          {"kind": "sector", "look": "hand", "at": [23.5, 23.5], "radius": 30, "arc": [[-91, 269], [-89, 271]], "width": 2, "box": [30, 30], "frames": [0, 13], "ease": "linear"},
          {"kind": "sector", "look": "gold", "at": [23.5, 23.5], "radius": 30, "arc": [0, 360], "box": [32, 32], "frames": [12, 15], "power": [1, 0.5]},
          {"kind": "ring", "look": "gold", "at": [23.5, 23.5], "radius": [13, 22], "width": [6, 2], "frames": [13, 19], "power": [1.1, 0.25], "ease": "out"},
          {"kind": "star", "look": "glint", "at": [23.5, 23.5], "radius": [9, 23], "points": 4, "width": [3.5, 1.5], "frames": [12, 16], "power": [1.3, 0.6]}
        ],
        "emitters": [
          {"at": [23.5, 23.5], "ring": {"radius": 13, "outward": true}, "burst": 7, "start": 13, "speed": [0.9, 1.6], "drag": 0.12, "life": [4, 5], "shapes": [["tw-5", "tw-5", "tw-3", "tw-3", "tw-1"]], "play": "once"}
        ]
      },
      "gauge": {
        "frames": 24, "duration": 70, "loop": true, "seed": 5, "cleanup": {"corners": true, "strays": true},
        "looks": {
          "low": {"colors": ["h", "e"], "thresholds": [0.3, 0.6], "outline": "k"},
          "mid": {"colors": ["1", "2"], "thresholds": [0.3, 0.6], "outline": "k"},
          "high": {"colors": ["r"], "thresholds": [0.3], "outline": "k", "lit": {"colors": ["3"], "thresholds": [0.6]}},
          "tick": {"colors": ["l"], "thresholds": [0.3]},
          "needle": {"colors": ["w"], "thresholds": [0.3], "outline": "k"},
          "hub": {"colors": ["s", "m", "l"], "thresholds": [0.2, 0.5, 0.8], "outline": "k"}
        },
        "layers": [
          {"kind": "sector", "look": "low", "at": [23.5, 33.5], "radius": 21, "inner": 15, "arc": [180, 270]},
          {"kind": "sector", "look": "mid", "at": [23.5, 33.5], "radius": 21, "inner": 15, "arc": [270, 322]},
          {"kind": "sector", "look": "high", "at": [23.5, 33.5], "radius": 21, "inner": 15, "arc": [322, 360]},
          {"kind": "sector", "look": "tick", "at": [23.5, 33.5], "radius": 13, "inner": 10, "arc": [179, 181], "width": 1.2, "repeat": 12, "floor": 34},
          {"kind": "sector", "look": "needle", "at": [23.5, 33.5], "radius": 19, "arc": [179, 181], "width": 2.4, "spin": [8, 60, 48, 120, 104, 168, 150, 8]},
          {"kind": "burst", "look": "hub", "at": [23.5, 33.5], "radius": 4.5, "noise": 0}
        ]
      },
      "radar": {
        "frames": 24, "duration": 70, "loop": true, "seed": 7, "cleanup": {"corners": true, "strays": true},
        "looks": {
          "screen": {"colors": ["g"], "thresholds": [0.05]},
          "grid": {"colors": ["h"], "thresholds": [0.3]},
          "sweep": {"colors": ["h", "e", "f"], "thresholds": [0.16, 0.5, 0.86]},
          "blip": {"colors": ["e", "f", "W"], "thresholds": [0.25, 0.5, 0.8]},
          "rim": {"colors": ["s", "m", "l"], "thresholds": [0.25, 0.5, 0.8], "outline": "k"}
        },
        "layers": [
          {"kind": "burst", "look": "screen", "at": [23.5, 23.5], "radius": 20.5, "noise": 0},
          {"kind": "ring", "look": "grid", "at": [23.5, 23.5], "radius": 10, "width": 1.2},
          {"kind": "sector", "look": "grid", "at": [23.5, 23.5], "radius": 20, "arc": [-1, 1], "width": 1, "repeat": 4},
          {"kind": "sector", "look": "sweep", "at": [23.5, 23.5], "radius": 20, "arc": [0, 80], "spin": 360, "tail": 1},
          {"kind": "burst", "look": "blip", "at": [33, 30], "radius": 2.6, "noise": 0, "power": [0.8, 0.45, 0.15, 0, 0, 0, 1.2, 0.8]},
          {"kind": "burst", "look": "blip", "at": [13, 15], "radius": 3.2, "noise": 0, "power": [0, 0, 0, 1.2, 0.7, 0.3, 0, 0]},
          {"kind": "ring", "look": "rim", "at": [23.5, 23.5], "radius": 21.5, "width": 3}
        ]
      },
      "fan": {
        "frames": 8, "duration": 60, "loop": true, "seed": 2, "cleanup": {"corners": true, "strays": true},
        "looks": {
          "air": {"colors": ["n", "b"], "thresholds": [0.25, 0.7]},
          "blade": {"colors": ["s", "m", "l"], "thresholds": [0.3, 0.625, 0.9], "outline": "k"},
          "frame": {"colors": ["s", "m", "l"], "thresholds": [0.25, 0.5, 0.8], "outline": "k"},
          "hub": {"colors": ["m", "l", "w"], "thresholds": [0.2, 0.5, 0.8], "outline": "k"}
        },
        "layers": [
          {"kind": "burst", "look": "air", "at": [23.5, 23.5], "radius": 19, "noise": 0, "power": [0.8, 1, 0.85, 1, 0.8]},
          {"kind": "sector", "look": "blade", "at": [23.5, 23.5], "radius": 18, "arc": [-21, 21], "repeat": 4, "spin": 90, "tail": 0.5},
          {"kind": "ring", "look": "frame", "at": [23.5, 23.5], "radius": 21, "width": 3.4},
          {"kind": "burst", "look": "hub", "at": [23.5, 23.5], "radius": 5, "noise": 0}
        ]
      },
      "spotlight": {
        "frames": 24, "duration": 70, "loop": true, "seed": 9, "cleanup": {"corners": true, "strays": true},
        "looks": {
          "cone": {"colors": ["o", "y"], "thresholds": [0.1, 0.5]},
          "pool": {"colors": ["2", "3", "W"], "thresholds": [0.2, 0.5, 0.8]},
          "lamp": {"colors": ["s", "m", "l"], "thresholds": [0.2, 0.5, 0.8], "outline": "k"},
          "lens": {"colors": ["3", "W"], "thresholds": [0.2, 0.6]}
        },
        "layers": [
          {"kind": "sector", "look": "cone", "at": [23.5, 6.5], "radius": 44, "arc": [75, 105], "spin": [-20, -10, 10, 20, 10, -10, -20], "fade": 0.35, "soft": 0.8, "floor": 40},
          {"kind": "burst", "look": "pool", "at": [23.5, 40], "radius": 10, "squash": [1, 0.34], "noise": 0, "drift": [[12.2, 0], [5.9, 0], [-5.9, 0], [-12.2, 0], [-5.9, 0], [5.9, 0], [12.2, 0]]},
          {"kind": "burst", "look": "lamp", "at": [23.5, 5.5], "radius": 5.5, "noise": 0},
          {"kind": "burst", "look": "lens", "at": [23.5, 7.5], "radius": 2.8, "noise": 0}
        ]
      }
    }
  }
};
