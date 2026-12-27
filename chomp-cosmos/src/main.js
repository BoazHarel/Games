/**
 * Chomp Cosmos — Main Application Bootstrap, Input, & Loop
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
} from './sim.js';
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

const hudStageCur = document.getElementById('hud-stage-cur');
const hudStageNext = document.getElementById('hud-stage-next');
const hudEvoFill = document.getElementById('hud-evo-fill');
const hudStageDots = document.getElementById('hud-stage-dots');
const hudScore = document.getElementById('hud-score');
const hudHearts = document.getElementById('hud-hearts');
const victoryScore = document.getElementById('victory-score');
const gameoverScore = document.getElementById('gameover-score');
const gameoverStageIcon = document.getElementById('gameover-stage-icon');

const btnPlay = document.getElementById('btn-play');
const btnRestart = document.getElementById('btn-restart');
const btnMute = document.getElementById('btn-mute');
const btnMuteTitle = document.getElementById('btn-mute-title');
const btnEndless = document.getElementById('btn-endless');
const btnVictoryReplay = document.getElementById('btn-victory-replay');
const btnGameoverReplay = document.getElementById('btn-gameover-replay');
const modeButtons = Array.from(document.querySelectorAll('.mode-pill'));

const audio = createAudioEngine();
const renderer = createRenderer(canvas);

let selectedMode = 'adventure';
const state = createInitialState({
  mode: selectedMode,
  viewportWidth: window.innerWidth,
  viewportHeight: window.innerHeight,
});
// Showcase the sunlit tropical Coral Reef aquarium live behind the Title screen;
// pressing Play starts cleanly at Stage 0 (Microbe).
setStageForTesting(state, 1);

// Build stage dots once
hudStageDots.innerHTML = STAGES.map((_, idx) => `<span class="stage-dot" data-idx="${idx}"></span>`).join('');
const dotEls = Array.from(hudStageDots.querySelectorAll('.stage-dot'));

// Build hearts once
hudHearts.innerHTML = Array.from({ length: 3 }, () => `<span class="heart-pip">🫧</span>`).join('');
const heartEls = Array.from(hudHearts.querySelectorAll('.heart-pip'));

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
  const icon = muted ? '🔇' : '🔊';
  btnMute.textContent = icon;
  btnMuteTitle.textContent = icon;
  btnMute.setAttribute('aria-pressed', String(muted));
  btnMuteTitle.setAttribute('aria-pressed', String(muted));
}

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
  });
});

function beginPlay() {
  audio.unlock();
  startGame(state, selectedMode);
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

// Pointer / Touch steering on canvas (works seamlessly for finger drag AND mouse move!)
let activePointerId = null;

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (state.phase !== 'playing') return;
  if (activePointerId !== null && e.pointerId !== activePointerId) {
    // Second finger tap triggers Turbo Dash!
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
    victoryScore.textContent = String(state.score);
  } else if (state.phase === 'gameover') {
    gameoverScore.textContent = String(state.score);
    gameoverStageIcon.textContent = `${STAGES[state.stageIndex].icon} 💫`;
  }
}

function syncHud() {
  const stage = STAGES[state.stageIndex];
  const nextStage = STAGES[state.stageIndex + 1];
  const progress = getStageProgress(state.player.size, stage);

  hudStageCur.textContent = stage.icon;
  hudStageNext.textContent = nextStage ? nextStage.icon : '👑';
  hudEvoFill.style.width = `${Math.max(5, Math.round(progress * 100))}%`;
  hudScore.textContent = String(state.score);

  dotEls.forEach((dot, idx) => {
    dot.classList.toggle('done', idx < state.stageIndex);
    dot.classList.toggle('current', idx === state.stageIndex);
  });

  heartEls.forEach((el, idx) => {
    const alive = idx < state.player.hearts;
    el.textContent = alive ? '❤️' : '🫧';
    el.classList.toggle('lost', !alive);
  });

  dashBtn.classList.toggle('recharging', state.player.dashEnergy < 0.35 || state.player.dashCooldown > 0);

  // Active Mini-Game Banner
  if (state.activeEvent) {
    eventBanner.classList.remove('hidden');
    const icon =
      state.activeEvent.type === 'bubble_frenzy' ? '🫧✨' :
      state.activeEvent.type === 'rainbow_rush' ? '🌈⚡' : '🌀⭐';
    eventIconEl.textContent = icon;
    const pct = Math.max(0, Math.min(100, (state.activeEvent.timer / state.activeEvent.duration) * 100));
    eventBarFill.style.width = `${pct}%`;
  } else {
    eventBanner.classList.add('hidden');
  }

  // Evolution Celebration Toast
  if (state.evolutionBannerTimer > 0) {
    evoToast.classList.remove('hidden');
    const prevIdx = Math.max(0, state.evolutionBannerStage - 1);
    evoToastFrom.textContent = STAGES[prevIdx].icon;
    evoToastTo.textContent = STAGES[state.evolutionBannerStage].icon;
  } else {
    evoToast.classList.add('hidden');
  }
}

// Expose deterministic inspection API for automated E2E verification
window.__CHOMP__ = {
  state,
  STAGES,
  start: beginPlay,
  setStage: (idx) => {
    setStageForTesting(state, idx);
    syncOverlays();
    syncHud();
  },
  triggerMiniGame: (type) => {
    triggerMiniGame(state, type);
    syncHud();
  },
  spawnSpecial: (type, x, y) => spawnSpecial(state, type, x, y),
  step: (dt) => {
    stepSimulation(state, dt);
    syncOverlays();
    syncHud();
    renderer.render(state);
  },
};

// Optional URL params for quick testing/preview (?autostart=1&stage=6)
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
