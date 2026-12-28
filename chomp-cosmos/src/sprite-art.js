/**
 * Chomp Cosmos v4 — Illustrated Pixar/Storybook RGBA WebP Sprite Registry
 *
 * Preloads all 63 crisp 256x256 RGBA WebP foreground sprites (zero external CDNs):
 *  - All 10 Realm-Specific Signature Bosses
 *  - 9 Unmistakable Real-World Geography Country Silhouettes for World Map
 *  - Reef Helper Dolphin, Turbo Quad-Drone, Reef Minnow, Seahorse
 *  - Upgraded Pixar-grade Living Room, Ice Rink, Kitchen, Wheels & Treasure sprites
 * With clean fallback to the procedural renderer before decode completes,
 * plus live animated overlays (sirens, beacons, exhaust flames, brushes, shimmer).
 */

export const SPRITE_KEYS = [
  // Micro & Coral Reef + Helpers (Pixar Illustrated)
  'waterdrop',
  'water_bear',
  'amoeba_hero',
  'pond_goldfish',
  'pond_snail',
  'tadpole',
  'brine_shrimp',
  'reef_fish',
  'reef_minnow',
  'reef_seahorse',
  'puffer_hero',
  'turtle_hero',
  'ocean_shark',
  'abyss_dragon',
  'jelly',
  'crab',
  'helper_dolphin',
  'helper_drone',

  // Sky Breach & Cloud Kingdom (Pixar Storybook Illustrated)
  'sky_dragon',
  'biplane',
  'jumbo_jet',
  'ufo',
  'hot_air_balloon',
  'sky_castle',

  // Wheels / Vehicles / City Top-Down
  'tricycle',
  'bmx_bike',
  'race_kart',
  'garbage_truck',
  'fire_garbage_mashup',
  'mega_semi_trailer',
  'car_obj',
  'bus_obj',
  'skyscraper',

  // Living Room Top-Down
  'robo_vac',
  'mega_vac_bot',
  'couch_monster',
  'dust_bunny',
  'plush_pillow',
  'rubber_duck',
  'cookie_crumb',
  'lego_brick',

  // Ice Rink Top-Down
  'hockey_puck',
  'zamboni',
  'hockey_player',
  'ice_skate',
  'goalie_net',
  'giant_snowball',

  // Kitchen Top-Down
  'pizza_wheel',
  'sushi_roll',
  'donut',
  'burger',
  'cupcake',
  'taco',

  // World Map Countries (9 Recognizable Real-World Geography Relief Islands!)
  'vatican_city',
  'italy_boot',
  'france_hex',
  'brazil_map',
  'japan_map',
  'uk_map',
  'canada_map',
  'mega_island_continent',
  'giant_russia',

  // Specials & All 10 Signature Realm Bosses
  'treasure_chest',
  'treasure_clam',
  'boss_micro_king',
  'boss_octopus',
  'boss_livingroom',
  'boss_ice_zamboni',
  'boss_wheels_monster',
  'boss_kitchen_chef',
  'boss_world_globe',
  'boss_sky_zeppelin',
  'boss_cosmos_dragon',
  'boss_cosmic_kraken',
];

// Map heroShape -> { key, scale, topDownRotate? }
export const HERO_SPRITE_MAP = {
  waterdrop: { key: 'waterdrop', scale: 2.35 },
  microbe: { key: 'amoeba_hero', scale: 2.45 },
  water_bear: { key: 'water_bear', scale: 2.45 },
  pond_goldfish: { key: 'pond_goldfish', scale: 2.6 },
  reef_fish: { key: 'reef_fish', scale: 2.5 },
  puffer_hero: { key: 'puffer_hero', scale: 2.4 },
  turtle_hero: { key: 'turtle_hero', scale: 2.65 },
  ocean_shark: { key: 'ocean_shark', scale: 2.8 },
  abyss_dragon: { key: 'abyss_dragon', scale: 2.85 },
  sky_dragon: { key: 'sky_dragon', scale: 2.95 },

  dust_bunny: { key: 'dust_bunny', scale: 2.4 },
  toy_duck: { key: 'rubber_duck', scale: 2.4 },
  robo_vac: { key: 'robo_vac', scale: 2.38, topDownRotate: true },
  mega_vac_bot: { key: 'mega_vac_bot', scale: 2.45, topDownRotate: true },
  couch_monster: { key: 'couch_monster', scale: 2.55 },

  hockey_puck: { key: 'hockey_puck', scale: 2.35, topDownRotate: true },
  zamboni: { key: 'zamboni', scale: 2.65, topDownRotate: true },
  giant_snowball: { key: 'giant_snowball', scale: 2.4 },

  tricycle: { key: 'tricycle', scale: 2.55, topDownRotate: true },
  bmx_bike: { key: 'bmx_bike', scale: 2.65, topDownRotate: true },
  race_kart: { key: 'race_kart', scale: 2.7, topDownRotate: true },
  garbage_truck: { key: 'garbage_truck', scale: 2.85, topDownRotate: true },
  fire_garbage_mashup: { key: 'fire_garbage_mashup', scale: 2.95, topDownRotate: true },
  mega_semi_trailer: { key: 'mega_semi_trailer', scale: 3.0, topDownRotate: true },

  sushi_roll: { key: 'sushi_roll', scale: 2.35 },
  pizza_wheel: { key: 'pizza_wheel', scale: 2.42 },

  vatican_city: { key: 'vatican_city', scale: 2.0 },
  italy_boot: { key: 'italy_boot', scale: 3.1 },
  france_hex: { key: 'france_hex', scale: 3.05 },
  mega_island_continent: { key: 'mega_island_continent', scale: 3.2 },
  brazil_map: { key: 'brazil_map', scale: 3.25 },
  giant_russia: { key: 'giant_russia', scale: 3.6 },
};

