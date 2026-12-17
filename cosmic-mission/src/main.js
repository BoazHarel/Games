/**
 * Cosmic Mission — Main entry point.
 * Connects interactive Canvas starfield, starship flight & scanner beam,
 * Mission / Free Explore HUD, Discovery Fact Card, Space Passport, and Web Audio.
 */

import { BODIES, BODY_BY_ID } from './data.js';
import { createCosmicMissionSim } from './sim.js';
import { createAudioEngine } from './audio.js';
import {
  computeBodyLayout,
  createStarfield,
  drawBackground,
  drawBodyBadgeOverlay,
  drawBodyIllustration,
  drawParticles,
  drawScannerBeam,
  drawStarship,
} from './renderer.js';

const params = new URLSearchParams(window.location.search);
const seedParam = params.get('seed');
const seed = seedParam !== null && !Number.isNaN(Number(seedParam)) ? Number(seedParam) : Date.now();

const sim = createCosmicMissionSim({
  seed,
  storage: window.localStorage,
  bodies: BODIES,
});

const audio = createAudioEngine(() => sim.state.muted);

// DOM references
const canvas = document.getElementById('space-canvas');
const ctx = canvas.getContext('2d');
const stageWrap = canvas.parentElement;

const btnModeMission = document.getElementById('btn-mode-mission');
const btnModeExplore = document.getElementById('btn-mode-explore');
const btnPassport = document.getElementById('btn-passport');
const passportCountEl = document.getElementById('passport-count');
const btnMute = document.getElementById('btn-mute');

const missionBadgeEl = document.getElementById('mission-badge');
const missionClueEl = document.getElementById('mission-clue');
const missionHintEl = document.getElementById('mission-hint');
const btnHint = document.getElementById('btn-hint');

const nudgeBanner = document.getElementById('nudge-banner');
const nudgeTextEl = document.getElementById('nudge-text');
const btnNudgeClose = document.getElementById('btn-nudge-close');

const factModal = document.getElementById('fact-modal');
const factCanvas = document.getElementById('fact-canvas');
const factCtx = factCanvas.getContext('2d');
const factRibbonEl = document.getElementById('fact-ribbon');
const factCategoryEl = document.getElementById('fact-category');
const factNameEl = document.getElementById('fact-name');
const factTextEl = document.getElementById('fact-text');
const factAllDoneEl = document.getElementById('fact-all-done');
const btnFactContinue = document.getElementById('btn-fact-continue');
const btnFactPassport = document.getElementById('btn-fact-passport');

const passportModal = document.getElementById('passport-modal');
const btnPassportClose = document.getElementById('btn-passport-close');
const passportProgressText = document.getElementById('passport-progress-text');
const passportProgressFill = document.getElementById('passport-progress-fill');
const passportGrid = document.getElementById('passport-grid');

// Canvas & animation state
const stars = createStarfield(150);
let stageW = 800;
let stageH = 500;
let dpr = 1;
let layout = [];
let hoveredBodyId = null;
let animTime = 0;
let lastFrameMs = performance.now();

const particles = [];

const ship = {
  x: 0,
  y: 0,
  angle: -0.35,
  initialized: false,
  phase: 'idle', // 'idle' | 'flying' | 'scanning'
  targetId: null,
  startX: 0,
  startY: 0,
  ctrlX: 0,
  ctrlY: 0,
  destX: 0,
  destY: 0,
  flightT: 0,
  flightDur: 0.5,
  scanT: 0,
  scanDur: 0.34,
};

function getLayoutItem(id) {
  return layout.find((item) => item.id === id) || layout[0];
}

function computeParkPosition(item) {
  // Park beside the body toward stage center so the starship stays comfortably on-screen
  const dirX = item.x > stageW * 0.5 ? -1 : 1;
  const dirY = item.y > stageH * 0.5 ? -0.55 : 0.45;
  const offset = item.r + Math.max(22, Math.min(34, stageW * 0.032));
  const len = Math.hypot(dirX, dirY) || 1;
  const px = Math.max(22, Math.min(stageW - 22, item.x + (dirX / len) * offset));
  const py = Math.max(22, Math.min(stageH - 22, item.y + (dirY / len) * offset));
  return { x: px, y: py };
}

