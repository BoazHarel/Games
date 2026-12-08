import { getCountryMakerViews, loadWorldData } from './world-loader.js';
import { countBehind, countGlobeSummary, createSessionSeen } from './tour-counters.js';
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
import { createRun as createCupSimRun } from './sim.js';
import {
  applyGate,
  loadSave,
  progressCounters,
  recordCrush,
  recordCupShow,
  recordVisit,
  setTruckConfig,
  setWorld,
  updateSettings,
} from './storage.js';
import {
  buildPassportSummary,
  loadGarageRevCount,
  saveGarageRevCount,
} from './world-cup.js';

const params = new URLSearchParams(window.location.search);
const isBenchMode = params.get('bench') === '1' || params.get('fps') === '1';
const benchSceneParam = params.get('scene') || params.get('benchScene') || 'default';
const initialModeParam = params.get('mode') || '';
const logosParam = params.get('logos');

const SPOTLIGHT_IDS = ['IT', 'JP', 'SE', 'US', 'BR', 'AU'];
const SPOTLIGHT_SET = new Set(SPOTLIGHT_IDS);

const CONTINENT_VIEWS = [
  { id: 'ALL', color: null, lon: 72, lat: 22, zoom: 1.0 },
  { id: 'Europe', color: '#a78bfa', lon: 13, lat: 54, zoom: 1.36 },
  { id: 'Africa', color: '#22c55e', lon: 18, lat: 8, zoom: 1.18 },
  { id: 'Asia', color: '#facc15', lon: 96, lat: 30, zoom: 1.18 },
  { id: 'North America', color: '#fb923c', lon: -96, lat: 38, zoom: 1.22 },
  { id: 'South America', color: '#f472b6', lon: -62, lat: -18, zoom: 1.22 },
  { id: 'Oceania', color: '#f87171', lon: 136, lat: -24, zoom: 1.32 },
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
const btnOpenPassport = document.getElementById('btn-open-passport');
const globePassportBadge = document.getElementById('globe-passport-badge');
const offlineReadyBadge = document.getElementById('offline-ready-badge');

// World Cup HUD & Geo Gate controls (hidden in Gal modes)
const worldCupHud = document.getElementById('world-cup-hud');
const cupTimerPill = worldCupHud?.querySelector('.cup-timer-pill') || null;
const cupTimerText = document.getElementById('cup-timer-text');
const geoGatePromptEl = document.getElementById('geo-gate-prompt');
const geoGateDotsEl = document.getElementById('geo-gate-dots');
const btnStadiumFinish = document.getElementById('btn-stadium-finish');
const geoMissBanner = document.getElementById('geo-miss-banner');
const geoMissHintEl = document.getElementById('geo-miss-hint');
const btnGeoRetry = document.getElementById('btn-geo-retry');
const btnGeoSkip = document.getElementById('btn-geo-skip');
const geoPassToast = document.getElementById('geo-pass-toast');

// Fact Card modal
const factCardModal = document.getElementById('fact-card-modal');
const factFlagImg = document.getElementById('fact-flag-img');
const factCountryName = document.getElementById('fact-country-name');
const factCapitalEl = document.getElementById('fact-capital');
const factContinentEl = document.getElementById('fact-continent');
const factStatScore = document.getElementById('fact-stat-score');
const factStatGates = document.getElementById('fact-stat-gates');
const factStatStars = document.getElementById('fact-stat-stars');
const factTextEl = document.getElementById('fact-text');
const factStampsList = document.getElementById('fact-stamps-list');
const factMakersCol = document.getElementById('fact-makers-col');
const factMakersList = document.getElementById('fact-makers-list');
const btnFactClose = document.getElementById('btn-fact-close');
const btnFactNeighbor = document.getElementById('btn-fact-neighbor');
const btnFactPassport = document.getElementById('btn-fact-passport');
const btnFactReplay = document.getElementById('btn-fact-replay');
const btnFactGlobe = document.getElementById('btn-fact-globe');

// World Passport modal
const passportModal = document.getElementById('passport-modal');
const passportTotalCountries = document.getElementById('passport-total-countries');
const passportTotalStamps = document.getElementById('passport-total-stamps');
const passportTotalStars = document.getElementById('passport-total-stars');
const passportTabsEl = document.getElementById('passport-continent-tabs');
const passportGridEl = document.getElementById('passport-grid');
const btnPassportClose = document.getElementById('btn-passport-close');

const audio = createAudioRoar();
const seen = createSessionSeen();

let world = null;
let sim = null;
let renderer = null;
let fpsMeter = null;
let activeContinent = 'ALL';
let passportActiveContinent = 'ALL';
let activeCupRun = null;
let cupRunSeed = 1;
let passToastTimerId = null;
let useRealOverride = logosParam === 'alt' ? false : logosParam === 'real' ? true : null;
let garageTrayBuilt = false;
const floatingChips = [];

let firstTapHandled = false;
let skipMuteClick = false;

function muteButtonFromEvent(ev) {
  const raw = ev && ev.target;
  const node = raw && raw.nodeType === 1 ? raw : raw && raw.parentElement;
  if (!node || typeof node.closest !== 'function') return null;
  return node.closest('#btn-mute-globe, #btn-mute-garage, #btn-mute-stadium');
}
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
  // pointerdown reaches this capture listener before the mute button's click.
  // Apply mute first so unlock does not roar or schedule notes, then ignore that click
  // so it does not toggle sound back on.
  if (muteButtonFromEvent(ev)) {
    audio.setMuted(!audio.isMuted());
    updateSettings({ muted: audio.isMuted() });
    syncSoundButtons();
    skipMuteClick = true;
  }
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
document.addEventListener('visibilitychange', () => {
  audio.setPageHidden(document.hidden);
});

const offlineState = {
  supported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
  registered: false,
  ready: false,
  fullAssetsReady: false,
  assetCount: 0,
  scope: null,
  version: null,
  error: null,
};

let backgroundWarmScheduled = false;

function setOfflineReadyUI(isReady, meta = null) {
  offlineState.ready = Boolean(isReady);
  if (meta && typeof meta === 'object') {
    if (meta.version) offlineState.version = meta.version;
    if (typeof meta.fullAssetsReady === 'boolean') offlineState.fullAssetsReady = meta.fullAssetsReady;
    if (typeof meta.assetCount === 'number') offlineState.assetCount = meta.assetCount;
  }
  if (offlineReadyBadge) {
    offlineReadyBadge.classList.toggle('is-hidden', !offlineState.ready);
  }
}

async function verifyFullOfflineCached(scopeUrl) {
  if (typeof caches === 'undefined') return false;
  try {
    const playUrl = new URL('./play.html', scopeUrl || window.location.href).href;
    const hit = await caches.match(playUrl);
    if (!hit || !hit.ok) return false;
    const keys = await caches.keys();
    const assetCacheName = keys.find((k) => k.startsWith('mwt-assets-'));
    if (!assetCacheName) return false;
    const assetCache = await caches.open(assetCacheName);
    const assetReqs = await assetCache.keys();
    offlineState.assetCount = assetReqs.length;
    offlineState.fullAssetsReady = assetReqs.length >= 82;
    return offlineState.fullAssetsReady;
  } catch {
    return false;
  }
}

function collectAllOfflineAssetUrls() {
  const urls = [
    'assets/flags/IT.svg',
    'assets/flags/JP.svg',
    'assets/flags/SE.svg',
  ];
  if (world && Array.isArray(world.makers)) {
    for (const maker of world.makers) {
      const realInfo = getMakerLogoInfo(maker, true);
      const altInfo = getMakerLogoInfo(maker, false);
      if (realInfo?.src && !realInfo.src.startsWith('data:')) urls.push(realInfo.src);
      if (altInfo?.src && !altInfo.src.startsWith('data:')) urls.push(altInfo.src);
    }
  }
  return Array.from(new Set(urls));
}

function scheduleBackgroundAssetWarm() {
  if (backgroundWarmScheduled || !offlineState.supported || !world) return;
  backgroundWarmScheduled = true;
  const runWarm = () => {
    const urls = collectAllOfflineAssetUrls();
    if (urls.length > 0) {
      postToServiceWorker({ type: 'MWT_WARM_ALL_ASSETS', urls });
    }
  };
  // Defer until after first paint so boot payload stays < 3 MB and initial render is unblocked
  requestAnimationFrame(() => {
    requestAnimationFrame(runWarm);
  });
}

function postToServiceWorker(msg) {
  if (!offlineState.supported) return;
  try {
    const target = navigator.serviceWorker.controller;
    if (target) {
      target.postMessage(msg);
      return;
    }
    navigator.serviceWorker.ready
      .then((reg) => {
        if (reg && reg.active) reg.active.postMessage(msg);
      })
      .catch(() => {});
  } catch {
    // Ignore messaging errors when SW is unavailable
  }
}

function warmCountryAssets(country) {
  if (!country || !world) return;
  const urls = [];
  const makers = (country.makerIds || [])
    .map((mid) => world.makersById.get(mid))
    .filter(Boolean);
  for (const maker of makers) {
    const realInfo = getMakerLogoInfo(maker, true);
    const altInfo = getMakerLogoInfo(maker, false);
    if (realInfo?.src && !realInfo.src.startsWith('data:')) urls.push(realInfo.src);
    if (altInfo?.src && !altInfo.src.startsWith('data:')) urls.push(altInfo.src);
  }
  if (urls.length > 0) {
    postToServiceWorker({ type: 'MWT_CACHE_ASSETS', urls });
  }
}

function initOfflinePwa() {
  if (!offlineState.supported) return;
  if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;

  navigator.serviceWorker.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'MWT_OFFLINE_READY') {
      setOfflineReadyUI(Boolean(data.ready), data);
    } else if (data.type === 'MWT_SW_ACTIVATED') {
      if (data.ready) {
        setOfflineReadyUI(true, data);
      } else if (world) {
        backgroundWarmScheduled = false;
        scheduleBackgroundAssetWarm();
      }
    } else if (data.type === 'MWT_STATUS') {
      if (data.ready) {
        setOfflineReadyUI(true, data);
      } else if (world) {
        scheduleBackgroundAssetWarm();
      }
    }
  });

  // Check existing active SW & cache immediately (works even when offline reload rejects register() update check)
  navigator.serviceWorker.ready
    .then(async (readyReg) => {
      offlineState.registered = true;
      offlineState.scope = readyReg.scope;
      if (await verifyFullOfflineCached(readyReg.scope)) {
        setOfflineReadyUI(true);
      } else if (world) {
        scheduleBackgroundAssetWarm();
      }
      if (readyReg.active) {
        readyReg.active.postMessage({ type: 'MWT_GET_STATUS' });
      }
    })
    .catch(() => {});

  navigator.serviceWorker
    .register('./service-worker.js', { scope: './', updateViaCache: 'none' })
    .then(async (reg) => {
      offlineState.registered = true;
      offlineState.scope = reg.scope;
      if (await verifyFullOfflineCached(reg.scope)) {
        setOfflineReadyUI(true);
      }
    })
    .catch((err) => {
      // Offline reload may reject update fetch even while existing SW controls the page
      if (!navigator.serviceWorker.controller) {
        offlineState.error = String(err && err.message ? err.message : err);
      }
    });
}

