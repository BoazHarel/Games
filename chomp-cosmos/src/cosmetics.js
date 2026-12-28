/**
 * Chomp Cosmos v8 — Unlockable Silly Dress-Up Hats, Accessories, Trails,
 * 10 Realm Boss Trophies, Funny Milestone Stickers & Local Progress Persistence.
 * Pure DOM-free module (safe in Node tests and browsers).
 */

import { STAGES, REALM_BOSSES } from './stages.js';

export const STORAGE_KEY = 'chomp_cosmos_v2_save';
export const MAX_POLAROID_ALBUM = 6;

export const DEFAULT_P1_LOADOUT = {
  hat: 'crown',
  accessory: 'none',
  paint: 'original',
  pet: 'ducky',
  trail: 'bubbles',
};

export const DEFAULT_P2_LOADOUT = {
  hat: 'firefighter',
  accessory: 'cape',
  paint: 'rainbow',
  pet: 'baby_shark',
};

export const HATS = [
  { id: 'none', unlockStage: 0 },
  { id: 'crown', unlockStage: 0 },
  { id: 'propeller', unlockStage: 0 },
  { id: 'firefighter', unlockStage: 0 },
  { id: 'viking', unlockStage: 0 },
  { id: 'party', unlockStage: 0 },
  { id: 'pirate', unlockStage: 0 },
  { id: 'astro', unlockStage: 12 },
  { id: 'dino', unlockStage: 22 },
  { id: 'halo', unlockStage: 34 },
];

export const ACCESSORIES = [
  { id: 'none', unlockStage: 0 },
  { id: 'cape', unlockStage: 0 },
  { id: 'shades', unlockStage: 0 },
  { id: 'bowtie', unlockStage: 0 },
  { id: 'wings', unlockStage: 16 },
];

export const TRAILS = [
  { id: 'bubbles', unlockStage: 0 },
  { id: 'rainbow', unlockStage: 0 },
  { id: 'stardust', unlockStage: 0 },
  { id: 'neon', unlockStage: 10 },
  { id: 'galaxy', unlockStage: 45 },
];

export const PAINTS = [
  {
    id: 'original',
    unlockStage: 0,
    swatchA: '#e0f2fe',
    swatchB: '#38bdf8',
    glow: 'rgba(255, 255, 255, 0.35)',
    sparkle: '#ffffff',
  },
  {
    id: 'golden',
    unlockStage: 0,
    swatchA: '#fff7b0',
    swatchB: '#f59e0b',
    glow: 'rgba(253, 224, 71, 0.65)',
    sparkle: '#fde047',
  },
  {
    id: 'rainbow',
    unlockStage: 0,
    swatchA: '#ff595e',
    swatchB: '#38f8ff',
    glow: 'rgba(255, 130, 220, 0.62)',
    sparkle: '#fde047',
  },
  {
    id: 'cosmic_neon',
    unlockStage: 0,
    swatchA: '#38f8ff',
    swatchB: '#a855f7',
    glow: 'rgba(56, 248, 255, 0.72)',
    sparkle: '#38f8ff',
  },
  {
    id: 'bubblegum',
    unlockStage: 6,
    swatchA: '#ff9ebb',
    swatchB: '#ec4899',
    glow: 'rgba(244, 114, 182, 0.68)',
    sparkle: '#fbcfe8',
  },
  {
    id: 'slime_green',
    unlockStage: 12,
    swatchA: '#bef264',
    swatchB: '#22c55e',
    glow: 'rgba(132, 204, 22, 0.70)',
    sparkle: '#d9f99d',
  },
];

