// Pictures painted with the `forms` operation, the ones an agent reads before drawing its own: a character standing, a
// portrait, a building and a set of icons. generate-examples.js writes them to examples/. Judge a change by eye, large
// and at its own size: these set the level a first draft starts from. The courier, the fisher, the pony and the kingfisher move, and their
// parts are painted from the same shapes (docs/agent-craft.md, Painted characters).
const ramps = rows => rows.map(row => [...row]);
const still = (name, width, height, palette, rows, frames) => ({ version: 1, name, width, height, palette, ramps: ramps(rows), animations: {},
  frames: Object.entries(frames).map(([frame, shapes]) => ({ name: frame, ops: [{ op: 'forms', shapes }] })) });
const field = { a:'#2b1a2e',b:'#6a3140',c:'#a8574d',d:'#dc9670',e:'#f6cb9c',f:'#ffe9c9',
  g:'#13262e',h:'#1f4a47',i:'#357a5c',j:'#6aaa66',k:'#b7d479',
  l:'#2a1c20',m:'#50333a',n:'#80553f',o:'#b58351',p:'#dfb778',
  q:'#241d33',r:'#4c2a3d',s:'#8c3b3a',t:'#c9613c',u:'#eda25a',
  v:'#232a3d',w:'#465570',x:'#8195a8',y:'#c4d3d6',z:'#f4faf2',
  A:'#4a2a1c',B:'#94521e',C:'#d99a2b',D:'#f7d35a',E:'#fff6b8', '0':'#18121f' };
const fieldRamps = ['abcdef', 'ghijk', 'lmnop', 'qrstu', 'vwxyz', 'ABCDE'];

const ranger = still('ranger', 56, 72, field, fieldRamps, { stand: [
  { limb:[[43,6,1.2],[38,68,1.2]], curve:false, color:'n' },
  { points:[[43.5,-1],[46,5],[43,10],[40.5,5]], color:'y', shine:1 },
  { name:'cloak', points:[[24,22],[31,21],[33,28],[30,44],[27,56],[20,59],[9,57],[13,48],[13,37],[18,27]], curve:true, color:'s', texture:{ type:'hair', size:3, along:100, depth:.6 } },
  { limb:[[33,28,3.4],[37,33,3],[40,31,2.4]], color:'i', tone:-1 },
  { limb:[[31,45,4.6],[34,53,3.8],[35,61,3]], color:'o', tone:-1 },
  { points:[[31,58],[38,58],[38,63],[43,65],[43,68],[31,68]], color:'n', tone:-1 },
  { limb:[[25,46,5],[24,54,4],[21,62,3.2]], color:'o' },
  { points:[[17,57],[25,57],[25,63],[30,65],[30,69],[16,69]], color:'n', lift:1 },
  { limb:[[17.5,57,1.4],[24.5,57,1.4]], color:'p', lift:1 },
  { name:'tunic', points:[[22,23],[32,23],[36,28],[34,37],[36,49],[28,52],[18,49],[20,38],[19,29]], curve:true, color:'i' },
  { limb:[[19.5,39,1.6],[27,41,1.6],[34.5,39,1.6]], color:'n', lift:1 },
  { points:[[26,39],[29,39],[29,43],[26,43]], form:'flat', bevel:1, color:'C', lift:0 },
  { points:[[17,41],[22,42],[22,48],[16,47]], color:'n' },
  { points:[[22,8],[25,6],[35,6],[37,9],[37,12],[39.5,15],[37,16],[37,18],[34,21],[29,21],[25,18]], name:'head', color:'d' },
  { points:[[21,21],[28,19],[35,21],[34,26],[27,28],[21,26]], curve:true, color:'t', texture:{ type:'hair', size:2, along:10, depth:.5 } },
  { limb:[[22,25,2.4],[15,29,1.8],[8,27,.6]], color:'t', lift:1 },
  { name:'hair', points:[[38,8],[38,8],[36,3],[28,1],[21,4],[19,11],[21,17],[21,17],[24,16],[25,11],[29,11],[31,8]], curve:true, color:'t', tone:-1, texture:{ type:'hair', size:1.4, along:20, depth:.8 }, lift:1 },
  { ellipse:[26.5,14,1.4,1.9], color:'d', lift:1 },
  { on:'head', points:[[34,11.6],[35,11.6],[35,14],[34,14]], form:'flat', color:'0' }, { on:'head', limb:[[32,10,.2],[36,9.6,.2]], color:'b' }, { on:'head', limb:[[34,18,.2],[36,17.6,.2]], color:'b' }, { on:'head', ellipse:[31.5,16,1.6,.8], color:'d', tone:-1 },
  { limb:[[23,28,3.8],[24,36,3.4]], color:'i' }, { limb:[[24,36,2.8],[32,35.5,2.4],[39,31,2]], color:'j' },
  { limb:[[33,35,2.8],[37,32.5,2.6]], curve:false, color:'n', lift:1 }, { ellipse:[41,30.5,2.6,2.4], color:'d', lift:1 } ] });

const supplies = still('supplies', 32, 32, field, fieldRamps, {
  shield: [ { name:'rim', ellipse:[15.5,15.5,13,13], color:'x', shine:.6 }, { name:'wood', ellipse:[15.5,15.5,10.5,10.5], color:'t', lift:0 },
    { on:'wood', points:[[14,2],[17,2],[17,29],[14,29]], color:'y' }, { on:'wood', points:[[2,14],[29,14],[29,17],[2,17]], color:'y' },
    { ellipse:[15.5,15.5,4,4], color:'C', shine:1 }, ...[[6,8],[25,8],[6,23],[25,23]].map(([x,y]) => ({ ellipse:[x,y,.8,.8], color:'z', lift:0 })) ],
  boot: [ { points:[[8,4],[18,3],[18,14],[21,19],[28,21],[29,26],[8,26],[10,17]], curve:true, color:'n' }, { points:[[7,25],[29,25],[29,28],[14,28],[14,27],[12,27],[12,28],[7,28]], form:'roll', color:'m' },
    { limb:[[7.5,6,2],[13,6.6,2],[18.5,5,2]], color:'o' }, { limb:[[11,17,1.2],[16,17,1.2],[20,15,1.2]], color:'o', lift:1 }, { ellipse:[17,17,1.4,1.4], color:'D', shine:1 } ],
  lantern: [ { limb:[[10,8,.6],[12,2.5,.6],[19,2.5,.6],[21,8,.6]], color:'x' }, { points:[[15.5,4],[23,9],[23,11],[8,11],[8,9]], color:'w', shine:.6 },
    { name:'glass', points:[[9,11],[22,11],[23,18],[21,25],[10,25],[8,18]], curve:true, color:'C', lift:0 }, { on:'glass', points:[[15.5,12],[19,18],[18,23],[13,23],[12,18]], curve:true, form:'flat', color:'E' },
    { limb:[[11,11,.5],[10,18,.5],[11,25,.5]], color:'w', lift:0, mirror:15.5 }, { points:[[8,24],[23,24],[24,28],[7,28]], form:'roll', color:'w', shine:.5 } ],
  pear: [ { limb:[[16,8,.8],[17,4,.8],[19,2,1]], color:'n' }, { points:[[17,6],[17,6],[22,3],[27,5],[27,5],[23,8]], curve:true, color:'i' },
    { name:'fruit', points:[[15,6],[19,8],[20,13],[25,19],[23,27],[15.5,29],[8,27],[6,19],[11,13],[12,8]], curve:true, color:'j', shine:1 }, { on:'fruit', ellipse:[20,22,4,5], color:'t' } ] });

