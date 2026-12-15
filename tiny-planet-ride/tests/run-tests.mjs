import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const execFileAsync = promisify(execFile);
import * as THREE from '../vendor/three.module.min.js';
import { BIOMES, TIME_MOODS } from '../src/biomes.js';
import { COURSES } from '../src/courses.js';
import {
  PLANET_R,
  DEG,
  TWO_PI,
  CAVE_CROWN_H,
  VEHICLE_TOP_CLEARANCE,
  getCourse,
  sampleCourse,
  evaluateBaseProfile,
  evaluateCourseElevation,
  evaluateCourseLat,
  getCaveFactor,
  getCaveCeilingClearance,
  getPlanetFrameQuat,
  computeSightlineVisibility,
  isOccludingRiderSightline,
  wrapAngle,
} from '../src/track.js';
import {
  createRiderSimState,
  stepRiderPhysics,
  isStarCollectedAt,
  getWorldJumpBudget,
} from '../src/sim.js';
import { CameraController, CAM_STATES } from '../src/camera.js';
import { mulberry32 } from '../src/geo-utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');

const disableCaveGuard = process.argv.includes('--disable-cave-guard');
const breakScoring = process.argv.includes('--break-scoring');
const breakJumpHeight = process.argv.includes('--break-jump-height');
const breakSightline = process.argv.includes('--break-sightline');
const breakPerfBudget = process.argv.includes('--break-perf-budget');
const breakSupport = process.argv.includes('--break-support');
const breakVariety = process.argv.includes('--break-variety');
const skipBrowser = process.argv.includes('--skip-browser');

export const PERF_BUDGET = {
  maxDrawCalls: 59,       // strictly under 60
  maxTriangles: 45000,    // <= 45k per world
  maxTextureSize: 512,    // modest texture dimensions
  maxTextureMB: 8.0,      // modest per-world GPU texture footprint
  maxDpr: 1.5,
};

function runTest(name, fn) {
  try {
    const summary = fn();
    console.log(`PASS  ${name}${summary ? ` — ${summary}` : ''}`);
    return true;
  } catch (err) {
    console.error(`FAIL  ${name}\n  ${err.message}`);
    return false;
  }
}

async function runTestAsync(name, fn) {
  try {
    const summary = await fn();
    console.log(`PASS  ${name}${summary ? ` — ${summary}` : ''}`);
    return true;
  } catch (err) {
    console.error(`FAIL  ${name}\n  ${err.message}`);
    return false;
  }
}

/**
 * Test 1: Jump-before-cave & inside-cave ceiling clearance across ALL cave worlds
 * (plus strict verification that non-cave worlds never trigger cave ceiling/dimming),
 * multiple speeds, systematic jump timings, and 20 RNG seeds.
 */
function testCaveCeilingClearance() {
  const enableCaveCeilingGuard = !disableCaveGuard;
  const speedMultipliers = [1.0, 1.38, 1.63];
  const dt = 1 / 60;

  let caveWorlds = 0;
  let nonCaveWorlds = 0;
  let scenarios = 0;
  let totalSteps = 0;
  let minClearance = Infinity;
  let penetrations = 0;
  let worstCase = null;

  const checkCavePenetration = (course, biome, sim, label) => {
    const a = wrapAngle(sim.angle);
    if (a >= course.cave.start && a <= course.cave.end) {
      const groundH = evaluateCourseElevation(course, a);
      const innerCeilingH = groundH - 0.18 + CAVE_CROWN_H;
      const riderTopH = sim.heightAboveR + VEHICLE_TOP_CLEARANCE;
      const clearance = innerCeilingH - riderTopH;
      if (clearance < minClearance) minClearance = clearance;
      if (clearance < 0) {
        penetrations++;
        if (!worstCase || clearance < worstCase.clearance) {
          worstCase = {
            world: biome.name,
            angleDeg: (a / DEG).toFixed(1),
            riderTopH: riderTopH.toFixed(2),
            innerCeilingH: innerCeilingH.toFixed(2),
            clearance: clearance.toFixed(2),
            label,
          };
        }
      }
    }
  };

  for (let bIdx = 0; bIdx < BIOMES.length; bIdx++) {
    const biome = BIOMES[bIdx];
    const course = getCourse(bIdx);

    if (!course.cave) {
      nonCaveWorlds++;
      for (let deg = 0; deg < 360; deg += 15) {
        assert.equal(getCaveFactor(course, deg * DEG), 0, `${biome.name} (non-cave) returned non-zero caveFactor`);
        assert.equal(getCaveCeilingClearance(course, deg * DEG), null, `${biome.name} (non-cave) returned non-null caveClearance`);
      }
      continue;
    }

    caveWorlds++;
    const startDeg = Math.max(4, (course.cave.start / DEG) - 52);
    const endDeg = Math.min(350, (course.cave.end / DEG) + 4);

    for (const extraSpeedMult of speedMultipliers) {
      for (let tapDeg = startDeg + 4; tapDeg <= endDeg - 8; tapDeg += 4) {
        scenarios++;
        const sim = createRiderSimState(bIdx, startDeg * DEG);
        let tapped = false;

        for (let step = 0; step < 340; step++) {
          totalSteps++;
          const currDeg = sim.angle / DEG;
          if (!tapped && currDeg >= tapDeg) {
            sim.jumpBufferTimer = 0.16;
            tapped = true;
          }
          stepRiderPhysics(
            sim,
            dt,
            dt,
            { isHoldingJump: tapped && sim.isAirborne },
            { enableCaveCeilingGuard, extraSpeedMult }
          );
          checkCavePenetration(course, biome, sim, `speed=${extraSpeedMult}x tap@${tapDeg.toFixed(0)}deg`);
          if (sim.angle > endDeg * DEG) break;
        }
      }
    }

    for (let seed = 1; seed <= 20; seed++) {
      scenarios++;
      const rng = mulberry32(bIdx * 1000 + seed * 37);
      const extraSpeedMult = 0.95 + rng() * 0.72;
      const sim = createRiderSimState(bIdx, startDeg * DEG);

      for (let step = 0; step < 340; step++) {
        totalSteps++;
        if (rng() < 0.045) sim.jumpBufferTimer = 0.16;
        stepRiderPhysics(
          sim,
          dt,
          dt,
          { isHoldingJump: rng() < 0.35 },
          { enableCaveCeilingGuard, extraSpeedMult }
        );
        checkCavePenetration(course, biome, sim, `seed=${seed} speed=${extraSpeedMult.toFixed(2)}x`);
        if (sim.angle > endDeg * DEG) break;
      }
    }
  }

  assert.ok(caveWorlds >= 4 && caveWorlds <= 7, `Expected selective caves (4..7 worlds), got ${caveWorlds}`);
  assert.equal(
    penetrations,
    0,
    `Cave ceiling penetrated ${penetrations} times across ${scenarios} scenarios! Worst: ${JSON.stringify(worstCase)}`
  );

  return `${caveWorlds} cave worlds (${nonCaveWorlds} open-sky worlds verified), ${scenarios} scenarios, ${totalSteps} ticks, 0 penetrations (min clearance +${minClearance.toFixed(2)}u)`;
}

