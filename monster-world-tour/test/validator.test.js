import assert from "node:assert/strict";
import test from "node:test";
import { validateWorld, loadJson, dataPaths } from "../src/validator.js";

const paths = dataPaths();
const world = loadJson(paths.world);
const truth = loadJson(paths.truth);

function clone() {
  return {
    world: structuredClone(world),
    truth: structuredClone(truth),
  };
}

function codes(result) {
  return result.errors.map((error) => error.code);
}

test("checked-in world matches the cited truth table", () => {
  const result = validateWorld(world, truth);
  assert.deepEqual(result.errors, [], result.errors.map((error) => `${error.code}: ${error.message}`).join("\n"));
  assert.equal(result.ok, true);
  assert.ok(result.counts.countries >= 40);
  assert.ok(result.counts.makers >= 35);
  assert.equal(result.counts.continents, 6);
  console.log(`MWT countries=${result.counts.countries} makers=${result.counts.makers} continents=${result.counts.continents}`);
});

test("validator fails when there are fewer than 40 countries", () => {
  const data = clone();
  data.world.countries = data.world.countries.slice(0, 8);
  const result = validateWorld(data.world, data.truth);
  assert.equal(result.ok, false);
  assert.ok(codes(result).includes("count-countries"));
});

test("validator fails when there are fewer than 35 makers", () => {
  const data = clone();
  data.world.makers = data.world.makers.slice(0, 4);
  const result = validateWorld(data.world, data.truth);
  assert.equal(result.ok, false);
  assert.ok(codes(result).includes("count-makers"));
});

test("validator fails when a continent has no country", () => {
  const data = clone();
  data.world.countries = data.world.countries.filter((country) => country.continent !== "Oceania");
  delete data.truth.countries.AU;
  data.world.makers = data.world.makers.filter((maker) => maker.countryId !== "AU");
  delete data.truth.makers.holden;
  const result = validateWorld(data.world, data.truth);
  assert.equal(result.ok, false);
  assert.ok(codes(result).includes("count-continents"));
});

test("validator fails on a dead end with no neighbour and no maker", () => {
  const data = clone();
  const australia = data.world.countries.find((country) => country.id === "AU");
  australia.makerIds = [];
  data.world.makers = data.world.makers.filter((maker) => maker.countryId !== "AU");
  delete data.truth.makers.holden;
  const result = validateWorld(data.world, data.truth);
  assert.equal(result.ok, false);
  assert.deepEqual(codes(result), ["dead-end"]);
  assert.match(result.errors[0].message, /AU/);
});

test("validator fails when a source url or ISO date is missing", () => {
  const missingUrl = clone();
  missingUrl.world.countries.find((country) => country.id === "IT").source = { accessed: "2026-12-07" };
  const urlResult = validateWorld(missingUrl.world, missingUrl.truth);
  assert.equal(urlResult.ok, false);
  assert.ok(codes(urlResult).includes("uncited"));

  const badDate = clone();
  badDate.truth.countries.FR.source.accessed = "December 7, 2026";
  const dateResult = validateWorld(badDate.world, badDate.truth);
  assert.equal(dateResult.ok, false);
  assert.ok(codes(dateResult).includes("uncited"));
});

test("validator fails when a capital disagrees with the truth table", () => {
  const data = clone();
  data.world.countries.find((country) => country.id === "IT").capital = "Milan";
  const result = validateWorld(data.world, data.truth);
  assert.equal(result.ok, false);
  assert.ok(codes(result).includes("capital-mismatch"));
});

test("validator fails when borders disagree with the truth table", () => {
  const data = clone();
  const italy = data.world.countries.find((country) => country.id === "IT");
  const france = data.world.countries.find((country) => country.id === "FR");
  italy.borders = italy.borders.filter((id) => id !== "FR");
  france.borders = france.borders.filter((id) => id !== "IT");
  const result = validateWorld(data.world, data.truth);
  assert.equal(result.ok, false);
  assert.ok(codes(result).includes("border-mismatch"));
});

test("validator fails on a one-way border", () => {
  const data = clone();
  const italy = data.world.countries.find((country) => country.id === "IT");
  italy.borders = italy.borders.filter((id) => id !== "FR");
  data.truth.countries.IT.borders = italy.borders.slice();
  const result = validateWorld(data.world, data.truth);
  assert.equal(result.ok, false);
  assert.ok(codes(result).includes("asymmetric-border"));
});

test("validator fails when a maker homeland disagrees with the truth table", () => {
  const data = clone();
  const ferrari = data.world.makers.find((maker) => maker.id === "ferrari");
  ferrari.countryId = "FR";
  const italy = data.world.countries.find((country) => country.id === "IT");
  const france = data.world.countries.find((country) => country.id === "FR");
  italy.makerIds = italy.makerIds.filter((id) => id !== "ferrari");
  france.makerIds = [...france.makerIds, "ferrari"].sort();
  const result = validateWorld(data.world, data.truth);
  assert.equal(result.ok, false);
  assert.ok(codes(result).includes("homeland-mismatch"));
});

test("ford fact cites Detroit as the founding city", () => {
  const ford = world.makers.find((maker) => maker.id === "ford");
  assert.equal(ford.fact, "Ford is an American car maker founded by Henry Ford in Detroit, Michigan.");
  assert.equal(ford.source.url, "https://en.wikipedia.org/wiki/Ford_Motor_Company");
  assert.equal(truth.makers.ford.source.url, ford.source.url);
  assert.equal(truth.makers.ford.countryId, "US");
});

test("citroen and skoda source urls are percent-encoded", () => {
  const citroen = world.makers.find((maker) => maker.id === "citroen");
  const skoda = world.makers.find((maker) => maker.id === "skoda");
  assert.equal(citroen.source.url, "https://en.wikipedia.org/wiki/Citro%C3%ABn");
  assert.equal(skoda.source.url, "https://en.wikipedia.org/wiki/%C5%A0koda_Auto");
  assert.equal(truth.makers.citroen.source.url, citroen.source.url);
  assert.equal(truth.makers.skoda.source.url, skoda.source.url);
});

test("validator fails when makerIds do not point back at the maker", () => {
  const data = clone();
  const italy = data.world.countries.find((country) => country.id === "IT");
  italy.makerIds = italy.makerIds.filter((id) => id !== "ferrari");
  const result = validateWorld(data.world, data.truth);
  assert.equal(result.ok, false);
  assert.ok(codes(result).includes("maker-link"));
});
