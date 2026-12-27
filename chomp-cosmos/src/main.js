/**
 * Chomp Cosmos v2 — Main Application Bootstrap, 56-Stage Scalable HUD,
 * Visual Evolution Atlas, Cosmetics & 60fps Game Loop
 */

import { REALMS, STAGES, REALM_STAGES, getStageProgress } from './stages.js';
import {
  createInitialState,
  startGame,
  continueEndless,
  stepSimulation,
  setStageForTesting,
  triggerMiniGame,
  triggerFever,
  triggerDiscoParty,
  triggerMysteryBoxSurprise,
  triggerVictoryFinale,
  spawnSpecial,
  spawnHelperBuddy,
  spawnBossEncounter,
} from './sim.js';
import { getStageTheme } from './stage-themes.js';
import {
  HATS,
  TRAILS,
  loadProgress,
  saveProgress,
  recordRunProgress,
  isHatUnlocked,
  isTrailUnlocked,
  isStageUnlocked,
} from './cosmetics.js';
import {
  getUiIconSvg,
  getEventSvg,
  getHatSvg,
  getTrailSvg,
} from './icons.js';
import { getStageStickerDataUrl, clearStickerCache } from './sprites.js';
import { createAudioEngine } from './audio.js';
import { createRenderer } from './renderer.js';

const canvas = document.getElementById('game-canvas');
const hudEl = document.getElementById('hud');
const overlayTitle = document.getElementById('overlay-title');
const overlayAtlas = document.getElementById('overlay-atlas');
const overlayVictory = document.getElementById('overlay-victory');
const overlayGameOver = document.getElementById('overlay-gameover');
const dashBtn = document.getElementById('btn-dash');
const dashBtnP2 = document.getElementById('btn-dash-p2');
const eventBanner = document.getElementById('event-banner');
const eventIconEl = document.getElementById('event-icon');
const eventBarFill = document.getElementById('event-bar-fill');
const eventCountEl = document.getElementById('event-count');
const eventCountStar = document.getElementById('event-count-star');
const eventCountVal = document.getElementById('event-count-val');
const evoToast = document.getElementById('evo-toast');
const evoToastFrom = document.getElementById('evo-toast-from');
const evoToastTo = document.getElementById('evo-toast-to');
const evoToastArrow = document.getElementById('evo-toast-arrow');
const evoToastNum = document.getElementById('evo-toast-num');

const hudStageCur = document.getElementById('hud-stage-cur');
const hudStageNum = document.getElementById('hud-stage-num');
const hudStageNext = document.getElementById('hud-stage-next');
const hudEvoFill = document.getElementById('hud-evo-fill');
const hudRealmDots = document.getElementById('hud-realm-dots');
const hudScore = document.getElementById('hud-score');
const hudScoreStar = document.getElementById('hud-score-star');
const hudHearts = document.getElementById('hud-hearts');
const hudCombo = document.getElementById('hud-combo');
const hudComboIcon = document.getElementById('hud-combo-icon');
const hudComboVal = document.getElementById('hud-combo-val');

const victoryIcons = document.getElementById('victory-icons');
const victoryCrownTop = document.getElementById('victory-crown-top');
const victoryStar = document.getElementById('victory-star');
const victoryScore = document.getElementById('victory-score');
const btnVictoryToybox = document.getElementById('btn-victory-toybox');
const gameoverStageIcon = document.getElementById('gameover-stage-icon');
const gameoverStar = document.getElementById('gameover-star');
const gameoverScore = document.getElementById('gameover-score');

const titleBadge = document.getElementById('title-badge');
const evoStrip = document.getElementById('evo-strip');
const hatPicker = document.getElementById('hat-picker');
const trailPicker = document.getElementById('trail-picker');

const atlasCountEl = document.getElementById('atlas-count');
const atlasStarIcon = document.getElementById('atlas-star-icon');
const atlasRealmTabs = document.getElementById('atlas-realm-tabs');
const atlasStageGrid = document.getElementById('atlas-stage-grid');
const btnAtlas = document.getElementById('btn-atlas');
const btnAtlasTitle = document.getElementById('btn-atlas-title');
const btnToyboxTitle = document.getElementById('btn-toybox-title');
const btnAtlasClose = document.getElementById('btn-atlas-close');
const btnAtlasUnlock = document.getElementById('btn-atlas-unlock');
const atlasKeyIcon = document.getElementById('atlas-key-icon');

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
const dashIconP2El = document.getElementById('dash-icon-p2');
const modeButtons = Array.from(document.querySelectorAll('.mode-pill'));

