import * as THREE from '../vendor/three.module.min.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Convert a BufferGeometry to non-indexed and attach a per-vertex color attribute.
 * Optional variance applies subtle per-triangle brightness jitter for a crisp toy-box facet look.
 */
export function paintGeometry(geo, hexOrColor, variance = 0, rng = null) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.attributes.normal) {
    g.computeVertexNormals();
  }
  const base = hexOrColor instanceof THREE.Color
    ? hexOrColor.clone()
    : new THREE.Color(hexOrColor);

  const count = g.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < count; i += 3) {
    let jitter = 0;
    if (variance > 0) {
      const r = rng ? rng() : Math.sin(i * 12.9898) * 43758.5453 % 1;
      jitter = ((r < 0 ? r + 1 : r) * 2 - 1) * variance;
    }
    c.copy(base);
    if (jitter !== 0) {
      c.offsetHSL(0, jitter * 0.15, jitter);
    }
    for (let k = 0; k < 3 && i + k < count; k++) {
      const idx = (i + k) * 3;
      colors[idx] = c.r;
      colors[idx + 1] = c.g;
      colors[idx + 2] = c.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

/**
 * Merge non-indexed BufferGeometries containing position, normal, optional color and optional uv attributes.
 * Normalizes attributes cleanly so draw calls stay minimal.
 */
export function mergeColoredGeometries(geometries) {
  const prepared = [];
  let totalVerts = 0;
  let hasColor = false;
  let hasUv = false;

  for (const src of geometries) {
    if (!src) continue;
    const g = src.index ? src.toNonIndexed() : src.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (g.attributes.color) hasColor = true;
    if (g.attributes.uv) hasUv = true;
    prepared.push(g);
    totalVerts += g.attributes.position.count;
  }

  const out = new THREE.BufferGeometry();
  if (totalVerts === 0) return out;

  const posArr = new Float32Array(totalVerts * 3);
  const normArr = new Float32Array(totalVerts * 3);
  const colArr = hasColor ? new Float32Array(totalVerts * 3) : null;
  const uvArr = hasUv ? new Float32Array(totalVerts * 2) : null;

  let offset = 0;
  for (const g of prepared) {
    const pos = g.attributes.position.array;
    const norm = g.attributes.normal.array;
    const count = g.attributes.position.count;
    posArr.set(pos, offset * 3);
    normArr.set(norm, offset * 3);

    if (colArr) {
      if (g.attributes.color) {
        colArr.set(g.attributes.color.array, offset * 3);
      } else {
        colArr.fill(1, offset * 3, (offset + count) * 3);
      }
    }
    if (uvArr && g.attributes.uv) {
      uvArr.set(g.attributes.uv.array, offset * 2);
    }
    offset += count;
    g.dispose();
  }

  out.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  if (colArr) {
    out.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  }
  if (uvArr) {
    out.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  }
  out.computeBoundingSphere();
  return out;
}

export function createRadialGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 248, 220, 0.95)');
  grad.addColorStop(0.35, 'rgba(255, 240, 195, 0.48)');
  grad.addColorStop(0.7, 'rgba(255, 232, 175, 0.14)');
  grad.addColorStop(1, 'rgba(255, 232, 175, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createBeamGradientTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(255, 244, 200, 0.42)');
  grad.addColorStop(0.45, 'rgba(255, 238, 185, 0.18)');
  grad.addColorStop(1, 'rgba(255, 230, 170, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createStarGeometry(outerR = 0.46, innerR = 0.21, depth = 0.14) {
  const shape = new THREE.Shape();
  const points = 5;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 2,
  });
  geo.center();
  return geo;
}
