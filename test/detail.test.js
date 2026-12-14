import test from 'node:test';
import assert from 'node:assert/strict';
import { renderProject, displayPixels, scalePixels, hasDrawing, buildAtlas } from '../src/core.js';
import { compilePoses } from '../src/authoring.js';
import { animationGIF } from '../src/gif.js';
import { createBundle } from '../src/export.js';
import { decodePNG } from '../src/import.js';

const base = { version:1, name:'tile', width:19, height:19, palette:{ a:'#f44050', b:'#ffefde', c:'#182746' } };
const rows = ['aaaaaaa','abbbbaa','abaaaaa','aaaaaaa','aaaaaaa','aaaaaaa','aaaaaaa'];
const poses = { ...base, format:'pixelforge-poses', parts:{square:{rows,anchor:[3,3]}},
  poses:[0,27,90,180,-27].map((rotate,i)=>({name:'spin'+i,origin:[9,9],parts:[{name:'tile',part:'square',rotate}]})) };
const roundTrip = () => JSON.parse(JSON.stringify(compilePoses(poses).recipe));
const at = (data,x,y,s=4) => [...data.slice((19*s*y+x)*4,(19*s*y+x)*4+4)];
const red=[244,64,80,255], cream=[255,239,222,255], dark=[24,39,70,255], blank=[0,0,0,0];

test('an angled square samples its original paint at screen pitch through a recipe round trip',()=>{
  const recipe=roundTrip(), p=renderProject(recipe);
  for (const i of [0,2,3]) {
    const {data}=p.frames[i];
    assert.deepEqual(displayPixels(data,19,19),scalePixels(data,19,19,4));
  }
  for (const [index,angle] of [[1,27],[4,-27]]) {
    const {data}=p.frames[index], fine=displayPixels(data,19,19);
    assert.equal(hasDrawing(data),true);
    assert.deepEqual(displayPixels(data,19,19,1),data);
    assert.notDeepEqual(fine,scalePixels(data,19,19,4));
    const c=Math.cos(angle*Math.PI/180), t=Math.sin(angle*Math.PI/180);
    for(let y=0;y<76;y++) for(let x=0;x<76;x++){
      const dx=(x+.5-38)/4, dy=(y+.5-38)/4;
      const u=Math.floor(3.5+c*dx+t*dy), v=Math.floor(3.5-t*dx+c*dy);
      assert.deepEqual(at(fine,x,y),({a:red,b:cream})[rows[v]?.[u]]??blank);
    }
  }
  const op=recipe.frames[1].layers[0].ops[0];
  op.turn.source='missing';
  assert.throws(()=>renderProject(recipe),/turn.source/);
});

test('fractional moves keep the cell size, layer order, clipping, alpha and final overrides',()=>{
  const spec={...base,stableMotion:true,frames:[{name:'run',groups:{body:[.25,.25]},
    layers:[{name:'ground',ops:[{op:'pixel',x:1,y:0,color:'c'}]},
      {name:'tile',group:'body',x:.25,ops:[{op:'grid',rows:['ab']}]},
      {name:'front',ops:[{op:'pixel',x:2,y:1,color:'c'}]}],pixels:[{x:0,y:1,color:'b'}]},
    {name:'edge',layers:[{name:'tile',x:-.5,opacity:.5,ops:[{op:'grid',rows:['aa']}]}]}]};
  const p=renderProject(spec), fine=displayPixels(p.frames[0].data,19,19);
  assert.deepEqual(at(fine,1,1),blank);
  assert.deepEqual(at(fine,4,0),dark);
  assert.deepEqual(at(fine,2,1),red);
  assert.deepEqual(at(fine,5,1),red);
  assert.deepEqual(at(fine,6,1),cream);
  assert.deepEqual(at(fine,9,4),dark);
  assert.deepEqual(at(fine,0,4),cream);
  assert.deepEqual(at(displayPixels(p.frames[1].data,19,19),5,0),[244,64,80,128]);
  assert.deepEqual(at(displayPixels(p.frames[1].data,19,19),6,0),blank);
});

test('motion uses the whole named drawing, with authored shape and color changes respected',()=>{
  const f=(name,points,color='a')=>({name,layers:[{name:'square',ops:[{op:'polygon',points,color}]}]});
  const spec={...base,stableMotion:true,frames:[
    f('rest',[[6,6],[12,6],[12,12],[6,12]]),
    f('turn',[[9,9-3*Math.SQRT2],[9+3*Math.SQRT2,9],[9,9+3*Math.SQRT2],[9-3*Math.SQRT2,9]]),
    f('repaint',[[6,6],[12,6],[14,12],[6,12]],'b')
  ]};
  const p=renderProject(spec);
  assert.ok(hasDrawing(p.frames[1].data));
  assert.deepEqual(displayPixels(p.frames[2].data,19,19),scalePixels(p.frames[2].data,19,19,4));
});

test('a bending drawing keeps a complete local grid at a named point across seeks and blinks',()=>{
  const frames = [.125,.375,.625,.875].map((offset,i)=>{
    const x = 6+offset, y = 8.25;
    return { name:'f'+i, points:{eye:[x,y]}, layers:[{name:'mask',ops:[
      {op:'polygon',points:[[1,1],[15,2+i],[13,13],[2,15]],color:'a'},
      {op:'ellipse',x:x-1,y:y-1,w:3,h:3,color:'c'},
      {op:'pixel',x,y,color:i===2?'c':'b'}
    ]}] };
  });
  const p=renderProject({...base,stableMotion:true,frames});
  for(const index of [3,2,0,1,3]){
    const {data}=p.frames[index],fine=displayPixels(data,19,19,8);
    const left=49+index*2;
    assert.deepEqual(at(fine,left-1,66,8),dark);
    assert.deepEqual(at(fine,left+8,66,8),dark);
    for(let y=66;y<74;y++)for(let x=left;x<left+8;x++)
      assert.deepEqual(at(fine,x,y,8),index===2?dark:cream);
  }
});

test('the screen preview and GIF carry motion while the game atlas keeps its exact pixel grid',async()=>{
  const recipe=roundTrip(); recipe.sheet={scale:2,columns:5};
  const {files,project}=await createBundle(recipe);
  const screen=files.get('preview.html').toString().match(/data:image\/png;base64,([^"]+)/);
  assert.ok(screen);
  const png=Buffer.from(screen[1],'base64');
  assert.equal(png.readUInt32BE(16),76);
  assert.equal(png.readUInt32BE(20),76);
  assert.ok(png.includes(Buffer.from('acTL')));
  const sheet=buildAtlas(project);
  assert.deepEqual([...sheet.data],[...decodePNG(files.get('tile.png')).data]);
  assert.deepEqual([...decodePNG(files.get('frames/spin1.png')).data],[...scalePixels(project.frames[1].data,19,19,2)]);
  assert.equal(animationGIF(project).width,76);
  assert.equal(animationGIF(project,undefined,{scale:1}).width,19);
});