/**
 * Test 2: Course, spline, headlight & Garage-removal invariants across all 25 worlds.
 */
function testCourseAndSplineInvariants() {
  assert.equal(BIOMES.length, 25, 'Must have 25 celestial bodies');
  assert.equal(COURSES.length, 25, 'Must have 25 matching courses');
  assert.equal(TIME_MOODS.day.headlightsOn, false, 'Daylight headlights must be OFF');
  assert.equal(TIME_MOODS.night.headlightsOn, true, 'Night headlights must be ON');

  // Verify Garage UI has been completely removed
  const indexHtml = fs.readFileSync(path.join(repoRoot, 'tiny-planet-ride/index.html'), 'utf8');
  assert.ok(!indexHtml.includes('garage-drawer'), 'Garage drawer must be removed from index.html');
  assert.ok(!indexHtml.includes('btn-garage'), 'Garage button must be removed from index.html');
  assert.ok(!fs.existsSync(path.join(repoRoot, 'tiny-planet-ride/src/garage-ui.js')), 'garage-ui.js must be removed');

  const ids = new Set();
  for (let i = 0; i < BIOMES.length; i++) {
    const b = BIOMES[i];
    const c = COURSES[i];
    assert.equal(b.id, c.id, `Biome/course id mismatch at index ${i}`);
    assert.ok(b.name && b.name.length > 0, `Missing display name for ${b.id}`);
    assert.ok(!ids.has(b.id), `Duplicate world id ${b.id}`);
    ids.add(b.id);

    const hasSpaceRamp = c.ramps.some((r) => r.isSpaceLaunch);
    assert.ok(hasSpaceRamp, `${b.name} missing Space Launch Mega-Ramp`);
    if (c.cave) {
      assert.ok(c.cave.end > c.cave.start, `${b.name} invalid cave bounds`);
    }
    assert.ok(c.stars.length >= 10, `${b.name} must have at least 10 skill stars`);

    for (let k = 0; k < 180; k++) {
      const s = (k / 180) * TWO_PI;
      const samp = sampleCourse(c, s);
      assert.ok(Number.isFinite(samp.elev) && samp.elev >= -2.5 && samp.elev <= 4.0, `${b.name} invalid elev ${samp.elev} at ${k}`);
      assert.ok(Math.abs(samp.bank) <= 0.35, `${b.name} excessive bank ${samp.bank}`);
      assert.ok(Math.abs(samp.U.length() - 1) < 1e-3, `${b.name} non-unit U`);
      assert.ok(Math.abs(samp.T.length() - 1) < 1e-3, `${b.name} non-unit T`);
      assert.ok(Math.abs(samp.B.length() - 1) < 1e-3, `${b.name} non-unit B`);
    }
  }
  return `${BIOMES.length} unique worlds, ${BIOMES.length * 180} spline samples, headlight & Garage-removed invariants OK`;
}

/**
 * Test 2b: Optional Grade-3 Fun Facts Invariants across ALL worlds.
 * Every world has one unique, concise, kid-friendly fun fact (<= 20 words).
 */
function testFunFactsInvariants() {
  const seen = new Set();
  let minWords = Infinity;
  let maxWords = 0;

  for (const b of BIOMES) {
    assert.equal(typeof b.funFact, 'string', `${b.name}: missing funFact string`);
    const trimmed = b.funFact.trim();
    assert.ok(trimmed.length > 0, `${b.name}: empty funFact`);
    const words = trimmed.split(/\s+/).filter(Boolean);
    minWords = Math.min(minWords, words.length);
    maxWords = Math.max(maxWords, words.length);
    assert.ok(words.length >= 6 && words.length <= 20, `${b.name}: funFact word count ${words.length} outside [6..20]: "${trimmed}"`);
    assert.ok(!seen.has(trimmed), `${b.name}: duplicate funFact`);
    seen.add(trimmed);
  }

  const indexHtml = fs.readFileSync(path.join(repoRoot, 'tiny-planet-ride/index.html'), 'utf8');
  assert.ok(indexHtml.includes('id="btn-fact"'), 'Missing #btn-fact toggle button in index.html');
  assert.ok(/id="fact-card"[^>]*class="[^"]*hidden/.test(indexHtml), '#fact-card must be hidden by default in index.html');

  return `${BIOMES.length} unique facts verified (${minWords}..${maxWords} words each, <= 20 words, hidden by default)`;
}

/**
 * Test 3: Action-cam chase camera clearance & smoothness across all 20 worlds & 3 aspect ratios.
 */
