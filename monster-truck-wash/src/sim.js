/**
 * Monster Truck Wash & Tune-Up — Pure DOM-free simulation & state machine.
 *
 * Play loop:
 *   arriving -> washing -> tuneup -> celebration -> (next vehicle) arriving ...
 *
 * Zero fail states, zero timers, zero reading required.
 */

import { VEHICLES, VEHICLE_BY_ID } from './vehicles.js';

export const STORAGE_KEY = 'monster_truck_wash_v1';

// Auto-complete wash once >= 90% of mud is scrubbed away so a toddler never hunts for 1 tiny speck
export const CLEAN_COMPLETE_THRESHOLD = 0.9;

export function createSeededRng(seed = 1) {
  let s = (Number(seed) >>> 0) || 1;
  return function nextRandom() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

export function loadProgress(storage) {
  const defaults = { stars: 0, washesCompleted: 0, muted: false };
  if (!storage || typeof storage.getItem !== 'function') return defaults;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      stars: Number.isInteger(parsed.stars) && parsed.stars >= 0 ? parsed.stars : 0,
      washesCompleted:
        Number.isInteger(parsed.washesCompleted) && parsed.washesCompleted >= 0
          ? parsed.washesCompleted
          : 0,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return defaults;
  }
}

export function saveProgress(storage, state) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        stars: state.stars,
        washesCompleted: state.washesCompleted,
        muted: state.muted,
      })
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Generates deterministic organic mud splatters distributed across the vehicle's mudZones.
 */
export function generateMudBlobs(vehicle, rng) {
  const blobs = [];
  let id = 0;
  const tones = ['#5c3d2e', '#6f4e37', '#4a3222', '#7c583c', '#583b27'];

  for (const zone of vehicle.mudZones) {
    // 6-7 overlapping mud blobs per zone gives lush coverage without cluttering perf
    const count = 6;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.6;
      const dist = 0.15 + rng() * 0.68;
      const x = zone.x + Math.cos(angle) * zone.rx * dist;
      const y = zone.y + Math.sin(angle) * zone.ry * dist;
      const baseRadius = 24 + rng() * 22;
      blobs.push({
        id: id++,
        x,
        y,
        r: baseRadius,
        mud: 1.0, // 1 = full mud, 0 = completely clean
        soap: 0.0, // 0..1 foamy suds created by sponge, rinsed sparkling clean by hose
        tone: tones[Math.floor(rng() * tones.length)],
        wobbleSeed: rng() * Math.PI * 2,
      });
    }
    // Center anchor blob so the middle of each zone is visibly muddy
    blobs.push({
      id: id++,
      x: zone.x + (rng() - 0.5) * 14,
      y: zone.y + (rng() - 0.5) * 10,
      r: 32 + rng() * 14,
      mud: 1.0,
      soap: 0.0,
      tone: tones[Math.floor(rng() * tones.length)],
      wobbleSeed: rng() * Math.PI * 2,
    });
  }
  return blobs;
}

