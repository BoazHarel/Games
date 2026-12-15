import { BIOMES } from './biomes.js';

const DEG = Math.PI / 180;
const TWO_PI = Math.PI * 2;
const PLANET_R = 28.0;
const BASE_LINEAR_SPEED = 10.6;
const BASE_GRAVITY = 32.0;

function wrapA(a) {
  let r = a % TWO_PI;
  if (r < 0) r += TWO_PI;
  return r;
}

function sstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Single source of truth for each world's sculpted radial base profile (above/below PLANET_R).
 * Smoothly settles to 0.04 around the Space Launch zone (334°..12°) so planetary launches & arrivals align cleanly.
 */
export function evaluateCourseBaseProfile(course, angle) {
  const a = wrapA(angle);
  let base = 0.04;

  if (course.profileFeatures) {
    for (const f of course.profileFeatures) {
      if (a < f.start || a > f.end) continue;
      const span = Math.max(1e-4, f.end - f.start);
      const t = (a - f.start) / span;

      if (f.type === 'crest') {
        const power = f.power || 1.0;
        const s = Math.sin(t * Math.PI);
        base += Math.pow(Math.max(0, s), power) * f.peak;
      } else if (f.type === 'plateau') {
        const rise = (f.riseDeg || 10) * DEG;
        const fall = (f.fallDeg || 10) * DEG;
        const up = sstep(f.start, f.start + rise, a);
        const dn = 1 - sstep(f.end - fall, f.end, a);
        base += up * dn * f.height;
      } else if (f.type === 'wave') {
        const env = Math.sin(t * Math.PI);
        const smoothEnv = env * env;
        const waveVal = Math.sin(t * (f.cycles || 3) * TWO_PI);
        base += smoothEnv * (f.amp * waveVal + (f.offset || 0));
      } else if (f.type === 'scarp') {
        // Gentle climb up to lip at 78% of span, then crisp thrilling step-down
        const lipT = f.lipT || 0.76;
        if (t <= lipT) {
          const k = t / lipT;
          base += sstep(0, 1, k) * f.topH;
        } else {
          const k = (t - lipT) / (1 - lipT);
          base += f.topH * (1 - sstep(0, 1, k)) + (f.dropH || 0) * Math.sin(k * Math.PI);
        }
      }
    }
  }

  // Gentle legacy hills support
  if (course.hills) {
    for (const hill of course.hills) {
      if (a >= hill.start && a <= hill.end) {
        const t = (a - hill.start) / (hill.end - hill.start);
        base += Math.sin(t * Math.PI) * hill.height;
      }
    }
  }

  // Smooth fade toward flat 0.04 around Space Launch mega-ramp (334°..360° and 0°..12°)
  if (a > 332 * DEG) {
    const fade = 1 - sstep(332 * DEG, 344 * DEG, a);
    base = 0.04 + (base - 0.04) * fade;
  } else if (a < 12 * DEG) {
    const fade = sstep(0, 12 * DEG, a);
    base = 0.04 + (base - 0.04) * fade;
  }

  return base;
}

/**
 * Single source of truth for total track elevation above PLANET_R (base profile + bridges + sculpted ramps).
 */
export function evaluateCourseTrackElevation(course, angle) {
  const a = wrapA(angle);
  const base = evaluateCourseBaseProfile(course, a);
  let h = base;

  // Bridge arch smoothly lifts on top of base profile
  if (course.bridge && a >= course.bridge.start && a <= course.bridge.end) {
    const t = (a - course.bridge.start) / (course.bridge.end - course.bridge.start);
    h = Math.max(h, base + Math.sin(t * Math.PI) * course.bridge.arch);
  }
  if (course.bridges) {
    for (const br of course.bridges) {
      if (a >= br.start && a <= br.end) {
        const t = (a - br.start) / (br.end - br.start);
        h = Math.max(h, base + Math.sin(t * Math.PI) * br.arch);
      }
    }
  }

  // Sculpted launch ramps add cleanly on top of local base profile
  for (const r of course.ramps) {
    if (a >= r.start && a <= r.lip) {
      const t = (a - r.start) / (r.lip - r.start);
      const shaped = t * t * (1.25 - 0.25 * t);
      h = Math.max(h, base + r.height * shaped);
    } else if (a > r.lip && a < r.lip + 1.8 * DEG) {
      const dt = (a - r.lip) / (1.8 * DEG);
      h = Math.max(h, base + r.height * (1 - dt * dt));
    }
  }

  return h;
}

function withSpaceLaunch(ramps, launchHeight = 1.75) {
  return [
    ...ramps,
    { start: 340 * DEG, lip: 355 * DEG, height: launchHeight, launchVy: 11.8, isCaveExit: false, isSpaceLaunch: true },
  ];
}

