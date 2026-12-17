/**
 * Monster Truck Wash & Tune-Up — Main controller wiring sim, audio, canvas renderer, and touch UI.
 */

import {
  VEHICLES,
  VEHICLE_BY_ID,
  REPAIR_TOOLS,
  renderVehicleIconSvg,
  renderToolIconSvg,
} from './vehicles.js';
import { createTruckWashSim } from './sim.js';
import { createGarageAudio } from './audio.js';
import { createGarageRenderer } from './renderer.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') || '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : Math.floor(Date.now() % 100000);

const sim = createTruckWashSim({ seed, storage: window.localStorage });
const audio = createGarageAudio({ initiallyMuted: sim.state.muted });

const appEl = document.getElementById('app');
const canvas = document.getElementById('garage-canvas');
const renderer = createGarageRenderer(canvas);

const pickerInlineEl = document.getElementById('vehicle-picker-inline');
const pickerRowEl = document.getElementById('vehicle-picker-row');
const starBadgeEl = document.getElementById('star-badge');
const starCountEl = document.getElementById('star-count');
const btnHorn = document.getElementById('btn-horn');
const btnMute = document.getElementById('btn-mute');
const cleanMeterFill = document.getElementById('clean-meter-fill');
const repairPipsEl = document.getElementById('repair-pips');

const dockWashEl = document.getElementById('dock-wash');
const dockTuneupEl = document.getElementById('dock-tuneup');
const dockCelebrateEl = document.getElementById('dock-celebrate');
const btnSponge = document.getElementById('tool-sponge');
const btnHose = document.getElementById('tool-hose');
const btnNextTruck = document.getElementById('btn-next-truck');
const btnCelebrateHorn = document.getElementById('btn-celebrate-horn');

let autoNextTimer = null;
let activePointerId = null;

function clearAutoNextTimer() {
  if (autoNextTimer) {
    clearTimeout(autoNextTimer);
    autoNextTimer = null;
  }
}

function buildVehiclePickers() {
  for (const container of [pickerInlineEl, pickerRowEl]) {
    container.innerHTML = '';
    for (const v of VEHICLES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vehicle-pick-btn';
      btn.dataset.vehicleId = v.id;
      btn.setAttribute('aria-label', v.id.replace('-', ' '));
      btn.innerHTML = renderVehicleIconSvg(v.id);
      btn.addEventListener('click', () => {
        audio.unlock();
        clearAutoNextTimer();
        sim.selectVehicle(v.id, { startArriving: false });
        renderer.triggerRollIn();
        audio.playRollIn(v.hornStyle);
        syncUI();
      });
      container.appendChild(btn);
    }
  }
}

function buildStaticToolIcons() {
  btnSponge.innerHTML = renderToolIconSvg('sponge');
  btnHose.innerHTML = renderToolIconSvg('hose');

  dockTuneupEl.innerHTML = '';
  for (const tool of REPAIR_TOOLS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = `repair-${tool.id}`;
    btn.className = 'tool-btn';
    btn.dataset.repairId = tool.id;
    btn.setAttribute('aria-label', tool.id);
    btn.innerHTML = renderToolIconSvg(tool.id);
    btn.addEventListener('click', () => {
      audio.unlock();
      handleRepairAction(tool.id);
    });
    dockTuneupEl.appendChild(btn);
  }
}

