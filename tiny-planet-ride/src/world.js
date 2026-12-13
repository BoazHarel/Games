import * as THREE from '../vendor/three.module.min.js';
import {
  PLANET_R,
  DEG,
  TWO_PI,
  BRIDGE_START,
  BRIDGE_END,
  POND_CENTER,
  PUDDLE_START,
  PUDDLE_END,
  CONE_ANGLES,
  CAVE_START,
  CAVE_END,
  getTrackElevation,
  wrapAngle,
} from './track.js';
import { BIOMES, TIME_MOODS } from './biomes.js';
import { mulberry32, paintGeometry, mergeColoredGeometries } from './geo-utils.js';

function placeTrackAligned(obj, angle, heightAboveR, z = 0) {
  const r = PLANET_R + heightAboveR;
  obj.position.set(r * Math.sin(angle), r * Math.cos(angle), z);
  obj.rotation.set(0, 0, -angle);
}

function makeTrackMatrix(angle, heightAboveR, z = 0, scaleX = 1, scaleY = 1, scaleZ = 1, rx = 0, ry = 0, rz = 0) {
  const r = PLANET_R + heightAboveR;
  const pos = new THREE.Vector3(r * Math.sin(angle), r * Math.cos(angle), z);
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, -angle + rz));
  const s = new THREE.Vector3(scaleX, scaleY, scaleZ);
  return new THREE.Matrix4().compose(pos, q, s);
}

export class PlanetWorld {
  constructor(scene) {
    this.scene = scene;
    this.planetGroup = new THREE.Group();
    this.scene.add(this.planetGroup);

    this.biomeIndex = 0;
    this.targetBiomeIndex = 0;
    this.biomeBlend = 1;
    this.timeMoodKey = 'day';
    this.portalPrimed = false;

    this._initLights();
    this._initSky();
    this._initPlanetAndTrack();
    this._initPondAndBridge();
    this._initPuddleAndCones();
    this._initCampsite();
    this._initCaveTunnel();
    this._initWarpPortal();
    this._initBiomeScenery();
    this._initSkyFriends();

    this.applyBiomeImmediate(0);
  }