// Map NPC speciesId (priority) -> { key, scale, topDownRotate? }
export const NPC_SPECIES_SPRITE_MAP = {
  amoeba: { key: 'amoeba_hero', scale: 2.35 },
  brine_shrimp: { key: 'brine_shrimp', scale: 2.45 },
  pond_snail: { key: 'pond_snail', scale: 2.4 },
  tadpole: { key: 'tadpole', scale: 2.55 },
  minnow_fry: { key: 'reef_minnow', scale: 2.45 },
  neon_tetra: { key: 'reef_minnow', scale: 2.45 },
  sardine: { key: 'reef_minnow', scale: 2.5 },
  seahorse: { key: 'reef_seahorse', scale: 2.45 },
  clownfish: { key: 'reef_fish', scale: 2.45 },
  pufferfish: { key: 'puffer_hero', scale: 2.35 },
  turtle: { key: 'turtle_hero', scale: 2.55 },
  hammerhead: { key: 'ocean_shark', scale: 2.75 },
  barracuda: { key: 'ocean_shark', scale: 2.65 },
  jellyfish: { key: 'jelly', scale: 2.55 },
  crab: { key: 'crab', scale: 2.4 },

  crumb: { key: 'cookie_crumb', scale: 2.2 },
  lego_brick: { key: 'lego_brick', scale: 2.25 },
  rubber_duck: { key: 'rubber_duck', scale: 2.35 },
  pillow: { key: 'plush_pillow', scale: 2.4 },
  robo_vac_npc: { key: 'robo_vac', scale: 2.35, topDownRotate: true },
  armchair: { key: 'couch_monster', scale: 2.45 },
  sofa_npc: { key: 'couch_monster', scale: 2.6 },

  hockey_puck_npc: { key: 'hockey_puck', scale: 2.2, topDownRotate: true },
  ice_skate: { key: 'ice_skate', scale: 2.35 },
  hockey_player: { key: 'hockey_player', scale: 2.5, topDownRotate: true },
  goalie_net: { key: 'goalie_net', scale: 2.5 },
  zamboni_npc: { key: 'zamboni', scale: 2.65, topDownRotate: true },

  bicycle_npc: { key: 'bmx_bike', scale: 2.55, topDownRotate: true },
  taxi_car: { key: 'car_obj', scale: 2.65, topDownRotate: true },
  school_bus: { key: 'bus_obj', scale: 2.8, topDownRotate: true },
  garbage_truck_npc: { key: 'garbage_truck', scale: 2.85, topDownRotate: true },
  firetruck_npc: { key: 'fire_garbage_mashup', scale: 2.9, topDownRotate: true },
  monster_rig: { key: 'mega_semi_trailer', scale: 2.95, topDownRotate: true },
  skyscraper: { key: 'skyscraper', scale: 2.55 },

  donut: { key: 'donut', scale: 2.3 },
  cupcake: { key: 'cupcake', scale: 2.35 },
  taco: { key: 'taco', scale: 2.38 },
  burger: { key: 'burger', scale: 2.38 },

  // World Map Real-World Geography Countries (generously scaled so coastlines read unmistakably, with Vatican tiny!)
  vatican_npc: { key: 'vatican_city', scale: 1.85 },
  italy_npc: { key: 'italy_boot', scale: 3.1 },
  france_npc: { key: 'france_hex', scale: 3.05 },
  brazil_npc: { key: 'brazil_map', scale: 3.2 },
  japan_npc: { key: 'japan_map', scale: 3.15 },
  uk_npc: { key: 'uk_map', scale: 3.1 },
  canada_npc: { key: 'canada_map', scale: 3.4 },
  australia_npc: { key: 'mega_island_continent', scale: 3.2 },
  russia_npc: { key: 'giant_russia', scale: 3.65 },

  // Sky Breach & Cloud Kingdom (Pixar Storybook Illustrated!)
  hot_air_balloon: { key: 'hot_air_balloon', scale: 2.65 },
  biplane: { key: 'biplane', scale: 2.75 },
  jumbo_jet: { key: 'jumbo_jet', scale: 2.85 },
  sky_castle: { key: 'sky_castle', scale: 2.85 },
  ufo: { key: 'ufo', scale: 2.75 },
};

