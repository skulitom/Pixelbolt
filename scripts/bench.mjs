// Speed and memory of compilers, simulations, rendering, delivery, editing and the CLI and MCP interfaces.
// Cases cover shipped inputs and their larger counterparts. Kept out of `node --test`; run it on an otherwise idle machine.
//
//   node scripts/bench.mjs                     time every case in this checkout
//   node scripts/bench.mjs --only fluid/,live  cases whose id starts with any of these
//   node scripts/bench.mjs --compare <root>    interleaved A/B: <root> (A, the base) against this checkout (B)
//   node scripts/bench.mjs --list              list the cases
//   node scripts/bench.mjs --budgets           only the cases with a speed budget, each median against its budget
// Options: --runs <n> timed runs per process (5, or 15 with --budgets; a slow case may name fewer), --warmup <n> untimed
// runs first (2, or 3 with --budgets; 0 also times cold caches such as craft.js's drawing cache), --rounds <n> processes
// per case and side (1, or 5 with --compare, the fewest that gives a verdict), --json <new file> to keep the report (an
// existing file is never overwritten).
//
// Speed budgets are the figure workflow's targets (docs/reports/figures-in-motion.md) and a few loose limits. The test
// suite once asserted them, and a busy CI runner failed it with nothing broken, so they live here: a median over its
// budget is reported (a warning annotation on GitHub Actions) but never changes the exit code. Before acting on one,
// re-run it with --only <case>, or against main with --compare.
//
// Each case runs in a fresh process, so its peak memory (the process's maximum resident set size, the median over its
// processes) is its own. For MCP, peakRssMB is the sum of the protocol and tool process peaks, an upper bound.
// The JSON also retains their separate peaks, a lower bound and the sampled combined peak. A process that only
// loads the modules gives the baseline. Inputs come from this checkout and
// code from the root being timed, so both sides of a comparison get the same inputs: the examples, the hero rig, and
// the waterfall recipe the render and export cases start from (compiled once, by this checkout, before any timing).
// --profiles <new directory> captures V8 CPU and sampled heap profiles in the case process.
// --root <root> uses the current driver against another checkout without modifying that checkout.
// Every case hashes all it returns, and a comparison says whether the outputs match: a speed-up must not change what
// the code makes. The exit code is 1 when a case fails or the outputs differ.
import { readFileSync, readdirSync, writeFileSync, appendFileSync, existsSync, statSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compilerCases, example } from './bench-sources.mjs';
import { interfaceCases } from './bench-interfaces.mjs';
import { operationCases } from './bench-operations.mjs';
import { workCases } from './bench-work.mjs';
import { resultHash } from './bench-hash.mjs';
import os from 'node:os';
import path from 'node:path';

const here = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
// A compiler's whole result: the recipe, its metadata (pose joints, fluid peaks, particle counts) and any warnings.
const compiledCase = (id, what, module, compiler, source) => ({
  id, what,
  setup: async (load) => ({ compile: (await load(module))[compiler], source: source() }),
  run: ({ compile, source }) => { const result = compile(source); return { frames: result.recipe.frames.length, value: result }; }
});

// Inputs made by this checkout's own code, once, so the code under test on either side never builds its own input.
const rigs = async () => import(pathToFileURL(path.join(here, 'scripts/figure-rigs.mjs')).href);
const compiled = async rig => (await import(pathToFileURL(path.join(here, 'src/authoring.js')).href)).compilePoses((await rigs())[rig]());
const PREPARED = {
  hero: async () => (await rigs()).heroRig(),
  heroCompiled: () => compiled('heroRig'),
  boss: async () => (await rigs()).bossRig(),
  bossCompiled: () => compiled('bossRig'),
  skink: async () => (await rigs()).skinkRig(),
  skinkCompiled: () => compiled('skinkRig'),
  waterfall: async () => (await import(pathToFileURL(path.join(here, 'src/fluid.js')).href)).compileFluid(example('waterfall.fluid.json')).recipe
};
let inputs = null;
const prepared = name => JSON.parse(readFileSync(path.join(inputs, `${name}.json`), 'utf8'));

// A compiled rig's recipe drawn, and its run reviewed with the motion images.
const renderCase = (id, what, input, budget) => ({ id, what, inputs: [input], budget,
  setup: async load => ({ renderProject: (await load('src/core.js')).renderProject, recipe: prepared(input).recipe }),
  run: ({ renderProject, recipe }) => { const project = renderProject(recipe); return { frames: project.frames.length, value: project }; } });
const motionCase = (id, what, input, options, budget) => ({ id, what, inputs: [input], budget,
  setup: async load => {
    const { recipe, metadata } = prepared(input);
    return { inspectMotion: (await load('src/motion.js')).inspectMotion, project: (await load('src/core.js')).renderProject(recipe), metadata };
  },
  run: ({ inspectMotion, project, metadata }) => {
    const view = inspectMotion(project, { animation: 'run', metadata, ...options });
    return { frames: view.cells.length, value: view };
  } });