function testChaseCameraInvariants() {
  const aspects = [1340 / 800, 390 / 844, 844 / 390];
  let checkedFrames = 0;

  for (const aspect of aspects) {
    const cam = new THREE.PerspectiveCamera(58, aspect, 0.25, 380);
    const ctrl = new CameraController(cam);
    ctrl.setAspect(aspect);

    for (let bIdx = 0; bIdx < BIOMES.length; bIdx++) {
      const course = getCourse(bIdx);
      const sim = createRiderSimState(bIdx, 10 * DEG);
      const dt = 1 / 60;
      const prevCamPos = new THREE.Vector3();

      for (let step = 0; step < 180; step++) {
        checkedFrames++;
        const simRes = stepRiderPhysics(sim, dt, dt, {}, { enableCaveCeilingGuard: true });
        const pq = getPlanetFrameQuat(course, sim.angle);
        const samp = sampleCourse(course, sim.angle);
        const wp = samp.U.clone().multiplyScalar(PLANET_R + sim.heightAboveR).applyQuaternion(pq);
        const gp = samp.U.clone().multiplyScalar(PLANET_R + samp.elev).applyQuaternion(pq);
        const fwd = samp.T.clone().applyQuaternion(pq).normalize();
        const up = samp.U_banked.clone().applyQuaternion(pq).normalize();
        const right = samp.B_banked.clone().applyQuaternion(pq).normalize();

        const ctx = {
          angle: sim.angle,
          courseIndex: bIdx,
          isAirborne: sim.isAirborne,
          isCaveFlip: sim.caveFlipTimer > 0,
          isSpaceJump: false,
          spaceJumpProgress: 0,
          vehicleWorldPos: wp,
          vehicleGroundPos: gp,
          vehicleForward: fwd,
          vehicleUp: up,
          vehicleRight: right,
          bank: samp.bank,
          jumpHeight: Math.max(0, sim.heightAboveR - samp.elev),
          speedMult: simRes.speedMult,
          planetPos: new THREE.Vector3(0, 0, 0),
          time: step * dt,
        };

        if (step === 0) ctrl.snapToState(CAM_STATES.ACTION_CHASE, ctx);
        else ctrl.update(dt, ctx);

        assert.equal(ctrl.state, CAM_STATES.ACTION_CHASE, 'Driving must stay in ACTION_CHASE');
        assert.ok(
          Number.isFinite(cam.position.x) && Number.isFinite(cam.position.y) && Number.isFinite(cam.position.z),
          `NaN camera position on ${BIOMES[bIdx].name}`
        );

        const camR = cam.position.length();
        const minR = PLANET_R + samp.elev + 0.8;
        assert.ok(camR >= minR, `Camera dipped into terrain on ${BIOMES[bIdx].name}: r=${camR.toFixed(2)} < ${minR.toFixed(2)}`);

        const a = wrapAngle(sim.angle);
        if (course.cave && a >= course.cave.start + 4 * DEG && a <= course.cave.end - 4 * DEG) {
          const ceilR = PLANET_R + samp.elev - 0.18 + CAVE_CROWN_H - 0.7;
          assert.ok(camR <= ceilR, `Camera clipped cave ceiling on ${BIOMES[bIdx].name}: r=${camR.toFixed(2)} > ${ceilR.toFixed(2)}`);
        }

        if (step > 0) {
          const delta = cam.position.distanceTo(prevCamPos);
          assert.ok(delta < 2.2, `Camera snapped ${delta.toFixed(2)}u in 1 frame on ${BIOMES[bIdx].name}`);
        }
        prevCamPos.copy(cam.position);
      }
    }
  }
  return `${checkedFrames} chase frames across ${BIOMES.length} worlds & 3 aspect ratios: 0 clipping, 0 snaps`;
}

/**
 * Helper: runs a full lap on world `bIdx` with a jump strategy ('none' | 'mistimed' | 'perfect').
 */
function simulateFullLap(bIdx, strategy, simOptions = {}) {
  const c = getCourse(bIdx);
  const sim = createRiderSimState(bIdx, 2 * DEG);
  const collected = new Set();
  const usedRamps = new Set();
  const dt = 1 / 60;

  let maxH = -999;
  let maxSkipDeg = 0;
  let minGroundMargin = Infinity;
  let airStart = null;
  let groundTicks = 0;
  let totalTicks = 0;

  for (let step = 0; step < 1800; step++) {
    totalTicks++;
    const a = sim.angle;

    if (strategy === 'perfect') {
      for (let i = 0; i < c.ramps.length; i++) {
        const r = c.ramps[i];
        if (r.isSpaceLaunch || usedRamps.has(i)) continue;
        if (a >= r.lip - 4.0 * DEG && a <= r.lip) {
          sim.jumpBufferTimer = 0.16;
          usedRamps.add(i);
        }
      }
      if (c.bridge && !usedRamps.has('bridge')) {
        const mid = (c.bridge.start + c.bridge.end) * 0.5;
        if (a >= mid - 5.5 * DEG && a <= mid - 3.0 * DEG) {
          sim.jumpBufferTimer = 0.16;
          usedRamps.add('bridge');
        }
      }
    } else if (strategy === 'mistimed') {
      for (let i = 0; i < c.ramps.length; i++) {
        const r = c.ramps[i];
        if (r.isSpaceLaunch || usedRamps.has(i)) continue;
        if (a >= r.lip - 11.5 * DEG && a <= r.lip - 9.5 * DEG) {
          sim.jumpBufferTimer = 0.16;
          usedRamps.add(i);
        }
      }
    }

    const wasAir = sim.isAirborne;
    const prevA = sim.angle;
    const res = stepRiderPhysics(sim, dt, dt, { isHoldingJump: false }, simOptions);

    const margin = sim.heightAboveR - res.groundH;
    if (margin < minGroundMargin) minGroundMargin = margin;

    if (!sim.isAirborne) groundTicks++;
    if (!wasAir && sim.isAirborne) airStart = prevA;
    if (wasAir && !sim.isAirborne && airStart !== null) {
      let d = (sim.angle - airStart) / DEG;
      if (d < 0) d += 360;
      if (d > maxSkipDeg) maxSkipDeg = d;
      airStart = null;
    }
    if (sim.heightAboveR > maxH) maxH = sim.heightAboveR;

    const enableSkill = simOptions.enableSkillScoring !== false;
    for (let sIdx = 0; sIdx < c.stars.length; sIdx++) {
      if (collected.has(sIdx)) continue;
      const st = c.stars[sIdx];
      if (isStarCollectedAt(sim.angle, sim.heightAboveR, st.deg * DEG, st.h, enableSkill)) {
        collected.add(sIdx);
      }
    }

    if (sim.laps >= 1) break;
  }

  return {
    stars: collected.size,
    total: c.stars.length,
    maxH,
    maxSkipDeg,
    minGroundMargin,
    laps: sim.laps,
    groundRatio: groundTicks / Math.max(1, totalTicks),
  };
}