function resizeCanvas() {
  const rect = stageWrap.getBoundingClientRect();
  stageW = Math.max(240, Math.round(rect.width));
  stageH = Math.max(180, Math.round(rect.height));
  dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.round(stageW * dpr);
  canvas.height = Math.round(stageH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  layout = computeBodyLayout(BODIES, stageW, stageH);

  if (!ship.initialized || ship.phase === 'idle') {
    const anchor = getLayoutItem(sim.state.shipBodyId);
    if (anchor) {
      const park = computeParkPosition(anchor);
      ship.x = park.x;
      ship.y = park.y;
      ship.angle = Math.atan2(anchor.y - ship.y, anchor.x - ship.x);
      ship.initialized = true;
    }
  } else if (ship.targetId) {
    const targetItem = getLayoutItem(ship.targetId);
    if (targetItem) {
      const park = computeParkPosition(targetItem);
      ship.destX = park.x;
      ship.destY = park.y;
    }
  }
}

function spawnThrusterParticle(x, y, angle) {
  const backX = x - Math.cos(angle) * 14;
  const backY = y - Math.sin(angle) * 14;
  const spread = (Math.random() - 0.5) * 0.6;
  const speed = 18 + Math.random() * 28;
  const colors = ['#5ceeff', '#9ff6ff', '#ffd84d', '#ff9640'];
  particles.push({
    kind: 'dot',
    x: backX + (Math.random() - 0.5) * 3,
    y: backY + (Math.random() - 0.5) * 3,
    vx: -Math.cos(angle + spread) * speed,
    vy: -Math.sin(angle + spread) * speed,
    size: 2.2 + Math.random() * 2.4,
    color: colors[Math.floor(Math.random() * colors.length)],
    life: 0.36 + Math.random() * 0.22,
    maxLife: 0.58,
  });
}

function spawnCelebrationBurst(cx, cy, count = 24) {
  const colors = ['#ffd84d', '#5ceeff', '#52f2b8', '#ff80d5', '#ffffff', '#ff9a52'];
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
    const speed = 42 + Math.random() * 98;
    particles.push({
      kind: i % 2 === 0 ? 'star' : 'dot',
      x: cx,
      y: cy,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      size: i % 2 === 0 ? 5.5 + Math.random() * 4.5 : 2.6 + Math.random() * 2.4,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 6,
      color: colors[i % colors.length],
      life: 0.72 + Math.random() * 0.45,
      maxLife: 1.15,
    });
  }
}

function launchFlightTo(bodyId) {
  const item = getLayoutItem(bodyId);
  if (!item) return;

  hideNudge();
  hideFactModal();

  const park = computeParkPosition(item);
  const dist = Math.hypot(park.x - ship.x, park.y - ship.y);

  // Subtle curved arc for a graceful swooping flight path
  const midX = (ship.x + park.x) * 0.5;
  const midY = (ship.y + park.y) * 0.5;
  const dx = park.x - ship.x;
  const dy = park.y - ship.y;
  const norm = Math.hypot(dx, dy) || 1;
  const bend = Math.min(54, dist * 0.22) * (midY > stageH * 0.5 ? -1 : 1);

  ship.phase = 'flying';
  ship.targetId = bodyId;
  ship.startX = ship.x;
  ship.startY = ship.y;
  ship.destX = park.x;
  ship.destY = park.y;
  ship.ctrlX = Math.max(20, Math.min(stageW - 20, midX + (-dy / norm) * bend));
  ship.ctrlY = Math.max(20, Math.min(stageH - 20, midY + (dx / norm) * bend));
  ship.flightT = 0;
  ship.flightDur = dist < 16 ? 0.12 : Math.max(0.36, Math.min(0.58, 0.28 + dist / 1450));
  ship.scanT = 0;

  audio.playThruster();
}

function finishScan(bodyId) {
  const result = sim.scanBody(bodyId);
  if (!result) return;

  const body = BODY_BY_ID[bodyId];
  const item = getLayoutItem(bodyId);

  syncHud();

  if (result.outcome === 'mission-hit') {
    if (item) spawnCelebrationBurst(item.x, item.y, 28);
    audio.playCelebration();
    showFactModal(body, result);
  } else if (result.outcome === 'explore-scan') {
    if (result.isNewStamp && item) {
      spawnCelebrationBurst(item.x, item.y, 20);
      audio.playStamp();
    } else {
      audio.playClick();
    }
    showFactModal(body, result);
  } else if (result.outcome === 'mission-nudge') {
    audio.playRetry();
    showNudge(body);
  }
}

function showNudge(scannedBody) {
  const target = sim.getCurrentTarget();
  nudgeTextEl.textContent = `You scanned ${scannedBody.name} (${scannedBody.category})! Nice try — keep searching for: ${target.clue}`;
  nudgeBanner.classList.remove('hidden');
}

function hideNudge() {
  nudgeBanner.classList.add('hidden');
}