// The 128 × 60 steam plume of the portfolio hero, as test/fluid.test.js runs it live.
const STEAM = { format: 'pixelforge-fluid', version: 1, name: 'fluid', width: 128, height: 60, palette: { s: '#888', w: '#fff', r: '#c33', y: '#fd6', k: '#000' },
  effects: { steam: { frames: 48, loop: true, buoyancy: 0.2, vorticity: 0.35, dissipation: 0.04, cooling: 0, drag: 0.09, wind: [-0.035, 0],
    emitters: [{ name: 'breath', at: [86, 54], radius: 2, rate: 1, density: 0.6, temperature: 0.5, velocity: [0, -1.1], noise: 0.15, flicker: 0.2, pulse: { amplitude: 0.6, period: 16 } }, { at: [64, 0], area: [128, 12], rate: 1, density: -0.3 }],
    look: [{ field: 'density', colors: ['s', 'w'], thresholds: [0.16, 0.5] }, { field: 'shadow', colors: ['k'], thresholds: [0.5], dither: 0 }], cleanup: { strays: true, corners: true } } } };

// A busy falling-sand sandbox: half the grid sand falling through water, over wooden frames alight on a stone floor.
const busySandbox = (sandboxSource, width, height) => {
  const half = height / 2, floor = height - 4, scene = [
    { material: 'stone', rect: [0, floor, width, 4] },
    { material: 'sand', rect: [0, 0, width, half], fill: 0.5 },
    { material: 'water', rect: [0, 0, width, half], replace: false }
  ];
  for (let x = 6; x + 16 < width; x += 32) {
    const top = half + 8;
    scene.push({ material: 'wood', rect: [x, top, 3, floor - top] }, { material: 'wood', rect: [x + 13, top, 3, floor - top] }, { material: 'wood', rect: [x, top, 16, 3] });
    scene.push({ material: 'wood', rect: [x, floor - 4, 16, 4], burning: true });
  }
  return sandboxSource(width, height, scene);
};

