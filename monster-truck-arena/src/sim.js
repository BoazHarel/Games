/**
 * Monster Truck Crush Arena — Pure DOM-Free Arena Simulation & Physics Engine.
 *
 * Coordinate convention:
 *   x: horizontal position in world units [0 .. ARENA_WIDTH]
 *   y: height ABOVE arena dirt floor (>= 0; upward is positive!)
 *   angle: truck pitch in radians (0 = level, + = nose down / clockwise flip, - = wheelie / backflip)
 */

import { TRUCKS, getTruckById } from './trucks.js';

export const ARENA_WIDTH = 2800;
export const WALL_MARGIN = 76;
export const MILESTONE_STARS = 10;
export const FLIP_RAD_THRESHOLD = 5.4; // generous ~310 deg threshold for kid-friendly flips
export const MAX_TRUCK_ALTITUDE = 450;

const JUNK_COLORS = [
  { body: '#ef476f', shade: '#c12c52', roof: '#ff758f' },
  { body: '#118ab2', shade: '#075d7a', roof: '#4cc9f0' },
  { body: '#ffd166', shade: '#d49e1c', roof: '#ffe599' },
  { body: '#06d6a0', shade: '#059872', roof: '#64f5cb' },
  { body: '#ff9f1c', shade: '#cc7000', roof: '#ffbf69' },
  { body: '#9b5de5', shade: '#6f2dbd', roof: '#c77dff' },
];

const JUNK_STYLES = ['sedan', 'hatch', 'taxi', 'van'];

const FIREWORK_PALETTES = [
  ['#ff595e', '#ffca3a', '#ffffff'],
  ['#1982c4', '#8ac926', '#ffca3a'],
  ['#f72585', '#4cc9f0', '#ffd43b'],
  ['#ff9f1c', '#ff5400', '#fff3bf'],
  ['#9b5de5', '#00f5d4', '#ffffff'],
];

/**
 * Mulberry32 deterministic PRNG so tests and replays are reproducible.
 */
