/**
 * Chomp Cosmos v2 — Core Simulation Engine (DOM-free)
 *
 * Manages player physics, size-based eating/predator mechanics, 7 evolution stages,
 * cinematic camera zoom-out/shockwaves, expressive eye-tracking awareness,
 * interactive pufferfish trampoline bounce, friendly Helper Buddy, Giant Boss Encounter,
 * Sunken Treasure Chests & Clams, and 5 joyful mini-games:
 *   1. Bubble Pop Frenzy ('bubble_frenzy')
 *   2. Rainbow Star Rush ('rainbow_rush')
 *   3. Gravity Vortex Feast ('vortex_feast')
 *   4. Comet-Surfing / Asteroid Rush ('comet_rush')
 *   5. Supernova Chain Reaction ('supernova_chain')
 */

import { REALMS, STAGES, REALM_BOSSES, SPECIES, getStageForSize, getStageProgress } from './stages.js';
import { populateRealmGimmicks, stepGimmicks } from './gimmicks.js';
import {
  populateRealmCritters,
  stepCritters,
  triggerHeroEmote as triggerHeroEmoteCore,
  REALM_EMOTE_INFO,
  REALM_CRITTER_INFO,
  WORLD_LANDMARK_KINDS,
} from './critters.js';
import {
  TITLE_DIORAMA_CAST,
  createTitleDioramaState,
  syncTitleDioramaLayout,
  stepTitleDiorama,
  boopTitleDioramaAt,
} from './title-diorama.js';

export {
  REALM_EMOTE_INFO,
  REALM_CRITTER_INFO,
  WORLD_LANDMARK_KINDS,
  TITLE_DIORAMA_CAST,
  syncTitleDioramaLayout,
  boopTitleDioramaAt,
};

export const TOYBOX_PARTY_GAMES = [
  { id: 'duck_parade', iconKind: 'sticker', iconId: 'duck_parade', accent: '#fde047', bg: 'linear-gradient(145deg, #f59e0b, #eab308)', stageIndex: null },
  { id: 'disco_party', iconKind: 'sticker', iconId: 'disco_party', accent: '#ff52d9', bg: 'linear-gradient(145deg, #a855f7, #ec4899)', stageIndex: null },
  { id: 'ice_cream_truck', iconKind: 'event', iconId: 'ice_cream_truck', accent: '#f472b6', bg: 'linear-gradient(145deg, #fb7185, #38bdf8)', stageIndex: 27 },
  { id: 'pinata_candy_rain', iconKind: 'event', iconId: 'meteor_pinata', accent: '#c084fc', bg: 'linear-gradient(145deg, #7c3aed, #ec4899)', stageIndex: 47 },
  { id: 'mega_chomp', iconKind: 'event', iconId: 'mega_chomp', accent: '#fb923c', bg: 'linear-gradient(145deg, #ef4444, #f59e0b, #22c55e, #38bdf8)', stageIndex: null },
  { id: 'bubble_frenzy', iconKind: 'event', iconId: 'bubble_frenzy', accent: '#38f8ff', bg: 'linear-gradient(145deg, #0ea5e9, #22d3ee)', stageIndex: 6 },
  { id: 'rainbow_rush', iconKind: 'event', iconId: 'rainbow_rush', accent: '#ffca3a', bg: 'linear-gradient(145deg, #ff595e, #ffca3a, #38bdf8)', stageIndex: null },
  { id: 'sneezy_pepper', iconKind: 'event', iconId: 'sneezy_pepper', accent: '#fbbf24', bg: 'linear-gradient(145deg, #f97316, #eab308)', stageIndex: 31 },
];

export const EAT_RATIO = 0.96;      // Creature is edible if creature.radius <= player.radius * EAT_RATIO
export const DANGER_RATIO = 1.08;   // Creature is dangerous if creature.radius >= player.radius * DANGER_RATIO
export const MAX_ENTITIES = 64;
export const MAX_PARTICLES = 135;
export const MAX_POPUPS = 32;

// Roadside props/buildings in Wheels realm that belong tucked neatly in the 4 outer grass quadrants
export const WHEELS_ROADSIDE_SPECIES = new Set(['skyscraper', 'dumpster', 'fire_hydrant', 'mailbox']);
const PET_NIBBLE_SPECIALS = new Set([
  'frenzy_bubble',
  'bonus_pearl',
  'pinata_star',
  'rainbow_popsicle',
  'golden_seasoning',
  'star_candy',
  'parade_duck',
  'treasure_snack',
]);

// Per-realm glossy painted palettes & patterns for Hidden Surprise Eggs!
export const REALM_EGG_THEMES = {
  micro:      { base: '#2dd4bf', shade: '#0f766e', stripe: '#fde047', dots: '#ffffff', glow: 'rgba(94, 242, 255, 0.72)', pattern: 'bubbles' },
  reef:       { base: '#38bdf8', shade: '#0369a1', stripe: '#ff9642', dots: '#fef08a', glow: 'rgba(255, 214, 102, 0.78)', pattern: 'waves' },
  livingroom: { base: '#fbbf24', shade: '#b45309', stripe: '#f472b6', dots: '#38f8ff', glow: 'rgba(253, 224, 71, 0.75)', pattern: 'zigzag' },
  ice:        { base: '#7dd3fc', shade: '#0284c7', stripe: '#ffffff', dots: '#e0f2fe', glow: 'rgba(186, 230, 253, 0.80)', pattern: 'frost' },
  wheels:     { base: '#ef4444', shade: '#991b1b', stripe: '#fde047', dots: '#ffffff', glow: 'rgba(251, 191, 36, 0.78)', pattern: 'stripes' },
  kitchen:    { base: '#f472b6', shade: '#be185d', stripe: '#fde047', dots: '#7bf1a8', glow: 'rgba(255, 121, 198, 0.78)', pattern: 'sprinkles' },
  world:      { base: '#34d399', shade: '#047857', stripe: '#fde047', dots: '#38bdf8', glow: 'rgba(52, 211, 153, 0.76)', pattern: 'waves' },
  sky:        { base: '#fb923c', shade: '#c2410c', stripe: '#fef08a', dots: '#7dd3fc', glow: 'rgba(254, 240, 138, 0.80)', pattern: 'zigzag' },
  cosmos:     { base: '#a855f7', shade: '#4c1d95', stripe: '#38f8ff', dots: '#fde047', glow: 'rgba(192, 132, 252, 0.82)', pattern: 'stars' },
  multiverse: { base: '#ec4899', shade: '#701a75', stripe: '#fde047', dots: '#38f8ff', glow: 'rgba(255, 82, 217, 0.84)', pattern: 'stars' },
};

const TREASURE_SNACK_KINDS = ['cupcake', 'star_cookie', 'gem_candy', 'rainbow_berry', 'golden_cracker'];

export function isInWheelsDrivingLane(state, x, y, pad = 0) {
  const cx = state.worldW * 0.5;
  const cy = state.worldH * 0.5;
  const dx = Math.abs(x - cx);
  const dy = Math.abs(y - cy);
  const horizLaneHalf = (state.viewportHeight <= 460 ? 155 : 220) + pad;
  const vertLaneHalf = (state.viewportHeight <= 460 ? 175 : 245) + pad;
  const roundaboutR = (state.viewportHeight <= 460 ? 225 : 325) + pad;
  if (dy < horizLaneHalf) return true;
  if (dx < vertLaneHalf) return true;
  if (dx * dx + dy * dy < roundaboutR * roundaboutR) return true;
  return false;
}

function placeInWheelsOuterQuadrant(state, x, y, rng, pad = 32) {
  const cx = state.worldW * 0.5;
  const cy = state.worldH * 0.5;
  const horizMin = (state.viewportHeight <= 460 ? 155 : 220) + pad;
  const vertMin = (state.viewportHeight <= 460 ? 175 : 245) + pad;
  const roundMin = (state.viewportHeight <= 460 ? 225 : 325) + pad;
  const margin = 72;
  const signX = (x != null ? x >= cx : rng() < 0.5) ? 1 : -1;
  const signY = (y != null ? y >= cy : rng() < 0.5) ? 1 : -1;

  const minDistX = Math.max(vertMin, Math.round(roundMin * 0.78));
  const minDistY = Math.max(horizMin, Math.round(roundMin * 0.72));
  const maxDistX = Math.max(minDistX + 40, cx - margin);
  const maxDistY = Math.max(minDistY + 40, cy - margin);

  let qx = cx + signX * (minDistX + rng() * Math.max(10, maxDistX - minDistX));
  let qy = cy + signY * (minDistY + rng() * Math.max(10, maxDistY - minDistY));
  if (Math.hypot(qx - cx, qy - cy) < roundMin) {
    qx = cx + signX * Math.min(maxDistX, minDistX + 55);
    qy = cy + signY * Math.min(maxDistY, minDistY + 45);
  }
  return {
    x: clamp(qx, margin, state.worldW - margin),
    y: clamp(qy, margin, state.worldH - margin),
  };
}

// Longer, more satisfying stage pacing across all 56 stages:
//  - Adventure: ~12-13 typical chomps per stage (up from ~5) so Gal & Daniel savor every creature, truck, country & planet!
//  - Turbo: ~9-10 chomps per stage (~32% brisker than Adventure, plus 1.22x speed)
//  - 2P Co-op: ~17 combined chomps (~8-9 each) so both brothers enjoy every stage together without rushing!
export const MODE_GROWTH_MULT = {
  adventure: 1.0,
  turbo: 1.32,
  coop: 0.72,
};

export function getModeGrowthMult(mode) {
  return MODE_GROWTH_MULT[mode] ?? MODE_GROWTH_MULT.adventure;
}

export function computeChompGrowth(state, entitySize, stage = STAGES[state.stageIndex]) {
  const stageSpan = stage.nextSize - stage.minSize;
  const sizeRatio = entitySize / Math.max(1, state.player.size);
  const baseFrac = 0.062 + Math.min(0.036, sizeRatio * 0.036);
  return stageSpan * baseFrac * getModeGrowthMult(state.mode);
}

function applySpecialGrowth(state, baseFrac, stage = STAGES[state.stageIndex]) {
  const delta = (stage.nextSize - stage.minSize) * baseFrac * getModeGrowthMult(state.mode);
  state.player.targetSize += delta;
  if (state.player2) state.player2.targetSize = state.player.targetSize;
  return delta;
}

export function createRng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createPlayerObject(x, y, size, facing = 1, playerNum = 1) {
  return {
    playerNum,
    x,
    y,
    vx: 0,
    vy: 0,
    angle: facing >= 0 ? 0 : Math.PI,
    facing, // 1 = right, -1 = left
    size,
    targetSize: size,
    visualScale: 1,
    chompTimer: 0,
    gulpTimer: 0, // Elastic squash-and-stretch gulp after chomping!
    burpTimer: 0, // Hilarious burp bubbles timer!
    joyTimer: 0,  // Goofy happy-eyes & rosy-blush celebration timer!
    mouthOpen: 0,
    eyeLookX: facing,
    eyeLookY: 0,
    eyeWiden: 0, // 0..1 widens when predator is close!
    hearts: 3,
    maxHearts: 3,
    heartRegenProgress: 0,
    invulnTimer: 0,
    dizzyTimer: 0,
    boingTimer: 0, // Chill Mode bouncy cartoon rainbow-ring reaction timer!
    dashTimer: 0,
    dashCooldown: 0,
    recentDashTimer: 0,
    dashEnergy: 1,
    gimmickBoostTimer: 0,
    iceGlideTimer: 0,
    jumpTimer: 0,      // Wheels Mega-Jump Ramp airborne wheelie-jump timer!
    jumpDuration: 0.96,
    jumpHeight: 0,     // 0..1 parabolic height arc while airborne
    jumpDirX: 1,
    jumpDirY: 0,
    jumpCount: 0,
    carWashShineTimer: 0, // Wheels Bubbly Rainbow Car Wash sparkling shine coat timer!
    carWashShineDuration: 6.5,
    carWashCooldown: 0,
    highFiveTimer: 0, // Co-op Brothers High-Five Sparkle Boost timer!
    siblingBurstTimer: 0, // 2P Co-op Super Sibling Sparkle Burst celebration timer!
    emoteTimer: 0,    // Silly Honk / Dance spin-dance timer!
    emoteDuration: 1.25,
    emoteCooldown: 0,
    lastEmoteTime: -99,
    emoteKind: 'bubble_giggle',
    emoteBubble: 'bubble_giggle',
    emoteDir: 1,
    emoteCount: 0,
    swimPhase: playerNum === 2 ? Math.PI : 0,
    trail: [],
    spine: [], // Articulated swim spine history for fluid bending
    pet: null, // Equipped Pet Sidekick state
  };
}

function createPetObject(owner, petId) {
  if (!petId || petId === 'none') return null;
  const offX = -(owner.facing || 1) * 72;
  const offY = owner.playerNum === 2 ? -32 : 32;
  return {
    petId,
    ownerNum: owner.playerNum || 1,
    x: owner.x + offX,
    y: owner.y + offY,
    vx: 0,
    vy: 0,
    angle: owner.angle || 0,
    facing: owner.facing || 1,
    bobPhase: owner.playerNum === 2 ? Math.PI : 0,
    nibbleTimer: 0,
    nibbleCooldown: 0,
    nibbleCount: 0,
    trail: [],
  };
}

export function syncPlayerPets(state) {
  for (const p of getActivePlayers(state)) {
    const petId = p.playerNum === 2
      ? (state.selectedPet2 !== null && state.selectedPet2 !== undefined ? state.selectedPet2 : (state.selectedPet || 'none'))
      : (state.selectedPet || 'none');
    if (!petId || petId === 'none') {
      p.pet = null;
    } else if (!p.pet) {
      p.pet = createPetObject(p, petId);
    } else if (p.pet.petId !== petId) {
      p.pet.petId = petId;
    }
  }
}

export function getActivePlayers(state) {
  return state.player2 ? [state.player, state.player2] : [state.player];
}

export function createInitialState(opts = {}) {
  const {
    mode = 'adventure', // 'adventure' (kid-friendly for Gal) | 'turbo' (zippy for Daniel) | 'coop' (2-player Brothers Together!)
    viewportWidth = 1340,
    viewportHeight = 800,
    seed = Date.now() & 0xfffffff,
    selectedHat = 'crown',
    selectedAccessory = 'none',
    selectedTrail = 'bubbles',
    selectedPet = 'ducky',
    selectedPaint = 'original',
    selectedHat2 = Object.prototype.hasOwnProperty.call(opts, 'selectedHat') ? null : 'firefighter',
    selectedAccessory2 = Object.prototype.hasOwnProperty.call(opts, 'selectedAccessory') ? null : 'cape',
    selectedPet2 = Object.prototype.hasOwnProperty.call(opts, 'selectedPet') ? null : 'baby_shark',
    selectedPaint2 = Object.prototype.hasOwnProperty.call(opts, 'selectedPaint') ? null : 'rainbow',
    chillMode = false,
  } = opts;
  const rng = createRng(seed);
  const stage = STAGES[0];
  const compactPhone = viewportHeight <= 460;
  const worldW = compactPhone ? Math.round(Math.max(1220, viewportWidth * 1.48)) : Math.round(viewportWidth * 2.2);
  const worldH = compactPhone ? Math.round(Math.max(600, viewportHeight * 1.55)) : Math.round(viewportHeight * 1.85);
  const isCoop = mode === 'coop';

  const state = {
    mode,
    isCoop,
    chillMode: Boolean(chillMode),
    chillBoingCount: 0,
    petNibbleCount: 0,
    phase: 'title', // 'title' | 'playing' | 'victory' | 'gameover'
    time: 0,
    seed,
    rng,
    viewportWidth,
    viewportHeight,
    worldW,
    worldH,

    selectedHat,
    selectedAccessory,
    selectedTrail,
    selectedPet,
    selectedPaint,
    selectedHat2,
    selectedAccessory2,
    selectedPet2,
    selectedPaint2,
    emoteCount: 0,
    critterCheerCount: 0,
    landmarkCheerCount: 0,
    pirateShipCheerCount: 0,
    jumpRampCount: 0,
    carWashCount: 0,
    airborneStarsCollected: 0,

    stageIndex: 0,
    prevStageIndex: 0,
    prevRealmIndex: 0,
    stageTransition: 0, // 0..1 visual blend timer when evolving
    realmTransition: 0, // 0..1 smooth painted-backdrop cross-fade between realms
    evolutionBannerTimer: 0,
    evolutionBannerStage: 0,
    evolutionBannerFrom: 0,
    evoCinema: null, // Fast (~1.0-1.2s) non-blocking/skippable comic zoom-flash & realm-portal transition!
    warpPortal: null, // Swirling rainbow portal arrival animation from Tap-to-Warp Journey Map!
    pendingWheelBonus: null, // Banked Prize Wheel bonus triggered on next play start!
    feverTimer: 0, // Super Chomp Fever rainbow-magnet rush timer!
    feverDuration: 6.5,
    feverCount: 0,
    megaChompTimer: 0, // Giant Mega-Chomp rainbow mushroom/star power-up (~5.5s)!
    megaChompDuration: 5.5,
    megaChompCount: 0,
    slowMoTimer: 0,
    victoryTriggered: false,
    endlessMode: false,

    // 2-Player Co-op Brothers Together! High-Five, Rainbow Team Magnet Wave & Sibling Sparkle Burst state
    highFiveCooldown: 0,
    highFiveCount: 0,
    highFiveFlash: 0,
    teamWave: null,
    teamWaveCount: 0,
    siblingBurst: null,
    siblingBurstCount: 0,
    siblingBurstCooldown: 0,

    score: 0,
    eatenCount: 0,
    combo: 0,
    comboTimer: 0,
    bestCombo: 0,

    player: createPlayerObject(
      isCoop ? worldW * 0.5 - 105 : worldW * 0.5,
      worldH * 0.52,
      stage.minSize,
      1,
      1
    ),
    player2: isCoop
      ? createPlayerObject(worldW * 0.5 + 105, worldH * 0.52, stage.minSize, -1, 2)
      : null,

    camera: {
      x: worldW * 0.5,
      y: worldH * 0.52,
      zoom: stage.cameraZoom,
      zoomPulse: 0, // Dramatic temporary zoom-out/punch on evolution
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
      emoteRequested: false,
    },
    input2: {
      pointerActive: false,
      pointerScreenX: viewportWidth * 0.5,
      pointerScreenY: viewportHeight * 0.5,
      keyX: 0,
      keyY: 0,
      dashRequested: false,
      emoteRequested: false,
    },

    // Active twist / mini-game state
    activeEvent: null,
    eventCelebration: null, // Celebratory reward shower after a mini-game completes
    eventCooldown: 8,
    nextEventIndex: 0,
    discoTimer: 0, // Googly-eyed Disco Party surprise timer!
    duckParadeCount: 0, // Tracks rubber-duck conga parades triggered!

    // Random Mid-Realm Encounters (Runaway Ice Cream Truck, Sneezy Pepper Cloud, Meteor Piñata!)
    encounter: null,
    encounterCooldown: 14,
    encounterCounts: {
      ice_cream_truck: 0,
      sneezy_pepper: 0,
      meteor_pinata: 0,
    },

    // Interactive realm gimmicks & world toys (per-realm!)
    gimmicks: [],

    // Interactive background critters / props (per-realm, pure visual/score joy!)
    critters: [],

    // Hidden Treasure Chests & Surprise Eggs (v11 — joyful snack showers & occasional unlocks, zero stage-pacing shortcut!)
    hiddenTreasureCooldown: 11,
    treasureOpenedCount: 0,
    treasureBursts: [],
    treasureUnlockPop: null, // { kind, id, timer, maxTimer }

    // Stage 56/56 Grand Finale fireworks state
    finaleFireworks: [],
    finaleFireworkTimer: 0,

    // Interactive Title Screen Diorama ("Tap-to-Boop!") state
    titleDiorama: createTitleDioramaState(viewportWidth, viewportHeight),

    // Friendly Helper Buddy (Dolphin underwater / Star-Comet in space)
    helper: null, // { x, y, vx, vy, angle, facing, timer, maxTimer, phase, kind, dropTimer }

    // Giant Friendly Boss Encounter (Crowned Octopus / Cosmic Nebula Kraken with 3 pop-bubbles & expressive reactions!)
    boss: null, // { x, y, vx, vy, phase, radius, orbs, giggleTimer, reactionState, windupTimer, chargeTimer, bonkTimer, isSpace, life }
    defeatedBossFx: null, // Brief goofy dizzy-stars celebration linger right after boss defeat!

    // Expanding cinematic shockwaves (evolutions, supernovas, chest bursts)
    shockwaves: [],

    // Entities
    nextEntityId: 1,
    entities: [],
    specials: [],
    particles: [],
    _particlePool: [],
    popups: [],
    ambientBubbles: [],

    // Events emitted this tick for audio/HUD hooks
    tickEvents: [],
  };

  syncPlayerPets(state);
  initAmbient(state);
  populateWorld(state, 26);
  populateRealmGimmicks(state);
  populateRealmCritters(state);
  return state;
}

function initAmbient(state) {
  state.ambientBubbles = [];
  for (let i = 0; i < 48; i++) {
    state.ambientBubbles.push({
      x: state.rng() * state.worldW,
      y: state.rng() * state.worldH,
      r: 2 + state.rng() * 7.5,
      speed: 14 + state.rng() * 34,
      wobble: state.rng() * Math.PI * 2,
      alpha: 0.2 + state.rng() * 0.45,
      layer: state.rng(),
      hue: Math.floor(state.rng() * 360),
    });
  }
}

export function startGame(state, mode = state.mode) {
  const bankedBonus = state.pendingWheelBonus || null;
  const fresh = createInitialState({
    mode,
    viewportWidth: state.viewportWidth,
    viewportHeight: state.viewportHeight,
    seed: (state.seed + 9973) & 0xfffffff,
    selectedHat: state.selectedHat,
    selectedAccessory: state.selectedAccessory,
    selectedTrail: state.selectedTrail,
    selectedPet: state.selectedPet,
    selectedPaint: state.selectedPaint,
    selectedHat2: state.selectedHat2,
    selectedAccessory2: state.selectedAccessory2,
    selectedPet2: state.selectedPet2,
    selectedPaint2: state.selectedPaint2,
    chillMode: state.chillMode,
  });
  fresh.phase = 'playing';
  fresh.player.invulnTimer = 1.6;
  if (fresh.player2) {
    fresh.player2.invulnTimer = 1.6;
  }
  Object.assign(state, fresh);
  state.tickEvents.push({ type: 'start', mode });

  // Apply any banked Prize Wheel bonus cleanly (never skips stages!)
  if (bankedBonus === 'mega_chomp') {
    triggerMegaChomp(state, 6.0);
  } else if (bankedBonus === 'disco_party') {
    triggerDiscoParty(state, 8.0);
  } else if (bankedBonus === 'rainbow_fever') {
    triggerFever(state, 6.5);
  }
  state.pendingWheelBonus = null;
  return state;
}

export function continueEndless(state) {
  state.phase = 'playing';
  state.endlessMode = true;
  state.player.invulnTimer = 1.5;
  if (state.player2) {
    state.player2.invulnTimer = 1.5;
  }
  state.tickEvents.push({ type: 'endless' });
}

export function setStageForTesting(state, stageIndex) {
  const clamped = Math.max(0, Math.min(STAGES.length - 1, stageIndex));
  const prevStage = STAGES[state.stageIndex] || STAGES[0];
  const stage = STAGES[clamped];
  state.prevStageIndex = state.stageIndex;
  state.prevRealmIndex = prevStage.realmIndex;
  state.stageIndex = clamped;
  state.stageTransition = 0.85;
  state.realmTransition = prevStage.realmIndex !== stage.realmIndex ? 1.0 : 0;
  state.player.size = stage.minSize + (stage.nextSize - stage.minSize) * 0.24;
  state.player.targetSize = state.player.size;
  if (state.player2) {
    state.player2.size = state.player.size;
    state.player2.targetSize = state.player.targetSize;
  }
  state.camera.zoom = stage.cameraZoom;
  state.camera.zoomPulse = 0;
  state.entities = [];
  state.specials = [];
  state.treasureBursts = [];
  state.treasureUnlockPop = null;
  state.hiddenTreasureCooldown = 9;
  state.boss = null;
  state.defeatedBossFx = null;
  state.helper = null;
  state.discoTimer = 0;
  state.megaChompTimer = 0;
  state.encounter = null;
  const initCount = stage.isBlackHole ? 34 : (stage.isSpace || stage.biome === 'kitchen' || stage.biome === 'micro' || stage.biome === 'ice' || stage.biome === 'sky') ? 30 : 26;
  populateWorld(state, initCount);
  populateRealmGimmicks(state);
  populateRealmCritters(state);
  return state;
}

