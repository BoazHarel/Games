import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { createRun, step } from "../src/sim.js";
import {
  MIGRATIONS,
  SAVE_KEY,
  SAVE_VERSION,
  createMemoryStorage,
  createSaveStore,
  defaultSave,
  loadSave,
  saveKeyFor,
} from "../src/storage.js";
import { dataPaths, loadJson } from "../src/validator.js";

const world = loadJson(dataPaths().world);
const storageSource = readFileSync(new URL("../src/storage.js", import.meta.url), "utf8");

function openStore(extra = {}) {
  const storage = extra.storage ?? createMemoryStorage();
  const store = createSaveStore({ world, ...extra, storage });
  return { storage, store };
}

test("storage stays on the versioned localStorage key and out of the service worker", () => {
  assert.equal(storageSource.includes("sessionStorage"), false);
  assert.equal(storageSource.includes("indexedDB"), false);
  assert.equal(storageSource.includes("document."), false);
  assert.equal(storageSource.includes("localStorage"), true);
  assert.equal(storageSource.includes("mwt_save_v"), true);
  assert.equal(SAVE_VERSION, 1);
  assert.equal(SAVE_KEY, "mwt_save_v1");
  assert.equal(existsSync(new URL("../sw.js", import.meta.url)), false);
});

test("named save functions import in Node", () => {
  const save = loadSave();
  assert.equal(save.version, 1);
  assert.deepEqual(save.passportStamps, []);
  assert.equal(save.settings.useRealLogos, null);
});

test("save and load round-trip every progress field", () => {
  const { storage, store } = openStore();
  store.recordVisit("country", "IT");
  store.recordVisit("maker", "ferrari");
  store.awardStamp("IT:flag");
  store.unlock("country", "IT");
  store.awardTrophy("geo:IT");
  store.setTruckConfig({
    chassis: "spring",
    tires: "knobby",
    paint: "rosso",
    badgeMakerId: "ferrari",
    unlock: { chassis: ["spring"], tires: ["knobby"], paint: ["rosso"] },
  });
  store.updateSettings({ muted: true });
  store.updateSettings({ useRealLogos: false });
  store.recordCupShow({ countryId: "IT", points: 1500, cleared: true });
  store.recordCupShow({ countryId: "IT", points: 400, cleared: true });
  store.saveState({ trophies: ["geo:IT", "geo:IT"], unlockedContinents: ["Europe", "Europe"] });

  const saved = store.loadSave();
  assert.deepEqual(saved.visitedCountries, ["IT"]);
  assert.deepEqual(saved.visitedMakers, ["ferrari"]);
  assert.deepEqual(saved.passportStamps, ["IT:flag"]);
  assert.deepEqual(saved.unlockedCountries, ["IT"]);
  assert.deepEqual(saved.unlockedContinents, ["Europe"]);
  assert.deepEqual(saved.trophies, ["geo:IT"]);
  assert.equal(saved.trucks.chassis, "spring");
  assert.equal(saved.trucks.tires, "knobby");
  assert.equal(saved.trucks.paint, "rosso");
  assert.equal(saved.trucks.badgeMakerId, "ferrari");
  assert.ok(saved.trucks.unlocked.chassis.includes("stock"));
  assert.ok(saved.trucks.unlocked.chassis.includes("spring"));
  assert.ok(saved.trucks.unlocked.badges.includes("ferrari"));
  assert.equal(saved.settings.muted, true);
  assert.equal(saved.settings.useRealLogos, false);
  assert.deepEqual(saved.worldCup.completedCountries, ["IT"]);
  assert.equal(saved.worldCup.bestPoints.IT, 1500);
  assert.equal(saved.worldCup.showsPlayed, 2);
  assert.equal(saved.version, 1);

  const revived = createSaveStore({ storage, world });
  assert.deepEqual(revived.loadSave(), saved);

  const other = createSaveStore({ storage: createMemoryStorage(), world });
  other.awardStamp("FR:flag");
  assert.deepEqual(revived.loadSave().passportStamps, ["IT:flag"]);
  assert.deepEqual(other.loadSave().passportStamps, ["FR:flag"]);
});

test("a new store over the same backing data keeps the save", () => {
  const backing = createMemoryStorage();
  const first = createSaveStore({ storage: backing, world });
  first.awardStamp("IT:capital");
  first.recordVisit("country", "IT");
  first.unlock("continent", "Europe");
  first.setTruckConfig({ chassis: "spring" });

  const second = createSaveStore({ storage: backing, world });
  const save = second.loadSave();
  assert.deepEqual(save.passportStamps, ["IT:capital"]);
  assert.deepEqual(save.visitedCountries, ["IT"]);
  assert.deepEqual(save.unlockedContinents, ["Europe"]);
  assert.equal(save.trucks.chassis, "spring");
  assert.equal(backing.getItem("mwt_save_v1")?.includes("IT:capital"), true);
});

