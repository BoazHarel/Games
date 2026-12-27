/**
 * Chomp Cosmos — Core Simulation Engine (DOM-free)
 *
 * Manages player physics, size-based eating/predator mechanics, 7 evolution stages,
 * smooth camera, spawning, AI behaviors, and 3 icon-driven mini-games/twists:
 *   1. Bubble Pop Frenzy ('bubble_frenzy') — rainbow bubbles full of treats!
 *   2. Rainbow Star Rush ('rainbow_rush') — invincible turbo glow, chomp anything!
 *   3. Gravity Vortex Feast ('vortex_feast') — spiral cosmic feast rings!
 * Plus interactive Treasure Clams / Pinata Asteroids that burst open after 3 boops!
 */

import { STAGES, SPECIES, getStageForSize, getStageProgress } from './stages.js';

export const EAT_RATIO = 0.96;      // Creature is edible if creature.radius <= player.radius * EAT_RATIO
export const DANGER_RATIO = 1.08;   // Creature is dangerous if creature.radius >= player.radius * DANGER_RATIO
export const MAX_ENTITIES = 46;
export const MAX_PARTICLES = 150;
export const MAX_POPUPS = 28;

export function createRng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createInitialState({
  mode = 'adventure', // 'adventure' (kid-friendly for Gal) | 'turbo' (zippy for Daniel)
  viewportWidth = 1340,
  viewportHeight = 800,
  seed = Date.now() & 0xfffffff,
} = {}) {
  const rng = createRng(seed);
  const stage = STAGES[0];
  const worldW = Math.round(viewportWidth * 2.2);
  const worldH = Math.round(viewportHeight * 1.85);

  const state = {
    mode,
    phase: 'title', // 'title' | 'playing' | 'victory' | 'gameover'
    time: 0,
    seed,
    rng,
    viewportWidth,
    viewportHeight,
    worldW,
    worldH,

    stageIndex: 0,
    prevStageIndex: 0,
    stageTransition: 0, // 0..1 visual blend timer when evolving
    evolutionBannerTimer: 0,
    evolutionBannerStage: 0,
    victoryTriggered: false,
    endlessMode: false,

    score: 0,
    eatenCount: 0,
    combo: 0,
    comboTimer: 0,
    bestCombo: 0,

    player: {
      x: worldW * 0.5,
      y: worldH * 0.52,
      vx: 0,
      vy: 0,
      angle: 0,
      facing: 1, // 1 = right, -1 = left
      size: stage.minSize,
      targetSize: stage.minSize,
      visualScale: 1,
      chompTimer: 0,
      mouthOpen: 0,
      hearts: 3,
      maxHearts: 3,
      heartRegenProgress: 0,
      invulnTimer: 0,
      dizzyTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashEnergy: 1,
      swimPhase: 0,
      trail: [],
    },

    camera: {
      x: worldW * 0.5,
      y: worldH * 0.52,
      zoom: stage.cameraZoom,
      shake: 0,
      flash: 0,
      flashColor: '#ffffff',
    },

    input: {
      pointerActive: false,
      pointerScreenX: viewportWidth * 0.5,
      pointerScreenY: viewportHeight * 0.5,
      keyX: 0,
      keyY: 0,
      dashRequested: false,
    },

    // Active twist / mini-game state
    activeEvent: null, // { type: 'bubble_frenzy'|'rainbow_rush'|'vortex_feast', timer, duration, collected }
    eventCooldown: 9,
    nextEventIndex: 0,

    // Entities
    nextEntityId: 1,
    entities: [],
    specials: [], // Power-ups: rainbow_star, pearl_bubble, treasure_clam, vortex_portal, bonus_bubble
    particles: [],
    popups: [],
    ambientBubbles: [],

    // Events emitted this tick for audio/HUD hooks
    tickEvents: [],
  };

  initAmbient(state);
  populateWorld(state, 26);
  return state;
}

function initAmbient(state) {
  state.ambientBubbles = [];
  for (let i = 0; i < 42; i++) {
    state.ambientBubbles.push({
      x: state.rng() * state.worldW,
      y: state.rng() * state.worldH,
      r: 2 + state.rng() * 7,
      speed: 14 + state.rng() * 32,
      wobble: state.rng() * Math.PI * 2,
      alpha: 0.2 + state.rng() * 0.45,
      layer: state.rng(),
    });
  }
}

export function startGame(state, mode = state.mode) {
  const fresh = createInitialState({
    mode,
    viewportWidth: state.viewportWidth,
    viewportHeight: state.viewportHeight,
    seed: (state.seed + 9973) & 0xfffffff,
  });
  fresh.phase = 'playing';
  fresh.player.invulnTimer = 1.6; // Friendly start grace period
  Object.assign(state, fresh);
  state.tickEvents.push({ type: 'start' });
  return state;
}

export function continueEndless(state) {
  state.phase = 'playing';
  state.endlessMode = true;
  state.player.invulnTimer = 1.5;
  state.tickEvents.push({ type: 'endless' });
}

/**
 * Helper to jump directly to a specific evolution stage (great for tests & visual checks).
 */
export function setStageForTesting(state, stageIndex) {
  const clamped = Math.max(0, Math.min(STAGES.length - 1, stageIndex));
  const stage = STAGES[clamped];
  state.prevStageIndex = state.stageIndex;
  state.stageIndex = clamped;
  state.stageTransition = 1;
  state.player.size = stage.minSize + (stage.nextSize - stage.minSize) * 0.22;
  state.player.targetSize = state.player.size;
  state.camera.zoom = stage.cameraZoom;
  state.entities = [];
  state.specials = [];
  populateWorld(state, 28);
  return state;
}

