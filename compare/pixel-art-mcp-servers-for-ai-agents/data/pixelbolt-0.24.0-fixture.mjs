// Pixelbolt 0.24.0: what `build` and `import --pixelize` do on the repository's own example files.
// Usage: node pixelbolt-0.24.0-fixture.mjs <unpacked npm package> <checkout of the v0.24.0 tag> <fresh folder> <result.json>
//   npm pack pixelbolt@0.24.0 && tar -xzf pixelbolt-0.24.0.tgz          -> ./package
//   git clone --branch v0.24.0 https://github.com/skulitom/Pixelbolt     -> ./Pixelbolt
//   node pixelbolt-0.24.0-fixture.mjs package Pixelbolt fresh result.json
// It runs the package's command line only (no network, no GPU), in copies inside <fresh folder>, and compares files
// with SHA-256 and pixels with its own small PNG reader. Every command, exit code and reply goes into <result.json>.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import os from 'node:os';

const [pkgArg, tagArg, freshArg, outArg] = process.argv.slice(2);
if (!pkgArg || !tagArg || !freshArg || !outArg) { console.error('usage: node pixelbolt-0.24.0-fixture.mjs <package> <tag checkout> <fresh folder> <result.json>'); process.exit(2); }
const pkg = resolve(pkgArg), tag = resolve(tagArg), fresh = resolve(freshArg);
if (existsSync(fresh) && readdirSync(fresh).length) { console.error('the fresh folder must be empty or absent'); process.exit(2); }
mkdirSync(fresh, { recursive: true });
const cli = join(pkg, 'bin', 'pixelbolt.js');
const sha = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const steps = [];
// Runs `pixelbolt <args>` with `cwd` as the working folder; the reply is JSON on stdout (errors on stderr).
function run(label, cwd, args) {
  const r = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });
  let reply = null; const text = (r.stdout || '').trim() || (r.stderr || '').trim();
  try { reply = JSON.parse(text); } catch { reply = text.split(/\r?\n/).slice(0, 6).join('\n'); }
  const step = { label, command: 'pixelbolt ' + args.join(' '), exit: r.status, reply };
  steps.push(step);
  return step;
}

// A small, independent PNG reader: 8-bit greyscale, RGB, RGBA, grey+alpha and palette (1-8 bit), non-interlaced.
function decodePNG(bytes) {
  let pos = 8, width, height, depth, type, palette = null, trns = null; const idat = [];
  while (pos < bytes.length) {
    const len = bytes.readUInt32BE(pos), kind = bytes.toString('latin1', pos + 4, pos + 8), data = bytes.subarray(pos + 8, pos + 8 + len);
    if (kind === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); depth = data[8]; type = data[9]; if (data[12]) throw new Error('interlaced PNG'); }
    else if (kind === 'PLTE') palette = data; else if (kind === 'tRNS') trns = data; else if (kind === 'IDAT') idat.push(data);
    pos += 12 + len;
  }
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  const bitsPerPixel = channels * depth, stride = Math.ceil(width * bitsPerPixel / 8), bpp = Math.max(1, bitsPerPixel >> 3);
  const raw = inflateSync(Buffer.concat(idat)), rows = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? rows[y * stride + x - bpp] : 0, b = y ? rows[(y - 1) * stride + x] : 0, c = x >= bpp && y ? rows[(y - 1) * stride + x - bpp] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pred = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter];
      rows[y * stride + x] = (line[x] + pred) & 255;
    }
  }
  const rgba = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const o = (y * width + x) * 4;
    if (type === 3) {
      const bit = x * depth, idx = (rows[y * stride + (bit >> 3)] >> (8 - depth - (bit & 7))) & ((1 << depth) - 1);
      rgba[o] = palette[idx * 3]; rgba[o + 1] = palette[idx * 3 + 1]; rgba[o + 2] = palette[idx * 3 + 2]; rgba[o + 3] = trns && idx < trns.length ? trns[idx] : 255;
    } else {
      if (depth !== 8) throw new Error(`unsupported bit depth ${depth}`);
      const s = y * stride + x * channels, v = rows.subarray(s, s + channels);
      if (type === 6) v.copy(rgba, o); else if (type === 2) { v.copy(rgba, o); rgba[o + 3] = 255; }
      else if (type === 0) { rgba[o] = rgba[o + 1] = rgba[o + 2] = v[0]; rgba[o + 3] = 255; } else { rgba[o] = rgba[o + 1] = rgba[o + 2] = v[0]; rgba[o + 3] = v[1]; }
    }
  }
  return { width, height, rgba };
}

