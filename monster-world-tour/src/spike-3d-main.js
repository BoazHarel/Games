import { createSim } from './spike-sim.js';
import { createFpsMeter } from './fps-meter.js';
import { createRenderer3D } from './renderer-3d.js';

const canvas = document.getElementById('game-canvas');
const uiRoot = document.getElementById('ui-root');
const sceneBadge = document.getElementById('scene-badge');
const params = new URLSearchParams(window.location.search);
const initialMode = params.get('mode') || 'auto';

const sim = createSim();
sim.reset(initialMode);

let meter = null;
const renderer = createRenderer3D(canvas, (msg) => {
  if (meter) meter.recordError(msg);
});

meter = createFpsMeter({
  container: uiRoot,
  engineLabel: '3D',
  onMeasureStart: () => {
    sim.reset(initialMode);
    updateModeButtons();
  },
});

const btnAuto = document.getElementById('btn-auto');
const btnGlobe = document.getElementById('btn-globe');
const btnStadium = document.getElementById('btn-stadium');
const btnBoost = document.getElementById('btn-boost');

function updateModeButtons() {
  btnAuto.classList.toggle('active', sim.state.modeSetting === 'auto');
  btnGlobe.classList.toggle('active', sim.state.modeSetting === 'globe');
  btnStadium.classList.toggle('active', sim.state.modeSetting === 'stadium');
}
updateModeButtons();

btnAuto.addEventListener('click', () => {
  sim.reset('auto');
  meter.restart();
  updateModeButtons();
});

btnGlobe.addEventListener('click', () => {
  sim.setMode('globe');
  updateModeButtons();
});

btnStadium.addEventListener('click', () => {
  sim.setMode('stadium');
  updateModeButtons();
});

btnBoost.addEventListener('click', () => {
  sim.triggerBoost();
});

// Pointer drag (spin globe) & tap (boost/fireworks)
let dragging = false;
let moved = false;
let lastX = 0;
let lastY = 0;

canvas.addEventListener('pointerdown', (e) => {
  dragging = true;
  moved = false;
  lastX = e.clientX;
  lastY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  if (Math.hypot(dx, dy) > 4) moved = true;
  if (sim.state.activeScene === 'globe') {
    sim.dragGlobe(dx * 0.45, dy * 0.25);
  }
  lastX = e.clientX;
  lastY = e.clientY;
});

window.addEventListener('pointerup', () => {
  if (dragging && !moved) {
    sim.triggerBoost();
  }
  dragging = false;
});

window.addEventListener('resize', () => {
  renderer.resize();
});

let lastSceneLabel = '';
function frame(nowMs) {
  const stats = renderer.getStats();
  const dtSec = meter.tick(nowMs, stats, sim.state.activeScene);
  sim.step(dtSec);
  renderer.render(sim.state);

  const label = sim.state.activeScene === 'globe'
    ? '3D · 🌍 World Globe'
    : '3D · 🇮🇹 Italy — Monza Mega Bowl';
  if (label !== lastSceneLabel) {
    lastSceneLabel = label;
    sceneBadge.textContent = label;
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
