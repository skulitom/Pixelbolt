import test from 'node:test';
import childProcess from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { PassThrough } from 'node:stream';
import os from 'node:os';
import path from 'node:path';
import { startMCP } from '../src/mcp.js';
import { presetEntries, partsMenu } from '../src/presets.js';

const temp = async (t, label) => {
  const base = path.resolve(os.tmpdir()), dir = await mkdtemp(path.join(base, `pixelbolt-${label}-`));
  t.after(async () => { assert.ok(dir.startsWith(base + path.sep)); await rm(dir, { recursive: true, force: true }); });
  return dir;
};
// A client that keeps every message the server sends, so a test can show that a request was never answered.
function session(options) {
  const input = new PassThrough(), output = new PassThrough(), received = [], waiting = new Map(); let buffer = '', next = 0;
  output.on('data', chunk => { buffer += chunk; for (let end; (end = buffer.indexOf('\n')) !== -1; buffer = buffer.slice(end + 1)) { const message = JSON.parse(buffer.slice(0, end)); received.push(message); waiting.get(message.id)?.(message); } });
  const running = startMCP({ input, output, ...options });
  const send = message => input.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
  const request = (method, params) => { const id = ++next, answered = new Promise(resolve => waiting.set(id, resolve)); send({ id, method, params }); return { id, answered }; };
  const call = (name, args) => request('tools/call', { name, arguments: args });
  const cancel = requestId => send({ method: 'notifications/cancelled', params: { requestId, reason: 'no longer needed' } });
  const init = () => request('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
  const disconnect = error => { input.destroy(error); return running; };
  return { received, request, call, cancel, init, disconnect, end: async () => { input.end(); await running; } };
}
const strip = { version: 1, name: 'strip', width: 4, height: 2, palette: { k: '#000' }, frames: [{ name: 'a', ops: [{ op: 'pixel', x: 3, y: 1, color: 'k' }] }, { name: 'b', duration: 90 }] };
const info = reply => JSON.parse(reply.result.content[0].text);

test('MCP rejects malformed method params at the request boundary, including ping', async t => {
  const mcp = session({ directory: await temp(t, 'param-types') });
  t.after(mcp.end);
  await mcp.init().answered;
  for (const method of ['tools/list', 'ping', 'tools/call', 'server/discover']) {
    for (const params of [37, 'options', false, null, []]) {
      const { id, answered } = mcp.request(method, params);
      const reply = await answered;
      assert.equal(reply.id, id);
      assert.equal(reply.error?.code, -32602, method);
      assert.match(reply.error.message, /params.*object/i);
      assert.equal(Object.hasOwn(reply, 'result'), false);
    }
  }
  assert.deepEqual((await mcp.request('ping', {}).answered).result, {});
  assert.deepEqual((await mcp.request('ping').answered).result, {});
});

// Observe the production child, including the order in which it exits and its replacement starts.
function watchWorkers(t, onStart, preload) {
  const workers = [], fork = childProcess.fork;
  t.mock.method(childProcess, 'fork', (...args) => {
    if (preload) args[2] = { ...args[2], execArgv: [...args[2].execArgv, '--import', preload.href] };
    const child = fork(...args);
    workers.push(child);
    onStart?.(child);
    return child;
  });
  return workers;
}

// Hold the actual pool at its first dispatched measurement. Its catalog is already known, and
// advancing the supervisor's clock here does not depend on how fast this computer compiles.
const holdMeasurements = new URL('data:text/javascript,' + encodeURIComponent(`
  import os from 'node:os';
  import { syncBuiltinESMExports } from 'node:module';
  import { isMainThread, parentPort, Worker } from 'node:worker_threads';
  if (!isMainThread) {
    os.availableParallelism = () => 3;
    syncBuiltinESMExports();
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function(message, ...rest) {
      if (message?.entry) { parentPort.postMessage({ measurementHeld: true }); return; }
      return post.call(this, message, ...rest);
    };
  }
`));

test('preset discovery returns the catalog when its admitted measurements reach the tool deadline', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let measuring;
  watchWorkers(t, child => {
    const emit = child.emit.bind(child);
    t.mock.method(child, 'emit', (event, ...args) => {
      if (event === 'message' && args[0]?.measurementHeld) { measuring(); return true; }
      return emit(event, ...args);
    });
  }, holdMeasurements);
  const mcp = session({ directory: await temp(t, 'catalog-deadline') });
  t.after(mcp.end);
  await mcp.init().answered;
  const names = (await presetEntries()).map(entry => entry.name);
  for (const options of [{ full: true }, {}, { find: 'iso-cannon' }, { find: 'zzzzzzz' }]) {
    const held = new Promise(resolve => { measuring = resolve; });
    const call = mcp.call('pixel_help', { topic: 'presets', ...options });
    await Promise.race([held, call.answered.then(() => { throw Error('the listing finished before measurement'); })]);
    t.mock.timers.tick(50_000);
    const reply = await call.answered;
    assert.equal(reply.result.isError ?? false, false, JSON.stringify(info(reply)));
    const listing = info(reply);
    assert.match(listing.note, /listed without measuring/);
    if (options.full) {
      assert.deepEqual(listing.presets.map(entry => entry.name), names);
      assert.ok(listing.presets.some(entry => entry.name === 'iso-cannon' && entry.unmeasured));
    } else if (options.find === 'zzzzzzz') {
      // A search that finds nothing says where every preset is listed and what the pieces of shipped effects draw.
      assert.match(listing.guide, /^No preset matches "zzzzzzz"\. Presets are effects, simulations, tile sets and character rigs \(pixel_help \{"topic": "presets"\}, pixelbolt presets, lists them\)/);
      assert.deepEqual([listing.names, listing.pieces], [undefined, partsMenu()]);
    } else {
      assert.match(listing.presets['iso-cannon'], /not measured/);
      if (!options.find) assert.deepEqual(Object.keys(listing.presets), names);
    }
  }
  const held = new Promise(resolve => { measuring = resolve; });
  const cancelled = mcp.call('pixel_help', { topic: 'presets' });
  await Promise.race([held, cancelled.answered.then(() => { throw Error('the listing finished before cancellation'); })]);
  mcp.cancel(cancelled.id);
  const direct = await mcp.call('pixel_help', { topic: 'preset', name: 'iso-cannon' }).answered;
  assert.equal(info(direct).name, 'iso-cannon');
  assert.ok(mcp.received.every(reply => reply.id !== cancelled.id));
});

