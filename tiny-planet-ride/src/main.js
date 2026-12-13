import * as THREE from '../vendor/three.module.min.js';
import {
  PLANET_R,
  DEG,
  TWO_PI,
  BRIDGE_START,
  BRIDGE_END,
  PUDDLE_START,
  PUDDLE_END,
  RAMPS,
  getTrackElevation,
  getTrackSlope,
  getCaveFactor,
  wrapAngle,
} from './track.js';
import { BIOMES, TIME_ORDER } from './biomes.js';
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
const state = {
  customization: { ...DEFAULT_CUSTOMIZATION, ...(saved.customization || {}) },
  moodIndex: Math.max(0, TIME_ORDER.indexOf(saved.mood || 'day')),
  muted: !!saved.muted,
  biomeIndex: 0,
  stars: 0,
  laps: 0,
  angle: 12 * DEG, // start right before Ramp #1 & Pond/Bridge!
  heightAboveR: getTrackElevation(12 * DEG),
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
  caveBirdsScattered: false,
};

function persist() {
  saveState({
    customization: state.customization,
    mood: TIME_ORDER[state.moodIndex],
    muted: state.muted,
  });
}

// Renderer & Scene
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
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.25, 240);

const world = new PlanetWorld(scene);
world.setTimeMood(TIME_ORDER[state.moodIndex]);

const vehicle = new VehicleRig();
vehicle.rebuild(state.customization);
scene.add(vehicle.group);

const collectibles = new CollectiblesSystem(scene, world.planetGroup);
const camCtrl = new CameraController(camera);
const audio = new AudioEngine();
audio.setMuted(state.muted);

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
  onCycleStage: () => {
    audio.unlock();
    switchStage((state.biomeIndex + 1) % BIOMES.length);
  },
  onGarageToggle: (open) => {
    audio.unlock();
    state.garageOpen = open;
    if (open) {
      state.turntableYaw = 0.2;
      state.isAirborne = false;
      state.vy = 0;
      state.flipAngle = 0;
      state.heightAboveR = getTrackElevation(state.angle);
      audio.playGaragePop();
    } else {
      vehicle.group.rotation.y = 0;
      state.suspVel = -3.8; // springy drop back onto track!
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
    const yPos = PLANET_R + state.heightAboveR + 0.6;
    collectibles.spawnBurst(-1.1, yPos, 0, 7, ['#e2e8f0', '#ffffff', '#ffd23f'], 3.8, 0.85, 0.45, 1.5);
  },
});

function syncUI() {
  garageUI.syncState(
    state.customization,
    TIME_ORDER[state.moodIndex],
    state.muted,
    state.biomeIndex,
    state.stars
  );
}

function switchStage(idx) {
  state.biomeIndex = ((idx % BIOMES.length) + BIOMES.length) % BIOMES.length;
  world.setBiome(state.biomeIndex);
  world.portalPrimed = false;
  collectibles.resetLapCollectibles();
  world.resetCones();
  audio.playWarpPortal();
  collectibles.spawnBurst(0, PLANET_R + state.heightAboveR + 1.4, 0, 22, ['#3ef5c5', '#ffd426', '#ff595e', '#52c7ff'], 7.2, 1.15, 0.85, -4.5);
  syncUI();
}

function addStars(n) {
  const prevBucket = Math.floor(state.stars / 10);
  state.stars += n;
  const newBucket = Math.floor(state.stars / 10);
  if (newBucket > prevBucket && state.stars > 0) {
    state.celebrationTimer = 4.0;
    audio.playCelebration();
    if (getCaveFactor(state.angle) < 0.35) {
      collectibles.spawnBurst(0, PLANET_R + state.heightAboveR + 1.8, 0, 24, ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#b5179e'], 7.5, 0.95, 0.9, -5.0);
    }
  } else {
    audio.playStarPickup(state.stars);
  }
  syncUI();
}

syncUI();

// Resize handling
function handleResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camCtrl.setAspect(w / Math.max(1, h));
}
window.addEventListener('resize', handleResize);
handleResize();

