// Native preset stamps for the drawing API. Select one clip through the usual compiler,
// retaining playback order and contact metadata. A prepared drawing skill can supply a saved
// native clip. Both paths use the same validation, pose reduction and runtime clock.
// Keep the animation choices useful from JavaScript and the drawing command.
// Build the search listing while the source's complete project is in memory.
import { fail } from './raster.js';
import { fields, integer } from './source-fields.js';
import { frameAt } from './runtime.js';

// Only use measured steps. The sidecar fitter checks against the final rendered points, rejects
// conflicting feet and compares drift against constant speed. Thinning drops contacts with the poses.
async function travelOf(project, metadata, key) {
  const clip = project.animations[key], motion = metadata?.animations?.[key];
  if (metadata?.format !== 'pixelforge-pose-metadata' || !clip.loop || !motion?.speed ||
    motion.entries?.length !== clip.frames.length || !motion.entries.every(e => Array.isArray(e.contacts))) return;
  const { clipTrack } = await import('./clip-track.js');
  const { travel } = clipTrack(project, { animation: key, metadata, travel: true });
  if (!travel) return;
  const x = [0];
  for (const step of travel.steps) x.push(x.at(-1) + travel.direction * step / travel.unitsPerPixel);
  return x;
}

async function compile(name, { animation, frames, keyframes, size, recolor }) {
  const { findPreset, loadPreset, presetPart, effectSource } = await import('./presets.js');
  const { compileAction } = await import('./actions.js');
  const { name: whole, effect } = presetPart(name), entry = await findPreset(whole);
  const { source } = await loadPreset(entry);
  const document = effect === undefined ? source : effectSource(entry, source, effect, 'preset');
  if (keyframes !== undefined && document.format === 'pixelforge-autotile') {
    fail('keyframes', 'expected an animation. The frames of a tile set are its tiles');
  }
  const result = compileAction(document, {
    preset: name, frames, size, recolor, animation: animation === undefined ? undefined : [animation]
  });
  return nativeClip(name, result, keyframes);
}

async function nativeClip(name, { project, warnings, projectWarnings, metadata }, keyframes) {
  const { width, height, animations } = project, keys = Object.keys(animations);
  if (!keys.length) fail('animation', 'expected a preset with at least one animation');
  if (keys.length > 1) fail('animation', `choose one animation of ${name} from ${keys.join(', ')}`);
  const key = keys[0], clip = animations[key];
  const images = project.frames.map(({ name, data, duration, anchor, points }) => ({
    name, width, height, data, duration, ...(anchor && { anchor }), ...(points && { points })
  }));
  const poses = clip.frames.map(index => images[index]);
  return {
    width, height, animation: key, frames: poses, loop: clip.loop,
    travel: keyframes < poses.length ? undefined : await travelOf(project, metadata, key),
    notes: [...warnings, ...projectWarnings]
  };
}

// Read a single clip in playback order, retaining its native pixels and clock. Use the same
// resolver, compiler and playback rules as the CLI and game runtime, without writing a sheet.
export async function readPreset(name, options = {}, load) {
  fields(options, ['animation', 'frames', 'keyframes', 'size', 'recolor'], 'preset');
  const { animation, frames, keyframes, size, recolor } = options;
  if (keyframes !== undefined) {
    integer(keyframes, 'keyframes', 1, 256);
    if (frames !== undefined) fail('keyframes', 'choose frames or keyframes');
  }
  if (animation !== undefined && (typeof animation !== 'string' || !animation)) fail('animation', 'expected one animation name');
  const saved = load && typeof name === 'string' && frames === undefined && size === undefined && recolor === undefined
    ? await load(name, animation) : undefined;
  const { width, height, animation: key, frames: poses, loop, travel: motion, notes } =
    saved ?? await compile(name, { animation, frames, keyframes, size, recolor });
  const duration = poses.reduce((t, f) => t + f.duration, 0);
  const shorten = keyframes !== undefined && keyframes < poses.length;
  const ordered = shorten ? (await import('./draw-poses.js')).keyPoses(poses, keyframes, loop) : poses;
  const timing = { ms: ordered.map(image => image.duration), loop };
  const travel = shorten ? undefined : motion;
  const atlas = { frames: ordered, animations: { [key]: { loop, duration, frames: ordered.map((_, i) => i) } } };
  return {
    width, height, animation: key, duration, timing, frames: ordered, ...(travel && { travel }),
    frameAt(ms) {
      if (!Number.isFinite(ms)) fail('time', 'expected milliseconds');
      return ordered[frameAt(atlas, key, ms)];
    },
    notes
  };
}

// Prepare one source at a time. Multi-clip sources go through the same named selection
// as a direct call, including its warnings and foot contacts. Skip tiles and scenes.
export async function* nativePresets(catalog = []) {
  const { presetEntries, loadPreset, projectFacts } = await import('./presets.js');
  const { compileAction } = await import('./actions.js');
  for (const entry of await presetEntries()) {
    if (entry.kind === 'autotile') continue;
    const { name } = entry, { source } = await loadPreset(entry);
    const all = compileAction(source, { preset: name });
    catalog.push({ name, kind: entry.kind, ...projectFacts(entry, source, all.project) });
    const keys = Object.keys(all.project.animations);
    for (const key of keys) {
      const result = keys.length === 1 ? all : compileAction(source, { preset: name, animation: [key] });
      yield [name, await nativeClip(name, result)];
    }
  }
}