test("migrates mwt_save_v0 to mwt_save_v1 and keeps stamps and unlocks", () => {
  const storage = createMemoryStorage();
  storage.setItem(saveKeyFor(0), JSON.stringify({
    version: 0,
    stamps: ["IT:flag", "IT:flag", "nope", "IT:capital"],
    unlocks: { continents: ["Europe", "Atlantis"], countries: ["IT", "ZZ", "IT"] },
    visits: { countries: ["IT", "FR"], makers: ["ferrari", "nope"] },
    truck: {
      chassis: "spring",
      tires: "knobby",
      paint: "rosso",
      badgeMakerId: "ferrari",
      unlockedParts: ["chassis:spring", "badge:ferrari"],
    },
    settings: { muted: true, useRealLogos: false },
    trophies: ["capital-rome", "bad trophy"],
    cup: { showsPlayed: 2, completedCountries: ["IT"], bestPoints: { IT: 1200, ZZ: 5 } },
    crushCount: 4,
  }));

  const first = createSaveStore({ storage, world });
  const save = first.loadSave();
  assert.equal(save.version, 1);
  assert.deepEqual(save.passportStamps, ["IT:flag", "IT:capital"]);
  assert.deepEqual(save.unlockedContinents, ["Europe"]);
  assert.deepEqual(save.unlockedCountries, ["IT"]);
  assert.deepEqual(save.visitedCountries, ["IT", "FR"]);
  assert.deepEqual(save.visitedMakers, ["ferrari"]);
  assert.equal(save.trucks.chassis, "spring");
  assert.ok(save.trucks.unlocked.chassis.includes("spring"));
  assert.ok(save.trucks.unlocked.badges.includes("ferrari"));
  assert.equal(save.settings.muted, true);
  assert.equal(save.settings.useRealLogos, false);
  assert.deepEqual(save.trophies, ["capital-rome"]);
  assert.equal(save.worldCup.showsPlayed, 2);
  assert.deepEqual(save.worldCup.completedCountries, ["IT"]);
  assert.equal(save.worldCup.bestPoints.IT, 1200);
  assert.equal(save.crushCount, 4);
  assert.deepEqual(save.crushEventIds, []);
  assert.equal(storage.getItem(SAVE_KEY)?.includes("IT:flag"), true);
  assert.equal(storage.getItem(saveKeyFor(0))?.includes("IT:flag"), true);

  const second = createSaveStore({ storage, world });
  assert.deepEqual(second.loadSave().passportStamps, ["IT:flag", "IT:capital"]);
  assert.deepEqual(second.loadSave().unlockedCountries, ["IT"]);
});

test("a version bump runs each older key step by step and writes the new key", () => {
  const storage = createMemoryStorage();
  storage.setItem(saveKeyFor(0), JSON.stringify({
    version: 0,
    stamps: ["FR:capital"],
    unlocks: { continents: ["Europe"], countries: ["FR"] },
    visits: { countries: ["FR"], makers: [] },
    trophies: ["keep-me"],
  }));
  const steps = [];
  const store = createSaveStore({
    storage,
    world,
    version: 2,
    migrations: {
      1: (doc) => {
        steps.push(1);
        return MIGRATIONS[1](doc);
      },
      2: (doc) => {
        steps.push(2);
        if (!Array.isArray(doc.passportStamps) || !doc.passportStamps.includes("FR:capital")) {
          throw new Error("step 2 ran before the v1 stamp field existed");
        }
        return { ...doc, trophies: [...(doc.trophies || []), "after-v2"] };
      },
    },
  });

  const save = store.loadSave();
  assert.deepEqual(steps, [1, 2]);
  assert.equal(save.version, 2);
  assert.deepEqual(save.passportStamps, ["FR:capital"]);
  assert.deepEqual(save.unlockedCountries, ["FR"]);
  assert.deepEqual(save.unlockedContinents, ["Europe"]);
  assert.ok(save.trophies.includes("keep-me"));
  assert.ok(save.trophies.includes("after-v2"));
  assert.equal(storage.getItem("mwt_save_v1"), null);
  assert.equal(storage.getItem("mwt_save_v2")?.includes("FR:capital"), true);

  const again = createSaveStore({
    storage,
    world,
    version: 2,
    migrations: {
      1: () => {
        throw new Error("v2 is already present");
      },
      2: () => {
        throw new Error("v2 is already present");
      },
    },
  });
  assert.deepEqual(again.loadSave().passportStamps, ["FR:capital"]);
  assert.ok(again.loadSave().trophies.includes("after-v2"));
});