/**
 * Test 4: Skill-based star scoring across ALL 20 worlds.
 */
function testStarScoringSkill() {
  const opts = { enableSkillScoring: !breakScoring, enableCaveCeilingGuard: true, enableJumpHeightCap: true };
  let sumNoJ = 0, sumMis = 0, sumPerf = 0, sumTotal = 0;

  for (let i = 0; i < BIOMES.length; i++) {
    const b = BIOMES[i];
    const noJ = simulateFullLap(i, 'none', opts);
    const mis = simulateFullLap(i, 'mistimed', opts);
    const perf = simulateFullLap(i, 'perfect', opts);

    sumNoJ += noJ.stars;
    sumMis += mis.stars;
    sumPerf += perf.stars;
    sumTotal += perf.total;

    const noJRatio = noJ.stars / noJ.total;
    const misRatio = mis.stars / mis.total;
    const perfRatio = perf.stars / perf.total;

    assert.ok(
      noJRatio <= 0.15,
      `${b.name}: no-jump run collected too many stars (${noJ.stars}/${noJ.total} = ${(noJRatio * 100).toFixed(0)}% > 15%)`
    );
    assert.ok(
      perfRatio >= 0.80,
      `${b.name}: well-timed jump run collected too few stars (${perf.stars}/${perf.total} = ${(perfRatio * 100).toFixed(0)}% < 80%)`
    );
    assert.ok(
      misRatio <= 0.55 && mis.stars < perf.stars * 0.72,
      `${b.name}: mistimed run (${mis.stars}/${mis.total}) not clearly lower than perfect (${perf.stars}/${perf.total})`
    );
  }

  return `${BIOMES.length} worlds: no-jump ${sumNoJ}/${sumTotal} (${((100 * sumNoJ) / sumTotal).toFixed(1)}%), mistimed ${sumMis}/${sumTotal} (${((100 * sumMis) / sumTotal).toFixed(1)}%), perfect ${sumPerf}/${sumTotal} (${((100 * sumPerf) / sumTotal).toFixed(1)}%)`;
}

/**
 * Test 5: Grounded riding & per-world jump-height / skip-distance bounds across ALL 20 worlds.
 */
function testJumpHeightBounds() {
  const opts = { enableJumpHeightCap: !breakJumpHeight, enableCaveCeilingGuard: true, enableSkillScoring: true };
  let worstH = 0;
  let worstSkip = 0;
  let minGroundPct = 100;

  for (let i = 0; i < BIOMES.length; i++) {
    const b = BIOMES[i];
    const budget = getWorldJumpBudget(i);
    const perf = simulateFullLap(i, 'perfect', opts);
    const boosted = simulateFullLap(i, 'perfect', { ...opts, extraSpeedMult: 1.24 });

    worstH = Math.max(worstH, perf.maxH, boosted.maxH);
    worstSkip = Math.max(worstSkip, perf.maxSkipDeg);
    minGroundPct = Math.min(minGroundPct, Math.round(perf.groundRatio * 100));

    assert.ok(
      perf.maxH <= budget.maxJumpHeightAboveR + 0.02,
      `${b.name}: perfect jump exceeded max height (${perf.maxH.toFixed(2)}u > ${budget.maxJumpHeightAboveR.toFixed(2)}u)`
    );
    assert.ok(
      boosted.maxH <= budget.maxJumpHeightAboveR + 0.02,
      `${b.name}: boosted perfect jump exceeded max height (${boosted.maxH.toFixed(2)}u > ${budget.maxJumpHeightAboveR.toFixed(2)}u)`
    );
    assert.ok(
      perf.maxSkipDeg <= budget.maxSkipDeg,
      `${b.name}: perfect jump skipped too far (${perf.maxSkipDeg.toFixed(1)}deg > ${budget.maxSkipDeg.toFixed(1)}deg)`
    );
    assert.ok(
      perf.groundRatio >= 0.60,
      `${b.name}: bike not grounded enough (${(perf.groundRatio * 100).toFixed(0)}% < 60%)`
    );
  }

  return `${BIOMES.length} worlds: peak jump ${worstH.toFixed(2)}u, peak skip ${worstSkip.toFixed(1)}deg, grounded >= ${minGroundPct}% of lap`;
}

/**
 * Test 6: Chase-cam sightline clearance across ALL 20 worlds (both grounded & jumping!).
 */