export const PETS = [
  { id: 'none', unlockCount: 0, unlockTrophies: [], unlockStickers: [], accent: '#94a3b8' },
  { id: 'ducky', unlockCount: 0, unlockTrophies: [], unlockStickers: [], accent: '#fde047' },
  { id: 'baby_shark', unlockCount: 0, unlockTrophies: [], unlockStickers: [], accent: '#38bdf8' },
  { id: 'tiny_truck', unlockCount: 1, unlockTrophies: ['boss_wheels_monster'], unlockStickers: ['icecream_truck'], accent: '#ef4444' },
  { id: 'happy_pizza', unlockCount: 2, unlockTrophies: ['boss_kitchen_chef'], unlockStickers: ['pepper_sneeze'], accent: '#fb923c' },
  { id: 'pocket_ufo', unlockCount: 3, unlockTrophies: ['boss_sky_zeppelin'], unlockStickers: ['disco_party'], accent: '#38f8ff' },
  { id: 'mini_planet', unlockCount: 5, unlockTrophies: ['boss_cosmos_dragon', 'boss_cosmic_kraken'], unlockStickers: ['meteor_pinata', 'stage_56_finale'], accent: '#c084fc' },
];

export const PET_SIDEKICKS = PETS.filter((p) => p.id !== 'none');

export const BOSS_TROPHIES = REALM_BOSSES.map((b) => ({
  id: b.id,
  realmIndex: b.realmIndex,
  realmId: b.realmId,
  spriteKey: b.spriteKey,
  accentColor: b.accentColor,
}));

export const MILESTONE_STICKERS = [
  { id: 'duck_parade', accent: '#fde047', bg: 'linear-gradient(145deg, #f59e0b, #eab308)' },
  { id: 'disco_party', accent: '#ff52d9', bg: 'linear-gradient(145deg, #a855f7, #ec4899)' },
  { id: 'coop_high_five', accent: '#38f8ff', bg: 'linear-gradient(145deg, #06b6d4, #ec4899)' },
  { id: 'mega_chomp', accent: '#fb923c', bg: 'linear-gradient(145deg, #ef4444, #f59e0b, #22c55e, #38bdf8)' },
  { id: 'icecream_truck', accent: '#f472b6', bg: 'linear-gradient(145deg, #fb7185, #38bdf8)' },
  { id: 'pepper_sneeze', accent: '#fbbf24', bg: 'linear-gradient(145deg, #f97316, #eab308)' },
  { id: 'meteor_pinata', accent: '#c084fc', bg: 'linear-gradient(145deg, #7c3aed, #ec4899)' },
  { id: 'stage_56_finale', accent: '#fde047', bg: 'linear-gradient(145deg, #6d28d9, #f59e0b)' },
];

const VALID_HAT_IDS = new Set(HATS.map((h) => h.id));
const VALID_ACCESSORY_IDS = new Set(ACCESSORIES.map((a) => a.id));
const VALID_PAINT_IDS = new Set(PAINTS.map((p) => p.id));
const VALID_PET_IDS = new Set(PETS.map((p) => p.id));
const VALID_BOSS_IDS = new Set(BOSS_TROPHIES.map((b) => b.id));
const VALID_BOSS_SPRITES = new Set(REALM_BOSSES.map((b) => b.spriteKey));
const VALID_STICKER_IDS = new Set(MILESTONE_STICKERS.map((s) => s.id));
const VALID_DRESSUP_KEYS = new Set([
  ...HATS.filter((h) => h.id !== 'none').map((h) => `hat:${h.id}`),
  ...ACCESSORIES.filter((a) => a.id !== 'none').map((a) => `accessory:${a.id}`),
  ...TRAILS.map((t) => `trail:${t.id}`),
  ...PAINTS.filter((p) => p.id !== 'original').map((p) => `paint:${p.id}`),
]);

export function createDefaultProgress() {
  return {
    selectedHat: DEFAULT_P1_LOADOUT.hat,
    selectedAccessory: DEFAULT_P1_LOADOUT.accessory,
    selectedTrail: DEFAULT_P1_LOADOUT.trail,
    selectedPet: DEFAULT_P1_LOADOUT.pet,
    selectedPaint: DEFAULT_P1_LOADOUT.paint,
    selectedHat2: DEFAULT_P2_LOADOUT.hat,
    selectedAccessory2: DEFAULT_P2_LOADOUT.accessory,
    selectedPet2: DEFAULT_P2_LOADOUT.pet,
    selectedPaint2: DEFAULT_P2_LOADOUT.paint,
    chillMode: false,
    maxStageReached: 0,
    bestScore: 0,
    gamesPlayed: 0,
    sandboxAllUnlocked: false,
    musicMuted: false,
    bossesDefeated: [],
    stickersEarned: [],
    unlockedDressUps: [],
    polaroidAlbum: [],
  };
}

