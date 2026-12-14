import * as THREE from '../vendor/three.module.min.js';
import {
  paintGeometry,
  mergeColoredGeometries,
  createBeamGradientTexture,
  createRadialGlowTexture,
  createStarGeometry,
} from './geo-utils.js';

export const VEHICLE_SCALE = 1.38;

function box(w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  if (x || y || z) g.translate(x, y, z);
  return g;
}

function cyl(rt, rb, h, seg, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  if (x || y || z) g.translate(x, y, z);
  return g;
}

function sph(r, wseg, hseg, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const g = new THREE.SphereGeometry(r, wseg, hseg);
  if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
  if (x || y || z) g.translate(x, y, z);
  return g;
}

function tubeBetween(p1, p2, rTop, rBot, seg = 8) {
  const v1 = new THREE.Vector3(...p1);
  const v2 = new THREE.Vector3(...p2);
  const dir = new THREE.Vector3().subVectors(v2, v1);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(v1, v2).multiplyScalar(0.5);
  const g = new THREE.CylinderGeometry(rTop, rBot, len, seg);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}

function buildBikeWheels(r = 0.43, w = 0.24) {
  const tireParts = [];
  const rimParts = [];

  // Rounded knobby off-road tire carcass + recessed dark sidewall + subtle racing stripe
  tireParts.push(paintGeometry(cyl(r * 0.96, r * 0.96, w * 0.92, 18, 0, 0, 0, Math.PI / 2, 0, 0), '#1a1f28'));
  tireParts.push(paintGeometry(cyl(r * 0.85, r * 0.85, w * 1.02, 16, 0, 0, 0, Math.PI / 2, 0, 0), '#28303e'));
  // Subtle crisp light-blue rim sidewall pinstripe
  tireParts.push(paintGeometry(cyl(r * 0.72, r * 0.72, w * 1.04, 16, 0, 0, 0, Math.PI / 2, 0, 0), '#38bdf8'));

  // Aggressive angled dirt-bike knobby tread lugs
  const lugCount = 14;
  for (let i = 0; i < lugCount; i++) {
    const a = (i / lugCount) * Math.PI * 2;
    const lx = Math.cos(a) * (r * 0.97);
    const ly = Math.sin(a) * (r * 0.97);
    const zOff = (i % 2 === 0 ? 1 : -1) * w * 0.14;
    tireParts.push(paintGeometry(box(r * 0.12, r * 0.17, w * 0.62, lx, ly, zOff, 0, 0, a), '#12161e'));
  }

  // Alloy rim dish, 8 gleaming crossed spokes, anodized crimson hub & perforated disc brake rotor
  rimParts.push(paintGeometry(cyl(r * 0.65, r * 0.65, w * 0.98, 16, 0, 0, 0, Math.PI / 2, 0, 0), '#e8effa'));
  rimParts.push(paintGeometry(cyl(r * 0.58, r * 0.58, w * 1.05, 16, 0, 0, 0, Math.PI / 2, 0, 0), '#94a3b8'));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const sx = Math.cos(a) * (r * 0.31);
    const sy = Math.sin(a) * (r * 0.31);
    rimParts.push(paintGeometry(box(r * 0.52, r * 0.055, w * 0.42, sx, sy, 0, 0, 0, a + 0.18), '#f1f5f9'));
  }
  // Slotted disc brake rotor on left side + crimson CNC hub
  rimParts.push(paintGeometry(cyl(r * 0.36, r * 0.36, 0.025, 14, 0, 0, w * 0.56, Math.PI / 2, 0, 0), '#cbd5e1'));
  rimParts.push(paintGeometry(cyl(r * 0.17, r * 0.17, w * 1.24, 10, 0, 0, 0, Math.PI / 2, 0, 0), '#ef4444'));
  rimParts.push(paintGeometry(cyl(r * 0.09, r * 0.09, w * 1.32, 8, 0, 0, 0, Math.PI / 2, 0, 0), '#f8fafc'));

  return {
    tireGeo: mergeColoredGeometries(tireParts),
    rimGeo: mergeColoredGeometries(rimParts),
    radius: r,
    width: w,
  };
}

/**
 * Standard, richly detailed Hero Trail/BMX Bike & Animated Rider.
 * Designed specifically to look sculptural and readable from behind (action chase view)
 * and in close-up, while staying lean on draw calls (~9) and triangles (~2.8k).
 */