test('closing a client after a completed call lets its isolated tool worker exit normally', async t => {
  const workers = watchWorkers(t), mcp = session({ directory: await temp(t, 'idle-exit') });
  t.after(mcp.end);
  await mcp.init().answered;
  assert.equal(info(await mcp.call('pixel_validate', { project: strip }).answered).ok, true);
  assert.equal(workers.length, 1, 'a native worker failure must be isolated from the MCP process');
  assert.notEqual(workers[0].pid, process.pid);
  await mcp.end();
  assert.equal(workers[0].exitCode, 0);
  assert.equal(workers[0].signalCode, null);
});

test('losing an active tool process returns a diagnostic and the next call gets a fresh worker', async t => {
  let interrupt = true;
  const workers = watchWorkers(t, child => {
    const send = child.send.bind(child);
    t.mock.method(child, 'send', (message, ...args) => {
      if (message.name === 'pixel_validate' && interrupt) {
        interrupt = false;
        child.kill();
        return true;
      }
      return send(message, ...args);
    });
  });
  const mcp = session({ directory: await temp(t, 'worker-exit') });
  t.after(mcp.end);
  await mcp.init().answered;
  const ended = await mcp.call('pixel_validate', { project: strip }).answered;
  assert.equal(ended.result.isError, true);
  assert.match(info(ended).error, /pixel_validate.*(?:exit code|signal)/i);
  assert.deepEqual((await mcp.request('ping').answered).result, {});
  assert.equal(info(await mcp.call('pixel_validate', { project: strip }).answered).ok, true);
  assert.equal(workers.length, 2);
  assert.notEqual(workers[0].pid, workers[1].pid);
});