export function getPlayerLoadout(source, playerNum = 1) {
  if (playerNum === 2) {
    return {
      hat: source?.selectedHat2 ?? DEFAULT_P2_LOADOUT.hat,
      accessory: source?.selectedAccessory2 ?? DEFAULT_P2_LOADOUT.accessory,
      paint: source?.selectedPaint2 ?? DEFAULT_P2_LOADOUT.paint,
      pet: source?.selectedPet2 ?? DEFAULT_P2_LOADOUT.pet,
      trail: source?.selectedTrail ?? DEFAULT_P1_LOADOUT.trail,
    };
  }
  return {
    hat: source?.selectedHat ?? DEFAULT_P1_LOADOUT.hat,
    accessory: source?.selectedAccessory ?? DEFAULT_P1_LOADOUT.accessory,
    paint: source?.selectedPaint ?? DEFAULT_P1_LOADOUT.paint,
    pet: source?.selectedPet ?? DEFAULT_P1_LOADOUT.pet,
    trail: source?.selectedTrail ?? DEFAULT_P1_LOADOUT.trail,
  };
}

export function setPlayerLoadoutField(target, playerNum, field, value) {
  if (!target) return;
  const isP2 = playerNum === 2;
  if (field === 'hat') {
    if (isP2) target.selectedHat2 = value;
    else target.selectedHat = value;
  } else if (field === 'accessory') {
    if (isP2) target.selectedAccessory2 = value;
    else target.selectedAccessory = value;
  } else if (field === 'paint') {
    if (isP2) target.selectedPaint2 = value;
    else target.selectedPaint = value;
  } else if (field === 'pet') {
    if (isP2) target.selectedPet2 = value;
    else target.selectedPet = value;
  } else if (field === 'trail') {
    target.selectedTrail = value;
  }
}

function pickRandomUnlocked(pool, currentId, rng) {
  if (!Array.isArray(pool) || pool.length === 0) return currentId;
  if (pool.length === 1) return pool[0].id;
  const candidates = pool.filter((item) => item.id !== currentId);
  const list = candidates.length > 0 ? candidates : pool;
  const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * list.length);
  return list[idx].id;
}

/**
 * Randomize the unlocked hat, accessory, trail, paint swatch & pet sidekick
 * for the selected player (P1 or P2), persisting immediately to localStorage.
 * Strictly chooses ONLY unlocked items so locked rewards are never equipped!
 */
export function randomizePlayerLoadout(progress, playerNum = 1, rng = Math.random, storage = null) {
  if (!progress) return null;
  const targetP = playerNum === 2 ? 2 : 1;
  const cur = getPlayerLoadout(progress, targetP);

  const unlockedHats = HATS.filter((h) => isHatUnlocked(h.id, progress));
  const unlockedAccessories = ACCESSORIES.filter((a) => isAccessoryUnlocked(a.id, progress));
  const unlockedTrails = TRAILS.filter((t) => isTrailUnlocked(t.id, progress));
  const unlockedPaints = PAINTS.filter((p) => isPaintUnlocked(p.id, progress));
  const unlockedPets = PETS.filter((p) => isPetUnlocked(p.id, progress));

  const hat = pickRandomUnlocked(unlockedHats, cur.hat, rng);
  const accessory = pickRandomUnlocked(unlockedAccessories, cur.accessory, rng);
  const trail = pickRandomUnlocked(unlockedTrails, cur.trail, rng);
  const paint = pickRandomUnlocked(unlockedPaints, cur.paint, rng);
  const pet = pickRandomUnlocked(unlockedPets, cur.pet, rng);

  setPlayerLoadoutField(progress, targetP, 'hat', hat);
  setPlayerLoadoutField(progress, targetP, 'accessory', accessory);
  setPlayerLoadoutField(progress, targetP, 'trail', trail);
  setPlayerLoadoutField(progress, targetP, 'paint', paint);
  setPlayerLoadoutField(progress, targetP, 'pet', pet);
  saveProgress(progress, storage);

  return { playerNum: targetP, hat, accessory, trail, paint, pet };
}

