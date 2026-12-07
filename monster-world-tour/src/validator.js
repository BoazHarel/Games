import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const MIN_COUNTRIES = 40;
export const MIN_MAKERS = 35;
export const CONTINENTS = Object.freeze([
  "Africa",
  "Asia",
  "Europe",
  "North America",
  "Oceania",
  "South America",
]);

const ISO2 = /^[A-Z]{2}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX = /^#[0-9A-Fa-f]{6}$/;
const HTTPS = /^https:\/\/\S+$/;

function isIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function sameSet(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
  const seen = new Set(right);
  if (seen.size !== right.length) return false;
  return left.every((id) => seen.has(id));
}

function checkSource(source, label, err) {
  if (!source || typeof source !== "object") {
    err("uncited", `${label} is missing a source`);
    return;
  }
  if (typeof source.url !== "string" || !HTTPS.test(source.url)) {
    err("uncited", `${label} source url is missing or not an https URL`);
  }
  if (!isIsoDate(source.accessed)) {
    err("uncited", `${label} source.accessed must be an ISO date (YYYY-MM-DD)`);
  }
}

function indexById(records, label, pattern, err) {
  const byId = new Map();
  if (!Array.isArray(records)) {
    err("schema", `${label} must be an array`);
    return byId;
  }
  for (const record of records) {
    if (!record || typeof record.id !== "string" || !pattern.test(record.id)) {
      err("schema", `${label} id is missing or not a valid slug`);
      continue;
    }
    if (byId.has(record.id)) err("schema", `duplicate ${label} id ${record.id}`);
    byId.set(record.id, record);
  }
  return byId;
}

/**
 * Check world.json against the cited truth table.
 * Fails on counts, dead ends, missing citations, broken links, and any
 * capital, border, or homeland mismatch.
 * @returns {{ ok: boolean, errors: { code: string, message: string }[], counts: { countries: number, makers: number, continents: number } }}
 */
