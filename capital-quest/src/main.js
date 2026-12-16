/**
 * Capital Quest — Main UI Controller.
 *
 * Wires the DOM-free simulation (sim.js), offline Canvas map (map.js),
 * and synthesized Web Audio (audio.js).
 */

import { COUNTRIES } from './data.js';
import { createCapitalQuestSim, getSummaryMessage, ROUND_LENGTH } from './sim.js';
import { drawCapitalMap } from './map.js';
import { createQuestAudio } from './audio.js';

const WORLD_GEOJSON_URL = '../flag_guessing/random-country/world.geojson';

function readSeedFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('seed');
    if (raw === null) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

const sim = createCapitalQuestSim({
  seed: readSeedFromUrl(),
  storage: typeof window !== 'undefined' ? window.localStorage : null,
});
const audio = createQuestAudio();
audio.setMuted(sim.state.muted);

let worldGeoJson = null;
let lastMapCountry = null;

// DOM references
const appEl = document.getElementById('app');
const totalStarsEl = document.getElementById('total-stars');
const muteBtn = document.getElementById('btn-mute');
const muteIconEl = document.getElementById('mute-icon');
const modeButtons = [...document.querySelectorAll('.mode-pill')];

const quizView = document.getElementById('quiz-view');
const summaryView = document.getElementById('summary-view');

const progressLabelEl = document.getElementById('progress-label');
const progressDotsEl = document.getElementById('progress-dots');
const roundStarsBadgeEl = document.getElementById('round-stars-badge');

const promptVisualEl = document.getElementById('prompt-visual');
const promptTagEl = document.getElementById('prompt-tag');
const promptHeadingEl = document.getElementById('prompt-heading');

const feedbackBannerEl = document.getElementById('feedback-banner');
const feedbackBadgeEl = document.getElementById('feedback-badge');
const feedbackTitleEl = document.getElementById('feedback-title');
const feedbackNoteEl = document.getElementById('feedback-note');

const nextActionWrap = document.getElementById('next-action-wrap');
const nextBtn = document.getElementById('btn-next');
const nextBtnLabel = document.getElementById('btn-next-label');

const choicesGridEl = document.getElementById('choices-grid');

const mapCardEl = document.getElementById('map-card');
const mapCanvas = document.getElementById('world-map-canvas');
const mapFlagEl = document.getElementById('map-flag');
const mapCaptionTextEl = document.getElementById('map-caption-text');
const mapZoomPillEl = document.getElementById('map-zoom-pill');

const summaryScoreEl = document.getElementById('summary-score-heading');
const summaryMsgEl = document.getElementById('summary-message');
const statBestEl = document.getElementById('stat-best');
const statTotalEl = document.getElementById('stat-total');
const statMasteredEl = document.getElementById('stat-mastered');
const summaryReviewBox = document.getElementById('summary-review-box');
const summaryReviewList = document.getElementById('summary-review-list');
const playAgainBtn = document.getElementById('btn-play-again');
const switchModeBtn = document.getElementById('btn-switch-mode');
const confettiLayer = document.getElementById('confetti-layer');

// Track dot outcomes for current round
let dotOutcomes = new Array(ROUND_LENGTH).fill(null);
let confettiTimer = null;

function clearConfetti() {
  if (confettiTimer !== null) {
    window.clearTimeout(confettiTimer);
    confettiTimer = null;
  }
  if (confettiLayer) confettiLayer.innerHTML = '';
}

