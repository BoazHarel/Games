import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { loadJson, dataPaths } from "../src/validator.js";
import {
  SCORE,
  countBehind,
  createRun,
  crushTarget,
  resolveGate,
  score,
  step,
  unionIds,
} from "../src/sim.js";

const world = loadJson(dataPaths().world);
const simSource = readFileSync(new URL("../src/sim.js", import.meta.url), "utf8");

function hold(run, seconds, input) {
  const ticks = Math.round(seconds * 60);
  for (let i = 0; i < ticks; i += 1) step(run, 1 / 60, input);
  return run;
}

test("sim source stays DOM-free", () => {
  assert.equal(/\b(document|window|localStorage|sessionStorage|HTMLElement)\b/.test(simSource), false);
});

test("heading 0 with gas moves toward -Z and a jump lifts Y", () => {
  const run = createRun(world, { mode: "free", countryId: "IT", seed: 1 });
  hold(run, 0.8, { drive: 0, gas: 1, jump: false, horn: false });
  assert.ok(run.pose.z < -2, `z=${run.pose.z}`);
  assert.ok(Math.abs(run.pose.x) < 0.3, `x=${run.pose.x}`);
  assert.ok(run.pose.y < 0.05, `y=${run.pose.y}`);

  const jumper = createRun(world, { mode: "free", countryId: "IT", seed: 1 });
  step(jumper, 0.2, { drive: 0, gas: 0, jump: true, horn: false });
  assert.ok(jumper.pose.y > 0.5, `y=${jumper.pose.y}`);
  assert.ok(Math.abs(jumper.pose.x) < 0.05);
  assert.ok(Math.abs(jumper.pose.z) < 0.05);
  hold(jumper, 2, { drive: 0, gas: 0, jump: false, horn: false });
  assert.ok(jumper.pose.y < 0.05, `landed y=${jumper.pose.y}`);
  assert.equal(jumper.grounded, true);
});

test("positive steer turns counter-clockwise and driving +X climbs the ramp", () => {
  const run = createRun(world, { mode: "free", countryId: "IT", seed: 2 });
  hold(run, 0.6, { drive: 0, gas: 1, jump: false, horn: false });
  hold(run, 0.8, { drive: 1, gas: 1, jump: false, horn: false });
  assert.ok(run.pose.heading > 0.4, `heading=${run.pose.heading}`);
  assert.ok(run.pose.x < -0.4, `x=${run.pose.x}`);

  const climber = createRun(world, { mode: "free", countryId: "IT", seed: 2 });
  climber.pose.heading = -Math.PI / 2;
  hold(climber, 1.2, { drive: 0, gas: 1, jump: false, horn: false });
  assert.ok(climber.pose.x > 8, `x=${climber.pose.x}`);
  assert.ok(climber.pose.y > 1, `y=${climber.pose.y}`);
});

test("driving into a target scores once and a logo crush adds the bonus", () => {
  const run = createRun(world, { mode: "free", countryId: "IT", seed: 3 });
  hold(run, 2.5, { drive: 0, gas: 1, jump: false, horn: false });
  const car = run.targets.find((target) => target.id === "car-a");
  assert.equal(car.crushed, true);
  const after = score(run).points;
  assert.ok(after >= SCORE.crush);
  hold(run, 0.5, { drive: 0, gas: 1, jump: false, horn: false });
  assert.equal(score(run).points, after);

  const fresh = createRun(world, { mode: "logo", countryId: "IT", seed: 3 });
  const first = crushTarget(fresh, "logo-a");
  assert.equal(first.passportBump, false);
  assert.equal(first.points, SCORE.crush + SCORE.logoBonus);
  const second = crushTarget(fresh, "logo-a");
  assert.equal(second.scored, false);
  assert.equal(score(fresh).points, SCORE.crush + SCORE.logoBonus);
  assert.equal(score(fresh).crushes, 1);
});

