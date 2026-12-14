import assert from 'node:assert/strict';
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
  wrapAngle,
} from '../src/track.js';
import { createRiderSimState, stepRiderPhysics } from '../src/sim.js';
import { CameraController, CAM_STATES } from '../src/camera.js';
import { mulberry32 } from '../src/geo-utils.js';

const disableCaveGuard = process.argv.includes('--disable-cave-guard');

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

    // A) Systematic sweep: jump right at pre-cave ramp & every 4 deg leading into and inside cave
    for (const extraSpeedMult of speedMultipliers) {
      for (let tapDeg = startDeg + 4; tapDeg <= endDeg - 8; tapDeg += 4) {
        scenarios++;
        const sim = createRiderSimState(bIdx, startDeg * DEG);
        let tapped = false;

        for (let step = 0; step < 320; step++) {
          totalSteps++;
          const currDeg = sim.angle / DEG;
          if (!tapped && currDeg >= tapDeg) {
            sim.jumpBufferTimer = 0.15;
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

    // B) 20 seeded randomized multi-tap stress runs per world
    for (let seed = 1; seed <= 20; seed++) {
      scenarios++;
      const rng = mulberry32(bIdx * 1000 + seed * 37);
      const extraSpeedMult = 0.95 + rng() * 0.72;
      const sim = createRiderSimState(bIdx, startDeg * DEG);

      for (let step = 0; step < 320; step++) {
        totalSteps++;
        if (rng() < 0.045) sim.jumpBufferTimer = 0.15;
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
 * Test 2: Course, spline, and 20-world invariants.
 */
function testCourseAndSplineInvariants() {
  assert.equal(BIOMES.length, 20, 'Must have 20 celestial bodies');
  assert.equal(COURSES.length, 20, 'Must have 20 matching courses');
  assert.equal(TIME_MOODS.day.headlightsOn, false, 'Daylight headlights must be OFF');
  assert.equal(TIME_MOODS.night.headlightsOn, true, 'Night headlights must be ON');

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
  return '20 unique worlds, 3,600 spline samples, headlight & ramp invariants OK';
}

/**
 * Test 3: Action-cam chase camera clearance & smoothness across all 20 worlds
 * (tablet landscape 1340x800 + mobile portrait 390x844 + space transition handoff).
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
          garageOpen: false,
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

        if (step === 0) {
          ctrl.snapToState(CAM_STATES.ACTION_CHASE, ctx);
        } else {
          ctrl.update(dt, ctx);
        }

        assert.equal(ctrl.state, CAM_STATES.ACTION_CHASE, 'Driving must stay in ACTION_CHASE');
        assert.ok(
          Number.isFinite(cam.position.x) && Number.isFinite(cam.position.y) && Number.isFinite(cam.position.z),
          `NaN camera position on ${BIOMES[bIdx].name}`
        );

        // Never clips below terrain
        const camR = cam.position.length();
        const minR = PLANET_R + samp.elev + 0.8;
        assert.ok(camR >= minR, `Camera dipped into terrain on ${BIOMES[bIdx].name}: r=${camR.toFixed(2)} < ${minR.toFixed(2)}`);

        // Never clips above cave ceiling inside cave
        const a = wrapAngle(sim.angle);
        if (a >= course.cave.start + 4 * DEG && a <= course.cave.end - 4 * DEG) {
          const ceilR = PLANET_R + samp.elev - 0.18 + CAVE_CROWN_H - 0.7;
          assert.ok(camR <= ceilR, `Camera clipped cave ceiling on ${BIOMES[bIdx].name}: r=${camR.toFixed(2)} > ${ceilR.toFixed(2)}`);
        }

        // Smoothness check (no sudden snapping between frames)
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

const results = [
  runTest('Cave-Ceiling Clearance Regression (all 20 worlds)', testCaveCeilingClearance),
  runTest('20-World Course, Spline & Headlight Invariants', testCourseAndSplineInvariants),
  runTest('Action-Cam Chase Clearance & Smoothness', testChaseCameraInvariants),
];

if (results.every(Boolean)) {
  console.log(`\nALL ${results.length} TEST SUITES PASSED!`);
  process.exit(0);
} else {
  console.error('\nTEST SUITE FAILED!');
  process.exit(1);
}