const spriteImages = new Map();
const tintedSpriteCache = new Map();
const paintedProceduralCache = new Map();
const glowSpriteCache = new Map();
const starSpriteCache = new Map();
let paintScratchCanvas = null;
let paintScratchCtx = null;
let tintedCpuCanvas = null;
let tintedCpuCtx = null;
let vignetteSprite = null;
let preloaded = false;
const paintedCacheStats = { hits: 0, misses: 0 };

const MAX_TINTED_CACHE = 72;
const MAX_PROCEDURAL_PAINT_CACHE = 48;

export function getPaintedSpriteCacheKey(stageOrKey, paintId) {
  return `${stageOrKey}:${paintId || 'original'}`;
}

export function getPaintedSpriteCacheStats() {
  return {
    hits: paintedCacheStats.hits,
    misses: paintedCacheStats.misses,
    illustratedSize: tintedSpriteCache.size,
    proceduralSize: paintedProceduralCache.size,
    totalSize: tintedSpriteCache.size + paintedProceduralCache.size,
  };
}

export function clearPaintedSpriteCache() {
  tintedSpriteCache.clear();
  paintedProceduralCache.clear();
  paintedCacheStats.hits = 0;
  paintedCacheStats.misses = 0;
}

// Vivid 3-stop shading ramps [shadow, midtone, highlight] per Hero Paint style!
// Pixel colorizer maps original sprite luminance onto these ramps while preserving
// razor-sharp dark outlines/eyes and crisp bright white stripes/sclera (zero muddy mixing!).
const PAINT_STYLES = {
  golden: {
    ramp: [[146, 64, 14], [250, 204, 21], [255, 251, 210]],
    glowKey: 'paint_glow_golden_v2',
    glowStops: [
      [0, 'rgba(254, 240, 138, 0.56)'],
      [0.58, 'rgba(245, 158, 11, 0.22)'],
      [0.74, 'rgba(253, 224, 71, 0.72)'],
      [0.80, 'rgba(253, 224, 71, 0.14)'],
      [1, 'rgba(245, 158, 11, 0)'],
    ],
    sparkles: ['#fffbeb', '#fde047', '#f59e0b'],
  },
  rainbow: {
    // 6-stop vivid spectrum swept smoothly across the hero body!
    spectrum: [
      [255, 59, 107],  // cherry pink-red
      [255, 159, 28],  // sunny orange
      [253, 224, 71],  // bright gold
      [52, 211, 153],  // vibrant mint-emerald
      [56, 189, 248],  // electric sky-cyan
      [192, 132, 252], // radiant violet
    ],
    glowKey: 'paint_glow_rainbow_v2',
    glowStops: [
      [0, 'rgba(255, 236, 130, 0.44)'],
      [0.54, 'rgba(255, 82, 217, 0.24)'],
      [0.74, 'rgba(56, 248, 255, 0.72)'],
      [0.81, 'rgba(255, 121, 198, 0.18)'],
      [1, 'rgba(56, 248, 255, 0)'],
    ],
    sparkles: ['#ff595e', '#fde047', '#4ade80', '#38f8ff', '#c084fc'],
  },
  cosmic_neon: {
    // Vivid electric cyan -> cobalt -> hot neon magenta gradient across body!
    spectrum: [
      [56, 248, 255],
      [59, 130, 246],
      [168, 85, 247],
      [255, 82, 217],
    ],
    glowKey: 'paint_glow_neon_v2',
    glowStops: [
      [0, 'rgba(103, 232, 249, 0.56)'],
      [0.56, 'rgba(168, 85, 247, 0.28)'],
      [0.74, 'rgba(56, 248, 255, 0.78)'],
      [0.81, 'rgba(255, 82, 217, 0.18)'],
      [1, 'rgba(168, 85, 247, 0)'],
    ],
    sparkles: ['#38f8ff', '#ff52d9', '#c084fc'],
  },
  bubblegum: {
    ramp: [[190, 24, 93], [255, 105, 180], [255, 228, 242]],
    glowKey: 'paint_glow_bubblegum_v2',
    glowStops: [
      [0, 'rgba(255, 192, 224, 0.54)'],
      [0.56, 'rgba(236, 72, 153, 0.26)'],
      [0.74, 'rgba(255, 121, 198, 0.75)'],
      [0.81, 'rgba(255, 121, 198, 0.14)'],
      [1, 'rgba(236, 72, 153, 0)'],
    ],
    sparkles: ['#ffffff', '#fbcfe8', '#f472b6'],
  },
  slime_green: {
    ramp: [[22, 101, 52], [132, 204, 22], [236, 252, 203]],
    glowKey: 'paint_glow_slime_v2',
    glowStops: [
      [0, 'rgba(217, 249, 157, 0.56)'],
      [0.56, 'rgba(34, 197, 94, 0.26)'],
      [0.74, 'rgba(163, 230, 53, 0.76)'],
      [0.81, 'rgba(74, 222, 128, 0.14)'],
      [1, 'rgba(34, 197, 94, 0)'],
    ],
    sparkles: ['#ecfccb', '#a3e635', '#4ade80'],
  },
};