test("crushes inside the combo window multiply and then reset", () => {
  const run = createRun(world, { mode: "free", countryId: "IT", seed: 4 });
  crushTarget(run, "car-a");
  crushTarget(run, "car-b");
  assert.equal(score(run).points, SCORE.crush + SCORE.crush * 2);
  assert.equal(score(run).comboBest, 2);
  step(run, SCORE.comboWindowSec + 0.1, { gas: 0 });
  crushTarget(run, "car-c");
  assert.equal(run.combo, 1);
  assert.equal(score(run).points, SCORE.crush + SCORE.crush * 2 + SCORE.crush);
});

test("cup ends at 90 seconds and free and logo never end", () => {
  const cup = createRun(world, { mode: "cup", countryId: "IT", seed: 5 });
  step(cup, 89, { gas: 0 });
  assert.equal(cup.over, false);
  const pose = { ...cup.pose };
  step(cup, 1, { gas: 1, drive: 1 });
  assert.equal(cup.over, true);
  assert.ok(cup.time >= 90);
  const frozen = { ...cup.pose };
  step(cup, 5, { gas: 1, drive: 1 });
  assert.deepEqual(cup.pose, frozen);
  assert.notDeepEqual(pose, frozen);

  for (const mode of ["free", "logo"]) {
    const run = createRun(world, { mode, countryId: "JP", seed: 5 });
    step(run, 120, { gas: 0 });
    assert.equal(run.over, false);
    assert.ok(run.time >= 120);
  }
});

test("a correct gate bumps the passport once; wrong, retry, and skip do not", () => {
  const run = createRun(world, { mode: "cup", countryId: "IT", seed: 6 });
  const italy = world.countries.find((country) => country.id === "IT");
  const wrong = resolveGate(run, { gateId: "IT:capital", choiceId: "Milan", action: "answer" });
  assert.equal(wrong.passportBump, false);
  assert.equal(wrong.status, "wrong");
  assert.equal(run.locked, false);
  assert.deepEqual(run.stamps, []);

  const retry = resolveGate(run, { gateId: "IT:capital", choiceId: "Rome", action: "retry" });
  assert.equal(retry.passportBump, false);
  assert.equal(run.locked, false);
  assert.deepEqual(run.stamps, []);

  const skip = resolveGate(run, { gateId: "IT:flag", choiceId: "IT", action: "skip" });
  assert.equal(skip.passportBump, false);
  assert.equal(skip.status, "skipped");
  assert.equal(run.locked, false);
  assert.deepEqual(run.stamps, []);

  const right = resolveGate(run, { gateId: "IT:capital", choiceId: "Rome", action: "answer" });
  assert.equal(right.passportBump, true);
  assert.equal(right.stamp, "IT:capital");
  assert.deepEqual(run.stamps, ["IT:capital"]);
  assert.equal(score(run).points, SCORE.gate);
  assert.equal(run.nitro, 1);

  const again = resolveGate(run, { gateId: "IT:capital", choiceId: "Rome", action: "answer" });
  assert.equal(again.passportBump, false);
  assert.equal(score(run).points, SCORE.gate);
  assert.deepEqual(run.stamps, ["IT:capital"]);

  const neighbor = resolveGate(run, { gateId: "IT:neighbor", choiceId: italy.borders[0], action: "answer" });
  assert.equal(neighbor.passportBump, true);
  const missed = createRun(world, { mode: "cup", countryId: "IT", seed: 6 });
  step(missed, 90, { gas: 0 });
  const late = resolveGate(missed, { gateId: "IT:capital", choiceId: "Rome", action: "answer" });
  assert.equal(late.passportBump, false);
  assert.deepEqual(missed.stamps, []);
  assert.equal(crushTarget(missed, "car-a").scored, false);
});

test("Australia has no neighbour stamp and Japan is not a dead end for counters", () => {
  const empty = { countries: [], makers: [], stamps: [] };
  const australia = countBehind(world, empty, { kind: "country", id: "AU" });
  assert.deepEqual(australia.countries, []);
  assert.ok(australia.makers.includes("holden"));
  assert.deepEqual(australia.stamps, ["AU:capital", "AU:flag", "AU:logo"]);
  const japan = countBehind(world, empty, { kind: "country", id: "JP" });
  assert.ok(japan.makers.includes("toyota"));
  assert.ok(japan.stamps.includes("JP:logo"));
  assert.equal(japan.stamps.includes("JP:neighbor"), false);
});

