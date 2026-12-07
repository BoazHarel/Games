/**
 * DOM-free stadium sim and world-graph counters.
 *
 * Y is up. Heading 0 faces world -Z, which is Three.js local forward.
 * Positive heading turns counter-clockwise seen from above (+Z toward -X
 * for a nose that starts on -Z). forwardFromHeading() is the only place
 * that builds that vector. Chunk 5 recordVisit / awardStamp wrap countBehind.
 */

export const SCORE = Object.freeze({
  crush: 100,
  logoBonus: 250,
  gate: 500,
  comboWindowSec: 2.5,
  cupSeconds: 90,
});

const GRAVITY = 20;
const ACCEL = 12;
const DRAG = 3;
const MAX_SPEED = 18;
const MAX_REVERSE = 6;
const TURN_RATE = 1.6;
const JUMP_V = 7.5;
const TRUCK_R = 1.1;
const ARENA = 28;
const NITRO_MULT = 1.8;
const NITRO_TIME = 3;
const SUBSTEP = 1 / 60;

const TARGET_LAYOUT = Object.freeze([
  { id: "car-a", x: 0, z: -12, r: 0.9, kind: "car" },
  { id: "car-b", x: -14, z: 2, r: 0.9, kind: "car" },
  { id: "car-c", x: 18, z: 8, r: 0.9, kind: "car" },
  { id: "logo-a", x: -10, z: -18, r: 0.9, kind: "logo" },
]);

