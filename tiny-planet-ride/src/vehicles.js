import * as THREE from '../vendor/three.module.min.js';
import {
  paintGeometry,
  mergeColoredGeometries,
  createBeamGradientTexture,
  createStarGeometry,
} from './geo-utils.js';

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
  { id: 'monster', radiusScale: 1.42, widthScale: 1.48, rideHeightOffset: 0.24 },
  { id: 'star', radiusScale: 1.16, widthScale: 1.15, rideHeightOffset: 0.10 },
];

export const BADGES = ['horse', 'oval', 'star', 'bolt', 'crown', 'shield'];
export const ACCESSORIES = ['none', 'lightbar', 'flag', 'surfboard', 'flames'];

export const DEFAULT_CUSTOMIZATION = {
  vehicle: 'bmx',
  paint: 2, // bright yellow BMX hero like reference!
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

function buildWheelGeometry(baseR, baseW, styleId, isBike) {
  const style = WHEEL_STYLES[styleId] || WHEEL_STYLES[0];
  const r = baseR * style.radiusScale;
  const w = baseW * style.widthScale * (isBike ? 0.65 : 1.0);
  const parts = [];

  // Tire cylinder (axis along Z)
  parts.push(paintGeometry(cyl(r, r, w, 16, 0, 0, 0, Math.PI / 2, 0, 0), '#1f242c'));
  // Sidewall bevel rings
  parts.push(paintGeometry(cyl(r * 0.88, r * 0.88, w * 1.04, 16, 0, 0, 0, Math.PI / 2, 0, 0), '#2d3440'));

  // Rim
  const rimColor = style.id === 'star' ? '#ffd23f' : style.id === 'monster' ? '#d8e0eb' : '#cdd5e0';
  parts.push(paintGeometry(cyl(r * 0.56, r * 0.56, w * 1.08, 12, 0, 0, 0, Math.PI / 2, 0, 0), rimColor));
  parts.push(paintGeometry(cyl(r * 0.22, r * 0.22, w * 1.14, 10, 0, 0, 0, Math.PI / 2, 0, 0), '#4a5568'));

  if (style.id === 'knobby' || style.id === 'monster') {
    const lugCount = style.id === 'monster' ? 12 : 10;
    const lugH = style.id === 'monster' ? r * 0.16 : r * 0.10;
    for (let i = 0; i < lugCount; i++) {
      const a = (i / lugCount) * Math.PI * 2;
      const lx = Math.cos(a) * (r + lugH * 0.35);
      const ly = Math.sin(a) * (r + lugH * 0.35);
      parts.push(paintGeometry(box(lugH, r * 0.2, w * 0.92, lx, ly, 0, 0, 0, a), '#181c24'));
    }
  }

  if (style.id === 'star') {
    const starL = createStarGeometry(r * 0.48, r * 0.22, 0.04);
    starL.translate(0, 0, w * 0.55);
    parts.push(paintGeometry(starL, '#ffec66'));

    const starR = createStarGeometry(r * 0.48, r * 0.22, 0.04);
    starR.translate(0, 0, -w * 0.55);
    parts.push(paintGeometry(starR, '#ffec66'));
  }

  return { geometry: mergeColoredGeometries(parts), radius: r, width: w };
}

function buildBadgeGeometry(badgeId) {
  const parts = [];
  // Chrome backing plate
  parts.push(paintGeometry(box(0.05, 0.30, 0.36, 0, 0, 0), '#e5ebf2'));

  const makeShapeGeo = (shape, depth = 0.05) => {
    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 1,
    });
    g.center();
    g.rotateY(Math.PI / 2); // face +X
    g.translate(0.045, 0, 0);
    return g;
  };

  if (badgeId === 'horse') {
    // Stylized bucking horse silhouette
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
    parts.push(paintGeometry(makeShapeGeo(s), '#ffffff'));
  } else if (badgeId === 'oval') {
    // Classic bright blue oval with chrome inner ring
    const outer = cyl(0.14, 0.14, 0.05, 16, 0.035, 0, 0, 0, 0, Math.PI / 2);
    outer.scale(1, 0.72, 1.25);
    parts.push(paintGeometry(outer, '#1664d9'));
    const inner = cyl(0.095, 0.095, 0.06, 14, 0.045, 0, 0, 0, 0, Math.PI / 2);
    inner.scale(1, 0.65, 1.15);
    parts.push(paintGeometry(inner, '#f0f6ff'));
  } else if (badgeId === 'star') {
    const ring = cyl(0.14, 0.14, 0.04, 16, 0.03, 0, 0, 0, 0, Math.PI / 2);
    parts.push(paintGeometry(ring, '#2b3240'));
    const sg = createStarGeometry(0.12, 0.055, 0.05);
    sg.rotateY(Math.PI / 2);
    sg.translate(0.055, 0, 0);
    parts.push(paintGeometry(sg, '#ffd524'));
  } else if (badgeId === 'bolt') {
    const s = new THREE.Shape();
    s.moveTo(0.03, 0.13);
    s.lineTo(-0.08, 0.01);
    s.lineTo(-0.01, 0.01);
    s.lineTo(-0.04, -0.13);
    s.lineTo(0.09, 0.0);
    s.lineTo(0.01, 0.0);
    s.closePath();
    parts.push(paintGeometry(makeShapeGeo(s), '#ffe12b'));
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
    parts.push(paintGeometry(makeShapeGeo(s), '#ffca28'));
  } else {
    // Racing shield
    const s = new THREE.Shape();
    s.moveTo(-0.10, 0.11);
    s.lineTo(0.10, 0.11);
    s.lineTo(0.10, -0.01);
    s.lineTo(0.0, -0.12);
    s.lineTo(-0.10, -0.01);
    s.closePath();
    parts.push(paintGeometry(makeShapeGeo(s), '#e63946'));
    const stripe = box(0.06, 0.18, 0.05, 0.055, 0.0, 0);
    parts.push(paintGeometry(stripe, '#ffd524'));
  }

  return mergeColoredGeometries(parts);
}

