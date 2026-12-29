// Both launchers take a trusted script, shapes or one preset clip. Resolve
// paths from the caller. Keep script execution outside the server and MCP.
// The array form has exactly the default writer's argument order.
// Both single animation formats share the preset's native grid. APNG keeps partial alpha.
// For a PNG without --preset, read a short list of brushes. Never import the output path,
// evaluate instructions or dispatch a method outside the list of shapes below.
// For function exports preserve the named helpers and print returned notes just once.
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { PixelError, fail, portableName } from './raster.js';

// Numeric arguments end at the next brush. Variable-length brushes already check
// their point counts. Reject extra coordinates for the fixed signatures here.
// Cap variable lists too so spreading a long line stays within the JS call stack.
const sizes = { box: [4, 5], oval: [3, 5], orb: [3, 4], eye: [2, 4], star: [3, 6], arc: [3, 6],
  dot: [2], line: [5], curve: [7], poly: [6] };
const numeric = s => /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s);

function glyph(file, w, [h, ...words]) {
  if (!numeric(w) || !numeric(h) || !words.length) fail('glyph', 'expected width, height and shapes. Use --help glyph');
  return [file, Number(w), Number(h), p => {
    let i = 0;
    while (i < words.length) {
      const shape = words[i++], ink = words[i++];
      if (!Object.hasOwn(sizes, shape)) fail('glyph', `unknown brush ${shape}. Use --help glyph`);
      const [min, max = 8192] = sizes[shape], args = [];
      while (i < words.length && numeric(words[i])) args.push(Number(words[i++]));
      if (!ink || args.length < min || args.length > max) fail(shape, 'check the ink and number of coordinates. Use --help glyph');
      if (ink === 'clear') p.cut(() => p[shape]('coal0', ...args));
      else p[shape](ink, ...args);
    }
  }];
}

// Select one named preset clip, keeping the native pixel grid. A still takes a
// representative pose. An atlas keeps playback order and the compiler's landmarks.
async function fromPreset(api, file, words) {
  const ext = path.extname(file).toLowerCase(), atlas = file.endsWith('.atlas.json');
  if (!atlas && !['.gif', '.apng', '.png'].includes(ext)) fail('file', 'choose .png, .gif, .apng or .atlas.json');
  const name = atlas ? portableName(path.basename(file, '.atlas.json'), 'name') : null;
  let keyframes;
  if (words.at(-2) === '--keyframes') {
    if (ext === '.png' || !/^\d+$/.test(words.at(-1))) fail('keyframes', 'give a frame limit for a GIF, APNG or atlas');
    keyframes = Number(words.at(-1));
    words = words.slice(0, -2);
  }
  if (!words.length || words.length > 2 || words.some(word => !word || word.startsWith('-'))) {
    fail('preset', 'give a preset name and optionally an animation. Use --help preset');
  }
  const [preset, animation] = words;
  // Use the sheet's frame limit for full clips. A pose budget also rules out
  // autotile collections, whose tiles are not consecutive poses.
  const clip = await api.preset(preset, { animation, keyframes: ext === '.png' ? 1 : keyframes ?? 256 });
  const { width, height, frames, timing, notes } = clip;
  let result;
  if (atlas) {
    const { saveSheet } = await import('./pack-sheet.js');
    const key = portableName(clip.animation, 'animation');
    result = await saveSheet(path.dirname(file), name, { [key]: { ...timing, frames } }, { scale: 1 });
  } else if (ext === '.png') {
    result = await api.still(file, width, height, p => p.stamp(0, 0, frames[0]));
  } else {
    const paint = (p, i) => p.stamp(0, 0, frames[i]);
    result = ext === '.apng' ? await api.apng(file, width, height, timing, paint)
      : await api.gif(file, width, height, timing, paint, { scale: 1 });
  }
  api.printNotes({ notes: [...notes, ...result.notes] });
}

export async function runDrawing(command, load, samples) {
  const [file, kind, ...rest] = process.argv.slice(2);
  const error = message => {
    console.error(message);
    process.exitCode = 1;
  };
  if (file === '--help' && kind === 'glyph' && !rest.length) {
    console.log('out.png W H box HEX x y w h oval clear x y r poly HEX ...xy line HEX w ...xy');
    return;
  }
  if (file === '--help' && kind === 'preset' && !rest.length) {
    console.log('out.gif --preset fox walk\n# .png picks one pose. .gif, .apng or .atlas.json uses --preset NAME [CLIP] [--keyframes N]');
    return;
  }
  if (file === '--help') {
    const key = kind ?? 'sheet', examples = await samples();
    if (!Object.hasOwn(examples, key) || rest.length) return error('Use --help png, icon, glyph, gif, apng, sheet or preset.');
    console.log('// ' + command + '\n' + examples[key]);
    return;
  }
  if (!file || file.startsWith('-')) return error('Pass a drawing script. Example: ' + command);
  const png = /\.png$/i.test(file), selected = kind === '--preset';
  if (!selected && !png && (kind !== undefined || /\.(?:gif|apng|atlas\.json)$/i.test(file))) {
    return error('Pass a script alone or use --help glyph or --help preset.');
  }
  const api = await load();
  const script = png || selected ? null : (await import(pathToFileURL(file))).default;
  // Keep validation messages short. Preserve the stack and source location of script errors.
  try {
    if (selected) {
      await fromPreset(api, file, rest);
    } else if (png) {
      await api.default(...glyph(file, kind, rest));
    } else if (Array.isArray(script)) {
      await api.default(...script);
    } else if (typeof script === 'function') {
      const { sprite, sheet, still, gif, apng, preset } = api;
      const result = await script({ sprite, sheet, still, gif, apng, preset });
      if (result?.notes?.length) api.printNotes(result);
    } else {
      error('Use export default with a drawing array or function.');
    }
  } catch (cause) {
    if (!(cause instanceof PixelError)) throw cause;
    error(cause.message);
  }
}
