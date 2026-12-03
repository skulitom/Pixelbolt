import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
const root=path.resolve(process.argv[2]),file=path.join(root,'src/fluid-grid.js');
const text=readFileSync(file,'utf8'),old='work: 400000000 }';
assert.equal(text.split(old).length,2);
writeFileSync(file,text.replace(old,'work: 410000000 }'));
