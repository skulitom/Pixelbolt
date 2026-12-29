// Real browser recovery cases for the published playground. Serve the site's own modules and the tested package's
// engine on loopback. Every readable path is named here and the fixture accepts only GET.
import assert from 'node:assert/strict';
import { checkCanvasGrid } from './qa-pixel-grid.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { REFUSED_PORTS } from '../src/server.js';
import { shareLink } from '../src/share.js';

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
export async function playgroundServer(root, app) {
  const routes = new Map();
  for (const name of ['index.html', 'app.js', 'lib.js', 'png.js', 'render.js', 'share.js', 'worker.js', 'playground.css', 'examples.json']) {
    routes.set('/playground/' + (name === 'index.html' ? '' : name), path.join(root, 'playground', name));
  }
  for (const name of ['index.html', 'app.js', 'lib.js', 'characters.css']) {
    routes.set('/playground/characters/' + (name === 'index.html' ? '' : name), path.join(root, 'playground/characters', name));
  }
  const modules = 'atlas authoring source-fields spine stroke autotile bodies cloth constraints core craft crystal depth detail materials finishes material-motion material-physics material-support electric fluid fluid-bodies fluid-grid fluid-heat fluid-render fluid-solvers fluid-source font reflect fx gif godot tiled ink inspect light motions pose-geometry powder raster recipe scene headings shapes slopes stack stack-facets stack-paths temporal terrain territory wave';
  for (const name of modules.split(' ')) routes.set('/src/' + name + '.js', path.join(app, 'src', name + '.js'));
  routes.set('/src/runtime.js', path.join(app, 'src/runtime.js'));
  for (const name of ['forest-spirit.json', 'four-way-knight.poses.json', 'four-way-mage.poses.json']) {
    routes.set('/examples/' + name, path.join(app, 'examples', name));
  }
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (req.method !== 'GET') { res.writeHead(405).end(); return; }
    if (url.pathname === '/away') { res.writeHead(200, { 'Content-Type': 'text/html' }).end('<title>Another page</title><link rel="icon" href="data:,">'); return; }
    const file = routes.get(url.pathname);
    if (!file) { res.writeHead(404).end(); return; }
    try { const content = await readFile(file); res.writeHead(200, { 'Content-Type': types[path.extname(file)] }).end(content); }
    catch { res.writeHead(500).end(); }
  });
  for (;;) {
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', () => { server.off('error', reject); resolve(); }); });
    if (!REFUSED_PORTS.has(server.address().port)) break;
    await new Promise(resolve => server.close(resolve));
  }
  return { origin: 'http://127.0.0.1:' + server.address().port, close: () => { server.closeAllConnections(); server.close(); } };
}

