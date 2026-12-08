/**
 * DOM-free World Cup show helpers for Monster World Tour Chunk 5 UI:
 * - Geo Gate question & 3-arch choice builder (flag, capital, neighbor)
 * - Honest deduplicated Passport summary by continent
 * - Companion garage rev persistence (leaves Grok's mwt_save_v1 schema untouched)
 * - Spherical pin declustering so Europe's 22 pins are clean and tappable
 */
import { stampIdsFor } from './sim.js';

export const GARAGE_REV_KEY = 'mwt_garage_revs_v1';
export const WORLD_CUP_DURATION_SEC = 90;

export const GEO_GATE_ARCH_SLOTS = Object.freeze([
  { slotIndex: 0, x: -9.6, z: -7.2 },
  { slotIndex: 1, x: 0.0, z: -10.2 },
  { slotIndex: 2, x: 9.6, z: -7.2 },
]);

function nextRand(rng) {
  rng.seed = (rng.seed * 1664525 + 1013904223) >>> 0;
  return rng.seed / 4294967296;
}

function shuffleWithRng(list, rng) {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand(rng) * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function pickDistinct(pool, count, rng) {
  const shuffled = shuffleWithRng(pool, rng);
  return shuffled.slice(0, count);
}

function hashCountrySeed(countryId, seed = 1) {
  let h = (Number(seed) >>> 0) || 1;
  const str = String(countryId || 'IT');
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(h, 31) + str.charCodeAt(i)) >>> 0;
  }
  return h || 1;
}

/**
 * Builds the World Cup Geo Gate challenges (flag, capital, and neighbor when bordered)
 * matching Grok's src/sim.js gate IDs (`${id}:flag`, `${id}:capital`, `${id}:neighbor`).
 *
 * @param {{ countries: object[], countriesById?: Map<string, object> }} world
 * @param {object} country
 * @param {number} [seed]
 */
export function buildGeoGateQuestions(world, country, seed = 1) {
  if (!world || !Array.isArray(world.countries) || !country) return [];
  const rng = { seed: hashCountrySeed(country.id, seed) };
  const allCountries = world.countries;
  const byId =
    world.countriesById instanceof Map
      ? world.countriesById
      : new Map(allCountries.map((c) => [c.id, c]));

  const sameContOthers = allCountries.filter(
    (c) => c.id !== country.id && c.continent === country.continent
  );
  const anyOthers = allCountries.filter((c) => c.id !== country.id);

  const questions = [];

  // 1. Flag Geo Gate
  const flagDistractorPool = sameContOthers.length >= 2 ? sameContOthers : anyOthers;
  const flagDistractors = pickDistinct(flagDistractorPool, 2, rng);
  const flagChoices = shuffleWithRng(
    [
      {
        choiceId: country.id,
        label: country.name,
        flagCountryId: country.id,
        isCorrect: true,
      },
      ...flagDistractors.map((d) => ({
        choiceId: d.id,
        label: d.name,
        flagCountryId: d.id,
        isCorrect: false,
      })),
    ],
    rng
  ).map((choice, idx) => ({ ...choice, slotIndex: idx }));

  questions.push({
    gateId: `${country.id}:flag`,
    kind: 'flag',
    title: 'Flag Gate',
    prompt: `Drive through ${country.name}'s flag!`,
    hint: `Look up at the big ${country.name} flags on the stadium wall!`,
    choices: flagChoices,
  });

  // 2. Capital Geo Gate
  const capDistractorPool = (sameContOthers.length >= 2 ? sameContOthers : anyOthers).filter(
    (c) => c.capital && c.capital !== country.capital
  );
  const capDistractors = pickDistinct(capDistractorPool, 2, rng);
  const capChoices = shuffleWithRng(
    [
      {
        choiceId: country.capital,
        label: country.capital,
        flagCountryId: null,
        isCorrect: true,
      },
      ...capDistractors.map((d) => ({
        choiceId: d.capital,
        label: d.capital,
        flagCountryId: null,
        isCorrect: false,
      })),
    ],
    rng
  ).map((choice, idx) => ({ ...choice, slotIndex: idx }));

  const capFirst = country.capital ? country.capital[0] : '?';
  questions.push({
    gateId: `${country.id}:capital`,
    kind: 'capital',
    title: 'Capital Gate',
    prompt: `What is the capital of ${country.name}?`,
    hint: `${country.name}'s capital starts with "${capFirst}"!`,
    choices: capChoices,
  });

  // 3. Neighbor Geo Gate (only when the country has land borders)
  const borderIds = Array.isArray(country.borders) ? country.borders : [];
  const validBorders = borderIds.map((bid) => byId.get(bid)).filter(Boolean);
  if (validBorders.length > 0) {
    const borderSet = new Set([country.id, ...borderIds]);
    const correctNeighbor = validBorders[Math.floor(nextRand(rng) * validBorders.length)];
    const nonBorderSameCont = allCountries.filter(
      (c) => !borderSet.has(c.id) && c.continent === country.continent
    );
    const nonBorderAny = allCountries.filter((c) => !borderSet.has(c.id));
    const distractorPool = nonBorderSameCont.length >= 2 ? nonBorderSameCont : nonBorderAny;
    const neighborDistractors = pickDistinct(distractorPool, 2, rng);

    const neighborChoices = shuffleWithRng(
      [
        {
          choiceId: correctNeighbor.id,
          label: correctNeighbor.name,
          flagCountryId: correctNeighbor.id,
          isCorrect: true,
        },
        ...neighborDistractors.map((d) => ({
          choiceId: d.id,
          label: d.name,
          flagCountryId: d.id,
          isCorrect: false,
        })),
      ],
      rng
    ).map((choice, idx) => ({ ...choice, slotIndex: idx }));

    questions.push({
      gateId: `${country.id}:neighbor`,
      kind: 'neighbor',
      title: 'Neighbor Gate',
      prompt: `Which country borders ${country.name}?`,
      hint: `This neighbor of ${country.name} starts with "${correctNeighbor.name[0]}"!`,
      choices: neighborChoices,
    });
  }

  return questions;
}