function sampleSpectrumRgb(stops, u) {
  const n = stops.length;
  const wrapped = ((u % 1) + 1) % 1;
  const scaled = wrapped * n;
  const i0 = Math.floor(scaled) % n;
  const i1 = (i0 + 1) % n;
  const f = scaled - Math.floor(scaled);
  const c0 = stops[i0];
  const c1 = stops[i1];
  return [
    c0[0] + (c1[0] - c0[0]) * f,
    c0[1] + (c1[1] - c0[1]) * f,
    c0[2] + (c1[2] - c0[2]) * f,
  ];
}

function sampleLuminanceRamp(ramp, lum) {
  if (lum < 0.5) {
    const f = lum * 2;
    return [
      ramp[0][0] + (ramp[1][0] - ramp[0][0]) * f,
      ramp[0][1] + (ramp[1][1] - ramp[0][1]) * f,
      ramp[0][2] + (ramp[1][2] - ramp[0][2]) * f,
    ];
  }
  const f = (lum - 0.5) * 2;
  return [
    ramp[1][0] + (ramp[2][0] - ramp[1][0]) * f,
    ramp[1][1] + (ramp[2][1] - ramp[1][1]) * f,
    ramp[1][2] + (ramp[2][2] - ramp[1][2]) * f,
  ];
}

/**
 * Crisp luminance-preserving pixel colorizer (runs ONCE per cached sprite!).
 * Keeps dark outlines/pupils razor-sharp dark and bright white stripes/eye-sclera
 * crisp bright white, while recoloring midtone/colored pixels cleanly with zero mud!
 */
function colorizeCanvasPixels(octx, sz, paintId) {
  const style = PAINT_STYLES[paintId];
  if (!style) return;
  let imgData;
  try {
    imgData = octx.getImageData(0, 0, sz, sz);
  } catch {
    return;
  }
  const data = imgData.data;
  const isSpectrum = Array.isArray(style.spectrum);
  const invSz = 1 / sz;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 12) continue;

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
    const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
    const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // 1. Preserve razor-sharp dark outlines, black pupils & deep shadows!
    if (lum < 0.18) continue;

    // 2. Preserve crisp white eyes, teeth, specular shines & clownfish stripes!
    // (Low-saturation very bright pixels stay bright white with just a subtle 14% tint shimmer)
    const whiteGuard = (lum > 0.78 && sat < 0.22)
      ? Math.min(1, ((lum - 0.78) / 0.16) * (1 - sat / 0.22))
      : 0;
    const darkGuard = lum < 0.30 ? (0.30 - lum) / 0.12 : 0;
    const strength = Math.max(0.14, (1 - whiteGuard * 0.86) * (1 - darkGuard * 0.55));

    let tr, tg, tb;
    if (isSpectrum) {
      const px = (i >> 2) % sz;
      const py = ((i >> 2) * invSz) | 0;
      // Smooth diagonal rainbow/neon sweep across the hero silhouette
      const u = (px * invSz * 0.85 + py * invSz * 0.35);
      const base = sampleSpectrumRgb(style.spectrum, u);
      // Apply clean 3D luminance shading curve (keeps highlights glossy & shadows rich, never muddy!)
      if (lum < 0.52) {
        const shade = 0.28 + (lum / 0.52) * 0.72;
        tr = base[0] * shade;
        tg = base[1] * shade;
        tb = base[2] * shade;
      } else {
        const hi = (lum - 0.52) / 0.48;
        tr = base[0] + (255 - base[0]) * hi * 0.62;
        tg = base[1] + (255 - base[1]) * hi * 0.62;
        tb = base[2] + (255 - base[2]) * hi * 0.62;
      }
    } else {
      const mapped = sampleLuminanceRamp(style.ramp, Math.min(1, Math.max(0, (lum - 0.12) / 0.84)));
      tr = mapped[0];
      tg = mapped[1];
      tb = mapped[2];
    }

    data[i]     = Math.min(255, Math.max(0, (r + (tr - r) * strength) | 0));
    data[i + 1] = Math.min(255, Math.max(0, (g + (tg - g) * strength) | 0));
    data[i + 2] = Math.min(255, Math.max(0, (b + (tb - b) * strength) | 0));
  }

  octx.putImageData(imgData, 0, 0);
}

