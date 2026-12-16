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
  const validKinds = new Set(['sweep', 'honk', 'chime', 'ev', 'rally', 'airhorn', 'melody', 'trill']);
  const validWaves = new Set(['sawtooth', 'square', 'triangle', 'sine']);

  for (const badge of BADGES) {
    assert.ok(badge.id && !ids.has(badge.id), `duplicate/empty id: ${badge.id}`);
    ids.add(badge.id);
    assert.equal(BADGE_BY_ID[badge.id], badge);
    assert.ok(typeof badge.spokenName === 'string' && badge.spokenName.length > 0);
    assert.equal(badge.palette.length, 3);
    for (const c of badge.palette) assert.match(c, hexRe);
    assert.ok(validStyles.has(badge.carStyle), `invalid carStyle: ${badge.carStyle}`);
    assert.ok(validKinds.has(badge.hornProfile.kind), `invalid horn kind: ${badge.hornProfile.kind}`);
    assert.ok(validWaves.has(badge.hornProfile.wave), `invalid horn wave: ${badge.hornProfile.wave}`);
    assert.ok(Array.isArray(badge.hornProfile.pattern) && badge.hornProfile.pattern.length >= 1);
    assert.ok(Array.isArray(badge.hornProfile.notes) && badge.hornProfile.notes.length >= 1);

    const svg = renderBadgeSvg(badge);
    assert.ok(svg.startsWith('<svg ') && svg.endsWith('</svg>'));
    assert.ok(!/<image\b/i.test(svg), `badge ${badge.id} must not use <image>`);
    assert.ok(!/https?:\/\//i.test(svg.replace('http://www.w3.org/2000/svg', '')), `badge ${badge.id} has external URL`);
    assert.ok(!/<text\b/i.test(svg), `badge ${badge.id} must be icon/shape-only (no <text>)`);

    const carSvg = renderCarSvg(badge.carStyle, badge.palette);
    assert.ok(carSvg.includes('<svg') && carSvg.includes('</svg>'));
  }
});

test('all 16 brand horn profiles are clearly distinct by timbre, rhythm, contour, or pitch', () => {
  function semitoneGap(f1, f2) {
    return Math.abs(12 * Math.log2(f1 / f2));
  }
  function contour(notes) {
    if (notes.length < 2) return 'flat';
    const diffs = [];
    for (let i = 1; i < notes.length; i++) {
      diffs.push(Math.sign(notes[i] - notes[i - 1]));
    }
    return diffs.join(',');
  }
  function primaryPitch(p) {
    return p.kind === 'sweep' ? Math.sqrt(p.revStart * p.revEnd) : p.notes[0];
  }

  for (let i = 0; i < BADGES.length; i++) {
    for (let j = i + 1; j < BADGES.length; j++) {
      const a = BADGES[i];
      const b = BADGES[j];
      const pa = a.hornProfile;
      const pb = b.hornProfile;

      const sameKind = pa.kind === pb.kind;
      const sameWave = pa.wave === pb.wave;
      const samePulses = pa.pattern.length === pb.pattern.length;
      const sameVibrato = Boolean(pa.vibratoHz) === Boolean(pb.vibratoHz);
      const sameContour = contour(pa.notes) === contour(pb.notes);
      const gap = semitoneGap(primaryPitch(pa), primaryPitch(pb));

      // Every pair must differ in at least one structural dimension (kind/wave/pulse count/vibrato/contour)
      // OR be separated by >= 7 semitones (a musical fifth or wider).
      const structurallyDistinct = !(sameKind && sameWave && samePulses && sameVibrato && sameContour);
      assert.ok(
        structurallyDistinct || gap >= 7,
        `Horns too similar: ${a.id} vs ${b.id} (kind=${pa.kind}, wave=${pa.wave}, pulses=${pa.pattern.length}, gap=${gap.toFixed(1)}st)`
      );
    }
  }

  // Explicitly verify the 4 previously-close pairs flagged in PR #31 review
  const flaggedPairs = [
    ['porsche', 'maserati'],
    ['chevrolet', 'jeep'],
    ['subaru', 'mitsubishi'],
    ['mercedes', 'volvo'],
  ];
  for (const [idA, idB] of flaggedPairs) {
    const pa = BADGE_BY_ID[idA].hornProfile;
    const pb = BADGE_BY_ID[idB].hornProfile;
    const gap = semitoneGap(primaryPitch(pa), primaryPitch(pb));
    assert.ok(
      pa.kind !== pb.kind || pa.wave !== pb.wave || pa.pattern.length !== pb.pattern.length || gap >= 7,
      `Flagged pair ${idA}/${idB} must be unmistakably distinct`
    );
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
