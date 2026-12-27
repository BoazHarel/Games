/**
 * Chomp Cosmos v3 — Illustrated Pixar/Storybook RGBA WebP Sprite Registry
 *
 * Preloads all 42 crisp 256x256 RGBA WebP foreground sprites (zero external CDNs)
 * with clean fallback to the procedural renderer before decode completes.
 * Maps hero shapes, NPC species/shapes, treasure chests, pearl clams, and bosses
 * to their painted artwork, plus live animated overlays (sirens, brushes, shimmer).
 */

export const SPRITE_KEYS = [
  // Micro & Coral Reef (AI Pixar Sheet)
  'waterdrop',
  'water_bear',
  'reef_fish',
  'puffer_hero',
  'turtle_hero',
  'ocean_shark',
  'abyss_dragon',
  'jelly',
  'crab',

  // Wheels / Vehicles / City Top-Down (AI Pixar Sheet)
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

  // World Map Countries (Geographic Storybook Relief Art)
  'vatican_city',
  'italy_boot',
  'mega_island_continent',
  'giant_russia',

  // Specials & Bosses
  'treasure_chest',
  'treasure_clam',
  'boss_octopus',
  'boss_cosmic_kraken',
];

// Map heroShape -> { key, scale, radial?, flipOnLeft? }
export const HERO_SPRITE_MAP = {
  waterdrop: { key: 'waterdrop', scale: 2.35 },
  water_bear: { key: 'water_bear', scale: 2.45 },
  reef_fish: { key: 'reef_fish', scale: 2.5 },
  puffer_hero: { key: 'puffer_hero', scale: 2.4 },
  turtle_hero: { key: 'turtle_hero', scale: 2.65 },
  ocean_shark: { key: 'ocean_shark', scale: 2.8 },
  abyss_dragon: { key: 'abyss_dragon', scale: 2.85 },

  dust_bunny: { key: 'dust_bunny', scale: 2.4 },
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

  vatican_city: { key: 'vatican_city', scale: 2.5 },
  italy_boot: { key: 'italy_boot', scale: 2.55 },
  mega_island_continent: { key: 'mega_island_continent', scale: 2.6 },
  giant_russia: { key: 'giant_russia', scale: 2.75 },
};

// Map NPC speciesId (priority) or shape -> { key, scale, topDownRotate? }
export const NPC_SPECIES_SPRITE_MAP = {
  clownfish: { key: 'reef_fish', scale: 2.45 },
  pufferfish: { key: 'puffer_hero', scale: 2.35 },
  turtle: { key: 'turtle_hero', scale: 2.55 },
  hammerhead: { key: 'ocean_shark', scale: 2.75 },
  barracuda: { key: 'ocean_shark', scale: 2.65 },
  jellyfish: { key: 'jelly', scale: 2.55 },
  crab: { key: 'crab', scale: 2.4 },

  crumb: { key: 'cookie_crumb', scale: 2.2 },
  lego_brick: { key: 'lego_brick', scale: 2.25 },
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
  burger: { key: 'burger', scale: 2.35 },

  vatican_npc: { key: 'vatican_city', scale: 2.45 },
  italy_npc: { key: 'italy_boot', scale: 2.55 },
  russia_npc: { key: 'giant_russia', scale: 2.75 },
};

const spriteImages = new Map();
let preloaded = false;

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
  const img = getLoadedSprite(key);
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
    const col = blink ? 'rgba(56, 210, 255, 0.85)' : 'rgba(255, 65, 85, 0.88)';
    const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, drawSize * 0.17);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, col);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, drawSize * 0.17, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === 'zamboni') {
    // Rotating amber warning beacon on top of Zamboni!
    const pulse = 0.55 + Math.sin(t * 12) * 0.35;
    const bx = -drawSize * 0.09;
    const g = ctx.createRadialGradient(bx, 0, 1, bx, 0, drawSize * 0.14);
    g.addColorStop(0, `rgba(255, 251, 210, ${pulse})`);
    g.addColorStop(0.5, `rgba(251, 191, 36, ${pulse * 0.7})`);
    g.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, 0, drawSize * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === 'treasure_chest' || key === 'vatican_city') {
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
