import { loadWorldData } from './world-loader.js';
import { countBehind, countGlobeSummary, createSessionSeen, markCountryVisited } from './tour-counters.js';
import { createDrivingSim } from './driving-sim.js';
import { createAudioRoar } from './audio-roar.js';
import { createTourRenderer3D } from './renderer-tour-3d.js';
import { createFpsMeter } from './fps-meter.js';

const params = new URLSearchParams(window.location.search);
const isBenchMode = params.get('bench') === '1' || params.get('fps') === '1';

const canvas = document.getElementById('game-canvas');
const globeUi = document.getElementById('globe-ui');
const stadiumUi = document.getElementById('stadium-ui');
const globePinLayer = document.getElementById('globe-pin-layer');
const globeDock = document.getElementById('globe-dock');
const elUnseenCountries = document.querySelector('[data-role="unseen-countries"]');
const elUnseenMakers = document.querySelector('[data-role="unseen-makers"]');
const spectacleFlash = document.getElementById('spectacle-flash');

const btnBackGlobe = document.getElementById('btn-back-globe');
const stadiumFlagImg = document.getElementById('stadium-flag-img');
const stadiumCountryName = document.getElementById('stadium-country-name');
const crushCountEl = document.getElementById('crush-count');
const soundButtons = [
  document.getElementById('btn-mute-globe'),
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

// Capture-phase listener guarantees audio unlock + roar + spectacle run immediately on the very first gesture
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

function renderMakerBadgeContent(visited, unseenCount) {
  return visited ? '✓' : `${TINY_CAR_ICO}<span>${unseenCount}</span>`;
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
      badge.innerHTML = renderMakerBadgeContent(visited, behind.makers.length);
    }
  }

  for (const chip of globePinLayer.querySelectorAll('.globe-pin-chip')) {
    const cid = chip.dataset.countryId;
    const behind = countBehind(world, seen, { kind: 'country', id: cid });
    const visited = seen.countries.has(cid);
    chip.classList.toggle('is-visited', visited);
    const badge = chip.querySelector('.pin-badge');
    if (badge) {
      badge.innerHTML = renderMakerBadgeContent(visited, behind.makers.length);
    }
  }
}

function openCountryStadium(country) {
  if (!country || !sim || !renderer) return;
  markCountryVisited(seen, world, country.id);
  renderer.applyCountryTheme(country);
  sim.enterCountry(country);

  stadiumFlagImg.src = `assets/flags/${country.flagAsset || country.id}.svg`;
  stadiumFlagImg.alt = `${country.name} flag`;
  stadiumCountryName.textContent = country.name;
  crushCountEl.textContent = String(sim.state.stadium.crushCount);

  globeUi.classList.add('is-hidden');
  stadiumUi.classList.remove('is-hidden');
  audio.playRoar();
  updateCountersUI();
}

function goBackToGlobe() {
  if (!sim) return;
  sim.returnToGlobe();
  stadiumUi.classList.add('is-hidden');
  globeUi.classList.remove('is-hidden');
  updateCountersUI();
}

function buildCountryUI(countries) {
  globeDock.innerHTML = '';
  globePinLayer.innerHTML = '';

  for (const country of countries) {
    // Bottom quick-pick flag card
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'dock-card';
    card.dataset.countryId = country.id;
    card.setAttribute('aria-label', `Visit ${country.name}`);
    card.innerHTML = `
      <img class="dock-flag" src="assets/flags/${country.flagAsset || country.id}.svg" alt="${country.name} flag">
      <span class="dock-name">${country.name}</span>
      <span class="dock-count">${renderMakerBadgeContent(false, (country.makerIds || []).length)}</span>
    `;
    card.addEventListener('click', () => openCountryStadium(country));
    globeDock.appendChild(card);

    // Floating 3D pin chip
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'globe-pin-chip';
    chip.dataset.countryId = country.id;
    chip.setAttribute('aria-label', `${country.name} pin`);
    chip.innerHTML = `
      <img class="pin-flag" src="assets/flags/${country.flagAsset || country.id}.svg" alt="">
      <span>${country.name}</span>
      <span class="pin-badge">${renderMakerBadgeContent(false, (country.makerIds || []).length)}</span>
    `;
    chip.addEventListener('click', () => openCountryStadium(country));
    globePinLayer.appendChild(chip);
  }
}

