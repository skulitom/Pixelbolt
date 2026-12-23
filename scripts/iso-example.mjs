// A cottage for an isometric game, the still that buildings seen that way start from: every wall and roof one flat shape
// that says which way it faces (`facing`) and which way its courses run (`plane`), level edges 2 across for 1 down, and
// what is small and crooked (a door, a dormer, a bush) typed as a grid already drawn at the slant.
const palette = { b:'#7b6275', c:'#b1998f', d:'#d9c3a3', e:'#f2e3c0', f:'#fffae6', g:'#10262f', h:'#1d4a45', i:'#38784a', j:'#6eab4c', k:'#b9d666', l:'#251820', m:'#4b2c33', n:'#77493a', o:'#a87148', p:'#d6a566', q:'#f3d592',
  C:'#ee7d24', D:'#ffc640', E:'#fff4ae', R:'#2a1226', r:'#6a2438', s:'#a93b3a', t:'#d6613d', u:'#f2944f', U:'#ffc981', v:'#1f1d30', V:'#3d3f58', w:'#62667f', x:'#918f9c', y:'#bdb8b2', z:'#e9e4d0', H:'#0d2a3a', I:'#14545c', G:'#1f8a80', M:'#5cc0a0' };
const ramps = ['bcdef', 'ghijk', 'lmnopq', 'CDE', 'RrstuU', 'vVwxyz', 'HIGM'].map(keys => [...keys]);
const dormer = [28, 38, '.......ll........', '.....llqql.......', '...llqqqqp.......', '.llqqqqeepl......', 'lqqqqeeeeepl.....', 'lqqeeeemeepp.....', '.lReemmEmmepl....', '..ReemEDnDeepl...', '..ReemEDnDmepp...', '..ReemnnnDDmepl..', '..ReemEDnnDmeepl.', '..ReemDDnDnmeepp.', '..RdppnnnDDmeeRpl', '...RnnppnnCmeeRll', '....RRnnppnmeeR..', '......RRnnppeeR..', '........RRnnpeR..', '..........RRndR..', '............RRR..'];
const door = [87, 85, '........lllll..', '......llmmImml.', '.....lnmIIIIIll', '....lnIIIIGGIml', '...lIIIIIGGGIml', '..lnIIGGHHGGIml', '..nIIMHHDHGGIml', '.lGGIHEDDHGGIml', '.lGGIHEDHHGGIml', 'lnGGIHHHIGIIIml', 'lnGGIHGGIIGGIml', 'lnGGIMwIIGGGIml', 'lnGGIMGGIGGGIml', 'lnGGIMGGIGGGIml', 'lnGGIMGGIGGGIml', 'lnGGIMGGIGGGIml', 'lnGDIMGGIGGGIml', 'lnGCIMGGIGIIIml', 'lnGGIMGGIIGGIml', 'lnGGIMwIIGGGIm.', 'lnGGIMGGIGGG...', 'lnGGIMGGIG.....', 'lnGGIMGG.......', 'lnGGIM.........', 'lnGG...........', 'ln.............'];
const bush = ['....gggg.....', '..ggkjjjgg...', '.gkjjjijjjgg.', '.gjjfjjijjijg', 'gkjjjjijujjig', 'gjujjiijjjiig', 'gijjjjifjiihg', 'ghiijiiijuihg', '.gghhiihhhgg.', '...ggggggg...'];
const grid = ([x, y, ...rows]) => ({ op:'grid', x, y, rows });
// The three ways a face is turned: to the left, to the right and up.
const LEFT = { form:'flat', facing:[-0.5, 0.1] }, RIGHT = { form:'flat', facing:[0.6, 0.1] }, UP = { form:'flat', facing:[0, -1] };
const lay = (type, size, plane, depth = 0.5) => ({ texture:{ type, size, plane, depth } }), ALONG = [[2, 1], [0, 1]], BACK = [[2, -1], [0, 1]];
const face = (turned, color, points, more = {}) => ({ points, ...turned, color, lift:0, ...more });
// A window in the wall that faces left, its shutters to either side.
const window = (x, y) => [
  face(LEFT, 'o', [[x, y], [x + 10, y + 5], [x + 10, y + 16.5], [x, y + 11.5]], { lift:1 }), face(LEFT, 'D', [[x + 1.5, y + 2.5], [x + 8.5, y + 6], [x + 8.5, y + 14], [x + 1.5, y + 10.5]], { glow:true }),
  { limb:[[x + 5, y + 13, 0], [x + 5, y + 3.5, 0]], curve:false, color:'n', lift:0 }, { limb:[[x + 1, y + 6, 0], [x + 9, y + 10, 0]], curve:false, color:'n', lift:0 },
  ...[-4.5, 10].map(left => face(LEFT, 'G', [[x + left, y + left / 2 + 1], [x + left + 3.5, y + left / 2 + 2.5], [x + left + 3.5, y + left / 2 + 13.5], [x + left, y + left / 2 + 12]], { lift:1, ...lay('planks', 2, ALONG) }))];
