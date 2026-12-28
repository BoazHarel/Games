/**
 * Chomp Cosmos v12 — Icon-Only Surprise Prize Wheel
 *
 * Pure DOM-free wheel physics, peg-click detection, 8 guaranteed joyful prizes
 * (zero lose or empty slices!), confetti simulation, and prize application.
 * Safe to import in both Node unit tests and browser runtime.
 */

import {
  HATS,
  PETS,
  PET_SIDEKICKS,
  MILESTONE_STICKERS,
  isHatUnlocked,
  isPetUnlocked,
  hasMilestoneSticker,
  awardMilestoneSticker,
  awardDressUpUnlock,
  rollTreasureReward,
  saveProgress,
} from './cosmetics.js';

export const WHEEL_SLICES = [
  {
    id: 'star_shower',
    colorA: '#fde047',
    colorB: '#f59e0b',
    rimColor: '#fff7b0',
    iconKind: 'ui',
    iconId: 'star',
    badgeNum: '+500',
    starsBonus: 500,
  },
  {
    id: 'mega_chomp_bonus',
    colorA: '#fb7185',
    colorB: '#e11d48',
    rimColor: '#ffe4e6',
    iconKind: 'event',
    iconId: 'mega_chomp',
    badgeNum: '⚡',
    starsBonus: 250,
  },
  {
    id: 'sticker_burst',
    colorA: '#c084fc',
    colorB: '#7c3aed',
    rimColor: '#f3e8ff',
    iconKind: 'sticker',
    iconId: 'duck_parade',
    badgeNum: '★',
    starsBonus: 350,
  },
  {
    id: 'silly_hat_party',
    colorA: '#38bdf8',
    colorB: '#0284c7',
    rimColor: '#e0f2fe',
    iconKind: 'hat',
    iconId: 'propeller',
    badgeNum: '🎩',
    starsBonus: 250,
  },
  {
    id: 'pet_parade',
    colorA: '#4ade80',
    colorB: '#059669',
    rimColor: '#dcfce7',
    iconKind: 'pet',
    iconId: 'tiny_truck',
    badgeNum: '♥',
    starsBonus: 250,
  },
  {
    id: 'disco_bonus',
    colorA: '#f472b6',
    colorB: '#db2777',
    rimColor: '#fce7f3',
    iconKind: 'sticker',
    iconId: 'disco_party',
    badgeNum: '♫',
    starsBonus: 300,
  },
  {
    id: 'rainbow_fever',
    colorA: '#22d3ee',
    colorB: '#2563eb',
    rimColor: '#cffafe',
    iconKind: 'event',
    iconId: 'rainbow_rush',
    badgeNum: '×2',
    starsBonus: 350,
  },
  {
    id: 'treasure_jackpot',
    colorA: '#fb923c',
    colorB: '#ea580c',
    rimColor: '#ffedd5',
    iconKind: 'ui',
    iconId: 'toybox',
    badgeNum: '+750',
    starsBonus: 750,
  },
];

export const WHEEL_SLICE_COUNT = WHEEL_SLICES.length;
export const SLICE_ARC = (Math.PI * 2) / WHEEL_SLICE_COUNT;
const TAU = Math.PI * 2;

export function normalizeAngle(rad) {
  let a = rad % TAU;
  if (a < 0) a += TAU;
  return a;
}

/**
 * The top pointer sits at -Math.PI / 2 (12 o'clock).
 * Slice i spans [angle + i * SLICE_ARC, angle + (i + 1) * SLICE_ARC].
 */
export function getWheelSliceIndexAtAngle(angle) {
  const pointerAngle = -Math.PI / 2;
  const rel = normalizeAngle(pointerAngle - angle);
  return Math.floor(rel / SLICE_ARC) % WHEEL_SLICE_COUNT;
}

export function getWheelSliceAtAngle(angle) {
  return WHEEL_SLICES[getWheelSliceIndexAtAngle(angle)];
}

export function createPrizeWheelState() {
  return {
    angle: SLICE_ARC * 0.5, // Start cleanly centered on a slice
    angularVelocity: 0,
    spinning: false,
    spinCount: 0,
    lastPegIndex: 0,
    flapperAngle: 0,
    flapperVel: 0,
    celebrating: false,
    celebrateTimer: 0,
    lastPrize: null,
    lastOutcome: null,
    confetti: [],
    lightsPhase: 0,
  };
}

