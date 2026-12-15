import * as THREE from '../vendor/three.module.min.js';
import { mulberry32 } from './geo-utils.js';

export const MAX_TEXTURE_SIZE = 512;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { canvas: c, ctx: c.getContext('2d') };
}

function finalizeTex(canvas, {
  repeatX = 1,
  repeatY = 1,
  isColor = true,
  clamp = false,
} = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function texBytesWithMipmaps(tex) {
  if (!tex || !tex.image) return 0;
  const w = tex.image.width || 0;
  const h = tex.image.height || 0;
  // RGBA8 + mipmap chain (~1.333x)
  return Math.round(w * h * 4 * 1.333);
}

/**
 * Generates a bright procedural studio/sky environment map via PMREMGenerator
 * so clearcoat bike frame, helmet shell, chrome forks, alloy rims, and water gleam with reflections.
 */
export function createStudioEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  const domeGeo = new THREE.SphereGeometry(20, 20, 14);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      void main() {
        vec3 d = normalize(vPos);
        float y = d.y;
        vec3 skyTop = vec3(0.45, 0.76, 1.0);
        vec3 skyHorizon = vec3(0.96, 0.98, 1.0);
        vec3 ground = vec3(0.55, 0.44, 0.34);
        vec3 col = y >= 0.0
          ? mix(skyHorizon, skyTop, pow(y, 0.6))
          : mix(skyHorizon * 0.85, ground, clamp(-y * 1.4, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 12, 10),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.25, 1.95) })
  );
  sunDisc.position.set(10, 13, 10);
  envScene.add(sunDisc);

  const keyPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 7),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.85, 1.88, 1.95), side: THREE.DoubleSide })
  );
  keyPanel.position.set(0, 14, 7);
  keyPanel.lookAt(0, 0, 0);
  envScene.add(keyPanel);

  const rimPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 6),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.32, 1.15), side: THREE.DoubleSide })
  );
  rimPanel.position.set(-11, 8, -9);
  rimPanel.lookAt(0, 0, 0);
  envScene.add(rimPanel);

  const rt = pmrem.fromScene(envScene, 0.035);
  domeGeo.dispose();
  domeMat.dispose();
  sunDisc.geometry.dispose();
  sunDisc.material.dispose();
  keyPanel.geometry.dispose();
  keyPanel.material.dispose();
  rimPanel.geometry.dispose();
  rimPanel.material.dispose();
  pmrem.dispose();

  return rt.texture;
}

function bakeTrackTextures() {
  const w = 512;
  const h = 256;
  const alb = makeCanvas(w, h);
  const bmp = makeCanvas(w, h);
  const rgh = makeCanvas(256, 128);
  const rng = mulberry32(101);

  alb.ctx.fillStyle = '#ece3d8';
  alb.ctx.fillRect(0, 0, w, h);
  bmp.ctx.fillStyle = '#808080';
  bmp.ctx.fillRect(0, 0, w, h);
  rgh.ctx.fillStyle = '#dedede';
  rgh.ctx.fillRect(0, 0, 256, 128);

  // Subtle longitudinal surface grain streaks for speed sensation in chase view
  for (let i = 0; i < 160; i++) {
    const sx = rng() * w;
    const sw = 2 + rng() * 8;
    alb.ctx.fillStyle = rng() > 0.5 ? 'rgba(255,250,240,0.14)' : 'rgba(130,115,100,0.14)';
    alb.ctx.fillRect(sx, 0, sw, h);
  }

  // Sculpted edge berms + crisp racing edge stripe
  const bermW = Math.floor(w * 0.14);
  for (const [x0, x1] of [[0, bermW], [w - bermW, w]]) {
    const grad = alb.ctx.createLinearGradient(x0, 0, x1, 0);
    if (x0 === 0) {
      grad.addColorStop(0, '#9e8f7e');
      grad.addColorStop(1, 'rgba(236, 227, 216, 0)');
    } else {
      grad.addColorStop(0, 'rgba(236, 227, 216, 0)');
      grad.addColorStop(1, '#9e8f7e');
    }
    alb.ctx.fillStyle = grad;
    alb.ctx.fillRect(x0, 0, bermW, h);

    const bGrad = bmp.ctx.createLinearGradient(x0, 0, x1, 0);
    if (x0 === 0) {
      bGrad.addColorStop(0, '#c0c0c0');
      bGrad.addColorStop(1, 'rgba(128,128,128,0)');
    } else {
      bGrad.addColorStop(0, 'rgba(128,128,128,0)');
      bGrad.addColorStop(1, '#c0c0c0');
    }
    bmp.ctx.fillStyle = bGrad;
    bmp.ctx.fillRect(x0, 0, bermW, h);
  }

  // Subtle sunlit center-line highlight & crisp bike tire ruts
  const midGrad = alb.ctx.createLinearGradient(w * 0.42, 0, w * 0.58, 0);
  midGrad.addColorStop(0, 'rgba(255,255,255,0)');
  midGrad.addColorStop(0.5, 'rgba(255,252,244,0.22)');
  midGrad.addColorStop(1, 'rgba(255,255,255,0)');
  alb.ctx.fillStyle = midGrad;
  alb.ctx.fillRect(w * 0.42, 0, w * 0.16, h);

  for (const rutU of [0.34, 0.50, 0.66]) {
    const cx = w * rutU;
    const rw = rutU === 0.50 ? w * 0.065 : w * 0.085;
    const alpha = rutU === 0.50 ? 0.45 : 0.34;
    const gA = alb.ctx.createLinearGradient(cx - rw, 0, cx + rw, 0);
    gA.addColorStop(0, 'rgba(180,164,148,0)');
    gA.addColorStop(0.5, `rgba(155,136,118,${alpha})`);
    gA.addColorStop(1, 'rgba(180,164,148,0)');
    alb.ctx.fillStyle = gA;
    alb.ctx.fillRect(cx - rw, 0, rw * 2, h);

    const gB = bmp.ctx.createLinearGradient(cx - rw, 0, cx + rw, 0);
    gB.addColorStop(0, 'rgba(70,70,70,0)');
    gB.addColorStop(0.5, 'rgba(48,48,48,0.75)');
    gB.addColorStop(1, 'rgba(70,70,70,0)');
    bmp.ctx.fillStyle = gB;
    bmp.ctx.fillRect(cx - rw, 0, rw * 2, h);

    // Knobby bicycle tire tread marks along center rut
    if (rutU === 0.50) {
      bmp.ctx.fillStyle = 'rgba(34,34,34,0.52)';
      alb.ctx.fillStyle = 'rgba(135,118,100,0.34)';
      for (let y = 0; y < h; y += 14) {
        bmp.ctx.fillRect(cx - 11, y + 2, 9, 4);
        bmp.ctx.fillRect(cx + 2, y + 8, 9, 4);
        alb.ctx.fillRect(cx - 11, y + 2, 9, 4);
        alb.ctx.fillRect(cx + 2, y + 8, 9, 4);
      }
    }
  }

  // Packed roughness in ruts (smoother sheen where tires pack dirt)
  const gR = rgh.ctx.createLinearGradient(96, 0, 160, 0);
  gR.addColorStop(0, 'rgba(150,150,150,0)');
  gR.addColorStop(0.5, 'rgba(128,128,128,0.85)');
  gR.addColorStop(1, 'rgba(150,150,150,0)');
  rgh.ctx.fillStyle = gR;
  rgh.ctx.fillRect(96, 0, 64, 128);

  // Embedded pebbles & micro-gravel
  for (let i = 0; i < 480; i++) {
    const px = rng() * w;
    const py = rng() * h;
    const pr = 1.1 + rng() * 3.2;
    const onBerm = px < bermW * 1.15 || px > w - bermW * 1.15;
    const shade = onBerm ? 132 + Math.floor(rng() * 55) : 172 + Math.floor(rng() * 55);
    const col = `rgb(${shade},${shade - 8},${shade - 18})`;
    const bShade = onBerm ? 182 + Math.floor(rng() * 55) : 142 + Math.floor(rng() * 44);

    for (const dy of [0, -h, h]) {
      alb.ctx.fillStyle = col;
      alb.ctx.beginPath();
      alb.ctx.ellipse(px, py + dy, pr * 1.2, pr * 0.85, rng() * Math.PI, 0, Math.PI * 2);
      alb.ctx.fill();

      bmp.ctx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
      bmp.ctx.beginPath();
      bmp.ctx.arc(px, py + dy, pr, 0, Math.PI * 2);
      bmp.ctx.fill();
    }
  }

  return {
    trackAlbedo: finalizeTex(alb.canvas, { repeatX: 1, repeatY: 36, isColor: true }),
    trackBump: finalizeTex(bmp.canvas, { repeatX: 1, repeatY: 36, isColor: false }),
    trackRoughness: finalizeTex(rgh.canvas, { repeatX: 1, repeatY: 36, isColor: false }),
  };
}

