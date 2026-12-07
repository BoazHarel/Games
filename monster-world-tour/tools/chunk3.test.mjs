import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { getCountryMakerViews, indexWorldData, WORLD_DATA_URL } from '../src/world-loader.js';
import { USE_REAL_LOGOS } from '../src/flags.js';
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
import { buildStadiumTheme, LANDMARK_ARCHETYPES } from '../src/stadium-theme.js';
import { renderFlagDataUrl } from '../src/flag-art.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORLD_JSON_PATH = path.resolve(__dirname, '../data/world.json');
const TEMP_FIXTURE_PATH = path.resolve(__dirname, '../data/world.fixture.temp.json');

function loadRealWorld() {
  const raw = JSON.parse(fs.readFileSync(WORLD_JSON_PATH, 'utf8'));
  return indexWorldData(raw);
}

test('game uses real data/world.json (46 countries, 41 makers) and temp fixture is removed', () => {
  assert.equal(WORLD_DATA_URL, './data/world.json');
  assert.equal(fs.existsSync(TEMP_FIXTURE_PATH), false);

  const world = loadRealWorld();
  assert.equal(world.countries.length, 46);
  assert.equal(world.makers.length, 41);
  assert.equal(world.continents.length, 6);
});

test('every one of the 46 countries in world.json loads, themes, renders flag, and enters stadium cleanly', () => {
  const world = loadRealWorld();
  const sim = createDrivingSim();
  const seen = createSessionSeen();
  const archetypeSet = new Set(LANDMARK_ARCHETYPES);

  for (const country of world.countries) {
    const theme = buildStadiumTheme(country);
    assert.equal(theme.countryId, country.id);
    assert.match(theme.skyColor, /^#[0-9a-fA-F]{6}$/);
    assert.match(theme.groundTint, /^#[0-9a-fA-F]{6}$/);
    assert.equal(theme.wallColors.length, 3);
    assert.equal(theme.crowdPalette.length, 3);
    assert.ok(archetypeSet.has(theme.leftLandmark), `Bad left landmark for ${country.id}: ${theme.leftLandmark}`);
    assert.ok(archetypeSet.has(theme.rightLandmark), `Bad right landmark for ${country.id}: ${theme.rightLandmark}`);

    const flagUrl = renderFlagDataUrl(country);
    assert.ok(flagUrl.startsWith('data:image/svg+xml;utf8,'), `Invalid flag URL for ${country.id}`);

    const behind = countBehind(world, seen, { kind: 'country', id: country.id });
    assert.ok(Array.isArray(behind.countries) && Array.isArray(behind.makers) && Array.isArray(behind.stamps));

    sim.enterCountry(country);
    assert.equal(sim.state.activeScene, 'stadium');
    assert.equal(sim.state.activeCountry.id, country.id);
  }
});

test('makerView and USE_REAL_LOGOS flip real vs alt maker badges cleanly', () => {
  const world = loadRealWorld();
  const italy = world.countriesById.get('IT');
  assert.equal(USE_REAL_LOGOS, true);

  const realViews = getCountryMakerViews(world, italy, true);
  const altViews = getCountryMakerViews(world, italy, false);
  assert.equal(realViews.length, 5);
  assert.equal(altViews.length, 5);
  assert.equal(realViews.some((m) => m.name === 'Ferrari'), true);
  assert.equal(altViews.some((m) => m.name === 'Ferrari'), false);
  assert.notEqual(realViews[0].logoId, altViews[0].logoId);
});

test('unionIds and countGlobeSummary deduplicate and remain loop-safe across revisits', () => {
  const world = loadRealWorld();
  const seen = createSessionSeen();

  const behindIT = countBehind(world, seen, { kind: 'country', id: 'IT' });
  const behindFR = countBehind(world, seen, { kind: 'country', id: 'FR' });
  const combined = unionIds(behindIT, behindFR);
  assert.ok(combined.countries.includes('CH'));
  assert.equal(combined.countries.filter((id) => id === 'CH').length, 1);

  const initialSummary = countGlobeSummary(world, seen);
  assert.equal(initialSummary.unseenCountries, 46);
  assert.equal(initialSummary.unseenMakers, 41);

  assert.equal(markCountryVisited(seen, world, 'BR'), true);
  assert.equal(markCountryVisited(seen, world, 'BR'), false);

  const afterBR = countGlobeSummary(world, seen);
  assert.equal(afterBR.visitedCountries, 1);
  assert.equal(afterBR.unseenCountries, 45);
  assert.equal(afterBR.unseenMakers, 41);
});

test('driving sim handles globe spin/zoom, country entry, pedals, crushes, and back-to-globe', () => {
  const world = loadRealWorld();
  const events = [];
  const sim = createDrivingSim({ onEvent: (type, payload) => events.push({ type, payload }) });

  const startLon = sim.state.globe.lonDeg;
  sim.dragGlobe(25, 10);
  assert.notEqual(sim.state.globe.lonDeg, startLon);
  sim.zoomGlobe(10);
  assert.equal(sim.state.globe.zoom, MAX_ZOOM);
  sim.zoomGlobe(0.01);
  assert.equal(sim.state.globe.zoom, MIN_ZOOM);

  const brazil = world.countriesById.get('BR');
  sim.enterCountry(brazil);
  assert.equal(sim.state.activeScene, 'stadium');
  assert.equal(sim.state.activeCountry.id, 'BR');
  assert.equal(sim.state.stadium.fireworks.length, FIREWORK_POOL_SIZE);

  const startX = sim.state.stadium.truck.x;
  sim.setInputs({ go: true });
  for (let i = 0; i < 90; i++) sim.step(1 / 60);
  assert.notEqual(sim.state.stadium.truck.x, startX);
  assert.ok(
    Math.hypot(sim.state.stadium.truck.x, sim.state.stadium.truck.z) <= ARENA_RADIUS + 0.01
  );

  for (let i = 0; i < 60 && !sim.state.stadium.truck.onGround; i++) sim.step(1 / 60);
  const jumped = sim.triggerJump();
  assert.equal(jumped, true);
  sim.step(1 / 60);
  assert.ok(sim.state.stadium.truck.y > 0);

  sim.triggerHorn();
  assert.ok(events.some((e) => e.type === 'horn'));

  const car0 = sim.state.stadium.cars[0];
  sim.state.stadium.truck.x = car0.x;
  sim.state.stadium.truck.z = car0.z;
  sim.state.stadium.truck.y = 0;
  sim.step(1 / 60);
  assert.equal(car0.crush, 1);
  assert.ok(sim.state.stadium.crushCount >= 1);

  sim.returnToGlobe();
  assert.equal(sim.state.activeScene, 'globe');
});

test('globe atlas renders 6 distinct colour-coded continents with ocean gaps and no decorative star', () => {
  assert.equal(WORLD_CONTINENTS.length, 6);
  assert.deepEqual(
    WORLD_CONTINENTS.map((c) => c.id),
    ['north_america', 'south_america', 'europe', 'africa', 'asia', 'oceania']
  );

  const uniqueColors = new Set(WORLD_CONTINENTS.map((c) => c.color.toLowerCase()));
  assert.equal(uniqueColors.size, 6);

  assert.equal(findContinentAt(12.8333, 42.8333), 'europe'); // Italy
  assert.equal(findContinentAt(15.0, 62.0), 'europe'); // Sweden
  assert.equal(findContinentAt(138.0, 36.0), 'asia'); // Japan
  assert.equal(findContinentAt(-97.0, 38.0), 'north_america'); // USA
  assert.equal(findContinentAt(-55.0, -10.0), 'south_america'); // Brazil
  assert.equal(findContinentAt(20.0, 5.0), 'africa'); // Central Africa
  assert.equal(findContinentAt(133.0, -27.0), 'oceania'); // Australia

  assert.equal(findContinentAt(16.0, 35.5), null); // Mediterranean Sea
  assert.equal(findContinentAt(38.0, 20.0), null); // Red Sea
  assert.equal(findContinentAt(-35.0, 25.0), null); // Atlantic Ocean
  assert.equal(findContinentAt(126.0, -12.0), null); // Timor Sea
  assert.equal(findContinentAt(51.0, 41.0), null); // Caspian Sea
  assert.equal(findContinentAt(34.0, 43.0), null); // Black Sea

  const playHtml = fs.readFileSync(path.resolve(__dirname, '../play.html'), 'utf8');
  assert.equal(playHtml.includes('spectacle-star'), false);
});
