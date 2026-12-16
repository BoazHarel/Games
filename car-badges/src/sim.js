/**
 * Badge Beep! — Pure DOM-free state machine & persistence logic.
 *
 * Manages all 3 icon-driven modes for Gal:
 * 1. 'soundboard' — Tap any of 16 badges to hear brand + horn + car drive-by.
 * 2. 'spot'       — Hear & Spot: 2 -> 3 -> 4 choices, zero fail state, gentle nudge + hint clues.
 * 3. 'pairs'      — Badge Flip: 2x2 then 2x3 memory matching.
 */

import { BADGES, BADGE_BY_ID } from './badges.js';

export const STORAGE_KEY = 'badge_beep_v1';
export const MODES = Object.freeze(['soundboard', 'spot', 'pairs']);

/**
 * Simple deterministic PRNG (Mulberry32) for repeatable shuffles in tests.
 * @param {number} seed
 */
export function createRng(seed) {
  let state = (Number(seed) >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Returns a shuffled shallow copy using the given rng().
 * @template T
 * @param {readonly T[]} items
 * @param {() => number} rng
 * @returns {T[]}
 */
export function shuffle(items, rng) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Adaptive choice count for Hear & Spot:
 * Rounds 1-2 -> 2 choices, Rounds 3-5 -> 3 choices, Round 6+ -> 4 choices.
 * @param {number} winsCompleted
 */
export function getSpotChoiceCount(winsCompleted) {
  if (winsCompleted < 2) return 2;
  if (winsCompleted < 5) return 3;
  return 4;
}

/**
 * Adaptive pair count for Badge Flip:
 * Board 1 (0 cleared) -> 2x2 (2 pairs = 4 cards), Board 2+ -> 2x3 (3 pairs = 6 cards).
 * @param {number} boardsCleared
 * @param {2 | 3 | null} [preferredPairs]
 */
export function getPairsCount(boardsCleared, preferredPairs = null) {
  if (preferredPairs === 2 || preferredPairs === 3) return preferredPairs;
  return boardsCleared < 1 ? 2 : 3;
}

/**
 * Loads saved progress safely from a Storage-like object.
 * @param {{ getItem(key: string): string | null } | null | undefined} storage
 */
export function loadProgress(storage) {
  const fallback = {
    stars: 0,
    spotWins: 0,
    pairsBoardsCleared: 0,
    discoveredIds: [],
    muted: false,
  };
  if (!storage || typeof storage.getItem !== 'function') return fallback;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    const discovered = Array.isArray(parsed.discoveredIds)
      ? [...new Set(parsed.discoveredIds.filter((id) => typeof id === 'string' && Boolean(BADGE_BY_ID[id])))]
      : [];
    return {
      stars: Number.isInteger(parsed.stars) && parsed.stars >= 0 ? parsed.stars : 0,
      spotWins: Number.isInteger(parsed.spotWins) && parsed.spotWins >= 0 ? parsed.spotWins : 0,
      pairsBoardsCleared:
        Number.isInteger(parsed.pairsBoardsCleared) && parsed.pairsBoardsCleared >= 0
          ? parsed.pairsBoardsCleared
          : 0,
      discoveredIds: discovered,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return fallback;
  }
}

/**
 * Saves progress safely to a Storage-like object.
 * @param {{ setItem(key: string, value: string): void } | null | undefined} storage
 * @param {object} progress
 * @returns {boolean}
 */
export function saveProgress(storage, progress) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        stars: progress.stars,
        spotWins: progress.spotWins,
        pairsBoardsCleared: progress.pairsBoardsCleared,
        discoveredIds: progress.discoveredIds,
        muted: Boolean(progress.muted),
      })
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Creates the Badge Beep! game controller.
 * @param {object} [options]
 * @param {number} [options.seed]
 * @param {{ getItem(k: string): string | null, setItem(k: string, v: string): void } | null} [options.storage]
 * @param {readonly import('./badges.js').CarBadge[]} [options.badges]
 */