function drawFactIllustration(body) {
  const size = 160;
  factCanvas.width = size * 2;
  factCanvas.height = size * 2;
  factCtx.setTransform(2, 0, 0, 2, 0, 0);
  factCtx.clearRect(0, 0, size, size);
  const drawR = body.id === 'saturn' || body.id === 'black-hole' ? 38 : 46;
  drawBodyIllustration(factCtx, body, size / 2, size / 2, drawR, animTime);
}

function showFactModal(body, result) {
  drawFactIllustration(body);

  if (result.outcome === 'mission-hit') {
    factRibbonEl.textContent = result.isNewStamp
      ? '★ MISSION COMPLETE! NEW STAMP!'
      : '★ MISSION COMPLETE!';
    factRibbonEl.classList.remove('is-returning');
    btnFactContinue.textContent = 'Next Mission 🚀';
  } else if (result.isNewStamp) {
    factRibbonEl.textContent = '★ NEW PASSPORT STAMP!';
    factRibbonEl.classList.remove('is-returning');
    btnFactContinue.textContent = 'Keep Exploring ✨';
  } else {
    factRibbonEl.textContent = '✓ STAMPED IN PASSPORT';
    factRibbonEl.classList.add('is-returning');
    btnFactContinue.textContent = 'Keep Exploring ✨';
  }

  factCategoryEl.textContent = body.category;
  factNameEl.textContent = body.name;
  factTextEl.textContent = body.funFact;
  factAllDoneEl.classList.toggle('hidden', !result.completedAll);

  factModal.classList.remove('hidden');
}

function hideFactModal() {
  factModal.classList.add('hidden');
}

function renderPassport() {
  const snap = sim.getSnapshot();
  const stampedSet = new Set(snap.stampedIds);
  const { stampedCount, totalCount, percent } = snap.progress;

  passportProgressText.textContent = `${stampedCount} / ${totalCount} Stamped`;
  passportProgressFill.style.width = `${percent}%`;

  passportGrid.innerHTML = '';

  // Show collected stamps first (newest first), followed by uncharted bodies in cosmic order
  const stampedOrder = [...snap.stampedIds].reverse();
  const orderedBodies = [
    ...stampedOrder.map((id) => BODY_BY_ID[id]).filter(Boolean),
    ...BODIES.filter((b) => !stampedSet.has(b.id)),
  ];

  for (const body of orderedBodies) {
    const isStamped = stampedSet.has(body.id);
    const card = document.createElement('article');
    card.className = `stamp-card${isStamped ? ' is-stamped' : ''}`;
    card.dataset.bodyId = body.id;

    if (isStamped) {
      const seal = document.createElement('span');
      seal.className = 'stamp-seal';
      seal.textContent = '★ STAMPED';
      card.appendChild(seal);
    }

    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.className = 'stamp-canvas';
    badgeCanvas.width = 144;
    badgeCanvas.height = 144;
    badgeCanvas.setAttribute('aria-hidden', 'true');
    const bctx = badgeCanvas.getContext('2d');
    bctx.setTransform(2, 0, 0, 2, 0, 0);
    const drawR = !isStamped
      ? 23
      : body.id === 'saturn' || body.id === 'black-hole'
        ? 19
        : 23;
    drawBodyIllustration(bctx, body, 36, 36, drawR, 0, { silhouette: !isStamped });
    card.appendChild(badgeCanvas);

    const nameEl = document.createElement('h2');
    nameEl.className = 'stamp-name';
    nameEl.textContent = isStamped ? body.name : 'Uncharted';
    card.appendChild(nameEl);

    const catEl = document.createElement('div');
    catEl.className = 'stamp-cat';
    catEl.textContent = body.category;
    card.appendChild(catEl);

    const copyEl = document.createElement('p');
    if (isStamped) {
      copyEl.className = 'stamp-fact';
      copyEl.textContent = body.funFact;
      card.title = `Fly to ${body.name}`;
      card.addEventListener('click', () => {
        closePassport();
        launchFlightTo(body.id);
      });
    } else {
      copyEl.className = 'stamp-locked-hint';
      copyEl.textContent = 'Scan in space to unlock this stamp!';
    }
    card.appendChild(copyEl);

    passportGrid.appendChild(card);
  }
}

function openPassport() {
  sim.setPassportOpen(true);
  renderPassport();
  passportModal.classList.remove('hidden');
}

function closePassport() {
  sim.setPassportOpen(false);
  passportModal.classList.add('hidden');
}

