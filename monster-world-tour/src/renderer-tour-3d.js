import * as THREE from '../vendor/three.module.min.js';
import { CONTINENTS } from './spike-sim.js';
import { FIREWORK_POOL_SIZE, STADIUM_RAMPS } from './driving-sim.js';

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
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#38bdf8');
  grad.addColorStop(0.5, '#0284c7');
  grad.addColorStop(1, '#1d4ed8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Polar ice caps
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(0, 0, 1024, 28);
  ctx.fillRect(0, 484, 1024, 28);

  // Subtle lat/lon grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  for (let lon = -150; lon <= 150; lon += 30) {
    const x = ((lon + 180) / 360) * 1024;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const y = ((90 - lat) / 180) * 512;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  const extraRegions = [
    // Italy peninsula
    { color: '#86efac', poly: [[7, 45], [14, 46], [16, 42], [18, 40], [16, 38], [13, 38], [12, 42], [9, 44]] },
    // Scandinavia
    { color: '#86efac', poly: [[5, 58], [11, 56], [19, 59], [24, 66], [28, 70], [20, 70], [13, 66], [7, 62]] },
    // Japan islands
    { color: '#34d399', poly: [[130, 31], [136, 34], [141, 38], [145, 44], [141, 45], [139, 41], [136, 36], [131, 33]] },
  ];

  for (const cont of [...CONTINENTS, ...extraRegions]) {
    ctx.fillStyle = cont.color;
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    cont.poly.forEach(([lon, lat], idx) => {
      const x = ((lon + 180) / 360) * 1024;
      const y = ((90 - lat) / 180) * 512;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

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

function paintFlagCanvas(ctx, country) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const id = country?.id || 'IT';
  const colors = country?.theme?.colors || ['#009246', '#ffffff', '#ce2b37'];

  if (id === 'JP') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#bc002d';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, h * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'SE') {
    ctx.fillStyle = '#006aa7';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fecc00';
    ctx.fillRect(w * 0.29, 0, w * 0.14, h);
    ctx.fillRect(0, h * 0.4, w, h * 0.2);
  } else if (id === 'IT') {
    ctx.fillStyle = '#009246';
    ctx.fillRect(0, 0, w / 3, h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(w / 3, 0, w / 3, h);
    ctx.fillStyle = '#ce2b37';
    ctx.fillRect((w * 2) / 3, 0, w / 3, h);
  } else {
    ctx.fillStyle = colors[0] || '#0284c7';
    ctx.fillRect(0, 0, w, h / 3);
    ctx.fillStyle = colors[1] || '#ffffff';
    ctx.fillRect(0, h / 3, w, h / 3);
    ctx.fillStyle = colors[2] || '#facc15';
    ctx.fillRect(0, (h * 2) / 3, w, h / 3);
  }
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

  const truckTriangles = countGroupTriangles(truckGroup);
  return {
    truckGroup,
    bodyGroup,
    wheels,
    flames: [flameL, flameR],
    materials: { matHood, matCab, matBed },
    truckTriangles,
  };
}

function buildItalyLandmarks(dummy) {
  const group = new THREE.Group();

  const colosseumGroup = new THREE.Group();
  colosseumGroup.position.set(-11.5, 4.9, -23.5);
  const colMat = new THREE.MeshLambertMaterial({ color: '#e7d3b0' });
  const colArchMat = new THREE.MeshBasicMaterial({ color: '#4eb8ff' });
  const colBase = new THREE.Mesh(new THREE.BoxGeometry(10.8, 4.6, 2.0), colMat);
  const colTop = new THREE.Mesh(new THREE.BoxGeometry(8.4, 2.0, 1.8), colMat);
  colTop.position.set(-0.7, 3.2, 0);
  const archInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.25, 2.1, 2.15), colArchMat, 4);
  for (let a = 0; a < 4; a++) {
    dummy.position.set(-3.4 + a * 2.25, -0.35, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    archInst.setMatrixAt(a, dummy.matrix);
  }
  archInst.instanceMatrix.needsUpdate = true;
  colosseumGroup.add(colBase, colTop, archInst);
  group.add(colosseumGroup);

  const pisaGroup = new THREE.Group();
  pisaGroup.position.set(10.8, 4.5, -23.0);
  pisaGroup.rotation.z = -0.15;
  const pisaTower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 1.4, 6.0, 10),
    new THREE.MeshLambertMaterial({ color: '#f8fafc' })
  );
  pisaTower.position.y = 2.9;
  const pisaBell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 1.0, 1.3, 10),
    new THREE.MeshLambertMaterial({ color: '#cbd5e1' })
  );
  pisaBell.position.y = 6.4;
  pisaGroup.add(pisaTower, pisaBell);
  group.add(pisaGroup);

  return { group, colArchMat };
}

