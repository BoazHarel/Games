/**
 * Chomp Cosmos v2 — Unlockable Hats, Trails, Stage Atlas & Local Progress Persistence
 * Pure DOM-free module (safe in Node tests and browsers).
 */

import { STAGES } from './stages.js';

export const STORAGE_KEY = 'chomp_cosmos_v2_save';

export const HATS = [
  { id: 'none', unlockStage: 0 },
  { id: 'crown', unlockStage: 0 },
  { id: 'pirate', unlockStage: 0 },
  { id: 'party', unlockStage: 0 },
  { id: 'astro', unlockStage: 12 },
  { id: 'halo', unlockStage: 34 },
];

export const TRAILS = [
  { id: 'bubbles', unlockStage: 0 },
  { id: 'rainbow', unlockStage: 0 },
  { id: 'stardust', unlockStage: 0 },
  { id: 'neon', unlockStage: 10 },
  { id: 'galaxy', unlockStage: 45 },
];

export function createDefaultProgress() {
  return {
    selectedHat: 'crown',
    selectedTrail: 'bubbles',
    maxStageReached: 0,
    bestScore: 0,
    gamesPlayed: 0,
    sandboxAllUnlocked: false,
  };
}

export function isHatUnlocked(hatId, progress) {
  if (progress?.sandboxAllUnlocked) return true;
  const item = HATS.find((h) => h.id === hatId);
  if (!item) return false;
  return (progress?.maxStageReached ?? 0) >= item.unlockStage;
}

export function isTrailUnlocked(trailId, progress) {
  if (progress?.sandboxAllUnlocked) return true;
  const item = TRAILS.find((t) => t.id === trailId);
  if (!item) return false;
  return (progress?.maxStageReached ?? 0) >= item.unlockStage;
}

export function isStageUnlocked(stageIndex, progress) {
  if (stageIndex <= 0) return true;
  if (progress?.sandboxAllUnlocked) return true;
  return (progress?.maxStageReached ?? 0) >= stageIndex;
}

export function loadProgress(storage = null) {
  const store = storage || (typeof globalThis !== 'undefined' && globalThis.localStorage ? globalThis.localStorage : null);
  const base = createDefaultProgress();
  if (!store) return base;
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    const maxIdx = STAGES.length - 1;
    const merged = {
      ...base,
      maxStageReached: Math.max(0, Math.min(maxIdx, Number(parsed.maxStageReached) || 0)),
      bestScore: Math.max(0, Number(parsed.bestScore) || 0),
      gamesPlayed: Math.max(0, Number(parsed.gamesPlayed) || 0),
      sandboxAllUnlocked: Boolean(parsed.sandboxAllUnlocked),
    };
    if (typeof parsed.selectedHat === 'string' && isHatUnlocked(parsed.selectedHat, merged)) {
      merged.selectedHat = parsed.selectedHat;
    }
    if (typeof parsed.selectedTrail === 'string' && isTrailUnlocked(parsed.selectedTrail, merged)) {
      merged.selectedTrail = parsed.selectedTrail;
    }
    return merged;
  } catch {
    return base;
  }
}

export function saveProgress(progress, storage = null) {
  const store = storage || (typeof globalThis !== 'undefined' && globalThis.localStorage ? globalThis.localStorage : null);
  if (!store) return false;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify({
      selectedHat: progress.selectedHat,
      selectedTrail: progress.selectedTrail,
      maxStageReached: progress.maxStageReached,
      bestScore: progress.bestScore,
      gamesPlayed: progress.gamesPlayed,
      sandboxAllUnlocked: Boolean(progress.sandboxAllUnlocked),
    }));
    return true;
  } catch {
    return false;
  }
}

export function recordRunProgress(progress, { stageIndex = 0, score = 0 } = {}, storage = null) {
  let changed = false;
  const newlyUnlocked = [];
  const maxIdx = STAGES.length - 1;
  const prevMax = progress.maxStageReached || 0;
  if (stageIndex > prevMax) {
    progress.maxStageReached = Math.min(maxIdx, stageIndex);
    changed = true;
    for (const h of HATS) {
      if (h.unlockStage > prevMax && h.unlockStage <= progress.maxStageReached) {
        newlyUnlocked.push({ kind: 'hat', id: h.id });
      }
    }
    for (const tr of TRAILS) {
      if (tr.unlockStage > prevMax && tr.unlockStage <= progress.maxStageReached) {
        newlyUnlocked.push({ kind: 'trail', id: tr.id });
      }
    }
  }
  if (score > (progress.bestScore || 0)) {
    progress.bestScore = Math.round(score);
    changed = true;
  }
  if (changed) {
    saveProgress(progress, storage);
  }
  return { changed, newlyUnlocked };
}
