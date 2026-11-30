// Run the README's figure walkthrough in an empty working folder with its shipped inputs.
// Its arguments come from the page, so a stale filename or flag fails at the same step a reader would.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { previewSource } from '../scripts/verify-docs.mjs';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const cli = fileURLToPath(new URL('../bin/pixelbolt.js', import.meta.url));
const run = promisify(execFile);

test("the README's figure commands preview, expand, draft and review the shipped rig", async t => {
  const page = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  const section = page.split('## Figures in motion\n')[1].split(/^## /m)[0];
  const lines = section.match(/```sh\n([\s\S]*?)```/)[1].trim().split('\n');
  const cwd = await mkdtemp(path.join(os.tmpdir(), 'pixelbolt-readme-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const sample = new URL('../examples/hero.poses.json', import.meta.url);
  await mkdir(path.join(cwd, 'examples'));
  await copyFile(sample, path.join(cwd, 'examples', 'hero.poses.json'));

  const steps = [];
  for (const line of lines) {
    const [, words] = /^node bin\/pixelbolt\.js (.+)$/.exec(line);
    const args = words.trim().split(/\s+/);
    if (args[0] === 'preview') {
      assert.deepEqual(await previewSource(args, cwd), JSON.parse(await readFile(sample, 'utf8')));
      steps.push('preview');
      continue;
    }
    const { stdout } = await run(process.execPath, [cli, ...args], { cwd });
    const reply = JSON.parse(stdout);
    assert.equal(reply.ok, true, line);
    if (args.includes('--expand')) {
      const expanded = JSON.parse(await readFile(path.join(cwd, reply.source), 'utf8'));
      assert.equal(expanded.format, 'pixelforge-poses');
      assert.ok(Object.keys(expanded.poses).length > 1);
      steps.push('expand');
    } else if (args.includes('--draft-views')) {
      assert.deepEqual(Object.keys(reply.drafts.boot.views), ['15', '345']);
      assert.ok(reply.drafts.hand.views['45']);
      const image = await readFile(path.join(cwd, args[args.indexOf('--preview') + 1]));
      assert.deepEqual([...image.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
      steps.push('draft');
    } else {
      assert.equal(reply.motion.animation, 'run');
      assert.equal(reply.motion.speed, 48);
      steps.push('inspect');
    }
  }
  assert.deepEqual(steps, ['preview', 'expand', 'draft', 'inspect']);
});
