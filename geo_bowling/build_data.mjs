import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { RAW_COUNTRIES, TOUR_FIRST } from './metadata.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GEO_PATH = process.env.GEO_PATH ||
  'C:/Users/boazh/.gemini/antigravity/brain/a894fef1-1e0b-4425-826a-b76fbaf19522/scratch/ne_10m_countries.geojson';
const OUT_PATH = path.join(__dirname, 'countries-data.js');

const WORLD_W = 1000;
const WORLD_H = 650;
const PAD_X = 52;
const PAD_Y = 50;
const CELL = 2;
const GW = Math.ceil(WORLD_W / CELL); // 500
const GH = Math.ceil(WORLD_H / CELL); // 325
const DEG = Math.PI / 180;

// Intercontinental-only regional bounding boxes [minLon, maxLon, minLat, maxLat]
// Removes distant overseas territories so every country fills the screen at its exact familiar silhouette
const BBOX_FILTERS = {
  fr: [-5.8, 10.0, 41.2, 51.5],     // Metropolitan France + Corsica
  us: [-125.5, -66.5, 24.2, 49.6],  // Contiguous 48 states
  nl: [3.2, 7.4, 50.6, 53.7],       // European Netherlands + Wadden islands
  dk: [7.8, 15.4, 54.4, 57.9],      // Denmark proper + Bornholm
  no: [4.2, 31.5, 57.8, 71.3],      // Mainland Norway + Lofoten/coastal islands
  es: [-9.6, 4.6, 35.8, 44.0],      // Iberian Spain + Balearics
  pt: [-9.7, -6.1, 36.8, 42.3],     // Mainland Portugal
  gb: [-8.7, 2.0, 49.8, 61.0],      // Great Britain + NI + Hebrides/Orkney/Shetland
  it: [6.5, 18.8, 36.5, 47.2],      // Mainland Italy + Sicily + Sardinia + Elba
  gr: [19.2, 29.8, 34.7, 41.8],     // Mainland Greece + Crete + Aegean + Dodecanese
  au: [112.5, 154.2, -44.0, -10.0], // Mainland Australia + Tasmania + coastal islands
  nz: [166.0, 179.0, -47.5, -34.0], // North + South + Stewart Island
  cl: [-76.0, -66.2, -56.2, -17.3], // Mainland Chile + Chiloé + Tierra del Fuego
  ec: [-81.3, -75.0, -5.2, 1.6],    // Mainland Ecuador
  za: [16.2, 33.2, -35.0, -22.0],   // Mainland South Africa (with Lesotho hole)
  br: [-74.5, -34.5, -34.0, 5.5],   // Mainland Brazil + Marajó (drops tiny Atlantic rocks)
  co: [-79.5, -66.5, -4.5, 12.7],   // Mainland Colombia (drops distant San Andrés speck)
  mx: [-117.6, -86.5, 14.3, 33.0],  // Mainland Mexico + Baja + Cozumel
  mu: [57.2, 57.9, -20.6, -19.9],   // Mauritius main island
  sc: [55.1, 56.1, -4.9, -4.2],     // Seychelles Inner Islands (Mahé, Praslin, La Digue)
  ki: [172.5, 177.2, -3.0, 3.5],    // Kiribati Gilbert Islands main chain
  fm: [137.0, 163.5, 1.0, 10.5],    // Micronesia main islands
  mh: [165.0, 172.5, 4.5, 12.2],    // Marshall Islands main clusters
  fj: [176.8, 180.5, -19.2, -15.8], // Viti Levu + Vanua Levu + main Fiji islands
  ye: [41.5, 54.8, 12.0, 19.2],     // Mainland Yemen + Socotra
  jp: [122.8, 146.2, 24.0, 45.8]    // Kyushu, Shikoku, Honshu, Hokkaido + Ryukyu
};

// Multi-island nations where gameplay naturally hops across main island chains
const ARCHIPELAGO_BRIDGE = new Set([
  'jp', 'id', 'ph', 'nz', 'gb', 'dk', 'gr', 'bs', 'mv', 'cv', 'km', 'sc',
  'fj', 'sb', 'vu', 'ws', 'to', 'tv', 'ki', 'mh', 'fm', 'pw', 'ag', 'kn',
  'vc', 'tt', 'mt', 'my', 'pg', 'gq', 'cu', 'it', 'au'
]);

const WIDE_ATOLL_ARCHIPELAGO = new Set([
  'mv', 'tv', 'ki', 'mh', 'fm', 'bs', 'cv', 'sc', 'fj', 'sb', 'vu', 'km',
  'ag', 'kn', 'vc', 'to', 'ws', 'pw', 'id', 'ph', 'my', 'gq'
]);

const GATE_COUNTRIES = new Set([
  'nl', 'pa', 'eg', 'fr', 'de', 'gb', 'es', 'us', 'cn', 'in', 'tr', 'mx',
  'ar', 'ca', 'kr', 'pl', 'ua', 'ro', 'th', 'vn', 'za', 'ke', 'ng', 'ma',
  'dz', 'sa', 'ir', 'kz', 'co', 've', 'pe', 'cu', 'se', 'fi', 'at', 'be'
]);

const ANTIMERIDIAN = new Set(['ru', 'fj', 'ki', 'nz', 'ws', 'to', 'tv', 'fm', 'mh']);

// Keep ONLY canonical sovereign ADM0_A3 where ISO_A2_EH has overseas territory duplicates
const CANONICAL_ADM0 = {
  au: new Set(['AUS']),
  br: new Set(['BRA']),
  fr: new Set(['FRA']),
  kz: new Set(['KAZ', 'KAB']) // Merge Baikonur into Kazakhstan
};

// Merge split de-facto territories into their UN country silhouette so there are no cutout notches
const MERGE_BY_ADM0 = {
  CYN: 'cy', // N. Cyprus
  CNM: 'cy', // Cyprus UN Buffer Zone
  ESB: 'cy', // Dhekelia
  WSB: 'cy', // Akrotiri
  SOL: 'so', // Somaliland
  USG: 'cu'  // Guantanamo Bay
};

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