export function createTruckWashSim({ seed = 42, storage = null } = {}) {
  const rng = createSeededRng(seed);
  const saved = loadProgress(storage);

  const state = {
    phase: 'washing', // 'arriving' | 'washing' | 'tuneup' | 'celebration'
    vehicleIndex: 0,
    vehicleId: VEHICLES[0].id,
    washTool: 'sponge', // 'sponge' | 'hose'
    mudBlobs: [],
    cleanProgress: 0, // 0..1
    soapLevel: 0, // 0..1
    repairs: [], // { id, x, y, radius, fixed }
    stars: saved.stars,
    washesCompleted: saved.washesCompleted,
    muted: saved.muted,
    hornCount: 0,
    round: 1,
  };

  function persist() {
    saveProgress(storage, state);
  }

  function recalcCleanProgress() {
    if (!state.mudBlobs.length) {
      state.cleanProgress = 1;
      state.soapLevel = 0;
      return;
    }
    let mudSum = 0;
    let soapSum = 0;
    for (const b of state.mudBlobs) {
      mudSum += b.mud;
      soapSum += b.soap;
    }
    const remainingRatio = mudSum / state.mudBlobs.length;
    state.cleanProgress = Math.max(0, Math.min(1, 1 - remainingRatio));
    state.soapLevel = Math.max(0, Math.min(1, soapSum / state.mudBlobs.length));
  }

  function loadVehicle(index, { startArriving = false } = {}) {
    const safeIdx = ((index % VEHICLES.length) + VEHICLES.length) % VEHICLES.length;
    const vehicle = VEHICLES[safeIdx];
    state.vehicleIndex = safeIdx;
    state.vehicleId = vehicle.id;
    state.phase = startArriving ? 'arriving' : 'washing';
    state.washTool = 'sponge';
    state.mudBlobs = generateMudBlobs(vehicle, rng);
    state.repairs = vehicle.repairs.map((r) => ({
      id: r.id,
      x: r.x,
      y: r.y,
      radius: r.radius,
      fixed: false,
    }));
    recalcCleanProgress();
    return getSnapshot();
  }

  function finishArrival() {
    if (state.phase === 'arriving') {
      state.phase = 'washing';
      return true;
    }
    return false;
  }

  function setWashTool(toolId) {
    if (toolId !== 'sponge' && toolId !== 'hose') return false;
    state.washTool = toolId;
    return true;
  }

  /**
   * Applies scrubbing or spraying at logical stage coordinates (x, y).
   * Returns { cleanedAmount, rinsedAmount, touchedCount, washCompleted }.
   */
  function scrubAt(x, y, toolId = state.washTool, radius = 64) {
    if (state.phase !== 'washing') {
      return { cleanedAmount: 0, rinsedAmount: 0, touchedCount: 0, washCompleted: false };
    }

    const activeTool = toolId === 'hose' ? 'hose' : 'sponge';
    const effectiveRadius = activeTool === 'hose' ? radius * 1.15 : radius;

    let cleanedAmount = 0;
    let rinsedAmount = 0;
    let touchedCount = 0;

    for (const blob of state.mudBlobs) {
      const dx = blob.x - x;
      const dy = blob.y - y;
      const dist = Math.hypot(dx, dy);
      const reach = effectiveRadius + blob.r * 0.65;
      if (dist > reach) continue;

      const falloff = Math.max(0.25, 1 - dist / reach);
      touchedCount += 1;

      if (activeTool === 'sponge') {
        if (blob.mud > 0) {
          const delta = Math.min(blob.mud, 0.58 * falloff);
          blob.mud = Math.max(0, blob.mud - delta);
          if (blob.mud < 0.06) blob.mud = 0;
          cleanedAmount += delta;
          // Sponge leaves cheerful bubbly suds that also fade out as it finishes
          blob.soap = Math.min(1, blob.soap + delta * 0.85);
        } else if (blob.soap > 0) {
          // Extra scrubbing gently pops suds too
          const pop = Math.min(blob.soap, 0.25 * falloff);
          blob.soap = Math.max(0, blob.soap - pop);
          rinsedAmount += pop;
        }
      } else {
        // Hose blasts away mud AND rinses soap suds super fast!
        if (blob.mud > 0) {
          const delta = Math.min(blob.mud, 0.52 * falloff);
          blob.mud = Math.max(0, blob.mud - delta);
          if (blob.mud < 0.06) blob.mud = 0;
          cleanedAmount += delta;
        }
        if (blob.soap > 0) {
          const rinse = Math.min(blob.soap, 0.85 * falloff);
          blob.soap = Math.max(0, blob.soap - rinse);
          if (blob.soap < 0.05) blob.soap = 0;
          rinsedAmount += rinse;
        }
      }
    }

    recalcCleanProgress();

    let washCompleted = false;
    if (state.cleanProgress >= CLEAN_COMPLETE_THRESHOLD) {
      // Sparkle-clear any tiny lingering specks so the truck gleams 100% clean
      for (const blob of state.mudBlobs) {
        blob.mud = 0;
        blob.soap = 0;
      }
      state.cleanProgress = 1;
      state.soapLevel = 0;
      state.phase = 'tuneup';
      washCompleted = true;
    }

    return { cleanedAmount, rinsedAmount, touchedCount, washCompleted };
  }

  /**
   * Repairs a broken part by repairId ('tire' | 'headlight' | 'bolt' | 'polish').
   * Zero fail state: tapping an already-fixed tool returns outcome 'already-fixed'.
   */
  function applyRepair(repairId) {
    if (state.phase !== 'tuneup') {
      return { outcome: 'ignored', repairId, allFixed: false, starsAwarded: 0 };
    }
    const target = state.repairs.find((r) => r.id === repairId);
    if (!target) {
      return { outcome: 'ignored', repairId, allFixed: false, starsAwarded: 0 };
    }
    if (target.fixed) {
      return { outcome: 'already-fixed', repairId, allFixed: false, starsAwarded: 0 };
    }

    target.fixed = true;
    const allFixed = state.repairs.every((r) => r.fixed);
    let starsAwarded = 0;
    if (allFixed) {
      state.phase = 'celebration';
      state.stars += 1;
      state.washesCompleted += 1;
      starsAwarded = 1;
      persist();
    }

    return {
      outcome: allFixed ? 'all-fixed' : 'fixed',
      repairId,
      allFixed,
      starsAwarded,
      repair: { ...target },
    };
  }

  /**
   * Finds a repair hotspot near logical stage coordinates (x, y) — lets Gal tap directly on the truck!
   */
  function findRepairAt(x, y, extraMargin = 22) {
    if (state.phase !== 'tuneup') return null;
    let best = null;
    let bestDist = Infinity;
    for (const r of state.repairs) {
      if (r.fixed) continue;
      const d = Math.hypot(r.x - x, r.y - y);
      if (d <= r.radius + extraMargin && d < bestDist) {
        best = r;
        bestDist = d;
      }
    }
    return best ? best.id : null;
  }

  function nextVehicle({ startArriving = true } = {}) {
    state.round += 1;
    return loadVehicle(state.vehicleIndex + 1, { startArriving });
  }

  function selectVehicle(vehicleId, { startArriving = true } = {}) {
    const idx = VEHICLES.findIndex((v) => v.id === vehicleId);
    if (idx === -1) return null;
    return loadVehicle(idx, { startArriving });
  }

  function triggerHorn() {
    state.hornCount += 1;
    return {
      vehicleId: state.vehicleId,
      hornStyle: VEHICLE_BY_ID[state.vehicleId].hornStyle,
      hornCount: state.hornCount,
    };
  }

  function toggleMuted() {
    state.muted = !state.muted;
    persist();
    return state.muted;
  }

  function setMuted(val) {
    state.muted = Boolean(val);
    persist();
    return state.muted;
  }

  function getSnapshot() {
    return {
      phase: state.phase,
      vehicleIndex: state.vehicleIndex,
      vehicleId: state.vehicleId,
      washTool: state.washTool,
      cleanProgress: state.cleanProgress,
      soapLevel: state.soapLevel,
      mudCountRemaining: state.mudBlobs.filter((b) => b.mud > 0.05).length,
      mudBlobs: state.mudBlobs.map((b) => ({
        id: b.id,
        x: b.x,
        y: b.y,
        r: b.r,
        mud: b.mud,
        soap: b.soap,
      })),
      repairs: state.repairs.map((r) => ({ ...r })),
      fixedCount: state.repairs.filter((r) => r.fixed).length,
      totalRepairs: state.repairs.length,
      stars: state.stars,
      washesCompleted: state.washesCompleted,
      muted: state.muted,
      hornCount: state.hornCount,
      round: state.round,
    };
  }

  // Initialize first vehicle
  loadVehicle(0, { startArriving: false });

  return {
    state,
    loadVehicle,
    finishArrival,
    setWashTool,
    scrubAt,
    applyRepair,
    findRepairAt,
    nextVehicle,
    selectVehicle,
    triggerHorn,
    toggleMuted,
    setMuted,
    getSnapshot,
  };
}