function syncFloatingPins() {
  if (!world || !renderer || !sim || sim.state.activeScene !== 'globe') return;
  const projected = renderer.projectCountries(world.countries);
  const w = window.innerWidth;
  const h = window.innerHeight;
  const chips = globePinLayer.children;

  for (let i = 0; i < projected.length && i < chips.length; i++) {
    const p = projected[i];
    const chip = chips[i];
    if (!p.visible) {
      chip.style.display = 'none';
      continue;
    }
    const clampedX = Math.max(85, Math.min(w - 85, p.x));
    const clampedY = Math.max(92, Math.min(h - 110, p.y));
    chip.style.display = 'inline-flex';
    chip.style.left = `${clampedX.toFixed(1)}px`;
    chip.style.top = `${clampedY.toFixed(1)}px`;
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

  // Keyboard support for desktop testing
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
    if (!sim || sim.state.activeScene !== 'stadium') return;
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

  // Canvas multi-touch: 1-finger spin & tap country pin; 2-finger pinch zoom; wheel zoom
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

    if (sim.state.activeScene !== 'globe') return;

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

    if (wasSingle && !dragMoved && sim && sim.state.activeScene === 'globe' && world && renderer) {
      const hit = renderer.pickCountryAt(e.clientX, e.clientY, world.countries, 64);
      if (hit) {
        openCountryStadium(hit);
      } else {
        sim.triggerSpectacle();
        audio.playFirework();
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
    onEvent: (type) => {
      if (type === 'jump' || type === 'rampLaunch') audio.playJump();
      else if (type === 'horn') audio.playHorn();
      else if (type === 'nitro') audio.playRoar();
      else if (type === 'crush') {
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

  buildCountryUI(world.countries);
  updateCountersUI();
  setupControls();
  syncSoundButtons();

  window.addEventListener('resize', () => {
    renderer.resize();
  });

  if (isBenchMode) {
    const fpsRoot = document.getElementById('fps-root');
    fpsMeter = createFpsMeter({
      container: fpsRoot,
      engineLabel: 'MWT-C3',
      onMeasureStart: () => {
        const startCountry = world.countriesById.get('IT') || world.countries[0];
        sim.startBenchRun(startCountry);
        globeUi.classList.remove('is-hidden');
        stadiumUi.classList.add('is-hidden');
      },
    });
  }

  // Expose lightweight debug & test inspection hooks
  window.__mwtAudio = {
    getTelemetry: () => audio.getTelemetry(),
    getSpectacleTelemetry: () => ({ ...spectacleMetrics }),
  };

  window.__mwtGame = {
    getWorld: () => world,
    getState: () => ({
      activeScene: sim.state.activeScene,
      activeCountryId: sim.state.activeCountry?.id || null,
      globe: { ...sim.state.globe },
      truck: { ...sim.state.stadium.truck },
      crushCount: sim.state.stadium.crushCount,
      counters: countGlobeSummary(world, seen),
    }),
    getThemeState: () => renderer.getThemeState(),
    enterCountry: (countryId) => {
      const c = world.countriesById.get(countryId);
      if (c) openCountryStadium(c);
    },
    returnToGlobe: () => goBackToGlobe(),
    setGlobeView: (lonDeg, latDeg) => sim.setGlobeView(lonDeg, latDeg),
    stepInputsForTest: (patch) => sim.setInputs(patch),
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

    // Sync bench autopilot scene switch to UI
    if (sim.state.activeScene !== lastScene) {
      lastScene = sim.state.activeScene;
      const isGlobe = lastScene === 'globe';
      globeUi.classList.toggle('is-hidden', !isGlobe);
      stadiumUi.classList.toggle('is-hidden', isGlobe);
      if (!isGlobe && sim.state.activeCountry) {
        renderer.applyCountryTheme(sim.state.activeCountry);
        stadiumFlagImg.src = `assets/flags/${sim.state.activeCountry.flagAsset || sim.state.activeCountry.id}.svg`;
        stadiumCountryName.textContent = sim.state.activeCountry.name;
      }
    }

    renderer.render(sim.state);
    if (sim.state.activeScene === 'globe') {
      syncFloatingPins();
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
