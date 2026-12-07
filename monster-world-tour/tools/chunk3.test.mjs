import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { indexWorldData } from '../src/world-loader.js';
import {
  countBehind,
  countGlobeSummary,
  createSessionSeen,
  markCountryVisited,
  unionIds,
} from '../src/tour-counters.js';
import {
  ARENA_RADIUS,
  createDrivingSim,
  FIREWORK_POOL_SIZE,
  MAX_ZOOM,
  MIN_ZOOM,
} from '../src/driving-sim.js';
import { findContinentAt, WORLD_CONTINENTS } from '../src/world-map.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE_PATH = path.resolve(__dirname, '../data/world.fixture.temp.json');

function loadTempFixture() {
  const raw = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'));
  return indexWorldData(raw);
}

test('temporary 3-country fixture matches agreed world.json schema', () => {
  const world = loadTempFixture();
  assert.equal(world._temporary, true);
  assert.equal(world.countries.length, 3);
  assert.deepEqual(
    world.countries.map((c) => c.id),
    ['IT', 'JP', 'SE']
  );

  for (const country of world.countries) {
    assert.match(country.id, /^[A-Z]{2}$/);
    assert.ok(typeof country.capital === 'string' && country.capital.length > 0);
    assert.ok(Number.isFinite(country.lat) && Number.isFinite(country.lon));
    assert.equal(country.flagAsset, country.id);
    assert.ok(Array.isArray(country.theme.colors) && country.theme.colors.length >= 3);
    assert.ok(Array.isArray(country.theme.crowdPalette) && country.theme.crowdPalette.length >= 3);
    assert.ok(Array.isArray(country.theme.landmarks) && country.theme.landmarks.length >= 2);
    assert.ok(typeof country.theme.groundTint === 'string');
    assert.ok(country.source && country.source.url && country.source.accessed);
  }

  assert.equal(world.makers.length, 6);
  for (const maker of world.makers) {
    assert.match(maker.id, /^[a-z0-9-]+$/);
    assert.ok(world.countriesById.has(maker.countryId));
    assert.ok(maker.realLogoId && maker.altLogoId && maker.altName);
  }
});

test('unionIds and countBehind deduplicate and remain loop-safe across revisits', () => {
  const world = loadTempFixture();
  assert.deepEqual(unionIds(['a', 'b'], ['b', 'c'], ['', null, 'a']), ['a', 'b', 'c']);

  const seen = createSessionSeen();
  const initialSummary = countGlobeSummary(world, seen);
  assert.equal(initialSummary.unseenCountries, 3);
  assert.equal(initialSummary.unseenMakers, 6);

  const behindIT = countBehind(world, seen, { kind: 'country', id: 'IT' });
  assert.deepEqual(behindIT.countries, ['IT', 'JP', 'SE']);
  assert.deepEqual(behindIT.makers, ['ferrari', 'lamborghini']);
  assert.equal(behindIT.stamps.length, 4);

  // Visit Italy twice — must never inflate or double-decrement counts
  assert.equal(markCountryVisited(seen, world, 'IT'), true);
  assert.equal(markCountryVisited(seen, world, 'IT'), false);

  const afterIT = countGlobeSummary(world, seen);
  assert.equal(afterIT.visitedCountries, 1);
  assert.equal(afterIT.unseenCountries, 2);
  assert.equal(afterIT.unseenMakers, 6);

  // Mark Italy's makers seen and confirm countBehind updates cleanly
  seen.makers.add('ferrari');
  const behindIT2 = countBehind(world, seen, { kind: 'country', id: 'IT' });
  assert.deepEqual(behindIT2.makers, ['lamborghini']);
  assert.deepEqual(behindIT2.countries, ['JP', 'SE']);
});