// Things a hand holds, sized for a figure about 48 pixels tall. Each is drawn round its grip at [0, 0], and x, y put it in
// the cell, so the same shapes serve as a part of a pixelforge-poses source attached at the hand.
const held = still('hand-props', 32, 32, field, fieldRamps, {
  // A straight blade: two planes, the lit edge and the shaded one, meet down its middle. Guard wider than the blade.
  sword: { at:[15,24], shapes: [ { points:[[-2,-3],[-2,-19],[0,-22],[2,-19],[2,-3]], form:'flat', color:'y', name:'blade' }, { on:'blade', points:[[1,-3],[1,-20],[2,-19],[2,-3]], form:'flat', color:'x' }, { limb:[[0,-2,1],[0,4,1]], color:'n' }, { limb:[[-4,-3,1],[4,-3,1]], color:'C', lift:1 }, { ellipse:[0,5,1.5,1.5], color:'C', shine:1 } ] },
  // One curve, back dark and edge pale, a small round guard, a long wrapped grip.
  katana: { at:[7,25], shapes: [ { limb:[[0,-3,1.2],[2,-10,1.2],[6,-17,1],[12,-23,.3]], color:'y' }, { limb:[[-1,-3,0],[1,-10,0],[5,-18,0],[11,-23,0]], color:'w', lift:0 }, { limb:[[0,-2,1],[-2,5,1]], color:'v' }, { limb:[[-2.6,-3,.9],[2.6,-2,.9]], color:'C', lift:1 } ] },
  // The limbs bend away from the string; the string is one straight line from tip to tip.
  bow: { at:[18,15], shapes: [ { limb:[[-6,-14,0],[-6,14,0]], curve:false, color:'y' }, { limb:[[-6,-14,.7],[-1,-9,1.2],[1,0,1.5],[-1,9,1.2],[-6,14,.7]], color:'o' }, { limb:[[.6,-2.5,1.8],[.6,2.5,1.8]], color:'m', lift:0 } ] },
  axe: { at:[13,23], shapes: [ { limb:[[0,6,1.1],[0,-18,1.1]], curve:false, color:'o' }, { points:[[-2,-17],[2,-17],[5,-19],[8,-20],[8,-20],[10,-14],[8,-8],[8,-8],[5,-10],[2,-11],[-2,-11]], curve:true, form:'flat', bevel:2, color:'x', name:'head' }, { on:'head', points:[[8,-20],[10,-14],[8,-8],[7,-9],[8.4,-14],[7,-19]], form:'flat', color:'z' } ] },
  // A ring to hang by, a cap, a lit pane between two posts, a base: the cap and the base are wider than the glass.
  lantern: { at:[15,5], shapes: [ { limb:[[-3,5,.5],[-3,2,.5],[0,0,.5],[3,2,.5],[3,5,.5]], color:'x' }, { points:[[-5,14],[-5,8],[5,8],[5,14],[5,18],[-5,18]], form:'flat', color:'C', name:'glass' }, { on:'glass', ellipse:[0,14,2.4,3.4], color:'E', glow:true }, { limb:[[-5,8,.4],[-5,18,.4]], curve:false, color:'w', lift:0 }, { limb:[[5,8,.4],[5,18,.4]], curve:false, color:'w', tone:-1, lift:0 }, { points:[[-2,4],[2,4],[6,8],[-6,8]], color:'x', form:'flat', facing:[-.3,-.6], lift:1 }, { points:[[-6,18],[6,18],[5,21],[-5,21]], form:'flat', bevel:1, color:'w', lift:0 } ] },
  // The crystal sits in a fork, held by it, not on the tip.
  staff: { at:[15,19], shapes: [ { limb:[[0,10,1.1],[0,-8,1.2]], curve:false, color:'n' }, { points:[[0,-19],[3,-14],[0,-8],[-3,-14]], form:'flat', bevel:2, color:'j', shine:1 }, { limb:[[0,-7,1.2],[-3,-9,1],[-4,-13,.6]], color:'o', lift:1 }, { limb:[[0,-7,1.2],[3,-9,1],[4,-13,.6]], color:'o', tone:-1, lift:1 } ] },
  // Seen three-quarters: narrower than tall, a pale rim, one bold device.
  shield: { at:[15,15], shapes: [ { name:'rim', points:[[-9,-11],[0,-13],[9,-11],[9,1],[5,9],[0,13],[-5,9],[-9,1]], curve:true, color:'y' }, { points:[[-7,-9],[0,-11],[7,-9],[7,1],[4,7],[0,10.5],[-4,7],[-7,1]], curve:true, color:'t', name:'face', lift:0 }, { on:'face', points:[[0,-7],[4,-1],[0,6],[-4,-1]], form:'flat', color:'D' } ] },
  // A cuff, then a hook open by more than its own thickness, so it is never a ring.
  hook: { at:[11,18], shapes: [ { points:[[-6,-4],[0,-3],[0,3],[-6,4]], form:'roll', color:'n' }, { limb:[[0,0,1.6],[4,0,1.2],[10,3,1.2],[14,-1,1.2],[13,-7,1],[9,-9,.4]], color:'y', shine:.6, lift:1 }, { ellipse:[0,0,1.6,3], color:'C', lift:1 } ] },
  // The handle stands off the mug by more than its own thickness, so a hand fits through and the gap reads.
  mug: { at:[21,17], shapes: [ { limb:[[-6,-4,1.1],[0,-4,1.1],[1,0,1.1],[0,4,1.1],[-6,4,1.1]], color:'x' }, { points:[[-17,-7],[-6,-7],[-6,8],[-17,8]], form:'column', color:'o', name:'staves', lift:1 }, { on:'staves', limb:[[-14,-7,0],[-14,8,0]], color:'n' }, { on:'staves', limb:[[-10,-7,0],[-10,8,0]], color:'n' }, { points:[[-17.4,5],[-5.6,5],[-5.6,7],[-17.4,7]], form:'column', color:'x', lift:0 }, { points:[[-18,-6],[-18,-10],[-14,-12],[-10,-11],[-6,-12],[-4,-9],[-5,-6],[-8,-6],[-9,-3],[-11,-3],[-12,-6]], curve:true, color:'f', lift:1 } ] },
  torch: { at:[15,23], shapes: [ { limb:[[0,6,1],[0,-6,1.6]], curve:false, color:'n' }, { points:[[-4,-7],[-5,-12],[-2,-17],[0,-22],[0,-22],[3,-16],[5,-11],[4,-7],[0,-5]], curve:true, color:'t', glow:true, name:'fire' }, { on:'fire', points:[[-3,-7],[-3,-11],[0,-17],[3,-11],[3,-7],[0,-6]], curve:true, color:'u', glow:true }, { on:'fire', ellipse:[0,-8.5,1.6,3], color:'E', glow:true }, { limb:[[-3,-6,1],[3,-6,1]], color:'m', lift:1 } ] },
  // The rod bends to its tip and the line hangs straight from it.
  rod: { at:[5,25], shapes: [ { limb:[[-3,4,1.3],[2,-3,1.1],[9,-13,.6],[17,-21,.3],[23,-22,.2]], color:'o' }, { limb:[[23,-22,0],[23,-9,0]], curve:false, color:'y' }, { ellipse:[23,-7.5,1.4,1.6], color:'t', shine:1 }, { ellipse:[2.5,.5,2,2], color:'w', shine:1, lift:1 } ] },
  // Open toward the viewer: two leaves, each its own plane, and lines that stop short of the edge.
  book: { at:[15,17], shapes: [ { points:[[-12,-6],[0,-4],[12,-6],[12,6],[0,8],[-12,6]], form:'flat', color:'s' }, { points:[[-11,-8],[-5,-8.5],[0,-6],[0,6],[-5,3.5],[-11,4]], curve:false, form:'flat', facing:[.4,-.3], color:'f', name:'left', lift:1 }, { points:[[11,-8],[5,-8.5],[0,-6],[0,6],[5,3.5],[11,4]], form:'flat', facing:[-.5,-.2], color:'f', name:'right', lift:1 }, ...[-5,-2,1].flatMap(y => [{ on:'left', limb:[[-9,y,0],[-3,y+1,0]], color:'d' }, { on:'right', limb:[[3,y+1,0],[9,y,0]], color:'d' }]), { limb:[[0,-6,0],[0,6,0]], color:'c', lift:0 } ] },
  pistol: { at:[7,18], shapes: [ { limb:[[-1,6,2.4],[1,0,2.2],[5,-3,2]], color:'n' }, { points:[[2,-7],[19,-7],[19,-3],[2,-3]], form:'roll', color:'x', shine:.6 }, { points:[[18,-8],[22,-8],[22,-2],[18,-2]], form:'roll', color:'C', lift:1 }, { limb:[[3,-1,.4],[6,2,.4],[9,-1,.4]], color:'C', lift:0 }, { limb:[[3,-7,1.2],[0,-10,.8]], color:'w', lift:1 } ] } });
const handProps = { ...held, frames: held.frames.map(({ name, ops: [{ shapes: { at: [x, y], shapes } }] }) => ({ name, ops: [{ op: 'forms', x, y, shapes }] })) };

