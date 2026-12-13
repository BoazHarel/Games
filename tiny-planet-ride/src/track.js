export const PLANET_R = 12.0;
export const DEG = Math.PI / 180;
export const TWO_PI = Math.PI * 2;

export const PORTAL_ANGLE = 0;
export const BRIDGE_START = 52 * DEG;
export const BRIDGE_END = 74 * DEG;
export const POND_CENTER = 63 * DEG;

export const PUDDLE_START = 108 * DEG;
export const PUDDLE_END = 120 * DEG;

export const CONE_ANGLES = [
  125 * DEG,
  128.5 * DEG,
  132 * DEG,
  135.5 * DEG,
];

export const CAVE_START = 230 * DEG;
export const CAVE_END = 286 * DEG;
export const CAVE_EXIT_LIP = 302 * DEG;

export const RAMPS = [
  { start: 18 * DEG, lip: 28 * DEG, height: 1.35, launchVy: 11.2, isCaveExit: false },
  { start: 92 * DEG, lip: 102 * DEG, height: 1.45, launchVy: 11.8, isCaveExit: false },
  { start: 195 * DEG, lip: 205 * DEG, height: 0.95, launchVy: 9.2, isCaveExit: false },
  { start: 292 * DEG, lip: 302 * DEG, height: 1.55, launchVy: 12.8, isCaveExit: true },
];

export function wrapAngle(a) {
  let r = a % TWO_PI;
  if (r < 0) r += TWO_PI;
  return r;
}

export function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function getActiveRamp(angle) {
  const a = wrapAngle(angle);
  for (const r of RAMPS) {
    if (a >= r.start && a <= r.lip) return r;
  }
  return null;
}

/**
 * Compute radial track elevation above PLANET_R at track angle `angle`.
 * Includes sculpted ramps with crisp takeoff lips, gentle wooden bridge arch,
 * and a mild roller before the warp portal.
 */
export function getTrackElevation(angle) {
  const a = wrapAngle(angle);
  let h = 0.04;

  // Ramps: smooth concave-up launch profile with flat takeoff lip
  for (const r of RAMPS) {
    if (a >= r.start && a <= r.lip) {
      const t = (a - r.start) / (r.lip - r.start);
      // Slight concave scoop into steepening lip
      const shaped = t * t * (1.25 - 0.25 * t);
      h = Math.max(h, 0.04 + r.height * shaped);
    } else if (a > r.lip && a < r.lip + 1.8 * DEG) {
      // Crisp drop-off face right past the lip
      const dt = (a - r.lip) / (1.8 * DEG);
      h = Math.max(h, 0.04 + r.height * (1 - dt * dt));
    }
  }

  // Wooden bridge gentle arch over pond (52° - 74°)
  if (a >= BRIDGE_START && a <= BRIDGE_END) {
    const t = (a - BRIDGE_START) / (BRIDGE_END - BRIDGE_START);
    const arch = Math.sin(t * Math.PI) * 0.56;
    h = Math.max(h, 0.08 + arch);
  }

  // Gentle roller before warp portal (328° - 348°)
  if (a >= 328 * DEG && a <= 348 * DEG) {
    const t = (a - 328 * DEG) / (20 * DEG);
    h = Math.max(h, 0.04 + Math.sin(t * Math.PI) * 0.42);
  }

  return h;
}

export function getTrackSlope(angle) {
  const eps = 0.008;
  const h1 = getTrackElevation(angle + eps);
  const h0 = getTrackElevation(angle - eps);
  return (h1 - h0) / (2 * eps * PLANET_R);
}

/**
 * Returns 0..1 indicating how deep inside the cave lighting/atmosphere zone the vehicle is.
 */
export function getCaveFactor(angle) {
  const a = wrapAngle(angle);
  const enter = smoothstep(225 * DEG, 237 * DEG, a);
  const exit = 1 - smoothstep(281 * DEG, 291 * DEG, a);
  return Math.max(0, Math.min(1, enter * exit));
}
