import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { indexWorldData } from '../src/world-loader.js';
import { createRun, stampIdsFor } from '../src/sim.js';
import { createMemoryStorage, createSaveStore } from '../src/storage.js';
import { createDrivingSim } from '../src/driving-sim.js';
import {
  buildGeoGateQuestions,
  buildPassportSummary,
  computeVisualPinCoords,
  GARAGE_REV_KEY,
  GEO_GATE_ARCH_SLOTS,
  loadGarageRevCount,
  saveGarageRevCount,
  WORLD_CUP_DURATION_SEC,
} from '../src/world-cup.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORLD_JSON_PATH = path.resolve(__dirname, '../data/world.json');

function loadRealWorld() {
  return indexWorldData(JSON.parse(fs.readFileSync(WORLD_JSON_PATH, 'utf8')));
}

test('buildGeoGateQuestions builds valid 3-arch Flag/Capital/Neighbor challenges for all 46 countries', () => {
  const world = loadRealWorld();

  for (const country of world.countries) {
    const questions = buildGeoGateQuestions(world, country, 17);
    const hasBorders = Array.isArray(country.borders) && country.borders.length > 0;
    assert.equal(questions.length, hasBorders ? 3 : 2, `Unexpected gate count for ${country.id}`);
    assert.equal(questions[0].gateId, `${country.id}:flag`);
    assert.equal(questions[1].gateId, `${country.id}:capital`);
    if (hasBorders) {
      assert.equal(questions[2].gateId, `${country.id}:neighbor`);
    }

    for (const q of questions) {
      assert.equal(q.choices.length, GEO_GATE_ARCH_SLOTS.length);
      const correctCount = q.choices.filter((c) => c.isCorrect).length;
      assert.equal(correctCount, 1, `${q.gateId} must have exactly 1 correct arch`);
      assert.ok(q.prompt.length > 8, `${q.gateId} missing prompt`);
      assert.ok(q.hint.length > 8, `${q.gateId} missing hint`);

      const ids = new Set(q.choices.map((c) => c.choiceId));
      assert.equal(ids.size, 3, `${q.gateId} choices must be distinct`);

      if (q.kind === 'neighbor') {
        const borderSet = new Set(country.borders);
        for (const ch of q.choices) {
          if (ch.isCorrect) {
            assert.equal(borderSet.has(ch.choiceId), true, `${q.gateId} correct choice must border ${country.id}`);
          } else {
            assert.equal(borderSet.has(ch.choiceId), false, `${q.gateId} distractor must not border ${country.id}`);
            assert.notEqual(ch.choiceId, country.id);
          }
        }
      }
    }
  }
});

test('buildPassportSummary groups all 46 countries across 6 continents with honest deduplicated counts', () => {
  const world = loadRealWorld();
  const storage = createMemoryStorage();
  const store = createSaveStore({ storage, world });

  store.recordVisit('country', 'IT');
  store.recordVisit('country', 'IT'); // duplicate visit must not inflate
  store.recordVisit('country', 'JP');
  store.awardStamp('IT:flag');
  store.awardStamp('IT:flag'); // duplicate stamp must not inflate
  store.awardStamp('JP:capital');
  store.recordCrush({ scene: 'stadium', countryId: 'IT', carIndex: 0, seq: 1 });

  const summary = buildPassportSummary(world, store.loadSave());
  assert.equal(summary.totalCountries, 46);
  assert.equal(summary.continents.length, 6);
  assert.equal(summary.visitedCountries, 2);
  assert.equal(summary.earnedStamps, 2);
  assert.equal(summary.crushCount, 1);

  const expectedTotalStamps = world.countries.reduce((acc, c) => acc + stampIdsFor(c).length, 0);
  assert.equal(summary.totalStamps, expectedTotalStamps);

  const europe = summary.continents.find((c) => c.name === 'Europe');
  const asia = summary.continents.find((c) => c.name === 'Asia');
  assert.equal(europe.visitedCount, 1);
  assert.equal(europe.totalCount, 22);
  assert.equal(asia.visitedCount, 1);
  assert.equal(asia.totalCount, 8);
});