function renderDoneCheckSvg() {
  return `<span class="tool-done-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5 L10 17.5 L19 7" fill="none" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
}

function syncUI() {
  const snap = sim.getSnapshot();
  appEl.dataset.phase = snap.phase;

  // Star counter
  starCountEl.textContent = String(snap.stars);

  // Mute toggle
  btnMute.classList.toggle('is-muted', snap.muted);
  btnMute.setAttribute('aria-pressed', String(snap.muted));

  // Vehicle picker active state
  for (const btn of document.querySelectorAll('.vehicle-pick-btn')) {
    const active = btn.dataset.vehicleId === snap.vehicleId;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }

  // Wash progress bar
  cleanMeterFill.style.width = `${Math.round(snap.cleanProgress * 100)}%`;

  // Wash tool selection
  btnSponge.classList.toggle('is-selected', snap.washTool === 'sponge');
  btnSponge.setAttribute('aria-pressed', String(snap.washTool === 'sponge'));
  btnHose.classList.toggle('is-selected', snap.washTool === 'hose');
  btnHose.setAttribute('aria-pressed', String(snap.washTool === 'hose'));

  // Repair progress pips & tool buttons
  repairPipsEl.innerHTML = snap.repairs
    .map((r) => `<span class="repair-pip${r.fixed ? ' is-fixed' : ''}"></span>`)
    .join('');

  for (const r of snap.repairs) {
    const btn = dockTuneupEl.querySelector(`[data-repair-id="${r.id}"]`);
    if (!btn) continue;
    btn.classList.toggle('is-fixed', r.fixed);
    const existingCheck = btn.querySelector('.tool-done-check');
    if (r.fixed && !existingCheck) {
      btn.insertAdjacentHTML('beforeend', renderDoneCheckSvg());
    } else if (!r.fixed && existingCheck) {
      existingCheck.remove();
    }
  }

  // Dock panel visibility
  dockWashEl.classList.toggle('is-hidden', snap.phase !== 'washing' && snap.phase !== 'arriving');
  dockTuneupEl.classList.toggle('is-hidden', snap.phase !== 'tuneup');
  dockCelebrateEl.classList.toggle('is-hidden', snap.phase !== 'celebration');
}

function popStarBadge() {
  starBadgeEl.classList.remove('is-pop');
  void starBadgeEl.offsetWidth;
  starBadgeEl.classList.add('is-pop');
}

function handleHorn() {
  audio.unlock();
  const res = sim.triggerHorn();
  audio.playHorn(res.hornStyle);
  renderer.triggerHornEffect(VEHICLE_BY_ID[res.vehicleId]);
}

function handleRepairAction(repairId) {
  const res = sim.applyRepair(repairId);
  if (res.outcome === 'fixed' || res.outcome === 'all-fixed') {
    audio.playToolRepair(repairId);
    renderer.triggerRepairAnimation(res.repair);
    syncUI();

    if (res.allFixed) {
      const vehicle = VEHICLE_BY_ID[sim.state.vehicleId];
      popStarBadge();
      renderer.triggerCelebrationBurst(vehicle);
      audio.playCelebration(vehicle.hornStyle);

      // Gentle auto-roll to next vehicle after ~5s if Gal hasn't tapped Next yet
      clearAutoNextTimer();
      autoNextTimer = setTimeout(() => {
        if (sim.state.phase === 'celebration') {
          advanceToNextVehicle();
        }
      }, 5200);
    }
  } else if (res.outcome === 'already-fixed') {
    // Zero fail state: playful bonus chime & bounce!
    audio.playPop(680);
    renderer.triggerBounce(180);
  }
}

function advanceToNextVehicle() {
  clearAutoNextTimer();
  sim.nextVehicle({ startArriving: false });
  const vehicle = VEHICLE_BY_ID[sim.state.vehicleId];
  renderer.triggerRollIn();
  audio.playRollIn(vehicle.hornStyle);
  syncUI();
}

function scrubAtClientPoint(clientX, clientY) {
  const pt = renderer.clientToStage(clientX, clientY);
  renderer.setPointer(true, pt.x, pt.y);

  if (sim.state.phase === 'washing') {
    const res = sim.scrubAt(pt.x, pt.y, sim.state.washTool);
    renderer.spawnScrubParticles(pt.x, pt.y, sim.state.washTool);
    audio.playScrub(sim.state.washTool);

    if (res.washCompleted) {
      audio.playCleanFanfare();
      renderer.spawnSparkleBurst(410, 230, 24, ['#ffd43b', '#4cc9f0', '#ffffff']);
      renderer.triggerBounce(300);
    }
    syncUI();
  }
}

// Pointer handlers on the garage canvas (works seamlessly for touch, stylus, and mouse)
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  activePointerId = e.pointerId;
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // ignore if unsupported
  }

  const pt = renderer.clientToStage(e.clientX, e.clientY);
  renderer.setPointer(true, pt.x, pt.y);

  if (sim.state.phase === 'washing') {
    scrubAtClientPoint(e.clientX, e.clientY);
  } else if (sim.state.phase === 'tuneup') {
    const hitRepairId = sim.findRepairAt(pt.x, pt.y);
    if (hitRepairId) {
      handleRepairAction(hitRepairId);
    } else {
      // Tapping anywhere else on the truck honks joyfully!
      handleHorn();
    }
  } else if (sim.state.phase === 'celebration') {
    handleHorn();
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (activePointerId !== e.pointerId) return;
  e.preventDefault();
  if (sim.state.phase === 'washing') {
    scrubAtClientPoint(e.clientX, e.clientY);
  }
});

function endPointer(e) {
  if (activePointerId !== e.pointerId) return;
  activePointerId = null;
  renderer.setPointer(false);
}

canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

// Tool & Top-bar button wiring
btnSponge.addEventListener('click', () => {
  audio.unlock();
  sim.setWashTool('sponge');
  audio.playPop(540);
  syncUI();
});

btnHose.addEventListener('click', () => {
  audio.unlock();
  sim.setWashTool('hose');
  audio.playPop(680);
  syncUI();
});

btnHorn.addEventListener('click', handleHorn);
btnCelebrateHorn.addEventListener('click', handleHorn);
btnNextTruck.addEventListener('click', () => {
  audio.unlock();
  advanceToNextVehicle();
});

btnMute.addEventListener('click', () => {
  const muted = sim.toggleMuted();
  audio.setMuted(muted);
  if (!muted) {
    audio.unlock();
    audio.playPop(600);
  }
  syncUI();
});

// Initialize UI & first vehicle roll-in
buildVehiclePickers();
buildStaticToolIcons();
syncUI();
renderer.triggerRollIn();

// Animation loop
let lastFrameTime = performance.now();
function frame(now) {
  const dt = (now - lastFrameTime) / 1000;
  lastFrameTime = now;
  renderer.update(dt, sim.state);
  renderer.render(sim.state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Read-only test & inspection hook for automated Playwright browser checks
window.__truckWash = {
  getState: () => sim.getSnapshot(),
  stageToClient: (x, y) => renderer.stageToClient(x, y),
  getView: () => renderer.getView(),
};
