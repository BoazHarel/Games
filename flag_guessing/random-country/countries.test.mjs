import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COUNTRIES, createCountryDeck } from './countries.mjs';
import { featuresForIso3, projectEquirectangular } from './map.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(dir, '..', '..');
const HEBREW = /\p{Script=Hebrew}/u;
const LATIN = /\p{Script=Latin}/u;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('every random-country record has both names, both capitals, a flag, and a map location', () => {
  assert.ok(COUNTRIES.length >= 190, 'expected the UN member set');
  const ids = new Set();
  for (const country of COUNTRIES) {
    assert.equal(typeof country.iso2, 'string');
    assert.match(country.iso2, /^[a-z]{2}$/);
    assert.ok(!ids.has(country.iso2), 'duplicate ' + country.iso2);
    ids.add(country.iso2);

    assert.ok(country.nameHe && HEBREW.test(country.nameHe), country.iso2 + ' Hebrew name');
    assert.ok(country.nameEn && LATIN.test(country.nameEn), country.iso2 + ' English name');
    assert.ok(country.capitalHe && HEBREW.test(country.capitalHe), country.iso2 + ' Hebrew capital');
    assert.ok(country.capitalEn && LATIN.test(country.capitalEn), country.iso2 + ' English capital');

    assert.equal(typeof country.lat, 'number');
    assert.equal(typeof country.lon, 'number');
    assert.ok(country.lat >= -90 && country.lat <= 90, country.iso2 + ' lat');
    assert.ok(country.lon >= -180 && country.lon <= 180, country.iso2 + ' lon');

    const flagPath = path.join(dir, country.flag);
    assert.equal(path.extname(flagPath), '.svg', country.iso2);
    const svg = fs.readFileSync(flagPath, 'utf8');
    assert.match(svg, /<svg[\s>]/i, country.iso2 + ' flag');
  }
});

test('map location lands on the bundled world map, and most countries can be highlighted', () => {
  const world = JSON.parse(fs.readFileSync(path.join(dir, 'world.geojson'), 'utf8'));
  assert.equal(world.type, 'FeatureCollection');
  assert.ok(world.features.length > 100);

  const width = 1000;
  const height = 500;
  let highlighted = 0;
  for (const country of COUNTRIES) {
    const point = projectEquirectangular(country.lon, country.lat, width, height);
    assert.ok(point.x >= 0 && point.x <= width, country.iso2 + ' x');
    assert.ok(point.y >= 0 && point.y <= height, country.iso2 + ' y');
    const shapes = featuresForIso3(world, country.iso3);
    if (shapes.length > 0) highlighted += 1;
  }

  const israel = COUNTRIES.find((country) => country.iso2 === 'il');
  const israelPoint = projectEquirectangular(israel.lon, israel.lat, width, height);
  assert.ok(israelPoint.x > width * 0.55 && israelPoint.x < width * 0.7);
  assert.ok(israelPoint.y > height * 0.3 && israelPoint.y < height * 0.5);

  assert.ok(highlighted >= 160, 'highlighted ' + highlighted);
  for (const code of ['ISR', 'USA', 'FRA', 'NOR', 'SSD', 'ZAF', 'JPN', 'BRA']) {
    assert.ok(featuresForIso3(world, code).length > 0, code);
  }
});

test('Next never repeats the country just shown, and a pass visits every country', () => {
  const deck = createCountryDeck(COUNTRIES, mulberry32(7));
  const firstPass = new Set();
  let previous = null;
  for (let i = 0; i < COUNTRIES.length; i++) {
    const country = deck.next();
    assert.ok(COUNTRIES.includes(country));
    if (previous) assert.notEqual(country.iso2, previous);
    previous = country.iso2;
    firstPass.add(country.iso2);
  }
  assert.equal(firstPass.size, COUNTRIES.length);

  for (let i = 0; i < 400; i++) {
    const country = deck.next();
    assert.notEqual(country.iso2, previous);
    previous = country.iso2;
  }
});

test('a two-country deck still refuses an immediate repeat', () => {
  const pair = [COUNTRIES[0], COUNTRIES[1]];
  const deck = createCountryDeck(pair, Math.random);
  let previous = deck.next().iso2;
  for (let i = 0; i < 40; i++) {
    const next = deck.next().iso2;
    assert.notEqual(next, previous);
    previous = next;
  }
});

test('the menu offers Random country and the older modes, with Hebrew set to RTL', () => {
  const html = fs.readFileSync(path.join(repoRoot, 'flag_guessing', 'flags_guess.html'), 'utf8');
  const boot = fs.readFileSync(path.join(dir, 'boot.mjs'), 'utf8');

  assert.match(html, /startGame\('random'\)/);
  assert.match(html, /Random country/);
  assert.match(html, /startGame\('flags'\)/);
  assert.match(html, /startGame\('globes'\)/);
  assert.match(html, /startGame\('names'\)/);
  assert.match(html, /id="rc-next"/);
  assert.match(boot, /createCountryDeck\(COUNTRIES\)/);

  for (const id of ['rc-name-he', 'rc-cap-he']) {
    const tag = html.match(new RegExp(`<[^>]*id="${id}"[^>]*>`));
    assert.ok(tag, id);
    assert.match(tag[0], /dir="rtl"/);
    assert.match(tag[0], /lang="he"/);
  }
  for (const id of ['rc-name-en', 'rc-cap-en']) {
    const tag = html.match(new RegExp(`<[^>]*id="${id}"[^>]*>`));
    assert.ok(tag, id);
    assert.match(tag[0], /dir="ltr"/);
    assert.match(tag[0], /lang="en"/);
  }
});