// Let the real writer put three bytes on disk before stopping it. The marker stays on the worker IPC
// channel so the test controls the interruption without racing a filesystem notification or a timer.
const partialGif = new URL('data:text/javascript,' + encodeURIComponent(`
  import fs from 'node:fs/promises';
  import { syncBuiltinESMExports } from 'node:module';
  import { isMainThread, parentPort } from 'node:worker_threads';
  if (!isMainThread) {
    const write = fs.writeFile;
    fs.writeFile = async (file, data, options) => {
      if (!String(file).endsWith('.gif')) return write(file, data, options);
      await write(file, Buffer.from(data).subarray(0, 3), options);
      parentPort.postMessage({ heldGif: file });
      await new Promise(() => {});
    };
    syncBuiltinESMExports();
  }
`));

for (const interrupt of ['cancel', 'deadline', 'worker exit']) test(`an incomplete export is cleaned up after ${interrupt}`, async t => {
  if (interrupt === 'deadline') t.mock.timers.enable({ apis: ['setTimeout'] });
  const root = await temp(t, 'incomplete-export'), directory = path.join(root, 'new', 'exports');
  const previous = path.join(root, 'previous.bin'), original = Buffer.from([16, 0, 128, 255]);
  await writeFile(previous, original);
  let reached;
  const held = new Promise(resolve => { reached = resolve; });
  watchWorkers(t, child => {
    const emit = child.emit.bind(child);
    t.mock.method(child, 'emit', (event, ...args) => {
      if (event === 'message' && args[0]?.heldGif) { reached({ child, file: args[0].heldGif }); return true; }
      return emit(event, ...args);
    });
  }, partialGif);
  const mcp = session({ directory, root });
  t.after(mcp.end);
  await mcp.init().answered;
  const render = mcp.call('pixel_render', { project: strip, gif: {} });
  const { child, file } = await Promise.race([held, render.answered.then(reply => { throw Error('render finished before the held write: ' + JSON.stringify(info(reply))); })]);
  try {
    assert.equal((await readFile(file)).length, 3);
    assert.deepEqual((await mcp.request('ping').answered).result, {});
    const other = path.join(directory, 'another-session.bin');
    if (interrupt === 'worker exit') await writeFile(other, original);
    if (interrupt === 'cancel') mcp.cancel(render.id);
    else if (interrupt === 'deadline') t.mock.timers.tick(50_000);
    else child.kill();
    if (interrupt !== 'cancel') assert.equal((await render.answered).result.isError, true);
    assert.ok((await mcp.request('tools/list').answered).result.tools.length);
    if (interrupt === 'worker exit') {
      assert.deepEqual(await readdir(directory), ['another-session.bin']);
      assert.deepEqual(await readFile(other), original);
    } else assert.deepEqual(await readdir(root), ['previous.bin'], 'an incomplete export survived worker termination');
    assert.deepEqual(await readFile(previous), original);
    if (interrupt === 'cancel') assert.ok(mcp.received.every(reply => reply.id !== render.id));
  } finally { if (child.exitCode === null && child.signalCode === null) child.kill(); }
});

// Hold the first ordinary call at the worker IPC boundary. The server has dispatched it and owns
// its cancellation signal. The test decides exactly when the worker is allowed to answer.
function holdCall(t) {
  let entered, deliver;
  const started = new Promise(resolve => { entered = resolve; });
  const calls = [];
  watchWorkers(t, child => {
    const send = child.send.bind(child);
    t.mock.method(child, 'send', (message, ...args) => {
      if (message.name) {
        calls.push(message.name);
        if (calls.length === 1) {
          deliver = () => { if (child.connected) send(message, ...args); };
          entered(child);
          return true;
        }
      }
      return send(message, ...args);
    });
  });
  return { started, calls, release() { const pending = deliver; deliver = undefined; pending?.(); } };
}

