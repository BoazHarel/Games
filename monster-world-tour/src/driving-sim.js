/**
 * DOM-free simulation for Monster World Tour Globe, Stadium, Tap-to-Rev Garage,
 * Free-Smash, and Logo Hunt gameplay.
 * Pose uses { x, y, z, heading } with y up (aligned with Epic #2 contract).
 */

import {
  buildGeoGateQuestions,
  GEO_GATE_ARCH_SLOTS,
  WORLD_CUP_DURATION_SEC,
} from './world-cup.js';

export const FIREWORK_POOL_SIZE = 180;
export const SMOKE_POOL_SIZE = 32;
export const LOGO_HUNT_TARGET_COUNT = 4;
export const GEO_GATE_ARCH_COUNT = 3;
export const ARENA_RADIUS = 20.2;
export const MIN_ZOOM = 0.72;
export const MAX_ZOOM = 1.55;
export const BENCH_GLOBE_SEC = 3.0;

export const STADIUM_RAMPS = Object.freeze([
  { x: -7.5, z: 0, width: 3.8, length: 5.0, height: 2.05, dir: 1 },
  { x: 7.5, z: 0, width: 3.8, length: 5.0, height: 2.05, dir: -1 },
]);

const CRUSH_CARS_INITIAL = Object.freeze([
  { x: -3.2, z: -3.0, color: '#38bdf8' },
  { x: 0.2, z: 3.4, color: '#facc15' },
  { x: 3.4, z: -2.6, color: '#a855f7' },
  { x: -1.8, z: 7.0, color: '#fb923c' },
  { x: 2.4, z: -6.8, color: '#22c55e' },
  { x: 11.2, z: 4.5, color: '#f43f5e' },
]);

const LOGO_HUNT_SLOTS = Object.freeze([
  { x: -10.5, z: -4.8 },
  { x: -3.6, z: -8.6 },
  { x: 3.6, z: -8.6 },
  { x: 10.5, z: -4.8 },
]);

function createFireworkPool() {
  const pool = new Array(FIREWORK_POOL_SIZE);
  for (let i = 0; i < FIREWORK_POOL_SIZE; i++) {
    pool[i] = {
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1,
      colorIdx: 0,
    };
  }
  return pool;
}

