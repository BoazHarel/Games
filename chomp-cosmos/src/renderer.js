/**
 * Chomp Cosmos — 60fps Atmospheric Canvas 2D Renderer
 *
 * Renders multi-layered parallax ocean & cosmic biomes, animated god rays,
 * dappled underwater caustics, lush foreground/background coral reefs & kelp,
 * sunken shipwrecks, neon abyssal vents, aligned sunset Sky-Breach ocean surface,
 * glowing space nebulae, starfields, black hole gravitational intake streams,
 * creatures, trails, particles, and mini-game celebration effects.
 */

import { STAGES } from './stages.js';
import { getPlayerVisualRadius, isEntityEdible, isEntityDangerous } from './sim.js';
import { drawPlayerCreature, drawNpcCreature, drawSpecialItem } from './sprites.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let width = 1340;
  let height = 800;
  let dpr = 1;

  // Deterministic decorative parallax elements generated once (zero per-frame alloc)
  const stars = Array.from({ length: 135 }, (_, i) => ({
    x: ((i * 197.3) % 1000) / 1000,
    y: ((i * 341.7) % 1000) / 1000,
    r: 1.1 + (i % 4) * 0.7,
    twinkle: i * 1.7,
    hue: i % 5 === 0 ? '#bae6fd' : i % 7 === 0 ? '#fde68a' : i % 11 === 0 ? '#f9a8d4' : '#ffffff',
    depth: 0.22 + (i % 3) * 0.25,
  }));

  const farReefHills = Array.from({ length: 16 }, (_, i) => ({
    xFrac: i / 15,
    h: 90 + ((i * 53) % 110),
    w: 140 + ((i * 37) % 110),
  }));

  const coralClusters = Array.from({ length: 22 }, (_, i) => ({
    x: i * 165 + ((i * 43) % 60),
    height: 62 + ((i * 47) % 92),
    width: 34 + ((i * 29) % 44),
    kind: i % 4, // 0: staghorn fan, 1: tube coral, 2: brain dome, 3: anemone
    hue: [345, 18, 172, 295, 42, 325][i % 6],
    phase: i * 0.75,
  }));

  const kelpStalks = Array.from({ length: 28 }, (_, i) => ({
    x: i * 130 + ((i * 31) % 50),
    height: 110 + ((i * 61) % 175),
    phase: i * 0.85,
    leaves: 5 + (i % 4),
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

    // 1. Rich Biome Sky / Ocean / Space Gradient Backdrop
    drawBackdrop(ctx, state, stage, width, height, t, stars);

    // 2. Parallax Scenic Underwater Depth Layer (ALWAYS visible in viewport!)
    if (!stage.isSpace && stage.biome !== 'surface') {
      drawViewportOceanScenery(ctx, state, stage, width, height, t, farReefHills, coralClusters, kelpStalks);
    }

    // 3. Camera Transform (with gentle screen shake on epic chomps/evolutions)
    const shakeX = state.camera.shake > 0 ? Math.sin(t * 60) * state.camera.shake * 0.6 : 0;
    const shakeY = state.camera.shake > 0 ? Math.cos(t * 53) * state.camera.shake * 0.6 : 0;

    ctx.save();
    ctx.translate(width * 0.5 + shakeX, height * 0.5 + shakeY);
    ctx.scale(state.camera.zoom, state.camera.zoom);
    ctx.translate(-state.camera.x, -state.camera.y);

    // 4. World-Space Ocean Surface (Stage 4 Sky Breach aligned perfectly with boats & islands!)
    if (stage.biome === 'surface') {
      drawSkyBreachOcean(ctx, state, stage, t);
    } else if (stage.biome === 'kelp') {
      drawSunkenShip(ctx, state.worldW * 0.58, state.worldH * 0.72, t);
    }

    // 5. Ambient Bubbles / Cosmic Dust Motes
    drawAmbientMotes(ctx, state, stage, t);

    // 6. Vortex Gravity Ripples & Relativistic Matter Streams (Black Hole / Vortex Feast!)
    if (stage.isBlackHole || state.activeEvent?.type === 'vortex_feast') {
      drawGravityRipplesAndStreams(ctx, state, t);
    }

    // 7. Player Silky Swim / Stardust Trail
    drawPlayerTrail(ctx, state, stage);

    // 8. Special Interactive Surprises (Pearls, Rainbow Stars, Treasure Clams, Frenzy Bubbles)
    for (const sp of state.specials) {
      drawSpecialItem(ctx, sp, t);
    }

    // 9. Creatures (Prey & Predators)
    for (const e of state.entities) {
      const edible = isEntityEdible(state, e);
      const dangerous = isEntityDangerous(state, e);
      drawNpcCreature(ctx, e, edible, dangerous, t);
    }

    // 10. Hero Player Creature!
    const pVisR = getPlayerVisualRadius(state);
    drawPlayerCreature(ctx, state, state.player.x, state.player.y, pVisR);

    // 11. Juicy Particles & Popups
    drawParticles(ctx, state);
    drawPopups(ctx, state);

    // 12. Subtle Touch/Pointer Guide Ripple
    if (state.phase === 'playing' && state.input.pointerActive) {
      const wx = state.camera.x + (state.input.pointerScreenX - width * 0.5) / state.camera.zoom;
      const wy = state.camera.y + (state.input.pointerScreenY - height * 0.5) / state.camera.zoom;
      const r = 14 + Math.sin(t * 8) * 4;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(wx, wy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // 13. Screen-Space Foreground Polish: Vignette + Flash + Active Mini-Game Border Shimmer
    drawScreenPolish(ctx, state, stage, width, height, t);

    ctx.restore();
  }

  return {
    resize,
    render,
  };
}

function drawBackdrop(ctx, state, stage, w, h, t, stars) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (stage.biome === 'surface') {
    // Pure Glorious Golden-Coral Sunset Sky! (World-space Ocean draws cleanly over the lower half!)
    grad.addColorStop(0, '#ff5e78');
    grad.addColorStop(0.32, '#ff9a5a');
    grad.addColorStop(0.65, '#ffd77a');
    grad.addColorStop(1, '#fff1b8');
  } else {
    grad.addColorStop(0, stage.bgTop);
    grad.addColorStop(0.5, stage.bgMid);
    grad.addColorStop(1, stage.bgBot);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (stage.isSpace) {
    // Lush colorful nebula clouds!
    const nebulae = stage.isBlackHole
      ? [
          [0.22, 0.3, 0.46, 'rgba(249, 115, 22, 0.25)'],
          [0.78, 0.64, 0.52, 'rgba(192, 38, 211, 0.28)'],
          [0.5, 0.45, 0.42, 'rgba(56, 189, 248, 0.18)'],
        ]
      : [
          [0.2, 0.34, 0.48, 'rgba(192, 132, 252, 0.32)'],
          [0.8, 0.26, 0.44, 'rgba(56, 248, 255, 0.24)'],
          [0.56, 0.78, 0.48, 'rgba(244, 114, 182, 0.24)'],
        ];
    for (const [nx, ny, nr, col] of nebulae) {
      const cx = nx * w + Math.sin(t * 0.15 + nx * 8) * 28;
      const cy = ny * h + Math.cos(t * 0.12 + ny * 8) * 18;
      const rad = Math.max(w, h) * nr;
      const ng = ctx.createRadialGradient(cx, cy, rad * 0.05, cx, cy, rad);
      ng.addColorStop(0, col);
      ng.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ng;
      ctx.fillRect(0, 0, w, h);
    }

    // Parallax twinkling starfield!
    for (const s of stars) {
      const px = ((s.x * w - state.camera.x * s.depth * 0.18) % w + w) % w;
      const py = ((s.y * h - state.camera.y * s.depth * 0.14) % h + h) % h;
      const alpha = 0.48 + Math.sin(t * 3 + s.twinkle) * 0.45;
      ctx.globalAlpha = Math.max(0.12, alpha);
      ctx.fillStyle = s.hue;
      ctx.beginPath();
      ctx.arc(px, py, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return;
  }

  // Stage 4 Sunset Sun & Soft Puffy Clouds
  if (stage.biome === 'surface') {
    const sunX = w * 0.72;
    const sunY = h * 0.22;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 190);
    sunGlow.addColorStop(0, '#fffce6');
    sunGlow.addColorStop(0.32, 'rgba(255, 224, 130, 0.85)');
    sunGlow.addColorStop(1, 'rgba(255, 160, 80, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 190, 0, Math.PI * 2);
    ctx.fill();

    // Puffy sunset clouds
    ctx.fillStyle = 'rgba(255, 244, 228, 0.5)';
    for (let c = 0; c < 5; c++) {
      const cx = ((c * 310 + t * 12) % (w + 260)) - 130;
      const cy = 46 + (c % 3) * 32;
      ctx.beginPath();
      ctx.arc(cx, cy, 32, 0, Math.PI * 2);
      ctx.arc(cx + 30, cy - 10, 40, 0, Math.PI * 2);
      ctx.arc(cx + 66, cy, 30, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  // Underwater Volumetric God Rays!
  if (stage.biome !== 'abyss') {
    ctx.save();
    for (let i = 0; i < 7; i++) {
      const rx = ((i + 0.25) / 7) * w + Math.sin(t * 0.45 + i * 1.3) * 38;
      const rayW = 48 + (i % 3) * 32;
      const rayGrad = ctx.createLinearGradient(rx, 0, rx + 120, h * 0.92);
      rayGrad.addColorStop(0, stage.rayColor);
      rayGrad.addColorStop(0.7, 'rgba(255,255,255,0.03)');
      rayGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(rx - rayW * 0.4, 0);
      ctx.lineTo(rx + rayW * 0.4, 0);
      ctx.lineTo(rx + rayW * 1.5 + 110, h);
      ctx.lineTo(rx - rayW * 0.2 + 110, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Stage 0 Tidepool Microscopic Bokeh Orbs
  if (stage.biome === 'tidepool') {
    for (let i = 0; i < 12; i++) {
      const bx = ((i * 211 + t * (8 + (i % 3) * 4)) % (w + 200)) - 100;
      const by = ((i * 137) % h) + Math.sin(t * 0.8 + i) * 20;
      const br = 38 + (i % 4) * 26;
      const g = ctx.createRadialGradient(bx, by, 4, bx, by, br);
      g.addColorStop(0, 'rgba(130, 255, 240, 0.16)');
      g.addColorStop(0.75, 'rgba(183, 255, 112, 0.08)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/**
 * Viewport-anchored parallax coral reefs, swaying kelp arches, distant sea cliffs,
 * and sunlit caustic wave ceiling — ensures EVERY underwater frame looks lush & alive!
 */
function drawViewportOceanScenery(ctx, state, stage, w, h, t, farReefHills, coralClusters, kelpStalks) {
  const camX = state.camera.x;
  const isAbyss = stage.biome === 'abyss';
  const isTidepool = stage.biome === 'tidepool';

  // Top shimmering sunlit water ceiling ripple (Reef & Kelp!)
  if (stage.biome === 'reef' || stage.biome === 'kelp') {
    const topGlow = ctx.createLinearGradient(0, 0, 0, 95);
    topGlow.addColorStop(0, 'rgba(195, 252, 255, 0.34)');
    topGlow.addColorStop(1, 'rgba(195, 252, 255, 0)');
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, w, 95);

    ctx.strokeStyle = 'rgba(220, 254, 255, 0.42)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 28) {
      const y = 18 + Math.sin((x + camX * 0.25) * 0.02 + t * 3.0) * 6;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Soft microscopic algae tendrils in Tidepool
  if (isTidepool) {
    ctx.strokeStyle = 'rgba(130, 255, 200, 0.22)';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const x = ((i * 220 - camX * 0.22) % (w + 180) + (w + 180)) % (w + 180) - 90;
      const sway = Math.sin(t * 1.4 + i) * 32;
      ctx.beginPath();
      ctx.moveTo(x, h + 10);
      ctx.quadraticCurveTo(x + sway, h - 110, x - sway * 0.7, h - 220);
      ctx.stroke();
    }
    return;
  }

  // Far parallax underwater ridge silhouette (0.18x camera speed)
  const span = w + 320;
  ctx.fillStyle = isAbyss ? 'rgba(24, 12, 72, 0.62)' : 'rgba(6, 52, 92, 0.44)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w + 40; x += 40) {
    const worldSample = x + camX * 0.18;
    const ridgeY = h - 78 - Math.sin(worldSample * 0.0055) * 44 - Math.cos(worldSample * 0.011) * 24;
    ctx.lineTo(x, ridgeY);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Mid-ground swaying kelp forest (0.38x camera speed)
  if (stage.biome === 'reef' || stage.biome === 'kelp') {
    const kelpSpan = 28 * 130;
    for (const k of kelpStalks) {
      const sx = ((k.x - camX * 0.38) % kelpSpan + kelpSpan) % kelpSpan - 120;
      if (sx < -120 || sx > w + 120) continue;
      const kh = Math.min(h * 0.46, k.height);
      const sway = Math.sin(t * 1.8 + k.phase) * 22;
      ctx.strokeStyle = stage.biome === 'kelp' ? 'rgba(34, 197, 134, 0.46)' : 'rgba(20, 184, 166, 0.38)';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, h + 6);
      ctx.quadraticCurveTo(sx + sway * 0.7, h - kh * 0.5, sx + sway, h - kh);
      ctx.stroke();

      // Kelp leaves along the stalk!
      ctx.fillStyle = stage.biome === 'kelp' ? 'rgba(52, 211, 153, 0.38)' : 'rgba(45, 212, 191, 0.32)';
      for (let lf = 1; lf <= k.leaves; lf++) {
        const f = lf / (k.leaves + 1);
        const lx = sx + sway * f;
        const ly = h - kh * f;
        const side = lf % 2 === 0 ? 1 : -1;
        ctx.beginPath();
        ctx.ellipse(lx + side * 14, ly, 15, 5.5, side * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Lush Vibrant Foreground Corals & Bioluminescent Abyss Mushrooms (0.55x camera speed)
  const coralSpan = 22 * 165;
  for (const c of coralClusters) {
    const cx = ((c.x - camX * 0.55) % coralSpan + coralSpan) % coralSpan - 100;
    if (cx < -100 || cx > w + 100) continue;
    const ch = Math.min(h * 0.24, c.height);
    const cw = c.width;
    const baseCol = isAbyss
      ? `hsla(${c.hue}, 95%, 60%, 0.62)`
      : `hsla(${c.hue}, 86%, 60%, 0.54)`;
    const tipCol = isAbyss
      ? `hsla(${(c.hue + 35) % 360}, 100%, 76%, 0.85)`
      : `hsla(${(c.hue + 25) % 360}, 95%, 74%, 0.7)`;

    if (c.kind === 0) {
      // Branching Staghorn Coral!
      ctx.strokeStyle = baseCol;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, h + 4);
      ctx.lineTo(cx, h - ch * 0.85);
      ctx.moveTo(cx, h - ch * 0.45);
      ctx.lineTo(cx - cw * 0.65, h - ch * 0.92);
      ctx.moveTo(cx, h - ch * 0.55);
      ctx.lineTo(cx + cw * 0.65, h - ch * 0.98);
      ctx.stroke();
    } else if (c.kind === 1) {
      // Tube / Glowing Mushroom Coral!
      ctx.fillStyle = baseCol;
      for (let tIdx = -1; tIdx <= 1; tIdx++) {
        const tx = cx + tIdx * 16;
        const th = ch * (tIdx === 0 ? 1 : 0.72);
        ctx.beginPath();
        ctx.roundRect(tx - 7, h - th, 14, th + 10, 7);
        ctx.fill();
        ctx.fillStyle = tipCol;
        ctx.beginPath();
        ctx.arc(tx, h - th, isAbyss ? 11 : 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = baseCol;
      }
    } else if (c.kind === 2) {
      // Sculpted Reef Dome Coral
      ctx.fillStyle = baseCol;
      ctx.beginPath();
      ctx.ellipse(cx, h + 4, cw * 1.05, ch * 0.68, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = tipCol;
      ctx.beginPath();
      ctx.arc(cx - cw * 0.28, h - ch * 0.25, 6, 0, Math.PI * 2);
      ctx.arc(cx + cw * 0.22, h - ch * 0.32, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Swaying Sea Anemone Tentacles!
      const sway = Math.sin(t * 2.8 + c.phase) * 9;
      ctx.strokeStyle = tipCol;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      for (let a = -2; a <= 2; a++) {
        ctx.beginPath();
        ctx.moveTo(cx + a * 8, h + 4);
        ctx.quadraticCurveTo(cx + a * 12 + sway, h - ch * 0.5, cx + a * 16 + sway * 1.4, h - ch * 0.75);
        ctx.stroke();
      }
    }
  }

  // Sandy sunlit seabed curve at the very bottom
  ctx.fillStyle = isAbyss ? 'rgba(18, 10, 56, 0.85)' : 'rgba(12, 82, 118, 0.68)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w + 40; x += 40) {
    const sy = h - 18 - Math.sin((x + camX * 0.65) * 0.01) * 9;
    ctx.lineTo(x, sy);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  void farReefHills;
  void span;
}

/**
 * Stage 4 Sky Breach: Perfectly aligned world-space Ocean Surface!
 * Sunset sky shines above `surfY`; translucent shimmering ocean & underwater sunbeams fill below `surfY`.
 */
function drawSkyBreachOcean(ctx, state, stage, t) {
  const W = state.worldW;
  const H = state.worldH;
  const sy = H * stage.surfaceYRatio;

  ctx.save();
  // Ocean water body from wave line all the way down past bottom edge
  const waterGrad = ctx.createLinearGradient(0, sy, 0, H + 300);
  waterGrad.addColorStop(0, 'rgba(16, 178, 212, 0.88)');
  waterGrad.addColorStop(0.28, 'rgba(9, 108, 162, 0.94)');
  waterGrad.addColorStop(1, 'rgba(4, 38, 76, 0.98)');
  ctx.fillStyle = waterGrad;
  ctx.beginPath();
  ctx.moveTo(-400, H + 500);
  for (let x = -400; x <= W + 400; x += 48) {
    ctx.lineTo(x, sy + Math.sin(x * 0.012 + t * 2.8) * 10);
  }
  ctx.lineTo(W + 400, H + 500);
  ctx.closePath();
  ctx.fill();

  // Underwater sunlit rays clipped cleanly BELOW the wave surface!
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 10; i++) {
    const rx = i * 320 + Math.sin(t * 0.5 + i) * 40;
    const rg = ctx.createLinearGradient(rx, sy, rx + 140, H);
    rg.addColorStop(0, 'rgba(255, 240, 170, 0.2)');
    rg.addColorStop(1, 'rgba(255, 240, 170, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(rx - 40, sy);
    ctx.lineTo(rx + 45, sy);
    ctx.lineTo(rx + 210, H + 200);
    ctx.lineTo(rx + 60, H + 200);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Glowing golden-white wave foam crest!
  ctx.strokeStyle = 'rgba(255, 252, 232, 0.88)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let x = -400; x <= W + 400; x += 36) {
    const wy = sy + Math.sin(x * 0.012 + t * 2.8) * 10;
    if (x === -400) ctx.moveTo(x, wy);
    else ctx.lineTo(x, wy);
  }
  ctx.stroke();
  ctx.restore();
}

function drawSunkenShip(ctx, x, y, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.08);
  ctx.fillStyle = 'rgba(10, 28, 60, 0.58)';
  ctx.beginPath();
  ctx.moveTo(-170, -45);
  ctx.lineTo(175, -55);
  ctx.lineTo(130, 28);
  ctx.lineTo(-135, 28);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-35, -185, 14, 145);
  ctx.fillRect(65, -145, 12, 100);
  const shimmer = 0.45 + Math.sin(t * 4) * 0.2;
  const g = ctx.createRadialGradient(-90, -52, 6, -90, -52, 65);
  g.addColorStop(0, `rgba(255, 215, 70, ${shimmer})`);
  g.addColorStop(1, 'rgba(255, 215, 70, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(-90, -52, 65, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAmbientMotes(ctx, state, stage, t) {
  for (const b of state.ambientBubbles) {
    if (stage.isSpace) {
      ctx.fillStyle = `rgba(220, 240, 255, ${b.alpha * 0.8})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = `rgba(215, 252, 255, ${b.alpha * 1.15})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 255, 255, ${b.alpha * 0.9})`;
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  void t;
}

function drawGravityRipplesAndStreams(ctx, state, t) {
  const px = state.player.x;
  const py = state.player.y;
  const baseR = getPlayerVisualRadius(state);
  const isBH = STAGES[state.stageIndex].isBlackHole;

  ctx.save();
  // Pulsing concentric gravitational wave rings
  for (let i = 0; i < 4; i++) {
    const phase = (t * 0.85 + i * 0.25) % 1;
    const rad = baseR * (6.4 - phase * 5.0);
    ctx.strokeStyle = isBH
      ? `rgba(255, 185, 80, ${phase * 0.34})`
      : `rgba(217, 70, 239, ${phase * 0.34})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Curved golden-violet gravitational intake streams pulling nearby planets/stars inward!
  for (const e of state.entities) {
    if (e.vortexPull > 0.1) {
      const midX = (e.x + px) * 0.5 - (py - e.y) * 0.24;
      const midY = (e.y + py) * 0.5 + (px - e.x) * 0.24;
      const g = ctx.createLinearGradient(e.x, e.y, px, py);
      g.addColorStop(0, `rgba(253, 224, 71, 0)`);
      g.addColorStop(0.5, `rgba(255, 175, 70, ${e.vortexPull * 0.45})`);
      g.addColorStop(1, `rgba(217, 70, 239, ${e.vortexPull * 0.72})`);
      ctx.strokeStyle = g;
      ctx.lineWidth = Math.max(2, e.radius * 0.16);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.quadraticCurveTo(midX, midY, px, py);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPlayerTrail(ctx, state, stage) {
  const trail = state.player.trail;
  if (trail.length < 2) return;
  const isRainbow = state.activeEvent?.type === 'rainbow_rush';

  for (let i = 0; i < trail.length; i++) {
    const pt = trail[i];
    const frac = i / trail.length;
    ctx.fillStyle = isRainbow
      ? `hsla(${(state.time * 240 + i * 22) % 360}, 95%, 65%, ${frac * 0.36})`
      : stage.isBlackHole
        ? `rgba(255, 158, 61, ${frac * 0.24})`
        : stage.isSpace
          ? `rgba(192, 132, 252, ${frac * 0.28})`
          : `rgba(148, 248, 255, ${frac * 0.22})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r * frac * 0.85, 0, Math.PI * 2);
    ctx.fill();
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
    } else if (p.kind === 'star') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? p.r * 1.25 : p.r * 0.55;
        const sx = p.x + Math.cos(a) * rad;
        const sy = p.y + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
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
    ctx.font = `bold ${Math.round(24 * pop.scale)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.icon, pop.x, pop.y);
    ctx.restore();
  }
}

function drawScreenPolish(ctx, state, stage, w, h, t) {
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.36, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2, 8, 24, 0.3)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  if (state.activeEvent) {
    const pulse = 0.48 + Math.sin(t * 9) * 0.25;
    const col =
      state.activeEvent.type === 'bubble_frenzy' ? `rgba(94, 242, 255, ${pulse})` :
      state.activeEvent.type === 'rainbow_rush' ? `hsla(${(t * 240) % 360}, 100%, 62%, ${pulse})` :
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
  void stage;
}