function syncHud() {
  const snap = sim.getSnapshot();
  const isMission = snap.mode === 'mission';

  btnModeMission.classList.toggle('is-active', isMission);
  btnModeMission.setAttribute('aria-pressed', String(isMission));
  btnModeExplore.classList.toggle('is-active', !isMission);
  btnModeExplore.setAttribute('aria-pressed', String(!isMission));

  passportCountEl.textContent = `${snap.progress.stampedCount}/${snap.progress.totalCount}`;

  const iconOn = btnMute.querySelector('.icon-sound-on');
  const iconOff = btnMute.querySelector('.icon-sound-off');
  if (iconOn && iconOff) {
    iconOn.classList.toggle('hidden', snap.muted);
    iconOff.classList.toggle('hidden', !snap.muted);
  }
  btnMute.setAttribute('aria-label', snap.muted ? 'Unmute sound' : 'Mute sound');
  btnMute.setAttribute('aria-pressed', String(snap.muted));

  if (isMission) {
    missionBadgeEl.textContent = '🎯 Mission';
    missionBadgeEl.classList.remove('is-explore');
    missionClueEl.textContent = snap.currentTarget.clue;
    btnHint.classList.remove('hidden');
    btnHint.classList.toggle('is-active', snap.hintShown);
    if (snap.hintShown) {
      missionHintEl.textContent = `💡 Hint: ${snap.currentTarget.hint}`;
      missionHintEl.classList.remove('hidden');
    } else {
      missionHintEl.classList.add('hidden');
    }
  } else {
    missionBadgeEl.textContent = '🔭 Explore';
    missionBadgeEl.classList.add('is-explore');
    missionClueEl.textContent = 'Tap any star, planet, moon, or nebula to scan and collect its stamp!';
    missionHintEl.classList.add('hidden');
    btnHint.classList.add('hidden');
  }
}

function hitTestBody(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;

  let best = null;
  let bestDist = Infinity;
  for (const item of layout) {
    // Allow tapping either the body disc OR its label pill right below
    const dBody = Math.hypot(x - item.x, y - item.y);
    const dLabel = Math.hypot(x - item.x, y - item.labelY);
    const d = Math.min(dBody, dLabel + 6);
    if (d <= item.hitR && d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return best;
}

// Pointer events on starfield canvas
canvas.addEventListener('pointerdown', (ev) => {
  if (!factModal.classList.contains('hidden') || !passportModal.classList.contains('hidden')) {
    return;
  }
  const hit = hitTestBody(ev.clientX, ev.clientY);
  if (hit) {
    launchFlightTo(hit.id);
  }
});

canvas.addEventListener('pointermove', (ev) => {
  const hit = hitTestBody(ev.clientX, ev.clientY);
  hoveredBodyId = hit ? hit.id : null;
  canvas.style.cursor = hoveredBodyId ? 'pointer' : 'default';
});

canvas.addEventListener('pointerleave', () => {
  hoveredBodyId = null;
});

// HUD button wiring
btnModeMission.addEventListener('click', () => {
  audio.playClick();
  hideNudge();
  hideFactModal();
  sim.setMode('mission');
  syncHud();
});

btnModeExplore.addEventListener('click', () => {
  audio.playClick();
  hideNudge();
  hideFactModal();
  sim.setMode('explore');
  syncHud();
});

btnHint.addEventListener('click', () => {
  if (sim.state.mode !== 'mission') return;
  sim.requestHint();
  audio.playHint();
  syncHud();
});

btnMute.addEventListener('click', () => {
  sim.toggleMuted();
  syncHud();
  if (!sim.state.muted) audio.playClick();
});

btnPassport.addEventListener('click', () => {
  audio.playClick();
  openPassport();
});

btnPassportClose.addEventListener('click', () => {
  audio.playClick();
  closePassport();
});

btnNudgeClose.addEventListener('click', () => {
  audio.playClick();
  hideNudge();
});

btnFactContinue.addEventListener('click', () => {
  audio.playClick();
  hideFactModal();
  sim.dismissScan();
  syncHud();
});

btnFactPassport.addEventListener('click', () => {
  audio.playClick();
  hideFactModal();
  sim.dismissScan();
  syncHud();
  openPassport();
});

factModal.addEventListener('click', (ev) => {
  if (ev.target === factModal) {
    audio.playClick();
    hideFactModal();
    sim.dismissScan();
    syncHud();
  }
});

window.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') {
    if (!passportModal.classList.contains('hidden')) {
      closePassport();
    } else if (!factModal.classList.contains('hidden')) {
      hideFactModal();
      sim.dismissScan();
      syncHud();
    } else if (!nudgeBanner.classList.contains('hidden')) {
      hideNudge();
    }
  }
});

