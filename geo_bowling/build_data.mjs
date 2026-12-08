import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { RAW_COUNTRIES, TOUR_FIRST } from './metadata.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GEO_PATH = process.env.GEO_PATH ||
  'C:/Users/boazh/.gemini/antigravity/brain/a894fef1-1e0b-4425-826a-b76fbaf19522/scratch/ne_50m_countries.geojson';
const OUT_PATH = path.join(__dirname, 'countries-data.js');

const WORLD_W = 1000;
const WORLD_H = 650;
const PAD_X = 62;
const PAD_Y = 58;
const CELL = 4;
const GW = Math.ceil(WORLD_W / CELL); // 250
const GH = Math.ceil(WORLD_H / CELL); // 163

// Per-country geographic bounding boxes [minLon, maxLon, minLat, maxLat] to strip distant overseas territories
const BBOX_FILTERS = {
  fr: [-6, 10.5, 41, 52],
  us: [-126, -66, 24, 50],
  nl: [3, 8, 50.5, 54],
  dk: [7.5, 16, 54, 58.2],
  no: [4, 32, 57.5, 71.8],
  es: [-10, 5, 35.5, 44.5],
  pt: [-10.5, -6, 36.5, 42.5],
  cl: [-77, -66, -57, -17],
  ec: [-82, -74.5, -5.5, 2],
  gb: [-9, 2.5, 49.5, 61.5],
  au: [112, 155, -44.5, -10],
  za: [15, 34, -36, -21],
  nz: [165.5, 179.5, -48, -34],
  jp: [128, 147, 30, 46],
  in: [67.5, 98, 7.5, 36],
  br: [-75, -34, -34.5, 6],
  co: [-80, -66, -5, 13.5],
  mx: [-118, -86, 14, 33],
  om: [51.5, 60.5, 16, 26.8],
  mu: [57, 58, -20.6, -19.9],
  sc: [55, 56.2, -5, -4],
  ki: [172, 177.5, -3.5, 3.8],
  fm: [137, 164, 1, 10.5],
  mh: [165, 173, 4, 12.5],
  fj: [176.8, 180.5, -19.2, -15.8],
  vu: [166.3, 170.5, -20.5, -13],
  sb: [155.5, 163, -11, -6.5],
  pg: [140.5, 156, -11.5, -1],
  cv: [-25.6, -22.5, 14.5, 17.5],
  bs: [-79.5, -72.5, 20.5, 27.5],
  mv: [72.5, 74, -1, 7.5],
  gq: [8.3, 11.5, 0.8, 4],
  my: [99.5, 119.5, 0.5, 7.8],
  id: [94.5, 141.5, -11.2, 6.2],
  ca: [-142, -52, 41, 71.5],
  ru: [19, 192, 41, 76],
  ye: [42, 55, 12, 19.5],
  gr: [19, 28.5, 34.5, 42],
  it: [6.5, 19, 36.4, 47.2],
  cn: [73, 136, 17.5, 54],
  ar: [-74, -53, -55.5, -21],
  tr: [25.5, 45.5, 35.5, 42.5]
};

const GATE_COUNTRIES = new Set([
  'nl', 'pa', 'eg', 'fr', 'de', 'gb', 'es', 'us', 'cn', 'in', 'tr', 'mx',
  'ar', 'ca', 'kr', 'pl', 'ua', 'ro', 'th', 'vn', 'za', 'ke', 'ng', 'ma',
  'dz', 'sa', 'ir', 'kz', 'co', 've', 'pe', 'cu', 'se', 'fi', 'at', 'be'
]);

const ANTIMERIDIAN = new Set(['ru', 'fj', 'ki', 'nz', 'ws', 'to', 'tv', 'fm', 'mh']);

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function extractRings(geom) {
  const rings = [];
  if (!geom) return rings;
  if (geom.type === 'Polygon') {
    if (geom.coordinates[0] && geom.coordinates[0].length >= 3) rings.push(geom.coordinates[0]);
  } else if (geom.type === 'MultiPolygon') {
    for (const poly of geom.coordinates) {
      if (poly[0] && poly[0].length >= 3) rings.push(poly[0]);
    }
  }
  return rings;
}

function ringArea(pts) {
  let a = 0;
  for (let i = 0, n = pts.length; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a * 0.5;
}

function ringBBox(pts) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, w: maxX - minX, h: maxY - minY };
}

function unwrapRing(ring, shiftNeg) {
  if (!shiftNeg) return ring;
  return ring.map(([lon, lat]) => [lon < 0 ? lon + 360 : lon, lat]);
}

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

function distToSegSq(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-9) return (px - ax) ** 2 + (py - ay) ** 2;
  let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const cx = ax + t * dx, cy = ay + t * dy;
  return (px - cx) ** 2 + (py - cy) ** 2;
}

function distToPoly(px, py, poly) {
  let minD2 = Infinity;
  for (let i = 0, n = poly.length; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    const d2 = distToSegSq(px, py, a[0], a[1], b[0], b[1]);
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}

function segsIntersect(a, b, c, d) {
  const ccw = (p1, p2, p3) => (p3[1] - p1[1]) * (p2[0] - p1[0]) > (p2[1] - p1[1]) * (p3[0] - p1[0]);
  return (ccw(a, c, d) !== ccw(b, c, d)) && (ccw(a, b, c) !== ccw(a, b, d));
}

function hasSelfIntersection(poly) {
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const c = poly[j], d = poly[(j + 1) % n];
      if (segsIntersect(a, b, c, d)) return true;
    }
  }
  return false;
}

function rdpOpen(pts, eps) {
  if (pts.length <= 2) return pts;
  let maxD2 = 0, idx = 0;
  const a = pts[0], b = pts[pts.length - 1];
  for (let i = 1; i < pts.length - 1; i++) {
    const d2 = distToSegSq(pts[i][0], pts[i][1], a[0], a[1], b[0], b[1]);
    if (d2 > maxD2) { maxD2 = d2; idx = i; }
  }
  if (maxD2 > eps * eps) {
    const left = rdpOpen(pts.slice(0, idx + 1), eps);
    const right = rdpOpen(pts.slice(idx), eps);
    return left.slice(0, -1).concat(right);
  }
  return [a, b];
}

function rdpClosed(pts, eps) {
  if (pts.length <= 4) return pts;
  // Find pair farthest apart to split cleanly
  let bestD = -1, i1 = 0, i2 = Math.floor(pts.length / 2);
  for (let i = 0; i < pts.length; i += Math.max(1, Math.floor(pts.length / 40))) {
    for (let j = i + 1; j < pts.length; j += Math.max(1, Math.floor(pts.length / 40))) {
      const d = (pts[i][0] - pts[j][0]) ** 2 + (pts[i][1] - pts[j][1]) ** 2;
      if (d > bestD) { bestD = d; i1 = i; i2 = j; }
    }
  }
  const part1 = pts.slice(i1, i2 + 1);
  const part2 = pts.slice(i2).concat(pts.slice(0, i1 + 1));
  const r1 = rdpOpen(part1, eps);
  const r2 = rdpOpen(part2, eps);
  return r1.slice(0, -1).concat(r2.slice(0, -1));
}

