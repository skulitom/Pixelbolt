// An interface in one style, the still an agent starts its own from: `sample` lays the pieces out, and every piece is a
// frame of its own. Each is drawn once as a small symbol, and `panel` lays it at the size a use needs, so another size
// costs a line and another style a palette. A frame is rings: ink, metal lit from the top left, ink, then the well with a
// shadow under its top edge. A button bulges; hover lights its rim, and pressed it goes dark and its label moves down.
const palette = { '0':'#150d1c', A:'#4a2616', B:'#80481f', C:'#b9752b', D:'#e2aa40', E:'#ffdc78', F:'#fff6cc', k:'#130f24', l:'#1d1838', m:'#292249', n:'#3a3263', p:'#4b2329', q:'#74352f',
  r:'#5c1230', s:'#a41f3b', t:'#dc3d49', u:'#ff9480', a:'#1c2266', b:'#2b4db6', c:'#4b92ee', d:'#a9e0ff', f:'#0d2a2b', g:'#164a3c', h:'#268455', i:'#5cc46c', w:'#fff0cf' };
const symbols = {
  panel: ['..00000...........00000..', '.0EEFED00.......00DEFEE0.', '0EDCCCDCE0000000ECDCCCDE0', '0ECuttCCDEE0E0EEDCCuttCE0', '0FCttrCBCD0DDD0DCBCttrCF0', '0ECtrrCB00ppppp00BCtrrCE0', '0DDCCCBB0qqqqqqq0BBCCCDD0', '.0CCBBB0BBBBBBBBB0BBBCC0.', '.0EDCB0B000000000D0BCDE0.', '..0EDC0B0lllllll0D0CDE0..', '..0ED0pB0lmmmmmm0Dp0DE0..', '..000qpB0lmmmmmm0Dpq000..', '..0DCqpB0lmmmmmm0DpqBC0..', '..000qpB0lmmmmmm0Dpq000..', '..0ED0pB0lmmmmmm0Dp0DE0..', '..0EDC0B0lmmmmmm0D0CDE0..', '.0EDCB0B000000000D0BCDE0.', '.0CCBBB0DDDDDDDDD0BBBCC0.', '0DDCCCBB0qqqqqqq0BBCCCDD0', '0ECuttCB00ppppp00BCuttCE0', '0FCttrCBCD0CCC0DCBCttrCF0', '0ECtrrCCDEE0B0EEDCCtrrCE0', '0EDCCCDCE0000000ECDCCCDE0', '.0EEFED00.......00DEFEE0.', '..00000...........00000..'],
  plate: ['....000000000....', '...0FEEEEEEEE0...', '.00000DDDDD00000.', '0FEEEEqqqqqFEEEE0', '0DDDDCqqqqqDDDDC0', '0DC0BCqqqqqDC0BC0', '0DCFBCqqqqqDCEBC0', '0DC0BCqqqqqDC0BC0', '0DCCCCqqqqqDCCCC0', '0DBBBApppppDBBBA0', '.00000CCCCC00000.', '...0DBBBBBBBA0...', '....000000000....'],
  button: ['.00000000.', '0FEEEEEEE0', '0DDDDDDDC0', '0DC0000BC0', '0DC0uu0BC0', '0DC0tt0BC0', '0DC0tt0BC0', '0DC0tt0BC0', '0DC0tt0BC0', '0DC0ss0BC0', '0DC0ss0BC0', '0DC0ss0BC0', '0DC0ss0BC0', '0DC0ss0BC0', '0DC0ss0BC0', '0DC0rr0BC0', '0DC0000BC0', '0DCCCCCCC0', '0DBBBBBBA0', '.00000000.'],
  hover: ['.00000000.', '0FFFFFFFF0', '0FDDDDDDE0', '0FC0000BE0', '0FC0ww0BE0', '0FC0uu0BE0', '0FC0tt0BE0', '0FC0tt0BE0', '0FC0tt0BE0', '0FC0tt0BE0', '0FC0tt0BE0', '0FC0tt0BE0', '0FC0st0BE0', '0FC0ts0BE0', '0FC0ss0BE0', '0FC0ss0BE0', '0FC0000BE0', '0FCCCCCCE0', '0FEEEEEEE0', '.00000000.'],
  pressed: ['.00000000.', '0FEEEEEEE0', '0DDDDDDDC0', '0DC0000BC0', '0DC0rr0BC0', '0DC0rr0BC0', '0DC0ss0BC0', '0DC0ss0BC0', '0DC0ss0BC0', '0DC0ss0BC0', '0DC0ss0BC0', '0DC0ss0BC0', '0DC0ss0BC0', '0DC0ss0BC0', '0DC0ss0BC0', '0DC0ss0BC0', '0DC0000BC0', '0DCCCCCCC0', '0DBBBBBBA0', '.00000000.'],
  trough: ['.0000000.', '0FEEEEEE0', '0DDDDDDC0', '0DC0k0BC0', '0DC0k0BC0', '0DC0k0BC0', '0DC0k0BC0', '0DC0k0BC0', '0DC0k0BC0', '0DCCCCCC0', '0DBBBBBA0', '.0000000.'],
  slot: ['00000000', '0BBBBBB0', '0B0000C0', '0B0kk0C0', '0B0kl0C0', '0B0000C0', '0BDDDDD0', '00000000'],
  chosen: ['0000000000', '0FFFFFFFF0', '0EEEEEEEE0', '0ED0000DE0', '0ED0mm0DE0', '0ED0mn0DE0', '0ED0000DE0', '0EDCCCCCE0', '0EDDDDDDD0', '0000000000'],
  heart: ['.000...000.', '0tuu0.0tts0', '0uuuttttts0', '0uutttttts0', '0utttttttr0', '0ttttttssr0', '.0ttttssr0.', '..0ttssr0..', '...0ssr0...', '....0r0....', '.....0.....'],
  drop: ['.....0.....', '....0c0....', '....0dc0...', '...0ddc0...', '..0dccb0...', '..0dcccb0..', '.0dcccccb0.', '.0ddcccbb0.', '.0ccccbba0.', '..0bbbba0..', '...00000...'],
  full: ['u', 't', 't', 's', 's', 'r'],
  next: ['EEEEE', '.DDD.', '..C..']
};
// Red is how a piece is drawn; the other colours are the same piece with its four reds swapped.
const blue = { r:'a', s:'b', t:'c', u:'d' }, green = { r:'f', s:'g', t:'h', u:'i' };
const at = (symbol, slice) => (x, y, w, h, remap) => ({ op:'panel', symbol, x, y, w, h, slice, ...(remap && { remap }) });
const panel = at('panel', 12), plate = at('plate', [6, 7, 6, 7]), slot = (x, y, on = false) => at(on ? 'chosen' : 'slot', on ? [5, 4, 4, 5] : [4, 3, 3, 4])(x, y, 20, 20);
const button = (x, y, w, state = 'button', remap) => at(state, [0, 4, 0, 4])(x, y, w, 20, remap);
const label = (x, y, text, color = 'w') => [1, 0].map(off => ({ op:'text', x:x + off, y:y + off, text, color:off ? '0' : color, align:'center' }));
const bar = (x, y, w, full, remap) => { const long = Math.round((w - 8) * full);
  return [at('trough', [0, 4, 0, 4])(x, y, w, 12), ...(long ? [at('full', 0)(x + 4, y + 3, long, 6, remap), { op:'rect', x:x + 3 + long, y:y + 3, w:1, h:6, color:'w' }] : []), ...[.25, .5, .75].map(part => ({ op:'rect', x:x + 3 + Math.round((w - 6) * part), y:y + 1, w:1, h:2, color:'A' }))]; };