const audio = createAudioEngine();
const renderer = createRenderer(canvas);
const progress = loadProgress();

let selectedMode = 'adventure';
let atlasOpen = false;
let atlasRealmIdx = 0;

const state = createInitialState({
  mode: selectedMode,
  viewportWidth: window.innerWidth,
  viewportHeight: window.innerHeight,
  selectedHat: progress.selectedHat,
  selectedTrail: progress.selectedTrail,
});

// Showcase the sunlit painted Coral Reef aquarium live behind the Title screen!
setStageForTesting(state, 6);

function makeStickerImg(stageIndex) {
  const url = getStageStickerDataUrl(stageIndex);
  return `<img class="stage-sticker-img" src="${url}" alt="" draggable="false">`;
}

// Mount all static crisp custom SVG icons once!
btnHome.innerHTML = getUiIconSvg('home');
btnHomeTitle.innerHTML = getUiIconSvg('home');
btnAtlas.innerHTML = getUiIconSvg('toybox');
btnAtlasTitle.innerHTML = getUiIconSvg('toybox');
btnToyboxTitle.innerHTML = getUiIconSvg('toybox');
btnAtlasClose.innerHTML = getUiIconSvg('close');
atlasKeyIcon.innerHTML = getUiIconSvg('key');
atlasStarIcon.innerHTML = getUiIconSvg('star');
btnRestart.innerHTML = getUiIconSvg('restart');
hudScoreStar.innerHTML = getUiIconSvg('star');
hudComboIcon.innerHTML = getUiIconSvg('star');
eventCountStar.innerHTML = getUiIconSvg('star');
dashIconEl.innerHTML = getUiIconSvg('dash');
dashIconP2El.innerHTML = getUiIconSvg('dash');
btnPlay.innerHTML = getUiIconSvg('play');
evoToastArrow.innerHTML = getUiIconSvg('arrow_right');
victoryCrownTop.innerHTML = getUiIconSvg('crown');
btnVictoryToybox.innerHTML = getUiIconSvg('toybox');

document.getElementById('mode-adventure').innerHTML = getUiIconSvg('mode_adventure');
document.getElementById('mode-turbo').innerHTML = getUiIconSvg('mode_turbo');
document.getElementById('mode-coop').innerHTML = getUiIconSvg('mode_coop');

function mountTitleStickers() {
  titleBadge.innerHTML = `
    <span class="badge-svg-lg">${makeStickerImg(6)}</span>
    <span class="badge-svg-sm">${getUiIconSvg('star')}</span>
    <span class="badge-svg-lg">${makeStickerImg(52)}</span>
  `;

  // Show 8 iconic realm milestones + "56" pill on the title evolution strip!
  const highlightIndices = [1, 6, 13, 18, 27, 35, 47, 52];
  evoStrip.innerHTML =
    highlightIndices.map((idx, pos) =>
      `<span class="strip-stage">${makeStickerImg(idx)}</span>${pos < highlightIndices.length - 1 ? `<span class="strip-arrow">${getUiIconSvg('arrow_right')}</span>` : ''}`
    ).join('') + `<span class="strip-count-pill">56</span>`;

  victoryIcons.innerHTML = `
    <span class="end-icon-svg">${getUiIconSvg('trophy')}</span>
    <span class="end-icon-svg end-icon-hero-center">${makeStickerImg(STAGES.length - 1)}</span>
    <span class="end-icon-svg">${getUiIconSvg('trophy')}</span>
  `;
  btnEndless.innerHTML = `${makeStickerImg(STAGES.length - 1)}${getUiIconSvg('infinity')}`;
}
mountTitleStickers();
victoryStar.innerHTML = getUiIconSvg('star');
gameoverStar.innerHTML = getUiIconSvg('star');
btnVictoryReplay.innerHTML = getUiIconSvg('restart');
btnVictoryHome.innerHTML = getUiIconSvg('home');
btnGameoverReplay.innerHTML = getUiIconSvg('restart');
btnGameoverHome.innerHTML = getUiIconSvg('home');

