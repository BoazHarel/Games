#!/usr/bin/env node
/**
 * Badge Beep! — Automated Node unit & static guardrail tests.
 * Run from repo root: node car-badges/tests/run-tests.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { BADGES, BADGE_BY_ID, renderBadgeSvg, renderCarSvg } from '../src/badges.js';
import {
  STORAGE_KEY,
  createBadgeBeepSim,
  getSpotChoiceCount,
  getPairsCount,
  loadProgress,
} from '../src/sim.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const gameDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(gameDir, '..');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    throw err;
  }
}

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
  };
}

console.log('Badge Beep! — Unit & Guardrail Tests');

test('catalog has 16 unique original geometric stylized badges', () => {
  assert.equal(BADGES.length, 16);
  const ids = new Set();
  const hexRe = /^#[0-9a-fA-F]{6}$/;
  const validStyles = new Set(['supercar', 'wedge', 'suv', 'pickup', 'hatch', 'rally']);
  const validKinds = new Set(['rev', 'honk', 'ev', 'rally', 'chime', 'airhorn']);

  for (const badge of BADGES) {
    assert.ok(badge.id && !ids.has(badge.id), `duplicate/empty id: ${badge.id}`);
    ids.add(badge.id);
    assert.equal(BADGE_BY_ID[badge.id], badge);
    assert.ok(typeof badge.spokenName === 'string' && badge.spokenName.length > 0);
    assert.equal(badge.palette.length, 3);
    for (const c of badge.palette) assert.match(c, hexRe);
    assert.ok(validStyles.has(badge.carStyle), `invalid carStyle: ${badge.carStyle}`);
    assert.ok(validKinds.has(badge.hornProfile.kind), `invalid horn kind: ${badge.hornProfile.kind}`);

    const svg = renderBadgeSvg(badge);
    assert.ok(svg.startsWith('<svg ') && svg.endsWith('</svg>'));
    assert.ok(!/<image\b/i.test(svg), `badge ${badge.id} must not use <image>`);
    assert.ok(!/https?:\/\//i.test(svg.replace('http://www.w3.org/2000/svg', '')), `badge ${badge.id} has external URL`);
    assert.ok(!/<text\b/i.test(svg), `badge ${badge.id} must be icon/shape-only (no <text>)`);

    const carSvg = renderCarSvg(badge.carStyle, badge.palette);
    assert.ok(carSvg.includes('<svg') && carSvg.includes('</svg>'));
  }
});

test('shipped files have zero runtime CDNs and zero MWT real-logo reuse', () => {
  const shipped = [
    path.join(gameDir, 'index.html'),
    path.join(gameDir, 'src/styles.css'),
    path.join(gameDir, 'src/badges.js'),
    path.join(gameDir, 'src/sim.js'),
    path.join(gameDir, 'src/audio.js'),
    path.join(gameDir, 'src/main.js'),
  ];
  for (const file of shipped) {
    const text = fs.readFileSync(file, 'utf8');
    const stripped = text.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '');
    assert.ok(!/https?:\/\//i.test(stripped), `external URL found in ${path.relative(repoRoot, file)}`);
    assert.ok(!/assets\/logos\/real/i.test(text), `MWT real-logo path referenced in ${file}`);
    assert.ok(!/monster-world-tour/i.test(text), `MWT path referenced in ${file}`);
  }
});

test('hub index.html links to car-badges/index.html', () => {
  const hubHtml = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
  assert.ok(hubHtml.includes('href="car-badges/index.html"'), 'missing hub tile link');
});

test('Soundboard mode tracks discoveries and persists to storage', () => {
  const storage = createMemoryStorage();
  const sim = createBadgeBeepSim({ seed: 11, storage });
  assert.equal(sim.state.mode, 'soundboard');

  const first = sim.tapSoundboardBadge('ferrari');
  assert.equal(first.badgeId, 'ferrari');
  assert.equal(first.isNewDiscovery, true);
  assert.equal(sim.state.discoveredIds.size, 1);

  const second = sim.tapSoundboardBadge('ferrari');
  assert.equal(second.isNewDiscovery, false);
  assert.equal(sim.state.soundboard.tapCount, 2);

  const reloaded = loadProgress(storage);
  assert.deepEqual(reloaded.discoveredIds, ['ferrari']);
});

test('Hear & Spot adapts 2 -> 3 -> 4 choices, never punishes wrong taps, and never repeats target immediately', () => {
  assert.equal(getSpotChoiceCount(0), 2);
  assert.equal(getSpotChoiceCount(1), 2);
  assert.equal(getSpotChoiceCount(2), 3);
  assert.equal(getSpotChoiceCount(4), 3);
  assert.equal(getSpotChoiceCount(5), 4);

  const storage = createMemoryStorage();
  const sim = createBadgeBeepSim({ seed: 42, storage });
  sim.setMode('spot');

  let prevTarget = null;
  for (let win = 0; win < 6; win++) {
    const expectedCount = getSpotChoiceCount(win);
    assert.equal(sim.state.spot.choices.length, expectedCount);
    assert.equal(new Set(sim.state.spot.choices).size, expectedCount, 'choices must be unique');
    assert.ok(sim.state.spot.choices.includes(sim.state.spot.targetId), 'target must be in choices');
    if (prevTarget) {
      assert.notEqual(sim.state.spot.targetId, prevTarget, 'must not immediately repeat target');
    }
    prevTarget = sim.state.spot.targetId;

    // Test wrong tap: zero fail state, raises visual hint, keeps star count intact
    const wrongId = sim.state.spot.choices.find((id) => id !== sim.state.spot.targetId);
    const starsBefore = sim.state.stars;
    const nudgeRes = sim.tapSpotChoice(wrongId);
    assert.equal(nudgeRes.outcome, 'nudge');
    assert.equal(sim.state.stars, starsBefore);
    assert.equal(sim.state.spot.solved, false);
    assert.ok(sim.state.spot.hintLevel >= 1);

    // Test right tap: awards star and marks solved
    const winRes = sim.tapSpotChoice(sim.state.spot.targetId);
    assert.equal(winRes.outcome, 'correct');
    assert.equal(sim.state.stars, starsBefore + 1);
    assert.equal(sim.state.spot.solved, true);

    // Extra tap after solve is ignored
    assert.equal(sim.tapSpotChoice(sim.state.spot.targetId).outcome, 'ignored');

    sim.dealSpotRound();
  }

  assert.equal(loadProgress(storage).stars, 6);
  assert.equal(loadProgress(storage).spotWins, 6);
});

test('Badge Flip deals 2x2 then 2x3, resolves mismatches, and awards stars on completion', () => {
  assert.equal(getPairsCount(0), 2);
  assert.equal(getPairsCount(1), 3);
  assert.equal(getPairsCount(5, 2), 2);

  const storage = createMemoryStorage();
  const sim = createBadgeBeepSim({ seed: 99, storage });
  sim.setMode('pairs');

  // Board 1: 2x2 (4 cards, 2 pairs)
  assert.equal(sim.state.pairs.pairCount, 2);
  assert.equal(sim.state.pairs.cards.length, 4);

  // Force a mismatch first
  const card0 = sim.state.pairs.cards[0];
  const diffCard = sim.state.pairs.cards.find((c) => c.badgeId !== card0.badgeId);
  assert.equal(sim.flipPairsCard(card0.uid).outcome, 'first');
  assert.equal(sim.flipPairsCard(card0.uid).outcome, 'ignored'); // double-tap same card ignored
  assert.equal(sim.flipPairsCard(diffCard.uid).outcome, 'mismatch');
  assert.equal(sim.state.pairs.locked, true);
  assert.equal(sim.flipPairsCard(sim.state.pairs.cards[1].uid).outcome, 'ignored'); // locked
  assert.equal(sim.resolvePairsMismatch(), true);
  assert.equal(sim.state.pairs.locked, false);
  assert.equal(card0.flipped, false);
  assert.equal(diffCard.flipped, false);

  // Now match both pairs to clear Board 1
  const byBadge = new Map();
  for (const c of sim.state.pairs.cards) {
    if (!byBadge.has(c.badgeId)) byBadge.set(c.badgeId, []);
    byBadge.get(c.badgeId).push(c);
  }
  const pairList = [...byBadge.values()];
  assert.equal(pairList.length, 2);

  assert.equal(sim.flipPairsCard(pairList[0][0].uid).outcome, 'first');
  assert.equal(sim.flipPairsCard(pairList[0][1].uid).outcome, 'match');
  assert.equal(sim.flipPairsCard(pairList[1][0].uid).outcome, 'first');
  const completeRes = sim.flipPairsCard(pairList[1][1].uid);
  assert.equal(completeRes.outcome, 'board-complete');
  assert.equal(completeRes.starsAwarded, 2);
  assert.equal(sim.state.stars, 2);
  assert.equal(sim.state.pairs.boardsCleared, 1);

  // Next board auto-scales to 2x3 (6 cards, 3 pairs)
  const nextBoard = sim.dealPairsBoard();
  assert.equal(nextBoard.pairCount, 3);
  assert.equal(nextBoard.cards.length, 6);

  // Manual toggle back to 2x2 works
  const back2x2 = sim.setPairsDifficulty(2);
  assert.equal(back2x2.pairCount, 2);
  assert.equal(back2x2.cards.length, 4);
});

test('corrupt localStorage falls back cleanly without throwing', () => {
  const brokenStorage = {
    getItem: () => '{not-valid-json',
    setItem: () => {
      throw new Error('QuotaExceeded');
    },
  };
  const loaded = loadProgress(brokenStorage);
  assert.equal(loaded.stars, 0);
  assert.deepEqual(loaded.discoveredIds, []);

  const sim = createBadgeBeepSim({ seed: 7, storage: brokenStorage });
  assert.doesNotThrow(() => sim.tapSoundboardBadge('jeep'));
  assert.doesNotThrow(() => sim.toggleMuted());
  assert.equal(STORAGE_KEY, 'badge_beep_v1');
});

console.log(`\nAll ${passed} Badge Beep! unit tests passed.`);