export const timberCottage = { version:1, name:'timber-cottage', width:128, height:128, palette, ramps, animations:{}, frames:[{ name:'cottage', ops:[
  // The ground it stands on, and its shadow, which falls away from the light.
  { op:'forms', outline:false, shapes:[
    { points:[[13, 86], [40, 80], [90, 88], [113, 94], [124, 98], [127, 101], [121, 102], [123, 106], [114, 107], [112, 111], [102, 111], [97, 115], [90, 114], [84, 120], [77, 119], [74, 124], [66, 121], [62, 123], [57, 117], [50, 118], [46, 112], [39, 112], [36, 106], [27, 106], [26, 100], [18, 99], [20, 94], [11, 91]], form:'flat', color:'j', texture:{ type:'leaves', size:3, depth:0.35 } },
    { points:[[86, 116], [104, 107], [118, 110], [104, 118]], form:'flat', color:'d', ...lay('stone', 7, [[2, 1], [2, -1]]) }] },
  { op:'shade', points:[[73, 118], [113, 98], [124, 100], [96, 114], [74, 122], [12, 91], [13, 88]], steps:-1 },
  { op:'forms', shapes:[
    // The chimney: two sides, then a cap with a hole in it.
    face(LEFT, 'x', [[49, 12], [58, 17], [58, 47], [49, 42]], lay('bricks', 4, ALONG)), face(RIGHT, 'x', [[58, 17], [66, 13], [66, 43], [58, 47]], lay('bricks', 4, BACK)),
    face(LEFT, 'x', [[46, 10.5], [58, 16.5], [58, 19.5], [46, 13.5]], { lift:1 }), face(RIGHT, 'x', [[58, 16.5], [69, 11], [69, 14], [58, 19.5]], { lift:1 }), face(UP, 'x', [[57, 5], [69, 11], [58, 16.5], [46, 10.5]]), face(UP, 'v', [[57, 8.5], [62, 11], [58, 13], [53, 10.5]]),
    // The long wall and the gable, each with its foot of stone and its timbers.
    face(LEFT, 'e', [[15, 57.5], [73, 86.5], [73, 117.5], [15, 88.5]], { lift:1 }), face(RIGHT, 'e', [[73, 117.5], [73, 86.5], [93, 45.5], [113, 66.5], [113, 97.5]]),
    face(LEFT, 'x', [[14.5, 83], [73, 112], [73, 118], [14.5, 89]], lay('stone', 5, ALONG, 0.6)), face(RIGHT, 'x', [[73, 112], [113.5, 92], [113.5, 98], [73, 118]], lay('stone', 5, BACK, 0.6)),
    face(LEFT, 'n', [[14.5, 81], [73, 110], [73, 112], [14.5, 83]]), face(LEFT, 'n', [[41.5, 71], [44.5, 72.5], [44.5, 97.5], [41.5, 96]]), face(LEFT, 'n', [[70, 85.5], [73, 87], [73, 112], [70, 110.5]]),
    face(RIGHT, 'n', [[73, 87], [76, 85.5], [76, 110.5], [73, 112]]), face(RIGHT, 'n', [[110.5, 68], [113.5, 66.5], [113.5, 91.5], [110.5, 93]]), face(RIGHT, 'n', [[73, 85], [113.5, 65], [113.5, 68], [73, 88]]),
    ...window(23, 72), ...window(52, 86.5),
    // The doorstep.
    face(LEFT, 'y', [[86, 110], [91, 112.5], [91, 114.5], [86, 112]]), face(RIGHT, 'y', [[91, 112.5], [107, 104.5], [107, 106.5], [91, 114.5]]), face(UP, 'y', [[102, 102], [107, 104.5], [91, 112.5], [86, 110]]),
    // The roof stands out past the walls all round: tiles, the edge under them, the boards of the gable, the ridge.
    face(LEFT, 't', [[32, 14], [97, 46.5], [73, 95.5], [8, 63]], { facing:[-0.25, -0.45], lift:4, ...lay('tiles', 5, [[2, 1], [-1, 2]], 0.7) }), face(LEFT, 's', [[8, 63], [73, 95.5], [73, 98], [8, 65.5]], { lift:2 }),
    face(RIGHT, 'p', [[97, 45.5], [121, 70.5], [121, 74.5], [97, 50.5]], { lift:3 }), face(RIGHT, 'p', [[97, 45.5], [73, 94.5], [73, 98.5], [97, 50.5]], { lift:3 }), { limb:[[32, 14, 1.8], [97, 46.5, 1.8]], curve:false, color:'t', lift:1 },
    face(RIGHT, 't', [[34, 37], [47.5, 30.5], [51, 49], [43, 54]], { facing:[0.45, -0.25], tone:-1, lift:3, ...lay('tiles', 4, [[2, -1], [1, 2]], 0.6) })] },
  ...[dormer, door, [6, 82, ...bush], [110, 90, ...bush]].map(grid)] }] };
