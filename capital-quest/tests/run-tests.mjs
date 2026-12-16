#!/usr/bin/env node
/**
 * Capital Quest — Automated Node unit, data-accuracy & guardrail tests.
 * Run from repo root: node capital-quest/tests/run-tests.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { COUNTRIES, COUNTRY_BY_ISO2 } from '../src/data.js';
import {
  CHOICE_COUNT,
  ROUND_LENGTH,
  STORAGE_KEY,
  buildQuestion,
  createCapitalQuestSim,
  createRng,
  getRoundTierPlan,
  loadProgress,
} from '../src/sim.js';
import { computeCountryBounds, computeMapViewport, featuresForIso3, projectPoint } from '../src/map.js';
import { COUNTRIES as REPO_COUNTRIES } from '../../flag_guessing/random-country/countries.mjs';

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

console.log('Capital Quest — Unit, Data Accuracy & Guardrail Tests');

test('catalog has 60 unique countries with valid capitals, coordinates, tiers, and offline SVG flags', () => {
  assert.equal(COUNTRIES.length, 60);
  const iso2Set = new Set();
  const iso3Set = new Set();
  const nameSet = new Set();
  const capitalSet = new Set();
  const repoByIso2 = new Map(REPO_COUNTRIES.map((c) => [c.iso2, c]));

  for (const country of COUNTRIES) {
    assert.match(country.iso2, /^[a-z]{2}$/, `invalid iso2: ${country.iso2}`);
    assert.match(country.iso3, /^[A-Z]{3}$/, `invalid iso3: ${country.iso3}`);
    assert.ok(!iso2Set.has(country.iso2), `duplicate iso2: ${country.iso2}`);
    assert.ok(!iso3Set.has(country.iso3), `duplicate iso3: ${country.iso3}`);
    assert.ok(!nameSet.has(country.name), `duplicate name: ${country.name}`);
    assert.ok(!capitalSet.has(country.capital), `duplicate capital: ${country.capital}`);
    iso2Set.add(country.iso2);
    iso3Set.add(country.iso3);
    nameSet.add(country.name);
    capitalSet.add(country.capital);

    assert.equal(COUNTRY_BY_ISO2[country.iso2], country);
    assert.ok([1, 2, 3].includes(country.tier), `invalid tier for ${country.iso2}`);
    assert.ok(typeof country.region === 'string' && country.region.length > 0);
    assert.ok(typeof country.lat === 'number' && country.lat >= -90 && country.lat <= 90);
    assert.ok(typeof country.lon === 'number' && country.lon >= -180 && country.lon <= 180);

    // Cross-check exact capital and ISO3 accuracy against repo's verified 193-country dataset
    const ref = repoByIso2.get(country.iso2);
    assert.ok(ref, `${country.iso2} missing from repo reference countries.mjs`);
    assert.equal(country.iso3, ref.iso3, `ISO3 mismatch for ${country.iso2}`);
    assert.equal(country.capital, ref.capitalEn, `Capital mismatch for ${country.name}: ${country.capital} vs ${ref.capitalEn}`);
    assert.ok(Math.abs(country.lat - ref.lat) < 0.05, `Lat mismatch for ${country.name}`);
    assert.ok(Math.abs(country.lon - ref.lon) < 0.05, `Lon mismatch for ${country.name}`);

    // Verify offline flag SVG exists on disk
    const flagAbs = path.resolve(gameDir, country.flag);
    assert.ok(fs.existsSync(flagAbs), `missing flag SVG for ${country.iso2}: ${flagAbs}`);
    const svgText = fs.readFileSync(flagAbs, 'utf8');
    assert.match(svgText, /<svg[\s>]/i, `invalid flag SVG for ${country.iso2}`);
  }

  // Verify well-known benchmark capitals explicitly
  assert.equal(COUNTRY_BY_ISO2.ca.capital, 'Ottawa');
  assert.equal(COUNTRY_BY_ISO2.fr.capital, 'Paris');
  assert.equal(COUNTRY_BY_ISO2.jp.capital, 'Tokyo');
  assert.equal(COUNTRY_BY_ISO2.au.capital, 'Canberra');
  assert.equal(COUNTRY_BY_ISO2.br.capital, 'Brasília');
  assert.equal(COUNTRY_BY_ISO2.tr.capital, 'Ankara');
  assert.equal(COUNTRY_BY_ISO2.ch.capital, 'Bern');
  assert.equal(COUNTRY_BY_ISO2.ae.capital, 'Abu Dhabi');
  assert.equal(COUNTRY_BY_ISO2.il.capital, 'Jerusalem');
  assert.equal(COUNTRY_BY_ISO2.us.capital, 'Washington, D.C.');
});

test('all tricky-capital traps are factually safe non-capitals (never match any UN capital)', () => {
  const allUnCapitals = new Set(REPO_COUNTRIES.map((c) => c.capitalEn.toLowerCase()));
  let trapCount = 0;

  for (const country of COUNTRIES) {
    assert.ok(Array.isArray(country.traps));
    const seen = new Set();
    for (const trap of country.traps) {
      trapCount += 1;
      const lower = trap.toLowerCase();
      assert.ok(!seen.has(lower), `duplicate trap ${trap} on ${country.name}`);
      seen.add(lower);
      assert.notEqual(lower, country.capital.toLowerCase(), `trap equals capital on ${country.name}`);
      assert.ok(
        !allUnCapitals.has(lower),
        `trap "${trap}" on ${country.name} matches a sovereign national capital!`
      );
    }
  }
  assert.ok(trapCount >= 30, `expected generous tricky-capital trap coverage, got ${trapCount}`);
  assert.ok(COUNTRY_BY_ISO2.au.traps.includes('Sydney'), 'Australia must include Sydney trap');
  assert.ok(COUNTRY_BY_ISO2.ca.traps.includes('Toronto'), 'Canada must include Toronto trap');
  assert.ok(COUNTRY_BY_ISO2.tr.traps.includes('Istanbul'), 'Turkey must include Istanbul trap');
  assert.ok(COUNTRY_BY_ISO2.ae.traps.includes('Dubai'), 'UAE must include Dubai trap');
});

test('offline world.geojson projects all 60 countries cleanly and auto-zooms small countries', () => {
  const world = JSON.parse(
    fs.readFileSync(path.join(repoRoot, 'flag_guessing/random-country/world.geojson'), 'utf8')
  );
  assert.equal(world.type, 'FeatureCollection');

  let highlightedShapes = 0;
  for (const country of COUNTRIES) {
    const view = computeMapViewport(world, country);
    const pt = projectPoint(country.lon, country.lat, 640, 320, view);
    assert.ok(pt.x >= 0 && pt.x <= 640, `${country.name} pin x out of bounds: ${pt.x}`);
    assert.ok(pt.y >= 0 && pt.y <= 320, `${country.name} pin y out of bounds: ${pt.y}`);
    if (featuresForIso3(world, country.iso3).length > 0) highlightedShapes += 1;
  }
  assert.ok(highlightedShapes >= 58, `expected nearly all countries highlighted in GeoJSON, got ${highlightedShapes}`);

  // Small countries MUST auto-zoom so Daniel can clearly see them
  for (const iso2 of ['il', 'ch', 'jm', 'mt', 'nl', 'be', 'kr', 'is']) {
    const view = computeMapViewport(world, COUNTRY_BY_ISO2[iso2]);
    assert.equal(view.zoomed, true, `${iso2} should trigger smart regional zoom`);
  }

  // Large countries display on the full world map without unnecessary zoom
  for (const iso2 of ['ca', 'us', 'au', 'br', 'cn', 'ru']) {
    const bounds = computeCountryBounds(world, COUNTRY_BY_ISO2[iso2]);
    assert.equal(bounds.hasShape, true, `${iso2} should have GeoJSON shape`);
    const view = computeMapViewport(world, COUNTRY_BY_ISO2[iso2]);
    assert.equal(view.zoomed, false, `${iso2} should show full world view`);
  }
});

test('quiz round has 10 unique questions, 4 distinct choices, includes tricky traps, and scales difficulty', () => {
  const plan0 = getRoundTierPlan(0);
  assert.equal(plan0.length, ROUND_LENGTH);
  assert.equal(plan0[0], 1, 'First round should start with well-known Tier 1 countries');
  assert.ok(plan0.filter((t) => t === 1).length >= 5);

  const plan2 = getRoundTierPlan(2);
  assert.ok(
    plan2.filter((t) => t === 3).length > plan0.filter((t) => t === 3).length,
    'Later rounds should mix in more Tier 3 countries'
  );

  // Verify Australia question always includes one of its non-capital traps
  const auQ = buildQuestion(COUNTRY_BY_ISO2.au, 'forward', COUNTRIES, createRng(7));
  assert.equal(auQ.choices.length, CHOICE_COUNT);
  assert.ok(auQ.choices.some((c) => c.isCorrect && c.label === 'Canberra'));
  assert.ok(
    auQ.choices.some((c) => c.isTrap && ['Sydney', 'Melbourne'].includes(c.label)),
    'Australia forward question should include a tricky non-capital trap'
  );

  // Verify full round uniqueness across forward, reverse, and mixed modes
  for (const mode of ['forward', 'reverse', 'mixed']) {
    const sim = createCapitalQuestSim({ seed: 42, storage: createMemoryStorage() });
    sim.setMode(mode);
    assert.equal(sim.state.questions.length, ROUND_LENGTH);
    const iso2s = sim.state.questions.map((q) => q.country.iso2);
    assert.equal(new Set(iso2s).size, ROUND_LENGTH, `no repeats within a ${mode} round`);

    for (const q of sim.state.questions) {
      assert.equal(q.choices.length, CHOICE_COUNT);
      const labels = q.choices.map((c) => c.label.toLowerCase());
      assert.equal(new Set(labels).size, CHOICE_COUNT, 'all 4 choices must have distinct labels');
      assert.equal(q.choices.filter((c) => c.isCorrect).length, 1, 'exactly 1 correct choice');
      if (q.kind === 'reverse') {
        assert.ok(q.choices.every((c) => typeof c.flag === 'string' && c.flag.endsWith('.svg')));
      }
    }
    if (mode === 'mixed') {
      assert.ok(sim.state.questions.some((q) => q.kind === 'forward'));
      assert.ok(sim.state.questions.some((q) => q.kind === 'reverse'));
    }
  }
});

test('wrong answers never punish or end the round; correct answers award stars and persist cleanly', () => {
  const storage = createMemoryStorage();
  const sim = createCapitalQuestSim({ seed: 101, storage });

  // Answer Q1 wrong, Q2..Q10 right -> 9/10 stars, round completes cleanly
  const q1 = sim.getCurrentQuestion();
  const wrongChoice = q1.choices.find((c) => !c.isCorrect);
  const wrongRes = sim.submitAnswer(wrongChoice.id);
  assert.equal(wrongRes.outcome, 'wrong');
  assert.equal(wrongRes.correctLabel, q1.country.capital);
  assert.equal(sim.state.phase, 'feedback');
  assert.equal(sim.state.roundStars, 0);
  assert.equal(sim.state.totalStars, 0);
  assert.equal(sim.state.missed.length, 1);

  // Extra tap during feedback is ignored
  assert.equal(sim.submitAnswer(q1.correctChoiceId).outcome, 'ignored');

  // Advance to Q2..Q10 and answer all correctly
  for (let i = 1; i < ROUND_LENGTH; i += 1) {
    const adv = sim.nextQuestion();
    assert.equal(adv.phase, 'question');
    const q = sim.getCurrentQuestion();
    const res = sim.submitAnswer(q.correctChoiceId);
    assert.equal(res.outcome, 'correct');
  }

  const endRes = sim.nextQuestion();
  assert.equal(endRes.phase, 'summary');
  assert.equal(endRes.roundStars, 9);
  assert.equal(endRes.bestRoundScore, 9);
  assert.equal(endRes.totalStars, 9);
  assert.equal(sim.state.roundsCompleted, 1);

  const persisted = loadProgress(storage);
  assert.equal(persisted.totalStars, 9);
  assert.equal(persisted.bestRoundScore, 9);
  assert.equal(persisted.roundsCompleted, 1);
  assert.equal(persisted.masteredIso2.length, 9);
});

test('corrupt or throwing localStorage degrades safely without crashing', () => {
  const broken = {
    getItem: () => '{bad json',
    setItem: () => {
      throw new Error('QuotaExceeded');
    },
  };
  const loaded = loadProgress(broken);
  assert.equal(loaded.totalStars, 0);
  assert.equal(loaded.bestRoundScore, 0);
  assert.equal(STORAGE_KEY, 'capital_quest_v1');

  const sim = createCapitalQuestSim({ seed: 5, storage: broken });
  assert.doesNotThrow(() => sim.submitAnswer(sim.getCurrentQuestion().correctChoiceId));
  assert.doesNotThrow(() => sim.toggleMuted());
});

test('shipped files have zero runtime CDNs and hub index.html links to Capital Quest', () => {
  const shipped = [
    path.join(gameDir, 'index.html'),
    path.join(gameDir, 'src/styles.css'),
    path.join(gameDir, 'src/data.js'),
    path.join(gameDir, 'src/sim.js'),
    path.join(gameDir, 'src/map.js'),
    path.join(gameDir, 'src/audio.js'),
    path.join(gameDir, 'src/main.js'),
  ];
  for (const file of shipped) {
    const text = fs.readFileSync(file, 'utf8');
    // Allow documentation comment links inside data.js header comment, forbid any runtime URLs in HTML/CSS/code
    const withoutHeaderComments = file.endsWith('data.js')
      ? text.replace(/^\/\*[\s\S]*?\*\//, '')
      : text;
    assert.ok(
      !/https?:\/\//i.test(withoutHeaderComments),
      `external runtime URL found in ${path.relative(repoRoot, file)}`
    );
  }

  const hubHtml = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
  assert.ok(hubHtml.includes('href="capital-quest/index.html"'), 'missing Capital Quest hub tile');
});

console.log(`\nAll ${passed} Capital Quest unit & data accuracy tests passed.`);