function testChaseSightlineOcclusion() {
  const enableSightlineFade = !breakSightline;
  const aspect = 1340 / 800;
  const cam = new THREE.PerspectiveCamera(58, aspect, 0.25, 380);
  const ctrl = new CameraController(cam);
  ctrl.setAspect(aspect);

  let checkedFrames = 0;
  let checkedItems = 0;
  let occlusions = 0;
  let worstSample = null;

  for (let bIdx = 0; bIdx < BIOMES.length; bIdx++) {
    const biome = BIOMES[bIdx];
    const course = getCourse(bIdx);

    const items = [];
    for (const s of course.stars) {
      const samp = sampleCourse(course, wrapAngle(s.deg * DEG));
      const h = Math.max(s.h, samp.elev + 0.68);
      items.push({ kind: 'star', localPos: samp.U.clone().multiplyScalar(PLANET_R + h), radius: 0.65 });
    }
    for (const r of course.rings) {
      const samp = sampleCourse(course, wrapAngle(r.deg * DEG));
      items.push({ kind: 'ring', localPos: samp.U.clone().multiplyScalar(PLANET_R + r.h), radius: 1.55 });
    }
    for (const r of course.ramps) {
      if (r.isSpaceLaunch) continue;
      const samp = sampleCourse(course, r.lip - 0.5 * DEG);
      items.push({ kind: 'jumpArch', localPos: samp.U.clone().multiplyScalar(PLANET_R + samp.elev + 1.45), radius: 2.9 });
    }
    const s0 = sampleCourse(course, 0);
    items.push({ kind: 'portalArch', localPos: s0.U.clone().multiplyScalar(PLANET_R + s0.elev + 2.1), radius: 4.2 });

    const sp = course.setPiece;
    if (sp) {
      const archAngles = sp.archAngles || sp.gateAngles || [];
      const rad = sp.type === 'solarProminences' ? 5.9 : 4.8;
      const hOff = sp.type === 'solarProminences' ? 3.0 : 2.4;
      for (const ang of archAngles) {
        const samp = sampleCourse(course, ang);
        items.push({ kind: sp.type, localPos: samp.U.clone().multiplyScalar(PLANET_R + samp.elev + hOff), radius: rad });
      }
    }
    if (course.props) {
      course.props.angles.forEach((ang, idx) => {
        const samp = sampleCourse(course, ang);
        const zOff = idx % 2 === 0 ? 0.58 : -0.58;
        const pos = samp.U.clone().multiplyScalar(PLANET_R + samp.elev + 0.45).addScaledVector(samp.B_banked, zOff);
        items.push({ kind: 'prop', localPos: pos, radius: 0.85 });
      });
    }

    for (const mode of ['grounded', 'jumping']) {
      const sim = createRiderSimState(bIdx, 2 * DEG);
      const usedRamps = new Set();
      const dt = 1 / 60;
      const worldPosTmp = new THREE.Vector3();

      for (let step = 0; step < 1200; step++) {
        if (mode === 'jumping') {
          for (let ri = 0; ri < course.ramps.length; ri++) {
            const r = course.ramps[ri];
            if (!r.isSpaceLaunch && !usedRamps.has(ri) && sim.angle >= r.lip - 4 * DEG && sim.angle <= r.lip) {
              sim.jumpBufferTimer = 0.16;
              usedRamps.add(ri);
            }
          }
        }

        const simRes = stepRiderPhysics(sim, dt, dt, {}, { enableCaveCeilingGuard: true });
        if (step % 3 !== 0) {
          if (sim.laps >= 1) break;
          continue;
        }
        checkedFrames++;

        const pq = getPlanetFrameQuat(course, sim.angle);
        const samp = sampleCourse(course, sim.angle);
        const wp = samp.U.clone().multiplyScalar(PLANET_R + sim.heightAboveR).applyQuaternion(pq);
        const gp = samp.U.clone().multiplyScalar(PLANET_R + samp.elev).applyQuaternion(pq);
        const fwd = samp.T.clone().applyQuaternion(pq).normalize();
        const up = samp.U_banked.clone().applyQuaternion(pq).normalize();
        const right = samp.B_banked.clone().applyQuaternion(pq).normalize();

        const ctx = {
          angle: sim.angle,
          courseIndex: bIdx,
          isAirborne: sim.isAirborne,
          isCaveFlip: sim.caveFlipTimer > 0,
          isSpaceJump: false,
          spaceJumpProgress: 0,
          vehicleWorldPos: wp,
          vehicleGroundPos: gp,
          vehicleForward: fwd,
          vehicleUp: up,
          vehicleRight: right,
          bank: samp.bank,
          jumpHeight: Math.max(0, sim.heightAboveR - samp.elev),
          speedMult: simRes.speedMult,
          planetPos: new THREE.Vector3(0, 0, 0),
          time: step * dt,
        };
        if (step === 0) ctrl.snapToState(CAM_STATES.ACTION_CHASE, ctx);
        else ctrl.update(dt * 3, ctx);

        const riderCenter = wp.clone().addScaledVector(up, 1.1);
        for (const it of items) {
          checkedItems++;
          worldPosTmp.copy(it.localPos).applyQuaternion(pq);
          const vis = computeSightlineVisibility(worldPosTmp, cam.position, riderCenter, it.radius, enableSightlineFade);
          if (vis > 0.05 && isOccludingRiderSightline(worldPosTmp, cam.position, riderCenter, it.radius)) {
            occlusions++;
            if (!worstSample) {
              worstSample = {
                world: biome.name,
                mode,
                angleDeg: (sim.angle / DEG).toFixed(1),
                itemKind: it.kind,
                vis: vis.toFixed(2),
              };
            }
          }
        }

        if (sim.laps >= 1) break;
      }
    }
  }

  assert.equal(
    occlusions,
    0,
    `Chase-cam sightline occluded ${occlusions} times across ${BIOMES.length} worlds! First: ${JSON.stringify(worstSample)}`
  );

  return `${BIOMES.length} worlds, ${checkedFrames} grounded+jumping frames (${checkedItems.toLocaleString()} item checks): 0 sightline occlusions`;
}

/**
 * Test 8 (NEW v5): Per-World Geometry, Track Continuity & Non-Sphere Topology Validity.
 * Verifies every world has a continuous, smooth, rideable 3D track loop, genuine non-sphere topologies
 * on non-planet worlds (Sun, Saturn, Asteroids, Comet, Nebula, Black Hole), and selective caves.
 */