/**
 * Determine effective visual/collision radius in world units.
 * As you evolve, world coordinates smoothly re-normalize around the player's
 * visual band so the player stays comfortably ~26-52px on screen while
 * everything around them reflects the new cosmic scale!
 */
export function getPlayerVisualRadius(state) {
  const stage = STAGES[state.stageIndex];
  const prog = getStageProgress(state.player.size, stage);
  if (stage.isBlackHole) {
    const extra = Math.min(1.5, (state.player.size - stage.minSize) / 180);
    return 46 + extra * 22;
  }
  return 26 + prog * 22;
}

export function isEntityEdible(state, entity) {
  if (state.activeEvent?.type === 'rainbow_rush') return true;
  if (STAGES[state.stageIndex].isBlackHole) return true;
  return entity.size <= state.player.size * EAT_RATIO;
}

export function isEntityDangerous(state, entity) {
  if (state.activeEvent?.type === 'rainbow_rush') return false;
  if (state.activeEvent?.type === 'bubble_frenzy') return false;
  if (STAGES[state.stageIndex].isBlackHole) return false;
  return entity.size >= state.player.size * DANGER_RATIO;
}

function getEntityVisualRadius(state, entitySize) {
  const pVis = getPlayerVisualRadius(state);
  const ratio = entitySize / Math.max(1, state.player.size);
  // Softly compress extreme ratios so huge predators look epic without filling 100% of screen
  const mapped = ratio >= 1
    ? 1 + Math.pow(ratio - 1, 0.78) * 0.95
    : Math.pow(Math.max(0.18, ratio), 0.85);
  return Math.max(10, Math.min(115, pVis * mapped));
}

export function spawnCreature(state, opts = {}) {
  if (state.entities.length >= MAX_ENTITIES) return null;
  const rng = state.rng;
  const stage = STAGES[state.stageIndex];

  // Decide prey vs predator ratio (friendly for kids: ~75-82% edible, ~18-25% predators)
  const canSpawnPredator =
    stage.predatorSpecies.length > 0 &&
    state.activeEvent?.type !== 'bubble_frenzy' &&
    state.activeEvent?.type !== 'vortex_feast';

  const predatorChance = state.mode === 'turbo' ? 0.25 : 0.17;
  const isPredator = opts.forcePredator ?? (canSpawnPredator && !opts.forcePrey && rng() < predatorChance);

  const pool = isPredator ? stage.predatorSpecies : stage.preySpecies;
  const speciesId = opts.speciesId || pool[Math.floor(rng() * pool.length)];
  const spec = SPECIES[speciesId] || SPECIES.diatom;

  // Choose logical size relative to player
  let size;
  if (opts.size != null) {
    size = opts.size;
  } else if (isPredator) {
    // Clearly larger than player, yet outgrowable near top of stage!
    const mult = 1.24 + rng() * 0.42;
    size = Math.min(stage.nextSize * 1.18, state.player.size * mult);
    // Guarantee predator starts strictly above DANGER_RATIO
    if (size < state.player.size * (DANGER_RATIO + 0.12)) {
      size = state.player.size * (DANGER_RATIO + 0.14);
    }
  } else {
    // Deliciously smaller than player
    const mult = 0.36 + rng() * 0.48;
    size = Math.max(stage.minSize * 0.32, state.player.size * mult);
    size = Math.min(size, state.player.size * (EAT_RATIO - 0.08));
  }

  // Pick spawn position away from player (especially predators!)
  let x = opts.x;
  let y = opts.y;
  if (x == null || y == null) {
    const safeDist = isPredator ? 360 : 170;
    for (let tries = 0; tries < 10; tries++) {
      if (opts.edgeSpawn) {
        const fromLeft = rng() < 0.5;
        x = fromLeft ? 40 + rng() * 90 : state.worldW - 40 - rng() * 90;
        y = 70 + rng() * (state.worldH - 140);
      } else {
        x = 80 + rng() * (state.worldW - 160);
        y = 80 + rng() * (state.worldH - 160);
      }
      // Honor surface/sky behaviors in Stage 4
      if (stage.biome === 'surface') {
        const surfY = state.worldH * stage.surfaceYRatio;
        if (spec.behavior === 'surface') {
          y = surfY - 12 + (rng() - 0.5) * 28;
        } else if (spec.behavior === 'sky') {
          y = 70 + rng() * Math.max(80, surfY - 110);
        } else if (spec.behavior !== 'hunter') {
          y = surfY + 60 + rng() * Math.max(100, state.worldH - surfY - 130);
        }
      }
      const dx = x - state.player.x;
      const dy = y - state.player.y;
      if (dx * dx + dy * dy >= safeDist * safeDist) break;
    }
  }

  const dir = x < state.worldW * 0.5 ? 1 : -1;
  const speed = spec.speed * (state.mode === 'turbo' ? 1.14 : 0.94) * (0.85 + rng() * 0.3);

  const entity = {
    id: state.nextEntityId++,
    speciesId: spec.id,
    shape: spec.shape,
    palette: spec.palette,
    behavior: spec.behavior,
    x,
    y,
    vx: dir * speed,
    vy: (rng() - 0.5) * speed * 0.35,
    angle: dir > 0 ? 0 : Math.PI,
    facing: dir,
    size,
    radius: getEntityVisualRadius(state, size),
    baseSpeed: speed,
    wiggle: spec.wiggle,
    phase: rng() * Math.PI * 2,
    value: spec.value,
    score: spec.score,
    puff: 0,
    scared: 0,
    alert: 0,
    vortexPull: 0,
  };

  state.entities.push(entity);
  return entity;
}

