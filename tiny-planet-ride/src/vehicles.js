import * as THREE from '../vendor/three.module.min.js';
import {
  paintGeometry,
  mergeColoredGeometries,
  createBeamGradientTexture,
  createRadialGlowTexture,
  createStarGeometry,
} from './geo-utils.js';

export const VEHICLE_SCALE = 1.35;
export const VEHICLE_TYPES = ['bmx', 'monster', 'bronco', 'pickup', 'fire', 'rally'];

export const PAINTS = [
  { id: 'red', hex: '#e63946', matte: false },
  { id: 'blue', hex: '#2196f3', matte: false },
  { id: 'yellow', hex: '#ffb703', matte: false },
  { id: 'green', hex: '#43aa2b', matte: false },
  { id: 'orange', hex: '#fb6f24', matte: false },
  { id: 'purple', hex: '#8b5cf6', matte: false },
  { id: 'white', hex: '#f4f6f8', matte: false },
  { id: 'black', hex: '#242933', matte: true },
];

export const WHEEL_STYLES = [
  { id: 'street', radiusScale: 1.0, widthScale: 1.0, rideHeightOffset: 0.0 },
  { id: 'knobby', radiusScale: 1.12, widthScale: 1.15, rideHeightOffset: 0.08 },
  { id: 'monster', radiusScale: 1.40, widthScale: 1.46, rideHeightOffset: 0.24 },
  { id: 'star', radiusScale: 1.16, widthScale: 1.15, rideHeightOffset: 0.10 },
];

export const BADGES = ['horse', 'oval', 'star', 'bolt', 'crown', 'shield'];
export const ACCESSORIES = ['none', 'lightbar', 'flag', 'surfboard', 'flames'];

export const DEFAULT_CUSTOMIZATION = {
  vehicle: 'bmx',
  paint: 2, // bright yellow BMX hero
  wheel: 0,
  badge: 0,
  accessory: 0,
};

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

function buildWheelArch(archRadius, width, depth, colorHex) {
  const parts = [];
  const segs = 7;
  for (let i = 0; i < segs; i++) {
    const a = (i / (segs - 1)) * Math.PI;
    const x = Math.cos(a) * archRadius;
    const y = Math.sin(a) * archRadius;
    const segLen = (archRadius * Math.PI) / segs * 1.15;
    parts.push(paintGeometry(box(segLen, 0.11, depth, x, y, 0, 0, 0, a - Math.PI / 2), colorHex));
  }
  return parts;
}

function buildWheelParts(baseR, baseW, styleId, isBike) {
  const style = WHEEL_STYLES[styleId] || WHEEL_STYLES[0];
  const r = baseR * style.radiusScale;
  const w = baseW * style.widthScale * (isBike ? 0.62 : 1.0);
  const tireParts = [];
  const rimParts = [];

  // Main tire carcass + rounded shoulders
  tireParts.push(paintGeometry(cyl(r * 0.96, r * 0.96, w * 0.96, 20, 0, 0, 0, Math.PI / 2, 0, 0), '#1a1e26'));
  tireParts.push(paintGeometry(cyl(r * 0.84, r * 0.84, w * 1.04, 18, 0, 0, 0, Math.PI / 2, 0, 0), '#282e3a'));

  // Deep tread lugs (all styles have sculpted tread; knobby/monster have deep chunky lugs)
  const lugCount = style.id === 'monster' ? 14 : style.id === 'knobby' ? 12 : 14;
  const lugH = style.id === 'monster' ? r * 0.17 : style.id === 'knobby' ? r * 0.12 : r * 0.055;
  const lugW = style.id === 'street' ? r * 0.14 : r * 0.19;
  for (let i = 0; i < lugCount; i++) {
    const a = (i / lugCount) * Math.PI * 2;
    const lx = Math.cos(a) * (r * 0.96 + lugH * 0.35);
    const ly = Math.sin(a) * (r * 0.96 + lugH * 0.35);
    tireParts.push(paintGeometry(box(lugH, lugW, w * 0.88, lx, ly, 0, 0, 0, a), '#141820'));
  }

  // Gleaming alloy rim dish + outer lip + 5 radial spokes + center hub cap
  const rimCol = style.id === 'star' ? '#ffd43b' : '#e6edf7';
  const innerRimCol = style.id === 'star' ? '#d99b00' : '#94a3b8';
  rimParts.push(paintGeometry(cyl(r * 0.56, r * 0.56, w * 1.06, 16, 0, 0, 0, Math.PI / 2, 0, 0), innerRimCol));
  rimParts.push(paintGeometry(cyl(r * 0.60, r * 0.60, w * 0.98, 16, 0, 0, 0, Math.PI / 2, 0, 0), rimCol));

  const spokeCount = isBike ? 6 : 5;
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    const sx = Math.cos(a) * (r * 0.30);
    const sy = Math.sin(a) * (r * 0.30);
    rimParts.push(paintGeometry(box(r * 0.48, r * 0.10, w * 1.12, sx, sy, 0, 0, 0, a), rimCol));
  }
  rimParts.push(paintGeometry(cyl(r * 0.20, r * 0.20, w * 1.16, 12, 0, 0, 0, Math.PI / 2, 0, 0), '#cbd5e1'));

  if (style.id === 'star') {
    for (const side of [1, -1]) {
      const sg = createStarGeometry(r * 0.48, r * 0.22, 0.045);
      sg.translate(0, 0, side * w * 0.57);
      rimParts.push(paintGeometry(sg, '#ffe047'));
    }
  }

  return {
    tireGeo: mergeColoredGeometries(tireParts),
    rimGeo: mergeColoredGeometries(rimParts),
    radius: r,
    width: w,
  };
}