const windmill = still('windmill', 96, 112, field, fieldRamps, { still: [
  { points:[[4,106],[10,101],[22,103],[34,100],[62,100],[74,103],[86,100],[92,106],[70,110],[26,110]], curve:true, color:'i', texture:{ type:'leaves', size:4 } },
  { name:'tower', points:[[36,44],[60,44],[67,103],[29,103]], form:'column', color:'e', texture:{ type:'stone', size:7, depth:.25 } },
  { points:[[29,88],[67,88],[69,104],[27,104]], form:'column', color:'x', texture:{ type:'stone', size:6 } },
  { points:[[33,40],[63,40],[65,47],[31,47]], form:'roll', color:'n' },
  { points:[[48,14],[48,14],[60,24],[66,42],[66,42],[48,45],[30,42],[30,42],[36,24]], curve:true, color:'t', texture:{ type:'bricks', size:4, depth:.6 }, lift:3 },
  { points:[[42,104],[42,90],[45,85],[48,84],[51,85],[54,90],[54,104]], form:'flat', bevel:1, color:'n' }, { points:[[44,104],[44,91],[48,86],[52,91],[52,104]], form:'flat', color:'o', texture:{ type:'planks', size:3, along:90 }, lift:0 }, { ellipse:[50.5,97,.8,.8], color:'D' },
  { ellipse:[42,66,5,6], color:'n' }, { ellipse:[42,66,3.2,4.2], form:'flat', color:'D', lift:0 }, { limb:[[42,61,0],[42,71,0]], color:'n', lift:0 }, { limb:[[38,66,0],[46,66,0]], color:'n', lift:0 },
  ...[[1,-.35],[.35,1],[-1,.35],[-.35,-1]].flatMap(([u,v]) => { const c=[48,39], at=(l,s)=>[c[0]+u*l-v*s, c[1]+v*l+u*s]; return [
    { points:[at(9,1),at(34,1),at(34,9),at(9,8)], form:'flat', color:'e', lift:3 }, { limb:[[...at(0,0),1.2],[...at(36,0),1]], curve:false, color:'n', lift:2 }]; }),
  { ellipse:[48,39,3.5,3.5], color:'x', shine:1 },
  { points:[[12,106],[13,97],[17,93],[24,95],[26,106]], curve:true, color:'j', texture:{ type:'leaves', size:5, depth:.8 } }, { points:[[74,107],[75,100],[80,97],[86,101],[87,107]], curve:true, color:'i', texture:{ type:'leaves', size:4, depth:.8 } } ] });

// A ship's captain, head turned three-quarters to the right: the face's middle line sits right of centre.
const face = [
  { name:'back-hair', points:[[14,24],[20,16],[44,16],[48,28],[46,44],[40,50],[18,50],[11,42]], curve:true, color:'n', texture:{ type:'hair', size:1.8, along:80 } },
  { name:'coat', points:[[2,64],[4,54],[14,48],[24,46],[42,46],[52,49],[60,56],[62,64]], curve:true, color:'i' },
  { points:[[25,42],[41,42],[43,50],[34,58],[24,50]], color:'d', lift:0 },
  { points:[[18,45],[24,46],[33,60],[31,64],[20,64],[13,52]], color:'h', lift:2 }, { points:[[46,45],[42,46],[35,60],[37,64],[48,64],[53,52]], color:'h', lift:2 },
  { limb:[[18,46,.7],[24,48,.7],[32,62,.7]], color:'C', lift:0 }, { limb:[[46,46,.7],[42,48,.7],[36,62,.7]], color:'C', lift:0 }, { ellipse:[9,53,5,3], turn:-20, color:'C', texture:{ type:'hair', size:1.5, along:90, depth:.8 } },
  { name:'face', points:[[18,20],[46,20],[47,31],[46,38],[42,45],[36,49],[30,48],[22,42],[18,34]], curve:true, color:'e', lift:3 },
  { on:'face', points:[[18,22],[26,22],[27,34],[31,47],[24,46],[17,36]], curve:true, color:'e', tone:-1 },
  { on:'face', ellipse:[28,37,3.4,2.4], color:'d' }, { on:'face', ellipse:[43.5,36.5,2.2,2], color:'d' },
  { ellipse:[18.5,32,2.6,4], color:'d', lift:1 },
  // Eyes: white, iris, lid, catchlight. The far one is narrower.
  { on:'face', points:[[26,30],[28,28],[33,28],[34,31],[32,32],[27,32]], form:'flat', color:'z' }, { on:'face', points:[[30,28],[32,28],[32,32],[30,32]], form:'flat', color:'h' }, { on:'face', points:[[31,29],[31,29.2],[31.2,29]], color:'z', form:'flat' },
  { on:'face', limb:[[25,30,.3],[28,27.4,.4],[34,28,.4]], color:'a' },
  { on:'face', points:[[40,30],[41,28],[45,28],[45,31],[44,32],[41,32]], form:'flat', color:'z' }, { on:'face', points:[[42,28],[44,28],[44,32],[42,32]], form:'flat', color:'h' }, { on:'face', points:[[43,29],[43,29.2],[43.2,29]], color:'z', form:'flat' },
  { on:'face', limb:[[40,28,.4],[43,27.2,.4],[46,28.6,.3]], color:'a' },
  { limb:[[24,26,.7],[28,23.6,1.1],[34,25.6,.7]], color:'n', lift:0 }, { limb:[[39,25.6,.7],[43,23.4,1],[46.5,25.4,.5]], color:'n', lift:0 },
  { name:'nose', points:[[36,28],[39,28],[42,36],[40,38.5],[36,38.5],[34.5,36.5]], curve:true, color:'e', lift:1 },
  { on:'face', limb:[[31,42,.2],[36,43,.5],[42,41,.2]], color:'b' }, { on:'face', limb:[[34,45,.3],[38,45,.3]], color:'d' },
  { name:'fringe', points:[[17,33],[15,22],[24,15],[30,17],[25,21],[22,27],[20,34]], curve:true, color:'o', texture:{ type:'hair', size:1.6, along:110 }, lift:1 }, { points:[[46,17],[49,24],[49,34],[47,30],[45,22]], curve:true, color:'n', lift:1 },
  { name:'hat', points:[[4,19],[4,19],[14,8],[30,2],[48,5],[60,17],[60,17],[46,18],[32,20],[16,21]], curve:true, color:'h', lift:3 },
  { limb:[[5,19,.8],[16,20.5,.9],[32,19.5,.9],[46,17.6,.9],[59,17,.8]], color:'C', lift:0 },
  { on:'hat', ellipse:[33,11,4,4], color:'C' }, { on:'hat', limb:[[33,8.5,.4],[33,13.5,.4]], color:'E' }, { on:'hat', limb:[[31,12,.3],[33,14,.3],[35,12,.3]], color:'E' },
  { points:[[12,12],[6,4],[1,10],[2,20],[8,28],[7,20],[12,15]], curve:true, color:'y', texture:{ type:'hair', size:1.6, along:60, depth:.8 }, lift:1 } ];
const captain = still('captain', 64, 64, { a:'#2a1526',b:'#5e2a3a',c:'#9c4b48',d:'#d1835f',e:'#efb585',f:'#ffe0b5', g:'#161a33',h:'#27355c',i:'#3f5f93',j:'#6f98bf',k:'#b4d4dc',
  l:'#2b161c',m:'#5a2622',n:'#96432a',o:'#cc7434',p:'#f0b35c', v:'#232a3d',w:'#465570',x:'#8195a8',y:'#c4d3d6',z:'#f4faf2', A:'#4a2a1c',B:'#94521e',C:'#d99a2b',D:'#f7d35a',E:'#fff6b8','0':'#18121f' }, ['abcdef', 'ghijk', 'lmnop', 'vwxyz', 'ABCDE'], { calm: face });

// A cabin by a lake at dusk: planes from far to near, then the water, then its reflection. One still holds the scene and
// each frame of the loop adds the `reflect` operation over it with a phase of its own.
const lakeColours = { a:'#1d1a38', b:'#33285a', c:'#5a3a72', d:'#93507d', e:'#d06f76', f:'#f0a072', g:'#fcd48c', h:'#fff3c4',
  i:'#47386a', j:'#6d4d7d', k:'#9c6485', l:'#2c2a50', m:'#40406a', n:'#101a2a', o:'#182f3a', p:'#24504c', q:'#4b7a55', r:'#93a860',
  s:'#231622', t:'#4a2a30', u:'#7a4938', v:'#b27647', w:'#e2b06a', x:'#3a2440', y:'#6b3448', z:'#a54f50',
  A:'#262a56', B:'#383a70', C:'#f7b23c' };