const icon = (symbol, x, y) => ({ op:'stamp', symbol, x, y });

const pieces = { panel:[panel(0, 0, 48, 48)], title:[plate(0, 0, 48, 13)], slot:[slot(0, 0)], 'slot-chosen':[slot(0, 0, true)], button:[button(0, 0, 48)], 'button-hover':[button(0, 0, 48, 'hover')], 'button-pressed':[button(0, 0, 48, 'pressed')],
  heart:[icon('heart', 0, 0)], drop:[icon('drop', 0, 0)], 'bar-empty':bar(0, 0, 64, 0), 'bar-health':bar(0, 0, 64, 1), 'bar-mana':bar(0, 0, 64, 1, blue) };
export const rpgInterface = { version:1, name:'rpg-interface', width:176, height:120, palette, ramps:['ABCDEF', 'klmn', 'rstu', 'abcd', 'fghi'].map(ramp => [...ramp]), symbols, animations:{}, frames:[
  { name:'sample', ops:[panel(0, 5, 104, 70), plate(20, 0, 64, 13), ...label(52, 3, 'SATCHEL', 'E'), ...Array.from({ length:8 }, (_, i) => slot(11 + (i % 4) * 21, 20 + Math.floor(i / 4) * 23, i === 1)),
    icon('heart', 108, 6), ...bar(121, 7, 55, .8), icon('drop', 108, 22), ...bar(121, 23, 55, .45, blue),
    button(108, 42, 68), ...label(142, 48, 'FIGHT'), button(108, 71, 68, 'hover', blue), ...label(142, 77, 'MAGIC'), button(108, 100, 68, 'pressed', green), ...label(142, 107, 'FLEE', 'E'),
    panel(0, 80, 104, 40, blue), { op:'text', x:14, y:91, text:'The gate is\nopen again.', color:'w' }, icon('next', 86, 104)] },
  ...Object.entries(pieces).map(([name, ops]) => ({ name, ops }))] };
