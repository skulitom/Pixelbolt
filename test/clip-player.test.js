import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compilePoses, renderProject, createBundle, clipTrack, createClipPlayer, readClipTrack, verifyMotionTrack } from '../src/index.js';
import { embedBundleRecipe } from '../src/export.js';

const load = name => compilePoses(JSON.parse(readFileSync(new URL('../examples/'+name+'.poses.json',import.meta.url))));
const hero = load('hero'), settings = { animation:'walk', metadata:hero.metadata, travel:true };
const walk = clipTrack(renderProject(hero.recipe),settings);

test('nine moving cycles score entire stances, including the wrap, the pivot and the held pose', () => {
  for(const [key,cycles] of Object.entries({
    hero:{walk:4096,run:9994},'hero-sword':{walk:4096},knight:{walk:3072},
    fox:{walk:3072,trot:5386,run:8520},'sprite-walk':{walk:4096,'walk-left':4096}
  })) {
    const {recipe,metadata}=load(key);
    for(const [animation,total] of Object.entries(cycles)) {
      const t=clipTrack(renderProject(recipe),{metadata,animation,travel:true});
      assert.equal(t.travel.total,total);
      assert.equal(t.travel.direction,animation==='walk-left'?-1:1);
      assert.equal(t.fit.fitted.x,0);
      assert.equal(t.fit.fitted.y,1);
      assert.ok(t.fit.fitted.longestHold>0);
    }
  }
  assert.deepEqual(walk.cues.map(c=>c.ms),[0,320]);
  assert.equal(walk.fit.fitted.longestHold,2);
  assert.equal(walk.fit.fitted.canvasY,0);
  const jump=clipTrack(renderProject(hero.recipe),{...settings,animation:'jump'});
  assert.ok(jump.fallback.length);
  const both=createClipPlayer(jump).advance(400).events;
  assert.deepEqual(both.map(c=>c.absolute),[400,400]);
  assert.equal(both[0].occurrence,both[1].occurrence);
  assert.notEqual(both[0].name,both[1].name);
  assert.deepEqual(both.map(e=>e.world),[[0,-4],[0,-4]]);
});

test('distance and time are absolute, seeks silent, starts explicit and roots sampled at crossings', () => {
  const p=createClipPlayer(walk,{mode:'distance'});
  assert.equal(p.start().events.length,1);
  assert.equal(p.start().events.length,0);
  for(let n=0;n<=12288;n++) {
    const s=p.sample(n);
    assert.deepEqual([s.lap,s.position],[Math.floor(n/4096),Math.floor(n/512)%8]);
  }
  for(const hz of [30,60,144]) {
    const ids=[];
    p.seek(0);
    for(let i=1;i<=hz;i++) ids.push(...p.advance(Math.floor(i*12288/hz)).events.map(e=>e.id));
    assert.deepEqual(ids,['0/1','1/0','1/1','2/0','2/1','3/0']);
  }
  assert.throws(()=>p.advance(0),/forward/);
  assert.throws(()=>p.advance(2000000),/256/);
  assert.deepEqual(p.advance(12288).events,[]);
  assert.deepEqual(p.seek(0).events,[]);
  assert.deepEqual(p.advance(4096).events.map(c=>c.root[0]),[8,16]);
  const t=createClipPlayer(walk,{root:x=>[x,1]});
  t.seek(250);
  assert.deepEqual(t.advance(1300).events.map(e=>e.root[0]),[320,640,960,1280]);
  const options={holdRoot:true,mode:'distance'};
  const h=createClipPlayer(walk,options).sample(300), flipped=createClipPlayer(walk,{...options,flipX:true}).sample(300);
  assert.equal(h.drawn[0],0);
  assert.equal(h.actor[0],300/256);
  assert.equal(flipped.points.nearShinFoot[0],-h.points.nearShinFoot[0]);
});

