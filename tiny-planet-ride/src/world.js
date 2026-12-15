import * as THREE from '../vendor/three.module.min.js';
import {
  PLANET_R,
  DEG,
  TWO_PI,
  CAVE_HALF_W,
  CAVE_CROWN_H,
  SPACE_LAUNCH_START,
  SPACE_LAUNCH_LIP,
  LAUNCH_CUE_DEG,
  getCourse,
  sampleCourse,
  evaluateBaseProfile,
  makeSplineMatrix,
  getRampLaunchCueInfo,
  computeSightlineVisibility,
  isOccludingRiderSightline,
  wrapAngle,
} from './track.js';
import { BIOMES, DEFAULT_BIOME_INDEX, TIME_MOODS } from './biomes.js';
import { mulberry32, paintGeometry, mergeColoredGeometries } from './geo-utils.js';

// Shared GLSL sightline fade helper so planetary rings, accretion disks & auroras NEVER obscure the player vehicle
const GLSL_SIGHTLINE_FADE = `
  float sightlineAlpha(vec3 wp, vec3 camP, vec3 vehP, float clearR) {
    vec3 ab = vehP - camP;
    float lenSq = max(0.0001, dot(ab, ab));
    float t = clamp(dot(wp - camP, ab) / lenSq, 0.0, 1.0);
    // Only fade fragments that sit BETWEEN camera and vehicle (not behind the vehicle!)
    if (t < 0.02 || t > 0.99) return 1.0;
    vec3 closest = camP + ab * t;
    float d = distance(wp, closest);
    return smoothstep(clearR * 0.55, clearR * 1.25, d);
  }
`;

export class PlanetWorld {
  constructor(scene, textures) {
    this.scene = scene;
    this.tex = textures;

    this.planetGroup = new THREE.Group();
    this.scene.add(this.planetGroup);

    this.courseGroup = new THREE.Group();
    this.planetGroup.add(this.courseGroup);

    // Non-spinning world-aligned astronomical effects (planetary rings, accretion disk, aurora, comet tail)
    this.worldFxGroup = new THREE.Group();
    this.scene.add(this.worldFxGroup);

    this.biomeIndex = DEFAULT_BIOME_INDEX;
    this.timeMoodKey = 'day';
    this.portalPrimed = false;

    this._resetCourseRefs();
    this._initLights();
    this._initSky();
    this._initSkyFriends();
    this._initSpaceJumpProps();

    this.rebuildForCourse(DEFAULT_BIOME_INDEX);
  }

  _resetCourseRefs() {
    this.campfireAnchor = null;
    this.campfireFlame = null;
    this.campfireLight = null;
    this.duckMesh = null;
    this.fishMesh = null;
    this.geyserRings = [];
    this.dustDevils = [];
    this.redSpotMesh = null;
    this.caveLightningLight = null;
    this.props = [];
    this.propInstanced = null;
    this.caveBats = [];
    this.batBodyInstanced = null;
    this.batWingInstanced = null;
    this.crystalMat = null;
    this.portalGlowMat = null;
    this.launchChevronMat = null;
    this.jumpCuePadMat = null;
    this.jumpCueRingInstanced = null;
    this.jumpCueRingData = [];
    this.overheadArches = [];
    this.pondMat = null;
    this.splashMat = null;
    this.foliageInstanced = null;
    this.treeBaseMatrices = [];
    this.specialUniforms = [];
    this.ringMesh = null;
    this.auroraMeshes = [];
    this.companionAsteroids = null;
    this.companionAstData = [];
    this.cometTailMesh = null;
    this.speedStripMat = null;
    this.updraftRings = [];
    this.skyCompanionGroup = null;
    this.pulsarBeamsGroup = null;
  }