export const SIBLING_BURST_HONK_WINDOW = 1.55;

export function triggerHeroEmote(state, playerNum = 1) {
  const res = triggerHeroEmoteCore(state, playerNum, {
    getPlayerVisualRadius,
    spawnShockwave,
    emitParticles,
  });
  if (res && res.triggered && state.isCoop && state.player2) {
    const acting = playerNum === 2 ? state.player2 : state.player;
    const other = playerNum === 2 ? state.player : state.player2;
    acting.lastEmoteTime = state.time;
    if (
      other &&
      typeof other.lastEmoteTime === 'number' &&
      other.lastEmoteTime >= 0 &&
      Math.abs(state.time - other.lastEmoteTime) <= SIBLING_BURST_HONK_WINDOW &&
      (state.siblingBurstCooldown || 0) <= 0
    ) {
      acting.lastEmoteTime = -99;
      other.lastEmoteTime = -99;
      if (triggerSiblingSparkleBurst(state, { triggerSource: 'coop_honk' })) {
        res.siblingBurstTriggered = true;
      }
    }
  }
  return res;
}

/**
 * 2-Player Co-op Super Sibling Sparkle Burst!
 * Triggered when P1 and P2 both Honk/Emote within ~1.5s of each other OR high-five while dashing.
 * Unleashes a synchronized rainbow confetti ring, happy chord fanfare, and brief magnet pull
 * of nearby edible snacks — ZERO stage-growth shortcut (never alters player.size/targetSize!).
 */
export function triggerSiblingSparkleBurst(state, { duration = 2.8, triggerSource = 'coop_honk' } = {}) {
  if (!state.isCoop || !state.player2) return false;
  const p1 = state.player;
  const p2 = state.player2;
  const stage = STAGES[state.stageIndex] || STAGES[0];
  const mx = (p1.x + p2.x) * 0.5;
  const my = (p1.y + p2.y) * 0.5;

  state.siblingBurst = {
    timer: duration,
    maxTimer: duration,
    x: mx,
    y: my,
    ringProgress: 0,
    triggerSource,
    pulledCount: 0,
  };
  state.siblingBurstCooldown = Math.max(state.siblingBurstCooldown || 0, 2.5);
  state.siblingBurstCount = (state.siblingBurstCount || 0) + 1;
  state.score = (state.score || 0) + 100;

  p1.siblingBurstTimer = Math.max(p1.siblingBurstTimer || 0, duration);
  p2.siblingBurstTimer = Math.max(p2.siblingBurstTimer || 0, duration);
  p1.joyTimer = Math.max(p1.joyTimer || 0, 1.45);
  p2.joyTimer = Math.max(p2.joyTimer || 0, 1.45);
  p1.gulpTimer = Math.max(p1.gulpTimer || 0, 0.32);
  p2.gulpTimer = Math.max(p2.gulpTimer || 0, 0.32);
  state.camera.shake = Math.max(state.camera.shake, 7.5);
  state.camera.flash = Math.max(state.camera.flash, 0.24);
  state.camera.flashColor = '#fde047';

  // Synchronized expanding rainbow shockwave rings around the brothers' midpoint & both heroes!
  spawnShockwave(state, mx, my, 275, '#ff4d79', 6.5);
  spawnShockwave(state, mx, my, 225, '#fde047', 6);
  spawnShockwave(state, mx, my, 175, '#4ade80', 5.5);
  spawnShockwave(state, mx, my, 130, '#38f8ff', 5);
  spawnShockwave(state, p1.x, p1.y, 125, '#38f8ff', 4.5);
  spawnShockwave(state, p2.x, p2.y, 125, '#ff52d9', 4.5);

  // Synchronized Rainbow Confetti Ring (32 crisp confetti tiles fanning evenly around 360°!)
  const rainbow = ['#ff4d79', '#ff9e3d', '#fde047', '#4ade80', '#38f8ff', '#c084fc', '#ff52d9'];
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const spd = 165 + (i % 3) * 48;
    state.particles.push({
      x: mx + Math.cos(a) * 32,
      y: my + Math.sin(a) * 32,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      r: 6 + (i % 3) * 2,
      color: rainbow[i % rainbow.length],
      life: 1.05,
      maxLife: 1.05,
      gravity: 0,
      kind: 'confetti',
      rot: a,
      vrot: (i % 2 === 0 ? 1 : -1) * 5.2,
    });
  }
  if (state.particles.length > 260) {
    state.particles.splice(0, state.particles.length - 260);
  }

  // Extra joyous sparkle stars & sibling hearts around both P1 and P2!
  emitParticles(state, p1.x, p1.y, 10, ['#38f8ff', '#fde047', '#ffffff', '#4ade80'], {
    kind: 'star',
    ringRadius: 24,
    minSpeed: 95,
    maxSpeed: 245,
    minR: 5,
    maxR: 10,
    life: 0.9,
  });
  emitParticles(state, p2.x, p2.y, 10, ['#ff52d9', '#fde047', '#ffffff', '#ff7b54'], {
    kind: 'heart',
    ringRadius: 24,
    minSpeed: 95,
    maxSpeed: 245,
    minR: 5.5,
    maxR: 10.5,
    life: 0.92,
  });

  const pVisR = getPlayerVisualRadius(state);
  addPopup(state, mx, my - pVisR * 2.55, '🌈✨💖', '#fde047', 1.45);
  state.tickEvents.push({
    type: 'sibling_sparkle_burst',
    realmId: stage.realmId,
    triggerSource,
    count: state.siblingBurstCount,
    x: mx,
    y: my,
  });
  return true;
}

/**
 * Tap-to-Warp Journey Map transition: jumps directly into any realm/stage
 * in both 1-Player and 2-Player Co-op with a colorful swirling portal arrival,
 * starting cleanly at stage.minSize so Boaz's longer stage pacing stays intact!
 */
export function warpToStage(state, stageIndex) {
  const clamped = Math.max(0, Math.min(STAGES.length - 1, Number(stageIndex) || 0));
  const prevStage = STAGES[state.stageIndex] || STAGES[0];
  const stage = STAGES[clamped];

  setStageForTesting(state, clamped);
  state.player.size = stage.minSize;
  state.player.targetSize = stage.minSize;
  state.player.invulnTimer = 1.65;
  state.player.joyTimer = 1.1;
  state.player.x = state.isCoop ? state.worldW * 0.5 - 105 : state.worldW * 0.5;
  state.player.y = state.worldH * 0.52;
  state.player.vx = 0;
  state.player.vy = 0;
  if (state.player2) {
    state.player2.size = stage.minSize;
    state.player2.targetSize = stage.minSize;
    state.player2.invulnTimer = 1.65;
    state.player2.joyTimer = 1.1;
    state.player2.x = state.worldW * 0.5 + 105;
    state.player2.y = state.worldH * 0.52;
    state.player2.vx = 0;
    state.player2.vy = 0;
  }
  syncPlayerPets(state);
  state.camera.x = state.worldW * 0.5;
  state.camera.y = state.worldH * 0.52;
  state.camera.flash = 0.28;
  state.camera.flashColor = '#38f8ff';
  state.camera.zoomPulse = 0.14;

  state.warpPortal = {
    timer: 1.15,
    maxTimer: 1.15,
    fromStage: prevStage.index,
    toStage: clamped,
    fromRealm: prevStage.realmIndex,
    toRealm: stage.realmIndex,
    accent: stage.accent,
    accentAlt: stage.accentAlt,
  };

  for (const p of getActivePlayers(state)) {
    spawnShockwave(state, p.x, p.y, 290, '#38f8ff', 8);
    spawnShockwave(state, p.x, p.y, 210, '#ff52d9', 6);
    emitParticles(state, p.x, p.y, 22, ['#38f8ff', '#fde047', '#ff52d9', '#c084fc', '#ffffff'], {
      kind: 'star',
      ringRadius: 24,
      minSpeed: 120,
      maxSpeed: 340,
      minR: 5,
      maxR: 11,
      life: 0.9,
    });
  }

  state.tickEvents.push({
    type: 'portal_warp',
    stageIndex: clamped,
    realmIndex: stage.realmIndex,
    realmId: stage.realmId,
    isCoop: Boolean(state.isCoop),
  });
  return state;
}

/**
 * Joyful bonus star shower triggered from the Surprise Prize Wheel!
 * Spawns sparkling collectible bonus snacks (zero stage-pacing shortcut!).
 */
export function spawnStarShower(state, count = 10) {
  const players = getActivePlayers(state);
  const cx = players.length > 1 ? (players[0].x + players[1].x) * 0.5 : players[0].x;
  const cy = players.length > 1 ? (players[0].y + players[1].y) * 0.5 : players[0].y;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.25;
    const dist = 105 + (i % 3) * 34;
    const x = clamp(cx + Math.cos(a) * dist, 95, state.worldW - 95);
    const y = clamp(cy + Math.sin(a) * dist, 95, state.worldH - 95);
    const sp = spawnSpecial(state, 'treasure_snack', x, y);
    sp.vx = Math.cos(a) * 140;
    sp.vy = Math.sin(a) * 140;
    sp.snackHue = (i * 42) % 360;
  }
  spawnShockwave(state, cx, cy, 240, '#fde047', 7);
  emitParticles(state, cx, cy, 24, ['#fde047', '#38f8ff', '#ff52d9', '#4ade80', '#ffffff'], {
    kind: 'confetti',
    minSpeed: 110,
    maxSpeed: 330,
    minR: 5,
    maxR: 10,
    life: 0.95,
  });
}

/**
 * Unleash the 2-Player Co-op Rainbow Team Magnet Wave connecting P1 and P2!
 * Gently draws nearby edible snacks toward BOTH brothers with cheerful chimes.
 * Never grants free stage jumps or inflates player.targetSize.
 */
export function triggerCoopTeamWave(state, { duration = 3.8 } = {}) {
  if (!state.isCoop || !state.player2) return false;
  const p1 = state.player;
  const p2 = state.player2;
  const stage = STAGES[state.stageIndex] || STAGES[0];
  const mx = (p1.x + p2.x) * 0.5;
  const my = (p1.y + p2.y) * 0.5;

  state.teamWave = {
    timer: duration,
    maxTimer: duration,
    pulsePhase: 0,
    pulledCount: 0,
  };
  state.teamWaveCount = (state.teamWaveCount || 0) + 1;
  state.highFiveCooldown = Math.max(state.highFiveCooldown || 0, 2.2);
  state.highFiveFlash = 1.0;
  p1.highFiveTimer = Math.max(p1.highFiveTimer || 0, duration);
  p2.highFiveTimer = Math.max(p2.highFiveTimer || 0, duration);
  p1.joyTimer = Math.max(p1.joyTimer || 0, 1.2);
  p2.joyTimer = Math.max(p2.joyTimer || 0, 1.2);
  p1.dashEnergy = Math.min(1, p1.dashEnergy + 0.45);
  p2.dashEnergy = Math.min(1, p2.dashEnergy + 0.45);
  state.camera.shake = Math.max(state.camera.shake, 8);
  state.camera.flash = Math.max(state.camera.flash, 0.22);
  state.camera.flashColor = '#ff79c6';

  spawnShockwave(state, mx, my, 240, '#38f8ff', 6.5);
  spawnShockwave(state, mx, my, 185, '#fde047', 6);
  spawnShockwave(state, mx, my, 135, '#ff52d9', 5.5);
  emitParticles(state, mx, my, 16, ['#ff4d79', '#ff79c6', '#fde047', '#38f8ff', '#4ade80', '#c084fc'], {
    kind: 'heart',
    ringRadius: 20,
    minSpeed: 105,
    maxSpeed: 295,
    minR: 6,
    maxR: 11,
    life: 0.92,
  });
  emitParticles(state, mx, my, 18, ['#fde047', '#38f8ff', '#ff52d9', '#ffffff'], {
    kind: 'star',
    ringRadius: 22,
    minSpeed: 115,
    maxSpeed: 320,
    minR: 5,
    maxR: 10,
    life: 0.88,
  });
  state.tickEvents.push({
    type: 'team_wave',
    realmId: stage.realmId,
    count: state.teamWaveCount,
    x: mx,
    y: my,
  });
  return true;
}

export function triggerVictoryFinale(state) {
  const finalIdx = STAGES.length - 1;
  const finalStage = STAGES[finalIdx];
  if (state.stageIndex !== finalIdx) {
    setStageForTesting(state, finalIdx);
  }
  state.prevStageIndex = finalIdx;
  state.prevRealmIndex = finalStage.realmIndex;
  state.realmTransition = 0;
  state.stageTransition = 0;
  state.activeEvent = null;
  state.eventCelebration = null;
  state.evolutionBannerTimer = 0;
  state.evoCinema = null;
  state.boss = null;
  state.defeatedBossFx = null;
  state.player.size = finalStage.nextSize + 10;
  state.player.targetSize = finalStage.nextSize + 10;
  if (state.player2) {
    state.player2.size = state.player.size;
    state.player2.targetSize = state.player.targetSize;
  }
  state.victoryTriggered = true;
  state.endlessMode = false;
  state.phase = 'victory';
  state.camera.flash = 0.45;
  state.camera.flashColor = '#ffd166';
  state.finaleFireworks = [];
  state.finaleFireworkTimer = 0.25;
  // Seed an immediate dazzling bouquet of cosmic fireworks framing the Victory card!
  const seedPos = [
    { xFrac: 0.13, yFrac: 0.22, color: '#fde047', radius: 155 },
    { xFrac: 0.87, yFrac: 0.22, color: '#38f8ff', radius: 165 },
    { xFrac: 0.14, yFrac: 0.74, color: '#ff52d9', radius: 145 },
    { xFrac: 0.86, yFrac: 0.74, color: '#7bf1a8', radius: 150 },
    { xFrac: 0.5, yFrac: 0.11, color: '#ff9e3d', radius: 135 },
    { xFrac: 0.24, yFrac: 0.48, color: '#c084fc', radius: 120 },
    { xFrac: 0.76, yFrac: 0.48, color: '#fde047', radius: 125 },
  ];
  for (let i = 0; i < seedPos.length; i++) {
    const sp = seedPos[i];
    state.finaleFireworks.push({
      xFrac: sp.xFrac,
      yFrac: sp.yFrac,
      color: sp.color,
      radius: sp.radius,
      spokes: 16 + (i % 3) * 2,
      spin: i * 0.42,
      life: 1.32 - (i % 4) * 0.14,
      maxLife: 1.75,
    });
  }
  spawnShockwave(state, state.player.x, state.player.y, 520, '#ffd166', 12);
  emitParticles(state, state.player.x, state.player.y, 60, ['#ff595e', '#ffca3a', '#8ac926', '#38f8ff', '#d946ef'], {
    kind: 'confetti',
    minSpeed: 140,
    maxSpeed: 460,
    minR: 5,
    maxR: 12,
    life: 1.6,
  });
  state.tickEvents.push({ type: 'victory' });
  return state;
}

export function getMegaChompScale(state) {
  if (!state || !(state.megaChompTimer > 0)) return 1.0;
  const dur = Math.max(0.5, state.megaChompDuration || 5.5);
  const elapsed = dur - state.megaChompTimer;
  if (elapsed < 0.25) {
    const p = elapsed / 0.25;
    return 1.0 + 0.74 * (1 - Math.pow(1 - p, 3));
  }
  if (state.megaChompTimer < 0.35) {
    const p = state.megaChompTimer / 0.35;
    return 1.0 + 0.74 * p;
  }
  return 1.74;
}

export function getPlayerVisualRadius(state) {
  const stage = STAGES[state.stageIndex];
  const prog = getStageProgress(state.player.size, stage);
  const megaScale = getMegaChompScale(state);
  if (stage.isBlackHole) {
    const extra = Math.min(1.0, (state.player.size - stage.minSize) / Math.max(1, stage.nextSize - stage.minSize));
    return (44 + extra * 12) * Math.min(1.42, megaScale);
  }
  return (27 + prog * 21) * megaScale;
}

export function isEntityEdible(state, entity) {
  if (state.megaChompTimer > 0) return true;
  if (state.feverTimer > 0) return true;
  if (state.activeEvent?.type === 'rainbow_rush') return true;
  if (STAGES[state.stageIndex].isBlackHole) return true;
  return entity.size <= state.player.size * EAT_RATIO;
}

export function isEntityDangerous(state, entity) {
  if (state.megaChompTimer > 0) return false;
  if (state.feverTimer > 0) return false;
  if (state.activeEvent?.type === 'rainbow_rush') return false;
  if (state.activeEvent?.type === 'bubble_frenzy') return false;
  if (STAGES[state.stageIndex].isBlackHole) return false;
  return entity.size >= state.player.size * DANGER_RATIO;
}

/**
 * Giant Mega-Chomp Power-Up!
 * Turns the hero(es) HUGE with a blazing rainbow aura for ~5.5 seconds so they
 * can hilariously chomp even bigger predators with comic screen-shake and giant burp bubbles!
 */
export function triggerMegaChomp(state, duration = 5.5) {
  state.megaChompTimer = duration;
  state.megaChompDuration = duration;
  state.megaChompCount = (state.megaChompCount || 0) + 1;
  state.camera.shake = Math.max(state.camera.shake, 15);
  state.camera.flash = Math.max(state.camera.flash, 0.42);
  state.camera.flashColor = '#fde047';
  const players = getActivePlayers(state);
  for (const p of players) {
    p.joyTimer = 1.4;
    p.gulpTimer = 0.42;
    p.burpTimer = 0.65;
    spawnShockwave(state, p.x, p.y, 260, '#ff52d9', 8);
    spawnShockwave(state, p.x, p.y, 185, '#fde047', 6);
    emitParticles(state, p.x, p.y, 28, ['#ff595e', '#ffca3a', '#8ac926', '#38f8ff', '#d946ef'], {
      kind: 'star',
      minSpeed: 120,
      maxSpeed: 360,
      minR: 6,
      maxR: 13,
      life: 0.95,
    });
    emitParticles(state, p.x, p.y - 24, 9, ['#5ef2ff', '#ff8fab', '#fde047', '#ffffff'], {
      kind: 'bubble',
      angle: -Math.PI * 0.5,
      spread: 1.2,
      minSpeed: 70,
      maxSpeed: 190,
      minR: 8,
      maxR: 16,
      gravity: -90,
      life: 1.0,
    });
  }
  addPopup(state, state.player.x, state.player.y - getPlayerVisualRadius(state) * 1.95, '🍄✨', '#fde047', 1.55);
  state.tickEvents.push({ type: 'mega_chomp_start', count: state.megaChompCount });
  return state;
}

/**
 * Mid-Realm Random Encounters (100% Visual, Icon-Driven, Joyful, Never Punishing!)
 *  - 'ice_cream_truck' : Runaway Ice Cream Truck in Wheels dropping rainbow popsicles + jingle!
 *  - 'sneezy_pepper'   : Sneezy Pepper Cloud in Kitchen doing a giant cartoon sneeze of golden seasoning!
 *  - 'meteor_pinata'   : Cosmic Meteor Piñata in Star Ocean / Multiverse bonking open into star-candy!
 */
export function triggerRealmEncounter(state, kindOverride = null) {
  const stage = STAGES[state.stageIndex] || STAGES[0];
  let kind = kindOverride;
  if (!kind) {
    if (stage.realmId === 'wheels') kind = 'ice_cream_truck';
    else if (stage.realmId === 'kitchen') kind = 'sneezy_pepper';
    else if (stage.realmId === 'cosmos' || stage.realmId === 'multiverse') kind = 'meteor_pinata';
    else return null;
  }

  const cx = state.camera.x || state.worldW * 0.5;
  const cy = state.camera.y || state.worldH * 0.5;
  state.encounterCounts = state.encounterCounts || { ice_cream_truck: 0, sneezy_pepper: 0, meteor_pinata: 0 };
  state.encounterCounts[kind] = (state.encounterCounts[kind] || 0) + 1;

  if (kind === 'ice_cream_truck') {
    const startX = clamp(cx - 460, 80, state.worldW - 220);
    const roadY = clamp(state.worldH * 0.5 + 34, 150, state.worldH - 130);
    state.encounter = {
      id: state.nextEntityId++,
      kind: 'ice_cream_truck',
      x: startX,
      y: roadY,
      vx: 225,
      vy: 0,
      angle: 0,
      radius: 54,
      phase: 0,
      life: 11.5,
      maxLife: 11.5,
      dropTimer: 0.45,
      jingleTimer: 0.1,
      jingleStep: 0,
      boopCooldown: 0,
    };
    // Seed an immediate appetizing trail of 4 rainbow popsicles right behind the truck!
    for (let k = 1; k <= 4; k++) {
      spawnSpecial(
        state,
        'rainbow_popsicle',
        clamp(startX - k * 66 + 130, 75, state.worldW - 75),
        clamp(roadY + Math.sin(k * 1.1) * 32, 110, state.worldH - 95)
      );
    }
    spawnShockwave(state, startX, roadY, 175, '#f472b6', 6);
    state.tickEvents.push({ type: 'encounter_start', kind, realmId: stage.realmId });
    return state.encounter;
  }

  if (kind === 'sneezy_pepper') {
    const px = clamp(cx + 120, 180, state.worldW - 180);
    const py = clamp(cy - 35, 165, state.worldH - 170);
    state.encounter = {
      id: state.nextEntityId++,
      kind: 'sneezy_pepper',
      x: px,
      y: py,
      vx: -26,
      vy: 0,
      angle: 0,
      radius: 56,
      phase: 0,
      life: 8.5,
      maxLife: 8.5,
      state: 'windup', // 'windup' -> 'sneeze'
      stateTimer: 1.05,
      sneezeBurst: 0,
      sneezeCount: 0,
      boopCooldown: 0,
    };
    spawnShockwave(state, px, py, 160, '#fbbf24', 5);
    state.tickEvents.push({ type: 'encounter_start', kind, realmId: stage.realmId });
    return state.encounter;
  }

  if (kind === 'meteor_pinata') {
    const mx = clamp(cx + 210, 180, state.worldW - 180);
    const my = clamp(cy - 40, 160, state.worldH - 160);
    state.encounter = {
      id: state.nextEntityId++,
      kind: 'meteor_pinata',
      x: mx,
      y: my,
      vx: -62,
      vy: 28,
      angle: 0,
      radius: 54,
      phase: 0,
      life: 15.0,
      maxLife: 15.0,
      hp: 3,
      maxHp: 3,
      hitCooldown: 0,
      wobble: 0,
    };
    spawnShockwave(state, mx, my, 190, '#c084fc', 6);
    state.tickEvents.push({ type: 'encounter_start', kind, realmId: stage.realmId });
    return state.encounter;
  }

  return null;
}

export function triggerFever(state, duration = 6.5) {
  state.feverTimer = duration;
  state.feverDuration = duration;
  state.feverCount = (state.feverCount || 0) + 1;
  state.camera.shake = Math.max(state.camera.shake, 11);
  state.camera.flash = Math.max(state.camera.flash, 0.36);
  state.camera.flashColor = '#fde047';
  spawnShockwave(state, state.player.x, state.player.y, 260, '#fde047', 8);
  spawnShockwave(state, state.player.x, state.player.y, 185, '#ff52d9', 5);
  emitParticles(state, state.player.x, state.player.y, 28, ['#ff595e', '#ffca3a', '#8ac926', '#38f8ff', '#d946ef'], {
    kind: 'confetti',
    minSpeed: 100,
    maxSpeed: 340,
    minR: 5,
    maxR: 11,
    life: 0.95,
  });
  state.tickEvents.push({ type: 'fever_start', count: state.feverCount });
}

/**
 * Weird-and-Funny Surprise #1: Googly-Eyed Disco Party!
 * Sweeping colorful spotlights dance across the arena, every creature puts on
 * hilarious neon party shades, and golden disco stars rain down! (100% icon-driven!)
 */
export function triggerDiscoParty(state, duration = 8.0) {
  state.discoTimer = duration;
  state.camera.shake = Math.max(state.camera.shake, 10);
  state.camera.flash = Math.max(state.camera.flash, 0.36);
  state.camera.flashColor = '#ff52d9';
  state.player.joyTimer = 1.2;
  state.score += 180;
  spawnShockwave(state, state.player.x, state.player.y, 280, '#ff52d9', 7);
  spawnShockwave(state, state.player.x, state.player.y, 190, '#38f8ff', 5);
  emitParticles(state, state.player.x, state.player.y, 32, ['#ff52d9', '#38f8ff', '#fde047', '#4ade80', '#a855f7'], {
    kind: 'confetti',
    minSpeed: 110,
    maxSpeed: 360,
    minR: 5,
    maxR: 12,
    life: 1.05,
  });
  // Drop a joyful ring of gleaming disco star-treats around the hero!
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const dist = 165 + (k % 2) * 75;
    spawnSpecial(
      state,
      'pinata_star',
      clamp(state.player.x + Math.cos(a) * dist, 90, state.worldW - 90),
      clamp(state.player.y + Math.sin(a) * dist, 110, state.worldH - 90)
    );
  }
  addPopup(state, state.player.x, state.player.y - 46, '🪩', '#fde047', 1.6);
  state.tickEvents.push({ type: 'disco_party' });
  return state;
}

