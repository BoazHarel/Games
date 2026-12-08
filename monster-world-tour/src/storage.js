/**
 * Versioned Monster World Tour save.
 *
 * Gemini's Chunk 5 UI calls the named functions on this module
 * (`loadSave`, `saveState`, `recordVisit`, `awardStamp`, `setTruckConfig`,
 * `updateSettings`, `resetSave`). `createSaveStore` takes an injectable
 * key/value store so Node tests and the browser share one implementation.
 *
 * The live key is `mwt_save_v1` in localStorage. A missing current key is
 * migrated one version at a time from the newest older key (`mwt_save_v0`,
 * then any later steps a caller registers). Corrupt JSON becomes clean
 * defaults. A parsed object keeps the fields that still validate.
 *
 * A full disk must not hide a save that can still be read. The boot probe
 * may throw QuotaExceededError; the store stays, the failed write is
 * skipped, and the next save tries again. An empty memory store is used
 * only when storage cannot be read at all. A failed write never replaces
 * the persisted blob with defaults.
 *
 * Geo gates go through `applyGate`, which calls sim `resolveGate` and
 * writes a passport stamp only when that result has `passportBump`.
 * Counters use sim `countBehind` and `unionIds`.
 *
 * This module does not cache bytes for the service worker. A later cache
 * wipe must leave the versioned key alone. Chunk 6 owns `sw.js`.
 */

import { countBehind, resolveGate, stampIdsFor, unionIds } from "./sim.js";

/** Same six names as validator.js. Copied so this file can load in the browser. */
const CONTINENTS = Object.freeze([
  "Africa",
  "Asia",
  "Europe",
  "North America",
  "Oceania",
  "South America",
]);

const ISO2 = /^[A-Z]{2}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const STAMP = /^[A-Z]{2}:(flag|capital|neighbor|logo)$/;
const TROPHY = /^[A-Za-z0-9]+(?:[:_-][A-Za-z0-9]+)*$/;

export const SAVE_VERSION = 1;
export const SAVE_KEY = "mwt_save_v1";

export function saveKeyFor(version) {
  return `mwt_save_v${version}`;
}

/**
 * @param {number} [version]
 */
export function defaultSave(version = SAVE_VERSION) {
  return {
    version,
    unlockedContinents: [],
    unlockedCountries: [],
    visitedCountries: [],
    visitedMakers: [],
    passportStamps: [],
    trucks: {
      chassis: "stock",
      tires: "stock",
      paint: "stock",
      badgeMakerId: null,
      unlocked: {
        chassis: ["stock"],
        tires: ["stock"],
        paint: ["stock"],
        badges: [],
      },
    },
    settings: {
      muted: false,
      useRealLogos: null,
    },
    trophies: [],
    worldCup: {
      showsPlayed: 0,
      completedCountries: [],
      bestPoints: {},
    },
    // Lifetime stadium star total. Matches Chunk 3's `#crush-count` /
    // `stadium.crushCount`: one star per smash, including a respawned car.
    // `crushEventIds` stops the same smash event from adding twice.
    crushCount: 0,
    crushEventIds: [],
  };
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function asObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value;
}

