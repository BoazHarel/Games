import { USE_REAL_LOGOS, makerView } from './flags.js';

export const WORLD_DATA_URL = './data/world.json';

/**
 * Normalizes and indexes Grok's data/world.json (46 countries, 41 makers, 6 continents).
 * @param {object} data
 */
export function indexWorldData(data) {
  if (!data || !Array.isArray(data.countries) || data.countries.length === 0) {
    throw new Error('World data must include a non-empty countries array');
  }
  const countriesById = new Map();
  const countriesByContinent = new Map();

  for (const country of data.countries) {
    if (!country.id || !country.theme) {
      throw new Error(`Invalid country record: ${country?.id || 'unknown'}`);
    }
    countriesById.set(country.id, country);
    const cont = country.continent || 'Other';
    if (!countriesByContinent.has(cont)) countriesByContinent.set(cont, []);
    countriesByContinent.get(cont).push(country);
  }

  const makers = Array.isArray(data.makers) ? data.makers : [];
  const makersById = new Map();
  for (const maker of makers) {
    if (maker.id) makersById.set(maker.id, maker);
  }

  return {
    ...data,
    countriesById,
    makersById,
    countriesByContinent,
  };
}

/**
 * Resolves a country's car makers through Grok's src/flags.js makerView / USE_REAL_LOGOS.
 * @param {object} world
 * @param {object} country
 * @param {boolean | null | undefined} [useReal]
 */
export function getCountryMakerViews(world, country, useReal = USE_REAL_LOGOS) {
  if (!world || !country || !Array.isArray(country.makerIds)) return [];
  const out = [];
  for (const makerId of country.makerIds) {
    const maker = world.makersById?.get(makerId) || world.makers?.find((m) => m.id === makerId);
    if (!maker) continue;
    const view = makerView(maker, useReal);
    out.push({ id: maker.id, name: view.name, logoId: view.logoId });
  }
  return out;
}

/**
 * Fetches and indexes data/world.json.
 * @param {string} [url]
 */
export async function loadWorldData(url = WORLD_DATA_URL) {
  const response = await fetch(url, { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error(`Failed to load world data (${response.status}): ${url}`);
  }
  const raw = await response.json();
  return indexWorldData(raw);
}
