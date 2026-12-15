import * as THREE from '../vendor/three.module.min.js';
import {
  PLANET_R,
  DEG,
  TWO_PI,
  getCourse,
  sampleCourse,
  evaluateCourseElevation,
  getCaveFactor,
  getPlanetFrameQuat,
  wrapAngle,
} from './track.js';
import { BIOMES, DEFAULT_BIOME_INDEX, TIME_ORDER } from './biomes.js';
import { stepRiderPhysics, getWorldJumpBudget } from './sim.js';
import { createTextureLibrary, createStudioEnvMap } from './textures.js';
import { VehicleRig } from './vehicles.js';
import { PlanetWorld } from './world.js';
import { CollectiblesSystem } from './collectibles.js';
import { CameraController, CAM_STATES } from './camera.js';
import { AudioEngine } from './audio.js';
import { HudUI } from './hud-ui.js';

const STORAGE_KEY = 'tiny-planet-ride-v4';
const showFpsOverlay = new URLSearchParams(window.location.search).get('fps') === '1';

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveState(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

const saved = loadSavedState() || {};
const startAngle = 8 * DEG;

const state = {
  moodIndex: Math.max(0, TIME_ORDER.indexOf(saved.mood || 'day')),
  muted: !!saved.muted,
  biomeIndex: DEFAULT_BIOME_INDEX, // Starts on Earth!
  stars: 0,
  laps: 0,
  angle: startAngle,
  heightAboveR: evaluateCourseElevation(DEFAULT_BIOME_INDEX, startAngle),
  vy: 0,
  isAirborne: false,
  flipAngle: 0,
  flippedThisAir: false,
  isHoldingJump: false,
  airHoldTime: 0,
  jumpBufferTimer: 0,
  coyoteTimer: 0,
  lastRampLip: null,
  lastRampSuperUsed: false,
  perfectLaunchPrimed: null,
  lastJumpQuality: 'none',
  perfectAirTimer: 0,
  caveFlipTimer: 0,
  superSlowMoTimer: 0,
  boostTimer: 0,
  celebrationTimer: 0,
  springCooldown: 0,
  suspOffset: 0,
  suspVel: 0,
  pitch: 0,
  lastClackAngle: -1,
  lastSplashTime: -10,
  caveBatsScattered: false,
  lastSpeedMult: 1.0,
  // Continuous 3D Space Transition state (hands off smoothly out of & back into ACTION_CHASE)
  spaceJump: {
    active: false,
    progress: 0,
    duration: 2.6,
    fromBiome: DEFAULT_BIOME_INDEX,
    toBiome: (DEFAULT_BIOME_INDEX + 1) % BIOMES.length,
    swapped: false,
    startWorldPos: new THREE.Vector3(),
  },
};

function persist() {
  saveState({
    mood: TIME_ORDER[state.moodIndex],
    muted: state.muted,
  });
}

// Renderer, PMREM Studio Env & LRU-Cached Procedural PBR Textures
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
let currentDpr = Math.min(window.devicePixelRatio || 1, 1.5);
renderer.setPixelRatio(currentDpr);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const textures = createTextureLibrary();
const studioEnvMap = createStudioEnvMap(renderer);

const scene = new THREE.Scene();
scene.environment = studioEnvMap;

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.25, 380);

const world = new PlanetWorld(scene, textures);
world.setTimeMood(TIME_ORDER[state.moodIndex]);

const vehicle = new VehicleRig(textures);
scene.add(vehicle.group);
scene.add(vehicle.shadowMesh);

const collectibles = new CollectiblesSystem(scene, world.planetGroup);
collectibles.setCourse(DEFAULT_BIOME_INDEX);

const camCtrl = new CameraController(camera);
const audio = new AudioEngine();
audio.setMuted(state.muted);

function syncUI() {
  hudUI.syncState(
    TIME_ORDER[state.moodIndex],
    state.muted,
    state.biomeIndex,
    state.stars
  );
}

function applyCourseImmediate(idx, showArrival = false) {
  state.biomeIndex = ((idx % BIOMES.length) + BIOMES.length) % BIOMES.length;
  world.setBiome(state.biomeIndex);
  world.portalPrimed = false;
  collectibles.setCourse(state.biomeIndex);
  collectibles.resetLapCollectibles();
  world.resetProps();
  hudUI.setFactOpen(false);
  syncUI();
  if (showArrival) {
    hudUI.showArrivalPop(state.biomeIndex, 2400);
  }
}

function beginSpaceJump(targetBiomeIdx) {
  const nextIdx = ((targetBiomeIdx % BIOMES.length) + BIOMES.length) % BIOMES.length;
  if (state.spaceJump.active) return;

  hudUI.setPickerOpen(false);
  hudUI.setFactOpen(false);
  hudUI.hideArrivalPop();

  state.spaceJump.active = true;
  state.spaceJump.progress = 0;
  state.spaceJump.fromBiome = state.biomeIndex;
  state.spaceJump.toBiome = nextIdx;
  state.spaceJump.swapped = false;
  state.spaceJump.startWorldPos.copy(vehicle.group.position);

  state.isAirborne = true;
  state.caveFlipTimer = 0;
  state.superSlowMoTimer = 0;
  state.perfectLaunchPrimed = null;
  state.flipAngle = 0;
  audio.playSpaceLaunch();
}

