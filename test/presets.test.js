import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { skillFiles } from '../src/skill.js';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import { STILLS, presetEntries, presetReply, listPresets, briefListing, findListing, findParts, partsMenu, namedLike, presetWords, findPreset, loadPreset, presetPart, effectSource, COMPILERS, PRESET_MEANINGS, FIND_NOTE, PARTS_NOTE } from '../src/presets.js';
import { PARTS } from '../src/preset-parts.js';
import { renderProject } from '../src/core.js';

const root = fileURLToPath(new URL('../', import.meta.url));

test('past its time budget the listing names the remaining presets without measuring them', async () => {
  const listing = await listPresets({ budget: -1 }), { presets, note } = listing, entries = await presetEntries();
  assert.deepEqual(presets, entries.map(entry => ({ name: entry.name, kind: entry.kind, file: `examples/${entry.file}`, unmeasured: true })));
  assert.match(note, new RegExp(`^${entries.length} presets were listed without measuring them`));
  // A line each, they say so, and the note stays; a preset that fails to compile says why.
  const brief = briefListing(listing);
  assert.deepEqual(brief.presets, Object.fromEntries(entries.map(entry => [entry.name, `${entry.kind}; not measured, to keep this call short`])));
  assert.equal(brief.note, note);
  assert.deepEqual(briefListing({ guide: 'g', presets: [{ name: 'broken', kind: 'fx', file: 'examples/broken.fx.json', error: 'fx.width: expected 1 to 256' }] }).presets, { broken: 'fx; fails to compile: fx.width: expected 1 to 256' });
});

test('brief search keeps an exact name, failed measurements, themes and a way forward on a miss', () => {
  const list = { presets: ['torch-l', 'torch-s', 'torch-m', 'torch-wall', 'torch-top', 'torch'].map(name => ({
    name, kind: 'fluid', unmeasured: true
  })) };
  list.presets[5].error = 'bad source';
  const brief = query => findListing(list, query, '--find', list.presets, { brief: true });
  const torch = brief('TORCH');
  assert.deepEqual(Object.keys(torch.presets), ['torch', 'torch-l', 'torch-s', 'torch-m']);
  assert.equal(torch.more, 2);
  assert.match(torch.presets.torch, /fails to compile: bad source/);
  assert.match(torch.presets['torch-l'], /not measured/);
  const blue = brief('blue torch');
  assert.deepEqual(Object.keys(blue.recolor), Object.keys(blue.presets));
  assert.equal(blue.recolor['torch-l'], 'blue');
  assert.equal(brief('red').theme, 'red');
  const miss = brief('woodpecker');
  assert.deepEqual(Object.keys(miss), ['guide']);
  assert.match(miss.guide, /pixelbolt help draw sheet/);
  assert.deepEqual(brief('shards').parts, { 'flying shards': 'ice-spells:impact' });
  assert.deepEqual(brief('gas').relatedKinds.fluid, ['torch-l', 'torch-s', 'torch-m', 'torch-wall']);
});

test('brief search gives the exact playback clock of a clip in either order', () => {
  const item = (name, clip) => ({
    name, kind: 'poses', size: '24x32', frames: 17, plays: 'loops and one-shots', colors: 7,
    animations: { [clip]: '5 frames, one-shot', idle: '12 frames, loop' },
    durations: { [clip]: 425, idle: 1230 }, for: 'Small character.'
  });
  const ranger = item('four-way-ranger','aim_Right');
  const lookup = (text, ...presets) => findListing({ presets }, text, 'find', presets, { brief: true });
  const aim = { presets: { 'four-way-ranger': 'poses, 24x32, 5 frames, one-shot, 425 ms' }, animation: 'aim_Right' };
  for (const q of ['four way ranger AIM right', 'aim_Right four-way-ranger', 'FOUR-WAY-RANGER/aim-right']) {
    assert.deepEqual(lookup(q, ranger, item('aim', 'run')), aim);
  }
  const whole = item('four-way-ranger-aim-right','wave');
  const preset = lookup('four-way-ranger aim-right', ranger, whole);
  assert.equal(Object.keys(preset.presets)[0], whole.name);
  assert.equal(preset.animation, undefined);
  assert.equal(lookup('aim four-way-ranger', ranger).animation, undefined);
  assert.equal(lookup('fox walk', item('fox','walk'), item('walk','fox')).animation, undefined);
  assert.equal(lookup('fox walk', { name:'fox', kind:'poses', unmeasured:true }).animation, undefined);
  assert.equal(lookup('fox walk', { ...item('fox','walk'), durations: {} }).animation, undefined);
  assert.equal(lookup('ground default', { ...item('ground','default'), kind:'autotile' }).animation, undefined);
});