export function getTintedSprite(key, paintId) {
  const img = getLoadedSprite(key);
  if (!img) return null;
  if (!paintId || paintId === 'original' || !PAINT_STYLES[paintId] || typeof document === 'undefined') {
    return img;
  }
  const cacheKey = getPaintedSpriteCacheKey(key, paintId);
  let off = tintedSpriteCache.get(cacheKey);
  if (off) {
    paintedCacheStats.hits++;
    return off;
  }
  paintedCacheStats.misses++;

  // Keep cache bounded so memory stays tiny even across all 56 stages & 6 paints
  if (tintedSpriteCache.size >= MAX_TINTED_CACHE) {
    const oldest = tintedSpriteCache.keys().next().value;
    tintedSpriteCache.delete(oldest);
  }

  // Run one-time pixel colorization on a reusable CPU scratch canvas (willReadFrequently),
  // then copy ONCE onto a clean GPU-backed offscreen canvas so every subsequent drawImage
  // is a pure GPU-to-GPU blit with ZERO CPU->GPU upload overhead!
  const sz = 256;
  if (!tintedCpuCanvas || tintedCpuCanvas.width !== sz) {
    tintedCpuCanvas = document.createElement('canvas');
    tintedCpuCanvas.width = sz;
    tintedCpuCanvas.height = sz;
    tintedCpuCtx = tintedCpuCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!tintedCpuCtx) return img;
  tintedCpuCtx.clearRect(0, 0, sz, sz);
  tintedCpuCtx.drawImage(img, 0, 0, sz, sz);
  colorizeCanvasPixels(tintedCpuCtx, sz, paintId);

  off = document.createElement('canvas');
  off.width = sz;
  off.height = sz;
  const gpuCtx = off.getContext('2d');
  if (!gpuCtx) return img;
  gpuCtx.drawImage(tintedCpuCanvas, 0, 0, sz, sz);
  tintedSpriteCache.set(cacheKey, off);
  return off;
}

/**
 * Draw a glowing Hero Paint aura + twinkling paint sparkles around any hero!
 * Pre-baked ring inside cached offscreen glow sprite + cached stars -> zero per-frame strokes/saves!
 */
export function drawPaintAura(ctx, paintId, r, t = 0) {
  const style = PAINT_STYLES[paintId];
  if (!style) return;
  const pulse = 0.86 + Math.sin(t * 6.0) * 0.12;
  drawCachedGlow(ctx, style.glowKey, 0, 0, r * 1.56, style.glowStops, pulse);

  const count = paintId === 'rainbow' ? 4 : 3;
  const speed = paintId === 'cosmic_neon' ? 3.2 : 2.1;
  const baseSz = Math.max(4.5, r * 0.2);
  for (let i = 0; i < count; i++) {
    const a = t * speed + (i * Math.PI * 2) / count;
    const sr = r * (1.28 + Math.sin(t * 5 + i * 1.7) * 0.08);
    const col = style.sparkles[i % style.sparkles.length];
    const sz = baseSz * (0.8 + Math.sin(t * 7 + i) * 0.2);
    drawCachedStar(ctx, Math.cos(a) * sr, Math.sin(a) * sr, sz, col);
  }
}

/**
 * Render a procedural hero draw callback with vivid Hero Paint applied!
 * When cacheStageKey is provided (e.g. 'stage_17_snowflake'), caches the colorized
 * GPU-backed bitmap per (stage, paintId) so subsequent frames are ONE
 * fast drawImage() with ZERO per-frame getImageData/putImageData or CPU pixel loops!
 */