function populateWorld(state, count) {
  for (let i = 0; i < count; i++) {
    spawnCreature(state, { edgeSpawn: false });
  }
}

export function spawnSpecial(state, type, x, y) {
  const rng = state.rng;
  const stage = STAGES[state.stageIndex];
  const sx = x ?? (180 + rng() * (state.worldW - 360));
  const sy = y ?? (140 + rng() * (state.worldH - 280));
  const spec = {
    id: state.nextEntityId++,
    type, // 'pearl_bubble' | 'rainbow_star' | 'treasure_clam' | 'vortex_portal' | 'frenzy_bubble'
    x: sx,
    y: sy,
    vx: (rng() - 0.5) * 70,
    vy: type === 'frenzy_bubble' ? -(85 + rng() * 75) : (rng() - 0.5) * 40,
    radius: type === 'treasure_clam' ? 36 : type === 'frenzy_bubble' ? (22 + rng() * 12) : 28,
    hp: type === 'treasure_clam' ? 3 : 1,
    hitCooldown: 0,
    phase: rng() * Math.PI * 2,
    life: type === 'frenzy_bubble' ? 9 : 18,
    hue: Math.floor(rng() * 360),
    isSpace: stage.isSpace,
  };
  state.specials.push(spec);
  return spec;
}

export function triggerMiniGame(state, type) {
  const durations = {
    bubble_frenzy: 10,
    rainbow_rush: 7,
    vortex_feast: 9,
  };
  const duration = durations[type] || 8;
  state.activeEvent = {
    type,
    timer: duration,
    duration,
    collected: 0,
    spawnAccum: 0,
  };
  state.camera.shake = Math.max(state.camera.shake, 10);
  state.camera.flash = 0.45;
  state.camera.flashColor =
    type === 'bubble_frenzy' ? '#5ef2ff' :
    type === 'rainbow_rush' ? '#ffde59' : '#d946ef';

  state.tickEvents.push({ type: 'minigame_start', eventType: type });

  if (type === 'bubble_frenzy') {
    // Immediate burst of rainbow snack bubbles!
    for (let i = 0; i < 14; i++) {
      const bx = state.player.x + (state.rng() - 0.5) * state.viewportWidth * 0.95;
      const by = state.player.y + state.viewportHeight * 0.25 + state.rng() * 240;
      spawnSpecial(state, 'frenzy_bubble', clamp(bx, 80, state.worldW - 80), clamp(by, 120, state.worldH - 60));
    }
  } else if (type === 'vortex_feast') {
    // Spawn a swirling ring of edible cosmic/ocean treats!
    const count = 16;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const dist = 230 + (i % 2) * 95;
      spawnCreature(state, {
        forcePrey: true,
        x: clamp(state.player.x + Math.cos(a) * dist, 80, state.worldW - 80),
        y: clamp(state.player.y + Math.sin(a) * dist, 80, state.worldH - 80),
      });
    }
  }
}

export function emitParticles(state, x, y, count, color, opts = {}) {
  for (let i = 0; i < count; i++) {
    if (state.particles.length >= MAX_PARTICLES) {
      state.particles.shift();
    }
    const a = opts.angle != null ? opts.angle + (state.rng() - 0.5) * (opts.spread ?? 1.2) : state.rng() * Math.PI * 2;
    const spd = (opts.minSpeed ?? 45) + state.rng() * ((opts.maxSpeed ?? 210) - (opts.minSpeed ?? 45));
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      r: (opts.minR ?? 3) + state.rng() * ((opts.maxR ?? 9) - (opts.minR ?? 3)),
      color: Array.isArray(color) ? color[i % color.length] : color,
      alpha: 1,
      life: (opts.life ?? 0.65) * (0.7 + state.rng() * 0.5),
      maxLife: opts.life ?? 0.65,
      kind: opts.kind || 'spark', // 'spark' | 'bubble' | 'ring' | 'star' | 'confetti'
      gravity: opts.gravity ?? 0,
    });
  }
}

function addPopup(state, x, y, icon, color = '#ffe66d', scale = 1) {
  if (state.popups.length >= MAX_POPUPS) state.popups.shift();
  state.popups.push({
    x,
    y,
    vy: -62,
    icon,
    color,
    scale,
    life: 0.95,
    maxLife: 0.95,
  });
}