function updateAnimation(dt) {
  animTime += dt;

  // Update ship flight & scanning
  if (ship.phase === 'flying') {
    ship.flightT += dt;
    const t = Math.min(1, ship.flightT / ship.flightDur);
    // Smooth easeInOutCubic
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const inv = 1 - e;
    const prevX = ship.x;
    const prevY = ship.y;
    ship.x = inv * inv * ship.startX + 2 * inv * e * ship.ctrlX + e * e * ship.destX;
    ship.y = inv * inv * ship.startY + 2 * inv * e * ship.ctrlY + e * e * ship.destY;

    const vx = ship.x - prevX;
    const vy = ship.y - prevY;
    if (Math.hypot(vx, vy) > 0.2) {
      ship.angle = Math.atan2(vy, vx);
    }

    spawnThrusterParticle(ship.x, ship.y, ship.angle);

    if (t >= 1) {
      ship.phase = 'scanning';
      ship.scanT = 0;
      const targetItem = getLayoutItem(ship.targetId);
      if (targetItem) {
        ship.angle = Math.atan2(targetItem.y - ship.y, targetItem.x - ship.x);
      }
      audio.playScanner();
    }
  } else if (ship.phase === 'scanning') {
    ship.scanT += dt;
    const targetItem = getLayoutItem(ship.targetId);
    if (targetItem) {
      ship.angle = Math.atan2(targetItem.y - ship.y, targetItem.x - ship.x);
    }
    if (ship.scanT >= ship.scanDur) {
      const doneId = ship.targetId;
      ship.phase = 'idle';
      ship.targetId = null;
      finishScan(doneId);
    }
  }

  // Update particles
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    if (p.vrot) p.rot += p.vrot * dt;
  }
}

function renderFrame() {
  const isPortrait = stageH > stageW * 1.05;
  drawBackground(ctx, stageW, stageH, stars, animTime, isPortrait);

  const stampedSet = new Set(sim.state.stampedIds);
  const hintTargetId =
    sim.state.mode === 'mission' && sim.state.hintShown ? sim.state.currentTargetId : null;

  // Draw all 20 astronomical bodies & their labels/badges
  for (const item of layout) {
    const bob = Math.sin(animTime * 1.3 + item.x * 0.02) * 1.6;
    drawBodyIllustration(ctx, item.body, item.x, item.y + bob, item.r, animTime);
    drawBodyBadgeOverlay(
      ctx,
      { ...item, y: item.y + bob },
      stampedSet.has(item.id),
      item.id === hintTargetId,
      item.id === hoveredBodyId,
      animTime
    );
  }

  // Scanner beam behind starship nose
  if (ship.phase === 'scanning' && ship.targetId) {
    const targetItem = getLayoutItem(ship.targetId);
    if (targetItem) {
      drawScannerBeam(
        ctx,
        ship.x,
        ship.y,
        targetItem.x,
        targetItem.y,
        targetItem.r,
        ship.scanT / ship.scanDur,
        animTime
      );
    }
  }

  // Thruster trails & celebration sparkles
  drawParticles(ctx, particles);

  // Friendly starship
  const shipScale = stageW < 450 || stageH < 330 ? 0.88 : 1.05;
  const idleHover = ship.phase === 'idle' ? Math.sin(animTime * 2.6) * 2.4 : 0;
  drawStarship(
    ctx,
    ship.x,
    ship.y + idleHover,
    ship.angle,
    shipScale,
    ship.phase === 'flying',
    animTime
  );
}

function tick(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;
  updateAnimation(dt);
  renderFrame();
  requestAnimationFrame(tick);
}

// Observe stage size changes cleanly
const ro = new ResizeObserver(() => resizeCanvas());
ro.observe(stageWrap);
window.addEventListener('resize', resizeCanvas);

// Initial setup
syncHud();
resizeCanvas();
requestAnimationFrame(tick);

// Expose deterministic test/inspection hook
window.__cosmicMission = {
  isReady: () => layout.length === BODIES.length && ship.initialized,
  getState: () => ({
    ...sim.getSnapshot(),
    shipPhase: ship.phase,
    factModalOpen: !factModal.classList.contains('hidden'),
    nudgeVisible: !nudgeBanner.classList.contains('hidden'),
    passportModalOpen: !passportModal.classList.contains('hidden'),
  }),
  getBodyLayout: () => {
    const rect = canvas.getBoundingClientRect();
    return layout.map((item) => ({
      id: item.id,
      name: item.body.name,
      shortName: item.body.shortName,
      x: item.x,
      y: item.y,
      r: item.r,
      hitR: item.hitR,
      labelY: item.labelY,
      clientX: rect.left + item.x,
      clientY: rect.top + item.y,
      stageW,
      stageH,
    }));
  },
};