const hudUI = new HudUI({
  onCycleMood: () => {
    audio.unlock();
    state.moodIndex = (state.moodIndex + 1) % TIME_ORDER.length;
    world.setTimeMood(TIME_ORDER[state.moodIndex]);
    audio.playUiPop();
    persist();
    syncUI();
  },
  onToggleMute: () => {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
    if (!state.muted) {
      audio.unlock();
      audio.playUiPop();
    }
    persist();
    syncUI();
  },
  onToggleFact: () => {
    audio.unlock();
    audio.playUiPop();
  },
  onSelectStage: (idx) => {
    audio.unlock();
    if (idx === state.biomeIndex) {
      hudUI.showArrivalPop(state.biomeIndex, 1800);
      return;
    }
    beginSpaceJump(idx);
  },
  onHorn: () => {
    audio.playHorn();
    vehicle.triggerHornBounce();
    world.scatterBirds();
    if (getCaveFactor(state.biomeIndex, state.angle) > 0.2) {
      world.scatterCaveBats();
      audio.playBatChirp();
    }
    const wp = vehicle.group.position;
    collectibles.spawnBurst(wp.x, wp.y + 0.6, wp.z, 8, ['#e2e8f0', '#ffffff', '#ffd23f'], 3.8, 0.85, 0.45, 1.5);
  },
});

hudUI.setFpsVisible(showFpsOverlay);

function finishSpaceJumpImmediate() {
  if (!state.spaceJump.active) return;
  if (!state.spaceJump.swapped) {
    applyCourseImmediate(state.spaceJump.toBiome, false);
  }
  state.spaceJump.active = false;
  state.spaceJump.progress = 1;
  world.planetGroup.position.set(0, 0, 0);
  world.planetGroup.scale.setScalar(1);
  state.angle = 8 * DEG;
  state.heightAboveR = evaluateCourseElevation(state.biomeIndex, state.angle);
  state.vy = 0;
  state.isAirborne = false;
  state.flipAngle = 0;
  syncUI();
}

function addStars(n) {
  const prevBucket = Math.floor(state.stars / 10);
  state.stars += n;
  const newBucket = Math.floor(state.stars / 10);
  if (newBucket > prevBucket && state.stars > 0) {
    state.celebrationTimer = 4.0;
    audio.playCelebration();
    if (getCaveFactor(state.biomeIndex, state.angle) < 0.35) {
      const wp = vehicle.group.position;
      collectibles.spawnBurst(wp.x, wp.y + 1.4, wp.z, 26, ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#b5179e'], 7.6, 1.0, 0.95, -5.0);
    }
  } else {
    audio.playStarPickup(state.stars);
  }
  syncUI();
}

syncUI();

function handleResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camCtrl.setAspect(w / Math.max(1, h));
}
window.addEventListener('resize', handleResize);
handleResize();

let activePointerId = null;
let spaceDown = false;

function onJumpPress() {
  audio.unlock();
  if (hudUI.pickerOpen) {
    hudUI.setPickerOpen(false);
    return;
  }
  state.isHoldingJump = true;
  state.jumpBufferTimer = 0.16;
}

function onJumpRelease() {
  state.isHoldingJump = false;
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  if (hudUI.pickerOpen) {
    hudUI.setPickerOpen(false);
    return;
  }
  if (activePointerId !== null) return;
  activePointerId = e.pointerId;
  onJumpPress();
});

const endPointer = (e) => {
  if (activePointerId === e.pointerId) {
    activePointerId = null;
    onJumpRelease();
  }
};
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat && !spaceDown) {
      spaceDown = true;
      onJumpPress();
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    spaceDown = false;
    onJumpRelease();
  }
});

window.addEventListener('contextmenu', (e) => e.preventDefault());

let prevTime = performance.now();
let simTime = 0;
let emaFrameMs = 16.6;
let slowFrames = 0;
let customCameraOverride = false;

const _basis = new THREE.Matrix4();
const _localQuat = new THREE.Quaternion();
const _leanQuat = new THREE.Quaternion();
const _planetQuat = new THREE.Quaternion();
const _worldPos = new THREE.Vector3();
const _worldGround = new THREE.Vector3();
const _worldFwd = new THREE.Vector3();
const _worldUp = new THREE.Vector3();
const _worldRight = new THREE.Vector3();

