import { createSim } from './spike-sim.js';
import { createFpsMeter } from './fps-meter.js';
import { createRenderer3D } from './renderer-3d.js';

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

// Mount FPS meter BEFORE creating WebGL renderer so creation failures still display a badge.
const meter = createFpsMeter({
  container: uiRoot,
  engineLabel: '3D',
  onMeasureStart: () => {
    sim.reset(currentRunMode);
    updateModeButtons();
  },
});

let fallbackOverlay = null;
function showWebGLFallback(title, detail) {
  if (fallbackOverlay) return;
  fallbackOverlay = document.createElement('div');
  fallbackOverlay.className = 'webgl-fallback';
  fallbackOverlay.setAttribute('role', 'alert');
  fallbackOverlay.innerHTML = `
    <div class="webgl-fallback-card">
      <h2></h2>
      <p></p>
      <div class="webgl-fallback-actions">
        <a id="fallback-2d-link" class="fallback-cta" href="spike-2d.html">🎨 Open 2D Canvas Spike</a>
        <a class="ctrl-btn" href="index.html">📋 Tests</a>
        <a class="ctrl-btn" href="../index.html">← Hub</a>
      </div>
    </div>
  `;
  fallbackOverlay.querySelector('h2').textContent = title;
  fallbackOverlay.querySelector('p').textContent = detail;
  uiRoot.appendChild(fallbackOverlay);
}

let renderer = null;
let rendererStopped = false;

try {
  renderer = createRenderer3D(canvas, (msg) => {
    rendererStopped = true;
    meter.failFatal('FAIL · WEBGL LOST', msg || 'WebGL context lost');
    sceneBadge.textContent = '3D · WebGL Context Lost';
    showWebGLFallback(
      '3D Graphics Interrupted',
      'WebGL context was lost during the test run. Switch to the 2D Canvas fallback or reload to retry.'
    );
  });
} catch (err) {
  rendererStopped = true;
  const msg = err && err.message ? err.message : 'WebGL context unavailable';
  meter.failFatal('FAIL · 3D UNAVAILABLE', msg);
  sceneBadge.textContent = '3D · WebGL Unavailable';
  showWebGLFallback(
    '3D / WebGL Unavailable',
    '3D graphics could not initialize on this browser or device. Use the 2D Canvas fallback to run the 60 fps test.'
  );
}

function switchAndRestart(mode) {
  if (rendererStopped) return;
  currentRunMode = mode;
  sim.reset(mode);
  meter.restart();
  updateModeButtons();
}

btnAuto.addEventListener('click', () => switchAndRestart('auto'));
btnGlobe.addEventListener('click', () => switchAndRestart('globe'));
btnStadium.addEventListener('click', () => switchAndRestart('stadium'));

btnBoost.addEventListener('click', () => {
  if (!rendererStopped) sim.triggerBoost();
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
  if (!dragging || rendererStopped) return;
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
  if (dragging && !moved && !rendererStopped) {
    sim.triggerBoost();
  }
  dragging = false;
});

window.addEventListener('resize', () => {
  if (renderer && !rendererStopped) renderer.resize();
});

let lastSceneLabel = '';
function frame(nowMs) {
  if (rendererStopped || !renderer) return;
  const stats = renderer.getStats();
  const dtSec = meter.tick(nowMs, stats, sim.state.activeScene);
  if (dtSec > 0) {
    sim.step(dtSec);
    renderer.render(sim.state);
  }

  const label = sim.state.activeScene === 'globe'
    ? '3D · 🌍 World Globe'
    : '3D · 🇮🇹 Italy — Monza Mega Bowl';
  if (label !== lastSceneLabel) {
    lastSceneLabel = label;
    sceneBadge.textContent = label;
  }
  requestAnimationFrame(frame);
}

if (!rendererStopped && renderer) {
  requestAnimationFrame(frame);
}