// Nothing leaves the canvas, so a cut or a render reports nothing clipped.
const inside = x => Math.max(0, Math.min(159, x));
const poly = (color, points) => ({ op:'polygon', points: points.map(([x, y]) => [inside(x), y]), color });
const pine = (x, y, h, lit = true) => {
  // Tiers that overlap, each a little wider than the one above, its left edge catching the low sun.
  const tiers = Math.max(3, Math.round(h / 5)), out = [];
  for (let i = tiers - 1; i >= 0; i--) {
    const top = y - h + Math.round(i * (h - 4) / tiers), low = y - h + Math.round((i + 1) * (h - 4) / tiers) + 2, half = 1 + Math.round((i + 1) * h * .3 / tiers);
    out.push(poly('o', [[x, top], [x + half, low], [x + Math.round(half / 2), low - 1], [x, low], [x - Math.round(half / 2), low - 1], [x - half, low]]));
    out.push(poly('p', [[x - 1, top + 1], [x - 1, low - 1], [x - Math.round(half / 2), low - 1], [x - half + 1, low - 1]]));
    if (lit) out.push({ op:'line', x:x - 1, y:top + 1, x2:inside(x - half + 1), y2:low - 1, color:i % 2 ? 'q' : 'r' });
  }
  return out;
};
// Each band of the sky begins in long low steps, nearer the sun lower: a straight edge reads as a stripe.
const band = (y, h, color, sag = 0) => [{ op:'rect', x:0, y:y + sag, w:160, h:h, color }, ...(sag ? [[0, 26, 0], [26, 18, 1], [82, 22, 1], [104, 56, 0]].map(([x, w, down]) => ({ op:'rect', x, y:y + down, w, h:sag, color })) : []),
  ...(sag ? [[4, 1, 19], [44, 1, 15], [66, 1, 13], [92, 2, 14], [120, 1, 27]].map(([x, up, w]) => ({ op:'rect', x, y:y - up - (x < 40 || x > 100 ? 1 : 0) + (x > 40 && x < 80 ? 2 : 0), w, h:1, color })) : [])];
const cloud = (x, y, w, color, light) => [poly(color, [[x, y], [x + w * .2, y - 1], [x + w * .45, y - 3], [x + w * .6, y - 2], [x + w * .8, y - 1], [x + w, y], [x + w * .7, y + 1], [x + w * .25, y + 1]].map(p => p.map(Math.round))),
  ...[[.12, .3, 1], [.38, .34, 1], [.3, .2, 2], [.62, .24, 0]].map(([at, long, down]) => ({ op:'rect', x:Math.round(x + w * at), y:y + down, w:Math.min(Math.round(w * long), 160 - Math.round(x + w * at)), h:1, color:light }))];
const lakeScene = [
...band(0, 14, 'a'), ...band(12, 13, 'b', 2), ...band(23, 11, 'c', 2), ...band(32, 10, 'd', 2), ...band(40, 9, 'e', 2), ...band(47, 7, 'f', 2), { op:'rect', x:0, y:54, w:160, h:10, color:'g' },
  ...[[12, 5], [31, 9], [70, 4], [97, 8], [118, 3], [146, 7], [54, 13]].map(([x, y]) => ({ op:'pixel', x, y, color:'k' })), { op:'pixel', x:84, y:11, color:'g' }, { op:'pixel', x:134, y:12, color:'g' },
  { op:'ellipse', x:50, y:44, w:17, h:17, color:'h' },
  ...cloud(4, 27, 44, 'd', 'e'), ...cloud(74, 21, 50, 'd', 'e'), ...cloud(26, 38, 30, 'e', 'g'), ...cloud(70, 37, 34, 'e', 'g'), ...cloud(134, 17, 30, 'd', 'e'),
  // Far range: the faces turned to the sun are the paler ones.
  poly('k', [[0, 48], [10, 42], [17, 45], [28, 37], [36, 44], [44, 50], [52, 55], [52, 64], [0, 64]]), poly('j', [[0, 48], [10, 42], [12, 47], [9, 52], [14, 58], [10, 64], [0, 64]]), poly('j', [[17, 45], [28, 37], [27, 43], [22, 48], [25, 53], [18, 64], [12, 64]]),
  poly('k', [[66, 56], [78, 48], [88, 42], [97, 33], [106, 40], [116, 45], [126, 38], [140, 46], [160, 41], [160, 64], [66, 64]]),
  poly('j', [[97, 33], [106, 40], [116, 45], [122, 52], [120, 64], [98, 64], [103, 55], [96, 48], [100, 42]]), poly('j', [[126, 38], [140, 46], [160, 41], [160, 64], [130, 64], [134, 54], [127, 47]]),
  // The hills across the water, and the trees along them.
  poly('i', [[0, 55], [14, 53], [30, 56], [46, 60], [62, 61], [80, 59], [98, 56], [120, 54], [142, 51], [160, 50], [160, 64], [0, 64]]),
  ...[3, 8, 12, 19, 24, 29, 35, 41, 47, 72, 78, 83, 88, 94].map((x, i) => poly('l', [[x, 51 + (i * 5) % 4 + (x > 60 ? 2 : 0)], [x + 3, 63], [x - 3, 63]])),
  { op:'rect', x:0, y:61, w:160, h:3, color:'l' },
  // The near shore with its pines.
  poly('o', [[88, 64], [94, 61], [104, 59], [122, 58], [160, 56], [160, 64]]), poly('p', [[92, 62], [104, 59], [122, 58], [138, 57], [130, 60], [110, 61]]), { op:'line', x:96, y:60, x2:108, y2:59, color:'q' }, { op:'line', x:112, y:58, x2:124, y2:58, color:'q' },
  ...pine(153, 60, 34), ...pine(144, 59, 26), ...pine(97, 62, 20),
  { op:'forms', light:[-.8,-.35,.6], shapes: [
    { points:[[126, 34], [131, 34], [131, 45], [126, 45]], color:'t', texture:{ type:'bricks', size:2, depth:.5 } },
    { points:[[107, 46], [128, 46], [128, 61], [107, 61]], color:'v', texture:{ type:'planks', size:2.4, depth:.6 } },
    { points:[[128, 46], [136, 44], [136, 60], [128, 61]], color:'u', tone:-1, texture:{ type:'planks', size:2.4, depth:.6 } },
    { points:[[118, 35], [103, 48], [106, 50], [118, 40], [130, 50], [132, 48]], color:'z', lift:1 },
    { points:[[118, 35], [131, 33], [141, 46], [132, 49]], color:'z', texture:{ type:'tiles', size:3, depth:.6 } }
  ] },
  poly('v', [[118, 41], [111, 47], [125, 47]]), { op:'rect', x:117, y:43, w:3, h:3, color:'g' },
  { op:'rect', x:109, y:50, w:7, h:6, color:'t' }, { op:'rect', x:110, y:51, w:5, h:4, color:'g' }, { op:'line', x:112, y:51, x2:112, y2:54, color:'C' }, { op:'pixel', x:110, y:51, color:'h' },
  { op:'rect', x:119, y:50, w:6, h:11, color:'t' }, { op:'rect', x:120, y:51, w:4, h:10, color:'y' }, { op:'pixel', x:123, y:56, color:'g' }, { op:'rect', x:121, y:52, w:2, h:2, color:'g' },
  { op:'rect', x:131, y:50, w:3, h:4, color:'C' },
  // Smoke, thin and drifting with the clouds.
  ...[[128, 31, 3], [130, 28, 4], [133, 25, 5], [137, 23, 5]].map(([x, y, w]) => ({ op:'ellipse', x, y, w, h:3, color:'k' })),
  // Water in flat bands, darker towards us, and the jetty that stands in it.
  { op:'rect', x:0, y:64, w:160, h:8, color:'c' }, { op:'rect', x:0, y:72, w:160, h:10, color:'B' }, { op:'rect', x:0, y:82, w:160, h:14, color:'A' }
];
const jetty = [
  ...[92, 103, 114].map(x => ({ op:'rect', x, y:64, w:2, h:8, color:'s' })),
  { op:'rect', x:88, y:62, w:36, h:2, color:'v' }, { op:'line', x:88, y:62, x2:122, y2:62, color:'w' }, { op:'rect', x:88, y:64, w:36, h:1, color:'t' },
  { op:'rect', x:89, y:55, w:1, h:8, color:'t' }, { op:'rect', x:88, y:52, w:3, h:3, color:'g' }, { op:'pixel', x:89, y:53, color:'h' }, { op:'rect', x:88, y:51, w:3, h:1, color:'t' }
];
const dusk = Array.from({ length: 12 }, (_, i) => `dusk-${i + 1}`);
const lakeside = { version: 1, name: 'lakeside', width: 160, height: 96, palette: lakeColours, ramps: ramps(['abcdefgh', 'nopqr', 'stuvw', 'xyz']),
  frames: [{ name: 'scene', ops: [...lakeScene, ...jetty] },
    ...dusk.map((name, i) => ({ name, duration: 180, from: 'scene', ops: [{ op: 'reflect', y: 64, color: 'A', reach: 58, phase: i / 12 }] }))],
  animations: { dusk: { frames: dusk, loop: true } } };

export const formsExamples = { ranger, captain, windmill, supplies, 'hand-props': handProps, lakeside };