// Extract polygons as { outer: ring, holes: [ring, ...] }
function extractPolysWithHoles(geom) {
  const polys = [];
  if (!geom) return polys;
  if (geom.type === 'Polygon') {
    if (geom.coordinates[0] && geom.coordinates[0].length >= 3) {
      polys.push({ outer: geom.coordinates[0], holes: geom.coordinates.slice(1).filter(h => h.length >= 3) });
    }
  } else if (geom.type === 'MultiPolygon') {
    for (const poly of geom.coordinates) {
      if (poly[0] && poly[0].length >= 3) {
        polys.push({ outer: poly[0], holes: poly.slice(1).filter(h => h.length >= 3) });
      }
    }
  }
  return polys;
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
  // Drop duplicate closing point if present
  let clean = pts;
  if (clean.length > 2 && Math.hypot(clean[0][0] - clean[clean.length - 1][0], clean[0][1] - clean[clean.length - 1][1]) < 1e-6) {
    clean = clean.slice(0, -1);
  }
  if (clean.length <= 4) return clean;
  let bestD = -1, i1 = 0, i2 = Math.floor(clean.length / 2);
  const step = Math.max(1, Math.floor(clean.length / 48));
  for (let i = 0; i < clean.length; i += step) {
    for (let j = i + 1; j < clean.length; j += step) {
      const d = (clean[i][0] - clean[j][0]) ** 2 + (clean[i][1] - clean[j][1]) ** 2;
      if (d > bestD) { bestD = d; i1 = i; i2 = j; }
    }
  }
  const part1 = clean.slice(i1, i2 + 1);
  const part2 = clean.slice(i2).concat(clean.slice(0, i1 + 1));
  const r1 = rdpOpen(part1, eps);
  const r2 = rdpOpen(part2, eps);
  return r1.slice(0, -1).concat(r2.slice(0, -1));
}

function rasterizePolygons(polys, grid, val = 1) {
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
          grid[gy * GW + gx] = val;
        }
      }
    }
    if (val === 1) {
      for (let i = 0; i < n; i++) {
        const a = poly[i], b = poly[(i + 1) % n];
        const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL * 0.6)));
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

// Chamfer distance transform: distance in world units from every cell with grid[i]===targetVal to nearest !==targetVal
function computeDistField(grid, insideVal = 1) {
  const dist = new Float32Array(GW * GH);
  const INF = 1e6;
  for (let i = 0; i < grid.length; i++) dist[i] = (grid[i] === insideVal) ? INF : 0;
  for (let y = 1; y < GH - 1; y++) {
    for (let x = 1; x < GW - 1; x++) {
      const i = y * GW + x;
      if (dist[i] === 0) continue;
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
      if (dist[i] === 0) continue;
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

// Fast O(N) circular dilation by `radiusWorld` using Chamfer distance from 1-pixels
function dilateFast(src, radiusWorld) {
  if (radiusWorld <= 0) return new Uint8Array(src);
  const distToLand = computeDistField(src, 0);
  const dst = new Uint8Array(src.length);
  for (let y = 2; y < GH - 2; y++) {
    for (let x = 2; x < GW - 2; x++) {
      const i = y * GW + x;
      if (distToLand[i] <= radiusWorld) dst[i] = 1;
    }
  }
  return dst;
}

function fillInteriorHoles(grid, maxHoleCells = Infinity) {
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
  if (maxHoleCells === Infinity) {
    for (let i = 0; i < grid.length; i++) {
      if (!grid[i] && !vis[i]) grid[i] = 1;
    }
    return;
  }
  // Fill only holes smaller than maxHoleCells (preserves large enclaves like Lesotho)
  const holeVis = new Uint8Array(GW * GH);
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] || vis[i] || holeVis[i]) continue;
    let h = 0, t = 0;
    holeVis[i] = 1;
    q[t++] = i;
    while (h < t) {
      const idx = q[h++];
      const x = idx % GW, y = (idx / GW) | 0;
      const nbs = [idx - 1, idx + 1, idx - GW, idx + GW];
      for (const nb of nbs) {
        if (nb >= 0 && nb < grid.length && !grid[nb] && !vis[nb] && !holeVis[nb]) {
          holeVis[nb] = 1;
          q[t++] = nb;
        }
      }
    }
    if (t <= maxHoleCells) {
      for (let k = 0; k < t; k++) grid[q[k]] = 1;
    }
  }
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

function marchingSquaresOuter(grid) {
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
      while (guard++ < 250000) {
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

function buildPinOffsets(style, angle, count, sp) {
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const rot = (lx, ly) => [lx * ca - ly * sa, lx * sa + ly * ca];
  const pts = [];

  if (style === 'cross') {
    const raw = [
      [0, 0],
      [-sp, 0], [sp, 0], [-sp * 2, 0], [sp * 2, 0],
      [0, -sp], [0, sp], [0, -sp * 1.9], [0, sp * 1.9]
    ];
    for (const [lx, ly] of raw) pts.push(rot(lx, ly));
  } else if (style === 'crescent') {
    const r = sp * 1.55;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * 0.65 + (i / 6) * Math.PI * 1.3;
      pts.push(rot(Math.cos(a) * r + sp * 0.45, Math.sin(a) * r));
    }
    pts.push(rot(-sp * 0.55, 0));
  } else if (style === 'star') {
    pts.push([0, 0]);
    const r = sp * 1.5;
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      pts.push(rot(Math.cos(a) * r, Math.sin(a) * r));
    }
    pts.push(rot(-sp * 0.85, -sp * 0.85));
    pts.push(rot(-sp * 0.85, sp * 0.85));
  } else if (style === 'line') {
    const raw = [
      [-sp * 1.6, 0],
      [-sp * 0.7, -sp * 0.65], [-sp * 0.7, sp * 0.65],
      [sp * 0.25, 0],
      [sp * 1.1, -sp * 0.72], [sp * 1.1, sp * 0.72],
      [sp * 2.0, 0]
    ];
    for (const [lx, ly] of raw) pts.push(rot(lx, ly));
  } else if (style === 'ring') {
    pts.push([0, 0]);
    const r = sp * 1.32;
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      pts.push(rot(Math.cos(a) * r, Math.sin(a) * r));
    }
  } else {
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
    if (rows === 3) pts.push(rot(2.1 * dx, 0));
  }
  return pts;
}

// --- Load Natural Earth 10m GeoJSON ---
console.log('Loading Natural Earth 10m GeoJSON from:', GEO_PATH);
const geo = JSON.parse(fs.readFileSync(GEO_PATH, 'utf8'));

