import * as THREE from '../vendor/three.module.min.js';
import { mulberry32 } from './geo-utils.js';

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

/**
 * Generates a bright procedural studio/sky environment map via PMREMGenerator
 * so clearcoat vehicle paint, chrome badges, alloy rims, and water gleam with reflections.
 */
export function createStudioEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  const domeGeo = new THREE.SphereGeometry(20, 24, 16);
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
  const rgh = makeCanvas(w, h);
  const rng = mulberry32(101);

  alb.ctx.fillStyle = '#e8dfd4';
  alb.ctx.fillRect(0, 0, w, h);
  bmp.ctx.fillStyle = '#808080';
  bmp.ctx.fillRect(0, 0, w, h);
  rgh.ctx.fillStyle = '#dedede';
  rgh.ctx.fillRect(0, 0, w, h);

  const bermW = Math.floor(w * 0.14);
  for (const [x0, x1] of [[0, bermW], [w - bermW, w]]) {
    const grad = alb.ctx.createLinearGradient(x0, 0, x1, 0);
    if (x0 === 0) {
      grad.addColorStop(0, '#afa192');
      grad.addColorStop(1, 'rgba(232, 223, 212, 0)');
    } else {
      grad.addColorStop(0, 'rgba(232, 223, 212, 0)');
      grad.addColorStop(1, '#afa192');
    }
    alb.ctx.fillStyle = grad;
    alb.ctx.fillRect(x0, 0, bermW, h);

    const bGrad = bmp.ctx.createLinearGradient(x0, 0, x1, 0);
    if (x0 === 0) {
      bGrad.addColorStop(0, '#b5b5b5');
      bGrad.addColorStop(1, 'rgba(128,128,128,0)');
    } else {
      bGrad.addColorStop(0, 'rgba(128,128,128,0)');
      bGrad.addColorStop(1, '#b5b5b5');
    }
    bmp.ctx.fillStyle = bGrad;
    bmp.ctx.fillRect(x0, 0, bermW, h);
  }

  for (const rutU of [0.33, 0.67]) {
    const cx = w * rutU;
    const rw = w * 0.11;
    const gA = alb.ctx.createLinearGradient(cx - rw, 0, cx + rw, 0);
    gA.addColorStop(0, 'rgba(180,164,148,0)');
    gA.addColorStop(0.5, 'rgba(165,148,132,0.55)');
    gA.addColorStop(1, 'rgba(180,164,148,0)');
    alb.ctx.fillStyle = gA;
    alb.ctx.fillRect(cx - rw, 0, rw * 2, h);

    const gB = bmp.ctx.createLinearGradient(cx - rw, 0, cx + rw, 0);
    gB.addColorStop(0, 'rgba(70,70,70,0)');
    gB.addColorStop(0.5, 'rgba(56,56,56,0.75)');
    gB.addColorStop(1, 'rgba(70,70,70,0)');
    bmp.ctx.fillStyle = gB;
    bmp.ctx.fillRect(cx - rw, 0, rw * 2, h);

    const gR = rgh.ctx.createLinearGradient(cx - rw, 0, cx + rw, 0);
    gR.addColorStop(0, 'rgba(148,148,148,0)');
    gR.addColorStop(0.5, 'rgba(138,138,138,0.85)');
    gR.addColorStop(1, 'rgba(148,148,148,0)');
    rgh.ctx.fillStyle = gR;
    rgh.ctx.fillRect(cx - rw, 0, rw * 2, h);

    bmp.ctx.fillStyle = 'rgba(42,42,42,0.45)';
    alb.ctx.fillStyle = 'rgba(145,128,112,0.28)';
    for (let y = 0; y < h; y += 16) {
      bmp.ctx.fillRect(cx - 14, y + 2, 11, 5);
      bmp.ctx.fillRect(cx + 3, y + 9, 11, 5);
      alb.ctx.fillRect(cx - 14, y + 2, 11, 5);
      alb.ctx.fillRect(cx + 3, y + 9, 11, 5);
    }
  }

  for (let i = 0; i < 420; i++) {
    const px = rng() * w;
    const py = rng() * h;
    const pr = 1.2 + rng() * 3.4;
    const onBerm = px < bermW * 1.1 || px > w - bermW * 1.1;
    const shade = onBerm ? 140 + Math.floor(rng() * 55) : 175 + Math.floor(rng() * 55);
    const col = `rgb(${shade},${shade - 8},${shade - 18})`;
    const bShade = onBerm ? 175 + Math.floor(rng() * 55) : 138 + Math.floor(rng() * 42);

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

function drawCraters(ctx, size, rng, count, darkRgba, rimRgba, minR = 8, maxR = 22) {
  for (let i = 0; i < count; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = minR + rng() * (maxR - minR);
    const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
    g.addColorStop(0, darkRgba);
    g.addColorStop(0.75, darkRgba);
    g.addColorStop(0.92, rimRgba);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBands(ctx, size, rng, palette, swirlAmp = 5) {
  const step = 12;
  for (let y = 0; y < size; y += step) {
    const col = palette[(Math.floor(y / step) + Math.floor(rng() * 2)) % palette.length];
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= size; x += 16) {
      ctx.lineTo(x, y + Math.sin((x / size) * Math.PI * 4 + y * 0.08) * swirlAmp);
    }
    ctx.lineTo(size, y + step + 4);
    ctx.lineTo(0, y + step + 4);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Lazily bakes a bespoke procedural Canvas2D terrain texture for any of the 20 celestial bodies!
 */
function bakeBodyTerrain(id) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  let seed = 700;
  for (let i = 0; i < id.length; i++) seed = (seed * 31 + id.charCodeAt(i)) >>> 0;
  const rng = mulberry32(seed);

  let repeatX = 4;
  let repeatY = 3;

  if (id === 'earth') {
    repeatX = 10; repeatY = 7;
    ctx.fillStyle = '#5da838';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 320; i++) {
      const x = rng() * size, y = rng() * size, r = 8 + rng() * 18;
      ctx.fillStyle = rng() > 0.45 ? 'rgba(116,196,68,0.24)' : 'rgba(62,130,40,0.22)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 420; i++) {
      const x = rng() * size, y = rng() * size;
      ctx.strokeStyle = rng() > 0.5 ? 'rgba(148,220,88,0.5)' : 'rgba(54,116,36,0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rng() - 0.5) * 6, y - 6 - rng() * 6); ctx.stroke();
    }
  } else if (id === 'sun') {
    repeatX = 3; repeatY = 2;
    ctx.fillStyle = '#ff7b00';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 240; i++) {
      const x = rng() * size, y = rng() * size, r = 6 + rng() * 18;
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, rng() > 0.25 ? 'rgba(255,244,158,0.75)' : 'rgba(180,42,0,0.6)');
      g.addColorStop(1, 'rgba(255,120,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  } else if (id === 'mercury') {
    ctx.fillStyle = '#9c958d';
    ctx.fillRect(0, 0, size, size);
    drawCraters(ctx, size, rng, 55, 'rgba(82,76,70,0.52)', 'rgba(218,208,196,0.45)', 6, 22);
  } else if (id === 'venus') {
    repeatX = 2; repeatY = 2;
    ctx.fillStyle = '#d99338';
    ctx.fillRect(0, 0, size, size);
    drawBands(ctx, size, rng, ['#e8aa4a', '#cf842b', '#f2c46d', '#b8681f'], 9);
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = 'rgba(255,95,20,0.45)';
      ctx.lineWidth = 2;
      const x = rng() * size, y = rng() * size;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rng() - 0.5) * 40, y + (rng() - 0.5) * 20); ctx.stroke();
    }
  } else if (id === 'moon') {
    ctx.fillStyle = '#9ea6bc';
    ctx.fillRect(0, 0, size, size);
    drawCraters(ctx, size, rng, 48, 'rgba(92,98,120,0.48)', 'rgba(218,226,245,0.42)', 7, 24);
  } else if (id === 'mars') {
    ctx.fillStyle = '#d46538';
    ctx.fillRect(0, 0, size, size);
    drawBands(ctx, size, rng, ['#df7344', '#bf532a', '#e88b58', '#9e3e1c'], 6);
    drawCraters(ctx, size, rng, 28, 'rgba(110,42,20,0.42)', 'rgba(242,160,112,0.35)', 6, 18);
  } else if (id === 'jupiter') {
    repeatX = 1; repeatY = 1;
    ctx.fillStyle = '#df9e63';
    ctx.fillRect(0, 0, size, size);
    drawBands(ctx, size, rng, ['#f2d2a2', '#cf6e3a', '#e6a86c', '#b85028', '#fae2bc', '#d97c43'], 6);
    // Iconic Great Red Spot!
    const g = ctx.createRadialGradient(148, 152, 5, 148, 152, 34);
    g.addColorStop(0, '#ff6b35');
    g.addColorStop(0.55, '#c93818');
    g.addColorStop(0.85, '#f29f66');
    g.addColorStop(1, 'rgba(223,158,99,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(148, 152, 34, 22, 0, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'saturn') {
    repeatX = 1; repeatY = 1;
    ctx.fillStyle = '#e8c77d';
    ctx.fillRect(0, 0, size, size);
    drawBands(ctx, size, rng, ['#f7e3b0', '#deb86a', '#ebd08f', '#cfa455', '#fff0c7'], 3);
  } else if (id === 'uranus') {
    repeatX = 2; repeatY = 1;
    ctx.fillStyle = '#8ee6ed';
    ctx.fillRect(0, 0, size, size);
    drawBands(ctx, size, rng, ['#a6f2f7', '#75d8e3', '#c2f8fc', '#66c9d6'], 3);
  } else if (id === 'neptune') {
    repeatX = 2; repeatY = 1;
    ctx.fillStyle = '#2b66e6';
    ctx.fillRect(0, 0, size, size);
    drawBands(ctx, size, rng, ['#3b7eff', '#1c4dc4', '#5ca0ff', '#163ea3'], 7);
    // White supersonic methane storm streaks
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = 'rgba(220,245,255,0.45)';
      ctx.fillRect(rng() * size, rng() * size, 26 + rng() * 44, 3);
    }
  } else if (id === 'io') {
    ctx.fillStyle = '#ebd03d';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 90; i++) {
      const x = rng() * size, y = rng() * size, r = 5 + rng() * 14;
      ctx.fillStyle = rng() > 0.35 ? 'rgba(240,122,26,0.45)' : 'rgba(255,235,120,0.45)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    // Active glowing volcanic calderas
    for (let i = 0; i < 16; i++) {
      const x = rng() * size, y = rng() * size, r = 5 + rng() * 9;
      ctx.fillStyle = '#2d140a';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff521b';
      ctx.beginPath(); ctx.arc(x, y, r * 0.52, 0, Math.PI * 2); ctx.fill();
    }
  } else if (id === 'europa') {
    ctx.fillStyle = '#e6f3fc';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 55; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(130,175,212,0.58)' : 'rgba(166,112,92,0.42)';
      ctx.lineWidth = 1.5 + rng() * 2.5;
      ctx.beginPath();
      const x0 = rng() * size, y0 = rng() * size;
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + (rng() - 0.5) * 140, y0 + (rng() - 0.5) * 140);
      ctx.stroke();
    }
  } else if (id === 'ganymede') {
    ctx.fillStyle = '#999286';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 42; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(218,226,232,0.48)' : 'rgba(92,86,78,0.45)';
      ctx.lineWidth = 3 + rng() * 3;
      const y = rng() * size;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y + (rng() - 0.5) * 50); ctx.stroke();
    }
    drawCraters(ctx, size, rng, 22, 'rgba(72,68,62,0.45)', 'rgba(205,215,222,0.42)', 6, 16);
  } else if (id === 'titan') {
    repeatX = 2; repeatY = 2;
    ctx.fillStyle = '#de9938';
    ctx.fillRect(0, 0, size, size);
    drawBands(ctx, size, rng, ['#ebb152', '#cc7f24', '#f5c76b', '#b56a1c'], 5);
    // Dark shimmering methane lake basins
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = 'rgba(110,66,18,0.45)';
      ctx.beginPath(); ctx.ellipse(rng() * size, rng() * size, 16 + rng() * 20, 10 + rng() * 14, rng(), 0, Math.PI * 2); ctx.fill();
    }
  } else if (id === 'pluto') {
    // 1x1 wrap so Tombaugh Regio icy Heart shines unmistakably on the visible face!
    repeatX = 1; repeatY = 1;
    ctx.fillStyle = '#c49078';
    ctx.fillRect(0, 0, size, size);
    drawCraters(ctx, size, rng, 34, 'rgba(116,74,58,0.42)', 'rgba(235,208,190,0.35)', 6, 18);
    // Iconic Icy Heart Plain (Tombaugh Regio) painted at front hemisphere UV!
    for (const cx of [128, 64]) {
      ctx.save();
      ctx.translate(cx, 128);
      ctx.fillStyle = '#f7f3ee';
      ctx.beginPath();
      ctx.moveTo(0, 26);
      ctx.bezierCurveTo(-42, 4, -44, -30, -18, -32);
      ctx.bezierCurveTo(-4, -32, 0, -16, 0, -12);
      ctx.bezierCurveTo(0, -16, 4, -32, 18, -32);
      ctx.bezierCurveTo(44, -30, 42, 4, 0, 26);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (id === 'ceres') {
    ctx.fillStyle = '#737885';
    ctx.fillRect(0, 0, size, size);
    drawCraters(ctx, size, rng, 40, 'rgba(66,70,82,0.55)', 'rgba(170,180,196,0.4)', 7, 20);
    // Bright Occator salt-crater bowls!
    for (let i = 0; i < 12; i++) {
      const x = rng() * size, y = rng() * size, r = 6 + rng() * 10;
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.65, 'rgba(205,248,255,0.85)');
      g.addColorStop(1, 'rgba(205,248,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  } else if (id === 'asteroids') {
    ctx.fillStyle = '#7c7064';
    ctx.fillRect(0, 0, size, size);
    drawCraters(ctx, size, rng, 65, 'rgba(54,48,42,0.58)', 'rgba(176,162,148,0.42)', 5, 18);
  } else if (id === 'comet') {
    ctx.fillStyle = '#4e6c88';
    ctx.fillRect(0, 0, size, size);
    drawCraters(ctx, size, rng, 36, 'rgba(32,48,68,0.52)', 'rgba(185,238,255,0.55)', 6, 18);
    for (let i = 0; i < 28; i++) {
      ctx.strokeStyle = 'rgba(140,242,255,0.68)';
      ctx.lineWidth = 2;
      const x = rng() * size, y = rng() * size;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rng() - 0.5) * 48, y + (rng() - 0.5) * 48); ctx.stroke();
    }
  } else if (id === 'nebula') {
    repeatX = 2; repeatY = 2;
    ctx.fillStyle = '#4a1478';
    ctx.fillRect(0, 0, size, size);
    const cols = ['rgba(236,72,153,0.45)', 'rgba(56,189,248,0.45)', 'rgba(192,132,252,0.45)', 'rgba(250,204,21,0.35)'];
    for (let i = 0; i < 75; i++) {
      const x = rng() * size, y = rng() * size, r = 16 + rng() * 34;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, cols[i % cols.length]);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(rng() * size, rng() * size, 2, 2);
    }
  } else if (id === 'blackhole') {
    repeatX = 1; repeatY = 1;
    ctx.fillStyle = '#06070d';
    ctx.fillRect(0, 0, size, size);
    // Subtle dark relativistic swirl
    for (let i = 0; i < 36; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(90,42,165,0.22)' : 'rgba(255,140,36,0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, 25 + i * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#8894a8';
    ctx.fillRect(0, 0, size, size);
  }

  return finalizeTex(canvas, { repeatX, repeatY, isColor: true });
}

function bakeTerrainBump() {
  const size = 256;
  const rng = mulberry32(202);
  const bmp = makeCanvas(size, size);
  bmp.ctx.fillStyle = '#808080';
  bmp.ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 500; i++) {
    const v = 90 + Math.floor(rng() * 80);
    bmp.ctx.fillStyle = `rgb(${v},${v},${v})`;
    bmp.ctx.beginPath();
    bmp.ctx.arc(rng() * size, rng() * size, 2 + rng() * 6, 0, Math.PI * 2);
    bmp.ctx.fill();
  }
  return finalizeTex(bmp.canvas, { repeatX: 10, repeatY: 7, isColor: false });
}