/**
 * Start spinning the prize wheel with realistic angular velocity.
 * Optional targetSliceIndex makes deterministic testing 100% reliable!
 */
export function startWheelSpin(wheel, { rng = Math.random, targetSliceIndex = null } = {}) {
  if (!wheel || wheel.spinning) return false;
  wheel.spinning = true;
  wheel.celebrating = false;
  wheel.celebrateTimer = 0;
  wheel.lastPrize = null;
  wheel.lastOutcome = null;
  wheel.confetti = [];
  wheel.spinCount += 1;

  if (Number.isInteger(targetSliceIndex) && targetSliceIndex >= 0 && targetSliceIndex < WHEEL_SLICE_COUNT) {
    // Compute exact velocity so friction decay stops cleanly inside targetSliceIndex!
    // Friction model: v(t) decays smoothly via damping = 1.65 / s and min stop threshold 0.14 rad/s.
    // Total travel distance is approximately (v0 - vStop) / damping + tiny tail.
    const desiredCenterAngle = normalizeAngle(-Math.PI / 2 - (targetSliceIndex + 0.5) * SLICE_ARC);
    const currentNorm = normalizeAngle(wheel.angle);
    let delta = desiredCenterAngle - currentNorm;
    if (delta < 0) delta += TAU;
    const totalTravel = TAU * 4 + delta; // 4 full joyous spins + exact landing offset
    wheel._targetStopAngle = wheel.angle + totalTravel;
    wheel._guided = true;
    wheel.angularVelocity = Math.max(13.5, totalTravel * 0.72);
  } else {
    wheel._guided = false;
    wheel._targetStopAngle = null;
    wheel.angularVelocity = 15.5 + rng() * 8.5;
  }

  wheel.lastPegIndex = Math.floor(normalizeAngle(-Math.PI / 2 - wheel.angle) / SLICE_ARC);
  return true;
}

export function spawnWheelConfetti(wheel, count = 88, rng = Math.random) {
  const palette = ['#fde047', '#38f8ff', '#ff52d9', '#4ade80', '#fb923c', '#c084fc', '#ffffff', '#fb7185'];
  const shapes = ['rect', 'circle', 'star', 'heart'];
  for (let i = 0; i < count; i++) {
    const a = rng() * TAU;
    const spd = 160 + rng() * 380;
    const startR = 12 + rng() * 68;
    wheel.confetti.push({
      x: Math.cos(a) * startR,
      y: Math.sin(a) * startR - 14,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 95 - rng() * 115,
      r: 5.5 + rng() * 6.5,
      rot: rng() * TAU,
      vrot: (rng() - 0.5) * 12,
      color: palette[Math.floor(rng() * palette.length) % palette.length],
      shape: shapes[Math.floor(rng() * shapes.length) % shapes.length],
      life: 1.6 + rng() * 1.4,
      maxLife: 3.0,
    });
  }
}

/**
 * Advance prize wheel physics by dt seconds.
 * Returns array of audio/UI events: { type: 'wheel_peg' } or { type: 'wheel_win', slice, sliceIndex }.
 */
