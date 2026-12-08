import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { USE_REAL_LOGOS } from '../src/flags.js';
import {
  getLogoUrl,
  getMakerLogoInfo,
  getMakerPaintPalette,
  getOrderedMakers,
  resolveUseRealLogos,
} from '../src/logo-resolver.js';
import { indexWorldData } from '../src/world-loader.js';
import { createDrivingSim, LOGO_HUNT_TARGET_COUNT, SMOKE_POOL_SIZE } from '../src/driving-sim.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MWT_ROOT = path.resolve(__dirname, '..');
const WORLD_JSON_PATH = path.join(MWT_ROOT, 'data', 'world.json');
const REAL_DIR = path.join(MWT_ROOT, 'assets', 'logos', 'real');
const ALT_DIR = path.join(MWT_ROOT, 'assets', 'logos', 'alt');
const ATTR_PATH = path.join(MWT_ROOT, 'assets', 'logos', 'ATTRIBUTION.md');

function loadRealWorld() {
  return indexWorldData(JSON.parse(fs.readFileSync(WORLD_JSON_PATH, 'utf8')));
}

function assertValidSvg(filePath, maxBytes = 32768) {
  assert.equal(fs.existsSync(filePath), true, `Missing SVG: ${filePath}`);
  const buf = fs.readFileSync(filePath);
  assert.ok(buf.length > 64 && buf.length <= maxBytes, `SVG size out of bounds (${buf.length} B): ${filePath}`);
  const text = buf.toString('utf8');
  assert.match(text, /<svg\b[^>]*viewBox="0 0 100 100"/, `Missing viewBox in ${filePath}`);
  assert.match(text, /<title>[^<]+<\/title>/, `Missing <title> in ${filePath}`);
  assert.match(text, /<\/svg>\s*$/, `Missing closing </svg> in ${filePath}`);
  assert.equal(/<script/i.test(text), false, `Forbidden <script> in ${filePath}`);
  const withoutXmlns = text.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '');
  assert.equal(/https?:\/\//i.test(withoutXmlns), false, `Forbidden external URL in ${filePath}`);
  return text;
}

test('SVG audit: every maker in world.json has valid, small real and look-alike SVGs plus ATTRIBUTION.md', () => {
  const world = loadRealWorld();
  assert.ok(world.makers.length >= 35, `Expected >= 35 makers, got ${world.makers.length}`);
  assert.equal(fs.existsSync(ATTR_PATH), true, 'Missing assets/logos/ATTRIBUTION.md');

  const attrText = fs.readFileSync(ATTR_PATH, 'utf8');
  assert.match(attrText, /USE_REAL_LOGOS\s*=\s*false/);
  assert.match(attrText, /CC0 1\.0/);
  for (const id of ['alfa-romeo', 'byd', 'dodge', 'holden', 'jaguar', 'land-rover', 'mercedes-benz']) {
    assert.ok(attrText.includes(id), `ATTRIBUTION.md missing recreation entry for ${id}`);
  }

  let realTotalBytes = 0;
  let altTotalBytes = 0;

  for (const maker of world.makers) {
    const realFile = path.join(REAL_DIR, `${maker.realLogoId}.svg`);
    const altFile = path.join(ALT_DIR, `${maker.altLogoId}.svg`);
    const realText = assertValidSvg(realFile, 32768);
    const altText = assertValidSvg(altFile, 8192);
    assert.notEqual(realText, altText, `Real and alt SVGs must differ for ${maker.id}`);
    realTotalBytes += fs.statSync(realFile).size;
    altTotalBytes += fs.statSync(altFile).size;
  }

  assert.ok(realTotalBytes < 350 * 1024, `Real logo folder too large: ${realTotalBytes} B`);
  assert.ok(altTotalBytes < 220 * 1024, `Alt logo folder too large: ${altTotalBytes} B`);
});

test('USE_REAL_LOGOS & logo-resolver cleanly swap names, logoIds, and isolated asset paths for all 41 makers', () => {
  const world = loadRealWorld();
  assert.equal(USE_REAL_LOGOS, true);
  assert.equal(resolveUseRealLogos(null), true);
  assert.equal(resolveUseRealLogos(undefined), true);
  assert.equal(resolveUseRealLogos(false), false);

  for (const maker of world.makers) {
    const realInfo = getMakerLogoInfo(maker, true);
    const altInfo = getMakerLogoInfo(maker, false);
    const defaultInfo = getMakerLogoInfo(maker, null);

    assert.equal(defaultInfo.name, realInfo.name);
    assert.equal(defaultInfo.src, realInfo.src);
    assert.equal(realInfo.name, maker.name);
    assert.equal(altInfo.name, maker.altName);
    assert.equal(realInfo.src, `assets/logos/real/${maker.realLogoId}.svg`);
    assert.equal(altInfo.src, `assets/logos/alt/${maker.altLogoId}.svg`);
    assert.notEqual(realInfo.name, altInfo.name);
    assert.notEqual(realInfo.src, altInfo.src);
    assert.equal(getLogoUrl(maker.realLogoId, true), realInfo.src);
    assert.equal(getLogoUrl(maker.altLogoId, false), altInfo.src);

    const palette = getMakerPaintPalette(maker.id);
    assert.equal(palette.length, 3);
  }

  const ordered = getOrderedMakers(world.makers);
  assert.equal(ordered.length, world.makers.length);
  assert.equal(ordered[0].id, 'ferrari');
});

