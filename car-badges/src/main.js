/**
 * Badge Beep! — Main browser UI controller.
 * Connects DOM events to the pure sim (sim.js) and audio engine (audio.js).
 */

import { BADGES, BADGE_BY_ID, renderBadgeSvg, renderCarSvg } from './badges.js';
import { createBadgeBeepSim } from './sim.js';
import { createBadgeAudio } from './audio.js';

const params = new URLSearchParams(window.location.search);
const seedParam = params.get('seed');
const seed = seedParam != null && seedParam !== '' && Number.isFinite(Number(seedParam))
  ? Number(seedParam)
  : undefined;

const storage = (() => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
})();

const sim = createBadgeBeepSim({ seed, storage });
const audio = createBadgeAudio();
audio.setMuted(sim.state.muted);

// DOM references
const appEl = document.getElementById('app');
const starCountEl = document.getElementById('star-count');
const starPillEl = starCountEl?.closest('.star-pill');
const btnMute = document.getElementById('btn-mute');
const modeButtons = Array.from(document.querySelectorAll('.mode-btn'));

const panels = {
  soundboard: document.getElementById('panel-soundboard'),
  spot: document.getElementById('panel-spot'),
  pairs: document.getElementById('panel-pairs'),
};

// Soundboard DOM
const garageStageEl = document.getElementById('garage-stage');
const stageActiveBadgeBtn = document.getElementById('stage-active-badge');
const soundboardCarEl = document.getElementById('soundboard-car');
const soundboardConfettiEl = document.getElementById('soundboard-confetti');
const soundboardGridEl = document.getElementById('soundboard-grid');

// Hear & Spot DOM
const spotStageEl = document.getElementById('spot-stage');
const btnSpotSpeak = document.getElementById('btn-spot-speak');
const btnSpotClue = document.getElementById('btn-spot-clue');
const spotClueCarEl = document.getElementById('spot-clue-car');
const spotClueSwatchesEl = document.getElementById('spot-clue-swatches');
const spotCluePeekEl = document.getElementById('spot-clue-peek');
const spotCarEl = document.getElementById('spot-car');
const spotConfettiEl = document.getElementById('spot-confetti');
const spotChoicesEl = document.getElementById('spot-choices');

// Badge Flip DOM
const pairsStageEl = document.getElementById('pairs-stage');
const pairsProgressEl = document.getElementById('pairs-progress');
const pairsCarEl = document.getElementById('pairs-car');
const pairsConfettiEl = document.getElementById('pairs-confetti');
const pairsGridEl = document.getElementById('pairs-grid');
const btnPairs2x2 = document.getElementById('btn-pairs-2x2');
const btnPairs2x3 = document.getElementById('btn-pairs-2x3');

let spotAdvanceTimer = null;
let pairsMismatchTimer = null;
let pairsNextBoardTimer = null;
let stageFlashTimer = null;

function clearTimers() {
  if (spotAdvanceTimer) {
    clearTimeout(spotAdvanceTimer);
    spotAdvanceTimer = null;
  }
  if (pairsMismatchTimer) {
    clearTimeout(pairsMismatchTimer);
    pairsMismatchTimer = null;
  }
  if (pairsNextBoardTimer) {
    clearTimeout(pairsNextBoardTimer);
    pairsNextBoardTimer = null;
  }
}

function applyBrandColors(stageEl, badge) {
  if (!stageEl || !badge) return;
  const [p, s, a] = badge.palette;
  stageEl.style.setProperty('--brand-primary', p);
  stageEl.style.setProperty('--brand-secondary', s);
  stageEl.style.setProperty('--brand-accent', a);
  stageEl.classList.remove('is-flashing');
  void stageEl.offsetWidth;
  stageEl.classList.add('is-flashing');
  clearTimeout(stageFlashTimer);
  stageFlashTimer = setTimeout(() => {
    stageEl.classList.remove('is-flashing');
  }, 650);
}

function triggerCarDrive(carEl, badge) {
  if (!carEl || !badge) return;
  carEl.innerHTML = renderCarSvg(badge.carStyle, badge.palette);
  carEl.classList.remove('is-driving');
  void carEl.offsetWidth;
  carEl.classList.add('is-driving');
}