function stepSimulation(rawDt) {
  const clampedDt = Math.min(0.05, Math.max(0.001, rawDt));

  let timeScale = 1.0;
  if (state.spaceJump.active) {
    timeScale = 0.72;
  } else if (state.caveFlipTimer > 0) {
    state.caveFlipTimer = Math.max(0, state.caveFlipTimer - clampedDt);
    const p = 1 - state.caveFlipTimer / 0.78;
    timeScale = 1.0 - 0.55 * Math.sin(p * Math.PI);
  } else if (state.superSlowMoTimer > 0) {
    state.superSlowMoTimer = Math.max(0, state.superSlowMoTimer - clampedDt);
    const p = 1 - state.superSlowMoTimer / 0.22;
    timeScale = 1.0 - 0.35 * Math.sin(p * Math.PI);
  }

  const dt = clampedDt * timeScale;
  simTime += dt;

  const biome = BIOMES[state.biomeIndex];
  const course = getCourse(state.biomeIndex);
  const caveFactor = state.spaceJump.active ? 0 : getCaveFactor(course, state.angle);

  // 1) Continuous 3D Space Transition (smoothly hands off from & back into ACTION_CHASE!)
  if (state.spaceJump.active) {
    const sj = state.spaceJump;
    sj.progress = Math.min(1, sj.progress + clampedDt / sj.duration);
    const p = sj.progress;

    // Mid-flight handoff at p >= 0.5: swap world, update stage-name HUD badge & show arrival banner together!
    if (p >= 0.5 && !sj.swapped) {
      sj.swapped = true;
      applyCourseImmediate(sj.toBiome, false);
      hudUI.showArrivalPop(state.biomeIndex, 2600);
      state.angle = 8 * DEG;
    }

    if (!sj.swapped) {
      const k = p / 0.5;
      const ease = k * k * (3 - 2 * k);
      world.planetGroup.position.set(-28 * ease, -14 * ease, -6 * ease);
      world.planetGroup.scale.setScalar(1.0 - 0.48 * ease);
    } else {
      const k = 1 - (p - 0.5) / 0.5;
      const ease = k * k * (3 - 2 * k);
      world.planetGroup.position.set(24 * ease, -8 * ease, -2 * ease);
      world.planetGroup.scale.setScalar(1.0 - 0.34 * ease);
    }

    _planetQuat.copy(getPlanetFrameQuat(state.biomeIndex, state.angle));
    const samp = sampleCourse(state.biomeIndex, state.angle);
    const landPos = samp.U.clone().multiplyScalar(PLANET_R + samp.elev);

    const arcY = Math.sin(p * Math.PI) * 14.5;
    const arcX = Math.sin(p * Math.PI) * 3.5;
    _worldPos.set(arcX, PLANET_R + 1.2 + arcY, 0);
    _worldGround.copy(landPos).applyQuaternion(_planetQuat).add(world.planetGroup.position);
    _worldFwd.set(1, Math.cos(p * Math.PI) * 0.42, 0).normalize();
    _worldUp.set(0, 1, 0);
    _worldRight.set(0, 0, 1);

    state.flipAngle = p * TWO_PI * 2;
    state.pitch = Math.cos(p * Math.PI) * 0.38;
    state.heightAboveR = samp.elev + arcY;

    collectibles.spawnRocketTrail(_worldPos, _worldFwd);

    if (sj.progress >= 1.0) {
      sj.active = false;
      world.planetGroup.position.set(0, 0, 0);
      world.planetGroup.scale.setScalar(1);
      state.angle = 8 * DEG;
      state.heightAboveR = evaluateCourseElevation(state.biomeIndex, state.angle);
      state.vy = 0;
      state.isAirborne = false;
      state.flipAngle = 0;
      state.suspVel = -5.8;

      const landSamp = sampleCourse(state.biomeIndex, state.angle);
      const lq = getPlanetFrameQuat(state.biomeIndex, state.angle);
      const lwp = landSamp.U.clone().multiplyScalar(PLANET_R + landSamp.elev).applyQuaternion(lq);
      const lwu = landSamp.U_banked.clone().applyQuaternion(lq);
      world.triggerSplashdownShockwave(lwp, lwu, BIOMES[state.biomeIndex].portalColor);
      audio.playPlanetSplashdown();
      collectibles.spawnBurst(lwp.x, lwp.y + 0.6, lwp.z, 26, ['#3ef5c5', '#ffd426', '#ffffff', '#ff7ae6'], 7.8, 1.15, 0.85, -5.0);
      syncUI();
    }

    vehicle.group.position.copy(_worldPos);
    vehicle.group.quaternion.identity();
    vehicle.updateContactShadow(_worldGround, _worldUp, 10, true);
    vehicle.update(dt, 10.5, true, state.pitch, 0, 1.0, 0.0, simTime, state.flipAngle, {
      perfectAirTimer: 0.5,
    });

    collectibles.update(dt, simTime, state.angle, state.heightAboveR, _worldPos, false, true);
    const targetBiome = BIOMES[sj.toBiome];
    world.update(dt, simTime, _planetQuat, 0, camera.position, _worldPos, {
      active: true,
      progress: sj.progress,
      showPreview: !sj.swapped,
      targetBiome,
    }, state.angle);
    if (!customCameraOverride) {
      camCtrl.update(clampedDt, {
        angle: state.angle,
        courseIndex: state.biomeIndex,
        isAirborne: true,
        isCaveFlip: false,
        isSpaceJump: true,
        spaceJumpProgress: sj.progress,
        vehicleWorldPos: _worldPos,
        vehicleGroundPos: _worldGround,
        vehicleForward: _worldFwd,
        vehicleUp: _worldUp,
        vehicleRight: _worldRight,
        bank: 0,
        jumpHeight: arcY,
        speedMult: 1.25,
        planetPos: world.planetGroup.position,
        time: simTime,
      });
    }
    return;
  }

  // 2) Normal Grounded Action-Cam Riding
  world.planetGroup.position.set(0, 0, 0);
  world.planetGroup.scale.setScalar(1);

  const simRes = stepRiderPhysics(
    state,
    clampedDt,
    dt,
    { isHoldingJump: state.isHoldingJump },
    { portalPrimed: world.portalPrimed, enableCaveCeilingGuard: true }
  );
  const ev = simRes.events;
  state.lastSpeedMult = simRes.speedMult;

  if (ev.spaceLaunch) {
    beginSpaceJump((state.biomeIndex + 1) % BIOMES.length);
    return;
  }

  if (ev.lapCompleted) {
    collectibles.resetLapCollectibles();
    world.resetProps();
    state.caveBatsScattered = false;
    if (!world.portalPrimed && state.laps >= 1) {
      world.portalPrimed = true;
    }
  }

  if (course.cave && !state.caveBatsScattered && state.angle >= course.cave.start && state.angle <= course.cave.start + 10 * DEG) {
    state.caveBatsScattered = true;
    world.scatterCaveBats();
    audio.playBatChirp();
  }

  const wpNow = vehicle.group.position;
  if (ev.jumpPrimed) {
    state.suspVel = -2.4;
    audio.playPrimeTick();
    collectibles.spawnBurst(wpNow.x, wpNow.y + 0.15, wpNow.z, 6, ['#7dff47', '#ffe033'], 3.2, 0.75, 0.35, -3.5);
  }
  if (ev.perfectJumped) {
    state.suspVel = 4.6;
    audio.playPerfectJump();
    if (ev.caveExitFlip) audio.playFlipWhoosh();
    collectibles.spawnPerfectJumpBurst(wpNow);
    world.triggerSplashdownShockwave(wpNow, _worldUp, '#ffe033');
    if (caveFactor > 0.25) { world.scatterCaveBats(); audio.playBatChirp(); }
  } else if (ev.okayJumped) {
    state.suspVel = 3.2;
    audio.playOkayJump();
    collectibles.spawnOkayJumpPuff(wpNow);
    if (caveFactor > 0.25) { world.scatterCaveBats(); audio.playBatChirp(); }
  } else if (ev.jumped) {
    state.suspVel = 3.8;
    audio.playJump();
    collectibles.spawnOkayJumpPuff(wpNow);
    if (caveFactor > 0.25) { world.scatterCaveBats(); audio.playBatChirp(); }
  }
  if (ev.flipStarted) {
    audio.playFlipWhoosh();
  }
  if (ev.springBounced) {
    state.suspVel = 5.2;
    audio.playJump();
    const sCols = ev.springKind === 'magmaPlume' ? ['#ff5900', '#ffe047', '#ff922b']
      : ev.springKind === 'saltSpring' ? ['#e0fbff', '#ffffff', '#66f0ff']
      : ev.springKind === 'craterBounce' ? ['#ff9248', '#d9a484', '#ffffff']
      : ['#ffd43b', '#38bdf8', '#ffffff'];
    collectibles.spawnBurst(wpNow.x, wpNow.y + 0.2, wpNow.z, 14, sCols, 5.4, 1.0, 0.55, -5.0);
  }
  if (ev.speedZoneKind && Math.random() < dt * 26) {
    const zCol = ev.speedZoneKind === 'solarWind' ? '#ffe047'
      : ev.speedZoneKind === 'supersonicWind' ? '#73e8ff'
      : ev.speedZoneKind === 'magneticPulse' ? '#3ef59e'
      : ev.speedZoneKind === 'warpSlingshot' ? '#ff9e2c'
      : ev.speedZoneKind === 'pulsarSurge' ? '#38f2ff'
      : ev.speedZoneKind === 'spinSurge' ? '#f472b6'
      : ev.speedZoneKind === 'retrogradeWind' ? '#6ee7d8'
      : ev.speedZoneKind === 'grooveSprint' ? '#ff9248'
      : '#c2f7ff';
    collectibles.spawnParticle(
      wpNow.x + (Math.random() - 0.5) * 1.4,
      wpNow.y + 0.35 + Math.random() * 0.8,
      wpNow.z + (Math.random() - 0.5) * 1.6,
      -_worldFwd.x * 6.5, 0.4, -_worldFwd.z * 6.5,
      zCol, 0.78, 0.36, 0
    );
  }
  if (ev.updraftKind && Math.random() < dt * 28) {
    const uCol = ev.updraftKind === 'cryoGeyser' || ev.updraftKind === 'cometJet' ? '#99f0ff'
      : ev.updraftKind === 'nitrogenGeyser' ? '#6ee7d8'
      : ev.updraftKind === 'magneticLift' ? '#38f2ff'
      : ev.updraftKind === 'nebulaLift' ? '#f472b6'
      : ev.updraftKind === 'cycloneVortex' ? '#ff7b3a'
      : '#ffd43b';
    collectibles.spawnParticle(
      wpNow.x + (Math.random() - 0.5) * 1.8,
      wpNow.y - 0.3,
      wpNow.z + (Math.random() - 0.5) * 1.8,
      (Math.random() - 0.5) * 1.2, 5.6 + Math.random() * 2.2, (Math.random() - 0.5) * 1.2,
      uCol, 0.82, 0.55, 0
    );
  }
  if (ev.hazardKind && !state.isAirborne && Math.random() < dt * 16) {
    state.suspVel += (Math.random() - 0.5) * (ev.hazardRumble || 0.25) * 8.0;
    const hCol = ev.hazardKind === 'dustDevil' ? '#e88b58'
      : ev.hazardKind === 'mudBog' ? '#6b4024'
      : ev.hazardKind === 'magmaTremor' ? '#ff5900'
      : ev.hazardKind === 'cryoJet' ? '#99f0ff'
      : '#f5be6b';
    collectibles.spawnParticle(
      wpNow.x + (Math.random() - 0.5) * 1.4,
      wpNow.y + 0.15,
      wpNow.z + (Math.random() - 0.5) * 1.4,
      (Math.random() - 0.5) * 3.0, 2.5 + Math.random() * 2.0, (Math.random() - 0.5) * 3.0,
      hCol, 0.85, 0.52, -4.5
    );
  }

  // Golden sparkle trail during PERFECT jump arcs or flips!
  if (state.isAirborne && (state.perfectAirTimer > 0.12 || state.isHoldingJump || state.caveFlipTimer > 0)) {
    if (Math.random() < 0.65) {
      collectibles.spawnParticle(
        wpNow.x + (Math.random() - 0.5) * 0.5,
        wpNow.y + 0.35,
        wpNow.z + (Math.random() - 0.5) * 0.4,
        -1.2, -0.3, (Math.random() - 0.5) * 0.5,
        state.perfectAirTimer > 0.12 ? '#7dff47' : '#ffe047',
        0.85, 0.42, -1.5
      );
    }
  }

  const sz = course.splashZone;
  const inSplash = sz && state.angle >= sz.start && state.angle <= sz.end;

  if (ev.landed) {
    state.suspVel = -Math.min(6.0, ev.impactVy * 0.48);
    audio.playLand(ev.impactVy * 0.075, caveFactor);
    if (inSplash) {
      _triggerSplashVfx(sz.type, 1.3);
    } else {
      collectibles.spawnClayDust(wpNow, biome.trackColor);
    }
  } else if (!state.isAirborne) {
    if (course.bridge && state.angle >= course.bridge.start && state.angle <= course.bridge.end) {
      if (state.lastClackAngle < 0 || Math.abs(state.angle - state.lastClackAngle) > 2.0 * DEG) {
        state.lastClackAngle = state.angle;
        audio.playBridgeClack();
      }
    } else {
      state.lastClackAngle = -1;
    }

    if (inSplash && simTime - state.lastSplashTime > 0.18) {
      state.lastSplashTime = simTime;
      _triggerSplashVfx(sz.type, 1.0);
    }
  }

  const hitInfo = world.checkPropHits(state.angle, state.heightAboveR - simRes.groundH);
  if (hitInfo) {
    audio.playPropSmash(hitInfo.propType);
    collectibles.spawnPropSmash(hitInfo.worldPos, hitInfo.propType);
    state.suspVel = -2.3;
  }

  if (state.celebrationTimer > 0 && caveFactor < 0.35) {
    const rainbow = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#b5179e'];
    const col = rainbow[Math.floor(simTime * 16) % rainbow.length];
    collectibles.spawnParticle(wpNow.x - _worldFwd.x * 0.9, wpNow.y + 0.5, wpNow.z - _worldFwd.z * 0.9, -2.5, 0.4, (Math.random() - 0.5) * 0.6, col, 0.85, 0.45, 0);
    if (Math.random() < 0.10) {
      collectibles.spawnBurst(wpNow.x + 8 + (Math.random() - 0.5) * 8, wpNow.y + 4 + Math.random() * 4, wpNow.z + (Math.random() - 0.5) * 8, 12, rainbow, 6.2, 0.85, 0.75, -4.5);
    }
  }

  if (caveFactor < 0.35) {
    collectibles.spawnAmbientEffect(dt, biome.ambientEffect, wpNow);
  }

  const sampSlope = sampleCourse(course, state.angle);
  const targetPitch = state.isAirborne
    ? Math.max(-0.42, Math.min(0.50, state.vy * 0.044))
    : Math.atan(sampSlope.slope);
  state.pitch += (targetPitch - state.pitch) * Math.min(1, dt * 13);

  audio.updateContinuous(dt, simTime, simRes.speedMult, state.isAirborne, caveFactor);

  // Spring-damper suspension
  const springForce = -185 * state.suspOffset - 16 * state.suspVel;
  state.suspVel += springForce * clampedDt;
  state.suspOffset = Math.max(-0.34, Math.min(0.30, state.suspOffset + state.suspVel * clampedDt));
  const squashScale = 1.0 + state.suspOffset * 0.58;

  // 3D spline world transform
  _planetQuat.copy(getPlanetFrameQuat(course, state.angle));
  const sampNow = sampleCourse(course, state.angle);

  _worldPos.copy(sampNow.U).multiplyScalar(PLANET_R + state.heightAboveR).applyQuaternion(_planetQuat);
  _worldGround.copy(sampNow.U).multiplyScalar(PLANET_R + sampNow.elev).applyQuaternion(_planetQuat);
  _worldFwd.copy(sampNow.T).applyQuaternion(_planetQuat).normalize();
  _worldUp.copy(sampNow.U_banked).applyQuaternion(_planetQuat).normalize();
  _worldRight.copy(sampNow.B_banked).applyQuaternion(_planetQuat).normalize();

  _basis.makeBasis(sampNow.T, sampNow.U_banked, sampNow.B_banked);
  _localQuat.setFromRotationMatrix(_basis);
  _leanQuat.setFromAxisAngle(new THREE.Vector3(1, 0, 0), sampNow.bank * 0.45);
  _localQuat.multiply(_leanQuat);

  vehicle.group.position.copy(_worldPos);
  vehicle.group.quaternion.copy(_planetQuat).multiply(_localQuat);

  const jumpClearance = Math.max(0, state.heightAboveR - sampNow.elev);
  vehicle.updateContactShadow(_worldGround, _worldUp, jumpClearance, false);

  const hlStrength = world.getHeadlightStrength(caveFactor);
  vehicle.update(
    dt, 10.6 * state.lastSpeedMult, state.isAirborne, state.pitch,
    state.suspOffset, squashScale, hlStrength, simTime, state.flipAngle,
    {
      isPrimed: !!state.perfectLaunchPrimed,
      perfectAirTimer: state.perfectAirTimer,
      bank: sampNow.bank,
    }
  );

  if (!customCameraOverride) {
    camCtrl.update(clampedDt, {
      angle: state.angle,
      courseIndex: state.biomeIndex,
      isAirborne: state.isAirborne,
      isCaveFlip: state.caveFlipTimer > 0,
      isSpaceJump: false,
      spaceJumpProgress: 0,
      vehicleWorldPos: _worldPos,
      vehicleGroundPos: _worldGround,
      vehicleForward: _worldFwd,
      vehicleUp: _worldUp,
      vehicleRight: _worldRight,
      bank: sampNow.bank,
      jumpHeight: jumpClearance,
      speedMult: state.lastSpeedMult,
      planetPos: world.planetGroup.position,
      time: simTime,
    });
  }

  const sightlineInfo = {
    cameraPos: camera.position,
    vehicleUp: _worldUp,
    planetQuat: _planetQuat,
    planetPos: world.planetGroup.position,
  };
  const res = collectibles.update(
    dt, simTime, state.angle, state.heightAboveR, _worldPos, biome.snowFlurries, false, sightlineInfo
  );
  if (res.starsCollected > 0) addStars(res.starsCollected);
  if (res.ringTriggered) {
    state.boostTimer = 1.35;
    audio.playBoostRing();
  }

  if (world.campfireAnchor && Math.random() < dt * 10) {
    const worldCamp = world.campfireAnchor.localPos.clone().applyQuaternion(_planetQuat);
    if (worldCamp.y > PLANET_R - 4) {
      collectibles.spawnParticle(
        worldCamp.x, worldCamp.y + 0.35, worldCamp.z,
        (Math.random() - 0.5) * 0.4, 1.6 + Math.random() * 0.9, (Math.random() - 0.5) * 0.4,
        Math.random() > 0.4 ? '#ff8b2b' : '#ffe047', 0.48, 0.85, 0.4
      );
    }
  }

  world.update(dt, simTime, _planetQuat, caveFactor, camera.position, _worldPos, null, state.angle, _worldUp);
}