// Build heart pips once
const heartFullSvg = getUiIconSvg('heart_full');
const heartEmptySvg = getUiIconSvg('heart_empty');
hudHearts.innerHTML = Array.from({ length: 3 }, () => `<span class="heart-pip">${heartFullSvg}</span>`).join('');
const heartEls = Array.from(hudHearts.querySelectorAll('.heart-pip'));

const crownSvg = getUiIconSvg('crown');
const eventSvgCache = {
  bubble_frenzy: getEventSvg('bubble_frenzy'),
  rainbow_rush: getEventSvg('rainbow_rush'),
  vortex_feast: getEventSvg('vortex_feast'),
  comet_rush: getEventSvg('comet_rush'),
  supernova_chain: getEventSvg('supernova_chain'),
  pinata_dash: getEventSvg('pinata_dash'),
  boss_encounter: getEventSvg('boss_encounter'),
};

let lastHudStageIdx = -1;
let lastHudHearts = -1;
let lastEventType = null;
let lastEvoToastStage = -1;
let lastHudScore = -1;
let lastEvoPct = -1;
let lastEventPct = -1;
let lastEventCount = -1;
let lastComboKey = '';
let lastDashRecharging = null;
let lastDashP2Recharging = null;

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

function renderAtlas() {
  const unlockedTotal = progress.sandboxAllUnlocked ? STAGES.length : (progress.maxStageReached + 1);
  atlasCountEl.textContent = `${unlockedTotal} / ${STAGES.length}`;
  btnAtlasUnlock.classList.toggle('active', Boolean(progress.sandboxAllUnlocked));
  btnAtlasUnlock.setAttribute('aria-pressed', String(Boolean(progress.sandboxAllUnlocked)));

  const activeRealm = REALMS[atlasRealmIdx] || REALMS[0];
  atlasStageGrid.style.setProperty('--realm-accent', activeRealm.accent);

  atlasRealmTabs.innerHTML = REALMS.map((realm) => {
    const realmList = REALM_STAGES[realm.index] || [];
    const realmUnlockedCount = realmList.filter((s) => isStageUnlocked(s.index, progress)).length;
    const realmDone = realmUnlockedCount === realmList.length && realmList.length > 0;
    return `
      <button
        type="button"
        class="realm-tab${realm.index === atlasRealmIdx ? ' active' : ''}${realmDone ? ' completed' : ''}"
        data-realm="${realm.index}"
        style="--tab-bg: url('${realm.bgAsset}'); --tab-accent: ${realm.accent};"
        role="tab"
        aria-selected="${String(realm.index === atlasRealmIdx)}"
        aria-label="Realm ${realm.index + 1}"
      >
        <span class="realm-tab-sticker">${makeStickerImg(realm.iconStageIndex)}</span>
        <span class="realm-tab-pip">${realmDone ? '★' : `${realmUnlockedCount}/${realmList.length}`}</span>
      </button>
    `;
  }).join('');

  const stagesInRealm = REALM_STAGES[atlasRealmIdx] || [];
  atlasStageGrid.innerHTML = stagesInRealm.map((st) => {
    const unlocked = isStageUnlocked(st.index, progress);
    const isCur = state.phase === 'playing' && state.stageIndex === st.index;
    const theme = getStageTheme(st.index);
    return `
      <button
        type="button"
        class="atlas-stage-card${unlocked ? ' unlocked' : ' locked'}${isCur ? ' current' : ''}"
        data-stage-jump="${st.index}"
        style="--card-bg: url('${activeRealm.bgAsset}'); --card-grad: ${theme.cardGrad}; --card-glow: ${theme.glow}; --card-accent: ${theme.accent};"
        aria-disabled="${String(!unlocked)}"
        aria-label="Stage ${st.index + 1}"
      >
        <span class="atlas-stage-num">#${st.index + 1}</span>
        ${unlocked ? `<span class="atlas-stage-emblem" aria-hidden="true">${st.icon}</span>` : ''}
        ${unlocked
          ? `<span class="atlas-pedestal"><span class="atlas-stage-sticker">${makeStickerImg(st.index)}</span></span>
             <span class="atlas-jump-badge">${getUiIconSvg('play')}</span>`
          : `<span class="atlas-mystery-medallion">
               <span class="atlas-mystery-q">?</span>
             </span>
             <span class="cosmetic-lock">${getUiIconSvg('lock')}</span>`
        }
      </button>
    `;
  }).join('');

  atlasRealmTabs.querySelectorAll('[data-realm]').forEach((tab) => {
    tab.addEventListener('click', () => {
      audio.unlock();
      atlasRealmIdx = Number(tab.dataset.realm) || 0;
      renderAtlas();
      audio.handleEvents([{ type: 'bubble_pop', combo: 2 }]);
    });
  });

  atlasStageGrid.querySelectorAll('[data-stage-jump]').forEach((card) => {
    card.addEventListener('click', () => {
      audio.unlock();
      const idx = Number(card.dataset.stageJump);
      if (!isStageUnlocked(idx, progress)) {
        // Playfully spotlight the Golden Toybox Key so a 3-year-old or parent immediately sees how to unlock all!
        btnAtlasUnlock.classList.remove('nudge');
        void btnAtlasUnlock.offsetWidth;
        btnAtlasUnlock.classList.add('nudge');
        audio.handleEvents([{ type: 'clam_boop', remaining: 1 }]);
        return;
      }
      atlasOpen = false;
      overlayAtlas.classList.add('hidden');
      if (state.phase !== 'playing') {
        startGame(state, selectedMode);
      }
      setStageForTesting(state, idx);
      lastHudStageIdx = -1;
      syncOverlays();
      syncHud();
      audio.handleEvents([{ type: 'evolve', stageIndex: idx }]);
    });
  });
}