export function createRng(seed = 1337) {
  let s = seed >>> 0;
  return function rng() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function normalizeAngle(a) {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export function createRamps() {
  return [
    { id: 'ramp-1', xStart: 860, xEnd: 1080, peakHeight: 118, dir: 1 },
    { id: 'ramp-2', xStart: 1470, xEnd: 1690, peakHeight: 118, dir: -1 },
    { id: 'ramp-3', xStart: 1760, xEnd: 1990, peakHeight: 132, dir: 1 },
    { id: 'ramp-4', xStart: 2410, xEnd: 2630, peakHeight: 124, dir: -1 },
  ];
}

export function createStackSpecs() {
  return [
    {
      id: 'stack-1',
      centerX: 575,
      cars: [
        { dx: -95, tier: 0 },
        { dx: 0, tier: 0 },
        { dx: 95, tier: 0 },
      ],
    },
    {
      id: 'stack-2',
      centerX: 1265,
      cars: [
        { dx: -95, tier: 0 },
        { dx: 0, tier: 0 },
        { dx: 95, tier: 0 },
        { dx: -48, tier: 1 },
        { dx: 48, tier: 1 },
      ],
    },
    {
      id: 'stack-3',
      centerX: 2180,
      cars: [
        { dx: -95, tier: 0 },
        { dx: 0, tier: 0 },
        { dx: 95, tier: 0 },
        { dx: -48, tier: 1 },
        { dx: 48, tier: 1 },
      ],
    },
  ];
}

export function createAirStarSpecs() {
  return [
    { id: 'air-1', x: 1115, y: 205 },
    { id: 'air-2', x: 1215, y: 255 },
    { id: 'air-3', x: 1320, y: 215 },
    { id: 'air-4', x: 1415, y: 195 },
    { id: 'air-5', x: 2045, y: 230 },
    { id: 'air-6', x: 2170, y: 275 },
    { id: 'air-7', x: 2295, y: 220 },
  ];
}

function buildJunkCarsForStack(stackSpec, rng, startId, dropFromSky = false) {
  const carW = 84;
  const carH = 40;
  return stackSpec.cars.map((slot, idx) => {
    const palette = JUNK_COLORS[Math.floor(rng() * JUNK_COLORS.length)];
    const style = JUNK_STYLES[Math.floor(rng() * JUNK_STYLES.length)];
    const targetY = slot.tier * (carH - 4);
    return {
      id: `${stackSpec.id}-car-${startId + idx}`,
      stackId: stackSpec.id,
      x: stackSpec.centerX + slot.dx,
      y: dropFromSky ? targetY + 260 + slot.tier * 65 : targetY,
      vy: 0,
      targetY,
      width: carW,
      height: carH,
      tier: slot.tier,
      color: palette.body,
      shade: palette.shade,
      roof: palette.roof,
      style,
      crushed: false,
      crushProgress: 0,
      wobble: 0,
      wobbleVel: 0,
    };
  });
}

/**
 * Evaluates dirt terrain + ramp height and slope at world X.
 */
export function getGroundAt(sim, x) {
  // Subtle gentle dirt floor undulation (very small so cars sit nicely)
  let height = Math.sin(x * 0.0085) * 3.5 + Math.cos(x * 0.019) * 2.0 + 4;
  let slope = Math.cos(x * 0.0085) * 3.5 * 0.0085 - Math.sin(x * 0.019) * 2.0 * 0.019;
  let rampId = null;
  let rampDir = 0;
  let isLaunchLip = false;

  for (const r of sim.ramps) {
    if (x >= r.xStart && x <= r.xEnd) {
      const span = r.xEnd - r.xStart;
      // t goes 0 -> 1 along the climb direction
      const rawT = (x - r.xStart) / span;
      const t = r.dir === 1 ? rawT : 1 - rawT;
      // Smooth curved kicker: h(t) = peak * (0.25*t + 0.75*t^2)
      const rampH = r.peakHeight * (0.25 * t + 0.75 * t * t);
      const dHdt = r.peakHeight * (0.25 + 1.5 * t);
      const rampSlope = (dHdt / span) * r.dir;

      if (rampH > height) {
        height = rampH;
        slope = rampSlope;
        rampId = r.id;
        rampDir = r.dir;
        if (t >= 0.84) {
          isLaunchLip = true;
        }
      }
    }
  }

  return { height, slope, rampId, rampDir, isLaunchLip };
}

/**
 * Creates a fresh Monster Truck Crush Arena simulation state.
 */
export function createSim(options = {}) {
  const seed = Number.isFinite(options.seed) ? options.seed : 42;
  const rng = createRng(seed);
  const truckSpec = getTruckById(options.truckId || TRUCKS[0].id);
  const ramps = createRamps();
  const stackSpecs = createStackSpecs();
  const initialStars = Math.max(0, Math.floor(options.stars || 0));
  const initialTrophies = Math.max(
    Math.floor(initialStars / MILESTONE_STARS),
    Math.floor(options.trophies || 0)
  );

  let nextCarUid = 1;
  const junkCars = [];
  const stackTimers = {};
  for (const spec of stackSpecs) {
    const cars = buildJunkCarsForStack(spec, rng, nextCarUid, false);
    nextCarUid += cars.length;
    junkCars.push(...cars);
    stackTimers[spec.id] = 0;
  }

  const airStars = createAirStarSpecs().map((s) => ({
    ...s,
    collected: false,
    respawnTimer: 0,
    bobPhase: rng() * Math.PI * 2,
  }));

  const sim = {
    seed,
    rng,
    time: 0,
    arenaWidth: ARENA_WIDTH,
    truckId: truckSpec.id,
    truck: {
      x: 240,
      y: 8,
      vx: 0,
      vy: 0,
      angle: 0,
      angularVel: 0,
      dir: 1,
      grounded: true,
      coyoteTimer: 0,
      jumpCooldown: 0,
      boostTimer: 0,
      wheelAngle: 0,
      suspensionOffset: 0,
      suspensionVel: 0,
      airTime: 0,
      airSpinRad: 0,
      flipsThisAir: 0,
      lastRampId: null,
      lastRampDir: 0,
      hornWaveTimer: 0,
      selfRightTimer: 0,
      width: 118,
      height: 76,
    },
    input: {
      left: false,
      right: false,
    },
    ramps,
    stackSpecs,
    stackTimers,
    nextCarUid,
    junkCars,
    airStars,
    debris: [],
    particles: [],
    fireworks: [],
    confetti: [],
    floatingIcons: [],
    soundWaves: [],
    crowdExcitement: 0.25,
    cameraShake: 0,
    cameraX: 0,
    cameraZoom: 1,
    stars: initialStars,
    trophies: initialTrophies,
    carsCrushed: 0,
    flipsCount: 0,
    jumpsCount: 0,
    honksCount: 0,
    celebrationTimer: 0,
    lastMilestoneStars: initialTrophies * MILESTONE_STARS,
    events: [],
  };

  // Snap truck cleanly to initial ground
  const g = getGroundAt(sim, sim.truck.x);
  sim.truck.y = g.height;
  return sim;
}

export function setTruck(sim, truckId) {
  const spec = getTruckById(truckId);
  const changed = sim.truckId !== spec.id;
  sim.truckId = spec.id;
  // Joyful little suspension hop + sparkle when switching trucks!
  sim.truck.suspensionVel = -220;
  if (sim.truck.grounded) {
    sim.truck.vy = Math.max(sim.truck.vy, 175);
    sim.truck.grounded = false;
  }
  spawnStarBurst(sim, sim.truck.x, sim.truck.y + 52, 10, spec.accentColor);
  if (changed) {
    sim.events.push({ type: 'switchTruck', truckId: spec.id });
  }
  return spec;
}

export function setInput(sim, key, pressed) {
  if (key === 'left' || key === 'right') {
    sim.input[key] = Boolean(pressed);
  }
}

export function awardStars(sim, count, worldX, worldY, reason = 'star') {
  if (count <= 0) return;
  sim.stars += count;
  sim.floatingIcons.push({
    kind: 'star',
    count,
    x: worldX,
    y: worldY,
    vy: 95,
    life: 1.05,
    maxLife: 1.05,
    scale: count >= 3 ? 1.35 : 1.0,
  });

  const targetTrophies = Math.floor(sim.stars / MILESTONE_STARS);
  if (targetTrophies > sim.trophies) {
    sim.trophies = targetTrophies;
    sim.lastMilestoneStars = targetTrophies * MILESTONE_STARS;
    triggerMilestoneCelebration(sim);
  }
  sim.events.push({ type: 'stars', count, total: sim.stars, reason });
}

export function spawnFirework(sim, x, y) {
  const palette = FIREWORK_PALETTES[Math.floor(sim.rng() * FIREWORK_PALETTES.length)];
  const sparks = [];
  const count = 22;
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + (sim.rng() - 0.5) * 0.25;
    const speed = 110 + sim.rng() * 145;
    sparks.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      color: palette[i % palette.length],
      size: 3 + sim.rng() * 3.5,
      life: 0.85 + sim.rng() * 0.55,
      maxLife: 1.4,
    });
  }
  sim.fireworks.push({
    x,
    y,
    sparks,
    ringRadius: 8,
    ringAlpha: 1,
    color: palette[0],
  });
  if (sim.fireworks.length > 14) {
    sim.fireworks.splice(0, sim.fireworks.length - 14);
  }
  sim.events.push({ type: 'firework', x, y });
}

