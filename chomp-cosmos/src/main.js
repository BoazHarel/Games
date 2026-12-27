/**
 * Chomp Cosmos v2 — Main Application Bootstrap, Custom Vector HUD, Cosmetics & Loop
 */

import { STAGES, getStageProgress } from './stages.js';
import {
  createInitialState,
  startGame,
  continueEndless,
  stepSimulation,
  setStageForTesting,
  triggerMiniGame,
  spawnSpecial,
  spawnHelperBuddy,
  spawnBossEncounter,
} from './sim.js';
import {
  HATS,
  TRAILS,
  loadProgress,
  saveProgress,
  recordRunProgress,
  isHatUnlocked,
  isTrailUnlocked,
} from './cosmetics.js';
import {
  getStageSvg,
  getUiIconSvg,
  getEventSvg,
  getHatSvg,
  getTrailSvg,
} from './icons.js';
import { createAudioEngine } from './audio.js';
import { createRenderer } from './renderer.js';

const canvas = document.getElementById('game-canvas');
const hudEl = document.getElementById('hud');
const overlayTitle = document.getElementById('overlay-title');
const overlayVictory = document.getElementById('overlay-victory');
const overlayGameOver = document.getElementById('overlay-gameover');
const dashBtn = document.getElementById('btn-dash');
const eventBanner = document.getElementById('event-banner');
const eventIconEl = document.getElementById('event-icon');
const eventBarFill = document.getElementById('event-bar-fill');
const evoToast = document.getElementById('evo-toast');
const evoToastFrom = document.getElementById('evo-toast-from');
const evoToastTo = document.getElementById('evo-toast-to');
const evoToastArrow = document.getElementById('evo-toast-arrow');
const evoToastSpark = document.getElementById('evo-toast-spark');

const hudStageCur = document.getElementById('hud-stage-cur');
const hudStageNext = document.getElementById('hud-stage-next');
const hudEvoFill = document.getElementById('hud-evo-fill');
const hudStageDots = document.getElementById('hud-stage-dots');
const hudScore = document.getElementById('hud-score');
const hudScoreStar = document.getElementById('hud-score-star');
const hudHearts = document.getElementById('hud-hearts');
const hudCombo = document.getElementById('hud-combo');
const hudComboIcon = document.getElementById('hud-combo-icon');
const hudComboVal = document.getElementById('hud-combo-val');

const victoryIcons = document.getElementById('victory-icons');
const victoryStar = document.getElementById('victory-star');
const victoryScore = document.getElementById('victory-score');
const gameoverStageIcon = document.getElementById('gameover-stage-icon');
const gameoverStar = document.getElementById('gameover-star');
const gameoverScore = document.getElementById('gameover-score');

const titleBadge = document.getElementById('title-badge');
const evoStrip = document.getElementById('evo-strip');
const hatPicker = document.getElementById('hat-picker');
const trailPicker = document.getElementById('trail-picker');

const btnHome = document.getElementById('btn-home');
const btnHomeTitle = document.getElementById('btn-home-title');
const btnRestart = document.getElementById('btn-restart');
const btnMute = document.getElementById('btn-mute');
const btnMuteTitle = document.getElementById('btn-mute-title');
const btnPlay = document.getElementById('btn-play');
const btnEndless = document.getElementById('btn-endless');
const btnVictoryReplay = document.getElementById('btn-victory-replay');
const btnVictoryHome = document.getElementById('btn-victory-home');
const btnGameoverReplay = document.getElementById('btn-gameover-replay');
const btnGameoverHome = document.getElementById('btn-gameover-home');
const dashIconEl = document.getElementById('dash-icon');
const modeButtons = Array.from(document.querySelectorAll('.mode-pill'));

const audio = createAudioEngine();
const renderer = createRenderer(canvas);
const progress = loadProgress();

let selectedMode = 'adventure';
const state = createInitialState({
  mode: selectedMode,
  viewportWidth: window.innerWidth,
  viewportHeight: window.innerHeight,
  selectedHat: progress.selectedHat,
  selectedTrail: progress.selectedTrail,
});