function openAtlas() {
  audio.unlock();
  atlasOpen = true;
  atlasRealmIdx = state.phase === 'playing' ? STAGES[state.stageIndex].realmIndex : 0;
  renderAtlas();
  overlayAtlas.classList.remove('hidden');
}

function closeAtlas() {
  atlasOpen = false;
  overlayAtlas.classList.add('hidden');
}

btnAtlas.addEventListener('click', (e) => { e.stopPropagation(); openAtlas(); });
btnAtlasTitle.addEventListener('click', (e) => { e.stopPropagation(); openAtlas(); });
btnToyboxTitle.addEventListener('click', (e) => { e.stopPropagation(); openAtlas(); });
btnVictoryToybox.addEventListener('click', (e) => { e.stopPropagation(); openAtlas(); });
btnAtlasClose.addEventListener('click', closeAtlas);
btnAtlasUnlock.addEventListener('click', () => {
  audio.unlock();
  progress.sandboxAllUnlocked = !progress.sandboxAllUnlocked;
  saveProgress(progress);
  renderCosmeticPickers();
  renderAtlas();
  audio.handleEvents([{ type: 'clam_burst' }]);
});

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

btnMute.addEventListener('click', (e) => { e.stopPropagation(); toggleMute(); });
btnMuteTitle.addEventListener('click', (e) => { e.stopPropagation(); toggleMute(); });

function setSelectedMode(mode) {
  selectedMode = mode || 'adventure';
  modeButtons.forEach((b) => {
    const active = b.dataset.mode === selectedMode;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', String(active));
  });
}

modeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    setSelectedMode(btn.dataset.mode || 'adventure');
    audio.handleEvents([{ type: 'bubble_pop', combo: 2 }]);
  });
});

function beginPlay(modeOverride) {
  audio.unlock();
  if (modeOverride) {
    setSelectedMode(modeOverride);
  }
  atlasOpen = false;
  overlayAtlas.classList.add('hidden');
  progress.gamesPlayed = (progress.gamesPlayed || 0) + 1;
  saveProgress(progress);
  p1PointerId = null;
  p2PointerId = null;
  startGame(state, selectedMode);
  lastHudStageIdx = -1;
  lastHudHearts = -1;
  lastEventType = null;
  lastEvoToastStage = -1;
  lastDashRecharging = null;
  lastDashP2Recharging = null;
  syncOverlays();
  syncHud();
}

