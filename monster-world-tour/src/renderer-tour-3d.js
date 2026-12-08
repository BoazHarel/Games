import * as THREE from '../vendor/three.module.min.js';
import {
  FIREWORK_POOL_SIZE,
  GEO_GATE_ARCH_COUNT,
  LOGO_HUNT_TARGET_COUNT,
  SMOKE_POOL_SIZE,
  STADIUM_RAMPS,
} from './driving-sim.js';
import { paintEarthCanvas } from './world-map.js';
import { paintFlagBannerCanvas } from './flag-art.js';
import { buildStadiumTheme } from './stadium-theme.js';
import { computeVisualPinCoords } from './world-cup.js';

const SPOTLIGHT_IDS = new Set(['IT', 'JP', 'SE', 'US', 'BR', 'AU']);

const DEG2RAD = Math.PI / 180;

function countGeometryTriangles(geo) {
  if (!geo) return 0;
  if (geo.index) return geo.index.count / 3;
  const pos = geo.attributes.position;
  return pos ? pos.count / 3 : 0;
}

function countGroupTriangles(root) {
  let total = 0;
  root.traverse((obj) => {
    if (obj.isMesh && obj.geometry) {
      const mult = obj.isInstancedMesh ? obj.count : 1;
      total += countGeometryTriangles(obj.geometry) * mult;
    }
  });
  return Math.round(total);
}

function createEarthTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  paintEarthCanvas(c);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function latLonToVec3(latDeg, lonDeg, radius, out) {
  const phi = (90 - latDeg) * DEG2RAD;
  const theta = (lonDeg + 180) * DEG2RAD;
  out.set(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
  return out;
}

function createRampGeometry(width, length, height) {
  const hw = width / 2;
  const hl = length / 2;
  const positions = new Float32Array([
    -hl, 0, -hw,  hl, height, -hw,  hl, height, hw,
    -hl, 0, -hw,  hl, height, hw,  -hl, 0, hw,
    hl, 0, -hw,   hl, 0, hw,        hl, height, hw,
    hl, 0, -hw,   hl, height, hw,   hl, height, -hw,
    -hl, 0, -hw,  hl, 0, -hw,       hl, height, -hw,
    -hl, 0, hw,   hl, height, hw,   hl, 0, hw,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildMonsterTruck() {
  const truckGroup = new THREE.Group();
  const bodyGroup = new THREE.Group();
  truckGroup.add(bodyGroup);

  const matHood = new THREE.MeshLambertMaterial({ color: '#16a34a' });
  const matCab = new THREE.MeshLambertMaterial({ color: '#f8fafc' });
  const matBed = new THREE.MeshLambertMaterial({ color: '#e11d48' });
  const matGlass = new THREE.MeshLambertMaterial({ color: '#38bdf8' });
  const matGold = new THREE.MeshLambertMaterial({ color: '#facc15' });
  const matDark = new THREE.MeshLambertMaterial({ color: '#1e293b' });
  const matTire = new THREE.MeshLambertMaterial({ color: '#111827' });
  const matFlame = new THREE.MeshBasicMaterial({ color: '#fb923c' });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.38, 1.55), matDark);
  chassis.position.set(0, 1.12, 0);
  bodyGroup.add(chassis);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 1.85), matHood);
  hood.position.set(1.05, 1.62, 0);
  bodyGroup.add(hood);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.25, 1.82), matCab);
  cab.position.set(-0.08, 1.88, 0);
  bodyGroup.add(cab);

  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.78, 1.85), matBed);
  bed.position.set(-1.12, 1.66, 0);
  bodyGroup.add(bed);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 1.6), matGlass);
  windshield.position.set(0.56, 2.08, 0);
  windshield.rotation.z = -0.25;
  bodyGroup.add(windshield);

  const roofCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.14, 6), matGold);
  roofCrest.position.set(-0.08, 2.58, 0);
  bodyGroup.add(roofCrest);

  const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 2.02), matGold);
  bumper.position.set(1.72, 1.32, 0);
  bodyGroup.add(bumper);

  const lampGeo = new THREE.BoxGeometry(0.12, 0.24, 0.32);
  const lampL = new THREE.Mesh(lampGeo, matGold);
  lampL.position.set(1.66, 1.7, -0.62);
  const lampR = new THREE.Mesh(lampGeo, matGold);
  lampR.position.set(1.66, 1.7, 0.62);
  bodyGroup.add(lampL, lampR);

  const stackGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.8, 6);
  const stackL = new THREE.Mesh(stackGeo, matDark);
  stackL.position.set(-0.85, 2.35, -0.65);
  stackL.rotation.z = 0.25;
  const stackR = new THREE.Mesh(stackGeo, matDark);
  stackR.position.set(-0.85, 2.35, 0.65);
  stackR.rotation.z = 0.25;
  bodyGroup.add(stackL, stackR);

  const flameGeo = new THREE.ConeGeometry(0.22, 0.9, 6);
  flameGeo.rotateZ(Math.PI / 2);
  const flameL = new THREE.Mesh(flameGeo, matFlame);
  flameL.position.set(-2.05, 1.48, -0.45);
  const flameR = new THREE.Mesh(flameGeo, matFlame);
  flameR.position.set(-2.05, 1.48, 0.45);
  bodyGroup.add(flameL, flameR);

  const wheelGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.7, 12);
  wheelGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.74, 8);
  hubGeo.rotateX(Math.PI / 2);
  const strutGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.85, 6);

  const wheelPositions = [
    [1.15, 0.95, 1.15],
    [1.15, 0.95, -1.15],
    [-1.15, 0.95, 1.15],
    [-1.15, 0.95, -1.15],
  ];
  const wheels = [];
  for (const [wx, wy, wz] of wheelPositions) {
    const wGroup = new THREE.Group();
    wGroup.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(wheelGeo, matTire);
    const hub = new THREE.Mesh(hubGeo, matGold);
    wGroup.add(tire, hub);
    truckGroup.add(wGroup);
    wheels.push(wGroup);

    const strut = new THREE.Mesh(strutGeo, matGold);
    strut.position.set(wx, 1.0, wz * 0.72);
    bodyGroup.add(strut);
  }

  // Brand badge decals (1 shared CanvasTexture, 6 tris total)
  const badgeCanvas = document.createElement('canvas');
  badgeCanvas.width = 128;
  badgeCanvas.height = 128;
  const badgeCtx = badgeCanvas.getContext('2d');
  badgeCtx.fillStyle = '#fde047';
  badgeCtx.beginPath();
  badgeCtx.roundRect(10, 10, 108, 108, 24);
  badgeCtx.fill();
  const badgeTex = new THREE.CanvasTexture(badgeCanvas);
  badgeTex.colorSpace = THREE.SRGBColorSpace;
  badgeTex.generateMipmaps = false;
  badgeTex.minFilter = THREE.LinearFilter;
  const badgeMat = new THREE.MeshBasicMaterial({ map: badgeTex });

  const hoodBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.86), badgeMat);
  hoodBadge.position.set(1.08, 2.00, 0);
  hoodBadge.rotation.x = -Math.PI / 2;
  hoodBadge.rotation.z = -Math.PI / 2;
  bodyGroup.add(hoodBadge);

  const doorBadgeL = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.78), badgeMat);
  doorBadgeL.position.set(-0.08, 1.78, 0.93);
  bodyGroup.add(doorBadgeL);

  const doorBadgeR = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.78), badgeMat);
  doorBadgeR.position.set(-0.08, 1.78, -0.93);
  doorBadgeR.rotation.y = Math.PI;
  bodyGroup.add(doorBadgeR);

  const truckTriangles = countGroupTriangles(truckGroup);
  return {
    truckGroup,
    bodyGroup,
    wheels,
    flames: [flameL, flameR],
    materials: { matHood, matCab, matBed },
    badgeCanvas,
    badgeCtx,
    badgeTex,
    truckTriangles,
  };
}

function createGarageBackdropTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#1e3a8a');
  grad.addColorStop(0.65, '#1d4ed8');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Checkered racing banner strip
  const sq = 16;
  for (let y = 18; y < 50; y += sq) {
    for (let x = 0; x < 512; x += sq) {
      ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#f8fafc' : '#111827';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  // Bold red & gold workshop stripes
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(0, 52, 512, 12);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 66, 512, 8);

  // Subtle bay panels
  ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
  for (let x = 32; x < 512; x += 120) {
    ctx.fillRect(x, 94, 88, 130);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, 94, 88, 130);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

function createTurntableTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#1e293b';
  for (let i = 0; i < 12; i++) {
    if (i % 2 === 0) {
      ctx.beginPath();
      ctx.moveTo(128, 128);
      ctx.arc(128, 128, 126, (i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

function sliceQuadUvs(planeGeo, slotIdx, slotCount) {
  const uv = planeGeo.attributes.uv;
  const u0 = slotIdx / slotCount;
  const u1 = (slotIdx + 1) / slotCount;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    uv.setX(i, u < 0.5 ? u0 : u1);
  }
  uv.needsUpdate = true;
}

function createSharedLandmarkPalette() {
  return {
    stone: new THREE.MeshLambertMaterial({ color: '#e7d3b0' }),
    marble: new THREE.MeshLambertMaterial({ color: '#f8fafc' }),
    slate: new THREE.MeshLambertMaterial({ color: '#334155' }),
    mountainCap: new THREE.MeshLambertMaterial({ color: '#ffffff' }),
    sand: new THREE.MeshLambertMaterial({ color: '#eab308' }),
    terracotta: new THREE.MeshLambertMaterial({ color: '#dc2626' }),
    wood: new THREE.MeshLambertMaterial({ color: '#92400e' }),
    green: new THREE.MeshLambertMaterial({ color: '#16a34a' }),
    pine: new THREE.MeshLambertMaterial({ color: '#0f766e' }),
    water: new THREE.MeshBasicMaterial({ color: '#38bdf8' }),
    accent: new THREE.MeshLambertMaterial({ color: '#0284c7' }),
    gold: new THREE.MeshLambertMaterial({ color: '#facc15' }),
    skyVoid: new THREE.MeshBasicMaterial({ color: '#4eb8ff' }),
    auroraA: new THREE.MeshBasicMaterial({ color: '#34d399', transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
    auroraB: new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.62, side: THREE.DoubleSide }),
  };
}

function buildLandmarkSlot(dummy, mat, xPos, zPos) {
  const slotRoot = new THREE.Group();
  slotRoot.position.set(xPos, 4.6, zPos);

  const archetypes = {};
  const addArch = (name, fn) => {
    const g = new THREE.Group();
    fn(g);
    archetypes[name] = g;
    slotRoot.add(g);
  };

  addArch('colosseum', (g) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(9.6, 4.2, 1.9), mat.stone);
    base.position.y = 2.0;
    const top = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.8, 1.7), mat.stone);
    top.position.set(-0.6, 5.0, 0);
    const arches = new THREE.InstancedMesh(new THREE.BoxGeometry(1.15, 2.0, 2.05), mat.skyVoid, 4);
    for (let a = 0; a < 4; a++) {
      dummy.position.set(-3.1 + a * 2.05, 1.7, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      arches.setMatrixAt(a, dummy.matrix);
    }
    arches.instanceMatrix.needsUpdate = true;
    g.add(base, top, arches);
  });

  addArch('tower', (g) => {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.45, 5.8, 10), mat.marble);
    base.position.y = 2.8;
    base.rotation.z = -0.12;
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.05, 1.4, 10), mat.gold);
    bell.position.set(0.45, 6.3, 0);
    bell.rotation.z = -0.12;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.0, 8), mat.accent);
    spire.position.set(0.65, 7.9, 0);
    spire.rotation.z = -0.12;
    g.add(base, bell, spire);
  });

  addArch('mountain', (g) => {
    // Set back behind the arena rim so wide base never floats over crowd
    g.position.set(0, -0.5, -7.8);
    const peak = new THREE.Mesh(new THREE.ConeGeometry(8.8, 8.8, 12), mat.slate);
    peak.position.y = 4.2;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.4, 3.4, 12), mat.mountainCap);
    cap.position.y = 7.0;
    g.add(peak, cap);
  });

  addArch('arch_gate', (g) => {
    const pGeo = new THREE.CylinderGeometry(0.32, 0.38, 6.0, 8);
    const pL = new THREE.Mesh(pGeo, mat.terracotta);
    pL.position.set(-2.2, 2.9, 0);
    const pR = new THREE.Mesh(pGeo, mat.terracotta);
    pR.position.set(2.2, 2.9, 0);
    const topB = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.72, 0.9), mat.terracotta);
    topB.position.y = 6.1;
    const subB = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 0.65), mat.gold);
    subB.position.y = 4.8;
    g.add(pL, pR, topB, subB);
  });

  addArch('pyramid', (g) => {
    g.position.set(0, -0.3, -4.0);
    const big = new THREE.Mesh(new THREE.ConeGeometry(5.2, 6.2, 4), mat.sand);
    big.position.set(-0.9, 3.0, 0);
    big.rotation.y = Math.PI / 4;
    const small = new THREE.Mesh(new THREE.ConeGeometry(3.4, 4.1, 4), mat.stone);
    small.position.set(3.1, 2.0, 1.0);
    small.rotation.y = Math.PI / 4;
    g.add(big, small);
  });

  addArch('castle_palace', (g) => {
    const keep = new THREE.Mesh(new THREE.BoxGeometry(6.4, 4.2, 2.2), mat.stone);
    keep.position.y = 2.0;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.75, 10, 8), mat.gold);
    dome.position.set(0, 4.5, 0);
    const turGeo = new THREE.CylinderGeometry(0.65, 0.72, 5.2, 8);
    const tL = new THREE.Mesh(turGeo, mat.marble);
    tL.position.set(-3.1, 2.6, 0);
    const tR = new THREE.Mesh(turGeo, mat.marble);
    tR.position.set(3.1, 2.6, 0);
    const roofGeo = new THREE.ConeGeometry(0.9, 1.6, 8);
    const rL = new THREE.Mesh(roofGeo, mat.accent);
    rL.position.set(-3.1, 5.9, 0);
    const rR = new THREE.Mesh(roofGeo, mat.accent);
    rR.position.set(3.1, 5.9, 0);
    g.add(keep, dome, tL, tR, rL, rR);
  });

  addArch('statue', (g) => {
    const ped = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.6, 2.4), mat.stone);
    ped.position.y = 1.2;
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.15, 3.8, 8), mat.marble);
    robe.position.y = 4.3;
    const arms = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.6, 0.7), mat.marble);
    arms.position.y = 5.4;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.62, 8, 8), mat.gold);
    head.position.y = 6.7;
    g.add(ped, robe, arms, head);
  });

  addArch('opera_sails', (g) => {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(8.0, 1.1, 2.2), mat.wood);
    deck.position.y = 0.6;
    const s1 = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4.8, 5), mat.marble);
    s1.position.set(-2.0, 3.2, 0);
    s1.rotation.z = -0.22;
    const s2 = new THREE.Mesh(new THREE.ConeGeometry(2.4, 5.6, 5), mat.marble);
    s2.position.set(0.5, 3.6, 0);
    s2.rotation.z = -0.18;
    const s3 = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3.9, 5), mat.accent);
    s3.position.set(2.6, 2.8, 0);
    s3.rotation.z = -0.14;
    g.add(deck, s1, s2, s3);
  });

  addArch('water_oasis', (g) => {
    const pool = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.0, 2.4), mat.water);
    pool.position.y = 0.6;
    const falls = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.4, 1.2), mat.water);
    falls.position.set(-1.4, 2.8, -0.4);
    const treeInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.35, 0), mat.green, 3);
    const coords = [[2.2, 3.4, 0, 1.15], [0.9, 4.4, -0.4, 0.9], [3.4, 2.8, 0.2, 0.95]];
    for (let i = 0; i < coords.length; i++) {
      dummy.position.set(coords[i][0], coords[i][1], coords[i][2]);
      dummy.rotation.set(0, i * 0.5, 0);
      dummy.scale.setScalar(coords[i][3]);
      dummy.updateMatrix();
      treeInst.setMatrixAt(i, dummy.matrix);
    }
    treeInst.instanceMatrix.needsUpdate = true;
    g.add(pool, falls, treeInst);
  });

  addArch('aurora_pines', (g) => {
    const ribbonA = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.6, 6, 1), mat.auroraA);
    ribbonA.position.set(0, 8.2, -2.0);
    ribbonA.rotation.z = 0.14;
    const ribbonB = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.0, 6, 1), mat.auroraB);
    ribbonB.position.set(1.2, 6.8, -1.6);
    ribbonB.rotation.z = -0.12;
    const pineInst = new THREE.InstancedMesh(new THREE.ConeGeometry(1.25, 4.5, 7), mat.pine, 3);
    const coords = [[-2.6, 2.2, 0, 1.0], [0, 2.6, -0.4, 1.2], [2.6, 2.1, 0, 0.95]];
    for (let i = 0; i < coords.length; i++) {
      dummy.position.set(coords[i][0], coords[i][1], coords[i][2]);
      dummy.rotation.set(0, i * 0.4, 0);
      dummy.scale.setScalar(coords[i][3]);
      dummy.updateMatrix();
      pineInst.setMatrixAt(i, dummy.matrix);
    }
    pineInst.instanceMatrix.needsUpdate = true;
    g.add(ribbonA, ribbonB, pineInst);
  });

  function setActive(archetypeName) {
    for (const [key, grp] of Object.entries(archetypes)) {
      grp.visible = key === archetypeName;
    }
  }

  function setAllVisible(visible) {
    for (const grp of Object.values(archetypes)) {
      grp.visible = visible;
    }
  }

  return { slotRoot, setActive, setAllVisible };
}