test('split and unsplit forward advances agree with integer tick lookup on 1386 intervals', () => {
  const frames=[3,3,4].map((duration,i)=>({name:'f'+i,duration}));
  for(const loop of [true,false]) {
    const project=renderProject({version:1,name:'marks',width:4,height:4,frames,
      animations:{play:{frames:frames.map(f=>f.name),loop}}});
    const track=clipTrack(project,{animation:'play',cues:[0,1,1,2].map((position,i)=>({position,name:'a'+i}))});
    const p=createClipPlayer(track);
    for(let a=0;a<=20;a++) for(let b=a;b<43;b++) {
      const ref=[];
      for(let t=a+1;t<=b;t++) for(const c of track.cues) if((loop?t%10:t)===c.ms) ref.push([c.name,t]);
      const get=(x,y)=>{p.seek(x);return p.advance(y).events.map(c=>[c.name,c.absolute]);};
      const mid=Math.floor((a+b)/2);
      assert.deepEqual(get(a,b),ref);
      assert.deepEqual([...get(a,mid),...get(mid,b)],ref);
    }
  }
});

test('trim, scale, byte identity, embedded recipes and mutated records', async () => {
  const spec={...hero.recipe,sheet:{scale:2,trim:true,padding:1}};
  const b=await createBundle(spec,{motionTrack:settings}), f=key=>b.files.get('hero.'+key);
  for(const embed of [false,true]) {
    if(embed) await embedBundleRecipe(b,spec,'1.0.0');
    const data=verifyMotionTrack(b.files,spec,settings);
    const id=f('motion.sha256').toString().trim();
    assert.deepEqual(await readClipTrack(f('motion.json'),f('atlas.json'),f('png'),id),data);
    assert.deepEqual(data.cues,walk.cues);
    await assert.rejects(readClipTrack(f('motion.json'),f('atlas.json'),Buffer.of(1),id),/stale/);
  }
  assert.throws(()=>verifyMotionTrack(b.files,spec,{...settings,speed:25}),/altered/);
  for(const edit of [
    t=>t.version++,t=>t.loop=0,t=>t.entries.reverse(),t=>t.entries[1].hold=0,t=>t.entries[0].ms++,
    t=>t.entries[0].contacts.push('missing'),t=>t.travel.total++,t=>t.travel.steps.pop(),t=>t.travel.steps[2]=0,
    t=>t.cues.reverse(),t=>t.cues.pop(),t=>t.cues[0].at[0]++,t=>t.cues[0].frame='bad'
  ]) {
    const t=JSON.parse(JSON.stringify(walk));
    edit(t);
    assert.throws(()=>createClipPlayer(t));
  }
});

test('repeated drawings, manual steps, fallback and optional attachments', () => {
  const frames=[{name:'a',duration:50,anchor:[0,1],points:{L:[1,2],R:[3,2]}},
    {name:'b',duration:150,anchor:[0,2],points:{L:[3,1],R:[1,1]}},{name:'c',duration:40}];
  const p=renderProject({version:1,name:'manual',width:4,height:4,frames,
    animations:{a:{frames:['a','b','a']},b:{frames:['a','c']}}});
  const setup={animation:'a',contacts:[['L','R'],['L','R'],[]],travel:true,speed:10};
  assert.match(clipTrack(p,setup).fallback.join(),/contradictory/);
  assert.match(clipTrack(p,{...setup,speed:0.0001}).fallback.join(),/precision/);
  assert.throws(()=>clipTrack(p,{...setup,contacts:[[],['x'],[]]}),/a\[1\].*missing/);
  const t=clipTrack(p,{animation:'b',steps:[64,128],direction:-1,cues:[{name:'spark',position:0,until:2,marker:'L'}]});
  const player=createClipPlayer(t,{mode:'distance'});
  assert.deepEqual(player.sample(0).active,['spark']);
  assert.deepEqual(player.sample(64).active,[]);
  assert.equal(player.sample(64).actor[0],-0.25);
});