function spawnConfetti(count = 24) {
  if (!confettiLayer) return;
  clearConfetti();
  const colors = ['#facc15', '#38bdf8', '#4ade80', '#fb7185', '#a78bfa', '#fb923c'];
  for (let i = 0; i < count; i += 1) {
    const piece = document.createElement('span');
    piece.className = 'confetti-piece';
    piece.style.left = `${8 + Math.random() * 84}%`;
    piece.style.backgroundColor = colors[i % colors.length];
    piece.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 140)}px`);
    piece.style.animationDelay = `${(Math.random() * 0.22).toFixed(2)}s`;
    confettiLayer.appendChild(piece);
  }
  confettiTimer = window.setTimeout(() => {
    confettiLayer.innerHTML = '';
    confettiTimer = null;
  }, 1500);
}

function renderMapForCountry(country) {
  lastMapCountry = country;
  if (!mapCanvas || !country) return;
  const ctx = mapCanvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const rect = mapCanvas.getBoundingClientRect();
  const cssW = Math.max(320, Math.round(rect.width || 640));
  const cssH = Math.max(160, Math.round(rect.height || 320));
  mapCanvas.width = Math.round(cssW * dpr);
  mapCanvas.height = Math.round(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const view = drawCapitalMap(ctx, cssW, cssH, worldGeoJson, country);
  if (mapZoomPillEl) {
    mapZoomPillEl.classList.toggle('is-hidden', !view.zoomed);
  }
}

function renderTopBar() {
  appEl.dataset.mode = sim.state.mode;
  appEl.dataset.phase = sim.state.phase;
  totalStarsEl.textContent = String(sim.state.totalStars);

  muteBtn.setAttribute('aria-pressed', String(sim.state.muted));
  muteIconEl.textContent = sim.state.muted ? '🔇' : '🔊';

  for (const btn of modeButtons) {
    const active = btn.dataset.mode === sim.state.mode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
}

function renderProgress() {
  const currentNum = Math.min(sim.state.roundIndex + 1, sim.state.questions.length);
  progressLabelEl.textContent = `Question ${currentNum} of ${sim.state.questions.length}`;
  roundStarsBadgeEl.textContent = `⭐ ${sim.state.roundStars}`;

  progressDotsEl.innerHTML = '';
  for (let i = 0; i < sim.state.questions.length; i += 1) {
    const dot = document.createElement('span');
    dot.className = 'progress-dot';
    if (dotOutcomes[i] === 'correct') {
      dot.classList.add('is-correct');
    } else if (dotOutcomes[i] === 'wrong') {
      dot.classList.add('is-wrong');
    } else if (i === sim.state.roundIndex && sim.state.phase !== 'summary') {
      dot.classList.add('is-current');
    }
    progressDotsEl.appendChild(dot);
  }
}

function renderPrompt(question) {
  promptVisualEl.innerHTML = '';
  if (question.kind === 'forward') {
    const img = document.createElement('img');
    img.className = 'prompt-flag';
    img.src = question.country.flag;
    img.alt = `Flag of ${question.country.name}`;
    promptVisualEl.appendChild(img);
    promptTagEl.textContent = question.country.region;
  } else {
    const emblem = document.createElement('div');
    emblem.className = 'capital-emblem';
    emblem.setAttribute('aria-hidden', 'true');
    emblem.textContent = '🏛️';
    promptVisualEl.appendChild(emblem);
    promptTagEl.textContent = 'Reverse Round';
  }
  promptHeadingEl.textContent = question.prompt;
}

function renderChoices(question) {
  const isFeedback = sim.state.phase === 'feedback';
  const result = sim.state.lastResult;
  choicesGridEl.innerHTML = '';

  for (const choice of question.choices) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'choice-btn';
    btn.dataset.choiceId = choice.id;
    btn.dataset.isCorrect = String(choice.isCorrect);

    if (choice.flag) {
      const img = document.createElement('img');
      img.className = 'choice-flag';
      img.src = choice.flag;
      img.alt = '';
      btn.appendChild(img);
    }

    const labelSpan = document.createElement('span');
    labelSpan.className = 'choice-label';
    labelSpan.textContent = choice.label;
    btn.appendChild(labelSpan);

    if (isFeedback && result) {
      btn.disabled = true;
      if (choice.isCorrect) {
        btn.classList.add('is-correct');
        const icon = document.createElement('span');
        icon.className = 'choice-status-icon';
        icon.setAttribute('aria-hidden', 'true');
        icon.textContent = '✓';
        btn.appendChild(icon);
      } else if (choice.id === result.selectedChoiceId) {
        btn.classList.add('is-wrong-picked');
      } else {
        btn.classList.add('is-dimmed');
      }
    } else {
      btn.addEventListener('click', () => handleChoiceClick(choice.id));
    }

    choicesGridEl.appendChild(btn);
  }
}

function renderFeedback() {
  const isFeedback = sim.state.phase === 'feedback' && Boolean(sim.state.lastResult);
  feedbackBannerEl.classList.toggle('is-hidden', !isFeedback);
  nextActionWrap.classList.toggle('is-hidden', !isFeedback);
  mapCardEl.classList.toggle('is-hidden', !isFeedback);

  if (!isFeedback) return;

  const res = sim.state.lastResult;
  const { country } = res;

  feedbackBannerEl.classList.toggle('is-correct', res.isCorrect);
  feedbackBannerEl.classList.toggle('is-wrong', !res.isCorrect);

  if (res.isCorrect) {
    feedbackBadgeEl.textContent = '⭐ +1 Star!';
    feedbackTitleEl.textContent =
      res.kind === 'forward'
        ? `Yes! ${country.capital} is the capital of ${country.name}.`
        : `Yes! ${country.capital} is in ${country.name}.`;
  } else {
    feedbackBadgeEl.textContent = '🧭 Good try!';
    feedbackTitleEl.textContent =
      res.kind === 'forward'
        ? `The capital of ${country.name} is ${country.capital}.`
        : `${country.capital} is the capital of ${country.name}.`;
  }

  let note = '';
  if (country.trickyNote) {
    note = country.trickyNote;
  } else if (!res.isCorrect && res.isTrapPicked) {
    note = `${res.selectedLabel} is a famous city in ${country.name}, but ${country.capital} is the capital!`;
  }

  feedbackNoteEl.textContent = note;
  feedbackNoteEl.classList.toggle('is-hidden', !note);

  const isLast = sim.state.roundIndex + 1 >= sim.state.questions.length;
  nextBtnLabel.textContent = isLast ? 'See My Stars' : 'Next Question';

  mapFlagEl.src = country.flag;
  mapFlagEl.alt = `Flag of ${country.name}`;
  mapCaptionTextEl.textContent = `${country.capital}, ${country.name} · ${country.region}`;

  // Wait one frame so canvas container has settled layout dimensions
  requestAnimationFrame(() => renderMapForCountry(country));
}

function renderSummary() {
  const total = sim.state.questions.length;
  summaryScoreEl.textContent = `${sim.state.roundStars} / ${total} ⭐`;
  summaryMsgEl.textContent = getSummaryMessage(sim.state.roundStars, total);
  statBestEl.textContent = `${sim.state.bestRoundScore} / ${total}`;
  statTotalEl.textContent = `⭐ ${sim.state.totalStars}`;
  statMasteredEl.textContent = `${sim.state.masteredIso2.size} / ${COUNTRIES.length}`;

  if (sim.state.missed.length > 0) {
    summaryReviewBox.classList.remove('is-hidden');
    summaryReviewList.innerHTML = '';
    for (const item of sim.state.missed.slice(0, 6)) {
      const li = document.createElement('li');
      li.className = 'review-item';

      const img = document.createElement('img');
      img.className = 'review-flag';
      img.src = item.country.flag;
      img.alt = '';
      li.appendChild(img);

      const text = document.createElement('span');
      text.textContent = `${item.country.name} → ${item.country.capital}`;
      li.appendChild(text);

      summaryReviewList.appendChild(li);
    }
  } else {
    summaryReviewBox.classList.add('is-hidden');
  }

  if (sim.state.mode === 'forward') {
    switchModeBtn.textContent = '🔄 Try Reverse Mode';
    switchModeBtn.dataset.targetMode = 'reverse';
  } else if (sim.state.mode === 'reverse') {
    switchModeBtn.textContent = '🎲 Try Mix Mode';
    switchModeBtn.dataset.targetMode = 'mixed';
  } else {
    switchModeBtn.textContent = '🏛️ Play Capitals Mode';
    switchModeBtn.dataset.targetMode = 'forward';
  }
}

function render() {
  renderTopBar();
  const isSummary = sim.state.phase === 'summary';
  quizView.classList.toggle('is-hidden', isSummary);
  summaryView.classList.toggle('is-hidden', !isSummary);

  if (isSummary) {
    renderSummary();
    return;
  }

  const question = sim.getCurrentQuestion();
  renderProgress();
  renderPrompt(question);
  renderChoices(question);
  renderFeedback();
}

function handleChoiceClick(choiceId) {
  const res = sim.submitAnswer(choiceId);
  if (res.outcome === 'ignored') return;

  dotOutcomes[sim.state.roundIndex] = res.outcome;
  if (res.isCorrect) {
    audio.playCorrect();
    spawnConfetti(26);
  } else {
    audio.playGentleTry();
  }
  render();
}

function handleNextClick() {
  audio.playTap();
  clearConfetti();
  const res = sim.nextQuestion();
  if (res.phase === 'summary') {
    audio.playFanfare();
    spawnConfetti(36);
  }
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function startFreshRound(mode = sim.state.mode) {
  audio.playTap();
  clearConfetti();
  dotOutcomes = new Array(ROUND_LENGTH).fill(null);
  sim.startNewRound(mode);
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

// Event bindings
nextBtn.addEventListener('click', handleNextClick);
playAgainBtn.addEventListener('click', () => startFreshRound(sim.state.mode));
switchModeBtn.addEventListener('click', () => {
  const target = switchModeBtn.dataset.targetMode || 'reverse';
  startFreshRound(target);
});

for (const btn of modeButtons) {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.mode;
    if (!mode) return;
    startFreshRound(mode);
  });
}

muteBtn.addEventListener('click', () => {
  const nextMuted = sim.toggleMuted();
  audio.setMuted(nextMuted);
  renderTopBar();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && sim.state.phase === 'feedback') {
    e.preventDefault();
    handleNextClick();
  }
});

window.addEventListener('resize', () => {
  if (sim.state.phase === 'feedback' && lastMapCountry) {
    renderMapForCountry(lastMapCountry);
  }
});

// Load offline GeoJSON map once
fetch(WORLD_GEOJSON_URL)
  .then((resp) => {
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return resp.json();
  })
  .then((json) => {
    worldGeoJson = json;
    if (sim.state.phase === 'feedback' && lastMapCountry) {
      renderMapForCountry(lastMapCountry);
    }
  })
  .catch(() => {
    // Graceful fallback: map canvas still draws ocean, graticule, capital pin, and label
  });

// Test / inspection handle
window.__capitalQuest = {
  getState: () => sim.getSnapshot(),
  isMapLoaded: () => Boolean(worldGeoJson),
};

render();