function chaikinClosed(pts) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    out.push([0.75 * p[0] + 0.25 * q[0], 0.75 * p[1] + 0.25 * q[1]]);
    out.push([0.25 * p[0] + 0.75 * q[0], 0.25 * p[1] + 0.75 * q[1]]);
  }
  return out;
}

// Rasterize polygons onto Uint8Array(GW*GH)
function rasterizePolygons(polys, grid) {
  for (const poly of polys) {
    let minY = Infinity, maxY = -Infinity;
    for (const [, y] of poly) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const gy0 = Math.max(2, Math.floor(minY / CELL) - 1);
    const gy1 = Math.min(GH - 3, Math.ceil(maxY / CELL) + 1);
    const n = poly.length;
    for (let gy = gy0; gy <= gy1; gy++) {
      const py = gy * CELL + CELL * 0.5;
      const xs = [];
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const y1 = poly[i][1], y2 = poly[j][1];
        if ((y1 > py) !== (y2 > py)) {
          const x1 = poly[i][0], x2 = poly[j][0];
          xs.push(x1 + ((py - y1) * (x2 - x1)) / (y2 - y1));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const gx0 = Math.max(2, Math.floor(xs[k] / CELL));
        const gx1 = Math.min(GW - 3, Math.ceil(xs[k + 1] / CELL));
        for (let gx = gx0; gx <= gx1; gx++) {
          grid[gy * GW + gx] = 1;
        }
      }
    }
    // Also stamp polygon vertices/edges so sub-cell islands are never missed
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n];
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL * 0.5)));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const gx = Math.round((a[0] + (b[0] - a[0]) * t) / CELL);
        const gy = Math.round((a[1] + (b[1] - a[1]) * t) / CELL);
        if (gx >= 2 && gx < GW - 2 && gy >= 2 && gy < GH - 2) {
          grid[gy * GW + gx] = 1;
        }
      }
    }
  }
}

function dilateDisk(src, r) {
  const dst = new Uint8Array(src.length);
  const offsets = [];
  const ri = Math.ceil(r);
  for (let dy = -ri; dy <= ri; dy++) {
    for (let dx = -ri; dx <= ri; dx++) {
      if (dx * dx + dy * dy <= r * r + 0.25) offsets.push([dx, dy]);
    }
  }
  for (let y = 2; y < GH - 2; y++) {
    for (let x = 2; x < GW - 2; x++) {
      if (!src[y * GW + x]) continue;
      for (let k = 0; k < offsets.length; k++) {
        const nx = x + offsets[k][0], ny = y + offsets[k][1];
        if (nx >= 2 && nx < GW - 2 && ny >= 2 && ny < GH - 2) {
          dst[ny * GW + nx] = 1;
        }
      }
    }
  }
  return dst;
}

function stampCapsule(grid, x1, y1, x2, y2, radiusWorld) {
  const r = radiusWorld / CELL;
  const minX = Math.max(2, Math.floor(Math.min(x1, x2) / CELL - r - 1));
  const maxX = Math.min(GW - 3, Math.ceil(Math.max(x1, x2) / CELL + r + 1));
  const minY = Math.max(2, Math.floor(Math.min(y1, y2) / CELL - r - 1));
  const maxY = Math.min(GH - 3, Math.ceil(Math.max(y1, y2) / CELL + r + 1));
  const r2 = radiusWorld * radiusWorld;
  for (let gy = minY; gy <= maxY; gy++) {
    const py = gy * CELL + CELL * 0.5;
    for (let gx = minX; gx <= maxX; gx++) {
      const px = gx * CELL + CELL * 0.5;
      if (distToSegSq(px, py, x1, y1, x2, y2) <= r2) {
        grid[gy * GW + gx] = 1;
      }
    }
  }
}

function fillInteriorHoles(grid) {
  const vis = new Uint8Array(GW * GH);
  const q = new Int32Array(GW * GH);
  let head = 0, tail = 0;
  for (let x = 0; x < GW; x++) {
    if (!grid[x]) { vis[x] = 1; q[tail++] = x; }
    const b = (GH - 1) * GW + x;
    if (!grid[b]) { vis[b] = 1; q[tail++] = b; }
  }
  for (let y = 1; y < GH - 1; y++) {
    const l = y * GW;
    if (!grid[l]) { vis[l] = 1; q[tail++] = l; }
    const r = y * GW + GW - 1;
    if (!grid[r]) { vis[r] = 1; q[tail++] = r; }
  }
  while (head < tail) {
    const idx = q[head++];
    const x = idx % GW, y = (idx / GW) | 0;
    if (x > 0 && !vis[idx - 1] && !grid[idx - 1]) { vis[idx - 1] = 1; q[tail++] = idx - 1; }
    if (x + 1 < GW && !vis[idx + 1] && !grid[idx + 1]) { vis[idx + 1] = 1; q[tail++] = idx + 1; }
    if (y > 0 && !vis[idx - GW] && !grid[idx - GW]) { vis[idx - GW] = 1; q[tail++] = idx - GW; }
    if (y + 1 < GH && !vis[idx + GW] && !grid[idx + GW]) { vis[idx + GW] = 1; q[tail++] = idx + GW; }
  }
  for (let i = 0; i < grid.length; i++) {
    if (!grid[i] && !vis[i]) grid[i] = 1;
  }
}

function smoothGrid(grid, passes = 2) {
  let cur = grid;
  for (let p = 0; p < passes; p++) {
    const nxt = new Uint8Array(cur.length);
    for (let y = 2; y < GH - 2; y++) {
      for (let x = 2; x < GW - 2; x++) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            sum += cur[(y + dy) * GW + (x + dx)];
          }
        }
        nxt[y * GW + x] = sum >= 5 ? 1 : 0;
      }
    }
    cur = nxt;
  }
  return cur;
}

function labelComponents(grid) {
  const labels = new Int32Array(GW * GH);
  const comps = [];
  const q = new Int32Array(GW * GH);
  let cid = 0;
  for (let i = 0; i < grid.length; i++) {
    if (!grid[i] || labels[i]) continue;
    cid++;
    let head = 0, tail = 0;
    labels[i] = cid;
    q[tail++] = i;
    const boundary = [];
    let count = 0;
    while (head < tail) {
      const idx = q[head++];
      count++;
      const x = idx % GW, y = (idx / GW) | 0;
      let isEdge = false;
      const nbs = [idx - 1, idx + 1, idx - GW, idx + GW];
      for (const nb of nbs) {
        if (!grid[nb]) { isEdge = true; }
        else if (!labels[nb]) { labels[nb] = cid; q[tail++] = nb; }
      }
      if (isEdge) boundary.push([x, y]);
    }
    comps.push({ id: cid, count, boundary });
  }
  comps.sort((a, b) => b.count - a.count);
  return { labels, comps };
}