export function spawnConfetti(sim, centerX, count = 36) {
  const colors = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#f72585', '#4cc9f0', '#ffffff'];
  for (let i = 0; i < count; i += 1) {
    sim.confetti.push({
      x: centerX + (sim.rng() - 0.5) * 760,
      y: 260 + sim.rng() * 220,
      vx: (sim.rng() - 0.5) * 140,
      vy: -55 - sim.rng() * 90,
      rot: sim.rng() * Math.PI * 2,
      rotVel: (sim.rng() - 0.5) * 9,
      w: 7 + sim.rng() * 6,
      h: 5 + sim.rng() * 4,
      color: colors[i % colors.length],
      life: 2.6 + sim.rng() * 1.4,
    });
  }
  if (sim.confetti.length > 140) {
    sim.confetti.splice(0, sim.confetti.length - 140);
  }
}

export function spawnStarBurst(sim, x, y, count = 12, primaryColor = '#ffd43b') {
  const colors = [primaryColor, '#ffd43b', '#ffffff', '#ff9f1c'];
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + sim.rng() * 0.3;
    const speed = 75 + sim.rng() * 165;
    sim.particles.push({
      kind: i % 3 === 0 ? 'star' : 'spark',
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed + 40,
      size: 4 + sim.rng() * 5,
      color: colors[i % colors.length],
      life: 0.45 + sim.rng() * 0.45,
      maxLife: 0.9,
      gravity: 340,
    });
  }
}

function spawnDirtPuff(sim, x, y, vxBase, count = 3) {
  for (let i = 0; i < count; i += 1) {
    sim.particles.push({
      kind: 'dirt',
      x: x + (sim.rng() - 0.5) * 16,
      y: y + 4 + sim.rng() * 8,
      vx: vxBase + (sim.rng() - 0.5) * 90,
      vy: 45 + sim.rng() * 95,
      size: 4 + sim.rng() * 6,
      color: sim.rng() > 0.4 ? '#8d5524' : '#b57b45',
      life: 0.35 + sim.rng() * 0.3,
      maxLife: 0.65,
      gravity: 420,
    });
  }
}

function spawnCarDebris(sim, car, impactVx) {
  const kinds = ['wheel', 'door', 'hood', 'bumper', 'spring', 'glass'];
  const count = 9;
  for (let i = 0; i < count; i += 1) {
    const kind = kinds[i % kinds.length];
    const dirSpread = (sim.rng() - 0.45) * 320 + impactVx * 0.38;
    sim.debris.push({
      kind,
      x: car.x + (sim.rng() - 0.5) * car.width * 0.7,
      y: car.y + 18 + sim.rng() * 20,
      vx: dirSpread,
      vy: 230 + sim.rng() * 260,
      rot: sim.rng() * Math.PI * 2,
      rotVel: (sim.rng() - 0.5) * 16,
      color: kind === 'wheel' ? '#212529' : kind === 'glass' ? '#caf0f8' : car.color,
      size: kind === 'wheel' ? 11 : 10 + sim.rng() * 8,
      life: 1.5 + sim.rng() * 0.9,
      maxLife: 2.4,
    });
  }
  if (sim.debris.length > 90) {
    sim.debris.splice(0, sim.debris.length - 90);
  }
}

