import { BIOMES } from './biomes.js';

const DEG = Math.PI / 180;
const PLANET_R = 28.0;
const BASE_LINEAR_SPEED = 10.6;
const BASE_GRAVITY = 32.0;

// Helper for standard ramp list + guaranteed cave-exit backflip & space launch mega-ramp
function withExitAndLaunch(midRamps, launchHeight = 1.85, caveVy = 11.2) {
  // Position the final pre-cave ramp cleanly right before the cave portal (204° -> 216°)
  const adjusted = midRamps.map((r, idx) => {
    const lipDeg = r.lip / DEG;
    if (idx === midRamps.length - 1 && lipDeg >= 188 && lipDeg <= 205) {
      return { ...r, start: 204 * DEG, lip: 216 * DEG, height: Math.min(1.36, Math.max(1.22, r.height)), isPreCave: true };
    }
    return { ...r, height: Math.min(1.56, r.height) };
  });
  return [
    ...adjusted,
    { start: 292 * DEG, lip: 303 * DEG, height: 1.48, launchVy: caveVy, isCaveExit: true, isSpaceLaunch: false },
    { start: 340 * DEG, lip: 355 * DEG, height: launchHeight, launchVy: 11.8, isCaveExit: false, isSpaceLaunch: true },
  ];
}

