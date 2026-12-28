/**
 * Chomp Cosmos v2 — Hybrid 60fps Painted-World + Live Atmospheric FX Renderer
 *
 * Composites all 10 Pixar/Ghibli-painted WebP biome worlds with smooth parallax
 * panning and cross-fade realm transitions UNDERNEATH real-time animated caustics,
 * volumetric light shafts, falling snow/dust/petals, twinkling diffraction stars,
 * swaying foreground kelp/flora accents, soaring seagulls, relativistic black-hole
 * accretion streams, expanding shockwaves, and 56 bespoke 3D-shaded heroes!
 */

import { REALMS, STAGES } from './stages.js';
import { getActivePlayers, getPlayerVisualRadius, isEntityEdible, isEntityDangerous } from './sim.js';
import { areSpritesLoaded, getVignetteSprite, drawCachedGlow } from './sprite-art.js';
import {
  drawPlayerCreature,
  drawPetSidekick,
  drawNpcCreature,
  drawSpecialItem,
  drawTreasureBursts,
  drawRealmEncounter,
  drawHelperBuddy,
  drawBossEncounter,
  drawStarShape,
} from './sprites.js';
import {
  drawRealmGimmicks,
  drawMiniGameSpectacle,
  drawTitleDiorama,
  drawVictoryFinaleCanvas,
} from './gimmicks-render.js';
import { drawRealmCritters, drawMiniNote } from './critters-render.js';
import {
  getStageTheme,
  drawStageMidground,
  drawStageForegroundFrame,
} from './stage-themes.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let width = 1340;
  let height = 800;
  let dpr = 1;

  // Pre-scaled offscreen backdrop cache (avoids per-frame WebP resampling + redundant full-screen fills!)
  const bgCache = new Map();
  let bgCacheKey = '';
  let cachedVignetteGrad = null;
  let cachedVignetteKey = '';

  // Preload all 10 painted WebP biome backdrops cleanly (non-blocking, instant gradient fallback)
  const bgImages = new Map();
  if (typeof Image !== 'undefined') {
    for (const realm of REALMS) {
      const img = new Image();
      img.decoding = 'async';
      img.src = realm.bgAsset;
      bgImages.set(realm.id, img);
    }
  }

  // Deterministic live atmospheric layers (zero per-frame allocation)
  const stars = Array.from({ length: 140 }, (_, i) => ({
    x: ((i * 197.3) % 1000) / 1000,
    y: ((i * 341.7) % 1000) / 1000,
    r: 0.9 + (i % 4) * 0.72,
    twinkle: i * 1.7,
    sparkle: i % 10 === 0,
    hue: i % 5 === 0 ? '#bae6fd' : i % 7 === 0 ? '#fde68a' : i % 9 === 0 ? '#f9a8d4' : '#ffffff',
    depth: 0.16 + (i % 3) * 0.24,
  }));

  const kelpStalks = Array.from({ length: 16 }, (_, i) => ({
    x: i * 165 + ((i * 31) % 48),
    height: 115 + ((i * 53) % 135),
    phase: i * 0.9,
    leaves: 5 + (i % 3),
  }));

  const seagulls = Array.from({ length: 7 }, (_, i) => ({
    x: i * 240,
    yFrac: 0.1 + ((i * 29) % 28) / 100,
    speed: 34 + (i % 3) * 14,
    scale: 0.78 + (i % 3) * 0.24,
    phase: i * 1.4,
  }));

  // Deterministic zero-allocation Realm Weather & Ambient Spectacle table (shared across all 10 realms!)
  const weatherMotes = Array.from({ length: 44 }, (_, i) => ({
    xFrac: ((i * 173.7 + 41) % 1000) / 1000,
    yFrac: ((i * 293.1 + 19) % 1000) / 1000,
    size: 3.2 + (i % 6) * 2.1,
    speed: 18 + (i % 5) * 11,
    drift: 12 + (i % 4) * 8,
    phase: i * 1.37,
    spin: (i % 2 === 0 ? 1 : -1) * (0.6 + (i % 4) * 0.28),
    hue: (i * 47) % 360,
    variant: i % 4,
  }));

  const shootingStars = Array.from({ length: 5 }, (_, i) => ({
    offset: i * 0.2,
    startX: [0.34, 0.84, 0.62, 0.28, 0.90][i],
    startY: [0.16, 0.22, 0.56, 0.64, 0.38][i],
    dx: [-0.26, -0.30, -0.28, -0.22, -0.32][i],
    dy: [0.14, 0.16, 0.14, 0.12, 0.16][i],
    len: [148, 168, 136, 128, 156][i],
    hue: ['#38f8ff', '#fde047', '#ff79c6', '#a78bfa', '#7ef9ff'][i],
  }));

  function resize(viewW, viewH) {
    width = Math.max(320, Math.round(viewW));
    height = Math.max(240, Math.round(viewH));
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const nextKey = `${width}x${height}@${dpr}`;
    if (nextKey !== bgCacheKey) {
      bgCache.clear();
      bgCacheKey = nextKey;
    }
    cachedVignetteGrad = null;
    cachedVignetteKey = '';
  }

  function getCachedBackdrop(stage, img, scrimAlpha, stageTint) {
    if (!img || !img.complete || img.naturalWidth === 0 || typeof document === 'undefined') return null;
    const cacheId = `${stage.id}`;
    const cached = bgCache.get(cacheId);
    if (cached) return cached;
    // Keep cache compact (max 4 recent stages so memory stays tiny)
    if (bgCache.size >= 4) {
      const oldestKey = bgCache.keys().next().value;
      bgCache.delete(oldestKey);
    }

    const overscan = 1.1;
    const targetW = width * overscan;
    const targetH = height * overscan;
    const imgAspect = img.naturalWidth / img.naturalHeight;
    const viewAspect = targetW / targetH;
    let drawW, drawH;
    if (imgAspect > viewAspect) {
      drawH = targetH;
      drawW = drawH * imgAspect;
    } else {
      drawW = targetW;
      drawH = drawW / imgAspect;
    }
    const cw = Math.max(1, Math.round(drawW));
    const ch = Math.max(1, Math.round(drawH));
    const off = document.createElement('canvas');
    off.width = Math.round(cw * dpr);
    off.height = Math.round(ch * dpr);
    const octx = off.getContext('2d', { alpha: false });
    octx.drawImage(img, 0, 0, off.width, off.height);
    if (scrimAlpha > 0) {
      octx.fillStyle = `rgba(4, 14, 34, ${scrimAlpha})`;
      octx.fillRect(0, 0, off.width, off.height);
    }
    // Bake per-stage atmospheric tint + vignette ONCE into the cached backdrop (eliminates 2.14M alpha pixels/frame!)
    if (stageTint) {
      octx.fillStyle = stageTint;
      octx.fillRect(0, 0, off.width, off.height);
    }
    const vig = octx.createRadialGradient(
      off.width * 0.5, off.height * 0.5, Math.min(off.width, off.height) * 0.36,
      off.width * 0.5, off.height * 0.5, Math.max(off.width, off.height) * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2, 8, 24, 0.30)');
    octx.fillStyle = vig;
    octx.fillRect(0, 0, off.width, off.height);

    const entry = { canvas: off, drawW: cw, drawH: ch, bakedTintAndVignette: true };
    bgCache.set(cacheId, entry);
    return entry;
  }

  function getCachedVignette() {
    const key = `${width}x${height}`;
    if (cachedVignetteGrad && cachedVignetteKey === key) return cachedVignetteGrad;
    const vig = ctx.createRadialGradient(
      width * 0.5, height * 0.5, Math.min(width, height) * 0.38,
      width * 0.5, height * 0.5, Math.max(width, height) * 0.74
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2, 8, 24, 0.32)');
    cachedVignetteGrad = vig;
    cachedVignetteKey = key;
    return vig;
  }

  function areImagesLoaded() {
    let loaded = 0;
    for (const img of bgImages.values()) {
      if (img.complete && img.naturalWidth > 0) loaded++;
    }
    return { loaded, total: bgImages.size };
  }

  function render(state) {
    const stage = STAGES[state.stageIndex] || STAGES[0];
    const t = state.time;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Title Screen: Vibrant Animated Multi-Realm Live Diorama!
    if (state.phase === 'title') {
      drawTitleDiorama(ctx, state, width, height, t, bgImages);
      ctx.restore();
      return;
    }

    // 1. Lush Painted Biome Backdrop + Smooth Cross-Fade Realm Transitions + Live Parallax FX
    const bakedBackdrop = drawHybridBackdrop(ctx, state, stage, width, height, t, bgImages, stars, seagulls, kelpStalks, getCachedBackdrop, dpr);

    // 1b. Bespoke Per-Stage Lighting Mood & Parallax Midground Landmarks (all 56 stages!)
    drawStageMidground(ctx, state, stage, width, height, t, bakedBackdrop);

    // 1c. Realm Weather & Ambient Spectacles (gentle, readable, 60fps across all 10 realms!)
    drawRealmWeatherSpectacle(ctx, state, stage, width, height, t, weatherMotes, shootingStars);

    // 2. Camera Transform (smooth scale + impact shake)
    const shakeX = state.camera.shake > 0 ? Math.sin(t * 60) * state.camera.shake * 0.6 : 0;
    const shakeY = state.camera.shake > 0 ? Math.cos(t * 53) * state.camera.shake * 0.6 : 0;

    ctx.save();
    ctx.translate(width * 0.5 + shakeX, height * 0.5 + shakeY);
    ctx.scale(state.camera.zoom, state.camera.zoom);
    ctx.translate(-state.camera.x, -state.camera.y);

    // Compute camera AABB bounds once for fast viewport culling!
    const invZoom = 1 / Math.max(0.4, state.camera.zoom);
    const cullPad = 170;
    const viewMinX = state.camera.x - width * 0.5 * invZoom - cullPad;
    const viewMaxX = state.camera.x + width * 0.5 * invZoom + cullPad;
    const viewMinY = state.camera.y - height * 0.5 * invZoom - cullPad;
    const viewMaxY = state.camera.y + height * 0.5 * invZoom + cullPad;

    // 3. World-Space Water Surface in Sky Breach Realm
    if (stage.biome === 'sky' && stage.hasWaterSurface) {
      drawSkyBreachWaterline(ctx, state, stage, t);
    }

    // 4. Ambient Live Motes (Viewport-culled!)
    drawAmbientMotes(ctx, state, stage, t, viewMinX, viewMaxX, viewMinY, viewMaxY);

    // 4b. Interactive Realm Gimmicks & World Toys (Boost Strips, Reef Currents, Cushions, Swirl Wells!)
    drawRealmGimmicks(ctx, state, t);

    // 4c. Interactive Background Critters / Props (Waving Crab, Traffic Light, Soup Pot, Winking Moon, etc.)
    drawRealmCritters(ctx, state, t, viewMinX, viewMaxX, viewMinY, viewMaxY);

    // 5. Vortex Gravity Ripples & Rainbow-Magnet Streams (Black Hole / Vortex Feast / Super Chomp Fever!)
    if (stage.isBlackHole || state.activeEvent?.type === 'vortex_feast' || (state.feverTimer || 0) > 0) {
      drawGravityRipplesAndStreams(ctx, state, t);
    }

    // 5b. Realm-Portal Swirling Vortex Burst behind Hero during Evolution Cinema or Tap-to-Warp Arrival!
    if (state.evoCinema && state.evoCinema.timer > 0) {
      drawEvolutionPortalBurst(ctx, state, t);
    }
    if (state.warpPortal && state.warpPortal.timer > 0) {
      drawWarpPortal(ctx, state, t);
    }

    // 6. Expanding Cinematic Shockwaves
    drawShockwaves(ctx, state);

    // 7. Custom Cosmetic Swim / Stardust / Rainbow Trail (both brothers in Co-op!)
    drawPlayerTrail(ctx, state, stage, state.player);
    if (state.player2) {
      drawPlayerTrail(ctx, state, stage, state.player2);
    }

    // 8. Special Interactive Surprises (Viewport-culled!) + Open Chest / Cracked Egg Bursts!
    for (const sp of state.specials) {
      if (sp.x < viewMinX || sp.x > viewMaxX || sp.y < viewMinY || sp.y > viewMaxY) continue;
      drawSpecialItem(ctx, sp, t);
    }
    drawTreasureBursts(ctx, state, t);

    // 9. Giant Boss Encounter, Defeated Dizzy-Stars Linger, Mid-Realm Random Encounter & Friendly Helper Buddy
    if (state.boss) {
      drawBossEncounter(ctx, state.boss, t);
    } else if (state.defeatedBossFx && state.defeatedBossFx.timer > 0) {
      drawBossEncounter(ctx, state.defeatedBossFx, t);
    }
    if (state.encounter) {
      drawRealmEncounter(ctx, state.encounter, t);
    }
    if (state.helper) {
      drawHelperBuddy(ctx, state.helper, t);
    }

    // 10. Creatures & Funny Theme Objects (Viewport-culled!)
    const discoActive = (state.discoTimer || 0) > 0;
    for (const e of state.entities) {
      if (e.x < viewMinX || e.x > viewMaxX || e.y < viewMinY || e.y > viewMaxY) continue;
      const edible = isEntityEdible(state, e);
      const dangerous = isEntityDangerous(state, e);
      if (discoActive) {
        // Funky Disco Party bounce & silly neon party sunglasses on EVERY creature!
        ctx.save();
        const groovy = Math.sin(t * 14 + e.id * 1.3) * 0.14;
        ctx.translate(e.x, e.y + Math.sin(t * 12 + e.id) * 4);
        ctx.rotate(groovy);
        ctx.translate(-e.x, -e.y);
        drawNpcCreature(ctx, e, edible, dangerous, t, stage.isTopDown);
        drawDiscoShades(ctx, e.x, e.y - e.radius * 0.15, Math.max(12, e.radius * 0.72), t, e.id);
        ctx.restore();
      } else {
        drawNpcCreature(ctx, e, edible, dangerous, t, stage.isTopDown);
      }
    }

    // 10b. Juicy Particles rendered BEHIND active players (Viewport-culled & zero per-particle save/restore!)
    drawParticles(ctx, state, viewMinX, viewMaxX, viewMinY, viewMaxY);

    // 11. Hero Player Character(s) & Adorable Pet Sidekicks!
    const pVisR = getPlayerVisualRadius(state);
    const petR = Math.max(16, Math.min(25, pVisR * 0.48));
    if (state.player.pet) {
      drawPetSidekick(ctx, state.player.pet, petR, t, false);
    }
    if (state.player2?.pet) {
      drawPetSidekick(ctx, state.player2.pet, petR, t, true);
    }
    if (state.isCoop && state.player2 && state.teamWave && state.teamWave.timer > 0) {
      drawCoopRainbowTeamWave(ctx, state, t);
    } else if (state.isCoop && state.player2 && ((state.player.highFiveTimer || 0) > 0 || (state.highFiveFlash || 0) > 0)) {
      drawHighFiveSparkleLink(ctx, state.player, state.player2, t, state.highFiveFlash || 0);
    }
    if (state.isCoop && state.player2 && state.siblingBurst && state.siblingBurst.timer > 0) {
      drawSiblingSparkleBurst(ctx, state, t);
    }
    drawPlayerCreature(ctx, state, state.player.x, state.player.y, pVisR, state.player);
    if (state.player2) {
      drawPlayerCreature(ctx, state, state.player2.x, state.player2.y, pVisR, state.player2);
    }

    // 11b. Foreground Musical Notes from Honk Emotes & Critter Cheers (crisp & never hidden behind halos!)
    drawForegroundMusicNotes(ctx, state, viewMinX, viewMaxX, viewMinY, viewMaxY);

    // 12. Floating Popups (auto-cleared above player crowns so labels never cover a brother!)
    drawPopups(ctx, state);

    // 13. Subtle Shimmering Touch/Pointer Ripple Guides (Color-coded per brother in Co-op!)
    if (state.phase === 'playing' && state.input.pointerActive) {
      const wx = state.camera.x + (state.input.pointerScreenX - width * 0.5) / state.camera.zoom;
      const wy = state.camera.y + (state.input.pointerScreenY - height * 0.5) / state.camera.zoom;
      const r = 15 + Math.sin(t * 8) * 4;
      ctx.strokeStyle = state.isCoop ? 'rgba(253, 224, 71, 0.85)' : 'rgba(255, 255, 255, 0.68)';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(wx, wy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(56, 248, 255, 0.62)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(wx, wy, r * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (state.phase === 'playing' && state.isCoop && state.input2?.pointerActive) {
      const wx2 = state.camera.x + (state.input2.pointerScreenX - width * 0.5) / state.camera.zoom;
      const wy2 = state.camera.y + (state.input2.pointerScreenY - height * 0.5) / state.camera.zoom;
      const r2 = 15 + Math.cos(t * 8) * 4;
      ctx.strokeStyle = 'rgba(255, 123, 84, 0.88)';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(wx2, wy2, r2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 82, 217, 0.65)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(wx2, wy2, r2 * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // 13b. Per-Stage Subtle Foreground Framing Accents & Disco Party Spotlights!
    drawStageForegroundFrame(ctx, state, stage, width, height, t);
    if ((state.discoTimer || 0) > 0) {
      drawDiscoPartyOverlay(ctx, state, width, height, t);
    }

    // 14. Screen-Space Foreground Polish: Vignette (skipped when already baked into backdrop!), Evolution Chromatic Flash & Mini-Game Shimmer
    drawScreenPolish(ctx, state, stage, width, height, t, getCachedVignette, bakedBackdrop);

    // 15. Mini-Game Entrance Spectacle & Celebratory Reward Shower (Icon-Only, Non-Blocking)
    drawMiniGameSpectacle(ctx, state, width, height, t);

    // 16. Stage 56/56 Grand Finale & Boss Victory Snapshot Cosmic Fireworks & Confetti Rain!
    if (state.phase === 'victory' || state.snapshotActive) {
      drawVictoryFinaleCanvas(ctx, state, width, height, t);
    }

    ctx.restore();
  }

  return {
    resize,
    render,
    areImagesLoaded,
    areSpritesLoaded,
  };
}

function drawCoverImageParallax(ctx, img, w, h, camX, camY, worldW, worldH, alpha = 1) {
  if (!img || !img.complete || img.naturalWidth === 0) return false;
  const overscan = 1.1;
  const targetW = w * overscan;
  const targetH = h * overscan;
  const imgAspect = img.naturalWidth / img.naturalHeight;
  const viewAspect = targetW / targetH;

  let drawW, drawH;
  if (imgAspect > viewAspect) {
    drawH = targetH;
    drawW = drawH * imgAspect;
  } else {
    drawW = targetW;
    drawH = drawW / imgAspect;
  }

  const maxOffX = Math.max(0, (drawW - w) * 0.5);
  const maxOffY = Math.max(0, (drawH - h) * 0.5);
  const normX = worldW > 0 ? (camX / worldW) * 2 - 1 : 0;
  const normY = worldH > 0 ? (camY / worldH) * 2 - 1 : 0;
  const ox = -maxOffX - normX * maxOffX * 0.65;
  const oy = -maxOffY - normY * maxOffY * 0.65;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, ox, oy, drawW, drawH);
  ctx.restore();
  return true;
}

function drawCoverCachedParallax(ctx, entry, w, h, camX, camY, worldW, worldH, dpr, alpha = 1) {
  if (!entry) return false;
  const maxOffX = Math.max(0, (entry.drawW - w) * 0.5);
  const maxOffY = Math.max(0, (entry.drawH - h) * 0.5);
  const normX = worldW > 0 ? (camX / worldW) * 2 - 1 : 0;
  const normY = worldH > 0 ? (camY / worldH) * 2 - 1 : 0;
  const sx = Math.max(0, Math.min(entry.canvas.width - Math.round(w * dpr), Math.round((maxOffX + normX * maxOffX * 0.65) * dpr)));
  const sy = Math.max(0, Math.min(entry.canvas.height - Math.round(h * dpr), Math.round((maxOffY + normY * maxOffY * 0.65) * dpr)));
  const sw = Math.round(w * dpr);
  const sh = Math.round(h * dpr);

  if (alpha < 0.999) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(entry.canvas, sx, sy, sw, sh, 0, 0, w, h);
    ctx.restore();
  } else {
    ctx.drawImage(entry.canvas, sx, sy, sw, sh, 0, 0, w, h);
  }
  return true;
}

function drawHybridBackdrop(ctx, state, stage, w, h, t, bgImages, stars, seagulls, kelpStalks, getCachedBackdrop, dpr = 1) {
  const scrimAlpha = stage.isSpace ? 0.12 : stage.isTopDown ? 0.06 : 0.08;
  const stageTint = getStageTheme(stage.index)?.tint || '';
  const curImg = bgImages.get(stage.realmId);
  const cachedCur = getCachedBackdrop ? getCachedBackdrop(stage, curImg, scrimAlpha, stageTint) : null;
  let bakedTintAndVignette = false;

  if (cachedCur) {
    // Fast 1:1 pre-scaled pixel-aligned blit (with scrim + stage tint + vignette already baked in!)
    drawCoverCachedParallax(ctx, cachedCur, w, h, state.camera.x, state.camera.y, state.worldW, state.worldH, dpr, 1);
    bakedTintAndVignette = Boolean(cachedCur.bakedTintAndVignette);
  } else {
    // Fallback gradient before image decode completes
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, stage.bgTop);
    grad.addColorStop(0.5, stage.bgMid);
    grad.addColorStop(1, stage.bgBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    drawCoverImageParallax(ctx, curImg, w, h, state.camera.x, state.camera.y, state.worldW, state.worldH, 1);
    ctx.fillStyle = `rgba(4, 14, 34, ${scrimAlpha})`;
    ctx.fillRect(0, 0, w, h);
  }

  // Smooth cross-fade from previous realm's painted world when evolving across realms!
  if (state.realmTransition > 0.02 && state.prevRealmIndex !== stage.realmIndex) {
    const prevRealm = REALMS[state.prevRealmIndex];
    if (prevRealm) {
      const prevImg = bgImages.get(prevRealm.id);
      const prevScrim = prevRealm.isSpace ? 0.12 : prevRealm.isTopDown ? 0.06 : 0.08;
      const cachedPrev = getCachedBackdrop ? getCachedBackdrop({ id: `realm_${prevRealm.id}` }, prevImg, prevScrim, '') : null;
      if (cachedPrev) {
        drawCoverCachedParallax(ctx, cachedPrev, w, h, state.camera.x, state.camera.y, state.worldW, state.worldH, dpr, state.realmTransition);
      } else {
        drawCoverImageParallax(ctx, prevImg, w, h, state.camera.x, state.camera.y, state.worldW, state.worldH, state.realmTransition);
      }
    }
  }

  // LIVE ANIMATED ATMOSPHERIC FX OVERLAY PER REALM!
  if (stage.isSpace) {
    // Parallax twinkling starfield with diffraction cross-sparkles!
    for (const s of stars) {
      const px = ((s.x * w - state.camera.x * s.depth * 0.18) % w + w) % w;
      const py = ((s.y * h - state.camera.y * s.depth * 0.14) % h + h) % h;
      const alpha = 0.45 + Math.sin(t * 3.1 + s.twinkle) * 0.48;
      ctx.globalAlpha = Math.max(0.16, alpha);
      ctx.fillStyle = s.hue;
      ctx.beginPath();
      ctx.arc(px, py, s.r, 0, Math.PI * 2);
      ctx.fill();
      if (s.sparkle && alpha > 0.65) {
        ctx.strokeStyle = s.hue;
        ctx.lineWidth = 1.2;
        const len = s.r * 3.5;
        ctx.beginPath();
        ctx.moveTo(px - len, py); ctx.lineTo(px + len, py);
        ctx.moveTo(px, py - len); ctx.lineTo(px, py + len);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // Periodic graceful shooting star!
    const shootCycle = (t * 0.28) % 1;
    if (shootCycle < 0.22) {
      const p = shootCycle / 0.22;
      const sx = w * (0.88 - p * 0.48);
      const sy = h * (0.1 + p * 0.28);
      const sg = ctx.createLinearGradient(sx, sy, sx + 95, sy - 54);
      sg.addColorStop(0, 'rgba(255,255,255,0.95)');
      sg.addColorStop(1, 'rgba(56,248,255,0)');
      ctx.strokeStyle = sg;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 95, sy - 54);
      ctx.stroke();
    }
    return bakedTintAndVignette;
  }

  // Sunlit underwater caustic ribbons (batched single translucent pass — zero per-frame linear gradients!)
  if (stage.biome === 'micro' || stage.biome === 'reef') {
    ctx.fillStyle = 'rgba(210, 255, 250, 0.085)';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const rx = ((i + 0.2) / 6) * w + Math.sin(t * 0.55 + i * 1.4) * 42;
      const rayW = 48 + (i % 3) * 28;
      ctx.moveTo(rx - rayW * 0.4, 0);
      ctx.lineTo(rx + rayW * 0.4, 0);
      ctx.lineTo(rx + rayW * 1.2 + 95, h * 0.78);
      ctx.lineTo(rx - rayW * 0.1 + 95, h * 0.78);
      ctx.closePath();
    }
    ctx.fill();
    // Live undulating caustic wave line along top edge
    ctx.strokeStyle = 'rgba(235, 255, 255, 0.42)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 36) {
      const y = 14 + Math.sin((x + state.camera.x * 0.22) * 0.02 + t * 3.0) * 6;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else if (stage.biome === 'sky') {
    // Animated soaring seagulls across the painted Ghibli sunset sky!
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
  } else if (stage.biome === 'ice') {
    // Subtle shimmering icy reflection band sweeping softly across the top-down rink surface (zero per-frame gradient!)
    const sheenX = ((t * 48) % (w + 420)) - 210;
    ctx.fillStyle = 'rgba(224, 249, 255, 0.055)';
    ctx.fillRect(sheenX, 0, 220, h);
  } else if (stage.biome === 'world') {
    // Gentle sunlit ocean glints shimmering across the top-down storybook world map!
    ctx.save();
    for (let i = 0; i < 14; i++) {
      const gx = ((i * 197 + t * 12) % (w - 80)) + 40;
      const gy = ((i * 113 + 70) % (h - 120)) + 60;
      const pulse = Math.max(0, Math.sin(t * 2.4 + i * 1.7));
      if (pulse < 0.2) continue;
      ctx.strokeStyle = `rgba(255, 252, 224, ${pulse * 0.34})`;
      ctx.lineWidth = 2;
      const len = 8 + pulse * 10;
      ctx.beginPath();
      ctx.moveTo(gx - len, gy); ctx.lineTo(gx + len, gy);
      ctx.stroke();
    }
    ctx.restore();
  } else if (stage.biome === 'livingroom' || stage.biome === 'wheels' || stage.biome === 'kitchen') {
    // Soft warm sunlit diagonal light glints across top-down surfaces (single batched path!)
    ctx.fillStyle = 'rgba(255, 248, 210, 0.05)';
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const rx = w * (0.22 + i * 0.28) + Math.sin(t * 0.35 + i) * 20;
      ctx.moveTo(rx - 40, 0); ctx.lineTo(rx + 40, 0);
      ctx.lineTo(rx + 210, h * 0.78); ctx.lineTo(rx + 90, h * 0.78);
      ctx.closePath();
    }
    ctx.fill();
  }
  return bakedTintAndVignette;
}

function drawSkyBreachWaterline(ctx, state, stage, t) {
  const W = state.worldW;
  const H = state.worldH;
  const sy = H * stage.surfaceYRatio;

  ctx.save();
  // 1. Rich Sunlit Tropical Sunset Ocean Fill with warm golden horizon glow!
  const waterGrad = ctx.createLinearGradient(0, sy, 0, H + 300);
  waterGrad.addColorStop(0, 'rgba(34, 211, 238, 0.78)');
  waterGrad.addColorStop(0.22, 'rgba(14, 152, 202, 0.88)');
  waterGrad.addColorStop(0.62, 'rgba(7, 89, 146, 0.95)');
  waterGrad.addColorStop(1, 'rgba(5, 42, 86, 0.98)');
  ctx.fillStyle = waterGrad;
  ctx.beginPath();
  ctx.moveTo(-400, H + 500);
  for (let x = -400; x <= W + 400; x += 44) {
    ctx.lineTo(x, sy + Math.sin(x * 0.012 + t * 2.8) * 10);
  }
  ctx.lineTo(W + 400, H + 500);
  ctx.closePath();
  ctx.fill();

  // 2. Warm Sunset Golden Sun-Path Shimmer fanning across the ocean surface!
  const sunX = W * 0.44;
  const sunPath = ctx.createRadialGradient(sunX, sy + 18, 25, sunX, sy + 160, 440);
  sunPath.addColorStop(0, 'rgba(255, 236, 155, 0.48)');
  sunPath.addColorStop(0.5, 'rgba(251, 146, 60, 0.20)');
  sunPath.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = sunPath;
  ctx.fillRect(-400, sy, W + 800, H - sy + 300);

  // 3. Underwater Glowing Coral Reef Silhouettes & Swaying Kelp beneath the crystal-clear waves!
  for (let i = 0; i < 14; i++) {
    const cx = -120 + i * 245;
    const cy = sy + 135 + (i % 3) * 42;
    const cw = 95 + (i % 3) * 40;
    // Soft turquoise-indigo reef mound
    ctx.fillStyle = i % 2 === 0 ? 'rgba(6, 78, 118, 0.48)' : 'rgba(14, 116, 144, 0.42)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 55, cw, 54, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    // Colorful glowing underwater coral fans!
    const coralCol = i % 3 === 0 ? 'rgba(251, 113, 133, 0.42)' : i % 3 === 1 ? 'rgba(253, 224, 71, 0.36)' : 'rgba(45, 212, 191, 0.44)';
    ctx.strokeStyle = coralCol;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let b = -1; b <= 1; b++) {
      const sway = Math.sin(t * 2 + i + b) * 7;
      ctx.beginPath();
      ctx.moveTo(cx + b * 24, cy + 16);
      ctx.quadraticCurveTo(cx + b * 36 + sway, cy - 14, cx + b * 44 + sway, cy - 36);
      ctx.stroke();
    }
  }

  // 4. Underwater Playful Gliding Manta Ray & Schooling Fish Silhouettes!
  ctx.fillStyle = 'rgba(165, 243, 252, 0.24)';
  for (let i = 0; i < 6; i++) {
    const fx = ((i * 420 + t * 54) % (W + 400)) - 200;
    const fy = sy + 72 + (i % 3) * 44 + Math.sin(t * 2.4 + i) * 12;
    ctx.beginPath();
    ctx.moveTo(fx + 28, fy);
    ctx.quadraticCurveTo(fx, fy - 24, fx - 24, fy);
    ctx.quadraticCurveTo(fx, fy + 24, fx + 28, fy);
    ctx.fill();
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.24)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(fx - 22, fy); ctx.lineTo(fx - 52, fy + Math.sin(t * 5 + i) * 6); ctx.stroke();
  }

  // 5. Storybook Tropical Archipelago Islets with Palm Trees, Tiny Lighthouse & Bobbing Sailboats along the Wave Crest!
  for (let i = 0; i < 4; i++) {
    const ix = W * (0.16 + i * 0.23);
    const bob = Math.sin(t * 2.2 + i * 1.7) * 5;
    const iy = sy + Math.sin(ix * 0.012 + t * 2.8) * 9 + bob;
    ctx.save();
    ctx.translate(ix, iy);
    // Warm golden sandy dome island
    const sandG = ctx.createLinearGradient(0, -28, 0, 8);
    sandG.addColorStop(0, '#fef08a'); sandG.addColorStop(0.55, '#f59e0b'); sandG.addColorStop(1, '#d97706');
    ctx.fillStyle = sandG;
    ctx.beginPath(); ctx.arc(0, 6, 62, Math.PI, 0); ctx.closePath(); ctx.fill();
    // Lush emerald grass cap
    ctx.fillStyle = '#22c55e';
    ctx.beginPath(); ctx.ellipse(0, -16, 48, 16, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
    if (i % 2 === 0) {
      // Swaying tropical palm tree!
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-6, -24); ctx.quadraticCurveTo(-16, -54, -2, -74); ctx.stroke();
      ctx.fillStyle = '#16a34a';
      for (const ang of [-2.4, -1.6, -0.6, 0.2, 0.9]) {
        ctx.save(); ctx.translate(-2, -74); ctx.rotate(ang + Math.sin(t * 2.5 + i) * 0.06);
        ctx.beginPath(); ctx.ellipse(18, 0, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    } else {
      // Cute red-and-white striped beacon lighthouse!
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#991b1b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-10, -22); ctx.lineTo(-6, -68); ctx.lineTo(6, -68); ctx.lineTo(10, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ef4444'; ctx.fillRect(-8, -52, 16, 12);
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -72, 8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // 6. Dancing Golden Sunset Wave Sparkles & Silky Foam Crests!
  for (let r = 0; r < 6; r++) {
    const ry = sy + 24 + r * 32;
    const alpha = 0.36 - r * 0.04;
    ctx.strokeStyle = r % 2 === 0 ? `rgba(255, 242, 175, ${alpha})` : `rgba(186, 230, 253, ${alpha})`;
    ctx.lineWidth = 4.5 - r * 0.5;
    ctx.lineCap = 'round';
    for (let x = -240; x <= W + 240; x += 185) {
      const sx = x + ((r * 83) % 140) + Math.sin(t * 2 + r + x * 0.01) * 18;
      ctx.beginPath(); ctx.moveTo(sx, ry); ctx.lineTo(sx + 82 - r * 8, ry); ctx.stroke();
    }
  }

  // Crisp sunlit foamy wave crest + soft warm mist highlight
  ctx.strokeStyle = 'rgba(255, 252, 236, 0.94)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let x = -400; x <= W + 400; x += 32) {
    const wy = sy + Math.sin(x * 0.012 + t * 2.8) * 10;
    if (x === -400) ctx.moveTo(x, wy);
    else ctx.lineTo(x, wy);
  }
  ctx.stroke();
  ctx.restore();
}

function drawDiscoShades(ctx, x, y, w, t, seed) {
  ctx.save();
  ctx.translate(x, y);
  const hue = (t * 220 + seed * 53) % 360;
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = `hsl(${hue}, 100%, 66%)`;
  ctx.lineWidth = 2.4;
  // Twin groovy star-shades lenses
  ctx.beginPath();
  ctx.roundRect(-w * 0.56, -w * 0.2, w * 0.48, w * 0.34, 4);
  ctx.roundRect(w * 0.08, -w * 0.2, w * 0.48, w * 0.34, 4);
  ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-w * 0.08, -w * 0.05); ctx.lineTo(w * 0.08, -w * 0.05); ctx.stroke();
  // Specular neon glint
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-w * 0.44, -w * 0.12); ctx.lineTo(-w * 0.24, w * 0.06);
  ctx.moveTo(w * 0.2, -w * 0.12); ctx.lineTo(w * 0.4, w * 0.06); ctx.stroke();
  ctx.restore();
}

function drawDiscoPartyOverlay(ctx, state, w, h, t) {
  const frac = Math.min(1, state.discoTimer / 1.0);
  ctx.save();
  ctx.globalAlpha = frac;
  // Sweeping colorful disco spotlight beams fanning from top corners!
  const beams = [
    { ox: w * 0.12, ang: 0.38 + Math.sin(t * 2.4) * 0.32, col: 'rgba(255, 82, 217, 0.18)' },
    { ox: w * 0.88, ang: -0.38 + Math.cos(t * 2.1) * 0.32, col: 'rgba(56, 248, 255, 0.18)' },
    { ox: w * 0.5, ang: Math.sin(t * 3.0) * 0.52, col: 'rgba(253, 224, 71, 0.15)' },
  ];
  for (const b of beams) {
    ctx.save();
    ctx.translate(b.ox, 0);
    ctx.rotate(b.ang);
    const bg = ctx.createLinearGradient(0, 0, 0, h * 1.15);
    bg.addColorStop(0, b.col); bg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(-18, 0); ctx.lineTo(-145, h * 1.15); ctx.lineTo(145, h * 1.15); ctx.lineTo(18, 0);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Sparkling floating mirror disco-ball badge dangling neatly in upper-right clear of HUD!
  const bx = w - 135;
  const by = Math.min(148, h * 0.22) + Math.sin(t * 5) * 6;
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(bx, 0); ctx.lineTo(bx, by - 26); ctx.stroke();
  const dg = ctx.createRadialGradient(bx - 8, by - 8, 3, bx, by, 28);
  dg.addColorStop(0, '#ffffff'); dg.addColorStop(0.55, '#cbd5e1'); dg.addColorStop(1, '#475569');
  ctx.fillStyle = dg; ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(bx, by, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (let k = 0; k < 6; k++) {
    const a = t * 4 + (k * Math.PI) / 3;
    drawStarShape(ctx, bx + Math.cos(a) * 38, by + Math.sin(a) * 38, 6.5, k % 2 === 0 ? '#fde047' : '#ff52d9');
  }
  ctx.restore();
}

function drawAmbientMotes(ctx, state, stage, t, minX = -Infinity, maxX = Infinity, minY = -Infinity, maxY = Infinity) {
  const kind = stage.ambientKind || 'bubbles';
  if (kind === 'snow') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    for (const b of state.ambientBubbles) {
      if (b.x < minX || b.x > maxX || b.y < minY || b.y > maxY) continue;
      const r = b.r * 0.62;
      ctx.moveTo(b.x + r, b.y);
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
    }
    ctx.fill();
    return;
  }
  if (kind === 'stars') {
    ctx.fillStyle = 'rgba(220, 244, 255, 0.42)';
    ctx.beginPath();
    for (const b of state.ambientBubbles) {
      if (b.x < minX || b.x > maxX || b.y < minY || b.y > maxY) continue;
      const r = b.r * 0.45;
      ctx.moveTo(b.x + r, b.y);
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
    }
    ctx.fill();
    return;
  }
  for (const b of state.ambientBubbles) {
    if (b.x < minX || b.x > maxX || b.y < minY || b.y > maxY) continue;
    if (kind === 'stars') {
      ctx.fillStyle = `rgba(220, 244, 255, ${b.alpha * 0.85})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'snow') {
      ctx.fillStyle = `rgba(255, 255, 255, ${b.alpha * 1.15})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.62, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'leaves') {
      const leafCols = ['#fb923c', '#facc15', '#4ade80', '#f97316'];
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(Math.sin(b.wobble * 0.8) * 1.1);
      ctx.globalAlpha = Math.min(0.62, b.alpha * 1.25);
      ctx.fillStyle = leafCols[Math.floor(b.hue / 90) % leafCols.length];
      ctx.beginPath();
      ctx.ellipse(0, 0, b.r * 1.15, b.r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (kind === 'feathers') {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(Math.sin(b.wobble * 0.7) * 0.65);
      ctx.globalAlpha = Math.min(0.55, b.alpha * 1.15);
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.ellipse(0, 0, b.r * 1.2, b.r * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (kind === 'petals') {
      ctx.fillStyle = `hsla(${b.hue}, 92%, 75%, ${b.alpha * 1.1})`;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.r * 0.72, b.r * 0.36, b.wobble, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'dust' || kind === 'sparks') {
      ctx.fillStyle = `rgba(255, 244, 180, ${b.alpha * (0.75 + Math.sin(t * 3 + b.wobble) * 0.35)})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.52, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = `rgba(220, 252, 255, ${b.alpha * 1.15})`;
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

/**
 * Chomp Cosmos v11 — Realm Weather & Ambient Spectacles
 * Gentle, joyful, unmistakable per-realm atmospheric life across all 10 realms.
 * Zero per-frame allocations, strictly behind players/snacks/HUD for crystal readability at 60fps.
 */
function drawRealmWeatherSpectacle(ctx, state, stage, w, h, t, weatherMotes, shootingStars) {
  const realmId = stage.realmId || stage.biome || 'reef';
  const camX = state.camera.x || 0;
  const camY = state.camera.y || 0;

  ctx.save();
  if (realmId === 'reef') {
    // 1. Shimmering golden-aqua underwater volumetric sunbeams angling softly from the surface!
    for (let i = 0; i < 5; i++) {
      const sway = Math.sin(t * 0.65 + i * 1.35) * 38;
      const topX = w * (0.1 + i * 0.2) + sway;
      const rayW = 36 + (i % 3) * 20;
      const alpha = 0.085 + Math.sin(t * 1.2 + i * 2.1) * 0.03;
      ctx.fillStyle = i % 2 === 0
        ? `rgba(255, 250, 200, ${alpha})`
        : `rgba(140, 250, 255, ${alpha * 0.95})`;
      ctx.beginPath();
      ctx.moveTo(topX - rayW * 0.45, 0);
      ctx.lineTo(topX + rayW * 0.45, 0);
      ctx.lineTo(topX + rayW * 1.65 + 140, h * 0.88);
      ctx.lineTo(topX - rayW * 0.2 + 115, h * 0.88);
      ctx.closePath();
      ctx.fill();
    }
    // 2. Drifting iridescent bubble streams rising lazily through the reef!
    for (let i = 0; i < 32; i++) {
      const m = weatherMotes[i];
      const bx = ((m.xFrac * w - camX * 0.12 + Math.sin(t * 1.4 + m.phase) * m.drift) % w + w) % w;
      const by = (((m.yFrac * h - t * (m.speed * 1.05) - camY * 0.08) % (h + 40)) + (h + 40)) % (h + 40) - 20;
      const rad = m.size * 0.95;
      ctx.fillStyle = 'rgba(186, 250, 255, 0.14)';
      ctx.strokeStyle = 'rgba(224, 255, 255, 0.48)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(bx, by, rad, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
      ctx.beginPath(); ctx.arc(bx - rad * 0.34, by - rad * 0.32, rad * 0.26, 0, Math.PI * 2); ctx.fill();
    }
  } else if (realmId === 'micro') {
    // Sunlit microscopic bokeh light-orbs & rising dew-bubbles!
    for (let i = 0; i < 24; i++) {
      const m = weatherMotes[i];
      const bx = ((m.xFrac * w - camX * 0.1 + Math.sin(t * 1.1 + m.phase) * m.drift) % w + w) % w;
      const by = (((m.yFrac * h - t * (m.speed * 0.7)) % (h + 40)) + (h + 40)) % (h + 40) - 20;
      const pulse = 0.2 + Math.sin(t * 2.2 + m.phase) * 0.12;
      ctx.fillStyle = i % 2 === 0 ? `rgba(130, 255, 240, ${pulse})` : `rgba(253, 224, 71, ${pulse * 0.85})`;
      ctx.beginPath(); ctx.arc(bx, by, m.size * 1.4, 0, Math.PI * 2); ctx.fill();
      if (i % 3 === 0) {
        ctx.strokeStyle = `rgba(224, 255, 255, ${pulse + 0.18})`;
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
    }
  } else if (realmId === 'livingroom') {
    // Warm sunlit window shafts, floating golden dust motes & occasional toy soap bubbles!
    ctx.fillStyle = 'rgba(255, 244, 196, 0.055)';
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const sx = w * (0.14 + i * 0.24) + Math.sin(t * 0.3 + i) * 16;
      ctx.moveTo(sx, 0); ctx.lineTo(sx + 75, 0);
      ctx.lineTo(sx + 250, h); ctx.lineTo(sx + 145, h);
      ctx.closePath();
    }
    ctx.fill();
    for (let i = 0; i < 26; i++) {
      const m = weatherMotes[i];
      const bx = ((m.xFrac * w + Math.sin(t * 0.9 + m.phase) * 26) % w + w) % w;
      const by = (((m.yFrac * h - t * (m.speed * 0.42)) % (h + 30)) + (h + 30)) % (h + 30) - 15;
      if (i % 5 === 0) {
        // Iridescent floating soap bubble!
        ctx.strokeStyle = 'rgba(255, 220, 255, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(bx, by, m.size * 1.2, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.beginPath(); ctx.arc(bx - m.size * 0.38, by - m.size * 0.38, m.size * 0.28, 0, Math.PI * 2); ctx.fill();
      } else {
        const a = 0.24 + Math.sin(t * 2.5 + m.phase) * 0.14;
        ctx.fillStyle = `rgba(255, 245, 185, ${a})`;
        ctx.beginPath(); ctx.arc(bx, by, m.size * 0.55, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (realmId === 'ice') {
    // Soft multi-layered falling snowflakes batched into 3 crisp passes (same look, locked 60fps!)
    ctx.strokeStyle = 'rgba(240, 250, 255, 0.52)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 42; i += 3) {
      const m = weatherMotes[i];
      const sx = ((m.xFrac * w - camX * 0.1 + Math.sin(t * 1.15 + m.phase) * (m.drift * 1.45) + t * 14) % (w + 40) + (w + 40)) % (w + 40) - 20;
      const sy = (((m.yFrac * h + t * (m.speed * 1.08)) % (h + 40)) + (h + 40)) % (h + 40) - 20;
      const r = m.size * 0.92;
      const rot = t * m.spin * 0.7 + m.phase;
      for (let k = 0; k < 3; k++) {
        const a = rot + (k * Math.PI) / 3;
        const dx = Math.cos(a) * r;
        const dy = Math.sin(a) * r;
        ctx.moveTo(sx - dx, sy - dy);
        ctx.lineTo(sx + dx, sy + dy);
      }
    }
    ctx.stroke();

    // Soft fluffy bokeh snowflakes batched in 2 opacity tiers
    for (let tier = 0; tier < 2; tier++) {
      ctx.fillStyle = tier === 0 ? 'rgba(255, 255, 255, 0.36)' : 'rgba(255, 255, 255, 0.54)';
      ctx.beginPath();
      for (let i = 0; i < 42; i++) {
        if (i % 3 === 0) continue;
        if ((i & 1) !== tier) continue;
        const m = weatherMotes[i];
        const sx = ((m.xFrac * w - camX * 0.1 + Math.sin(t * 1.15 + m.phase) * (m.drift * 1.45) + t * 14) % (w + 40) + (w + 40)) % (w + 40) - 20;
        const sy = (((m.yFrac * h + t * (m.speed * 1.08)) % (h + 40)) + (h + 40)) % (h + 40) - 20;
        const r = m.size * 0.56;
        ctx.moveTo(sx + r, sy);
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  } else if (realmId === 'wheels') {
    // Cheerful sunny breeze ribbons & floating dandelion seed-puffs across the sunny town!
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const wx = ((i * 360 + t * 115) % (w + 260)) - 130;
      const wy = h * (0.18 + i * 0.2) + Math.sin(t * 2 + i) * 14;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 42, wy - 10, wx + 86, wy);
      ctx.stroke();
    }
    for (let i = 0; i < 20; i++) {
      const m = weatherMotes[i];
      const px = ((m.xFrac * w + t * (m.speed * 0.95)) % (w + 30) + (w + 30)) % (w + 30) - 15;
      const py = ((m.yFrac * h + Math.sin(t * 1.8 + m.phase) * 20) % h + h) % h;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(253, 224, 71, 0.42)' : 'rgba(255, 255, 255, 0.44)';
      ctx.beginPath(); ctx.arc(px, py, m.size * 0.42, 0, Math.PI * 2); ctx.fill();
    }
  } else if (realmId === 'kitchen') {
    // Joyful drifting rainbow carnival sprinkles & sugar sparkles!
    const sprinkleCols = ['#ff79c6', '#fde047', '#38f8ff', '#7bf1a8', '#ffffff'];
    for (let i = 0; i < 28; i++) {
      const m = weatherMotes[i];
      const sx = ((m.xFrac * w + Math.sin(t * 1.4 + m.phase) * m.drift) % w + w) % w;
      const sy = (((m.yFrac * h + t * (m.speed * 0.72)) % (h + 30)) + (h + 30)) % (h + 30) - 15;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(t * m.spin + m.phase);
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = sprinkleCols[i % sprinkleCols.length];
      ctx.beginPath();
      ctx.roundRect(-m.size * 0.7, -m.size * 0.24, m.size * 1.4, m.size * 0.48, 3);
      ctx.fill();
      ctx.restore();
    }
  } else if (realmId === 'world') {
    // Drifting storybook autumn-gold & emerald leaves tumbling gently on trade winds across the world map!
    const leafCols = ['#fb923c', '#facc15', '#34d399', '#f87171', '#a3e635'];
    for (let i = 0; i < 26; i++) {
      const m = weatherMotes[i];
      const lx = ((m.xFrac * w + t * (m.speed * 0.92) + Math.sin(t * 1.5 + m.phase) * 24) % (w + 48) + (w + 48)) % (w + 48) - 24;
      const ly = (((m.yFrac * h + t * (m.speed * 0.58) + Math.cos(t * 1.3 + m.phase) * 16) % (h + 48)) + (h + 48)) % (h + 48) - 24;
      const rot = Math.sin(t * 1.8 + m.phase) * 1.15 + m.phase * 0.3;
      const lr = m.size * 1.1;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.globalAlpha = 0.52;
      ctx.fillStyle = leafCols[i % leafCols.length];
      ctx.beginPath();
      ctx.moveTo(-lr, 0);
      ctx.quadraticCurveTo(0, -lr * 0.72, lr, 0);
      ctx.quadraticCurveTo(0, lr * 0.72, -lr, 0);
      ctx.closePath();
      ctx.fill();
      // Delicate leaf center vein
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(-lr * 0.75, 0); ctx.lineTo(lr * 0.75, 0); ctx.stroke();
      ctx.restore();
    }
  } else if (realmId === 'sky') {
    // Gentle sunset golden motes, floating white downy feathers & wispy cloud ribbons!
    for (let i = 0; i < 24; i++) {
      const m = weatherMotes[i];
      const fx = ((m.xFrac * w + t * (m.speed * 0.85)) % (w + 44) + (w + 44)) % (w + 44) - 22;
      const fy = ((m.yFrac * h * 0.74 + Math.sin(t * 1.6 + m.phase) * 22) % (h * 0.76) + h * 0.76) % (h * 0.76);
      if (i % 3 === 0) {
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(Math.sin(t * 2 + m.phase) * 0.45 - 0.25);
        ctx.globalAlpha = 0.48;
        ctx.fillStyle = '#fffbeb';
        ctx.beginPath();
        ctx.ellipse(0, 0, m.size * 1.25, m.size * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = `rgba(255, 240, 175, ${0.24 + Math.sin(t * 2.4 + m.phase) * 0.14})`;
        ctx.beginPath(); ctx.arc(fx, fy, m.size * 0.48, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (realmId === 'cosmos' || realmId === 'multiverse') {
    // Graceful luminous shooting stars streaking smoothly across space + iridescent stardust shimmer!
    for (let i = 0; i < shootingStars.length; i++) {
      const st = shootingStars[i];
      const cycle = (t * 0.36 + st.offset) % 1;
      if (cycle < 0.44) {
        const p = cycle / 0.44;
        const fade = Math.sin(p * Math.PI);
        const hx = w * (st.startX + st.dx * p);
        const hy = h * (st.startY + st.dy * p);
        const dirLen = Math.hypot(st.dx * w, st.dy * h) || 1;
        const tx = hx - (st.dx * w / dirLen) * st.len;
        const ty = hy - (st.dy * h / dirLen) * st.len;
        ctx.save();
        // Soft wide outer comet glow
        ctx.globalAlpha = fade * 0.34;
        ctx.strokeStyle = st.hue;
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
        // Bright colored mid-tail
        ctx.globalAlpha = fade * 0.88;
        ctx.strokeStyle = st.hue;
        ctx.lineWidth = 3.6;
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
        // Crisp white-hot leading core
        ctx.globalAlpha = fade * 0.96;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.9;
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + (tx - hx) * 0.52, hy + (ty - hy) * 0.52); ctx.stroke();
        drawStarShape(ctx, hx, hy, 9.5, '#ffffff');
        ctx.restore();
      }
    }
    // Gentle twinkling stardust sparkles drifting smoothly in background depth
    for (let i = 0; i < 24; i++) {
      const m = weatherMotes[i];
      const sx = ((m.xFrac * w - t * (m.speed * 0.45) - camX * 0.14) % w + w) % w;
      const sy = ((m.yFrac * h - camY * 0.1 + Math.sin(t * 1.1 + m.phase) * 10) % h + h) % h;
      const a = 0.24 + Math.sin(t * 3.2 + m.phase) * 0.2;
      ctx.fillStyle = realmId === 'multiverse'
        ? `hsla(${(m.hue + t * 30) % 360}, 95%, 78%, ${a})`
        : `rgba(186, 230, 253, ${a})`;
      ctx.beginPath(); ctx.arc(sx, sy, m.size * 0.46, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawGravityRipplesAndStreams(ctx, state, t) {
  const px = state.player.x;
  const py = state.player.y;
  const baseR = getPlayerVisualRadius(state);
  const isBH = STAGES[state.stageIndex].isBlackHole;
  const isFever = (state.feverTimer || 0) > 0;

  ctx.save();
  // Tight, delicate gravitational/magnet ripples localized cleanly around the hero!
  for (let i = 0; i < 2; i++) {
    const phase = (t * 1.05 + i * 0.5) % 1;
    const rad = baseR * (2.65 - phase * 1.55);
    ctx.strokeStyle = isFever
      ? `hsla(${(t * 240 + i * 110) % 360}, 100%, 66%, ${phase * 0.42})`
      : isBH
        ? `rgba(255, 200, 95, ${phase * 0.28})`
        : `rgba(217, 70, 239, ${phase * 0.28})`;
    ctx.lineWidth = isFever ? 3.2 : 2.2;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const e of state.entities) {
    if (e.vortexPull > 0.22) {
      const midX = (e.x + px) * 0.5 - (py - e.y) * 0.24;
      const midY = (e.y + py) * 0.5 + (px - e.x) * 0.24;
      const g = ctx.createLinearGradient(e.x, e.y, px, py);
      g.addColorStop(0, 'rgba(253, 224, 71, 0)');
      g.addColorStop(0.55, isFever ? `hsla(${(t * 260 + e.id * 45) % 360}, 100%, 65%, ${e.vortexPull * 0.52})` : `rgba(255, 185, 78, ${e.vortexPull * 0.42})`);
      g.addColorStop(1, isFever ? `rgba(56, 248, 255, ${e.vortexPull * 0.68})` : `rgba(217, 70, 239, ${e.vortexPull * 0.62})`);
      ctx.strokeStyle = g;
      ctx.lineWidth = Math.max(2, e.radius * 0.12);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.quadraticCurveTo(midX, midY, px, py);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawEvolutionPortalBurst(ctx, state, t) {
  const cin = state.evoCinema;
  if (!cin) return;
  const frac = Math.max(0, Math.min(1, cin.timer / cin.maxTimer));
  const inv = 1 - frac;
  const baseR = getPlayerVisualRadius(state);
  const players = getActivePlayers(state);

  for (const p of players) {
    ctx.save();
    ctx.translate(p.x, p.y);

    // Swirling dimensional realm-portal ring expanding cleanly behind each hero!
    const portalR = baseR * (1.25 + inv * (cin.isRealmChange ? 2.6 : 1.85));
    const pg = ctx.createRadialGradient(0, 0, baseR * 0.55, 0, 0, portalR);
    pg.addColorStop(0, `rgba(255, 255, 255, ${frac * 0.36})`);
    pg.addColorStop(0.48, `${cin.accent}66`);
    pg.addColorStop(0.78, `${cin.accentAlt}44`);
    pg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(0, 0, portalR, 0, Math.PI * 2);
    ctx.fill();

    // Golden starburst rays spinning behind the newly evolved hero!
    const rayCount = cin.isRealmChange ? 12 : 8;
    ctx.rotate(t * (cin.isRealmChange ? 2.2 : 1.6));
    for (let i = 0; i < rayCount; i++) {
      const a = (i / rayCount) * Math.PI * 2;
      ctx.fillStyle = i % 2 === 0
        ? `rgba(255, 240, 130, ${frac * 0.34})`
        : `rgba(103, 232, 249, ${frac * 0.28})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - 0.1) * portalR * 1.12, Math.sin(a - 0.1) * portalR * 1.12);
      ctx.lineTo(Math.cos(a + 0.1) * portalR * 1.12, Math.sin(a + 0.1) * portalR * 1.12);
      ctx.closePath();
      ctx.fill();
    }

    // Prismatic portal swirl arcs on realm transition!
    if (cin.isRealmChange) {
      for (let ring = 0; ring < 3; ring++) {
        ctx.strokeStyle = ring === 0 ? `rgba(255, 230, 109, ${frac * 0.85})` : ring === 1 ? `rgba(56, 248, 255, ${frac * 0.8})` : `rgba(255, 82, 217, ${frac * 0.75})`;
        ctx.lineWidth = (5 - ring) * frac + 2;
        ctx.beginPath();
        ctx.arc(0, 0, portalR * (0.72 + ring * 0.15), t * 4 + ring * 1.4, t * 4 + ring * 1.4 + Math.PI * 1.35);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function drawShockwaves(ctx, state) {
  for (const sw of state.shockwaves) {
    const alpha = Math.max(0, sw.life / sw.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha * 0.55;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = sw.width * alpha + 1;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawWarpPortal(ctx, state, t) {
  const wp = state.warpPortal;
  if (!wp) return;
  const frac = Math.max(0, Math.min(1, wp.timer / wp.maxTimer));
  const inv = 1 - frac;
  const baseR = getPlayerVisualRadius(state);
  const players = getActivePlayers(state);
  const ringColors = ['#38f8ff', '#fde047', '#ff52d9', '#c084fc', '#4ade80'];

  for (const p of players) {
    ctx.save();
    ctx.translate(p.x, p.y);
    const portalR = baseR * (1.8 + Math.sin(inv * Math.PI) * 2.2);

    // Glowing swirling rainbow vortex core
    const bg = ctx.createRadialGradient(0, 0, baseR * 0.25, 0, 0, portalR);
    bg.addColorStop(0, `rgba(255, 255, 255, ${frac * 0.65})`);
    bg.addColorStop(0.35, `rgba(56, 248, 255, ${frac * 0.55})`);
    bg.addColorStop(0.68, `rgba(192, 132, 252, ${frac * 0.42})`);
    bg.addColorStop(1, 'rgba(255, 82, 217, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0, 0, portalR, 0, Math.PI * 2);
    ctx.fill();

    // Spinning rainbow spiral arcs
    for (let ring = 0; ring < 5; ring++) {
      const rr = portalR * (0.36 + ring * 0.16);
      const startA = t * (4.6 - ring * 0.45) + ring * 1.25;
      ctx.strokeStyle = ringColors[ring % ringColors.length];
      ctx.globalAlpha = frac * (0.9 - ring * 0.11);
      ctx.lineWidth = Math.max(2.5, (6.5 - ring * 0.9) * frac);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, rr, startA, startA + Math.PI * 1.3);
      ctx.stroke();
    }

    // Orbiting warp stars
    ctx.globalAlpha = frac;
    for (let s = 0; s < 6; s++) {
      const sa = t * 5.2 + (s / 6) * Math.PI * 2;
      const sr = portalR * (0.62 + (s % 2) * 0.26);
      drawStarShape(ctx, Math.cos(sa) * sr, Math.sin(sa) * sr, (7 + (s % 3) * 2.5) * frac, ringColors[s % ringColors.length]);
    }
    ctx.restore();
  }
}

function drawHeartEmblem(ctx, x, y, size, fill, stroke = '#ffffff') {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.72);
  ctx.bezierCurveTo(-size * 1.15, size * 0.08, -size * 1.05, -size * 0.85, 0, -size * 0.28);
  ctx.bezierCurveTo(size * 1.05, -size * 0.85, size * 1.15, size * 0.08, 0, size * 0.72);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(2, size * 0.14);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCoopRainbowTeamWave(ctx, state, t) {
  const p1 = state.player;
  const p2 = state.player2;
  const tw = state.teamWave;
  if (!p1 || !p2 || !tw) return;

  const fade = Math.min(1, tw.timer / 0.65);
  const mx = (p1.x + p2.x) * 0.5;
  const my = (p1.y + p2.y) * 0.5;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;
  const rainbow = ['#ff4d79', '#ff9e3d', '#fde047', '#4ade80', '#38f8ff', '#c084fc'];
  const pVisR = getPlayerVisualRadius(state);

  ctx.save();

  // 1. Soft radiant rainbow-heart field aura (fast layered translucent circles — zero per-frame large radial gradient!)
  const auraR = Math.max(150, Math.min(340, dist * 0.62 + pVisR * 2.1));
  ctx.fillStyle = `rgba(56, 248, 255, ${0.075 * fade})`;
  ctx.beginPath();
  ctx.arc(mx, my, auraR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(253, 224, 71, ${0.095 * fade})`;
  ctx.beginPath();
  ctx.arc(mx, my, auraR * 0.66, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255, 121, 198, ${0.14 * fade})`;
  ctx.beginPath();
  ctx.arc(mx, my, auraR * 0.36, 0, Math.PI * 2);
  ctx.fill();

  // 2. Expanding rhythmic rainbow magnet pulse waves radiating around P1-P2 midpoint!
  for (let w = 0; w < 3; w++) {
    const phase = (t * 0.92 + w / 3) % 1;
    const rad = Math.max(42, pVisR * 1.2 + phase * Math.max(210, dist * 0.72 + 120));
    ctx.globalAlpha = (1 - phase) * 0.58 * fade;
    ctx.strokeStyle = rainbow[(w * 2) % rainbow.length];
    ctx.lineWidth = 4.5 * (1 - phase) + 1.5;
    ctx.beginPath();
    ctx.arc(mx, my, rad, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // 3. Sparkling rainbow magnet tethers pulling nearby edible creatures & snacks toward BOTH brothers!
  const drawPullStream = (sx, sy, targetNum, pullStrength, idSeed) => {
    const target = targetNum === 2 ? p2 : p1;
    const midX = (sx + target.x) * 0.5 - (target.y - sy) * 0.16;
    const midY = (sy + target.y) * 0.5 + (target.x - sx) * 0.16;
    ctx.strokeStyle = `hsla(${(t * 220 + idSeed * 45) % 360}, 100%, 68%, ${0.78 * pullStrength * fade})`;
    ctx.lineWidth = 4.0 + pullStrength * 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(midX, midY, target.x, target.y);
    ctx.stroke();

    // Gliding rainbow sparkle dot moving from snack toward the brother!
    const u = (t * 2.1 + idSeed * 0.31) % 1;
    const invU = 1 - u;
    const gx = invU * invU * sx + 2 * invU * u * midX + u * u * target.x;
    const gy = invU * invU * sy + 2 * invU * u * midY + u * u * target.y;
    drawStarShape(ctx, gx, gy, 5.5 + pullStrength * 3, '#fde047');
  };

  for (const e of state.entities) {
    if ((e.teamWavePull || 0) > 0.08) {
      drawPullStream(e.x, e.y, e.teamWaveTarget || 1, e.teamWavePull, e.id || 1);
    }
  }
  for (let i = 0; i < state.specials.length; i++) {
    const sp = state.specials[i];
    if ((sp.teamWavePull || 0) > 0.08) {
      drawPullStream(sp.x, sp.y, sp.teamWaveTarget || 1, sp.teamWavePull, i + 7);
    }
  }

  // 4. Multi-band undulating glowing rainbow wave bridge connecting P1 and P2!
  const steps = 18;
  for (let b = 0; b < rainbow.length; b++) {
    const offset = (b - (rainbow.length - 1) * 0.5) * 5.2;
    ctx.strokeStyle = rainbow[b];
    ctx.globalAlpha = 0.86 * fade;
    ctx.lineWidth = 5.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const env = Math.sin(u * Math.PI);
      const wave = Math.sin(u * Math.PI * 3 - t * 9.5 + b * 0.35) * 14 * env;
      const px = p1.x + dx * u + nx * (offset * (0.45 + 0.55 * env) + wave);
      const py = p1.y + dy * u + ny * (offset * (0.45 + 0.55 * env) + wave);
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // 5. Shimmering center heart-crest + orbiting sparkles right between P1 and P2!
  ctx.globalAlpha = fade;
  const pulse = 1 + Math.sin(t * 10) * 0.14;
  drawHeartEmblem(ctx, mx, my, 21 * pulse, '#ff4d94', '#fffbeb');
  drawHeartEmblem(ctx, mx, my - 1, 12 * pulse, '#fde047', null);
  for (let k = 0; k < 6; k++) {
    const ka = t * 3.8 + (k / 6) * Math.PI * 2;
    const kr = 32 + Math.sin(t * 6 + k) * 6;
    drawStarShape(ctx, mx + Math.cos(ka) * kr, my + Math.sin(ka) * kr, 6.2, rainbow[k % rainbow.length]);
  }

  ctx.restore();
}

function drawHighFiveSparkleLink(ctx, p1, p2, t, flash) {
  const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  if (dist > 520) return;
  const alpha = Math.min(0.85, (1 - dist / 520) * 0.55 + flash * 0.55);
  ctx.save();
  ctx.globalAlpha = alpha;
  const grad = ctx.createLinearGradient(p1.x, p1.y, p2.x, p2.y);
  grad.addColorStop(0, '#38f8ff');
  grad.addColorStop(0.5, '#fde047');
  grad.addColorStop(1, '#ff52d9');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 4 + flash * 5;
  ctx.setLineDash([12, 10]);
  ctx.lineDashOffset = -t * 90;
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const mx = (p1.x + p2.x) * 0.5;
  const my = (p1.y + p2.y) * 0.5;
  drawStarShape(ctx, mx, my, 10 + flash * 10, '#fde047');
  ctx.restore();
}

function drawSiblingSparkleBurst(ctx, state, t) {
  const p1 = state.player;
  const p2 = state.player2;
  const sb = state.siblingBurst;
  if (!p1 || !p2 || !sb) return;

  const fade = Math.min(1, sb.timer / 0.6);
  const mx = (p1.x + p2.x) * 0.5;
  const my = (p1.y + p2.y) * 0.5;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const dist = Math.hypot(dx, dy) || 1;
  const rainbow = ['#ff4d79', '#ff9e3d', '#fde047', '#4ade80', '#38f8ff', '#c084fc'];
  const pVisR = getPlayerVisualRadius(state);

  ctx.save();

  // 1. Synchronized Expanding Rainbow Confetti Ring around the brothers' midpoint!
  const baseRingR = Math.max(105, Math.min(265, dist * 0.56 + pVisR * 1.45));
  const expandPulse = 0.88 + Math.sin(t * 5.5) * 0.08 + (sb.ringProgress || 0) * 0.16;
  const ringR = baseRingR * expandPulse;

  for (let b = 0; b < rainbow.length; b++) {
    ctx.strokeStyle = rainbow[b];
    ctx.globalAlpha = 0.72 * fade;
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.arc(mx, my, ringR + (b - 2.5) * 6.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 16 spinning rainbow confetti diamonds & golden sparkle stars marching around the ring!
  ctx.globalAlpha = 0.95 * fade;
  for (let k = 0; k < 16; k++) {
    const a = t * 1.65 + (k / 16) * Math.PI * 2;
    const rx = mx + Math.cos(a) * (ringR + Math.sin(t * 7 + k) * 9);
    const ry = my + Math.sin(a) * (ringR + Math.sin(t * 7 + k) * 9);
    if (k % 2 === 0) {
      drawStarShape(ctx, rx, ry, 9.5, rainbow[k % rainbow.length]);
    } else {
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(t * 5 + k);
      ctx.fillStyle = rainbow[(k + 2) % rainbow.length];
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.rect(-5.5, -3.5, 11, 7);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // 2. Gleaming rainbow magnet pull-threads drawing nearby edible snacks to P1 & P2!
  const drawPullRibbon = (sx, sy, targetNum, pullStrength, idSeed) => {
    const target = targetNum === 2 ? p2 : p1;
    const midX = (sx + target.x) * 0.5 - (target.y - sy) * 0.14;
    const midY = (sy + target.y) * 0.5 + (target.x - sx) * 0.14;
    ctx.strokeStyle = `hsla(${(t * 250 + idSeed * 52) % 360}, 100%, 70%, ${0.8 * pullStrength * fade})`;
    ctx.lineWidth = 3.8 + pullStrength * 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(midX, midY, target.x, target.y);
    ctx.stroke();
    const u = (t * 2.2 + idSeed * 0.29) % 1;
    const invU = 1 - u;
    const gx = invU * invU * sx + 2 * invU * u * midX + u * u * target.x;
    const gy = invU * invU * sy + 2 * invU * u * midY + u * u * target.y;
    drawStarShape(ctx, gx, gy, 6 + pullStrength * 2.8, '#fde047');
  };

  for (const e of state.entities) {
    if ((e.siblingBurstPull || 0) > 0.08 && !((e.teamWavePull || 0) > 0.08)) {
      drawPullRibbon(e.x, e.y, e.siblingBurstTarget || 1, e.siblingBurstPull, e.id || 1);
    }
  }
  for (let i = 0; i < state.specials.length; i++) {
    const sp = state.specials[i];
    if ((sp.siblingBurstPull || 0) > 0.08 && !((sp.teamWavePull || 0) > 0.08)) {
      drawPullRibbon(sp.x, sp.y, sp.siblingBurstTarget || 1, sp.siblingBurstPull, i + 11);
    }
  }

  // 3. Synchronized twin celebration rings around P1 & P2 + glowing center Sibling Star-Heart Crest!
  for (const [p, col] of [[p1, '#38f8ff'], [p2, '#ff52d9']]) {
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.78 * fade;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, pVisR * 1.85 + Math.sin(t * 10) * 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.globalAlpha = fade;
  const emblemPulse = 1 + Math.sin(t * 12) * 0.14;
  drawStarShape(ctx, mx, my, 27 * emblemPulse, '#fde047');
  drawHeartEmblem(ctx, mx, my + 1, 13 * emblemPulse, '#ff4d94', '#fffbeb');

  ctx.restore();
}

function drawPlayerTrail(ctx, state, stage, playerObj = state.player) {
  const trail = playerObj.trail;
  if (!trail || trail.length < 2) return;
  const isP2 = playerObj.playerNum === 2;
  const isRainbow = (state.feverTimer || 0) > 0 || state.activeEvent?.type === 'rainbow_rush' || state.selectedTrail === 'rainbow';
  const kind = state.selectedTrail || 'bubbles';

  // Realm-distinct surface trails for top-down realms (batched into 2 passes instead of 22 individual strokes!)
  if (!isRainbow && kind === 'bubbles') {
    if (stage.trailFx === 'ice') {
      const mid = trail.length >> 1;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(235, 252, 255, 0.22)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(trail[0].x, trail[0].y);
      for (let i = 1; i <= mid; i++) ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(235, 252, 255, 0.48)';
      ctx.lineWidth = 5.6;
      ctx.beginPath();
      ctx.moveTo(trail[mid].x, trail[mid].y);
      for (let i = mid + 1; i < trail.length; i++) ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
      return;
    }
    if (stage.trailFx === 'wheels') {
      // Skip tire marks on the road while airborne off a Jump Ramp!
      if ((playerObj.jumpTimer || 0) > 0) return;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.22)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1], b = trail[i];
        const dx = b.x - a.x, dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * (b.r * 0.52);
        const ny = (dx / len) * (b.r * 0.52);
        ctx.moveTo(a.x + nx, a.y + ny); ctx.lineTo(b.x + nx, b.y + ny);
        ctx.moveTo(a.x - nx, a.y - ny); ctx.lineTo(b.x - nx, b.y - ny);
      }
      ctx.stroke();
      return;
    }
    if (stage.trailFx === 'world') {
      // Silky white ocean wake chevrons behind countries & ships on the World Map!
      ctx.save();
      for (let i = 0; i < trail.length; i += 2) {
        const pt = trail[i];
        const frac = i / trail.length;
        ctx.strokeStyle = `rgba(224, 249, 255, ${frac * 0.5})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * (1.25 - frac * 0.55), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
  }

  for (let i = 0; i < trail.length; i++) {
    const pt = trail[i];
    const frac = i / trail.length;

    if (kind === 'stardust' && i % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = frac * 0.72;
      drawStarShape(ctx, pt.x, pt.y, Math.max(4, pt.r * frac * 0.72), i % 4 === 0 ? '#fde047' : '#38f8ff');
      ctx.restore();
      continue;
    }

    ctx.fillStyle = isRainbow
      ? `hsla(${(state.time * 240 + i * 22) % 360}, 95%, 65%, ${frac * 0.45})`
      : isP2
        ? `rgba(255, 82, 217, ${frac * 0.38})`
        : kind === 'neon'
          ? `rgba(255, 82, 217, ${frac * 0.38})`
          : kind === 'galaxy'
            ? `rgba(192, 38, 211, ${frac * 0.4})`
            : stage.isBlackHole
              ? `rgba(255, 158, 61, ${frac * 0.3})`
              : stage.isSpace
                ? `rgba(192, 132, 252, ${frac * 0.32})`
                : `rgba(148, 248, 255, ${frac * 0.28})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r * frac * 0.85, 0, Math.PI * 2);
    ctx.fill();

    if (kind === 'bubbles' && i % 3 === 0) {
      ctx.strokeStyle = `rgba(235, 254, 255, ${frac * 0.6})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
}

function drawParticles(ctx, state, minX = -Infinity, maxX = Infinity, minY = -Infinity, maxY = Infinity) {
  const particles = state.particles;
  if (particles.length === 0) return;

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) continue;
    const kind = p.kind;

    if (kind === 'spark' || kind === 'dust') {
      ctx.globalAlpha = kind === 'dust' ? p.alpha * 0.68 : p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, kind === 'dust' ? p.r * 1.15 : p.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'bubble') {
      ctx.globalAlpha = p.alpha;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.beginPath();
      ctx.arc(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'wake') {
      ctx.globalAlpha = p.alpha;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1.8 - p.alpha * 0.7), 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind === 'star') {
      ctx.globalAlpha = p.alpha;
      drawStarShape(ctx, p.x, p.y, p.r * 1.28, p.color);
    } else if (kind === 'note') {
      // Drawn in dedicated foreground pass after players so musical notes always pop crisply!
      continue;
    } else if (kind === 'ice_shaving') {
      // Fast directional ice glint streak (zero ctx.save/restore!)
      ctx.globalAlpha = p.alpha;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(2, p.r * 0.72);
      ctx.lineCap = 'round';
      const spd = Math.hypot(p.vx, p.vy) || 1;
      const dx = (p.vx / spd) * p.r * 1.45;
      const dy = (p.vy / spd) * p.r * 1.45;
      ctx.beginPath();
      ctx.moveTo(p.x - dx, p.y - dy);
      ctx.lineTo(p.x + dx, p.y + dy);
      ctx.stroke();
    } else if (kind === 'confetti' || kind === 'sprinkle') {
      // Fast fluttering confetti/sprinkle rect (zero ctx.save/restore!)
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      const w2 = p.r * 1.9;
      const h2 = Math.max(2.2, p.r * Math.abs(Math.cos(p.life * 8)));
      ctx.fillRect(p.x - w2 * 0.5, p.y - h2 * 0.5, w2, h2);
    } else if (kind === 'coin') {
      ctx.globalAlpha = p.alpha;
      const rx = Math.max(2, p.r * 1.05 * Math.abs(Math.cos(p.life * 10)));
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx, p.r * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(p.x, p.y);
      if (kind === 'exhaust') {
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(p.r * 1.6, 0);
        ctx.lineTo(-p.r, -p.r * 0.65);
        ctx.lineTo(-p.r * 0.4, 0);
        ctx.lineTo(-p.r, p.r * 0.65);
        ctx.closePath();
        ctx.fill();
      } else if (kind === 'heart') {
        const s = p.r * 1.15;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.72);
        ctx.bezierCurveTo(-s * 1.1, s * 0.1, -s * 1.05, -s * 0.85, 0, -s * 0.22);
        ctx.bezierCurveTo(s * 1.05, -s * 0.85, s * 1.1, s * 0.1, 0, s * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

function drawForegroundMusicNotes(ctx, state, minX = -Infinity, maxX = Infinity, minY = -Infinity, maxY = Infinity) {
  const particles = state.particles;
  if (particles.length === 0) return;
  let drew = false;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (p.kind !== 'note') continue;
    if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) continue;
    ctx.globalAlpha = Math.min(1, p.alpha * 1.25);
    drawMiniNote(ctx, p.x, p.y, Math.max(10, p.r), p.color, (i & 1) === 0);
    drew = true;
  }
  if (drew) ctx.globalAlpha = 1;
}

function drawPopups(ctx, state) {
  const players = getActivePlayers(state);
  const pVisR = getPlayerVisualRadius(state);

  for (const pop of state.popups) {
    const alpha = Math.min(1, pop.life / (pop.maxLife * 0.45));
    let drawY = pop.y;
    // Keep floating score/combo/heart popups cleanly above every player's crown & halo!
    for (const p of players) {
      if (Math.abs(pop.x - p.x) < pVisR * 1.65 && drawY > p.y - pVisR * 1.85 && drawY < p.y + pVisR * 1.75) {
        drawY = p.y - pVisR * 1.95;
      }
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${Math.round(24 * pop.scale)}px "Trebuchet MS", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(6, 18, 44, 0.72)';
    ctx.strokeText(pop.icon, pop.x, drawY);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.icon, pop.x, drawY);
    ctx.restore();
  }
}

function drawScreenPolish(ctx, state, stage, w, h, t, getCachedVignette, bakedVignette = false) {
  if (!bakedVignette) {
    const vigSprite = getVignetteSprite();
    if (vigSprite) {
      ctx.drawImage(vigSprite, 0, 0, w, h);
    } else if (getCachedVignette) {
      ctx.fillStyle = getCachedVignette();
      ctx.fillRect(0, 0, w, h);
    }
  }

  if (state.stageTransition > 0.02) {
    drawCachedGlow(
      ctx,
      `stage_trans_${stage.accent}`,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.7,
      [[0, stage.accent], [1, 'rgba(0,0,0,0)']],
      state.stageTransition * 0.24
    );
  }

  // Comic Zoom-Flash Radial Speed-Lines framing the outer edges during Evolution Cinema (never slashing across players!)
  if (state.evoCinema && state.evoCinema.timer > 0) {
    const frac = Math.max(0, Math.min(1, state.evoCinema.timer / state.evoCinema.maxTimer));
    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxD = Math.hypot(cx, cy) * 1.05;
    const innerD = Math.max(w * 0.34, Math.min(w, h) * (0.46 + (1 - frac) * 0.14));
    ctx.save();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + (state.evoCinema.isRealmChange ? t * 0.6 : 0);
      const lenBoost = (i % 3 === 0) ? 0.92 : 1.0;
      ctx.strokeStyle = i % 2 === 0
        ? `rgba(255, 245, 175, ${frac * 0.36})`
        : `rgba(103, 232, 249, ${frac * 0.28})`;
      ctx.lineWidth = (i % 3 === 0 ? 4.5 : 2.5) * frac;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * innerD * lenBoost, cy + Math.sin(a) * innerD * lenBoost);
      ctx.lineTo(cx + Math.cos(a) * maxD, cy + Math.sin(a) * maxD);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Soft feathered outer edge shimmer during Super Chomp Fever or active mini-game (fast inset border stroke — zero per-frame 1340x800 radial gradient!)
  if ((state.feverTimer || 0) > 0 || state.activeEvent) {
    const isFever = (state.feverTimer || 0) > 0;
    const pulse = 0.24 + Math.sin(t * (isFever ? 11 : 8)) * 0.1;
    const hue = (t * 260) % 360;
    const edgeColor = isFever
      ? `hsla(${hue}, 100%, 66%, ${pulse})`
      : state.activeEvent.type === 'bubble_frenzy' ? `rgba(94, 242, 255, ${pulse})` :
        state.activeEvent.type === 'rainbow_rush' ? `hsla(${(t * 240) % 360}, 100%, 62%, ${pulse})` :
        state.activeEvent.type === 'comet_rush' ? `rgba(56, 248, 255, ${pulse})` :
        state.activeEvent.type === 'supernova_chain' ? `rgba(255, 165, 40, ${pulse})` :
        state.activeEvent.type === 'boss_encounter' ? `rgba(255, 82, 217, ${pulse})` :
        `rgba(217, 70, 239, ${pulse})`;
    ctx.strokeStyle = edgeColor;
    ctx.lineWidth = 22;
    ctx.strokeRect(0, 0, w, h);
    ctx.lineWidth = 8;
    ctx.strokeRect(11, 11, w - 22, h - 22);
  }

  if (state.camera.flash > 0.01) {
    ctx.globalAlpha = state.camera.flash * 0.5;
    ctx.fillStyle = state.camera.flashColor;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }
}
