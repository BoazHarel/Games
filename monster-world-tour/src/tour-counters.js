/**
 * Pure, DOM-free counter helpers aligned with the Epic #2 shared interface.
 * Computes deduplicated unseen country, maker, and stamp counts behind a tap.
 */

const STAMP_KINDS = Object.freeze(['flag', 'capital', 'neighbor', 'logo']);

function toSet(collection) {
  if (!collection) return new Set();
  if (collection instanceof Set) return collection;
  return new Set(collection);
}

/**
 * Combines multiple ID lists/sets into a single deduplicated array of non-empty IDs.
 * @param  {...(Iterable<string>|null|undefined)} lists
 * @returns {string[]}
 */
export function unionIds(...lists) {
  const seen = new Set();
  const out = [];
  for (const list of lists) {
    if (!list) continue;
    for (const id of list) {
      if (typeof id === 'string' && id.length > 0 && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
  }
  return out;
}

function stampsForCountry(countryId) {
  return STAMP_KINDS.map((kind) => `${countryId}:${kind}`);
}

/**
 * Computes deduplicated one-hop unseen { countries, makers, stamps } behind a tap.
 * Matches the Epic #2 agreed signature: countBehind(world, seen, { kind, id }).
 */
export function countBehind(world, seen, { kind, id } = {}) {
  const seenCountries = toSet(seen && seen.countries);
  const seenMakers = toSet(seen && seen.makers);
  const seenStamps = toSet(seen && seen.stamps);

  const countriesList = Array.isArray(world?.countries) ? world.countries : [];
  const countriesById = new Map(countriesList.map((c) => [c.id, c]));

  let candidateCountries = [];
  let candidateMakers = [];
  let candidateStamps = [];

  if (kind === 'country') {
    const c = countriesById.get(id);
    if (c) {
      const neighbors = unionIds(c.borders, c.rivalCountryIds).filter((nid) => countriesById.has(nid));
      candidateCountries = unionIds([c.id], neighbors);
      candidateMakers = unionIds(c.makerIds);
      candidateStamps = stampsForCountry(c.id);
    }
  } else if (kind === 'continent') {
    const inCont = countriesList.filter((c) => c.continentId === id);
    candidateCountries = unionIds(inCont.map((c) => c.id));
    candidateMakers = unionIds(...inCont.map((c) => c.makerIds));
    candidateStamps = unionIds(...inCont.map((c) => stampsForCountry(c.id)));
  } else {
    candidateCountries = unionIds(countriesList.map((c) => c.id));
    candidateMakers = unionIds(...countriesList.map((c) => c.makerIds));
    candidateStamps = unionIds(...countriesList.map((c) => stampsForCountry(c.id)));
  }

  return {
    countries: candidateCountries.filter((cid) => !seenCountries.has(cid)),
    makers: candidateMakers.filter((mid) => !seenMakers.has(mid)),
    stamps: candidateStamps.filter((sid) => !seenStamps.has(sid)),
  };
}

/**
 * Computes globe-wide deduplicated unseen & total counts.
 */
export function countGlobeSummary(world, seen) {
  const countriesList = Array.isArray(world?.countries) ? world.countries : [];
  const allCountryIds = unionIds(countriesList.map((c) => c.id));
  const allMakerIds = unionIds(
    ...countriesList.map((c) => c.makerIds),
    Array.isArray(world?.makers) ? world.makers.map((m) => m.id) : []
  );

  const behindAll = countBehind(world, seen, { kind: 'globe', id: 'world' });
  const seenCountries = toSet(seen && seen.countries);
  const visitedCount = allCountryIds.filter((cid) => seenCountries.has(cid)).length;

  return {
    unseenCountries: behindAll.countries.length,
    totalCountries: allCountryIds.length,
    unseenMakers: behindAll.makers.length,
    totalMakers: allMakerIds.length,
    visitedCountries: visitedCount,
  };
}

/**
 * Creates an in-memory session tracker (replaced/backed by Grok's storage.js in Chunk 5).
 */
export function createSessionSeen() {
  return {
    countries: new Set(),
    makers: new Set(),
    stamps: new Set(),
  };
}

/**
 * Idempotently marks a country (and its flag stamp) as visited in the current session.
 * Loops or revisits never inflate counts.
 */
export function markCountryVisited(seen, world, countryId) {
  if (!seen || !world || !countryId) return false;
  const country = (world.countries || []).find((c) => c.id === countryId);
  if (!country) return false;
  const wasNew = !seen.countries.has(countryId);
  seen.countries.add(countryId);
  seen.stamps.add(`${countryId}:flag`);
  return wasNew;
}