// Unified Single-Tap + Spacebar Handler (no double-trigger!)
let activePointerId = null;
let lastPointerX = 0;
let spaceDown = false;

function onJumpPress() {
  audio.unlock();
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
  if (state.garageOpen) {
    // Allow dragging turntable or tapping outside drawer to close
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

// Trigger Jump / Super-Launch
function executeJump(isSuper = false, customVy = null) {
  const baseVy = customVy !== null ? customVy : (isSuper ? 12.2 : 9.4);
  state.vy = baseVy;
  state.isAirborne = true;
  state.airHoldTime = 0;
  state.jumpBufferTimer = 0;
  state.coyoteTimer = 0;
  state.suspVel = 4.2;
  if (isSuper) {
    state.superSlowMoTimer = 0.65;
    audio.playSuperLaunch();
    collectibles.spawnBurst(0, PLANET_R + state.heightAboveR, 0, 12, ['#ffd23f', '#ffffff', '#ff9f1c'], 5.2, 1.0, 0.55, -5.0);
  } else {
    audio.playJump();
    collectibles.spawnBurst(-0.3, PLANET_R + state.heightAboveR, 0, 6, ['#e09f67', '#ffffff'], 3.4, 0.75, 0.45, -5.0);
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

// Main Loop + Adaptive Mali-G52 DPR monitor
let prevTime = performance.now();
let simTime = 0;
let emaFrameMs = 16.6;
let slowFrames = 0;
let flippedThisAir = false;

function stepSimulation(rawDt) {
  const clampedDt = Math.min(0.05, Math.max(0.001, rawDt));

  // Time scale for slow-mo cave-exit hero backflip or super-launch apex
  let timeScale = 1.0;
  if (state.caveFlipTimer > 0) {
    state.caveFlipTimer = Math.max(0, state.caveFlipTimer - clampedDt);
    // Smooth dip 1.0 -> 0.30 -> 1.0 over 1.45s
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
  const caveFactor = getCaveFactor(state.angle);

  if (!state.garageOpen) {
    if (state.boostTimer > 0) state.boostTimer = Math.max(0, state.boostTimer - clampedDt);
    if (state.celebrationTimer > 0) state.celebrationTimer = Math.max(0, state.celebrationTimer - clampedDt);
    if (state.jumpBufferTimer > 0) state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - clampedDt);
    if (state.coyoteTimer > 0) state.coyoteTimer = Math.max(0, state.coyoteTimer - clampedDt);

    const speedMult =
      (state.boostTimer > 0 ? 1.38 : 1.0) *
      (state.celebrationTimer > 0 ? 1.18 : 1.0);
    const angSpeed = 0.42 * speedMult;

    const prevAngle = state.angle;
    state.angle = wrapAngle(state.angle + angSpeed * dt);

    // Check lap completion at 0°
    if (prevAngle > 300 * DEG && state.angle < 60 * DEG) {
      state.laps++;
      collectibles.resetLapCollectibles();
      world.resetCones();
      state.caveBirdsScattered = false;

      if (world.portalPrimed) {
        switchStage((state.biomeIndex + 1) % BIOMES.length);
      } else if (state.laps % 2 === 1) {
        // Next lap will warp!
        world.portalPrimed = true;
      }
    }

    // Scatter birds dramatically right as rider approaches cave mouth
    if (!state.caveBirdsScattered && state.angle >= 220 * DEG && state.angle <= 228 * DEG) {
      state.caveBirdsScattered = true;
      world.scatterBirds();
    }

    const groundH = getTrackElevation(state.angle);
    const slope = getTrackSlope(state.angle);

    // Check if crossing any ramp lip for auto-launch / super-launch / cave exit flip
    for (const ramp of RAMPS) {
      if (prevAngle <= ramp.lip && state.angle > ramp.lip) {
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
            executeJump(false, ramp.launchVy * 0.92);
          }
        }
      }
    }

    // Upgrade auto-launch to super-launch if tapped during ramp coyote time!
    if (state.coyoteTimer > 0 && state.jumpBufferTimer > 0 && !state.lastRampSuperUsed && state.lastRampLip) {
      state.lastRampSuperUsed = true;
      executeJump(true, state.lastRampLip.launchVy * 1.24);
    }

    // Grounded jump via tap or buffered pre-land tap
    if (!state.isAirborne && state.jumpBufferTimer > 0) {
      // Check if currently climbing a ramp for extra pop!
      const onRamp = RAMPS.find((r) => state.angle >= r.start && state.angle <= r.lip);
      if (onRamp) {
        executeJump(true, onRamp.launchVy * 1.15);
      } else {
        executeJump(false, 9.4);
      }
    }

    // Vertical physics
    if (state.isAirborne) {
      const G = 21.5 * biome.gravityMult;
      state.vy -= G * dt;
      state.heightAboveR += state.vy * dt;

      // Hold in midair (or automatic cave-exit flip) spins tucked backflip
      if (state.isHoldingJump || state.caveFlipTimer > 0) {
        state.airHoldTime += dt;
        if (state.airHoldTime > 0.09 || state.caveFlipTimer > 0) {
          const spinRate = state.caveFlipTimer > 0 ? 6.6 : 8.6;
          state.flipAngle += spinRate * dt;
          if (!flippedThisAir) {
            flippedThisAir = true;
            audio.playFlipWhoosh();
          }
          // Subtle golden sparkle trail during flip
          if (Math.random() < 0.65) {
            collectibles.spawnParticle(
              (Math.random() - 0.5) * 0.6,
              PLANET_R + state.heightAboveR + 0.5,
              (Math.random() - 0.5) * 0.4,
              -1.4,
              -0.4,
              (Math.random() - 0.5) * 0.5,
              '#ffe047',
              0.75,
              0.42,
              -1.5
            );
          }
        }
      }

      // Auto-level onto wheels smoothly before landing (zero fail state!)
      const distToGround = state.heightAboveR - groundH;
      if (state.vy < 0 && distToGround < 1.8 && state.flipAngle !== 0) {
        const nearestTurn = Math.round(state.flipAngle / TWO_PI) * TWO_PI;
        state.flipAngle += (nearestTurn - state.flipAngle) * Math.min(1, dt * 15);
      }

      // Landing check
      if (state.heightAboveR <= groundH) {
        const impactVy = Math.abs(state.vy);
        state.heightAboveR = groundH;
        state.vy = 0;
        state.isAirborne = false;
        state.flipAngle = 0;
        flippedThisAir = false;
        state.airHoldTime = 0;

        // Comical squishy suspension bounce + dust/splash!
        state.suspVel = -Math.min(6.2, impactVy * 0.55);
        audio.playLand(impactVy * 0.08, caveFactor);

        const inPuddle = state.angle >= PUDDLE_START && state.angle <= PUDDLE_END;
        if (inPuddle) {
          audio.playPuddleSplash();
          collectibles.spawnBurst(0, PLANET_R + groundH + 0.2, 0, 16, ['#4be8ff', '#a8f7ff', '#ffffff'], 5.8, 0.9, 0.55, -8.5);
        } else {
          collectibles.spawnBurst(0, PLANET_R + groundH + 0.15, 0, 10, [biome.trackColor, '#d4b28c', '#ffffff'], 4.2, 0.9, 0.48, -6.0);
        }
      }
    } else {
      state.heightAboveR = groundH;
      state.flipAngle = 0;
      flippedThisAir = false;

      // Bridge wooden plank clacks
      if (state.angle >= BRIDGE_START && state.angle <= BRIDGE_END) {
        if (state.lastClackAngle < 0 || Math.abs(state.angle - state.lastClackAngle) > 2.6 * DEG) {
          state.lastClackAngle = state.angle;
          audio.playBridgeClack();
        }
      } else {
        state.lastClackAngle = -1;
      }

      // Puddle splash when rolling through
      if (state.angle >= PUDDLE_START && state.angle <= PUDDLE_END && simTime - state.lastSplashTime > 0.25) {
        state.lastSplashTime = simTime;
        audio.playPuddleSplash();
        collectibles.spawnBurst(0, PLANET_R + groundH + 0.15, 0, 6, ['#4be8ff', '#ffffff'], 3.2, 0.65, 0.4, -7.5);
      }
    }

    // Check bouncy traffic cones
    if (world.checkConeHits(state.angle, state.heightAboveR - groundH)) {
      audio.playConeBonk();
      state.suspVel = -2.2;
    }

    // 10-Star celebration rainbow trail + periodic fireworks (outside cave!)
    if (state.celebrationTimer > 0 && caveFactor < 0.35) {
      const rainbow = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#b5179e'];
      const col = rainbow[Math.floor(simTime * 16) % rainbow.length];
      collectibles.spawnParticle(-0.9, PLANET_R + state.heightAboveR + 0.5, 0, -2.5, 0.4, (Math.random() - 0.5) * 0.6, col, 0.85, 0.45, 0);
      if (Math.random() < 0.10) {
        collectibles.spawnBurst((Math.random() - 0.5) * 8, PLANET_R + 6 + Math.random() * 4, (Math.random() - 0.5) * 4, 12, rainbow, 6.2, 0.85, 0.75, -4.5);
      }
    }

    // Pitch smoothly follows track slope or gentle airborne nose attitude
    const targetPitch = state.isAirborne
      ? Math.max(-0.45, Math.min(0.55, state.vy * 0.042))
      : Math.atan(slope);
    state.pitch += (targetPitch - state.pitch) * Math.min(1, dt * 12);

    // Check stars & boost rings
    const res = collectibles.update(
      dt,
      simTime,
      state.angle,
      state.heightAboveR,
      (state.biomeIndex * 3) % 9,
      biome.snowFlurries
    );
    if (res.starsCollected > 0) {
      addStars(res.starsCollected);
    }
    if (res.ringTriggered) {
      state.boostTimer = 1.65;
      audio.playBoostRing();
    }

    audio.updateContinuous(
      dt,
      simTime,
      state.customization.vehicle,
      speedMult,
      state.isAirborne,
      caveFactor,
      false
    );
  } else {
    // Garage turntable mode
    state.turntableYaw += dt * 0.55;
    state.pitch += (0 - state.pitch) * Math.min(1, dt * 10);
    collectibles.update(dt, simTime, state.angle, state.heightAboveR, 0, false);
    audio.updateContinuous(dt, simTime, state.customization.vehicle, 0, false, 0, true);
  }

  // Spring-damper suspension
  const springForce = -185 * state.suspOffset - 16 * state.suspVel;
  state.suspVel += springForce * clampedDt;
  state.suspOffset = Math.max(-0.36, Math.min(0.32, state.suspOffset + state.suspVel * clampedDt));
  const squashScale = 1.0 + state.suspOffset * 0.65;

  // Position vehicle on top pole (+Y)
  vehicle.group.position.set(0, PLANET_R + state.heightAboveR, 0);
  vehicle.group.rotation.y = state.garageOpen ? state.turntableYaw : 0;

  const hlStrength = state.garageOpen ? 0.0 : world.getHeadlightStrength(caveFactor);
  vehicle.update(
    dt,
    state.garageOpen ? 0 : 5.2,
    state.isAirborne,
    state.pitch,
    state.suspOffset,
    squashScale,
    hlStrength,
    simTime,
    state.flipAngle
  );

  // Rising campfire embers when campsite is in upper hemisphere
  const campAng = wrapAngle(world.campfireAnchor.angle - state.angle);
  if (campAng < 1.1 || campAng > TWO_PI - 1.1) {
    if (Math.random() < dt * 10) {
      const worldAng = world.campfireAnchor.angle - state.angle;
      const r = PLANET_R + 0.55;
      collectibles.spawnParticle(
        r * Math.sin(worldAng),
        r * Math.cos(worldAng),
        world.campfireAnchor.z,
        (Math.random() - 0.5) * 0.4,
        1.6 + Math.random() * 0.9,
        (Math.random() - 0.5) * 0.4,
        Math.random() > 0.4 ? '#ff8b2b' : '#ffe047',
        0.48,
        0.85,
        0.4
      );
    }
  }

  world.update(dt, simTime, state.angle, caveFactor);
  camCtrl.update(
    clampedDt,
    state.angle,
    state.heightAboveR,
    state.isAirborne,
    state.caveFlipTimer > 0,
    state.garageOpen,
    simTime
  );
}

function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = (now - prevTime) / 1000;
  prevTime = now;

  // Adaptive DPR guardrail for Mali-G52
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

// Debug / Automated Verification Handle
window.__TPR__ = {
  getStats: () => ({
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    angleDeg: Math.round((state.angle / DEG) * 10) / 10,
    stageId: BIOMES[state.biomeIndex].id,
    stageIndex: state.biomeIndex,
    stars: state.stars,
    cameraState: camCtrl.state,
    garageOpen: state.garageOpen,
    timeOfDay: TIME_ORDER[state.moodIndex],
    heightAboveR: Math.round(state.heightAboveR * 100) / 100,
    flipAngle: Math.round(state.flipAngle * 100) / 100,
    caveFactor: Math.round(getCaveFactor(state.angle) * 100) / 100,
  }),
  setAngleDeg: (deg, snapCam = true) => {
    state.angle = wrapAngle(deg * DEG);
    state.isAirborne = false;
    state.vy = 0;
    state.flipAngle = 0;
    state.caveFlipTimer = 0;
    state.celebrationTimer = 0;
    for (const p of collectibles.particles) p.active = false;
    state.heightAboveR = getTrackElevation(state.angle);
    if (snapCam) {
      const nextCam = camCtrl.determineState(state.angle, false, false, state.garageOpen);
      camCtrl.snapToState(nextCam, state.heightAboveR);
    }
    stepSimulation(0.016);
    renderer.render(scene, camera);
  },
  setStage: (idx) => {
    switchStage(idx);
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
    for (const p of collectibles.particles) p.active = false;
    const nextCam = camCtrl.determineState(state.angle, state.isAirborne, false, state.garageOpen);
    camCtrl.snapToState(nextCam, state.heightAboveR);
    stepSimulation(0.016);
    renderer.render(scene, camera);
  },
  setCustomization: (partial) => {
    state.customization = { ...state.customization, ...partial };
    vehicle.rebuild(state.customization);
    syncUI();
    stepSimulation(0.016);
    renderer.render(scene, camera);
  },
  poseBackflip: (deg = 307, height = 3.9, flipRad = 2.6) => {
    state.garageOpen = false;
    garageUI.setOpen(false);
    state.angle = wrapAngle(deg * DEG);
    state.isAirborne = true;
    state.heightAboveR = height;
    state.vy = 2.5;
    state.flipAngle = flipRad;
    state.caveFlipTimer = 0.85;
    state.celebrationTimer = 0;
    for (const p of collectibles.particles) p.active = false;
    camCtrl.snapToState('FLIP_HERO', state.heightAboveR);
    stepSimulation(0.016);
    renderer.render(scene, camera);
  },
  addStars: (n) => addStars(n),
  pressHorn: () => document.getElementById('btn-horn').dispatchEvent(new PointerEvent('pointerdown')),
};