test('an input stream error drains the cancelled queue and closes its worker before the server rejects', async t => {
  const hold = holdCall(t), mcp = session({ directory: await temp(t, 'disconnected') });
  let child;
  t.after(async () => {
    if (child && child.exitCode === null && child.signalCode === null) child.kill();
    await mcp.end().catch(() => {});
  });
  await mcp.init().answered;
  mcp.call('pixel_validate', { project: strip });
  child = await hold.started;
  mcp.request('tools/list');
  await mcp.request('ping').answered;
  const lost = new Error('client input disconnected');
  await assert.rejects(mcp.disconnect(lost), error => error === lost);
  assert.ok(child.exitCode !== null || child.signalCode !== null, 'the server rejected while its worker was still alive');
  assert.deepEqual(hold.calls, ['pixel_validate']);
  assert.equal(mcp.received.length, 2, 'only initialize and ping were answered before the disconnect');
});

test('only ping and cancellation bypass an outstanding tool request', async t => {
  const hold = holdCall(t), mcp = session({ directory: await temp(t, 'cancel') });
  t.after(async () => { hold.release(); await mcp.end(); });
  await mcp.init().answered;
  const active = mcp.call('pixel_validate', { project: strip });
  const child = await hold.started;
  const queued = mcp.call('pixel_validate', { project: strip }), list = mcp.request('tools/list'), missing = mcp.request('unknown-method');
  const ping = mcp.request('ping');
  assert.deepEqual((await ping.answered).result, {});
  assert.deepEqual(mcp.received.slice(1).map(reply => reply.id), [ping.id]);
  mcp.cancel(queued.id); mcp.cancel(active.id);
  const next = mcp.call('pixel_validate', { project: strip });
  assert.equal(info(await next.answered).ok, true);
  assert.ok((await list.answered).result.tools.length);
  assert.equal((await missing.answered).error.code, -32601);
  assert.deepEqual(mcp.received.slice(1).map(reply => reply.id), [ping.id, list.id, missing.id, next.id]);
  assert.deepEqual(hold.calls, ['pixel_validate', 'pixel_validate'], 'a cancelled queued job was never sent to a worker');
  assert.ok(child.exitCode !== null || child.signalCode !== null, 'the cancelled worker exited before its replacement answered');
});

test('an unknown MCP tool names the requested spelling and points to a tool the client can discover', async t => {
  const mcp = session({ directory: await temp(t, 'tool-spelling') });
  t.after(() => mcp.end());
  await mcp.init().answered;
  const typo = (await mcp.call('pixel_rendr', {}).answered).error;
  assert.equal(typo.code, -32602);
  assert.match(typo.message, /"pixel_rendr".*"pixel_render"/);
  const other = (await mcp.call('absent', {}).answered).error;
  assert.equal(other.code, -32602);
  assert.match(other.message, /"absent".*tools\/list/);
  const response = await mcp.request('tools/list').answered;
  assert.ok(response.result.tools.some(tool => tool.name === 'pixel_render'));
});

for (const stop of ['cancellation', 'deadline']) test(`staged saveAs copies roll back before the next tool after ${stop}`, async t => {
  if (stop === 'deadline') t.mock.timers.enable({ apis: ['setTimeout'] });
  const root = await temp(t, 'cancel-copies'), directory = path.join(root, 'exports');
  let seeStaged;
  const staged = new Promise(resolve => { seeStaged = resolve; });
  watchWorkers(t, child => {
    const send = child.send.bind(child);
    t.mock.method(child, 'send', (message, ...args) => {
      if (message === 'publish-copies') { seeStaged('staged'); return true; }
      return send(message, ...args);
    });
  });
  const mcp = session({ root, directory });
  t.after(mcp.end);
  await mcp.init().answered;
  const destinations = path.join(root, 'deliver');
  await mkdir(destinations);
  const original = JSON.stringify(strip);
  await writeFile(path.join(destinations, 'source.json'), original);
  const render = mcp.call('pixel_render', { project: strip, saveAs: { recipe: 'deliver/source.json', sheet: 'deliver/sheet.png' }, overwrite: true });
  try {
    assert.equal(await Promise.race([staged, render.answered.then(() => 'already answered')]), 'staged');
    const names = await readdir(destinations);
    assert.equal(names.filter(name => name.endsWith('.tmp')).length, 2);
    assert.deepEqual((await mcp.request('ping').answered).result, {});
  } finally {
    if (stop === 'deadline') t.mock.timers.tick(50_000);
    else mcp.cancel(render.id);
  }
  const next = await mcp.call('pixel_validate', { project: strip }).answered;
  assert.equal(info(next).ok, true);
  assert.deepEqual(await readdir(destinations), ['source.json']);
  assert.equal(await readFile(path.join(destinations, 'source.json'), 'utf8'), original);
  if (stop === 'cancellation') assert.ok(!mcp.received.some(reply => reply.id === render.id));
  else {
    const reply = await render.answered, failure = info(reply);
    assert.equal(reply.result.isError, true);
    assert.match(failure.error, /took longer.*copy was cancelled.*export was written/i);
    assert.equal(failure.path, 'saveAs.sheet');
    assert.equal(failure.revision, info(next).revision);
    assert.equal(path.dirname(failure.directory), directory);
  }
  const folders = (await readdir(directory)).filter(name => name.startsWith('strip-'));
  assert.equal(folders.length, 1);
  assert.deepEqual(JSON.parse(await readFile(path.join(directory, folders[0], 'strip.pixel.json'), 'utf8')), strip);
});

