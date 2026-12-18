#!/usr/bin/env node
/**
 * Monster Truck Crush Arena — Unit Test Suite (DOM-free).
 * Run from repo root:
 *   node monster-truck-arena/tests/run-tests.mjs
 */

import assert from 'node:assert/strict';
import { TRUCKS, getTruckById, createTruckThumbnailSvg } from '../src/trucks.js';
import {
  ARENA_WIDTH,
  MILESTONE_STARS,
  MAX_TRUCK_ALTITUDE,
  createSim,
  getGroundAt,
  setTruck,
  setInput,
  triggerJumpBoost,
  triggerHonk,
  stepSim,
  awardStars,
  normalizeAngle,
} from '../src/sim.js';

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  FAIL  ${name}\n        ${err.message}`);
  }
}

console.log('Monster Truck Crush Arena — Unit Tests\n');

test('Truck roster has 5 distinct colorful monster trucks with valid SVG thumbnails', () => {
  assert.equal(TRUCKS.length, 5);
  const ids = new Set(TRUCKS.map((t) => t.id));
  const themes = new Set(TRUCKS.map((t) => t.theme));
  assert.equal(ids.size, 5, 'Truck IDs must be unique');
  assert.equal(themes.size, 5, 'Truck themes must be unique');

  for (const t of TRUCKS) {
    assert.equal(getTruckById(t.id).id, t.id);
    const svg = createTruckThumbnailSvg(t);
    assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'), `${t.id} thumbnail must be valid SVG`);
    assert.ok(svg.includes(t.bodyColor), `${t.id} thumbnail must use its bodyColor`);
  }
  // Fallback returns first truck
  assert.equal(getTruckById('nonexistent').id, TRUCKS[0].id);
});

test('Initial sim state sets up stadium ramps, junk car stacks, and air stars cleanly', () => {
  const sim = createSim({ seed: 42 });
  assert.equal(sim.truckId, TRUCKS[0].id);
  assert.equal(sim.stars, 0);
  assert.equal(sim.trophies, 0);
  assert.equal(sim.ramps.length, 4);
  assert.ok(sim.junkCars.length >= 12, 'Should have multiple stacks of junk cars');
  assert.ok(sim.airStars.length >= 6, 'Should have floating air stars above ramps');
  assert.equal(sim.truck.grounded, true);
});

test('Driving right and left moves the truck smoothly and bounces safely off arena walls', () => {
  const sim = createSim({ seed: 42 });
  const startX = sim.truck.x;

  setInput(sim, 'right', true);
  for (let i = 0; i < 40; i += 1) stepSim(sim, 1 / 60);
  assert.ok(sim.truck.x > startX + 120, 'Driving right must advance truck X');
  assert.equal(sim.truck.dir, 1);

  setInput(sim, 'right', false);
  setInput(sim, 'left', true);
  for (let i = 0; i < 120; i += 1) stepSim(sim, 1 / 60);
  assert.equal(sim.truck.dir, -1);
  assert.ok(sim.truck.x >= 70 && sim.truck.x <= ARENA_WIDTH - 70, 'Truck must stay inside stadium walls');
});

test('Driving through Stack 1 crushes junk cars, spawns flying debris, awards stars, and boosts crowd cheer', () => {
  const sim = createSim({ seed: 42 });
  setInput(sim, 'right', true);

  let sawCrushEvent = false;
  let sawDebris = false;
  for (let i = 0; i < 160; i += 1) {
    const events = stepSim(sim, 1 / 60);
    if (events.some((e) => e.type === 'crush')) sawCrushEvent = true;
    if (sim.debris.length > 0) sawDebris = true;
  }

  assert.equal(sawCrushEvent, true, 'Must emit crush event');
  assert.equal(sawDebris, true, 'Crushing cars must spawn flying car parts');
  assert.ok(sim.carsCrushed >= 3, `Expected >= 3 crushed cars, got ${sim.carsCrushed}`);
  assert.ok(sim.stars >= 3, `Expected >= 3 stars from crushed cars, got ${sim.stars}`);
  assert.ok(sim.crowdExcitement > 0.4, 'Crowd excitement must rise on car crushes');
});

test('Driving up Ramp 1 launches the monster truck into big air', () => {
  const sim = createSim({ seed: 42 });
  // Place truck approaching Ramp 1 at good speed
  sim.truck.x = 760;
  sim.truck.vx = 480;
  sim.truck.y = getGroundAt(sim, sim.truck.x).height;
  setInput(sim, 'right', true);

  let maxHeight = 0;
  let launched = false;
  for (let i = 0; i < 120; i += 1) {
    const events = stepSim(sim, 1 / 60);
    if (events.some((e) => e.type === 'rampLaunch')) launched = true;
    if (sim.truck.y > maxHeight) maxHeight = sim.truck.y;
  }

  assert.equal(launched, true, 'Driving off ramp lip at speed must trigger rampLaunch');
  assert.ok(maxHeight > 170, `Ramp launch must achieve big air (got maxHeight=${Math.round(maxHeight)})`);
  assert.ok(maxHeight <= MAX_TRUCK_ALTITUDE, 'Altitude must stay within stadium ceiling');
});

test('Jump/Boost + holding direction in mid-air performs a 360 flip, awards +3 stars, and fires fireworks', () => {
  const sim = createSim({ seed: 42 });
  sim.truck.x = 400;
  sim.truck.y = getGroundAt(sim, 400).height;
  sim.truck.grounded = true;

  setInput(sim, 'right', true);
  assert.equal(triggerJumpBoost(sim), true);

  let sawFlip = false;
  let sawFirework = false;
  for (let i = 0; i < 120; i += 1) {
    // Mid-air boost halfway up to guarantee big-air flip
    if (i === 24) triggerJumpBoost(sim);
    const events = stepSim(sim, 1 / 60);
    if (events.some((e) => e.type === 'flip')) sawFlip = true;
    if (events.some((e) => e.type === 'firework')) sawFirework = true;
  }

  assert.equal(sawFlip, true, 'Mid-air spin must complete a flip');
  assert.equal(sawFirework, true, 'Flip must launch stadium fireworks');
  assert.ok(sim.flipsCount >= 1);
  assert.ok(sim.stars >= 3);
});

test('Zero fail state: landing upside-down auto-self-rights cleanly back to wheels down', () => {
  const sim = createSim({ seed: 42 });
  sim.truck.x = 300;
  sim.truck.y = 40;
  sim.truck.vy = -260;
  sim.truck.grounded = false;
  sim.truck.angle = Math.PI; // upside down!

  let sawSelfRight = false;
  for (let i = 0; i < 90; i += 1) {
    const events = stepSim(sim, 1 / 60);
    if (events.some((e) => e.type === 'selfRight')) sawSelfRight = true;
  }

  assert.equal(sawSelfRight, true, 'Upside-down landing must trigger joyful auto self-right');
  assert.equal(sim.truck.grounded, true, 'Truck must settle safely back onto its wheels');
  assert.ok(Math.abs(normalizeAngle(sim.truck.angle)) < 0.35, 'Truck must end upright');
});

test('Honk / Roar button pops a wheelie, emits soundwaves, and spikes crowd excitement', () => {
  const sim = createSim({ seed: 42 });
  sim.crowdExcitement = 0.22;
  assert.equal(triggerHonk(sim), true);
  assert.equal(sim.honksCount, 1);
  assert.equal(sim.crowdExcitement, 1.0);
  assert.ok(sim.soundWaves.length >= 3);
  assert.ok(sim.events.some((e) => e.type === 'honk'));
});

test('Switching trucks updates truckId and hops playfully', () => {
  const sim = createSim({ seed: 42 });
  const spec = setTruck(sim, 'shark');
  assert.equal(spec.id, 'shark');
  assert.equal(sim.truckId, 'shark');
  assert.ok(sim.events.some((e) => e.type === 'switchTruck' && e.truckId === 'shark'));
});

test('Milestone celebration awards Golden Trophy, confetti, and fireworks every 10 stars', () => {
  const sim = createSim({ seed: 42 });
  awardStars(sim, MILESTONE_STARS - 1, 500, 100, 'test');
  assert.equal(sim.trophies, 0);
  assert.equal(sim.celebrationTimer, 0);

  awardStars(sim, 1, 500, 100, 'test');
  assert.equal(sim.stars, MILESTONE_STARS);
  assert.equal(sim.trophies, 1);
  assert.ok(sim.celebrationTimer > 2.5, 'Milestone celebration timer must activate');
  assert.ok(sim.fireworks.length >= 4, 'Milestone must launch multiple fireworks');
  assert.ok(sim.confetti.length >= 30, 'Milestone must shower confetti');
  assert.ok(sim.events.some((e) => e.type === 'milestone'));
});

test('Endless arena respawns crushed junk car stacks automatically', () => {
  const sim = createSim({ seed: 42 });
  // Mark all stack-1 cars as crushed and park truck far away
  for (const car of sim.junkCars) {
    if (car.stackId === 'stack-1') {
      car.crushed = true;
      car.crushProgress = 1;
    }
  }
  sim.truck.x = 1800;

  let respawned = false;
  for (let i = 0; i < 320; i += 1) {
    const events = stepSim(sim, 1 / 60);
    if (events.some((e) => e.type === 'respawnStack' && e.stackId === 'stack-1')) {
      respawned = true;
      break;
    }
  }

  assert.equal(respawned, true, 'Crushed junk car stack must respawn for endless fun');
  const freshIntact = sim.junkCars.filter((c) => c.stackId === 'stack-1' && !c.crushed).length;
  assert.equal(freshIntact, 3, 'Respawned stack-1 must have 3 fresh intact cars');
});

console.log(`\nUnit tests complete: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
