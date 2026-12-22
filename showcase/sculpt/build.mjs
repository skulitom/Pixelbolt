// Builds the sculpted-figure GIFs shown in the README from examples/*.sculpt.json: each source is compiled and its
// animation is rendered enlarged on a dark backdrop with exact colours. The bear walks a cycle at each heading in turn.
// --check verifies the committed GIFs; --force replaces them.
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileSculpt, renderProject, encodeGIF } from '../../src/index.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
export const SCULPT_SHOWCASE = ['perched-dragon', 'walking-bear', 'moss-golem'];
const BACKDROP = [30, 33, 48, 255], SCALE = { 'perched-dragon': 2, 'walking-bear': 4, 'moss-golem': 4 };

// Recipes supplied by name are ready to draw. For every example read from disk, onCompile receives
// the source and its compiled result before the GIF is drawn.
export async function buildSculptGIFs(recipes = {}, onCompile) {
  const files = new Map(), report = [];
  for (const name of SCULPT_SHOWCASE) {
    let recipe = recipes[name];
    if (recipe == null) {
      const source = JSON.parse(await readFile(path.join(root, 'examples', `${name}.sculpt.json`), 'utf8'));
      const compiled = compileSculpt(source);
      onCompile?.(name, source, compiled);
      recipe = compiled.recipe;
    }
    const project = renderProject(recipe), playing = Object.entries(project.animations).filter(([animation]) => animation !== 'turn');
    const frames = playing.flatMap(([, animation]) => animation.frames).map(index => ({ data: project.frames[index].data, duration: project.frames[index].duration }));
    const gif = encodeGIF(frames, project.width, project.height, { scale: SCALE[name], background: BACKDROP });
    files.set(`showcase/sculpt/${name}.gif`, Buffer.from(gif.data));
    report.push({ name, frames: frames.length, width: gif.width, height: gif.height, colors: gif.colors, bytes: gif.data.length });
  }
  return { files, report };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.slice(2).some(arg => !['--check', '--force'].includes(arg))) throw new Error('Use --check or --force.');
  const check = process.argv.includes('--check'), force = process.argv.includes('--force'), { files, report } = await buildSculptGIFs();
  if (check) {
    for (const [file, bytes] of files) if (!bytes.equals(await readFile(path.join(root, file)))) throw new Error(`Generated GIF differs: ${file}. Rebuild with node showcase/sculpt/build.mjs --force.`);
    console.log(`Verified ${files.size} sculpt GIFs.`);
  } else {
    if (!force) for (const file of files.keys()) {
      try { await access(path.join(root, file)); } catch (error) { if (error.code === 'ENOENT') continue; throw error; }
      throw new Error(`Refusing to replace ${file}; use --force for an intentional rebuild.`);
    }
    for (const [file, bytes] of files) { await mkdir(path.dirname(path.join(root, file)), { recursive: true }); await writeFile(path.join(root, file), bytes, { flag: force ? 'w' : 'wx' }); }
    console.log(`Wrote ${files.size} sculpt GIFs.`);
  }
  console.table(report);
}
