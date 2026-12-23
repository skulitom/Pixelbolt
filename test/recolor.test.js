// A compiled effect in another theme's colours (compile --recolor, MCP pixel_compile recolor, a build entry's
// compile.recolor): the same pixels, with what is drawn left as drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { PassThrough } from 'node:stream';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';
import { RECOLOR_THEMES, RECOLOR_FORMATS, readRecolor, recolorColor, recolorRecipe, themeOf, namesColour } from '../src/recolor.js';
import { renderProject, parseColor, PixelError } from '../src/core.js';
import { compileAction } from '../src/actions.js';
import { findPreset, loadPreset, compilePreset, presetEntries } from '../src/presets.js';
import { build } from '../src/build.js';
import { compileEffects } from '../src/fx.js';
import { startMCP } from '../src/mcp.js';
import { goldens } from '../scripts/goldens.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const golden = goldens(new URL('./goldens/recolor.json', import.meta.url));
const cli = (cwd, ...args) => spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), ...args], { cwd, encoding: 'utf8' });
const temp = async t => { const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-recolor-')); t.after(() => rm(dir, { recursive: true, force: true })); return dir; };
const light = ([r, g, b]) => 299 * r + 587 * g + 114 * b;
const compiled = new Map();
// A preset's source and compiled recipe, compiled once for the file.
async function preset(name) {
  if (!compiled.has(name)) { const { source } = await loadPreset(await findPreset(name)); compiled.set(name, { source, recipe: compilePreset(source).recipe }); }
  return compiled.get(name);
}
const throwsAt = (fn, pathName, pattern) => assert.throws(fn, error => error instanceof PixelError && error.path === pathName && pattern.test(error.message), `expected ${pattern} at ${pathName}`);

test('every theme is a ramp that keeps all its stops, and every other word for one names a theme', () => {
  for (const [name, colours] of Object.entries(RECOLOR_THEMES)) {
    const { theme, stops } = readRecolor(name);
    assert.equal(theme, name);
    assert.equal(stops.length, colours.length, `${name}: a stop no brighter than the one before it has no place in the ramp`);
    for (const [i, stop] of stops.entries()) assert.deepEqual(stop.slice(0, 3), parseColor(colours[i]).slice(0, 3), `${name} lists its stops from dark to light`);
  }
  const others = { fire: 'flame lava ember orange', frost: 'ice snow', water: 'blue ocean aqua sea', lightning: 'electric storm thunder', earth: 'sand mud dust rock brown', wind: 'air gust',
    poison: 'toxic acid venom lime', nature: 'heal healing life leaf green', holy: 'gold golden light divine yellow', arcane: 'magic purple violet', shadow: 'dark void curse necrotic indigo',
    blood: 'crimson red', spirit: 'ghost soul teal cyan', rose: 'pink charm love', ash: 'grey gray smoke stone silver' };
  assert.deepEqual(Object.keys(others), Object.keys(RECOLOR_THEMES));
  for (const [name, words] of Object.entries(others)) for (const word of words.split(' ')) assert.deepEqual([readRecolor(word).theme, themeOf(word)], [name, name], word);
  assert.equal(readRecolor('Lava').theme, 'fire');
  // A search reads a theme's or a colour's name as a colour, and a thing an element is made of as the thing.
  assert.deepEqual(['frost', 'blue', 'silver', 'ice', 'smoke', 'nova'].map(word => [themeOf(word), namesColour(word)]), [['frost', true], ['water', true], ['ash', true], ['frost', false], ['ash', false], [undefined, false]]);
});

test('a request is a theme, a colour or colours, then what follows it', () => {
  assert.deepEqual({ ...readRecolor('  Frost   sprites '), stops: undefined }, { theme: 'frost', stops: undefined, sprites: true, greys: false, add: [], keep: [] });
  assert.deepEqual({ ...readRecolor('poison +holder -W +k'), stops: undefined }, { theme: 'poison', stops: undefined, sprites: false, greys: false, add: ['holder', 'k'], keep: ['W'] });
  assert.deepEqual([readRecolor('arcane greys').greys, readRecolor('arcane Grays sprites').greys, readRecolor('arcane').greys], [true, true, false]);
  // A shell reads # as a comment, so a colour may come without it; one colour makes its own ramp, and a list is the ramp.
  assert.equal(readRecolor('7A3FD6').theme, '#7a3fd6');
  assert.equal(readRecolor('#7a3fd6').stops.length, 5);
  assert.deepEqual(readRecolor('#f0d8ff,24123d,#7a3fd6').stops.map(stop => stop.slice(0, 3)), [[36, 18, 61], [122, 63, 214], [240, 216, 255]]);
  throwsAt(() => readRecolor('frosty', '--recolor'), '--recolor', /no theme named "frosty"; did you mean "frost"\? Give a theme \(fire, frost, .*ash\), one colour such as "#7a3fd6"/);
  throwsAt(() => readRecolor('plasma'), 'recolor', /no theme named "plasma"\. Give a theme/);
  throwsAt(() => readRecolor('#12345'), 'recolor', /no theme named "#12345"/);
  throwsAt(() => readRecolor(''), 'recolor', /expected a theme/);
  throwsAt(() => readRecolor(7), 'recolor', /expected a theme/);
  throwsAt(() => readRecolor('frost glow'), 'recolor', /"glow" is not something a recolour takes after its theme: sprites/);
});

test('a colour takes the theme\'s colour of its own brightness, as far as it has a hue', () => {
  const frost = readRecolor('frost').stops, fire = readRecolor('fire').stops;
  // A stop of the ramp is its own colour there, and a ramp's order is kept.
  for (const colour of RECOLOR_THEMES.fire) assert.deepEqual(recolorColor(parseColor(colour), fire), parseColor(colour));
  const flame = ['#b8322f', '#f0772b', '#ffcc4d', '#fff6d1'].map(colour => recolorColor(parseColor(colour), frost));
  assert.deepEqual(flame, [[34, 105, 155, 255], [63, 175, 219, 255], [145, 227, 248, 255], [229, 250, 255, 255]]);
  // Grey has no hue to change, at any brightness or alpha; a grey with a cast keeps its cast.
  for (const colour of ['#000000', '#ffffff', '#808080', '#8f8a9a40', '#5e5458', '#00000000']) assert.deepEqual(recolorColor(parseColor(colour), frost), parseColor(colour), colour);
  // Alpha is kept, so a light's tint stays as faint as it was.
  assert.deepEqual(recolorColor(parseColor('#ff8a2a12'), frost), [...recolorColor(parseColor('#ff8a2a'), frost).slice(0, 3), 0x12]);
  // Brightness holds to within the rounding of three channels, for every theme.
  for (const name of Object.keys(RECOLOR_THEMES)) {
    const stops = readRecolor(name).stops;
    for (const colour of ['#b8322f', '#f0772b', '#ffcc4d', '#2f5fb3', '#5aa83a', '#120a1f', '#fbeaff', '#3b2a8c', '#7a4a1c']) {
      const from = parseColor(colour), to = recolorColor(from, stops);
      assert.ok(Math.abs(light(to) - light(from)) <= 1000, `${name} moves ${colour} from brightness ${light(from)} to ${light(to)}`);
    }
  }
});

test('a recolour changes palette colours and nothing else, and leaves what is drawn as drawn', async () => {
  const kept = { 'wall-torch': { holder: 'k h J I i B b w' }, 'stone-portal': { arch: 'o S s t j' }, 'frost-nova': undefined, 'fluid-blast': undefined,
    potion: { flask: 'k h H' }, portal: { underlay: 'k u v', overlay: 't g' }, geode: { underlay: 'K q r R g h u v' } };
  for (const [name, expected] of Object.entries(kept)) {
    const { source, recipe } = await preset(name), { recipe: made, recolored, warning } = recolorRecipe(recipe, source, 'poison');
    assert.equal(warning, undefined);
    assert.deepEqual(recolored.kept, expected, name);
    assert.equal(/^Kept as drawn: /.test(recolored.hint ?? ''), expected !== undefined, name);
    assert.equal(/Left grey: /.test(recolored.hint ?? ''), recolored.grey !== undefined, name);
    // Every frame, symbol and animation is the object it was: the drawing is untouched.
    for (const key of Object.keys(recipe)) if (key !== 'palette') assert.deepEqual(made[key], recipe[key], `${name}.${key}`);
    assert.deepEqual(Object.keys(made.palette), Object.keys(recipe.palette));
    const left = new Set(Object.values(expected ?? {}).flatMap(keys => keys.split(' '))), changed = new Set(recolored.changed.split(' '));
    for (const [key, value] of Object.entries(recipe.palette)) {
      if (!changed.has(key)) { assert.equal(made.palette[key], value, `${name}.${key} is as written`); continue; }
      assert.ok(!left.has(key), `${name}.${key} is kept`);
      assert.notEqual(made.palette[key], value);
      assert.equal(parseColor(made.palette[key])[3], parseColor(value)[3], `${name}.${key} keeps its alpha`);
    }
    assert.ok(changed.size > 2, `${name} changes its effect's colours`);
  }
});

test('sprites, +name and -name choose what follows the theme', async () => {
  const { source, recipe } = await preset('ice-crystal');
  const keptBy = request => recolorRecipe(recipe, source, request).recolored.kept;
  assert.deepEqual(keptBy('arcane'), { rock: 'K q r R', ice: 'o d a c b' });
  assert.deepEqual(keptBy('arcane +ice'), { rock: 'K q r R' });
  assert.deepEqual(keptBy('arcane +ice +K'), { rock: 'q r R' });
  assert.equal(keptBy('arcane sprites'), undefined);
  assert.deepEqual(keptBy('arcane sprites -rock'), { rock: 'K q r R' });
  // A key kept by name stays as written, wherever the effect uses it.
  const { recipe: made, recolored } = recolorRecipe(recipe, source, 'arcane -G');
  assert.equal(made.palette.G, recipe.palette.G);
  assert.ok(!recolored.changed.split(' ').includes('G'));
  assert.match(recolorRecipe(recipe, source, 'arcane').recolored.hint, /^Kept as drawn: the colours only rock, ice use\. "arcane sprites" recolours what is drawn too, and "arcane \+rock" that one alone\.$/);
  throwsAt(() => recolorRecipe(recipe, source, 'arcane +gem', '--recolor'), '--recolor', /\+gem names no palette key and nothing drawn: this effect's palette keys are K R r q .* and it draws rock, ice$/);
  throwsAt(() => recolorRecipe(recipe, source, 'arcane -gem'), 'recolor', /-gem names no palette key and nothing drawn/);
});

test('a sprite from another document is drawn, unless that document is an effect', async () => {
  // A hero drawn from a pose source keeps its colours, which the compiler gave keys of their own.
  const hero = await preset('hero-magic'), heroMade = recolorRecipe(hero.recipe, hero.source, 'fire');
  const added = Object.keys(hero.recipe.palette).filter(key => !Object.hasOwn(hero.source.palette, key));
  assert.ok(added.length > 8);
  assert.deepEqual(heroMade.recolored.kept, { hero: added.join(' ') });
  assert.deepEqual(heroMade.recolored.changed.split(' ').sort(), ['b', 'c', 'v']);
  // An explosion compiled from a fluid source is the effect itself, so the colours it brings follow.
  const blast = await preset('fluid-blast'), blastMade = recolorRecipe(blast.recipe, blast.source, 'frost');
  assert.equal(blastMade.recolored.kept, undefined);
  assert.equal(blastMade.recolored.changed, 'W y o r R');
  assert.ok(!Object.hasOwn(blast.source.palette, 'R'), 'R came with the explosion');
});

test('a colour given by value follows the theme, in an operation and in a remap', async () => {
  const { source } = await preset('teleport-in'), edited = structuredClone(source), effect = Object.values(edited.effects)[0];
  effect.emitters[0].trail.color = '#ff8a2a';
  effect.emitters[2].tint[1] = '#ffcc4d';
  const recipe = compilePreset(edited).recipe, { recipe: made, recolored } = recolorRecipe(recipe, edited, 'frost');
  assert.ok(recolored.values > 0);
  const colours = value => { const seen = new Set(); for (const frame of value.frames) for (const op of frame.ops ?? []) { if (typeof op.color === 'string' && op.color.startsWith('#')) seen.add(op.color); for (const to of Object.values(op.remap ?? {})) if (to.startsWith('#')) seen.add(to); } return [...seen].sort(); };
  assert.deepEqual(colours(recipe), ['#ff8a2a', '#ffcc4d']);
  assert.deepEqual(colours(made), ['#54bde3', '#91e3f8']);
  // The source recipe is not written to.
  assert.deepEqual(colours(recipe), ['#ff8a2a', '#ffcc4d']);
});

// Asked for an arcane comet, an agent compiled the meteor in arcane and then set its four smoke greys by hand: a
// theme leaves greys grey, and nothing said so or took a word to change it.
test('a figure lit by an effect\'s light keeps its own colours under the light of the theme', () => {
  const source = {
    format: 'pixelforge-fx', version: 1, name: 'lit', width: 48, height: 32,
    palette: { W: '#fff0b0', V: '#ff9a3c', o: '#201020', g: '#e8b530', s: '#6a7890' },
    symbols: { lamp: Array(5).fill('WWWWW'), figure: ['oooooo', ...Array(6).fill('ossggo'), 'oooooo'] },
    effects: { glow: {
      frames: 4, edges: ['left', 'right', 'top', 'bottom'], residue: true,
      emitters: [{ name: 'figure', at: [30, 12], burst: 1, start: 0, sprite: { symbol: 'figure', draw: true } }, { at: [22, 14], burst: 1, life: 4, shapes: ['lamp'] }],
      shine: { keys: { W: 1 }, reach: 34, light: 'V' }
    } }
  };
  const { recipe } = compileEffects(source), { recipe: frost, recolored } = recolorRecipe(recipe, source, 'frost');
  const lit = Object.keys(recipe.palette).filter(key => !Object.hasOwn(source.palette, key));
  assert.ok(lit.length > 1, lit.join(' '));
  assert.equal(frost.palette.g, source.palette.g, 'the figure is kept as drawn');
  assert.deepEqual([...recolored.changed.split(' ')].filter(key => lit.includes(key)), [], 'a made colour is not named as the source\'s');
  // The recoloured recipe is what the source gives with the theme's light written in by hand.
  const byHand = compileEffects({ ...source, palette: Object.fromEntries(Object.keys(source.palette).map(key => [key, frost.palette[key]])) }).recipe;
  assert.deepEqual(renderProject(frost).frames.map(frame => [...frame.data]), renderProject(byHand).frames.map(frame => [...frame.data]));
});

test('greys stay grey, the reply names them, and "greys" or +key gives them the cast of the theme', async () => {
  const { source, recipe } = await preset('meteor'), rgb = value => parseColor(value).slice(0, 3), reply = request => recolorRecipe(recipe, source, request);
  const plain = reply('arcane'), tinted = reply('arcane greys'), one = reply('arcane +l');
  assert.deepEqual([plain.recolored.changed, plain.recolored.grey, plain.recolored.hint], ['r o y W', 's g l k', 'Left grey: s g l k. "arcane greys" tints them too, and "arcane +s" one alone.']);
  assert.deepEqual([tinted.recolored, one.recolored.changed, one.recolored.grey], [{ theme: 'arcane', changed: 'r o y W s g l k' }, 'r o y W l', 's g k']);
  for (const key of ['s', 'g', 'l', 'k']) {
    const was = rgb(recipe.palette[key]), now = rgb(tinted.recipe.palette[key]);
    assert.deepEqual(rgb(plain.recipe.palette[key]), was, key);
    // Half way to the theme's colour of the same brightness: a cast, with the brightness it had.
    assert.ok(now[1] < now[0] && now[1] < now[2], `${key} takes arcane's purple`);
    assert.ok(Math.abs(light(now) - light(was)) < 3000, `${key} keeps its brightness`);
  }
  assert.deepEqual(['s', 'g', 'l', 'k'].map(key => tinted.recipe.palette[key]), ['#714288', '#a16cb3', '#cc9fd4', '#4a275f']);
  assert.deepEqual(rgb(one.recipe.palette.l), rgb(tinted.recipe.palette.l));
  assert.deepEqual(rgb(one.recipe.palette.s), rgb(recipe.palette.s));
  // The reply lists the greys the word would tint, and no other: white, black and a colour with no alpha have no
  // cast to take, and most presets have one of them.
  const lists = { 'coin-sparkle': [undefined, 'W'], 'electric-arc': [undefined, 'W z'], 'forest-waterfall': [undefined, 'W N'], 'campfire-stones': ['s S', 'z'] };
  for (const [name, [expected, plainly]] of Object.entries(lists)) {
    const made = await preset(name), asked = recolorRecipe(made.recipe, made.source, 'frost'), all = recolorRecipe(made.recipe, made.source, 'frost greys');
    assert.equal(asked.recolored.grey, expected, name);
    assert.equal(all.recolored.grey, undefined, name);
    for (const key of expected?.split(' ') ?? []) assert.notEqual(all.recipe.palette[key], made.recipe.palette[key], `${name}.${key}`);
    for (const key of plainly.split(' ')) assert.equal(all.recipe.palette[key], made.recipe.palette[key], `${name}.${key}`);
  }
  // A coloured key is as it was without the word, and a tint goes no further than the theme's colour.
  for (const key of ['r', 'o', 'y']) assert.equal(tinted.recipe.palette[key], plain.recipe.palette[key], key);
  assert.deepEqual(recolorColor([128, 128, 128, 200], readRecolor('frost').stops), [128, 128, 128, 200]);
  const cast = recolorColor([128, 128, 128, 200], readRecolor('frost').stops, true);
  assert.ok(cast[2] > cast[0] && cast[3] === 200);
  throwsAt(() => readRecolor('frost greyish', '--recolor'), '--recolor', /"greyish" is not something a recolour takes after its theme: sprites recolours what is drawn as well, greys tints the greys/);
});

test('only effects take a theme, and a recolour that changes nothing says so', async () => {
  assert.deepEqual(RECOLOR_FORMATS, ['pixelforge-fx', 'pixelforge-fluid', 'pixelforge-wave', 'pixelforge-crystal']);
  const coin = await preset('coin');
  throwsAt(() => recolorRecipe(coin.recipe, coin.source, 'frost', '--recolor'), '--recolor', /a recolour themes an effect: a pixelforge-fx, pixelforge-fluid, pixelforge-wave or pixelforge-crystal source, or a preset of one\. Other art changes colour by its palette/);
  const grey = { format: 'pixelforge-wave', version: 1, name: 'probe', width: 8, height: 4, palette: { a: '#fff', b: '#888', z: 'transparent' }, effects: { loop: { frames: 16, duration: 60,
    sources: [{ kind: 'directional', at: [0, 0], angle: 0, wavelength: 8, amplitude: 0.4, cycles: 1 }], look: { colors: ['a'], thresholds: [0.15], negative: ['b'] } } } };
  const made = compileAction(grey, { recolor: 'fire', call: 'cli' });
  const hint = 'Left grey: b. "fire greys" tints them too, and "fire +b" one alone.';
  assert.deepEqual(made.recolored, { theme: 'fire', changed: '', grey: 'b', hint });
  assert.deepEqual(made.warnings, [`--recolor: no colour changed. ${hint}`]);
  // Asked to, greys take the theme's cast (white is white in every theme), and a theme the colours already are
  // changes nothing.
  assert.deepEqual([compileAction(grey, { recolor: 'fire greys' }).recolored, compileAction(grey, { recolor: 'fire greys' }).warnings], [{ theme: 'fire', changed: 'b' }, []]);
  const fiery = { ...grey, palette: { ...grey.palette, a: RECOLOR_THEMES.fire.at(-1), b: RECOLOR_THEMES.fire[0] } };
  assert.deepEqual(compileAction(fiery, { recolor: 'fire' }).warnings, ['recolor: no colour changed. Its colours are the theme\'s already.']);
  const blank = { ...grey, palette: { a: '#fff', b: '#000', z: '#00000000' } };
  assert.deepEqual(compileAction(blank, { recolor: 'fire greys' }).warnings, ['recolor: no colour changed. It has only the white and black every theme keeps.']);
  // A shipped fire in fire: the reason first, then what else the request could take.
  const blast = await preset('explosion');
  assert.equal(recolorRecipe(blast.recipe, blast.source, 'fire', '--recolor').warning, '--recolor: no colour changed. Its colours are the theme\'s already. Left grey: s S k. "fire greys" tints them too, and "fire +s" one alone.');
  assert.equal(compileAction(grey, {}).recolored, undefined);
  // With size and frames, the theme is on the recipe those shape.
  const torch = await preset('wall-torch'), small = compileAction(torch.source, { recolor: 'frost', frames: 8, size: '48x64' });
  assert.deepEqual([small.made.width, small.made.height, small.made.frames, small.recolored.theme], [48, 64, 8, 'frost']);
  assert.equal(small.recipe.palette.y, recolorRecipe(torch.recipe, torch.source, 'frost').recipe.palette.y);
});

test('every effect preset takes every theme', async () => {
  const themes = Object.keys(RECOLOR_THEMES);
  let count = 0;
  for (const entry of await presetEntries()) {
    if (!['fx', 'fluid', 'wave', 'crystal'].includes(entry.kind) || !['coin-sparkle', 'drip', 'shield', 'slime', 'interference', 'snowflakes', 'torch', 'water'].includes(entry.name)) continue;
    const { source, recipe } = await preset(entry.name);
    for (const theme of themes) {
      const made = recolorRecipe(recipe, source, theme).recipe;
      for (const [key, value] of Object.entries(made.palette)) if (value !== 'transparent') assert.equal(parseColor(value)[3], parseColor(recipe.palette[key])[3]);
    }
    count++;
  }
  assert.equal(count, 8);
});

// The hash of every RGBA frame of a few presets in a theme, in test/goldens/recolor.json: node scripts/goldens.mjs
// recolor draws any that changed, before and after. A theme's colours change only deliberately.
golden.test('reviewed recolours render exactly', async () => {
  for (const [name, request] of [['wall-torch', 'frost'], ['frost-nova', 'poison'], ['stone-portal', 'fire'], ['potion', 'blood'], ['fireball-explosion', 'arcane'], ['ice-crystal', 'holy +ice'], ['portal', 'spirit'], ['geode', '#2ecc71']]) {
    const { source, recipe } = await preset(name), made = recolorRecipe(recipe, source, request).recipe;
    const digest = createHash('sha256').update(Buffer.concat(renderProject(made).frames.map(frame => Buffer.from(frame.data)))).digest('hex');
    golden.equal(`${name} ${request}`, digest, { recipe: made });
  }
});

test('compile --recolor and gif --recolor write the themed effect and say what changed', async t => {
  const dir = await temp(t);
  const made = cli(dir, 'compile', '--preset', 'wall-torch', '--recolor', 'frost', '--out', 'torch.json');
  assert.equal(made.status, 0, made.stderr);
  const reply = JSON.parse(made.stdout), recipe = JSON.parse(await readFile(path.join(dir, 'torch.json'), 'utf8')), torch = await preset('wall-torch');
  assert.deepEqual(reply.recolored, recolorRecipe(torch.recipe, torch.source, 'frost').recolored);
  assert.deepEqual(reply.recolored.kept, { holder: 'k h J I i B b w' });
  assert.deepEqual(recipe.palette, recolorRecipe(torch.recipe, torch.source, 'frost').recipe.palette);
  const gif = cli(dir, 'gif', '--preset', 'wall-torch', '--recolor', 'poison sprites', '--out', 'torch.gif');
  assert.equal(gif.status, 0, gif.stderr);
  assert.equal(JSON.parse(gif.stdout).recolored.theme, 'poison');
  assert.equal(JSON.parse(gif.stdout).recolored.kept, undefined);
  for (const [args, pattern] of [
    [['compile', '--preset', 'wall-torch', '--recolor', 'frosty', '--out', 'no.json'], /--recolor: no theme named "frosty"; did you mean "frost"\?/],
    [['compile', '--preset', 'coin', '--recolor', 'frost', '--out', 'no.json'], /--recolor: a recolour themes an effect/],
    [['compile', '--preset', 'hero', '--recolor', 'frost', '--expand'], /--animation, --slices, --recolor and --name go with a compile that writes a recipe/],
    [['gif', path.join(dir, 'torch.json'), '--recolor', 'frost', '--out', 'no.gif'], /--recolor: a recolour themes an effect/]
  ]) {
    const refused = cli(dir, ...args);
    assert.equal(refused.status, 1);
    assert.match(JSON.parse(refused.stderr).error, pattern);
  }
});

test('MCP pixel_compile recolours a preset or a source', async t => {
  const dir = await temp(t), input = new PassThrough(), output = new PassThrough(), waiting = new Map();
  let buffer = '', id = 0;
  output.on('data', chunk => { buffer += chunk; for (let end; (end = buffer.indexOf('\n')) !== -1; buffer = buffer.slice(end + 1)) {
    const message = JSON.parse(buffer.slice(0, end)); waiting.get(message.id)?.(message);
  } });
  startMCP({ input, output, root: dir, directory: dir }); t.after(() => input.end());
  const call = (method, params) => new Promise(resolve => { waiting.set(++id, resolve); input.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  await call('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'recolor-test', version: '1' } });
  const torch = await preset('wall-torch');
  const made = JSON.parse((await call('tools/call', { name: 'pixel_compile', arguments: { preset: 'wall-torch', recolor: 'frost' } })).result.content[0].text);
  assert.deepEqual(made.recolored, recolorRecipe(torch.recipe, torch.source, 'frost').recolored);
  const sent = JSON.parse((await call('tools/call', { name: 'pixel_compile', arguments: { source: torch.source, recolor: 'spirit sprites', frames: 8 } })).result.content[0].text);
  assert.deepEqual([sent.frames, sent.recolored.theme, sent.recolored.kept], [8, 'spirit', undefined]);
  const refused = await call('tools/call', { name: 'pixel_compile', arguments: { preset: 'wall-torch', recolor: 'plasma' } });
  assert.equal(refused.result.isError, true);
  assert.match(refused.result.content[0].text, /no theme named \\"plasma\\"\. Give a theme/);
});

test('a build entry compiles in a theme, and a colour its palette sets stays as set', async t => {
  const dir = await temp(t);
  const manifest = entries => writeFile(path.join(dir, 'pixelbolt.build.json'), JSON.stringify({ entries }));
  await manifest([
    { name: 'frost', preset: 'wall-torch', compile: { recolor: 'frost', frames: 4 }, outputs: [{ bundle: 'out/frost' }] },
    { name: 'poison', preset: 'wall-torch', compile: { recolor: 'poison', frames: 4 }, palette: { W: '#ff00ff' }, outputs: [{ bundle: 'out/poison' }] }
  ]);
  const result = await build(dir, {});
  assert.deepEqual(result.failed ?? [], []);
  const torch = await preset('wall-torch'), palette = async name => JSON.parse(await readFile(path.join(dir, 'out', name, 'wall-torch.pixel.json'), 'utf8')).palette;
  assert.deepEqual(await palette('frost'), recolorRecipe(torch.recipe, torch.source, 'frost').recipe.palette);
  assert.deepEqual(await palette('poison'), { ...recolorRecipe(torch.recipe, torch.source, 'poison').recipe.palette, W: '#ff00ff' });
  // A theme the manifest misspells is refused where it is written, before anything is made.
  await manifest([{ name: 'bad', preset: 'wall-torch', compile: { recolor: 'frosty' }, outputs: [{ bundle: 'out/bad' }] }]);
  await assert.rejects(build(dir, {}), error => error.path === 'entries.bad.compile.recolor' && /did you mean "frost"/.test(error.message));
  await manifest([{ name: 'bad', preset: 'wall-torch', compile: { recolor: 'frost +nothing' }, outputs: [{ bundle: 'out/bad' }] }]);
  const failed = (await build(dir, {})).failed;
  assert.deepEqual(failed.map(item => [item.entry, item.path]), [['bad', 'entries.bad.compile.recolor']]);
});
