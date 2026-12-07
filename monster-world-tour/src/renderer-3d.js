import * as THREE from '../vendor/three.module.min.js';
import { CONTINENTS, FIREWORK_POOL_SIZE, GLOBE_PINS, SAMPLE_THEME } from './spike-sim.js';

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
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Bright ocean gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#38bdf8');
  grad.addColorStop(0.5, '#0284c7');
  grad.addColorStop(1, '#1d4ed8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Polar caps
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(0, 0, 512, 16);
  ctx.fillRect(0, 240, 512, 16);

  // Subtle lat/lon lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  for (let lon = -150; lon <= 150; lon += 30) {
    const x = ((lon + 180) / 360) * 512;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const y = ((90 - lat) / 180) * 256;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Continents
  for (const cont of CONTINENTS) {
    ctx.fillStyle = cont.color;
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    cont.poly.forEach(([lon, lat], idx) => {
      const x = ((lon + 180) / 360) * 512;
      const y = ((90 - lat) / 180) * 256;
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
  // Wedge prism centered at X=0, Z=0, climbing from -length/2 to +length/2
  const hw = width / 2;
  const hl = length / 2;
  const positions = new Float32Array([
    // Sloped top (2 tris)
    -hl, 0, -hw,  hl, height, -hw,  hl, height, hw,
    -hl, 0, -hw,  hl, height, hw,  -hl, 0, hw,
    // Back vertical face (2 tris)
    hl, 0, -hw,  hl, 0, hw,  hl, height, hw,
    hl, 0, -hw,  hl, height, hw,  hl, height, -hw,
    // Left side (1 tri)
    -hl, 0, -hw,  hl, 0, -hw,  hl, height, -hw,
    // Right side (1 tri)
    -hl, 0, hw,  hl, height, hw,  hl, 0, hw,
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

  const matRed = new THREE.MeshLambertMaterial({ color: '#e11d48' });
  const matWhite = new THREE.MeshLambertMaterial({ color: '#f8fafc' });
  const matGreen = new THREE.MeshLambertMaterial({ color: '#16a34a' });
  const matGlass = new THREE.MeshLambertMaterial({ color: '#38bdf8' });
  const matGold = new THREE.MeshLambertMaterial({ color: '#facc15' });
  const matDark = new THREE.MeshLambertMaterial({ color: '#1e293b' });
  const matTire = new THREE.MeshLambertMaterial({ color: '#111827' });
  const matFlame = new THREE.MeshBasicMaterial({ color: '#fb923c' });

  // Lower chassis frame
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.38, 1.55), matDark);
  chassis.position.set(0, 1.12, 0);
  bodyGroup.add(chassis);

  // Main truck body (Italian flag racing livery: green front, white mid, red rear)
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 1.85), matGreen);
  hood.position.set(1.05, 1.62, 0);
  bodyGroup.add(hood);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.25, 1.82), matWhite);
  cab.position.set(-0.08, 1.88, 0);
  bodyGroup.add(cab);

  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.78, 1.85), matRed);
  bed.position.set(-1.12, 1.66, 0);
  bodyGroup.add(bed);

  // Windshield + side windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 1.6), matGlass);
  windshield.position.set(0.56, 2.08, 0);
  windshield.rotation.z = -0.25;
  bodyGroup.add(windshield);

  // Roof badge star / crest
  const roofCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.14, 6), matGold);
  roofCrest.position.set(-0.08, 2.58, 0);
  bodyGroup.add(roofCrest);

  // Front bull-bar & headlights
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 2.02), matGold);
  bumper.position.set(1.72, 1.32, 0);
  bodyGroup.add(bumper);

  const lampGeo = new THREE.BoxGeometry(0.12, 0.24, 0.32);
  const lampL = new THREE.Mesh(lampGeo, matGold);
  lampL.position.set(1.66, 1.7, -0.62);
  const lampR = new THREE.Mesh(lampGeo, matGold);
  lampR.position.set(1.66, 1.7, 0.62);
  bodyGroup.add(lampL, lampR);

  // Twin exhaust stacks + nitro flame cones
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

  // 4 monster wheels (12-sided cylinders -> 48 tris each, very low-poly!)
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
    truckTriangles,
  };
}

