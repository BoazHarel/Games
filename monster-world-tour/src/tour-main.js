import { getCountryMakerViews, loadWorldData } from './world-loader.js';
import { countBehind, countGlobeSummary, createSessionSeen, markCountryVisited } from './tour-counters.js';
import { createDrivingSim } from './driving-sim.js';
import { createAudioRoar } from './audio-roar.js';
import { createTourRenderer3D } from './renderer-tour-3d.js';
import { createFpsMeter } from './fps-meter.js';
import { renderFlagDataUrl } from './flag-art.js';
import { USE_REAL_LOGOS } from './flags.js';
import {
  getMakerLogoInfo,
  getMakerPaintPalette,
  getOrderedMakers,
  resolveUseRealLogos,
} from './logo-resolver.js';

const params = new URLSearchParams(window.location.search);
const isBenchMode = params.get('bench') === '1' || params.get('fps') === '1';
const benchSceneParam = params.get('scene') || params.get('benchScene') || 'default';
const initialModeParam = params.get('mode') || '';
const logosParam = params.get('logos');

const SPOTLIGHT_IDS = ['IT', 'JP', 'SE', 'US', 'BR', 'AU'];
const SPOTLIGHT_SET = new Set(SPOTLIGHT_IDS);

const CONTINENT_VIEWS = [
  { id: 'ALL', color: null, lon: 72, lat: 22 },
  { id: 'Europe', color: '#a78bfa', lon: 14, lat: 48 },
  { id: 'Africa', color: '#22c55e', lon: 18, lat: 8 },
  { id: 'Asia', color: '#facc15', lon: 96, lat: 30 },
  { id: 'North America', color: '#fb923c', lon: -96, lat: 36 },
  { id: 'South America', color: '#f472b6', lon: -62, lat: -16 },
  { id: 'Oceania', color: '#f87171', lon: 136, lat: -22 },
];

const MAX_FLOATING_LABELS = 4;

const canvas = document.getElementById('game-canvas');
const globeUi = document.getElementById('globe-ui');
const garageUi = document.getElementById('garage-ui');
const stadiumUi = document.getElementById('stadium-ui');
const globePinLayer = document.getElementById('globe-pin-layer');
const continentBar = document.getElementById('continent-bar');
const globeDock = document.getElementById('globe-dock');
const elUnseenCountries = document.querySelector('[data-role="unseen-countries"]');
const elUnseenMakers = document.querySelector('[data-role="unseen-makers"]');
const spectacleFlash = document.getElementById('spectacle-flash');

const btnModeGarage = document.getElementById('btn-mode-garage');
const btnModeFree = document.getElementById('btn-mode-free');
const btnModeHunt = document.getElementById('btn-mode-hunt');

const btnGarageBack = document.getElementById('btn-garage-back');
const btnGarageFree = document.getElementById('btn-garage-free');
const btnGarageHunt = document.getElementById('btn-garage-hunt');
const btnGarageRev = document.getElementById('btn-garage-rev');
const garageEquippedPill = document.getElementById('garage-equipped-pill');
const garageEquippedLogo = document.getElementById('garage-equipped-logo');
const garageEquippedFlag = document.getElementById('garage-equipped-flag');
const garageRevCountEl = document.getElementById('garage-rev-count');
const garageLogoTray = document.getElementById('garage-logo-tray');

const btnBackGlobe = document.getElementById('btn-back-globe');
const btnStadiumGarage = document.getElementById('btn-stadium-garage');
const stadiumFlagImg = document.getElementById('stadium-flag-img');
const stadiumEquippedLogo = document.getElementById('stadium-equipped-logo');
const stadiumCountryName = document.getElementById('stadium-country-name');
const crushCountEl = document.getElementById('crush-count');
const huntTargetCue = document.getElementById('hunt-target-cue');
const huntTargetImg = document.getElementById('hunt-target-img');
const huntStarEls = Array.from(document.querySelectorAll('#hunt-round-stars .hunt-star'));

const soundButtons = [
  document.getElementById('btn-mute-globe'),
  document.getElementById('btn-mute-garage'),
  document.getElementById('btn-mute-stadium'),
];

const btnZoomIn = document.getElementById('btn-zoom-in');
const btnZoomOut = document.getElementById('btn-zoom-out');

const audio = createAudioRoar();
const seen = createSessionSeen();

let world = null;
let sim = null;
let renderer = null;
let fpsMeter = null;
let activeContinent = 'ALL';
let useRealOverride = logosParam === 'alt' ? false : logosParam === 'real' ? true : null;
let garageTrayBuilt = false;
const floatingChips = [];

let firstTapHandled = false;
const spectacleMetrics = {
  firstTapAtMs: null,
  spectacleStartedAtMs: null,
  tapToSpectacleMs: null,
};