const featureByIso = new Map();
for (const f of geo.features) {
  const props = f.properties;
  const adm = props.ADM0_A3;
  let iso2 = (props.ISO_A2_EH || props.ISO_A2 || '').toLowerCase();
  if (MERGE_BY_ADM0[adm]) {
    iso2 = MERGE_BY_ADM0[adm];
  } else if (CANONICAL_ADM0[iso2] && !CANONICAL_ADM0[iso2].has(adm)) {
    continue;
  }
  if (iso2 && iso2 !== '-99') {
    if (!featureByIso.has(iso2)) featureByIso.set(iso2, []);
    featureByIso.get(iso2).push(f);
  }
}

if (RAW_COUNTRIES.length !== 193) throw new Error(`Expected 193 UN countries, got ${RAW_COUNTRIES.length}`);
const seenIso = new Set();
for (const c of RAW_COUNTRIES) {
  if (seenIso.has(c[0])) throw new Error(`Duplicate ISO2: ${c[0]}`);
  seenIso.add(c[0]);
}

const tourOrderMap = new Map();
TOUR_FIRST.forEach((iso, idx) => tourOrderMap.set(iso, idx + 1));
const remaining = RAW_COUNTRIES
  .filter(c => !tourOrderMap.has(c[0]))
  .sort((a, b) => hashStr(a[0] + '_tour') - hashStr(b[0] + '_tour'));
remaining.forEach((c, idx) => tourOrderMap.set(c[0], TOUR_FIRST.length + idx + 1));

const builtCourses = [];
let zeroPadCount = 0;
let totalVisVerts = 0;
let maxPadUsed = 0;
const obstacleCounts = { mountain: 0, sand: 0, ice: 0, boost: 0, gate: 0 };