test('brief clips allow file descriptions and common verbs after checking exact names', () => {
  const item = (name, clip) => ({
    name, kind: 'poses', size: '32x24', frames: 6, plays: 'loop', colors: 5,
    animations: { [clip]: '6 frames, loop' }, durations: { [clip]: 420 }
  });
  const lookup = (query, ...presets) => findListing({ presets }, query, '--find', presets, { brief: true });
  const fox = item('fox', 'run'), runner = item('running-fox', 'bob');
  const expected = { presets: { fox: 'poses, 32x24, 6 frames, loop, 420 ms' }, animation: 'run' };
  for (const query of ['a running fox GIF', 'fox-run.gif', 'fox runs', 'fox run sprite sheet', 'pixel art fox run loop']) {
    assert.deepEqual(lookup(query, fox), expected);
  }
  for (const query of ['running fox', 'running fox.png']) {
    const whole = lookup(query, fox, runner);
    assert.equal(Object.keys(whole.presets)[0], runner.name);
    assert.equal(whole.animation, undefined);
  }
  const exact = item('fox', 'running');
  exact.animations.run = '3 frames, loop';
  exact.durations.run = 210;
  assert.equal(lookup('fox running.gif', exact).animation, 'running');
  assert.equal(lookup('a running fox GIF', { ...fox, durations: {} }).animation, undefined);
  assert.equal(lookup('walking sprite-walk', item('sprite-walk', 'walk')).animation, 'walk');
  assert.equal(lookup('mage casting down', item('mage', 'cast-down')).animation, 'cast-down');
  assert.equal(lookup('walk hero.gif', item('walk', 'hero'), item('hero', 'walk')).animation, undefined);
});

test('brief search preserves measured timing, names with numbers, and ambiguous or unknown owners', () => {
  const item = (name, clip, kind = 'poses') => ({
    name, kind, size: '32x24', frames: 6, plays: 'loop', colors: 5,
    animations: { [clip]: '6 frames, loop' }, durations: { [clip]: 420 }
  });
  const lookup = (text, ...entries) => findListing({ presets: entries }, text, 'find', entries, { brief: true });
  const fox = item('fox', 'run');
  for (const text of ['a 32×24 running fox', 'run fox 48 x 32 px', 'fox runs at 12fps', '8-frame fox run GIF',
    'fox run at 2x scale', 'running fox in place', 'fox run 500 ms', 'fox run frames 4']) {
    assert.deepEqual(lookup(text, fox), {
      presets: { fox: 'poses, 32x24, 6 frames, loop, 420 ms' }, animation: 'run'
    });
  }
  const variant = item('fox-32x32', 'run'), head = item('fox-run-12fps', 'walk');
  assert.ok(lookup('fox 32x32 run.gif', fox, variant).presets[variant.name]);
  assert.equal(lookup('fox run 12fps.png', fox, head).animation, undefined);
  assert.equal(lookup('fox run 12', fox).animation, undefined);
  assert.equal(lookup('fox running left', fox).animation, undefined);
  const mage = item('four-way-mage', 'cast-left');
  assert.equal(lookup('mage casting to the left', mage).animation, 'cast-left');
  assert.equal(lookup('mage cast left', mage, item('iso-mage', 'cast-left', 'stack')).animation, undefined);
  assert.equal(lookup('mage cast left', mage, { name: 'mage', kind: 'poses', unmeasured: true }).animation, undefined);
  const flame = item('flame', 'flame-45', 'fx');
  assert.equal(lookup('flame 45 degrees', flame).animation, 'flame-45');
  assert.equal(lookup('flame 90', flame).animation, undefined);
  assert.equal(lookup('a bat with a sword', item('hero-sword', 'wave')).presets, undefined);
  assert.equal(lookup('cat sleeping on a window', item('frost-window', 'loop')).presets, undefined);
});

test('brief projectile headings use measured screen angles after literal names', async () => {
  const { aimedAnimation, drawSearch } = await import('../src/preset-catalog.js');
  const item = (name, base, kind = 'fx') => {
    const keys = Array.from({ length: 8 }, (_, i) => base + '-' + i * 45);
    return { name, kind, size: '64x64', frames: 64, plays: 'loop', colors: 5,
      animations: Object.fromEntries(keys.map(key => [key, '8 frames, loop'])),
      durations: Object.fromEntries(keys.map(key => [key, 480])) };
  };
  const fire = item('fireball', 'fireball'), ice = item('ice-spells', 'projectile');
  const custom = item('fireball', 'fireball', 'poses');
  const search = (text, all = [fire, ice]) => findListing({ presets: all }, text, '--find', all, { brief: true });
  const dirs = ['right', 'southeast', 'down', 'down-left', 'west', 'nw', 'up', 'northeast'];
  for (const [i, dir] of dirs.entries()) {
    assert.equal(search('fireball flying ' + dir).animation, 'fireball-' + i * 45);
    assert.equal(search(dir + ' ice projectile').animation, 'projectile-' + i * 45);
    assert.equal(search('ice spell projectile ' + dir + '.apng').animation, 'projectile-' + i * 45);
  }
  assert.equal(search('fireball right', [custom]).animation, undefined);
  assert.equal(search('fireball right up').animation, undefined);
  assert.equal(search('fireball 30').animation, undefined);
  assert.equal(search('fireball left', [fire, item('fireball-left', 'flash')]).animation, undefined);
  const clipped = { ...fire, animations: { 'fireball-0': '8 frames, loop' } };
  const ask = q => drawSearch(q, [clipped]);
  assert.equal(await aimedAnimation('fireball', 'right', ask), 'fireball-0');
  assert.equal(await aimedAnimation('fireball', 'left', ask), 'left');
  assert.equal(await aimedAnimation('fireball', 'rightward', ask), 'rightward');
  const literal = { ...fire, animations: { ...fire.animations, right: '2 frames, loop' },
    durations: { ...fire.durations, right: 140 } };
  assert.equal(search('fireball right', [literal]).animation, 'right');
  assert.equal(await aimedAnimation('fireball', 'right', q => drawSearch(q, [literal])), 'right');
});