export function createRenderer3D(canvas, onContextLost) {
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

  // ---------------- GLOBE GROUP ----------------
  const globeGroup = new THREE.Group();
  scene.add(globeGroup);

  const earthTex = createEarthTexture();
  const earthMesh = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 26, 18),
    new THREE.MeshLambertMaterial({ map: earthTex })
  );
  globeGroup.add(earthMesh);

  // Soft atmosphere halo ring
  const haloMesh = new THREE.Mesh(
    new THREE.SphereGeometry(3.34, 24, 16),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.16,
      side: THREE.BackSide,
    })
  );
  globeGroup.add(haloMesh);

  // Starfield (140 points, 1 draw call)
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
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#f8fafc', size: 0.24 }));
  globeGroup.add(stars);

  // Country pins (2 InstancedMeshes attached to earthMesh so they rotate with Earth!)
  const pinStemGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.45, 6);
  pinStemGeo.translate(0, 0.22, 0);
  const pinHeadGeo = new THREE.OctahedronGeometry(0.16, 0);
  const pinStems = new THREE.InstancedMesh(
    pinStemGeo,
    new THREE.MeshBasicMaterial({ color: '#f8fafc' }),
    GLOBE_PINS.length
  );
  const pinHeads = new THREE.InstancedMesh(
    pinHeadGeo,
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    GLOBE_PINS.length
  );
  const dummy = new THREE.Object3D();
  const pinVec = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const pinColor = new THREE.Color();

  GLOBE_PINS.forEach((pin, idx) => {
    latLonToVec3(pin.lat, pin.lon, 3.2, pinVec);
    dummy.position.copy(pinVec);
    dummy.quaternion.setFromUnitVectors(upVec, pinVec.clone().normalize());
    dummy.scale.setScalar(pin.isFeatured ? 1.35 : 1.0);
    dummy.updateMatrix();
    pinStems.setMatrixAt(idx, dummy.matrix);

    latLonToVec3(pin.lat, pin.lon, 3.68, pinVec);
    dummy.position.copy(pinVec);
    dummy.scale.setScalar(pin.isFeatured ? 1.45 : 1.0);
    dummy.updateMatrix();
    pinHeads.setMatrixAt(idx, dummy.matrix);
    pinColor.set(pin.color);
    pinHeads.setColorAt(idx, pinColor);
  });
  pinStems.instanceMatrix.needsUpdate = true;
  pinHeads.instanceMatrix.needsUpdate = true;
  if (pinHeads.instanceColor) pinHeads.instanceColor.needsUpdate = true;
  earthMesh.add(pinStems, pinHeads);

  // Tiny tour plane orbiting Earth
  const planeGroup = new THREE.Group();
  const planeFuselage = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.62, 6),
    new THREE.MeshBasicMaterial({ color: '#fde047' })
  );
  planeFuselage.rotation.x = Math.PI / 2;
  const planeWing = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.04, 0.2),
    new THREE.MeshBasicMaterial({ color: '#ef4444' })
  );
  planeGroup.add(planeFuselage, planeWing);
  globeGroup.add(planeGroup);

  // ---------------- STADIUM GROUP ----------------
  const stadiumGroup = new THREE.Group();
  scene.add(stadiumGroup);

  // Arena dirt floor + track ring
  const floorMesh = new THREE.Mesh(
    new THREE.CircleGeometry(23, 28),
    new THREE.MeshLambertMaterial({ color: SAMPLE_THEME.dirt })
  );
  floorMesh.rotation.x = -Math.PI / 2;
  stadiumGroup.add(floorMesh);

  const trackRing = new THREE.Mesh(
    new THREE.RingGeometry(10.5, 14.5, 28),
    new THREE.MeshLambertMaterial({ color: SAMPLE_THEME.dirtDark, side: THREE.DoubleSide })
  );
  trackRing.rotation.x = -Math.PI / 2;
  trackRing.position.y = 0.02;
  stadiumGroup.add(trackRing);

  // Outer stadium bowl walls in Italian green / white / red tiers
  const wallLower = new THREE.Mesh(
    new THREE.CylinderGeometry(23.5, 22.8, 2.2, 28, 1, true),
    new THREE.MeshLambertMaterial({ color: '#009246', side: THREE.DoubleSide })
  );
  wallLower.position.y = 1.1;
  const wallMid = new THREE.Mesh(
    new THREE.CylinderGeometry(26.5, 23.5, 2.4, 28, 1, true),
    new THREE.MeshLambertMaterial({ color: '#f8fafc', side: THREE.DoubleSide })
  );
  wallMid.position.y = 3.2;
  const wallTop = new THREE.Mesh(
    new THREE.CylinderGeometry(27.5, 26.5, 1.8, 28, 1, true),
    new THREE.MeshLambertMaterial({ color: '#ce2b37', side: THREE.DoubleSide })
  );
  wallTop.position.y = 5.2;
  stadiumGroup.add(wallLower, wallMid, wallTop);

  // Landmarks: Colosseum arch facade & Leaning Tower of Pisa in background
  const colosseumGroup = new THREE.Group();
  colosseumGroup.position.set(-11.5, 4.8, -23.5);
  const colMat = new THREE.MeshLambertMaterial({ color: '#e7d3b0' });
  const colArchMat = new THREE.MeshBasicMaterial({ color: '#56b8ff' });
  const colBase = new THREE.Mesh(new THREE.BoxGeometry(10.5, 4.4, 2.0), colMat);
  const colTop = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.9, 1.8), colMat);
  colTop.position.set(-0.7, 3.1, 0);
  // 4 arch cutouts merged into 1 InstancedMesh (1 draw call)
  const archInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 2.0, 2.15), colArchMat, 4);
  for (let a = 0; a < 4; a++) {
    dummy.position.set(-3.3 + a * 2.2, -0.3, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    archInst.setMatrixAt(a, dummy.matrix);
  }
  archInst.instanceMatrix.needsUpdate = true;
  colosseumGroup.add(colBase, colTop, archInst);
  stadiumGroup.add(colosseumGroup);

  const pisaGroup = new THREE.Group();
  pisaGroup.position.set(10.5, 4.5, -23.0);
  pisaGroup.rotation.z = -0.14;
  const pisaTower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.35, 5.8, 10),
    new THREE.MeshLambertMaterial({ color: '#f1f5f9' })
  );
  pisaTower.position.y = 2.8;
  const pisaBell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 0.98, 1.2, 10),
    new THREE.MeshLambertMaterial({ color: '#cbd5e1' })
  );
  pisaBell.position.y = 6.2;
  pisaGroup.add(pisaTower, pisaBell);
  stadiumGroup.add(pisaGroup);

  // Instanced tricolor flags around rim (12 flags, 1 draw call)
  const flagGeo = new THREE.BoxGeometry(1.4, 0.9, 0.08);
  const flagsInst = new THREE.InstancedMesh(
    flagGeo,
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    12
  );
  const flagColors = ['#009246', '#ffffff', '#ce2b37'];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 26.8, 6.8, Math.sin(a) * 26.8);
    dummy.rotation.set(0, -a, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    flagsInst.setMatrixAt(i, dummy.matrix);
    pinColor.set(flagColors[i % 3]);
    flagsInst.setColorAt(i, pinColor);
  }
  flagsInst.instanceMatrix.needsUpdate = true;
  if (flagsInst.instanceColor) flagsInst.instanceColor.needsUpdate = true;
  stadiumGroup.add(flagsInst);

  // Instanced Crowd: 360 low-poly spectators in 3 InstancedMeshes (120 each, 3 draw calls total)
  const crowdGeo = new THREE.BoxGeometry(0.55, 0.95, 0.45);
  const crowdMeshes = [];
  for (let g = 0; g < 3; g++) {
    const cm = new THREE.InstancedMesh(
      crowdGeo,
      new THREE.MeshBasicMaterial({ color: SAMPLE_THEME.crowdColors[g] }),
      120
    );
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
  }

  // 2 Ramps
  const rampMat = new THREE.MeshLambertMaterial({ color: '#ef4444' });
  const rampTrimMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
  for (const r of [
    { x: -7.5, z: 0, width: 3.4, length: 4.8, height: 1.9, dir: 1 },
    { x: 7.5, z: 0, width: 3.4, length: 4.8, height: 1.9, dir: -1 },
  ]) {
    const rMesh = new THREE.Mesh(createRampGeometry(r.width, r.length, r.height), rampMat);
    rMesh.position.set(r.x, 0.02, r.z);
    if (r.dir < 0) rMesh.rotation.y = Math.PI;
    stadiumGroup.add(rMesh);

    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.16, r.width), rampTrimMat);
    lip.position.set(r.x + r.dir * (r.length * 0.48), r.height, r.z);
    stadiumGroup.add(lip);
  }

  // 5 Crushable Cars via 3 InstancedMeshes (3 draw calls total instead of 20!)
  const carColors = ['#38bdf8', '#facc15', '#a855f7', '#fb923c', '#22c55e'];
  const carYaws = [0, 0.7, 1.4, 2.1, 2.8];
  const carBodyGeo = new THREE.BoxGeometry(2.1, 0.72, 1.15);
  carBodyGeo.translate(0, 0.48, 0);
  const carRoofGeo = new THREE.BoxGeometry(1.15, 0.5, 1.02);
  carRoofGeo.translate(-0.08, 1.02, 0);
  const carWheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 1.24, 8);
  carWheelGeo.rotateX(Math.PI / 2);

  const carBodiesInst = new THREE.InstancedMesh(
    carBodyGeo,
    new THREE.MeshLambertMaterial({ color: '#ffffff' }),
    5
  );
  const carRoofsInst = new THREE.InstancedMesh(
    carRoofGeo,
    new THREE.MeshLambertMaterial({ color: '#ffffff' }),
    5
  );
  const carWheelsInst = new THREE.InstancedMesh(
    carWheelGeo,
    new THREE.MeshLambertMaterial({ color: '#1e293b' }),
    10
  );
  for (let i = 0; i < 5; i++) {
    pinColor.set(carColors[i]);
    carBodiesInst.setColorAt(i, pinColor);
    carRoofsInst.setColorAt(i, pinColor);
  }
  if (carBodiesInst.instanceColor) carBodiesInst.instanceColor.needsUpdate = true;
  if (carRoofsInst.instanceColor) carRoofsInst.instanceColor.needsUpdate = true;
  stadiumGroup.add(carBodiesInst, carRoofsInst, carWheelsInst);

  // Monster Truck (< 1,500 tris)
  const truckRig = buildMonsterTruck();
  if (truckRig.truckTriangles >= 1500) {
    throw new Error(`Truck triangle budget exceeded: ${truckRig.truckTriangles}`);
  }
  stadiumGroup.add(truckRig.truckGroup);

  // Blob Shadows ONLY (1 InstancedMesh of 6 discs: 1 truck + 5 cars)
  const shadowGeo = new THREE.CircleGeometry(1, 12);
  shadowGeo.rotateX(-Math.PI / 2);
  const blobShadows = new THREE.InstancedMesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.34, depthWrite: false }),
    6
  );
  stadiumGroup.add(blobShadows);

  // Pooled Fireworks (1 InstancedMesh of 180 sparks, 1 draw call)
  const fwGeo = new THREE.OctahedronGeometry(0.24, 0);
  const fwInst = new THREE.InstancedMesh(
    fwGeo,
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    FIREWORK_POOL_SIZE
  );
  const fwColors = [
    new THREE.Color('#fde047'),
    new THREE.Color('#ef4444'),
    new THREE.Color('#22c55e'),
    new THREE.Color('#38bdf8'),
  ];
  for (let i = 0; i < FIREWORK_POOL_SIZE; i++) {
    fwInst.setColorAt(i, fwColors[i % 4]);
    dummy.position.set(0, -50, 0);
    dummy.scale.setScalar(0.001);
    dummy.updateMatrix();
    fwInst.setMatrixAt(i, dummy.matrix);
  }
  fwInst.instanceMatrix.needsUpdate = true;
  if (fwInst.instanceColor) fwInst.instanceColor.needsUpdate = true;
  stadiumGroup.add(fwInst);

  const bgGlobe = new THREE.Color('#091326');
  const bgStadium = new THREE.Color('#56b8ff');

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }

  resize();

  // Warm-up shader compilation for BOTH groups before FPS meter starts
  globeGroup.visible = true;
  stadiumGroup.visible = false;
  scene.background = bgGlobe;
  camera.position.set(0, 1.6, 10.2);
  camera.lookAt(0, 0, 0);
  renderer.compile(scene, camera);
  renderer.render(scene, camera);

  globeGroup.visible = false;
  stadiumGroup.visible = true;
  scene.background = bgStadium;
  camera.position.set(0, 12.5, 25);
  camera.lookAt(0, 2.0, 0);
  renderer.compile(scene, camera);
  renderer.render(scene, camera);

  let lastDrawCalls = 0;
  let lastTriangles = 0;

  function render(simState) {
    const isGlobe = simState.activeScene === 'globe';
    globeGroup.visible = isGlobe;
    stadiumGroup.visible = !isGlobe;

    if (isGlobe) {
      scene.background = bgGlobe;
      camera.position.set(0, 1.3, 10.0);
      camera.lookAt(0, 0, 0);

      earthMesh.rotation.y = -simState.globe.lonDeg * DEG2RAD - Math.PI / 2;
      earthMesh.rotation.x = simState.globe.latDeg * DEG2RAD * 0.45;

      const pa = simState.globe.planeAngle;
      planeGroup.position.set(Math.cos(pa) * 4.35, Math.sin(pa * 2) * 0.75, Math.sin(pa) * 4.35);
      planeGroup.rotation.y = -pa;
    } else {
      scene.background = bgStadium;
      const st = simState.stadium;
      const t = st.truck;

      // Smooth chase/broadcast camera
      const camX = t.x * 0.42;
      const camZ = 23.5 + t.z * 0.25;
      camera.position.set(camX, 11.8, camZ);
      camera.lookAt(t.x * 0.55, 2.2 + t.y * 0.35, t.z * 0.4);

      // Update truck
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

      // Update truck blob shadow (index 0)
      const shadowScale = Math.max(0.75, 2.0 - t.y * 0.16);
      dummy.position.set(t.x, 0.04, t.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(shadowScale * 1.35, 1, shadowScale);
      dummy.updateMatrix();
      blobShadows.setMatrixAt(0, dummy.matrix);

      // Update 5 crushable cars + their blob shadows (indices 1..5)
      for (let i = 0; i < st.cars.length; i++) {
        const c = st.cars[i];
        const yaw = carYaws[i];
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

      // Animate crowd wave (3 group transforms = zero instance matrix uploads!)
      for (let g = 0; g < 3; g++) {
        crowdMeshes[g].position.y = Math.max(0, Math.sin(st.crowdPhase + g * 2.1)) * 0.42;
      }

      // Update fireworks pool
      const fw = st.fireworks;
      for (let i = 0; i < FIREWORK_POOL_SIZE; i++) {
        const p = fw[i];
        if (!p.active) {
          dummy.position.set(0, -50, 0);
          dummy.scale.setScalar(0.001);
        } else {
          const s = Math.max(0.15, (1 - p.life / p.maxLife) * 1.4);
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

  function getStats() {
    return {
      drawCalls: lastDrawCalls,
      triangles: lastTriangles,
      truckTriangles: truckRig.truckTriangles,
      rendererInfo,
    };
  }

  function dispose() {
    earthTex.dispose();
    renderer.dispose();
  }

  return {
    render,
    resize,
    getStats,
    dispose,
  };
}