test("a version bump reads the previous key and does not resurrect an older one", () => {
  const storage = createMemoryStorage();
  storage.setItem(saveKeyFor(0), JSON.stringify({
    stamps: ["IT:flag"],
    unlocks: { continents: ["Europe"], countries: ["IT"] },
  }));
  storage.setItem(SAVE_KEY, JSON.stringify({
    ...defaultSave(),
    passportStamps: ["JP:flag"],
    unlockedCountries: ["JP"],
    unlockedContinents: ["Asia"],
    visitedCountries: ["JP"],
  }));
  const steps = [];
  const store = createSaveStore({
    storage,
    world,
    version: 2,
    migrations: {
      1: () => {
        steps.push(1);
        throw new Error("v1 is the previous key");
      },
      2: (doc) => {
        steps.push(doc.passportStamps?.[0] ?? "missing");
        return doc;
      },
    },
  });
  const save = store.loadSave();
  assert.deepEqual(steps, ["JP:flag"]);
  assert.deepEqual(save.passportStamps, ["JP:flag"]);
  assert.deepEqual(save.unlockedCountries, ["JP"]);
  assert.deepEqual(save.unlockedContinents, ["Asia"]);
  assert.equal(save.version, 2);
});

test("the current key wins over an older key", () => {
  const storage = createMemoryStorage();
  storage.setItem(saveKeyFor(0), JSON.stringify({
    stamps: ["FR:flag"],
    unlocks: { continents: ["Europe"], countries: ["FR"] },
  }));
  storage.setItem(SAVE_KEY, JSON.stringify({
    ...defaultSave(),
    passportStamps: ["IT:flag"],
    unlockedCountries: ["IT"],
  }));
  const { store } = openStore({ storage });
  const save = store.loadSave();
  assert.deepEqual(save.passportStamps, ["IT:flag"]);
  assert.deepEqual(save.unlockedCountries, ["IT"]);
  assert.deepEqual(save.unlockedContinents, []);
});

test("corrupt saves fall back to clean defaults and do not throw", () => {
  for (const raw of ["{", "null", "[]", "\"hello\"", "   ", "{not json"]) {
    const storage = createMemoryStorage();
    storage.setItem(SAVE_KEY, raw);
    storage.setItem(saveKeyFor(0), JSON.stringify({ stamps: ["IT:flag"], unlocks: { countries: ["IT"] } }));
    const store = createSaveStore({ storage, world });
    const save = store.loadSave();
    assert.deepEqual(save, defaultSave(), raw);
    assert.doesNotThrow(() => store.awardStamp("IT:capital"));
    const repaired = JSON.parse(storage.getItem(SAVE_KEY));
    assert.equal(repaired.version, 1);
    assert.deepEqual(repaired.passportStamps, ["IT:capital"]);
  }

  const empty = createMemoryStorage();
  const missing = createSaveStore({ storage: empty, world });
  assert.deepEqual(missing.loadSave(), defaultSave());
  assert.equal(empty.getItem(SAVE_KEY), null);
  assert.deepEqual(missing.resetSave(), defaultSave());
  assert.equal(JSON.parse(empty.getItem(SAVE_KEY)).version, 1);
});