// A case: setup (untimed, once per process) returns the state; fresh(state), if given, makes each run's own state
// untimed; run(state, observe) is timed and returns { frames, value }. The driver hashes the complete value outside timing.
// A streaming case calls observe(key, value) before releasing each result; its hash time is also excluded. `budget`, where given, is the most its median may take,
// in milliseconds a run. `runs` and `warmup`, where given, replace the default counts for that case (not --runs or
// --warmup given on the command line).
const shipped = suffix => readdirSync(path.join(here, 'examples')).filter(name => name.endsWith(suffix)).sort();
const CASES = [
  ...compilerCases(),
  ...operationCases(),
  ...interfaceCases(),
  ...workCases(),
  // A listing takes 30 to 40 s on CI's runners, about twice its budget, and its runs agree within 3%. Three after one
  // warm-up give the same verdict as fifteen after three, in under a quarter of the time, and stay well inside the
  // hang guard; eighteen at twice the budget filled the whole guard and turned the advisory job red.
  { id: 'presets/cold', what: 'listPresets without a cache', budget: 20000, runs: 3, warmup: 1,
    setup: async load => ({ listPresets: (await load('src/presets.js')).listPresets }),
    run: async ({ listPresets }) => {
      const listing = await listPresets({ budget: Infinity }), failed = listing.presets.filter(entry => entry.error || entry.unmeasured);
      if (failed.length) throw new Error(`presets not measured: ${failed.map(entry => entry.name).join(', ')}`);
      return { frames: listing.presets.length, value: listing };
    } },
  ...shipped('.fluid.json').map(name => compiledCase(`fluid/${name.replace('.fluid.json', '')}`, 'compileFluid', 'src/fluid.js', 'compileFluid', () => example(name))),
  ...shipped('.wave.json').map(name => compiledCase(`wave/${name.replace('.wave.json', '')}`, 'compileWaves', 'src/wave.js', 'compileWaves', () => example(name))),
  compiledCase('fx/effects', 'compileEffects', 'src/fx.js', 'compileEffects', () => example('effects.fx.json')),
  compiledCase('poses/skink', 'compilePoses', 'src/authoring.js', 'compilePoses', () => example('quality/skink.poses.json')),
  // The figure workflow's rigs: R1 the skink, R2 the hero, R3 the boss.
  { ...compiledCase('poses/skink-rig', 'compilePoses (the R1 skink rig)', 'src/authoring.js', 'compilePoses', () => prepared('skink')), inputs: ['skink'], budget: 50 },
  { ...compiledCase('poses/hero', 'compilePoses (the hero rig)', 'src/authoring.js', 'compilePoses', () => prepared('hero')), inputs: ['hero'], budget: 400 },
  { id: 'poses/hero-expand', what: 'expandPoses (the hero rig)', inputs: ['hero'], budget: 50,
    setup: async load => ({ expandPoses: (await load('src/authoring.js')).expandPoses, source: prepared('hero') }),
    run: ({ expandPoses, source }) => { const expanded = expandPoses(source); return { frames: expanded.poses.length, value: expanded }; } },
  { ...compiledCase('poses/boss', 'compilePoses (the boss rig)', 'src/authoring.js', 'compilePoses', () => prepared('boss')), inputs: ['boss'], budget: 2000 },
  renderCase('render/hero', 'renderProject (compiled hero rig)', 'heroCompiled', 150),
  renderCase('render/boss', 'renderProject (compiled boss rig)', 'bossCompiled', 600),
  motionCase('motion/hero-run', 'inspectMotion with images (hero run)', 'heroCompiled', { scale: 1 }, 500),
  motionCase('motion/skink-run', 'inspectMotion with images (R1 skink run)', 'skinkCompiled', { speed: 48 }, 500),
  { id: 'raster/bone', what: 'rasterizeBone, the largest bone (64 × 16)', budget: 1,
    setup: async load => ({ rasterizeBone: (await load('src/craft.js')).rasterizeBone, bone: { length: 64, width: [16, 16], base: 2, outline: 'k' }, options: { ramp: ['a', 'b', 'c', 'd'] } }),
    run: ({ rasterizeBone, bone, options }) => ({ frames: 1, value: rasterizeBone(bone, options) }) },
  { id: 'reach/arm', what: 'solveReach, a 16 + 12 pixel arm', budget: 5,
    setup: async load => ({ solveReach: (await load('src/pose-geometry.js')).solveReach, upper: { length: 16, width: [3, 3], ramp: 0, base: 1, outline: 'k' }, lower: { length: 12, width: [3, 3], ramp: 0, base: 1, outline: 'k' } }),
    run: ({ solveReach, upper, lower }) => ({ frames: 1, value: solveReach(upper, lower, [14, 16], { rest: [90, 40] }) }) },
  { id: 'render/forest-spirit', what: 'renderProject',
    setup: async load => ({ renderProject: (await load('src/core.js')).renderProject, recipe: example('forest-spirit.json') }),
    run: ({ renderProject, recipe }) => { const project = renderProject(recipe); return { frames: project.frames.length, value: project }; } },
  { id: 'render/waterfall', what: 'renderProject (compiled waterfall)', inputs: ['waterfall'],
    setup: async load => ({ renderProject: (await load('src/core.js')).renderProject, recipe: prepared('waterfall') }),
    run: ({ renderProject, recipe }) => { const project = renderProject(recipe); return { frames: project.frames.length, value: project }; } },
  // Big pictures that start from one colour (P-190): a recipe's background, a scene's, a video frame's, and a tile view.
  { id: 'render/background', what: 'renderProject: 16 frames of 1024 × 256 on a background',
    setup: async load => ({ renderProject: (await load('src/core.js')).renderProject, recipe: { version: 1, name: 'sky', width: 1024, height: 256, background: 'k', palette: { k: '#102030', s: '#f0c080' },
      frames: Array.from({ length: 16 }, (_, i) => ({ name: `f${i}`, duration: 100, ops: [{ op: 'rect', x: i * 8, y: 8, w: 16, h: 16, color: 's' }] })) } }),
    run: ({ renderProject, recipe }) => { const project = renderProject(recipe); return { frames: project.frames.length, value: project }; } },
  { id: 'scene/background', what: 'renderScene: an empty 1024 × 256 scene, 16 times',
    setup: async load => { const { prepareScene, renderScene } = await load('src/scene.js'); return { renderScene, scene: prepareScene({ format: 'pixelforge-scene', version: 1, name: 'sky', width: 1024, height: 256, duration: 1600, background: '#102030', assets: {}, instances: [] }) }; },
    run: ({ renderScene, scene }) => ({ frames: 16, value: Array.from({ length: 16 }, (_, i) => renderScene(scene, { time: i * 100 })) }) },
  { id: 'sequence/background', what: 'createSequence: the forest spirit at 1080p and 24 fps on a background',
    setup: async load => ({ createSequence: (await load('src/sequence.js')).createSequence, project: (await load('src/core.js')).renderProject(example('forest-spirit.json')) }),
    run: ({ createSequence, project }) => { const value = createSequence(project, { fps: 24, size: '1080p', background: '#101828' }); return { frames: value.info.differentFrames, value }; } },
  { id: 'inspect/motion-background', what: 'inspectMotion: review eight 510 × 254 frames on a translucent sheet',
    setup: async load => {
      const { renderProject } = await load('src/core.js'), { inspectMotion } = await load('src/motion.js');
      const project = renderProject({ version: 1, name: 'motion', width: 510, height: 254, palette: { a: '#ffa060' },
        frames: Array.from({ length: 8 }, (_, i) => ({ name: 'f' + i, ops: [{ op: 'pixel', x: 2 * i, y: 8, color: 'a' }] })) });
      return { project, inspectMotion };
    },
    run: ({ project, inspectMotion }) => {
      const view = inspectMotion(project, { animation: 'default', scale: 1, background: '#18212b66' });
      return { frames: view.cells.length, value: view };
    } },
  { id: 'inspect/onion-frame', what: 'onionPixels: blend an opaque and translucent 1024 × 256 frame over its neighbours',
    setup: async load => {
      const { renderProject, onionPixels } = await load('src/core.js');
      const project = renderProject({ version: 1, name: 'onion', width: 1024, height: 256, palette: { a: '#246', b: '#abc8' },
        frames: ['a', 'b', 'a'].map((color, i) => ({ name: 'f' + i, ops: [
          { op: 'rect', x: 0, y: 0, w: 640, h: 256, color }, { op: 'rect', x: 640, y: 0, w: 350, h: 256, color: 'a' }
        ] })) });
      return { project, onionPixels };
    },
    run: ({ project, onionPixels }) => ({ frames: 1, value: onionPixels(project, project.animations.default, 1) }) },
  { id: 'inspect/tile', what: 'inspectProject: the tile view of a 1024 × 256 frame',
    setup: async load => {
      const { renderProject, inspectProject } = await load('src/core.js');
      return { inspectProject, project: renderProject({ version: 1, name: 'ground', width: 1024, height: 256, palette: { k: '#102030', s: '#f0c080' }, frames: [{ name: 'still', ops: [{ op: 'rect', x: 0, y: 0, w: 1024, h: 256, color: 'k' }, { op: 'dither', color: 's', density: 0.3, pattern: 'noise' }] }] }) };
    },
    run: ({ inspectProject, project }) => { const view = inspectProject(project, { view: 'tile' }); return { frames: 1, value: view }; } },
  // A patch preview's comparison (P-064): a palette recolour of a large still changes every pixel, and a dithered HD
  // still's recolour changes most of them through two colours.
  ...[['compare/still-recolour', 'compareProjects: a 2560 × 1440 still recoloured, every pixel changed', 2560, 1440, []],
    ['compare/dither-recolour', 'compareProjects: a dithered 1920 × 1080 still recoloured', 1920, 1080, [{ op: 'dither', color: 's', density: 0.3, pattern: 'noise' }]]].map(([id, what, width, height, more]) => ({ id, what,
    setup: async load => {
      const { renderProject, compareProjects } = await load('src/core.js');
      const still = k => ({ version: 1, name: 'mural', width, height, palette: { k, s: '#f0c080' }, frames: [{ name: 'still', ops: [{ op: 'rect', x: 0, y: 0, w: width, h: height, color: 'k' }, ...more] }] });
      return { compareProjects, before: renderProject(still('#102030')), after: renderProject(still('#112233')) };
    },
    run: ({ compareProjects, before, after }) => { const report = compareProjects(before, after); return { frames: report.frames.changed.length, value: report }; } })),
  // A batch of small paints on a frame full of corrections. The first edit indexes the whole list;
  // the rest update its positions and their owners in order.
  { id: 'patch/paint-many', what: 'patchRecipe: 128 one-pixel paints on a 256 × 256 still with 65,536 corrections', budget: 60,
    setup: async load => {
      const pixels = [];
      for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) pixels.push({ x, y, color: 's' });
      return { patchRecipe: (await load('src/patch.js')).patchRecipe, recipe: { version: 1, name: 'w', width: 256, height: 256, palette: { k: '#102030', s: '#a0c0f0' }, frames: [{ name: 'f', ops: [], pixels }] },
        changes: Array.from({ length: 128 }, (_, i) => ({ paint: 'frames[f]', value: [{ x: i, y: 0, color: 'k' }] })) };
    },
    run: ({ patchRecipe, recipe, changes }) => { return { frames: 1, value: patchRecipe(recipe, changes) }; } },
  // A contact sheet of every frame, as inspect, render and patch replies carry one (the same drawing as above).
  { id: 'inspect/waterfall', what: 'inspectProject: a contact sheet of the compiled waterfall', inputs: ['waterfall'],
    setup: async load => ({ inspectProject: (await load('src/core.js')).inspectProject, project: (await load('src/core.js')).renderProject(prepared('waterfall')) }),
    run: ({ inspectProject, project }) => { const view = inspectProject(project); return { frames: project.frames.length, value: view }; } },
  { id: 'export/bundle-waterfall', what: 'createBundle: sheet, atlas, frames, APNG, CSS', inputs: ['waterfall'],
    setup: async load => ({ createBundle: (await load('src/export.js')).createBundle, recipe: prepared('waterfall') }),
    run: async ({ createBundle, recipe }) => {
      const bundle = await createBundle(recipe);
      return { frames: bundle.project.frames.length, value: bundle };
    } },
  // What render --out does at the 4,194,304 pixels a recipe's frames may hold, with frames that barely compress: 16
  // frames of 1024 × 256 eight-colour noise. Most of it is deflating the sheet, the frames and the animated PNG.
  { id: 'export/bundle-full-total', what: 'createBundle: 16 frames of 1024 × 256 noise, the whole frame total', budget: 6000,
    setup: async load => {
      const keys = 'abcdefgh', palette = Object.fromEntries([...keys].map((key, i) => [key, `#${(0x203040 + i * 0x1c2a36).toString(16)}`]));
      let seed = 1;
      const next = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 29;
      const frames = Array.from({ length: 16 }, (_, i) => ({ name: `f${i}`, duration: 100,
        ops: [{ op: 'grid', x: 0, y: 0, rows: Array.from({ length: 256 }, () => Array.from({ length: 1024 }, () => keys[next()]).join('')) }] }));
      return { createBundle: (await load('src/export.js')).createBundle, recipe: { version: 1, name: 'noise', width: 1024, height: 256, palette, frames } };
    },
    run: async ({ createBundle, recipe }) => {
      const bundle = await createBundle(recipe);
      return { frames: bundle.project.frames.length, value: bundle };
    } },
  { id: 'export/gif-waterfall', what: 'animationGIF at scale 4', inputs: ['waterfall'],
    setup: async load => ({ animationGIF: (await load('src/gif.js')).animationGIF, project: (await load('src/core.js')).renderProject(prepared('waterfall')) }),
    run: ({ animationGIF, project }) => { const gif = animationGIF(project, undefined, { scale: 4 }); return { frames: gif.frames, value: gif }; } },
  { id: 'live/waterfall', what: 'createLiveFluid: step and render 30 frames',
    setup: async load => ({ createLiveFluid: (await load('src/fluid.js')).createLiveFluid, source: example('waterfall.fluid.json') }),
    // Each run starts a new runner (its warm-up untimed), so the hash doesn't depend on --runs or --warmup.
    fresh: ({ createLiveFluid, source }) => createLiveFluid(source),
    run: (live, observe) => {
      for (let i = 0; i < 30; i++) { live.step(); observe(i, live.render()); }
      return { frames: 30, value: 30 }; } },
  // A game's frame: 16 ms at most for a busy 320 × 180 sandbox, stepped and drawn.
  { id: 'live/powder-busy', what: 'createLivePowder: step and render 120 frames of a busy 320 × 180 sandbox', budget: 120 * 16,
    setup: async load => ({ powder: await load('src/powder.js') }),
    fresh: ({ powder }) => powder.createLivePowder(busySandbox(powder.sandboxSource, 320, 180)).step(30),
    run: (live, observe) => {
      for (let i = 0; i < 120; i++) { live.step(); observe(i, live.render()); }
      return { frames: 120, value: 120 }; } },
  // 250 ms a frame at most, pushed every eighth frame.
  { id: 'live/steam', what: 'createLiveFluid: step and render 48 pushed frames', budget: 48 * 250,
    setup: async load => ({ createLiveFluid: (await load('src/fluid.js')).createLiveFluid }),
    fresh: ({ createLiveFluid }) => createLiveFluid(STEAM, { warmup: 24 }),
    run: (live, observe) => {
      for (let k = 0; k < 48; k++) { if (k % 8 === 0) live.push({ x: 60 + k, y: 30, vx: 1.5, vy: -0.5, radius: 6 }); live.step(); observe(k, live.render()); }
      return { frames: 48, value: 48 };
    } }
];