/** @returns {{ x: number, y: number, z: number }} */
export function forwardFromHeading(heading) {
  return {
    x: -Math.sin(heading),
    y: 0,
    z: -Math.cos(heading),
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** Stadium floor, including two ramps. Y is up. */
export function groundY(x, z) {
  let height = 0;
  if (x >= 6 && x <= 16 && z >= -5 && z <= 5) {
    const ramp = x <= 12 ? ((x - 6) / 6) * 3.5 : ((16 - x) / 4) * 3.5;
    height = Math.max(height, ramp);
  }
  if (z >= 8 && z <= 18 && x >= -4 && x <= 4) {
    const ramp = z <= 14 ? ((z - 8) / 6) * 3 : ((18 - z) / 4) * 3;
    height = Math.max(height, ramp);
  }
  return height;
}

function countryById(world, id) {
  const country = world.countries.find((entry) => entry.id === id);
  if (!country) throw new Error(`unknown country ${id}`);
  return country;
}

function makerById(world, id) {
  const maker = world.makers.find((entry) => entry.id === id);
  if (!maker) throw new Error(`unknown maker ${id}`);
  return maker;
}

export function stampIdsFor(country) {
  const ids = [`${country.id}:flag`, `${country.id}:capital`];
  if (Array.isArray(country.borders) && country.borders.length > 0) ids.push(`${country.id}:neighbor`);
  if (Array.isArray(country.makerIds) && country.makerIds.length > 0) ids.push(`${country.id}:logo`);
  return ids;
}

function asSet(value) {
  if (!value) return new Set();
  return value instanceof Set ? value : new Set(value);
}

function sorted(values) {
  return [...values].sort();
}

/**
 * One-hop things still unseen behind a country or maker tap.
 * Totals are the array lengths. Cycles and revisits add nothing once `seen` contains them.
 * @returns {{ countries: string[], makers: string[], stamps: string[] }}
 */
export function countBehind(world, seen, tap) {
  const seenCountries = asSet(seen?.countries);
  const seenMakers = asSet(seen?.makers);
  const seenStamps = asSet(seen?.stamps);
  const countries = new Set();
  const makers = new Set();
  const stamps = new Set();

  if (tap?.kind === "country") {
    const country = countryById(world, tap.id);
    for (const id of country.borders) {
      if (!seenCountries.has(id)) countries.add(id);
    }
    for (const id of country.rivalCountryIds || []) {
      if (!seenCountries.has(id)) countries.add(id);
    }
    for (const id of country.makerIds) {
      if (!seenMakers.has(id)) makers.add(id);
    }
    for (const id of stampIdsFor(country)) {
      if (!seenStamps.has(id)) stamps.add(id);
    }
  } else if (tap?.kind === "maker") {
    const maker = makerById(world, tap.id);
    if (!seenCountries.has(maker.countryId)) countries.add(maker.countryId);
    for (const id of maker.rivalIds || []) {
      if (!seenMakers.has(id)) makers.add(id);
    }
    const logoStamp = `${maker.countryId}:logo`;
    if (!seenStamps.has(logoStamp)) stamps.add(logoStamp);
  } else {
    throw new Error("tap.kind must be country or maker");
  }

  return { countries: sorted(countries), makers: sorted(makers), stamps: sorted(stamps) };
}

/** Deduped union for a screen that shows several taps at once. */
export function unionIds(...groups) {
  const countries = new Set();
  const makers = new Set();
  const stamps = new Set();
  for (const group of groups) {
    for (const id of group?.countries || []) countries.add(id);
    for (const id of group?.makers || []) makers.add(id);
    for (const id of group?.stamps || []) stamps.add(id);
  }
  return { countries: sorted(countries), makers: sorted(makers), stamps: sorted(stamps) };
}

function buildGates(country) {
  const gates = [
    { id: `${country.id}:flag`, kind: "flag", accept: [country.id], status: "open" },
    { id: `${country.id}:capital`, kind: "capital", accept: [country.capital], status: "open" },
  ];
  if (country.borders.length > 0) {
    gates.push({ id: `${country.id}:neighbor`, kind: "neighbor", accept: country.borders.slice(), status: "open" });
  }
  if (country.makerIds.length > 0) {
    gates.push({ id: `${country.id}:logo`, kind: "logo", accept: country.makerIds.slice(), status: "open" });
  }
  return gates;
}

function freshTargets() {
  return TARGET_LAYOUT.map((target) => ({ ...target, crushed: false }));
}

/**
 * @param {{ countries: object[], makers: object[] }} world
 * @param {{ mode: "free" | "logo" | "cup", countryId: string, seed: number }} options
 */
export function createRun(world, { mode, countryId, seed }) {
  if (mode !== "free" && mode !== "logo" && mode !== "cup") throw new Error(`unknown mode ${mode}`);
  const country = countryById(world, countryId);
  return {
    mode,
    countryId,
    seed: seed >>> 0,
    time: 0,
    over: false,
    locked: false,
    pose: { x: 0, y: 0, z: 0, heading: 0 },
    speed: 0,
    vy: 0,
    grounded: true,
    horn: false,
    points: 0,
    crushes: 0,
    combo: 0,
    comboBest: 0,
    lastCrushTime: -1e9,
    nitro: 0,
    nitroTime: 0,
    stamps: [],
    targets: freshTargets(),
    gates: buildGates(country),
  };
}

function integrate(run, h, drive, gas, jump) {
  const pose = run.pose;
  const accel = ACCEL * (run.nitroTime > 0 ? NITRO_MULT : 1);
  if (gas === 0) {
    const drag = Math.min(Math.abs(run.speed), DRAG * h);
    run.speed -= Math.sign(run.speed) * drag;
  } else {
    run.speed += gas * accel * h;
  }
  run.speed = clamp(run.speed, -MAX_REVERSE, MAX_SPEED);
  const turnScale = Math.min(1, Math.abs(run.speed) / 3);
  pose.heading += drive * TURN_RATE * turnScale * h;
  const forward = forwardFromHeading(pose.heading);
  pose.x = clamp(pose.x + forward.x * run.speed * h, -ARENA, ARENA);
  pose.z = clamp(pose.z + forward.z * run.speed * h, -ARENA, ARENA);

  if (jump && run.grounded) {
    run.vy = JUMP_V;
    pose.y += 0.02;
    run.grounded = false;
  }
  run.vy -= GRAVITY * h;
  pose.y += run.vy * h;
  const floor = groundY(pose.x, pose.z);
  if (pose.y <= floor) {
    pose.y = floor;
    if (run.vy < 0) run.vy = 0;
    run.grounded = true;
  } else {
    run.grounded = false;
  }
  if (run.nitroTime > 0) run.nitroTime = Math.max(0, run.nitroTime - h);

  for (const target of run.targets) {
    if (target.crushed) continue;
    const dx = pose.x - target.x;
    const dz = pose.z - target.z;
    const reach = TRUCK_R + target.r;
    if (dx * dx + dz * dz <= reach * reach) crushTarget(run, target.id);
  }
}

/**
 * Advance the sim. `drive` and `gas` are in [-1, 1]. Free and logo never set `over`.
 * Cup sets `over` once time reaches 90 seconds. Further steps then do nothing.
 */
export function step(run, dtSec, input = {}) {
  if (run.over) return run;
  const dt = Math.max(0, Number(dtSec) || 0);
  const drive = clamp(input.drive ?? 0, -1, 1);
  const gas = clamp(input.gas ?? 0, -1, 1);
  const horn = Boolean(input.horn);
  let jumpLeft = Boolean(input.jump);
  run.horn = horn;
  let left = dt;
  while (left > 1e-9) {
    const h = Math.min(left, SUBSTEP);
    left -= h;
    const doJump = jumpLeft;
    jumpLeft = false;
    integrate(run, h, drive, gas, doJump);
  }
  run.time += dt;
  if (run.mode === "cup" && run.time >= SCORE.cupSeconds) run.over = true;
  return run;
}

export function score(run) {
  return {
    points: run.points,
    crushes: run.crushes,
    combo: run.combo,
    comboBest: run.comboBest,
    nitro: run.nitro,
    stamps: run.stamps.length,
    time: run.time,
    over: run.over,
  };
}

/** Idempotent crush. A second call does not add points. No-ops after the cup is over. */
export function crushTarget(run, targetId) {
  if (run.over) return { scored: false, points: 0, combo: run.combo, passportBump: false };
  const target = run.targets.find((entry) => entry.id === targetId);
  if (!target || target.crushed) return { scored: false, points: 0, combo: run.combo, passportBump: false };
  const gap = run.time - run.lastCrushTime;
  run.combo = run.lastCrushTime >= 0 && gap <= SCORE.comboWindowSec ? run.combo + 1 : 1;
  run.comboBest = Math.max(run.comboBest, run.combo);
  let points = SCORE.crush * run.combo;
  if (target.kind === "logo") points += SCORE.logoBonus;
  target.crushed = true;
  run.points += points;
  run.crushes += 1;
  run.lastCrushTime = run.time;
  return { scored: true, points, combo: run.combo, passportBump: false };
}

/**
 * Geo gate. passportBump is true only when a correct answer newly awards the stamp.
 * Wrong, retry, and skip do not bump and do not lock the run.
 */
export function resolveGate(run, { gateId, choiceId, action }) {
  const idle = { passportBump: false, locked: false, stamp: null, status: "closed" };
  if (run.over) return { ...idle, status: "over" };
  const gate = run.gates.find((entry) => entry.id === gateId);
  if (!gate) return { ...idle, status: "unknown" };
  run.locked = false;
  if (action === "skip") {
    if (gate.status !== "correct") gate.status = "skipped";
    return { passportBump: false, locked: false, stamp: null, status: "skipped" };
  }
  if (action === "retry") {
    if (gate.status !== "correct") gate.status = "open";
    return { passportBump: false, locked: false, stamp: null, status: gate.status };
  }
  if (action !== "answer") return { ...idle, status: "unknown" };
  const correct = gate.accept.includes(choiceId);
  if (!correct) {
    gate.status = "open";
    return { passportBump: false, locked: false, stamp: null, status: "wrong" };
  }
  if (gate.status === "correct") {
    return { passportBump: false, locked: false, stamp: gate.id, status: "correct" };
  }
  gate.status = "correct";
  if (!run.stamps.includes(gate.id)) run.stamps.push(gate.id);
  run.points += SCORE.gate;
  run.nitro += 1;
  run.nitroTime = NITRO_TIME;
  return { passportBump: true, locked: false, stamp: gate.id, status: "correct" };
}