export function drawPaintedProcedural(ctx, r, paintId, t, drawFn, cacheStageKey = null) {
  if (!paintId || paintId === 'original' || !PAINT_STYLES[paintId] || typeof document === 'undefined') {
    drawFn(ctx);
    return;
  }
  const sz = 144;
  const half = sz * 0.5;
  const maxExtent = Math.max(1, r * 2.25);
  const scale = (half * 0.86) / maxExtent;
  const drawHalf = half / scale;

  if (cacheStageKey) {
    const cacheKey = getPaintedSpriteCacheKey(cacheStageKey, paintId);
    const cached = paintedProceduralCache.get(cacheKey);
    if (cached) {
      paintedCacheStats.hits++;
      ctx.drawImage(cached, -drawHalf, -drawHalf, drawHalf * 2, drawHalf * 2);
      return;
    }
    paintedCacheStats.misses++;
    if (paintedProceduralCache.size >= MAX_PROCEDURAL_PAINT_CACHE) {
      const oldest = paintedProceduralCache.keys().next().value;
      paintedProceduralCache.delete(oldest);
    }
    if (!paintScratchCanvas) {
      paintScratchCanvas = document.createElement('canvas');
      paintScratchCanvas.width = sz;
      paintScratchCanvas.height = sz;
      paintScratchCtx = paintScratchCanvas.getContext('2d', { willReadFrequently: true });
    }
    if (!paintScratchCtx) {
      drawFn(ctx);
      return;
    }
    const sctx = paintScratchCtx;
    sctx.clearRect(0, 0, sz, sz);
    sctx.save();
    sctx.translate(half, half);
    sctx.scale(scale, scale);
    drawFn(sctx);
    sctx.restore();
    colorizeCanvasPixels(sctx, sz, paintId);

    // Promote once to a clean GPU-backed cached canvas (no willReadFrequently!)
    const gpuOff = document.createElement('canvas');
    gpuOff.width = sz;
    gpuOff.height = sz;
    const gpuCtx = gpuOff.getContext('2d');
    if (gpuCtx) {
      gpuCtx.drawImage(paintScratchCanvas, 0, 0, sz, sz);
      paintedProceduralCache.set(cacheKey, gpuOff);
      ctx.drawImage(gpuOff, -drawHalf, -drawHalf, drawHalf * 2, drawHalf * 2);
      return;
    }
  }

  if (!paintScratchCanvas) {
    paintScratchCanvas = document.createElement('canvas');
    paintScratchCanvas.width = sz;
    paintScratchCanvas.height = sz;
    paintScratchCtx = paintScratchCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!paintScratchCtx) {
    drawFn(ctx);
    return;
  }
  const sctx = paintScratchCtx;
  sctx.clearRect(0, 0, sz, sz);
  sctx.save();
  sctx.translate(half, half);
  sctx.scale(scale, scale);
  drawFn(sctx);
  sctx.restore();

  colorizeCanvasPixels(sctx, sz, paintId);
  ctx.drawImage(paintScratchCanvas, -drawHalf, -drawHalf, drawHalf * 2, drawHalf * 2);
}

/**
 * Offscreen cached radial glow sprite (zero per-frame CanvasGradient allocations!).
 * Blitting a 96x96 offscreen glow sprite via drawImage is 5-10x faster than
 * allocating and rasterizing createRadialGradient every frame at 1340x800.
 */
export function getGlowSprite(key, stops, size = 96) {
  if (typeof document === 'undefined') return null;
  let canvas = glowSpriteCache.get(key);
  if (canvas) return canvas;
  canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const gctx = canvas.getContext('2d');
  if (!gctx) return null;
  const half = size * 0.5;
  const grad = gctx.createRadialGradient(half, half, size * 0.04, half, half, half);
  for (let i = 0; i < stops.length; i++) {
    grad.addColorStop(stops[i][0], stops[i][1]);
  }
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  glowSpriteCache.set(key, canvas);
  return canvas;
}

export function drawCachedGlow(ctx, key, x, y, radius, stops, alpha = 1) {
  const sprite = getGlowSprite(key, stops);
  if (!sprite) return false;
  if (alpha < 0.999) {
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * alpha;
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
    ctx.globalAlpha = prev;
  } else {
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
  }
  return true;
}

/**
 * Offscreen cached 5-point glossy star sprite per color.
 * Eliminates hundreds of per-frame 10-vertex polygon tessellations & trig calls!
 */
export function drawCachedStar(ctx, x, y, outerR, color) {
  if (typeof document === 'undefined' || outerR <= 0.5) return false;
  let sprite = starSpriteCache.get(color);
  if (!sprite) {
    // Cap cache size to prevent unbounded growth from dynamic hsl() strings
    if (starSpriteCache.size > 48) {
      return false;
    }
    const sz = 44;
    const half = sz * 0.5;
    const rOut = 18;
    const rIn = rOut * 0.45;
    sprite = document.createElement('canvas');
    sprite.width = sz;
    sprite.height = sz;
    const sctx = sprite.getContext('2d');
    if (!sctx) return false;
    sctx.fillStyle = color;
    sctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? rOut : rIn;
      const px = half + Math.cos(a) * rad;
      const py = half + Math.sin(a) * rad;
      if (i === 0) sctx.moveTo(px, py);
      else sctx.lineTo(px, py);
    }
    sctx.closePath();
    sctx.fill();
    starSpriteCache.set(color, sprite);
  }
  const drawR = outerR * (22 / 18);
  ctx.drawImage(sprite, x - drawR, y - drawR, drawR * 2, drawR * 2);
  return true;
}