export function stepSimulation(state, rawDt) {
  const dt = Math.min(0.05, Math.max(0.001, rawDt));
  state.time += dt;
  state.tickEvents = [];

  // Title screen runs a gentle live ambient aquarium simulation
  if (state.phase === 'title') {
    stepAmbient(state, dt);
    stepTitleShowcase(state, dt);
    return state;
  }

  if (state.phase === 'victory' || state.phase === 'gameover') {
    stepAmbient(state, dt);
    stepParticles(state, dt);
    return state;
  }

  const stage = STAGES[state.stageIndex];
  const player = state.player;

  // Cooldowns & timers
  if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  if (player.dizzyTimer > 0) player.dizzyTimer = Math.max(0, player.dizzyTimer - dt);
  if (player.chompTimer > 0) player.chompTimer = Math.max(0, player.chompTimer - dt);
  if (player.dashTimer > 0) player.dashTimer = Math.max(0, player.dashTimer - dt);
  if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  player.dashEnergy = Math.min(1, player.dashEnergy + dt * 0.28);

  if (state.comboTimer > 0) {
    state.comboTimer = Math.max(0, state.comboTimer - dt);
    if (state.comboTimer === 0) state.combo = 0;
  }
  if (state.stageTransition > 0) state.stageTransition = Math.max(0, state.stageTransition - dt * 0.85);
  if (state.evolutionBannerTimer > 0) state.evolutionBannerTimer = Math.max(0, state.evolutionBannerTimer - dt);
  if (state.camera.shake > 0) state.camera.shake = Math.max(0, state.camera.shake - dt * 28);
  if (state.camera.flash > 0) state.camera.flash = Math.max(0, state.camera.flash - dt * 1.4);

  // Smooth growth interpolation
  if (player.size < player.targetSize) {
    player.size += (player.targetSize - player.size) * Math.min(1, dt * 8.5);
  } else {
    player.size = player.targetSize;
  }

  // Handle Dash trigger
  if (state.input.dashRequested && player.dashCooldown <= 0 && player.dashEnergy >= 0.35) {
    player.dashTimer = 0.42;
    player.dashCooldown = 0.7;
    player.dashEnergy = Math.max(0, player.dashEnergy - 0.48);
    state.tickEvents.push({ type: 'dash' });
    emitParticles(state, player.x, player.y, 12, [stage.accent, '#ffffff', stage.accentAlt], {
      kind: stage.isSpace ? 'star' : 'bubble',
      minSpeed: 80,
      maxSpeed: 220,
      life: 0.55,
    });
  }
  state.input.dashRequested = false;

  // Player Movement (Keyboard OR Pointer/Touch seamlessly)
  const turboMult = state.mode === 'turbo' ? 1.16 : 1.0;
  const rainbowMult = state.activeEvent?.type === 'rainbow_rush' ? 1.38 : 1.0;
  const dashMult = player.dashTimer > 0 ? 1.78 : 1.0;
  const maxSpeed = stage.playerSpeed * turboMult * rainbowMult * dashMult;

  let desiredVx = 0;
  let desiredVy = 0;

  if (state.input.keyX !== 0 || state.input.keyY !== 0) {
    const len = Math.hypot(state.input.keyX, state.input.keyY) || 1;
    desiredVx = (state.input.keyX / len) * maxSpeed;
    desiredVy = (state.input.keyY / len) * maxSpeed;
  } else if (state.input.pointerActive) {
    // Convert pointer screen coords to world coords
    const targetX = state.camera.x + (state.input.pointerScreenX - state.viewportWidth * 0.5) / state.camera.zoom;
    const targetY = state.camera.y + (state.input.pointerScreenY - state.viewportHeight * 0.5) / state.camera.zoom;
    const dx = targetX - player.x;
    const dy = targetY - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 10) {
      const ramp = Math.min(1, dist / 110);
      desiredVx = (dx / dist) * maxSpeed * ramp;
      desiredVy = (dy / dist) * maxSpeed * ramp;
    }
  }

  const accel = player.dashTimer > 0 ? 13 : 7.8;
  player.vx += (desiredVx - player.vx) * Math.min(1, dt * accel);
  player.vy += (desiredVy - player.vy) * Math.min(1, dt * accel);

  const prevY = player.y;
  player.x = clamp(player.x + player.vx * dt, 44, state.worldW - 44);
  player.y = clamp(player.y + player.vy * dt, 44, state.worldH - 44);

  // Stage 4 Surface Breach Splash!
  if (stage.biome === 'surface') {
    const surfY = state.worldH * stage.surfaceYRatio;
    if ((prevY < surfY && player.y >= surfY) || (prevY >= surfY && player.y < surfY)) {
      emitParticles(state, player.x, surfY, 16, ['#ffffff', '#90e0ef', '#ffd166'], {
        kind: 'bubble',
        angle: -Math.PI * 0.5,
        spread: 1.5,
        minSpeed: 100,
        maxSpeed: 280,
        gravity: 340,
        life: 0.75,
      });
      state.tickEvents.push({ type: 'splash' });
    }
  }

  const speed = Math.hypot(player.vx, player.vy);
  player.swimPhase += dt * (4.5 + speed * 0.025);
  if (speed > 14) {
    const targetAngle = Math.atan2(player.vy, player.vx);
    player.angle = lerpAngle(player.angle, targetAngle, Math.min(1, dt * 11));
    if (Math.abs(player.vx) > 12) {
      player.facing = player.vx >= 0 ? 1 : -1;
    }
  }

  // Record silky swim/stardust trail
  player.trail.push({ x: player.x, y: player.y, r: getPlayerVisualRadius(state) * 0.55, age: 0 });
  if (player.trail.length > 16) player.trail.shift();
  for (const pt of player.trail) pt.age += dt;

  // Emit subtle dash / rainbow trail sparkles
  if ((player.dashTimer > 0 || state.activeEvent?.type === 'rainbow_rush') && state.rng() < 0.55) {
    const colors = state.activeEvent?.type === 'rainbow_rush'
      ? ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#c77dff']
      : [stage.accent, '#ffffff'];
    emitParticles(state, player.x - Math.cos(player.angle) * 20, player.y - Math.sin(player.angle) * 20, 1, colors, {
      kind: stage.isSpace ? 'star' : 'spark',
      minSpeed: 15,
      maxSpeed: 65,
      minR: 3,
      maxR: 7,
      life: 0.42,
    });
  }

  // Active Mini-Game / Twist update
  stepMiniGames(state, dt);

  // Update creatures & check eating/predator collisions
  stepCreatures(state, dt);

  // Update specials (Pearls, Rainbow Stars, Treasure Clams, Frenzy Bubbles)
  stepSpecials(state, dt);

  // Maintain healthy ecosystem density
  const desiredCount = state.stageIndex === 6 ? 34 : 28;
  if (state.entities.length < desiredCount && state.rng() < dt * 4.5) {
    spawnCreature(state, { edgeSpawn: true });
  }

  // Ensure there are ALWAYS plenty of edible snacks near the player (never starve!)
  const edibleCount = state.entities.filter((e) => isEntityEdible(state, e)).length;
  if (edibleCount < 10) {
    spawnCreature(state, { forcePrey: true, edgeSpawn: true });
  }

  // Check evolution!
  checkEvolution(state);

  // Smooth camera with subtle look-ahead
  const lookAheadX = player.vx * 0.22;
  const lookAheadY = player.vy * 0.16;
  const targetCamX = clamp(
    player.x + lookAheadX,
    state.viewportWidth * 0.5 / state.camera.zoom,
    Math.max(state.viewportWidth * 0.5 / state.camera.zoom, state.worldW - state.viewportWidth * 0.5 / state.camera.zoom)
  );
  const targetCamY = clamp(
    player.y + lookAheadY,
    state.viewportHeight * 0.5 / state.camera.zoom,
    Math.max(state.viewportHeight * 0.5 / state.camera.zoom, state.worldH - state.viewportHeight * 0.5 / state.camera.zoom)
  );
  state.camera.x += (targetCamX - state.camera.x) * Math.min(1, dt * 5.2);
  state.camera.y += (targetCamY - state.camera.y) * Math.min(1, dt * 5.2);
  state.camera.zoom += (stage.cameraZoom - state.camera.zoom) * Math.min(1, dt * 2.4);

  stepAmbient(state, dt);
  stepParticles(state, dt);

  return state;
}