export class VehicleRig {
  constructor() {
    this.group = new THREE.Group();
    this.bodyGroup = new THREE.Group();
    this.group.add(this.bodyGroup);

    this.paintMat = new THREE.MeshStandardMaterial({
      color: 0xffb703,
      roughness: 0.26,
      metalness: 0.16,
    });
    this.detailMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.44,
      metalness: 0.12,
    });
    this.emissiveMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.25,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.85,
    });
    this.flameMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
    });

    // Headlight SpotLight + warm near-fill PointLight + feathered beam cone
    this.headlight = new THREE.SpotLight(0xfff1c4, 0, 28, 0.72, 0.65, 1.0);
    this.headlight.castShadow = false;
    this.headlightTarget = new THREE.Object3D();
    this.headlightTarget.position.set(10.5, -1.2, 0);
    this.bodyGroup.add(this.headlight);
    this.bodyGroup.add(this.headlightTarget);
    this.headlight.target = this.headlightTarget;

    this.headlightFill = new THREE.PointLight(0xffdfb0, 0, 12, 1.3);
    this.headlightFill.position.set(1.8, 1.1, 0);
    this.bodyGroup.add(this.headlightFill);

    const beamGeo = new THREE.ConeGeometry(2.6, 9.6, 18, 1, true);
    beamGeo.translate(0, -4.8, 0);
    beamGeo.rotateZ(Math.PI / 2); // cone tip at origin pointing +X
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

    this.wheelInstanced = null;
    this.wheelOffsets = [];
    this.wheelAngle = 0;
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
    const keep = new Set([this.headlight, this.headlightTarget, this.headlightFill, this.beamMesh]);
    for (let i = this.bodyGroup.children.length - 1; i >= 0; i--) {
      const ch = this.bodyGroup.children[i];
      if (!keep.has(ch)) {
        if (ch.geometry) ch.geometry.dispose();
        this.bodyGroup.remove(ch);
      }
    }
    this.wheelInstanced = null;
    this.wheelOffsets = [];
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
    this.paintMat.roughness = paint.matte ? 0.68 : 0.25;
    this.paintMat.metalness = paint.matte ? 0.06 : 0.18;

    const isBike = type === 'bmx';
    const baseWheelR = type === 'monster' ? 0.56 : type === 'bmx' ? 0.40 : 0.42;
    const baseWheelW = type === 'monster' ? 0.44 : 0.34;
    const builtWheel = buildWheelGeometry(baseWheelR, baseWheelW, wheelIdx, isBike);
    this.wheelRadius = builtWheel.radius;
    this.rideHeight = builtWheel.radius + wheelStyle.rideHeightOffset;

    const wheelCoords = this._getWheelCoords(type);
    const wheelY = -(wheelStyle.rideHeightOffset);

    this.wheelInstanced = new THREE.InstancedMesh(builtWheel.geometry, this.detailMat, wheelCoords.length);
    this.wheelInstanced.castShadow = true;
    this.wheelInstanced.receiveShadow = true;
    this.wheelOffsets = wheelCoords.map(([wx, wz]) => [wx, wheelY, wz]);
    this._syncWheels();
    this.bodyGroup.add(this.wheelInstanced);

    const paintGeos = [];
    const detailGeos = [];

    let badgePos = { x: 1.05, y: 0.42, z: 0, scale: 1.0 };
    let hoodBadgePos = null;
    let roofAnchor = { x: -0.1, y: 1.18, z: 0 };
    let backAnchor = { x: -0.95, y: 0.78, z: 0 };
    let headlightOrigin = { x: 1.15, y: 0.62 };

    if (type === 'bmx') {
      // Toy-box BMX Frame
      paintGeos.push(cyl(0.055, 0.055, 0.92, 8, 0.0, 0.34, 0, 0, 0, -Math.PI * 0.46)); // top tube
      paintGeos.push(cyl(0.055, 0.055, 0.92, 8, 0.16, 0.12, 0, 0, 0, -Math.PI * 0.22)); // down tube
      paintGeos.push(cyl(0.05, 0.05, 0.66, 8, -0.35, 0.24, 0, 0, 0, 0.32)); // seat tube
      paintGeos.push(cyl(0.055, 0.055, 0.78, 8, 0.56, 0.32, 0, 0, 0, 0.35)); // fork
      paintGeos.push(cyl(0.045, 0.045, 0.74, 8, -0.48, 0.02, 0, 0, 0, Math.PI * 0.48)); // rear stay

      // Handlebars, grips, seat, crankset
      detailGeos.push(paintGeometry(cyl(0.04, 0.04, 0.68, 8, 0.42, 0.72, 0, Math.PI / 2, 0, 0), '#dfe6ef'));
      detailGeos.push(paintGeometry(cyl(0.055, 0.055, 0.18, 8, 0.42, 0.72, 0.32, Math.PI / 2, 0, 0), '#1f252e'));
      detailGeos.push(paintGeometry(cyl(0.055, 0.055, 0.18, 8, 0.42, 0.72, -0.32, Math.PI / 2, 0, 0), '#1f252e'));
      detailGeos.push(paintGeometry(box(0.28, 0.08, 0.16, -0.42, 0.55, 0, 0, 0, 0.1), '#232833'));
      detailGeos.push(paintGeometry(cyl(0.11, 0.11, 0.12, 10, -0.18, 0.02, 0, Math.PI / 2, 0, 0), '#b9c4d1'));

      // Round retro bike headlight on stem
      detailGeos.push(paintGeometry(cyl(0.09, 0.08, 0.12, 10, 0.52, 0.60, 0, 0, 0, Math.PI / 2), '#e0e6ef'));
      detailGeos.push(paintGeometry(cyl(0.075, 0.075, 0.03, 10, 0.58, 0.60, 0, 0, 0, Math.PI / 2), '#fff5b8'));

      // Helmeted Kid Rider (animated!)
      this._buildBmxRider();

      badgePos = { x: 0.54, y: 0.52, z: 0, scale: 0.85 };
      roofAnchor = { x: -0.1, y: 1.56, z: 0 };
      backAnchor = { x: -0.68, y: 0.68, z: 0 };
      headlightOrigin = { x: 0.62, y: 0.60 };
    } else if (type === 'monster') {
      // Lifted Monster Truck cab + bed
      paintGeos.push(box(2.05, 0.52, 1.24, 0, 0.66, 0));
      paintGeos.push(box(0.95, 0.48, 1.14, 0.12, 1.12, 0));
      // Flared wheel arches
      paintGeos.push(box(0.62, 0.22, 1.32, 0.72, 0.48, 0));
      paintGeos.push(box(0.62, 0.22, 1.32, -0.72, 0.48, 0));

      // Chassis frame & visible coil shocks
      detailGeos.push(paintGeometry(box(1.88, 0.18, 0.78, 0, 0.34, 0), '#282e38'));
      for (const [sx, sz] of [[0.68, 0.42], [0.68, -0.42], [-0.68, 0.42], [-0.68, -0.42]]) {
        detailGeos.push(paintGeometry(cyl(0.075, 0.075, 0.42, 8, sx, 0.18, sz), '#ff3b30'));
        detailGeos.push(paintGeometry(cyl(0.04, 0.04, 0.52, 8, sx, 0.16, sz), '#d8e0eb'));
      }
      // Windows, bumpers, grille, headlights
      detailGeos.push(paintGeometry(box(0.99, 0.32, 0.96, 0.14, 1.12, 0), '#6ec6ff'));
      detailGeos.push(paintGeometry(box(0.18, 0.20, 1.28, 1.08, 0.44, 0), '#d8e2ee'));
      detailGeos.push(paintGeometry(box(0.16, 0.20, 1.28, -1.08, 0.44, 0), '#d8e2ee'));
      detailGeos.push(paintGeometry(box(0.08, 0.26, 0.96, 1.04, 0.68, 0), '#2b3240'));
      detailGeos.push(paintGeometry(cyl(0.10, 0.10, 0.06, 10, 1.05, 0.70, 0.44, 0, 0, Math.PI / 2), '#fff8cc'));
      detailGeos.push(paintGeometry(cyl(0.10, 0.10, 0.06, 10, 1.05, 0.70, -0.44, 0, 0, Math.PI / 2), '#fff8cc'));

      badgePos = { x: 1.08, y: 0.68, z: 0, scale: 1.05 };
      hoodBadgePos = { x: 0.78, y: 0.94, z: 0, rx: 0, rz: -Math.PI * 0.45, scale: 0.85 };
      roofAnchor = { x: 0.12, y: 1.38, z: 0 };
      backAnchor = { x: -0.95, y: 0.95, z: 0 };
      headlightOrigin = { x: 1.12, y: 0.70 };
    } else if (type === 'bronco') {
      // Classic boxy 2-door Bronco off-roader
      paintGeos.push(box(2.12, 0.56, 1.22, 0, 0.48, 0));
      // White contrast hardtop roof + pillars + rollbar
      detailGeos.push(paintGeometry(box(1.18, 0.46, 1.14, -0.34, 0.97, 0), '#f3f5f8'));
      detailGeos.push(paintGeometry(box(1.12, 0.30, 1.18, -0.34, 0.94, 0), '#73c7ff')); // wrap windows
      detailGeos.push(paintGeometry(box(0.12, 0.48, 1.04, -0.84, 0.96, 0), '#f3f5f8'));
      detailGeos.push(paintGeometry(box(0.10, 0.48, 1.04, 0.18, 0.96, 0, 0, 0, -0.14), '#f3f5f8'));
      // Chunky wide grille + twin round headlights
      detailGeos.push(paintGeometry(box(0.09, 0.30, 1.06, 1.06, 0.52, 0), '#e2e8f0'));
      detailGeos.push(paintGeometry(box(0.08, 0.20, 0.72, 1.08, 0.52, 0), '#2d3440'));
      detailGeos.push(paintGeometry(cyl(0.11, 0.11, 0.07, 12, 1.09, 0.53, 0.42, 0, 0, Math.PI / 2), '#fff8cc'));
      detailGeos.push(paintGeometry(cyl(0.11, 0.11, 0.07, 12, 1.09, 0.53, -0.42, 0, 0, Math.PI / 2), '#fff8cc'));
      // Bumpers & fender flares
      detailGeos.push(paintGeometry(box(0.18, 0.18, 1.28, 1.12, 0.28, 0), '#2b323d'));
      detailGeos.push(paintGeometry(box(0.18, 0.18, 1.28, -1.12, 0.28, 0), '#2b323d'));
      // Rear-mounted spare tire
      detailGeos.push(paintGeometry(cyl(0.34, 0.34, 0.24, 14, -1.18, 0.58, 0, 0, 0, Math.PI / 2), '#21262e'));
      detailGeos.push(paintGeometry(cyl(0.18, 0.18, 0.26, 10, -1.18, 0.58, 0, 0, 0, Math.PI / 2), '#dce3ed'));

      badgePos = { x: 1.11, y: 0.52, z: 0, scale: 1.0 };
      hoodBadgePos = { x: 0.78, y: 0.78, z: 0, rx: 0, rz: -Math.PI * 0.45, scale: 0.92 };
      roofAnchor = { x: -0.32, y: 1.22, z: 0 };
      backAnchor = { x: -1.16, y: 0.94, z: 0 };
      headlightOrigin = { x: 1.14, y: 0.54 };
    } else if (type === 'pickup') {
      // Chunky cab + open cargo bed
      paintGeos.push(box(1.30, 0.54, 1.22, 0.44, 0.48, 0));
      paintGeos.push(box(0.95, 0.48, 1.14, 0.28, 0.96, 0));
      // Open bed walls
      paintGeos.push(box(0.96, 0.22, 1.22, -0.68, 0.32, 0)); // bed floor
      paintGeos.push(box(0.96, 0.34, 0.14, -0.68, 0.58, 0.54));
      paintGeos.push(paintGeometry(box(0.96, 0.34, 0.14, -0.68, 0.58, -0.54), paint.hex)); // keeps uniform
      paintGeos.push(box(0.14, 0.34, 1.22, -1.10, 0.58, 0));

      // Cab glass, grille, headlights, bumpers
      detailGeos.push(paintGeometry(box(0.98, 0.32, 1.0, 0.30, 0.96, 0), '#73c7ff'));
      detailGeos.push(paintGeometry(box(0.09, 0.28, 0.88, 1.09, 0.48, 0), '#d8e2ee'));
      detailGeos.push(paintGeometry(cyl(0.10, 0.10, 0.06, 10, 1.10, 0.50, 0.44, 0, 0, Math.PI / 2), '#fff8cc'));
      detailGeos.push(paintGeometry(cyl(0.10, 0.10, 0.06, 10, 1.10, 0.50, -0.44, 0, 0, Math.PI / 2), '#fff8cc'));
      detailGeos.push(paintGeometry(box(0.16, 0.18, 1.26, 1.12, 0.26, 0), '#2d3440'));
      detailGeos.push(paintGeometry(box(0.16, 0.18, 1.26, -1.16, 0.26, 0), '#2d3440'));

      // Bouncing toy cargo in bed (beach ball + toy log)
      this._buildPickupCargo();

      badgePos = { x: 1.12, y: 0.48, z: 0, scale: 1.0 };
      hoodBadgePos = { x: 0.84, y: 0.77, z: 0, rx: 0, rz: -Math.PI * 0.45, scale: 0.85 };
      roofAnchor = { x: 0.28, y: 1.21, z: 0 };
      backAnchor = { x: -1.10, y: 0.78, z: 0 };
      headlightOrigin = { x: 1.16, y: 0.50 };
    } else if (type === 'fire') {
      // Chunky Fire Truck
      paintGeos.push(box(2.26, 0.62, 1.24, 0, 0.52, 0));
      paintGeos.push(box(0.92, 0.48, 1.18, 0.64, 1.02, 0));
      // White side stripe + metallic gear lockers
      detailGeos.push(paintGeometry(box(2.28, 0.12, 1.26, 0, 0.54, 0), '#f5f7fa'));
      detailGeos.push(paintGeometry(box(0.96, 0.30, 1.04, 0.66, 1.02, 0), '#73c7ff'));
      detailGeos.push(paintGeometry(box(0.95, 0.34, 1.28, -0.48, 0.46, 0), '#cdd5e0'));
      // Chrome grille + twin headlights + bumper
      detailGeos.push(paintGeometry(box(0.08, 0.32, 0.94, 1.14, 0.52, 0), '#e5ebf2'));
      detailGeos.push(paintGeometry(cyl(0.10, 0.10, 0.06, 10, 1.15, 0.50, 0.44, 0, 0, Math.PI / 2), '#fff8cc'));
      detailGeos.push(paintGeometry(cyl(0.10, 0.10, 0.06, 10, 1.15, 0.50, -0.44, 0, 0, Math.PI / 2), '#fff8cc'));
      detailGeos.push(paintGeometry(box(0.18, 0.18, 1.30, 1.16, 0.24, 0), '#dde4ee'));
      // Silver mini-ladder on top rear
      detailGeos.push(paintGeometry(box(1.16, 0.06, 0.06, -0.42, 0.92, 0.22), '#e0e7f0'));
      detailGeos.push(paintGeometry(box(1.16, 0.06, 0.06, -0.42, 0.92, -0.22), '#e0e7f0'));
      for (let lx = -0.88; lx <= 0.05; lx += 0.22) {
        detailGeos.push(paintGeometry(box(0.05, 0.05, 0.44, lx, 0.92, 0), '#c5cfdb'));
      }
      // Built-in flashing lightbar on cab roof
      this._buildLightbar(0.66, 1.32);

      badgePos = { x: 1.17, y: 0.52, z: 0, scale: 1.0 };
      roofAnchor = { x: 0.66, y: 1.27, z: 0 };
      backAnchor = { x: -1.10, y: 0.84, z: 0 };
      headlightOrigin = { x: 1.20, y: 0.50 };
    } else {
      // Rally / Dune Buggy
      paintGeos.push(box(1.88, 0.34, 1.04, 0, 0.32, 0));
      paintGeos.push(box(0.75, 0.24, 0.88, 0.62, 0.44, 0, 0, 0, -0.18)); // sporty nose
      // Rollcage + rear wing
      detailGeos.push(paintGeometry(cyl(0.05, 0.05, 0.82, 8, 0.12, 0.72, 0.38, 0, 0, -0.45), '#262c36'));
      detailGeos.push(paintGeometry(cyl(0.05, 0.05, 0.82, 8, 0.12, 0.72, -0.38, 0, 0, -0.45), '#262c36'));
      detailGeos.push(paintGeometry(box(0.62, 0.08, 0.82, -0.18, 0.98, 0), '#262c36'));
      detailGeos.push(paintGeometry(cyl(0.05, 0.05, 0.64, 8, -0.52, 0.68, 0.38, 0, 0, 0.42), '#262c36'));
      detailGeos.push(paintGeometry(cyl(0.05, 0.05, 0.64, 8, -0.52, 0.68, -0.38, 0, 0, 0.42), '#262c36'));
      // Exposed rear engine + twin rally wing
      detailGeos.push(paintGeometry(box(0.45, 0.28, 0.56, -0.74, 0.56, 0), '#9aa4b2'));
      paintGeos.push(box(0.32, 0.07, 1.18, -0.92, 0.98, 0, 0, 0, 0.16));
      detailGeos.push(paintGeometry(box(0.14, 0.34, 0.06, -0.90, 0.78, 0.36), '#2a303b'));
      detailGeos.push(paintGeometry(box(0.14, 0.34, 0.06, -0.90, 0.78, -0.36), '#2a303b'));
      // Twin rally nose lamps
      detailGeos.push(paintGeometry(cyl(0.12, 0.12, 0.08, 12, 0.94, 0.54, 0.24, 0, 0, Math.PI / 2), '#fff8cc'));
      detailGeos.push(paintGeometry(cyl(0.12, 0.12, 0.08, 12, 0.94, 0.54, -0.24, 0, 0, Math.PI / 2), '#fff8cc'));

      badgePos = { x: 0.98, y: 0.38, z: 0, scale: 0.9 };
      hoodBadgePos = { x: 0.65, y: 0.58, z: 0, rx: 0, rz: -Math.PI * 0.40, scale: 0.85 };
      roofAnchor = { x: -0.18, y: 1.04, z: 0 };
      backAnchor = { x: -1.00, y: 0.62, z: 0 };
      headlightOrigin = { x: 1.05, y: 0.54 };
    }

    const bodyMesh = new THREE.Mesh(mergeColoredGeometries(paintGeos), this.paintMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    this.bodyGroup.add(bodyMesh);

    const detailMesh = new THREE.Mesh(mergeColoredGeometries(detailGeos), this.detailMat);
    detailMesh.castShadow = true;
    detailMesh.receiveShadow = true;
    this.bodyGroup.add(detailMesh);

    // Prominent Grille Badge (+ optional Hood Badge)
    const badgeGeo = buildBadgeGeometry(badgeId);
    const grilleBadge = new THREE.Mesh(badgeGeo, this.detailMat);
    grilleBadge.position.set(badgePos.x, badgePos.y, badgePos.z);
    grilleBadge.scale.setScalar(badgePos.scale);
    this.bodyGroup.add(grilleBadge);

    if (hoodBadgePos) {
      const hoodBadge = new THREE.Mesh(badgeGeo, this.detailMat);
      hoodBadge.position.set(hoodBadgePos.x, hoodBadgePos.y, hoodBadgePos.z);
      hoodBadge.rotation.set(hoodBadgePos.rx || 0, 0, hoodBadgePos.rz || 0);
      hoodBadge.scale.setScalar(hoodBadgePos.scale);
      this.bodyGroup.add(hoodBadge);
    }

    // Accessory
    this._buildAccessory(accId, type, roofAnchor, backAnchor);

    // Position headlight
    this.headlight.position.set(headlightOrigin.x, headlightOrigin.y, 0);
    this.beamMesh.position.set(headlightOrigin.x, headlightOrigin.y, 0);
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

    // Torso (warm red #07 jersey style)
    const torso = new THREE.Mesh(
      mergeColoredGeometries([
        paintGeometry(box(0.32, 0.44, 0.34, 0, 0.28, 0, 0, 0, -0.26), '#dc3b2b'),
        paintGeometry(box(0.34, 0.14, 0.22, -0.02, 0.30, 0, 0, 0, -0.26), '#f7f8fa'),
      ]),
      this.detailMat
    );
    torso.castShadow = true;
    rider.add(torso);

    // Head + white checkered toy helmet
    const head = new THREE.Mesh(
      mergeColoredGeometries([
        paintGeometry(sph(0.16, 12, 10, 0.08, 0.62, 0), '#f2b88a'),
        paintGeometry(sph(0.19, 12, 10, 0.07, 0.66, 0, 1.05, 0.92, 1.02), '#f4f6fa'),
        paintGeometry(box(0.28, 0.06, 0.08, 0.08, 0.81, 0), '#e63946'),
      ]),
      this.detailMat
    );
    head.castShadow = true;
    rider.add(head);

    // Arms reaching to handlebars
    const armGeo = mergeColoredGeometries([
      paintGeometry(cyl(0.065, 0.055, 0.44, 8, 0.24, 0.38, 0, 0, 0, -1.05), '#dc3b2b'),
      paintGeometry(sph(0.06, 8, 6, 0.44, 0.24, 0), '#242a34'),
    ]);
    const armL = new THREE.Mesh(armGeo, this.detailMat);
    armL.position.set(0.04, 0.0, 0.20);
    const armR = new THREE.Mesh(armGeo, this.detailMat);
    armR.position.set(0.04, 0.0, -0.20);
    rider.add(armL, armR);

    // Pumping legs (blue jeans + sneakers)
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
    this.riderParts = { rider, legL, legR, armL, armR };
  }

  _buildPickupCargo() {
    const cargo = new THREE.Group();
    cargo.position.set(-0.68, 0.58, 0);

    // Striped beach ball
    const ballGeo = mergeColoredGeometries([
      paintGeometry(sph(0.22, 12, 10, 0, 0, 0.14), '#ff595e'),
      paintGeometry(box(0.32, 0.32, 0.12, 0, 0, 0.14), '#ffca3a'),
    ]);
    const ball = new THREE.Mesh(ballGeo, this.detailMat);
    ball.castShadow = true;
    cargo.add(ball);

    // Toy log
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
      // Racing spoiler + waving bright flag
      const pole = new THREE.Mesh(
        mergeColoredGeometries([
          paintGeometry(box(0.22, 0.06, 0.92, backAnchor.x, backAnchor.y + 0.16, 0), '#262b36'),
          paintGeometry(cyl(0.025, 0.025, 0.72, 6, backAnchor.x - 0.06, backAnchor.y + 0.48, 0.22), '#e5ebf2'),
        ]),
        this.detailMat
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
        this.detailMat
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
    if (!this.wheelInstanced) return;
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, this.wheelAngle));
    const s = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < this.wheelOffsets.length; i++) {
      const [wx, wy, wz] = this.wheelOffsets[i];
      p.set(wx, wy, wz);
      m.compose(p, q, s);
      this.wheelInstanced.setMatrixAt(i, m);
    }
    this.wheelInstanced.instanceMatrix.needsUpdate = true;
  }

  triggerHornBounce() {
    this.hornBounce = 1.0;
  }

  update(dt, forwardSpeed, isAirborne, pitchAngle, suspOffset, squashScale, headlightStrength, time, flipAngle = 0) {
    if (this.hornBounce > 0) {
      this.hornBounce = Math.max(0, this.hornBounce - dt * 4.5);
    }
    const hornPop = Math.sin(this.hornBounce * Math.PI) * 0.16;

    // Spin wheels proportionally to linear ground speed
    const wheelAngVel = (forwardSpeed / Math.max(0.2, this.wheelRadius)) * (isAirborne ? 0.5 : 1.0);
    this.wheelAngle -= wheelAngVel * dt;
    this._syncWheels();

    // Animate BMX rider pedaling & body lean
    if (this.riderParts) {
      const phase = time * (isAirborne ? 4.0 : 10.5);
      this.riderParts.legL.rotation.z = Math.sin(phase) * 0.48;
      this.riderParts.legR.rotation.z = Math.sin(phase + Math.PI) * 0.48;
      this.riderParts.rider.position.y = 0.62 + Math.sin(phase * 2) * 0.028 + hornPop * 0.3;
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
        this.lightbarMeshes[i].scale.setScalar(active ? 1.15 : 0.92);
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
    const sx = 1 / Math.sqrt(Math.max(0.65, squashScale));
    const sy = Math.max(0.65, squashScale + hornPop * 0.5);
    this.bodyGroup.scale.set(sx, sy, sx);
    this.bodyGroup.position.y = this.rideHeight + suspOffset + hornPop * 0.25;
    this.bodyGroup.rotation.z = pitchAngle + flipAngle;

    // Headlight spot + near fill + feathered beam cone
    const hl = Math.max(0, Math.min(1, headlightStrength));
    this.headlight.intensity = hl * 42.0;
    this.headlightFill.intensity = hl * 5.2;
    this.beamMesh.visible = hl > 0.02;
    this.beamMat.opacity = hl * 0.44;
  }
}