test('companion garage rev persistence uses localStorage safely without altering mwt_save_v1', () => {
  const mem = createMemoryStorage();
  assert.equal(loadGarageRevCount(mem), 0);
  assert.equal(saveGarageRevCount(7, mem), true);
  assert.equal(mem.getItem(GARAGE_REV_KEY), '7');
  assert.equal(loadGarageRevCount(mem), 7);
  assert.equal(mem.getItem('mwt_save_v1'), null);

  mem.setItem(GARAGE_REV_KEY, 'not-a-number');
  assert.equal(loadGarageRevCount(mem), 0);

  const throwingStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('quota');
    },
  };
  assert.equal(loadGarageRevCount(throwingStore), 0);
  assert.equal(saveGarageRevCount(3, throwingStore), false);
});

test('computeVisualPinCoords declusters Europe pins without mutating world.json data', () => {
  const world = loadRealWorld();
  const rawEurope = world.countries.filter((c) => c.continent === 'Europe');
  const origCoords = rawEurope.map((c) => ({ id: c.id, lat: c.lat, lon: c.lon }));

  const visual = computeVisualPinCoords(world.countries);
  assert.equal(visual.length, world.countries.length);

  // Ensure world.countries was not mutated
  rawEurope.forEach((c, idx) => {
    assert.equal(c.lat, origCoords[idx].lat);
    assert.equal(c.lon, origCoords[idx].lon);
  });

  const minPairDist = (list) => {
    let minD = Infinity;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        const cosLat = Math.max(0.32, Math.cos(((a.lat + b.lat) * 0.5 * Math.PI) / 180));
        const d = Math.hypot(b.lat - a.lat, (b.lon - a.lon) * cosLat);
        if (d < minD) minD = d;
      }
    }
    return minD;
  };

  const visualEurope = visual.filter((v) => v.continent === 'Europe');
  const rawMin = minPairDist(rawEurope);
  const declusteredMin = minPairDist(visualEurope);
  assert.ok(
    declusteredMin > rawMin * 2.2,
    `Expected Europe pin min spacing to improve significantly: raw=${rawMin.toFixed(2)} vs new=${declusteredMin.toFixed(2)}`
  );
  assert.ok(declusteredMin >= 3.0, `Expected declustered Europe min spacing >= 3.0 deg, got ${declusteredMin.toFixed(2)}`);
});

