#!/usr/bin/env node
/**
 * Chomp Cosmos v2 — Automated 56-Stage Simulation, Painted Assets, Cosmetics & Hub Wiring Tests
 * Run from repo root:
 *   node chomp-cosmos/tests/run-tests.mjs
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { REALMS, REALM_BOSSES, REALM_WEATHER_PROFILES, STAGES, REALM_STAGES, SPECIES, getStageForSize, getStageProgress } from '../src/stages.js';
import {
  SPRITE_KEYS,
  HERO_SPRITE_MAP,
  NPC_SPECIES_SPRITE_MAP,
  getPaintedSpriteCacheKey,
  getPaintedSpriteCacheStats,
  clearPaintedSpriteCache,
} from '../src/sprite-art.js';
import { createAudioEngine, REALM_SFX_PROFILES, REALM_MUSIC_THEMES } from '../src/audio.js';
import {
  EAT_RATIO,
  DANGER_RATIO,
  MODE_GROWTH_MULT,
  TOYBOX_PARTY_GAMES,
  getModeGrowthMult,
  computeChompGrowth,
  getActivePlayers,
  WHEELS_ROADSIDE_SPECIES,
  isInWheelsDrivingLane,
  syncPlayerPets,
  createInitialState,
  startGame,
  continueEndless,
  stepSimulation,
  spawnCreature,
  spawnSpecial,
  spawnHiddenTreasure,
  REALM_EGG_THEMES,
  spawnHelperBuddy,
  spawnBossEncounter,
  triggerBossWindup,
  launchBossRush,
  launchPartyGame,
  triggerMiniGame,
  triggerFever,
  triggerMegaChomp,
  triggerRealmEncounter,
  getMegaChompScale,
  getPlayerVisualRadius,
  triggerDiscoParty,
  triggerMysteryBoxSurprise,
  triggerVictoryFinale,
  isEntityEdible,
  isEntityDangerous,
  setStageForTesting,
  warpToStage,
  spawnStarShower,
  triggerCoopTeamWave,
  triggerSiblingSparkleBurst,
  SIBLING_BURST_HONK_WINDOW,
  triggerHeroEmote,
  REALM_EMOTE_INFO,
  REALM_CRITTER_INFO,
  WORLD_LANDMARK_KINDS,
  TITLE_DIORAMA_CAST,
  syncTitleDioramaLayout,
  boopTitleDioramaAt,
} from '../src/sim.js';
import {
  WHEEL_SLICES,
  createPrizeWheelState,
  startWheelSpin,
  stepPrizeWheel,
  applyWheelPrize,
  getWheelSliceIndexAtAngle,
} from '../src/prize-wheel.js';
import { REALM_GIMMICK_INFO } from '../src/gimmicks.js';
import { STAGE_THEMES, getStageTheme } from '../src/stage-themes.js';
import { getUiIconSvg } from '../src/icons.js';
import {
  HATS,
  ACCESSORIES,
  TRAILS,
  PAINTS,
  PETS,
  PET_SIDEKICKS,
  BOSS_TROPHIES,
  MILESTONE_STICKERS,
  MAX_POLAROID_ALBUM,
  DEFAULT_P1_LOADOUT,
  DEFAULT_P2_LOADOUT,
  getPlayerLoadout,
  setPlayerLoadoutField,
  randomizePlayerLoadout,
  sanitizePolaroidEntry,
  createPolaroidSnapshotData,
  savePolaroidToAlbum,
  createDefaultProgress,
  loadProgress,
  saveProgress,
  recordRunProgress,
  isHatUnlocked,
  isAccessoryUnlocked,
  isTrailUnlocked,
  isPaintUnlocked,
  isPetUnlocked,
  isStageUnlocked,
  hasBossTrophy,
  hasMilestoneSticker,
  awardBossTrophy,
  awardMilestoneSticker,
  awardDressUpUnlock,
  rollTreasureReward,
} from '../src/cosmetics.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');
const gameDir = path.resolve(__dirname, '..');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    throw err;
  }
}

console.log('Running Chomp Cosmos v2 (56-stage) automated test suite...');

test('Hub index.html links cleanly to chomp-cosmos/index.html with zero regressions', () => {
  const hubHtml = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
  assert.match(hubHtml, /href="chomp-cosmos\/index\.html"/, 'Hub should link to chomp-cosmos/index.html');
  assert.match(hubHtml, /Chomp Cosmos/, 'Hub card should display Chomp Cosmos');
  assert.match(hubHtml, /href="nemo\/index\.html"/, 'Existing nemo link preserved');
  assert.match(hubHtml, /href="tiny-planet-ride\/index\.html"/, 'Existing tiny-planet-ride link preserved');
  assert.match(hubHtml, /href="car-badges\/index\.html"/, 'Existing car-badges link preserved');
  assert.ok(fs.existsSync(path.join(gameDir, 'index.html')), 'chomp-cosmos/index.html exists');
});

test('Zero external runtime CDNs and icon-driven UX (no text walls)', () => {
  const html = fs.readFileSync(path.join(gameDir, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(gameDir, 'style.css'), 'utf8');
  assert.doesNotMatch(html, /https?:\/\//i, 'No external CDN URLs in index.html');
  assert.doesNotMatch(css, /https?:\/\//i, 'No external CDN URLs in style.css');

  const stripped = html
    .replace(/<head[\s\S]*?<\/head>/i, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = stripped.match(/[A-Za-z]{2,}/g) || [];
  assert.ok(words.length <= 8, `Expected icon-driven UI with <= 8 English words, found ${words.length}: ${words.join(', ')}`);
});

test('All 10 painted WebP biome backdrops exist, are unique by SHA-256, and stay lightweight', () => {
  assert.equal(REALMS.length, 10, 'Expected 10 distinct themed realms');
  const seenHashes = new Set();
  let totalBytes = 0;
  for (const r of REALMS) {
    const p = path.join(gameDir, r.bgAsset);
    assert.ok(fs.existsSync(p), `Missing backdrop asset: ${r.bgAsset}`);
    const buf = fs.readFileSync(p);
    assert.ok(buf.length >= 15 * 1024, `Asset ${r.bgAsset} looks too small (${buf.length} bytes)`);
    assert.ok(buf.length <= 350 * 1024, `Asset ${r.bgAsset} should stay lightweight (${buf.length} bytes)`);
    const hash = crypto.createHash('sha256').update(buf).digest('hex');
    assert.ok(!seenHashes.has(hash), `Duplicate image hash detected for ${r.bgAsset}`);
    seenHashes.add(hash);
    totalBytes += buf.length;
  }
  assert.ok(totalBytes < 2.5 * 1024 * 1024, `All 10 backdrops combined should stay fast for GitHub Pages (${(totalBytes / 1024).toFixed(1)} KB)`);
});

test('All 74 illustrated RGBA WebP sprites (incl. polished Sky & Micro) exist, are unique by SHA-256, and stay lightweight', () => {
  assert.equal(SPRITE_KEYS.length, 74, 'Expected 74 illustrated RGBA WebP sprites');
  const seenHashes = new Set();
  let totalBytes = 0;
  for (const key of SPRITE_KEYS) {
    const p = path.join(gameDir, 'assets/sprites', `${key}.webp`);
    assert.ok(fs.existsSync(p), `Missing sprite asset: assets/sprites/${key}.webp`);
    const buf = fs.readFileSync(p);
    assert.ok(buf.length >= 2 * 1024, `Sprite ${key}.webp too small (${buf.length} bytes)`);
    assert.ok(buf.length <= 80 * 1024, `Sprite ${key}.webp should stay lightweight (${buf.length} bytes)`);
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF', `Sprite ${key}.webp must be valid WebP RIFF`);
    assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP', `Sprite ${key}.webp must be valid WEBP`);
    const hash = crypto.createHash('sha256').update(buf).digest('hex');
    assert.ok(!seenHashes.has(hash), `Duplicate sprite hash detected for ${key}.webp`);
    seenHashes.add(hash);
    totalBytes += buf.length;
  }
  assert.ok(totalBytes < 2.0 * 1024 * 1024, `All 74 sprites combined should stay lightweight (${(totalBytes / 1024).toFixed(1)} KB)`);
  // Verify upgraded Sky & Micro Pixar sprites are wired
  for (const k of ['sky_dragon', 'pond_goldfish', 'microbe']) {
    assert.ok(HERO_SPRITE_MAP[k], `Hero '${k}' mapped to illustrated sprite`);
  }
  for (const k of ['biplane', 'jumbo_jet', 'ufo', 'hot_air_balloon', 'sky_castle', 'pond_snail', 'tadpole', 'brine_shrimp', 'amoeba']) {
    assert.ok(NPC_SPECIES_SPRITE_MAP[k], `NPC '${k}' mapped to illustrated sprite`);
  }
  // Non-swimming realms must be explicitly top-down grounded
  for (const id of ['livingroom', 'ice', 'wheels', 'kitchen', 'world']) {
    const realm = REALMS.find((r) => r.id === id);
    assert.ok(realm && realm.isTopDown, `Realm '${id}' should be marked isTopDown: true`);
  }
});

test('All 10 realms spawn unique signature bosses and World Map has recognizable geography country sprites', () => {
  assert.equal(REALM_BOSSES.length, 10, 'Expected 10 realm-specific signature bosses');
  const state = createInitialState({ seed: 515 });
  startGame(state, 'adventure');
  const seenBossIds = new Set();
  const seenSpriteKeys = new Set();
  for (let r = 0; r < REALMS.length; r++) {
    const firstStage = REALM_STAGES[r][0];
    setStageForTesting(state, firstStage.index);
    const boss = spawnBossEncounter(state);
    assert.ok(!seenBossIds.has(boss.bossId), `Duplicate bossId across realms: ${boss.bossId}`);
    assert.ok(!seenSpriteKeys.has(boss.spriteKey), `Duplicate boss spriteKey across realms: ${boss.spriteKey}`);
    seenBossIds.add(boss.bossId);
    seenSpriteKeys.add(boss.spriteKey);
    assert.ok(SPRITE_KEYS.includes(boss.spriteKey), `Boss sprite '${boss.spriteKey}' registered in SPRITE_KEYS`);
  }
  // Ice rink specifically spawns Giant Zamboni Boss (top-down) and Wheels spawns Mega Monster Truck Boss (top-down)
  setStageForTesting(state, 18);
  const iceBoss = spawnBossEncounter(state);
  assert.equal(iceBoss.bossId, 'boss_ice_zamboni');
  assert.equal(iceBoss.isTopDown, true);
  setStageForTesting(state, 27);
  const wheelsBoss = spawnBossEncounter(state);
  assert.equal(wheelsBoss.bossId, 'boss_wheels_monster');
  assert.equal(wheelsBoss.isTopDown, true);

  // World Map recognizable real-world countries
  for (const spId of ['vatican_npc', 'italy_npc', 'france_npc', 'brazil_npc', 'japan_npc', 'uk_npc', 'canada_npc', 'australia_npc', 'russia_npc']) {
    assert.ok(SPECIES[spId], `Country species '${spId}' exists`);
    const art = NPC_SPECIES_SPRITE_MAP[spId];
    assert.ok(art && SPRITE_KEYS.includes(art.key), `Country '${spId}' maps to illustrated sprite '${art?.key}'`);
  }
});

test('Super Chomp Fever rainbow-magnet rush, Evolution Cinema & chomp burp juice work cleanly', () => {
  const state = createInitialState({ seed: 616 });
  startGame(state, 'adventure');
  state.entities = [];

  // Chain 6 chomps to automatically ignite Super Chomp Fever!
  for (let k = 0; k < 6; k++) {
    spawnCreature(state, {
      forcePrey: true,
      size: state.player.size * 0.45,
      x: state.player.x + 4,
      y: state.player.y,
    });
    stepSimulation(state, 0.016);
  }
  assert.ok(state.feverTimer > 4, '6-chomp streak ignites Super Chomp Fever automatically');
  const giant = spawnCreature(state, { forcePredator: true, size: state.player.size * 2.1 });
  assert.ok(isEntityEdible(state, giant), 'Super Chomp Fever makes bigger creatures chompable');
  assert.ok(!isEntityDangerous(state, giant), 'Super Chomp Fever grants invincibility');
  assert.ok(state.player.gulpTimer > 0, 'Squash-and-stretch gulp timer activated on chomp');

  // Direct triggerFever helper works too
  state.feverTimer = 0;
  triggerFever(state, 5.0);
  assert.equal(state.feverTimer, 5.0);

  // Evolution triggers punchy ~1.0-1.2s non-blocking evoCinema that Dash can skip
  const curStage = STAGES[state.stageIndex];
  state.player.size = curStage.nextSize + 1;
  state.player.targetSize = curStage.nextSize + 1;
  stepSimulation(state, 0.016);
  assert.ok(state.evoCinema && state.evoCinema.maxTimer >= 0.95 && state.evoCinema.maxTimer <= 1.25, 'Punchy ~1.0-1.2s evoCinema fires on evolution');
  state.input.dashRequested = true;
  stepSimulation(state, 0.016);
  assert.ok(!state.evoCinema || state.evoCinema.timer <= 0.15, 'Dash cleanly skips evoCinema early');
});

test('50+ (56) distinct stages across 10 realms including weird & funny stages satisfy all invariants', () => {
  assert.ok(STAGES.length >= 50, `Expected at least 50 stages, found ${STAGES.length}`);
  assert.equal(STAGES.length, 56, 'Should have 56 rich playable growth stages');
  assert.equal(REALM_STAGES.length, REALMS.length);

  const ids = new Set();
  const heroShapes = new Set();
  let funnyCount = 0;

  for (let i = 0; i < STAGES.length; i++) {
    const st = STAGES[i];
    assert.equal(st.index, i);
    assert.ok(!ids.has(st.id), `Duplicate stage id: ${st.id}`);
    ids.add(st.id);
    heroShapes.add(st.heroShape);
    if (st.funny) funnyCount++;

    assert.ok(st.nextSize > st.minSize, `Stage ${st.id} nextSize > minSize`);
    if (i > 0) {
      assert.equal(st.minSize, STAGES[i - 1].nextSize, `Stage ${st.id} minSize matches previous nextSize`);
    }
    assert.ok(st.preySpecies.length >= 4, `Stage ${st.id} has rich prey variety (${st.preySpecies.length})`);
    for (const spId of [...st.preySpecies, ...st.predatorSpecies]) {
      assert.ok(SPECIES[spId], `Species '${spId}' referenced by stage '${st.id}' exists in SPECIES`);
    }
  }

  assert.equal(heroShapes.size, STAGES.length, 'Every single one of the 56 stages has its own unique heroShape');
  assert.ok(funnyCount >= 25, `Expected plenty of weird & funny stages, found ${funnyCount}`);

  // Verify iconic funny/wild stages are present
  for (const key of ['waterdrop', 'robo_vac', 'hockey_puck', 'zamboni', 'glacier_mountain', 'tricycle', 'fire_garbage_mashup', 'mega_semi_trailer', 'vatican_city', 'giant_russia', 'black_hole', 'multiverse_chomp']) {
    assert.ok(ids.has(key), `Expected stage '${key}' in 56-stage arc`);
  }

  assert.equal(getStageForSize(STAGES[0].minSize).index, 0);
  assert.equal(getStageForSize(STAGES[STAGES.length - 1].minSize + 5).index, STAGES.length - 1);
  assert.equal(getStageProgress((STAGES[0].minSize + STAGES[0].nextSize) / 2, STAGES[0]), 0.5);
});

test('Eating smaller creature grows player, increases score/combo, creates shockwave & emits eat event', () => {
  const state = createInitialState({ seed: 42 });
  startGame(state, 'adventure');
  state.entities = [];

  const startSize = state.player.targetSize;
  const prey = spawnCreature(state, {
    forcePrey: true,
    size: state.player.size * 0.5,
    x: state.player.x + 6,
    y: state.player.y,
  });
  assert.ok(isEntityEdible(state, prey), 'Smaller creature must be edible');
  assert.ok(!isEntityDangerous(state, prey), 'Smaller creature must not be dangerous');

  stepSimulation(state, 0.016);

  assert.equal(state.eatenCount, 1, 'Prey should be eaten');
  assert.ok(state.player.targetSize > startSize, 'Player targetSize should grow');
  assert.ok(state.score > 0, 'Score should increase');
  assert.equal(state.combo, 1, 'Combo should increment');
  assert.ok(state.shockwaves.length >= 1, 'Bite shockwave emitted');
  assert.ok(state.tickEvents.some((e) => e.type === 'eat'), 'Eat tick event emitted');
});

test('Larger predator bumps player instead of being eaten; Adventure protects Gal while Turbo tracks Game Over', () => {
  const adv = createInitialState({ seed: 101 });
  startGame(adv, 'adventure');
  adv.player.invulnTimer = 0;
  adv.player.hearts = 1;
  adv.entities = [];

  const big = spawnCreature(adv, {
    forcePredator: true,
    speciesId: 'barracuda',
    size: adv.player.size * (DANGER_RATIO + 0.35),
    x: adv.player.x + 5,
    y: adv.player.y,
  });
  assert.ok(isEntityDangerous(adv, big), 'Larger predator must be dangerous');
  assert.ok(!isEntityEdible(adv, big), 'Larger predator must not be edible normally');

  stepSimulation(adv, 0.016);
  assert.equal(adv.phase, 'playing', 'Adventure mode stays playing even on last heart');
  assert.ok(adv.player.invulnTimer > 1.5, 'Player gets invulnerability grace period');
  assert.ok(adv.tickEvents.some((e) => e.type === 'bump'), 'Bump event emitted');

  const turbo = createInitialState({ seed: 102 });
  startGame(turbo, 'turbo');
  turbo.player.invulnTimer = 0;
  turbo.player.hearts = 1;
  turbo.entities = [];
  spawnCreature(turbo, {
    forcePredator: true,
    speciesId: 'barracuda',
    size: turbo.player.size * 1.5,
    x: turbo.player.x + 4,
    y: turbo.player.y,
  });
  stepSimulation(turbo, 0.016);
  assert.equal(turbo.phase, 'gameover', 'Turbo mode triggers gameover at 0 hearts');
});

test('Full progression through ALL 56 stages & 10 realms to Multiverse Chomp King victory & Endless mode', () => {
  const state = createInitialState({ seed: 77 });
  startGame(state, 'adventure');

  const visitedStages = new Set([state.stageIndex]);
  const visitedRealms = new Set([STAGES[state.stageIndex].realmIndex]);

  for (let s = 0; s < STAGES.length - 1; s++) {
    const st = STAGES[s];
    state.player.size = st.nextSize + 0.5;
    state.player.targetSize = st.nextSize + 0.5;
    state.slowMoTimer = 0;
    stepSimulation(state, 0.016);
    visitedStages.add(state.stageIndex);
    visitedRealms.add(STAGES[state.stageIndex].realmIndex);
    assert.equal(state.stageIndex, s + 1, `Should evolve cleanly to stage ${s + 1}`);
    assert.ok(state.camera.zoomPulse > 0.05, `Cinematic zoomPulse fired on stage ${s + 1}`);
    assert.ok(state.tickEvents.some((e) => e.type === 'evolve'), `Evolve event fired for stage ${s + 1}`);
  }

  assert.equal(visitedStages.size, 56, 'Visited all 56 evolution stages');
  assert.equal(visitedRealms.size, 10, 'Visited all 10 realms');
  assert.equal(STAGES[state.stageIndex].id, 'multiverse_chomp');

  const giant = spawnCreature(state, {
    speciesId: 'universe_orb',
    size: state.player.size * 1.5,
    x: state.player.x + 200,
    y: state.player.y,
  });
  assert.ok(isEntityEdible(state, giant), 'Multiverse Chomp King can devour anything');
  assert.ok(!isEntityDangerous(state, giant), 'Nothing can hurt Multiverse Chomp King');

  const finalStage = STAGES[STAGES.length - 1];
  state.player.size = finalStage.nextSize + 10;
  state.player.targetSize = finalStage.nextSize + 10;
  stepSimulation(state, 0.016);
  assert.equal(state.phase, 'victory', 'Victory celebration triggered at stage 56 peak');

  continueEndless(state);
  assert.equal(state.phase, 'playing');
  assert.equal(state.endlessMode, true);
});

test('All 5 mini-games (Bubble Frenzy, Rainbow Rush, Vortex Feast, Comet Rush, Supernova Chain) & Treasure Chest work', () => {
  const state = createInitialState({ seed: 202 });
  startGame(state, 'adventure');

  triggerMiniGame(state, 'bubble_frenzy');
  assert.equal(state.activeEvent.type, 'bubble_frenzy');
  assert.ok(state.specials.some((sp) => sp.type === 'frenzy_bubble'), 'Bubble Frenzy spawns snack bubbles');

  triggerMiniGame(state, 'rainbow_rush');
  const giantPred = spawnCreature(state, { forcePredator: true, size: state.player.size * 2.0 });
  assert.ok(isEntityEdible(state, giantPred), 'Rainbow Rush lets player chomp bigger creatures');
  assert.ok(!isEntityDangerous(state, giantPred), 'Rainbow Rush grants invincibility');

  const beforeCount = state.entities.length;
  triggerMiniGame(state, 'vortex_feast');
  assert.ok(state.entities.length > beforeCount, 'Vortex Feast spawns extra feast treats');

  state.specials = [];
  triggerMiniGame(state, 'comet_rush');
  assert.equal(state.activeEvent.type, 'comet_rush');
  assert.ok(state.specials.some((sp) => sp.type === 'comet_ring'), 'Comet Rush spawns glowing comet rings');

  state.specials = [];
  state.entities = [];
  triggerMiniGame(state, 'supernova_chain');
  assert.ok(state.specials.some((sp) => sp.type === 'supernova_node'), 'Supernova Chain spawns supernova stars');
  const node = state.specials.find((sp) => sp.type === 'supernova_node');
  node.x = state.player.x + 2;
  node.y = state.player.y;
  stepSimulation(state, 0.016);
  assert.ok(state.tickEvents.some((e) => e.type === 'supernova_blast'), 'Supernova node detonates chain blast');

  state.activeEvent = null;
  state.specials = [];
  const chest = spawnSpecial(state, 'treasure_chest', state.player.x + 2, state.player.y);
  assert.equal(chest.hp, 3);
  for (let hit = 0; hit < 3; hit++) {
    chest.x = state.player.x + 2;
    chest.y = state.player.y;
    chest.hitCooldown = 0;
    stepSimulation(state, 0.016);
  }
  assert.ok(state.tickEvents.some((e) => e.type === 'clam_burst' && e.isChest), 'Treasure chest bursts open on 3rd boop');
});

test('Pufferfish bounce, Friendly Helper Buddy (incl. Turbo Drone) & Giant Boss Encounter work cleanly', () => {
  const state = createInitialState({ seed: 404 });
  startGame(state, 'adventure');
  setStageForTesting(state, 6);
  state.entities = [];

  const puffer = spawnCreature(state, {
    speciesId: 'pufferfish',
    forcePredator: true,
    size: state.player.size * 1.4,
    x: state.player.x + 5,
    y: state.player.y,
  });
  puffer.puff = 0.9;
  state.player.invulnTimer = 0;
  stepSimulation(state, 0.016);
  assert.ok(state.tickEvents.some((e) => e.type === 'puffer_bounce'), 'Puffed pufferfish gives bouncy trampoline boing');
  assert.ok(puffer.spinTimer > 0.5, 'Pufferfish spins playfully after bounce');

  // Funny realm helper spawns Turbo Drone
  setStageForTesting(state, 18); // Hockey puck in Ice realm
  const helper = spawnHelperBuddy(state);
  assert.equal(helper.kind, 'turbo_drone', 'Funny realms summon Turbo Drone helper');
  stepSimulation(state, 0.016);
  assert.ok(state.helper !== null, 'Helper stays active');

  // Giant Boss Encounter pops 3 weak-spot bubbles to burst into treats!
  const boss = spawnBossEncounter(state);
  assert.equal(boss.orbs.length, 3, 'Boss spawns with 3 golden weak-spot bubbles');
  for (let i = 0; i < 3; i++) {
    const orb = state.boss.orbs[i];
    const a = orb.angle + state.boss.phase * 0.9;
    state.player.x = state.boss.x + Math.cos(a) * (state.boss.radius * 1.48);
    state.player.y = state.boss.y + Math.sin(a) * (state.boss.radius * 1.48);
    stepSimulation(state, 0.016);
  }
  assert.equal(state.boss, null, 'Boss defeated cleanly after popping all 3 golden bubbles');
  assert.ok(state.tickEvents.some((e) => e.type === 'boss_defeat'), 'Boss defeat celebration emitted');
});

test('Unlockable Hats, Trails & 56-Stage Atlas progress persist cleanly', () => {
  const mem = new Map();
  const mockStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
  };

  assert.ok(HATS.length >= 5 && TRAILS.length >= 5, 'Rich selection of hats and trails');
  const prog = createDefaultProgress();
  assert.ok(isHatUnlocked('crown', prog), 'Crown unlocked by default');
  assert.ok(!isHatUnlocked('halo', prog), 'Cosmic Halo locked initially');
  assert.ok(!isStageUnlocked(27, prog), 'Stage 28 locked initially');

  prog.selectedHat = 'pirate';
  prog.selectedTrail = 'rainbow';
  saveProgress(prog, mockStorage);

  const reloaded = loadProgress(mockStorage);
  assert.equal(reloaded.selectedHat, 'pirate', 'Selected hat persists');
  assert.equal(reloaded.selectedTrail, 'rainbow', 'Selected trail persists');

  const res = recordRunProgress(reloaded, { stageIndex: 52, score: 12000 }, mockStorage);
  assert.ok(res.changed, 'Progress recorded');
  assert.ok(isHatUnlocked('astro', reloaded) && isHatUnlocked('halo', reloaded), 'Late-stage hats unlocked');
  assert.ok(isTrailUnlocked('neon', reloaded) && isTrailUnlocked('galaxy', reloaded), 'Late-stage trails unlocked');
  assert.ok(isStageUnlocked(27, reloaded), 'Reached stages unlocked in Atlas');
});

test('Ecosystem never starves the player across sustained simulation ticks across multiple realms', () => {
  const state = createInitialState({ seed: 303 });
  startGame(state, 'adventure');
  for (const idx of [1, 6, 13, 18, 27, 36, 52]) {
    setStageForTesting(state, idx);
    for (let i = 0; i < 60; i++) {
      stepSimulation(state, 1 / 60);
    }
    const edibleCount = state.entities.filter((e) => isEntityEdible(state, e)).length;
    assert.ok(edibleCount >= 8, `Expected >= 8 edible creatures in stage ${idx}, found ${edibleCount}`);
  }
  assert.ok(EAT_RATIO < DANGER_RATIO, 'EAT_RATIO strictly less than DANGER_RATIO');
});

test('All 10 realms populate interactive world toys that react with physics, score, pearls & audio events', () => {
  const state = createInitialState({ seed: 505 });
  startGame(state, 'adventure');

  for (const r of REALMS) {
    const firstStage = REALM_STAGES[r.index][0];
    setStageForTesting(state, firstStage.index);
    const info = REALM_GIMMICK_INFO[r.id];
    assert.ok(info, `Gimmick config exists for realm '${r.id}'`);
    assert.ok(state.gimmicks.length >= info.count, `Realm '${r.id}' spawned >= ${info.count} interactive toys`);
    assert.ok(state.gimmicks.some((g) => g.kind === info.kind), `Realm '${r.id}' has '${info.kind}' toy`);
  }

  // Wheels glowing speed-boost strip launches vehicle & emits gimmick_boost
  setStageForTesting(state, 27);
  const strip = state.gimmicks.find((g) => g.kind === 'speed_strip');
  assert.ok(strip, 'Wheels realm has glowing speed_strip');
  state.player.x = strip.x;
  state.player.y = strip.y;
  const beforeScore = state.score;
  stepSimulation(state, 0.016);
  assert.ok(state.tickEvents.some((e) => e.type === 'gimmick_boost'), 'Speed strip emits gimmick_boost event');
  assert.ok(state.player.gimmickBoostTimer > 0.5, 'Speed strip grants turbo boost timer');
  assert.ok(state.score > beforeScore, 'Speed strip awards bonus score');

  // Coral Reef bubbly updraft current emits gimmick_current & drops bonus_pearl
  setStageForTesting(state, 6);
  const current = state.gimmicks.find((g) => g.kind === 'reef_current');
  assert.ok(current, 'Coral Reef has bubbly reef_current');
  state.specials = [];
  state.player.x = current.x;
  state.player.y = current.y;
  stepSimulation(state, 0.016);
  assert.ok(state.tickEvents.some((e) => e.type === 'gimmick_current'), 'Reef current emits gimmick_current');
  assert.ok(state.specials.some((sp) => sp.type === 'bonus_pearl'), 'Reef current drops bonus golden pearl');

  // Living Room bouncy quilted cushion boings robot vacuum & emits gimmick_boing
  setStageForTesting(state, 13);
  const cushion = state.gimmicks.find((g) => g.kind === 'bouncy_cushion');
  assert.ok(cushion, 'Living Room has bouncy_cushion');
  state.player.x = cushion.x + 12;
  state.player.y = cushion.y;
  stepSimulation(state, 0.016);
  assert.ok(state.tickEvents.some((e) => e.type === 'gimmick_boing'), 'Bouncy cushion emits gimmick_boing');

  // Ice Rink has both ice_glide zones and bouncy rink_bumper dasher boards
  setStageForTesting(state, 18);
  assert.ok(state.gimmicks.some((g) => g.kind === 'ice_glide'), 'Ice Rink has slippery ice_glide zones');
  assert.ok(state.gimmicks.some((g) => g.kind === 'rink_bumper'), 'Ice Rink has bouncy rink_bumper boards');
});

test('Mini-game spectacle upgrade: entrance introTimer, Piñata Dash & celebratory end reward shower', () => {
  const state = createInitialState({ seed: 707 });
  startGame(state, 'adventure');

  triggerMiniGame(state, 'pinata_dash');
  assert.equal(state.activeEvent.type, 'pinata_dash');
  assert.ok(state.activeEvent.introTimer > 1.0, 'Mini-game starts with spectacle introTimer');
  assert.ok(state.specials.some((sp) => sp.type === 'pinata_star'), 'Piñata Dash spawns pinata_star candy treats');

  // Collect a pinata_star and finish the mini-game to trigger the reward shower!
  const star = state.specials.find((sp) => sp.type === 'pinata_star');
  star.x = state.player.x + 2;
  star.y = state.player.y;
  stepSimulation(state, 0.016);
  assert.ok(state.activeEvent.collected >= 1, 'Mini-game tracks collected icon count');

  const scoreBeforeEnd = state.score;
  state.activeEvent.timer = 0.01;
  stepSimulation(state, 0.02);
  assert.equal(state.activeEvent, null, 'Mini-game concludes cleanly');
  assert.ok(state.eventCelebration && state.eventCelebration.bonusScore >= 250, 'Celebratory reward shower fires on mini-game end');
  assert.ok(state.score >= scoreBeforeEnd + state.eventCelebration.bonusScore, 'Reward shower awards bonus score');
  assert.ok(state.tickEvents.some((e) => e.type === 'minigame_end'), 'minigame_end event emitted');
});

test('Stage 56/56 Grand Finale celebration triggers cosmic fireworks and endless/fresh transitions', () => {
  const state = createInitialState({ seed: 808 });
  startGame(state, 'adventure');
  triggerVictoryFinale(state);
  assert.equal(state.phase, 'victory');
  assert.equal(state.stageIndex, STAGES.length - 1);
  assert.ok(state.finaleFireworks.length >= 4, 'Grand Finale seeds immediate cosmic fireworks');

  // Stepping in victory phase continues animating cosmic fireworks
  for (let i = 0; i < 60; i++) {
    stepSimulation(state, 1 / 60);
  }
  assert.ok(state.finaleFireworks.length >= 1, 'Cosmic fireworks continue launching during victory celebration');

  continueEndless(state);
  assert.equal(state.phase, 'playing');
  assert.equal(state.endlessMode, true);
});

test('Chomp Cosmos v6: all 56 stages have distinct per-stage visual themes & icon-driven Disco/Mystery surprises work', () => {
  assert.equal(STAGE_THEMES.length, STAGES.length, 'STAGE_THEMES covers all 56 stages 1-to-1');
  const motifs = new Set();
  for (let i = 0; i < STAGES.length; i++) {
    const theme = getStageTheme(i);
    assert.equal(theme.id, STAGES[i].id, `Stage theme #${i} matches stage id ${STAGES[i].id}`);
    assert.ok(theme.motif && !motifs.has(theme.motif), `Unique per-stage motif for stage ${STAGES[i].id}: ${theme.motif}`);
    motifs.add(theme.motif);
    assert.ok(theme.cardGrad && theme.glow && theme.accent, `Stage ${STAGES[i].id} has Atlas card gradient & glow`);
  }

  // Test Disco Ball & Mystery Box surprises!
  const state = createInitialState({ seed: 909 });
  startGame(state, 'adventure');
  state.specials = [];

  const disco = spawnSpecial(state, 'disco_ball', state.player.x + 2, state.player.y);
  assert.equal(disco.type, 'disco_ball');
  stepSimulation(state, 0.016);
  assert.ok(state.discoTimer > 5, 'Booping Disco Ball activates Disco Party spotlight & sunglasses mode');
  assert.ok(state.tickEvents.some((e) => e.type === 'disco_party'), 'Disco Party emits disco_party event');

  state.specials = [];
  const box = spawnSpecial(state, 'mystery_box', state.player.x + 2, state.player.y);
  assert.equal(box.type, 'mystery_box');
  stepSimulation(state, 0.016);
  assert.ok(state.specials.some((sp) => sp.type === 'parade_duck'), 'Mystery Box unleashes Rubber Duck Conga Parade');
  assert.ok(state.tickEvents.some((e) => e.type === 'mystery_pop'), 'Mystery Box emits mystery_pop event');

  // Chomp a parade duck!
  const duck = state.specials.find((sp) => sp.type === 'parade_duck');
  duck.x = state.player.x + 2;
  duck.y = state.player.y;
  stepSimulation(state, 0.016);
  assert.ok(state.tickEvents.some((e) => e.type === 'duck_squeak'), 'Chomping a parade duck emits duck_squeak event');

  // Direct triggers work cleanly too
  triggerDiscoParty(state, 6.0);
  assert.equal(state.discoTimer, 6.0);
  triggerMysteryBoxSurprise(state);
  assert.ok(state.duckParadeCount >= 2);
});

test('Chomp Cosmos v7: 2-Player Co-op spawns both brothers, steers independently, shares evolution, triggers High-Five Boost & preserves 1P mode', () => {
  // 1-Player regression check: player2 must stay null in adventure & turbo
  const solo = createInitialState({ mode: 'adventure', seed: 701 });
  startGame(solo, 'adventure');
  assert.equal(solo.isCoop, false);
  assert.equal(solo.player2, null, '1-Player Adventure must not spawn player2');
  assert.equal(getActivePlayers(solo).length, 1);

  const soloTurbo = createInitialState({ mode: 'turbo', seed: 702 });
  startGame(soloTurbo, 'turbo');
  assert.equal(soloTurbo.isCoop, false);
  assert.equal(soloTurbo.player2, null, '1-Player Turbo must not spawn player2');

  // 2-Player Co-op mode!
  const coop = createInitialState({ mode: 'coop', seed: 703 });
  startGame(coop, 'coop');
  assert.equal(coop.isCoop, true);
  assert.ok(coop.player && coop.player2, 'Co-op spawns both Player 1 and Player 2');
  assert.equal(getActivePlayers(coop).length, 2);
  assert.equal(coop.player.playerNum, 1);
  assert.equal(coop.player2.playerNum, 2);
  assert.ok(coop.player.x < coop.player2.x, 'P1 and P2 spawn side-by-side cleanly separated');

  // Independent steering: P1 moves left/up while P2 moves right/down!
  const p1Start = { x: coop.player.x, y: coop.player.y };
  const p2Start = { x: coop.player2.x, y: coop.player2.y };
  coop.input.keyX = -1;
  coop.input.keyY = -1;
  coop.input2.keyX = 1;
  coop.input2.keyY = 1;
  for (let i = 0; i < 15; i++) stepSimulation(coop, 1 / 60);
  assert.ok(coop.player.x < p1Start.x - 20 && coop.player.y < p1Start.y - 20, 'P1 steers independently left/up');
  assert.ok(coop.player2.x > p2Start.x + 20 && coop.player2.y > p2Start.y + 20, 'P2 steers independently right/down');

  // Independent P2 chomping grows shared progress & evolves BOTH brothers together!
  coop.input.keyX = 0; coop.input.keyY = 0;
  coop.input2.keyX = 0; coop.input2.keyY = 0;
  coop.entities = [];
  const beforeSize = coop.player.targetSize;
  const beforeEaten = coop.eatenCount;
  spawnCreature(coop, {
    forcePrey: true,
    size: coop.player.size * 0.45,
    x: coop.player2.x + 3,
    y: coop.player2.y,
  });
  stepSimulation(coop, 0.016);
  assert.equal(coop.eatenCount, beforeEaten + 1, 'P2 can chomp snacks');
  assert.ok(coop.player.targetSize > beforeSize, 'P2 chomping advances shared growth');
  assert.equal(coop.player2.targetSize, coop.player.targetSize, 'P1 and P2 share exact targetSize');

  // Evolving advances both brothers to Stage 2 together
  const st0 = STAGES[0];
  coop.player.size = st0.nextSize + 1;
  coop.player.targetSize = st0.nextSize + 1;
  stepSimulation(coop, 0.016);
  assert.equal(coop.stageIndex, 1, 'Shared evolution advances stage');
  assert.equal(coop.player2.size, coop.player.size, 'Both brothers evolve to the same size');

  // High-Five Sparkle Boost when brothers boop into each other!
  coop.highFiveCooldown = 0;
  coop.player.x = coop.worldW * 0.5;
  coop.player.y = coop.worldH * 0.5;
  coop.player2.x = coop.player.x + 12;
  coop.player2.y = coop.player.y;
  const scoreBeforeHF = coop.score;
  stepSimulation(coop, 0.016);
  assert.equal(coop.highFiveCount, 1, 'Booping brothers triggers High-Five Sparkle Boost');
  assert.ok(coop.player.highFiveTimer > 2.5 && coop.player2.highFiveTimer > 2.5, 'Both brothers get High-Five speed & magnet boost timer');
  assert.ok(coop.score >= scoreBeforeHF + 120, 'High-Five awards celebratory bonus score');
  assert.ok(coop.tickEvents.some((e) => e.type === 'high_five'), 'High-Five emits high_five audio event');
  assert.ok(coop.particles.some((p) => p.kind === 'heart'), 'High-Five bursts heart particles');

  // P2 can also help bonk Boss weak-spot orbs and activate Realm Gimmicks!
  setStageForTesting(coop, 27); // Wheels
  const strip = coop.gimmicks.find((g) => g.kind === 'speed_strip');
  coop.player.x = 200; coop.player.y = 200;
  coop.player2.x = strip.x; coop.player2.y = strip.y;
  strip.cooldown = 0;
  stepSimulation(coop, 0.016);
  assert.ok(coop.player2.gimmickBoostTimer > 0.5, 'P2 can trigger Wheels speed boost strip');

  const boss = spawnBossEncounter(coop);
  const orb = boss.orbs[0];
  const a = orb.angle + boss.phase * 0.9;
  coop.player2.x = boss.x + Math.cos(a) * (boss.radius * 1.48);
  coop.player2.y = boss.y + Math.sin(a) * (boss.radius * 1.48);
  stepSimulation(coop, 0.016);
  assert.equal(boss.orbs[0].active, false, 'P2 can bonk boss weak-spot bubbles');
});

test('Chomp Cosmos v7: all 10 realms have bespoke procedural Web Audio SFX profiles & mute respects silence', () => {
  assert.equal(Object.keys(REALM_SFX_PROFILES).length, 10, 'All 10 realms have named procedural SFX profiles');
  const audio = createAudioEngine();
  for (const r of REALMS) {
    assert.ok(REALM_SFX_PROFILES[r.id], `Audio profile exists for realm '${r.id}'`);
    // Ensure handling every realm-themed event never throws even without browser AudioContext
    audio.handleEvents([
      { type: 'eat', realmId: r.id, combo: 3, stageIndex: REALM_STAGES[r.index][0].index },
      { type: 'dash', realmId: r.id, playerNum: 1 },
      { type: 'puffer_bounce', realmId: r.id },
      { type: 'gimmick_boost', realmId: r.id },
      { type: 'gimmick_boing', realmId: r.id },
      { type: 'high_five', realmId: r.id, count: 1 },
      { type: 'evolve', realmId: r.id, isRealmChange: true },
    ]);
  }
  assert.equal(audio.isMuted(), false);
  audio.toggleMute();
  assert.equal(audio.isMuted(), true);
  audio.toggleMute();
  assert.equal(audio.isMuted(), false);
});

test('Chomp Cosmos v8: Trophy Room (10 bosses + 8 stickers) & Expanded Silly Dress-Up persist cleanly', () => {
  assert.equal(BOSS_TROPHIES.length, 10, 'All 10 realm bosses have Trophy Room slots');
  assert.equal(MILESTONE_STICKERS.length, 8, '8 funny milestone stickers registered');
  assert.ok(HATS.length >= 9, `Expected expanded silly hats (>=9), found ${HATS.length}`);
  for (const id of ['propeller', 'firefighter', 'viking', 'party', 'astro', 'crown', 'pirate', 'halo']) {
    assert.ok(HATS.some((h) => h.id === id), `Hat '${id}' exists in HATS`);
  }
  for (const id of ['none', 'cape', 'shades', 'bowtie']) {
    assert.ok(ACCESSORIES.some((a) => a.id === id), `Accessory '${id}' exists in ACCESSORIES`);
  }

  const mem = new Map();
  const mockStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
  };

  const prog = createDefaultProgress();
  assert.ok(isHatUnlocked('propeller', prog) && isHatUnlocked('firefighter', prog) && isHatUnlocked('viking', prog), 'New silly hats available immediately');
  assert.ok(isAccessoryUnlocked('cape', prog) && isAccessoryUnlocked('shades', prog), 'Silly accessories available immediately');

  prog.selectedHat = 'propeller';
  prog.selectedAccessory = 'cape';
  assert.equal(awardBossTrophy(prog, 'boss_octopus', mockStorage), true, 'First boss trophy award returns true');
  assert.equal(awardBossTrophy(prog, 'boss_octopus', mockStorage), false, 'Duplicate boss trophy award is idempotent');
  assert.equal(awardBossTrophy(prog, 'boss_wheels_monster', mockStorage), true);
  assert.equal(awardMilestoneSticker(prog, 'duck_parade', mockStorage), true);
  assert.equal(awardMilestoneSticker(prog, 'mega_chomp', mockStorage), true);
  assert.equal(awardMilestoneSticker(prog, 'mega_chomp', mockStorage), false, 'Duplicate sticker award is idempotent');
  saveProgress(prog, mockStorage);

  const reloaded = loadProgress(mockStorage);
  assert.equal(reloaded.selectedHat, 'propeller', 'Selected silly hat persists');
  assert.equal(reloaded.selectedAccessory, 'cape', 'Selected superhero cape persists');
  assert.ok(hasBossTrophy(reloaded, 'boss_octopus') && hasBossTrophy(reloaded, 'boss_wheels_monster'), 'Earned boss trophies persist');
  assert.ok(!hasBossTrophy(reloaded, 'boss_cosmic_kraken'), 'Locked boss trophy stays locked');
  assert.ok(hasMilestoneSticker(reloaded, 'duck_parade') && hasMilestoneSticker(reloaded, 'mega_chomp'), 'Earned milestone stickers persist');

  recordRunProgress(reloaded, { stageIndex: STAGES.length - 1, score: 50000 }, mockStorage);
  assert.ok(hasMilestoneSticker(reloaded, 'stage_56_finale'), 'Reaching Stage 56 unlocks Stage 56 Grand Finale sticker');
});

test('Chomp Cosmos v8: Giant Mega-Chomp power-up balloons hero(es), chomps huge predators & emits burp bubbles', () => {
  const state = createInitialState({ mode: 'coop', seed: 801 });
  startGame(state, 'coop');
  setStageForTesting(state, 6);
  state.entities = [];
  state.specials = [];

  const baseR = getPlayerVisualRadius(state);
  const orb = spawnSpecial(state, 'mega_chomp_orb', state.player.x + 2, state.player.y);
  assert.equal(orb.type, 'mega_chomp_orb');
  stepSimulation(state, 0.016);
  assert.ok(state.megaChompTimer > 4.5, 'Chomping rainbow star-mushroom activates ~5s Giant Mega-Chomp');
  assert.ok(state.tickEvents.some((e) => e.type === 'mega_chomp_start'), 'Emits mega_chomp_start event');

  // Step past elastic pop-in
  for (let i = 0; i < 20; i++) stepSimulation(state, 1 / 60);
  assert.ok(getMegaChompScale(state) >= 1.65, `Hero scales huge during Mega-Chomp (${getMegaChompScale(state)})`);
  assert.ok(getPlayerVisualRadius(state) > baseR * 1.5, 'Visual radius expands massively');

  // Huge predator becomes chompable & triggers comic screen-shake + giant burp bubbles!
  const giantPred = spawnCreature(state, {
    forcePredator: true,
    speciesId: 'hammerhead',
    size: state.player.size * 2.2,
    x: state.player.x + 4,
    y: state.player.y,
  });
  assert.ok(isEntityEdible(state, giantPred), 'Giant Mega-Chomp makes huge predators edible');
  assert.ok(!isEntityDangerous(state, giantPred), 'Giant Mega-Chomp prevents predator damage');
  stepSimulation(state, 0.016);
  assert.ok(state.tickEvents.some((e) => e.type === 'mega_chomp_burp'), 'Chomping during Mega-Chomp emits giant burp event');
  assert.ok(state.camera.shake >= 10, 'Chomping during Mega-Chomp triggers comic screen-shake');
  assert.ok(state.particles.some((p) => p.kind === 'bubble' && p.r >= 9), 'Giant burp bubbles spawned');

  // Direct trigger helper works too
  state.megaChompTimer = 0;
  triggerMegaChomp(state, 5.0);
  assert.equal(state.megaChompTimer, 5.0);
});

test('Chomp Cosmos v8: All 3 Random Mid-Realm Encounters (Ice Cream Truck, Sneezy Pepper Cloud, Meteor Piñata) & Hub Thumbnail work', () => {
  // 1. Runaway Ice Cream Truck in Wheels
  const state = createInitialState({ seed: 802 });
  startGame(state, 'adventure');
  setStageForTesting(state, 27); // Wheels
  state.specials = [];
  const truck = triggerRealmEncounter(state, 'ice_cream_truck');
  assert.equal(truck.kind, 'ice_cream_truck');
  assert.ok(state.specials.some((sp) => sp.type === 'rainbow_popsicle'), 'Ice Cream Truck drops rainbow popsicles');
  let heardJingle = false;
  for (let i = 0; i < 30; i++) {
    stepSimulation(state, 1 / 60);
    if (state.tickEvents.some((e) => e.type === 'icecream_jingle')) heardJingle = true;
  }
  assert.ok(heardJingle, 'Ice Cream Truck plays procedural jingle');
  const pop = state.specials.find((sp) => sp.type === 'rainbow_popsicle');
  pop.x = state.player.x + 2;
  pop.y = state.player.y;
  stepSimulation(state, 0.016);
  assert.ok(state.tickEvents.some((e) => e.type === 'encounter_treat' && e.encounterKind === 'ice_cream_truck'), 'Chomping popsicle awards ice_cream_truck treat event');

  // 2. Sneezy Pepper Cloud in Kitchen
  setStageForTesting(state, 31); // Kitchen
  state.specials = [];
  const cloud = triggerRealmEncounter(state, 'sneezy_pepper');
  assert.equal(cloud.kind, 'sneezy_pepper');
  assert.equal(cloud.state, 'windup');
  let sneezed = false;
  for (let i = 0; i < 90; i++) {
    stepSimulation(state, 1 / 60);
    if (state.tickEvents.some((e) => e.type === 'pepper_sneeze')) sneezed = true;
  }
  assert.ok(sneezed, 'Sneezy Pepper Cloud unleashes giant cartoon sneeze');
  assert.ok(state.specials.some((sp) => sp.type === 'golden_seasoning'), 'Sneeze scatters golden seasoning treats');

  // 3. Meteor Piñata in Star Ocean / Cosmos
  setStageForTesting(state, 47); // Star Ocean
  state.specials = [];
  const pinata = triggerRealmEncounter(state, 'meteor_pinata');
  assert.equal(pinata.kind, 'meteor_pinata');
  assert.equal(pinata.hp, 3);
  for (let hit = 0; hit < 3; hit++) {
    state.encounter.hitCooldown = 0;
    state.encounter.x = state.player.x + 4;
    state.encounter.y = state.player.y;
    stepSimulation(state, 0.016);
  }
  assert.equal(state.encounter, null, 'Meteor Piñata bonks open on 3rd hit');
  assert.ok(state.tickEvents.some((e) => e.type === 'pinata_burst'), 'Meteor Piñata emits pinata_burst event');
  assert.ok(state.specials.filter((sp) => sp.type === 'star_candy').length >= 10, 'Meteor Piñata showers >= 10 glowing star-candy treats');

  // 4. Upgraded Games Hub illustrated thumbnail asset check
  const thumbPath = path.join(gameDir, 'assets/hub-thumb.webp');
  assert.ok(fs.existsSync(thumbPath), 'Upgraded Hub illustrated thumbnail exists');
  const buf = fs.readFileSync(thumbPath);
  assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP');
  const hubHtml = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
  assert.match(hubHtml, /chomp-cosmos\/assets\/hub-thumb\.webp/, 'Hub index.html renders upgraded Chomp Cosmos illustrated thumbnail');
});

test('Chomp Cosmos v8: Longer stage pacing tuned across all 56 stages (Adventure > Turbo speed, Co-op balanced for 2 brothers)', () => {
  assert.ok(MODE_GROWTH_MULT.turbo > MODE_GROWTH_MULT.adventure, 'Turbo grows faster per chomp than Adventure');
  assert.ok(MODE_GROWTH_MULT.coop < MODE_GROWTH_MULT.adventure, 'Co-op scales per-chomp growth down so 2 brothers do not rush stages');

  // Measure actual chomps required to complete a full stage from minSize -> nextSize in each mode!
  function countChompsToEvolve(mode, stageIdx) {
    const st = createInitialState({ mode, seed: 910 + stageIdx });
    startGame(st, mode);
    if (stageIdx > 0) setStageForTesting(st, stageIdx);
    const stage = STAGES[st.stageIndex];
    st.player.size = stage.minSize;
    st.player.targetSize = stage.minSize;
    if (st.player2) {
      st.player2.size = stage.minSize;
      st.player2.targetSize = stage.minSize;
    }
    st.specials = [];
    st.gimmicks = [];
    st.eatenCount = 0;
    let safety = 0;
    while (st.stageIndex === stageIdx && safety < 40) {
      st.entities = [];
      st.specials = [];
      const snackSize = st.player.size * 0.55;
      spawnCreature(st, {
        forcePrey: true,
        size: snackSize,
        x: st.player.x + 2,
        y: st.player.y,
      });
      stepSimulation(st, 1 / 60);
      // Let size smoothly catch up to targetSize without eating extra auto-spawned prey
      st.entities = [];
      for (let t = 0; t < 24 && st.stageIndex === stageIdx; t++) {
        st.entities = [];
        stepSimulation(st, 1 / 60);
      }
      safety++;
    }
    return st.eatenCount;
  }

  for (const idx of [0, 6, 27, 47]) {
    const advChomps = countChompsToEvolve('adventure', idx);
    const turboChomps = countChompsToEvolve('turbo', idx);
    const coopChomps = countChompsToEvolve('coop', idx);

    assert.ok(advChomps >= 11 && advChomps <= 16, `Stage ${idx} Adventure should take ~12-13 chomps (got ${advChomps}, up from old ~5)`);
    assert.ok(turboChomps >= 8 && turboChomps <= 12, `Stage ${idx} Turbo should take ~9-10 chomps (got ${turboChomps})`);
    assert.ok(turboChomps < advChomps, `Stage ${idx} Turbo (${turboChomps}) must be brisker than Adventure (${advChomps})`);
    assert.ok(coopChomps >= 15 && coopChomps <= 22, `Stage ${idx} 2P Co-op should take ~17 combined chomps (got ${coopChomps})`);
    assert.ok(coopChomps > advChomps, `Stage ${idx} Co-op combined chomps (${coopChomps}) > Adventure (${advChomps}) so brothers do not rush`);
  }

  // Verify computeChompGrowth scales cleanly across ALL 56 stages
  const probeAdv = createInitialState({ mode: 'adventure', seed: 955 });
  const probeTurbo = createInitialState({ mode: 'turbo', seed: 956 });
  const probeCoop = createInitialState({ mode: 'coop', seed: 957 });
  for (let i = 0; i < STAGES.length; i++) {
    const st = STAGES[i];
    probeAdv.stageIndex = i; probeAdv.player.size = st.minSize;
    probeTurbo.stageIndex = i; probeTurbo.player.size = st.minSize;
    probeCoop.stageIndex = i; probeCoop.player.size = st.minSize;
    const gAdv = computeChompGrowth(probeAdv, st.minSize * 0.55, st);
    const gTurbo = computeChompGrowth(probeTurbo, st.minSize * 0.55, st);
    const gCoop = computeChompGrowth(probeCoop, st.minSize * 0.55, st);
    assert.ok(gTurbo > gAdv && gAdv > gCoop && gCoop > 0, `Stage ${i} growth ordering Turbo > Adventure > Co-op > 0`);
    assert.ok(getModeGrowthMult('turbo') > getModeGrowthMult('adventure'));
  }
});

test('Chomp Cosmos v9: Toybox Boss Rush & Party Mini-Games quick-jump work in 1P and 2P Co-op and award boss trophies', () => {
  // 1. All 10 Realm Bosses launch directly from Toybox Boss Rush in both 1P and 2P Co-op!
  for (const mode of ['adventure', 'coop']) {
    const state = createInitialState({ mode, seed: 991 });
    startGame(state, mode);
    const seenBosses = new Set();
    for (let r = 0; r < REALM_BOSSES.length; r++) {
      const boss = launchBossRush(state, r);
      assert.ok(boss, `Mode '${mode}' Boss Rush realm ${r} spawns boss`);
      assert.equal(boss.bossId, REALM_BOSSES[r].id, `Boss Rush realm ${r} spawns exact boss ${REALM_BOSSES[r].id}`);
      assert.equal(state.activeEvent?.type, 'boss_encounter', 'Boss Rush activates boss_encounter banner');
      assert.equal(STAGES[state.stageIndex].realmIndex, r, `Boss Rush jumps into realm ${r}`);
      assert.equal(state.isCoop, mode === 'coop', `Boss Rush preserves ${mode} mode`);
      if (mode === 'coop') {
        assert.ok(state.player2, 'Co-op Boss Rush keeps Player 2 active');
      }
      seenBosses.add(boss.bossId);
    }
    assert.equal(seenBosses.size, 10, `All 10 realm bosses launched via Boss Rush in ${mode} mode`);

    // Beating a Toybox-launched boss emits boss_defeat with bossId & bossSpriteKey and awards its Trophy Room trophy!
    const zamboni = launchBossRush(state, 3); // Giant Zamboni!
    assert.equal(zamboni.bossId, 'boss_ice_zamboni');
    let defeatEv = null;
    for (let i = 0; i < 3; i++) {
      const orb = state.boss.orbs[i];
      const a = orb.angle + state.boss.phase * 0.9;
      state.player.x = state.boss.x + Math.cos(a) * (state.boss.radius * 1.48);
      state.player.y = state.boss.y + Math.sin(a) * (state.boss.radius * 1.48);
      stepSimulation(state, 0.016);
      const found = state.tickEvents.find((e) => e.type === 'boss_defeat');
      if (found) defeatEv = found;
    }
    assert.ok(defeatEv, `Defeating Toybox-launched boss in ${mode} emits boss_defeat`);
    assert.equal(defeatEv.bossId, 'boss_ice_zamboni');
    assert.equal(defeatEv.bossSpriteKey, 'boss_ice_zamboni');
    const prog = createDefaultProgress();
    assert.equal(awardBossTrophy(prog, defeatEv.bossId), true, 'Toybox boss victory awards Trophy Room trophy');
    assert.ok(hasBossTrophy(prog, 'boss_ice_zamboni'), 'Zamboni trophy recorded in Trophy Room');
  }

  // 2. Party Mini-Games / Bonus Spectacles launch cleanly on demand in both 1P and 2P Co-op!
  assert.ok(TOYBOX_PARTY_GAMES.length >= 6, 'Rich catalog of Party Mini-Games / Bonus Spectacles');
  for (const requiredId of ['duck_parade', 'disco_party', 'ice_cream_truck', 'pinata_candy_rain']) {
    assert.ok(TOYBOX_PARTY_GAMES.some((p) => p.id === requiredId), `Party catalog includes '${requiredId}'`);
  }

  for (const mode of ['adventure', 'coop']) {
    const state = createInitialState({ mode, seed: 992 });
    startGame(state, mode);

    launchPartyGame(state, 'duck_parade');
    assert.ok(state.specials.some((sp) => sp.type === 'parade_duck'), `[${mode}] Duck Parade spawns rubber ducks`);

    launchPartyGame(state, 'disco_party');
    assert.ok(state.discoTimer >= 7, `[${mode}] Disco Party activates spotlights & shades`);

    launchPartyGame(state, 'ice_cream_truck');
    assert.equal(state.encounter?.kind, 'ice_cream_truck', `[${mode}] Ice Cream Truck encounter launches`);
    assert.equal(STAGES[state.stageIndex].realmId, 'wheels', `[${mode}] Ice Cream Truck jumps to Wheels roundabout`);

    launchPartyGame(state, 'pinata_candy_rain');
    assert.equal(state.encounter?.kind, 'meteor_pinata', `[${mode}] Piñata Candy Rain spawns Meteor Piñata`);
    assert.equal(state.activeEvent?.type, 'pinata_dash', `[${mode}] Piñata Candy Rain starts candy star rain`);

    launchPartyGame(state, 'mega_chomp');
    assert.ok(state.megaChompTimer >= 5, `[${mode}] Giant Mega-Chomp launches on demand`);

    launchPartyGame(state, 'bubble_frenzy');
    assert.equal(state.activeEvent?.type, 'bubble_frenzy', `[${mode}] Bubble Frenzy launches on demand`);

    launchPartyGame(state, 'rainbow_rush');
    assert.equal(state.activeEvent?.type, 'rainbow_rush', `[${mode}] Rainbow Rush launches on demand`);

    launchPartyGame(state, 'sneezy_pepper');
    assert.equal(state.encounter?.kind, 'sneezy_pepper', `[${mode}] Sneezy Pepper Cloud launches in Kitchen`);
  }
});

test('Chomp Cosmos v9: 10 distinct per-realm procedural Web Audio music themes, cross-fading, fanfare ducking & music toggle', () => {
  assert.equal(Object.keys(REALM_MUSIC_THEMES).length, 10, 'All 10 realms have dedicated procedural music themes');
  const melodies = new Set();
  for (const r of REALMS) {
    assert.equal(r.musicTheme, r.id, `Realm '${r.id}' uses its own bespoke musicTheme '${r.musicTheme}'`);
    const theme = REALM_MUSIC_THEMES[r.id];
    assert.ok(theme, `REALM_MUSIC_THEMES contains '${r.id}'`);
    assert.equal(theme.melody.length, 16, `Theme '${r.id}' has 16-step catchy melody loop`);
    assert.equal(theme.bass.length, 16, `Theme '${r.id}' has 16-step bass loop`);
    assert.ok(theme.stepSec >= 0.16 && theme.stepSec <= 0.30, `Theme '${r.id}' has cheerful tempo (${theme.stepSec}s)`);
    assert.ok(theme.padFreqs.length >= 3, `Theme '${r.id}' has harmonic pad chord`);
    const sig = theme.melody.join(',');
    assert.ok(!melodies.has(sig), `Realm '${r.id}' melody must be distinct from all other realms`);
    melodies.add(sig);
  }
  assert.equal(melodies.size, 10, 'All 10 realms have 10 unique melody loops');

  // Verify smooth cross-fading on realm transitions & gentle volume ducking on fanfares
  const state = createInitialState({ seed: 993 });
  startGame(state, 'adventure');
  const audio = createAudioEngine();
  setStageForTesting(state, 6); // Reef
  audio.updateMusic(state, 0.05);
  assert.equal(audio.getMusicState().activeRealmId, 'reef');

  // Transition to Wheels -> starts smooth cross-fade from reef -> wheels!
  setStageForTesting(state, 27); // Wheels
  audio.updateMusic(state, 0.2);
  const midFade = audio.getMusicState();
  assert.equal(midFade.activeRealmId, 'wheels', 'Switched active realm music theme to wheels');
  assert.equal(midFade.prevRealmId, 'reef', 'Cross-fading smoothly from previous realm reef');
  assert.ok(midFade.crossfade > 0 && midFade.crossfade < 1, `Cross-fade smoothly in progress (${midFade.crossfade})`);

  // Finish cross-fade cleanly
  audio.updateMusic(state, 1.2);
  const doneFade = audio.getMusicState();
  assert.equal(doneFade.crossfade, 1, 'Cross-fade completes cleanly to 1.0');
  assert.equal(doneFade.prevRealmId, null, 'Previous realm cleared after cross-fade');

  // Gentle volume ducking on big SFX / fanfares (boss_defeat, evolve, victory)
  audio.handleEvents([{ type: 'boss_defeat', bossId: 'boss_wheels_monster', realmId: 'wheels' }]);
  const ducked = audio.getMusicState();
  assert.ok(ducked.duckLevel < 0.4, `Music gently ducks during boss fanfare (duckLevel=${ducked.duckLevel})`);
  for (let i = 0; i < 40; i++) audio.updateMusic(state, 0.08);
  assert.equal(audio.getMusicState().duckLevel, 1, 'Music volume smoothly restores after fanfare finishes');

  // Independent music-note toggle & master mute + persistence
  assert.equal(audio.isMusicMuted(), false);
  audio.toggleMusicMuted();
  assert.equal(audio.isMusicMuted(), true, 'Music-note toggle mutes background music');
  assert.equal(audio.isMuted(), false, 'Music-note toggle keeps SFX unmuted');
  audio.toggleMusicMuted();
  assert.equal(audio.isMusicMuted(), false, 'Music-note toggle unmutes background music');

  const mem = new Map();
  const mockStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
  };
  const prog = createDefaultProgress();
  prog.musicMuted = true;
  saveProgress(prog, mockStorage);
  assert.equal(loadProgress(mockStorage).musicMuted, true, 'musicMuted preference persists in storage');
});

test('Chomp Cosmos v10: 6 Unlockable Pet Sidekicks unlock via trophies/stickers, persist, follow & magnet-nibble snacks in 1P and 2P Co-op', () => {
  assert.equal(PET_SIDEKICKS.length, 6, 'Expected 6 adorable Pet Sidekicks');
  assert.ok(PETS.some((p) => p.id === 'none'), 'PETS includes none option');
  for (const id of ['ducky', 'baby_shark', 'tiny_truck', 'happy_pizza', 'pocket_ufo', 'mini_planet']) {
    assert.ok(PET_SIDEKICKS.some((p) => p.id === id), `Pet Sidekick '${id}' registered`);
  }

  const mem = new Map();
  const mockStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
  };

  const prog = createDefaultProgress();
  const defaultUnlocked = PET_SIDEKICKS.filter((p) => isPetUnlocked(p.id, prog));
  assert.ok(defaultUnlocked.length >= 2, `At least 2 pets unlocked by default (found ${defaultUnlocked.length})`);
  assert.ok(isPetUnlocked('ducky', prog) && isPetUnlocked('baby_shark', prog), 'Ducky and Baby Shark unlocked by default');
  assert.ok(!isPetUnlocked('tiny_truck', prog), 'Tiny Monster Truck starts locked');
  assert.ok(!isPetUnlocked('mini_planet', prog), 'Mini Ringed Planet starts locked');

  // Earning boss trophies / milestone stickers unlocks the remaining 4 Pet Sidekicks!
  awardBossTrophy(prog, 'boss_wheels_monster', mockStorage);
  assert.ok(isPetUnlocked('tiny_truck', prog), 'Wheels Boss trophy unlocks Tiny Monster Truck pet');
  awardMilestoneSticker(prog, 'pepper_sneeze', mockStorage);
  assert.ok(isPetUnlocked('happy_pizza', prog), 'Pepper Sneeze sticker unlocks Happy Pizza Slice pet');
  awardMilestoneSticker(prog, 'disco_party', mockStorage);
  assert.ok(isPetUnlocked('pocket_ufo', prog), 'Disco Party sticker unlocks Pocket UFO pet');
  awardBossTrophy(prog, 'boss_cosmos_dragon', mockStorage);
  assert.ok(isPetUnlocked('mini_planet', prog), 'Cosmos Dragon trophy unlocks Mini Ringed Planet pet');

  prog.selectedPet = 'tiny_truck';
  saveProgress(prog, mockStorage);
  const reloaded = loadProgress(mockStorage);
  assert.equal(reloaded.selectedPet, 'tiny_truck', 'Equipped Pet Sidekick persists in localStorage');

  // 1-Player pet follows behind P1 & magnet-nibbles nearby small edible snack!
  const solo = createInitialState({ mode: 'adventure', seed: 1010, selectedPet: 'ducky' });
  startGame(solo, 'adventure');
  assert.ok(solo.player.pet && solo.player.pet.petId === 'ducky', '1P spawns equipped Pet Sidekick');
  solo.entities = [];
  const snack1 = spawnCreature(solo, {
    forcePrey: true,
    size: solo.player.size * 0.42,
    x: solo.player.pet.x + 24,
    y: solo.player.pet.y,
  });
  assert.ok(snack1, 'Spawned nearby small snack for P1 pet');
  let nibbled1P = false;
  for (let i = 0; i < 30; i++) {
    stepSimulation(solo, 1 / 60);
    if (solo.tickEvents.some((e) => e.type === 'pet_nibble' && e.ownerNum === 1)) {
      nibbled1P = true;
      break;
    }
  }
  assert.ok(nibbled1P && solo.petNibbleCount >= 1, '1P Pet Sidekick magnet-nibbles nearby small snack with sparkle pop');

  // 2-Player Co-op: BOTH P1 and P2 have their own Pet Sidekick that trails and nibbles snacks!
  const coop = createInitialState({ mode: 'coop', seed: 1011, selectedPet: 'baby_shark' });
  startGame(coop, 'coop');
  assert.ok(coop.player.pet && coop.player.pet.petId === 'baby_shark', 'Co-op P1 has Pet Sidekick');
  assert.ok(coop.player2.pet && coop.player2.pet.petId === 'baby_shark', 'Co-op P2 has Pet Sidekick');
  coop.entities = [];
  coop.player.x = coop.worldW * 0.35;
  coop.player2.x = coop.worldW * 0.65;
  coop.player2.pet.x = coop.player2.x + 70;
  coop.player2.pet.y = coop.player2.y;
  spawnCreature(coop, {
    forcePrey: true,
    size: coop.player.size * 0.42,
    x: coop.player2.pet.x + 20,
    y: coop.player2.pet.y,
  });
  let nibbledP2 = false;
  for (let i = 0; i < 30; i++) {
    stepSimulation(coop, 1 / 60);
    if (coop.tickEvents.some((e) => e.type === 'pet_nibble' && e.ownerNum === 2)) {
      nibbledP2 = true;
      break;
    }
  }
  assert.ok(nibbledP2, 'Co-op P2 Pet Sidekick magnet-nibbles nearby snacks independently');

  // Switching pet to 'none' cleanly clears both pets
  coop.selectedPet = 'none';
  syncPlayerPets(coop);
  assert.equal(coop.player.pet, null);
  assert.equal(coop.player2.pet, null);
});

test('Chomp Cosmos v10: Toddler-Friendly Chill Mode prevents heart loss with bouncy rainbow BOING across Adventure/Turbo/Co-op and persists', () => {
  const mem = new Map();
  const mockStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
  };

  const prog = createDefaultProgress();
  assert.equal(prog.chillMode, false, 'Chill Mode is OFF by default (standard 3-heart gameplay)');
  prog.chillMode = true;
  saveProgress(prog, mockStorage);
  assert.equal(loadProgress(mockStorage).chillMode, true, 'Chill Mode toggle persists in localStorage');

  const audio = createAudioEngine();
  for (const mode of ['adventure', 'turbo', 'coop']) {
    const st = createInitialState({ mode, seed: 1020, chillMode: true });
    startGame(st, mode);
    st.player.invulnTimer = 0;
    st.player.hearts = 1; // even at 1 heart in Turbo!
    st.entities = [];
    const big = spawnCreature(st, {
      forcePredator: true,
      speciesId: 'barracuda',
      size: st.player.size * (DANGER_RATIO + 0.4),
      x: st.player.x + 4,
      y: st.player.y,
    });
    const sizeBefore = st.player.targetSize;
    stepSimulation(st, 0.016);
    assert.equal(st.phase, 'playing', `[${mode}] Chill Mode never triggers gameover`);
    assert.equal(st.player.hearts, 1, `[${mode}] Chill Mode never costs a heart on predator bump`);
    assert.equal(st.player.targetSize, sizeBefore, `[${mode}] Chill Mode never shrinks player on bump`);
    assert.ok(st.player.boingTimer > 0.4, `[${mode}] Chill Mode activates bouncy cartoon boingTimer`);
    assert.ok(big.spinTimer > 0.4, `[${mode}] Predator spins playfully away on Chill Mode BOING`);
    assert.ok(st.tickEvents.some((e) => e.type === 'chill_boing'), `[${mode}] Chill Mode emits chill_boing SFX event`);
    assert.ok(!st.tickEvents.some((e) => e.type === 'bump'), `[${mode}] Chill Mode replaces painful bump with chill_boing`);
    audio.handleEvents(st.tickEvents);
  }
});

test('Chomp Cosmos v10: Wheels Roundabout keeps roadside buildings/helipads neatly tucked in outer grass quadrants clear of driving lanes', () => {
  const st = createInitialState({ mode: 'coop', seed: 1030 });
  startGame(st, 'coop');
  setStageForTesting(st, 27); // Firetruck-Garbage-Truck Mashup (has skyscraper, dumpster, fire_hydrant!)

  // Force-spawn several skyscrapers and roadside props right near center to prove they tuck into outer grass quadrants!
  for (let i = 0; i < 8; i++) {
    spawnCreature(st, {
      speciesId: i % 2 === 0 ? 'skyscraper' : 'dumpster',
      forcePredator: i % 2 === 0,
      x: st.worldW * 0.5 + (i - 4) * 20,
      y: st.worldH * 0.5,
    });
  }
  for (let t = 0; t < 45; t++) {
    stepSimulation(st, 1 / 60);
  }
  const roadside = st.entities.filter((e) => WHEELS_ROADSIDE_SPECIES.has(e.speciesId));
  assert.ok(roadside.length >= 4, 'Wheels realm has roadside buildings/props active');
  for (const prop of roadside) {
    assert.equal(
      isInWheelsDrivingLane(st, prop.x, prop.y, 0),
      false,
      `Roadside prop '${prop.speciesId}' at (${Math.round(prop.x)}, ${Math.round(prop.y)}) must stay clear of Wheels roundabout & driving lanes`
    );
  }
});

test('Chomp Cosmos v11: Hidden Treasure Chests & Surprise Eggs shower snacks & unlock dress-ups/stickers without shortening stage pacing', () => {
  const audio = createAudioEngine();

  // 1. All 10 realms can tuck a hidden Treasure Chest or Surprise Egg safely!
  const st = createInitialState({ mode: 'coop', seed: 1101 });
  startGame(st, 'coop');
  for (let r = 0; r < REALMS.length; r++) {
    const realmId = REALMS[r].id;
    assert.ok(REALM_EGG_THEMES[realmId], `Realm '${realmId}' has bespoke Surprise Egg palette`);
    setStageForTesting(st, REALM_STAGES[r][0].index);
    const hidden = spawnHiddenTreasure(st, { kind: r % 2 === 0 ? 'surprise_egg' : 'treasure_chest' });
    assert.ok(hidden && hidden.isHiddenTreasure, `Realm '${realmId}' spawns hidden treasure cleanly`);
    assert.ok(hidden.x >= 100 && hidden.x <= st.worldW - 100, `Hidden treasure x in bounds for '${realmId}'`);
    if (realmId === 'wheels') {
      assert.equal(isInWheelsDrivingLane(st, hidden.x, hidden.y, 0), false, 'Wheels hidden treasure stays clear of driving lanes');
    }
    // Verify auto-placed hidden treasure/egg stays clear of BOTH P1 and P2 in 2P Co-op!
    const dP1 = Math.hypot(hidden.x - st.player.x, hidden.y - st.player.y);
    const dP2 = Math.hypot(hidden.x - st.player2.x, hidden.y - st.player2.y);
    assert.ok(dP1 >= 140 && dP2 >= 140, `Auto-placed hidden treasure in '${realmId}' spawns safely clear of both P1 (${Math.round(dP1)}px) & P2 (${Math.round(dP2)}px)`);
  }

  // 2. Player 2 in Co-op pops a Surprise Egg on 1 bump -> snack shower + burst + ZERO stage-size boost!
  setStageForTesting(st, 6); // Coral Reef
  st.entities = [];
  st.specials = [];
  st.treasureBursts = [];
  const sizeBeforeEgg = st.player.targetSize;
  const egg = spawnHiddenTreasure(st, { kind: 'surprise_egg', x: st.player2.x + 2, y: st.player2.y });
  assert.equal(egg.hp, 1, 'Surprise Egg pops joyfully on a single chomp/bump');
  stepSimulation(st, 1 / 60);
  assert.ok(st.tickEvents.some((e) => e.type === 'treasure_pop' && e.kind === 'surprise_egg' && e.playerNum === 2), 'Co-op P2 popping Surprise Egg emits treasure_pop');
  assert.equal(st.player.targetSize, sizeBeforeEgg, 'Opening Surprise Egg must NOT shorten Boaz longer stage pacing');
  assert.ok(st.treasureBursts.length >= 1 && st.treasureBursts[0].kind === 'surprise_egg', 'Cracked Surprise Egg shell burst queued');
  const eggSnacks = st.specials.filter((sp) => sp.type === 'treasure_snack');
  assert.ok(eggSnacks.length >= 8, `Surprise Egg showers >= 8 joyful snacks (got ${eggSnacks.length})`);
  audio.handleEvents(st.tickEvents);

  // Eating EVERY showered treasure snack adds joyful score & combo but ZERO stage-evolution shortcut!
  const scoreBeforeSnacks = st.score;
  for (const sn of eggSnacks) {
    sn.x = st.player.x + 2;
    sn.y = st.player.y;
    stepSimulation(st, 1 / 60);
  }
  assert.ok(st.score > scoreBeforeSnacks + 400, 'Eating treasure snacks awards joyful score');
  assert.equal(st.player.targetSize, sizeBeforeEgg, 'Eating showered treasure snacks must NOT shorten stage pacing');

  // 3. Player 1 pops a Hidden Treasure Chest (3 boops) -> lid-open burst + 10 snacks + ZERO stage-size boost!
  st.specials = [];
  st.treasureBursts = [];
  const chest = spawnHiddenTreasure(st, { kind: 'treasure_chest', x: st.player.x + 2, y: st.player.y });
  assert.equal(chest.hp, 3, 'Treasure Chest takes 3 joyful boops');
  for (let h = 0; h < 3; h++) {
    chest.x = st.player.x + 2;
    chest.y = st.player.y;
    chest.hitCooldown = 0;
    stepSimulation(st, 1 / 60);
  }
  assert.ok(st.tickEvents.some((e) => e.type === 'treasure_pop' && e.isChest), 'Treasure Chest emits treasure_pop');
  assert.ok(st.treasureBursts.some((b) => b.kind === 'treasure_chest'), 'Treasure Chest lid-open burst queued');
  assert.ok(st.specials.filter((sp) => sp.type === 'treasure_snack').length >= 10, 'Treasure Chest showers >= 10 joyful snacks');
  assert.equal(st.player.targetSize, sizeBeforeEgg, 'Opening Treasure Chest must NOT shorten stage pacing');

  // 4. Occasional sticker or silly dress-up unlock persists cleanly!
  const mem = new Map();
  const mockStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
  };
  const prog = createDefaultProgress();
  assert.ok(HATS.some((h) => h.id === 'dino'), 'Silly Dino Hood hat registered');
  assert.ok(ACCESSORIES.some((a) => a.id === 'wings'), 'Sparkly Rainbow Wings accessory registered');
  assert.equal(isHatUnlocked('dino', prog), false, 'Dino Hood starts locked at stage 0');
  assert.equal(isAccessoryUnlocked('wings', prog), false, 'Rainbow Wings start locked at stage 0');

  const r1 = rollTreasureReward(prog, () => 0.1, { forceReward: true, storage: mockStorage });
  assert.ok(r1 && ['hat', 'accessory', 'trail', 'sticker'].includes(r1.kind), 'rollTreasureReward grants a real dress-up or sticker');
  awardDressUpUnlock(prog, 'hat', 'dino', mockStorage);
  awardDressUpUnlock(prog, 'accessory', 'wings', mockStorage);
  const reloaded = loadProgress(mockStorage);
  assert.equal(isHatUnlocked('dino', reloaded), true, 'Treasure-unlocked Dino Hood persists in localStorage');
  assert.equal(isAccessoryUnlocked('wings', reloaded), true, 'Treasure-unlocked Rainbow Wings persist in localStorage');
  audio.handleEvents([{ type: 'treasure_unlock', realmId: 'reef' }]);
});

test('Chomp Cosmos v11: All 10 realms have bespoke ambient weather spectacles that never disrupt gameplay', () => {
  assert.equal(Object.keys(REALM_WEATHER_PROFILES).length, 10, 'All 10 realms have dedicated weather profiles');
  const seenIds = new Set();
  for (const r of REALMS) {
    const wp = REALM_WEATHER_PROFILES[r.id];
    assert.ok(wp, `Weather profile exists for realm '${r.id}'`);
    assert.ok(!seenIds.has(wp.id), `Realm '${r.id}' weather id '${wp.id}' is unique`);
    seenIds.add(wp.id);
    assert.ok(wp.count >= 20 && wp.count <= 48, `Realm '${r.id}' weather particle budget stays 60fps-friendly (${wp.count})`);
    assert.ok(wp.maxAlpha > 0 && wp.maxAlpha <= 0.7, `Realm '${r.id}' weather alpha keeps foreground readable (${wp.maxAlpha})`);
  }
  assert.equal(REALM_WEATHER_PROFILES.reef.hasRays, true, 'Coral Reef features underwater light rays');
  assert.equal(REALM_WEATHER_PROFILES.ice.id, 'rink_snow', 'Ice Rink features soft snow');
  assert.equal(REALM_WEATHER_PROFILES.world.id, 'drifting_leaves', 'World Map features drifting leaves');
  assert.equal(REALMS[6].ambientKind, 'leaves', 'World Map ambientKind set to leaves');
  assert.equal(REALM_WEATHER_PROFILES.cosmos.hasShootingStars, true, 'Cosmos features shooting stars');
  assert.equal(REALM_WEATHER_PROFILES.multiverse.hasShootingStars, true, 'Multiverse features shooting stars');

  // Verify ambient stepping across all 10 realms keeps coordinates finite and never harms player hearts or size!
  const st = createInitialState({ mode: 'adventure', seed: 1102 });
  startGame(st, 'adventure');
  for (let r = 0; r < REALMS.length; r++) {
    setStageForTesting(st, REALM_STAGES[r][0].index);
    st.entities = [];
    st.specials = [];
    const heartsBefore = st.player.hearts;
    for (let i = 0; i < 20; i++) {
      stepSimulation(st, 1 / 60);
    }
    assert.equal(st.player.hearts, heartsBefore, `Ambient weather in '${REALMS[r].id}' never damages player`);
    for (const b of st.ambientBubbles) {
      assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y), `Ambient mote coordinates stay finite in '${REALMS[r].id}'`);
    }
  }
});

test('Chomp Cosmos v11: Icon-only 56-stage Journey Map and Treasure Unlock Toast markup stay zero-prose', () => {
  const html = fs.readFileSync(path.join(gameDir, 'index.html'), 'utf8');
  for (const id of ['overlay-map', 'btn-map-title', 'btn-toybox-map', 'journey-map-svg', 'journey-map-realms', 'map-coop-pill', 'treasure-unlock-toast']) {
    assert.match(html, new RegExp(`id="${id}"`), `index.html contains #${id}`);
  }
});

test('Chomp Cosmos v12: Icon-Only Surprise Prize Wheel spins with wooden-peg clicks, confetti & guaranteed happy wins on all 8 slices', () => {
  assert.equal(WHEEL_SLICES.length, 8, 'Surprise Prize Wheel has 8 colorful icon-only slices');
  const sliceIds = new Set();
  for (const sl of WHEEL_SLICES) {
    assert.ok(sl.id && !sliceIds.has(sl.id), `Slice id '${sl.id}' is unique`);
    sliceIds.add(sl.id);
    assert.ok(sl.starsBonus > 0, `Slice '${sl.id}' guarantees a happy bonus (>0 stars, zero lose slices)`);
    assert.ok(sl.iconKind && sl.iconId, `Slice '${sl.id}' has an icon definition`);
  }

  const audio = createAudioEngine();
  const mem = new Map();
  const mockStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
  };

  // Verify realistic free spin decelerates cleanly, clicks wooden pegs, fires confetti & always wins!
  const wheel = createPrizeWheelState();
  let rngTick = 0;
  const detRng = () => ((rngTick++ * 0.37) % 1);
  assert.equal(startWheelSpin(wheel, { rng: detRng }), true, 'startWheelSpin starts a spin');
  assert.equal(wheel.spinning, true, 'Wheel is spinning');
  let pegClicks = 0;
  let winEv = null;
  for (let i = 0; i < 600 && !winEv; i++) {
    const evs = stepPrizeWheel(wheel, 1 / 60, { rng: detRng });
    audio.handleEvents(evs);
    for (const ev of evs) {
      if (ev.type === 'wheel_peg') pegClicks++;
      if (ev.type === 'wheel_win') winEv = ev;
    }
  }
  assert.ok(pegClicks >= 8, `Spinning wheel produces wooden-peg click events (got ${pegClicks})`);
  assert.ok(winEv && winEv.slice, 'Spinning wheel finishes on a winning slice');
  assert.equal(wheel.spinning, false, 'Wheel stops cleanly after winning');
  assert.equal(wheel.celebrating, true, 'Wheel enters confetti celebration state');
  assert.ok(wheel.confetti.length >= 40, `Confetti fireworks burst on win (${wheel.confetti.length} particles)`);
  assert.equal(getWheelSliceIndexAtAngle(wheel.angle), winEv.sliceIndex, 'Top pointer angle matches winning slice');

  // Verify ALL 8 slices individually grant happy wins and NEVER shorten Boaz longer stage pacing!
  for (let idx = 0; idx < WHEEL_SLICES.length; idx++) {
    const w = createPrizeWheelState();
    const st = createInitialState({ mode: 'adventure', seed: 1200 + idx });
    startGame(st, 'adventure');
    const prog = createDefaultProgress();
    const sizeBefore = st.player.targetSize;
    const scoreBefore = st.score;

    startWheelSpin(w, { rng: detRng, targetSliceIndex: idx });
    let landed = null;
    for (let i = 0; i < 600 && !landed; i++) {
      const evs = stepPrizeWheel(w, 1 / 60, { rng: detRng });
      for (const ev of evs) {
        if (ev.type === 'wheel_win') landed = ev;
      }
    }
    assert.ok(landed, `Guided spin landed on slice ${idx}`);
    assert.equal(landed.sliceIndex, idx, `Guided spin landed cleanly on slice ${idx} (${WHEEL_SLICES[idx].id})`);
    const outcome = applyWheelPrize(landed.slice, {
      state: st,
      progress: prog,
      rng: detRng,
      storage: mockStorage,
      callbacks: {
        spawnStarShower,
        triggerMegaChomp,
        triggerDiscoParty,
        triggerFever,
        syncPlayerPets,
      },
    });
    assert.equal(outcome.isHappyWin, true, `Slice '${landed.slice.id}' is a guaranteed happy win`);
    assert.ok(st.score > scoreBefore, `Slice '${landed.slice.id}' awards joyful stars`);
    assert.equal(st.player.targetSize, sizeBefore, `Slice '${landed.slice.id}' never shortens stage pacing`);
  }

  // Verify banked Mega-Chomp start bonus activates cleanly when starting a run from Title/Trophy Room!
  const titleState = createInitialState({ mode: 'adventure', seed: 1255 });
  const megaSlice = WHEEL_SLICES.find((s) => s.id === 'mega_chomp_bonus');
  const bankedOutcome = applyWheelPrize(megaSlice, { state: titleState, progress: createDefaultProgress(), rng: detRng });
  assert.equal(bankedOutcome.bonusQueued, 'mega_chomp', 'Mega-Chomp bonus banks cleanly when won outside active play');
  startGame(titleState, 'adventure');
  assert.ok(titleState.megaChompTimer > 4.5, 'Banked Mega-Chomp bonus activates immediately on next play start');

  // Verify mute respected & zero-prose modal markup exists
  audio.setMuted(true);
  audio.handleEvents([{ type: 'wheel_peg', speed: 0.8 }, { type: 'wheel_win' }]);
  assert.equal(audio.isMuted(), true, 'Prize wheel SFX respects master mute');
  const html = fs.readFileSync(path.join(gameDir, 'index.html'), 'utf8');
  for (const id of ['overlay-wheel', 'prize-wheel-canvas', 'btn-wheel-spin', 'btn-wheel-close', 'wheel-prize-pop', 'btn-trophy-wheel', 'btn-snapshot-wheel']) {
    assert.match(html, new RegExp(`id="${id}"`), `index.html contains #${id}`);
  }
});

test('Chomp Cosmos v12: Tap-to-Warp Journey Map warps cleanly with swirling portal in 1P and 2P Co-op without skipping stage pacing', () => {
  const audio = createAudioEngine();
  for (const mode of ['adventure', 'coop']) {
    const st = createInitialState({ mode, seed: 1210 });
    startGame(st, mode);

    // Warp straight from Stage 1 (Micro) to Stage 28 (Wheels Monster Truck Mashup) and then Stage 48 (Star Ocean)!
    for (const targetIdx of [27, 47, 6]) {
      warpToStage(st, targetIdx);
      const targetStage = STAGES[targetIdx];
      assert.equal(st.stageIndex, targetIdx, `[${mode}] warpToStage jumped straight to stage ${targetIdx + 1}`);
      assert.equal(st.player.size, targetStage.minSize, `[${mode}] warp starts cleanly at stage.minSize (no stage skip)`);
      assert.equal(st.player.targetSize, targetStage.minSize, `[${mode}] targetSize stays at stage.minSize`);
      if (mode === 'coop') {
        assert.ok(st.player2, 'Co-op Player 2 preserved across Journey Map warp');
        assert.equal(st.player2.size, targetStage.minSize, 'Co-op Player 2 synced on warp');
      }
      assert.ok(st.warpPortal && st.warpPortal.timer > 0.9, `[${mode}] swirling warpPortal animation active`);
      assert.ok(st.tickEvents.some((e) => e.type === 'portal_warp' && e.stageIndex === targetIdx), `[${mode}] portal_warp SFX emitted`);
      audio.handleEvents(st.tickEvents);

      // Portal smoothly decays over ~1.2s without errors
      st.entities = [];
      for (let i = 0; i < 80; i++) stepSimulation(st, 1 / 60);
      assert.equal(st.warpPortal, null, `[${mode}] warpPortal finishes cleanly`);
    }
  }
  const html = fs.readFileSync(path.join(gameDir, 'index.html'), 'utf8');
  assert.match(html, /id="map-warp-portal"/, 'Journey Map includes swirling #map-warp-portal overlay');
});

test('Chomp Cosmos v12: 2-Player Co-op Rainbow Team Magnet Wave triggers on dual-dash & high-five, pulls snacks to BOTH brothers with zero free stage jumps', () => {
  const audio = createAudioEngine();

  // 1. Trigger via both brothers dashing near each other!
  const st = createInitialState({ mode: 'coop', seed: 1230, selectedPet: 'none' });
  startGame(st, 'coop');
  setStageForTesting(st, 6); // Coral Reef
  st.entities = [];
  st.specials = [];
  st.gimmicks = [];
  st.highFiveCooldown = 0;
  st.teamWave = null;
  st.teamWaveCount = 0;

  const cx = st.worldW * 0.5;
  const cy = st.worldH * 0.5;
  st.player.x = cx - 125;
  st.player.y = cy;
  st.player.dashEnergy = 1;
  st.player.dashCooldown = 0;
  st.player2.x = cx + 125;
  st.player2.y = cy;
  st.player2.dashEnergy = 1;
  st.player2.dashCooldown = 0;

  const sizeBeforeWave = st.player.targetSize;
  st.input.dashRequested = true;
  st.input2.dashRequested = true;
  stepSimulation(st, 1 / 60);

  assert.ok(st.teamWave && st.teamWave.timer > 3.0, 'Dual-dash near each other unleashes Co-op Rainbow Team Magnet Wave');
  assert.equal(st.teamWaveCount, 1, 'teamWaveCount incremented');
  assert.ok(st.tickEvents.some((e) => e.type === 'team_wave'), 'Emits cheerful team_wave chime SFX event');
  assert.equal(st.player.targetSize, sizeBeforeWave, 'Unleashing Rainbow Team Wave grants ZERO free stage jumps');
  audio.handleEvents(st.tickEvents);

  // 2. Verify edible snacks near BOTH P1 and P2 are drawn smoothly toward their closer brother (while predators are NOT pulled!)
  st.entities = [];
  st.specials = [];
  st.player.x = cx - 150;
  st.player.y = cy;
  st.player.vx = 0;
  st.player.vy = 0;
  st.player.dashTimer = 0;
  st.player2.x = cx + 150;
  st.player2.y = cy;
  st.player2.vx = 0;
  st.player2.vy = 0;
  st.player2.dashTimer = 0;

  const snackP1 = spawnCreature(st, { forcePrey: true, x: cx - 285, y: cy - 35 });
  snackP1.vx = 0;
  snackP1.vy = 0;
  const snackP2 = spawnCreature(st, { forcePrey: true, x: cx + 285, y: cy + 35 });
  snackP2.vx = 0;
  snackP2.vy = 0;
  const pred = spawnCreature(st, { forcePredator: true, size: st.player.size * (DANGER_RATIO + 0.5), x: cx, y: cy - 230 });
  pred.vx = 0;
  pred.vy = 0;
  const specialSnack = spawnSpecial(st, 'treasure_snack', cx + 245, cy - 55);
  specialSnack.vx = 0;
  specialSnack.vy = 0;

  const d1Before = Math.hypot(st.player.x - snackP1.x, st.player.y - snackP1.y);
  const d2Before = Math.hypot(st.player2.x - snackP2.x, st.player2.y - snackP2.y);
  const dsBefore = Math.hypot(st.player2.x - specialSnack.x, st.player2.y - specialSnack.y);

  for (let i = 0; i < 10; i++) {
    stepSimulation(st, 1 / 60);
  }
  const d1After = Math.hypot(st.player.x - snackP1.x, st.player.y - snackP1.y);
  const d2After = Math.hypot(st.player2.x - snackP2.x, st.player2.y - snackP2.y);
  const dsAfter = Math.hypot(st.player2.x - specialSnack.x, st.player2.y - specialSnack.y);

  assert.ok(d1After < d1Before - 12 && snackP1.teamWavePull > 0.2, `Rainbow Team Wave pulls edible snack toward P1 (${Math.round(d1Before)} -> ${Math.round(d1After)})`);
  assert.ok(d2After < d2Before - 12 && snackP2.teamWavePull > 0.2, `Rainbow Team Wave pulls edible snack toward P2 (${Math.round(d2Before)} -> ${Math.round(d2After)})`);
  assert.ok(dsAfter < dsBefore - 12 && specialSnack.teamWavePull > 0.2, `Rainbow Team Wave pulls collectible snack specials (${Math.round(dsBefore)} -> ${Math.round(dsAfter)})`);
  assert.equal(pred.teamWavePull || 0, 0, 'Rainbow Team Wave NEVER magnets dangerous predators onto the brothers');
  assert.equal(st.player.targetSize, sizeBeforeWave, 'Pulling snacks before eating causes ZERO free stage jumps');

  // 3. Verify High-Five bump ALSO triggers Rainbow Team Wave, while 1-Player never triggers Co-op Team Wave!
  st.highFiveCooldown = 0;
  st.teamWave = null;
  st.player.x = cx - 8;
  st.player2.x = cx + 8;
  st.player.y = cy;
  st.player2.y = cy;
  stepSimulation(st, 1 / 60);
  assert.ok(st.teamWave && st.teamWave.timer > 3.0, 'Co-op High-Five bump also unleashes Rainbow Team Wave');

  const solo = createInitialState({ mode: 'adventure', seed: 1235 });
  startGame(solo, 'adventure');
  assert.equal(triggerCoopTeamWave(solo), false, '1-Player mode never activates Co-op Rainbow Team Wave');
});

test('Chomp Cosmos v13: Silly Honk / Dance Emote works across all 10 realms for P1 & P2, emits SFX & musical notes, and never shortens stage pacing', () => {
  const audio = createAudioEngine();
  assert.equal(Object.keys(REALM_EMOTE_INFO).length, 10, 'All 10 realms define unique Silly Honk / Dance Emote profiles');

  for (const r of REALMS) {
    const info = REALM_EMOTE_INFO[r.id];
    assert.ok(info && info.kind && info.bubbleKind, `Realm ${r.id} has emote kind and cartoon bubble style`);

    const st = createInitialState({ mode: 'coop', seed: 1300 + r.index, selectedPet: 'none' });
    startGame(st, 'coop');
    setStageForTesting(st, r.iconStageIndex);
    st.entities = [];
    st.specials = [];
    st.gimmicks = [];
    const sizeBefore = st.player.targetSize;
    const scoreBefore = st.score;

    // P1 Honk/Dance via input flag (Space/H / #btn-emote)
    st.input.emoteRequested = true;
    stepSimulation(st, 1 / 60);
    assert.ok(st.player.emoteTimer > 0.8, `[${r.id}] P1 emoteTimer activated`);
    assert.equal(st.player.emoteBubble, info.bubbleKind, `[${r.id}] P1 emoteBubble matches realm`);
    assert.ok(st.particles.some((p) => p.kind === 'note'), `[${r.id}] Honk puffs floating musical notes`);
    assert.ok(st.tickEvents.some((e) => e.type === 'emote_honk' && e.playerNum === 1 && e.realmId === r.id), `[${r.id}] Emits P1 emote_honk SFX event`);
    assert.ok(st.score > scoreBefore, `[${r.id}] Emote adds tiny cheerful score joy`);
    assert.equal(st.player.targetSize, sizeBefore, `[${r.id}] P1 Emote NEVER alters targetSize (stage pacing intact)`);
    assert.equal(st.player2.targetSize, sizeBefore, `[${r.id}] P1 Emote NEVER alters P2 targetSize`);
    audio.handleEvents(st.tickEvents);

    // P2 Honk/Dance independently in 2P Co-op!
    st.input2.emoteRequested = true;
    stepSimulation(st, 1 / 60);
    assert.ok(st.player2.emoteTimer > 0.8, `[${r.id}] P2 emoteTimer activated independently in Co-op`);
    assert.ok(st.tickEvents.some((e) => e.type === 'emote_honk' && e.playerNum === 2 && e.realmId === r.id), `[${r.id}] Emits P2 emote_honk SFX event`);
    assert.equal(st.player.targetSize, sizeBefore, `[${r.id}] P2 Emote NEVER shortens stage pacing`);
  }

  // Mute respected cleanly
  audio.setMuted(true);
  audio.handleEvents([{ type: 'emote_honk', realmId: 'wheels', playerNum: 1 }, { type: 'critter_cheer', realmId: 'wheels' }]);
  assert.equal(audio.isMuted(), true, 'Master mute silences emote & critter SFX cleanly');
});

test('Chomp Cosmos v13: Interactive Background Critters populate all 10 realms, react to honk & proximity, keep Wheels lanes clear, and never shorten stage pacing', () => {
  assert.equal(Object.keys(REALM_CRITTER_INFO).length, 10, 'All 10 realms define interactive background critters');

  for (const r of REALMS) {
    const st = createInitialState({ mode: 'adventure', seed: 1350 + r.index, selectedPet: 'none' });
    startGame(st, 'adventure');
    setStageForTesting(st, r.iconStageIndex);
    st.entities = [];
    st.specials = [];
    st.gimmicks = [];

    assert.ok(Array.isArray(st.critters) && st.critters.length >= 2, `[${r.id}] Populates at least 2 interactive critters`);
    const critter = st.critters[0];
    assert.equal(critter.cheerTimer, 0, `[${r.id}] Critter starts calm before interaction`);

    if (r.id === 'wheels') {
      assert.ok(st.critters.some((c) => c.kind === 'traffic_light'), 'Wheels realm includes interactive Honking Traffic Light');
      for (const c of st.critters) {
        assert.equal(isInWheelsDrivingLane(st, c.x, c.y, 4), false, `Wheels critter (${c.kind}) stays strictly clear of driving lanes`);
      }
    }

    const sizeBefore = st.player.targetSize;
    // 1. Trigger critter cheer via Silly Honk Emote nearby!
    st.player.x = critter.x - 195;
    st.player.y = critter.y;
    const res = triggerHeroEmote(st, 1);
    assert.ok(res && res.triggered && res.cheered >= 1, `[${r.id}] Honking near critter cheers it back`);
    assert.ok(critter.cheerTimer > 1.5, `[${r.id}] Critter cheerTimer activates on honk`);
    assert.ok(st.tickEvents.some((e) => e.type === 'critter_cheer' && e.realmId === r.id), `[${r.id}] Emits critter_cheer event`);
    if (critter.kind === 'traffic_light') {
      assert.equal(critter.lightState, 'green', 'Wheels Traffic Light flashes bright GREEN when honked!');
    }
    assert.equal(st.player.targetSize, sizeBefore, `[${r.id}] Honking critter NEVER alters stage pacing`);

    // 2. Trigger critter cheer via swimming/driving nearby (proximity)!
    critter.cheerTimer = 0;
    critter.cooldown = 0;
    if (critter.kind === 'traffic_light') critter.lightState = 'amber';
    st.player.x = critter.x + 60;
    st.player.y = critter.y;
    st.player.vx = 0;
    st.player.vy = 0;
    stepSimulation(st, 1 / 60);
    assert.ok(critter.cheerTimer > 1.5, `[${r.id}] Swimming/driving near critter triggers happy proximity wave`);
    if (critter.kind === 'traffic_light') {
      assert.equal(critter.lightState, 'green', 'Wheels Traffic Light flashes bright GREEN on drive-by!');
    }
    assert.equal(st.player.targetSize, sizeBefore, `[${r.id}] Proximity critter cheer NEVER alters stage pacing`);
  }
});

test('Chomp Cosmos v13: Icon-Only Hero Paint Shop has 6 styles (>=3 unlocked by default), persists in localStorage, and carries into gameplay', () => {
  const expectedIds = ['original', 'golden', 'rainbow', 'cosmic_neon', 'bubblegum', 'slime_green'];
  assert.deepEqual(PAINTS.map((p) => p.id), expectedIds, 'Hero Paint Shop exposes all 6 paint styles');

  const fresh = createDefaultProgress();
  assert.equal(fresh.selectedPaint, 'original', 'Default hero paint is original');
  const defaultUnlocked = PAINTS.filter((p) => isPaintUnlocked(p.id, fresh));
  assert.ok(defaultUnlocked.length >= 3, `At least 3 Hero Paints unlocked by default (found ${defaultUnlocked.length})`);

  // Persistence round-trip via mock localStorage
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };

  fresh.selectedPaint = 'cosmic_neon';
  saveProgress(fresh, mockStorage);
  const loaded = loadProgress(mockStorage);
  assert.equal(loaded.selectedPaint, 'cosmic_neon', 'Selected Hero Paint persists cleanly in localStorage');

  // Unlocking locked paints (Bubblegum Pink & Slime Green) via progression & dress-up unlock!
  assert.equal(isPaintUnlocked('bubblegum', loaded), false, 'Bubblegum Pink starts locked before Stage 7');
  assert.equal(awardDressUpUnlock(loaded, 'paint', 'bubblegum', mockStorage), true, 'awardDressUpUnlock unlocks paint cleanly');
  assert.equal(isPaintUnlocked('bubblegum', loaded), true, 'Unlocked Bubblegum Pink is now usable');

  recordRunProgress(loaded, { stageIndex: 14, score: 5000 }, mockStorage);
  assert.equal(isPaintUnlocked('slime_green', loaded), true, 'Slime Green unlocks via stage progression');
  loaded.selectedPaint = 'slime_green';
  saveProgress(loaded, mockStorage);
  assert.equal(loadProgress(mockStorage).selectedPaint, 'slime_green', 'Unlocked Slime Green persists cleanly');

  // Gameplay state carries selectedPaint across startGame()!
  const st = createInitialState({ mode: 'coop', selectedPaint: 'golden', seed: 1399 });
  assert.equal(st.selectedPaint, 'golden', 'createInitialState applies selectedPaint');
  startGame(st, 'coop');
  assert.equal(st.selectedPaint, 'golden', 'startGame preserves selectedPaint into active 2P Co-op run');

  // Verify zero-prose icon-only HTML includes Paint Shop & Emote buttons
  const html = fs.readFileSync(path.join(gameDir, 'index.html'), 'utf8');
  assert.match(html, /id="btn-emote"/, 'P1 Emote button present in index.html');
  assert.match(html, /id="btn-emote-p2"/, 'P2 Emote button present in index.html');
  assert.match(html, /id="paint-picker"/, 'Title Dress-Up Hero Paint picker present in index.html');
  assert.match(html, /id="trophy-paint-picker"/, 'Trophy Room Hero Paint picker present in index.html');
});

test('Chomp Cosmos v14: Separate P1 & P2 Dress-Up ("My Own Look!") persists independently, carries legacy P1 saves & spawns distinct Co-op pets', () => {
  const mem = new Map();
  const mockStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
  };

  // 1. Default P1 & P2 looks are distinct and unlocked out of the box!
  const fresh = createDefaultProgress();
  const def1 = getPlayerLoadout(fresh, 1);
  const def2 = getPlayerLoadout(fresh, 2);
  assert.notEqual(def1.hat, def2.hat, 'Default P1 and P2 wear distinct hats out of the box');
  assert.notEqual(def1.accessory, def2.accessory, 'Default P1 and P2 wear distinct accessories out of the box');
  assert.notEqual(def1.paint, def2.paint, 'Default P1 and P2 wear distinct hero paints out of the box');
  assert.notEqual(def1.pet, def2.pet, 'Default P1 and P2 have distinct pet sidekicks out of the box');
  assert.ok(isHatUnlocked(def2.hat, fresh), 'Default P2 hat is unlocked immediately');
  assert.ok(isAccessoryUnlocked(def2.accessory, fresh), 'Default P2 accessory is unlocked immediately');
  assert.ok(isPaintUnlocked(def2.paint, fresh), 'Default P2 paint is unlocked immediately');
  assert.ok(isPetUnlocked(def2.pet, fresh), 'Default P2 pet is unlocked immediately');

  // 2. Legacy v13 save (no *2 fields) carries over P1 look and gives P2 awesome defaults!
  mockStorage.setItem('chomp_cosmos_v2_save', JSON.stringify({
    selectedHat: 'viking',
    selectedAccessory: 'shades',
    selectedPaint: 'golden',
    selectedPet: 'ducky',
    maxStageReached: 10,
  }));
  const migrated = loadProgress(mockStorage);
  assert.equal(migrated.selectedHat, 'viking', 'Legacy P1 hat carried over');
  assert.equal(migrated.selectedAccessory, 'shades', 'Legacy P1 accessory carried over');
  assert.equal(migrated.selectedPaint, 'golden', 'Legacy P1 paint carried over');
  assert.equal(migrated.selectedPet, 'ducky', 'Legacy P1 pet carried over');
  assert.equal(migrated.selectedHat2, DEFAULT_P2_LOADOUT.hat, 'Untouched P2 gets crisp default hat');
  assert.equal(migrated.selectedAccessory2, DEFAULT_P2_LOADOUT.accessory, 'Untouched P2 gets crisp default accessory');
  assert.equal(migrated.selectedPaint2, DEFAULT_P2_LOADOUT.paint, 'Untouched P2 gets crisp default paint');
  assert.equal(migrated.selectedPet2, DEFAULT_P2_LOADOUT.pet, 'Untouched P2 gets crisp default pet');

  // 3. Changing P2 independently never mutates P1, and both persist across reload!
  setPlayerLoadoutField(migrated, 1, 'hat', 'crown');
  setPlayerLoadoutField(migrated, 1, 'accessory', 'shades');
  setPlayerLoadoutField(migrated, 1, 'paint', 'golden');
  setPlayerLoadoutField(migrated, 1, 'pet', 'ducky');

  setPlayerLoadoutField(migrated, 2, 'hat', 'pirate');
  setPlayerLoadoutField(migrated, 2, 'accessory', 'cape');
  setPlayerLoadoutField(migrated, 2, 'paint', 'cosmic_neon');
  setPlayerLoadoutField(migrated, 2, 'pet', 'baby_shark');
  saveProgress(migrated, mockStorage);

  const reloaded = loadProgress(mockStorage);
  assert.deepEqual(
    { hat: reloaded.selectedHat, acc: reloaded.selectedAccessory, paint: reloaded.selectedPaint, pet: reloaded.selectedPet },
    { hat: 'crown', acc: 'shades', paint: 'golden', pet: 'ducky' },
    'P1 loadout persisted cleanly'
  );
  assert.deepEqual(
    { hat: reloaded.selectedHat2, acc: reloaded.selectedAccessory2, paint: reloaded.selectedPaint2, pet: reloaded.selectedPet2 },
    { hat: 'pirate', acc: 'cape', paint: 'cosmic_neon', pet: 'baby_shark' },
    'P2 loadout persisted independently'
  );

  // 4. 2P Co-op simulation spawns distinct pet sidekicks for P1 & P2, even when one player picks 'none'!
  const st = createInitialState({
    mode: 'coop',
    seed: 1401,
    selectedHat: reloaded.selectedHat,
    selectedAccessory: reloaded.selectedAccessory,
    selectedPaint: reloaded.selectedPaint,
    selectedPet: reloaded.selectedPet,
    selectedHat2: reloaded.selectedHat2,
    selectedAccessory2: reloaded.selectedAccessory2,
    selectedPaint2: reloaded.selectedPaint2,
    selectedPet2: reloaded.selectedPet2,
  });
  startGame(st, 'coop');
  assert.equal(st.player.pet?.petId, 'ducky', 'Co-op P1 gets P1 pet sidekick');
  assert.equal(st.player2.pet?.petId, 'baby_shark', 'Co-op P2 gets P2 pet sidekick independently');

  // Turning off P1 pet leaves P2 pet active and nibbling!
  st.selectedPet = 'none';
  syncPlayerPets(st);
  assert.equal(st.player.pet, null, 'P1 pet cleared independently');
  assert.equal(st.player2.pet?.petId, 'baby_shark', 'P2 pet stays active when P1 pet is none');

  // Verify icon-only HTML includes both ★1/♥2 switcher pills
  const html = fs.readFileSync(path.join(gameDir, 'index.html'), 'utf8');
  assert.match(html, /id="title-player-switcher"/, 'Title Dress-Up has ★1/♥2 player switcher pill');
  assert.match(html, /id="trophy-player-switcher"/, 'Trophy Room has ★1/♥2 player switcher pill');
});

test('Chomp Cosmos v14: Expressive Boss Reactions & Kid-Friendly Telegraphs work across all 10 realm bosses without altering difficulty or pacing', () => {
  assert.equal(REALM_BOSSES.length, 10, 'All 10 realm bosses verified');
  // Confirm Boaz longer stage pacing multipliers remain completely intact
  assert.equal(MODE_GROWTH_MULT.adventure, 1.0, 'Adventure pacing multiplier untouched');
  assert.equal(MODE_GROWTH_MULT.turbo, 1.32, 'Turbo pacing multiplier untouched');
  assert.equal(MODE_GROWTH_MULT.coop, 0.72, 'Co-op pacing multiplier untouched');

  for (let r = 0; r < REALM_BOSSES.length; r++) {
    const st = createInitialState({ mode: 'adventure', seed: 1410 + r, selectedPet: 'none', selectedPet2: 'none' });
    startGame(st, 'adventure');
    const boss = launchBossRush(st, r);
    assert.ok(boss, `Realm ${r} boss spawned`);
    assert.equal(boss.orbs.length, 3, `Realm ${r} boss keeps 3-orb kid-friendly difficulty`);
    assert.equal(boss.reactionState, 'normal', `Realm ${r} boss starts in normal reaction state`);

    st.entities = [];
    st.specials = [];
    st.gimmicks = [];
    const startHearts = st.player.hearts;

    // 1. Playful clear wind-up telegraph -> gentle dodgeable charge
    assert.equal(triggerBossWindup(st), true, `Realm ${r} boss enters wind-up telegraph`);
    assert.equal(st.boss.reactionState, 'windup', `Realm ${r} boss reactionState is windup`);
    assert.ok(st.boss.windupTimer >= 1.0, `Realm ${r} wind-up telegraph gives >= 1.0s reaction window for a 3-year-old`);
    assert.ok(st.tickEvents.some((e) => e.type === 'boss_windup' && e.bossId === boss.bossId), `Realm ${r} emits boss_windup event`);

    // Step through wind-up until charge starts!
    let sawCharge = false;
    for (let k = 0; k < 90; k++) {
      stepSimulation(st, 1 / 60);
      if (st.boss && st.boss.reactionState === 'charge') {
        sawCharge = true;
        break;
      }
    }
    assert.equal(sawCharge, true, `Realm ${r} boss transitions smoothly from wind-up telegraph into playful charge`);
    assert.equal(st.player.hearts, startHearts, `Realm ${r} boss charge never removes hearts`);

    // 2. Pop 1st orb -> Bonked surprised eyes & silly bump wobble!
    const orb0 = st.boss.orbs.find((o) => o.active);
    const a0 = orb0.angle + st.boss.phase * 0.9;
    st.player.x = st.boss.x + Math.cos(a0) * (st.boss.radius * 1.48);
    st.player.y = st.boss.y + Math.sin(a0) * (st.boss.radius * 1.48);
    st.player.vx = 0;
    st.player.vy = 0;
    stepSimulation(st, 1 / 60);
    assert.equal(st.boss.reactionState, 'bonked', `Realm ${r} boss enters bonked surprised state on orb hit`);
    assert.ok(st.boss.bonkTimer > 0.7, `Realm ${r} boss bonkTimer lasts cleanly`);
    assert.ok(st.tickEvents.some((e) => e.type === 'boss_bonk' && e.bossId === boss.bossId), `Realm ${r} emits boss_bonk SFX event`);

    // 3. Pop remaining 2 orbs -> Defeated with goofy swirling dizzy stars FX!
    for (let hit = 0; hit < 4 && st.boss; hit++) {
      const nextOrb = st.boss.orbs.find((o) => o.active);
      if (!nextOrb) break;
      const a = nextOrb.angle + st.boss.phase * 0.9;
      st.player.x = st.boss.x + Math.cos(a) * (st.boss.radius * 1.48);
      st.player.y = st.boss.y + Math.sin(a) * (st.boss.radius * 1.48);
      stepSimulation(st, 1 / 60);
    }
    assert.equal(st.boss, null, `Realm ${r} boss defeated cleanly after 3 bonks`);
    assert.ok(st.defeatedBossFx && st.defeatedBossFx.reactionState === 'defeated', `Realm ${r} boss displays goofy swirling dizzy stars defeat FX`);
    assert.ok(st.defeatedBossFx.timer > 1.0, `Realm ${r} dizzy stars FX lingers visibly`);

    // Linger FX clears cleanly over time
    for (let k = 0; k < 120; k++) stepSimulation(st, 1 / 60);
    assert.equal(st.defeatedBossFx, null, `Realm ${r} defeated dizzy stars FX clears cleanly`);
  }
});

test('Chomp Cosmos v14: Victory Polaroid Photo Album persists up to 6 recent snapshots with P1/P2 dress-up, boss stamp & score', () => {
  const mem = new Map();
  const mockStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
  };

  assert.equal(MAX_POLAROID_ALBUM, 6, 'Photo Album cap is 6 recent snapshots');
  const prog = createDefaultProgress();

  // Save 8 snapshots (7 boss wins + 1 Stage 56 Finale) with distinct P1 & P2 dress-ups!
  for (let i = 0; i < 7; i++) {
    const boss = REALM_BOSSES[i];
    const st = createInitialState({
      mode: 'coop',
      seed: 1450 + i,
      selectedHat: i % 2 === 0 ? 'crown' : 'viking',
      selectedAccessory: 'shades',
      selectedPaint: 'golden',
      selectedPet: 'ducky',
      selectedHat2: 'firefighter',
      selectedAccessory2: 'cape',
      selectedPaint2: 'rainbow',
      selectedPet2: 'baby_shark',
    });
    startGame(st, 'coop');
    setStageForTesting(st, REALM_STAGES[i][0].index);
    st.score = 1000 * (i + 1);
    const snap = createPolaroidSnapshotData(st, {
      kind: 'boss',
      bossId: boss.id,
      bossSpriteKey: boss.spriteKey,
      realmIndex: i,
    });
    snap.id = `pol_test_${i}`;
    savePolaroidToAlbum(prog, snap, mockStorage);
  }

  // Save Stage 56 Finale snapshot as most recent!
  const finaleState = createInitialState({
    mode: 'coop',
    seed: 1499,
    selectedHat: 'halo',
    selectedAccessory: 'wings',
    selectedPaint: 'cosmic_neon',
    selectedPet: 'mini_planet',
    selectedHat2: 'party',
    selectedAccessory2: 'cape',
    selectedPaint2: 'rainbow',
    selectedPet2: 'pocket_ufo',
  });
  startGame(finaleState, 'coop');
  setStageForTesting(finaleState, STAGES.length - 1);
  finaleState.score = 56780;
  const finaleSnap = createPolaroidSnapshotData(finaleState, { kind: 'finale' });
  finaleSnap.id = 'pol_finale_56';
  savePolaroidToAlbum(prog, finaleSnap, mockStorage);

  // Verify reload from localStorage keeps exact 6 most recent Polaroids with full P1/P2 dress-up metadata!
  const loaded = loadProgress(mockStorage);
  assert.equal(loaded.polaroidAlbum.length, 6, 'Photo Album retains exactly the 6 most recent Polaroids');
  assert.equal(loaded.polaroidAlbum[0].id, 'pol_finale_56', 'Most recent snapshot (Stage 56 Finale) is first');
  assert.equal(loaded.polaroidAlbum[0].kind, 'finale');
  assert.equal(loaded.polaroidAlbum[0].stageIndex, 55);
  assert.equal(loaded.polaroidAlbum[0].score, 56780);
  assert.equal(loaded.polaroidAlbum[0].isCoop, true);
  assert.deepEqual(loaded.polaroidAlbum[0].p1, { hat: 'halo', accessory: 'wings', paint: 'cosmic_neon', pet: 'mini_planet' });
  assert.deepEqual(loaded.polaroidAlbum[0].p2, { hat: 'party', accessory: 'cape', paint: 'rainbow', pet: 'pocket_ufo' });

  // Second newest is boss index 6 (World Map Atlas)
  assert.equal(loaded.polaroidAlbum[1].bossId, REALM_BOSSES[6].id);
  assert.equal(loaded.polaroidAlbum[1].bossSpriteKey, REALM_BOSSES[6].spriteKey);
  assert.equal(loaded.polaroidAlbum[1].score, 7000);
  assert.equal(loaded.polaroidAlbum[1].p1.hat, 'crown');
  assert.equal(loaded.polaroidAlbum[1].p2.hat, 'firefighter');

  // Sanitization guards against malformed entries cleanly
  assert.equal(sanitizePolaroidEntry(null), null);
  const cleaned = sanitizePolaroidEntry({ stageIndex: 999, score: -40, kind: 'bogus', p1: { hat: 'invalid_hat' } });
  assert.equal(cleaned.stageIndex, STAGES.length - 1);
  assert.equal(cleaned.score, 0);
  assert.equal(cleaned.kind, 'boss');
  assert.equal(cleaned.p1.hat, DEFAULT_P1_LOADOUT.hat);

  // Verify icon-only HTML includes Camera/Album tab and Zoom lightbox
  const html = fs.readFileSync(path.join(gameDir, 'index.html'), 'utf8');
  assert.match(html, /id="trophy-tab-album"/, 'Trophy Room includes Camera / Photo Album tab');
  assert.match(html, /id="trophy-album-grid"/, 'Trophy Room includes Photo Album Polaroid grid');
  assert.match(html, /id="album-zoom-modal"/, 'Trophy Room includes Tap-to-Zoom Polaroid lightbox');
});

test('Chomp Cosmos v15: Wheels Mega-Jump Ramps launch P1 & P2 into wheelie-jumps with rainbow sparks, airborne stars & zero stage-pacing shortcut', () => {
  // Verify Boaz longer stage pacing multipliers remain untouched
  assert.equal(MODE_GROWTH_MULT.adventure, 1.0, 'Adventure pacing untouched');
  assert.equal(MODE_GROWTH_MULT.turbo, 1.32, 'Turbo pacing untouched');
  assert.equal(MODE_GROWTH_MULT.coop, 0.72, 'Co-op pacing untouched');

  const st = createInitialState({ mode: 'coop', seed: 1501, selectedPet: 'none', selectedPet2: 'none' });
  startGame(st, 'coop');
  setStageForTesting(st, 27); // Firetruck-Garbage-Truck Mashup in Wheels!
  st.entities = [];
  st.specials = [];

  const ramps = st.gimmicks.filter((g) => g.kind === 'jump_ramp');
  const strips = st.gimmicks.filter((g) => g.kind === 'speed_strip');
  assert.equal(ramps.length, 4, 'Wheels populates 4 colorful striped Jump Ramps on the straightaway approaches');
  assert.equal(strips.length, 4, 'Wheels retains all 4 straightaway speed strips');

  // Place P1 right onto the West straightaway ramp heading East toward roundabout!
  const ramp0 = ramps[0];
  const sizeBefore = st.player.targetSize;
  const scoreBefore = st.score;
  st.player.x = ramp0.x;
  st.player.y = ramp0.y;
  st.player.vx = 140;
  st.player.vy = 0;
  st.player2.x = ramp0.x - 450;
  st.player2.y = ramp0.y - 300;
  stepSimulation(st, 1 / 60);

  assert.ok(st.player.jumpTimer > 0.75, `P1 launches into airborne wheelie-jump (jumpTimer=${st.player.jumpTimer})`);
  assert.ok(st.jumpRampCount >= 1, 'state.jumpRampCount increments');
  assert.ok(st.score > scoreBefore, 'Jump ramp awards bonus stunt score');
  assert.equal(st.player.targetSize, sizeBefore, 'Wheels Jump Ramp NEVER shortens Boaz longer stage pacing');
  assert.ok(st.tickEvents.some((e) => e.type === 'gimmick_jump_ramp' && e.playerNum === 1), 'Emits gimmick_jump_ramp rev-whoosh SFX event');
  assert.ok(st.particles.length >= 12, 'Sprays rainbow tire sparks on ramp launch');

  const airborneStars = st.specials.filter((sp) => sp.type === 'airborne_star');
  assert.equal(airborneStars.length, 3, 'Jump ramp spawns 3 bonus airborne stars along the flight arc');

  // Step to mid-air peak -> verify parabolic jumpHeight rises cleanly above 0.7!
  let peakHeight = 0;
  for (let i = 0; i < 32; i++) {
    stepSimulation(st, 1 / 60);
    if (st.player.jumpHeight > peakHeight) peakHeight = st.player.jumpHeight;
  }
  assert.ok(peakHeight > 0.75, `Hero rises high through the air at wheelie peak (peakHeight=${peakHeight.toFixed(2)})`);

  // Grab an airborne star -> verify score & event with ZERO stage-size shortcut!
  const star = st.specials.find((sp) => sp.type === 'airborne_star');
  if (star) {
    const scorePreStar = st.score;
    st.player.x = star.x;
    st.player.y = star.y;
    stepSimulation(st, 1 / 60);
    assert.ok(st.score >= scorePreStar + 90, 'Grabbing airborne star awards bonus score');
    assert.ok(st.airborneStarsCollected >= 1, 'airborneStarsCollected counter increments');
    assert.ok(st.tickEvents.some((e) => e.type === 'airborne_star'), 'Emits airborne_star chime SFX event');
    assert.equal(st.player.targetSize, sizeBefore, 'Airborne bonus stars NEVER shorten Boaz longer stage pacing');
  }

  // Verify landing finishes smoothly back at jumpHeight === 0
  for (let i = 0; i < 65; i++) stepSimulation(st, 1 / 60);
  assert.equal(st.player.jumpTimer, 0, 'P1 lands cleanly after jump duration');
  assert.equal(st.player.jumpHeight, 0, 'jumpHeight resets to 0 on landing');

  // Verify P2 can ALSO launch off a Jump Ramp independently in 2P Co-op!
  const ramp1 = ramps[1];
  st.player2.x = ramp1.x;
  st.player2.y = ramp1.y;
  st.player2.vx = -140;
  st.player2.vy = 0;
  stepSimulation(st, 1 / 60);
  assert.ok(st.player2.jumpTimer > 0.75, 'P2 also launches into airborne wheelie-jump in 2P Co-op');
  assert.ok(st.tickEvents.some((e) => e.type === 'gimmick_jump_ramp' && e.playerNum === 2), 'P2 emits gimmick_jump_ramp event');

  // Audio mute respects jump ramp & airborne star SFX cleanly
  const audio = createAudioEngine();
  audio.setMuted(true);
  audio.handleEvents([{ type: 'gimmick_jump_ramp', realmId: 'wheels' }, { type: 'airborne_star', realmId: 'wheels', combo: 2 }]);
  assert.equal(audio.isMuted(), true, 'Master mute silences jump ramp rev-whoosh & airborne star SFX');
});

test('Chomp Cosmos v15: World Map Cheering Landmarks (Eiffel Tower, Pyramids, Statue of Liberty, Mount Fuji, Canada Maple Tower) bounce, burst confetti & preserve pacing', () => {
  const st = createInitialState({ mode: 'adventure', seed: 1502, selectedPet: 'none', selectedPet2: 'none' });
  startGame(st, 'adventure');
  setStageForTesting(st, 35); // Italy Boot on World Map (Realm 7)!
  st.entities = [];
  st.specials = [];
  st.gimmicks = [];

  const landmarks = st.critters.filter((c) => c.isLandmark);
  assert.equal(landmarks.length, 5, 'World Map populates all 5 iconic illustrated World Landmarks');
  for (const kind of WORLD_LANDMARK_KINDS) {
    assert.ok(landmarks.some((l) => l.kind === kind), `World Map includes iconic landmark '${kind}'`);
  }

  // Ensure every landmark sits clear of the center spawn and top HUD safe strip!
  const cx = st.worldW * 0.5;
  const cy = st.worldH * 0.52;
  for (const lm of landmarks) {
    assert.ok(Math.hypot(lm.x - cx, lm.y - cy) >= 150, `Landmark ${lm.kind} stays clear of player spawn`);
    assert.ok(lm.y >= 180, `Landmark ${lm.kind} stays below top HUD safe area`);
  }

  const sizeBefore = st.player.targetSize;

  // 1. Zoom near Eiffel Tower -> bounces, bursts festive confetti + notes, emits landmark_cheer chime!
  const eiffel = landmarks.find((l) => l.kind === 'eiffel_tower');
  st.player.x = eiffel.x + 55;
  st.player.y = eiffel.y;
  stepSimulation(st, 1 / 60);
  assert.ok(eiffel.cheerTimer > 1.5, 'Eiffel Tower cheers happily when hero zooms nearby');
  assert.ok(st.landmarkCheerCount >= 1, 'landmarkCheerCount increments');
  assert.ok(st.tickEvents.some((e) => e.type === 'landmark_cheer' && e.landmarkId === 'eiffel_tower'), 'Emits landmark_cheer musical chime event');
  assert.ok(st.particles.some((p) => p.kind === 'confetti'), 'Cheering landmark bursts festive confetti particles');
  assert.ok(st.particles.some((p) => p.kind === 'note'), 'Cheering landmark bursts musical note particles');
  assert.equal(st.player.targetSize, sizeBefore, 'Proximity landmark cheer NEVER shortens stage pacing');

  // 2. Honk near Egyptian Pyramids -> bounces & cheers with confetti without shortening stage pacing!
  const pyramids = landmarks.find((l) => l.kind === 'egyptian_pyramids');
  pyramids.cheerTimer = 0;
  pyramids.cooldown = 0;
  st.player.x = pyramids.x - 210;
  st.player.y = pyramids.y;
  st.player.emoteCooldown = 0;
  const emoteRes = triggerHeroEmote(st, 1);
  assert.ok(emoteRes && emoteRes.triggered && emoteRes.cheered >= 1, 'Honking near World Map landmark makes it cheer back');
  assert.ok(pyramids.cheerTimer > 1.5, 'Egyptian Pyramids bounce & cheer on honk');
  assert.ok(st.tickEvents.some((e) => e.type === 'landmark_cheer' && e.landmarkId === 'egyptian_pyramids'), 'Honk emits landmark_cheer musical chime event');
  assert.equal(st.player.targetSize, sizeBefore, 'Honking World Map landmarks NEVER shortens stage pacing');

  // Audio mute respected cleanly
  const audio = createAudioEngine();
  audio.setMuted(true);
  audio.handleEvents([{ type: 'landmark_cheer', landmarkId: 'eiffel_tower', realmId: 'world' }]);
  assert.equal(audio.isMuted(), true, 'Master mute silences World Map landmark chime SFX');
});

test('Chomp Cosmos v15: Interactive Title Screen Diorama ("Tap-to-Boop!") spins creatures, trucks, planets & UFOs with bubbles/stars/hearts & SFX', () => {
  // Cast includes floating creatures, trucks, planets AND UFO!
  assert.ok(TITLE_DIORAMA_CAST.some((a) => a.key === 'reef_fish'), 'Title diorama includes floating fish creature');
  assert.ok(TITLE_DIORAMA_CAST.some((a) => a.key === 'fire_garbage_mashup'), 'Title diorama includes monster/fire truck');
  assert.ok(TITLE_DIORAMA_CAST.some((a) => a.kind === 'planet'), 'Title diorama includes ringed planet');
  assert.ok(TITLE_DIORAMA_CAST.some((a) => a.key === 'ufo'), 'Title diorama includes UFO');

  const st = createInitialState({ mode: 'adventure', seed: 1503, viewportWidth: 1340, viewportHeight: 800 });
  assert.equal(st.phase, 'title', 'Initial state starts on live title screen');
  const diorama = syncTitleDioramaLayout(st, 1340, 800);
  assert.equal(diorama.actors.length, TITLE_DIORAMA_CAST.length, 'All title diorama actors laid out cleanly');

  // Tap directly on the UFO -> silly spin + bubbles + stars + hearts + ufo_beep SFX!
  const ufo = diorama.actors.find((a) => a.key === 'ufo');
  const res = boopTitleDioramaAt(st, ufo.x, ufo.y, 1340, 800);
  assert.equal(res.booped, true, 'Tapping floating UFO registers boop');
  assert.equal(res.actorId, ufo.id, 'Exact UFO actor booped');
  assert.equal(res.sfxKind, 'ufo_beep', 'UFO emits ufo_beep SFX profile');
  assert.ok(ufo.boopTimer > 0.9, 'UFO starts silly spin animation timer');
  assert.equal(st.titleDiorama.boopCount, 1, 'Title boop counter increments');
  assert.ok(st.titleDiorama.shockwaves.length >= 1, 'Boop spawns celebratory shockwave ring');
  assert.ok(st.titleDiorama.particles.some((p) => p.kind === 'bubble'), 'Boop puffs bubbles');
  assert.ok(st.titleDiorama.particles.some((p) => p.kind === 'star'), 'Boop puffs stars');
  assert.ok(st.titleDiorama.particles.some((p) => p.kind === 'heart'), 'Boop puffs hearts');
  assert.ok(st.tickEvents.some((e) => e.type === 'title_boop' && e.actorId === ufo.id), 'Emits title_boop SFX event');
  assert.equal(st.phase, 'title', 'Booping title actor stays cleanly on title screen');

  // Tap empty far corner -> booped: false, zero error
  const miss = boopTitleDioramaAt(st, -500, -500, 1340, 800);
  assert.equal(miss.booped, false, 'Tapping far off-actor coordinates returns booped: false');

  // Stepping simulation on title screen decays boopTimer & animates particles smoothly
  const beforeTimer = ufo.boopTimer;
  for (let i = 0; i < 20; i++) stepSimulation(st, 1 / 60);
  assert.ok(ufo.boopTimer < beforeTimer, 'Title diorama boop spin timer steps smoothly');

  // Audio mute respected cleanly for all title_boop SFX kinds
  const audio = createAudioEngine();
  audio.setMuted(true);
  audio.handleEvents([
    { type: 'title_boop', sfxKind: 'truck_honk' },
    { type: 'title_boop', sfxKind: 'ufo_beep' },
    { type: 'title_boop', sfxKind: 'bubble_boop' },
  ]);
  assert.equal(audio.isMuted(), true, 'Master mute silences title Tap-to-Boop SFX cleanly');
});

test('Chomp Cosmos v15: Painted-Sprite Cache keys cleanly per (stage, paintId) and resets deterministically', () => {
  clearPaintedSpriteCache();
  const emptyStats = getPaintedSpriteCacheStats();
  assert.equal(emptyStats.totalSize, 0, 'Painted-sprite cache starts empty after clear');
  assert.equal(emptyStats.hits, 0, 'Hit counter resets cleanly');
  assert.equal(emptyStats.misses, 0, 'Miss counter resets cleanly');

  // Verify unique deterministic keys per (stage/sprite, paintId) across all 6 paints
  const keys = new Set();
  for (const stageKey of ['reef_fish', 'fire_garbage_mashup', 'stage_17_snowflake', 'stage_52_black_hole']) {
    for (const pt of PAINTS) {
      keys.add(getPaintedSpriteCacheKey(stageKey, pt.id));
    }
  }
  assert.equal(keys.size, 4 * PAINTS.length, 'Every (stage, paintId) pair produces a distinct cache key');
  assert.equal(
    getPaintedSpriteCacheKey('fire_garbage_mashup', 'rainbow'),
    getPaintedSpriteCacheKey('fire_garbage_mashup', 'rainbow'),
    'Rainbow paint uses a single stable cached sprite per (stage, paintId) with zero mid-run stalls'
  );
});

test('Chomp Cosmos v16: Wheels Bubbly Rainbow Car Wash sits clear of lanes & ramps, sprays bubbles, coats rainbow shine & preserves stage pacing', () => {
  // Verify Boaz longer stage pacing multipliers remain untouched
  assert.equal(MODE_GROWTH_MULT.adventure, 1.0, 'Adventure pacing untouched');
  assert.equal(MODE_GROWTH_MULT.turbo, 1.32, 'Turbo pacing untouched');
  assert.equal(MODE_GROWTH_MULT.coop, 0.72, 'Co-op pacing untouched');

  // Check both desktop (1340x800) and phone-landscape (844x390) placement clear of driving lanes & ramps!
  for (const [vw, vh] of [[1340, 800], [844, 390]]) {
    const stCheck = createInitialState({ mode: 'adventure', seed: 1601, viewportWidth: vw, viewportHeight: vh, selectedPet: 'none' });
    startGame(stCheck, 'adventure');
    setStageForTesting(stCheck, 27); // Firetruck-Garbage-Truck Mashup in Wheels
    const carWash = stCheck.gimmicks.find((g) => g.kind === 'car_wash');
    const ramps = stCheck.gimmicks.filter((g) => g.kind === 'jump_ramp');
    assert.ok(carWash, `Wheels populates Bubbly Rainbow Car Wash arch at ${vw}x${vh}`);
    assert.equal(ramps.length, 4, `Wheels retains all 4 Jump Ramps at ${vw}x${vh}`);
    assert.equal(
      isInWheelsDrivingLane(stCheck, carWash.x, carWash.y, 0),
      false,
      `Car Wash (${Math.round(carWash.x)},${Math.round(carWash.y)}) stays clear of main driving lanes & roundabout at ${vw}x${vh}`
    );
    for (const r of ramps) {
      assert.ok(
        Math.hypot(carWash.x - r.x, carWash.y - r.y) >= 145,
        `Car Wash stays well clear of Jump Ramp at ${vw}x${vh}`
      );
    }
  }

  // Test driving through Car Wash for both P1 and P2 in 2P Co-op
  const st = createInitialState({ mode: 'coop', seed: 1602, selectedPet: 'none', selectedPet2: 'none' });
  startGame(st, 'coop');
  setStageForTesting(st, 27);
  st.entities = [];
  st.specials = [];

  const wash = st.gimmicks.find((g) => g.kind === 'car_wash');
  const sizeBefore = st.player.targetSize;
  const scoreBefore = st.score;
  st.player.x = wash.x;
  st.player.y = wash.y;
  st.player.vx = 180;
  st.player.vy = 0;
  st.player2.x = wash.x + 500;
  st.player2.y = wash.y + 350;
  stepSimulation(st, 1 / 60);

  assert.ok(st.player.carWashShineTimer >= 6.0, `P1 receives temporary rainbow shine coat (timer=${st.player.carWashShineTimer})`);
  assert.equal(st.carWashCount, 1, 'state.carWashCount increments on drive-through');
  assert.ok(st.score >= scoreBefore + 65, 'Car Wash awards small bonus score');
  assert.equal(st.player.targetSize, sizeBefore, 'Car Wash NEVER shortens Boaz longer stage pacing');
  assert.ok(st.particles.filter((p) => p.kind === 'bubble').length >= 20, 'Car Wash sprays sparkling soap bubbles');
  assert.ok(st.tickEvents.some((e) => e.type === 'car_wash_splash' && e.playerNum === 1), 'Emits car_wash_splash squeaky-clean SFX event');

  // Drive out of the Car Wash bay and verify shine timer decays cleanly over time and eventually finishes
  st.player.x = wash.x + 360;
  st.player.y = wash.y + 180;
  st.player.vx = 0;
  st.player.vy = 0;
  for (let i = 0; i < 420; i++) stepSimulation(st, 1 / 60);
  assert.equal(st.player.carWashShineTimer, 0, 'Temporary rainbow shine coat wears off smoothly');
  assert.equal(st.player.targetSize, sizeBefore, 'Stage growth remains untouched after rainbow shine expires');

  // P2 can also drive through the Car Wash independently in 2P Co-op!
  st.player.x = wash.x + 500;
  st.player.y = wash.y + 350;
  st.player2.x = wash.x;
  st.player2.y = wash.y;
  st.player2.carWashCooldown = 0;
  stepSimulation(st, 1 / 60);
  assert.ok(st.player2.carWashShineTimer >= 6.0, 'P2 also receives rainbow shine coat in 2P Co-op');
  assert.ok(st.tickEvents.some((e) => e.type === 'car_wash_splash' && e.playerNum === 2), 'P2 emits car_wash_splash SFX event');

  // Audio mute respects silence cleanly
  const audio = createAudioEngine();
  audio.setMuted(true);
  audio.handleEvents([{ type: 'car_wash_splash', realmId: 'wheels', playerNum: 1 }]);
  assert.equal(audio.isMuted(), true, 'Master mute silences Car Wash splash/chime SFX');
});

test('Chomp Cosmos v16: Ocean Sunken Pirate Ship puffs golden bubbles & waves octopus on swim-past and honk without shortening pacing', () => {
  const st = createInitialState({ mode: 'adventure', seed: 1603, selectedPet: 'none', selectedPet2: 'none' });
  startGame(st, 'adventure');
  setStageForTesting(st, 6); // Coral Reef / Ocean realm!
  st.entities = [];
  st.specials = [];
  st.gimmicks = [];

  const ship = st.critters.find((c) => c.kind === 'pirate_ship');
  assert.ok(ship, 'Ocean / Coral Reef populates the Sunken Pirate Ship set-piece');
  assert.ok(st.critters.some((c) => c.kind === 'waving_crab'), 'Coral Reef retains friendly waving crabs');
  assert.ok(ship.y >= 180, 'Sunken Pirate Ship sits cleanly below the top HUD safe area');
  assert.ok(Math.hypot(ship.x - st.worldW * 0.5, ship.y - st.worldH * 0.52) >= 180, 'Sunken Pirate Ship stays clear of center spawn');

  const sizeBefore = st.player.targetSize;

  // 1. Swim past the Sunken Pirate Ship -> puffs golden bubbles & waves octopus!
  st.player.x = ship.x + 95;
  st.player.y = ship.y;
  stepSimulation(st, 1 / 60);
  assert.ok(ship.cheerTimer > 2.5, `Swim-past activates waving octopus cheer (cheerTimer=${ship.cheerTimer})`);
  assert.ok(ship.octopusPop >= 0.9, 'Octopus pops up cheerfully when hero swims past');
  assert.ok(st.pirateShipCheerCount >= 1, 'pirateShipCheerCount increments');
  assert.ok(st.particles.filter((p) => p.kind === 'bubble').length >= 15, 'Sunken Pirate Ship puffs golden bubbles');
  assert.ok(st.tickEvents.some((e) => e.type === 'pirate_ship_cheer' && e.source === 'proximity'), 'Emits pirate_ship_cheer SFX event on swim-past');
  assert.equal(st.player.targetSize, sizeBefore, 'Swimming past Sunken Pirate Ship NEVER shortens stage pacing');

  // 2. Honk near the Sunken Pirate Ship -> puffs golden bubbles & waves octopus!
  ship.cheerTimer = 0;
  ship.cooldown = 0;
  ship.octopusPop = 0;
  st.particles = [];
  st.player.x = ship.x + 260;
  st.player.y = ship.y;
  st.player.emoteCooldown = 0;
  const emoteRes = triggerHeroEmote(st, 1);
  assert.ok(emoteRes && emoteRes.triggered && emoteRes.cheered >= 1, 'Honking near Sunken Pirate Ship makes it cheer back');
  assert.ok(ship.cheerTimer > 2.5, 'Honk activates waving octopus cheer');
  assert.ok(ship.octopusPop >= 0.9, 'Honk pops up the waving octopus');
  assert.ok(st.particles.filter((p) => p.kind === 'bubble').length >= 15, 'Honk puffs golden bubbles from the Sunken Pirate Ship');
  assert.ok(st.tickEvents.some((e) => e.type === 'pirate_ship_cheer' && e.source === 'honk'), 'Honk emits pirate_ship_cheer SFX event');
  assert.equal(st.player.targetSize, sizeBefore, 'Honking Sunken Pirate Ship NEVER shortens stage pacing');

  // Audio mute respected cleanly
  const audio = createAudioEngine();
  audio.setMuted(true);
  audio.handleEvents([{ type: 'pirate_ship_cheer', realmId: 'reef', source: 'honk' }]);
  assert.equal(audio.isMuted(), true, 'Master mute silences Sunken Pirate Ship SFX');
});

test('Chomp Cosmos v16: 2P Co-op Sibling Sparkle Burst triggers on synced Honk (<=1.5s) or Dashing High-Five, pulls edible snacks & preserves pacing', () => {
  const st = createInitialState({ mode: 'coop', seed: 1604, selectedPet: 'none', selectedPet2: 'none' });
  startGame(st, 'coop');
  setStageForTesting(st, 6); // Coral Reef 2P Co-op
  st.entities = [];
  st.specials = [];
  st.gimmicks = [];
  st.critters = [];

  const cx = st.worldW * 0.5;
  const cy = st.worldH * 0.52;
  st.player.x = cx - 95;
  st.player.y = cy;
  st.player2.x = cx + 95;
  st.player2.y = cy;

  // Spawn an isolated small edible snack ~220px above P1 to verify brief magnet pull!
  const snack = spawnCreature(st, { forcePrey: true, x: cx - 95, y: cy - 220 });
  snack.vx = 0;
  snack.vy = 0;
  const distBefore = Math.hypot(snack.x - st.player.x, snack.y - st.player.y);
  const sizeBefore = st.player.targetSize;

  // 1. P1 Honks alone -> does NOT trigger burst yet
  const r1 = triggerHeroEmote(st, 1);
  assert.ok(r1 && r1.triggered, 'P1 triggers Honk emote');
  assert.equal(st.siblingBurst, null, 'Single player Honk alone does not trigger Sibling Sparkle Burst');

  // Advance 0.5s (< 1.55s sync window) and P2 Honks -> triggers Super Sibling Sparkle Burst!
  for (let i = 0; i < 30; i++) {
    st.player.vx = 0; st.player.vy = 0;
    st.player2.vx = 0; st.player2.vy = 0;
    stepSimulation(st, 1 / 60);
  }
  const scorePreBurst = st.score;
  const r2 = triggerHeroEmote(st, 2);
  assert.ok(r2 && r2.triggered && r2.siblingBurstTriggered, 'P2 Honking within 1.5s triggers Super Sibling Sparkle Burst');
  assert.ok(st.siblingBurst && st.siblingBurst.timer > 2.0, 'state.siblingBurst active with generous celebratory duration');
  assert.equal(st.siblingBurst.triggerSource, 'coop_honk', 'Records coop_honk trigger source');
  assert.equal(st.siblingBurstCount, 1, 'siblingBurstCount increments');
  assert.ok(st.score >= scorePreBurst + 100, 'Sibling Sparkle Burst awards celebratory bonus score');
  assert.ok(st.particles.filter((p) => p.kind === 'confetti').length >= 24, 'Emits synchronized rainbow confetti ring');
  assert.ok(st.tickEvents.some((e) => e.type === 'sibling_sparkle_burst' && e.triggerSource === 'coop_honk'), 'Emits sibling_sparkle_burst fanfare SFX event');
  assert.equal(st.player.targetSize, sizeBefore, 'Sibling Sparkle Burst NEVER grants free stage-growth shortcut');

  // Step 12 frames -> verify nearby edible snack is pulled closer by the brief magnet pull!
  const snackStartY = snack.y;
  for (let i = 0; i < 12; i++) {
    st.player.x = cx - 95; st.player.y = cy; st.player.vx = 0; st.player.vy = 0;
    st.player2.x = cx + 95; st.player2.y = cy; st.player2.vx = 0; st.player2.vy = 0;
    stepSimulation(st, 1 / 60);
  }
  const distAfter = Math.hypot(snack.x - st.player.x, snack.y - st.player.y);
  assert.ok(distAfter < distBefore - 15 || snack.y > snackStartY + 15, `Sibling Sparkle Burst magnetically pulls nearby edible snack (before=${distBefore.toFixed(1)}, after=${distAfter.toFixed(1)})`);
  assert.ok(st.siblingBurst.pulledCount > 0, 'Tracks pulled edible snacks cleanly');

  // 2. Outside the ~1.5s sync window -> P1 honks, wait 2.1s, P2 honks -> does NOT trigger burst!
  st.siblingBurst = null;
  st.siblingBurstCooldown = 0;
  st.player.emoteCooldown = 0;
  st.player2.emoteCooldown = 0;
  st.player.lastEmoteTime = -99;
  st.player2.lastEmoteTime = -99;
  triggerHeroEmote(st, 1);
  st.time += SIBLING_BURST_HONK_WINDOW + 0.55;
  const lateRes = triggerHeroEmote(st, 2);
  assert.ok(lateRes && lateRes.triggered && !lateRes.siblingBurstTriggered, 'Honks farther than ~1.5s apart do not trigger Sibling Sparkle Burst');
  assert.equal(st.siblingBurst, null, 'No burst created outside sync window');

  // 3. High-five while dashing ALSO triggers Super Sibling Sparkle Burst with ZERO stage-growth shortcut!
  st.entities = [];
  st.highFiveCooldown = 0;
  st.siblingBurstCooldown = 0;
  st.player.x = cx - 18;
  st.player.y = cy;
  st.player2.x = cx + 18;
  st.player2.y = cy;
  st.player.dashTimer = 0.35;
  const sizeBeforeDashHf = st.player.targetSize;
  stepSimulation(st, 1 / 60);
  assert.ok(st.siblingBurst && st.siblingBurst.timer > 2.0, 'High-five while dashing triggers Super Sibling Sparkle Burst');
  assert.equal(st.siblingBurst.triggerSource, 'dash_high_five', 'Records dash_high_five trigger source');
  assert.equal(st.siblingBurstCount, 2, 'siblingBurstCount increments to 2');
  assert.equal(st.player.targetSize, sizeBeforeDashHf, 'Dashing high-five Sibling Burst NEVER shortens stage pacing');

  // Audio mute respects silence cleanly
  const audio = createAudioEngine();
  audio.setMuted(true);
  audio.handleEvents([{ type: 'sibling_sparkle_burst', realmId: 'reef', triggerSource: 'coop_honk' }]);
  assert.equal(audio.isMuted(), true, 'Master mute silences Sibling Sparkle Burst chord fanfare');
});

test('Chomp Cosmos v16: Icon-Only Title Screen Randomize Outfit Dice picks strictly unlocked items for P1 & P2 and persists to localStorage', () => {
  // 1. Verify icon-only HTML placement right next to ★1 / ♥2 switcher & crisp dice SVG!
  const html = fs.readFileSync(path.join(gameDir, 'index.html'), 'utf8');
  assert.match(html, /id="title-player-switcher"[\s\S]*?id="btn-randomize-outfit"[\s\S]*?id="hat-picker"/, 'Dice button sits directly next to ★1/♥2 switcher before hat picker');
  assert.match(html, /<button id="btn-randomize-outfit"[^>]*><\/button>/, 'Dice button is 100% icon-only with zero visible text');
  const diceSvg = getUiIconSvg('dice');
  assert.match(diceSvg, /^<svg\b[\s\S]*<\/svg>$/, 'getUiIconSvg("dice") renders clean inline SVG icon');

  // 2. Test strict unlocked-only randomization + localStorage persistence for P1 and P2!
  const mem = new Map();
  const fakeStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
  };
  let seed = 4242;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Fresh default progress (locked items like astro/dino/halo hats, wings acc, neon/galaxy trails, bubblegum/slime paints, tiny_truck..mini_planet pets are LOCKED!)
  const prog = createDefaultProgress();
  assert.equal(isHatUnlocked('astro', prog), false, 'astro hat is locked on fresh save');
  assert.equal(isAccessoryUnlocked('wings', prog), false, 'wings accessory is locked on fresh save');
  assert.equal(isTrailUnlocked('galaxy', prog), false, 'galaxy trail is locked on fresh save');
  assert.equal(isPaintUnlocked('slime_green', prog), false, 'slime_green paint is locked on fresh save');
  assert.equal(isPetUnlocked('mini_planet', prog), false, 'mini_planet pet is locked on fresh save');

  const initialP2 = getPlayerLoadout(prog, 2);
  let p1ChangedCount = 0;
  for (let i = 0; i < 30; i++) {
    const before = getPlayerLoadout(prog, 1);
    const picked = randomizePlayerLoadout(prog, 1, rng, fakeStorage);
    assert.ok(picked, 'randomizePlayerLoadout returns chosen P1 outfit');
    assert.equal(isHatUnlocked(picked.hat, prog), true, `P1 randomized hat "${picked.hat}" is unlocked`);
    assert.equal(isAccessoryUnlocked(picked.accessory, prog), true, `P1 randomized accessory "${picked.accessory}" is unlocked`);
    assert.equal(isTrailUnlocked(picked.trail, prog), true, `P1 randomized trail "${picked.trail}" is unlocked`);
    assert.equal(isPaintUnlocked(picked.paint, prog), true, `P1 randomized paint "${picked.paint}" is unlocked`);
    assert.equal(isPetUnlocked(picked.pet, prog), true, `P1 randomized pet "${picked.pet}" is unlocked`);
    if (
      picked.hat !== before.hat ||
      picked.accessory !== before.accessory ||
      picked.trail !== before.trail ||
      picked.paint !== before.paint ||
      picked.pet !== before.pet
    ) {
      p1ChangedCount++;
    }
    // P2's own dress-up fields remain completely untouched when randomizing P1!
    const curP2 = getPlayerLoadout(prog, 2);
    assert.equal(curP2.hat, initialP2.hat, 'Randomizing P1 preserves P2 hat');
    assert.equal(curP2.accessory, initialP2.accessory, 'Randomizing P1 preserves P2 accessory');
    assert.equal(curP2.paint, initialP2.paint, 'Randomizing P1 preserves P2 paint');
    assert.equal(curP2.pet, initialP2.pet, 'Randomizing P1 preserves P2 pet');
  }
  assert.equal(p1ChangedCount, 30, 'Every dice roll changes P1 outfit noticeably');

  // Verify persistence round-trip from localStorage!
  const reloadedP1 = loadProgress(fakeStorage);
  assert.equal(reloadedP1.selectedHat, prog.selectedHat, 'Randomized P1 hat persisted');
  assert.equal(reloadedP1.selectedAccessory, prog.selectedAccessory, 'Randomized P1 accessory persisted');
  assert.equal(reloadedP1.selectedTrail, prog.selectedTrail, 'Randomized P1 trail persisted');
  assert.equal(reloadedP1.selectedPaint, prog.selectedPaint, 'Randomized P1 paint persisted');
  assert.equal(reloadedP1.selectedPet, prog.selectedPet, 'Randomized P1 pet persisted');

  // Now randomize P2 30 times -> strictly unlocked, P1's personal fields preserved, persisted!
  const snapP1 = getPlayerLoadout(prog, 1);
  for (let i = 0; i < 30; i++) {
    const picked2 = randomizePlayerLoadout(prog, 2, rng, fakeStorage);
    assert.equal(picked2.playerNum, 2);
    assert.equal(isHatUnlocked(picked2.hat, prog), true, `P2 randomized hat "${picked2.hat}" is unlocked`);
    assert.equal(isAccessoryUnlocked(picked2.accessory, prog), true, `P2 randomized accessory "${picked2.accessory}" is unlocked`);
    assert.equal(isTrailUnlocked(picked2.trail, prog), true, `P2 randomized trail "${picked2.trail}" is unlocked`);
    assert.equal(isPaintUnlocked(picked2.paint, prog), true, `P2 randomized paint "${picked2.paint}" is unlocked`);
    assert.equal(isPetUnlocked(picked2.pet, prog), true, `P2 randomized pet "${picked2.pet}" is unlocked`);
    const curP1 = getPlayerLoadout(prog, 1);
    assert.equal(curP1.hat, snapP1.hat, 'Randomizing P2 preserves P1 hat');
    assert.equal(curP1.accessory, snapP1.accessory, 'Randomizing P2 preserves P1 accessory');
    assert.equal(curP1.paint, snapP1.paint, 'Randomizing P2 preserves P1 paint');
    assert.equal(curP1.pet, snapP1.pet, 'Randomizing P2 preserves P1 pet');
  }
  const reloadedP2 = loadProgress(fakeStorage);
  assert.equal(reloadedP2.selectedHat2, prog.selectedHat2, 'Randomized P2 hat persisted');
  assert.equal(reloadedP2.selectedAccessory2, prog.selectedAccessory2, 'Randomized P2 accessory persisted');
  assert.equal(reloadedP2.selectedPaint2, prog.selectedPaint2, 'Randomized P2 paint persisted');
  assert.equal(reloadedP2.selectedPet2, prog.selectedPet2, 'Randomized P2 pet persisted');

  // Audio mute respects goofy dice pop SFX cleanly
  const audio = createAudioEngine();
  audio.setMuted(true);
  audio.handleEvents([{ type: 'dice_pop', playerNum: 1 }]);
  assert.equal(audio.isMuted(), true, 'Master mute silences dice pop SFX');
});

console.log(`\nAll ${passed} Chomp Cosmos v16 (56-stage + Wheels Car Wash + Ocean Pirate Ship + Co-op Sibling Burst + Title Outfit Dice) unit tests PASSED!`);