export const COURSES = [
  // 0: The Sun
  {
    id: 'sun',
    latTerms: [{ freq: 2, amp: 0.30, phase: 0.2 }, { freq: 3, amp: 0.14, phase: 1.1 }],
    bankStrength: 0.44,
    hills: [{ start: 118 * DEG, end: 142 * DEG, height: 0.72 }],
    ramps: withExitAndLaunch([
      { start: 18 * DEG, lip: 30 * DEG, height: 1.55, launchVy: 12.2 },
      { start: 86 * DEG, lip: 98 * DEG, height: 1.60, launchVy: 12.4 },
      { start: 158 * DEG, lip: 170 * DEG, height: 1.50, launchVy: 11.8 },
      { start: 182 * DEG, lip: 193 * DEG, height: 1.20, launchVy: 10.4 },
    ]),
    bridge: { start: 50 * DEG, end: 74 * DEG, arch: 0.75, style: 'plasma' },
    pond: null,
    splashZone: { start: 118 * DEG, end: 138 * DEG, type: 'lava' },
    props: { angles: [142 * DEG, 148 * DEG, 154 * DEG], type: 'plasmaOrb' },
    setPiece: { type: 'solarFlares', angles: [40 * DEG, 108 * DEG, 178 * DEG] },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'lava', lavaGlow: true, icicles: false },
    stars: [
      { deg: 34, h: 3.1 }, { deg: 40, h: 3.9 }, { deg: 46, h: 3.1 },
      { deg: 62, h: 1.8 }, { deg: 102, h: 3.2 }, { deg: 108, h: 4.0 },
      { deg: 174, h: 3.1 }, { deg: 180, h: 3.8 }, { deg: 212, h: 2.5 },
      { deg: 252, h: 1.15 }, { deg: 268, h: 1.15 },
      { deg: 308, h: 3.6 }, { deg: 316, h: 4.2 },
    ],
    rings: [
      { deg: 40, h: 3.8, color: 0xffe047 },
      { deg: 108, h: 3.8, color: 0xff7b1c },
      { deg: 178, h: 3.6, color: 0xffe047 },
      { deg: 316, h: 3.8, color: 0xff922b },
    ],
  },

  // 1: Mercury
  {
    id: 'mercury',
    latTerms: [{ freq: 3, amp: 0.28, phase: -0.4 }, { freq: 2, amp: 0.14, phase: 0.8 }],
    bankStrength: 0.46,
    hills: [
      { start: 46 * DEG, end: 64 * DEG, height: 0.55 },
      { start: 134 * DEG, end: 152 * DEG, height: 0.58 },
    ],
    ramps: withExitAndLaunch([
      { start: 18 * DEG, lip: 28 * DEG, height: 1.38, launchVy: 11.4 },
      { start: 84 * DEG, lip: 96 * DEG, height: 1.52, launchVy: 12.0 },
      { start: 112 * DEG, lip: 122 * DEG, height: 1.45, launchVy: 11.6 },
      { start: 182 * DEG, lip: 193 * DEG, height: 1.15, launchVy: 10.2 },
    ]),
    bridge: { start: 64 * DEG, end: 80 * DEG, arch: 0.58, style: 'alloy' },
    pond: null,
    splashZone: { start: 156 * DEG, end: 172 * DEG, type: 'dust' },
    props: { angles: [144 * DEG, 150 * DEG, 176 * DEG, 182 * DEG], type: 'lunarCrate' },
    setPiece: { type: 'speedRidges', angles: [55 * DEG, 143 * DEG] },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'rock', lavaGlow: false, icicles: false },
    stars: [
      { deg: 32, h: 2.8 }, { deg: 38, h: 3.5 },
      { deg: 72, h: 1.6 }, { deg: 100, h: 3.1 }, { deg: 106, h: 3.8 },
      { deg: 126, h: 3.0 }, { deg: 164, h: 1.0 }, { deg: 210, h: 2.5 },
      { deg: 252, h: 1.15 }, { deg: 266, h: 1.15 },
      { deg: 308, h: 3.5 }, { deg: 316, h: 4.1 },
    ],
    rings: [
      { deg: 38, h: 3.4, color: 0xffae42 },
      { deg: 105, h: 3.7, color: 0xffe066 },
      { deg: 128, h: 3.4, color: 0xffae42 },
      { deg: 316, h: 3.7, color: 0xffe066 },
    ],
  },

  // 2: Venus
  {
    id: 'venus',
    latTerms: [{ freq: 2, amp: 0.34, phase: 0.5 }, { freq: 4, amp: -0.14, phase: 1.2 }],
    bankStrength: 0.50,
    hills: [{ start: 160 * DEG, end: 184 * DEG, height: 0.58 }],
    ramps: withExitAndLaunch([
      { start: 20 * DEG, lip: 32 * DEG, height: 1.48, launchVy: 11.8 },
      { start: 94 * DEG, lip: 106 * DEG, height: 1.54, launchVy: 12.2 },
      { start: 182 * DEG, lip: 193 * DEG, height: 1.15, launchVy: 10.2 },
    ]),
    bridge: { start: 52 * DEG, end: 76 * DEG, arch: 0.68, style: 'lavaRock' },
    pond: { center: 64 * DEG, sideOffset: -2.8, radius: 3.1, hasDuckFish: false },
    splashZone: { start: 122 * DEG, end: 142 * DEG, type: 'geyser' },
    props: { angles: [148 * DEG, 154 * DEG, 160 * DEG, 166 * DEG], type: 'crate' },
    setPiece: { type: 'volcanoes', angles: [130 * DEG, 174 * DEG] },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'lava', lavaGlow: true, icicles: false },
    stars: [
      { deg: 35, h: 2.8 }, { deg: 42, h: 3.7 },
      { deg: 64, h: 1.75 }, { deg: 110, h: 3.0 }, { deg: 116, h: 3.7 },
      { deg: 132, h: 1.0 }, { deg: 172, h: 1.3 }, { deg: 208, h: 2.4 },
      { deg: 252, h: 1.15 }, { deg: 266, h: 1.15 },
      { deg: 308, h: 3.5 }, { deg: 316, h: 4.1 },
    ],
    rings: [
      { deg: 41, h: 3.5, color: 0xffd43b },
      { deg: 114, h: 3.6, color: 0xff7b1c },
      { deg: 210, h: 2.4, color: 0xffd43b },
      { deg: 316, h: 3.7, color: 0xff922b },
    ],
  },

  // 3: Earth (Hero Toy-Box Starting World!)
  {
    id: 'earth',
    latTerms: [{ freq: 2, amp: 0.34, phase: 0.0 }, { freq: 3, amp: 0.16, phase: 0.7 }],
    bankStrength: 0.45,
    hills: [
      { start: 80 * DEG, end: 95 * DEG, height: 0.45 },
      { start: 165 * DEG, end: 190 * DEG, height: 0.50 },
    ],
    ramps: withExitAndLaunch([
      { start: 18 * DEG, lip: 28 * DEG, height: 1.35, launchVy: 11.4 },
      { start: 96 * DEG, lip: 107 * DEG, height: 1.48, launchVy: 12.0 },
      { start: 184 * DEG, lip: 195 * DEG, height: 1.05, launchVy: 9.6 },
    ]),
    bridge: { start: 50 * DEG, end: 72 * DEG, arch: 0.60, style: 'rope' },
    pond: { center: 61 * DEG, sideOffset: 2.8, radius: 3.5, hasDuckFish: true },
    splashZone: { start: 120 * DEG, end: 138 * DEG, type: 'mud' },
    props: { angles: [144 * DEG, 147.5 * DEG, 151 * DEG, 154.5 * DEG], type: 'cone' },
    setPiece: { type: 'campsite', angle: 168 * DEG },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'rock', lavaGlow: false, icicles: false },
    stars: [
      { deg: 10, h: 0.9 }, { deg: 14, h: 0.9 },
      { deg: 30, h: 2.5 }, { deg: 35, h: 3.6 }, { deg: 40, h: 3.2 },
      { deg: 56, h: 1.6 }, { deg: 61, h: 1.9 }, { deg: 66, h: 1.6 },
      { deg: 109, h: 2.7 }, { deg: 114, h: 3.8 }, { deg: 118, h: 2.6 },
      { deg: 162, h: 0.95 }, { deg: 174, h: 0.95 },
      { deg: 212, h: 2.3 },
      { deg: 252, h: 1.15 }, { deg: 266, h: 1.15 },
      { deg: 308, h: 3.5 }, { deg: 315, h: 4.0 },
    ],
    rings: [
      { deg: 39, h: 3.2, color: 0x3ef5c5 },
      { deg: 114, h: 3.4, color: 0xffd23f },
      { deg: 214, h: 2.3, color: 0x52c7ff },
      { deg: 317, h: 3.5, color: 0xff7ae6 },
    ],
  },

  // 4: The Moon
  {
    id: 'moon',
    latTerms: [{ freq: 2, amp: 0.28, phase: 1.1 }, { freq: 3, amp: -0.15, phase: 0.0 }],
    bankStrength: 0.40,
    hills: [{ start: 172 * DEG, end: 186 * DEG, height: 0.65 }],
    ramps: withExitAndLaunch([
      { start: 18 * DEG, lip: 31 * DEG, height: 1.50, launchVy: 10.6 },
      { start: 88 * DEG, lip: 101 * DEG, height: 1.48, launchVy: 10.5 },
      { start: 120 * DEG, lip: 133 * DEG, height: 1.60, launchVy: 11.0 },
      { start: 182 * DEG, lip: 194 * DEG, height: 1.35, launchVy: 9.8 },
    ], 1.95, 11.4),
    bridge: { start: 56 * DEG, end: 76 * DEG, arch: 0.64, style: 'alloy' },
    pond: null,
    splashZone: { start: 104 * DEG, end: 118 * DEG, type: 'lunar' },
    props: { angles: [148 * DEG, 155 * DEG, 162 * DEG, 169 * DEG], type: 'lunarCrate' },
    setPiece: { type: 'lander', angle: 180 * DEG },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'alien', lavaGlow: false, icicles: true },
    stars: [
      { deg: 35, h: 3.1 }, { deg: 43, h: 4.3 }, { deg: 50, h: 3.8 },
      { deg: 66, h: 1.7 }, { deg: 104, h: 3.0 }, { deg: 112, h: 4.1 },
      { deg: 136, h: 3.2 }, { deg: 144, h: 4.4 }, { deg: 162, h: 1.0 },
      { deg: 210, h: 2.8 }, { deg: 218, h: 3.5 },
      { deg: 250, h: 1.15 }, { deg: 266, h: 1.15 },
      { deg: 309, h: 3.8 }, { deg: 318, h: 4.8 },
    ],
    rings: [
      { deg: 42, h: 4.1, color: 0xe663ff },
      { deg: 49, h: 3.8, color: 0x3ef5c5 },
      { deg: 110, h: 4.0, color: 0xffd23f },
      { deg: 142, h: 4.2, color: 0xe663ff },
      { deg: 215, h: 3.2, color: 0x52c7ff },
      { deg: 318, h: 4.6, color: 0xe663ff },
    ],
  },

  // 5: Mars
  {
    id: 'mars',
    latTerms: [{ freq: 2, amp: 0.36, phase: 0.4 }, { freq: 4, amp: -0.15, phase: 1.57 }],
    bankStrength: 0.54,
    hills: [
      { start: 38 * DEG, end: 52 * DEG, height: 0.55 },
      { start: 170 * DEG, end: 184 * DEG, height: 0.60 },
    ],
    ramps: withExitAndLaunch([
      { start: 22 * DEG, lip: 34 * DEG, height: 1.55, launchVy: 11.4 },
      { start: 88 * DEG, lip: 98 * DEG, height: 1.40, launchVy: 10.8 },
      { start: 109 * DEG, lip: 119 * DEG, height: 1.55, launchVy: 11.5 },
      { start: 182 * DEG, lip: 193 * DEG, height: 1.20, launchVy: 10.0 },
    ], 1.95, 12.2),
    bridge: { start: 54 * DEG, end: 76 * DEG, arch: 0.72, style: 'trestle' },
    pond: null,
    splashZone: { start: 128 * DEG, end: 144 * DEG, type: 'dust' },
    props: { angles: [150 * DEG, 155 * DEG, 160 * DEG, 165 * DEG], type: 'crate' },
    setPiece: { type: 'marsRovers', archAngles: [146 * DEG, 176 * DEG], roverAngles: [45 * DEG, 162 * DEG] },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'rock', lavaGlow: false, icicles: false },
    stars: [
      { deg: 36, h: 2.8 }, { deg: 42, h: 3.9 }, { deg: 65, h: 1.8 },
      { deg: 101, h: 2.8 }, { deg: 123, h: 3.6 }, { deg: 158, h: 1.0 },
      { deg: 204, h: 2.6 }, { deg: 252, h: 1.15 }, { deg: 266, h: 1.15 },
      { deg: 308, h: 3.6 }, { deg: 316, h: 4.2 },
    ],
    rings: [
      { deg: 42, h: 3.7, color: 0xffbe33 },
      { deg: 124, h: 3.6, color: 0xff595e },
      { deg: 206, h: 2.5, color: 0xff9f1c },
      { deg: 316, h: 3.8, color: 0x3ef5c5 },
    ],
  },

  // 6: Jupiter
  {
    id: 'jupiter',
    latTerms: [{ freq: 2, amp: 0.35, phase: -0.3 }, { freq: 3, amp: 0.14, phase: 0.5 }],
    bankStrength: 0.52,
    hills: [{ start: 144 * DEG, end: 170 * DEG, height: 0.65 }],
    ramps: withExitAndLaunch([
      { start: 20 * DEG, lip: 32 * DEG, height: 1.48, launchVy: 12.6 },
      { start: 84 * DEG, lip: 100 * DEG, height: 1.85, launchVy: 14.2 }, // Great Red Spot Vortex Mega-Ramp!
      { start: 182 * DEG, lip: 193 * DEG, height: 1.25, launchVy: 11.2 },
    ], 2.0, 13.8),
    bridge: { start: 50 * DEG, end: 72 * DEG, arch: 0.65, style: 'alloy' },
    pond: { center: 112 * DEG, sideOffset: 0.0, radius: 3.6, hasDuckFish: false },
    splashZone: { start: 118 * DEG, end: 136 * DEG, type: 'geyser' },
    props: { angles: [152 * DEG, 159 * DEG, 166 * DEG], type: 'plasmaOrb' },
    setPiece: { type: 'redSpot', angle: 96 * DEG },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'storm', lavaGlow: false, icicles: false, lightning: true },
    stars: [
      { deg: 35, h: 2.9 }, { deg: 42, h: 3.7 }, { deg: 61, h: 1.7 },
      { deg: 104, h: 3.4 }, { deg: 112, h: 4.4 }, { deg: 118, h: 3.5 },
      { deg: 208, h: 2.5 }, { deg: 252, h: 1.15 }, { deg: 266, h: 1.15 },
      { deg: 308, h: 3.6 }, { deg: 316, h: 4.2 },
    ],
    rings: [
      { deg: 41, h: 3.5, color: 0x66d9ff },
      { deg: 111, h: 4.2, color: 0xff6b35 },
      { deg: 210, h: 2.6, color: 0x66d9ff },
      { deg: 316, h: 3.8, color: 0xffe066 },
    ],
  },

  // 7: Saturn (Rideable/Jumping Crystalline Ring Tracks!)
  {
    id: 'saturn',
    latTerms: [{ freq: 2, amp: 0.28, phase: 0.3 }, { freq: 3, amp: 0.12, phase: -0.4 }],
    bankStrength: 0.44,
    hills: [],
    ramps: withExitAndLaunch([
      { start: 18 * DEG, lip: 30 * DEG, height: 1.55, launchVy: 12.2 },
      { start: 118 * DEG, lip: 130 * DEG, height: 1.65, launchVy: 12.8 },
      { start: 182 * DEG, lip: 194 * DEG, height: 1.25, launchVy: 10.6 },
    ]),
    // Soaring elevated rideable crystalline ring track curving off the planet!
    bridge: { start: 44 * DEG, end: 114 * DEG, arch: 1.85, style: 'saturnRing' },
    pond: null,
    splashZone: { start: 146 * DEG, end: 164 * DEG, type: 'ice' },
    props: { angles: [168 * DEG, 174 * DEG, 180 * DEG], type: 'crystalShard' },
    setPiece: { type: 'saturnRingTrack', start: 44 * DEG, end: 114 * DEG },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'glacier', lavaGlow: false, icicles: true },
    stars: [
      { deg: 34, h: 2.9 }, { deg: 40, h: 3.6 },
      { deg: 58, h: 2.6 }, { deg: 70, h: 3.4 }, { deg: 79, h: 3.7 }, { deg: 88, h: 3.4 }, { deg: 100, h: 2.6 },
      { deg: 135, h: 3.4 }, { deg: 142, h: 4.0 },
      { deg: 210, h: 2.5 }, { deg: 252, h: 1.15 }, { deg: 266, h: 1.15 },
      { deg: 308, h: 3.6 }, { deg: 316, h: 4.2 },
    ],
    rings: [
      { deg: 79, h: 3.7, color: 0x7ceeff },
      { deg: 138, h: 3.8, color: 0xffe5a3 },
      { deg: 211, h: 2.6, color: 0x7ceeff },
      { deg: 316, h: 3.8, color: 0xffe5a3 },
    ],
  },

  // 8: Uranus
  {
    id: 'uranus',
    latTerms: [{ freq: 3, amp: 0.31, phase: 0.0 }, { freq: 2, amp: 0.13, phase: -0.6 }],
    bankStrength: 0.48,
    hills: [{ start: 166 * DEG, end: 186 * DEG, height: 0.62 }],
    ramps: withExitAndLaunch([
      { start: 16 * DEG, lip: 26 * DEG, height: 1.32, launchVy: 11.0 },
      { start: 40 * DEG, lip: 50 * DEG, height: 1.50, launchVy: 11.8 },
      { start: 64 * DEG, lip: 75 * DEG, height: 1.65, launchVy: 12.6 },
      { start: 182 * DEG, lip: 193 * DEG, height: 1.20, launchVy: 10.4 },
    ]),
    bridge: { start: 126 * DEG, end: 146 * DEG, arch: 0.66, style: 'crystal' },
    pond: { center: 108 * DEG, sideOffset: 0.0, radius: 3.0, hasDuckFish: false },
    splashZone: { start: 96 * DEG, end: 118 * DEG, type: 'ice' },
    props: { angles: [152 * DEG, 158 * DEG, 164 * DEG, 170 * DEG], type: 'snowman' },
    setPiece: { type: 'icePillars', angle: 178 * DEG },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'glacier', lavaGlow: false, icicles: true },
    stars: [
      { deg: 29, h: 2.6 }, { deg: 54, h: 3.5 }, { deg: 80, h: 4.0 },
      { deg: 108, h: 1.0 }, { deg: 136, h: 1.7 }, { deg: 208, h: 2.5 },
      { deg: 252, h: 1.15 }, { deg: 266, h: 1.15 },
      { deg: 308, h: 3.6 }, { deg: 316, h: 4.2 },
    ],
    rings: [
      { deg: 56, h: 3.6, color: 0x66f7ff },
      { deg: 82, h: 4.0, color: 0xffffff },
      { deg: 210, h: 2.6, color: 0x66f7ff },
      { deg: 316, h: 3.8, color: 0x66f7ff },
    ],
  },

  // 9: Neptune
  {
    id: 'neptune',
    latTerms: [{ freq: 2, amp: 0.34, phase: 0.9 }, { freq: 3, amp: -0.16, phase: 0.2 }],
    bankStrength: 0.52,
    hills: [{ start: 144 * DEG, end: 164 * DEG, height: 0.55 }],
    ramps: withExitAndLaunch([
      { start: 18 * DEG, lip: 29 * DEG, height: 1.48, launchVy: 12.2 },
      { start: 84 * DEG, lip: 96 * DEG, height: 1.56, launchVy: 12.6 },
      { start: 118 * DEG, lip: 130 * DEG, height: 1.62, launchVy: 12.8 },
      { start: 182 * DEG, lip: 193 * DEG, height: 1.25, launchVy: 10.6 },
    ]),
    bridge: { start: 52 * DEG, end: 74 * DEG, arch: 0.65, style: 'crystal' },
    pond: null,
    splashZone: { start: 164 * DEG, end: 182 * DEG, type: 'ice' },
    props: { angles: [148 * DEG, 154 * DEG, 160 * DEG], type: 'crystalShard' },
    setPiece: { type: 'supersonicGates', angles: [63 * DEG, 154 * DEG] },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'storm', lavaGlow: false, icicles: true, lightning: true },
    stars: [
      { deg: 34, h: 3.1 }, { deg: 42, h: 3.8 }, { deg: 63, h: 1.8 },
      { deg: 102, h: 3.4 }, { deg: 108, h: 4.1 },
      { deg: 136, h: 3.5 }, { deg: 142, h: 4.1 },
      { deg: 210, h: 2.6 }, { deg: 252, h: 1.15 }, { deg: 266, h: 1.15 },
      { deg: 308, h: 3.6 }, { deg: 316, h: 4.2 },
    ],
    rings: [
      { deg: 38, h: 3.6, color: 0x73e8ff },
      { deg: 46, h: 3.4, color: 0xffffff },
      { deg: 105, h: 3.9, color: 0x5ba0ff },
      { deg: 139, h: 4.0, color: 0x73e8ff },
      { deg: 210, h: 2.7, color: 0xffffff },
      { deg: 316, h: 3.9, color: 0x73e8ff },
    ],
  },

  // 10: Io
  {
    id: 'io',
    latTerms: [{ freq: 2, amp: 0.32, phase: -0.7 }, { freq: 4, amp: 0.13, phase: 0.4 }],
    bankStrength: 0.48,
    hills: [{ start: 158 * DEG, end: 180 * DEG, height: 0.62 }],
    ramps: withExitAndLaunch([
      { start: 20 * DEG, lip: 32 * DEG, height: 1.48, launchVy: 11.2 },
      { start: 90 * DEG, lip: 102 * DEG, height: 1.54, launchVy: 11.5 },
      { start: 182 * DEG, lip: 193 * DEG, height: 1.22, launchVy: 10.0 },
    ], 1.95, 12.0),
    bridge: { start: 52 * DEG, end: 76 * DEG, arch: 0.68, style: 'lavaRock' },
    pond: { center: 64 * DEG, sideOffset: 2.6, radius: 3.0, hasDuckFish: false },
    splashZone: { start: 116 * DEG, end: 136 * DEG, type: 'lava' },
    props: { angles: [144 * DEG, 150 * DEG, 156 * DEG], type: 'crate' },
    setPiece: { type: 'volcanoes', angles: [44 * DEG, 126 * DEG, 174 * DEG] },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'lava', lavaGlow: true, icicles: false },
    stars: [
      { deg: 36, h: 3.0 }, { deg: 44, h: 3.8 }, { deg: 64, h: 1.8 },
      { deg: 106, h: 3.1 }, { deg: 114, h: 3.8 }, { deg: 126, h: 1.0 },
      { deg: 208, h: 2.5 }, { deg: 252, h: 1.15 }, { deg: 266, h: 1.15 },
      { deg: 308, h: 3.6 }, { deg: 316, h: 4.3 },
    ],
    rings: [
      { deg: 42, h: 3.6, color: 0xff6a1a },
      { deg: 111, h: 3.7, color: 0xffe047 },
      { deg: 210, h: 2.5, color: 0xff6a1a },
      { deg: 316, h: 3.8, color: 0xffe047 },
    ],
  },

  // 11: Europa
  {
    id: 'europa',
    latTerms: [{ freq: 3, amp: 0.30, phase: 0.6 }, { freq: 2, amp: 0.14, phase: -0.2 }],
    bankStrength: 0.46,
    hills: [{ start: 146 * DEG, end: 168 * DEG, height: 0.50 }],
    ramps: withExitAndLaunch([
      { start: 18 * DEG, lip: 30 * DEG, height: 1.44, launchVy: 11.0 },
      { start: 86 * DEG, lip: 98 * DEG, height: 1.50, launchVy: 11.2 },
      { start: 182 * DEG, lip: 193 * DEG, height: 1.18, launchVy: 9.8 },
    ], 1.95, 11.8),
    bridge: { start: 52 * DEG, end: 74 * DEG, arch: 0.62, style: 'crystal' },
    pond: { center: 116 * DEG, sideOffset: 0.2, radius: 3.4, hasDuckFish: false },
    splashZone: { start: 106 * DEG, end: 128 * DEG, type: 'ice' },
    props: { angles: [148 * DEG, 154 * DEG, 160 * DEG], type: 'crystalShard' },
    setPiece: { type: 'iceGeysers', angles: [112 * DEG, 124 * DEG, 174 * DEG] },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'glacier', lavaGlow: false, icicles: true },
    stars: [
      { deg: 34, h: 2.9 }, { deg: 42, h: 3.8 }, { deg: 63, h: 1.7 },
      { deg: 102, h: 3.0 }, { deg: 118, h: 1.0 }, { deg: 158, h: 1.1 },
      { deg: 208, h: 2.5 }, { deg: 252, h: 1.15 }, { deg: 266, h: 1.15 },
      { deg: 308, h: 3.6 }, { deg: 316, h: 4.3 },
    ],
    rings: [
      { deg: 41, h: 3.6, color: 0x66f0ff },
      { deg: 104, h: 3.6, color: 0xffffff },
      { deg: 210, h: 2.5, color: 0x66f0ff },
      { deg: 316, h: 3.8, color: 0x66f0ff },
    ],
  },

  // 12: Ganymede (Polar Aurora Ribbons!)
  {
    id: 'ganymede',
    latTerms: [{ freq: 2, amp: 0.30, phase: -0.4 }, { freq: 3, amp: 0.16, phase: 1.0 }],
    bankStrength: 0.44,
    hills: [{ start: 136 * DEG, end: 162 * DEG, height: 0.56 }],
    ramps: withExitAndLaunch([
      { start: 18 * DEG, lip: 30 * DEG, height: 1.48, launchVy: 11.0 },
      { start: 90 * DEG, lip: 102 * DEG, height: 1.56, launchVy: 11.4 },
      { start: 182 * DEG, lip: 193 * DEG, height: 1.24, launchVy: 10.0 },
    ], 1.95, 11.8),
    bridge: { start: 54 * DEG, end: 76 * DEG, arch: 0.64, style: 'alloy' },
    pond: null,
    splashZone: { start: 114 * DEG, end: 132 * DEG, type: 'ice' },
    props: { angles: [152 * DEG, 159 * DEG, 166 * DEG], type: 'crystalShard' },
    setPiece: { type: 'auroraArch', angle: 174 * DEG },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'alien', lavaGlow: false, icicles: true },
    stars: [
      { deg: 34, h: 3.0 }, { deg: 42, h: 3.9 }, { deg: 65, h: 1.7 },
      { deg: 108, h: 3.3 }, { deg: 116, h: 4.0 }, { deg: 158, h: 1.1 },
      { deg: 208, h: 2.6 }, { deg: 252, h: 1.15 }, { deg: 266, h: 1.15 },
      { deg: 308, h: 3.6 }, { deg: 316, h: 4.4 },
    ],
    rings: [
      { deg: 42, h: 3.7, color: 0x3ef59e },
      { deg: 113, h: 3.8, color: 0x73e8ff },
      { deg: 210, h: 2.6, color: 0x3ef59e },
      { deg: 316, h: 3.9, color: 0x73e8ff },
    ],
  },

  // 13: Titan (Golden Methane Lakes & Splashes!)
  {
    id: 'titan',
    latTerms: [{ freq: 2, amp: 0.32, phase: -0.5 }, { freq: 3, amp: 0.16, phase: 1.87 }],
    bankStrength: 0.46,
    hills: [{ start: 168 * DEG, end: 186 * DEG, height: 0.50 }],
    ramps: withExitAndLaunch([
      { start: 20 * DEG, lip: 31 * DEG, height: 1.40, launchVy: 10.8 },
      { start: 43 * DEG, lip: 54 * DEG, height: 1.50, launchVy: 11.4 },
      { start: 126 * DEG, lip: 138 * DEG, height: 1.48, launchVy: 11.2 },
      { start: 182 * DEG, lip: 193 * DEG, height: 1.15, launchVy: 9.8 },
    ], 1.95, 11.8),
    bridge: { start: 62 * DEG, end: 84 * DEG, arch: 0.56, style: 'trestle' },
    pond: { center: 106 * DEG, sideOffset: 0.2, radius: 4.0, hasDuckFish: false },
    splashZone: { start: 92 * DEG, end: 120 * DEG, type: 'methane' },
    props: { angles: [148 * DEG, 154 * DEG, 160 * DEG, 166 * DEG], type: 'crate' },
    setPiece: { type: 'lander', angle: 176 * DEG },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'rock', lavaGlow: false, icicles: false },
    stars: [
      { deg: 35, h: 2.9 }, { deg: 58, h: 3.6 }, { deg: 73, h: 1.6 },
      { deg: 104, h: 1.0 }, { deg: 112, h: 1.0 }, { deg: 143, h: 3.6 },
      { deg: 208, h: 2.5 }, { deg: 252, h: 1.15 }, { deg: 266, h: 1.15 },
      { deg: 308, h: 3.6 }, { deg: 316, h: 4.2 },
    ],
    rings: [
      { deg: 58, h: 3.5, color: 0xffc947 },
      { deg: 145, h: 3.6, color: 0xff922b },
      { deg: 210, h: 2.5, color: 0xffc947 },
      { deg: 316, h: 3.8, color: 0xffc947 },
    ],
  },

  // 14: Pluto (Icy Heart Plain — Tombaugh Regio!)
  {
    id: 'pluto',
    latTerms: [{ freq: 2, amp: 0.26, phase: 0.4 }, { freq: 3, amp: 0.14, phase: -0.9 }],
    bankStrength: 0.42,
    hills: [{ start: 146 * DEG, end: 170 * DEG, height: 0.58 }],
    ramps: withExitAndLaunch([
      { start: 18 * DEG, lip: 30 * DEG, height: 1.48, launchVy: 10.4 },
      { start: 90 * DEG, lip: 102 * DEG, height: 1.54, launchVy: 10.8 },
      { start: 182 * DEG, lip: 194 * DEG, height: 1.24, launchVy: 9.6 },
    ], 1.95, 11.2),
    bridge: { start: 54 * DEG, end: 76 * DEG, arch: 0.62, style: 'crystal' },
    pond: null,
    splashZone: { start: 112 * DEG, end: 132 * DEG, type: 'ice' },
    props: { angles: [152 * DEG, 159 * DEG, 166 * DEG], type: 'snowman' },
    setPiece: { type: 'icePillars', angle: 176 * DEG },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'glacier', lavaGlow: false, icicles: true },
    stars: [
      { deg: 35, h: 3.2 }, { deg: 44, h: 4.2 }, { deg: 65, h: 1.7 },
      { deg: 108, h: 3.5 }, { deg: 116, h: 4.2 },
      { deg: 210, h: 2.8 }, { deg: 252, h: 1.15 }, { deg: 266, h: 1.15 },
      { deg: 309, h: 3.8 }, { deg: 318, h: 4.6 },
    ],
    rings: [
      { deg: 43, h: 4.0, color: 0xa6e8ff },
      { deg: 114, h: 4.0, color: 0xffffff },
      { deg: 212, h: 2.9, color: 0xa6e8ff },
      { deg: 318, h: 4.4, color: 0xffffff },
    ],
  },

  // 15: Ceres (Bright Salt-Crater Bowls!)
  {
    id: 'ceres',
    latTerms: [{ freq: 3, amp: 0.28, phase: 0.3 }, { freq: 2, amp: -0.14, phase: 1.0 }],
    bankStrength: 0.42,
    hills: [{ start: 142 * DEG, end: 164 * DEG, height: 0.55 }],
    ramps: withExitAndLaunch([
      { start: 18 * DEG, lip: 30 * DEG, height: 1.46, launchVy: 10.2 },
      { start: 84 * DEG, lip: 96 * DEG, height: 1.50, launchVy: 10.4 },
      { start: 116 * DEG, lip: 128 * DEG, height: 1.56, launchVy: 10.6 },
      { start: 182 * DEG, lip: 194 * DEG, height: 1.24, launchVy: 9.5 },
    ], 1.95, 11.0),
    bridge: { start: 52 * DEG, end: 72 * DEG, arch: 0.62, style: 'alloy' },
    pond: { center: 106 * DEG, sideOffset: 0.0, radius: 2.8, hasDuckFish: false },
    splashZone: { start: 100 * DEG, end: 114 * DEG, type: 'ice' },
    props: { angles: [148 * DEG, 156 * DEG, 164 * DEG], type: 'lunarCrate' },
    setPiece: { type: 'saltCraters', angles: [106 * DEG, 174 * DEG] },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'alien', lavaGlow: false, icicles: true },
    stars: [
      { deg: 35, h: 3.1 }, { deg: 44, h: 4.2 }, { deg: 62, h: 1.7 },
      { deg: 102, h: 3.2 }, { deg: 134, h: 3.6 }, { deg: 142, h: 4.3 },
      { deg: 210, h: 2.8 }, { deg: 252, h: 1.15 }, { deg: 266, h: 1.15 },
      { deg: 309, h: 3.8 }, { deg: 318, h: 4.6 },
    ],
    rings: [
      { deg: 42, h: 4.0, color: 0xc2f7ff },
      { deg: 138, h: 4.1, color: 0xffffff },
      { deg: 212, h: 2.9, color: 0xc2f7ff },
      { deg: 318, h: 4.4, color: 0xc2f7ff },
    ],
  },

  // 16: Asteroids (Craggy Low-G Boulder Hops!)
  {
    id: 'asteroids',
    latTerms: [{ freq: 3, amp: 0.32, phase: -0.8 }, { freq: 2, amp: 0.16, phase: 0.2 }],
    bankStrength: 0.45,
    hills: [
      { start: 46 * DEG, end: 64 * DEG, height: 0.65 },
      { start: 148 * DEG, end: 170 * DEG, height: 0.68 },
    ],
    ramps: withExitAndLaunch([
      { start: 16 * DEG, lip: 28 * DEG, height: 1.50, launchVy: 10.0 },
      { start: 78 * DEG, lip: 90 * DEG, height: 1.55, launchVy: 10.4 },
      { start: 112 * DEG, lip: 124 * DEG, height: 1.58, launchVy: 10.6 },
      { start: 182 * DEG, lip: 194 * DEG, height: 1.32, launchVy: 9.6 },
    ], 1.95, 10.8),
    bridge: { start: 54 * DEG, end: 72 * DEG, arch: 0.72, style: 'trestle' },
    pond: null,
    splashZone: { start: 132 * DEG, end: 146 * DEG, type: 'dust' },
    props: { angles: [152 * DEG, 160 * DEG, 168 * DEG], type: 'crate' },
    setPiece: { type: 'boulderHops', angles: [40 * DEG, 176 * DEG] },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'rock', lavaGlow: false, icicles: false },
    stars: [
      { deg: 34, h: 3.2 }, { deg: 44, h: 4.4 }, { deg: 63, h: 1.8 },
      { deg: 98, h: 3.4 }, { deg: 132, h: 3.6 }, { deg: 142, h: 4.5 },
      { deg: 210, h: 3.0 }, { deg: 252, h: 1.15 }, { deg: 266, h: 1.15 },
      { deg: 309, h: 3.8 }, { deg: 318, h: 4.7 },
    ],
    rings: [
      { deg: 42, h: 4.2, color: 0xffd43b },
      { deg: 100, h: 3.8, color: 0xffe066 },
      { deg: 138, h: 4.3, color: 0xffd43b },
      { deg: 318, h: 4.5, color: 0xffd43b },
    ],
  },

  // 17: Comet (Glowing Icy Nucleus, Sweeping Tail & Dust Jets!)
  {
    id: 'comet',
    latTerms: [{ freq: 2, amp: 0.30, phase: 0.7 }, { freq: 3, amp: -0.16, phase: 0.3 }],
    bankStrength: 0.46,
    hills: [{ start: 150 * DEG, end: 174 * DEG, height: 0.60 }],
    ramps: withExitAndLaunch([
      { start: 18 * DEG, lip: 30 * DEG, height: 1.52, launchVy: 10.6 },
      { start: 86 * DEG, lip: 98 * DEG, height: 1.60, launchVy: 11.0 },
      { start: 182 * DEG, lip: 194 * DEG, height: 1.32, launchVy: 9.8 },
    ], 1.95, 11.2),
    bridge: { start: 52 * DEG, end: 76 * DEG, arch: 0.68, style: 'crystal' },
    pond: null,
    splashZone: { start: 116 * DEG, end: 136 * DEG, type: 'ice' },
    props: { angles: [152 * DEG, 160 * DEG, 168 * DEG], type: 'crystalShard' },
    setPiece: { type: 'iceGeysers', angles: [120 * DEG, 134 * DEG, 178 * DEG] },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'glacier', lavaGlow: false, icicles: true },
    stars: [
      { deg: 35, h: 3.2 }, { deg: 44, h: 4.3 }, { deg: 64, h: 1.8 },
      { deg: 104, h: 3.5 }, { deg: 112, h: 4.4 }, { deg: 126, h: 1.0 },
      { deg: 210, h: 2.9 }, { deg: 252, h: 1.15 }, { deg: 266, h: 1.15 },
      { deg: 309, h: 3.8 }, { deg: 318, h: 4.7 },
    ],
    rings: [
      { deg: 43, h: 4.1, color: 0x5ce8ff },
      { deg: 110, h: 4.2, color: 0xffffff },
      { deg: 212, h: 3.0, color: 0x5ce8ff },
      { deg: 318, h: 4.5, color: 0x5ce8ff },
    ],
  },

  // 18: Nebula (Luminous Starlight Ribbon Tracks!)
  {
    id: 'nebula',
    latTerms: [{ freq: 2, amp: 0.34, phase: -0.9 }, { freq: 3, amp: 0.16, phase: 0.4 }],
    bankStrength: 0.48,
    hills: [{ start: 148 * DEG, end: 174 * DEG, height: 0.62 }],
    ramps: withExitAndLaunch([
      { start: 18 * DEG, lip: 30 * DEG, height: 1.54, launchVy: 11.0 },
      { start: 112 * DEG, lip: 124 * DEG, height: 1.62, launchVy: 11.4 },
      { start: 182 * DEG, lip: 194 * DEG, height: 1.30, launchVy: 10.2 },
    ], 1.95, 11.6),
    bridge: { start: 46 * DEG, end: 104 * DEG, arch: 1.85, style: 'starlight' },
    pond: null,
    splashZone: { start: 132 * DEG, end: 148 * DEG, type: 'lunar' },
    props: { angles: [154 * DEG, 162 * DEG, 170 * DEG], type: 'plasmaOrb' },
    setPiece: { type: 'auroraArch', angle: 75 * DEG },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'alien', lavaGlow: false, icicles: true },
    stars: [
      { deg: 35, h: 3.1 }, { deg: 60, h: 2.2 }, { deg: 75, h: 2.9 }, { deg: 90, h: 2.2 },
      { deg: 130, h: 3.5 }, { deg: 138, h: 4.2 }, { deg: 210, h: 2.8 },
      { deg: 252, h: 1.15 }, { deg: 266, h: 1.15 },
      { deg: 309, h: 3.8 }, { deg: 318, h: 4.6 },
    ],
    rings: [
      { deg: 41, h: 3.8, color: 0xf472b6 },
      { deg: 75, h: 2.9, color: 0x38bdf8 },
      { deg: 134, h: 4.0, color: 0xe879f9 },
      { deg: 212, h: 2.9, color: 0x38bdf8 },
      { deg: 318, h: 4.4, color: 0xf472b6 },
    ],
  },

  // 19: Black Hole (Accretion Disk, Gravitational Lensing Warp Halo & Warp-Boost Loop!)
  {
    id: 'blackhole',
    latTerms: [{ freq: 2, amp: 0.32, phase: 0.2 }, { freq: 3, amp: -0.15, phase: 0.9 }],
    bankStrength: 0.54,
    hills: [{ start: 136 * DEG, end: 164 * DEG, height: 0.72 }],
    ramps: withExitAndLaunch([
      { start: 18 * DEG, lip: 30 * DEG, height: 1.62, launchVy: 12.6 },
      { start: 84 * DEG, lip: 98 * DEG, height: 1.72, launchVy: 13.0 },
      { start: 162 * DEG, lip: 176 * DEG, height: 1.65, launchVy: 12.6 },
      { start: 182 * DEG, lip: 194 * DEG, height: 1.35, launchVy: 11.4 },
    ], 2.1, 13.4),
    bridge: { start: 46 * DEG, end: 76 * DEG, arch: 1.65, style: 'plasma' },
    pond: null,
    splashZone: { start: 114 * DEG, end: 132 * DEG, type: 'lunar' },
    props: { angles: [142 * DEG, 150 * DEG, 158 * DEG], type: 'plasmaOrb' },
    setPiece: { type: 'supersonicGates', angles: [60 * DEG, 148 * DEG] },
    cave: { start: 230 * DEG, end: 286 * DEG, style: 'storm', lavaGlow: true, icicles: false, lightning: true },
    stars: [
      { deg: 36, h: 3.4 }, { deg: 44, h: 4.2 }, { deg: 61, h: 2.7 },
      { deg: 104, h: 3.7 }, { deg: 112, h: 4.5 }, { deg: 182, h: 3.5 },
      { deg: 212, h: 2.9 }, { deg: 252, h: 1.15 }, { deg: 266, h: 1.15 },
      { deg: 309, h: 3.8 }, { deg: 318, h: 4.6 },
    ],
    rings: [
      { deg: 40, h: 3.9, color: 0xff9e2c },
      { deg: 61, h: 2.8, color: 0x38bdf8 },
      { deg: 108, h: 4.2, color: 0xff9e2c },
      { deg: 184, h: 3.6, color: 0x38bdf8 },
      { deg: 214, h: 3.0, color: 0xff9e2c },
      { deg: 318, h: 4.4, color: 0xff9e2c },
    ],
  },
];

