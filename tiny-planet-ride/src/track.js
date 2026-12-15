import * as THREE from '../vendor/three.module.min.js';
import {
  COURSES,
  evaluateCourseBaseProfile,
  evaluateCourseTrackElevation,
} from './courses.js';

export const PLANET_R = 28.0;
export const DEG = Math.PI / 180;
export const TWO_PI = Math.PI * 2;

export const SPACE_LAUNCH_START = 340 * DEG;
export const SPACE_LAUNCH_LIP = 355 * DEG;

// Shared cave bore & clearance geometry constants (single source of truth for world.js, sim.js, camera.js)
export const CAVE_HALF_W = 4.6;
export const CAVE_CROWN_H = 5.15;
export const VEHICLE_TOP_CLEARANCE = 2.45;
export const CAVE_CEILING_SAFETY = 0.35;
export const CAVE_APPROACH_FUNNEL_DEG = 10;
export const CAVE_ENTRANCE_MARGIN_DEG = 2.5;
export const CAVE_EXIT_MARGIN_DEG = 1.5;

// Shared skill-jump launch zone width (degrees before ramp lip)
export const LAUNCH_CUE_DEG = 7.5;

export function wrapAngle(a) {
  let r = a % TWO_PI;
  if (r < 0) r += TWO_PI;
  return r;
}

export function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function getCourse(indexOrCourse) {
  if (typeof indexOrCourse === 'number') {
    return COURSES[((indexOrCourse % COURSES.length) + COURSES.length) % COURSES.length];
  }
  return indexOrCourse || COURSES[0];
}

/**
 * Evaluates smooth C-infinity periodic latitude lat(s) in radians for a course's 3D spherical spline.
 * Gently settles latitude near 0 around the Space Launch ramp so planetary launches align cleanly.
 */
export function evaluateCourseLat(courseOrIdx, s) {
  const c = getCourse(courseOrIdx);
  let lat = 0;
  for (const term of c.latTerms) {
    lat += term.amp * Math.sin(term.freq * s + term.phase);
  }
  const a = wrapAngle(s);
  if (a > 330 * DEG) {
    const fade = 1 - smoothstep(332 * DEG, 355 * DEG, a);
    lat *= fade;
  } else if (a < 18 * DEG) {
    const fade = smoothstep(0, 18 * DEG, a);
    lat *= fade;
  }
  return lat;
}

/**
 * Computes sculpted radial base profile above/below PLANET_R at track angle `s`.
 */
export function evaluateBaseProfile(courseOrIdx, s) {
  const c = getCourse(courseOrIdx);
  return evaluateCourseBaseProfile(c, s);
}

/**
 * Computes radial track elevation above/below PLANET_R at track angle `s`.
 */
export function evaluateCourseElevation(courseOrIdx, s) {
  const c = getCourse(courseOrIdx);
  return evaluateCourseTrackElevation(c, s);
}

export function getSpeedZoneAt(courseOrIdx, angle) {
  const c = getCourse(courseOrIdx);
  if (!c.speedZones || !c.speedZones.length) return null;
  const a = wrapAngle(angle);
  for (const z of c.speedZones) {
    if (a >= z.start && a <= z.end) return z;
  }
  return null;
}

export function getUpdraftAt(courseOrIdx, angle) {
  const c = getCourse(courseOrIdx);
  if (!c.updrafts || !c.updrafts.length) return null;
  const a = wrapAngle(angle);
  for (const u of c.updrafts) {
    if (a >= u.start && a <= u.end) return u;
  }
  return null;
}

export function getSpringPadAt(courseOrIdx, angle) {
  const c = getCourse(courseOrIdx);
  if (!c.springPads || !c.springPads.length) return null;
  const a = wrapAngle(angle);
  for (const pad of c.springPads) {
    const halfW = ((pad.widthDeg || 4.0) * 0.5) * DEG;
    if (Math.abs(a - pad.angle) <= halfW) return pad;
  }
  return null;
}