function testWorldTopologyAndTrackContinuity() {
  const shapes = new Set();
  let nonSphereCount = 0;
  let zeroSphereCount = 0;
  let caveCount = 0;
  let maxBaseStep = 0;

  const nonSphereShapes = new Set([
    'solarCorona',
    'ringCore',
    'asteroidArchipelago',
    'cometNucleus',
    'nebulaFilaments',
    'singularityDisk',
    'potatoMoon',
    'eggDwarf',
    'pulsarCore',
  ]);

  for (let i = 0; i < BIOMES.length; i++) {
    const b = BIOMES[i];
    const c = COURSES[i];
    assert.ok(b.worldShape && b.worldShape.length > 0, `${b.name} missing worldShape`);
    shapes.add(b.worldShape);
    if (nonSphereShapes.has(b.worldShape)) nonSphereCount++;
    if (b.coreRadius === 0) zeroSphereCount++;
    if (c.cave) caveCount++;

    // Sample 360 points around full loop (1 deg resolution) and verify continuity!
    let prevPos = null;
    let prevBase = null;
    let minBase = Infinity;
    let maxBase = -Infinity;

    for (let deg = 0; deg <= 360; deg++) {
      const a = wrapAngle(deg * DEG);
      const samp = sampleCourse(c, a);
      const baseH = evaluateBaseProfile(c, a);
      minBase = Math.min(minBase, baseH);
      maxBase = Math.max(maxBase, baseH);

      if (prevPos) {
        const dPos = samp.pos.distanceTo(prevPos);
        assert.ok(dPos > 0.15 && dPos < 2.2, `${b.name}: discontinuous 3D track jump ${dPos.toFixed(2)}u at ${deg}deg`);
      }
      if (prevBase !== null) {
        const dBase = Math.abs(baseH - prevBase);
        maxBaseStep = Math.max(maxBaseStep, dBase);
        assert.ok(dBase <= 0.45, `${b.name}: abrupt base elevation cliff ${dBase.toFixed(2)}u/deg at ${deg}deg`);
      }
      prevPos = samp.pos;
      prevBase = baseH;
    }

    // Verify specific non-sphere architectural requirements
    if (b.id === 'asteroids') {
      assert.equal(b.coreRadius, 0, 'Asteroids must have zero central sphere');
      assert.ok(c.setPiece && c.setPiece.islands.length >= 6, 'Asteroids must have floating island archipelago');
      assert.ok(c.bridges && c.bridges.length >= 5, 'Asteroids must link islands with magnetic tether-bridges');
    } else if (b.id === 'nebula') {
      assert.equal(b.coreRadius, 0, 'Nebula must have zero central sphere');
      assert.ok(c.setPiece && c.setPiece.type === 'nebulaPillars', 'Nebula must feature Pillars of Creation');
    } else if (b.id === 'blackhole') {
      assert.ok(b.coreRadius > 0 && b.coreRadius <= 18, 'Black Hole must have compact Event Horizon below elevated accretion track');
      assert.ok(minBase <= -1.2, 'Black Hole must have a deep gravity-well slingshot dip');
    } else if (b.id === 'comet') {
      assert.ok(minBase <= -1.3 && maxBase >= 1.2, 'Comet must have sculpted twin-lobe peaks & pinched icy waist');
    } else if (b.id === 'sun' || b.id === 'saturn') {
      assert.ok(b.coreRadius <= 23.5, `${b.name} must use compact core beneath suspended track/rings`);
    } else if (b.id === 'phobos') {
      assert.equal(b.worldShape, 'potatoMoon', 'Phobos must use sculpted potatoMoon topology');
      assert.equal(b.skyCompanion, 'giantMars', 'Phobos must display giant Mars in sky');
    } else if (b.id === 'enceladus') {
      assert.equal(b.skyCompanion, 'giantSaturn', 'Enceladus must display ringed Saturn in sky');
    } else if (b.id === 'triton') {
      assert.equal(b.skyCompanion, 'giantNeptune', 'Triton must display giant Neptune in sky');
    } else if (b.id === 'haumea') {
      assert.equal(b.worldShape, 'eggDwarf', 'Haumea must use egg-shaped dwarf planet topology');
      assert.equal(b.ringStyle, 'haumea', 'Haumea must display its crystalline ring');
    } else if (b.id === 'pulsar') {
      assert.ok(b.coreRadius > 0 && b.coreRadius <= 19, 'Pulsar must use compact neutron star core below magnetic ribbon');
      assert.equal(b.hasPulsarBeams, true, 'Pulsar must feature sweeping lighthouse beams');
    }
  }

  assert.ok(nonSphereCount >= 9, `Expected >= 9 non-sphere worlds, got ${nonSphereCount}`);
  assert.ok(zeroSphereCount >= 2, `Expected >= 2 zero-central-sphere worlds (Asteroids, Nebula), got ${zeroSphereCount}`);
  assert.ok(caveCount >= 4 && caveCount <= 7, `Caves should be selective (4..7 worlds), got ${caveCount}`);

  return `${BIOMES.length} topologies (${nonSphereCount} non-sphere, ${zeroSphereCount} zero-sphere, ${caveCount} caves), ${(BIOMES.length * 360).toLocaleString()} continuity checks OK (max step ${maxBaseStep.toFixed(2)}u/deg)`;
}

/**
 * Test 9 (NEW v5): Zero Fall-Through & Track Contact Invariant across ALL 20 worlds
 * (including open-void Asteroids tether bridges, Nebula ribbon, Black Hole accretion runway,
 * Saturn ring highway, Comet pinched waist, and Sun prominence loops).
 * Fails meaningfully with `--break-support`.
 */
function testZeroFallThroughAndTrackSupport() {
  const opts = {
    enableTrackSupport: !breakSupport,
    enableCaveCeilingGuard: true,
    enableJumpHeightCap: true,
    enableSkillScoring: true,
  };

  let worstMargin = Infinity;
  let totalLaps = 0;

  for (let i = 0; i < BIOMES.length; i++) {
    const b = BIOMES[i];
    for (const mode of ['none', 'perfect']) {
      const res = simulateFullLap(i, mode, opts);
      worstMargin = Math.min(worstMargin, res.minGroundMargin);
      totalLaps += res.laps;

      assert.ok(
        res.minGroundMargin >= -1e-4,
        `${b.name} (${mode}): rider fell through track surface! min margin = ${res.minGroundMargin.toFixed(3)}u`
      );
      assert.ok(
        res.laps >= 1,
        `${b.name} (${mode}): rider failed to complete a continuous lap`
      );
    }
  }

  return `${BIOMES.length} worlds (${totalLaps} full grounded+jumping laps incl. 9 non-sphere worlds): 0 fall-throughs (min surface margin ${worstMargin.toFixed(4)}u)`;
}