test("a partial save keeps valid stamps and unlocks and drops bad fields", () => {
  const italy = world.countries.find((country) => country.id === "IT");
  assert.ok(italy.makerIds.length > 0);
  const storage = createMemoryStorage();
  storage.setItem(SAVE_KEY, JSON.stringify({
    version: "nope",
    passportStamps: ["IT:logo", "nope", "IT:logo", 3, "AU:neighbor"],
    unlockedCountries: ["IT", "ZZ", "IT"],
    unlockedContinents: ["Europe", "Atlantis"],
    visitedCountries: ["FR", 4],
    settings: { muted: "loud", useRealLogos: "yes" },
    trucks: { chassis: "NOT PART", badgeMakerId: "nope" },
    trophies: ["ok-trophy", "bad trophy"],
    crushCount: "lots",
    crushEventIds: ["stadium:IT:0:1", "bad id", "stadium:IT:0:1", 4],
    worldCup: {
      showsPlayed: -1,
      completedCountries: ["IT", "ZZ"],
      bestPoints: { IT: 10, ZZ: 5, FR: "high" },
    },
    extra: "ignore me",
  }));
  const store = createSaveStore({ storage, world });
  const save = store.loadSave();
  assert.equal(save.version, 1);
  assert.deepEqual(save.passportStamps, ["IT:logo"]);
  assert.deepEqual(save.unlockedCountries, ["IT"]);
  assert.deepEqual(save.unlockedContinents, ["Europe"]);
  assert.deepEqual(save.visitedCountries, ["FR"]);
  assert.equal(save.settings.muted, false);
  assert.equal(save.settings.useRealLogos, null);
  assert.equal(save.trucks.chassis, "stock");
  assert.equal(save.trucks.badgeMakerId, null);
  assert.deepEqual(save.trophies, ["ok-trophy"]);
  assert.equal(save.crushCount, 1);
  assert.deepEqual(save.crushEventIds, ["stadium:IT:0:1"]);
  assert.equal(save.worldCup.showsPlayed, 0);
  assert.deepEqual(save.worldCup.completedCountries, ["IT"]);
  assert.deepEqual(save.worldCup.bestPoints, { IT: 10 });
  assert.equal(JSON.parse(storage.getItem(SAVE_KEY)).extra, undefined);
  assert.doesNotThrow(() => store.saveState(null));
  assert.doesNotThrow(() => store.recordVisit("planet", "IT"));
  assert.doesNotThrow(() => store.awardStamp(null));
  const trucks = store.setTruckConfig({ unlock: { chassis: "spring" } });
  assert.deepEqual(trucks.trucks.unlocked.chassis, ["stock"]);
});

test("a storage adapter that throws does not crash the session", () => {
  const boom = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
  };
  const store = createSaveStore({ storage: boom, world });
  assert.deepEqual(store.loadSave().passportStamps, []);
  const awarded = store.awardStamp("IT:flag");
  assert.deepEqual(awarded.passportStamps, ["IT:flag"]);
  assert.doesNotThrow(() => store.recordVisit("country", "IT"));
  assert.doesNotThrow(() => store.resetSave());
  const revived = createSaveStore({ storage: boom, world });
  assert.deepEqual(revived.loadSave().passportStamps, []);
});

test("a missed geo gate offers retry or skip with no lock and no passport bump", () => {
  const { storage, store } = openStore();
  const italy = world.countries.find((country) => country.id === "IT");
  const run = createRun(world, { mode: "cup", countryId: "IT", seed: 6 });

  const wrong = store.applyGate(run, { gateId: "IT:capital", choiceId: "Milan", action: "answer" });
  assert.equal(wrong.passportBump, false);
  assert.equal(wrong.status, "wrong");
  assert.equal(wrong.locked, false);
  assert.equal(run.locked, false);
  assert.deepEqual(wrong.offers, ["retry", "skip"]);
  assert.deepEqual(run.stamps, []);
  assert.deepEqual(store.loadSave().passportStamps, []);

  const retry = store.applyGate(run, { gateId: "IT:capital", choiceId: "Rome", action: "retry" });
  assert.equal(retry.passportBump, false);
  assert.equal(retry.locked, false);
  assert.equal(run.locked, false);
  assert.deepEqual(store.loadSave().passportStamps, []);

  const skip = store.applyGate(run, { gateId: "IT:flag", choiceId: "IT", action: "skip" });
  assert.equal(skip.status, "skipped");
  assert.equal(skip.passportBump, false);
  assert.equal(skip.locked, false);
  assert.equal(run.locked, false);
  assert.deepEqual(skip.offers, []);
  assert.deepEqual(run.stamps, []);
  assert.deepEqual(store.loadSave().passportStamps, []);

  const right = store.applyGate(run, { gateId: "IT:capital", choiceId: "Rome", action: "answer" });
  assert.equal(right.passportBump, true);
  assert.equal(right.locked, false);
  assert.equal(right.stamp, "IT:capital");
  assert.equal(run.locked, false);
  assert.deepEqual(run.stamps, ["IT:capital"]);
  assert.deepEqual(store.loadSave().passportStamps, ["IT:capital"]);

  const again = store.applyGate(run, { gateId: "IT:capital", choiceId: "Rome", action: "answer" });
  assert.equal(again.passportBump, false);
  assert.equal(run.locked, false);
  assert.deepEqual(store.loadSave().passportStamps, ["IT:capital"]);

  const skippedThenAnswered = store.applyGate(run, { gateId: "IT:flag", choiceId: "IT", action: "answer" });
  assert.equal(skippedThenAnswered.passportBump, true);
  assert.equal(run.locked, false);
  assert.deepEqual(store.loadSave().passportStamps, ["IT:capital", "IT:flag"]);

  const neighbor = store.applyGate(run, {
    gateId: "IT:neighbor",
    choiceId: italy.borders[0],
    action: "answer",
  });
  assert.equal(neighbor.passportBump, true);
  assert.equal(neighbor.locked, false);

  const finished = createRun(world, { mode: "cup", countryId: "IT", seed: 6 });
  step(finished, 90, { gas: 0 });
  const before = store.loadSave().passportStamps.length;
  const late = store.applyGate(finished, { gateId: "IT:capital", choiceId: "Rome", action: "answer" });
  assert.equal(late.passportBump, false);
  assert.equal(late.locked, false);
  assert.equal(finished.locked, false);
  assert.equal(store.loadSave().passportStamps.length, before);

  const nextSession = createSaveStore({ storage, world });
  assert.equal(nextSession.loadSave().passportStamps.includes("IT:capital"), true);
  assert.equal(nextSession.loadSave().passportStamps.length, before);
});