/**
 * Builds an honest, deduplicated Passport summary grouped by continent.
 * Loops or repeated visits never inflate any count.
 *
 * @param {{ continents: string[], countries: object[] }} world
 * @param {object} save
 */
export function buildPassportSummary(world, save) {
  const countries = Array.isArray(world?.countries) ? world.countries : [];
  const continentOrder = Array.isArray(world?.continents) ? world.continents : [];
  const visitedSet = new Set(Array.isArray(save?.visitedCountries) ? save.visitedCountries : []);
  const stampSet = new Set(Array.isArray(save?.passportStamps) ? save.passportStamps : []);
  const completedSet = new Set(
    Array.isArray(save?.worldCup?.completedCountries) ? save.worldCup.completedCountries : []
  );
  const bestPoints =
    save?.worldCup?.bestPoints && typeof save.worldCup.bestPoints === 'object'
      ? save.worldCup.bestPoints
      : {};

  const byContinent = new Map();
  for (const name of continentOrder) {
    byContinent.set(name, []);
  }
  for (const c of countries) {
    const key = c.continent || 'Other';
    if (!byContinent.has(key)) byContinent.set(key, []);
    byContinent.get(key).push(c);
  }

  let totalVisited = 0;
  let totalCountries = 0;
  let totalEarnedStamps = 0;
  let totalPossibleStamps = 0;

  const continents = [];
  for (const [name, list] of byContinent.entries()) {
    const sorted = list.slice().sort((a, b) => a.name.localeCompare(b.name));
    let contVisited = 0;
    let contEarnedStamps = 0;
    let contPossibleStamps = 0;

    const entries = sorted.map((c) => {
      const visited = visitedSet.has(c.id);
      if (visited) contVisited += 1;
      const possibleIds = stampIdsFor(c);
      const earnedIds = possibleIds.filter((sid) => stampSet.has(sid));
      contEarnedStamps += earnedIds.length;
      contPossibleStamps += possibleIds.length;
      return {
        id: c.id,
        name: c.name,
        capital: c.capital,
        continent: c.continent,
        visited,
        completedCup: completedSet.has(c.id),
        bestPoints: typeof bestPoints[c.id] === 'number' ? bestPoints[c.id] : 0,
        earnedStampIds: earnedIds,
        possibleStampIds: possibleIds,
        earnedKinds: earnedIds.map((sid) => sid.split(':')[1]),
        possibleKinds: possibleIds.map((sid) => sid.split(':')[1]),
      };
    });

    totalVisited += contVisited;
    totalCountries += entries.length;
    totalEarnedStamps += contEarnedStamps;
    totalPossibleStamps += contPossibleStamps;

    continents.push({
      name,
      visitedCount: contVisited,
      totalCount: entries.length,
      earnedStamps: contEarnedStamps,
      totalStamps: contPossibleStamps,
      countries: entries,
    });
  }

  return {
    visitedCountries: totalVisited,
    totalCountries,
    earnedStamps: totalEarnedStamps,
    totalStamps: totalPossibleStamps,
    showsPlayed: Number.isInteger(save?.worldCup?.showsPlayed) ? save.worldCup.showsPlayed : 0,
    crushCount: Number.isInteger(save?.crushCount) ? save.crushCount : 0,
    continents,
  };
}