export const COURSES = [
  // 0: The Sun — Magnetic Prominence Coaster (compact star core, soaring plasma loops, solar-wind surges, NO cave)
  {
    id: 'sun',
    photoAngleDeg: 38,
    latTerms: [{ freq: 2, amp: 0.26, phase: 0.15 }, { freq: 3, amp: 0.16, phase: 1.05 }],
    bankStrength: 0.48,
    profileFeatures: [
      { type: 'crest', start: 22 * DEG, end: 92 * DEG, peak: 1.45, power: 1.1 },
      { type: 'crest', start: 112 * DEG, end: 186 * DEG, peak: 1.55, power: 1.15 },
      { type: 'crest', start: 210 * DEG, end: 292 * DEG, peak: 1.50, power: 1.1 },
    ],
    ramps: withSpaceLaunch([
      { start: 46 * DEG, lip: 58 * DEG, height: 1.05 },
      { start: 136 * DEG, lip: 148 * DEG, height: 1.05 },
      { start: 234 * DEG, lip: 246 * DEG, height: 1.05 },
      { start: 298 * DEG, lip: 310 * DEG, height: 1.38 },
    ], 1.75),
    bridge: null,
    pond: null,
    splashZone: { start: 192 * DEG, end: 212 * DEG, type: 'lava' },
    props: { angles: [96 * DEG, 102 * DEG, 286 * DEG], type: 'plasmaOrb' },
    speedZones: [
      { start: 24 * DEG, end: 48 * DEG, mult: 1.16, kind: 'solarWind' },
      { start: 212 * DEG, end: 236 * DEG, mult: 1.16, kind: 'solarWind' },
    ],
    updrafts: [
      { start: 58 * DEG, end: 78 * DEG, liftAccel: 4.0, kind: 'coronaThermal' },
      { start: 148 * DEG, end: 168 * DEG, liftAccel: 4.0, kind: 'coronaThermal' },
    ],
    springPads: [],
    hazardZones: [],
    setPiece: { type: 'solarProminences', archAngles: [45 * DEG, 136 * DEG, 232 * DEG, 288 * DEG] },
    cave: null,
    cameraStyle: { backScale: 1.14, upScale: 1.14, bankFollow: 0.36, fovBoost: 2, pullBackZone: { start: 120 * DEG, end: 185 * DEG, backAdd: 1.6, upAdd: 0.8 } },
    stars: [],
    rings: [],
  },

  // 1: Mercury — Lobate Scarp Speedway (giant Sun on horizon, stair-step scarp drops, heat-rush sprints, NO cave)
  {
    id: 'mercury',
    photoAngleDeg: 52,
    latTerms: [{ freq: 3, amp: 0.22, phase: -0.35 }, { freq: 5, amp: 0.08, phase: 0.6 }],
    bankStrength: 0.42,
    profileFeatures: [
      { type: 'scarp', start: 20 * DEG, end: 76 * DEG, topH: 1.35, dropH: -0.35 },
      { type: 'scarp', start: 96 * DEG, end: 156 * DEG, topH: 1.40, dropH: -0.45 },
      { type: 'plateau', start: 168 * DEG, end: 248 * DEG, riseDeg: 14, fallDeg: 14, height: -1.10 }, // Caloris Basin
      { type: 'scarp', start: 256 * DEG, end: 314 * DEG, topH: 1.25, dropH: -0.25 },
    ],
    ramps: withSpaceLaunch([
      { start: 46 * DEG, lip: 56 * DEG, height: 1.08 },
      { start: 122 * DEG, lip: 132 * DEG, height: 1.08 },
      { start: 196 * DEG, lip: 208 * DEG, height: 1.42 },
      { start: 282 * DEG, lip: 292 * DEG, height: 1.12 },
    ], 1.72),
    bridge: { start: 224 * DEG, end: 244 * DEG, arch: 0.56, style: 'alloy' },
    pond: null,
    splashZone: { start: 174 * DEG, end: 192 * DEG, type: 'dust' },
    props: { angles: [84 * DEG, 90 * DEG, 250 * DEG, 256 * DEG], type: 'lunarCrate' },
    speedZones: [
      { start: 78 * DEG, end: 112 * DEG, mult: 1.22, kind: 'heatRush' },
      { start: 154 * DEG, end: 186 * DEG, mult: 1.22, kind: 'heatRush' },
      { start: 310 * DEG, end: 332 * DEG, mult: 1.18, kind: 'heatRush' },
    ],
    updrafts: [],
    springPads: [],
    hazardZones: [],
    setPiece: { type: 'lobateScarps', gateAngles: [80 * DEG, 158 * DEG, 274 * DEG] },
    cave: null,
    cameraStyle: { backScale: 0.90, upScale: 0.88, bankFollow: 0.34, fovBoost: 3 },
    stars: [],
    rings: [],
  },

  // 2: Venus — Sulfur Caldera & Obsidian Lava Tube (amber haze, shield volcanoes, steam updrafts, CAVE 192°-244°)
  {
    id: 'venus',
    photoAngleDeg: 58,
    latTerms: [{ freq: 2, amp: 0.32, phase: 0.5 }, { freq: 4, amp: -0.12, phase: 1.1 }],
    bankStrength: 0.48,
    profileFeatures: [
      { type: 'plateau', start: 28 * DEG, end: 98 * DEG, riseDeg: 16, fallDeg: 14, height: 0.88 },
      { type: 'crest', start: 112 * DEG, end: 168 * DEG, peak: 0.95, power: 1.0 },
      { type: 'crest', start: 274 * DEG, end: 320 * DEG, peak: 0.72, power: 1.0 },
    ],
    ramps: withSpaceLaunch([
      { start: 34 * DEG, lip: 46 * DEG, height: 1.28 },
      { start: 116 * DEG, lip: 128 * DEG, height: 1.32 },
      { start: 166 * DEG, lip: 178 * DEG, height: 1.25, isPreCave: true },
      { start: 250 * DEG, lip: 261 * DEG, height: 1.44, isCaveExit: true },
    ], 1.78),
    bridge: { start: 68 * DEG, end: 92 * DEG, arch: 0.65, style: 'lavaRock' },
    pond: { center: 80 * DEG, sideOffset: -2.8, radius: 3.1, hasDuckFish: false },
    splashZone: { start: 140 * DEG, end: 158 * DEG, type: 'geyser' },
    props: { angles: [100 * DEG, 106 * DEG, 286 * DEG], type: 'crate' },
    speedZones: [],
    updrafts: [
      { start: 46 * DEG, end: 64 * DEG, liftAccel: 4.5, kind: 'sulfurSteam' },
      { start: 128 * DEG, end: 148 * DEG, liftAccel: 4.5, kind: 'sulfurSteam' },
    ],
    springPads: [],
    hazardZones: [
      { start: 142 * DEG, end: 160 * DEG, kind: 'sulfurVent', dragMult: 0.95, rumble: 0.25 },
    ],
    setPiece: { type: 'venusCalderas', angles: [55 * DEG, 138 * DEG, 294 * DEG] },
    cave: { start: 192 * DEG, end: 244 * DEG, style: 'lava', lavaGlow: true, icicles: false },
    cameraStyle: { backScale: 1.0, upScale: 1.0, bankFollow: 0.34, fovBoost: 0 },
    stars: [],
    rings: [],
  },

  // 3: Earth — Toy-Box Valley Classic (lush hills, rope bridge & duck pond, mud bog, campsite, CAVE 228°-280°)
  {
    id: 'earth',
    photoAngleDeg: 54,
    latTerms: [{ freq: 2, amp: 0.34, phase: 0.0 }, { freq: 3, amp: 0.16, phase: 0.7 }],
    bankStrength: 0.45,
    profileFeatures: [
      { type: 'crest', start: 78 * DEG, end: 112 * DEG, peak: 0.65, power: 1.0 },
      { type: 'crest', start: 158 * DEG, end: 196 * DEG, peak: 0.75, power: 1.0 },
    ],
    ramps: withSpaceLaunch([
      { start: 18 * DEG, lip: 29 * DEG, height: 1.36 },
      { start: 96 * DEG, lip: 108 * DEG, height: 1.35 },
      { start: 202 * DEG, lip: 214 * DEG, height: 1.24, isPreCave: true },
      { start: 286 * DEG, lip: 297 * DEG, height: 1.45, isCaveExit: true },
    ], 1.78),
    bridge: { start: 50 * DEG, end: 72 * DEG, arch: 0.64, style: 'rope' },
    pond: { center: 61 * DEG, sideOffset: 2.8, radius: 3.5, hasDuckFish: true },
    splashZone: { start: 122 * DEG, end: 140 * DEG, type: 'mud' },
    props: { angles: [145 * DEG, 149 * DEG, 153 * DEG, 157 * DEG], type: 'cone' },
    speedZones: [],
    updrafts: [],
    springPads: [],
    hazardZones: [
      { start: 122 * DEG, end: 140 * DEG, kind: 'mudBog', dragMult: 0.92, rumble: 0.22 },
    ],
    setPiece: { type: 'campsite', angle: 168 * DEG },
    cave: { start: 228 * DEG, end: 280 * DEG, style: 'rock', lavaGlow: false, icicles: false },
    cameraStyle: { backScale: 1.0, upScale: 1.0, bankFollow: 0.32, fovBoost: 0 },
    stars: [],
    rings: [],
  },

  // 4: The Moon — Tycho Crater Bowl & Apollo Sea (Earth in sky, sunken crater -1.5u, Apollo lander, CAVE 168°-214°)
  {
    id: 'moon',
    photoAngleDeg: 108,
    latTerms: [{ freq: 2, amp: 0.26, phase: 1.1 }, { freq: 3, amp: -0.14, phase: 0.1 }],
    bankStrength: 0.38,
    profileFeatures: [
      { type: 'crest', start: 70 * DEG, end: 94 * DEG, peak: 0.85, power: 1.2 }, // Tycho West Rim
      { type: 'plateau', start: 94 * DEG, end: 138 * DEG, riseDeg: 11, fallDeg: 11, height: -1.45 }, // Sunken Tycho Crater Floor!
      { type: 'crest', start: 136 * DEG, end: 156 * DEG, peak: 0.82, power: 1.2 }, // Tycho East Rim
      { type: 'crest', start: 256 * DEG, end: 304 * DEG, peak: 0.78, power: 1.0 },
    ],
    ramps: withSpaceLaunch([
      { start: 22 * DEG, lip: 34 * DEG, height: 1.42 },
      { start: 112 * DEG, lip: 124 * DEG, height: 1.50 }, // Jump inside Tycho bowl!
      { start: 142 * DEG, lip: 154 * DEG, height: 1.20, isPreCave: true },
      { start: 220 * DEG, lip: 232 * DEG, height: 1.42, isCaveExit: true },
      { start: 286 * DEG, lip: 298 * DEG, height: 1.38 },
    ], 1.85),
    bridge: { start: 54 * DEG, end: 72 * DEG, arch: 0.58, style: 'alloy' },
    pond: null,
    splashZone: { start: 98 * DEG, end: 110 * DEG, type: 'lunar' },
    props: { angles: [256 * DEG, 263 * DEG, 270 * DEG], type: 'lunarCrate' },
    speedZones: [],
    updrafts: [],
    springPads: [],
    hazardZones: [],
    setPiece: { type: 'apolloTycho', landerAngle: 266 * DEG, craterStart: 90 * DEG, craterEnd: 144 * DEG },
    cave: { start: 168 * DEG, end: 214 * DEG, style: 'alien', lavaGlow: false, icicles: true },
    cameraStyle: { backScale: 1.06, upScale: 1.06, bankFollow: 0.30, fovBoost: 1 },
    stars: [],
    rings: [],
  },

  // 5: Mars — Olympus Mons to Valles Marineris (tall volcano climb +2.0u -> deep sunken canyon -1.4u, dust devils, NO cave)
  {
    id: 'mars',
    photoAngleDeg: 154,
    latTerms: [{ freq: 2, amp: 0.36, phase: 0.4 }, { freq: 4, amp: -0.14, phase: 1.5 }],
    bankStrength: 0.54,
    profileFeatures: [
      { type: 'crest', start: 26 * DEG, end: 110 * DEG, peak: 1.95, power: 1.05 }, // Olympus Mons huge shield climb!
      { type: 'plateau', start: 126 * DEG, end: 242 * DEG, riseDeg: 14, fallDeg: 14, height: -1.40 }, // Valles Marineris Grand Canyon floor!
      { type: 'crest', start: 262 * DEG, end: 314 * DEG, peak: 0.85, power: 1.0 },
    ],
    ramps: withSpaceLaunch([
      { start: 68 * DEG, lip: 80 * DEG, height: 1.02 }, // Olympus Mons summit jump!
      { start: 156 * DEG, lip: 168 * DEG, height: 1.50 }, // Deep canyon jump!
      { start: 204 * DEG, lip: 216 * DEG, height: 1.50 }, // Canyon arch launch!
      { start: 274 * DEG, lip: 286 * DEG, height: 1.38 },
    ], 1.85),
    bridge: { start: 244 * DEG, end: 266 * DEG, arch: 0.68, style: 'trestle' },
    pond: null,
    splashZone: { start: 132 * DEG, end: 150 * DEG, type: 'dust' },
    props: { angles: [186 * DEG, 192 * DEG, 198 * DEG], type: 'crate' },
    speedZones: [
      { start: 108 * DEG, end: 136 * DEG, mult: 1.16, kind: 'canyonPlunge' },
    ],
    updrafts: [],
    springPads: [],
    hazardZones: [
      { start: 140 * DEG, end: 156 * DEG, kind: 'dustDevil', dragMult: 0.94, rumble: 0.35 },
      { start: 226 * DEG, end: 242 * DEG, kind: 'dustDevil', dragMult: 0.94, rumble: 0.35 },
    ],
    setPiece: {
      type: 'vallesMarineris',
      canyonStart: 126 * DEG,
      canyonEnd: 242 * DEG,
      archAngles: [152 * DEG, 200 * DEG],
      roverAngles: [48 * DEG, 178 * DEG, 272 * DEG],
      devilAngles: [148 * DEG, 234 * DEG],
    },
    cave: null,
    cameraStyle: { backScale: 0.94, upScale: 0.96, bankFollow: 0.38, fovBoost: 1, pullBackZone: { start: 50 * DEG, end: 95 * DEG, backAdd: 1.4, upAdd: 0.7 } },
    stars: [],
    rings: [],
  },

  // 6: Phobos — Potato-Moon Stickney Crater & Giant Mars Sky (lumpy non-sphere potato, huge Mars overhead, CAVE 228°-272°)
  {
    id: 'phobos',
    photoAngleDeg: 88,
    latTerms: [{ freq: 2, amp: 0.30, phase: 1.35 }, { freq: 4, amp: 0.14, phase: -0.4 }],
    bankStrength: 0.44,
    profileFeatures: [
      { type: 'crest', start: 20 * DEG, end: 76 * DEG, peak: 1.35, power: 1.15 }, // Lumpy potato ridge
      { type: 'plateau', start: 84 * DEG, end: 148 * DEG, riseDeg: 12, fallDeg: 12, height: -1.42 }, // Giant Stickney Crater!
      { type: 'crest', start: 162 * DEG, end: 214 * DEG, peak: 1.02, power: 1.05 }, // Grooved rim ridge
      { type: 'crest', start: 278 * DEG, end: 326 * DEG, peak: 0.85, power: 1.0 },
    ],
    ramps: withSpaceLaunch([
      { start: 36 * DEG, lip: 48 * DEG, height: 1.22 },
      { start: 106 * DEG, lip: 118 * DEG, height: 1.50 }, // Stickney Crater bowl jump!
      { start: 202 * DEG, lip: 214 * DEG, height: 1.20, isPreCave: true },
      { start: 278 * DEG, lip: 290 * DEG, height: 1.42, isCaveExit: true },
    ], 1.85),
    bridge: { start: 150 * DEG, end: 172 * DEG, arch: 0.54, style: 'trestle' },
    pond: null,
    splashZone: { start: 92 * DEG, end: 104 * DEG, type: 'dust' },
    props: { angles: [180 * DEG, 187 * DEG, 306 * DEG], type: 'lunarCrate' },
    speedZones: [
      { start: 176 * DEG, end: 200 * DEG, mult: 1.18, kind: 'grooveSprint' },
    ],
    updrafts: [],
    springPads: [
      { angle: 90 * DEG, widthDeg: 4.0, boostVy: 6.8, kind: 'craterBounce' },
    ],
    hazardZones: [],
    setPiece: {
      type: 'phobosStickney',
      craterCenter: 116 * DEG,
      boulderAngles: [40 * DEG, 94 * DEG, 146 * DEG, 194 * DEG, 304 * DEG],
    },
    cave: { start: 228 * DEG, end: 272 * DEG, style: 'rock', lavaGlow: false, icicles: false },
    cameraStyle: { backScale: 1.08, upScale: 1.08, bankFollow: 0.34, fovBoost: 1 },
    stars: [],
    rings: [],
  },

  // 7: Jupiter — Great Red Spot Storm Decks (tiered storm clouds, sunken swirling vortex bowl, lightning, heavy 1.26x g, NO cave)
  {
    id: 'jupiter',
    photoAngleDeg: 94,
    latTerms: [{ freq: 2, amp: 0.32, phase: -0.35 }, { freq: 3, amp: 0.14, phase: 0.55 }],
    bankStrength: 0.52,
    profileFeatures: [
      { type: 'plateau', start: 24 * DEG, end: 74 * DEG, riseDeg: 10, fallDeg: 10, height: 0.95 }, // Upper cloud deck
      { type: 'plateau', start: 84 * DEG, end: 154 * DEG, riseDeg: 13, fallDeg: 13, height: -1.35 }, // Great Red Spot Cyclone Basin!
      { type: 'wave', start: 170 * DEG, end: 274 * DEG, cycles: 2.5, amp: 0.78, offset: 0.25 }, // Storm bands
    ],
    ramps: withSpaceLaunch([
      { start: 44 * DEG, lip: 56 * DEG, height: 1.22 },
      { start: 112 * DEG, lip: 126 * DEG, height: 1.65 }, // Great Red Spot Cyclone Launch!
      { start: 204 * DEG, lip: 216 * DEG, height: 1.45 },
      { start: 282 * DEG, lip: 294 * DEG, height: 1.45 },
    ], 1.85),
    bridge: { start: 242 * DEG, end: 266 * DEG, arch: 0.65, style: 'alloy' },
    pond: null,
    splashZone: { start: 158 * DEG, end: 178 * DEG, type: 'geyser' },
    props: { angles: [186 * DEG, 193 * DEG, 272 * DEG], type: 'plasmaOrb' },
    speedZones: [],
    updrafts: [
      { start: 124 * DEG, end: 152 * DEG, liftAccel: 6.5, kind: 'cycloneVortex' },
    ],
    springPads: [],
    hazardZones: [
      { start: 180 * DEG, end: 202 * DEG, kind: 'stormGust', dragMult: 0.96, rumble: 0.30 },
    ],
    setPiece: { type: 'jupiterStorms', redSpotAngle: 118 * DEG, wallStart: 172 * DEG, wallEnd: 278 * DEG },
    cave: null,
    cameraStyle: { backScale: 1.08, upScale: 1.06, bankFollow: 0.36, fovBoost: 2, pullBackZone: { start: 90 * DEG, end: 150 * DEG, backAdd: 1.8, upAdd: 0.9 } },
    stars: [],
    rings: [],
  },

  // 8: Io — Magma-Lake Pizza Caldera (huge Jupiter in sky, causeways over molten lakes, erupting spring pads, NO cave)
  {
    id: 'io',
    photoAngleDeg: 64,
    latTerms: [{ freq: 3, amp: 0.30, phase: -0.6 }, { freq: 4, amp: 0.14, phase: 0.5 }],
    bankStrength: 0.48,
    profileFeatures: [
      { type: 'plateau', start: 34 * DEG, end: 98 * DEG, riseDeg: 10, fallDeg: 10, height: -0.75 }, // Magma Lake 1
      { type: 'crest', start: 112 * DEG, end: 162 * DEG, peak: 1.15, power: 1.1 }, // Loki Patera ridge
      { type: 'plateau', start: 180 * DEG, end: 256 * DEG, riseDeg: 12, fallDeg: 12, height: -0.82 }, // Magma Lake 2
      { type: 'crest', start: 268 * DEG, end: 312 * DEG, peak: 0.92, power: 1.0 },
    ],
    ramps: withSpaceLaunch([
      { start: 24 * DEG, lip: 35 * DEG, height: 1.38 },
      { start: 126 * DEG, lip: 138 * DEG, height: 1.25 },
      { start: 214 * DEG, lip: 226 * DEG, height: 1.48 },
      { start: 282 * DEG, lip: 294 * DEG, height: 1.35 },
    ], 1.82),
    bridge: { start: 54 * DEG, end: 88 * DEG, arch: 0.62, style: 'lavaRock' },
    pond: { center: 70 * DEG, sideOffset: 0.0, radius: 4.8, hasDuckFish: false },
    splashZone: { start: 186 * DEG, end: 208 * DEG, type: 'lava' },
    props: { angles: [104 * DEG, 110 * DEG, 260 * DEG], type: 'crate' },
    speedZones: [],
    updrafts: [],
    springPads: [
      { angle: 96 * DEG, widthDeg: 4.0, boostVy: 7.4, kind: 'magmaPlume' },
      { angle: 174 * DEG, widthDeg: 4.0, boostVy: 7.4, kind: 'magmaPlume' },
      { angle: 254 * DEG, widthDeg: 4.0, boostVy: 7.4, kind: 'magmaPlume' },
    ],
    hazardZones: [
      { start: 188 * DEG, end: 208 * DEG, kind: 'magmaTremor', dragMult: 0.95, rumble: 0.34 },
    ],
    setPiece: { type: 'ioMagmaCaldera', volcanoAngles: [46 * DEG, 118 * DEG, 196 * DEG, 268 * DEG], lakeAngles: [70 * DEG, 218 * DEG] },
    cave: null,
    cameraStyle: { backScale: 1.06, upScale: 1.08, bankFollow: 0.34, fovBoost: 1 },
    stars: [],
    rings: [],
  },

  // 9: Europa — Glass-Ice Ocean & Sub-Glacial Grotto (glowing ocean under ice bridges, cryo-geysers, CAVE 214°-264°)
  {
    id: 'europa',
    photoAngleDeg: 62,
    latTerms: [{ freq: 3, amp: 0.28, phase: 0.65 }, { freq: 2, amp: 0.14, phase: -0.25 }],
    bankStrength: 0.46,
    profileFeatures: [
      { type: 'plateau', start: 46 * DEG, end: 92 * DEG, riseDeg: 8, fallDeg: 8, height: 0.48 }, // Glass-ice ocean bridge deck
      { type: 'plateau', start: 122 * DEG, end: 162 * DEG, riseDeg: 10, fallDeg: 10, height: -0.42 }, // Subsurface fissure trough
    ],
    ramps: withSpaceLaunch([
      { start: 22 * DEG, lip: 34 * DEG, height: 1.38 },
      { start: 102 * DEG, lip: 114 * DEG, height: 1.44 },
      { start: 186 * DEG, lip: 198 * DEG, height: 1.24, isPreCave: true },
      { start: 270 * DEG, lip: 282 * DEG, height: 1.42, isCaveExit: true },
    ], 1.82),
    bridge: { start: 50 * DEG, end: 88 * DEG, arch: 0.56, style: 'glassIce' },
    pond: { center: 69 * DEG, sideOffset: 0.0, radius: 5.0, hasDuckFish: false },
    splashZone: { start: 128 * DEG, end: 152 * DEG, type: 'ice' },
    props: { angles: [164 * DEG, 170 * DEG, 176 * DEG], type: 'crystalShard' },
    speedZones: [
      { start: 50 * DEG, end: 90 * DEG, mult: 1.18, kind: 'iceGlide' },
    ],
    updrafts: [
      { start: 114 * DEG, end: 134 * DEG, liftAccel: 4.6, kind: 'cryoGeyser' },
    ],
    springPads: [],
    hazardZones: [],
    setPiece: { type: 'europaOceanCracks', geyserAngles: [118 * DEG, 146 * DEG, 304 * DEG], oceanCenter: 69 * DEG },
    cave: { start: 214 * DEG, end: 264 * DEG, style: 'glacier', lavaGlow: false, icicles: true },
    cameraStyle: { backScale: 1.04, upScale: 1.04, bankFollow: 0.34, fovBoost: 1 },
    stars: [],
    rings: [],
  },

  // 10: Ganymede — Aurora Groove Magnetic Run (striped grooved ridges, huge polar aurora curtains, magnetic pulse strips, NO cave)
  {
    id: 'ganymede',
    photoAngleDeg: 64,
    latTerms: [{ freq: 2, amp: 0.30, phase: -0.45 }, { freq: 3, amp: 0.16, phase: 1.05 }],
    bankStrength: 0.46,
    profileFeatures: [
      { type: 'crest', start: 30 * DEG, end: 88 * DEG, peak: 0.92, power: 1.0 },
      { type: 'crest', start: 122 * DEG, end: 184 * DEG, peak: 1.05, power: 1.0 },
      { type: 'crest', start: 218 * DEG, end: 288 * DEG, peak: 0.98, power: 1.0 },
    ],
    ramps: withSpaceLaunch([
      { start: 52 * DEG, lip: 64 * DEG, height: 1.24 },
      { start: 146 * DEG, lip: 158 * DEG, height: 1.22 },
      { start: 244 * DEG, lip: 256 * DEG, height: 1.24 },
      { start: 294 * DEG, lip: 306 * DEG, height: 1.38 },
    ], 1.82),
    bridge: { start: 94 * DEG, end: 118 * DEG, arch: 0.60, style: 'alloy' },
    pond: null,
    splashZone: { start: 190 * DEG, end: 212 * DEG, type: 'ice' },
    props: { angles: [122 * DEG, 128 * DEG, 224 * DEG], type: 'crystalShard' },
    speedZones: [
      { start: 28 * DEG, end: 56 * DEG, mult: 1.20, kind: 'magneticPulse' },
      { start: 124 * DEG, end: 150 * DEG, mult: 1.20, kind: 'magneticPulse' },
      { start: 222 * DEG, end: 248 * DEG, mult: 1.20, kind: 'magneticPulse' },
    ],
    updrafts: [],
    springPads: [],
    hazardZones: [],
    setPiece: { type: 'ganymedeGrooves', stripAngles: [42 * DEG, 138 * DEG, 236 * DEG] },
    cave: null,
    cameraStyle: { backScale: 1.08, upScale: 1.06, bankFollow: 0.34, fovBoost: 2 },
    stars: [],
    rings: [],
  },

  // 11: Saturn — Crystalline Ring Highway (compact oblate globe R=22.8, soaring 80° ring ribbon, tumbling ring-icebergs, NO cave)
  {
    id: 'saturn',
    photoAngleDeg: 74,
    latTerms: [{ freq: 2, amp: 0.24, phase: 0.3 }, { freq: 3, amp: 0.10, phase: -0.5 }],
    bankStrength: 0.46,
    profileFeatures: [
      { type: 'plateau', start: 44 * DEG, end: 128 * DEG, riseDeg: 14, fallDeg: 14, height: 1.65 }, // Soaring Crystalline Ring Highway!
      { type: 'plateau', start: 200 * DEG, end: 274 * DEG, riseDeg: 14, fallDeg: 14, height: 1.40 }, // Outer Cassini Ring Ribbon!
    ],
    ramps: withSpaceLaunch([
      { start: 22 * DEG, lip: 34 * DEG, height: 1.45 }, // Launch onto Ring Highway!
      { start: 142 * DEG, lip: 154 * DEG, height: 1.46 },
      { start: 228 * DEG, lip: 240 * DEG, height: 1.15 }, // High Ring Leap!
      { start: 292 * DEG, lip: 304 * DEG, height: 1.44 },
    ], 1.82),
    bridge: { start: 44 * DEG, end: 128 * DEG, arch: 0.32, style: 'saturnRing' },
    pond: null,
    splashZone: { start: 168 * DEG, end: 186 * DEG, type: 'ice' },
    props: { angles: [170 * DEG, 178 * DEG, 186 * DEG], type: 'crystalShard' },
    speedZones: [
      { start: 54 * DEG, end: 118 * DEG, mult: 1.15, kind: 'ringGlide' },
    ],
    updrafts: [],
    springPads: [],
    hazardZones: [],
    setPiece: { type: 'saturnRingHighway', start: 44 * DEG, end: 128 * DEG, secondStart: 200 * DEG, secondEnd: 274 * DEG },
    cave: null,
    cameraStyle: { backScale: 1.20, upScale: 1.16, bankFollow: 0.38, fovBoost: 2, pullBackZone: { start: 44 * DEG, end: 128 * DEG, backAdd: 1.8, upAdd: 0.9 } },
    stars: [],
    rings: [],
  },

  // 12: Titan — Golden Methane Dune Rally (amber haze, sinusoidal sand dunes -> Kraken Mare pontoon boardwalks, Huygens, NO cave)
  {
    id: 'titan',
    photoAngleDeg: 186,
    latTerms: [{ freq: 2, amp: 0.30, phase: -0.5 }, { freq: 3, amp: 0.14, phase: 1.8 }],
    bankStrength: 0.44,
    profileFeatures: [
      { type: 'wave', start: 18 * DEG, end: 152 * DEG, cycles: 4.5, amp: 0.88, offset: 0.35 }, // Whoop-de-doo hydrocarbon dunes!
      { type: 'plateau', start: 164 * DEG, end: 256 * DEG, riseDeg: 10, fallDeg: 10, height: -0.68 }, // Kraken Mare Methane Lake!
      { type: 'wave', start: 264 * DEG, end: 320 * DEG, cycles: 2.0, amp: 0.65, offset: 0.25 },
    ],
    ramps: withSpaceLaunch([
      { start: 40 * DEG, lip: 51 * DEG, height: 1.28 },
      { start: 104 * DEG, lip: 115 * DEG, height: 1.32 },
      { start: 188 * DEG, lip: 200 * DEG, height: 1.45 },
      { start: 274 * DEG, lip: 286 * DEG, height: 1.35 },
    ], 1.80),
    bridge: { start: 168 * DEG, end: 248 * DEG, arch: 0.36, style: 'pontoon' },
    pond: { center: 208 * DEG, sideOffset: 0.0, radius: 5.5, hasDuckFish: false },
    splashZone: { start: 168 * DEG, end: 244 * DEG, type: 'methane' },
    props: { angles: [76 * DEG, 82 * DEG, 146 * DEG, 152 * DEG], type: 'crate' },
    speedZones: [],
    updrafts: [],
    springPads: [],
    hazardZones: [
      { start: 70 * DEG, end: 98 * DEG, kind: 'deepDunes', dragMult: 0.94, rumble: 0.28 },
    ],
    setPiece: { type: 'titanMethaneCoast', huygensAngle: 262 * DEG, lakeCenter: 208 * DEG },
    cave: null,
    cameraStyle: { backScale: 1.04, upScale: 1.06, bankFollow: 0.32, fovBoost: 0 },
    stars: [],
    rings: [],
  },

  // 13: Enceladus — Tiger-Stripe Ice Geysers & Giant Ringed Saturn Sky (snowy white crust, glowing cyan canyons, cryo-plumes, NO cave)
  {
    id: 'enceladus',
    photoAngleDeg: 72,
    latTerms: [{ freq: 3, amp: 0.28, phase: -1.1 }, { freq: 2, amp: 0.16, phase: 0.85 }],
    bankStrength: 0.48,
    profileFeatures: [
      { type: 'plateau', start: 30 * DEG, end: 94 * DEG, riseDeg: 10, fallDeg: 10, height: -0.88 }, // Tiger Stripe Canyon 1
      { type: 'crest', start: 108 * DEG, end: 164 * DEG, peak: 1.22, power: 1.1 }, // Snow-Ice Ridge
      { type: 'plateau', start: 178 * DEG, end: 242 * DEG, riseDeg: 10, fallDeg: 10, height: -0.92 }, // Tiger Stripe Canyon 2
      { type: 'crest', start: 266 * DEG, end: 322 * DEG, peak: 1.12, power: 1.05 }, // Polar Frost Crest
    ],
    ramps: withSpaceLaunch([
      { start: 52 * DEG, lip: 64 * DEG, height: 1.44 },
      { start: 124 * DEG, lip: 136 * DEG, height: 1.18 },
      { start: 202 * DEG, lip: 214 * DEG, height: 1.46 },
      { start: 282 * DEG, lip: 294 * DEG, height: 1.20 },
    ], 1.82),
    bridge: { start: 244 * DEG, end: 266 * DEG, arch: 0.58, style: 'glassIce' },
    pond: null,
    splashZone: { start: 36 * DEG, end: 52 * DEG, type: 'ice' },
    props: { angles: [98 * DEG, 104 * DEG, 186 * DEG], type: 'crystalShard' },
    speedZones: [
      { start: 96 * DEG, end: 124 * DEG, mult: 1.18, kind: 'iceGlide' },
    ],
    updrafts: [
      { start: 64 * DEG, end: 86 * DEG, liftAccel: 4.6, kind: 'cryoGeyser' },
      { start: 214 * DEG, end: 236 * DEG, liftAccel: 4.6, kind: 'cryoGeyser' },
    ],
    springPads: [
      { angle: 174 * DEG, widthDeg: 4.0, boostVy: 6.9, kind: 'saltSpring' },
    ],
    hazardZones: [],
    setPiece: {
      type: 'enceladusTigerStripes',
      geyserAngles: [52 * DEG, 82 * DEG, 196 * DEG, 228 * DEG, 306 * DEG],
    },
    cave: null,
    cameraStyle: { backScale: 1.08, upScale: 1.08, bankFollow: 0.36, fovBoost: 1 },
    stars: [],
    rings: [],
  },

  // 14: Uranus — Tilted Sideways Bobsled Chute (vertical overhead rings, steep S-curve half-pipe banking, NO cave)
  {
    id: 'uranus',
    photoAngleDeg: 58,
    latTerms: [{ freq: 4, amp: 0.32, phase: 0.1 }, { freq: 2, amp: 0.16, phase: -0.7 }],
    bankStrength: 0.72, // Dramatic bobsled half-pipe carving (safely clamped inside track.js!)
    profileFeatures: [
      { type: 'wave', start: 24 * DEG, end: 164 * DEG, cycles: 3.0, amp: 0.72, offset: 0.15 },
      { type: 'plateau', start: 182 * DEG, end: 278 * DEG, riseDeg: 14, fallDeg: 14, height: -0.65 }, // Deep ice half-pipe trough!
    ],
    ramps: withSpaceLaunch([
      { start: 34 * DEG, lip: 44 * DEG, height: 1.32 },
      { start: 78 * DEG, lip: 88 * DEG, height: 1.38 },
      { start: 122 * DEG, lip: 132 * DEG, height: 1.42 },
      { start: 214 * DEG, lip: 225 * DEG, height: 1.48 },
      { start: 286 * DEG, lip: 297 * DEG, height: 1.40 },
    ], 1.80),
    bridge: { start: 152 * DEG, end: 174 * DEG, arch: 0.58, style: 'crystal' },
    pond: null,
    splashZone: { start: 190 * DEG, end: 210 * DEG, type: 'ice' },
    props: { angles: [248 * DEG, 255 * DEG, 262 * DEG], type: 'snowman' },
    speedZones: [
      { start: 186 * DEG, end: 216 * DEG, mult: 1.14, kind: 'iceChute' },
    ],
    updrafts: [],
    springPads: [],
    hazardZones: [],
    setPiece: { type: 'uranusHalfPipe', start: 30 * DEG, end: 285 * DEG },
    cave: null,
    cameraStyle: { backScale: 1.04, upScale: 1.02, bankFollow: 0.56, fovBoost: 2 },
    stars: [],
    rings: [],
  },

  // 15: Neptune — Supersonic Diamond-Rain Surf (rolling 3D wave swells, diamond rain, fastest slipstream gates, NO cave)
  {
    id: 'neptune',
    photoAngleDeg: 86,
    latTerms: [{ freq: 2, amp: 0.30, phase: 0.9 }, { freq: 3, amp: -0.18, phase: 0.25 }],
    bankStrength: 0.54,
    profileFeatures: [
      { type: 'wave', start: 18 * DEG, end: 162 * DEG, cycles: 3.5, amp: 0.95, offset: 0.15 },
      { type: 'wave', start: 176 * DEG, end: 318 * DEG, cycles: 3.0, amp: 1.02, offset: 0.18 },
    ],
    ramps: withSpaceLaunch([
      { start: 42 * DEG, lip: 53 * DEG, height: 1.32 },
      { start: 112 * DEG, lip: 123 * DEG, height: 1.38 },
      { start: 204 * DEG, lip: 215 * DEG, height: 1.40 },
      { start: 282 * DEG, lip: 293 * DEG, height: 1.38 },
    ], 1.82),
    bridge: { start: 158 * DEG, end: 180 * DEG, arch: 0.68, style: 'crystal' },
    pond: null,
    splashZone: { start: 78 * DEG, end: 100 * DEG, type: 'ice' },
    props: { angles: [184 * DEG, 190 * DEG, 196 * DEG], type: 'crystalShard' },
    speedZones: [
      { start: 22 * DEG, end: 52 * DEG, mult: 1.24, kind: 'supersonicWind' },
      { start: 86 * DEG, end: 122 * DEG, mult: 1.26, kind: 'supersonicWind' },
      { start: 244 * DEG, end: 286 * DEG, mult: 1.26, kind: 'supersonicWind' },
    ],
    updrafts: [],
    springPads: [],
    hazardZones: [],
    setPiece: { type: 'neptuneWaves', gateAngles: [32 * DEG, 98 * DEG, 170 * DEG, 258 * DEG] },
    cave: null,
    cameraStyle: { backScale: 0.92, upScale: 0.90, bankFollow: 0.42, fovBoost: 5 },
    stars: [],
    rings: [],
  },

  // 16: Triton — Cantaloupe Ice & Backwards Nitrogen Geysers (giant blue Neptune in sky, dark nitrogen plumes, NO cave)
  {
    id: 'triton',
    photoAngleDeg: 112,
    latTerms: [{ freq: 2, amp: 0.36, phase: 2.1 }, { freq: 4, amp: 0.14, phase: -0.9 }],
    bankStrength: 0.50,
    profileFeatures: [
      { type: 'wave', start: 22 * DEG, end: 152 * DEG, cycles: 3.5, amp: 0.74, offset: 0.25 }, // Dimpled cantaloupe rollers!
      { type: 'plateau', start: 174 * DEG, end: 238 * DEG, riseDeg: 12, fallDeg: 12, height: -1.05 }, // Frozen nitrogen basin
      { type: 'plateau', start: 252 * DEG, end: 320 * DEG, riseDeg: 12, fallDeg: 12, height: 0.88 }, // South polar frost shelf
    ],
    ramps: withSpaceLaunch([
      { start: 36 * DEG, lip: 48 * DEG, height: 1.32 },
      { start: 108 * DEG, lip: 120 * DEG, height: 1.36 },
      { start: 190 * DEG, lip: 202 * DEG, height: 1.48 },
      { start: 272 * DEG, lip: 284 * DEG, height: 1.24 },
    ], 1.82),
    bridge: { start: 152 * DEG, end: 174 * DEG, arch: 0.56, style: 'crystal' },
    pond: null,
    splashZone: { start: 178 * DEG, end: 192 * DEG, type: 'ice' },
    props: { angles: [80 * DEG, 86 * DEG, 246 * DEG], type: 'snowman' },
    speedZones: [
      { start: 252 * DEG, end: 278 * DEG, mult: 1.20, kind: 'retrogradeWind' },
    ],
    updrafts: [
      { start: 120 * DEG, end: 142 * DEG, liftAccel: 4.5, kind: 'nitrogenGeyser' },
      { start: 202 * DEG, end: 224 * DEG, liftAccel: 4.5, kind: 'nitrogenGeyser' },
    ],
    springPads: [],
    hazardZones: [
      { start: 72 * DEG, end: 94 * DEG, kind: 'cryoJet', dragMult: 0.96, rumble: 0.24 },
    ],
    setPiece: {
      type: 'tritonNitrogenGeysers',
      geyserAngles: [64 * DEG, 128 * DEG, 210 * DEG, 272 * DEG],
    },
    cave: null,
    cameraStyle: { backScale: 1.06, upScale: 1.06, bankFollow: 0.36, fovBoost: 2 },
    stars: [],
    rings: [],
  },

  // 17: Pluto — Sputnik Heart Speedway & Charon Sky (giant Charon overhead, wide flat Heart ice -> jagged Norgay peaks, NO cave)
  {
    id: 'pluto',
    photoAngleDeg: 170,
    latTerms: [{ freq: 2, amp: 0.16, phase: 0.2 }, { freq: 3, amp: 0.14, phase: -1.1 }],
    bankStrength: 0.38,
    profileFeatures: [
      { type: 'plateau', start: 20 * DEG, end: 158 * DEG, riseDeg: 10, fallDeg: 10, height: -0.25 }, // Flat wide Sputnik Planitia Heart Plain!
      { type: 'crest', start: 174 * DEG, end: 236 * DEG, peak: 1.55, power: 1.3 }, // Norgay Montes Peak 1
      { type: 'crest', start: 246 * DEG, end: 310 * DEG, peak: 1.48, power: 1.3 }, // Norgay Montes Peak 2
    ],
    ramps: withSpaceLaunch([
      { start: 54 * DEG, lip: 66 * DEG, height: 1.44 },
      { start: 118 * DEG, lip: 130 * DEG, height: 1.46 },
      { start: 196 * DEG, lip: 208 * DEG, height: 1.15 }, // Peak 1 summit leap!
      { start: 268 * DEG, lip: 280 * DEG, height: 1.15 }, // Peak 2 summit leap!
    ], 1.84),
    bridge: { start: 86 * DEG, end: 110 * DEG, arch: 0.52, style: 'crystal' },
    pond: null,
    splashZone: { start: 28 * DEG, end: 52 * DEG, type: 'ice' },
    props: { angles: [148 * DEG, 154 * DEG, 160 * DEG], type: 'snowman' },
    speedZones: [
      { start: 24 * DEG, end: 152 * DEG, mult: 1.18, kind: 'nitrogenGlide' },
    ],
    updrafts: [],
    springPads: [],
    hazardZones: [],
    setPiece: { type: 'plutoHeartAndPeaks', heartStart: 20 * DEG, heartEnd: 158 * DEG, peakAngles: [195 * DEG, 224 * DEG, 266 * DEG, 294 * DEG] },
    cave: null,
    cameraStyle: { backScale: 1.12, upScale: 1.10, bankFollow: 0.30, fovBoost: 1 },
    stars: [],
    rings: [],
  },

  // 18: Haumea — Fast-Spinning Egg-Shaped Ringed Dwarf Planet (elongated egg body, rose-silver ring, spin-surge ovals, NO cave)
  {
    id: 'haumea',
    photoAngleDeg: 68,
    latTerms: [{ freq: 2, amp: 0.20, phase: -1.4 }, { freq: 3, amp: -0.12, phase: 0.9 }],
    bankStrength: 0.56,
    profileFeatures: [
      { type: 'crest', start: 24 * DEG, end: 146 * DEG, peak: 1.62, power: 1.15 }, // Egg Pole Peak 1!
      { type: 'plateau', start: 156 * DEG, end: 204 * DEG, riseDeg: 12, fallDeg: 12, height: -1.15 }, // Pinched Egg Equator Waist!
      { type: 'crest', start: 214 * DEG, end: 326 * DEG, peak: 1.56, power: 1.15 }, // Egg Pole Peak 2!
    ],
    ramps: withSpaceLaunch([
      { start: 50 * DEG, lip: 62 * DEG, height: 1.14 },
      { start: 120 * DEG, lip: 132 * DEG, height: 1.24 },
      { start: 224 * DEG, lip: 236 * DEG, height: 1.20 },
      { start: 284 * DEG, lip: 296 * DEG, height: 1.18 },
    ], 1.84),
    bridge: { start: 160 * DEG, end: 184 * DEG, arch: 0.50, style: 'crystal' },
    pond: null,
    splashZone: { start: 94 * DEG, end: 112 * DEG, type: 'ice' },
    props: { angles: [192 * DEG, 198 * DEG, 266 * DEG], type: 'crystalShard' },
    speedZones: [
      { start: 28 * DEG, end: 58 * DEG, mult: 1.22, kind: 'spinSurge' },
      { start: 202 * DEG, end: 230 * DEG, mult: 1.22, kind: 'spinSurge' },
    ],
    updrafts: [],
    springPads: [],
    hazardZones: [],
    setPiece: {
      type: 'haumeaCrystalArches',
      archAngles: [86 * DEG, 172 * DEG, 264 * DEG],
    },
    cave: null,
    cameraStyle: { backScale: 1.14, upScale: 1.12, bankFollow: 0.44, fovBoost: 3 },
    stars: [],
    rings: [],
  },

  // 19: Ceres — Occator Salt-Dome Terraces (dark crust + dazzling white stepped salt dome, bouncy salt pads, CAVE 242°-288°)
  {
    id: 'ceres',
    photoAngleDeg: 78,
    latTerms: [{ freq: 3, amp: 0.26, phase: 0.3 }, { freq: 2, amp: -0.14, phase: 1.0 }],
    bankStrength: 0.42,
    profileFeatures: [
      { type: 'plateau', start: 34 * DEG, end: 170 * DEG, riseDeg: 8, fallDeg: 8, height: 0.55 }, // Terrace Step 1
      { type: 'plateau', start: 64 * DEG, end: 144 * DEG, riseDeg: 8, fallDeg: 8, height: 0.58 }, // Terrace Step 2 (Occator Dome!)
      { type: 'plateau', start: 92 * DEG, end: 122 * DEG, riseDeg: 6, fallDeg: 6, height: 0.48 }, // Cerealia Facula Bright Crest!
    ],
    ramps: withSpaceLaunch([
      { start: 42 * DEG, lip: 54 * DEG, height: 1.24 },
      { start: 100 * DEG, lip: 112 * DEG, height: 1.12 }, // Salt Dome Crest Launch!
      { start: 214 * DEG, lip: 226 * DEG, height: 1.24, isPreCave: true },
      { start: 294 * DEG, lip: 306 * DEG, height: 1.40, isCaveExit: true },
    ], 1.84),
    bridge: { start: 154 * DEG, end: 176 * DEG, arch: 0.58, style: 'alloy' },
    pond: { center: 106 * DEG, sideOffset: 0.0, radius: 3.4, hasDuckFish: false },
    splashZone: { start: 136 * DEG, end: 150 * DEG, type: 'ice' },
    props: { angles: [182 * DEG, 189 * DEG, 196 * DEG], type: 'lunarCrate' },
    speedZones: [],
    updrafts: [],
    springPads: [
      { angle: 82 * DEG, widthDeg: 4.0, boostVy: 7.0, kind: 'saltSpring' },
      { angle: 184 * DEG, widthDeg: 4.0, boostVy: 7.0, kind: 'saltSpring' },
    ],
    hazardZones: [],
    setPiece: { type: 'occatorSaltDome', domeStart: 36 * DEG, domeEnd: 168 * DEG, domeCenter: 106 * DEG },
    cave: { start: 242 * DEG, end: 288 * DEG, style: 'salt', lavaGlow: false, icicles: true },
    cameraStyle: { backScale: 1.06, upScale: 1.06, bankFollow: 0.32, fovBoost: 1 },
    stars: [],
    rings: [],
  },

  // 20: Asteroids — Open-Void Floating Archipelago (NO SPHERE! 8 floating jagged islands + golden magnetic tether-bridges, NO cave)
  {
    id: 'asteroids',
    photoAngleDeg: 40,
    latTerms: [{ freq: 3, amp: 0.34, phase: -0.75 }, { freq: 2, amp: 0.18, phase: 0.25 }],
    bankStrength: 0.46,
    profileFeatures: [
      { type: 'plateau', start: 14 * DEG, end: 44 * DEG, riseDeg: 6, fallDeg: 6, height: 0.65 },
      { type: 'plateau', start: 60 * DEG, end: 90 * DEG, riseDeg: 6, fallDeg: 6, height: -0.55 },
      { type: 'plateau', start: 106 * DEG, end: 138 * DEG, riseDeg: 6, fallDeg: 6, height: 0.95 },
      { type: 'plateau', start: 154 * DEG, end: 186 * DEG, riseDeg: 6, fallDeg: 6, height: -0.75 },
      { type: 'plateau', start: 202 * DEG, end: 234 * DEG, riseDeg: 6, fallDeg: 6, height: 0.85 },
      { type: 'plateau', start: 250 * DEG, end: 282 * DEG, riseDeg: 6, fallDeg: 6, height: -0.45 },
      { type: 'plateau', start: 298 * DEG, end: 328 * DEG, riseDeg: 6, fallDeg: 6, height: 0.72 },
    ],
    ramps: withSpaceLaunch([
      { start: 30 * DEG, lip: 42 * DEG, height: 1.24 },
      { start: 124 * DEG, lip: 136 * DEG, height: 1.18 },
      { start: 220 * DEG, lip: 232 * DEG, height: 1.22 },
      { start: 286 * DEG, lip: 298 * DEG, height: 1.38 },
    ], 1.85),
    bridge: { start: 44 * DEG, end: 60 * DEG, arch: 0.42, style: 'tether' },
    bridges: [
      { start: 90 * DEG, end: 106 * DEG, arch: 0.45, style: 'tether' },
      { start: 138 * DEG, end: 154 * DEG, arch: 0.45, style: 'tether' },
      { start: 186 * DEG, end: 202 * DEG, arch: 0.45, style: 'tether' },
      { start: 234 * DEG, end: 250 * DEG, arch: 0.45, style: 'tether' },
      { start: 282 * DEG, end: 298 * DEG, arch: 0.42, style: 'tether' },
    ],
    pond: null,
    splashZone: { start: 162 * DEG, end: 180 * DEG, type: 'dust' },
    props: { angles: [70 * DEG, 78 * DEG, 264 * DEG], type: 'crate' },
    speedZones: [
      { start: 186 * DEG, end: 204 * DEG, mult: 1.16, kind: 'magneticTether' },
    ],
    updrafts: [],
    springPads: [
      { angle: 164 * DEG, widthDeg: 4.0, boostVy: 6.8, kind: 'magTrampoline' },
    ],
    hazardZones: [],
    setPiece: {
      type: 'asteroidIslands',
      islands: [
        { start: 0 * DEG, end: 44 * DEG, scale: 1.05 },
        { start: 60 * DEG, end: 90 * DEG, scale: 0.92 },
        { start: 106 * DEG, end: 138 * DEG, scale: 1.12 },
        { start: 154 * DEG, end: 186 * DEG, scale: 0.98 },
        { start: 202 * DEG, end: 234 * DEG, scale: 1.08 },
        { start: 250 * DEG, end: 282 * DEG, scale: 0.95 },
        { start: 298 * DEG, end: 360 * DEG, scale: 1.02 },
      ],
    },
    cave: null,
    cameraStyle: { backScale: 1.20, upScale: 1.18, bankFollow: 0.34, fovBoost: 2 },
    stars: [],
    rings: [],
  },

  // 21: Comet — Bilobed 67P Twin-Lobe Plunge (NO plain sphere! Twin icy lobes + deep pinched neck -1.6u, dual comet tail, cryo-jets, NO cave)
  {
    id: 'comet',
    photoAngleDeg: 136,
    latTerms: [{ freq: 2, amp: 0.28, phase: 0.65 }, { freq: 3, amp: -0.15, phase: 0.35 }],
    bankStrength: 0.48,
    profileFeatures: [
      { type: 'crest', start: 24 * DEG, end: 154 * DEG, peak: 1.48, power: 1.05 }, // Primary giant comet lobe!
      { type: 'plateau', start: 164 * DEG, end: 222 * DEG, riseDeg: 13, fallDeg: 13, height: -1.60 }, // Deep Pinched Icy Waist/Neck!
      { type: 'crest', start: 232 * DEG, end: 322 * DEG, peak: 1.32, power: 1.05 }, // Secondary comet lobe!
    ],
    ramps: withSpaceLaunch([
      { start: 78 * DEG, lip: 90 * DEG, height: 1.16 }, // Primary lobe crest leap!
      { start: 138 * DEG, lip: 150 * DEG, height: 1.02 }, // Plunge launch toward icy neck!
      { start: 204 * DEG, lip: 216 * DEG, height: 1.52 }, // Launch out of pinched waist!
      { start: 274 * DEG, lip: 286 * DEG, height: 1.24 }, // Secondary lobe leap!
    ], 1.85),
    bridge: null,
    pond: null,
    splashZone: { start: 112 * DEG, end: 130 * DEG, type: 'ice' },
    props: { angles: [50 * DEG, 56 * DEG, 248 * DEG], type: 'crystalShard' },
    speedZones: [
      { start: 154 * DEG, end: 186 * DEG, mult: 1.20, kind: 'neckPlunge' },
    ],
    updrafts: [
      { start: 90 * DEG, end: 112 * DEG, liftAccel: 4.2, kind: 'cometJet' },
    ],
    springPads: [],
    hazardZones: [
      { start: 114 * DEG, end: 132 * DEG, kind: 'cryoJet', dragMult: 0.96, rumble: 0.25 },
    ],
    setPiece: { type: 'cometCryoJets', jetAngles: [62 * DEG, 122 * DEG, 188 * DEG, 260 * DEG] },
    cave: null,
    cameraStyle: { backScale: 1.14, upScale: 1.12, bankFollow: 0.36, fovBoost: 2, pullBackZone: { start: 158 * DEG, end: 222 * DEG, backAdd: 1.7, upAdd: 0.9 } },
    stars: [],
    rings: [],
  },

  // 22: Nebula — Pillars of Creation Starlight Ribbon (NO SPHERE! Floating wide S-curve ribbon through glowing gas pillars, NO cave)
  {
    id: 'nebula',
    photoAngleDeg: 68,
    latTerms: [{ freq: 2, amp: 0.42, phase: -0.8 }, { freq: 3, amp: 0.20, phase: 0.45 }],
    bankStrength: 0.56,
    profileFeatures: [
      { type: 'wave', start: 20 * DEG, end: 320 * DEG, cycles: 2.5, amp: 1.22, offset: 0.22 }, // Graceful floating 3D starlight wave!
    ],
    ramps: withSpaceLaunch([
      { start: 42 * DEG, lip: 54 * DEG, height: 1.22 },
      { start: 122 * DEG, lip: 134 * DEG, height: 1.38 },
      { start: 202 * DEG, lip: 214 * DEG, height: 1.26 },
      { start: 282 * DEG, lip: 294 * DEG, height: 1.36 },
    ], 1.82),
    bridge: null,
    pond: null,
    splashZone: { start: 162 * DEG, end: 184 * DEG, type: 'lunar' },
    props: { angles: [152 * DEG, 160 * DEG, 244 * DEG], type: 'plasmaOrb' },
    speedZones: [
      { start: 170 * DEG, end: 204 * DEG, mult: 1.16, kind: 'starlightDrift' },
    ],
    updrafts: [
      { start: 134 * DEG, end: 156 * DEG, liftAccel: 4.0, kind: 'nebulaLift' },
    ],
    springPads: [],
    hazardZones: [],
    setPiece: { type: 'nebulaPillars', pillarAngles: [35 * DEG, 86 * DEG, 148 * DEG, 206 * DEG, 264 * DEG, 316 * DEG] },
    cave: null,
    cameraStyle: { backScale: 1.22, upScale: 1.18, bankFollow: 0.44, fovBoost: 3 },
    stars: [],
    rings: [],
  },

  // 23: Pulsar — Spinning Neutron Star & Twin Sweeping Lighthouse Beams (compact blazing core R=17.5, electric ribbon, dipole gates, NO cave)
  {
    id: 'pulsar',
    photoAngleDeg: 52,
    latTerms: [{ freq: 3, amp: 0.34, phase: 0.85 }, { freq: 2, amp: -0.22, phase: -0.35 }],
    bankStrength: 0.62,
    profileFeatures: [
      { type: 'crest', start: 20 * DEG, end: 110 * DEG, peak: 1.45, power: 1.1 }, // Magnetic field arc 1
      { type: 'plateau', start: 122 * DEG, end: 192 * DEG, riseDeg: 13, fallDeg: 13, height: -1.20 }, // Dipole trough!
      { type: 'wave', start: 204 * DEG, end: 322 * DEG, cycles: 2.0, amp: 0.92, offset: 0.35 }, // Magnetic pulse wave
    ],
    ramps: withSpaceLaunch([
      { start: 36 * DEG, lip: 48 * DEG, height: 1.18 },
      { start: 142 * DEG, lip: 154 * DEG, height: 1.48 },
      { start: 216 * DEG, lip: 228 * DEG, height: 1.28 },
      { start: 284 * DEG, lip: 296 * DEG, height: 1.32 },
    ], 1.88),
    bridge: null,
    pond: null,
    splashZone: null,
    props: { angles: [96 * DEG, 104 * DEG, 250 * DEG], type: 'plasmaOrb' },
    speedZones: [
      { start: 118 * DEG, end: 148 * DEG, mult: 1.26, kind: 'pulsarSurge' },
      { start: 256 * DEG, end: 286 * DEG, mult: 1.24, kind: 'pulsarSurge' },
    ],
    updrafts: [
      { start: 48 * DEG, end: 70 * DEG, liftAccel: 4.4, kind: 'magneticLift' },
    ],
    springPads: [],
    hazardZones: [],
    setPiece: {
      type: 'pulsarFieldGates',
      gateAngles: [64 * DEG, 144 * DEG, 218 * DEG, 286 * DEG],
    },
    cave: null,
    cameraStyle: { backScale: 1.20, upScale: 1.16, bankFollow: 0.50, fovBoost: 4, pullBackZone: { start: 122 * DEG, end: 192 * DEG, backAdd: 1.6, upAdd: 0.8 } },
    stars: [],
    rings: [],
  },

  // 24: Black Hole — Relativistic Accretion Slingshot (NO 28u sphere! Compact R=16.5 black void, elevated banked accretion runway, gravity-well slingshot, NO cave)
  {
    id: 'blackhole',
    photoAngleDeg: 142,
    latTerms: [{ freq: 2, amp: 0.34, phase: 0.25 }, { freq: 3, amp: -0.18, phase: 0.85 }],
    bankStrength: 0.68, // Steep relativistic inward banking!
    profileFeatures: [
      { type: 'plateau', start: 24 * DEG, end: 118 * DEG, riseDeg: 14, fallDeg: 14, height: 0.92 }, // Outer Accretion Disk Runway
      { type: 'plateau', start: 136 * DEG, end: 218 * DEG, riseDeg: 15, fallDeg: 15, height: -1.48 }, // Relativistic Gravity-Well Slingshot Dip!
      { type: 'crest', start: 234 * DEG, end: 316 * DEG, peak: 1.28, power: 1.1 }, // Photon-Ring Escapeway
    ],
    ramps: withSpaceLaunch([
      { start: 42 * DEG, lip: 54 * DEG, height: 1.18 },
      { start: 102 * DEG, lip: 114 * DEG, height: 1.16 },
      { start: 184 * DEG, lip: 196 * DEG, height: 1.42 }, // Gravity-Well Slingshot Launch!
      { start: 274 * DEG, lip: 286 * DEG, height: 1.18 },
    ], 1.92),
    bridge: null,
    pond: null,
    splashZone: null,
    props: { angles: [230 * DEG, 238 * DEG, 246 * DEG], type: 'plasmaOrb' },
    speedZones: [
      { start: 132 * DEG, end: 180 * DEG, mult: 1.28, kind: 'warpSlingshot' },
      { start: 240 * DEG, end: 270 * DEG, mult: 1.22, kind: 'warpSlingshot' },
    ],
    updrafts: [],
    springPads: [],
    hazardZones: [],
    setPiece: { type: 'blackHoleWarpGates', gateAngles: [76 * DEG, 162 * DEG, 250 * DEG, 314 * DEG] },
    cave: null,
    cameraStyle: { backScale: 1.22, upScale: 1.18, bankFollow: 0.56, fovBoost: 4, pullBackZone: { start: 136 * DEG, end: 216 * DEG, backAdd: 1.8, upAdd: 1.0 } },
    stars: [],
    rings: [],
  },
];

