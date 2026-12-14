import {
  PLANET_R,
  DEG,
  TWO_PI,
  VEHICLE_TOP_CLEARANCE,
  getCourse,
  evaluateCourseElevation,
  getCaveCeilingClearance,
  wrapAngle,
} from './track.js';
import { BIOMES } from './biomes.js';

// Target forward cruising speed on the R=28 action-cam worlds (fast & exhilarating from behind!)
export const BASE_LINEAR_SPEED = 10.6;
export const BASE_GRAVITY = 21.5;

export function createRiderSimState(biomeIndex = 3, angle = 12 * DEG) {
  const a = wrapAngle(angle);
  return {
    biomeIndex,
    angle: a,
    heightAboveR: evaluateCourseElevation(biomeIndex, a),
    vy: 0,
    isAirborne: false,
    flipAngle: 0,
    airHoldTime: 0,
    jumpBufferTimer: 0,
    coyoteTimer: 0,
    lastRampLip: null,
    lastRampSuperUsed: false,
    caveFlipTimer: 0,
    superSlowMoTimer: 0,
    boostTimer: 0,
    celebrationTimer: 0,
    flippedThisAir: false,
    laps: 0,
  };
}

/**
 * Pure DOM-free rider physics step (shared by main.js and automated Node regression tests).
 *
 * Enforces the cave-ceiling clearance guardrail when `options.enableCaveCeilingGuard !== false`:
 *   - Smoothly funnels high pre-cave jumps underneath the cave portal arch.
 *   - Clamps inside-cave height strictly below `innerCeilingH - vehicleTopClearance - safety`
 *     with a gentle cushioned roof tap (zero fail state, zero clipping).
 */