function stepTitleShowcase(state, dt) {
  const player = state.player;
  player.x = state.worldW * 0.5 + Math.cos(state.time * 0.55) * 180;
  player.y = state.worldH * 0.5 + Math.sin(state.time * 0.9) * 85;
  player.vx = -Math.sin(state.time * 0.55) * 100;
  player.vy = Math.cos(state.time * 0.9) * 75;
  player.angle = Math.atan2(player.vy, player.vx);
  player.facing = player.vx >= 0 ? 1 : -1;
  player.swimPhase += dt * 6;
  state.camera.x = state.worldW * 0.5;
  state.camera.y = state.worldH * 0.5;

  for (const e of state.entities) {
    e.phase += dt * e.wiggle;
    e.x += e.vx * dt * 0.65;
    e.y += (e.vy + Math.sin(e.phase) * 16) * dt * 0.65;
    if (e.x < 40) { e.x = 40; e.vx = Math.abs(e.vx); }
    if (e.x > state.worldW - 40) { e.x = state.worldW - 40; e.vx = -Math.abs(e.vx); }
    if (e.y < 60) { e.y = 60; e.vy = Math.abs(e.vy); }
    if (e.y > state.worldH - 60) { e.y = state.worldH - 60; e.vy = -Math.abs(e.vy); }
    e.facing = e.vx >= 0 ? 1 : -1;
    e.angle = Math.atan2(e.vy, e.vx);
  }
}

function stepMiniGames(state, dt) {
  if (state.activeEvent) {
    state.activeEvent.timer -= dt;
    if (state.activeEvent.type === 'bubble_frenzy') {
      state.activeEvent.spawnAccum += dt;
      if (state.activeEvent.spawnAccum >= 0.42 && state.specials.length < 22) {
        state.activeEvent.spawnAccum = 0;
        const bx = state.camera.x + (state.rng() - 0.5) * (state.viewportWidth / state.camera.zoom) * 0.9;
        const by = state.camera.y + (state.viewportHeight / state.camera.zoom) * 0.55;
        spawnSpecial(state, 'frenzy_bubble', clamp(bx, 70, state.worldW - 70), clamp(by, 120, state.worldH - 40));
      }
    }
    if (state.activeEvent.timer <= 0) {
      state.tickEvents.push({ type: 'minigame_end', eventType: state.activeEvent.type });
      state.activeEvent = null;
      state.eventCooldown = 13 + state.rng() * 5;
    }
    return;
  }

  // Spawn interactive surprise collectibles periodically so twists feel magical & organic!
  state.eventCooldown -= dt;
  if (state.eventCooldown <= 0 && state.specials.length < 3) {
    const cycle = ['pearl_bubble', 'treasure_clam', 'rainbow_star', 'vortex_portal'];
    const pick = cycle[state.nextEventIndex % cycle.length];
    state.nextEventIndex++;
    // Spawn within comfortable view range of player
    const angle = state.rng() * Math.PI * 2;
    const dist = 240 + state.rng() * 140;
    const sx = clamp(state.player.x + Math.cos(angle) * dist, 120, state.worldW - 120);
    const sy = clamp(state.player.y + Math.sin(angle) * dist, 120, state.worldH - 120);
    spawnSpecial(state, pick, sx, sy);
    state.eventCooldown = 12 + state.rng() * 6;
  }
}

