/**
 * World data loader for Chunk 3.
 * TODO(Chunk 2 merge): Switch WORLD_DATA_URL to './data/world.json' once Grok Dev's
 * data/world.json merges into main. Do not probe missing paths at runtime (avoids 404 console errors).
 */
export const WORLD_DATA_URL = './data/world.fixture.temp.json';

/**
 * Normalizes and validates loaded world JSON into indexed lookup maps.
 * @param {object} data
 */
export function indexWorldData(data) {
  if (!data || !Array.isArray(data.countries) || data.countries.length === 0) {
    throw new Error('World data must include a non-empty countries array');
  }
  const countriesById = new Map();
  for (const country of data.countries) {
    if (!country.id || !country.theme) {
      throw new Error(`Invalid country record: ${country?.id || 'unknown'}`);
    }
    countriesById.set(country.id, country);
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
  };
}

/**
 * Fetches and indexes the world data JSON.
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