function triggerFirstTapSpectacle(clientX, clientY, tapTimestampMs) {
  if (!firstTapHandled) {
    firstTapHandled = true;
    spectacleMetrics.firstTapAtMs = tapTimestampMs;

    audio.unlockAndRoar(tapTimestampMs);

    if (spectacleFlash) {
      const x = Number.isFinite(clientX) ? clientX : window.innerWidth * 0.5;
      const y = Number.isFinite(clientY) ? clientY : window.innerHeight * 0.5;
      spectacleFlash.style.left = `${x}px`;
      spectacleFlash.style.top = `${y}px`;
      spectacleFlash.classList.add('is-active');
      spectacleMetrics.spectacleStartedAtMs = performance.now();
      spectacleMetrics.tapToSpectacleMs = Math.max(
        0,
        spectacleMetrics.spectacleStartedAtMs - tapTimestampMs
      );
      requestAnimationFrame(() => {
        spectacleFlash.classList.remove('is-active');
      });
    }

    if (sim) {
      sim.triggerSpectacle();
    }
  }
}

function handleFirstGesture(ev) {
  if (firstTapHandled) return;
  const tapTs = performance.now();
  let cx = window.innerWidth * 0.5;
  let cy = window.innerHeight * 0.5;
  if (ev.touches && ev.touches[0]) {
    cx = ev.touches[0].clientX;
    cy = ev.touches[0].clientY;
  } else if (typeof ev.clientX === 'number') {
    cx = ev.clientX;
    cy = ev.clientY;
  }
  triggerFirstTapSpectacle(cx, cy, tapTs);
}

document.addEventListener('pointerdown', handleFirstGesture, { capture: true });
document.addEventListener('touchstart', handleFirstGesture, { capture: true, passive: true });

function syncSoundButtons() {
  const muted = audio.isMuted();
  for (const btn of soundButtons) {
    if (btn) btn.classList.toggle('is-muted', muted);
  }
}

for (const btn of soundButtons) {
  if (!btn) continue;
  btn.addEventListener('click', () => {
    audio.setMuted(!audio.isMuted());
    syncSoundButtons();
  });
}

const TINY_CAR_ICO = `<svg viewBox="0 0 24 24" class="ico-badge-car" aria-hidden="true"><path d="M3 14l2-5h14l2 5v4h-2a2 2 0 1 1-4 0H9a2 2 0 1 1-4 0H3v-4z" fill="currentColor"/></svg>`;

function renderBadgeMarkup(visited, makerCount) {
  if (visited) return '✓';
  if (makerCount > 0) return `${TINY_CAR_ICO}<span>${makerCount}</span>`;
  return '';
}

function getDockCountries() {
  if (!world) return [];
  if (activeContinent === 'ALL') {
    const spotlight = SPOTLIGHT_IDS.map((id) => world.countriesById.get(id)).filter(Boolean);
    return spotlight.length > 0 ? spotlight : world.countries.slice(0, 8);
  }
  return world.countriesByContinent.get(activeContinent) || [];
}

function renderContinentBar() {
  continentBar.innerHTML = '';
  for (const view of CONTINENT_VIEWS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `cont-btn${activeContinent === view.id ? ' is-active' : ''}`;
    btn.dataset.continent = view.id;
    btn.setAttribute('aria-label', view.id === 'ALL' ? 'All continents' : view.id);
    if (view.color) {
      btn.innerHTML = `<span class="cont-dot" style="background:${view.color}"></span>`;
    } else {
      btn.innerHTML = `<svg viewBox="0 0 24 24" class="cont-dot" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.8"/><path d="M2 12h20M12 2a14 14 0 0 1 0 20M12 2a14 14 0 0 0 0 20" fill="none" stroke="#0369a1" stroke-width="1.5"/></svg>`;
    }
    btn.addEventListener('click', () => {
      activeContinent = view.id;
      lastPinSyncMs = -999;
      if (sim) sim.setGlobeView(view.lon, view.lat);
      renderContinentBar();
      renderDockCards();
      updateCountersUI();
    });
    continentBar.appendChild(btn);
  }
}

function renderDockCards() {
  globeDock.innerHTML = '';
  const list = getDockCountries();

  for (const country of list) {
    const behind = countBehind(world, seen, { kind: 'country', id: country.id });
    const visited = seen.countries.has(country.id);
    const makerCount = behind.makers.length;
    const badgeHtml = renderBadgeMarkup(visited, makerCount);

    const card = document.createElement('button');
    card.type = 'button';
    card.className = `dock-card${visited ? ' is-visited' : ''}`;
    card.dataset.countryId = country.id;
    card.setAttribute('aria-label', `Visit ${country.name}`);
    card.innerHTML = `
      <img class="dock-flag" src="${renderFlagDataUrl(country)}" alt="${country.name} flag">
      <span class="dock-name">${country.name}</span>
      <span class="dock-count"${badgeHtml ? '' : ' style="display:none"'}>${badgeHtml}</span>
    `;
    card.addEventListener('click', () => openCountryStadium(country));
    globeDock.appendChild(card);
  }
}