test('short clip names reach their measured owner even when another preset matches by keyword', async () => {
  for (const [find, owner, key] of [
    ['ice spell impact', 'ice-spells', 'impact'], ['isometric cannon fire 90 degrees', 'iso-cannon', 'fire-90'],
    ['villager walking southwest', 'iso-villager', 'walk-sw'], ['water tiles', 'iso-tiles', 'water']
  ]) {
    const reply = await presetReply({ find, brief: true });
    assert.equal(reply.animation, key);
    assert.deepEqual(Object.keys(reply.presets), [owner]);
    assert.match(reply.presets[owner], /, \d+ ms$/);
  }
});

test('the catalog distinguishes fully opaque clips from mixed and partly transparent ones', async () => {
  const { projectFacts } = await import('../src/presets.js');
  const { isFacts } = await import('../src/preset-catalog.js');
  const entry = { name: 'test', kind: 'recipe' };
  const clip = frames => ({ frames, loop: true, duration: 80 * frames.length });
  const animations = { solid: clip([1]), partial: clip([2]), open: clip([0, 1]) };
  const frames = [0, 255, 254].map(a => ({ data: Uint8ClampedArray.of(20, 30, 40, a) }));
  const facts = projectFacts(entry, {}, { width: 1, height: 1, frames, animations });
  assert.deepEqual(facts.opaque, ['solid']);
  assert.ok(isFacts(facts));
  assert.ok(!isFacts({ ...facts, opaque: ['missing'] }));
  assert.ok(!isFacts({ ...facts, opaque: true }));
});

test('a movement or weak mention in a brief query cannot stand in for the subject', () => {
  const presets = ['faceted-crane', 'sprite-walk', 'slime-idle', 'slime', 'potion', 'wall-torch']
    .map(name => ({ name, kind: 'poses', unmeasured: true }));
  const lookup = (query, brief = true) => findListing({ presets }, query, '--find', presets, { brief });
  for (const query of ['frog walk', 'a walking otter', 'idling bat', 'glowing robot icon']) {
    const miss = lookup(query);
    assert.equal(miss.presets, undefined);
    assert.match(miss.guide, /help draw sheet/);
  }
  const face = lookup('smiling face');
  assert.equal(face.presets, undefined);
  assert.deepEqual(face.relatedByKeyword, ['faceted-crane']);
  assert.deepEqual(Object.keys(lookup('glowing potion icon').presets), ['potion']);
  assert.equal(Object.keys(lookup('idle slime').presets)[0], 'slime-idle');
  assert.ok(lookup('walk').presets['sprite-walk']);
  assert.ok(lookup('frog walk', false).presets['sprite-walk']);
});

test('a list of names never measures and a brief name lookup measures only its matches', async () => {
  const names = await presetReply({ brief: true }, { onCatalog: () => assert.fail('opened the measurement catalog') });
  const entries = await presetEntries();
  assert.deepEqual(Object.keys(names), ['kinds']);
  assert.deepEqual(Object.values(names.kinds).flat().sort(), entries.map(entry => entry.name).sort());
  const catalog = { presets: entries.map(entry => ({ ...entry, unmeasured: true })) };
  for (const { name, kind } of entries) {
    assert.ok(names.kinds[kind].includes(name));
    const hit = findListing(catalog, name, 'find', entries, { brief: true });
    assert.equal(Object.keys(hit.presets ?? {})[0], name);
  }
  const shot = await presetReply({ brief: true, find: 'campfire' }, { budget: -1 });
  assert.deepEqual(Object.keys(shot.presets), ['campfire', 'campfire-stones']);
  assert.match(shot.note, /^2 presets/);
  assert.match(shot.presets.campfire, /not measured/);
});