/**
 * Weird-and-Funny Surprise #2: Mystery Polka-Dot Gift Box!
 * Bursts open into a hilarious Rubber Duck Conga Parade + Disco/Rainbow burst!
 */
export function triggerMysteryBoxSurprise(state, x = state.player.x, y = state.player.y) {
  state.duckParadeCount = (state.duckParadeCount || 0) + 1;
  state.camera.shake = Math.max(state.camera.shake, 12);
  state.camera.flash = Math.max(state.camera.flash, 0.34);
  state.camera.flashColor = '#fde047';
  state.player.joyTimer = 1.0;
  state.score += 150;
  spawnShockwave(state, x, y, 240, '#fde047', 7);
  emitParticles(state, x, y, 30, ['#fde047', '#ff52d9', '#38f8ff', '#fb923c', '#7bf1a8'], {
    kind: 'confetti',
    minSpeed: 100,
    maxSpeed: 340,
    minR: 5,
    maxR: 11,
    life: 1.0,
  });

  // Launch a comical conga-line parade of 7 squeaky golden rubber ducks!
  const startX = clamp(state.player.x - 360, 75, state.worldW - 520);
  const paradeY = clamp(state.player.y + 40, 150, state.worldH - 130);
  for (let k = 0; k < 7; k++) {
    const duck = spawnSpecial(state, 'parade_duck', clamp(startX + k * 78, 70, state.worldW - 70), paradeY + Math.sin(k * 0.9) * 26);
    duck.phase = k * 0.85;
  }
  // Alternate fun bonus: every 2nd box also sparks Disco Party spotlights!
  if (state.duckParadeCount % 2 === 0) {
    state.discoTimer = Math.max(state.discoTimer || 0, 6.5);
  }
  addPopup(state, x, y - 42, '🎁', '#ff52d9', 1.55);
  state.tickEvents.push({ type: 'mystery_pop' });
  return state;
}

function getEntityVisualRadius(state, entitySize) {
  const pVis = getPlayerVisualRadius(state);
  const stage = STAGES[state.stageIndex];
  const ratio = entitySize / Math.max(1, state.player.size);
  if (stage.isBlackHole) {
    // Bold, abundant, awe-inspiring multi-scale cosmic targets (galaxies, mini-universes, pulsars, wormholes!)
    const mapped = 0.56 + Math.min(0.68, Math.pow(Math.max(0.24, ratio), 0.72) * 0.68);
    return Math.max(24, Math.min(64, pVis * mapped));
  }
  const mapped = ratio >= 1
    ? 1 + Math.pow(ratio - 1, 0.78) * 0.92
    : Math.pow(Math.max(0.18, ratio), 0.85);
  return Math.max(13, Math.min(74, pVis * mapped));
}

export function spawnShockwave(state, x, y, maxR, color, width = 5) {
  if (state.shockwaves.length > 10) state.shockwaves.shift();
  const cappedR = Math.min(185, maxR);
  state.shockwaves.push({
    x,
    y,
    r: 12,
    maxR: cappedR,
    color,
    width: Math.min(6, width),
    life: 0.42,
    maxLife: 0.42,
  });
}

export function spawnCreature(state, opts = {}) {
  if (state.entities.length >= MAX_ENTITIES) return null;
  const rng = state.rng;
  const stage = STAGES[state.stageIndex];

  const canSpawnPredator =
    stage.predatorSpecies.length > 0 &&
    state.activeEvent?.type !== 'bubble_frenzy' &&
    state.activeEvent?.type !== 'vortex_feast' &&
    state.activeEvent?.type !== 'comet_rush';

  const predatorChance = state.mode === 'turbo' ? 0.25 : 0.17;
  const isPredator = opts.forcePredator ?? (canSpawnPredator && !opts.forcePrey && rng() < predatorChance);

  const pool = isPredator ? stage.predatorSpecies : stage.preySpecies;
  const speciesId = opts.speciesId || pool[Math.floor(rng() * pool.length)];
  const spec = SPECIES[speciesId] || SPECIES.diatom;

  let size;
  if (opts.size != null) {
    size = opts.size;
  } else if (isPredator) {
    const mult = 1.24 + rng() * 0.42;
    size = Math.min(stage.nextSize * 1.18, state.player.size * mult);
    if (size < state.player.size * (DANGER_RATIO + 0.12)) {
      size = state.player.size * (DANGER_RATIO + 0.14);
    }
  } else {
    const mult = 0.36 + rng() * 0.48;
    size = Math.max(stage.minSize * 0.32, state.player.size * mult);
    size = Math.min(size, state.player.size * (EAT_RATIO - 0.08));
  }

  let x = opts.x;
  let y = opts.y;
  const topSafeY = state.viewportHeight <= 460 ? Math.max(150, Math.round(state.worldH * 0.34)) : 80;
  if (x == null || y == null) {
    const safeDist = isPredator ? 360 : 170;
    for (let tries = 0; tries < 10; tries++) {
      if (opts.edgeSpawn) {
        const fromLeft = rng() < 0.5;
        x = fromLeft ? 40 + rng() * 90 : state.worldW - 40 - rng() * 90;
        y = topSafeY + rng() * Math.max(80, state.worldH - topSafeY - 70);
      } else {
        x = 80 + rng() * (state.worldW - 160);
        y = topSafeY + rng() * Math.max(80, state.worldH - topSafeY - 80);
      }
      if (stage.biome === 'sky') {
        const surfY = state.worldH * stage.surfaceYRatio;
        if (spec.behavior === 'surface') {
          y = surfY - 12 + (rng() - 0.5) * 20;
        } else if (spec.behavior === 'sky' || spec.id === 'storm_dragon') {
          y = 70 + rng() * Math.max(80, surfY - 125);
        } else {
          y = surfY + 70 + rng() * Math.max(80, state.worldH - surfY - 110);
        }
      }
      const dx = x - state.player.x;
      const dy = y - state.player.y;
      if (dx * dx + dy * dy >= safeDist * safeDist) break;
    }
  }
  // Always keep ocean-surface species (sailboats, tropical islands) riding the waves in Sky realm!
  if (stage.biome === 'sky' && stage.hasWaterSurface && spec.behavior === 'surface') {
    y = state.worldH * stage.surfaceYRatio - 10 + (rng() - 0.5) * 10;
  }

  // Wheels Roundabout Polish: keep roadside buildings/helipads/props neatly tucked in the 4 outer grass quadrants,
  // completely clear of the roundabout and horizontal/vertical asphalt driving lanes!
  if (stage.realmId === 'wheels' && WHEELS_ROADSIDE_SPECIES.has(spec.id) && !opts.allowOnRoad) {
    if (x == null || y == null || isInWheelsDrivingLane(state, x, y, 28)) {
      const q = placeInWheelsOuterQuadrant(state, x, y, rng, 34);
      x = q.x;
      y = q.y;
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
    spinTimer: 0,
    scared: 0,
    alert: 0,
    vortexPull: 0,
    eyeLookX: dir,
    eyeLookY: 0,
  };

  state.entities.push(entity);
  return entity;
}

function populateWorld(state, count) {
  // Seed a lively, rich neighborhood right inside the player's viewport so every realm feels abundant immediately!
  const stage = STAGES[state.stageIndex];
  const isCompact = state.viewportHeight <= 460;
  const topSafeY = isCompact ? Math.max(195, Math.round(state.worldH * 0.38)) : 75;
  const nearCount = stage.isSpace
    ? Math.min(18, Math.floor(count * 0.58))
    : Math.min(14, Math.floor(count * 0.5));
  for (let i = 0; i < nearCount; i++) {
    const ring = i < 7 ? 0 : 1;
    const a = isCompact
      ? (-0.18 + (i / Math.max(1, nearCount - 1)) * (Math.PI + 0.36))
      : ((i / nearCount) * Math.PI * 2 + state.rng() * 0.38);
    const dist = ring === 0
      ? (145 + state.rng() * 190)
      : (325 + state.rng() * (stage.isSpace ? 260 : 210));
    let sy = clamp(state.player.y + Math.sin(a) * dist * 0.76, topSafeY, state.worldH - 75);
    if (stage.biome === 'sky' && stage.hasWaterSurface) {
      const surfY = state.worldH * stage.surfaceYRatio;
      sy = i % 5 === 0 ? surfY - 8 : clamp(sy, topSafeY + 20, surfY - 68);
    }
    spawnCreature(state, {
      forcePrey: i < nearCount - 2,
      x: clamp(state.player.x + Math.cos(a) * dist * 1.12, 75, state.worldW - 75),
      y: sy,
    });
  }
  for (let i = nearCount; i < count; i++) {
    spawnCreature(state, { edgeSpawn: false });
  }
}

export function spawnSpecial(state, type, x, y) {
  const rng = state.rng;
  const stage = STAGES[state.stageIndex];
  const sx = x ?? (180 + rng() * (state.worldW - 360));
  const sy = y ?? (140 + rng() * (state.worldH - 280));
  const isCometRing = type === 'comet_ring';
  const isSupernovaNode = type === 'supernova_node';
  const isChest = type === 'treasure_chest';
  const isSurpriseEgg = type === 'surprise_egg';
  const isTreasureSnack = type === 'treasure_snack';
  const isAirborneStar = type === 'airborne_star';
  const isBonusPearl = type === 'bonus_pearl' || type === 'pinata_star' || type === 'rainbow_popsicle' || type === 'golden_seasoning' || type === 'star_candy' || isTreasureSnack || isAirborneStar;
  const isSurpriseItem = type === 'mystery_box' || type === 'disco_ball' || type === 'parade_duck' || type === 'mega_chomp_orb' || isSurpriseEgg;
  const spec = {
    id: state.nextEntityId++,
    type, // 'pearl_bubble' | 'rainbow_star' | 'treasure_clam' | 'treasure_chest' | 'surprise_egg' | 'treasure_snack' | 'airborne_star' | 'vortex_portal' | 'frenzy_bubble' | 'comet_beacon' | 'comet_ring' | 'supernova_orb' | 'supernova_node' | 'helper_orb' | 'boss_crown' | 'bonus_pearl' | 'pinata_star' | 'mystery_box' | 'disco_ball' | 'parade_duck' | 'mega_chomp_orb' | 'rainbow_popsicle' | 'golden_seasoning' | 'star_candy'
    x: sx,
    y: sy,
    vx: isCometRing ? -(240 + rng() * 90) : type === 'parade_duck' ? 195 : isSupernovaNode ? (rng() - 0.5) * 45 : (isSurpriseEgg || isAirborneStar) ? 0 : isBonusPearl ? (rng() - 0.5) * 90 : (rng() - 0.5) * 58,
    vy: type === 'frenzy_bubble'
      ? -(85 + rng() * 75)
      : isCometRing
        ? (55 + rng() * 50)
        : (type === 'parade_duck' || isSurpriseEgg || isAirborneStar)
          ? 0
          : isBonusPearl
            ? -(35 + rng() * 45)
            : isChest
              ? 0
              : (rng() - 0.5) * 38,
    radius: isChest
      ? 42
      : isSurpriseEgg
        ? 38
        : isAirborneStar
          ? 27
          : isTreasureSnack
            ? 23
          : type === 'mystery_box' || type === 'disco_ball' || type === 'mega_chomp_orb'
            ? 36
            : type === 'parade_duck'
              ? 27
              : type === 'treasure_clam'
                ? 36
                : isCometRing
                  ? 34
                  : isSupernovaNode
                    ? 26
                    : isBonusPearl
                      ? 25
                      : type === 'frenzy_bubble'
                        ? (22 + rng() * 12)
                        : 29,
    hp: (type === 'treasure_clam' || isChest) ? 3 : 1,
    hitCooldown: 0,
    phase: rng() * Math.PI * 2,
    life: type === 'frenzy_bubble' ? 9 : isCometRing ? 8 : isSupernovaNode ? 10 : isTreasureSnack ? 14 : isBonusPearl ? 12 : isSurpriseEgg ? 28 : isChest ? 28 : isSurpriseItem ? 15 : 20,
    hue: Math.floor(rng() * 360),
    isSpace: stage.isSpace,
    realmId: stage.realmId || stage.biome || 'reef',
    snackKind: isTreasureSnack ? TREASURE_SNACK_KINDS[Math.floor(rng() * TREASURE_SNACK_KINDS.length)] : null,
  };
  state.specials.push(spec);
  return spec;
}

/**
 * Tuck a glowing Hidden Treasure Chest or Surprise Egg into a scenic spot in the active realm!
 * Icon-only, optional, never blocks driving lanes or HUD, works identically in 1P and 2P Co-op.
 */
export function spawnHiddenTreasure(state, { kind = null, x = null, y = null } = {}) {
  const rng = state.rng;
  const stage = STAGES[state.stageIndex] || STAGES[0];
  const realmId = stage.realmId || stage.biome || 'reef';
  const chosenKind = (kind === 'treasure_chest' || kind === 'surprise_egg')
    ? kind
    : (rng() < 0.52 ? 'surprise_egg' : 'treasure_chest');

  const isCompact = state.viewportHeight <= 460;
  const topSafe = isCompact ? Math.max(210, state.worldH * 0.34) : Math.max(190, state.worldH * 0.22);
  const botSafe = state.worldH - Math.max(120, state.worldH * 0.14);
  const maxY = stage.biome === 'sky' && stage.hasWaterSurface
    ? Math.max(topSafe + 70, state.worldH * stage.surfaceYRatio - 75)
    : botSafe;

  let tx = x;
  let ty = y;
  if (tx == null || ty == null) {
    const players = getActivePlayers(state);
    if (realmId === 'wheels') {
      let bestQ = null;
      let bestMinD = -1;
      for (let attempt = 0; attempt < 12; attempt++) {
        const q = placeInWheelsOuterQuadrant(state, null, null, rng, 46);
        const cyCand = clamp(q.y, topSafe, maxY);
        const minD = Math.min(...players.map((p) => Math.hypot(q.x - p.x, cyCand - p.y)));
        if (minD > bestMinD) {
          bestMinD = minD;
          bestQ = { x: q.x, y: cyCand };
        }
        if (minD >= 220) break;
      }
      tx = x ?? bestQ.x;
      ty = y ?? bestQ.y;
    } else {
      // Tuck into an inviting scenic off-center nook (~260–440px away from P1 & clear of BOTH P1 and P2 in Co-op!)
      let bestX = clamp(state.player.x + 300, 130, state.worldW - 130);
      let bestY = clamp(state.player.y, topSafe, maxY);
      let bestMinD = -1;
      for (let attempt = 0; attempt < 16; attempt++) {
        const angle = rng() * Math.PI * 2;
        const dist = (isCompact ? 220 : 280) + rng() * 150;
        const cxCand = clamp(state.player.x + Math.cos(angle) * dist, 130, state.worldW - 130);
        const cyCand = clamp(state.player.y + Math.sin(angle) * dist, topSafe, maxY);
        const minD = Math.min(...players.map((p) => Math.hypot(cxCand - p.x, cyCand - p.y)));
        if (minD > bestMinD) {
          bestMinD = minD;
          bestX = cxCand;
          bestY = cyCand;
        }
        if (minD >= (isCompact ? 175 : 210)) break;
      }
      tx = x ?? bestX;
      ty = y ?? bestY;
    }
  }

  const sp = spawnSpecial(state, chosenKind, tx, ty);
  sp.isHiddenTreasure = true;
  sp.realmId = realmId;
  return sp;
}

export function spawnHelperBuddy(state) {
  const stage = STAGES[state.stageIndex];
  const helperKind = stage.isSpace || stage.biome === 'sky'
    ? 'star_comet'
    : (stage.biome === 'micro' || stage.biome === 'reef' || stage.biome === 'world')
      ? 'baby_dolphin'
      : 'turbo_drone';
  state.helper = {
    x: state.player.x - state.player.facing * 95,
    y: state.player.y - 40,
    vx: 0,
    vy: 0,
    angle: 0,
    facing: state.player.facing,
    timer: 14,
    maxTimer: 14,
    phase: 0,
    kind: helperKind,
    dropTimer: 1.8,
  };
  spawnShockwave(state, state.helper.x, state.helper.y, 130, '#5ef2ff', 5);
  state.tickEvents.push({ type: 'helper_join', kind: state.helper.kind });
  return state.helper;
}

export function spawnBossEncounter(state) {
  const stage = STAGES[state.stageIndex];
  const bossDef = REALM_BOSSES[stage.realmIndex] || REALM_BOSSES[1];
  const bx = clamp(state.player.x + (state.player.facing > 0 ? 320 : -320), 220, state.worldW - 220);
  const by = clamp(state.player.y - 40, 180, state.worldH - 180);
  const initVx = -state.player.facing * 56;
  const initVy = 24;
  state.boss = {
    bossId: bossDef.id,
    realmId: bossDef.realmId,
    spriteKey: bossDef.spriteKey,
    isTopDown: Boolean(bossDef.isTopDown),
    accentColor: bossDef.accentColor,
    trailColor: bossDef.trailColor,
    trailKind: bossDef.trailKind,
    orbColor: bossDef.orbColor,
    x: bx,
    y: by,
    vx: initVx,
    vy: initVy,
    angle: Math.atan2(initVy, initVx),
    facing: initVx >= 0 ? 1 : -1,
    phase: 0,
    radius: 82,
    isSpace: stage.isSpace,
    giggleTimer: 0,
    // Expressive cartoon reaction & kid-friendly charge telegraph state!
    reactionState: 'normal', // 'normal' | 'windup' | 'charge' | 'bonked'
    windupCooldown: 2.8,
    windupTimer: 0,
    windupDuration: 1.15,
    chargeTimer: 0,
    chargeDuration: 0.85,
    chargeDirX: -state.player.facing || 1,
    chargeDirY: 0,
    bonkTimer: 0,
    bonkDuration: 0.95,
    bonkCount: 0,
    life: 24,
    orbs: [
      { angle: 0, active: true, hitFlash: 0 },
      { angle: (Math.PI * 2) / 3, active: true, hitFlash: 0 },
      { angle: (Math.PI * 4) / 3, active: true, hitFlash: 0 },
    ],
  };
  state.defeatedBossFx = null;
  spawnShockwave(state, bx, by, 210, bossDef.accentColor, 7);
  state.tickEvents.push({ type: 'boss_appear', bossId: bossDef.id, realmId: bossDef.realmId });
  return state.boss;
}

export function triggerBossWindup(state) {
  const b = state.boss;
  if (!b) return false;
  const players = getActivePlayers(state);
  // Aim playfully toward the nearest brother so the telegraph arrow is super clear and easy to sidestep!
  let target = players[0] || state.player;
  if (players.length > 1) {
    const d0 = Math.hypot(players[0].x - b.x, players[0].y - b.y);
    const d1 = Math.hypot(players[1].x - b.x, players[1].y - b.y);
    if (d1 < d0) target = players[1];
  }
  const dx = target.x - b.x;
  const dy = target.y - b.y;
  const dist = Math.hypot(dx, dy) || 1;
  b.chargeDirX = dx / dist;
  b.chargeDirY = dy / dist;
  b.facing = b.chargeDirX >= 0 ? 1 : -1;
  b.angle = Math.atan2(b.chargeDirY, b.chargeDirX);
  b.windupTimer = b.windupDuration || 1.15;
  b.chargeTimer = 0;
  b.bonkTimer = 0;
  b.reactionState = 'windup';
  b.windupCooldown = 4.0;
  spawnShockwave(state, b.x, b.y, 165, '#fde047', 5);
  state.tickEvents.push({ type: 'boss_windup', bossId: b.bossId, realmId: b.realmId });
  return true;
}

export function triggerMiniGame(state, type) {
  const durations = {
    bubble_frenzy: 10,
    rainbow_rush: 7.5,
    vortex_feast: 9,
    comet_rush: 9.5,
    supernova_chain: 9.5,
    pinata_dash: 9.5,
    boss_encounter: 18,
  };
  const duration = durations[type] || 8;
  state.activeEvent = {
    type,
    timer: duration,
    duration,
    introTimer: 1.35,
    introMax: 1.35,
    collected: 0,
    spawnAccum: 0,
  };
  state.eventCelebration = null;
  state.camera.shake = Math.max(state.camera.shake, 11);
  state.camera.flash = 0.45;
  state.camera.flashColor =
    type === 'bubble_frenzy' ? '#5ef2ff' :
    type === 'rainbow_rush' ? '#ffde59' :
    type === 'comet_rush' ? '#38f8ff' :
    type === 'supernova_chain' ? '#ff9e00' :
    type === 'pinata_dash' ? '#ff52d9' :
    type === 'boss_encounter' ? '#ff52d9' : '#d946ef';

  spawnShockwave(state, state.player.x, state.player.y, 260, state.camera.flashColor, 7);
  emitParticles(state, state.player.x, state.player.y, 24, ['#fde047', '#ff52d9', '#38f8ff', '#7bf1a8', '#ffffff'], {
    kind: 'confetti',
    minSpeed: 100,
    maxSpeed: 320,
    minR: 5,
    maxR: 11,
    life: 0.95,
  });
  state.tickEvents.push({ type: 'minigame_start', eventType: type });

  if (type === 'bubble_frenzy') {
    for (let i = 0; i < 15; i++) {
      const bx = state.player.x + (state.rng() - 0.5) * state.viewportWidth * 0.95;
      const by = state.player.y + state.viewportHeight * 0.25 + state.rng() * 240;
      spawnSpecial(state, 'frenzy_bubble', clamp(bx, 80, state.worldW - 80), clamp(by, 120, state.worldH - 60));
    }
  } else if (type === 'pinata_dash') {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const dist = 145 + (i % 3) * 95;
      spawnSpecial(
        state,
        'pinata_star',
        clamp(state.player.x + Math.cos(a) * dist, 90, state.worldW - 90),
        clamp(state.player.y + Math.sin(a) * dist, 110, state.worldH - 90)
      );
    }
    spawnSpecial(state, 'treasure_chest', clamp(state.player.x + 210, 120, state.worldW - 120), clamp(state.player.y, 120, state.worldH - 120));
  } else if (type === 'vortex_feast') {
    const count = 8;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.2;
      const dist = 285 + (i % 2) * 115;
      spawnCreature(state, {
        forcePrey: true,
        x: clamp(state.player.x + Math.cos(a) * dist, 100, state.worldW - 100),
        y: clamp(state.player.y + Math.sin(a) * dist, 100, state.worldH - 100),
      });
    }
  } else if (type === 'comet_rush') {
    // Immediate diagonal stream of glowing comet-surf rings!
    for (let i = 0; i < 7; i++) {
      const cx = clamp(state.player.x + 140 + i * 115, 90, state.worldW - 90);
      const cy = clamp(state.player.y - 170 + i * 52 + (state.rng() - 0.5) * 60, 90, state.worldH - 90);
      spawnSpecial(state, 'comet_ring', cx, cy);
    }
  } else if (type === 'supernova_chain') {
    // Spawn a radiant cluster of chain-reacting supernova stars + snacks!
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const dist = 175 + (i % 2) * 110;
      spawnSpecial(
        state,
        'supernova_node',
        clamp(state.player.x + Math.cos(a) * dist, 90, state.worldW - 90),
        clamp(state.player.y + Math.sin(a) * dist, 90, state.worldH - 90)
      );
    }
    for (let j = 0; j < 10; j++) {
      const a = (j / 10) * Math.PI * 2 + 0.3;
      const dist = 140 + state.rng() * 190;
      spawnCreature(state, {
        forcePrey: true,
        x: clamp(state.player.x + Math.cos(a) * dist, 80, state.worldW - 80),
        y: clamp(state.player.y + Math.sin(a) * dist, 80, state.worldH - 80),
      });
    }
  } else if (type === 'boss_encounter') {
    spawnBossEncounter(state);
  }
}

/**
 * Toybox Boss Rush Quick-Jump: immediately jumps to the selected Realm (0..9)
 * and launches that realm's Signature Boss Fight! Works in 1P and 2P Co-op.
 */
export function launchBossRush(state, realmIndex) {
  const clampedRealm = Math.max(0, Math.min(REALMS.length - 1, Number(realmIndex) || 0));
  const realm = REALMS[clampedRealm] || REALMS[0];
  const targetStageIdx = realm.iconStageIndex ?? 0;
  setStageForTesting(state, targetStageIdx);
  state.realmTransition = 0;
  state.stageTransition = 0;
  state.evoCinema = null;
  state.evolutionBannerTimer = 0;
  state.encounter = null;
  state.player.invulnTimer = 1.4;
  if (state.player2) state.player2.invulnTimer = 1.4;
  triggerMiniGame(state, 'boss_encounter');
  return state.boss;
}

