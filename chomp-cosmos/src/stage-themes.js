/**
 * Chomp Cosmos v6 — 56-Stage Bespoke Visual Themes, Parallax Landmarks & Foreground Accents
 *
 * Gives EVERY SINGLE ONE of the 56 stages its own distinct lighting mood,
 * parallax midground props, foreground framing accents, and Evolution Atlas card
 * atmosphere — so stages within the same realm feel genuinely distinct and
 * no stage ever feels like a bare backdrop!
 *
 * Pure Canvas 2D + DOM-free theme table; engineered for smooth 60fps at 1340x800.
 */

import { drawCachedGlow } from './sprite-art.js';

export const STAGE_THEMES = [
  // ============ REALM 0: MICRO & WATERDROP (0–5) ============
  { id: 'spark_crumb', motif: 'micro_quantum', tint: 'rgba(16, 185, 220, 0.14)', glow: '#5ef2ff', accent: '#fde047', cardGrad: 'linear-gradient(145deg, #064e63, #0f172a)' },
  { id: 'waterdrop', motif: 'micro_leaf_dew', tint: 'rgba(34, 197, 94, 0.14)', glow: '#7dd3fc', accent: '#4ade80', cardGrad: 'linear-gradient(145deg, #065f46, #0c4a6e)' },
  { id: 'amoeba_blob', motif: 'micro_petri', tint: 'rgba(20, 184, 166, 0.14)', glow: '#2dd4bf', accent: '#a7f3d0', cardGrad: 'linear-gradient(145deg, #115e59, #1e1b4b)' },
  { id: 'water_bear', motif: 'micro_moss', tint: 'rgba(132, 204, 22, 0.14)', glow: '#bef264', accent: '#f472b6', cardGrad: 'linear-gradient(145deg, #365314, #064e3b)' },
  { id: 'rain_puddle', motif: 'micro_ripples', tint: 'rgba(56, 189, 248, 0.15)', glow: '#bae6fd', accent: '#fb923c', cardGrad: 'linear-gradient(145deg, #0369a1, #1e3a8a)' },
  { id: 'pond_goldfish', motif: 'micro_lilypads', tint: 'rgba(251, 191, 36, 0.12)', glow: '#fde047', accent: '#fb7185', cardGrad: 'linear-gradient(145deg, #047857, #115e59)' },

  // ============ REALM 1: CORAL REEF (6–10) ============
  { id: 'clownfish_hero', motif: 'reef_anemone', tint: 'rgba(251, 146, 60, 0.08)', glow: '#ff9642', accent: '#5ef2ff', cardGrad: 'linear-gradient(145deg, #0e7490, #155e75)' },
  { id: 'puffer_king', motif: 'reef_lagoon', tint: 'rgba(250, 204, 21, 0.11)', glow: '#fde047', accent: '#38bdf8', cardGrad: 'linear-gradient(145deg, #0284c7, #0f766e)' },
  { id: 'reef_turtle', motif: 'reef_kelp', tint: 'rgba(16, 185, 129, 0.14)', glow: '#34d399', accent: '#fde047', cardGrad: 'linear-gradient(145deg, #065f46, #075985)' },
  { id: 'hammer_shark', motif: 'reef_dropoff', tint: 'rgba(30, 58, 138, 0.22)', glow: '#60a5fa', accent: '#38f8ff', cardGrad: 'linear-gradient(145deg, #1e3a8a, #0f172a)' },
  { id: 'abyss_dragon', motif: 'reef_abyss', tint: 'rgba(88, 28, 135, 0.30)', glow: '#c084fc', accent: '#2dd4bf', cardGrad: 'linear-gradient(145deg, #4c1d95, #090d28)' },

  // ============ REALM 2: LIVING ROOM (11–16) ============
  { id: 'dust_bunny', motif: 'room_sunslats', tint: 'rgba(254, 240, 138, 0.10)', glow: '#fde68a', accent: '#f9a8d4', cardGrad: 'linear-gradient(145deg, #92400e, #78350f)' },
  { id: 'toy_duck', motif: 'room_bubbles', tint: 'rgba(56, 189, 248, 0.14)', glow: '#7dd3fc', accent: '#fde047', cardGrad: 'linear-gradient(145deg, #0369a1, #92400e)' },
  { id: 'robo_vac', motif: 'room_scanner', tint: 'rgba(14, 165, 233, 0.08)', glow: '#38f8ff', accent: '#fbbf24', cardGrad: 'linear-gradient(145deg, #1e293b, #0e7490)' },
  { id: 'turbo_toaster', motif: 'room_breakfast', tint: 'rgba(249, 115, 22, 0.13)', glow: '#fdba74', accent: '#fde047', cardGrad: 'linear-gradient(145deg, #b45309, #7c2d12)' },
  { id: 'mega_vac_bot', motif: 'room_cybergrid', tint: 'rgba(124, 58, 237, 0.18)', glow: '#a855f7', accent: '#38f8ff', cardGrad: 'linear-gradient(145deg, #3b0764, #0f172a)' },
  { id: 'couch_monster', motif: 'room_blanketfort', tint: 'rgba(236, 72, 153, 0.13)', glow: '#f472b6', accent: '#fde047', cardGrad: 'linear-gradient(145deg, #9d174d, #581c87)' },

  // ============ REALM 3: ICE RINK (17–22) ============
  { id: 'snowflake', motif: 'ice_frost', tint: 'rgba(186, 230, 253, 0.14)', glow: '#e0f2fe', accent: '#a78bfa', cardGrad: 'linear-gradient(145deg, #0c4a6e, #312e81)' },
  { id: 'hockey_puck', motif: 'ice_spotlights', tint: 'rgba(56, 189, 248, 0.08)', glow: '#7dd3fc', accent: '#ef4444', cardGrad: 'linear-gradient(145deg, #075985, #1e293b)' },
  { id: 'zamboni', motif: 'ice_mirror', tint: 'rgba(253, 224, 71, 0.10)', glow: '#fde047', accent: '#38bdf8', cardGrad: 'linear-gradient(145deg, #0284c7, #0e7490)' },
  { id: 'hockey_arena', motif: 'ice_stadium', tint: 'rgba(239, 68, 68, 0.10)', glow: '#fbbf24', accent: '#ef4444', cardGrad: 'linear-gradient(145deg, #7f1d1d, #1e3a8a)' },
  { id: 'giant_snowball', motif: 'ice_pine_chalet', tint: 'rgba(22, 163, 74, 0.11)', glow: '#86efac', accent: '#fde047', cardGrad: 'linear-gradient(145deg, #14532d, #075985)' },
  { id: 'glacier_mountain', motif: 'ice_aurora_peaks', tint: 'rgba(45, 212, 191, 0.16)', glow: '#5ef2ff', accent: '#a855f7', cardGrad: 'linear-gradient(145deg, #115e59, #1e1b4b)' },

  // ============ REALM 4: WHEELS & MONSTER TRUCKS (23–28) ============
  { id: 'tricycle', motif: 'wheels_chalk', tint: 'rgba(253, 224, 71, 0.10)', glow: '#fde047', accent: '#fb7185', cardGrad: 'linear-gradient(145deg, #ca8a04, #15803d)' },
  { id: 'bmx_bike', motif: 'wheels_skatepark', tint: 'rgba(14, 165, 233, 0.12)', glow: '#38bdf8', accent: '#f97316', cardGrad: 'linear-gradient(145deg, #0369a1, #7c2d12)' },
  { id: 'race_kart', motif: 'wheels_grandprix', tint: 'rgba(239, 68, 68, 0.12)', glow: '#ef4444', accent: '#fde047', cardGrad: 'linear-gradient(145deg, #b91c1c, #1e293b)' },
  { id: 'garbage_truck', motif: 'wheels_sanitation', tint: 'rgba(34, 197, 94, 0.13)', glow: '#4ade80', accent: '#facc15', cardGrad: 'linear-gradient(145deg, #15803d, #a16207)' },
  { id: 'fire_garbage_mashup', motif: 'wheels_rescue', tint: 'rgba(220, 38, 38, 0.14)', glow: '#ff4d6d', accent: '#38f8ff', cardGrad: 'linear-gradient(145deg, #991b1b, #0369a1)' },
  { id: 'mega_semi_trailer', motif: 'wheels_monster_hwy', tint: 'rgba(147, 51, 234, 0.18)', glow: '#e879f9', accent: '#f97316', cardGrad: 'linear-gradient(145deg, #581c87, #c2410c)' },

  // ============ REALM 5: KITCHEN CARNIVAL (29–33) ============
  { id: 'popcorn_kernel', motif: 'kitchen_cinema', tint: 'rgba(245, 158, 11, 0.12)', glow: '#fde047', accent: '#ef4444', cardGrad: 'linear-gradient(145deg, #b91c1c, #b45309)' },
  { id: 'sushi_roll', motif: 'kitchen_sushi', tint: 'rgba(244, 114, 182, 0.11)', glow: '#f9a8d4', accent: '#4ade80', cardGrad: 'linear-gradient(145deg, #9d174d, #115e59)' },
  { id: 'pizza_wheel', motif: 'kitchen_pizzeria', tint: 'rgba(234, 88, 12, 0.12)', glow: '#fb923c', accent: '#22c55e', cardGrad: 'linear-gradient(145deg, #9a3412, #166534)' },
  { id: 'birthday_cake', motif: 'kitchen_birthday', tint: 'rgba(236, 72, 153, 0.13)', glow: '#ff52d9', accent: '#38f8ff', cardGrad: 'linear-gradient(145deg, #be185d, #0369a1)' },
  { id: 'banana_blimp', motif: 'kitchen_carnival', tint: 'rgba(250, 204, 21, 0.12)', glow: '#fde047', accent: '#a855f7', cardGrad: 'linear-gradient(145deg, #ca8a04, #6b21a8)' },

  // ============ REALM 6: WORLD MAP GEOGRAPHY (34–39) ============
  { id: 'vatican_city', motif: 'world_parchment', tint: 'rgba(253, 224, 71, 0.10)', glow: '#fde047', accent: '#f59e0b', cardGrad: 'linear-gradient(145deg, #a16207, #0e7490)' },
  { id: 'italy_boot', motif: 'world_tuscan', tint: 'rgba(34, 197, 94, 0.10)', glow: '#4ade80', accent: '#ef4444', cardGrad: 'linear-gradient(145deg, #15803d, #b91c1c)' },
  { id: 'france_hex', motif: 'world_meridian', tint: 'rgba(59, 130, 246, 0.12)', glow: '#60a5fa', accent: '#fb7185', cardGrad: 'linear-gradient(145deg, #1d4ed8, #9f1239)' },
  { id: 'mega_island_continent', motif: 'world_coralsea', tint: 'rgba(20, 184, 166, 0.13)', glow: '#2dd4bf', accent: '#facc15', cardGrad: 'linear-gradient(145deg, #0f766e, #ca8a04)' },
  { id: 'brazil_map', motif: 'world_amazon', tint: 'rgba(16, 185, 129, 0.14)', glow: '#34d399', accent: '#fde047', cardGrad: 'linear-gradient(145deg, #047857, #1d4ed8)' },
  { id: 'giant_russia', motif: 'world_aurora', tint: 'rgba(139, 92, 246, 0.16)', glow: '#c084fc', accent: '#38f8ff', cardGrad: 'linear-gradient(145deg, #3730a3, #0f172a)' },

  // ============ REALM 7: SKY KINGDOM (40–44) ============
  { id: 'puff_cloud', motif: 'sky_cumulus', tint: 'rgba(255, 247, 237, 0.08)', glow: '#fffbeb', accent: '#7dd3fc', cardGrad: 'linear-gradient(145deg, #0284c7, #f472b6)' },
  { id: 'rainbow_blimp', motif: 'sky_rainbows', tint: 'rgba(244, 114, 182, 0.10)', glow: '#fde047', accent: '#38f8ff', cardGrad: 'linear-gradient(145deg, #db2777, #eab308)' },
  { id: 'sky_dragon', motif: 'sky_pagoda', tint: 'rgba(249, 115, 22, 0.14)', glow: '#fb923c', accent: '#fde047', cardGrad: 'linear-gradient(145deg, #c2410c, #581c87)' },
  { id: 'rocket_megaship', motif: 'sky_stratosphere', tint: 'rgba(59, 130, 246, 0.20)', glow: '#60a5fa', accent: '#f97316', cardGrad: 'linear-gradient(145deg, #1e3a8a, #9a3412)' },
  { id: 'orbital_ring', motif: 'sky_orbital', tint: 'rgba(49, 46, 129, 0.26)', glow: '#38f8ff', accent: '#c084fc', cardGrad: 'linear-gradient(145deg, #1e1b4b, #0e7490)' },

  // ============ REALM 8: COSMOS STAR OCEAN (45–49) ============
  { id: 'comet_rider', motif: 'cosmos_comets', tint: 'rgba(56, 248, 255, 0.10)', glow: '#38f8ff', accent: '#a855f7', cardGrad: 'linear-gradient(145deg, #0c4a6e, #3b0764)' },
  { id: 'cheese_moon', motif: 'cosmos_lunar', tint: 'rgba(253, 224, 71, 0.11)', glow: '#fde047', accent: '#fb923c', cardGrad: 'linear-gradient(145deg, #713f12, #1e1b4b)' },
  { id: 'ringed_giant', motif: 'cosmos_ringlanes', tint: 'rgba(251, 146, 60, 0.11)', glow: '#fb923c', accent: '#38f8ff', cardGrad: 'linear-gradient(145deg, #9a3412, #312e81)' },
  { id: 'space_whale', motif: 'cosmos_aurora', tint: 'rgba(45, 212, 191, 0.13)', glow: '#2dd4bf', accent: '#f472b6', cardGrad: 'linear-gradient(145deg, #115e59, #581c87)' },
  { id: 'golden_sun', motif: 'cosmos_corona', tint: 'rgba(245, 158, 11, 0.18)', glow: '#fde047', accent: '#ef4444', cardGrad: 'linear-gradient(145deg, #b45309, #7f1d1d)' },

  // ============ REALM 9: MULTIVERSE BEYOND (50–55) ============
  { id: 'quasar_pulsar', motif: 'multi_quasar', tint: 'rgba(56, 248, 255, 0.12)', glow: '#38f8ff', accent: '#d946ef', cardGrad: 'linear-gradient(145deg, #0e7490, #581c87)' },
  { id: 'spiral_galaxy', motif: 'multi_spiral', tint: 'rgba(244, 114, 182, 0.13)', glow: '#f472b6', accent: '#fde047', cardGrad: 'linear-gradient(145deg, #831843, #312e81)' },
  { id: 'black_hole', motif: 'multi_einstein', tint: 'rgba(249, 115, 22, 0.14)', glow: '#ff9e3d', accent: '#fde047', cardGrad: 'linear-gradient(145deg, #7c2d12, #090318)' },
  { id: 'galaxy_cluster', motif: 'multi_web', tint: 'rgba(99, 102, 241, 0.15)', glow: '#818cf8', accent: '#38f8ff', cardGrad: 'linear-gradient(145deg, #312e81, #0e7490)' },
  { id: 'universe_bubble', motif: 'multi_bubbles', tint: 'rgba(192, 132, 252, 0.14)', glow: '#e879f9', accent: '#38f8ff', cardGrad: 'linear-gradient(145deg, #6b21a8, #0369a1)' },
  { id: 'multiverse_chomp', motif: 'multi_throne', tint: 'rgba(253, 224, 71, 0.14)', glow: '#fde047', accent: '#ff52d9', cardGrad: 'linear-gradient(145deg, #a16207, #701a75)' },
];