export class VehicleRig {
  constructor(textures = null) {
    this.group = new THREE.Group();
    this.group.scale.setScalar(VEHICLE_SCALE);
    this.bodyGroup = new THREE.Group();
    this.group.add(this.bodyGroup);

    // Clearcoat metallic bike frame & glossy helmet shell
    this.paintMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.20,
      metalness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.10,
      envMapIntensity: 1.45,
    });

    this.chromeMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.16,
      metalness: 0.86,
      envMapIntensity: 1.60,
    });

    this.visorMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f2544,
      emissive: new THREE.Color(0x0c4a6e),
      emissiveIntensity: 0.25,
      roughness: 0.06,
      metalness: 0.55,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.8,
    });

    this.detailMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.54,
      metalness: 0.10,
      envMapIntensity: 0.90,
    });

    this.ledFrontMat = new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: new THREE.Color(0xfff0b8),
      emissiveIntensity: 0.0,
      roughness: 0.16,
    });

    this.taillightMat = new THREE.MeshStandardMaterial({
      color: 0xff2b38,
      emissive: new THREE.Color(0xff1e2d),
      emissiveIntensity: 1.05,
      roughness: 0.20,
    });

    // Headlight SpotLight + warm near-fill PointLight + volumetric beam cone + lens glow
    this.headlight = new THREE.SpotLight(0xfff1c4, 0, 32, 0.72, 0.62, 1.0);
    this.headlight.castShadow = false;
    this.headlightTarget = new THREE.Object3D();
    this.headlightTarget.position.set(11.5, -1.2, 0);
    this.bodyGroup.add(this.headlight);
    this.bodyGroup.add(this.headlightTarget);
    this.headlight.target = this.headlightTarget;

    this.headlightFill = new THREE.PointLight(0xffdfb0, 0, 14, 1.25);
    this.headlightFill.position.set(1.8, 1.1, 0);
    this.bodyGroup.add(this.headlightFill);

    const beamGeo = new THREE.ConeGeometry(2.6, 10.2, 16, 1, true);
    beamGeo.translate(0, -5.1, 0);
    beamGeo.rotateZ(Math.PI / 2);
    this.beamMat = new THREE.MeshBasicMaterial({
      map: createBeamGradientTexture(),
      color: 0xfff0be,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.beamMesh = new THREE.Mesh(beamGeo, this.beamMat);
    this.beamMesh.rotation.z = -0.09;
    this.bodyGroup.add(this.beamMesh);

    this.glowMat = new THREE.MeshBasicMaterial({
      map: createRadialGlowTexture(),
      color: 0xfff4cc,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const glowGeo = new THREE.PlaneGeometry(0.55, 0.55);
    glowGeo.rotateY(Math.PI / 2);
    this.lensGlow = new THREE.Mesh(glowGeo, this.glowMat);
    this.bodyGroup.add(this.lensGlow);

    // Soft grounded contact shadow mesh
    const shTex = textures && textures.contactShadow ? textures.contactShadow : null;
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: shTex,
      color: 0x100c08,
      transparent: true,
      opacity: shTex ? 0.58 : 0.0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const shGeo = new THREE.PlaneGeometry(3.1, 1.65);
    shGeo.rotateX(-Math.PI / 2);
    this.shadowMesh = new THREE.Mesh(shGeo, this.shadowMat);

    this.wheelAngle = 0;
    this.hornBounce = 0;
    this.wheelOffsets = [[0.72, 0, 0], [-0.68, 0, 0]];
    this.wheelRadius = 0.43;
    this.rideHeight = 0.43;

    this._buildHeroBikeAndRider();
  }

  _buildHeroBikeAndRider() {
    // 1) Wheels (2 instanced draw calls: knobby tires + chrome spoked rims)
    const builtWheel = buildBikeWheels(this.wheelRadius, 0.25);
    this.wheelTireInstanced = new THREE.InstancedMesh(builtWheel.tireGeo, this.detailMat, 2);
    this.wheelTireInstanced.castShadow = true;
    this.wheelTireInstanced.receiveShadow = true;
    this.wheelRimInstanced = new THREE.InstancedMesh(builtWheel.rimGeo, this.chromeMat, 2);
    this.wheelRimInstanced.castShadow = false;
    this.wheelRimInstanced.receiveShadow = true;
    this._syncWheels();
    this.bodyGroup.add(this.wheelTireInstanced, this.wheelRimInstanced);

    // 2) Hydroformed Metallic Racing Bike Frame (clearcoat paintMat — 1 draw call)
    const paintGeos = [];
    const frameBlue = '#1d7dfa';
    const frameAccent = '#ffb703';
    const frameRed = '#ef4444';

    // Head tube, top tube, down tube, seat tube + gusset plates
    paintGeos.push(paintGeometry(tubeBetween([0.46, 0.58, 0], [0.54, 0.34, 0], 0.068, 0.068, 10), frameBlue));
    paintGeos.push(paintGeometry(tubeBetween([0.47, 0.55, 0], [-0.30, 0.44, 0], 0.056, 0.050, 10), frameBlue));
    paintGeos.push(paintGeometry(tubeBetween([0.52, 0.38, 0], [-0.14, 0.04, 0], 0.064, 0.056, 10), frameBlue));
    paintGeos.push(paintGeometry(tubeBetween([-0.32, 0.52, 0], [-0.14, 0.04, 0], 0.052, 0.054, 10), frameBlue));
    // Twin rear seatstays & chainstays straddling rear tire
    for (const s of [-1, 1]) {
      paintGeos.push(paintGeometry(tubeBetween([-0.30, 0.40, s * 0.06], [-0.68, 0.0, s * 0.16], 0.034, 0.030, 8), frameBlue));
      paintGeos.push(paintGeometry(tubeBetween([-0.14, 0.04, s * 0.07], [-0.68, 0.0, s * 0.16], 0.036, 0.030, 8), frameBlue));
    }
    // High-mount racing front & rear mudguard fenders
    paintGeos.push(paintGeometry(box(0.42, 0.055, 0.24, 0.72, 0.52, 0, 0, 0, -0.18), frameAccent));
    paintGeos.push(paintGeometry(box(0.46, 0.055, 0.24, -0.68, 0.52, 0, 0, 0, 0.28), frameAccent));
    // Sculpted side number-plate fairings & front racing shroud
    paintGeos.push(paintGeometry(box(0.32, 0.22, 0.06, -0.44, 0.36, 0.14, 0, 0, 0.20), frameAccent));
    paintGeos.push(paintGeometry(box(0.32, 0.22, 0.06, -0.44, 0.36, -0.14, 0, 0, 0.20), frameAccent));
    paintGeos.push(paintGeometry(box(0.06, 0.26, 0.26, 0.56, 0.62, 0, 0, 0, 0.28), '#f8fafc'));
    const frontStar = createStarGeometry(0.085, 0.04, 0.03);
    frontStar.rotateY(Math.PI / 2);
    frontStar.translate(0.60, 0.62, 0);
    paintGeos.push(paintGeometry(frontStar, frameRed));

    const frameMesh = new THREE.Mesh(mergeColoredGeometries(paintGeos), this.paintMat);
    frameMesh.castShadow = true;
    frameMesh.receiveShadow = true;
    this.bodyGroup.add(frameMesh);

    // 3) Chrome & Anodized Gold Suspension Forks, Handlebars, Crank & Rear Shock (chromeMat — 1 draw call)
    const chromeGeos = [];
    for (const s of [-1, 1]) {
      // Inverted telescopic front fork: anodized gold upper + brushed lower slider
      chromeGeos.push(paintGeometry(tubeBetween([0.46, 0.66, s * 0.15], [0.58, 0.34, s * 0.15], 0.042, 0.042, 8), '#f59e0b'));
      chromeGeos.push(paintGeometry(tubeBetween([0.58, 0.34, s * 0.15], [0.72, 0.0, s * 0.16], 0.034, 0.032, 8), '#e2e8f0'));
    }
    // Triple clamp fork crowns
    chromeGeos.push(paintGeometry(box(0.11, 0.05, 0.36, 0.48, 0.63, 0, 0, 0, 0.34), '#cbd5e1'));
    chromeGeos.push(paintGeometry(box(0.11, 0.05, 0.36, 0.55, 0.42, 0, 0, 0, 0.34), '#cbd5e1'));
    // Riser handlebars + crossbar + stem
    chromeGeos.push(paintGeometry(tubeBetween([0.46, 0.65, 0], [0.42, 0.78, 0], 0.045, 0.048, 8), '#e2e8f0'));
    chromeGeos.push(paintGeometry(cyl(0.030, 0.030, 0.80, 10, 0.40, 0.81, 0, Math.PI / 2, 0, 0), '#f4f8ff'));
    chromeGeos.push(paintGeometry(cyl(0.020, 0.020, 0.34, 8, 0.40, 0.76, 0, Math.PI / 2, 0, 0), '#cbd5e1'));
    // Bottom bracket chainring & sprocket
    chromeGeos.push(paintGeometry(cyl(0.14, 0.14, 0.05, 14, -0.14, 0.04, 0.10, Math.PI / 2, 0, 0), '#dbe4f0'));
    chromeGeos.push(paintGeometry(cyl(0.08, 0.08, 0.18, 10, -0.14, 0.04, 0, Math.PI / 2, 0, 0), '#94a3b8'));
    // Front headlight housing bezel
    chromeGeos.push(paintGeometry(cyl(0.11, 0.095, 0.14, 12, 0.59, 0.57, 0, 0, 0, Math.PI / 2), '#f1f5f9'));

    const chromeMesh = new THREE.Mesh(mergeColoredGeometries(chromeGeos), this.chromeMat);
    chromeMesh.castShadow = false;
    this.bodyGroup.add(chromeMesh);

    // 4) Rear Mono-Shock Coil Spring (animated compression on landings!)
    this.rearShockGroup = new THREE.Group();
    this.rearShockGroup.position.set(-0.24, 0.24, 0);
    const shockParts = [
      paintGeometry(cyl(0.028, 0.028, 0.36, 8, 0, 0, 0, 0, 0, 0.48), '#e2e8f0'),
    ];
    for (let i = 0; i < 5; i++) {
      const t = (i / 4) - 0.5;
      shockParts.push(paintGeometry(cyl(0.058, 0.058, 0.032, 10, -t * 0.11, t * 0.20, 0, 0, 0, 0.48), '#ff3b30'));
    }
    this.rearShockGroup.add(new THREE.Mesh(mergeColoredGeometries(shockParts), this.detailMat));
    this.bodyGroup.add(this.rearShockGroup);

    // 5) Bike Detail Parts (saddle, grips, crossbar pad, chain, brake calipers — 1 draw call)
    const detailGeos = [];
    // Ergonomic sculpted racing saddle + yellow trim stripe
    detailGeos.push(paintGeometry(box(0.42, 0.09, 0.20, -0.38, 0.57, 0, 0, 0, 0.14), '#1f2530'));
    detailGeos.push(paintGeometry(box(0.32, 0.03, 0.14, -0.39, 0.62, 0, 0, 0, 0.14), '#ef4444'));
    // Textured rubber handlebar grips + bright yellow motocross crossbar pad + brake levers
    detailGeos.push(paintGeometry(cyl(0.048, 0.048, 0.20, 8, 0.40, 0.81, 0.34, Math.PI / 2, 0, 0), '#1b2028'));
    detailGeos.push(paintGeometry(cyl(0.048, 0.048, 0.20, 8, 0.40, 0.81, -0.34, Math.PI / 2, 0, 0), '#1b2028'));
    detailGeos.push(paintGeometry(cyl(0.048, 0.048, 0.26, 8, 0.40, 0.81, 0, Math.PI / 2, 0, 0), '#ffb703'));
    detailGeos.push(paintGeometry(box(0.04, 0.03, 0.14, 0.46, 0.79, 0.26, 0, -0.25, 0), '#cbd5e1'));
    detailGeos.push(paintGeometry(box(0.04, 0.03, 0.14, 0.46, 0.79, -0.26, 0, 0.25, 0), '#cbd5e1'));
    // Drive chain
    detailGeos.push(paintGeometry(tubeBetween([-0.14, 0.12, 0.11], [-0.68, 0.06, 0.13], 0.018, 0.018, 6), '#334155'));
    detailGeos.push(paintGeometry(tubeBetween([-0.14, -0.04, 0.11], [-0.68, -0.04, 0.13], 0.018, 0.018, 6), '#334155'));

    const detailMesh = new THREE.Mesh(mergeColoredGeometries(detailGeos), this.detailMat);
    detailMesh.castShadow = false;
    this.bodyGroup.add(detailMesh);

    // 6) Spinning Crankset & Pedals (animated with wheel rotation!)
    this.crankGroup = new THREE.Group();
    this.crankGroup.position.set(-0.14, 0.04, 0);
    const crankParts = [
      paintGeometry(box(0.04, 0.20, 0.03, 0, 0.09, 0.15), '#e2e8f0'),
      paintGeometry(box(0.04, 0.20, 0.03, 0, -0.09, -0.15), '#e2e8f0'),
      paintGeometry(box(0.11, 0.035, 0.11, 0, 0.19, 0.21), '#1f2530'),
      paintGeometry(box(0.11, 0.035, 0.11, 0, -0.19, -0.21), '#1f2530'),
    ];
    this.crankGroup.add(new THREE.Mesh(mergeColoredGeometries(crankParts), this.detailMat));
    this.bodyGroup.add(this.crankGroup);

    // 7) LED Headlight & Bright Rear LED Tail-light Bar
    const ledFrontMesh = new THREE.Mesh(
      cyl(0.085, 0.085, 0.04, 12, 0.66, 0.57, 0, 0, 0, Math.PI / 2),
      this.ledFrontMat
    );
    const tailMesh = new THREE.Mesh(
      box(0.06, 0.08, 0.18, -0.84, 0.54, 0, 0, 0, 0.28),
      this.taillightMat
    );
    this.bodyGroup.add(ledFrontMesh, tailMesh);

    this.headlight.position.set(0.68, 0.57, 0);
    this.beamMesh.position.set(0.68, 0.57, 0);
    this.lensGlow.position.set(0.71, 0.57, 0);

    // 8) Detailed Animated Motocross/BMX Rider
    this._buildDetailedRider();
  }

  _buildDetailedRider() {
    const riderRoot = new THREE.Group();
    riderRoot.position.set(-0.24, 0.62, 0);

    // Upper body pivot (leans into turns, crouches on primed jumps, whips on perfect air!)
    const upperBody = new THREE.Group();
    riderRoot.add(upperBody);

    // Athletic tapered motocross racing suit torso + shoulder armor + rear back-protector w/ gold star!
    const torsoParts = [
      // Tapered athletic chest/waist jersey
      paintGeometry(box(0.32, 0.30, 0.42, 0.04, 0.36, 0, 0, 0, -0.34), '#e63946'),
      paintGeometry(box(0.27, 0.20, 0.34, -0.02, 0.16, 0, 0, 0, -0.22), '#1e3a8a'),
      // Crisp white shoulder yokes + sculpted shoulder armor pads
      paintGeometry(box(0.28, 0.11, 0.48, 0.08, 0.48, 0, 0, 0, -0.34), '#f8fafc'),
      paintGeometry(sph(0.11, 8, 6, 0.06, 0.47, 0.24, 1.1, 0.85, 0.9), '#ffb703'),
      paintGeometry(sph(0.11, 8, 6, 0.06, 0.47, -0.24, 1.1, 0.85, 0.9), '#ffb703'),
      // Spine / back protector armor plate (hero focal detail seen directly from behind!)
      paintGeometry(box(0.08, 0.34, 0.26, -0.14, 0.32, 0, 0, 0, -0.30), '#1f2937'),
      paintGeometry(box(0.04, 0.28, 0.20, -0.17, 0.32, 0, 0, 0, -0.30), '#f8fafc'),
      // Utility racing waist belt & hip shorts
      paintGeometry(box(0.29, 0.08, 0.36, -0.04, 0.06, 0, 0, 0, -0.15), '#111827'),
      paintGeometry(box(0.30, 0.14, 0.38, -0.05, -0.02, 0, 0, 0, -0.08), '#1d4ed8'),
      // Neck collar guard
      paintGeometry(cyl(0.10, 0.12, 0.09, 10, 0.10, 0.56, 0, 0, 0, -0.22), '#1e293b'),
    ];
    // Golden racing star emblem on the back protector (zero text, instantly iconic!)
    const backStar = createStarGeometry(0.085, 0.038, 0.03);
    backStar.rotateY(-Math.PI / 2);
    backStar.rotateZ(-0.30);
    backStar.translate(-0.20, 0.33, 0);
    torsoParts.push(paintGeometry(backStar, '#ffb703'));

    const torsoMesh = new THREE.Mesh(mergeColoredGeometries(torsoParts), this.detailMat);
    torsoMesh.castShadow = true;
    upperBody.add(torsoMesh);

    // Detailed Full-Face Motocross Helmet (clearcoat glossy shell + visor peak + aero fin + mirrored goggles!)
    const headGroup = new THREE.Group();
    headGroup.position.set(0.14, 0.72, 0);

    const helmetShellParts = [
      // Sculpted outer glossy white/cobalt helmet shell
      paintGeometry(sph(0.225, 14, 10, 0, 0.02, 0, 1.12, 0.98, 1.00), '#f8fafc'),
      // Bold crimson racing center crest stripe + rear aero spoiler wing
      paintGeometry(box(0.34, 0.055, 0.09, -0.02, 0.21, 0, 0, 0, -0.10), '#e63946'),
      paintGeometry(box(0.16, 0.045, 0.24, -0.21, 0.09, 0, 0, 0, 0.32), '#1d7dfa'),
      // Sculpted motocross visor peak jutting forward
      paintGeometry(box(0.22, 0.035, 0.26, 0.21, 0.13, 0, 0, 0, -0.24), '#e63946'),
      // Protective lower chin bar
      paintGeometry(box(0.18, 0.11, 0.24, 0.17, -0.09, 0, 0, 0, 0.18), '#1d7dfa'),
      // Gold side lightning trim stripes
      paintGeometry(box(0.24, 0.045, 0.04, -0.02, 0.04, 0.22, 0, 0, 0.15), '#ffb703'),
      paintGeometry(box(0.24, 0.045, 0.04, -0.02, 0.04, -0.22, 0, 0, 0.15), '#ffb703'),
    ];
    const helmetShell = new THREE.Mesh(mergeColoredGeometries(helmetShellParts), this.paintMat);
    helmetShell.castShadow = true;

    // Goggle strap wrapping cleanly around the rear of the helmet (great detail from behind!)
    const strapParts = [
      paintGeometry(box(0.28, 0.065, 0.47, -0.08, 0.01, 0, 0, 0, 0.08), '#111827'),
      paintGeometry(box(0.04, 0.075, 0.16, -0.24, 0.01, 0), '#ffb703'),
      paintGeometry(box(0.06, 0.04, 0.14, 0.25, -0.10, 0), '#1e293b'), // chin vent
    ];
    const strapMesh = new THREE.Mesh(mergeColoredGeometries(strapParts), this.detailMat);

    // Mirrored wraparound goggles lens
    const gogglesMesh = new THREE.Mesh(
      box(0.12, 0.10, 0.36, 0.18, 0.02, 0, 0, 0, -0.05),
      this.visorMat
    );
    headGroup.add(helmetShell, strapMesh, gogglesMesh);
    upperBody.add(headGroup);

    // Dynamic 4-segment flowing racing scarf/streamers trailing from collar!
    const scarfSegs = [];
    let parentScarf = upperBody;
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Group();
      if (i === 0) seg.position.set(-0.08, 0.54, 0.05);
      else seg.position.set(-0.19, 0, 0);
      const col = i % 2 === 0 ? '#ffb703' : '#ff595e';
      const w = 0.15 - i * 0.015;
      const cloth = new THREE.Mesh(
        paintGeometry(box(0.21, 0.042, w, -0.095, 0, 0), col),
        this.detailMat
      );
      seg.add(cloth);
      parentScarf.add(seg);
      scarfSegs.push(seg);
      parentScarf = seg;
    }

    // Articulated Left & Right Arms (upper sleeve + elbow pad + forearm + racing glove reaching handlebars)
    const makeArm = (side) => {
      const armPivot = new THREE.Group();
      armPivot.position.set(0.08, 0.45, side * 0.24);
      const armGeo = mergeColoredGeometries([
        // Upper arm
        paintGeometry(tubeBetween([0, 0, 0], [0.22, -0.16, side * 0.08], 0.068, 0.056, 8), '#e63946'),
        // Sculpted elbow guard
        paintGeometry(sph(0.072, 7, 6, 0.22, -0.16, side * 0.08), '#1f2937'),
        // Forearm reaching right into the grip!
        paintGeometry(tubeBetween([0.22, -0.16, side * 0.08], [0.54, -0.25, side * 0.10], 0.054, 0.044, 8), '#f8fafc'),
        // Gloved hand gripping the handlebar
        paintGeometry(sph(0.066, 8, 6, 0.56, -0.26, side * 0.10, 1.15, 0.9, 1.0), '#111827'),
        paintGeometry(box(0.08, 0.04, 0.07, 0.55, -0.22, side * 0.10), '#ffb703'),
      ]);
      const mesh = new THREE.Mesh(armGeo, this.detailMat);
      mesh.castShadow = false;
      armPivot.add(mesh);
      upperBody.add(armPivot);
      return armPivot;
    };
    const armL = makeArm(1);
    const armR = makeArm(-1);

    // Articulated 2-Segment Legs (Thigh + Knee Guard + Shin + Chunky Motocross Boot!)
    const makeLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(-0.04, 0.02, side * 0.16);
      const thighGeo = mergeColoredGeometries([
        paintGeometry(tubeBetween([0, 0, 0], [0.16, -0.24, side * 0.03], 0.082, 0.068, 8), '#1d4ed8'),
        paintGeometry(sph(0.076, 7, 6, 0.16, -0.24, side * 0.03), '#ffb703'), // knee pad!
      ]);
      const thighMesh = new THREE.Mesh(thighGeo, this.detailMat);
      thighMesh.castShadow = false;
      hip.add(thighMesh);

      const knee = new THREE.Group();
      knee.position.set(0.16, -0.24, side * 0.03);
      const shinGeo = mergeColoredGeometries([
        paintGeometry(tubeBetween([0, 0, 0], [-0.04, -0.28, 0], 0.066, 0.056, 8), '#1e293b'),
        // Shin armor plate
        paintGeometry(box(0.05, 0.18, 0.08, 0.03, -0.14, 0), '#f8fafc'),
        // Chunky motocross boot + sole + buckle accent
        paintGeometry(box(0.24, 0.12, 0.12, 0.04, -0.32, 0), '#111827'),
        paintGeometry(box(0.25, 0.035, 0.13, 0.04, -0.38, 0), '#e63946'),
        paintGeometry(box(0.07, 0.04, 0.13, -0.02, -0.27, 0), '#ffb703'),
      ]);
      const shinMesh = new THREE.Mesh(shinGeo, this.detailMat);
      shinMesh.castShadow = false;
      knee.add(shinMesh);
      hip.add(knee);

      riderRoot.add(hip);
      return { hip, knee };
    };
    const legL = makeLeg(1);
    const legR = makeLeg(-1);

    this.bodyGroup.add(riderRoot);
    this.riderParts = { riderRoot, upperBody, headGroup, scarfSegs, armL, armR, legL, legR };
  }

  _syncWheels() {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -this.wheelAngle);
    const s = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < this.wheelOffsets.length; i++) {
      const [wx, wy, wz] = this.wheelOffsets[i];
      m.compose(new THREE.Vector3(wx, wy, wz), q, s);
      this.wheelTireInstanced.setMatrixAt(i, m);
      this.wheelRimInstanced.setMatrixAt(i, m);
    }
    this.wheelTireInstanced.instanceMatrix.needsUpdate = true;
    this.wheelRimInstanced.instanceMatrix.needsUpdate = true;
  }

  triggerHornBounce() {
    this.hornBounce = 1.0;
  }

  updateContactShadow(groundWorldPos, groundNormal, jumpHeight, isSpaceJump = false) {
    if (isSpaceJump || jumpHeight > 7.5) {
      this.shadowMesh.visible = false;
      return;
    }
    this.shadowMesh.visible = true;
    this.shadowMesh.position.copy(groundWorldPos).addScaledVector(groundNormal, 0.06);
    this.shadowMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), groundNormal);
    const fade = Math.max(0.12, 1.0 - jumpHeight * 0.15);
    this.shadowMat.opacity = 0.58 * fade;
    const sc = (1.0 + jumpHeight * 0.10) * VEHICLE_SCALE;
    this.shadowMesh.scale.set(sc, 1, sc);
  }

  update(dt, linearSpeed, isAirborne, pitchRad, suspOffset, squashScale, headlightStrength, time, flipAngle, extra = {}) {
    const isPrimed = !!extra.isPrimed;
    const perfectAir = extra.perfectAirTimer || 0;
    const bank = extra.bank || 0;

    if (this.hornBounce > 0) {
      this.hornBounce = Math.max(0, this.hornBounce - dt * 4.5);
    }
    const bounceY = Math.sin(this.hornBounce * Math.PI) * 0.14;

    // Spin wheels & crankset
    this.wheelAngle += (linearSpeed * dt) / Math.max(0.2, this.wheelRadius * VEHICLE_SCALE);
    this._syncWheels();
    if (this.crankGroup) {
      this.crankGroup.rotation.z = -this.wheelAngle * 0.85;
    }

    // Body suspension & flip
    const crouchY = isPrimed && !isAirborne ? -0.07 : 0;
    this.bodyGroup.position.y = this.rideHeight + suspOffset + bounceY + crouchY;
    this.bodyGroup.rotation.z = pitchRad + flipAngle;

    // Subtle stylish mid-air whip yaw on PERFECT jumps!
    const whipAmt = isAirborne && perfectAir > 0 ? Math.sin(Math.min(1, perfectAir / 0.75) * Math.PI) * 0.24 : 0;
    this.bodyGroup.rotation.y = whipAmt;

    const sx = 1 + (1 - squashScale) * 0.26;
    const sy = squashScale;
    this.bodyGroup.scale.set(sx, sy, sx);

    // Visible compressing rear mono-shock coil spring
    if (this.rearShockGroup) {
      const comp = Math.max(0.68, Math.min(1.24, 1.0 + suspOffset * 1.15 + crouchY * 1.6));
      this.rearShockGroup.scale.set(1, comp, 1);
    }

    // Expressive animated rider posture!
    if (this.riderParts) {
      const rp = this.riderParts;
      const pedalPhase = this.wheelAngle * 0.85;

      if (!isAirborne) {
        // Energetic pedaling on the ground!
        const lSin = Math.sin(pedalPhase);
        const rSin = Math.sin(pedalPhase + Math.PI);
        rp.legL.hip.rotation.z = -0.15 + lSin * 0.42;
        rp.legL.knee.rotation.z = -0.35 - Math.max(0, lSin) * 0.52;
        rp.legR.hip.rotation.z = -0.15 + rSin * 0.42;
        rp.legR.knee.rotation.z = -0.35 - Math.max(0, rSin) * 0.52;

        // Crouch eagerly when primed inside a glowing launch cue!
        const crouchLean = isPrimed ? -0.26 : 0;
        const speedBob = Math.sin(pedalPhase * 2) * 0.03;
        rp.upperBody.position.y = (isPrimed ? -0.09 : 0) + speedBob + suspOffset * 0.18;
        rp.upperBody.rotation.z = crouchLean - Math.max(0, linearSpeed - 10) * 0.015;
        rp.upperBody.rotation.x = bank * 0.35;
        rp.headGroup.rotation.z = isPrimed ? 0.16 : 0.05;

        // Elbows flex smoothly over bumps & crouches
        const armFlex = isPrimed ? 0.18 : suspOffset * -0.45;
        rp.armL.rotation.z = armFlex;
        rp.armR.rotation.z = armFlex;
      } else {
        // Athletic mid-air stance: knees bent into bike; on PERFECT jump, triumphant air stand-up + one-hand pump!
        const isPerf = perfectAir > 0.08;
        rp.legL.hip.rotation.z = isPerf ? 0.18 : 0.06;
        rp.legL.knee.rotation.z = isPerf ? -0.72 : -0.48;
        rp.legR.hip.rotation.z = isPerf ? -0.20 : -0.14;
        rp.legR.knee.rotation.z = isPerf ? -0.58 : -0.42;

        rp.upperBody.position.y = isPerf ? 0.08 : 0.02;
        rp.upperBody.rotation.z = isPerf ? 0.16 : -0.08;
        rp.upperBody.rotation.x = isPerf ? 0.16 : 0;
        rp.headGroup.rotation.z = -0.06;

        rp.armL.rotation.z = isPerf ? 0.15 : -0.08;
        // Celebratory right-arm fist pump during a PERFECT jump!
        rp.armR.rotation.z = isPerf ? 1.15 : -0.08;
      }

      // Dynamic 4-segment scarf/cape ripple driven by forward speed & airflow
      const windAmp = 0.22 + Math.min(0.28, linearSpeed * 0.016) + (isAirborne ? 0.16 : 0);
      for (let i = 0; i < rp.scarfSegs.length; i++) {
        const seg = rp.scarfSegs[i];
        seg.rotation.y = Math.sin(time * 13 - i * 1.15) * windAmp;
        seg.rotation.z = (isAirborne ? -0.18 : 0.06) + Math.cos(time * 10 - i * 0.9) * (windAmp * 0.65);
      }
    }

    // Headlight strictly gated by headlightStrength (OFF in daylight, ON in caves or night)
    const hl = Math.max(0, Math.min(1, headlightStrength));
    this.headlight.intensity = hl * 16.0;
    this.headlightFill.intensity = hl * 5.2;
    this.beamMat.opacity = hl * 0.44;
    this.beamMesh.visible = hl > 0.02;
    this.glowMat.opacity = hl * 0.85;
    this.lensGlow.visible = hl > 0.02;
    this.ledFrontMat.emissiveIntensity = hl * 2.2;
  }
}