test("revisits and graph loops do not inflate passport, visit, or behind counts", () => {
  const { store } = openStore();
  store.recordVisit("country", "IT");
  store.recordVisit("country", "IT");
  store.recordVisit("maker", "ferrari");
  store.recordVisit("maker", "ferrari");
  store.awardStamp("IT:capital");
  store.awardStamp("IT:capital");
  store.awardStamp("AU:neighbor");

  const once = store.progressCounters({ kind: "country", id: "IT" });
  store.recordVisit("country", "IT");
  store.awardStamp("IT:capital");
  const twice = store.progressCounters({ kind: "country", id: "IT" });
  assert.equal(once.countries, 1);
  assert.equal(once.makers, 1);
  assert.equal(once.visits, 2);
  assert.equal(once.passport, 1);
  assert.equal(once.behind.stamps.includes("IT:capital"), false);
  assert.equal(once.behind.countries.includes("IT"), false);
  assert.deepEqual(once, twice);
  assert.equal(store.loadSave().passportStamps.includes("AU:neighbor"), false);

  const fresh = openStore().store;
  const italy = fresh.progressCounters({ kind: "country", id: "IT" }).behind;
  const france = fresh.progressCounters({ kind: "country", id: "FR" }).behind;
  const shared = italy.countries.filter((id) => france.countries.includes(id));
  assert.ok(shared.length > 0);
  const mixed = fresh.progressCounters([
    { kind: "country", id: "IT" },
    { kind: "country", id: "FR" },
  ]);
  for (const id of shared) {
    assert.equal(mixed.behind.countries.filter((item) => item === id).length, 1);
  }
  assert.ok(mixed.behind.countries.length < italy.countries.length + france.countries.length);

  function lap(ids) {
    let added = 0;
    for (const id of ids) {
      const behind = fresh.progressCounters({ kind: "country", id }).behind;
      added += behind.countries.length + behind.makers.length + behind.stamps.length;
      fresh.recordVisit("country", id);
      for (const countryId of behind.countries) fresh.recordVisit("country", countryId);
      for (const makerId of behind.makers) fresh.recordVisit("maker", makerId);
      for (const stampId of behind.stamps) fresh.awardStamp(stampId);
    }
    return added;
  }

  const route = ["IT", "FR", "CH", "IT", "FR", "CH"];
  const firstLap = lap(route);
  const snap = fresh.loadSave();
  const secondLap = lap(route);
  const after = fresh.loadSave();
  assert.ok(firstLap > 0);
  assert.equal(secondLap, 0);
  assert.equal(after.visitedCountries.length, snap.visitedCountries.length);
  assert.equal(after.visitedMakers.length, snap.visitedMakers.length);
  assert.equal(after.passportStamps.length, snap.passportStamps.length);
  assert.equal(after.visitedCountries.length, new Set(after.visitedCountries).size);
  assert.equal(after.passportStamps.length, new Set(after.passportStamps).size);
  assert.equal(fresh.progressCounters().passport, after.passportStamps.length);
  assert.equal(fresh.progressCounters().visits, after.visitedCountries.length + after.visitedMakers.length);
});