const bone = (length, width, ramp, base, caps) => ({ length, width, ramp, base, outline: null, ...(caps && { caps }) });
export const courier = { format: 'pixelforge-poses', version: 1, name: 'courier', width: 64, height: 68,
  palette: { a: '#14182e', b: '#26345c', c: '#3c5c8e', d: '#6592b8', e: '#a8cfd4', f: '#2b1a24', g: '#573038', h: '#8c5038', i: '#c58448', j: '#eabf76', k: '#3a1030', l: '#7c1c3e', m: '#c4364c', n: '#ec7468', o: '#4a2432', p: '#965040', q: '#d98c62', r: '#f6c493', s: '#ffe6c0', t: '#2c2a3a', u: '#565060', v: '#8d8480', w: '#cbbd9f', x: '#f2e8c8' },
  ramps: [[...'abcde'], [...'fghij'], [...'klmn'], [...'opqrs'], [...'tuvwx']],
  parts: {
    hips: { mass: { size: [12, 8], ramp: 0, base: 2, outline: null }, points: { near: [1, 2], far: [-1, 2], waist: [0, -2] },
      shapes: [{ points: [[-6, -4], [6, -4], [8, 5], [2, 7], [-7, 6]], curve: true, color: 'c', bulge: 0.7 }] },
    chest: { bone: bone(12, [11, 12], 0, 2), points: { end: 'end', near: [11, -1], far: [10, 2], neck: [13, 1], brow: [16, 1], nape: [12, -4], strap: [1, -5] },
      shapes: [
        { name: 'coat', points: [[-3, -6], [-3, 6], [5, 7], [11, 6], [14, 1], [13, -4], [7, -7]], curve: true, color: 'c', bulge: 0.7 },
        { on: 'coat', limb: [[-2, 4, 0.4], [6, 4.6, 0.4], [12, 3, 0.4]], color: 'b' }, { on: 'coat', ellipse: [2, 5.6, 0.8, 0.8], color: 'j' }, { on: 'coat', ellipse: [7, 5.8, 0.8, 0.8], color: 'j' },
        { limb: [[13, -4, 1], [6, 1, 1], [-1, 6, 1]], color: 'h', lift: 1 }] },
    head: { points: { nape: [-3, 1] }, shapes: [
      { limb: [[-6, -7, 2.5], [-6.5, -3, 2], [-5, 0, 1.2]], color: 'h', texture: 'hair' },
      { points: [[-6, -12], [2, -14], [7, -10], [8, -6], [10, -3.5], [8, -2.5], [7, 0.5], [2, 2], [-3, 0], [-6, -5]], curve: true, color: 'r', name: 'face' },
      { on: 'face', ellipse: [3.4, -1.4, 1.4, 0.8], color: 'q', tone: -1 },
      { on: 'face', points: [[5, -6], [6, -6], [6, -3.6], [5, -3.6]], color: 't' }, 
      { limb: [[-2, -9, 2], [-2.5, -5, 1.6], [-1.5, -2.5, 0.6]], color: 'h', lift: 0 },
      { ellipse: [-2, -3.6, 1.1, 1.4], color: 'q', lift: 0 },
      { points: [[-8, -9], [-8, -15], [-2, -19], [5, -17], [7, -11]], curve: true, color: 'c' },
      { points: [[-8, -11], [7, -13], [7.5, -10], [-8, -8]], color: 'b', form: 'roll', lift: 1 },
      { points: [[5, -12], [12, -10.5], [13, -9], [5, -9]], curve: true, color: 'b', lift: 2 }, { ellipse: [4, -14.5, 1.4, 1.4], color: 'j', shine: 1, lift: 0 }] },
    scarf: { shapes: [{ points: [[-6, -2], [0, 0], [6, -2], [7, 1.5], [1, 4], [-6, 2]], curve: true, color: 'm' }] },
    tail: { bone: bone(7, [4, 5], 2, 2), points: { end: 'end' } }, tip: { bone: bone(7, [5, 3], 2, 2), points: { end: 'end' } },
    thigh: { bone: bone(8, [7, 6], 4, 1), points: { end: 'end' } }, shin: { bone: bone(8, [6, 5], 4, 1), points: { end: 'end' } },
    farThigh: { like: 'thigh', tone: -1 }, farShin: { like: 'shin', tone: -1 },
    boot: { shapes: [{ points: [[-3, -4], [3, -4], [4, 0], [7.5, 1.5], [8, 4], [-3, 4], [-3.5, 0]], curve: true, color: 'h' }, { points: [[-3, 3], [8, 3], [8, 4], [-3, 4]], color: 'g', form: 'flat', lift: 0 }, { limb: [[-3, -4, 1], [3, -4, 1]], color: 'i', lift: 1 }] },
    farBoot: { like: 'boot', tone: -1 },
    upper: { bone: bone(8, [6, 6], 0, 2), points: { end: 'end' } }, fore: { bone: bone(6, [6, 5], 0, 2), points: { end: 'end' } },
    farUpper: { like: 'upper', tone: -1 }, farFore: { like: 'fore', tone: -1 },
    hand: { shapes: [{ limb: [[0, 0, 2.6], [1, 1, 2.4]], color: 'r', lift: 1 }] }, farHand: { like: 'hand', tone: -1 },
    satchel: { shapes: [{ points: [[-7, 0], [6, 0], [7, 9], [-7, 10]], color: 'h', form: 'flat', bevel: 1.5 }, { points: [[-7, -1], [6, -1], [6, 4], [0, 6], [-7, 4]], color: 'i', form: 'flat', facing: [0, -0.4], bevel: 1, lift: 1 }, { ellipse: [0, 5, 1, 1], color: 'j', shine: 1 }] } },
  poses: [{ name: 'stand', duration: 200, origin: [30, 63], parts: [
    { name: 'tail', part: 'tail', attach: { part: 'chest', point: 'nape' }, angle: -120 }, { name: 'tip', part: 'tip', attach: { part: 'tail', point: 'end' }, angle: -10 },
    { name: 'farUpper', part: 'farUpper', attach: { part: 'chest', point: 'far' }, angle: -170 }, { name: 'farFore', part: 'farFore', attach: { part: 'farUpper', point: 'end' }, angle: -25 }, { name: 'farHand', part: 'farHand', attach: { part: 'farFore', point: 'end' } },
    { name: 'farThigh', part: 'farThigh', attach: { part: 'hips', point: 'far' }, angle: 90 }, { name: 'farShin', part: 'farShin', attach: { part: 'farThigh', point: 'end' }, angle: 0 }, { name: 'farBoot', part: 'farBoot', attach: { part: 'farShin', point: 'end' } },
    { name: 'nearThigh', part: 'thigh', attach: { part: 'hips', point: 'near' }, angle: 90 }, { name: 'nearShin', part: 'shin', attach: { part: 'nearThigh', point: 'end' }, angle: 0 }, { name: 'nearBoot', part: 'boot', attach: { part: 'nearShin', point: 'end' } },
    { name: 'hips', part: 'hips', at: [0, -22] }, { name: 'chest', part: 'chest', attach: { part: 'hips', point: 'waist' }, angle: 274 },
    { name: 'satchel', part: 'satchel', attach: { part: 'chest', point: 'strap' } },
    { name: 'head', part: 'head', attach: { part: 'chest', point: 'brow' } }, { name: 'scarf', part: 'scarf', attach: { part: 'chest', point: 'neck' } },
    { name: 'nearUpper', part: 'upper', attach: { part: 'chest', point: 'near' }, angle: -174 }, { name: 'nearFore', part: 'fore', attach: { part: 'nearUpper', point: 'end' }, angle: -25 }, { name: 'nearHand', part: 'hand', attach: { part: 'nearFore', point: 'end' } }] }],
  rig: { body: 'hips', head: 'head', ground: 58, rest: 'stand', legs: [['nearThigh', 'nearShin'], ['farThigh', 'farShin']], arms: [['nearUpper', 'nearFore'], ['farUpper', 'farFore']], tail: ['tail', 'tip'] },
  motions: { idle: { template: 'idle', frames: 8, duration: 130, dip: 1, sway: 5, act: [
    // Hitches up the satchel, lets it settle, then leans to look ahead.
    { dip: 2, turn: { nearUpper: -10, nearFore: -14 }, duration: 110 }, { dip: -1, turn: { nearUpper: -16, nearFore: -40 }, move: { satchel: [0, -3] }, duration: 90 },
    { dip: 2, turn: { nearUpper: -6, nearFore: -12 }, move: { satchel: [0, 1] }, duration: 100 }, { dip: 1, turn: { chest: 5, nearUpper: -4 }, move: { head: [2, 1] }, duration: 520 },
    { dip: 1, turn: { chest: 2 }, move: { head: [1, 0] }, duration: 100 }] }, walk: { template: 'walk', sway: 5 } }, sheet: { columns: 8 } };