function syncSoundButtons() {
  const muted = audio.isMuted();
  for (const btn of soundButtons) {
    if (btn) btn.classList.toggle('is-muted', muted);
  }
}

for (const btn of soundButtons) {
  if (!btn) continue;
  btn.addEventListener('click', () => {
    if (skipMuteClick) {
      skipMuteClick = false;
      syncSoundButtons();
      return;
    }
    audio.setMuted(!audio.isMuted());
    updateSettings({ muted: audio.isMuted() });
    syncSoundButtons();
  });
}

function syncSeenFromSave(save) {
  seen.countries.clear();
  seen.makers.clear();
  seen.stamps.clear();
  for (const cid of save?.visitedCountries || []) seen.countries.add(cid);
  for (const mid of save?.visitedMakers || []) seen.makers.add(mid);
  for (const sid of save?.passportStamps || []) seen.stamps.add(sid);
}

function computeInitialCrushSeq(save) {
  let maxSeq = Math.max(save?.crushCount || 0, (save?.crushEventIds || []).length);
  for (const eid of save?.crushEventIds || []) {
    const idx = typeof eid === 'string' ? eid.lastIndexOf(':') : -1;
    if (idx >= 0) {
      const n = Number.parseInt(eid.slice(idx + 1), 10);
      if (Number.isInteger(n) && n > maxSeq) maxSeq = n;
    }
  }
  return maxSeq;
}