/**
 * Toybox Party Mini-Game / Bonus Spectacle Quick-Jump: launches any favorite
 * party spectacle on demand (Duck Parade, Disco Party, Runaway Ice Cream Truck,
 * Piñata Candy Rain, Giant Mega-Chomp, Bubble Frenzy, Rainbow Rush, Sneezy Pepper)!
 * Works seamlessly in 1-Player and 2-Player Co-op.
 */
export function launchPartyGame(state, partyId) {
  const def = TOYBOX_PARTY_GAMES.find((p) => p.id === partyId);
  if (!def) return null;

  if (def.stageIndex != null) {
    setStageForTesting(state, def.stageIndex);
  }
  state.realmTransition = 0;
  state.stageTransition = 0;
  state.evoCinema = null;
  state.evolutionBannerTimer = 0;
  state.boss = null;
  state.defeatedBossFx = null;
  state.activeEvent = null;
  state.encounter = null;
  state.player.invulnTimer = 1.2;
  if (state.player2) state.player2.invulnTimer = 1.2;

  switch (partyId) {
    case 'duck_parade':
      triggerMysteryBoxSurprise(state);
      break;
    case 'disco_party':
      triggerDiscoParty(state, 9.0);
      break;
    case 'ice_cream_truck':
      triggerRealmEncounter(state, 'ice_cream_truck');
      break;
    case 'pinata_candy_rain':
      triggerMiniGame(state, 'pinata_dash');
      triggerRealmEncounter(state, 'meteor_pinata');
      break;
    case 'mega_chomp':
      triggerMegaChomp(state, 6.5);
      break;
    case 'bubble_frenzy':
      triggerMiniGame(state, 'bubble_frenzy');
      break;
    case 'rainbow_rush':
      triggerMiniGame(state, 'rainbow_rush');
      break;
    case 'sneezy_pepper':
      triggerRealmEncounter(state, 'sneezy_pepper');
      break;
    default:
      return null;
  }
  return def;
}

function triggerSupernovaBlast(state, x, y, depth = 0) {
  const blastR = 230;
  spawnShockwave(state, x, y, blastR, depth === 0 ? '#ffe66d' : '#ff7b29', 8);
  state.camera.shake = Math.max(state.camera.shake, 12);
  state.camera.flash = Math.max(state.camera.flash, 0.28);
  state.camera.flashColor = '#ffd166';

  emitParticles(state, x, y, 22, ['#fff7b0', '#ff9e00', '#ff52d9', '#38f8ff'], {
    kind: 'star',
    minSpeed: 100,
    maxSpeed: 360,
    minR: 5,
    maxR: 12,
    life: 0.78,
  });
  state.tickEvents.push({ type: 'supernova_blast', depth });

  // Pop all edible entities within blast radius!
  let popped = 0;
  for (let i = state.entities.length - 1; i >= 0; i--) {
    const e = state.entities[i];
    if (!isEntityEdible(state, e)) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d <= blastR) {
      eatCreature(state, e, i, true);
      popped++;
    }
  }

  // Chain-detonate nearby supernova_nodes (up to depth 3 for thrilling chain!)
  if (depth < 3) {
    const chainTargets = [];
    for (let i = state.specials.length - 1; i >= 0; i--) {
      const sp = state.specials[i];
      if (sp.type === 'supernova_node') {
        const d = Math.hypot(sp.x - x, sp.y - y);
        if (d <= blastR * 1.12) {
          chainTargets.push({ x: sp.x, y: sp.y });
          state.specials.splice(i, 1);
          state.score += 120 * (depth + 1);
        }
      }
    }
    for (const ct of chainTargets) {
      triggerSupernovaBlast(state, ct.x, ct.y, depth + 1);
    }
  }
  return popped;
}

export function emitParticles(state, x, y, count, color, opts = {}) {
  const ringR = opts.ringRadius ?? 0;
  const pool = state._particlePool || (state._particlePool = []);
  const particles = state.particles;
  const minSpeed = opts.minSpeed ?? 45;
  const speedSpan = (opts.maxSpeed ?? 210) - minSpeed;
  const minR = opts.minR ?? 3;
  const rSpan = (opts.maxR ?? 9) - minR;
  const baseLife = opts.life ?? 0.65;
  const kind = opts.kind || 'spark';
  const gravity = opts.gravity ?? 0;
  const spread = opts.spread ?? 1.2;
  const isArrColor = Array.isArray(color);

  for (let i = 0; i < count; i++) {
    let p;
    if (particles.length >= MAX_PARTICLES) {
      // O(1) ring overwrite instead of O(N) Array.shift()!
      const idx = (state._particleOverwriteIdx = ((state._particleOverwriteIdx || 0) + 1) % MAX_PARTICLES);
      p = particles[idx];
    } else {
      p = pool.length > 0 ? pool.pop() : {};
      particles.push(p);
    }
    const a = opts.angle != null ? opts.angle + (state.rng() - 0.5) * spread : state.rng() * Math.PI * 2;
    const spd = minSpeed + state.rng() * speedSpan;
    p.x = x + Math.cos(a) * ringR;
    p.y = y + Math.sin(a) * ringR;
    p.vx = Math.cos(a) * spd;
    p.vy = Math.sin(a) * spd;
    p.r = minR + state.rng() * rSpan;
    p.color = isArrColor ? color[i % color.length] : color;
    p.alpha = 1;
    p.life = baseLife * (0.7 + state.rng() * 0.5);
    p.maxLife = baseLife;
    p.kind = kind;
    p.gravity = gravity;
  }
}

function addPopup(state, x, y, icon, color = '#ffe66d', scale = 1) {
  if (state.popups.length >= MAX_POPUPS) state.popups.shift();
  state.popups.push({
    x,
    y,
    vy: -64,
    icon,
    color,
    scale,
    life: 0.95,
    maxLife: 0.95,
  });
}

export function stepSimulation(state, rawDt) {
  let dt = Math.min(0.05, Math.max(0.001, rawDt));
  // Brief cinematic slow-motion flourish during evolution!
  if (state.slowMoTimer > 0) {
    state.slowMoTimer = Math.max(0, state.slowMoTimer - dt);
    dt *= 0.42;
  }

  state.time += dt;
  state.tickEvents = [];

  if (state.phase === 'title') {
    stepAmbient(state, dt);
    stepTitleShowcase(state, dt);
    stepTitleDiorama(state, dt, state.viewportWidth, state.viewportHeight);
    return state;
  }

  if (state.phase === 'victory' || state.phase === 'gameover') {
    stepAmbient(state, dt);
    stepParticles(state, dt);
    stepShockwaves(state, dt);
    if (state.phase === 'victory') {
      stepVictoryFinale(state, dt);
    }
    return state;
  }

  const stage = STAGES[state.stageIndex];
  const player = state.player;
  const players = getActivePlayers(state);

  if (state.feverTimer > 0) {
    state.feverTimer = Math.max(0, state.feverTimer - dt);
    if (state.feverTimer === 0) {
      state.tickEvents.push({ type: 'fever_end' });
    }
  }
  if (state.megaChompTimer > 0) {
    state.megaChompTimer = Math.max(0, state.megaChompTimer - dt);
    if (state.megaChompTimer === 0) {
      state.tickEvents.push({ type: 'mega_chomp_end' });
    }
  }
  if (state.discoTimer > 0) {
    state.discoTimer = Math.max(0, state.discoTimer - dt);
  }
  if (state.evoCinema) {
    state.evoCinema.timer = Math.max(0, state.evoCinema.timer - dt);
    if (state.evoCinema.timer <= 0) state.evoCinema = null;
  }
  if (state.warpPortal) {
    state.warpPortal.timer = Math.max(0, state.warpPortal.timer - dt);
    if (state.warpPortal.timer <= 0) state.warpPortal = null;
  }
  if (state.teamWave) {
    state.teamWave.timer = Math.max(0, state.teamWave.timer - dt);
    state.teamWave.pulsePhase = (state.teamWave.pulsePhase || 0) + dt * 4.8;
    if (state.teamWave.timer <= 0) state.teamWave = null;
  }
  if (state.siblingBurstCooldown > 0) {
    state.siblingBurstCooldown = Math.max(0, state.siblingBurstCooldown - dt);
  }
  if (state.siblingBurst) {
    state.siblingBurst.timer = Math.max(0, state.siblingBurst.timer - dt);
    state.siblingBurst.ringProgress = Math.min(
      1,
      1 - state.siblingBurst.timer / Math.max(0.1, state.siblingBurst.maxTimer || 2.8)
    );
    if (state.player2) {
      state.siblingBurst.x = (state.player.x + state.player2.x) * 0.5;
      state.siblingBurst.y = (state.player.y + state.player2.y) * 0.5;
    }
    if (state.siblingBurst.timer <= 0) state.siblingBurst = null;
  }

  if (state.comboTimer > 0) {
    state.comboTimer = Math.max(0, state.comboTimer - dt);
    if (state.comboTimer === 0) state.combo = 0;
  }
  if (state.stageTransition > 0) state.stageTransition = Math.max(0, state.stageTransition - dt * 0.85);
  if (state.realmTransition > 0) state.realmTransition = Math.max(0, state.realmTransition - dt * 0.72);
  if (state.evolutionBannerTimer > 0) state.evolutionBannerTimer = Math.max(0, state.evolutionBannerTimer - dt);
  if (state.camera.shake > 0) state.camera.shake = Math.max(0, state.camera.shake - dt * 28);
  if (state.camera.flash > 0) state.camera.flash = Math.max(0, state.camera.flash - dt * 1.35);
  if (state.camera.zoomPulse !== 0) {
    state.camera.zoomPulse *= Math.pow(0.06, dt);
    if (Math.abs(state.camera.zoomPulse) < 0.002) state.camera.zoomPulse = 0;
  }

  // Smooth shared growth interpolation (P1 & P2 always grow & evolve together!)
  if (player.size < player.targetSize) {
    player.size += (player.targetSize - player.size) * Math.min(1, dt * 8.5);
  } else {
    player.size = player.targetSize;
  }
  if (state.player2) {
    state.player2.size = player.size;
    state.player2.targetSize = player.targetSize;
  }

  // Step Player 1 and (in 2-Player Co-op) Player 2 independently!
  stepSinglePlayer(state, state.player, state.input, stage, dt);
  if (state.player2) {
    stepSinglePlayer(state, state.player2, state.input2, stage, dt);
    stepCoopBrothers(state, stage, dt);
  }

  // Equipped Pet Sidekicks follow playfully behind P1 (and P2 in Co-op) and magnet-nibble nearby small snacks!
  stepPetSidekicks(state, stage, dt);

  // Interactive Realm Gimmicks & World Toys!
  stepGimmicks(state, dt, {
    getActivePlayers,
    getPlayerVisualRadius,
    isEntityEdible,
    spawnShockwave,
    emitParticles,
    spawnSpecial,
    spawnCreature,
    addPopup,
  });

  // Interactive Background Critters / Props (pure visual & score joy!)
  stepCritters(state, dt, {
    getActivePlayers,
    spawnShockwave,
    emitParticles,
  });

  // Active Mini-Game / Twist update
  stepMiniGames(state, dt);

  // Friendly Helper Buddy update
  stepHelper(state, dt);

  // Giant Boss Encounter update
  stepBoss(state, dt);

  // Random Mid-Realm Encounter update (Ice Cream Truck, Sneezy Pepper Cloud, Meteor Piñata!)
  stepEncounter(state, dt);

  // Update creatures & check eating/predator collisions
  stepCreatures(state, dt);

  // Update specials (Pearls, Rainbow Stars, Treasure Chests/Surprise Eggs/Clams, Comet Rings, Supernova Nodes)
  stepSpecials(state, dt);

  // Occasionally tuck a glowing Hidden Treasure Chest or Surprise Egg into the active realm!
  stepHiddenTreasure(state, dt);

  // Maintain healthy ecosystem density (lively on phone landscape & abundant on late cosmic / kitchen / micro / ice!)
  const isCompactView = state.viewportHeight <= 460;
  const desiredCount = stage.isBlackHole ? 34 : (stage.isSpace || stage.biome === 'kitchen' || stage.biome === 'micro' || stage.biome === 'ice' || stage.biome === 'sky') ? 30 : isCompactView ? 28 : 26;
  if (state.entities.length < desiredCount && state.rng() < dt * 5.2) {
    spawnCreature(state, { edgeSpawn: true });
  }

  // Ensure there are ALWAYS plenty of edible snacks near the player (never starve!)
  const edibleCount = state.entities.filter((e) => isEntityEdible(state, e)).length;
  if (edibleCount < (stage.isBlackHole ? 18 : isCompactView ? 13 : 12)) {
    spawnCreature(state, { forcePrey: true, edgeSpawn: true });
  }

  // Check evolution!
  checkEvolution(state);

  // Smooth camera with subtle look-ahead, co-op midpoint framing & cinematic evolution zoom-out pulse
  const phoneZoomBoost = isCompactView ? 0.14 : 0;
  let focusX = player.x + player.vx * 0.22;
  let focusY = player.y + player.vy * 0.16;
  let desiredZoom = Math.max(0.58, stage.cameraZoom + phoneZoomBoost - state.camera.zoomPulse);

  if (state.player2) {
    const p2 = state.player2;
    focusX = (player.x + p2.x) * 0.5 + (player.vx + p2.vx) * 0.11;
    focusY = (player.y + p2.y) * 0.5 + (player.vy + p2.vy) * 0.08;
    const spanX = Math.abs(player.x - p2.x) + 340;
    const spanY = Math.abs(player.y - p2.y) + 270;
    const fitZoom = Math.min(state.viewportWidth / Math.max(1, spanX), state.viewportHeight / Math.max(1, spanY));
    const minCoopZoom = Math.max(0.56, stage.cameraZoom * 0.72);
    desiredZoom = Math.max(minCoopZoom, Math.min(desiredZoom, fitZoom));
  }
  state.camera.zoom += (desiredZoom - state.camera.zoom) * Math.min(1, dt * 3.0);

  const halfViewW = (state.viewportWidth * 0.5) / state.camera.zoom;
  const halfViewH = (state.viewportHeight * 0.5) / state.camera.zoom;
  const targetCamX = clamp(
    focusX,
    Math.min(state.worldW * 0.5, halfViewW),
    Math.max(state.worldW * 0.5, state.worldW - halfViewW)
  );
  const targetCamY = clamp(
    focusY,
    Math.min(state.worldH * 0.5, halfViewH),
    Math.max(state.worldH * 0.5, state.worldH - halfViewH)
  );
  state.camera.x += (targetCamX - state.camera.x) * Math.min(1, dt * 5.2);
  state.camera.y += (targetCamY - state.camera.y) * Math.min(1, dt * 5.2);

  stepAmbient(state, dt);
  stepParticles(state, dt);
  stepShockwaves(state, dt);

  return state;
}

function stepSinglePlayer(state, player, inp, stage, dt) {
  // Cooldowns & timers
  if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  if (player.dizzyTimer > 0) player.dizzyTimer = Math.max(0, player.dizzyTimer - dt);
  if (player.boingTimer > 0) player.boingTimer = Math.max(0, player.boingTimer - dt);
  if (player.chompTimer > 0) player.chompTimer = Math.max(0, player.chompTimer - dt);
  if (player.gulpTimer > 0) player.gulpTimer = Math.max(0, player.gulpTimer - dt);
  if (player.burpTimer > 0) player.burpTimer = Math.max(0, player.burpTimer - dt);
  if (player.joyTimer > 0) player.joyTimer = Math.max(0, player.joyTimer - dt);
  if (player.dashTimer > 0) player.dashTimer = Math.max(0, player.dashTimer - dt);
  if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  if (player.recentDashTimer > 0) player.recentDashTimer = Math.max(0, player.recentDashTimer - dt);
  if (player.highFiveTimer > 0) player.highFiveTimer = Math.max(0, player.highFiveTimer - dt);
  if (player.siblingBurstTimer > 0) player.siblingBurstTimer = Math.max(0, player.siblingBurstTimer - dt);
  if (player.carWashCooldown > 0) player.carWashCooldown = Math.max(0, player.carWashCooldown - dt);
  if (player.carWashShineTimer > 0) {
    player.carWashShineTimer = Math.max(0, player.carWashShineTimer - dt);
    // Gleaming soap bubbles & sparkles gently trail off a squeaky-clean car-washed vehicle!
    if (player.carWashShineTimer > 0 && state.rng() < dt * 11) {
      emitParticles(
        state,
        player.x + (state.rng() - 0.5) * 34,
        player.y + (state.rng() - 0.5) * 28,
        1,
        ['#ffffff', '#bae6fd', '#38f8ff', '#fde047', '#f9a8d4'],
        {
          kind: state.rng() < 0.65 ? 'bubble' : 'star',
          minSpeed: 22,
          maxSpeed: 88,
          minR: 3.5,
          maxR: 8.5,
          life: 0.68,
        }
      );
    }
  }
  if (player.emoteTimer > 0) player.emoteTimer = Math.max(0, player.emoteTimer - dt);
  if (player.emoteCooldown > 0) player.emoteCooldown = Math.max(0, player.emoteCooldown - dt);
  if (player.jumpTimer > 0) {
    const prevJ = player.jumpTimer;
    player.jumpTimer = Math.max(0, player.jumpTimer - dt);
    const dur = Math.max(0.2, player.jumpDuration || 0.96);
    const prog = 1 - player.jumpTimer / dur;
    player.jumpHeight = player.jumpTimer > 0 ? Math.sin(prog * Math.PI) : 0;
    // Continuous rainbow tire-spark spray while soaring off a Wheels Jump Ramp!
    if (player.jumpTimer > 0 && state.rng() < dt * 28) {
      const backAng = Math.atan2(-(player.vy || 0), -(player.vx || 1));
      emitParticles(
        state,
        player.x + Math.cos(backAng) * 20,
        player.y + Math.sin(backAng) * 20,
        2,
        ['#ff595e', '#ffca3a', '#4ade80', '#38f8ff', '#c084fc', '#ff52d9'],
        {
          kind: 'star',
          angle: backAng,
          spread: 0.95,
          minSpeed: 55,
          maxSpeed: 165,
          minR: 4.5,
          maxR: 9.5,
          life: 0.55,
        }
      );
    }
    if (prevJ > 0 && player.jumpTimer === 0) {
      // Soft cartoon landing squash & sparkle puff!
      player.gulpTimer = Math.max(player.gulpTimer || 0, 0.26);
      spawnShockwave(state, player.x, player.y, getPlayerVisualRadius(state) * 1.95, '#fde047', 4);
      emitParticles(state, player.x, player.y, 10, ['#fde047', '#38f8ff', '#ffffff', '#ff52d9'], {
        kind: 'spark',
        minSpeed: 65,
        maxSpeed: 195,
        minR: 4,
        maxR: 8,
        life: 0.48,
      });
    }
  } else {
    player.jumpHeight = 0;
  }
  player.dashEnergy = Math.min(1, player.dashEnergy + dt * 0.3);

  // Handle Silly Honk / Dance Emote trigger (never alters stage pacing!)
  if (inp.emoteRequested) {
    triggerHeroEmote(state, player.playerNum || 1);
    inp.emoteRequested = false;
  }

  // Handle Dash trigger (also skips evoCinema flourish early if eager!)
  if (inp.dashRequested && state.evoCinema && state.evoCinema.timer > 0.18) {
    state.evoCinema.timer = 0.12;
  }
  if (inp.dashRequested && player.dashCooldown <= 0 && player.dashEnergy >= 0.35) {
    player.dashTimer = 0.44;
    player.dashCooldown = 0.68;
    player.recentDashTimer = 0.78;
    player.dashEnergy = Math.max(0, player.dashEnergy - 0.46);
    state.tickEvents.push({ type: 'dash', realmId: stage.realmId, playerNum: player.playerNum });
    const dashCol = state.isCoop ? (player.playerNum === 2 ? '#ff52d9' : '#38f8ff') : stage.accent;
    spawnShockwave(state, player.x, player.y, getPlayerVisualRadius(state) * 2.4, dashCol, 4);
    const dashFx = getRealmParticleTheme(stage);
    emitParticles(state, player.x, player.y, 12, dashFx.colors, {
      kind: dashFx.dashKind,
      ringRadius: getPlayerVisualRadius(state) * 0.9,
      minSpeed: 95,
      maxSpeed: 260,
      life: 0.52,
    });
  }
  inp.dashRequested = false;

  // Player Movement (Keyboard OR Pointer/Touch seamlessly)
  const turboMult = state.mode === 'turbo' ? 1.16 : 1.0;
  const rainbowMult =
    state.feverTimer > 0 ? 1.32 :
    state.activeEvent?.type === 'rainbow_rush' ? 1.38 :
    state.activeEvent?.type === 'comet_rush' ? 1.24 : 1.0;
  const dashMult = player.dashTimer > 0 ? 1.82 : 1.0;
  const highFiveMult = player.highFiveTimer > 0 ? 1.28 : 1.0;
  const gimmickMult = player.gimmickBoostTimer > 0 ? 1.55 : player.iceGlideTimer > 0 ? 1.32 : 1.0;
  const maxSpeed = stage.playerSpeed * turboMult * rainbowMult * dashMult * highFiveMult * gimmickMult;

  let desiredVx = 0;
  let desiredVy = 0;

  if (inp.keyX !== 0 || inp.keyY !== 0) {
    const len = Math.hypot(inp.keyX, inp.keyY) || 1;
    desiredVx = (inp.keyX / len) * maxSpeed;
    desiredVy = (inp.keyY / len) * maxSpeed;
  } else if (inp.pointerActive) {
    const targetX = state.camera.x + (inp.pointerScreenX - state.viewportWidth * 0.5) / state.camera.zoom;
    const targetY = state.camera.y + (inp.pointerScreenY - state.viewportHeight * 0.5) / state.camera.zoom;
    const dx = targetX - player.x;
    const dy = targetY - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 10) {
      const ramp = Math.min(1, dist / 105);
      desiredVx = (dx / dist) * maxSpeed * ramp;
      desiredVy = (dy / dist) * maxSpeed * ramp;
    }
  }

  const accel = player.dashTimer > 0 ? 13.5 : player.iceGlideTimer > 0 ? 3.2 : 8.2;
  player.vx += (desiredVx - player.vx) * Math.min(1, dt * accel);
  player.vy += (desiredVy - player.vy) * Math.min(1, dt * accel);

  const prevY = player.y;
  player.x = clamp(player.x + player.vx * dt, 44, state.worldW - 44);
  player.y = clamp(player.y + player.vy * dt, 44, state.worldH - 44);

  // Sky Breach Surface Splash!
  if (stage.biome === 'sky' && stage.hasWaterSurface) {
    const surfY = state.worldH * stage.surfaceYRatio;
    if ((prevY < surfY && player.y >= surfY) || (prevY >= surfY && player.y < surfY)) {
      emitParticles(state, player.x, surfY, 20, ['#ffffff', '#90e0ef', '#ffd166'], {
        kind: 'bubble',
        angle: -Math.PI * 0.5,
        spread: 1.6,
        minSpeed: 110,
        maxSpeed: 310,
        gravity: 340,
        life: 0.78,
      });
      spawnShockwave(state, player.x, surfY, 120, '#ffffff', 4);
      state.tickEvents.push({ type: 'splash', realmId: stage.realmId });
    }
  }

  const speed = Math.hypot(player.vx, player.vy);
  player.swimPhase += dt * (4.8 + speed * 0.028);
  if (speed > 14) {
    const targetAngle = Math.atan2(player.vy, player.vx);
    player.angle = lerpAngle(player.angle, targetAngle, Math.min(1, dt * 11));
    if (Math.abs(player.vx) > 12) {
      player.facing = player.vx >= 0 ? 1 : -1;
    }
  }

  // Record silky swim/stardust trail & articulated spine history
  player.trail.push({ x: player.x, y: player.y, r: getPlayerVisualRadius(state) * 0.55, age: 0, hue: (state.time * 220) % 360 });
  if (player.trail.length > 22) player.trail.shift();
  for (const pt of player.trail) pt.age += dt;

  // Distinct Tactile Realm & Cosmetic Movement Trails!
  const isFeverOrRainbow = state.feverTimer > 0 || state.activeEvent?.type === 'rainbow_rush' || player.highFiveTimer > 0;
  const trailEmitChance = (player.dashTimer > 0 || isFeverOrRainbow)
    ? 0.75
    : speed > 65
      ? 0.36
      : 0.09;
  if (state.rng() < trailEmitChance) {
    const trailKind = state.selectedTrail;
    const realmFx = getRealmParticleTheme(stage);
    const useRealmNative = !isFeverOrRainbow && (trailKind === 'bubbles' || speed > 140);
    const colors = player.highFiveTimer > 0
      ? (player.playerNum === 2 ? ['#ff52d9', '#ff8fab', '#fde047', '#ffffff'] : ['#38f8ff', '#fde047', '#7bf1a8', '#ffffff'])
      : (isFeverOrRainbow || trailKind === 'rainbow')
        ? ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#c77dff']
        : trailKind === 'stardust'
          ? ['#fde047', '#fff7cc', '#38f8ff']
          : trailKind === 'neon'
            ? ['#ff52d9', '#38f8ff', '#a855f7']
            : trailKind === 'galaxy'
              ? ['#c026d3', '#38f8ff', '#fde047']
              : realmFx.colors;
    const pKind = player.highFiveTimer > 0
      ? 'star'
      : useRealmNative
        ? realmFx.moveKind
        : (trailKind === 'stardust' || trailKind === 'galaxy' || stage.isSpace)
          ? 'star'
          : 'spark';
    emitParticles(state, player.x - Math.cos(player.angle) * 24, player.y - Math.sin(player.angle) * 24, stage.trailFx === 'ice' ? 2 : 1, colors, {
      kind: pKind,
      angle: player.angle + Math.PI,
      spread: stage.trailFx === 'ice' || stage.trailFx === 'wheels' ? 1.1 : 1.6,
      minSpeed: 18,
      maxSpeed: stage.trailFx === 'ice' || stage.trailFx === 'wheels' ? 95 : 62,
      minR: 3.2,
      maxR: 7.8,
      life: 0.52,
    });
  }
}