  _initLights() {
    this.hemiLight = new THREE.HemisphereLight(0xa8dbff, 0x82552b, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4d4, 1.55);
    this.sunLight.position.set(16, 26, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 65;
    this.sunLight.shadow.camera.left = -18;
    this.sunLight.shadow.camera.right = 18;
    this.sunLight.shadow.camera.top = 18;
    this.sunLight.shadow.camera.bottom = -18;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.035;
    this.scene.add(this.sunLight);
  }

  _initSky() {
    this.skyUniforms = {
      uZenith: { value: new THREE.Color('#4697e8') },
      uHorizon: { value: new THREE.Color('#cde9ff') },
      uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.52).normalize() },
      uSunColor: { value: new THREE.Color('#fff4d4') },
    };

    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        varying vec3 vWorldPos;
        void main() {
          vec3 d = normalize(vWorldPos);
          float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
          float t = smoothstep(0.18, 0.88, h);
          vec3 col = mix(uHorizon, uZenith, t);
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunDot, 18.0) * 0.24;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(140, 24, 16), skyMat);
    this.scene.add(this.skyMesh);

    // Twinkling starfield
    const rng = mulberry32(9001);
    const starCount = 220;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = rng() * TWO_PI;
      const phi = Math.acos(2 * rng() - 1);
      const r = 126;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xfff8dc,
      size: 1.35,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.starPoints = new THREE.Points(starGeo, this.starMat);
    this.scene.add(this.starPoints);

    // Fluffy Instanced Clouds (12 clouds x 4 puffs = 48 instances, 1 draw call)
    const puffGeo = new THREE.IcosahedronGeometry(1.0, 1);
    this.cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0.0,
    });
    this.cloudData = [];
    const cloudCount = 12;
    this.cloudInstanced = new THREE.InstancedMesh(puffGeo, this.cloudMat, cloudCount * 4);
    this.cloudInstanced.frustumCulled = false;

    const crng = mulberry32(4242);
    for (let i = 0; i < cloudCount; i++) {
      const baseAngle = (i / cloudCount) * TWO_PI + crng() * 0.25;
      const y = 10 + crng() * 14;
      const radius = 34 + crng() * 18;
      const speed = 0.014 + crng() * 0.015;
      const puffs = [];
      for (let p = 0; p < 4; p++) {
        puffs.push({
          dx: (p - 1.5) * 1.45 + (crng() - 0.5) * 0.4,
          dy: (p === 1 || p === 2 ? 0.55 : -0.1) + (crng() - 0.5) * 0.25,
          dz: (crng() - 0.5) * 0.9,
          s: p === 1 || p === 2 ? 1.85 + crng() * 0.45 : 1.25 + crng() * 0.35,
        });
      }
      this.cloudData.push({ angle: baseAngle, y, radius, speed, puffs });
    }
    this.scene.add(this.cloudInstanced);
  }

  _initPlanetAndTrack() {
    // Organic sculpted planet core
    const planetGeo = new THREE.SphereGeometry(PLANET_R, 56, 36);
    const pos = planetGeo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const len = v.length();
      const lat = Math.asin(Math.max(-1, Math.min(1, v.z / len)));
      const ang = wrapAngle(Math.atan2(v.x, v.y));

      // Keep track corridor & cave zone completely clean so nothing clips track/cave floor
      const inTrack = Math.abs(lat) < 0.26;
      const inCaveFootprint = ang >= 224 * DEG && ang <= 292 * DEG && Math.abs(lat) < 0.44;
      const inPond = ang >= 46 * DEG && ang <= 80 * DEG && lat > -0.25 && lat < 0.48;

      let rOffset = 0;
      if (!inTrack && !inCaveFootprint && !inPond) {
        const wave = Math.sin(v.x * 0.55) * Math.cos(v.y * 0.55) * Math.sin(v.z * 0.55);
        rOffset = wave * 0.28;
      } else if (inPond && !inTrack) {
        // Slight basin depression for sparkling pond
        rOffset = -0.35;
      }
      v.normalize().multiplyScalar(PLANET_R + rOffset);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    planetGeo.computeVertexNormals();

    this.planetMat = new THREE.MeshStandardMaterial({
      color: 0x67a93a,
      roughness: 0.88,
      metalness: 0.02,
      flatShading: true,
    });
    this.planetMesh = new THREE.Mesh(planetGeo, this.planetMat);
    this.planetMesh.receiveShadow = true;
    this.planetMesh.castShadow = false;
    this.planetGroup.add(this.planetMesh);

    // Continuous clay dirt track ribbon + sculpted ramps with side skirts
    const segs = 240;
    const halfW = 1.68;
    const skirtW = 2.38;
    const verts = [];
    const norms = [];
    const isEdge = [];

    const ringPoints = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * TWO_PI;
      const h = getTrackElevation(a);
      const rTop = PLANET_R + h;
      const rBase = PLANET_R - 0.12;
      const sx = Math.sin(a);
      const cy = Math.cos(a);
      ringPoints.push([
        new THREE.Vector3(rBase * sx, rBase * cy, -skirtW),
        new THREE.Vector3(rTop * sx, rTop * cy, -halfW),
        new THREE.Vector3(rTop * sx, rTop * cy, halfW),
        new THREE.Vector3(rBase * sx, rBase * cy, skirtW),
      ]);
    }

    const pushTri = (p1, p2, p3, edgeFlag) => {
      const e1 = new THREE.Vector3().subVectors(p2, p1);
      const e2 = new THREE.Vector3().subVectors(p3, p1);
      const n = new THREE.Vector3().crossVectors(e1, e2).normalize();
      verts.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z);
      norms.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
      isEdge.push(edgeFlag, edgeFlag, edgeFlag);
    };

    for (let i = 0; i < segs; i++) {
      const a0 = ringPoints[i];
      const a1 = ringPoints[i + 1];
      // Left skirt (0-1)
      pushTri(a0[0], a0[1], a1[1], 1);
      pushTri(a0[0], a1[1], a1[0], 1);
      // Top surface (1-2)
      pushTri(a0[1], a0[2], a1[2], 0);
      pushTri(a0[1], a1[2], a1[1], 0);
      // Right skirt (2-3)
      pushTri(a0[2], a0[3], a1[3], 1);
      pushTri(a0[2], a1[3], a1[2], 1);
    }

    const trackGeo = new THREE.BufferGeometry();
    trackGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    trackGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
    const colArr = new Float32Array(verts.length);
    trackGeo.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));

    this.trackIsEdge = isEdge;
    this.trackGeo = trackGeo;
    this.trackMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.90,
      metalness: 0.02,
      flatShading: true,
    });
    this.trackMesh = new THREE.Mesh(trackGeo, this.trackMat);
    this.trackMesh.receiveShadow = true;
    this.trackMesh.castShadow = false;
    this.planetGroup.add(this.trackMesh);
  }

  _updateTrackColors(biome) {
    const top = new THREE.Color(biome.trackColor);
    const edge = new THREE.Color(biome.trackEdgeColor);
    const arr = this.trackGeo.attributes.color.array;
    for (let i = 0; i < this.trackIsEdge.length; i++) {
      const c = this.trackIsEdge[i] ? edge : top;
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    this.trackGeo.attributes.color.needsUpdate = true;
  }

  _initPondAndBridge() {
    // Sparkling pond beside & under the wooden bridge (48°-78°)
    const pondGeo = new THREE.CylinderGeometry(3.45, 3.3, 0.25, 22);
    pondGeo.scale(1.12, 1.0, 0.95);
    this.pondMat = new THREE.MeshStandardMaterial({
      color: 0x259fd9,
      roughness: 0.14,
      metalness: 0.22,
    });
    this.pondMesh = new THREE.Mesh(pondGeo, this.pondMat);
    placeTrackAligned(this.pondMesh, POND_CENTER, -0.06, 2.55);
    this.pondMesh.receiveShadow = true;
    this.planetGroup.add(this.pondMesh);

    // Wooden plank bridge (52°-74°) arching cleanly over the track
    const bridgeParts = [];
    const plankCount = 15;
    for (let i = 0; i <= plankCount; i++) {
      const t = i / plankCount;
      const a = BRIDGE_START + (BRIDGE_END - BRIDGE_START) * t;
      const h = getTrackElevation(a);
      const r = PLANET_R + h + 0.02;

      const plank = new THREE.BoxGeometry(0.32, 0.12, 3.62);
      plank.rotateZ(-a);
      plank.translate(r * Math.sin(a), r * Math.cos(a), 0);
      bridgeParts.push(paintGeometry(plank, i % 2 === 0 ? '#b9783e' : '#a86933'));

      if (i % 3 === 0) {
        for (const pz of [-1.74, 1.74]) {
          const post = new THREE.BoxGeometry(0.16, 0.68, 0.16);
          post.rotateZ(-a);
          const pr = r + 0.26;
          post.translate(pr * Math.sin(a), pr * Math.cos(a), pz);
          bridgeParts.push(paintGeometry(post, '#8a5123'));
        }
      }
    }
    // Side rails along bridge arc
    for (let i = 0; i < plankCount; i++) {
      const t0 = i / plankCount;
      const t1 = (i + 1) / plankCount;
      const a0 = BRIDGE_START + (BRIDGE_END - BRIDGE_START) * t0;
      const a1 = BRIDGE_START + (BRIDGE_END - BRIDGE_START) * t1;
      const am = (a0 + a1) * 0.5;
      const hm = getTrackElevation(am);
      const rr = PLANET_R + hm + 0.52;
      for (const pz of [-1.74, 1.74]) {
        const rail = new THREE.BoxGeometry(0.40, 0.10, 0.12);
        rail.rotateZ(-am);
        rail.translate(rr * Math.sin(am), rr * Math.cos(am), pz);
        bridgeParts.push(paintGeometry(rail, '#c7874b'));
      }
    }

    this.bridgeMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.82,
    });
    this.bridgeMesh = new THREE.Mesh(mergeColoredGeometries(bridgeParts), this.bridgeMat);
    this.bridgeMesh.castShadow = true;
    this.bridgeMesh.receiveShadow = true;
    this.planetGroup.add(this.bridgeMesh);

    // Toy Yellow Duck bobbing on pond
    const duckGeo = mergeColoredGeometries([
      paintGeometry(new THREE.SphereGeometry(0.28, 10, 8), '#ffd524'),
      paintGeometry(new THREE.SphereGeometry(0.19, 10, 8).translate(0.18, 0.22, 0), '#ffd524'),
      paintGeometry(new THREE.ConeGeometry(0.08, 0.18, 6).rotateZ(-Math.PI / 2).translate(0.36, 0.20, 0), '#ff7b1c'),
    ]);
    this.duckMesh = new THREE.Mesh(duckGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }));
    placeTrackAligned(this.duckMesh, POND_CENTER - 0.04, 0.16, 3.6);
    this.planetGroup.add(this.duckMesh);

    // Leaping Toy Fish
    const fishGeo = mergeColoredGeometries([
      paintGeometry(new THREE.SphereGeometry(0.18, 10, 8).scale(1.6, 0.85, 0.55), '#ff6f3c'),
      paintGeometry(new THREE.ConeGeometry(0.13, 0.20, 5).rotateZ(Math.PI / 2).translate(-0.28, 0, 0), '#ffb703'),
    ]);
    this.fishMesh = new THREE.Mesh(fishGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }));
    placeTrackAligned(this.fishMesh, POND_CENTER + 0.06, 0.0, 2.9);
    this.planetGroup.add(this.fishMesh);
  }

  _initPuddleAndCones() {
    // Shallow Turquoise Splash Puddle (108°-120°)
    const puddleGeo = new THREE.CylinderGeometry(1.35, 1.35, 0.05, 18);
    puddleGeo.scale(1.85, 1.0, 0.88);
    this.puddleMat = new THREE.MeshStandardMaterial({
      color: 0x2fd3ea,
      roughness: 0.12,
      metalness: 0.2,
    });
    this.puddleMesh = new THREE.Mesh(puddleGeo, this.puddleMat);
    placeTrackAligned(this.puddleMesh, (PUDDLE_START + PUDDLE_END) * 0.5, 0.05, 0);
    this.puddleMesh.receiveShadow = true;
    this.planetGroup.add(this.puddleMesh);

    // 4 Bouncy Traffic Cones along 125°-135.5°
    const coneGeo = mergeColoredGeometries([
      paintGeometry(new THREE.BoxGeometry(0.42, 0.08, 0.42).translate(0, 0.04, 0), '#ff6d1f'),
      paintGeometry(new THREE.ConeGeometry(0.17, 0.52, 10).translate(0, 0.30, 0), '#ff6d1f'),
      paintGeometry(new THREE.CylinderGeometry(0.10, 0.13, 0.14, 10).translate(0, 0.34, 0), '#ffffff'),
    ]);
    this.coneInstanced = new THREE.InstancedMesh(
      coneGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }),
      CONE_ANGLES.length
    );
    this.coneInstanced.castShadow = false;
    this.cones = CONE_ANGLES.map((ang, idx) => ({
      angle: ang,
      z: idx % 2 === 0 ? 0.55 : -0.55,
      hit: false,
      flyT: 0,
      dirZ: idx % 2 === 0 ? 1 : -1,
    }));
    this._syncCones();
    this.planetGroup.add(this.coneInstanced);
  }

  _syncCones() {
    for (let i = 0; i < this.cones.length; i++) {
      const c = this.cones[i];
      const t = c.flyT;
      const zOff = c.z + c.dirZ * t * 3.4;
      const hOff = 0.04 + Math.sin(Math.min(1, t) * Math.PI) * 2.2;
      const spin = t * 8.0 * c.dirZ;
      const m = makeTrackMatrix(c.angle, hOff, zOff, 1, 1, 1, spin, spin * 0.6, spin * 0.4);
      this.coneInstanced.setMatrixAt(i, m);
    }
    this.coneInstanced.instanceMatrix.needsUpdate = true;
  }

  resetCones() {
    for (const c of this.cones) {
      c.hit = false;
      c.flyT = 0;
    }
    this._syncCones();
  }

  checkConeHits(vehicleAngle, jumpHeight) {
    if (jumpHeight > 0.72) return false;
    let anyHit = false;
    const a = wrapAngle(vehicleAngle);
    for (const c of this.cones) {
      if (!c.hit && Math.abs(a - c.angle) < 2.2 * DEG) {
        c.hit = true;
        anyHit = true;
      }
    }
    return anyHit;
  }

  _initCampsite() {
    const campParts = [];
    const rng = mulberry32(7711);

    // Colorful A-frame Tent at 152°, z = +3.35
    const addTent = (ang, z) => {
      const r = PLANET_R + 0.02;
      const tentBody = new THREE.CylinderGeometry(0.95, 0.95, 1.9, 3);
      tentBody.rotateZ(Math.PI / 2); // ridge along X
      tentBody.rotateX(Math.PI / 6);
      tentBody.translate(0, 0.55, 0);
      tentBody.rotateZ(-ang);
      tentBody.translate(r * Math.sin(ang), r * Math.cos(ang), z);
      campParts.push(paintGeometry(tentBody, '#e86f38', 0.04, rng));

      const door = new THREE.BoxGeometry(0.15, 0.72, 0.72);
      door.rotateZ(-ang);
      door.translate((r + 0.35) * Math.sin(ang), (r + 0.35) * Math.cos(ang), z);
      campParts.push(paintGeometry(door, '#2e3848'));
    };
    addTent(152 * DEG, 3.45);
    addTent(170 * DEG, -3.55);

    // Stone-ringed firepit + seating logs at 161°, z = +3.25
    const fireAng = 161 * DEG;
    const fireZ = 3.25;
    for (let i = 0; i < 8; i++) {
      const sa = (i / 8) * TWO_PI;
      const stone = new THREE.DodecahedronGeometry(0.16, 0);
      stone.translate(Math.cos(sa) * 0.52, 0.10, Math.sin(sa) * 0.52);
      stone.rotateZ(-fireAng);
      stone.translate(PLANET_R * Math.sin(fireAng), PLANET_R * Math.cos(fireAng), fireZ);
      campParts.push(paintGeometry(stone, '#7d8594', 0.08, rng));
    }
    // Camp log bench
    const log = new THREE.CylinderGeometry(0.16, 0.16, 1.3, 7);
    log.rotateZ(Math.PI / 2);
    log.translate(0, 0.14, 1.15);
    log.rotateZ(-fireAng);
    log.translate(PLANET_R * Math.sin(fireAng), PLANET_R * Math.cos(fireAng), fireZ);
    campParts.push(paintGeometry(log, '#7d4c29'));

    this.campMesh = new THREE.Mesh(
      mergeColoredGeometries(campParts),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, flatShading: true })
    );
    this.campMesh.castShadow = true;
    this.campMesh.receiveShadow = true;
    this.planetGroup.add(this.campMesh);

    // Animated Campfire Flame + warm PointLight
    const flameGeo = mergeColoredGeometries([
      paintGeometry(new THREE.ConeGeometry(0.28, 0.75, 6).translate(0, 0.35, 0), '#ff6a1a'),
      paintGeometry(new THREE.ConeGeometry(0.16, 0.48, 5).translate(0.05, 0.28, 0.04), '#ffd438'),
    ]);
    this.campfireFlame = new THREE.Mesh(
      flameGeo,
      new THREE.MeshBasicMaterial({ vertexColors: true })
    );
    placeTrackAligned(this.campfireFlame, fireAng, 0.05, fireZ);
    this.planetGroup.add(this.campfireFlame);

    this.campfireLight = new THREE.PointLight(0xff7b29, 0.6, 8.5);
    placeTrackAligned(this.campfireLight, fireAng, 0.85, fireZ);
    this.planetGroup.add(this.campfireLight);
    this.campfireAnchor = { angle: fireAng, z: fireZ };
  }

  _initCaveTunnel() {
    const rng = mulberry32(5150);
    const lenSegs = 32;
    const archSegs = 14;
    const halfW = 3.20;
    const crownH = 5.30;

    // 1) Inner Hollow Bore + Floor (DoubleSide, never self-shadowed from outside)
    const innerPos = [];
    const innerCol = [];
    this.innerVertRoles = []; // 0 = wall/ceiling, 1 = floor

    const borePoint = (a, u, isOuterShell = false) => {
      // u in [0..PI]: 0 is +Z side, PI/2 is crown, PI is -Z side
      const edgeFade = Math.sin(((a - CAVE_START) / (CAVE_END - CAVE_START)) * Math.PI);
      const bulge = isOuterShell ? 1.0 : 0.14 * Math.sin(a * 24 + u * 5) * edgeFade;
      const z = Math.cos(u) * (halfW + Math.abs(bulge));
      const h = Math.sin(u) * (crownH + Math.max(0, bulge) * 1.3);
      const r = PLANET_R + 0.02 + h;
      return new THREE.Vector3(r * Math.sin(a), r * Math.cos(a), z);
    };

    const pushInnerTri = (p1, p2, p3, role) => {
      innerPos.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z);
      for (let k = 0; k < 3; k++) {
        innerCol.push(0.4, 0.36, 0.32);
        this.innerVertRoles.push(role);
      }
    };

    for (let i = 0; i < lenSegs; i++) {
      const a0 = CAVE_START + ((CAVE_END - CAVE_START) * i) / lenSegs;
      const a1 = CAVE_START + ((CAVE_END - CAVE_START) * (i + 1)) / lenSegs;

      // Arch ceiling & walls
      for (let j = 0; j < archSegs; j++) {
        const u0 = (Math.PI * j) / archSegs;
        const u1 = (Math.PI * (j + 1)) / archSegs;
        const p00 = borePoint(a0, u0);
        const p10 = borePoint(a1, u0);
        const p01 = borePoint(a0, u1);
        const p11 = borePoint(a1, u1);
        pushInnerTri(p00, p01, p11, 0);
        pushInnerTri(p00, p11, p10, 0);
      }

      // Rocky cave floor spanning -halfW to +halfW (flat center for clean wheels)
      const f0L = new THREE.Vector3((PLANET_R + 0.04) * Math.sin(a0), (PLANET_R + 0.04) * Math.cos(a0), -halfW);
      const f0R = new THREE.Vector3((PLANET_R + 0.04) * Math.sin(a0), (PLANET_R + 0.04) * Math.cos(a0), halfW);
      const f1L = new THREE.Vector3((PLANET_R + 0.04) * Math.sin(a1), (PLANET_R + 0.04) * Math.cos(a1), -halfW);
      const f1R = new THREE.Vector3((PLANET_R + 0.04) * Math.sin(a1), (PLANET_R + 0.04) * Math.cos(a1), halfW);
      pushInnerTri(f0L, f0R, f1R, 1);
      pushInnerTri(f0L, f1R, f1L, 1);
    }

    this.caveInnerGeo = new THREE.BufferGeometry();
    this.caveInnerGeo.setAttribute('position', new THREE.Float32BufferAttribute(innerPos, 3));
    this.caveInnerGeo.setAttribute('color', new THREE.Float32BufferAttribute(innerCol, 3));
    this.caveInnerGeo.computeVertexNormals();

    this.caveInnerMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
      flatShading: false,
      side: THREE.DoubleSide,
    });
    this.caveInnerMesh = new THREE.Mesh(this.caveInnerGeo, this.caveInnerMat);
    this.caveInnerMesh.receiveShadow = true;
    this.planetGroup.add(this.caveInnerMesh);

    // 2) Outer Craggy Mountain Shell + Portal Rim Seals (casts dramatic diorama silhouette)
    const outerPos = [];
    const outerCol = [];
    this.outerVertRoles = []; // 0 = rock body, 1 = moss/snow cap

    const outerPoint = (a, u) => {
      const t = (a - CAVE_START) / (CAVE_END - CAVE_START);
      // Mountain tapers down gently near entrance and exit portals
      const archEnvelope = 0.52 + 0.48 * Math.sin(t * Math.PI);
      const peakNoise =
        Math.sin(t * 11.0 + u * 2.5) * 0.65 +
        Math.cos(t * 19.0 - u * 4.0) * 0.42;
      const outW = (halfW + 1.85) * (0.85 + 0.25 * Math.sin(t * Math.PI));
      const outH = (crownH + 3.1) * archEnvelope + peakNoise * Math.sin(u);
      const z = Math.cos(u) * outW;
      const h = Math.max(0.0, Math.sin(u) * outH);
      const r = PLANET_R - 0.15 + h;
      return {
        pt: new THREE.Vector3(r * Math.sin(a), r * Math.cos(a), z),
        isCap: Math.sin(u) > 0.72 && t > 0.15 && t < 0.85,
      };
    };

    const pushOuterTri = (o1, o2, o3) => {
      const p1 = o1.pt;
      const p2 = o2.pt;
      const p3 = o3.pt;
      outerPos.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z);
      for (const o of [o1, o2, o3]) {
        outerCol.push(0.5, 0.5, 0.5);
        this.outerVertRoles.push(o.isCap ? 1 : 0);
      }
    };

    for (let i = 0; i < lenSegs; i++) {
      const a0 = CAVE_START + ((CAVE_END - CAVE_START) * i) / lenSegs;
      const a1 = CAVE_START + ((CAVE_END - CAVE_START) * (i + 1)) / lenSegs;
      for (let j = 0; j < archSegs; j++) {
        const u0 = (Math.PI * j) / archSegs;
        const u1 = (Math.PI * (j + 1)) / archSegs;
        const o00 = outerPoint(a0, u0);
        const o10 = outerPoint(a1, u0);
        const o01 = outerPoint(a0, u1);
        const o11 = outerPoint(a1, u1);
        pushOuterTri(o00, o11, o01);
        pushOuterTri(o00, o10, o11);
      }
    }

    // Seal Entrance (CAVE_START) and Exit (CAVE_END) portal arches between inner bore and outer shell
    for (const endAng of [CAVE_START, CAVE_END]) {
      const isStart = endAng === CAVE_START;
      for (let j = 0; j < archSegs; j++) {
        const u0 = (Math.PI * j) / archSegs;
        const u1 = (Math.PI * (j + 1)) / archSegs;
        const in0 = { pt: borePoint(endAng, u0), isCap: false };
        const in1 = { pt: borePoint(endAng, u1), isCap: false };
        const out0 = outerPoint(endAng, u0);
        const out1 = outerPoint(endAng, u1);
        if (isStart) {
          pushOuterTri(in0, out0, out1);
          pushOuterTri(in0, out1, in1);
        } else {
          pushOuterTri(in0, out1, out0);
          pushOuterTri(in0, in1, out1);
        }
      }
    }

    this.caveOuterGeo = new THREE.BufferGeometry();
    this.caveOuterGeo.setAttribute('position', new THREE.Float32BufferAttribute(outerPos, 3));
    this.caveOuterGeo.setAttribute('color', new THREE.Float32BufferAttribute(outerCol, 3));
    this.caveOuterGeo.computeVertexNormals();

    this.caveOuterMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.90,
      metalness: 0.02,
      flatShading: true,
      side: THREE.DoubleSide,
    });
    this.caveOuterMesh = new THREE.Mesh(this.caveOuterGeo, this.caveOuterMat);
    this.caveOuterMesh.castShadow = true;
    this.caveOuterMesh.receiveShadow = true;
    this.planetGroup.add(this.caveOuterMesh);

    // 3) Interior Side Boulders (|z| in [2.25, 2.95] so center |z| < 1.9 is wide open!)
    const boulderGeo = new THREE.DodecahedronGeometry(0.45, 0);
    this.caveBoulderMat = new THREE.MeshStandardMaterial({
      color: 0x6e665c,
      roughness: 0.92,
      flatShading: true,
    });
    const boulderCount = 24;
    this.caveBoulders = new THREE.InstancedMesh(boulderGeo, this.caveBoulderMat, boulderCount);
    this.caveBoulders.receiveShadow = true;
    for (let i = 0; i < boulderCount; i++) {
      const a = CAVE_START + 2 * DEG + ((CAVE_END - CAVE_START - 4 * DEG) * (i + rng() * 0.6)) / boulderCount;
      const side = i % 2 === 0 ? 1 : -1;
      const z = side * (2.25 + rng() * 0.65);
      const s = 0.7 + rng() * 0.85;
      this.caveBoulders.setMatrixAt(
        i,
        makeTrackMatrix(a, 0.25 * s, z, s * 1.1, s * 0.85, s, rng() * 3, rng() * 3, rng() * 3)
      );
    }
    this.caveBoulders.instanceMatrix.needsUpdate = true;
    this.planetGroup.add(this.caveBoulders);

    // 4) Glowing Cave Crystals along cave walls/ceiling sides
    const crystalGeo = mergeColoredGeometries([
      new THREE.CylinderGeometry(0.02, 0.16, 0.68, 6).translate(0, 0.34, 0),
      new THREE.CylinderGeometry(0.015, 0.11, 0.45, 5).rotateZ(0.35).translate(0.12, 0.22, 0.06),
    ]);
    this.crystalMat = new THREE.MeshStandardMaterial({
      color: 0x43f0d0,
      emissive: 0x43f0d0,
      emissiveIntensity: 0.85,
      roughness: 0.25,
      flatShading: true,
    });
    const crystalCount = 22;
    this.caveCrystals = new THREE.InstancedMesh(crystalGeo, this.crystalMat, crystalCount);
    for (let i = 0; i < crystalCount; i++) {
      const a = CAVE_START + 2 * DEG + ((CAVE_END - CAVE_START - 4 * DEG) * (i + 0.3)) / crystalCount;
      const side = i % 2 === 0 ? 1 : -1;
      const h = 0.75 + rng() * 2.5;
      const z = side * (2.68 - Math.max(0, h - 1.9) * 0.32);
      const tilt = side * (0.55 + rng() * 0.35);
      const s = 0.65 + rng() * 0.55;
      this.caveCrystals.setMatrixAt(i, makeTrackMatrix(a, h, z, s, s, s, tilt, rng() * 2, 0));
    }
    this.caveCrystals.instanceMatrix.needsUpdate = true;
    this.planetGroup.add(this.caveCrystals);
  }

  _updateCaveColors(biome) {
    const rockIn = new THREE.Color(biome.rockInnerColor).multiplyScalar(1.22);
    const floorCol = new THREE.Color(biome.rockInnerColor).multiplyScalar(1.08);
    const inArr = this.caveInnerGeo.attributes.color.array;
    for (let i = 0; i < this.innerVertRoles.length; i++) {
      const c = this.innerVertRoles[i] === 1 ? floorCol : rockIn;
      inArr[i * 3] = c.r;
      inArr[i * 3 + 1] = c.g;
      inArr[i * 3 + 2] = c.b;
    }
    this.caveInnerGeo.attributes.color.needsUpdate = true;

    const rockOut = new THREE.Color(biome.rockOuterColor);
    const cap = new THREE.Color(biome.rockCapColor);
    const outArr = this.caveOuterGeo.attributes.color.array;
    for (let i = 0; i < this.outerVertRoles.length; i++) {
      const c = this.outerVertRoles[i] === 1 ? cap : rockOut;
      outArr[i * 3] = c.r;
      outArr[i * 3 + 1] = c.g;
      outArr[i * 3 + 2] = c.b;
    }
    this.caveOuterGeo.attributes.color.needsUpdate = true;

    this.caveBoulderMat.color.copy(rockOut);
    this.crystalMat.color.set(biome.crystalColor);
    this.crystalMat.emissive.set(biome.crystalColor);
  }

  _initWarpPortal() {
    this.portalGroup = new THREE.Group();
    placeTrackAligned(this.portalGroup, 0, 0, 0);

    // Stone/Tech Arch pillars
    const archGeo = new THREE.TorusGeometry(2.75, 0.30, 8, 22, Math.PI);
    this.portalArchMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.4,
      metalness: 0.25,
    });
    const archMesh = new THREE.Mesh(archGeo, this.portalArchMat);
    archMesh.rotation.y = Math.PI / 2;
    archMesh.position.y = 0.2;
    archMesh.castShadow = false;
    this.portalGroup.add(archMesh);

    // Inner glowing energy ring
    const ringGeo = new THREE.TorusGeometry(2.42, 0.14, 8, 24, Math.PI);
    this.portalGlowMat = new THREE.MeshStandardMaterial({
      color: 0x3ef5c5,
      emissive: 0x3ef5c5,
      emissiveIntensity: 0.5,
      roughness: 0.2,
    });
    const ringMesh = new THREE.Mesh(ringGeo, this.portalGlowMat);
    ringMesh.rotation.y = Math.PI / 2;
    ringMesh.position.y = 0.2;
    this.portalGroup.add(ringMesh);

    this.planetGroup.add(this.portalGroup);
  }

  _buildFoliageGeometries() {
    // Prepare 5 distinct low-poly prop crown geometries swapped cleanly per biome
    const leafy = mergeColoredGeometries([
      new THREE.IcosahedronGeometry(1.15, 0).translate(0, 1.55, 0),
      new THREE.IcosahedronGeometry(0.85, 0).translate(0.65, 1.25, 0.35),
      new THREE.IcosahedronGeometry(0.80, 0).translate(-0.60, 1.35, -0.35),
    ]);

    const cactus = mergeColoredGeometries([
      new THREE.CylinderGeometry(0.30, 0.34, 2.2, 8).translate(0, 1.1, 0),
      new THREE.CylinderGeometry(0.20, 0.20, 0.9, 7).rotateZ(Math.PI / 2).translate(0.55, 1.3, 0),
      new THREE.CylinderGeometry(0.20, 0.20, 0.85, 7).translate(0.90, 1.65, 0),
      new THREE.CylinderGeometry(0.18, 0.18, 0.75, 7).rotateZ(Math.PI / 2).translate(-0.48, 1.05, 0),
      new THREE.CylinderGeometry(0.18, 0.18, 0.72, 7).translate(-0.78, 1.35, 0),
    ]);

    const pine = mergeColoredGeometries([
      new THREE.ConeGeometry(1.15, 1.35, 7).translate(0, 1.25, 0),
      new THREE.ConeGeometry(0.90, 1.25, 7).translate(0, 1.95, 0),
      new THREE.ConeGeometry(0.60, 1.05, 7).translate(0, 2.65, 0),
    ]);

    const palmParts = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TWO_PI;
      const frond = new THREE.BoxGeometry(0.45, 0.10, 1.65);
      frond.translate(0, 0, 0.85);
      frond.rotateX(0.38);
      frond.rotateY(a);
      frond.translate(0, 2.05, 0);
      palmParts.push(frond);
    }
    const palm = mergeColoredGeometries(palmParts);

    const crater = mergeColoredGeometries([
      new THREE.ConeGeometry(0.45, 2.1, 6).translate(0, 1.05, 0),
      new THREE.ConeGeometry(0.32, 1.45, 6).rotateZ(0.38).translate(0.35, 0.72, 0.18),
      new THREE.ConeGeometry(0.28, 1.25, 6).rotateZ(-0.35).translate(-0.32, 0.62, -0.15),
    ]);

    return { leafy, cactus, pine, palm, crater };
  }

  _initBiomeScenery() {
    this.propGeos = this._buildFoliageGeometries();
    const rng = mulberry32(2026);

    const treeCount = 46;
    const trunkGeo = new THREE.CylinderGeometry(0.20, 0.30, 1.35, 7).translate(0, 0.65, 0);
    this.trunkMat = new THREE.MeshStandardMaterial({ color: 0x915c34, roughness: 0.9, flatShading: true });
    this.trunkInstanced = new THREE.InstancedMesh(trunkGeo, this.trunkMat, treeCount);
    this.trunkInstanced.castShadow = false;
    this.trunkInstanced.receiveShadow = true;

    this.foliageMat = new THREE.MeshStandardMaterial({ roughness: 0.82, flatShading: true });
    this.foliageInstanced = new THREE.InstancedMesh(this.propGeos.leafy, this.foliageMat, treeCount);
    this.foliageInstanced.castShadow = true;
    this.foliageInstanced.receiveShadow = true;

    const up = new THREE.Vector3(0, 1, 0);
    const dir = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const m = new THREE.Matrix4();

    let placed = 0;
    let attempts = 0;
    this.treeMeta = [];
    while (placed < treeCount && attempts < 500) {
      attempts++;
      const ang = rng() * TWO_PI;
      const side = rng() > 0.5 ? 1 : -1;
      const lat = side * (0.29 + rng() * 0.95); // strictly outside track |lat| > 0.27

      // Exclude cave mountain footprint and pond area
      if (ang >= 216 * DEG && ang <= 306 * DEG && Math.abs(lat) < 0.60) continue;
      if (ang >= 44 * DEG && ang <= 82 * DEG && lat > -0.20 && lat < 0.58) continue;

      dir.set(Math.sin(ang) * Math.cos(lat), Math.cos(ang) * Math.cos(lat), Math.sin(lat)).normalize();
      const pos = dir.clone().multiplyScalar(PLANET_R - 0.14);
      q.setFromUnitVectors(up, dir);
      const spinQ = new THREE.Quaternion().setFromAxisAngle(dir, rng() * TWO_PI);
      q.premultiply(spinQ);

      const scale = 0.72 + rng() * 0.68;
      m.compose(pos, q, new THREE.Vector3(scale, scale, scale));
      this.trunkInstanced.setMatrixAt(placed, m);
      this.foliageInstanced.setMatrixAt(placed, m);
      this.treeMeta.push({ alt: rng() > 0.55 });
      placed++;
    }
    this.trunkInstanced.count = placed;
    this.foliageInstanced.count = placed;
    this.trunkInstanced.instanceMatrix.needsUpdate = true;
    this.foliageInstanced.instanceMatrix.needsUpdate = true;
    this.planetGroup.add(this.trunkInstanced);
    this.planetGroup.add(this.foliageInstanced);

    // Scattered Rocks / Craters (34 instances)
    const rockGeo = new THREE.DodecahedronGeometry(0.58, 0);
    this.rockMat = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
    this.rockInstanced = new THREE.InstancedMesh(rockGeo, this.rockMat, 34);
    this.rockInstanced.castShadow = false;
    this.rockInstanced.receiveShadow = true;
    for (let i = 0; i < 34; i++) {
      const ang = rng() * TWO_PI;
      const side = rng() > 0.5 ? 1 : -1;
      const lat = side * (0.28 + rng() * 0.9);
      dir.set(Math.sin(ang) * Math.cos(lat), Math.cos(ang) * Math.cos(lat), Math.sin(lat)).normalize();
      const pos = dir.clone().multiplyScalar(PLANET_R - 0.15);
      q.setFromUnitVectors(up, dir);
      const s = 0.55 + rng() * 0.85;
      m.compose(pos, q, new THREE.Vector3(s * 1.2, s * 0.75, s));
      this.rockInstanced.setMatrixAt(i, m);
    }
    this.rockInstanced.instanceMatrix.needsUpdate = true;
    this.planetGroup.add(this.rockInstanced);

    // Grass / Flower / Crystal Tufts (40 instances)
    const tuftGeo = new THREE.ConeGeometry(0.22, 0.65, 5).translate(0, 0.3, 0);
    this.tuftMat = new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true });
    this.tuftInstanced = new THREE.InstancedMesh(tuftGeo, this.tuftMat, 40);
    for (let i = 0; i < 40; i++) {
      const ang = rng() * TWO_PI;
      const side = rng() > 0.5 ? 1 : -1;
      const lat = side * (0.27 + rng() * 0.95);
      if (ang >= 224 * DEG && ang <= 292 * DEG && Math.abs(lat) < 0.52) {
        m.makeScale(0, 0, 0);
      } else {
        dir.set(Math.sin(ang) * Math.cos(lat), Math.cos(ang) * Math.cos(lat), Math.sin(lat)).normalize();
        const pos = dir.clone().multiplyScalar(PLANET_R - 0.08);
        q.setFromUnitVectors(up, dir);
        const s = 0.7 + rng() * 0.7;
        m.compose(pos, q, new THREE.Vector3(s, s, s));
      }
      this.tuftInstanced.setMatrixAt(i, m);
    }
    this.tuftInstanced.instanceMatrix.needsUpdate = true;
    this.planetGroup.add(this.tuftInstanced);
  }

  _initSkyFriends() {
    // 1) Tiny Biplane + Cloud Ribbon
    const planeGeo = mergeColoredGeometries([
      paintGeometry(new THREE.BoxGeometry(1.35, 0.42, 0.44), '#fff5e1'),
      paintGeometry(new THREE.BoxGeometry(0.46, 0.08, 1.92).translate(0.15, 0.34, 0), '#ff595e'),
      paintGeometry(new THREE.BoxGeometry(0.40, 0.08, 1.65).translate(0.12, -0.14, 0), '#ff595e'),
      paintGeometry(new THREE.BoxGeometry(0.32, 0.40, 0.08).translate(-0.56, 0.25, 0), '#ff595e'),
      paintGeometry(new THREE.BoxGeometry(0.10, 0.55, 0.12).translate(0.72, 0, 0), '#2d3440'),
    ]);
    this.biplaneMesh = new THREE.Mesh(
      planeGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 })
    );
    this.scene.add(this.biplaneMesh);

    // 2) Chunky Toy Space Rocket (shown on Moon stage!)
    const rocketGeo = mergeColoredGeometries([
      paintGeometry(new THREE.CylinderGeometry(0.28, 0.36, 1.2, 10).rotateZ(-Math.PI / 2), '#f4f6fa'),
      paintGeometry(new THREE.ConeGeometry(0.28, 0.55, 10).rotateZ(-Math.PI / 2).translate(0.86, 0, 0), '#ff4757'),
      paintGeometry(new THREE.BoxGeometry(0.35, 0.48, 0.08).translate(-0.48, 0.26, 0), '#3b82f6'),
      paintGeometry(new THREE.BoxGeometry(0.35, 0.48, 0.08).translate(-0.48, -0.26, 0), '#3b82f6'),
      paintGeometry(new THREE.ConeGeometry(0.22, 0.55, 8).rotateZ(Math.PI / 2).translate(-0.88, 0, 0), '#ff9f1c'),
    ]);
    this.rocketMesh = new THREE.Mesh(
      rocketGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 })
    );
    this.rocketMesh.visible = false;
    this.scene.add(this.rocketMesh);

    // 3) Circling Stylized Birds (10 instances)
    const birdGeo = mergeColoredGeometries([
      new THREE.BoxGeometry(0.18, 0.05, 0.56).rotateX(0.32).translate(0, 0.08, 0.26),
      new THREE.BoxGeometry(0.18, 0.05, 0.56).rotateX(-0.32).translate(0, 0.08, -0.26),
      new THREE.ConeGeometry(0.08, 0.34, 5).rotateZ(-Math.PI / 2).translate(0.12, 0, 0),
    ]);
    this.birdMat = new THREE.MeshStandardMaterial({ color: 0x262d3d, roughness: 0.7 });
    this.birdCount = 10;
    this.birdInstanced = new THREE.InstancedMesh(birdGeo, this.birdMat, this.birdCount);
    this.birds = [];
    for (let i = 0; i < this.birdCount; i++) {
      this.birds.push({
        angle: (i / this.birdCount) * TWO_PI,
        height: 15.6 + (i % 3) * 1.4,
        z: -4.0 + (i % 5) * 2.0,
        speed: 0.28 + (i % 3) * 0.06,
        scatter: 0,
      });
    }
    this.scene.add(this.birdInstanced);
    this.biplaneAngle = 0.6;
  }

  scatterBirds() {
    for (const b of this.birds) {
      b.scatter = 1.0;
    }
  }

  setBiome(index) {
    this.targetBiomeIndex = ((index % BIOMES.length) + BIOMES.length) % BIOMES.length;
    this.applyBiomeImmediate(this.targetBiomeIndex);
  }

  applyBiomeImmediate(index) {
    this.biomeIndex = ((index % BIOMES.length) + BIOMES.length) % BIOMES.length;
    const b = BIOMES[this.biomeIndex];

    this.planetMat.color.set(b.planetColor);
    this._updateTrackColors(b);
    this._updateCaveColors(b);
    this.pondMat.color.set(b.pondColor);
    this.puddleMat.color.set(b.pondColor);
    this.trunkMat.color.set(b.trunkColor);
    this.rockMat.color.set(b.rockOuterColor);
    this.tuftMat.color.set(b.foliageAltColor);
    this.portalGlowMat.color.set(b.portalColor);
    this.portalGlowMat.emissive.set(b.portalColor);

    // Swap foliage geometry cleanly
    const geo = this.propGeos[b.propStyle] || this.propGeos.leafy;
    this.foliageInstanced.geometry = geo;
    this.trunkInstanced.visible = b.propStyle !== 'cactus' && b.propStyle !== 'crater';

    const cMain = new THREE.Color(b.foliageColor);
    const cAlt = new THREE.Color(b.foliageAltColor);
    for (let i = 0; i < this.foliageInstanced.count; i++) {
      this.foliageInstanced.setColorAt(i, this.treeMeta[i].alt ? cAlt : cMain);
    }
    if (this.foliageInstanced.instanceColor) {
      this.foliageInstanced.instanceColor.needsUpdate = true;
    }

    // Biplane vs Space Rocket on Moon
    const isRocket = b.skyFriend === 'rocket';
    this.biplaneMesh.visible = !isRocket;
    this.rocketMesh.visible = isRocket;
    this.birdInstanced.visible = !isRocket;
  }

  setTimeMood(moodKey) {
    if (TIME_MOODS[moodKey]) this.timeMoodKey = moodKey;
  }

  update(dt, time, planetAngle, caveFactor) {
    this.planetGroup.rotation.z = planetAngle;

    const biome = BIOMES[this.biomeIndex];
    const mood = TIME_MOODS[this.timeMoodKey];

    // Sky & lighting morphing (dimmed cleanly inside cave!)
    const caveDim = 1.0 - caveFactor * 0.92;
    const zenith = new THREE.Color(biome.skyZenith);
    const horizon = new THREE.Color(biome.skyHorizon);
    if (mood.zenithTint && !biome.alwaysStarry) {
      zenith.lerp(new THREE.Color(mood.zenithTint), mood.id === 'night' ? 0.85 : 0.62);
    }
    if (mood.horizonTint && !biome.alwaysStarry) {
      horizon.lerp(new THREE.Color(mood.horizonTint), mood.id === 'night' ? 0.85 : 0.68);
    }
    this.skyUniforms.uZenith.value.copy(zenith);
    this.skyUniforms.uHorizon.value.copy(horizon);

    const sunCol = new THREE.Color(biome.sunColor);
    if (mood.sunTint && !biome.alwaysStarry) {
      sunCol.lerp(new THREE.Color(mood.sunTint), 0.72);
    }
    this.skyUniforms.uSunColor.value.copy(sunCol);
    this.sunLight.color.copy(sunCol);
    this.sunLight.intensity = mood.sunIntensity * caveDim;
    this.sunLight.position.set(14, 18 + mood.sunElev * 14, 18);
    this.skyUniforms.uSunDir.value.copy(this.sunLight.position).normalize();

    this.hemiLight.color.set(biome.hemiSky);
    this.hemiLight.groundColor.set(biome.hemiGround);
    this.hemiLight.intensity = Math.max(0.28, mood.hemiIntensity * (1.0 - caveFactor * 0.68));

    // Stars & clouds
    this.starMat.opacity = biome.alwaysStarry ? 0.96 : mood.starOpacity;
    this.starPoints.visible = this.starMat.opacity > 0.04 && caveFactor < 0.85;
    this.cloudMat.color.set(biome.cloudColor).multiplyScalar(mood.cloudBrightness);
    this.cloudInstanced.visible = !biome.alwaysStarry;

    // Update drifting clouds
    const cm = new THREE.Matrix4();
    const cq = new THREE.Quaternion();
    const cs = new THREE.Vector3();
    const cp = new THREE.Vector3();
    let ci = 0;
    for (const c of this.cloudData) {
      c.angle += c.speed * dt;
      const cx = Math.sin(c.angle) * c.radius;
      const cz = Math.cos(c.angle) * c.radius - 22;
      for (const p of c.puffs) {
        cp.set(cx + p.dx, c.y + p.dy, cz + p.dz);
        cs.set(p.s * 1.15, p.s * 0.78, p.s);
        cm.compose(cp, cq, cs);
        this.cloudInstanced.setMatrixAt(ci++, cm);
      }
    }
    this.cloudInstanced.instanceMatrix.needsUpdate = true;

    // Update Biplane / Rocket orbit
    this.biplaneAngle += 0.34 * dt;
    const flyer = this.rocketMesh.visible ? this.rocketMesh : this.biplaneMesh;
    const orbitR = PLANET_R + 7.2;
    flyer.position.set(
      Math.cos(this.biplaneAngle) * orbitR,
      8.5 + Math.sin(this.biplaneAngle * 2) * 1.4,
      Math.sin(this.biplaneAngle) * 11.0 - 4.0
    );
    flyer.rotation.set(0, -this.biplaneAngle + Math.PI / 2, Math.sin(time * 2.5) * 0.12);

    // Update Circling Birds
    if (this.birdInstanced.visible) {
      const bm = new THREE.Matrix4();
      const bq = new THREE.Quaternion();
      const bp = new THREE.Vector3();
      const bs = new THREE.Vector3();
      for (let i = 0; i < this.birdCount; i++) {
        const b = this.birds[i];
        if (b.scatter > 0) b.scatter = Math.max(0, b.scatter - dt * 0.55);
        b.angle += (b.speed + b.scatter * 0.85) * dt;
        const r = b.height + b.scatter * 4.5 + Math.sin(time * 3 + i) * 0.35;
        bp.set(Math.sin(b.angle) * r, Math.cos(b.angle) * r, b.z + b.scatter * (i % 2 ? 2.5 : -2.5));
        bq.setFromEuler(new THREE.Euler(0, 0, -b.angle));
        const flap = 0.65 + Math.sin(time * (14 + b.scatter * 18) + i) * 0.42;
        bs.set(1, flap, 1);
        bm.compose(bp, bq, bs);
        this.birdInstanced.setMatrixAt(i, bm);
      }
      this.birdInstanced.instanceMatrix.needsUpdate = true;
    }

    // Update bobbing Duck & leaping Fish
    placeTrackAligned(this.duckMesh, POND_CENTER - 0.04, 0.16 + Math.sin(time * 3.4) * 0.06, 3.6);
    this.duckMesh.rotation.x = Math.sin(time * 2.6) * 0.12;

    const fishCycle = (time * 0.45) % 1;
    const leap = fishCycle < 0.38 ? Math.sin((fishCycle / 0.38) * Math.PI) * 1.45 : -0.35;
    placeTrackAligned(this.fishMesh, POND_CENTER + 0.06, leap, 2.9);
    this.fishMesh.rotation.z = -(POND_CENTER + 0.06) + (fishCycle < 0.19 ? 0.65 : -0.65);

    // Update tumbling cones
    let conesDirty = false;
    for (const c of this.cones) {
      if (c.hit && c.flyT < 1.4) {
        c.flyT += dt * 1.8;
        conesDirty = true;
      }
    }
    if (conesDirty) this._syncCones();

    // Update Campfire flicker + Cave Crystal glow + Warp Portal pulse
    const fireScale = 0.85 + Math.sin(time * 17) * 0.18;
    this.campfireFlame.scale.set(fireScale, 0.85 + Math.cos(time * 21) * 0.25, fireScale);
    this.campfireLight.intensity = mood.fireIntensity * (0.85 + Math.sin(time * 19) * 0.18);

    const crystalPulse = 0.65 + caveFactor * 1.25 + (mood.headlightsOn ? 0.6 : 0) + Math.sin(time * 3.2) * 0.18;
    this.crystalMat.emissiveIntensity = crystalPulse;

    this.portalGlowMat.emissiveIntensity = this.portalPrimed
      ? 1.5 + Math.sin(time * 8) * 0.5
      : 0.45 + Math.sin(time * 3) * 0.15;
  }

  getHeadlightStrength(caveFactor) {
    const biome = BIOMES[this.biomeIndex];
    const mood = TIME_MOODS[this.timeMoodKey];
    const base = mood.headlightsOn || biome.alwaysStarry ? 0.85 : 0.0;
    return Math.max(base, caveFactor);
  }
}