export function stepPrizeWheel(wheel, dt, { rng = Math.random } = {}) {
  const events = [];
  if (!wheel) return events;
  const stepDt = Math.min(0.05, Math.max(0.001, dt));
  wheel.lightsPhase = (wheel.lightsPhase || 0) + stepDt * (wheel.spinning ? 9.5 : 3.2);

  if (wheel.spinning) {
    if (wheel._guided && typeof wheel._targetStopAngle === 'number') {
      const remaining = wheel._targetStopAngle - wheel.angle;
      if (remaining <= 0.012) {
        wheel.angle = wheel._targetStopAngle;
        wheel.angularVelocity = 0;
      } else {
        // Smooth ease-out angular velocity proportional to remaining distance
        const v = Math.min(22, Math.max(0.32, remaining * 1.42));
        wheel.angularVelocity = v;
        wheel.angle += Math.min(remaining, v * stepDt);
      }
    } else {
      wheel.angle += wheel.angularVelocity * stepDt;
      // Exponential smooth drag + gentle peg resistance near the end
      const drag = wheel.angularVelocity < 2.5 ? 1.95 : 1.38;
      wheel.angularVelocity *= Math.exp(-drag * stepDt);
      if (wheel.angularVelocity < 0.14) {
        wheel.angularVelocity = 0;
      }
    }

    // Wooden-peg boundary click detection at the 12 o'clock pointer!
    const pegIndex = Math.floor(normalizeAngle(-Math.PI / 2 - wheel.angle) / SLICE_ARC);
    if (pegIndex !== wheel.lastPegIndex) {
      wheel.lastPegIndex = pegIndex;
      wheel.flapperAngle = -0.58;
      wheel.flapperVel = 6.5;
      events.push({
        type: 'wheel_peg',
        speed: Math.min(1, wheel.angularVelocity / 18),
        pegIndex,
      });
    }

    if (wheel.angularVelocity <= 0) {
      wheel.spinning = false;
      wheel._guided = false;
      wheel._targetStopAngle = null;
      const sliceIndex = getWheelSliceIndexAtAngle(wheel.angle);
      const slice = WHEEL_SLICES[sliceIndex];
      wheel.lastPrize = slice;
      wheel.celebrating = true;
      wheel.celebrateTimer = 3.6;
      spawnWheelConfetti(wheel, 78, rng);
      events.push({
        type: 'wheel_win',
        slice,
        sliceIndex,
      });
    }
  }

  // Spring physics for the top wooden pointer flapper
  const springForce = -wheel.flapperAngle * 95 - wheel.flapperVel * 11;
  wheel.flapperVel += springForce * stepDt;
  wheel.flapperAngle += wheel.flapperVel * stepDt;
  if (Math.abs(wheel.flapperAngle) < 0.004 && Math.abs(wheel.flapperVel) < 0.02) {
    wheel.flapperAngle = 0;
    wheel.flapperVel = 0;
  }

  if (wheel.celebrateTimer > 0) {
    wheel.celebrateTimer = Math.max(0, wheel.celebrateTimer - stepDt);
    if (wheel.celebrateTimer === 0) {
      wheel.celebrating = false;
    }
  }

  // Step confetti fireworks particles
  for (let i = wheel.confetti.length - 1; i >= 0; i--) {
    const c = wheel.confetti[i];
    c.x += c.vx * stepDt;
    c.y += c.vy * stepDt;
    c.vy += 320 * stepDt; // joyful gravity flutter
    c.vx *= Math.exp(-1.1 * stepDt);
    c.rot += c.vrot * stepDt;
    c.life -= stepDt;
    if (c.life <= 0) {
      wheel.confetti.splice(i, 1);
    }
  }

  return events;
}

/**
 * Apply a won prize slice to game state & persistent progress.
 * Guaranteed joyful reward on EVERY slice, and NEVER inflates player.targetSize
 * so Boaz's longer stage pacing stays 100% intact!
 */