// Showcase the sunlit tropical Coral Reef aquarium live behind the Title screen!
setStageForTesting(state, 1);

// Mount all static crisp custom SVG icons once!
btnHome.innerHTML = getUiIconSvg('home');
btnHomeTitle.innerHTML = getUiIconSvg('home');
btnRestart.innerHTML = getUiIconSvg('restart');
hudScoreStar.innerHTML = getUiIconSvg('star');
hudComboIcon.innerHTML = getUiIconSvg('star');
dashIconEl.innerHTML = getUiIconSvg('dash');
btnPlay.innerHTML = getUiIconSvg('play');
evoToastArrow.innerHTML = getUiIconSvg('arrow_right');
evoToastSpark.innerHTML = getUiIconSvg('star');

document.getElementById('mode-adventure').innerHTML = getUiIconSvg('mode_adventure');
document.getElementById('mode-turbo').innerHTML = getUiIconSvg('mode_turbo');

titleBadge.innerHTML = `
  <span class="badge-svg-lg">${getStageSvg(1)}</span>
  <span class="badge-svg-sm">${getUiIconSvg('star')}</span>
  <span class="badge-svg-lg">${getStageSvg(6)}</span>
`;

evoStrip.innerHTML = STAGES.map((st, idx) =>
  `<span class="strip-stage">${getStageSvg(st.index)}</span>${idx < STAGES.length - 1 ? `<span class="strip-arrow">${getUiIconSvg('arrow_right')}</span>` : ''}`
).join('');

victoryIcons.innerHTML = `
  <span class="end-icon-svg">${getUiIconSvg('trophy')}</span>
  <span class="end-icon-svg">${getStageSvg(6)}</span>
  <span class="end-icon-svg">${getUiIconSvg('crown')}</span>
`;
victoryStar.innerHTML = getUiIconSvg('star');
gameoverStar.innerHTML = getUiIconSvg('star');
btnEndless.innerHTML = `${getStageSvg(6)}${getUiIconSvg('infinity')}`;
btnVictoryReplay.innerHTML = getUiIconSvg('restart');
btnVictoryHome.innerHTML = getUiIconSvg('home');
btnGameoverReplay.innerHTML = getUiIconSvg('restart');
btnGameoverHome.innerHTML = getUiIconSvg('home');

// Build stage dots once
hudStageDots.innerHTML = STAGES.map((_, idx) => `<span class="stage-dot" data-idx="${idx}"></span>`).join('');
const dotEls = Array.from(hudStageDots.querySelectorAll('.stage-dot'));

// Build heart pips once
const heartFullSvg = getUiIconSvg('heart_full');
const heartEmptySvg = getUiIconSvg('heart_empty');
hudHearts.innerHTML = Array.from({ length: 3 }, () => `<span class="heart-pip">${heartFullSvg}</span>`).join('');
const heartEls = Array.from(hudHearts.querySelectorAll('.heart-pip'));

// Cache per-stage SVGs for ultra-fast HUD updates (zero DOM thrash!)
const stageSvgCache = STAGES.map((st) => getStageSvg(st.index));
const crownSvg = getUiIconSvg('crown');
const eventSvgCache = {
  bubble_frenzy: getEventSvg('bubble_frenzy'),
  rainbow_rush: getEventSvg('rainbow_rush'),
  vortex_feast: getEventSvg('vortex_feast'),
  comet_rush: getEventSvg('comet_rush'),
  supernova_chain: getEventSvg('supernova_chain'),
  boss_encounter: getEventSvg('boss_encounter'),
};

let lastHudStageIdx = -1;
let lastHudHearts = -1;
let lastEventType = null;
let lastEvoToastStage = -1;