const args = process.argv.slice(2);
const VALUED = ['--only', '--compare', '--json', '--runs', '--warmup', '--rounds', '--child', '--root', '--inputs', '--profiles'];
const stop = message => { console.error(message); process.exit(2); };
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--list' || args[i] === '--budgets') continue;
  if (!VALUED.includes(args[i])) stop(`unknown argument ${args[i]}; options: --list, --budgets, ${VALUED.slice(0, 6).join(', ')} (each followed by its value)`);
  if (args[i + 1] === undefined || args[i + 1].startsWith('--')) stop(`${args[i]} needs a value`);
  i++;
}
const option = (name, fallback) => { const at = args.indexOf(name); return at === -1 ? fallback : args[at + 1]; };
const count = (name, fallback, min = 1) => {
  const value = Number(option(name, fallback));
  if (!Number.isInteger(value) || value < min) stop(`${name} expects a whole number of at least ${min}`);
  return value;
};

// The command-line V8 profiles include module loading, setup and output verification. Keep a second
// CPU profile of just the user's operations so a costly SHA-256 or fixture setup cannot be mistaken for a hotspot.
async function profileOperations(directory) {
  const { Session } = await import('node:inspector');
  const session = new Session();
  session.connect();
  const post = method => new Promise((resolve, reject) => session.post(method, (error, result) => error ? reject(error) : resolve(result)));
  await post('Profiler.enable');
  await post('Profiler.start');
  return async () => {
    try {
      const { profile } = await post('Profiler.stop');
      writeFileSync(path.join(directory, 'operations-' + process.pid + '.cpuprofile'), JSON.stringify(profile));
    } finally { session.disconnect(); }
  };
}

