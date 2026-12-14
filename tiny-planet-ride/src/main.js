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
import { createTextureLibrary, createStudioEnvMap } from './textures.js';
import { VehicleRig, DEFAULT_CUSTOMIZATION } from './vehicles.js';
import { PlanetWorld } from './world.js';
import { CollectiblesSystem } from './collectibles.js';
import { CameraController } from './camera.js';
import { AudioEngine } from './audio.js';
import { GarageUI } from './garage-ui.js';

const STORAGE_KEY = 'tiny-planet-ride-v1';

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
const startAngle = 12 * DEG;

const state = {
  customization: { ...DEFAULT_CUSTOMIZATION, ...(saved.customization || {}) },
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
  isHoldingJump: false,
  airHoldTime: 0,
  jumpBufferTimer: 0,
  coyoteTimer: 0,
  lastRampLip: null,
  lastRampSuperUsed: false,
  caveFlipTimer: 0,
  superSlowMoTimer: 0,
  boostTimer: 0,
  celebrationTimer: 0,
  suspOffset: 0,
  suspVel: 0,
  pitch: 0,
  turntableYaw: 0.25,
  garageOpen: false,
  lastClackAngle: -1,
  lastSplashTime: -10,
  caveBatsScattered: false,
  // Continuous 3D Space Transition state
  spaceJump: {
    active: false,
    progress: 0,
    duration: 2.8,
    fromBiome: DEFAULT_BIOME_INDEX,
    toBiome: (DEFAULT_BIOME_INDEX + 1) % BIOMES.length,
    swapped: false,
    startWorldPos: new THREE.Vector3(),
  },
};

function persist() {
  saveState({
    customization: state.customization,
    mood: TIME_ORDER[state.moodIndex],
    muted: state.muted,
  });
}

// Renderer, PMREM Studio Env & Lazy-Cached Procedural PBR Textures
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

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.25, 280);

const world = new PlanetWorld(scene, textures);
world.setTimeMood(TIME_ORDER[state.moodIndex]);

const vehicle = new VehicleRig(textures);
vehicle.rebuild(state.customization);
scene.add(vehicle.group);
scene.add(vehicle.shadowMesh);

const collectibles = new CollectiblesSystem(scene, world.planetGroup);
collectibles.setCourse(DEFAULT_BIOME_INDEX);

const camCtrl = new CameraController(camera);
const audio = new AudioEngine();
audio.setMuted(state.muted);