function sanitizeLoadoutSnapshot(raw, fallback) {
  return {
    hat: typeof raw?.hat === 'string' && VALID_HAT_IDS.has(raw.hat) ? raw.hat : fallback.hat,
    accessory: typeof raw?.accessory === 'string' && VALID_ACCESSORY_IDS.has(raw.accessory) ? raw.accessory : fallback.accessory,
    paint: typeof raw?.paint === 'string' && VALID_PAINT_IDS.has(raw.paint) ? raw.paint : fallback.paint,
    pet: typeof raw?.pet === 'string' && VALID_PET_IDS.has(raw.pet) ? raw.pet : fallback.pet,
  };
}

export function sanitizePolaroidEntry(entry, idx = 0) {
  if (!entry || typeof entry !== 'object') return null;
  const maxStage = STAGES.length - 1;
  const stageIndex = Math.max(0, Math.min(maxStage, Math.round(Number(entry.stageIndex) || 0)));
  const fallbackRealm = STAGES[stageIndex]?.realmIndex ?? 0;
  const realmIndex = Math.max(0, Math.min(9, Math.round(Number(entry.realmIndex ?? fallbackRealm) || 0)));
  const kind = entry.kind === 'finale' ? 'finale' : 'boss';
  const bossId = typeof entry.bossId === 'string' && VALID_BOSS_IDS.has(entry.bossId) ? entry.bossId : null;
  const bossSpriteKey = typeof entry.bossSpriteKey === 'string' && VALID_BOSS_SPRITES.has(entry.bossSpriteKey)
    ? entry.bossSpriteKey
    : (bossId ? (REALM_BOSSES.find((b) => b.id === bossId)?.spriteKey || null) : null);
  const score = Math.max(0, Math.round(Number(entry.score) || 0));
  const capturedAt = Math.max(0, Math.round(Number(entry.capturedAt) || Date.now()));
  const id = typeof entry.id === 'string' && entry.id.length > 0
    ? entry.id.slice(0, 48)
    : `pol_${capturedAt}_${idx}`;
  return {
    id,
    kind,
    stageIndex,
    realmIndex,
    bossId,
    bossSpriteKey,
    isCoop: Boolean(entry.isCoop),
    score,
    capturedAt,
    p1: sanitizeLoadoutSnapshot(entry.p1, DEFAULT_P1_LOADOUT),
    p2: sanitizeLoadoutSnapshot(entry.p2, DEFAULT_P2_LOADOUT),
  };
}

export function createPolaroidSnapshotData(state, snapshotInfo = {}) {
  const stageIndex = Math.max(0, Math.min(STAGES.length - 1, Math.round(Number(state?.stageIndex) || 0)));
  const realmIndex = snapshotInfo.realmIndex ?? STAGES[stageIndex]?.realmIndex ?? 0;
  const kind = snapshotInfo.kind === 'finale' ? 'finale' : 'boss';
  const bossDef = snapshotInfo.bossId
    ? REALM_BOSSES.find((b) => b.id === snapshotInfo.bossId)
    : (kind === 'boss' ? REALM_BOSSES[realmIndex] : null);
  const now = Date.now();
  return sanitizePolaroidEntry({
    id: `pol_${now}_${kind}_${stageIndex}_${Math.round(state?.score || 0)}`,
    kind,
    stageIndex,
    realmIndex,
    bossId: snapshotInfo.bossId || bossDef?.id || null,
    bossSpriteKey: snapshotInfo.bossSpriteKey || bossDef?.spriteKey || null,
    isCoop: Boolean(state?.isCoop && state?.player2),
    score: Math.max(0, Math.round(Number(state?.score) || 0)),
    capturedAt: now,
    p1: getPlayerLoadout(state, 1),
    p2: getPlayerLoadout(state, 2),
  });
}

export function savePolaroidToAlbum(progress, entry, storage = null) {
  if (!progress) return null;
  const clean = sanitizePolaroidEntry(entry);
  if (!clean) return null;
  if (!Array.isArray(progress.polaroidAlbum)) progress.polaroidAlbum = [];
  progress.polaroidAlbum = [clean, ...progress.polaroidAlbum.filter((p) => p && p.id !== clean.id)].slice(0, MAX_POLAROID_ALBUM);
  saveProgress(progress, storage);
  return clean;
}