function buildJapanLandmarks(dummy) {
  const group = new THREE.Group();

  // Mount Fuji with snow cap (positioned behind the stadium rim so base never floats over crowd)
  const fujiGroup = new THREE.Group();
  fujiGroup.position.set(-8.5, 4.0, -31.8);
  const mountainMesh = new THREE.Mesh(
    new THREE.ConeGeometry(9.8, 9.2, 14),
    new THREE.MeshLambertMaterial({ color: '#334155' })
  );
  mountainMesh.position.y = 4.4;
  const snowCap = new THREE.Mesh(
    new THREE.ConeGeometry(3.6, 3.4, 14),
    new THREE.MeshLambertMaterial({ color: '#ffffff' })
  );
  snowCap.position.y = 7.4;
  fujiGroup.add(mountainMesh, snowCap);
  group.add(fujiGroup);

  // Vermilion Torii Gate
  const toriiGroup = new THREE.Group();
  toriiGroup.position.set(10.2, 4.6, -22.5);
  const toriiMat = new THREE.MeshLambertMaterial({ color: '#dc2626' });
  const pillarGeo = new THREE.CylinderGeometry(0.32, 0.38, 6.2, 8);
  const pillarL = new THREE.Mesh(pillarGeo, toriiMat);
  pillarL.position.set(-2.1, 3.0, 0);
  const pillarR = new THREE.Mesh(pillarGeo, toriiMat);
  pillarR.position.set(2.1, 3.0, 0);
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.65, 0.9), toriiMat);
  topBeam.position.set(0, 6.25, 0);
  const subBeam = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.45, 0.6), toriiMat);
  subBeam.position.set(0, 4.9, 0);
  toriiGroup.add(pillarL, pillarR, topBeam, subBeam);
  group.add(toriiGroup);

  // Sakura blossom clusters (1 InstancedMesh)
  const sakuraInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1.15, 0),
    new THREE.MeshLambertMaterial({ color: '#f9a8d4' }),
    6
  );
  const sakuraCoords = [
    [5.2, 6.6, -22.2, 1.0],
    [6.4, 7.3, -22.4, 0.85],
    [14.8, 6.8, -22.0, 1.05],
    [16.0, 7.5, -22.2, 0.85],
    [-16.4, 6.5, -22.4, 1.0],
    [-15.2, 7.2, -22.6, 0.82],
  ];
  for (let i = 0; i < sakuraCoords.length; i++) {
    const [x, y, z, s] = sakuraCoords[i];
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    sakuraInst.setMatrixAt(i, dummy.matrix);
  }
  sakuraInst.instanceMatrix.needsUpdate = true;
  group.add(sakuraInst);

  return { group };
}