/**
 * Pre-rendered low-res offscreen vignette image (blits 10x faster than per-frame 1340x800 RadialGradient fill!).
 */
export function getVignetteSprite() {
  if (typeof document === 'undefined') return null;
  if (vignetteSprite) return vignetteSprite;
  const vw = 256;
  const vh = 160;
  const off = document.createElement('canvas');
  off.width = vw;
  off.height = vh;
  const vctx = off.getContext('2d');
  if (!vctx) return null;
  const vig = vctx.createRadialGradient(
    vw * 0.5, vh * 0.5, Math.min(vw, vh) * 0.38,
    vw * 0.5, vh * 0.5, Math.max(vw, vh) * 0.74
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2, 8, 24, 0.32)');
  vctx.fillStyle = vig;
  vctx.fillRect(0, 0, vw, vh);
  vignetteSprite = off;
  return vignetteSprite;
}

export function preloadSpriteArt() {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const key of SPRITE_KEYS) {
    const img = new Image();
    img.decoding = 'async';
    img.src = `assets/sprites/${key}.webp`;
    spriteImages.set(key, img);
  }
}

export function getLoadedSprite(key) {
  if (!preloaded) preloadSpriteArt();
  const img = spriteImages.get(key);
  if (img && img.complete && img.naturalWidth > 0) return img;
  return null;
}

export function areSpritesLoaded() {
  if (!preloaded) preloadSpriteArt();
  let loaded = 0;
  for (const img of spriteImages.values()) {
    if (img.complete && img.naturalWidth > 0) loaded++;
  }
  return { loaded, total: spriteImages.size };
}

/**
 * Draw an illustrated sprite cleanly centered at (0, 0) with optional subtle rim glow
 * and live animated embellishments (flashing firetruck sirens, spinning vac brushes,
 * breathing squash, glossy highlight shimmer).
 */