function _triggerSplashVfx(type, mult = 1.0) {
  if (type === 'mud') {
    audio.playMudSplash();
    collectibles.spawnMudSplash(_worldPos, _worldFwd, Math.round(14 * mult));
  } else if (type === 'water' || type === 'ice') {
    audio.playWaterSpray();
    collectibles.spawnWaterRoosterTail(_worldPos, _worldFwd, type === 'ice' ? '#99f0ff' : '#32f0ea', Math.round(16 * mult));
  } else if (type === 'methane' || type === 'geyser' || type === 'lava') {
    audio.playWaterSpray();
    collectibles.spawnWaterRoosterTail(_worldPos, _worldFwd, type === 'lava' ? '#ff6a1a' : '#ffbe33', Math.round(15 * mult));
  } else if (type === 'dust') {
    collectibles.spawnClayDust(_worldPos, BIOMES[state.biomeIndex].trackColor);
  } else {
    collectibles.spawnWaterRoosterTail(_worldPos, _worldFwd, '#c084fc', Math.round(12 * mult));
  }
}

let fpsFrames = 0;
let fpsLastTime = performance.now();
let measuredFps = 60;

function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = (now - prevTime) / 1000;
  prevTime = now;

  fpsFrames++;
  if (now - fpsLastTime >= 350) {
    measuredFps = Math.round(((fpsFrames * 1000) / (now - fpsLastTime)) * 10) / 10;
    fpsFrames = 0;
    fpsLastTime = now;
    if (showFpsOverlay) {
      hudUI.updateFpsReadout(
        measuredFps,
        emaFrameMs,
        renderer.info.render.calls,
        renderer.info.render.triangles
      );
    }
  }

  const frameMs = rawDt * 1000;
  emaFrameMs = emaFrameMs * 0.92 + frameMs * 0.08;
  if (currentDpr > 1.05 && emaFrameMs > 22) {
    slowFrames++;
    if (slowFrames > 60) {
      currentDpr = 1.0;
      renderer.setPixelRatio(1.0);
    }
  } else {
    slowFrames = 0;
  }

  stepSimulation(rawDt);
  renderer.render(scene, camera);
}