// ---------------------------------------------------------------------------------------------------------------
// Part 1: build, on the repository's own project showcase/branding as committed at the tag.
const OUTPUTS = ['public/favicon-32.png', 'public/icon-192.png', 'public/icon-512.png', 'public/maskable-192.png', 'public/maskable-512.png', 'public/share-card.png', 'docs/banner.gif'];
const source = join(tag, 'showcase', 'branding'), project = join(fresh, 'branding');
cpSync(source, project, { recursive: true });
const committed = Object.fromEntries(OUTPUTS.map(f => [f, sha(join(source, f))]));
const lockVersions = file => [...new Set([...readFileSync(file, 'utf8').matchAll(/"pixelbolt": "([^"]+)"/g)].map(m => m[1]))];
const sameAsCommitted = () => OUTPUTS.filter(f => existsSync(join(project, f)) && sha(join(project, f)) === committed[f]).length;
const build = { project: 'showcase/branding at the tag', manifestEntries: JSON.parse(readFileSync(join(project, 'pixelbolt.build.json'), 'utf8')).entries.length, outputs: OUTPUTS.length, committedSha256: committed };
build.lockPinsAtTag = lockVersions(join(project, 'pixelbolt.build.lock.json'));
const c1 = run('build --check on the project as committed', project, ['build', '--check']);
build.checkAsCommitted = { exit: c1.exit, problems: (c1.reply.problems || []).length, reasons: [...new Set((c1.reply.problems || []).map(p => p.reason))] };
const b1 = run('build', project, ['build']);
build.firstBuild = { exit: b1.exit, skipped: b1.reply.skipped ?? null, written: (b1.reply.written || []).length, lockPinsAfter: lockVersions(join(project, 'pixelbolt.build.lock.json')), outputsSameAsCommitted: sameAsCommitted() };
const c2 = run('build --check after one build', project, ['build', '--check']);
build.checkAfterBuild = { exit: c2.exit, ok: c2.reply.ok === true, skipped: c2.reply.skipped ?? null };
for (const f of OUTPUTS) rmSync(join(project, f));
const c3 = run('build --check with the seven outputs deleted', project, ['build', '--check']);
build.checkWithOutputsDeleted = { exit: c3.exit, problems: (c3.reply.problems || []).length, reasons: [...new Set((c3.reply.problems || []).map(p => p.reason))] };
const b2 = run('build with the seven outputs deleted', project, ['build']);
build.rebuild = { exit: b2.exit, written: (b2.reply.written || []).length, rendered: (b2.reply.rendered || []).length, outputsSameAsCommitted: sameAsCommitted() };
const b3 = run('build again', project, ['build']);
build.buildAgain = { exit: b3.exit, skipped: b3.reply.skipped ?? null, written: (b3.reply.written || []).length };

// ---------------------------------------------------------------------------------------------------------------
// Part 2: import --pixelize, on enlarged exports of the repository's own example examples/forest-spirit.json.
const work = join(fresh, 'pixelize');
mkdirSync(work, { recursive: true });
cpSync(join(pkg, 'examples', 'forest-spirit.json'), join(work, 'forest-spirit.json'));
const recipe = JSON.parse(readFileSync(join(work, 'forest-spirit.json'), 'utf8'));
const names = recipe.frames.map(f => f.name);
const pixelizeResult = { example: 'examples/forest-spirit.json', sameFileAtTagApartFromLineEndings: readFileSync(join(pkg, 'examples', 'forest-spirit.json'), 'utf8').replaceAll('\r\n', '\n') === readFileSync(join(tag, 'examples', 'forest-spirit.json'), 'utf8').replaceAll('\r\n', '\n'), canvas: [recipe.width, recipe.height], frames: names, animations: Object.keys(recipe.animations || {}), frameDurationsMs: recipe.frames.map(f => f.duration ?? null), runs: [] };
run('render the example at its own size', work, ['render', 'forest-spirit.json', '--out', 'native', '--scale', '1']);
// What is drawn in a frame, from its top-left drawn pixel. Drawn is at least half opaque: pixelize makes alpha fully on or off.
function drawn(file) {
  const { width, height, rgba } = decodePNG(readFileSync(file)); const cells = []; let partly = 0, faint = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const o = (y * width + x) * 4, a = rgba[o + 3];
    if (a > 0 && a < 255) partly++;
    if (a > 0 && a < 128) faint++;
    if (a >= 128) cells.push([x, y, rgba[o], rgba[o + 1], rgba[o + 2], a]);
  }
  const left = Math.min(...cells.map(c => c[0])), top = Math.min(...cells.map(c => c[1]));
  return { width, height, top, left, partly, faint, cells: cells.map(([x, y, ...colour]) => [x - left, y - top, ...colour]) };
}
const originals = names.map(n => drawn(join(work, 'native', 'frames', `${n}.png`)));
pixelizeResult.original = { drawnPixelsPerFrame: originals.map(o => o.cells.length), partlyTransparentPixelsPerFrame: originals.map(o => o.partly), underHalfOpaquePixelsPerFrame: originals.map(o => o.faint),
  coloursDrawn: new Set(originals.flatMap(o => o.cells.map(c => c.slice(2, 5).join(',')))).size };
for (const scale of [8, 3]) {
  const tagName = `x${scale}`;
  run(`render the example enlarged ${scale} times`, work, ['render', 'forest-spirit.json', '--out', `enlarged-${tagName}`, '--scale', String(scale)]);
  const sheet = decodePNG(readFileSync(join(work, `enlarged-${tagName}`, 'forest-spirit.png')));
  const imp = run(`import --pixelize the ${scale}x sheet`, work, ['import', `enlarged-${tagName}/forest-spirit.png`, '--pixelize', '--out', `back-${tagName}.json`]);
  const entry = { scale, sheet: [sheet.width, sheet.height], exit: imp.exit, notes: imp.reply.notes || null };
  if (imp.exit === 0) {
    const back = JSON.parse(readFileSync(join(work, `back-${tagName}.json`), 'utf8'));
    entry.imported = { canvas: [back.width, back.height], frames: back.frames.map(f => f.name), animations: Object.keys(back.animations || {}), frameDurationsMs: back.frames.map(f => f.duration ?? null), paletteColours: Object.keys(back.palette || {}).length };
    run(`render the imported recipe (${scale}x) at its own size`, work, ['render', `back-${tagName}.json`, '--out', `back-${tagName}`, '--scale', '1']);
    const found = back.frames.map(f => drawn(join(work, `back-${tagName}`, 'frames', `${f.name}.png`)));
    entry.frames = found.map((f, i) => {
      const want = originals[i]; let differing = 0;
      if (want && f.cells.length === want.cells.length) f.cells.forEach((c, k) => { if (c.some((v, j) => j < 5 && v !== want.cells[k][j])) differing++; });
      return { imported: back.frames[i].name, original: names[i] ?? null, drawnPixels: f.cells.length, originalDrawnPixels: want ? want.cells.length : null, allOpaque: f.cells.every(c => c[5] === 255) && f.partly === 0,
        identical: !!want && f.cells.length === want.cells.length && differing === 0, differingPixels: want && f.cells.length === want.cells.length ? differing : null, topMoved: want ? f.top - want.top : null };
    });
    entry.framesIdentical = entry.frames.filter(f => f.identical).length;
    entry.heightsKept = new Set(entry.frames.map(f => f.topMoved)).size === 1;
  }
  pixelizeResult.runs.push(entry);
}
const refuse = run('import --pixelize the sheet at its own size (no enlargement)', work, ['import', 'native/forest-spirit.png', '--pixelize', '--out', 'back-native.json']);
pixelizeResult.nativeSize = { exit: refuse.exit, reply: typeof refuse.reply === 'string' ? refuse.reply : (refuse.reply.error || refuse.reply.message || refuse.reply.notes || refuse.reply), recipeWritten: existsSync(join(work, 'back-native.json')) };

// ---------------------------------------------------------------------------------------------------------------
// Part 3: the three kinds of file 0.24.0 adds to build (aseprite, ico, svg). The repository's project uses none of
// them, so this manifest is ours; the recipe and palette are the repository's (showcase/branding/app-icon.pixel.json).
const kinds = join(fresh, 'new-kinds');
mkdirSync(kinds, { recursive: true });
for (const f of ['app-icon.pixel.json', 'palette.json']) cpSync(join(source, f), join(kinds, f));
const ownManifest = { entries: [{ name: 'app-icon', file: 'app-icon.pixel.json', outputs: [{ aseprite: 'out/app-icon.aseprite' }, { ico: 'out/favicon.ico', sizes: [32, 64] }, { svg: 'out/icon.svg', frame: 'icon' }] }] };
writeFileSync(join(kinds, 'pixelbolt.build.json'), JSON.stringify(ownManifest, null, 2) + '\n');
const k1 = run('build a manifest of ours with aseprite, ico and svg outputs', kinds, ['build']);
const head = (file, n) => existsSync(file) ? readFileSync(file).subarray(0, n).toString('hex') : null;
const size = file => existsSync(file) ? readFileSync(file).length : null;
const newKinds = { manifest: ownManifest, exit: k1.exit, written: k1.reply.written || [],
  aseprite: { bytes: size(join(kinds, 'out/app-icon.aseprite')), first6BytesHex: head(join(kinds, 'out/app-icon.aseprite'), 6), magicA5E0AtByte4: head(join(kinds, 'out/app-icon.aseprite'), 6)?.slice(8) === 'e0a5' },
  ico: { bytes: size(join(kinds, 'out/favicon.ico')), first6BytesHex: head(join(kinds, 'out/favicon.ico'), 6), images: existsSync(join(kinds, 'out/favicon.ico')) ? readFileSync(join(kinds, 'out/favicon.ico')).readUInt16LE(4) : null },
  svg: { bytes: size(join(kinds, 'out/icon.svg')), startsWithSvgTag: existsSync(join(kinds, 'out/icon.svg')) && readFileSync(join(kinds, 'out/icon.svg'), 'utf8').startsWith('<svg ') },
  openedInAseprite: false };

const result = {
  what: 'Pixelbolt 0.24.0: build on showcase/branding and import --pixelize on enlarged exports of examples/forest-spirit.json',
  pixelbolt: JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8')).version,
  node: process.version, os: `${os.type()} ${os.release()}`, cpu: os.cpus()[0]?.model?.trim() ?? null,
  ranAt: new Date().toISOString(),
  build, pixelize: pixelizeResult, newKinds, steps,
};
writeFileSync(resolve(outArg), JSON.stringify(result, null, 1) + '\n');
console.log(JSON.stringify({ build: { checkAsCommitted: build.checkAsCommitted, firstBuild: build.firstBuild, checkAfterBuild: build.checkAfterBuild, checkWithOutputsDeleted: build.checkWithOutputsDeleted, rebuild: build.rebuild, buildAgain: build.buildAgain },
  pixelize: { original: pixelizeResult.original, runs: pixelizeResult.runs.map(r => ({ scale: r.scale, sheet: r.sheet, exit: r.exit, notes: r.notes, imported: r.imported, framesIdentical: r.framesIdentical, heightsKept: r.heightsKept, frames: r.frames?.map(f => [f.drawnPixels, f.originalDrawnPixels, f.differingPixels, f.topMoved, f.allOpaque].join('/')) })), nativeSize: pixelizeResult.nativeSize }, newKinds: { exit: newKinds.exit, written: newKinds.written, aseprite: newKinds.aseprite, ico: newKinds.ico, svg: newKinds.svg } }, null, 1));