// One case in this process: warm up, time the runs, report one JSON line.
async function child(id, root, runs, warmup) {
  const load = rel => import(pathToFileURL(path.join(root, rel)).href);
  const report = { id, root };
  if (id === 'baseline') {
    // A checkout from before a module existed loads the rest.
    for (const rel of ['src/core.js', 'src/fluid.js', 'src/wave.js', 'src/fx.js', 'src/authoring.js', 'src/export.js', 'src/gif.js']) await load(rel).catch(() => {});
  } else {
    const spec = CASES.find(item => item.id === id), state = await spec.setup(load, root), times = [];
    let frames, value, streamed = false, childPeak = 0;
    const consume = () => { streamed = true; };
    let finishProfile;
    try {
      // Time ordinary calls first. Hashing a large patch or expanding a lazy view can increase the
      // process high-water mark and trigger a later GC. Capture time and peak RSS before either happens.
      if (process.env.PIXELBOLT_BENCH_PROFILE_DIR) finishProfile = await profileOperations(process.env.PIXELBOLT_BENCH_PROFILE_DIR);
      for (let i = -warmup; i < runs; i++) {
        const input = spec.fresh ? await spec.fresh(state) : state;
        const start = performance.now(), result = await spec.run(input, consume);
        const elapsed = performance.now() - start;
        if (i >= 0) times.push(elapsed);
        if (i === runs - 1) {
          frames = result.frames;
          value = result.value;
          childPeak = result.childPeakMB;
        }
      }
      report.peakRssMB = childPeak ?? Math.round(process.resourceUsage().maxRSS / 1024 * 10) / 10;
      if (state.memoryTree) report.memoryTree = state.memoryTree;
      if (finishProfile) { const finish = finishProfile; finishProfile = null; await finish(); }
      const stream = createHash('sha256');
      if (streamed) {
        // Replay from fresh state and inspect every emitted result before its storage can be reused.
        const input = spec.fresh ? await spec.fresh(state) : state;
        const replay = await spec.run(input, (key, part) => stream.update(resultHash([key, part])));
        if (replay.frames !== frames || resultHash(replay.value) !== resultHash(value)) throw new Error(id + ' changed between measurement and replay');
      }
      stream.update(resultHash(value));
      times.sort((a, b) => a - b);
      Object.assign(report, { frames, hash: stream.digest('hex'), ms: times.map(t => Math.round(t * 1e6) / 1e6) });
    } finally {
      try { await finishProfile?.(); } finally { await spec.cleanup?.(state); }
    }
  }
  report.peakRssMB ??= Math.round(process.resourceUsage().maxRSS / 1024 * 10) / 10;
  console.log(JSON.stringify(report));
}