test('World Cup sim + storage: 90s timer, Geo Gate miss/retry/skip/pass, and crush reload persistence', () => {
  const world = loadRealWorld();
  const italy = world.countriesById.get('IT');
  const backing = createMemoryStorage();
  const store = createSaveStore({ storage: backing, world });

  const events = [];
  const cupRun = createRun(world, { mode: 'cup', countryId: 'IT', seed: 11 });
  const sim = createDrivingSim({
    onEvent: (type, payload) => {
      events.push({ type, payload });
      if (type === 'crush') {
        store.recordCrush({ scene: 'stadium', countryId: 'IT', carIndex: payload.carIndex, seq: payload.seq });
      } else if (type === 'geoGateDriveThrough') {
        const res = store.applyGate(cupRun, {
          gateId: payload.gateId,
          choiceId: payload.choiceId,
          action: 'answer',
        });
        assert.equal(res.locked, false);
        if (res.status === 'correct') {
          sim.resolveGeoGateOutcome('correct', payload.slotIndex);
        } else {
          sim.resolveGeoGateOutcome('wrong', payload.slotIndex, payload.hint);
        }
      }
    },
  });

  sim.enterCountry(italy, world, 11);
  assert.equal(sim.state.worldCup.active, true);
  assert.equal(sim.state.worldCup.timeRemaining, WORLD_CUP_DURATION_SEC);
  assert.equal(sim.state.worldCup.arches.length, 3);

  // Step past gateCooldown
  for (let i = 0; i < 45; i++) sim.step(1 / 60);
  assert.ok(sim.state.worldCup.timeRemaining < WORLD_CUP_DURATION_SEC);

  // Drive through WRONG arch on Flag Gate -> miss hint, zero lock, zero passport bump
  const wrongArch = sim.state.worldCup.arches.find((a) => !a.isCorrect);
  sim.state.stadium.truck.x = wrongArch.x;
  sim.state.stadium.truck.z = wrongArch.z;
  sim.step(1 / 60);

  assert.equal(sim.state.worldCup.gateState, 'miss');
  assert.ok(sim.state.worldCup.missHint.length > 0);
  assert.equal(cupRun.locked, false);
  assert.deepEqual(store.loadSave().passportStamps, []);

  // Retry re-opens gate with zero passport bump
  store.applyGate(cupRun, { gateId: 'IT:flag', action: 'retry' });
  sim.retryGeoGate();
  assert.equal(sim.state.worldCup.gateState, 'active');
  assert.deepEqual(store.loadSave().passportStamps, []);

  // Step past retry cooldown & drive through CORRECT Flag arch -> stamp earned!
  for (let i = 0; i < 45; i++) sim.step(1 / 60);
  const rightArch = sim.state.worldCup.arches.find((a) => a.isCorrect);
  sim.state.stadium.truck.x = rightArch.x;
  sim.state.stadium.truck.z = rightArch.z;
  sim.step(1 / 60);

  assert.equal(sim.state.worldCup.gateState, 'celebrate');
  assert.deepEqual(store.loadSave().passportStamps, ['IT:flag']);

  // Advance celebration timer -> moves to Capital Gate; skip it without passport bump
  for (let i = 0; i < 95; i++) sim.step(1 / 60);
  assert.equal(sim.getActiveGeoGate().gateId, 'IT:capital');
  store.applyGate(cupRun, { gateId: 'IT:capital', action: 'skip' });
  sim.skipGeoGate();
  assert.equal(sim.getActiveGeoGate().gateId, 'IT:neighbor');
  assert.deepEqual(store.loadSave().passportStamps, ['IT:flag']);

  // Crush a car -> persists to mwt_save_v1
  const countBeforeCrush = store.loadSave().crushCount;
  const targetCar = sim.state.stadium.cars.find((c) => c.crush === 0) || sim.state.stadium.cars[0];
  targetCar.crush = 0;
  sim.state.stadium.truck.x = targetCar.x;
  sim.state.stadium.truck.z = targetCar.z;
  sim.state.stadium.truck.y = 0;
  sim.step(1 / 60);
  const countAfterCrush = store.loadSave().crushCount;
  assert.equal(countAfterCrush, countBeforeCrush + 1);

  // Finish 90s show
  sim.advanceWorldCupTime(90);
  assert.equal(sim.state.worldCup.finished, true);
  assert.ok(events.some((e) => e.type === 'worldCupComplete'));

  // Simulate reload: new save store over same backing storage keeps crushCount & stamps,
  // and crushing car 0 again with hydrated monotonic seq increments cleanly!
  const reloadedStore = createSaveStore({ storage: backing, world });
  const reloadedSave = reloadedStore.loadSave();
  assert.equal(reloadedSave.crushCount, countAfterCrush);
  assert.deepEqual(reloadedSave.passportStamps, ['IT:flag']);

  const sim2 = createDrivingSim({
    onEvent: (type, payload) => {
      if (type === 'crush') {
        reloadedStore.recordCrush({ scene: 'stadium', countryId: 'IT', carIndex: payload.carIndex, seq: payload.seq });
      }
    },
  });
  sim2.hydrateProgress({ crushCount: reloadedSave.crushCount, crushSeq: reloadedSave.crushCount });
  sim2.enterCountry(italy, world, 12);
  sim2.state.stadium.truck.x = sim2.state.stadium.cars[0].x;
  sim2.state.stadium.truck.z = sim2.state.stadium.cars[0].z;
  sim2.step(1 / 60);
  assert.equal(reloadedStore.loadSave().crushCount, countAfterCrush + 1);
});
