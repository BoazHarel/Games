#!/usr/bin/env node
/**
 * Chomp Cosmos v2 — Automated Core Simulation, Mechanics, Cosmetics & Hub Wiring Tests
 * Run from repo root:
 *   node chomp-cosmos/tests/run-tests.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { STAGES, SPECIES, getStageForSize, getStageProgress } from '../src/stages.js';
import {
  EAT_RATIO,
  DANGER_RATIO,
  createInitialState,
  startGame,
  continueEndless,
  stepSimulation,
  spawnCreature,
  spawnSpecial,
  spawnHelperBuddy,
  spawnBossEncounter,
  triggerMiniGame,
  isEntityEdible,
  isEntityDangerous,
  setStageForTesting,
} from '../src/sim.js';
import {
  HATS,
  TRAILS,
  createDefaultProgress,
  loadProgress,
  saveProgress,
  recordRunProgress,
  isHatUnlocked,
  isTrailUnlocked,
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

console.log('Running Chomp Cosmos v2 automated test suite...');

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

test('All 7 evolution stages and species catalogs satisfy invariants', () => {
  assert.equal(STAGES.length, 7, 'Should have 7 evolution stages from Microbe to Black Hole');
  assert.equal(STAGES[0].id, 'microbe');
  assert.equal(STAGES[STAGES.length - 1].id, 'blackhole');
  assert.equal(STAGES[STAGES.length - 1].isBlackHole, true);

  for (let i = 0; i < STAGES.length; i++) {
    const st = STAGES[i];
    assert.equal(st.index, i);
    assert.ok(st.nextSize > st.minSize, `Stage ${st.id} nextSize > minSize`);
    if (i > 0) {
      assert.equal(st.minSize, STAGES[i - 1].nextSize, `Stage ${st.id} minSize matches previous nextSize`);
    }
    assert.ok(st.preySpecies.length >= 4, `Stage ${st.id} has rich prey variety`);
    for (const spId of [...st.preySpecies, ...st.predatorSpecies]) {
      assert.ok(SPECIES[spId], `Species '${spId}' referenced by stage '${st.id}' exists in SPECIES`);
    }
  }
  assert.equal(getStageForSize(16).id, 'microbe');
  assert.equal(getStageForSize(400).id, 'blackhole');
  assert.equal(getStageProgress(25, STAGES[0]), 0.5);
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

test('Full evolution progression through all 7 stages triggers cinematic zoomPulse & shockwaves to Black Hole victory', () => {
  const state = createInitialState({ seed: 77 });
  startGame(state, 'adventure');

  const visitedStages = new Set([state.stageIndex]);
  for (let s = 0; s < STAGES.length - 1; s++) {
    const st = STAGES[s];
    state.player.size = st.nextSize + 0.5;
    state.player.targetSize = st.nextSize + 0.5;
    state.slowMoTimer = 0;
    stepSimulation(state, 0.016);
    visitedStages.add(state.stageIndex);
    assert.equal(state.stageIndex, s + 1, `Should evolve cleanly to stage ${s + 1}`);
    assert.ok(state.camera.zoomPulse > 0.1, `Cinematic zoomPulse fired on stage ${s + 1}`);
    assert.ok(state.shockwaves.length >= 3, `Multi-ring evolution shockwaves fired on stage ${s + 1}`);
    assert.ok(state.tickEvents.some((e) => e.type === 'evolve'), `Evolve event fired for stage ${s + 1}`);
  }

  assert.equal(visitedStages.size, 7, 'Visited all 7 evolution stages');
  assert.equal(STAGES[state.stageIndex].id, 'blackhole');

  const giant = spawnCreature(state, {
    speciesId: 'galaxy',
    size: state.player.size * 1.5,
    x: state.player.x + 200,
    y: state.player.y,
  });
  assert.ok(isEntityEdible(state, giant), 'Black Hole can devour anything');
  assert.ok(!isEntityDangerous(state, giant), 'Nothing can hurt Black Hole');

  state.player.size = STAGES[6].nextSize + 5;
  state.player.targetSize = STAGES[6].nextSize + 5;
  stepSimulation(state, 0.016);
  assert.equal(state.phase, 'victory', 'Victory celebration triggered at cosmic peak');

  continueEndless(state);
  assert.equal(state.phase, 'playing');
  assert.equal(state.endlessMode, true);
});

test('All 5 mini-games (Bubble Frenzy, Rainbow Rush, Vortex Feast, Comet Rush, Supernova Chain) & Treasure Chest/Clam work', () => {
  const state = createInitialState({ seed: 202 });
  startGame(state, 'adventure');

  // 1. Bubble Frenzy
  triggerMiniGame(state, 'bubble_frenzy');
  assert.equal(state.activeEvent.type, 'bubble_frenzy');
  assert.ok(state.specials.some((sp) => sp.type === 'frenzy_bubble'), 'Bubble Frenzy spawns snack bubbles');

  // 2. Rainbow Rush
  triggerMiniGame(state, 'rainbow_rush');
  const giantPred = spawnCreature(state, { forcePredator: true, size: state.player.size * 2.0 });
  assert.ok(isEntityEdible(state, giantPred), 'Rainbow Rush lets player chomp bigger creatures');
  assert.ok(!isEntityDangerous(state, giantPred), 'Rainbow Rush grants invincibility');

  // 3. Vortex Feast
  const beforeCount = state.entities.length;
  triggerMiniGame(state, 'vortex_feast');
  assert.ok(state.entities.length > beforeCount, 'Vortex Feast spawns extra feast treats');

  // 4. Comet-Surfing Rush
  state.specials = [];
  triggerMiniGame(state, 'comet_rush');
  assert.equal(state.activeEvent.type, 'comet_rush');
  assert.ok(state.specials.some((sp) => sp.type === 'comet_ring'), 'Comet Rush spawns glowing comet rings');

  // 5. Supernova Chain Reaction
  state.specials = [];
  state.entities = [];
  triggerMiniGame(state, 'supernova_chain');
  assert.ok(state.specials.some((sp) => sp.type === 'supernova_node'), 'Supernova Chain spawns supernova stars');
  const node = state.specials.find((sp) => sp.type === 'supernova_node');
  node.x = state.player.x + 2;
  node.y = state.player.y;
  stepSimulation(state, 0.016);
  assert.ok(state.tickEvents.some((e) => e.type === 'supernova_blast'), 'Supernova node detonates chain blast');

  // 6. Sunken Treasure Chest bursts after 3 boops!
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

test('Pufferfish bounce, Friendly Helper Buddy & Giant Boss Encounter work cleanly', () => {
  const state = createInitialState({ seed: 404 });
  startGame(state, 'adventure');
  setStageForTesting(state, 1);
  state.entities = [];

  // Pufferfish trampoline BOING!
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

  // Friendly Helper Buddy spawns and orbits
  const helper = spawnHelperBuddy(state);
  assert.ok(helper && helper.timer > 10, 'Helper buddy joins cleanly');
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

test('Unlockable Hats & Trails persist cleanly and unlock via stage progress', () => {
  const mem = new Map();
  const mockStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
  };

  assert.ok(HATS.length >= 5 && TRAILS.length >= 5, 'Rich selection of hats and trails');
  const prog = createDefaultProgress();
  assert.ok(isHatUnlocked('crown', prog), 'Crown unlocked by default');
  assert.ok(!isHatUnlocked('halo', prog), 'Cosmic Halo locked initially');
  assert.ok(!isTrailUnlocked('galaxy', prog), 'Galaxy trail locked initially');

  prog.selectedHat = 'pirate';
  prog.selectedTrail = 'rainbow';
  saveProgress(prog, mockStorage);

  const reloaded = loadProgress(mockStorage);
  assert.equal(reloaded.selectedHat, 'pirate', 'Selected hat persists');
  assert.equal(reloaded.selectedTrail, 'rainbow', 'Selected trail persists');

  const res = recordRunProgress(reloaded, { stageIndex: 5, score: 3200 }, mockStorage);
  assert.ok(res.changed, 'Progress recorded');
  assert.ok(isHatUnlocked('astro', reloaded) && isHatUnlocked('halo', reloaded), 'Late-stage hats unlocked');
  assert.ok(isTrailUnlocked('neon', reloaded) && isTrailUnlocked('galaxy', reloaded), 'Late-stage trails unlocked');
});

test('Ecosystem never starves the player across sustained simulation ticks', () => {
  const state = createInitialState({ seed: 303 });
  startGame(state, 'adventure');
  setStageForTesting(state, 1);

  for (let i = 0; i < 180; i++) {
    stepSimulation(state, 1 / 60);
  }
  const edibleCount = state.entities.filter((e) => isEntityEdible(state, e)).length;
  assert.ok(edibleCount >= 8, `Expected at least 8 edible creatures, found ${edibleCount}`);
  assert.ok(EAT_RATIO < DANGER_RATIO, 'EAT_RATIO strictly less than DANGER_RATIO');
});

console.log(`\nAll ${passed} Chomp Cosmos v2 unit tests PASSED!`);