function buildFloatingChipPool() {
  globePinLayer.innerHTML = '';
  floatingChips.length = 0;

  for (let i = 0; i < MAX_FLOATING_LABELS; i++) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'globe-pin-chip';
    chip.style.display = 'none';
    chip.innerHTML = `
      <img class="pin-flag" src="" alt="">
      <span class="pin-label-name"></span>
      <span class="pin-badge"></span>
    `;
    chip.addEventListener('click', () => {
      const cid = chip.dataset.countryId;
      const country = cid && world ? world.countriesById.get(cid) : null;
      if (country) openCountryStadium(country);
    });
    globePinLayer.appendChild(chip);
    floatingChips.push({
      el: chip,
      flagImg: chip.querySelector('.pin-flag'),
      nameEl: chip.querySelector('.pin-label-name'),
      badgeEl: chip.querySelector('.pin-badge'),
      lastCountryId: null,
      lastBadgeKey: null,
      lastX: -9999,
      lastY: -9999,
    });
  }
}

function updateCountersUI() {
  if (!world) return;
  const summary = countGlobeSummary(world, seen);
  elUnseenCountries.textContent = String(summary.unseenCountries);
  elUnseenMakers.textContent = String(summary.unseenMakers);

  for (const card of globeDock.querySelectorAll('.dock-card')) {
    const cid = card.dataset.countryId;
    const behind = countBehind(world, seen, { kind: 'country', id: cid });
    const visited = seen.countries.has(cid);
    card.classList.toggle('is-visited', visited);
    const badge = card.querySelector('.dock-count');
    if (badge) {
      const markup = renderBadgeMarkup(visited, behind.makers.length);
      badge.innerHTML = markup;
      badge.style.display = markup ? 'inline-flex' : 'none';
    }
  }
}

function getEquippedMaker() {
  if (!world) return null;
  const id = sim ? sim.state.equippedMakerId : 'ferrari';
  return world.makersById.get(id) || world.makers[0] || null;
}

function getPreferredGalCountry() {
  if (!world) return null;
  const maker = getEquippedMaker();
  if (maker) {
    const home = world.countriesById.get(maker.countryId);
    if (home) return home;
  }
  return world.countriesById.get('IT') || world.countries[0] || null;
}

function syncEquippedMakerUI(applyBrandPaint = true) {
  if (!world || !renderer) return;
  const maker = getEquippedMaker();
  if (!maker) return;
  const info = getMakerLogoInfo(maker, useRealOverride);
  const homeCountry = world.countriesById.get(maker.countryId) || world.countries[0];
  const palette = getMakerPaintPalette(maker.id, homeCountry);

  renderer.setTruckBadge(info.src, palette, applyBrandPaint);

  if (garageEquippedLogo) {
    garageEquippedLogo.src = info.src;
    garageEquippedLogo.alt = info.name;
  }
  if (garageEquippedFlag && homeCountry) {
    garageEquippedFlag.src = renderFlagDataUrl(homeCountry);
    garageEquippedFlag.alt = `${homeCountry.name} flag`;
  }
  if (garageEquippedPill) {
    garageEquippedPill.dataset.countryId = homeCountry ? homeCountry.id : '';
    garageEquippedPill.setAttribute('aria-label', `${info.name} from ${homeCountry ? homeCountry.name : ''}`);
  }
  if (stadiumEquippedLogo) {
    stadiumEquippedLogo.src = info.src;
    stadiumEquippedLogo.alt = info.name;
  }
  if (garageLogoTray) {
    for (const tile of garageLogoTray.querySelectorAll('.garage-logo-tile')) {
      tile.classList.toggle('is-selected', tile.dataset.makerId === maker.id);
    }
  }
}

function buildGarageLogoTray(forceRebuild = false) {
  if (!world || !garageLogoTray) return;
  if (garageTrayBuilt && !forceRebuild) return;
  garageTrayBuilt = true;
  garageLogoTray.innerHTML = '';

  const ordered = getOrderedMakers(world.makers);
  const selectedId = sim ? sim.state.equippedMakerId : 'ferrari';

  for (const maker of ordered) {
    const info = getMakerLogoInfo(maker, useRealOverride);
    const homeCountry = world.countriesById.get(maker.countryId);
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = `garage-logo-tile${maker.id === selectedId ? ' is-selected' : ''}`;
    tile.dataset.makerId = maker.id;
    tile.dataset.logoId = info.logoId;
    tile.setAttribute('aria-label', info.name);

    const logoImg = document.createElement('img');
    logoImg.className = 'tile-logo';
    logoImg.src = info.src;
    logoImg.alt = info.name;
    tile.appendChild(logoImg);

    if (homeCountry) {
      const flagImg = document.createElement('img');
      flagImg.className = 'tile-flag';
      flagImg.src = renderFlagDataUrl(homeCountry);
      flagImg.alt = `${homeCountry.name} flag`;
      tile.appendChild(flagImg);
    }

    tile.addEventListener('click', () => {
      if (sim) sim.selectGarageMaker(maker.id);
    });
    garageLogoTray.appendChild(tile);
  }
}