export function stepRiderPhysics(sim, clampedDt, dt, input = {}, options = {}) {
  const enableCaveCeilingGuard = options.enableCaveCeilingGuard !== false;
  const portalPrimed = !!options.portalPrimed;
  const vehicleTopClearance = options.vehicleTopClearance || VEHICLE_TOP_CLEARANCE;
  const extraSpeedMult = options.extraSpeedMult || 1.0;

  const isHoldingJump = !!input.isHoldingJump;

  const events = {
    jumped: false,
    superJumped: false,
    caveExitFlip: false,
    spaceLaunch: false,
    flipStarted: false,
    landed: false,
    impactVy: 0,
    caveCeilingTapped: false,
    lapCompleted: false,
  };

  if (sim.boostTimer > 0) sim.boostTimer = Math.max(0, sim.boostTimer - clampedDt);
  if (sim.celebrationTimer > 0) sim.celebrationTimer = Math.max(0, sim.celebrationTimer - clampedDt);
  if (sim.jumpBufferTimer > 0) sim.jumpBufferTimer = Math.max(0, sim.jumpBufferTimer - clampedDt);
  if (sim.coyoteTimer > 0) sim.coyoteTimer = Math.max(0, sim.coyoteTimer - clampedDt);

  const biome = BIOMES[sim.biomeIndex] || BIOMES[0];
  const course = getCourse(sim.biomeIndex);

  const speedMult =
    (biome.speedMult || 1.0) *
    extraSpeedMult *
    (sim.boostTimer > 0 ? 1.38 : 1.0) *
    (sim.celebrationTimer > 0 ? 1.18 : 1.0);
  const angSpeed = (BASE_LINEAR_SPEED / PLANET_R) * speedMult;

  const prevAngle = sim.angle;
  sim.angle = wrapAngle(sim.angle + angSpeed * dt);

  if (prevAngle > 300 * DEG && sim.angle < 60 * DEG) {
    sim.laps++;
    events.lapCompleted = true;
  }

  const groundH = evaluateCourseElevation(course, sim.angle);
  const caveClearance = getCaveCeilingClearance(course, sim.angle, vehicleTopClearance);

  const doJump = (isSuper, customVy) => {
    let launchVy = customVy !== null ? customVy : (isSuper ? 12.2 : 9.4);
    // Inside or right at cave entrance, cap voluntary jump apex so the rider hops briskly without slamming the roof
    if (enableCaveCeilingGuard && caveClearance && (caveClearance.inHardZone || caveClearance.inFunnel)) {
      const headroom = Math.max(0.25, caveClearance.maxVehicleHeight - sim.heightAboveR);
      const G = BASE_GRAVITY * biome.gravityMult;
      const maxSafeVy = Math.sqrt(Math.max(0, 2 * G * headroom * 0.88));
      launchVy = Math.min(launchVy, maxSafeVy);
    }
    sim.vy = launchVy;
    sim.isAirborne = true;
    sim.airHoldTime = 0;
    sim.jumpBufferTimer = 0;
    sim.coyoteTimer = 0;
    if (isSuper) {
      sim.superSlowMoTimer = 0.65;
      events.superJumped = true;
    } else {
      events.jumped = true;
    }
  };

  // Ramp lip crossings
  for (const ramp of course.ramps) {
    if (prevAngle <= ramp.lip && sim.angle > ramp.lip) {
      if (ramp.isSpaceLaunch && portalPrimed) {
        events.spaceLaunch = true;
        return { events, speedMult, groundH };
      }
      sim.lastRampLip = ramp;
      sim.coyoteTimer = 0.16;
      sim.lastRampSuperUsed = false;

      if (!sim.isAirborne || sim.heightAboveR <= groundH + 0.35) {
        if (ramp.isCaveExit) {
          sim.vy = 13.4;
          sim.isAirborne = true;
          sim.airHoldTime = 0.25;
          sim.caveFlipTimer = 1.45;
          sim.lastRampSuperUsed = true;
          events.caveExitFlip = true;
        } else if (sim.jumpBufferTimer > 0) {
          doJump(true, ramp.launchVy * 1.24);
          sim.lastRampSuperUsed = true;
        } else {
          doJump(false, ramp.launchVy * 0.94);
        }
      }
    }
  }

  // Ramp coyote-time super upgrade
  if (sim.coyoteTimer > 0 && sim.jumpBufferTimer > 0 && !sim.lastRampSuperUsed && sim.lastRampLip) {
    sim.lastRampSuperUsed = true;
    doJump(true, sim.lastRampLip.launchVy * 1.24);
  }

  // Voluntary grounded tap jump
  if (!sim.isAirborne && sim.jumpBufferTimer > 0) {
    const onRamp = course.ramps.find((r) => sim.angle >= r.start && sim.angle <= r.lip);
    if (onRamp) {
      doJump(true, onRamp.launchVy * 1.15);
    } else {
      doJump(false, 9.4);
    }
  }

  // Vertical integration
  if (sim.isAirborne) {
    const G = BASE_GRAVITY * biome.gravityMult;
    sim.vy -= G * dt;
    sim.heightAboveR += sim.vy * dt;

    if (isHoldingJump || sim.caveFlipTimer > 0) {
      sim.airHoldTime += dt;
      if (sim.airHoldTime > 0.09 || sim.caveFlipTimer > 0) {
        const spinRate = sim.caveFlipTimer > 0 ? 6.6 : 8.6;
        sim.flipAngle += spinRate * dt;
        if (!sim.flippedThisAir) {
          sim.flippedThisAir = true;
          events.flipStarted = true;
        }
      }
    }

    // Smooth auto-level before landing (zero fail state!)
    const distToGround = sim.heightAboveR - groundH;
    if (sim.vy < 0 && distToGround < 2.0 && sim.flipAngle !== 0) {
      const nearestTurn = Math.round(sim.flipAngle / TWO_PI) * TWO_PI;
      sim.flipAngle += (nearestTurn - sim.flipAngle) * Math.min(1, dt * 15);
    }

    // Cave-ceiling approach funnel & hard ceiling clamp (prevents ANY ceiling penetration!)
    if (enableCaveCeilingGuard && caveClearance) {
      if (sim.heightAboveR > caveClearance.maxVehicleHeight) {
        sim.heightAboveR = caveClearance.maxVehicleHeight;
        if (caveClearance.inHardZone) {
          if (sim.vy > 0) sim.vy = -sim.vy * 0.25;
          events.caveCeilingTapped = true;
        } else {
          // Approach funnel smoothly guides high pre-cave flight downward under the portal arch
          sim.vy = Math.min(sim.vy, -2.5);
        }
      }
    }

    // Landing check
    if (sim.heightAboveR <= groundH) {
      events.landed = true;
      events.impactVy = Math.abs(sim.vy);
      sim.heightAboveR = groundH;
      sim.vy = 0;
      sim.isAirborne = false;
      sim.flipAngle = 0;
      sim.flippedThisAir = false;
      sim.airHoldTime = 0;
    }
  } else {
    sim.heightAboveR = groundH;
    sim.flipAngle = 0;
    sim.flippedThisAir = false;
  }

  return { events, speedMult, groundH };
}