export function isPetUnlocked(petId, progress) {
  if (petId === 'none') return true;
  const item = PETS.find((p) => p.id === petId);
  if (!item) return false;
  if (progress?.sandboxAllUnlocked) return true;
  if (item.unlockCount <= 0) return true;
  const bosses = Array.isArray(progress?.bossesDefeated) ? progress.bossesDefeated : [];
  const stickers = Array.isArray(progress?.stickersEarned) ? progress.stickersEarned : [];
  if (item.unlockTrophies.some((id) => bosses.includes(id))) return true;
  if (item.unlockStickers.some((id) => stickers.includes(id))) return true;
  return (bosses.length + stickers.length) >= item.unlockCount;
}

export function isHatUnlocked(hatId, progress) {
  if (progress?.sandboxAllUnlocked) return true;
  const item = HATS.find((h) => h.id === hatId);
  if (!item) return false;
  if (Array.isArray(progress?.unlockedDressUps) && progress.unlockedDressUps.includes(`hat:${hatId}`)) return true;
  return (progress?.maxStageReached ?? 0) >= item.unlockStage;
}

export function isAccessoryUnlocked(accId, progress) {
  if (progress?.sandboxAllUnlocked) return true;
  const item = ACCESSORIES.find((a) => a.id === accId);
  if (!item) return false;
  if (Array.isArray(progress?.unlockedDressUps) && progress.unlockedDressUps.includes(`accessory:${accId}`)) return true;
  return (progress?.maxStageReached ?? 0) >= item.unlockStage;
}

export function isTrailUnlocked(trailId, progress) {
  if (progress?.sandboxAllUnlocked) return true;
  const item = TRAILS.find((t) => t.id === trailId);
  if (!item) return false;
  if (Array.isArray(progress?.unlockedDressUps) && progress.unlockedDressUps.includes(`trail:${trailId}`)) return true;
  return (progress?.maxStageReached ?? 0) >= item.unlockStage;
}

export function isPaintUnlocked(paintId, progress) {
  if (progress?.sandboxAllUnlocked) return true;
  const item = PAINTS.find((p) => p.id === paintId);
  if (!item) return false;
  if (Array.isArray(progress?.unlockedDressUps) && progress.unlockedDressUps.includes(`paint:${paintId}`)) return true;
  return (progress?.maxStageReached ?? 0) >= item.unlockStage;
}

export function isStageUnlocked(stageIndex, progress) {
  if (stageIndex <= 0) return true;
  if (progress?.sandboxAllUnlocked) return true;
  return (progress?.maxStageReached ?? 0) >= stageIndex;
}

export function hasBossTrophy(progress, bossId) {
  return Array.isArray(progress?.bossesDefeated) && progress.bossesDefeated.includes(bossId);
}

export function hasMilestoneSticker(progress, stickerId) {
  return Array.isArray(progress?.stickersEarned) && progress.stickersEarned.includes(stickerId);
}

export function awardBossTrophy(progress, bossId, storage = null) {
  if (!progress || !VALID_BOSS_IDS.has(bossId)) return false;
  if (!Array.isArray(progress.bossesDefeated)) progress.bossesDefeated = [];
  if (progress.bossesDefeated.includes(bossId)) return false;
  progress.bossesDefeated.push(bossId);
  saveProgress(progress, storage);
  return true;
}

export function awardMilestoneSticker(progress, stickerId, storage = null) {
  if (!progress || !VALID_STICKER_IDS.has(stickerId)) return false;
  if (!Array.isArray(progress.stickersEarned)) progress.stickersEarned = [];
  if (progress.stickersEarned.includes(stickerId)) return false;
  progress.stickersEarned.push(stickerId);
  saveProgress(progress, storage);
  return true;
}