requestAnimationFrame(animate);

function snapCameraToCurrent() {
  customCameraOverride = false;
  const course = getCourse(state.biomeIndex);
  const pq = getPlanetFrameQuat(course, state.angle);
  const samp = sampleCourse(course, state.angle);
  const wp = samp.U.clone().multiplyScalar(PLANET_R + state.heightAboveR).applyQuaternion(pq);
  const gp = samp.U.clone().multiplyScalar(PLANET_R + samp.elev).applyQuaternion(pq);
  const fwd = samp.T.clone().applyQuaternion(pq).normalize();
  const up = samp.U_banked.clone().applyQuaternion(pq).normalize();
  const right = samp.B_banked.clone().applyQuaternion(pq).normalize();
  const nextCam = camCtrl.determineState(state.spaceJump.active);
  camCtrl.snapToState(nextCam, {
    angle: state.angle,
    courseIndex: state.biomeIndex,
    vehicleWorldPos: wp,
    vehicleGroundPos: gp,
    vehicleForward: fwd,
    vehicleUp: up,
    vehicleRight: right,
    bank: samp.bank,
    jumpHeight: Math.max(0, state.heightAboveR - samp.elev),
    speedMult: state.lastSpeedMult,
    planetPos: world.planetGroup.position,
    spaceJumpProgress: state.spaceJump.progress,
  });
}