/**
 * Test 10 (NEW v5): 20-World Layout & Gameplay Variety Check.
 * Quantifies each world's elevation waveform, latitude S-curve, ramp placement, mechanics, and topology,
 * asserting that NO two worlds share a template. Fails meaningfully with `--break-variety`.
 */
function testWorldVariety() {
  const N = 72;
  const fingerprints = BIOMES.map((b, i) => {
    // When --break-variety is passed, clone Earth's layout onto Moon to prove the variety check catches duplicate templates!
    const srcIdx = (breakVariety && i === 4) ? 3 : i;
    const srcB = BIOMES[srcIdx];
    const c = COURSES[srcIdx];

    const elevVec = [];
    const latVec = [];
    for (let k = 0; k < N; k++) {
      const a = (k / N) * TWO_PI;
      elevVec.push(evaluateBaseProfile(c, a));
      latVec.push(evaluateCourseLat(c, a));
    }
    const rampLips = c.ramps.filter((r) => !r.isSpaceLaunch).map((r) => Math.round(r.lip / DEG));
    const mechSet = new Set();
    if (c.cave) mechSet.add(`cave:${c.cave.style}`);
    if (c.speedZones && c.speedZones.length) mechSet.add(`speed:${c.speedZones[0].kind}`);
    if (c.updrafts && c.updrafts.length) mechSet.add(`updraft:${c.updrafts[0].kind}`);
    if (c.springPads && c.springPads.length) mechSet.add(`spring:${c.springPads[0].kind}`);
    if (c.hazardZones && c.hazardZones.length) mechSet.add(`hazard:${c.hazardZones[0].kind}`);
    if (srcB.skyCompanion) mechSet.add(`sky:${srcB.skyCompanion}`);
    if (srcB.ringStyle) mechSet.add(`ring:${srcB.ringStyle}`);

    return {
      name: b.name,
      shape: srcB.worldShape,
      elevVec,
      latVec,
      rampLips,
      mechSet,
    };
  });

  const uniqueShapes = new Set(fingerprints.map((f) => f.shape));
  assert.ok(uniqueShapes.size >= 21, `Expected >= 21 unique worldShapes, got ${uniqueShapes.size}`);

  let minPairDist = Infinity;
  let closestPair = '';

  for (let i = 0; i < fingerprints.length; i++) {
    for (let j = i + 1; j < fingerprints.length; j++) {
      const a = fingerprints[i];
      const b = fingerprints[j];

      // Root-mean-square elevation difference
      let eSq = 0;
      let lSq = 0;
      for (let k = 0; k < N; k++) {
        eSq += Math.pow(a.elevVec[k] - b.elevVec[k], 2);
        lSq += Math.pow(a.latVec[k] - b.latVec[k], 2);
      }
      const elevRms = Math.sqrt(eSq / N);
      const latRms = Math.sqrt(lSq / N);

      // Ramp lip distribution difference
      const lenDiff = Math.abs(a.rampLips.length - b.rampLips.length);
      let rampDiff = lenDiff * 20;
      const mLen = Math.min(a.rampLips.length, b.rampLips.length);
      for (let r = 0; r < mLen; r++) {
        rampDiff += Math.abs(a.rampLips[r] - b.rampLips[r]);
      }
      const avgRampDiff = rampDiff / Math.max(1, mLen);

      // Mechanic Jaccard distance
      const union = new Set([...a.mechSet, ...b.mechSet]);
      let inter = 0;
      for (const m of a.mechSet) if (b.mechSet.has(m)) inter++;
      const mechDist = union.size > 0 ? 1 - inter / union.size : 0;

      const shapeBonus = a.shape !== b.shape ? 0.35 : 0;
      const score = elevRms + latRms * 1.6 + Math.min(1.2, avgRampDiff / 35) + mechDist * 0.65 + shapeBonus;

      if (score < minPairDist) {
        minPairDist = score;
        closestPair = `${a.name} vs ${b.name}`;
      }

      assert.ok(
        score >= 0.65,
        `Worlds too similar! ${a.name} & ${b.name} layout variety score = ${score.toFixed(2)} (< 0.65; elevRms=${elevRms.toFixed(2)}, latRms=${latRms.toFixed(2)}, rampDiff=${avgRampDiff.toFixed(1)}deg, sameShape=${a.shape === b.shape})`
      );
    }
  }

  const pairCount = (fingerprints.length * (fingerprints.length - 1)) / 2;
  return `${uniqueShapes.size} distinct topologies, ${pairCount} world pairs verified (closest pair: ${closestPair} @ score ${minPairDist.toFixed(2)} >= 0.65)`;
}

/**
 * Test 7: Headless Chromium 20-world performance budget (<60 DC, <=45k tris, <=512px tex, DPR<=1.5),
 * zero console/page errors, zero live sightline occlusions, Black Hole icon, transition sync, and hidden ?fps=1 overlay.
 */