function drawCratersDual(albCtx, bmpCtx, size, bmpSize, rng, count, darkRgba, rimRgba, minR = 12, maxR = 40) {
  const s = bmpSize / size;
  for (let i = 0; i < count; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = minR + rng() * (maxR - minR);
    for (const ox of [0, -size, size]) {
      for (const oy of [0, -size, size]) {
        const cx = x + ox;
        const cy = y + oy;
        if (cx < -r || cx > size + r || cy < -r || cy > size + r) continue;

        // Albedo bowl + bright ejecta rim + sunlit crescent highlight
        const g = albCtx.createRadialGradient(cx - r * 0.14, cy - r * 0.14, r * 0.08, cx, cy, r);
        g.addColorStop(0, darkRgba);
        g.addColorStop(0.68, darkRgba);
        g.addColorStop(0.88, rimRgba);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        albCtx.fillStyle = g;
        albCtx.beginPath();
        albCtx.arc(cx, cy, r, 0, Math.PI * 2);
        albCtx.fill();

        // Matching relief bump: dark recessed pit + raised bright rim!
        const bx = cx * s, by = cy * s, br = r * s;
        const bg = bmpCtx.createRadialGradient(bx, by, br * 0.05, bx, by, br);
        bg.addColorStop(0, 'rgba(34,34,34,0.85)');
        bg.addColorStop(0.66, 'rgba(54,54,54,0.75)');
        bg.addColorStop(0.88, 'rgba(225,225,225,0.85)');
        bg.addColorStop(1, 'rgba(128,128,128,0)');
        bmpCtx.fillStyle = bg;
        bmpCtx.beginPath();
        bmpCtx.arc(bx, by, br, 0, Math.PI * 2);
        bmpCtx.fill();
      }
    }
  }
}

function drawBandsDual(albCtx, bmpCtx, size, bmpSize, rng, palette, swirlAmp = 10) {
  const s = bmpSize / size;
  const step = 18;
  for (let y = 0; y < size; y += step) {
    const col = palette[(Math.floor(y / step) + Math.floor(rng() * 2)) % palette.length];
    albCtx.fillStyle = col;
    albCtx.beginPath();
    albCtx.moveTo(0, y);
    for (let x = 0; x <= size; x += 16) {
      albCtx.lineTo(x, y + Math.sin((x / size) * Math.PI * 4 + y * 0.05) * swirlAmp);
    }
    albCtx.lineTo(size, y + step + 8);
    albCtx.lineTo(0, y + step + 8);
    albCtx.closePath();
    albCtx.fill();

    // Soft wavy cloud/strata ridge in bump map
    const bv = 105 + Math.floor(Math.sin(y * 0.08) * 32 + rng() * 24);
    bmpCtx.fillStyle = `rgba(${bv},${bv},${bv},0.65)`;
    bmpCtx.fillRect(0, y * s, bmpSize, (step + 4) * s);
  }
}

function addFineGrain(albCtx, bmpCtx, size, bmpSize, rng, count = 420) {
  const s = bmpSize / size;
  for (let i = 0; i < count; i++) {
    const x = rng() * size, y = rng() * size, r = 1.5 + rng() * 4.5;
    albCtx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    albCtx.beginPath(); albCtx.arc(x, y, r, 0, Math.PI * 2); albCtx.fill();
    const bv = 98 + Math.floor(rng() * 64);
    bmpCtx.fillStyle = `rgba(${bv},${bv},${bv},0.45)`;
    bmpCtx.beginPath(); bmpCtx.arc(x * s, y * s, r * s, 0, Math.PI * 2); bmpCtx.fill();
  }
}

