#!/usr/bin/env node
/**
 * Cosmic Mission — Automated Node unit, data-accuracy, layout & guardrail tests.
 * Run from repo root: node cosmic-mission/tests/run-tests.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { BODIES, BODY_BY_ID } from '../src/data.js';
import {
  STORAGE_KEY,
  createCosmicMissionSim,
  loadProgress,
} from '../src/sim.js';
import { computeBodyLayout } from '../src/renderer.js';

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

function countWords(text) {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

console.log('Cosmic Mission — Unit, Data Accuracy & Guardrail Tests');

test('catalog has >= 18 unique astronomical bodies covering every required solar system & deep space target', () => {
  assert.ok(BODIES.length >= 18, `expected >= 18 bodies, got ${BODIES.length}`);

  const requiredIds = [
    'sun',
    'mercury',
    'venus',
    'earth',
    'mars',
    'jupiter',
    'saturn',
    'uranus',
    'neptune',
    'moon',
    'europa',
    'titan',
    'pluto',
    'ceres',
    'black-hole',
    'orion-nebula',
    'crab-nebula',
    'halleys-comet',
    'vesta',
  ];

  const seenIds = new Set();
  const seenNames = new Set();

  for (const body of BODIES) {
    assert.ok(typeof body.id === 'string' && body.id.length > 0);
    assert.ok(!seenIds.has(body.id), `duplicate id: ${body.id}`);
    assert.ok(!seenNames.has(body.name), `duplicate name: ${body.name}`);
    seenIds.add(body.id);
    seenNames.add(body.name);
    assert.equal(BODY_BY_ID[body.id], body);

    assert.ok(typeof body.shortName === 'string' && body.shortName.length > 0);
    assert.ok(typeof body.category === 'string' && body.category.length > 0);
    assert.ok(typeof body.clue === 'string' && body.clue.length >= 12);
    assert.ok(typeof body.hint === 'string' && body.hint.length >= 12);

    // Clue must not directly spoil the body's name (keeps Mission Mode a fun puzzle!)
    const lowerClue = body.clue.toLowerCase();
    const coreName = body.name.replace(/^the\s+/i, '').toLowerCase();
    assert.ok(
      !lowerClue.includes(coreName),
      `clue for ${body.name} should not directly include its own name: "${body.clue}"`
    );

    // Normalized coordinates within (0, 1)
    for (const key of ['posLandscape', 'posPortrait']) {
      const p = body[key];
      assert.ok(p && typeof p.x === 'number' && typeof p.y === 'number');
      assert.ok(p.x > 0 && p.x < 1, `${body.id} ${key}.x out of bounds: ${p.x}`);
      assert.ok(p.y > 0 && p.y < 1, `${body.id} ${key}.y out of bounds: ${p.y}`);
    }
  }

  for (const reqId of requiredIds) {
    assert.ok(BODY_BY_ID[reqId], `missing required astronomical body: ${reqId}`);
  }
});

test('every fun fact is Grade-3 readable (<= 22 words, zero jargon) and has an authoritative source note', () => {
  const jargonPatterns = [
    /\bspectroscop/i,
    /\bperihelion\b/i,
    /\baphelion\b/i,
    /\baccretion\b/i,
    /\bhydrocarbon/i,
    /\bsupernova\b/i,
    /\bluminosity\b/i,
    /\beccentricity\b/i,
    /\bcryovolcan/i,
    /\bmagnetosphere\b/i,
    /\bphotosphere\b/i,
  ];

  const dataSrc = fs.readFileSync(path.join(gameDir, 'src/data.js'), 'utf8');
  const factLines = dataSrc.split('\n').filter((line) => line.includes('funFact:'));
  assert.equal(factLines.length, BODIES.length, 'every body must have a funFact line in src/data.js');

  for (const line of factLines) {
    assert.match(
      line,
      /\/\/\s*Source:\s*(NASA|ESA|JPL)/i,
      `funFact missing NASA/ESA/JPL source note: ${line.trim()}`
    );
  }

  for (const body of BODIES) {
    const words = countWords(body.funFact);
    assert.ok(
      words >= 6 && words <= 22,
      `${body.name} funFact must be 6..22 words, got ${words}: "${body.funFact}"`
    );
    for (const pat of jargonPatterns) {
      assert.ok(
        !pat.test(body.funFact),
        `${body.name} funFact contains jargon (${pat}): "${body.funFact}"`
      );
    }
  }
});

test('responsive starfield layout keeps all bodies in bounds with zero disc overlap across all 4 viewport stage sizes', () => {
  const stageSizes = [
    { label: '390x844 portrait', w: 390, h: 680 },
    { label: '844x390 landscape', w: 844, h: 295 },
    { label: '667x375 landscape', w: 667, h: 280 },
    { label: '1280x800 desktop', w: 1280, h: 680 },
  ];

  for (const s of stageSizes) {
    const items = computeBodyLayout(BODIES, s.w, s.h);
    assert.equal(items.length, BODIES.length);

    for (const item of items) {
      assert.ok(
        item.x - item.r >= 2 && item.x + item.r <= s.w - 2,
        `${s.label}: ${item.id} x out of stage (${item.x} ± ${item.r} vs ${s.w})`
      );
      assert.ok(
        item.y - item.r >= 2 && item.labelY <= s.h - 2,
        `${s.label}: ${item.id} y/label out of stage (${item.y}, label ${item.labelY} vs ${s.h})`
      );
    }

    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        const a = items[i];
        const b = items[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const minAllowed = a.r + b.r + 6;
        assert.ok(
          dist >= minAllowed,
          `${s.label}: ${a.id} and ${b.id} too close (${Math.round(dist)}px < ${Math.round(minAllowed)}px)`
        );
      }
    }
  }
});

test('Mission Mode handles hints, non-target nudges, target hits, passport stamps, and progression cleanly', () => {
  const storage = createMemoryStorage();
  const sim = createCosmicMissionSim({ seed: 42, storage });

  assert.equal(sim.state.mode, 'mission');
  assert.equal(sim.state.stampedIds.length, 0);
  const firstTarget = sim.getCurrentTarget();
  assert.ok(firstTarget);

  // Requesting hint reveals hint without stamping
  const hint = sim.requestHint();
  assert.equal(hint.targetId, firstTarget.id);
  assert.equal(hint.hint, firstTarget.hint);
  assert.equal(sim.state.hintShown, true);
  assert.equal(sim.state.stampedIds.length, 0);

  // Scanning a non-target body nudges warmly without stamping or failing
  const wrongBody = BODIES.find((b) => b.id !== firstTarget.id);
  const nudge = sim.scanBody(wrongBody.id);
  assert.equal(nudge.outcome, 'mission-nudge');
  assert.equal(nudge.isNewStamp, false);
  assert.equal(sim.state.stampedIds.length, 0);
  assert.equal(sim.state.currentTargetId, firstTarget.id);

  // Scanning the target body celebrates, stamps passport, and persists
  const hit = sim.scanBody(firstTarget.id);
  assert.equal(hit.outcome, 'mission-hit');
  assert.equal(hit.isNewStamp, true);
  assert.equal(sim.state.missionsCompleted, 1);
  assert.deepEqual(sim.state.stampedIds, [firstTarget.id]);

  // Dismissing a completed mission scan advances to a different unstamped target and clears hint
  sim.dismissScan();
  assert.equal(sim.state.hintShown, false);
  assert.notEqual(sim.state.currentTargetId, firstTarget.id);

  // Reloading from storage preserves stamps, missionsCompleted, and currentTargetId
  const persisted = loadProgress(storage);
  assert.deepEqual(persisted.stampedIds, [firstTarget.id]);
  assert.equal(persisted.missionsCompleted, 1);
  assert.equal(persisted.currentTargetId, sim.state.currentTargetId);
});

test('Free Explore stamps any scanned body without duplicates and supports completing all 20 stamps', () => {
  const storage = createMemoryStorage();
  const sim = createCosmicMissionSim({ seed: 9, storage });

  sim.setMode('explore');
  assert.equal(sim.state.mode, 'explore');

  // Scan Saturn twice -> only 1 stamp recorded
  const first = sim.scanBody('saturn');
  assert.equal(first.outcome, 'explore-scan');
  assert.equal(first.isNewStamp, true);
  const second = sim.scanBody('saturn');
  assert.equal(second.outcome, 'explore-scan');
  assert.equal(second.isNewStamp, false);
  assert.equal(sim.state.stampedIds.length, 1);

  // Scan all remaining bodies to complete the Space Passport
  let lastResult = null;
  for (const body of BODIES) {
    lastResult = sim.scanBody(body.id);
  }
  assert.equal(sim.getProgress().stampedCount, BODIES.length);
  assert.equal(sim.getProgress().allCollected, true);
  assert.equal(sim.getProgress().percent, 100);
  assert.equal(lastResult.completedAll, true);

  // Switching back to Mission Mode after 20/20 still picks valid endless missions
  sim.setMode('mission');
  const next = sim.nextMission();
  assert.ok(BODY_BY_ID[next.id]);
});

test('corrupt or throwing localStorage degrades safely and uses scoped key cosmic_mission_v1', () => {
  assert.equal(STORAGE_KEY, 'cosmic_mission_v1');

  const broken = {
    getItem: () => '{broken-json',
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
  };
  const loaded = loadProgress(broken);
  assert.deepEqual(loaded.stampedIds, []);
  assert.equal(loaded.mode, 'mission');
  assert.equal(loaded.muted, false);

  const sim = createCosmicMissionSim({ seed: 7, storage: broken });
  assert.doesNotThrow(() => sim.toggleMuted());
  assert.doesNotThrow(() => sim.scanBody(sim.state.currentTargetId));
  assert.doesNotThrow(() => sim.setMode('explore'));
});

test('shipped files have zero runtime CDNs/external URLs and Games hub index.html links to Cosmic Mission', () => {
  const shipped = [
    path.join(gameDir, 'index.html'),
    path.join(gameDir, 'src/styles.css'),
    path.join(gameDir, 'src/data.js'),
    path.join(gameDir, 'src/sim.js'),
    path.join(gameDir, 'src/renderer.js'),
    path.join(gameDir, 'src/audio.js'),
    path.join(gameDir, 'src/main.js'),
  ];

  for (const file of shipped) {
    const text = fs.readFileSync(file, 'utf8');
    assert.ok(
      !/https?:\/\//i.test(text),
      `external runtime URL found in ${path.relative(repoRoot, file)}`
    );
  }

  const hubHtml = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
  assert.ok(
    hubHtml.includes('href="cosmic-mission/index.html"'),
    'missing Cosmic Mission hub tile in root index.html'
  );
});

console.log(`\nAll ${passed} Cosmic Mission unit, data & guardrail tests passed.`);