function syncLogoHuntUI() {
  if (!world || !sim || !renderer || sim.state.activeScene !== 'logo-hunt') return;
  const lh = sim.state.logoHunt;
  const urlByMaker = {};
  for (const tgt of lh.targets) {
    const m = world.makersById.get(tgt.makerId);
    if (m) {
      urlByMaker[m.id] = getMakerLogoInfo(m, useRealOverride).src;
    }
  }
  renderer.updateLogoHuntBillboards(lh.targets, urlByMaker);

  const targetMaker = lh.targetMakerId ? world.makersById.get(lh.targetMakerId) : null;
  if (targetMaker && huntTargetImg) {
    const info = getMakerLogoInfo(targetMaker, useRealOverride);
    huntTargetImg.src = info.src;
    huntTargetImg.alt = info.name;
  }

  const litCount = lh.roundsCompleted === 0 ? 0 : ((lh.roundsCompleted - 1) % 3) + 1;
  huntStarEls.forEach((star, idx) => {
    star.classList.toggle('is-lit', lh.roundsCompleted >= 3 || idx < litCount);
  });
}

function syncSceneUI(sceneName) {
  const isGlobe = sceneName === 'globe';
  const isGarage = sceneName === 'garage';
  const isArena = !isGlobe && !isGarage;
  const isGalArena = sceneName === 'free-smash' || sceneName === 'logo-hunt';

  globeUi.classList.toggle('is-hidden', !isGlobe);
  if (garageUi) garageUi.classList.toggle('is-hidden', !isGarage);
  stadiumUi.classList.toggle('is-hidden', !isArena);

  stadiumUi.classList.toggle('is-gal-mode', isGalArena);
  stadiumUi.dataset.galMode = isGalArena ? sceneName : '';
  if (stadiumEquippedLogo) {
    stadiumEquippedLogo.classList.toggle('is-hidden', !isGalArena);
  }
  if (huntTargetCue) {
    huntTargetCue.classList.toggle('is-hidden', sceneName !== 'logo-hunt');
  }
}

function openGarage(makerId = null) {
  if (!sim || !renderer) return;
  buildGarageLogoTray(false);
  sim.enterGarage(makerId || sim.state.equippedMakerId);
  if (garageRevCountEl) garageRevCountEl.textContent = String(sim.state.garage.revCount);
  syncSceneUI('garage');
  syncEquippedMakerUI(true);
}

function openCountryStadium(country) {
  if (!country || !sim || !renderer) return;
  markCountryVisited(seen, world, country.id);
  renderer.applyCountryTheme(country);
  sim.enterCountry(country);

  stadiumFlagImg.src = renderFlagDataUrl(country);
  stadiumFlagImg.alt = `${country.name} flag`;
  stadiumCountryName.textContent = country.name;
  crushCountEl.textContent = String(sim.state.stadium.crushCount);

  syncSceneUI('stadium');
  syncEquippedMakerUI(false);
  audio.playRoar();
  updateCountersUI();
}

function openFreeSmash(country = null) {
  if (!sim || !renderer || !world) return;
  const c = country || getPreferredGalCountry();
  if (!c) return;
  renderer.applyCountryTheme(c);
  sim.enterFreeSmash(c);

  stadiumFlagImg.src = renderFlagDataUrl(c);
  stadiumFlagImg.alt = `${c.name} flag`;
  stadiumCountryName.textContent = c.name;
  crushCountEl.textContent = String(sim.state.stadium.crushCount);

  syncSceneUI('free-smash');
  syncEquippedMakerUI(true);
  audio.playRoar();
}

function openLogoHunt(country = null, seed = null) {
  if (!sim || !renderer || !world) return;
  const c = country || getPreferredGalCountry();
  if (!c) return;
  renderer.applyCountryTheme(c);
  sim.enterLogoHunt(world, c, seed);

  stadiumFlagImg.src = renderFlagDataUrl(c);
  stadiumFlagImg.alt = `${c.name} flag`;
  stadiumCountryName.textContent = c.name;
  crushCountEl.textContent = String(sim.state.stadium.crushCount);

  syncSceneUI('logo-hunt');
  syncEquippedMakerUI(true);
  syncLogoHuntUI();
  audio.playRoar();
}