export function getHazardZoneAt(courseOrIdx, angle) {
  const c = getCourse(courseOrIdx);
  if (!c.hazardZones || !c.hazardZones.length) return null;
  const a = wrapAngle(angle);
  for (const hz of c.hazardZones) {
    if (a >= hz.start && a <= hz.end) return hz;
  }
  return null;
}

export function getActiveRamp(courseOrIdx, angle) {
  const c = getCourse(courseOrIdx);
  const a = wrapAngle(angle);
  for (const r of c.ramps) {
    if (a >= r.start && a <= r.lip) return r;
  }
  return null;
}

/**
 * Returns glowing launch-cue proximity info for the nearest upcoming non-space jump ramp.
 * - inSweetSpot: true inside [ramp.lip - LAUNCH_CUE_DEG, ramp.lip] (perfect jump window!)
 * - approach: 0..1 glow ramp-up as rider nears within 22 deg of the launch zone
 */
export function getRampLaunchCueInfo(courseOrIdx, angle) {
  const c = getCourse(courseOrIdx);
  const a = wrapAngle(angle);
  let best = null;
  let bestDist = Infinity;

  for (let i = 0; i < c.ramps.length; i++) {
    const r = c.ramps[i];
    if (r.isSpaceLaunch) continue;
    const cueStart = r.lip - LAUNCH_CUE_DEG * DEG;
    const distToLip = r.lip - a;
    if (distToLip >= -2.5 * DEG && distToLip <= 24 * DEG && Math.abs(distToLip) < bestDist) {
      bestDist = Math.abs(distToLip);
      const inSweetSpot = a >= cueStart && a <= r.lip + 1.5 * DEG;
      const approach = 1 - Math.max(0, Math.min(1, (cueStart - a) / (18 * DEG)));
      best = { ramp: r, rampIndex: i, cueStart, distToLip, inSweetSpot, approach };
    }
  }
  return best;
}

/**
 * Evaluates full 3D spherical spline frame at longitude `s`:
 *   U: outward radial unit vector
 *   T: forward unit tangent along track
 *   B: right unit lateral vector (T x U)
 *   U_banked, B_banked: banked surface normal & lateral vector leaning into S-curves
 *   lat, bank, elev, slope, pos
 */
export function sampleCourse(courseOrIdx, s) {
  const c = getCourse(courseOrIdx);
  const eps = 0.005;

  const unitAt = (ang) => {
    const lat = evaluateCourseLat(c, ang);
    const cosL = Math.cos(lat);
    return new THREE.Vector3(Math.sin(ang) * cosL, Math.cos(ang) * cosL, Math.sin(lat));
  };

  const lat = evaluateCourseLat(c, s);
  const U = unitAt(s);
  const Up = unitAt(s + eps);
  const Um = unitAt(s - eps);

  const T = new THREE.Vector3().subVectors(Up, Um).normalize();
  const B = new THREE.Vector3().crossVectors(T, U).normalize();

  // Tangents around s for geodesic curvature
  const Tp = new THREE.Vector3().subVectors(unitAt(s + eps * 2), U).normalize();
  const Tm = new THREE.Vector3().subVectors(U, unitAt(s - eps * 2)).normalize();
  const dTds = new THREE.Vector3().subVectors(Tp, Tm).multiplyScalar(1 / (2 * eps));
  const kappa = dTds.dot(B);

  const rawBank = Math.max(-0.34, Math.min(0.34, kappa * (c.bankStrength || 0.45)));
  const cosB = Math.cos(rawBank);
  const sinB = Math.sin(rawBank);

  const B_banked = new THREE.Vector3()
    .addScaledVector(B, cosB)
    .addScaledVector(U, -sinB)
    .normalize();
  const U_banked = new THREE.Vector3()
    .addScaledVector(U, cosB)
    .addScaledVector(B, sinB)
    .normalize();

  const elev = evaluateCourseElevation(c, s);
  const elevP = evaluateCourseElevation(c, s + eps);
  const elevM = evaluateCourseElevation(c, s - eps);
  const arcStep = Up.distanceTo(Um) * PLANET_R;
  const slope = arcStep > 1e-4 ? (elevP - elevM) / arcStep : 0;

  const pos = U.clone().multiplyScalar(PLANET_R + elev);

  return { U, T, B, U_banked, B_banked, lat, bank: rawBank, elev, slope, pos };
}

