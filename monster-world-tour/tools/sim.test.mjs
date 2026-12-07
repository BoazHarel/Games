import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTINENTS,
  FIREWORK_POOL_SIZE,
  GLOBE_PINS,
  SAMPLE_THEME,
  computePerfMetrics,
  createSim,
} from '../src/spike-sim.js';
import { getBenchmarkExitCode } from './bench.mjs';

test('sim module exports theme, continents, and pins without DOM', () => {
  assert.equal(SAMPLE_THEME.countryId, 'IT');
  assert.ok(CONTINENTS.length >= 6);
  assert.ok(GLOBE_PINS.length >= 10);
});

test('sim runs globe for 3s then auto-transitions to stadium and crushes cars', () => {
  const sim = createSim();
  sim.reset('auto');
  assert.equal(sim.state.activeScene, 'globe');
  assert.equal(sim.state.stadium.fireworks.length, FIREWORK_POOL_SIZE);

  const startLon = sim.state.globe.lonDeg;
  for (let i = 0; i < 60; i++) sim.step(1 / 60);
  assert.notEqual(sim.state.globe.lonDeg, startLon);
  assert.equal(sim.state.activeScene, 'globe');

  // Step past 3.0 s boundary into stadium
  for (let i = 0; i < 240; i++) sim.step(1 / 60);
  assert.equal(sim.state.activeScene, 'stadium');

  // Step 4 more seconds to ensure ramps, car crushes, and fixed pool size
  for (let i = 0; i < 240; i++) sim.step(1 / 60);
  assert.equal(sim.state.stadium.fireworks.length, FIREWORK_POOL_SIZE);
  assert.ok(sim.state.stadium.crushCount >= 1, 'Expected at least 1 car crush in demo loop');
});

test('computePerfMetrics passes steady 60fps run', () => {
  const n = 600;
  const ts = new Float64Array(n);
  const dts = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    dts[i] = 1000 / 60;
    ts[i] = (i + 1) * (1000 / 60);
  }
  const res = computePerfMetrics(ts, dts, 0);
  assert.equal(res.pass, true);
  assert.ok(res.avgFps >= 59.9);
  assert.ok(res.p95Ms <= 17);
  assert.ok(res.worst500msFps >= 59.9);
});

test('computePerfMetrics counts first measured frame in worst 500ms window (250ms hitch at frame 0 fails)', () => {
  // Exact Grok Dev repro: 250 ms hitch on the very first measured frame, then 590 steady 16.67 ms frames.
  // Overall avg ~58.6 >= 58, p95 ~16.67 <= 20, yet worst 500ms window MUST drop to ~32 fps and FAIL!
  const dts = [250];
  for (let i = 0; i < 590; i++) dts.push(1000 / 60);
  const ts = [];
  let t = 0;
  for (const dt of dts) {
    t += dt;
    ts.push(t);
  }
  const res = computePerfMetrics(ts, dts, 0);
  assert.ok(res.avgFps >= 58, `expected avg >= 58, got ${res.avgFps}`);
  assert.ok(res.p95Ms <= 20, `expected p95 <= 20, got ${res.p95Ms}`);
  assert.ok(res.worst500msFps < 35, `expected first-frame hitch worst500ms < 35, got ${res.worst500msFps}`);
  assert.equal(res.pass, false);
});

test('computePerfMetrics catches single 500ms window dip below 55fps even if avg >= 58', () => {
  const dts = [];
  for (let i = 0; i < 570; i++) dts.push(16.0);
  for (let i = 0; i < 24; i++) dts.push(21.7);
  const ts = [];
  let t = 0;
  for (const dt of dts) {
    t += dt;
    ts.push(t);
  }
  const res = computePerfMetrics(ts, dts, 0);
  assert.ok(res.avgFps >= 58, `expected avg >= 58, got ${res.avgFps}`);
  assert.ok(res.worst500msFps < 55, `expected worst500ms < 55, got ${res.worst500msFps}`);
  assert.equal(res.pass, false);
});

test('computePerfMetrics with requireBothScenes rejects globe-only or stadium-only runs', () => {
  const n = 600;
  const ts = new Float64Array(n);
  const dts = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    dts[i] = 1000 / 60;
    ts[i] = (i + 1) * (1000 / 60);
  }

  const globeOnly = computePerfMetrics(ts, dts, 0, {
    requireBothScenes: true,
    globeMs: 10000,
    stadiumMs: 0,
  });
  assert.equal(globeOnly.pass, false);
  assert.ok(globeOnly.reasons.some((r) => /Stadium/i.test(r)));

  const stadiumOnly = computePerfMetrics(ts, dts, 0, {
    requireBothScenes: true,
    globeMs: 0,
    stadiumMs: 10000,
  });
  assert.equal(stadiumOnly.pass, false);
  assert.ok(stadiumOnly.reasons.some((r) => /Globe/i.test(r)));

  const bothMeasured = computePerfMetrics(ts, dts, 0, {
    requireBothScenes: true,
    globeMs: 3000,
    stadiumMs: 7000,
  });
  assert.equal(bothMeasured.pass, true);
});

test('computePerfMetrics fails on p95 > 20ms or errorCount > 0', () => {
  const n = 200;
  const ts = [];
  const dts = [];
  let t = 0;
  for (let i = 0; i < n; i++) {
    const dt = i % 10 === 0 ? 25 : 15;
    dts.push(dt);
    t += dt;
    ts.push(t);
  }
  const resBadP95 = computePerfMetrics(ts, dts, 0);
  assert.equal(resBadP95.pass, false);
  assert.ok(resBadP95.p95Ms > 20);

  const okTs = [16.6, 33.2, 49.8];
  const okDts = [16.6, 16.6, 16.6];
  const resErr = computePerfMetrics(okTs, okDts, 1);
  assert.equal(resErr.pass, false);
});

test('getBenchmarkExitCode returns non-zero when either 3D or 2D fails', () => {
  assert.equal(getBenchmarkExitCode(true, true), 0);
  assert.equal(getBenchmarkExitCode(false, true), 1);
  assert.equal(getBenchmarkExitCode(true, false), 1);
  assert.equal(getBenchmarkExitCode(false, false), 1);
});
