// Architectural invariants enforced statically across the toolkit's modules:
//   1. No circular static imports/re-exports across src/ (keeps module initialization order deterministic and TDZ-free).
//   2. Modules reached through Studio and scene-player imports can run in a browser. Only share.js has a lazy Node 20 fallback.
//   3. Exported scene player/ bundles contain the exact transitive JS modules of src/scene.js and studio/scene-player.js.
//   4. Every relative static named import/re-export across src/, bin/, studio/ and scripts/ resolves to an existing file
//      that actually exports that symbol (catches missing exports and typos in milliseconds before tests run).
//   5. Direct drawings and sheets stay independent of recipe compilation and game exports.
//   6. The playground browser fixture can serve the full import graph of the local engine.
//   7. The CLI and text help start without the recipe engine or bundle writers.
//   8. Looking up an indexed preset can avoid loading the renderer and compilers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENGINE_MODULES } from '../playground/render.js';
import { playgroundServer } from '../scripts/qa-playground.mjs';
import { createSceneBundle } from '../src/scene-export.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const unix = file => file.split(path.sep).join('/');

// Strip single-line and block comments so commented-out examples never look like imports or exports.
const stripComments = text => text.replace(/\/\*[\s\S]*?\*\/|^[ \t]*\/\/[^\n]*/gm, '');

// Links from the engineering references name the module that defines a helper. A re-export still points readers
// away from the implementation, so look for a declaration in the linked source.
function documentedOwners(file, required) {
  const guide = readFileSync(path.join(root, 'docs', file), 'utf8'), linked = new Set();
  for (const [, symbol, module] of guide.matchAll(/\[`([A-Za-z][\w]*)`\]\(\.\.\/(src\/[\w-]+\.js)\)/g)) {
    const code = stripComments(readFileSync(path.join(root, module), 'utf8'));
    assert.match(code, new RegExp(`^(?:export )?(?:async )?(?:function|class|const|let) ${symbol}\\b`, 'm'), `${file}: ${module} does not define ${symbol}`);
    linked.add(symbol);
  }
  for (const name of required) assert.ok(linked.has(name), `${file} should link to the implementation of ${name}`);
}

test('the module notes locate recipe, inspection and fluid implementations', () => {
  documentedOwners('modules.md', ['paletteOverride', 'describeStampRecipe', 'inspectProject', 'readShine', 'stepShine', 'shineCodes', 'stepGas', 'electricStep']);
});

test('the physics model locates the air, heat and grain implementations', () => {
  documentedOwners('physics-model.md', ['addBubble', 'readSparks', 'sealAir', 'heatStep', 'tempOf', 'energyOf', 'grainFriction', 'grainPieces']);
});