function renderCosmeticPickers() {
  hatPicker.innerHTML = HATS.map((hat) => {
    const unlocked = isHatUnlocked(hat.id, progress);
    const active = state.selectedHat === hat.id;
    return `
      <button
        type="button"
        class="cosmetic-btn${active ? ' active' : ''}${unlocked ? '' : ' locked'}"
        data-hat="${hat.id}"
        aria-pressed="${String(active)}"
        aria-disabled="${String(!unlocked)}"
        aria-label="${hat.id} hat"
      >
        ${getHatSvg(hat.id)}
        ${unlocked ? '' : `<span class="cosmetic-lock">${getUiIconSvg('lock')}</span>`}
      </button>
    `;
  }).join('');

  trailPicker.innerHTML = TRAILS.map((tr) => {
    const unlocked = isTrailUnlocked(tr.id, progress);
    const active = state.selectedTrail === tr.id;
    return `
      <button
        type="button"
        class="cosmetic-btn${active ? ' active' : ''}${unlocked ? '' : ' locked'}"
        data-trail="${tr.id}"
        aria-pressed="${String(active)}"
        aria-disabled="${String(!unlocked)}"
        aria-label="${tr.id} trail"
      >
        ${getTrailSvg(tr.id)}
        ${unlocked ? '' : `<span class="cosmetic-lock">${getUiIconSvg('lock')}</span>`}
      </button>
    `;
  }).join('');

  hatPicker.querySelectorAll('[data-hat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      const id = btn.dataset.hat;
      if (!isHatUnlocked(id, progress)) return;
      state.selectedHat = id;
      progress.selectedHat = id;
      saveProgress(progress);
      renderCosmeticPickers();
      audio.handleEvents([{ type: 'bubble_pop', combo: 3 }]);
    });
  });

  trailPicker.querySelectorAll('[data-trail]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      const id = btn.dataset.trail;
      if (!isTrailUnlocked(id, progress)) return;
      state.selectedTrail = id;
      progress.selectedTrail = id;
      saveProgress(progress);
      renderCosmeticPickers();
      audio.handleEvents([{ type: 'bubble_pop', combo: 5 }]);
    });
  });
}

renderCosmeticPickers();

function handleResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  state.viewportWidth = w;
  state.viewportHeight = h;
  renderer.resize(w, h);
}
window.addEventListener('resize', handleResize);
handleResize();

function syncMuteIcons() {
  const muted = audio.isMuted();
  const svg = getUiIconSvg(muted ? 'sound_off' : 'sound_on');
  btnMute.innerHTML = svg;
  btnMuteTitle.innerHTML = svg;
  btnMute.setAttribute('aria-pressed', String(muted));
  btnMuteTitle.setAttribute('aria-pressed', String(muted));
  btnMute.dataset.muted = String(muted);
  btnMuteTitle.dataset.muted = String(muted);
}
syncMuteIcons();

function toggleMute() {
  audio.toggleMute();
  syncMuteIcons();
}

btnMute.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleMute();
});
btnMuteTitle.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleMute();
});

modeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    selectedMode = btn.dataset.mode || 'adventure';
    modeButtons.forEach((b) => {
      const active = b === btn;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    audio.handleEvents([{ type: 'bubble_pop', combo: 2 }]);
  });
});

function beginPlay() {
  audio.unlock();
  progress.gamesPlayed = (progress.gamesPlayed || 0) + 1;
  saveProgress(progress);
  startGame(state, selectedMode);
  lastHudStageIdx = -1;
  lastHudHearts = -1;
  lastEventType = null;
  lastEvoToastStage = -1;
  syncOverlays();
  syncHud();
}

btnPlay.addEventListener('click', beginPlay);
btnRestart.addEventListener('click', (e) => {
  e.stopPropagation();
  beginPlay();
});
btnVictoryReplay.addEventListener('click', beginPlay);
btnGameoverReplay.addEventListener('click', beginPlay);
btnEndless.addEventListener('click', () => {
  audio.unlock();
  continueEndless(state);
  syncOverlays();
});

dashBtn.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  e.preventDefault();
  audio.unlock();
  state.input.dashRequested = true;
});