test('Garage sim supports revving, smoke pool, turntable drag, and maker selection without timers or fail states', () => {
  const events = [];
  const sim = createDrivingSim({ onEvent: (type, payload) => events.push({ type, payload }) });

  sim.enterGarage('porsche');
  assert.equal(sim.state.activeScene, 'garage');
  assert.equal(sim.state.equippedMakerId, 'porsche');
  assert.equal(sim.state.gal.hasTimer, false);
  assert.equal(sim.state.gal.hasFailState, false);
  assert.equal(sim.state.gal.over, false);

  const startAngle = sim.state.garage.turntableAngle;
  sim.dragGarage(0.45);
  assert.notEqual(sim.state.garage.turntableAngle, startAngle);

  sim.triggerGarageRev();
  assert.equal(sim.state.garage.revCount, 1);
  assert.equal(sim.state.garage.smoke.length, SMOKE_POOL_SIZE);
  assert.ok(sim.state.garage.smoke.some((p) => p.active), 'Rev must spawn active exhaust smoke puffs');
  assert.ok(events.some((e) => e.type === 'garageRev'));

  for (let i = 0; i < 30; i++) sim.step(1 / 60);
  sim.selectGarageMaker('lamborghini');
  assert.equal(sim.state.equippedMakerId, 'lamborghini');
  assert.equal(sim.state.garage.revCount, 2);
});

test('Free-Smash sim has endless targets, auto-righting, zero timer, and zero fail state over 180s', () => {
  const world = loadRealWorld();
  const sim = createDrivingSim();
  const italy = world.countriesById.get('IT');

  sim.enterFreeSmash(italy);
  assert.equal(sim.state.activeScene, 'free-smash');
  assert.equal(sim.state.gal.hasTimer, false);
  assert.equal(sim.state.gal.hasFailState, false);
  assert.equal(sim.state.gal.over, false);

  sim.setInputs({ go: true, right: true, nitro: true });
  for (let i = 0; i < 180 * 20; i++) {
    sim.step(0.05);
    assert.ok(Math.abs(sim.state.stadium.truck.roll) <= 0.25, 'Truck must stay auto-righted');
    assert.ok(Math.abs(sim.state.stadium.truck.pitch) <= 0.52, 'Truck pitch must stay upright');
  }
  assert.equal(sim.state.gal.over, false);
  assert.equal(sim.state.activeScene, 'free-smash');
});

test('Logo Hunt sim completes 3+ rounds with any-smash scoring and zero fail state or timer', () => {
  const world = loadRealWorld();
  const events = [];
  const sim = createDrivingSim({ onEvent: (type, payload) => events.push({ type, payload }) });
  const italy = world.countriesById.get('IT');

  sim.enterLogoHunt(world, italy, 123);
  assert.equal(sim.state.activeScene, 'logo-hunt');
  assert.equal(sim.state.gal.hasTimer, false);
  assert.equal(sim.state.gal.hasFailState, false);
  assert.equal(sim.state.logoHunt.targets.length, LOGO_HUNT_TARGET_COUNT);

  const uniqueMakers = new Set(sim.state.logoHunt.targets.map((t) => t.makerId));
  assert.equal(uniqueMakers.size, LOGO_HUNT_TARGET_COUNT);

  // Smash a distractor first -> still scores, zero fail state, round stays 1
  const distractor = sim.state.logoHunt.targets.find((t) => !t.isTarget);
  sim.state.stadium.truck.x = distractor.x;
  sim.state.stadium.truck.z = distractor.z;
  sim.state.stadium.truck.y = 0;
  sim.step(1 / 60);
  assert.equal(sim.state.stadium.crushCount, 1);
  assert.equal(sim.state.logoHunt.roundsCompleted, 0);
  assert.equal(sim.state.gal.over, false);

  // Complete 3 rounds by smashing each matching glowing target
  for (let r = 0; r < 3; r++) {
    const tgt = sim.state.logoHunt.targets.find((t) => t.isTarget);
    assert.ok(tgt, `Round ${r + 1} missing target`);
    sim.state.stadium.truck.x = tgt.x;
    sim.state.stadium.truck.z = tgt.z;
    sim.state.stadium.truck.y = 0;
    sim.step(1 / 60);
    // Advance through celebration timer into next round
    for (let i = 0; i < 40; i++) sim.step(0.05);
  }

  assert.equal(sim.state.logoHunt.roundsCompleted, 3);
  assert.equal(sim.state.logoHunt.round, 4);
  assert.equal(sim.state.gal.over, false);
  assert.equal(events.filter((e) => e.type === 'logoHuntWin').length, 3);
});