function stepCreatures(state, dt) {
  const player = state.player;
  const pVisR = getPlayerVisualRadius(state);
  const stage = STAGES[state.stageIndex];
  const isVortex = stage.isBlackHole || state.activeEvent?.type === 'vortex_feast';

  let nearestEdibleDist = Infinity;

  for (let i = state.entities.length - 1; i >= 0; i--) {
    const e = state.entities[i];
    e.phase += dt * e.wiggle;
    e.radius = getEntityVisualRadius(state, e.size);

    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const dist = Math.hypot(dx, dy) || 0.001;
    const edible = isEntityEdible(state, e);
    const dangerous = isEntityDangerous(state, e);

    if (edible && dist < nearestEdibleDist) {
      nearestEdibleDist = dist;
    }

    // Black Hole / Vortex Feast gravitational spiral pull!
    if (isVortex && edible && dist < pVisR * 7.2) {
      const strength = (1 - dist / (pVisR * 7.2)) * (stage.isBlackHole ? 520 : 340);
      const nx = dx / dist;
      const ny = dy / dist;
      // Add tangential swirl + inward gravity pull!
      e.vx += (nx * strength - ny * strength * 0.45) * dt * 2.2;
      e.vy += (ny * strength + nx * strength * 0.45) * dt * 2.2;
      e.vortexPull = Math.min(1, e.vortexPull + dt * 3);
    } else {
      e.vortexPull = Math.max(0, e.vortexPull - dt * 2);

      // Reactive creature AI
      if (dangerous && dist < 340 && player.invulnTimer <= 0) {
        // Predator gently chases player (never unfair; slower than player's dash!)
        const chaseSpeed = e.baseSpeed * (state.mode === 'turbo' ? 1.18 : 0.98);
        e.vx += ((dx / dist) * chaseSpeed - e.vx) * Math.min(1, dt * 2.2);
        e.vy += ((dy / dist) * chaseSpeed - e.vy) * Math.min(1, dt * 2.2);
        e.alert = Math.min(1, e.alert + dt * 4);
        e.scared = 0;
      } else if (edible && dist < 210) {
        // Playful flee — slightly slower than player so chomping feels rewarding & achievable for Gal!
        const fleeSpeed = e.baseSpeed * 1.12;
        e.vx += (-(dx / dist) * fleeSpeed - e.vx) * Math.min(1, dt * 2.8);
        e.vy += (-(dy / dist) * fleeSpeed - e.vy) * Math.min(1, dt * 2.8);
        e.scared = Math.min(1, e.scared + dt * 4);
        e.alert = 0;
      } else {
        e.alert = Math.max(0, e.alert - dt * 2.5);
        e.scared = Math.max(0, e.scared - dt * 2.5);
        // Gentle cruise wander
        if (e.behavior === 'bob') {
          e.vy += (Math.sin(e.phase * 0.6) * 55 - e.vy) * dt * 1.5;
        } else if (e.behavior === 'surface' && stage.biome === 'surface') {
          const surfY = state.worldH * stage.surfaceYRatio;
          e.vy += ((surfY - 12 - e.y) * 2.5 - e.vy) * dt * 2;
        } else {
          e.vy += Math.sin(e.phase * 0.5) * 18 * dt;
        }
        // Keep base cruising speed alive
        const curSpd = Math.hypot(e.vx, e.vy) || 1;
        if (curSpd < e.baseSpeed * 0.5) {
          e.vx = (e.vx / curSpd) * e.baseSpeed * 0.85;
        } else if (curSpd > e.baseSpeed * 1.45) {
          e.vx *= 0.96;
          e.vy *= 0.96;
        }
      }
    }

    // Pufferfish inflates playfully when player is nearby
    if (e.behavior === 'puffer') {
      const targetPuff = dist < 220 ? 1 : 0;
      e.puff += (targetPuff - e.puff) * Math.min(1, dt * 5);
    }

    e.x += e.vx * dt;
    e.y += e.vy * dt;

    // Soft world boundary bounce
    const margin = 45;
    if (e.x < margin) { e.x = margin; e.vx = Math.abs(e.vx); }
    if (e.x > state.worldW - margin) { e.x = state.worldW - margin; e.vx = -Math.abs(e.vx); }
    if (e.y < margin) { e.y = margin; e.vy = Math.abs(e.vy); }
    if (e.y > state.worldH - margin) { e.y = state.worldH - margin; e.vy = -Math.abs(e.vy); }

    if (Math.abs(e.vx) > 6) e.facing = e.vx >= 0 ? 1 : -1;
    e.angle = Math.atan2(e.vy, e.vx);

    // Collision Check!
    const eatHitRadius = pVisR * 0.92 + e.radius * 0.72;
    const dangerHitRadius = pVisR * 0.7 + e.radius * 0.65;

    if (edible && dist < eatHitRadius) {
      // CHOMP!
      eatCreature(state, e, i);
    } else if (dangerous && player.invulnTimer <= 0 && dist < dangerHitRadius) {
      // Bumped by a bigger predator!
      handlePredatorBump(state, e, dx, dy, dist);
    }
  }

  // Expressive mouth anticipation when approaching an edible snack!
  const targetMouth = nearestEdibleDist < pVisR * 3.1 ? 1 : 0;
  player.mouthOpen += (targetMouth - player.mouthOpen) * Math.min(1, dt * 12);
}