// Pointer / Touch steering on canvas (seamless finger drag + mouse move + 2nd finger dash!)
let activePointerId = null;

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (state.phase !== 'playing') return;
  if (activePointerId !== null && e.pointerId !== activePointerId) {
    state.input.dashRequested = true;
    return;
  }
  activePointerId = e.pointerId;
  state.input.pointerActive = true;
  state.input.pointerScreenX = e.clientX;
  state.input.pointerScreenY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  if (state.phase !== 'playing') return;
  if (e.pointerType === 'mouse' || e.pointerId === activePointerId) {
    state.input.pointerActive = true;
    state.input.pointerScreenX = e.clientX;
    state.input.pointerScreenY = e.clientY;
  }
});

window.addEventListener('pointerup', (e) => {
  if (e.pointerId === activePointerId) {
    activePointerId = null;
    if (e.pointerType !== 'mouse') {
      state.input.pointerActive = false;
    }
  }
});

window.addEventListener('pointercancel', () => {
  activePointerId = null;
  state.input.pointerActive = false;
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (state.phase === 'playing') state.input.dashRequested = true;
});

// Keyboard Controls (WASD / Arrows + Space/Shift for Dash)
const keysDown = new Set();

function recomputeKeyVector() {
  let kx = 0;
  let ky = 0;
  if (keysDown.has('ArrowLeft') || keysDown.has('KeyA')) kx -= 1;
  if (keysDown.has('ArrowRight') || keysDown.has('KeyD')) kx += 1;
  if (keysDown.has('ArrowUp') || keysDown.has('KeyW')) ky -= 1;
  if (keysDown.has('ArrowDown') || keysDown.has('KeyS')) ky += 1;
  state.input.keyX = kx;
  state.input.keyY = ky;
  if (kx !== 0 || ky !== 0) {
    state.input.pointerActive = false;
  }
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  audio.unlock();
  if (state.phase === 'title' && (e.code === 'Space' || e.code === 'Enter')) {
    beginPlay();
    return;
  }
  if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    if (state.phase === 'playing') state.input.dashRequested = true;
    return;
  }
  keysDown.add(e.code);
  recomputeKeyVector();
});

window.addEventListener('keyup', (e) => {
  keysDown.delete(e.code);
  recomputeKeyVector();
});

function syncOverlays() {
  const isPlaying = state.phase === 'playing';
  hudEl.classList.toggle('hidden', !isPlaying);
  dashBtn.classList.toggle('hidden', !isPlaying);
  overlayTitle.classList.toggle('hidden', state.phase !== 'title');
  overlayVictory.classList.toggle('hidden', state.phase !== 'victory');
  overlayGameOver.classList.toggle('hidden', state.phase !== 'gameover');

  if (state.phase === 'victory') {
    recordRunProgress(progress, { stageIndex: state.stageIndex, score: state.score });
    renderCosmeticPickers();
    victoryScore.textContent = String(state.score);
  } else if (state.phase === 'gameover') {
    recordRunProgress(progress, { stageIndex: state.stageIndex, score: state.score });
    renderCosmeticPickers();
    gameoverScore.textContent = String(state.score);
    gameoverStageIcon.innerHTML = `<span class="end-icon-svg">${stageSvgCache[state.stageIndex]}</span><span class="end-icon-svg">${getUiIconSvg('star')}</span>`;
  }
}