function bakeWoodTextures() {
  const size = 256;
  const alb = makeCanvas(size, size);
  const bmp = makeCanvas(size, size);
  const rng = mulberry32(303);

  const plankH = size / 4;
  for (let row = 0; row < 4; row++) {
    const y0 = row * plankH;
    alb.ctx.fillStyle = row % 2 === 0 ? '#c9884c' : '#b8763c';
    alb.ctx.fillRect(0, y0, size, plankH);
    bmp.ctx.fillStyle = '#929292';
    bmp.ctx.fillRect(0, y0, size, plankH);

    for (let g = 0; g < 16; g++) {
      const gy = y0 + 4 + rng() * (plankH - 8);
      alb.ctx.strokeStyle = rng() > 0.5 ? 'rgba(130,72,30,0.34)' : 'rgba(235,180,120,0.28)';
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
      alb.ctx.beginPath();
      alb.ctx.arc(bx, y0 + plankH * 0.5, 4, 0, Math.PI * 2);
      alb.ctx.fill();
      bmp.ctx.fillStyle = '#dcdcdc';
      bmp.ctx.beginPath();
      bmp.ctx.arc(bx, y0 + plankH * 0.5, 4, 0, Math.PI * 2);
      bmp.ctx.fill();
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

  for (let i = 0; i < 65; i++) {
    const x0 = rng() * size, y0 = rng() * size;
    const dx = (rng() - 0.5) * 65, dy = (rng() - 0.5) * 24;
    alb.ctx.strokeStyle = 'rgba(72,66,60,0.45)';
    alb.ctx.lineWidth = 1.5 + rng() * 2;
    alb.ctx.beginPath(); alb.ctx.moveTo(x0, y0); alb.ctx.lineTo(x0 + dx, y0 + dy); alb.ctx.stroke();

    bmp.ctx.strokeStyle = 'rgba(35,35,35,0.75)';
    bmp.ctx.lineWidth = 2 + rng() * 2;
    bmp.ctx.beginPath(); bmp.ctx.moveTo(x0, y0); bmp.ctx.lineTo(x0 + dx, y0 + dy); bmp.ctx.stroke();
  }

  return {
    caveAlbedo: finalizeTex(alb.canvas, { repeatX: 3, repeatY: 3, isColor: true }),
    caveBump: finalizeTex(bmp.canvas, { repeatX: 3, repeatY: 3, isColor: false }),
  };
}

function bakeWaterAndMudTextures() {
  const size = 256;
  const rng = mulberry32(505);

  const wAlb = makeCanvas(size, size);
  const wBmp = makeCanvas(size, size);
  wAlb.ctx.fillStyle = '#d4f6ff';
  wAlb.ctx.fillRect(0, 0, size, size);
  wBmp.ctx.fillStyle = '#808080';
  wBmp.ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 60; i++) {
    const x = rng() * size, y = rng() * size, r = 14 + rng() * 28;
    for (const ox of [0, -size, size]) {
      for (const oy of [0, -size, size]) {
        wAlb.ctx.strokeStyle = 'rgba(255,255,255,0.52)';
        wAlb.ctx.lineWidth = 2.5;
        wAlb.ctx.beginPath(); wAlb.ctx.ellipse(x + ox, y + oy, r, r * 0.65, 0.3, 0, Math.PI * 2); wAlb.ctx.stroke();

        wBmp.ctx.strokeStyle = 'rgba(180,180,180,0.45)';
        wBmp.ctx.lineWidth = 3;
        wBmp.ctx.beginPath(); wBmp.ctx.ellipse(x + ox, y + oy, r, r * 0.65, 0.3, 0, Math.PI * 2); wBmp.ctx.stroke();
      }
    }
  }

  const mAlb = makeCanvas(size, size);
  const mBmp = makeCanvas(size, size);
  mAlb.ctx.fillStyle = '#4e2f1b';
  mAlb.ctx.fillRect(0, 0, size, size);
  mBmp.ctx.fillStyle = '#808080';
  mBmp.ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 48; i++) {
    const x = rng() * size, y = rng() * size, r = 10 + rng() * 24;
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
  const terrainCache = new Map();
  const getTerrainTexture = (id) => {
    if (!terrainCache.has(id)) {
      terrainCache.set(id, bakeBodyTerrain(id));
    }
    return terrainCache.get(id);
  };
  // Pre-warm Earth so initial render has zero stutter
  getTerrainTexture('earth');

  return {
    ...bakeTrackTextures(),
    terrainBump: bakeTerrainBump(),
    getTerrainTexture,
    ...bakeWoodTextures(),
    ...bakeCaveTextures(),
    ...bakeWaterAndMudTextures(),
    ...bakeMiscTextures(),
  };
}