btnPlay.addEventListener('click', () => beginPlay());
btnRestart.addEventListener('click', (e) => { e.stopPropagation(); beginPlay(); });
btnVictoryReplay.addEventListener('click', () => beginPlay());
btnGameoverReplay.addEventListener('click', () => beginPlay());
btnEndless.addEventListener('click', () => {
  audio.unlock();
  continueEndless(state);
  syncOverlays();
  syncHud();
});

dashBtn.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  e.preventDefault();
  audio.unlock();
  state.input.dashRequested = true;
});

dashBtnP2.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  e.preventDefault();
  audio.unlock();
  if (state.isCoop) {
    state.input2.dashRequested = true;
  }
});

// Multi-Touch & Mouse Steering on Canvas
// 1-Player: single pointer steers P1, second finger dashes P1.
// 2-Player Co-op: two simultaneous touches independently steer P1 & P2 (nearest or unclaimed, never stealing!).
let p1PointerId = null;
let p2PointerId = null;

function screenToWorld(clientX, clientY) {
  return {
    x: state.camera.x + (clientX - state.viewportWidth * 0.5) / state.camera.zoom,
    y: state.camera.y + (clientY - state.viewportHeight * 0.5) / state.camera.zoom,
  };
}

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (state.phase !== 'playing' || atlasOpen) return;

  if (state.isCoop && state.player2) {
    if (e.pointerType === 'mouse') {
      p1PointerId = e.pointerId;
      state.input.pointerActive = true;
      state.input.pointerScreenX = e.clientX;
      state.input.pointerScreenY = e.clientY;
      return;
    }

    const wpt = screenToWorld(e.clientX, e.clientY);
    const d1 = Math.hypot(wpt.x - state.player.x, wpt.y - state.player.y);
    const d2 = Math.hypot(wpt.x - state.player2.x, wpt.y - state.player2.y);

    if (p1PointerId === null && p2PointerId === null) {
      if (d1 <= d2) {
        p1PointerId = e.pointerId;
        state.input.pointerActive = true;
        state.input.pointerScreenX = e.clientX;
        state.input.pointerScreenY = e.clientY;
      } else {
        p2PointerId = e.pointerId;
        state.input2.pointerActive = true;
        state.input2.pointerScreenX = e.clientX;
        state.input2.pointerScreenY = e.clientY;
      }
    } else if (p1PointerId === null && e.pointerId !== p2PointerId) {
      p1PointerId = e.pointerId;
      state.input.pointerActive = true;
      state.input.pointerScreenX = e.clientX;
      state.input.pointerScreenY = e.clientY;
    } else if (p2PointerId === null && e.pointerId !== p1PointerId) {
      p2PointerId = e.pointerId;
      state.input2.pointerActive = true;
      state.input2.pointerScreenX = e.clientX;
      state.input2.pointerScreenY = e.clientY;
    } else {
      // Both brothers already have active touches: 3rd finger tap boosts the closer brother!
      if (d1 <= d2) state.input.dashRequested = true;
      else state.input2.dashRequested = true;
    }
    return;
  }

  // Classic 1-Player Adventure / Turbo touch & mouse handling
  if (p1PointerId !== null && e.pointerId !== p1PointerId) {
    state.input.dashRequested = true;
    return;
  }
  p1PointerId = e.pointerId;
  state.input.pointerActive = true;
  state.input.pointerScreenX = e.clientX;
  state.input.pointerScreenY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  if (state.phase !== 'playing' || atlasOpen) return;
  if (state.isCoop && state.player2) {
    if (e.pointerId === p2PointerId) {
      state.input2.pointerActive = true;
      state.input2.pointerScreenX = e.clientX;
      state.input2.pointerScreenY = e.clientY;
    } else if (e.pointerId === p1PointerId || (e.pointerType === 'mouse' && p1PointerId === null)) {
      state.input.pointerActive = true;
      state.input.pointerScreenX = e.clientX;
      state.input.pointerScreenY = e.clientY;
    }
    return;
  }
  if (e.pointerType === 'mouse' || e.pointerId === p1PointerId) {
    state.input.pointerActive = true;
    state.input.pointerScreenX = e.clientX;
    state.input.pointerScreenY = e.clientY;
  }
});