export async function walkPlayground({ check, openPage, root, app, origins }) {
  const site = await playgroundServer(root, app);
  origins.push(site.origin);
  const url = site.origin + '/playground/?engine=/src/';
  // The page's own pin, not the package's version: a release bumps the package first and the pin after it is published.
  const version = /PINNED_VERSION = '([^']+)'/.exec(await readFile(path.join(root, 'playground', 'app.js'), 'utf8'))[1];
  const rendered = "document.body.dataset.state === 'ready' && !document.querySelector('#export-frame').disabled";
  try {
    await check('the playground restores an interrupted first example from the browser history', async () => {
      const page = await openPage();
      try {
        await page.page('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
          const send = Worker.prototype.postMessage;
          Worker.prototype.postMessage = function(message, ...rest) {
            if (message.type === 'example' && !sessionStorage.heldExample) {
              sessionStorage.heldExample = message.file;
              window.heldExample = true;
              return;
            }
            return send.call(this, message, ...rest);
          };
        })()` });
        await page.goto(url);
        await page.until('window.heldExample', 'the first example to reach the worker');
        assert.equal(await page.evaluate("document.querySelector('#recipe').value"), '');
        await page.goto(site.origin + '/away');
        await page.evaluate('history.back()');
        await page.until(rendered, 'Back to finish the first example');
        assert.equal(await page.evaluate("JSON.parse(document.querySelector('#recipe').value).name"), 'forest-spirit');
        // Some browser builds load a fresh document on Back. Also exercise the persisted transition on this document.
        await page.evaluate(`(() => {
          sessionStorage.removeItem('heldExample'); window.heldExample = false;
          const menu = document.querySelector('#examples'); menu.value = 'forest-spirit.json'; menu.dispatchEvent(new Event('change'));
        })()`);
        await page.until('window.heldExample', 'the selected example to reach the worker');
        await page.evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))");
        await page.until(rendered, 'the persisted tab to finish its selected example');
      } finally { await page.close(); }
    });
    await check('switching a replay to the pinned engine keeps its recipe, query and history entry across reload', async () => {
      const page = await openPage();
      try {
        const recipe = JSON.parse(await readFile(path.join(app, 'examples/forest-spirit.json'), 'utf8'));
        const old = version === '0.9.0' ? '0.9.1' : '0.9.0';
        const link = await shareLink(recipe, old, { base: url });
        await page.goto(link);
        await page.until(rendered, 'the versioned link to draw');
        const before = await page.evaluate("({ entries: history.length, recipe: document.querySelector('#recipe').value, digest: document.body.dataset.digest })");
        await page.click('#use-pin');
        await page.until(rendered, 'the pinned render to finish');
        const address = new URL(await page.evaluate('location.href'));
        assert.equal(address.search, new URL(url).search);
        assert.equal(new URLSearchParams(address.hash.slice(1)).get('v'), version);
        assert.equal(new URLSearchParams(address.hash.slice(1)).get('r'), new URLSearchParams(new URL(link).hash.slice(1)).get('r'));
        await page.reload();
        await page.until(rendered, 'the pinned version to reopen');
        assert.equal(await page.evaluate("document.querySelector('#recipe').value"), before.recipe);
        assert.equal(await page.evaluate('document.body.dataset.digest'), before.digest);
        assert.equal(await page.evaluate('history.length'), before.entries);
        assert.ok(await page.evaluate("document.querySelector('#engine-version').textContent.includes(" + JSON.stringify(version) + ")"));
      } finally { await page.close(); }
    });
    await check('Character Studio recovers from a failed first compile and preserves the last usable character on a failed switch', async () => {
      const page = await openPage();
      try {
        // Return an ordinary, invalid pose source once for each character. Its next fetch reads the real preset.
        await page.page('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
          const fetchFile = window.fetch, seen = new Set();
          window.fetch = async (...args) => {
            const response = await fetchFile(...args), file = new URL(args[0], location.href).pathname;
            if (!/^\\/examples\\/four-way-(knight|mage)\\.poses\\.json$/.test(file) || seen.has(file)) return response;
            seen.add(file);
            const bad = await response.json(); bad.version = 0;
            return Response.json(bad);
          };
        })()` });
        await page.goto(site.origin + '/playground/characters/?engine=/src/');
        const status = "document.querySelector('#status').textContent";
        await page.until(status + ".includes('version')", 'the first invalid rig to identify its version');
        assert.equal(await page.evaluate('document.body.dataset.state'), 'error');
        assert.equal(await page.evaluate("document.querySelector('#export-recipe').disabled"), true);
        await page.evaluate("window.dispatchEvent(new Event('resize'))");
        await page.click('#presets [value="four-way-knight"]');
        const selected = "document.querySelector('#presets [aria-pressed=true]')?.value";
        await page.until("document.body.dataset.state === 'ready' && " + selected + " === 'four-way-knight'", 'the corrected knight to compile');
        const visible = () => page.evaluate(`({
          hint: document.querySelector('#hint').textContent, cli: document.querySelector('#cli').textContent,
          animation: document.querySelector('#animation').value, colors: [...document.querySelectorAll('#swatches input')].map(el => el.value),
          exporting: !document.querySelector('#export-recipe').disabled, width: document.querySelector('#character').width,
          selected: ${selected}
        })`);
        const knight = await visible();
        assert.equal(knight.exporting, true);
        await page.click('#presets [value="four-way-mage"]');
        await page.until(status + ".includes('version')", 'the invalid mage to identify its version');
        assert.deepEqual(await visible(), knight);
        await page.click('#step-forward');
        await page.click('#presets [value="four-way-mage"]');
        await page.until("document.body.dataset.state === 'ready' && " + selected + " === 'four-way-mage'", 'the corrected mage to compile');
        assert.match((await visible()).cli, /four-way-mage/);
      } finally { await page.close(); }
    });
    await check('the character turntable steps and plays its displayed walk even when the selected pose has one frame', async () => {
      const page = await openPage();
      try {
        await page.motion('reduce');
        await page.page('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
          window.requestAnimationFrame = callback => { window.advanceCharacter = callback; return 1; };
          const fetchFile = window.fetch;
          window.fetch = async (...args) => {
            const response = await fetchFile(...args);
            if (!new URL(args[0], location.href).pathname.endsWith('/four-way-knight.poses.json')) return response;
            const knight = await response.json();
            knight.animations.salute = { frames: ['stand-down'] };
            knight.animations.turn = { frames: ['stand-down', 'stand-up'] };
            return Response.json(knight);
          };
        })()` });
        await page.goto(site.origin + '/playground/characters/?engine=/src/');
        await page.until("document.body.dataset.state === 'ready'", 'the knight with a separate one-frame pose');
        const selectClip = name => page.evaluate(`(() => {
          const menu = document.querySelector('#animation');
          menu.value = ${JSON.stringify(name)};
          menu.dispatchEvent(new Event('change'));
        })()`);
        await selectClip('salute');
        const counter = () => page.evaluate("document.querySelector('#frame-counter').textContent");
        assert.equal(await counter(), '1 / 1');
        await page.click('#dir-all');
        const count = Number((await counter()).split(' / ')[1]);
        assert.ok(count > 1);
        await page.click('#step-back');
        assert.equal(await counter(), `4-Way · ${count} / ${count}`);
        await page.click('#step-forward');
        assert.equal(await counter(), `4-Way · 1 / ${count}`);
        await page.click('#pause');
        const playedFrames = () => page.evaluate(`(() => {
          const start = performance.now(), seen = new Set();
          for (let i = 0; i <= 5; i++) {
            window.advanceCharacter(start + 200 * i);
            seen.add(document.querySelector('#frame-counter').textContent);
          }
          return [...seen].sort();
        })()`);
        assert.ok((await playedFrames()).length > 1, 'the displayed walk advances while playing');
        await page.click('#dir-all');
        assert.equal(await counter(), '1 / 1');
        assert.equal(await page.evaluate("document.querySelector('#animation').value"), 'salute');
        await selectClip('turn');
        assert.equal(await counter(), '1 / 2');
        await page.click('#step-back');
        assert.equal(await counter(), '2 / 2');
        await page.click('#step-forward');
        assert.equal(await counter(), '1 / 2');
        await page.click('#pause');
        assert.deepEqual(await playedFrames(), ['1 / 2', '2 / 2']);
      } finally { await page.close(); }
    });
    await check('playground stills and individual tiles support manual stepping and cannot start playback from the canvas', async () => {
      const page = await openPage();
      try {
        await page.goto(url);
        await page.until(rendered, 'the initial playable example');
        const recipe = { version: 1, name: 'icons', width: 2, height: 2, palette: { a: '#abcdef' },
          frames: [{ name: 'empty', ops: [] }, { name: 'painted', ops: [{ op: 'fill', color: 'a' }] }] };
        const edit = async value => {
          await page.evaluate(`(() => { const editor = document.querySelector('#recipe'); editor.value = ${JSON.stringify(JSON.stringify(value))}; editor.dispatchEvent(new Event('input')); })()`);
          await page.until(rendered, value.name + ' to render');
        };
        for (const value of [{ ...recipe, animations: {} }, { ...recipe, name: 'tiles', frames: recipe.frames.map(frame => ({ ...frame, tile: { weight: 1 } })) }]) {
          await edit(value);
          assert.deepEqual(await page.evaluate("['play','export-gif'].map(id => document.getElementById(id).disabled)"), [true, true]);
          assert.equal(await page.evaluate("document.querySelector('#animation').hidden"), true);
          await page.click('#step-forward');
          await page.evaluate("document.querySelector('#preview').dispatchEvent(new KeyboardEvent('keydown', {key:' ',bubbles:true}))");
          assert.equal(await page.evaluate("document.querySelector('#play').getAttribute('aria-pressed')"), 'false');
          assert.equal(await page.evaluate("document.querySelector('#frame-counter').textContent"), '2 / 2');
        }
        await edit({ ...recipe, name: 'playable', animations: { loop: { frames: ['empty','painted'] } } });
        assert.deepEqual(await page.evaluate("['play','export-gif'].map(id => document.getElementById(id).disabled)"), [false, false]);
      } finally { await page.close(); }
    });
    await check('Back and Forward between playground links respect unsaved edits and recover from a damaged link', async () => {
      const page = await openPage();
      try {
        const source = { version: 1, name: 'first-replay', width: 2, height: 2, palette: { a: '#123456' },
          frames: [{ name: 'still', ops: [{ op: 'fill', color: 'a' }] }] };
        const first = await shareLink(source, version, { base: url });
        const second = await shareLink({ ...source, name: 'second-replay' }, version, { base: url });
        const drawn = name => page.until(rendered + " && JSON.parse(document.querySelector('#recipe').value).name === " + JSON.stringify(name), 'the replay ' + name);
        const visit = link => page.evaluate('location.hash = ' + JSON.stringify(new URL(link).hash));
        await page.goto(first); await drawn('first-replay');
        await visit(second); await drawn('second-replay');
        await page.evaluate('history.back()'); await drawn('first-replay');
        await page.evaluate('history.forward()'); await drawn('second-replay');
        await page.evaluate(`(() => {
          const editor = document.querySelector('#recipe'); editor.value = '{unfinished'; editor.dispatchEvent(new Event('input'));
          window.navigationQuestions = []; window.confirm = question => { navigationQuestions.push(question); return false; };
        })()`);
        await page.until("document.body.dataset.state === 'error' && document.querySelector('#export-frame').disabled", 'the incomplete edit to be reported');
        const lastPreview = await page.evaluate('document.body.dataset.digest');
        await page.evaluate('history.back()');
        await page.until('window.navigationQuestions.length === 1', 'Back to ask about the edited source');
        assert.equal(await page.evaluate('location.href'), second);
        assert.equal(await page.evaluate("document.querySelector('#recipe').value"), '{unfinished');
        assert.equal(await page.evaluate('document.body.dataset.digest'), lastPreview);
        await page.evaluate("window.confirm = () => true; location.hash = '#v=' + " + JSON.stringify(version) + " + '&r=broken'");
        await page.until("document.body.dataset.state === 'error' && document.querySelector('#error').textContent.toLowerCase().includes('link')", 'the damaged link to be reported');
        assert.equal(await page.evaluate("document.querySelector('#recipe').value"), '{unfinished');
        await visit(first); await drawn('first-replay');
        assert.equal(await page.evaluate("document.querySelector('#error').hidden"), true);
        assert.equal(await page.evaluate('location.href'), first);
      } finally { await page.close(); }
    });
    await check('playground and runtime keep whole device pixels at whole and fractional display ratios',
      () => checkCanvasGrid(openPage, url, tab => tab.until(rendered, 'the initial example'), true));
  } finally { site.close(); }
}
