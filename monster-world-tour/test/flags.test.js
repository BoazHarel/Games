import assert from "node:assert/strict";
import test from "node:test";
import { USE_REAL_LOGOS, makerView } from "../src/flags.js";
import { loadJson, dataPaths } from "../src/validator.js";

test("USE_REAL_LOGOS defaults to real badges and null defers to that flag", () => {
  const maker = {
    name: "Ferrari",
    altName: "Roarari",
    realLogoId: "ferrari",
    altLogoId: "ferrari-alt",
  };
  assert.equal(USE_REAL_LOGOS, true);
  assert.deepEqual(makerView(maker, null), { name: "Ferrari", logoId: "ferrari" });
  assert.deepEqual(makerView(maker, undefined), { name: "Ferrari", logoId: "ferrari" });
  assert.deepEqual(makerView(maker, true), { name: "Ferrari", logoId: "ferrari" });
  assert.deepEqual(makerView(maker, false), { name: "Roarari", logoId: "ferrari-alt" });
});

test("every checked-in maker flips name and logo key", () => {
  const world = loadJson(dataPaths().world);
  assert.ok(world.makers.length >= 35);
  for (const maker of world.makers) {
    const real = makerView(maker, true);
    const alt = makerView(maker, false);
    assert.equal(real.name, maker.name);
    assert.equal(real.logoId, maker.realLogoId);
    assert.equal(alt.name, maker.altName);
    assert.equal(alt.logoId, maker.altLogoId);
    assert.notEqual(real.name, alt.name);
    assert.notEqual(real.logoId, alt.logoId);
    assert.deepEqual(makerView(maker, null), real);
  }
});