test('finding presets by words lists the names that hold the most of them, else the lines that do, else what the pieces of shipped effects draw', () => {
  const entry = (name, about) => ({ name, kind: 'fluid', file: `examples/${name}.fluid.json`, for: about, size: '8x8', frames: 2, plays: 'loop', colors: 3, animations: { main: '2 frames, loop' } });
  const listing = { guide: 'g', presets: [entry('campfire', 'Campfire: gas.'), entry('torch', 'Torch: a flame on a wall.'), entry('water-wheel', 'Water wheel.'), entry('splash', 'Splash: water.')] };
  const names = query => Object.keys(findListing(listing, query).presets ?? {});
  assert.deepEqual(names('fire'), ['campfire']);
  assert.deepEqual(names('a water WHEEL'), ['water-wheel']);
  assert.deepEqual(names('water'), ['water-wheel']);
  assert.deepEqual(names('flame'), ['torch']);
  assert.deepEqual(names('wall, gas'), ['campfire', 'torch']);
  // A word is found as written or without a plural or -ing ending, in a name as the start or end of a compound too,
  // and never inside another word: a wheel is no heel, and a splash is no ash.
  assert.deepEqual([names('Flames'), names('walls'), names('camp'), names('splashing'), names('the wheels')], [['torch'], ['torch'], ['campfire'], ['splash'], ['water-wheel']]);
  assert.deepEqual([names('heel'), names('ash'), names('lam')], [[], [], []]);
  assert.equal(findListing(listing, 'torch').presets.torch, briefListing(listing).presets.torch);
  // A search that finds nothing hands over what the pieces of shipped effects draw, for the next search, and the
  // look every draft is held to; it gave every preset by name, which agents called noise.
  assert.deepEqual(findListing(listing, 'knight'), { guide: 'No preset matches "knight". Presets are effects, simulations, tile sets and character rigs (pixel_help {"topic": "presets"}, pixelbolt presets, lists them). A picture (a character standing, a portrait, an icon, a prop, a building, a backdrop) or a new effect is best drawn in a script of your own, where you can run one, its frames packed with pixelbolt pack: pixel_help {"topic": "craft", "name": "Drawing freely"} (pixelbolt help craft "Drawing freely"). As a recipe it is typed as grids: read pixel_help {"topic": "craft", "name": "Drawing by hand"} (pixelbolt help craft "Drawing by hand") first, then examples/' + Object.entries(STILLS).map(([name, what]) => `${name}.json (${what})`).join(', ') + ', each also a preset name to ask for. As a recipe, anything animated that no preset covers, an effect or not (a pickup, an icon or a piece of UI that moves, a prop), is built from pieces of the shipped effects: pixel_help {"topic": "craft", "name": "New effects"} (pixelbolt help craft "New effects") has the steps. It is drawn large in its canvas, however small the request calls the thing: its fullest frame fills a fifth of the canvas, and render and inspect call one that fills little of it weak. Every draft of it, however it is made (a source compiled, or a recipe written by hand or by a script), is looked at beside shipped effects, eight drafts or more before one is delivered: pixel_inspect with "beside": ["shipped"] (pixelbolt inspect <recipe.json> --beside shipped --out <look.png>). What the pieces draw, each with the preset it is in; pixel_help {"topic": "presets", "find": "<one, as written>"} (pixelbolt presets --find "<one, as written>") says what to copy from it:', pieces: partsMenu() });
  // An icon or a building is a picture, and its search names the still to start from, preset or not.
  for (const words of ['interface ui button panel', 'hud', 'health bar']) assert.match(findListing(listing, words).picture, /"name": "Drawing by hand"\}.* "name": "rpg-interface"\} \(a panel, buttons and bars\)/);
  assert.match(findListing(listing, 'icons').picture, /"name": "Drawing by hand"\}.* "name": "tiny-dungeon"\}/);
  assert.equal(findListing(listing, 'torch').picture, undefined);
  assert.deepEqual(partsMenu().split('; '), PARTS.map(part => `${part.shows} (${part.from})`));
  assert.equal(findListing({ ...listing, note: 'n' }, 'torch').note, 'n');
  assert.throws(() => findListing(listing, '--'), /find: expected words/);
});

// A one-word search lists a bare preset beside the finished one whose name holds it. Asked for a wall torch, three of
// four agent jobs compiled `torch` from "Torch: gas." (PIXELBOLT-BUGS P-224), so the bare one says what it lacks and
// names the one to use.
test('a bare torch or campfire found by its name says what it lacks and names the finished preset', async () => {
  const shipped = ['torch', 'wall-torch', 'campfire', 'campfire-stones'];
  const listing = await listPresets({ only: entry => shipped.includes(entry.name), concurrency: 1, budget: Infinity });
  for (const [bare, finished] of [['torch', 'wall-torch'], ['campfire', 'campfire-stones']]) {
    const found = findListing(listing, bare).presets;
    assert.deepEqual(Object.keys(found), [bare, finished]);
    assert.match(found[bare], new RegExp(`; for a .+, use ${finished}\\.$`));
    assert.doesNotMatch(found[bare], /: gas\./);
    // Both words of the finished one's name still find it alone.
    assert.deepEqual(Object.keys(findListing(listing, finished.replace('-', ' ')).presets), [finished]);
  }
  assert.match(findListing(listing, 'torch').presets.torch, /no bracket, smoke or wall light/);
});

test('a search word that names a kind of preset has that kind\'s presets named beside the name matches', () => {
  const entry = (name, kind) => ({ name, kind, size: '8x8', frames: 4, plays: 'loop', colors: 3, for: `${name}.`, animations: { [name]: 4 } });
  const listing = { guide: 'g', presets: [entry('sand-gate', 'fluid'), entry('hut-fire', 'powder'), entry('lava-falls', 'powder'), entry('portal', 'wave'), entry('campfire', 'fluid')] };
  const sand = findListing(listing, 'sand');
  assert.deepEqual([Object.keys(sand.presets), sand.also], [['sand-gate'], 'Kinds of preset those words also name: powder: hut-fire, lava-falls.']);
  // A kind already among the matches is not named again, and a word that names no kind adds nothing.
  assert.equal(findListing(listing, 'portal').also, undefined);
  assert.equal(findListing(listing, 'campfire').also, undefined);
  // The shell measures only the presets a name matches; every preset's name and kind is passed beside them.
  assert.equal(findListing({ ...listing, presets: [listing.presets[0]] }, 'sand', 'find', listing.presets).also, sand.also);
});