function spawnConfetti(containerEl, palette) {
  if (!containerEl) return;
  containerEl.innerHTML = '';
  const colors = [...(palette || ['#fde047', '#38bdf8', '#4ade80']), '#fde047', '#ffffff'];
  for (let i = 0; i < 18; i++) {
    const dot = document.createElement('span');
    dot.className = 'confetti-dot';
    const angle = (Math.PI * 2 * i) / 18 + (i % 3) * 0.14;
    const dist = 56 + (i % 4) * 32;
    dot.style.backgroundColor = colors[i % colors.length];
    dot.style.setProperty('--dx', `${Math.round(Math.cos(angle) * dist)}px`);
    dot.style.setProperty('--dy', `${Math.round(Math.sin(angle) * dist * 0.72 - 22)}px`);
    dot.style.setProperty('--rot', `${(i * 67) % 360}deg`);
    containerEl.appendChild(dot);
  }
}

function syncStars(pop = false) {
  if (starCountEl) {
    starCountEl.textContent = String(sim.state.stars);
  }
  if (pop && starPillEl) {
    starPillEl.classList.remove('is-popping');
    void starPillEl.offsetWidth;
    starPillEl.classList.add('is-popping');
  }
}

function syncMuteUI() {
  if (!btnMute) return;
  btnMute.classList.toggle('is-muted', sim.state.muted);
  btnMute.setAttribute('aria-pressed', String(sim.state.muted));
  btnMute.setAttribute('aria-label', sim.state.muted ? 'Sound Off — Tap to Unmute' : 'Sound On — Tap to Mute');
}