// Debug / Automated Verification Handle
window.__TPR__ = {
  getBodies: () => BIOMES.map((b, idx) => ({ idx, id: b.id, name: b.name })),
  getStats: () => {
    const caveF = getCaveFactor(state.biomeIndex, state.angle);
    const biome = BIOMES[state.biomeIndex];
    const texStats = textures.getMemoryStats(biome.id);
    const budget = getWorldJumpBudget(state.biomeIndex);
    const fpsEl = document.getElementById('fps-overlay');
    const fpsVisible = !!(fpsEl && !fpsEl.classList.contains('hidden') && fpsEl.offsetParent !== null);
    const factEl = document.getElementById('fact-card');
    const factVisible = !!(factEl && !factEl.classList.contains('hidden'));
    const wOcc = world.getOccludingCounts(camera.position, vehicle.group.position, _worldUp);
    const cOcc = collectibles.getOccludingCounts(camera.position, vehicle.group.position, _worldUp);
    const occludingTotal = wOcc.clouds + wOcc.arches + wOcc.props + cOcc.stars + cOcc.rings;
    return {
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      maxTextureSize: texStats.maxTextureSize,
      perWorldTextureMB: texStats.perWorldTextureMB,
      totalCachedTextureMB: texStats.totalCachedTextureMB,
      gravity: budget.gravity,
      maxJumpHeightAboveR: budget.maxJumpHeightAboveR,
      dpr: currentDpr,
      fps: measuredFps,
      emaFrameMs: Math.round(emaFrameMs * 10) / 10,
      fpsOverlayVisible: fpsVisible,
      angleDeg: Math.round((state.angle / DEG) * 10) / 10,
      stageId: biome.id,
      stageName: biome.name,
      worldShape: biome.worldShape || 'sphere',
      photoAngleDeg: getCourse(state.biomeIndex).photoAngleDeg || 46,
      hudStageName: document.getElementById('stage-name')?.textContent || '',
      stageIndex: state.biomeIndex,
      totalStages: BIOMES.length,
      stars: state.stars,
      cameraState: camCtrl.state,
      pickerOpen: hudUI.pickerOpen,
      factOpen: hudUI.factOpen,
      factVisible,
      funFact: biome.funFact || '',
      timeOfDay: TIME_ORDER[state.moodIndex],
      heightAboveR: Math.round(state.heightAboveR * 100) / 100,
      flipAngle: Math.round(state.flipAngle * 100) / 100,
      caveFactor: Math.round(caveF * 100) / 100,
      headlightStrength: Math.round(world.getHeadlightStrength(caveF) * 100) / 100,
      occludingClouds: wOcc.clouds,
      occludingStars: cOcc.stars,
      occludingRings: cOcc.rings,
      occludingArches: wOcc.arches,
      occludingProps: wOcc.props,
      occludingTotal,
      spaceJumping: state.spaceJump.active,
    };
  },
  setAngleDeg: (deg, snapCam = true) => {
    finishSpaceJumpImmediate();
    customCameraOverride = false;
    state.angle = wrapAngle(deg * DEG);
    state.isAirborne = false;
    state.vy = 0;
    state.flipAngle = 0;
    state.caveFlipTimer = 0;
    state.celebrationTimer = 0;
    state.perfectLaunchPrimed = null;
    collectibles.clearParticles();
    state.heightAboveR = evaluateCourseElevation(state.biomeIndex, state.angle);
    if (snapCam) snapCameraToCurrent();
    stepSimulation(0.016);
    renderer.render(scene, camera);
  },
  setStage: (idxOrId, showArrival = false) => {
    finishSpaceJumpImmediate();
    customCameraOverride = false;
    const idx = typeof idxOrId === 'string'
      ? Math.max(0, BIOMES.findIndex((b) => b.id === idxOrId))
      : idxOrId;
    applyCourseImmediate(idx, showArrival);
    state.angle = 8 * DEG;
    state.heightAboveR = evaluateCourseElevation(state.biomeIndex, state.angle);
    snapCameraToCurrent();
    stepSimulation(0.016);
    renderer.render(scene, camera);
  },
  setTimeOfDay: (mode) => {
    const idx = TIME_ORDER.indexOf(mode);
    if (idx >= 0) {
      state.moodIndex = idx;
      world.setTimeMood(mode);
      syncUI();
      stepSimulation(0.016);
      renderer.render(scene, camera);
    }
  },
  setPickerOpen: (open) => {
    hudUI.setPickerOpen(!!open);
  },
  setFactOpen: (open) => {
    hudUI.setFactOpen(!!open);
  },
  showArrival: (durationMs = 0) => {
    hudUI.showArrivalPop(state.biomeIndex, durationMs);
  },
  hideArrival: () => {
    hudUI.hideArrivalPop();
  },
  poseCloseUpRider: (stageOrId = 'earth', deg = 16) => {
    finishSpaceJumpImmediate();
    hudUI.setPickerOpen(false);
    hudUI.hideArrivalPop();
    const idx = typeof stageOrId === 'string'
      ? Math.max(0, BIOMES.findIndex((b) => b.id === stageOrId))
      : stageOrId;
    applyCourseImmediate(idx, false);
    state.angle = wrapAngle(deg * DEG);
    state.isAirborne = false;
    state.vy = 0;
    state.perfectLaunchPrimed = null;
    collectibles.clearParticles();
    state.heightAboveR = evaluateCourseElevation(state.biomeIndex, state.angle);
    customCameraOverride = true;
    stepSimulation(0.016);
    // Crisp side-rear 3/4 hero close-up showcasing full helmet, goggles, racing suit, suspension forks & spoked wheels!
    const wp = vehicle.group.position;
    camera.fov = 38;
    camera.updateProjectionMatrix();
    camera.position.copy(wp)
      .addScaledVector(_worldFwd, -2.85)
      .addScaledVector(_worldRight, 4.45)
      .addScaledVector(_worldUp, 2.15);
    camera.up.set(0, 1, 0);
    camera.lookAt(wp.clone().addScaledVector(_worldUp, 1.05).addScaledVector(_worldFwd, 0.15));
    renderer.render(scene, camera);
  },
  poseJumpCue: (stageOrId = 'earth', rampIdx = 0) => {
    finishSpaceJumpImmediate();
    hudUI.setPickerOpen(false);
    hudUI.hideArrivalPop();
    customCameraOverride = false;
    const idx = typeof stageOrId === 'string'
      ? Math.max(0, BIOMES.findIndex((b) => b.id === stageOrId))
      : stageOrId;
    applyCourseImmediate(idx, false);
    const c = getCourse(state.biomeIndex);
    const r = c.ramps[rampIdx] || c.ramps[0];
    // Place rider right inside the glowing launch zone approaching the lip with golden chevrons, pulsing green-gold arch, and 3 stars ahead!
    state.angle = wrapAngle(r.lip - 4.5 * DEG);
    state.isAirborne = false;
    state.vy = 0;
    state.perfectLaunchPrimed = r;
    state.heightAboveR = evaluateCourseElevation(state.biomeIndex, state.angle);
    snapCameraToCurrent();
    stepSimulation(0.016);
    renderer.render(scene, camera);
  },
  poseCaveBats: (stageOrId = 'earth', deg = 250) => {
    finishSpaceJumpImmediate();
    hudUI.setPickerOpen(false);
    hudUI.hideArrivalPop();
    customCameraOverride = false;
    const idx = typeof stageOrId === 'string'
      ? Math.max(0, BIOMES.findIndex((b) => b.id === stageOrId))
      : stageOrId;
    applyCourseImmediate(idx, false);
    state.angle = wrapAngle(deg * DEG);
    state.isAirborne = false;
    state.vy = 0;
    state.heightAboveR = evaluateCourseElevation(state.biomeIndex, state.angle);
    snapCameraToCurrent();
    stepSimulation(0.016);
    renderer.render(scene, camera);
  },
  poseSpaceJump: (fromId = 'earth', toId = 'saturn', progress = 0.56) => {
    finishSpaceJumpImmediate();
    hudUI.setPickerOpen(false);
    hudUI.hideArrivalPop();
    customCameraOverride = false;
    const fromIdx = typeof fromId === 'string' ? Math.max(0, BIOMES.findIndex((b) => b.id === fromId)) : fromId;
    const toIdx = typeof toId === 'string' ? Math.max(0, BIOMES.findIndex((b) => b.id === toId)) : toId;
    applyCourseImmediate(fromIdx, false);
    beginSpaceJump(toIdx);
    state.spaceJump.progress = Math.max(0.02, Math.min(0.95, progress));
    if (state.spaceJump.progress >= 0.5) {
      state.spaceJump.swapped = true;
      applyCourseImmediate(toIdx, false);
      hudUI.showArrivalPop(toIdx, 0);
      state.angle = 8 * DEG;
    }
    stepSimulation(0.016);
    snapCameraToCurrent();
    for (let i = 0; i < 4; i++) stepSimulation(0.016);
    renderer.render(scene, camera);
  },
  triggerJump: () => {
    onJumpPress();
    stepSimulation(0.016);
    onJumpRelease();
    renderer.render(scene, camera);
  },
  refreshFpsOverlay: () => {
    if (showFpsOverlay) {
      hudUI.updateFpsReadout(
        measuredFps,
        emaFrameMs,
        renderer.info.render.calls,
        renderer.info.render.triangles
      );
    }
  },
};
