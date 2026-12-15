import {
  PLANET_R,
  DEG,
  TWO_PI,
  VEHICLE_TOP_CLEARANCE,
  LAUNCH_CUE_DEG,
  getCourse,
  evaluateCourseElevation,
  getCaveCeilingClearance,
  getSpeedZoneAt,
  getUpdraftAt,
  getSpringPadAt,
  getHazardZoneAt,
  wrapAngle,
} from './track.js';
import { BIOMES } from './biomes.js';

// Grounded, punchy action-cam riding speed & gravity (bike stays planted on ground most of the time!)
export const BASE_LINEAR_SPEED = 10.6;
export const BASE_GRAVITY = 32.0;

export const COYOTE_TIME = 0.14;
export const STAR_PICKUP_ARC = 1.48;
export const STAR_PICKUP_VERT = 1.08;

/**
 * Per-world grounded gravity & jump-height budget.
 * Low-g worlds (Moon, Pluto, Ceres, Asteroids) feel floatier than Earth/Jupiter,
 * yet every world stays strictly bounded so a perfect jump never skips large parts of the course.
 */
export function getWorldJumpBudget(biomeIndex) {
  const biome = BIOMES[biomeIndex] || BIOMES[0];
  const gravityMult = biome.gravityMult || 1.0;
  const gravity = BASE_GRAVITY * gravityMult;
  const lowGBonus = Math.max(0, (1.0 - gravityMult) * 1.45);
  return {
    gravityMult,
    gravity: Math.round(gravity * 10) / 10,
    maxJumpRise: Math.round((2.05 + lowGBonus) * 100) / 100,
    maxJumpHeightAboveR: Math.round((3.85 + lowGBonus * 1.15) * 100) / 100,
    maxSkipDeg: Math.round((21.5 + lowGBonus * 17.5) * 10) / 10,
  };
}

/**
 * Shared star pickup collision test (used by collectibles.js AND automated scoring tests).
 */
export function isStarCollectedAt(vehicleAngle, vehicleHeightAboveR, starAngle, starH, enableSkillScoring = true) {
  let dAng = Math.abs(wrapAngle(vehicleAngle) - wrapAngle(starAngle));
  if (dAng > Math.PI) dAng = TWO_PI - dAng;
  const arcDist = dAng * PLANET_R;
  const dh = Math.abs(vehicleHeightAboveR - starH);
  const maxArc = enableSkillScoring ? STAR_PICKUP_ARC : 1.95;
  const maxVert = enableSkillScoring ? STAR_PICKUP_VERT : 2.35;
  return arcDist < maxArc && dh < maxVert;
}

export function createRiderSimState(biomeIndex = 3, angle = 8 * DEG) {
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
    perfectLaunchPrimed: null,
    lastJumpQuality: 'none', // 'perfect' | 'okay' | 'hop' | 'passive' | 'none'
    perfectAirTimer: 0,
    caveFlipTimer: 0,
    superSlowMoTimer: 0,
    boostTimer: 0,
    celebrationTimer: 0,
    springCooldown: 0,
    flippedThisAir: false,
    laps: 0,
  };
}

/**
 * Pure DOM-free rider physics step (shared by main.js and automated Node regression tests).
 *
 * Guardrails:
 *   1. Cave-ceiling clearance (`options.enableCaveCeilingGuard !== false`):
 *      Funnels high pre-cave jumps cleanly under the portal arch and clamps inside-cave height
 *      strictly below `innerCeilingH - vehicleTopClearance - safety`.
 *   2. Grounded jump-height budget (`options.enableJumpHeightCap !== false`):
 *      Keeps every perfect jump within `getWorldJumpBudget(biomeIndex).maxJumpHeightAboveR`.
 *   3. Skill-based jump timing (`options.enableSkillScoring !== false`):
 *      Tapping inside the glowing launch zone (`ramp.lip - LAUNCH_CUE_DEG` to `ramp.lip` + coyote)
 *      triggers a PERFECT JUMP along the star arc; mistiming yields an OKAY lower hop;
 *      not jumping rolls passively over the lip without launching into aerial stars.
 */