export function triggerMilestoneCelebration(sim) {
  sim.celebrationTimer = 3.6;
  sim.crowdExcitement = 1.0;
  sim.cameraShake = Math.max(sim.cameraShake, 0.45);
  const cx = sim.truck.x;
  const offsets = [-240, -110, 0, 120, 250];
  for (let i = 0; i < offsets.length; i += 1) {
    const fx = Math.max(180, Math.min(ARENA_WIDTH - 180, cx + offsets[i]));
    const fy = 230 + (i % 3) * 58 + sim.rng() * 40;
    spawnFirework(sim, fx, fy);
  }
  spawnConfetti(sim, cx, 46);
  sim.events.push({ type: 'milestone', trophies: sim.trophies, stars: sim.stars });
}

export function triggerJumpBoost(sim) {
  const t = sim.truck;
  if (t.jumpCooldown > 0) return false;

  const canGroundJump = t.grounded || t.coyoteTimer > 0;
  const dir = sim.input.left && !sim.input.right ? -1 : sim.input.right && !sim.input.left ? 1 : t.dir;
  t.dir = dir;

  if (canGroundJump) {
    t.vy = Math.max(t.vy, 540);
    t.vx += dir * 210;
    t.grounded = false;
    t.coyoteTimer = 0;
    t.angularVel = -dir * 3.1; // playful wheelie takeoff!
    t.suspensionVel = 280;
  } else {
    // Mid-air turbo boost + extra flip spin!
    t.vy = Math.min(460, Math.max(t.vy + 220, 270));
    t.vx += dir * 150;
    if (sim.input.left || sim.input.right) {
      t.angularVel = (sim.input.right ? 1 : -1) * 7.2;
    } else {
      t.angularVel += -dir * 2.2;
    }
  }

  t.jumpCooldown = 0.34;
  t.boostTimer = 0.55;
  sim.jumpsCount += 1;
  sim.crowdExcitement = Math.min(1.0, sim.crowdExcitement + 0.22);

  const spec = getTruckById(sim.truckId);
  spawnStarBurst(sim, t.x - dir * 48, t.y + 24, 10, spec.flameColor);
  sim.events.push({ type: 'jumpBoost', airborne: !canGroundJump });
  return true;
}

export function triggerHonk(sim) {
  const t = sim.truck;
  t.hornWaveTimer = 0.7;
  sim.honksCount += 1;
  sim.crowdExcitement = 1.0;

  // Celebratory little wheelie bounce when honking!
  if (t.grounded) {
    t.vy = Math.max(t.vy, 145);
    t.grounded = false;
    t.angularVel = -t.dir * 2.4;
  }
  t.suspensionVel = -180;

  const noseX = t.x + t.dir * 52;
  const noseY = t.y + 48;
  for (let i = 0; i < 3; i += 1) {
    sim.soundWaves.push({
      x: noseX,
      y: noseY,
      dir: t.dir,
      radius: 14 + i * 16,
      life: 0.55 + i * 0.1,
      maxLife: 0.75,
    });
  }
  spawnStarBurst(sim, noseX, noseY, 7, '#ffd166');
  sim.events.push({ type: 'honk', truckId: sim.truckId });
  return true;
}

function crushJunkCar(sim, car, fromAirSlam) {
  if (car.crushed) return;
  car.crushed = true;
  car.crushProgress = 0.18;
  sim.carsCrushed += 1;
  sim.crowdExcitement = Math.min(1.0, sim.crowdExcitement + 0.38);
  sim.cameraShake = Math.max(sim.cameraShake, fromAirSlam ? 0.5 : 0.32);

  const starsEarned = fromAirSlam ? 2 : 1;
  awardStars(sim, starsEarned, car.x, car.y + 42, 'crush');
  spawnCarDebris(sim, car, sim.truck.vx);
  spawnStarBurst(sim, car.x, car.y + 28, fromAirSlam ? 16 : 11, '#ffd43b');

  if (fromAirSlam) {
    spawnFirework(sim, car.x, Math.min(340, car.y + 210));
  }

  // Subtle satisfying bounce on the truck without killing momentum
  sim.truck.suspensionVel = -240;
  if (fromAirSlam) {
    sim.truck.vy = Math.max(sim.truck.vy, 230);
  }

  sim.events.push({
    type: 'crush',
    carId: car.id,
    stackId: car.stackId,
    fromAirSlam,
    starsEarned,
  });
}

