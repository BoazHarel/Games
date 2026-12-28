/**
 * Chomp Cosmos v15 — Interactive Title Screen Diorama ("Tap-to-Boop!")
 *
 * Pure DOM-free simulation module shared between Node unit tests and browser rendering.
 * Keeps the live floating creatures, monster trucks, planets, countries, and UFOs drifting
 * around the title screen interactive on touch and mouse:
 *   - Tapping/clicking any actor triggers a hilarious 360° silly spin + bounce
 *   - Puffs colorful bubbles, stars, and hearts + expanding sparkle shockwave
 *   - Emits a cute cartoon boop / truck honk / UFO beep SFX event (mute respected)
 *   - Never interferes with title UI buttons!
 */

export const TITLE_DIORAMA_CAST = [
  // Upper Cosmos & Sky: Ringed Planet, Shining UFO, Donut, Cosmic Dragon & Cute Black Hole!
  { id: 'title_planet',       kind: 'planet',    key: 'planet',              baseXFrac: 0.11, yFrac: 0.17, speed: 18,  dir: 1,  size: 80,  bobFreq: 1.1, bobAmp: 14, phase: 0.0, flip: 1,  sfxKind: 'cosmic_boing' },
  { id: 'title_ufo',          kind: 'sprite',    key: 'ufo',                 baseXFrac: 0.21, yFrac: 0.27, speed: 24,  dir: 1,  size: 92,  bobFreq: 1.9, bobAmp: 12, phase: 1.4, flip: 1,  sfxKind: 'ufo_beep' },
  { id: 'title_donut',        kind: 'sprite',    key: 'donut',               baseXFrac: 0.26, yFrac: 0.12, speed: 20,  dir: 1,  size: 70,  bobFreq: 2.1, bobAmp: 10, phase: 3.0, flip: 1,  sfxKind: 'silly_boop' },
  { id: 'title_dragon',       kind: 'sprite',    key: 'boss_cosmos_dragon',  baseXFrac: 0.86, yFrac: 0.15, speed: 22,  dir: -1, size: 108, bobFreq: 1.3, bobAmp: 12, phase: 0.7, flip: -1, sfxKind: 'cosmic_boing' },
  { id: 'title_blackhole',    kind: 'blackhole', key: 'blackhole',           baseXFrac: 0.89, yFrac: 0.31, speed: 12,  dir: 1,  size: 58,  bobFreq: 1.5, bobAmp: 12, phase: 1.0, flip: 1,  sfxKind: 'cosmic_boing' },

  // Mid-Left & Mid-Right Fun Realms: World Countries, Firetruck-Garbage-Truck, Race Kart, Robot Vac, Zamboni!
  { id: 'title_italy',        kind: 'sprite',    key: 'italy_boot',          baseXFrac: 0.08, yFrac: 0.38, speed: 22,  dir: 1,  size: 96,  bobFreq: 1.4, bobAmp: 14, phase: 2.0, flip: 1,  sfxKind: 'silly_boop' },
  { id: 'title_brazil',       kind: 'sprite',    key: 'brazil_map',          baseXFrac: 0.91, yFrac: 0.45, speed: 20,  dir: -1, size: 96,  bobFreq: 1.2, bobAmp: 14, phase: 0.5, flip: 1,  sfxKind: 'silly_boop' },
  { id: 'title_truck',        kind: 'sprite',    key: 'fire_garbage_mashup', baseXFrac: 0.11, yFrac: 0.56, speed: 46,  dir: 1,  size: 122, bobFreq: 2.2, bobAmp: 10, phase: 0.0, flip: 1,  roadSpark: true, sfxKind: 'truck_honk' },
  { id: 'title_kart',         kind: 'sprite',    key: 'race_kart',           baseXFrac: 0.88, yFrac: 0.64, speed: 52,  dir: 1,  size: 98,  bobFreq: 2.6, bobAmp: 10, phase: 1.2, flip: 1,  roadSpark: true, sfxKind: 'truck_honk' },
  { id: 'title_vac',          kind: 'sprite',    key: 'robo_vac',            baseXFrac: 0.12, yFrac: 0.72, speed: 28,  dir: -1, size: 86,  bobFreq: 2.1, bobAmp: 10, phase: 1.0, flip: -1, sfxKind: 'silly_boop' },
  { id: 'title_zamboni',      kind: 'sprite',    key: 'zamboni',             baseXFrac: 0.86, yFrac: 0.86, speed: 34,  dir: -1, size: 102, bobFreq: 1.8, bobAmp: 8,  phase: 0.2, flip: -1, sfxKind: 'truck_honk' },

  // Lower Coral Reef Ocean: Clownfish, Baby Dolphin, Pufferfish, Sea Turtle!
  { id: 'title_fish',         kind: 'sprite',    key: 'reef_fish',           baseXFrac: 0.25, yFrac: 0.88, speed: 40,  dir: 1,  size: 96,  bobFreq: 2.5, bobAmp: 10, phase: 0.0, flip: 1,  sfxKind: 'bubble_boop' },
  { id: 'title_dolphin',      kind: 'sprite',    key: 'helper_dolphin',      baseXFrac: 0.64, yFrac: 0.89, speed: 44,  dir: -1, size: 104, bobFreq: 2.3, bobAmp: 10, phase: 0.8, flip: -1, sfxKind: 'bubble_boop' },
  { id: 'title_puffer',       kind: 'sprite',    key: 'puffer_hero',         baseXFrac: 0.06, yFrac: 0.89, speed: 28,  dir: 1,  size: 84,  bobFreq: 2.0, bobAmp: 10, phase: 2.0, flip: 1,  sfxKind: 'bubble_boop' },
  { id: 'title_turtle',       kind: 'sprite',    key: 'turtle_hero',         baseXFrac: 0.94, yFrac: 0.77, speed: 30,  dir: -1, size: 96,  bobFreq: 1.9, bobAmp: 10, phase: 1.0, flip: -1, sfxKind: 'bubble_boop' },
];