// A whole character in 48 x 48 pixels: few parts, each large (hat, beard, coat, boots, rod), and an idle that breathes,
// bends its knees, lets the arms and the rod follow and blinks.
export const fisher = { format: 'pixelforge-poses', version: 1, name: 'fisher', width: 48, height: 48,
  palette: { a: '#132033', b: '#1d4058', c: '#2c6f83', d: '#4fa3a4', e: '#a5dbc4', f: '#2f1a26', g: '#6b3322', h: '#b9681f', i: '#eba92f', j: '#fbe07a', k: '#2e1c2c', l: '#5b3435', m: '#8f5a40', n: '#c58f5b', o: '#4a2438', p: '#9a5146', q: '#dc8f68', r: '#f7c79b', s: '#2f3047', t: '#6c7590', u: '#a9b4c0', v: '#dfe4de', w: '#fbfaf0' },
  ramps: [[...'abcde'], [...'fghij'], [...'klmn'], [...'opqr'], [...'stuvw']],
  parts: {
    hips: { mass: { size: [10, 6], ramp: 0, base: 2, outline: null }, points: { near: [-1, 1], far: [3, 1], waist: [0, -1] }, shapes: [{ points: [[-5, -3], [5, -3], [6, 4], [-6.5, 4]], curve: true, color: 'c', lift: 1 }] },
    chest: { bone: bone(9, [10, 9], 0, 2), points: { end: 'end', near: [7, -1], far: [7, 2], brow: [10, 0] }, shapes: [{ points: [[-3, -5.5], [-3, 5.5], [5, 5], [10, 3], [10, -3], [5, -5]], curve: true, color: 'c' }] },
    head: { shapes: [
      { points: [[-4, -8], [4, -8], [6, -5], [8, -3.5], [6, -2], [5, 1], [-3, 1], [-5, -3]], curve: true, color: 'r', name: 'face' },
      { on: 'face', points: [[3, -6], [4, -6], [4, -4], [3, -4]], form: 'flat', color: 's' },
      { points: [[-4, -4], [-1, -3.5], [2, -1.6], [6, -1.8], [6.5, 2], [3, 6.5], [-2, 4], [-5, 0]], curve: true, color: 'v', lift: 2, texture: { type: 'hair', size: 1.6, along: 70, depth: 0.5 } },
      { points: [[-4, -8], [-3, -13], [1, -15], [5, -12], [6, -8]], curve: true, color: 'i' },
      { points: [[-12, -4], [-8, -8], [0, -9.5], [7, -8.5], [11, -6], [5, -6.5], [-3, -6.5]], curve: true, color: 'i', lift: 2 }, { limb: [[-4, -9.5, 0.6], [1, -10.6, 0.6], [6, -9.6, 0.6]], color: 'g', lift: 0 }] },
    thigh: { bone: bone(6, [6, 5], 2, 1), points: { end: 'end' } }, shin: { bone: bone(5, [5, 5], 2, 1), points: { end: 'end' } }, farThigh: { like: 'thigh', tone: -1 }, farShin: { like: 'shin', tone: -1 },
    boot: { shapes: [{ points: [[-3, -4], [2.5, -4], [3, -1], [6, 0.5], [6, 3], [-3, 3]], color: 'm' }, { limb: [[-3, -4, 0.8], [2.6, -4, 0.8]], color: 'n', lift: 1 }] }, farBoot: { like: 'boot', tone: -1 },
    upper: { bone: bone(6, [5, 5], 0, 3), points: { end: 'end' } }, fore: { bone: bone(5, [5, 4], 0, 3), points: { end: 'end' } }, farUpper: { like: 'upper', tone: -2 }, farFore: { like: 'fore', tone: -2 },
    hand: { shapes: [{ ellipse: [1, 0, 2, 2], color: 'r', lift: 1 }] }, farHand: { like: 'hand', tone: -1 },
    rod: { shapes: [{ limb: [[-1, 4, 1.1], [1, -2, 1], [6, -13, 0.5], [9, -22, 0.2]], color: 'n' }, { ellipse: [2, -3, 1.6, 1.6], color: 't', lift: 1 }] } },
  poses: [{ name: 'stand', duration: 200, origin: [20, 45], parts: [
    { name: 'farUpper', part: 'farUpper', attach: { part: 'chest', point: 'far' }, angle: -165 }, { name: 'farFore', part: 'farFore', attach: { part: 'farUpper', point: 'end' }, angle: -30 }, { name: 'farHand', part: 'farHand', attach: { part: 'farFore', point: 'end' } },
    { name: 'farThigh', part: 'farThigh', attach: { part: 'hips', point: 'far' }, angle: 90 }, { name: 'farShin', part: 'farShin', attach: { part: 'farThigh', point: 'end' }, angle: 0 }, { name: 'farBoot', part: 'farBoot', attach: { part: 'farShin', point: 'end' } },
    { name: 'nearThigh', part: 'thigh', attach: { part: 'hips', point: 'near' }, angle: 90 }, { name: 'nearShin', part: 'shin', attach: { part: 'nearThigh', point: 'end' }, angle: 0 }, { name: 'nearBoot', part: 'boot', attach: { part: 'nearShin', point: 'end' } },
    { name: 'hips', part: 'hips', at: [0, -16] }, { name: 'chest', part: 'chest', attach: { part: 'hips', point: 'waist' }, angle: 276 }, { name: 'head', part: 'head', attach: { part: 'chest', point: 'brow' } },
    { name: 'nearUpper', part: 'upper', attach: { part: 'chest', point: 'near' }, angle: -186 }, { name: 'nearFore', part: 'fore', attach: { part: 'nearUpper', point: 'end' }, angle: -70 },
    { name: 'rod', part: 'rod', attach: { part: 'nearFore', point: 'end' }, angle: 0 }, { name: 'nearHand', part: 'hand', attach: { part: 'nearFore', point: 'end' } }] }],
  rig: { body: 'hips', head: 'head', ground: 42, rest: 'stand', legs: [['nearThigh', 'nearShin'], ['farThigh', 'farShin']], arms: [['farUpper', 'farFore']], tail: ['rod'] },
  motions: { idle: { template: 'idle', frames: 8, duration: 130, dip: 2, sway: 8, blink: { head: 'shut' } }, walk: { template: 'walk' } }, sheet: { columns: 8 } };
// The shut eye: the same head with a lid's line where the eye was.
fisher.parts.shut = { shapes: fisher.parts.head.shapes.map(shape => shape.on === 'face' ? { on: 'face', limb: [[2.6, -4.4, 0], [4.4, -4.4, 0]], color: 'p' } : shape) };