function updateJunkCars(sim, dt) {
  const t = sim.truck;
  const truckLeft = t.x - t.width * 0.44;
  const truckRight = t.x + t.width * 0.44;
  const truckBottom = t.y;
  const truckTop = t.y + t.height * 0.85;

  // Update each car's physics & crush animation
  for (const car of sim.junkCars) {
    if (car.crushed) {
      car.crushProgress = Math.min(1, car.crushProgress + dt * 4.5);
    }

    // Drop upper-tier cars if cars beneath them got crushed (or if dropping in from sky)
    let supportY = 0;
    if (car.tier > 0 && !car.crushed) {
      let hasIntactSupport = false;
      for (const other of sim.junkCars) {
        if (
          other.stackId === car.stackId &&
          other.tier === car.tier - 1 &&
          !other.crushed &&
          Math.abs(other.x - car.x) < car.width * 0.82
        ) {
          hasIntactSupport = true;
          supportY = Math.max(supportY, other.y + other.height - 4);
        }
      }
      if (!hasIntactSupport) {
        supportY = 12; // sits on top of crushed pancakes
      }
    }
    const floorY = getGroundAt(sim, car.x).height;
    const minY = Math.max(floorY, supportY);

    if (car.y > minY + 0.5 || car.vy > 0) {
      car.vy -= 1080 * dt;
      car.y += car.vy * dt;
      if (car.y <= minY) {
        if (car.vy < -180) {
          spawnDirtPuff(sim, car.x, minY, 0, 4);
          car.wobbleVel = (sim.rng() - 0.5) * 6;
        }
        car.y = minY;
        car.vy = 0;
      }
    } else {
      car.y = minY;
    }

    // Springy wobble decay
    car.wobbleVel += (-car.wobble * 90 - car.wobbleVel * 8) * dt;
    car.wobble += car.wobbleVel * dt;

    // Collision with monster truck!
    if (!car.crushed) {
      const carLeft = car.x - car.width * 0.5;
      const carRight = car.x + car.width * 0.5;
      const carBottom = car.y;
      const carTop = car.y + car.height;

      const overlapsX = truckRight > carLeft && truckLeft < carRight;
      const overlapsY = truckTop > carBottom && truckBottom < carTop + 8;

      if (overlapsX && overlapsY) {
        const fromAirSlam = !t.grounded && t.vy < -60 && truckBottom > carBottom + 10;
        const movingFastEnough = Math.abs(t.vx) > 55 || fromAirSlam || t.boostTimer > 0;
        if (movingFastEnough) {
          crushJunkCar(sim, car, fromAirSlam);
        } else {
          // Even a slow bump crushes enthusiastically if kid keeps pushing!
          crushJunkCar(sim, car, false);
        }
      }
    }
  }

  // Endless respawn logic per stack
  let allStacksCrushed = true;
  for (const spec of sim.stackSpecs) {
    const stackCars = sim.junkCars.filter((c) => c.stackId === spec.id);
    const intactCount = stackCars.filter((c) => !c.crushed).length;
    if (intactCount > 0) {
      allStacksCrushed = false;
      sim.stackTimers[spec.id] = 0;
    } else {
      sim.stackTimers[spec.id] = (sim.stackTimers[spec.id] || 0) + dt;
      const farEnough = Math.abs(sim.truck.x - spec.centerX) > 290;
      if ((sim.stackTimers[spec.id] >= 4.2 && farEnough) || sim.stackTimers[spec.id] >= 8.5) {
        respawnStack(sim, spec);
      }
    }
  }

  // If every single car in the entire arena was crushed, celebrate & drop fresh stacks!
  if (allStacksCrushed && sim.stackSpecs.length > 0) {
    spawnFirework(sim, sim.truck.x, 260);
    for (const spec of sim.stackSpecs) {
      if (Math.abs(sim.truck.x - spec.centerX) > 180) {
        respawnStack(sim, spec);
      }
    }
  }
}

function respawnStack(sim, spec) {
  sim.junkCars = sim.junkCars.filter((c) => c.stackId !== spec.id);
  const fresh = buildJunkCarsForStack(spec, sim.rng, sim.nextCarUid, true);
  sim.nextCarUid += fresh.length;
  sim.junkCars.push(...fresh);
  sim.stackTimers[spec.id] = 0;
  sim.events.push({ type: 'respawnStack', stackId: spec.id });
}

function updateAirStars(sim, dt) {
  const t = sim.truck;
  const cx = t.x;
  const cy = t.y + t.height * 0.55;

  for (const star of sim.airStars) {
    star.bobPhase += dt * 3.2;
    if (star.collected) {
      star.respawnTimer -= dt;
      if (star.respawnTimer <= 0) {
        star.collected = false;
      }
      continue;
    }
    const sy = star.y + Math.sin(star.bobPhase) * 8;
    const dist = Math.hypot(cx - star.x, cy - sy);
    if (dist < 68) {
      star.collected = true;
      star.respawnTimer = 7.5;
      awardStars(sim, 2, star.x, sy, 'airStar');
      spawnStarBurst(sim, star.x, sy, 12, '#ffd43b');
      sim.events.push({ type: 'airStar', starId: star.id });
    }
  }
}