function createSmokePool() {
  const pool = new Array(SMOKE_POOL_SIZE);
  for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
    pool[i] = {
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.9,
      scale: 0.4,
    };
  }
  return pool;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function wrapAngle(rad) {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function nextRand(rngState) {
  rngState.seed = (rngState.seed * 1664525 + 1013904223) >>> 0;
  return rngState.seed / 4294967296;
}

/**
 * Creates the interactive Globe, Stadium, Garage, Free-Smash & Logo Hunt simulation.
 * @param {object} [options]
 * @param {function(string, object=): void} [options.onEvent]
 */
export function createDrivingSim({ onEvent } = {}) {
  const emit = typeof onEvent === 'function' ? onEvent : () => {};
  const rngState = { seed: 424242 };

  const inputs = {
    left: false,
    right: false,
    go: false,
    jump: false,
    nitro: false,
    horn: false,
  };

  const state = {
    activeScene: 'globe', // 'globe' | 'stadium' | 'garage' | 'free-smash' | 'logo-hunt'
    activeCountry: null,
    equippedMakerId: 'ferrari',
    elapsedSec: 0,
    benchMode: false,
    benchScene: 'default',
    benchCountry: null,
    benchWorld: null,
    benchTimer: 0,
    gal: {
      hasTimer: false,
      hasFailState: false,
      over: false,
    },
    globe: {
      lonDeg: 72,
      latDeg: 22,
      zoom: 1.0,
      velLon: 0,
      velLat: 0,
      idlePauseTimer: 0,
      planeAngle: 0,
      pulsePhase: 0,
      spectaclePulse: 0,
    },
    garage: {
      turntableAngle: -0.58,
      turntableVel: 0,
      revCount: 0,
      revPulse: 0,
      revPitchIdx: 0,
      bounceOffset: 0,
      bounceVel: 0,
      pitchKick: 0,
      smoke: createSmokePool(),
      nextSmokeIdx: 0,
    },
    logoHunt: {
      round: 1,
      roundsCompleted: 0,
      targetMakerId: null,
      roundCelebrateTimer: 0,
      hintPulse: 0,
      totalSmashes: 0,
      worldRef: null,
      targets: [],
    },
    worldCup: {
      active: false,
      paused: false,
      finished: false,
      timeRemaining: WORLD_CUP_DURATION_SEC,
      durationSec: WORLD_CUP_DURATION_SEC,
      score: 0,
      showCrushes: 0,
      gatesCleared: 0,
      questions: [],
      gateIndex: 0,
      gateState: 'idle', // 'idle' | 'active' | 'miss' | 'celebrate' | 'done'
      gateCooldown: 0,
      celebrateTimer: 0,
      missHint: '',
      lastTriggeredSlot: -1,
      arches: [],
    },
    stadium: {
      time: 0,
      crowdPhase: 0,
      crowdBoostTimer: 0,
      hornPulse: 0,
      crushCount: 0,
      crushSeq: 0,
      jumpCooldown: 0,
      nitroFxCooldown: 0,
      ramps: STADIUM_RAMPS,
      cars: CRUSH_CARS_INITIAL.map((c) => ({
        x: c.x,
        z: c.z,
        color: c.color,
        crush: 0,
        respawnTimer: 0,
      })),
      truck: {
        x: -11.5,
        y: 0,
        z: 3.5,
        heading: -0.25,
        speed: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        pitch: 0,
        roll: 0,
        wheelAngle: 0,
        springOffset: 0,
        springVel: 0,
        onGround: true,
        nitro: 0.15,
      },
      fireworks: createFireworkPool(),
      nextFireworkIdx: 0,
    },
  };

  function isArenaScene(sceneName = state.activeScene) {
    return sceneName === 'stadium' || sceneName === 'free-smash' || sceneName === 'logo-hunt';
  }

  function spawnFireworkBurst(cx, cy, cz, count) {
    const fw = state.stadium.fireworks;
    for (let i = 0; i < count; i++) {
      const p = fw[state.stadium.nextFireworkIdx];
      state.stadium.nextFireworkIdx = (state.stadium.nextFireworkIdx + 1) % FIREWORK_POOL_SIZE;
      const theta = (i / count) * Math.PI * 2 + (i % 3) * 0.21;
      const phi = (((i * 7) % 11) / 11) * Math.PI * 0.72 + 0.15;
      const speed = 5.2 + ((i * 13) % 9) * 0.72;
      p.active = true;
      p.x = cx;
      p.y = cy;
      p.z = cz;
      p.vx = Math.cos(theta) * Math.sin(phi) * speed;
      p.vy = Math.cos(phi) * speed + 3.4;
      p.vz = Math.sin(theta) * Math.sin(phi) * speed;
      p.life = 0;
      p.maxLife = 0.85 + ((i * 5) % 5) * 0.12;
      p.colorIdx = i % 4;
    }
  }

  function spawnExhaustSmoke(puffsPerStack = 5) {
    const g = state.garage;
    const pool = g.smoke;
    const ang = g.turntableAngle;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    // Twin exhaust stack tips in truck local coords: (-1.35, 3.85, +-0.95) scaled ~1.45
    const localStacks = [
      { lx: -1.35, ly: 3.9, lz: -0.95 },
      { lx: -1.35, ly: 3.9, lz: 0.95 },
    ];
    for (let s = 0; s < localStacks.length; s++) {
      const st = localStacks[s];
      const wx = st.lx * cosA + st.lz * sinA;
      const wz = -st.lx * sinA + st.lz * cosA;
      for (let i = 0; i < puffsPerStack; i++) {
        const p = pool[g.nextSmokeIdx];
        g.nextSmokeIdx = (g.nextSmokeIdx + 1) % SMOKE_POOL_SIZE;
        const spread = (i - (puffsPerStack - 1) * 0.5) * 0.35;
        p.active = true;
        p.x = wx + spread * 0.25;
        p.y = st.ly + i * 0.14;
        p.z = wz + spread * 0.25;
        p.vx = (-cosA * 1.4 + spread * 0.55);
        p.vy = 2.6 + (i % 3) * 0.65;
        p.vz = (sinA * 1.4 + spread * 0.55);
        p.life = 0;
        p.maxLife = 0.72 + (i % 4) * 0.14;
        p.scale = 0.45 + (i % 3) * 0.15;
      }
    }
  }

  function resetTruck(x = -11.5, z = 3.5, heading = -0.25) {
    const t = state.stadium.truck;
    t.x = x;
    t.y = 0;
    t.z = z;
    t.heading = heading;
    t.speed = 0;
    t.vx = 0;
    t.vy = 0;
    t.vz = 0;
    t.pitch = 0;
    t.roll = 0;
    t.wheelAngle = 0;
    t.springOffset = 0;
    t.springVel = 0;
    t.onGround = true;
    t.nitro = 0.18;
  }

  function clearInputs() {
    inputs.left = false;
    inputs.right = false;
    inputs.go = false;
    inputs.jump = false;
    inputs.nitro = false;
    inputs.horn = false;
  }

  function clearArenaParticles() {
    for (let i = 0; i < FIREWORK_POOL_SIZE; i++) {
      state.stadium.fireworks[i].active = false;
    }
  }

  function resetCars() {
    for (let i = 0; i < state.stadium.cars.length; i++) {
      state.stadium.cars[i].crush = 0;
      state.stadium.cars[i].respawnTimer = 0;
    }
  }

  function dragGlobe(deltaLonDeg, deltaLatDeg) {
    state.globe.lonDeg = (state.globe.lonDeg + deltaLonDeg + 360) % 360;
    state.globe.latDeg = clamp(state.globe.latDeg + deltaLatDeg, -62, 62);
    state.globe.velLon = clamp(deltaLonDeg * 14, -180, 180);
    state.globe.velLat = clamp(deltaLatDeg * 10, -90, 90);
    state.globe.idlePauseTimer = 4.0;
  }

  function zoomGlobe(factor) {
    state.globe.zoom = clamp(state.globe.zoom * factor, MIN_ZOOM, MAX_ZOOM);
  }

  function setZoom(zoomValue) {
    state.globe.zoom = clamp(zoomValue, MIN_ZOOM, MAX_ZOOM);
  }

  function focusCountry(country) {
    if (!country) return;
    state.globe.lonDeg = (country.lon + 360) % 360;
    state.globe.latDeg = clamp(country.lat, -58, 58);
    state.globe.velLon = 0;
    state.globe.velLat = 0;
    state.globe.idlePauseTimer = 4.0;
  }

  function setGlobeView(lonDeg, latDeg) {
    state.globe.lonDeg = ((lonDeg % 360) + 360) % 360;
    state.globe.latDeg = clamp(latDeg, -62, 62);
    state.globe.velLon = 0;
    state.globe.velLat = 0;
    state.globe.idlePauseTimer = 4.0;
  }

  function triggerSpectacle() {
    if (state.activeScene === 'globe') {
      state.globe.spectaclePulse = 1.0;
      state.globe.pulsePhase += 1.4;
      state.globe.planeAngle += 0.45;
      emit('firework', { scene: 'globe' });
      return;
    }
    if (state.activeScene === 'garage') {
      triggerGarageRev();
      return;
    }
    const t = state.stadium.truck;
    t.nitro = 1.0;
    t.springVel = Math.max(t.springVel, 4.5);
    spawnFireworkBurst(t.x, t.y + 6.5, t.z - 3.0, 34);
    emit('firework', { scene: state.activeScene });
  }

  function syncCurrentGateArches() {
    const wc = state.worldCup;
    const q = wc.questions[wc.gateIndex] || null;
    if (!q) {
      wc.arches = [];
      wc.gateState = 'done';
      return;
    }
    wc.arches = q.choices.slice(0, GEO_GATE_ARCH_COUNT).map((choice, idx) => {
      const slot = GEO_GATE_ARCH_SLOTS[idx % GEO_GATE_ARCH_SLOTS.length];
      return {
        slotIndex: idx,
        x: slot.x,
        z: slot.z,
        choiceId: choice.choiceId,
        label: choice.label,
        flagCountryId: choice.flagCountryId || null,
        isCorrect: Boolean(choice.isCorrect),
        status: 'open', // 'open' | 'wrong' | 'correct'
      };
    });
    wc.gateState = 'active';
    wc.missHint = '';
    wc.lastTriggeredSlot = -1;
    wc.gateCooldown = 0.45;
  }

  function hydrateProgress({ crushCount, crushSeq, garageRevCount, equippedMakerId } = {}) {
    if (Number.isInteger(crushCount) && crushCount >= 0) {
      state.stadium.crushCount = crushCount;
    }
    if (Number.isInteger(crushSeq) && crushSeq >= 0) {
      state.stadium.crushSeq = Math.max(state.stadium.crushSeq, crushSeq);
    }
    if (Number.isInteger(garageRevCount) && garageRevCount >= 0) {
      state.garage.revCount = garageRevCount;
    }
    if (typeof equippedMakerId === 'string' && equippedMakerId.length > 0) {
      state.equippedMakerId = equippedMakerId;
    }
  }

  function enterCountry(country, world = null, seed = 1) {
    if (!country) return;
    state.activeScene = 'stadium';
    state.activeCountry = country;
    state.stadium.time = 0;
    state.stadium.crowdBoostTimer = 2.0;
    state.stadium.hornPulse = 0;
    state.stadium.jumpCooldown = 0;
    state.stadium.nitroFxCooldown = 0;
    resetCars();
    clearArenaParticles();
    resetTruck(-1.8, 7.6, -1.42);
    clearInputs();

    const wc = state.worldCup;
    wc.paused = false;
    wc.finished = false;
    wc.timeRemaining = WORLD_CUP_DURATION_SEC;
    wc.durationSec = WORLD_CUP_DURATION_SEC;
    wc.score = 0;
    wc.showCrushes = 0;
    wc.gatesCleared = 0;
    wc.gateIndex = 0;
    wc.celebrateTimer = 0;
    wc.missHint = '';
    wc.lastTriggeredSlot = -1;
    wc.gateCooldown = 0.55;

    if (world && Array.isArray(world.countries)) {
      wc.active = true;
      wc.questions = buildGeoGateQuestions(world, country, seed);
      syncCurrentGateArches();
    } else {
      wc.active = false;
      wc.questions = [];
      wc.arches = [];
      wc.gateState = 'idle';
    }

    spawnFireworkBurst(-5, 8.2, -5.5, 36);
    spawnFireworkBurst(5, 8.2, -5.5, 36);
    emit('enterCountry', { countryId: country.id, worldCupActive: wc.active });
  }

  function getActiveGeoGate() {
    const wc = state.worldCup;
    if (!wc.active || wc.gateIndex >= wc.questions.length) return null;
    return wc.questions[wc.gateIndex];
  }

  function resolveGeoGateOutcome(status, slotIndex = -1, hintText = '') {
    const wc = state.worldCup;
    if (!wc.active || wc.finished) return;
    const t = state.stadium.truck;
    const arch = slotIndex >= 0 ? wc.arches[slotIndex] : null;

    if (status === 'correct') {
      wc.gateState = 'celebrate';
      wc.celebrateTimer = 1.35;
      wc.gatesCleared += 1;
      wc.score += 500;
      wc.missHint = '';
      if (arch) arch.status = 'correct';
      t.nitro = 1.0;
      t.speed = Math.max(t.speed, 19.5);
      t.springVel = Math.max(t.springVel, 5.2);
      state.stadium.crowdBoostTimer = 3.5;
      spawnFireworkBurst(arch ? arch.x : t.x, 6.8, arch ? arch.z : t.z, 40);
      spawnFireworkBurst(-6.5, 8.4, -7.0, 28);
      spawnFireworkBurst(6.5, 8.4, -7.0, 28);
      emit('geoGateCorrect', {
        gateIndex: wc.gateIndex,
        slotIndex,
        score: wc.score,
      });
    } else if (status === 'wrong') {
      // Never lock the truck or apply any penalty; show hint + Retry / Skip
      wc.gateState = 'miss';
      wc.lastTriggeredSlot = slotIndex;
      wc.missHint = hintText || getActiveGeoGate()?.hint || 'Try another glowing arch!';
      if (arch) arch.status = 'wrong';
      wc.gateCooldown = 0.5;
      emit('geoGateMiss', {
        gateIndex: wc.gateIndex,
        slotIndex,
        hint: wc.missHint,
      });
    }
  }

  function retryGeoGate() {
    const wc = state.worldCup;
    if (!wc.active || wc.finished) return;
    for (const arch of wc.arches) {
      if (arch.status === 'wrong') arch.status = 'open';
    }
    wc.gateState = 'active';
    wc.missHint = '';
    wc.lastTriggeredSlot = -1;
    wc.gateCooldown = 0.65;
    // Gently place truck back near center-south if parked directly inside a wrong arch
    const t = state.stadium.truck;
    if (t.z < -4.5) {
      t.z = 4.2;
      t.x = 0;
      t.heading = -Math.PI / 2;
      t.speed = 0;
    }
    emit('geoGateRetry', { gateIndex: wc.gateIndex });
  }

  function skipGeoGate() {
    const wc = state.worldCup;
    if (!wc.active || wc.finished) return;
    wc.gateIndex += 1;
    wc.missHint = '';
    wc.lastTriggeredSlot = -1;
    syncCurrentGateArches();
    emit('geoGateSkip', { gateIndex: wc.gateIndex });
  }

  function setWorldCupPaused(paused) {
    state.worldCup.paused = Boolean(paused);
    if (state.worldCup.paused) clearInputs();
  }

  function finishWorldCupShow() {
    const wc = state.worldCup;
    if (!wc.active || wc.finished) return;
    wc.finished = true;
    wc.timeRemaining = 0;
    clearInputs();
    spawnFireworkBurst(-6, 8.5, -5, 42);
    spawnFireworkBurst(6, 8.5, -5, 42);
    emit('worldCupComplete', {
      countryId: state.activeCountry?.id || null,
      score: wc.score,
      showCrushes: wc.showCrushes,
      gatesCleared: wc.gatesCleared,
      totalGates: wc.questions.length,
    });
  }

  function advanceWorldCupTime(seconds) {
    const wc = state.worldCup;
    if (!wc.active || wc.finished) return;
    const sec = Math.max(0, Number(seconds) || 0);
    wc.timeRemaining = Math.max(0, wc.timeRemaining - sec);
    if (wc.timeRemaining <= 0) {
      finishWorldCupShow();
    }
  }

  function enterFreeSmash(country) {
    if (!country) return;
    state.activeScene = 'free-smash';
    state.activeCountry = country;
    state.gal.hasTimer = false;
    state.gal.hasFailState = false;
    state.gal.over = false;
    state.stadium.time = 0;
    state.stadium.crowdBoostTimer = 2.5;
    state.stadium.hornPulse = 0;
    state.stadium.jumpCooldown = 0;
    state.stadium.nitroFxCooldown = 0;
    resetCars();
    clearArenaParticles();
    resetTruck(-9.5, 4.2, -0.35);
    clearInputs();
    state.stadium.truck.nitro = 0.85;
    spawnFireworkBurst(-5, 8.2, -4.5, 38);
    spawnFireworkBurst(5, 8.2, -4.5, 38);
    emit('enterFreeSmash', { countryId: country.id });
  }

  function setupLogoHuntRound(world) {
    const makers = Array.isArray(world?.makers) ? world.makers : [];
    const prevTarget = state.logoHunt.targetMakerId;
    const pool = makers.filter((m) => m.id !== prevTarget);
    const pickFrom = pool.length > 0 ? pool : makers;
    if (pickFrom.length === 0) return;

    const targetIdx = Math.floor(nextRand(rngState) * pickFrom.length);
    const targetMaker = pickFrom[targetIdx];
    const distractors = [];
    const others = makers.filter((m) => m.id !== targetMaker.id);
    while (distractors.length < LOGO_HUNT_TARGET_COUNT - 1 && others.length > 0) {
      const idx = Math.floor(nextRand(rngState) * others.length);
      distractors.push(others.splice(idx, 1)[0]);
    }

    const roundMakers = [targetMaker, ...distractors];
    // Deterministic slot shuffle
    for (let i = roundMakers.length - 1; i > 0; i--) {
      const j = Math.floor(nextRand(rngState) * (i + 1));
      const tmp = roundMakers[i];
      roundMakers[i] = roundMakers[j];
      roundMakers[j] = tmp;
    }

    state.logoHunt.targetMakerId = targetMaker.id;
    state.logoHunt.hintPulse = 1.0;
    state.logoHunt.targets = roundMakers.map((m, slotIdx) => {
      const slot = LOGO_HUNT_SLOTS[slotIdx % LOGO_HUNT_SLOTS.length];
      return {
        slotIndex: slotIdx,
        makerId: m.id,
        isTarget: m.id === targetMaker.id,
        x: slot.x,
        z: slot.z,
        crushed: false,
        respawnTimer: 0,
      };
    });
  }

  function enterLogoHunt(world, country, seed = null) {
    if (!world || !country) return;
    if (seed != null) {
      rngState.seed = (Number(seed) >>> 0) || 1;
    }
    state.activeScene = 'logo-hunt';
    state.activeCountry = country;
    state.gal.hasTimer = false;
    state.gal.hasFailState = false;
    state.gal.over = false;
    state.stadium.time = 0;
    state.stadium.crowdBoostTimer = 2.0;
    state.stadium.hornPulse = 0;
    state.stadium.jumpCooldown = 0;
    state.stadium.nitroFxCooldown = 0;
    state.logoHunt.worldRef = world;
    state.logoHunt.round = 1;
    state.logoHunt.roundsCompleted = 0;
    state.logoHunt.roundCelebrateTimer = 0;
    state.logoHunt.targetMakerId = null;

    resetCars();
    clearArenaParticles();
    resetTruck(0, 8.8, -Math.PI / 2);
    clearInputs();
    setupLogoHuntRound(world);
    spawnFireworkBurst(0, 8.0, -5.0, 28);
    emit('enterLogoHunt', {
      countryId: country.id,
      targetMakerId: state.logoHunt.targetMakerId,
      round: state.logoHunt.round,
    });
  }

  function pulseLogoHuntHint() {
    if (state.activeScene !== 'logo-hunt') return;
    state.logoHunt.hintPulse = 1.0;
    emit('logoHuntHint', { targetMakerId: state.logoHunt.targetMakerId });
  }

  function enterGarage(makerId = null) {
    clearInputs();
    if (makerId) state.equippedMakerId = makerId;
    state.activeScene = 'garage';
    state.gal.hasTimer = false;
    state.gal.hasFailState = false;
    state.gal.over = false;
    state.garage.turntableAngle = -0.58;
    state.garage.turntableVel = 0;
    state.garage.bounceOffset = 0;
    state.garage.bounceVel = 3.2;
    state.garage.pitchKick = 0.08;
    state.garage.revPulse = 0.45;
    clearArenaParticles();
    for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
      state.garage.smoke[i].active = false;
    }
    emit('enterGarage', { makerId: state.equippedMakerId });
  }

  function dragGarage(deltaAngleRad) {
    state.garage.turntableAngle = wrapAngle(state.garage.turntableAngle + deltaAngleRad);
    state.garage.turntableVel = clamp(deltaAngleRad * 10, -5, 5);
  }

  function triggerGarageRev() {
    const g = state.garage;
    g.revCount += 1;
    g.revPulse = 1.0;
    g.revPitchIdx = (g.revPitchIdx + 1) % 4;
    g.bounceVel = 6.2;
    g.pitchKick = 0.24;
    spawnExhaustSmoke(5);
    spawnFireworkBurst(0, 4.6, -1.8, 22);
    emit('garageRev', {
      revCount: g.revCount,
      pitchFactor: 0.94 + g.revPitchIdx * 0.1,
    });
  }

  function selectGarageMaker(makerId) {
    if (!makerId) return;
    state.equippedMakerId = makerId;
    triggerGarageRev();
    emit('selectMaker', { makerId });
  }

  function returnToGlobe() {
    clearInputs();
    if (state.benchScene === 'world-cup' && country) {
      enterCountry(country, world, 77);
      return;
    }

    state.activeScene = 'globe';
    state.globe.spectaclePulse = 0.6;
    emit('returnToGlobe', {});
  }

  function setInputs(patch) {
    if (!patch) return;
    if ('left' in patch) inputs.left = Boolean(patch.left);
    if ('right' in patch) inputs.right = Boolean(patch.right);
    if ('go' in patch) inputs.go = Boolean(patch.go);
    if ('jump' in patch) {
      const next = Boolean(patch.jump);
      if (next && !inputs.jump) triggerJump();
      inputs.jump = next;
    }
    if ('nitro' in patch) {
      const next = Boolean(patch.nitro);
      if (next && !inputs.nitro) triggerNitroBurst();
      inputs.nitro = next;
    }
    if ('horn' in patch) {
      const next = Boolean(patch.horn);
      if (next && !inputs.horn) triggerHorn();
      inputs.horn = next;
    }
  }

  function triggerJump() {
    if (!isArenaScene()) return false;
    const st = state.stadium;
    const t = st.truck;
    if (st.jumpCooldown > 0 && !t.onGround) return false;
    if (t.onGround || t.y < 1.2) {
      t.vy = 11.0;
      t.onGround = false;
      t.springVel = -4.5;
      t.nitro = Math.max(t.nitro, 0.72);
      st.jumpCooldown = 0.35;
      spawnFireworkBurst(t.x, t.y + 5.8, t.z - 2.5, 20);
      emit('jump', { x: t.x, y: t.y, z: t.z });
      return true;
    }
    return false;
  }

  function triggerNitroBurst() {
    if (!isArenaScene()) return;
    const t = state.stadium.truck;
    t.nitro = 1.0;
    t.speed = Math.max(t.speed, 16.5);
    spawnFireworkBurst(t.x, t.y + 6.4, t.z - 3.0, 26);
    emit('nitro', { x: t.x, y: t.y, z: t.z });
  }

  function triggerHorn() {
    if (state.activeScene === 'globe') {
      triggerSpectacle();
      emit('horn', { scene: 'globe' });
      return;
    }
    if (state.activeScene === 'garage') {
      triggerGarageRev();
      emit('horn', { scene: 'garage' });
      return;
    }
    const st = state.stadium;
    const t = st.truck;
    st.hornPulse = 1.0;
    st.crowdBoostTimer = 2.5;
    if (t.onGround) {
      t.vy = 4.6;
      t.onGround = false;
      t.springVel = -3.4;
    }
    spawnFireworkBurst(t.x, t.y + 7.2, t.z - 3.0, 28);
    emit('horn', { scene: state.activeScene });
  }

  function startBenchRun(country, benchScene = 'default', world = null) {
    state.benchMode = true;
    state.benchScene = benchScene || 'default';
    state.benchCountry = country || null;
    state.benchWorld = world || null;
    state.benchTimer = 0;
    state.elapsedSec = 0;
    clearInputs();

    if (state.benchScene === 'garage') {
      enterGarage(state.equippedMakerId);
      return;
    }
    if (state.benchScene === 'free-smash' && country) {
      enterFreeSmash(country);
      return;
    }
    if (state.benchScene === 'logo-hunt' && world && country) {
      enterLogoHunt(world, country, 77);
      return;
    }

    if (state.benchScene === 'world-cup' && country) {
      enterCountry(country, world, 77);
      return;
    }

    state.activeScene = 'globe';
    state.globe.lonDeg = 72;
    state.globe.latDeg = 22;
    state.globe.zoom = 1.0;
    state.globe.velLon = 24;
    state.globe.velLat = 0;
    state.globe.idlePauseTimer = 0;
  }

  function computeRampHeight(x, z, heading) {
    let rampSurfaceY = 0;
    let rampSlopePitch = 0;
    for (let i = 0; i < STADIUM_RAMPS.length; i++) {
      const r = STADIUM_RAMPS[i];
      const dx = x - r.x;
      const dz = z - r.z;
      if (Math.abs(dz) <= r.width * 0.72 && Math.abs(dx) <= r.length * 0.54) {
        const u = (dx * r.dir + r.length * 0.5) / r.length;
        const clamped = clamp(u, 0, 1);
        rampSurfaceY = clamped * r.height;
        rampSlopePitch = -0.36 * r.dir * Math.cos(heading);
      }
    }
    return { rampSurfaceY, rampSlopePitch };
  }

  function stepFireworks(dt) {
    const fw = state.stadium.fireworks;
    for (let i = 0; i < FIREWORK_POOL_SIZE; i++) {
      const p = fw[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.vy -= 9.8 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }
  }

  function stepGlobe(dt) {
    const g = state.globe;
    g.planeAngle += dt * 1.45;
    g.pulsePhase += dt * 4.2;
    if (g.spectaclePulse > 0) {
      g.spectaclePulse = Math.max(0, g.spectaclePulse - dt * 1.6);
    }

    if (Math.abs(g.velLon) > 0.2 || Math.abs(g.velLat) > 0.2) {
      g.lonDeg = (g.lonDeg + g.velLon * dt + 360) % 360;
      g.latDeg = clamp(g.latDeg + g.velLat * dt, -62, 62);
      const damping = Math.exp(-5.5 * dt);
      g.velLon *= damping;
      g.velLat *= damping;
    } else if (g.idlePauseTimer > 0) {
      g.idlePauseTimer = Math.max(0, g.idlePauseTimer - dt);
    } else {
      g.lonDeg = (g.lonDeg + dt * 4.5) % 360;
    }
  }

  function stepGarage(dt) {
    const g = state.garage;
    if (Math.abs(g.turntableVel) > 0.01) {
      g.turntableAngle = wrapAngle(g.turntableAngle + g.turntableVel * dt);
      g.turntableVel *= Math.exp(-4.5 * dt);
    } else {
      g.turntableAngle = wrapAngle(g.turntableAngle + dt * 0.32);
    }
    g.revPulse = Math.max(0, g.revPulse - dt * 1.35);
    g.pitchKick *= Math.exp(-7.5 * dt);

    const k = 150;
    const damp = 12.0;
    const acc = -k * g.bounceOffset - damp * g.bounceVel;
    g.bounceVel += acc * dt;
    g.bounceOffset += g.bounceVel * dt;

    for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
      const p = g.smoke[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy *= Math.exp(-0.9 * dt);
    }
    stepFireworks(dt);
  }

  function stepStadium(dt) {
    const st = state.stadium;
    const t = st.truck;
    const isFreeSmash = state.activeScene === 'free-smash';
    const isLogoHunt = state.activeScene === 'logo-hunt';

    st.time += dt;
    st.jumpCooldown = Math.max(0, st.jumpCooldown - dt);
    st.crowdBoostTimer = Math.max(0, st.crowdBoostTimer - dt);
    st.hornPulse = Math.max(0, st.hornPulse - dt * 2.2);

    const crowdSpeed = st.crowdBoostTimer > 0 ? 11.5 : 6.2;
    st.crowdPhase += dt * crowdSpeed;

    if (inputs.nitro) {
      t.nitro = 1.0;
      st.nitroFxCooldown -= dt;
      if (st.nitroFxCooldown <= 0) {
        st.nitroFxCooldown = 0.45;
        spawnFireworkBurst(t.x, t.y + 7.2, t.z - 4.0, 22);
      }
    } else {
      t.nitro = Math.max(0.15, t.nitro - dt * 0.65);
    }

    const steerInput = (inputs.right ? 1 : 0) - (inputs.left ? 1 : 0);
    const turnRate = (inputs.go || Math.abs(t.speed) > 1.5) ? 2.15 : 1.45;
    t.heading = wrapAngle(t.heading + steerInput * turnRate * dt);

    const targetSpeed = inputs.nitro ? 21.5 : inputs.go ? 13.8 : 0;
    if (targetSpeed > t.speed) {
      t.speed = Math.min(targetSpeed, t.speed + 26.0 * dt);
    } else {
      t.speed = Math.max(targetSpeed, t.speed - 16.0 * dt);
    }

    t.vx = Math.cos(t.heading) * t.speed;
    t.vz = Math.sin(t.heading) * t.speed;
    t.x += t.vx * dt;
    t.z += t.vz * dt;
    t.wheelAngle += (Math.abs(t.speed) * dt) / 0.95;

    const distFromCenter = Math.hypot(t.x, t.z);
    if (distFromCenter > ARENA_RADIUS - 2.4 && t.speed > 1.0) {
      const radialAngle = Math.atan2(t.z, t.x);
      const inwardAngle = wrapAngle(radialAngle + Math.PI);
      const diff = wrapAngle(inwardAngle - t.heading);
      const pull = clamp((distFromCenter - (ARENA_RADIUS - 2.4)) / 2.4, 0, 1);
      t.heading = wrapAngle(t.heading + diff * pull * 3.4 * dt);
    }
    if (distFromCenter > ARENA_RADIUS) {
      const scale = ARENA_RADIUS / distFromCenter;
      t.x *= scale;
      t.z *= scale;
      t.springVel = Math.max(t.springVel, 2.4);
    }

    const prevY = t.y;
    const { rampSurfaceY, rampSlopePitch } = computeRampHeight(t.x, t.z, t.heading);
    if (t.onGround && rampSurfaceY > 1.45 && Math.abs(t.speed) > 5.0) {
      t.vy = 10.2;
      t.onGround = false;
      t.nitro = 1.0;
      t.springVel = -3.8;
      spawnFireworkBurst(t.x, t.y + 6.8, t.z - 3.5, 28);
      emit('rampLaunch', { x: t.x, y: t.y, z: t.z });
    }

    if (!t.onGround) {
      t.vy -= 22.0 * dt;
      t.y += t.vy * dt;
      if (t.y <= rampSurfaceY) {
        t.y = rampSurfaceY;
        t.springVel = Math.min(-2.8, t.vy * 0.48);
        t.vy = 0;
        t.onGround = true;
      }
    } else {
      if (prevY > 0.3 && rampSurfaceY === 0 && Math.abs(t.speed) > 5.0) {
        t.vy = 6.2;
        t.onGround = false;
      } else {
        t.y = rampSurfaceY;
      }
    }

    const springK = 140;
    const springDamp = 13.5;
    const springAcc = -springK * t.springOffset - springDamp * t.springVel;
    t.springVel += springAcc * dt;
    t.springOffset += t.springVel * dt;

    // Auto-righting upright stability (especially important for Gal modes)
    const airPitch = t.onGround
      ? rampSlopePitch
      : clamp(t.vy * 0.042, -0.42, 0.42);
    t.pitch = clamp(t.pitch + (airPitch - t.pitch) * Math.min(1, dt * 12), -0.48, 0.48);
    const targetRoll = -steerInput * clamp(t.speed / 15, 0, 1) * 0.16;
    t.roll = clamp(t.roll + (targetRoll - t.roll) * Math.min(1, dt * 10), -0.22, 0.22);

    if (isLogoHunt) {
      const lh = state.logoHunt;
      lh.hintPulse = Math.max(0, lh.hintPulse - dt * 1.4);

      if (lh.roundCelebrateTimer > 0) {
        lh.roundCelebrateTimer -= dt;
        if (lh.roundCelebrateTimer <= 0) {
          lh.roundCelebrateTimer = 0;
          lh.round += 1;
          setupLogoHuntRound(lh.worldRef);
          emit('logoHuntNextRound', {
            round: lh.round,
            roundsCompleted: lh.roundsCompleted,
            targetMakerId: lh.targetMakerId,
          });
        }
      } else {
        for (let i = 0; i < lh.targets.length; i++) {
          const tgt = lh.targets[i];
          if (tgt.crushed) {
            tgt.respawnTimer -= dt;
            if (tgt.respawnTimer <= 0) tgt.crushed = false;
            continue;
          }
          const dist = Math.hypot(t.x - tgt.x, t.z - tgt.z);
          if (dist < 2.85 && t.y < 5.5) {
            tgt.crushed = true;
            tgt.respawnTimer = 2.4;
            st.crushCount += 1;
            st.crushSeq += 1;
            lh.totalSmashes += 1;
            t.springVel = 5.0;

            if (tgt.isTarget) {
              lh.roundsCompleted += 1;
              lh.roundCelebrateTimer = 1.1;
              st.crowdBoostTimer = 3.0;
              spawnFireworkBurst(tgt.x, 6.2, tgt.z - 1.5, 36);
              spawnFireworkBurst(-6.5, 8.2, -5.5, 34);
              spawnFireworkBurst(6.5, 8.2, -5.5, 34);
              emit('logoHuntWin', {
                round: lh.round,
                roundsCompleted: lh.roundsCompleted,
                makerId: tgt.makerId,
                carIndex: i,
                seq: st.crushSeq,
              });
              break;
            } else {
              // Any smash scores in Gal's Logo Hunt — zero fail state, zero penalty!
              spawnFireworkBurst(tgt.x, 5.4, tgt.z - 1.5, 24);
              emit('crush', {
                carIndex: i,
                crushCount: st.crushCount,
                seq: st.crushSeq,
                makerId: tgt.makerId,
                isTarget: false,
              });
            }
          }
        }
      }
    } else {
      // Standard Stadium & Free-Smash crushable cars (faster respawn in Free-Smash)
      const respawnSec = isFreeSmash ? 2.0 : 3.5;
      for (let i = 0; i < st.cars.length; i++) {
        const c = st.cars[i];
        if (c.crush > 0) {
          c.respawnTimer -= dt;
          if (c.respawnTimer <= 0) {
            c.crush = 0;
          }
        } else {
          const dist = Math.hypot(t.x - c.x, t.z - c.z);
          if (dist < 2.45 && t.y < 2.6) {
            c.crush = 1;
            c.respawnTimer = respawnSec;
            st.crushCount += 1;
            st.crushSeq += 1;
            if (state.activeScene === 'stadium' && state.worldCup.active && !state.worldCup.finished) {
              state.worldCup.showCrushes += 1;
              state.worldCup.score += 100;
            }
            t.springVel = 4.6;
            spawnFireworkBurst(c.x, 5.4, c.z - 2.0, isFreeSmash ? 32 : 26);
            emit('crush', { carIndex: i, crushCount: st.crushCount, seq: st.crushSeq });
          }
        }
      }
    }

    // Daniel's 90-second World Cup timer & drive-through Geo Gates (strictly stadium mode only)
    if (state.activeScene === 'stadium' && state.worldCup.active && !state.worldCup.paused && !state.worldCup.finished) {
      const wc = state.worldCup;
      if (!state.benchMode) {
        wc.timeRemaining = Math.max(0, wc.timeRemaining - dt);
        if (wc.timeRemaining <= 0) {
          finishWorldCupShow();
        }
      }
      if (!wc.finished) {
        if (wc.gateCooldown > 0) wc.gateCooldown = Math.max(0, wc.gateCooldown - dt);
        if (wc.gateState === 'celebrate') {
          wc.celebrateTimer -= dt;
          if (wc.celebrateTimer <= 0) {
            wc.celebrateTimer = 0;
            wc.gateIndex += 1;
            syncCurrentGateArches();
            emit('geoGateNext', { gateIndex: wc.gateIndex, done: wc.gateState === 'done' });
          }
        } else if (wc.gateState === 'active' && wc.gateCooldown <= 0 && !state.benchMode) {
          const activeQ = getActiveGeoGate();
          if (activeQ) {
            for (let i = 0; i < wc.arches.length; i++) {
              const arch = wc.arches[i];
              if (arch.status !== 'open') continue;
              const dx = Math.abs(t.x - arch.x);
              const dz = Math.abs(t.z - arch.z);
              if (dx < 2.6 && dz < 2.15 && t.y < 5.2) {
                wc.gateCooldown = 0.55;
                emit('geoGateDriveThrough', {
                  gateId: activeQ.gateId,
                  choiceId: arch.choiceId,
                  slotIndex: i,
                  isCorrect: arch.isCorrect,
                  hint: activeQ.hint,
                });
                break;
              }
            }
          }
        }
      }
    }

    stepFireworks(dt);
  }

  function stepBenchAutopilot(dt) {
    if (!state.benchMode) return;
    state.benchTimer += dt;

    if (state.benchScene === 'garage') {
      state.garage.turntableAngle = wrapAngle(state.garage.turntableAngle + dt * 0.85);
      if (Math.floor(state.benchTimer / 1.4) !== Math.floor((state.benchTimer - dt) / 1.4)) {
        triggerGarageRev();
      }
      return;
    }

    if (state.benchScene === 'logo-hunt') {
      const target = state.logoHunt.targets.find((tgt) => tgt.isTarget && !tgt.crushed);
      inputs.go = true;
      inputs.nitro = Math.sin(state.benchTimer * 1.4) > 0.45;
      if (target) {
        const desired = Math.atan2(target.z - state.stadium.truck.z, target.x - state.stadium.truck.x);
        const diff = wrapAngle(desired - state.stadium.truck.heading);
        inputs.right = diff > 0.12;
        inputs.left = diff < -0.12;
      } else {
        inputs.left = false;
        inputs.right = false;
      }
      return;
    }

    if (state.benchScene === 'default' && state.activeScene === 'globe') {
      state.globe.zoom = 1.0 + Math.sin(state.elapsedSec * 1.4) * 0.14;
      if (state.elapsedSec >= BENCH_GLOBE_SEC && state.benchCountry) {
        enterCountry(state.benchCountry, state.benchWorld, 77);
      }
      return;
    }

    // Stadium / Free-Smash driving autopilot
    const st = state.stadium;
    inputs.go = true;
    inputs.nitro = Math.sin(st.time * 1.6) > 0.35;
    inputs.left = Math.sin(st.time * 0.85) > 0.25;
    inputs.right = !inputs.left && Math.sin(st.time * 0.85) < -0.25;
    if (Math.floor(st.time * 0.8) !== Math.floor((st.time - dt) * 0.8)) {
      triggerJump();
    }
  }

  function step(rawDtSec) {
    const dt = clamp(rawDtSec, 0.0001, 0.05);
    state.elapsedSec += dt;
    if (state.benchMode) {
      stepBenchAutopilot(dt);
    }
    if (state.activeScene === 'globe') {
      stepGlobe(dt);
    } else if (state.activeScene === 'garage') {
      stepGarage(dt);
    } else {
      stepStadium(dt);
    }
    return state;
  }

  return {
    state,
    inputs,
    hydrateProgress,
    dragGlobe,
    zoomGlobe,
    setZoom,
    setGlobeView,
    focusCountry,
    triggerSpectacle,
    enterCountry,
    enterFreeSmash,
    enterLogoHunt,
    pulseLogoHuntHint,
    enterGarage,
    dragGarage,
    triggerGarageRev,
    selectGarageMaker,
    returnToGlobe,
    setInputs,
    triggerJump,
    triggerNitroBurst,
    triggerHorn,
    spawnFireworkBurst,
    getActiveGeoGate,
    resolveGeoGateOutcome,
    retryGeoGate,
    skipGeoGate,
    setWorldCupPaused,
    finishWorldCupShow,
    advanceWorldCupTime,
    startBenchRun,
    step,
  };
}