const socket = ['socket', 'round'];
export const pony = { format: 'pixelforge-poses', version: 1, name: 'pony', width: 80, height: 64,
  palette: { a: '#20121f', b: '#4c2836', c: '#87483e', d: '#bd7647', e: '#e6ad66', f: '#1d1a33', g: '#3e3a5c', h: '#776f8c', i: '#bdb3b8', j: '#f3ead6', k: '#151c33', l: '#2a4a72', m: '#3f83a6', n: '#8fd0c8' },
  ramps: [[...'abcde'], [...'fghij'], [...'klmn']],
  parts: {
    hips: { mass: { size: [18, 17], ramp: 0, base: 3, outline: null }, points: { hip: [-2, 4], waist: [2, -1], tail: [-8, -5] }, shapes: [{ ellipse: [0, 0, 9.5, 8.5], color: 'd' }] },
    chest: { bone: bone(20, [15, 15], 0, 3, socket), points: { end: 'end', shoulder: [16, 5], neck: [17, -5] },
      shapes: [{ points: [[-6, -8], [6, -6.5], [16, -8], [23, -4], [23, 4], [16, 8], [5, 8.5], [-6, 7]], curve: true, color: 'd', lift: 0, name: 'barrel' },
        { on: 'barrel', points: [[-6, 5], [6, 6], [16, 4], [24, 0], [24, 10], [-6, 10]], curve: true, color: 'e' },
        { points: [[-1, -9], [12, -9], [13, 1], [10, 3], [0, 3], [-2, 0]], curve: true, color: 'm', lift: 1, name: 'cloth' }, { on: 'cloth', limb: [[-2, 1.4, 0.6], [5, 2.4, 0.6], [13, 1.4, 0.6]], color: 'n' }] },
    neck: { bone: bone(11, [12, 8], 0, 3, socket), points: { end: 'end', crest: [8, -4] },
      shapes: [{ limb: [[-1, 0, 6.5], [6, 0, 5], [11, 1, 4]], color: 'd', lift: 0 }, { limb: [[-4, -6, 2.4], [3, -5.5, 3], [10, -4.5, 3]], color: 'i', texture: 'hair', lift: 1 }] },
    head: { shapes: [
      { limb: [[-1, -8, 1.8], [0, -12, 0.6]], color: 'd', tone: -1 },
      { points: [[-5, -5], [0, -8], [5, -6], [11, 0], [14, 4], [12, 8], [8, 8], [3, 4], [-3, 4], [-6, 0]], curve: true, color: 'd', name: 'skull', lift: 1 },
      { on: 'skull', points: [[10, 0], [16, 3], [13, 10], [7, 9]], curve: true, color: 'i' }, { on: 'skull', ellipse: [12, 4, 0.7, 0.7], color: 'g' }, { on: 'skull', limb: [[8, 6.6, 0.3], [11, 6.8, 0.3]], color: 'g' },
      { on: 'skull', points: [[3, -3], [4, -3], [4, -0.6], [3, -0.6]], color: 'f' },
      { limb: [[-3, -6, 2], [-3, -10, 1.4], [-2, -13, 0.4]], color: 'd', lift: 1 }, { limb: [[-5, -7, 2.4], [0, -8, 2.6], [4, -5, 1.4], [5, -2, 0.4]], color: 'i', texture: 'hair', lift: 1 }] },
    upper: { bone: bone(10, [8, 5], 0, 3, socket), points: { end: 'end' }, shapes: [{ limb: [[-1, 0, 4], [5, 0, 3], [10, 0, 2]], color: 'd', lift: 0 }] },
    thigh: { bone: bone(10, [10, 5], 0, 3, socket), points: { end: 'end' }, shapes: [{ limb: [[-1, 0, 6], [5, 0, 4], [10, 0, 2]], color: 'd', lift: 0 }] },
    lower: { bone: bone(9, [4, 4], 1, 3, socket), points: { end: 'end' } },
    farUpper: { like: 'upper', tone: -2 }, farThigh: { like: 'thigh', tone: -2 }, farLower: { like: 'lower', tone: -1 },
    hoof: { shapes: [{ points: [[-2.4, -3], [2, -3], [3.6, 3], [-3, 3]], color: 'h', form: 'flat', bevel: 1 }] }, farHoof: { like: 'hoof', tone: -1 },
    tail: { bone: bone(7, [5, 7], 1, 3, socket), points: { end: 'end' }, shapes: [{ limb: [[0, 0, 2], [7, 0, 3.4]], color: 'i', texture: 'hair' }] },
    brush: { bone: bone(8, [7, 6], 1, 3, socket), points: { end: 'end' }, shapes: [{ limb: [[0, 0, 3.4], [8, 0, 3]], color: 'i', texture: 'hair' }] },
    tip: { bone: bone(6, [6, 1], 1, 3, socket), points: { end: 'end' }, shapes: [{ limb: [[0, 0, 3], [6, 0, 0.5]], color: 'i', texture: 'hair' }] } },
  poses: [{ name: 'stand', duration: 200, origin: [38, 61], parts: [
    { name: 'tail', part: 'tail', attach: { part: 'hips', point: 'tail' }, angle: 140 }, { name: 'brush', part: 'brush', attach: { part: 'tail', point: 'end' }, angle: -35 }, { name: 'tip', part: 'tip', attach: { part: 'brush', point: 'end' }, angle: -10 },
    ...[['farHind', 'farThigh', 'hips', 'hip', 92, -32], ['farFore', 'farUpper', 'chest', 'shoulder', 88, 0]].flatMap(leg),
    { name: 'neck', part: 'neck', attach: { part: 'chest', point: 'neck' }, angle: -56 },
    { name: 'hips', part: 'hips', at: [-9, -28] }, { name: 'chest', part: 'chest', attach: { part: 'hips', point: 'waist' }, angle: 0 },
    { name: 'head', part: 'head', attach: { part: 'neck', point: 'end' }, angle: 56 },
    ...[['nearHind', 'thigh', 'hips', 'hip', 106, -32], ['nearFore', 'upper', 'chest', 'shoulder', 98, 0]].flatMap(leg)] }],
  rig: { body: 'hips', chest: 'chest', neck: 'neck', head: 'head', ground: 57, rest: 'stand', hind: [['nearHindUpper', 'nearHindLower'], ['farHindUpper', 'farHindLower']], fore: [['nearForeUpper', 'nearForeLower'], ['farForeUpper', 'farForeLower']], tail: ['tail', 'brush', 'tip'] },
  motions: { idle: { template: 'idle' }, walk: { template: 'walk', frames: 8, speed: 28, stride: 16, lift: 3, duration: 90 }, run: { template: 'run', frames: 8, speed: 74, stride: 16, lift: 4, duration: 65 } }, sheet: { columns: 8 } };
function leg([name, part, host, point, angle, bend]) {
  const far = name.startsWith('far');
  return [{ name: `${name}Upper`, part, attach: { part: host, point }, angle }, { name: `${name}Lower`, part: far ? 'farLower' : 'lower', attach: { part: `${name}Upper`, point: 'end' }, angle: bend }, { name: `${name}Hoof`, part: far ? 'farHoof' : 'hoof', attach: { part: `${name}Lower`, point: 'end' } }];
}

// A flyer has no motion template: each frame says where its wings point and which drawing of a wing it shows.
export const kingfisher = (() => {
  const feathers = s => [{ name: 'wing', points: [[-2, -1.5 * s], [6, -3.5 * s], [15, -2.5 * s], [25, 1 * s], [21, 3 * s], [22, 5 * s], [16, 5.5 * s], [16, 8 * s], [10, 7.5 * s], [9, 9.5 * s], [2, 7 * s], [-3, 3 * s]], color: 'c', lift: 2 },
    { on: 'wing', points: [[-4, -5 * s], [9, -6 * s], [15, -4 * s], [11, 1.5 * s], [-4, 2.5 * s]], curve: true, color: 'd' },
    { on: 'wing', limb: [[8, 2.6 * s, 0.4], [18, 4.4 * s, 0.4]], color: 'b' }, { on: 'wing', limb: [[5, 4 * s, 0.4], [12, 7 * s, 0.4]], color: 'b' }];
  // angle of the near wing, which drawing of it, the body's height, the far wing's angle, the tail's
  const beat = [['up', -112, 1, -92, 8], ['up', -128, 1, -108, 4], ['up', -160, 0, -140, 0], ['down', 158, -2, 150, -5], ['down', 118, -3, 104, -8], ['down', 112, -3, 100, -6], ['fold', 158, -1, 150, 0], ['fold', -158, 0, -146, 5]];
  return { format: 'pixelforge-poses', version: 1, name: 'kingfisher', width: 64, height: 64,
    palette: { a: '#10182e', b: '#1b3a63', c: '#22699a', d: '#2ea3bd', e: '#8fe3d8', f: '#3a1620', g: '#8a3425', h: '#d0662b', i: '#f2a048', j: '#fbd98a', k: '#2b2a3f', l: '#6f7690', m: '#c4cbd3', n: '#f7f4ea', o: '#191722', p: '#4a4456', q: '#857b88' },
    ramps: [[...'abcde'], [...'fghij'], [...'klmn'], [...'opq']],
    parts: {
      body: { points: { near: [2, -3], far: [5, -4], neck: [9, -4], tail: [-9, 2], foot: [-4, 6] }, shapes: [
        { name: 'trunk', points: [[-11, 2], [-6, -4], [2, -7], [10, -6], [13, 0], [9, 6], [1, 8], [-6, 6]], curve: true, color: 'd' },
        { on: 'trunk', points: [[-12, 4], [-3, 3], [6, 2], [16, -4], [16, 10], [-8, 12]], curve: true, color: 'h' }] },
      head: { shapes: [
        { points: [[6, -3], [21, 1.5], [21, 2.5], [6, 3.5]], color: 'p', lift: 0, name: 'bill' }, { on: 'bill', limb: [[6, 0.6, 0.3], [20, 2, 0.3]], color: 'o' },
        { points: [[-7, 4], [-9, -3], [-6, -8], [0, -8], [6, -5], [8, 0], [6, 5], [0, 7]], curve: true, color: 'd', name: 'skull', lift: 1 },
        { points: [[-3, -7], [-10, -10], [-7, -6], [-12, -5], [-6, -2], [1, -7]], color: 'c' },
        { on: 'skull', points: [[1, 1], [9, 1], [8, 8], [0, 8]], curve: true, color: 'n' }, { on: 'skull', points: [[-4, 1], [1, 0], [0, 5], [-4, 6]], curve: true, color: 'h' },
        { on: 'skull', ellipse: [3, -1.5, 2, 2], color: 'o' }, { on: 'skull', ellipse: [2.5, -2, 0.6, 0.6], color: 'n', glow: true }] },
      tail: { shapes: [{ points: [[3, -3], [-9, -2], [-13, 0], [-9, 1], [-11, 3], [3, 3]], color: 'c' }] },
      foot: { shapes: [{ limb: [[2, -1, 1.2], [-3, 1, 1], [-5, 0.6, 0.6]], color: 'h' }] },
      up: { shapes: feathers(-1) }, down: { shapes: feathers(1) }, farUp: { like: 'up', tone: -1 }, farDown: { like: 'down', tone: -1 },
      fold: { shapes: [{ name: 'wing', points: [[-2, -3], [7, -4], [17, -1], [13, 1], [14, 3], [8, 3.5], [6, 5], [-1, 4]], color: 'c', lift: 2 }, { on: 'wing', points: [[-4, -6], [10, -6], [9, 0], [-4, 1.5]], curve: true, color: 'd' }] }, farFold: { like: 'fold', tone: -1 } },
    poses: beat.map(([wing, near, dy, far, tail], i) => ({ name: `flap-${i}`, duration: [90, 60, 50, 50, 60, 90, 70, 60][i], origin: [30, 34], parts: [
      { name: 'farWing', part: `far${wing[0].toUpperCase()}${wing.slice(1)}`, attach: { part: 'body', point: 'far' }, angle: far },
      { name: 'tail', part: 'tail', attach: { part: 'body', point: 'tail' }, angle: tail - 6 }, { name: 'foot', part: 'foot', attach: { part: 'body', point: 'foot' } },
      { name: 'body', part: 'body', at: [0, dy], angle: -8 }, { name: 'head', part: 'head', attach: { part: 'body', point: 'neck' }, angle: 8 },
      { name: 'nearWing', part: wing, attach: { part: 'body', point: 'near' }, angle: near }] })),
    animations: { fly: { frames: beat.map((_, i) => `flap-${i}`), loop: true } }, sheet: { columns: 8 } };
})();