function stepCoopBrothers(state, stage, dt) {
  const p1 = state.player;
  const p2 = state.player2;
  if (!p2) return;

  if (state.highFiveCooldown > 0) state.highFiveCooldown = Math.max(0, state.highFiveCooldown - dt);
  if (state.highFiveFlash > 0) state.highFiveFlash = Math.max(0, state.highFiveFlash - dt * 1.4);

  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const dist = Math.hypot(dx, dy) || 0.001;
  const nx = dx / dist;
  const ny = dy / dist;

  // Keep both brothers comfortably on the same tablet screen with a gentle soft rubber-band tether
  const maxSpan = Math.min(state.worldW * 0.72, (state.viewportWidth / Math.max(0.56, state.camera.zoom)) * 0.84);
  if (dist > maxSpan) {
    const pull = (dist - maxSpan) * 2.4 * dt;
    p1.x = clamp(p1.x + nx * pull, 44, state.worldW - 44);
    p1.y = clamp(p1.y + ny * pull, 44, state.worldH - 44);
    p2.x = clamp(p2.x - nx * pull, 44, state.worldW - 44);
    p2.y = clamp(p2.y - ny * pull, 44, state.worldH - 44);
  }

  // Joyful High-Five Sparkle Boost when the brothers boop/bump into each other!
  const pVisR = getPlayerVisualRadius(state);
  const boopDist = pVisR * 1.85;
  if (dist < boopDist) {
    // Gentle playful separation so neither brother ever gets stuck on top of the other
    const push = Math.max(145, (boopDist - dist) * 5.2);
    p1.vx -= nx * push * 0.48;
    p1.vy -= ny * push * 0.48;
    p2.vx += nx * push * 0.48;
    p2.vy += ny * push * 0.48;

    if (state.highFiveCooldown <= 0) {
      state.highFiveCooldown = 2.2;
      state.highFiveCount = (state.highFiveCount || 0) + 1;
      state.highFiveFlash = 0.9;
      p1.highFiveTimer = 3.6;
      p2.highFiveTimer = 3.6;
      p1.joyTimer = 1.15;
      p2.joyTimer = 1.15;
      p1.gulpTimer = 0.34;
      p2.gulpTimer = 0.34;
      p1.dashEnergy = Math.min(1, p1.dashEnergy + 0.5);
      p2.dashEnergy = Math.min(1, p2.dashEnergy + 0.5);
      state.score += 120;
      state.camera.shake = Math.max(state.camera.shake, 9);
      state.camera.flash = Math.max(state.camera.flash, 0.28);
      state.camera.flashColor = '#ff79c6';

      const mx = (p1.x + p2.x) * 0.5;
      const my = (p1.y + p2.y) * 0.5;
      spawnShockwave(state, mx, my, 185, '#fde047', 6);
      spawnShockwave(state, mx, my, 130, '#ff52d9', 5);
      emitParticles(state, mx, my, 12, ['#ff4d79', '#ff79c6', '#fde047', '#38f8ff'], {
        kind: 'heart',
        ringRadius: 16,
        minSpeed: 100,
        maxSpeed: 280,
        minR: 5.5,
        maxR: 10.5,
        life: 0.88,
      });
      emitParticles(state, mx, my, 14, ['#fde047', '#38f8ff', '#ff52d9', '#ffffff'], {
        kind: 'star',
        ringRadius: 18,
        minSpeed: 110,
        maxSpeed: 310,
        minR: 4.5,
        maxR: 9.5,
        life: 0.84,
      });
      addPopup(state, mx, my - pVisR * 1.45, '💖', '#ff79c6', 1.45);
      state.tickEvents.push({
        type: 'high_five',
        realmId: stage.realmId,
        count: state.highFiveCount,
        x: mx,
        y: my,
      });
      // Unleash the glowing 2P Co-op Rainbow Team Magnet Wave on High-Five!
      triggerCoopTeamWave(state, { duration: 3.8 });
      // If either brother is dashing during the High-Five, also trigger Super Sibling Sparkle Burst!
      const isDashingHighFive =
        (p1.dashTimer || 0) > 0 || (p2.dashTimer || 0) > 0 ||
        (p1.recentDashTimer || 0) > 0 || (p2.recentDashTimer || 0) > 0;
      if (isDashingHighFive && (state.siblingBurstCooldown || 0) <= 0) {
        triggerSiblingSparkleBurst(state, { triggerSource: 'dash_high_five' });
      }
    }
  } else {
    // Also unleash Rainbow Team Magnet Wave + Super Sibling Sparkle Burst when BOTH brothers dash near each other!
    const dualDashRange = Math.max(360, pVisR * 8.5);
    const bothDashingNear =
      (p1.dashTimer > 0 || p1.recentDashTimer > 0) &&
      (p2.dashTimer > 0 || p2.recentDashTimer > 0) &&
      (p1.dashTimer > 0 || p2.dashTimer > 0) &&
      dist < dualDashRange;
    if (bothDashingNear && state.highFiveCooldown <= 0) {
      state.highFiveCount = (state.highFiveCount || 0) + 1;
      const mx = (p1.x + p2.x) * 0.5;
      const my = (p1.y + p2.y) * 0.5;
      state.score += 120;
      addPopup(state, mx, my - pVisR * 1.35, '🌈💖', '#ff79c6', 1.45);
      state.tickEvents.push({
        type: 'high_five',
        realmId: stage.realmId,
        count: state.highFiveCount,
        x: mx,
        y: my,
      });
      triggerCoopTeamWave(state, { duration: 3.8 });
      if ((state.siblingBurstCooldown || 0) <= 0) {
        triggerSiblingSparkleBurst(state, { triggerSource: 'dash_high_five' });
      }
    }
  }
}

function stepPetSidekicks(state, stage, dt) {
  syncPlayerPets(state);
  const players = getActivePlayers(state);
  if (!players.some((p) => p.pet)) return;
  const pVisR = getPlayerVisualRadius(state);
  const petR = Math.max(15, Math.min(26, pVisR * 0.46));

  for (const p of players) {
    const pet = p.pet;
    if (!pet) continue;

    pet.bobPhase += dt * 7.2;
    if (pet.nibbleTimer > 0) pet.nibbleTimer = Math.max(0, pet.nibbleTimer - dt);
    if (pet.nibbleCooldown > 0) pet.nibbleCooldown = Math.max(0, pet.nibbleCooldown - dt);

    // Trailing follow anchor playfully behind owner with bouncy wave motion!
    const spd = Math.hypot(p.vx, p.vy);
    const dirX = spd > 22 ? p.vx / spd : (p.facing || 1);
    const dirY = spd > 22 ? p.vy / spd : 0;
    const followDist = pVisR * 1.9 + 24;
    const sideSign = p.playerNum === 2 ? -1 : 1;
    let targetX = p.x - dirX * followDist + (-dirY) * (sideSign * 14 + Math.sin(pet.bobPhase * 0.65) * 14);
    let targetY = p.y - dirY * followDist + (dirX) * (sideSign * 14 + Math.sin(pet.bobPhase * 0.65) * 14) + Math.sin(pet.bobPhase) * 8;

    // Look for a nearby small edible creature OR snack special to magnet-nibble!
    let bestEntityIdx = -1;
    let bestSpecialIdx = -1;
    let bestDist = 175;

    if (pet.nibbleCooldown <= 0) {
      for (let i = 0; i < state.entities.length; i++) {
        const e = state.entities[i];
        if (!isEntityEdible(state, e)) continue;
        // Prefer small edible snacks (or any edible during fever/mega-chomp)
        if (state.feverTimer <= 0 && state.megaChompTimer <= 0 && e.size > state.player.size * 0.82) continue;
        const dPet = Math.hypot(e.x - pet.x, e.y - pet.y);
        const dOwner = Math.hypot(e.x - p.x, e.y - p.y);
        if (dPet < bestDist && dOwner < 250) {
          bestDist = dPet;
          bestEntityIdx = i;
        }
      }
      if (bestEntityIdx === -1) {
        for (let i = 0; i < state.specials.length; i++) {
          const sp = state.specials[i];
          if (!PET_NIBBLE_SPECIALS.has(sp.type)) continue;
          const dPet = Math.hypot(sp.x - pet.x, sp.y - pet.y);
          const dOwner = Math.hypot(sp.x - p.x, sp.y - p.y);
          if (dPet < bestDist && dOwner < 250) {
            bestDist = dPet;
            bestSpecialIdx = i;
          }
        }
      }
    }

    if (bestEntityIdx !== -1) {
      const snack = state.entities[bestEntityIdx];
      targetX = snack.x;
      targetY = snack.y;
      // Gentle cute magnet pull toward the pet sidekick!
      const mdx = pet.x - snack.x;
      const mdy = pet.y - snack.y;
      const md = Math.hypot(mdx, mdy) || 1;
      snack.vx += (mdx / md) * 290 * dt;
      snack.vy += (mdy / md) * 290 * dt;
    } else if (bestSpecialIdx !== -1) {
      const snack = state.specials[bestSpecialIdx];
      targetX = snack.x;
      targetY = snack.y;
      const mdx = pet.x - snack.x;
      const mdy = pet.y - snack.y;
      const md = Math.hypot(mdx, mdy) || 1;
      snack.vx += (mdx / md) * 240 * dt;
      snack.vy += (mdy / md) * 240 * dt;
    }

    // Springy joyful motion toward target!
    const followSpeed = bestEntityIdx !== -1 || bestSpecialIdx !== -1 ? 9.5 : 6.4;
    pet.vx += ((targetX - pet.x) * followSpeed - pet.vx) * Math.min(1, dt * 8.5);
    pet.vy += ((targetY - pet.y) * followSpeed - pet.vy) * Math.min(1, dt * 8.5);
    pet.x = clamp(pet.x + pet.vx * dt, 36, state.worldW - 36);
    pet.y = clamp(pet.y + pet.vy * dt, 36, state.worldH - 36);

    const pSpd = Math.hypot(pet.vx, pet.vy);
    if (pSpd > 10) {
      pet.angle = lerpAngle(pet.angle, Math.atan2(pet.vy, pet.vx), Math.min(1, dt * 10));
      if (Math.abs(pet.vx) > 8) pet.facing = pet.vx >= 0 ? 1 : -1;
    } else {
      pet.facing = p.facing || 1;
    }

    // Compact bouncy sparkle trail
    if (pet.trail.length < 10) {
      pet.trail.push({ x: pet.x, y: pet.y });
    } else {
      const reused = pet.trail.shift();
      reused.x = pet.x;
      reused.y = pet.y;
      pet.trail.push(reused);
    }

    // Check magnet-nibble completion!
    if (bestEntityIdx !== -1 && state.entities[bestEntityIdx]) {
      const snack = state.entities[bestEntityIdx];
      const nd = Math.hypot(pet.x - snack.x, pet.y - snack.y);
      if (nd < petR + snack.radius + 16) {
        const sx = snack.x;
        const sy = snack.y;
        eatCreature(state, snack, bestEntityIdx, false, p);
        pet.nibbleTimer = 0.44;
        pet.nibbleCooldown = 0.52;
        pet.nibbleCount = (pet.nibbleCount || 0) + 1;
        state.petNibbleCount = (state.petNibbleCount || 0) + 1;
        emitParticles(state, sx, sy, 10, ['#fde047', '#38f8ff', '#ff79c6', '#ffffff'], {
          kind: 'star',
          minSpeed: 75,
          maxSpeed: 215,
          minR: 4,
          maxR: 8.5,
          life: 0.62,
        });
        addPopup(state, pet.x, pet.y - 26, '✨', '#fde047', 1.15);
        state.tickEvents.push({ type: 'pet_nibble', petId: pet.petId, ownerNum: p.playerNum || 1, realmId: stage.realmId });
      }
    } else if (bestSpecialIdx !== -1 && state.specials[bestSpecialIdx]) {
      const sp = state.specials[bestSpecialIdx];
      const nd = Math.hypot(pet.x - sp.x, pet.y - sp.y);
      if (nd < petR + sp.radius + 16) {
        const sx = sp.x;
        const sy = sp.y;
        state.specials.splice(bestSpecialIdx, 1);
        if (sp.type !== 'treasure_snack') {
          applySpecialGrowth(state, 0.032, stage);
        }
        state.score += 85;
        state.eatenCount++;
        state.combo++;
        state.comboTimer = 3.2;
        if (state.activeEvent) state.activeEvent.collected++;
        pet.nibbleTimer = 0.44;
        pet.nibbleCooldown = 0.52;
        pet.nibbleCount = (pet.nibbleCount || 0) + 1;
        state.petNibbleCount = (state.petNibbleCount || 0) + 1;
        spawnShockwave(state, sx, sy, 78, '#fde047', 3.5);
        emitParticles(state, sx, sy, 10, ['#fde047', '#38f8ff', '#ff79c6', '#ffffff'], {
          kind: 'star',
          minSpeed: 75,
          maxSpeed: 215,
          minR: 4,
          maxR: 8.5,
          life: 0.62,
        });
        addPopup(state, pet.x, pet.y - 26, '✨', '#fde047', 1.15);
        state.tickEvents.push({ type: 'pet_nibble', petId: pet.petId, ownerNum: p.playerNum || 1, realmId: stage.realmId });
      }
    }
  }
}

function stepTitleShowcase(state, dt) {
  const player = state.player;
  player.x = state.worldW * 0.5 + Math.cos(state.time * 0.55) * 210;
  player.y = state.worldH * 0.5 + Math.sin(state.time * 0.9) * 95;
  player.vx = -Math.sin(state.time * 0.55) * 115;
  player.vy = Math.cos(state.time * 0.9) * 85;
  player.angle = Math.atan2(player.vy, player.vx);
  player.facing = player.vx >= 0 ? 1 : -1;
  player.swimPhase += dt * 6.5;
  player.eyeLookX = player.facing;
  player.eyeLookY = Math.sin(state.time * 1.4) * 0.3;
  player.trail.push({ x: player.x, y: player.y, r: getPlayerVisualRadius(state) * 0.5, age: 0, hue: (state.time * 200) % 360 });
  if (player.trail.length > 18) player.trail.shift();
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
  if (state.eventCelebration) {
    state.eventCelebration.timer -= dt;
    if (state.eventCelebration.timer <= 0) {
      state.eventCelebration = null;
    }
  }

  if (state.activeEvent) {
    if (state.activeEvent.introTimer > 0) {
      state.activeEvent.introTimer = Math.max(0, state.activeEvent.introTimer - dt);
    }
    state.activeEvent.timer -= dt;
    if (state.activeEvent.type === 'bubble_frenzy') {
      state.activeEvent.spawnAccum += dt;
      if (state.activeEvent.spawnAccum >= 0.4 && state.specials.length < 24) {
        state.activeEvent.spawnAccum = 0;
        const bx = state.camera.x + (state.rng() - 0.5) * (state.viewportWidth / state.camera.zoom) * 0.9;
        const by = state.camera.y + (state.viewportHeight / state.camera.zoom) * 0.55;
        spawnSpecial(state, 'frenzy_bubble', clamp(bx, 70, state.worldW - 70), clamp(by, 120, state.worldH - 40));
      }
    } else if (state.activeEvent.type === 'pinata_dash') {
      state.activeEvent.spawnAccum += dt;
      if (state.activeEvent.spawnAccum >= 0.55 && state.specials.length < 20) {
        state.activeEvent.spawnAccum = 0;
        const a = state.rng() * Math.PI * 2;
        const dist = 140 + state.rng() * 190;
        spawnSpecial(
          state,
          'pinata_star',
          clamp(state.player.x + Math.cos(a) * dist, 80, state.worldW - 80),
          clamp(state.player.y + Math.sin(a) * dist, 110, state.worldH - 80)
        );
      }
    } else if (state.activeEvent.type === 'comet_rush') {
      state.activeEvent.spawnAccum += dt;
      if (state.activeEvent.spawnAccum >= 0.68 && state.specials.length < 18) {
        state.activeEvent.spawnAccum = 0;
        const cx = clamp(state.camera.x + (state.viewportWidth / state.camera.zoom) * 0.55, 80, state.worldW - 80);
        const cy = clamp(state.camera.y + (state.rng() - 0.6) * (state.viewportHeight / state.camera.zoom) * 0.75, 90, state.worldH - 120);
        spawnSpecial(state, 'comet_ring', cx, cy);
      }
    } else if (state.activeEvent.type === 'supernova_chain') {
      state.activeEvent.spawnAccum += dt;
      if (state.activeEvent.spawnAccum >= 1.35 && state.specials.length < 14) {
        state.activeEvent.spawnAccum = 0;
        const a = state.rng() * Math.PI * 2;
        const dist = 160 + state.rng() * 190;
        spawnSpecial(
          state,
          'supernova_node',
          clamp(state.player.x + Math.cos(a) * dist, 90, state.worldW - 90),
          clamp(state.player.y + Math.sin(a) * dist, 90, state.worldH - 90)
        );
      }
    }
    if (state.activeEvent.timer <= 0) {
      const finished = state.activeEvent;
      const bonusScore = 250 + Math.min(850, (finished.collected || 0) * 45);
      state.score += bonusScore;
      state.eventCelebration = {
        timer: 1.9,
        maxTimer: 1.9,
        eventType: finished.type,
        collected: finished.collected || 0,
        bonusScore,
      };
      state.camera.shake = Math.max(state.camera.shake, 10);
      state.camera.flash = Math.max(state.camera.flash, 0.32);
      state.camera.flashColor = '#fde047';
      spawnShockwave(state, state.player.x, state.player.y, 260, '#fde047', 8);
      emitParticles(state, state.player.x, state.player.y, 26, ['#fde047', '#fffbeb', '#f59e0b'], {
        kind: 'coin',
        minSpeed: 120,
        maxSpeed: 360,
        minR: 6,
        maxR: 11,
        life: 1.1,
      });
      emitParticles(state, state.player.x, state.player.y, 28, ['#ff595e', '#ffca3a', '#38f8ff', '#ff52d9', '#7bf1a8'], {
        kind: 'confetti',
        minSpeed: 110,
        maxSpeed: 350,
        minR: 5,
        maxR: 11,
        life: 1.15,
      });
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const c = spawnCreature(state, {
          forcePrey: true,
          x: clamp(state.player.x + Math.cos(a) * 110, 70, state.worldW - 70),
          y: clamp(state.player.y + Math.sin(a) * 110, 90, state.worldH - 70),
        });
        if (c) { c.vx = Math.cos(a) * 130; c.vy = Math.sin(a) * 130; }
      }
      state.tickEvents.push({ type: 'minigame_end', eventType: finished.type, bonusScore });
      state.activeEvent = null;
      state.eventCooldown = 11 + state.rng() * 5;
    }
    return;
  }

  // Spawn interactive surprise collectibles periodically so twists feel magical & organic!
  state.eventCooldown -= dt;
  if (state.eventCooldown <= 0 && state.specials.length < 3) {
    const stage = STAGES[state.stageIndex];
    const cycle = stage.isSpace
      ? ['mega_chomp_orb', 'comet_beacon', 'disco_ball', 'supernova_orb', 'mystery_box', 'treasure_chest', 'rainbow_star', 'vortex_portal', 'helper_orb']
      : ['mega_chomp_orb', 'pearl_bubble', 'mystery_box', 'treasure_chest', 'disco_ball', 'rainbow_star', 'helper_orb', 'treasure_clam', 'supernova_orb', 'vortex_portal'];
    const pick = cycle[state.nextEventIndex % cycle.length];
    state.nextEventIndex++;

    // Every 4th cycle in stages >= 2, also summon the friendly Crowned Octopus / Cosmic Kraken Boss!
    if (state.stageIndex >= 2 && state.nextEventIndex % 4 === 0 && !state.boss) {
      triggerMiniGame(state, 'boss_encounter');
      state.eventCooldown = 14;
      return;
    }

    const angle = state.rng() * Math.PI * 2;
    const dist = 230 + state.rng() * 140;
    const sx = clamp(state.player.x + Math.cos(angle) * dist, 120, state.worldW - 120);
    const sy = clamp(state.player.y + Math.sin(angle) * dist, 120, state.worldH - 120);
    spawnSpecial(state, pick, sx, sy);
    state.eventCooldown = 10.5 + state.rng() * 5;
  }
}

function stepHelper(state, dt) {
  const h = state.helper;
  if (!h) return;
  h.timer -= dt;
  h.phase += dt * 7;
  h.dropTimer -= dt;

  if (h.timer <= 0) {
    emitParticles(state, h.x, h.y, 12, ['#5ef2ff', '#ffe66d', '#ffffff'], { kind: 'star', life: 0.6 });
    state.helper = null;
    return;
  }

  // Orbit playfully around player & gently nudge nearby edible prey closer!
  const orbitA = state.time * 2.1;
  const targetX = state.player.x + Math.cos(orbitA) * 115;
  const targetY = state.player.y + Math.sin(orbitA) * 85;
  h.vx += ((targetX - h.x) * 4.5 - h.vx) * Math.min(1, dt * 6);
  h.vy += ((targetY - h.y) * 4.5 - h.vy) * Math.min(1, dt * 6);
  h.x = clamp(h.x + h.vx * dt, 50, state.worldW - 50);
  h.y = clamp(h.y + h.vy * dt, 50, state.worldH - 50);
  if (Math.abs(h.vx) > 8) h.facing = h.vx >= 0 ? 1 : -1;
  h.angle = Math.atan2(h.vy, h.vx);

  // Herd nearby snacks gently toward player!
  for (const e of state.entities) {
    if (!isEntityEdible(state, e)) continue;
    const dx = state.player.x - e.x;
    const dy = state.player.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 280 && d > 55) {
      e.vx += (dx / d) * 140 * dt;
      e.vy += (dy / d) * 140 * dt;
    }
  }

  // Drop a bonus bubble treat periodically!
  if (h.dropTimer <= 0 && state.specials.length < 18) {
    h.dropTimer = 2.6;
    spawnSpecial(state, 'frenzy_bubble', h.x, h.y);
  }
}