// Chamfer distance transform (in world units) to nearest 0 cell
function computeDistField(grid) {
  const dist = new Float32Array(GW * GH);
  const INF = 1e6;
  for (let i = 0; i < grid.length; i++) dist[i] = grid[i] ? INF : 0;
  for (let y = 1; y < GH - 1; y++) {
    for (let x = 1; x < GW - 1; x++) {
      const i = y * GW + x;
      if (!grid[i]) continue;
      let d = dist[i];
      const a = dist[i - 1] + 1;
      const b = dist[i - GW] + 1;
      const c = dist[i - GW - 1] + 1.414;
      const e = dist[i - GW + 1] + 1.414;
      if (a < d) d = a;
      if (b < d) d = b;
      if (c < d) d = c;
      if (e < d) d = e;
      dist[i] = d;
    }
  }
  for (let y = GH - 2; y >= 1; y--) {
    for (let x = GW - 2; x >= 1; x--) {
      const i = y * GW + x;
      if (!grid[i]) continue;
      let d = dist[i];
      const a = dist[i + 1] + 1;
      const b = dist[i + GW] + 1;
      const c = dist[i + GW + 1] + 1.414;
      const e = dist[i + GW - 1] + 1.414;
      if (a < d) d = a;
      if (b < d) d = b;
      if (c < d) d = c;
      if (e < d) d = e;
      dist[i] = d;
    }
  }
  for (let i = 0; i < dist.length; i++) dist[i] *= CELL;
  return dist;
}

// Marching Squares on binary grid -> longest closed loop in world coordinates
function marchingSquaresOuter(grid) {
  // Edge keys: horizontal edge at (x, y) is H(x,y), vertical edge at (x, y) is V(x,y)
  // Cell (x, y) has corners: TL=(x,y), TR=(x+1,y), BR=(x+1,y+1), BL=(x,y+1)
  // Midpoints: Top=(x+0.5, y), Right=(x+1, y+0.5), Bottom=(x+0.5, y+1), Left=(x, y+0.5)
  const segs = new Map();
  const ptKey = (x2, y2) => `${x2},${y2}`;
  const addSeg = (ax2, ay2, bx2, by2) => {
    const k = ptKey(ax2, ay2);
    let arr = segs.get(k);
    if (!arr) { arr = []; segs.set(k, arr); }
    arr.push([bx2, by2]);
  };

  for (let y = 0; y < GH - 1; y++) {
    for (let x = 0; x < GW - 1; x++) {
      const tl = grid[y * GW + x] ? 1 : 0;
      const tr = grid[y * GW + x + 1] ? 1 : 0;
      const br = grid[(y + 1) * GW + x + 1] ? 1 : 0;
      const bl = grid[(y + 1) * GW + x] ? 1 : 0;
      const code = (tl << 3) | (tr << 2) | (br << 1) | bl;
      if (code === 0 || code === 15) continue;
      const tx = 2 * x + 1, ty = 2 * y;
      const rx = 2 * x + 2, ry = 2 * y + 1;
      const bx = 2 * x + 1, by = 2 * y + 2;
      const lx = 2 * x,     ly = 2 * y + 1;
      // Keep inside on the right side (consistent winding)
      switch (code) {
        case 1: addSeg(lx, ly, bx, by); break;
        case 2: addSeg(bx, by, rx, ry); break;
        case 3: addSeg(lx, ly, rx, ry); break;
        case 4: addSeg(rx, ry, tx, ty); break;
        case 5: addSeg(lx, ly, tx, ty); addSeg(rx, ry, bx, by); break;
        case 6: addSeg(bx, by, tx, ty); break;
        case 7: addSeg(lx, ly, tx, ty); break;
        case 8: addSeg(tx, ty, lx, ly); break;
        case 9: addSeg(tx, ty, bx, by); break;
        case 10: addSeg(tx, ty, rx, ry); addSeg(bx, by, lx, ly); break;
        case 11: addSeg(tx, ty, rx, ry); break;
        case 12: addSeg(rx, ry, lx, ly); break;
        case 13: addSeg(rx, ry, bx, by); break;
        case 14: addSeg(bx, by, lx, ly); break;
      }
    }
  }

  const used = new Set();
  const loops = [];
  for (const [startKey, nexts] of segs.entries()) {
    for (let ni = 0; ni < nexts.length; ni++) {
      const edgeId = `${startKey}->${ptKey(nexts[ni][0], nexts[ni][1])}`;
      if (used.has(edgeId)) continue;
      const loop = [];
      let curKey = startKey;
      let [cx, cy] = startKey.split(',').map(Number);
      let [nx, ny] = nexts[ni];
      let guard = 0;
      while (guard++ < 100000) {
        used.add(`${curKey}->${ptKey(nx, ny)}`);
        loop.push([cx * (CELL * 0.5) + CELL * 0.5, cy * (CELL * 0.5) + CELL * 0.5]);
        curKey = ptKey(nx, ny);
        cx = nx; cy = ny;
        if (curKey === startKey) break;
        const cands = segs.get(curKey);
        if (!cands || cands.length === 0) break;
        let picked = null;
        for (const cand of cands) {
          if (!used.has(`${curKey}->${ptKey(cand[0], cand[1])}`)) {
            picked = cand;
            break;
          }
        }
        if (!picked) break;
        nx = picked[0]; ny = picked[1];
      }
      if (loop.length >= 8) loops.push(loop);
    }
  }
  loops.sort((a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a)));
  return loops[0] || [];
}

// BFS shortest distance & parent array on walkable mask
function bfsFrom(walkable, startIdx) {
  const dist = new Int32Array(GW * GH).fill(-1);
  const parent = new Int32Array(GW * GH).fill(-1);
  const q = new Int32Array(GW * GH);
  let head = 0, tail = 0;
  dist[startIdx] = 0;
  q[tail++] = startIdx;
  let farthest = startIdx;
  while (head < tail) {
    const idx = q[head++];
    farthest = idx;
    const d = dist[idx] + 1;
    const x = idx % GW, y = (idx / GW) | 0;
    const nbs = [
      x > 0 ? idx - 1 : -1,
      x + 1 < GW ? idx + 1 : -1,
      y > 0 ? idx - GW : -1,
      y + 1 < GH ? idx + GW : -1
    ];
    for (let k = 0; k < 4; k++) {
      const nb = nbs[k];
      if (nb >= 0 && walkable[nb] && dist[nb] === -1) {
        dist[nb] = d;
        parent[nb] = idx;
        q[tail++] = nb;
      }
    }
  }
  return { dist, parent, farthest, visitedCount: tail };
}

function round1(v) {
  return Math.round(v * 10) / 10;
}

function buildPinOffsets(style, angle, count) {
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const rot = (lx, ly) => [lx * ca - ly * sa, lx * sa + ly * ca];
  const pts = [];
  const sp = 29;

  if (style === 'cross') {
    // Plus / Nordic cross (9 pins)
    const raw = [
      [0, 0],
      [-sp, 0], [sp, 0], [-sp * 2, 0], [sp * 2, 0],
      [0, -sp], [0, sp], [0, -sp * 1.9], [0, sp * 1.9]
    ];
    for (const [lx, ly] of raw) pts.push(rot(lx, ly));
  } else if (style === 'crescent') {
    // Crescent arc + star pin in center-front (8 pins)
    const r = 44;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * 0.65 + (i / 6) * Math.PI * 1.3;
      pts.push(rot(Math.cos(a) * r + 14, Math.sin(a) * r));
    }
    pts.push(rot(-16, 0));
  } else if (style === 'star') {
    // 5-point star + inner pins (8 pins)
    pts.push([0, 0]);
    const r = 44;
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      pts.push(rot(Math.cos(a) * r, Math.sin(a) * r));
    }
    pts.push(rot(-sp * 0.9, -sp * 0.9));
    pts.push(rot(-sp * 0.9, sp * 0.9));
  } else if (style === 'line') {
    // Staggered bowling lane ribbon (7 pins)
    const raw = [
      [-sp * 1.6, 0],
      [-sp * 0.7, -sp * 0.65], [-sp * 0.7, sp * 0.65],
      [sp * 0.25, 0],
      [sp * 1.1, -sp * 0.75], [sp * 1.1, sp * 0.75],
      [sp * 2.0, 0]
    ];
    for (const [lx, ly] of raw) pts.push(rot(lx, ly));
  } else if (style === 'ring') {
    // Ring of 7 + 1 center (8 pins)
    pts.push([0, 0]);
    const r = 38;
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      pts.push(rot(Math.cos(a) * r, Math.sin(a) * r));
    }
  } else {
    // Classic 10-pin or 7-pin bowling rack facing incoming truck
    const rows = count >= 9 ? 4 : 3;
    const dx = sp * 0.92;
    const dy = sp * 0.98;
    for (let row = 0; row < rows; row++) {
      const lx = (row - 1.2) * dx;
      for (let col = 0; col <= row; col++) {
        const ly = (col - row / 2) * dy;
        pts.push(rot(lx, ly));
      }
    }
    if (rows === 3) {
      // Add 1 kingpin behind row 3 for 7-pin rack
      pts.push(rot(2.1 * dx, 0));
    }
  }
  return pts;
}