function formatCupTimer(seconds) {
  const whole = Math.max(0, Math.ceil(Number(seconds) || 0));
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function showPassToast() {
  if (!geoPassToast) return;
  geoPassToast.classList.remove('is-hidden');
  if (passToastTimerId) clearTimeout(passToastTimerId);
  passToastTimerId = setTimeout(() => {
    geoPassToast.classList.add('is-hidden');
  }, 1450);
}

function hideModals() {
  if (factCardModal) factCardModal.classList.add('is-hidden');
  if (passportModal) passportModal.classList.add('is-hidden');
  if (sim) sim.setWorldCupPaused(false);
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
      if (sim) {
        sim.state.globe.activeContinent = view.id;
        sim.setGlobeView(view.lon, view.lat);
        if (typeof view.zoom === 'number') sim.setZoom(view.zoom);
      }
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
  if (globePassportBadge) {
    globePassportBadge.textContent = `${summary.visitedCountries}/${summary.totalCountries}`;
  }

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

function syncWorldCupUI() {
  if (!sim || !world) return;
  const isWorldCup = sim.state.activeScene === 'stadium' && sim.state.worldCup.active;
  const wc = sim.state.worldCup;

  if (worldCupHud) worldCupHud.classList.toggle('is-hidden', !isWorldCup);
  if (btnStadiumFinish) btnStadiumFinish.classList.toggle('is-hidden', !isWorldCup);

  if (!isWorldCup) {
    if (geoMissBanner) geoMissBanner.classList.add('is-hidden');
    if (geoPassToast) geoPassToast.classList.add('is-hidden');
    return;
  }

  if (cupTimerText) {
    cupTimerText.textContent = formatCupTimer(wc.timeRemaining);
  }
  if (cupTimerPill) {
    cupTimerPill.classList.toggle('is-urgent', wc.timeRemaining <= 15);
  }

  const activeQ = sim.getActiveGeoGate();
  if (geoGatePromptEl) {
    if (wc.finished) {
      geoGatePromptEl.textContent = 'Show Complete!';
    } else if (!activeQ || wc.gateState === 'done') {
      geoGatePromptEl.textContent = 'All gates done! Keep smashing cars!';
    } else {
      geoGatePromptEl.textContent = activeQ.prompt;
    }
  }

  if (geoGateDotsEl) {
    const labels = { flag: 'Flag', capital: 'Capital', neighbor: 'Neighbor' };
    geoGateDotsEl.innerHTML = '';
    wc.questions.forEach((q, idx) => {
      const dot = document.createElement('span');
      const simGate = activeCupRun?.gates?.find((g) => g.id === q.gateId);
      const isDone = simGate?.status === 'correct';
      const isSkipped = simGate?.status === 'skipped';
      const isCurrent = idx === wc.gateIndex && wc.gateState !== 'done';
      dot.className = `cup-gate-dot${isDone ? ' is-done' : isSkipped ? ' is-skipped' : isCurrent ? ' is-current' : ''}`;
      dot.textContent = isDone ? `✓ ${labels[q.kind] || q.title}` : labels[q.kind] || q.title;
      geoGateDotsEl.appendChild(dot);
    });
  }

  const showMiss = wc.gateState === 'miss' && !wc.finished;
  if (geoMissBanner) {
    geoMissBanner.classList.toggle('is-hidden', !showMiss);
    if (showMiss && geoMissHintEl) {
      geoMissHintEl.textContent = wc.missHint || activeQ?.hint || 'Try another glowing arch!';
    }
  }

  if (renderer) {
    renderer.updateGeoGateArches(wc.arches, activeQ?.kind || '', world.countriesById);
  }
}

function openFactCard(country) {
  if (!country || !world || !factCardModal) return;
  if (geoPassToast) geoPassToast.classList.add('is-hidden');
  if (geoMissBanner) geoMissBanner.classList.add('is-hidden');
  const save = loadSave();
  const wc = sim?.state?.worldCup;
  const stampSet = new Set(save.passportStamps || []);

  if (factFlagImg) {
    factFlagImg.src = renderFlagDataUrl(country);
    factFlagImg.alt = `${country.name} flag`;
  }
  if (factCountryName) factCountryName.textContent = country.name;
  if (factCapitalEl) factCapitalEl.textContent = `Capital: ${country.capital}`;
  if (factContinentEl) factContinentEl.textContent = country.continent;
  if (factStatScore) factStatScore.textContent = String(wc?.score ?? 0);
  if (factStatGates) {
    const totalG = wc?.questions?.length || 0;
    factStatGates.textContent = `${wc?.gatesCleared ?? 0} / ${totalG}`;
  }
  if (factStatStars) factStatStars.textContent = String(save.crushCount ?? 0);
  if (factTextEl) factTextEl.textContent = country.fact || `${country.capital} is the capital of ${country.name}.`;

  if (factStampsList) {
    factStampsList.innerHTML = '';
    const stampDefs = [
      { id: `${country.id}:flag`, label: 'Flag Stamp' },
      { id: `${country.id}:capital`, label: 'Capital Stamp' },
    ];
    if (Array.isArray(country.borders) && country.borders.length > 0) {
      stampDefs.push({ id: `${country.id}:neighbor`, label: 'Neighbor Stamp' });
    }
    for (const st of stampDefs) {
      const earned = stampSet.has(st.id);
      const pill = document.createElement('span');
      pill.className = `stamp-pill${earned ? ' is-earned' : ''}`;
      pill.dataset.stampId = st.id;
      pill.textContent = earned ? `✓ ${st.label}` : st.label;
      factStampsList.appendChild(pill);
    }
  }

  if (factMakersList && factMakersCol) {
    factMakersList.innerHTML = '';
    const makers = (country.makerIds || [])
      .map((mid) => world.makersById.get(mid))
      .filter(Boolean);
    if (makers.length === 0) {
      factMakersList.innerHTML = '<span class="fact-empty-note">Visit neighboring countries for more car makers!</span>';
    } else {
      for (const maker of makers) {
        const info = getMakerLogoInfo(maker, useRealOverride);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'fact-maker-btn';
        btn.dataset.makerId = maker.id;
        btn.innerHTML = `<img src="${info.src}" alt="${info.name}"><span>${info.name}</span>`;
        btn.addEventListener('click', () => {
          audio.playBadgeTap(1.06);
          hideModals();
          openGarage(maker.id);
        });
        factMakersList.appendChild(btn);
      }
    }
  }

  if (btnFactNeighbor) {
    const borders = Array.isArray(country.borders) ? country.borders : [];
    const nextId = borders.find((bid) => !seen.countries.has(bid)) || borders[0] || null;
    const neighbor = nextId ? world.countriesById.get(nextId) : null;
    if (neighbor) {
      btnFactNeighbor.textContent = `Next Stop: ${neighbor.name}`;
      btnFactNeighbor.dataset.countryId = neighbor.id;
      btnFactNeighbor.classList.remove('is-hidden');
    } else {
      btnFactNeighbor.dataset.countryId = '';
      btnFactNeighbor.classList.add('is-hidden');
    }
  }

  if (sim) sim.setWorldCupPaused(true);
  factCardModal.classList.remove('is-hidden');
}

function renderPassportModal() {
  if (!world || !passportModal) return;
  const save = loadSave();
  const summary = buildPassportSummary(world, save);
  const counters = progressCounters();

  if (passportTotalCountries) {
    passportTotalCountries.textContent = `${counters.countries} / ${summary.totalCountries}`;
  }
  if (passportTotalStamps) {
    passportTotalStamps.textContent = `${counters.passport} / ${summary.totalStamps}`;
  }
  if (passportTotalStars) {
    passportTotalStars.textContent = String(summary.crushCount);
  }

  if (passportTabsEl) {
    passportTabsEl.innerHTML = '';
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = `passport-tab${passportActiveContinent === 'ALL' ? ' is-active' : ''}`;
    allBtn.dataset.continent = 'ALL';
    allBtn.innerHTML = `<span>All</span><span class="passport-tab-count">${summary.visitedCountries}/${summary.totalCountries}</span>`;
    allBtn.addEventListener('click', () => {
      passportActiveContinent = 'ALL';
      renderPassportModal();
    });
    passportTabsEl.appendChild(allBtn);

    for (const cont of summary.continents) {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = `passport-tab${passportActiveContinent === cont.name ? ' is-active' : ''}`;
      tab.dataset.continent = cont.name;
      tab.innerHTML = `<span>${cont.name}</span><span class="passport-tab-count">${cont.visitedCount}/${cont.totalCount}</span>`;
      tab.addEventListener('click', () => {
        passportActiveContinent = cont.name;
        renderPassportModal();
      });
      passportTabsEl.appendChild(tab);
    }
  }

  if (passportGridEl) {
    passportGridEl.innerHTML = '';
    const groups =
      passportActiveContinent === 'ALL'
        ? summary.continents
        : summary.continents.filter((c) => c.name === passportActiveContinent);

    const stampLabels = { flag: 'Flag', capital: 'Capital', neighbor: 'Neighbor', logo: 'Logo' };
    for (const cont of groups) {
      for (const entry of cont.countries) {
        const country = world.countriesById.get(entry.id);
        if (!country) continue;
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `passport-country-card${entry.visited ? ' is-visited' : ''}`;
        card.dataset.countryId = entry.id;
        card.dataset.continent = entry.continent;

        const pipsHtml = entry.possibleKinds
          .map((kind) => {
            const earned = entry.earnedKinds.includes(kind);
            return `<span class="passport-pip${earned ? ' is-earned' : ''}">${earned ? '✓ ' : ''}${stampLabels[kind] || kind}</span>`;
          })
          .join('');

        card.innerHTML = `
          <div class="passport-card-top">
            <img class="passport-card-flag" src="${renderFlagDataUrl(country)}" alt="${country.name} flag">
            <div>
              <div class="passport-card-name">${entry.name}${entry.visited ? ' ✓' : ''}</div>
              <div class="passport-card-cap">${entry.capital}</div>
            </div>
          </div>
          <div class="passport-card-stamps">${pipsHtml}</div>
        `;
        card.addEventListener('click', () => {
          hideModals();
          openCountryStadium(country);
        });
        passportGridEl.appendChild(card);
      }
    }
  }
}

function openPassport(continent = null) {
  if (!world || !passportModal) return;
  if (continent) passportActiveContinent = continent;
  if (factCardModal) factCardModal.classList.add('is-hidden');
  if (sim && sim.state.activeScene === 'stadium') sim.setWorldCupPaused(true);
  renderPassportModal();
  passportModal.classList.remove('is-hidden');
}

function syncSceneUI(sceneName) {
  const isGlobe = sceneName === 'globe';
  const isGarage = sceneName === 'garage';
  const isArena = !isGlobe && !isGarage;
  const isGalArena = sceneName === 'free-smash' || sceneName === 'logo-hunt';
  const isWorldCup = sceneName === 'stadium' && Boolean(sim?.state?.worldCup?.active);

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
  if (worldCupHud) {
    worldCupHud.classList.toggle('is-hidden', !isWorldCup);
  }
  if (btnStadiumFinish) {
    btnStadiumFinish.classList.toggle('is-hidden', !isWorldCup);
  }
  if (!isWorldCup) {
    if (geoMissBanner) geoMissBanner.classList.add('is-hidden');
    if (geoPassToast) geoPassToast.classList.add('is-hidden');
  }
}

function openGarage(makerId = null) {
  if (!sim || !renderer) return;
  hideModals();
  buildGarageLogoTray(false);
  sim.enterGarage(makerId || sim.state.equippedMakerId);
  if (makerId) {
    const saved = setTruckConfig({ badgeMakerId: makerId });
    const withVisit = recordVisit('maker', makerId);
    syncSeenFromSave(withVisit || saved);
  }
  if (garageRevCountEl) garageRevCountEl.textContent = String(sim.state.garage.revCount);
  syncSceneUI('garage');
  syncEquippedMakerUI(true);
  audio.setMusicContext('garage', null);
}

function openCountryStadium(country, seed = null) {
  if (!country || !sim || !renderer || !world) return;
  hideModals();
  const nextSave = recordVisit('country', country.id);
  syncSeenFromSave(nextSave);

  cupRunSeed = seed != null ? Number(seed) || 1 : cupRunSeed + 1;
  activeCupRun = createCupSimRun(world, { mode: 'cup', countryId: country.id, seed: cupRunSeed });
  renderer.applyCountryTheme(country);
  sim.enterCountry(country, world, cupRunSeed);

  stadiumFlagImg.src = renderFlagDataUrl(country);
  stadiumFlagImg.alt = `${country.name} flag`;
  stadiumCountryName.textContent = country.name;
  crushCountEl.textContent = String(sim.state.stadium.crushCount);

  syncSceneUI('stadium');
  syncEquippedMakerUI(false);
  syncWorldCupUI();
  audio.setMusicContext('stadium', country);
  audio.playRoar();
  warmCountryAssets(country);
  updateCountersUI();
}

function openFreeSmash(country = null) {
  if (!sim || !renderer || !world) return;
  hideModals();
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
  audio.setMusicContext('stadium', c);
  audio.playRoar();
  warmCountryAssets(c);
}

function openLogoHunt(country = null, seed = null) {
  if (!sim || !renderer || !world) return;
  hideModals();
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
  audio.setMusicContext('stadium', c);
  audio.playRoar();
  warmCountryAssets(c);
}

function goBackToGlobe() {
  if (!sim) return;
  hideModals();
  sim.returnToGlobe();
  lastPinSyncMs = -999;
  syncSceneUI('globe');
  audio.setMusicContext('globe', null);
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
      const c = world.countries[i];
      const inActiveCont = activeContinent !== 'ALL' && c.continent === activeContinent;
      // Hide edge/limb and backside labels so markers never crowd the rim and always point at a landmass
      if (!p.visible || p.facing < (inActiveCont ? 0.34 : 0.42)) continue;
      if (activeContinent !== 'ALL' && !inActiveCont) continue;
      if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) continue;
      const contMatch = inActiveCont ? 2.5 : 0;
      const hasMakers = c.makerIds && c.makerIds.length > 0 ? 0.65 : 0;
      const spotlightBoost = SPOTLIGHT_SET.has(c.id) ? 0.55 : 0;
      const score = contMatch + hasMakers + spotlightBoost + p.facing;
      candidates.push({ index: i, c, x: p.x, y: p.y, score });
    }

    candidates.sort((a, b) => b.score - a.score);

    const sepX = activeContinent === 'Europe' ? 168 : 196;
    const sepY = activeContinent === 'Europe' ? 58 : 66;
    activeChosenCountries = [];
    for (let i = 0; i < candidates.length && activeChosenCountries.length < MAX_FLOATING_LABELS; i++) {
      const cand = candidates[i];
      let overlaps = false;
      for (let j = 0; j < activeChosenCountries.length; j++) {
        if (
          Math.abs(cand.x - activeChosenCountries[j].x) < sepX &&
          Math.abs(cand.y - activeChosenCountries[j].y) < sepY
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
  if (btnOpenPassport) {
    btnOpenPassport.addEventListener('click', () => openPassport());
  }
  if (btnPassportClose) {
    btnPassportClose.addEventListener('click', () => hideModals());
  }
  if (passportModal) {
    passportModal.addEventListener('click', (e) => {
      if (e.target === passportModal) hideModals();
    });
  }
  if (btnStadiumFinish) {
    btnStadiumFinish.addEventListener('click', () => {
      if (sim && sim.state.activeScene === 'stadium' && sim.state.worldCup.active) {
        sim.finishWorldCupShow();
      }
    });
  }
  if (btnGeoRetry) {
    btnGeoRetry.addEventListener('click', () => {
      const activeQ = sim ? sim.getActiveGeoGate() : null;
      if (activeCupRun && activeQ) {
        applyGate(activeCupRun, { gateId: activeQ.gateId, action: 'retry' });
      }
      if (sim) sim.retryGeoGate();
      syncWorldCupUI();
    });
  }
  if (btnGeoSkip) {
    btnGeoSkip.addEventListener('click', () => {
      const activeQ = sim ? sim.getActiveGeoGate() : null;
      if (activeCupRun && activeQ) {
        applyGate(activeCupRun, { gateId: activeQ.gateId, action: 'skip' });
      }
      if (sim) sim.skipGeoGate();
      syncWorldCupUI();
    });
  }
  if (btnFactClose) {
    btnFactClose.addEventListener('click', () => {
      hideModals();
      goBackToGlobe();
    });
  }
  if (btnFactNeighbor) {
    btnFactNeighbor.addEventListener('click', () => {
      const cid = btnFactNeighbor.dataset.countryId;
      const nextCountry = cid && world ? world.countriesById.get(cid) : null;
      if (nextCountry) openCountryStadium(nextCountry);
    });
  }
  if (btnFactPassport) {
    btnFactPassport.addEventListener('click', () => {
      openPassport(sim?.state?.activeCountry?.continent || 'ALL');
    });
  }
  if (btnFactReplay) {
    btnFactReplay.addEventListener('click', () => {
      const cur = sim?.state?.activeCountry;
      if (cur) openCountryStadium(cur);
    });
  }
  if (btnFactGlobe) {
    btnFactGlobe.addEventListener('click', () => goBackToGlobe());
  }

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
        const hit = renderer.pickCountryAt(e.clientX, e.clientY, world.countries, 56, activeContinent);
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
  initOfflinePwa();
  audio.prepare();
  audio.setMusicContext('globe', null);
  world = await loadWorldData();
  setWorld(world);
  scheduleBackgroundAssetWarm();

  const initialSave = loadSave();
  const initialGarageRevs = loadGarageRevCount();
  syncSeenFromSave(initialSave);
  if (useRealOverride === null && typeof initialSave.settings?.useRealLogos === 'boolean') {
    useRealOverride = initialSave.settings.useRealLogos;
  }
  audio.setMuted(Boolean(initialSave.settings?.muted));

  sim = createDrivingSim({
    onEvent: (type, payload) => {
      if (type === 'jump' || type === 'rampLaunch') audio.playJump();
      else if (type === 'horn') audio.playHorn();
      else if (type === 'nitro') audio.playRoar();
      else if (type === 'garageRev') {
        audio.playRev(payload?.pitchFactor || 1.0);
        saveGarageRevCount(sim.state.garage.revCount);
        if (garageRevCountEl) garageRevCountEl.textContent = String(sim.state.garage.revCount);
      } else if (type === 'selectMaker') {
        audio.playBadgeTap(1.0);
        if (payload?.makerId) {
          setTruckConfig({ badgeMakerId: payload.makerId });
          const nextSave = recordVisit('maker', payload.makerId);
          syncSeenFromSave(nextSave);
          updateCountersUI();
        }
        syncEquippedMakerUI(true);
      } else if (type === 'logoHuntWin') {
        audio.playRoundWin();
        const nextSave = recordCrush({
          scene: 'logo-hunt',
          countryId: sim.state.activeCountry?.id || 'IT',
          carIndex: payload?.carIndex ?? 0,
          seq: payload?.seq ?? sim.state.stadium.crushSeq,
        });
        sim.state.stadium.crushCount = nextSave.crushCount;
        if (payload?.makerId) {
          const withMaker = recordVisit('maker', payload.makerId);
          syncSeenFromSave(withMaker);
        }
        crushCountEl.textContent = String(sim.state.stadium.crushCount);
        syncLogoHuntUI();
      } else if (type === 'logoHuntNextRound') {
        syncLogoHuntUI();
      } else if (type === 'logoHuntHint') {
        audio.playHintPing();
      } else if (type === 'crush') {
        audio.playCrush();
        const sceneTag = sim.state.activeScene === 'stadium' ? 'stadium' : sim.state.activeScene;
        const nextSave = recordCrush({
          scene: sceneTag,
          countryId: sim.state.activeCountry?.id || 'IT',
          carIndex: payload?.carIndex ?? 0,
          seq: payload?.seq ?? sim.state.stadium.crushSeq,
        });
        sim.state.stadium.crushCount = nextSave.crushCount;
        crushCountEl.textContent = String(sim.state.stadium.crushCount);
      } else if (type === 'geoGateDriveThrough') {
        if (activeCupRun && payload?.gateId) {
          const res = applyGate(activeCupRun, {
            gateId: payload.gateId,
            choiceId: payload.choiceId,
            action: 'answer',
          });
          syncSeenFromSave(res.save);
          if (res.status === 'correct') {
            sim.resolveGeoGateOutcome('correct', payload.slotIndex);
            audio.playGatePass();
            if (res.passportBump) {
              audio.playStamp();
            }
            showPassToast();
          } else {
            sim.resolveGeoGateOutcome('wrong', payload.slotIndex, payload.hint);
            audio.playGateMiss();
          }
          syncWorldCupUI();
          updateCountersUI();
        }
      } else if (type === 'geoGateNext' || type === 'geoGateRetry' || type === 'geoGateSkip') {
        syncWorldCupUI();
      } else if (type === 'worldCupComplete') {
        audio.playRoundWin();
        if (payload?.countryId) {
          const nextSave = recordCupShow({
            countryId: payload.countryId,
            points: payload.score || 0,
            cleared: true,
          });
          syncSeenFromSave(nextSave);
          updateCountersUI();
        }
        syncWorldCupUI();
        if (!isBenchMode && sim.state.activeCountry) {
          openFactCard(sim.state.activeCountry);
        }
      } else if (type === 'firework') {
        audio.playFirework();
      }
    },
  });

  sim.hydrateProgress({
    crushCount: initialSave.crushCount,
    crushSeq: computeInitialCrushSeq(initialSave),
    garageRevCount: initialGarageRevs,
    equippedMakerId: initialSave.trucks?.badgeMakerId || 'ferrari',
  });
  sim.state.globe.activeContinent = activeContinent;
  if (crushCountEl) crushCountEl.textContent = String(sim.state.stadium.crushCount);
  if (garageRevCountEl) garageRevCountEl.textContent = String(sim.state.garage.revCount);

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
    // Pre-warm Geo Gate atlas & theme during warmup so texture upload never hitches frame 0 or scene switch
    renderer.applyCountryTheme(startCountry);
    sim.enterCountry(startCountry, world, 77);
    syncWorldCupUI();
    if (isDefaultBench) {
      sim.returnToGlobe();
      syncSceneUI('globe');
    }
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
      } else if (sim.state.activeScene === 'stadium') {
        renderer.applyCountryTheme(startCountry);
        syncEquippedMakerUI(false);
        syncWorldCupUI();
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
        if (sim.state.activeScene === 'stadium') syncWorldCupUI();
      },
    });
  } else if (initialModeParam === 'garage') {
    openGarage();
  } else if (initialModeParam === 'free-smash') {
    openFreeSmash();
  } else if (initialModeParam === 'logo-hunt') {
    openLogoHunt();
  } else if (initialModeParam === 'world-cup') {
    const cid = params.get('country') || 'IT';
    const targetCountry = world.countriesById.get(cid) || world.countries[0];
    if (targetCountry) openCountryStadium(targetCountry);
  }

  window.__mwtAudio = {
    getTelemetry: () => audio.getTelemetry(),
    getSpectacleTelemetry: () => ({ ...spectacleMetrics }),
    setMuted: (nextMuted) => {
      const res = audio.setMuted(nextMuted);
      updateSettings({ muted: res });
      syncSoundButtons();
      return res;
    },
    setMusicContext: (mode, countryId) => {
      const c = countryId ? world.countriesById.get(countryId) || null : null;
      audio.setMusicContext(mode, c);
      return audio.getTelemetry();
    },
    playSfx: (name) => {
      if (name === 'crush') audio.playCrush();
      else if (name === 'gatePass') audio.playGatePass();
      else if (name === 'gateMiss') audio.playGateMiss();
      else if (name === 'stamp') audio.playStamp();
      else if (name === 'badgeTap') audio.playBadgeTap();
      else if (name === 'roar') audio.playRoar();
      return audio.getTelemetry();
    },
  };

  window.__mwtOffline = {
    getState: () => ({ ...offlineState }),
    warmCountry: (countryId) => {
      const c = world.countriesById.get(countryId);
      if (c) warmCountryAssets(c);
    },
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
    getSave: () => loadSave(),
    getWorldCupState: () => ({
      active: sim.state.worldCup.active,
      paused: sim.state.worldCup.paused,
      finished: sim.state.worldCup.finished,
      timeRemaining: sim.state.worldCup.timeRemaining,
      score: sim.state.worldCup.score,
      showCrushes: sim.state.worldCup.showCrushes,
      gatesCleared: sim.state.worldCup.gatesCleared,
      gateIndex: sim.state.worldCup.gateIndex,
      gateState: sim.state.worldCup.gateState,
      missHint: sim.state.worldCup.missHint,
      activeGate: sim.getActiveGeoGate(),
      arches: sim.state.worldCup.arches.map((a) => ({ ...a })),
      cupRunLocked: Boolean(activeCupRun?.locked),
    }),
    getPassportSummary: () => buildPassportSummary(world, loadSave()),
    openPassport: (continent) => openPassport(continent),
    closePassport: () => hideModals(),
    finishWorldCupShow: () => sim.finishWorldCupShow(),
    advanceWorldCupTime: (sec) => sim.advanceWorldCupTime(sec),
    getProjectedPins: () =>
      renderer.projectCountries(world.countries).map((p, idx) => ({
        id: p.id,
        continent: world.countries[idx]?.continent || '',
        x: p.x,
        y: p.y,
        visible: p.visible,
        facing: p.facing,
      })),
    enterCountry: (countryId, seed) => {
      const c = world.countriesById.get(countryId);
      if (c) openCountryStadium(c, seed);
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
  let lastTimerLabel = '';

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
        audio.setMusicContext('stadium', sim.state.activeCountry);
      } else if (lastScene === 'globe') {
        audio.setMusicContext('globe', null);
      } else if (lastScene === 'garage') {
        audio.setMusicContext('garage', null);
      }
      if (lastScene === 'logo-hunt') syncLogoHuntUI();
      if (lastScene === 'stadium') syncWorldCupUI();
    }

    renderer.render(sim.state);
    if (sim.state.activeScene === 'globe') {
      syncFloatingPins(nowMs);
    } else if (sim.state.activeScene === 'garage') {
      if (garageRevCountEl) garageRevCountEl.textContent = String(sim.state.garage.revCount);
    } else {
      crushCountEl.textContent = String(sim.state.stadium.crushCount);
      if (sim.state.activeScene === 'stadium' && sim.state.worldCup.active && cupTimerText) {
        const nextLabel = formatCupTimer(sim.state.worldCup.timeRemaining);
        if (nextLabel !== lastTimerLabel) {
          lastTimerLabel = nextLabel;
          cupTimerText.textContent = nextLabel;
          if (cupTimerPill) {
            cupTimerPill.classList.toggle('is-urgent', sim.state.worldCup.timeRemaining <= 15);
          }
        }
      }
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

init().catch((err) => {
  console.error(err);
});
