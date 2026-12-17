#!/usr/bin/env node
/**
 * Monster Truck Wash & Tune-Up — Automated Node unit & static guardrail tests.
 * Run from repo root: node monster-truck-wash/tests/run-tests.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  STAGE_W,
  STAGE_H,
  VEHICLES,
  VEHICLE_BY_ID,
  WASH_TOOLS,
  REPAIR_TOOLS,
  renderVehicleIconSvg,
  renderToolIconSvg,
} from '../src/vehicles.js';
import {
  STORAGE_KEY,
  CLEAN_COMPLETE_THRESHOLD,
  createTruckWashSim,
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

console.log('Monster Truck Wash & Tune-Up — Unit & Guardrail Tests');

test('catalog defines 5 unique kid-favorite vehicles with valid mud zones, repairs, and icon-only SVGs', () => {
  assert.equal(VEHICLES.length, 5);
  const ids = new Set();
  const repairIds = new Set(REPAIR_TOOLS.map((t) => t.id));

  for (const v of VEHICLES) {
    assert.ok(v.id && !ids.has(v.id), `duplicate/empty vehicle id: ${v.id}`);
    ids.add(v.id);
    assert.equal(VEHICLE_BY_ID[v.id], v);
    assert.ok(v.mudZones.length >= 4, `${v.id} must have >= 4 mud zones`);
    assert.equal(v.repairs.length, 4, `${v.id} must have 4 repair targets`);

    for (const z of v.mudZones) {
      assert.ok(z.x > 0 && z.x < STAGE_W && z.y > 0 && z.y < STAGE_H);
      assert.ok(z.rx > 10 && z.ry > 10);
    }

    const seenRepairs = new Set();
    for (const r of v.repairs) {
      assert.ok(repairIds.has(r.id), `unknown repair id ${r.id} on ${v.id}`);
      assert.ok(!seenRepairs.has(r.id), `duplicate repair ${r.id} on ${v.id}`);
      seenRepairs.add(r.id);
      assert.ok(r.x > 0 && r.x < STAGE_W && r.y > 0 && r.y < STAGE_H);
      assert.ok(r.radius >= 35);
    }

    const svg = renderVehicleIconSvg(v.id);
    assert.ok(svg.startsWith('<svg ') && svg.endsWith('</svg>'));
    assert.ok(!/<text\b/i.test(svg), `vehicle icon ${v.id} must have no <text>`);
    assert.ok(!/<image\b/i.test(svg), `vehicle icon ${v.id} must have no <image>`);
    assert.ok(
      !/https?:\/\//i.test(svg.replace('http://www.w3.org/2000/svg', '')),
      `vehicle icon ${v.id} must have no external URL`
    );
  }

  for (const t of [...WASH_TOOLS, ...REPAIR_TOOLS]) {
    const svg = renderToolIconSvg(t.id);
    assert.ok(svg.startsWith('<svg ') && svg.endsWith('</svg>'));
    assert.ok(!/<text\b/i.test(svg), `tool icon ${t.id} must have no <text>`);
    assert.ok(
      !/https?:\/\//i.test(svg.replace('http://www.w3.org/2000/svg', '')),
      `tool icon ${t.id} must have no external URL`
    );
  }
});

test('shipped files contain zero runtime CDNs or external URLs', () => {
  const shipped = [
    path.join(gameDir, 'index.html'),
    path.join(gameDir, 'src/styles.css'),
    path.join(gameDir, 'src/vehicles.js'),
    path.join(gameDir, 'src/sim.js'),
    path.join(gameDir, 'src/audio.js'),
    path.join(gameDir, 'src/renderer.js'),
    path.join(gameDir, 'src/main.js'),
  ];
  for (const file of shipped) {
    const text = fs.readFileSync(file, 'utf8');
    const stripped = text.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '');
    assert.ok(!/https?:\/\//i.test(stripped), `external URL found in ${path.relative(repoRoot, file)}`);
  }
});

test('hub index.html links to monster-truck-wash/index.html', () => {
  const hubHtml = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
  assert.ok(hubHtml.includes('href="monster-truck-wash/index.html"'), 'missing hub tile link');
});

test('mud starts dirty, sponge scrubs mud and creates suds, hose rinses suds and cleans to tuneup', () => {
  const storage = createMemoryStorage();
  const sim = createTruckWashSim({ seed: 42, storage });

  assert.equal(sim.state.phase, 'washing');
  assert.equal(sim.state.vehicleId, 'monster-truck');
  assert.equal(sim.state.cleanProgress, 0);
  assert.ok(sim.state.mudBlobs.length >= 25, 'expected lush mud coverage');

  // Scrub first mud blob with sponge -> mud decreases & soap suds appear
  const firstBlob = sim.state.mudBlobs[0];
  const scrub1 = sim.scrubAt(firstBlob.x, firstBlob.y, 'sponge');
  assert.ok(scrub1.cleanedAmount > 0, 'sponge must remove mud');
  assert.ok(sim.state.cleanProgress > 0, 'cleanProgress must increase');
  assert.ok(sim.state.soapLevel > 0, 'sponge must create soap suds');

  // Switch to hose -> blasts mud AND rinses soap suds
  assert.equal(sim.setWashTool('hose'), true);
  assert.equal(sim.setWashTool('invalid'), false);
  const soapBefore = sim.state.soapLevel;
  const hoseRes = sim.scrubAt(firstBlob.x, firstBlob.y, 'hose');
  assert.ok(hoseRes.rinsedAmount > 0, 'hose must rinse soap suds');
  assert.ok(sim.state.soapLevel < soapBefore, 'soap level should drop after rinsing');

  // Scrub across remaining dirty blobs until clean threshold reached
  let completed = false;
  for (let pass = 0; pass < 4 && !completed; pass++) {
    for (const b of sim.state.mudBlobs) {
      if (b.mud > 0.05) {
        const res = sim.scrubAt(b.x, b.y, pass % 2 === 0 ? 'sponge' : 'hose');
        if (res.washCompleted) {
          completed = true;
          break;
        }
      }
    }
  }

  assert.equal(completed, true, 'scrubbing mud must complete wash');
  assert.equal(sim.state.cleanProgress, 1, 'remaining specks must sparkle-clear to 100%');
  assert.equal(sim.state.soapLevel, 0, 'soap suds clear at 100%');
  assert.equal(sim.state.phase, 'tuneup', 'phase must advance to tuneup');
  assert.ok(CLEAN_COMPLETE_THRESHOLD >= 0.85 && CLEAN_COMPLETE_THRESHOLD <= 0.96);
});

test('tune-up repairs work by tool id and by hotspot tap, have zero fail state, and trigger celebration + star', () => {
  const storage = createMemoryStorage();
  const sim = createTruckWashSim({ seed: 77, storage });

  // Repairs ignored while still washing
  assert.equal(sim.applyRepair('tire').outcome, 'ignored');

  // Clean the truck
  for (let pass = 0; pass < 5 && sim.state.phase === 'washing'; pass++) {
    for (const b of sim.state.mudBlobs) {
      if (b.mud > 0.05) sim.scrubAt(b.x, b.y, 'hose');
    }
  }
  assert.equal(sim.state.phase, 'tuneup');

  // Direct hotspot lookup on the truck finds the unfixed tire
  const tireSpot = sim.state.repairs.find((r) => r.id === 'tire');
  assert.equal(sim.findRepairAt(tireSpot.x, tireSpot.y), 'tire');

  // Fix tire -> outcome 'fixed', repeat tap -> gentle 'already-fixed' (zero fail state)
  const r1 = sim.applyRepair('tire');
  assert.equal(r1.outcome, 'fixed');
  assert.equal(r1.allFixed, false);
  assert.equal(sim.state.stars, 0);
  assert.equal(sim.applyRepair('tire').outcome, 'already-fixed');
  assert.equal(sim.findRepairAt(tireSpot.x, tireSpot.y), null, 'fixed hotspot no longer matched');

  // Fix remaining 3 repairs -> triggers celebration & awards +1 star
  assert.equal(sim.applyRepair('headlight').outcome, 'fixed');
  assert.equal(sim.applyRepair('bolt').outcome, 'fixed');
  const finalRes = sim.applyRepair('polish');
  assert.equal(finalRes.outcome, 'all-fixed');
  assert.equal(finalRes.allFixed, true);
  assert.equal(finalRes.starsAwarded, 1);
  assert.equal(sim.state.phase, 'celebration');
  assert.equal(sim.state.stars, 1);
  assert.equal(sim.state.washesCompleted, 1);

  // Persisted in storage
  const persisted = loadProgress(storage);
  assert.equal(persisted.stars, 1);
  assert.equal(persisted.washesCompleted, 1);
});

test('nextVehicle cycles endlessly through all 5 vehicles and selectVehicle switches cleanly', () => {
  const sim = createTruckWashSim({ seed: 9 });
  const seen = [sim.state.vehicleId];
  for (let i = 0; i < VEHICLES.length; i++) {
    sim.nextVehicle({ startArriving: true });
    assert.equal(sim.state.phase, 'arriving');
    assert.equal(sim.finishArrival(), true);
    assert.equal(sim.state.phase, 'washing');
    assert.equal(sim.state.cleanProgress, 0);
    assert.equal(sim.state.repairs.every((r) => !r.fixed), true);
    seen.push(sim.state.vehicleId);
  }
  assert.equal(new Set(seen).size, VEHICLES.length, 'must cycle through all 5 vehicles');
  assert.equal(seen[0], seen[VEHICLES.length], 'must wrap cleanly back to first vehicle');

  // Icon-only picker direct selection
  assert.ok(sim.selectVehicle('tractor', { startArriving: false }));
  assert.equal(sim.state.vehicleId, 'tractor');
  assert.equal(sim.state.phase, 'washing');
  assert.equal(sim.selectVehicle('nonexistent'), null);

  // Horn works in any phase
  const horn = sim.triggerHorn();
  assert.equal(horn.vehicleId, 'tractor');
  assert.equal(horn.hornStyle, 'tractor');
  assert.equal(horn.hornCount, 1);
});

test('corrupt or throwing localStorage degrades cleanly without throwing', () => {
  const broken = {
    getItem: () => '{broken json',
    setItem: () => {
      throw new Error('QuotaExceeded');
    },
  };
  const loaded = loadProgress(broken);
  assert.equal(loaded.stars, 0);
  assert.equal(loaded.muted, false);

  const sim = createTruckWashSim({ seed: 3, storage: broken });
  assert.doesNotThrow(() => sim.toggleMuted());
  assert.equal(sim.state.muted, true);
  assert.equal(STORAGE_KEY, 'monster_truck_wash_v1');
});

console.log(`\nAll ${passed} Monster Truck Wash & Tune-Up unit tests passed.`);
