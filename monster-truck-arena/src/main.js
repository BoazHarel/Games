/**
 * Monster Truck Crush Arena — Entry Point & Input/Loop Wiring.
 * Zero-reading stadium show with touch, pointer, and keyboard controls.
 */

import { TRUCKS, getTruckById, createTruckThumbnailSvg } from './trucks.js';
import {
  MILESTONE_STARS,
  createSim,
  setTruck,
  setInput,
  triggerJumpBoost,
  triggerHonk,
  stepSim,
} from './sim.js';
import { createRenderer } from './renderer.js';
import { createAudio } from './audio.js';

const STORAGE_KEY = 'monster-truck-arena-v1';

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveState(sim, muted) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        stars: sim.stars,
        trophies: sim.trophies,
        truckId: sim.truckId,
        muted: Boolean(muted),
      })
    );
  } catch {
    // ignore storage errors in private browsing
  }
}

function init() {
  const canvas = document.getElementById('arena-canvas');
  const stageWrap = document.getElementById('stage-wrap');
  const starCountEl = document.getElementById('star-count');
  const starBadgeEl = document.getElementById('star-badge');
  const trophyCountEl = document.getElementById('trophy-count');
  const trophyBadgeEl = document.getElementById('trophy-badge');
  const milestonePipsEl = document.getElementById('milestone-pips');
  const btnMute = document.getElementById('btn-mute');
  const btnLeft = document.getElementById('btn-left');
  const btnRight = document.getElementById('btn-right');
  const btnJump = document.getElementById('btn-jump');
  const btnHonk = document.getElementById('btn-honk');
  const pickerInline = document.getElementById('truck-picker-inline');
  const pickerRow = document.getElementById('truck-picker-row');

  const params = new URLSearchParams(window.location.search);
  const seedParam = params.get('seed');
  const seed = seedParam !== null && Number.isFinite(Number(seedParam)) ? Number(seedParam) : 42;

  const saved = loadSavedState();
  const sim = createSim({
    seed,
    truckId: saved.truckId || TRUCKS[0].id,
    stars: saved.stars || 0,
    trophies: saved.trophies || 0,
  });

  const renderer = createRenderer(canvas);
  const audio = createAudio();
  audio.setMuted(Boolean(saved.muted));

  // Build milestone pip dots (visual progress toward next golden trophy)
  const pipEls = [];
  for (let i = 0; i < MILESTONE_STARS; i += 1) {
    const pip = document.createElement('span');
    pip.className = 'milestone-pip';
    milestonePipsEl.appendChild(pip);
    pipEls.push(pip);
  }

  // Build truck picture pickers (inline for desktop/landscape, row for phone portrait)
  const pickButtons = [];
  function populatePicker(container) {
    container.innerHTML = '';
    for (const truck of TRUCKS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'truck-pick-btn';
      btn.dataset.truckId = truck.id;
      btn.setAttribute('aria-label', truck.name);
      btn.setAttribute('title', truck.name);
      btn.innerHTML = createTruckThumbnailSvg(truck);
      btn.addEventListener('click', () => {
        audio.unlock();
        setTruck(sim, truck.id);
        audio.playStarChime(1.08);
        syncUI();
        saveState(sim, audio.isMuted());
      });
      container.appendChild(btn);
      pickButtons.push(btn);
    }
  }
  populatePicker(pickerInline);
  populatePicker(pickerRow);

  let lastDisplayedStars = -1;
  let lastDisplayedTrophies = -1;

  function triggerPop(el) {
    el.classList.remove('is-pop');
    // force reflow
    void el.offsetWidth;
    el.classList.add('is-pop');
  }

  function syncUI() {
    if (sim.stars !== lastDisplayedStars) {
      starCountEl.textContent = String(sim.stars);
      if (lastDisplayedStars !== -1) triggerPop(starBadgeEl);
      lastDisplayedStars = sim.stars;
    }
    if (sim.trophies !== lastDisplayedTrophies) {
      trophyCountEl.textContent = String(sim.trophies);
      if (lastDisplayedTrophies !== -1) triggerPop(trophyBadgeEl);
      lastDisplayedTrophies = sim.trophies;
    }

    const filledPips = sim.stars > 0 && sim.stars % MILESTONE_STARS === 0 && sim.celebrationTimer > 0
      ? MILESTONE_STARS
      : sim.stars % MILESTONE_STARS;
    for (let i = 0; i < pipEls.length; i += 1) {
      pipEls[i].classList.toggle('is-filled', i < filledPips);
    }

    for (const btn of pickButtons) {
      const active = btn.dataset.truckId === sim.truckId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    const muted = audio.isMuted();
    btnMute.classList.toggle('is-muted', muted);
    btnMute.setAttribute('aria-pressed', muted ? 'true' : 'false');
  }

  // Mute toggle
  btnMute.addEventListener('click', () => {
    const next = !audio.isMuted();
    audio.setMuted(next);
    if (!next) {
      audio.unlock();
      audio.playStarChime(1.0);
    }
    syncUI();
    saveState(sim, next);
  });

  // Hold-button helper supporting multi-touch pointer events + mouse clicks
  const activePointers = {
    left: new Set(),
    right: new Set(),
  };

  function bindHoldButton(btn, key) {
    const release = (pointerId) => {
      if (pointerId !== undefined) {
        activePointers[key].delete(pointerId);
      } else {
        activePointers[key].clear();
      }
      const stillHeld = activePointers[key].size > 0;
      setInput(sim, key, stillHeld);
      btn.classList.toggle('is-pressed', stillHeld);
    };

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      audio.unlock();
      activePointers[key].add(e.pointerId);
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic events without capture
      }
      setInput(sim, key, true);
      btn.classList.add('is-pressed');
    });

    btn.addEventListener('pointerup', (e) => {
      release(e.pointerId);
    });

    btn.addEventListener('pointercancel', (e) => {
      release(e.pointerId);
    });

    btn.addEventListener('lostpointercapture', (e) => {
      release(e.pointerId);
    });
  }

  bindHoldButton(btnLeft, 'left');
  bindHoldButton(btnRight, 'right');

  function handleJumpPress(e) {
    if (e) e.preventDefault();
    audio.unlock();
    btnJump.classList.add('is-pressed');
    setTimeout(() => btnJump.classList.remove('is-pressed'), 130);
    if (triggerJumpBoost(sim)) {
      audio.playJumpBoost(false);
    }
  }

  function handleHonkPress(e) {
    if (e) e.preventDefault();
    audio.unlock();
    btnHonk.classList.add('is-pressed');
    setTimeout(() => btnHonk.classList.remove('is-pressed'), 150);
    if (triggerHonk(sim)) {
      const spec = getTruckById(sim.truckId);
      audio.playHonk(spec.hornPitch);
    }
  }

  btnJump.addEventListener('pointerdown', handleJumpPress);
  btnHonk.addEventListener('pointerdown', handleHonkPress);

  // Also support tapping directly on the truck in the canvas to honk/hop!
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    const rect = canvas.getBoundingClientRect();
    const tapX = e.clientX - rect.left;
    const tapY = e.clientY - rect.top;
    // Upper sky taps launch a playful bonus firework; lower taps do a quick jump/honk!
    if (tapY < rect.height * 0.35) {
      if (triggerHonk(sim)) {
        const spec = getTruckById(sim.truckId);
        audio.playHonk(spec.hornPitch);
      }
    } else if (tapX > rect.width * 0.65) {
      if (triggerJumpBoost(sim)) {
        audio.playJumpBoost(false);
      }
    }
  });

  // Keyboard support for desktop players (arrows / WASD / Space / H / 1-5 / M)
  const keysDown = new Set();
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      audio.unlock();
      keysDown.add('left');
      setInput(sim, 'left', true);
      btnLeft.classList.add('is-pressed');
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      audio.unlock();
      keysDown.add('right');
      setInput(sim, 'right', true);
      btnRight.classList.add('is-pressed');
    } else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      e.preventDefault();
      if (!e.repeat) handleJumpPress();
    } else if (e.key === 'h' || e.key === 'H' || e.key === 'Enter') {
      if (!e.repeat) handleHonkPress();
    } else if (e.key === 'm' || e.key === 'M') {
      btnMute.click();
    } else if (e.key >= '1' && e.key <= String(TRUCKS.length)) {
      const idx = Number(e.key) - 1;
      audio.unlock();
      setTruck(sim, TRUCKS[idx].id);
      audio.playStarChime(1.08);
      syncUI();
      saveState(sim, audio.isMuted());
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      keysDown.delete('left');
      if (activePointers.left.size === 0) {
        setInput(sim, 'left', false);
        btnLeft.classList.remove('is-pressed');
      }
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      keysDown.delete('right');
      if (activePointers.right.size === 0) {
        setInput(sim, 'right', false);
        btnRight.classList.remove('is-pressed');
      }
    }
  });

  window.addEventListener('blur', () => {
    activePointers.left.clear();
    activePointers.right.clear();
    keysDown.clear();
    setInput(sim, 'left', false);
    setInput(sim, 'right', false);
    btnLeft.classList.remove('is-pressed');
    btnRight.classList.remove('is-pressed');
  });

  function resizeCanvas() {
    const rect = stageWrap.getBoundingClientRect();
    renderer.resize(rect.width, rect.height);
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  let ready = false;
  let lastTs = performance.now();
  let lastSavedStars = sim.stars;
  let lastSavedTrophies = sim.trophies;

  function processEvents(events) {
    for (const ev of events) {
      if (ev.type === 'crush') {
        audio.playCrush(ev.fromAirSlam);
        audio.playCrowdCheer(0.75);
      } else if (ev.type === 'rampLaunch') {
        audio.playJumpBoost(true);
      } else if (ev.type === 'flip') {
        audio.playFlip();
      } else if (ev.type === 'airStar') {
        audio.playStarChime(1.22);
      } else if (ev.type === 'firework') {
        audio.playFirework();
      } else if (ev.type === 'selfRight') {
        audio.playBoing();
      } else if (ev.type === 'milestone') {
        audio.playMilestoneFanfare();
      }
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;

    const { width, height } = renderer.getSize();
    const aspect = height > 0 ? width / height : 1.6;
    const events = stepSim(sim, dt, aspect);
    processEvents(events);
    audio.updateEngine(Math.abs(sim.truck.vx), sim.truck.boostTimer > 0);
    renderer.render(sim);
    syncUI();

    if (sim.stars !== lastSavedStars || sim.trophies !== lastSavedTrophies) {
      lastSavedStars = sim.stars;
      lastSavedTrophies = sim.trophies;
      saveState(sim, audio.isMuted());
    }

    ready = true;
    requestAnimationFrame(frame);
  }

  syncUI();
  requestAnimationFrame(frame);

  // Test & inspection hook for Playwright E2E checks
  window.__monsterTruckArena = {
    isReady: () => ready,
    getState: () => ({
      truckId: sim.truckId,
      truckCount: TRUCKS.length,
      stars: sim.stars,
      trophies: sim.trophies,
      carsCrushed: sim.carsCrushed,
      flipsCount: sim.flipsCount,
      jumpsCount: sim.jumpsCount,
      honksCount: sim.honksCount,
      celebrationActive: sim.celebrationTimer > 0,
      muted: audio.isMuted(),
      truck: {
        x: Math.round(sim.truck.x),
        y: Math.round(sim.truck.y),
        vx: Math.round(sim.truck.vx),
        vy: Math.round(sim.truck.vy),
        grounded: sim.truck.grounded,
        dir: sim.truck.dir,
      },
      intactCars: sim.junkCars.filter((c) => !c.crushed).length,
      totalCars: sim.junkCars.length,
      fireworksActive: sim.fireworks.length,
      debrisActive: sim.debris.length,
    }),
  };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