// A creature that perches: no skeleton, eight parts of shapes in hand-set poses. The breath starts in the body, the head
// follows a pose later and the wing after it; long holds lie between, broken by a blink and one look round.
export const owl = (() => {
  const eyes = (dx, shut) => [-5, 5].flatMap(x => { const cx = x + dx, w = x * dx > 0 ? 2.6 : 3.2; return shut
    ? [{ on: 'skull', limb: [[cx - 2.4, -0.5, 0.3], [cx, 0.8, 0.3], [cx + 2.4, -0.5, 0.3]], color: 'a', glow: true }]
    : [{ on: 'skull', ellipse: [cx, 0, w, 3.2], color: 'q', glow: true }, { on: 'skull', ellipse: [cx + dx * 0.25, 0, w - 1.4, 1.8], color: 'a', glow: true }, { on: 'skull', ellipse: [cx + dx * 0.25 - 0.8, -1, 0.4, 0.4], color: 'j', glow: true }]; });
  const head = (dx, shut) => ({ shapes: [
    { points: [[-9, -5], [-12.5, -13], [-4, -9]], color: 'b', lift: 0 }, { points: [[9, -5], [12.5, -13], [4, -9]], color: 'b', lift: 0 },
    { name: 'skull', points: [[-12, 0], [-10, -8], [0, -10], [10, -8], [12, 0], [9, 7], [0, 9], [-9, 7]], curve: true, color: 'c', lift: 2 },
    { on: 'skull', ellipse: [-5 + dx, 0.5, 5.2, 6], color: 'i' }, { on: 'skull', ellipse: [5 + dx, 0.5, 5.2, 6], color: 'i' },
    { on: 'skull', points: [[-12, -7], [-3 + dx, -4], [dx, -1], [3 + dx, -4], [12, -7], [6, -12], [-6, -12]], color: 'b' },
    ...eyes(dx, shut), { points: [[-1.8 + dx * 1.2, 1], [1.8 + dx * 1.2, 1], [dx * 1.4, 6]], color: 'p', lift: 1 }] });
  // name, how long, the body's height, the head's, which head, the wing's angle, the tail's
  const beat = [['rest', 700, 0, 0, 'head', 0, 0], ['in', 120, -1, 0, 'head', 0, 0], ['full', 260, -1, -1, 'head', 3, 2], ['out', 140, 0, -1, 'head', 3, 3], ['down', 420, 0, 0, 'head', 0, 1], ['blink', 110, 0, 0, 'shut', 0, 0], ['turn', 90, 0, 1, 'shutAway', 2, -3], ['look', 900, -1, 0, 'away', 4, -4], ['back', 100, 0, 1, 'shut', 2, 2]];
  return { format: 'pixelforge-poses', version: 1, name: 'owl', width: 48, height: 48,
    palette: { a: '#1a1420', b: '#4a2c33', c: '#87503c', d: '#bd8050', e: '#e6b777', f: '#2a2030', g: '#6b5560', h: '#b39a8c', i: '#e4d2b4', j: '#fff6df', k: '#17211f', l: '#2f5138', m: '#5c8a45', n: '#a6c65e', o: '#7a3a1c', p: '#e08a2e', q: '#ffcf4a', r: '#231820', s: '#4c3440', t: '#7b5648', u: '#ab7f5c' },
    ramps: [[...'abcde'], [...'fghij'], [...'klmn'], [...'opq'], [...'rstu']],
    parts: {
      branch: { shapes: [{ name: 'bough', points: [[-21, 1], [-8, -1], [6, 0], [20, -4], [21, -1], [8, 4], [-8, 4], [-21, 6]], color: 't', form: 'roll', texture: { type: 'grain', depth: 0.4 } }, { ellipse: [-20.5, 3.5, 1.6, 2.6], color: 'u' },
        { points: [[14, -2], [16, -8], [21, -9], [19, -3]], curve: true, color: 'm' }, { points: [[-15, 2], [-18, 6], [-14, 8], [-10, 4]], curve: true, color: 'm' }] },
      tail: { shapes: [{ name: 'fan', points: [[-5, -4], [4, -4], [4, 7], [1, 9], [-3, 9], [-6, 7]], color: 'c' }, { on: 'fan', limb: [[-7, 6, 0.6], [6, 6, 0.6]], color: 'e' }] },
      body: { shapes: [{ name: 'trunk', points: [[-10, -6], [0, -10], [10, -6], [12, 4], [8, 12], [0, 14], [-8, 12], [-12, 4]], curve: true, color: 'c' }, { on: 'trunk', points: [[-5, -9], [8, -9], [10, 4], [6, 13], [-3, 13], [-6, 4]], curve: true, color: 'i' },
        ...[[-2, 1], [3, 1], [8, 1], [0, 5], [5, 5], [-2, 9], [3, 9]].map(([x, y]) => ({ on: 'trunk', points: [[x - 1.4, y - 1], [x + 1.4, y - 1], [x, y + 1.4]], color: 'd' }))] },
      wing: { shapes: [{ name: 'cover', points: [[-3, -7], [3, -6], [6, 3], [4, 11], [0, 16], [-4, 9], [-5, 0]], curve: true, color: 'c', lift: 2 }, { on: 'cover', limb: [[-5, 3, 0.7], [0, 5, 0.7], [6, 3, 0.7]], color: 'e' }, { on: 'cover', limb: [[-5, 8, 0.7], [0, 10, 0.7], [6, 8, 0.7]], color: 'd' }] },
      farWing: { shapes: [{ points: [[-2, -5], [2, -4], [3, 4], [1, 12], [-2, 8]], curve: true, color: 'b', lift: 1 }] },
      feet: { shapes: [-4, 4].flatMap(x => [-1.6, 1.6].map(dx => ({ limb: [[x + dx, -0.5, 1.1], [x + dx, 1.8, 0.9]], color: 'p' }))) },
      head: head(1), shut: head(1, true), away: head(-3), shutAway: head(-2, true) },
    poses: beat.map(([name, duration, body, up, face, wing, tail]) => ({ name, duration, origin: [23, 37], parts: [
      { name: 'tail', part: 'tail', at: [0, 0], angle: tail }, { name: 'branch', part: 'branch', at: [0, 1] },
      { name: 'farWing', part: 'farWing', at: [11, -12 + body], angle: -wing }, { name: 'body', part: 'body', at: [0, -12 + body] }, { name: 'feet', part: 'feet', at: [0, 0] },
      { name: 'wing', part: 'wing', at: [-9, -12 + body], angle: wing }, { name: 'head', part: face, at: [0, -22 + up] }] })),
    animations: { idle: { frames: beat.map(([name]) => name), loop: true } }, sheet: { columns: 9 } };
})();