// Asked for a poison nova, an arcane meteor and a blue torch, agents searched for those words, read "No preset
// matches" and drew each from nothing, small and flat, beside a shipped effect that a theme recolours pixel for pixel.
test('a search finds what its words mean, and a colour beside them is how to compile what it finds', async () => {
  const listing = await listPresets({ budget: Infinity }), find = query => findListing(listing, query), names = query => Object.keys(find(query).presets ?? {});
  const recolor = (preset, word) => `pixel_compile {"preset": "${preset}", "recolor": "${word}"} (pixelbolt compile --preset ${preset} --recolor ${word} --out <new.json>), the same effect pixel for pixel in that theme.`;
  // Another word for what a preset shows finds it, beside any preset of that name.
  assert.deepEqual([names('shockwave'), names('comet'), names('barrier'), names('tornado'), names('candle'), names('thunder')],
    [['frost-nova', 'dust-wave', 'fluid-blast', 'quarry-blast'], ['meteor'], ['shield'], ['vortex', 'magic-swirl'], ['torch', 'wall-torch'], ['lightning', 'lightning-pond', 'lightning-spells', 'lightning-strike', 'electric-arc']]);
  assert.deepEqual(names('ring'), ['ring-escape', 'frost-nova', 'shield', 'healing-circle']);
  // A ground zone is what the spell sets call an area: the set of that element, and the animation in it.
  assert.deepEqual([names('poison zone'), find('poison zone').animations], [['poison-spells'], 'Animations by that name: area in poison-spells. "animation": "<name>" on the compile (--animation <name>) keeps one alone.']);
  assert.ok(names('zone').includes('healing-circle') && names('aoe').includes('fire-spells') && names('hazard').length === names('zone').length);
  // Such a word is in a name only whole: light is not lightning, wind no windmill or window, and ash no splash.
  assert.deepEqual([names('light'), names('wind'), names('ash')], [['wall-torch', 'campfire-stones', 'lantern', 'teleport-in'], ['vortex', 'dust-wave', 'effects', 'flag'], ['quarry-blast']]);
  // A word that says nothing of which preset is left out: "level up" is no chimney smoke curling up.
  assert.deepEqual(names('a level up effect'), names('level'));
  assert.ok(names('level').includes('holy-spells') && !names('level').includes('chimney-smoke'));
  // A colour or an element beside a thing: the thing is found, and the reply says how to compile it so.
  const nova = find('poison nova');
  assert.deepEqual([nova.guide, Object.keys(nova.presets), nova.recolor], [FIND_NOTE, ['frost-nova'], `In poison colours: ${recolor('frost-nova', 'poison')}`]);
  assert.deepEqual([names('blue torch'), find('blue torch').recolor], [['torch', 'wall-torch'], `In blue colours: ${recolor('<name>', 'blue')}`]);
  assert.deepEqual([names('Torch, BLUE'), find('Torch, BLUE').recolor], [names('blue torch'), find('blue torch').recolor]);
  assert.deepEqual([names('arcane meteor'), find('arcane meteor').recolor], [['meteor'], `In arcane colours: ${recolor('meteor', 'arcane')}`]);
  // Only an effect takes a theme, so the reply names the ones that do when others are found beside them.
  assert.deepEqual([names('green slime'), find('green slime').recolor], [['slime', 'slime-burst', 'slime-idle'], `In green colours (slime, slime-burst: a theme recolours effects): ${recolor('<name>', 'green')}`]);
  // Made in that element already, those are the ones; said to be of it, they are found as they ship.
  assert.deepEqual([names('ice bolt'), find('ice bolt').recolor], [['ice-spells'], undefined]);
  assert.deepEqual([names('stone portal'), names('fire explosion'), names('frost shockwave')], [['stone-portal'], ['fire-explosion', 'fireball-explosion'], ['frost-nova']]);
  assert.deepEqual([names('water splash'), find('water splash').recolor, find('blue splash').recolor], [['crate-splash', 'rain-splash', 'splash'], undefined, undefined]);
  // With only such words the thing is the last that is in a name, else the last.
  assert.deepEqual([names('green fire'), names('holy light'), names('blue flame')], [names('fire'), ['holy-spells'], names('flame')]);
  assert.match(find('green fire').recolor, /^In green colours \(campfire, .*: a theme recolours effects\): pixel_compile \{"preset": "<name>", "recolor": "green"\}/);
  assert.equal(find('holy light').recolor, undefined);
  // One alone that is in a name is the thing, with nothing about colour.
  for (const word of ['fire', 'ice', 'smoke', 'poison', 'water', 'magic']) assert.deepEqual([names(word).length > 0, find(word).recolor], [true, undefined], word);
  // Otherwise a theme or a colour is one to compile in: what it means, any effect, or the presets of its element.
  assert.deepEqual([names('blood'), find('blood').recolor], [['crate-splash', 'rain-splash', 'splash', 'slime-burst', 'drip'], `In blood colours: ${recolor('<name>', 'blood')}`]);
  assert.deepEqual([names('blue'), find('blue').recolor], [names('water'), `Any effect preset compiles in blue colours: ${recolor('<name>', 'blue')}`]);
  assert.deepEqual([names('acid'), find('acid').recolor], [['poison-spells'], `Any effect preset compiles in acid colours: ${recolor('<name>', 'acid')}`]);
  const purple = find('purple');
  assert.deepEqual([Object.keys(purple), purple.recolor], [['guide', 'recolor'], `Any effect preset compiles in purple colours: ${recolor('<name>', 'purple')}`]);
  assert.match(purple.guide, /^No preset is named or described by "purple", a colour to compile an effect in\. Find the effect by what it shows/);
  // Nothing by the other words: every word is one to find, and a colour finds no character.
  assert.deepEqual([names('ice wizard'), find('ice wizard').recolor], [names('ice'), undefined]);
  const wizard = find('purple wizard');
  assert.deepEqual([wizard.presets, wizard.recolor], [undefined, undefined]);
  assert.match(wizard.guide, /^No preset matches "purple wizard".*start from a rig and redraw it/);
  // An animation inside a set is found by its name, and the reply says how to compile it alone.
  assert.deepEqual([names('leaves'), find('leaves').animations], [['effects'], 'Animations by that name: leaves in effects. "animation": "<name>" on the compile (--animation <name>) keeps one alone.']);
  assert.match(find('bolt').animations, /^Animations by that name: projectile-0 to projectile-315 in fire-spells, holy-spells, .*water-spells\./);
  assert.match(find('level up').animations, /buff in fire-spells, .*; buff, buff-back, buff-front in holy-spells, ice-spells; aura in hero-magic\./);
  assert.equal(find('torch').animations, undefined);
  // Every reply a search word may bring is one an agent reads in passing.
  for (const query of ['bolt', 'level up', 'poison nova', 'a liquid', 'fire']) assert.ok(Buffer.byteLength(JSON.stringify(find(query))) < 4096, query);
});