test('only a revision on disk can carry a recipe between calls or server sessions', async t => {
  const root = await temp(t, 'state'), directory = path.join(root, 'out');
  const start = async folder => {
    const mcp = session({ root, directory: folder });
    t.after(mcp.end);
    await mcp.init().answered;
    return mcp;
  };
  const client = await start(directory), checked = info(await client.call('pixel_validate', { project: strip }).answered);
  assert.equal(checked.ok, true);
  const revision = { revision: checked.revision }, read = mcp => mcp.call('pixel_validate', revision).answered;
  assert.equal((await client.call('pixel_validate', {}).answered).result.isError, true, 'a later call has no implicit current recipe');
  const store = path.join(directory, '.revisions'), away = path.join(root, 'saved-store');
  await rename(store, away);
  try { assert.equal((await read(client)).result.isError, true, 'the same worker must read its revision from disk'); }
  finally { await rename(away, store); }
  assert.equal(info(await read(client)).revision, checked.revision);
  await client.end();
  const restarted = await start(directory);
  assert.deepEqual(info(await read(restarted)), checked);
  const separate = await start(path.join(root, 'other'));
  assert.equal((await read(separate)).result.isError, true);
});

test('MCP ignores cancelling initialize, an unknown request or one already answered', async t => {
  const dir = await temp(t, 'cancel-ignored'), mcp = session({ directory: dir });
  t.after(mcp.end);
  try {
    const init = mcp.init(); mcp.cancel(init.id);
    assert.equal((await init.answered).result.serverInfo.name, 'pixelbolt');
    mcp.cancel(999); mcp.cancel('unknown');
    const done = mcp.call('pixel_validate', { project: strip });
    assert.equal(info(await done.answered).ok, true);
    mcp.cancel(done.id);
    assert.deepEqual((await mcp.request('ping').answered).result, {});
    assert.equal(info(await mcp.call('pixel_validate', { project: strip }).answered).ok, true);
    assert.equal(mcp.received.filter(message => message.id === done.id).length, 1);
  } finally { await mcp.end(); }
});

test('MCP answers every request queued behind a long call, in order, past the point where it stops reading', async t => {
  const hold = holdCall(t), mcp = session({ directory: await temp(t, 'queue') });
  t.after(async () => { hold.release(); await mcp.end(); });
  await mcp.init().answered;
  const first = mcp.call('pixel_validate', { project: strip });
  await hold.started;
  // More requests than the server holds before it pauses reading; the rest wait in the pipe.
  const many = Array.from({ length: 300 }, () => mcp.call('no_such_tool', {}));
  hold.release();
  const replies = await Promise.all(many.map(request => request.answered));
  assert.ok(replies.every(reply => reply.error?.code === -32602 && reply.error.message.includes('"no_such_tool"') && reply.error.message.includes('tools/list')));
  const ids = new Set(many.map(request => request.id));
  assert.deepEqual(mcp.received.filter(message => ids.has(message.id)).map(message => message.id), many.map(request => request.id));
  assert.equal(info(await first.answered).ok, true);
  assert.deepEqual(hold.calls, ['pixel_validate']);
});
