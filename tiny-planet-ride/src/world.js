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
      const inCave = a >= course.cave.start - 5 * DEG && a <= course.cave.end + 5 * DEG;
      splinePts.push({ a, u: samp.U, elev: samp.elev, inCave });
    }
    const minSplineDist = (unitDir) => {
      let minD = 999;
      let nearCave = false;
      for (let i = 0; i < splinePts.length; i++) {
        const d = unitDir.distanceTo(splinePts[i].u) * PLANET_R;
        if (d < minD) {
          minD = d;
          nearCave = splinePts[i].inCave;
        }
      }
      return { dist: minD, nearCave };
    };

    this._buildPlanetSphere(biome, course, minSplineDist);
    this._buildSplineTrack(biome, course);
    this._buildBridgeAndWater(biome, course);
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
    const planetGeo = new THREE.SphereGeometry(PLANET_R, 56, 38);
    // Rotate sphere UV poles to +/-Z (latitude +/-90 deg) so NO UV pinch ever appears near the driving spline!
    planetGeo.rotateX(Math.PI / 2);
    const pos = planetGeo.attributes.position;
    const v = new THREE.Vector3();
    const pondSamp = course.pond ? sampleCourse(course, course.pond.center) : null;
    const pondRadius = course.pond ? course.pond.radius * 1.65 : 0;
    const pondOffset = course.pond ? course.pond.sideOffset * 1.65 : 0;
    const pondCenterUnit = pondSamp
      ? pondSamp.U.clone().multiplyScalar(PLANET_R).addScaledVector(pondSamp.B, pondOffset).normalize()
      : null;

    const dispAmp = biome.craggyCore ? 1.45 : 0.62;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const unit = v.clone().normalize();
      const { dist: dTrack, nearCave } = minSplineDist(unit);
      const dPond = pondCenterUnit ? unit.distanceTo(pondCenterUnit) * PLANET_R : 999;

      let rOffset = 0;
      if (nearCave && dTrack < 7.8) {
        rOffset = -1.35;
      } else if (dPond < pondRadius * 0.96) {
        rOffset = -0.72;
      } else if (dTrack < 3.6) {
        rOffset = -1.12;
      } else if (dTrack < 5.4) {
        const t = (dTrack - 3.6) / 1.8;
        const smooth = t * t * (3 - 2 * t);
        rOffset = -1.12 * (1 - smooth) - 0.16 * smooth;
      } else {
        const blend = Math.min(1, (dTrack - 5.4) / 2.6);
        const wave =
          Math.sin(v.x * 0.24 + this.biomeIndex) *
          Math.cos(v.y * 0.24) *
          Math.sin(v.z * 0.24);
        const crag = biome.craggyCore ? Math.cos(v.x * 0.45 - v.z * 0.42) * 0.55 : 0;
        rOffset = -0.16 * (1 - blend) + (wave + crag) * dispAmp * blend;
      }

      v.copy(unit).multiplyScalar(PLANET_R + rOffset);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    planetGeo.computeVertexNormals();

    const isBlackHole = biome.id === 'blackhole';
    const terrainMap = isBlackHole ? null : this.tex.getTerrainTexture(biome.id);
    const terrainBump = isBlackHole ? null : this.tex.getTerrainBump(biome.id);
    const bumpStrength = biome.craggyCore ? 0.30
      : (biome.propStyle === 'crater' || biome.id === 'europa' || biome.id === 'ganymede' || biome.id === 'io') ? 0.26
      : (biome.id === 'mars' || biome.id === 'venus' || biome.id === 'pluto') ? 0.22
      : 0.16;
    const planetMat = new THREE.MeshStandardMaterial({
      map: terrainMap,
      bumpMap: terrainBump,
      bumpScale: bumpStrength,
      color: isBlackHole ? 0x030408 : 0xffffff,
      emissive: biome.emissivePlanet ? new THREE.Color(biome.emissivePlanet) : new THREE.Color(0x000000),
      emissiveIntensity: biome.emissivePlanetIntensity || 0.0,
      roughness: isBlackHole ? 1.0 : (biome.id === 'europa' || biome.id === 'uranus' ? 0.48 : 0.82),
      metalness: isBlackHole ? 0.0 : 0.03,
      envMapIntensity: isBlackHole ? 0.05 : 1.05,
      flatShading: false,
    });
    const planetMesh = new THREE.Mesh(planetGeo, planetMat);
    planetMesh.receiveShadow = true;
    planetMesh.castShadow = false;
    this.courseGroup.add(planetMesh);
  }

  _buildSplineTrack(biome, course) {
    const segs = 240;
    const halfW = 2.65;
    const skirtW = 3.85;
    const verts = [];
    const norms = [];
    const cols = [];
    const uvs = [];

    const topCol = new THREE.Color(biome.trackColor);
    const edgeCol = new THREE.Color(biome.trackEdgeColor);
    const ringPoints = [];

    const br = course.bridge;
    const isElevatedRingBridge = br && (br.style === 'saturnRing' || br.style === 'starlight');

    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * TWO_PI;
      const inCave = a >= course.cave.start - 2 * DEG && a <= course.cave.end + 2 * DEG;
      const onRingTrack = isElevatedRingBridge && a >= br.start && a <= br.end;
      const localSkirtW = inCave ? 5.85 : skirtW;
      const s = sampleCourse(course, a);
      const rTop = PLANET_R + s.elev;
      // On Saturn/Nebula soaring ring bridges, keep the underside sleek & thin (floating ribbon!)
      // Elsewhere anchor skirts deeply below the banked-turn depression so terrain never pokes through inner corners
      const rBase = onRingTrack ? (rTop - 0.34) : (inCave ? (PLANET_R - 1.38) : (PLANET_R - 1.18));
      const topCenter = s.U.clone().multiplyScalar(rTop);
      const baseCenter = s.U.clone().multiplyScalar(rBase);

      ringPoints.push({
        pts: [
          baseCenter.clone().addScaledVector(s.B_banked, onRingTrack ? -halfW * 1.12 : -localSkirtW),
          topCenter.clone().addScaledVector(s.B_banked, -halfW),
          topCenter.clone().addScaledVector(s.B_banked, halfW),
          baseCenter.clone().addScaledVector(s.B_banked, onRingTrack ? halfW * 1.12 : localSkirtW),
        ],
        up: s.U_banked,
        b: s.B_banked,
        v: i / segs,
        onRingTrack,
      });
    }

    const uCoords = [0.0, 0.14, 0.86, 1.0];
    const ringGlowCol = new THREE.Color(biome.bridgeColor);
    const pushQuad = (r0, r1, i0, i1, isSkirt, skirtSign) => {
      const p00 = r0.pts[i0], p01 = r0.pts[i1], p10 = r1.pts[i0], p11 = r1.pts[i1];
      let n0, n1;
      if (!isSkirt) {
        n0 = r0.up; n1 = r1.up;
      } else {
        n0 = new THREE.Vector3().addScaledVector(r0.up, 0.7).addScaledVector(r0.b, skirtSign * 0.7).normalize();
        n1 = new THREE.Vector3().addScaledVector(r1.up, 0.7).addScaledVector(r1.b, skirtSign * 0.7).normalize();
      }
      const c = r0.onRingTrack ? ringGlowCol : (isSkirt ? edgeCol : topCol);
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
      pushQuad(r0, r1, 0, 1, true, -1);
      pushQuad(r0, r1, 1, 2, false, 0);
      pushQuad(r0, r1, 2, 3, true, 1);
    }

    const trackGeo = new THREE.BufferGeometry();
    trackGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    trackGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
    trackGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    trackGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

    const isGlowingTrack = biome.id === 'sun' || biome.id === 'nebula' || biome.id === 'blackhole';
    const trackMat = new THREE.MeshStandardMaterial({
      map: this.tex.trackAlbedo,
      bumpMap: this.tex.trackBump,
      bumpScale: 0.16,
      roughnessMap: this.tex.trackRoughness,
      vertexColors: true,
      emissive: isGlowingTrack ? new THREE.Color(biome.trackColor) : new THREE.Color(0x000000),
      emissiveIntensity: isGlowingTrack ? 0.35 : 0.0,
      roughness: 0.85,
      metalness: 0.05,
      flatShading: false,
    });

    const trackMesh = new THREE.Mesh(trackGeo, trackMat);
    trackMesh.receiveShadow = true;
    trackMesh.castShadow = false;
    this.courseGroup.add(trackMesh);
  }

  _buildBridgeAndWater(biome, course) {
    // 1) Bridge / Crystalline Ring Viaduct / Starlight Deck
    if (course.bridge) {
      const br = course.bridge;
      const bridgeParts = [];
      const isSaturnRing = br.style === 'saturnRing';
      const isStarlight = br.style === 'starlight';
      const isCrystal = br.style === 'crystal' || isSaturnRing;
      const isPlasma = br.style === 'plasma';
      const isWood = br.style === 'rope' || br.style === 'trestle';

      const plankCount = isSaturnRing || isStarlight ? 42 : 24;
      const cA = isSaturnRing ? '#aef2ff' : isStarlight ? '#66f0ff' : isPlasma ? '#ff9e2c' : isCrystal ? '#b3f2ff' : br.style === 'lavaRock' ? '#5c2b18' : isWood ? '#d49456' : '#b8c4d8';
      const cB = isSaturnRing ? '#ffe9a8' : isStarlight ? '#f472b6' : isPlasma ? '#ffe066' : isCrystal ? '#8ce3ff' : br.style === 'lavaRock' ? '#ff6a1a' : isWood ? '#b8763c' : '#9aa8bf';
      const postCol = isSaturnRing ? '#ffe5a3' : isStarlight ? '#e879f9' : isPlasma ? '#ff7b1c' : isWood ? '#7c4820' : '#64748b';
      const railCol = isSaturnRing ? '#7ceeff' : isStarlight ? '#38bdf8' : isPlasma ? '#ffe066' : isCrystal ? '#ffffff' : isWood ? '#d6a46d' : '#60a5fa';

      for (let i = 0; i <= plankCount; i++) {
        const t = i / plankCount;
        const a = br.start + (br.end - br.start) * t;
        const s = sampleCourse(course, a);
        const m = makeSplineMatrix(s, 0.03, 0);

        const plank = new THREE.BoxGeometry(isSaturnRing || isStarlight ? 0.65 : 0.45, 0.14, 5.45);
        plank.applyMatrix4(m);
        bridgeParts.push(paintGeometry(plank, i % 2 === 0 ? cA : cB));

        if (i % 3 === 0) {
          for (const pz of [-2.68, 2.68]) {
            const pm = makeSplineMatrix(s, 0.38, pz);
            const post = isSaturnRing
              ? new THREE.OctahedronGeometry(0.32, 0)
              : new THREE.BoxGeometry(0.20, 0.85, 0.20);
            post.applyMatrix4(pm);
            bridgeParts.push(paintGeometry(post, postCol));
          }
        }
      }

      for (let i = 0; i < plankCount; i++) {
        const t0 = i / plankCount;
        const t1 = (i + 1) / plankCount;
        const am = br.start + (br.end - br.start) * ((t0 + t1) * 0.5);
        const s = sampleCourse(course, am);
        const sag = Math.sin(((i % 3) + 0.5) / 3 * Math.PI) * (br.style === 'rope' ? -0.06 : 0.0);
        for (const pz of [-2.68, 2.68]) {
          const rm = makeSplineMatrix(s, 0.68 + sag, pz);
          const rail = new THREE.BoxGeometry(0.86, 0.11, 0.13);
          rail.applyMatrix4(rm);
          bridgeParts.push(paintGeometry(rail, railCol));
        }
      }

      const bridgeMat = new THREE.MeshStandardMaterial({
        map: isWood ? this.tex.woodAlbedo : null,
        bumpMap: isWood ? this.tex.woodBump : null,
        bumpScale: 0.10,
        vertexColors: true,
        emissive: (isSaturnRing || isStarlight || isPlasma) ? new THREE.Color(railCol) : new THREE.Color(0x000000),
        emissiveIntensity: (isSaturnRing || isStarlight || isPlasma) ? 0.42 : 0.0,
        roughness: isWood ? 0.78 : 0.22,
        metalness: isWood ? 0.04 : 0.35,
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
      const pondGeo = new THREE.SphereGeometry(PLANET_R - 0.06, 20, 12, 0, TWO_PI, 0, angRad);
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

      // Charming wooden roadside fence posts & rails grounded cleanly onto Earth's meadow (never near bridge/ramps!)
      for (let fi = 0; fi < 14; fi++) {
        const fa = (10 + fi * 9) * DEG;
        if (course.bridge && fa >= course.bridge.start - 6 * DEG && fa <= course.bridge.end + 6 * DEG) continue;
        const fs = sampleCourse(course, fa);
        if (fs.elev > 0.28) continue;
        const side = fi % 2 === 0 ? 4.6 : -4.6;
        const fm2 = makeSplineMatrix(fs, -fs.elev - 0.14, side);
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
      const fPos = fireS.U.clone().multiplyScalar(PLANET_R + 0.05).addScaledVector(fireS.B, fireZ);
      this.campfireFlame.position.copy(fPos);
      this.campfireFlame.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), fireS.U);
      this.courseGroup.add(this.campfireFlame);

      this.campfireLight = new THREE.PointLight(0xff7b29, 0.6, 8.5);
      this.campfireLight.position.copy(fireS.U.clone().multiplyScalar(PLANET_R + 0.85).addScaledVector(fireS.B, fireZ));
      this.courseGroup.add(this.campfireLight);
      this.campfireAnchor = { localPos: fPos.clone(), up: fireS.U.clone() };
    } else if (sp.type === 'solarFlares') {
      // Huge leaping solar-flare plasma arches (fade smoothly when passing behind rider into chase sightline!)
      for (const ang of sp.angles) {
        const s = sampleCourse(course, ang);
        const m = makeSplineMatrix(s, -0.4, 0);
        const arch = new THREE.TorusGeometry(6.6, 0.54, 8, 22, Math.PI);
        arch.rotateY(Math.PI / 2);
        arch.applyMatrix4(m);
        const mat = new THREE.MeshStandardMaterial({
          color: 0xffae19,
          emissive: new THREE.Color('#ff7b00'),
          emissiveIntensity: 0.72,
          roughness: 0.24,
          transparent: true,
          opacity: 1.0,
        });
        const mesh = new THREE.Mesh(arch, mat);
        this.courseGroup.add(mesh);
        this.overheadArches.push({
          obj: mesh,
          mats: [mat],
          localPos: s.U.clone().multiplyScalar(PLANET_R + s.elev + 3.0),
          radius: 5.8,
          lastVis: 1,
          lastWorldPos: new THREE.Vector3(),
        });
      }
    } else if (sp.type === 'marsRovers') {
      for (const ang of sp.archAngles) {
        const s = sampleCourse(course, ang);
        const m = makeSplineMatrix(s, -0.2, 0);
        const arch = new THREE.TorusGeometry(5.0, 0.85, 7, 16, Math.PI);
        arch.rotateY(Math.PI / 2);
        arch.applyMatrix4(m);
        const mat = new THREE.MeshStandardMaterial({
          color: 0xb8542e,
          roughness: 0.84,
          flatShading: true,
          transparent: true,
          opacity: 1.0,
        });
        const mesh = new THREE.Mesh(arch, mat);
        this.courseGroup.add(mesh);
        this.overheadArches.push({
          obj: mesh,
          mats: [mat],
          localPos: s.U.clone().multiplyScalar(PLANET_R + s.elev + 2.5),
          radius: 4.8,
          lastVis: 1,
          lastWorldPos: new THREE.Vector3(),
        });
      }
      // Cute 6-wheeled Mini Mars Rovers beside the track!
      for (let idx = 0; idx < sp.roverAngles.length; idx++) {
        const s = sampleCourse(course, sp.roverAngles[idx]);
        const m = makeSplineMatrix(s, 0.0, idx % 2 === 0 ? 4.8 : -4.8);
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
            const wh = new THREE.CylinderGeometry(0.18, 0.18, 0.14, 8).rotateX(Math.PI / 2).translate(wx, 0.18, wz);
            wh.applyMatrix4(m);
            parts.push(paintGeometry(wh, '#262c36'));
          }
        }
      }
      // Animated Dust Devils
      for (let d = 0; d < 2; d++) {
        const ds = sampleCourse(course, (d === 0 ? 115 : 185) * DEG);
        const cone = new THREE.ConeGeometry(0.85, 2.8, 10, 1, true);
        cone.rotateX(Math.PI);
        cone.translate(0, 1.4, 0);
        const devil = new THREE.Mesh(
          cone,
          new THREE.MeshBasicMaterial({ color: 0xe68b58, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
        );
        devil.userData = { samp: ds, side: d === 0 ? 3.4 : -3.4 };
        this.courseGroup.add(devil);
        this.dustDevils.push(devil);
      }
    } else if (sp.type === 'redSpot') {
      // Swirling Great Red Spot Vortex right under Jupiter's Mega-Ramp!
      const s = sampleCourse(course, sp.angle);
      const discGeo = new THREE.CylinderGeometry(3.8, 3.8, 0.12, 24);
      this.redSpotMesh = new THREE.Mesh(
        discGeo,
        new THREE.MeshStandardMaterial({
          map: this.tex.waterAlbedo,
          color: 0xe6451e,
          emissive: 0xb8280d,
          emissiveIntensity: 0.45,
          roughness: 0.35,
        })
      );
      const rm = makeSplineMatrix(s, -0.05, 0);
      this.redSpotMesh.position.setFromMatrixPosition(rm);
      this.redSpotMesh.quaternion.setFromRotationMatrix(rm);
      this.courseGroup.add(this.redSpotMesh);
    } else if (sp.type === 'volcanoes') {
      for (let idx = 0; idx < sp.angles.length; idx++) {
        const s = sampleCourse(course, sp.angles[idx]);
        const m = makeSplineMatrix(s, -0.25, idx % 2 === 0 ? 3.8 : -3.8);
        const cone = new THREE.CylinderGeometry(0.65, 2.1, 2.6, 10).translate(0, 1.3, 0);
        cone.applyMatrix4(m);
        parts.push(paintGeometry(cone, '#5c2814', 0.08, rng));
        const magma = new THREE.CylinderGeometry(0.55, 0.55, 0.18, 10).translate(0, 2.55, 0);
        magma.applyMatrix4(m);
        emissiveParts.push(paintGeometry(magma, '#ff5900'));
      }
    } else if (sp.type === 'iceGeysers') {
      for (let idx = 0; idx < sp.angles.length; idx++) {
        const s = sampleCourse(course, sp.angles[idx]);
        const m = makeSplineMatrix(s, -0.1, idx % 2 === 0 ? 3.2 : -3.2);
        const vent = new THREE.CylinderGeometry(0.45, 0.95, 0.9, 8).translate(0, 0.45, 0);
        vent.applyMatrix4(m);
        parts.push(paintGeometry(vent, '#8ce3ff'));
        const jet = new THREE.ConeGeometry(0.55, 3.6, 10, 1, true).translate(0, 2.3, 0);
        jet.applyMatrix4(m);
        emissiveParts.push(paintGeometry(jet, '#ccf7ff'));
      }
    } else if (sp.type === 'saturnRingTrack') {
      // Glittering floating crystal shards framing the soaring Saturn crystalline ring track!
      for (let i = 0; i < 14; i++) {
        const a = sp.start + (sp.end - sp.start) * (i / 13);
        const s = sampleCourse(course, a);
        const side = i % 2 === 0 ? 4.4 : -4.4;
        const m = makeSplineMatrix(s, 0.55 + (i % 3) * 0.55, side, 1.35, 1.35, 1.35, new THREE.Euler(i, i * 0.7, 0));
        const shard = new THREE.OctahedronGeometry(0.58, 0);
        shard.applyMatrix4(m);
        emissiveParts.push(paintGeometry(shard, i % 2 === 0 ? '#7ceeff' : '#ffe5a3'));
      }
    } else if (sp.type === 'supersonicGates' || sp.type === 'speedRidges') {
      for (const ang of sp.angles) {
        const s = sampleCourse(course, ang);
        const m = makeSplineMatrix(s, 0, 0);
        const arch = new THREE.TorusGeometry(4.8, 0.30, 8, 20, Math.PI);
        arch.rotateY(Math.PI / 2);
        arch.applyMatrix4(m);
        const mat = new THREE.MeshStandardMaterial({
          color: biome.portalColor,
          emissive: new THREE.Color(biome.portalColor),
          emissiveIntensity: 0.68,
          roughness: 0.25,
          transparent: true,
          opacity: 1.0,
        });
        const mesh = new THREE.Mesh(arch, mat);
        this.courseGroup.add(mesh);
        this.overheadArches.push({
          obj: mesh,
          mats: [mat],
          localPos: s.U.clone().multiplyScalar(PLANET_R + s.elev + 2.4),
          radius: 4.8,
          lastVis: 1,
          lastWorldPos: new THREE.Vector3(),
        });
      }
    } else if (sp.type === 'saltCraters') {
      for (let idx = 0; idx < sp.angles.length; idx++) {
        const s = sampleCourse(course, sp.angles[idx]);
        const m = makeSplineMatrix(s, 0.04, idx % 2 === 0 ? 3.6 : -3.6);
        const bowl = new THREE.TorusGeometry(1.4, 0.32, 6, 14);
        bowl.rotateX(Math.PI / 2);
        bowl.applyMatrix4(m);
        parts.push(paintGeometry(bowl, '#686e7d'));
        const salt = new THREE.CylinderGeometry(1.15, 1.15, 0.14, 14);
        salt.applyMatrix4(m);
        emissiveParts.push(paintGeometry(salt, '#e8fbff'));
      }
    } else if (sp.type === 'lander') {
      const s = sampleCourse(course, sp.angle);
      // Anchor Apollo Lunar Lander firmly into the planet surface (ignoring track hill elevation)
      const m = makeSplineMatrix(s, -s.elev - 0.18, 4.4);
      // Gold foil octagonal descent stage + silver ascent cabin + dish antenna + planted starry flag!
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
      // Planted lunar explorer flag beside lander!
      const fPole = new THREE.CylinderGeometry(0.04, 0.04, 2.0, 6).translate(1.8, 1.0, -0.6);
      fPole.applyMatrix4(m);
      parts.push(paintGeometry(fPole, '#e2e8f0'));
      const fBanner = new THREE.BoxGeometry(0.95, 0.55, 0.05).translate(2.28, 1.72, -0.6);
      fBanner.applyMatrix4(m);
      emissiveParts.push(paintGeometry(fBanner, '#38bdf8'));
    } else if (sp.type === 'icePillars' || sp.type === 'auroraArch' || sp.type === 'boulderHops') {
      const ang = sp.angle || (sp.angles ? sp.angles[0] : 174 * DEG);
      const s = sampleCourse(course, ang);
      for (const side of [-3.2, 3.2]) {
        const m = makeSplineMatrix(s, -0.1, side);
        const spire = new THREE.ConeGeometry(0.75, 3.2, 6).translate(0, 1.5, 0);
        spire.applyMatrix4(m);
        emissiveParts.push(paintGeometry(spire, biome.crystalColor));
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
      const eMesh = new THREE.Mesh(
        mergeColoredGeometries(emissiveParts),
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          emissive: new THREE.Color(biome.portalColor),
          emissiveIntensity: 0.68,
          roughness: 0.25,
          transparent: sp.type === 'iceGeysers',
          opacity: sp.type === 'iceGeysers' ? 0.78 : 1.0,
        })
      );
      this.courseGroup.add(eMesh);
    }
  }

  _buildAstronomicalEffects(biome, course) {
    // 1) Saturn Rings / Uranus Vertical Rings / Black Hole Accretion Disk + Lensing Halo!
    if (biome.ringStyle) {
      const isSaturn = biome.ringStyle === 'saturn';
      const isUranus = biome.ringStyle === 'uranus';
      const isBlackHole = biome.ringStyle === 'blackhole';

      const innerR = isBlackHole ? PLANET_R + 4.0 : isUranus ? PLANET_R + 5.5 : PLANET_R + 5.0;
      const outerR = isBlackHole ? PLANET_R + 30.0 : isUranus ? PLANET_R + 22.0 : PLANET_R + 28.0;
      const ringGeo = new THREE.RingGeometry(innerR, outerR, 64, 2);

      const uniforms = {
        uTime: { value: 0 },
        uInnerR: { value: innerR },
        uOuterR: { value: outerR },
        uCamPos: { value: new THREE.Vector3(0, 20, 36) },
        uVehPos: { value: new THREE.Vector3(0, 12, 0) },
        uMode: { value: isBlackHole ? 2.0 : isUranus ? 1.0 : 0.0 },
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

            if (uMode > 1.5) {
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
      } else if (isBlackHole) {
        // Sweeping Interstellar accretion disk rising dramatically across the chase-cam forward sky!
        this.ringMesh.rotation.set(Math.PI * 0.34, 0.28, -0.32);
      } else {
        // Iconic wide golden-and-ice Saturn rings sweeping magnificently across the chase-cam sky!
        this.ringMesh.rotation.set(Math.PI * 0.32, 0.32, -0.30);
      }
      this.worldFxGroup.add(this.ringMesh);

      // Black Hole Gravitational Lensing Warp Halo (glowing Einstein photon ring!)
      if (isBlackHole) {
        const lensGeo = new THREE.SphereGeometry(PLANET_R * 1.07, 40, 24);
        const lensMat = new THREE.ShaderMaterial({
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
              float f = pow(1.0 - abs(dot(vNorm, vViewDir)), 2.5);
              vec3 col = mix(vec3(0.35, 0.65, 1.0), vec3(1.0, 0.72, 0.25), f);
              gl_FragColor = vec4(col * 1.45, f * 0.94);
            }
          `,
        });
        this.worldFxGroup.add(new THREE.Mesh(lensGeo, lensMat));
      }
    }

    // 2) The Sun Blazing Corona Halo
    if (biome.id === 'sun') {
      const coronaGeo = new THREE.SphereGeometry(PLANET_R * 1.08, 36, 24);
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
            float f = pow(1.0 - abs(dot(vNorm, vViewDir)), 2.2);
            vec3 col = mix(vec3(1.0, 0.42, 0.05), vec3(1.0, 0.92, 0.42), f);
            gl_FragColor = vec4(col * 1.4, f * 0.95);
          }
        `,
      });
      this.worldFxGroup.add(new THREE.Mesh(coronaGeo, coronaMat));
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

    // 4) Comet Luminous Sweeping Ice Tail (angled across forward/side sky, outside sightline!)
    if (biome.hasCometTail) {
      const tailGeo = new THREE.ConeGeometry(12.5, 68, 20, 1, true);
      tailGeo.translate(0, 34, 0);
      tailGeo.rotateZ(-Math.PI * 0.38);
      tailGeo.rotateY(0.45);
      const tailMat = new THREE.ShaderMaterial({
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
          varying vec2 vUv;
          void main() {
            float along = 1.0 - vUv.y;
            float a = pow(1.0 - along, 1.8) * 0.44;
            vec3 col = mix(vec3(0.52, 0.92, 1.0), vec3(0.92, 0.99, 1.0), 1.0 - along);
            gl_FragColor = vec4(col, a);
          }
        `,
      });
      this.cometTailMesh = new THREE.Mesh(tailGeo, tailMat);
      this.cometTailMesh.position.set(16, PLANET_R + 8, -18);
      this.worldFxGroup.add(this.cometTailMesh);
    }

    // 5) Companion Orbiting Mini-Asteroids on the Asteroids world
    if (biome.ambientEffect === 'companionAsteroids') {
      const caGeo = new THREE.DodecahedronGeometry(0.85, 0);
      const caMat = new THREE.MeshStandardMaterial({ color: 0x998b7c, roughness: 0.88, flatShading: true });
      this.companionAsteroids = new THREE.InstancedMesh(caGeo, caMat, 12);
      const rng = mulberry32(8844);
      this.companionAstData = [];
      for (let i = 0; i < 12; i++) {
        this.companionAstData.push({
          angle: (i / 12) * TWO_PI,
          r: PLANET_R + 5.0 + rng() * 3.5,
          z: -10 - rng() * 8,
          s: 0.55 + rng() * 0.9,
          speed: 0.16 + rng() * 0.15,
        });
      }
      this.courseGroup.add(this.companionAsteroids);
    }
  }

  _buildCaveAndBats(biome, course) {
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
    // Skip surface trees on Black Hole so its clean cosmic silhouette shines!
    if (biome.id === 'blackhole') return;

    const rng = mulberry32(2026 + this.biomeIndex * 101);
    const treeCount = biome.propStyle === 'leafy' ? 46 : 42;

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
      if (info.dist < 5.6 || (info.nearCave && info.dist < 9.5)) continue;
      if (pondPos && dir.clone().multiplyScalar(PLANET_R).distanceTo(pondPos) < (pondRad + 1.8)) continue;

      const pos = dir.clone().multiplyScalar(PLANET_R - 0.18);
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
    const rockInstanced = new THREE.InstancedMesh(rockGeo, rockMat, 36);
    let rPlaced = 0;
    for (let i = 0; i < 240 && rPlaced < 36; i++) {
      const ang = rng() * TWO_PI;
      const lat = (rng() * 2 - 1) * 0.85;
      dir.set(Math.sin(ang) * Math.cos(lat), Math.cos(ang) * Math.cos(lat), Math.sin(lat)).normalize();
      if (minSplineDist(dir).dist < 4.9) continue;
      const pos = dir.clone().multiplyScalar(PLANET_R - 0.16);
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
    if (this.caveLightningLight) {
      const flash = Math.sin(time * 7.3) * Math.sin(time * 19.1);
      this.caveLightningLight.intensity = (caveFactor > 0.2 && flash > 0.72) ? 28.0 : 0.0;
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