const median = list => { const sorted = [...list].sort((a, b) => a - b), mid = sorted.length >> 1; return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2; };
const round = (n, places) => Math.round(n * 10 ** places) / 10 ** places;
// Area medians include the older focused regressions as well as the three sizes. Keep this classification
// independent of the measurements so the same set of cases contributes on both sides.
function areaOf(item) {
  const area = item.area ?? item.id.split('/')[0];
  if (area === 'live') return item.id.includes('powder') ? 'powder' : 'fluid';
  return { poses: 'poses and tiles', tiles: 'poses and tiles', motion: 'import and inspect', inspect: 'import and inspect',
    compare: 'import and inspect', export: 'exports', sequence: 'exports', scene: 'render' }[area] ?? area;
}

function areaMedians(cases, sides) {
  const groups = new Map();
  for (const row of Object.values(cases)) {
    if (!groups.has(row.area)) groups.set(row.area, []);
    groups.get(row.area).push(row);
  }
  const areas = {};
  for (const [area, rows] of groups) {
    const result = areas[area] = { cases: rows.length };
    for (const { label } of sides) {
      const values = rows.map(row => row[label]?.medianMs);
      if (values.every(Number.isFinite)) result[label] = { medianMs: median(values) };
    }
    if (result.A && result.B && result.B.medianMs > 0) result.factor = result.A.medianMs / result.B.medianMs;
  }
  return areas;
}