async function testHeadlessPerfAndHudBudget() {
  if (skipBrowser) return 'skipped (--skip-browser)';

  const mimeTypes = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.json': 'application/json',
  };

  const server = http.createServer((req, res) => {
    const cleanPath = (req.url || '/').split('?')[0];
    const filePath = path.join(repoRoot, decodeURIComponent(cleanPath));
    if (!filePath.startsWith(repoRoot) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const pyBin = fs.existsSync('/workspace/.pwvenv/bin/python') ? '/workspace/.pwvenv/bin/python' : 'python3';
    const helperPath = path.join(__dirname, 'perf-check.py');
    const url = `http://127.0.0.1:${port}/tiny-planet-ride/index.html`;
    const { stdout: raw } = await execFileAsync(pyBin, [helperPath, url], { encoding: 'utf8', timeout: 120000, maxBuffer: 4 * 1024 * 1024 });
    const data = JSON.parse(raw.trim());

    assert.equal(data.consoleErrors.length, 0, `Console errors: ${JSON.stringify(data.consoleErrors)}`);
    assert.equal(data.pageErrors.length, 0, `Page errors: ${JSON.stringify(data.pageErrors)}`);

    assert.equal(data.noFpsCheck.hasGarage, false, 'Garage DOM elements must not exist');
    assert.equal(data.noFpsCheck.fpsOverlayVisible, false, 'FPS overlay must be hidden without ?fps=1');
    assert.equal(data.noFpsCheck.bhHasIconAttr, true, 'Black Hole picker icon must use dedicated blackhole SVG');
    assert.equal(data.noFpsCheck.factHiddenByDefault, true, 'Fun fact card must be hidden by default');
    assert.deepEqual(
      data.noFpsCheck.newIconsPresent,
      { phobos: true, enceladus: true, triton: true, haumea: true, pulsar: true },
      'All 5 new worlds must have dedicated icons in celestial picker'
    );

    assert.equal(data.factCheck.openedOnTap, true, 'Tapping #btn-fact must open fun fact card');
    assert.ok(data.factCheck.openedText.length > 10, `Fun fact text missing when opened: "${data.factCheck.openedText}"`);
    assert.equal(data.factCheck.jumpWorkedWhileOpen, true, 'Riding/jumping must NOT be blocked while fun fact card is open');
    assert.equal(data.factCheck.closedOnStageSwitch, true, 'Fun fact card must hide cleanly when switching worlds');
    assert.equal(data.factCheck.pickerReachedNewWorld, 'pulsar', 'World picker must reach new destinations');

    assert.equal(data.fpsFlagCheck.fpsOverlayVisible, true, 'FPS overlay must be visible with ?fps=1');
    assert.ok(data.fpsFlagCheck.text.includes('FPS') && data.fpsFlagCheck.text.includes('ms'), `Bad FPS readout text: ${data.fpsFlagCheck.text}`);

    assert.equal(data.transitionCheck.stageId, 'blackhole', 'Mid-flight swap must transition to target stage');
    assert.equal(data.transitionCheck.hudStageName, 'Black Hole', 'HUD stage badge must update at mid-flight transition');
    assert.equal(data.transitionCheck.arrivalText, 'Black Hole', 'Arrival title must match HUD stage badge');
    assert.equal(data.transitionCheck.bhBadgeIcon, true, 'Black Hole HUD badge must show dedicated blackhole SVG');

    assert.equal(data.worlds.length, BIOMES.length, `Must measure all ${BIOMES.length} worlds`);

    const triCap = breakPerfBudget ? 10000 : PERF_BUDGET.maxTriangles;
    let peakCalls = 0;
    let peakTris = 0;
    let maxTex = 0;
    let maxTexMB = 0;

    for (const w of data.worlds) {
      peakCalls = Math.max(peakCalls, w.calls);
      peakTris = Math.max(peakTris, w.triangles);
      maxTex = Math.max(maxTex, w.maxTextureSize);
      maxTexMB = Math.max(maxTexMB, w.perWorldTextureMB);

      assert.ok(w.calls <= PERF_BUDGET.maxDrawCalls, `${w.name}: ${w.calls} draw calls >= 60`);
      assert.ok(w.triangles <= triCap, `${w.name}: ${w.triangles} triangles > ${triCap} budget`);
      assert.ok(w.maxTextureSize <= PERF_BUDGET.maxTextureSize, `${w.name}: max texture ${w.maxTextureSize}px > ${PERF_BUDGET.maxTextureSize}px`);
      assert.ok(w.perWorldTextureMB <= PERF_BUDGET.maxTextureMB, `${w.name}: texture memory ${w.perWorldTextureMB}MB > ${PERF_BUDGET.maxTextureMB}MB`);
      assert.ok(w.dpr <= PERF_BUDGET.maxDpr, `${w.name}: DPR ${w.dpr} > ${PERF_BUDGET.maxDpr}`);
      assert.equal(w.headlightStrength, 0, `${w.name}: daylight headlights must be OFF`);
      assert.equal(w.occludingClouds, 0, `${w.name}: cloud occluded rider`);
      assert.equal(w.occludingTotal, 0, `${w.name}: rendered item occluded chase sightline (${JSON.stringify(w.occludingDetail)})`);
    }

    return `${BIOMES.length} worlds: peak ${peakCalls} DC (<60), peak ${peakTris.toLocaleString()} tris (<=${triCap.toLocaleString()}), maxTex ${maxTex}px (${maxTexMB}MB), 0 errors, 0 sightline occlusions, fun facts & ?fps=1 OK`;
  } finally {
    server.close();
  }
}

async function main() {
  const results = [
    runTest('Cave-Ceiling Clearance Regression (cave & open-sky worlds)', testCaveCeilingClearance),
    runTest(`${BIOMES.length}-World Course, Spline & Headlight Invariants`, testCourseAndSplineInvariants),
    runTest(`Optional Fun Facts Content Guardrail (all ${BIOMES.length} worlds)`, testFunFactsInvariants),
    runTest('Action-Cam Chase Clearance & Smoothness', testChaseCameraInvariants),
    runTest(`Skill-Based Star Scoring (all ${BIOMES.length} worlds)`, testStarScoringSkill),
    runTest(`Grounded Riding & Jump-Height Bounds (all ${BIOMES.length} worlds)`, testJumpHeightBounds),
    runTest(`Chase-Cam Sightline Occlusion Clearance (all ${BIOMES.length} worlds)`, testChaseSightlineOcclusion),
    runTest(`Per-World Topology & 3D Track Continuity (all ${BIOMES.length} worlds)`, testWorldTopologyAndTrackContinuity),
    runTest(`Zero Fall-Through & Track Support Invariant (all ${BIOMES.length} worlds)`, testZeroFallThroughAndTrackSupport),
    runTest(`${BIOMES.length}-World Layout & Gameplay Variety Check`, testWorldVariety),
    await runTestAsync(`${BIOMES.length}-World Headless Perf Budget, Fun Facts, Zero-Error & HUD`, testHeadlessPerfAndHudBudget),
  ];

  if (results.every(Boolean)) {
    console.log(`\nALL ${results.length} TEST SUITES PASSED!`);
    process.exit(0);
  } else {
    console.error('\nTEST SUITE FAILED!');
    process.exit(1);
  }
}

main();