test('every other word for what presets show still finds a shipped preset, and none is a word a preset is named by alone', async () => {
  const listing = await listPresets({ budget: Infinity }), names = new Set(listing.presets.map(entry => entry.name));
  const searches = new Set([...PRESET_MEANINGS.values()].flat().map(search => search.join(' ')));
  for (const search of searches) assert.ok(Object.keys(findListing(listing, search).presets ?? {}).length, `"${search}" finds no preset`);
  for (const word of PRESET_MEANINGS.keys()) assert.ok(!names.has(word) || word === 'ember', `${word} is a preset's whole name`);
  assert.ok(PRESET_MEANINGS.size >= 100);
});

test('a shell measures only the presets a search lists by name, and every preset when a line or an animation decides', async () => {
  const every = await presetEntries(), named = query => namedLike(every, presetWords(query)).map(entry => entry.name);
  const listing = await listPresets({ budget: Infinity }), found = query => Object.keys(findListing(listing, query).presets ?? {});
  // Names settle these, so what is measured is what the full listing would have found.
  for (const query of ['torch', 'wall torch', 'poison nova', 'blue torch', 'comet', 'fire explosion', 'water wheel', 'tornado', 'stone portal', 'fire']) {
    const measured = named(query);
    assert.ok(measured.length > 0, query);
    assert.deepEqual(found(query).filter(name => !measured.includes(name)), [], query);
  }
  assert.deepEqual([named('poison nova'), named('comet'), named('blue torch')], [['frost-nova'], ['meteor'], ['torch', 'wall-torch']]);
  // A line or an animation's name decides these, and a miss has every name to list.
  for (const query of ['flame', 'bolt', 'ice bolt', 'leaves', 'a liquid', 'wizard', 'purple', 'blue']) assert.deepEqual(named(query), [], query);
});

test('finding a character lists the rigs, never the liquids that say they are not one, and a miss names the rigs to redraw', () => {
  const entry = (name, kind, about) => ({ name, kind, file: `examples/${name}.${kind}.json`, for: about, size: '8x8', frames: 2, plays: 'loop', colors: 3, animations: { main: '2 frames, loop' } });
  const listing = { guide: 'g', presets: [entry('honey', 'fluid', 'Honey: viscous liquid. A liquid, not a character.'), entry('pool', 'fluid', 'A simulated liquid, not a character.'),
    entry('hero', 'poses', 'A character rig whose motion templates make idle, walk.'), entry('fox', 'poses', 'A four-legged animal rig whose motion templates make walk, trot.'), entry('swing', 'poses', 'Posed parts: swing.')] };
  assert.deepEqual(Object.keys(findListing(listing, 'character').presets), ['hero']);
  assert.deepEqual(Object.keys(findListing(listing, 'a liquid').presets), ['honey', 'pool']);
  // The line an agent reads still says a liquid is not a character.
  assert.match(findListing(listing, 'honey').presets.honey, /not a character/);
  const miss = findListing(listing, 'wizard');
  assert.match(miss.guide, /^No preset matches "wizard".*in motion as a recipe, start from a rig and redraw it \(hero, fox: .*help craft "Characters"\)\. As a recipe, anything animated that no preset covers, an effect or not \(a pickup, an icon or a piece of UI that moves, a prop\), is built from pieces of the shipped effects: .+ eight drafts or more before one is delivered: .+ --beside shipped --out <look\.png>\)\. What the pieces draw, .+ says what to copy from it:$/);
  assert.deepEqual([miss.names, miss.pieces], [undefined, partsMenu()]);
});