function updateEffects(sim, dt) {
  // Debris
  for (let i = sim.debris.length - 1; i >= 0; i -= 1) {
    const d = sim.debris[i];
    d.life -= dt;
    if (d.life <= 0) {
      sim.debris.splice(i, 1);
      continue;
    }
    d.vy -= 920 * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.rot += d.rotVel * dt;
    const g = getGroundAt(sim, d.x).height;
    if (d.y < g + 4) {
      d.y = g + 4;
      d.vy = Math.abs(d.vy) * 0.42;
      d.vx *= 0.72;
      d.rotVel *= 0.7;
    }
  }

  // Particles
  for (let i = sim.particles.length - 1; i >= 0; i -= 1) {
    const p = sim.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      sim.particles.splice(i, 1);
      continue;
    }
    p.vy -= (p.gravity || 300) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  if (sim.particles.length > 180) {
    sim.particles.splice(0, sim.particles.length - 180);
  }

  // Fireworks
  for (let i = sim.fireworks.length - 1; i >= 0; i -= 1) {
    const fw = sim.fireworks[i];
    fw.ringRadius += dt * 165;
    fw.ringAlpha = Math.max(0, fw.ringAlpha - dt * 1.9);
    let alive = 0;
    for (const s of fw.sparks) {
      s.life -= dt;
      if (s.life > 0) {
        alive += 1;
        s.vy -= 140 * dt;
        s.vx *= Math.pow(0.28, dt);
        s.vy *= Math.pow(0.45, dt);
        s.x += s.vx * dt;
        s.y += s.vy * dt;
      }
    }
    if (alive === 0 && fw.ringAlpha <= 0) {
      sim.fireworks.splice(i, 1);
    }
  }

  // Confetti
  for (let i = sim.confetti.length - 1; i >= 0; i -= 1) {
    const c = sim.confetti[i];
    c.life -= dt;
    if (c.life <= 0 || c.y < -10) {
      sim.confetti.splice(i, 1);
      continue;
    }
    c.x += (c.vx + Math.sin(sim.time * 5 + c.rot) * 35) * dt;
    c.y += c.vy * dt;
    c.rot += c.rotVel * dt;
  }

  // Floating icons (+stars / flip burst)
  for (let i = sim.floatingIcons.length - 1; i >= 0; i -= 1) {
    const f = sim.floatingIcons[i];
    f.life -= dt;
    if (f.life <= 0) {
      sim.floatingIcons.splice(i, 1);
      continue;
    }
    f.y += f.vy * dt;
    f.vy *= Math.pow(0.35, dt);
  }

  // Horn sound waves
  for (let i = sim.soundWaves.length - 1; i >= 0; i -= 1) {
    const w = sim.soundWaves[i];
    w.life -= dt;
    if (w.life <= 0) {
      sim.soundWaves.splice(i, 1);
      continue;
    }
    w.radius += dt * 170;
    w.x += w.dir * dt * 95;
  }
}

/**
 * Advances simulation by dt seconds (clamped for stability).
 * Returns array of events emitted during this step.
 */
