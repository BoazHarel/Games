import { createSim } from './spike-sim.js';
import { createFpsMeter } from './fps-meter.js';
import { createRenderer2D } from './renderer-2d.js';

const canvas = document.getElementById('game-canvas');
const uiRoot = document.getElementById('ui-root');
const sceneBadge = document.getElementById('scene-badge');
const params = new URLSearchParams(window.location.search);
const initialMode = params.get('mode') || 'auto';
let currentRunMode = initialMode;

const sim = createSim();
sim.reset(currentRunMode);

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

const renderer = createRenderer2D(canvas);
const meter = createFpsMeter({
  container: uiRoot,
  engineLabel: '2D',
  onMeasureStart: () => {
    sim.reset(currentRunMode);
    updateModeButtons();
  },
});

function switchAndRestart(mode) {
  currentRunMode = mode;
  sim.reset(mode);
  meter.restart();
  updateModeButtons();
}

btnAuto.addEventListener('click', () => switchAndRestart('auto'));
btnGlobe.addEventListener('click', () => switchAndRestart('globe'));
btnStadium.addEventListener('click', () => switchAndRestart('stadium'));

btnBoost.addEventListener('click', () => {
  sim.triggerBoost();
});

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
    sim.dragGlobe(-dx * 0.45, dy * 0.25);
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
  if (dtSec > 0) {
    sim.step(dtSec);
    renderer.render(sim.state);
  }

  const label = sim.state.activeScene === 'globe'
    ? '2D · 🌍 World Globe'
    : '2D · 🇮🇹 Italy — Monza Mega Bowl';
  if (label !== lastSceneLabel) {
    lastSceneLabel = label;
    sceneBadge.textContent = label;
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