function stepBoss(state, dt) {
  // Update brief goofy dizzy-stars defeat celebration FX even after state.boss clears!
  if (state.defeatedBossFx) {
    state.defeatedBossFx.timer -= dt;
    state.defeatedBossFx.phase += dt * 4.6;
    if (state.defeatedBossFx.timer <= 0) {
      state.defeatedBossFx = null;
    }
  }

  const b = state.boss;
  if (!b) return;
  b.phase += dt * 3.2;
  b.life -= dt;
  if (b.giggleTimer > 0) b.giggleTimer = Math.max(0, b.giggleTimer - dt);
  if (b.bonkTimer > 0) b.bonkTimer = Math.max(0, b.bonkTimer - dt);

  if (b.life <= 0) {
    state.boss = null;
    if (state.activeEvent?.type === 'boss_encounter') {
      state.activeEvent = null;
    }
    return;
  }

  // Expressive Boss Reaction State Machine:
  // 'bonked' (wide surprised eyes & silly bump wobble) > 'windup' (playful clear glow/wiggle telegraph) > 'charge' (gentle dodgeable dash) > 'normal'
  if (b.bonkTimer > 0) {
    b.reactionState = 'bonked';
    b.vx *= Math.pow(0.2, dt);
    b.vy *= Math.pow(0.2, dt);
    b.x = clamp(b.x + b.vx * dt, 160, state.worldW - 160);
    b.y = clamp(b.y + b.vy * dt, 140, state.worldH - 140);
  } else if (b.windupTimer > 0) {
    b.reactionState = 'windup';
    b.windupTimer = Math.max(0, b.windupTimer - dt);
    // Playful coil-back wiggle in place so even a 3-year-old has plenty of time to dodge!
    b.vx *= Math.pow(0.08, dt);
    b.vy *= Math.pow(0.08, dt);
    b.x = clamp(b.x - b.chargeDirX * 14 * dt, 160, state.worldW - 160);
    b.y = clamp(b.y - b.chargeDirY * 14 * dt, 140, state.worldH - 140);
    if (b.windupTimer <= 0) {
      b.chargeTimer = b.chargeDuration || 0.85;
      b.reactionState = 'charge';
      b.vx = b.chargeDirX * 265;
      b.vy = b.chargeDirY * 265;
      spawnShockwave(state, b.x, b.y, 130, b.accentColor || '#ff52d9', 5);
    }
  } else if (b.chargeTimer > 0) {
    b.reactionState = 'charge';
    b.chargeTimer = Math.max(0, b.chargeTimer - dt);
    b.vx += (b.chargeDirX * 265 - b.vx) * Math.min(1, dt * 6);
    b.vy += (b.chargeDirY * 265 - b.vy) * Math.min(1, dt * 6);
    b.x = clamp(b.x + b.vx * dt, 160, state.worldW - 160);
    b.y = clamp(b.y + b.vy * dt, 140, state.worldH - 140);
    if (Math.hypot(b.vx, b.vy) > 6) {
      b.angle = lerpAngle(b.angle || 0, Math.atan2(b.vy, b.vx), Math.min(1, dt * 8));
      if (Math.abs(b.vx) > 8) b.facing = b.vx >= 0 ? 1 : -1;
    }
    if (b.chargeTimer <= 0) {
      b.reactionState = 'normal';
    }
  } else {
    b.reactionState = 'normal';
    b.windupCooldown = (b.windupCooldown ?? 3.2) - dt;
    if (b.windupCooldown <= 0) {
      triggerBossWindup(state);
    }
    // Gentle figure-8 swim staying comfortably near arena center / player vicinity
    const targetX = clamp(state.player.x + Math.cos(b.phase * 0.45) * 240, 180, state.worldW - 180);
    const targetY = clamp(state.player.y + Math.sin(b.phase * 0.7) * 150, 160, state.worldH - 160);
    b.vx += ((targetX - b.x) * 1.1 - b.vx) * Math.min(1, dt * 2.2);
    b.vy += ((targetY - b.y) * 1.1 - b.vy) * Math.min(1, dt * 2.2);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (Math.hypot(b.vx, b.vy) > 6) {
      b.angle = lerpAngle(b.angle || 0, Math.atan2(b.vy, b.vx), Math.min(1, dt * 5));
      if (Math.abs(b.vx) > 8) b.facing = b.vx >= 0 ? 1 : -1;
    }
  }

  // Realm-flavored boss spectacle trail (ice mist for Zamboni, flames for Monster Truck, sprinkles for Chef!)
  if (state.rng() < dt * (b.reactionState === 'charge' ? 28 : 16)) {
    const backX = b.x - Math.cos(b.angle || 0) * (b.radius * 0.82);
    const backY = b.y - Math.sin(b.angle || 0) * (b.radius * 0.82);
    emitParticles(state, backX, backY, 1, b.trailColor || ['#ffe66d', '#ffffff'], {
      kind: b.trailKind || 'star',
      minSpeed: 28,
      maxSpeed: 105,
      minR: 4,
      maxR: 9,
      life: 0.58,
    });
  }

  const players = getActivePlayers(state);
  const pVisR = getPlayerVisualRadius(state);
  const stage = STAGES[state.stageIndex];

  // Check collisions with the 3 orbiting golden weak-spot bubbles (either brother can bonk!)
  let activeOrbs = 0;
  for (const orb of b.orbs) {
    if (orb.hitFlash > 0) orb.hitFlash = Math.max(0, orb.hitFlash - dt * 3);
    if (!orb.active) continue;
    activeOrbs++;
    const a = orb.angle + b.phase * 0.9;
    const ox = b.x + Math.cos(a) * (b.radius * 1.48);
    const oy = b.y + Math.sin(a) * (b.radius * 1.48);
    for (const p of players) {
      const d = Math.hypot(p.x - ox, p.y - oy);
      if (d < pVisR + 30) {
        orb.active = false;
        orb.hitFlash = 1;
        b.giggleTimer = 0.85;
        b.bonkTimer = b.bonkDuration || 0.95;
        b.bonkCount = (b.bonkCount || 0) + 1;
        b.windupTimer = 0;
        b.chargeTimer = 0;
        b.reactionState = 'bonked';
        p.chompTimer = 0.26;
        p.gulpTimer = 0.34;
        p.joyTimer = 0.55;
        state.score += 240;
        state.camera.shake = 10;
        spawnShockwave(state, ox, oy, 150, b.orbColor || '#ffe66d', 6);
        emitParticles(state, ox, oy, 14, ['#ffe66d', '#ff52d9', '#5ef2ff', '#ffffff'], { kind: 'star', minSpeed: 90, maxSpeed: 280 });
        emitParticles(state, ox, oy, 10, ['#fde047', '#f59e0b'], { kind: 'coin', minSpeed: 110, maxSpeed: 260, life: 0.82 });
        state.tickEvents.push({ type: 'clam_boop', remaining: activeOrbs - 1, realmId: stage.realmId });
        state.tickEvents.push({ type: 'boss_bonk', bossId: b.bossId, remaining: activeOrbs - 1, realmId: stage.realmId });
        activeOrbs--;
        break;
      }
    }
  }

  // Gentle bouncy tickle knockback if either player bumps boss body directly (never hurts!)
  for (const p of players) {
    const distBody = Math.hypot(p.x - b.x, p.y - b.y) || 1;
    if (distBody < pVisR + b.radius * 0.72) {
      const nx = (p.x - b.x) / distBody;
      const ny = (p.y - b.y) / distBody;
      p.vx = nx * 340;
      p.vy = ny * 340;
      b.giggleTimer = 0.55;
      b.bonkTimer = Math.max(b.bonkTimer || 0, 0.7);
      b.bonkCount = (b.bonkCount || 0) + 1;
      b.windupTimer = 0;
      b.chargeTimer = 0;
      b.reactionState = 'bonked';
      emitParticles(state, p.x, p.y, 8, ['#ff52d9', '#ffffff'], { kind: 'bubble', minSpeed: 60, maxSpeed: 180 });
      state.tickEvents.push({ type: 'puffer_bounce', realmId: stage.realmId });
      state.tickEvents.push({ type: 'boss_bonk', bossId: b.bossId, remaining: activeOrbs, realmId: stage.realmId });
    }
  }

  // Boss defeated (tickled!) when all 3 golden bubbles pop!
  if (activeOrbs === 0) {
    // Preserve goofy swirling dizzy-stars defeat visual linger cleanly while state.boss resets to null!
    state.defeatedBossFx = {
      bossId: b.bossId,
      realmId: b.realmId,
      spriteKey: b.spriteKey,
      isTopDown: b.isTopDown,
      accentColor: b.accentColor,
      orbColor: b.orbColor,
      x: b.x,
      y: b.y,
      angle: b.angle,
      facing: b.facing,
      radius: b.radius,
      phase: b.phase,
      isSpace: b.isSpace,
      giggleTimer: 1.5,
      bonkTimer: 0,
      windupTimer: 0,
      chargeTimer: 0,
      reactionState: 'defeated',
      orbs: [],
      timer: 1.6,
      maxTimer: 1.6,
    };
    spawnShockwave(state, b.x, b.y, 320, '#ffd166', 10);
    state.camera.shake = 16;
    state.camera.flash = 0.5;
    state.camera.flashColor = '#ffd166';
    state.score += 600;
    applySpecialGrowth(state, 0.18, stage);

    emitParticles(state, b.x, b.y, 28, ['#fde047', '#fffbeb', '#f59e0b'], {
      kind: 'coin',
      minSpeed: 120,
      maxSpeed: 410,
      minR: 6,
      maxR: 12,
      life: 1.25,
    });
    emitParticles(state, b.x, b.y, 32, ['#ffd166', '#ff52d9', '#38f8ff', '#7bf1a8', '#ffffff'], {
      kind: 'confetti',
      minSpeed: 110,
      maxSpeed: 390,
      minR: 5,
      maxR: 12,
      life: 1.3,
    });
    emitParticles(state, b.x, b.y, 18, ['#ffffff', '#ffe66d', b.accentColor || '#38f8ff'], {
      kind: 'star',
      minSpeed: 100,
      maxSpeed: 350,
      minR: 6,
      maxR: 13,
      life: 1.1,
    });
    // Shower 12 delicious golden treats!
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const c = spawnCreature(state, {
        forcePrey: true,
        x: clamp(b.x + Math.cos(a) * 80, 60, state.worldW - 60),
        y: clamp(b.y + Math.sin(a) * 80, 60, state.worldH - 60),
      });
      if (c) {
        c.vx = Math.cos(a) * 160;
        c.vy = Math.sin(a) * 160;
      }
    }
    state.tickEvents.push({
      type: 'boss_defeat',
      bossId: b.bossId,
      realmId: b.realmId,
      realmIndex: stage.realmIndex,
      bossSpriteKey: b.spriteKey,
      bossAccent: b.accentColor,
    });
    state.boss = null;
    if (state.activeEvent?.type === 'boss_encounter') {
      state.activeEvent = null;
    }
  }
}

function stepEncounter(state, dt) {
  const stage = STAGES[state.stageIndex] || STAGES[0];
  const players = getActivePlayers(state);
  const pVisR = getPlayerVisualRadius(state);

  if (!state.encounter) {
    if (state.phase === 'playing' && !state.boss) {
      state.encounterCooldown = (state.encounterCooldown ?? 14) - dt;
      if (state.encounterCooldown <= 0) {
        if (stage.realmId === 'wheels' || stage.realmId === 'kitchen' || stage.realmId === 'cosmos' || stage.realmId === 'multiverse') {
          triggerRealmEncounter(state);
          state.encounterCooldown = 22 + state.rng() * 8;
        } else {
          state.encounterCooldown = 10;
        }
      }
    }
    return;
  }

  const enc = state.encounter;
  enc.phase += dt * 6;
  enc.life -= dt;
  if (enc.boopCooldown > 0) enc.boopCooldown = Math.max(0, enc.boopCooldown - dt);
  if (enc.hitCooldown > 0) enc.hitCooldown = Math.max(0, enc.hitCooldown - dt);
  if (enc.wobble > 0) enc.wobble = Math.max(0, enc.wobble - dt * 3.2);

  if (enc.life <= 0) {
    state.encounter = null;
    return;
  }

  if (enc.kind === 'ice_cream_truck') {
    // Zoom cheerfully through the Wheels roundabout, looping gently around center & dropping rainbow popsicles!
    enc.x += enc.vx * dt;
    enc.y += Math.sin(enc.phase * 0.45) * 42 * dt;
    enc.y = clamp(enc.y, 130, state.worldH - 110);
    enc.angle = Math.atan2(Math.sin(enc.phase * 0.45) * 18, enc.vx);

    if (enc.x > state.worldW - 110 && enc.vx > 0) {
      enc.vx = -Math.abs(enc.vx);
    } else if (enc.x < 110 && enc.vx < 0) {
      enc.vx = Math.abs(enc.vx);
    }

    // Play cheerful procedural ice-cream-truck melody notes while zooming!
    enc.jingleTimer -= dt;
    if (enc.jingleTimer <= 0) {
      enc.jingleTimer = 0.34;
      state.tickEvents.push({ type: 'icecream_jingle', step: enc.jingleStep++, realmId: stage.realmId });
    }

    // Drop a delicious trail of Rainbow Popsicles behind the truck!
    enc.dropTimer -= dt;
    if (enc.dropTimer <= 0 && state.specials.length < 24) {
      enc.dropTimer = 0.65;
      const dir = enc.vx >= 0 ? 1 : -1;
      const px = clamp(enc.x - dir * 56, 70, state.worldW - 70);
      const py = clamp(enc.y + (state.rng() - 0.5) * 46, 100, state.worldH - 90);
      const pop = spawnSpecial(state, 'rainbow_popsicle', px, py);
      pop.vx = -dir * 24;
      pop.vy = (state.rng() - 0.5) * 28;
      emitParticles(state, px, py, 6, ['#ff79c6', '#38f8ff', '#fde047', '#ffffff'], {
        kind: 'sprinkle',
        minSpeed: 40,
        maxSpeed: 130,
        life: 0.55,
      });
    }

    // Playful friendly boop on the ice cream truck pops out 2 bonus popsicles + honk!
    if (enc.boopCooldown <= 0) {
      for (const p of players) {
        if (Math.hypot(p.x - enc.x, p.y - enc.y) < pVisR + enc.radius * 0.9) {
          enc.boopCooldown = 1.1;
          state.score += 100;
          spawnShockwave(state, enc.x, enc.y, 145, '#ff79c6', 5);
          for (let k = 0; k < 2; k++) {
            const a = state.rng() * Math.PI * 2;
            const pop = spawnSpecial(state, 'rainbow_popsicle', clamp(enc.x + Math.cos(a) * 65, 70, state.worldW - 70), clamp(enc.y + Math.sin(a) * 65, 100, state.worldH - 90));
            pop.vx = Math.cos(a) * 90;
            pop.vy = Math.sin(a) * 90;
          }
          addPopup(state, enc.x, enc.y - 54, '🍦🎵', '#fde047', 1.45);
          state.tickEvents.push({ type: 'icecream_jingle', step: 99, realmId: stage.realmId });
          break;
        }
      }
    }
    return;
  }

  if (enc.kind === 'sneezy_pepper') {
    enc.x = clamp(enc.x + enc.vx * dt, 140, state.worldW - 140);
    enc.y += Math.sin(enc.phase * 0.55) * 18 * dt;
    if (enc.sneezeBurst > 0) enc.sneezeBurst = Math.max(0, enc.sneezeBurst - dt * 1.4);

    enc.stateTimer -= dt;
    if (enc.state === 'windup' && enc.stateTimer <= 0) {
      // GIANT CARTOON SNEEZE!!
      enc.state = 'sneeze';
      enc.stateTimer = 2.6;
      enc.sneezeBurst = 1.0;
      enc.sneezeCount = (enc.sneezeCount || 0) + 1;
      state.camera.shake = Math.max(state.camera.shake, 13);
      state.camera.flash = Math.max(state.camera.flash, 0.25);
      state.camera.flashColor = '#fde047';
      spawnShockwave(state, enc.x, enc.y, 260, '#fde047', 8);
      spawnShockwave(state, enc.x, enc.y, 180, '#fb923c', 5);
      emitParticles(state, enc.x, enc.y, 32, ['#fde047', '#fb923c', '#ffffff', '#f59e0b'], {
        kind: 'sprinkle',
        minSpeed: 130,
        maxSpeed: 390,
        minR: 5,
        maxR: 11,
        life: 0.95,
      });
      // Scatter 9 sparkling Golden Seasoning treats across the kitchen!
      for (let k = 0; k < 9; k++) {
        const a = -0.85 + (k / 8) * 1.7 + Math.PI; // fan burst outward + all around
        const ang = (k / 9) * Math.PI * 2;
        const dist = 75 + (k % 3) * 42;
        const gx = clamp(enc.x + Math.cos(ang) * dist, 80, state.worldW - 80);
        const gy = clamp(enc.y + Math.sin(ang) * dist, 110, state.worldH - 90);
        const treat = spawnSpecial(state, 'golden_seasoning', gx, gy);
        treat.vx = Math.cos(ang) * 135;
        treat.vy = Math.sin(ang) * 135;
        void a;
      }
      addPopup(state, enc.x, enc.y - 68, '💨✨', '#fde047', 1.65);
      state.tickEvents.push({ type: 'pepper_sneeze', realmId: stage.realmId });
    } else if (enc.state === 'sneeze' && enc.stateTimer <= 0) {
      if (enc.sneezeCount < 2) {
        enc.state = 'windup';
        enc.stateTimer = 1.4;
      } else {
        state.encounter = null;
      }
    }
    return;
  }

  if (enc.kind === 'meteor_pinata') {
    enc.x += enc.vx * dt;
    enc.y += enc.vy * dt + Math.sin(enc.phase * 0.65) * 28 * dt;
    if (enc.x < 110 || enc.x > state.worldW - 110) enc.vx *= -1;
    if (enc.y < 120 || enc.y > state.worldH - 110) enc.vy *= -1;
    enc.angle += dt * 1.4;

    // Trail shimmering cosmic confetti sparks
    if (Math.floor(enc.phase * 2) % 3 === 0 && state.particles.length < MAX_PARTICLES - 4) {
      emitParticles(state, enc.x, enc.y, 1, ['#ff52d9', '#fde047', '#38f8ff', '#a855f7'], {
        kind: 'star',
        minSpeed: 20,
        maxSpeed: 75,
        minR: 4,
        maxR: 8,
        life: 0.5,
      });
    }

    if (enc.hitCooldown <= 0) {
      for (const p of players) {
        if (Math.hypot(p.x - enc.x, p.y - enc.y) < pVisR + enc.radius * 0.96) {
          const isMega = state.megaChompTimer > 0;
          enc.hp -= isMega ? enc.hp : 1;
          enc.hitCooldown = 0.36;
          enc.wobble = 1.0;
          p.chompTimer = 0.26;
          p.joyTimer = 0.7;
          state.camera.shake = Math.max(state.camera.shake, 9);
          spawnShockwave(state, enc.x, enc.y, 155, '#ff52d9', 6);
          emitParticles(state, enc.x, enc.y, 18, ['#ff52d9', '#fde047', '#38f8ff', '#a855f7', '#ffffff'], {
            kind: 'confetti',
            minSpeed: 90,
            maxSpeed: 290,
            life: 0.85,
          });
          // Bounce piñata playfully away slightly
          const dx = enc.x - p.x;
          const dy = enc.y - p.y;
          const d = Math.hypot(dx, dy) || 1;
          enc.vx = (dx / d) * 145;
          enc.vy = (dy / d) * 115;

          if (enc.hp > 0) {
            // Leak 2 glowing star-candies on every bonk!
            for (let k = 0; k < 2; k++) {
              const a = state.rng() * Math.PI * 2;
              const candy = spawnSpecial(state, 'star_candy', clamp(enc.x + Math.cos(a) * 58, 70, state.worldW - 70), clamp(enc.y + Math.sin(a) * 58, 100, state.worldH - 90));
              candy.vx = Math.cos(a) * 110;
              candy.vy = Math.sin(a) * 110;
            }
            state.tickEvents.push({ type: 'pinata_bonk', remaining: enc.hp, realmId: stage.realmId });
          } else {
            // BONKED OPEN!! Massive shower of 10 glowing Star-Candy treats!
            state.camera.shake = 16;
            state.camera.flash = 0.42;
            state.camera.flashColor = '#ff52d9';
            state.score += 420;
            spawnShockwave(state, enc.x, enc.y, 310, '#fde047', 9);
            spawnShockwave(state, enc.x, enc.y, 220, '#38f8ff', 6);
            emitParticles(state, enc.x, enc.y, 40, ['#ff52d9', '#fde047', '#38f8ff', '#7bf1a8', '#c084fc'], {
              kind: 'confetti',
              minSpeed: 120,
              maxSpeed: 400,
              minR: 5,
              maxR: 12,
              life: 1.15,
            });
            for (let k = 0; k < 10; k++) {
              const a = (k / 10) * Math.PI * 2;
              const dist = 70 + (k % 2) * 36;
              const candy = spawnSpecial(state, 'star_candy', clamp(enc.x + Math.cos(a) * dist, 75, state.worldW - 75), clamp(enc.y + Math.sin(a) * dist, 100, state.worldH - 90));
              candy.vx = Math.cos(a) * 140;
              candy.vy = Math.sin(a) * 140;
            }
            addPopup(state, enc.x, enc.y - 54, '🪅🌟', '#fde047', 1.65);
            state.tickEvents.push({ type: 'pinata_burst', encounterKind: 'meteor_pinata', realmId: stage.realmId });
            state.encounter = null;
          }
          break;
        }
      }
    }
  }
}

