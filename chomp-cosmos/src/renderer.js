/**
 * Chomp Cosmos v2 — 60fps Lush Storybook / Aquarium / Cosmic Renderer
 *
 * Features:
 *  - Pre-rendered painterly space nebula canvases (effortless 60fps!)
 *  - Animated underwater caustic light webs & shimmering surface refraction ribbons
 *  - Multi-depth parallax coral reefs, distant schooling silhouettes, organic
 *    multi-segment curving kelp, ruffled sea fans, bulb-tip anemones, sunken
 *    Atlantean columns & detailed wooden shipwreck
 *  - Neon Abyss hydrothermal vents, distant bioluminescent jellyfish & glowing motes
 *  - Sky Breach golden sunset with shimmering sun-path water reflections,
 *    volcanic islands, fluffy coral-lit clouds, and animated flapping seagulls
 *  - Star Ocean & Black Hole with painterly ringed gas giants, distant spiral
 *    galaxies, twinkling diffraction stars, shooting stars & gravitational streams
 *  - Expanding cinematic shockwaves, custom cosmetic trails, Helper Buddy & Boss
 */

import { STAGES } from './stages.js';
import { getPlayerVisualRadius, isEntityEdible, isEntityDangerous } from './sim.js';
import {
  drawPlayerCreature,
  drawNpcCreature,
  drawSpecialItem,
  drawHelperBuddy,
  drawBossEncounter,
  drawStarShape,
} from './sprites.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let width = 1340;
  let height = 800;
  let dpr = 1;

  // Pre-rendered painterly offscreen nebula backdrops for effortless 60fps!
  const cosmosNebulaCanvas = createPainterlyNebulaCanvas(false);
  const blackholeNebulaCanvas = createPainterlyNebulaCanvas(true);

  // Deterministic parallax starfield & scenery (zero per-frame alloc)
  const stars = Array.from({ length: 170 }, (_, i) => ({
    x: ((i * 197.3) % 1000) / 1000,
    y: ((i * 341.7) % 1000) / 1000,
    r: 0.9 + (i % 4) * 0.72,
    twinkle: i * 1.7,
    sparkle: i % 11 === 0,
    hue: i % 5 === 0 ? '#bae6fd' : i % 7 === 0 ? '#fde68a' : i % 9 === 0 ? '#f9a8d4' : '#ffffff',
    depth: 0.16 + (i % 3) * 0.24,
  }));

  const coralClusters = Array.from({ length: 24 }, (_, i) => ({
    x: i * 155 + ((i * 43) % 58),
    height: 70 + ((i * 47) % 98),
    width: 38 + ((i * 29) % 48),
    kind: i % 5, // 0: branching staghorn, 1: tube sponge, 2: grooved brain coral, 3: bulb anemone, 4: lacy sea fan
    hue: [345, 16, 174, 292, 42, 322, 195][i % 7],
    phase: i * 0.75,
  }));

  const kelpStalks = Array.from({ length: 30 }, (_, i) => ({
    x: i * 124 + ((i * 31) % 48),
    height: 130 + ((i * 61) % 210),
    phase: i * 0.85,
    leaves: 6 + (i % 4),
    layer: i % 2, // 0: far misty kelp, 1: mid vibrant kelp
  }));

  const bgFishSchools = Array.from({ length: 14 }, (_, i) => ({
    x: i * 260,
    yFrac: 0.18 + ((i * 37) % 52) / 100,
    speed: 22 + (i % 4) * 10,
    size: 7 + (i % 3) * 3,
    count: 3 + (i % 3),
    dir: i % 2 === 0 ? 1 : -1,
  }));

  const seagulls = Array.from({ length: 7 }, (_, i) => ({
    x: i * 240,
    yFrac: 0.1 + ((i * 29) % 26) / 100,
    speed: 32 + (i % 3) * 14,
    scale: 0.75 + (i % 3) * 0.25,
    phase: i * 1.4,
  }));

  function resize(viewW, viewH) {
    width = Math.max(320, Math.round(viewW));
    height = Math.max(240, Math.round(viewH));
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
  }

  function render(state) {
    const stage = STAGES[state.stageIndex];
    const t = state.time;

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Rich Biome Sky / Ocean / Space Painterly Backdrop
    drawBackdrop(ctx, state, stage, width, height, t, stars, seagulls, cosmosNebulaCanvas, blackholeNebulaCanvas);

    // 2. Multi-Layer Parallax Scenic Ocean Depth (Reef, Kelp, Ruins, Abyss, Tidepool)
    if (!stage.isSpace && stage.biome !== 'surface') {
      drawViewportOceanScenery(ctx, state, stage, width, height, t, coralClusters, kelpStalks, bgFishSchools);
    }

    // 3. Camera Transform (smooth scale + impact shake)
    const shakeX = state.camera.shake > 0 ? Math.sin(t * 60) * state.camera.shake * 0.6 : 0;
    const shakeY = state.camera.shake > 0 ? Math.cos(t * 53) * state.camera.shake * 0.6 : 0;

    ctx.save();
    ctx.translate(width * 0.5 + shakeX, height * 0.5 + shakeY);
    ctx.scale(state.camera.zoom, state.camera.zoom);
    ctx.translate(-state.camera.x, -state.camera.y);

    // 4. World-Space Landmarks (Stage 4 Sky Breach Waves, Stage 2 Sunken Ship & Ruins)
    if (stage.biome === 'surface') {
      drawSkyBreachOcean(ctx, state, stage, t);
    } else if (stage.biome === 'kelp') {
      drawSunkenRuinsAndShip(ctx, state.worldW * 0.54, state.worldH * 0.74, t);
    }

    // 5. Ambient Bubbles / Bioluminescent Plankton / Cosmic Motes
    drawAmbientMotes(ctx, state, stage, t);

    // 6. Vortex Gravity Ripples & Relativistic Matter Streams (Black Hole / Vortex Feast!)
    if (stage.isBlackHole || state.activeEvent?.type === 'vortex_feast') {
      drawGravityRipplesAndStreams(ctx, state, t);
    }

    // 7. Expanding Cinematic Shockwaves (Evolution, Supernova, Treasure Bursts)
    drawShockwaves(ctx, state);

    // 8. Custom Cosmetic Swim / Stardust Trail
    drawPlayerTrail(ctx, state, stage);

    // 9. Special Interactive Surprises (Treasure Chests, Clams, Comet Rings, Supernova Stars, Pearls)
    for (const sp of state.specials) {
      drawSpecialItem(ctx, sp, t);
    }

    // 10. Friendly Helper Buddy & Giant Boss Encounter
    if (state.boss) {
      drawBossEncounter(ctx, state.boss, t);
    }
    if (state.helper) {
      drawHelperBuddy(ctx, state.helper, t);
    }

    // 11. Creatures (Prey & Predators)
    for (const e of state.entities) {
      const edible = isEntityEdible(state, e);
      const dangerous = isEntityDangerous(state, e);
      drawNpcCreature(ctx, e, edible, dangerous, t);
    }

    // 12. Hero Player Creature!
    const pVisR = getPlayerVisualRadius(state);
    drawPlayerCreature(ctx, state, state.player.x, state.player.y, pVisR);

    // 13. Juicy Particles & Popups
    drawParticles(ctx, state);
    drawPopups(ctx, state);

    // 14. Subtle Shimmering Touch/Pointer Ripple Guide
    if (state.phase === 'playing' && state.input.pointerActive) {
      const wx = state.camera.x + (state.input.pointerScreenX - width * 0.5) / state.camera.zoom;
      const wy = state.camera.y + (state.input.pointerScreenY - height * 0.5) / state.camera.zoom;
      const r = 15 + Math.sin(t * 8) * 4;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(wx, wy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(94, 242, 255, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(wx, wy, r * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // 15. Screen-Space Foreground Polish: Underwater Caustics Glow, Vignette, Transition Blend & Mini-Game Shimmer
    drawScreenPolish(ctx, state, stage, width, height, t);

    ctx.restore();
  }

  return {
    resize,
    render,
  };
}

/**
 * Generates a rich, painterly multi-layer swirling nebula canvas ONCE at boot
 * so cosmic scenes look jaw-dropping at 60fps with zero per-frame allocation.
 */
function createPainterlyNebulaCanvas(isBlackHole) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 960;
  c.height = 540;
  const g = c.getContext('2d');
  if (!g) return null;

  const palette = isBlackHole
    ? [
        [0.18, 0.28, 0.42, 'rgba(249, 115, 22, 0.34)'],
        [0.82, 0.65, 0.48, 'rgba(192, 38, 211, 0.36)'],
        [0.52, 0.46, 0.45, 'rgba(56, 189, 248, 0.24)'],
        [0.32, 0.78, 0.36, 'rgba(251, 191, 36, 0.22)'],
        [0.74, 0.22, 0.34, 'rgba(147, 51, 234, 0.3)'],
      ]
    : [
        [0.2, 0.34, 0.46, 'rgba(192, 132, 252, 0.38)'],
        [0.82, 0.26, 0.44, 'rgba(56, 248, 255, 0.3)'],
        [0.54, 0.76, 0.46, 'rgba(244, 114, 182, 0.32)'],
        [0.34, 0.56, 0.36, 'rgba(99, 102, 241, 0.3)'],
        [0.76, 0.68, 0.34, 'rgba(253, 224, 71, 0.18)'],
      ];

  for (const [nx, ny, nr, col] of palette) {
    const cx = nx * c.width;
    const cy = ny * c.height;
    const rad = c.width * nr;
    const rg = g.createRadialGradient(cx, cy, rad * 0.04, cx, cy, rad);
    rg.addColorStop(0, col);
    rg.addColorStop(0.55, col.replace(/[\d.]+\)$/, '0.09)'));
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, c.width, c.height);
  }

  // Soft billowing swirling painterly cosmic cloud puffs (organic diagonal galaxy sweep — zero horizontal stripes!)
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 38; i++) {
    const frac = i / 38;
    const sweepX = (frac * 1.15 - 0.08) * c.width + Math.sin(i * 2.1) * 95;
    const sweepY = (0.78 - frac * 0.56) * c.height + Math.cos(i * 1.7) * 95;
    const rad = 65 + (i % 5) * 32;
    const cloudCol = isBlackHole
      ? (i % 3 === 0 ? 'rgba(249, 115, 22, 0.08)' : i % 3 === 1 ? 'rgba(192, 38, 211, 0.08)' : 'rgba(56, 189, 248, 0.06)')
      : (i % 3 === 0 ? 'rgba(168, 85, 247, 0.09)' : i % 3 === 1 ? 'rgba(56, 248, 255, 0.07)' : 'rgba(244, 114, 182, 0.08)');
    const cg = g.createRadialGradient(sweepX, sweepY, rad * 0.05, sweepX, sweepY, rad);
    cg.addColorStop(0, cloudCol);
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = cg;
    g.beginPath();
    g.arc(sweepX, sweepY, rad, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();

  // Tiny background star dust cluster specks baked into nebula
  for (let i = 0; i < 160; i++) {
    const sx = ((i * 223.7) % 1000) / 1000 * c.width;
    const sy = ((i * 419.3) % 1000) / 1000 * c.height;
    g.fillStyle = i % 4 === 0 ? 'rgba(253, 224, 71, 0.45)' : 'rgba(224, 242, 254, 0.38)';
    g.beginPath();
    g.arc(sx, sy, 0.7 + (i % 3) * 0.55, 0, Math.PI * 2);
    g.fill();
  }

  return c;
}

function drawBackdrop(ctx, state, stage, w, h, t, stars, seagulls, cosmosNebula, bhNebula) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (stage.biome === 'surface') {
    grad.addColorStop(0, '#c0396f');
    grad.addColorStop(0.24, '#ff5e78');
    grad.addColorStop(0.54, '#ff9f5a');
    grad.addColorStop(0.8, '#ffd97d');
    grad.addColorStop(1, '#fff3bf');
  } else {
    grad.addColorStop(0, stage.bgTop);
    grad.addColorStop(0.5, stage.bgMid);
    grad.addColorStop(1, stage.bgBot);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // COSMOS & BLACK HOLE REALMS
  if (stage.isSpace) {
    const nebCanvas = stage.isBlackHole ? bhNebula : cosmosNebula;
    if (nebCanvas) {
      const driftX = Math.sin(t * 0.14) * 24;
      const driftY = Math.cos(t * 0.11) * 16;
      ctx.drawImage(nebCanvas, driftX - 30, driftY - 24, w + 60, h + 48);
    }

    // Parallax twinkling starfield with diffraction cross-sparkles!
    for (const s of stars) {
      const px = ((s.x * w - state.camera.x * s.depth * 0.18) % w + w) % w;
      const py = ((s.y * h - state.camera.y * s.depth * 0.14) % h + h) % h;
      const alpha = 0.45 + Math.sin(t * 3.1 + s.twinkle) * 0.48;
      ctx.globalAlpha = Math.max(0.14, alpha);
      ctx.fillStyle = s.hue;
      ctx.beginPath();
      ctx.arc(px, py, s.r, 0, Math.PI * 2);
      ctx.fill();

      if (s.sparkle && alpha > 0.65) {
        ctx.strokeStyle = s.hue;
        ctx.lineWidth = 1.2;
        const len = s.r * 3.4;
        ctx.beginPath();
        ctx.moveTo(px - len, py); ctx.lineTo(px + len, py);
        ctx.moveTo(px, py - len); ctx.lineTo(px, py + len);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // Distant painterly Ringed Gas Giant & Spiral Galaxy landmarks in deep parallax!
    drawDistantSpaceLandmarks(ctx, state, stage, w, h, t);

    // Periodic graceful shooting star!
    const shootCycle = (t * 0.28) % 1;
    if (shootCycle < 0.22) {
      const p = shootCycle / 0.22;
      const sx = w * (0.88 - p * 0.48);
      const sy = h * (0.1 + p * 0.28);
      const sg = ctx.createLinearGradient(sx, sy, sx + 95, sy - 54);
      sg.addColorStop(0, 'rgba(255,255,255,0.92)');
      sg.addColorStop(1, 'rgba(56,248,255,0)');
      ctx.strokeStyle = sg;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 95, sy - 54);
      ctx.stroke();
    }
    return;
  }

  // STAGE 4: SKY BREACH — Dramatic Sunset Sky, Sun, Islands, Clouds & Soaring Seagulls!
  if (stage.biome === 'surface') {
    const sunX = w * 0.72;
    const sunY = h * 0.25;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 240);
    sunGlow.addColorStop(0, '#fffef0');
    sunGlow.addColorStop(0.22, 'rgba(255, 232, 145, 0.92)');
    sunGlow.addColorStop(0.55, 'rgba(255, 145, 75, 0.35)');
    sunGlow.addColorStop(1, 'rgba(255, 120, 60, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 240, 0, Math.PI * 2);
    ctx.fill();

    // Glowing solar disc
    ctx.fillStyle = '#fffce6';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
    ctx.fill();

    // Multi-layered coral-and-gold lit fluffy sunset clouds!
    for (let c = 0; c < 6; c++) {
      const cx = ((c * 290 + t * (10 + (c % 3) * 4) - state.camera.x * 0.08) % (w + 300) + (w + 300)) % (w + 300) - 150;
      const cy = 48 + (c % 3) * 34;
      // Warm coral underside shadow
      ctx.fillStyle = 'rgba(255, 130, 120, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx + 38, cy + 16, 68, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      // Creamy sunlit cloud tops
      ctx.fillStyle = 'rgba(255, 248, 235, 0.72)';
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 28, 0, Math.PI * 2);
      ctx.arc(cx + 28, cy - 10, 38, 0, Math.PI * 2);
      ctx.arc(cx + 64, cy - 2, 32, 0, Math.PI * 2);
      ctx.arc(cx + 90, cy + 8, 22, 0, Math.PI * 2);
      ctx.fill();
    }

    // Animated flapping seagulls gliding across the sunset sky!
    ctx.strokeStyle = 'rgba(72, 28, 62, 0.68)';
    ctx.lineCap = 'round';
    for (const g of seagulls) {
      const gx = ((g.x + t * g.speed) % (w + 120)) - 60;
      const gy = g.yFrac * h + Math.sin(t * 2.2 + g.phase) * 10;
      const flap = Math.sin(t * 6.5 + g.phase) * 7 * g.scale;
      const span = 13 * g.scale;
      ctx.lineWidth = 2.4 * g.scale;
      ctx.beginPath();
      ctx.moveTo(gx - span, gy + flap);
      ctx.quadraticCurveTo(gx - span * 0.45, gy - 6 * g.scale, gx, gy);
      ctx.quadraticCurveTo(gx + span * 0.45, gy - 6 * g.scale, gx + span, gy + flap);
      ctx.stroke();
    }
    return;
  }

  // UNDERWATER VOLUMETRIC GOD RAYS & SHIMMERING LIGHT RIBBONS!
  if (stage.biome !== 'abyss') {
    ctx.save();
    for (let i = 0; i < 8; i++) {
      const rx = ((i + 0.18) / 8) * w + Math.sin(t * 0.48 + i * 1.2) * 44;
      const rayW = 54 + (i % 3) * 34;
      const rayGrad = ctx.createLinearGradient(rx, 0, rx + 135, h * 0.94);
      rayGrad.addColorStop(0, stage.rayColor);
      rayGrad.addColorStop(0.55, 'rgba(220, 255, 250, 0.05)');
      rayGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(rx - rayW * 0.42, 0);
      ctx.lineTo(rx + rayW * 0.42, 0);
      ctx.lineTo(rx + rayW * 1.65 + 125, h);
      ctx.lineTo(rx - rayW * 0.15 + 125, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Stage 0 Tidepool Microscopic Bokeh Rings
  if (stage.biome === 'tidepool') {
    for (let i = 0; i < 14; i++) {
      const bx = ((i * 211 + t * (9 + (i % 3) * 4)) % (w + 220)) - 110;
      const by = ((i * 137) % h) + Math.sin(t * 0.8 + i) * 22;
      const br = 36 + (i % 4) * 28;
      const g = ctx.createRadialGradient(bx, by, 4, bx, by, br);
      g.addColorStop(0, 'rgba(130, 255, 240, 0.18)');
      g.addColorStop(0.7, 'rgba(183, 255, 112, 0.09)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(190, 255, 245, 0.12)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

function drawDistantSpaceLandmarks(ctx, state, stage, w, h, t) {
  // Distant painterly ringed gas giant in deep parallax
  const px = ((w * 0.18 - state.camera.x * 0.04) % (w + 260) + (w + 260)) % (w + 260) - 80;
  const py = h * 0.26;
  const pr = stage.isBlackHole ? 52 : 66;

  ctx.save();
  ctx.translate(px, py);
  ctx.globalAlpha = 0.72;
  // Back ring
  ctx.save();
  ctx.rotate(-0.34);
  ctx.strokeStyle = stage.isBlackHole ? 'rgba(251, 146, 60, 0.45)' : 'rgba(192, 132, 252, 0.48)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.ellipse(0, 0, pr * 2.1, pr * 0.48, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Banded sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, pr, 0, Math.PI * 2);
  ctx.clip();
  const pg = ctx.createRadialGradient(-pr * 0.35, -pr * 0.35, pr * 0.1, 0, 0, pr * 1.15);
  pg.addColorStop(0, stage.isBlackHole ? '#fde68a' : '#bae6fd');
  pg.addColorStop(0.55, stage.isBlackHole ? '#ea580c' : '#6366f1');
  pg.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = pg;
  ctx.fillRect(-pr, -pr, pr * 2, pr * 2);
  ctx.rotate(-0.34);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(-pr, -pr * 0.42, pr * 2, pr * 0.18);
  ctx.fillRect(-pr, pr * 0.14, pr * 2, pr * 0.15);
  ctx.restore();

  // Front ring
  ctx.save();
  ctx.rotate(-0.34);
  ctx.strokeStyle = stage.isBlackHole ? 'rgba(253, 224, 71, 0.6)' : 'rgba(125, 211, 252, 0.6)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.ellipse(0, 0, pr * 2.1, pr * 0.48, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  // Distant tilted Spiral Galaxy in upper right!
  const gx = ((w * 0.84 - state.camera.x * 0.03) % (w + 260) + (w + 260)) % (w + 260) - 80;
  const gy = h * 0.24;
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(-0.4 + Math.sin(t * 0.15) * 0.05);
  ctx.scale(1, 0.45);
  const gg = ctx.createRadialGradient(0, 0, 4, 0, 0, 95);
  gg.addColorStop(0, 'rgba(255, 252, 225, 0.85)');
  gg.addColorStop(0.35, 'rgba(244, 114, 182, 0.42)');
  gg.addColorStop(0.7, 'rgba(56, 189, 248, 0.22)');
  gg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gg;
  ctx.beginPath();
  ctx.arc(0, 0, 95, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 114, 182, 0.35)';
  ctx.lineWidth = 7;
  for (let arm = 0; arm < 2; arm++) {
    ctx.save();
    ctx.rotate(arm * Math.PI + t * 0.08);
    ctx.beginPath();
    ctx.arc(26, 0, 44, 0, Math.PI * 1.25);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawViewportOceanScenery(ctx, state, stage, w, h, t, coralClusters, kelpStalks, bgFishSchools) {
  const camX = state.camera.x;
  const isAbyss = stage.biome === 'abyss';
  const isTidepool = stage.biome === 'tidepool';

  // Animated shimmering surface caustic ribbons (Reef & Kelp)
  if (stage.biome === 'reef' || stage.biome === 'kelp') {
    const topGlow = ctx.createLinearGradient(0, 0, 0, 120);
    topGlow.addColorStop(0, 'rgba(205, 254, 255, 0.42)');
    topGlow.addColorStop(0.55, 'rgba(130, 242, 255, 0.12)');
    topGlow.addColorStop(1, 'rgba(195, 252, 255, 0)');
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, w, 120);

    // Dual interlocking shimmering caustic wave ribbons!
    for (let rIdx = 0; rIdx < 2; rIdx++) {
      ctx.strokeStyle = rIdx === 0 ? 'rgba(235, 255, 255, 0.5)' : 'rgba(130, 248, 255, 0.32)';
      ctx.lineWidth = rIdx === 0 ? 3.5 : 2.2;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 24) {
        const y = 16 + rIdx * 16 + Math.sin((x + camX * (0.2 + rIdx * 0.08)) * 0.018 + t * (2.8 + rIdx)) * 7;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Distant schooling fish silhouettes in deep parallax fog!
    ctx.fillStyle = 'rgba(14, 74, 114, 0.34)';
    for (const sc of bgFishSchools) {
      const baseX = ((sc.x + t * sc.speed * sc.dir - camX * 0.14) % (w + 260) + (w + 260)) % (w + 260) - 130;
      const baseY = sc.yFrac * h + Math.sin(t * 1.4 + sc.x) * 14;
      for (let f = 0; f < sc.count; f++) {
        const fx = baseX + f * 18 * -sc.dir;
        const fy = baseY + (f % 2 === 0 ? -7 : 7);
        const sz = sc.size;
        ctx.beginPath();
        ctx.ellipse(fx, fy, sz, sz * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(fx - sz * sc.dir, fy);
        ctx.lineTo(fx - sz * 1.65 * sc.dir, fy - sz * 0.42);
        ctx.lineTo(fx - sz * 1.65 * sc.dir, fy + sz * 0.42);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Stage 0 Tidepool organic swaying algae ribbons
  if (isTidepool) {
    ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const x = ((i * 195 - camX * 0.22) % (w + 200) + (w + 200)) % (w + 200) - 100;
      const sway = Math.sin(t * 1.5 + i) * 34;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(110, 255, 200, 0.25)' : 'rgba(183, 255, 112, 0.2)';
      ctx.lineWidth = 7 + (i % 3) * 3;
      ctx.beginPath();
      ctx.moveTo(x, h + 12);
      ctx.bezierCurveTo(x + sway, h - 85, x - sway * 0.8, h - 165, x + sway * 0.5, h - 245);
      ctx.stroke();
    }
    return;
  }

  // Deep Abyss: distant glowing jellyfish silhouettes & glowing hydrothermal vent chimneys!
  if (isAbyss) {
    for (let j = 0; j < 5; j++) {
      const jx = ((j * 320 + 90 - camX * 0.12) % (w + 200) + (w + 200)) % (w + 200) - 100;
      const jy = h * (0.22 + (j % 3) * 0.18) + Math.sin(t * 1.1 + j) * 20;
      const jg = ctx.createRadialGradient(jx, jy, 4, jx, jy, 54);
      jg.addColorStop(0, j % 2 === 0 ? 'rgba(255, 82, 217, 0.28)' : 'rgba(56, 248, 255, 0.26)');
      jg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = jg;
      ctx.beginPath();
      ctx.arc(jx, jy, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = j % 2 === 0 ? 'rgba(255, 112, 224, 0.26)' : 'rgba(56, 248, 255, 0.26)';
      ctx.beginPath();
      ctx.arc(jx, jy, 22, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
    }

    // Hydrothermal bioluminescent vents rising from abyss floor!
    for (let v = 0; v < 4; v++) {
      const vx = ((v * 410 + 170 - camX * 0.32) % (w + 260) + (w + 260)) % (w + 260) - 130;
      const plume = ctx.createLinearGradient(vx, h - 80, vx, h - 320);
      plume.addColorStop(0, 'rgba(56, 248, 255, 0.28)');
      plume.addColorStop(0.5, 'rgba(168, 85, 247, 0.12)');
      plume.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = plume;
      ctx.beginPath();
      ctx.moveTo(vx - 14, h - 60);
      ctx.quadraticCurveTo(vx - 44 + Math.sin(t * 2 + v) * 18, h - 190, vx - 30, h - 320);
      ctx.lineTo(vx + 30, h - 320);
      ctx.quadraticCurveTo(vx + 44 + Math.sin(t * 2 + v) * 18, h - 190, vx + 14, h - 60);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(22, 14, 58, 0.9)';
      ctx.beginPath();
      ctx.moveTo(vx - 32, h);
      ctx.lineTo(vx - 15, h - 75);
      ctx.lineTo(vx + 15, h - 75);
      ctx.lineTo(vx + 32, h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(56, 248, 255, 0.65)';
      ctx.beginPath();
      ctx.ellipse(vx, h - 75, 13, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2-layer far parallax underwater cliff ridges!
  for (let layer = 0; layer < 2; layer++) {
    const speed = layer === 0 ? 0.14 : 0.26;
    const baseH = layer === 0 ? 105 : 64;
    ctx.fillStyle = isAbyss
      ? (layer === 0 ? 'rgba(26, 12, 76, 0.55)' : 'rgba(18, 9, 54, 0.72)')
      : (layer === 0 ? 'rgba(7, 66, 110, 0.36)' : 'rgba(6, 52, 92, 0.5)');
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 40; x += 36) {
      const ws = x + camX * speed;
      const ridgeY = h - baseH - Math.sin(ws * 0.005 + layer * 2) * (42 - layer * 10) - Math.cos(ws * 0.012) * 22;
      ctx.lineTo(x, ridgeY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  // Organic multi-segment S-curved swaying Kelp Forest (Reef & Kelp)!
  if (stage.biome === 'reef' || stage.biome === 'kelp') {
    const kelpSpan = 30 * 124;
    for (const k of kelpStalks) {
      const parallax = k.layer === 0 ? 0.3 : 0.44;
      const sx = ((k.x - camX * parallax) % kelpSpan + kelpSpan) % kelpSpan - 120;
      if (sx < -140 || sx > w + 140) continue;
      const kh = Math.min(h * (stage.biome === 'kelp' ? 0.62 : 0.46), k.height);
      const sway1 = Math.sin(t * 1.7 + k.phase) * 24;
      const sway2 = Math.sin(t * 1.7 + k.phase - 1.1) * 32;

      const stalkCol = stage.biome === 'kelp'
        ? (k.layer === 0 ? 'rgba(16, 155, 115, 0.42)' : 'rgba(34, 211, 150, 0.6)')
        : (k.layer === 0 ? 'rgba(13, 148, 136, 0.36)' : 'rgba(45, 212, 191, 0.52)');
      const leafCol = stage.biome === 'kelp'
        ? (k.layer === 0 ? 'rgba(34, 197, 144, 0.36)' : 'rgba(82, 240, 178, 0.54)')
        : (k.layer === 0 ? 'rgba(45, 212, 191, 0.3)' : 'rgba(94, 242, 224, 0.46)');

      // Curved organic S-stalk
      ctx.strokeStyle = stalkCol;
      ctx.lineWidth = k.layer === 0 ? 6 : 8.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, h + 6);
      ctx.bezierCurveTo(
        sx + sway1, h - kh * 0.35,
        sx - sway1 * 0.5, h - kh * 0.7,
        sx + sway2, h - kh
      );
      ctx.stroke();

      // Ruffled swaying kelp fronds along the Bezier curve!
      ctx.fillStyle = leafCol;
      for (let lf = 1; lf <= k.leaves; lf++) {
        const u = lf / (k.leaves + 1);
        const inv = 1 - u;
        const lx = inv * inv * inv * sx + 3 * inv * inv * u * (sx + sway1) + 3 * inv * u * u * (sx - sway1 * 0.5) + u * u * u * (sx + sway2);
        const ly = h - kh * u;
        const side = lf % 2 === 0 ? 1 : -1;
        const leafFlutter = Math.sin(t * 2.6 + k.phase + lf) * 0.22;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(side * (0.45 + leafFlutter));
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(side * 16, -9, side * 30, -2);
        ctx.quadraticCurveTo(side * 16, 9, 0, 0);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Rich Detailed Foreground Coral Gardens & Bioluminescent Abyss Flora (0.58x parallax)
  const coralSpan = 24 * 155;
  for (const c of coralClusters) {
    const cx = ((c.x - camX * 0.58) % coralSpan + coralSpan) % coralSpan - 100;
    if (cx < -110 || cx > w + 110) continue;
    const ch = Math.min(h * 0.26, c.height);
    const cw = c.width;
    const baseCol = isAbyss
      ? `hsla(${c.hue}, 96%, 58%, 0.72)`
      : `hsla(${c.hue}, 86%, 58%, 0.68)`;
    const tipCol = isAbyss
      ? `hsla(${(c.hue + 32) % 360}, 100%, 78%, 0.92)`
      : `hsla(${(c.hue + 22) % 360}, 95%, 76%, 0.84)`;

    if (c.kind === 0) {
      // Sculpted Organic Branching Elkhorn/Staghorn Coral with individual glowing polyp tips!
      ctx.strokeStyle = baseCol;
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, h + 4);
      ctx.quadraticCurveTo(cx - 5, h - ch * 0.45, cx, h - ch * 0.9);
      ctx.moveTo(cx - 2, h - ch * 0.42);
      ctx.quadraticCurveTo(cx - cw * 0.45, h - ch * 0.58, cx - cw * 0.68, h - ch * 0.96);
      ctx.moveTo(cx + 2, h - ch * 0.52);
      ctx.quadraticCurveTo(cx + cw * 0.42, h - ch * 0.66, cx + cw * 0.68, h - ch * 1.02);
      ctx.moveTo(cx - cw * 0.34, h - ch * 0.68);
      ctx.quadraticCurveTo(cx - cw * 0.24, h - ch * 0.88, cx - cw * 0.36, h - ch * 1.05);
      ctx.stroke();
      ctx.fillStyle = tipCol;
      const tips = [
        [cx, h - ch * 0.9, 6.2],
        [cx - cw * 0.68, h - ch * 0.96, 5.6],
        [cx + cw * 0.68, h - ch * 1.02, 5.6],
        [cx - cw * 0.36, h - ch * 1.05, 4.8],
      ];
      for (const [tx, ty, tr] of tips) {
        ctx.beginPath();
        ctx.arc(tx, ty, tr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (c.kind === 1) {
      // Organ-pipe Tube Sponges / Bioluminescent Abyss Mushrooms!
      for (let tIdx = -1; tIdx <= 1; tIdx++) {
        const tx = cx + tIdx * 17;
        const th = ch * (tIdx === 0 ? 1.02 : tIdx === -1 ? 0.78 : 0.68);
        ctx.fillStyle = baseCol;
        ctx.beginPath();
        ctx.roundRect(tx - 8.5, h - th, 17, th + 10, 8.5);
        ctx.fill();
        if (isAbyss) {
          const mg = ctx.createRadialGradient(tx, h - th, 2, tx, h - th, 28);
          mg.addColorStop(0, tipCol);
          mg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.arc(tx, h - th, 28, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = tipCol;
          ctx.beginPath();
          ctx.ellipse(tx, h - th, 16, 8.5, 0, Math.PI, 0);
          ctx.fill();
        } else {
          ctx.fillStyle = tipCol;
          ctx.beginPath();
          ctx.ellipse(tx, h - th + 2, 8.5, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(10, 20, 45, 0.55)';
          ctx.beginPath();
          ctx.ellipse(tx, h - th + 2, 4.6, 2.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (c.kind === 2) {
      // Sculpted Grooved Brain Coral Dome with lush shaded highlight!
      const bg = ctx.createRadialGradient(cx - cw * 0.25, h - ch * 0.45, 5, cx, h, cw * 1.2);
      bg.addColorStop(0, tipCol);
      bg.addColorStop(0.55, baseCol);
      bg.addColorStop(1, 'rgba(12, 32, 62, 0.75)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(cx, h + 4, cw * 1.15, ch * 0.74, 0, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = tipCol;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      for (let g = -1; g <= 1; g++) {
        ctx.beginPath();
        ctx.arc(cx + g * cw * 0.34, h - ch * 0.24, cw * 0.22, Math.PI * 0.9, Math.PI * 2.1);
        ctx.stroke();
      }
    } else if (c.kind === 3) {
      // Lush Swaying Bulb-Tip Sea Anemone nestled in coral rock base!
      ctx.fillStyle = 'rgba(16, 58, 92, 0.72)';
      ctx.beginPath();
      ctx.ellipse(cx, h + 2, cw * 0.72, 18, 0, Math.PI, 0);
      ctx.fill();
      const sway = Math.sin(t * 2.8 + c.phase) * 12;
      ctx.strokeStyle = baseCol;
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      for (let a = -2; a <= 2; a++) {
        const tipX = cx + a * 16 + sway * 1.35;
        const tipY = h - ch * (0.78 - Math.abs(a) * 0.08);
        ctx.beginPath();
        ctx.moveTo(cx + a * 7, h - 4);
        ctx.bezierCurveTo(
          cx + a * 14 + sway * 0.5, h - ch * 0.32,
          cx + a * 10 - sway * 0.4, h - ch * 0.58,
          tipX, tipY
        );
        ctx.stroke();
        ctx.fillStyle = tipCol;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Organic Swaying Coral Sea Fan (soft translucent fan silhouette + delicate lacy veins!)
      const sway = Math.sin(t * 2.1 + c.phase) * 10;
      const fanG = ctx.createRadialGradient(cx, h - ch * 0.15, 6, cx + sway * 0.5, h - ch * 0.55, ch * 0.95);
      fanG.addColorStop(0, baseCol);
      fanG.addColorStop(0.7, tipCol.replace(/[\d.]+\)$/, '0.36)'));
      fanG.addColorStop(1, tipCol.replace(/[\d.]+\)$/, '0.08)'));
      ctx.fillStyle = fanG;
      ctx.beginPath();
      ctx.moveTo(cx, h + 2);
      ctx.bezierCurveTo(cx - cw * 1.1 + sway * 0.4, h - ch * 0.45, cx - cw * 0.75 + sway, h - ch * 0.98, cx + sway, h - ch * 0.96);
      ctx.bezierCurveTo(cx + cw * 0.75 + sway, h - ch * 0.98, cx + cw * 1.1 + sway * 0.4, h - ch * 0.45, cx, h + 2);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = tipCol;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      for (let b = -3; b <= 3; b++) {
        ctx.beginPath();
        ctx.moveTo(cx, h + 2);
        ctx.quadraticCurveTo(cx + b * 9 + sway * 0.6, h - ch * 0.48, cx + b * 14 + sway, h - ch * (0.88 - Math.abs(b) * 0.08));
        ctx.stroke();
      }
    }
  }

  // Sunlit seabed sand curve with soft liquid caustic glow patches!
  const sandGrad = ctx.createLinearGradient(0, h - 46, 0, h);
  if (isAbyss) {
    sandGrad.addColorStop(0, 'rgba(26, 14, 72, 0.88)');
    sandGrad.addColorStop(1, 'rgba(8, 4, 28, 0.98)');
  } else {
    sandGrad.addColorStop(0, 'rgba(22, 118, 152, 0.82)');
    sandGrad.addColorStop(1, 'rgba(6, 52, 86, 0.96)');
  }
  ctx.fillStyle = sandGrad;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w + 40; x += 36) {
    const sy = h - 22 - Math.sin((x + camX * 0.65) * 0.01) * 10;
    ctx.lineTo(x, sy);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Soft liquid dappled seabed caustic glow patches (painterly light dapples, not wireframe rings!)
  if (!isAbyss) {
    for (let c = 0; c < 14; c++) {
      const sx = ((c * 128 - camX * 0.65 + Math.sin(t * 2 + c) * 18) % (w + 160) + (w + 160)) % (w + 160) - 80;
      const sy = h - 13 - (c % 3) * 4;
      const rw = 34 + Math.sin(t * 2.8 + c) * 10;
      const cg = ctx.createRadialGradient(sx, sy, 2, sx, sy, rw);
      cg.addColorStop(0, 'rgba(185, 254, 255, 0.42)');
      cg.addColorStop(1, 'rgba(185, 254, 255, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(sx, sy, rw, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSkyBreachOcean(ctx, state, stage, t) {
  const W = state.worldW;
  const H = state.worldH;
  const sy = H * stage.surfaceYRatio;

  ctx.save();
  // Distant tropical volcanic islands cleanly anchored RIGHT ON the ocean waterline!
  for (let isl = 0; isl < 5; isl++) {
    const ix = isl * 720 + 260;
    const peakH = 120 + (isl % 3) * 48;
    const islG = ctx.createLinearGradient(ix, sy - peakH, ix, sy + 10);
    islG.addColorStop(0, 'rgba(128, 48, 96, 0.64)');
    islG.addColorStop(1, 'rgba(180, 82, 112, 0.45)');
    ctx.fillStyle = islG;
    ctx.beginPath();
    ctx.moveTo(ix - 210, sy + 18);
    ctx.bezierCurveTo(ix - 110, sy - peakH * 0.6, ix - 45, sy - peakH, ix + 10, sy - peakH * 0.92);
    ctx.bezierCurveTo(ix + 65, sy - peakH * 0.72, ix + 135, sy - peakH * 0.2, ix + 225, sy + 18);
    ctx.closePath();
    ctx.fill();
  }

  // Far darker wave swell behind foreground wave line
  ctx.fillStyle = 'rgba(12, 128, 178, 0.72)';
  ctx.beginPath();
  ctx.moveTo(-400, H + 500);
  for (let x = -400; x <= W + 400; x += 48) {
    ctx.lineTo(x, sy - 8 + Math.sin(x * 0.009 - t * 2.1) * 11);
  }
  ctx.lineTo(W + 400, H + 500);
  ctx.closePath();
  ctx.fill();

  // Main shimmering ocean water body
  const waterGrad = ctx.createLinearGradient(0, sy, 0, H + 300);
  waterGrad.addColorStop(0, 'rgba(18, 188, 220, 0.88)');
  waterGrad.addColorStop(0.28, 'rgba(9, 108, 162, 0.94)');
  waterGrad.addColorStop(1, 'rgba(4, 38, 76, 0.98)');
  ctx.fillStyle = waterGrad;
  ctx.beginPath();
  ctx.moveTo(-400, H + 500);
  for (let x = -400; x <= W + 400; x += 44) {
    ctx.lineTo(x, sy + Math.sin(x * 0.012 + t * 2.8) * 11);
  }
  ctx.lineTo(W + 400, H + 500);
  ctx.closePath();
  ctx.fill();

  // Underwater sunlit rays + golden sunset sun-path shimmer clipped below waves!
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 11; i++) {
    const rx = i * 300 + Math.sin(t * 0.5 + i) * 40;
    const rg = ctx.createLinearGradient(rx, sy, rx + 145, H);
    rg.addColorStop(0, 'rgba(255, 240, 170, 0.24)');
    rg.addColorStop(1, 'rgba(255, 240, 170, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(rx - 40, sy);
    ctx.lineTo(rx + 48, sy);
    ctx.lineTo(rx + 215, H + 200);
    ctx.lineTo(rx + 60, H + 200);
    ctx.closePath();
    ctx.fill();
  }
  // Golden sunset reflection sparkles near the surface!
  const sunWorldX = state.camera.x + (state.viewportWidth * 0.22) / state.camera.zoom;
  ctx.fillStyle = 'rgba(255, 232, 145, 0.52)';
  for (let r = 0; r < 9; r++) {
    const rw = 110 - r * 9 + Math.sin(t * 4 + r) * 18;
    const rx = sunWorldX + Math.sin(t * 2.5 + r * 1.3) * 16;
    ctx.beginPath();
    ctx.roundRect(rx - rw * 0.5, sy + 16 + r * 20, rw, 5, 3);
    ctx.fill();
  }
  ctx.restore();

  // Glowing golden-white wave foam crest!
  ctx.strokeStyle = 'rgba(255, 252, 232, 0.92)';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  for (let x = -400; x <= W + 400; x += 32) {
    const wy = sy + Math.sin(x * 0.012 + t * 2.8) * 11;
    if (x === -400) ctx.moveTo(x, wy);
    else ctx.lineTo(x, wy);
  }
  ctx.stroke();
  ctx.restore();
}

function drawSunkenRuinsAndShip(ctx, x, y, t) {
  ctx.save();
  ctx.translate(x, y);

  // Ancient sunken Atlantean marble columns draped in sea kelp!
  for (let col = 0; col < 3; col++) {
    const cx = -340 + col * 85;
    const ch = col === 1 ? 155 : 110;
    ctx.fillStyle = 'rgba(130, 185, 210, 0.24)';
    ctx.fillRect(cx - 18, -ch, 36, ch + 35);
    ctx.fillRect(cx - 26, -ch - 14, 52, 14);
    ctx.strokeStyle = 'rgba(190, 240, 255, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 8, -ch); ctx.lineTo(cx - 8, 25);
    ctx.moveTo(cx + 8, -ch); ctx.lineTo(cx + 8, 25);
    ctx.stroke();
  }

  // Detailed Sunken Galleon Shipwreck!
  ctx.rotate(-0.08);
  const hullG = ctx.createLinearGradient(0, -65, 0, 35);
  hullG.addColorStop(0, 'rgba(30, 58, 92, 0.78)');
  hullG.addColorStop(1, 'rgba(10, 26, 52, 0.85)');
  ctx.fillStyle = hullG;
  ctx.beginPath();
  ctx.moveTo(-185, -52);
  ctx.lineTo(190, -64);
  ctx.lineTo(142, 32);
  ctx.lineTo(-146, 32);
  ctx.closePath();
  ctx.fill();

  // Wooden deck planking & glowing portholes
  ctx.strokeStyle = 'rgba(120, 200, 230, 0.25)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-175, -24); ctx.lineTo(175, -34);
  ctx.moveTo(-162, 4); ctx.lineTo(158, -4);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 224, 110, 0.42)';
  for (let p = -2; p <= 2; p++) {
    ctx.beginPath();
    ctx.arc(p * 52, -16, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Broken masts & tattered billowing kelp-draped sail
  ctx.fillStyle = 'rgba(22, 48, 82, 0.72)';
  ctx.fillRect(-38, -205, 15, 160);
  ctx.fillRect(68, -160, 13, 115);
  ctx.fillRect(-102, -152, 138, 9);

  const sailWave = Math.sin(t * 1.9) * 14;
  ctx.fillStyle = 'rgba(180, 232, 245, 0.18)';
  ctx.beginPath();
  ctx.moveTo(-95, -144);
  ctx.lineTo(30, -144);
  ctx.quadraticCurveTo(22 + sailWave, -95, 12 + sailWave, -68);
  ctx.quadraticCurveTo(-40, -82, -92 + sailWave * 0.6, -74);
  ctx.closePath();
  ctx.fill();

  // Shimmering sunken gold glow!
  const shimmer = 0.45 + Math.sin(t * 4) * 0.22;
  const g = ctx.createRadialGradient(-95, -52, 6, -95, -52, 74);
  g.addColorStop(0, `rgba(255, 224, 85, ${shimmer})`);
  g.addColorStop(1, 'rgba(255, 215, 70, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(-95, -52, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAmbientMotes(ctx, state, stage, t) {
  const isAbyss = stage.biome === 'abyss';
  for (const b of state.ambientBubbles) {
    if (stage.isSpace) {
      ctx.fillStyle = `rgba(220, 244, 255, ${b.alpha * 0.85})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else if (isAbyss) {
      const pulse = 0.55 + Math.sin(t * 3.5 + b.wobble) * 0.4;
      ctx.fillStyle = `hsla(${b.hue % 2 === 0 ? 185 : 312}, 100%, 72%, ${b.alpha * pulse * 1.35})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.62, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = `rgba(215, 252, 255, ${b.alpha * 1.15})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 255, 255, ${b.alpha * 0.92})`;
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawGravityRipplesAndStreams(ctx, state, t) {
  const px = state.player.x;
  const py = state.player.y;
  const baseR = getPlayerVisualRadius(state);
  const isBH = STAGES[state.stageIndex].isBlackHole;

  ctx.save();
  for (let i = 0; i < 4; i++) {
    const phase = (t * 0.85 + i * 0.25) % 1;
    const rad = baseR * (6.6 - phase * 5.2);
    ctx.strokeStyle = isBH
      ? `rgba(255, 190, 82, ${phase * 0.36})`
      : `rgba(217, 70, 239, ${phase * 0.36})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const e of state.entities) {
    if (e.vortexPull > 0.1) {
      const midX = (e.x + px) * 0.5 - (py - e.y) * 0.26;
      const midY = (e.y + py) * 0.5 + (px - e.x) * 0.26;
      const g = ctx.createLinearGradient(e.x, e.y, px, py);
      g.addColorStop(0, 'rgba(253, 224, 71, 0)');
      g.addColorStop(0.5, `rgba(255, 180, 72, ${e.vortexPull * 0.5})`);
      g.addColorStop(1, `rgba(217, 70, 239, ${e.vortexPull * 0.78})`);
      ctx.strokeStyle = g;
      ctx.lineWidth = Math.max(2.5, e.radius * 0.18);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.quadraticCurveTo(midX, midY, px, py);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawShockwaves(ctx, state) {
  for (const sw of state.shockwaves) {
    const alpha = Math.max(0, sw.life / sw.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = sw.width * alpha + 1.5;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawPlayerTrail(ctx, state, stage) {
  const trail = state.player.trail;
  if (trail.length < 2) return;
  const isRainbow = state.activeEvent?.type === 'rainbow_rush' || state.selectedTrail === 'rainbow';
  const kind = state.selectedTrail || 'bubbles';

  for (let i = 0; i < trail.length; i++) {
    const pt = trail[i];
    const frac = i / trail.length;

    if (kind === 'stardust' && i % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = frac * 0.7;
      drawStarShape(ctx, pt.x, pt.y, Math.max(4, pt.r * frac * 0.7), i % 4 === 0 ? '#fde047' : '#38f8ff');
      ctx.restore();
      continue;
    }

    ctx.fillStyle = isRainbow
      ? `hsla(${(state.time * 240 + i * 22) % 360}, 95%, 65%, ${frac * 0.42})`
      : kind === 'neon'
        ? `rgba(255, 82, 217, ${frac * 0.36})`
        : kind === 'galaxy'
          ? `rgba(192, 38, 211, ${frac * 0.38})`
          : stage.isBlackHole
            ? `rgba(255, 158, 61, ${frac * 0.28})`
            : stage.isSpace
              ? `rgba(192, 132, 252, ${frac * 0.3})`
              : `rgba(148, 248, 255, ${frac * 0.26})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r * frac * 0.85, 0, Math.PI * 2);
    ctx.fill();

    if (kind === 'bubbles' && i % 3 === 0) {
      ctx.strokeStyle = `rgba(230, 254, 255, ${frac * 0.55})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = p.alpha;
    if (p.kind === 'bubble') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'star') {
      drawStarShape(ctx, p.x, p.y, p.r * 1.28, p.color);
    } else if (p.kind === 'coin') {
      ctx.translate(p.x, p.y);
      ctx.scale(Math.max(0.25, Math.abs(Math.cos(p.life * 10))), 1);
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'confetti') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 8);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawPopups(ctx, state) {
  for (const pop of state.popups) {
    const alpha = Math.min(1, pop.life / (pop.maxLife * 0.45));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${Math.round(24 * pop.scale)}px "Trebuchet MS", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(6, 18, 44, 0.72)';
    ctx.strokeText(pop.icon, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.icon, pop.x, pop.y);
    ctx.restore();
  }
}

function drawScreenPolish(ctx, state, stage, w, h, t) {
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.36, w * 0.5, h * 0.5, Math.max(w, h) * 0.74);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2, 8, 24, 0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // Smooth stage-evolution chromatic transition veil!
  if (state.stageTransition > 0.02) {
    ctx.save();
    ctx.globalAlpha = state.stageTransition * 0.28;
    const prevStage = STAGES[state.prevStageIndex] || stage;
    const tg = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
    tg.addColorStop(0, stage.accent);
    tg.addColorStop(1, prevStage.bgMid);
    ctx.fillStyle = tg;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Active mini-game border energy glow!
  if (state.activeEvent) {
    const pulse = 0.48 + Math.sin(t * 9) * 0.25;
    const col =
      state.activeEvent.type === 'bubble_frenzy' ? `rgba(94, 242, 255, ${pulse})` :
      state.activeEvent.type === 'rainbow_rush' ? `hsla(${(t * 240) % 360}, 100%, 62%, ${pulse})` :
      state.activeEvent.type === 'comet_rush' ? `rgba(56, 248, 255, ${pulse})` :
      state.activeEvent.type === 'supernova_chain' ? `rgba(255, 165, 40, ${pulse})` :
      state.activeEvent.type === 'boss_encounter' ? `rgba(255, 82, 217, ${pulse})` :
      `rgba(217, 70, 239, ${pulse})`;
    ctx.strokeStyle = col;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
  }

  if (state.camera.flash > 0.01) {
    ctx.save();
    ctx.globalAlpha = state.camera.flash * 0.52;
    ctx.fillStyle = state.camera.flashColor;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}
