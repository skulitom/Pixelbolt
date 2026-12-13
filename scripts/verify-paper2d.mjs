// Optional Windows integration test. No existing project or workspace content
// is imported into. Pass the full path to UnrealEditor-Cmd.exe to run it.
import { mkdtempSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, basename } from 'node:path';
import { spawnSync } from 'node:child_process';
import { compilePoses, compileNormals, createBundle, scalePixels } from '../src/index.js';

const exe = resolve(process.argv[2] ?? '');
if (basename(exe).toLowerCase() !== 'unrealeditor-cmd.exe') throw Error('Supply UnrealEditor-Cmd.exe');
const root = mkdtempSync(join(tmpdir(),'pixelbolt-paper-')).replaceAll('\\','/');
console.log(root);
const put = (name,bytes) => writeFileSync(join(root,name),bytes,{flag:'wx'});
const fixture = name => JSON.parse(readFileSync(new URL('../examples/'+name+'.json',import.meta.url)));
const hero = compilePoses(fixture('hero.poses')).recipe;
const odd = { version:1,width:17,height:19,palette:{a:'#ac3312',b:'#5898ca77'},
  frames:[{name:'opaque',duration:41,ops:[{op:'rect',x:4,y:4,w:8,h:8,color:'a'}]},
    {name:'edge',duration:59,ops:[{op:'rect',x:3,y:3,w:9,h:12,color:'b'}]}],
  animations:{flash:{loop:false,frames:['opaque','edge','opaque']}} };
const cases = [['walker',hero,1,false],['packed',hero,2,true],['spirit',fixture('forest-spirit'),2,true],['odd',odd,1,false]];
for(const [name,source,scale,trim] of cases) {
  const recipe={...source,name,sheet:{scale,trim,padding:1,columns:Math.min(6,source.frames.length)}};
  const normal=compileNormals({version:1,format:'pixelforge-normals',recipe}).recipe;
  const emissive=name==='odd'?{...recipe,palette:{a:'#ffb300',b:'#75ffdd77'}}:undefined;
  const {files,project}=await createBundle(recipe,{normal,emissive,paper2d:true});
  if (source===hero) {
    const pose=project.frames.find(f=>f.name==='walk-down-a');
    const rgb=scalePixels(pose.data,32,36,scale).filter((_,i)=>i%4!==3);
    put(name+'.rgb',rgb.map(b=>Math.round(255*(b<=10?b/3294.6:((b/255+0.055)/1.055)**2.4))));
  }
  for(const [file,data] of files) if(file.startsWith(name+'.') && /(?:atlas\.json|paper2d\.json|\.png)$/.test(file)) put(file,data);
  if(name==='walker') put('pixelbolt_paper2d.py',files.get('pixelbolt_paper2d.py'));
}
put('Test.uproject',JSON.stringify({FileVersion:3,DisableEnginePluginsByDefault:true,
  Plugins:['Paper2D','PythonScriptPlugin'].map(Name=>({Name,Enabled:true}))}));
copyFileSync(new URL('./verify-paper2d.py',import.meta.url),root+'/verify.py');
copyFileSync(new URL('./render-paper2d.py',import.meta.url),root+'/render.py');
for (const stage of ['write','reopen',...(process.argv.includes('--render')?['render']:[])]) {
  const log=root+'/'+stage+'.log';
  const gpu=stage==='render';
  const p=spawnSync(exe,[root+'/Test.uproject','-ExecutePythonScript='+root+(gpu?'/render.py':'/verify.py'),
    '-RenderOffScreen',gpu?'-AllowCommandletRendering':'-nullrhi','-unattended','-nosplash','-nosound','-nop4','-NoAnalytics',
    '-abslog='+log,'-DDC=(Local=(Type=FileSystem,Path='+root+'/DDC))'],
    {env:{...process.env,PIXELBOLT_TEST:stage},cwd:root,stdio:'ignore',windowsHide:true,timeout:gpu?720000:240000});
  if (p.error || p.status) throw Error(String(p.error??p.status)+' see '+log);
  console.log(readFileSync(root+'/'+stage+'.json','utf8'));
}