/**
 * Lazily bakes a crisp 512x512 procedural albedo + bespoke 256x256 bump relief pair
 * for any of the 20 celestial bodies!
 */
function bakeBodyTerrainPair(id) {
  const size = 512;
  const bmpSize = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const bmp = makeCanvas(bmpSize, bmpSize);
  const bCtx = bmp.ctx;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, bmpSize, bmpSize);

  let seed = 700;
  for (let i = 0; i < id.length; i++) seed = (seed * 31 + id.charCodeAt(i)) >>> 0;
  const rng = mulberry32(seed);

  let repeatX = 4;
  let repeatY = 3;

  if (id === 'earth') {
    repeatX = 10; repeatY = 7;
    ctx.fillStyle = '#58a636';
    ctx.fillRect(0, 0, size, size);
    // Lush sunlit meadow patches + clover clusters
    for (let i = 0; i < 420; i++) {
      const x = rng() * size, y = rng() * size, r = 14 + rng() * 34;
      ctx.fillStyle = rng() > 0.48 ? 'rgba(128,210,74,0.25)' : 'rgba(54,122,36,0.22)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    // Crisp painterly grass blades & wildflower specks
    for (let i = 0; i < 900; i++) {
      const x = rng() * size, y = rng() * size;
      ctx.strokeStyle = rng() > 0.45 ? 'rgba(154,228,92,0.52)' : 'rgba(46,108,32,0.46)';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rng() - 0.5) * 9, y - 9 - rng() * 10); ctx.stroke();
      if (i % 3 === 0) {
        const bx = x * 0.5, by = y * 0.5;
        bCtx.strokeStyle = 'rgba(175,175,175,0.5)';
        bCtx.lineWidth = 1.4;
        bCtx.beginPath(); bCtx.moveTo(bx, by); bCtx.lineTo(bx, by - 5); bCtx.stroke();
      }
    }
    // Tiny sunlit daisy & buttercup specks baked into meadow texture (0 extra tris!)
    const flowerCols = ['#fff8dc', '#ffd43b', '#ff8787', '#a5d8ff'];
    for (let i = 0; i < 95; i++) {
      ctx.fillStyle = flowerCols[i % flowerCols.length];
      ctx.beginPath(); ctx.arc(rng() * size, rng() * size, 2.2 + rng() * 2.2, 0, Math.PI * 2); ctx.fill();
    }
  } else if (id === 'sun') {
    repeatX = 3; repeatY = 2;
    ctx.fillStyle = '#ff6d00';
    ctx.fillRect(0, 0, size, size);
    // Convective solar granulation cells + blazing plasma eddies
    for (let i = 0; i < 360; i++) {
      const x = rng() * size, y = rng() * size, r = 12 + rng() * 32;
      const bright = rng() > 0.24;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, bright ? 'rgba(255,248,175,0.82)' : 'rgba(165,32,0,0.68)');
      g.addColorStop(0.7, bright ? 'rgba(255,165,24,0.35)' : 'rgba(130,22,0,0.28)');
      g.addColorStop(1, 'rgba(255,120,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();

      const bg = bCtx.createRadialGradient(x * 0.5, y * 0.5, 1, x * 0.5, y * 0.5, r * 0.5);
      bg.addColorStop(0, bright ? 'rgba(215,215,215,0.6)' : 'rgba(55,55,55,0.6)');
      bg.addColorStop(1, 'rgba(128,128,128,0)');
      bCtx.fillStyle = bg;
      bCtx.beginPath(); bCtx.arc(x * 0.5, y * 0.5, r * 0.5, 0, Math.PI * 2); bCtx.fill();
    }
  } else if (id === 'mercury') {
    ctx.fillStyle = '#9c958d';
    ctx.fillRect(0, 0, size, size);
    addFineGrain(ctx, bCtx, size, bmpSize, rng, 550);
    drawCratersDual(ctx, bCtx, size, bmpSize, rng, 72, 'rgba(72,66,60,0.56)', 'rgba(228,218,205,0.50)', 10, 40);
    // Sun-baked ray ejecta streaks
    for (let i = 0; i < 18; i++) {
      const cx = rng() * size, cy = rng() * size;
      for (let k = 0; k < 6; k++) {
        const a = rng() * Math.PI * 2;
        ctx.strokeStyle = 'rgba(235,226,214,0.26)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 55, cy + Math.sin(a) * 55); ctx.stroke();
      }
    }
  } else if (id === 'venus') {
    repeatX = 2; repeatY = 2;
    ctx.fillStyle = '#d99338';
    ctx.fillRect(0, 0, size, size);
    drawBandsDual(ctx, bCtx, size, bmpSize, rng, ['#ebb052', '#cc7f28', '#f5cb78', '#b3621a'], 16);
    // Glowing sulfur-lava tectonic fissures
    for (let i = 0; i < 55; i++) {
      const x = rng() * size, y = rng() * size;
      const dx = (rng() - 0.5) * 90, dy = (rng() - 0.5) * 44;
      ctx.strokeStyle = 'rgba(255,96,20,0.58)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx, y + dy); ctx.stroke();
      bCtx.strokeStyle = 'rgba(35,35,35,0.8)';
      bCtx.lineWidth = 2.5;
      bCtx.beginPath(); bCtx.moveTo(x * 0.5, y * 0.5); bCtx.lineTo((x + dx) * 0.5, (y + dy) * 0.5); bCtx.stroke();
    }
  } else if (id === 'moon') {
    ctx.fillStyle = '#a4acc2';
    ctx.fillRect(0, 0, size, size);
    // Dark lunar maria basins + sunlit highland regolith
    for (let i = 0; i < 16; i++) {
      const x = rng() * size, y = rng() * size, r = 36 + rng() * 68;
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, 'rgba(92,98,118,0.42)');
      g.addColorStop(1, 'rgba(92,98,118,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    addFineGrain(ctx, bCtx, size, bmpSize, rng, 620);
    drawCratersDual(ctx, bCtx, size, bmpSize, rng, 68, 'rgba(76,82,102,0.54)', 'rgba(232,238,252,0.52)', 10, 44);
  } else if (id === 'mars') {
    ctx.fillStyle = '#d46538';
    ctx.fillRect(0, 0, size, size);
    drawBandsDual(ctx, bCtx, size, bmpSize, rng, ['#e27848', '#bf5128', '#ed9360', '#9c3b1a'], 10);
    // Valles Marineris canyon rift scratches + rust boulders
    for (let i = 0; i < 24; i++) {
      const x = rng() * size, y = rng() * size, len = 45 + rng() * 85;
      ctx.strokeStyle = 'rgba(105,36,16,0.52)';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + (rng() - 0.5) * 24); ctx.stroke();
      bCtx.strokeStyle = 'rgba(38,38,38,0.75)';
      bCtx.lineWidth = 2.5;
      bCtx.beginPath(); bCtx.moveTo(x * 0.5, y * 0.5); bCtx.lineTo((x + len) * 0.5, y * 0.5); bCtx.stroke();
    }
    drawCratersDual(ctx, bCtx, size, bmpSize, rng, 34, 'rgba(110,42,20,0.45)', 'rgba(248,170,120,0.38)', 10, 32);
  } else if (id === 'jupiter') {
    repeatX = 1; repeatY = 1;
    ctx.fillStyle = '#df9e63';
    ctx.fillRect(0, 0, size, size);
    drawBandsDual(ctx, bCtx, size, bmpSize, rng, ['#f6d9ab', '#cf6e3a', '#e8aa6e', '#b54d24', '#fce7c4', '#d97c43'], 11);
    // Turbulent festoon eddies along cloud belts
    for (let i = 0; i < 42; i++) {
      const x = rng() * size, y = rng() * size;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,244,220,0.45)' : 'rgba(155,65,28,0.42)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, 8 + rng() * 14, 0, Math.PI * 1.4); ctx.stroke();
    }
    // Iconic Great Red Spot!
    const g = ctx.createRadialGradient(296, 304, 10, 296, 304, 68);
    g.addColorStop(0, '#ff7842');
    g.addColorStop(0.50, '#c93818');
    g.addColorStop(0.82, '#f5a670');
    g.addColorStop(1, 'rgba(223,158,99,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(296, 304, 68, 44, 0, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'saturn') {
    repeatX = 1; repeatY = 1;
    ctx.fillStyle = '#e8c77d';
    ctx.fillRect(0, 0, size, size);
    drawBandsDual(ctx, bCtx, size, bmpSize, rng, ['#fae7b8', '#deb86a', '#efd596', '#cfa455', '#fff4d2'], 5);
    addFineGrain(ctx, bCtx, size, bmpSize, rng, 260);
  } else if (id === 'uranus') {
    repeatX = 2; repeatY = 1;
    ctx.fillStyle = '#8ee6ed';
    ctx.fillRect(0, 0, size, size);
    drawBandsDual(ctx, bCtx, size, bmpSize, rng, ['#aef5fa', '#75d8e3', '#ccfaff', '#62c5d4'], 6);
    // Frosted methane ice streaks
    for (let i = 0; i < 48; i++) {
      ctx.fillStyle = 'rgba(235,254,255,0.34)';
      ctx.fillRect(rng() * size, rng() * size, 35 + rng() * 60, 4);
    }
  } else if (id === 'neptune') {
    repeatX = 2; repeatY = 1;
    ctx.fillStyle = '#2862e3';
    ctx.fillRect(0, 0, size, size);
    drawBandsDual(ctx, bCtx, size, bmpSize, rng, ['#3b7eff', '#1c4dc4', '#5ca0ff', '#143999'], 12);
    // High-altitude supersonic white cirrus streaks + Great Dark Spot
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = 'rgba(220,248,255,0.52)';
      ctx.fillRect(rng() * size, rng() * size, 40 + rng() * 88, 4 + rng() * 3);
    }
    ctx.fillStyle = 'rgba(12,26,88,0.55)';
    ctx.beginPath(); ctx.ellipse(220, 280, 52, 30, 0, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'io') {
    ctx.fillStyle = '#ebd03d';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 140; i++) {
      const x = rng() * size, y = rng() * size, r = 10 + rng() * 28;
      ctx.fillStyle = rng() > 0.35 ? 'rgba(240,122,26,0.48)' : 'rgba(255,238,120,0.48)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    // Active glowing volcanic calderas with lava flows & raised crater rims
    for (let i = 0; i < 22; i++) {
      const x = rng() * size, y = rng() * size, r = 10 + rng() * 18;
      ctx.fillStyle = '#2b1208';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff521b';
      ctx.beginPath(); ctx.arc(x, y, r * 0.56, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe047';
      ctx.beginPath(); ctx.arc(x, y, r * 0.25, 0, Math.PI * 2); ctx.fill();

      const bg = bCtx.createRadialGradient(x * 0.5, y * 0.5, 1, x * 0.5, y * 0.5, r * 0.7);
      bg.addColorStop(0, 'rgba(35,35,35,0.85)');
      bg.addColorStop(0.75, 'rgba(230,230,230,0.85)');
      bg.addColorStop(1, 'rgba(128,128,128,0)');
      bCtx.fillStyle = bg;
      bCtx.beginPath(); bCtx.arc(x * 0.5, y * 0.5, r * 0.7, 0, Math.PI * 2); bCtx.fill();
    }
  } else if (id === 'europa') {
    ctx.fillStyle = '#e8f4fd';
    ctx.fillRect(0, 0, size, size);
    addFineGrain(ctx, bCtx, size, bmpSize, rng, 340);
    // Iconic criss-crossing reddish-brown & cobalt cryo-tectonic lineae cracks!
    for (let i = 0; i < 82; i++) {
      const x0 = rng() * size, y0 = rng() * size;
      const x1 = x0 + (rng() - 0.5) * 260, y1 = y0 + (rng() - 0.5) * 260;
      const lw = 2.0 + rng() * 4.2;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(166,104,84,0.48)' : 'rgba(98,162,216,0.58)';
      ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();

      // Highlighted icy ridge flanking each fracture
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x0 + 2, y0 + 2); ctx.lineTo(x1 + 2, y1 + 2); ctx.stroke();

      bCtx.strokeStyle = 'rgba(42,42,42,0.82)';
      bCtx.lineWidth = lw * 0.6;
      bCtx.beginPath(); bCtx.moveTo(x0 * 0.5, y0 * 0.5); bCtx.lineTo(x1 * 0.5, y1 * 0.5); bCtx.stroke();
    }
  } else if (id === 'ganymede') {
    ctx.fillStyle = '#999286';
    ctx.fillRect(0, 0, size, size);
    // Bright grooved ice terrain bands + dark ancient cratered polygons
    for (let i = 0; i < 64; i++) {
      const y = rng() * size;
      const dy = (rng() - 0.5) * 90;
      const bright = i % 2 === 0;
      ctx.strokeStyle = bright ? 'rgba(222,235,242,0.52)' : 'rgba(84,78,70,0.48)';
      ctx.lineWidth = 5 + rng() * 6;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y + dy); ctx.stroke();

      bCtx.strokeStyle = bright ? 'rgba(205,205,205,0.65)' : 'rgba(65,65,65,0.65)';
      bCtx.lineWidth = 3.5;
      bCtx.beginPath(); bCtx.moveTo(0, y * 0.5); bCtx.lineTo(bmpSize, (y + dy) * 0.5); bCtx.stroke();
    }
    drawCratersDual(ctx, bCtx, size, bmpSize, rng, 34, 'rgba(68,64,58,0.50)', 'rgba(215,230,238,0.48)', 10, 32);
  } else if (id === 'titan') {
    repeatX = 2; repeatY = 2;
    ctx.fillStyle = '#de9938';
    ctx.fillRect(0, 0, size, size);
    drawBandsDual(ctx, bCtx, size, bmpSize, rng, ['#f0b95a', '#cc7f24', '#f7cd74', '#b56a1c'], 10);
    // Shimmering dark hydrocarbon lake basins with golden dune shorelines
    for (let i = 0; i < 18; i++) {
      const x = rng() * size, y = rng() * size, rx = 26 + rng() * 38, ry = 16 + rng() * 24, rot = rng() * Math.PI;
      ctx.fillStyle = 'rgba(255,216,132,0.45)';
      ctx.beginPath(); ctx.ellipse(x, y, rx + 5, ry + 5, rot, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(98,56,14,0.56)';
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); ctx.fill();
      bCtx.fillStyle = 'rgba(58,58,58,0.65)';
      bCtx.beginPath(); bCtx.ellipse(x * 0.5, y * 0.5, rx * 0.5, ry * 0.5, rot, 0, Math.PI * 2); bCtx.fill();
    }
  } else if (id === 'pluto') {
    repeatX = 1; repeatY = 1;
    ctx.fillStyle = '#c49078';
    ctx.fillRect(0, 0, size, size);
    addFineGrain(ctx, bCtx, size, bmpSize, rng, 420);
    drawCratersDual(ctx, bCtx, size, bmpSize, rng, 44, 'rgba(116,74,58,0.46)', 'rgba(240,214,196,0.40)', 10, 34);
    // Iconic Tombaugh Regio Icy Heart Plain!
    for (const cx of [256, 128]) {
      ctx.save();
      ctx.translate(cx, 256);
      ctx.fillStyle = '#f9f5f0';
      ctx.beginPath();
      ctx.moveTo(0, 52);
      ctx.bezierCurveTo(-84, 8, -88, -60, -36, -64);
      ctx.bezierCurveTo(-8, -64, 0, -32, 0, -24);
      ctx.bezierCurveTo(0, -32, 8, -64, 36, -64);
      ctx.bezierCurveTo(88, -60, 84, 8, 0, 52);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (id === 'ceres') {
    ctx.fillStyle = '#737885';
    ctx.fillRect(0, 0, size, size);
    addFineGrain(ctx, bCtx, size, bmpSize, rng, 520);
    drawCratersDual(ctx, bCtx, size, bmpSize, rng, 56, 'rgba(60,64,76,0.58)', 'rgba(178,188,205,0.44)', 12, 38);
    // Glowing Occator carbonate salt-crater bowls!
    for (let i = 0; i < 16; i++) {
      const x = rng() * size, y = rng() * size, r = 12 + rng() * 20;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.62, 'rgba(205,248,255,0.88)');
      g.addColorStop(1, 'rgba(205,248,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  } else if (id === 'asteroids') {
    ctx.fillStyle = '#7c7064';
    ctx.fillRect(0, 0, size, size);
    addFineGrain(ctx, bCtx, size, bmpSize, rng, 650);
    drawCratersDual(ctx, bCtx, size, bmpSize, rng, 84, 'rgba(48,42,36,0.62)', 'rgba(186,172,158,0.48)', 8, 34);
  } else if (id === 'comet') {
    ctx.fillStyle = '#4e6c88';
    ctx.fillRect(0, 0, size, size);
    addFineGrain(ctx, bCtx, size, bmpSize, rng, 460);
    drawCratersDual(ctx, bCtx, size, bmpSize, rng, 46, 'rgba(28,44,64,0.56)', 'rgba(195,242,255,0.60)', 10, 34);
    for (let i = 0; i < 42; i++) {
      const x = rng() * size, y = rng() * size;
      const dx = (rng() - 0.5) * 90, dy = (rng() - 0.5) * 90;
      ctx.strokeStyle = 'rgba(148,246,255,0.74)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx, y + dy); ctx.stroke();
      bCtx.strokeStyle = 'rgba(220,220,220,0.75)';
      bCtx.lineWidth = 2;
      bCtx.beginPath(); bCtx.moveTo(x * 0.5, y * 0.5); bCtx.lineTo((x + dx) * 0.5, (y + dy) * 0.5); bCtx.stroke();
    }
  } else if (id === 'nebula') {
    repeatX = 2; repeatY = 2;
    ctx.fillStyle = '#461273';
    ctx.fillRect(0, 0, size, size);
    const cols = ['rgba(236,72,153,0.48)', 'rgba(56,189,248,0.48)', 'rgba(192,132,252,0.48)', 'rgba(250,204,21,0.38)'];
    for (let i = 0; i < 110; i++) {
      const x = rng() * size, y = rng() * size, r = 28 + rng() * 68;
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, cols[i % cols.length]);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 200; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      const s = 1.5 + rng() * 2.5;
      ctx.fillRect(rng() * size, rng() * size, s, s);
    }
  } else if (id === 'phobos') {
    ctx.fillStyle = '#8a6856';
    ctx.fillRect(0, 0, size, size);
    addFineGrain(ctx, bCtx, size, bmpSize, rng, 620);
    // Parallel Phobos Stickney impact grooves!
    for (let i = 0; i < 42; i++) {
      const y = (i / 42) * size;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(66,44,34,0.44)' : 'rgba(202,162,138,0.28)';
      ctx.lineWidth = 3 + rng() * 3.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y + (rng() - 0.5) * 18);
      ctx.stroke();
      bCtx.strokeStyle = 'rgba(46,46,46,0.72)';
      bCtx.lineWidth = 2.2;
      bCtx.beginPath();
      bCtx.moveTo(0, y * 0.5);
      bCtx.lineTo(bmpSize, y * 0.5);
      bCtx.stroke();
    }
    drawCratersDual(ctx, bCtx, size, bmpSize, rng, 64, 'rgba(62,40,32,0.58)', 'rgba(218,176,152,0.46)', 10, 38);
  } else if (id === 'enceladus') {
    ctx.fillStyle = '#f2faff';
    ctx.fillRect(0, 0, size, size);
    addFineGrain(ctx, bCtx, size, bmpSize, rng, 340);
    // Sparkling snow-ice drifts
    for (let i = 0; i < 70; i++) {
      const x = rng() * size, y = rng() * size, r = 16 + rng() * 34;
      ctx.fillStyle = rng() > 0.45 ? 'rgba(255,255,255,0.48)' : 'rgba(182,236,255,0.34)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    // Iconic glowing electric-cyan "Tiger Stripe" tectonic ice fissures!
    for (let i = 0; i < 36; i++) {
      const y0 = rng() * size;
      const dy = (rng() - 0.5) * 70;
      ctx.strokeStyle = 'rgba(14,165,233,0.45)';
      ctx.lineWidth = 7 + rng() * 4;
      ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(size, y0 + dy); ctx.stroke();
      ctx.strokeStyle = 'rgba(103,248,255,0.88)';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(size, y0 + dy); ctx.stroke();
      bCtx.strokeStyle = 'rgba(34,34,34,0.85)';
      bCtx.lineWidth = 3.2;
      bCtx.beginPath(); bCtx.moveTo(0, y0 * 0.5); bCtx.lineTo(bmpSize, (y0 + dy) * 0.5); bCtx.stroke();
    }
  } else if (id === 'triton') {
    ctx.fillStyle = '#e6a8b8';
    ctx.fillRect(0, 0, size, size);
    // Cellular dimpled pink-and-mint "cantaloupe terrain"!
    for (let i = 0; i < 150; i++) {
      const x = rng() * size, y = rng() * size, r = 12 + rng() * 20;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(156,238,228,0.44)' : 'rgba(210,136,158,0.42)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,234,242,0.48)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, r * 0.85, 0, Math.PI * 2); ctx.stroke();
      bCtx.strokeStyle = 'rgba(210,210,210,0.68)';
      bCtx.lineWidth = 1.8;
      bCtx.beginPath(); bCtx.arc(x * 0.5, y * 0.5, r * 0.44, 0, Math.PI * 2); bCtx.stroke();
    }
    // Wind-blown dark nitrogen geyser soot streaks!
    for (let i = 0; i < 32; i++) {
      const x = rng() * size, y = rng() * size, len = 36 + rng() * 64;
      ctx.strokeStyle = 'rgba(54,32,68,0.52)';
      ctx.lineWidth = 3.5 + rng() * 3;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + 10 + rng() * 14); ctx.stroke();
    }
  } else if (id === 'haumea') {
    repeatX = 2; repeatY = 1;
    ctx.fillStyle = '#f2ece9';
    ctx.fillRect(0, 0, size, size);
    drawBandsDual(ctx, bCtx, size, bmpSize, rng, ['#ffffff', '#f5dde6', '#e8d7d3', '#fff7fa'], 7);
    addFineGrain(ctx, bCtx, size, bmpSize, rng, 340);
    // Real-life Haumea signature dark rusty-red mineral patch!
    const rg = ctx.createRadialGradient(256, 256, 12, 256, 256, 86);
    rg.addColorStop(0, 'rgba(158,42,58,0.84)');
    rg.addColorStop(0.55, 'rgba(186,74,88,0.52)');
    rg.addColorStop(1, 'rgba(242,236,233,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.ellipse(256, 256, 92, 58, 0.2, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'pulsar') {
    repeatX = 2; repeatY = 1;
    ctx.fillStyle = '#0c2352';
    ctx.fillRect(0, 0, size, size);
    // Blazing electric-cyan & violet magnetic plasma bands on compact neutron star core
    drawBandsDual(ctx, bCtx, size, bmpSize, rng, ['#7df9ff', '#22d3ee', '#e0fbff', '#818cf8', '#c084fc'], 14);
    for (let i = 0; i < 60; i++) {
      const x = rng() * size, y = rng() * size, r = 8 + rng() * 20;
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.92)');
      g.addColorStop(0.6, 'rgba(56,242,255,0.45)');
      g.addColorStop(1, 'rgba(56,242,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  } else if (id === 'blackhole') {
    repeatX = 1; repeatY = 1;
    ctx.fillStyle = '#05060b';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 48; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(105,46,185,0.24)' : 'rgba(255,140,36,0.18)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, 34 + i * 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#8894a8';
    ctx.fillRect(0, 0, size, size);
  }

  return {
    albedo: finalizeTex(canvas, { repeatX, repeatY, isColor: true }),
    bump: finalizeTex(bmp.canvas, { repeatX, repeatY, isColor: false }),
  };
}

function bakeWoodTextures() {
  const size = 256;
  const alb = makeCanvas(size, size);
  const bmp = makeCanvas(size, size);
  const rng = mulberry32(303);

  const plankH = size / 4;
  for (let row = 0; row < 4; row++) {
    const y0 = row * plankH;
    alb.ctx.fillStyle = row % 2 === 0 ? '#cc8b4e' : '#b8763c';
    alb.ctx.fillRect(0, y0, size, plankH);
    bmp.ctx.fillStyle = '#929292';
    bmp.ctx.fillRect(0, y0, size, plankH);

    for (let g = 0; g < 18; g++) {
      const gy = y0 + 4 + rng() * (plankH - 8);
      alb.ctx.strokeStyle = rng() > 0.5 ? 'rgba(128,70,28,0.36)' : 'rgba(240,185,124,0.30)';
      alb.ctx.lineWidth = 1.5 + rng() * 1.5;
      alb.ctx.beginPath();
      alb.ctx.moveTo(0, gy);
      alb.ctx.bezierCurveTo(size * 0.33, gy + (rng() - 0.5) * 6, size * 0.66, gy + (rng() - 0.5) * 6, size, gy);
      alb.ctx.stroke();

      bmp.ctx.strokeStyle = 'rgba(110,110,110,0.45)';
      bmp.ctx.lineWidth = 1.5;
      bmp.ctx.beginPath();
      bmp.ctx.moveTo(0, gy);
      bmp.ctx.lineTo(size, gy);
      bmp.ctx.stroke();
    }

    alb.ctx.fillStyle = '#5c3317';
    alb.ctx.fillRect(0, y0, size, 4);
    bmp.ctx.fillStyle = '#303030';
    bmp.ctx.fillRect(0, y0, size, 4);

    for (const bx of [22, size - 22]) {
      alb.ctx.fillStyle = '#475569';
      alb.ctx.beginPath(); alb.ctx.arc(bx, y0 + plankH * 0.5, 4, 0, Math.PI * 2); alb.ctx.fill();
      bmp.ctx.fillStyle = '#dcdcdc';
      bmp.ctx.beginPath(); bmp.ctx.arc(bx, y0 + plankH * 0.5, 4, 0, Math.PI * 2); bmp.ctx.fill();
    }
  }

  return {
    woodAlbedo: finalizeTex(alb.canvas, { repeatX: 1, repeatY: 4, isColor: true }),
    woodBump: finalizeTex(bmp.canvas, { repeatX: 1, repeatY: 4, isColor: false }),
  };
}

function bakeCaveTextures() {
  const size = 256;
  const alb = makeCanvas(size, size);
  const bmp = makeCanvas(size, size);
  const rng = mulberry32(404);

  alb.ctx.fillStyle = '#c8c2ba';
  alb.ctx.fillRect(0, 0, size, size);
  bmp.ctx.fillStyle = '#808080';
  bmp.ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 10) {
    const bright = 160 + Math.floor(Math.sin(y * 0.14) * 32 + (rng() - 0.5) * 28);
    alb.ctx.fillStyle = `rgb(${bright},${bright - 6},${bright - 12})`;
    alb.ctx.beginPath();
    alb.ctx.moveTo(0, y);
    for (let x = 0; x <= size; x += 32) {
      alb.ctx.lineTo(x, y + Math.sin((x / size) * Math.PI * 2 + y * 0.08) * 5);
    }
    alb.ctx.lineTo(size, y + 12);
    alb.ctx.lineTo(0, y + 12);
    alb.ctx.fill();

    const bv = 100 + Math.floor(Math.sin(y * 0.18) * 45 + rng() * 35);
    bmp.ctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bmp.ctx.fillRect(0, y, size, 8);
  }

  for (let i = 0; i < 72; i++) {
    const x0 = rng() * size, y0 = rng() * size;
    const dx = (rng() - 0.5) * 65, dy = (rng() - 0.5) * 24;
    alb.ctx.strokeStyle = 'rgba(72,66,60,0.48)';
    alb.ctx.lineWidth = 1.5 + rng() * 2;
    alb.ctx.beginPath(); alb.ctx.moveTo(x0, y0); alb.ctx.lineTo(x0 + dx, y0 + dy); alb.ctx.stroke();

    bmp.ctx.strokeStyle = 'rgba(35,35,35,0.78)';
    bmp.ctx.lineWidth = 2 + rng() * 2;
    bmp.ctx.beginPath(); bmp.ctx.moveTo(x0, y0); bmp.ctx.lineTo(x0 + dx, y0 + dy); bmp.ctx.stroke();
  }

  return {
    caveAlbedo: finalizeTex(alb.canvas, { repeatX: 3, repeatY: 3, isColor: true }),
    caveBump: finalizeTex(bmp.canvas, { repeatX: 3, repeatY: 3, isColor: false }),
  };
}

