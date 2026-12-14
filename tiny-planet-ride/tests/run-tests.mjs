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
  evaluateCourseElevation,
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
 * Test 1: Jump-before-cave & inside-cave ceiling clearance across ALL 20 celestial bodies,
 * multiple speeds (normal, boosted, super-boosted), systematic jump timings, and 20 RNG seeds.
 */
function testCaveCeilingClearance() {
  const enableCaveCeilingGuard = !disableCaveGuard;
  const speedMultipliers = [1.0, 1.38, 1.63];
  const dt = 1 / 60;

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
    const startDeg = (course.cave.start / DEG) - 52;
    const endDeg = (course.cave.end / DEG) + 4;

    for (const extraSpeedMult of speedMultipliers) {
      for (let tapDeg = startDeg + 4; tapDeg <= endDeg - 8; tapDeg += 4) {
        scenarios++;
        const sim = createRiderSimState(bIdx, startDeg * DEG);
        let tapped = false;

        for (let step = 0; step < 320; step++) {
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

      for (let step = 0; step < 320; step++) {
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

  assert.equal(
    penetrations,
    0,
    `Cave ceiling penetrated ${penetrations} times across ${scenarios} scenarios! Worst: ${JSON.stringify(worstCase)}`
  );

  return `20 worlds, ${scenarios} scenarios, ${totalSteps} ticks, 0 penetrations (min clearance +${minClearance.toFixed(2)}u)`;
}

/**
 * Test 2: Course, spline, headlight & Garage-removal invariants across all 20 worlds.
 */
function testCourseAndSplineInvariants() {
  assert.equal(BIOMES.length, 20, 'Must have 20 celestial bodies');
  assert.equal(COURSES.length, 20, 'Must have 20 matching courses');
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
    assert.ok(c.cave && c.cave.end > c.cave.start, `${b.name} invalid cave bounds`);
    assert.ok(c.stars.length >= 10, `${b.name} must have at least 10 skill stars`);

    for (let k = 0; k < 180; k++) {
      const s = (k / 180) * TWO_PI;
      const samp = sampleCourse(c, s);
      assert.ok(Number.isFinite(samp.elev) && samp.elev >= 0.04, `${b.name} invalid elev at ${k}`);
      assert.ok(Math.abs(samp.bank) <= 0.35, `${b.name} excessive bank ${samp.bank}`);
      assert.ok(Math.abs(samp.U.length() - 1) < 1e-3, `${b.name} non-unit U`);
      assert.ok(Math.abs(samp.T.length() - 1) < 1e-3, `${b.name} non-unit T`);
      assert.ok(Math.abs(samp.B.length() - 1) < 1e-3, `${b.name} non-unit B`);
    }
  }
  return '20 unique worlds, 3,600 spline samples, headlight & Garage-removed invariants OK';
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
        if (a >= course.cave.start + 4 * DEG && a <= course.cave.end - 4 * DEG) {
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
  return `${checkedFrames} chase frames across 20 worlds & 3 aspect ratios: 0 clipping, 0 snaps`;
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

  let maxH = 0;
  let maxSkipDeg = 0;
  let airStart = null;
  let groundTicks = 0;
  let totalTicks = 0;

  for (let step = 0; step < 1600; step++) {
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
      // Mistimed: jumping too early (before glowing launch zone) on ramps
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
    stepRiderPhysics(sim, dt, dt, { isHoldingJump: false }, simOptions);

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
    groundRatio: groundTicks / Math.max(1, totalTicks),
  };
}

/**
 * Test 4: Skill-based star scoring across ALL 20 worlds.
 * No-jump earns almost nothing (<=15%), mistimed earns clearly fewer (<=55% & <0.72*perfect),
 * and well-timed jumps inside the glowing launch zone earn most stars (>=80%).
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

  return `20 worlds: no-jump ${sumNoJ}/${sumTotal} (${((100 * sumNoJ) / sumTotal).toFixed(1)}%), mistimed ${sumMis}/${sumTotal} (${((100 * sumMis) / sumTotal).toFixed(1)}%), perfect ${sumPerf}/${sumTotal} (${((100 * sumPerf) / sumTotal).toFixed(1)}%)`;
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

  return `20 worlds: peak jump ${worstH.toFixed(2)}u, peak skip ${worstSkip.toFixed(1)}deg, grounded >= ${minGroundPct}% of lap`;
}

/**
 * Test 6: Chase-cam sightline clearance across ALL 20 worlds (both grounded & jumping!).
 * Verifies NO visible star, boost ring, jump-cue arch, overhead track arch, or prop ever
 * passes between the chase camera and the rider or crowds the camera lens.
 * Supports `--break-sightline` to prove the test FAILS meaningfully when the rule is disabled.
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

    // Precompute local positions & radii of ALL sightline-relevant course items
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
    // Start/Warp Portal arch at 0 deg
    const s0 = sampleCourse(course, 0);
    items.push({ kind: 'portalArch', localPos: s0.U.clone().multiplyScalar(PLANET_R + s0.elev + 2.1), radius: 4.2 });
    // Overhead set-piece arches (solarFlares, marsRovers arches, supersonicGates, speedRidges)
    const sp = course.setPiece;
    if (sp) {
      const archAngles = sp.type === 'marsRovers' ? sp.archAngles
        : (sp.type === 'solarFlares' || sp.type === 'supersonicGates' || sp.type === 'speedRidges') ? sp.angles
        : [];
      const rad = sp.type === 'solarFlares' ? 5.8 : 4.8;
      const hOff = sp.type === 'solarFlares' ? 3.0 : 2.4;
      for (const ang of archAngles || []) {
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

    // Simulate 2 full laps per world: (0) passive grounded riding (leaving all stars/rings behind!)
    // and (1) active jumping on every ramp (checking airborne chase sightlines!)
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
    `Chase-cam sightline occluded ${occlusions} times across 20 worlds! First: ${JSON.stringify(worstSample)}`
  );

  return `20 worlds, ${checkedFrames} grounded+jumping frames (${checkedItems.toLocaleString()} item checks): 0 sightline occlusions`;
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

    // Garage removed + ?fps=1 strictly hidden without flag and visible with flag
    assert.equal(data.noFpsCheck.hasGarage, false, 'Garage DOM elements must not exist');
    assert.equal(data.noFpsCheck.fpsOverlayVisible, false, 'FPS overlay must be hidden without ?fps=1');
    assert.equal(data.noFpsCheck.bhHasIconAttr, true, 'Black Hole picker icon must use dedicated blackhole SVG');

    assert.equal(data.fpsFlagCheck.fpsOverlayVisible, true, 'FPS overlay must be visible with ?fps=1');
    assert.ok(data.fpsFlagCheck.text.includes('FPS') && data.fpsFlagCheck.text.includes('ms'), `Bad FPS readout text: ${data.fpsFlagCheck.text}`);

    // Stage-name badge transition sync + Black Hole HUD badge icon
    assert.equal(data.transitionCheck.stageId, 'blackhole', 'Mid-flight swap must transition to target stage');
    assert.equal(data.transitionCheck.hudStageName, 'Black Hole', 'HUD stage badge must update at mid-flight transition');
    assert.equal(data.transitionCheck.arrivalText, 'Black Hole', 'Arrival title must match HUD stage badge');
    assert.equal(data.transitionCheck.bhBadgeIcon, true, 'Black Hole HUD badge must show dedicated blackhole SVG');

    assert.equal(data.worlds.length, 20, 'Must measure all 20 worlds');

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

    return `20 worlds: peak ${peakCalls} DC (<60), peak ${peakTris.toLocaleString()} tris (<=${triCap.toLocaleString()}), maxTex ${maxTex}px (${maxTexMB}MB), 0 errors, 0 sightline occlusions, ?fps=1 & transition sync OK`;
  } finally {
    server.close();
  }
}

async function main() {
  const results = [
    runTest('Cave-Ceiling Clearance Regression (all 20 worlds)', testCaveCeilingClearance),
    runTest('20-World Course, Spline & Headlight Invariants', testCourseAndSplineInvariants),
    runTest('Action-Cam Chase Clearance & Smoothness', testChaseCameraInvariants),
    runTest('Skill-Based Star Scoring (all 20 worlds)', testStarScoringSkill),
    runTest('Grounded Riding & Jump-Height Bounds (all 20 worlds)', testJumpHeightBounds),
    runTest('Chase-Cam Sightline Occlusion Clearance (all 20 worlds)', testChaseSightlineOcclusion),
    await runTestAsync('20-World Headless Perf Budget, Zero-Error & HUD', testHeadlessPerfAndHudBudget),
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
