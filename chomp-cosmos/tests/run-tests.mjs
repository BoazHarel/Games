#!/usr/bin/env node
/**
 * Chomp Cosmos — Automated Core Simulation, Mechanics & Hub Wiring Tests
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
  triggerMiniGame,
  isEntityEdible,
  isEntityDangerous,
  setStageForTesting,
} from '../src/sim.js';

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

console.log('Running Chomp Cosmos automated test suite...');

test('Hub index.html links cleanly to chomp-cosmos/index.html with zero regressions', () => {
  const hubHtml = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
  assert.match(hubHtml, /href="chomp-cosmos\/index\.html"/, 'Hub should link to chomp-cosmos/index.html');
  assert.match(hubHtml, /Chomp Cosmos/, 'Hub card should display Chomp Cosmos');
  // Existing games still present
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

  // Verify visible body text is super minimal (title + short labels only, zero paragraphs/text walls)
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

test('Eating smaller creature grows player, increases score/combo, and emits eat event', () => {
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
  assert.ok(state.tickEvents.some((e) => e.type === 'eat'), 'Eat tick event emitted');
});

test('Larger predator bumps player instead of being eaten; Adventure protects Gal while Turbo tracks Game Over', () => {
  // Adventure mode: kid-friendly, never ends in frustrating game over
  const adv = createInitialState({ seed: 101 });
  startGame(adv, 'adventure');
  adv.player.invulnTimer = 0;
  adv.player.hearts = 1;
  adv.entities = [];

  const big = spawnCreature(adv, {
    forcePredator: true,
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

  // Turbo mode: 3rd hit reaches gameover cleanly
  const turbo = createInitialState({ seed: 102 });
  startGame(turbo, 'turbo');
  turbo.player.invulnTimer = 0;
  turbo.player.hearts = 1;
  turbo.entities = [];
  spawnCreature(turbo, {
    forcePredator: true,
    size: turbo.player.size * 1.5,
    x: turbo.player.x + 4,
    y: turbo.player.y,
  });
  stepSimulation(turbo, 0.016);
  assert.equal(turbo.phase, 'gameover', 'Turbo mode triggers gameover at 0 hearts');
});

test('Full evolution progression through all 7 stages to Black Hole victory and Endless continuation', () => {
  const state = createInitialState({ seed: 77 });
  startGame(state, 'adventure');

  const visitedStages = new Set([state.stageIndex]);
  for (let s = 0; s < STAGES.length - 1; s++) {
    const st = STAGES[s];
    state.player.size = st.nextSize + 0.5;
    state.player.targetSize = st.nextSize + 0.5;
    stepSimulation(state, 0.016);
    visitedStages.add(state.stageIndex);
    assert.equal(state.stageIndex, s + 1, `Should evolve cleanly to stage ${s + 1}`);
    assert.ok(state.tickEvents.some((e) => e.type === 'evolve'), `Evolve event fired for stage ${s + 1}`);
  }

  assert.equal(visitedStages.size, 7, 'Visited all 7 evolution stages');
  assert.equal(STAGES[state.stageIndex].id, 'blackhole');

  // Black Hole eats anything (even giant galaxies)
  const giant = spawnCreature(state, {
    speciesId: 'galaxy',
    size: state.player.size * 1.5,
    x: state.player.x + 200,
    y: state.player.y,
  });
  assert.ok(isEntityEdible(state, giant), 'Black Hole can devour anything');
  assert.ok(!isEntityDangerous(state, giant), 'Nothing can hurt Black Hole');

  // Completing final cosmic ring triggers Victory celebration
  state.player.size = STAGES[6].nextSize + 5;
  state.player.targetSize = STAGES[6].nextSize + 5;
  stepSimulation(state, 0.016);
  assert.equal(state.phase, 'victory', 'Victory celebration triggered at cosmic peak');

  // Endless mode resumes cleanly
  continueEndless(state);
  assert.equal(state.phase, 'playing');
  assert.equal(state.endlessMode, true);
});

test('Mini-games (Bubble Frenzy, Rainbow Rush, Vortex Feast) & Treasure Clam burst work properly', () => {
  const state = createInitialState({ seed: 202 });
  startGame(state, 'adventure');

  // 1. Bubble Frenzy spawns rainbow bubbles & makes predators safe
  triggerMiniGame(state, 'bubble_frenzy');
  assert.equal(state.activeEvent.type, 'bubble_frenzy');
  assert.ok(state.specials.some((sp) => sp.type === 'frenzy_bubble'), 'Bubble Frenzy spawns snack bubbles');

  // 2. Rainbow Rush makes giant predators edible!
  triggerMiniGame(state, 'rainbow_rush');
  const giantPred = spawnCreature(state, { forcePredator: true, size: state.player.size * 2.0 });
  assert.ok(isEntityEdible(state, giantPred), 'Rainbow Rush lets player chomp bigger creatures');
  assert.ok(!isEntityDangerous(state, giantPred), 'Rainbow Rush grants invincibility');

  // 3. Vortex Feast spawns swirling ring of treats
  const beforeCount = state.entities.length;
  triggerMiniGame(state, 'vortex_feast');
  assert.ok(state.entities.length > beforeCount, 'Vortex Feast spawns extra feast treats');

  // 4. Treasure Clam bursts after 3 boops!
  state.activeEvent = null;
  state.specials = [];
  const clam = spawnSpecial(state, 'treasure_clam', state.player.x + 2, state.player.y);
  assert.equal(clam.hp, 3);
  for (let hit = 0; hit < 3; hit++) {
    clam.x = state.player.x + 2;
    clam.y = state.player.y;
    clam.hitCooldown = 0;
    stepSimulation(state, 0.016);
  }
  assert.ok(state.tickEvents.some((e) => e.type === 'clam_burst'), 'Treasure clam bursts open on 3rd boop');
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

console.log(`\nAll ${passed} Chomp Cosmos unit tests PASSED!`);