function eatCreature(state, e, index) {
  state.entities.splice(index, 1);

  const player = state.player;
  const stage = STAGES[state.stageIndex];
  player.chompTimer = 0.24;

  // Combo & heart regen
  state.combo++;
  state.comboTimer = 2.8;
  if (state.combo > state.bestCombo) state.bestCombo = state.combo;

  if (player.hearts < player.maxHearts) {
    player.heartRegenProgress++;
    if (player.heartRegenProgress >= 8) {
      player.heartRegenProgress = 0;
      player.hearts = Math.min(player.maxHearts, player.hearts + 1);
      addPopup(state, player.x, player.y - 36, '💖', '#ff6b9d', 1.3);
      state.tickEvents.push({ type: 'heal' });
    }
  }

  // Growth scaling: calibrated so each stage takes ~9-13 joyful chomps (~12-18s of active play!)
  const stageSpan = stage.nextSize - stage.minSize;
  const growthStep = stageSpan * (0.068 + Math.min(0.055, (e.size / Math.max(1, player.size)) * 0.055));
  player.targetSize += growthStep;

  const comboMult = 1 + Math.min(4, Math.floor(state.combo / 3));
  const pts = Math.round(e.score * comboMult);
  state.score += pts;
  state.eatenCount++;

  if (state.activeEvent) {
    state.activeEvent.collected++;
  }

  // Juicy visual particles & sound event
  emitParticles(state, e.x, e.y, 10, [...e.palette, '#ffffff'], {
    kind: stage.isSpace ? 'star' : 'spark',
    minSpeed: 65,
    maxSpeed: 220,
    life: 0.58,
  });
  emitParticles(state, e.x, e.y, 4, ['#ffffff', stage.accent], {
    kind: 'bubble',
    minSpeed: 30,
    maxSpeed: 100,
    life: 0.7,
  });

  if (state.combo >= 4 && state.combo % 3 === 0) {
    addPopup(state, e.x, e.y - 18, `⭐×${comboMult}`, '#ffe66d', 1.15);
  } else {
    addPopup(state, e.x, e.y - 10, '✨', e.palette[0], 0.9);
  }

  state.tickEvents.push({
    type: 'eat',
    combo: state.combo,
    stageIndex: state.stageIndex,
    size: e.size,
  });
}

function handlePredatorBump(state, predator, dx, dy, dist) {
  const player = state.player;
  const nx = dx / (dist || 1);
  const ny = dy / (dist || 1);

  // Comical bouncy knockback away from predator!
  player.vx = nx * 420;
  player.vy = ny * 420;
  player.invulnTimer = 2.3;
  player.dizzyTimer = 0.85;
  state.combo = 0;
  state.comboTimer = 0;
  state.camera.shake = 14;
  state.camera.flash = 0.35;
  state.camera.flashColor = '#ff595e';

  emitParticles(state, player.x, player.y, 14, ['#ff595e', '#ffca3a', '#ffffff'], {
    kind: 'star',
    minSpeed: 100,
    maxSpeed: 260,
    life: 0.65,
  });
  addPopup(state, player.x, player.y - 26, '💫', '#ffca3a', 1.3);

  state.tickEvents.push({ type: 'bump' });

  if (state.mode === 'adventure') {
    // Kid-friendly mode for 3-year-old Gal: bubble shield pops, gentle shrink within current stage, NEVER frustrating game over!
    if (player.hearts > 1) {
      player.hearts--;
    } else {
      const stage = STAGES[state.stageIndex];
      player.targetSize = Math.max(stage.minSize, player.targetSize - (stage.nextSize - stage.minSize) * 0.12);
      player.hearts = player.maxHearts; // Pop fresh bubble shields!
    }
  } else {
    // Turbo mode for Daniel: 3 hearts with cheerful replay card if all 3 pop
    player.hearts = Math.max(0, player.hearts - 1);
    if (player.hearts <= 0) {
      state.phase = 'gameover';
      state.tickEvents.push({ type: 'gameover' });
    }
  }
}