for (const row of RAW_COUNTRIES) {
  const [iso2, name, capital, capLonRaw, capLat, colors, biome, landlocked, tags, pinStyle, fact] = row;
  const rng = makeRng(hashStr(iso2 + '_exact_v2'));
  const feats = featureByIso.get(iso2);
  if (!feats || feats.length === 0) throw new Error(`Missing 10m GeoJSON feature for ${iso2} (${name})`);

  // 1. Extract outer rings + interior holes, unwrap antimeridian
  let rawPolys = [];
  for (const f of feats) rawPolys.push(...extractPolysWithHoles(f.geometry));
  const shiftNeg = ANTIMERIDIAN.has(iso2);
  if (shiftNeg) {
    rawPolys = rawPolys.map(p => ({
      outer: unwrapRing(p.outer, true),
      holes: p.holes.map(h => unwrapRing(h, true))
    }));
  }

  // 2. Apply intercontinental-only BBOX filter
  if (BBOX_FILTERS[iso2]) {
    const [minLon, maxLon, minLat, maxLat] = BBOX_FILTERS[iso2];
    const filtered = rawPolys.filter(p => {
      const bb = ringBBox(p.outer);
      return bb.cx >= minLon && bb.cx <= maxLon && bb.cy >= minLat && bb.cy <= maxLat;
    });
    if (filtered.length > 0) rawPolys = filtered;
  }

  // Sort polygons by area descending; keep ALL real coastal/archipelago islands (up to 45 rings!)
  const polyMeta = rawPolys.map(p => ({
    outer: p.outer,
    holes: p.holes,
    area: Math.abs(ringArea(p.outer)),
    bb: ringBBox(p.outer)
  })).sort((a, b) => b.area - a.area);

  const mainP = polyMeta[0];
  const keptPolys = polyMeta.filter((m, idx) => {
    if (idx === 0) return true;
    return idx < 45 && m.area >= mainP.area * 0.00008;
  });

  // 3. True Spherical Orthographic Projection centered on bounding-box midpoint!
  let lonMin = Infinity, lonMax = -Infinity, latMin = Infinity, latMax = -Infinity;
  for (const p of keptPolys) {
    if (p.bb.minX < lonMin) lonMin = p.bb.minX;
    if (p.bb.maxX > lonMax) lonMax = p.bb.maxX;
    if (p.bb.minY < latMin) latMin = p.bb.minY;
    if (p.bb.maxY > latMax) latMax = p.bb.maxY;
  }
  const lon0Rad = ((lonMin + lonMax) * 0.5) * DEG;
  const lat0Rad = ((latMin + latMax) * 0.5) * DEG;
  const sinLat0 = Math.sin(lat0Rad);
  const cosLat0 = Math.cos(lat0Rad);

  const projectPt = (lon, lat) => {
    const uLon = (shiftNeg && lon < 0) ? lon + 360 : lon;
    const lam = uLon * DEG;
    const phi = lat * DEG;
    const dLam = lam - lon0Rad;
    const cosPhi = Math.cos(phi);
    const sinPhi = Math.sin(phi);
    const x = cosPhi * Math.sin(dLam);
    const y = -(cosLat0 * sinPhi - sinLat0 * cosPhi * Math.cos(dLam));
    return [x, y];
  };

  const projPolys = keptPolys.map(p => ({
    outer: p.outer.map(([lon, lat]) => projectPt(lon, lat)),
    holes: p.holes.map(h => h.map(([lon, lat]) => projectPt(lon, lat)))
  }));

  // Fit aspect-preserved into [PAD_X..WORLD_W-PAD_X] x [PAD_Y..WORLD_H-PAD_Y]
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of projPolys) {
    for (const [x, y] of p.outer) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const spanX = Math.max(1e-7, maxX - minX);
  const spanY = Math.max(1e-7, maxY - minY);
  const availW = WORLD_W - PAD_X * 2;
  const availH = WORLD_H - PAD_Y * 2;
  const scale = Math.min(availW / spanX, availH / spanY);
  const offX = (WORLD_W - spanX * scale) * 0.5 - minX * scale;
  const offY = (WORLD_H - spanY * scale) * 0.5 - minY * scale;

  const toWorld = ([px, py]) => [px * scale + offX, py * scale + offY];
  const worldPolys = projPolys.map(p => ({
    outer: p.outer.map(toWorld),
    holes: p.holes.map(h => h.map(toWorld))
  }));
  const capWorld = toWorld(projectPt(capLonRaw, capLat));

  // Keep only significant interior enclave holes (e.g. Lesotho inside South Africa: area >= 500 world sq units!)
  const worldHoles = [];
  for (const p of worldPolys) {
    for (const h of p.holes) {
      if (Math.abs(ringArea(h)) >= 500) worldHoles.push(h);
    }
  }

  // 4. Build RAZOR-SHARP Visual Rings (`course.rings` & `course.holes`) — ZERO dilation, ZERO Chaikin!
  let visEps = 0.55;
  let visualRings = [];
  while (true) {
    visualRings = [];
    let vSum = 0;
    for (let i = 0; i < worldPolys.length; i++) {
      let simp = rdpClosed(worldPolys[i].outer, visEps);
      if (simp.length < 3) simp = worldPolys[i].outer.slice(0, -1);
      if (simp.length < 3) continue;
      // Drop sub-pixel dust specks beyond main landmass (preserve tiny coral islands for atoll nations!)
      const minVisArea = WIDE_ATOLL_ARCHIPELAGO.has(iso2) ? 0.4 : 6;
      if (i > 0 && Math.abs(ringArea(simp)) < minVisArea) continue;
      visualRings.push(simp.map(([x, y]) => [round1(x), round1(y)]));
      vSum += simp.length;
    }
    if (vSum <= 620 || visEps >= 1.35) break;
    visEps += 0.18;
  }
  const visualHoles = worldHoles.map(h => rdpClosed(h, 0.7).map(([x, y]) => [round1(x), round1(y)]));
  for (const r of visualRings) totalVisVerts += r.length;

  // 5. Select Playable Islands Subset (all exact islands stay in `rings`, only main chain gets bridges!)
  const exactFullGrid = new Uint8Array(GW * GH);
  rasterizePolygons(worldPolys.map(p => p.outer), exactFullGrid, 1);
  if (worldHoles.length > 0) rasterizePolygons(worldHoles, exactFullGrid, 0);

  // Measure un-padded thickness to pick proportional truckRadius (9.5 .. 12.5)
  const rawInteriorDist = computeDistField(exactFullGrid, 1);
  let maxRawDist = 0;
  for (let i = 0; i < rawInteriorDist.length; i++) {
    if (rawInteriorDist[i] > maxRawDist) maxRawDist = rawInteriorDist[i];
  }
  const truckRadius = maxRawDist >= 46 ? 12.5 : maxRawDist >= 26 ? 10.5 : 9.5;
  const pinRadius = round1(truckRadius * 0.62);
  const bridgeWidth = Math.round(truckRadius * 3.1);

  // Pick playable rings: always ring 0 + connected/nearby archipelago islands
  const mainAreaW = Math.abs(ringArea(worldPolys[0].outer));
  const playableRings = [worldPolys[0].outer];
  const isWideAtoll = WIDE_ATOLL_ARCHIPELAGO.has(iso2);
  const isArch = ARCHIPELAGO_BRIDGE.has(iso2);
  const maxBridgeGap = isWideAtoll ? 320 : 52;

  if (isArch && worldPolys.length > 1) {
    const minFrac = isWideAtoll ? 0.004 : 0.04;
    const maxPlayIslands = isWideAtoll ? 6 : 5;
    for (let i = 1; i < worldPolys.length && playableRings.length < maxPlayIslands; i++) {
      const cand = worldPolys[i].outer;
      const a = Math.abs(ringArea(cand));
      if (a < mainAreaW * minFrac && !isWideAtoll) continue;
      // Check closest distance to any already-selected playable ring
      let minGap = Infinity;
      const stepC = Math.max(1, Math.floor(cand.length / 40));
      for (const existing of playableRings) {
        const stepE = Math.max(1, Math.floor(existing.length / 40));
        for (let ic = 0; ic < cand.length; ic += stepC) {
          for (let ie = 0; ie < existing.length; ie += stepE) {
            const d = Math.hypot(cand[ic][0] - existing[ie][0], cand[ic][1] - existing[ie][1]);
            if (d < minGap) minGap = d;
          }
        }
      }
      if (minGap <= maxBridgeGap) {
        playableRings.push(cand);
      }
    }
  }

  // Also include touching pieces of merged sovereign territories (e.g. CY, SO, CU, KZ)
  for (let i = 1; i < worldPolys.length; i++) {
    const cand = worldPolys[i].outer;
    if (playableRings.includes(cand)) continue;
    let touching = false;
    const stepC = Math.max(1, Math.floor(cand.length / 40));
    for (const existing of playableRings) {
      const stepE = Math.max(1, Math.floor(existing.length / 40));
      for (let ic = 0; ic < cand.length && !touching; ic += stepC) {
        for (let ie = 0; ie < existing.length; ie += stepE) {
          if (Math.hypot(cand[ic][0] - existing[ie][0], cand[ic][1] - existing[ie][1]) < 6) {
            touching = true;
            break;
          }
        }
      }
      if (touching) break;
    }
    if (touching) playableRings.push(cand);
  }

  // Compute bounding diagonal of playableRings
  let pMinX = Infinity, pMaxX = -Infinity, pMinY = Infinity, pMaxY = -Infinity;
  for (const r of playableRings) {
    for (const [x, y] of r) {
      if (x < pMinX) pMinX = x; if (x > pMaxX) pMaxX = x;
      if (y < pMinY) pMinY = y; if (y > pMaxY) pMaxY = y;
    }
  }
  const playableDiag = Math.hypot(pMaxX - pMinX, pMaxY - pMinY);

  // Rasterize un-padded playable rings
  const basePlayGrid = new Uint8Array(GW * GH);
  rasterizePolygons(playableRings, basePlayGrid, 1);
  if (worldHoles.length > 0) rasterizePolygons(worldHoles, basePlayGrid, 0);

  // 6. Search minimal `curbPad` in [0, 3, 6, 9, 13, 17, 22] so roomy countries have ZERO padding!
  let chosenPad = 0;
  let chosenGrid = null;
  let chosenBridges = [];
  let chosenWalkable = null;
  let chosenDistField = null;
  let chosenSeed = -1;

  for (const pad of [0, 3, 6, 9, 13, 17, 22]) {
    let g = pad === 0 ? new Uint8Array(basePlayGrid) : dilateFast(basePlayGrid, pad);
    // Keep major enclave hole (Lesotho) open if un-padded or lightly padded
    if (worldHoles.length > 0 && pad <= 3) {
      rasterizePolygons(worldHoles, g, 0);
    }

    // Bridge disconnected components via Prim's MST
    const br = [];
    const compInfo = labelComponents(g);
    if (compInfo.comps.length > 1) {
      const kept = compInfo.comps.slice(0, 6);
      const keptIds = new Set(kept.map(c => c.id));
      for (let i = 0; i < g.length; i++) {
        if (compInfo.labels[i] && !keptIds.has(compInfo.labels[i])) g[i] = 0;
      }
      const connected = [kept[0]];
      const pending = kept.slice(1);
      while (pending.length > 0) {
        let bestD2 = Infinity, bestPi = 0, bestA = null, bestB = null;
        for (let pi = 0; pi < pending.length; pi++) {
          const cb = pending[pi];
          const sb = Math.max(1, Math.floor(cb.boundary.length / 50));
          for (const ca of connected) {
            const sa = Math.max(1, Math.floor(ca.boundary.length / 50));
            for (let ia = 0; ia < ca.boundary.length; ia += sa) {
              const a = ca.boundary[ia];
              for (let ib = 0; ib < cb.boundary.length; ib += sb) {
                const b = cb.boundary[ib];
                const d2 = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
                if (d2 < bestD2) { bestD2 = d2; bestPi = pi; bestA = a; bestB = b; }
              }
            }
          }
        }
        const x1 = bestA[0] * CELL + CELL * 0.5;
        const y1 = bestA[1] * CELL + CELL * 0.5;
        const x2 = bestB[0] * CELL + CELL * 0.5;
        const y2 = bestB[1] * CELL + CELL * 0.5;
        stampCapsule(g, x1, y1, x2, y2, bridgeWidth * 0.5);
        if (Math.hypot(x2 - x1, y2 - y1) >= 6) {
          br.push([round1(x1), round1(y1), round1(x2), round1(y2), bridgeWidth]);
        }
        connected.push(pending.splice(bestPi, 1)[0]);
      }
    }

    // Fill tiny interior pinholes (< 150 cells = 600 sq units), keeping big enclaves like Lesotho
    fillInteriorHoles(g, 150);

    // Keep largest connected component
    const afterC = labelComponents(g);
    if (afterC.comps.length > 1) {
      const mid = afterC.comps[0].id;
      for (let i = 0; i < g.length; i++) if (afterC.labels[i] !== mid) g[i] = 0;
    }

    const df = computeDistField(g, 1);
    const minClear = truckRadius + 3.2;
    const walk = new Uint8Array(GW * GH);
    for (let i = 0; i < g.length; i++) {
      if (g[i] && df[i] >= minClear) walk[i] = 1;
    }
    const wc = labelComponents(walk);
    if (wc.comps.length === 0) continue;
    const topW = wc.comps[0];
    if (topW.count < 700 && pad < 22) continue;

    // Restrict walk to largest component & check span
    let sIdx = -1;
    for (let i = 0; i < walk.length; i++) {
      if (wc.labels[i] !== topW.id) walk[i] = 0;
      else if (sIdx === -1) sIdx = i;
    }
    const b1 = bfsFrom(walk, sIdx);
    const b2 = bfsFrom(walk, b1.farthest);
    const ax = (b1.farthest % GW) * CELL, ay = ((b1.farthest / GW) | 0) * CELL;
    const bx = (b2.farthest % GW) * CELL, by = ((b2.farthest / GW) | 0) * CELL;
    const directSpan = Math.hypot(bx - ax, by - ay);

    const spanTarget = Math.max(145, playableDiag * 0.44);
    if (directSpan >= spanTarget || pad === 22) {
      chosenPad = pad;
      chosenGrid = g;
      chosenBridges = br;
      chosenWalkable = walk;
      chosenDistField = df;
      chosenSeed = sIdx;
      break;
    }
  }

  if (!chosenGrid) throw new Error(`${iso2}: failed to construct playable grid`);
  if (chosenPad === 0) zeroPadCount++;
  if (chosenPad > maxPadUsed) maxPadUsed = chosenPad;

  // 7. Extract exact outer physics `wall` at CELL=2 (NO Chaikin rounding, NO box blur!)
  const rawContour = marchingSquaresOuter(chosenGrid);
  if (rawContour.length < 12) throw new Error(`${iso2}: contour failed`);
  let wEps = 1.3;
  let wall = rdpClosed(rawContour, wEps);
  while (wall.length > 210 && wEps < 6) {
    wEps += 0.45;
    wall = rdpClosed(rawContour, wEps);
  }
  let fixTries = 0;
  while (hasSelfIntersection(wall) && fixTries < 12) {
    fixTries++;
    wEps += 0.7;
    wall = rdpClosed(rawContour, wEps);
  }
  if (ringArea(wall) < 0) wall.reverse();
  wall = wall.map(([x, y]) => [round1(x), round1(y)]);

  // Extract physics wallHoles (e.g. Lesotho inside South Africa) if hole sits strictly inside wall
  const wallHoles = [];
  for (const h of visualHoles) {
    let allIn = true;
    for (const pt of h) {
      if (!pointInPoly(pt[0], pt[1], wall)) { allIn = false; break; }
    }
    if (allIn && Math.abs(ringArea(h)) >= 500) {
      let wh = rdpClosed(h, 1.5);
      if (ringArea(wh) < 0) wh.reverse();
      wallHoles.push(wh.map(([x, y]) => [round1(x), round1(y)]));
    }
  }

  const isInsidePlayable = (x, y) => {
    if (!pointInPoly(x, y, wall)) return false;
    for (const h of wallHoles) {
      if (pointInPoly(x, y, h)) return false;
    }
    return true;
  };
  const clearanceToWalls = (x, y) => {
    let d = distToPoly(x, y, wall);
    for (const h of wallHoles) {
      const dh = distToPoly(x, y, h);
      if (dh < d) d = dh;
    }
    return d;
  };

  // Re-build exact walkable grid directly from final `wall` + `wallHoles`
  const finalGrid = new Uint8Array(GW * GH);
  rasterizePolygons([wall], finalGrid, 1);
  if (wallHoles.length > 0) rasterizePolygons(wallHoles, finalGrid, 0);
  const distField = computeDistField(finalGrid, 1);

  let walkClear = truckRadius + 3.2;
  const buildWalk = (mc) => {
    const w = new Uint8Array(GW * GH);
    for (let i = 0; i < finalGrid.length; i++) if (finalGrid[i] && distField[i] >= mc) w[i] = 1;
    return w;
  };
  let walkable = buildWalk(walkClear);
  let wcFinal = labelComponents(walkable);
  while ((wcFinal.comps.length === 0 || wcFinal.comps[0].count < 250) && walkClear > truckRadius + 0.5) {
    walkClear -= 1.0;
    walkable = buildWalk(walkClear);
    wcFinal = labelComponents(walkable);
  }
  const mainWId = wcFinal.comps[0].id;
  let seedIdx = -1;
  for (let i = 0; i < walkable.length; i++) {
    if (wcFinal.labels[i] !== mainWId) walkable[i] = 0;
    else if (seedIdx === -1) seedIdx = i;
  }

  // 8. Double-sweep BFS geodesic diameter for natural Tee -> Pin Zone axis
  const bfs1 = bfsFrom(walkable, seedIdx);
  const endA = bfs1.farthest;
  const bfs2 = bfsFrom(walkable, endA);
  const endB = bfs2.farthest;

  const rawPathCells = [];
  let cur = endB;
  while (cur !== -1) {
    rawPathCells.push(cur);
    cur = bfs2.parent[cur];
  }
  rawPathCells.reverse();

  const pickRoomyIndex = (targetIdx, searchSpan) => {
    let best = rawPathCells[targetIdx];
    let bestScore = -Infinity;
    const lo = Math.max(0, targetIdx - searchSpan);
    const hi = Math.min(rawPathCells.length - 1, targetIdx + searchSpan);
    for (let i = lo; i <= hi; i++) {
      const idx = rawPathCells[i];
      const d = distField[idx];
      const onRealLand = exactFullGrid[idx] ? 8 : 0;
      const pen = Math.abs(i - targetIdx) * 0.28;
      const sc = Math.min(d, 48) + onRealLand - pen;
      if (sc > bestScore) { bestScore = sc; best = idx; }
    }
    return best;
  };

  const span = Math.max(8, Math.floor(rawPathCells.length * 0.14));
  let idxStart = pickRoomyIndex(Math.min(rawPathCells.length - 1, Math.floor(rawPathCells.length * 0.08)), span);
  let idxEnd = pickRoomyIndex(Math.max(0, Math.floor(rawPathCells.length * 0.90)), span);

  const cellToWorld = (idx) => [(idx % GW) * CELL + CELL * 0.5, ((idx / GW) | 0) * CELL + CELL * 0.5];
  const worldToCell = (x, y) => {
    const gx = Math.max(1, Math.min(GW - 2, Math.floor(x / CELL)));
    const gy = Math.max(1, Math.min(GH - 2, Math.floor(y / CELL)));
    return gy * GW + gx;
  };

  let ptStart = cellToWorld(idxStart);
  let ptEnd = cellToWorld(idxEnd);
  if (ptStart[1] < ptEnd[1] - 35 || (Math.abs(ptStart[1] - ptEnd[1]) <= 35 && ptStart[0] > ptEnd[0])) {
    [idxStart, idxEnd] = [idxEnd, idxStart];
    [ptStart, ptEnd] = [ptEnd, ptStart];
    rawPathCells.reverse();
  }

  const refineSpot = (pt, minReq) => {
    let bx = pt[0], by = pt[1], bd = clearanceToWalls(bx, by);
    if (bd >= minReq && isInsidePlayable(bx, by)) return [bx, by];
    for (let r = 6; r <= 44; r += 6) {
      for (let a = 0; a < 16; a++) {
        const ang = (a * Math.PI * 2) / 16;
        const nx = pt[0] + Math.cos(ang) * r;
        const ny = pt[1] + Math.sin(ang) * r;
        if (!isInsidePlayable(nx, ny)) continue;
        const d = clearanceToWalls(nx, ny);
        if (d > bd) { bd = d; bx = nx; by = ny; }
      }
      if (bd >= minReq) break;
    }
    return [bx, by];
  };

  const tee = refineSpot(ptStart, truckRadius + 8).map(round1);
  const pinCenter = refineSpot(ptEnd, truckRadius + 6).map(round1);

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

  const wpCount = Math.min(12, Math.max(6, Math.round(pathPts.length / 32)));
  const waypoints = [];
  for (let i = 0; i < wpCount; i++) {
    const idx = Math.min(pathPts.length - 1, Math.round((i / (wpCount - 1)) * (pathPts.length - 1)));
    waypoints.push([round1(pathPts[idx][0]), round1(pathPts[idx][1])]);
  }

  const prevWp = waypoints[Math.max(0, waypoints.length - 2)];
  const approachAngle = Math.atan2(pinCenter[1] - prevWp[1], pinCenter[0] - prevWp[0]);

  // 9. Place 6..10 Bowling Pins scaled cleanly to country size
  const pinSp = Math.max(19, Math.round(pinRadius * 2.9));
  const minPinWall = pinRadius + 5.5;
  const minPinSep = Math.max(17, pinRadius * 2.35);
  const targetPinCount = (pinStyle === 'rack' && distField[pinCell] >= 44) ? 10 : (pinStyle === 'line' ? 7 : 8);
  const desiredOffsets = buildPinOffsets(pinStyle, approachAngle, targetPinCount, pinSp);
  const pins = [];

  const isPinValid = (x, y, existing, mw = minPinWall, ms = minPinSep) => {
    if (!isInsidePlayable(x, y)) return false;
    if (clearanceToWalls(x, y) < mw) return false;
    if (Math.hypot(x - tee[0], y - tee[1]) < 95) return false;
    for (const p of existing) {
      if (Math.hypot(x - p[0], y - p[1]) < ms) return false;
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

  if (pins.length < 6) {
    const bfsPin = bfsFrom(walkable, pinCell);
    const cands = [];
    for (let i = 0; i < walkable.length; i += 2) {
      if (bfsPin.dist[i] >= 0) {
        const [wx, wy] = cellToWorld(i);
        cands.push({ x: wx, y: wy, d: bfsPin.dist[i], land: exactFullGrid[i] ? 0 : 12 });
      }
    }
    cands.sort((a, b) => (a.d + a.land) - (b.d + b.land));
    for (const c of cands) {
      if (pins.length >= 7) break;
      if (isPinValid(c.x, c.y, pins, minPinWall, minPinSep)) {
        pins.push([round1(c.x), round1(c.y), 0]);
      }
    }
    // Relaxed fallback for super-compact island chains (e.g., Palau)
    if (pins.length < 6) {
      for (const c of cands) {
        if (pins.length >= 6) break;
        if (!isInsidePlayable(c.x, c.y) || clearanceToWalls(c.x, c.y) < pinRadius + 2.5) continue;
        if (Math.hypot(c.x - tee[0], c.y - tee[1]) < 62) continue;
        if (pins.every(p => Math.hypot(c.x - p[0], c.y - p[1]) >= pinRadius * 2.1)) {
          pins.push([round1(c.x), round1(c.y), 0]);
        }
      }
    }
  }

  // Assign Golden Capital Pin
  let capAssigned = false;
  if (isInsidePlayable(capWorld[0], capWorld[1]) && clearanceToWalls(capWorld[0], capWorld[1]) >= minPinWall && Math.hypot(capWorld[0] - tee[0], capWorld[1] - tee[1]) >= 115) {
    let bestPi = -1, bestD = Infinity;
    for (let i = 0; i < pins.length; i++) {
      const d = Math.hypot(pins[i][0] - capWorld[0], pins[i][1] - capWorld[1]);
      if (d < bestD) { bestD = d; bestPi = i; }
    }
    if (bestD < 75 && bestPi >= 0) {
      pins[bestPi][2] = 1;
      capAssigned = true;
    } else if (pins.length < 10 && isPinValid(capWorld[0], capWorld[1], pins, minPinWall, minPinSep)) {
      pins.push([round1(capWorld[0]), round1(capWorld[1]), 1]);
      capAssigned = true;
    }
  }
  if (!capAssigned && pins.length > 0) {
    let bestPi = 0, bestD = Infinity;
    for (let i = 0; i < pins.length; i++) {
      const d = Math.hypot(pins[i][0] - capWorld[0], pins[i][1] - capWorld[1]);
      if (d < bestD) { bestD = d; bestPi = i; }
    }
    pins[bestPi][2] = 1;
  }

  // 10. Place 1..4 Geography-Matched Obstacles (verified never to block BFS path!)
  const obstacles = [];
  const pathLenWorld = pathPts.length * CELL;

  const verifyClearWithObstacles = (testObs) => {
    const tempWalk = new Uint8Array(walkable);
    for (const o of testObs) {
      if (o.type === 'mountain') {
        const blockR = o.r + truckRadius + 3;
        const minGx = Math.max(1, Math.floor((o.x - blockR) / CELL));
        const maxGx = Math.min(GW - 2, Math.ceil((o.x + blockR) / CELL));
        const minGy = Math.max(1, Math.floor((o.y - blockR) / CELL));
        const maxGy = Math.min(GH - 2, Math.ceil((o.y + blockR) / CELL));
        for (let gy = minGy; gy <= maxGy; gy++) {
          const wy = gy * CELL + CELL * 0.5;
          for (let gx = minGx; gx <= maxGx; gx++) {
            const wx = gx * CELL + CELL * 0.5;
            if ((wx - o.x) ** 2 + (wy - o.y) ** 2 <= blockR * blockR) tempWalk[gy * GW + gx] = 0;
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
    if (!isInsidePlayable(x, y)) return false;
    if (clearanceToWalls(x, y) < rad + 7) return false;
    if (Math.hypot(x - tee[0], y - tee[1]) < rad + truckRadius * 3.8) return false;
    for (const p of pins) {
      if (Math.hypot(x - p[0], y - p[1]) < rad + pinRadius * 3.8) return false;
    }
    for (const o of obstacles) {
      const or = o.r || Math.max(o.rx || 22, o.ry || 22);
      if (Math.hypot(x - o.x, y - o.y) < rad + or + 20) return false;
    }
    return true;
  };

  const samplePathAt = (t) => {
    const idx = Math.max(1, Math.min(pathPts.length - 2, Math.floor(t * (pathPts.length - 1))));
    const prev = pathPts[Math.max(0, idx - 5)];
    const next = pathPts[Math.min(pathPts.length - 1, idx + 5)];
    const ang = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
    return { x: pathPts[idx][0], y: pathPts[idx][1], ang };
  };

  // Boost pad
  if (pathLenWorld > 190 && (chosenBridges.length > 0 || rng() < 0.68 || ['eg', 'br', 'jp', 'de', 'cl', 'it', 'us', 'au', 'ca', 'il', 'is', 'fr', 'gb', 'nz', 'id'].includes(iso2))) {
    for (const tb of [0.28, 0.35, 0.22, 0.42]) {
      const s = samplePathAt(tb);
      if (spotSafeForObs(s.x, s.y, 14)) {
        obstacles.push({
          type: 'boost',
          x: round1(s.x),
          y: round1(s.y),
          w: Math.round(truckRadius * 4.4),
          h: Math.round(truckRadius * 2.1),
          ang: round1(s.ang)
        });
        obstacleCounts.boost++;
        break;
      }
    }
  }

  // Moving gate / Windmill
  if (GATE_COUNTRIES.has(iso2) && pathLenWorld > 230) {
    for (const tg of [0.52, 0.44, 0.60]) {
      const s = samplePathAt(tg);
      const cellClear = distField[worldToCell(s.x, s.y)];
      if (cellClear >= 40 && spotSafeForObs(s.x, s.y, 20)) {
        const perp = s.ang + Math.PI * 0.5;
        obstacles.push({
          type: 'gate',
          x: round1(s.x),
          y: round1(s.y),
          ang: round1(perp),
          len: 32,
          amp: Math.max(12, Math.min(28, Math.round(cellClear - 24))),
          speed: 1.35 + round1(rng() * 0.4),
          phase: round1(rng() * Math.PI * 2),
          isWindmill: iso2 === 'nl'
        });
        obstacleCounts.gate++;
        break;
      }
    }
  }

  // Sand / Ice patch
  if (biome === 'desert' || biome === 'savanna' || tags.includes('desert')) {
    let placed = false;
    for (const ts of [0.56, 0.44, 0.66]) {
      if (placed) break;
      const s = samplePathAt(ts);
      const nx = -Math.sin(s.ang), ny = Math.cos(s.ang);
      for (const off of [16, -16, 0]) {
        const sx = s.x + nx * off, sy = s.y + ny * off;
        if (spotSafeForObs(sx, sy, 18)) {
          obstacles.push({ type: 'sand', x: round1(sx), y: round1(sy), rx: 32, ry: 20, ang: round1(s.ang) });
          obstacleCounts.sand++;
          placed = true;
          break;
        }
      }
    }
  } else if (biome === 'ice' || tags.includes('ice')) {
    for (const ti of [0.50, 0.40, 0.62]) {
      const s = samplePathAt(ti);
      if (spotSafeForObs(s.x, s.y, 18)) {
        obstacles.push({ type: 'ice', x: round1(s.x), y: round1(s.y), rx: 38, ry: 24, ang: round1(s.ang) });
        obstacleCounts.ice++;
        break;
      }
    }
  }

  // Mountain bumpers
  const midWp = waypoints[Math.floor(waypoints.length / 2)];
  const midClear = distField[worldToCell(midWp[0], midWp[1])];
  const wantMountains = (biome === 'alpine' || tags.includes('mountain')) ? 2 : (midClear > 56 ? 1 : 0);
  for (let m = 0; m < wantMountains; m++) {
    const tList = m === 0 ? [0.46, 0.38, 0.58] : [0.66, 0.34, 0.54];
    let placed = false;
    for (const t of tList) {
      if (placed) break;
      const s = samplePathAt(t);
      const nx = -Math.sin(s.ang), ny = Math.cos(s.ang);
      const r = Math.round(truckRadius * (1.25 + rng() * 0.35));
      for (const off of [28, -28, 42, -42, 18, -18, 0]) {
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

  const directDist = Math.hypot(pinCenter[0] - tee[0], pinCenter[1] - tee[1]);
  const curviness = pathLenWorld / Math.max(1, directDist);
  const par = (chosenBridges.length > 0 || curviness > 1.22 || pathLenWorld > 480 || obstacles.length >= 3) ? 3 : 2;

  // --- STRICT ASSERTIONS ---
  if (visualRings.length === 0) throw new Error(`${iso2}: empty visualRings`);
  if (wall.length < 12) throw new Error(`${iso2}: wall too few vertices (${wall.length})`);
  if (hasSelfIntersection(wall)) throw new Error(`${iso2}: wall self-intersects!`);
  if (!isInsidePlayable(tee[0], tee[1]) || clearanceToWalls(tee[0], tee[1]) < truckRadius + 1) {
    throw new Error(`${iso2}: tee invalid clearance=${clearanceToWalls(tee[0], tee[1])}`);
  }
  if (pins.length < 6 || pins.length > 10) throw new Error(`${iso2}: pin count out of range (${pins.length})`);
  let capCount = 0;
  for (let i = 0; i < pins.length; i++) {
    const p = pins[i];
    if (!isInsidePlayable(p[0], p[1]) || clearanceToWalls(p[0], p[1]) < pinRadius + 2) {
      throw new Error(`${iso2}: pin ${i} invalid clearance=${clearanceToWalls(p[0], p[1])}`);
    }
    if (p[2]) capCount++;
    for (let j = i + 1; j < pins.length; j++) {
      const d = Math.hypot(p[0] - pins[j][0], p[1] - pins[j][1]);
      if (d < pinRadius * 1.9) throw new Error(`${iso2}: pins ${i},${j} overlap (${d.toFixed(1)})`);
    }
  }
  if (capCount !== 1) throw new Error(`${iso2}: expected 1 capital pin, got ${capCount}`);
  if (!verifyClearWithObstacles(obstacles)) throw new Error(`${iso2}: BFS path blocked!`);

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
    truckRadius,
    pinRadius,
    curbPad: chosenPad,
    rings: visualRings,
    holes: visualHoles,
    wall,
    wallHoles,
    bridges: chosenBridges,
    tee,
    pins,
    obstacles,
    path: waypoints
  });
}

builtCourses.sort((a, b) => a.id - b.id);
for (let i = 0; i < 193; i++) {
  if (builtCourses[i].id !== i + 1) throw new Error(`Tour ID mismatch at ${i}`);
}

const jsOutput = `// Auto-generated by build_data.mjs from Natural Earth 10m — ALL 193 UN Member States\n` +
  `// Exact Spherical Orthographic Cartography + Decoupled Playable Physics\n` +
  `(function(root) {\n` +
  `  const GEO_COUNTRIES = ${JSON.stringify(builtCourses)};\n` +
  `  if (typeof module !== 'undefined' && module.exports) module.exports = GEO_COUNTRIES;\n` +
  `  if (typeof root !== 'undefined') root.GEO_COUNTRIES = GEO_COUNTRIES;\n` +
  `})(typeof globalThis !== 'undefined' ? globalThis : window);\n`;

fs.writeFileSync(OUT_PATH, jsOutput, 'utf8');
const sizeKB = (Buffer.byteLength(jsOutput, 'utf8') / 1024).toFixed(1);
console.log(`SUCCESS! Built ${builtCourses.length} EXACT UN country courses -> ${OUT_PATH} (${sizeKB} KB)`);
console.log(`Zero-padding exact-wall countries: ${zeroPadCount}/193 | Max curbPad: ${maxPadUsed} | Avg visual verts: ${(totalVisVerts / 193).toFixed(0)}`);
console.log(`Obstacles:`, obstacleCounts);
for (const iso of ['it', 'jp', 'cl', 'il', 'gr', 'fr', 'no', 'za', 'us', 'gb', 'mv', 'mc']) {
  const c = builtCourses.find(x => x.iso2 === iso);
  const vCnt = c.rings.reduce((s, r) => s + r.length, 0);
  console.log(`  ${c.id}.${c.name}: rings=${c.rings.length}(${vCnt}v), holes=${c.holes.length}, curbPad=${c.curbPad}, tr=${c.truckRadius}, bridges=${c.bridges.length}, pins=${c.pins.length}`);
}