export function createBadgeBeepSim(options = {}) {
  const badges = Array.isArray(options.badges) && options.badges.length >= 4 ? options.badges : BADGES;
  const rng = options.seed != null ? createRng(options.seed) : Math.random;
  const storage = options.storage ?? null;
  const saved = loadProgress(storage);

  const state = {
    mode: /** @type {'soundboard' | 'spot' | 'pairs'} */ ('soundboard'),
    stars: saved.stars,
    muted: saved.muted,
    discoveredIds: new Set(saved.discoveredIds),

    soundboard: {
      activeBadgeId: badges[0].id,
      tapCount: 0,
      carRunId: 0,
    },

    spot: {
      round: 0,
      wins: saved.spotWins,
      streak: 0,
      targetId: /** @type {string | null} */ (null),
      lastTargetId: /** @type {string | null} */ (null),
      choices: /** @type {string[]} */ ([]),
      nudgedIds: /** @type {string[]} */ ([]),
      hintLevel: 0, // 0 = audio/car-color clue, 1 = color swatches + badge peek, 2 = glowing halo on target
      solved: false,
    },

    pairs: {
      boardsCleared: saved.pairsBoardsCleared,
      preferredPairCount: /** @type {2 | 3 | null} */ (null),
      pairCount: 2,
      cards: /** @type {Array<{ uid: string, badgeId: string, flipped: boolean, matched: boolean }>} */ ([]),
      openUids: /** @type {string[]} */ ([]),
      locked: false,
      matchedPairs: 0,
      boardComplete: false,
      lastMatchedBadgeId: /** @type {string | null} */ (null),
    },
  };

  function persist() {
    saveProgress(storage, {
      stars: state.stars,
      spotWins: state.spot.wins,
      pairsBoardsCleared: state.pairs.boardsCleared,
      discoveredIds: [...state.discoveredIds],
      muted: state.muted,
    });
  }

  function dealSpotRound() {
    const choiceCount = Math.min(getSpotChoiceCount(state.spot.wins), badges.length);
    const eligibleTargets = badges.filter((b) => b.id !== state.spot.lastTargetId);
    const pool = eligibleTargets.length > 0 ? eligibleTargets : badges;
    const target = pool[Math.floor(rng() * pool.length)];

    const distractors = shuffle(
      badges.filter((b) => b.id !== target.id),
      rng
    ).slice(0, choiceCount - 1);

    const choices = shuffle([target, ...distractors], rng).map((b) => b.id);

    state.spot.round += 1;
    state.spot.targetId = target.id;
    state.spot.lastTargetId = target.id;
    state.spot.choices = choices;
    state.spot.nudgedIds = [];
    state.spot.hintLevel = 0;
    state.spot.solved = false;

    return {
      round: state.spot.round,
      targetId: target.id,
      choices: [...choices],
      choiceCount,
    };
  }

  function dealPairsBoard(preferredPairs = state.pairs.preferredPairCount) {
    const pairCount = Math.min(getPairsCount(state.pairs.boardsCleared, preferredPairs), badges.length);
    const picked = shuffle(badges, rng).slice(0, pairCount);
    const deck = shuffle(
      picked.flatMap((badge) => [
        { uid: `${badge.id}-a`, badgeId: badge.id, flipped: false, matched: false },
        { uid: `${badge.id}-b`, badgeId: badge.id, flipped: false, matched: false },
      ]),
      rng
    );

    state.pairs.pairCount = pairCount;
    state.pairs.cards = deck;
    state.pairs.openUids = [];
    state.pairs.locked = false;
    state.pairs.matchedPairs = 0;
    state.pairs.boardComplete = false;
    state.pairs.lastMatchedBadgeId = null;

    return {
      pairCount,
      cards: deck.map((c) => ({ ...c })),
    };
  }

  function setMode(nextMode) {
    if (!MODES.includes(nextMode)) return state.mode;
    state.mode = nextMode;
    if (nextMode === 'spot' && (!state.spot.targetId || state.spot.solved)) {
      dealSpotRound();
    } else if (nextMode === 'pairs' && (state.pairs.cards.length === 0 || state.pairs.boardComplete)) {
      dealPairsBoard();
    }
    return state.mode;
  }

  function setMuted(muted) {
    state.muted = Boolean(muted);
    persist();
    return state.muted;
  }

  function toggleMuted() {
    return setMuted(!state.muted);
  }

  function tapSoundboardBadge(badgeId) {
    const badge = BADGE_BY_ID[badgeId] || badges.find((b) => b.id === badgeId);
    if (!badge) return null;
    const isNewDiscovery = !state.discoveredIds.has(badge.id);
    state.discoveredIds.add(badge.id);
    state.soundboard.activeBadgeId = badge.id;
    state.soundboard.tapCount += 1;
    state.soundboard.carRunId += 1;
    persist();
    return {
      badgeId: badge.id,
      isNewDiscovery,
      tapCount: state.soundboard.tapCount,
      carRunId: state.soundboard.carRunId,
    };
  }

  function requestSpotHint() {
    if (state.spot.solved || !state.spot.targetId) {
      return { targetId: state.spot.targetId, hintLevel: state.spot.hintLevel };
    }
    state.spot.hintLevel = Math.min(2, state.spot.hintLevel + 1);
    return {
      targetId: state.spot.targetId,
      hintLevel: state.spot.hintLevel,
    };
  }

  function tapSpotChoice(badgeId) {
    if (!state.spot.targetId || state.spot.solved) {
      return { outcome: 'ignored', badgeId };
    }
    if (!state.spot.choices.includes(badgeId)) {
      return { outcome: 'ignored', badgeId };
    }

    if (badgeId === state.spot.targetId) {
      state.spot.solved = true;
      state.spot.wins += 1;
      state.spot.streak += 1;
      state.stars += 1;
      state.discoveredIds.add(badgeId);
      persist();
      return {
        outcome: 'correct',
        badgeId,
        stars: state.stars,
        streak: state.spot.streak,
        wins: state.spot.wins,
      };
    }

    if (!state.spot.nudgedIds.includes(badgeId)) {
      state.spot.nudgedIds.push(badgeId);
    }
    // Gentle automatic assist: after tapping wrong cards, raise hint level so Gal never gets stuck.
    if (state.spot.nudgedIds.length >= Math.max(1, state.spot.choices.length - 1)) {
      state.spot.hintLevel = 2;
    } else {
      state.spot.hintLevel = Math.max(state.spot.hintLevel, 1);
    }
    return {
      outcome: 'nudge',
      badgeId,
      targetId: state.spot.targetId,
      hintLevel: state.spot.hintLevel,
      stars: state.stars,
    };
  }

  function setPairsDifficulty(pairCount) {
    if (pairCount !== 2 && pairCount !== 3) return null;
    state.pairs.preferredPairCount = pairCount;
    return dealPairsBoard(pairCount);
  }

  function flipPairsCard(uid) {
    if (state.pairs.locked || state.pairs.boardComplete) {
      return { outcome: 'ignored', uid };
    }
    const card = state.pairs.cards.find((c) => c.uid === uid);
    if (!card || card.flipped || card.matched) {
      return { outcome: 'ignored', uid };
    }

    card.flipped = true;
    state.pairs.openUids.push(uid);

    if (state.pairs.openUids.length === 1) {
      return {
        outcome: 'first',
        uid,
        badgeId: card.badgeId,
      };
    }

    const [firstUid, secondUid] = state.pairs.openUids;
    const firstCard = state.pairs.cards.find((c) => c.uid === firstUid);
    const secondCard = state.pairs.cards.find((c) => c.uid === secondUid);

    if (firstCard && secondCard && firstCard.badgeId === secondCard.badgeId) {
      firstCard.matched = true;
      secondCard.matched = true;
      state.pairs.openUids = [];
      state.pairs.matchedPairs += 1;
      state.pairs.lastMatchedBadgeId = firstCard.badgeId;
      state.discoveredIds.add(firstCard.badgeId);

      const boardComplete = state.pairs.matchedPairs >= state.pairs.pairCount;
      state.pairs.boardComplete = boardComplete;

      let starsAwarded = 0;
      if (boardComplete) {
        state.pairs.boardsCleared += 1;
        starsAwarded = state.pairs.pairCount; // +2 for 2x2, +3 for 2x3
        state.stars += starsAwarded;
      }
      persist();

      return {
        outcome: boardComplete ? 'board-complete' : 'match',
        badgeId: firstCard.badgeId,
        uids: [firstUid, secondUid],
        matchedPairs: state.pairs.matchedPairs,
        pairCount: state.pairs.pairCount,
        starsAwarded,
        stars: state.stars,
      };
    }

    state.pairs.locked = true;
    return {
      outcome: 'mismatch',
      badgeId: card.badgeId,
      uids: [firstUid, secondUid],
    };
  }

  function resolvePairsMismatch() {
    if (!state.pairs.locked) return false;
    for (const uid of state.pairs.openUids) {
      const card = state.pairs.cards.find((c) => c.uid === uid);
      if (card && !card.matched) {
        card.flipped = false;
      }
    }
    state.pairs.openUids = [];
    state.pairs.locked = false;
    return true;
  }

  // Initialize first rounds so every mode has valid initial state.
  dealSpotRound();
  dealPairsBoard();

  return {
    state,
    badges,
    setMode,
    setMuted,
    toggleMuted,
    tapSoundboardBadge,
    dealSpotRound,
    requestSpotHint,
    tapSpotChoice,
    dealPairsBoard,
    setPairsDifficulty,
    flipPairsCard,
    resolvePairsMismatch,
  };
}
