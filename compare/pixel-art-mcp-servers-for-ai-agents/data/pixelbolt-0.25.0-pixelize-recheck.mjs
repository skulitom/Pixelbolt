// Pixelbolt 0.25.0 beside 0.24.0: `import --pixelize` on one sheet, with the three commands this page dated 13 December 2026.
// Usage: node pixelbolt-0.25.0-pixelize-recheck.mjs <unpacked pixelbolt@0.24.0> <unpacked pixelbolt@0.25.0> <sheet.png> <fresh folder> <result.json>
//   npm pack pixelbolt@0.24.0 && mkdir p24 && tar -xzf pixelbolt-0.24.0.tgz -C p24      -> ./p24/package
//   npm pack pixelbolt@0.25.0 && mkdir p25 && tar -xzf pixelbolt-0.25.0.tgz -C p25      -> ./p25/package
//   node pixelbolt-0.25.0-pixelize-recheck.mjs p24/package p25/package <sheet.png> fresh result.json
// It runs each package's command line only (no network, no GPU). Every command gets a folder of its own inside
// <fresh folder> holding a copy of the sheet named sheet.png, so no run can see another's files and the sheet's own
// file name is not in any reply. The sheet's SHA-256 is read before and after every command and compared; the hash is
// not written down, only whether it stayed the same. Each command is run on 0.24.0 first and then on 0.25.0. Every
// command, exit code and reply goes into <result.json>.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import os from 'node:os';

const [oldArg, newArg, sheetArg, freshArg, outArg] = process.argv.slice(2);
if (!oldArg || !newArg || !sheetArg || !freshArg || !outArg) {
  console.error('usage: node pixelbolt-0.25.0-pixelize-recheck.mjs <package 0.24.0> <package 0.25.0> <sheet.png> <fresh folder> <result.json>');
  process.exit(2);
}
const fresh = resolve(freshArg), sheet = resolve(sheetArg);
if (existsSync(fresh) && readdirSync(fresh).length) { console.error('the fresh folder must be empty or absent'); process.exit(2); }
mkdirSync(fresh, { recursive: true });
const sha = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const packages = [oldArg, newArg].map(arg => {
  const root = resolve(arg), meta = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  return { root, name: meta.name, version: meta.version };
});
if (packages[0].version !== '0.24.0' || packages[1].version !== '0.25.0' || packages.some(p => p.name !== 'pixelbolt')) {
  console.error(`expected pixelbolt 0.24.0 and 0.25.0, got ${packages.map(p => `${p.name} ${p.version}`).join(' and ')}`);
  process.exit(2);
}

// The sheet: its width and height from the PNG header are written down, and nothing else about it. Its hash stays in
// memory, to check that every command got the same bytes and left them alone.
const sheetBytes = readFileSync(sheet);
if (sheetBytes.toString('latin1', 1, 4) !== 'PNG' || sheetBytes.toString('latin1', 12, 16) !== 'IHDR') { console.error('the sheet is not a PNG'); process.exit(2); }
const sheetFacts = { width: sheetBytes.readUInt32BE(16), height: sheetBytes.readUInt32BE(20) }, sheetHash = sha(sheet);

const COMMANDS = [
  { label: 'defaults', args: ['import', 'sheet.png', '--pixelize', '--out', 'back.json'] },
  { label: 'pitch 4', args: ['import', 'sheet.png', '--pixelize', '--pitch', '4', '--out', 'back.json'] },
  { label: 'pitch 4 and frame 256x256', args: ['import', 'sheet.png', '--pixelize', '--pitch', '4', '--frame', '256x256', '--out', 'back.json'] },
];

// What a written recipe holds: canvas, frames, colours. Read from the file, not from the reply.
function recipeFacts(file) {
  const recipe = JSON.parse(readFileSync(file, 'utf8'));
  const frames = Array.isArray(recipe.frames) ? recipe.frames : [];
  return {
    bytes: readFileSync(file).length, sha256: sha(file), canvas: `${recipe.width}x${recipe.height}`, frames: frames.length,
    colours: recipe.palette ? Object.keys(recipe.palette).length : null,
    durations: [...new Set(frames.map(f => f.duration))], animations: recipe.animations ? Object.keys(recipe.animations).length : 0,
  };
}

const steps = [];
for (const [index, command] of COMMANDS.entries()) {
  for (const pkg of packages) {
    const cwd = join(fresh, `${index + 1}-${pkg.version}`);
    mkdirSync(cwd);
    copyFileSync(sheet, join(cwd, 'sheet.png'));
    const before = sha(join(cwd, 'sheet.png'));
    const r = spawnSync(process.execPath, [join(pkg.root, 'bin', 'pixelbolt.js'), ...command.args], { cwd, encoding: 'utf8' });
    const stdout = (r.stdout || '').trim(), stderr = (r.stderr || '').trim();
    let reply; const text = stdout || stderr;
    try { reply = JSON.parse(text); } catch { reply = text.split(/\r?\n/).slice(0, 12).join('\n'); }
    const written = existsSync(join(cwd, 'back.json'));
    steps.push({
      label: command.label, pixelbolt: pkg.version, command: 'pixelbolt ' + command.args.join(' '), exit: r.status,
      replyOn: stdout ? 'stdout' : 'stderr', reply,
      recipeWritten: written, recipe: written ? recipeFacts(join(cwd, 'back.json')) : null,
      sheetSameAsGiven: before === sheetHash, sheetUnchanged: before === sha(join(cwd, 'sheet.png')),
      filesInFolderAfter: readdirSync(cwd).sort(),
    });
  }
}

const step = (label, version) => steps.find(s => s.label === label && s.pixelbolt === version);
const pair = label => {
  const a = step(label, '0.24.0'), b = step(label, '0.25.0');
  return {
    label, exit: { '0.24.0': a.exit, '0.25.0': b.exit }, recipeWritten: { '0.24.0': a.recipeWritten, '0.25.0': b.recipeWritten },
    recipesByteIdentical: a.recipeWritten && b.recipeWritten ? a.recipe.sha256 === b.recipe.sha256 : null,
    repliesEqual: JSON.stringify(a.reply) === JSON.stringify(b.reply),
  };
};
const result = {
  what: 'pixelbolt import --pixelize on one sheet: three commands, each on pixelbolt 0.24.0 and then on 0.25.0',
  generated: new Date().toISOString(),
  node: process.version, platform: `${os.platform()} ${os.arch()}`,
  packages: packages.map(p => ({ name: p.name, version: p.version })),
  sheet: { ...sheetFacts, note: 'not published with this result; every command ran on a copy named sheet.png' },
  sheetUnchangedByEveryCommand: steps.every(s => s.sheetUnchanged && s.sheetSameAsGiven),
  steps,
  pairs: COMMANDS.map(c => pair(c.label)),
};
writeFileSync(resolve(outArg), JSON.stringify(result, null, 2) + '\n');
for (const s of steps) console.log(`${s.pixelbolt}  ${s.label}: exit ${s.exit}, recipe ${s.recipeWritten ? `${s.recipe.frames} frame(s) of ${s.recipe.canvas} in ${s.recipe.colours} colours` : 'not written'}`);
console.log(`sheet unchanged by every command: ${result.sheetUnchangedByEveryCommand}`);