function unique(values, accept) {
  const out = [];
  const seen = new Set();
  if (!Array.isArray(values)) return out;
  for (const value of values) {
    if (!accept(value) || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
}

function arrayOr(primary, fallback) {
  if (Array.isArray(primary)) return primary;
  if (Array.isArray(fallback)) return fallback;
  return [];
}

/**
 * v0 lived under `mwt_save_v0` with short field names (`stamps`, `unlocks`,
 * `visits`, `truck`, `cup`). v1 is the shared schema, plus `trophies` and
 * `worldCup`, which the ticket requires and the shared field list omitted.
 * @param {unknown} doc
 */
export function migrateV0ToV1(doc) {
  const src = asObject(doc);
  const unlocks = asObject(src.unlocks);
  const visits = asObject(src.visits);
  const truck = asObject(src.truck);
  const trucks = asObject(src.trucks);
  const unlocked = asObject(truck.unlocked || trucks.unlocked);
  const parts = Array.isArray(truck.unlockedParts) ? truck.unlockedParts : [];
  const take = (slot) => {
    const fromBucket = Array.isArray(unlocked[slot]) ? unlocked[slot] : [];
    const prefix = `${slot}:`;
    const fromParts = parts
      .filter((part) => typeof part === "string" && part.startsWith(prefix))
      .map((part) => part.slice(prefix.length));
    return [...fromBucket, ...fromParts];
  };
  const cup = asObject(src.cup || src.worldCup);
  return {
    version: 1,
    unlockedContinents: arrayOr(unlocks.continents, src.unlockedContinents),
    unlockedCountries: arrayOr(unlocks.countries, src.unlockedCountries),
    visitedCountries: arrayOr(visits.countries, src.visitedCountries),
    visitedMakers: arrayOr(visits.makers, src.visitedMakers),
    passportStamps: arrayOr(src.stamps, src.passportStamps),
    trucks: {
      chassis: typeof truck.chassis === "string" ? truck.chassis : trucks.chassis,
      tires: typeof truck.tires === "string" ? truck.tires : trucks.tires,
      paint: typeof truck.paint === "string" ? truck.paint : trucks.paint,
      badgeMakerId: truck.badgeMakerId ?? trucks.badgeMakerId ?? null,
      unlocked: {
        chassis: take("chassis"),
        tires: take("tires"),
        paint: take("paint"),
        badges: [
          ...(Array.isArray(unlocked.badges) ? unlocked.badges : []),
          ...parts
            .filter((part) => typeof part === "string" && part.startsWith("badge:"))
            .map((part) => part.slice("badge:".length)),
        ],
      },
    },
    settings: asObject(src.settings),
    trophies: arrayOr(src.trophies, []),
    worldCup: {
      showsPlayed: cup.showsPlayed ?? 0,
      completedCountries: arrayOr(cup.completedCountries, []),
      bestPoints: asObject(cup.bestPoints),
    },
    crushCount: src.crushCount ?? cup.crushCount ?? 0,
    crushEventIds: arrayOr(src.crushEventIds, cup.crushEventIds),
  };
}

/** `migrations[n]` upgrades a document of version n-1 into version n. */
export const MIGRATIONS = Object.freeze({
  1: migrateV0ToV1,
});

function usableStore(value) {
  return Boolean(value && typeof value.getItem === "function" && typeof value.setItem === "function");
}

/** In-memory stand-in for localStorage. Node tests pass this to `createSaveStore`. */
export function createMemoryStorage(initial) {
  const map = new Map();
  if (initial && typeof initial === "object") {
    for (const [key, value] of Object.entries(initial)) {
      if (typeof value === "string") map.set(key, value);
    }
  }
  return {
    getItem(key) {
      return map.has(String(key)) ? map.get(String(key)) : null;
    },
    setItem(key, value) {
      map.set(String(key), String(value));
    },
    removeItem(key) {
      map.delete(String(key));
    },
    key(index) {
      return [...map.keys()][index] ?? null;
    },
    get length() {
      return map.size;
    },
  };
}

const PROBE_KEY = "mwt_save_probe";

/**
 * The browser save store when `getItem` works.
 * Returns null only when storage cannot be read (missing, or the getter
 * or `getItem` throws). A write-probe failure (quota full, private-mode
 * write block) still returns the store so an existing save can load.
 * @returns {{ storage: { getItem: Function, setItem: Function }, writable: boolean } | null}
 */
function openBrowserStorage() {
  let store;
  try {
    store = globalThis.localStorage;
  } catch {
    return null;
  }
  if (!usableStore(store)) return null;
  try {
    store.getItem(SAVE_KEY);
  } catch {
    return null;
  }
  let writable = true;
  try {
    store.setItem(PROBE_KEY, "1");
    try {
      store.removeItem(PROBE_KEY);
    } catch {
      // The one-byte probe can linger. The save itself is still readable.
    }
  } catch {
    writable = false;
  }
  return { storage: store, writable };
}

function readRaw(storage, key) {
  let raw;
  try {
    raw = storage.getItem(key);
  } catch {
    // Do not treat a read failure as corrupt JSON. Writing defaults here
    // could erase a save that is still on disk.
    return { state: "unreadable" };
  }
  if (raw == null || raw === "") return { state: "missing" };
  if (typeof raw !== "string") return { state: "corrupt" };
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { state: "corrupt" };
    return { state: "ok", value: parsed, raw };
  } catch {
    return { state: "corrupt" };
  }
}

function writeRaw(storage, key, value, status) {
  if (status && status.readsOk === false) {
    status.lastSavePersisted = false;
    status.canWrite = false;
    return false;
  }
  try {
    storage.setItem(key, JSON.stringify(value));
    if (status) {
      if (status.durable) {
        status.lastSavePersisted = true;
        status.canWrite = true;
      } else {
        // Session memory accepted the write. It will not survive a reload.
        status.lastSavePersisted = false;
      }
    }
    return Boolean(status ? status.durable : true);
  } catch {
    if (status) {
      status.lastSavePersisted = false;
      status.canWrite = false;
    }
    return false;
  }
}

function normalizeVersion(value) {
  if (!Number.isInteger(value) || value < 1 || value > 20) return SAVE_VERSION;
  return value;
}

const CRUSH_EVENT = /^[A-Za-z0-9]+(?:[:._-][A-Za-z0-9]+)*$/;
const MAX_CRUSH_EVENTS = 5000;

/**
 * @param {{ storage?: { getItem: Function, setItem: Function }, world?: object, version?: number, migrations?: Record<number, Function> }} [options]
 */

function isCrushEventId(id) {
  return typeof id === "string" && id.length <= 96 && CRUSH_EVENT.test(id);
}

function sanitizeCount(value) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 1e9) return 0;
  return value;
}