function stepCreatures(state, dt) {
  const players = getActivePlayers(state);
  const pVisR = getPlayerVisualRadius(state);
  const stage = STAGES[state.stageIndex];
  const baseVortex = stage.isBlackHole || state.activeEvent?.type === 'vortex_feast' || state.feverTimer > 0;

  const trackStats = players.map(() => ({
    nearestEdibleDist: Infinity,
    nearestEdibleDx: 0,
    nearestEdibleDy: 0,
    nearestDangerDist: Infinity,
    nearestDangerDx: 0,
    nearestDangerDy: 0,
  }));

  for (let i = state.entities.length - 1; i >= 0; i--) {
    const e = state.entities[i];
    e.phase += dt * e.wiggle;
    if (e.spinTimer > 0) e.spinTimer = Math.max(0, e.spinTimer - dt);
    e.radius = getEntityVisualRadius(state, e.size);

    const edible = isEntityEdible(state, e);
    const dangerous = isEntityDangerous(state, e);

    // Find nearest active player for creature AI & eye tracking, while updating each player's own eye awareness
    let nearestP = players[0];
    let dx = nearestP.x - e.x;
    let dy = nearestP.y - e.y;
    let dist = Math.hypot(dx, dy) || 0.001;

    for (let pi = 0; pi < players.length; pi++) {
      const p = players[pi];
      const pdx = p.x - e.x;
      const pdy = p.y - e.y;
      const pdist = Math.hypot(pdx, pdy) || 0.001;
      const st = trackStats[pi];
      if (edible && pdist < st.nearestEdibleDist) {
        st.nearestEdibleDist = pdist;
        st.nearestEdibleDx = -pdx;
        st.nearestEdibleDy = -pdy;
      }
      if (dangerous && pdist < st.nearestDangerDist) {
        st.nearestDangerDist = pdist;
        st.nearestDangerDx = -pdx;
        st.nearestDangerDy = -pdy;
      }
      if (pdist < dist) {
        nearestP = p;
        dx = pdx;
        dy = pdy;
        dist = pdist;
      }
    }

    // Track NPC eyes toward nearest player when alert/scared
    if (dist < 280) {
      e.eyeLookX = dx / dist;
      e.eyeLookY = dy / dist;
    } else {
      e.eyeLookX = e.facing;
      e.eyeLookY = 0;
    }

    // Black Hole / Vortex Feast / High-Five / Co-op Rainbow Team Magnet Wave / Sibling Sparkle Burst graceful pull!
    const teamWaveActive = Boolean(state.isCoop && state.player2 && state.teamWave && state.teamWave.timer > 0);
    const siblingBurstActive = Boolean(state.isCoop && state.player2 && state.siblingBurst && state.siblingBurst.timer > 0);
    let teamWaveDist = dist;
    if ((teamWaveActive || siblingBurstActive) && edible) {
      // Also measure distance to the glowing rainbow bridge between P1 and P2!
      const p1 = state.player;
      const p2 = state.player2;
      const abx = p2.x - p1.x;
      const aby = p2.y - p1.y;
      const abLenSq = abx * abx + aby * aby;
      if (abLenSq > 1) {
        const proj = clamp(((e.x - p1.x) * abx + (e.y - p1.y) * aby) / abLenSq, 0, 1);
        const segX = p1.x + abx * proj;
        const segY = p1.y + aby * proj;
        teamWaveDist = Math.min(dist, Math.hypot(segX - e.x, segY - e.y));
      }
    }
    const teamWaveRange = Math.max(260, pVisR * 7.8);
    const siblingBurstRange = Math.max(295, pVisR * 8.2);
    const inTeamWave = teamWaveActive && edible && teamWaveDist < teamWaveRange;
    const inSiblingBurst = siblingBurstActive && edible && teamWaveDist < siblingBurstRange;
    const inCoopPull = inTeamWave || inSiblingBurst;
    const coopPullRange = inSiblingBurst ? siblingBurstRange : teamWaveRange;
    const hasMagnet = baseVortex || (nearestP.highFiveTimer || 0) > 0 || inCoopPull;
    const magnetRange = inCoopPull
      ? Math.max(coopPullRange, dist + 1)
      : ((nearestP.highFiveTimer || 0) > 0 && !baseVortex ? pVisR * 4.4 : pVisR * 5.0);
    if (hasMagnet && edible && (inCoopPull || dist < magnetRange)) {
      const effDist = inCoopPull ? Math.min(dist, teamWaveDist) : dist;
      const effRange = inCoopPull ? coopPullRange : magnetRange;
      const pullFactor = Math.max(0.32, 1 - effDist / effRange);
      const strength = pullFactor * (stage.isBlackHole ? 340 : inCoopPull ? 480 : 295);
      const nx = dx / dist;
      const ny = dy / dist;
      const swirl = inCoopPull ? 0.14 : 0.42;
      e.vx += (nx * strength - ny * strength * swirl) * dt * 2.2;
      e.vy += (ny * strength + nx * strength * swirl) * dt * 2.2;
      if (inCoopPull) {
        e.x += nx * (135 * pullFactor) * dt;
        e.y += ny * (135 * pullFactor) * dt;
      }
      e.vortexPull = Math.min(1, e.vortexPull + dt * 2.8);
      if (inTeamWave) {
        e.teamWavePull = Math.min(1, (e.teamWavePull || 0) + dt * 4.2);
        e.teamWaveTarget = nearestP.playerNum || 1;
        state.teamWave.pulledCount = (state.teamWave.pulledCount || 0) + 1;
      } else {
        e.teamWavePull = Math.max(0, (e.teamWavePull || 0) - dt * 2.5);
      }
      if (inSiblingBurst) {
        e.siblingBurstPull = Math.min(1, (e.siblingBurstPull || 0) + dt * 4.5);
        e.siblingBurstTarget = nearestP.playerNum || 1;
        state.siblingBurst.pulledCount = (state.siblingBurst.pulledCount || 0) + 1;
      } else {
        e.siblingBurstPull = Math.max(0, (e.siblingBurstPull || 0) - dt * 2.5);
      }
    } else {
      e.vortexPull = Math.max(0, e.vortexPull - dt * 2);
      e.teamWavePull = Math.max(0, (e.teamWavePull || 0) - dt * 2.5);
      e.siblingBurstPull = Math.max(0, (e.siblingBurstPull || 0) - dt * 2.5);

      if (dangerous && dist < 340 && nearestP.invulnTimer <= 0 && e.spinTimer <= 0) {
        const chaseSpeed = e.baseSpeed * (state.mode === 'turbo' ? 1.18 : 0.98);
        e.vx += ((dx / dist) * chaseSpeed - e.vx) * Math.min(1, dt * 2.2);
        e.vy += ((dy / dist) * chaseSpeed - e.vy) * Math.min(1, dt * 2.2);
        e.alert = Math.min(1, e.alert + dt * 4);
        e.scared = 0;
      } else if (edible && dist < 210) {
        const fleeSpeed = e.baseSpeed * 1.12;
        e.vx += (-(dx / dist) * fleeSpeed - e.vx) * Math.min(1, dt * 2.8);
        e.vy += (-(dy / dist) * fleeSpeed - e.vy) * Math.min(1, dt * 2.8);
        e.scared = Math.min(1, e.scared + dt * 4);
        e.alert = 0;
      } else {
        e.alert = Math.max(0, e.alert - dt * 2.5);
        e.scared = Math.max(0, e.scared - dt * 2.5);
        if (e.behavior === 'bob') {
          e.vy += (Math.sin(e.phase * 0.6) * 55 - e.vy) * dt * 1.5;
        } else if (e.behavior === 'surface' && stage.biome === 'sky') {
          const surfY = state.worldH * stage.surfaceYRatio;
          e.vy += ((surfY - 12 - e.y) * 2.5 - e.vy) * dt * 2;
        } else {
          e.vy += Math.sin(e.phase * 0.5) * 18 * dt;
        }
        const curSpd = Math.hypot(e.vx, e.vy) || 1;
        if (curSpd < e.baseSpeed * 0.5) {
          e.vx = (e.vx / curSpd) * e.baseSpeed * 0.85;
        } else if (curSpd > e.baseSpeed * 1.45) {
          e.vx *= 0.96;
          e.vy *= 0.96;
        }
      }
    }

    // Pufferfish inflates playfully when any player is nearby
    if (e.behavior === 'puffer') {
      const targetPuff = dist < 230 ? 1 : 0;
      e.puff += (targetPuff - e.puff) * Math.min(1, dt * 5);
    }

    e.x += e.vx * dt;
    e.y += e.vy * dt;

    const margin = 45;
    const topMargin = state.viewportHeight <= 460 ? Math.max(195, Math.round(state.worldH * 0.38)) : margin;
    if (e.x < margin) { e.x = margin; e.vx = Math.abs(e.vx); }
    if (e.x > state.worldW - margin) { e.x = state.worldW - margin; e.vx = -Math.abs(e.vx); }
    if (e.y < topMargin) { e.y = topMargin; e.vy = Math.abs(e.vy); }
    if (e.y > state.worldH - margin) { e.y = state.worldH - margin; e.vy = -Math.abs(e.vy); }

    // Keep aquatic swimmers under the ocean waves and sky flyers above in Sky Breach!
    if (stage.biome === 'sky' && stage.hasWaterSurface) {
      const surfY = state.worldH * stage.surfaceYRatio;
      if (e.behavior === 'sky' || e.speciesId === 'storm_dragon') {
        if (e.y > surfY - 58) { e.y = surfY - 58; e.vy = -Math.abs(e.vy); }
      } else if (e.behavior !== 'surface') {
        if (e.y < surfY + 38) { e.y = surfY + 38; e.vy = Math.abs(e.vy); }
      }
    }

    // Wheels Roundabout Polish: keep roadside buildings/helipads/props neatly tucked in the 4 outer grass quadrants
    // so the roundabout and driving lanes stay completely clear of roadside props!
    if (stage.realmId === 'wheels' && WHEELS_ROADSIDE_SPECIES.has(e.speciesId) && e.vortexPull < 0.25) {
      if (isInWheelsDrivingLane(state, e.x, e.y, 24)) {
        const cx = state.worldW * 0.5;
        const cy = state.worldH * 0.5;
        const signX = e.x >= cx ? 1 : -1;
        const signY = e.y >= cy ? 1 : -1;
        const horizMin = (state.viewportHeight <= 460 ? 155 : 220) + 28;
        const vertMin = (state.viewportHeight <= 460 ? 175 : 245) + 28;
        const roundMin = (state.viewportHeight <= 460 ? 225 : 325) + 28;
        if (Math.abs(e.x - cx) < vertMin) {
          e.x = cx + signX * vertMin;
          e.vx = signX * Math.abs(e.vx);
        }
        if (Math.abs(e.y - cy) < horizMin) {
          e.y = cy + signY * horizMin;
          e.vy = signY * Math.abs(e.vy);
        }
        const dCenter = Math.hypot(e.x - cx, e.y - cy) || 1;
        if (dCenter < roundMin) {
          e.x = cx + ((e.x - cx) / dCenter) * roundMin;
          e.y = cy + ((e.y - cy) / dCenter) * roundMin;
          e.vx = signX * Math.abs(e.vx);
          e.vy = signY * Math.abs(e.vy);
        }
      }
    }

    if (Math.abs(e.vx) > 6) e.facing = e.vx >= 0 ? 1 : -1;
    e.angle = Math.atan2(e.vy, e.vx);

    const eatHitRadius = pVisR * 0.94 + e.radius * 0.72;
    const dangerHitRadius = pVisR * 0.7 + e.radius * 0.65;

    for (const p of players) {
      const pdx = p.x - e.x;
      const pdy = p.y - e.y;
      const pdist = Math.hypot(pdx, pdy) || 0.001;
      if (edible && pdist < eatHitRadius) {
        eatCreature(state, e, i, false, p);
        break;
      } else if (dangerous && e.behavior === 'puffer' && (p.dashTimer > 0 || ((state.mode === 'adventure' || state.mode === 'coop') && e.puff > 0.45)) && pdist < dangerHitRadius * 1.15 && e.spinTimer <= 0) {
        // Hilarious Pufferfish Trampoline BOING!
        const nx = pdx / pdist;
        const ny = pdy / pdist;
        p.vx = nx * 460;
        p.vy = ny * 460;
        e.vx = -nx * 360;
        e.vy = -ny * 360;
        e.spinTimer = 1.25;
        state.score += 35;
        state.camera.shake = Math.max(state.camera.shake, 7);
        spawnShockwave(state, e.x, e.y, e.radius * 2.6, '#ffd166', 5);
        emitParticles(state, e.x, e.y, 12, ['#ffd166', '#ffffff', '#7ef9ff'], { kind: 'bubble', minSpeed: 90, maxSpeed: 240 });
        addPopup(state, e.x, e.y - 24, '🫧', '#ffd166', 1.3);
        state.tickEvents.push({ type: 'puffer_bounce', realmId: stage.realmId });
        break;
      } else if (dangerous && p.invulnTimer <= 0 && e.spinTimer <= 0 && pdist < dangerHitRadius) {
        handlePredatorBump(state, e, pdx, pdy, pdist, p);
        break;
      }
    }
  }

  // Expressive eye-tracking & anticipation for each active player!
  for (let pi = 0; pi < players.length; pi++) {
    const p = players[pi];
    const st = trackStats[pi];
    const targetMouth = st.nearestEdibleDist < pVisR * 3.2 ? 1 : 0;
    p.mouthOpen += (targetMouth - p.mouthOpen) * Math.min(1, dt * 12);

    const dangerClose = st.nearestDangerDist < 260;
    p.eyeWiden += ((dangerClose ? 1 : 0) - p.eyeWiden) * Math.min(1, dt * 10);

    let lookTargetX = p.facing;
    let lookTargetY = 0;
    if (dangerClose && st.nearestDangerDist < st.nearestEdibleDist * 1.3) {
      const d = st.nearestDangerDist || 1;
      lookTargetX = st.nearestDangerDx / d;
      lookTargetY = st.nearestDangerDy / d;
    } else if (st.nearestEdibleDist < 360) {
      const d = st.nearestEdibleDist || 1;
      lookTargetX = st.nearestEdibleDx / d;
      lookTargetY = st.nearestEdibleDy / d;
    }
    p.eyeLookX += (lookTargetX - p.eyeLookX) * Math.min(1, dt * 12);
    p.eyeLookY += (lookTargetY - p.eyeLookY) * Math.min(1, dt * 12);
  }
}

function eatCreature(state, e, index, fromChain = false, eater = state.player) {
  state.entities.splice(index, 1);

  const player = state.player;
  const actor = eater || player;
  const stage = STAGES[state.stageIndex];
  actor.chompTimer = 0.26;
  actor.gulpTimer = 0.34;
  actor.joyTimer = 0.48;

  state.combo++;
  state.comboTimer = 3.2;
  if (state.combo > state.bestCombo) state.bestCombo = state.combo;

  // Ignite SUPER CHOMP FEVER (Rainbow-Magnet Rush!) on 6-chomp combo chains!
  if (state.combo >= 6 && state.combo % 6 === 0 && state.feverTimer <= 0.5 && !fromChain) {
    triggerFever(state, 6.5);
  }

  // Hilarious Burp Bubble reaction (ALWAYS giant rainbow burp bubbles + comic shake during Giant Mega-Chomp, or every 4th chomp!)
  const isMegaChomp = state.megaChompTimer > 0;
  if (!fromChain && (isMegaChomp || state.eatenCount % 4 === 3 || e.size >= player.size * 0.65)) {
    actor.burpTimer = isMegaChomp ? 0.72 : 0.56;
    const mouthX = actor.x + Math.cos(actor.angle) * (getPlayerVisualRadius(state) * 0.78);
    const mouthY = actor.y + Math.sin(actor.angle) * (getPlayerVisualRadius(state) * 0.78);
    emitParticles(
      state,
      mouthX,
      mouthY,
      isMegaChomp ? 9 : 4,
      isMegaChomp ? ['#ff52d9', '#fde047', '#38f8ff', '#7bf1a8', '#ffffff'] : ['#e0f9ff', '#5ef2ff', '#f9a8d4', '#ffffff'],
      {
        kind: 'bubble',
        angle: actor.angle,
        spread: isMegaChomp ? 1.15 : 0.75,
        minSpeed: isMegaChomp ? 85 : 65,
        maxSpeed: isMegaChomp ? 215 : 165,
        minR: isMegaChomp ? 9 : 6,
        maxR: isMegaChomp ? 19 : 13,
        gravity: -95,
        life: isMegaChomp ? 1.05 : 0.85,
      }
    );
    if (isMegaChomp) {
      state.camera.shake = Math.max(state.camera.shake, 13);
      addPopup(state, mouthX, mouthY - 30, '🫧💥', '#fde047', 1.4);
      state.tickEvents.push({ type: 'mega_chomp_burp', realmId: stage.realmId });
    } else {
      state.tickEvents.push({ type: 'burp', realmId: stage.realmId });
    }
  }

  if (player.hearts < player.maxHearts) {
    player.heartRegenProgress++;
    if (player.heartRegenProgress >= 8) {
      player.heartRegenProgress = 0;
      player.hearts = Math.min(player.maxHearts, player.hearts + 1);
      addPopup(state, actor.x, actor.y - 36, '+❤️', '#ff6b9d', 1.25);
      state.tickEvents.push({ type: 'heal' });
    }
  }

  // Satisfying, tuned 56-stage growth pacing (~12-13 chomps Adventure, ~9-10 Turbo, ~17 combined in 2P Co-op!)
  const growthStep = computeChompGrowth(state, e.size, stage);
  player.targetSize += growthStep;
  if (state.player2) state.player2.targetSize = player.targetSize;

  const comboMult = (1 + Math.min(5, Math.floor(state.combo / 3))) * (state.feverTimer > 0 ? 2 : 1);
  const pts = Math.round(e.score * comboMult);
  state.score += pts;
  state.eatenCount++;

  if (state.activeEvent) {
    state.activeEvent.collected++;
  }

  // Tactile bite ripple & realm-specific chomp particle burst!
  const realmFx = getRealmParticleTheme(stage);
  if (!fromChain) {
    spawnShockwave(state, e.x, e.y, Math.max(36, e.radius * 1.8), state.feverTimer > 0 ? '#fde047' : e.palette[0], 3.5);
  }
  emitParticles(state, e.x, e.y, 12, [...e.palette, '#ffffff'], {
    kind: realmFx.chompKind,
    minSpeed: 75,
    maxSpeed: 245,
    life: 0.62,
  });
  emitParticles(state, e.x, e.y, 6, realmFx.colors, {
    kind: realmFx.moveKind,
    minSpeed: 35,
    maxSpeed: 135,
    life: 0.72,
  });
  if (state.combo >= 4 || state.feverTimer > 0) {
    emitParticles(state, e.x, e.y, 7, ['#ff595e', '#ffca3a', '#38f8ff', '#ff52d9', '#7bf1a8'], {
      kind: 'confetti',
      minSpeed: 85,
      maxSpeed: 240,
      minR: 4,
      maxR: 8,
      life: 0.72,
    });
  }

  if (state.combo >= 3 && state.combo % 3 === 0) {
    addPopup(state, actor.x, actor.y - getPlayerVisualRadius(state) * 1.75, `×${comboMult}`, '#ffe66d', 1.2);
  }

  state.tickEvents.push({
    type: 'eat',
    combo: state.combo,
    stageIndex: state.stageIndex,
    realmId: stage.realmId,
    size: e.size,
    playerNum: actor.playerNum || 1,
  });
}

function handlePredatorBump(state, predator, dx, dy, dist, bumpedPlayer = state.player) {
  const player = state.player;
  const victim = bumpedPlayer || player;
  const stage = STAGES[state.stageIndex];
  const nx = dx / (dist || 1);
  const ny = dy / (dist || 1);

  // Toddler-friendly Chill Mode: NEVER costs a heart! Triggers a hilarious bouncy cartoon BOING + rainbow stars!
  if (state.chillMode) {
    victim.vx = nx * 490;
    victim.vy = ny * 490;
    victim.invulnTimer = 2.0;
    victim.dizzyTimer = 0;
    victim.boingTimer = 0.72;
    victim.joyTimer = 0.85;
    victim.gulpTimer = 0.36;
    if (predator) {
      predator.vx = -nx * 310;
      predator.vy = -ny * 310;
      predator.spinTimer = 0.85;
    }
    state.chillBoingCount = (state.chillBoingCount || 0) + 1;
    state.camera.shake = Math.max(state.camera.shake, 9);
    state.camera.flash = Math.max(state.camera.flash, 0.22);
    state.camera.flashColor = '#38f8ff';

    spawnShockwave(state, victim.x, victim.y, 165, '#38f8ff', 6);
    spawnShockwave(state, victim.x, victim.y, 118, '#ff52d9', 5);
    emitParticles(state, victim.x, victim.y, 20, ['#ff595e', '#ffca3a', '#8ac926', '#38f8ff', '#ff52d9', '#fde047'], {
      kind: 'star',
      minSpeed: 110,
      maxSpeed: 315,
      minR: 5,
      maxR: 11,
      life: 0.82,
    });
    addPopup(state, victim.x, victim.y - getPlayerVisualRadius(state) * 1.4, '🌈⭐', '#fde047', 1.45);
    state.tickEvents.push({ type: 'chill_boing', realmId: stage.realmId, count: state.chillBoingCount });
    return;
  }

  victim.vx = nx * 420;
  victim.vy = ny * 420;
  victim.invulnTimer = 2.3;
  victim.dizzyTimer = 0.85;
  state.combo = 0;
  state.comboTimer = 0;
  state.camera.shake = 14;
  state.camera.flash = 0.35;
  state.camera.flashColor = '#ff595e';

  emitParticles(state, victim.x, victim.y, 14, ['#ff595e', '#ffca3a', '#ffffff'], {
    kind: 'star',
    minSpeed: 100,
    maxSpeed: 260,
    life: 0.65,
  });

  state.tickEvents.push({ type: 'bump', realmId: stage.realmId });

  if (state.mode === 'adventure' || state.mode === 'coop') {
    if (player.hearts > 1) {
      player.hearts--;
    } else {
      player.targetSize = Math.max(stage.minSize, player.targetSize - (stage.nextSize - stage.minSize) * 0.12);
      if (state.player2) state.player2.targetSize = player.targetSize;
      player.hearts = player.maxHearts;
    }
  } else {
    player.hearts = Math.max(0, player.hearts - 1);
    if (player.hearts <= 0) {
      state.phase = 'gameover';
      state.tickEvents.push({ type: 'gameover' });
    }
  }
}