function bakeWaterAndMudTextures() {
  const wSize = 256;
  const mSize = 128;
  const rng = mulberry32(505);

  const wAlb = makeCanvas(wSize, wSize);
  const wBmp = makeCanvas(wSize, wSize);
  wAlb.ctx.fillStyle = '#d4f6ff';
  wAlb.ctx.fillRect(0, 0, wSize, wSize);
  wBmp.ctx.fillStyle = '#808080';
  wBmp.ctx.fillRect(0, 0, wSize, wSize);

  for (let i = 0; i < 65; i++) {
    const x = rng() * wSize, y = rng() * wSize, r = 14 + rng() * 28;
    for (const ox of [0, -wSize, wSize]) {
      for (const oy of [0, -wSize, wSize]) {
        wAlb.ctx.strokeStyle = 'rgba(255,255,255,0.54)';
        wAlb.ctx.lineWidth = 2.5;
        wAlb.ctx.beginPath(); wAlb.ctx.ellipse(x + ox, y + oy, r, r * 0.65, 0.3, 0, Math.PI * 2); wAlb.ctx.stroke();

        wBmp.ctx.strokeStyle = 'rgba(182,182,182,0.48)';
        wBmp.ctx.lineWidth = 3;
        wBmp.ctx.beginPath(); wBmp.ctx.ellipse(x + ox, y + oy, r, r * 0.65, 0.3, 0, Math.PI * 2); wBmp.ctx.stroke();
      }
    }
  }

  const mAlb = makeCanvas(mSize, mSize);
  const mBmp = makeCanvas(mSize, mSize);
  mAlb.ctx.fillStyle = '#4e2f1b';
  mAlb.ctx.fillRect(0, 0, mSize, mSize);
  mBmp.ctx.fillStyle = '#808080';
  mBmp.ctx.fillRect(0, 0, mSize, mSize);

  for (let i = 0; i < 36; i++) {
    const x = rng() * mSize, y = rng() * mSize, r = 6 + rng() * 14;
    mAlb.ctx.fillStyle = rng() > 0.4 ? 'rgba(104,64,36,0.5)' : 'rgba(52,30,16,0.55)';
    mAlb.ctx.beginPath(); mAlb.ctx.arc(x, y, r, 0, Math.PI * 2); mAlb.ctx.fill();

    mBmp.ctx.fillStyle = rng() > 0.5 ? 'rgba(155,155,155,0.5)' : 'rgba(55,55,55,0.5)';
    mBmp.ctx.beginPath(); mBmp.ctx.arc(x, y, r * 0.85, 0, Math.PI * 2); mBmp.ctx.fill();
  }

  return {
    waterAlbedo: finalizeTex(wAlb.canvas, { repeatX: 2, repeatY: 2, isColor: true }),
    waterBump: finalizeTex(wBmp.canvas, { repeatX: 2, repeatY: 2, isColor: false }),
    mudAlbedo: finalizeTex(mAlb.canvas, { repeatX: 1, repeatY: 2, isColor: true }),
    mudBump: finalizeTex(mBmp.canvas, { repeatX: 1, repeatY: 2, isColor: false }),
  };
}