// Deterministic v4 skill-jump calibration:
// Calibrates each ramp's exact perfect launchVy and places stars/boost rings along
// each world's true ballistic perfect-jump arc (grounded riding, zero passive vacuum!).
(function calibrateSkillCourses() {
  for (let i = 0; i < COURSES.length; i++) {
    const c = COURSES[i];
    const b = BIOMES[i] || BIOMES[0];
    const G = BASE_GRAVITY * (b.gravityMult || 1.0);
    const lowGBonus = Math.max(0, (1.0 - (b.gravityMult || 1.0)) * 1.45);
    const omegaDeg = ((BASE_LINEAR_SPEED * (b.speedMult || 1.0)) / PLANET_R) * (180 / Math.PI);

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

      const isPreCave = !!r.isPreCave || (!r.isCaveExit && (r.lip / DEG) >= 200 && (r.lip / DEG) < 230);
      const deltaH = isPreCave
        ? 1.48 + lowGBonus * 0.48
        : (r.isCaveExit ? 1.82 : 1.72) + lowGBonus * 0.88;

      r.perfectDeltaH = deltaH;
      r.launchVy = Math.sqrt(2 * G * deltaH);

      const tPeak = r.launchVy / G;
      const lipDeg = r.lip / DEG;
      const h0 = 0.04 + r.height;

      // 3-star perfect-jump arc along exact ballistic parabola
      const fracs = isPreCave ? [0.58, 0.88, 1.15] : [0.64, 1.00, 1.36];
      for (const f of fracs) {
        const t = tPeak * f;
        const deg = lipDeg + omegaDeg * t;
        let h = h0 + r.launchVy * t - 0.5 * G * t * t;
        // Keep pre-cave arc stars safely inside the cave approach funnel so a perfect jump scoops all 3!
        if (isPreCave && deg >= 220) {
          const caveStartDeg = c.cave.start / DEG;
          const ft = Math.max(0, Math.min(1, (deg - (caveStartDeg - 10)) / 7.5));
          const funnelCap = 14.0 + (2.18 - 14.0) * (ft * ft * (3 - 2 * ft));
          h = Math.min(h, Math.max(2.12, funnelCap - 0.06));
        }
        skillStars.push({
          deg: Math.round(deg * 10) / 10,
          h: Math.round(h * 100) / 100,
          isJumpStar: true,
        });
      }

      // Boost ring cleanly framing the apex of each non-pre-cave jump ramp
      if (!isPreCave) {
        const apexDeg = lipDeg + omegaDeg * tPeak;
        const apexH = h0 + deltaH;
        skillRings.push({
          deg: Math.round(apexDeg * 10) / 10,
          h: Math.round(apexH * 100) / 100,
          color: ringColors[ringIdx % ringColors.length],
        });
        ringIdx++;
      }
    }

    // Add 1 fun mid-air ground-hop star over the bridge (unreachable without jumping!)
    if (c.bridge) {
      const midDeg = ((c.bridge.start + c.bridge.end) * 0.5) / DEG;
      const bridgeH = 0.08 + c.bridge.arch;
      skillStars.push({
        deg: Math.round(midDeg * 10) / 10,
        h: Math.round((bridgeH + 1.46) * 100) / 100,
        isHopStar: true,
      });
    }

    c.stars = skillStars;
    c.rings = skillRings;
  }
})();
