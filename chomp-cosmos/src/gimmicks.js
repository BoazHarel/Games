/**
 * Chomp Cosmos v5 — Interactive Realm Gimmicks & World Toys (DOM-free Simulation)
 *
 * Every one of the 10 realms features a joyful, unmistakable, interactive world toy
 * that reacts with physics, particles, shockwaves, sound, and bonus treats —
 * designed so a 3-year-old discovers them instantly and never gets stuck or blocked!
 */

import { STAGES } from './stages.js';

export const REALM_GIMMICK_INFO = {
  micro:      { kind: 'dew_trampoline',   count: 4, sound: 'gimmick_boing' },
  reef:       { kind: 'reef_current',     count: 4, sound: 'gimmick_current' },
  livingroom: { kind: 'bouncy_cushion',   count: 4, sound: 'gimmick_boing' },
  ice:        { kind: 'ice_glide',        count: 3, sound: 'gimmick_glide', extraKind: 'rink_bumper', extraCount: 4 },
  wheels:     { kind: 'speed_strip',      count: 4, sound: 'gimmick_boost', extraKind: 'jump_ramp', extraCount: 4 },
  kitchen:    { kind: 'lazy_susan',       count: 3, sound: 'gimmick_sizzle' },
  world:      { kind: 'ocean_current',    count: 4, sound: 'gimmick_current' },
  sky:        { kind: 'cloud_trampoline', count: 4, sound: 'gimmick_boing' },
  cosmos:     { kind: 'warp_ring',        count: 4, sound: 'gimmick_boost' },
  multiverse: { kind: 'gravity_well',     count: 3, sound: 'gimmick_swirl' },
};