function spawnCase(id, root, runs, warmup, profiles) {
  const directory = profiles && path.join(profiles, id.replaceAll('/', '-'));
  if (directory) mkdirSync(directory, { recursive: true });
  const flags = directory ? ['--cpu-prof', '--heap-prof', '--cpu-prof-dir=' + directory, '--heap-prof-dir=' + directory] : [];
  // A case at its advisory budget must finish every repetition, including warm-ups. Leave room to report slower
  // runs too; the timeout is a hang guard, not an enforcement of the speed budget.
  const budget = CASES.find(item => item.id === id)?.budget ?? 0;
  const timeout = Math.max(300_000, 30_000 + 2 * budget * (runs + warmup));
  const done = spawnSync(process.execPath, [...flags, fileURLToPath(import.meta.url), '--child', id, '--root', root, '--runs', String(runs), '--warmup', String(warmup), ...(inputs ? ['--inputs', inputs] : [])], { encoding: 'utf8', timeout, maxBuffer: 1 << 24, ...(directory && { env: { ...process.env, PIXELBOLT_BENCH_PROFILE_DIR: directory } }) });
  const line = done.stdout?.trim().split('\n').at(-1);
  if (done.status === 0 && line) {
    try { return JSON.parse(line); } catch { /* Report the child output below. */ }
  }
  const detail = done.stderr || done.error?.message || done.stdout || 'exit ' + done.status;
  const message = detail.trim().split(/\r?\n/).filter(Boolean);
  return { id, root, error: message.find(s => /^(?:\w*Error|Error):/.test(s)) ?? message.slice(-4).join(' ') };
}
const describe = root => {
  const git = (...command) => { try { return execFileSync('git', command, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
  // A folder inside some other checkout has no commit of its own.
  const top = git('rev-parse', '--show-toplevel'), same = top !== null && path.relative(path.resolve(top), root) === '';
  // Changed tracked files anywhere, or new files under src/ (a new module a speed-up adds), make a checkout dirty.
  const status = same ? git('status', '--porcelain') ?? '' : '';
  return { root, commit: same ? git('rev-parse', 'HEAD') : null, dirty: status.split('\n').some(line => line && (!line.startsWith('??') || line.slice(3).startsWith('src/'))) };
};

// Budgets are advisory: one over its budget is reported, never a failure. On GitHub Actions each also becomes a
// warning on the run and the job summary gets the table.
function reportBudgets(budgeted, runs) {
  const over = budgeted.filter(item => !item.withinBudget), own = budgeted.filter(item => item.runs !== runs);
  const of = `the median of ${runs} runs${own.length ? `; ${own.map(item => `${item.id} ${item.runs}`).join(', ')}` : ''}`;
  console.log(`\n${over.length ? `${over.length} of ${budgeted.length}` : `None of the ${budgeted.length}`} cases with a speed budget ${over.length === 1 ? 'is' : 'are'} over it (${of}).${over.length ? ' A slow or busy machine can do this; re-run with --only <case>, or against main with --compare, before acting on it.' : ''}`);
  if (process.env.GITHUB_ACTIONS === 'true') {
    // A title can't hold ":" or ",", which end it.
    for (const item of over) console.log(`::warning title=Speed budget of ${item.id}::${item.what} took ${item.medianMs} ms (median of ${item.runs} runs), over its ${item.budgetMs} ms budget. This never fails CI; check it with npm run bench -- --only ${item.id} --compare <main checkout>.`);
  }
  if (process.env.GITHUB_STEP_SUMMARY) {
    const rows = budgeted.map(item => `| ${item.id} | ${item.what} | ${item.medianMs} | ${item.budgetMs} | ${item.withinBudget ? 'within' : '**over**'} |`);
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, [`### Speed budgets (advisory, ${of})`, '', '| case | what | median ms | budget ms | |', '| --- | --- | ---: | ---: | --- |', ...rows, ''].join('\n') + '\n');
  }
}

async function main() {
  if (args[0] === '--child') { inputs = option('--inputs', null); return child(option('--child'), option('--root'), count('--runs', 5), count('--warmup', 2, 0)); }
  const only = option('--only', null)?.split(',').filter(Boolean), base = option('--compare', null), out = option('--json', null), budgets = args.includes('--budgets');
  if (args.includes('--list')) { for (const item of CASES) console.log(`${item.id.padEnd(26)} ${item.what}${item.budget === undefined ? '' : `; budget ${item.budget} ms`}`); return; }
  if (budgets && base) stop('--budgets times this checkout on its own; leave out --compare');
  const profiles = option('--profiles', null);
  if (profiles && (base || budgets)) stop('Collect profiles in a separate run from comparisons and budgets');
  if (profiles && existsSync(profiles)) stop(profiles + ' already exists; name a new profile directory');
  const cases = CASES.filter(item => (!only || only.some(prefix => item.id.startsWith(prefix))) && (!budgets || item.budget !== undefined));
  if (!cases.length) stop(`no case${budgets ? ' with a budget' : ''} starts with ${only.join(' or ')}; --list shows them`);
  // Checked before any timing, so a long run never ends without its report.
  if (out && existsSync(out)) stop(`${out} already exists; name a new file`);
  if (out && !statSync(path.dirname(path.resolve(out)), { throwIfNoEntry: false })?.isDirectory()) stop(`${path.dirname(path.resolve(out))} is not a folder`);
  if (base && !statSync(path.join(path.resolve(base), 'src', 'core.js'), { throwIfNoEntry: false })) stop(`${path.resolve(base)} is not a Pixelbolt checkout (no src/core.js)`);
  // A budget is a warmed median: three untimed runs, then the median of fifteen, unless the case names its own counts.
  const runs = count('--runs', budgets ? 15 : 5), warmup = count('--warmup', budgets ? 3 : 2, 0), rounds = count('--rounds', base ? 5 : 1);
  const counts = item => ({ runs: args.includes('--runs') ? runs : item.runs ?? runs, warmup: args.includes('--warmup') ? warmup : item.warmup ?? warmup });
  const own = cases.filter(item => counts(item).runs !== runs || counts(item).warmup !== warmup).map(item => `${item.id} ${counts(item).runs} after ${counts(item).warmup}`);
  // Below 5 processes a side, identical code shows a difference by chance too often (1 in 3 at 2) to call one.
  const judged = rounds >= 5;
  const candidate = path.resolve(option('--root', here));
  if (!statSync(path.join(candidate, 'src/core.js'), { throwIfNoEntry: false })?.isFile()) stop(candidate + ' is not a Pixelbolt checkout (no src/core.js)');
  const sides = [...(base ? [{ label: 'A', ...describe(path.resolve(base)) }] : []), { label: 'B', ...describe(candidate) }];
  const needed = [...new Set(cases.flatMap(item => item.inputs ?? []))];
  const report = {
    node: process.version, platform: `${os.platform()} ${os.release()} ${os.arch()}`, cpu: os.cpus()[0]?.model.trim(), cpus: os.cpus().length,
    memoryGB: Math.round(os.totalmem() / 1024 ** 3), runs, warmup, rounds, sides, baseline: {}, cases: {}
  };
  let failed = false;
  const budgeted = [];
  try {
    if (needed.length) {
      inputs = mkdtempSync(path.join(os.tmpdir(), 'pixelbolt-bench-'));
      for (const name of needed) writeFileSync(path.join(inputs, `${name}.json`), JSON.stringify(await PREPARED[name]()));
    }
    for (const side of sides) report.baseline[side.label] = spawnCase('baseline', side.root, 1, 0).peakRssMB ?? null;
    console.log(`Node ${process.version}, ${report.cpu}; ${runs} timed runs after ${warmup} warm-up runs${own.length ? ` (${own.join(', ')})` : ''}, ${rounds} process${rounds === 1 ? '' : 'es'} per case${base ? ' and side, A and B interleaved' : ''}.`);
    for (const side of sides) console.log(`${side.label}: ${side.root} at ${side.commit?.slice(0, 12) ?? 'unknown'}${side.dirty ? ' (uncommitted changes)' : ''}; baseline ${report.baseline[side.label]} MB`);
    if (base && !judged) console.log(`With ${rounds} process${rounds === 1 ? '' : 'es'} a side there is no verdict; use --rounds 5 or more.`);
    console.log(base ? `\n${'case'.padEnd(26)} ${'frames'.padStart(6)} ${'A ms'.padStart(9)} ${'B ms'.padStart(9)} ${'change'.padStart(7)}  ${'A MB'.padStart(6)} ${'B MB'.padStart(6)}  verdict`
      : `\n${'case'.padEnd(26)} ${'frames'.padStart(6)} ${'median ms'.padStart(10)} ${'ms/frame'.padStart(9)} ${'run range ms'.padStart(17)} ${'peak MB'.padStart(8)}  ${'output'.padEnd(20)}  budget`);
    for (const item of cases) {
      const results = Object.fromEntries(sides.map(side => [side.label, []])), { runs: n, warmup: w } = counts(item);
      // Alternate which side goes first in each round, so drift (heat, background work) falls on both alike.
      for (let r = 0; r < rounds; r++) for (const side of (r % 2 ? [...sides].reverse() : sides)) results[side.label].push(spawnCase(item.id, side.root, n, w, profiles && path.resolve(profiles)));
      const summary = { runs: n, warmup: w, area: areaOf(item), ...(item.size && { size: item.size }) };
      for (const [label, list] of Object.entries(results)) {
        const error = list.find(entry => entry.error)?.error;
        if (error) { summary[label] = { error }; failed = true; continue; }
        const medians = list.map(entry => median(entry.ms)), all = list.flatMap(entry => entry.ms), hashes = [...new Set(list.map(entry => entry.hash))];
        // Keep the individual peaks alongside their median so a hard memory ceiling sees every process.
        const peaks = list.map(entry => entry.peakRssMB);
        summary[label] = { frames: list[0].frames, medianMs: round(median(medians), 6), minMs: round(Math.min(...medians), 6), maxMs: round(Math.max(...medians), 6), runMinMs: round(Math.min(...all), 6), runMaxMs: round(Math.max(...all), 6), peakRssMB: median(peaks), roundPeakRssMB: peaks, hash: hashes.length === 1 ? hashes[0] : hashes, runsMs: list.map(entry => entry.ms) };
        if (list[0].memoryTree) summary[label].roundProcessMemory = list.map(entry => entry.memoryTree);
        if (hashes.length > 1) failed = true;
      }
      report.cases[item.id] = summary;
      const b = summary.B, a = summary.A;
      if (!base) {
        if (item.budget !== undefined && !b.error) { b.budgetMs = item.budget; b.withinBudget = b.medianMs <= item.budget; budgeted.push({ id: item.id, what: item.what, runs: n, ...b }); }
        const budget = b.budgetMs === undefined ? '' : `${b.withinBudget ? 'within' : 'OVER'} ${b.budgetMs} ms`;
        console.log(b.error ? `${item.id.padEnd(26)} error: ${b.error}` : `${item.id.padEnd(26)} ${String(b.frames).padStart(6)} ${b.medianMs.toFixed(1).padStart(10)} ${(b.medianMs / b.frames).toFixed(2).padStart(9)} ${`${b.runMinMs.toFixed(1)}-${b.runMaxMs.toFixed(1)}`.padStart(17)} ${b.peakRssMB.toFixed(1).padStart(8)}  ${(Array.isArray(b.hash) ? 'DIFFERS BETWEEN RUNS' : b.hash).padEnd(20)}  ${budget}`.trimEnd());
        continue;
      }
      if (a.error || b.error) { console.log(`${item.id.padEnd(26)} error: ${a.error ? `A: ${a.error}` : ''}${a.error && b.error ? '; ' : ''}${b.error ? `B: ${b.error}` : ''}`); continue; }
      const change = b.medianMs / a.medianMs - 1;
      // A side whose slowest process beat the other's fastest is a measured difference; anything else is within noise.
      // For identical code that happens by chance with probability 2 / C(2n, n) per case: 1 in 126 at 5 processes a
      // side (the default), 1 in 462 at 6.
      const speed = !judged ? 'no verdict' : b.maxMs < a.minMs ? 'faster' : b.minMs > a.maxMs ? 'slower' : 'within noise';
      const same = !Array.isArray(a.hash) && !Array.isArray(b.hash) && a.hash === b.hash;
      if (!same) failed = true;
      summary.change = round(change, 4); summary.verdict = speed; summary.sameOutput = same;
      console.log(`${item.id.padEnd(26)} ${String(b.frames).padStart(6)} ${a.medianMs.toFixed(1).padStart(9)} ${b.medianMs.toFixed(1).padStart(9)} ${`${change >= 0 ? '+' : ''}${(change * 100).toFixed(1)}%`.padStart(7)}  ${a.peakRssMB.toFixed(1).padStart(6)} ${b.peakRssMB.toFixed(1).padStart(6)}  ${speed}${same ? '; outputs match' : '; OUTPUT DIFFERS'}`);
    }
    report.areas = areaMedians(report.cases, sides);
    if (budgeted.length) reportBudgets(budgeted, runs);
    if (base && judged) {
      // Chance that identical code reads faster or slower: 2 / C(2n, n) per case at n processes a side.
      let ways = 1;
      for (let k = 1; k <= rounds; k++) ways = ways * (rounds + k) / k;
      const each = 2 / ways, table = 1 - (1 - each) ** cases.length;
      console.log(`\nIdentical code reads faster or slower on about 1 case in ${Math.round(1 / each)}${cases.length > 1 ? `, so a table of ${cases.length} shows one about 1 time in ${Math.round(1 / table)}` : ''}; re-run a lone verdict with --only <case> before believing it.`);
    }
    if (out) { writeFileSync(out, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' }); console.log(`\nSaved ${out}`); }
  } finally {
    if (inputs) rmSync(inputs, { recursive: true, force: true });
  }
  if (failed) process.exitCode = 1;
}
await main();