export function drawIllustratedSprite(ctx, key, drawSize, t, opts = {}) {
  const img = opts.paintId && opts.paintId !== 'original'
    ? getTintedSprite(key, opts.paintId, t)
    : getLoadedSprite(key);
  if (!img) return false;

  const half = drawSize * 0.5;
  ctx.save();

  // Animated swimming / driving secondary motion (gentle organic life!)
  if (opts.wobble) {
    const wx = 1 + Math.sin(t * 7.5 + (opts.phase || 0)) * opts.wobble;
    const wy = 1 - Math.sin(t * 7.5 + (opts.phase || 0)) * (opts.wobble * 0.7);
    ctx.scale(wx, wy);
  }

  // Spinning robot-vacuum corner brushes underneath the dome!
  if (key === 'robo_vac' || key === 'mega_vac_bot') {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(drawSize * 0.21, side * drawSize * 0.24);
      ctx.rotate(t * (side > 0 ? 11 : -11));
      ctx.strokeStyle = key === 'mega_vac_bot' ? 'rgba(253, 224, 71, 0.85)' : 'rgba(56, 248, 255, 0.85)';
      ctx.lineWidth = Math.max(1.8, drawSize * 0.018);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * drawSize * 0.13, Math.sin(a) * drawSize * 0.13);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  ctx.drawImage(img, -half, -half, drawSize, drawSize);

  // Live animated flashing red/blue emergency sirens on the Firetruck-Garbage-Truck Mashup!
  if (key === 'fire_garbage_mashup') {
    const blink = Math.sin(t * 16) > 0;
    const lx = drawSize * 0.19;
    const ly = blink ? -drawSize * 0.08 : drawSize * 0.08;
    drawCachedGlow(
      ctx,
      blink ? 'siren_blue' : 'siren_red',
      lx,
      ly,
      drawSize * 0.17,
      blink
        ? [[0, '#ffffff'], [0.35, 'rgba(56, 210, 255, 0.85)'], [1, 'rgba(255,255,255,0)']]
        : [[0, '#ffffff'], [0.35, 'rgba(255, 65, 85, 0.88)'], [1, 'rgba(255,255,255,0)']]
    );
  } else if (key === 'zamboni' || key === 'boss_ice_zamboni') {
    // Rotating amber warning beacon on top of Zamboni / Giant Zamboni Boss!
    const pulse = 0.55 + Math.sin(t * 14) * 0.38;
    const bx = key === 'boss_ice_zamboni' ? 0 : -drawSize * 0.09;
    const by = key === 'boss_ice_zamboni' ? -drawSize * 0.16 : 0;
    drawCachedGlow(
      ctx,
      'beacon_amber',
      bx,
      by,
      drawSize * 0.18,
      [[0, 'rgba(255, 251, 210, 0.95)'], [0.5, 'rgba(251, 191, 36, 0.72)'], [1, 'rgba(251, 191, 36, 0)']],
      pulse
    );
  } else if (key === 'boss_wheels_monster') {
    // Twin roaring orange-gold exhaust flames flickering behind the Mega Monster Truck Boss!
    const fl = 0.75 + Math.sin(t * 28) * 0.25;
    for (const side of [-1, 1]) {
      const fx = -drawSize * 0.44;
      const fy = side * drawSize * 0.17;
      drawCachedGlow(
        ctx,
        'exhaust_flame',
        fx - drawSize * 0.04,
        fy,
        drawSize * 0.16 * fl,
        [[0, '#ffffff'], [0.35, 'rgba(253, 224, 71, 0.92)'], [0.7, 'rgba(249, 115, 22, 0.72)'], [1, 'rgba(239, 68, 68, 0)']]
      );
    }
  } else if (key === 'boss_kitchen_chef') {
    // Swirling strawberry smoothie vortex glint!
    const pulse = 0.5 + Math.sin(t * 11) * 0.35;
    ctx.strokeStyle = `rgba(255, 240, 250, ${pulse})`;
    ctx.lineWidth = Math.max(2, drawSize * 0.018);
    ctx.beginPath();
    ctx.ellipse(0, -drawSize * 0.02, drawSize * 0.16, drawSize * 0.05, Math.sin(t * 6) * 0.2, 0, Math.PI * 2);
    ctx.stroke();
  } else if (key === 'helper_drone') {
    // Spinning cyan hover-rotor gleam on Turbo Drone helper!
    const pulse = 0.55 + Math.sin(t * 22) * 0.35;
    ctx.strokeStyle = `rgba(103, 232, 249, ${pulse})`;
    ctx.lineWidth = 2.4;
    for (const [rx, ry] of [[-0.27, -0.25], [0.27, -0.25], [-0.27, 0.25], [0.27, 0.25]]) {
      ctx.beginPath();
      ctx.arc(rx * drawSize, ry * drawSize, drawSize * 0.11, t * 14, t * 14 + Math.PI * 1.2);
      ctx.stroke();
    }
  } else if (key === 'ufo') {
    // Twinkling rainbow jewel lights & subtle shimmering tractor-beam aura under the UFO!
    const pulse = 0.45 + Math.sin(t * 10 + (opts.phase || 0)) * 0.35;
    const bg = ctx.createRadialGradient(0, drawSize * 0.24, 2, 0, drawSize * 0.32, drawSize * 0.24);
    bg.addColorStop(0, `rgba(103, 232, 249, ${pulse * 0.55})`);
    bg.addColorStop(1, 'rgba(103, 232, 249, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0, drawSize * 0.3, drawSize * 0.24, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === 'sky_dragon') {
    // Warm sunlit golden sparkle trailing off the Sky Dragon's feathered sunset wings!
    const glint = 0.45 + Math.sin(t * 8 + (opts.phase || 0)) * 0.42;
    const gx = -drawSize * 0.16 + Math.cos(t * 3) * drawSize * 0.05;
    const gy = -drawSize * 0.14 + Math.sin(t * 4) * drawSize * 0.05;
    ctx.strokeStyle = `rgba(255, 250, 200, ${glint})`;
    ctx.lineWidth = 2.2;
    const len = drawSize * 0.075;
    ctx.beginPath();
    ctx.moveTo(gx - len, gy); ctx.lineTo(gx + len, gy);
    ctx.moveTo(gx, gy - len); ctx.lineTo(gx, gy + len);
    ctx.stroke();
  } else if (key === 'treasure_chest' || key === 'vatican_city' || key === 'sky_castle') {
    // Twinkling golden glints!
    const glint = 0.45 + Math.sin(t * 7 + (opts.phase || 0)) * 0.45;
    ctx.fillStyle = `rgba(255, 252, 215, ${glint})`;
    const gx = Math.cos(t * 1.4) * drawSize * 0.16;
    const gy = -drawSize * 0.14 + Math.sin(t * 2.1) * drawSize * 0.06;
    const len = drawSize * 0.09;
    ctx.beginPath();
    ctx.moveTo(gx - len, gy); ctx.lineTo(gx + len, gy);
    ctx.moveTo(gx, gy - len); ctx.lineTo(gx, gy + len);
    ctx.strokeStyle = `rgba(255, 250, 200, ${glint})`;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  // Expressive animated chomp flash ring at nose when biting!
  if (opts.chompPulse > 0.15) {
    const cx = opts.isRadial ? 0 : drawSize * 0.38;
    const cg = ctx.createRadialGradient(cx, 0, 1, cx, 0, drawSize * 0.22);
    cg.addColorStop(0, `rgba(255, 255, 220, ${opts.chompPulse * 0.65})`);
    cg.addColorStop(1, 'rgba(255, 255, 220, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, 0, drawSize * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  return true;
}
