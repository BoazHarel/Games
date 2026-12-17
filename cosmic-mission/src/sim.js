/**
 * Cosmic Mission — Pure DOM-free simulation & state manager.
 * Handles mission queue selection, scanning outcomes, Space Passport stamps,
 * mode switching, hints, and resilient localStorage persistence.
 */

import { BODIES, BODY_BY_ID } from './data.js';

export const STORAGE_KEY = 'cosmic_mission_v1';

export function createRng(seed = Date.now()) {
  let a = (Number(seed) || 1) >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function loadProgress(storage, validIds = BODY_BY_ID) {
  const defaults = {
    stampedIds: [],
    missionsCompleted: 0,
    mode: 'mission',
    muted: false,
    currentTargetId: null,
  };
  if (!storage || typeof storage.getItem !== 'function') {
    return defaults;
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;

    const seen = new Set();
    const stampedIds = Array.isArray(parsed.stampedIds)
      ? parsed.stampedIds.filter((id) => {
          if (typeof id !== 'string' || !validIds[id] || seen.has(id)) return false;
          seen.add(id);
          return true;
        })
      : [];

    const missionsCompleted =
      Number.isInteger(parsed.missionsCompleted) && parsed.missionsCompleted >= 0
        ? parsed.missionsCompleted
        : 0;

    const mode = parsed.mode === 'explore' ? 'explore' : 'mission';
    const muted = Boolean(parsed.muted);
    const currentTargetId =
      typeof parsed.currentTargetId === 'string' && validIds[parsed.currentTargetId]
        ? parsed.currentTargetId
        : null;

    return { stampedIds, missionsCompleted, mode, muted, currentTargetId };
  } catch {
    return defaults;
  }
}

export function saveProgress(storage, state) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    const payload = {
      stampedIds: state.stampedIds,
      missionsCompleted: state.missionsCompleted,
      mode: state.mode,
      muted: state.muted,
      currentTargetId: state.currentTargetId,
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function pickNextTargetId(bodies, stampedIds, excludeId, rng) {
  const stampedSet = new Set(stampedIds);
  const unstamped = bodies.filter((b) => !stampedSet.has(b.id) && b.id !== excludeId);
  const pool =
    unstamped.length > 0
      ? unstamped
      : bodies.filter((b) => b.id !== excludeId);
  if (pool.length === 0) return bodies[0].id;
  const idx = Math.floor(rng() * pool.length) % pool.length;
  return pool[idx].id;
}

export function createCosmicMissionSim({
  seed = Date.now(),
  storage = null,
  bodies = BODIES,
} = {}) {
  const bodyMap = Object.fromEntries(bodies.map((b) => [b.id, b]));
  const rng = createRng(seed);
  const loaded = loadProgress(storage, bodyMap);

  const initialTargetId =
    loaded.currentTargetId ||
    pickNextTargetId(bodies, loaded.stampedIds, 'earth', rng);

  const state = {
    mode: loaded.mode,
    muted: loaded.muted,
    stampedIds: [...loaded.stampedIds],
    missionsCompleted: loaded.missionsCompleted,
    currentTargetId: initialTargetId,
    hintShown: false,
    shipBodyId: bodyMap.earth ? 'earth' : bodies[0].id,
    lastScan: null,
    passportOpen: false,
  };

  function persist() {
    saveProgress(storage, state);
  }

  function setMode(nextMode) {
    const normalized = nextMode === 'explore' ? 'explore' : 'mission';
    state.mode = normalized;
    state.hintShown = false;
    state.lastScan = null;
    persist();
    return state.mode;
  }

  function toggleMuted() {
    state.muted = !state.muted;
    persist();
    return state.muted;
  }

  function requestHint() {
    if (state.mode !== 'mission') return null;
    state.hintShown = true;
    const target = bodyMap[state.currentTargetId];
    return {
      targetId: target.id,
      hint: target.hint,
      sector: target.sector,
    };
  }

  function stampBody(bodyId) {
    if (state.stampedIds.includes(bodyId)) return false;
    state.stampedIds.push(bodyId);
    return true;
  }

  function scanBody(bodyId) {
    const body = bodyMap[bodyId];
    if (!body) return null;

    state.shipBodyId = bodyId;

    if (state.mode === 'mission') {
      if (bodyId === state.currentTargetId) {
        const isNewStamp = stampBody(bodyId);
        state.missionsCompleted += 1;
        state.lastScan = {
          bodyId,
          outcome: 'mission-hit',
          isNewStamp,
          completedAll: state.stampedIds.length === bodies.length,
        };
        persist();
        return state.lastScan;
      }

      state.lastScan = {
        bodyId,
        outcome: 'mission-nudge',
        isNewStamp: false,
        completedAll: false,
      };
      return state.lastScan;
    }

    // Free Explore mode
    const isNewStamp = stampBody(bodyId);
    state.lastScan = {
      bodyId,
      outcome: 'explore-scan',
      isNewStamp,
      completedAll: state.stampedIds.length === bodies.length,
    };
    persist();
    return state.lastScan;
  }

  function nextMission() {
    const prev = state.currentTargetId;
    state.currentTargetId = pickNextTargetId(bodies, state.stampedIds, prev, rng);
    state.hintShown = false;
    state.lastScan = null;
    persist();
    return bodyMap[state.currentTargetId];
  }

  function dismissScan() {
    const prev = state.lastScan;
    state.lastScan = null;
    if (prev && prev.outcome === 'mission-hit' && state.mode === 'mission') {
      nextMission();
    }
  }

  function setPassportOpen(open) {
    state.passportOpen = Boolean(open);
    return state.passportOpen;
  }

  function getCurrentTarget() {
    return bodyMap[state.currentTargetId];
  }

  function getProgress() {
    const stampedCount = state.stampedIds.length;
    const totalCount = bodies.length;
    return {
      stampedCount,
      totalCount,
      percent: totalCount > 0 ? Math.round((stampedCount / totalCount) * 100) : 0,
      allCollected: stampedCount === totalCount,
    };
  }

  function getSnapshot() {
    return {
      mode: state.mode,
      muted: state.muted,
      stampedIds: [...state.stampedIds],
      missionsCompleted: state.missionsCompleted,
      currentTargetId: state.currentTargetId,
      currentTarget: bodyMap[state.currentTargetId],
      hintShown: state.hintShown,
      shipBodyId: state.shipBodyId,
      lastScan: state.lastScan ? { ...state.lastScan } : null,
      passportOpen: state.passportOpen,
      progress: getProgress(),
    };
  }

  return {
    state,
    setMode,
    toggleMuted,
    requestHint,
    scanBody,
    nextMission,
    dismissScan,
    setPassportOpen,
    getCurrentTarget,
    getProgress,
    getSnapshot,
  };
}