test("unlocks, trophies, and cup completion stay deduped", () => {
  const { store } = openStore();
  store.unlock("country", "IT");
  store.unlock("country", "IT");
  store.unlock("continent", "Europe");
  const save = store.loadSave();
  assert.deepEqual(save.unlockedCountries, ["IT"]);
  assert.deepEqual(save.unlockedContinents, ["Europe"]);
  store.awardTrophy("geo:IT");
  store.awardTrophy("geo:IT");
  assert.deepEqual(store.loadSave().trophies, ["geo:IT"]);
  assert.equal(store.progressCounters().countries, 0);
});

test("a cache wipe leaves the versioned save in place", () => {
  const storage = createMemoryStorage();
  const caches = new Map([["mwt-shell-v1", "shell"], ["mwt-countries-v1", "countries"]]);
  const store = createSaveStore({ storage, world });
  store.awardStamp("DE:flag");
  store.recordVisit("country", "DE");
  caches.clear();
  assert.equal(caches.size, 0);
  const revived = createSaveStore({ storage, world });
  assert.deepEqual(revived.loadSave().passportStamps, ["DE:flag"]);
  assert.deepEqual(revived.loadSave().visitedCountries, ["DE"]);
  assert.equal(storage.length, 1);
  assert.equal(storage.key(0), "mwt_save_v1");
});

function quotaError() {
  const error = new Error("The quota has been exceeded.");
  error.name = "QuotaExceededError";
  error.code = 22;
  return error;
}

function withLocalStorage(storage, run) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    enumerable: true,
    get() {
      return storage;
    },
  });
  try {
    return run();
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  }
}

test("full storage at boot still loads a readable save and retries writes", () => {
  const seeded = {
    version: 1,
    unlockedContinents: ["Europe"],
    unlockedCountries: ["IT"],
    visitedCountries: ["IT"],
    visitedMakers: [],
    passportStamps: ["IT:capital"],
    trophies: ["geo:IT"],
    worldCup: { showsPlayed: 3, completedCountries: ["IT"], bestPoints: { IT: 900 } },
    settings: { muted: false, useRealLogos: null },
    trucks: defaultSave().trucks,
  };
  const raw = JSON.stringify(seeded);
  const backing = new Map([[SAVE_KEY, raw]]);
  const setCalls = [];
  let acceptWrites = false;
  const localStorage = {
    getItem(key) {
      return backing.has(String(key)) ? backing.get(String(key)) : null;
    },
    setItem(key, value) {
      setCalls.push(String(key));
      if (!acceptWrites) throw quotaError();
      backing.set(String(key), String(value));
    },
    removeItem(key) {
      if (!acceptWrites) return;
      backing.delete(String(key));
    },
  };

  withLocalStorage(localStorage, () => {
    const store = createSaveStore({ world });
    const save = store.loadSave();
    assert.ok(setCalls.includes("mwt_save_probe"));
    assert.deepEqual(save.passportStamps, ["IT:capital"]);
    assert.deepEqual(save.visitedCountries, ["IT"]);
    assert.deepEqual(save.unlockedContinents, ["Europe"]);
    assert.deepEqual(save.unlockedCountries, ["IT"]);
    assert.deepEqual(save.trophies, ["geo:IT"]);
    assert.equal(save.worldCup.showsPlayed, 3);
    assert.equal(save.worldCup.bestPoints.IT, 900);
    assert.equal(backing.get(SAVE_KEY), raw);
    assert.equal(store.persistenceStatus().readable, true);
    assert.equal(store.persistenceStatus().persistent, false);
    assert.equal(store.persistenceStatus().lastSavePersisted, false);

    const played = store.awardStamp("FR:flag");
    assert.deepEqual(played.passportStamps, ["IT:capital", "FR:flag"]);
    assert.equal(backing.get(SAVE_KEY), raw);
    assert.equal(store.persistenceStatus().lastSavePersisted, false);
    assert.equal(store.persistenceStatus().writable, false);

    acceptWrites = true;
    const again = store.recordVisit("country", "FR");
    assert.ok(again.visitedCountries.includes("IT"));
    assert.ok(again.visitedCountries.includes("FR"));
    assert.ok(again.passportStamps.includes("IT:capital"));
    const written = JSON.parse(backing.get(SAVE_KEY));
    assert.ok(written.passportStamps.includes("IT:capital"));
    assert.ok(written.passportStamps.includes("FR:flag"));
    assert.ok(written.visitedCountries.includes("IT"));
    assert.ok(written.visitedCountries.includes("FR"));
    assert.ok(written.unlockedContinents.includes("Europe"));
    assert.deepEqual(written.trophies, ["geo:IT"]);
    assert.equal(written.worldCup.showsPlayed, 3);
    assert.notDeepEqual(written.passportStamps, []);
    assert.equal(store.persistenceStatus().lastSavePersisted, true);
    assert.equal(store.persistenceStatus().persistent, true);
    assert.equal(store.persistenceStatus().readable, true);

    const revived = createSaveStore({
      world,
      storage: {
        getItem: (key) => backing.get(String(key)) ?? null,
        setItem: (key, value) => backing.set(String(key), String(value)),
      },
    });
    const loaded = revived.loadSave();
    assert.deepEqual(loaded.passportStamps, ["IT:capital", "FR:flag"]);
    assert.deepEqual(loaded.visitedCountries, ["IT", "FR"]);
    assert.equal(loaded.worldCup.showsPlayed, 3);
  });
});

