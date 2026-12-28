/**
 * Chomp Cosmos v2 — Storybook / Aquarium / Cosmic Procedural Creature Artistry
 *
 * Articulated multi-segment curving swim motion, translucent layered fins with
 * delicate fin rays, expressive tracking eyes that look at snacks or widen at
 * predators, chomping jaw animations, wearable hats/crowns across all 7 stages,
 * painterly banded planets, multi-arm spiral galaxies, Gargantua-style
 * relativistic Black Hole, Helper Buddy, Treasure Chests, and Giant Boss.
 */

import { STAGES } from './stages.js';
import { drawExtendedHero, drawExtendedNpc } from './sprites-funny.js';
import {
  HERO_SPRITE_MAP,
  NPC_SPECIES_SPRITE_MAP,
  preloadSpriteArt,
  getLoadedSprite,
  drawIllustratedSprite,
  drawCachedGlow,
  drawCachedStar,
  drawPaintAura,
  drawPaintedProcedural,
} from './sprite-art.js';
import { drawHeroEmoteBubble } from './critters-render.js';

preloadSpriteArt();

// Module-level O(1) lookup Sets (eliminates thousands of per-frame array allocations!)
const RADIAL_HERO_SHAPES = new Set([
  'spark_crumb', 'snowflake', 'hockey_arena', 'glacier_mountain', 'pizza_wheel',
  'birthday_cake', 'vatican_city', 'italy_boot', 'france_hex', 'brazil_map',
  'mega_island_continent', 'giant_russia', 'orbital_ring', 'cheese_moon',
  'ringed_giant', 'golden_sun', 'quasar_pulsar', 'spiral_galaxy', 'galaxy_cluster',
  'universe_bubble', 'multiverse_chomp',
  'couch_monster', 'dust_bunny', 'sushi_roll', 'giant_snowball', 'black_hole',
]);

const RADIAL_NPC_KEYS = new Set([
  'jelly', 'crab', 'cookie_crumb', 'lego_brick', 'couch_monster', 'plush_pillow',
  'goalie_net', 'skyscraper', 'donut', 'burger', 'cupcake', 'taco',
  'vatican_city', 'italy_boot', 'france_hex', 'brazil_map', 'japan_map',
  'uk_map', 'canada_map', 'mega_island_continent', 'giant_russia',
]);

const RADIAL_NPC_SHAPES = new Set([
  'diatom', 'planet', 'sun', 'moon', 'asteroid', 'galaxy', 'ufo', 'island', 'balloon', 'jelly', 'octopus',
  'dew_drop', 'cookie_crumb', 'lego_brick', 'cat_bowl', 'pillow', 'lamp', 'bookshelf', 'piano',
  'snowflake_obj', 'icicle', 'puck_obj', 'goalie_net', 'pine_tree', 'chalet', 'yeti', 'mountain_obj',
  'cone', 'mailbox', 'hydrant', 'skyscraper', 'berry', 'dumpling', 'donut', 'cupcake', 'taco', 'burger',
  'ferris_wheel', 'rollercoaster', 'lighthouse', 'country_blob', 'vatican_obj', 'russia_obj',
  'kite_obj', 'cloud_obj', 'castle_obj', 'nebula_obj', 'pulsar_obj', 'mini_bh_obj', 'filament_obj', 'universe_obj',
]);

const GLOW_P1_HALO = [[0, 'rgba(56, 248, 255, 0.30)'], [0.65, 'rgba(253, 224, 71, 0.16)'], [1, 'rgba(255, 255, 255, 0)']];
const GLOW_P2_HALO = [[0, 'rgba(255, 82, 217, 0.30)'], [0.65, 'rgba(255, 123, 84, 0.16)'], [1, 'rgba(255, 255, 255, 0)']];
const GLOW_HERO_RIM = [[0, 'rgba(255, 255, 255, 0.22)'], [0.55, 'rgba(255, 255, 255, 0.08)'], [1, 'rgba(255, 255, 255, 0)']];
const GLOW_INVULN_BUBBLE = [[0, 'rgba(255, 255, 255, 0.06)'], [0.75, 'rgba(120, 245, 255, 0.18)'], [1, 'rgba(210, 252, 255, 0.55)']];
const GLOW_MEGA_RAINBOW = [[0, 'rgba(255, 236, 130, 0.72)'], [0.42, 'rgba(255, 82, 217, 0.42)'], [0.74, 'rgba(56, 248, 255, 0.24)'], [1, 'rgba(255, 255, 255, 0)']];
const GLOW_FEVER_AURA = [[0, 'rgba(255, 230, 109, 0.62)'], [0.5, 'rgba(56, 248, 255, 0.30)'], [1, 'rgba(255, 255, 255, 0)']];
const GLOW_BOSS_ORB = [[0, '#ffffff'], [0.45, '#ffe66d'], [1, 'rgba(255, 130, 0, 0.0)']];