function buildBadgeParts(badgeId) {
  const chromeParts = [];
  const colorParts = [];

  // Beveled chrome backing frame
  chromeParts.push(paintGeometry(box(0.055, 0.33, 0.39, 0, 0, 0), '#eef4fc'));

  const makeShapeGeo = (shape, depth = 0.05) => {
    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 1,
    });
    g.center();
    g.rotateY(Math.PI / 2);
    g.translate(0.05, 0, 0);
    return g;
  };

  if (badgeId === 'horse') {
    const s = new THREE.Shape();
    s.moveTo(-0.11, -0.09);
    s.lineTo(-0.07, -0.01);
    s.lineTo(-0.12, 0.03);
    s.lineTo(-0.04, 0.05);
    s.lineTo(0.03, 0.08);
    s.lineTo(0.06, 0.13);
    s.lineTo(0.11, 0.10);
    s.lineTo(0.08, 0.05);
    s.lineTo(0.11, -0.03);
    s.lineTo(0.07, -0.09);
    s.lineTo(0.03, -0.02);
    s.lineTo(-0.04, -0.02);
    s.closePath();
    chromeParts.push(paintGeometry(makeShapeGeo(s), '#ffffff'));
  } else if (badgeId === 'oval') {
    const outer = cyl(0.145, 0.145, 0.05, 16, 0.035, 0, 0, 0, 0, Math.PI / 2);
    outer.scale(1, 0.72, 1.25);
    colorParts.push(paintGeometry(outer, '#1664d9'));
    const inner = cyl(0.095, 0.095, 0.06, 14, 0.048, 0, 0, 0, 0, Math.PI / 2);
    inner.scale(1, 0.65, 1.15);
    chromeParts.push(paintGeometry(inner, '#f8fbff'));
  } else if (badgeId === 'star') {
    const ring = cyl(0.14, 0.14, 0.04, 16, 0.03, 0, 0, 0, 0, Math.PI / 2);
    colorParts.push(paintGeometry(ring, '#222834'));
    const sg = createStarGeometry(0.12, 0.055, 0.05);
    sg.rotateY(Math.PI / 2);
    sg.translate(0.058, 0, 0);
    chromeParts.push(paintGeometry(sg, '#ffd524'));
  } else if (badgeId === 'bolt') {
    const s = new THREE.Shape();
    s.moveTo(0.03, 0.13);
    s.lineTo(-0.08, 0.01);
    s.lineTo(-0.01, 0.01);
    s.lineTo(-0.04, -0.13);
    s.lineTo(0.09, 0.0);
    s.lineTo(0.01, 0.0);
    s.closePath();
    colorParts.push(paintGeometry(makeShapeGeo(s), '#ffe12b'));
  } else if (badgeId === 'crown') {
    const s = new THREE.Shape();
    s.moveTo(-0.12, -0.08);
    s.lineTo(-0.13, 0.08);
    s.lineTo(-0.05, 0.01);
    s.lineTo(0.0, 0.11);
    s.lineTo(0.05, 0.01);
    s.lineTo(0.13, 0.08);
    s.lineTo(0.12, -0.08);
    s.closePath();
    chromeParts.push(paintGeometry(makeShapeGeo(s), '#ffd524'));
  } else {
    const s = new THREE.Shape();
    s.moveTo(-0.10, 0.11);
    s.lineTo(0.10, 0.11);
    s.lineTo(0.10, -0.01);
    s.lineTo(0.0, -0.12);
    s.lineTo(-0.10, -0.01);
    s.closePath();
    colorParts.push(paintGeometry(makeShapeGeo(s), '#e63946'));
    colorParts.push(paintGeometry(box(0.06, 0.18, 0.05, 0.055, 0.0, 0), '#ffd524'));
  }

  return {
    chromeGeo: mergeColoredGeometries(chromeParts),
    colorGeo: colorParts.length ? mergeColoredGeometries(colorParts) : null,
  };
}

