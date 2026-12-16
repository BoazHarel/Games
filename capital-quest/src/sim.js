/**
 * Capital Quest — Pure DOM-free Quiz Simulation & Progression Engine.
 *
 * Features:
 * - 10-question rounds with zero country repeats within a round.
 * - 3 simple quiz modes:
 *   - 'forward': "What is the capital of <Country>?" (4 capital choices)
 *   - 'reverse': "<Capital> is the capital of which country?" (4 flag+country choices)
 *   - 'mixed': Mixes forward and reverse questions in one round.
 * - Gentle difficulty progression: starts with well-known Tier 1 countries and
 *   gradually mixes in Tier 2 and Tier 3 across the round and across completed rounds.
 * - Factually safe tricky-capital distractors (e.g., Australia -> Canberra, trap: Sydney).
 * - Never punishing: wrong answers show the correct capital/country with zero lives lost
 *   and zero game over.
 * - Safe localStorage persistence for total stars, best round score, completed rounds,
 *   mastered countries, mode, and mute preference.
 */

import { COUNTRIES } from './data.js';

export const ROUND_LENGTH = 10;
export const CHOICE_COUNT = 4;
export const STORAGE_KEY = 'capital_quest_v1';
export const VALID_MODES = ['forward', 'reverse', 'mixed'];