test("a full disk mid-session keeps the persisted save and the next write sticks", () => {
  const backing = createMemoryStorage();
  let fail = false;
  const storage = {
    getItem: (key) => backing.getItem(key),
    setItem: (key, value) => {
      if (fail) throw quotaError();
      backing.setItem(key, value);
    },
  };
  const store = createSaveStore({ storage, world });
  store.awardStamp("IT:capital");
  store.recordVisit("country", "IT");
  const persisted = backing.getItem(SAVE_KEY);
  assert.equal(store.persistenceStatus().lastSavePersisted, true);
  fail = true;
  const next = store.awardStamp("FR:flag");
  assert.ok(next.passportStamps.includes("FR:flag"));
  assert.ok(next.passportStamps.includes("IT:capital"));
  assert.equal(backing.getItem(SAVE_KEY), persisted);
  assert.equal(store.persistenceStatus().persistent, false);
  assert.equal(store.persistenceStatus().lastSavePersisted, false);
  fail = false;
  store.unlock("continent", "Europe");
  const revived = JSON.parse(backing.getItem(SAVE_KEY));
  assert.ok(revived.passportStamps.includes("IT:capital"));
  assert.ok(revived.passportStamps.includes("FR:flag"));
  assert.deepEqual(revived.visitedCountries, ["IT"]);
  assert.deepEqual(revived.unlockedContinents, ["Europe"]);
  assert.equal(store.persistenceStatus().persistent, true);
  assert.equal(store.persistenceStatus().lastSavePersisted, true);
});

test("unreadable localStorage plays on in memory and does not pretend the save stuck", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      const error = new Error("storage disabled");
      error.name = "SecurityError";
      throw error;
    },
  });
  try {
    const store = createSaveStore({ world });
    assert.equal(store.persistenceStatus().readable, false);
    assert.equal(store.persistenceStatus().persistent, false);
    const save = store.awardStamp("IT:capital");
    assert.deepEqual(save.passportStamps, ["IT:capital"]);
    store.recordVisit("country", "IT");
    store.unlock("continent", "Europe");
    assert.deepEqual(store.loadSave().visitedCountries, ["IT"]);
    assert.deepEqual(store.loadSave().unlockedContinents, ["Europe"]);
    assert.equal(store.persistenceStatus().lastSavePersisted, false);
    const fresh = createSaveStore({ world });
    assert.deepEqual(fresh.loadSave().passportStamps, []);
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  }
});