export const TITLE_BOOP_DURATION = 1.05;
const MAX_TITLE_PARTICLES = 96;
const BOOP_COLORS = ['#fde047', '#38f8ff', '#ff52d9', '#7bf1a8', '#ff9e3d', '#ffffff'];

export function createTitleDioramaState(width = 1340, height = 800) {
  const diorama = {
    width,
    height,
    boopCount: 0,
    lastBoopedId: null,
    actors: TITLE_DIORAMA_CAST.map((def, idx) => ({
      ...def,
      index: idx,
      x: width * def.baseXFrac,
      y: height * def.yFrac,
      drawSize: def.size,
      boopTimer: 0,
      boopDuration: TITLE_BOOP_DURATION,
      boopDir: 1,
      boopCount: 0,
    })),
    particles: [],
    shockwaves: [],
  };
  return diorama;
}

export function syncTitleDioramaLayout(state, width, height) {
  if (!state.titleDiorama) {
    state.titleDiorama = createTitleDioramaState(width, height);
  }
  const d = state.titleDiorama;
  const w = Math.max(320, width || d.width || 1340);
  const h = Math.max(240, height || d.height || 800);
  d.width = w;
  d.height = h;
  const sc = h <= 460 ? 0.62 : 1.0;
  const t = state.time || 0;

  for (let i = 0; i < d.actors.length; i++) {
    const a = d.actors[i];
    const pad = a.size >= 100 ? 110 : 90;
    const span = w + pad * 2;
    const rawX = w * a.baseXFrac + t * a.speed * a.dir;
    a.x = ((rawX % span) + span) % span - pad;
    a.y = h * a.yFrac + Math.sin(t * a.bobFreq + a.phase) * a.bobAmp;
    a.drawSize = a.size * sc;
  }
  return d;
}

