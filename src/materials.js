// Surface responses on the painted grid. Keep a medium's own coverage, never
// sample other actors or change ownership. The optional normal pass follows
// the same layer order, straight alpha and placement as the colour pass.
import { sinDeg } from './craft.js';

const defaults = {
  water: { tint: [23, 83, 115], strength: .72, refraction: 1, period: 3000 },
  glass: { tint: [181, 224, 246], strength: .46, refraction: 0, period: 0 },
  fog:   { tint: [210, 219, 232], strength: .55, refraction: 0, period: 0 },
  smoke: { tint: [58, 50, 67], strength: .64, refraction: 0, period: 1800 }
};

// Isolating layers or thinning frames can remove either end of a link.
export function retainedMaterials(materials, frames) {
  const names = new Set(frames.flatMap(frame => (frame.layers ?? []).map(layer => layer.name)));
  const result = structuredClone(materials);
  for (const [key,rule] of Object.entries(result)) {
    if (!names.has(key)) delete result[key];
    else if (rule.affects) {
      rule.affects = rule.affects.filter(other => names.has(other));
      if (!rule.affects.length) delete rule.affects;
    }
  }
  return result;
}

export function surfaceSettings(rule) {
  const solid = rule.type === 'solid';
  return { bevel: solid ? 5 : 0, detail: solid ? .32 : rule.type === 'water' ? .18 : 0,
    ...defaults[rule.type], ...rule };
}

// Store only a cropped patch per participating surface. Sampling uses world
// coordinates so an actor can enter, cross and leave a moving, cut-out mask.
export function rememberSurface(surfaces, rule, pixels, width, bounds, lx, ly, opacity) {
  const [x,y,right,bottom] = bounds, w = right-x+1, h = bottom-y+1;
  const data = new Uint8ClampedArray(w*h*4);
  for (let j = 0; j < h; j++) {
    const start = ((y+j)*width+x)*4;
    data.set(pixels.subarray(start,start+w*4), j*w*4);
  }
  surfaces.push({ rule, data, x:x+lx, y:y+ly, w, h, opacity });
}

export function throughSurface(surface, pixels, width, bounds, lx, ly, time, origins) {
  const { rule, data, x, y, w, h, opacity } = surface;
  const left = Math.max(bounds[0],x-lx), top = Math.max(bounds[1],y-ly,(rule.surfaceY ?? y)-ly);
  const right = Math.min(bounds[2],x+w-1-lx), bottom = Math.min(bounds[3],y+h-1-ly);
  if (left > right || top > bottom || !rule.strength) return false;
  const { tint, type, period, refraction } = rule;
  const phase = period ? (time % period)*360/period : 0;
  let changed = false;
  for (let j = top; j <= bottom; j++) {
    const row = j+ly-y, offset = j*width;
    // Read in the direction that leaves each displaced sample untouched.
    const bend = sinDeg(41*row+phase)+.35*sinDeg(54*row-phase);
    const shift = bend > 1.15 ? refraction : bend < -1.15 ? -refraction : 0;
    const step = shift < 0 ? -1 : 1;
    for (let i = step > 0 ? left : right; i >= left && i <= right; i += step) {
      const col = i+lx-x, at = (offset+i)*4, s = (row*w+col)*4;
      if (!pixels[at+3] || !data[s+3]) continue;
      const k = rule.strength*opacity*data[s+3]/255;
      // Preserve silhouette and cutouts. Refraction moves internal detail by
      // whole texels, never borrowing colour from beyond either shape.
      const src = i+shift >= left && i+shift <= right && data[s+shift*4+3] && pixels[at+shift*4+3] ? at+shift*4 : at;
      let veil = .55, reflection = .45;
      if (type === 'water') {
        const glint = sinDeg(75*row-6*col+phase)+.35*sinDeg(15*col+33*row-phase);
        const light = (data[s]*2+data[s+1]*3+data[s+2])/6;
        reflection = glint > 1.02 && light > 165 ? 1.22 : light > 201 && glint > .25 ? .88 : glint > .8 ? .48 : .19;
        veil = .44;
      } else if (type === 'glass') {
        reflection = .38; veil = .22;
      } else if (type === 'smoke') {
        veil = sinDeg(11*row+phase)+sinDeg(9*col-phase) > 0 ? .76 : .49;
        reflection = .25;
      }
      const a = Math.min(1,reflection*k), b = veil*k;
      for (let c = 0; c < 3; c++) {
        const base = pixels[at+c], sample = base + (pixels[src+c]-base)*Math.min(1,k*1.5);
        pixels[at+c] = Math.round((sample*(1-b)+tint[c]*b)*(1-a)+data[s+c]*a);
      }
      origins.set(offset+i,true);
      changed = true;
    }
  }
  return changed;
}

