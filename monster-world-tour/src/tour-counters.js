/**
 * Thin UI counter wrappers over Grok Dev's DOM-free src/sim.js graph helpers
 * (countBehind, unionIds, stampIdsFor).
 */
import { countBehind, stampIdsFor, unionIds } from './sim.js';

export { countBehind, stampIdsFor, unionIds };

function toSet(collection) {
  if (!collection) return new Set();
  if (collection instanceof Set) return collection;
  return new Set(collection);
}

/**
 * Computes globe-wide deduplicated unseen & total counts across all countries and makers.
 */
export function countGlobeSummary(world, seen) {
  const countriesList = Array.isArray(world?.countries) ? world.countries : [];
  const makersList = Array.isArray(world?.makers) ? world.makers : [];

  const allCountryIds = [...new Set(countriesList.map((c) => c.id).filter(Boolean))];
  const allMakerIds = [...new Set([
    ...countriesList.flatMap((c) => c.makerIds || []),
    ...makersList.map((m) => m.id),
  ].filter(Boolean))];

  const seenCountries = toSet(seen && seen.countries);
  const seenMakers = toSet(seen && seen.makers);

  const visitedCountries = allCountryIds.filter((cid) => seenCountries.has(cid)).length;
  const unseenCountries = allCountryIds.length - visitedCountries;
  const unseenMakers = allMakerIds.filter((mid) => !seenMakers.has(mid)).length;

  return {
    unseenCountries,
    totalCountries: allCountryIds.length,
    unseenMakers,
    totalMakers: allMakerIds.length,
    visitedCountries,
  };
}

/**
 * Creates an in-memory session tracker (backed by Grok's storage.js in Chunk 5).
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