export function stepRiderPhysics(sim, clampedDt, dt, input = {}, options = {}) {
  const enableCaveCeilingGuard = options.enableCaveCeilingGuard !== false;
  const enableJumpHeightCap = options.enableJumpHeightCap !== false;
  const enableSkillScoring = options.enableSkillScoring !== false;
  const enableTrackSupport = options.enableTrackSupport !== false;
  const portalPrimed = !!options.portalPrimed;
  const vehicleTopClearance = options.vehicleTopClearance || VEHICLE_TOP_CLEARANCE;
  const extraSpeedMult = options.extraSpeedMult || 1.0;

  const isHoldingJump = !!input.isHoldingJump;

  const events = {
    jumped: false,
    okayJumped: false,
    perfectJumped: false,
    jumpPrimed: false,
    caveExitFlip: false,
    spaceLaunch: false,
    flipStarted: false,
    landed: false,
    impactVy: 0,
    caveCeilingTapped: false,
    lapCompleted: false,
    springBounced: false,
    springKind: null,
    speedZoneKind: null,
    updraftKind: null,
    hazardKind: null,
    hazardRumble: 0,
  };

  if (sim.boostTimer > 0) sim.boostTimer = Math.max(0, sim.boostTimer - clampedDt);
  if (sim.celebrationTimer > 0) sim.celebrationTimer = Math.max(0, sim.celebrationTimer - clampedDt);
  if (sim.jumpBufferTimer > 0) sim.jumpBufferTimer = Math.max(0, sim.jumpBufferTimer - clampedDt);
  if (sim.coyoteTimer > 0) sim.coyoteTimer = Math.max(0, sim.coyoteTimer - clampedDt);
  if (sim.perfectAirTimer > 0) sim.perfectAirTimer = Math.max(0, sim.perfectAirTimer - clampedDt);
  if (sim.springCooldown > 0) sim.springCooldown = Math.max(0, sim.springCooldown - clampedDt);

  const biome = BIOMES[sim.biomeIndex] || BIOMES[0];
  const course = getCourse(sim.biomeIndex);
  const budget = getWorldJumpBudget(sim.biomeIndex);
  const G = enableJumpHeightCap ? budget.gravity : (20.5 * (biome.gravityMult || 1.0));

  const activeSpeedZone = getSpeedZoneAt(course, sim.angle);
  const activeHazard = getHazardZoneAt(course, sim.angle);
  if (activeSpeedZone) events.speedZoneKind = activeSpeedZone.kind;
  if (activeHazard && !sim.isAirborne) {
    events.hazardKind = activeHazard.kind;
    events.hazardRumble = activeHazard.rumble || 0.25;
  }

  const speedMult =
    (biome.speedMult || 1.0) *
    extraSpeedMult *
    (activeSpeedZone ? (activeSpeedZone.mult || 1.0) : 1.0) *
    (activeHazard && !sim.isAirborne ? (activeHazard.dragMult || 1.0) : 1.0) *
    (sim.boostTimer > 0 ? 1.24 : 1.0) *
    (sim.celebrationTimer > 0 ? 1.10 : 1.0);
  const angSpeed = (BASE_LINEAR_SPEED / PLANET_R) * speedMult;

  const prevAngle = sim.angle;
  sim.angle = wrapAngle(sim.angle + angSpeed * dt);

  if (prevAngle > 300 * DEG && sim.angle < 60 * DEG) {
    sim.laps++;
    events.lapCompleted = true;
  }

  const groundH = evaluateCourseElevation(course, sim.angle);
  const caveClearance = getCaveCeilingClearance(course, sim.angle, vehicleTopClearance);

  const launchBike = (quality, rawVy, isCaveExitFlip = false) => {
    let launchVy = rawVy;
    if (!enableJumpHeightCap && (quality === 'perfect' || isCaveExitFlip)) {
      launchVy *= 1.45;
    }

    // Enforce per-world jump-height ceiling so a perfect jump never launches to orbit or skips big chunks
    if (enableJumpHeightCap) {
      const allowedRise = Math.max(0.25, budget.maxJumpHeightAboveR - sim.heightAboveR);
      const maxBudgetVy = Math.sqrt(2 * G * allowedRise);
      launchVy = Math.min(launchVy, maxBudgetVy);
    }

    // Inside or entering cave, cap voluntary jump apex below cave ceiling
    if (enableCaveCeilingGuard && caveClearance && (caveClearance.inHardZone || caveClearance.inFunnel)) {
      const headroom = Math.max(0.22, caveClearance.maxVehicleHeight - sim.heightAboveR);
      const maxSafeVy = Math.sqrt(Math.max(0, 2 * G * headroom * 0.88));
      launchVy = Math.min(launchVy, maxSafeVy);
    }

    sim.vy = launchVy;
    sim.isAirborne = true;
    sim.airHoldTime = 0;
    sim.jumpBufferTimer = 0;
    sim.coyoteTimer = 0;
    sim.perfectLaunchPrimed = null;
    sim.lastJumpQuality = quality;

    if (quality === 'perfect') {
      sim.perfectAirTimer = 0.75;
      sim.superSlowMoTimer = isCaveExitFlip ? 0.45 : 0.22;
      if (isCaveExitFlip) {
        sim.caveFlipTimer = 0.78;
        events.caveExitFlip = true;
      }
      events.perfectJumped = true;
    } else if (quality === 'okay') {
      events.okayJumped = true;
    } else if (quality === 'hop') {
      events.jumped = true;
    }
  };

  // 1) Ramp lip crossings
  for (const ramp of course.ramps) {
    if (prevAngle <= ramp.lip && sim.angle > ramp.lip) {
      if (ramp.isSpaceLaunch) {
        if (portalPrimed) {
          events.spaceLaunch = true;
          return { events, speedMult, groundH };
        }
        // On lap 1 before space portal primes, roll softly off the space ramp
        if (!sim.isAirborne) {
          launchBike('passive', 3.4, false);
        }
        continue;
      }

      sim.lastRampLip = ramp;
      sim.coyoteTimer = COYOTE_TIME;
      sim.lastRampSuperUsed = false;

      if (!sim.isAirborne || sim.heightAboveR <= groundH + 0.35) {
        const timedWell = sim.perfectLaunchPrimed === ramp || sim.jumpBufferTimer > 0;
        const lipH = evaluateCourseElevation(course, ramp.lip);
        if (timedWell) {
          sim.lastRampSuperUsed = true;
          sim.heightAboveR = Math.max(sim.heightAboveR, lipH);
          launchBike('perfect', ramp.launchVy, !!ramp.isCaveExit);
        } else if (!enableSkillScoring) {
          // Intentionally broken legacy behavior (used only by --break-scoring test)
          sim.lastRampSuperUsed = true;
          launchBike('passive', ramp.launchVy * 0.96, !!ramp.isCaveExit);
        } else {
          // Grounded passive roll-off: stays low & planted, cannot reach high jump-arc stars!
          launchBike('passive', ramp.launchVy * 0.24, false);
        }
      }
    }
  }

  // 2) Forgiving coyote-time upgrade right after ramp lip (great for 4-year-olds!)
  if (sim.coyoteTimer > 0 && sim.jumpBufferTimer > 0 && !sim.lastRampSuperUsed && sim.lastRampLip) {
    sim.lastRampSuperUsed = true;
    launchBike('perfect', sim.lastRampLip.launchVy, !!sim.lastRampLip.isCaveExit);
  }

  // 3) Voluntary grounded tap: check if inside glowing launch zone, early on ramp, or flat ground
  if (!sim.isAirborne && sim.jumpBufferTimer > 0) {
    const cueRamp = course.ramps.find(
      (r) => !r.isSpaceLaunch && sim.angle >= r.lip - LAUNCH_CUE_DEG * DEG && sim.angle <= r.lip
    );
    if (cueRamp) {
      if (sim.angle >= cueRamp.lip - 1.6 * DEG) {
        // Right at the lip: blast off immediately with a PERFECT JUMP!
        sim.lastRampLip = cueRamp;
        sim.lastRampSuperUsed = true;
        sim.heightAboveR = Math.max(sim.heightAboveR, evaluateCourseElevation(course, cueRamp.lip));
        launchBike('perfect', cueRamp.launchVy, !!cueRamp.isCaveExit);
      } else {
        // Inside the glowing launch zone approaching lip: arm crisp perfect launch for the lip!
        sim.perfectLaunchPrimed = cueRamp;
        sim.jumpBufferTimer = 0;
        events.jumpPrimed = true;
      }
    } else {
      const earlyRamp = course.ramps.find(
        (r) => !r.isSpaceLaunch && sim.angle >= r.start - 5 * DEG && sim.angle < r.lip - LAUNCH_CUE_DEG * DEG
      );
      if (earlyRamp) {
        // Mistimed early jump before the glowing zone: lower okay hop!
        const okayVy = Math.sqrt(2 * G * 0.96);
        launchBike('okay', okayVy, false);
      } else {
        // Clean flat-ground / bridge hop (reaches bridge hop star, stays grounded & snappy)
        const hopVy = Math.sqrt(2 * G * 1.48);
        launchBike('hop', hopVy, false);
      }
    }
  }

  // 3b) Playful World Spring Pads (Io magma plumes, Ceres salt springs, Asteroids magnetic trampolines)
  if (!sim.isAirborne && sim.springCooldown <= 0) {
    const pad = getSpringPadAt(course, sim.angle);
    if (pad) {
      sim.springCooldown = 0.65;
      const springVy = pad.boostVy || Math.sqrt(2 * G * 0.92);
      launchBike('passive', springVy, false);
      events.springBounced = true;
      events.springKind = pad.kind;
    }
  }

  // Clear stale primed flag if rider somehow passed the ramp
  if (sim.perfectLaunchPrimed && sim.angle > sim.perfectLaunchPrimed.lip + 3 * DEG) {
    sim.perfectLaunchPrimed = null;
  }

  // 4) Vertical integration (thermal/geyser/cyclone updraft lift rewards real jumps, never passive roll-offs!)
  const activeUpdraft = getUpdraftAt(course, sim.angle);
  if (sim.isAirborne) {
    const liftAccel = (activeUpdraft && sim.lastJumpQuality !== 'passive') ? (activeUpdraft.liftAccel || 0) : 0;
    if (liftAccel > 0) events.updraftKind = activeUpdraft.kind;
    sim.vy -= (G - liftAccel) * dt;
    sim.heightAboveR += sim.vy * dt;

    if (isHoldingJump || sim.caveFlipTimer > 0) {
      sim.airHoldTime += dt;
      if (sim.airHoldTime > 0.10 || sim.caveFlipTimer > 0) {
        const spinRate = sim.caveFlipTimer > 0 ? 7.8 : 8.4;
        sim.flipAngle += spinRate * dt;
        if (!sim.flippedThisAir) {
          sim.flippedThisAir = true;
          events.flipStarted = true;
        }
      }
    }

    // Smooth auto-level before landing (zero fail state!)
    const distToGround = sim.heightAboveR - groundH;
    if (sim.vy < 0 && distToGround < 1.8 && sim.flipAngle !== 0) {
      const nearestTurn = Math.round(sim.flipAngle / TWO_PI) * TWO_PI;
      sim.flipAngle += (nearestTurn - sim.flipAngle) * Math.min(1, dt * 16);
    }

    // Per-world hard jump-height guardrail
    if (enableJumpHeightCap && sim.heightAboveR > budget.maxJumpHeightAboveR) {
      sim.heightAboveR = budget.maxJumpHeightAboveR;
      if (sim.vy > 0) sim.vy = 0;
    }

    // Cave-ceiling approach funnel & hard ceiling clamp (prevents ANY ceiling penetration!)
    if (enableCaveCeilingGuard && caveClearance) {
      if (sim.heightAboveR > caveClearance.maxVehicleHeight) {
        sim.heightAboveR = caveClearance.maxVehicleHeight;
        if (caveClearance.inHardZone) {
          if (sim.vy > 0) sim.vy = -sim.vy * 0.25;
          events.caveCeilingTapped = true;
        } else {
          sim.vy = Math.min(sim.vy, -2.5);
        }
      }
    }

    // Landing check (or intentionally broken fall-through when --break-support is passed in regression test)
    if (enableTrackSupport && sim.heightAboveR <= groundH) {
      events.landed = true;
      events.impactVy = Math.abs(sim.vy);
      sim.heightAboveR = groundH;
      sim.vy = 0;
      sim.isAirborne = false;
      sim.flipAngle = 0;
      sim.flippedThisAir = false;
      sim.airHoldTime = 0;
      sim.lastJumpQuality = 'none';
    }
  } else if (!enableTrackSupport) {
    // Intentionally broken behavior (used ONLY by --break-support test to verify Suite 9 catches fall-through!)
    sim.isAirborne = true;
    sim.vy = -6.0;
    sim.heightAboveR += sim.vy * dt;
  } else {
    sim.heightAboveR = groundH;
    sim.flipAngle = 0;
    sim.flippedThisAir = false;
  }

  return { events, speedMult, groundH };
}