/**
 * Returns 0..1 indicating how deep inside the cave lighting/atmosphere zone the vehicle is.
 * Safely returns 0 on non-cave worlds (c.cave === null).
 */
export function getCaveFactor(courseOrIdx, angle) {
  const c = getCourse(courseOrIdx);
  if (!c.cave) return 0;
  const a = wrapAngle(angle);
  const start = c.cave.start;
  const end = c.cave.end;
  const enter = smoothstep(start - 5 * DEG, start + 6 * DEG, a);
  const exit = 1 - smoothstep(end - 5 * DEG, end + 5 * DEG, a);
  return Math.max(0, Math.min(1, enter * exit));
}

/**
 * Computes exact cave ceiling clearance envelope (above PLANET_R) at angle `angle`.
 * Matches the inner bore built in world.js (PLANET_R + elev - 0.18 + CAVE_CROWN_H).
 * Returns null on non-cave worlds or outside the cave + approach funnel zone.
 */
export function getCaveCeilingClearance(courseOrIdx, angle, vehicleTopClearance = VEHICLE_TOP_CLEARANCE) {
  const c = getCourse(courseOrIdx);
  if (!c.cave) return null;
  const a = wrapAngle(angle);
  const start = c.cave.start;
  const end = c.cave.end;
  const funnelStart = start - CAVE_APPROACH_FUNNEL_DEG * DEG;
  const hardStart = start - CAVE_ENTRANCE_MARGIN_DEG * DEG;
  const hardEnd = end + CAVE_EXIT_MARGIN_DEG * DEG;

  if (a < funnelStart || a > hardEnd) return null;

  const groundH = evaluateCourseElevation(c, a);
  // Inner bore roof center height above PLANET_R (accounting for -0.18 base tuck in world.js)
  const innerCeilingH = groundH - 0.18 + CAVE_CROWN_H;
  const hardMaxVehicleH = Math.max(groundH + 0.4, innerCeilingH - vehicleTopClearance - CAVE_CEILING_SAFETY);

  if (a >= hardStart) {
    return {
      inCave: a >= start && a <= end,
      inHardZone: true,
      inFunnel: false,
      groundH,
      innerCeilingH,
      maxVehicleHeight: hardMaxVehicleH,
    };
  }

  // Smooth approach funnel guiding high pre-cave jumps cleanly underneath the cave portal arch
  const t = smoothstep(funnelStart, hardStart, a);
  const skyCap = groundH + 14.0;
  const funnelMaxH = skyCap + (hardMaxVehicleH - skyCap) * t;
  return {
    inCave: false,
    inHardZone: false,
    inFunnel: true,
    groundH,
    innerCeilingH,
    maxVehicleHeight: funnelMaxH,
  };
}

/**
 * Computes planet rotation quaternion that keeps the current spline position `s`
 * cleanly centered at the top crown (+Y) without side-rolling behind the sphere.
 */
export function getPlanetFrameQuat(courseOrIdx, s) {
  const lat = evaluateCourseLat(courseOrIdx, s);
  const qSpin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), s);
  const qTilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.32 * lat);
  return qTilt.multiply(qSpin);
}

/**
 * Helper to place an object aligned to the 3D spline frame on a planet.
 */
export function makeSplineMatrix(sample, heightOffset = 0, lateralOffset = 0, scaleX = 1, scaleY = 1, scaleZ = 1, localEuler = null) {
  const pos = sample.U.clone()
    .multiplyScalar(PLANET_R + sample.elev + heightOffset)
    .addScaledVector(sample.B_banked, lateralOffset);

  const basis = new THREE.Matrix4().makeBasis(sample.T, sample.U_banked, sample.B_banked);
  const q = new THREE.Quaternion().setFromRotationMatrix(basis);
  if (localEuler) {
    q.multiply(new THREE.Quaternion().setFromEuler(localEuler));
  }
  const s = new THREE.Vector3(scaleX, scaleY, scaleZ);
  return new THREE.Matrix4().compose(pos, q, s);
}