test('driving sim handles globe spin/zoom, country theming, pedals, crushes, and back-to-globe', () => {
  const world = loadTempFixture();
  const events = [];
  const sim = createDrivingSim({ onEvent: (type, payload) => events.push({ type, payload }) });

  // Globe spin & zoom clamping
  const startLon = sim.state.globe.lonDeg;
  sim.dragGlobe(25, 10);
  assert.notEqual(sim.state.globe.lonDeg, startLon);
  sim.zoomGlobe(10);
  assert.equal(sim.state.globe.zoom, MAX_ZOOM);
  sim.zoomGlobe(0.01);
  assert.equal(sim.state.globe.zoom, MIN_ZOOM);

  // Enter Italy stadium
  const italy = world.countriesById.get('IT');
  sim.enterCountry(italy);
  assert.equal(sim.state.activeScene, 'stadium');
  assert.equal(sim.state.activeCountry.id, 'IT');
  assert.equal(sim.state.stadium.fireworks.length, FIREWORK_POOL_SIZE);

  // Drive with GO pedal + STEER + JUMP + NITRO + HORN
  const startX = sim.state.stadium.truck.x;
  sim.setInputs({ go: true });
  for (let i = 0; i < 90; i++) sim.step(1 / 60);
  assert.notEqual(sim.state.stadium.truck.x, startX);
  assert.ok(
    Math.hypot(sim.state.stadium.truck.x, sim.state.stadium.truck.z) <= ARENA_RADIUS + 0.01
  );

  // Jump pedal lifts truck off the ground when grounded
  for (let i = 0; i < 60 && !sim.state.stadium.truck.onGround; i++) sim.step(1 / 60);
  const jumped = sim.triggerJump();
  assert.equal(jumped, true);
  sim.step(1 / 60);
  assert.ok(sim.state.stadium.truck.y > 0);

  // Horn pedal fires event + fireworks
  sim.triggerHorn();
  assert.ok(events.some((e) => e.type === 'horn'));

  // Place truck directly on a crushable car and step to verify crush & score increment
  const car0 = sim.state.stadium.cars[0];
  sim.state.stadium.truck.x = car0.x;
  sim.state.stadium.truck.z = car0.z;
  sim.state.stadium.truck.y = 0;
  sim.step(1 / 60);
  assert.equal(car0.crush, 1);
  assert.ok(sim.state.stadium.crushCount >= 1);

  // Back to globe
  sim.returnToGlobe();
  assert.equal(sim.state.activeScene, 'globe');
});

test('globe atlas renders 6 distinct colour-coded continents with ocean gaps and no decorative star', () => {
  assert.equal(WORLD_CONTINENTS.length, 6);
  assert.deepEqual(
    WORLD_CONTINENTS.map((c) => c.id),
    ['north_america', 'south_america', 'europe', 'africa', 'asia', 'oceania']
  );

  // All 6 continents have distinct colours so Europe, Africa, and Asia never merge visually
  const uniqueColors = new Set(WORLD_CONTINENTS.map((c) => c.color.toLowerCase()));
  assert.equal(uniqueColors.size, 6);

  // Country pin coordinates land on the right continents
  assert.equal(findContinentAt(12.5, 41.9), 'europe'); // Italy
  assert.equal(findContinentAt(18.6, 60.1), 'europe'); // Sweden
  assert.equal(findContinentAt(138.2, 36.2), 'asia'); // Japan
  assert.equal(findContinentAt(-98.0, 39.0), 'north_america'); // USA
  assert.equal(findContinentAt(-51.9, -14.2), 'south_america'); // Brazil
  assert.equal(findContinentAt(20.0, 5.0), 'africa'); // Central Africa
  assert.equal(findContinentAt(134.0, -25.0), 'oceania'); // Australia

  // Ocean & inland-sea gaps keep continents visibly separated
  assert.equal(findContinentAt(16.0, 35.5), null); // Mediterranean Sea
  assert.equal(findContinentAt(38.0, 20.0), null); // Red Sea
  assert.equal(findContinentAt(-35.0, 25.0), null); // Atlantic Ocean
  assert.equal(findContinentAt(126.0, -12.0), null); // Timor Sea
  assert.equal(findContinentAt(51.0, 41.0), null); // Caspian Sea
  assert.equal(findContinentAt(34.0, 43.0), null); // Black Sea

  // Guardrail: no decorative star polygon in play.html
  const playHtml = fs.readFileSync(path.resolve(__dirname, '../play.html'), 'utf8');
  assert.equal(playHtml.includes('spectacle-star'), false);
});
