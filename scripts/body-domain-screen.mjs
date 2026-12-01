// Measure one complete public-call pair per geometry before paying for repeated native comparisons.
// Preserve a timeout from either revision and continue measuring the other revision.
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const bench = fileURLToPath(new URL('./bench-body-domain.mjs', import.meta.url));
const [pin, candidate, file] = process.argv.slice(2).map(arg => path.resolve(arg));
const result = { node:process.version, platform:process.platform, arch:process.arch, cases:{} };
writeFileSync(file, JSON.stringify(result) + '\n', { flag:'wx' });
for (const shape of ['pinned-cloth','obstacle-faces','subpixels']) {
  const row = result.cases[shape] = {};
  for (const [side, root, size, expectation] of [
    ['refused',pin,'new','refuse'],['proposed',candidate,'new','admit'],['original',pin,'old','admit'],['same',candidate,'old','admit']
  ]) {
    const start = performance.now();
    const child = spawnSync(process.execPath, [bench,'--check-mcp',root,shape,size,expectation], {
      encoding:'utf8',windowsHide:true,timeout:120000,maxBuffer:8<<20
    });
    row[side] = child.status === 0 ? JSON.parse(child.stdout) : {
      failed:true, elapsedMs:performance.now()-start, status:child.status, signal:child.signal,
      error:child.error?.message, diagnostics:(child.stderr||child.stdout).slice(-12000)
    };
    writeFileSync(file, JSON.stringify(result,null,2)+'\n');
    console.log(shape,side,row[side].ms ?? row[side].elapsedMs,row[side].memory?.upperBoundMB ?? (row[side].failed?'failed':'refusal'));
  }
}