function syncHud() {
  const stage = STAGES[state.stageIndex];
  const progressFrac = getStageProgress(state.player.size, stage);

  if (lastHudStageIdx !== state.stageIndex) {
    lastHudStageIdx = state.stageIndex;
    hudStageCur.innerHTML = stageSvgCache[state.stageIndex];
    hudStageNext.innerHTML = state.stageIndex + 1 < STAGES.length ? stageSvgCache[state.stageIndex + 1] : crownSvg;
    dotEls.forEach((dot, idx) => {
      dot.classList.toggle('done', idx < state.stageIndex);
      dot.classList.toggle('current', idx === state.stageIndex);
    });
  }

  hudEvoFill.style.width = `${Math.max(5, Math.round(progressFrac * 100))}%`;
  hudScore.textContent = String(state.score);

  if (state.combo >= 3) {
    const mult = 1 + Math.min(5, Math.floor(state.combo / 3));
    hudCombo.classList.remove('hidden');
    hudComboVal.textContent = `×${mult}`;
  } else {
    hudCombo.classList.add('hidden');
  }

  if (lastHudHearts !== state.player.hearts) {
    lastHudHearts = state.player.hearts;
    heartEls.forEach((el, idx) => {
      const alive = idx < state.player.hearts;
      el.innerHTML = alive ? heartFullSvg : heartEmptySvg;
      el.classList.toggle('lost', !alive);
    });
  }

  dashBtn.classList.toggle('recharging', state.player.dashEnergy < 0.35 || state.player.dashCooldown > 0);

  // Active Mini-Game Banner
  if (state.activeEvent) {
    eventBanner.classList.remove('hidden');
    if (lastEventType !== state.activeEvent.type) {
      lastEventType = state.activeEvent.type;
      eventIconEl.innerHTML = eventSvgCache[state.activeEvent.type] || getUiIconSvg('star');
    }
    const pct = Math.max(0, Math.min(100, (state.activeEvent.timer / state.activeEvent.duration) * 100));
    eventBarFill.style.width = `${pct}%`;
  } else {
    eventBanner.classList.add('hidden');
    lastEventType = null;
  }

  // Evolution Celebration Toast
  if (state.evolutionBannerTimer > 0) {
    evoToast.classList.remove('hidden');
    if (lastEvoToastStage !== state.evolutionBannerStage) {
      lastEvoToastStage = state.evolutionBannerStage;
      const prevIdx = Math.max(0, state.evolutionBannerStage - 1);
      evoToastFrom.innerHTML = stageSvgCache[prevIdx];
      evoToastTo.innerHTML = stageSvgCache[state.evolutionBannerStage];
    }
  } else {
    evoToast.classList.add('hidden');
    lastEvoToastStage = -1;
  }
}

// Deterministic inspection API for automated E2E verification & proof captures
window.__CHOMP__ = {
  state,
  STAGES,
  progress,
  start: beginPlay,
  setStage: (idx) => {
    setStageForTesting(state, idx);
    lastHudStageIdx = -1;
    syncOverlays();
    syncHud();
  },
  setHat: (hatId) => {
    state.selectedHat = hatId;
    progress.selectedHat = hatId;
    renderCosmeticPickers();
  },
  setTrail: (trailId) => {
    state.selectedTrail = trailId;
    progress.selectedTrail = trailId;
    renderCosmeticPickers();
  },
  triggerMiniGame: (type) => {
    triggerMiniGame(state, type);
    syncHud();
  },
  spawnSpecial: (type, x, y) => spawnSpecial(state, type, x, y),
  spawnHelper: () => spawnHelperBuddy(state),
  spawnBoss: () => spawnBossEncounter(state),
  step: (dt) => {
    stepSimulation(state, dt);
    syncOverlays();
    syncHud();
    renderer.render(state);
  },
};

// Optional URL params for quick preview (?autostart=1&stage=6)
const params = new URLSearchParams(window.location.search);
if (params.get('autostart') === '1') {
  beginPlay();
  if (params.has('stage')) {
    const idx = Number(params.get('stage'));
    if (Number.isFinite(idx)) {
      setStageForTesting(state, idx);
      syncHud();
    }
  }
  if (params.has('event')) {
    triggerMiniGame(state, params.get('event'));
    syncHud();
  }
}

// Main 60fps Game Loop
let lastTime = performance.now();
let prevPhase = state.phase;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  stepSimulation(state, dt);
  audio.handleEvents(state.tickEvents);
  audio.updateMusic(state, dt);

  // Unlock cosmetics in real time on stage evolution!
  if (state.tickEvents.some((e) => e.type === 'evolve')) {
    recordRunProgress(progress, { stageIndex: state.stageIndex, score: state.score });
    renderCosmeticPickers();
  }

  if (state.phase !== prevPhase) {
    prevPhase = state.phase;
    syncOverlays();
  }
  if (state.phase === 'playing') {
    syncHud();
  }

  renderer.render(state);
  requestAnimationFrame(frame);
}

syncOverlays();
requestAnimationFrame(frame);