function goBackToGlobe() {
  if (!sim) return;
  sim.returnToGlobe();
  lastPinSyncMs = -999;
  syncSceneUI('globe');
  updateCountersUI();
}

let lastPinSyncMs = -999;
let activeChosenCountries = [];

function syncFloatingPins(nowMs = performance.now(), forceSync = false) {
  if (!world || !renderer || !sim || sim.state.activeScene !== 'globe') return;
  const projected = renderer.projectCountries(world.countries);

  if (forceSync || nowMs - lastPinSyncMs >= 150) {
    lastPinSyncMs = nowMs;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const minY = 152;
    const maxY = h - 156;
    const minX = 110;
    const maxX = w - 110;

    const candidates = [];
    for (let i = 0; i < projected.length; i++) {
      const p = projected[i];
      // Hide edge/limb and backside labels so markers never crowd the rim and always point at a landmass
      if (!p.visible || p.facing < 0.42) continue;
      if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) continue;
      const c = world.countries[i];
      const contMatch = activeContinent !== 'ALL' && c.continent === activeContinent ? 2.5 : 0;
      const hasMakers = c.makerIds && c.makerIds.length > 0 ? 0.65 : 0;
      const spotlightBoost = SPOTLIGHT_SET.has(c.id) ? 0.55 : 0;
      const score = contMatch + hasMakers + spotlightBoost + p.facing;
      candidates.push({ index: i, c, x: p.x, y: p.y, score });
    }

    candidates.sort((a, b) => b.score - a.score);

    activeChosenCountries = [];
    for (let i = 0; i < candidates.length && activeChosenCountries.length < MAX_FLOATING_LABELS; i++) {
      const cand = candidates[i];
      let overlaps = false;
      for (let j = 0; j < activeChosenCountries.length; j++) {
        if (
          Math.abs(cand.x - activeChosenCountries[j].x) < 196 &&
          Math.abs(cand.y - activeChosenCountries[j].y) < 66
        ) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) activeChosenCountries.push({ index: cand.index, c: cand.c, x: cand.x, y: cand.y });
    }
  }

  for (let i = 0; i < floatingChips.length; i++) {
    const slot = floatingChips[i];
    const item = activeChosenCountries[i];
    if (!item) {
      if (slot.lastCountryId !== null) {
        slot.el.style.display = 'none';
        slot.lastCountryId = null;
        slot.lastBadgeKey = null;
      }
      continue;
    }

    const c = item.c;
    const p = projected[item.index];
    if (!p || !p.visible || p.facing < 0.34) {
      if (slot.lastCountryId !== null) {
        slot.el.style.display = 'none';
        slot.lastCountryId = null;
        slot.lastBadgeKey = null;
      }
      continue;
    }

    const visited = seen.countries.has(c.id);
    if (slot.lastCountryId !== c.id) {
      slot.lastCountryId = c.id;
      slot.el.dataset.countryId = c.id;
      slot.el.setAttribute('aria-label', `${c.name} pin`);
      slot.flagImg.src = renderFlagDataUrl(c);
      slot.nameEl.textContent = c.name;
      slot.el.style.display = 'inline-flex';
      slot.lastBadgeKey = null;
      slot.lastX = -9999;
      slot.lastY = -9999;
    }

    const badgeKey = `${visited ? 1 : 0}:${c.makerIds ? c.makerIds.length : 0}:${seen.makers.size}`;
    if (slot.lastBadgeKey !== badgeKey) {
      slot.lastBadgeKey = badgeKey;
      const behind = countBehind(world, seen, { kind: 'country', id: c.id });
      const markup = renderBadgeMarkup(visited, behind.makers.length);
      slot.badgeEl.innerHTML = markup;
      slot.badgeEl.style.display = markup ? 'inline-flex' : 'none';
      slot.el.classList.toggle('is-visited', visited);
    }

    if (Math.abs(p.x - slot.lastX) >= 0.8 || Math.abs(p.y - slot.lastY) >= 0.8) {
      slot.lastX = p.x;
      slot.lastY = p.y;
      slot.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, calc(-100% - 10px))`;
    }
  }
}

function wirePedal(element, pedalKey, onTapOnly) {
  if (!element) return;
  const activePointers = new Set();

  const updatePressed = () => {
    const isDown = activePointers.size > 0;
    element.classList.toggle('is-pressed', isDown);
    if (sim && !onTapOnly) {
      sim.setInputs({ [pedalKey]: isDown });
    }
  };

  element.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    activePointers.add(e.pointerId);
    if (element.setPointerCapture) {
      try {
        element.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic pointer events
      }
    }
    if (onTapOnly) {
      element.classList.add('is-pressed');
      onTapOnly();
    } else {
      updatePressed();
    }
  });

  const release = (e) => {
    activePointers.delete(e.pointerId);
    if (onTapOnly) {
      if (activePointers.size === 0) element.classList.remove('is-pressed');
    } else {
      updatePressed();
    }
  };

  element.addEventListener('pointerup', release);
  element.addEventListener('pointercancel', release);
  element.addEventListener('lostpointercapture', release);
}

function setupControls() {
  btnBackGlobe.addEventListener('click', goBackToGlobe);
  if (btnStadiumGarage) btnStadiumGarage.addEventListener('click', () => openGarage());
  if (btnModeGarage) btnModeGarage.addEventListener('click', () => openGarage());
  if (btnModeFree) btnModeFree.addEventListener('click', () => openFreeSmash());
  if (btnModeHunt) btnModeHunt.addEventListener('click', () => openLogoHunt());

  if (btnGarageBack) btnGarageBack.addEventListener('click', goBackToGlobe);
  if (btnGarageFree) btnGarageFree.addEventListener('click', () => openFreeSmash());
  if (btnGarageHunt) btnGarageHunt.addEventListener('click', () => openLogoHunt());
  if (btnGarageRev) {
    btnGarageRev.addEventListener('click', () => {
      if (sim) sim.triggerGarageRev();
    });
  }
  if (garageEquippedPill) {
    garageEquippedPill.addEventListener('click', () => {
      const cid = garageEquippedPill.dataset.countryId;
      const c = cid && world ? world.countriesById.get(cid) : null;
      if (c) openCountryStadium(c);
    });
  }
  if (huntTargetCue) {
    huntTargetCue.addEventListener('click', () => {
      if (sim) sim.pulseLogoHuntHint();
    });
  }

  btnZoomIn.addEventListener('click', () => {
    if (sim) sim.zoomGlobe(1.18);
  });
  btnZoomOut.addEventListener('click', () => {
    if (sim) sim.zoomGlobe(0.85);
  });

  wirePedal(document.getElementById('pedal-left'), 'left');
  wirePedal(document.getElementById('pedal-right'), 'right');
  wirePedal(document.getElementById('pedal-go'), 'go');
  wirePedal(document.getElementById('pedal-jump'), 'jump');
  wirePedal(document.getElementById('pedal-nitro'), 'nitro');
  wirePedal(document.getElementById('pedal-horn'), 'horn', () => {
    if (sim) sim.triggerHorn();
  });

  const keyMap = {
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    ArrowUp: 'go',
    KeyW: 'go',
    Space: 'jump',
    ShiftLeft: 'nitro',
    ShiftRight: 'nitro',
    KeyH: 'horn',
  };
  window.addEventListener('keydown', (e) => {
    if (!sim) return;
    const sc = sim.state.activeScene;
    if (sc !== 'stadium' && sc !== 'free-smash' && sc !== 'logo-hunt') return;
    const key = keyMap[e.code];
    if (key) {
      e.preventDefault();
      sim.setInputs({ [key]: true });
    }
  });
  window.addEventListener('keyup', (e) => {
    if (!sim) return;
    const key = keyMap[e.code];
    if (key) {
      sim.setInputs({ [key]: false });
    }
  });

  const pointers = new Map();
  let prevPinchDist = null;
  let dragStart = null;
  let dragMoved = false;

  canvas.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      dragStart = { x: e.clientX, y: e.clientY };
      dragMoved = false;
      prevPinchDist = null;
    } else if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      prevPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId) || !sim) return;
    const prev = pointers.get(e.pointerId);
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const sc = sim.state.activeScene;
    if (sc === 'garage') {
      if (dragStart && Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y) > 6) {
        dragMoved = true;
      }
      sim.dragGarage(dx * 0.012);
      return;
    }

    if (sc !== 'globe') return;

    if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (prevPinchDist && dist > 10) {
        sim.zoomGlobe(dist / prevPinchDist);
      }
      prevPinchDist = dist;
      dragMoved = true;
      return;
    }

    if (dragStart && Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y) > 6) {
      dragMoved = true;
    }
    sim.dragGlobe(-dx * 0.42, dy * 0.28);
  });

  function endCanvasPointer(e) {
    if (!pointers.has(e.pointerId)) return;
    const wasSingle = pointers.size === 1;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) prevPinchDist = null;

    if (wasSingle && !dragMoved && sim && renderer) {
      if (sim.state.activeScene === 'garage') {
        if (renderer.isPointOnGarageTruck(e.clientX, e.clientY)) {
          sim.triggerGarageRev();
        }
        return;
      }
      if (sim.state.activeScene === 'globe' && world) {
        const hit = renderer.pickCountryAt(e.clientX, e.clientY, world.countries, 48);
        if (hit) {
          openCountryStadium(hit);
        } else {
          sim.triggerSpectacle();
          audio.playFirework();
        }
      }
    }
  }

  window.addEventListener('pointerup', endCanvasPointer);
  window.addEventListener('pointercancel', endCanvasPointer);

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!sim || sim.state.activeScene !== 'globe') return;
      e.preventDefault();
      sim.zoomGlobe(e.deltaY < 0 ? 1.09 : 0.92);
    },
    { passive: false }
  );
}

async function init() {
  audio.prepare();
  world = await loadWorldData();

  sim = createDrivingSim({
    onEvent: (type, payload) => {
      if (type === 'jump' || type === 'rampLaunch') audio.playJump();
      else if (type === 'horn') audio.playHorn();
      else if (type === 'nitro') audio.playRoar();
      else if (type === 'garageRev') {
        audio.playRev(payload?.pitchFactor || 1.0);
        if (garageRevCountEl) garageRevCountEl.textContent = String(sim.state.garage.revCount);
      } else if (type === 'selectMaker') {
        syncEquippedMakerUI(true);
      } else if (type === 'logoHuntWin') {
        audio.playRoundWin();
        crushCountEl.textContent = String(sim.state.stadium.crushCount);
        syncLogoHuntUI();
      } else if (type === 'logoHuntNextRound') {
        syncLogoHuntUI();
      } else if (type === 'logoHuntHint') {
        audio.playHintPing();
      } else if (type === 'crush') {
        audio.playCrush();
        crushCountEl.textContent = String(sim.state.stadium.crushCount);
      } else if (type === 'firework') {
        audio.playFirework();
      }
    },
  });

  renderer = createTourRenderer3D(canvas, world.countries, (msg) => {
    if (fpsMeter) fpsMeter.recordError(msg);
  });

  renderContinentBar();
  renderDockCards();
  buildFloatingChipPool();
  updateCountersUI();
  setupControls();
  syncSoundButtons();
  syncEquippedMakerUI(true);

  window.addEventListener('resize', () => {
    renderer.resize();
  });

  if (isBenchMode) {
    const fpsRoot = document.getElementById('fps-root');
    const isDefaultBench = benchSceneParam === 'default';
    const startCountry = world.countriesById.get('IT') || world.countries[0];
    // Pre-initialize non-default bench scenes during the 500ms warmup so SVG decodes never hitch frame 0
    if (!isDefaultBench) {
      stadiumFlagImg.src = renderFlagDataUrl(startCountry);
      sim.startBenchRun(startCountry, benchSceneParam, world);
      syncSceneUI(sim.state.activeScene);
      if (sim.state.activeScene === 'garage') {
        buildGarageLogoTray(false);
        syncEquippedMakerUI(true);
      } else if (sim.state.activeScene === 'logo-hunt') {
        renderer.applyCountryTheme(startCountry);
        syncEquippedMakerUI(true);
        syncLogoHuntUI();
      } else if (sim.state.activeScene === 'free-smash') {
        renderer.applyCountryTheme(startCountry);
        syncEquippedMakerUI(true);
      }
    }
    fpsMeter = createFpsMeter({
      container: fpsRoot,
      engineLabel: isDefaultBench ? 'MWT-C3' : `MWT-${benchSceneParam.toUpperCase()}`,
      requireBothScenes: isDefaultBench,
      onMeasureStart: () => {
        stadiumFlagImg.src = renderFlagDataUrl(startCountry);
        sim.startBenchRun(startCountry, benchSceneParam, world);
        syncSceneUI(sim.state.activeScene);
        if (sim.state.activeScene === 'logo-hunt') syncLogoHuntUI();
      },
    });
  } else if (initialModeParam === 'garage') {
    openGarage();
  } else if (initialModeParam === 'free-smash') {
    openFreeSmash();
  } else if (initialModeParam === 'logo-hunt') {
    openLogoHunt();
  }

  window.__mwtAudio = {
    getTelemetry: () => audio.getTelemetry(),
    getSpectacleTelemetry: () => ({ ...spectacleMetrics }),
  };

  window.__mwtGame = {
    USE_REAL_LOGOS,
    getUseRealLogos: () => resolveUseRealLogos(useRealOverride),
    setUseRealLogos: (override) => {
      useRealOverride = override == null ? null : Boolean(override);
      if (garageTrayBuilt) buildGarageLogoTray(true);
      syncEquippedMakerUI(sim.state.activeScene !== 'stadium');
      if (sim.state.activeScene === 'logo-hunt') syncLogoHuntUI();
      return resolveUseRealLogos(useRealOverride);
    },
    getWorld: () => world,
    getMakerViews: (countryId, useReal) => {
      const c = world.countriesById.get(countryId);
      return c ? getCountryMakerViews(world, c, useReal) : [];
    },
    getState: () => ({
      activeScene: sim.state.activeScene,
      activeCountryId: sim.state.activeCountry?.id || null,
      equippedMakerId: sim.state.equippedMakerId,
      gal: { ...sim.state.gal },
      globe: { ...sim.state.globe },
      truck: { ...sim.state.stadium.truck },
      crushCount: sim.state.stadium.crushCount,
      counters: countGlobeSummary(world, seen),
    }),
    getGarageState: () => ({
      equippedMakerId: sim.state.equippedMakerId,
      revCount: sim.state.garage.revCount,
      bounceOffset: sim.state.garage.bounceOffset,
      turntableAngle: sim.state.garage.turntableAngle,
      activeSmokeCount: sim.state.garage.smoke.filter((p) => p.active).length,
    }),
    getLogoHuntState: () => ({
      round: sim.state.logoHunt.round,
      roundsCompleted: sim.state.logoHunt.roundsCompleted,
      targetMakerId: sim.state.logoHunt.targetMakerId,
      totalSmashes: sim.state.logoHunt.totalSmashes,
      roundCelebrateTimer: sim.state.logoHunt.roundCelebrateTimer,
      targets: sim.state.logoHunt.targets.map((t) => ({ ...t })),
    }),
    getThemeState: () => renderer.getThemeState(),
    enterCountry: (countryId) => {
      const c = world.countriesById.get(countryId);
      if (c) openCountryStadium(c);
    },
    enterGarage: (makerId) => openGarage(makerId),
    enterFreeSmash: (countryId) => {
      const c = countryId ? world.countriesById.get(countryId) : null;
      openFreeSmash(c);
    },
    enterLogoHunt: (seed) => openLogoHunt(null, seed),
    revGarage: () => sim.triggerGarageRev(),
    selectMaker: (makerId) => sim.selectGarageMaker(makerId),
    returnToGlobe: () => goBackToGlobe(),
    setGlobeView: (lonDeg, latDeg) => {
      sim.setGlobeView(lonDeg, latDeg);
      lastPinSyncMs = -999;
    },
    getVisibleFloatingLabels: () => {
      if (!world || !renderer) return [];
      const projected = renderer.projectCountries(world.countries);
      const out = [];
      for (const slot of floatingChips) {
        const cid = slot.lastCountryId;
        if (!cid || slot.el.style.display === 'none') continue;
        const idx = world.countries.findIndex((c) => c.id === cid);
        const p = idx >= 0 ? projected[idx] : null;
        out.push({
          id: cid,
          x: p ? p.x : slot.lastX,
          y: p ? p.y : slot.lastY,
          facing: p ? p.facing : 0,
        });
      }
      return out;
    },
    stepInputsForTest: (patch) => sim.setInputs(patch),
    themeAllCountriesForTest: () => {
      const prevScene = sim.state.activeScene;
      const prevCountry = sim.state.activeCountry;
      sim.state.activeScene = 'stadium';
      const results = [];
      for (const c of world.countries) {
        sim.state.activeCountry = c;
        renderer.applyCountryTheme(c);
        renderer.render(sim.state);
        results.push(renderer.getThemeState());
      }
      sim.state.activeScene = prevScene;
      sim.state.activeCountry = prevCountry;
      if (prevCountry) renderer.applyCountryTheme(prevCountry);
      renderer.render(sim.state);
      return results;
    },
  };

  let prevMs = performance.now();
  let lastScene = 'globe';

  function frame(nowMs) {
    let dtSec;
    if (fpsMeter) {
      dtSec = fpsMeter.tick(nowMs, renderer.getStats(), sim.state.activeScene);
    } else {
      dtSec = Math.max(0.001, (nowMs - prevMs) / 1000);
    }
    prevMs = nowMs;

    sim.step(dtSec);

    if (sim.state.activeScene !== lastScene) {
      lastScene = sim.state.activeScene;
      syncSceneUI(lastScene);
      if (lastScene !== 'globe' && lastScene !== 'garage' && sim.state.activeCountry) {
        renderer.applyCountryTheme(sim.state.activeCountry);
        stadiumFlagImg.src = renderFlagDataUrl(sim.state.activeCountry);
        stadiumCountryName.textContent = sim.state.activeCountry.name;
      }
      if (lastScene === 'logo-hunt') syncLogoHuntUI();
    }

    renderer.render(sim.state);
    if (sim.state.activeScene === 'globe') {
      syncFloatingPins(nowMs);
    } else if (sim.state.activeScene === 'garage') {
      if (garageRevCountEl) garageRevCountEl.textContent = String(sim.state.garage.revCount);
    } else {
      crushCountEl.textContent = String(sim.state.stadium.crushCount);
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

init().catch((err) => {
  console.error(err);
});