export function applyWheelPrize(slice, {
  state = null,
  progress = null,
  rng = Math.random,
  storage = null,
  callbacks = {},
} = {}) {
  const prize = slice || WHEEL_SLICES[0];
  const outcome = {
    sliceId: prize.id,
    starsAwarded: prize.starsBonus || 250,
    rewardKind: prize.iconKind,
    rewardId: prize.iconId,
    badgeNum: prize.badgeNum,
    unlockedItem: null,
    equippedHat: null,
    equippedPet: null,
    bonusQueued: null,
    isHappyWin: true,
  };

  if (state) {
    state.score = (state.score || 0) + outcome.starsAwarded;
    if (progress && state.score > (progress.bestScore || 0)) {
      progress.bestScore = Math.round(state.score);
    }
  } else if (progress) {
    progress.bestScore = Math.max(progress.bestScore || 0, (progress.bestScore || 0) + outcome.starsAwarded);
  }

  const isPlaying = state && state.phase === 'playing';

  switch (prize.id) {
    case 'star_shower': {
      outcome.rewardKind = 'ui';
      outcome.rewardId = 'star';
      outcome.badgeNum = `+${outcome.starsAwarded}`;
      if (isPlaying && callbacks.spawnStarShower) {
        callbacks.spawnStarShower(state);
      }
      break;
    }

    case 'mega_chomp_bonus': {
      outcome.rewardKind = 'event';
      outcome.rewardId = 'mega_chomp';
      if (isPlaying && callbacks.triggerMegaChomp) {
        callbacks.triggerMegaChomp(state, 6.0);
        outcome.bonusQueued = 'mega_chomp_active';
      } else if (state) {
        state.pendingWheelBonus = 'mega_chomp';
        outcome.bonusQueued = 'mega_chomp';
      }
      break;
    }

    case 'sticker_burst': {
      let granted = null;
      if (progress) {
        const unearned = MILESTONE_STICKERS.filter(
          (s) => s.id !== 'stage_56_finale' && !hasMilestoneSticker(progress, s.id)
        );
        if (unearned.length > 0) {
          const pick = unearned[Math.floor(rng() * unearned.length) % unearned.length];
          awardMilestoneSticker(progress, pick.id, storage);
          granted = { kind: 'sticker', id: pick.id };
        } else {
          granted = rollTreasureReward(progress, rng, { forceReward: true, storage });
        }
      }
      if (granted) {
        outcome.unlockedItem = granted;
        outcome.rewardKind = granted.kind;
        outcome.rewardId = granted.id;
      } else {
        // Already owns everything -> extra joyful bonus star shower!
        outcome.starsAwarded += 250;
        if (state) state.score += 250;
        outcome.badgeNum = `+${outcome.starsAwarded}`;
        outcome.rewardKind = 'sticker';
        outcome.rewardId = 'duck_parade';
      }
      break;
    }

    case 'silly_hat_party': {
      const funHats = HATS.filter((h) => h.id !== 'none');
      let pickHat = funHats[Math.floor(rng() * funHats.length) % funHats.length];
      if (progress) {
        const locked = funHats.filter((h) => !isHatUnlocked(h.id, { ...progress, sandboxAllUnlocked: false }));
        if (locked.length > 0) {
          pickHat = locked[Math.floor(rng() * locked.length) % locked.length];
          awardDressUpUnlock(progress, 'hat', pickHat.id, storage);
          outcome.unlockedItem = { kind: 'hat', id: pickHat.id };
        }
        progress.selectedHat = pickHat.id;
      }
      if (state) state.selectedHat = pickHat.id;
      outcome.equippedHat = pickHat.id;
      outcome.rewardKind = 'hat';
      outcome.rewardId = pickHat.id;
      break;
    }

    case 'pet_parade': {
      let pool = PET_SIDEKICKS;
      if (progress) {
        const unlockedPets = PET_SIDEKICKS.filter((p) => isPetUnlocked(p.id, progress));
        if (unlockedPets.length > 0) pool = unlockedPets;
      }
      const curPet = state?.selectedPet || progress?.selectedPet || 'none';
      const others = pool.filter((p) => p.id !== curPet);
      const pickPool = others.length > 0 ? others : pool;
      const pickPet = pickPool[Math.floor(rng() * pickPool.length) % pickPool.length] || PETS[1];
      if (progress) progress.selectedPet = pickPet.id;
      if (state) {
        state.selectedPet = pickPet.id;
        if (callbacks.syncPlayerPets) callbacks.syncPlayerPets(state);
      }
      outcome.equippedPet = pickPet.id;
      outcome.rewardKind = 'pet';
      outcome.rewardId = pickPet.id;
      break;
    }

    case 'disco_bonus': {
      outcome.rewardKind = 'sticker';
      outcome.rewardId = 'disco_party';
      if (isPlaying && callbacks.triggerDiscoParty) {
        callbacks.triggerDiscoParty(state, 8.0);
        outcome.bonusQueued = 'disco_active';
      } else if (state) {
        state.pendingWheelBonus = 'disco_party';
        outcome.bonusQueued = 'disco_party';
      }
      break;
    }

    case 'rainbow_fever': {
      outcome.rewardKind = 'event';
      outcome.rewardId = 'rainbow_rush';
      if (isPlaying && callbacks.triggerFever) {
        callbacks.triggerFever(state, 6.5);
        outcome.bonusQueued = 'fever_active';
      } else if (state) {
        state.pendingWheelBonus = 'rainbow_fever';
        outcome.bonusQueued = 'rainbow_fever';
      }
      break;
    }

    case 'treasure_jackpot': {
      let granted = null;
      if (progress) {
        granted = rollTreasureReward(progress, rng, { forceReward: true, storage });
      }
      if (granted) {
        outcome.unlockedItem = granted;
        outcome.rewardKind = granted.kind;
        outcome.rewardId = granted.id;
      } else {
        outcome.rewardKind = 'ui';
        outcome.rewardId = 'toybox';
      }
      outcome.badgeNum = `+${outcome.starsAwarded}`;
      if (isPlaying && callbacks.spawnStarShower) {
        callbacks.spawnStarShower(state);
      }
      break;
    }

    default:
      break;
  }

  if (progress) {
    saveProgress(progress, storage);
  }
  return outcome;
}