function syncModeUI() {
  const mode = sim.state.mode;
  if (appEl) appEl.dataset.mode = mode;
  for (const btn of modeButtons) {
    const active = btn.dataset.mode === mode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  for (const [key, panel] of Object.entries(panels)) {
    if (panel) panel.classList.toggle('is-hidden', key !== mode);
  }
}

/* =========================================================
   MODE 1: SOUNDBOARD
   ========================================================= */
function buildSoundboardGrid() {
  if (!soundboardGridEl) return;
  soundboardGridEl.innerHTML = '';
  for (const badge of BADGES) {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'badge-tile';
    tile.dataset.badgeId = badge.id;
    tile.style.setProperty('--tile-accent', badge.palette[0]);
    tile.setAttribute('aria-label', badge.spokenName);
    tile.innerHTML = `${renderBadgeSvg(badge)}<span class="tile-spark" aria-hidden="true"></span>`;
    tile.addEventListener('click', () => handleSoundboardTap(badge.id, tile));
    soundboardGridEl.appendChild(tile);
  }
}

function syncSoundboardUI() {
  const activeBadge = BADGE_BY_ID[sim.state.soundboard.activeBadgeId] || BADGES[0];
  if (stageActiveBadgeBtn) {
    stageActiveBadgeBtn.innerHTML = renderBadgeSvg(activeBadge);
    stageActiveBadgeBtn.dataset.badgeId = activeBadge.id;
    stageActiveBadgeBtn.setAttribute('aria-label', `${activeBadge.spokenName} — tap to hear again`);
  }
  if (soundboardCarEl && !soundboardCarEl.innerHTML) {
    soundboardCarEl.innerHTML = renderCarSvg(activeBadge.carStyle, activeBadge.palette);
  }
  if (soundboardGridEl) {
    for (const tile of soundboardGridEl.querySelectorAll('.badge-tile')) {
      const id = tile.dataset.badgeId;
      tile.classList.toggle('is-selected', id === activeBadge.id);
      tile.classList.toggle('is-discovered', sim.state.discoveredIds.has(id));
    }
  }
}

function handleSoundboardTap(badgeId, tileEl = null) {
  const res = sim.tapSoundboardBadge(badgeId);
  if (!res) return;
  const badge = BADGE_BY_ID[res.badgeId];
  syncSoundboardUI();
  applyBrandColors(garageStageEl, badge);
  triggerCarDrive(soundboardCarEl, badge);
  if (res.isNewDiscovery) {
    spawnConfetti(soundboardConfettiEl, badge.palette);
  }

  if (stageActiveBadgeBtn) {
    stageActiveBadgeBtn.classList.remove('is-bouncing');
    void stageActiveBadgeBtn.offsetWidth;
    stageActiveBadgeBtn.classList.add('is-bouncing');
  }
  if (tileEl) {
    tileEl.classList.remove('is-popping');
    void tileEl.offsetWidth;
    tileEl.classList.add('is-popping');
  }

  audio.playBrandSound(badge.hornProfile);
  audio.speakBrand(badge.spokenName);
}

/* =========================================================
   MODE 2: HEAR & SPOT
   ========================================================= */
function isVisualClueFallbackNeeded() {
  return sim.state.muted || !audio.isSpeechReady();
}

function announceSpotTarget(playBounce = true) {
  const target = BADGE_BY_ID[sim.state.spot.targetId];
  if (!target) return;
  if (playBounce && btnSpotSpeak) {
    btnSpotSpeak.classList.remove('is-speaking');
    void btnSpotSpeak.offsetWidth;
    btnSpotSpeak.classList.add('is-speaking');
  }
  audio.playBrandSound(target.hornProfile);
  audio.speakBrand(target.spokenName);
}

function renderSpotRound() {
  const spot = sim.state.spot;
  const target = BADGE_BY_ID[spot.targetId];
  if (!target || !spotChoicesEl) return;

  if (spotStageEl) {
    spotStageEl.dataset.targetId = target.id;
    spotStageEl.dataset.hintLevel = String(spot.hintLevel);
  }

  // Always show the target car silhouette + brand color dots in the Clue Bay.
  // When speech is muted/unavailable OR hintLevel >= 1, also reveal a mini badge peek.
  if (spotClueCarEl) {
    spotClueCarEl.innerHTML = renderCarSvg(target.carStyle, target.palette);
  }
  if (spotClueSwatchesEl) {
    spotClueSwatchesEl.innerHTML = target.palette
      .map((color) => `<span class="swatch-dot" style="background:${color}"></span>`)
      .join('');
  }
  const showPeek = spot.hintLevel >= 1 || isVisualClueFallbackNeeded();
  if (spotCluePeekEl) {
    spotCluePeekEl.classList.toggle('is-hidden', !showPeek);
    spotCluePeekEl.innerHTML = showPeek ? renderBadgeSvg(target) : '';
  }

  if (spotCarEl && !spot.solved) {
    spotCarEl.classList.remove('is-driving');
    spotCarEl.innerHTML = renderCarSvg(target.carStyle, target.palette);
  }

  spotChoicesEl.dataset.count = String(spot.choices.length);
  spotChoicesEl.innerHTML = '';

  for (const badgeId of spot.choices) {
    const badge = BADGE_BY_ID[badgeId];
    if (!badge) continue;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'spot-card';
    card.dataset.badgeId = badge.id;
    card.setAttribute('aria-label', badge.spokenName);
    if (spot.nudgedIds.includes(badge.id)) {
      card.classList.add('is-nudged');
    }
    if (spot.hintLevel >= 2 && badge.id === spot.targetId && !spot.solved) {
      card.classList.add('is-hinted');
    }
    if (spot.solved && badge.id === spot.targetId) {
      card.classList.add('is-correct');
    }
    card.innerHTML = renderBadgeSvg(badge);
    card.addEventListener('click', () => handleSpotChoice(badge.id));
    spotChoicesEl.appendChild(card);
  }
}

function handleSpotChoice(badgeId) {
  const res = sim.tapSpotChoice(badgeId);
  const tappedBadge = BADGE_BY_ID[badgeId];
  if (!res || res.outcome === 'ignored') return;

  if (res.outcome === 'nudge') {
    audio.playNudge();
    if (tappedBadge) audio.speakBrand(tappedBadge.spokenName);
    renderSpotRound();
    return;
  }

  if (res.outcome === 'correct' && tappedBadge) {
    syncStars(true);
    applyBrandColors(spotStageEl, tappedBadge);
    triggerCarDrive(spotCarEl, tappedBadge);
    spawnConfetti(spotConfettiEl, tappedBadge.palette);
    audio.playCelebrate(false);
    audio.speakBrand(tappedBadge.spokenName);
    renderSpotRound();

    clearTimeout(spotAdvanceTimer);
    spotAdvanceTimer = setTimeout(() => {
      if (sim.state.mode !== 'spot') return;
      sim.dealSpotRound();
      renderSpotRound();
      announceSpotTarget(true);
    }, 1300);
  }
}

/* =========================================================
   MODE 3: BADGE FLIP MEMORY
   ========================================================= */
function renderPairsProgress() {
  if (!pairsProgressEl) return;
  const total = sim.state.pairs.pairCount;
  const matched = sim.state.pairs.matchedPairs;
  pairsProgressEl.innerHTML = '';
  for (let i = 0; i < total; i++) {
    const slot = document.createElement('span');
    slot.className = `pair-star-slot${i < matched ? ' is-filled' : ''}`;
    slot.innerHTML = `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <polygon points="12,2 15,8.6 22,9.4 16.8,14.2 18.2,21 12,17.5 5.8,21 7.2,14.2 2,9.4 9,8.6"/>
      </svg>
    `;
    pairsProgressEl.appendChild(slot);
  }
  if (btnPairs2x2) {
    const active2 = total === 2;
    btnPairs2x2.classList.toggle('is-active', active2);
    btnPairs2x2.setAttribute('aria-pressed', String(active2));
  }
  if (btnPairs2x3) {
    const active3 = total === 3;
    btnPairs2x3.classList.toggle('is-active', active3);
    btnPairs2x3.setAttribute('aria-pressed', String(active3));
  }
}

function renderPairsBoard() {
  if (!pairsGridEl) return;
  renderPairsProgress();

  const pairCount = sim.state.pairs.pairCount;
  pairsGridEl.dataset.pairCount = String(pairCount);
  pairsGridEl.innerHTML = '';

  const previewBadge =
    BADGE_BY_ID[sim.state.pairs.lastMatchedBadgeId] ||
    BADGE_BY_ID[sim.state.pairs.cards[0]?.badgeId] ||
    BADGES[0];
  if (pairsCarEl && !pairsCarEl.innerHTML) {
    pairsCarEl.innerHTML = renderCarSvg(previewBadge.carStyle, previewBadge.palette);
  }

  for (const card of sim.state.pairs.cards) {
    const badge = BADGE_BY_ID[card.badgeId];
    if (!badge) continue;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'memory-card';
    if (card.flipped) btn.classList.add('is-flipped');
    if (card.matched) btn.classList.add('is-matched');
    btn.dataset.cardUid = card.uid;
    btn.dataset.badgeId = card.badgeId;
    btn.dataset.flipped = String(card.flipped);
    btn.dataset.matched = String(card.matched);
    btn.setAttribute('aria-label', card.flipped || card.matched ? badge.spokenName : 'Flip garage card');
    btn.innerHTML = `
      <span class="memory-card-inner">
        <span class="memory-face memory-front" aria-hidden="true">
          <span class="door-emblem">
            <svg viewBox="0 0 36 36">
              <path d="M5 22l4-8h18l4 8v5h-4a3.5 3.5 0 1 1-7 0h-4a3.5 3.5 0 1 1-7 0H5v-5Z" fill="#1e293b"/>
              <circle cx="12.5" cy="27" r="2.2" fill="#fde047"/>
              <circle cx="23.5" cy="27" r="2.2" fill="#fde047"/>
            </svg>
          </span>
        </span>
        <span class="memory-face memory-back">
          ${renderBadgeSvg(badge)}
        </span>
      </span>
    `;
    btn.addEventListener('click', () => handlePairsFlip(card.uid));
    pairsGridEl.appendChild(btn);
  }
}

function handlePairsFlip(uid) {
  const res = sim.flipPairsCard(uid);
  if (!res || res.outcome === 'ignored') return;

  const badge = BADGE_BY_ID[res.badgeId];
  renderPairsBoard();

  if (res.outcome === 'first') {
    audio.playFlip();
    if (badge) audio.speakBrand(badge.spokenName);
    return;
  }

  if (res.outcome === 'match' || res.outcome === 'board-complete') {
    if (badge) {
      applyBrandColors(pairsStageEl, badge);
      triggerCarDrive(pairsCarEl, badge);
      spawnConfetti(pairsConfettiEl, badge.palette);
      audio.speakBrand(badge.spokenName);
    }
    audio.playCelebrate(res.outcome === 'board-complete');

    if (res.outcome === 'board-complete') {
      syncStars(true);
      clearTimeout(pairsNextBoardTimer);
      pairsNextBoardTimer = setTimeout(() => {
        if (sim.state.mode !== 'pairs') return;
        sim.dealPairsBoard();
        renderPairsBoard();
      }, 1500);
    }
    return;
  }

  if (res.outcome === 'mismatch') {
    audio.playNudge();
    if (badge) audio.speakBrand(badge.spokenName);
    clearTimeout(pairsMismatchTimer);
    pairsMismatchTimer = setTimeout(() => {
      sim.resolvePairsMismatch();
      renderPairsBoard();
    }, 850);
  }
}

/* =========================================================
   EVENT WIRING
   ========================================================= */
for (const btn of modeButtons) {
  btn.addEventListener('click', () => {
    const nextMode = btn.dataset.mode;
    clearTimers();
    if (sim.state.pairs.locked) sim.resolvePairsMismatch();
    sim.setMode(nextMode);
    syncModeUI();
    if (nextMode === 'soundboard') {
      syncSoundboardUI();
    } else if (nextMode === 'spot') {
      renderSpotRound();
      announceSpotTarget(true);
    } else if (nextMode === 'pairs') {
      renderPairsBoard();
    }
  });
}

if (stageActiveBadgeBtn) {
  stageActiveBadgeBtn.addEventListener('click', () => {
    handleSoundboardTap(sim.state.soundboard.activeBadgeId);
  });
}

if (btnSpotSpeak) {
  btnSpotSpeak.addEventListener('click', () => {
    // Re-speaks the target; if muted/no speech, also gently escalates visual hint!
    if (isVisualClueFallbackNeeded()) {
      sim.requestSpotHint();
      renderSpotRound();
    }
    announceSpotTarget(true);
  });
}

if (btnSpotClue) {
  btnSpotClue.addEventListener('click', () => {
    sim.requestSpotHint();
    renderSpotRound();
    announceSpotTarget(true);
  });
}

if (btnPairs2x2) {
  btnPairs2x2.addEventListener('click', () => {
    clearTimers();
    sim.setPairsDifficulty(2);
    renderPairsBoard();
    audio.playFlip();
  });
}

if (btnPairs2x3) {
  btnPairs2x3.addEventListener('click', () => {
    clearTimers();
    sim.setPairsDifficulty(3);
    renderPairsBoard();
    audio.playFlip();
  });
}

if (btnMute) {
  btnMute.addEventListener('click', () => {
    const nextMuted = sim.toggleMuted();
    audio.setMuted(nextMuted);
    syncMuteUI();
    if (sim.state.mode === 'spot') {
      renderSpotRound();
    }
  });
}

// Initial render
buildSoundboardGrid();
syncStars(false);
syncMuteUI();
syncModeUI();
syncSoundboardUI();
applyBrandColors(garageStageEl, BADGE_BY_ID[sim.state.soundboard.activeBadgeId] || BADGES[0]);

// Expose read-only state hook for deterministic browser tests
window.__badgeBeep = Object.freeze({
  getState: () => ({
    mode: sim.state.mode,
    stars: sim.state.stars,
    muted: sim.state.muted,
    discoveredCount: sim.state.discoveredIds.size,
    spot: {
      round: sim.state.spot.round,
      targetId: sim.state.spot.targetId,
      choices: [...sim.state.spot.choices],
      hintLevel: sim.state.spot.hintLevel,
      solved: sim.state.spot.solved,
    },
    pairs: {
      pairCount: sim.state.pairs.pairCount,
      matchedPairs: sim.state.pairs.matchedPairs,
      boardComplete: sim.state.pairs.boardComplete,
      cards: sim.state.pairs.cards.map((c) => ({ ...c })),
    },
  }),
});