  _initLights() {
    this.hemiLight = new THREE.HemisphereLight(0xa8dbff, 0x82552b, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4d4, 1.65);
    this.sunLight.position.set(18, PLANET_R + 24, 16);
    this.sunLight.target.position.set(6, PLANET_R, 0);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 68;
    this.sunLight.shadow.camera.left = -22;
    this.sunLight.shadow.camera.right = 22;
    this.sunLight.shadow.camera.top = 22;
    this.sunLight.shadow.camera.bottom = -22;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0xd9eeff, 0.42);
    this.rimLight.position.set(-18, PLANET_R + 12, -16);
    this.rimLight.castShadow = false;
    this.scene.add(this.rimLight);
  }

  _initSky() {
    this.skyUniforms = {
      uZenith: { value: new THREE.Color('#4697e8') },
      uHorizon: { value: new THREE.Color('#cde9ff') },
      uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.52).normalize() },
      uSunColor: { value: new THREE.Color('#fff4d4') },
      uSkyMode: { value: 0.0 },
      uTime: { value: 0.0 },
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
        uniform float uSkyMode;
        uniform float uTime;
        varying vec3 vWorldPos;
        void main() {
          vec3 d = normalize(vWorldPos);
          float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
          float t = smoothstep(0.18, 0.88, h);
          vec3 col = mix(uHorizon, uZenith, t);

          if (uSkyMode > 0.5 && uSkyMode < 1.5) {
            // Mode 1: Jupiter Banded Swirling Crimson/Ochre/Cream Gas-Giant Storm Sky!
            float swirl = sin(d.z * 5.0 + d.x * 3.0 + uTime * 0.15) * 0.06;
            float bands = sin((d.y + swirl) * 28.0) * 0.5 + 0.5;
            float fine = sin((d.y - swirl * 1.5) * 56.0 + d.z * 4.0) * 0.5 + 0.5;
            vec3 cream = vec3(0.95, 0.82, 0.64);
            vec3 rust = vec3(0.76, 0.28, 0.12);
            vec3 ochre = vec3(0.88, 0.54, 0.24);
            vec3 bandCol = mix(rust, ochre, bands);
            bandCol = mix(bandCol, cream, smoothstep(0.62, 0.92, bands * 0.75 + fine * 0.25) * 0.65);
            col = mix(col, bandCol, smoothstep(0.35, 0.78, 1.0 - abs(d.y - 0.15)) * 0.82);
          } else if (uSkyMode > 1.5 && uSkyMode < 2.5) {
            // Mode 2: Nebula Luminous Hubble Cosmic Gas-Cloud Sky (magenta, electric cyan, violet, gold)!
            float w1 = sin(d.x * 5.0 + d.y * 6.0 + uTime * 0.12) * cos(d.z * 5.0 - d.y * 4.0);
            float w2 = sin(d.z * 7.0 + d.y * 5.0 - uTime * 0.10) * cos(d.x * 4.0 + d.z * 3.0);
            vec3 mag = vec3(0.92, 0.18, 0.78);
            vec3 cyan = vec3(0.12, 0.78, 0.98);
            vec3 gold = vec3(1.0, 0.74, 0.28);
            col += mag * smoothstep(-0.1, 0.75, w1) * 0.55;
            col += cyan * smoothstep(-0.05, 0.8, w2) * 0.48;
            col += gold * smoothstep(0.45, 0.95, w1 * w2 + 0.35) * 0.32;
          } else if (uSkyMode > 2.5 && uSkyMode < 3.5) {
            // Mode 3: Venus Sulfuric Chartreuse-Gold Acid Haze Bands!
            float haze = sin(d.y * 22.0 + sin(d.z * 4.0) * 0.8) * 0.5 + 0.5;
            vec3 acid = vec3(0.82, 0.86, 0.22);
            vec3 amber = vec3(0.68, 0.44, 0.08);
            col = mix(col, mix(amber, acid, haze), 0.45);
          } else if (uSkyMode > 3.5) {
            // Mode 4: The Sun Blazing Coronal Fire Sky!
            float flare = pow(max(0.0, 1.0 - abs(d.y - 0.05) * 1.4), 2.0);
            float rays = 0.5 + 0.5 * sin(atan(d.z, d.x) * 10.0 + d.y * 8.0 + uTime * 0.6);
            col += vec3(1.0, 0.48, 0.06) * flare * (0.45 + 0.35 * rays);
          }

          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunDot, 18.0) * 0.24;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(245, 24, 16), skyMat);
    this.scene.add(this.skyMesh);

    // Twinkling starfield
    const rng = mulberry32(9001);
    const starCount = 340;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = rng() * TWO_PI;
      const phi = Math.acos(2 * rng() - 1);
      const r = 215;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xfff8dc,
      size: 1.55,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.starPoints = new THREE.Points(starGeo, this.starMat);
    this.scene.add(this.starPoints);

    // Pure-white / volcanic / nebula backdrop clouds with per-instance opacity & strict backdrop placement
    const puffGeo = new THREE.SphereGeometry(1.0, 7, 5);
    const cloudCount = 14;
    const puffsPerCloud = 4;
    const totalPuffs = cloudCount * puffsPerCloud;

    const opacityArr = new Float32Array(totalPuffs).fill(1.0);
    this.cloudOpacityAttr = new THREE.InstancedBufferAttribute(opacityArr, 1);
    puffGeo.setAttribute('aOpacity', this.cloudOpacityAttr);

    this.cloudUniforms = {
      uTopColor: { value: new THREE.Color('#ffffff') },
      uBottomColor: { value: new THREE.Color('#e6f3ff') },
      uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.52).normalize() },
    };

    this.cloudMat = new THREE.ShaderMaterial({
      uniforms: this.cloudUniforms,
      transparent: true,
      depthWrite: true,
      vertexShader: `
        attribute float aOpacity;
        varying vec3 vNormalW;
        varying float vOpacity;
        void main() {
          vOpacity = aOpacity;
          mat3 instMat3 = mat3(instanceMatrix);
          vNormalW = normalize(mat3(modelMatrix) * (instMat3 * normal));
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uBottomColor;
        uniform vec3 uSunDir;
        varying vec3 vNormalW;
        varying float vOpacity;
        void main() {
          if (vOpacity < 0.02) discard;
          float n = clamp(vNormalW.y * 0.5 + 0.5, 0.0, 1.0);
          float sun = clamp(dot(vNormalW, normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0);
          float blend = smoothstep(0.18, 0.78, mix(n, sun, 0.45));
          vec3 col = mix(uBottomColor, uTopColor, blend);
          gl_FragColor = vec4(col, vOpacity);
        }
      `,
    });

    this.cloudInstanced = new THREE.InstancedMesh(puffGeo, this.cloudMat, totalPuffs);
    this.cloudInstanced.frustumCulled = false;

    const crng = mulberry32(4242);
    this.cloudData = [];
    for (let i = 0; i < cloudCount; i++) {
      // Positioned high in the forward & side chase-cam sky dome (always far ahead/above rider, NEVER between camera & rider!)
      const xBase = 24 + crng() * 64;
      const zBase = (crng() - 0.5) * 96;
      const y = PLANET_R + 10 + crng() * 24;
      const speed = (0.35 + crng() * 0.45) * (i % 2 === 0 ? 1 : -1);
      const puffs = [];
      for (let p = 0; p < puffsPerCloud; p++) {
        puffs.push({
          dx: (p - 1.5) * 2.2 + (crng() - 0.5) * 0.5,
          dy: (p === 1 || p === 2 ? 0.78 : -0.12) + (crng() - 0.5) * 0.3,
          dz: (crng() - 0.5) * 1.4,
          s: p === 1 || p === 2 ? 2.8 + crng() * 0.7 : 1.9 + crng() * 0.5,
        });
      }
      this.cloudData.push({ xBase, x: xBase, y, z: zBase, speed, phase: crng() * TWO_PI, opacity: 1.0, puffs });
    }
    this.scene.add(this.cloudInstanced);
  }

  _initSkyFriends() {
    const planeGeo = mergeColoredGeometries([
      paintGeometry(new THREE.BoxGeometry(1.35, 0.42, 0.44), '#fff5e1'),
      paintGeometry(new THREE.BoxGeometry(0.46, 0.08, 1.92).translate(0.15, 0.34, 0), '#ff595e'),
      paintGeometry(new THREE.BoxGeometry(0.40, 0.08, 1.65).translate(0.12, -0.14, 0), '#ff595e'),
      paintGeometry(new THREE.BoxGeometry(0.32, 0.40, 0.08).translate(-0.56, 0.25, 0), '#ff595e'),
      paintGeometry(new THREE.BoxGeometry(0.10, 0.55, 0.12).translate(0.72, 0, 0), '#2d3440'),
    ]);
    this.biplaneMesh = new THREE.Mesh(
      planeGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 })
    );
    this.scene.add(this.biplaneMesh);

    const rocketGeo = mergeColoredGeometries([
      paintGeometry(new THREE.CylinderGeometry(0.28, 0.36, 1.2, 10).rotateZ(-Math.PI / 2), '#f4f6fa'),
      paintGeometry(new THREE.ConeGeometry(0.28, 0.55, 10).rotateZ(-Math.PI / 2).translate(0.86, 0, 0), '#ff4757'),
      paintGeometry(new THREE.BoxGeometry(0.35, 0.48, 0.08).translate(-0.48, 0.26, 0), '#3b82f6'),
      paintGeometry(new THREE.BoxGeometry(0.35, 0.48, 0.08).translate(-0.48, -0.26, 0), '#3b82f6'),
      paintGeometry(new THREE.ConeGeometry(0.22, 0.55, 8).rotateZ(Math.PI / 2).translate(-0.88, 0, 0), '#ff9f1c'),
    ]);
    this.rocketMesh = new THREE.Mesh(
      rocketGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 })
    );
    this.rocketMesh.visible = false;
    this.scene.add(this.rocketMesh);

    const birdGeo = mergeColoredGeometries([
      new THREE.BoxGeometry(0.18, 0.05, 0.56).rotateX(0.32).translate(0, 0.08, 0.26),
      new THREE.BoxGeometry(0.18, 0.05, 0.56).rotateX(-0.32).translate(0, 0.08, -0.26),
      new THREE.ConeGeometry(0.08, 0.34, 5).rotateZ(-Math.PI / 2).translate(0.12, 0, 0),
    ]);
    this.birdMat = new THREE.MeshStandardMaterial({ color: 0x262d3d, roughness: 0.65 });
    this.birdCount = 8;
    this.birdInstanced = new THREE.InstancedMesh(birdGeo, this.birdMat, this.birdCount);
    this.birds = [];
    for (let i = 0; i < this.birdCount; i++) {
      this.birds.push({
        angle: (i / this.birdCount) * TWO_PI,
        height: PLANET_R + 6.5 + (i % 3) * 2.2,
        z: -8.0 + (i % 4) * 5.2,
        speed: 0.22 + (i % 3) * 0.05,
        scatter: 0,
      });
    }
    this.scene.add(this.birdInstanced);
    this.biplaneAngle = 0.6;
  }

  _initSpaceJumpProps() {
    // Destination preview globe rushing smoothly into view during 3D Space Transitions
    this.spacePreviewGroup = new THREE.Group();
    this.spacePreviewMat = new THREE.MeshStandardMaterial({
      map: this.tex.getTerrainTexture('earth'),
      bumpMap: this.tex.terrainBump,
      bumpScale: 0.14,
      color: 0xffffff,
      roughness: 0.65,
      metalness: 0.05,
    });
    const prevSphere = new THREE.Mesh(new THREE.SphereGeometry(12.5, 28, 20), this.spacePreviewMat);
    this.spacePreviewHaloMat = new THREE.MeshBasicMaterial({
      color: 0x88ccff,
      transparent: true,
      opacity: 0.22,
      side: THREE.BackSide,
    });
    const prevHalo = new THREE.Mesh(new THREE.SphereGeometry(14.0, 24, 16), this.spacePreviewHaloMat);
    this.spacePreviewRingMat = new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    });
    this.spacePreviewRing = new THREE.Mesh(new THREE.RingGeometry(15.0, 21.5, 40), this.spacePreviewRingMat);
    this.spacePreviewRing.rotation.x = Math.PI * 0.38;
    this.spacePreviewGroup.add(prevSphere, prevHalo, this.spacePreviewRing);
    this.spacePreviewGroup.visible = false;
    this.scene.add(this.spacePreviewGroup);

    // 18 rushing mini-asteroids during space transitions
    const astGeo = new THREE.DodecahedronGeometry(0.75, 0);
    this.asteroidMat = new THREE.MeshStandardMaterial({
      color: 0x8d95ab,
      roughness: 0.85,
      flatShading: true,
    });
    this.asteroidInstanced = new THREE.InstancedMesh(astGeo, this.asteroidMat, 18);
    this.asteroidInstanced.visible = false;
    this.asteroidInstanced.frustumCulled = false;
    const arng = mulberry32(9911);
    this.asteroids = [];
    for (let i = 0; i < 18; i++) {
      this.asteroids.push({
        x: (arng() - 0.2) * 56,
        y: PLANET_R - 4 + arng() * 26,
        z: (arng() - 0.5) * 34,
        s: 0.55 + arng() * 1.15,
        rx: arng() * TWO_PI,
        ry: arng() * TWO_PI,
        speed: 14 + arng() * 16,
      });
    }
    this.scene.add(this.asteroidInstanced);

    // Splashdown shockwave ring
    const swGeo = new THREE.RingGeometry(0.8, 1.45, 28);
    swGeo.rotateX(-Math.PI / 2);
    this.shockwaveMat = new THREE.MeshBasicMaterial({
      color: 0x66f2ff,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.shockwaveMesh = new THREE.Mesh(swGeo, this.shockwaveMat);
    this.shockwaveMesh.visible = false;
    this.shockwaveTimer = 0;
    this.scene.add(this.shockwaveMesh);
  }

  triggerSplashdownShockwave(worldPos, worldUp, colorHex = '#66f2ff') {
    this.shockwaveTimer = 0.72;
    this.shockwaveMat.color.set(colorHex);
    this.shockwaveMesh.visible = true;
    this.shockwaveMesh.position.copy(worldPos).addScaledVector(worldUp, 0.12);
    this.shockwaveMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), worldUp);
    this.shockwaveMesh.scale.setScalar(1.0);
  }

  _clearCourseGroup() {
    for (const grp of [this.courseGroup, this.worldFxGroup]) {
      while (grp.children.length > 0) {
        const ch = grp.children[0];
        grp.remove(ch);
        ch.traverse((node) => {
          if (node.geometry) node.geometry.dispose();
          if (node.material && !Array.isArray(node.material)) {
            node.material.dispose();
          }
        });
      }
    }
    this._resetCourseRefs();
  }

  rebuildForCourse(index) {
    this.biomeIndex = ((index % BIOMES.length) + BIOMES.length) % BIOMES.length;
    const biome = BIOMES[this.biomeIndex];
    const course = getCourse(this.biomeIndex);

    this._clearCourseGroup();

    const splinePts = [];
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * TWO_PI;
      const samp = sampleCourse(course, a);
      const baseElev = evaluateBaseProfile(course, a);
      const inCave = course.cave ? (a >= course.cave.start - 5 * DEG && a <= course.cave.end + 5 * DEG) : false;
      splinePts.push({ a, u: samp.U, elev: samp.elev, baseElev, inCave });
    }
    const minSplineDist = (unitDir) => {
      let minD = 999;
      let nearCave = false;
      let nearestElev = 0.04;
      let nearestA = 0;
      for (let i = 0; i < splinePts.length; i++) {
        const d = unitDir.distanceTo(splinePts[i].u) * PLANET_R;
        if (d < minD) {
          minD = d;
          nearCave = splinePts[i].inCave;
          nearestElev = splinePts[i].baseElev;
          nearestA = splinePts[i].a;
        }
      }
      return { dist: minD, nearCave, elev: nearestElev, a: nearestA };
    };

    this._buildPlanetSphere(biome, course, minSplineDist);
    this._buildSplineTrack(biome, course);
    this._buildBridgeAndWater(biome, course);
    this._buildMechanicMarkers(biome, course);
    this._buildDestructibleProps(biome, course);
    this._buildSetPiece(biome, course);
    this._buildCaveAndBats(biome, course);
    this._buildWarpAndSpaceRamp(biome, course);
    this._buildJumpLaunchCues(biome, course);
    this._buildFoliage(biome, course, minSplineDist);
    this._buildAstronomicalEffects(biome, course);

    const isRocket = biome.skyFriend === 'rocket';
    this.biplaneMesh.visible = !isRocket;
    this.rocketMesh.visible = isRocket;
    this.birdInstanced.visible = !isRocket;
  }

  _buildPlanetSphere(biome, course, minSplineDist) {
    const shape = biome.worldShape || 'valleySphere';

    // 1) NEBULA — ZERO central planet sphere! Pure open cosmic Stellar Nursery!
    if (shape === 'nebulaFilaments') {
      return;
    }

    // 2) ASTEROIDS — ZERO central planet sphere! 7-8 sculpted floating jagged rock islands in open space!
    if (shape === 'asteroidArchipelago') {
      const rng = mulberry32(1616);
      const islands = (course.setPiece && course.setPiece.islands) || [];
      const islandParts = [];
      for (let idx = 0; idx < islands.length; idx++) {
        const isl = islands[idx];
        const midA = (isl.start + isl.end) * 0.5;
        const arcLen = Math.max(0.25, isl.end - isl.start) * PLANET_R;
        const s = sampleCourse(course, midA);
        const baseE = evaluateBaseProfile(course, midA);

        // Sculpt a craggy faceted floating asteroid boulder directly beneath this island track segment
        const rockGeo = new THREE.IcosahedronGeometry(1.0, 1);
        const pos = rockGeo.attributes.position;
        const v = new THREE.Vector3();
        for (let vi = 0; vi < pos.count; vi++) {
          v.fromBufferAttribute(pos, vi);
          const n = 0.80 + 0.34 * Math.sin(v.x * 4.3 + idx * 1.9) * Math.cos(v.y * 3.7 - v.z * 3.1);
          // Flatten upper riding crown slightly, taper craggy underside deep into open space!
          const yScale = v.y > 0 ? 0.35 : 1.15;
          v.set(v.x * arcLen * 0.54 * n, v.y * (3.4 * (isl.scale || 1.0)) * yScale * n, v.z * 4.9 * n);
          pos.setXYZ(vi, v.x, v.y, v.z);
        }
        rockGeo.computeVertexNormals();
        const m = makeSplineMatrix(s, baseE - s.elev - 1.55, 0);
        rockGeo.applyMatrix4(m);
        islandParts.push(paintGeometry(rockGeo, idx % 2 === 0 ? '#7e7064' : '#6b5e54', 0.08, rng));

        // Flanking craggy asteroid sub-boulders hanging underneath/beside each floating island
        for (let sub = 0; sub < 2; sub++) {
          const subA = isl.start + (isl.end - isl.start) * (sub === 0 ? 0.25 : 0.75);
          const ss = sampleCourse(course, subA);
          const subGeo = new THREE.DodecahedronGeometry(1.55 + rng() * 0.9, 0);
          const sm = makeSplineMatrix(ss, -2.5 - rng() * 1.8, (sub === 0 ? 1 : -1) * (3.6 + rng() * 1.4), 1.3, 0.9, 1.1, new THREE.Euler(rng() * 3, rng() * 3, 0));
          subGeo.applyMatrix4(sm);
          islandParts.push(paintGeometry(subGeo, '#5c5148', 0.07, rng));
        }
      }
      const islandsMesh = new THREE.Mesh(
        mergeColoredGeometries(islandParts),
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.90, flatShading: true })
      );
      islandsMesh.receiveShadow = true;
      this.courseGroup.add(islandsMesh);
      return;
    }

    // 3) BLACK HOLE — Keep core clean; the dramatic visible Event Horizon + Einstein Photon Ring + Swirling Spiral Accretion Disk are built in _buildAstronomicalEffects!
    if (shape === 'singularityDisk') {
      const coreR = biome.coreRadius || 15.5;
      const ehGeo = new THREE.SphereGeometry(coreR, 32, 20);
      const ehMat = new THREE.MeshBasicMaterial({ color: 0x010104 });
      this.courseGroup.add(new THREE.Mesh(ehGeo, ehMat));
      return;
    }

    // 4) THE SUN — Blazing roiling golden-orange star core (R = 25.0u) filling the lower horizon right beneath the glowing plasma beam!
    if (shape === 'solarCorona') {
      const coreR = biome.coreRadius || 25.0;
      const sunGeo = new THREE.SphereGeometry(coreR, 42, 28);
      sunGeo.rotateX(Math.PI / 2);
      const pos = sunGeo.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const unit = v.clone().normalize();
        const boil = Math.sin(v.x * 0.35) * Math.cos(v.y * 0.35) * Math.sin(v.z * 0.35) * 0.85;
        v.copy(unit).multiplyScalar(coreR + boil);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      sunGeo.computeVertexNormals();
      const sunMat = new THREE.MeshStandardMaterial({
        map: this.tex.getTerrainTexture('sun'),
        bumpMap: this.tex.getTerrainBump('sun'),
        bumpScale: 0.20,
        color: 0xffffff,
        emissive: new THREE.Color('#ff6a00'),
        emissiveIntensity: 0.72,
        roughness: 0.55,
      });
      this.courseGroup.add(new THREE.Mesh(sunGeo, sunMat));
      return;
    }

    // 5) SATURN — Compact oblate golden-banded gas giant (R = 22.8u) inside its vast rings & below the soaring Ring Highway!
    if (shape === 'ringCore') {
      const coreR = biome.coreRadius || 22.8;
      const satGeo = new THREE.SphereGeometry(coreR, 44, 30);
      satGeo.rotateX(Math.PI / 2);
      satGeo.scale(1.0, 1.0, 0.89); // Authentic oblate gas-giant squash!
      const satMat = new THREE.MeshStandardMaterial({
        map: this.tex.getTerrainTexture('saturn'),
        bumpMap: this.tex.getTerrainBump('saturn'),
        bumpScale: 0.12,
        color: 0xffffff,
        roughness: 0.70,
        metalness: 0.04,
      });
      const satMesh = new THREE.Mesh(satGeo, satMat);
      satMesh.receiveShadow = true;
      this.courseGroup.add(satMesh);
      return;
    }

    // 6) COMET — Sculpted Bilobed 67P "Rubber-Duck" Twin-Lobe Icy Comet Nucleus (NOT a round sphere!)
    if (shape === 'cometNucleus') {
      const cometGeo = new THREE.SphereGeometry(PLANET_R, 48, 32);
      cometGeo.rotateX(Math.PI / 2);
      const pos = cometGeo.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const unit = v.clone().normalize();
        const { dist: dTrack, elev: trackElev } = minSplineDist(unit);
        const lon = wrapAngle(Math.atan2(unit.x, unit.y));
        // Twin-lobe silhouette: broad primary lobe around 85°, deep pinched neck around 192° & 355°, secondary lobe around 278°!
        const lobe1 = Math.exp(-Math.pow(Math.sin((lon - 90 * DEG) * 0.5), 2) * 3.8);
        const lobe2 = Math.exp(-Math.pow(Math.sin((lon - 275 * DEG) * 0.5), 2) * 4.5) * 0.88;
        const neckPinch = Math.exp(-Math.pow(Math.sin((lon - 192 * DEG) * 0.5), 2) * 18.0) * 5.2
          + Math.exp(-Math.pow(Math.sin((lon - 355 * DEG) * 0.5), 2) * 14.0) * 3.8;
        const latAbs = Math.abs(unit.z);
        const crag = Math.sin(v.x * 0.36 + 1.2) * Math.cos(v.y * 0.34) * 1.15 + Math.cos(v.z * 0.45 - v.x * 0.25) * 0.85;

        let rTarget;
        if (dTrack < 3.4) {
          rTarget = PLANET_R + trackElev - 1.12;
        } else if (dTrack < 6.0) {
          const t = (dTrack - 3.4) / 2.6;
          const sm = t * t * (3 - 2 * t);
          const outerR = PLANET_R - 1.4 + (lobe1 + lobe2) * 1.8 - neckPinch - latAbs * 6.5 + crag;
          rTarget = (PLANET_R + trackElev - 1.12) * (1 - sm) + outerR * sm;
        } else {
          rTarget = PLANET_R - 1.4 + (lobe1 + lobe2) * 1.8 - neckPinch - latAbs * 6.5 + crag;
        }
        v.copy(unit).multiplyScalar(Math.max(15.5, rTarget));
        // Elongate slightly & compress laterally so the bilobed comet silhouette is unmistakable!
        v.z *= 0.82;
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      cometGeo.computeVertexNormals();
      const cometMat = new THREE.MeshStandardMaterial({
        map: this.tex.getTerrainTexture('comet'),
        bumpMap: this.tex.getTerrainBump('comet'),
        bumpScale: 0.34,
        color: 0xffffff,
        roughness: 0.72,
        metalness: 0.08,
        flatShading: true,
      });
      const cometMesh = new THREE.Mesh(cometGeo, cometMat);
      cometMesh.receiveShadow = true;
      this.courseGroup.add(cometMesh);
      return;
    }

    // 6b) PHOBOS — Lumpy Potato-Shaped Moon with Giant Recessed Stickney Crater & Impact Grooves!
    if (shape === 'potatoMoon') {
      const phGeo = new THREE.SphereGeometry(PLANET_R, 44, 28);
      phGeo.rotateX(Math.PI / 2);
      const pos = phGeo.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const unit = v.clone().normalize();
        const { dist: dTrack, elev: trackElev } = minSplineDist(unit);
        const lon = wrapAngle(Math.atan2(unit.x, unit.y));
        // Asymmetric lumpy potato lobes + recessed giant Stickney Crater near ~116°!
        const potatoLump = Math.sin(lon * 2.0 + 0.6) * 2.1 + Math.cos(lon * 3.0 - 0.8) * 1.15;
        const stickneyDip = Math.exp(-Math.pow(Math.sin((lon - 116 * DEG) * 0.5), 2) * 14.0) * 3.6;
        const grooves = Math.sin(unit.z * 20.0 + lon * 4.0) * 0.48;
        const crag = Math.sin(v.x * 0.34) * Math.cos(v.y * 0.31) * 0.85;
        const outerR = PLANET_R - 1.2 + potatoLump - stickneyDip - Math.abs(unit.z) * 4.2 + grooves + crag;

        let rTarget;
        if (dTrack < 3.4) {
          rTarget = PLANET_R + trackElev - 1.12;
        } else if (dTrack < 6.2) {
          const t = (dTrack - 3.4) / 2.8;
          const sm = t * t * (3 - 2 * t);
          rTarget = (PLANET_R + trackElev - 1.12) * (1 - sm) + outerR * sm;
        } else {
          rTarget = outerR;
        }
        v.copy(unit).multiplyScalar(Math.max(17.0, rTarget));
        v.z *= 0.85; // Distinct potato triaxial compression!
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      phGeo.computeVertexNormals();
      const phMat = new THREE.MeshStandardMaterial({
        map: this.tex.getTerrainTexture('phobos'),
        bumpMap: this.tex.getTerrainBump('phobos'),
        bumpScale: 0.32,
        color: 0xffffff,
        roughness: 0.88,
        metalness: 0.04,
        flatShading: true,
      });
      const phMesh = new THREE.Mesh(phGeo, phMat);
      phMesh.receiveShadow = true;
      this.courseGroup.add(phMesh);
      return;
    }

    // 6c) HAUMEA — Fast-Spinning Egg-Shaped Dwarf Planet (unmistakable triaxial oval!)
    if (shape === 'eggDwarf') {
      const eggGeo = new THREE.SphereGeometry(PLANET_R, 44, 28);
      eggGeo.rotateX(Math.PI / 2);
      const pos = eggGeo.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const unit = v.clone().normalize();
        const { dist: dTrack, elev: trackElev } = minSplineDist(unit);
        const lon = wrapAngle(Math.atan2(unit.x, unit.y));
        // Elongated egg peaks at 85° & 265° and sleek pinched equator waist at 175° & 355°!
        const eggOval = Math.cos((lon - 85 * DEG) * 2.0) * 2.4;
        const outerR = PLANET_R - 1.0 + eggOval - Math.abs(unit.z) * 5.8;

        let rTarget;
        if (dTrack < 3.4) {
          rTarget = PLANET_R + trackElev - 1.12;
        } else if (dTrack < 6.0) {
          const t = (dTrack - 3.4) / 2.6;
          const sm = t * t * (3 - 2 * t);
          rTarget = (PLANET_R + trackElev - 1.12) * (1 - sm) + outerR * sm;
        } else {
          rTarget = outerR;
        }
        v.copy(unit).multiplyScalar(Math.max(16.5, rTarget));
        v.z *= 0.72; // Crisp unmistakable egg-shaped flattening!
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      eggGeo.computeVertexNormals();
      const eggMat = new THREE.MeshStandardMaterial({
        map: this.tex.getTerrainTexture('haumea'),
        bumpMap: this.tex.getTerrainBump('haumea'),
        bumpScale: 0.16,
        color: 0xffffff,
        roughness: 0.34,
        metalness: 0.12,
      });
      const eggMesh = new THREE.Mesh(eggGeo, eggMat);
      eggMesh.receiveShadow = true;
      this.courseGroup.add(eggMesh);
      return;
    }

    // 6d) PULSAR — Compact Blazing Electric-Cyan Neutron Star Core (R=17.5u) beneath floating magnetic ribbon!
    if (shape === 'pulsarCore') {
      const coreR = biome.coreRadius || 17.5;
      const pGeo = new THREE.SphereGeometry(coreR, 34, 22);
      pGeo.rotateX(Math.PI / 2);
      const pMat = new THREE.MeshStandardMaterial({
        map: this.tex.getTerrainTexture('pulsar'),
        color: 0xffffff,
        emissive: new THREE.Color('#22d3ee'),
        emissiveIntensity: 0.92,
        roughness: 0.25,
      });
      this.courseGroup.add(new THREE.Mesh(pGeo, pMat));
      return;
    }

    // 7) ALL 14 SCULPTED PLANETS & MOONS — terrain vertices follow each world's real baseProfile & landform relief!
    const planetGeo = new THREE.SphereGeometry(PLANET_R, 48, 32);
    planetGeo.rotateX(Math.PI / 2);
    const pos = planetGeo.attributes.position;
    const v = new THREE.Vector3();
    const pondSamp = course.pond ? sampleCourse(course, course.pond.center) : null;
    const pondRadius = course.pond ? course.pond.radius * 1.65 : 0;
    const pondOffset = course.pond ? course.pond.sideOffset * 1.65 : 0;
    const pondCenterUnit = pondSamp
      ? pondSamp.U.clone().multiplyScalar(PLANET_R).addScaledVector(pondSamp.B, pondOffset).normalize()
      : null;

    const dispAmp = shape === 'duneSphere' ? 1.05
      : shape === 'waveSphere' ? 1.15
      : shape === 'canyonSphere' ? 0.95
      : shape === 'scarpSphere' ? 0.85
      : 0.62;

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const unit = v.clone().normalize();
      const { dist: dTrack, nearCave, elev: trackElev, a: nearA } = minSplineDist(unit);
      const dPond = pondCenterUnit ? unit.distanceTo(pondCenterUnit) * PLANET_R : 999;

      // Compute world-specific off-track landform relief
      let landform = 0;
      if (shape === 'canyonSphere' && nearA >= 124 * DEG && nearA <= 244 * DEG) {
        // Towering Valles Marineris canyon rim walls outside the sunken floor!
        landform = 3.2;
      } else if (shape === 'craterSphere' && nearA >= 88 * DEG && nearA <= 146 * DEG) {
        // Raised Tycho impact crater rim surrounding the sunken bowl!
        landform = 1.9;
      } else if (shape === 'saltDomeSphere' && nearA >= 36 * DEG && nearA <= 168 * DEG) {
        // Stepped bright Occator salt-brine dome uplift!
        landform = 1.1;
      } else if (shape === 'heartSphere' && nearA >= 20 * DEG && nearA <= 158 * DEG) {
        // Mirror-flat Sputnik Planitia Heart Plain!
        landform = -0.15;
      } else if (shape === 'heartSphere' && nearA >= 174 * DEG && nearA <= 310 * DEG) {
        // Jagged Norgay Montes water-ice peaks!
        landform = 1.8 * Math.abs(Math.sin(v.x * 0.32) * Math.cos(v.y * 0.30));
      } else if (shape === 'duneSphere') {
        // Rolling golden sand dune ridges!
        landform = Math.sin(nearA * 18.0 + unit.z * 5.0) * 0.85;
      } else if (shape === 'waveSphere') {
        // Sweeping supersonic ocean-cloud wave crests!
        landform = Math.sin(nearA * 14.0 - unit.z * 6.0) * 1.05;
      } else if (shape === 'groovedSphere') {
        // Ganymede parallel grooved tectonic ridges!
        landform = Math.sin(unit.z * 26.0) * 0.65;
      } else if (shape === 'stormSphere') {
        // Jupiter layered cloud bands!
        landform = Math.sin(unit.z * 18.0 + Math.sin(nearA * 6.0) * 0.8) * 0.85;
      } else if (shape === 'tigerIceSphere') {
        // Enceladus glowing Tiger Stripe ice canyon walls!
        const inStripe = (nearA >= 30 * DEG && nearA <= 94 * DEG) || (nearA >= 178 * DEG && nearA <= 242 * DEG);
        landform = inStripe ? 1.85 : Math.sin(nearA * 12.0 + unit.z * 8.0) * 0.55;
      } else if (shape === 'cantaloupeSphere') {
        // Triton dimpled cellular cantaloupe-melon terrain!
        landform = Math.sin(nearA * 16.0) * Math.cos(unit.z * 14.0) * 0.82;
      }

      let rOffset = 0;
      if (nearCave && dTrack < 7.8) {
        rOffset = trackElev - 1.35;
      } else if (dPond < pondRadius * 0.96) {
        rOffset = trackElev - 0.78;
      } else if (dTrack < 3.5) {
        rOffset = trackElev - 1.12;
      } else if (dTrack < 6.0) {
        const t = (dTrack - 3.5) / 2.5;
        const smooth = t * t * (3 - 2 * t);
        const outerBase = trackElev - 0.16 + landform * 0.55;
        rOffset = (trackElev - 1.12) * (1 - smooth) + outerBase * smooth;
      } else {
        const blend = Math.min(1, (dTrack - 6.0) / 3.2);
        const wave =
          Math.sin(v.x * 0.24 + this.biomeIndex) *
          Math.cos(v.y * 0.24) *
          Math.sin(v.z * 0.24);
        const offTrackTrackFollow = trackElev * Math.max(0, 1 - (dTrack - 6.0) / 10.0);
        rOffset = (trackElev - 0.16) * (1 - blend) + (offTrackTrackFollow + landform + wave * dispAmp) * blend;
      }

      v.copy(unit).multiplyScalar(PLANET_R + rOffset);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    planetGeo.computeVertexNormals();

    const terrainMap = this.tex.getTerrainTexture(biome.id);
    const terrainBump = this.tex.getTerrainBump(biome.id);
    const bumpStrength = (biome.propStyle === 'crater' || biome.id === 'europa' || biome.id === 'ganymede' || biome.id === 'io' || biome.id === 'enceladus') ? 0.28
      : (biome.id === 'mars' || biome.id === 'venus' || biome.id === 'pluto' || biome.id === 'ceres' || biome.id === 'triton') ? 0.24
      : 0.17;
    const planetMat = new THREE.MeshStandardMaterial({
      map: terrainMap,
      bumpMap: terrainBump,
      bumpScale: bumpStrength,
      color: 0xffffff,
      emissive: biome.emissivePlanet ? new THREE.Color(biome.emissivePlanet) : new THREE.Color(0x000000),
      emissiveIntensity: biome.emissivePlanetIntensity || 0.0,
      roughness: (biome.id === 'europa' || biome.id === 'uranus' || biome.id === 'pluto' || biome.id === 'enceladus' || biome.id === 'triton') ? 0.40 : 0.80,
      metalness: 0.03,
      envMapIntensity: 1.05,
      flatShading: false,
    });
    const planetMesh = new THREE.Mesh(planetGeo, planetMat);
    planetMesh.receiveShadow = true;
    planetMesh.castShadow = false;
    this.courseGroup.add(planetMesh);
  }

  _buildSplineTrack(biome, course) {
    const segs = 240;
    const isEnergyBeam =
      biome.trackStyle === 'plasmaRibbon' ||
      biome.trackStyle === 'starlightRibbon' ||
      biome.trackStyle === 'accretionRunway' ||
      biome.trackStyle === 'pulsarRibbon';
    const halfW = biome.trackStyle === 'nitrogenIce' ? 3.10
      : isEnergyBeam ? 2.10
      : biome.trackStyle === 'magmaCauseway' ? 2.25
      : 2.65;
    const skirtW = biome.trackStyle === 'nitrogenIce' ? 4.20 : 3.85;
    const verts = [];
    const norms = [];
    const cols = [];
    const uvs = [];

    const topCol = new THREE.Color(biome.trackColor);
    const edgeCol = new THREE.Color(biome.trackEdgeColor);
    const ringGlowCol = new THREE.Color(biome.bridgeColor);
    const heartCol = new THREE.Color('#f7e2d8');
    const ringPoints = [];

    const br = course.bridge;
    const allBridges = [...(br ? [br] : []), ...(course.bridges || [])];
    const isFloatingWorld =
      biome.worldShape === 'solarCorona' ||
      biome.worldShape === 'ringCore' ||
      biome.worldShape === 'nebulaFilaments' ||
      biome.worldShape === 'singularityDisk' ||
      biome.worldShape === 'pulsarCore';
    const isAsteroids = biome.worldShape === 'asteroidArchipelago';

    const inAnyTether = (a) => {
      for (const bItem of allBridges) {
        if (bItem.style === 'tether' && a >= bItem.start && a <= bItem.end) return true;
      }
      return false;
    };

    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * TWO_PI;
      const inCave = course.cave ? (a >= course.cave.start - 2 * DEG && a <= course.cave.end + 2 * DEG) : false;
      const inGap = isAsteroids && inAnyTether(a);
      const onFloatingSpan =
        isFloatingWorld ||
        inGap ||
        (br && (br.style === 'saturnRing' || br.style === 'starlight' || br.style === 'glassIce') && a >= br.start && a <= br.end);
      const onHeartPlain = biome.id === 'pluto' && a >= 20 * DEG && a <= 158 * DEG;

      const localHalfW = halfW;
      const localSkirtW = inCave ? 5.85 : (onFloatingSpan ? localHalfW * 1.12 : skirtW);
      const s = sampleCourse(course, a);
      const baseElev = evaluateBaseProfile(course, a);
      const rTop = PLANET_R + s.elev;
      const rBase = onFloatingSpan
        ? (rTop - 0.30)
        : (inCave ? (PLANET_R + baseElev - 1.38) : (PLANET_R + baseElev - 1.22));
      const topCenter = s.U.clone().multiplyScalar(rTop);
      const baseCenter = s.U.clone().multiplyScalar(rBase);

      ringPoints.push({
        pts: [
          baseCenter.clone().addScaledVector(s.B_banked, -localSkirtW),
          topCenter.clone().addScaledVector(s.B_banked, -localHalfW),
          topCenter.clone().addScaledVector(s.B_banked, localHalfW),
          baseCenter.clone().addScaledVector(s.B_banked, localSkirtW),
        ],
        up: s.U_banked,
        b: s.B_banked,
        v: i / segs,
        onFloatingSpan,
        onHeartPlain,
        inGap,
      });
    }

    const uCoords = [0.0, 0.14, 0.86, 1.0];
    const pushQuad = (r0, r1, i0, i1, isSkirt, skirtSign) => {
      const p00 = r0.pts[i0], p01 = r0.pts[i1], p10 = r1.pts[i0], p11 = r1.pts[i1];
      let n0, n1;
      if (!isSkirt) {
        n0 = r0.up; n1 = r1.up;
      } else {
        n0 = new THREE.Vector3().addScaledVector(r0.up, 0.7).addScaledVector(r0.b, skirtSign * 0.7).normalize();
        n1 = new THREE.Vector3().addScaledVector(r1.up, 0.7).addScaledVector(r1.b, skirtSign * 0.7).normalize();
      }
      const c = r0.onFloatingSpan
        ? (isSkirt ? edgeCol : ringGlowCol)
        : r0.onHeartPlain
        ? (isSkirt ? edgeCol : heartCol)
        : (isSkirt ? edgeCol : topCol);
      const pushVert = (p, n, u, v) => {
        verts.push(p.x, p.y, p.z);
        norms.push(n.x, n.y, n.z);
        cols.push(c.r, c.g, c.b);
        uvs.push(u, v);
      };
      pushVert(p00, n0, uCoords[i0], r0.v);
      pushVert(p01, n0, uCoords[i1], r0.v);
      pushVert(p11, n1, uCoords[i1], r1.v);
      pushVert(p00, n0, uCoords[i0], r0.v);
      pushVert(p11, n1, uCoords[i1], r1.v);
      pushVert(p10, n1, uCoords[i0], r1.v);
    };

    for (let i = 0; i < segs; i++) {
      const r0 = ringPoints[i], r1 = ringPoints[i + 1];
      // On Asteroids, leave inter-island gaps VISUALLY OPEN to starry space (thin laser tether rails built in _buildBridgeAndWater)!
      if (isAsteroids && (r0.inGap || r1.inGap)) continue;
      // On glowing energy-beam worlds (Sun, Nebula, Black Hole), render sleek glowing ribbon deck without chunky dirt skirts!
      if (!isEnergyBeam) pushQuad(r0, r1, 0, 1, true, -1);
      pushQuad(r0, r1, 1, 2, false, 0);
      if (!isEnergyBeam) pushQuad(r0, r1, 2, 3, true, 1);
    }

    const trackGeo = new THREE.BufferGeometry();
    trackGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    trackGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
    trackGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    trackGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

    // Custom animated GLSL energy ribbon materials for Sun (boiling solar plasma), Nebula (iridescent starlight filament), Black Hole (relativistic spiral light-stream)!
    if (isEnergyBeam) {
      const modeVal = biome.trackStyle === 'plasmaRibbon' ? 0.0
        : biome.trackStyle === 'starlightRibbon' ? 1.0
        : biome.trackStyle === 'pulsarRibbon' ? 3.0
        : 2.0;
      const trackUniforms = {
        uTime: { value: 0 },
        uMode: { value: modeVal },
      };
      this.specialUniforms.push(trackUniforms);
      const energyMat = new THREE.ShaderMaterial({
        uniforms: trackUniforms,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: true,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uMode;
          varying vec2 vUv;
          void main() {
            float u = clamp((vUv.x - 0.14) / 0.72, 0.0, 1.0);
            float center = 1.0 - abs(u * 2.0 - 1.0);
            float edge = smoothstep(0.18, 0.0, center);
            float v = vUv.y;

            if (uMode < 0.5) {
              // The Sun: Blazing animated solar magnetic plasma ribbon (NOT an orange dirt road!)
              float flow = sin(v * 180.0 - uTime * 6.5 + sin(u * 12.0) * 1.4) * 0.5 + 0.5;
              float arcs = sin(u * 18.0 + sin(v * 90.0 - uTime * 4.0) * 1.6) * 0.5 + 0.5;
              vec3 core = vec3(1.0, 0.96, 0.65);
              vec3 mid = vec3(1.0, 0.52, 0.05);
              vec3 rim = vec3(1.0, 0.22, 0.02);
              vec3 col = mix(mid, core, pow(center, 1.2) * (0.55 + 0.45 * flow));
              col = mix(col, rim, edge * 0.85);
              col += vec3(1.0, 0.85, 0.3) * arcs * 0.25;
              float alpha = clamp(0.62 + edge * 0.36 + center * 0.22, 0.0, 0.96);
              gl_FragColor = vec4(col, alpha);
            } else if (uMode < 1.5) {
              // Nebula: Translucent iridescent cosmic Starlight Filament Ribbon!
              float wave = sin(v * 140.0 - uTime * 4.5 + u * 8.0) * 0.5 + 0.5;
              vec3 mag = vec3(0.96, 0.30, 0.88);
              vec3 cyan = vec3(0.22, 0.90, 1.0);
              vec3 violet = vec3(0.58, 0.28, 0.98);
              vec3 col = mix(mag, cyan, smoothstep(0.15, 0.85, u * 0.6 + wave * 0.4));
              col = mix(col, violet, (1.0 - center) * 0.45);
              col += vec3(0.95, 0.98, 1.0) * edge * 0.85;
              float alpha = clamp(0.46 + edge * 0.50 + wave * 0.14, 0.0, 0.94);
              gl_FragColor = vec4(col, alpha);
            } else if (uMode > 2.5) {
              // Pulsar: Blazing electric-cyan & neon-violet magnetic field-line energy ribbon!
              float pulse = sin(v * 200.0 - uTime * 12.0 + sin(u * 10.0) * 1.2) * 0.5 + 0.5;
              float stripe = smoothstep(0.68, 0.96, sin(u * 22.0) * 0.5 + 0.5);
              vec3 whiteHot = vec3(0.92, 0.99, 1.0);
              vec3 cyan = vec3(0.14, 0.92, 1.0);
              vec3 violet = vec3(0.62, 0.24, 0.98);
              vec3 col = mix(violet, cyan, smoothstep(0.0, 0.7, center));
              col = mix(col, whiteHot, pow(center, 1.8) * (0.55 + 0.45 * pulse) + edge * 0.65 + stripe * 0.30);
              float alpha = clamp(0.62 + edge * 0.36 + pulse * 0.16, 0.0, 0.96);
              gl_FragColor = vec4(col, alpha);
            } else {
              // Black Hole: Blazing relativistic accretion-disk photon light-stream!
              float streak = sin(v * 220.0 - uTime * 11.0 + u * 6.0) * 0.5 + 0.5;
              float lane = smoothstep(0.75, 0.98, sin(u * 18.84955) * 0.5 + 0.5);
              vec3 hot = vec3(1.0, 0.94, 0.72);
              vec3 fire = vec3(1.0, 0.48, 0.08);
              vec3 uvCol = vec3(0.56, 0.20, 0.96);
              vec3 col = mix(uvCol, fire, smoothstep(0.0, 0.65, u));
              col = mix(col, hot, pow(center, 1.8) * (0.5 + 0.5 * streak) + edge * 0.65 + lane * 0.35);
              float alpha = clamp(0.58 + edge * 0.38 + streak * 0.18, 0.0, 0.95);
              gl_FragColor = vec4(col, alpha);
            }
          }
        `,
      });
      const trackMesh = new THREE.Mesh(trackGeo, energyMat);
      this.courseGroup.add(trackMesh);
      return;
    }

    // Distinct non-dirt surfaces for ice, obsidian, crystal, basalt, wave, and carbonaceous rock worlds!
    const useDirtTexture =
      biome.id === 'earth' ||
      biome.id === 'mars' ||
      biome.id === 'phobos' ||
      biome.id === 'titan' ||
      biome.id === 'moon' ||
      biome.id === 'mercury' ||
      biome.id === 'ganymede' ||
      biome.id === 'pluto' ||
      biome.id === 'asteroids';

    const isTransparentGlass = biome.id === 'europa';
    const isGlossyIce = biome.id === 'uranus' || biome.id === 'europa' || biome.id === 'neptune' || biome.id === 'saturn' || biome.id === 'enceladus' || biome.id === 'triton' || biome.id === 'haumea';
    const isVolcanic = biome.id === 'venus' || biome.id === 'io';
    const trackMat = new THREE.MeshStandardMaterial({
      map: useDirtTexture ? this.tex.trackAlbedo : null,
      bumpMap: useDirtTexture ? this.tex.trackBump : (isGlossyIce ? null : this.tex.caveBump),
      bumpScale: useDirtTexture ? 0.16 : 0.12,
      roughnessMap: useDirtTexture ? this.tex.trackRoughness : null,
      vertexColors: true,
      emissive: biome.id === 'saturn' ? new THREE.Color('#ffae19')
        : biome.id === 'uranus' ? new THREE.Color('#0c7b93')
        : biome.id === 'europa' || biome.id === 'enceladus' ? new THREE.Color('#1ad4f5')
        : biome.id === 'neptune' ? new THREE.Color('#1452d4')
        : biome.id === 'triton' ? new THREE.Color('#4a2854')
        : biome.id === 'haumea' ? new THREE.Color('#8f3460')
        : isVolcanic ? new THREE.Color('#3b1206')
        : biome.id === 'comet' ? new THREE.Color('#0e2f4d')
        : new THREE.Color(0x000000),
      emissiveIntensity: biome.id === 'saturn' ? 0.34
        : biome.id === 'europa' || biome.id === 'enceladus' ? 0.28
        : biome.id === 'uranus' || biome.id === 'neptune' || biome.id === 'triton' || biome.id === 'haumea' ? 0.22
        : isVolcanic || biome.id === 'comet' ? 0.25
        : 0.0,
      roughness: isGlossyIce ? 0.18 : (biome.id === 'pluto' ? 0.38 : 0.80),
      metalness: biome.id === 'saturn' ? 0.42 : (isGlossyIce ? 0.22 : 0.06),
      transparent: isTransparentGlass,
      opacity: isTransparentGlass ? 0.72 : 1.0,
      flatShading: false,
    });

    const trackMesh = new THREE.Mesh(trackGeo, trackMat);
    trackMesh.receiveShadow = true;
    trackMesh.castShadow = false;
    this.courseGroup.add(trackMesh);
  }

  _buildBridgeAndWater(biome, course) {
    // 1) Bridge / Crystalline Ring Viaduct / Glass-Ice / Pontoon / Ultra-Open Magnetic Laser Tether Bridges
    const allBridges = [...(course.bridge ? [course.bridge] : []), ...(course.bridges || [])];
    if (allBridges.length) {
      const bridgeParts = [];
      const primaryStyle = allBridges[0].style;
      const isSaturnRing = primaryStyle === 'saturnRing';
      const isStarlight = primaryStyle === 'starlight';
      const isGlassIce = primaryStyle === 'glassIce';
      const isTether = primaryStyle === 'tether';
      const isPontoon = primaryStyle === 'pontoon';
      const isPlasma = primaryStyle === 'plasma';
      const isWood = primaryStyle === 'rope' || primaryStyle === 'trestle' || isPontoon;

      for (const br of allBridges) {
        const st = br.style;
        const spanDeg = (br.end - br.start) / DEG;

        // ASTEROIDS OPEN-VOID TETHER BRIDGES: ultra-thin twin glowing laser rails + sparse holographic rungs so starry space shows right under your wheels!
        if (st === 'tether') {
          const rungCount = Math.max(4, Math.round(spanDeg * 0.24));
          for (let i = 0; i <= rungCount; i++) {
            const t = i / rungCount;
            const a = br.start + (br.end - br.start) * t;
            const s = sampleCourse(course, a);
            const m = makeSplineMatrix(s, 0.02, 0);
            // Thin glowing cross-rung (leaves big open starry gaps between rungs!)
            const rung = new THREE.BoxGeometry(0.22, 0.08, 3.6);
            rung.applyMatrix4(m);
            bridgeParts.push(paintGeometry(rung, i % 2 === 0 ? '#ffd43b' : '#5ce8ff'));
            // Anchor beacons at island cliff edges
            if (i === 0 || i === rungCount) {
              for (const pz of [-2.05, 2.05]) {
                const pm = makeSplineMatrix(s, 0.65, pz);
                const pylon = new THREE.CylinderGeometry(0.14, 0.22, 1.35, 6);
                pylon.applyMatrix4(pm);
                bridgeParts.push(paintGeometry(pylon, '#ffae19'));
              }
            }
          }
          // Sleek continuous twin glowing laser guide rails spanning the open starry chasm
          const railSegs = Math.max(6, Math.round(spanDeg * 0.45));
          for (let i = 0; i < railSegs; i++) {
            const am = br.start + (br.end - br.start) * ((i + 0.5) / railSegs);
            const s = sampleCourse(course, am);
            for (const pz of [-1.85, 1.85]) {
              const rm = makeSplineMatrix(s, 0.14, pz);
              const beam = new THREE.BoxGeometry(1.15, 0.10, 0.12);
              beam.applyMatrix4(rm);
              bridgeParts.push(paintGeometry(beam, '#5ce8ff'));
            }
          }
          continue;
        }

        const plankCount = Math.max(8, Math.min(34, Math.round(spanDeg * 0.45)));
        const cA = st === 'saturnRing' ? '#ffcf54' : st === 'starlight' ? '#66f0ff' : st === 'glassIce' ? '#38e8ff' : st === 'plasma' ? '#ff9e2c' : st === 'crystal' ? '#b3f2ff' : st === 'lavaRock' ? '#362622' : isWood ? '#d49456' : '#b8c4d8';
        const cB = st === 'saturnRing' ? '#f5a623' : st === 'starlight' ? '#f472b6' : st === 'glassIce' ? '#99f6ff' : st === 'plasma' ? '#ffe066' : st === 'crystal' ? '#8ce3ff' : st === 'lavaRock' ? '#ff5900' : isWood ? '#b8763c' : '#9aa8bf';
        const postCol = st === 'saturnRing' ? '#7ceeff' : st === 'starlight' ? '#e879f9' : st === 'glassIce' ? '#38e8ff' : st === 'plasma' ? '#ff7b1c' : isWood ? '#7c4820' : '#64748b';
        const railCol = st === 'saturnRing' ? '#ffe066' : st === 'starlight' ? '#38bdf8' : st === 'glassIce' ? '#7ceeff' : st === 'plasma' ? '#ffe066' : st === 'crystal' ? '#ffffff' : isWood ? '#d6a46d' : '#60a5fa';
        const deckW = 5.45;
        const postZ = 2.68;

        for (let i = 0; i <= plankCount; i++) {
          const t = i / plankCount;
          const a = br.start + (br.end - br.start) * t;
          const s = sampleCourse(course, a);
          const m = makeSplineMatrix(s, 0.03, 0);

          const plank = new THREE.BoxGeometry(st === 'saturnRing' ? 0.62 : 0.45, 0.14, deckW);
          plank.applyMatrix4(m);
          bridgeParts.push(paintGeometry(plank, i % 2 === 0 ? cA : cB));

          if (i % 3 === 0) {
            for (const pz of [-postZ, postZ]) {
              const pm = makeSplineMatrix(s, 0.38, pz);
              const post = st === 'saturnRing'
                ? new THREE.OctahedronGeometry(0.34, 0)
                : new THREE.BoxGeometry(0.20, 0.82, 0.20);
              post.applyMatrix4(pm);
              bridgeParts.push(paintGeometry(post, postCol));
            }
          }
          if (st === 'pontoon' && i % 4 === 0) {
            for (const pz of [-2.4, 2.4]) {
              const fm = makeSplineMatrix(s, -0.22, pz);
              const drum = new THREE.CylinderGeometry(0.28, 0.28, 0.72, 6).rotateZ(Math.PI / 2);
              drum.applyMatrix4(fm);
              bridgeParts.push(paintGeometry(drum, '#f59f00'));
            }
          }
        }

        for (let i = 0; i < plankCount; i++) {
          const t0 = i / plankCount;
          const t1 = (i + 1) / plankCount;
          const am = br.start + (br.end - br.start) * ((t0 + t1) * 0.5);
          const s = sampleCourse(course, am);
          const sag = Math.sin(((i % 3) + 0.5) / 3 * Math.PI) * (st === 'rope' ? -0.06 : 0.0);
          for (const pz of [-postZ, postZ]) {
            const rm = makeSplineMatrix(s, 0.66 + sag, pz);
            const rail = new THREE.BoxGeometry(0.92, 0.11, 0.14);
            rail.applyMatrix4(rm);
            bridgeParts.push(paintGeometry(rail, railCol));
          }
        }
      }

      const isGlowingBridge = isSaturnRing || isStarlight || isPlasma || isTether || isGlassIce;
      const bridgeMat = new THREE.MeshStandardMaterial({
        map: isWood ? this.tex.woodAlbedo : null,
        bumpMap: isWood ? this.tex.woodBump : null,
        bumpScale: 0.10,
        vertexColors: true,
        emissive: isGlowingBridge ? new THREE.Color(isTether ? '#5ce8ff' : isSaturnRing ? '#ffae19' : isGlassIce ? '#00d8ff' : biome.bridgeColor) : new THREE.Color(0x000000),
        emissiveIntensity: isTether ? 0.95 : isSaturnRing ? 0.36 : isGlowingBridge ? 0.45 : 0.0,
        roughness: isWood ? 0.78 : 0.18,
        metalness: isWood ? 0.04 : 0.42,
        transparent: isGlassIce,
        opacity: isGlassIce ? 0.62 : 1.0,
      });
      const bridgeMesh = new THREE.Mesh(mergeColoredGeometries(bridgeParts), bridgeMat);
      bridgeMesh.castShadow = false;
      bridgeMesh.receiveShadow = true;
      this.courseGroup.add(bridgeMesh);
    }

    // 2) Spherically-curved Pond / Lake / Lava Caldera hugging planet sphere cleanly
    if (course.pond) {
      const pSamp = sampleCourse(course, course.pond.center);
      const pondRadius = course.pond.radius * 1.65;
      const pondOffset = course.pond.sideOffset * 1.65;
      const pondCenterDir = pSamp.U.clone().multiplyScalar(PLANET_R).addScaledVector(pSamp.B, pondOffset).normalize();
      const angRad = (pondRadius * 0.92) / PLANET_R;
      const pondBaseH = evaluateBaseProfile(course, course.pond.center);
      const pondGeo = new THREE.SphereGeometry(PLANET_R + pondBaseH - 0.14, 20, 12, 0, TWO_PI, 0, angRad);
      const isLavaPond = biome.id === 'io' || biome.id === 'venus';
      const pondMat = new THREE.MeshPhysicalMaterial({
        map: this.tex.waterAlbedo,
        bumpMap: this.tex.waterBump,
        bumpScale: 0.08,
        color: biome.pondColor,
        emissive: isLavaPond ? new THREE.Color('#ff5500') : new THREE.Color(0x000000),
        emissiveIntensity: isLavaPond ? 0.55 : 0.0,
        roughness: 0.10,
        metalness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.4,
      });
      this.pondMat = pondMat;

      const pondMesh = new THREE.Mesh(pondGeo, pondMat);
      pondMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pondCenterDir);
      pondMesh.receiveShadow = true;
      this.courseGroup.add(pondMesh);

      if (course.pond.hasDuckFish) {
        const duckGeo = mergeColoredGeometries([
          paintGeometry(new THREE.SphereGeometry(0.36, 10, 8), '#ffd524'),
          paintGeometry(new THREE.SphereGeometry(0.24, 10, 8).translate(0.22, 0.28, 0), '#ffd524'),
          paintGeometry(new THREE.ConeGeometry(0.10, 0.22, 6).rotateZ(-Math.PI / 2).translate(0.45, 0.25, 0), '#ff7b1c'),
        ]);
        this.duckMesh = new THREE.Mesh(duckGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }));
        this.duckBaseSamp = sampleCourse(course, course.pond.center - 0.04);
        this.duckSide = pondOffset + 1.0;
        this.courseGroup.add(this.duckMesh);

        const fishGeo = mergeColoredGeometries([
          paintGeometry(new THREE.SphereGeometry(0.22, 10, 8).scale(1.6, 0.85, 0.55), '#ff6f3c'),
          paintGeometry(new THREE.ConeGeometry(0.16, 0.24, 5).rotateZ(Math.PI / 2).translate(-0.34, 0, 0), '#ffb703'),
        ]);
        this.fishMesh = new THREE.Mesh(fishGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 }));
        this.fishBaseSamp = sampleCourse(course, course.pond.center + 0.06);
        this.fishSide = pondOffset + 0.3;
        this.courseGroup.add(this.fishMesh);
      }
    }

    // 3) Interactive Splash Zone curved along the exact spline ribbon
    if (course.splashZone) {
      const sz = course.splashZone;
      const spSegs = 18;
      const spHalfW = 2.42;
      const spVerts = [];
      const spNorms = [];
      const spUvs = [];
      const spRings = [];
      for (let i = 0; i <= spSegs; i++) {
        const t = i / spSegs;
        const a = sz.start + (sz.end - sz.start) * t;
        const s = sampleCourse(course, a);
        const edgeFade = Math.sin(t * Math.PI);
        const w = spHalfW * (0.55 + 0.45 * Math.pow(edgeFade, 0.4));
        const r = PLANET_R + s.elev + 0.035;
        const c = s.U.clone().multiplyScalar(r);
        spRings.push({
          l: c.clone().addScaledVector(s.B_banked, -w),
          r: c.clone().addScaledVector(s.B_banked, w),
          n: s.U_banked,
          v: t,
        });
      }
      for (let i = 0; i < spSegs; i++) {
        const r0 = spRings[i], r1 = spRings[i + 1];
        const pushV = (p, n, u, v) => {
          spVerts.push(p.x, p.y, p.z);
          spNorms.push(n.x, n.y, n.z);
          spUvs.push(u, v);
        };
        pushV(r0.l, r0.n, 0, r0.v);
        pushV(r0.r, r0.n, 1, r0.v);
        pushV(r1.r, r1.n, 1, r1.v);
        pushV(r0.l, r0.n, 0, r0.v);
        pushV(r1.r, r1.n, 1, r1.v);
        pushV(r1.l, r1.n, 0, r1.v);
      }
      const splashGeo = new THREE.BufferGeometry();
      splashGeo.setAttribute('position', new THREE.Float32BufferAttribute(spVerts, 3));
      splashGeo.setAttribute('normal', new THREE.Float32BufferAttribute(spNorms, 3));
      splashGeo.setAttribute('uv', new THREE.Float32BufferAttribute(spUvs, 2));

      if (sz.type === 'mud') {
        this.splashMat = new THREE.MeshPhysicalMaterial({
          map: this.tex.mudAlbedo,
          bumpMap: this.tex.mudBump,
          bumpScale: 0.14,
          color: 0x6b4024,
          roughness: 0.16,
          clearcoat: 0.9,
          clearcoatRoughness: 0.14,
        });
      } else if (sz.type === 'water' || sz.type === 'ice') {
        this.splashMat = new THREE.MeshPhysicalMaterial({
          map: this.tex.waterAlbedo,
          bumpMap: this.tex.waterBump,
          bumpScale: 0.08,
          color: sz.type === 'ice' ? 0x99ecff : 0x16e0da,
          roughness: 0.08,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.92,
        });
      } else if (sz.type === 'methane') {
        this.splashMat = new THREE.MeshPhysicalMaterial({
          map: this.tex.waterAlbedo,
          bumpMap: this.tex.waterBump,
          bumpScale: 0.08,
          color: 0xf59f00,
          roughness: 0.12,
          clearcoat: 1.0,
        });
      } else if (sz.type === 'lava' || sz.type === 'geyser') {
        this.splashMat = new THREE.MeshStandardMaterial({
          map: this.tex.waterAlbedo,
          color: sz.type === 'lava' ? 0xff5e1a : 0xffb703,
          emissive: 0xff5200,
          emissiveIntensity: 0.65,
          roughness: 0.18,
        });
        const midA = (sz.start + sz.end) * 0.5;
        for (let g = 0; g < 2; g++) {
          const ringGeo = new THREE.TorusGeometry(0.42 + g * 0.15, 0.08, 8, 16);
          ringGeo.rotateX(Math.PI / 2);
          const ring = new THREE.Mesh(
            ringGeo,
            new THREE.MeshBasicMaterial({ color: 0xffd43b, transparent: true, opacity: 0.78 })
          );
          const gs = sampleCourse(course, midA + (g === 0 ? -0.04 : 0.04));
          ring.userData = { samp: gs, side: g === 0 ? 1.55 : -1.55, phase: g * 1.7 };
          this.courseGroup.add(ring);
          this.geyserRings.push(ring);
        }
      } else {
        this.splashMat = new THREE.MeshStandardMaterial({
          color: sz.type === 'dust' ? 0xd97542 : 0xa66eff,
          emissive: sz.type === 'dust' ? 0x000000 : 0x7c3aed,
          emissiveIntensity: sz.type === 'dust' ? 0 : 0.35,
          roughness: 0.72,
        });
      }
      const splashMesh = new THREE.Mesh(splashGeo, this.splashMat);
      splashMesh.receiveShadow = true;
      this.courseGroup.add(splashMesh);
    }
  }

  _buildMechanicMarkers(biome, course) {
    // 1) Glowing Speed-Zone Turbo Chevrons + Spring Bounce Pads (merged into 1 draw call!)
    const markerParts = [];
    if (course.speedZones && course.speedZones.length) {
      for (const z of course.speedZones) {
        const spanDeg = (z.end - z.start) / DEG;
        const count = Math.max(3, Math.min(8, Math.floor(spanDeg / 9)));
        const col = z.kind === 'solarWind' || z.kind === 'heatRush' ? '#ffe047'
          : z.kind === 'supersonicWind' || z.kind === 'iceGlide' || z.kind === 'nitrogenGlide' ? '#73e8ff'
          : z.kind === 'magneticPulse' ? '#3ef59e'
          : z.kind === 'warpSlingshot' ? '#ff9e2c'
          : '#a6f4ff';
        for (let k = 0; k < count; k++) {
          const t = (k + 0.5) / count;
          const a = z.start + (z.end - z.start) * t;
          const s = sampleCourse(course, a);
          const m = makeSplineMatrix(s, 0.055, 0);
          const bL = new THREE.BoxGeometry(0.42, 0.05, 1.15).rotateY(0.5).translate(0, 0, -0.5);
          const bR = new THREE.BoxGeometry(0.42, 0.05, 1.15).rotateY(-0.5).translate(0, 0, 0.5);
          bL.applyMatrix4(m);
          bR.applyMatrix4(m);
          markerParts.push(paintGeometry(bL, col), paintGeometry(bR, col));
        }
      }
    }

    if (course.springPads && course.springPads.length) {
      for (const pad of course.springPads) {
        const s = sampleCourse(course, pad.angle);
        const m = makeSplineMatrix(s, 0.08, 0);
        const col = pad.kind === 'magmaPlume' ? '#ff5900' : pad.kind === 'saltSpring' ? '#e0fbff' : '#ffd43b';
        const disc = new THREE.CylinderGeometry(1.45, 1.65, 0.16, 12);
        disc.applyMatrix4(m);
        markerParts.push(paintGeometry(disc, col));
        const ring = new THREE.TorusGeometry(1.55, 0.14, 6, 14).rotateX(Math.PI / 2).translate(0, 0.12, 0);
        ring.applyMatrix4(m);
        markerParts.push(paintGeometry(ring, '#ffffff'));
      }
    }

    if (markerParts.length) {
      this.speedStripMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        emissive: new THREE.Color(biome.portalColor),
        emissiveIntensity: 0.95,
        roughness: 0.2,
      });
      this.courseGroup.add(new THREE.Mesh(mergeColoredGeometries(markerParts), this.speedStripMat));
    }

    // 2) Rising Translucent Updraft Rings (Sun thermals, Venus steam, Jupiter cyclone, Europa geysers, Comet jets, Nebula lift)
    if (course.updrafts && course.updrafts.length) {
      for (let ui = 0; ui < course.updrafts.length; ui++) {
        const u = course.updrafts[ui];
        const midA = (u.start + u.end) * 0.5;
        const s = sampleCourse(course, midA);
        const colHex = u.kind === 'cryoGeyser' || u.kind === 'cometJet' ? 0x99f0ff
          : u.kind === 'nebulaLift' ? 0xf472b6
          : u.kind === 'cycloneVortex' ? 0xff6b35
          : 0xffd43b;
        const ringGeo = new THREE.TorusGeometry(1.7, 0.11, 6, 18);
        ringGeo.rotateX(Math.PI / 2);
        const mesh = new THREE.Mesh(
          ringGeo,
          new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.65 })
        );
        mesh.userData = { samp: s, phase: ui * 1.4 };
        this.courseGroup.add(mesh);
        this.updraftRings.push(mesh);
      }
    }
  }

  _buildDestructibleProps(biome, course) {
    if (!course.props || !course.props.angles.length) return;
    const type = course.props.type;
    let geo;
    if (type === 'cone') {
      geo = mergeColoredGeometries([
        paintGeometry(new THREE.BoxGeometry(0.44, 0.08, 0.44).translate(0, 0.04, 0), '#ff6d1f'),
        paintGeometry(new THREE.ConeGeometry(0.18, 0.54, 10).translate(0, 0.31, 0), '#ff6d1f'),
        paintGeometry(new THREE.CylinderGeometry(0.10, 0.13, 0.14, 10).translate(0, 0.35, 0), '#ffffff'),
      ]);
    } else if (type === 'crate' || type === 'lunarCrate') {
      const bodyCol = type === 'lunarCrate' ? '#b86bff' : '#d49456';
      const trimCol = type === 'lunarCrate' ? '#4de8ff' : '#7d4c23';
      geo = mergeColoredGeometries([
        paintGeometry(new THREE.BoxGeometry(0.56, 0.56, 0.56).translate(0, 0.28, 0), bodyCol),
        paintGeometry(new THREE.BoxGeometry(0.60, 0.10, 0.60).translate(0, 0.08, 0), trimCol),
        paintGeometry(new THREE.BoxGeometry(0.60, 0.10, 0.60).translate(0, 0.48, 0), trimCol),
      ]);
    } else if (type === 'snowman') {
      geo = mergeColoredGeometries([
        paintGeometry(new THREE.SphereGeometry(0.28, 10, 8).translate(0, 0.26, 0), '#ffffff'),
        paintGeometry(new THREE.SphereGeometry(0.20, 10, 8).translate(0, 0.62, 0), '#ffffff'),
        paintGeometry(new THREE.SphereGeometry(0.14, 10, 8).translate(0, 0.88, 0), '#ffffff'),
        paintGeometry(new THREE.ConeGeometry(0.05, 0.18, 6).rotateZ(-Math.PI / 2).translate(0.18, 0.88, 0), '#ff7b1c'),
        paintGeometry(new THREE.CylinderGeometry(0.12, 0.12, 0.18, 8).translate(0, 1.05, 0), '#262c36'),
      ]);
    } else if (type === 'crystalShard') {
      geo = mergeColoredGeometries([
        paintGeometry(new THREE.OctahedronGeometry(0.32, 0).scale(0.75, 1.45, 0.75).translate(0, 0.42, 0), biome.crystalColor),
      ]);
    } else {
      // Glowing plasma orb
      geo = mergeColoredGeometries([
        paintGeometry(new THREE.IcosahedronGeometry(0.32, 1).translate(0, 0.38, 0), biome.portalColor),
      ]);
    }

    this.propType = type;
    this.propInstanced = new THREE.InstancedMesh(
      geo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.35,
        emissive: (type === 'plasmaOrb' || type === 'crystalShard') ? new THREE.Color(biome.crystalColor) : new THREE.Color(0x000000),
        emissiveIntensity: (type === 'plasmaOrb' || type === 'crystalShard') ? 0.38 : 0.0,
      }),
      course.props.angles.length
    );
    this.props = course.props.angles.map((ang, idx) => ({
      angle: ang,
      samp: sampleCourse(course, ang),
      z: idx % 2 === 0 ? 0.58 : -0.58,
      hit: false,
      flyT: 0,
      dirZ: idx % 2 === 0 ? 1 : -1,
      lastVis: 1,
      lastWorldPos: new THREE.Vector3(),
    }));
    this._syncProps();
    this.courseGroup.add(this.propInstanced);
  }

  _syncProps(cameraPos = null, riderCenter = null, planetQuat = null, planetPos = null) {
    if (!this.propInstanced) return;
    const tmpW = new THREE.Vector3();
    for (let i = 0; i < this.props.length; i++) {
      const c = this.props[i];
      const t = c.flyT;
      const zOff = c.z + c.dirZ * t * 3.5;
      const hOff = Math.sin(Math.min(1, t) * Math.PI) * 2.3;
      const spin = t * 8.5 * c.dirZ;
      const baseScale = c.hit && this.propType === 'snowman' ? Math.max(0.01, 1 - t * 0.85) : 1;

      let vis = 1.0;
      if (cameraPos && riderCenter && planetQuat) {
        tmpW.copy(c.samp.U).multiplyScalar(PLANET_R + c.samp.elev + hOff + 0.45)
          .addScaledVector(c.samp.B_banked, zOff)
          .applyQuaternion(planetQuat);
        if (planetPos) tmpW.add(planetPos);
        c.lastWorldPos.copy(tmpW);
        vis = computeSightlineVisibility(tmpW, cameraPos, riderCenter, 0.85, true);
      }
      c.lastVis = vis;

      const scale = baseScale * vis;
      const m = makeSplineMatrix(
        c.samp, hOff, zOff, scale, scale, scale,
        new THREE.Euler(spin, spin * 0.6, spin * 0.4)
      );
      this.propInstanced.setMatrixAt(i, m);
    }
    this.propInstanced.instanceMatrix.needsUpdate = true;
  }

  resetProps() {
    for (const c of this.props) {
      c.hit = false;
      c.flyT = 0;
    }
    this._syncProps();
  }

  checkPropHits(vehicleAngle, jumpHeight) {
    if (jumpHeight > 0.85 || !this.props.length) return null;
    const a = wrapAngle(vehicleAngle);
    for (const c of this.props) {
      if (!c.hit && Math.abs(a - c.angle) < 2.4 * DEG) {
        c.hit = true;
        const worldPos = c.samp.pos.clone().applyMatrix4(this.planetGroup.matrixWorld);
        return { hit: true, propType: this.propType, worldPos };
      }
    }
    return null;
  }

  _buildSetPiece(biome, course) {
    const sp = course.setPiece;
    if (!sp) return;
    const rng = mulberry32(7711 + this.biomeIndex * 31);
    const parts = [];
    const emissiveParts = [];

    // Helper to add a sightline-faded overhead arch spanning the track
    const addOverheadArch = (ang, radius, tube, colorHex, emissiveHex = null, emissiveInt = 0.65, flat = false) => {
      const s = sampleCourse(course, ang);
      const m = makeSplineMatrix(s, -0.25, 0);
      const arch = new THREE.TorusGeometry(radius, tube, 7, 18, Math.PI);
      arch.rotateY(Math.PI / 2);
      arch.applyMatrix4(m);
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: emissiveHex ? new THREE.Color(emissiveHex) : new THREE.Color(0x000000),
        emissiveIntensity: emissiveHex ? emissiveInt : 0.0,
        roughness: flat ? 0.84 : 0.24,
        flatShading: flat,
        transparent: true,
        opacity: 1.0,
      });
      const mesh = new THREE.Mesh(arch, mat);
      this.courseGroup.add(mesh);
      this.overheadArches.push({
        obj: mesh,
        mats: [mat],
        localPos: s.U.clone().multiplyScalar(PLANET_R + s.elev + radius * 0.48),
        radius: Math.max(4.6, radius * 0.92),
        lastVis: 1,
        lastWorldPos: new THREE.Vector3(),
      });
    };

    // Helper for Apollo / Huygens style gold-foil lander
    const addLander = (ang, sideOffset, flagCol = '#38bdf8') => {
      const s = sampleCourse(course, ang);
      const baseE = evaluateBaseProfile(course, ang);
      const m = makeSplineMatrix(s, baseE - s.elev - 0.14, sideOffset);
      const pod = new THREE.CylinderGeometry(1.05, 1.15, 0.82, 8).translate(0, 1.12, 0);
      pod.applyMatrix4(m);
      parts.push(paintGeometry(pod, '#f59e0b'));
      const cabin = new THREE.CylinderGeometry(0.62, 0.78, 0.92, 8).translate(0, 1.98, 0);
      cabin.applyMatrix4(m);
      parts.push(paintGeometry(cabin, '#f4f6fa'));
      const windowVisor = new THREE.BoxGeometry(0.32, 0.24, 0.52).translate(0.62, 2.02, 0);
      windowVisor.applyMatrix4(m);
      parts.push(paintGeometry(windowVisor, '#1e3a8a'));
      const dish = new THREE.ConeGeometry(0.45, 0.22, 10).rotateZ(-0.6).translate(-0.35, 2.70, 0.25);
      dish.applyMatrix4(m);
      parts.push(paintGeometry(dish, '#e2e8f0'));
      for (let i = 0; i < 4; i++) {
        const la = (i / 4) * TWO_PI + Math.PI / 4;
        const leg = new THREE.CylinderGeometry(0.06, 0.08, 1.35, 6);
        leg.rotateZ(0.45);
        leg.rotateY(la);
        leg.translate(Math.cos(la) * 0.92, 0.55, Math.sin(la) * 0.92);
        leg.applyMatrix4(m);
        parts.push(paintGeometry(leg, '#cbd5e1'));
        const pad = new THREE.CylinderGeometry(0.26, 0.30, 0.08, 8).translate(Math.cos(la) * 1.28, 0.04, Math.sin(la) * 1.28);
        pad.applyMatrix4(m);
        parts.push(paintGeometry(pad, '#f59e0b'));
      }
      const fPole = new THREE.CylinderGeometry(0.04, 0.04, 2.0, 6).translate(1.8, 1.0, -0.6);
      fPole.applyMatrix4(m);
      parts.push(paintGeometry(fPole, '#e2e8f0'));
      const fBanner = new THREE.BoxGeometry(0.95, 0.55, 0.05).translate(2.28, 1.72, -0.6);
      fBanner.applyMatrix4(m);
      emissiveParts.push(paintGeometry(fBanner, flagCol));
    };

    if (sp.type === 'campsite') {
      const addTent = (ang, zSide) => {
        const s = sampleCourse(course, ang);
        const m = makeSplineMatrix(s, 0.0, zSide);
        const tentBody = new THREE.CylinderGeometry(0.95, 0.95, 1.9, 3);
        tentBody.rotateZ(Math.PI / 2);
        tentBody.rotateX(Math.PI / 6);
        tentBody.translate(0, 0.55, 0);
        tentBody.applyMatrix4(m);
        parts.push(paintGeometry(tentBody, '#e86f38', 0.04, rng));

        const door = new THREE.BoxGeometry(0.15, 0.72, 0.72);
        door.translate(0.92, 0.36, 0);
        door.applyMatrix4(m);
        parts.push(paintGeometry(door, '#2e3848'));
      };
      addTent(156 * DEG, 5.2);
      addTent(174 * DEG, -5.2);

      for (let fi = 0; fi < 14; fi++) {
        const fa = (10 + fi * 9) * DEG;
        if (course.bridge && fa >= course.bridge.start - 6 * DEG && fa <= course.bridge.end + 6 * DEG) continue;
        const fs = sampleCourse(course, fa);
        const baseE = evaluateBaseProfile(course, fa);
        if (fs.elev - baseE > 0.25) continue;
        const side = fi % 2 === 0 ? 4.6 : -4.6;
        const fm2 = makeSplineMatrix(fs, baseE - fs.elev - 0.14, side);
        const postA = new THREE.BoxGeometry(0.18, 1.05, 0.18).translate(-0.75, 0.52, 0);
        const postB = new THREE.BoxGeometry(0.18, 1.05, 0.18).translate(0.75, 0.52, 0);
        const railTop = new THREE.BoxGeometry(1.85, 0.12, 0.10).translate(0, 0.82, 0);
        const railMid = new THREE.BoxGeometry(1.85, 0.12, 0.10).translate(0, 0.45, 0);
        for (const p of [postA, postB, railTop, railMid]) {
          p.applyMatrix4(fm2);
          parts.push(paintGeometry(p, '#a66b3c', 0.04, rng));
        }
      }

      const fireAng = 165 * DEG;
      const fireS = sampleCourse(course, fireAng);
      const fireZ = 4.8;
      const fm = makeSplineMatrix(fireS, 0.0, fireZ);
      for (let i = 0; i < 8; i++) {
        const sa = (i / 8) * TWO_PI;
        const stone = new THREE.DodecahedronGeometry(0.16, 0);
        stone.translate(Math.cos(sa) * 0.52, 0.10, Math.sin(sa) * 0.52);
        stone.applyMatrix4(fm);
        parts.push(paintGeometry(stone, '#7d8594', 0.08, rng));
      }
      const log = new THREE.CylinderGeometry(0.16, 0.16, 1.3, 7);
      log.rotateZ(Math.PI / 2);
      log.translate(0, 0.14, 1.15);
      log.applyMatrix4(fm);
      parts.push(paintGeometry(log, '#7d4c29'));

      const flameGeo = mergeColoredGeometries([
        paintGeometry(new THREE.ConeGeometry(0.28, 0.75, 6).translate(0, 0.35, 0), '#ff6a1a'),
        paintGeometry(new THREE.ConeGeometry(0.16, 0.48, 5).translate(0.05, 0.28, 0.04), '#ffd438'),
      ]);
      this.campfireFlame = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({ vertexColors: true }));
      const fPos = fireS.U.clone().multiplyScalar(PLANET_R + fireS.elev + 0.05).addScaledVector(fireS.B, fireZ);
      this.campfireFlame.position.copy(fPos);
      this.campfireFlame.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), fireS.U);
      this.courseGroup.add(this.campfireFlame);

      this.campfireLight = new THREE.PointLight(0xff7b29, 0.6, 8.5);
      this.campfireLight.position.copy(fireS.U.clone().multiplyScalar(PLANET_R + fireS.elev + 0.85).addScaledVector(fireS.B, fireZ));
      this.courseGroup.add(this.campfireLight);
      this.campfireAnchor = { localPos: fPos.clone(), up: fireS.U.clone() };
    } else if (sp.type === 'solarProminences') {
      // Huge leaping solar-flare plasma arches + fiery flaming prominence plumes & magnetic support loops dipping down into the blazing star!
      for (const ang of sp.archAngles) {
        addOverheadArch(ang, 6.4, 0.52, 0xffae19, '#ff6a00', 0.85, false);
      }
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * TWO_PI;
        const s = sampleCourse(course, a);
        const hDrop = (PLANET_R + s.elev) - 23.4 + 0.8;
        for (const side of [-2.4, 2.4]) {
          const m = makeSplineMatrix(s, -hDrop * 0.5, side);
          const col = new THREE.CylinderGeometry(0.28, 0.58, hDrop, 6);
          col.applyMatrix4(m);
          emissiveParts.push(paintGeometry(col, i % 2 === 0 ? '#ff7b00' : '#ffe047'));
        }
        // Flaming solar plasma jets leaping beside the suspended prominence track!
        const fSide = i % 2 === 0 ? 5.6 : -5.6;
        const fm = makeSplineMatrix(s, -1.8, fSide, 1, 1, 1, new THREE.Euler(fSide > 0 ? 0.25 : -0.25, 0, 0));
        const flare = new THREE.ConeGeometry(1.4, 5.2 + (i % 3) * 1.4, 7).translate(0, 2.6, 0);
        flare.applyMatrix4(fm);
        emissiveParts.push(paintGeometry(flare, i % 2 === 0 ? '#ff5e00' : '#ffae19'));
      }
    } else if (sp.type === 'lobateScarps') {
      // Mercury metallic speed gates + dramatic terraced iron Lobate Scarp cliff outcrops!
      for (const ang of sp.gateAngles) {
        addOverheadArch(ang, 4.9, 0.28, 0xffe066, '#ffae42', 0.75, false);
      }
      for (let i = 0; i < 18; i++) {
        const a = (18 + i * 18) * DEG;
        const s = sampleCourse(course, a);
        const side = i % 2 === 0 ? 5.6 : -5.6;
        const m = makeSplineMatrix(s, -0.4, side);
        const slab = new THREE.BoxGeometry(4.2, 2.6 + (i % 3) * 0.9, 2.8);
        slab.translate(0, 1.1, 0);
        slab.applyMatrix4(m);
        parts.push(paintGeometry(slab, i % 2 === 0 ? '#787069' : '#9c9288', 0.06, rng));
      }
    } else if (sp.type === 'venusCalderas') {
      // Towering dark basalt shield volcano cones + glowing molten calderas + rising acid-yellow-green sulfuric mist plumes!
      for (let idx = 0; idx < sp.angles.length; idx++) {
        const s = sampleCourse(course, sp.angles[idx]);
        for (const side of [5.2, -5.2]) {
          const m = makeSplineMatrix(s, -0.45, side);
          const cone = new THREE.CylinderGeometry(0.95, 3.0, 3.8, 9).translate(0, 1.9, 0);
          cone.applyMatrix4(m);
          parts.push(paintGeometry(cone, '#2d1812', 0.06, rng));
          const magma = new THREE.CylinderGeometry(0.85, 0.85, 0.24, 9).translate(0, 3.78, 0);
          magma.applyMatrix4(m);
          emissiveParts.push(paintGeometry(magma, '#ff5900'));
          // Glowing sulfuric acid-green/yellow gas plume rising from caldera!
          const plume = new THREE.ConeGeometry(1.4, 4.8, 8, 1, true).translate(0, 6.0, 0);
          plume.applyMatrix4(m);
          emissiveParts.push(paintGeometry(plume, '#d9f238'));
        }
      }
    } else if (sp.type === 'apolloTycho') {
      // Gold-foil Apollo Lunar Lander + planted explorer flag + dramatic raised terraced Tycho crater rim rocks!
      addLander(sp.landerAngle, 4.6, '#38bdf8');
      for (let i = 0; i < 16; i++) {
        const a = sp.craterStart + (sp.craterEnd - sp.craterStart) * (i / 15);
        const s = sampleCourse(course, a);
        for (const side of [-5.8, 5.8]) {
          const m = makeSplineMatrix(s, 0.2, side, 1, 1, 1, new THREE.Euler(0, i * 0.8, 0));
          const rimRock = new THREE.CylinderGeometry(1.1, 2.1, 2.6 + (i % 3) * 0.7, 6).translate(0, 1.3, 0);
          rimRock.applyMatrix4(m);
          parts.push(paintGeometry(rimRock, i % 2 === 0 ? '#9aa3ba' : '#7b849b', 0.06, rng));
        }
      }
    } else if (sp.type === 'vallesMarineris') {
      // Towering stratified red-ochre Valles Marineris canyon walls + natural stone arches + 6-wheel Rovers + Dust Devils!
      for (const ang of sp.archAngles) {
        addOverheadArch(ang, 5.2, 0.88, 0xb8542e, null, 0, true);
      }
      const wallSegs = 22;
      for (let i = 0; i <= wallSegs; i++) {
        const t = i / wallSegs;
        const a = sp.canyonStart + (sp.canyonEnd - sp.canyonStart) * t;
        const s = sampleCourse(course, a);
        const env = Math.sin(t * Math.PI);
        const hWall = 2.4 + env * 3.6 + (i % 3) * 0.55;
        for (const side of [-5.6, 5.6]) {
          const m = makeSplineMatrix(s, -0.35, side);
          const lower = new THREE.BoxGeometry(3.8, hWall * 0.55, 3.2).translate(0, hWall * 0.27, 0);
          lower.applyMatrix4(m);
          parts.push(paintGeometry(lower, '#9e3e1e', 0.05, rng));
          const upper = new THREE.BoxGeometry(3.2, hWall * 0.45, 2.5).translate(0, hWall * 0.76, side > 0 ? 0.35 : -0.35);
          upper.applyMatrix4(m);
          parts.push(paintGeometry(upper, '#d9703c', 0.05, rng));
        }
      }
      // Cute 6-wheeled Mini Mars Rovers!
      for (let idx = 0; idx < sp.roverAngles.length; idx++) {
        const s = sampleCourse(course, sp.roverAngles[idx]);
        const m = makeSplineMatrix(s, 0.0, idx % 2 === 0 ? 4.2 : -4.2);
        const chassis = new THREE.BoxGeometry(1.1, 0.42, 0.72).translate(0, 0.45, 0);
        chassis.applyMatrix4(m);
        parts.push(paintGeometry(chassis, '#f4f6fa'));
        const solar = new THREE.BoxGeometry(0.95, 0.05, 1.35).translate(-0.08, 0.68, 0);
        solar.applyMatrix4(m);
        parts.push(paintGeometry(solar, '#1e3a8a'));
        const mast = new THREE.CylinderGeometry(0.05, 0.05, 0.65, 6).translate(0.36, 0.92, 0);
        mast.applyMatrix4(m);
        parts.push(paintGeometry(mast, '#cbd5e1'));
        const camHead = new THREE.BoxGeometry(0.24, 0.16, 0.28).translate(0.38, 1.26, 0);
        camHead.applyMatrix4(m);
        parts.push(paintGeometry(camHead, '#f59e0b'));
        for (const wx of [-0.42, 0, 0.42]) {
          for (const wz of [-0.44, 0.44]) {
            const wh = new THREE.CylinderGeometry(0.18, 0.18, 0.14, 7).rotateX(Math.PI / 2).translate(wx, 0.18, wz);
            wh.applyMatrix4(m);
            parts.push(paintGeometry(wh, '#262c36'));
          }
        }
      }
      // Animated Dust Devils
      for (let d = 0; d < sp.devilAngles.length; d++) {
        const ds = sampleCourse(course, sp.devilAngles[d]);
        const cone = new THREE.ConeGeometry(0.95, 3.4, 10, 1, true);
        cone.rotateX(Math.PI);
        cone.translate(0, 1.7, 0);
        const devil = new THREE.Mesh(
          cone,
          new THREE.MeshBasicMaterial({ color: 0xe68b58, transparent: true, opacity: 0.48, side: THREE.DoubleSide })
        );
        devil.userData = { samp: ds, side: d === 0 ? 3.5 : -3.5 };
        this.courseGroup.add(devil);
        this.dustDevils.push(devil);
      }
    } else if (sp.type === 'jupiterStorms') {
      // Giant swirling Great Red Spot mega-cyclone recessed cleanly in the sunken vortex bowl + sculpted smooth 3D storm-cloud banks + open-sky lightning!
      const s = sampleCourse(course, sp.redSpotAngle);
      const discGeo = new THREE.CylinderGeometry(4.8, 4.8, 0.14, 24);
      this.redSpotMesh = new THREE.Mesh(
        discGeo,
        new THREE.MeshStandardMaterial({
          map: this.tex.waterAlbedo,
          color: 0xe6451e,
          emissive: 0xc22b0e,
          emissiveIntensity: 0.55,
          roughness: 0.35,
        })
      );
      const rm = makeSplineMatrix(s, -0.34, 0);
      this.redSpotMesh.position.setFromMatrixPosition(rm);
      this.redSpotMesh.quaternion.setFromRotationMatrix(rm);
      this.courseGroup.add(this.redSpotMesh);

      // Smoothly shaded billowing terracotta/cream/ochre 3D storm-cloud canyon banks (merged into 1 smooth draw call!)
      const stormCols = ['#f5d2a4', '#e08b50', '#c45228', '#ffe4bd'];
      const cloudParts = [];
      for (let i = 0; i < 24; i++) {
        const a = (20 + i * 14) * DEG;
        const cs = sampleCourse(course, a);
        for (const side of [-6.0, 6.0]) {
          const m = makeSplineMatrix(cs, -0.5, side + (rng() - 0.5) * 1.2);
          const puff = new THREE.SphereGeometry(1.75 + rng() * 0.9, 10, 7);
          puff.scale(1.45, 0.9, 1.15);
          puff.translate(0, 1.1 + rng() * 0.9, 0);
          puff.applyMatrix4(m);
          cloudParts.push(paintGeometry(puff, stormCols[(i + (side > 0 ? 0 : 2)) % stormCols.length]));
        }
      }
      const stormCloudMesh = new THREE.Mesh(
        mergeColoredGeometries(cloudParts),
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, flatShading: false })
      );
      stormCloudMesh.receiveShadow = true;
      this.courseGroup.add(stormCloudMesh);

      // Dramatic glowing electric-cyan storm lightning bolts crackling in Jupiter's banded sky!
      for (let li = 0; li < 6; li++) {
        const la = (68 + li * 42) * DEG;
        const ls = sampleCourse(course, la);
        const side = li % 2 === 0 ? 7.8 : -7.8;
        const lm = makeSplineMatrix(ls, 2.5, side);
        const seg1 = new THREE.BoxGeometry(0.24, 3.6, 0.24).rotateZ(0.28).translate(0, 4.6, 0);
        const seg2 = new THREE.BoxGeometry(0.22, 3.2, 0.22).rotateZ(-0.34).translate(0.55, 2.2, 0);
        const seg3 = new THREE.BoxGeometry(0.18, 2.6, 0.18).rotateZ(0.24).translate(0.15, 0.2, 0);
        for (const seg of [seg1, seg2, seg3]) {
          seg.applyMatrix4(lm);
          emissiveParts.push(paintGeometry(seg, '#73f0ff'));
        }
      }

      // Open-sky lightning flash PointLight
      const midS = sampleCourse(course, 215 * DEG);
      this.caveLightningLight = new THREE.PointLight(0x73e8ff, 0, 28);
      this.caveLightningLight.position.copy(midS.U).multiplyScalar(PLANET_R + 7.5);
      this.courseGroup.add(this.caveLightningLight);
    } else if (sp.type === 'saturnRingHighway') {
      // Tumbling translucent turquoise & gold ring-icebergs framing BOTH soaring Ring Highways!
      for (const [segS, segE] of [[sp.start, sp.end], [sp.secondStart, sp.secondEnd]]) {
        for (let i = 0; i < 14; i++) {
          const a = segS + (segE - segS) * (i / 13);
          const s = sampleCourse(course, a);
          const side = i % 2 === 0 ? 5.2 : -5.2;
          const m = makeSplineMatrix(s, 0.35 + (i % 3) * 0.7, side, 1.35, 1.15, 1.35, new THREE.Euler(i, i * 0.7, 0.4));
          const berg = i % 3 === 0 ? new THREE.DodecahedronGeometry(0.95, 0) : new THREE.OctahedronGeometry(0.82, 0);
          berg.applyMatrix4(m);
          emissiveParts.push(paintGeometry(berg, i % 2 === 0 ? '#7ceeff' : '#ffe5a3'));
        }
      }
      // Sleek crystalline support struts beneath non-highway spans
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TWO_PI;
        if (a >= sp.start && a <= sp.end) continue;
        const s = sampleCourse(course, a);
        const hDrop = (PLANET_R + s.elev) - (biome.coreRadius || 22.8) + 0.5;
        const m = makeSplineMatrix(s, -hDrop * 0.5, 0);
        const strut = new THREE.CylinderGeometry(0.18, 0.35, hDrop, 6);
        strut.applyMatrix4(m);
        emissiveParts.push(paintGeometry(strut, '#ffe5a3'));
      }
    } else if (sp.type === 'uranusHalfPipe') {
      // Continuous smooth curved frost-cyan bobsled half-pipe curb ribbons + glowing crystal slalom beacons!
      const segs = 72;
      const curbVerts = [];
      const curbCols = [];
      const cLow = new THREE.Color('#66d8e8');
      const cHi = new THREE.Color('#e6fdff');
      const pushCurbQuad = (p00, p01, p10, p11, c0, c1) => {
        curbVerts.push(p00.x, p00.y, p00.z, p01.x, p01.y, p01.z, p11.x, p11.y, p11.z);
        curbCols.push(c0.r, c0.g, c0.b, c1.r, c1.g, c1.b, c1.r, c1.g, c1.b);
        curbVerts.push(p00.x, p00.y, p00.z, p11.x, p11.y, p11.z, p10.x, p10.y, p10.z);
        curbCols.push(c0.r, c0.g, c0.b, c1.r, c1.g, c1.b, c0.r, c0.g, c0.b);
      };
      for (const side of [-1, 1]) {
        const ring = [];
        for (let i = 0; i <= segs; i++) {
          const a = sp.start + (sp.end - sp.start) * (i / segs);
          const s = sampleCourse(course, a);
          const baseP = s.U.clone().multiplyScalar(PLANET_R + s.elev - 0.25).addScaledVector(s.B_banked, side * 2.85);
          const topP = s.U.clone().multiplyScalar(PLANET_R + s.elev + 1.15).addScaledVector(s.B_banked, side * 3.75);
          ring.push({ baseP, topP });
          if (i % 5 === 0) {
            const bm = makeSplineMatrix(s, 1.35, side * 3.8);
            const beacon = new THREE.OctahedronGeometry(0.32, 0);
            beacon.applyMatrix4(bm);
            emissiveParts.push(paintGeometry(beacon, '#66f7ff'));
          }
        }
        for (let i = 0; i < segs; i++) {
          pushCurbQuad(ring[i].baseP, ring[i].topP, ring[i + 1].baseP, ring[i + 1].topP, cLow, cHi);
        }
      }
      const curbGeo = new THREE.BufferGeometry();
      curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbVerts, 3));
      curbGeo.setAttribute('color', new THREE.Float32BufferAttribute(curbCols, 3));
      curbGeo.computeVertexNormals();
      const curbMesh = new THREE.Mesh(
        curbGeo,
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.15, side: THREE.DoubleSide })
      );
      this.courseGroup.add(curbMesh);
    } else if (sp.type === 'neptuneWaves') {
      // Glowing Supersonic Slipstream Ring Gates + sleek sculpted curling ocean wave fins + 3D diagonal sparkling Diamond Rain streaks!
      for (const ang of sp.gateAngles) {
        addOverheadArch(ang, 4.9, 0.28, 0x73e8ff, '#38bdf8', 0.85, false);
      }
      for (let i = 0; i < 24; i++) {
        const a = (14 + i * 14) * DEG;
        const s = sampleCourse(course, a);
        const side = i % 2 === 0 ? 5.0 : -5.0;
        const m = makeSplineMatrix(s, -1.2, side, 1, 1, 1, new THREE.Euler(side > 0 ? -0.35 : 0.35, 0, 0));
        // Sweeping smooth scalloped ocean wave crest (deeply anchored so zero floating!)
        const swell = new THREE.SphereGeometry(2.2, 8, 6);
        swell.scale(1.8, 1.15, 0.72);
        swell.translate(0, 1.4, 0);
        swell.applyMatrix4(m);
        parts.push(paintGeometry(swell, '#1b56cf', 0.04, rng));
        const crest = new THREE.SphereGeometry(0.95, 7, 5);
        crest.scale(1.9, 0.45, 0.55);
        crest.translate(0.15, 3.2, side > 0 ? -0.45 : 0.45);
        crest.applyMatrix4(m);
        emissiveParts.push(paintGeometry(crest, '#b8f4ff'));
      }
      // Diagonal sparkling Diamond Rain streaks in forward sky (clearly visible off-track!)
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * TWO_PI;
        const s = sampleCourse(course, a);
        const side = (i % 2 === 0 ? 1 : -1) * (5.5 + (i % 4) * 2.2);
        const m = makeSplineMatrix(s, 2.8 + (i % 4) * 1.6, side, 1, 1, 1, new THREE.Euler(0, 0, 0.55));
        const streak = new THREE.OctahedronGeometry(0.22, 0).scale(0.55, 3.8, 0.55);
        streak.applyMatrix4(m);
        emissiveParts.push(paintGeometry(streak, i % 2 === 0 ? '#ffffff' : '#99f0ff'));
      }
    } else if (sp.type === 'ioMagmaCaldera') {
      // Glowing molten orange magma pools tucked cleanly into Io's surface + active volcanic cones!
      for (let idx = 0; idx < sp.volcanoAngles.length; idx++) {
        const s = sampleCourse(course, sp.volcanoAngles[idx]);
        const side = idx % 2 === 0 ? 4.8 : -4.8;
        const m = makeSplineMatrix(s, -0.55, side);
        const cone = new THREE.CylinderGeometry(0.75, 2.5, 3.4, 9).translate(0, 1.7, 0);
        cone.applyMatrix4(m);
        parts.push(paintGeometry(cone, '#6b2810', 0.07, rng));
        const magma = new THREE.CylinderGeometry(0.66, 0.66, 0.22, 9).translate(0, 3.38, 0);
        magma.applyMatrix4(m);
        emissiveParts.push(paintGeometry(magma, '#ff5900'));
      }
      for (const ang of sp.lakeAngles) {
        const s = sampleCourse(course, ang);
        for (const side of [-3.6, 3.6]) {
          const m = makeSplineMatrix(s, -0.72, side);
          const pool = new THREE.CylinderGeometry(2.0, 2.2, 0.25, 12);
          pool.applyMatrix4(m);
          emissiveParts.push(paintGeometry(pool, '#ff6200'));
        }
      }
    } else if (sp.type === 'europaOceanCracks') {
      // Huge spherically-curved bioluminescent electric-cyan subsurface ocean right under Europa's glass-ice bridge + bold crimson linea ridges + tall cryo-geysers!
      const os = sampleCourse(course, sp.oceanCenter);
      const baseE = evaluateBaseProfile(course, sp.oceanCenter);
      const oceanGeo = new THREE.SphereGeometry(PLANET_R + baseE - 0.22, 24, 14, 0, TWO_PI, 0, 0.34);
      const oceanMesh = new THREE.Mesh(
        oceanGeo,
        new THREE.MeshBasicMaterial({ color: 0x00dcff })
      );
      oceanMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), os.U);
      this.courseGroup.add(oceanMesh);

      for (let idx = 0; idx < sp.geyserAngles.length; idx++) {
        const s = sampleCourse(course, sp.geyserAngles[idx]);
        const m = makeSplineMatrix(s, -0.25, idx % 2 === 0 ? 3.8 : -3.8);
        const vent = new THREE.CylinderGeometry(0.48, 1.05, 1.0, 8).translate(0, 0.5, 0);
        vent.applyMatrix4(m);
        parts.push(paintGeometry(vent, '#66d9ff'));
        const jet = new THREE.ConeGeometry(0.75, 5.4, 9, 1, true).translate(0, 3.2, 0);
        jet.applyMatrix4(m);
        emissiveParts.push(paintGeometry(jet, '#99f7ff'));
      }
      // Bold rust-crimson linea fracture ridges deeply tucked beside the track
      for (let i = 0; i < 16; i++) {
        const a = (15 + i * 20) * DEG;
        if (course.cave && a >= course.cave.start - 6 * DEG && a <= course.cave.end + 6 * DEG) continue;
        const s = sampleCourse(course, a);
        const m = makeSplineMatrix(s, -0.45, i % 2 === 0 ? 4.4 : -4.4, 1, 1, 1, new THREE.Euler(0, 0.4, 0));
        const ridge = new THREE.BoxGeometry(4.4, 1.05, 0.82).translate(0, 0.5, 0);
        ridge.applyMatrix4(m);
        parts.push(paintGeometry(ridge, '#8c2d23', 0.05, rng));
      }
    } else if (sp.type === 'ganymedeGrooves') {
      // Parallel grooved tectonic ridges deeply rooted into Ganymede's crust + glowing emerald-cyan magnetic resonance pylons!
      for (let i = 0; i < 20; i++) {
        const a = (14 + i * 16) * DEG;
        const s = sampleCourse(course, a);
        for (const side of [-4.6, 4.6]) {
          const m = makeSplineMatrix(s, -0.82, side);
          const ridge = new THREE.BoxGeometry(4.0, 1.75 + (i % 2) * 0.55, 1.25).translate(0, 0.85, 0);
          ridge.applyMatrix4(m);
          parts.push(paintGeometry(ridge, i % 2 === 0 ? '#cfc9be' : '#635d54', 0.04, rng));
        }
      }
      for (const ang of sp.stripAngles) {
        const s = sampleCourse(course, ang);
        for (const side of [-3.5, 3.5]) {
          const m = makeSplineMatrix(s, -0.25, side);
          const spire = new THREE.ConeGeometry(0.55, 3.4, 6).translate(0, 1.7, 0);
          spire.applyMatrix4(m);
          emissiveParts.push(paintGeometry(spire, '#3ef59e'));
        }
      }
    } else if (sp.type === 'titanMethaneCoast') {
      // Huygens probe lander + HUGE mirror-glossy golden-amber Kraken Mare liquid methane sea filling BOTH sides of the pontoon boardwalk + dark hydrocarbon dunes!
      addLander(sp.huygensAngle, 4.8, '#ffc947');
      const ls = sampleCourse(course, sp.lakeCenter);
      const lBase = evaluateBaseProfile(course, sp.lakeCenter);
      const seaGeo = new THREE.SphereGeometry(PLANET_R + lBase - 0.06, 26, 16, 0, TWO_PI, 0, 0.42);
      const seaMat = new THREE.MeshPhysicalMaterial({
        map: this.tex.waterAlbedo,
        bumpMap: this.tex.waterBump,
        bumpScale: 0.06,
        color: 0xf0a818,
        emissive: new THREE.Color('#6b3b06'),
        emissiveIntensity: 0.35,
        roughness: 0.06,
        metalness: 0.32,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.8,
      });
      const seaMesh = new THREE.Mesh(seaGeo, seaMat);
      seaMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ls.U);
      this.courseGroup.add(seaMesh);

      for (let i = 0; i < 16; i++) {
        const a = (20 + i * 9) * DEG;
        const s = sampleCourse(course, a);
        const side = i % 2 === 0 ? 5.2 : -5.2;
        const m = makeSplineMatrix(s, -0.55, side);
        const dune = new THREE.CylinderGeometry(0.6, 2.8, 2.0, 7).scale(1.6, 1.0, 0.9).translate(0, 0.9, 0);
        dune.applyMatrix4(m);
        parts.push(paintGeometry(dune, i % 2 === 0 ? '#783c0c' : '#5e2c08', 0.05, rng));
      }
    } else if (sp.type === 'plutoHeartAndPeaks') {
      // Low glowing nitrogen-ice frost mounds flush with the Sputnik Heart Plain + towering jagged Norgay Montes water-ice peaks on back half!
      for (let i = 0; i < 14; i++) {
        const a = sp.heartStart + (sp.heartEnd - sp.heartStart) * (i / 13);
        const s = sampleCourse(course, a);
        for (const side of [-4.4, 4.4]) {
          const m = makeSplineMatrix(s, -0.65, side);
          const frostRim = new THREE.CylinderGeometry(1.15, 1.65, 0.9, 6).translate(0, 0.45, 0);
          frostRim.applyMatrix4(m);
          parts.push(paintGeometry(frostRim, '#f7f3ee', 0.02, rng));
        }
      }
      for (let i = 0; i < 16; i++) {
        const a = (176 + i * 8.5) * DEG;
        const s = sampleCourse(course, a);
        for (const side of [-5.2, 5.2]) {
          const m = makeSplineMatrix(s, -0.65, side);
          const peak = new THREE.ConeGeometry(1.65, 4.2 + (i % 3) * 1.1, 5).translate(0, 2.1, 0);
          peak.applyMatrix4(m);
          parts.push(paintGeometry(peak, i % 2 === 0 ? '#9c6c58' : '#e6dcd4', 0.06, rng));
        }
      }
    } else if (sp.type === 'occatorSaltDome') {
      // Faceted crystalline white halite salt-crystal clusters & stepped dome formations rooted cleanly into Ceres's dark crust!
      for (let i = 0; i < 16; i++) {
        const a = sp.domeStart + (sp.domeEnd - sp.domeStart) * (i / 15);
        const s = sampleCourse(course, a);
        const hGrow = 1.4 + Math.sin((i / 15) * Math.PI) * 2.0;
        for (const side of [-4.6, 4.6]) {
          const m = makeSplineMatrix(s, -0.6, side, 1, 1, 1, new THREE.Euler(0, i * 0.7, side > 0 ? -0.18 : 0.18));
          const crystalMain = new THREE.CylinderGeometry(0.45, 1.35, hGrow, 6).translate(0, hGrow * 0.5, 0);
          crystalMain.applyMatrix4(m);
          emissiveParts.push(paintGeometry(crystalMain, '#eefcff'));
          const crystalSub = new THREE.ConeGeometry(0.65, hGrow * 0.9, 5).translate(0.55, hGrow * 0.45, side > 0 ? 0.45 : -0.45);
          crystalSub.applyMatrix4(m);
          emissiveParts.push(paintGeometry(crystalSub, '#b8f2ff'));
        }
      }
    } else if (sp.type === 'asteroidIslands') {
      // Glowing golden ore crystals + floating nearby jagged asteroid rocks flanking the tether gaps!
      for (const isl of sp.islands) {
        const s = sampleCourse(course, (isl.start + isl.end) * 0.5);
        for (const side of [-3.6, 3.6]) {
          const m = makeSplineMatrix(s, 0.0, side);
          const pylon = new THREE.OctahedronGeometry(0.75, 0).scale(0.8, 1.8, 0.8).translate(0, 1.1, 0);
          pylon.applyMatrix4(m);
          emissiveParts.push(paintGeometry(pylon, '#ffd43b'));
        }
      }
      // Dramatic mid-air floating belt rocks visible beside & ahead of the tether bridges in starry space!
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TWO_PI + 0.08;
        const s = sampleCourse(course, a);
        const side = i % 2 === 0 ? (6.4 + (i % 3) * 2.2) : -(6.4 + (i % 3) * 2.2);
        const hOff = i % 3 === 0 ? -1.8 : (1.6 + (i % 3) * 1.5);
        const m = makeSplineMatrix(s, hOff, side, 1, 1, 1, new THREE.Euler(i * 0.7, i * 1.1, i * 0.5));
        const rock = new THREE.DodecahedronGeometry(1.35 + (i % 3) * 0.6, 0);
        rock.applyMatrix4(m);
        parts.push(paintGeometry(rock, i % 2 === 0 ? '#9e8f80' : '#73665a', 0.08, rng));
      }
    } else if (sp.type === 'cometCryoJets') {
      // Diagonal translucent outgassing cryo-steam jets blasting off both icy comet lobes!
      for (let idx = 0; idx < sp.jetAngles.length; idx++) {
        const s = sampleCourse(course, sp.jetAngles[idx]);
        const side = idx % 2 === 0 ? 4.2 : -4.2;
        const m = makeSplineMatrix(s, -0.35, side, 1, 1, 1, new THREE.Euler(side > 0 ? 0.35 : -0.35, 0, -0.25));
        const vent = new THREE.CylinderGeometry(0.45, 1.0, 0.9, 7).translate(0, 0.45, 0);
        vent.applyMatrix4(m);
        parts.push(paintGeometry(vent, '#486a8a'));
        const jet = new THREE.ConeGeometry(0.85, 5.2, 9, 1, true).translate(0, 3.0, 0);
        jet.applyMatrix4(m);
        emissiveParts.push(paintGeometry(jet, '#b8f5ff'));
      }
    } else if (sp.type === 'nebulaPillars') {
      // Vibrant glowing ADDITIVE translucent Hubble cosmic gas pillars & colorful nebular clouds + bright newborn stars!
      const gasParts = [];
      const starParts = [];
      const pillarCols = ['#ff38d6', '#1ce8ff', '#a855f7', '#ff70a6', '#ffd23f'];
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TWO_PI;
        const s = sampleCourse(course, a);
        const side = i % 2 === 0 ? (8.2 + (i % 3) * 2.5) : -(8.2 + (i % 3) * 2.5);
        const col = pillarCols[i % pillarCols.length];
        const col2 = pillarCols[(i + 1) % pillarCols.length];
        const m = makeSplineMatrix(s, -4.5, side, 1, 1, 1, new THREE.Euler((rng() - 0.5) * 0.25, rng() * 3, (rng() - 0.5) * 0.25));
        for (let lobe = 0; lobe < 4; lobe++) {
          const rLobe = 3.2 - lobe * 0.45;
          const puff = new THREE.SphereGeometry(rLobe, 9, 7);
          puff.scale(1.15, 1.45, 1.15);
          puff.translate((lobe % 2 === 0 ? 0.5 : -0.5), 2.2 + lobe * 2.9, (lobe % 2 === 0 ? -0.35 : 0.35));
          puff.applyMatrix4(m);
          gasParts.push(paintGeometry(puff, lobe % 2 === 0 ? col : col2));
        }
        // Bright 3D newborn protostar burst at pillar crown!
        const star = new THREE.OctahedronGeometry(0.85, 0).translate(0, 13.0, 0);
        star.applyMatrix4(m);
        starParts.push(paintGeometry(star, '#fff9d6'));
      }
      const gasMesh = new THREE.Mesh(
        mergeColoredGeometries(gasParts),
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.44,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      this.courseGroup.add(gasMesh);
      const starMesh = new THREE.Mesh(
        mergeColoredGeometries(starParts),
        new THREE.MeshBasicMaterial({ vertexColors: true })
      );
      this.courseGroup.add(starMesh);
    } else if (sp.type === 'phobosStickney') {
      // Phobos Stickney Crater giant jagged rim monoliths & grooved dusty boulders!
      for (let i = 0; i < sp.boulderAngles.length; i++) {
        const s = sampleCourse(course, sp.boulderAngles[i]);
        for (const side of [-5.2, 5.2]) {
          const m = makeSplineMatrix(s, -0.5, side, 1, 1, 1, new THREE.Euler(i * 0.5, i * 0.9, side > 0 ? -0.22 : 0.22));
          const rock = new THREE.DodecahedronGeometry(1.65 + (i % 2) * 0.55, 0).scale(1.2, 1.4, 0.9);
          rock.translate(0, 1.3, 0);
          rock.applyMatrix4(m);
          parts.push(paintGeometry(rock, i % 2 === 0 ? '#7d5a48' : '#9c735c', 0.08, rng));
        }
      }
      // Subtle glowing orange navigation beacons marking Stickney Crater rim
      for (const ang of [88 * DEG, 144 * DEG]) {
        const s = sampleCourse(course, ang);
        for (const side of [-4.0, 4.0]) {
          const m = makeSplineMatrix(s, 0.0, side);
          const post = new THREE.CylinderGeometry(0.12, 0.20, 2.2, 6).translate(0, 1.1, 0);
          post.applyMatrix4(m);
          parts.push(paintGeometry(post, '#cbd5e1'));
          const lamp = new THREE.OctahedronGeometry(0.38, 0).translate(0, 2.35, 0);
          lamp.applyMatrix4(m);
          emissiveParts.push(paintGeometry(lamp, '#ff8a4c'));
        }
      }
    } else if (sp.type === 'enceladusTigerStripes') {
      // Enceladus glowing cyan Tiger-Stripe rift walls & multi-layered wispy water-ice geyser plumes!
      for (let idx = 0; idx < sp.geyserAngles.length; idx++) {
        const s = sampleCourse(course, sp.geyserAngles[idx]);
        for (const side of [-4.5, 4.5]) {
          const m = makeSplineMatrix(s, -0.45, side, 1, 1, 1, new THREE.Euler(side > 0 ? 0.16 : -0.16, 0, 0));
          const rift = new THREE.BoxGeometry(2.8, 0.45, 1.3).translate(0, 0.2, 0);
          rift.applyMatrix4(m);
          emissiveParts.push(paintGeometry(rift, '#06b6d4'));
          // Sleek tall sparkling geyser spire + wider misty base skirt!
          const innerJet = new THREE.ConeGeometry(0.95, 6.4 + (idx % 2) * 1.4, 8, 1, true).translate(0, 3.3, 0);
          innerJet.applyMatrix4(m);
          emissiveParts.push(paintGeometry(innerJet, '#d8fbff'));
          const outerMist = new THREE.ConeGeometry(1.65, 3.2 + (idx % 2) * 0.6, 8, 1, true).translate(0, 1.7, 0);
          outerMist.applyMatrix4(m);
          emissiveParts.push(paintGeometry(outerMist, '#38f2ff'));
        }
      }
    } else if (sp.type === 'tritonNitrogenGeysers') {
      // Triton dark-soot nitrogen geyser chimneys blasting wind-sheared dark-violet & frost-cyan plumes!
      for (let idx = 0; idx < sp.geyserAngles.length; idx++) {
        const s = sampleCourse(course, sp.geyserAngles[idx]);
        const side = idx % 2 === 0 ? 4.8 : -4.8;
        const m = makeSplineMatrix(s, -0.35, side);
        const chimney = new THREE.CylinderGeometry(0.55, 1.45, 1.35, 7).translate(0, 0.65, 0);
        chimney.applyMatrix4(m);
        parts.push(paintGeometry(chimney, '#3a2240', 0.06, rng));
        // Tall wind-sheared plume tilting backwards along Triton's icy wind!
        const pm = makeSplineMatrix(s, 0.85, side, 1, 1, 1, new THREE.Euler(0, 0, 0.34));
        const jet = new THREE.ConeGeometry(0.95, 5.8, 8, 1, true).translate(0, 2.9, 0);
        jet.applyMatrix4(pm);
        emissiveParts.push(paintGeometry(jet, idx % 2 === 0 ? '#6ee7d8' : '#c084fc'));
        // Opposite side cantaloupe frost spire
        const oppM = makeSplineMatrix(s, -0.25, -side);
        const spire = new THREE.ConeGeometry(1.15, 2.8, 6).translate(0, 1.4, 0);
        spire.applyMatrix4(oppM);
        parts.push(paintGeometry(spire, '#f4bccb', 0.05, rng));
      }
    } else if (sp.type === 'haumeaCrystalArches') {
      // Haumea gleaming rose-silver crystalline ice arches (sightline-faded!) & pearl-pink ice spires!
      for (const ang of sp.archAngles) {
        addOverheadArch(ang, 5.4, 0.34, 0xfbcfe8, '#f472b6', 0.72, false);
      }
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TWO_PI + 0.12;
        const s = sampleCourse(course, a);
        const side = i % 2 === 0 ? 4.8 : -4.8;
        const m = makeSplineMatrix(s, -0.35, side, 1, 1, 1, new THREE.Euler(0, i * 0.8, side > 0 ? -0.18 : 0.18));
        const spire = new THREE.OctahedronGeometry(0.85, 0).scale(0.85, 2.2, 0.85).translate(0, 1.4, 0);
        spire.applyMatrix4(m);
        emissiveParts.push(paintGeometry(spire, i % 2 === 0 ? '#ffffff' : '#f9a8d4'));
      }
    } else if (sp.type === 'pulsarFieldGates') {
      // Pulsar blazing electric-cyan & neon-violet dipole gates (sightline-faded!) + magnetic pylons down toward neutron core!
      for (const ang of sp.gateAngles) {
        addOverheadArch(ang, 5.2, 0.32, 0x38f2ff, '#7df9ff', 0.92, false);
      }
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TWO_PI;
        const s = sampleCourse(course, a);
        const hDrop = (PLANET_R + s.elev) - 18.2;
        for (const side of [-2.4, 2.4]) {
          const m = makeSplineMatrix(s, -hDrop * 0.5, side);
          const strut = new THREE.CylinderGeometry(0.18, 0.34, hDrop, 6);
          strut.applyMatrix4(m);
          emissiveParts.push(paintGeometry(strut, i % 2 === 0 ? '#38f2ff' : '#a855f7'));
        }
      }
    } else if (sp.type === 'blackHoleWarpGates') {
      // Blazing relativistic warp-boost ring gates + streaking bent starlight arcs!
      for (const ang of sp.gateAngles) {
        addOverheadArch(ang, 5.1, 0.30, 0xff9e2c, '#ff7b1c', 0.90, false);
      }
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TWO_PI;
        const s = sampleCourse(course, a);
        const side = i % 2 === 0 ? 4.8 : -4.8;
        const m = makeSplineMatrix(s, 0.6 + (i % 3) * 0.8, side);
        const streak = new THREE.BoxGeometry(3.4, 0.14, 0.14);
        streak.applyMatrix4(m);
        emissiveParts.push(paintGeometry(streak, i % 2 === 0 ? '#ffe066' : '#38bdf8'));
      }
    }

    if (parts.length) {
      const mesh = new THREE.Mesh(
        mergeColoredGeometries(parts),
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, flatShading: true })
      );
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      this.courseGroup.add(mesh);
    }
    if (emissiveParts.length) {
      const isTranslucentSp = sp.type === 'europaOceanCracks' || sp.type === 'cometCryoJets' || sp.type === 'nebulaPillars' || sp.type === 'enceladusTigerStripes' || sp.type === 'tritonNitrogenGeysers';
      const eMesh = new THREE.Mesh(
        mergeColoredGeometries(emissiveParts),
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          emissive: new THREE.Color(biome.portalColor),
          emissiveIntensity: sp.type === 'nebulaPillars' ? 0.85 : 0.68,
          roughness: 0.25,
          transparent: isTranslucentSp,
          opacity: sp.type === 'nebulaPillars' ? 0.72 : isTranslucentSp ? 0.82 : 1.0,
        })
      );
      this.courseGroup.add(eMesh);
    }
  }

  _buildAstronomicalEffects(biome, course) {
    // 1) Saturn Rings / Uranus Vertical Rings / Haumea Crystal Ring / Black Hole Accretion Disk + Lensing Halo!
    if (biome.ringStyle) {
      const isSaturn = biome.ringStyle === 'saturn';
      const isUranus = biome.ringStyle === 'uranus';
      const isHaumea = biome.ringStyle === 'haumea';
      const isBlackHole = biome.ringStyle === 'blackhole';

      const innerR = isBlackHole ? 19.2 : isSaturn ? 25.5 : isHaumea ? PLANET_R + 7.5 : PLANET_R + 5.5;
      const outerR = isBlackHole ? 56.0 : isSaturn ? 54.0 : isHaumea ? PLANET_R + 17.5 : PLANET_R + 22.0;
      const ringGeo = new THREE.RingGeometry(innerR, outerR, 64, 2);

      const uniforms = {
        uTime: { value: 0 },
        uInnerR: { value: innerR },
        uOuterR: { value: outerR },
        uCamPos: { value: new THREE.Vector3(0, 20, 36) },
        uVehPos: { value: new THREE.Vector3(0, 12, 0) },
        uMode: { value: isHaumea ? 3.0 : isBlackHole ? 2.0 : isUranus ? 1.0 : 0.0 },
      };
      this.specialUniforms.push(uniforms);

      const ringMat = new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: isBlackHole ? THREE.AdditiveBlending : THREE.NormalBlending,
        vertexShader: `
          varying vec3 vLocalPos;
          varying vec3 vWorldPos;
          void main() {
            vLocalPos = position;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uInnerR;
          uniform float uOuterR;
          uniform vec3 uCamPos;
          uniform vec3 uVehPos;
          uniform float uMode;
          varying vec3 vLocalPos;
          varying vec3 vWorldPos;
          ${GLSL_SIGHTLINE_FADE}
          void main() {
            float r = length(vLocalPos.xy);
            float t = clamp((r - uInnerR) / (uOuterR - uInnerR), 0.0, 1.0);
            float ang = atan(vLocalPos.y, vLocalPos.x);
            float edge = smoothstep(0.0, 0.07, t) * (1.0 - smoothstep(0.90, 1.0, t));
            float sight = sightlineAlpha(vWorldPos, uCamPos, uVehPos, 6.2);

            if (uMode > 2.5) {
              // Haumea Sparkling Rose-Silver Crystalline Ice Ring!
              float sparkle = 0.60 + 0.40 * sin(ang * 24.0 + uTime * 3.0 + t * 18.0);
              float band = 0.65 + 0.35 * sin(t * 28.0);
              vec3 pearl = vec3(1.0, 0.95, 0.99);
              vec3 rose = vec3(0.98, 0.46, 0.76);
              vec3 col = mix(rose, pearl, 0.42 + 0.58 * sparkle);
              float a = edge * (0.68 + 0.26 * band) * sight;
              if (a < 0.01) discard;
              gl_FragColor = vec4(col, a);
            } else if (uMode > 1.5) {
              // Black Hole Blazing Swirling Accretion Disk
              float swirl = sin(ang * 5.0 - uTime * 3.8 + t * 18.0) * 0.5 + 0.5;
              float bands = sin(t * 26.0 - uTime * 2.2) * 0.5 + 0.5;
              vec3 hot = vec3(1.0, 0.94, 0.72);
              vec3 mid = vec3(1.0, 0.48, 0.08);
              vec3 outerCol = vec3(0.55, 0.16, 0.92);
              vec3 col = mix(hot, mid, smoothstep(0.0, 0.48, t));
              col = mix(col, outerCol, smoothstep(0.55, 1.0, t));
              col *= (0.72 + 0.45 * swirl * bands);
              float a = edge * (0.90 - 0.30 * t) * sight;
              if (a < 0.01) discard;
              gl_FragColor = vec4(col, a);
            } else if (uMode > 0.5) {
              // Uranus Pale-Cyan Shimmering Ice Rings
              float bands = 0.55 + 0.45 * sin(t * 34.0);
              vec3 col = mix(vec3(0.45, 0.92, 1.0), vec3(0.92, 0.99, 1.0), bands);
              float a = edge * (0.42 + 0.25 * bands) * sight;
              if (a < 0.01) discard;
              gl_FragColor = vec4(col, a);
            } else {
              // Saturn Iconic Golden/Ice Bands + Cassini Division
              float cassini = 1.0 - smoothstep(0.0, 0.045, abs(t - 0.62));
              float bands = sin(t * 42.0) * 0.5 + 0.5;
              vec3 cream = vec3(0.99, 0.92, 0.74);
              vec3 gold = vec3(0.84, 0.68, 0.42);
              vec3 ice = vec3(0.72, 0.93, 1.0);
              vec3 col = mix(gold, cream, bands);
              col = mix(col, ice, smoothstep(0.70, 0.95, t) * 0.45);
              float a = edge * (0.76 - 0.52 * cassini) * sight;
              if (a < 0.01) discard;
              gl_FragColor = vec4(col, a);
            }
          }
        `,
      });

      this.ringMesh = new THREE.Mesh(ringGeo, ringMat);
      if (isUranus) {
        // Iconic tilted vertical rings arching high over the chase-cam sky!
        this.ringMesh.rotation.set(0.22, 0.78, 0.14);
      } else if (isHaumea) {
        // Sleek shimmering crystalline ring arching high across the starry sky around fast-spinning Haumea!
        this.ringMesh.rotation.set(0.28, 0.66, 0.22);
      } else if (isBlackHole) {
        // Sweeping Interstellar accretion disk rising dramatically across the chase-cam forward sky!
        this.ringMesh.rotation.set(Math.PI * 0.34, 0.28, -0.32);
      } else {
        // Iconic wide golden-and-ice Saturn rings sweeping magnificently across the chase-cam sky!
        this.ringMesh.rotation.set(Math.PI * 0.32, 0.32, -0.30);
      }
      this.worldFxGroup.add(this.ringMesh);

      // Black Hole Unmistakable Interstellar Gargantua Singularity + Blazing Spiral Accretion Disk framed right in the forward-left orbital abyss!
      if (isBlackHole) {
        const bhGroup = new THREE.Group();
        bhGroup.position.set(58, PLANET_R + 7, -18);

        // 1) Stark pitch-black Event Horizon singularity void
        const ehSphere = new THREE.Mesh(
          new THREE.SphereGeometry(11.0, 28, 18),
          new THREE.MeshBasicMaterial({ color: 0x000002 })
        );
        bhGroup.add(ehSphere);

        // 2) Blazing golden-white Einstein gravitational-lensing photon ring tightly outlining the black void!
        const photonGeo = new THREE.SphereGeometry(12.8, 28, 18);
        const photonMat = new THREE.ShaderMaterial({
          side: THREE.BackSide,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          vertexShader: `
            varying vec3 vN;
            varying vec3 vV;
            void main() {
              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              vN = normalize(normalMatrix * normal);
              vV = normalize(-mv.xyz);
              gl_Position = projectionMatrix * mv;
            }
          `,
          fragmentShader: `
            varying vec3 vN;
            varying vec3 vV;
            void main() {
              float f = pow(1.0 - abs(dot(vN, vV)), 2.2);
              vec3 col = mix(vec3(0.45, 0.25, 1.0), vec3(1.0, 0.88, 0.45), f);
              gl_FragColor = vec4(col * 1.8, f * 0.98);
            }
          `,
        });
        bhGroup.add(new THREE.Mesh(photonGeo, photonMat));

        // 3) Huge tilted Swirling Logarithmic Spiral Accretion Disk whirling straight into the black void!
        const spUniforms = { uTime: { value: 0 } };
        this.specialUniforms.push(spUniforms);
        const spiralGeo = new THREE.RingGeometry(11.6, 36.0, 64, 2);
        const spiralMat = new THREE.ShaderMaterial({
          uniforms: spUniforms,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          vertexShader: `
            varying vec3 vP;
            void main() {
              vP = position;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform float uTime;
            varying vec3 vP;
            void main() {
              float r = length(vP.xy);
              float t = clamp((r - 11.6) / 24.4, 0.0, 1.0);
              float ang = atan(vP.y, vP.x);
              // Crisp multi-arm logarithmic accretion spiral!
              float spiral1 = sin(ang * 3.0 + t * 14.0 - uTime * 3.2) * 0.5 + 0.5;
              float spiral2 = sin(ang * 6.0 + t * 22.0 - uTime * 4.5) * 0.5 + 0.5;
              float arm = pow(spiral1 * 0.65 + spiral2 * 0.35, 1.5);
              float edge = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.78, 1.0, t));
              vec3 whiteHot = vec3(1.0, 0.96, 0.78);
              vec3 orange = vec3(1.0, 0.46, 0.06);
              vec3 violet = vec3(0.55, 0.16, 0.96);
              vec3 col = mix(whiteHot, orange, smoothstep(0.0, 0.45, t));
              col = mix(col, violet, smoothstep(0.45, 0.95, t));
              col *= (0.48 + 0.95 * arm);
              float a = edge * (0.55 + 0.45 * arm);
              if (a < 0.01) discard;
              gl_FragColor = vec4(col, a);
            }
          `,
        });
        const spiralDisk = new THREE.Mesh(spiralGeo, spiralMat);
        // Tilted dramatically facing chase camera (-X) so the full swirling spiral & pitch-black core fill the sky!
        spiralDisk.rotation.set(0.35, -1.18, 0.42);
        bhGroup.add(spiralDisk);

        // 4) Relativistic bent upper photon-arch lensing ring (classic Interstellar halo over the black hole!)
        const archDisk = new THREE.Mesh(new THREE.RingGeometry(11.2, 16.5, 48, 1), spiralMat);
        archDisk.rotation.set(0.0, -Math.PI * 0.5, 0.0);
        bhGroup.add(archDisk);

        this.worldFxGroup.add(bhGroup);
      }
    }

    // 2) The Sun Blazing Corona Halo (wraps compact R=22.5 star core!)
    if (biome.id === 'sun') {
      const coreR = biome.coreRadius || 22.5;
      const coronaGeo = new THREE.SphereGeometry(coreR * 1.14, 34, 22);
      const coronaMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          varying vec3 vNorm;
          varying vec3 vViewDir;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vNorm = normalize(normalMatrix * normal);
            vViewDir = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          varying vec3 vNorm;
          varying vec3 vViewDir;
          void main() {
            float f = pow(1.0 - abs(dot(vNorm, vViewDir)), 2.0);
            vec3 col = mix(vec3(1.0, 0.45, 0.06), vec3(1.0, 0.95, 0.45), f);
            gl_FragColor = vec4(col * 1.45, f * 0.95);
          }
        `,
      });
      this.worldFxGroup.add(new THREE.Mesh(coronaGeo, coronaMat));
    }

    // 2b) Pulsar Blazing Electric Corona + Twin Rotating Lighthouse Plasma Beams (sightline-safe!)
    if (biome.hasPulsarBeams) {
      const coreR = biome.coreRadius || 17.5;
      const haloGeo = new THREE.SphereGeometry(coreR * 1.24, 28, 18);
      const haloMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          varying vec3 vNorm;
          varying vec3 vViewDir;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vNorm = normalize(normalMatrix * normal);
            vViewDir = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          varying vec3 vNorm;
          varying vec3 vViewDir;
          void main() {
            float f = pow(1.0 - abs(dot(vNorm, vViewDir)), 1.9);
            vec3 col = mix(vec3(0.45, 0.18, 0.98), vec3(0.25, 0.96, 1.0), f);
            gl_FragColor = vec4(col * 1.4, f * 0.92);
          }
        `,
      });
      this.worldFxGroup.add(new THREE.Mesh(haloGeo, haloMat));

      const beamUniforms = {
        uTime: { value: 0 },
        uCamPos: { value: new THREE.Vector3(0, 20, 36) },
        uVehPos: { value: new THREE.Vector3(0, 12, 0) },
      };
      this.specialUniforms.push(beamUniforms);
      const beamMat = new THREE.ShaderMaterial({
        uniforms: beamUniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uCamPos;
          uniform vec3 uVehPos;
          varying vec2 vUv;
          varying vec3 vWorldPos;
          ${GLSL_SIGHTLINE_FADE}
          void main() {
            float lenFade = smoothstep(0.0, 0.08, vUv.y) * pow(1.0 - vUv.y, 1.25);
            float pulse = 0.78 + 0.22 * sin(vUv.y * 28.0 - uTime * 9.0);
            vec3 col = mix(vec3(0.95, 0.99, 1.0), vec3(0.18, 0.88, 1.0), smoothstep(0.0, 0.6, vUv.y));
            col = mix(col, vec3(0.68, 0.28, 1.0), smoothstep(0.55, 1.0, vUv.y));
            float sight = sightlineAlpha(vWorldPos, uCamPos, uVehPos, 6.5);
            float a = lenFade * pulse * 0.78 * sight;
            if (a < 0.01) discard;
            gl_FragColor = vec4(col, a);
          }
        `,
      });

      this.pulsarBeamsGroup = new THREE.Group();
      // Place dramatic blazing twin-beamed Pulsar Lighthouse directly in the forward starry sky (like Black Hole Gargantua)
      // PLUS twin beams emerging from the compact neutron star core below so sweeping beams fill the sky on desktop & mobile!
      this.pulsarBeamsGroup.position.set(66, PLANET_R + 13, -6);
      const starHeart = new THREE.Mesh(
        new THREE.SphereGeometry(5.2, 20, 14),
        new THREE.MeshBasicMaterial({ color: 0xf0fdff })
      );
      const starGlow = new THREE.Mesh(
        new THREE.SphereGeometry(8.4, 20, 14),
        haloMat
      );
      this.pulsarBeamsGroup.add(starHeart, starGlow);

      for (const dir of [1, -1]) {
        const coneGeo = new THREE.CylinderGeometry(9.5, 1.4, 72, 16, 1, true);
        if (dir === 1) {
          coneGeo.translate(0, 38, 0);
        } else {
          coneGeo.rotateZ(Math.PI);
          coneGeo.translate(0, -38, 0);
        }
        this.pulsarBeamsGroup.add(new THREE.Mesh(coneGeo, beamMat));
      }
      // Glowing violet magnetic dipole rings wrapping the pulsar lighthouse!
      for (const rRot of [0.55, -0.55]) {
        const magLoop = new THREE.Mesh(
          new THREE.TorusGeometry(13.5, 0.42, 8, 32),
          new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        magLoop.rotation.set(rRot, 0.35, 0);
        this.pulsarBeamsGroup.add(magLoop);
      }
      this.pulsarBeamsGroup.rotation.set(0.18, 0.22, 0.62);
      this.worldFxGroup.add(this.pulsarBeamsGroup);
    }

    // 3) Ganymede Shimmering Polar Aurora Ribbons!
    if (biome.hasAurora) {
      const aurUniforms = {
        uTime: { value: 0 },
        uCamPos: { value: new THREE.Vector3(0, 20, 36) },
        uVehPos: { value: new THREE.Vector3(0, 12, 0) },
      };
      this.specialUniforms.push(aurUniforms);

      const aurMat = new THREE.ShaderMaterial({
        uniforms: aurUniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          uniform float uTime;
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec3 p = position;
            p.x += sin(uv.x * 12.0 + uTime * 2.2) * 0.85;
            p.z += cos(uv.x * 9.0 - uTime * 1.8) * 0.85;
            vec4 wp = modelMatrix * vec4(p, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uCamPos;
          uniform vec3 uVehPos;
          varying vec2 vUv;
          varying vec3 vWorldPos;
          ${GLSL_SIGHTLINE_FADE}
          void main() {
            float vFade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
            float hFade = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
            float curtain = 0.55 + 0.45 * sin(vUv.x * 28.0 + uTime * 2.6 + sin(vUv.y * 6.0));
            vec3 green = vec3(0.20, 0.98, 0.58);
            vec3 cyan = vec3(0.24, 0.86, 1.0);
            vec3 violet = vec3(0.66, 0.32, 0.98);
            vec3 col = mix(green, cyan, smoothstep(0.2, 0.65, vUv.y));
            col = mix(col, violet, smoothstep(0.62, 0.95, vUv.y));
            float sight = sightlineAlpha(vWorldPos, uCamPos, uVehPos, 6.0);
            float a = vFade * hFade * curtain * 0.82 * sight;
            if (a < 0.01) discard;
            gl_FragColor = vec4(col, a);
          }
        `,
      });

      for (const sideZ of [-12, 12]) {
        const ribbonGeo = new THREE.CylinderGeometry(14, 18, 11, 36, 4, true, -0.6, Math.PI * 1.1);
        const aurMesh = new THREE.Mesh(ribbonGeo, aurMat);
        aurMesh.position.set(22, PLANET_R + 7.5, sideZ);
        aurMesh.rotation.set(0.18, sideZ > 0 ? 0.6 : -0.6, 0.12);
        this.worldFxGroup.add(aurMesh);
        this.auroraMeshes.push(aurMesh);
      }
    }

    // 4) Comet Colossal Luminous Dual Ion + Dust Tail sweeping diagonally right across the chase-cam starry sky!
    if (biome.hasCometTail) {
      const tailUniforms = { uTime: { value: 0 } };
      this.specialUniforms.push(tailUniforms);
      const tailMat = new THREE.ShaderMaterial({
        uniforms: tailUniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            float along = vUv.y;
            float across = sin(vUv.x * 3.14159265);
            float core = pow(max(0.0, across), 1.45);
            float streak = 0.70 + 0.30 * sin(vUv.x * 28.0 + sin(along * 8.0 - uTime * 2.0) * 1.5);
            float lengthFade = smoothstep(0.0, 0.12, along) * pow(1.0 - along, 1.15);
            float a = core * lengthFade * streak * 0.88;
            vec3 col = mix(vec3(0.95, 0.99, 1.0), vec3(0.20, 0.86, 1.0), smoothstep(0.05, 0.75, along));
            gl_FragColor = vec4(col, a);
          }
        `,
      });
      const tailGroup = new THREE.Group();
      // Placed cleanly in the forward chase-cam sky (x=84) sweeping from mid-left horizon diagonally UP-AND-RIGHT!
      tailGroup.position.set(84, PLANET_R + 2, -26);

      // Glowing bright coma burst at tail origin
      const comaGeo = new THREE.SphereGeometry(9.5, 16, 12);
      const comaMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          varying vec3 vN;
          varying vec3 vV;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vN = normalize(normalMatrix * normal);
            vV = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          varying vec3 vN;
          varying vec3 vV;
          void main() {
            float g = pow(clamp(dot(vN, vV), 0.0, 1.0), 2.0);
            gl_FragColor = vec4(vec3(0.55, 0.94, 1.0), g * 0.75);
          }
        `,
      });
      tailGroup.add(new THREE.Mesh(comaGeo, comaMat));

      // Narrow bright cyan ion plasma tail fanning diagonally UP-AND-RIGHT (+Y, +Z) facing camera (-X)!
      const ionGeo = new THREE.PlaneGeometry(14, 96, 1, 16);
      const ipos = ionGeo.attributes.position;
      for (let i = 0; i < ipos.count; i++) {
        const y = ipos.getY(i) + 48;
        const t = y / 96;
        const x = ipos.getX(i) * (0.28 + t * 1.45);
        ipos.setXYZ(i, x, y, 0);
      }
      ionGeo.rotateY(-Math.PI / 2);
      ionGeo.rotateX(1.06); // Tilts +Y diagonally up-and-right across the starry sky!
      tailGroup.add(new THREE.Mesh(ionGeo, tailMat));

      // Broader golden-white icy dust tail fanning slightly higher!
      const dustGeo = new THREE.PlaneGeometry(24, 88, 1, 14);
      const dpos = dustGeo.attributes.position;
      for (let i = 0; i < dpos.count; i++) {
        const y = dpos.getY(i) + 44;
        const t = y / 88;
        const x = dpos.getX(i) * (0.35 + t * 1.65);
        dpos.setXYZ(i, x, y, 0);
      }
      dustGeo.rotateY(-Math.PI / 2);
      dustGeo.rotateX(0.84);
      const dustMesh = new THREE.Mesh(dustGeo, tailMat);
      dustMesh.position.set(2, 2, 0);
      tailGroup.add(dustMesh);

      this.cometTailMesh = tailGroup;
      this.worldFxGroup.add(tailGroup);
    }

    // 5) Companion Orbiting Belt Asteroids on Asteroids (above, beside, AND below the floating archipelago!)
    if (biome.ambientEffect === 'companionAsteroids') {
      const caGeo = new THREE.DodecahedronGeometry(0.95, 0);
      const caMat = new THREE.MeshStandardMaterial({ color: 0x998b7c, roughness: 0.88, flatShading: true });
      const count = 22;
      this.companionAsteroids = new THREE.InstancedMesh(caGeo, caMat, count);
      const rng = mulberry32(8844);
      this.companionAstData = [];
      for (let i = 0; i < count; i++) {
        const below = i % 3 === 0;
        this.companionAstData.push({
          angle: (i / count) * TWO_PI,
          r: below ? (PLANET_R - 7.5 - rng() * 5.0) : (PLANET_R + 4.5 + rng() * 5.0),
          z: below ? ((rng() - 0.5) * 18) : ((i % 2 === 0 ? -1 : 1) * (10 + rng() * 9)),
          s: 0.70 + rng() * 1.35,
          speed: 0.14 + rng() * 0.16,
        });
      }
      this.courseGroup.add(this.companionAsteroids);
    }

    // 6) Giant Iconic Sky Companions (Colossal Sun on Mercury, Blue Earth on Moon, Huge Banded Jupiter on Io, Binary Charon on Pluto!)
    if (biome.skyCompanion) {
      this.skyCompanionGroup = new THREE.Group();
      const kind = biome.skyCompanion;
      if (kind === 'giantSun') {
        const sunBall = new THREE.Mesh(
          new THREE.SphereGeometry(19, 24, 16),
          new THREE.MeshBasicMaterial({ color: 0xfff5b8 })
        );
        // Smooth radial Fresnel solar corona (zero hard border!)
        const haloMat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          vertexShader: `
            varying vec3 vN;
            varying vec3 vV;
            void main() {
              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              vN = normalize(normalMatrix * normal);
              vV = normalize(-mv.xyz);
              gl_Position = projectionMatrix * mv;
            }
          `,
          fragmentShader: `
            varying vec3 vN;
            varying vec3 vV;
            void main() {
              float d = clamp(dot(vN, vV), 0.0, 1.0);
              float glow = pow(d, 2.2);
              vec3 col = mix(vec3(1.0, 0.35, 0.02), vec3(1.0, 0.88, 0.38), glow);
              gl_FragColor = vec4(col, glow * 0.82);
            }
          `,
        });
        const halo = new THREE.Mesh(new THREE.SphereGeometry(29, 22, 14), haloMat);
        this.skyCompanionGroup.add(sunBall, halo);
        this.skyCompanionGroup.position.set(84, PLANET_R + 14, -12);
      } else if (kind === 'earthRise') {
        // Dedicated vibrant blue-ocean + green-continents + white-clouds Earthrise canvas texture (128x64, <45KB)!
        const ec = document.createElement('canvas');
        ec.width = 128;
        ec.height = 64;
        const ectx = ec.getContext('2d');
        ectx.fillStyle = '#1868d8';
        ectx.fillRect(0, 0, 128, 64);
        ectx.fillStyle = '#3cc454';
        ectx.beginPath(); ectx.ellipse(34, 24, 18, 12, 0.3, 0, TWO_PI); ectx.fill();
        ectx.beginPath(); ectx.ellipse(84, 30, 22, 14, -0.2, 0, TWO_PI); ectx.fill();
        ectx.beginPath(); ectx.ellipse(54, 48, 14, 8, 0.1, 0, TWO_PI); ectx.fill();
        ectx.fillStyle = 'rgba(255,255,255,0.72)';
        ectx.fillRect(0, 0, 128, 7);
        ectx.fillRect(0, 57, 128, 7);
        ectx.beginPath(); ectx.ellipse(62, 18, 26, 4.5, 0.15, 0, TWO_PI); ectx.fill();
        ectx.beginPath(); ectx.ellipse(28, 42, 20, 4.0, -0.1, 0, TWO_PI); ectx.fill();
        const earthTex = new THREE.CanvasTexture(ec);
        earthTex.colorSpace = THREE.SRGBColorSpace;
        const earthBall = new THREE.Mesh(
          new THREE.SphereGeometry(11.5, 24, 16),
          new THREE.MeshBasicMaterial({ map: earthTex })
        );
        const atmo = new THREE.Mesh(
          new THREE.SphereGeometry(12.6, 20, 14),
          new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: 0.25, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending })
        );
        this.skyCompanionGroup.add(earthBall, atmo);
        this.skyCompanionGroup.position.set(78, PLANET_R + 18, -16);
      } else if (kind === 'giantJupiter') {
        const jupBall = new THREE.Mesh(
          new THREE.SphereGeometry(19, 26, 18),
          new THREE.MeshStandardMaterial({
            map: this.tex.getTerrainTexture('jupiter'),
            color: 0xffffff,
            emissive: new THREE.Color('#6b3018'),
            emissiveIntensity: 0.32,
            roughness: 0.72,
          })
        );
        this.skyCompanionGroup.add(jupBall);
        this.skyCompanionGroup.position.set(84, PLANET_R + 17, -18);
      } else if (kind === 'giantMars') {
        const marsBall = new THREE.Mesh(
          new THREE.SphereGeometry(17.5, 26, 18),
          new THREE.MeshStandardMaterial({
            map: this.tex.getTerrainTexture('mars'),
            color: 0xffffff,
            emissive: new THREE.Color('#8a3014'),
            emissiveIntensity: 0.36,
            roughness: 0.78,
          })
        );
        const marsAtmo = new THREE.Mesh(
          new THREE.SphereGeometry(18.7, 20, 14),
          new THREE.MeshBasicMaterial({ color: 0xff9e68, transparent: true, opacity: 0.22, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending })
        );
        this.skyCompanionGroup.add(marsBall, marsAtmo);
        this.skyCompanionGroup.position.set(84, PLANET_R + 20, -8);
      } else if (kind === 'giantSaturn') {
        const satBall = new THREE.Mesh(
          new THREE.SphereGeometry(13.0, 26, 18),
          new THREE.MeshStandardMaterial({
            map: this.tex.getTerrainTexture('saturn'),
            color: 0xffffff,
            emissive: new THREE.Color('#6b5224'),
            emissiveIntensity: 0.36,
            roughness: 0.72,
          })
        );
        satBall.scale.set(1.0, 0.90, 1.0);
        const satRing = new THREE.Mesh(
          new THREE.RingGeometry(16.8, 30.0, 48),
          new THREE.MeshBasicMaterial({
            color: 0xffe4a8,
            transparent: true,
            opacity: 0.80,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        satRing.rotation.set(Math.PI * 0.30, 0.28, -0.34);
        this.skyCompanionGroup.add(satBall, satRing);
        this.skyCompanionGroup.position.set(92, PLANET_R + 22, -6);
      } else if (kind === 'giantNeptune') {
        const nepBall = new THREE.Mesh(
          new THREE.SphereGeometry(16.0, 26, 18),
          new THREE.MeshStandardMaterial({
            map: this.tex.getTerrainTexture('neptune'),
            color: 0xffffff,
            emissive: new THREE.Color('#143c9c'),
            emissiveIntensity: 0.44,
            roughness: 0.65,
          })
        );
        const nepAtmo = new THREE.Mesh(
          new THREE.SphereGeometry(17.2, 20, 14),
          new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.28, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending })
        );
        this.skyCompanionGroup.add(nepBall, nepAtmo);
        this.skyCompanionGroup.position.set(86, PLANET_R + 21, -4);
      } else if (kind === 'giantCharon') {
        const charonBall = new THREE.Mesh(
          new THREE.SphereGeometry(11.5, 22, 16),
          new THREE.MeshStandardMaterial({
            map: this.tex.getTerrainTexture('moon'),
            color: 0xd0d6e4,
            emissive: new THREE.Color('#3b425c'),
            emissiveIntensity: 0.35,
            roughness: 0.85,
          })
        );
        this.skyCompanionGroup.add(charonBall);
        this.skyCompanionGroup.position.set(74, PLANET_R + 16, -15);
      }
      this.worldFxGroup.add(this.skyCompanionGroup);
    }
  }

  _buildCaveAndBats(biome, course) {
    if (!course.cave) return;
    const caveStart = course.cave.start;
    const caveEnd = course.cave.end;
    const lenSegs = 28;
    const archSegs = 12;
    const halfW = CAVE_HALF_W;
    const crownH = CAVE_CROWN_H;
    const rng = mulberry32(5150 + this.biomeIndex * 17);

    const innerPos = [];
    const innerCol = [];
    const innerUv = [];

    const borePoint = (a, u) => {
      const s = sampleCourse(course, a);
      const t = (a - caveStart) / (caveEnd - caveStart);
      const edgeFade = Math.sin(t * Math.PI);
      const bulge = 0.16 * Math.sin(a * 24 + u * 5) * edgeFade;
      const zLat = Math.cos(u) * (halfW + Math.abs(bulge));
      const h = Math.sin(u) * (crownH + Math.max(0, bulge) * 1.2);
      const r = PLANET_R + s.elev - 0.18 + h;
      return s.U.clone().multiplyScalar(r).addScaledVector(s.B_banked, zLat);
    };

    const rockIn = new THREE.Color(biome.rockInnerColor).multiplyScalar(1.24);
    const pushInnerTri = (p1, p2, p3, uv1, uv2, uv3) => {
      innerPos.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z);
      innerUv.push(uv1[0], uv1[1], uv2[0], uv2[1], uv3[0], uv3[1]);
      for (let k = 0; k < 3; k++) innerCol.push(rockIn.r, rockIn.g, rockIn.b);
    };

    for (let i = 0; i < lenSegs; i++) {
      const t0 = i / lenSegs, t1 = (i + 1) / lenSegs;
      const a0 = caveStart + (caveEnd - caveStart) * t0;
      const a1 = caveStart + (caveEnd - caveStart) * t1;
      for (let j = 0; j < archSegs; j++) {
        const v0 = j / archSegs, v1 = (j + 1) / archSegs;
        const u0 = -0.32 + (Math.PI + 0.64) * v0;
        const u1 = -0.32 + (Math.PI + 0.64) * v1;
        const p00 = borePoint(a0, u0), p10 = borePoint(a1, u0);
        const p01 = borePoint(a0, u1), p11 = borePoint(a1, u1);
        pushInnerTri(p00, p01, p11, [t0, v0], [t0, v1], [t1, v1]);
        pushInnerTri(p00, p11, p10, [t0, v0], [t1, v1], [t1, v0]);
      }
    }

    const caveInnerGeo = new THREE.BufferGeometry();
    caveInnerGeo.setAttribute('position', new THREE.Float32BufferAttribute(innerPos, 3));
    caveInnerGeo.setAttribute('color', new THREE.Float32BufferAttribute(innerCol, 3));
    caveInnerGeo.setAttribute('uv', new THREE.Float32BufferAttribute(innerUv, 2));
    caveInnerGeo.computeVertexNormals();

    const caveInnerMat = new THREE.MeshStandardMaterial({
      map: this.tex.caveAlbedo,
      bumpMap: this.tex.caveBump,
      bumpScale: 0.24,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: false,
      side: THREE.DoubleSide,
    });
    const caveInnerMesh = new THREE.Mesh(caveInnerGeo, caveInnerMat);
    caveInnerMesh.receiveShadow = true;
    caveInnerMesh.castShadow = false;
    this.courseGroup.add(caveInnerMesh);

    // Optional lightning flash PointLight inside stormy tunnels (Jupiter / Neptune / Black Hole)
    if (course.cave.lightning) {
      const midS = sampleCourse(course, (caveStart + caveEnd) * 0.5);
      this.caveLightningLight = new THREE.PointLight(0xa6e8ff, 0, 18);
      this.caveLightningLight.position.copy(midS.U).multiplyScalar(PLANET_R + 3.2);
      this.courseGroup.add(this.caveLightningLight);
    }

    // Outer Mountain Shell + Portal Seals
    const outerPos = [], outerCol = [], outerUv = [];
    const rockOut = new THREE.Color(biome.rockOuterColor);
    const capCol = new THREE.Color(biome.rockCapColor);

    const outerPoint = (a, u) => {
      const s = sampleCourse(course, a);
      const t = (a - caveStart) / (caveEnd - caveStart);
      const archEnvelope = 0.54 + 0.46 * Math.sin(t * Math.PI);
      const peakNoise = Math.sin(t * 11.0 + u * 2.5) * 0.65 + Math.cos(t * 19.0 - u * 4.0) * 0.42;
      const outW = (halfW + 1.9) * (0.85 + 0.25 * Math.sin(t * Math.PI));
      const outH = (crownH + 3.1) * archEnvelope + peakNoise * Math.sin(u);
      const zLat = Math.cos(u) * outW;
      const h = Math.max(0.0, Math.sin(u) * outH);
      const baseDrop = (1.0 - Math.min(1.0, Math.sin(u) * 3.5)) * 1.35;
      const r = PLANET_R + s.elev - 0.28 - baseDrop + h;
      return {
        pt: s.U.clone().multiplyScalar(r).addScaledVector(s.B_banked, zLat),
        isCap: Math.sin(u) > 0.72 && t > 0.15 && t < 0.85,
      };
    };

    const pushOuterTri = (o1, o2, o3, uv1, uv2, uv3) => {
      const p1 = o1.pt, p2 = o2.pt, p3 = o3.pt;
      outerPos.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z);
      outerUv.push(uv1[0], uv1[1], uv2[0], uv2[1], uv3[0], uv3[1]);
      for (const o of [o1, o2, o3]) {
        const c = o.isCap ? capCol : rockOut;
        outerCol.push(c.r, c.g, c.b);
      }
    };

    for (let i = 0; i < lenSegs; i++) {
      const t0 = i / lenSegs, t1 = (i + 1) / lenSegs;
      const a0 = caveStart + (caveEnd - caveStart) * t0;
      const a1 = caveStart + (caveEnd - caveStart) * t1;
      for (let j = 0; j < archSegs; j++) {
        const v0 = j / archSegs, v1 = (j + 1) / archSegs;
        const u0 = Math.PI * v0, u1 = Math.PI * v1;
        const o00 = outerPoint(a0, u0), o10 = outerPoint(a1, u0);
        const o01 = outerPoint(a0, u1), o11 = outerPoint(a1, u1);
        pushOuterTri(o00, o11, o01, [t0, v0], [t1, v1], [t0, v1]);
        pushOuterTri(o00, o10, o11, [t0, v0], [t1, v0], [t1, v1]);
      }
    }

    for (const endAng of [caveStart, caveEnd]) {
      const isStart = endAng === caveStart;
      for (let j = 0; j < archSegs; j++) {
        const v0 = j / archSegs, v1 = (j + 1) / archSegs;
        const u0 = Math.PI * v0, u1 = Math.PI * v1;
        const in0 = { pt: borePoint(endAng, Math.max(0, u0)), isCap: false };
        const in1 = { pt: borePoint(endAng, Math.min(Math.PI, u1)), isCap: false };
        const out0 = outerPoint(endAng, u0), out1 = outerPoint(endAng, u1);
        if (isStart) {
          pushOuterTri(in0, out0, out1, [0, v0], [0.2, v0], [0.2, v1]);
          pushOuterTri(in0, out1, in1, [0, v0], [0.2, v1], [0, v1]);
        } else {
          pushOuterTri(in0, out1, out0, [1, v0], [0.8, v1], [0.8, v0]);
          pushOuterTri(in0, in1, out1, [1, v0], [1, v1], [0.8, v1]);
        }
      }
    }

    const caveOuterGeo = new THREE.BufferGeometry();
    caveOuterGeo.setAttribute('position', new THREE.Float32BufferAttribute(outerPos, 3));
    caveOuterGeo.setAttribute('color', new THREE.Float32BufferAttribute(outerCol, 3));
    caveOuterGeo.setAttribute('uv', new THREE.Float32BufferAttribute(outerUv, 2));
    caveOuterGeo.computeVertexNormals();

    const caveOuterMat = new THREE.MeshStandardMaterial({
      map: this.tex.caveAlbedo,
      bumpMap: this.tex.caveBump,
      bumpScale: 0.22,
      vertexColors: true,
      roughness: 0.90,
      metalness: 0.02,
      flatShading: false,
      side: THREE.DoubleSide,
    });
    const caveOuterMesh = new THREE.Mesh(caveOuterGeo, caveOuterMat);
    caveOuterMesh.castShadow = false;
    caveOuterMesh.receiveShadow = true;
    this.courseGroup.add(caveOuterMesh);

    // Interior Side Boulders
    const boulderGeo = new THREE.DodecahedronGeometry(0.55, 0);
    const boulderMat = new THREE.MeshStandardMaterial({ color: biome.rockOuterColor, roughness: 0.90, flatShading: true });
    const boulderCount = 24;
    const caveBoulders = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderCount);
    caveBoulders.receiveShadow = true;
    for (let i = 0; i < boulderCount; i++) {
      const a = caveStart + 2 * DEG + ((caveEnd - caveStart - 4 * DEG) * (i + rng() * 0.6)) / boulderCount;
      const s = sampleCourse(course, a);
      const side = i % 2 === 0 ? 1 : -1;
      const latZ = side * (3.55 + rng() * 0.65);
      const sc = 0.8 + rng() * 0.85;
      caveBoulders.setMatrixAt(
        i,
        makeSplineMatrix(s, 0.25 * sc, latZ, sc * 1.1, sc * 0.85, sc, new THREE.Euler(rng() * 3, rng() * 3, rng() * 3))
      );
    }
    caveBoulders.instanceMatrix.needsUpdate = true;
    this.courseGroup.add(caveBoulders);

    // Glowing Cave Crystals & Ceiling Icicles
    const crystalGeo = mergeColoredGeometries([
      new THREE.CylinderGeometry(0.02, 0.20, 0.86, 6).translate(0, 0.43, 0),
      new THREE.CylinderGeometry(0.015, 0.13, 0.56, 5).rotateZ(0.35).translate(0.14, 0.28, 0.07),
    ]);
    this.crystalMat = new THREE.MeshStandardMaterial({
      color: biome.crystalColor,
      emissive: biome.crystalColor,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.25,
      flatShading: true,
    });
    const crystalCount = course.cave.icicles ? 28 : 22;
    const caveCrystals = new THREE.InstancedMesh(crystalGeo, this.crystalMat, crystalCount);
    for (let i = 0; i < crystalCount; i++) {
      const a = caveStart + 2 * DEG + ((caveEnd - caveStart - 4 * DEG) * (i + 0.3)) / crystalCount;
      const s = sampleCourse(course, a);
      const isCeilingIcicle = course.cave.icicles && i % 3 === 0;
      if (isCeilingIcicle) {
        const latZ = (rng() - 0.5) * 4.2;
        const sc = 0.8 + rng() * 0.55;
        caveCrystals.setMatrixAt(i, makeSplineMatrix(s, crownH - 0.45, latZ, sc, sc, sc, new THREE.Euler(Math.PI, rng() * 2, 0)));
      } else {
        const side = i % 2 === 0 ? 1 : -1;
        const h = 0.85 + rng() * 2.8;
        const latZ = side * (halfW - 0.55 - Math.max(0, h - 2.3) * 0.35);
        const tilt = side * (0.58 + rng() * 0.32);
        const sc = 0.72 + rng() * 0.55;
        caveCrystals.setMatrixAt(i, makeSplineMatrix(s, h, latZ, sc, sc, sc, new THREE.Euler(tilt, rng() * 2, 0)));
      }
    }
    caveCrystals.instanceMatrix.needsUpdate = true;
    this.courseGroup.add(caveCrystals);

    // Swooping Animated Cave Bats (swept V-wings!)
    const batBodyGeo = mergeColoredGeometries([
      paintGeometry(new THREE.SphereGeometry(0.14, 8, 6).scale(1.25, 0.9, 0.85), '#26212e'),
      paintGeometry(new THREE.ConeGeometry(0.055, 0.14, 5).translate(-0.04, 0.14, 0.06), '#3a3047'),
      paintGeometry(new THREE.ConeGeometry(0.055, 0.14, 5).translate(-0.04, 0.14, -0.06), '#3a3047'),
      paintGeometry(new THREE.SphereGeometry(0.032, 6, 4).translate(0.14, 0.04, 0.05), '#ffe066'),
      paintGeometry(new THREE.SphereGeometry(0.032, 6, 4).translate(0.14, 0.04, -0.05), '#ffe066'),
    ]);
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(0.12, 0.24);
    wingShape.lineTo(-0.06, 0.44);
    wingShape.lineTo(-0.18, 0.32);
    wingShape.lineTo(-0.14, 0.16);
    wingShape.lineTo(-0.22, 0.04);
    wingShape.closePath();
    const wR = new THREE.ExtrudeGeometry(wingShape, { depth: 0.025, bevelEnabled: false });
    wR.rotateX(Math.PI / 2);
    const wL = wR.clone();
    wL.scale(1, 1, -1);
    const batWingGeo = mergeColoredGeometries([
      paintGeometry(wR, '#3b3248'),
      paintGeometry(wL, '#3b3248'),
    ]);

    const batMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.6,
      emissive: 0x1a1426,
      emissiveIntensity: 0.35,
    });
    const batCount = 10;
    this.batBodyInstanced = new THREE.InstancedMesh(batBodyGeo, batMat, batCount);
    this.batWingInstanced = new THREE.InstancedMesh(batWingGeo, batMat, batCount);
    this.batBodyInstanced.frustumCulled = false;
    this.batWingInstanced.frustumCulled = false;

    this.caveBats = [];
    for (let i = 0; i < batCount; i++) {
      this.caveBats.push({
        baseS: caveStart + 6 * DEG + ((caveEnd - caveStart - 12 * DEG) * i) / batCount,
        phase: i * 1.37,
        speed: 1.6 + (i % 3) * 0.45,
        baseH: 1.85 + (i % 4) * 0.48,
        scatter: 0,
      });
    }
    this.courseGroup.add(this.batBodyInstanced, this.batWingInstanced);
  }

  scatterCaveBats() {
    for (const b of this.caveBats) b.scatter = 1.0;
  }

  _buildWarpAndSpaceRamp(biome, course) {
    const s0 = sampleCourse(course, 0);
    const portalGroup = new THREE.Group();
    const pm = makeSplineMatrix(s0, 0, 0);
    portalGroup.position.setFromMatrixPosition(pm);
    portalGroup.quaternion.setFromRotationMatrix(pm);

    const archGeo = new THREE.TorusGeometry(4.2, 0.34, 8, 22, Math.PI);
    const archMat = new THREE.MeshStandardMaterial({
      color: 0xe8eff8,
      roughness: 0.28,
      metalness: 0.45,
      transparent: true,
      opacity: 1.0,
    });
    const archMesh = new THREE.Mesh(archGeo, archMat);
    archMesh.rotation.y = Math.PI / 2;
    archMesh.position.y = 0.2;
    portalGroup.add(archMesh);

    const ringGeo = new THREE.TorusGeometry(3.75, 0.16, 8, 22, Math.PI);
    this.portalGlowMat = new THREE.MeshStandardMaterial({
      color: biome.portalColor,
      emissive: biome.portalColor,
      emissiveIntensity: 0.55,
      roughness: 0.2,
      transparent: true,
      opacity: 1.0,
    });
    const ringMesh = new THREE.Mesh(ringGeo, this.portalGlowMat);
    ringMesh.rotation.y = Math.PI / 2;
    ringMesh.position.y = 0.2;
    portalGroup.add(ringMesh);
    this.courseGroup.add(portalGroup);
    this.overheadArches.push({
      obj: portalGroup,
      mats: [archMat, this.portalGlowMat],
      localPos: s0.U.clone().multiplyScalar(PLANET_R + s0.elev + 2.1),
      radius: 4.2,
      lastVis: 1,
      lastWorldPos: new THREE.Vector3(),
    });

    this.launchChevronMat = new THREE.MeshStandardMaterial({
      color: biome.portalColor,
      emissive: biome.portalColor,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    const chevParts = [];
    for (let i = 0; i < 4; i++) {
      const a = SPACE_LAUNCH_START + (SPACE_LAUNCH_LIP - SPACE_LAUNCH_START) * (0.2 + i * 0.22);
      const s = sampleCourse(course, a);
      const cm = makeSplineMatrix(s, 0.06, 0);
      const strip = new THREE.BoxGeometry(0.65, 0.07, 3.4);
      strip.applyMatrix4(cm);
      chevParts.push(strip);
      if (i === 3) {
        for (const pz of [-2.9, 2.9]) {
          const pylon = new THREE.CylinderGeometry(0.22, 0.30, 1.8, 8);
          pylon.translate(0, 0.9, pz);
          pylon.applyMatrix4(cm);
          chevParts.push(pylon);
        }
      }
    }
    const chevMesh = new THREE.Mesh(mergeColoredGeometries(chevParts), this.launchChevronMat);
    this.courseGroup.add(chevMesh);
  }

  /**
   * Kid-readable glowing skill-jump launch zones on EVERY jump ramp!
   * Zero text: glowing launch strip + 3 forward chevron arrows + twin lip beacons
   * + animated pulsing vertical launch arch ring that flares bright gold-green in the sweet spot!
   */
  _buildJumpLaunchCues(biome, course) {
    const padParts = [];
    this.jumpCueRingData = [];

    for (let i = 0; i < course.ramps.length; i++) {
      const r = course.ramps[i];
      if (r.isSpaceLaunch) continue;

      const cueStart = r.lip - LAUNCH_CUE_DEG * DEG;
      // 3 bold glowing chevron arrow strips painted cleanly across the sweet spot
      for (let k = 0; k < 3; k++) {
        const t = 0.16 + k * 0.34;
        const a = cueStart + (r.lip - cueStart) * t;
        const s = sampleCourse(course, a);
        const m = makeSplineMatrix(s, 0.065, 0);
        // V-shaped forward pointing chevron neatly inset within track width!
        const leftBar = new THREE.BoxGeometry(0.50, 0.06, 1.32);
        leftBar.rotateY(0.46);
        leftBar.translate(0, 0, -0.56);
        leftBar.applyMatrix4(m);
        padParts.push(paintGeometry(leftBar, k === 2 ? '#ffe033' : '#3ef5c5'));

        const rightBar = new THREE.BoxGeometry(0.50, 0.06, 1.32);
        rightBar.rotateY(-0.46);
        rightBar.translate(0, 0, 0.56);
        rightBar.applyMatrix4(m);
        padParts.push(paintGeometry(rightBar, k === 2 ? '#ffe033' : '#3ef5c5'));
      }

      // Twin glowing launch posts flanking the ramp lip
      const lipS = sampleCourse(course, r.lip - 0.5 * DEG);
      const lipM = makeSplineMatrix(lipS, 0.0, 0);
      for (const pz of [-2.72, 2.72]) {
        const post = new THREE.CylinderGeometry(0.16, 0.24, 1.55, 8);
        post.translate(0, 0.78, pz);
        post.applyMatrix4(lipM);
        padParts.push(paintGeometry(post, '#ffd426'));

        const orb = new THREE.OctahedronGeometry(0.32, 0);
        orb.translate(0, 1.65, pz);
        orb.applyMatrix4(lipM);
        padParts.push(paintGeometry(orb, '#3ef5c5'));
      }

      this.jumpCueRingData.push({
        rampIndex: i,
        ramp: r,
        samp: lipS,
        lastVis: 1,
        lastWorldPos: new THREE.Vector3(),
      });
    }

    if (padParts.length) {
      this.jumpCuePadMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        emissive: new THREE.Color('#ffd426'),
        emissiveIntensity: 0.95,
        roughness: 0.2,
      });
      const padMesh = new THREE.Mesh(mergeColoredGeometries(padParts), this.jumpCuePadMat);
      this.courseGroup.add(padMesh);
    }

    if (this.jumpCueRingData.length) {
      const archGeo = new THREE.TorusGeometry(2.75, 0.16, 8, 22, Math.PI);
      archGeo.rotateY(Math.PI / 2);
      const archMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.92,
      });
      this.jumpCueRingInstanced = new THREE.InstancedMesh(archGeo, archMat, this.jumpCueRingData.length);
      this.jumpCueRingInstanced.frustumCulled = false;
      this.courseGroup.add(this.jumpCueRingInstanced);
    }
  }

  _buildFoliage(biome, course, minSplineDist) {
    // Skip generic surface trees/rocks on non-sphere, gas/ice-giant & cosmic worlds so their signature topologies shine!
    if (
      biome.worldShape === 'solarCorona' ||
      biome.worldShape === 'ringCore' ||
      biome.worldShape === 'asteroidArchipelago' ||
      biome.worldShape === 'nebulaFilaments' ||
      biome.worldShape === 'singularityDisk' ||
      biome.worldShape === 'pulsarCore' ||
      biome.worldShape === 'stormSphere' ||
      biome.worldShape === 'tiltedIceSphere' ||
      biome.worldShape === 'waveSphere'
    ) {
      return;
    }

    const rng = mulberry32(2026 + this.biomeIndex * 101);
    const treeCount = biome.propStyle === 'leafy' ? 44 : 34;

    let crownGeo;
    if (biome.propStyle === 'leafy') {
      // Smooth painterly 4-lobe rounded trees (144 tris/tree -> keeps Earth comfortably under 45k tris!)
      crownGeo = mergeColoredGeometries([
        paintGeometry(new THREE.SphereGeometry(1.14, 6, 4).translate(0, 1.64, 0), biome.foliageColor, 0.03, rng),
        paintGeometry(new THREE.SphereGeometry(0.84, 6, 4).translate(0.66, 1.34, 0.36), biome.foliageAltColor, 0.03, rng),
        paintGeometry(new THREE.SphereGeometry(0.80, 6, 4).translate(-0.62, 1.42, -0.34), biome.foliageAltColor, 0.03, rng),
        paintGeometry(new THREE.SphereGeometry(0.74, 6, 4).translate(0.08, 2.18, -0.18), biome.foliageAltColor, 0.03, rng),
      ]);
    } else if (biome.propStyle === 'pine') {
      crownGeo = mergeColoredGeometries([
        paintGeometry(new THREE.ConeGeometry(1.05, 1.30, 8).translate(0, 1.15, 0), biome.foliageColor),
        paintGeometry(new THREE.ConeGeometry(0.78, 1.20, 8).translate(0, 1.85, 0), biome.foliageAltColor),
        paintGeometry(new THREE.ConeGeometry(0.50, 1.00, 8).translate(0, 2.50, 0), '#ffffff'),
      ]);
    } else if (biome.propStyle === 'volcano') {
      crownGeo = mergeColoredGeometries([
        paintGeometry(new THREE.CylinderGeometry(0.32, 1.08, 1.55, 7).translate(0, 0.76, 0), biome.rockOuterColor),
        paintGeometry(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 7).translate(0, 1.55, 0), biome.foliageColor),
      ]);
    } else if (biome.propStyle === 'mesa') {
      crownGeo = mergeColoredGeometries([
        paintGeometry(new THREE.CylinderGeometry(0.90, 1.25, 1.55, 7).translate(0, 0.78, 0), biome.foliageColor),
        paintGeometry(new THREE.CylinderGeometry(0.58, 0.76, 0.72, 7).translate(0.25, 1.68, 0.12), biome.foliageAltColor),
      ]);
    } else if (biome.propStyle === 'crater') {
      // Authentic 3D raised crater-rim bowls + flanking moon boulders (much richer lunar/planetary detail!)
      const rim = new THREE.TorusGeometry(1.18, 0.24, 6, 12);
      rim.rotateX(Math.PI / 2);
      rim.translate(0, 0.14, 0);
      crownGeo = mergeColoredGeometries([
        paintGeometry(rim, biome.rockCapColor),
        paintGeometry(new THREE.DodecahedronGeometry(0.42, 0).translate(0.95, 0.30, 0.45), biome.rockOuterColor),
      ]);
    } else if (biome.propStyle === 'plasma' || biome.propStyle === 'storm') {
      crownGeo = mergeColoredGeometries([
        paintGeometry(new THREE.OctahedronGeometry(0.58, 0).scale(0.8, 1.8, 0.8).translate(0, 1.0, 0), biome.foliageColor),
        paintGeometry(new THREE.OctahedronGeometry(0.42, 0).scale(0.8, 1.5, 0.8).rotateZ(0.35).translate(0.42, 0.72, 0.15), biome.foliageAltColor),
      ]);
    } else {
      // Crystal spires
      crownGeo = mergeColoredGeometries([
        paintGeometry(new THREE.ConeGeometry(0.46, 2.05, 6).translate(0, 1.0, 0), biome.crystalColor),
        paintGeometry(new THREE.ConeGeometry(0.32, 1.40, 6).rotateZ(0.38).translate(0.35, 0.70, 0.18), biome.foliageAltColor),
        paintGeometry(new THREE.ConeGeometry(0.28, 1.20, 6).rotateZ(-0.35).translate(-0.32, 0.60, -0.15), biome.crystalColor),
      ]);
    }

    const showTrunks = biome.propStyle === 'leafy';
    let trunkInstanced = null;
    if (showTrunks) {
      const trunkGeo = new THREE.CylinderGeometry(0.21, 0.32, 1.40, 7).translate(0, 0.68, 0);
      const trunkMat = new THREE.MeshStandardMaterial({ color: biome.trunkColor, roughness: 0.88 });
      trunkInstanced = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
      trunkInstanced.receiveShadow = true;
    }

    const isGlowingProp = biome.propStyle === 'plasma' || biome.propStyle === 'crystal';
    const foliageMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      bumpMap: this.tex.foliageBump,
      bumpScale: 0.08,
      emissive: isGlowingProp ? new THREE.Color(biome.crystalColor) : new THREE.Color(0x000000),
      emissiveIntensity: isGlowingProp ? 0.35 : 0.0,
      roughness: isGlowingProp ? 0.32 : 0.76,
      flatShading: biome.propStyle !== 'leafy',
    });
    this.foliageInstanced = new THREE.InstancedMesh(crownGeo, foliageMat, treeCount);
    // Keep hero bike & bridge shadows crisp while saving ~25k shadow-pass triangles on instanced background foliage!
    this.foliageInstanced.castShadow = false;
    this.foliageInstanced.receiveShadow = true;

    const pondSamp = course.pond ? sampleCourse(course, course.pond.center) : null;
    const pondRad = course.pond ? course.pond.radius * 1.65 : 0;
    const pondPos = pondSamp ? pondSamp.U.clone().multiplyScalar(PLANET_R).addScaledVector(pondSamp.B, course.pond.sideOffset * 1.65) : null;

    const up = new THREE.Vector3(0, 1, 0);
    const dir = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const m = new THREE.Matrix4();

    let placed = 0;
    let attempts = 0;
    this.treeBaseMatrices = [];
    while (placed < treeCount && attempts < 1400) {
      attempts++;
      const ang = rng() * TWO_PI;
      // Concentrate foliage in a lush scenic corridor flanking BOTH sides of the curving road!
      const lat = (rng() * 2 - 1) * 0.85;
      dir.set(Math.sin(ang) * Math.cos(lat), Math.cos(ang) * Math.cos(lat), Math.sin(lat)).normalize();

      const info = minSplineDist(dir);
      if (info.dist < 6.4 || (info.nearCave && info.dist < 9.8)) continue;
      if (biome.id === 'mars' && info.a >= 122 * DEG && info.a <= 246 * DEG && info.dist < 11.0) continue;
      if (biome.id === 'pluto' && info.a >= 18 * DEG && info.a <= 160 * DEG) continue;
      if (pondPos && dir.clone().multiplyScalar(PLANET_R).distanceTo(pondPos) < (pondRad + 1.8)) continue;

      const isSculptedNonSphere = biome.worldShape === 'cometNucleus' || biome.worldShape === 'potatoMoon' || biome.worldShape === 'eggDwarf';
      const surfR = isSculptedNonSphere ? (PLANET_R - 1.2) : (PLANET_R + info.elev - 0.18);
      const pos = dir.clone().multiplyScalar(surfR);
      q.setFromUnitVectors(up, dir);
      const spinQ = new THREE.Quaternion().setFromAxisAngle(dir, rng() * TWO_PI);
      q.premultiply(spinQ);

      const scale = 1.15 + rng() * 0.85;
      m.compose(pos, q, new THREE.Vector3(scale, scale, scale));
      if (trunkInstanced) trunkInstanced.setMatrixAt(placed, m);
      this.foliageInstanced.setMatrixAt(placed, m);
      this.treeBaseMatrices.push({ pos: pos.clone(), q: q.clone(), scale, phase: rng() * TWO_PI, sway: showTrunks });
      placed++;
    }
    this.foliageInstanced.count = placed;
    this.foliageInstanced.instanceMatrix.needsUpdate = true;
    if (trunkInstanced) {
      trunkInstanced.count = placed;
      trunkInstanced.instanceMatrix.needsUpdate = true;
      this.courseGroup.add(trunkInstanced);
    }
    this.courseGroup.add(this.foliageInstanced);

    // Scattered Rocks / Craters
    const rockGeo = new THREE.DodecahedronGeometry(0.75, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: biome.rockOuterColor, roughness: 0.9, flatShading: true });
    const rockInstanced = new THREE.InstancedMesh(rockGeo, rockMat, 28);
    let rPlaced = 0;
    for (let i = 0; i < 200 && rPlaced < 28; i++) {
      const ang = rng() * TWO_PI;
      const lat = (rng() * 2 - 1) * 0.85;
      dir.set(Math.sin(ang) * Math.cos(lat), Math.cos(ang) * Math.cos(lat), Math.sin(lat)).normalize();
      const info = minSplineDist(dir);
      if (info.dist < 5.8) continue;
      if (biome.id === 'pluto' && info.a >= 18 * DEG && info.a <= 160 * DEG) continue;
      const isSculptedNonSphere2 = biome.worldShape === 'cometNucleus' || biome.worldShape === 'potatoMoon' || biome.worldShape === 'eggDwarf';
      const surfR = isSculptedNonSphere2 ? (PLANET_R - 1.2) : (PLANET_R + info.elev - 0.16);
      const pos = dir.clone().multiplyScalar(surfR);
      q.setFromUnitVectors(up, dir);
      const s = 0.65 + rng() * 0.85;
      m.compose(pos, q, new THREE.Vector3(s * 1.2, s * 0.75, s));
      rockInstanced.setMatrixAt(rPlaced++, m);
    }
    rockInstanced.count = rPlaced;
    rockInstanced.instanceMatrix.needsUpdate = true;
    this.courseGroup.add(rockInstanced);

    // Wildflowers on Earth (lean geometry -> <500 tris total!)
    if (biome.id === 'earth') {
      const tuftGeo = mergeColoredGeometries([
        paintGeometry(new THREE.ConeGeometry(0.24, 0.72, 4).translate(0, 0.34, 0), biome.foliageAltColor),
        paintGeometry(new THREE.OctahedronGeometry(0.16, 0).translate(0.12, 0.70, 0), '#ffd43b'),
      ]);
      const tuftMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
      const tuftInstanced = new THREE.InstancedMesh(tuftGeo, tuftMat, 40);
      let tPlaced = 0;
      for (let i = 0; i < 240 && tPlaced < 40; i++) {
        const ang = rng() * TWO_PI;
        const lat = (rng() * 2 - 1) * 0.82;
        dir.set(Math.sin(ang) * Math.cos(lat), Math.cos(ang) * Math.cos(lat), Math.sin(lat)).normalize();
        if (minSplineDist(dir).dist < 4.5) continue;
        const pos = dir.clone().multiplyScalar(PLANET_R - 0.08);
        q.setFromUnitVectors(up, dir);
        const s = 0.75 + rng() * 0.75;
        m.compose(pos, q, new THREE.Vector3(s, s, s));
        tuftInstanced.setMatrixAt(tPlaced++, m);
      }
      tuftInstanced.count = tPlaced;
      tuftInstanced.instanceMatrix.needsUpdate = true;
      this.courseGroup.add(tuftInstanced);
    }
  }

  scatterBirds() {
    for (const b of this.birds) b.scatter = 1.0;
  }

  setBiome(index) {
    this.rebuildForCourse(index);
  }

  setTimeMood(moodKey) {
    if (TIME_MOODS[moodKey]) this.timeMoodKey = moodKey;
  }

  _segmentDist(p, a, b) {
    const ab = new THREE.Vector3().subVectors(b, a);
    const lenSq = ab.lengthSq();
    if (lenSq < 1e-6) return { dist: p.distanceTo(a), t: 0 };
    const ap = new THREE.Vector3().subVectors(p, a);
    const t = Math.max(0, Math.min(1, ap.dot(ab) / lenSq));
    const closest = a.clone().addScaledVector(ab, t);
    return { dist: p.distanceTo(closest), t };
  }

  getOccludingCloudCount(cameraPos, vehicleWorldPos) {
    if (!this.cloudInstanced.visible) return 0;
    const cp = new THREE.Vector3();
    let count = 0;
    for (const c of this.cloudData) {
      if (c.opacity <= 0.02) continue;
      cp.set(c.x, c.y, c.z);
      const { dist, t } = this._segmentDist(cp, cameraPos, vehicleWorldPos);
      if (t >= 0.0 && t <= 1.02 && dist < 11.0) count++;
    }
    return count;
  }

  getOccludingCounts(cameraPos, vehicleWorldPos, vehicleUp = null) {
    const clouds = this.getOccludingCloudCount(cameraPos, vehicleWorldPos);
    if (!cameraPos || !vehicleWorldPos) return { clouds, arches: 0, props: 0 };
    const rc = vehicleWorldPos.clone();
    if (vehicleUp) rc.addScaledVector(vehicleUp, 1.1);
    else rc.y += 1.1;

    let arches = 0;
    for (const a of this.overheadArches) {
      if (a.lastVis > 0.05 && isOccludingRiderSightline(a.lastWorldPos, cameraPos, rc, a.radius)) arches++;
    }
    for (const jc of this.jumpCueRingData) {
      if (jc.lastVis > 0.05 && isOccludingRiderSightline(jc.lastWorldPos, cameraPos, rc, 2.9)) arches++;
    }
    let props = 0;
    for (const p of this.props) {
      if (p.lastVis > 0.05 && isOccludingRiderSightline(p.lastWorldPos, cameraPos, rc, 0.85)) props++;
    }
    return { clouds, arches, props };
  }

  update(dt, time, planetQuat, caveFactor, cameraPos = null, vehicleWorldPos = null, spaceJumpInfo = null, vehicleAngle = 0, vehicleUp = null) {
    if (planetQuat) this.planetGroup.quaternion.copy(planetQuat);
    this.worldFxGroup.position.copy(this.planetGroup.position);
    this.worldFxGroup.scale.copy(this.planetGroup.scale);

    const biome = BIOMES[this.biomeIndex];
    const course = getCourse(this.biomeIndex);
    const mood = TIME_MOODS[this.timeMoodKey];

    const isSpaceJump = !!(spaceJumpInfo && spaceJumpInfo.active);
    const spaceBlend = isSpaceJump ? Math.sin(Math.min(1, spaceJumpInfo.progress) * Math.PI) : 0;
    const caveDim = 1.0 - caveFactor * 0.92;

    const zenith = new THREE.Color(biome.skyZenith);
    const horizon = new THREE.Color(biome.skyHorizon);
    if (mood.zenithTint && !biome.alwaysStarry) {
      zenith.lerp(new THREE.Color(mood.zenithTint), mood.id === 'night' ? 0.85 : 0.62);
    }
    if (mood.horizonTint && !biome.alwaysStarry) {
      horizon.lerp(new THREE.Color(mood.horizonTint), mood.id === 'night' ? 0.85 : 0.68);
    }
    if (spaceBlend > 0) {
      zenith.lerp(new THREE.Color('#060a22'), spaceBlend * 0.94);
      horizon.lerp(new THREE.Color('#13204f'), spaceBlend * 0.90);
    }
    this.skyUniforms.uZenith.value.copy(zenith);
    this.skyUniforms.uHorizon.value.copy(horizon);
    this.skyUniforms.uTime.value = time;
    this.skyUniforms.uSkyMode.value = isSpaceJump ? 0.0
      : biome.id === 'jupiter' ? 1.0
      : biome.id === 'nebula' ? 2.0
      : biome.id === 'venus' ? 3.0
      : biome.id === 'sun' ? 4.0
      : 0.0;

    const sunCol = new THREE.Color(biome.sunColor);
    if (mood.sunTint && !biome.alwaysStarry) sunCol.lerp(new THREE.Color(mood.sunTint), 0.72);
    this.skyUniforms.uSunColor.value.copy(sunCol);
    this.sunLight.color.copy(sunCol);
    this.sunLight.intensity = mood.sunIntensity * caveDim;
    this.sunLight.position.set(18, PLANET_R + 14 + mood.sunElev * 16, 16);
    this.skyUniforms.uSunDir.value.copy(this.sunLight.position).sub(this.sunLight.target.position).normalize();

    this.hemiLight.color.set(biome.hemiSky);
    this.hemiLight.groundColor.set(biome.hemiGround);
    this.hemiLight.intensity = Math.max(0.32, mood.hemiIntensity * (1.0 - caveFactor * 0.64));
    this.rimLight.intensity = 0.42 * caveDim;

    // Stars & backdrop clouds
    this.starMat.opacity = (biome.alwaysStarry || isSpaceJump) ? 0.96 : mood.starOpacity;
    this.starPoints.visible = this.starMat.opacity > 0.04 && caveFactor < 0.85;

    const isRocket = biome.skyFriend === 'rocket';
    this.biplaneMesh.visible = !isRocket && !isSpaceJump;
    this.rocketMesh.visible = isRocket && !isSpaceJump;
    this.birdInstanced.visible = !isRocket && !isSpaceJump;

    // Clouds (pure white on Earth, golden haze on Venus/Jupiter/Titan, colorful cosmic clouds on Nebula)
    const showClouds = biome.cloudsMode !== 'none' && !isSpaceJump && caveFactor < 0.88;
    this.cloudInstanced.visible = showClouds;
    if (showClouds) {
      let topHex = '#ffffff';
      let botHex = mood.id === 'sunset' ? '#ffd9b8' : mood.id === 'night' ? '#8ea4db' : '#e6f3ff';
      if (biome.cloudsMode === 'venus') {
        topHex = '#fff0c2';
        botHex = '#f5be6b';
      } else if (biome.cloudsMode === 'nebula') {
        topHex = '#f5a3ff';
        botHex = '#66d9ff';
      }
      const bright = biome.cloudsMode === 'white' ? mood.cloudBrightness : 1.0;
      this.cloudUniforms.uTopColor.value.set(topHex).multiplyScalar(bright);
      this.cloudUniforms.uBottomColor.value.set(botHex).multiplyScalar(bright);
      this.cloudUniforms.uSunDir.value.copy(this.sunLight.position).normalize();

      const cm = new THREE.Matrix4();
      const cq = new THREE.Quaternion();
      const cs = new THREE.Vector3();
      const cp = new THREE.Vector3();
      const cCenter = new THREE.Vector3();
      let ci = 0;

      for (const c of this.cloudData) {
        c.x = c.xBase + Math.sin(time * 0.08 * Math.abs(c.speed) + c.phase) * 7.5;
        cCenter.set(c.x, c.y, c.z);

        let opacity = biome.cloudsMode === 'nebula' ? 0.72 : 1.0;
        if (cameraPos && vehicleWorldPos) {
          const { dist, t } = this._segmentDist(cCenter, cameraPos, vehicleWorldPos);
          if (t >= -0.05 && t <= 1.08) {
            if (dist < 11.5) opacity = 0.0;
            else if (dist < 16.5) opacity *= (dist - 11.5) / 5.0;
          }
        }
        c.opacity = opacity;

        for (const p of c.puffs) {
          cp.set(c.x + p.dx, c.y + p.dy, c.z + p.dz);
          const scMult = opacity < 0.02 ? 0.0 : 1.0;
          cs.set(p.s * 1.18 * scMult, p.s * 0.78 * scMult, p.s * scMult);
          cm.compose(cp, cq, cs);
          this.cloudInstanced.setMatrixAt(ci, cm);
          this.cloudOpacityAttr.setX(ci, opacity);
          ci++;
        }
      }
      this.cloudInstanced.instanceMatrix.needsUpdate = true;
      this.cloudOpacityAttr.needsUpdate = true;
    }

    // Update special shader uniforms (rings, accretion disk, polar auroras) with exact camera/vehicle sightline!
    for (const u of this.specialUniforms) {
      if (u.uTime) u.uTime.value = time;
      if (u.uCamPos && cameraPos) u.uCamPos.value.copy(cameraPos);
      if (u.uVehPos && vehicleWorldPos) u.uVehPos.value.copy(vehicleWorldPos);
    }

    // Animate water shimmer
    this.tex.waterAlbedo.offset.x = (time * 0.05) % 1;
    this.tex.waterAlbedo.offset.y = (time * 0.03) % 1;
    this.tex.waterBump.offset.x = (-time * 0.06) % 1;

    // Gentle wind sway on Earth foliage
    if (this.foliageInstanced && this.treeBaseMatrices.length && this.treeBaseMatrices[0].sway) {
      const fm = new THREE.Matrix4();
      const fq = new THREE.Quaternion();
      const swayQ = new THREE.Quaternion();
      const fs = new THREE.Vector3();
      const euler = new THREE.Euler();
      for (let i = 0; i < this.treeBaseMatrices.length; i++) {
        const tm = this.treeBaseMatrices[i];
        const sway = Math.sin(time * 1.9 + tm.phase) * 0.045;
        euler.set(sway, 0, sway * 0.6);
        swayQ.setFromEuler(euler);
        fq.copy(tm.q).multiply(swayQ);
        fs.setScalar(tm.scale);
        fm.compose(tm.pos, fq, fs);
        this.foliageInstanced.setMatrixAt(i, fm);
      }
      this.foliageInstanced.instanceMatrix.needsUpdate = true;
    }

    // Animate Companion Mini-Asteroids (Asteroids world)
    if (this.companionAsteroids && this.companionAstData.length) {
      const am = new THREE.Matrix4();
      const aq = new THREE.Quaternion();
      const as = new THREE.Vector3();
      const ap = new THREE.Vector3();
      for (let i = 0; i < this.companionAstData.length; i++) {
        const a = this.companionAstData[i];
        const ang = a.angle + time * a.speed;
        ap.set(Math.sin(ang) * a.r, Math.cos(ang) * a.r, a.z);
        aq.setFromEuler(new THREE.Euler(time * 0.6 + i, time * 0.4, i));
        as.setScalar(a.s);
        am.compose(ap, aq, as);
        this.companionAsteroids.setMatrixAt(i, am);
      }
      this.companionAsteroids.instanceMatrix.needsUpdate = true;
    }

    // Animate Mars Dust Devils & Jupiter Great Red Spot
    for (const devil of this.dustDevils) {
      const { samp, side } = devil.userData;
      const dm = makeSplineMatrix(samp, 0.0, side + Math.sin(time * 1.4) * 0.5, 1, 1, 1, new THREE.Euler(0, time * 5.2, 0));
      devil.position.setFromMatrixPosition(dm);
      devil.quaternion.setFromRotationMatrix(dm);
    }
    if (this.redSpotMesh) {
      this.redSpotMesh.rotateY(dt * 1.8);
    }
    if (this.skyCompanionGroup) {
      this.skyCompanionGroup.rotation.y = time * 0.08;
    }
    if (this.pulsarBeamsGroup) {
      // Sweep twin pulsar lighthouse beams smoothly around oblique neutron-star spin axis!
      this.pulsarBeamsGroup.rotation.y = time * 1.15;
      this.pulsarBeamsGroup.rotation.z = 0.56 + Math.sin(time * 0.85) * 0.24;
    }
    if (this.speedStripMat) {
      this.speedStripMat.emissiveIntensity = 0.85 + Math.sin(time * 9.0) * 0.35;
    }
    for (const ur of this.updraftRings) {
      const { samp, phase } = ur.userData;
      const cyc = (time * 1.3 + phase) % 1;
      const rm = makeSplineMatrix(samp, 0.3 + cyc * 3.2, 0, 0.75 + cyc * 0.55, 0.75 + cyc * 0.55, 0.75 + cyc * 0.55);
      ur.position.setFromMatrixPosition(rm);
      ur.quaternion.setFromRotationMatrix(rm);
      ur.material.opacity = 0.72 * Math.sin(cyc * Math.PI);
    }
    if (this.caveLightningLight) {
      const flash = Math.sin(time * 7.3) * Math.sin(time * 19.1);
      const activeLightning = biome.id === 'jupiter' || caveFactor > 0.2;
      this.caveLightningLight.intensity = (activeLightning && flash > 0.72) ? 28.0 : 0.0;
    }

    // Sky friend orbit visible overhead in chase view
    this.biplaneAngle += 0.34 * dt;
    const flyer = this.rocketMesh.visible ? this.rocketMesh : this.biplaneMesh;
    flyer.position.set(
      14 + Math.cos(this.biplaneAngle) * 16,
      PLANET_R + 9.5 + Math.sin(this.biplaneAngle * 2) * 1.8,
      Math.sin(this.biplaneAngle) * 14.0
    );
    flyer.rotation.set(0, -this.biplaneAngle + Math.PI / 2, Math.sin(time * 2.5) * 0.12);

    // Circling Birds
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

    // Swooping Cave Bats
    if (this.batBodyInstanced && this.caveBats.length) {
      const bm = new THREE.Matrix4();
      const wm = new THREE.Matrix4();
      const bq = new THREE.Quaternion();
      const wq = new THREE.Quaternion();
      const ws = new THREE.Vector3();
      const bp = new THREE.Vector3();

      for (let i = 0; i < this.caveBats.length; i++) {
        const bat = this.caveBats[i];
        if (bat.scatter > 0) bat.scatter = Math.max(0, bat.scatter - dt * 0.65);
        const t = time * bat.speed + bat.phase;
        const swoopS = bat.baseS + Math.sin(t * 0.65) * 3.5 * DEG;
        const samp = sampleCourse(course, swoopS);
        const lat = Math.sin(t * 1.45) * 2.35;
        const h = bat.baseH + 0.45 + Math.cos(t * 2.1) * 0.55 + bat.scatter * 1.1;

        bp.copy(samp.U).multiplyScalar(PLANET_R + samp.elev + h).addScaledVector(samp.B_banked, lat);
        const basis = new THREE.Matrix4().makeBasis(samp.T, samp.U_banked, samp.B_banked);
        bq.setFromRotationMatrix(basis);
        const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.cos(t * 1.45) * 0.5);
        bq.multiply(yaw);

        bm.compose(bp, bq, new THREE.Vector3(1.15, 1.15, 1.15));
        this.batBodyInstanced.setMatrixAt(i, bm);

        const flapRate = 18 + bat.scatter * 16;
        const flap = 0.4 + Math.abs(Math.sin(time * flapRate + bat.phase)) * 0.85;
        wq.copy(bq);
        ws.set(1.15, 1.15, flap * 1.25);
        wm.compose(bp, wq, ws);
        this.batWingInstanced.setMatrixAt(i, wm);
      }
      this.batBodyInstanced.instanceMatrix.needsUpdate = true;
      this.batWingInstanced.instanceMatrix.needsUpdate = true;
    }

    // Duck & Fish on Earth pond
    if (this.duckMesh && this.duckBaseSamp) {
      const dm = makeSplineMatrix(
        this.duckBaseSamp, 0.04 + Math.sin(time * 3.4) * 0.06, this.duckSide,
        1, 1, 1, new THREE.Euler(Math.sin(time * 2.6) * 0.12, 0, 0)
      );
      this.duckMesh.position.setFromMatrixPosition(dm);
      this.duckMesh.quaternion.setFromRotationMatrix(dm);
    }
    if (this.fishMesh && this.fishBaseSamp) {
      const fishCycle = (time * 0.45) % 1;
      const leap = fishCycle < 0.38 ? Math.sin((fishCycle / 0.38) * Math.PI) * 1.45 : -0.35;
      const fm = makeSplineMatrix(
        this.fishBaseSamp, leap, this.fishSide,
        1, 1, 1, new THREE.Euler(0, 0, fishCycle < 0.19 ? 0.65 : -0.65)
      );
      this.fishMesh.position.setFromMatrixPosition(fm);
      this.fishMesh.quaternion.setFromRotationMatrix(fm);
    }

    // Geyser bubbling rings
    for (const ring of this.geyserRings) {
      const { samp, side, phase } = ring.userData;
      const cyc = (time * 1.2 + phase) % 1;
      const rm = makeSplineMatrix(samp, 0.10 + cyc * 0.75, side, 0.5 + cyc * 0.9, 0.5 + cyc * 0.9, 0.5 + cyc * 0.9);
      ring.position.setFromMatrixPosition(rm);
      ring.quaternion.setFromRotationMatrix(rm);
      ring.material.opacity = 0.85 * (1 - cyc);
    }

    // Tumbling destructible props (with chase-cam sightline fade so passed props never block the lens!)
    const riderCenter = (cameraPos && vehicleWorldPos && !isSpaceJump)
      ? vehicleWorldPos.clone().addScaledVector(vehicleUp || new THREE.Vector3(0, 1, 0), 1.1)
      : null;
    for (const c of this.props) {
      if (c.hit && c.flyT < 1.4) {
        c.flyT += dt * 1.8;
      }
    }
    this._syncProps(cameraPos, riderCenter, planetQuat, this.planetGroup.position);

    // Fade overhead track-spanning arches (Warp Portal, Supersonic Gates, Solar Flares, Mars Canyon Arches)
    // smoothly to opacity=0 / hidden as soon as they pass behind the rider into the camera sightline!
    if (this.overheadArches.length) {
      const tmpW = new THREE.Vector3();
      for (const a of this.overheadArches) {
        let vis = 1.0;
        if (riderCenter && planetQuat) {
          tmpW.copy(a.localPos).applyQuaternion(planetQuat).add(this.planetGroup.position);
          a.lastWorldPos.copy(tmpW);
          vis = computeSightlineVisibility(tmpW, cameraPos, riderCenter, a.radius, true);
        }
        a.lastVis = vis;
        a.obj.visible = vis > 0.03;
        for (const m of a.mats) {
          m.opacity = vis;
        }
      }
    }

    // Campfire flicker
    if (this.campfireFlame && this.campfireLight) {
      const fireScale = 0.85 + Math.sin(time * 17) * 0.18;
      this.campfireFlame.scale.set(fireScale, 0.85 + Math.cos(time * 21) * 0.25, fireScale);
      this.campfireLight.intensity = mood.fireIntensity * (0.85 + Math.sin(time * 19) * 0.18);
    }

    // Crystals, Portal, Launch Chevrons
    if (this.crystalMat) {
      this.crystalMat.emissiveIntensity = 0.45 + caveFactor * 0.52 + (mood.headlightsOn ? 0.4 : 0) + Math.sin(time * 3.2) * 0.12;
    }
    if (this.portalGlowMat) {
      this.portalGlowMat.emissiveIntensity = this.portalPrimed
        ? 1.6 + Math.sin(time * 8) * 0.55
        : 0.48 + Math.sin(time * 3) * 0.15;
    }
    if (this.launchChevronMat) {
      this.launchChevronMat.emissiveIntensity = this.portalPrimed
        ? 1.85 + Math.sin(time * 10) * 0.6
        : 0.55 + Math.sin(time * 3.5) * 0.2;
    }

    // Animate Kid-Readable Glowing Jump Launch Cues (pulses & flares bright gold-green in sweet spot!)
    const cueInfo = !isSpaceJump ? getRampLaunchCueInfo(course, vehicleAngle) : null;
    if (this.jumpCuePadMat) {
      const activeBoost = cueInfo && cueInfo.inSweetSpot ? 2.1 : cueInfo ? 1.05 + cueInfo.approach * 0.6 : 0.85;
      this.jumpCuePadMat.emissiveIntensity = activeBoost + Math.sin(time * (cueInfo && cueInfo.inSweetSpot ? 18 : 7)) * 0.30;
    }
    if (this.jumpCueRingInstanced && this.jumpCueRingData.length) {
      const colIdle = new THREE.Color('#3ef5c5');
      const colApproach = new THREE.Color('#ffd426');
      const colSweet = new THREE.Color('#7dff47');
      const tmpCol = new THREE.Color();
      const tmpW = new THREE.Vector3();
      for (let i = 0; i < this.jumpCueRingData.length; i++) {
        const item = this.jumpCueRingData[i];
        const isTarget = cueInfo && cueInfo.rampIndex === item.rampIndex;
        const inSweet = isTarget && cueInfo.inSweetSpot;
        const app = isTarget ? cueInfo.approach : 0;

        let vis = 1.0;
        if (riderCenter && planetQuat) {
          tmpW.copy(item.samp.U).multiplyScalar(PLANET_R + item.samp.elev + 1.45)
            .applyQuaternion(planetQuat)
            .add(this.planetGroup.position);
          item.lastWorldPos.copy(tmpW);
          vis = computeSightlineVisibility(tmpW, cameraPos, riderCenter, 2.9, true);
        }
        item.lastVis = vis;

        const basePulse = inSweet
          ? 1.14 + Math.sin(time * 20) * 0.10
          : 1.0 + app * 0.10 + Math.sin(time * 5.2 + i * 1.1) * 0.05;
        const pulse = basePulse * vis;
        const rm = makeSplineMatrix(item.samp, 0.12, 0, pulse, pulse, pulse);
        this.jumpCueRingInstanced.setMatrixAt(i, rm);
        if (inSweet) tmpCol.copy(colSweet);
        else tmpCol.copy(colIdle).lerp(colApproach, app);
        this.jumpCueRingInstanced.setColorAt(i, tmpCol);
      }
      this.jumpCueRingInstanced.instanceMatrix.needsUpdate = true;
      if (this.jumpCueRingInstanced.instanceColor) {
        this.jumpCueRingInstanced.instanceColor.needsUpdate = true;
      }
    }

    // Space Jump Preview Globe & Rushing Asteroids
    if (isSpaceJump) {
      const p = spaceJumpInfo.progress;
      this.spacePreviewGroup.visible = spaceJumpInfo.showPreview;
      if (spaceJumpInfo.showPreview && spaceJumpInfo.targetBiome) {
        const tb = spaceJumpInfo.targetBiome;
        const targetMap = this.tex.getTerrainTexture(tb.id);
        if (this.spacePreviewMat.map !== targetMap) {
          this.spacePreviewMat.map = targetMap;
          this.spacePreviewMat.needsUpdate = true;
        }
        this.spacePreviewMat.emissive.set(tb.emissivePlanet || '#000000');
        this.spacePreviewMat.emissiveIntensity = tb.emissivePlanetIntensity || 0;
        this.spacePreviewHaloMat.color.set(tb.portalColor);
        this.spacePreviewRing.visible = !!tb.ringStyle;
        this.spacePreviewRingMat.color.set(tb.iconRing);

        const k = Math.max(0, Math.min(1, p / 0.5));
        const ease = k * k * (3 - 2 * k);
        // Rushes smoothly straight ahead into the chase-cam view toward handoff position (24, PLANET_R - 28, -2) at p = 0.5!
        this.spacePreviewGroup.position.set(82 - ease * 58, PLANET_R + 8 - ease * 14, -14 + ease * 12);
        this.spacePreviewGroup.scale.setScalar(0.32 + ease * 0.85);
        this.spacePreviewGroup.rotation.y = time * 0.55;
      }

      this.asteroidInstanced.visible = true;
      const am = new THREE.Matrix4();
      const aq = new THREE.Quaternion();
      const as = new THREE.Vector3();
      const ap = new THREE.Vector3();
      const ae = new THREE.Euler();
      for (let i = 0; i < this.asteroids.length; i++) {
        const ast = this.asteroids[i];
        const rushX = ((ast.x - p * ast.speed * 3.8 + 64) % 64) - 16;
        ap.set(rushX, ast.y + Math.cos(time * 0.8 + i) * 0.8, ast.z);
        ae.set(ast.rx + time * 1.2, ast.ry + time * 0.9, i);
        aq.setFromEuler(ae);
        as.setScalar(ast.s);
        am.compose(ap, aq, as);
        this.asteroidInstanced.setMatrixAt(i, am);
      }
      this.asteroidInstanced.instanceMatrix.needsUpdate = true;
    } else {
      this.spacePreviewGroup.visible = false;
      this.asteroidInstanced.visible = false;
    }

    // Splashdown Shockwave Ring
    if (this.shockwaveTimer > 0) {
      this.shockwaveTimer = Math.max(0, this.shockwaveTimer - dt);
      const t = 1 - this.shockwaveTimer / 0.72;
      this.shockwaveMesh.scale.setScalar(1.0 + t * 5.6);
      this.shockwaveMat.opacity = 0.88 * (1 - t);
      if (this.shockwaveTimer <= 0) this.shockwaveMesh.visible = false;
    }
  }

  getHeadlightStrength(caveFactor) {
    // STRICT: headlights OFF in daylight on ALL 20 celestial bodies, ON inside caves/tunnels or at night!
    const mood = TIME_MOODS[this.timeMoodKey];
    const base = mood.headlightsOn ? 1.0 : 0.0;
    return Math.max(base, caveFactor);
  }
}