export function createRng(seed) {
  if (typeof seed !== 'number' || !Number.isFinite(seed)) {
    return () => Math.random();
  }
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(items, rng) {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Returns the tier plan for a 10-question round based on roundsCompleted.
 * Early rounds start heavily with Tier 1 well-known countries and gently mix in
 * Explorer (Tier 2) and World Master (Tier 3) countries.
 */
export function getRoundTierPlan(roundsCompleted = 0) {
  const r = Math.max(0, Number(roundsCompleted) || 0);
  if (r === 0) {
    return [1, 1, 1, 1, 1, 1, 2, 2, 2, 3];
  }
  if (r === 1) {
    return [1, 1, 1, 1, 2, 2, 2, 2, 3, 3];
  }
  return [1, 1, 2, 2, 2, 2, 3, 3, 3, 3];
}

/**
 * Picks ROUND_LENGTH unique countries matching the tier plan (with fallback
 * to neighboring tiers if needed) and avoids repeating previousFirstIso2 at Q1.
 */
export function pickRoundCountries(countries, roundsCompleted, rng, previousFirstIso2 = null) {
  const tierPlan = getRoundTierPlan(roundsCompleted);
  const byTier = {
    1: shuffle(countries.filter((c) => c.tier === 1), rng),
    2: shuffle(countries.filter((c) => c.tier === 2), rng),
    3: shuffle(countries.filter((c) => c.tier === 3), rng),
  };

  // Avoid starting two consecutive rounds with the exact same country
  if (previousFirstIso2 && byTier[1].length > 1 && byTier[1][0].iso2 === previousFirstIso2) {
    const swapIdx = 1 + Math.floor(rng() * (byTier[1].length - 1));
    const tmp = byTier[1][0];
    byTier[1][0] = byTier[1][swapIdx];
    byTier[1][swapIdx] = tmp;
  }

  const chosen = [];
  const used = new Set();

  for (const desiredTier of tierPlan) {
    const order = desiredTier === 1 ? [1, 2, 3] : desiredTier === 2 ? [2, 1, 3] : [3, 2, 1];
    let picked = null;
    for (const tier of order) {
      const bucket = byTier[tier];
      while (bucket.length > 0) {
        const candidate = bucket.shift();
        if (!used.has(candidate.iso2)) {
          picked = candidate;
          break;
        }
      }
      if (picked) break;
    }
    if (!picked) {
      throw new Error('Not enough countries to build a full round');
    }
    used.add(picked.iso2);
    chosen.push(picked);
  }

  return chosen;
}

/**
 * Builds 4 distinct choices for either a 'forward' (country -> capital)
 * or 'reverse' (capital -> country) question.
 */
export function buildQuestion(country, kind, allCountries, rng) {
  const normalizedKind = kind === 'reverse' ? 'reverse' : 'forward';

  if (normalizedKind === 'forward') {
    const choices = [
      {
        id: country.iso2,
        label: country.capital,
        isCorrect: true,
        isTrap: false,
      },
    ];
    const usedLabels = new Set([country.capital.toLowerCase()]);

    // Include one factually safe tricky non-capital city if this country has traps
    if (Array.isArray(country.traps) && country.traps.length > 0) {
      const shuffledTraps = shuffle(country.traps, rng);
      const trap = shuffledTraps.find((t) => !usedLabels.has(t.toLowerCase()));
      if (trap) {
        usedLabels.add(trap.toLowerCase());
        choices.push({
          id: `trap:${trap}`,
          label: trap,
          isCorrect: false,
          isTrap: true,
        });
      }
    }

    // Fill remaining choices with capitals from other countries (preferring same region, then tier)
    const sameRegion = shuffle(
      allCountries.filter((c) => c.iso2 !== country.iso2 && c.region === country.region),
      rng
    );
    const otherRegions = shuffle(
      allCountries.filter((c) => c.iso2 !== country.iso2 && c.region !== country.region),
      rng
    );
    const pool = [...sameRegion, ...otherRegions];

    for (const other of pool) {
      if (choices.length >= CHOICE_COUNT) break;
      const key = other.capital.toLowerCase();
      if (usedLabels.has(key)) continue;
      usedLabels.add(key);
      choices.push({
        id: other.iso2,
        label: other.capital,
        isCorrect: false,
        isTrap: false,
      });
    }

    return {
      kind: 'forward',
      country,
      prompt: `What is the capital of ${country.name}?`,
      correctChoiceId: country.iso2,
      choices: shuffle(choices, rng),
    };
  }

  // Reverse mode: show capital, pick country (flag + name)
  const choices = [
    {
      id: country.iso2,
      label: country.name,
      flag: country.flag,
      iso2: country.iso2,
      isCorrect: true,
      isTrap: false,
    },
  ];
  const usedIso = new Set([country.iso2]);

  const sameRegion = shuffle(
    allCountries.filter((c) => c.iso2 !== country.iso2 && c.region === country.region),
    rng
  );
  const otherRegions = shuffle(
    allCountries.filter((c) => c.iso2 !== country.iso2 && c.region !== country.region),
    rng
  );
  const pool = [...sameRegion, ...otherRegions];

  for (const other of pool) {
    if (choices.length >= CHOICE_COUNT) break;
    if (usedIso.has(other.iso2)) continue;
    usedIso.add(other.iso2);
    choices.push({
      id: other.iso2,
      label: other.name,
      flag: other.flag,
      iso2: other.iso2,
      isCorrect: false,
      isTrap: false,
    });
  }

  return {
    kind: 'reverse',
    country,
    prompt: `${country.capital} is the capital of which country?`,
    correctChoiceId: country.iso2,
    choices: shuffle(choices, rng),
  };
}

export function loadProgress(storage) {
  const defaults = {
    totalStars: 0,
    bestRoundScore: 0,
    roundsCompleted: 0,
    masteredIso2: [],
    muted: false,
    mode: 'forward',
  };
  if (!storage || typeof storage.getItem !== 'function') return defaults;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;
    return {
      totalStars: Math.max(0, Math.floor(Number(parsed.totalStars) || 0)),
      bestRoundScore: Math.max(
        0,
        Math.min(ROUND_LENGTH, Math.floor(Number(parsed.bestRoundScore) || 0))
      ),
      roundsCompleted: Math.max(0, Math.floor(Number(parsed.roundsCompleted) || 0)),
      masteredIso2: Array.isArray(parsed.masteredIso2)
        ? [...new Set(parsed.masteredIso2.filter((id) => typeof id === 'string'))]
        : [],
      muted: Boolean(parsed.muted),
      mode: VALID_MODES.includes(parsed.mode) ? parsed.mode : 'forward',
    };
  } catch {
    return defaults;
  }
}

export function saveProgress(storage, state) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    const payload = {
      totalStars: state.totalStars,
      bestRoundScore: state.bestRoundScore,
      roundsCompleted: state.roundsCompleted,
      masteredIso2: [...state.masteredIso2],
      muted: state.muted,
      mode: state.mode,
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function getSummaryMessage(roundStars, total = ROUND_LENGTH) {
  const ratio = total > 0 ? roundStars / total : 0;
  if (ratio === 1) return 'Perfect score! You are a World Capital Champion!';
  if (ratio >= 0.8) return 'Awesome job! You know your world capitals!';
  if (ratio >= 0.5) return 'Nice exploring! You learned lots of capitals!';
  return 'Great exploring! Every round teaches new capitals!';
}

export function createCapitalQuestSim({
  seed = null,
  storage = null,
  countries = COUNTRIES,
} = {}) {
  const rng = createRng(seed);
  const saved = loadProgress(storage);

  const state = {
    mode: saved.mode,
    phase: 'question', // 'question' | 'feedback' | 'summary'
    totalStars: saved.totalStars,
    bestRoundScore: saved.bestRoundScore,
    roundsCompleted: saved.roundsCompleted,
    masteredIso2: new Set(saved.masteredIso2),
    muted: saved.muted,
    roundIndex: 0,
    roundStars: 0,
    streak: 0,
    questions: [],
    lastResult: null,
    missed: [],
    lastFirstIso2: null,
  };

  function persist() {
    saveProgress(storage, state);
  }

  function questionKindForIndex(mode, idx) {
    if (mode === 'forward') return 'forward';
    if (mode === 'reverse') return 'reverse';
    // Mixed mode: 6 forward, 4 reverse in a pleasant rhythm
    return idx % 3 === 2 ? 'reverse' : 'forward';
  }

  function startNewRound(nextMode = state.mode) {
    const mode = VALID_MODES.includes(nextMode) ? nextMode : 'forward';
    state.mode = mode;
    const picked = pickRoundCountries(
      countries,
      state.roundsCompleted,
      rng,
      state.lastFirstIso2
    );
    state.lastFirstIso2 = picked[0]?.iso2 || null;
    state.questions = picked.map((country, idx) =>
      buildQuestion(country, questionKindForIndex(mode, idx), countries, rng)
    );
    state.roundIndex = 0;
    state.roundStars = 0;
    state.streak = 0;
    state.phase = 'question';
    state.lastResult = null;
    state.missed = [];
    persist();
    return getCurrentQuestion();
  }

  function getCurrentQuestion() {
    return state.questions[state.roundIndex] || null;
  }

  function submitAnswer(choiceId) {
    if (state.phase !== 'question') {
      return { outcome: 'ignored' };
    }
    const question = getCurrentQuestion();
    if (!question) return { outcome: 'ignored' };

    const selected = question.choices.find((c) => c.id === choiceId);
    if (!selected) return { outcome: 'ignored' };

    const correctChoice = question.choices.find((c) => c.isCorrect);
    const isCorrect = Boolean(selected.isCorrect);

    if (isCorrect) {
      state.roundStars += 1;
      state.totalStars += 1;
      state.streak += 1;
      state.masteredIso2.add(question.country.iso2);
    } else {
      state.streak = 0;
      state.missed.push({
        country: question.country,
        kind: question.kind,
        pickedLabel: selected.label,
      });
    }

    state.phase = 'feedback';
    state.lastResult = {
      outcome: isCorrect ? 'correct' : 'wrong',
      isCorrect,
      isTrapPicked: Boolean(selected.isTrap),
      selectedChoiceId: selected.id,
      selectedLabel: selected.label,
      correctChoiceId: correctChoice.id,
      correctLabel: correctChoice.label,
      country: question.country,
      kind: question.kind,
    };

    persist();
    return state.lastResult;
  }

  function nextQuestion() {
    if (state.phase !== 'feedback') {
      return { phase: state.phase, question: getCurrentQuestion() };
    }
    if (state.roundIndex + 1 < state.questions.length) {
      state.roundIndex += 1;
      state.phase = 'question';
      state.lastResult = null;
      return { phase: state.phase, question: getCurrentQuestion() };
    }

    // Round finished -> summary screen
    state.phase = 'summary';
    state.roundsCompleted += 1;
    if (state.roundStars > state.bestRoundScore) {
      state.bestRoundScore = state.roundStars;
    }
    persist();
    return {
      phase: 'summary',
      roundStars: state.roundStars,
      bestRoundScore: state.bestRoundScore,
      totalStars: state.totalStars,
      missed: state.missed.slice(),
      message: getSummaryMessage(state.roundStars, state.questions.length),
    };
  }

  function setMode(nextMode) {
    if (!VALID_MODES.includes(nextMode)) return state.mode;
    startNewRound(nextMode);
    return state.mode;
  }

  function toggleMuted() {
    state.muted = !state.muted;
    persist();
    return state.muted;
  }

  function getSnapshot() {
    const q = getCurrentQuestion();
    return {
      mode: state.mode,
      phase: state.phase,
      roundIndex: state.roundIndex,
      roundLength: state.questions.length,
      roundStars: state.roundStars,
      totalStars: state.totalStars,
      bestRoundScore: state.bestRoundScore,
      roundsCompleted: state.roundsCompleted,
      masteredCount: state.masteredIso2.size,
      streak: state.streak,
      muted: state.muted,
      question: q
        ? {
            kind: q.kind,
            prompt: q.prompt,
            countryIso2: q.country.iso2,
            countryName: q.country.name,
            capital: q.country.capital,
            region: q.country.region,
            correctChoiceId: q.correctChoiceId,
            choices: q.choices.map((c) => ({ ...c })),
          }
        : null,
      lastResult: state.lastResult ? { ...state.lastResult } : null,
      missedCount: state.missed.length,
    };
  }

  startNewRound(state.mode);

  return {
    state,
    startNewRound,
    getCurrentQuestion,
    submitAnswer,
    nextQuestion,
    setMode,
    toggleMuted,
    getSnapshot,
  };
}