window.addEventListener('pointerup', (e) => {
  if (e.pointerId === p1PointerId) {
    p1PointerId = null;
    if (e.pointerType !== 'mouse') {
      state.input.pointerActive = false;
    }
  }
  if (e.pointerId === p2PointerId) {
    p2PointerId = null;
    state.input2.pointerActive = false;
  }
});

window.addEventListener('pointercancel', (e) => {
  if (!e || e.pointerId === p1PointerId) {
    p1PointerId = null;
    state.input.pointerActive = false;
  }
  if (!e || e.pointerId === p2PointerId) {
    p2PointerId = null;
    state.input2.pointerActive = false;
  }
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (state.phase === 'playing' && !atlasOpen) state.input.dashRequested = true;
});

// Keyboard Controls:
// 1-Player: WASD or Arrows + Space/Shift for Dash
// 2-Player Co-op: WASD (+ Space/LeftShift) steers P1, Arrow Keys (+ Enter/RightShift) steers P2!
const keysDown = new Set();

function recomputeKeyVector() {
  if (state.isCoop && state.player2) {
    let kx1 = 0, ky1 = 0;
    if (keysDown.has('KeyA')) kx1 -= 1;
    if (keysDown.has('KeyD')) kx1 += 1;
    if (keysDown.has('KeyW')) ky1 -= 1;
    if (keysDown.has('KeyS')) ky1 += 1;
    state.input.keyX = kx1;
    state.input.keyY = ky1;
    if (kx1 !== 0 || ky1 !== 0) state.input.pointerActive = false;

    let kx2 = 0, ky2 = 0;
    if (keysDown.has('ArrowLeft')) kx2 -= 1;
    if (keysDown.has('ArrowRight')) kx2 += 1;
    if (keysDown.has('ArrowUp')) ky2 -= 1;
    if (keysDown.has('ArrowDown')) ky2 += 1;
    state.input2.keyX = kx2;
    state.input2.keyY = ky2;
    if (kx2 !== 0 || ky2 !== 0) state.input2.pointerActive = false;
    return;
  }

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
  if (e.code === 'Escape' && atlasOpen) {
    closeAtlas();
    return;
  }
  if (state.phase === 'title' && !atlasOpen && (e.code === 'Space' || e.code === 'Enter')) {
    beginPlay();
    return;
  }
  if (state.isCoop && state.player2) {
    if (e.code === 'Space' || e.code === 'ShiftLeft') {
      if (state.phase === 'playing' && !atlasOpen) state.input.dashRequested = true;
      return;
    }
    if (e.code === 'Enter' || e.code === 'ShiftRight') {
      if (state.phase === 'playing' && !atlasOpen) state.input2.dashRequested = true;
      return;
    }
  } else if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    if (state.phase === 'playing' && !atlasOpen) state.input.dashRequested = true;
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
  dashBtnP2.classList.toggle('hidden', !(isPlaying && state.isCoop));
  if (!isPlaying) {
    eventBanner.classList.add('hidden');
    evoToast.classList.add('hidden');
  }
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
    gameoverStageIcon.innerHTML = `<span class="end-icon-svg">${makeStickerImg(state.stageIndex)}</span><span class="end-icon-svg">${getUiIconSvg('star')}</span>`;
  }
}