// Load Natural Earth 50m GeoJSON
console.log('Loading GeoJSON from:', GEO_PATH);
const geo = JSON.parse(fs.readFileSync(GEO_PATH, 'utf8'));

// Build lookup map by ISO_A2_EH (lowercase)
const featureByIso = new Map();
for (const f of geo.features) {
  const props = f.properties;
  const iso2 = (props.ISO_A2_EH || props.ISO_A2 || '').toLowerCase();
  if (iso2 === 'au' && props.ADM0_A3 !== 'AUS') continue;
  if (iso2 && iso2 !== '-99') {
    if (!featureByIso.has(iso2)) featureByIso.set(iso2, []);
    featureByIso.get(iso2).push(f);
  }
}
// Merge N. Cyprus into CY and Somaliland into SO so both have complete recognizable silhouettes
for (const f of geo.features) {
  const n = f.properties.NAME;
  if (n === 'N. Cyprus' && featureByIso.has('cy')) featureByIso.get('cy').push(f);
  if (n === 'Somaliland' && featureByIso.has('so')) featureByIso.get('so').push(f);
}

// Verify 193 unique UN countries
if (RAW_COUNTRIES.length !== 193) {
  throw new Error(`Expected 193 UN countries, got ${RAW_COUNTRIES.length}`);
}
const seenIso = new Set();
for (const c of RAW_COUNTRIES) {
  if (seenIso.has(c[0])) throw new Error(`Duplicate ISO2: ${c[0]}`);
  seenIso.add(c[0]);
}

// Assign tourOrder: curated TOUR_FIRST first, then well-mixed deterministic order across remaining 153
const tourOrderMap = new Map();
TOUR_FIRST.forEach((iso, idx) => tourOrderMap.set(iso, idx + 1));
const remaining = RAW_COUNTRIES
  .filter(c => !tourOrderMap.has(c[0]))
  .sort((a, b) => hashStr(a[0] + '_tour') - hashStr(b[0] + '_tour'));
remaining.forEach((c, idx) => tourOrderMap.set(c[0], TOUR_FIRST.length + idx + 1));

const builtCourses = [];
let minVerts = Infinity, maxVerts = 0;
const biomeCounts = {};
const obstacleCounts = { mountain: 0, sand: 0, ice: 0, boost: 0, gate: 0 };