function stepSpecials(state, dt) {
  const players = getActivePlayers(state);
  const pVisR = getPlayerVisualRadius(state);
  const stage = STAGES[state.stageIndex];

  for (let i = state.specials.length - 1; i >= 0; i--) {
    const sp = state.specials[i];
    sp.phase += dt * 4.5;
    sp.life -= dt;
    if (sp.hitCooldown > 0) sp.hitCooldown = Math.max(0, sp.hitCooldown - dt);

    if (sp.type === 'comet_ring') {
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
    } else if (sp.type === 'parade_duck') {
      sp.x += sp.vx * dt;
      sp.y += Math.sin(sp.phase * 1.4) * 58 * dt;
    } else if (sp.type === 'treasure_chest' || sp.type === 'surprise_egg' || sp.type === 'airborne_star') {
      sp.y += Math.sin(sp.phase * (sp.type === 'airborne_star' ? 1.1 : 0.65)) * (sp.type === 'airborne_star' ? 5 : 8) * dt;
    } else if (sp.type === 'treasure_snack') {
      // Bouncy fountain deceleration so popped snacks fan out invitingly around the chest/egg!
      sp.vx *= Math.pow(0.26, dt);
      sp.vy *= Math.pow(0.26, dt);
      sp.x += (sp.vx + Math.sin(sp.phase * 0.8) * 18) * dt;
      sp.y += (sp.vy + Math.cos(sp.phase * 0.7) * 12) * dt;
    } else {
      sp.x += (sp.vx + Math.sin(sp.phase) * 24) * dt;
      sp.y += sp.vy * dt;
    }

    // 2P Co-op Rainbow Team Magnet Wave gently draws collectible snacks toward BOTH brothers!
    const snackWaveEligible =
      sp.type === 'treasure_snack' ||
      sp.type === 'bonus_pearl' ||
      sp.type === 'frenzy_bubble' ||
      sp.type === 'rainbow_popsicle' ||
      sp.type === 'golden_seasoning' ||
      sp.type === 'star_candy' ||
      sp.type === 'parade_duck';
    const coopSpecialPullActive = Boolean(
      snackWaveEligible &&
      state.isCoop &&
      state.player2 &&
      ((state.teamWave && state.teamWave.timer > 0) || (state.siblingBurst && state.siblingBurst.timer > 0))
    );
    if (coopSpecialPullActive) {
      let closestP = state.player;
      let cdx = closestP.x - sp.x;
      let cdy = closestP.y - sp.y;
      let cdist = Math.hypot(cdx, cdy) || 0.001;
      const d2 = Math.hypot(state.player2.x - sp.x, state.player2.y - sp.y) || 0.001;
      if (d2 < cdist) {
        closestP = state.player2;
        cdx = closestP.x - sp.x;
        cdy = closestP.y - sp.y;
        cdist = d2;
      }
      const waveRange = pVisR * 7.6;
      if (cdist < waveRange) {
        const pull = (0.35 + (1 - cdist / waveRange) * 0.65) * 340;
        sp.x += (cdx / cdist) * pull * dt;
        sp.y += (cdy / cdist) * pull * dt;
        if (state.teamWave && state.teamWave.timer > 0) {
          sp.teamWavePull = Math.min(1, (sp.teamWavePull || 0) + dt * 4.5);
          sp.teamWaveTarget = closestP.playerNum || 1;
        }
        if (state.siblingBurst && state.siblingBurst.timer > 0) {
          sp.siblingBurstPull = Math.min(1, (sp.siblingBurstPull || 0) + dt * 4.5);
          sp.siblingBurstTarget = closestP.playerNum || 1;
          state.siblingBurst.pulledCount = (state.siblingBurst.pulledCount || 0) + 1;
        }
      } else {
        sp.teamWavePull = Math.max(0, (sp.teamWavePull || 0) - dt * 2.5);
        sp.siblingBurstPull = Math.max(0, (sp.siblingBurstPull || 0) - dt * 2.5);
      }
    } else {
      if (sp.teamWavePull) sp.teamWavePull = Math.max(0, sp.teamWavePull - dt * 2.5);
      if (sp.siblingBurstPull) sp.siblingBurstPull = Math.max(0, sp.siblingBurstPull - dt * 2.5);
    }

    if (sp.life <= 0 || sp.y < -80 || sp.x < -120 || (sp.type === 'parade_duck' && sp.x > state.worldW + 120)) {
      state.specials.splice(i, 1);
      continue;
    }

    if (sp.type !== 'frenzy_bubble' && sp.type !== 'comet_ring' && sp.type !== 'parade_duck') {
      if (sp.x < 70 || sp.x > state.worldW - 70) sp.vx *= -1;
      if (sp.y < 70 || sp.y > state.worldH - 70) sp.vy *= -1;
    }

    let hitter = null;
    for (const p of players) {
      const dist = Math.hypot(p.x - sp.x, p.y - sp.y);
      if (dist < pVisR + sp.radius * 0.98) {
        hitter = p;
        break;
      }
    }

    if (hitter) {
      const player = state.player;
      if (sp.type === 'pearl_bubble') {
        state.specials.splice(i, 1);
        triggerMiniGame(state, 'bubble_frenzy');
      } else if (sp.type === 'rainbow_star') {
        state.specials.splice(i, 1);
        triggerMiniGame(state, 'rainbow_rush');
      } else if (sp.type === 'vortex_portal') {
        state.specials.splice(i, 1);
        triggerMiniGame(state, 'vortex_feast');
      } else if (sp.type === 'comet_beacon') {
        state.specials.splice(i, 1);
        triggerMiniGame(state, 'comet_rush');
      } else if (sp.type === 'supernova_orb') {
        state.specials.splice(i, 1);
        triggerMiniGame(state, 'supernova_chain');
      } else if (sp.type === 'helper_orb') {
        state.specials.splice(i, 1);
        spawnHelperBuddy(state);
      } else if (sp.type === 'disco_ball') {
        state.specials.splice(i, 1);
        triggerDiscoParty(state);
      } else if (sp.type === 'mystery_box') {
        state.specials.splice(i, 1);
        triggerMysteryBoxSurprise(state, sp.x, sp.y);
      } else if (sp.type === 'mega_chomp_orb') {
        state.specials.splice(i, 1);
        triggerMegaChomp(state);
      } else if (sp.type === 'rainbow_popsicle' || sp.type === 'golden_seasoning' || sp.type === 'star_candy') {
        state.specials.splice(i, 1);
        applySpecialGrowth(state, 0.042, stage);
        state.score += sp.type === 'star_candy' ? 140 : 125;
        state.eatenCount++;
        state.combo++;
        state.comboTimer = 3.2;
        hitter.chompTimer = 0.24;
        hitter.joyTimer = 0.6;
        const encKind = sp.type === 'rainbow_popsicle'
          ? 'ice_cream_truck'
          : sp.type === 'golden_seasoning'
            ? 'sneezy_pepper'
            : 'meteor_pinata';
        const popEmoji = sp.type === 'rainbow_popsicle' ? '🍦' : sp.type === 'golden_seasoning' ? '✨' : '🍬';
        const popCol = sp.type === 'rainbow_popsicle' ? '#ff79c6' : sp.type === 'golden_seasoning' ? '#fde047' : '#38f8ff';
        spawnShockwave(state, sp.x, sp.y, 105, popCol, 4.5);
        emitParticles(state, sp.x, sp.y, 16, ['#fde047', '#ff79c6', '#38f8ff', '#7bf1a8', '#ffffff'], {
          kind: sp.type === 'star_candy' ? 'star' : 'sprinkle',
          minSpeed: 85,
          maxSpeed: 260,
          life: 0.72,
        });
        addPopup(state, sp.x, sp.y - 24, popEmoji, popCol, 1.35);
        state.tickEvents.push({ type: 'encounter_treat', encounterKind: encKind, combo: state.combo, realmId: stage.realmId });
      } else if (sp.type === 'parade_duck') {
        state.specials.splice(i, 1);
        applySpecialGrowth(state, 0.036, stage);
        state.score += 110;
        state.eatenCount++;
        state.combo++;
        state.comboTimer = 3.2;
        hitter.chompTimer = 0.24;
        hitter.joyTimer = 0.55;
        spawnShockwave(state, sp.x, sp.y, 95, '#fde047', 4.5);
        emitParticles(state, sp.x, sp.y, 14, ['#fde047', '#fb923c', '#ffffff', '#38f8ff'], {
          kind: 'star',
          minSpeed: 85,
          maxSpeed: 240,
          life: 0.7,
        });
        addPopup(state, sp.x, sp.y - 22, '🦆', '#fde047', 1.35);
        state.tickEvents.push({ type: 'duck_squeak', combo: state.combo, realmId: stage.realmId });
      } else if (sp.type === 'comet_ring') {
        state.specials.splice(i, 1);
        applySpecialGrowth(state, 0.036, stage);
        hitter.dashTimer = Math.max(hitter.dashTimer, 0.45);
        state.combo++;
        state.comboTimer = 3.2;
        state.score += 95 * (1 + Math.min(4, Math.floor(state.combo / 3)));
        if (state.activeEvent) state.activeEvent.collected++;
        spawnShockwave(state, sp.x, sp.y, 130, '#38f8ff', 5);
        emitParticles(state, sp.x, sp.y, 16, ['#38f8ff', '#ffe66d', '#ffffff'], { kind: 'star', minSpeed: 90, maxSpeed: 280 });
        state.tickEvents.push({ type: 'comet_whoosh', combo: state.combo, realmId: stage.realmId });
      } else if (sp.type === 'supernova_node') {
        state.specials.splice(i, 1);
        applySpecialGrowth(state, 0.04, stage);
        state.score += 150;
        if (state.activeEvent) state.activeEvent.collected++;
        triggerSupernovaBlast(state, sp.x, sp.y, 0);
      } else if (sp.type === 'bonus_pearl' || sp.type === 'pinata_star') {
        state.specials.splice(i, 1);
        applySpecialGrowth(state, 0.038, stage);
        state.score += sp.type === 'pinata_star' ? 95 : 75;
        state.eatenCount++;
        state.combo++;
        state.comboTimer = 3.2;
        hitter.chompTimer = 0.22;
        hitter.joyTimer = 0.45;
        if (state.activeEvent) state.activeEvent.collected++;
        spawnShockwave(state, sp.x, sp.y, 95, sp.type === 'pinata_star' ? '#ff52d9' : '#fde047', 4);
        emitParticles(state, sp.x, sp.y, 14, ['#fde047', '#ffffff', '#ff52d9', '#5ef2ff'], {
          kind: sp.type === 'pinata_star' ? 'confetti' : 'star',
          minSpeed: 80,
          maxSpeed: 240,
          life: 0.65,
        });
        addPopup(state, sp.x, sp.y - 20, sp.type === 'pinata_star' ? '★' : '✨', '#fde047', 1.25);
        state.tickEvents.push({ type: 'bubble_pop', combo: state.combo, realmId: stage.realmId });
      } else if (sp.type === 'frenzy_bubble') {
        state.specials.splice(i, 1);
        applySpecialGrowth(state, 0.026, stage);
        state.score += 45;
        state.eatenCount++;
        hitter.chompTimer = 0.2;
        if (state.activeEvent) state.activeEvent.collected++;
        emitParticles(state, sp.x, sp.y, 10, [`hsl(${sp.hue},95%,68%)`, '#ffffff', '#ffe66d'], {
          kind: 'bubble',
          minSpeed: 60,
          maxSpeed: 200,
          life: 0.55,
        });
        state.tickEvents.push({ type: 'bubble_pop', combo: state.activeEvent?.collected || 1, realmId: stage.realmId });
      } else if (sp.type === 'airborne_star') {
        // Bonus airborne star grabbed off a Wheels Mega-Jump Ramp!
        // Pure joyful score/combo/sparkles — ZERO stage-size boost so Boaz's longer pacing stays 100% intact!
        state.specials.splice(i, 1);
        state.score += 90;
        state.airborneStarsCollected = (state.airborneStarsCollected || 0) + 1;
        state.combo++;
        state.comboTimer = 3.2;
        hitter.chompTimer = 0.22;
        hitter.joyTimer = 0.6;
        spawnShockwave(state, sp.x, sp.y, 98, '#fde047', 4.5);
        emitParticles(state, sp.x, sp.y, 14, ['#fde047', '#ff595e', '#38f8ff', '#ff52d9', '#4ade80', '#ffffff'], {
          kind: 'star',
          minSpeed: 85,
          maxSpeed: 255,
          minR: 5,
          maxR: 10,
          life: 0.68,
        });
        addPopup(state, sp.x, sp.y - 26, '⭐', '#fde047', 1.35);
        state.tickEvents.push({
          type: 'airborne_star',
          combo: state.combo,
          playerNum: hitter.playerNum || 1,
          realmId: stage.realmId,
        });
      } else if (sp.type === 'treasure_snack') {
        // Joyful popped snack from a Treasure Chest or Surprise Egg!
        // Gives fun score, combo, happy eyes & sparkle crunch — ZERO stage-size boost so Boaz's longer pacing is preserved!
        state.specials.splice(i, 1);
        state.score += 85;
        state.combo++;
        state.comboTimer = 3.2;
        hitter.chompTimer = 0.24;
        hitter.joyTimer = 0.55;
        const snackColor = sp.snackKind === 'cupcake' ? '#ff79c6' : sp.snackKind === 'gem_candy' ? '#38f8ff' : '#fde047';
        const snackEmoji = sp.snackKind === 'cupcake' ? '🧁' : sp.snackKind === 'rainbow_berry' ? '🍓' : sp.snackKind === 'gem_candy' ? '💎' : '⭐';
        spawnShockwave(state, sp.x, sp.y, 88, snackColor, 4);
        emitParticles(state, sp.x, sp.y, 12, ['#fde047', '#ff79c6', '#38f8ff', '#7bf1a8', '#ffffff'], {
          kind: 'star',
          minSpeed: 70,
          maxSpeed: 220,
          life: 0.62,
        });
        addPopup(state, sp.x, sp.y - 20, snackEmoji, snackColor, 1.25);
        state.tickEvents.push({ type: 'treasure_snack', snackKind: sp.snackKind, combo: state.combo, playerNum: hitter.playerNum || 1, realmId: stage.realmId });
      } else if (sp.type === 'surprise_egg') {
        state.specials.splice(i, 1);
        popTreasureContainer(state, sp, hitter, stage);
      } else if ((sp.type === 'treasure_clam' || sp.type === 'treasure_chest') && sp.hitCooldown <= 0) {
        sp.hp--;
        sp.hitCooldown = 0.35;
        hitter.chompTimer = 0.22;
        state.camera.shake = Math.max(state.camera.shake, 7);
        emitParticles(state, sp.x, sp.y, 12, ['#ffd166', '#ffffff', '#ff70e0'], {
          kind: sp.type === 'treasure_chest' ? 'coin' : 'star',
          minSpeed: 80,
          maxSpeed: 220,
          life: 0.6,
        });
        state.tickEvents.push({ type: 'clam_boop', remaining: sp.hp, realmId: stage.realmId });
        if (sp.hp <= 0) {
          const isChest = sp.type === 'treasure_chest';
          state.specials.splice(i, 1);
          if (isChest) {
            popTreasureContainer(state, sp, hitter, stage);
          } else {
            state.camera.shake = 14;
            state.camera.flash = 0.35;
            state.camera.flashColor = '#ffd166';
            state.score += 200;
            spawnShockwave(state, sp.x, sp.y, 170, '#ffd166', 7);
            emitParticles(state, sp.x, sp.y, 20, ['#ffd166', '#fff7b0', '#ff9e00', '#38f8ff'], {
              kind: 'star',
              minSpeed: 90,
              maxSpeed: 340,
              minR: 5,
              maxR: 11,
              life: 0.95,
            });
            for (let k = 0; k < 10; k++) {
              const a = (k / 10) * Math.PI * 2;
              const c = spawnCreature(state, {
                forcePrey: true,
                x: clamp(sp.x + Math.cos(a) * 68, 60, state.worldW - 60),
                y: clamp(sp.y + Math.sin(a) * 68, 60, state.worldH - 60),
              });
              if (c) {
                c.vx = Math.cos(a) * 145;
                c.vy = Math.sin(a) * 145;
              }
            }
            state.tickEvents.push({ type: 'clam_burst', isChest: false, realmId: stage.realmId });
          }
        }
      }
    }
  }
}

function popTreasureContainer(state, sp, hitter, stage) {
  const isChest = sp.type === 'treasure_chest';
  const realmId = sp.realmId || stage.realmId || 'reef';
  state.treasureOpenedCount = (state.treasureOpenedCount || 0) + 1;
  state.camera.shake = 14;
  state.camera.flash = 0.36;
  state.camera.flashColor = isChest ? '#ffd166' : '#ff79c6';
  state.score += isChest ? 350 : 280;
  hitter.chompTimer = 0.28;
  hitter.joyTimer = 1.0;

  // Record a joyful lid-open / shell-crack visual burst so kids watch the chest or egg pop open!
  if (!Array.isArray(state.treasureBursts)) state.treasureBursts = [];
  state.treasureBursts.push({
    kind: sp.type,
    x: sp.x,
    y: sp.y,
    realmId,
    life: 1.35,
    maxLife: 1.35,
  });

  spawnShockwave(state, sp.x, sp.y, isChest ? 235 : 210, isChest ? '#ffd166' : '#ff79c6', 7);
  spawnShockwave(state, sp.x, sp.y, 145, '#38f8ff', 5);
  emitParticles(state, sp.x, sp.y, 32, ['#ffd166', '#fff7b0', '#ff79c6', '#38f8ff', '#7bf1a8'], {
    kind: isChest ? 'coin' : 'confetti',
    minSpeed: 100,
    maxSpeed: 340,
    minR: 5,
    maxR: 11,
    life: 0.95,
  });

  // Shower 9 colorful bouncy treasure snacks (ZERO stage-evolution shortcut — pure joyful bonus snacks!)
  const snackCount = isChest ? 10 : 8;
  for (let k = 0; k < snackCount; k++) {
    const a = (k / snackCount) * Math.PI * 2 + (state.rng() - 0.5) * 0.24;
    const dist = 58 + (k % 2) * 32;
    const snack = spawnSpecial(
      state,
      'treasure_snack',
      clamp(sp.x + Math.cos(a) * dist, 64, state.worldW - 64),
      clamp(sp.y + Math.sin(a) * dist, 88, state.worldH - 64)
    );
    snack.vx = Math.cos(a) * (175 + state.rng() * 95);
    snack.vy = Math.sin(a) * (165 + state.rng() * 85) - 35;
    snack.snackKind = TREASURE_SNACK_KINDS[k % TREASURE_SNACK_KINDS.length];
  }

  addPopup(state, sp.x, sp.y - 34, isChest ? '✨💎✨' : '🎉🥚✨', '#fde047', 1.45);
  state.tickEvents.push({
    type: 'treasure_pop',
    kind: sp.type,
    isChest,
    x: sp.x,
    y: sp.y,
    playerNum: hitter.playerNum || 1,
    realmId,
  });
  if (isChest) {
    state.tickEvents.push({ type: 'clam_burst', isChest: true, realmId });
  }
}

function stepHiddenTreasure(state, dt) {
  if (Array.isArray(state.treasureBursts) && state.treasureBursts.length > 0) {
    for (let i = state.treasureBursts.length - 1; i >= 0; i--) {
      state.treasureBursts[i].life -= dt;
      if (state.treasureBursts[i].life <= 0) state.treasureBursts.splice(i, 1);
    }
  }
  if (state.treasureUnlockPop) {
    state.treasureUnlockPop.timer -= dt;
    if (state.treasureUnlockPop.timer <= 0) {
      state.treasureUnlockPop = null;
    }
  }
  if (state.phase !== 'playing') return;

  const hasHidden = state.specials.some((sp) => sp.type === 'treasure_chest' || sp.type === 'surprise_egg');
  if (hasHidden) return;

  state.hiddenTreasureCooldown = (state.hiddenTreasureCooldown ?? 14) - dt;
  if (state.hiddenTreasureCooldown <= 0) {
    spawnHiddenTreasure(state);
    state.hiddenTreasureCooldown = 17 + state.rng() * 9;
  }
}

function checkEvolution(state) {
  const newStage = getStageForSize(state.player.size);
  if (newStage.index > state.stageIndex) {
    const prevStage = STAGES[state.stageIndex];
    const isRealmChange = newStage.realmIndex !== prevStage.realmIndex;

    state.prevStageIndex = state.stageIndex;
    state.prevRealmIndex = prevStage.realmIndex;
    state.stageIndex = newStage.index;
    state.stageTransition = 1.0;
    if (isRealmChange) {
      state.realmTransition = 1.0;
    }
    state.evolutionBannerTimer = isRealmChange ? 2.4 : 1.75;
    state.evolutionBannerFrom = prevStage.index;
    state.evolutionBannerStage = newStage.index;
    const cinemaDur = isRealmChange ? 1.2 : 1.0;
    state.evoCinema = {
      timer: cinemaDur,
      maxTimer: cinemaDur,
      fromStage: prevStage.index,
      toStage: newStage.index,
      fromRealm: prevStage.realmIndex,
      toRealm: newStage.realmIndex,
      isRealmChange,
      accent: newStage.accent,
      accentAlt: newStage.accentAlt,
    };
    state.slowMoTimer = isRealmChange ? 0.16 : 0.08;
    state.player.invulnTimer = isRealmChange ? 2.6 : 1.7;
    state.player.joyTimer = 1.1;
    state.player.gulpTimer = 0.36;
    state.player.hearts = state.player.maxHearts;
    const pRing = getPlayerVisualRadius(state) * 1.05;
    if (state.player2) {
      state.player2.invulnTimer = state.player.invulnTimer;
      state.player2.joyTimer = 1.1;
      state.player2.gulpTimer = 0.36;
      state.player2.size = state.player.size;
      state.player2.targetSize = state.player.targetSize;
      spawnShockwave(state, state.player2.x, state.player2.y, isRealmChange ? 380 : 250, '#ff52d9', isRealmChange ? 9 : 6);
      emitParticles(state, state.player2.x, state.player2.y, isRealmChange ? 16 : 10, [newStage.accent, '#ff52d9', '#ffffff', '#ffe66d'], {
        kind: 'star',
        ringRadius: pRing,
        minSpeed: 130,
        maxSpeed: 320,
        minR: 4.5,
        maxR: 10,
        life: 0.85,
      });
    }
    state.camera.zoomPulse = isRealmChange ? 0.28 : 0.16;
    state.camera.shake = isRealmChange ? 18 : 11;
    state.camera.flash = isRealmChange ? 0.68 : 0.4;
    state.camera.flashColor = newStage.accent;

    // Multi-ring prismatic shockwaves + celebratory confetti burst radiating outward from halo perimeter!
    spawnShockwave(state, state.player.x, state.player.y, isRealmChange ? 450 : 290, newStage.accent, isRealmChange ? 10 : 7);
    spawnShockwave(state, state.player.x, state.player.y, isRealmChange ? 290 : 185, '#ffe66d', 6);
    if (isRealmChange) {
      spawnShockwave(state, state.player.x, state.player.y, 180, '#ffffff', 4);
    }

    emitParticles(state, state.player.x, state.player.y, isRealmChange ? 22 : 14, [newStage.accent, newStage.accentAlt, '#ffffff', '#ffe66d'], {
      kind: 'star',
      ringRadius: pRing,
      minSpeed: 140,
      maxSpeed: isRealmChange ? 420 : 310,
      minR: 4.5,
      maxR: isRealmChange ? 12 : 9.5,
      life: isRealmChange ? 1.0 : 0.8,
    });
    emitParticles(state, state.player.x, state.player.y, isRealmChange ? 22 : 12, ['#ff595e', '#ffca3a', '#8ac926', '#38f8ff', '#ff52d9'], {
      kind: 'confetti',
      ringRadius: pRing,
      minSpeed: 130,
      maxSpeed: isRealmChange ? 400 : 290,
      minR: 4.5,
      maxR: 9.5,
      life: 0.95,
    });

    // Refresh ecosystem cleanly when crossing realms or advancing stages!
    state.entities = isRealmChange ? [] : state.entities.slice(0, 8);
    if (isRealmChange) {
      populateRealmGimmicks(state);
      populateRealmCritters(state);
    }
    const spawnCount = isRealmChange ? 26 : 18;
    for (let i = 0; i < spawnCount; i++) {
      spawnCreature(state, { edgeSpawn: !isRealmChange });
    }

    state.tickEvents.push({
      type: 'evolve',
      stageIndex: newStage.index,
      realmIndex: newStage.realmIndex,
      realmId: newStage.realmId,
      isRealmChange,
      icon: newStage.icon,
    });
  }

  const finalStage = STAGES[STAGES.length - 1];
  if (
    state.stageIndex === finalStage.index &&
    !state.victoryTriggered &&
    !state.endlessMode &&
    state.player.size >= finalStage.nextSize
  ) {
    triggerVictoryFinale(state);
  }
}

function stepVictoryFinale(state, dt) {
  const palette = ['#fde047', '#38f8ff', '#ff52d9', '#7bf1a8', '#ff9e3d', '#c084fc'];
  if (!state.finaleFireworks) state.finaleFireworks = [];
  for (let i = state.finaleFireworks.length - 1; i >= 0; i--) {
    state.finaleFireworks[i].life -= dt;
    if (state.finaleFireworks[i].life <= 0) {
      state.finaleFireworks.splice(i, 1);
    }
  }
  state.finaleFireworkTimer = (state.finaleFireworkTimer || 0) - dt;
  if (state.finaleFireworkTimer <= 0 && state.finaleFireworks.length < 8) {
    state.finaleFireworkTimer = 0.42 + state.rng() * 0.38;
    // Frame fireworks around the victory card so they frame the screen majestically!
    const pickEdge = state.rng() < 0.72;
    const xFrac = pickEdge
      ? (state.rng() < 0.5 ? 0.08 + state.rng() * 0.22 : 0.7 + state.rng() * 0.22)
      : 0.28 + state.rng() * 0.44;
    const yFrac = pickEdge ? 0.14 + state.rng() * 0.68 : 0.08 + state.rng() * 0.18;
    const col = palette[Math.floor(state.rng() * palette.length)];
    state.finaleFireworks.push({
      xFrac,
      yFrac,
      color: col,
      radius: 105 + state.rng() * 65,
      spokes: 12 + Math.floor(state.rng() * 6),
      spin: state.rng() * Math.PI,
      life: 1.45 + state.rng() * 0.45,
      maxLife: 1.75,
    });
    state.tickEvents.push({ type: 'firework_pop' });
  }
}

function stepAmbient(state, dt) {
  const stage = STAGES[state.stageIndex];
  for (const b of state.ambientBubbles) {
    b.wobble += dt * 2.2;
    if (stage.isSpace) {
      b.x -= b.speed * 0.35 * dt;
      if (b.x < 0) b.x = state.worldW;
    } else if (stage.ambientKind === 'snow' || stage.ambientKind === 'petals' || stage.ambientKind === 'leaves') {
      b.y += b.speed * (stage.ambientKind === 'leaves' ? 0.68 : 0.85) * dt;
      b.x += (Math.sin(b.wobble) * 28 + (stage.ambientKind === 'leaves' ? 16 : 0)) * dt;
      if (b.y > state.worldH + 14) {
        b.y = -14;
        b.x = state.rng() * state.worldW;
      }
      if (b.x > state.worldW + 14) b.x = -14;
      if (b.x < -14) b.x = state.worldW + 14;
    } else if (stage.ambientKind === 'dust' || stage.ambientKind === 'sparks' || stage.ambientKind === 'feathers') {
      b.x += (Math.cos(b.wobble) * 20 + (stage.ambientKind === 'feathers' ? 14 : 0)) * dt;
      b.y += (stage.ambientKind === 'feathers' ? b.speed * 0.25 : -b.speed * 0.32) * dt;
      if (b.y < -14) {
        b.y = state.worldH + 14;
        b.x = state.rng() * state.worldW;
      } else if (b.y > state.worldH + 14) {
        b.y = -14;
        b.x = state.rng() * state.worldW;
      }
      if (b.x > state.worldW + 14) b.x = -14;
    } else {
      b.y -= b.speed * dt;
      b.x += Math.sin(b.wobble) * 14 * dt;
      if (b.y < -10) {
        b.y = state.worldH + 10;
        b.x = state.rng() * state.worldW;
      }
    }
  }
}

function stepShockwaves(state, dt) {
  for (let i = state.shockwaves.length - 1; i >= 0; i--) {
    const sw = state.shockwaves[i];
    sw.life -= dt;
    if (sw.life <= 0) {
      state.shockwaves.splice(i, 1);
      continue;
    }
    const prog = 1 - sw.life / sw.maxLife;
    const eased = 1 - Math.pow(1 - prog, 3);
    sw.r = 12 + (sw.maxR - 12) * eased;
  }
}

function stepParticles(state, dt) {
  const particles = state.particles;
  const pool = state._particlePool || (state._particlePool = []);
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      const last = particles.length - 1;
      if (i !== last) particles[i] = particles[last];
      particles.pop();
      if (pool.length < MAX_PARTICLES + 32) pool.push(p);
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.alpha = Math.max(0, p.life / p.maxLife);
  }

  const popups = state.popups;
  for (let i = popups.length - 1; i >= 0; i--) {
    const pop = popups[i];
    pop.life -= dt;
    if (pop.life <= 0) {
      const last = popups.length - 1;
      if (i !== last) popups[i] = popups[last];
      popups.pop();
      continue;
    }
    pop.y += pop.vy * dt;
    pop.vy *= 0.94;
  }
}

function getRealmParticleTheme(stage) {
  switch (stage.trailFx) {
    case 'ice':
      return { moveKind: 'ice_shaving', chompKind: 'ice_shaving', dashKind: 'ice_shaving', colors: ['#ffffff', '#e0f2fe', '#7dd3fc', '#38bdf8'] };
    case 'livingroom':
      return { moveKind: 'dust', chompKind: 'confetti', dashKind: 'confetti', colors: ['#fef3c7', '#fbbf24', '#fb7185', '#38f8ff', '#a78bfa'] };
    case 'wheels':
      return { moveKind: 'exhaust', chompKind: 'exhaust', dashKind: 'exhaust', colors: ['#fde047', '#fb923c', '#ff595e', '#e2e8f0'] };
    case 'kitchen':
      return { moveKind: 'sprinkle', chompKind: 'sprinkle', dashKind: 'sprinkle', colors: ['#fde047', '#f472b6', '#38bdf8', '#4ade80', '#ffffff'] };
    case 'world':
      return { moveKind: 'wake', chompKind: 'star', dashKind: 'wake', colors: ['#ffffff', '#bae6fd', '#fde047', '#67e8f9'] };
    case 'sky':
      return { moveKind: 'dust', chompKind: 'star', dashKind: 'star', colors: ['#ffffff', '#fef08a', '#bae6fd', '#f9a8d4'] };
    case 'cosmos':
      return { moveKind: 'star', chompKind: 'star', dashKind: 'star', colors: ['#38f8ff', '#c084fc', '#fde047', '#f472b6'] };
    default:
      return { moveKind: 'bubble', chompKind: 'spark', dashKind: 'bubble', colors: ['#ffffff', stage.accent || '#5ef2ff', '#bae6fd'] };
  }
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}