/**
 * Shared chase-cam sightline occlusion check (single source of truth for collectibles,
 * arches/props, and the automated 20-world sightline regression test).
 * Returns true if an object of radius `objRadius` at `objPos` sits between `camPos`
 * and `riderCenter` blocking the rider or crowding the camera lens.
 */
export function isOccludingRiderSightline(objPos, camPos, riderCenter, objRadius = 0.6) {
  if (!objPos || !camPos || !riderCenter) return false;
  const abX = riderCenter.x - camPos.x;
  const abY = riderCenter.y - camPos.y;
  const abZ = riderCenter.z - camPos.z;
  const lenSq = abX * abX + abY * abY + abZ * abZ;
  if (lenSq < 1e-4) return false;

  const apX = objPos.x - camPos.x;
  const apY = objPos.y - camPos.y;
  const apZ = objPos.z - camPos.z;
  const t = (apX * abX + apY * abY + apZ * abZ) / lenSq;

  if (t < -0.35 || t > 0.90) return false;

  const distToCam = Math.hypot(apX, apY, apZ);
  if (distToCam < objRadius + 3.0) return true;

  const tc = Math.max(0, Math.min(1, t));
  const dx = apX - abX * tc;
  const dy = apY - abY * tc;
  const dz = apZ - abZ * tc;
  const perpDist = Math.hypot(dx, dy, dz);
  const coneR = 1.05 + 1.45 * Math.max(0, t) + objRadius;

  return t >= -0.25 && perpDist < coneR;
}

/**
 * Returns 0..1 visibility multiplier for stars, boost rings, jump-cue arches, overhead arches,
 * and props relative to the chase camera's sightline to the rider.
 * - Ahead of the rider (t >= 0.97): returns 1.0 (100% crisp & readable).
 * - Passing behind the rider into the camera-to-rider corridor or near lens: smoothly fades to 0.0
 *   strictly BEFORE `isOccludingRiderSightline(...)` becomes true.
 */
export function computeSightlineVisibility(objPos, camPos, riderCenter, objRadius = 0.6, enabled = true) {
  if (!enabled || !objPos || !camPos || !riderCenter) return 1.0;

  const abX = riderCenter.x - camPos.x;
  const abY = riderCenter.y - camPos.y;
  const abZ = riderCenter.z - camPos.z;
  const lenSq = abX * abX + abY * abY + abZ * abZ;
  if (lenSq < 1e-4) return 1.0;

  const apX = objPos.x - camPos.x;
  const apY = objPos.y - camPos.y;
  const apZ = objPos.z - camPos.z;
  const t = (apX * abX + apY * abY + apZ * abZ) / lenSq;

  // Strictly ahead of rider or well behind camera frustum -> fully visible
  if (t >= 0.97 || t < -0.55) return 1.0;

  const distToCam = Math.hypot(apX, apY, apZ);
  const lensClear = smoothstep(objRadius + 3.05, objRadius + 3.9, distToCam);

  const tc = Math.max(0, Math.min(1, t));
  const dx = apX - abX * tc;
  const dy = apY - abY * tc;
  const dz = apZ - abZ * tc;
  const perpDist = Math.hypot(dx, dy, dz);

  const coneR = 1.10 + 1.50 * Math.max(0, t) + objRadius;
  const fadeR = coneR + 1.15;
  const radialClear = smoothstep(coneR, fadeR, perpDist);
  const tClear = smoothstep(0.905, 0.97, t);

  const coneVis = Math.max(radialClear, tClear);
  const lensVis = Math.max(lensClear, tClear);
  return Math.min(coneVis, lensVis);
}
