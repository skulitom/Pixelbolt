// Builds the painted pictures shown in the README from the examples: the stills as one-frame GIFs and the courier, the fisher, the pony, the kingfisher and the owl in motion,
// enlarged on a dark backdrop with exact colours. --check verifies the committed files; --force replaces them.
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compilePoses, renderProject, encodeGIF } from '../../src/index.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
export const FORMS_SHOWCASE = { ranger: 4, captain: 4, windmill: 3, courier: 4, fisher: 5, pony: 4, kingfisher: 4, owl: 5, lakeside: 4 }, SOURCES = new Set(['courier', 'fisher', 'pony', 'kingfisher', 'owl']);
const BACKDROP = [30, 33, 48, 255];

export async function buildFormsGIFs() {
  const files = new Map();
  for (const [name, scale] of Object.entries(FORMS_SHOWCASE)) {
    const source = JSON.parse(await readFile(path.join(root, 'examples', SOURCES.has(name) ? `${name}.poses.json` : `${name}.json`), 'utf8'));
    const project = renderProject(source.format ? compilePoses(source).recipe : source), order = ((name === 'fisher' && project.animations.idle) || (project.animations.run ?? project.animations.walk ?? project.animations.fly ?? project.animations.idle ?? project.animations.dusk))?.frames ?? [0];
    const frames = order.map(index => ({ data: project.frames[index].data, duration: project.frames[index].duration }));
    files.set(`showcase/forms/${name}.gif`, Buffer.from(encodeGIF(frames, project.width, project.height, { scale, background: BACKDROP }).data));
  }
  return files;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.slice(2).some(arg => !['--check', '--force'].includes(arg))) throw new Error('Use --check or --force.');
  const check = process.argv.includes('--check'), force = process.argv.includes('--force'), files = await buildFormsGIFs();
  for (const [file, bytes] of files) {
    const at = path.join(root, file);
    if (check) { if (!bytes.equals(await readFile(at))) throw new Error(`Generated GIF differs: ${file}. Rebuild with node showcase/forms/build.mjs --force.`); continue; }
    if (!force && await access(at).then(() => true, () => false)) throw new Error(`${file} exists; use --force to replace it.`);
    await mkdir(path.dirname(at), { recursive: true });
    await writeFile(at, bytes);
  }
  console.log(`${check ? 'Verified' : 'Wrote'} ${files.size} painted GIFs.`);
}