export function createTourRenderer3D(canvas, countries = [], onContextLost) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    stencil: false,
    depth: true,
    powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = false;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (onContextLost) onContextLost('WebGL context lost');
  });

  const gl = renderer.getContext();
  const dbgExt = gl.getExtension('WEBGL_debug_renderer_info');
  const rawVendor = dbgExt ? gl.getParameter(dbgExt.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
  const rawRenderer = dbgExt ? gl.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  const isSoftwareGL = /llvmpipe|swiftshader|software|mesa offscreen/i.test(String(rawRenderer));
  const rendererInfo = {
    api: 'WebGL2',
    vendor: String(rawVendor || ''),
    renderer: String(rawRenderer || ''),
    isSoftwareGL,
  };

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, 1340 / 800, 0.5, 160);

  const hemiLight = new THREE.HemisphereLight('#ffffff', '#64748b', 1.15);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight('#fffbeb', 1.1);
  sunLight.position.set(16, 26, 18);
  scene.add(sunLight);

  const dummy = new THREE.Object3D();
  const tmpVec = new THREE.Vector3();
  const tmpNormal = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const tmpColor = new THREE.Color();

  // ================= GLOBE SCENE =================
  const globeGroup = new THREE.Group();
  scene.add(globeGroup);

  const earthTex = createEarthTexture();
  const earthMesh = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 28, 20),
    new THREE.MeshLambertMaterial({ map: earthTex })
  );
  globeGroup.add(earthMesh);

  const haloMesh = new THREE.Mesh(
    new THREE.SphereGeometry(3.35, 24, 16),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.16,
      side: THREE.BackSide,
    })
  );
  globeGroup.add(haloMesh);

  // Starfield (1 draw call)
  const starCount = 140;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = (i * 2.39996) % (Math.PI * 2);
    const phi = Math.acos(1 - 2 * ((i + 0.5) / starCount));
    const r = 24 + (i % 5) * 3;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  globeGroup.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#f8fafc', size: 0.24 })));

  // Interactive country pins attached to earthMesh so they spin with Earth (compact for 46 countries)
  const pinCount = Math.max(1, countries.length);
  const pinStemGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.20, 5);
  pinStemGeo.translate(0, 0.10, 0);
  const pinHeadGeo = new THREE.OctahedronGeometry(0.105, 0);
  const pinRingGeo = new THREE.RingGeometry(0.075, 0.125, 10);
  pinRingGeo.rotateX(-Math.PI / 2);

  const pinStems = new THREE.InstancedMesh(
    pinStemGeo,
    new THREE.MeshBasicMaterial({ color: '#f8fafc' }),
    pinCount
  );
  const pinHeads = new THREE.InstancedMesh(
    pinHeadGeo,
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    pinCount
  );
  const pinRings = new THREE.InstancedMesh(
    pinRingGeo,
    new THREE.MeshBasicMaterial({ color: '#fde047', side: THREE.DoubleSide, transparent: true, opacity: 0.86 }),
    pinCount
  );

  const pinRadii = new Float32Array(pinCount);
  const visualPins = computeVisualPinCoords(countries);
  const pinMeta = countries.map((c, idx) => {
    const vp = visualPins[idx] || { lat: c.lat, lon: c.lon };
    const isPriority = SPOTLIGHT_IDS.has(c.id) || (c.makerIds && c.makerIds.length > 0);
    const sc = isPriority ? 0.98 : 0.62;
    const headRadius = 3.2 + 0.22 * sc;
    pinRadii[idx] = headRadius;

    const basePos = latLonToVec3(vp.lat, vp.lon, 3.2, new THREE.Vector3());
    const ringPos = latLonToVec3(vp.lat, vp.lon, 3.225, new THREE.Vector3());
    const headPos = latLonToVec3(vp.lat, vp.lon, headRadius, new THREE.Vector3());
    const normal = basePos.clone().normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(upVec, normal);

    dummy.position.copy(basePos);
    dummy.quaternion.copy(quat);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    pinStems.setMatrixAt(idx, dummy.matrix);

    dummy.position.copy(ringPos);
    dummy.quaternion.copy(quat);
    dummy.scale.setScalar(isPriority ? 0.95 : 0.001);
    dummy.updateMatrix();
    pinRings.setMatrixAt(idx, dummy.matrix);

    dummy.position.copy(headPos);
    dummy.quaternion.identity();
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    pinHeads.setMatrixAt(idx, dummy.matrix);

    const c0 = (c.theme?.colors?.[0] || '#facc15').toUpperCase();
    const c1 = (c.theme?.colors?.[1] || '#ef4444').toUpperCase();
    tmpColor.set(c0 === '#FFFFFF' ? c1 : c0);
    pinHeads.setColorAt(idx, tmpColor);

    return {
      id: c.id,
      continent: c.continent || '',
      lat: vp.lat,
      lon: vp.lon,
      isPriority,
      baseScale: sc,
      basePos,
      ringPos,
      headPos,
      quat,
    };
  });
  pinStems.instanceMatrix.needsUpdate = true;
  pinHeads.instanceMatrix.needsUpdate = true;
  pinRings.instanceMatrix.needsUpdate = true;
  if (pinHeads.instanceColor) pinHeads.instanceColor.needsUpdate = true;
  earthMesh.add(pinStems, pinRings, pinHeads);

  // Orbiting tour plane
  const planeGroup = new THREE.Group();
  const planeFuselage = new THREE.Mesh(
    new THREE.ConeGeometry(0.15, 0.66, 6),
    new THREE.MeshBasicMaterial({ color: '#fde047' })
  );
  planeFuselage.rotation.x = Math.PI / 2;
  const planeWing = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.04, 0.22),
    new THREE.MeshBasicMaterial({ color: '#ef4444' })
  );
  planeGroup.add(planeFuselage, planeWing);
  globeGroup.add(planeGroup);

  // ================= ONE REUSABLE STADIUM =================
  const stadiumGroup = new THREE.Group();
  scene.add(stadiumGroup);

  const floorMat = new THREE.MeshLambertMaterial({ color: '#d49552' });
  const floorMesh = new THREE.Mesh(new THREE.CircleGeometry(23, 28), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  stadiumGroup.add(floorMesh);

  const trackMat = new THREE.MeshLambertMaterial({ color: '#b57332', side: THREE.DoubleSide });
  const trackRing = new THREE.Mesh(new THREE.RingGeometry(10.5, 14.5, 28), trackMat);
  trackRing.rotation.x = -Math.PI / 2;
  trackRing.position.y = 0.02;
  stadiumGroup.add(trackRing);

  const wallLowerMat = new THREE.MeshLambertMaterial({ color: '#009246', side: THREE.DoubleSide });
  const wallMidMat = new THREE.MeshLambertMaterial({ color: '#f8fafc', side: THREE.DoubleSide });
  const wallTopMat = new THREE.MeshLambertMaterial({ color: '#ce2b37', side: THREE.DoubleSide });

  const wallLower = new THREE.Mesh(new THREE.CylinderGeometry(23.5, 22.8, 2.2, 28, 1, true), wallLowerMat);
  wallLower.position.y = 1.1;
  const wallMid = new THREE.Mesh(new THREE.CylinderGeometry(26.5, 23.5, 2.4, 28, 1, true), wallMidMat);
  wallMid.position.y = 3.2;
  const wallTop = new THREE.Mesh(new THREE.CylinderGeometry(27.5, 26.5, 1.8, 28, 1, true), wallTopMat);
  wallTop.position.y = 5.2;
  stadiumGroup.add(wallLower, wallMid, wallTop);

  // 2 Hero Country Flag Banners (sharing 1 CanvasTexture)
  const flagBannerCanvas = document.createElement('canvas');
  flagBannerCanvas.width = 128;
  flagBannerCanvas.height = 80;
  const flagBannerCtx = flagBannerCanvas.getContext('2d');
  const flagBannerTex = new THREE.CanvasTexture(flagBannerCanvas);
  flagBannerTex.colorSpace = THREE.SRGBColorSpace;
  const flagBannerMat = new THREE.MeshBasicMaterial({ map: flagBannerTex, side: THREE.DoubleSide });
  const bannerGeo = new THREE.PlaneGeometry(5.6, 3.5);
  const bannerLeft = new THREE.Mesh(bannerGeo, flagBannerMat);
  bannerLeft.position.set(-18.5, 7.6, -16.5);
  bannerLeft.rotation.y = 0.55;
  const bannerRight = new THREE.Mesh(bannerGeo, flagBannerMat);
  bannerRight.position.set(18.5, 7.6, -16.5);
  bannerRight.rotation.y = -0.55;
  stadiumGroup.add(bannerLeft, bannerRight);

  // Composable Landmarks: 2 slots x 10 archetypes toggled via .visible
  const landmarkMats = createSharedLandmarkPalette();
  const leftLandmarkSlot = buildLandmarkSlot(dummy, landmarkMats, -10.5, -23.5);
  const rightLandmarkSlot = buildLandmarkSlot(dummy, landmarkMats, 10.5, -23.5);
  stadiumGroup.add(leftLandmarkSlot.slotRoot, rightLandmarkSlot.slotRoot);

  // 12 Instanced rim flags (1 draw call)
  const flagsInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.4, 0.9, 0.08),
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    12
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 26.8, 6.8, Math.sin(a) * 26.8);
    dummy.rotation.set(0, -a, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    flagsInst.setMatrixAt(i, dummy.matrix);
  }
  flagsInst.instanceMatrix.needsUpdate = true;
  stadiumGroup.add(flagsInst);

  // 360 Instanced cheering spectators (3 draw calls)
  const crowdGeo = new THREE.BoxGeometry(0.55, 0.95, 0.45);
  const crowdMeshes = [];
  const crowdMats = [];
  for (let g = 0; g < 3; g++) {
    const mat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const cm = new THREE.InstancedMesh(crowdGeo, mat, 120);
    for (let i = 0; i < 120; i++) {
      const idx = i * 3 + g;
      const ring = idx % 2;
      const a = (idx / 360) * Math.PI * 2;
      const radius = ring === 0 ? 24.3 : 25.8;
      const baseY = ring === 0 ? 3.1 : 4.2;
      dummy.position.set(Math.cos(a) * radius, baseY, Math.sin(a) * radius);
      dummy.rotation.set(0, -a + Math.PI / 2, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      cm.setMatrixAt(i, dummy.matrix);
    }
    cm.instanceMatrix.needsUpdate = true;
    stadiumGroup.add(cm);
    crowdMeshes.push(cm);
    crowdMats.push(mat);
  }

  // 2 Ramps
  const rampMat = new THREE.MeshLambertMaterial({ color: '#ef4444' });
  const rampTrimMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
  for (const r of STADIUM_RAMPS) {
    const rMesh = new THREE.Mesh(createRampGeometry(r.width, r.length, r.height), rampMat);
    rMesh.position.set(r.x, 0.02, r.z);
    if (r.dir < 0) rMesh.rotation.y = Math.PI;
    stadiumGroup.add(rMesh);

    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.16, r.width), rampTrimMat);
    lip.position.set(r.x + r.dir * (r.length * 0.48), r.height, r.z);
    stadiumGroup.add(lip);
  }

  // 6 Crushable Cars (3 InstancedMeshes)
  const carCount = 6;
  const carColors = ['#38bdf8', '#facc15', '#a855f7', '#fb923c', '#22c55e', '#f43f5e'];
  const carYaws = [0, 0.7, 1.4, 2.1, 2.8, 0.4];
  const carBodyGeo = new THREE.BoxGeometry(2.1, 0.72, 1.15);
  carBodyGeo.translate(0, 0.48, 0);
  const carRoofGeo = new THREE.BoxGeometry(1.15, 0.5, 1.02);
  carRoofGeo.translate(-0.08, 1.02, 0);
  const carWheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 1.24, 8);
  carWheelGeo.rotateX(Math.PI / 2);

  const carBodiesInst = new THREE.InstancedMesh(carBodyGeo, new THREE.MeshLambertMaterial({ color: '#ffffff' }), carCount);
  const carRoofsInst = new THREE.InstancedMesh(carRoofGeo, new THREE.MeshLambertMaterial({ color: '#ffffff' }), carCount);
  const carWheelsInst = new THREE.InstancedMesh(carWheelGeo, new THREE.MeshLambertMaterial({ color: '#1e293b' }), carCount * 2);
  for (let i = 0; i < carCount; i++) {
    tmpColor.set(carColors[i]);
    carBodiesInst.setColorAt(i, tmpColor);
    carRoofsInst.setColorAt(i, tmpColor);
  }
  if (carBodiesInst.instanceColor) carBodiesInst.instanceColor.needsUpdate = true;
  if (carRoofsInst.instanceColor) carRoofsInst.instanceColor.needsUpdate = true;
  stadiumGroup.add(carBodiesInst, carRoofsInst, carWheelsInst);

  // Monster Truck (< 1,500 tris) shared across Stadium, Free-Smash, Logo Hunt & Garage
  const truckRig = buildMonsterTruck();
  if (truckRig.truckTriangles >= 1500) {
    throw new Error(`Truck triangle budget exceeded: ${truckRig.truckTriangles}`);
  }
  truckRig.truckGroup.scale.setScalar(1.22);
  scene.add(truckRig.truckGroup);

  // Horn shockwave ring under truck
  const hornRingMat = new THREE.MeshBasicMaterial({
    color: '#fde047',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const hornRing = new THREE.Mesh(new THREE.RingGeometry(1.8, 2.4, 24), hornRingMat);
  hornRing.rotation.x = -Math.PI / 2;
  hornRing.position.y = 0.08;
  stadiumGroup.add(hornRing);

  // Blob shadows (1 InstancedMesh: 1 truck + 6 cars)
  const shadowGeo = new THREE.CircleGeometry(1, 12);
  shadowGeo.rotateX(-Math.PI / 2);
  const blobShadows = new THREE.InstancedMesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.34, depthWrite: false }),
    1 + carCount
  );
  stadiumGroup.add(blobShadows);

  // Pooled Fireworks (1 InstancedMesh shared across Stadium, Gal modes & Garage)
  const fwInst = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.25, 0),
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    FIREWORK_POOL_SIZE
  );
  for (let i = 0; i < FIREWORK_POOL_SIZE; i++) {
    dummy.position.set(0, -50, 0);
    dummy.scale.setScalar(0.001);
    dummy.updateMatrix();
    fwInst.setMatrixAt(i, dummy.matrix);
  }
  fwInst.instanceMatrix.needsUpdate = true;
  scene.add(fwInst);

  // ================= LOGO HUNT 3D BILLBOARDS & GLOWING BEACON =================
  const logoHuntGroup = new THREE.Group();
  logoHuntGroup.visible = false;
  stadiumGroup.add(logoHuntGroup);

  const logoAtlasCanvas = document.createElement('canvas');
  logoAtlasCanvas.width = 512;
  logoAtlasCanvas.height = 128;
  const logoAtlasCtx = logoAtlasCanvas.getContext('2d');
  const logoAtlasTex = new THREE.CanvasTexture(logoAtlasCanvas);
  logoAtlasTex.colorSpace = THREE.SRGBColorSpace;
  logoAtlasTex.generateMipmaps = false;
  logoAtlasTex.minFilter = THREE.LinearFilter;
  const logoBoardMat = new THREE.MeshBasicMaterial({ map: logoAtlasTex });

  const lhPedestalMat = new THREE.MeshLambertMaterial({ color: '#f8fafc' });
  const lhPedestalGeo = new THREE.BoxGeometry(2.3, 0.95, 1.4);
  const lhPedestalsInst = new THREE.InstancedMesh(lhPedestalGeo, lhPedestalMat, LOGO_HUNT_TARGET_COUNT);
  logoHuntGroup.add(lhPedestalsInst);

  const lhBeaconRingMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
  const lhBeaconRing = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.75, 24), lhBeaconRingMat);
  lhBeaconRing.rotation.x = -Math.PI / 2;
  lhBeaconRing.position.y = 0.06;
  logoHuntGroup.add(lhBeaconRing);

  const lhSlots = [];
  for (let i = 0; i < LOGO_HUNT_TARGET_COUNT; i++) {
    const boardGeo = new THREE.PlaneGeometry(3.4, 3.4);
    sliceQuadUvs(boardGeo, i, LOGO_HUNT_TARGET_COUNT);
    const board = new THREE.Mesh(boardGeo, logoBoardMat);
    board.position.y = 2.85;
    logoHuntGroup.add(board);
    lhSlots.push({ board });
  }

  // ================= WORLD CUP 3D GLOWING GEO GATE ARCHES =================
  // Ultra-lean: 3 draw calls total (1 InstancedMesh pillars, 1 InstancedMesh beams+pads, 1 merged 3-quad signboard mesh)
  const geoGateGroup = new THREE.Group();
  geoGateGroup.visible = false;
  stadiumGroup.add(geoGateGroup);

  const geoAtlasCanvas = document.createElement('canvas');
  geoAtlasCanvas.width = 512;
  geoAtlasCanvas.height = 160;
  const geoAtlasCtx = geoAtlasCanvas.getContext('2d');
  const geoAtlasTex = new THREE.CanvasTexture(geoAtlasCanvas);
  geoAtlasTex.colorSpace = THREE.SRGBColorSpace;
  geoAtlasTex.generateMipmaps = false;
  geoAtlasTex.minFilter = THREE.LinearFilter;
  const geoBoardMat = new THREE.MeshBasicMaterial({ map: geoAtlasTex, side: THREE.DoubleSide });

  const geoPillarsInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.46, 5.1, 0.46),
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    GEO_GATE_ARCH_COUNT * 2
  );
  // 3 top crossbars + 3 opaque ground threshold strips (1 draw call, zero transparent overdraw)
  const geoBeamsInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(5.6, 0.52, 0.52),
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    GEO_GATE_ARCH_COUNT * 2
  );
  geoGateGroup.add(geoPillarsInst, geoBeamsInst);

  // Merge all 3 arch signboard quads into 1 BufferGeometry (1 draw call, 6 triangles)
  const archBoardCenters = [
    { x: -9.6, y: 6.85, z: -7.2, yaw: 0.24 },
    { x: 0.0, y: 6.85, z: -10.2, yaw: 0.0 },
    { x: 9.6, y: 6.85, z: -7.2, yaw: -0.24 },
  ];
  const boardPositions = new Float32Array(GEO_GATE_ARCH_COUNT * 4 * 3);
  const boardUvs = new Float32Array(GEO_GATE_ARCH_COUNT * 4 * 2);
  const boardIndices = [];
  const bw = 2.55;
  const bh = 1.42;
  for (let i = 0; i < GEO_GATE_ARCH_COUNT; i++) {
    const cfg = archBoardCenters[i];
    const cosY = Math.cos(cfg.yaw);
    const sinY = Math.sin(cfg.yaw);
    const u0 = i / GEO_GATE_ARCH_COUNT;
    const u1 = (i + 1) / GEO_GATE_ARCH_COUNT;
    const corners = [
      [-bw, bh, u0, 1],
      [bw, bh, u1, 1],
      [-bw, -bh, u0, 0],
      [bw, -bh, u1, 0],
    ];
    for (let c = 0; c < 4; c++) {
      const vIdx = i * 4 + c;
      const lx = corners[c][0];
      const ly = corners[c][1];
      boardPositions[vIdx * 3] = cfg.x + lx * cosY;
      boardPositions[vIdx * 3 + 1] = cfg.y + ly;
      boardPositions[vIdx * 3 + 2] = cfg.z - lx * sinY;
      boardUvs[vIdx * 2] = corners[c][2];
      boardUvs[vIdx * 2 + 1] = corners[c][3];
    }
    const base = i * 4;
    boardIndices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }
  const mergedBoardsGeo = new THREE.BufferGeometry();
  mergedBoardsGeo.setAttribute('position', new THREE.BufferAttribute(boardPositions, 3));
  mergedBoardsGeo.setAttribute('uv', new THREE.BufferAttribute(boardUvs, 2));
  mergedBoardsGeo.setIndex(boardIndices);
  const geoBoardsMesh = new THREE.Mesh(mergedBoardsGeo, geoBoardMat);
  geoGateGroup.add(geoBoardsMesh);

  const geoFlagCanvas = document.createElement('canvas');
  geoFlagCanvas.width = 144;
  geoFlagCanvas.height = 96;
  const geoFlagCtx = geoFlagCanvas.getContext('2d');
  let lastGeoAtlasKey = '';

  function updateGeoGateArches(arches, kind, countriesById) {
    const list = Array.isArray(arches) ? arches : [];
    const key = `${kind || ''}|${list.map((a) => `${a.choiceId}:${a.status}`).join(',')}`;
    if (key === lastGeoAtlasKey) return;
    lastGeoAtlasKey = key;

    const slotW = geoAtlasCanvas.width / GEO_GATE_ARCH_COUNT;
    const slotH = geoAtlasCanvas.height;
    geoAtlasCtx.clearRect(0, 0, geoAtlasCanvas.width, geoAtlasCanvas.height);

    for (let i = 0; i < GEO_GATE_ARCH_COUNT; i++) {
      const a = list[i];
      if (!a) continue;
      const ox = i * slotW;
      const borderCol =
        a.status === 'correct' ? '#4ade80' : a.status === 'wrong' ? '#fb923c' : '#fde047';
      const fillCol =
        a.status === 'correct' ? '#052e16' : a.status === 'wrong' ? '#431407' : '#0f172a';

      geoAtlasCtx.fillStyle = fillCol;
      geoAtlasCtx.beginPath();
      geoAtlasCtx.roundRect(ox + 6, 6, slotW - 12, slotH - 12, 16);
      geoAtlasCtx.fill();

      geoAtlasCtx.strokeStyle = borderCol;
      geoAtlasCtx.lineWidth = 6;
      geoAtlasCtx.stroke();

      const flagCountry =
        a.flagCountryId && countriesById ? countriesById.get(a.flagCountryId) : null;

      if (kind === 'flag' && flagCountry) {
        paintFlagBannerCanvas(geoFlagCtx, flagCountry);
        geoAtlasCtx.drawImage(geoFlagCanvas, ox + 22, 22, slotW - 44, 90);
        geoAtlasCtx.strokeStyle = 'rgba(255,255,255,0.88)';
        geoAtlasCtx.lineWidth = 3;
        geoAtlasCtx.strokeRect(ox + 22, 22, slotW - 44, 90);

        geoAtlasCtx.fillStyle = borderCol;
        geoAtlasCtx.font = '900 20px system-ui, -apple-system, sans-serif';
        geoAtlasCtx.textAlign = 'center';
        geoAtlasCtx.textBaseline = 'middle';
        geoAtlasCtx.fillText(['1', '2', '3'][i] || '', ox + slotW / 2, 134);
      } else if (flagCountry) {
        paintFlagBannerCanvas(geoFlagCtx, flagCountry);
        geoAtlasCtx.drawImage(geoFlagCanvas, ox + 36, 16, slotW - 72, 66);
        geoAtlasCtx.strokeStyle = 'rgba(255,255,255,0.85)';
        geoAtlasCtx.lineWidth = 2;
        geoAtlasCtx.strokeRect(ox + 36, 16, slotW - 72, 66);

        geoAtlasCtx.fillStyle = '#ffffff';
        const label = String(a.label || '');
        const fontSize = label.length > 13 ? 17 : label.length > 9 ? 20 : 24;
        geoAtlasCtx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
        geoAtlasCtx.textAlign = 'center';
        geoAtlasCtx.textBaseline = 'middle';
        geoAtlasCtx.fillText(label, ox + slotW / 2, 118, slotW - 22);
      } else {
        const label = String(a.label || '');
        geoAtlasCtx.fillStyle = borderCol;
        geoAtlasCtx.font = '800 15px system-ui, -apple-system, sans-serif';
        geoAtlasCtx.textAlign = 'center';
        geoAtlasCtx.textBaseline = 'middle';
        geoAtlasCtx.fillText('CAPITAL', ox + slotW / 2, 38);

        geoAtlasCtx.fillStyle = '#ffffff';
        const fontSize = label.length > 14 ? 19 : label.length > 10 ? 23 : 28;
        geoAtlasCtx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
        geoAtlasCtx.fillText(label, ox + slotW / 2, 98, slotW - 22);
      }
    }
    geoAtlasTex.needsUpdate = true;
  }

  // ================= 3D TAP-TO-REV GARAGE BAY =================
  const garageGroup = new THREE.Group();
  garageGroup.visible = false;
  scene.add(garageGroup);

  const garageTurntableTex = createTurntableTexture();
  const garageBackdropTex = createGarageBackdropTexture();

  const garageFloor = new THREE.Mesh(
    new THREE.CircleGeometry(20, 24),
    new THREE.MeshLambertMaterial({ color: '#1e293b' })
  );
  garageFloor.rotation.x = -Math.PI / 2;
  garageGroup.add(garageFloor);

  const turntablePlatform = new THREE.Mesh(
    new THREE.CylinderGeometry(4.8, 5.0, 0.45, 28),
    new THREE.MeshBasicMaterial({ map: garageTurntableTex })
  );
  turntablePlatform.position.y = 0.22;
  garageGroup.add(turntablePlatform);

  const turntableRim = new THREE.Mesh(
    new THREE.RingGeometry(4.68, 5.12, 28),
    new THREE.MeshBasicMaterial({ color: '#fde047', side: THREE.DoubleSide })
  );
  turntableRim.rotation.x = -Math.PI / 2;
  turntableRim.position.y = 0.46;
  garageGroup.add(turntableRim);

  const garageWall = new THREE.Mesh(
    new THREE.CylinderGeometry(16, 16, 9.2, 24, 1, true, Math.PI * 0.62, Math.PI * 0.76),
    new THREE.MeshBasicMaterial({ map: garageBackdropTex, side: THREE.BackSide })
  );
  garageWall.position.set(0, 4.4, 0);
  garageGroup.add(garageWall);

  // Solid overhead studio light bars (zero large transparent fill-rate overdraw)
  const lampHousingMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
  const lampBarL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 0.5), lampHousingMat);
  lampBarL.position.set(-3.2, 6.2, -1.2);
  lampBarL.rotation.z = -0.18;
  const lampBarR = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 0.5), lampHousingMat);
  lampBarR.position.set(3.2, 6.2, -1.2);
  lampBarR.rotation.z = 0.18;
  garageGroup.add(lampBarL, lampBarR);

  const garageSmokeInst = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.35, 0),
    new THREE.MeshBasicMaterial({ color: '#cbd5e1' }),
    SMOKE_POOL_SIZE
  );
  for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
    dummy.position.set(0, -50, 0);
    dummy.scale.setScalar(0.001);
    dummy.updateMatrix();
    garageSmokeInst.setMatrixAt(i, dummy.matrix);
  }
  garageSmokeInst.instanceMatrix.needsUpdate = true;
  garageGroup.add(garageSmokeInst);

  const bgGlobe = new THREE.Color('#091326');
  const bgStadium = new THREE.Color('#4eb8ff');
  const bgGarage = new THREE.Color('#0f1f48');

  const imageCache = new Map();
  let activeTruckBadgeUrl = '';
  let activeTruckPalette = null;
  let lastAtlasKey = '';

  function loadSvgImage(url, onLoad) {
    if (!url) return null;
    const cached = imageCache.get(url);
    if (cached) {
      if (cached.complete && cached.naturalWidth > 0) {
        onLoad(cached);
      } else {
        cached.addEventListener('load', () => onLoad(cached), { once: true });
      }
      return cached;
    }
    const img = new Image();
    img.decoding = 'async';
    img.addEventListener('load', () => onLoad(img), { once: true });
    img.src = url;
    imageCache.set(url, img);
    return img;
  }

  function paintTruckBadgeFromImg(img) {
    const ctx = truckRig.badgeCtx;
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(6, 6, 116, 116, 22);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.drawImage(img, 14, 14, 100, 100);
    truckRig.badgeTex.needsUpdate = true;
  }

  function setTruckBadge(svgUrl, paintColors = null, applyPaint = true) {
    if (paintColors && paintColors.length >= 3) {
      activeTruckPalette = paintColors;
      if (applyPaint) {
        truckRig.materials.matHood.color.set(paintColors[0]);
        truckRig.materials.matCab.color.set(paintColors[1]);
        truckRig.materials.matBed.color.set(paintColors[2]);
      }
    }
    if (!svgUrl || svgUrl === activeTruckBadgeUrl) return;
    activeTruckBadgeUrl = svgUrl;
    loadSvgImage(svgUrl, (img) => {
      if (activeTruckBadgeUrl === svgUrl) {
        paintTruckBadgeFromImg(img);
      }
    });
  }

  function drawLogoAtlas(targets, logoUrlByMakerId) {
    const key = targets.map((t) => `${t.makerId}:${t.isTarget ? 1 : 0}:${logoUrlByMakerId[t.makerId] || ''}`).join('|');
    if (key === lastAtlasKey) return;
    lastAtlasKey = key;

    const ctx = logoAtlasCtx;
    ctx.clearRect(0, 0, 512, 128);
    let pending = 0;
    let uploadScheduled = false;
    const scheduleUpload = () => {
      if (uploadScheduled) return;
      uploadScheduled = true;
      requestAnimationFrame(() => {
        uploadScheduled = false;
        logoAtlasTex.needsUpdate = true;
      });
    };

    for (let i = 0; i < LOGO_HUNT_TARGET_COUNT; i++) {
      const tgt = targets[i];
      if (!tgt) continue;
      const x0 = i * 128;
      ctx.fillStyle = tgt.isTarget ? '#fef08a' : '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(x0 + 6, 6, 116, 116, 20);
      ctx.fill();
      ctx.strokeStyle = tgt.isTarget ? '#f59e0b' : '#334155';
      ctx.lineWidth = tgt.isTarget ? 8 : 5;
      ctx.stroke();

      const url = logoUrlByMakerId[tgt.makerId];
      if (url) {
        const slotIndex = i;
        const cached = imageCache.get(url);
        if (cached && cached.complete && cached.naturalWidth > 0) {
          ctx.drawImage(cached, slotIndex * 128 + 14, 14, 100, 100);
        } else {
          pending += 1;
          loadSvgImage(url, (img) => {
            if (lastAtlasKey !== key) return;
            ctx.drawImage(img, slotIndex * 128 + 14, 14, 100, 100);
            pending -= 1;
            if (pending <= 0) scheduleUpload();
          });
        }
      }
    }
    logoAtlasTex.needsUpdate = true;
  }

  let activeCountryId = null;
  let activeLandmarkKey = 'colosseum+pisa';

  function applyCountryTheme(country) {
    if (!country || !country.theme) return;
    if (country.id === activeCountryId) return;
    const resolved = buildStadiumTheme(country);
    activeCountryId = country.id;

    bgStadium.set(resolved.skyColor);
    floorMat.color.set(resolved.groundTint);
    trackMat.color.set(resolved.groundTrackTint);

    wallLowerMat.color.set(resolved.wallColors[0]);
    wallMidMat.color.set(resolved.wallColors[1]);
    wallTopMat.color.set(resolved.wallColors[2]);

    // Tint truck livery to match country colors
    truckRig.materials.matHood.color.set(resolved.truckColors[0]);
    truckRig.materials.matCab.color.set(resolved.truckColors[1]);
    truckRig.materials.matBed.color.set(resolved.truckColors[2]);

    // Ramp & crowd palette
    rampMat.color.set(resolved.rampColor);
    for (let g = 0; g < 3; g++) {
      crowdMats[g].color.set(resolved.crowdPalette[g % resolved.crowdPalette.length]);
    }

    // Rim flags
    for (let i = 0; i < 12; i++) {
      tmpColor.set(resolved.wallColors[i % resolved.wallColors.length]);
      flagsInst.setColorAt(i, tmpColor);
    }
    if (flagsInst.instanceColor) flagsInst.instanceColor.needsUpdate = true;

    // Fireworks palette
    for (let i = 0; i < FIREWORK_POOL_SIZE; i++) {
      tmpColor.set(resolved.fireworkColors[i % 4]);
      fwInst.setColorAt(i, tmpColor);
    }
    if (fwInst.instanceColor) fwInst.instanceColor.needsUpdate = true;

    // Paint hero flag banner via shared 46-country flag painter
    paintFlagBannerCanvas(flagBannerCtx, country);
    flagBannerTex.needsUpdate = true;

    // Activate country's composable left & right landmarks
    leftLandmarkSlot.setActive(resolved.leftLandmark);
    rightLandmarkSlot.setActive(resolved.rightLandmark);
    landmarkMats.skyVoid.color.set(resolved.skyColor);
    landmarkMats.accent.color.set(resolved.rampColor);
    landmarkMats.slate.color.set(resolved.mountainColors[0]);
    landmarkMats.mountainCap.color.set(resolved.mountainColors[1]);

    activeLandmarkKey = resolved.landmarkKey;
  }

  if (countries.length > 0) {
    activeCountryId = null;
    applyCountryTheme(countries[0]);
  }

  function resize() {
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(240, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();

  // Warm-up shader compile for globe, stadium + logo hunt, and garage once before frames run
  globeGroup.visible = true;
  stadiumGroup.visible = false;
  garageGroup.visible = false;
  truckRig.truckGroup.visible = false;
  fwInst.visible = false;
  scene.background = bgGlobe;
  camera.position.set(0, 1.0, 9.8);
  camera.lookAt(0, 0, 0);
  renderer.compile(scene, camera);
  renderer.render(scene, camera);

  globeGroup.visible = false;
  stadiumGroup.visible = true;
  logoHuntGroup.visible = true;
  geoGateGroup.visible = true;
  truckRig.truckGroup.visible = true;
  fwInst.visible = true;
  leftLandmarkSlot.setAllVisible(true);
  rightLandmarkSlot.setAllVisible(true);
  scene.background = bgStadium;
  camera.position.set(0, 10.8, 22.0);
  camera.lookAt(0, 2.2, 0);
  renderer.compile(scene, camera);
  renderer.render(scene, camera);

  stadiumGroup.visible = false;
  logoHuntGroup.visible = false;
  geoGateGroup.visible = false;
  garageGroup.visible = true;
  scene.background = bgGarage;
  camera.position.set(0, 3.8, 9.2);
  camera.lookAt(0, 1.8, 0);
  renderer.compile(scene, camera);
  renderer.render(scene, camera);

  garageGroup.visible = false;
  if (countries.length > 0) {
    activeCountryId = null;
    applyCountryTheme(countries[0]);
  }

  let lastDrawCalls = 0;
  let lastTriangles = 0;

  function renderFireworks(fwList) {
    for (let i = 0; i < FIREWORK_POOL_SIZE; i++) {
      const p = fwList[i];
      if (!p.active) {
        dummy.position.set(0, -50, 0);
        dummy.scale.setScalar(0.001);
      } else {
        const s = Math.max(0.16, (1 - p.life / p.maxLife) * 1.45);
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.life * 4, p.life * 5, 0);
        dummy.scale.setScalar(s);
      }
      dummy.updateMatrix();
      fwInst.setMatrixAt(i, dummy.matrix);
    }
    fwInst.instanceMatrix.needsUpdate = true;
  }

  function render(simState) {
    const sceneName = simState.activeScene;
    const isGlobe = sceneName === 'globe';
    const isGarage = sceneName === 'garage';
    const isArena = !isGlobe && !isGarage;
    const isLogoHunt = sceneName === 'logo-hunt';

    globeGroup.visible = isGlobe;
    garageGroup.visible = isGarage;
    stadiumGroup.visible = isArena;
    truckRig.truckGroup.visible = !isGlobe;
    fwInst.visible = !isGlobe;

    if (isGlobe) {
      scene.background = bgGlobe;
      const zoom = simState.globe.zoom || 1.0;
      camera.position.set(0, 0.9, 9.8 / zoom);
      camera.lookAt(0, 0, 0);

      earthMesh.rotation.y = -simState.globe.lonDeg * DEG2RAD - Math.PI / 2;
      earthMesh.rotation.x = simState.globe.latDeg * DEG2RAD * 0.62;

      const pa = simState.globe.planeAngle;
      planeGroup.position.set(Math.cos(pa) * 4.35, Math.sin(pa * 2) * 0.75, Math.sin(pa) * 4.35);
      planeGroup.rotation.y = -pa;

      // Ensure matrices updated for accurate screen-space pin projection & limb culling
      earthMesh.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);

      // Hide crowded limb/backside pins so Europe never bunches into a spiky rim cluster
      earthMesh.getWorldPosition(earthWorldPos);
      const focusCont = simState.globe.activeContinent || 'ALL';
      for (let i = 0; i < pinMeta.length; i++) {
        const pm = pinMeta[i];
        tmpVec.copy(pm.headPos).applyMatrix4(earthMesh.matrixWorld);
        tmpNormal.copy(tmpVec).sub(earthWorldPos).normalize();
        toCamVec.copy(camera.position).sub(tmpVec).normalize();
        const facing = tmpNormal.dot(toCamVec);

        const inFocusCont = focusCont !== 'ALL' && pm.continent === focusCont;
        const otherCont = focusCont !== 'ALL' && pm.continent !== focusCont;
        const minFacing = inFocusCont ? 0.28 : otherCont ? 0.56 : 0.40;
        const visiblePin = facing >= minFacing;
        const mult = !visiblePin ? 0.001 : inFocusCont ? 0.94 : otherCont ? 0.40 : 1.0;
        const sc = pm.baseScale * mult;

        dummy.position.copy(pm.basePos);
        dummy.quaternion.copy(pm.quat);
        dummy.scale.setScalar(visiblePin ? sc : 0.001);
        dummy.updateMatrix();
        pinStems.setMatrixAt(i, dummy.matrix);

        dummy.position.copy(pm.headPos);
        dummy.quaternion.identity();
        dummy.scale.setScalar(visiblePin ? sc : 0.001);
        dummy.updateMatrix();
        pinHeads.setMatrixAt(i, dummy.matrix);

        const showRing = visiblePin && (pm.isPriority || inFocusCont);
        dummy.position.copy(pm.ringPos);
        dummy.quaternion.copy(pm.quat);
        dummy.scale.setScalar(showRing ? (inFocusCont ? 0.68 : 0.90) : 0.001);
        dummy.updateMatrix();
        pinRings.setMatrixAt(i, dummy.matrix);
      }
      pinStems.instanceMatrix.needsUpdate = true;
      pinHeads.instanceMatrix.needsUpdate = true;
      pinRings.instanceMatrix.needsUpdate = true;
    } else if (isGarage) {
      scene.background = bgGarage;
      const g = simState.garage;

      camera.position.set(0, 3.7, 9.4);
      camera.lookAt(0, 1.35, 0);

      if (activeTruckPalette) {
        truckRig.materials.matHood.color.set(activeTruckPalette[0]);
        truckRig.materials.matCab.color.set(activeTruckPalette[1]);
        truckRig.materials.matBed.color.set(activeTruckPalette[2]);
      }

      turntablePlatform.rotation.y = g.turntableAngle;
      truckRig.truckGroup.scale.setScalar(1.42);
      truckRig.truckGroup.position.set(0, 0.45, 0);
      truckRig.truckGroup.rotation.y = g.turntableAngle;
      truckRig.bodyGroup.position.y = Math.max(-0.15, g.bounceOffset * 0.34);
      truckRig.bodyGroup.rotation.z = g.pitchKick;
      truckRig.bodyGroup.rotation.x = 0;

      for (let i = 0; i < truckRig.wheels.length; i++) {
        truckRig.wheels[i].rotation.z = 0;
      }

      const flameScale = g.revPulse > 0.03 ? 0.45 + g.revPulse * (1.0 + 0.35 * Math.sin(simState.elapsedSec * 45)) : 0.12;
      truckRig.flames[0].scale.setScalar(flameScale);
      truckRig.flames[1].scale.setScalar(flameScale);

      // Pooled exhaust smoke
      for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
        const p = g.smoke[i];
        if (!p.active) {
          dummy.position.set(0, -50, 0);
          dummy.scale.setScalar(0.001);
        } else {
          const u = p.life / p.maxLife;
          const sc = p.scale * (0.6 + u * 2.1) * Math.max(0.05, 1 - u * 0.65);
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(p.life * 2, p.life * 3, 0);
          dummy.scale.setScalar(sc);
        }
        dummy.updateMatrix();
        garageSmokeInst.setMatrixAt(i, dummy.matrix);
      }
      garageSmokeInst.instanceMatrix.needsUpdate = true;
      renderFireworks(simState.stadium.fireworks);
      camera.updateMatrixWorld(true);
    } else {
      if (simState.activeCountry && simState.activeCountry.id !== activeCountryId) {
        applyCountryTheme(simState.activeCountry);
      }
      if (sceneName !== 'stadium' && activeTruckPalette) {
        truckRig.materials.matHood.color.set(activeTruckPalette[0]);
        truckRig.materials.matCab.color.set(activeTruckPalette[1]);
        truckRig.materials.matBed.color.set(activeTruckPalette[2]);
      }
      scene.background = bgStadium;
      const st = simState.stadium;
      const t = st.truck;

      const camX = t.x * 0.42;
      const camZ = 22.0 + t.z * 0.28;
      camera.position.set(camX, 10.8, camZ);
      camera.lookAt(t.x * 0.55, 2.2 + t.y * 0.35, t.z * 0.4);

      truckRig.truckGroup.scale.setScalar(1.22);
      truckRig.truckGroup.position.set(t.x, t.y, t.z);
      truckRig.truckGroup.rotation.y = -t.heading;
      truckRig.bodyGroup.position.y = t.springOffset * 0.24;
      truckRig.bodyGroup.rotation.z = t.pitch;
      truckRig.bodyGroup.rotation.x = t.roll;

      for (let i = 0; i < truckRig.wheels.length; i++) {
        truckRig.wheels[i].rotation.z = -t.wheelAngle;
      }
      const flameScale = t.nitro * (0.8 + 0.25 * Math.sin(st.time * 40));
      truckRig.flames[0].scale.set(flameScale, flameScale, flameScale);
      truckRig.flames[1].scale.set(flameScale, flameScale, flameScale);

      if (st.hornPulse > 0.01) {
        hornRing.visible = true;
        hornRing.position.set(t.x, 0.08, t.z);
        hornRing.scale.setScalar(1.0 + (1.0 - st.hornPulse) * 2.6);
        hornRingMat.opacity = st.hornPulse * 0.85;
      } else {
        hornRing.visible = false;
      }

      // Truck blob shadow
      const shadowScale = Math.max(0.75, 2.0 - t.y * 0.16);
      dummy.position.set(t.x, 0.04, t.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(shadowScale * 1.35, 1, shadowScale);
      dummy.updateMatrix();
      blobShadows.setMatrixAt(0, dummy.matrix);

      logoHuntGroup.visible = isLogoHunt;
      const wc = simState.worldCup;
      const showGeoGates =
        sceneName === 'stadium' &&
        Boolean(wc && wc.active && !wc.finished && wc.arches && wc.arches.length > 0 && wc.gateState !== 'done');
      geoGateGroup.visible = showGeoGates;
      carBodiesInst.visible = !isLogoHunt;
      carRoofsInst.visible = !isLogoHunt;
      carWheelsInst.visible = !isLogoHunt;

      if (showGeoGates) {
        const pulse = 0.95 + 0.07 * Math.sin(st.time * 5.2);
        for (let i = 0; i < GEO_GATE_ARCH_COUNT; i++) {
          const arch = wc.arches[i];
          if (!arch) {
            dummy.position.set(0, -50, 0);
            dummy.scale.setScalar(0.001);
            dummy.updateMatrix();
            geoPillarsInst.setMatrixAt(i * 2, dummy.matrix);
            geoPillarsInst.setMatrixAt(i * 2 + 1, dummy.matrix);
            geoBeamsInst.setMatrixAt(i, dummy.matrix);
            geoBeamsInst.setMatrixAt(GEO_GATE_ARCH_COUNT + i, dummy.matrix);
            continue;
          }

          const archColorHex =
            arch.status === 'correct'
              ? '#4ade80'
              : arch.status === 'wrong'
                ? '#fb923c'
                : i === 1
                  ? '#fde047'
                  : '#38bdf8';
          tmpColor.set(archColorHex);

          // Left and right glowing arch pillars
          dummy.position.set(arch.x - 2.45, 2.55, arch.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          geoPillarsInst.setMatrixAt(i * 2, dummy.matrix);
          geoPillarsInst.setColorAt(i * 2, tmpColor);

          dummy.position.set(arch.x + 2.45, 2.55, arch.z);
          dummy.updateMatrix();
          geoPillarsInst.setMatrixAt(i * 2 + 1, dummy.matrix);
          geoPillarsInst.setColorAt(i * 2 + 1, tmpColor);

          // Top glowing crossbar
          dummy.position.set(arch.x, 5.15, arch.z);
          dummy.scale.set(1, pulse, 1);
          dummy.updateMatrix();
          geoBeamsInst.setMatrixAt(i, dummy.matrix);
          geoBeamsInst.setColorAt(i, tmpColor);

          // Opaque glowing ground threshold strip (reuses geoBeamsInst, 0 extra draw calls)
          dummy.position.set(arch.x, 0.04, arch.z);
          dummy.scale.set(0.84, 0.14, 1.8);
          dummy.updateMatrix();
          geoBeamsInst.setMatrixAt(GEO_GATE_ARCH_COUNT + i, dummy.matrix);
          geoBeamsInst.setColorAt(GEO_GATE_ARCH_COUNT + i, tmpColor);
        }
        geoBoardsMesh.position.y = Math.sin(st.time * 3.0) * 0.12;
        geoPillarsInst.instanceMatrix.needsUpdate = true;
        geoBeamsInst.instanceMatrix.needsUpdate = true;
        if (geoPillarsInst.instanceColor) geoPillarsInst.instanceColor.needsUpdate = true;
        if (geoBeamsInst.instanceColor) geoBeamsInst.instanceColor.needsUpdate = true;
      }

      if (isLogoHunt) {
        const lh = simState.logoHunt;
        let beaconFound = false;
        for (let i = 0; i < LOGO_HUNT_TARGET_COUNT; i++) {
          const tgt = lh.targets[i];
          const slot = lhSlots[i];
          if (!tgt || !slot) {
            if (slot) slot.board.visible = false;
            dummy.position.set(0, -50, 0);
            dummy.scale.setScalar(0.001);
            dummy.updateMatrix();
            lhPedestalsInst.setMatrixAt(i, dummy.matrix);
            blobShadows.setMatrixAt(i + 1, dummy.matrix);
            continue;
          }
          slot.board.visible = true;
          slot.board.position.set(tgt.x, 0, tgt.z);

          if (tgt.crushed) {
            dummy.position.set(tgt.x, 0.16, tgt.z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1.2, 0.32, 1.2);
            dummy.updateMatrix();
            lhPedestalsInst.setMatrixAt(i, dummy.matrix);

            slot.board.scale.setScalar(0.72);
            slot.board.position.y = 2.1;
          } else {
            const bob = tgt.isTarget ? Math.sin(st.time * 4.5) * 0.22 : 0;
            dummy.position.set(tgt.x, 0.48, tgt.z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.setScalar(1.0);
            dummy.updateMatrix();
            lhPedestalsInst.setMatrixAt(i, dummy.matrix);

            slot.board.scale.setScalar(tgt.isTarget ? 1.15 : 1.0);
            slot.board.position.y = 2.95 + bob;
          }
          slot.board.lookAt(camera.position.x, slot.board.position.y + 0.8, camera.position.z);

          if (tgt.isTarget && !tgt.crushed) {
            beaconFound = true;
            const pulse = 1.0 + 0.14 * Math.sin(st.time * 6.0) + lh.hintPulse * 0.35;
            lhBeaconRing.visible = true;
            lhBeaconRing.position.set(tgt.x, 0.08, tgt.z);
            lhBeaconRing.scale.setScalar(pulse);
          }

          dummy.position.set(tgt.x, 0.04, tgt.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1.45, 1, 1.05);
          dummy.updateMatrix();
          blobShadows.setMatrixAt(i + 1, dummy.matrix);
        }
        lhPedestalsInst.instanceMatrix.needsUpdate = true;
        if (!beaconFound) {
          lhBeaconRing.visible = false;
        }
        for (let i = LOGO_HUNT_TARGET_COUNT; i < carCount; i++) {
          dummy.position.set(0, -50, 0);
          dummy.scale.setScalar(0.001);
          dummy.updateMatrix();
          blobShadows.setMatrixAt(i + 1, dummy.matrix);
        }
        blobShadows.instanceMatrix.needsUpdate = true;
      } else {
        // Crushable cars + their blob shadows
        for (let i = 0; i < st.cars.length; i++) {
          const c = st.cars[i];
          const yaw = carYaws[i % carYaws.length];
          const sx = c.crush ? 1.18 : 1.0;
          const sy = c.crush ? 0.32 : 1.0;
          const sz = c.crush ? 1.16 : 1.0;

          dummy.position.set(c.x, 0.02, c.z);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(sx, sy, sz);
          dummy.updateMatrix();
          carBodiesInst.setMatrixAt(i, dummy.matrix);
          carRoofsInst.setMatrixAt(i, dummy.matrix);

          const cosY = Math.cos(yaw);
          const sinY = Math.sin(yaw);
          dummy.position.set(c.x + 0.62 * cosY, 0.28 * sy + 0.02, c.z - 0.62 * sinY);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(sx, sy, sz);
          dummy.updateMatrix();
          carWheelsInst.setMatrixAt(i * 2, dummy.matrix);

          dummy.position.set(c.x - 0.62 * cosY, 0.28 * sy + 0.02, c.z + 0.62 * sinY);
          dummy.updateMatrix();
          carWheelsInst.setMatrixAt(i * 2 + 1, dummy.matrix);

          dummy.position.set(c.x, 0.04, c.z);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(1.25, 1, 0.85);
          dummy.updateMatrix();
          blobShadows.setMatrixAt(i + 1, dummy.matrix);
        }
        carBodiesInst.instanceMatrix.needsUpdate = true;
        carRoofsInst.instanceMatrix.needsUpdate = true;
        carWheelsInst.instanceMatrix.needsUpdate = true;
        blobShadows.instanceMatrix.needsUpdate = true;
      }

      // Crowd wave
      for (let g = 0; g < 3; g++) {
        crowdMeshes[g].position.y = Math.max(0, Math.sin(st.crowdPhase + g * 2.1)) * 0.45;
      }

      renderFireworks(st.fireworks);
    }

    renderer.render(scene, camera);
    lastDrawCalls = renderer.info.render.calls;
    lastTriangles = renderer.info.render.triangles;
  }

  const earthWorldPos = new THREE.Vector3();
  const toCamVec = new THREE.Vector3();
  const projVec = new THREE.Vector3();
  const projectionCache = [];

  function projectCountries(countryList) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    earthMesh.getWorldPosition(earthWorldPos);

    while (projectionCache.length < countryList.length) {
      projectionCache.push({ id: '', x: 0, y: 0, visible: false, facing: 0 });
    }

    for (let i = 0; i < countryList.length; i++) {
      const c = countryList[i];
      const pm = i < pinMeta.length ? pinMeta[i] : null;
      const lat = pm ? pm.lat : c.lat;
      const lon = pm ? pm.lon : c.lon;
      const radius = i < pinRadii.length ? pinRadii[i] : 3.4;
      latLonToVec3(lat, lon, radius, tmpVec);
      tmpVec.applyMatrix4(earthMesh.matrixWorld);
      tmpNormal.copy(tmpVec).sub(earthWorldPos).normalize();
      toCamVec.copy(camera.position).sub(tmpVec).normalize();
      const facing = tmpNormal.dot(toCamVec);

      projVec.copy(tmpVec).project(camera);
      const entry = projectionCache[i];
      entry.id = c.id;
      entry.x = (projVec.x * 0.5 + 0.5) * w;
      entry.y = (-projVec.y * 0.5 + 0.5) * h;
      entry.visible = facing > 0.0 && projVec.z < 1;
      entry.facing = facing;
    }
    projectionCache.length = countryList.length;
    return projectionCache;
  }

  function pickCountryAt(clientX, clientY, countryList, maxRadiusPx = 64, activeContinent = 'ALL') {
    const projections = projectCountries(countryList);
    let bestFocus = null;
    let bestFocusDist = maxRadiusPx;
    let bestAny = null;
    let bestAnyDist = maxRadiusPx;

    for (let i = 0; i < projections.length; i++) {
      const p = projections[i];
      const c = countryList[i];
      const inFocus = activeContinent && activeContinent !== 'ALL' && c.continent === activeContinent;
      const minFacing = inFocus ? 0.28 : 0.36;
      if (!p.visible || p.facing < minFacing) continue;
      const d = Math.hypot(clientX - p.x, clientY - p.y);
      if (inFocus && d < bestFocusDist) {
        bestFocusDist = d;
        bestFocus = c;
      }
      if (d < bestAnyDist) {
        bestAnyDist = d;
        bestAny = c;
      }
    }
    return bestFocus || bestAny;
  }

  function getStats() {
    return {
      drawCalls: lastDrawCalls,
      triangles: lastTriangles,
      truckTriangles: truckRig.truckTriangles,
      rendererInfo,
    };
  }

  function getThemeState() {
    return {
      countryId: activeCountryId,
      skyColor: `#${bgStadium.getHexString()}`,
      groundColor: `#${floorMat.color.getHexString()}`,
      wallColors: [
        `#${wallLowerMat.color.getHexString()}`,
        `#${wallMidMat.color.getHexString()}`,
        `#${wallTopMat.color.getHexString()}`,
      ],
      landmarkKey: activeLandmarkKey,
      drawCalls: lastDrawCalls,
      triangles: lastTriangles,
      truckTriangles: truckRig.truckTriangles,
    };
  }

  function isPointOnGarageTruck(clientX, clientY) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    tmpVec.set(0, 2.2, 0).project(camera);
    const sx = (tmpVec.x * 0.5 + 0.5) * w;
    const sy = (-tmpVec.y * 0.5 + 0.5) * h;
    const radiusPx = Math.min(w, h) * 0.27;
    return Math.hypot(clientX - sx, clientY - sy) <= radiusPx;
  }

  function dispose() {
    earthTex.dispose();
    flagBannerTex.dispose();
    truckRig.badgeTex.dispose();
    logoAtlasTex.dispose();
    geoAtlasTex.dispose();
    garageTurntableTex.dispose();
    garageBackdropTex.dispose();
    renderer.dispose();
  }

  return {
    render,
    resize,
    applyCountryTheme,
    setTruckBadge,
    updateLogoHuntBillboards: drawLogoAtlas,
    updateGeoGateArches,
    isPointOnGarageTruck,
    projectCountries,
    pickCountryAt,
    getStats,
    getThemeState,
    dispose,
  };
}