test("behind-this-tap counts ignore cycles and shared neighbours", () => {
  const empty = { countries: [], makers: [], stamps: [] };
  const italy = countBehind(world, empty, { kind: "country", id: "IT" });
  const france = countBehind(world, empty, { kind: "country", id: "FR" });
  assert.ok(italy.countries.includes("FR"));
  assert.ok(italy.countries.includes("CH"));
  assert.ok(france.countries.includes("CH"));
  assert.equal(italy.countries.includes("IT"), false);
  const mixed = unionIds(italy, france);
  assert.equal(mixed.countries.filter((id) => id === "CH").length, 1);
  assert.ok(mixed.countries.length < italy.countries.length + france.countries.length);

  const again = countBehind(world, empty, { kind: "country", id: "IT" });
  assert.deepEqual(again, italy);

  function lap(ids, seen) {
    let added = 0;
    for (const id of ids) {
      const behind = countBehind(world, seen, { kind: "country", id });
      added += behind.countries.length + behind.makers.length + behind.stamps.length;
      seen = unionIds(seen, {
        countries: [id, ...behind.countries],
        makers: behind.makers,
        stamps: behind.stamps,
      });
    }
    return { seen, added };
  }

  const route = ["IT", "FR", "CH", "IT", "FR", "CH"];
  const first = lap(route, empty);
  const second = lap(route, first.seen);
  assert.ok(first.added > 0);
  assert.equal(second.added, 0);

  const seenItaly = unionIds(empty, { countries: ["IT"], makers: [], stamps: [] });
  const ferrari = countBehind(world, seenItaly, { kind: "maker", id: "ferrari" });
  assert.deepEqual(ferrari.countries, []);
  assert.ok(ferrari.stamps.includes("IT:logo"));
  const freshFerrari = countBehind(world, empty, { kind: "maker", id: "ferrari" });
  assert.deepEqual(freshFerrari.countries, ["IT"]);
});

test("horn does not change the score and nitro makes the truck faster", () => {
  const quiet = createRun(world, { mode: "free", countryId: "DE", seed: 7 });
  const loud = createRun(world, { mode: "free", countryId: "DE", seed: 7 });
  hold(quiet, 0.4, { gas: 1, horn: false });
  hold(loud, 0.4, { gas: 1, horn: true });
  assert.equal(loud.horn, true);
  assert.equal(score(loud).points, score(quiet).points);
  assert.ok(Math.abs(loud.pose.z - quiet.pose.z) < 0.05);

  const plain = createRun(world, { mode: "cup", countryId: "IT", seed: 8 });
  const boosted = createRun(world, { mode: "cup", countryId: "IT", seed: 8 });
  resolveGate(boosted, { gateId: "IT:capital", choiceId: "Rome", action: "answer" });
  hold(plain, 0.5, { gas: 1 });
  hold(boosted, 0.5, { gas: 1 });
  assert.ok(boosted.pose.z < plain.pose.z, `boosted ${boosted.pose.z} plain ${plain.pose.z}`);
});

test("the same seed keeps the arena layout stable", () => {
  const a = createRun(world, { mode: "free", countryId: "MX", seed: 99 });
  const b = createRun(world, { mode: "free", countryId: "MX", seed: 99 });
  const c = createRun(world, { mode: "free", countryId: "MX", seed: 3 });
  assert.equal(a.seed, 99);
  assert.equal(c.seed, 3);
  assert.deepEqual(a.targets.map(({ id, x, z }) => ({ id, x, z })), b.targets.map(({ id, x, z }) => ({ id, x, z })));
  assert.deepEqual(a.targets.map(({ id, x, z }) => ({ id, x, z })), c.targets.map(({ id, x, z }) => ({ id, x, z })));
});