export function createSaveStore(options = {}) {
  const version = normalizeVersion(options.version);
  const migrations = options.migrations ?? MIGRATIONS;
  let world = options.world && typeof options.world === "object" ? options.world : null;
  const io = {
    durable: true,
    canWrite: true,
    readsOk: true,
    lastSavePersisted: null,
  };
  let storage;
  if (usableStore(options.storage)) {
    storage = options.storage;
  } else {
    const opened = openBrowserStorage();
    if (opened) {
      storage = opened.storage;
      io.canWrite = opened.writable;
    } else {
      storage = createMemoryStorage();
      io.durable = false;
      io.canWrite = false;
    }
  }
  let memory = null;
  let loaded = false;

  function isContinent(id) {
    if (typeof id !== "string" || id.length === 0 || id.length > 40) return false;
    const allowed = world && Array.isArray(world.continents) && world.continents.length > 0
      ? world.continents
      : CONTINENTS;
    return allowed.includes(id);
  }

  function isCountry(id) {
    if (typeof id !== "string" || !ISO2.test(id)) return false;
    if (!world || !Array.isArray(world.countries)) return true;
    return world.countries.some((country) => country && country.id === id);
  }

  function isMaker(id) {
    if (typeof id !== "string" || !SLUG.test(id)) return false;
    if (!world || !Array.isArray(world.makers)) return true;
    return world.makers.some((maker) => maker && maker.id === id);
  }

  function isPart(id) {
    return typeof id === "string" && SLUG.test(id) && id.length <= 40;
  }

  function isTrophy(id) {
    return typeof id === "string" && id.length <= 64 && TROPHY.test(id);
  }

  function isStamp(id) {
    if (typeof id !== "string" || !STAMP.test(id)) return false;
    if (!world || !Array.isArray(world.countries)) return true;
    const countryId = id.slice(0, 2);
    const country = world.countries.find((entry) => entry && entry.id === countryId);
    if (!country) return false;
    return stampIdsFor(country).includes(id);
  }

  function continentOf(countryId) {
    if (!world || !Array.isArray(world.countries)) return null;
    const country = world.countries.find((entry) => entry && entry.id === countryId);
    return country && isContinent(country.continent) ? country.continent : null;
  }

  function sanitizeTrucks(trucks) {
    const defaults = defaultSave(version).trucks;
    if (!trucks || typeof trucks !== "object" || Array.isArray(trucks)) return defaults;
    const chassis = isPart(trucks.chassis) ? trucks.chassis : defaults.chassis;
    const tires = isPart(trucks.tires) ? trucks.tires : defaults.tires;
    const paint = isPart(trucks.paint) ? trucks.paint : defaults.paint;
    let badgeMakerId = null;
    if (trucks.badgeMakerId != null && isMaker(trucks.badgeMakerId)) badgeMakerId = trucks.badgeMakerId;
    const unlockedSrc = asObject(trucks.unlocked);
    const unlocked = {
      chassis: unique([...(Array.isArray(unlockedSrc.chassis) ? unlockedSrc.chassis : []), chassis], isPart),
      tires: unique([...(Array.isArray(unlockedSrc.tires) ? unlockedSrc.tires : []), tires], isPart),
      paint: unique([...(Array.isArray(unlockedSrc.paint) ? unlockedSrc.paint : []), paint], isPart),
      badges: unique(
        [...(Array.isArray(unlockedSrc.badges) ? unlockedSrc.badges : []), ...(badgeMakerId ? [badgeMakerId] : [])],
        isMaker,
      ),
    };
    return { chassis, tires, paint, badgeMakerId, unlocked };
  }

  function sanitizeSettings(settings) {
    const base = { muted: false, useRealLogos: null };
    const src = asObject(settings);
    if (typeof src.muted === "boolean") base.muted = src.muted;
    if (src.useRealLogos === null || typeof src.useRealLogos === "boolean") base.useRealLogos = src.useRealLogos;
    return base;
  }

  function sanitizeCup(cup) {
    const base = { showsPlayed: 0, completedCountries: [], bestPoints: {} };
    const src = asObject(cup);
    if (Number.isInteger(src.showsPlayed) && src.showsPlayed >= 0 && src.showsPlayed <= 1e9) {
      base.showsPlayed = src.showsPlayed;
    }
    base.completedCountries = unique(src.completedCountries, isCountry);
    const points = asObject(src.bestPoints);
    for (const [id, value] of Object.entries(points)) {
      if (!isCountry(id) || typeof value !== "number" || !Number.isFinite(value) || value < 0) continue;
      base.bestPoints[id] = value;
    }
    return base;
  }

  function sanitize(input) {
    const src = asObject(input);
    return {
      version,
      unlockedContinents: unique(src.unlockedContinents, isContinent),
      unlockedCountries: unique(src.unlockedCountries, isCountry),
      visitedCountries: unique(src.visitedCountries, isCountry),
      visitedMakers: unique(src.visitedMakers, isMaker),
      passportStamps: unique(src.passportStamps, isStamp),
      trucks: sanitizeTrucks(src.trucks),
      settings: sanitizeSettings(src.settings),
      trophies: unique(src.trophies, isTrophy),
      worldCup: sanitizeCup(src.worldCup),
      ...sanitizeCrush(src),
    };
  }

  function sanitizeCrush(src) {
    const ids = unique(src.crushEventIds, isCrushEventId).slice(0, MAX_CRUSH_EVENTS);
    let count = sanitizeCount(src.crushCount);
    if (count < ids.length) count = ids.length;
    return { crushCount: count, crushEventIds: ids };
  }

  function remember(save, key = saveKeyFor(version)) {
    const clean = sanitize(save);
    memory = clean;
    loaded = true;
    writeRaw(storage, key, clean, io);
    return clean;
  }

  function resolveFromStorage() {
    const currentKey = saveKeyFor(version);
    const current = readRaw(storage, currentKey);
    if (current.state === "unreadable") {
      io.readsOk = false;
      io.canWrite = false;
      return defaultSave(version);
    }
    if (current.state === "ok") {
      const clean = sanitize(current.value);
      if (JSON.stringify(clean) !== current.raw) writeRaw(storage, currentKey, clean, io);
      return clean;
    }
    if (current.state === "corrupt") return remember(defaultSave(version));

    let found = null;
    let foundVersion = -1;
    for (let older = version - 1; older >= 0; older -= 1) {
      const previous = readRaw(storage, saveKeyFor(older));
      if (previous.state === "ok") {
        found = previous.value;
        foundVersion = older;
        break;
      }
    }
    if (!found) return defaultSave(version);

    try {
      let doc = found;
      for (let step = foundVersion; step < version; step += 1) {
        const migrate = migrations[step + 1];
        if (typeof migrate !== "function") throw new Error("missing migration");
        const next = migrate(doc);
        if (!next || typeof next !== "object" || Array.isArray(next)) throw new Error("bad migration");
        doc = { ...next, version: step + 1 };
      }
      return remember(doc);
    } catch {
      return remember(defaultSave(version));
    }
  }

  function readIntoMemory() {
    if (loaded && memory) return memory;
    memory = resolveFromStorage();
    loaded = true;
    return memory;
  }

  function loadSave() {
    try {
      return clone(readIntoMemory());
    } catch {
      // Keep whatever is already stored. A surprise throw must not wipe it.
      memory = sanitize(defaultSave(version));
      loaded = true;
      return clone(memory);
    }
  }

  function persist(save) {
    try {
      return clone(remember(save));
    } catch {
      return clone(sanitize(save));
    }
  }

  function unchanged(save) {
    return clone(save);
  }

  function saveState(patch) {
    const save = loadSave();
    if (!patch || typeof patch !== "object" || Array.isArray(patch)) return save;
    const next = { ...save };
    for (const field of [
      "unlockedContinents",
      "unlockedCountries",
      "visitedCountries",
      "visitedMakers",
      "passportStamps",
      "trucks",
      "settings",
      "trophies",
      "worldCup",
      "crushCount",
      "crushEventIds",
    ]) {
      if (Object.prototype.hasOwnProperty.call(patch, field)) next[field] = patch[field];
    }
    return persist(next);
  }

  function recordVisit(kind, id) {
    const save = loadSave();
    if (kind === "country" && isCountry(id)) {
      if (save.visitedCountries.includes(id)) return unchanged(save);
      save.visitedCountries.push(id);
      return persist(save);
    }
    if (kind === "maker" && isMaker(id)) {
      if (save.visitedMakers.includes(id)) return unchanged(save);
      save.visitedMakers.push(id);
      return persist(save);
    }
    return save;
  }

  function awardStamp(stampId) {
    const save = loadSave();
    if (!isStamp(stampId) || save.passportStamps.includes(stampId)) return unchanged(save);
    save.passportStamps.push(stampId);
    return persist(save);
  }

  function setTruckConfig(config) {
    const save = loadSave();
    if (!config || typeof config !== "object" || Array.isArray(config)) return save;
    const trucks = save.trucks;
    if (isPart(config.chassis)) trucks.chassis = config.chassis;
    if (isPart(config.tires)) trucks.tires = config.tires;
    if (isPart(config.paint)) trucks.paint = config.paint;
    if (config.badgeMakerId === null) trucks.badgeMakerId = null;
    else if (isMaker(config.badgeMakerId)) trucks.badgeMakerId = config.badgeMakerId;
    const fromUnlock = asObject(config.unlock);
    const fromUnlocked = asObject(config.unlocked);
    const listed = (bucket, slot) => (Array.isArray(bucket[slot]) ? bucket[slot] : []);
    trucks.unlocked = {
      chassis: unique([
        ...trucks.unlocked.chassis,
        ...listed(fromUnlock, "chassis"),
        ...listed(fromUnlocked, "chassis"),
        trucks.chassis,
      ], isPart),
      tires: unique([
        ...trucks.unlocked.tires,
        ...listed(fromUnlock, "tires"),
        ...listed(fromUnlocked, "tires"),
        trucks.tires,
      ], isPart),
      paint: unique([
        ...trucks.unlocked.paint,
        ...listed(fromUnlock, "paint"),
        ...listed(fromUnlocked, "paint"),
        trucks.paint,
      ], isPart),
      badges: unique(
        [
          ...trucks.unlocked.badges,
          ...listed(fromUnlock, "badges"),
          ...listed(fromUnlocked, "badges"),
          ...(trucks.badgeMakerId ? [trucks.badgeMakerId] : []),
        ],
        isMaker,
      ),
    };
    return persist(save);
  }

  function updateSettings(patch) {
    const save = loadSave();
    if (!patch || typeof patch !== "object" || Array.isArray(patch)) return save;
    if (typeof patch.muted === "boolean") save.settings.muted = patch.muted;
    if (patch.useRealLogos === null || typeof patch.useRealLogos === "boolean") {
      save.settings.useRealLogos = patch.useRealLogos;
    }
    return persist(save);
  }

  function resetSave() {
    return persist(defaultSave(version));
  }

  function awardTrophy(trophyId) {
    const save = loadSave();
    if (!isTrophy(trophyId) || save.trophies.includes(trophyId)) return unchanged(save);
    save.trophies.push(trophyId);
    return persist(save);
  }

  function recordCupShow(result) {
    const save = loadSave();
    if (!result || typeof result !== "object" || !isCountry(result.countryId)) return save;
    const cup = save.worldCup;
    if (cup.showsPlayed < 1e9) cup.showsPlayed += 1;
    if (result.cleared === true && !cup.completedCountries.includes(result.countryId)) {
      cup.completedCountries.push(result.countryId);
    }
    if (typeof result.points === "number" && Number.isFinite(result.points) && result.points >= 0) {
      const previous = cup.bestPoints[result.countryId];
      if (typeof previous !== "number" || result.points > previous) cup.bestPoints[result.countryId] = result.points;
    }
    return persist(save);
  }

  function unlock(kind, id) {
    const save = loadSave();
    let changed = false;
    if (kind === "continent" && isContinent(id) && !save.unlockedContinents.includes(id)) {
      save.unlockedContinents.push(id);
      changed = true;
    } else if (kind === "country" && isCountry(id)) {
      if (!save.unlockedCountries.includes(id)) {
        save.unlockedCountries.push(id);
        changed = true;
      }
      const continent = continentOf(id);
      if (continent && !save.unlockedContinents.includes(continent)) {
        save.unlockedContinents.push(continent);
        changed = true;
      }
    }
    return changed ? persist(save) : unchanged(save);
  }

  function progressCounters(taps) {
    const save = loadSave();
    const totals = {
      passport: save.passportStamps.length,
      visits: save.visitedCountries.length + save.visitedMakers.length,
      countries: save.visitedCountries.length,
      makers: save.visitedMakers.length,
    };
    const list = taps == null ? [] : Array.isArray(taps) ? taps : [taps];
    const seen = {
      countries: save.visitedCountries,
      makers: save.visitedMakers,
      stamps: save.passportStamps,
    };
    const groups = [];
    if (world) {
      for (const tap of list) {
        if (!tap || (tap.kind !== "country" && tap.kind !== "maker") || typeof tap.id !== "string") continue;
        try {
          groups.push(countBehind(world, seen, tap));
        } catch {
          // An unknown id contributes nothing and must not break the screen.
        }
      }
    }
    return { ...totals, behind: unionIds(...groups) };
  }

  function applyGate(run, input) {
    const idle = {
      passportBump: false,
      locked: false,
      stamp: null,
      status: "unknown",
      offers: [],
      save: loadSave(),
    };
    if (!run || typeof run !== "object" || !input || typeof input !== "object") return idle;
    let result;
    try {
      result = resolveGate(run, {
        gateId: input.gateId,
        choiceId: input.choiceId,
        action: input.action,
      });
    } catch {
      run.locked = false;
      return { ...idle, save: loadSave() };
    }
    run.locked = false;
    const save = result && result.passportBump && result.stamp ? awardStamp(result.stamp) : loadSave();
    const status = result && typeof result.status === "string" ? result.status : "unknown";
    return {
      passportBump: Boolean(result && result.passportBump),
      locked: false,
      stamp: result && result.stamp ? result.stamp : null,
      status,
      offers: status === "wrong" ? ["retry", "skip"] : [],
      save,
    };
  }

  /**
   * Add stadium crush stars.
   *
   * Chunk 3's `#crush-count` goes up once per smash. The same car counts
   * again after it respawns (`crush` returns to 0, then the next hit adds
   * 1). Pass a distinct `seq` or `eventId` for that smash. The same id does
   * not add again. Omitting `seq` counts that car slot in that layout once.
   */
  function crushEventIdFrom(input) {
    if (typeof input === "string") return input;
    if (!input || typeof input !== "object" || Array.isArray(input)) return "";
    if (typeof input.eventId === "string") return input.eventId;
    const scene = typeof input.scene === "string" && input.scene ? input.scene : "stadium";
    const country = typeof input.countryId === "string" && input.countryId ? input.countryId : "any";
    let car = "";
    if (Number.isInteger(input.carIndex) && input.carIndex >= 0 && input.carIndex < 1000) car = String(input.carIndex);
    else if (typeof input.carId === "string") car = input.carId;
    if (!car) return "";
    let seq = "";
    if (Number.isInteger(input.seq) && input.seq >= 0 && input.seq < 1e9) seq = String(input.seq);
    else if (Number.isInteger(input.smashIndex) && input.smashIndex >= 0 && input.smashIndex < 1e9) {
      seq = String(input.smashIndex);
    }
    return seq ? `${scene}:${country}:${car}:${seq}` : `${scene}:${country}:${car}`;
  }

  function crushAmountFrom(input) {
    if (typeof input === "string") return 1;
    if (!input || typeof input !== "object" || Array.isArray(input)) return 0;
    if (!Object.prototype.hasOwnProperty.call(input, "count") || input.count == null) return 1;
    if (!Number.isInteger(input.count) || input.count < 1 || input.count > 1e6) return 0;
    return input.count;
  }

  function recordCrush(input) {
    const save = loadSave();
    const eventId = crushEventIdFrom(input);
    const amount = crushAmountFrom(input);
    if (!isCrushEventId(eventId) || amount <= 0) return unchanged(save);
    if (save.crushEventIds.includes(eventId) || save.crushEventIds.length >= MAX_CRUSH_EVENTS) return unchanged(save);
    if (save.crushCount >= 1e9) return unchanged(save);
    save.crushEventIds.push(eventId);
    save.crushCount = Math.min(1e9, save.crushCount + amount);
    return persist(save);
  }

  function persistenceStatus() {
    const readable = io.durable && io.readsOk;
    const writable = readable && io.canWrite;
    return {
      lastSavePersisted: io.lastSavePersisted,
      writable,
      persistent: writable && io.lastSavePersisted !== false,
      readable,
    };
  }

  function setWorld(next) {
    world = next && typeof next === "object" ? next : null;
    if (loaded && memory) memory = sanitize(memory);
    return world;
  }

  return {
    loadSave,
    saveState,
    recordVisit,
    awardStamp,
    setTruckConfig,
    updateSettings,
    resetSave,
    applyGate,
    progressCounters,
    awardTrophy,
    recordCupShow,
    unlock,
    setWorld,
    recordCrush,
    persistenceStatus,
  };
}

const defaultStore = createSaveStore();

export function loadSave() {
  return defaultStore.loadSave();
}

export function saveState(patch) {
  return defaultStore.saveState(patch);
}

export function recordVisit(kind, id) {
  return defaultStore.recordVisit(kind, id);
}

export function awardStamp(stampId) {
  return defaultStore.awardStamp(stampId);
}

export function setTruckConfig(config) {
  return defaultStore.setTruckConfig(config);
}

export function updateSettings(patch) {
  return defaultStore.updateSettings(patch);
}

export function resetSave() {
  return defaultStore.resetSave();
}

export function applyGate(run, input) {
  return defaultStore.applyGate(run, input);
}

export function progressCounters(taps) {
  return defaultStore.progressCounters(taps);
}

export function awardTrophy(trophyId) {
  return defaultStore.awardTrophy(trophyId);
}

export function recordCupShow(result) {
  return defaultStore.recordCupShow(result);
}

export function unlock(kind, id) {
  return defaultStore.unlock(kind, id);
}

export function setWorld(next) {
  return defaultStore.setWorld(next);
}

export function recordCrush(input) {
  return defaultStore.recordCrush(input);
}

export function persistenceStatus() {
  return defaultStore.persistenceStatus();
}