// A bounded chamfer distance approximates a rounded cross section. A
// separate low-amplitude luminance gradient keeps relief on opaque artwork.
// Work and storage are linear in the dirty rectangle, independent of bevel.
export function paintNormals(out, pixels, width, bounds, lx = 0, ly = 0, opacity = 1, material) {
  const { bevel = 5, detail = .32 } = material ?? {};
  const [x0,y0,x1,y1] = bounds, stride = x1-x0+3, height = out.length/(4*width);
  const z = new Float32Array(stride*(y1-y0+3));
  // An unbroken edge across the whole picture is usually the crop of a
  // background plane. Treat it as continuous, even with margins or an
  // irregular horizon. A named solid can explicitly ask for a raised edge.
  const fullRow = y => {
    for (let x = 0; x < width; x++) if (!pixels[(y*width+x)*4+3]) return false;
    return true;
  };
  const canvas = !material && x0 === 0 && x1 === width-1 && (fullRow(y0) || fullRow(y1));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const at = (y*width+x)*4, i = (y-y0+1)*stride+x-x0+1;
    if (!pixels[at+3]) continue;
    z[i] = Math.min(bevel, z[i-1]+1, z[i-stride]+1, z[i-stride-1]+1.414, z[i-stride+1]+1.414);
  }

  for (let y = y1; y >= y0; y--) for (let x = x1; x >= x0; x--) {
    const i = (y-y0+1)*stride+x-x0+1;
    if (z[i]) z[i] = canvas ? 0 : Math.min(z[i], z[i+1]+1, z[i+stride]+1, z[i+stride+1]+1.414, z[i+stride-1]+1.414);
  }
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const at = (y*width+x)*4, i = (y-y0+1)*stride+x-x0+1;
    if (!pixels[at+3]) continue;
    const d = z[i];
    z[i] = d*(1-.5*d/(bevel || 1)) + detail*(pixels[at]+2*pixels[at+1]+pixels[at+2])/510;
    // Full-width layers carry paint right to the edge.
    if (canvas || !bevel) {
      if (x === x0) z[i-1] = z[i];
      if (x === x1) z[i+1] = z[i];
      if (y === y0) z[i-stride] = z[i];
      if (y === y1) z[i+stride] = z[i];
    }
  }
  for (let y = Math.max(y0,-ly); y <= Math.min(y1,height-1-ly); y++) {
    for (let x = Math.max(x0,-lx); x <= Math.min(x1,width-1-lx); x++) {
      const at = (y*width+x)*4, i = (y-y0+1)*stride+x-x0+1;
      if (!pixels[at+3]) continue;
      const to = ((y+ly)*width+x+lx)*4;
      const nx = (z[i-1]-z[i+1])*.5, ny = (z[i-stride]-z[i+stride])*.5;
      const alpha = pixels[at+3]*opacity, old = out[to+3]*(1-alpha/255);
      const s = alpha/Math.sqrt(1+nx*nx+ny*ny);
      const u = nx*s + old*(out[to]-128)/127, v = ny*s + old*(out[to+1]-128)/127;
      const w = s + old*(out[to+2]-128)/127, unit = 127/Math.sqrt(u*u+v*v+w*w);
      out[to] = Math.round(128+u*unit);
      out[to+1] = Math.round(128+v*unit);
      out[to+2] = Math.round(128+w*unit);
      out[to+3] = Math.round(alpha+old);
    }
  }
}

// A movable white key for reviewing volume at native resolution. Keep the
// front-facing plane at the painted value and step the light in small bands.
export function relight(data, normals, x = -.8, y = -.65) {
  const result = data.slice(), length = Math.sqrt(x*x+y*y+.49);
  for (let i = 0; i < result.length; i += 4) {
    if (!data[i+3] || !normals[i+3]) continue;
    const slope = (normals[i]-128)*x+(normals[i+1]-128)*y+(normals[i+2]-255)*.7;
    const gain = 1 + Math.max(-5, Math.round(8*slope/(127*length)))/10;
    for (let c = 0; c < 3; c++) result[i+c] = Math.min(255,Math.round(data[i+c]*gain));
  }
  return result;
}

// The atlas shares cells for identical trimmed paint. Keep the first
// surface at a shared cell, even when a later frame split that paint up.
export function normalProject(project, share = true) {
  const first = new Map();
  const frames = project.frames.map((frame,i) => {
    let data = frame.normals;
    const cell = project.sheet.layout?.[i];
    if (share && cell && !cell.empty) {
      const key = cell.y+','+cell.x, source = first.get(key);
      if (source) {
        data = data.slice();
        for (let y = 0; y < cell.h; y++) {
          const at = ((source.cell.sy+y)*project.width+source.cell.sx)*4;
          data.set(source.data.subarray(at,at+cell.w*4), ((cell.sy+y)*project.width+cell.sx)*4);
        }
      } else first.set(key,{ cell, data });
    }
    return { name:frame.name, duration:frame.duration, data };
  });
  return { ...project, frames };
}