export function stepTitleDiorama(state, dt, width, height) {
  const d = syncTitleDioramaLayout(state, width, height);

  for (let i = 0; i < d.actors.length; i++) {
    const a = d.actors[i];
    if (a.boopTimer > 0) {
      a.boopTimer = Math.max(0, a.boopTimer - dt);
    }
  }

  for (let i = d.particles.length - 1; i >= 0; i--) {
    const p = d.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      d.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.gravity * dt;
    p.vx *= Math.pow(0.88, dt * 6);
    p.alpha = Math.max(0, Math.min(1, p.life / Math.max(0.1, p.maxLife)));
  }

  for (let i = d.shockwaves.length - 1; i >= 0; i--) {
    const sw = d.shockwaves[i];
    sw.life -= dt;
    if (sw.life <= 0) {
      d.shockwaves.splice(i, 1);
      continue;
    }
    sw.r += (sw.maxR - sw.r) * Math.min(1, dt * 7.2);
  }
  return d;
}

/**
 * Tap/click any drifting creature, truck, planet, or UFO on the live title screen!
 */
export function boopTitleDioramaAt(state, screenX, screenY, width, height) {
  const d = syncTitleDioramaLayout(state, width ?? state.viewportWidth, height ?? state.viewportHeight);
  let best = null;
  let bestDist = Infinity;

  for (let i = 0; i < d.actors.length; i++) {
    const a = d.actors[i];
    const hitR = Math.max(54, a.drawSize * 0.68);
    const dist = Math.hypot(screenX - a.x, screenY - a.y);
    if (dist <= hitR && dist < bestDist) {
      bestDist = dist;
      best = a;
    }
  }

  if (!best) return { booped: false };

  best.boopTimer = TITLE_BOOP_DURATION;
  best.boopDuration = TITLE_BOOP_DURATION;
  best.boopCount = (best.boopCount || 0) + 1;
  best.boopDir = best.boopCount % 2 === 1 ? 1 : -1;

  d.boopCount = (d.boopCount || 0) + 1;
  d.lastBoopedId = best.id;

  // Expanding festive boop shockwave ring
  d.shockwaves.push({
    x: best.x,
    y: best.y,
    r: best.drawSize * 0.25,
    maxR: Math.max(90, best.drawSize * 1.45),
    color: BOOP_COLORS[d.boopCount % BOOP_COLORS.length],
    life: 0.62,
    maxLife: 0.62,
  });

  // Puff joyful bubbles, stars, AND hearts!
  const rng = state.rng || Math.random;
  const burstKinds = ['bubble', 'star', 'heart'];
  for (let k = 0; k < 18; k++) {
    if (d.particles.length >= MAX_TITLE_PARTICLES) d.particles.shift();
    const ang = (k / 18) * Math.PI * 2 + (rng() - 0.5) * 0.35;
    const spd = 85 + rng() * 175;
    const kind = burstKinds[k % burstKinds.length];
    const maxLife = 0.85 + rng() * 0.45;
    d.particles.push({
      x: best.x + Math.cos(ang) * (best.drawSize * 0.18),
      y: best.y + Math.sin(ang) * (best.drawSize * 0.18),
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 45,
      gravity: kind === 'bubble' ? -85 : kind === 'heart' ? -45 : 75,
      r: kind === 'bubble' ? (6.5 + rng() * 7) : kind === 'heart' ? (6.5 + rng() * 4.5) : (6 + rng() * 5.5),
      color: kind === 'heart'
        ? (k % 2 === 0 ? '#ff52d9' : '#ff4d6d')
        : kind === 'bubble'
          ? (k % 2 === 0 ? '#38f8ff' : '#e0f9ff')
          : BOOP_COLORS[k % BOOP_COLORS.length],
      kind,
      life: maxLife,
      maxLife,
      alpha: 1,
    });
  }

  if (Array.isArray(state.tickEvents)) {
    state.tickEvents.push({
      type: 'title_boop',
      actorId: best.id,
      key: best.key || best.kind,
      sfxKind: best.sfxKind,
      x: best.x,
      y: best.y,
    });
  }

  return {
    booped: true,
    actorId: best.id,
    key: best.key || best.kind,
    sfxKind: best.sfxKind,
    x: best.x,
    y: best.y,
    boopCount: d.boopCount,
  };
}