function buildSwedenLandmarks(dummy) {
  const group = new THREE.Group();

  // Aurora Borealis ribbons in Nordic sky
  const auroraA = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 3.2, 8, 1),
    new THREE.MeshBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    })
  );
  auroraA.position.set(-2.5, 13.5, -24.5);
  auroraA.rotation.z = 0.12;
  const auroraB = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 2.4, 8, 1),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
    })
  );
  auroraB.position.set(4.5, 11.6, -24.0);
  auroraB.rotation.z = -0.1;
  group.add(auroraA, auroraB);

  // Nordic pine forest cluster (1 InstancedMesh)
  const pineInst = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1.35, 4.8, 7),
    new THREE.MeshLambertMaterial({ color: '#0f766e' }),
    6
  );
  const pineCoords = [
    [-15.2, 6.6, -22.5, 1.1],
    [-12.6, 7.0, -23.0, 1.25],
    [-10.1, 6.5, -22.5, 0.95],
    [11.8, 6.7, -22.6, 1.0],
    [14.2, 7.2, -23.0, 1.25],
    [16.5, 6.6, -22.4, 1.0],
  ];
  for (let i = 0; i < pineCoords.length; i++) {
    const [x, y, z, s] = pineCoords[i];
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, i * 0.4, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    pineInst.setMatrixAt(i, dummy.matrix);
  }
  pineInst.instanceMatrix.needsUpdate = true;
  group.add(pineInst);

  // Viking Longship silhouette with blue/gold sail
  const shipGroup = new THREE.Group();
  shipGroup.position.set(0.5, 5.2, -23.0);
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(9.2, 1.5, 2.0),
    new THREE.MeshLambertMaterial({ color: '#92400e' })
  );
  hull.position.y = 0.8;
  const prow = new THREE.Mesh(
    new THREE.ConeGeometry(0.75, 2.5, 6),
    new THREE.MeshLambertMaterial({ color: '#facc15' })
  );
  prow.position.set(-4.8, 2.2, 0);
  prow.rotation.z = 0.45;
  const sailBlue = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 4.0, 0.35),
    new THREE.MeshLambertMaterial({ color: '#0284c7' })
  );
  sailBlue.position.set(0, 4.0, 0);
  const sailGold = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 4.02, 0.42),
    new THREE.MeshLambertMaterial({ color: '#fecc00' })
  );
  sailGold.position.set(0, 4.0, 0);
  shipGroup.add(hull, prow, sailBlue, sailGold);
  group.add(shipGroup);

  return { group };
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

  // Interactive country pins attached to earthMesh so they spin with Earth
  const pinCount = Math.max(1, countries.length);
  const pinStemGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.48, 6);
  pinStemGeo.translate(0, 0.24, 0);
  const pinHeadGeo = new THREE.OctahedronGeometry(0.22, 0);
  const pinRingGeo = new THREE.RingGeometry(0.18, 0.31, 14);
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
    new THREE.MeshBasicMaterial({ color: '#fde047', side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
    pinCount
  );

  countries.forEach((c, idx) => {
    latLonToVec3(c.lat, c.lon, 3.2, tmpVec);
    tmpNormal.copy(tmpVec).normalize();
    dummy.position.copy(tmpVec);
    dummy.quaternion.setFromUnitVectors(upVec, tmpNormal);
    dummy.scale.setScalar(1.0);
    dummy.updateMatrix();
    pinStems.setMatrixAt(idx, dummy.matrix);

    latLonToVec3(c.lat, c.lon, 3.24, tmpVec);
    dummy.position.copy(tmpVec);
    dummy.quaternion.setFromUnitVectors(upVec, tmpNormal);
    dummy.scale.setScalar(1.1);
    dummy.updateMatrix();
    pinRings.setMatrixAt(idx, dummy.matrix);

    latLonToVec3(c.lat, c.lon, 3.74, tmpVec);
    dummy.position.copy(tmpVec);
    dummy.quaternion.identity();
    dummy.scale.setScalar(1.25);
    dummy.updateMatrix();
    pinHeads.setMatrixAt(idx, dummy.matrix);
    tmpColor.set(c.theme?.colors?.[0] || '#facc15');
    pinHeads.setColorAt(idx, tmpColor);
  });
  pinStems.instanceMatrix.needsUpdate = true;
  pinHeads.instanceMatrix.needsUpdate = true;
  pinRings.instanceMatrix.needsUpdate = true;
  if (pinHeads.instanceColor) pinHeads.instanceColor.needsUpdate = true;
  earthMesh.add(pinStems, pinRings, pinHeads);

  // First-tap spectacle ring on globe
  const spectacleRing = new THREE.Mesh(
    new THREE.RingGeometry(3.48, 3.64, 28),
    new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0, side: THREE.DoubleSide })
  );
  globeGroup.add(spectacleRing);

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

  // Landmarks (3 country groups toggled via .visible)
  const landmarksIT = buildItalyLandmarks(dummy);
  const landmarksJP = buildJapanLandmarks(dummy);
  const landmarksSE = buildSwedenLandmarks(dummy);
  stadiumGroup.add(landmarksIT.group, landmarksJP.group, landmarksSE.group);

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

  // Monster Truck (< 1,500 tris)
  const truckRig = buildMonsterTruck();
  if (truckRig.truckTriangles >= 1500) {
    throw new Error(`Truck triangle budget exceeded: ${truckRig.truckTriangles}`);
  }
  truckRig.truckGroup.scale.setScalar(1.22);
  stadiumGroup.add(truckRig.truckGroup);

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

  // Pooled Fireworks (1 InstancedMesh)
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
  stadiumGroup.add(fwInst);

  const bgGlobe = new THREE.Color('#091326');
  const bgStadium = new THREE.Color('#4eb8ff');

  let activeCountryId = null;
  let activeLandmarkKey = 'colosseum+pisa';

  function applyCountryTheme(country) {
    if (!country || !country.theme) return;
    const th = country.theme;
    activeCountryId = country.id;

    bgStadium.set(th.skyColor || '#4eb8ff');
    floorMat.color.set(th.groundTint || '#d49552');
    trackMat.color.set(th.groundTrackTint || '#b57332');

    const cols = th.colors || ['#009246', '#ffffff', '#ce2b37'];
    wallLowerMat.color.set(cols[0] || '#009246');
    wallMidMat.color.set(cols[1] || '#f8fafc');
    wallTopMat.color.set(cols[2] || '#ce2b37');

    // Tint truck livery to match country colors
    truckRig.materials.matHood.color.set(cols[0] || '#16a34a');
    truckRig.materials.matCab.color.set(cols[1] || '#f8fafc');
    truckRig.materials.matBed.color.set(cols[2] || '#e11d48');

    // Ramp & crowd palette
    rampMat.color.set(cols[0] || '#ef4444');
    const crowdPal = th.crowdPalette || cols;
    for (let g = 0; g < 3; g++) {
      crowdMats[g].color.set(crowdPal[g % crowdPal.length] || '#ffffff');
    }

    // Rim flags
    for (let i = 0; i < 12; i++) {
      tmpColor.set(cols[i % cols.length] || '#ffffff');
      flagsInst.setColorAt(i, tmpColor);
    }
    if (flagsInst.instanceColor) flagsInst.instanceColor.needsUpdate = true;

    // Fireworks palette (country colors + bright gold)
    const fwPalette = [cols[0], cols[1], cols[2], '#fde047'];
    for (let i = 0; i < FIREWORK_POOL_SIZE; i++) {
      tmpColor.set(fwPalette[i % 4] || '#fde047');
      fwInst.setColorAt(i, tmpColor);
    }
    if (fwInst.instanceColor) fwInst.instanceColor.needsUpdate = true;

    // Paint hero flag banner
    paintFlagCanvas(flagBannerCtx, country);
    flagBannerTex.needsUpdate = true;

    // Toggle country-specific landmark group
    const landmarkList = Array.isArray(th.landmarks) ? th.landmarks : [];
    const showIT = landmarkList.includes('colosseum') || country.id === 'IT';
    const showJP = landmarkList.includes('fuji') || country.id === 'JP';
    const showSE = landmarkList.includes('aurora') || country.id === 'SE';

    landmarksIT.group.visible = showIT;
    landmarksJP.group.visible = showJP;
    landmarksSE.group.visible = showSE;
    landmarksIT.colArchMat.color.set(th.skyColor || '#4eb8ff');

    activeLandmarkKey = landmarkList.join('+') || country.id;
  }

  if (countries.length > 0) {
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

  // Warm-up shader compile for globe + all 3 landmark groups once before frames run
  globeGroup.visible = true;
  stadiumGroup.visible = false;
  scene.background = bgGlobe;
  camera.position.set(0, 1.0, 9.8);
  camera.lookAt(0, 0, 0);
  renderer.compile(scene, camera);
  renderer.render(scene, camera);

  globeGroup.visible = false;
  stadiumGroup.visible = true;
  landmarksIT.group.visible = true;
  landmarksJP.group.visible = true;
  landmarksSE.group.visible = true;
  scene.background = bgStadium;
  camera.position.set(0, 10.8, 22.0);
  camera.lookAt(0, 2.2, 0);
  renderer.compile(scene, camera);
  renderer.render(scene, camera);
  if (countries.length > 0) {
    applyCountryTheme(countries[0]);
  }

  let lastDrawCalls = 0;
  let lastTriangles = 0;

  function render(simState) {
    const isGlobe = simState.activeScene === 'globe';
    globeGroup.visible = isGlobe;
    stadiumGroup.visible = !isGlobe;

    if (isGlobe) {
      scene.background = bgGlobe;
      const zoom = simState.globe.zoom || 1.0;
      camera.position.set(0, 0.9, 9.8 / zoom);
      camera.lookAt(0, 0, 0);

      earthMesh.rotation.y = -simState.globe.lonDeg * DEG2RAD - Math.PI / 2;
      earthMesh.rotation.x = simState.globe.latDeg * DEG2RAD * 0.42;

      const pa = simState.globe.planeAngle;
      planeGroup.position.set(Math.cos(pa) * 4.35, Math.sin(pa * 2) * 0.75, Math.sin(pa) * 4.35);
      planeGroup.rotation.y = -pa;

      const sp = simState.globe.spectaclePulse || 0;
      if (sp > 0.01) {
        spectacleRing.visible = true;
        const scale = 1.0 + (1.0 - sp) * 0.48;
        spectacleRing.scale.setScalar(scale);
        spectacleRing.material.opacity = sp * 0.55;
        spectacleRing.lookAt(camera.position);
      } else {
        spectacleRing.visible = false;
      }

      // Pulse pin halos smoothly
      const pulse = 1.0 + Math.sin(simState.globe.pulsePhase) * 0.22;
      for (let idx = 0; idx < countries.length; idx++) {
        const c = countries[idx];
        latLonToVec3(c.lat, c.lon, 3.24, tmpVec);
        tmpNormal.copy(tmpVec).normalize();
        dummy.position.copy(tmpVec);
        dummy.quaternion.setFromUnitVectors(upVec, tmpNormal);
        dummy.scale.setScalar(pulse);
        dummy.updateMatrix();
        pinRings.setMatrixAt(idx, dummy.matrix);
      }
      pinRings.instanceMatrix.needsUpdate = true;

      // Ensure matrices updated for accurate screen-space pin projection
      earthMesh.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
    } else {
      if (simState.activeCountry && simState.activeCountry.id !== activeCountryId) {
        applyCountryTheme(simState.activeCountry);
      }
      scene.background = bgStadium;
      const st = simState.stadium;
      const t = st.truck;

      const camX = t.x * 0.42;
      const camZ = 22.0 + t.z * 0.28;
      camera.position.set(camX, 10.8, camZ);
      camera.lookAt(t.x * 0.55, 2.2 + t.y * 0.35, t.z * 0.4);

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

      // Crowd wave
      for (let g = 0; g < 3; g++) {
        crowdMeshes[g].position.y = Math.max(0, Math.sin(st.crowdPhase + g * 2.1)) * 0.45;
      }

      // Fireworks
      const fw = st.fireworks;
      for (let i = 0; i < FIREWORK_POOL_SIZE; i++) {
        const p = fw[i];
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

    renderer.render(scene, camera);
    lastDrawCalls = renderer.info.render.calls;
    lastTriangles = renderer.info.render.triangles;
  }

  function projectCountries(countryList) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const earthWorldPos = new THREE.Vector3();
    earthMesh.getWorldPosition(earthWorldPos);

    return countryList.map((c) => {
      latLonToVec3(c.lat, c.lon, 3.58, tmpVec);
      tmpVec.applyMatrix4(earthMesh.matrixWorld);
      tmpNormal.copy(tmpVec).sub(earthWorldPos).normalize();
      const toCam = new THREE.Vector3().copy(camera.position).sub(tmpVec).normalize();
      const facing = tmpNormal.dot(toCam);

      const projected = tmpVec.clone().project(camera);
      const x = (projected.x * 0.5 + 0.5) * w;
      const y = (-projected.y * 0.5 + 0.5) * h;

      return {
        id: c.id,
        x,
        y,
        visible: facing > 0.0 && projected.z < 1,
        facing,
      };
    });
  }

  function pickCountryAt(clientX, clientY, countryList, maxRadiusPx = 64) {
    const projections = projectCountries(countryList);
    let best = null;
    let bestDist = maxRadiusPx;
    for (let i = 0; i < projections.length; i++) {
      const p = projections[i];
      if (!p.visible) continue;
      const d = Math.hypot(clientX - p.x, clientY - p.y);
      if (d < bestDist) {
        bestDist = d;
        best = countryList[i];
      }
    }
    return best;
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

  function dispose() {
    earthTex.dispose();
    flagBannerTex.dispose();
    renderer.dispose();
  }

  return {
    render,
    resize,
    applyCountryTheme,
    projectCountries,
    pickCountryAt,
    getStats,
    getThemeState,
    dispose,
  };
}