test('one effect of a preset that holds several is its own small source, which compiles as the effect does in the set', async t => {
  assert.deepEqual([presetPart('ice-spells:impact'), presetPart('smoke-puff'), presetPart(undefined)], [{ name: 'ice-spells', effect: 'impact' }, { name: 'smoke-puff' }, { name: undefined }]);
  for (const [name, effect] of [['ice-spells', 'impact'], ['effects', 'sparks'], ['water', 'geyser'], ['fire-spells', 'buff']]) {
    const entry = await findPreset(name), { source } = await loadPreset(entry), cut = effectSource(entry, source, effect);
    const alone = COMPILERS[source.format]({ ...source, effects: { [effect]: source.effects[effect] } }), made = COMPILERS[source.format](cut);
    assert.deepEqual(Object.keys(cut.effects), [effect]);
    assert.deepEqual([made.recipe.frames, made.recipe.animations], [alone.recipe.frames, alone.recipe.animations], `${name}:${effect}`);
    // Only what the effect names is kept: fewer symbols than the set holds, and no colour that nothing kept uses.
    if (source.symbols) {
      assert.ok(Object.keys(cut.symbols).length < Object.keys(source.symbols).length, `${name}:${effect} keeps ${Object.keys(cut.symbols).length} of ${Object.keys(source.symbols).length} symbols`);
      assert.ok(Object.keys(cut.palette).every(key => Object.hasOwn(source.palette, key)) && Object.keys(cut.palette).length <= Object.keys(source.palette).length);
    } else assert.deepEqual(cut, { ...source, effects: { [effect]: source.effects[effect] } });
    assert.deepEqual(source.effects[effect], cut.effects[effect]);
  }
  // A preset with one effect gives it whole; one with no effects, or without the one named, says what it holds.
  const puff = await findPreset('smoke-puff'), puffSource = (await loadPreset(puff)).source;
  assert.deepEqual(effectSource(puff, puffSource, 'smoke-puff'), puffSource);
  const ice = await findPreset('ice-spells'), coin = await findPreset('coin'), coinSource = (await loadPreset(coin)).source;
  assert.throws(() => effectSource(ice, { format: 'pixelforge-fx', effects: { a: {}, b: {} } }, 'c'), /name: ice-spells has no effect "c"; it holds a, b/);
  assert.throws(() => effectSource(coin, coinSource, 'spin'), /coin is a plain recipe, which holds no effects to pick from; name it alone \("coin"\)/);
  // The shell prints or saves it by the same address, and says how to compile it as it ships.
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-part-')); t.after(() => rm(dir, { recursive: true, force: true }));
  const cli = (...args) => spawnSync(process.execPath, [path.join(root, 'bin/pixelbolt.js'), ...args], { encoding: 'utf8', cwd: dir });
  const printed = JSON.parse(cli('presets', 'ice-spells:impact').stdout);
  assert.deepEqual([printed.name, printed.effect, printed.file, Object.keys(printed.source.effects)], ['ice-spells', 'impact', 'examples/ice-spells.fx.json', ['impact']]);
  assert.match(printed.next, /^This is the impact effect alone, with the symbols and colours it uses\. Compile it as it ships with pixelbolt compile --preset ice-spells --animation impact --out <new\.json>, or save it to build on \(pixelbolt presets ice-spells:impact --out <new source\.json>\) and compile that\.$/);
  const saved = JSON.parse(cli('presets', 'ice-spells:impact', '--out', 'impact.fx.json').stdout);
  assert.deepEqual([saved.name, saved.effect], ['ice-spells', 'impact']);
  assert.deepEqual(JSON.parse(await readFile(path.join(dir, 'impact.fx.json'), 'utf8')), printed.source);
  const compiled = cli('compile', 'impact.fx.json', '--out', 'impact.json');
  assert.equal(compiled.status, 0, compiled.stdout + compiled.stderr);
  assert.deepEqual(JSON.parse(compiled.stdout).animations, { impact: { frames: 12, duration: 676, loop: false } });
  const refused = cli('presets', 'ice-spells:nope');
  assert.equal(refused.status, 1);
  assert.match(refused.stdout + refused.stderr, /ice-spells has no effect \\"nope\\"; it holds projectile, impact, area, buff/);
});

test('the standalone skill reaches the presets through the command line and its copied examples', async () => {
  const { version } = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8')), copies = await skillFiles(version), command = `npx -y pixelbolt@${version}`;
  const quick = copies.get('docs/agent-quick-start.md').toString('utf8'), skill = copies.get('SKILL.md').toString('utf8');
  assert.ok(quick.includes(`${command} compile --preset smoke-puff --out smoke.json`) && quick.includes(`${command} presets`));
  assert.ok(skill.includes('`compile --preset <name> --out <recipe.json>`') && skill.includes('`presets <name>`'));
  for (const entry of await presetEntries()) assert.ok(copies.has(`examples/${entry.file}`), entry.file);
});

// Every key and string in a JSON value: the names a source holds (fields, emitters, looks, symbols).
const namesIn = (value, found = new Set()) => {
  if (typeof value === 'string') found.add(value);
  else if (Array.isArray(value)) for (const each of value) namesIn(each, found);
  else if (value && typeof value === 'object') for (const [key, each] of Object.entries(value)) { found.add(key); namesIn(each, found); }
  return found;
};