function syncHud() {
  const stage = STAGES[state.stageIndex] || STAGES[0];
  const progressFrac = getStageProgress(state.player.size, stage);

  if (lastHudStageIdx !== state.stageIndex) {
    lastHudStageIdx = state.stageIndex;
    hudStageCur.innerHTML = makeStickerImg(state.stageIndex);
    hudStageNum.textContent = `${state.stageIndex + 1}/${STAGES.length}`;
    hudStageNext.innerHTML = state.stageIndex + 1 < STAGES.length ? makeStickerImg(state.stageIndex + 1) : crownSvg;

    // Render ONLY the 5-6 progress dots for the CURRENT Realm (clean & never cramped!)
    const realmList = REALM_STAGES[stage.realmIndex] || [];
    hudRealmDots.innerHTML =
      `<span class="realm-pip-label">${stage.realmIndex + 1}/${REALMS.length}</span>` +
      realmList.map((rs) => {
        const cls = rs.index < state.stageIndex ? 'done' : rs.index === state.stageIndex ? 'current' : '';
        return `<span class="stage-dot ${cls}"></span>`;
      }).join('');
  }

  const evoPct = Math.max(5, Math.round(progressFrac * 100));
  if (evoPct !== lastEvoPct) {
    lastEvoPct = evoPct;
    hudEvoFill.style.width = `${evoPct}%`;
  }
  if (state.score !== lastHudScore) {
    lastHudScore = state.score;
    hudScore.textContent = String(state.score);
  }

  const inFever = (state.feverTimer || 0) > 0;
  const comboKey = (state.combo >= 3 || inFever)
    ? `${(1 + Math.min(5, Math.floor(state.combo / 3))) * (inFever ? 2 : 1)}:${inFever ? 1 : 0}`
    : 'off';
  if (comboKey !== lastComboKey) {
    lastComboKey = comboKey;
    if (comboKey !== 'off') {
      const mult = (1 + Math.min(5, Math.floor(state.combo / 3))) * (inFever ? 2 : 1);
      hudCombo.classList.remove('hidden');
      hudCombo.classList.toggle('fever', inFever);
      hudComboVal.textContent = `×${mult}`;
    } else {
      hudCombo.classList.add('hidden');
      hudCombo.classList.remove('fever');
    }
  }

  if (lastHudHearts !== state.player.hearts) {
    lastHudHearts = state.player.hearts;
    heartEls.forEach((el, idx) => {
      const alive = idx < state.player.hearts;
      el.innerHTML = alive ? heartFullSvg : heartEmptySvg;
      el.classList.toggle('lost', !alive);
    });
  }

  const recharging = state.player.dashEnergy < 0.35 || state.player.dashCooldown > 0;
  if (recharging !== lastDashRecharging) {
    lastDashRecharging = recharging;
    dashBtn.classList.toggle('recharging', recharging);
  }
  if (state.player2) {
    const recharging2 = state.player2.dashEnergy < 0.35 || state.player2.dashCooldown > 0;
    if (recharging2 !== lastDashP2Recharging) {
      lastDashP2Recharging = recharging2;
      dashBtnP2.classList.toggle('recharging', recharging2);
    }
  }

  // Strict Single-Banner Rule: NEVER stack #evo-toast and #event-banner at the same time!
  if (state.evolutionBannerTimer > 0) {
    eventBanner.classList.add('hidden');
    evoToast.classList.remove('hidden');
    if (lastEvoToastStage !== state.evolutionBannerStage) {
      lastEvoToastStage = state.evolutionBannerStage;
      const prevIdx = Math.max(0, state.evolutionBannerFrom ?? (state.evolutionBannerStage - 1));
      evoToastFrom.innerHTML = makeStickerImg(prevIdx);
      evoToastTo.innerHTML = makeStickerImg(state.evolutionBannerStage);
      evoToastNum.textContent = `${state.evolutionBannerStage + 1}/${STAGES.length}`;
    }
  } else {
    evoToast.classList.add('hidden');
    lastEvoToastStage = -1;
    if (state.activeEvent) {
      eventBanner.classList.remove('hidden');
      const eventKey = state.activeEvent.type === 'boss_encounter' && state.boss?.spriteKey
        ? `boss:${state.boss.spriteKey}`
        : state.activeEvent.type;
      if (lastEventType !== eventKey) {
        lastEventType = eventKey;
        if (state.activeEvent.type === 'boss_encounter' && state.boss?.spriteKey) {
          eventIconEl.innerHTML = `<img class="stage-sticker-img" src="assets/sprites/${state.boss.spriteKey}.webp" alt="" draggable="false">`;
        } else {
          eventIconEl.innerHTML = eventSvgCache[state.activeEvent.type] || getUiIconSvg('star');
        }
      }
      const pct = Math.round(Math.max(0, Math.min(100, (state.activeEvent.timer / state.activeEvent.duration) * 100)));
      if (pct !== lastEventPct) {
        lastEventPct = pct;
        eventBarFill.style.width = `${pct}%`;
      }
      const col = state.activeEvent.collected || 0;
      const showCount = col > 0 || state.activeEvent.type === 'bubble_frenzy' || state.activeEvent.type === 'pinata_dash' || state.activeEvent.type === 'comet_rush';
      if (showCount) {
        if (lastEventCount !== col) {
          lastEventCount = col;
          eventCountEl.classList.remove('hidden');
          eventCountVal.textContent = String(col);
        }
      } else if (lastEventCount !== -2) {
        lastEventCount = -2;
        eventCountEl.classList.add('hidden');
      }
    } else {
      eventBanner.classList.add('hidden');
      eventCountEl.classList.add('hidden');
      lastEventType = null;
      lastEventPct = -1;
      lastEventCount = -1;
    }
  }
}