test("crush stars default to 0, persist, and ignore a replayed smash", () => {
  const bare = createMemoryStorage();
  bare.setItem(SAVE_KEY, JSON.stringify({
    version: 1,
    passportStamps: ["IT:capital"],
    visitedCountries: ["IT"],
  }));
  const legacy = createSaveStore({ storage: bare, world });
  assert.equal(legacy.loadSave().crushCount, 0);
  assert.deepEqual(legacy.loadSave().crushEventIds, []);
  assert.deepEqual(legacy.loadSave().passportStamps, ["IT:capital"]);

  const { storage, store } = openStore();
  assert.equal(store.loadSave().crushCount, 0);
  const first = store.recordCrush({ scene: "stadium", countryId: "IT", carIndex: 0, seq: 1 });
  assert.equal(first.crushCount, 1);
  const replay = store.recordCrush({ scene: "stadium", countryId: "IT", carIndex: 0, seq: 1 });
  assert.equal(replay.crushCount, 1);
  assert.equal(store.recordCrush({ scene: "stadium", countryId: "IT", carIndex: 0 }).crushCount, 2);
  assert.equal(store.recordCrush({ scene: "stadium", countryId: "IT", carIndex: 0 }).crushCount, 2);
  assert.equal(store.recordCrush({ scene: "stadium", countryId: "IT", carIndex: 0, seq: 2 }).crushCount, 3);
  assert.equal(store.recordCrush("stadium:IT:1:1").crushCount, 4);
  assert.equal(store.recordCrush("stadium:IT:1:1").crushCount, 4);
  assert.equal(store.recordCrush({ eventId: "stadium:IT:2:1", count: 2 }).crushCount, 6);
  assert.equal(store.recordCrush({ eventId: "stadium:IT:2:1", count: 2 }).crushCount, 6);
  assert.equal(store.recordCrush({ carIndex: 3, count: 0 }).crushCount, 6);
  assert.equal(store.recordCrush({ count: 3 }).crushCount, 6);

  const kept = store.loadSave();
  assert.equal(kept.crushCount, 6);
  assert.equal(kept.crushEventIds.length, 5);
  const revived = createSaveStore({ storage, world });
  assert.equal(revived.loadSave().crushCount, 6);
  assert.equal(revived.recordCrush({ scene: "stadium", countryId: "IT", carIndex: 0, seq: 1 }).crushCount, 6);

  const prior = createMemoryStorage();
  prior.setItem(SAVE_KEY, JSON.stringify({ ...defaultSave(), crushCount: 12 }));
  const carried = createSaveStore({ storage: prior, world });
  assert.equal(carried.loadSave().crushCount, 12);
  assert.equal(carried.recordCrush({ eventId: "stadium:IT:9:1" }).crushCount, 13);

  const patched = store.saveState({ crushCount: 9 });
  assert.equal(patched.crushCount, 9);
  assert.equal(store.recordCrush({ eventId: "stadium:FR:0:1" }).crushCount, 10);
});

test("setWorld drops unknown ids and keeps session progress that could not be written", () => {
  const storage = createMemoryStorage();
  storage.setItem(SAVE_KEY, JSON.stringify({
    ...defaultSave(),
    unlockedCountries: ["IT", "ZZ"],
    passportStamps: ["IT:capital"],
  }));
  const store = createSaveStore({ storage });
  assert.deepEqual(store.loadSave().unlockedCountries, ["IT", "ZZ"]);
  store.setWorld(world);
  assert.deepEqual(store.loadSave().unlockedCountries, ["IT"]);
  assert.deepEqual(store.loadSave().passportStamps, ["IT:capital"]);

  let fail = true;
  const backing = new Map();
  const flaky = {
    getItem(key) {
      return backing.has(String(key)) ? backing.get(String(key)) : null;
    },
    setItem(key, value) {
      if (fail) {
        const error = new Error("The quota has been exceeded.");
        error.name = "QuotaExceededError";
        throw error;
      }
      backing.set(String(key), String(value));
    },
  };
  backing.set(SAVE_KEY, JSON.stringify({
    ...defaultSave(),
    passportStamps: ["IT:capital"],
    visitedCountries: ["IT"],
  }));
  const quota = createSaveStore({ storage: flaky, world });
  assert.deepEqual(quota.loadSave().passportStamps, ["IT:capital"]);
  quota.awardStamp("FR:flag");
  quota.setWorld(world);
  assert.deepEqual(quota.loadSave().passportStamps, ["IT:capital", "FR:flag"]);
  assert.equal(JSON.parse(backing.get(SAVE_KEY)).passportStamps.includes("FR:flag"), false);
  fail = false;
  quota.recordVisit("country", "FR");
  const written = JSON.parse(backing.get(SAVE_KEY));
  assert.ok(written.passportStamps.includes("IT:capital"));
  assert.ok(written.passportStamps.includes("FR:flag"));
  assert.ok(written.visitedCountries.includes("FR"));
});

test("setTruckConfig merges plural unlocked and singular unlock", () => {
  const { store } = openStore();
  const saved = store.setTruckConfig({
    unlocked: { chassis: ["spring"], badges: ["ferrari"] },
  });
  assert.ok(saved.trucks.unlocked.chassis.includes("stock"));
  assert.ok(saved.trucks.unlocked.chassis.includes("spring"));
  assert.ok(saved.trucks.unlocked.badges.includes("ferrari"));
  assert.equal(saved.trucks.chassis, "stock");
  const both = store.setTruckConfig({
    unlock: { tires: ["knobby"] },
    unlocked: { paint: ["rosso"] },
  });
  assert.ok(both.trucks.unlocked.tires.includes("knobby"));
  assert.ok(both.trucks.unlocked.paint.includes("rosso"));
  assert.ok(both.trucks.unlocked.chassis.includes("spring"));
  assert.ok(both.trucks.unlocked.badges.includes("ferrari"));
});