test('every part is a piece a shipped effect holds, named as its source names it, and a search finds it by what it draws', async () => {
  assert.ok(PARTS.length >= 24);
  assert.equal(new Set(PARTS.map(part => part.shows)).size, PARTS.length, 'each part is listed under its own words');
  for (const part of PARTS) {
    assert.deepEqual(Object.keys(part), ['shows', 'words', 'from', 'take'], part.shows);
    const { name, effect } = presetPart(part.from), entry = await findPreset(name), { source } = await loadPreset(entry);
    assert.equal(entry.name, name, `${part.from} names its preset in full`);
    // A preset with several effects is named with the one that holds the piece.
    const several = source.effects && Object.keys(source.effects).length > 1;
    assert.equal(effect !== undefined, Boolean(several), `${part.from}: ${several ? 'name the effect too' : 'this preset is one effect'}`);
    const held = namesIn(effect === undefined ? source : effectSource(entry, source, effect));
    // What the note puts in backticks is in that source: a field, or the name of an emitter, a look or a symbol
    // (shard-* for every symbol that starts so; dither: 0 for the field).
    for (const [, span] of part.take.matchAll(/`([^`]+)`/g)) {
      const word = span.split(/[:\s]/)[0];
      assert.ok(word.endsWith('*') ? [...held].some(each => each.startsWith(word.slice(0, -1))) : held.has(word), `${part.from} holds nothing called ${span}`);
    }
    assert.ok(part.shows.length <= 48 && part.take.length <= 240, `${part.shows}: a line, not a paragraph`);
    for (const word of part.words.split(' ')) assert.ok(findParts([word]).includes(part), `"${word}" finds ${part.shows}`);
  }
  // The pieces come with the presets a search finds, and alone when no preset is named for the thing.
  const listing = await listPresets({ only: entry => ['effects', 'campfire', 'explosion'].includes(entry.name), budget: Infinity });
  const shards = findListing(listing, 'shards');
  assert.deepEqual(Object.keys(shards.parts), ['flying shards']);
  assert.match(shards.parts['flying shards'], /^ice-spells:impact: emitters `shards`/);
  assert.equal(shards.partsNote, PARTS_NOTE);
  assert.ok('presets' in shards && 'effects' in shards.presets);
  // A colour or an element beside the thing still finds the piece, which the reply's recolor says how to tint.
  assert.deepEqual(Object.keys(findListing(listing, 'fire shards').parts), ['flying shards']);
  // A search no piece draws carries no parts, so the common replies stay as short as they were.
  for (const query of ['campfire', 'explosion', 'hero']) assert.equal(findListing(listing, query).parts, undefined, query);
  assert.deepEqual(findParts(['the', 'effect']), []);
  // A piece is found alone by its line in the list a search that finds nothing replies with, as written there.
  for (const part of PARTS) assert.deepEqual(findParts(presetWords(part.shows)), [part], part.shows);
  // The craft notes list the same pieces, a row each, in the same words.
  const craft = await readFile(path.join(root, 'docs/agent-craft.md'), 'utf8'), section = /^## Effect parts\n([\s\S]*?)(?=^## )/m.exec(craft)[1];
  assert.deepEqual(section.split('\n').filter(line => line.startsWith('| ')).slice(1), PARTS.map(part => `| ${part.shows} | \`${part.from}\` | ${part.take} |`));
});

test('a sprite that only draws appears at its start and is gone at its end, so another effect plays inside one from the frame it is due', () => {
  const inner = { version: 1, name: 'inner', width: 4, height: 4, palette: { a: '#ff0000', b: '#00ff00' }, frames: ['a', 'b', 'a'].map((key, i) => ({ name: `in-${i}`, duration: 100, ops: [{ op: 'pixel', x: i, y: 0, color: key }] })), animations: { in: { frames: ['in-0', 'in-1', 'in-2'] } } };
  const outer = emitter => ({ format: 'pixelforge-fx', version: 1, name: 'outer', width: 8, height: 8, palette: { w: '#ffffff' }, symbols: { part: { recipe: inner, animation: 'in' }, still: ['ww', 'ww'] },
    effects: { outer: { frames: 8, residue: true, emitters: [emitter] } } });
  const drawn = source => renderProject(COMPILERS['pixelforge-fx'](source).recipe).frames.map(frame => { const at = []; for (let i = 0; i < 64; i++) if (frame.data[i * 4 + 3]) at.push(`${i % 8},${Math.floor(i / 8)}`); return at.join(' '); });
  // From frame 0 as before: frame i of the animation in frame i, the last one held.
  assert.deepEqual(drawn(outer({ sprite: { symbol: 'part', draw: true }, at: [2, 3] })), ['2,3', '3,3', '4,3', '4,3', '4,3', '4,3', '4,3', '4,3']);
  // From its start: nothing before it, then the animation from its first frame; gone at its end.
  assert.deepEqual(drawn(outer({ sprite: { symbol: 'part', draw: true }, at: [2, 3], start: 3 })), ['', '', '', '2,3', '3,3', '4,3', '4,3', '4,3']);
  assert.deepEqual(drawn(outer({ sprite: { symbol: 'part', draw: true }, at: [2, 3], start: 3, end: 5 })), ['', '', '', '2,3', '3,3', '', '', '']);
  // A still drawing shown for the frames before something replaces it.
  assert.deepEqual(drawn(outer({ sprite: { symbol: 'still', draw: true }, at: [0, 0], start: 1, end: 3 })).map(text => text.split(' ').filter(Boolean).length), [0, 4, 4, 0, 0, 0, 0, 0]);
  // A loop draws its sprite on every frame, from that phase, and has no end to give it.
  const loop = emitter => { const source = outer(emitter); source.effects.outer = { frames: 6, loop: true, emitters: [emitter] }; return source; };
  assert.deepEqual(drawn(loop({ sprite: { symbol: 'part', draw: true }, at: [2, 3], start: 2 })), ['3,3', '4,3', '2,3', '3,3', '4,3', '2,3']);
  assert.throws(() => COMPILERS['pixelforge-fx'](loop({ sprite: { symbol: 'part', draw: true }, at: [2, 3], end: 4 })), /emitters\[0\]\.end: a loop draws its sprite on every frame; end applies in a one-shot/);
  assert.throws(() => COMPILERS['pixelforge-fx'](outer({ at: [2, 3], burst: 1, shapes: ['still'], end: 4 })), /emitters\[0\]\.end: end applies to rate emitters, releases and sprites that only draw/);
});