function bakeMiscTextures() {
  const sh = makeCanvas(128, 128);
  const grad = sh.ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
  grad.addColorStop(0, 'rgba(16, 12, 8, 0.72)');
  grad.addColorStop(0.55, 'rgba(16, 12, 8, 0.36)');
  grad.addColorStop(1, 'rgba(16, 12, 8, 0.0)');
  sh.ctx.fillStyle = grad;
  sh.ctx.fillRect(0, 0, 128, 128);

  const fb = makeCanvas(128, 128);
  const rng = mulberry32(606);
  fb.ctx.fillStyle = '#808080';
  fb.ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 180; i++) {
    const v = 90 + Math.floor(rng() * 90);
    fb.ctx.fillStyle = `rgb(${v},${v},${v})`;
    fb.ctx.beginPath(); fb.ctx.arc(rng() * 128, rng() * 128, 4 + rng() * 9, 0, Math.PI * 2); fb.ctx.fill();
  }

  return {
    contactShadow: finalizeTex(sh.canvas, { clamp: true, isColor: true }),
    foliageBump: finalizeTex(fb.canvas, { repeatX: 2, repeatY: 2, isColor: false }),
  };
}

export function createTextureLibrary() {
  const shared = {
    ...bakeTrackTextures(),
    ...bakeWoodTextures(),
    ...bakeCaveTextures(),
    ...bakeWaterAndMudTextures(),
    ...bakeMiscTextures(),
  };

  // LRU cache of at most 2 celestial body terrain pairs (active world + transition preview)
  // so total active GPU texture memory stays strictly modest even after visiting all 20 worlds!
  const terrainCache = new Map();
  const MAX_CACHED_BODIES = 2;

  const getTerrainPair = (id) => {
    if (terrainCache.has(id)) {
      const existing = terrainCache.get(id);
      // Refresh LRU position
      terrainCache.delete(id);
      terrainCache.set(id, existing);
      return existing;
    }
    const pair = bakeBodyTerrainPair(id);
    terrainCache.set(id, pair);
    while (terrainCache.size > MAX_CACHED_BODIES) {
      const oldestKey = terrainCache.keys().next().value;
      const oldest = terrainCache.get(oldestKey);
      if (oldest) {
        if (oldest.albedo) oldest.albedo.dispose();
        if (oldest.bump) oldest.bump.dispose();
      }
      terrainCache.delete(oldestKey);
    }
    return pair;
  };

  const getTerrainTexture = (id) => getTerrainPair(id).albedo;
  const getTerrainBump = (id) => getTerrainPair(id).bump;

  // Pre-warm Earth so initial render has zero stutter
  getTerrainPair('earth');

  const getMemoryStats = (activeBodyId = null) => {
    let maxTexSize = 0;
    let sharedBytes = 0;
    const sharedList = Object.values(shared);
    for (const t of sharedList) {
      if (t && t.image) {
        maxTexSize = Math.max(maxTexSize, t.image.width || 0, t.image.height || 0);
        sharedBytes += texBytesWithMipmaps(t);
      }
    }
    let bodyBytes = 0;
    if (activeBodyId && terrainCache.has(activeBodyId)) {
      const pair = terrainCache.get(activeBodyId);
      for (const t of [pair.albedo, pair.bump]) {
        if (t && t.image) {
          maxTexSize = Math.max(maxTexSize, t.image.width || 0, t.image.height || 0);
          bodyBytes += texBytesWithMipmaps(t);
        }
      }
    }
    let cachedBodyBytes = 0;
    for (const pair of terrainCache.values()) {
      cachedBodyBytes += texBytesWithMipmaps(pair.albedo) + texBytesWithMipmaps(pair.bump);
    }
    return {
      maxTextureSize: maxTexSize,
      perWorldTextureMB: Math.round(((sharedBytes + bodyBytes) / (1024 * 1024)) * 100) / 100,
      totalCachedTextureMB: Math.round(((sharedBytes + cachedBodyBytes) / (1024 * 1024)) * 100) / 100,
    };
  };

  return {
    ...shared,
    terrainBump: getTerrainBump('earth'),
    getTerrainTexture,
    getTerrainBump,
    getMemoryStats,
  };
}