export function drawPlayerCreature(ctx, state, screenX, screenY, visR, playerOverride = null) {
  const player = playerOverride || state.player;
  const stage = STAGES[state.stageIndex] || STAGES[0];
  const heroShape = stage.heroShape || 'reef_fish';
  const t = state.time;
  const isMegaChomp = (state.megaChompTimer || 0) > 0;
  const isFever = (state.feverTimer || 0) > 0 || isMegaChomp;
  const isRainbow = state.activeEvent?.type === 'rainbow_rush' || isFever;
  const isCoop = Boolean(state.isCoop && state.player2);
  const isP2 = player.playerNum === 2;
  const isHighFive = (player.highFiveTimer || 0) > 0;
  const hatId = isP2 ? (state.selectedHat2 ?? state.selectedHat ?? 'none') : (state.selectedHat || 'none');
  const accId = isP2 ? (state.selectedAccessory2 ?? state.selectedAccessory ?? 'none') : (state.selectedAccessory || 'none');
  const paintId = isP2 ? (state.selectedPaint2 ?? state.selectedPaint ?? 'original') : (state.selectedPaint || 'original');

  // Silly Honk / Dance Emote: snappy 360° celebratory twirl (0..0.34) then joyful upright boogie-wiggle!
  const emoteFrac = (player.emoteTimer || 0) > 0
    ? Math.max(0, Math.min(1, player.emoteTimer / Math.max(0.2, player.emoteDuration || 1.25)))
    : 0;
  const emoteProgress = 1 - emoteFrac;
  let emoteSpin = 0;
  if (emoteFrac > 0) {
    if (emoteProgress < 0.34) {
      // Smooth ease-in-out full 360° twirl that lands cleanly upright!
      const u = emoteProgress / 0.34;
      const eased = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) * 0.5;
      emoteSpin = eased * Math.PI * 2 * (player.emoteDir || 1);
    } else {
      // Upright cheerful boogie-rock wiggle so hero stays crisp and 100% recognizable!
      const w = (emoteProgress - 0.34) / 0.66;
      emoteSpin = Math.sin(w * Math.PI * 4) * 0.24 * (1 - w * 0.45) * (player.emoteDir || 1);
    }
  }
  const emoteHop = emoteFrac > 0 ? Math.abs(Math.sin(emoteProgress * Math.PI * 4)) * visR * 0.34 : 0;
  const emoteSquash = emoteFrac > 0 ? Math.sin(emoteProgress * Math.PI * 6) * 0.11 : 0;

  // Wheels Mega-Jump Ramp cartoon wheelie-jump: grows slightly + lifts off the road while
  // leaving a crisp grounded drop-shadow below + spraying rainbow wheelie arcs!
  const jumpH = (player.jumpTimer || 0) > 0 ? Math.max(0, Math.min(1, player.jumpHeight || 0)) : 0;
  const isJumping = jumpH > 0.01;
  const jumpLift = isJumping ? jumpH * visR * 1.12 : 0;
  const jumpScale = isJumping ? 1 + jumpH * 0.28 : 1;
  const wheelieTilt = isJumping ? -jumpH * 0.34 * (player.facing >= 0 ? 1 : -1) : 0;

  ctx.save();
  // Grounded drop-shadow stays anchored on the road below when jumping!
  if (isJumping) {
    const shScale = Math.max(0.62, 1 - jumpH * 0.28);
    ctx.fillStyle = `rgba(6, 12, 28, ${0.52 - jumpH * 0.14})`;
    ctx.beginPath();
    ctx.ellipse(screenX + visR * 0.14, screenY + visR * 0.52 + jumpLift * 0.22, visR * 1.18 * shScale, visR * 0.68 * shScale, 0.08, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(screenX, screenY - emoteHop - jumpLift);
  if (isJumping) {
    // Festive rainbow wheelie-jump wind ribbons curving under the soaring tires!
    const rbCols = ['#ff595e', '#fde047', '#4ade80', '#38f8ff', '#ff52d9'];
    ctx.lineCap = 'round';
    for (let b = 0; b < rbCols.length; b++) {
      ctx.strokeStyle = rbCols[b];
      ctx.globalAlpha = 0.72 * jumpH;
      ctx.lineWidth = 4.2;
      const oy = visR * 0.56 + b * 4.5;
      ctx.beginPath();
      ctx.moveTo(-visR * 0.85, oy + 6);
      ctx.quadraticCurveTo(0, oy - 8 * jumpH, visR * 0.85, oy + 6);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.scale(jumpScale, jumpScale);
  }

  // Soft 3D depth drop shadow + subtle hero spotlight rim so hero pops vividly over painted worlds!
  if (!isJumping) {
    if (stage.isTopDown) {
      // Crisp grounded directional cast shadow for bird's-eye top-down realms!
      ctx.fillStyle = 'rgba(10, 18, 36, 0.34)';
      ctx.beginPath();
      ctx.ellipse(visR * 0.16, visR * 0.24, visR * 1.02, visR * 0.86, 0.15, 0, Math.PI * 2);
      ctx.fill();
    } else if (!stage.isSpace) {
      ctx.fillStyle = 'rgba(4, 16, 36, 0.24)';
      ctx.beginPath();
      ctx.ellipse(0, visR * 0.88, visR * 0.92, visR * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2-Player Co-op Unmistakable Glowing Halo Ring (Gold/Cyan for P1, Coral/Magenta for P2!)
  if (isCoop) {
    const pulse = 1 + Math.sin(t * 5.2 + (isP2 ? Math.PI : 0)) * 0.05;
    const haloR = visR * 1.48 * pulse;
    const primary = isP2 ? '#ff52d9' : '#38f8ff';
    const secondary = isP2 ? '#ff7b54' : '#fde047';
    if (!isMegaChomp) {
      drawCachedGlow(ctx, isP2 ? 'coop_p2_halo' : 'coop_p1_halo', 0, 0, haloR * 1.25, isP2 ? GLOW_P2_HALO : GLOW_P1_HALO);
    }

    // Crisp dual-tone outer halo ring
    ctx.strokeStyle = primary;
    ctx.lineWidth = isHighFive ? 5.2 : 4.2;
    ctx.beginPath();
    ctx.arc(0, 0, haloR, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating accent segmented ring (6 crisp arcs instead of expensive CPU setLineDash tessellation!)
    const rot = t * (isP2 ? -1.4 : 1.4);
    const outerR = haloR + 5.5;
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let seg = 0; seg < 6; seg++) {
      const a0 = rot + seg * (Math.PI / 3);
      ctx.moveTo(Math.cos(a0) * outerR, Math.sin(a0) * outerR);
      ctx.arc(0, 0, outerR, a0, a0 + 0.65);
    }
    ctx.stroke();

    // High-Five Sparkle Boost orbiting hearts/stars!
    if (isHighFive) {
      for (let k = 0; k < 4; k++) {
        const a = t * 5.8 + (k * Math.PI) / 2;
        drawStarShape(ctx, Math.cos(a) * (haloR + 9), Math.sin(a) * (haloR + 9), 7.5, k % 2 === 0 ? '#fde047' : '#ff52d9');
      }
    }
  } else if (!paintId || paintId === 'original') {
    drawCachedGlow(ctx, 'hero_rim_glow', 0, 0, visR * 1.55, GLOW_HERO_RIM);
  }

  // Hero Paint Shop vivid glowing aura & paint sparkles!
  // (During Giant Mega-Chomp, skip the redundant second huge radial glow blit since mega_rainbow_aura already wraps the hero!)
  if (paintId && paintId !== 'original' && !isMegaChomp) {
    drawPaintAura(ctx, paintId, visR, t + (isP2 ? 1.2 : 0));
  }

  // Tactile multi-phase squash-and-stretch gulp + gentle swim breath + Silly Honk dance bounce!
  const chompPulse = player.chompTimer > 0 ? Math.sin((player.chompTimer / 0.26) * Math.PI) : 0;
  const gulpPhase = player.gulpTimer > 0 ? (1 - player.gulpTimer / 0.34) : 0;
  const gulpBulge = player.gulpTimer > 0 ? Math.sin(gulpPhase * Math.PI * 2) * (1 - gulpPhase) * 0.16 : 0;
  const dashStretch = player.dashTimer > 0 ? 0.1 : 0;
  const sx = 1 + chompPulse * 0.22 - gulpBulge * 0.7 + dashStretch + emoteSquash;
  const sy = 1 - chompPulse * 0.12 + gulpBulge * 1.15 - dashStretch * 0.5 - emoteSquash * 0.75;

  // Chill Mode gentle protective sparkle ring & cartoon BOING spring ripple!
  if (state.chillMode) {
    const chillPulse = 0.32 + Math.sin(t * 4.2 + (isP2 ? 2 : 0)) * 0.14;
    ctx.strokeStyle = `rgba(126, 249, 255, ${chillPulse})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, visR * (isCoop ? 1.62 : 1.34), 0, Math.PI * 2);
    ctx.stroke();
  }
  if (player.boingTimer > 0) {
    const bf = player.boingTimer / 0.72;
    const br = visR * (1.28 + (1 - bf) * 0.9);
    ctx.strokeStyle = `hsla(${(t * 420) % 360}, 100%, 70%, ${bf * 0.9})`;
    ctx.lineWidth = 4.2 * bf + 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, br, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 4; k++) {
      const a = t * 9 + (k * Math.PI) / 2;
      drawStarShape(ctx, Math.cos(a) * br, Math.sin(a) * br, 7.5 * bf + 2.5, k % 2 === 0 ? '#fde047' : '#ff52d9');
    }
  }

  // Invulnerability shimmering protective soap-bubble halo (offscreen cached glow!)
  if (player.invulnTimer > 0) {
    const shAlpha = 0.62 + Math.sin(t * 13) * 0.22;
    drawCachedGlow(ctx, 'invuln_bubble', 0, 0, visR * 1.44, GLOW_INVULN_BUBBLE, shAlpha);
    ctx.strokeStyle = `rgba(180, 252, 255, ${shAlpha * 0.85})`;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, visR * 1.44, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Rainbow Rush / Super Chomp Fever / Giant Mega-Chomp prismatic radiant aura & orbiting stars!
  if (isRainbow) {
    const hue = (t * 260) % 360;
    const auraMult = isMegaChomp ? 1.92 : isFever ? 1.85 : 1.72;
    drawCachedGlow(
      ctx,
      isMegaChomp ? 'mega_rainbow_aura' : 'fever_rainbow_aura',
      0,
      0,
      visR * auraMult,
      isMegaChomp ? GLOW_MEGA_RAINBOW : GLOW_FEVER_AURA,
      0.92 + Math.sin(t * 12) * 0.08
    );
    if (isMegaChomp) {
      // Crisp glowing rainbow power ring (no expensive dashed-arc tessellation!)
      ctx.strokeStyle = `hsla(${Math.round(hue / 15) * 15}, 100%, 70%, 0.85)`;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(0, 0, visR * 1.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (isFever) {
      const starPalette = ['#ff595e', '#ffca3a', '#8ac926', '#38f8ff', '#ff52d9'];
      const starCount = 5;
      const orbitR = visR * (isMegaChomp ? 1.48 : 1.35);
      for (let k = 0; k < starCount; k++) {
        const a = t * 5.2 + (k * Math.PI * 2) / starCount;
        drawStarShape(ctx, Math.cos(a) * orbitR, Math.sin(a) * orbitR, isMegaChomp ? 9 : 7.5, starPalette[k]);
      }
    }
  }

  // Fluttering Superhero Cape or Sparkly Rainbow Wings behind the hero(es) — works on BOTH P1 & P2!
  if (accId === 'cape') {
    drawPlayerCapeBehind(ctx, visR, t, player, stage.isTopDown, isP2);
  } else if (accId === 'wings') {
    drawPlayerWingsBehind(ctx, visR, t, player, stage.isTopDown, isP2);
  }

  // Radial cosmic singularities (Black Hole)
  if (heroShape === 'black_hole') {
    ctx.save();
    ctx.rotate(emoteSpin);
    ctx.scale(sx, sy);
    drawPaintedProcedural(ctx, visR, paintId, t, (pctx) => {
      drawBlackHolePlayer(pctx, visR, t, player, chompPulse);
    }, `stage_${stage.index}_${heroShape}`);
    ctx.restore();
    if (accId === 'shades' || accId === 'bowtie') {
      drawPlayerAccessoryFront(ctx, accId, visR, t, 1, true);
    }
    if (isCoop) {
      drawCoopPlayerBadgeAndCrown(ctx, visR, isP2, t, hatId);
    } else if (hatId && hatId !== 'none') {
      ctx.save();
      ctx.translate(0, -visR * 0.92);
      ctx.rotate(Math.sin(t * 2.4) * 0.08);
      drawPlayerHat(ctx, hatId, visR * 0.72, t);
      ctx.restore();
    }
    drawHeroEmoteBubble(ctx, player, visR, t);
    ctx.restore();
    return;
  }

  const heroArt = HERO_SPRITE_MAP[heroShape];
  const hasIllustratedHero = heroArt && getLoadedSprite(heroArt.key);

  // Smooth orientation: 360° true top-down steering for top-down vehicles/vacuums/puck, clean left/right flip for swimmers!
  const isRadialHero = RADIAL_HERO_SHAPES.has(heroShape);

  const wag = Math.sin(player.swimPhase) * 0.28;
  const mouth = Math.max(player.mouthOpen * 0.78, chompPulse);

  if (hasIllustratedHero) {
    ctx.save();
    if (heroArt.topDownRotate) {
      ctx.rotate(player.angle + emoteSpin + wheelieTilt);
      ctx.scale(sx * (isJumping ? 1.06 : 1), sy * (isJumping ? 0.96 : 1));
    } else {
      const tilt = player.facing < 0
        ? Math.atan2(player.vy, -player.vx) * 0.34
        : Math.atan2(player.vy, player.vx) * 0.34;
      ctx.rotate((isRadialHero ? clampAngle(tilt * 0.28) : clampAngle(tilt)) + emoteSpin + wheelieTilt);
      ctx.scale((isRadialHero ? 1 : player.facing) * sx, sy);
    }
    drawIllustratedSprite(ctx, heroArt.key, visR * heroArt.scale, t, {
      wobble: heroArt.topDownRotate ? 0.025 : 0.045,
      phase: player.swimPhase * 0.4,
      chompPulse,
      isRadial: isRadialHero,
      paintId,
    });
    ctx.restore();

    // Front silly accessories (Cool Sunglasses / Rainbow Bowtie) on BOTH P1 & P2!
    if (accId === 'shades' || accId === 'bowtie') {
      drawPlayerAccessoryFront(ctx, accId, visR, t, isRadialHero ? 1 : player.facing, isRadialHero || heroArt.topDownRotate);
    }

    // Wearable hat positioned neatly above illustrated hero! (Renders each brother's own hat in Co-op!)
    if (isCoop) {
      drawCoopPlayerBadgeAndCrown(ctx, visR, isP2, t, hatId);
    } else if (hatId && hatId !== 'none') {
      const hatY = -visR * 0.88;
      ctx.save();
      ctx.translate(0, hatY);
      ctx.rotate(Math.sin(t * 2.8) * 0.07);
      drawPlayerHat(ctx, hatId, visR * 0.56, t);
      ctx.restore();
    }

    if (player.dizzyTimer > 0) {
      for (let k = 0; k < 3; k++) {
        const a = t * 7 + (k * Math.PI * 2) / 3;
        drawStarShape(ctx, Math.cos(a) * visR * 0.85, -visR * 0.95 + Math.sin(a) * 9, 7, '#ffe66d');
      }
    }
    if ((player.carWashShineTimer || 0) > 0) {
      drawCarWashRainbowShine(ctx, player, visR, t);
    }
    drawHeroChompReactions(ctx, player, visR, t, isFever);
    drawHeroEmoteBubble(ctx, player, visR, t);
    ctx.restore();
    return;
  }

  const tilt = player.facing < 0
    ? Math.atan2(player.vy, -player.vx) * 0.36
    : Math.atan2(player.vy, player.vx) * 0.36;
  ctx.save();
  ctx.rotate((isRadialHero ? clampAngle(tilt * 0.35) : clampAngle(tilt)) + emoteSpin);
  ctx.scale((isRadialHero ? 1 : player.facing) * sx, sy);

  const localLookX = clamp(player.eyeLookX * (isRadialHero ? 1 : player.facing), -1, 1);
  const localLookY = clamp(player.eyeLookY, -1, 1);
  const eyeInfo = {
    lx: localLookX,
    ly: localLookY,
    widen: player.eyeWiden || 0,
    happy: chompPulse > 0.45 || emoteFrac > 0,
    blink: Math.sin(t * 0.9) > 0.97 && chompPulse < 0.1,
  };

  drawPaintedProcedural(ctx, visR, paintId, t, (pctx) => {
    drawHeroByShape(pctx, heroShape, visR, t, wag, mouth, isRainbow, eyeInfo);
  }, `stage_${stage.index}_${heroShape}`);
  ctx.restore();

  // Front silly accessories (Cool Sunglasses / Rainbow Bowtie) on BOTH P1 & P2!
  if (accId === 'shades' || accId === 'bowtie') {
    drawPlayerAccessoryFront(ctx, accId, visR, t, isRadialHero ? 1 : player.facing, isRadialHero);
  }

  // Draw chosen unlockable hat/accessory on BOTH P1 & P2 (each brother wears their OWN hat!)
  if (isCoop) {
    drawCoopPlayerBadgeAndCrown(ctx, visR, isP2, t, hatId);
  } else if (hatId && hatId !== 'none') {
    const hatX = isRadialHero ? 0 : (player.facing * visR * 0.26);
    const hatY = heroShape === 'glacier_mountain' || heroShape === 'birthday_cake' ? -visR * 1.18 : -visR * 0.84;
    ctx.save();
    ctx.translate(hatX, hatY);
    ctx.rotate(-0.06 + wag * 0.12);
    drawPlayerHat(ctx, hatId, visR * 0.56, t);
    ctx.restore();
  }

  // Cute spinning dizzy stars if bumped
  if (player.dizzyTimer > 0) {
    for (let k = 0; k < 3; k++) {
      const a = t * 7 + (k * Math.PI * 2) / 3;
      drawStarShape(ctx, Math.cos(a) * visR * 0.85, -visR * 0.95 + Math.sin(a) * 9, 7, '#ffe66d');
    }
  }
  if ((player.carWashShineTimer || 0) > 0) {
    drawCarWashRainbowShine(ctx, player, visR, t);
  }
  drawHeroChompReactions(ctx, player, visR, t, isFever);
  drawHeroEmoteBubble(ctx, player, visR, t);

  ctx.restore();
}

function drawCarWashRainbowShine(ctx, player, visR, t) {
  const fade = Math.min(1, (player.carWashShineTimer || 0) / 0.9);
  const hue = (t * 210 + (player.playerNum === 2 ? 120 : 0)) % 360;
  const r = visR * 1.18;

  ctx.save();
  ctx.globalAlpha = fade;

  // Lightweight shimmering iridescent rainbow soap-sheen ring around the squeaky-clean vehicle!
  ctx.strokeStyle = `hsla(${hue}, 100%, 72%, 0.78)`;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = `hsla(${(hue + 140) % 360}, 100%, 78%, 0.56)`;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, r + 5.5, t * 2.4, t * 2.4 + Math.PI * 1.45);
  ctx.stroke();

  // Diagonal glossy wet-wax sheen glint sweeping across the body!
  const glintShift = Math.sin(t * 4.2) * visR * 0.45;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-visR * 0.55 + glintShift * 0.5, -visR * 0.42);
  ctx.lineTo(visR * 0.12 + glintShift * 0.5, visR * 0.25);
  ctx.stroke();

  // 4 orbiting iridescent soap bubbles + crisp 4-point squeaky-clean sparkle glints!
  for (let k = 0; k < 4; k++) {
    const a = t * 3.1 + (k * Math.PI) / 2;
    const bx = Math.cos(a) * (r + 8);
    const by = Math.sin(a) * (r + 8);
    if (k % 2 === 0) {
      const br = 5.2 + Math.sin(t * 8 + k) * 1.2;
      ctx.fillStyle = `hsla(${(hue + k * 75) % 360}, 100%, 84%, 0.65)`;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      const spR = 7.5 + Math.sin(t * 9 + k) * 2.2;
      drawStarShape(ctx, bx, by, spR, k === 1 ? '#ffffff' : '#fde047');
    }
  }
  ctx.restore();
}

function drawCoopPlayerBadgeAndCrown(ctx, visR, isP2, t, selectedHat) {
  const bob = Math.sin(t * 4.5 + (isP2 ? 2.0 : 0)) * 2.5;
  const hatY = -visR * 0.96 + bob;

  // BOTH Player 1 AND Player 2 cleanly wear the equipped Silly Dress-Up hat!
  if (selectedHat && selectedHat !== 'none') {
    ctx.save();
    ctx.translate(0, hatY);
    ctx.rotate(Math.sin(t * 2.8 + (isP2 ? 1.5 : 0)) * 0.06);
    drawPlayerHat(ctx, selectedHat, visR * 0.56, t + (isP2 ? 0.8 : 0));
    if (isP2) {
      // Cute floating pink star-sparkle beside P2's hat so brothers remain unmistakable!
      drawStarShape(ctx, visR * 0.44, -visR * 0.36, Math.max(5.5, visR * 0.14), '#ff52d9');
    }
    ctx.restore();
  } else if (isP2) {
    // When hat is 'none', give P2 a subtle tiny coral heart-sparkle above head
    ctx.save();
    ctx.translate(0, hatY + visR * 0.12);
    drawStarShape(ctx, 0, 0, Math.max(6, visR * 0.16), '#ff52d9');
    ctx.restore();
  }

  // Crisp glowing color-coded floating badge pill underneath the halo (pre-cached offscreen bitmap!)
  const by = visR * 1.46;
  const badge = getCoopBadgeSprite(isP2);
  if (badge) {
    ctx.drawImage(badge, -badge.width * 0.25, by - badge.height * 0.25, badge.width * 0.5, badge.height * 0.5);
  }
}

const coopBadgeCache = new Map();
function getCoopBadgeSprite(isP2) {
  if (typeof document === 'undefined') return null;
  const key = isP2 ? 'p2' : 'p1';
  let off = coopBadgeCache.get(key);
  if (off) return off;
  off = document.createElement('canvas');
  off.width = 112;
  off.height = 56;
  const bctx = off.getContext('2d');
  if (!bctx) return null;
  bctx.scale(2, 2);
  bctx.translate(28, 14);
  const pillW = 24;
  const pillH = 22;
  const bg = bctx.createLinearGradient(-pillW, -pillH * 0.5, pillW, pillH * 0.5);
  if (isP2) {
    bg.addColorStop(0, '#ff52d9');
    bg.addColorStop(1, '#ff7b54');
  } else {
    bg.addColorStop(0, '#0ea5e9');
    bg.addColorStop(1, '#f59e0b');
  }
  bctx.fillStyle = bg;
  bctx.strokeStyle = '#ffffff';
  bctx.lineWidth = 2.4;
  bctx.beginPath();
  bctx.roundRect(-pillW, -pillH * 0.5, pillW * 2, pillH, 11);
  bctx.fill();
  bctx.stroke();
  bctx.fillStyle = '#ffffff';
  bctx.font = '900 13px "Trebuchet MS", system-ui, sans-serif';
  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.fillText(isP2 ? '♥2' : '★1', 0, 1);
  coopBadgeCache.set(key, off);
  return off;
}

function drawHeroChompReactions(ctx, player, visR, t, isFever) {
  // 1. Hilarious wobbling Burp Bubbles popping out near the hero!
  if (player.burpTimer > 0) {
    const p = Math.max(0, Math.min(1, 1 - player.burpTimer / 0.72));
    const bx = player.facing * visR * (0.85 + p * 0.65);
    const by = -visR * (0.25 + p * 0.85);
    const br = Math.max(3, (7 + Math.sin(p * Math.PI) * 9) * (1 - p * 0.25));
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p * 0.85);
    const bg = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.3, 1, bx, by, br);
    bg.addColorStop(0, 'rgba(255,255,255,0.95)');
    bg.addColorStop(0.55, 'rgba(103, 232, 249, 0.45)');
    bg.addColorStop(1, 'rgba(244, 114, 182, 0.72)');
    ctx.fillStyle = bg;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bx, by, Math.max(3, br), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 2. Joyful chomp sparkle pop!
  if (player.joyTimer > 0.08) {
    const alpha = Math.min(1, player.joyTimer / 0.35);
    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    drawStarShape(ctx, player.facing * visR * 0.92, -visR * 0.78, 8.5, isFever ? '#ff52d9' : '#ffe66d');
    drawStarShape(ctx, -player.facing * visR * 0.75, -visR * 0.64, 6, '#38f8ff');
    ctx.restore();
  }

  // 3. Goofy cartoon startled sweat-drop when a huge predator looms close!
  if ((player.eyeWiden || 0) > 0.55 && !isFever) {
    const sx = -player.facing * visR * 0.82;
    const sy = -visR * 0.72 + Math.sin(t * 14) * 3;
    ctx.save();
    ctx.fillStyle = '#7dd3fc';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 9);
    ctx.quadraticCurveTo(sx + 7, sy + 2, sx, sy + 8);
    ctx.quadraticCurveTo(sx - 7, sy + 2, sx, sy - 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export function drawHeroByShape(ctx, heroShape, visR, t, wag, mouth, isRainbow, eyeInfo) {
  switch (heroShape) {
    case 'microbe':
      drawHeroMicrobe(ctx, visR, t, wag, mouth, isRainbow, eyeInfo);
      return;
    case 'reef_fish':
      drawHeroReefFish(ctx, visR, t, wag, mouth, isRainbow, eyeInfo);
      return;
    case 'ocean_shark':
      drawHeroOceanShark(ctx, visR, t, wag, mouth, isRainbow, eyeInfo);
      return;
    case 'abyss_dragon':
      drawHeroAbyssDragon(ctx, visR, t, wag, mouth, isRainbow, eyeInfo);
      return;
    case 'mega_whale':
      drawHeroMegaWhale(ctx, visR, t, wag, mouth, isRainbow, eyeInfo);
      return;
    case 'space_whale':
      drawHeroSpaceWhale(ctx, visR, t, wag, mouth, isRainbow, eyeInfo);
      return;
    case 'black_hole':
      drawBlackHolePlayer(ctx, visR, t, { angle: 0, eyeLookX: 0.2, eyeLookY: 0 }, mouth);
      return;
    default: {
      const handled = drawExtendedHero(ctx, heroShape, visR, t, wag, mouth, isRainbow, eyeInfo, {
        drawExpressiveEye,
        drawCuteMouth,
        drawStarShape,
      });
      if (!handled) {
        drawHeroReefFish(ctx, visR, t, wag, mouth, isRainbow, eyeInfo);
      }
    }
  }
}

const stickerCache = new Map();
export function clearStickerCache() {
  stickerCache.clear();
}
/**
 * Renders a crisp, high-DPI 160x160 transparent PNG sticker of ANY of the 56 stages.
 * Prefers the Pixar illustrated RGBA WebP sprite when decoded, falls back cleanly to
 * the procedural renderer, and auto-trims + centers the tight opaque bounding box so
 * every single one of the 56 stages fills its Atlas museum pedestal uniformly with
 * zero clipping and zero tiny icons!
 */
export function getStageStickerDataUrl(stageIndex) {
  if (stickerCache.has(stageIndex)) return stickerCache.get(stageIndex);
  if (typeof document === 'undefined') return '';
  const stage = STAGES[stageIndex] || STAGES[0];

  const scratchSize = 240;
  const scratch = document.createElement('canvas');
  scratch.width = scratchSize;
  scratch.height = scratchSize;
  const sg = scratch.getContext('2d');
  if (!sg) return '';

  const heroArt = HERO_SPRITE_MAP[stage.heroShape];
  const sprImg = heroArt ? getLoadedSprite(heroArt.key) : null;

  sg.save();
  sg.translate(scratchSize / 2, scratchSize / 2);
  if (sprImg) {
    sg.drawImage(sprImg, -104, -104, 208, 208);
  } else {
    const isWideCosmic = [
      'black_hole', 'galaxy_cluster', 'universe_bubble', 'multiverse_chomp',
      'quasar_pulsar', 'spiral_galaxy', 'ringed_giant', 'space_whale', 'sky_dragon',
      'rocket_megaship', 'golden_sun',
    ].includes(stage.heroShape);
    const rad = isWideCosmic ? 40 : 54;
    drawHeroByShape(sg, stage.heroShape, rad, 0.8, 0.12, 0.15, false, { lx: 0.65, ly: -0.1, widen: 0, happy: false, blink: false });
  }
  sg.restore();

  // Compute tight opaque bounding box (alpha > 18) for uniform crisp framing!
  const imgData = sg.getImageData(0, 0, scratchSize, scratchSize).data;
  let minX = scratchSize, minY = scratchSize, maxX = -1, maxY = -1;
  for (let y = 0; y < scratchSize; y++) {
    const rowOff = y * scratchSize * 4;
    for (let x = 0; x < scratchSize; x++) {
      if (imgData[rowOff + x * 4 + 3] > 18) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const outSize = 160;
  const out = document.createElement('canvas');
  out.width = outSize;
  out.height = outSize;
  const og = out.getContext('2d');
  if (!og) return '';

  if (maxX >= minX && maxY >= minY) {
    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    const target = outSize - 16; // clean 8px margin on all sides
    const scale = Math.min(target / bw, target / bh);
    const dw = bw * scale;
    const dh = bh * scale;
    og.drawImage(scratch, minX, minY, bw, bh, (outSize - dw) * 0.5, (outSize - dh) * 0.5, dw, dh);
  } else {
    og.drawImage(scratch, 0, 0, outSize, outSize);
  }

  const url = out.toDataURL('image/png');
  if (!heroArt || sprImg) {
    stickerCache.set(stageIndex, url);
  }
  return url;
}

function drawPlayerCapeBehind(ctx, visR, t, player, isTopDown, isP2 = false) {
  ctx.save();
  const speed = Math.hypot(player.vx || 0, player.vy || 0);
  const waveAmp = 0.18 + Math.min(0.28, speed / 420);
  const w1 = Math.sin(t * 14 + (isP2 ? 1.8 : 0)) * visR * waveAmp;
  const w2 = Math.cos(t * 11 + (isP2 ? 1.8 : 0)) * visR * waveAmp * 0.85;
  if (isTopDown) {
    ctx.rotate(player.angle || 0);
  } else {
    ctx.scale(player.facing < 0 ? -1 : 1, 1);
  }
  ctx.fillStyle = isP2 ? '#db2777' : '#dc2626';
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = Math.max(2.2, visR * 0.075);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-visR * 0.18, -visR * 0.54);
  ctx.quadraticCurveTo(-visR * 1.12, -visR * 0.78 + w1, -visR * 1.86, -visR * 0.34 + w2);
  ctx.quadraticCurveTo(-visR * 1.62, visR * 0.16 + w1 * 0.6, -visR * 1.82, visR * 0.68 - w2 * 0.7);
  ctx.quadraticCurveTo(-visR * 1.02, visR * 0.56 - w1 * 0.5, -visR * 0.18, visR * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden star emblem fluttering on the superhero cape!
  drawStarShape(ctx, -visR * 1.18, visR * 0.08 + w1 * 0.45, Math.max(6, visR * 0.24), '#fde047');
  ctx.restore();
}

function drawPlayerWingsBehind(ctx, visR, t, player, isTopDown, isP2 = false) {
  ctx.save();
  const flap = Math.sin(t * 13 + (isP2 ? 1.5 : 0)) * 0.26;
  if (isTopDown) {
    ctx.rotate(player.angle || 0);
  } else {
    ctx.scale(player.facing < 0 ? -1 : 1, 1);
  }
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(1, side);
    ctx.rotate(-0.35 + flap);
    const wg = ctx.createLinearGradient(0, -visR * 0.2, -visR * 1.5, -visR * 1.3);
    wg.addColorStop(0, isP2 ? 'rgba(255, 121, 198, 0.92)' : 'rgba(56, 248, 255, 0.92)');
    wg.addColorStop(0.55, 'rgba(192, 132, 252, 0.85)');
    wg.addColorStop(1, 'rgba(253, 224, 71, 0.88)');
    ctx.fillStyle = wg;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, visR * 0.065);
    ctx.beginPath();
    ctx.moveTo(-visR * 0.12, -visR * 0.25);
    ctx.bezierCurveTo(-visR * 0.65, -visR * 1.48, -visR * 1.65, -visR * 1.15, -visR * 1.42, -visR * 0.35);
    ctx.bezierCurveTo(-visR * 1.12, -visR * 0.08, -visR * 0.55, -visR * 0.1, -visR * 0.12, -visR * 0.25);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawStarShape(ctx, -visR * 0.86, -visR * 0.72, Math.max(5, visR * 0.18), '#fffbeb');
    ctx.restore();
  }
  ctx.restore();
}

function drawPlayerAccessoryFront(ctx, accId, visR, t, facing = 1, isRadial = false) {
  ctx.save();
  if (accId === 'shades') {
    const ox = isRadial ? 0 : facing * visR * 0.22;
    const oy = -visR * 0.14;
    const w = visR * 0.92;
    ctx.translate(ox, oy);
    const frameG = ctx.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
    frameG.addColorStop(0, '#38f8ff');
    frameG.addColorStop(0.5, '#fde047');
    frameG.addColorStop(1, '#ff52d9');
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = frameG;
    ctx.lineWidth = Math.max(2.6, visR * 0.08);
    ctx.beginPath();
    ctx.roundRect(-w * 0.56, -w * 0.2, w * 0.48, w * 0.36, Math.max(4, w * 0.12));
    ctx.roundRect(w * 0.08, -w * 0.2, w * 0.48, w * 0.36, Math.max(4, w * 0.12));
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-w * 0.08, -w * 0.05);
    ctx.lineTo(w * 0.08, -w * 0.05);
    ctx.stroke();
    // Sliding white specular shine across the cool shades!
    const glint = Math.sin(t * 3.5) * w * 0.06;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = Math.max(1.8, visR * 0.055);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-w * 0.44 + glint, -w * 0.12);
    ctx.lineTo(-w * 0.24 + glint, w * 0.08);
    ctx.moveTo(w * 0.2 + glint, -w * 0.12);
    ctx.lineTo(w * 0.4 + glint, w * 0.08);
    ctx.stroke();
  } else if (accId === 'bowtie') {
    const ox = isRadial ? 0 : facing * visR * 0.2;
    const oy = visR * 0.58 + Math.sin(t * 7) * 1.5;
    const s = visR * 0.52;
    ctx.translate(ox, oy);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, s * 0.12);
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#ff52d9';
    ctx.beginPath();
    ctx.moveTo(-s * 0.95, -s * 0.55);
    ctx.lineTo(0, 0);
    ctx.lineTo(-s * 0.95, s * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38f8ff';
    ctx.beginPath();
    ctx.moveTo(s * 0.95, -s * 0.55);
    ctx.lineTo(0, 0);
    ctx.lineTo(s * 0.95, s * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawVictorySnapshot(ctx, w, h, state, snapshotInfo = {}, t = 0) {
  if (!ctx || !state) return;
  ctx.clearRect(0, 0, w, h);

  // Supports both live game state AND saved Polaroid Photo Album entries!
  const albumEntry = snapshotInfo.albumEntry || (state.p1 ? state : null);
  const stageIdx = albumEntry ? (albumEntry.stageIndex ?? 0) : (state.stageIndex ?? 0);
  const stage = STAGES[stageIdx] || STAGES[0];
  const isCoop = albumEntry ? Boolean(albumEntry.isCoop) : Boolean(state.isCoop && state.player2);
  const p1Look = albumEntry
    ? {
      hat: albumEntry.p1?.hat || 'crown',
      accessory: albumEntry.p1?.accessory || 'none',
      paint: albumEntry.p1?.paint || 'original',
      pet: albumEntry.p1?.pet || 'none',
    }
    : {
      hat: state.selectedHat || 'crown',
      accessory: state.selectedAccessory || 'none',
      paint: state.selectedPaint || 'original',
      pet: state.selectedPet || 'none',
    };
  const p2Look = albumEntry
    ? {
      hat: albumEntry.p2?.hat || 'firefighter',
      accessory: albumEntry.p2?.accessory || 'cape',
      paint: albumEntry.p2?.paint || 'rainbow',
      pet: albumEntry.p2?.pet || 'baby_shark',
    }
    : {
      hat: state.selectedHat2 ?? p1Look.hat,
      accessory: state.selectedAccessory2 ?? p1Look.accessory,
      paint: state.selectedPaint2 ?? p1Look.paint,
      pet: state.selectedPet2 ?? p1Look.pet,
    };
  const snapKind = albumEntry ? albumEntry.kind : snapshotInfo.kind;
  const bossSpriteKey = albumEntry ? albumEntry.bossSpriteKey : snapshotInfo.bossSpriteKey;
  const snapScore = albumEntry ? (albumEntry.score ?? 0) : (state.score ?? 0);
  const isBoss = snapKind === 'boss';
  const isFinale = snapKind === 'finale';

  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);

  // Subtle playful Polaroid tilt
  const tilt = Math.sin(t * 1.4) * 0.012 - 0.028;
  ctx.rotate(tilt);

  const cardW = Math.min(w * 0.86, 410);
  const cardH = Math.min(h * 0.9, 315);
  const pad = Math.round(cardW * 0.048);
  const bottomMargin = Math.round(cardH * 0.21);
  const photoW = cardW - pad * 2;
  const photoH = cardH - pad - bottomMargin;
  const cardX = -cardW * 0.5;
  const cardY = -cardH * 0.5;
  const photoX = cardX + pad;
  const photoY = cardY + pad;

  // Soft realistic drop shadow under the Polaroid instant-photo card
  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 28, 0.48)';
  ctx.beginPath();
  ctx.roundRect(cardX + 7, cardY + 12, cardW, cardH, 16);
  ctx.fill();
  ctx.restore();

  // Glossy cream-white Polaroid instant-photo paper frame
  const paperG = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  paperG.addColorStop(0, '#ffffff');
  paperG.addColorStop(0.55, '#fffdf5');
  paperG.addColorStop(1, '#f8f1dc');
  ctx.fillStyle = paperG;
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 15);
  ctx.fill();
  ctx.stroke();

  // Inner photo window (clipped cleanly!)
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(photoX, photoY, photoW, photoH, 10);
  ctx.clip();

  // Festive celebratory background gradient themed to realm / finale
  const bgG = ctx.createLinearGradient(photoX, photoY, photoX, photoY + photoH);
  if (isFinale) {
    bgG.addColorStop(0, '#1e0b4b');
    bgG.addColorStop(0.5, '#6d28d9');
    bgG.addColorStop(1, '#0e7490');
  } else {
    bgG.addColorStop(0, stage.bgTop || '#0ea5e9');
    bgG.addColorStop(0.55, stage.bgMid || '#1d4ed8');
    bgG.addColorStop(1, stage.bgBot || '#1e1b4b');
  }
  ctx.fillStyle = bgG;
  ctx.fillRect(photoX, photoY, photoW, photoH);

  // Rotating celebratory radial starburst rays inside the photo!
  const pcx = photoX + photoW * 0.5;
  const pcy = photoY + photoH * 0.54;
  ctx.save();
  ctx.translate(pcx, pcy);
  ctx.rotate(t * 0.45);
  const rayR = Math.max(photoW, photoH) * 0.9;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(253, 224, 71, 0.16)' : 'rgba(56, 248, 255, 0.1)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a - 0.1) * rayR, Math.sin(a - 0.1) * rayR);
    ctx.lineTo(Math.cos(a + 0.1) * rayR, Math.sin(a + 0.1) * rayR);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Miniature sparkling fireworks inside the upper corners of the photo!
  const fwSpots = [
    { x: photoX + photoW * 0.16, y: photoY + photoH * 0.24, col: '#fde047', r: 34 },
    { x: photoX + photoW * 0.84, y: photoY + photoH * 0.22, col: '#ff52d9', r: 36 },
    { x: photoX + photoW * 0.5, y: photoY + photoH * 0.14, col: '#38f8ff', r: 28 },
  ];
  for (let f = 0; f < fwSpots.length; f++) {
    const fw = fwSpots[f];
    const pulse = 0.72 + Math.sin(t * 4.5 + f * 2.1) * 0.28;
    ctx.save();
    ctx.globalAlpha = 0.85;
    for (let s = 0; s < 10; s++) {
      const a = (s / 10) * Math.PI * 2 + t * 0.4 + f;
      const len = fw.r * pulse * (s % 2 === 0 ? 1 : 0.68);
      ctx.strokeStyle = s % 2 === 0 ? fw.col : '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fw.x + Math.cos(a) * 6, fw.y + Math.sin(a) * 6);
      ctx.lineTo(fw.x + Math.cos(a) * len, fw.y + Math.sin(a) * len);
      ctx.stroke();
    }
    drawStarShape(ctx, fw.x, fw.y, 7 * pulse, '#ffffff');
    ctx.restore();
  }

  // Animated celebratory confetti drifting inside the photo window!
  const confettiCols = ['#fde047', '#ff52d9', '#38f8ff', '#7bf1a8', '#ff9e3d', '#ffffff'];
  for (let i = 0; i < 24; i++) {
    const cx = photoX + ((i * 57.3 + Math.sin(t * 2 + i) * 14) % photoW + photoW) % photoW;
    const cy = photoY + (((t * (28 + (i % 4) * 9) + i * 31) % (photoH + 16)) - 8);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 3.4 + i * 0.8);
    ctx.fillStyle = confettiCols[i % confettiCols.length];
    ctx.fillRect(-4.5, -2.5, 9, 5);
    ctx.restore();
  }

  // Render Dressed-Up Hero(es) inside the Polaroid Snapshot!
  const heroShape = stage.heroShape || 'reef_fish';
  const heroArt = HERO_SPRITE_MAP[heroShape];
  const hasSprite = heroArt && getLoadedSprite(heroArt.key);
  const isRadialHero = RADIAL_HERO_SHAPES.has(heroShape);

  const heroR = isCoop
    ? Math.min(photoW * 0.134, photoH * 0.232)
    : Math.min(photoW * 0.178, photoH * 0.285);

  const poses = isCoop
    ? [
      { x: pcx - photoW * 0.20, y: pcy - photoH * 0.01 + Math.sin(t * 3.5) * 3.5, facing: 1, isP2: false, halo: '#38f8ff', haloAlt: '#fde047' },
      { x: pcx + photoW * 0.20, y: pcy - photoH * 0.01 + Math.cos(t * 3.5) * 3.5, facing: -1, isP2: true, halo: '#ff52d9', haloAlt: '#ff7b54' },
    ]
    : [
      { x: pcx, y: pcy + photoH * 0.02 + Math.sin(t * 3.2) * 3.5, facing: 1, isP2: false, halo: '#fde047', haloAlt: '#38f8ff' },
    ];

  for (const pose of poses) {
    const look = pose.isP2 ? p2Look : p1Look;
    const hatId = look.hat;
    const accId = look.accessory;
    const paintId = look.paint;
    ctx.save();
    ctx.translate(pose.x, pose.y);

    // Radiant golden/co-op spotlight glow behind hero
    const rim = ctx.createRadialGradient(0, 0, heroR * 0.25, 0, 0, heroR * 1.85);
    rim.addColorStop(0, 'rgba(255, 255, 255, 0.38)');
    rim.addColorStop(0.6, pose.isP2 ? 'rgba(255, 82, 217, 0.24)' : 'rgba(56, 248, 255, 0.24)');
    rim.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(0, 0, heroR * 1.85, 0, Math.PI * 2);
    ctx.fill();

    // Co-op sibling halo ring
    if (isCoop) {
      ctx.strokeStyle = pose.halo;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, heroR * 1.44, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Hero Paint Shop vivid aura & sparkles inside the Victory Polaroid!
    if (paintId && paintId !== 'original') {
      drawPaintAura(ctx, paintId, heroR, t + (pose.isP2 ? 1.1 : 0));
    }

    // Fluttering Superhero Cape or Sparkly Wings BEHIND hero!
    if (accId === 'cape') {
      drawPlayerCapeBehind(ctx, heroR, t, { facing: pose.facing, vx: pose.facing * 240, vy: 0, angle: pose.facing > 0 ? 0 : Math.PI }, false, pose.isP2);
    } else if (accId === 'wings') {
      drawPlayerWingsBehind(ctx, heroR, t, { facing: pose.facing, vx: pose.facing * 240, vy: 0, angle: pose.facing > 0 ? 0 : Math.PI }, false, pose.isP2);
    }

    // Hero body (illustrated Pixar WebP or procedural, vividly painted!)
    ctx.save();
    if (hasSprite) {
      ctx.scale(isRadialHero ? 1 : pose.facing, 1);
      drawIllustratedSprite(ctx, heroArt.key, heroR * Math.min(2.35, heroArt.scale || 2.1), t, {
        wobble: 0.04,
        phase: pose.isP2 ? 1.8 : 0.2,
        isRadial: isRadialHero,
        paintId,
      });
    } else {
      ctx.scale(isRadialHero ? 1 : pose.facing, 1);
      const wag = Math.sin(t * 7 + (pose.isP2 ? 2 : 0)) * 0.18;
      drawPaintedProcedural(ctx, heroR, paintId, t, (pctx) => {
        drawHeroByShape(pctx, heroShape, heroR, t, wag, 0.16, false, { lx: 0.4, ly: -0.1, widen: 0, happy: true, blink: false });
      });
    }
    ctx.restore();

    // Front silly accessories (Cool Shades / Rainbow Bowtie)!
    if (accId === 'shades' || accId === 'bowtie') {
      drawPlayerAccessoryFront(ctx, accId, heroR, t, isRadialHero ? 1 : pose.facing, isRadialHero);
    }

    // Equipped Silly Hat on TOP of hero!
    if (hatId && hatId !== 'none') {
      ctx.save();
      ctx.translate(0, -heroR * 0.94);
      ctx.rotate(Math.sin(t * 3 + (pose.isP2 ? 1.5 : 0)) * 0.07);
      drawPlayerHat(ctx, hatId, heroR * 0.64, t + (pose.isP2 ? 0.7 : 0));
      ctx.restore();
    }

    // Co-op P1/P2 pill badge underneath each brother!
    if (isCoop) {
      const by = heroR * 1.46;
      const bg = ctx.createLinearGradient(-22, by - 10, 22, by + 10);
      if (pose.isP2) { bg.addColorStop(0, '#ff52d9'); bg.addColorStop(1, '#ff7b54'); }
      else { bg.addColorStop(0, '#0ea5e9'); bg.addColorStop(1, '#f59e0b'); }
      ctx.fillStyle = bg;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-22, by - 10, 44, 20, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 12px "Trebuchet MS", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pose.isP2 ? '♥2' : '★1', 0, by + 0.5);
    }

    ctx.restore();
  }

  // Equipped Pet Sidekick(s) posing cheerfully inside the Victory Polaroid (each brother's OWN pet!)
  const petR = Math.max(13, heroR * 0.42);
  for (const pose of poses) {
    const petId = pose.isP2 ? p2Look.pet : p1Look.pet;
    if (!petId || petId === 'none') continue;
    const px = pose.x + (pose.isP2 ? heroR * 1.48 : -heroR * 1.48);
    const py = pose.y + heroR * 0.56 + Math.sin(t * 5.2 + (pose.isP2 ? 2.1 : 0)) * 4;
    drawPetArt(ctx, petId, px, py, petR, t, pose.facing, pose.isP2, 0.25);
  }

  // Sparkling pink high-five heart floating between both brothers in Co-op!
  if (isCoop) {
    const hx = pcx;
    const hy = pcy - heroR * 0.72 + Math.sin(t * 5) * 4;
    const hs = 13 + Math.sin(t * 6) * 2;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.fillStyle = '#ff4d79';
    ctx.strokeStyle = '#fff7c2';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, hs * 0.72);
    ctx.bezierCurveTo(-hs * 1.15, hs * 0.08, -hs * 1.1, -hs * 0.85, 0, -hs * 0.22);
    ctx.bezierCurveTo(hs * 1.1, -hs * 0.85, hs * 1.15, hs * 0.08, 0, hs * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Crisp photo border inner line
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(photoX, photoY, photoW, photoH);
  ctx.restore(); // end photo window clip

  // Cute decorative striped pastel washi-tape strips holding top corners of the Polaroid!
  const tapes = [
    { x: cardX + 22, y: cardY + 6, rot: -0.58, col: 'rgba(56, 248, 255, 0.76)' },
    { x: cardX + cardW - 22, y: cardY + 6, rot: 0.58, col: 'rgba(255, 82, 217, 0.76)' },
  ];
  for (const tp of tapes) {
    ctx.save();
    ctx.translate(tp.x, tp.y);
    ctx.rotate(tp.rot);
    ctx.fillStyle = tp.col;
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-26, -8, 52, 16);
    ctx.strokeRect(-26, -8, 52, 16);
    ctx.restore();
  }

  // Bottom Polaroid wide white margin: 100% ICON-ONLY celebratory stickers + score!
  const botCenterY = photoY + photoH + bottomMargin * 0.52;
  // Left shiny sticker cluster (3 golden stars)
  drawStarShape(ctx, photoX + 22, botCenterY, 13, '#f59e0b');
  drawStarShape(ctx, photoX + 22, botCenterY, 8.5, '#fde047');
  drawStarShape(ctx, photoX + 46, botCenterY - 4, 9.5, '#ff52d9');
  drawStarShape(ctx, photoX + 44, botCenterY + 11, 7.5, '#38bdf8');

  // Center numeric score pill (icon star + digits only — zero English words!)
  const scoreStr = String(Math.round(snapScore || 0));
  ctx.save();
  ctx.fillStyle = '#1e1b4b';
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.6;
  const pillW = Math.max(106, scoreStr.length * 14 + 46);
  ctx.beginPath();
  ctx.roundRect(-pillW * 0.5, botCenterY - 17, pillW, 34, 17);
  ctx.fill();
  ctx.stroke();
  drawStarShape(ctx, -pillW * 0.5 + 20, botCenterY, 10, '#fde047');
  ctx.fillStyle = '#fffbeb';
  ctx.font = '900 20px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(scoreStr, 10, botCenterY + 1);
  ctx.restore();

  // Bottom-Right Shiny Collector Foil Sticker Stamp (Boss Trophy Medallion OR 56 Crown!)
  const stampX = photoX + photoW - 30;
  const stampY = botCenterY - 6;
  const stampR = isBoss ? 29 : 25;
  ctx.save();
  ctx.translate(stampX, stampY);
  ctx.rotate(0.14);
  const stG = ctx.createRadialGradient(-6, -6, 3, 0, 0, stampR);
  stG.addColorStop(0, '#fffbeb');
  stG.addColorStop(0.55, '#fde047');
  stG.addColorStop(1, '#d97706');
  ctx.fillStyle = stG;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, stampR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (isBoss && bossSpriteKey) {
    const bImg = getLoadedSprite(bossSpriteKey);
    if (bImg) {
      ctx.drawImage(bImg, -stampR * 0.76, -stampR * 0.76, stampR * 1.52, stampR * 1.52);
    } else {
      drawStarShape(ctx, 0, 0, 15, '#ffffff');
    }
  } else {
    drawPlayerHat(ctx, 'crown', stampR * 0.78, t);
  }
  drawStarShape(ctx, stampR * 0.75, -stampR * 0.75, 9, '#ff52d9');
  ctx.restore();

  // Extra playful puffy sparkle stickers stuck on outer Polaroid edges!
  drawStarShape(ctx, cardX + 10, cardY + cardH * 0.55, 11, '#fde047');
  drawStarShape(ctx, cardX + cardW - 8, cardY + cardH * 0.42, 10, '#38f8ff');

  ctx.restore();
}

export function drawDressUpPreview(
  ctx,
  w,
  h,
  hatId = 'crown',
  accId = 'none',
  t = 0,
  petId = 'none',
  paintId = 'original',
  p2Loadout = null,
  activePlayerNum = 1
) {
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);

  const p1Look = (hatId && typeof hatId === 'object')
    ? {
      hat: hatId.hat || 'none',
      accessory: hatId.accessory || 'none',
      pet: hatId.pet || 'none',
      paint: hatId.paint || 'original',
    }
    : {
      hat: hatId || 'none',
      accessory: accId || 'none',
      pet: petId || 'none',
      paint: paintId || 'original',
    };
  const p2Look = p2Loadout && typeof p2Loadout === 'object'
    ? {
      hat: p2Loadout.hat || 'none',
      accessory: p2Loadout.accessory || 'none',
      pet: p2Loadout.pet || 'none',
      paint: p2Loadout.paint || 'original',
    }
    : p1Look;

  // Twinkling soft backdrop stars inside the live preview stage
  for (let i = 0; i < 6; i++) {
    const sx = (i + 0.5) * (w / 6) + Math.sin(t * 2 + i) * 5;
    const sy = 14 + (i % 2) * 66;
    drawStarShape(ctx, sx, sy, 4 + Math.sin(t * 4 + i) * 1.5, i % 2 === 0 ? '#fde047' : '#38f8ff');
  }

  const anyPet = Boolean((p1Look.pet && p1Look.pet !== 'none') || (p2Look.pet && p2Look.pet !== 'none'));
  const buddies = [
    { x: w * (anyPet ? 0.34 : 0.29), y: h * 0.49 + Math.sin(t * 3.4) * 2.5, facing: 1, isP2: false, halo: '#38f8ff', look: p1Look },
    { x: w * (anyPet ? 0.66 : 0.71), y: h * 0.49 + Math.cos(t * 3.4) * 2.5, facing: -1, isP2: true, halo: '#ff52d9', look: p2Look },
  ];

  const r = Math.min(21, h * 0.195);
  for (const b of buddies) {
    const look = b.look;
    const isEditing = (b.isP2 && activePlayerNum === 2) || (!b.isP2 && activePlayerNum === 1);
    ctx.save();
    ctx.translate(b.x, b.y);

    // Subtle spotlight glow behind whichever brother is currently selected in the ★1 / ♥2 switcher!
    if (isEditing) {
      const spot = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, r * 2.15);
      spot.addColorStop(0, b.isP2 ? 'rgba(255, 82, 217, 0.34)' : 'rgba(56, 248, 255, 0.34)');
      spot.addColorStop(0.65, 'rgba(253, 224, 71, 0.14)');
      spot.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = spot;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hero Paint Shop vivid glowing aura & sparkles behind painted preview buddy!
    if (look.paint && look.paint !== 'original') {
      drawPaintAura(ctx, look.paint, r, t + (b.isP2 ? 1.2 : 0));
    }

    // Buddy halo ring (extra bright golden-trimmed ring on the active editor brother!)
    ctx.strokeStyle = b.halo;
    ctx.lineWidth = isEditing ? 3.4 : 2.3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.38, 0, Math.PI * 2);
    ctx.stroke();

    // Fluttering cape or sparkly wings behind!
    if (look.accessory === 'cape') {
      drawPlayerCapeBehind(ctx, r, t, { facing: b.facing, vx: b.facing * 200, vy: 0 }, false, b.isP2);
    } else if (look.accessory === 'wings') {
      drawPlayerWingsBehind(ctx, r, t, { facing: b.facing, vx: b.facing * 200, vy: 0 }, false, b.isP2);
    }

    // Cute Pixar clownfish / buddy fish body vividly painted with selected Hero Paint!
    ctx.save();
    ctx.scale(b.facing, 1);
    const wag = Math.sin(t * 7 + (b.isP2 ? 2 : 0)) * 0.2;
    drawPaintedProcedural(ctx, r, look.paint, t + (b.isP2 ? 0.4 : 0), (pctx) => {
      drawHeroReefFish(pctx, r, t, wag, 0.18, b.isP2 && look.paint === 'original', { lx: 0.4, ly: -0.1, widen: 0, happy: true, blink: false });
    });
    ctx.restore();

    // Front accessory (Shades / Bowtie)
    if (look.accessory === 'shades' || look.accessory === 'bowtie') {
      drawPlayerAccessoryFront(ctx, look.accessory, r, t, b.facing, false);
    }

    // Equipped Silly Hat!
    if (look.hat && look.hat !== 'none') {
      ctx.save();
      ctx.translate(0, -r * 0.94);
      ctx.rotate(Math.sin(t * 3 + (b.isP2 ? 1.5 : 0)) * 0.08);
      drawPlayerHat(ctx, look.hat, r * 0.68, t + (b.isP2 ? 0.6 : 0));
      ctx.restore();
    }

    // Crisp ★1 (cyan) / ♥2 (pink) badge pill underneath each preview hero!
    const badgeY = r * 1.82;
    const bw = 38;
    const bh = 17;
    const bg = ctx.createLinearGradient(-bw * 0.5, badgeY - bh * 0.5, bw * 0.5, badgeY + bh * 0.5);
    if (b.isP2) { bg.addColorStop(0, '#ec4899'); bg.addColorStop(1, '#ff52d9'); }
    else { bg.addColorStop(0, '#0284c7'); bg.addColorStop(1, '#38f8ff'); }
    ctx.fillStyle = bg;
    ctx.strokeStyle = isEditing ? '#fde047' : 'rgba(255,255,255,0.85)';
    ctx.lineWidth = isEditing ? 2.4 : 1.5;
    ctx.beginPath();
    ctx.roundRect(-bw * 0.5, badgeY - bh * 0.5, bw, bh, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 10.5px "Trebuchet MS", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.isP2 ? '♥2' : '★1', 0, badgeY + 0.5);

    ctx.restore();

    // Adorable equipped Pet Sidekick bobbing neatly beside each brother with clean clearance!
    if (look.pet && look.pet !== 'none') {
      const petX = b.x + (b.isP2 ? r * 2.95 : -r * 2.95);
      const petY = b.y + 6 + Math.sin(t * 5.6 + (b.isP2 ? 2.0 : 0)) * 3.5;
      drawPetArt(ctx, look.pet, petX, petY, Math.max(11.5, r * 0.58), t, b.facing, b.isP2, 0);
    }
  }
}

export function drawPetSidekick(ctx, pet, r, t, isP2 = false) {
  if (!pet || !pet.petId || pet.petId === 'none') return;

  // Cute bouncy sparkle/bubble trail behind the pet sidekick
  if (pet.trail && pet.trail.length > 1) {
    const col = isP2 ? 'rgba(255, 121, 198, ' : 'rgba(103, 232, 249, ';
    for (let i = 0; i < pet.trail.length; i += 2) {
      const pt = pet.trail[i];
      const frac = (i + 1) / pet.trail.length;
      ctx.fillStyle = `${col}${frac * 0.48})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(2.5, r * 0.24 * frac), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const nibblePulse = pet.nibbleTimer > 0 ? Math.sin((pet.nibbleTimer / 0.44) * Math.PI) : 0;
  const bobY = Math.sin(pet.bobPhase || t * 7) * 4.5;
  drawPetArt(ctx, pet.petId, pet.x, pet.y + bobY, r, t, pet.facing || 1, isP2, nibblePulse);
}

export function drawPetArt(ctx, petId, x, y, r, t, facing = 1, isP2 = false, nibblePulse = 0) {
  ctx.save();
  ctx.translate(x, y);

  // Soft owner-matched glowing halo behind pet so it pops over every painted world!
  drawCachedGlow(
    ctx,
    isP2 ? 'coop_p2_halo' : 'coop_p1_halo',
    0,
    0,
    r * 1.75,
    isP2 ? GLOW_P2_HALO : GLOW_P1_HALO,
    0.75
  );

  // Cute sparkle pop burst when nibbling a snack!
  if (nibblePulse > 0.1) {
    ctx.strokeStyle = `rgba(253, 224, 71, ${nibblePulse * 0.9})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * (1.25 + nibblePulse * 0.55), 0, Math.PI * 2);
    ctx.stroke();
    drawStarShape(ctx, r * 1.15, -r * 0.9, 6.5 * nibblePulse + 2, '#fde047');
    drawStarShape(ctx, -r * 1.05, -r * 0.75, 5 * nibblePulse + 2, '#38f8ff');
  }

  const scX = 1 + nibblePulse * 0.24;
  const scY = 1 - nibblePulse * 0.14;
  ctx.scale(scX, scY);

  if (petId === 'ducky') {
    ctx.scale(facing, 1);
    ctx.rotate(Math.sin(t * 8) * 0.08);
    // Cute golden body
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(-r * 0.08, r * 0.24, r * 0.86, r * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Little wing
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(-r * 0.18, r * 0.28, r * 0.36, r * 0.22, -0.25, 0, Math.PI * 2);
    ctx.fill();
    // Round head
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(r * 0.34, -r * 0.28, r * 0.54, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cute orange beak
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(r * 0.78, -r * 0.34);
    ctx.lineTo(r * 1.24, -r * 0.18);
    ctx.lineTo(r * 0.78, -r * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Sparkly eye & rosy cheek
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(r * 0.5, -r * 0.34, r * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(r * 0.54, -r * 0.39, r * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isP2 ? '#ff52d9' : '#fb7185';
    ctx.beginPath();
    ctx.ellipse(r * 0.26, -r * 0.12, r * 0.14, r * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (petId === 'baby_shark') {
    ctx.scale(facing, 1);
    const wag = Math.sin(t * 14) * r * 0.2;
    // Wagging tail fin
    ctx.fillStyle = isP2 ? '#db2777' : '#0284c7';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.68, 0);
    ctx.lineTo(-r * 1.26, -r * 0.52 + wag);
    ctx.lineTo(-r * 1.04, 0);
    ctx.lineTo(-r * 1.26, r * 0.52 + wag);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cute dorsal fin
    ctx.beginPath();
    ctx.moveTo(-r * 0.16, -r * 0.5);
    ctx.quadraticCurveTo(r * 0.05, -r * 1.12, r * 0.34, -r * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Chubby shark body
    ctx.fillStyle = isP2 ? '#f472b6' : '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(r * 0.06, 0, r * 0.92, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // White belly
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(r * 0.14, r * 0.28, r * 0.66, r * 0.26, 0, 0, Math.PI);
    ctx.fill();
    // Big cute eye & happy grin
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(r * 0.48, -r * 0.14, r * 0.23, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(r * 0.53, -r * 0.14, r * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(r * 0.57, -r * 0.19, r * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(r * 0.58, r * 0.14, r * 0.22, 0.2, Math.PI * 0.85);
    ctx.stroke();
  } else if (petId === 'tiny_truck') {
    ctx.scale(facing, 1);
    const bounce = Math.abs(Math.sin(t * 12)) * r * 0.12;
    ctx.translate(0, -bounce);
    // Chunky mini monster truck body
    ctx.fillStyle = isP2 ? '#ff52d9' : '#ef4444';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-r * 0.96, -r * 0.36, r * 1.92, r * 0.72, r * 0.24);
    ctx.fill();
    ctx.stroke();
    // Cab roof & windshield
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-r * 0.44, -r * 0.36);
    ctx.lineTo(-r * 0.22, -r * 0.84);
    ctx.lineTo(r * 0.44, -r * 0.84);
    ctx.lineTo(r * 0.64, -r * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Racing stripe
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-r * 0.76, 0);
    ctx.lineTo(r * 0.76, 0);
    ctx.stroke();
    // Oversized monster tires!
    for (const wx of [-r * 0.54, r * 0.54]) {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wx, r * 0.52, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(wx, r * 0.52, r * 0.17, 0, Math.PI * 2);
      ctx.fill();
    }
    // Headlight gleam
    ctx.fillStyle = '#fff9c4';
    ctx.beginPath();
    ctx.arc(r * 0.88, -r * 0.08, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else if (petId === 'happy_pizza') {
    ctx.rotate(Math.sin(t * 7) * 0.14);
    // Cheesy pizza slice triangle
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, r * 0.96);
    ctx.lineTo(-r * 0.88, -r * 0.64);
    ctx.quadraticCurveTo(0, -r * 0.96, r * 0.88, -r * 0.64);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Golden crust top
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = Math.max(4, r * 0.3);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.84, -r * 0.62);
    ctx.quadraticCurveTo(0, -r * 0.92, r * 0.84, -r * 0.62);
    ctx.stroke();
    // Pepperoni dots
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(-r * 0.34, -r * 0.22, r * 0.16, 0, Math.PI * 2);
    ctx.arc(r * 0.36, -r * 0.18, r * 0.16, 0, Math.PI * 2);
    ctx.arc(0, r * 0.42, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
    // Kawaii happy eyes & smile
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-r * 0.22, r * 0.04, r * 0.11, 0, Math.PI * 2);
    ctx.arc(r * 0.22, r * 0.04, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, r * 0.12, r * 0.16, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else if (petId === 'pocket_ufo') {
    ctx.rotate(Math.sin(t * 6) * 0.1);
    // Translucent glass dome + tiny waving lime alien!
    ctx.fillStyle = 'rgba(125, 249, 255, 0.65)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -r * 0.14, r * 0.56, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#84cc16';
    ctx.beginPath();
    ctx.arc(0, -r * 0.3, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-r * 0.09, -r * 0.34, r * 0.06, 0, Math.PI * 2);
    ctx.arc(r * 0.09, -r * 0.34, r * 0.06, 0, Math.PI * 2);
    ctx.fill();
    // Glossy purple/magenta saucer hull
    ctx.fillStyle = isP2 ? '#ec4899' : '#8b5cf6';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.1, r * 1.06, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Twinkling rainbow saucer lights!
    const cols = ['#fde047', '#38f8ff', '#ff52d9', '#7bf1a8'];
    for (let i = 0; i < 4; i++) {
      const lx = (-0.64 + i * 0.43) * r;
      const ly = r * 0.14 + (i === 1 || i === 2 ? r * 0.08 : 0);
      ctx.fillStyle = cols[(i + Math.floor(t * 6)) % cols.length];
      ctx.beginPath();
      ctx.arc(lx, ly, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (petId === 'mini_planet') {
    // Back ring half
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = Math.max(3, r * 0.2);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.24, r * 0.38, -0.32, Math.PI, Math.PI * 2);
    ctx.stroke();
    // Plump lavender-pink planet sphere
    ctx.fillStyle = isP2 ? '#f472b6' : '#c084fc';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Front cyan-gold ring arc
    ctx.strokeStyle = '#38f8ff';
    ctx.lineWidth = Math.max(2.6, r * 0.16);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.24, r * 0.38, -0.32, 0, Math.PI);
    ctx.stroke();
    // Cute smiling face
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-r * 0.24, -r * 0.08, r * 0.11, 0, Math.PI * 2);
    ctx.arc(r * 0.24, -r * 0.08, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, r * 0.04, r * 0.18, 0.2, Math.PI - 0.2);
    ctx.stroke();
    // Orbiting tiny golden moon!
    const ma = t * 3.8;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(Math.cos(ma) * r * 1.1, Math.sin(ma) * r * 0.65 - r * 0.45, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawPlayerHat(ctx, hatId, s, t) {
  ctx.save();
  if (hatId === 'crown') {
    const g = ctx.createLinearGradient(0, -s * 0.9, 0, s * 0.2);
    g.addColorStop(0, '#fff7a8');
    g.addColorStop(0.55, '#ffd166');
    g.addColorStop(1, '#d97706');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = Math.max(1.8, s * 0.08);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.62, s * 0.12);
    ctx.lineTo(-s * 0.74, -s * 0.62);
    ctx.lineTo(-s * 0.28, -s * 0.25);
    ctx.lineTo(0, -s * 0.82);
    ctx.lineTo(s * 0.28, -s * 0.25);
    ctx.lineTo(s * 0.74, -s * 0.62);
    ctx.lineTo(s * 0.62, s * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Sparkling gems
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(0, -s * 0.12, s * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38f8ff';
    ctx.beginPath();
    ctx.arc(-s * 0.36, -s * 0.08, s * 0.1, 0, Math.PI * 2);
    ctx.arc(s * 0.36, -s * 0.08, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (hatId === 'propeller') {
    // Colorful Rainbow Beanie Cap + ACTIVELY SPINNING PROPELLER!
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, s * 0.08);
    ctx.beginPath();
    ctx.arc(0, s * 0.14, s * 0.74, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Yellow middle beanie panel & red brim
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.14, s * 0.34, s * 0.72, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.roundRect(-s * 0.8, s * 0.04, s * 1.6, s * 0.22, s * 0.1);
    ctx.fill();
    ctx.stroke();
    // Vertical stem
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-s * 0.1, -s * 0.92, s * 0.2, s * 0.34);
    // Hilarious spinning propeller blades (3D foreshortening with Math.cos!)
    const spin = Math.cos(t * 22);
    const bladeLen = Math.max(s * 0.18, Math.abs(spin) * s * 0.96);
    ctx.fillStyle = spin >= 0 ? '#ff595e' : '#22c55e';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.5, s * 0.06);
    ctx.beginPath();
    ctx.ellipse(-bladeLen * 0.52, -s * 0.92, bladeLen * 0.54, s * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = spin >= 0 ? '#22c55e' : '#ff595e';
    ctx.beginPath();
    ctx.ellipse(bladeLen * 0.52, -s * 0.92, bladeLen * 0.54, s * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -s * 0.92, s * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (hatId === 'firefighter') {
    // Shiny Crimson Firefighter Helmet with curved brim & golden Maltese shield!
    const g = ctx.createLinearGradient(0, -s, 0, s * 0.3);
    g.addColorStop(0, '#ff6b6b');
    g.addColorStop(0.5, '#ef4444');
    g.addColorStop(1, '#991b1b');
    ctx.fillStyle = '#b91c1c';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.8, s * 0.075);
    ctx.beginPath();
    ctx.ellipse(0, s * 0.14, s * 1.05, s * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, s * 0.1, s * 0.72, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Raised center helmet comb
    ctx.fillStyle = '#fca5a5';
    ctx.beginPath();
    ctx.roundRect(-s * 0.11, -s * 0.8, s * 0.22, s * 0.45, s * 0.08);
    ctx.fill();
    // Gleaming golden firefighter front shield!
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = Math.max(1.6, s * 0.07);
    ctx.beginPath();
    ctx.moveTo(-s * 0.26, -s * 0.44);
    ctx.lineTo(s * 0.26, -s * 0.44);
    ctx.lineTo(s * 0.22, -s * 0.04);
    ctx.lineTo(0, s * 0.12);
    ctx.lineTo(-s * 0.22, -s * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hatId === 'viking') {
    // Gleaming Horned Viking Helmet!
    // Twin curved ivory horns
    ctx.fillStyle = '#fffbeb';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = Math.max(1.8, s * 0.07);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * s * 0.56, -s * 0.16);
      ctx.quadraticCurveTo(side * s * 1.18, -s * 0.26, side * s * 0.96, -s * 0.96);
      ctx.quadraticCurveTo(side * s * 0.82, -s * 0.54, side * s * 0.48, -s * 0.46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Brushed-steel dome
    const sg = ctx.createLinearGradient(-s * 0.6, -s * 0.8, s * 0.6, s * 0.2);
    sg.addColorStop(0, '#f1f5f9');
    sg.addColorStop(0.55, '#94a3b8');
    sg.addColorStop(1, '#475569');
    ctx.fillStyle = sg;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.8, s * 0.075);
    ctx.beginPath();
    ctx.arc(0, s * 0.12, s * 0.68, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Riveted gold rim band
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#92400e';
    ctx.beginPath();
    ctx.roundRect(-s * 0.74, -s * 0.02, s * 1.48, s * 0.24, s * 0.08);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fffbeb';
    for (const rx of [-0.46, 0, 0.46]) {
      ctx.beginPath();
      ctx.arc(rx * s, s * 0.1, s * 0.065, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (hatId === 'pirate') {
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = Math.max(1.6, s * 0.07);
    ctx.beginPath();
    ctx.moveTo(-s * 0.95, s * 0.12);
    ctx.quadraticCurveTo(0, -s * 1.05, s * 0.95, s * 0.12);
    ctx.quadraticCurveTo(0, s * 0.32, -s * 0.95, s * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gold trim
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = Math.max(2, s * 0.1);
    ctx.beginPath();
    ctx.moveTo(-s * 0.8, s * 0.06);
    ctx.quadraticCurveTo(0, s * 0.22, s * 0.8, s * 0.06);
    ctx.stroke();
    // Cute golden star crest
    drawStarShape(ctx, 0, -s * 0.24, s * 0.24, '#ffe66d');
  } else if (hatId === 'party') {
    const g = ctx.createLinearGradient(-s * 0.5, 0, s * 0.5, -s);
    g.addColorStop(0, '#ff4d94');
    g.addColorStop(0.5, '#c026d3');
    g.addColorStop(1, '#38f8ff');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.6, s * 0.07);
    ctx.beginPath();
    ctx.moveTo(-s * 0.58, s * 0.14);
    ctx.lineTo(0, -s * 1.1);
    ctx.lineTo(s * 0.58, s * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Stripes
    ctx.strokeStyle = '#ffe66d';
    ctx.lineWidth = Math.max(2, s * 0.09);
    ctx.beginPath();
    ctx.moveTo(-s * 0.38, -s * 0.22);
    ctx.lineTo(s * 0.38, -s * 0.22);
    ctx.moveTo(-s * 0.22, -s * 0.58);
    ctx.lineTo(s * 0.22, -s * 0.58);
    ctx.stroke();
    // Fluffy pom-pom
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -s * 1.15, s * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else if (hatId === 'astro') {
    // Glassy space visor dome!
    const dome = ctx.createRadialGradient(-s * 0.25, -s * 0.45, s * 0.1, 0, -s * 0.15, s * 0.95);
    dome.addColorStop(0, 'rgba(255,255,255,0.62)');
    dome.addColorStop(0.55, 'rgba(125,211,252,0.22)');
    dome.addColorStop(1, 'rgba(56,189,248,0.52)');
    ctx.fillStyle = dome;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(2.2, s * 0.09);
    ctx.beginPath();
    ctx.arc(0, -s * 0.1, s * 0.78, Math.PI * 0.95, Math.PI * 2.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.28, -s * 0.48, s * 0.22, s * 0.1, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (hatId === 'dino') {
    // Adorable Silly Green T-Rex Dino Hood with sunny yellow ridge spikes!
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.5, s * 0.065);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.65, -s * 0.12);
    ctx.lineTo(-s * 0.92, -s * 0.56);
    ctx.lineTo(-s * 0.44, -s * 0.42);
    ctx.lineTo(-s * 0.36, -s * 0.96);
    ctx.lineTo(0, -s * 0.56);
    ctx.lineTo(s * 0.28, -s * 0.92);
    ctx.lineTo(s * 0.46, -s * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const dg = ctx.createLinearGradient(-s * 0.6, -s * 0.7, s * 0.6, s * 0.2);
    dg.addColorStop(0, '#4ade80');
    dg.addColorStop(1, '#16a34a');
    ctx.fillStyle = dg;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.8, s * 0.075);
    ctx.beginPath();
    ctx.arc(0, s * 0.14, s * 0.72, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cute goofy dino eyes on the hood!
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(s * 0.24, -s * 0.26, s * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(s * 0.3, -s * 0.26, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (hatId === 'halo') {
    const hover = Math.sin(t * 4.5) * s * 0.1;
    ctx.translate(0, -s * 0.42 + hover);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
    ctx.lineWidth = Math.max(5, s * 0.25);
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.85, s * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#fff9c4';
    ctx.lineWidth = Math.max(2.2, s * 0.1);
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.85, s * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
    const orbitA = t * 3.5;
    drawStarShape(ctx, Math.cos(orbitA) * s * 0.92, Math.sin(orbitA) * s * 0.3, s * 0.22, '#38f8ff');
  }
  ctx.restore();
}

function drawHeroMicrobe(ctx, r, t, wag, mouth, isRainbow, eyeInfo) {
  // Luminous double-wave flagellum
  ctx.strokeStyle = isRainbow ? `hsl(${(t * 240) % 360}, 95%, 74%)` : '#7ef9e8';
  ctx.lineWidth = Math.max(3.5, r * 0.15);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.82, 0);
  ctx.bezierCurveTo(
    -r * 1.28, Math.sin(t * 14) * r * 0.52,
    -r * 1.68, -Math.sin(t * 14) * r * 0.48,
    -r * 2.1, Math.cos(t * 14) * r * 0.36
  );
  ctx.stroke();

  // Translucent fluttering cilia fringe
  ctx.strokeStyle = 'rgba(200, 255, 245, 0.78)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const wobble = Math.sin(t * 11 + i * 0.7) * 0.16;
    const x1 = Math.cos(a) * r * 0.98;
    const y1 = Math.sin(a) * r * 0.82;
    const x2 = Math.cos(a + wobble) * r * 1.22;
    const y2 = Math.sin(a + wobble) * r * 1.02;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Soft outer bioluminescent aura
  const aura = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 1.4);
  aura.addColorStop(0, 'rgba(94, 245, 232, 0.32)');
  aura.addColorStop(1, 'rgba(94, 245, 232, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Translucent squishy gelatinous membrane
  const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.28, r * 0.08, 0, 0, r * 1.15);
  if (isRainbow) {
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.5, `hsl(${(t * 220) % 360}, 95%, 65%)`);
    grad.addColorStop(1, `hsl(${(t * 220 + 80) % 360}, 90%, 45%)`);
  } else {
    grad.addColorStop(0, '#ecfffd');
    grad.addColorStop(0.45, '#4ef2dc');
    grad.addColorStop(0.82, '#0fa3b1');
    grad.addColorStop(1, '#066d7e');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const blob = 1 + Math.sin(a * 4 + t * 5 + wag) * 0.055;
    const px = Math.cos(a) * r * 1.08 * blob;
    const py = Math.sin(a) * r * 0.87 * blob;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = 'rgba(225, 255, 252, 0.9)';
  ctx.stroke();

  // Inner glowing organelles & vacuoles
  ctx.fillStyle = 'rgba(186, 255, 112, 0.65)';
  ctx.beginPath();
  ctx.arc(-r * 0.26, r * 0.06, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 120, 0.55)';
  ctx.beginPath();
  ctx.arc(-r * 0.52, -r * 0.26, r * 0.14, 0, Math.PI * 2);
  ctx.arc(-r * 0.02, r * 0.36, r * 0.11, 0, Math.PI * 2);
  ctx.fill();

  // Glossy specular glass sheen
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.18, -r * 0.46, r * 0.44, r * 0.17, -0.22, 0, Math.PI * 2);
  ctx.fill();

  drawCuteMouth(ctx, r * 0.68, r * 0.2, r * 0.25, mouth, '#054452');
  drawExpressiveEye(ctx, r * 0.26, -r * 0.18, r * 0.25, '#0f172a', eyeInfo);
  drawExpressiveEye(ctx, r * 0.6, -r * 0.14, r * 0.2, '#0f172a', eyeInfo);
}

function drawHeroReefFish(ctx, r, t, wag, mouth, isRainbow, eyeInfo) {
  const bodyBend = Math.sin(t * 7.5) * r * 0.07;

  // Flowing translucent double-lobed veil tail with fin rays!
  ctx.save();
  ctx.translate(-r * 0.9, bodyBend);
  ctx.rotate(wag * 1.25);
  const tailGrad = ctx.createLinearGradient(0, 0, -r * 1.25, 0);
  tailGrad.addColorStop(0, isRainbow ? `hsl(${(t * 240) % 360}, 95%, 62%)` : '#ff7b29');
  tailGrad.addColorStop(0.55, '#ffd166');
  tailGrad.addColorStop(1, 'rgba(255, 245, 180, 0.65)');
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-r * 0.45, -r * 0.92, -r * 1.05, -r * 1.12, -r * 1.22, -r * 0.62);
  ctx.quadraticCurveTo(-r * 0.65, 0, -r * 1.22, r * 0.62);
  ctx.bezierCurveTo(-r * 1.05, r * 1.12, -r * 0.45, r * 0.92, 0, 0);
  ctx.fill();
  // Delicate translucent tail fin rays
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.4;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.05, 0);
    ctx.lineTo(-r * 0.98, i * r * 0.26);
    ctx.stroke();
  }
  ctx.restore();

  // Flowing translucent turquoise dorsal & ventral fins
  const finGrad = ctx.createLinearGradient(0, -r * 1.28, 0, -r * 0.45);
  finGrad.addColorStop(0, 'rgba(94, 248, 232, 0.95)');
  finGrad.addColorStop(1, 'rgba(14, 165, 164, 0.85)');
  ctx.fillStyle = finGrad;
  ctx.beginPath();
  ctx.moveTo(-r * 0.52, -r * 0.58);
  ctx.bezierCurveTo(-r * 0.35, -r * 1.35 + wag * r * 0.25, r * 0.22, -r * 1.28, r * 0.46, -r * 0.64);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.3;
  for (let k = -2; k <= 1; k++) {
    ctx.beginPath();
    ctx.moveTo(k * r * 0.16, -r * 0.62);
    ctx.lineTo(k * r * 0.18 - r * 0.1, -r * 1.08);
    ctx.stroke();
  }

  ctx.fillStyle = finGrad;
  ctx.beginPath();
  ctx.moveTo(-r * 0.42, r * 0.56);
  ctx.quadraticCurveTo(-r * 0.08, r * 1.14, r * 0.28, r * 0.58);
  ctx.closePath();
  ctx.fill();

  // Sculpted plump curved reef body
  const bodyGrad = ctx.createLinearGradient(0, -r * 0.82, 0, r * 0.86);
  if (isRainbow) {
    bodyGrad.addColorStop(0, `hsl(${(t * 240) % 360}, 95%, 64%)`);
    bodyGrad.addColorStop(0.5, `hsl(${(t * 240 + 60) % 360}, 95%, 62%)`);
    bodyGrad.addColorStop(1, `hsl(${(t * 240 + 120) % 360}, 95%, 56%)`);
  } else {
    bodyGrad.addColorStop(0, '#ffc857');
    bodyGrad.addColorStop(0.42, '#ff7b29');
    bodyGrad.addColorStop(0.82, '#ff5938');
    bodyGrad.addColorStop(1, '#ffe08a');
  }
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(r * 1.15, 0);
  ctx.bezierCurveTo(r * 1.08, -r * 0.85, -r * 0.48, -r * 0.92, -r * 1.04, bodyBend);
  ctx.bezierCurveTo(-r * 0.48, r * 0.92, r * 1.08, r * 0.85, r * 1.15, 0);
  ctx.closePath();
  ctx.fill();

  // Clipped tropical bands, pearlescent scales & top specular shine!
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.24, 0, r * 0.16, r * 0.95, 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 45, 80, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = 'rgba(56, 242, 216, 0.84)';
  ctx.beginPath();
  ctx.ellipse(r * 0.18, 0, r * 0.13, r * 0.95, 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Delicate pearlescent scale shimmer arcs
  ctx.strokeStyle = 'rgba(255, 245, 200, 0.26)';
  ctx.lineWidth = 1.6;
  for (let sx = -2; sx <= 1; sx++) {
    for (let sy = -1; sy <= 1; sy++) {
      ctx.beginPath();
      ctx.arc(sx * r * 0.24 + (sy % 2) * r * 0.1, sy * r * 0.24, r * 0.13, -0.7, 0.7);
      ctx.stroke();
    }
  }

  // Glossy sunlit top highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.beginPath();
  ctx.ellipse(r * 0.08, -r * 0.46, r * 0.68, r * 0.22, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Translucent fluttering pectoral fin
  ctx.save();
  ctx.translate(r * 0.08, r * 0.24);
  ctx.rotate(Math.sin(t * 11.5) * 0.38);
  const pecG = ctx.createLinearGradient(0, 0, -r * 0.45, r * 0.25);
  pecG.addColorStop(0, 'rgba(255, 236, 130, 0.92)');
  pecG.addColorStop(1, 'rgba(255, 160, 70, 0.55)');
  ctx.fillStyle = pecG;
  ctx.beginPath();
  ctx.ellipse(-r * 0.2, r * 0.12, r * 0.38, r * 0.2, -0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Rosy cheek, expressive chomp mouth & tracking eye
  ctx.fillStyle = 'rgba(255, 110, 155, 0.46)';
  ctx.beginPath();
  ctx.arc(r * 0.56, r * 0.18, r * 0.15, 0, Math.PI * 2);
  ctx.fill();

  drawCuteMouth(ctx, r * 0.95, r * 0.16, r * 0.29, mouth, '#7a1c1c');
  drawExpressiveEye(ctx, r * 0.54, -r * 0.16, r * 0.26, '#0f172a', eyeInfo);
}

function drawHeroOceanShark(ctx, r, t, wag, mouth, isRainbow, eyeInfo) {
  const tailY = Math.sin(t * 8) * r * 0.14;

  // Articulated swept crescent tail fin
  ctx.save();
  ctx.translate(-r * 1.16, tailY);
  ctx.rotate(wag * 1.15);
  const tailG = ctx.createLinearGradient(0, -r * 0.9, -r, r * 0.8);
  tailG.addColorStop(0, isRainbow ? `hsl(${(t * 220) % 360}, 92%, 56%)` : '#2589e8');
  tailG.addColorStop(1, '#124e9e');
  ctx.fillStyle = tailG;
  ctx.beginPath();
  ctx.moveTo(r * 0.08, 0);
  ctx.bezierCurveTo(-r * 0.38, -r * 0.98, -r * 0.92, -r * 1.05, -r * 1.08, -r * 0.85);
  ctx.quadraticCurveTo(-r * 0.52, -r * 0.08, -r * 0.86, r * 0.72);
  ctx.quadraticCurveTo(-r * 0.35, r * 0.45, r * 0.08, 0);
  ctx.fill();
  ctx.restore();

  // Iconic sculpted curved dorsal fin with cyan rim highlight
  const dorsalG = ctx.createLinearGradient(0, -r * 1.45, 0, -r * 0.5);
  dorsalG.addColorStop(0, isRainbow ? `hsl(${(t * 220 + 40) % 360}, 95%, 56%)` : '#38bdf8');
  dorsalG.addColorStop(1, '#1554a6');
  ctx.fillStyle = dorsalG;
  ctx.beginPath();
  ctx.moveTo(-r * 0.38, -r * 0.55);
  ctx.bezierCurveTo(-r * 0.18, -r * 1.38, r * 0.15, -r * 1.46, r * 0.36, -r * 0.55);
  ctx.closePath();
  ctx.fill();

  // Sleek articulated hydrodynamic body
  const grad = ctx.createLinearGradient(0, -r * 0.78, 0, r * 0.78);
  if (isRainbow) {
    grad.addColorStop(0, `hsl(${(t * 220) % 360}, 95%, 60%)`);
    grad.addColorStop(0.65, `hsl(${(t * 220 + 90) % 360}, 95%, 58%)`);
    grad.addColorStop(1, '#ffffff');
  } else {
    grad.addColorStop(0, '#5ad2ff');
    grad.addColorStop(0.45, '#1d78d8');
    grad.addColorStop(0.66, '#0f52a3');
    grad.addColorStop(0.72, '#e8faff');
    grad.addColorStop(1, '#ffffff');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(r * 1.36, r * 0.04);
  ctx.bezierCurveTo(r * 0.86, -r * 0.76, -r * 0.16, -r * 0.76, -r * 1.24, tailY);
  ctx.bezierCurveTo(-r * 0.25, r * 0.72, r * 0.76, r * 0.76, r * 1.36, r * 0.04);
  ctx.closePath();
  ctx.fill();

  // Top specular gloss + glowing gold racing gills
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.ellipse(r * 0.18, -r * 0.38, r * 0.65, r * 0.16, -0.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 224, 96, 0.9)';
  ctx.lineWidth = Math.max(2.6, r * 0.08);
  ctx.lineCap = 'round';
  for (let g = 0; g < 4; g++) {
    ctx.beginPath();
    ctx.moveTo(r * (0.14 - g * 0.14), -r * 0.1);
    ctx.quadraticCurveTo(r * (0.08 - g * 0.14), r * 0.05, r * (0.06 - g * 0.14), r * 0.2);
    ctx.stroke();
  }

  // Sweeping pectoral wing
  ctx.save();
  ctx.translate(r * 0.12, r * 0.36);
  ctx.rotate(Math.sin(t * 9.5) * 0.28);
  ctx.fillStyle = '#1f7ee0';
  ctx.beginPath();
  ctx.moveTo(r * 0.24, 0);
  ctx.quadraticCurveTo(-r * 0.24, r * 0.68, -r * 0.56, r * 0.42);
  ctx.quadraticCurveTo(-r * 0.22, r * 0.1, r * 0.24, 0);
  ctx.fill();
  ctx.restore();

  drawCuteMouth(ctx, r * 0.96, r * 0.22, r * 0.34, mouth, '#7c1a2e', true);
  drawExpressiveEye(ctx, r * 0.66, -r * 0.16, r * 0.24, '#0f172a', eyeInfo);
}

function drawHeroAbyssDragon(ctx, r, t, wag, mouth, isRainbow, eyeInfo) {
  // Articulated 6-segment sinuous bioluminescent sea-dragon tail!
  for (let s = 6; s >= 1; s--) {
    const segX = -r * (0.48 + s * 0.34);
    const segY = Math.sin(t * 8.5 - s * 0.78) * r * (0.16 + s * 0.03);
    const segR = r * (0.68 - s * 0.082);
    const segG = ctx.createRadialGradient(segX, segY - segR * 0.2, segR * 0.1, segX, segY, segR);
    if (isRainbow) {
      segG.addColorStop(0, `hsl(${(t * 220 + s * 35) % 360}, 95%, 72%)`);
      segG.addColorStop(1, `hsl(${(t * 220 + s * 35 + 45) % 360}, 90%, 45%)`);
    } else {
      segG.addColorStop(0, s % 2 === 0 ? '#c084fc' : '#60a5fa');
      segG.addColorStop(1, s % 2 === 0 ? '#5b21b6' : '#1d4ed8');
    }
    ctx.fillStyle = segG;
    ctx.beginPath();
    ctx.arc(segX, segY, segR, 0, Math.PI * 2);
    ctx.fill();

    // Glowing crystal dorsal spine
    ctx.fillStyle = 'rgba(56, 248, 255, 0.92)';
    ctx.beginPath();
    ctx.moveTo(segX - segR * 0.35, segY - segR * 0.72);
    ctx.lineTo(segX + segR * 0.08, segY - segR * 1.62);
    ctx.lineTo(segX + segR * 0.42, segY - segR * 0.72);
    ctx.closePath();
    ctx.fill();

    // Bioluminescent lateral dot
    ctx.fillStyle = '#ff52d9';
    ctx.beginPath();
    ctx.arc(segX, segY + segR * 0.1, segR * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Translucent neon pectoral wing-fins
  ctx.save();
  ctx.translate(-r * 0.05, r * 0.26);
  ctx.rotate(Math.sin(t * 9) * 0.32);
  const wG = ctx.createLinearGradient(0, 0, -r * 0.65, r * 0.65);
  wG.addColorStop(0, 'rgba(255, 82, 217, 0.85)');
  wG.addColorStop(1, 'rgba(56, 248, 255, 0.35)');
  ctx.fillStyle = wG;
  ctx.beginPath();
  ctx.moveTo(r * 0.22, 0);
  ctx.quadraticCurveTo(-r * 0.32, r * 0.88, -r * 0.72, r * 0.45);
  ctx.quadraticCurveTo(-r * 0.22, r * 0.14, r * 0.22, 0);
  ctx.fill();
  ctx.restore();

  // Main luminous torso
  const grad = ctx.createRadialGradient(r * 0.22, -r * 0.22, r * 0.12, 0, 0, r * 1.25);
  grad.addColorStop(0, '#7ef9ff');
  grad.addColorStop(0.48, '#a855f7');
  grad.addColorStop(1, '#311078');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(r * 0.06, 0, r * 1.18, r * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sweeping neon magenta horns & flowing whisker ribbons
  ctx.strokeStyle = '#ff52d9';
  ctx.lineWidth = Math.max(3.5, r * 0.12);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(r * 0.34, -r * 0.66);
  ctx.bezierCurveTo(r * 0.04, -r * 1.48, -r * 0.42, -r * 1.38, -r * 0.78, -r * 1.05 + wag * r);
  ctx.stroke();

  // Whisker streamer
  ctx.strokeStyle = '#38f8ff';
  ctx.lineWidth = Math.max(2.2, r * 0.07);
  ctx.beginPath();
  ctx.moveTo(r * 0.92, r * 0.04);
  ctx.quadraticCurveTo(r * 0.45, r * 0.65 + wag * r * 0.4, -r * 0.18, r * 0.48);
  ctx.stroke();

  // Glowing star-spots along flank
  for (let i = 0; i < 4; i++) {
    drawStarShape(ctx, -r * 0.48 + i * r * 0.32, r * 0.14, r * 0.11, '#5ef2ff');
  }

  drawCuteMouth(ctx, r * 0.96, r * 0.2, r * 0.33, mouth, '#4a044e', true);
  drawExpressiveEye(ctx, r * 0.6, -r * 0.18, r * 0.26, '#38f8ff', eyeInfo);
}

function drawHeroMegaWhale(ctx, r, t, wag, mouth, isRainbow, eyeInfo) {
  const tailY = Math.sin(t * 6.5) * r * 0.14;

  // Sweeping scalloped whale flukes!
  ctx.save();
  ctx.translate(-r * 1.24, tailY);
  ctx.rotate(wag * 0.9);
  const flG = ctx.createLinearGradient(0, -r * 0.9, -r, r * 0.9);
  flG.addColorStop(0, '#0ea5e9');
  flG.addColorStop(1, '#0369a1');
  ctx.fillStyle = flG;
  ctx.beginPath();
  ctx.moveTo(r * 0.08, 0);
  ctx.bezierCurveTo(-r * 0.38, -r * 0.92, -r * 0.85, -r * 0.96, -r * 1.05, -r * 0.72);
  ctx.quadraticCurveTo(-r * 0.45, 0, -r * 1.05, r * 0.72);
  ctx.bezierCurveTo(-r * 0.85, r * 0.96, -r * 0.38, r * 0.92, r * 0.08, 0);
  ctx.fill();
  ctx.restore();

  // Majestic sculpted Mega-Whale body
  const grad = ctx.createLinearGradient(0, -r * 0.95, 0, r * 0.95);
  if (isRainbow) {
    grad.addColorStop(0, `hsl(${(t * 220) % 360}, 95%, 60%)`);
    grad.addColorStop(1, `hsl(${(t * 220 + 110) % 360}, 95%, 65%)`);
  } else {
    grad.addColorStop(0, '#0369a1');
    grad.addColorStop(0.45, '#38bdf8');
    grad.addColorStop(0.66, '#fef3c7');
    grad.addColorStop(1, '#fcd34d');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(r * 1.28, r * 0.14);
  ctx.bezierCurveTo(r * 1.18, -r * 0.95, -r * 0.25, -r * 0.92, -r * 1.32, tailY);
  ctx.bezierCurveTo(-r * 0.75, r * 0.68, r * 0.28, r * 0.86, r * 1.28, r * 0.14);
  ctx.closePath();
  ctx.fill();

  // Sunlit caustic shimmer dapples along the whale's back!
  ctx.fillStyle = 'rgba(224, 249, 255, 0.34)';
  for (let d = 0; d < 4; d++) {
    ctx.beginPath();
    ctx.ellipse(-r * 0.35 + d * r * 0.36, -r * 0.46 + (d % 2) * r * 0.1, r * 0.16, r * 0.07, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Graceful sweeping scalloped pectoral flipper
  ctx.save();
  ctx.translate(r * 0.05, r * 0.36);
  ctx.rotate(Math.sin(t * 6.5) * 0.26);
  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  ctx.moveTo(r * 0.24, 0);
  ctx.quadraticCurveTo(-r * 0.35, r * 0.85, -r * 0.72, r * 0.52);
  ctx.quadraticCurveTo(-r * 0.28, r * 0.16, r * 0.24, 0);
  ctx.fill();
  ctx.restore();

  // Warm golden ventral pleats
  ctx.strokeStyle = 'rgba(217, 119, 6, 0.45)';
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(r * 0.14, r * (0.42 + i * 0.13));
    ctx.quadraticCurveTo(r * 0.56, r * (0.46 + i * 0.12), r * 0.96, r * (0.34 + i * 0.1));
    ctx.stroke();
  }

  // Playful little blowhole fountain mist droplets!
  const mistPhase = (t * 2.2) % 1;
  ctx.fillStyle = `rgba(224, 250, 255, ${(1 - mistPhase) * 0.75})`;
  ctx.beginPath();
  ctx.arc(r * 0.62 - mistPhase * r * 0.25, -r * (0.85 + mistPhase * 0.55), r * 0.1 * (1 - mistPhase * 0.4), 0, Math.PI * 2);
  ctx.arc(r * 0.72 + mistPhase * r * 0.22, -r * (0.85 + mistPhase * 0.5), r * 0.09 * (1 - mistPhase * 0.4), 0, Math.PI * 2);
  ctx.fill();

  drawCuteMouth(ctx, r * 0.94, r * 0.26, r * 0.36, mouth, '#0f3c68');
  drawExpressiveEye(ctx, r * 0.7, -r * 0.12, r * 0.24, '#0f172a', eyeInfo);
}

function drawHeroSpaceWhale(ctx, r, t, wag, mouth, isRainbow, eyeInfo) {
  // Back half of orbiting Saturn ring
  ctx.save();
  ctx.rotate(-0.28);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.52, r * 0.34, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Radiant nebula aura
  const glow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.8);
  glow.addColorStop(0, 'rgba(192, 132, 252, 0.48)');
  glow.addColorStop(0.55, 'rgba(56, 248, 255, 0.2)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Flowing cosmic ribbon tail
  ctx.save();
  ctx.translate(-r * 1.2, Math.sin(t * 6.5) * r * 0.12);
  ctx.rotate(wag);
  const tGrad = ctx.createLinearGradient(0, 0, -r * 1.3, 0);
  tGrad.addColorStop(0, '#c084fc');
  tGrad.addColorStop(0.55, '#38f8ff');
  tGrad.addColorStop(1, 'rgba(255, 255, 255, 0.55)');
  ctx.fillStyle = tGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-r * 0.55, -r * 1.05, -r * 1.08, -r * 1.05, -r * 1.26, -r * 0.78);
  ctx.quadraticCurveTo(-r * 0.52, 0, -r * 1.26, r * 0.78);
  ctx.bezierCurveTo(-r * 1.08, r * 1.05, -r * 0.55, r * 1.05, 0, 0);
  ctx.fill();
  ctx.restore();

  // Nebula-filled Cosmic Whale body
  const bodyGrad = ctx.createLinearGradient(-r, -r, r, r);
  bodyGrad.addColorStop(0, isRainbow ? `hsl(${(t * 240) % 360}, 95%, 60%)` : '#2e1065');
  bodyGrad.addColorStop(0.45, '#7c3aed');
  bodyGrad.addColorStop(0.85, '#0891b2');
  bodyGrad.addColorStop(1, '#38f8ff');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.25, r * 0.84, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200, 250, 255, 0.78)';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Glowing inner nebula wisp & constellation star map!
  ctx.save();
  ctx.clip();
  const neb = ctx.createRadialGradient(-r * 0.25, -r * 0.1, r * 0.1, -r * 0.1, 0, r * 0.9);
  neb.addColorStop(0, 'rgba(244, 114, 182, 0.55)');
  neb.addColorStop(1, 'rgba(244, 114, 182, 0)');
  ctx.fillStyle = neb;
  ctx.fillRect(-r * 1.3, -r, r * 2.6, r * 2);

  const stars = [[-0.62, -0.18], [-0.22, -0.36], [0.08, 0.12], [-0.34, 0.28], [0.34, -0.24]];
  ctx.strokeStyle = 'rgba(255, 249, 196, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  stars.forEach(([sx, sy], idx) => {
    if (idx === 0) ctx.moveTo(sx * r, sy * r);
    else ctx.lineTo(sx * r, sy * r);
  });
  ctx.stroke();
  stars.forEach(([sx, sy], idx) => {
    drawStarShape(ctx, sx * r, sy * r, 3.8 + (idx % 2) * 2.2, '#fff9c4');
  });
  ctx.restore();

  // Front half of Saturn ring + orbiting tiny moon!
  ctx.save();
  ctx.rotate(-0.28);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.92)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.52, r * 0.34, 0, 0, Math.PI);
  ctx.stroke();
  const moonA = t * 2.4;
  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.arc(Math.cos(moonA) * r * 1.52, Math.sin(moonA) * r * 0.34, r * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawCuteMouth(ctx, r * 0.96, r * 0.18, r * 0.34, mouth, '#1e1b4b');
  drawExpressiveEye(ctx, r * 0.68, -r * 0.16, r * 0.26, '#fde047', eyeInfo);
}

function drawBlackHolePlayer(ctx, r, t, player, chompPulse) {
  // 1. Refined, crisp gravitational lensing glow halo (dramatic without washing out the background!)
  const halo = ctx.createRadialGradient(0, 0, r * 0.72, 0, 0, r * 2.05);
  halo.addColorStop(0, 'rgba(255, 215, 110, 0.88)');
  halo.addColorStop(0.38, 'rgba(249, 115, 22, 0.48)');
  halo.addColorStop(0.7, 'rgba(192, 38, 211, 0.22)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.05, 0, Math.PI * 2);
  ctx.fill();

  // 2. Gargantua-style warped upper & lower gravitational lensing photon arches!
  ctx.save();
  ctx.rotate(-0.22 + Math.sin(t * 1.1) * 0.04);
  const archGrad = ctx.createLinearGradient(0, -r * 1.35, 0, r * 1.35);
  archGrad.addColorStop(0, 'rgba(255, 238, 150, 0.82)');
  archGrad.addColorStop(0.5, 'rgba(249, 115, 22, 0.35)');
  archGrad.addColorStop(1, 'rgba(255, 210, 110, 0.72)');
  ctx.strokeStyle = archGrad;
  ctx.lineWidth = Math.max(4, r * 0.16);
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.18, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.12, Math.PI * 0.12, Math.PI * 0.88);
  ctx.stroke();

  // 3. Back half of blazing swirling accretion disk (behind the Event Horizon!)
  for (let ring = 0; ring < 3; ring++) {
    ctx.strokeStyle = ring === 0 ? 'rgba(255, 242, 160, 0.9)' : ring === 1 ? 'rgba(255, 128, 38, 0.76)' : 'rgba(217, 70, 239, 0.62)';
    ctx.lineWidth = Math.max(3, r * (0.17 - ring * 0.035));
    ctx.beginPath();
    ctx.ellipse(0, 0, r * (2.25 - ring * 0.3), r * (0.64 - ring * 0.08), 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Blazing golden-white photon ring
  ctx.strokeStyle = '#fff6c2';
  ctx.lineWidth = Math.max(4, r * 0.13);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
  ctx.stroke();

  // 5. Deep pitch-black Event Horizon core!
  const coreG = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 0.88);
  coreG.addColorStop(0, '#010006');
  coreG.addColorStop(0.84, '#060214');
  coreG.addColorStop(1, '#24083a');
  ctx.fillStyle = coreG;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
  ctx.fill();

  // 6. Front luminous accretion disk sweeping across the bottom of the event horizon!
  ctx.save();
  ctx.rotate(-0.22 + Math.sin(t * 1.1) * 0.04);
  for (let ring = 0; ring < 3; ring++) {
    ctx.strokeStyle = ring === 0 ? 'rgba(255, 245, 175, 0.95)' : ring === 1 ? 'rgba(255, 138, 42, 0.82)' : 'rgba(217, 70, 239, 0.68)';
    ctx.lineWidth = Math.max(3, r * (0.16 - ring * 0.03));
    ctx.beginPath();
    ctx.ellipse(0, 0, r * (2.25 - ring * 0.3), r * (0.64 - ring * 0.08), 0, 0.06, Math.PI - 0.06);
    ctx.stroke();
  }
  // Swirling plasma knots along the disk!
  for (let i = 0; i < 8; i++) {
    const a = t * 2.8 + (i * Math.PI * 2) / 8;
    const ox = Math.cos(a) * r * (1.52 + (i % 3) * 0.28);
    const oy = Math.sin(a) * r * (0.48 + (i % 2) * 0.1);
    drawStarShape(ctx, ox, oy, 4.5 + (i % 3) * 1.8, i % 2 === 0 ? '#fde047' : '#38f8ff');
  }
  ctx.restore();

  // 7. Adorable expressive glowing star-eyes + vortex grin so 3-year-old Gal always recognizes HIMSELF!
  const lookX = clamp(player.eyeLookX || Math.cos(player.angle), -1, 1) * r * 0.13;
  const lookY = clamp(player.eyeLookY || Math.sin(player.angle), -1, 1) * r * 0.13;
  const eyeScale = 1 + chompPulse * 0.18;

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.ellipse(-r * 0.27 + lookX, -r * 0.14 + lookY, r * 0.16 * eyeScale, r * 0.22 * eyeScale, 0, 0, Math.PI * 2);
  ctx.ellipse(r * 0.27 + lookX, -r * 0.14 + lookY, r * 0.16 * eyeScale, r * 0.22 * eyeScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-r * 0.22 + lookX, -r * 0.2 + lookY, r * 0.065, 0, Math.PI * 2);
  ctx.arc(r * 0.32 + lookX, -r * 0.2 + lookY, r * 0.065, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ff9e3d';
  ctx.lineWidth = Math.max(3.2, r * 0.095);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(lookX, r * 0.14 + lookY, r * (0.24 + chompPulse * 0.12), 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

/**
 * Draw any NPC creature / cosmic object with lush storybook/cosmic shading & crisp affordance!
 */
export function drawNpcCreature(ctx, e, edible, dangerous, t, isTopDown = false) {
  const r = e.radius * (1 + e.puff * 0.38);
  ctx.save();
  ctx.translate(e.x, e.y);

  // Spin wildly if just boinged as a pufferfish!
  if (e.spinTimer > 0) {
    ctx.rotate(e.spinTimer * 14);
  }

  // Crystal-clear visual affordance for Gal (6 crisp warning arcs — avoids setLineDash overhead on every predator!):
  if (dangerous) {
    const pulse = 0.55 + Math.sin(t * 7 + e.id) * 0.25;
    ctx.strokeStyle = `rgba(255, 78, 98, ${0.42 + e.alert * 0.45 * pulse})`;
    ctx.lineWidth = Math.max(2.5, r * 0.07);
    const warnR = r * 1.24;
    ctx.beginPath();
    for (let s = 0; s < 6; s++) {
      const a0 = s * (Math.PI / 3);
      ctx.moveTo(Math.cos(a0) * warnR, Math.sin(a0) * warnR);
      ctx.arc(0, 0, warnR, a0, a0 + 0.65);
    }
    ctx.stroke();

    if (e.alert > 0.35) {
      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath();
      ctx.arc(0, -r * 1.38, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, -r * 1.37);
    }
  } else if (edible && e.vortexPull > 0.12) {
    ctx.strokeStyle = `rgba(255, 224, 102, ${e.vortexPull * 0.72})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.22, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Grounded directional shadow on top-down realms vs soft depth shadow on aquatic/sky realms!
  if (isTopDown) {
    ctx.fillStyle = 'rgba(10, 18, 36, 0.32)';
    ctx.beginPath();
    ctx.ellipse(r * 0.15, r * 0.22, r * 0.94, r * 0.8, 0.15, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(4, 14, 32, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.78, r * 0.78, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Use Pixar illustrated RGBA sprite when mapped & loaded!
  const npcArt = NPC_SPECIES_SPRITE_MAP[e.speciesId];
  if (npcArt && getLoadedSprite(npcArt.key)) {
    const isRadialNpc = RADIAL_NPC_KEYS.has(npcArt.key);
    if (npcArt.topDownRotate) {
      ctx.rotate(e.angle);
    } else if (!isRadialNpc) {
      ctx.scale(e.facing, 1);
    }
    drawIllustratedSprite(ctx, npcArt.key, r * npcArt.scale, t, {
      wobble: npcArt.topDownRotate ? 0.02 : 0.04,
      phase: e.phase,
      isRadial: isRadialNpc,
    });
    ctx.restore();
    return;
  }

  const isRadial = RADIAL_NPC_SHAPES.has(e.shape);
  if (!isRadial) {
    ctx.scale(e.facing, 1);
  }

  const wag = Math.sin(e.phase) * 0.28;
  const [c1, c2, c3] = e.palette;
  const npcEye = {
    lx: clamp((e.eyeLookX || e.facing) * (isRadial ? 1 : e.facing), -1, 1),
    ly: clamp(e.eyeLookY || 0, -1, 1),
    widen: e.scared || 0,
    happy: false,
    blink: false,
  };

  if (drawExtendedNpc(ctx, e, r, t, wag, dangerous, npcEye, { drawExpressiveEye, drawAngryBrow, drawStarShape })) {
    ctx.restore();
    return;
  }

  switch (e.shape) {
    case 'diatom': {
      ctx.rotate(e.phase * 0.25);
      // Soft bioluminescent crystal halo
      const halo = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, r * 1.25);
      halo.addColorStop(0, 'rgba(255, 250, 210, 0.55)');
      halo.addColorStop(1, 'rgba(255, 250, 210, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2);
      ctx.fill();

      const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.08, 0, 0, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, c3);
      g.addColorStop(0.7, c1);
      g.addColorStop(1, c2);
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      // Faceted inner crystal star & specular drop
      const coreG = ctx.createRadialGradient(-r * 0.1, -r * 0.1, 1, 0, 0, r * 0.46);
      coreG.addColorStop(0, '#ffffff');
      coreG.addColorStop(0.55, c2);
      coreG.addColorStop(1, '#047857');
      ctx.fillStyle = coreG;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.26, -r * 0.24, r * 0.22, r * 0.11, -0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'amoeba': {
      const g = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r);
      g.addColorStop(0, c3);
      g.addColorStop(0.55, c1);
      g.addColorStop(1, c2);
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        const rad = r * (0.88 + Math.sin(a * 3 + e.phase) * 0.16);
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = c3;
      ctx.beginPath();
      ctx.arc(r * 0.12, -r * 0.1, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'paramecium':
    case 'shrimp': {
      // Painterly translucent jewel-jelly body with shimmering cilia & glossy rim highlight!
      ctx.strokeStyle = 'rgba(224, 255, 252, 0.72)';
      ctx.lineWidth = 1.6;
      for (let c = -3; c <= 3; c++) {
        const cx = c * r * 0.28;
        const sw = Math.sin(t * 14 + c) * 3;
        ctx.beginPath();
        ctx.moveTo(cx, -r * 0.52); ctx.lineTo(cx - 2, -r * 0.74 + sw);
        ctx.moveTo(cx, r * 0.52); ctx.lineTo(cx - 2, r * 0.74 - sw);
        ctx.stroke();
      }
      const g = ctx.createRadialGradient(r * 0.15, -r * 0.2, r * 0.08, 0, 0, r * 1.15);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.32, c3);
      g.addColorStop(0.72, c1);
      g.addColorStop(1, c2);
      ctx.fillStyle = g;
      ctx.strokeStyle = 'rgba(15, 76, 92, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.15, r * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.12, -r * 0.24, r * 0.56, r * 0.14, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.92, 0);
      ctx.quadraticCurveTo(-r * 1.4, -r * 0.5 + wag * r, -r * 1.6, -r * 0.35 + wag * r);
      ctx.lineTo(-r * 1.6, r * 0.35 + wag * r);
      ctx.closePath();
      ctx.fill();
      drawExpressiveEye(ctx, r * 0.55, -r * 0.1, r * 0.22, '#0f172a', npcEye);
      break;
    }
    case 'flea': {
      const g = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r);
      g.addColorStop(0, c3);
      g.addColorStop(0.45, c1);
      g.addColorStop(1, c2);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.05, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = c2;
      ctx.lineWidth = Math.max(2, r * 0.08);
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(k * r * 0.35, r * 0.55);
        ctx.lineTo(k * r * 0.5, r * 1.12 + Math.sin(e.phase + k) * 4);
        ctx.stroke();
      }
      drawExpressiveEye(ctx, r * 0.45, -r * 0.14, r * 0.24, '#0f172a', npcEye);
      if (dangerous) drawAngryBrow(ctx, r * 0.45, -r * 0.4, r * 0.26);
      break;
    }
    case 'fish_sleek':
    case 'fish_round': {
      const round = e.shape === 'fish_round';
      // Articulated forked translucent tail
      ctx.save();
      ctx.translate(-r * 0.86, 0);
      ctx.rotate(wag * 1.2);
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-r * 0.55, -r * 0.72, -r * 0.82, -r * 0.52);
      ctx.quadraticCurveTo(-r * 0.42, 0, -r * 0.82, r * 0.52);
      ctx.quadraticCurveTo(-r * 0.55, r * 0.72, 0, 0);
      ctx.fill();
      ctx.restore();

      // Translucent dorsal fin
      ctx.fillStyle = c3;
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.moveTo(-r * 0.35, -r * (round ? 0.65 : 0.48));
      ctx.quadraticCurveTo(0, -r * (round ? 1.18 : 0.92), r * 0.36, -r * (round ? 0.62 : 0.45));
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;

      // Sculpted shaded body
      const grad = ctx.createLinearGradient(0, -r * 0.8, 0, r * 0.8);
      grad.addColorStop(0, c1);
      grad.addColorStop(0.7, c2);
      grad.addColorStop(1, c3);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * (round ? 1.06 : 1.24), r * (round ? 0.82 : 0.58), 0, 0, Math.PI * 2);
      ctx.fill();

      // Clipped species markings & top shine
      ctx.save();
      ctx.clip();
      if (e.speciesId === 'clownfish') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-r * 0.52, -r, r * 0.2, r * 2);
        ctx.fillRect(r * 0.02, -r, r * 0.22, r * 2);
      } else if (e.speciesId === 'neon_tetra') {
        ctx.fillStyle = c1;
        ctx.fillRect(-r * 1.2, -r * 0.22, r * 2.4, r * 0.28);
      } else {
        ctx.fillStyle = c3;
        ctx.beginPath();
        ctx.ellipse(-r * 0.05, 0, r * 0.16, r * 0.85, 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.beginPath();
      ctx.ellipse(r * 0.1, -r * 0.36, r * 0.58, r * 0.16, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawExpressiveEye(ctx, r * 0.54, -r * 0.12, r * 0.24, '#0f172a', npcEye);
      break;
    }
    case 'puffer': {
      // Spiky inflatable trampoline puffer!
      ctx.fillStyle = c2;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const spike = r * (1.08 + e.puff * 0.28);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.14) * r * 0.84, Math.sin(a - 0.14) * r * 0.84);
        ctx.lineTo(Math.cos(a) * spike, Math.sin(a) * spike);
        ctx.lineTo(Math.cos(a + 0.14) * r * 0.84, Math.sin(a + 0.14) * r * 0.84);
        ctx.closePath();
        ctx.fill();
      }
      const pG = ctx.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.1, 0, 0, r);
      pG.addColorStop(0, '#fff7cc');
      pG.addColorStop(0.55, c1);
      pG.addColorStop(1, c2);
      ctx.fillStyle = pG;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c3;
      ctx.beginPath();
      ctx.arc(0, r * 0.28, r * 0.66, 0, Math.PI);
      ctx.fill();
      // Rosy puffed cheeks!
      ctx.fillStyle = 'rgba(255, 110, 140, 0.45)';
      ctx.beginPath();
      ctx.arc(r * 0.42, r * 0.12, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      drawExpressiveEye(ctx, r * 0.36, -r * 0.16, r * 0.25, '#0f172a', npcEye);
      if (dangerous && e.puff < 0.4) drawAngryBrow(ctx, r * 0.36, -r * 0.44, r * 0.26);
      break;
    }
    case 'seahorse': {
      const g = ctx.createLinearGradient(0, -r, 0, r);
      g.addColorStop(0, c1);
      g.addColorStop(0.6, c2);
      g.addColorStop(1, c3);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(r * 0.15, -r * 0.42, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      // Cute trumpet snout
      ctx.beginPath();
      ctx.roundRect(r * 0.4, -r * 0.44, r * 0.42, r * 0.18, r * 0.08);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-r * 0.05, r * 0.12, r * 0.38, r * 0.58, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = c2;
      ctx.lineWidth = r * 0.22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-r * 0.05, r * 0.72, r * 0.24, -0.5, Math.PI * 1.2);
      ctx.stroke();
      drawExpressiveEye(ctx, r * 0.28, -r * 0.46, r * 0.18, '#0f172a', npcEye);
      break;
    }
    case 'crab': {
      ctx.strokeStyle = c1;
      ctx.lineWidth = Math.max(3, r * 0.16);
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * r * 0.55, -r * 0.15);
        ctx.quadraticCurveTo(side * r * 0.95, -r * 0.4, side * r * 1.05, -r * 0.72);
        ctx.stroke();
        ctx.fillStyle = c1;
        ctx.beginPath();
        ctx.arc(side * r * 1.05, -r * 0.74, r * 0.26, 0.4, Math.PI * 1.8);
        ctx.fill();
      }
      const g = ctx.createRadialGradient(0, -r * 0.1, r * 0.1, 0, r * 0.05, r);
      g.addColorStop(0, c2);
      g.addColorStop(1, c1);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.08, r * 0.96, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      drawExpressiveEye(ctx, -r * 0.32, -r * 0.48, r * 0.2, '#0f172a', npcEye);
      drawExpressiveEye(ctx, r * 0.32, -r * 0.48, r * 0.2, '#0f172a', npcEye);
      break;
    }
    case 'jelly': {
      // Iridescent translucent multi-tentacle jellyfish!
      const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.45);
      glow.addColorStop(0, 'rgba(255, 112, 224, 0.32)');
      glow.addColorStop(1, 'rgba(255, 112, 224, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineCap = 'round';
      for (let k = -2; k <= 2; k++) {
        ctx.strokeStyle = k % 2 === 0 ? c2 : c1;
        ctx.lineWidth = Math.max(2, r * 0.09);
        ctx.beginPath();
        ctx.moveTo(k * r * 0.24, r * 0.14);
        ctx.bezierCurveTo(
          k * r * 0.32 + Math.sin(e.phase + k) * r * 0.28, r * 0.65,
          k * r * 0.2 - Math.sin(e.phase + k) * r * 0.24, r * 1.05,
          k * r * 0.24 + Math.cos(e.phase + k) * r * 0.16, r * 1.42
        );
        ctx.stroke();
      }
      const pulse = 1 + Math.sin(e.phase) * 0.08;
      const g = ctx.createRadialGradient(-r * 0.2, -r * 0.28, r * 0.1, 0, 0, r * 1.05);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.38, c3);
      g.addColorStop(0.72, c1);
      g.addColorStop(1, c2);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, r * 0.15, r * 0.9 * pulse, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      drawExpressiveEye(ctx, -r * 0.24, -r * 0.12, r * 0.17, '#0f172a', npcEye);
      drawExpressiveEye(ctx, r * 0.24, -r * 0.12, r * 0.17, '#0f172a', npcEye);
      break;
    }
    case 'turtle': {
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.ellipse(r * 0.32, r * 0.56, r * 0.44, r * 0.19, 0.48 + wag, 0, Math.PI * 2);
      ctx.ellipse(-r * 0.46, r * 0.48, r * 0.34, r * 0.16, -0.4 - wag, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r * 0.96, 0, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      const sG = ctx.createRadialGradient(-r * 0.15, -r * 0.25, r * 0.1, 0, -r * 0.05, r * 0.9);
      sG.addColorStop(0, c2);
      sG.addColorStop(0.7, c1);
      sG.addColorStop(1, '#1b4332');
      ctx.fillStyle = sG;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.05, r * 0.88, r * 0.66, 0, 0, Math.PI * 2);
      ctx.fill();
      // Hexagonal shell mosaic
      ctx.strokeStyle = c3;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.05, r * 0.52, r * 0.36, 0, 0, Math.PI * 2);
      ctx.moveTo(0, -r * 0.41); ctx.lineTo(0, r * 0.31);
      ctx.moveTo(-r * 0.52, -r * 0.05); ctx.lineTo(r * 0.52, -r * 0.05);
      ctx.stroke();
      drawExpressiveEye(ctx, r * 1.06, -r * 0.08, r * 0.15, '#0f172a', npcEye);
      break;
    }
    case 'octopus':
    case 'squid': {
      ctx.lineCap = 'round';
      for (let k = -2; k <= 2; k++) {
        ctx.strokeStyle = c1;
        ctx.lineWidth = Math.max(3.5, r * 0.19);
        ctx.beginPath();
        ctx.moveTo(k * r * 0.24, r * 0.28);
        ctx.quadraticCurveTo(k * r * 0.48 + Math.sin(e.phase + k) * r * 0.28, r * 0.9, k * r * 0.36, r * 1.28);
        ctx.stroke();
        // Cute lighter suction dot
        ctx.fillStyle = c3;
        ctx.beginPath();
        ctx.arc(k * r * 0.36 + Math.sin(e.phase + k) * r * 0.12, r * 0.85, r * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
      const oG = ctx.createRadialGradient(-r * 0.2, -r * 0.3, r * 0.1, 0, -r * 0.05, r * 0.85);
      oG.addColorStop(0, c2);
      oG.addColorStop(0.65, c1);
      oG.addColorStop(1, '#4c1d95');
      ctx.fillStyle = oG;
      ctx.beginPath();
      ctx.arc(0, -r * 0.05, r * 0.8, 0, Math.PI * 2);
      ctx.fill();
      drawExpressiveEye(ctx, -r * 0.28, 0, r * 0.21, '#0f172a', npcEye);
      drawExpressiveEye(ctx, r * 0.28, 0, r * 0.21, '#0f172a', npcEye);
      if (dangerous) {
        drawAngryBrow(ctx, -r * 0.28, -r * 0.26, r * 0.24);
        drawAngryBrow(ctx, r * 0.28, -r * 0.26, r * 0.24);
      }
      break;
    }
    case 'shark':
    case 'whale':
    case 'dragon': {
      // Articulated 3-segment curved body & distinct Orca / Storm Dragon / Shark artistry!
      ctx.save();
      ctx.translate(-r * 1.02, 0);
      ctx.rotate(wag * 1.15);
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(r * 0.08, 0);
      ctx.bezierCurveTo(-r * 0.32, -r * 0.82, -r * 0.78, -r * 0.85, -r * 0.92, -r * 0.68);
      ctx.quadraticCurveTo(-r * 0.36, 0, -r * 0.72, r * 0.65);
      ctx.quadraticCurveTo(-r * 0.28, r * 0.4, r * 0.08, 0);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = e.speciesId === 'orca' ? '#0f172a' : c1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.28, -r * 0.52);
      ctx.bezierCurveTo(-r * 0.08, -r * 1.38, r * 0.2, -r * 1.35, r * 0.34, -r * 0.52);
      ctx.closePath();
      ctx.fill();

      const grad = ctx.createLinearGradient(0, -r * 0.75, 0, r * 0.75);
      if (e.speciesId === 'orca') {
        grad.addColorStop(0, '#0f172a');
        grad.addColorStop(0.58, '#1e293b');
        grad.addColorStop(0.68, '#f8fafc');
        grad.addColorStop(1, '#ffffff');
      } else {
        grad.addColorStop(0, c1);
        grad.addColorStop(0.62, c2);
        grad.addColorStop(1, c3);
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(r * 1.32, r * 0.04);
      ctx.bezierCurveTo(r * 0.82, -r * 0.76, -r * 0.25, -r * 0.78, -r * 1.14, 0);
      ctx.bezierCurveTo(-r * 0.25, r * 0.74, r * 0.82, r * 0.76, r * 1.32, r * 0.04);
      ctx.closePath();
      ctx.fill();

      if (e.speciesId === 'orca') {
        // Iconic white Orca eye patch!
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(r * 0.36, -r * 0.26, r * 0.24, r * 0.11, -0.25, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.shape === 'dragon') {
        // Sweeping feathered/translucent storm-dragon wings & golden crest!
        const wingFlap = Math.sin(e.phase * 1.4) * r * 0.28;
        ctx.fillStyle = 'rgba(168, 85, 247, 0.78)';
        ctx.beginPath();
        ctx.moveTo(r * 0.25, -r * 0.35);
        ctx.bezierCurveTo(-r * 0.1, -r * 1.55 + wingFlap, -r * 0.95, -r * 1.35 + wingFlap, -r * 0.75, -r * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = c2;
        ctx.lineWidth = Math.max(3, r * 0.1);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(r * 0.42, -r * 0.52);
        ctx.quadraticCurveTo(r * 0.1, -r * 1.12, -r * 0.45, -r * 0.86);
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(255,255,255,0.26)';
      ctx.beginPath();
      ctx.ellipse(r * 0.12, -r * 0.34, r * 0.58, r * 0.14, -0.06, 0, Math.PI * 2);
      ctx.fill();

      drawExpressiveEye(ctx, r * 0.65, -r * 0.14, r * 0.22, '#0f172a', npcEye);
      if (dangerous) {
        drawAngryBrow(ctx, r * 0.65, -r * 0.4, r * 0.25);
        drawCuteMouth(ctx, r * 0.92, r * 0.22, r * 0.3, 0.7, '#7f1d1d', true);
      }
      break;
    }
    case 'angler': {
      // Bioluminescent dangling lantern casting real soft light!
      const lx = r * 1.28;
      const ly = -r * 0.42 + Math.sin(e.phase * 1.3) * r * 0.1;
      const light = ctx.createRadialGradient(lx, ly, r * 0.08, lx, ly, r * 0.95);
      light.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
      light.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(lx, ly, r * 0.95, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = c3;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(r * 0.3, -r * 0.65);
      ctx.quadraticCurveTo(r * 0.98, -r * 1.38, lx, ly);
      ctx.stroke();
      ctx.fillStyle = '#fff9c4';
      ctx.beginPath();
      ctx.arc(lx, ly, r * 0.2, 0, Math.PI * 2);
      ctx.fill();

      const aG = ctx.createRadialGradient(r * 0.1, -r * 0.2, r * 0.1, 0, 0, r * 1.05);
      aG.addColorStop(0, c2);
      aG.addColorStop(0.6, c1);
      aG.addColorStop(1, '#240046');
      ctx.fillStyle = aG;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.04, r * 0.84, 0, 0, Math.PI * 2);
      ctx.fill();
      drawExpressiveEye(ctx, r * 0.46, -r * 0.2, r * 0.23, '#fef08a', npcEye);
      if (dangerous) {
        drawAngryBrow(ctx, r * 0.46, -r * 0.46, r * 0.26);
        drawCuteMouth(ctx, r * 0.84, r * 0.22, r * 0.34, 0.78, '#3b0764', true);
      }
      break;
    }
    case 'manta': {
      const flap = Math.sin(e.phase) * r * 0.28;
      const mG = ctx.createLinearGradient(0, -r * 1.2, 0, r * 1.2);
      mG.addColorStop(0, c1);
      mG.addColorStop(0.5, c2);
      mG.addColorStop(1, c1);
      ctx.fillStyle = mG;
      ctx.beginPath();
      ctx.moveTo(r * 1.05, 0);
      ctx.quadraticCurveTo(r * 0.12, -r * 1.42 + flap, -r * 0.82, 0);
      ctx.quadraticCurveTo(r * 0.12, r * 1.42 - flap, r * 1.05, 0);
      ctx.fill();
      ctx.strokeStyle = c2;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.78, 0);
      ctx.quadraticCurveTo(-r * 1.25, wag * r * 0.8, -r * 1.72, wag * r);
      ctx.stroke();
      drawExpressiveEye(ctx, r * 0.5, -r * 0.26, r * 0.15, '#0f172a', npcEye);
      drawExpressiveEye(ctx, r * 0.5, r * 0.26, r * 0.15, '#0f172a', npcEye);
      break;
    }
    case 'submarine': {
      const beam = ctx.createLinearGradient(r, 0, r * 2.6, 0);
      beam.addColorStop(0, 'rgba(255, 245, 160, 0.48)');
      beam.addColorStop(1, 'rgba(255, 245, 160, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(r * 0.9, 0);
      ctx.lineTo(r * 2.6, -r * 0.72);
      ctx.lineTo(r * 2.6, r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.roundRect(-r * 0.24, -r * 1.02, r * 0.48, r * 0.55, 6);
      ctx.fill();
      const sG = ctx.createLinearGradient(0, -r * 0.65, 0, r * 0.65);
      sG.addColorStop(0, '#fff3b0');
      sG.addColorStop(0.5, c1);
      sG.addColorStop(1, c2);
      ctx.fillStyle = sG;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.18, r * 0.66, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c3;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(r * 0.45, -r * 0.04, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-r * 0.15, -r * 0.04, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'boat':
    case 'ship': {
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(-r * 1.15, 0);
      ctx.lineTo(r * 1.18, 0);
      ctx.lineTo(r * 0.88, r * 0.52);
      ctx.lineTo(-r * 0.88, r * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = c1;
      if (e.shape === 'boat') {
        ctx.beginPath();
        ctx.moveTo(-r * 0.05, -r * 1.32);
        ctx.quadraticCurveTo(r * 0.75, -r * 0.7, r * 0.88, -r * 0.05);
        ctx.lineTo(-r * 0.05, -r * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = c3;
        ctx.beginPath();
        ctx.moveTo(-r * 0.12, -r * 1.05);
        ctx.lineTo(-r * 0.72, -r * 0.08);
        ctx.lineTo(-r * 0.12, -r * 0.08);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(-r * 0.74, -r * 0.52, r * 1.48, r * 0.52);
        ctx.fillStyle = c3;
        ctx.fillRect(-r * 0.24, -r * 0.94, r * 0.34, r * 0.44);
        ctx.fillStyle = '#38bdf8';
        for (let w = -2; w <= 2; w++) {
          ctx.beginPath();
          ctx.arc(w * r * 0.26, -r * 0.24, r * 0.08, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'balloon': {
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.22, r * 0.52); ctx.lineTo(-r * 0.18, r * 0.82);
      ctx.moveTo(r * 0.22, r * 0.52); ctx.lineTo(r * 0.18, r * 0.82);
      ctx.stroke();
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.roundRect(-r * 0.24, r * 0.78, r * 0.48, r * 0.34, 4);
      ctx.fill();
      const g = ctx.createRadialGradient(-r * 0.24, -r * 0.3, r * 0.1, 0, -r * 0.1, r * 0.9);
      g.addColorStop(0, c2);
      g.addColorStop(0.6, c1);
      g.addColorStop(1, c3);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -r * 0.1, r * 0.84, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.1, r * 0.36, r * 0.82, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'island': {
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.arc(0, r * 0.26, r * 0.98, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = Math.max(4, r * 0.16);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.08);
      ctx.quadraticCurveTo(r * 0.16, -r * 0.62, r * 0.28, -r * 0.94);
      ctx.stroke();
      ctx.fillStyle = c3;
      for (let f = 0; f < 5; f++) {
        const a = -0.8 + f * 0.82;
        ctx.beginPath();
        ctx.ellipse(r * 0.28 + Math.cos(a) * r * 0.4, -r * 0.94 + Math.sin(a) * r * 0.22, r * 0.45, r * 0.14, a, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'ufo': {
      const beamG = ctx.createLinearGradient(0, r * 0.15, 0, r * 1.1);
      beamG.addColorStop(0, 'rgba(56, 248, 255, 0.36)');
      beamG.addColorStop(1, 'rgba(56, 248, 255, 0)');
      ctx.fillStyle = beamG;
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, r * 0.2);
      ctx.lineTo(r * 0.45, r * 0.2);
      ctx.lineTo(r * 0.85, r * 1.1);
      ctx.lineTo(-r * 0.85, r * 1.1);
      ctx.closePath();
      ctx.fill();

      const dG = ctx.createRadialGradient(-r * 0.16, -r * 0.34, r * 0.05, 0, -r * 0.12, r * 0.6);
      dG.addColorStop(0, '#ffffff');
      dG.addColorStop(0.5, c2);
      dG.addColorStop(1, '#0284c7');
      ctx.fillStyle = dG;
      ctx.beginPath();
      ctx.arc(0, -r * 0.12, r * 0.56, Math.PI, 0);
      ctx.fill();

      const mG = ctx.createLinearGradient(0, -r * 0.2, 0, r * 0.36);
      mG.addColorStop(0, '#f1f5f9');
      mG.addColorStop(0.5, c1);
      mG.addColorStop(1, '#334155');
      ctx.fillStyle = mG;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.06, r * 1.18, r * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let l = -2; l <= 2; l++) {
        ctx.fillStyle = (Math.floor(t * 6) + l) % 2 === 0 ? '#fde047' : c3;
        ctx.beginPath();
        ctx.arc(l * r * 0.38, r * 0.08, r * 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'satellite': {
      ctx.rotate(e.phase * 0.2);
      ctx.fillStyle = c2;
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-r * 1.38, -r * 0.34, r * 0.88, r * 0.68);
      ctx.strokeRect(-r * 1.38, -r * 0.34, r * 0.88, r * 0.68);
      ctx.fillRect(r * 0.5, -r * 0.34, r * 0.88, r * 0.68);
      ctx.strokeRect(r * 0.5, -r * 0.34, r * 0.88, r * 0.68);
      ctx.fillStyle = c1;
      ctx.fillRect(-r * 0.42, -r * 0.45, r * 0.84, r * 0.9);
      ctx.fillStyle = c3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'rocket': {
      const fLen = 1.65 + Math.sin(t * 32) * 0.28;
      const flG = ctx.createLinearGradient(-r * 0.9, 0, -r * fLen, 0);
      flG.addColorStop(0, '#fff7cc');
      flG.addColorStop(0.5, '#ff9e00');
      flG.addColorStop(1, 'rgba(255, 60, 0, 0)');
      ctx.fillStyle = flG;
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, -r * 0.26);
      ctx.lineTo(-r * fLen, 0);
      ctx.lineTo(-r * 0.95, r * 0.26);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.38); ctx.lineTo(-r * 1.1, -r * 0.78); ctx.lineTo(-r * 0.92, -r * 0.2); ctx.closePath();
      ctx.moveTo(-r * 0.6, r * 0.38); ctx.lineTo(-r * 1.1, r * 0.78); ctx.lineTo(-r * 0.92, r * 0.2); ctx.closePath();
      ctx.fill();

      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.12, r * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(r * 0.72, -r * 0.36);
      ctx.lineTo(r * 1.35, 0);
      ctx.lineTo(r * 0.72, r * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = c3;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r * 0.22, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'asteroid':
    case 'moon': {
      ctx.rotate(e.phase * 0.15);
      const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.08, 0, 0, r);
      grad.addColorStop(0, c3);
      grad.addColorStop(0.55, c1);
      grad.addColorStop(1, c2);
      ctx.fillStyle = grad;
      ctx.beginPath();
      if (e.shape === 'asteroid') {
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          const rad = r * (0.82 + ((i * 37 + e.id) % 5) * 0.055);
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else {
        ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
      }
      ctx.fill();
      // Distinct shaded craters (separate beginPath per crater — zero stray bridging lines!)
      const craters = [
        [-0.28, -0.2, 0.22],
        [0.3, 0.2, 0.17],
        [-0.1, 0.4, 0.12],
      ];
      for (const [cx, cy, cr] of craters) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.beginPath();
        ctx.arc(cx * r, cy * r, cr * r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx * r, cy * r, cr * r, Math.PI * 0.85, Math.PI * 1.85);
        ctx.stroke();
      }
      break;
    }
    case 'comet': {
      // Dual luminous ion + dust comet tails!
      const tail = ctx.createLinearGradient(0, 0, -r * 2.7, 0);
      tail.addColorStop(0, c1);
      tail.addColorStop(0.45, c2);
      tail.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.68);
      ctx.lineTo(-r * 2.7, -r * 0.15);
      ctx.lineTo(-r * 2.4, r * 0.25);
      ctx.lineTo(0, r * 0.68);
      ctx.closePath();
      ctx.fill();
      const coreG = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 0.95);
      coreG.addColorStop(0, '#ffffff');
      coreG.addColorStop(0.5, c1);
      coreG.addColorStop(1, 'rgba(56,248,255,0)');
      ctx.fillStyle = coreG;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'planet': {
      // Painterly ringed gas giant with atmospheric bands & limb glow!
      ctx.save();
      ctx.rotate(-0.32);
      // Back multi-band ring
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
      ctx.lineWidth = Math.max(5, r * 0.22);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.65, r * 0.44, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = Math.max(2.5, r * 0.08);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.38, r * 0.36, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Atmospheric halo
      const atm = ctx.createRadialGradient(0, 0, r * 0.7, 0, 0, r * 1.15);
      atm.addColorStop(0, 'rgba(253, 224, 71, 0.28)');
      atm.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = atm;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Banded gas giant sphere
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      ctx.clip();
      const g = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.08, 0, 0, r * 1.05);
      g.addColorStop(0, '#fef08a');
      g.addColorStop(0.45, c1);
      g.addColorStop(0.85, '#9a3412');
      g.addColorStop(1, '#431407');
      ctx.fillStyle = g;
      ctx.fillRect(-r, -r, r * 2, r * 2);

      // Swirling atmospheric cloud bands!
      ctx.rotate(-0.32);
      ctx.fillStyle = 'rgba(255, 243, 176, 0.35)';
      ctx.fillRect(-r, -r * 0.44, r * 2, r * 0.16);
      ctx.fillStyle = 'rgba(154, 52, 18, 0.4)';
      ctx.fillRect(-r, -r * 0.12, r * 2, r * 0.18);
      ctx.fillStyle = 'rgba(251, 146, 60, 0.38)';
      ctx.fillRect(-r, r * 0.24, r * 2, r * 0.15);
      // Great Storm Oval!
      ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
      ctx.beginPath();
      ctx.ellipse(r * 0.22, r * 0.14, r * 0.2, r * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Front multi-band ring
      ctx.save();
      ctx.rotate(-0.32);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)';
      ctx.lineWidth = Math.max(5, r * 0.22);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.65, r * 0.44, 0, 0, Math.PI);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
      ctx.lineWidth = Math.max(2.5, r * 0.08);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.38, r * 0.36, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'sun': {
      // Crisp blazing solar corona + animated prominence flare loops!
      const glow = ctx.createRadialGradient(0, 0, r * 0.42, 0, 0, r * 1.35);
      glow.addColorStop(0, '#fffce6');
      glow.addColorStop(0.48, c1);
      glow.addColorStop(0.78, c2);
      glow.addColorStop(1, 'rgba(255, 84, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2);
      ctx.fill();

      // Animated solar prominence arcs
      ctx.strokeStyle = 'rgba(255, 190, 40, 0.78)';
      ctx.lineWidth = Math.max(2.5, r * 0.09);
      for (let f = 0; f < 4; f++) {
        const a = t * 0.5 + (f * Math.PI) / 2;
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.arc(r * 0.76, 0, r * (0.28 + Math.sin(t * 4 + f) * 0.06), -Math.PI * 0.5, Math.PI * 0.5);
        ctx.stroke();
        ctx.restore();
      }

      const coreG = ctx.createRadialGradient(-r * 0.15, -r * 0.15, r * 0.1, 0, 0, r * 0.82);
      coreG.addColorStop(0, '#ffffff');
      coreG.addColorStop(0.55, c3);
      coreG.addColorStop(1, c1);
      ctx.fillStyle = coreG;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'galaxy': {
      // Crisp painterly tilted multi-arm spiral galaxy!
      ctx.rotate(t * 0.75 + e.id);
      ctx.scale(1, 0.68);
      const glow = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 1.32);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.28, '#fde047');
      glow.addColorStop(0.6, c1);
      glow.addColorStop(0.84, c2);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.32, 0, Math.PI * 2);
      ctx.fill();

      for (let arm = 0; arm < 4; arm++) {
        ctx.save();
        ctx.rotate((arm * Math.PI) / 2);
        ctx.strokeStyle = arm % 2 === 0 ? c1 : c2;
        ctx.lineWidth = Math.max(3, r * 0.2);
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let step = 0; step <= 14; step++) {
          const frac = step / 14;
          const ang = frac * 2.5;
          const dist = frac * r * 1.25;
          const sx = Math.cos(ang) * dist;
          const sy = Math.sin(ang) * dist;
          if (step === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        // Sparkling star clusters along arms
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(Math.cos(1.3) * r * 0.68, Math.sin(1.3) * r * 0.68, Math.max(2, r * 0.07), 0, Math.PI * 2);
        ctx.arc(Math.cos(2.1) * r * 1.04, Math.sin(2.1) * r * 1.04, Math.max(1.8, r * 0.06), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    default: {
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

export function drawHelperBuddy(ctx, helper, t) {
  if (!helper) return;
  ctx.save();
  ctx.translate(helper.x, helper.y);

  // Joyful aqua/gold helper aura!
  const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, 52);
  aura.addColorStop(0, 'rgba(94, 242, 255, 0.55)');
  aura.addColorStop(1, 'rgba(94, 242, 255, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.fill();

  const wag = Math.sin(helper.phase) * 0.25;

  if (helper.kind === 'turbo_drone') {
    if (getLoadedSprite('helper_drone')) {
      drawIllustratedSprite(ctx, 'helper_drone', 78, t, { wobble: 0.04, phase: helper.phase, isRadial: true });
      ctx.restore();
      return;
    }
    ctx.scale(helper.facing, 1);
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-22, -16); ctx.lineTo(22, 16); ctx.moveTo(22, -16); ctx.lineTo(-22, 16); ctx.stroke();
    for (const [rx, ry] of [[-22,-16],[22,-16],[-22,16],[22,16]]) {
      ctx.fillStyle = 'rgba(56, 248, 255, 0.32)';
      ctx.strokeStyle = '#38f8ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(rx, ry, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
  } else if (helper.kind === 'star_comet') {
    ctx.scale(helper.facing, 1);
    const tail = ctx.createLinearGradient(0, 0, -58, 0);
    tail.addColorStop(0, '#ffe66d');
    tail.addColorStop(0.5, '#38f8ff');
    tail.addColorStop(1, 'rgba(56,248,255,0)');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(-58, wag * 24);
    ctx.lineTo(0, 14);
    ctx.closePath();
    ctx.fill();
    drawStarShape(ctx, 0, 0, 23, '#ffe66d');
    drawCuteEye(ctx, 5, -3, 5.5);
  } else {
    // Glossy Pixar Baby Dolphin helper sprite!
    ctx.scale(helper.facing, 1);
    if (getLoadedSprite('helper_dolphin')) {
      drawIllustratedSprite(ctx, 'helper_dolphin', 84, t, { wobble: 0.055, phase: helper.phase });
      ctx.restore();
      return;
    }
    const g = ctx.createLinearGradient(0, -16, 0, 16);
    g.addColorStop(0, '#38bdf8');
    g.addColorStop(0.6, '#7dd3fc');
    g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g; ctx.strokeStyle = '#0c4a6e'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    drawCuteEye(ctx, 11, -3, 5.6, '#0369a1');
  }
  ctx.restore();
}

function drawBossReactionOverlay(ctx, boss, r, t) {
  const react = boss.reactionState || 'normal';
  const isBonked = react === 'bonked' || (boss.bonkTimer || 0) > 0;
  const isWindup = react === 'windup' || (boss.windupTimer || 0) > 0;
  const isCharge = react === 'charge' || (boss.chargeTimer || 0) > 0;
  const isDefeated = react === 'defeated';

  if (isWindup) {
    // 1. Kid-friendly clear glowing directional charge chevron path so a 3-year-old easily dodges!
    const dirA = Math.atan2(boss.chargeDirY || 0, boss.chargeDirX || 1);
    const pulse = 0.55 + Math.sin(t * 18) * 0.45;
    ctx.save();
    ctx.rotate(dirA);
    // Soft glowing caution lane stripe
    const laneG = ctx.createLinearGradient(r * 0.8, 0, r * 3.1, 0);
    laneG.addColorStop(0, `rgba(253, 224, 71, ${0.42 + pulse * 0.25})`);
    laneG.addColorStop(1, 'rgba(255, 145, 77, 0.0)');
    ctx.fillStyle = laneG;
    ctx.beginPath();
    ctx.roundRect(r * 0.85, -r * 0.42, r * 2.25, r * 0.84, r * 0.35);
    ctx.fill();

    // 3 bouncing bright animated neon chevrons >>>
    for (let i = 0; i < 3; i++) {
      const shift = ((t * 5.2 + i * 0.33) % 1);
      const cx = r * (1.15 + shift * 1.75);
      const alpha = Math.sin(shift * Math.PI);
      ctx.strokeStyle = `rgba(255, 250, 180, ${0.35 + alpha * 0.65})`;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 14, -22);
      ctx.lineTo(cx + 8, 0);
      ctx.lineTo(cx - 14, 22);
      ctx.stroke();
      ctx.strokeStyle = `rgba(249, 115, 22, ${0.3 + alpha * 0.65})`;
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
    ctx.restore();

    // Playful comic "!" telegraph badge popping above boss!
    const exY = -r * 1.24 - Math.abs(Math.sin(t * 14)) * 10;
    ctx.save();
    ctx.translate(0, exY);
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b91c1c';
    ctx.font = '900 28px "Trebuchet MS", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, 1);
    ctx.restore();
  }

  if (isCharge) {
    // Playful comic speed streaks behind charging boss!
    const dirA = Math.atan2(boss.chargeDirY || 0, boss.chargeDirX || 1);
    ctx.save();
    ctx.rotate(dirA);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let k = -1; k <= 1; k++) {
      const sy = k * r * 0.45;
      const sx = -r * (1.1 + ((t * 12 + k * 0.4) % 0.6));
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 44, sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (isBonked) {
    // 2. Funny unmistakable BONKED cartoon reaction:
    // Comic starburst halo + cartoon bump lump on head + HUGE wide surprised googly eyes & "O" mouth!
    const bonkFrac = Math.min(1, (boss.bonkTimer || 0.7) / Math.max(0.2, boss.bonkDuration || 0.95));
    const jitterX = Math.sin(t * 58) * 3.5;
    const jitterY = Math.cos(t * 52) * 2.5;

    // Comic starburst spikes popping around head
    ctx.save();
    for (let k = 0; k < 6; k++) {
      const sa = t * 5.2 + (k * Math.PI * 2) / 6;
      const dist = r * (1.12 + Math.sin(t * 18 + k) * 0.08);
      drawStarShape(ctx, Math.cos(sa) * dist, Math.sin(sa) * dist * 0.88, 11, k % 2 === 0 ? '#fde047' : '#ff52d9');
    }
    ctx.restore();

    // Silly cartoon pink/red bump lump with radiating pain-spark zigzags on top of boss!
    const lumpY = -r * 0.98 + Math.sin(t * 32) * 3;
    ctx.save();
    ctx.translate(r * 0.16, lumpY);
    ctx.fillStyle = '#fb7185';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 16, 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(254, 205, 211, 0.78)';
    ctx.beginPath();
    ctx.ellipse(-5, -5, 8, 5, -0.25, 0, Math.PI * 2);
    ctx.fill();
    // Little radiating comic bonk lines above the lump
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    for (let s = -1; s <= 1; s++) {
      const a = -Math.PI * 0.5 + s * 0.52;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 22, Math.sin(a) * 19);
      ctx.lineTo(Math.cos(a) * 36, Math.sin(a) * 32);
      ctx.stroke();
    }
    ctx.restore();

    // HUGE unmistakable cartoon wide surprised eyes (O _ O) & funny shocked "O" mouth!
    ctx.save();
    ctx.translate(jitterX, -r * 0.04 + jitterY);
    // Soft tinted face backing so surprised eyes & mouth pop crisp over ANY of the 10 realm boss sprites without double-mouth!
    ctx.fillStyle = 'rgba(24, 14, 52, 0.56)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.1, r * 0.64, r * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    const eyeGap = r * 0.29;
    const eyeR = Math.max(17, r * 0.24);
    for (const side of [-1, 1]) {
      const ex = side * eyeGap;
      const ey = -r * 0.06;
      // Raised shocked cartoon eyebrow!
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, ey - eyeR * 0.62, eyeR * 0.72, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Giant bright white wide-open surprised sclera!
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.ellipse(ex, ey, eyeR, eyeR * 1.12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tiny comical jittering surprised pupil (googly wide-eyed look!)
      const px = ex + Math.sin(t * 42 + side * 2) * 3.2;
      const py = ey + Math.cos(t * 36 + side) * 2.5;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(px, py, eyeR * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px - 2.5, py - 2.5, eyeR * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rosy embarrassed cheeks!
    ctx.fillStyle = 'rgba(255, 105, 180, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.46, r * 0.14, 10, 6.5, 0, 0, Math.PI * 2);
    ctx.ellipse(r * 0.46, r * 0.14, 10, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Silly shocked cartoon "O" mouth!
    const mouthR = (11.5 + bonkFrac * 4.5) * (1 + Math.sin(t * 32) * 0.08);
    ctx.fillStyle = '#7f1d1d';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.27, mouthR * 0.92, mouthR * 1.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cute little pink tongue inside the shocked "O"!
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.27 + mouthR * 0.5, mouthR * 0.54, mouthR * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (isDefeated) {
    // 3. Defeated goofy swirling dizzy stars halo + spinning spiral eyes (@ _ @) + goofy tongue-out grin!
    const haloY = -r * 1.06;
    const orbitRx = r * 0.92;
    const orbitRy = r * 0.30;

    // Glowing swirling elliptical dizzy ribbon above boss's head!
    ctx.save();
    ctx.translate(0, haloY);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.82)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, orbitRx, orbitRy, Math.sin(t * 4) * 0.08, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 82, 217, 0.65)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, orbitRx * 0.74, orbitRy * 0.72, -Math.sin(t * 4) * 0.08, 0, Math.PI * 2);
    ctx.stroke();

    // 5 bright swirling dizzy stars orbiting the halo!
    const starCols = ['#fde047', '#ff52d9', '#38f8ff', '#fde047', '#7bf1a8'];
    for (let k = 0; k < 5; k++) {
      const a = t * 5.5 + (k * Math.PI * 2) / 5;
      const sx = Math.cos(a) * orbitRx;
      const sy = Math.sin(a) * orbitRy;
      const sr = 12 + Math.sin(a) * 3.5;
      drawStarShape(ctx, sx, sy, sr + 2.5, '#ffffff');
      drawStarShape(ctx, sx, sy, sr, starCols[k]);
    }
    ctx.restore();

    // Hilarious cartoon spiral dizzy eyes (@ _ @) + silly tongue-out grin!
    ctx.save();
    ctx.translate(0, -r * 0.06);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 6, r * 0.62, r * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    const eyeGap = r * 0.29;
    const eyeR = Math.max(17, r * 0.23);
    for (const side of [-1, 1]) {
      const ex = side * eyeGap;
      const ey = -r * 0.05;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Animated rotating spiral inside each dizzy eye!
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(t * 7.5 * side);
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let step = 0; step <= 26; step++) {
        const ang = step * 0.42;
        const rad = (step / 26) * (eyeR * 0.76);
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (step === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Silly wavy dizzy smile with goofy pink tongue poking out!
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-20, r * 0.20);
    ctx.quadraticCurveTo(-10, r * 0.28, 0, r * 0.20);
    ctx.quadraticCurveTo(10, r * 0.12, 20, r * 0.22);
    ctx.stroke();

    ctx.fillStyle = '#fb7185';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(9, r * 0.28, 9, 11, 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export function drawBossEncounter(ctx, boss, t) {
  if (!boss) return;
  const r = boss.radius;
  const react = boss.reactionState || 'normal';
  const isBonked = react === 'bonked' || (boss.bonkTimer || 0) > 0;
  const isWindup = react === 'windup' || (boss.windupTimer || 0) > 0;
  const isCharge = react === 'charge' || (boss.chargeTimer || 0) > 0;
  const isDefeated = react === 'defeated';

  // Expressive jelly bump wobble when bonked, playful wiggle-coil during wind-up, woozy tilt when defeated!
  let sx = 1;
  let sy = 1;
  let extraTilt = 0;
  let fadeAlpha = 1;
  if (isDefeated) {
    const frac = boss.maxTimer ? Math.max(0, boss.timer / boss.maxTimer) : 1;
    extraTilt = Math.sin(t * 10) * 0.22;
    sx = 1 + Math.sin(t * 14) * 0.07;
    sy = 1 - Math.sin(t * 14) * 0.07;
    fadeAlpha = frac < 0.25 ? frac / 0.25 : 1;
  } else if (isBonked) {
    const decay = Math.min(1, (boss.bonkTimer || 0.6) / Math.max(0.2, boss.bonkDuration || 0.95));
    const wob = Math.sin(t * 38) * 0.17 * (0.45 + decay * 0.55);
    sx = 1 + wob;
    sy = 1 - wob * 0.9;
    extraTilt = Math.sin(t * 28) * 0.16 * decay;
  } else if (isWindup) {
    const wig = Math.sin(t * 30) * 0.11;
    sx = 0.92 + wig;
    sy = 1.09 - wig;
    extraTilt = Math.sin(t * 36) * 0.13;
  } else if (isCharge) {
    sx = 1.12;
    sy = 0.91;
  } else if (boss.giggleTimer > 0) {
    const bounce = 1 + Math.sin(t * 36) * 0.09;
    sx = bounce;
    sy = 2 - bounce;
  }

  const accent = boss.accentColor || '#ff52d9';
  const orbCol = boss.orbColor || '#ffe66d';

  ctx.save();
  ctx.globalAlpha = fadeAlpha;
  ctx.translate(boss.x, boss.y);

  // Subtle boss spectacle halo ring underneath (turns warm bright gold during wind-up telegraph!)
  drawCachedGlow(
    ctx,
    isWindup ? 'boss_windup_halo' : `boss_halo_${accent}`,
    0,
    0,
    r * (isWindup ? 2.15 : 1.85),
    isWindup
      ? [[0, 'rgba(255, 255, 200, 0.35)'], [0.55, 'rgba(253, 224, 71, 0.36)'], [1, 'rgba(249, 115, 22, 0)']]
      : [[0, 'rgba(255, 255, 255, 0.16)'], [0.55, `${accent}33`], [1, 'rgba(0, 0, 0, 0)']]
  );
  if (isWindup) {
    const ringR = r * (1.28 + Math.sin(t * 22) * 0.1);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.92)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Orbiting 3 kid-friendly glowing weak-point target stars with pulsing bullseye rings!
  for (const orb of (boss.orbs || [])) {
    if (!orb.active) continue;
    const a = orb.angle + boss.phase * 0.9;
    const ox = Math.cos(a) * r * 1.48;
    const oy = Math.sin(a) * r * 1.48;
    const pulse = Math.sin(t * 8 + orb.angle);

    // Glowing energy tether (fast crisp translucent beam — avoids per-frame setLineDash!)
    ctx.strokeStyle = 'rgba(255, 238, 128, 0.58)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ox, oy);
    ctx.stroke();

    // Outer expanding target telegraph ring!
    const ringR = 30 + pulse * 5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(ox, oy, ringR, 0, Math.PI * 2);
    ctx.stroke();

    const orbR = 24 + pulse * 2.5;
    drawCachedGlow(ctx, `boss_orb_${orbCol}`, ox, oy, orbR * 1.3, GLOW_BOSS_ORB);
    ctx.fillStyle = orbCol;
    ctx.beginPath();
    ctx.arc(ox, oy, orbR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(t * 2.4 + orb.angle);
    drawStarShape(ctx, 0, 0, 13, '#ffffff');
    ctx.restore();
  }

  // Soft grounded boss shadow
  ctx.fillStyle = 'rgba(10, 14, 34, 0.36)';
  ctx.beginPath();
  ctx.ellipse(r * 0.14, r * 0.32, r * 1.18, r * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();

  const bossKey = boss.spriteKey || (boss.isSpace ? 'boss_cosmic_kraken' : 'boss_octopus');
  if (getLoadedSprite(bossKey)) {
    ctx.save();
    if (boss.isTopDown) {
      ctx.rotate((boss.angle || 0) + extraTilt);
      ctx.scale(sx, sy);
    } else {
      const flip = (bossKey === 'boss_sky_zeppelin' || bossKey === 'boss_cosmos_dragon') ? (boss.facing || 1) : 1;
      ctx.rotate(extraTilt);
      ctx.scale(flip * sx, sy);
    }
    drawIllustratedSprite(ctx, bossKey, r * 2.75, t, {
      wobble: boss.isTopDown ? 0.025 : 0.045,
      phase: boss.phase,
      isRadial: !boss.isTopDown,
    });
    ctx.restore();

    // Expressive cartoon reaction overlays (wind-up telegraph, bonked surprised eyes/bump, defeated dizzy stars)!
    drawBossReactionOverlay(ctx, boss, r, t);

    // Joyful hit-giggle star burst around boss when a target star is popped!
    if (boss.giggleTimer > 0 && !isBonked && !isDefeated) {
      for (let k = 0; k < 4; k++) {
        const sa = t * 8 + (k * Math.PI) / 2;
        drawStarShape(ctx, Math.cos(sa) * r * 1.05, Math.sin(sa) * r * 0.9, 9, '#ffe66d');
      }
    }
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.rotate(extraTilt);
  ctx.scale(sx, sy);

  // 7 gracefully tapered curving tentacles with glowing suction dots!
  for (let k = -3; k <= 3; k++) {
    const wave = Math.sin(t * 3.8 + k * 0.85);
    const sx = k * 15;
    const sy = r * 0.32;
    const cx1 = k * 28 + wave * 20;
    const cy1 = r * 0.92;
    const tx = k * 34 - wave * 18;
    const ty = r * 1.56;

    ctx.fillStyle = boss.isSpace ? '#a855f7' : '#d946ef';
    ctx.beginPath();
    ctx.moveTo(sx - 8, sy);
    ctx.quadraticCurveTo(cx1 - 6, cy1, tx, ty);
    ctx.quadraticCurveTo(cx1 + 6, cy1, sx + 8, sy);
    ctx.closePath();
    ctx.fill();

    // Glowing cyan/pink suction dots along tentacle!
    ctx.fillStyle = 'rgba(255, 224, 248, 0.72)';
    for (let d = 1; d <= 3; d++) {
      const u = d * 0.24;
      const inv = 1 - u;
      const dx = inv * inv * sx + 2 * inv * u * cx1 + u * u * tx;
      const dy = inv * inv * sy + 2 * inv * u * cy1 + u * u * ty;
      ctx.beginPath();
      ctx.arc(dx, dy, 4.2 - d * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sculpted giant Octopus / Nebula Kraken head!
  const bg = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.12, 0, 0, r * 1.05);
  if (boss.isSpace) {
    bg.addColorStop(0, '#f0abfc');
    bg.addColorStop(0.55, '#9333ea');
    bg.addColorStop(1, '#3b0764');
  } else {
    bg.addColorStop(0, '#ff8fab');
    bg.addColorStop(0.55, '#d946ef');
    bg.addColorStop(1, '#701a75');
  }
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Royal golden crown on top!
  ctx.save();
  ctx.translate(0, -r * 0.86);
  drawPlayerHat(ctx, 'crown', r * 0.52, t);
  ctx.restore();

  // Expressive giggling face!
  drawCuteEye(ctx, -r * 0.3, -r * 0.05, r * 0.2);
  drawCuteEye(ctx, r * 0.3, -r * 0.05, r * 0.2);
  ctx.fillStyle = 'rgba(255, 110, 160, 0.55)';
  ctx.beginPath();
  ctx.arc(-r * 0.44, r * 0.16, r * 0.12, 0, Math.PI * 2);
  ctx.arc(r * 0.44, r * 0.16, r * 0.12, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, r * 0.2, r * (boss.giggleTimer > 0 ? 0.24 : 0.16), 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();

  ctx.restore();

  // Expressive cartoon reaction overlays on fallback boss too!
  drawBossReactionOverlay(ctx, boss, r, t);

  ctx.restore();
}

export function drawSpecialItem(ctx, sp, t) {
  const pulse = 1 + Math.sin(t * 6 + sp.phase) * 0.1;
  const r = sp.radius * pulse;
  ctx.save();
  ctx.translate(sp.x, sp.y);

  if (sp.type === 'airborne_star') {
    // Gleaming bonus airborne star hovering visibly above a Wheels Mega-Jump Ramp flight arc!
    const airH = sp.airHeight ?? 0.85;
    const lift = 18 + airH * 22 + Math.sin(t * 7 + sp.phase) * 5;
    // Soft grounded shadow oval on the road directly below the airborne star
    ctx.fillStyle = 'rgba(10, 18, 36, 0.34)';
    ctx.beginPath();
    ctx.ellipse(2, 16, r * 0.72, r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -lift);
    drawCachedGlow(
      ctx,
      'airborne_star_glow',
      0,
      0,
      r * 1.9,
      [[0, 'rgba(255, 251, 210, 0.92)'], [0.48, 'rgba(253, 224, 71, 0.52)'], [1, 'rgba(56, 248, 255, 0)']]
    );
    ctx.save();
    ctx.rotate(t * 2.8 + sp.phase);
    drawStarShape(ctx, 0, 0, r * 1.18, '#ffffff');
    drawStarShape(ctx, 0, 0, r * 0.96, '#fde047');
    drawStarShape(ctx, 0, 0, r * 0.52, '#fffbeb');
    ctx.restore();
    // Cute tiny orbiting rainbow sparkle dots
    const dotCols = ['#ff595e', '#38f8ff', '#ff52d9'];
    for (let d = 0; d < 3; d++) {
      const da = t * 5 + (d * Math.PI * 2) / 3;
      ctx.fillStyle = dotCols[d];
      ctx.beginPath();
      ctx.arc(Math.cos(da) * r * 1.15, Math.sin(da) * r * 1.15, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sp.type === 'bonus_pearl') {
    const glow = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 1.85);
    glow.addColorStop(0, 'rgba(255, 251, 210, 0.95)');
    glow.addColorStop(0.5, 'rgba(253, 224, 71, 0.55)');
    glow.addColorStop(1, 'rgba(56, 248, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.85, 0, Math.PI * 2);
    ctx.fill();

    const pg = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.08, 0, 0, r);
    pg.addColorStop(0, '#ffffff');
    pg.addColorStop(0.45, '#fef08a');
    pg.addColorStop(0.85, '#f59e0b');
    pg.addColorStop(1, '#d97706');
    ctx.fillStyle = pg;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.32, -r * 0.32, r * 0.28, r * 0.14, -0.65, 0, Math.PI * 2);
    ctx.fill();
  } else if (sp.type === 'pinata_star') {
    const hue = (sp.hue + t * 180) % 360;
    const glow = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 1.75);
    glow.addColorStop(0, `hsla(${hue}, 100%, 75%, 0.85)`);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(t * 3.0 + sp.phase);
    drawStarShape(ctx, 0, 0, r * 1.08, `hsl(${hue}, 98%, 62%)`);
    drawStarShape(ctx, 0, 0, r * 0.56, '#fffbeb');
  } else if (sp.type === 'pearl_bubble' || sp.type === 'frenzy_bubble') {
    const hue = sp.type === 'pearl_bubble' ? (t * 140) % 360 : sp.hue;
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.45, `hsla(${hue}, 95%, 72%, 0.48)`);
    g.addColorStop(0.88, `hsla(${(hue + 70) % 360}, 95%, 65%, 0.78)`);
    g.addColorStop(1, 'rgba(255,255,255,0.95)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    drawStarShape(ctx, 0, 0, r * 0.44, '#ffe66d');
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.36, -r * 0.36, r * 0.22, r * 0.11, -0.7, 0, Math.PI * 2);
    ctx.fill();
  } else if (sp.type === 'rainbow_star') {
    const hue = (t * 220) % 360;
    const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.85);
    glow.addColorStop(0, `hsla(${hue}, 100%, 75%, 0.88)`);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(t * 2.2);
    drawStarShape(ctx, 0, 0, r * 1.08, `hsl(${hue}, 100%, 64%)`);
    drawStarShape(ctx, 0, 0, r * 0.55, '#ffffff');
  } else if (sp.type === 'vortex_portal') {
    ctx.rotate(t * 3.4);
    for (let k = 0; k < 3; k++) {
      ctx.strokeStyle = k === 0 ? '#d946ef' : k === 1 ? '#38f8ff' : '#fde047';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * (1.18 - k * 0.28), k * 1.2, k * 1.2 + Math.PI * 1.38);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (sp.type === 'comet_beacon' || sp.type === 'comet_ring') {
    // Glowing surfable Comet Ring / Beacon!
    const tail = ctx.createLinearGradient(0, 0, r * 2.6, -r * 0.8);
    tail.addColorStop(0, 'rgba(56, 248, 255, 0.8)');
    tail.addColorStop(0.5, 'rgba(255, 230, 109, 0.45)');
    tail.addColorStop(1, 'rgba(56, 248, 255, 0)');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.72);
    ctx.lineTo(r * 2.6, -r * 0.75);
    ctx.lineTo(0, r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#38f8ff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.92, r * 0.54, -0.45, 0, Math.PI * 2);
    ctx.stroke();
    drawStarShape(ctx, 0, 0, r * 0.56, '#ffe66d');
  } else if (sp.type === 'supernova_orb' || sp.type === 'supernova_node') {
    const glow = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 1.9);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.4, 'rgba(255, 190, 40, 0.9)');
    glow.addColorStop(0.75, 'rgba(255, 82, 217, 0.45)');
    glow.addColorStop(1, 'rgba(255, 82, 217, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(-t * 2.6);
    drawStarShape(ctx, 0, 0, r * 1.05, '#ff9e00');
    drawStarShape(ctx, 0, 0, r * 0.62, '#fff9c4');
  } else if (sp.type === 'helper_orb') {
    const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 1.15);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.55, 'rgba(56, 248, 255, 0.52)');
    g.addColorStop(1, 'rgba(123, 241, 168, 0.85)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Heart-star emblem inside
    drawStarShape(ctx, 0, 0, r * 0.52, '#7bf1a8');
  } else if (sp.type === 'treasure_chest') {
    // Ornate Pixar Sunken Golden Treasure Chest!
    const bounce = sp.hitCooldown > 0 ? 1.2 : 1;
    ctx.scale(bounce, 2 - bounce);
    ctx.fillStyle = 'rgba(12, 18, 36, 0.34)';
    ctx.beginPath();
    ctx.ellipse(r * 0.14, r * 0.42, r * 1.0, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.75);
    glow.addColorStop(0, 'rgba(255, 224, 90, 0.78)');
    glow.addColorStop(1, 'rgba(255, 214, 102, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2);
    ctx.fill();

    if (!drawIllustratedSprite(ctx, 'treasure_chest', r * 2.35, t, { wobble: 0.03, phase: sp.phase, isRadial: true })) {
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-r * 0.88, -r * 0.05, r * 1.76, r * 0.82, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.12, r * 0.88, r * 0.56, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 3 gem pip dots above showing boops remaining!
    for (let h = 0; h < sp.hp; h++) {
      drawStarShape(ctx, (h - (sp.hp - 1) * 0.5) * 18, -r * 1.22, 7.5, '#ffe66d');
    }
    // Orbiting golden shimmer glints so hidden treasure chests beckon warmly!
    for (let k = 0; k < 3; k++) {
      const a = t * 2.6 + (k * Math.PI * 2) / 3;
      drawStarShape(ctx, Math.cos(a) * r * 1.38, Math.sin(a) * r * 0.95 - r * 0.1, 6.2, k % 2 === 0 ? '#fffbeb' : '#fde047');
    }
  } else if (sp.type === 'surprise_egg') {
    // Glossy Realm-Themed Surprise Egg with playful wobble, painted patterns & sparkle halo!
    const EGG_PALETTES = {
      micro:      { base: '#2dd4bf', shade: '#0f766e', stripe: '#fde047', dots: '#ffffff' },
      reef:       { base: '#38bdf8', shade: '#0369a1', stripe: '#ff9642', dots: '#fef08a' },
      livingroom: { base: '#fbbf24', shade: '#b45309', stripe: '#f472b6', dots: '#38f8ff' },
      ice:        { base: '#7dd3fc', shade: '#0284c7', stripe: '#ffffff', dots: '#e0f2fe' },
      wheels:     { base: '#ef4444', shade: '#991b1b', stripe: '#fde047', dots: '#ffffff' },
      kitchen:    { base: '#f472b6', shade: '#be185d', stripe: '#fde047', dots: '#7bf1a8' },
      world:      { base: '#34d399', shade: '#047857', stripe: '#fde047', dots: '#38bdf8' },
      sky:        { base: '#fb923c', shade: '#c2410c', stripe: '#fef08a', dots: '#7dd3fc' },
      cosmos:     { base: '#a855f7', shade: '#4c1d95', stripe: '#38f8ff', dots: '#fde047' },
      multiverse: { base: '#ec4899', shade: '#701a75', stripe: '#fde047', dots: '#38f8ff' },
    };
    const pal = EGG_PALETTES[sp.realmId] || EGG_PALETTES.reef;
    const hop = Math.abs(Math.sin(t * 4.2 + sp.phase));
    const wob = Math.sin(t * 7.5 + sp.phase) * 0.14;
    ctx.translate(0, -hop * 6);
    ctx.rotate(wob);

    // Soft glowing treasure halo
    const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.9);
    glow.addColorStop(0, 'rgba(255, 236, 130, 0.85)');
    glow.addColorStop(0.55, 'rgba(255, 121, 198, 0.34)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2); ctx.fill();

    // Soft ground shadow
    ctx.fillStyle = 'rgba(12, 18, 36, 0.28)';
    ctx.beginPath(); ctx.ellipse(0, r * 0.92 + hop * 4, r * 0.72, r * 0.24, 0, 0, Math.PI * 2); ctx.fill();

    // Glossy 3D oval egg shell silhouette
    const eg = ctx.createRadialGradient(-r * 0.28, -r * 0.36, r * 0.12, 0, 0, r * 1.18);
    eg.addColorStop(0, '#fffbeb');
    eg.addColorStop(0.32, pal.base);
    eg.addColorStop(1, pal.shade);
    ctx.fillStyle = eg;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.02);
    ctx.bezierCurveTo(r * 0.72, -r * 0.98, r * 0.95, -r * 0.05, r * 0.82, r * 0.56);
    ctx.bezierCurveTo(r * 0.68, r * 1.02, -r * 0.68, r * 1.02, -r * 0.82, r * 0.56);
    ctx.bezierCurveTo(-r * 0.95, -r * 0.05, -r * 0.72, -r * 0.98, 0, -r * 1.02);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cheerful zigzag ribbon band across the middle
    ctx.strokeStyle = pal.stripe;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.74, r * 0.08);
    ctx.lineTo(-r * 0.44, -r * 0.16);
    ctx.lineTo(-r * 0.15, r * 0.14);
    ctx.lineTo(r * 0.15, -r * 0.16);
    ctx.lineTo(r * 0.44, r * 0.14);
    ctx.lineTo(r * 0.74, -r * 0.08);
    ctx.stroke();

    // Painted polka dots & specular candy highlight!
    ctx.fillStyle = pal.dots;
    for (const [dx, dy, dr] of [[-0.32, -0.46, 0.12], [0.3, -0.42, 0.11], [-0.36, 0.52, 0.12], [0.34, 0.48, 0.13], [0, 0.62, 0.1]]) {
      ctx.beginPath(); ctx.arc(dx * r, dy * r, dr * r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath(); ctx.ellipse(-r * 0.28, -r * 0.52, r * 0.14, r * 0.28, -0.35, 0, Math.PI * 2); ctx.fill();

    // Orbiting surprise sparkles!
    for (let k = 0; k < 3; k++) {
      const a = t * 3.1 + (k * Math.PI * 2) / 3;
      drawStarShape(ctx, Math.cos(a) * r * 1.32, Math.sin(a) * r * 1.15, 6.8, k === 0 ? '#fde047' : k === 1 ? '#38f8ff' : '#ff79c6');
    }
  } else if (sp.type === 'treasure_snack') {
    // Joyful bite-sized snacks showered from Treasure Chests & Surprise Eggs!
    const bob = Math.sin(t * 7 + sp.phase) * 0.14;
    ctx.rotate(bob);
    const glowCol = sp.snackKind === 'cupcake' ? 'rgba(255, 121, 198, 0.65)' : sp.snackKind === 'gem_candy' ? 'rgba(56, 248, 255, 0.68)' : 'rgba(253, 224, 71, 0.72)';
    const g = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 1.45);
    g.addColorStop(0, glowCol); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2); ctx.fill();

    if (sp.snackKind === 'cupcake') {
      // Frosted sprinkle mini-cupcake!
      ctx.fillStyle = '#f59e0b'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-r * 0.58, r * 0.12); ctx.lineTo(-r * 0.42, r * 0.76); ctx.lineTo(r * 0.42, r * 0.76); ctx.lineTo(r * 0.58, r * 0.12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff79c6';
      ctx.beginPath(); ctx.arc(0, r * 0.05, r * 0.66, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(-r * 0.22, -r * 0.22, r * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38f8ff'; ctx.beginPath(); ctx.arc(r * 0.24, -r * 0.16, r * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(0, -r * 0.62, r * 0.2, 0, Math.PI * 2); ctx.fill();
    } else if (sp.snackKind === 'gem_candy') {
      // Gleaming turquoise diamond gem-candy!
      ctx.fillStyle = '#38f8ff'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(0, -r * 0.84); ctx.lineTo(r * 0.78, 0); ctx.lineTo(0, r * 0.84); ctx.lineTo(-r * 0.78, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath(); ctx.moveTo(0, -r * 0.52); ctx.lineTo(r * 0.34, 0); ctx.lineTo(0, r * 0.18); ctx.lineTo(-r * 0.34, 0); ctx.closePath(); ctx.fill();
    } else if (sp.snackKind === 'rainbow_berry') {
      // Sweet glowing ruby star-berry!
      ctx.fillStyle = '#ff4d6d'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, r * 0.1, r * 0.68, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.ellipse(-r * 0.26, -r * 0.56, r * 0.28, r * 0.14, -0.4, 0, Math.PI * 2); ctx.ellipse(r * 0.26, -r * 0.56, r * 0.28, r * 0.14, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(-r * 0.22, r * 0.12, r * 0.1, 0, Math.PI * 2); ctx.arc(r * 0.22, r * 0.2, r * 0.1, 0, Math.PI * 2); ctx.arc(0, -r * 0.1, r * 0.1, 0, Math.PI * 2); ctx.fill();
    } else if (sp.snackKind === 'golden_cracker') {
      // Cute golden fish-cracker treat!
      ctx.fillStyle = '#fbbf24'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-r * 0.42, 0); ctx.lineTo(-r * 0.86, -r * 0.44); ctx.lineTo(-r * 0.86, r * 0.44); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(r * 0.14, 0, r * 0.66, r * 0.44, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.arc(r * 0.44, -r * 0.08, r * 0.1, 0, Math.PI * 2); ctx.fill();
    } else {
      // Golden glazed star-cookie!
      drawStarShape(ctx, 0, 0, r * 0.88, '#fde047');
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (sp.type === 'treasure_clam') {
    const bounce = sp.hitCooldown > 0 ? 1.2 : 1;
    ctx.scale(bounce, 2 - bounce);
    const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.55);
    glow.addColorStop(0, 'rgba(255, 214, 102, 0.72)');
    glow.addColorStop(1, 'rgba(255, 214, 102, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
    ctx.fill();
    if (!drawIllustratedSprite(ctx, 'treasure_clam', r * 2.25, t, { wobble: 0.03, phase: sp.phase, isRadial: true })) {
      ctx.fillStyle = '#ff8fab';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.95, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe66d';
      ctx.beginPath();
      ctx.arc(0, r * 0.08, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let h = 0; h < sp.hp; h++) {
      drawStarShape(ctx, (h - (sp.hp - 1) * 0.5) * 16, -r * 1.28, 6.5, '#ffe66d');
    }
  } else if (sp.type === 'disco_ball') {
    // Hilarious Googly-Eyed Rainbow Mirror Disco Ball!
    const hue = (t * 240) % 360;
    const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.9);
    glow.addColorStop(0, `hsla(${hue}, 100%, 75%, 0.82)`);
    glow.addColorStop(0.55, `hsla(${(hue + 110) % 360}, 100%, 62%, 0.34)`);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2); ctx.fill();

    // Hanging silver cord
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -r * 1.45); ctx.lineTo(0, -r * 0.95); ctx.stroke();

    // Sparkling faceted mirror sphere
    const dg = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.1, 0, 0, r);
    dg.addColorStop(0, '#ffffff'); dg.addColorStop(0.55, '#cbd5e1'); dg.addColorStop(1, '#475569');
    ctx.fillStyle = dg; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Shimmering colored disco mirror facets
    const tileCols = ['#ff52d9', '#38f8ff', '#fde047', '#ffffff', '#a855f7'];
    for (let row = -2; row <= 2; row++) {
      for (let col = -2; col <= 2; col++) {
        const tx = col * r * 0.3 + Math.sin(t * 4 + row) * 2;
        const ty = row * r * 0.3;
        if (tx * tx + ty * ty > (r * 0.78) ** 2) continue;
        ctx.fillStyle = tileCols[(Math.abs(row * 3 + col * 2 + Math.floor(t * 6))) % tileCols.length];
        ctx.globalAlpha = 0.72;
        ctx.fillRect(tx - r * 0.1, ty - r * 0.1, r * 0.2, r * 0.2);
      }
    }
    ctx.globalAlpha = 1;
    // Giant goofy bouncing cartoon eyes & party smile!
    drawExpressiveEye(ctx, -r * 0.28, -r * 0.08, r * 0.24, '#0f172a', { lx: Math.sin(t * 5) * 0.5, ly: 0, widen: 0.2 });
    drawExpressiveEye(ctx, r * 0.28, -r * 0.08, r * 0.24, '#0f172a', { lx: Math.sin(t * 5) * 0.5, ly: 0, widen: 0.2 });
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, r * 0.2, r * 0.24, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
  } else if (sp.type === 'mystery_box') {
    // Wobbling Polka-Dot Surprise Gift Present with bouncy golden ribbon bow & '?'!
    const wob = Math.sin(t * 8 + sp.phase) * 0.14;
    ctx.rotate(wob);
    const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.75);
    glow.addColorStop(0, 'rgba(255, 82, 217, 0.68)');
    glow.addColorStop(0.6, 'rgba(253, 224, 71, 0.32)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2); ctx.fill();

    // Gift box base
    const bxG = ctx.createLinearGradient(-r, -r, r, r);
    bxG.addColorStop(0, '#f472b6'); bxG.addColorStop(1, '#be185d');
    ctx.fillStyle = bxG; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-r * 0.84, -r * 0.68, r * 1.68, r * 1.48, 14); ctx.fill(); ctx.stroke();
    // Cute polka dots
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    for (const [dx, dy] of [[-0.5, -0.32], [0.5, -0.32], [-0.5, 0.42], [0.5, 0.42]]) {
      ctx.beginPath(); ctx.arc(dx * r, dy * r, r * 0.14, 0, Math.PI * 2); ctx.fill();
    }
    // Golden ribbon cross & bouncy bow loops on top!
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-r * 0.16, -r * 0.68, r * 0.32, r * 1.48);
    ctx.fillRect(-r * 0.84, -r * 0.14, r * 1.68, r * 0.3);
    ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(-r * 0.34, -r * 0.84, r * 0.32, r * 0.2, -0.35, 0, Math.PI * 2);
    ctx.ellipse(r * 0.34, -r * 0.84, r * 0.32, r * 0.2, 0.35, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // Crisp '?' emblem
    ctx.font = `900 ${Math.round(r * 0.92)}px "Trebuchet MS", system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = '#701a75';
    ctx.strokeText('?', 0, r * 0.08);
    ctx.fillStyle = '#fffbeb';
    ctx.fillText('?', 0, r * 0.08);
  } else if (sp.type === 'parade_duck') {
    // Squeaky Golden Rubber Duck Conga Parade star!
    const bob = Math.sin(t * 10 + sp.phase) * 0.12;
    ctx.rotate(bob);
    const glow = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.45);
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.65)'); glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2); ctx.fill();
    if (!drawIllustratedSprite(ctx, 'rubber_duck', r * 2.35, t, { wobble: 0.06, phase: sp.phase })) {
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2); ctx.fill();
    }
    // Tiny sparkle party crown above each parade duck!
    drawStarShape(ctx, 0, -r * 1.02, r * 0.36, '#fde047');
  } else if (sp.type === 'mega_chomp_orb') {
    // Glowing Rainbow Star-Mushroom Giant Mega-Chomp Power-Up!
    const hue = (t * 240) % 360;
    const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 2.05);
    glow.addColorStop(0, `hsla(${hue}, 100%, 75%, 0.9)`);
    glow.addColorStop(0.55, `hsla(${(hue + 115) % 360}, 100%, 62%, 0.42)`);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, r * 2.05, 0, Math.PI * 2); ctx.fill();

    // Orbiting mini rainbow stars!
    for (let k = 0; k < 4; k++) {
      const a = t * 4.2 + (k * Math.PI) / 2;
      drawStarShape(ctx, Math.cos(a) * r * 1.32, Math.sin(a) * r * 1.32, r * 0.3, `hsl(${(hue + k * 90) % 360}, 100%, 70%)`);
    }

    // Plump smiling cream mushroom stem
    const stemG = ctx.createLinearGradient(-r * 0.5, 0, r * 0.5, r);
    stemG.addColorStop(0, '#fffbeb'); stemG.addColorStop(1, '#fde68a');
    ctx.fillStyle = stemG; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-r * 0.48, -r * 0.05, r * 0.96, r * 0.94, r * 0.34);
    ctx.fill(); ctx.stroke();

    // Vibrant rainbow-glowing mushroom cap!
    const capG = ctx.createRadialGradient(-r * 0.25, -r * 0.55, r * 0.1, 0, -r * 0.2, r * 1.05);
    capG.addColorStop(0, '#ff8fab');
    capG.addColorStop(0.45, `hsl(${hue}, 96%, 58%)`);
    capG.addColorStop(1, `hsl(${(hue + 55) % 360}, 92%, 44%)`);
    ctx.fillStyle = capG; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, r * 0.06, r * 0.96, Math.PI, 0);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Glowing rainbow star-spots on the mushroom cap!
    drawStarShape(ctx, -r * 0.42, -r * 0.36, r * 0.22, '#fde047');
    drawStarShape(ctx, r * 0.42, -r * 0.34, r * 0.2, '#38f8ff');
    drawStarShape(ctx, 0, -r * 0.62, r * 0.22, '#ffffff');

    // Adorable cartoon eyes & cheeky grin on the stem!
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-r * 0.18, r * 0.34, r * 0.1, 0, Math.PI * 2);
    ctx.arc(r * 0.18, r * 0.34, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-r * 0.15, r * 0.31, r * 0.038, 0, Math.PI * 2);
    ctx.arc(r * 0.21, r * 0.31, r * 0.038, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#be123c'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, r * 0.5, r * 0.16, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
  } else if (sp.type === 'rainbow_popsicle') {
    // Delicious Rainbow Striped Ice-Cream Popsicle!
    ctx.rotate(Math.sin(t * 5 + sp.phase) * 0.22 - 0.25);
    const glow = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 1.65);
    glow.addColorStop(0, 'rgba(255, 121, 198, 0.7)'); glow.addColorStop(1, 'rgba(56, 248, 255, 0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2); ctx.fill();
    // Wooden stick
    ctx.fillStyle = '#fde68a'; ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-r * 0.18, r * 0.42, r * 0.36, r * 0.72, 5); ctx.fill(); ctx.stroke();
    // Rainbow frozen popsicle body clipped cleanly
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-r * 0.58, -r * 0.95, r * 1.16, r * 1.48, [r * 0.54, r * 0.54, 8, 8]);
    ctx.clip();
    const bands = ['#ff595e', '#ffca3a', '#4ade80', '#38bdf8', '#c084fc'];
    bands.forEach((col, idx) => {
      ctx.fillStyle = col;
      ctx.fillRect(-r * 0.6, -r * 0.96 + idx * (r * 0.31), r * 1.2, r * 0.33);
    });
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.roundRect(-r * 0.36, -r * 0.78, r * 0.2, r * 1.1, 6); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.roundRect(-r * 0.58, -r * 0.95, r * 1.16, r * 1.48, [r * 0.54, r * 0.54, 8, 8]); ctx.stroke();
  } else if (sp.type === 'golden_seasoning') {
    // Sparkling Golden Spice Seasoning Star Treat!
    const glow = ctx.createRadialGradient(0, 0, r * 0.12, 0, 0, r * 1.75);
    glow.addColorStop(0, 'rgba(255, 250, 185, 0.95)');
    glow.addColorStop(0.55, 'rgba(245, 158, 11, 0.55)');
    glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(t * 2.8 + sp.phase);
    drawStarShape(ctx, 0, 0, r * 1.05, '#f59e0b');
    drawStarShape(ctx, 0, 0, r * 0.68, '#fef08a');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2); ctx.fill();
  } else if (sp.type === 'star_candy') {
    // Glowing Cosmic Wrapped Star-Candy!
    const hue = (sp.hue + t * 180) % 360;
    const glow = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 1.85);
    glow.addColorStop(0, `hsla(${hue}, 100%, 75%, 0.85)`); glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, r * 1.85, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(Math.sin(t * 4 + sp.phase) * 0.25);
    // Candy wrapper twist ends
    ctx.fillStyle = `hsl(${(hue + 90) % 360}, 95%, 66%)`;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, 0); ctx.lineTo(-r * 1.15, -r * 0.48); ctx.lineTo(-r * 1.15, r * 0.48); ctx.closePath();
    ctx.moveTo(r * 0.62, 0); ctx.lineTo(r * 1.15, -r * 0.48); ctx.lineTo(r * 1.15, r * 0.48); ctx.closePath();
    ctx.fill(); ctx.stroke();
    drawStarShape(ctx, 0, 0, r * 0.92, `hsl(${hue}, 100%, 62%)`);
    drawStarShape(ctx, 0, 0, r * 0.48, '#fffbeb');
  }

  ctx.restore();
}

/**
 * Draws the 3 Unforgettable Mid-Realm Random Encounters (100% Visual, Icon-Driven!):
 *  1. Runaway Ice Cream Truck (Wheels Realm)
 *  2. Sneezy Pepper Cloud (Kitchen Realm)
 *  3. Cosmic Meteor Piñata (Star Ocean / Multiverse Realms)
 */
export function drawRealmEncounter(ctx, enc, t) {
  if (!enc) return;
  ctx.save();
  ctx.translate(enc.x, enc.y);

  if (enc.kind === 'ice_cream_truck') {
    // ADORABLE BIRD'S-EYE TOP-DOWN RUNAWAY ICE CREAM TRUCK (blends seamlessly with top-down roundabout & trucks!)
    const driveAngle = Math.atan2(enc.vy || 0, enc.vx || 1);
    const bounce = Math.sin(t * 18) * 1.8;
    const r = enc.radius;
    const bodyL = r * 2.28; // length along forward +x axis
    const bodyW = r * 1.24; // width along y axis

    // Cheerful pastel rainbow underglow aura
    const aura = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r * 1.85);
    aura.addColorStop(0, 'rgba(255, 168, 226, 0.38)');
    aura.addColorStop(0.6, 'rgba(94, 234, 212, 0.18)');
    aura.addColorStop(1, 'rgba(56, 248, 255, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.85, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.rotate(driveAngle);
    ctx.translate(0, bounce);

    // 1. Soft grounded directional cast shadow beneath the top-down truck
    ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
    ctx.beginPath();
    ctx.roundRect(-bodyL * 0.5 + 7, -bodyW * 0.5 + 10, bodyL, bodyW + 6, 20);
    ctx.fill();

    // 2. Glowing warm golden headlight cones shining ahead onto the roundabout asphalt!
    for (const side of [-1, 1]) {
      const hy = side * bodyW * 0.31;
      const beamG = ctx.createLinearGradient(bodyL * 0.48, hy, bodyL * 0.48 + r * 1.65, hy);
      beamG.addColorStop(0, 'rgba(255, 252, 210, 0.92)');
      beamG.addColorStop(0.5, 'rgba(253, 224, 71, 0.42)');
      beamG.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = beamG;
      ctx.beginPath();
      ctx.moveTo(bodyL * 0.48, hy - 6);
      ctx.lineTo(bodyL * 0.48 + r * 1.65, hy - 28);
      ctx.lineTo(bodyL * 0.48 + r * 1.65, hy + 28);
      ctx.lineTo(bodyL * 0.48, hy + 6);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Cute red-and-white scalloped striped serving awning peeking out the side (+y)!
    const awnX = -bodyL * 0.36;
    const awnW = bodyL * 0.56;
    const awnH = r * 0.34;
    const awnY = bodyW * 0.46;
    // Awning shadow on road
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.beginPath();
    ctx.roundRect(awnX + 4, awnY + 5, awnW, awnH + 4, [2, 2, 10, 10]);
    ctx.fill();
    // Striped awning panels
    const stripes = 6;
    const sw = awnW / stripes;
    for (let s = 0; s < stripes; s++) {
      ctx.fillStyle = s % 2 === 0 ? '#ff4d6d' : '#fffdf5';
      ctx.strokeStyle = 'rgba(190, 18, 60, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(awnX + s * sw, awnY, sw + 0.5, awnH, [0, 0, 7, 7]);
      ctx.fill();
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(awnX, awnY, awnW, awnH, [2, 2, 8, 8]);
    ctx.stroke();

    // 4. Tiny dark rubber tire edges peeking gently from under the wheel wells
    ctx.fillStyle = '#1e293b';
    for (const wx of [-bodyL * 0.31, bodyL * 0.28]) {
      for (const wy of [-bodyW * 0.5 - 3.5, bodyW * 0.5 - 2.5]) {
        ctx.beginPath();
        ctx.roundRect(wx - 11, wy, 22, 6, 3);
        ctx.fill();
      }
    }

    // 5. Adorable Pastel Mint & Strawberry-Cream Top-Down Truck Body & Roof!
    const chassisG = ctx.createLinearGradient(-bodyL * 0.5, -bodyW * 0.5, bodyL * 0.5, bodyW * 0.5);
    chassisG.addColorStop(0, '#5eead4');
    chassisG.addColorStop(0.45, '#99f6e4');
    chassisG.addColorStop(0.75, '#fbcfe8');
    chassisG.addColorStop(1, '#f9a8d4');
    ctx.fillStyle = chassisG;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.roundRect(-bodyL * 0.5, -bodyW * 0.5, bodyL, bodyW, [14, 24, 24, 14]);
    ctx.fill();
    ctx.stroke();

    // Inner recessed creamy-white roof panel with strawberry-pink pastel stripe!
    const roofG = ctx.createLinearGradient(-bodyL * 0.44, -bodyW * 0.4, bodyL * 0.18, bodyW * 0.4);
    roofG.addColorStop(0, '#fff5f8');
    roofG.addColorStop(0.5, '#ffffff');
    roofG.addColorStop(1, '#fce7f3');
    ctx.fillStyle = roofG;
    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-bodyL * 0.43, -bodyW * 0.38, bodyL * 0.64, bodyW * 0.76, 12);
    ctx.fill();
    ctx.stroke();

    // Cute pastel racing stripe down the center of the roof
    ctx.fillStyle = 'rgba(94, 234, 212, 0.55)';
    ctx.fillRect(-bodyL * 0.42, -5, bodyL * 0.62, 10);

    // 6. Glossy curved sky-blue top-down cab windshield near the front (+x)!
    const winG = ctx.createLinearGradient(bodyL * 0.18, -bodyW * 0.36, bodyL * 0.42, bodyW * 0.36);
    winG.addColorStop(0, '#e0f2fe');
    winG.addColorStop(0.5, '#38bdf8');
    winG.addColorStop(1, '#0284c7');
    ctx.fillStyle = winG;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(bodyL * 0.22, -bodyW * 0.36, bodyL * 0.17, bodyW * 0.72, [6, 12, 12, 6]);
    ctx.fill();
    ctx.stroke();
    // Crisp specular reflection glint across the windshield
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bodyL * 0.28, -bodyW * 0.24);
    ctx.lineTo(bodyL * 0.33, -bodyW * 0.05);
    ctx.stroke();

    // Glowing round golden headlights on the front bumper + ruby taillights on the rear!
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.8;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(bodyL * 0.47, side * bodyW * 0.31, 4.5, 6.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#ef4444';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.roundRect(-bodyL * 0.51, side * bodyW * 0.3 - 5, 4.5, 10, 2);
      ctx.fill();
    }

    // Flashing cheerful roof beacon right behind the windshield
    const blinkCol = Math.sin(t * 18) > 0 ? '#38f8ff' : '#fde047';
    ctx.fillStyle = blinkCol;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(bodyL * 0.15, 0, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 7. GIANT COLORFUL SWIRL ICE CREAM CONE ON THE ROOF (adorable bird's-eye top-down 3D swirl!)
    ctx.save();
    ctx.translate(-bodyL * 0.11, 0);
    ctx.rotate(Math.sin(t * 7) * 0.08);
    // Soft shadow of the giant roof cone on the pastel roof
    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.beginPath();
    ctx.ellipse(4, 5, r * 0.48, r * 0.43, 0, 0, Math.PI * 2);
    ctx.fill();
    // Crisp golden waffle cone peeking out diagonally behind the giant scoop so it reads immediately as an ice cream cone!
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, 0);
    ctx.lineTo(-r * 0.14, -r * 0.34);
    ctx.lineTo(-r * 0.14, r * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Crisp waffle criss-cross lines on cone
    ctx.strokeStyle = 'rgba(146, 64, 14, 0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.44, -r * 0.11); ctx.lineTo(-r * 0.22, r * 0.18);
    ctx.moveTo(-r * 0.44, r * 0.11); ctx.lineTo(-r * 0.22, -r * 0.18);
    ctx.stroke();
    // Crisp golden waffle-cone rim peeking out underneath the scoop
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Outer scalloped strawberry-pink swirl tier!
    ctx.fillStyle = '#ff79c6';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + t * 0.6;
      const sx = Math.cos(a) * r * 0.24;
      const sy = Math.sin(a) * r * 0.24;
      ctx.moveTo(sx + r * 0.2, sy);
      ctx.arc(sx, sy, r * 0.2, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Middle mint-teal swirl ring
    ctx.fillStyle = '#5eead4';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.27, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Upper creamy-vanilla swirl peak
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Colorful rainbow sprinkles dotted around the swirl!
    const sprCols = ['#fde047', '#38bdf8', '#ff4d6d', '#a855f7', '#4ade80'];
    for (let k = 0; k < 5; k++) {
      const a = k * 1.26 + 0.4;
      ctx.save();
      ctx.translate(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25);
      ctx.rotate(a + 0.6);
      ctx.fillStyle = sprCols[k];
      ctx.beginPath();
      ctx.roundRect(-3.6, -1.6, 7.2, 3.2, 1.6);
      ctx.fill();
      ctx.restore();
    }
    // Bright glossy red cherry right on top of the swirl!
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-2, -2, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore(); // end driveAngle transform

    // 8. Crisp bright vector musical notes trailing joyfully near the top-down truck!
    const dir = enc.vx >= 0 ? 1 : -1;
    const noteCols = ['#fde047', '#ff52d9', '#38f8ff'];
    for (let m = 0; m < 3; m++) {
      const mp = (t * 1.15 + m * 0.34) % 1;
      const mx = -dir * (26 + m * 28) + Math.sin(t * 6 + m) * 8;
      const my = -r * 0.9 - mp * 34;
      const col = noteCols[m % noteCols.length];
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(Math.sin(t * 5 + m * 1.4) * 0.18);
      ctx.globalAlpha = Math.max(0.65, 1 - mp * 0.35);
      // Luminous halo behind vector note
      const ng = ctx.createRadialGradient(0, 0, 2, 0, 0, 17);
      ng.addColorStop(0, `${col}aa`);
      ng.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = ng;
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
      // Glossy vector beamed eighth-note!
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, 5); ctx.lineTo(-4, -9); ctx.lineTo(8, -12); ctx.lineTo(8, 2);
      ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      for (const [nx, ny] of [[-6, 6], [6, 3]]) {
        ctx.fillStyle = col;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(nx, ny, 4.5, 3.2, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  } else if (enc.kind === 'sneezy_pepper') {
    const r = enc.radius;
    const isSneezing = enc.state === 'sneeze';
    const windupJitter = !isSneezing ? Math.sin(t * 36) * 5 : 0;
    const swell = isSneezing ? 1.16 + (enc.sneezeBurst || 0) * 0.26 : 1 + Math.abs(Math.sin(t * 6)) * 0.14;

    ctx.save();
    ctx.translate(windupJitter, 0);
    ctx.scale(swell, swell);

    // Giant Comic Starburst Sneeze Blast (100% understandable visually without reading!)
    if (isSneezing) {
      const burstR = r * (2.0 + (enc.sneezeBurst || 0) * 0.65);
      ctx.save();
      ctx.rotate(Math.sin(t * 12) * 0.08);
      const sg = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, burstR);
      sg.addColorStop(0, '#fffbeb');
      sg.addColorStop(0.55, '#fde047');
      sg.addColorStop(1, '#f97316');
      ctx.fillStyle = sg;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      const spikes = 16;
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i / (spikes * 2)) * Math.PI * 2;
        const rad = i % 2 === 0 ? burstR : burstR * 0.64;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Dynamic cartoon sneeze wind swoosh lines blowing outward!
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      for (let w = -1; w <= 1; w++) {
        const wy = w * r * 0.42;
        ctx.beginPath();
        ctx.moveTo(-r * 0.9, wy);
        ctx.quadraticCurveTo(-r * 1.65, wy - 10, -r * 2.25, wy + w * 14);
        ctx.stroke();
      }
    }

    // Puffy Cartoon Pepper Cloud puffs
    const puffs = [[-0.58, 0.14, 0.56], [0.58, 0.14, 0.56], [-0.32, -0.34, 0.58], [0.34, -0.32, 0.56], [0, 0.1, 0.72]];
    const cg = ctx.createRadialGradient(-r * 0.2, -r * 0.3, r * 0.1, 0, 0, r * 1.2);
    cg.addColorStop(0, '#fffbeb');
    cg.addColorStop(0.65, '#fde68a');
    cg.addColorStop(1, '#f59e0b');
    ctx.fillStyle = cg;
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 3.2;
    for (const [px, py, pr] of puffs) {
      ctx.beginPath(); ctx.arc(px * r, py * r, pr * r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // Inner cream fill to seamlessly blend cloud puffs
    ctx.fillStyle = cg;
    for (const [px, py, pr] of puffs) {
      ctx.beginPath(); ctx.arc(px * r, py * r, pr * r * 0.92, 0, Math.PI * 2); ctx.fill();
    }

    // Cute tilted Cartoon Pepper Shaker popping out the top of the cloud!
    ctx.save();
    ctx.translate(r * 0.18, -r * 0.85);
    ctx.rotate(isSneezing ? -0.42 : 0.28 + Math.sin(t * 14) * 0.12);
    ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#334155'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.roundRect(-r * 0.24, -r * 0.32, r * 0.48, r * 0.62, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath(); ctx.arc(0, -r * 0.34, r * 0.24, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0f172a';
    for (const dx of [-0.1, 0, 0.1]) {
      ctx.beginPath(); ctx.arc(dx * r, -r * 0.44, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Speckled floating pepper dots around the cloud
    ctx.fillStyle = '#451a03';
    for (let d = 0; d < 8; d++) {
      const a = t * 2.5 + (d * Math.PI) / 4;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.72, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Super expressive goofy face: scrunched `> <` sneeze eyes & open O-mouth!
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 3.8; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, -r * 0.14); ctx.lineTo(-r * 0.2, -r * 0.02); ctx.lineTo(-r * 0.42, r * 0.1);
    ctx.moveTo(r * 0.42, -r * 0.14); ctx.lineTo(r * 0.2, -r * 0.02); ctx.lineTo(r * 0.42, r * 0.1);
    ctx.stroke();
    // Rosy blushing cheeks
    ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
    ctx.beginPath();
    ctx.arc(-r * 0.48, r * 0.22, r * 0.14, 0, Math.PI * 2);
    ctx.arc(r * 0.48, r * 0.22, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
    // Sneeze mouth!
    ctx.fillStyle = '#be123c'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.34, r * (isSneezing ? 0.26 : 0.14), r * (isSneezing ? 0.22 : 0.14), 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  } else if (enc.kind === 'meteor_pinata') {
    const r = enc.radius;
    const wob = 1 + (enc.wobble || 0) * 0.22 * Math.sin(t * 36);

    // Blazing rainbow comet-ribbon tail streaming behind the tumbling piñata!
    const tailAng = Math.atan2(-(enc.vy || 0), -(enc.vx || -60));
    ctx.save();
    ctx.rotate(tailAng);
    const tailCols = ['#ff595e', '#fde047', '#38f8ff', '#ff52d9'];
    tailCols.forEach((col, idx) => {
      const oy = (idx - 1.5) * r * 0.26;
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(5, r * 0.16);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(r * 0.2, oy);
      ctx.quadraticCurveTo(r * 1.15, oy + Math.sin(t * 10 + idx) * 18, r * 2.1, oy + Math.cos(t * 8 + idx) * 22);
      ctx.stroke();
    });
    ctx.restore();

    // Cosmic aura glow
    const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.85);
    glow.addColorStop(0, 'rgba(255, 82, 217, 0.65)');
    glow.addColorStop(0.6, 'rgba(56, 248, 255, 0.28)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.85, 0, Math.PI * 2); ctx.fill();

    // Festive Rainbow Striped Star-Meteor Piñata body!
    ctx.save();
    ctx.scale(wob, 2 - wob);
    ctx.rotate(Math.sin(t * 3.5) * 0.26);

    function traceStarPath(rad) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 === 0 ? rad * 1.18 : rad * 0.62;
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }

    ctx.save();
    traceStarPath(r);
    ctx.clip();
    const stripes = ['#ff52d9', '#fde047', '#38f8ff', '#a855f7', '#4ade80', '#fb923c'];
    stripes.forEach((col, idx) => {
      ctx.fillStyle = col;
      ctx.fillRect(-r * 1.3, -r * 1.2 + idx * (r * 0.42), r * 2.6, r * 0.44);
    });
    ctx.restore();

    traceStarPath(r);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Big goofy bouncing cartoon eyes & happy smile!
    drawExpressiveEye(ctx, -r * 0.24, -r * 0.08, r * 0.22, '#0f172a', { lx: Math.sin(t * 4) * 0.4, ly: 0, widen: enc.wobble || 0 });
    drawExpressiveEye(ctx, r * 0.24, -r * 0.08, r * 0.22, '#0f172a', { lx: Math.sin(t * 4) * 0.4, ly: 0, widen: enc.wobble || 0 });
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, r * 0.16, r * 0.22, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
    ctx.restore();

    // Glowing remaining boop star-pips cleanly above the piñata!
    for (let h = 0; h < (enc.hp || 0); h++) {
      drawStarShape(ctx, (h - ((enc.hp || 1) - 1) * 0.5) * 22, -r * 1.48, 9, '#fde047');
    }
  }

  ctx.restore();
}

function drawExpressiveEye(ctx, x, y, r, irisColor = '#0f172a', info = null) {
  const widen = info ? 1 + info.widen * 0.24 : 1;
  const er = r * widen;

  if (info?.happy) {
    // Joyful curved smile-eye on big chomp!
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(2.5, r * 0.26);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y + r * 0.12, r * 0.78, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    return;
  }

  if (info?.blink) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(2.2, r * 0.22);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.7, y);
    ctx.lineTo(x + r * 0.7, y);
    ctx.stroke();
    return;
  }

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, er, 0, Math.PI * 2);
  ctx.fill();

  const lx = info ? info.lx : 0.7;
  const ly = info ? info.ly : 0;
  const px = x + lx * er * 0.28;
  const py = y + ly * er * 0.24;

  ctx.fillStyle = irisColor;
  ctx.beginPath();
  ctx.arc(px, py, er * 0.56, 0, Math.PI * 2);
  ctx.fill();

  // Sparkling double catchlights!
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px + er * 0.18, py - er * 0.22, er * 0.24, 0, Math.PI * 2);
  ctx.arc(px - er * 0.16, py + er * 0.2, er * 0.12, 0, Math.PI * 2);
  ctx.fill();
}

function drawCuteEye(ctx, x, y, r, irisColor = '#0f172a') {
  drawExpressiveEye(ctx, x, y, r, irisColor, null);
}

function drawAngryBrow(ctx, x, y, w) {
  ctx.strokeStyle = '#1e1b4b';
  ctx.lineWidth = Math.max(2.6, w * 0.24);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.72, y - w * 0.26);
  ctx.lineTo(x + w * 0.72, y + w * 0.26);
  ctx.stroke();
}

function drawCuteMouth(ctx, x, y, r, openAmount, color, teeth = false) {
  if (openAmount > 0.14) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x - r * 0.15, y, r * (0.45 + openAmount * 0.72), -0.46 * Math.PI, 0.46 * Math.PI);
    ctx.closePath();
    ctx.fill();
    if (teeth) {
      ctx.fillStyle = '#ffffff';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(x + r * 0.12, y + i * r * 0.28, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2.2, r * 0.24);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x - r * 0.2, y - r * 0.15, r * 0.55, 0.1 * Math.PI, 0.78 * Math.PI);
    ctx.stroke();
  }
}

export function drawStarShape(ctx, x, y, outerR, color) {
  if (drawCachedStar(ctx, x, y, outerR, color)) return;
  const innerR = outerR * 0.46;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? outerR : innerR;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function clampAngle(a) {
  return Math.max(-0.55, Math.min(0.55, a));
}

/**
 * Draw joyful open-chest lid-pop & cracked-surprise-egg shell-burst animations!
 * Pure lightweight Canvas 2D — zero allocations per frame.
 */
export function drawTreasureBursts(ctx, state, t) {
  if (!Array.isArray(state.treasureBursts) || state.treasureBursts.length === 0) return;

  for (const b of state.treasureBursts) {
    const p = 1 - b.life / Math.max(0.01, b.maxLife);
    const alpha = Math.min(1, b.life * 2.2);
    const r = 40;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.globalAlpha = alpha;

    // Radiant celebratory sunburst rays pouring upward from the popped chest / egg!
    const rayCount = 8;
    ctx.fillStyle = b.kind === 'treasure_chest' ? 'rgba(253, 224, 71, 0.36)' : 'rgba(255, 121, 198, 0.34)';
    ctx.beginPath();
    for (let i = 0; i < rayCount; i++) {
      const a = -Math.PI + ((i + 0.5) / rayCount) * Math.PI + Math.sin(t * 4 + i) * 0.06;
      const len = 72 + p * 85;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - 0.09) * len, Math.sin(a - 0.09) * len);
      ctx.lineTo(Math.cos(a + 0.09) * len, Math.sin(a + 0.09) * len);
      ctx.closePath();
    }
    ctx.fill();

    if (b.kind === 'treasure_chest') {
      // Open Golden Treasure Chest base brimming with coins & flung-back lid!
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.roundRect(-r * 0.9, -r * 0.05, r * 1.8, r * 0.85, 8);
      ctx.fill();
      ctx.stroke();

      // Glowing golden pile inside the chest
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.06, r * 0.78, r * 0.28, 0, Math.PI, 0);
      ctx.fill();

      // Lid popped dramatically backward!
      const lidKick = Math.min(1, p * 3.4);
      ctx.save();
      ctx.translate(-r * 0.85, -r * 0.05);
      ctx.rotate(-0.95 - lidKick * 0.55);
      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(r * 0.85, 0, r * 0.9, r * 0.45, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else {
      // Cracked Surprise Egg top & bottom shell halves popping joyfully apart!
      const split = Math.min(1, p * 2.8);
      // Bottom shell cup
      ctx.save();
      ctx.translate(0, split * 14);
      ctx.rotate(split * 0.14);
      ctx.fillStyle = '#f472b6';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.78, 0);
      ctx.lineTo(-r * 0.42, -r * 0.2);
      ctx.lineTo(0, r * 0.12);
      ctx.lineTo(r * 0.42, -r * 0.2);
      ctx.lineTo(r * 0.78, 0);
      ctx.bezierCurveTo(r * 0.72, r * 0.88, -r * 0.72, r * 0.88, -r * 0.78, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Top shell cap flying up-left!
      ctx.save();
      ctx.translate(-split * 26, -split * 46);
      ctx.rotate(-split * 0.65);
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, 0);
      ctx.bezierCurveTo(-r * 0.62, -r * 0.96, r * 0.62, -r * 0.96, r * 0.72, 0);
      ctx.lineTo(r * 0.36, -r * 0.16);
      ctx.lineTo(0, r * 0.14);
      ctx.lineTo(-r * 0.36, -r * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Sparkling gems & stars leaping out of the burst!
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI * 0.88 + (k / 4) * Math.PI * 0.76;
      const d = 26 + p * 84;
      drawStarShape(ctx, Math.cos(a) * d, Math.sin(a) * d - 10, 8.5 - p * 3, k % 2 === 0 ? '#fde047' : '#38f8ff');
    }
    ctx.restore();
  }
}