export class VehicleRig {
  constructor(textures = null) {
    this.group = new THREE.Group();
    this.group.scale.setScalar(VEHICLE_SCALE);
    this.bodyGroup = new THREE.Group();
    this.group.add(this.bodyGroup);

    // Clearcoat physical paint for gleaming toy-box reflections
    this.paintMat = new THREE.MeshPhysicalMaterial({
      color: 0xffb703,
      roughness: 0.22,
      metalness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.35,
    });

    this.chromeMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.14,
      metalness: 0.90,
      envMapIntensity: 1.65,
    });

    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x5cc4ff,
      roughness: 0.08,
      metalness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.5,
    });

    this.detailMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.56,
      metalness: 0.10,
      envMapIntensity: 0.85,
    });

    this.ledFrontMat = new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: new THREE.Color(0xfff0b8),
      emissiveIntensity: 0.0,
      roughness: 0.18,
    });

    this.taillightMat = new THREE.MeshStandardMaterial({
      color: 0xff2b38,
      emissive: new THREE.Color(0xff1e2d),
      emissiveIntensity: 0.95,
      roughness: 0.22,
    });

    this.emissiveMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.22,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.05,
    });

    this.flameMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
    });

    // Headlight SpotLight + warm near-fill PointLight + volumetric beam cone + lens glows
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

    const beamGeo = new THREE.ConeGeometry(2.7, 10.2, 20, 1, true);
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

    // Lens glow discs (only visible when headlights are ON)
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
    this.lensGlows = [
      new THREE.Mesh(glowGeo, this.glowMat),
      new THREE.Mesh(glowGeo, this.glowMat),
    ];
    this.bodyGroup.add(this.lensGlows[0], this.lensGlows[1]);

    // Soft grounded contact shadow mesh (caller adds shadowMesh to scene)
    const shTex = textures && textures.contactShadow ? textures.contactShadow : null;
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: shTex,
      color: 0x100c08,
      transparent: true,
      opacity: shTex ? 0.56 : 0.0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const shGeo = new THREE.PlaneGeometry(3.4, 2.3);
    shGeo.rotateX(-Math.PI / 2);
    this.shadowMesh = new THREE.Mesh(shGeo, this.shadowMat);

    this.wheelTireInstanced = null;
    this.wheelRimInstanced = null;
    this.wheelOffsets = [];
    this.wheelAngle = 0;
    this.strutAssemblies = [];
    this.riderParts = null;
    this.cargoParts = null;
    this.lightbarMeshes = [];
    this.flameMeshes = [];
    this.flagMesh = null;

    this.wheelRadius = 0.44;
    this.rideHeight = 0.44;
    this.hornBounce = 0;
    this.config = { ...DEFAULT_CUSTOMIZATION };

    this.rebuild(this.config);
  }

  _clearDynamicChildren() {
    const keep = new Set([
      this.headlight,
      this.headlightTarget,
      this.headlightFill,
      this.beamMesh,
      this.lensGlows[0],
      this.lensGlows[1],
    ]);
    for (let i = this.bodyGroup.children.length - 1; i >= 0; i--) {
      const ch = this.bodyGroup.children[i];
      if (!keep.has(ch)) {
        if (ch.geometry) ch.geometry.dispose();
        this.bodyGroup.remove(ch);
      }
    }
    this.wheelTireInstanced = null;
    this.wheelRimInstanced = null;
    this.wheelOffsets = [];
    this.strutAssemblies = [];
    this.riderParts = null;
    this.cargoParts = null;
    this.lightbarMeshes = [];
    this.flameMeshes = [];
    this.flagMesh = null;
  }

  rebuild(newConfig) {
    this.config = { ...this.config, ...newConfig };
    this._clearDynamicChildren();

    const type = VEHICLE_TYPES.includes(this.config.vehicle) ? this.config.vehicle : 'bmx';
    const paint = PAINTS[this.config.paint] || PAINTS[2];
    const wheelIdx = Math.max(0, Math.min(WHEEL_STYLES.length - 1, this.config.wheel | 0));
    const wheelStyle = WHEEL_STYLES[wheelIdx];
    const badgeId = BADGES[this.config.badge % BADGES.length];
    const accId = ACCESSORIES[this.config.accessory % ACCESSORIES.length];

    this.paintMat.color.set(paint.hex);
    this.paintMat.roughness = paint.matte ? 0.68 : 0.20;
    this.paintMat.metalness = paint.matte ? 0.06 : 0.16;
    this.paintMat.clearcoat = paint.matte ? 0.06 : 1.0;

    const isBike = type === 'bmx';
    const baseWheelR = type === 'monster' ? 0.56 : type === 'bmx' ? 0.40 : 0.42;
    const baseWheelW = type === 'monster' ? 0.44 : 0.34;
    const builtWheel = buildWheelParts(baseWheelR, baseWheelW, wheelIdx, isBike);
    this.wheelRadius = builtWheel.radius;
    this.rideHeight = builtWheel.radius + wheelStyle.rideHeightOffset;

    const wheelCoords = this._getWheelCoords(type);
    const wheelY = -wheelStyle.rideHeightOffset;

    this.wheelTireInstanced = new THREE.InstancedMesh(builtWheel.tireGeo, this.detailMat, wheelCoords.length);
    this.wheelTireInstanced.castShadow = true;
    this.wheelTireInstanced.receiveShadow = true;

    this.wheelRimInstanced = new THREE.InstancedMesh(builtWheel.rimGeo, this.chromeMat, wheelCoords.length);
    this.wheelRimInstanced.castShadow = false;
    this.wheelRimInstanced.receiveShadow = true;

    this.wheelOffsets = wheelCoords.map(([wx, wz]) => [wx, wheelY, wz]);
    this._syncWheels();
    this.bodyGroup.add(this.wheelTireInstanced, this.wheelRimInstanced);

    const paintGeos = [];
    const chromeGeos = [];
    const glassGeos = [];
    const detailGeos = [];
    const ledFrontGeos = [];
    const taillightGeos = [];

    let badgePos = { x: 1.05, y: 0.42, z: 0, scale: 1.0 };
    let hoodBadgePos = null;
    let roofAnchor = { x: -0.1, y: 1.18, z: 0 };
    let backAnchor = { x: -0.95, y: 0.78, z: 0 };
    let headlightOrigin = { x: 1.15, y: 0.62, zSpread: 0.42 };

    // Shared helper to add sculpted wheel arches & visible compressing coil-over struts on 4-wheelers
    const addFourWheelSuspension = (archY, archR, archZ, strutTopY, coilHex = '#ff3b30') => {
      for (const [wx, wz] of wheelCoords) {
        const signZ = wz >= 0 ? 1 : -1;
        for (const archSeg of buildWheelArch(archR, 0.2, 0.24, '#242a34')) {
          archSeg.translate(wx, archY, signZ * archZ);
          detailGeos.push(archSeg);
        }
        this._buildCoilOverStrut(wx, signZ * (Math.abs(wz) - 0.16), wheelY + 0.08, strutTopY, coilHex);
      }
    };

    if (type === 'bmx') {
      // Sculpted tubular BMX frame
      paintGeos.push(cyl(0.056, 0.056, 0.94, 10, 0.0, 0.36, 0, 0, 0, -Math.PI * 0.46));
      paintGeos.push(cyl(0.056, 0.056, 0.92, 10, 0.16, 0.12, 0, 0, 0, -Math.PI * 0.22));
      paintGeos.push(cyl(0.05, 0.05, 0.66, 10, -0.35, 0.24, 0, 0, 0, 0.32));
      paintGeos.push(cyl(0.058, 0.052, 0.80, 10, 0.56, 0.32, 0, 0, 0, 0.35));
      paintGeos.push(cyl(0.045, 0.045, 0.74, 10, -0.48, 0.02, 0, 0, 0, Math.PI * 0.48));

      // Chrome handlebars, stem, crankset & fork crown
      chromeGeos.push(paintGeometry(cyl(0.042, 0.042, 0.72, 10, 0.42, 0.74, 0, Math.PI / 2, 0, 0), '#f4f8ff'));
      chromeGeos.push(paintGeometry(cyl(0.05, 0.05, 0.16, 8, 0.44, 0.66, 0, 0, 0, 0.35), '#f4f8ff'));
      chromeGeos.push(paintGeometry(cyl(0.12, 0.12, 0.12, 12, -0.18, 0.02, 0, Math.PI / 2, 0, 0), '#dbe4f0'));
      chromeGeos.push(paintGeometry(cyl(0.095, 0.085, 0.13, 12, 0.52, 0.60, 0, 0, 0, Math.PI / 2), '#f4f8ff'));

      // Grips & seat
      detailGeos.push(paintGeometry(cyl(0.058, 0.058, 0.18, 8, 0.42, 0.74, 0.33, Math.PI / 2, 0, 0), '#1f252e'));
      detailGeos.push(paintGeometry(cyl(0.058, 0.058, 0.18, 8, 0.42, 0.74, -0.33, Math.PI / 2, 0, 0), '#1f252e'));
      detailGeos.push(paintGeometry(box(0.30, 0.09, 0.17, -0.42, 0.56, 0, 0, 0, 0.1), '#232833'));

      // Glowing front LED & rear red reflector/taillight
      ledFrontGeos.push(cyl(0.075, 0.075, 0.04, 12, 0.59, 0.60, 0, 0, 0, Math.PI / 2));
      taillightGeos.push(box(0.06, 0.08, 0.10, -0.56, 0.52, 0));

      this._buildBmxRider();

      badgePos = { x: 0.56, y: 0.50, z: 0, scale: 0.78 };
      roofAnchor = { x: -0.1, y: 1.56, z: 0 };
      backAnchor = { x: -0.68, y: 0.68, z: 0 };
      headlightOrigin = { x: 0.62, y: 0.60, zSpread: 0.0 };
    } else if (type === 'monster') {
      // Lifted Monster Truck body + sculpted hood & cab
      paintGeos.push(box(2.08, 0.48, 1.24, 0, 0.68, 0));
      paintGeos.push(box(0.98, 0.48, 1.14, 0.10, 1.14, 0));
      paintGeos.push(box(0.68, 0.14, 1.06, 0.72, 0.94, 0, 0, 0, -0.10));

      // Chassis frame & visible compressing coil-over struts
      detailGeos.push(paintGeometry(box(1.92, 0.18, 0.78, 0, 0.36, 0), '#242a34'));
      addFourWheelSuspension(0.46, 0.52, 0.62, 0.54, '#ff3b30');

      // Glass cab wrap + mirrors
      glassGeos.push(box(1.01, 0.32, 0.96, 0.12, 1.14, 0));
      detailGeos.push(paintGeometry(box(0.10, 0.12, 0.12, 0.54, 1.02, 0.64), '#282e38'));
      detailGeos.push(paintGeometry(box(0.10, 0.12, 0.12, 0.54, 1.02, -0.64), '#282e38'));

      // Chrome bumpers & grille frame
      chromeGeos.push(paintGeometry(box(0.18, 0.20, 1.32, 1.10, 0.46, 0), '#eef4fc'));
      chromeGeos.push(paintGeometry(box(0.16, 0.20, 1.32, -1.10, 0.46, 0), '#eef4fc'));
      chromeGeos.push(paintGeometry(box(0.08, 0.28, 1.02, 1.06, 0.70, 0), '#eef4fc'));
      detailGeos.push(paintGeometry(box(0.09, 0.20, 0.88, 1.07, 0.70, 0), '#262c36'));

      // LED headlights & red taillights
      ledFrontGeos.push(cyl(0.10, 0.10, 0.06, 12, 1.08, 0.70, 0.44, 0, 0, Math.PI / 2));
      ledFrontGeos.push(cyl(0.10, 0.10, 0.06, 12, 1.08, 0.70, -0.44, 0, 0, Math.PI / 2));
      taillightGeos.push(box(0.06, 0.18, 0.14, -1.06, 0.70, 0.46));
      taillightGeos.push(box(0.06, 0.18, 0.14, -1.06, 0.70, -0.46));

      badgePos = { x: 1.10, y: 0.70, z: 0, scale: 1.05 };
      hoodBadgePos = { x: 0.78, y: 0.99, z: 0, rx: 0, rz: -Math.PI * 0.45, scale: 0.85 };
      roofAnchor = { x: 0.10, y: 1.40, z: 0 };
      backAnchor = { x: -0.95, y: 0.95, z: 0 };
      headlightOrigin = { x: 1.12, y: 0.70, zSpread: 0.44 };
    } else if (type === 'bronco') {
      // Classic boxy 2-door Bronco
      paintGeos.push(box(2.14, 0.56, 1.24, 0, 0.50, 0));
      paintGeos.push(box(0.84, 0.10, 1.10, 0.64, 0.80, 0, 0, 0, -0.04));

      // White contrast hardtop roof + pillars + glass
      detailGeos.push(paintGeometry(box(1.20, 0.46, 1.14, -0.34, 0.98, 0), '#f6f8fb'));
      glassGeos.push(box(1.12, 0.30, 1.18, -0.34, 0.96, 0));
      detailGeos.push(paintGeometry(box(0.12, 0.48, 1.04, -0.85, 0.98, 0), '#f6f8fb'));
      detailGeos.push(paintGeometry(box(0.10, 0.48, 1.04, 0.18, 0.98, 0, 0, 0, -0.14), '#f6f8fb'));

      addFourWheelSuspension(0.24, 0.46, 0.62, 0.44, '#ffb703');

      // Chrome grille, bumpers, side mirrors & spare tire
      chromeGeos.push(paintGeometry(box(0.09, 0.30, 1.08, 1.08, 0.53, 0), '#eef4fc'));
      chromeGeos.push(paintGeometry(box(0.18, 0.18, 1.32, 1.14, 0.28, 0), '#e2eaf4'));
      chromeGeos.push(paintGeometry(box(0.18, 0.18, 1.32, -1.14, 0.28, 0), '#e2eaf4'));
      detailGeos.push(paintGeometry(box(0.08, 0.20, 0.74, 1.10, 0.53, 0), '#282e38'));
      detailGeos.push(paintGeometry(box(0.10, 0.12, 0.12, 0.32, 0.84, 0.65), '#282e38'));
      detailGeos.push(paintGeometry(box(0.10, 0.12, 0.12, 0.32, 0.84, -0.65), '#282e38'));

      // Spare tire
      detailGeos.push(paintGeometry(cyl(0.34, 0.34, 0.24, 16, -1.20, 0.60, 0, 0, 0, Math.PI / 2), '#1f242c'));
      chromeGeos.push(paintGeometry(cyl(0.18, 0.18, 0.26, 12, -1.20, 0.60, 0, 0, 0, Math.PI / 2), '#eef4fc'));

      // LED headlights & red taillights
      ledFrontGeos.push(cyl(0.11, 0.11, 0.07, 12, 1.11, 0.54, 0.42, 0, 0, Math.PI / 2));
      ledFrontGeos.push(cyl(0.11, 0.11, 0.07, 12, 1.11, 0.54, -0.42, 0, 0, Math.PI / 2));
      taillightGeos.push(box(0.06, 0.20, 0.14, -1.08, 0.56, 0.50));
      taillightGeos.push(box(0.06, 0.20, 0.14, -1.08, 0.56, -0.50));

      badgePos = { x: 1.13, y: 0.53, z: 0, scale: 1.0 };
      hoodBadgePos = { x: 0.78, y: 0.83, z: 0, rx: 0, rz: -Math.PI * 0.45, scale: 0.92 };
      roofAnchor = { x: -0.32, y: 1.24, z: 0 };
      backAnchor = { x: -1.16, y: 0.94, z: 0 };
      headlightOrigin = { x: 1.14, y: 0.54, zSpread: 0.42 };
    } else if (type === 'pickup') {
      // Chunky cab + open cargo bed
      paintGeos.push(box(1.32, 0.54, 1.24, 0.44, 0.50, 0));
      paintGeos.push(box(0.96, 0.48, 1.14, 0.28, 0.98, 0));
      paintGeos.push(box(0.98, 0.22, 1.24, -0.68, 0.34, 0));
      paintGeos.push(box(0.98, 0.34, 0.14, -0.68, 0.59, 0.55));
      paintGeos.push(box(0.98, 0.34, 0.14, -0.68, 0.59, -0.55));
      paintGeos.push(box(0.14, 0.34, 1.24, -1.12, 0.59, 0));

      addFourWheelSuspension(0.24, 0.45, 0.62, 0.44, '#3b82f6');

      glassGeos.push(box(0.99, 0.32, 1.0, 0.30, 0.98, 0));
      chromeGeos.push(paintGeometry(box(0.09, 0.28, 0.92, 1.10, 0.50, 0), '#eef4fc'));
      chromeGeos.push(paintGeometry(box(0.16, 0.18, 1.28, 1.14, 0.26, 0), '#e2eaf4'));
      chromeGeos.push(paintGeometry(box(0.16, 0.18, 1.28, -1.18, 0.26, 0), '#e2eaf4'));
      detailGeos.push(paintGeometry(box(0.09, 0.18, 0.72, 1.11, 0.50, 0), '#282e38'));

      ledFrontGeos.push(cyl(0.10, 0.10, 0.06, 12, 1.12, 0.50, 0.44, 0, 0, Math.PI / 2));
      ledFrontGeos.push(cyl(0.10, 0.10, 0.06, 12, 1.12, 0.50, -0.44, 0, 0, Math.PI / 2));
      taillightGeos.push(box(0.06, 0.18, 0.14, -1.19, 0.56, 0.48));
      taillightGeos.push(box(0.06, 0.18, 0.14, -1.19, 0.56, -0.48));

      this._buildPickupCargo();

      badgePos = { x: 1.14, y: 0.50, z: 0, scale: 1.0 };
      hoodBadgePos = { x: 0.84, y: 0.79, z: 0, rx: 0, rz: -Math.PI * 0.45, scale: 0.85 };
      roofAnchor = { x: 0.28, y: 1.23, z: 0 };
      backAnchor = { x: -1.10, y: 0.78, z: 0 };
      headlightOrigin = { x: 1.16, y: 0.50, zSpread: 0.44 };
    } else if (type === 'fire') {
      // Chunky Fire Truck
      paintGeos.push(box(2.28, 0.62, 1.26, 0, 0.54, 0));
      paintGeos.push(box(0.94, 0.48, 1.18, 0.64, 1.04, 0));

      addFourWheelSuspension(0.24, 0.45, 0.63, 0.44, '#ff3b30');

      detailGeos.push(paintGeometry(box(2.30, 0.12, 1.28, 0, 0.56, 0), '#f6f8fb'));
      glassGeos.push(box(0.97, 0.30, 1.04, 0.66, 1.04, 0));
      chromeGeos.push(paintGeometry(box(0.95, 0.34, 1.30, -0.48, 0.48, 0), '#dce5f2'));
      chromeGeos.push(paintGeometry(box(0.09, 0.32, 0.96, 1.15, 0.54, 0), '#eef4fc'));
      chromeGeos.push(paintGeometry(box(0.18, 0.18, 1.34, 1.18, 0.26, 0), '#eef4fc'));
      chromeGeos.push(paintGeometry(box(1.16, 0.06, 0.06, -0.42, 0.94, 0.22), '#e5edf7'));
      chromeGeos.push(paintGeometry(box(1.16, 0.06, 0.06, -0.42, 0.94, -0.22), '#e5edf7'));
      for (let lx = -0.88; lx <= 0.05; lx += 0.22) {
        chromeGeos.push(paintGeometry(box(0.05, 0.05, 0.44, lx, 0.94, 0), '#cfd9e6'));
      }

      ledFrontGeos.push(cyl(0.10, 0.10, 0.06, 12, 1.17, 0.52, 0.44, 0, 0, Math.PI / 2));
      ledFrontGeos.push(cyl(0.10, 0.10, 0.06, 12, 1.17, 0.52, -0.44, 0, 0, Math.PI / 2));
      taillightGeos.push(box(0.06, 0.22, 0.14, -1.15, 0.58, 0.50));
      taillightGeos.push(box(0.06, 0.22, 0.14, -1.15, 0.58, -0.50));

      this._buildLightbar(0.66, 1.34);

      badgePos = { x: 1.19, y: 0.54, z: 0, scale: 1.0 };
      roofAnchor = { x: 0.66, y: 1.29, z: 0 };
      backAnchor = { x: -1.10, y: 0.86, z: 0 };
      headlightOrigin = { x: 1.20, y: 0.52, zSpread: 0.44 };
    } else {
      // Rally / Dune Buggy
      paintGeos.push(box(1.90, 0.36, 1.06, 0, 0.34, 0));
      paintGeos.push(box(0.76, 0.24, 0.90, 0.62, 0.46, 0, 0, 0, -0.18));
      paintGeos.push(box(0.34, 0.08, 1.22, -0.94, 1.00, 0, 0, 0, 0.16));

      addFourWheelSuspension(0.24, 0.45, 0.60, 0.42, '#ffb703');

      // Rollcage + chrome turbo engine + rear wing struts
      detailGeos.push(paintGeometry(cyl(0.052, 0.052, 0.84, 8, 0.12, 0.74, 0.38, 0, 0, -0.45), '#262c36'));
      detailGeos.push(paintGeometry(cyl(0.052, 0.052, 0.84, 8, 0.12, 0.74, -0.38, 0, 0, -0.45), '#262c36'));
      detailGeos.push(paintGeometry(box(0.64, 0.08, 0.84, -0.18, 1.00, 0), '#262c36'));
      detailGeos.push(paintGeometry(cyl(0.052, 0.052, 0.66, 8, -0.52, 0.70, 0.38, 0, 0, 0.42), '#262c36'));
      detailGeos.push(paintGeometry(cyl(0.052, 0.052, 0.66, 8, -0.52, 0.70, -0.38, 0, 0, 0.42), '#262c36'));
      chromeGeos.push(paintGeometry(box(0.46, 0.28, 0.56, -0.74, 0.58, 0), '#dce5f2'));
      detailGeos.push(paintGeometry(box(0.14, 0.36, 0.06, -0.92, 0.80, 0.36), '#2a303b'));
      detailGeos.push(paintGeometry(box(0.14, 0.36, 0.06, -0.92, 0.80, -0.36), '#2a303b'));
      glassGeos.push(box(0.48, 0.26, 0.72, 0.18, 0.76, 0, 0, 0, -0.38));

      ledFrontGeos.push(cyl(0.12, 0.12, 0.08, 12, 0.96, 0.56, 0.24, 0, 0, Math.PI / 2));
      ledFrontGeos.push(cyl(0.12, 0.12, 0.08, 12, 0.96, 0.56, -0.24, 0, 0, Math.PI / 2));
      taillightGeos.push(box(0.06, 0.14, 0.16, -0.96, 0.48, 0.38));
      taillightGeos.push(box(0.06, 0.14, 0.16, -0.96, 0.48, -0.38));

      badgePos = { x: 1.00, y: 0.40, z: 0, scale: 0.9 };
      hoodBadgePos = { x: 0.65, y: 0.60, z: 0, rx: 0, rz: -Math.PI * 0.40, scale: 0.85 };
      roofAnchor = { x: -0.18, y: 1.06, z: 0 };
      backAnchor = { x: -1.00, y: 0.64, z: 0 };
      headlightOrigin = { x: 1.05, y: 0.56, zSpread: 0.24 };
    }

    const addPartMesh = (geos, mat, cast = true) => {
      if (!geos.length) return;
      const m = new THREE.Mesh(mergeColoredGeometries(geos), mat);
      m.castShadow = cast;
      m.receiveShadow = true;
      this.bodyGroup.add(m);
    };

    addPartMesh(paintGeos, this.paintMat, true);
    addPartMesh(detailGeos, this.detailMat, true);
    addPartMesh(chromeGeos, this.chromeMat, true);
    addPartMesh(glassGeos, this.glassMat, false);
    addPartMesh(ledFrontGeos, this.ledFrontMat, false);
    addPartMesh(taillightGeos, this.taillightMat, false);

    // Prominent Chrome Grille Badge (+ optional Hood Badge)
    const badgeParts = buildBadgeParts(badgeId);
    const placeBadge = (posObj) => {
      const mChrome = new THREE.Mesh(badgeParts.chromeGeo, this.chromeMat);
      mChrome.position.set(posObj.x, posObj.y, posObj.z);
      mChrome.rotation.set(posObj.rx || 0, 0, posObj.rz || 0);
      mChrome.scale.setScalar(posObj.scale);
      this.bodyGroup.add(mChrome);

      if (badgeParts.colorGeo) {
        const mCol = new THREE.Mesh(badgeParts.colorGeo, this.detailMat);
        mCol.position.set(posObj.x, posObj.y, posObj.z);
        mCol.rotation.set(posObj.rx || 0, 0, posObj.rz || 0);
        mCol.scale.setScalar(posObj.scale);
        this.bodyGroup.add(mCol);
      }
    };
    placeBadge(badgePos);
    if (hoodBadgePos) placeBadge(hoodBadgePos);

    this._buildAccessory(accId, type, roofAnchor, backAnchor);

    // Position headlight & lens glow halos
    this.headlight.position.set(headlightOrigin.x, headlightOrigin.y, 0);
    this.beamMesh.position.set(headlightOrigin.x, headlightOrigin.y, 0);
    this.lensGlows[0].position.set(headlightOrigin.x + 0.04, headlightOrigin.y, headlightOrigin.zSpread);
    this.lensGlows[1].position.set(headlightOrigin.x + 0.04, headlightOrigin.y, -headlightOrigin.zSpread);
    this.lensGlows[1].visible = headlightOrigin.zSpread > 0.01;
  }

  _buildCoilOverStrut(wx, wz, bottomY, topY, coilHex) {
    const height = Math.max(0.22, topY - bottomY);
    const strutGroup = new THREE.Group();
    strutGroup.position.set(wx, bottomY, wz);

    const parts = [];
    // Chrome damper rod
    parts.push(paintGeometry(cyl(0.036, 0.036, height, 8, 0, height * 0.5, 0), '#e5edf7'));
    // Stacked spring coils
    const rings = 5;
    for (let i = 0; i < rings; i++) {
      const ry = height * (0.22 + (i / (rings - 1)) * 0.56);
      parts.push(paintGeometry(cyl(0.072, 0.072, height * 0.075, 10, 0, ry, 0), coilHex));
    }

    const mesh = new THREE.Mesh(mergeColoredGeometries(parts), this.detailMat);
    strutGroup.add(mesh);
    this.bodyGroup.add(strutGroup);
    this.strutAssemblies.push({ group: strutGroup, baseHeight: height, baseBottomY: bottomY });
  }

  _getWheelCoords(type) {
    if (type === 'bmx') return [[0.68, 0], [-0.66, 0]];
    if (type === 'monster') return [[0.72, 0.72], [0.72, -0.72], [-0.72, 0.72], [-0.72, -0.72]];
    if (type === 'rally') return [[0.72, 0.60], [0.72, -0.60], [-0.72, 0.62], [-0.72, -0.62]];
    return [[0.72, 0.62], [0.72, -0.62], [-0.72, 0.62], [-0.72, -0.62]];
  }

  _buildBmxRider() {
    const rider = new THREE.Group();
    rider.position.set(-0.22, 0.62, 0);

    const torso = new THREE.Mesh(
      mergeColoredGeometries([
        paintGeometry(box(0.32, 0.44, 0.34, 0, 0.28, 0, 0, 0, -0.26), '#dc3b2b'),
        paintGeometry(box(0.34, 0.14, 0.22, -0.02, 0.30, 0, 0, 0, -0.26), '#f7f8fa'),
      ]),
      this.detailMat
    );
    torso.castShadow = true;
    rider.add(torso);

    const head = new THREE.Mesh(
      mergeColoredGeometries([
        paintGeometry(sph(0.16, 12, 10, 0.08, 0.62, 0), '#f2b88a'),
        paintGeometry(sph(0.19, 12, 10, 0.07, 0.66, 0, 1.05, 0.92, 1.02), '#f4f6fa'),
        paintGeometry(box(0.28, 0.06, 0.08, 0.08, 0.81, 0), '#e63946'),
        paintGeometry(box(0.12, 0.04, 0.20, 0.22, 0.68, 0, 0, 0, -0.15), '#e63946'),
      ]),
      this.detailMat
    );
    head.castShadow = true;
    rider.add(head);

    // Flowing 3-segment scarf trailing from rider's neck!
    const scarfSegs = [];
    let parentScarf = rider;
    for (let i = 0; i < 3; i++) {
      const seg = new THREE.Group();
      if (i === 0) seg.position.set(-0.08, 0.49, 0.06);
      else seg.position.set(-0.20, 0, 0);
      const cloth = new THREE.Mesh(
        paintGeometry(box(0.22, 0.06, 0.14, -0.10, 0, 0), i % 2 === 0 ? '#ffb703' : '#ff595e'),
        this.detailMat
      );
      seg.add(cloth);
      parentScarf.add(seg);
      scarfSegs.push(seg);
      parentScarf = seg;
    }

    const armGeo = mergeColoredGeometries([
      paintGeometry(cyl(0.065, 0.055, 0.44, 8, 0.24, 0.38, 0, 0, 0, -1.05), '#dc3b2b'),
      paintGeometry(sph(0.06, 8, 6, 0.44, 0.24, 0), '#242a34'),
    ]);
    const armL = new THREE.Mesh(armGeo, this.detailMat);
    armL.position.set(0.04, 0.0, 0.20);
    const armR = new THREE.Mesh(armGeo, this.detailMat);
    armR.position.set(0.04, 0.0, -0.20);
    rider.add(armL, armR);

    const legGeo = mergeColoredGeometries([
      paintGeometry(cyl(0.075, 0.065, 0.42, 8, 0, -0.20, 0), '#3b6ea5'),
      paintGeometry(box(0.18, 0.10, 0.11, 0.04, -0.40, 0), '#1f242c'),
    ]);
    const legL = new THREE.Mesh(legGeo, this.detailMat);
    legL.position.set(-0.04, 0.08, 0.14);
    const legR = new THREE.Mesh(legGeo, this.detailMat);
    legR.position.set(-0.04, 0.08, -0.14);
    rider.add(legL, legR);

    this.bodyGroup.add(rider);
    this.riderParts = { rider, legL, legR, armL, armR, scarfSegs };
  }

  _buildPickupCargo() {
    const cargo = new THREE.Group();
    cargo.position.set(-0.68, 0.58, 0);

    const ballGeo = mergeColoredGeometries([
      paintGeometry(sph(0.22, 12, 10, 0, 0, 0.16), '#ff595e'),
      paintGeometry(box(0.32, 0.32, 0.12, 0, 0, 0.16), '#ffca3a'),
    ]);
    const ball = new THREE.Mesh(ballGeo, this.detailMat);
    ball.castShadow = true;
    cargo.add(ball);

    const log = new THREE.Mesh(
      mergeColoredGeometries([
        paintGeometry(cyl(0.11, 0.11, 0.62, 10, 0, -0.05, -0.22, 0, 0, Math.PI / 2), '#8d5524'),
        paintGeometry(cyl(0.08, 0.08, 0.64, 8, 0, -0.05, -0.22, 0, 0, Math.PI / 2), '#dfb487'),
      ]),
      this.detailMat
    );
    log.castShadow = true;
    cargo.add(log);

    this.bodyGroup.add(cargo);
    this.cargoParts = { ball, log };
  }

  _buildLightbar(x, y) {
    const base = new THREE.Mesh(
      paintGeometry(box(0.24, 0.08, 0.72, x, y, 0), '#28303d'),
      this.detailMat
    );
    const redPod = new THREE.Mesh(
      paintGeometry(box(0.22, 0.12, 0.28, 0, 0, 0), '#ff2a3a'),
      this.emissiveMat
    );
    redPod.position.set(x, y + 0.07, 0.22);

    const bluePod = new THREE.Mesh(
      paintGeometry(box(0.22, 0.12, 0.28, 0, 0, 0), '#2494ff'),
      this.emissiveMat
    );
    bluePod.position.set(x, y + 0.07, -0.22);

    this.bodyGroup.add(base, redPod, bluePod);
    this.lightbarMeshes.push(redPod, bluePod);
  }

  _buildAccessory(accId, type, roofAnchor, backAnchor) {
    if (accId === 'none') return;

    if (accId === 'lightbar') {
      if (type === 'bmx') {
        this._buildLightbar(0.42, 0.86);
      } else {
        this._buildLightbar(roofAnchor.x, roofAnchor.y + 0.04);
      }
    } else if (accId === 'flag') {
      const pole = new THREE.Mesh(
        mergeColoredGeometries([
          paintGeometry(box(0.22, 0.06, 0.92, backAnchor.x, backAnchor.y + 0.16, 0), '#262b36'),
          paintGeometry(cyl(0.025, 0.025, 0.72, 6, backAnchor.x - 0.06, backAnchor.y + 0.48, 0.22), '#e5ebf2'),
        ]),
        this.chromeMat
      );
      const flag = new THREE.Mesh(
        paintGeometry(box(0.42, 0.24, 0.04, -0.21, 0, 0), '#ff4b3e'),
        this.detailMat
      );
      flag.position.set(backAnchor.x - 0.06, backAnchor.y + 0.74, 0.22);
      this.bodyGroup.add(pole, flag);
      this.flagMesh = flag;
    } else if (accId === 'surfboard') {
      const boardX = type === 'bmx' ? -0.18 : roofAnchor.x - 0.06;
      const boardY = type === 'bmx' ? 0.42 : roofAnchor.y + 0.10;
      const boardZ = type === 'bmx' ? 0.34 : 0;
      const board = new THREE.Mesh(
        mergeColoredGeometries([
          paintGeometry(sph(0.18, 12, 8, 0, 0, 0, 4.4, 0.24, 1.35), '#20d6c7'),
          paintGeometry(box(1.12, 0.09, 0.12, 0, 0.01, 0), '#ffd23f'),
        ]),
        this.detailMat
      );
      board.position.set(boardX, boardY, boardZ);
      if (type === 'bmx') board.rotation.x = Math.PI / 2;
      board.castShadow = true;
      this.bodyGroup.add(board);
    } else if (accId === 'flames') {
      const pipes = new THREE.Mesh(
        mergeColoredGeometries([
          paintGeometry(cyl(0.06, 0.07, 0.40, 8, backAnchor.x - 0.08, backAnchor.y - 0.16, 0.24, 0, 0, Math.PI / 2), '#dbe3ee'),
          paintGeometry(cyl(0.06, 0.07, 0.40, 8, backAnchor.x - 0.08, backAnchor.y - 0.16, -0.24, 0, 0, Math.PI / 2), '#dbe3ee'),
        ]),
        this.chromeMat
      );
      this.bodyGroup.add(pipes);

      for (const fz of [0.24, -0.24]) {
        const coneGeo = new THREE.ConeGeometry(0.11, 0.46, 8);
        coneGeo.rotateZ(Math.PI / 2);
        coneGeo.translate(-0.22, 0, 0);
        const flame = new THREE.Mesh(paintGeometry(coneGeo, '#ff7b1c'), this.flameMat);
        flame.position.set(backAnchor.x - 0.24, backAnchor.y - 0.16, fz);
        this.bodyGroup.add(flame);
        this.flameMeshes.push(flame);
      }
    }
  }

  _syncWheels() {
    if (!this.wheelTireInstanced || !this.wheelRimInstanced) return;
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, this.wheelAngle));
    const s = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < this.wheelOffsets.length; i++) {
      const [wx, wy, wz] = this.wheelOffsets[i];
      p.set(wx, wy, wz);
      m.compose(p, q, s);
      this.wheelTireInstanced.setMatrixAt(i, m);
      this.wheelRimInstanced.setMatrixAt(i, m);
    }
    this.wheelTireInstanced.instanceMatrix.needsUpdate = true;
    this.wheelRimInstanced.instanceMatrix.needsUpdate = true;
  }

  triggerHornBounce() {
    this.hornBounce = 1.0;
  }

  updateContactShadow(groundWorldPos, groundUp, jumpClearance, isSpaceJumping) {
    if (isSpaceJumping) {
      this.shadowMesh.visible = false;
      return;
    }
    this.shadowMesh.visible = true;
    this.shadowMesh.position.copy(groundWorldPos).addScaledVector(groundUp, 0.045);
    this.shadowMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), groundUp);
    const fade = Math.max(0.08, 1.0 - jumpClearance * 0.22);
    const stretch = 1.0 + jumpClearance * 0.10;
    this.shadowMesh.scale.set(stretch * VEHICLE_SCALE, 1, stretch * VEHICLE_SCALE);
    this.shadowMat.opacity = 0.56 * fade;
  }

  update(dt, forwardSpeed, isAirborne, pitchAngle, suspOffset, squashScale, headlightStrength, time, flipAngle = 0) {
    if (this.hornBounce > 0) {
      this.hornBounce = Math.max(0, this.hornBounce - dt * 4.5);
    }
    const hornPop = Math.sin(this.hornBounce * Math.PI) * 0.16;

    // Spin wheels proportionally to linear ground speed
    const wheelAngVel = (forwardSpeed / Math.max(0.2, this.wheelRadius * VEHICLE_SCALE)) * (isAirborne ? 0.55 : 1.0);
    this.wheelAngle -= wheelAngVel * dt;
    this._syncWheels();

    // Compress/rebound visible coil-over suspension struts
    const bodyDelta = suspOffset + hornPop * 0.25;
    for (const strut of this.strutAssemblies) {
      const targetH = Math.max(0.14, strut.baseHeight + bodyDelta * 0.65);
      strut.group.scale.y = targetH / strut.baseHeight;
      strut.group.position.y = strut.baseBottomY - bodyDelta * 0.35;
    }

    // Animate BMX rider pedaling & flowing scarf
    if (this.riderParts) {
      const phase = time * (isAirborne ? 4.0 : 10.5);
      this.riderParts.legL.rotation.z = Math.sin(phase) * 0.48;
      this.riderParts.legR.rotation.z = Math.sin(phase + Math.PI) * 0.48;
      this.riderParts.rider.position.y = 0.62 + Math.sin(phase * 2) * 0.028 + hornPop * 0.3;
      this.riderParts.scarfSegs.forEach((seg, idx) => {
        seg.rotation.y = Math.sin(time * 14 - idx * 1.1) * (0.24 + idx * 0.08);
        seg.rotation.z = Math.cos(time * 11 - idx * 0.9) * 0.15;
      });
    }

    // Animate Pickup bouncing cargo
    if (this.cargoParts) {
      const bounce = Math.abs(Math.sin(time * 6.5)) * 0.11 + (isAirborne ? 0.15 : 0) + hornPop * 0.4;
      this.cargoParts.ball.position.y = bounce;
      this.cargoParts.ball.rotation.z -= dt * 3.2;
      this.cargoParts.log.position.y = bounce * 0.45;
    }

    // Animate flashing lightbars
    if (this.lightbarMeshes.length >= 2) {
      const flash = Math.floor(time * 9) % 2;
      for (let i = 0; i < this.lightbarMeshes.length; i++) {
        const active = i % 2 === flash;
        this.lightbarMeshes[i].scale.setScalar(active ? 1.18 : 0.90);
      }
    }

    // Animate exhaust flames & waving flag
    for (let i = 0; i < this.flameMeshes.length; i++) {
      const pulse = 0.8 + Math.sin(time * 28 + i * 2.1) * 0.35 + hornPop * 2.2;
      this.flameMeshes[i].scale.set(pulse, 0.85 + Math.sin(time * 21) * 0.2, 0.85);
    }
    if (this.flagMesh) {
      this.flagMesh.rotation.y = Math.sin(time * 12) * 0.28;
    }

    // Suspension squash & stretch + flip rotation
    const sx = 1 / Math.sqrt(Math.max(0.68, squashScale));
    const sy = Math.max(0.68, squashScale + hornPop * 0.45);
    this.bodyGroup.scale.set(sx, sy, sx);
    this.bodyGroup.position.y = this.rideHeight + bodyDelta;
    this.bodyGroup.rotation.z = pitchAngle + flipAngle;

    // Headlight spot + near fill + volumetric beam cone + LED lens glows
    const hl = Math.max(0, Math.min(1, headlightStrength));
    this.headlight.intensity = hl * 48.0;
    this.headlightFill.intensity = hl * 5.8;
    this.ledFrontMat.emissiveIntensity = hl > 0.05 ? 0.6 + hl * 2.0 : 0.0;
    this.beamMesh.visible = hl > 0.02;
    this.beamMat.opacity = hl * 0.44;
    this.glowMat.opacity = hl * 0.65;
    this.lensGlows[0].visible = hl > 0.03;
    this.lensGlows[1].visible = hl > 0.03 && this.lensGlows[1].position.z !== 0;
  }
}