// Static relative imports and re-exports in one module: { kind, names, specifier }.
function parseModuleLinks(text) {
  const clean = stripComments(text), links = [];
  // Named imports / re-exports: `import { a, b as c } from '...'` or `export { a, b as c } from '...'`
  for (const m of clean.matchAll(/^[ \t]*(import|export)\s*\{([^}]*)\}\s*from\s*(['"])([^'"]+)\3/gm)) {
    const names = m[2].split(',').map(s => s.trim()).filter(Boolean).map(part => {
      const [orig, alias] = part.split(/\s+as\s+/).map(s => s.trim());
      return { imported: orig, exported: alias ?? orig };
    });
    links.push({ kind: m[1], names, star: false, specifier: m[4] });
  }
  // Wildcard re-export: `export * from '...'`
  for (const m of clean.matchAll(/^[ \t]*export\s*\*\s*from\s*(['"])([^'"]+)\1/gm)) {
    links.push({ kind: 'export', names: [], star: true, specifier: m[2] });
  }
  // Namespace or default import: `import * as x from '...'` or `import x from '...'` or `import '...'`
  for (const m of clean.matchAll(/^[ \t]*import\s+(?:[^;'"`]*?\bfrom\s*)?(['"])([^'"]+)\1/gm)) {
    const specifier = m[2];
    if (!links.some(l => l.kind === 'import' && l.specifier === specifier && l.names.length > 0)) {
      links.push({ kind: 'import', names: [], star: false, specifier });
    }
  }
  return links;
}

function resolveRelative(fromFile, specifier) {
  if (!specifier.startsWith('.')) return null;
  const target = path.resolve(path.dirname(path.join(root, fromFile)), specifier);
  return unix(path.relative(root, target));
}

// All named symbols directly or transitively exported by a module (relative to repo root).
function exportedNames(relFile, cache = new Map(), visiting = new Set()) {
  if (cache.has(relFile)) return cache.get(relFile);
  if (visiting.has(relFile)) return new Set();
  visiting.add(relFile);
  const full = path.join(root, relFile), names = new Set();
  if (!existsSync(full)) return names;
  const text = stripComments(readFileSync(full, 'utf8'));
  // `export function foo`, `export async function foo`, `export class Foo`
  for (const m of text.matchAll(/^export\s+(?:async\s+)?(?:function\*?|class)\s+([A-Za-z_$][\w$]*)/gm)) names.add(m[1]);
  // `export const a = 1, b = 2;` or `export let a = ...` (handles multi-declarator lines at top level)
  for (const m of text.matchAll(/^export\s+(?:const|let)\s+([^\n]+)/gm)) {
    const line = m[1];
    // Scan top-level comma-separated declarators outside (), [], {}, '', "", ``
    let depth = 0, quote = null, start = 0;
    const parts = [];
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quote) { if (ch === '\\') i++; else if (ch === quote) quote = null; continue; }
      if (ch === '\'' || ch === '"' || ch === '`') { quote = ch; continue; }
      if (ch === '(' || ch === '[' || ch === '{') depth++;
      else if (ch === ')' || ch === ']' || ch === '}') depth--;
      else if (ch === ',' && depth === 0) { parts.push(line.slice(start, i)); start = i + 1; }
      else if (ch === ';' && depth === 0) { parts.push(line.slice(start, i)); start = line.length; break; }
    }
    if (start < line.length) parts.push(line.slice(start));
    for (const part of parts) {
      const id = part.trim().match(/^([A-Za-z_$][\w$]*)\s*=/);
      if (id) names.add(id[1]);
    }
  }
  // Local export list: `export { a, b as c };` (without `from`)
  for (const m of text.matchAll(/^export\s*\{([^}]*)\}\s*(?:;|$)/gm)) {
    for (const part of m[1].split(',').map(s => s.trim()).filter(Boolean)) {
      const [, alias] = part.split(/\s+as\s+/).map(s => s.trim());
      names.add(alias ?? part);
    }
  }
  // Re-exports: `export { a, b as c } from '...'` and `export * from '...'`
  for (const link of parseModuleLinks(text)) {
    if (link.kind !== 'export') continue;
    for (const entry of link.names) names.add(entry.exported);
    if (link.star) {
      const target = resolveRelative(relFile, link.specifier);
      if (target) for (const sym of exportedNames(target, cache, visiting)) names.add(sym);
    }
  }
  visiting.delete(relFile);
  cache.set(relFile, names);
  return names;
}

const readModule = file => readFileSync(path.join(root, file), 'utf8');

function walkGraph(seeds, resolveEdge, linksFor = file => parseModuleLinks(readModule(file))) {
  const reached = new Set(), queue = [...seeds];
  while (queue.length) {
    const file = queue.shift();
    if (reached.has(file)) continue;
    reached.add(file);
    for (const link of linksFor(file)) {
      const next = resolveEdge(file, link.specifier, link.kind);
      if (next && !reached.has(next)) queue.push(next);
    }
  }
  return reached;
}

test('the local playground serves every module its worker and character page can import', async t => {
  const site = await playgroundServer(root, root);
  t.after(site.close);
  const entries = [...ENGINE_MODULES, 'wave', 'bodies', 'crystal', 'powder', 'godot', 'runtime'];
  const modules = walkGraph(entries.map(name => 'src/' + name + '.js'), resolveRelative);
  for (const file of modules) {
    const response = await fetch(site.origin + '/' + file);
    assert.equal(response.status, 200, file);
    assert.match(response.headers.get('content-type'), /^text\/javascript/, file);
    assert.equal(await response.text(), readModule(file), file);
  }
  assert.equal((await fetch(site.origin + '/src/server.js')).status, 404);
});

test('the CLI and drawing help can start without the renderer or game exporters', () => {
  const reached = walkGraph(['bin/pixelbolt.js', 'src/help.js'], resolveRelative);
  assert.ok(reached.has('src/format-json.js'));
  for (const file of ['core', 'recipe', 'inspect', 'resolve', 'validate', 'export', 'actions', 'presets']) {
    assert.ok(!reached.has('src/' + file + '.js'), file + ' loaded before choosing a command');
  }
});

test('preset lookup loads names and themes independently of the compilers and renderer', () => {
  const reached = walkGraph(['src/preset-catalog.js'], resolveRelative);
  assert.ok(reached.has('src/resolve.js'));
  assert.ok(reached.has('src/recolor-themes.js'));
  for (const file of ['core', 'recipe', 'authoring', 'presets', 'recolor', 'actions', 'fluid', 'fx']) {
    assert.ok(!reached.has('src/' + file + '.js'), file + ' loaded for an indexed lookup');
  }
});

test('direct drawing paths do not load the recipe renderer or game exporters', () => {
  const reached = walkGraph(['src/draw.js', 'src/pack-clip.js', 'src/pack-sheet.js'], resolveRelative);
  assert.ok(reached.has('src/raster.js'));
  assert.ok(reached.has('src/atlas.js'));
  for (const file of ['core', 'recipe', 'authoring', 'inspect', 'import', 'export', 'pack']) {
    assert.ok(!reached.has('src/' + file + '.js'), file + ' loaded for a direct drawing');
  }
});

test('src/ has no circular static imports or re-exports', () => {
  const files = readdirSync(path.join(root, 'src')).filter(f => f.endsWith('.js')).sort().map(f => `src/${f}`);
  const edges = new Map();
  for (const file of files) {
    const deps = new Set();
    for (const link of parseModuleLinks(readFileSync(path.join(root, file), 'utf8'))) {
      const target = resolveRelative(file, link.specifier);
      if (target && target.startsWith('src/')) deps.add(target);
    }
    edges.set(file, [...deps].sort());
  }
  const seen = new Set(), active = new Set(), cycles = [];
  function dfs(node, trail) {
    seen.add(node); active.add(node);
    for (const next of edges.get(node) ?? []) {
      if (active.has(next)) cycles.push([...trail, next].join(' -> '));
      else if (!seen.has(next)) dfs(next, [...trail, next]);
    }
    active.delete(node);
  }
  for (const file of files) if (!seen.has(file)) dfs(file, [file]);
  assert.deepEqual(cycles, []);
});

test('the browser audit follows Studio routes and reports static and lazy Node imports', () => {
  const sources = {
    'studio/studio.js': "import '/stack.js';",
    'src/stack.js': "const next = import('./craft.js');\nexport { readFile } from 'fs/promises';",
    'src/craft.js': "const later = import('node:path');\nimport 'fs';"
  };
  assert.deepEqual(browserViolations(['studio/studio.js'], file => sources[file]), [
    'src/craft.js imports fs', 'src/craft.js imports node:path', 'src/stack.js imports fs/promises'
  ]);
  assert.deepEqual(browserViolations(['src/share.js'], () => "import 'node:zlib';"), ['src/share.js imports node:zlib']);
});

// Studio serves src/ and studio/ side by side at the root. A file on disk also resolves
// ordinary relative imports, including those in the exported scene player.
function studioModule(file, specifier) {
  if (!specifier.startsWith('.') && !specifier.startsWith('/')) return null;
  const direct = resolveRelative(file, specifier);
  if (direct && existsSync(path.join(root, direct))) return direct;
  const route = path.posix.resolve('/', specifier);
  if (!/^\/[^/]+\.js$/.test(route)) return null;
  for (const folder of ['src', 'studio']) {
    const target = folder + route;
    if (existsSync(path.join(root, target))) return target;
  }
  return null;
}

function browserViolations(seeds, read = readModule) {
  const violations = [];
  walkGraph(seeds, (file, specifier, kind) => {
    // Node 20.0–20.11 uses this fallback when deflate-raw streams are unavailable.
    const fallback = file === 'src/share.js' && kind === 'dynamic' && specifier === 'node:zlib';
    if (!fallback && (isBuiltin(specifier) || specifier.startsWith('node:'))) violations.push(file + ' imports ' + specifier);
    return studioModule(file, specifier);
  }, file => {
    const source = read(file);
    const links = parseModuleLinks(source);
    for (const match of stripComments(source).matchAll(/\bimport\s*\(\s*(['"`])([^'"`$\\]+)\1\s*[,)]/g)) {
      links.push({ kind: 'dynamic', specifier: match[2] });
    }
    return links;
  });
  return violations.sort();
}

test('browser-compatible modules reachable from studio/ or scene player/ import no Node APIs', () => {
  const studioPages = readdirSync(path.join(root, 'studio')).filter(f => f.endsWith('.html'));
  const seeds = ['src/scene.js', 'src/share.js', 'src/runtime.js', 'src/crystal.js', 'src/patch.js', 'src/resize.js', 'src/recolor.js', 'src/godot.js', 'src/tiled.js'];
  for (const page of studioPages) {
    const html = readFileSync(path.join(root, 'studio', page), 'utf8');
    for (const m of html.matchAll(/<script\b[^>]*\bsrc="([^"]+\.js)"/g)) {
      const file = studioModule('studio/' + page, m[1]);
      assert.ok(file, page + ' loads ' + m[1]);
      seeds.push(file);
    }
  }
  assert.deepEqual(browserViolations(seeds), []);
});

function checkPlayerModules(files) {
  const resolvePlayer = (from, specifier) => {
    assert.ok(specifier.startsWith('.'), `${from} imports ${specifier} outside the offline player`);
    return path.posix.join(path.posix.dirname(from), specifier);
  };
  const needed = walkGraph(['player/scene.js', 'player/scene-player.js'], resolvePlayer, name => {
    assert.ok(files.has(name), `missing offline module ${name}`);
    return parseModuleLinks(files.get(name).toString('utf8'));
  });
  const packedNames = [...files.keys()].filter(name => name.startsWith('player/') && name.endsWith('.js'));
  assert.deepEqual(packedNames.sort(), [...needed].sort());
}

test('a scene with stable rims includes all live renderer modules in the offline player', async () => {
  const scene = JSON.parse(readFileSync(path.join(root, 'examples', 'quality', 'stride.scene.json'), 'utf8'));
  scene.assets.skink.stableRims = true;
  const { files } = await createSceneBundle(scene);
  assert.ok(files.has('player/raster.js'));
  assert.ok(files.has('player/atlas.js'));
  checkPlayerModules(files);
});

test('exported scene player/ folder matches the exact transitive modules of scene.js and scene-player.js', async () => {
  const scene = JSON.parse(readFileSync(path.join(root, 'examples', 'quality', 'stride.scene.json'), 'utf8'));
  const { files } = await createSceneBundle(scene);
  checkPlayerModules(files);
  // All eighteen offline viewer members, including the rewritten HTML, in the original export order.
  const player = entries => [...entries].filter(([name]) => name.startsWith('player/') || name === 'preview.html');
  const digest = entries => {
    const hash = createHash('sha256');
    for (const [name, bytes] of player(entries)) hash.update(name).update('\0').update(bytes).update('\0');
    return hash.digest('hex');
  };
  const original = 'f210730ccfbac203890f164bd6069515c976d5463996481f963975c74f6b0790';
  assert.equal(digest(files), original);
  for (const [, bytes] of player(files)) bytes.fill(0);
  assert.equal(digest((await createSceneBundle(scene)).files), original);
});

test('every static relative import and re-export across src/, bin/, studio/ and scripts/ resolves to an exported symbol', () => {
  const cache = new Map(), problems = [];
  const folders = ['src', 'bin', 'studio', 'scripts'];
  for (const folder of folders) {
    for (const entry of readdirSync(path.join(root, folder)).filter(name => /\.m?js$/.test(name)).sort()) {
      const file = `${folder}/${entry}`;
      const text = readFileSync(path.join(root, file), 'utf8');
      for (const link of parseModuleLinks(text)) {
        if (!link.specifier.startsWith('.')) continue;
        // Studio pages serve src/ and studio/ side by side at '/', so studio/*.js imports './core.js' for src/core.js.
        let target = resolveRelative(file, link.specifier);
        if (folder === 'studio' && target && !existsSync(path.join(root, target))) {
          const sibling = `src/${path.posix.basename(link.specifier)}`;
          if (existsSync(path.join(root, sibling))) target = sibling;
        }
        if (!target || !existsSync(path.join(root, target))) {
          problems.push(`${file}: missing module ${link.specifier}`);
          continue;
        }
        const exports = exportedNames(target, cache);
        for (const { imported } of link.names) {
          if (!exports.has(imported)) problems.push(`${file}: ${target} does not export ${imported}`);
        }
      }
    }
  }
  assert.deepEqual(problems, []);
});