for (const row of RAW_COUNTRIES) {
  const [iso2, name, capital, capLonRaw, capLat, colors, biome, landlocked, tags, pinStyle, fact] = row;
  const rng = makeRng(hashStr(iso2 + '_course_v1'));
  const feats = featureByIso.get(iso2);
  if (!feats || feats.length === 0) {
    throw new Error(`Missing GeoJSON feature for ${iso2} (${name})`);
  }

  // 1. Extract & unwrap rings
  let rawRings = [];
  for (const f of feats) rawRings.push(...extractRings(f.geometry));
  const shiftNeg = ANTIMERIDIAN.has(iso2);
  if (shiftNeg) rawRings = rawRings.map(r => unwrapRing(r, true));

  // 2. Apply bounding box filter for countries with distant overseas territories
  if (BBOX_FILTERS[iso2]) {
    const [minLon, maxLon, minLat, maxLat] = BBOX_FILTERS[iso2];
    const filtered = rawRings.filter(r => {
      const bb = ringBBox(r);
      return bb.cx >= minLon && bb.cx <= maxLon && bb.cy >= minLat && bb.cy <= maxLat;
    });
    if (filtered.length > 0) rawRings = filtered;
  }

  // Filter out tiny far-away specks relative to the largest landmass
  const ringMeta = rawRings.map(r => ({
    ring: r,
    area: Math.abs(ringArea(r)),
    bb: ringBBox(r)
  })).sort((a, b) => b.area - a.area);

  const main = ringMeta[0];
  const mainDiag = Math.hypot(main.bb.w, main.bb.h) || 0.1;
  let keptRings = ringMeta.filter((m, idx) => {
    if (idx === 0) return true;
    const dist = Math.hypot(m.bb.cx - main.bb.cx, m.bb.cy - main.bb.cy);
    if (tags.includes('island')) {
      return idx < 8 && (m.area >= main.area * 0.015 || dist < mainDiag * 2.5);
    }
    return m.area >= main.area * 0.02 && dist < mainDiag * 1.4;
  }).slice(0, 8).map(m => m.ring);

  if (keptRings.length === 0) keptRings = [main.ring];

  // 3. Project North-Up using local equirectangular centered on kept rings
  let sumLat = 0, sumLon = 0, ptCnt = 0;
  for (const r of keptRings) {
    for (const [lon, lat] of r) { sumLon += lon; sumLat += lat; ptCnt++; }
  }
  const lon0 = sumLon / ptCnt;
  const lat0 = sumLat / ptCnt;
  const cosLat = Math.max(0.22, Math.cos((lat0 * Math.PI) / 180));

  const projectPt = (lon, lat) => {
    const uLon = (shiftNeg && lon < 0) ? lon + 360 : lon;
    return [(uLon - lon0) * cosLat, -(lat - lat0)];
  };

  let projRings = keptRings.map(r => r.map(([lon, lat]) => projectPt(lon, lat)));

  // Compute combined bounding box & fit into [PAD_X..WORLD_W-PAD_X] x [PAD_Y..WORLD_H-PAD_Y]
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const r of projRings) {
    for (const [x, y] of r) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  let spanX = Math.max(1e-5, maxX - minX);
  let spanY = Math.max(1e-5, maxY - minY);
  const availW = WORLD_W - PAD_X * 2;
  const availH = WORLD_H - PAD_Y * 2;
  const scale = Math.min(availW / spanX, availH / spanY);
  const offX = (WORLD_W - spanX * scale) * 0.5 - minX * scale;
  const offY = (WORLD_H - spanY * scale) * 0.5 - minY * scale;

  const toWorld = ([px, py]) => [px * scale + offX, py * scale + offY];
  const worldRings = projRings.map(r => r.map(toWorld));
  const capWorld = toWorld(projectPt(capLonRaw, capLat));

  // Save visual islands (simplified to keep file size small)
  const visualIslands = worldRings.map(r => {
    let simp = rdpClosed(r, 3.0);
    if (simp.length < 5) simp = r;
    if (simp.length > 65) simp = rdpClosed(r, 5.5);
    return simp.map(([x, y]) => [round1(x), round1(y)]);
  });

  // 4. Rasterize onto 250x163 grid
  let grid = new Uint8Array(GW * GH);
  rasterizePolygons(worldRings, grid);

  // Detect authentic island-to-island bridges BEFORE dilation melts narrow straits (like Japan, NZ, Italy, UK, Indonesia!)
  const bridges = [];
  const rawCompInfo = labelComponents(grid);
  if (rawCompInfo.comps.length > 1) {
    const keptComps = rawCompInfo.comps.slice(0, 6);
    const keptIds = new Set(keptComps.map(c => c.id));
    for (let i = 0; i < grid.length; i++) {
      if (rawCompInfo.labels[i] && !keptIds.has(rawCompInfo.labels[i])) grid[i] = 0;
    }
    const connected = [keptComps[0]];
    const pending = keptComps.slice(1);
    while (pending.length > 0) {
      let bestDist2 = Infinity, bestPi = 0, bestA = null, bestB = null;
      for (let pi = 0; pi < pending.length; pi++) {
        const compB = pending[pi];
        const stepB = Math.max(1, Math.floor(compB.boundary.length / 45));
        for (const compA of connected) {
          const stepA = Math.max(1, Math.floor(compA.boundary.length / 45));
          for (let ia = 0; ia < compA.boundary.length; ia += stepA) {
            const a = compA.boundary[ia];
            for (let ib = 0; ib < compB.boundary.length; ib += stepB) {
              const b = compB.boundary[ib];
              const d2 = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
              if (d2 < bestDist2) {
                bestDist2 = d2;
                bestPi = pi;
                bestA = a;
                bestB = b;
              }
            }
          }
        }
      }
      const x1 = bestA[0] * CELL + CELL * 0.5;
      const y1 = bestA[1] * CELL + CELL * 0.5;
      const x2 = bestB[0] * CELL + CELL * 0.5;
      const y2 = bestB[1] * CELL + CELL * 0.5;
      const bridgeW = 68;
      stampCapsule(grid, x1, y1, x2, y2, bridgeW * 0.5);
      if (Math.hypot(x2 - x1, y2 - y1) >= 10) {
        bridges.push([round1(x1), round1(y1), round1(x2), round1(y2), bridgeW]);
      }
      connected.push(pending.splice(bestPi, 1)[0]);
    }
  }

  // Measure initial thickness to handle skinny countries & micro-archipelagos cleanly
  const rawDist = computeDistField(grid);
  let maxRawDist = 0;
  let filledCells = 0;
  for (let i = 0; i < grid.length; i++) {
    if (grid[i]) {
      filledCells++;
      if (rawDist[i] > maxRawDist) maxRawDist = rawDist[i];
    }
  }

  // Ensure every separate island/pixel has minimum playable thickness
  if (maxRawDist < 36 || filledCells < 500) {
    const rNeed = Math.max(4, Math.min(12, Math.ceil((46 - maxRawDist) / CELL)));
    grid = dilateDisk(grid, rNeed);
  } else {
    // Selective thickening: dilate thin corridors/peninsulas so narrow spots like Chile/Croatia/Panama/Israel are always >= 84 units wide
    const thinMask = new Uint8Array(GW * GH);
    let hasThin = false;
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] && rawDist[i] < 42) {
        thinMask[i] = 1;
        hasThin = true;
      }
    }
    if (hasThin) {
      const localMax = new Float32Array(GW * GH);
      const R = 10;
      for (let y = 2; y < GH - 2; y++) {
        for (let x = 2; x < GW - 2; x++) {
          const i = y * GW + x;
          if (!grid[i]) continue;
          let m = rawDist[i];
          if (m >= 44) { localMax[i] = m; continue; }
          for (let dy = -R; dy <= R; dy += 2) {
            const ny = y + dy;
            if (ny < 0 || ny >= GH) continue;
            for (let dx = -R; dx <= R; dx += 2) {
              const nx = x + dx;
              if (nx < 0 || nx >= GW) continue;
              const v = rawDist[ny * GW + nx];
              if (v > m) m = v;
            }
          }
          localMax[i] = m;
        }
      }
      const narrowCore = new Uint8Array(GW * GH);
      for (let i = 0; i < grid.length; i++) {
        if (grid[i] && localMax[i] < 44) narrowCore[i] = 1;
      }
      const paddedNarrow = dilateDisk(narrowCore, 9);
      for (let i = 0; i < grid.length; i++) {
        if (paddedNarrow[i]) grid[i] = 1;
      }
    }
    // Gentle 2-cell uniform padding for smooth bumper corners
    grid = dilateDisk(grid, 2.5);
  }

  // 5. Safety pass: connect any remaining disconnected components
  const { labels, comps } = labelComponents(grid);
  if (comps.length > 1) {
    const keptComps = comps.slice(0, 6);
    const keptIds = new Set(keptComps.map(c => c.id));
    for (let i = 0; i < grid.length; i++) {
      if (labels[i] && !keptIds.has(labels[i])) grid[i] = 0;
    }
    const connected = [keptComps[0]];
    const pending = keptComps.slice(1);
    while (pending.length > 0) {
      let bestDist2 = Infinity, bestPi = 0, bestA = null, bestB = null;
      for (let pi = 0; pi < pending.length; pi++) {
        const compB = pending[pi];
        const stepB = Math.max(1, Math.floor(compB.boundary.length / 45));
        for (const compA of connected) {
          const stepA = Math.max(1, Math.floor(compA.boundary.length / 45));
          for (let ia = 0; ia < compA.boundary.length; ia += stepA) {
            const a = compA.boundary[ia];
            for (let ib = 0; ib < compB.boundary.length; ib += stepB) {
              const b = compB.boundary[ib];
              const d2 = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
              if (d2 < bestDist2) {
                bestDist2 = d2;
                bestPi = pi;
                bestA = a;
                bestB = b;
              }
            }
          }
        }
      }
      const x1 = bestA[0] * CELL + CELL * 0.5;
      const y1 = bestA[1] * CELL + CELL * 0.5;
      const x2 = bestB[0] * CELL + CELL * 0.5;
      const y2 = bestB[1] * CELL + CELL * 0.5;
      const bridgeW = 68;
      stampCapsule(grid, x1, y1, x2, y2, bridgeW * 0.5);
      bridges.push([round1(x1), round1(y1), round1(x2), round1(y2), bridgeW]);
      connected.push(pending.splice(bestPi, 1)[0]);
    }
  }

  // Ensure single connected blob, fill interior lakes/holes, and smooth jagged edges
  fillInteriorHoles(grid);
  grid = smoothGrid(grid, 2);
  fillInteriorHoles(grid);

  // If smoothing split a tiny corner, keep largest component
  const afterSmooth = labelComponents(grid);
  if (afterSmooth.comps.length > 1) {
    const mainId = afterSmooth.comps[0].id;
    for (let i = 0; i < grid.length; i++) {
      if (afterSmooth.labels[i] !== mainId) grid[i] = 0;
    }
  }

  // 6. Extract single outer contour via Marching Squares + smooth + RDP
  let contour = marchingSquaresOuter(grid);
  if (contour.length < 16) {
    throw new Error(`Contour extraction failed for ${iso2} (${name}), len=${contour.length}`);
  }
  contour = chaikinClosed(contour);

  let wall = rdpClosed(contour, 3.6);
  let eps = 3.6;
  while (wall.length > 96 && eps < 14) {
    eps += 1.0;
    wall = rdpClosed(contour, eps);
  }
  while (wall.length < 20 && eps > 0.8) {
    eps *= 0.6;
    wall = rdpClosed(contour, eps);
  }
  // Ensure zero self-intersection
  let fixTries = 0;
  while (hasSelfIntersection(wall) && fixTries < 10) {
    fixTries++;
    eps += 1.2;
    wall = rdpClosed(contour, eps);
  }
  if (ringArea(wall) < 0) wall.reverse();
  wall = wall.map(([x, y]) => [round1(x), round1(y)]);

  // Re-rasterize exact final wall for exact interior BFS & clearance
  const finalGrid = new Uint8Array(GW * GH);
  rasterizePolygons([wall], finalGrid);
  const distField = computeDistField(finalGrid);

  // Build walkable grid (clearance >= 26 world units)
  const buildWalkable = (minClear) => {
    const w = new Uint8Array(GW * GH);
    for (let i = 0; i < finalGrid.length; i++) {
      if (finalGrid[i] && distField[i] >= minClear) w[i] = 1;
    }
    return w;
  };

  let walkClear = 28;
  let walkable = buildWalkable(walkClear);
  let walkComps = labelComponents(walkable);
  while ((walkComps.comps.length === 0 || walkComps.comps[0].count < 80) && walkClear > 16) {
    walkClear -= 2;
    walkable = buildWalkable(walkClear);
    walkComps = labelComponents(walkable);
  }
  // Restrict walkable to its largest connected component
  const mainWalkId = walkComps.comps[0].id;
  let seedIdx = -1;
  for (let i = 0; i < walkable.length; i++) {
    if (walkComps.labels[i] !== mainWalkId) walkable[i] = 0;
    else if (seedIdx === -1) seedIdx = i;
  }

  // 7. Double-sweep BFS geodesic diameter for natural Tee -> Pin Zone axis
  const bfs1 = bfsFrom(walkable, seedIdx);
  const endA = bfs1.farthest;
  const bfs2 = bfsFrom(walkable, endA);
  const endB = bfs2.farthest;

  // Trace full BFS path from endA to endB
  const rawPathCells = [];
  let cur = endB;
  while (cur !== -1) {
    rawPathCells.push(cur);
    cur = bfs2.parent[cur];
  }
  rawPathCells.reverse(); // endA -> endB

  // Pick tee slightly inset (~8% along path) and pinCenter (~90% along path) so both have roomy wall clearance!
  const pickRoomyIndex = (targetIdx, searchSpan) => {
    let best = rawPathCells[targetIdx];
    let bestScore = -Infinity;
    const lo = Math.max(0, targetIdx - searchSpan);
    const hi = Math.min(rawPathCells.length - 1, targetIdx + searchSpan);
    for (let i = lo; i <= hi; i++) {
      const idx = rawPathCells[i];
      const d = distField[idx];
      const pen = Math.abs(i - targetIdx) * 0.6;
      const sc = Math.min(d, 58) - pen;
      if (sc > bestScore) { bestScore = sc; best = idx; }
    }
    return best;
  };

  const span = Math.max(4, Math.floor(rawPathCells.length * 0.14));
  let idxStart = pickRoomyIndex(Math.min(rawPathCells.length - 1, Math.floor(rawPathCells.length * 0.08)), span);
  let idxEnd = pickRoomyIndex(Math.max(0, Math.floor(rawPathCells.length * 0.90)), span);

  // Prefer tee near bottom/left and pins near top/right for comfy tablet upward aiming!
  const cellToWorld = (idx) => [(idx % GW) * CELL + CELL * 0.5, ((idx / GW) | 0) * CELL + CELL * 0.5];
  let ptStart = cellToWorld(idxStart);
  let ptEnd = cellToWorld(idxEnd);
  if (ptStart[1] < ptEnd[1] - 40 || (Math.abs(ptStart[1] - ptEnd[1]) <= 40 && ptStart[0] > ptEnd[0])) {
    [idxStart, idxEnd] = [idxEnd, idxStart];
    [ptStart, ptEnd] = [ptEnd, ptStart];
    rawPathCells.reverse();
  }

  // Nudge tee & pinCenter slightly toward even better clearance locally
  const refineSpot = (pt, minReq) => {
    let bx = pt[0], by = pt[1], bd = distToPoly(bx, by, wall);
    if (bd >= minReq) return [bx, by];
    for (let r = 8; r <= 48; r += 8) {
      for (let a = 0; a < 16; a++) {
        const ang = (a * Math.PI * 2) / 16;
        const nx = pt[0] + Math.cos(ang) * r;
        const ny = pt[1] + Math.sin(ang) * r;
        if (!pointInPoly(nx, ny, wall)) continue;
        const d = distToPoly(nx, ny, wall);
        if (d > bd) { bd = d; bx = nx; by = ny; }
      }
      if (bd >= minReq) break;
    }
    return [bx, by];
  };

  const tee = refineSpot(ptStart, 36).map(round1);
  const pinCenter = refineSpot(ptEnd, 36).map(round1);

  // Compute clean interior BFS path from tee cell to pinCenter cell (for assist waypoints & obstacles)
  const worldToCell = (x, y) => {
    const gx = Math.max(1, Math.min(GW - 2, Math.floor(x / CELL)));
    const gy = Math.max(1, Math.min(GH - 2, Math.floor(y / CELL)));
    return gy * GW + gx;
  };
  const nearestWalkable = (x, y) => {
    const c0 = worldToCell(x, y);
    if (walkable[c0]) return c0;
    let best = seedIdx, bestD = Infinity;
    for (let i = 0; i < walkable.length; i++) {
      if (!walkable[i]) continue;
      const [wx, wy] = cellToWorld(i);
      const d = (wx - x) ** 2 + (wy - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  };

  const teeCell = nearestWalkable(tee[0], tee[1]);
  const pinCell = nearestWalkable(pinCenter[0], pinCenter[1]);
  const bfsPath = bfsFrom(walkable, teeCell);
  const pathPts = [];
  let pc = pinCell;
  while (pc !== -1) {
    pathPts.push(cellToWorld(pc));
    pc = bfsPath.parent[pc];
  }
  pathPts.reverse();

  // Sample 8..11 evenly spaced interior waypoints along pathPts
  const wpCount = Math.min(11, Math.max(6, Math.round(pathPts.length / 18)));
  const waypoints = [];
  for (let i = 0; i < wpCount; i++) {
    const idx = Math.min(pathPts.length - 1, Math.round((i / (wpCount - 1)) * (pathPts.length - 1)));
    waypoints.push([round1(pathPts[idx][0]), round1(pathPts[idx][1])]);
  }

  // Approach angle into pinCenter
  const prevWp = waypoints[Math.max(0, waypoints.length - 2)];
  const approachAngle = Math.atan2(pinCenter[1] - prevWp[1], pinCenter[0] - prevWp[0]);

  // 8. Place 7..10 Bowling Pins in Geography/Flag-Inspired Formations
  const targetPinCount = (pinStyle === 'rack' && distField[pinCell] >= 52) ? 10 : (pinStyle === 'line' ? 7 : 8);
  const desiredOffsets = buildPinOffsets(pinStyle, approachAngle, targetPinCount);
  const pins = []; // [x, y, isCapital]

  const isPinValid = (x, y, existing, minWall = 23, minSep = 24) => {
    if (!pointInPoly(x, y, wall)) return false;
    if (distToPoly(x, y, wall) < minWall) return false;
    if (Math.hypot(x - tee[0], y - tee[1]) < 115) return false;
    for (const p of existing) {
      if (Math.hypot(x - p[0], y - p[1]) < minSep) return false;
    }
    return true;
  };

  for (const [ox, oy] of desiredOffsets) {
    const px = pinCenter[0] + ox;
    const py = pinCenter[1] + oy;
    if (isPinValid(px, py, pins)) {
      pins.push([round1(px), round1(py), 0]);
    }
  }

  // If narrow corridor rejected some formation pins, fill cleanly from nearby interior points around pinCenter & back along path
  if (pins.length < 6) {
    const bfsPin = bfsFrom(walkable, pinCell);
    const cands = [];
    for (let i = 0; i < walkable.length; i++) {
      if (bfsPin.dist[i] >= 0 && bfsPin.dist[i] <= 48) {
        const [wx, wy] = cellToWorld(i);
        cands.push({ x: wx, y: wy, d: bfsPin.dist[i] });
      }
    }
    cands.sort((a, b) => a.d - b.d);
    for (const c of cands) {
      if (pins.length >= 7) break;
      if (isPinValid(c.x, c.y, pins, 22, 25)) {
        pins.push([round1(c.x), round1(c.y), 0]);
      }
    }
  }
  // Last-resort relaxed spacing if micro-pinched
  if (pins.length < 6) {
    for (let i = pathPts.length - 1; i >= 0 && pins.length < 6; i -= 3) {
      const [wx, wy] = pathPts[i];
      if (isPinValid(wx, wy, pins, 20, 22)) {
        pins.push([round1(wx), round1(wy), 0]);
      }
    }
  }

  // Assign the Golden Capital Pin!
  // If real projected capital is inside polygon, safe clearance >= 23, and >= 135 from tee, place/promote capital pin there!
  let capAssigned = false;
  if (pointInPoly(capWorld[0], capWorld[1], wall) && distToPoly(capWorld[0], capWorld[1], wall) >= 23 && Math.hypot(capWorld[0] - tee[0], capWorld[1] - tee[1]) >= 135) {
    // Check if close to an existing pin
    let bestPi = -1, bestD = Infinity;
    for (let i = 0; i < pins.length; i++) {
      const d = Math.hypot(pins[i][0] - capWorld[0], pins[i][1] - capWorld[1]);
      if (d < bestD) { bestD = d; bestPi = i; }
    }
    if (bestD < 70 && bestPi >= 0) {
      pins[bestPi][2] = 1;
      capAssigned = true;
    } else if (pins.length < 10 && isPinValid(capWorld[0], capWorld[1], pins, 23, 25)) {
      pins.push([round1(capWorld[0]), round1(capWorld[1]), 1]);
      capAssigned = true;
    }
  }
  if (!capAssigned && pins.length > 0) {
    // Promote the pin closest to real projected capital!
    let bestPi = 0, bestD = Infinity;
    for (let i = 0; i < pins.length; i++) {
      const d = Math.hypot(pins[i][0] - capWorld[0], pins[i][1] - capWorld[1]);
      if (d < bestD) { bestD = d; bestPi = i; }
    }
    pins[bestPi][2] = 1;
  }

  // 9. Place 1..4 Geography-Matched Obstacles (never blocking the BFS path!)
  const obstacles = [];
  const pathLenWorld = pathPts.length * CELL;

  const verifyClearWithObstacles = (testObs) => {
    const tempWalk = new Uint8Array(walkable);
    for (const o of testObs) {
      if (o.type === 'mountain') {
        const blockR = o.r + 18;
        const minGx = Math.max(1, Math.floor((o.x - blockR) / CELL));
        const maxGx = Math.min(GW - 2, Math.ceil((o.x + blockR) / CELL));
        const minGy = Math.max(1, Math.floor((o.y - blockR) / CELL));
        const maxGy = Math.min(GH - 2, Math.ceil((o.y + blockR) / CELL));
        for (let gy = minGy; gy <= maxGy; gy++) {
          const wy = gy * CELL + CELL * 0.5;
          for (let gx = minGx; gx <= maxGx; gx++) {
            const wx = gx * CELL + CELL * 0.5;
            if ((wx - o.x) ** 2 + (wy - o.y) ** 2 <= blockR * blockR) {
              tempWalk[gy * GW + gx] = 0;
            }
          }
        }
      }
    }
    if (!tempWalk[teeCell]) return false;
    const chk = bfsFrom(tempWalk, teeCell);
    for (const p of pins) {
      const c = nearestWalkable(p[0], p[1]);
      if (chk.dist[c] === -1) return false;
    }
    return true;
  };

  const spotSafeForObs = (x, y, rad) => {
    if (!pointInPoly(x, y, wall)) return false;
    if (distToPoly(x, y, wall) < rad + 12) return false;
    if (Math.hypot(x - tee[0], y - tee[1]) < rad + 56) return false;
    for (const p of pins) {
      if (Math.hypot(x - p[0], y - p[1]) < rad + 38) return false;
    }
    for (const o of obstacles) {
      const or = o.r || Math.max(o.rx || 26, o.ry || 26);
      if (Math.hypot(x - o.x, y - o.y) < rad + or + 26) return false;
    }
    return true;
  };

  const samplePathAt = (t) => {
    const idx = Math.max(1, Math.min(pathPts.length - 2, Math.floor(t * (pathPts.length - 1))));
    const prev = pathPts[Math.max(0, idx - 3)];
    const next = pathPts[Math.min(pathPts.length - 1, idx + 3)];
    const ang = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
    return { x: pathPts[idx][0], y: pathPts[idx][1], ang };
  };

  // Boost pad (placed along path on ~68% of courses, or iconic/long/bridge courses!)
  if (pathLenWorld > 220 && (bridges.length > 0 || rng() < 0.68 || ['eg', 'br', 'jp', 'de', 'cl', 'it', 'us', 'au', 'ca', 'il', 'is', 'fr', 'gb', 'nz', 'id'].includes(iso2))) {
    for (const tb of [0.28, 0.34, 0.22, 0.40]) {
      const s = samplePathAt(tb);
      if (spotSafeForObs(s.x, s.y, 20)) {
        obstacles.push({
          type: 'boost',
          x: round1(s.x),
          y: round1(s.y),
          w: 58,
          h: 28,
          ang: round1(s.ang)
        });
        obstacleCounts.boost++;
        break;
      }
    }
  }

  // Gentle Moving Minigolf Gate / Windmill on ~30 select iconic courses (only when corridor is roomy!)
  if (GATE_COUNTRIES.has(iso2) && pathLenWorld > 250) {
    for (const tg of [0.52, 0.44, 0.60]) {
      const s = samplePathAt(tg);
      const cellClear = distField[worldToCell(s.x, s.y)];
      if (cellClear >= 46 && spotSafeForObs(s.x, s.y, 24)) {
        const perp = s.ang + Math.PI * 0.5;
        obstacles.push({
          type: 'gate',
          x: round1(s.x),
          y: round1(s.y),
          ang: round1(perp),
          len: 36,
          amp: Math.max(14, Math.min(30, Math.round(cellClear - 26))),
          speed: 1.35 + round1(rng() * 0.4),
          phase: round1(rng() * Math.PI * 2),
          isWindmill: iso2 === 'nl'
        });
        obstacleCounts.gate++;
        break;
      }
    }
  }

  // Biome terrain hazard (Sand / Ice)
  if (biome === 'desert' || biome === 'savanna' || tags.includes('desert')) {
    let placed = false;
    for (const ts of [0.56, 0.44, 0.66]) {
      if (placed) break;
      const s = samplePathAt(ts);
      const nx = -Math.sin(s.ang), ny = Math.cos(s.ang);
      for (const off of [20, -20, 0]) {
        const sx = s.x + nx * off, sy = s.y + ny * off;
        if (spotSafeForObs(sx, sy, 22)) {
          obstacles.push({ type: 'sand', x: round1(sx), y: round1(sy), rx: 36, ry: 24, ang: round1(s.ang) });
          obstacleCounts.sand++;
          placed = true;
          break;
        }
      }
    }
  } else if (biome === 'ice' || tags.includes('ice')) {
    for (const ti of [0.50, 0.40, 0.62]) {
      const s = samplePathAt(ti);
      if (spotSafeForObs(s.x, s.y, 22)) {
        obstacles.push({ type: 'ice', x: round1(s.x), y: round1(s.y), rx: 44, ry: 28, ang: round1(s.ang) });
        obstacleCounts.ice++;
        break;
      }
    }
  }

  // Mountain bumpers (1 or 2 for mountain/alpine countries, or bumper post on wide countries)
  const wantMountains = (biome === 'alpine' || tags.includes('mountain')) ? 2 : (distField[worldToCell(waypoints[Math.floor(waypoints.length / 2)][0], waypoints[Math.floor(waypoints.length / 2)][1])] > 62 ? 1 : 0);
  for (let m = 0; m < wantMountains; m++) {
    const tList = m === 0 ? [0.46, 0.38, 0.58] : [0.66, 0.34, 0.54];
    let placed = false;
    for (const t of tList) {
      if (placed) break;
      const s = samplePathAt(t);
      const nx = -Math.sin(s.ang), ny = Math.cos(s.ang);
      const r = 18 + Math.round(rng() * 5);
      for (const off of [32, -32, 46, -46, 20, -20, 0]) {
        const mx = s.x + nx * off;
        const my = s.y + ny * off;
        if (!spotSafeForObs(mx, my, r)) continue;
        const cand = { type: 'mountain', x: round1(mx), y: round1(my), r };
        if (verifyClearWithObstacles([...obstacles, cand])) {
          obstacles.push(cand);
          obstacleCounts.mountain++;
          placed = true;
          break;
        }
      }
    }
  }

  // Par calculation (2 for open/direct, 3 for long/curved/multi-island/obstacle-rich)
  const directDist = Math.hypot(pinCenter[0] - tee[0], pinCenter[1] - tee[1]);
  const curviness = pathLenWorld / Math.max(1, directDist);
  const par = (bridges.length > 0 || curviness > 1.22 || pathLenWorld > 500 || obstacles.length >= 3) ? 3 : 2;

  // --- STRICT ASSERTIONS ---
  if (wall.length < 16) throw new Error(`${iso2}: wall too few vertices (${wall.length})`);
  if (Math.abs(ringArea(wall)) < 2000) throw new Error(`${iso2}: wall area too small`);
  if (hasSelfIntersection(wall)) throw new Error(`${iso2}: wall self-intersects!`);
  if (!pointInPoly(tee[0], tee[1], wall) || distToPoly(tee[0], tee[1], wall) < 28) {
    throw new Error(`${iso2}: tee invalid clearance=${distToPoly(tee[0], tee[1], wall)}`);
  }
  if (pins.length < 6 || pins.length > 10) {
    throw new Error(`${iso2}: pin count out of range (${pins.length})`);
  }
  let capCount = 0;
  for (let i = 0; i < pins.length; i++) {
    const p = pins[i];
    if (!pointInPoly(p[0], p[1], wall) || distToPoly(p[0], p[1], wall) < 19) {
      throw new Error(`${iso2}: pin ${i} invalid clearance=${distToPoly(p[0], p[1], wall)}`);
    }
    if (p[2]) capCount++;
    for (let j = i + 1; j < pins.length; j++) {
      const d = Math.hypot(p[0] - pins[j][0], p[1] - pins[j][1]);
      if (d < 20) throw new Error(`${iso2}: pins ${i},${j} overlap (${d.toFixed(1)})`);
    }
  }
  if (capCount !== 1) throw new Error(`${iso2}: expected 1 capital pin, got ${capCount}`);
  if (!verifyClearWithObstacles(obstacles)) throw new Error(`${iso2}: BFS path blocked!`);

  minVerts = Math.min(minVerts, wall.length);
  maxVerts = Math.max(maxVerts, wall.length);
  biomeCounts[biome] = (biomeCounts[biome] || 0) + 1;

  builtCourses.push({
    id: tourOrderMap.get(iso2),
    iso2,
    name,
    capital,
    colors,
    biome,
    landlocked,
    tags,
    fact,
    par,
    wall,
    islands: visualIslands,
    bridges,
    tee,
    pins,
    obstacles,
    path: waypoints
  });
}

// Sort by tour order (1..193)
builtCourses.sort((a, b) => a.id - b.id);

// Verify tour IDs 1..193 contiguous
for (let i = 0; i < 193; i++) {
  if (builtCourses[i].id !== i + 1) throw new Error(`Tour ID mismatch at ${i}: got ${builtCourses[i].id}`);
}

const jsOutput = `// Auto-generated by build_data.mjs — ALL 193 UN Member States\n` +
  `// Do not edit by hand.\n` +
  `(function(root) {\n` +
  `  const GEO_COUNTRIES = ${JSON.stringify(builtCourses)};\n` +
  `  if (typeof module !== 'undefined' && module.exports) module.exports = GEO_COUNTRIES;\n` +
  `  if (typeof root !== 'undefined') root.GEO_COUNTRIES = GEO_COUNTRIES;\n` +
  `})(typeof globalThis !== 'undefined' ? globalThis : window);\n`;

fs.writeFileSync(OUT_PATH, jsOutput, 'utf8');
const sizeKB = (Buffer.byteLength(jsOutput, 'utf8') / 1024).toFixed(1);
console.log(`SUCCESS! Built ${builtCourses.length} UN country courses -> ${OUT_PATH} (${sizeKB} KB)`);
console.log(`Vertices min=${minVerts}, max=${maxVerts}`);
console.log(`Biomes:`, biomeCounts);
console.log(`Obstacles:`, obstacleCounts);
console.log(`First 10 Tour:`, builtCourses.slice(0, 10).map(c => `${c.id}.${c.name}(pins=${c.pins.length},bridges=${c.bridges.length},obs=${c.obstacles.length},par=${c.par})`).join(', '));