function stepSpecials(state, dt) {
  const player = state.player;
  const pVisR = getPlayerVisualRadius(state);

  for (let i = state.specials.length - 1; i >= 0; i--) {
    const sp = state.specials[i];
    sp.phase += dt * 4.5;
    sp.life -= dt;
    if (sp.hitCooldown > 0) sp.hitCooldown = Math.max(0, sp.hitCooldown - dt);

    sp.x += (sp.vx + Math.sin(sp.phase) * 24) * dt;
    sp.y += sp.vy * dt;

    if (sp.life <= 0 || sp.y < -60) {
      state.specials.splice(i, 1);
      continue;
    }

    // Keep non-frenzy specials inside arena
    if (sp.type !== 'frenzy_bubble') {
      if (sp.x < 70 || sp.x > state.worldW - 70) sp.vx *= -1;
      if (sp.y < 70 || sp.y > state.worldH - 70) sp.vy *= -1;
    }

    const dx = player.x - sp.x;
    const dy = player.y - sp.y;
    const dist = Math.hypot(dx, dy);

    if (dist < pVisR + sp.radius * 0.95) {
      if (sp.type === 'pearl_bubble') {
        state.specials.splice(i, 1);
        triggerMiniGame(state, 'bubble_frenzy');
        addPopup(state, sp.x, sp.y - 24, '🫧✨', '#5ef2ff', 1.45);
      } else if (sp.type === 'rainbow_star') {
        state.specials.splice(i, 1);
        triggerMiniGame(state, 'rainbow_rush');
        addPopup(state, sp.x, sp.y - 24, '🌈⚡', '#ffde59', 1.45);
      } else if (sp.type === 'vortex_portal') {
        state.specials.splice(i, 1);
        triggerMiniGame(state, 'vortex_feast');
        addPopup(state, sp.x, sp.y - 24, '🌀⭐', '#d946ef', 1.45);
      } else if (sp.type === 'frenzy_bubble') {
        state.specials.splice(i, 1);
        const stage = STAGES[state.stageIndex];
        player.targetSize += (stage.nextSize - stage.minSize) * 0.048;
        state.score += 45;
        state.eatenCount++;
        player.chompTimer = 0.2;
        if (state.activeEvent) state.activeEvent.collected++;
        emitParticles(state, sp.x, sp.y, 9, [`hsl(${sp.hue},95%,68%)`, '#ffffff', '#ffe66d'], {
          kind: 'bubble',
          minSpeed: 60,
          maxSpeed: 200,
          life: 0.55,
        });
        addPopup(state, sp.x, sp.y - 12, '🫧', '#80edff', 1.0);
        state.tickEvents.push({ type: 'bubble_pop', combo: state.activeEvent?.collected || 1 });
      } else if (sp.type === 'treasure_clam' && sp.hitCooldown <= 0) {
        sp.hp--;
        sp.hitCooldown = 0.35;
        player.chompTimer = 0.22;
        state.camera.shake = Math.max(state.camera.shake, 7);
        emitParticles(state, sp.x, sp.y, 10, ['#ffd166', '#ffffff', '#ff70e0'], {
          kind: 'star',
          minSpeed: 80,
          maxSpeed: 220,
          life: 0.55,
        });
        state.tickEvents.push({ type: 'clam_boop', remaining: sp.hp });
        if (sp.hp <= 0) {
          state.specials.splice(i, 1);
          // BURST OPEN! Shower 10 bite-sized golden treats!
          addPopup(state, sp.x, sp.y - 26, '🎁✨', '#ffd166', 1.5);
          state.camera.shake = 12;
          state.camera.flash = 0.3;
          state.camera.flashColor = '#ffd166';
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2;
            const c = spawnCreature(state, {
              forcePrey: true,
              x: clamp(sp.x + Math.cos(a) * 65, 60, state.worldW - 60),
              y: clamp(sp.y + Math.sin(a) * 65, 60, state.worldH - 60),
            });
            if (c) {
              c.vx = Math.cos(a) * 140;
              c.vy = Math.sin(a) * 140;
            }
          }
          state.tickEvents.push({ type: 'clam_burst' });
        }
      }
    }
  }
}

function checkEvolution(state) {
  const newStage = getStageForSize(state.player.size);
  if (newStage.index > state.stageIndex) {
    state.prevStageIndex = state.stageIndex;
    state.stageIndex = newStage.index;
    state.stageTransition = 1.0;
    state.evolutionBannerTimer = 2.6;
    state.evolutionBannerStage = newStage.index;
    state.player.invulnTimer = 2.5;
    state.player.hearts = state.player.maxHearts;
    state.camera.shake = 16;
    state.camera.flash = 0.65;
    state.camera.flashColor = newStage.accent;

    // Celebratory shockwave particles!
    emitParticles(state, state.player.x, state.player.y, 34, [newStage.accent, newStage.accentAlt, '#ffffff', '#ffe66d'], {
      kind: 'star',
      minSpeed: 120,
      maxSpeed: 390,
      minR: 5,
      maxR: 13,
      life: 1.05,
    });
    addPopup(state, state.player.x, state.player.y - 54, `${newStage.icon}✨`, '#ffffff', 1.75);

    // Refresh ecosystem gradually: keep some creatures that are now tasty prey, add new biome creatures!
    state.entities = state.entities.slice(0, 10);
    for (let i = 0; i < 18; i++) {
      spawnCreature(state, { edgeSpawn: true });
    }

    state.tickEvents.push({ type: 'evolve', stageIndex: newStage.index, icon: newStage.icon });
  }

  // Trigger Victory Celebration once Black Hole fills its cosmic galaxy ring!
  const finalStage = STAGES[STAGES.length - 1];
  if (
    state.stageIndex === finalStage.index &&
    !state.victoryTriggered &&
    !state.endlessMode &&
    state.player.size >= finalStage.nextSize
  ) {
    state.victoryTriggered = true;
    state.phase = 'victory';
    state.camera.flash = 0.75;
    state.camera.flashColor = '#ffd166';
    emitParticles(state, state.player.x, state.player.y, 55, ['#ff595e', '#ffca3a', '#8ac926', '#38f8ff', '#d946ef'], {
      kind: 'confetti',
      minSpeed: 140,
      maxSpeed: 460,
      minR: 5,
      maxR: 12,
      life: 1.6,
    });
    state.tickEvents.push({ type: 'victory' });
  }
}

function stepAmbient(state, dt) {
  const stage = STAGES[state.stageIndex];
  for (const b of state.ambientBubbles) {
    b.wobble += dt * 2.2;
    if (stage.isSpace) {
      b.x -= b.speed * 0.35 * dt;
      if (b.x < 0) b.x = state.worldW;
    } else {
      b.y -= b.speed * dt;
      b.x += Math.sin(b.wobble) * 12 * dt;
      if (b.y < -10) {
        b.y = state.worldH + 10;
        b.x = state.rng() * state.worldW;
      }
    }
  }
}

function stepParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.alpha = Math.max(0, p.life / p.maxLife);
  }

  for (let i = state.popups.length - 1; i >= 0; i--) {
    const pop = state.popups[i];
    pop.life -= dt;
    if (pop.life <= 0) {
      state.popups.splice(i, 1);
      continue;
    }
    pop.y += pop.vy * dt;
    pop.vy *= 0.94;
  }
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}