/**
 * Loads the persisted Garage rev count from a companion localStorage key
 * so Grok's mwt_save_v1 schema stays strictly unchanged.
 */
export function loadGarageRevCount(storage) {
  let store = storage;
  if (!store) {
    try {
      store = globalThis.localStorage;
    } catch {
      return 0;
    }
  }
  if (!store || typeof store.getItem !== 'function') return 0;
  try {
    const raw = store.getItem(GARAGE_REV_KEY);
    if (raw == null || raw === '') return 0;
    const parsed = Number.parseInt(String(raw), 10);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 1e9) return 0;
    return parsed;
  } catch {
    return 0;
  }
}

/**
 * Persists the Garage rev count to the companion localStorage key.
 */
export function saveGarageRevCount(count, storage) {
  const clean = Number.isInteger(count) && count >= 0 ? Math.min(1e9, count) : 0;
  let store = storage;
  if (!store) {
    try {
      store = globalThis.localStorage;
    } catch {
      return false;
    }
  }
  if (!store || typeof store.setItem !== 'function') return false;
  try {
    store.setItem(GARAGE_REV_KEY, String(clean));
    return true;
  } catch {
    return false;
  }
}

/**
 * Computes slightly declustered visual (lat, lon) coordinates for globe pins so
 * dense regions like Europe (22 countries) remain cleanly separated and tappable
 * without altering data/world.json.
 *
 * @param {Array<{ id: string, lat: number, lon: number, continent?: string }>} countries
 * @param {{ minSepDeg?: number, maxDriftDeg?: number, iterations?: number }} [opts]
 */
export function computeVisualPinCoords(countries, opts = {}) {
  const minSepDeg = opts.minSepDeg ?? 5.4;
  const maxDriftDeg = opts.maxDriftDeg ?? 7.2;
  const iterations = opts.iterations ?? 32;

  const nodes = (countries || []).map((c) => ({
    id: c.id,
    continent: c.continent || '',
    rawLat: Number(c.lat) || 0,
    rawLon: Number(c.lon) || 0,
    lat: Number(c.lat) || 0,
    lon: Number(c.lon) || 0,
  }));

  const deg2rad = Math.PI / 180;

  for (let iter = 0; iter < iterations; iter++) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const midLat = ((a.lat + b.lat) * 0.5) * deg2rad;
        const cosLat = Math.max(0.32, Math.cos(midLat));
        const dLat = b.lat - a.lat;
        const dLonScaled = (b.lon - a.lon) * cosLat;
        const dist = Math.hypot(dLat, dLonScaled);
        if (dist < minSepDeg) {
          const push = (minSepDeg - dist) * 0.45;
          let ux;
          let uy;
          if (dist < 1e-4) {
            const angle = ((i * 7 + j * 13) % 12) * ((Math.PI * 2) / 12);
            ux = Math.cos(angle);
            uy = Math.sin(angle);
          } else {
            ux = dLonScaled / dist;
            uy = dLat / dist;
          }
          a.lon -= (ux * push) / cosLat;
          a.lat -= uy * push;
          b.lon += (ux * push) / cosLat;
          b.lat += uy * push;
        }
      }
    }

    // Clamp drift so pins stay close to their real geographic position
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const cosLat = Math.max(0.32, Math.cos(n.rawLat * deg2rad));
      const dLat = n.lat - n.rawLat;
      const dLonScaled = (n.lon - n.rawLon) * cosLat;
      const drift = Math.hypot(dLat, dLonScaled);
      if (drift > maxDriftDeg) {
        const scale = maxDriftDeg / drift;
        n.lat = n.rawLat + dLat * scale;
        n.lon = n.rawLon + (dLonScaled * scale) / cosLat;
      }
      n.lat = Math.max(-68, Math.min(74, n.lat));
      if (n.lon > 180) n.lon -= 360;
      if (n.lon < -180) n.lon += 360;
    }
  }

  return nodes;
}