// Helper: query active speedZone multiplier at angle (mirrors track.js)
function getSpeedZoneMultAt(course, angle) {
  if (!course.speedZones) return 1.0;
  const a = wrapA(angle);
  for (const z of course.speedZones) {
    if (a >= z.start && a <= z.end) return z.mult || 1.0;
  }
  return 1.0;
}

// Helper: query active updraft lift at angle (mirrors track.js)
function getUpdraftAtLocal(course, angle) {
  if (!course.updrafts) return 0;
  const a = wrapA(angle);
  for (const u of course.updrafts) {
    if (a >= u.start && a <= u.end) return u.liftAccel || 0;
  }
  return 0;
}

// Deterministic v5 skill-jump calibration:
// Calibrates each ramp's exact perfect launchVy and places stars & boost rings along
// each world's true ballistic parabola (accounting for sculpted base elevation, local speed zones,
// updrafts, per-world jump budget, and optional cave approach funnels!).
(function calibrateSkillCourses() {
  for (let i = 0; i < COURSES.length; i++) {
    const c = COURSES[i];
    const b = BIOMES[i] || BIOMES[0];
    const gravityMult = b.gravityMult || 1.0;
    const G = BASE_GRAVITY * gravityMult;
    const lowGBonus = Math.max(0, (1.0 - gravityMult) * 1.45);
    const maxJumpHeightAboveR = Math.round((3.85 + lowGBonus * 1.15) * 100) / 100;
    const baseOmegaDeg = ((BASE_LINEAR_SPEED * (b.speedMult || 1.0)) / PLANET_R) * (180 / Math.PI);

    const ringColors = [
      parseInt((b.portalColor || '#3ef5c5').replace('#', ''), 16),
      0xffd23f,
      parseInt((b.crystalColor || '#52c7ff').replace('#', ''), 16),
    ];

    const skillStars = [];
    const skillRings = [];
    let ringIdx = 0;

    for (const r of c.ramps) {
      if (r.isSpaceLaunch) continue;

      const lipDeg = r.lip / DEG;
      const h0 = evaluateCourseTrackElevation(c, r.lip);
      const isPreCave = !!r.isPreCave || (!!c.cave && !r.isCaveExit && lipDeg >= (c.cave.start / DEG) - 34 && lipDeg < (c.cave.start / DEG));
      r.isPreCave = isPreCave;

      // Compute desired deltaH, cleanly bounded inside per-world maxJumpHeightAboveR
      let desiredDeltaH = isPreCave
        ? 1.46 + lowGBonus * 0.42
        : (r.isCaveExit ? 1.78 : 1.68) + lowGBonus * 0.72;
      const budgetCapDelta = Math.max(1.20, maxJumpHeightAboveR - h0 - 0.14);
      const deltaH = Math.min(desiredDeltaH, budgetCapDelta);

      // Account for active updraft along the jump arc so effective apex matches deltaH cleanly
      const midUpdraft = getUpdraftAtLocal(c, r.lip + 6 * DEG);
      const effG = Math.max(G * 0.65, G - midUpdraft);

      r.perfectDeltaH = deltaH;
      r.launchVy = Math.sqrt(2 * effG * deltaH);

      // Integrate exact discrete arc (matching sim.js) to place 3 stars & 1 apex ring accurately!
      const dt = 1 / 60;
      let ang = r.lip;
      let y = h0;
      let vy = r.launchVy;
      const traj = [];
      for (let step = 0; step < 90; step++) {
        const spMult = getSpeedZoneMultAt(c, ang);
        const omegaRad = ((BASE_LINEAR_SPEED * (b.speedMult || 1.0) * spMult) / PLANET_R);
        ang = wrapA(ang + omegaRad * dt);
        const lift = getUpdraftAtLocal(c, ang);
        vy -= (G - lift) * dt;
        y += vy * dt;

        // Apply cave approach funnel clamp if approaching cave
        if (c.cave) {
          const caveStart = c.cave.start;
          const funnelStart = caveStart - 10 * DEG;
          const hardStart = caveStart - 2.5 * DEG;
          if (ang >= funnelStart && ang <= c.cave.end + 1.5 * DEG) {
            const gH = evaluateCourseTrackElevation(c, ang);
            const hardMax = Math.max(gH + 0.4, gH - 0.18 + 5.15 - 2.45 - 0.35);
            if (ang >= hardStart) {
              y = Math.min(y, hardMax);
            } else {
              const ft = sstep(funnelStart, hardStart, ang);
              const fMax = (gH + 14.0) + (hardMax - (gH + 14.0)) * ft;
              if (y > fMax) {
                y = fMax;
                vy = Math.min(vy, -2.5);
              }
            }
          }
        }
        if (y > maxJumpHeightAboveR) {
          y = maxJumpHeightAboveR;
          if (vy > 0) vy = 0;
        }
        const gNow = evaluateCourseTrackElevation(c, ang);
        if (y <= gNow) break;
        traj.push({ deg: ang / DEG, h: y, gH: gNow, vy });
      }

      if (traj.length >= 6) {
        // Find apex index
        let apexIdx = 0;
        for (let k = 1; k < traj.length; k++) {
          if (traj[k].h > traj[apexIdx].h) apexIdx = k;
        }
        const idxs = isPreCave
          ? [Math.max(2, Math.round(apexIdx * 0.58)), apexIdx, Math.min(traj.length - 3, Math.round(apexIdx * 1.18))]
          : [Math.max(2, Math.round(apexIdx * 0.62)), apexIdx, Math.min(traj.length - 3, Math.round(apexIdx * 1.34))];

        for (const k of idxs) {
          const pt = traj[k];
          // Guarantee star sits safely above passive no-jump ground height (unreachable without jumping!)
          const safeH = Math.max(pt.h, pt.gH + 1.32);
          skillStars.push({
            deg: Math.round(pt.deg * 10) / 10,
            h: Math.round(Math.min(safeH, maxJumpHeightAboveR) * 100) / 100,
            isJumpStar: true,
          });
        }

        if (!isPreCave) {
          const ap = traj[apexIdx];
          skillRings.push({
            deg: Math.round(ap.deg * 10) / 10,
            h: Math.round(Math.min(ap.h, maxJumpHeightAboveR) * 100) / 100,
            color: ringColors[ringIdx % ringColors.length],
          });
          ringIdx++;
        }
      }
    }

    // Add 1 fun mid-air ground-hop star over the primary bridge (unreachable without jumping!)
    if (c.bridge) {
      const midA = (c.bridge.start + c.bridge.end) * 0.5;
      const midDeg = midA / DEG;
      const bridgeH = evaluateCourseTrackElevation(c, midA);
      // Skip hop star if a ramp star already sits within 8 deg of midDeg
      const nearExisting = skillStars.some((st) => Math.abs(st.deg - midDeg) < 8.5);
      if (!nearExisting && bridgeH + 1.44 <= maxJumpHeightAboveR) {
        skillStars.push({
          deg: Math.round(midDeg * 10) / 10,
          h: Math.round((bridgeH + 1.44) * 100) / 100,
          isHopStar: true,
        });
      }
    }

    c.stars = skillStars;
    c.rings = skillRings;
  }
})();