export function getStageTheme(stageIndex) {
  return STAGE_THEMES[stageIndex] || STAGE_THEMES[0];
}

/**
 * Draw per-stage atmospheric lighting grade & parallax midground landmarks
 * right over the base painted backdrop (behind all gameplay entities).
 */
export function drawStageMidground(ctx, state, stage, w, h, t, skipTint = false) {
  const theme = getStageTheme(stage.index);
  const camX = state.camera.x || 0;
  const camY = state.camera.y || 0;
  const px = -(camX - state.worldW * 0.5) * 0.14;
  const py = -(camY - state.worldH * 0.5) * 0.14;

  ctx.save();

  // 1. Subtle per-stage atmospheric mood color-grade wash (skipped when already pre-baked into backdrop cache!)
  if (!skipTint && theme.tint) {
    ctx.fillStyle = theme.tint;
    ctx.fillRect(0, 0, w, h);
  }

  // 2. Stage-specific parallax landmarks & rich environmental storytelling!
  switch (theme.motif) {
    // --- MICRO (0-5) ---
    case 'micro_quantum': {
      // Glowing concentric quantum rings & orbiting light sparks!
      ctx.strokeStyle = 'rgba(94, 242, 255, 0.24)';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 3; i++) {
        const cx = w * (0.22 + i * 0.28) + px * 0.6;
        const cy = h * (0.3 + (i % 2) * 0.36) + py * 0.6;
        const r = 68 + i * 24 + Math.sin(t * 2 + i) * 8;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(253, 224, 71, 0.65)';
        ctx.beginPath(); ctx.arc(cx + Math.cos(t * 1.8 + i) * r, cy + Math.sin(t * 1.8 + i) * r, 5, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'micro_leaf_dew': {
      // Translucent emerald leaf-vein silhouette & giant sunlit water-lens bokeh!
      ctx.strokeStyle = 'rgba(134, 239, 172, 0.22)';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-40, h * 0.85); ctx.quadraticCurveTo(w * 0.45 + px, h * 0.55 + py, w + 40, h * 0.18); ctx.stroke();
      ctx.lineWidth = 2.5;
      for (let i = 1; i <= 5; i++) {
        const lx = w * (i * 0.16) + px * 0.7;
        const ly = h * (0.8 - i * 0.11) + py * 0.7;
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx - 85, ly - 95); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 75, ly + 85); ctx.stroke();
      }
      break;
    }
    case 'micro_petri': {
      // Glowing microscope reticle ring & soft depth-of-field cells
      ctx.strokeStyle = 'rgba(94, 242, 255, 0.20)';
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 10]);
      ctx.beginPath(); ctx.arc(w * 0.5 + px * 0.4, h * 0.5 + py * 0.4, Math.min(w, h) * 0.36, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i < 6; i++) {
        const cx = ((i * 251 + t * 10 + px) % w + w) % w;
        const cy = ((i * 157 + Math.sin(t + i) * 18) % h + h) % h;
        ctx.fillStyle = 'rgba(167, 243, 208, 0.12)';
        ctx.strokeStyle = 'rgba(94, 242, 255, 0.22)';
        ctx.beginPath(); ctx.arc(cx, cy, 24 + (i % 3) * 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      break;
    }
    case 'micro_moss': {
      // Glowing golden moss spores & lush botanical bokeh
      for (let i = 0; i < 16; i++) {
        const sx = ((i * 137 + t * 14 + px) % w + w) % w;
        const sy = ((i * 89 + Math.sin(t * 1.4 + i) * 26) % h + h) % h;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(190, 242, 100, 0.26)' : 'rgba(249, 168, 212, 0.22)';
        ctx.beginPath(); ctx.arc(sx, sy, 8 + (i % 4) * 6, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'micro_ripples': {
      // Expanding concentric raindrop ripples across the pond puddle!
      for (let i = 0; i < 5; i++) {
        const phase = (t * 0.45 + i * 0.2) % 1;
        const rx = w * (0.15 + i * 0.18) + px * 0.5;
        const ry = h * (0.28 + ((i * 37) % 50) / 100) + py * 0.5;
        ctx.strokeStyle = `rgba(224, 249, 255, ${(1 - phase) * 0.36})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.ellipse(rx, ry, 18 + phase * 125, 11 + phase * 76, 0, 0, Math.PI * 2); ctx.stroke();
      }
      break;
    }
    case 'micro_lilypads': {
      // Lush Monet/Ghibli koi-pond central sunlit caustic shimmer, dappled golden pond-bed stones, floating lily pads & pink lotus blossoms!
      // Subtle shimmering central sunlit water-caustic rings
      for (let i = 0; i < 4; i++) {
        const cx = w * (0.28 + i * 0.16) + px * 0.5 + Math.sin(t * 0.9 + i) * 20;
        const cy = h * (0.36 + (i % 2) * 0.26) + py * 0.5;
        const cg = ctx.createRadialGradient(cx, cy, 8, cx, cy, 115);
        cg.addColorStop(0, 'rgba(254, 249, 195, 0.16)');
        cg.addColorStop(0.55, 'rgba(134, 239, 172, 0.08)');
        cg.addColorStop(1, 'rgba(134, 239, 172, 0)');
        ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, 115, 0, Math.PI * 2); ctx.fill();
      }
      // Graceful submerged water-reeds & shimmering pond pebbles across the midground
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.22)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const rx = w * (0.12 + i * 0.13) + px * 0.6;
        const rh = 140 + (i % 3) * 55;
        const sway = Math.sin(t * 1.4 + i) * 22;
        ctx.beginPath(); ctx.moveTo(rx, h + 10); ctx.quadraticCurveTo(rx + sway, h - rh * 0.5, rx - sway * 0.6, h - rh); ctx.stroke();
      }
      // Floating emerald lily pads & lotus blossoms (framing corners + gentle midground depth!)
      const pads = [[0.14, 0.24, 68, 0.4], [0.86, 0.24, 64, 2.3], [0.16, 0.78, 76, -0.5], [0.84, 0.76, 70, 1.8], [0.34, 0.58, 46, 1.1], [0.68, 0.38, 44, -1.2]];
      for (let idx = 0; idx < pads.length; idx++) {
        const [fx, fy, r, a] = pads[idx];
        ctx.save();
        ctx.translate(w * fx + px * 0.8, h * fy + py * 0.8);
        ctx.rotate(a + Math.sin(t * 0.8 + fx * 6) * 0.08);
        const isMid = idx >= 4;
        ctx.fillStyle = isMid ? 'rgba(22, 163, 74, 0.20)' : 'rgba(22, 163, 74, 0.36)';
        ctx.strokeStyle = isMid ? 'rgba(134, 239, 172, 0.32)' : 'rgba(134, 239, 172, 0.52)';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, 0.22, Math.PI * 2 - 0.22); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Delicate leaf vein ribs
        ctx.strokeStyle = 'rgba(187, 247, 208, 0.24)'; ctx.lineWidth = 1.5;
        for (let v = 1; v <= 5; v++) {
          const va = (v / 6) * Math.PI * 2;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(va) * r * 0.84, Math.sin(va) * r * 0.84); ctx.stroke();
        }
        if (!isMid) {
          ctx.fillStyle = 'rgba(251, 113, 133, 0.62)';
          for (let p = 0; p < 6; p++) {
            const pa = (p / 6) * Math.PI * 2;
            ctx.beginPath(); ctx.ellipse(Math.cos(pa) * 15, Math.sin(pa) * 15, 13, 6.5, pa, 0, Math.PI * 2); ctx.fill();
          }
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
      break;
    }

    // --- REEF (6-10) ---
    case 'reef_anemone':
    case 'reef_lagoon': {
      // Rising sunlit bubble-columns & distant schooling fish silhouettes!
      ctx.fillStyle = 'rgba(186, 230, 253, 0.16)';
      for (let i = 0; i < 8; i++) {
        const fx = ((i * 190 + t * 28) % (w + 160)) - 80;
        const fy = h * (0.24 + (i % 3) * 0.12) + Math.sin(t * 2 + i) * 10;
        ctx.beginPath(); ctx.ellipse(fx, fy, 18, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(fx - 16, fy); ctx.lineTo(fx - 28, fy - 7); ctx.lineTo(fx - 28, fy + 7); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'reef_kelp': {
      // Swaying emerald kelp silhouettes across parallax background!
      for (let i = 0; i < 9; i++) {
        const kx = w * (0.06 + i * 0.115) + px * 0.7;
        const kh = 190 + (i % 3) * 75;
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.34)';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(kx, h + 15);
        ctx.bezierCurveTo(kx + Math.sin(t * 1.4 + i) * 32, h - kh * 0.45, kx - Math.sin(t * 1.4 + i) * 28, h - kh * 0.75, kx + Math.sin(t * 1.4 + i) * 24, h - kh);
        ctx.stroke();
      }
      break;
    }
    case 'reef_dropoff': {
      // Dramatic deep-blue oceanic sunbeams & giant distant whale shadow gliding silently!
      const wx = ((w * 0.85 - t * 22) % (w + 420) + w + 420) % (w + 420) - 210;
      const wy = h * 0.34 + Math.sin(t * 0.7) * 16;
      ctx.fillStyle = 'rgba(12, 24, 62, 0.28)';
      ctx.beginPath(); ctx.ellipse(wx, wy, 125, 42, -0.05, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(wx + 110, wy); ctx.lineTo(wx + 168, wy - 36); ctx.lineTo(wx + 154, wy); ctx.lineTo(wx + 168, wy + 36); ctx.closePath(); ctx.fill();
      break;
    }
    case 'reef_abyss': {
      // Glowing bioluminescent hydrothermal spores & sunken pirate-ship silhouette!
      ctx.fillStyle = 'rgba(15, 10, 42, 0.35)';
      ctx.beginPath();
      ctx.moveTo(w * 0.72 + px, h * 0.88);
      ctx.lineTo(w * 0.94 + px, h * 0.86);
      ctx.lineTo(w * 0.90 + px, h * 0.96);
      ctx.lineTo(w * 0.75 + px, h * 0.96);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(15, 10, 42, 0.38)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(w * 0.83 + px, h * 0.87); ctx.lineTo(w * 0.81 + px, h * 0.56); ctx.stroke();
      // Bioluminescent glowing jellyfish motes
      for (let i = 0; i < 18; i++) {
        const bx = ((i * 113 + px) % w + w) % w;
        const by = h - (((t * 24 + i * 67) % h));
        const glow = 0.35 + Math.sin(t * 4 + i) * 0.25;
        ctx.fillStyle = i % 2 === 0 ? `rgba(56, 248, 255, ${glow})` : `rgba(217, 70, 239, ${glow})`;
        ctx.beginPath(); ctx.arc(bx, by, 4 + (i % 3) * 2.5, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }

    // --- LIVING ROOM (11-16) ---
    case 'room_sunslats': {
      // Warm diagonal Venetian window-blind sunlight bars across the floor!
      ctx.fillStyle = 'rgba(255, 248, 196, 0.14)';
      for (let i = 0; i < 5; i++) {
        const sx = w * (0.1 + i * 0.18);
        ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx + 64, 0); ctx.lineTo(sx + 210, h); ctx.lineTo(sx + 146, h); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'room_bubbles': {
      // Iridescent soap-bubble puddles drifting across the sunlit rug!
      for (let i = 0; i < 12; i++) {
        const bx = ((i * 151 + t * 22) % w + w) % w;
        const by = ((i * 97 + Math.sin(t * 1.8 + i) * 24) % h + h) % h;
        const br = 12 + (i % 4) * 7;
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath(); ctx.arc(bx - br * 0.32, by - br * 0.32, br * 0.22, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'room_scanner': {
      // Subtle rotating cyan robot-vacuum radar sweep arc!
      ctx.save();
      ctx.translate(w * 0.5 + px * 0.5, h * 0.5 + py * 0.5);
      ctx.strokeStyle = 'rgba(56, 248, 255, 0.22)';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 185, t * 1.1, t * 1.1 + 1.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 290, -t * 0.8, -t * 0.8 + 1.2); ctx.stroke();
      ctx.restore();
      break;
    }
    case 'room_breakfast': {
      // Warm golden morning toast-glow bokeh circles!
      for (let i = 0; i < 8; i++) {
        const bx = w * (0.12 + i * 0.11);
        const by = h * (0.2 + ((i * 31) % 60) / 100);
        ctx.fillStyle = 'rgba(253, 224, 71, 0.14)';
        ctx.beginPath(); ctx.arc(bx, by, 34 + (i % 3) * 18, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'room_cybergrid': {
      // Sci-fi smart-home neon violet/cyan floor blueprint grid!
      ctx.strokeStyle = 'rgba(56, 248, 255, 0.14)';
      ctx.lineWidth = 1.5;
      const step = 84;
      const ox = (px % step + step) % step;
      const oy = (py % step + step) % step;
      for (let x = ox; x < w; x += step) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = oy; y < h; y += step) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
      break;
    }
    case 'room_blanketfort': {
      // Cozy colorful party-fort string lights draped across top-left & top-right corners!
      drawCornerStringLights(ctx, w, h, t, ['#fde047', '#f472b6', '#38f8ff', '#4ade80']);
      break;
    }

    // --- ICE RINK (17-22) ---
    case 'ice_frost': {
      // Rotating crystalline giant frost-star watermark on the ice!
      ctx.save();
      ctx.translate(w * 0.5 + px * 0.5, h * 0.5 + py * 0.5);
      ctx.rotate(t * 0.08);
      ctx.strokeStyle = 'rgba(224, 249, 255, 0.28)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 210, Math.sin(a) * 210); ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'ice_spotlights': {
      // Dramatic pro-arena stadium spotlight pools sweeping across the rink (cached offscreen glow sprite!)
      for (let i = 0; i < 2; i++) {
        const sx = w * (0.28 + i * 0.44) + Math.sin(t * 0.9 + i * 2) * 85;
        const sy = h * 0.5 + Math.cos(t * 0.7 + i) * 55;
        drawCachedGlow(
          ctx,
          'ice_spotlight_glow',
          sx,
          sy,
          155,
          [[0, 'rgba(255, 255, 255, 0.22)'], [1, 'rgba(255, 255, 255, 0)']]
        );
      }
      break;
    }
    case 'ice_mirror': {
      // Gleaming freshly-resurfaced rainbow-prism Zamboni gloss tracks!
      for (let i = 0; i < 3; i++) {
        const ry = h * (0.3 + i * 0.2);
        const rg = ctx.createLinearGradient(0, ry - 26, 0, ry + 26);
        rg.addColorStop(0, 'rgba(255,255,255,0)');
        rg.addColorStop(0.5, i === 1 ? 'rgba(253, 224, 71, 0.16)' : 'rgba(186, 230, 253, 0.20)');
        rg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, ry - 26, w, 52);
      }
      break;
    }
    case 'ice_stadium': {
      // Flashing championship arena camera flashes around the perimeter!
      for (let i = 0; i < 12; i++) {
        const flash = Math.max(0, Math.sin(t * 7 + i * 2.3) - 0.65) * 2.8;
        if (flash <= 0.05) continue;
        const fx = i < 6 ? w * (0.1 + i * 0.16) : w * (0.1 + (i - 6) * 0.16);
        const fy = i < 6 ? 38 : h - 38;
        ctx.fillStyle = `rgba(255, 250, 210, ${flash * 0.7})`;
        ctx.beginPath(); ctx.arc(fx, fy, 10 + flash * 14, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'ice_pine_chalet': {
      // Warm amber cabin-window glow in corners + drifting thick snowflakes!
      for (const [cx, cy] of [[w * 0.08, h * 0.88], [w * 0.92, h * 0.88]]) {
        const cg = ctx.createRadialGradient(cx, cy, 10, cx, cy, 180);
        cg.addColorStop(0, 'rgba(251, 191, 36, 0.30)'); cg.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, 180, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'ice_aurora_peaks': {
      // Lush Aurora Glacier Arena: glowing center-ice snowflake crest under translucent ice, shimmering prism ice-crystal ridges, skate-carve arcs & rippling Northern Lights!
      // 1. Center-ice championship crystalline snowflake emblem painted beneath the ice!
      ctx.save();
      ctx.translate(w * 0.5 + px * 0.5, h * 0.5 + py * 0.5);
      const medG = ctx.createRadialGradient(0, 0, 12, 0, 0, 145);
      medG.addColorStop(0, 'rgba(56, 248, 255, 0.26)');
      medG.addColorStop(0.55, 'rgba(167, 139, 250, 0.16)');
      medG.addColorStop(1, 'rgba(167, 139, 250, 0)');
      ctx.fillStyle = medG; ctx.beginPath(); ctx.arc(0, 0, 145, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(224, 249, 255, 0.42)'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + t * 0.04;
        const ex = Math.cos(a) * 102, ey = Math.sin(a) * 102;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ex, ey); ctx.stroke();
        const bx = Math.cos(a) * 62, by = Math.sin(a) * 62;
        ctx.beginPath();
        ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a + 0.65) * 28, by + Math.sin(a + 0.65) * 28);
        ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a - 0.65) * 28, by + Math.sin(a - 0.65) * 28);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(0, 0, 118, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();

      // 2. Crisp gleaming skate-blade carve arcs & sparkling ice crystals across the central rink!
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)'; ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const ax = w * (0.2 + i * 0.12) + px * 0.5;
        const ay = h * (0.3 + (i % 2) * 0.36) + py * 0.5;
        ctx.beginPath(); ctx.arc(ax, ay, 72 + (i % 3) * 24, 0.4 + i, 2.2 + i); ctx.stroke();
      }

      // 3. Rippling emerald-cyan-violet Northern Lights aurora curtain sweeping across the rink!
      for (let b = 0; b < 3; b++) {
        ctx.strokeStyle = b === 0 ? 'rgba(52, 211, 153, 0.28)' : b === 1 ? 'rgba(56, 248, 255, 0.25)' : 'rgba(192, 132, 252, 0.24)';
        ctx.lineWidth = 28;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let x = -40; x <= w + 40; x += 48) {
          const y = h * (0.24 + b * 0.26) + Math.sin(x * 0.006 + t * 1.2 + b) * 42;
          if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // 4. Sparkling floating 6-point translucent prism snowflakes!
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)'; ctx.lineWidth = 2;
      for (let i = 0; i < 10; i++) {
        const sx = ((i * 157 + t * 22 + Math.sin(t + i) * 18) % w + w) % w;
        const sy = ((i * 89 + t * 28) % h + h) % h;
        const sr = 7 + (i % 3) * 4;
        for (let arm = 0; arm < 3; arm++) {
          const a = (arm * Math.PI) / 3 + t * 0.6;
          ctx.beginPath(); ctx.moveTo(sx - Math.cos(a) * sr, sy - Math.sin(a) * sr); ctx.lineTo(sx + Math.cos(a) * sr, sy + Math.sin(a) * sr); ctx.stroke();
        }
      }
      break;
    }

    // --- WHEELS (23-28) ---
    case 'wheels_chalk': {
      // Cute pastel driveway chalk hopscotch & stars painted on asphalt!
      ctx.strokeStyle = 'rgba(255, 250, 210, 0.32)';
      ctx.lineWidth = 3.5;
      for (let i = 0; i < 4; i++) {
        ctx.strokeRect(w * 0.16 + i * 38 + px * 0.6, h * 0.44 + py * 0.6, 34, 34);
      }
      break;
    }
    case 'wheels_skatepark': {
      // Bright skatepark chevron stripes & pennant garlands!
      drawCornerStringLights(ctx, w, h, t, ['#38bdf8', '#fb923c', '#fde047', '#4ade80']);
      break;
    }
    case 'wheels_grandprix': {
      // Classic red-and-white Grand Prix racing curb stripes along top & bottom road edges!
      const sw = 44;
      for (let x = 0; x < w; x += sw) {
        ctx.fillStyle = (Math.floor(x / sw) % 2 === 0) ? 'rgba(239, 68, 68, 0.42)' : 'rgba(255, 255, 255, 0.42)';
        ctx.fillRect(x, 0, sw, 14);
        ctx.fillRect(x, h - 14, sw, 14);
      }
      break;
    }
    case 'wheels_sanitation': {
      // Cheerful sunny leaf clusters & emerald recycling shimmer along curbs!
      const leafCols = ['rgba(74, 222, 128, 0.38)', 'rgba(250, 204, 21, 0.38)', 'rgba(251, 146, 60, 0.36)'];
      for (let i = 0; i < 16; i++) {
        const lx = ((i * 119 + t * 16) % w + w) % w;
        const ly = (i % 2 === 0 ? 45 + (i % 4) * 18 : h - 45 - (i % 4) * 18);
        ctx.fillStyle = leafCols[i % leafCols.length];
        ctx.beginPath(); ctx.ellipse(lx, ly, 11, 5.5, t + i, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'wheels_rescue': {
      // Alternating crimson-red & electric-blue emergency siren reflections pulsing on the corners!
      const redP = 0.14 + Math.max(0, Math.sin(t * 8)) * 0.16;
      const bluP = 0.14 + Math.max(0, -Math.sin(t * 8)) * 0.16;
      const rg = ctx.createRadialGradient(w * 0.12, h * 0.18, 10, w * 0.12, h * 0.18, 280);
      rg.addColorStop(0, `rgba(239, 68, 68, ${redP})`); rg.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
      const bg = ctx.createRadialGradient(w * 0.88, h * 0.82, 10, w * 0.88, h * 0.82, 280);
      bg.addColorStop(0, `rgba(56, 189, 248, ${bluP})`); bg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'wheels_monster_hwy': {
      // Sunset purple-gold monster-rig twilight glow & pulsing amber highway cat-eye lane studs!
      const sg = ctx.createLinearGradient(0, 0, w, h);
      sg.addColorStop(0, 'rgba(147, 51, 234, 0.22)');
      sg.addColorStop(0.5, 'rgba(249, 115, 22, 0.10)');
      sg.addColorStop(1, 'rgba(15, 23, 42, 0.28)');
      ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 10; i++) {
        const sx = ((i * 150 + t * 55) % w + w) % w;
        const glow = 0.55 + Math.sin(t * 6 + i) * 0.35;
        ctx.fillStyle = `rgba(253, 224, 71, ${glow})`;
        ctx.beginPath(); ctx.arc(sx, h * 0.5, 4.5, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }

    // --- KITCHEN (29-33) ---
    case 'kitchen_cinema': {
      // Warm movie-theater marquee golden light bulbs framing top & bottom edges!
      for (let x = 40; x < w - 30; x += 68) {
        const lit = 0.5 + Math.sin(t * 6 + x * 0.05) * 0.45;
        ctx.fillStyle = `rgba(253, 224, 71, ${lit * 0.65})`;
        ctx.beginPath(); ctx.arc(x, 18, 7, 0, Math.PI * 2); ctx.arc(x, h - 18, 7, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'kitchen_sushi': {
      // Drifting delicate pink sakura cherry-blossom petals & bamboo-mat glow!
      for (let i = 0; i < 18; i++) {
        const sx = ((i * 117 + t * 32) % (w + 60)) - 30;
        const sy = ((i * 73 + t * 24 + Math.sin(t * 2 + i) * 20) % (h + 60)) - 30;
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * 1.4 + i);
        ctx.fillStyle = 'rgba(251, 182, 206, 0.72)';
        ctx.beginPath(); ctx.ellipse(0, 0, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'kitchen_pizzeria': {
      // Warm wood-fired brick-oven golden ember glow along left/right edges!
      const eg = ctx.createRadialGradient(w * 0.5, h * 0.5, 160, w * 0.5, h * 0.5, w * 0.6);
      eg.addColorStop(0, 'rgba(251, 146, 60, 0)');
      eg.addColorStop(1, 'rgba(234, 88, 12, 0.24)');
      ctx.fillStyle = eg; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 12; i++) {
        const ex = ((i * 149 + Math.sin(t * 2 + i) * 24) % w + w) % w;
        const ey = h - (((t * 36 + i * 71) % h));
        ctx.fillStyle = 'rgba(254, 215, 170, 0.55)';
        ctx.beginPath(); ctx.arc(ex, ey, 3.5, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'kitchen_birthday': {
      // Festive rainbow party bunting flags & warm candle-light bokeh!
      drawCornerStringLights(ctx, w, h, t, ['#ff52d9', '#fde047', '#38f8ff', '#4ade80', '#fb923c']);
      break;
    }
    case 'kitchen_carnival': {
      // Joyful carnival midway colorful marquee lights & soft candy-pink spotlights!
      drawCornerStringLights(ctx, w, h, t * 1.4, ['#fde047', '#ef4444', '#38f8ff', '#a855f7']);
      for (let i = 0; i < 3; i++) {
        const sx = w * (0.2 + i * 0.3) + Math.sin(t + i) * 50;
        const sg = ctx.createRadialGradient(sx, h * 0.5, 10, sx, h * 0.5, 200);
        sg.addColorStop(0, i === 1 ? 'rgba(253, 224, 71, 0.16)' : 'rgba(244, 114, 182, 0.14)');
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, h * 0.5, 200, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }

    // --- WORLD MAP (34-39) ---
    case 'world_parchment':
    case 'world_tuscan':
    case 'world_meridian':
    case 'world_coralsea':
    case 'world_amazon':
    case 'world_aurora': {
      // Animated cartographer's dotted shipping-lane voyage arcs & rotating compass ring!
      ctx.save();
      ctx.strokeStyle = theme.glow + '55';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([10, 10]);
      ctx.lineDashOffset = -t * 32;
      ctx.beginPath();
      ctx.moveTo(w * 0.12 + px, h * 0.32 + py);
      ctx.quadraticCurveTo(w * 0.5 + px, h * 0.18 + py, w * 0.88 + px, h * 0.42 + py);
      ctx.moveTo(w * 0.16 + px, h * 0.72 + py);
      ctx.quadraticCurveTo(w * 0.52 + px, h * 0.84 + py, w * 0.86 + px, h * 0.64 + py);
      ctx.stroke();
      ctx.setLineDash([]);
      if (theme.motif === 'world_aurora') {
        ctx.strokeStyle = 'rgba(167, 139, 250, 0.30)';
        ctx.lineWidth = 24;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 64) {
          const y = 120 + Math.sin(x * 0.007 + t * 1.3) * 32;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    // --- SKY KINGDOM (40-44) ---
    case 'sky_cumulus':
    case 'sky_rainbows':
    case 'sky_pagoda':
    case 'sky_stratosphere':
    case 'sky_orbital': {
      // Sculpted sunlit Ghibli multi-tone cumulus cloud banks (creamy gold tops + warm peach bodies + lavender shadow undersides!)
      const isHighSpace = theme.motif === 'sky_orbital' || theme.motif === 'sky_stratosphere';
      for (let i = 0; i < 7; i++) {
        const cx = ((i * 245 + t * (16 + (i % 3) * 7) + px * 0.8) % (w + 280)) - 140;
        const cy = h * (0.14 + (i % 3) * 0.17) + Math.sin(t * 0.8 + i) * 8;
        const sc = 0.85 + (i % 3) * 0.22;
        ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
        // Soft rosy-lavender cloud underside shadow
        ctx.fillStyle = isHighSpace ? 'rgba(99, 102, 241, 0.22)' : 'rgba(186, 128, 168, 0.30)';
        ctx.beginPath(); ctx.ellipse(0, 14, 58, 20, 0, 0, Math.PI * 2); ctx.fill();
        // Warm sunlit cream-gold sculpted cumulus puffs
        const puffs = [[-36, 4, 24], [-8, -10, 34], [24, -4, 30], [46, 6, 22]];
        for (const [ox, oy, or] of puffs) {
          const cg = ctx.createRadialGradient(ox - 6, oy - 8, 3, ox, oy, or);
          cg.addColorStop(0, isHighSpace ? 'rgba(224, 242, 254, 0.44)' : 'rgba(255, 251, 235, 0.56)');
          cg.addColorStop(0.65, isHighSpace ? 'rgba(125, 211, 252, 0.24)' : 'rgba(254, 215, 170, 0.38)');
          cg.addColorStop(1, 'rgba(244, 162, 184, 0)');
          ctx.fillStyle = cg;
          ctx.beginPath(); ctx.arc(ox, oy, or, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
      if (theme.motif === 'sky_rainbows' || theme.motif === 'sky_pagoda') {
        // Luminous prismatic rainbow ribbon arching gracefully across the upper sky!
        const cols = ['rgba(255,89,94,0.20)', 'rgba(253,224,71,0.20)', 'rgba(74,222,128,0.18)', 'rgba(56,248,255,0.20)'];
        cols.forEach((col, i) => {
          ctx.strokeStyle = col; ctx.lineWidth = 9;
          ctx.beginPath(); ctx.arc(w * 0.5 + px * 0.3, h * 0.80, Math.min(w, h) * 0.58 - i * 10, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
        });
      } else if (theme.motif === 'sky_orbital') {
        ctx.strokeStyle = 'rgba(56, 248, 255, 0.36)'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.ellipse(w * 0.5 + px * 0.3, h * 0.92, w * 0.68, h * 0.58, 0, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      } else if (theme.motif === 'sky_stratosphere') {
        ctx.strokeStyle = 'rgba(255, 250, 224, 0.28)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(w * 0.14, h * 0.68); ctx.quadraticCurveTo(w * 0.24, h * 0.34, w * 0.38, 0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w * 0.86, h * 0.68); ctx.quadraticCurveTo(w * 0.76, h * 0.36, w * 0.64, 0); ctx.stroke();
      }
      break;
    }

    // --- COSMOS (45-49) ---
    case 'cosmos_comets': {
      // Sweeping glowing cyan-violet comet dust trails across parallax space!
      for (let i = 0; i < 4; i++) {
        const p = (t * 0.18 + i * 0.27) % 1;
        const cx = w * (1.1 - p * 1.25);
        const cy = h * (0.14 + i * 0.21 + p * 0.22);
        const cg = ctx.createLinearGradient(cx, cy, cx + 145, cy - 42);
        cg.addColorStop(0, 'rgba(56, 248, 255, 0.65)'); cg.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.strokeStyle = cg; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 145, cy - 42); ctx.stroke();
      }
      break;
    }
    case 'cosmos_lunar': {
      // Giant luminous golden crescent Cheese-Moon rising softly in background!
      ctx.save();
      ctx.translate(w * 0.78 + px * 0.6, h * 0.28 + py * 0.6);
      const mg = ctx.createRadialGradient(-20, -20, 10, 0, 0, 118);
      mg.addColorStop(0, 'rgba(254, 249, 195, 0.42)'); mg.addColorStop(0.65, 'rgba(250, 204, 21, 0.24)'); mg.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, 0, 118, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(253, 224, 71, 0.26)';
      ctx.beginPath(); ctx.arc(0, 0, 74, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(161, 98, 7, 0.18)';
      ctx.beginPath(); ctx.arc(-22, -14, 16, 0, Math.PI * 2); ctx.arc(24, 18, 12, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      break;
    }
    case 'cosmos_ringlanes': {
      // Majestic translucent sweeping Saturn-style planetary ring-lanes arcing across the full viewport!
      ctx.save();
      ctx.translate(w * 0.5 + px * 0.4, h * 0.5 + py * 0.4);
      ctx.rotate(-0.22);
      for (let i = 0; i < 4; i++) {
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(253, 224, 71, 0.20)' : 'rgba(56, 248, 255, 0.18)';
        ctx.lineWidth = 10 - i * 1.5;
        ctx.beginPath(); ctx.ellipse(0, 0, w * (0.42 + i * 0.08), h * (0.16 + i * 0.04), 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'cosmos_aurora': {
      // Bioluminescent Star-Whale sonar wave rings & aurora ribbons!
      for (let i = 0; i < 3; i++) {
        const phase = (t * 0.35 + i * 0.33) % 1;
        ctx.strokeStyle = `rgba(45, 212, 191, ${(1 - phase) * 0.34})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(w * 0.5 + px * 0.4, h * 0.5 + py * 0.4, 55 + phase * 360, 0, Math.PI * 2); ctx.stroke();
      }
      break;
    }
    case 'cosmos_corona': {
      // Blazing golden Solar Corona rays radiating softly from behind center!
      ctx.save();
      ctx.translate(w * 0.5 + px * 0.3, h * 0.5 + py * 0.3);
      ctx.rotate(t * 0.12);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(253, 224, 71, 0.10)' : 'rgba(249, 115, 22, 0.08)';
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a - 0.1) * w * 0.7, Math.sin(a - 0.1) * w * 0.7);
        ctx.lineTo(Math.cos(a + 0.1) * w * 0.7, Math.sin(a + 0.1) * w * 0.7); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      break;
    }

    // --- MULTIVERSE (50-55) ---
    case 'multi_quasar': {
      // Twin sweeping relativistic cyan & magenta quasar lighthouse beams!
      ctx.save();
      ctx.translate(w * 0.5 + px * 0.3, h * 0.5 + py * 0.3);
      ctx.rotate(Math.sin(t * 0.45) * 0.35 - 0.45);
      const qg = ctx.createLinearGradient(0, -h * 0.75, 0, h * 0.75);
      qg.addColorStop(0, 'rgba(56, 248, 255, 0)');
      qg.addColorStop(0.45, 'rgba(56, 248, 255, 0.22)');
      qg.addColorStop(0.55, 'rgba(217, 70, 239, 0.22)');
      qg.addColorStop(1, 'rgba(217, 70, 239, 0)');
      ctx.fillStyle = qg;
      ctx.beginPath();
      ctx.moveTo(-18, 0); ctx.lineTo(-140, -h * 0.75); ctx.lineTo(140, -h * 0.75); ctx.lineTo(18, 0);
      ctx.lineTo(140, h * 0.75); ctx.lineTo(-140, h * 0.75); ctx.closePath(); ctx.fill();
      ctx.restore();
      break;
    }
    case 'multi_spiral': {
      // Grand rotating rose-gold & cyan galactic spiral arms behind the arena!
      ctx.save();
      ctx.translate(w * 0.5 + px * 0.4, h * 0.5 + py * 0.4);
      ctx.rotate(t * 0.14);
      for (let arm = 0; arm < 4; arm++) {
        ctx.save(); ctx.rotate((arm * Math.PI) / 2);
        ctx.strokeStyle = arm % 2 === 0 ? 'rgba(244, 114, 182, 0.22)' : 'rgba(56, 248, 255, 0.20)';
        ctx.lineWidth = 14; ctx.lineCap = 'round';
        ctx.beginPath();
        for (let s = 0; s <= 18; s++) {
          const f = s / 18, a = f * 2.8, rad = 30 + f * 310;
          if (s === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      break;
    }
    case 'multi_einstein': {
      // Dramatic golden Gargantua gravitational lensing halo & swirling amber accretion streams!
      ctx.save();
      ctx.translate(w * 0.5 + px * 0.35, h * 0.5 + py * 0.35);
      const eg = ctx.createRadialGradient(0, 0, 115, 0, 0, 285);
      eg.addColorStop(0, 'rgba(255, 158, 61, 0)');
      eg.addColorStop(0.45, 'rgba(255, 190, 90, 0.24)');
      eg.addColorStop(0.75, 'rgba(217, 70, 239, 0.16)');
      eg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(0, 0, 285, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.34)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 185 + Math.sin(t * 2) * 6, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      break;
    }
    case 'multi_web': {
      // Pulsing luminous Cosmic Web energy filaments, rotating distant spiral galaxies & animated golden starlight pulses!
      // Gentle rotating cosmic dust spiral behind the action
      ctx.save();
      ctx.translate(w * 0.5 + px * 0.35, h * 0.5 + py * 0.35);
      ctx.rotate(t * 0.08);
      for (let arm = 0; arm < 3; arm++) {
        ctx.save(); ctx.rotate((arm * Math.PI * 2) / 3);
        ctx.strokeStyle = arm === 0 ? 'rgba(56, 248, 255, 0.14)' : arm === 1 ? 'rgba(244, 114, 182, 0.14)' : 'rgba(253, 224, 71, 0.14)';
        ctx.lineWidth = 18; ctx.lineCap = 'round';
        ctx.beginPath();
        for (let s = 0; s <= 16; s++) {
          const f = s / 16, a = f * 2.5, rad = 45 + f * 350;
          if (s === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.stroke(); ctx.restore();
      }
      ctx.restore();
      // Pulsing golden/cyan energy packets gliding along web arcs
      const pts = [[0.14, 0.24], [0.46, 0.16], [0.84, 0.24], [0.86, 0.72], [0.52, 0.82], [0.16, 0.74]];
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = [w * pts[i][0] + px * 0.5, h * pts[i][1] + py * 0.5];
        const [x2, y2] = [w * pts[(i + 1) % pts.length][0] + px * 0.5, h * pts[(i + 1) % pts.length][1] + py * 0.5];
        const mx = (x1 + x2) * 0.5 + Math.sin(i * 2.1) * 35;
        const my = (y1 + y2) * 0.5 + Math.cos(i * 1.9) * 35;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(129, 140, 248, 0.28)' : 'rgba(56, 248, 255, 0.26)';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(mx, my, x2, y2); ctx.stroke();
        const f = (t * 0.42 + i * 0.17) % 1;
        const inv = 1 - f;
        const px2 = inv * inv * x1 + 2 * inv * f * mx + f * f * x2;
        const py2 = inv * inv * y1 + 2 * inv * f * my + f * f * y2;
        ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#38f8ff';
        ctx.beginPath(); ctx.arc(px2, py2, 5, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'multi_bubbles': {
      // Live floating iridescent soap-bubble universes drifting gently in multi-depth parallax!
      for (let i = 0; i < 7; i++) {
        const bx = ((i * 217 + t * (14 + (i % 3) * 6) + px) % (w + 140)) - 70;
        const by = h * (0.18 + ((i * 29) % 64) / 100) + Math.sin(t * 1.1 + i) * 20;
        const br = 26 + (i % 3) * 18;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(56, 248, 255, 0.45)' : 'rgba(232, 121, 249, 0.45)';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(255, 250, 210, 0.25)';
        ctx.beginPath(); ctx.arc(bx, by, br * 0.32, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath(); ctx.ellipse(bx - br * 0.34, by - br * 0.34, br * 0.22, br * 0.09, -0.7, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'multi_throne': {
      // Royal Prismatic Multiverse Crown Mandala rotating majestically behind Stage 56!
      ctx.save();
      ctx.translate(w * 0.5 + px * 0.3, h * 0.5 + py * 0.3);
      ctx.rotate(t * 0.16);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.32)';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 210, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 82, 217, 0.26)';
      ctx.beginPath(); ctx.arc(0, 0, 275, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const x1 = Math.cos(a) * 145, y1 = Math.sin(a) * 145;
        const x2 = Math.cos(a + Math.PI * 0.75) * 145, y2 = Math.sin(a + Math.PI * 0.75) * 145;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(253, 224, 71, 0.24)' : 'rgba(56, 248, 255, 0.22)';
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
      ctx.restore();
      break;
    }
    default:
      break;
  }

  ctx.restore();
}

/**
 * Draw subtle non-blocking foreground edge depth accents (outer corners only!)
 * so every stage feels framed with lush depth at 60fps without obscuring HUD or center play!
 */
export function drawStageForegroundFrame(ctx, state, stage, w, h, t) {
  const theme = getStageTheme(stage.index);
  ctx.save();
  // Subtle stage-colored radial corner glow halo (adds cozy depth & unmistakable per-stage identity!)
  const cornerR = Math.min(w, h) * 0.36;
  const gTL = ctx.createRadialGradient(0, h, 10, 0, h, cornerR);
  gTL.addColorStop(0, `${theme.glow}22`);
  gTL.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gTL;
  ctx.fillRect(0, h - cornerR, cornerR, cornerR);

  const gBR = ctx.createRadialGradient(w, h, 10, w, h, cornerR);
  gBR.addColorStop(0, `${theme.accent}22`);
  gBR.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gBR;
  ctx.fillRect(w - cornerR, h - cornerR, cornerR, cornerR);

  // Gently swaying foreground botanical/kelp fronds in Micro & Reef bottom corners
  if (stage.biome === 'micro' || stage.biome === 'reef') {
    const col = stage.index === 10 ? 'rgba(88, 28, 135, 0.42)' : 'rgba(6, 78, 59, 0.34)';
    ctx.fillStyle = col;
    for (const side of [-1, 1]) {
      const bx = side < 0 ? 14 : w - 14;
      const sway = Math.sin(t * 1.5 + side) * 14;
      ctx.beginPath();
      ctx.moveTo(bx, h + 10);
      ctx.quadraticCurveTo(bx - side * 42 + sway, h - 72, bx - side * 12 + sway * 1.3, h - 135);
      ctx.quadraticCurveTo(bx - side * 66 + sway * 0.7, h - 55, bx - side * 52, h + 10);
      ctx.closePath();
      ctx.fill();
    }
  } else if (stage.isSpace) {
    // Soft foreground cosmic bokeh sparkles & drifting stardust depth particles!
    const px = -(state.camera.x - state.worldW * 0.5) * 0.28;
    const py = -(state.camera.y - state.worldH * 0.5) * 0.28;
    for (let i = 0; i < 14; i++) {
      const sx = ((i * 193 + t * (26 + (i % 3) * 12) + px) % (w + 80) + (w + 80)) % (w + 80) - 40;
      const sy = ((i * 127 + Math.sin(t * 1.4 + i) * 22 + py) % (h + 80) + (h + 80)) % (h + 80) - 40;
      const sr = 2.8 + (i % 4) * 2.2;
      const alpha = 0.22 + Math.sin(t * 3 + i) * 0.14;
      ctx.fillStyle = i % 3 === 0 ? `rgba(253, 224, 71, ${alpha})` : i % 3 === 1 ? `rgba(56, 248, 255, ${alpha})` : `rgba(244, 114, 182, ${alpha})`;
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawCornerStringLights(ctx, w, h, t, colors) {
  // Draped festoon bunting arcs neatly tucked in lower-left & lower-right corners (clear of top HUD!)
  for (const side of [0, 1]) {
    ctx.save();
    const x0 = side === 0 ? 0 : w;
    const x1 = side === 0 ? w * 0.24 : w * 0.76;
    const y0 = h * 0.82;
    const y1 = h;
    ctx.strokeStyle = 'rgba(255, 250, 235, 0.45)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(side === 0 ? w * 0.14 : w * 0.86, h * 0.94, x1, y1);
    ctx.stroke();
    for (let i = 1; i <= 5; i++) {
      const f = i / 6;
      const bx = x0 + (x1 - x0) * f;
      const by = y0 + (y1 - y0) * f + Math.sin(f * Math.PI) * 18;
      const pulse = 0.65 + Math.sin(t * 5 + i + side * 2) * 0.35;
      ctx.fillStyle = colors[(i + side) % colors.length];
      ctx.globalAlpha = pulse;
      ctx.beginPath(); ctx.arc(bx, by, 6.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}