export function stepSim(sim, rawDt, viewportAspect = 1.6) {
  const dt = Math.min(0.05, Math.max(0.001, rawDt));
  sim.events = [];
  sim.time += dt;

  const t = sim.truck;
  if (t.jumpCooldown > 0) t.jumpCooldown = Math.max(0, t.jumpCooldown - dt);
  if (t.boostTimer > 0) t.boostTimer = Math.max(0, t.boostTimer - dt);
  if (t.hornWaveTimer > 0) t.hornWaveTimer = Math.max(0, t.hornWaveTimer - dt);
  if (t.selfRightTimer > 0) t.selfRightTimer = Math.max(0, t.selfRightTimer - dt);
  if (sim.celebrationTimer > 0) sim.celebrationTimer = Math.max(0, sim.celebrationTimer - dt);

  sim.cameraShake = Math.max(0, sim.cameraShake - dt * 1.6);
  sim.crowdExcitement = Math.max(0.22, sim.crowdExcitement - dt * 0.16);

  // Horizontal drive input
  const moveAxis = (sim.input.right ? 1 : 0) - (sim.input.left ? 1 : 0);
  if (moveAxis !== 0) {
    t.dir = moveAxis;
  }

  const maxSpeed = t.boostTimer > 0 ? 820 : 620;
  const accel = t.grounded ? 1480 : 540;

  if (moveAxis !== 0) {
    t.vx += moveAxis * accel * dt;
    if (t.grounded && Math.sign(t.vx) !== moveAxis && Math.abs(t.vx) > 30) {
      // Snappy braking when reversing
      t.vx += moveAxis * 1200 * dt;
    }
  } else if (t.grounded) {
    // Gentle rolling friction so truck coasts to a clean stop
    const drag = Math.pow(0.055, dt);
    t.vx *= drag;
    if (Math.abs(t.vx) < 8) t.vx = 0;
  } else {
    t.vx *= Math.pow(0.82, dt);
  }

  // Boost forward push
  if (t.boostTimer > 0) {
    t.vx += t.dir * 320 * dt;
    if (sim.rng() < 0.65) {
      const spec = getTruckById(sim.truckId);
      sim.particles.push({
        kind: 'flame',
        x: t.x - t.dir * 54,
        y: t.y + 24 + (sim.rng() - 0.5) * 8,
        vx: -t.dir * (180 + sim.rng() * 140),
        vy: (sim.rng() - 0.5) * 60,
        size: 7 + sim.rng() * 8,
        color: sim.rng() > 0.4 ? spec.flameColor : '#ffd166',
        life: 0.22 + sim.rng() * 0.16,
        maxLife: 0.38,
        gravity: -40,
      });
    }
  }

  t.vx = Math.max(-maxSpeed, Math.min(maxSpeed, t.vx));

  // Previous ground info before moving X
  const prevGround = getGroundAt(sim, t.x);

  // Gravity & Vertical motion
  if (!t.grounded) {
    t.vy -= 1140 * dt;
    t.airTime += dt;
    t.coyoteTimer = Math.max(0, t.coyoteTimer - dt);
  } else {
    t.coyoteTimer = 0.12;
  }

  t.x += t.vx * dt;
  t.y += t.vy * dt;

  // Altitude ceiling so truck stays visibly inside the stadium!
  if (t.y > MAX_TRUCK_ALTITUDE) {
    t.y = MAX_TRUCK_ALTITUDE;
    if (t.vy > 0) t.vy = 0;
  }

  // Stadium padded arena walls (joyful bounce, zero trap!)
  if (t.x < WALL_MARGIN) {
    t.x = WALL_MARGIN;
    t.vx = Math.abs(t.vx) * 0.55 + 140;
    t.dir = 1;
    t.suspensionVel = -160;
    sim.cameraShake = Math.max(sim.cameraShake, 0.2);
  } else if (t.x > ARENA_WIDTH - WALL_MARGIN) {
    t.x = ARENA_WIDTH - WALL_MARGIN;
    t.vx = -(Math.abs(t.vx) * 0.55 + 140);
    t.dir = -1;
    t.suspensionVel = -160;
    sim.cameraShake = Math.max(sim.cameraShake, 0.2);
  }

  // Ground / Ramp contact & launch detection
  const ground = getGroundAt(sim, t.x);

  // Ramp launch lip! If we were riding up a ramp and just crossed off its launch peak at speed:
  if (
    t.grounded &&
    prevGround.rampId &&
    prevGround.isLaunchLip &&
    prevGround.rampDir === Math.sign(t.vx) &&
    Math.abs(t.vx) >= 165 &&
    ground.rampId !== prevGround.rampId
  ) {
    const launchVy = Math.min(620, Math.abs(t.vx) * 0.92 + 250);
    t.vy = Math.max(t.vy, launchVy);
    t.grounded = false;
    t.airTime = 0;
    t.airSpinRad = 0;
    t.flipsThisAir = 0;
    t.angularVel = -prevGround.rampDir * 2.2;
    sim.jumpsCount += 1;
    sim.crowdExcitement = Math.min(1.0, sim.crowdExcitement + 0.35);
    spawnDirtPuff(sim, t.x, prevGround.height, -t.vx * 0.3, 8);
    spawnStarBurst(sim, t.x, prevGround.height + 24, 10, '#ffd43b');
    sim.events.push({ type: 'rampLaunch', rampId: prevGround.rampId, vy: t.vy });
  }

  if (t.grounded) {
    // Follow slope smoothly unless terrain drops sharply beneath us
    const drop = prevGround.height - ground.height;
    if (drop > 28 && Math.abs(t.vx) > 140) {
      // Airborne off ledge!
      t.grounded = false;
      t.vy = Math.max(t.vy, Math.abs(t.vx) * 0.55 + 120);
      t.airTime = 0;
      t.airSpinRad = 0;
      t.flipsThisAir = 0;
    } else {
      t.y = ground.height;
      t.vy = 0;
      const targetAngle = -Math.atan(ground.slope);
      t.angle += (targetAngle - t.angle) * Math.min(1, dt * 14);
      t.angularVel = 0;
      t.airTime = 0;
      t.airSpinRad = 0;
      t.flipsThisAir = 0;

      // Kick up dirt roostertails while driving fast
      if (Math.abs(t.vx) > 150 && sim.rng() < 0.45) {
        spawnDirtPuff(sim, t.x - t.dir * 38, t.y, -t.vx * 0.35, 2);
      }
    }
  } else {
    // Airborne pitch & flip control!
    if (moveAxis !== 0) {
      // Holding right = frontflip (+), holding left = backflip (-)
      const targetSpin = moveAxis * 7.4;
      t.angularVel += (targetSpin - t.angularVel) * Math.min(1, dt * 9.5);
    } else {
      t.angularVel *= Math.pow(0.45, dt);
    }
    const deltaAngle = t.angularVel * dt;
    t.angle += deltaAngle;
    t.airSpinRad += Math.abs(deltaAngle);

    // Check flip completion!
    const completedFlips = Math.floor(t.airSpinRad / FLIP_RAD_THRESHOLD);
    if (completedFlips > t.flipsThisAir) {
      t.flipsThisAir = completedFlips;
      sim.flipsCount += 1;
      sim.crowdExcitement = 1.0;
      awardStars(sim, 3, t.x, t.y + 72, 'flip');
      spawnFirework(sim, t.x, Math.min(370, t.y + 135));
      spawnStarBurst(sim, t.x, t.y + 42, 16, '#f72585');
      sim.floatingIcons.push({
        kind: 'flip',
        count: t.flipsThisAir,
        x: t.x,
        y: t.y + 92,
        vy: 110,
        life: 1.15,
        maxLife: 1.15,
        scale: 1.3,
      });
      sim.events.push({ type: 'flip', flipsThisAir: t.flipsThisAir, totalFlips: sim.flipsCount });
    }

    // Touchdown check!
    if (t.y <= ground.height && t.vy <= 0) {
      const impactSpeed = Math.abs(t.vy);
      t.y = ground.height;
      t.grounded = true;
      t.vy = 0;

      // Zero fail state: if landed tilted/upside-down, joyous spring self-right!
      const normAngle = normalizeAngle(t.angle);
      if (Math.abs(normAngle) > 0.78) {
        t.selfRightTimer = 0.45;
        t.vy = 210;
        t.grounded = false;
        t.angle = 0;
        t.angularVel = 0;
        t.airSpinRad = 0;
        t.flipsThisAir = 0;
        t.suspensionVel = -260;
        spawnStarBurst(sim, t.x, t.y + 24, 10, '#4cc9f0');
        sim.events.push({ type: 'selfRight' });
      } else {
        t.angle = -Math.atan(ground.slope);
        t.angularVel = 0;
        t.suspensionVel = -Math.min(340, impactSpeed * 0.65);
        if (impactSpeed > 220) {
          spawnDirtPuff(sim, t.x - 30, t.y, -110, 5);
          spawnDirtPuff(sim, t.x + 30, t.y, 110, 5);
          sim.cameraShake = Math.max(sim.cameraShake, Math.min(0.35, impactSpeed / 1400));
          sim.events.push({ type: 'land', impactSpeed, bigAir: t.airTime > 0.65 });
          if (t.airTime > 0.85) {
            awardStars(sim, 1, t.x, t.y + 56, 'bigAir');
            spawnFirework(sim, t.x, 260);
          }
        }
      }
    }
  }

  // Suspension spring-damper physics
  t.suspensionVel += (-t.suspensionOffset * 170 - t.suspensionVel * 11) * dt;
  t.suspensionOffset += t.suspensionVel * dt;
  t.suspensionOffset = Math.max(-16, Math.min(18, t.suspensionOffset));

  // Spin wheels proportionally to velocity
  t.wheelAngle += (t.vx / 26) * dt;

  // Junk cars, air stars, effects
  updateJunkCars(sim, dt);
  updateAirStars(sim, dt);
  updateEffects(sim, dt);

  // Smooth camera tracking with look-ahead & altitude zoom (supports both wide landscape and tall portrait)
  const baseViewHeight = 460;
  const minWorldWidth = 560;
  const targetZoom = t.y > 140 ? Math.max(0.76, 1 - (t.y - 140) * 0.00085) : 1.0;
  sim.cameraZoom += (targetZoom - sim.cameraZoom) * Math.min(1, dt * 4.5);

  const visibleWorldW = Math.max(minWorldWidth, baseViewHeight * Math.max(0.5, viewportAspect)) / sim.cameraZoom;
  const desiredCamX = t.x + t.dir * Math.min(130, visibleWorldW * 0.18) - visibleWorldW * 0.5;
  const maxCamX = Math.max(0, ARENA_WIDTH - visibleWorldW);
  const clampedCamX = Math.max(0, Math.min(maxCamX, desiredCamX));
  if (sim.time <= dt * 1.5) {
    sim.cameraX = clampedCamX;
  } else {
    sim.cameraX += (clampedCamX - sim.cameraX) * Math.min(1, dt * 7.5);
  }

  return sim.events;
}