export function awardDressUpUnlock(progress, kind, id, storage = null) {
  const key = `${kind}:${id}`;
  if (!progress || !VALID_DRESSUP_KEYS.has(key)) return false;
  if (!Array.isArray(progress.unlockedDressUps)) progress.unlockedDressUps = [];
  if (progress.unlockedDressUps.includes(key)) return false;
  progress.unlockedDressUps.push(key);
  saveProgress(progress, storage);
  return true;
}

/**
 * Roll an occasional surprise reward when opening a hidden Treasure Chest or Surprise Egg!
 * Picks either a locked silly dress-up item (hat / accessory / trail) or an unearned sticker.
 * Never required, never punishing, persists locally when awarded.
 */
export function rollTreasureReward(progress, rng = Math.random, { forceReward = false, chance = 0.45, storage = null } = {}) {
  if (!progress) return null;
  if (!forceReward && rng() >= chance) return null;

  const lockedDressUps = [];
  for (const h of HATS) {
    if (h.unlockStage > 0 && !isHatUnlocked(h.id, { ...progress, sandboxAllUnlocked: false })) {
      lockedDressUps.push({ kind: 'hat', id: h.id });
    }
  }
  for (const a of ACCESSORIES) {
    if (a.unlockStage > 0 && !isAccessoryUnlocked(a.id, { ...progress, sandboxAllUnlocked: false })) {
      lockedDressUps.push({ kind: 'accessory', id: a.id });
    }
  }
  for (const t of TRAILS) {
    if (t.unlockStage > 0 && !isTrailUnlocked(t.id, { ...progress, sandboxAllUnlocked: false })) {
      lockedDressUps.push({ kind: 'trail', id: t.id });
    }
  }
  for (const p of PAINTS) {
    if (p.unlockStage > 0 && !isPaintUnlocked(p.id, { ...progress, sandboxAllUnlocked: false })) {
      lockedDressUps.push({ kind: 'paint', id: p.id });
    }
  }
  const lockedStickers = MILESTONE_STICKERS
    .filter((s) => s.id !== 'stage_56_finale' && !hasMilestoneSticker(progress, s.id))
    .map((s) => ({ kind: 'sticker', id: s.id }));

  const pool = [...lockedDressUps, ...lockedStickers];
  if (pool.length === 0) return null;

  // Slightly favor silly dress-ups when both pools have entries!
  const pickPool = (lockedDressUps.length > 0 && (lockedStickers.length === 0 || rng() < 0.58))
    ? lockedDressUps
    : lockedStickers;
  const pick = pickPool[Math.floor(rng() * pickPool.length) % pickPool.length];
  if (!pick) return null;

  if (pick.kind === 'sticker') {
    awardMilestoneSticker(progress, pick.id, storage);
  } else {
    awardDressUpUnlock(progress, pick.kind, pick.id, storage);
  }
  return pick;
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
    const bossesDefeated = Array.isArray(parsed.bossesDefeated)
      ? Array.from(new Set(parsed.bossesDefeated.filter((id) => VALID_BOSS_IDS.has(id))))
      : [];
    const stickersEarned = Array.isArray(parsed.stickersEarned)
      ? Array.from(new Set(parsed.stickersEarned.filter((id) => VALID_STICKER_IDS.has(id))))
      : [];
    const unlockedDressUps = Array.isArray(parsed.unlockedDressUps)
      ? Array.from(new Set(parsed.unlockedDressUps.filter((k) => VALID_DRESSUP_KEYS.has(k))))
      : [];
    const polaroidAlbum = Array.isArray(parsed.polaroidAlbum)
      ? parsed.polaroidAlbum
        .map((entry, idx) => sanitizePolaroidEntry(entry, idx))
        .filter(Boolean)
        .slice(0, MAX_POLAROID_ALBUM)
      : [];
    const merged = {
      ...base,
      maxStageReached: Math.max(0, Math.min(maxIdx, Number(parsed.maxStageReached) || 0)),
      bestScore: Math.max(0, Number(parsed.bestScore) || 0),
      gamesPlayed: Math.max(0, Number(parsed.gamesPlayed) || 0),
      sandboxAllUnlocked: Boolean(parsed.sandboxAllUnlocked),
      musicMuted: Boolean(parsed.musicMuted),
      chillMode: Boolean(parsed.chillMode),
      bossesDefeated,
      stickersEarned,
      unlockedDressUps,
      polaroidAlbum,
    };
    if (typeof parsed.selectedHat === 'string' && isHatUnlocked(parsed.selectedHat, merged)) {
      merged.selectedHat = parsed.selectedHat;
    }
    if (typeof parsed.selectedAccessory === 'string' && isAccessoryUnlocked(parsed.selectedAccessory, merged)) {
      merged.selectedAccessory = parsed.selectedAccessory;
    }
    if (typeof parsed.selectedTrail === 'string' && isTrailUnlocked(parsed.selectedTrail, merged)) {
      merged.selectedTrail = parsed.selectedTrail;
    }
    if (typeof parsed.selectedPet === 'string' && isPetUnlocked(parsed.selectedPet, merged)) {
      merged.selectedPet = parsed.selectedPet;
    }
    if (typeof parsed.selectedPaint === 'string' && isPaintUnlocked(parsed.selectedPaint, merged)) {
      merged.selectedPaint = parsed.selectedPaint;
    }
    if (typeof parsed.selectedHat2 === 'string' && isHatUnlocked(parsed.selectedHat2, merged)) {
      merged.selectedHat2 = parsed.selectedHat2;
    }
    if (typeof parsed.selectedAccessory2 === 'string' && isAccessoryUnlocked(parsed.selectedAccessory2, merged)) {
      merged.selectedAccessory2 = parsed.selectedAccessory2;
    }
    if (typeof parsed.selectedPet2 === 'string' && isPetUnlocked(parsed.selectedPet2, merged)) {
      merged.selectedPet2 = parsed.selectedPet2;
    }
    if (typeof parsed.selectedPaint2 === 'string' && isPaintUnlocked(parsed.selectedPaint2, merged)) {
      merged.selectedPaint2 = parsed.selectedPaint2;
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
    const album = Array.isArray(progress.polaroidAlbum)
      ? progress.polaroidAlbum.map((entry, idx) => sanitizePolaroidEntry(entry, idx)).filter(Boolean).slice(0, MAX_POLAROID_ALBUM)
      : [];
    store.setItem(STORAGE_KEY, JSON.stringify({
      selectedHat: progress.selectedHat,
      selectedAccessory: progress.selectedAccessory || 'none',
      selectedTrail: progress.selectedTrail,
      selectedPet: progress.selectedPet || 'none',
      selectedPaint: progress.selectedPaint || 'original',
      selectedHat2: progress.selectedHat2 ?? DEFAULT_P2_LOADOUT.hat,
      selectedAccessory2: progress.selectedAccessory2 ?? DEFAULT_P2_LOADOUT.accessory,
      selectedPet2: progress.selectedPet2 ?? DEFAULT_P2_LOADOUT.pet,
      selectedPaint2: progress.selectedPaint2 ?? DEFAULT_P2_LOADOUT.paint,
      chillMode: Boolean(progress.chillMode),
      maxStageReached: progress.maxStageReached,
      bestScore: progress.bestScore,
      gamesPlayed: progress.gamesPlayed,
      sandboxAllUnlocked: Boolean(progress.sandboxAllUnlocked),
      musicMuted: Boolean(progress.musicMuted),
      bossesDefeated: Array.isArray(progress.bossesDefeated) ? progress.bossesDefeated : [],
      stickersEarned: Array.isArray(progress.stickersEarned) ? progress.stickersEarned : [],
      unlockedDressUps: Array.isArray(progress.unlockedDressUps) ? progress.unlockedDressUps : [],
      polaroidAlbum: album,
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
    for (const pt of PAINTS) {
      if (pt.unlockStage > prevMax && pt.unlockStage <= progress.maxStageReached) {
        newlyUnlocked.push({ kind: 'paint', id: pt.id });
      }
    }
  }
  if (stageIndex >= maxIdx) {
    if (!Array.isArray(progress.stickersEarned)) progress.stickersEarned = [];
    if (!progress.stickersEarned.includes('stage_56_finale')) {
      progress.stickersEarned.push('stage_56_finale');
      newlyUnlocked.push({ kind: 'sticker', id: 'stage_56_finale' });
      changed = true;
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