export function validateWorld(world, truth) {
  const errors = [];
  const err = (code, message) => errors.push({ code, message });

  if (!world || typeof world !== "object") err("schema", "world is missing");
  if (!truth || typeof truth !== "object") err("schema", "truth table is missing");
  const countries = Array.isArray(world?.countries) ? world.countries : [];
  const makers = Array.isArray(world?.makers) ? world.makers : [];
  const countryById = indexById(countries, "country", ISO2, err);
  const makerById = indexById(makers, "maker", SLUG, err);

  if (countries.length < MIN_COUNTRIES) {
    err("count-countries", `expected at least ${MIN_COUNTRIES} countries, found ${countries.length}`);
  }
  if (makers.length < MIN_MAKERS) {
    err("count-makers", `expected at least ${MIN_MAKERS} makers, found ${makers.length}`);
  }
  if (!Array.isArray(world?.continents) || world.continents.length !== CONTINENTS.length) {
    err("count-continents", `expected ${CONTINENTS.length} continents`);
  } else {
    for (const name of CONTINENTS) {
      if (!world.continents.includes(name)) err("count-continents", `missing continent ${name}`);
    }
  }

  const usedContinents = new Set();
  for (const country of countries) {
    if (!country || typeof country.id !== "string") continue;
    const where = `country ${country.id}`;
    if (typeof country.name !== "string" || country.name.length === 0) err("schema", `${where} name is empty`);
    if (typeof country.flagEmoji !== "string" || country.flagEmoji.length === 0) err("schema", `${where} flagEmoji is empty`);
    if (country.flagAsset !== country.id) err("schema", `${where} flagAsset must be the uppercase id`);
    if (typeof country.capital !== "string" || country.capital.length === 0) err("schema", `${where} capital is empty`);
    if (!CONTINENTS.includes(country.continent)) err("schema", `${where} continent is not one of the six`);
    else usedContinents.add(country.continent);
    if (typeof country.lat !== "number" || country.lat < -90 || country.lat > 90) err("schema", `${where} lat is out of range`);
    if (typeof country.lon !== "number" || country.lon < -180 || country.lon > 180) err("schema", `${where} lon is out of range`);
    if (!Array.isArray(country.borders)) err("schema", `${where} borders must be an array`);
    if (!Array.isArray(country.makerIds)) err("schema", `${where} makerIds must be an array`);
    const theme = country.theme;
    if (!theme || !Array.isArray(theme.colors) || theme.colors.length === 0 || theme.colors.some((c) => !HEX.test(c))) {
      err("schema", `${where} theme.colors must be non-empty hex colors`);
    }
    if (!theme || !HEX.test(theme.groundTint || "")) err("schema", `${where} theme.groundTint must be a hex color`);
    if (!theme || !Array.isArray(theme.crowdPalette) || theme.crowdPalette.length === 0 || theme.crowdPalette.some((c) => !HEX.test(c))) {
      err("schema", `${where} theme.crowdPalette must be non-empty hex colors`);
    }
    if (!theme || !Array.isArray(theme.landmarks) || theme.landmarks.length === 0 || theme.landmarks.some((name) => typeof name !== "string" || name.length === 0)) {
      err("schema", `${where} theme.landmarks must be non-empty`);
    }
    if (typeof country.fact !== "string" || country.fact.length === 0) err("schema", `${where} fact is empty`);
    checkSource(country.source, where, err);

    if (Array.isArray(country.borders)) {
      if (new Set(country.borders).size !== country.borders.length) err("duplicate-border", `${where} lists a border twice`);
      for (const neighborId of country.borders) {
        if (neighborId === country.id) err("self-border", `${where} borders itself`);
        const neighbor = countryById.get(neighborId);
        if (!neighbor) err("unknown-border", `${where} borders unknown id ${neighborId}`);
        else if (!Array.isArray(neighbor.borders) || !neighbor.borders.includes(country.id)) {
          err("asymmetric-border", `${country.id}-${neighborId} is not mutual`);
        }
      }
    }
  }

  for (const name of CONTINENTS) {
    if (!usedContinents.has(name)) err("count-continents", `no country in ${name}`);
  }

  for (const maker of makers) {
    if (!maker || typeof maker.id !== "string") continue;
    const where = `maker ${maker.id}`;
    if (typeof maker.name !== "string" || maker.name.length === 0) err("schema", `${where} name is empty`);
    if (typeof maker.altName !== "string" || maker.altName.length === 0) err("schema", `${where} altName is empty`);
    if (maker.name === maker.altName) err("schema", `${where} altName must differ from name`);
    if (!countryById.has(maker.countryId)) err("unknown-homeland", `${where} countryId ${maker.countryId} does not exist`);
    if (typeof maker.realLogoId !== "string" || !SLUG.test(maker.realLogoId)) err("schema", `${where} realLogoId is not a slug`);
    if (typeof maker.altLogoId !== "string" || !SLUG.test(maker.altLogoId)) err("schema", `${where} altLogoId is not a slug`);
    if (maker.realLogoId === maker.altLogoId) err("schema", `${where} logo ids must differ so the flag can swap them`);
    if (typeof maker.fact !== "string" || maker.fact.length === 0) err("schema", `${where} fact is empty`);
    checkSource(maker.source, where, err);
  }

  for (const country of countries) {
    if (!country || !Array.isArray(country.makerIds)) continue;
    const linked = makers.filter((maker) => maker.countryId === country.id).map((maker) => maker.id);
    if (!sameSet(country.makerIds, linked)) {
      err("maker-link", `${country.id} makerIds do not match makers whose countryId is ${country.id}`);
    }
    for (const makerId of country.makerIds) {
      if (!makerById.has(makerId)) err("unknown-maker", `${country.id} lists unknown maker ${makerId}`);
    }
    const hosted = makers.some((maker) => maker.countryId === country.id);
    if (Array.isArray(country.borders) && country.borders.length === 0 && !hosted) {
      err("dead-end", `dead end: ${country.id} has no neighbour and no maker`);
    }
  }

  const truthCountries = truth?.countries && typeof truth.countries === "object" ? truth.countries : {};
  const truthMakers = truth?.makers && typeof truth.makers === "object" ? truth.makers : {};

  for (const country of countries) {
    if (!country || typeof country.id !== "string") continue;
    const cited = truthCountries[country.id];
    if (!cited) {
      err("uncited", `truth table is missing country ${country.id}`);
      continue;
    }
    checkSource(cited.source, `truth country ${country.id}`, err);
    if (cited.capital !== country.capital) {
      err("capital-mismatch", `${country.id} capital ${country.capital} != cited ${cited.capital}`);
    }
    if (!sameSet(country.borders, cited.borders)) {
      err("border-mismatch", `${country.id} borders do not match the cited truth table`);
    }
  }
  for (const id of Object.keys(truthCountries)) {
    if (!countryById.has(id)) err("truth-extra", `truth table country ${id} is not in world.json`);
  }

  for (const maker of makers) {
    if (!maker || typeof maker.id !== "string") continue;
    const cited = truthMakers[maker.id];
    if (!cited) {
      err("uncited", `truth table is missing maker ${maker.id}`);
      continue;
    }
    checkSource(cited.source, `truth maker ${maker.id}`, err);
    if (cited.countryId !== maker.countryId) {
      err("homeland-mismatch", `${maker.id} countryId ${maker.countryId} != cited ${cited.countryId}`);
    }
  }
  for (const id of Object.keys(truthMakers)) {
    if (!makerById.has(id)) err("truth-extra", `truth table maker ${id} is not in world.json`);
  }

  const continentCount = new Set(countries.map((country) => country.continent).filter((name) => CONTINENTS.includes(name))).size;
  return {
    ok: errors.length === 0,
    errors,
    counts: {
      countries: countries.length,
      makers: makers.length,
      continents: continentCount,
    },
  };
}

export function loadJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

export function dataPaths() {
  const root = dirname(dirname(fileURLToPath(import.meta.url)));
  return {
    world: join(root, "data", "world.json"),
    truth: join(root, "data", "truth-table.json"),
  };
}

function runCli() {
  const paths = dataPaths();
  const result = validateWorld(loadJson(paths.world), loadJson(paths.truth));
  console.log(result.ok ? "ok" : "fail");
  console.log(`countries ${result.counts.countries}`);
  console.log(`makers ${result.counts.makers}`);
  console.log(`continents ${result.counts.continents}`);
  if (!result.ok) {
    for (const error of result.errors) console.error(`${error.code}: ${error.message}`);
    process.exit(1);
  }
}

const invoked = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invoked) runCli();