function syncUI() {
  garageUI.syncState(
    state.customization,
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
  syncUI();
  if (showArrival) {
    garageUI.showArrivalPop(state.biomeIndex, 2400);
  }
}

function beginSpaceJump(targetBiomeIdx) {
  const nextIdx = ((targetBiomeIdx % BIOMES.length) + BIOMES.length) % BIOMES.length;
  if (state.spaceJump.active) return;

  state.garageOpen = false;
  garageUI.setOpen(false);
  garageUI.setPickerOpen(false);
  garageUI.hideArrivalPop();

  state.spaceJump.active = true;
  state.spaceJump.progress = 0;
  state.spaceJump.fromBiome = state.biomeIndex;
  state.spaceJump.toBiome = nextIdx;
  state.spaceJump.swapped = false;
  state.spaceJump.startWorldPos.copy(vehicle.group.position);

  state.isAirborne = true;
  state.caveFlipTimer = 0;
  state.superSlowMoTimer = 0;
  state.flipAngle = 0;
  audio.playSpaceLaunch();
}

const garageUI = new GarageUI({
  onCycleMood: () => {
    audio.unlock();
    state.moodIndex = (state.moodIndex + 1) % TIME_ORDER.length;
    world.setTimeMood(TIME_ORDER[state.moodIndex]);
    audio.playGaragePop();
    persist();
    syncUI();
  },
  onToggleMute: () => {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
    if (!state.muted) {
      audio.unlock();
      audio.playGaragePop();
    }
    persist();
    syncUI();
  },
  onSelectStage: (idx) => {
    audio.unlock();
    if (idx === state.biomeIndex) {
      garageUI.showArrivalPop(state.biomeIndex, 1800);
      return;
    }
    beginSpaceJump(idx);
  },
  onGarageToggle: (open) => {
    audio.unlock();
    if (state.spaceJump.active && open) {
      finishSpaceJumpImmediate();
    }
    state.garageOpen = open;
    if (open) {
      garageUI.hideArrivalPop();
      state.turntableYaw = 0.2;
      state.isAirborne = false;
      state.vy = 0;
      state.flipAngle = 0;
      state.heightAboveR = evaluateCourseElevation(state.biomeIndex, state.angle);
      audio.playGaragePop();
    } else {
      state.suspVel = -3.8;
      audio.playLand(0.7, 0);
    }
  },
  onCustomize: (partial) => {
    audio.unlock();
    state.customization = { ...state.customization, ...partial };
    vehicle.rebuild(state.customization);
    vehicle.triggerHornBounce();
    if (partial.vehicle) {
      audio.playHorn(state.customization.vehicle);
    } else {
      audio.playGaragePop();
    }
    persist();
    syncUI();
  },
  onHorn: () => {
    audio.playHorn(state.customization.vehicle);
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

function finishSpaceJumpImmediate() {
  if (!state.spaceJump.active) return;
  if (!state.spaceJump.swapped) {
    applyCourseImmediate(state.spaceJump.toBiome, false);
  }
  state.spaceJump.active = false;
  state.spaceJump.progress = 1;
  world.planetGroup.position.set(0, 0, 0);
  world.planetGroup.scale.setScalar(1);
  state.angle = 12 * DEG;
  state.heightAboveR = evaluateCourseElevation(state.biomeIndex, state.angle);
  state.vy = 0;
  state.isAirborne = false;
  state.flipAngle = 0;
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
let lastPointerX = 0;
let spaceDown = false;

function onJumpPress() {
  audio.unlock();
  if (garageUI.pickerOpen) {
    garageUI.setPickerOpen(false);
    return;
  }
  if (state.garageOpen) return;
  state.isHoldingJump = true;
  state.jumpBufferTimer = 0.15;
}

function onJumpRelease() {
  state.isHoldingJump = false;
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  if (garageUI.pickerOpen) {
    garageUI.setPickerOpen(false);
    return;
  }
  if (state.garageOpen) {
    activePointerId = e.pointerId;
    lastPointerX = e.clientX;
    canvas._dragMoved = false;
    return;
  }
  if (activePointerId !== null) return;
  activePointerId = e.pointerId;
  onJumpPress();
});

canvas.addEventListener('pointermove', (e) => {
  if (state.garageOpen && activePointerId === e.pointerId) {
    const dx = e.clientX - lastPointerX;
    lastPointerX = e.clientX;
    if (Math.abs(dx) > 2) canvas._dragMoved = true;
    state.turntableYaw += dx * 0.012;
  }
});

const endPointer = (e) => {
  if (activePointerId === e.pointerId) {
    activePointerId = null;
    if (state.garageOpen) {
      if (!canvas._dragMoved) garageUI.setOpen(false);
    } else {
      onJumpRelease();
    }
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

function executeJump(isSuper = false, customVy = null) {
  const baseVy = customVy !== null ? customVy : (isSuper ? 12.2 : 9.4);
  state.vy = baseVy;
  state.isAirborne = true;
  state.airHoldTime = 0;
  state.jumpBufferTimer = 0;
  state.coyoteTimer = 0;
  state.suspVel = 4.4;

  const wp = vehicle.group.position;
  if (isSuper) {
    state.superSlowMoTimer = 0.65;
    audio.playSuperLaunch();
    collectibles.spawnBurst(wp.x, wp.y, wp.z, 12, ['#ffd23f', '#ffffff', '#ff9f1c'], 5.2, 1.0, 0.55, -5.0);
  } else {
    audio.playJump();
    collectibles.spawnBurst(wp.x, wp.y, wp.z, 6, ['#e09f67', '#ffffff'], 3.4, 0.75, 0.45, -5.0);
  }

  if (getCaveFactor(state.biomeIndex, state.angle) > 0.25) {
    world.scatterCaveBats();
    audio.playBatChirp();
  }
}

function triggerCaveExitFlip() {
  state.vy = 13.4;
  state.isAirborne = true;
  state.airHoldTime = 0.25;
  state.caveFlipTimer = 1.45;
  state.suspVel = 5.0;
  audio.playSuperLaunch();
  audio.playFlipWhoosh();
}

let prevTime = performance.now();
let simTime = 0;
let emaFrameMs = 16.6;
let slowFrames = 0;
let flippedThisAir = false;

const _basis = new THREE.Matrix4();
const _localQuat = new THREE.Quaternion();
const _leanQuat = new THREE.Quaternion();
const _yawQuat = new THREE.Quaternion();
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
    const p = 1 - state.caveFlipTimer / 1.45;
    timeScale = 1.0 - 0.70 * Math.sin(p * Math.PI);
  } else if (state.superSlowMoTimer > 0) {
    state.superSlowMoTimer = Math.max(0, state.superSlowMoTimer - clampedDt);
    const p = 1 - state.superSlowMoTimer / 0.65;
    timeScale = 1.0 - 0.58 * Math.sin(p * Math.PI);
  }

  const dt = clampedDt * timeScale;
  simTime += dt;

  const biome = BIOMES[state.biomeIndex];
  const course = getCourse(state.biomeIndex);
  const caveFactor = state.spaceJump.active ? 0 : getCaveFactor(course, state.angle);

  // 1) Continuous 3D Space Transition between celestial bodies
  if (state.spaceJump.active) {
    const sj = state.spaceJump;
    sj.progress = Math.min(1, sj.progress + clampedDt / sj.duration);
    const p = sj.progress;

    // Seamless handoff at exact matching position (15, -10, -8) & scale 0.62!
    if (p >= 0.5 && !sj.swapped) {
      sj.swapped = true;
      applyCourseImmediate(sj.toBiome, false);
      state.angle = 12 * DEG;
    }

    if (!sj.swapped) {
      const k = p / 0.5;
      const ease = k * k * (3 - 2 * k);
      world.planetGroup.position.set(-18 * ease, -4 * ease, -10 * ease);
      world.planetGroup.scale.setScalar(1.0 - 0.50 * ease);
    } else {
      const k = 1 - (p - 0.5) / 0.5;
      const ease = k * k * (3 - 2 * k);
      world.planetGroup.position.set(14 * ease, 3 * ease, -8 * ease);
      world.planetGroup.scale.setScalar(1.0 - 0.36 * ease);
    }

    _planetQuat.copy(getPlanetFrameQuat(state.biomeIndex, state.angle));
    const samp = sampleCourse(state.biomeIndex, state.angle);
    const landPos = samp.U.clone().multiplyScalar(PLANET_R + samp.elev);

    const arcY = Math.sin(p * Math.PI) * 14.5;
    const arcX = Math.sin(p * Math.PI) * 3.2;
    _worldPos.set(arcX, PLANET_R + 1.5 + arcY, 0);
    _worldGround.copy(landPos).applyQuaternion(_planetQuat).add(world.planetGroup.position);
    _worldFwd.set(1, Math.cos(p * Math.PI) * 0.65, 0).normalize();
    _worldUp.set(0, 1, 0);
    _worldRight.set(0, 0, 1);

    state.flipAngle = p * TWO_PI * 2;
    state.pitch = Math.cos(p * Math.PI) * 0.45;
    state.heightAboveR = samp.elev + arcY;

    collectibles.spawnRocketTrail(_worldPos, _worldFwd);

    if (sj.progress >= 1.0) {
      sj.active = false;
      world.planetGroup.position.set(0, 0, 0);
      world.planetGroup.scale.setScalar(1);
      state.angle = 12 * DEG;
      state.heightAboveR = evaluateCourseElevation(state.biomeIndex, state.angle);
      state.vy = 0;
      state.isAirborne = false;
      state.flipAngle = 0;
      state.suspVel = -6.4;

      const landSamp = sampleCourse(state.biomeIndex, state.angle);
      const lq = getPlanetFrameQuat(state.biomeIndex, state.angle);
      const lwp = landSamp.U.clone().multiplyScalar(PLANET_R + landSamp.elev).applyQuaternion(lq);
      const lwu = landSamp.U_banked.clone().applyQuaternion(lq);
      world.triggerSplashdownShockwave(lwp, lwu, BIOMES[state.biomeIndex].portalColor);
      audio.playPlanetSplashdown();
      collectibles.spawnBurst(lwp.x, lwp.y + 0.6, lwp.z, 26, ['#3ef5c5', '#ffd426', '#ffffff', '#ff7ae6'], 7.8, 1.15, 0.85, -5.0);
      garageUI.showArrivalPop(state.biomeIndex, 2400);
    }

    vehicle.group.position.copy(_worldPos);
    vehicle.group.quaternion.identity();
    vehicle.updateContactShadow(_worldGround, _worldUp, 10, true);
    vehicle.update(dt, 9.0, true, state.pitch, 0, 1.0, 0.0, simTime, state.flipAngle);

    collectibles.update(dt, simTime, state.angle, state.heightAboveR, _worldPos, false, true);
    const targetBiome = BIOMES[sj.toBiome];
    world.update(dt, simTime, _planetQuat, 0, camera.position, _worldPos, {
      active: true,
      progress: sj.progress,
      showPreview: !sj.swapped,
      targetBiome,
    });
    camCtrl.update(clampedDt, {
      angle: state.angle,
      isAirborne: true,
      isCaveFlip: false,
      isSpaceJump: true,
      garageOpen: false,
      vehicleWorldPos: _worldPos,
      vehicleForward: _worldFwd,
      vehicleUp: _worldUp,
      vehicleRight: _worldRight,
      bank: 0,
      jumpHeight: arcY,
      time: simTime,
    });
    return;
  }

  // 2) Normal Driving or Garage Turntable
  world.planetGroup.position.set(0, 0, 0);
  world.planetGroup.scale.setScalar(1);

  if (!state.garageOpen) {
    if (state.boostTimer > 0) state.boostTimer = Math.max(0, state.boostTimer - clampedDt);
    if (state.celebrationTimer > 0) state.celebrationTimer = Math.max(0, state.celebrationTimer - clampedDt);
    if (state.jumpBufferTimer > 0) state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - clampedDt);
    if (state.coyoteTimer > 0) state.coyoteTimer = Math.max(0, state.coyoteTimer - clampedDt);

    const speedMult =
      (biome.speedMult || 1.0) *
      (state.boostTimer > 0 ? 1.38 : 1.0) *
      (state.celebrationTimer > 0 ? 1.18 : 1.0);
    const angSpeed = 0.42 * speedMult;

    const prevAngle = state.angle;
    state.angle = wrapAngle(state.angle + angSpeed * dt);

    if (prevAngle > 300 * DEG && state.angle < 60 * DEG) {
      state.laps++;
      collectibles.resetLapCollectibles();
      world.resetProps();
      state.caveBatsScattered = false;
      if (!world.portalPrimed && state.laps >= 1) {
        world.portalPrimed = true;
      }
    }

    if (!state.caveBatsScattered && state.angle >= course.cave.start && state.angle <= course.cave.start + 10 * DEG) {
      state.caveBatsScattered = true;
      world.scatterCaveBats();
      audio.playBatChirp();
    }

    const groundH = evaluateCourseElevation(course, state.angle);
    const samp = sampleCourse(course, state.angle);

    for (const ramp of course.ramps) {
      if (prevAngle <= ramp.lip && state.angle > ramp.lip) {
        if (ramp.isSpaceLaunch && world.portalPrimed) {
          beginSpaceJump((state.biomeIndex + 1) % BIOMES.length);
          return;
        }
        state.lastRampLip = ramp;
        state.coyoteTimer = 0.16;
        state.lastRampSuperUsed = false;

        if (!state.isAirborne || state.heightAboveR <= groundH + 0.35) {
          if (ramp.isCaveExit) {
            triggerCaveExitFlip();
            state.lastRampSuperUsed = true;
          } else if (state.jumpBufferTimer > 0) {
            executeJump(true, ramp.launchVy * 1.24);
            state.lastRampSuperUsed = true;
          } else {
            executeJump(false, ramp.launchVy * 0.94);
          }
        }
      }
    }

    if (state.coyoteTimer > 0 && state.jumpBufferTimer > 0 && !state.lastRampSuperUsed && state.lastRampLip) {
      state.lastRampSuperUsed = true;
      executeJump(true, state.lastRampLip.launchVy * 1.24);
    }

    if (!state.isAirborne && state.jumpBufferTimer > 0) {
      const onRamp = course.ramps.find((r) => state.angle >= r.start && state.angle <= r.lip);
      if (onRamp) {
        executeJump(true, onRamp.launchVy * 1.15);
      } else {
        executeJump(false, 9.4);
      }
    }

    const sz = course.splashZone;
    const inSplash = sz && state.angle >= sz.start && state.angle <= sz.end;

    if (state.isAirborne) {
      const G = 21.5 * biome.gravityMult;
      state.vy -= G * dt;
      state.heightAboveR += state.vy * dt;

      if (state.isHoldingJump || state.caveFlipTimer > 0) {
        state.airHoldTime += dt;
        if (state.airHoldTime > 0.09 || state.caveFlipTimer > 0) {
          const spinRate = state.caveFlipTimer > 0 ? 6.6 : 8.6;
          state.flipAngle += spinRate * dt;
          if (!flippedThisAir) {
            flippedThisAir = true;
            audio.playFlipWhoosh();
          }
          if (Math.random() < 0.65) {
            const wp = vehicle.group.position;
            collectibles.spawnParticle(
              wp.x + (Math.random() - 0.5) * 0.6,
              wp.y + 0.4,
              wp.z + (Math.random() - 0.5) * 0.4,
              -1.2, -0.4, (Math.random() - 0.5) * 0.5,
              '#ffe047', 0.85, 0.45, -1.5
            );
          }
        }
      }

      const distToGround = state.heightAboveR - groundH;
      if (state.vy < 0 && distToGround < 1.8 && state.flipAngle !== 0) {
        const nearestTurn = Math.round(state.flipAngle / TWO_PI) * TWO_PI;
        state.flipAngle += (nearestTurn - state.flipAngle) * Math.min(1, dt * 15);
      }

      if (state.heightAboveR <= groundH) {
        const impactVy = Math.abs(state.vy);
        state.heightAboveR = groundH;
        state.vy = 0;
        state.isAirborne = false;
        state.flipAngle = 0;
        flippedThisAir = false;
        state.airHoldTime = 0;

        state.suspVel = -Math.min(6.4, impactVy * 0.56);
        audio.playLand(impactVy * 0.08, caveFactor);

        if (inSplash) {
          _triggerSplashVfx(sz.type, 1.3);
        } else {
          collectibles.spawnClayDust(vehicle.group.position, biome.trackColor);
        }
      }
    } else {
      state.heightAboveR = groundH;
      state.flipAngle = 0;
      flippedThisAir = false;

      if (course.bridge && state.angle >= course.bridge.start && state.angle <= course.bridge.end) {
        if (state.lastClackAngle < 0 || Math.abs(state.angle - state.lastClackAngle) > 2.6 * DEG) {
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

    const hitInfo = world.checkPropHits(state.angle, state.heightAboveR - groundH);
    if (hitInfo) {
      audio.playPropSmash(hitInfo.propType);
      collectibles.spawnPropSmash(hitInfo.worldPos, hitInfo.propType);
      state.suspVel = -2.3;
    }

    if (state.celebrationTimer > 0 && caveFactor < 0.35) {
      const rainbow = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#b5179e'];
      const col = rainbow[Math.floor(simTime * 16) % rainbow.length];
      const wp = vehicle.group.position;
      collectibles.spawnParticle(wp.x - _worldFwd.x * 0.9, wp.y + 0.5, wp.z - _worldFwd.z * 0.9, -2.5, 0.4, (Math.random() - 0.5) * 0.6, col, 0.85, 0.45, 0);
      if (Math.random() < 0.10) {
        collectibles.spawnBurst(wp.x + (Math.random() - 0.5) * 8, wp.y + 4 + Math.random() * 4, (Math.random() - 0.5) * 4, 12, rainbow, 6.2, 0.85, 0.75, -4.5);
      }
    }

    // Location-specific ambient cosmic VFX (diamond rain, solar sparks, lava plumes, ring glitter, warp sparks)
    if (caveFactor < 0.35) {
      collectibles.spawnAmbientEffect(dt, biome.ambientEffect, vehicle.group.position);
    }

    const targetPitch = state.isAirborne
      ? Math.max(-0.45, Math.min(0.55, state.vy * 0.042))
      : Math.atan(samp.slope);
    state.pitch += (targetPitch - state.pitch) * Math.min(1, dt * 12);

    audio.updateContinuous(
      dt, simTime, state.customization.vehicle, speedMult, state.isAirborne, caveFactor, false
    );
  } else {
    state.turntableYaw += dt * 0.55;
    state.pitch += (0 - state.pitch) * Math.min(1, dt * 10);
    audio.updateContinuous(dt, simTime, state.customization.vehicle, 0, false, 0, true);
  }

  // Spring-damper suspension
  const springForce = -185 * state.suspOffset - 16 * state.suspVel;
  state.suspVel += springForce * clampedDt;
  state.suspOffset = Math.max(-0.36, Math.min(0.32, state.suspOffset + state.suspVel * clampedDt));
  const squashScale = 1.0 + state.suspOffset * 0.65;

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
  if (state.garageOpen) {
    _yawQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), state.turntableYaw);
    _localQuat.multiply(_yawQuat);
  } else {
    _leanQuat.setFromAxisAngle(new THREE.Vector3(1, 0, 0), sampNow.bank * 0.45);
    _localQuat.multiply(_leanQuat);
  }

  vehicle.group.position.copy(_worldPos);
  vehicle.group.quaternion.copy(_planetQuat).multiply(_localQuat);

  const jumpClearance = Math.max(0, state.heightAboveR - sampNow.elev);
  vehicle.updateContactShadow(_worldGround, _worldUp, jumpClearance, false);

  const hlStrength = state.garageOpen ? 0.0 : world.getHeadlightStrength(caveFactor);
  vehicle.update(
    dt, state.garageOpen ? 0 : 6.0, state.isAirborne, state.pitch,
    state.suspOffset, squashScale, hlStrength, simTime, state.flipAngle
  );

  if (!state.garageOpen) {
    const res = collectibles.update(
      dt, simTime, state.angle, state.heightAboveR, _worldPos, biome.snowFlurries, false
    );
    if (res.starsCollected > 0) addStars(res.starsCollected);
    if (res.ringTriggered) {
      state.boostTimer = 1.65;
      audio.playBoostRing();
    }
  } else {
    collectibles.update(dt, simTime, state.angle, state.heightAboveR, _worldPos, false, false);
  }

  if (world.campfireAnchor && Math.random() < dt * 10) {
    const worldCamp = world.campfireAnchor.localPos.clone().applyQuaternion(_planetQuat);
    if (worldCamp.y > 4) {
      collectibles.spawnParticle(
        worldCamp.x, worldCamp.y + 0.35, worldCamp.z,
        (Math.random() - 0.5) * 0.4, 1.6 + Math.random() * 0.9, (Math.random() - 0.5) * 0.4,
        Math.random() > 0.4 ? '#ff8b2b' : '#ffe047', 0.48, 0.85, 0.4
      );
    }
  }

  world.update(dt, simTime, _planetQuat, caveFactor, camera.position, _worldPos, null);
  camCtrl.update(clampedDt, {
    angle: state.angle,
    isAirborne: state.isAirborne,
    isCaveFlip: state.caveFlipTimer > 0,
    isSpaceJump: false,
    garageOpen: state.garageOpen,
    vehicleWorldPos: _worldPos,
    vehicleForward: _worldFwd,
    vehicleUp: _worldUp,
    vehicleRight: _worldRight,
    bank: sampNow.bank,
    jumpHeight: jumpClearance,
    time: simTime,
  });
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

function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = (now - prevTime) / 1000;
  prevTime = now;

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
  const course = getCourse(state.biomeIndex);
  const pq = getPlanetFrameQuat(course, state.angle);
  const samp = sampleCourse(course, state.angle);
  const wp = samp.U.clone().multiplyScalar(PLANET_R + state.heightAboveR).applyQuaternion(pq);
  const fwd = samp.T.clone().applyQuaternion(pq).normalize();
  const up = samp.U_banked.clone().applyQuaternion(pq).normalize();
  const right = samp.B_banked.clone().applyQuaternion(pq).normalize();
  const nextCam = camCtrl.determineState(state.angle, state.isAirborne, state.caveFlipTimer > 0, state.spaceJump.active, state.garageOpen);
  camCtrl.snapToState(nextCam, {
    vehicleWorldPos: wp,
    vehicleForward: fwd,
    vehicleUp: up,
    vehicleRight: right,
    bank: samp.bank,
    jumpHeight: Math.max(0, state.heightAboveR - samp.elev),
  });
}

// Debug / Automated Verification Handle
window.__TPR__ = {
  getBodies: () => BIOMES.map((b, idx) => ({ idx, id: b.id, name: b.name })),
  getStats: () => {
    const caveF = getCaveFactor(state.biomeIndex, state.angle);
    return {
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      dpr: currentDpr,
      angleDeg: Math.round((state.angle / DEG) * 10) / 10,
      stageId: BIOMES[state.biomeIndex].id,
      stageName: BIOMES[state.biomeIndex].name,
      stageIndex: state.biomeIndex,
      totalStages: BIOMES.length,
      stars: state.stars,
      cameraState: camCtrl.state,
      garageOpen: state.garageOpen,
      pickerOpen: garageUI.pickerOpen,
      timeOfDay: TIME_ORDER[state.moodIndex],
      heightAboveR: Math.round(state.heightAboveR * 100) / 100,
      flipAngle: Math.round(state.flipAngle * 100) / 100,
      caveFactor: Math.round(caveF * 100) / 100,
      headlightStrength: Math.round(world.getHeadlightStrength(caveF) * 100) / 100,
      occludingClouds: world.getOccludingCloudCount(camera.position, vehicle.group.position),
      spaceJumping: state.spaceJump.active,
    };
  },
  setAngleDeg: (deg, snapCam = true) => {
    finishSpaceJumpImmediate();
    state.angle = wrapAngle(deg * DEG);
    state.isAirborne = false;
    state.vy = 0;
    state.flipAngle = 0;
    state.caveFlipTimer = 0;
    state.celebrationTimer = 0;
    collectibles.clearParticles();
    state.heightAboveR = evaluateCourseElevation(state.biomeIndex, state.angle);
    if (snapCam) snapCameraToCurrent();
    stepSimulation(0.016);
    renderer.render(scene, camera);
  },
  setStage: (idxOrId, showArrival = false) => {
    finishSpaceJumpImmediate();
    const idx = typeof idxOrId === 'string'
      ? Math.max(0, BIOMES.findIndex((b) => b.id === idxOrId))
      : idxOrId;
    applyCourseImmediate(idx, showArrival);
    state.angle = 12 * DEG;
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
  setGarageOpen: (open) => {
    garageUI.setOpen(!!open);
    collectibles.clearParticles();
    snapCameraToCurrent();
    stepSimulation(0.016);
    renderer.render(scene, camera);
  },
  setPickerOpen: (open) => {
    garageUI.setPickerOpen(!!open);
  },
  showArrival: (durationMs = 0) => {
    garageUI.showArrivalPop(state.biomeIndex, durationMs);
  },
  hideArrival: () => {
    garageUI.hideArrivalPop();
  },
  setCustomization: (partial) => {
    state.customization = { ...state.customization, ...partial };
    vehicle.rebuild(state.customization);
    syncUI();
    stepSimulation(0.016);
    renderer.render(scene, camera);
  },
  poseCaveBats: (stageOrId = 'earth', deg = 252) => {
    finishSpaceJumpImmediate();
    state.garageOpen = false;
    garageUI.setOpen(false);
    garageUI.hideArrivalPop();
    const idx = typeof stageOrId === 'string'
      ? Math.max(0, BIOMES.findIndex((b) => b.id === stageOrId))
      : stageOrId;
    applyCourseImmediate(idx, false);
    state.angle = wrapAngle(deg * DEG);
    state.isAirborne = false;
    state.vy = 0;
    state.flipAngle = 0;
    state.heightAboveR = evaluateCourseElevation(state.biomeIndex, state.angle);
    collectibles.clearParticles();
    snapCameraToCurrent();
    stepSimulation(0.016);
    renderer.render(scene, camera);
  },
  poseSpaceJump: (fromId = 'earth', toId = 'saturn', progress = 0.38) => {
    state.garageOpen = false;
    garageUI.setOpen(false);
    garageUI.hideArrivalPop();
    const fromIdx = typeof fromId === 'string' ? Math.max(0, BIOMES.findIndex((b) => b.id === fromId)) : fromId;
    const toIdx = typeof toId === 'string' ? Math.max(0, BIOMES.findIndex((b) => b.id === toId)) : toId;
    applyCourseImmediate(fromIdx, false);
    collectibles.clearParticles();
    state.spaceJump.active = true;
    state.spaceJump.fromBiome = fromIdx;
    state.spaceJump.toBiome = toIdx;
    state.spaceJump.swapped = progress >= 0.5;
    state.spaceJump.progress = progress;
    if (state.spaceJump.swapped) applyCourseImmediate(toIdx, false);
    camCtrl.snapToState('SPACE_JUMP', {
      vehicleWorldPos: new THREE.Vector3(2, 22, 0),
      vehicleForward: new THREE.Vector3(1, 0.2, 0),
      vehicleUp: new THREE.Vector3(0, 1, 0),
      vehicleRight: new THREE.Vector3(0, 0, 1),
      bank: 0,
      jumpHeight: 10,
    });
    for (let k = 0; k < 6; k++) stepSimulation(0.016);
    renderer.render(scene, camera);
  },
  triggerSpaceJump: (nextStage = null) => {
    const target = nextStage === null
      ? (state.biomeIndex + 1) % BIOMES.length
      : (typeof nextStage === 'string' ? Math.max(0, BIOMES.findIndex((b) => b.id === nextStage)) : nextStage);
    beginSpaceJump(target);
  },
  addStars: (n) => addStars(n),
  pressHorn: () => document.getElementById('btn-horn').dispatchEvent(new PointerEvent('pointerdown')),
};