const CUSHION_PALETTES = [
  ['#ff6b9d', '#ff9ebb', '#ffe66d'],
  ['#38bdf8', '#7dd3fc', '#fef08a'],
  ['#a78bfa', '#d8b4fe', '#fde047'],
  ['#34d399', '#6ee7b7', '#fff3b0'],
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Populate interactive world toys cleanly for the active realm.
 * Always places one toy comfortably near the player's starting view (never on top of them)
 * and keeps all toys clear of the top HUD safe strip.
 */
export function populateRealmGimmicks(state) {
  const stage = STAGES[state.stageIndex] || STAGES[0];
  const realmId = stage.realmId || stage.biome || 'reef';
  const cfg = REALM_GIMMICK_INFO[realmId] || REALM_GIMMICK_INFO.reef;
  const W = state.worldW;
  const H = state.worldH;
  const isCompact = state.viewportHeight <= 460;
  const topSafe = isCompact ? Math.max(225, H * 0.4) : Math.max(185, H * 0.22);
  const botSafe = H - Math.max(120, H * 0.14);
  const skyMaxY = stage.biome === 'sky' && stage.hasWaterSurface
    ? Math.max(topSafe + 80, H * stage.surfaceYRatio - 70)
    : botSafe;

  const gimmicks = [];
  const cx = clamp(state.player.x, W * 0.28, W * 0.72);
  const cy = clamp(state.player.y, topSafe + 60, skyMaxY - 50);

  if (realmId === 'wheels') {
    // Align flat glowing road-paint chevron strips & colorful striped Mega-Jump Ramps
    // strictly inside the straight asphalt approach lanes to the roundabout (always centered on roundabout)!
    const rx = W * 0.5;
    const ry = H * 0.5;
    const roadYOff = isCompact ? 42 : 58;
    const horizDist = isCompact ? 370 : 540;
    const wheelStrips = [
      { x: clamp(rx - horizDist, 140, W - 140), y: clamp(ry + roadYOff, topSafe, botSafe), dir: 0 },
      { x: clamp(rx + horizDist, 140, W - 140), y: clamp(ry - roadYOff, topSafe, botSafe), dir: Math.PI },
      { x: clamp(rx - horizDist, 140, W - 140), y: clamp(ry - roadYOff, topSafe, botSafe), dir: Math.PI },
      { x: clamp(rx + horizDist, 140, W - 140), y: clamp(ry + roadYOff, topSafe, botSafe), dir: 0 },
    ];
    for (let i = 0; i < wheelStrips.length; i++) {
      gimmicks.push(createGimmickObject(state, 'speed_strip', wheelStrips[i].x, wheelStrips[i].y, i, wheelStrips[i].dir));
    }

    // 4 Colorful Striped Mega-Jump Ramps right on the straightaway approaches to the roundabout!
    const rampHoriz = isCompact ? 255 : 370;
    const rampVert = isCompact ? 165 : 275;
    const wheelRamps = [
      { x: clamp(rx - rampHoriz, 130, W - 130), y: clamp(ry + roadYOff, topSafe, botSafe), dir: 0 },
      { x: clamp(rx + rampHoriz, 130, W - 130), y: clamp(ry - roadYOff, topSafe, botSafe), dir: Math.PI },
      { x: clamp(rx - roadYOff, 130, W - 130),  y: clamp(ry - rampVert, topSafe, botSafe), dir: Math.PI * 0.5 },
      { x: clamp(rx + roadYOff, 130, W - 130),  y: clamp(ry + rampVert, topSafe, botSafe), dir: -Math.PI * 0.5 },
    ];
    for (let i = 0; i < wheelRamps.length; i++) {
      gimmicks.push(createGimmickObject(state, 'jump_ramp', wheelRamps[i].x, wheelRamps[i].y, i, wheelRamps[i].dir));
    }

    // Interactive Bubbly Rainbow Car-Wash Arch nestled cleanly in the lush top-left grass lawn beside the roundabout!
    // 100% clear of the main driving lanes, sidewalks, roundabout circle, and all 4 jump ramps!
    const washX = isCompact
      ? clamp(rx - 238, 118, W - 118)
      : clamp(rx - 365, 150, W - 150);
    const washY = isCompact
      ? clamp(ry - 180, 108, botSafe)
      : clamp(ry - 285, Math.max(195, H * 0.21), botSafe);
    gimmicks.push(createGimmickObject(state, 'car_wash', washX, washY, 0, 0));

    state.gimmicks = gimmicks;
    return gimmicks;
  }

  // Hand-crafted spacious layout offsets relative to arena center so players
  // immediately spot toys on screen without visual crowding!
  const offsets = [
    { dx: 315, dy: 45, dir: 0 },
    { dx: -330, dy: -65, dir: Math.PI },
    { dx: 145, dy: 240, dir: -Math.PI * 0.35 },
    { dx: -175, dy: -225, dir: Math.PI * 0.25 },
  ];

  for (let i = 0; i < cfg.count; i++) {
    const off = offsets[i % offsets.length];
    const gx = clamp(cx + off.dx * (isCompact ? 0.78 : 1.0), 150, W - 150);
    const gy = clamp(cy + off.dy * (isCompact ? 0.65 : 1.0), topSafe, skyMaxY);

    const g = createGimmickObject(state, cfg.kind, gx, gy, i, off.dir);
    gimmicks.push(g);
  }

  // Ice Rink also gets 4 bouncy hockey rink dasher-board bumpers framing the rink!
  if (cfg.extraKind === 'rink_bumper') {
    const padX = Math.min(260, W * 0.14);
    const padY = Math.min(180, H * 0.18);
    const corners = [
      { x: clamp(cx - 410, padX, W - padX), y: clamp(cy - 185, topSafe, botSafe), angle: Math.PI * 0.25 },
      { x: clamp(cx + 410, padX, W - padX), y: clamp(cy - 185, topSafe, botSafe), angle: Math.PI * 0.75 },
      { x: clamp(cx - 410, padX, W - padX), y: clamp(cy + 195, topSafe, botSafe), angle: -Math.PI * 0.25 },
      { x: clamp(cx + 410, padX, W - padX), y: clamp(cy + 195, topSafe, botSafe), angle: -Math.PI * 0.75 },
    ];
    for (let i = 0; i < corners.length; i++) {
      gimmicks.push(createGimmickObject(state, 'rink_bumper', corners[i].x, corners[i].y, i, corners[i].angle));
    }
  }

  state.gimmicks = gimmicks;
  return gimmicks;
}

function createGimmickObject(state, kind, x, y, index, dirAngle = 0) {
  const base = {
    id: state.nextEntityId++,
    kind,
    x,
    y,
    angle: dirAngle,
    radius: 44,
    length: 120,
    width: 48,
    phase: index * 1.45,
    cooldown: 0,
    triggerAnim: 0, // 0..1 flash/squash recoil when triggered
    palette: CUSHION_PALETTES[index % CUSHION_PALETTES.length],
    spinDir: index % 2 === 0 ? 1 : -1,
    pearlTimer: 0,
  };

  switch (kind) {
    case 'speed_strip':
      // Lane-sized flat road-marking chevron strip (clearly smaller than a truck!)
      base.angle = dirAngle;
      base.length = 88;
      base.width = 34;
      base.radius = 44;
      break;
    case 'jump_ramp':
      // Colorful striped stunt Mega-Jump Ramp sized cleanly inside one driving lane!
      base.angle = dirAngle;
      base.length = 94;
      base.width = 44;
      base.radius = 48;
      break;
    case 'car_wash':
      // Interactive Bubbly Rainbow Car-Wash Arch tucked neatly beside the roundabout!
      base.angle = 0;
      base.length = 122;
      base.width = 68;
      base.radius = 56;
      base.washSpin = 0;
      break;
    case 'reef_current':
      base.angle = -Math.PI * 0.5 + (index % 2 === 0 ? 0.18 : -0.18);
      base.length = 168;
      base.width = 54;
      base.radius = 58;
      break;
    case 'ocean_current':
      base.angle = index === 0 ? -0.2 : index === 1 ? Math.PI - 0.18 : index === 2 ? 0.25 : Math.PI + 0.22;
      base.length = 165;
      base.width = 52;
      base.radius = 58;
      break;
    case 'bouncy_cushion':
      base.angle = (index % 2 === 0 ? 0.1 : -0.1);
      base.radius = 40;
      break;
    case 'dew_trampoline':
      base.radius = 38;
      break;
    case 'cloud_trampoline':
      base.radius = 46;
      break;
    case 'ice_glide':
      // Aligned cleanly horizontally with the hockey rink surface!
      base.angle = index % 2 === 0 ? 0 : Math.PI;
      base.length = 132;
      base.width = 52;
      base.radius = 56;
      break;
    case 'rink_bumper':
      base.radius = 34;
      base.length = 80;
      base.width = 22;
      break;
    case 'lazy_susan':
      base.radius = 56;
      break;
    case 'warp_ring':
      base.angle = index === 0 ? -0.22 : index === 1 ? Math.PI + 0.2 : 0.35;
      base.radius = 42;
      break;
    case 'gravity_well':
      base.radius = 66;
      break;
    default:
      break;
  }
  return base;
}

/**
 * Step all active interactive realm gimmicks, applying playful physics,
 * particles, shockwaves, bonus pearls/treats, and audio events.
 */
export function stepGimmicks(state, dt, helpers) {
  const {
    getActivePlayers,
    getPlayerVisualRadius,
    isEntityEdible,
    spawnShockwave,
    emitParticles,
    spawnSpecial,
    spawnCreature,
    addPopup,
  } = helpers;

  if (!state.gimmicks || state.gimmicks.length === 0) return;
  const players = getActivePlayers ? getActivePlayers(state) : [state.player];
  const pVisR = getPlayerVisualRadius(state);
  const stage = STAGES[state.stageIndex] || STAGES[0];
  const realmId = stage.realmId || stage.biome || 'reef';

  for (const p of players) {
    if (p.gimmickBoostTimer > 0) {
      p.gimmickBoostTimer = Math.max(0, p.gimmickBoostTimer - dt);
    }
    if (p.iceGlideTimer > 0) {
      p.iceGlideTimer = Math.max(0, p.iceGlideTimer - dt);
    }
  }

  for (const g of state.gimmicks) {
    g.phase += dt * 3.8;
    if (g.cooldown > 0) g.cooldown = Math.max(0, g.cooldown - dt);
    if (g.triggerAnim > 0) g.triggerAnim = Math.max(0, g.triggerAnim - dt * 2.4);
    if (g.pearlTimer > 0) g.pearlTimer = Math.max(0, g.pearlTimer - dt);
    if (g.washSpin > 0) g.washSpin = Math.max(0, g.washSpin - dt * 1.4);

    // 0b. Wheels Bubbly Rainbow Car-Wash Arch!
    // Driving through sprays sparkling soap bubbles, plays a squeaky-clean splash/chime SFX,
    // and coats the vehicle in a temporary sparkling rainbow shine (small bonus score, ZERO stage-growth shortcut!).
    if (g.kind === 'car_wash') {
      const halfL = g.length * 0.5 + pVisR * 0.55;
      const halfW = g.width * 0.5 + pVisR * 0.55;
      for (const player of players) {
        if ((player.carWashCooldown || 0) > 0) continue;
        const dx = player.x - g.x;
        const dy = player.y - g.y;
        if (Math.abs(dx) > halfL || Math.abs(dy) > halfW) continue;

        const shineDur = 6.5;
        player.carWashShineTimer = shineDur;
        player.carWashShineDuration = shineDur;
        player.carWashCooldown = 1.15;
        player.joyTimer = Math.max(player.joyTimer || 0, 1.25);
        player.gulpTimer = Math.max(player.gulpTimer || 0, 0.28);

        g.triggerAnim = 1.0;
        g.washSpin = 1.8;
        g.cooldown = 0.25;
        state.carWashCount = (state.carWashCount || 0) + 1;
        state.score += 65;
        state.camera.shake = Math.max(state.camera.shake, 4.5);

        spawnShockwave(state, g.x, g.y, 138, '#38f8ff', 5.5);
        spawnShockwave(state, g.x, g.y, 102, '#fde047', 4.5);

        // Spray sparkling iridescent soap bubbles & shine sparkles fanning out both ends of the arch!
        emitParticles(state, g.x - 42, g.y, 13, ['#ffffff', '#bae6fd', '#38f8ff', '#f9a8d4', '#fde047', '#a7f3d0'], {
          kind: 'bubble',
          angle: Math.PI,
          spread: 1.45,
          minSpeed: 85,
          maxSpeed: 245,
          minR: 5,
          maxR: 12,
          life: 1.05,
        });
        emitParticles(state, g.x + 42, g.y, 13, ['#ffffff', '#bae6fd', '#38f8ff', '#f9a8d4', '#fde047', '#a7f3d0'], {
          kind: 'bubble',
          angle: 0,
          spread: 1.45,
          minSpeed: 85,
          maxSpeed: 245,
          minR: 5,
          maxR: 12,
          life: 1.05,
        });
        emitParticles(state, player.x, player.y, 14, ['#ff595e', '#fde047', '#4ade80', '#38f8ff', '#ff52d9', '#ffffff'], {
          kind: 'star',
          ringRadius: 24,
          minSpeed: 95,
          maxSpeed: 240,
          minR: 5,
          maxR: 10,
          life: 0.85,
        });

        addPopup(state, g.x, g.y - 54, '🫧✨', '#38f8ff', 1.4);
        state.tickEvents.push({
          type: 'car_wash_splash',
          kind: 'car_wash',
          realmId,
          playerNum: player.playerNum || 1,
          x: g.x,
          y: g.y,
        });
      }
      continue;
    }

    // 0. Wheels Colorful Striped Mega-Jump Ramp!
    // Launches either brother's bike/car/truck into a big cartoon wheelie-jump with
    // drop-shadow, rainbow tire sparks, funny rev-whoosh SFX, and bonus airborne stars
    // (pure joyful score/spectacle — NEVER shortens Boaz's longer stage pacing!).
    if (g.kind === 'jump_ramp') {
      const cosA = Math.cos(-g.angle);
      const sinA = Math.sin(-g.angle);
      const halfL = g.length * 0.5 + pVisR * 0.45;
      const halfW = g.width * 0.5 + pVisR * 0.45;
      const dirX = Math.cos(g.angle);
      const dirY = Math.sin(g.angle);

      for (const player of players) {
        if ((player.jumpTimer || 0) > 0) continue;
        const dx = player.x - g.x;
        const dy = player.y - g.y;
        const lx = dx * cosA - dy * sinA;
        const ly = dx * sinA + dy * cosA;
        if (Math.abs(lx) > halfL || Math.abs(ly) > halfW) continue;

        const jumpDur = 0.96;
        const launchSpd = Math.max(520, Math.hypot(player.vx, player.vy) * 1.16);
        player.vx = dirX * launchSpd;
        player.vy = dirY * launchSpd;
        player.angle = g.angle;
        if (Math.abs(dirX) > 0.2) player.facing = dirX >= 0 ? 1 : -1;
        player.jumpTimer = jumpDur;
        player.jumpDuration = jumpDur;
        player.jumpHeight = 0.08;
        player.jumpDirX = dirX;
        player.jumpDirY = dirY;
        player.jumpCount = (player.jumpCount || 0) + 1;
        player.gimmickBoostTimer = Math.max(player.gimmickBoostTimer || 0, jumpDur);
        player.joyTimer = Math.max(player.joyTimer || 0, 1.0);
        player.gulpTimer = 0.34;

        g.triggerAnim = 1.0;
        g.cooldown = 0.28;
        state.jumpRampCount = (state.jumpRampCount || 0) + 1;
        state.score += 75;
        state.camera.shake = Math.max(state.camera.shake, 8.5);

        spawnShockwave(state, g.x + dirX * (g.length * 0.35), g.y + dirY * (g.length * 0.35), 148, '#fde047', 6);
        spawnShockwave(state, g.x + dirX * (g.length * 0.35), g.y + dirY * (g.length * 0.35), 104, '#ff52d9', 4.5);

        // Rainbow tire-spark spray bursting off the launch lip!
        emitParticles(state, player.x - dirX * 18, player.y - dirY * 18, 22, ['#ff595e', '#ffca3a', '#4ade80', '#38f8ff', '#c084fc', '#ff52d9'], {
          kind: 'star',
          angle: g.angle + Math.PI,
          spread: 1.05,
          minSpeed: 120,
          maxSpeed: 330,
          minR: 5,
          maxR: 10.5,
          life: 0.72,
        });

        // Spawn 3 gleaming bonus airborne stars arcing along the flight path ahead of the ramp!
        if (g.pearlTimer <= 0 && state.specials.length < 24) {
          g.pearlTimer = 1.25;
          for (let k = 1; k <= 3; k++) {
            const distAhead = 110 + k * 82;
            const sx = clamp(g.x + dirX * distAhead, 76, state.worldW - 76);
            const sy = clamp(g.y + dirY * distAhead, 96, state.worldH - 76);
            const star = spawnSpecial(state, 'airborne_star', sx, sy);
            if (star) {
              star.vx = 0;
              star.vy = 0;
              star.arcIndex = k; // 1, 2 (peak), 3
              star.airHeight = k === 2 ? 1.0 : 0.65;
            }
          }
        }

        addPopup(state, g.x, g.y - 42, '⭐🚀', '#fde047', 1.4);
        state.tickEvents.push({
          type: 'gimmick_jump_ramp',
          kind: 'jump_ramp',
          realmId,
          playerNum: player.playerNum || 1,
          x: g.x,
          y: g.y,
        });
      }
      continue;
    }

    // 1. Directional Stream / Strip Toys (Wheels Boost Strip, Reef Updraft, World Compass Current, Ice Glide)
    if (g.kind === 'speed_strip' || g.kind === 'reef_current' || g.kind === 'ocean_current' || g.kind === 'ice_glide') {
      const cosA = Math.cos(-g.angle);
      const sinA = Math.sin(-g.angle);
      const halfL = g.length * 0.5 + pVisR * 0.55;
      const halfW = g.width * 0.5 + pVisR * 0.55;
      const dirX = Math.cos(g.angle);
      const dirY = Math.sin(g.angle);

      // Gentle ambient effect on nearby NPC creatures too!
      for (const e of state.entities) {
        const edx = e.x - g.x;
        const edy = e.y - g.y;
        if (edx * edx + edy * edy < (g.length * 0.65) ** 2) {
          const push = g.kind === 'speed_strip' ? 240 : g.kind === 'reef_current' ? 190 : 175;
          e.vx += dirX * push * dt;
          e.vy += dirY * push * dt;
        }
      }

      for (const player of players) {
        const dx = player.x - g.x;
        const dy = player.y - g.y;
        const lx = dx * cosA - dy * sinA;
        const ly = dx * sinA + dy * cosA;
        const inside = Math.abs(lx) <= halfL && Math.abs(ly) <= halfW;
        if (!inside) continue;
        if (g.kind === 'speed_strip') {
          player.vx += dirX * 920 * dt;
          player.vy += dirY * 920 * dt;
        } else if (g.kind === 'ice_glide') {
          player.iceGlideTimer = Math.max(player.iceGlideTimer || 0, 1.15);
          player.vx += dirX * 520 * dt;
          player.vy += dirY * 520 * dt;
        } else {
          player.vx += dirX * 640 * dt;
          player.vy += dirY * 640 * dt;
        }

        if (g.cooldown <= 0) {
          g.cooldown = 0.58;
          g.triggerAnim = 1.0;
          player.joyTimer = Math.max(player.joyTimer, 0.55);
          player.gimmickBoostTimer = g.kind === 'speed_strip' ? 0.85 : 0.6;
          state.score += g.kind === 'speed_strip' ? 60 : 45;
          state.camera.shake = Math.max(state.camera.shake, g.kind === 'speed_strip' ? 7 : 4.5);

          if (g.kind === 'speed_strip') {
            player.vx = dirX * Math.max(540, Math.hypot(player.vx, player.vy) * 1.15);
            player.vy = dirY * Math.max(540, Math.hypot(player.vx, player.vy) * 1.15);
            spawnShockwave(state, player.x, player.y, 130, '#fde047', 6);
            emitParticles(state, player.x, player.y, 18, ['#fde047', '#fb923c', '#ff595e', '#ffffff'], {
              kind: 'exhaust',
              angle: g.angle + Math.PI,
              spread: 0.9,
              minSpeed: 110,
              maxSpeed: 310,
              minR: 5,
              maxR: 11,
              life: 0.65,
            });
            addPopup(state, g.x, g.y - 34, '⚡', '#fde047', 1.35);
            state.tickEvents.push({ type: 'gimmick_boost', kind: g.kind, realmId });
          } else if (g.kind === 'reef_current') {
            player.vx = dirX * 420;
            player.vy = dirY * 420;
            spawnShockwave(state, g.x, g.y, 125, '#5ef2ff', 5);
            emitParticles(state, player.x, player.y, 16, ['#5ef2ff', '#ffffff', '#7bf1a8', '#ffe66d'], {
              kind: 'bubble',
              angle: g.angle,
              spread: 0.85,
              minSpeed: 90,
              maxSpeed: 260,
              minR: 4,
              maxR: 10,
              life: 0.8,
            });
            // Drop a gleaming bonus golden pearl right along the updraft!
            if (g.pearlTimer <= 0 && state.specials.length < 22) {
              g.pearlTimer = 1.6;
              const px = clamp(g.x + dirX * (g.length * 0.42) + (state.rng() - 0.5) * 40, 80, state.worldW - 80);
              const py = clamp(g.y + dirY * (g.length * 0.42) + (state.rng() - 0.5) * 40, 90, state.worldH - 80);
              spawnSpecial(state, 'bonus_pearl', px, py);
            }
            addPopup(state, g.x, g.y - 36, '🫧', '#5ef2ff', 1.3);
            state.tickEvents.push({ type: 'gimmick_current', kind: g.kind, realmId });
          } else if (g.kind === 'ocean_current') {
            player.vx = dirX * 480;
            player.vy = dirY * 480;
            spawnShockwave(state, player.x, player.y, 135, '#38bdf8', 5);
            emitParticles(state, player.x, player.y, 16, ['#ffffff', '#bae6fd', '#fde047', '#38bdf8'], {
              kind: 'wake',
              angle: g.angle + Math.PI,
              spread: 1.0,
              minSpeed: 80,
              maxSpeed: 240,
              life: 0.72,
            });
            addPopup(state, g.x, g.y - 34, '🧭', '#fde047', 1.3);
            state.tickEvents.push({ type: 'gimmick_current', kind: g.kind, realmId });
          } else if (g.kind === 'ice_glide') {
            player.vx = dirX * 500;
            player.vy = dirY * 500;
            spawnShockwave(state, player.x, player.y, 125, '#e0f2fe', 5);
            emitParticles(state, player.x, player.y, 18, ['#ffffff', '#e0f2fe', '#7dd3fc', '#38bdf8'], {
              kind: 'ice_shaving',
              angle: g.angle + Math.PI,
              spread: 1.2,
              minSpeed: 100,
              maxSpeed: 270,
              life: 0.65,
            });
            addPopup(state, g.x, g.y - 34, '❄️', '#bae6fd', 1.3);
            state.tickEvents.push({ type: 'gimmick_glide', kind: g.kind, realmId });
          }
        }
      }
      continue;
    }

    // 2. Bouncy Toys (Living Room Quilted Cushion, Micro Dew Trampoline, Sky Cloud Trampoline, Ice Rink Bumper)
    if (g.kind === 'bouncy_cushion' || g.kind === 'dew_trampoline' || g.kind === 'cloud_trampoline' || g.kind === 'rink_bumper') {
      const hitDist = pVisR * 0.9 + g.radius * 0.92;
      for (const player of players) {
        const dx = player.x - g.x;
        const dy = player.y - g.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        if (dist < hitDist && g.cooldown <= 0) {
        g.cooldown = 0.52;
        g.triggerAnim = 1.0;
        const nx = dx / dist;
        const ny = dy / dist;
        const bounceSpd = g.kind === 'rink_bumper' ? 540 : g.kind === 'bouncy_cushion' ? 520 : 490;
        player.vx = nx * bounceSpd;
        player.vy = (g.kind === 'cloud_trampoline' ? Math.min(-240, ny * bounceSpd) : ny * bounceSpd);
        player.gimmickBoostTimer = 0.55;
        player.gulpTimer = 0.3;
        player.joyTimer = 0.65;
        state.score += 50;
        state.camera.shake = Math.max(state.camera.shake, 7.5);

        const swCol = g.kind === 'bouncy_cushion' ? g.palette[0] : g.kind === 'rink_bumper' ? '#ef4444' : g.kind === 'cloud_trampoline' ? '#fde047' : '#5ef2ff';
        spawnShockwave(state, g.x, g.y, g.radius * 2.5, swCol, 6);

        if (g.kind === 'bouncy_cushion') {
          emitParticles(state, g.x, g.y, 22, ['#ff595e', '#ffca3a', '#38f8ff', '#ff52d9', '#7bf1a8'], {
            kind: 'confetti',
            minSpeed: 110,
            maxSpeed: 320,
            minR: 5,
            maxR: 10,
            life: 0.9,
          });
          // Pop out 2 bonus living-room snacks!
          for (let k = 0; k < 2; k++) {
            const a = Math.atan2(ny, nx) + (k === 0 ? -0.6 : 0.6);
            const c = spawnCreature(state, {
              forcePrey: true,
              x: clamp(g.x + Math.cos(a) * 85, 70, state.worldW - 70),
              y: clamp(g.y + Math.sin(a) * 85, 90, state.worldH - 70),
            });
            if (c) { c.vx = Math.cos(a) * 140; c.vy = Math.sin(a) * 140; }
          }
          addPopup(state, g.x, g.y - 36, '🎉', '#fde047', 1.35);
        } else if (g.kind === 'rink_bumper') {
          emitParticles(state, g.x, g.y, 16, ['#ffffff', '#e0f2fe', '#fde047', '#ef4444'], {
            kind: 'ice_shaving',
            minSpeed: 100,
            maxSpeed: 290,
            life: 0.65,
          });
          addPopup(state, g.x, g.y - 32, '💥', '#fde047', 1.3);
        } else if (g.kind === 'cloud_trampoline') {
          emitParticles(state, g.x, g.y, 20, ['#ff595e', '#ffca3a', '#38f8ff', '#ffffff', '#f472b6'], {
            kind: 'star',
            minSpeed: 100,
            maxSpeed: 300,
            life: 0.85,
          });
          addPopup(state, g.x, g.y - 38, '🌈', '#fde047', 1.35);
        } else {
          emitParticles(state, g.x, g.y, 16, ['#5ef2ff', '#b7ff70', '#ffffff', '#ffe66d'], {
            kind: 'bubble',
            minSpeed: 90,
            maxSpeed: 260,
            life: 0.75,
          });
          addPopup(state, g.x, g.y - 32, '💧', '#5ef2ff', 1.3);
        }

        state.tickEvents.push({ type: 'gimmick_boing', kind: g.kind, realmId });
        }
      }
      continue;
    }

    // 3. Swirling Vortex Toys (Kitchen Spinning Lazy-Susan & Multiverse Gravitational Swirl Well)
    if (g.kind === 'lazy_susan' || g.kind === 'gravity_well') {
      const pullRange = g.radius * 2.9;
      // Curve nearby edible snacks & stars into juicy swirling spirals!
      for (const e of state.entities) {
        if (!isEntityEdible(state, e)) continue;
        const edx = g.x - e.x;
        const edy = g.y - e.y;
        const ed = Math.hypot(edx, edy) || 1;
        if (ed < pullRange && ed > 26) {
          const strength = (1 - ed / pullRange) * (g.kind === 'gravity_well' ? 290 : 230);
          const nx = edx / ed;
          const ny = edy / ed;
          const spin = g.spinDir;
          e.vx += (nx * strength * 0.65 - ny * strength * 1.15 * spin) * dt * 2.2;
          e.vy += (ny * strength * 0.65 + nx * strength * 1.15 * spin) * dt * 2.2;
          if (g.kind === 'gravity_well') {
            e.vortexPull = Math.max(e.vortexPull || 0, (1 - ed / pullRange) * 0.8);
          }
        }
      }

      for (const player of players) {
        const dx = player.x - g.x;
        const dy = player.y - g.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        if (dist < g.radius + pVisR * 0.6) {
        // Gentle orbital slingshot swirl on player!
        const nx = dx / dist;
        const ny = dy / dist;
        const tangX = -ny * g.spinDir;
        const tangY = nx * g.spinDir;
        player.vx += tangX * 480 * dt;
        player.vy += tangY * 480 * dt;

        if (g.cooldown <= 0) {
          g.cooldown = 0.68;
          g.triggerAnim = 1.0;
          player.gimmickBoostTimer = 0.65;
          player.joyTimer = 0.6;
          state.score += g.kind === 'gravity_well' ? 85 : 55;
          state.camera.shake = Math.max(state.camera.shake, 6);

          if (g.kind === 'lazy_susan') {
            spawnShockwave(state, g.x, g.y, g.radius * 2.1, '#ff52d9', 6);
            emitParticles(state, g.x, g.y, 20, ['#fde047', '#f472b6', '#38f8ff', '#4ade80', '#ffffff'], {
              kind: 'sprinkle',
              minSpeed: 100,
              maxSpeed: 280,
              minR: 5,
              maxR: 10,
              life: 0.85,
            });
            addPopup(state, g.x, g.y - 38, '✨', '#fde047', 1.35);
            state.tickEvents.push({ type: 'gimmick_sizzle', kind: g.kind, realmId });
          } else {
            spawnShockwave(state, g.x, g.y, g.radius * 2.2, '#d946ef', 6);
            emitParticles(state, g.x, g.y, 20, ['#ff9e3d', '#d946ef', '#38f8ff', '#fde047'], {
              kind: 'star',
              minSpeed: 100,
              maxSpeed: 310,
              minR: 5,
              maxR: 11,
              life: 0.85,
            });
            addPopup(state, g.x, g.y - 40, '🌀', '#fde047', 1.35);
            state.tickEvents.push({ type: 'gimmick_swirl', kind: g.kind, realmId });
          }
        }
        }
      }
      continue;
    }

    // 4. Warp-Star Slingshot Rings (Cosmos Star Ocean)
    if (g.kind === 'warp_ring') {
      for (const player of players) {
        const dx = player.x - g.x;
        const dy = player.y - g.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        if (dist < g.radius + pVisR * 0.6 && g.cooldown <= 0) {
        g.cooldown = 0.62;
        g.triggerAnim = 1.0;
        const dirX = Math.cos(g.angle);
        const dirY = Math.sin(g.angle);
        player.vx = dirX * 580;
        player.vy = dirY * 580;
        player.gimmickBoostTimer = 0.85;
        player.joyTimer = 0.65;
        state.score += 75;
        state.camera.shake = Math.max(state.camera.shake, 8);
        spawnShockwave(state, g.x, g.y, 175, '#38f8ff', 7);
        emitParticles(state, g.x, g.y, 22, ['#38f8ff', '#fde047', '#c084fc', '#ffffff'], {
          kind: 'star',
          angle: g.angle + Math.PI,
          spread: 1.0,
          minSpeed: 110,
          maxSpeed: 330,
          life: 0.78,
        });
        addPopup(state, g.x, g.y - 36, '🚀', '#38f8ff', 1.35);
        state.tickEvents.push({ type: 'gimmick_boost', kind: g.kind, realmId });
        }
      }
    }
  }
}