// Deterministic inspection API for automated E2E verification & proof captures
window.__CHOMP__ = {
  state,
  REALMS,
  STAGES,
  progress,
  areImagesLoaded: () => renderer.areImagesLoaded(),
  areSpritesLoaded: () => renderer.areSpritesLoaded(),
  refreshStickers: () => {
    clearStickerCache();
    mountTitleStickers();
    lastHudStageIdx = -1;
    if (atlasOpen) renderAtlas();
    if (state.phase === 'playing') syncHud();
  },
  selectAtlasRealm: (realmIdx) => {
    atlasRealmIdx = Math.max(0, Math.min(REALMS.length - 1, realmIdx));
    if (atlasOpen) renderAtlas();
  },
  setMode: (mode) => setSelectedMode(mode),
  start: (mode) => beginPlay(mode),
  openAtlas,
  closeAtlas,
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
  triggerFever: (duration = 6.5) => {
    triggerFever(state, duration);
    syncHud();
  },
  triggerDiscoParty: (duration = 8.0) => {
    triggerDiscoParty(state, duration);
    syncHud();
  },
  triggerMysteryBox: () => {
    triggerMysteryBoxSurprise(state);
    syncHud();
  },
  triggerVictory: () => {
    triggerVictoryFinale(state);
    syncOverlays();
    renderer.render(state);
  },
  triggerEvolutionCinema: (fromStage, toStage) => {
    const prevSt = STAGES[Math.max(0, Math.min(STAGES.length - 1, fromStage))];
    const nextSt = STAGES[Math.max(0, Math.min(STAGES.length - 1, toStage))];
    const isRealmChange = prevSt.realmIndex !== nextSt.realmIndex;
    state.evolutionBannerTimer = 2.0;
    state.evolutionBannerFrom = prevSt.index;
    state.evolutionBannerStage = nextSt.index;
    state.evoCinema = {
      timer: isRealmChange ? 1.05 : 0.85,
      maxTimer: isRealmChange ? 1.2 : 1.0,
      fromStage: prevSt.index,
      toStage: nextSt.index,
      fromRealm: prevSt.realmIndex,
      toRealm: nextSt.realmIndex,
      isRealmChange,
      accent: nextSt.accent,
      accentAlt: nextSt.accentAlt,
    };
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

const params = new URLSearchParams(window.location.search);
if (params.has('mode')) {
  setSelectedMode(params.get('mode'));
}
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
let upgradedStickers = false;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  // Automatically upgrade title/HUD/Atlas stickers to decoded Pixar illustrated WebPs once loaded!
  if (!upgradedStickers) {
    const spr = renderer.areSpritesLoaded();
    if (spr.total > 0 && spr.loaded === spr.total) {
      upgradedStickers = true;
      clearStickerCache();
      mountTitleStickers();
      lastHudStageIdx = -1;
      if (atlasOpen) renderAtlas();
      if (state.phase === 'playing') syncHud();
    }
  }

  if (!atlasOpen) {
    stepSimulation(state, dt);
    audio.handleEvents(state.tickEvents);
    audio.updateMusic(state, dt);

    if (state.tickEvents.some((e) => e.type === 'evolve')) {
      recordRunProgress(progress, { stageIndex: state.stageIndex, score: state.score });
      renderCosmeticPickers();
    }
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
