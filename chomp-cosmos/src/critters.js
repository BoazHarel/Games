/**
 * Chomp Cosmos v13 — Silly Honk / Dance Emote & Interactive Background Critters
 *
 * Pure DOM-free simulation module (safe in Node unit tests and browsers).
 * - Realm-themed Silly Honk / Dance Emote for P1 & P2 (spin-dance, musical notes, cartoon bubble, SFX).
 * - Interactive Background Critters / Props across all 10 realms that happily bounce, wave,
 *   flash green (Wheels Traffic Light!), rattle lids (Kitchen Soup Pot!), wink (Space Moon!),
 *   and toss celebratory sparkle stars when you honk or swim/drive nearby.
 * - Pure visual/score joy: NEVER modifies player.size or player.targetSize so Boaz's longer
 *   stage pacing remains 100% intact.
 */

import { STAGES } from './stages.js';

export const REALM_EMOTE_INFO = {
  micro:      { id: 'micro',      kind: 'bubble_bloop',  bubbleKind: 'droplet_giggle', accent: '#5ef2ff', colors: ['#5ef2ff', '#b7ff70', '#fde047', '#ffffff'] },
  reef:       { id: 'reef',       kind: 'bubble_giggle', bubbleKind: 'bubble_giggle',  accent: '#38f8ff', colors: ['#38f8ff', '#fde047', '#ff79c6', '#7bf1a8'] },
  livingroom: { id: 'livingroom', kind: 'vacuum_toot',   bubbleKind: 'toot_cloud',     accent: '#fde047', colors: ['#fde047', '#ff79c6', '#38f8ff', '#fb923c'] },
  ice:        { id: 'ice',        kind: 'goal_horn',     bubbleKind: 'goal_horn',      accent: '#ef4444', colors: ['#e0f2fe', '#ef4444', '#fde047', '#38bdf8'] },
  wheels:     { id: 'wheels',     kind: 'truck_honk',    bubbleKind: 'horn_honk',      accent: '#fde047', colors: ['#fde047', '#ff595e', '#fb923c', '#38f8ff'] },
  kitchen:    { id: 'kitchen',    kind: 'sneeze_pop',    bubbleKind: 'sneeze_pop',     accent: '#fb923c', colors: ['#fb923c', '#fde047', '#f472b6', '#4ade80'] },
  world:      { id: 'world',      kind: 'travel_chime',  bubbleKind: 'globe_wave',     accent: '#4ade80', colors: ['#4ade80', '#38bdf8', '#fde047', '#ffffff'] },
  sky:        { id: 'sky',        kind: 'cloud_toot',    bubbleKind: 'rainbow_toot',   accent: '#f472b6', colors: ['#ff595e', '#fde047', '#38f8ff', '#f472b6'] },
  cosmos:     { id: 'cosmos',     kind: 'cosmic_beep',   bubbleKind: 'beep_boop',      accent: '#38f8ff', colors: ['#38f8ff', '#c084fc', '#fde047', '#ffffff'] },
  multiverse: { id: 'multiverse', kind: 'warp_boing',    bubbleKind: 'prismatic_boing',accent: '#ff52d9', colors: ['#ff52d9', '#38f8ff', '#fde047', '#c084fc'] },
};

export const REALM_CRITTER_INFO = {
  micro:      { primaryKind: 'dew_snail',     kinds: ['dew_snail', 'dew_snail'],                colors: ['#5ef2ff', '#b7ff70', '#fde047'] },
  reef:       { primaryKind: 'waving_crab',   kinds: ['waving_crab', 'waving_crab'],            colors: ['#ff595e', '#fde047', '#38f8ff'] },
  livingroom: { primaryKind: 'toy_jackbox',   kinds: ['toy_jackbox', 'toy_jackbox'],            colors: ['#ff79c6', '#fde047', '#38f8ff'] },
  ice:        { primaryKind: 'rink_fans',     kinds: ['rink_fans', 'rink_fans'],                colors: ['#ef4444', '#38bdf8', '#fde047'] },
  wheels:     { primaryKind: 'traffic_light', kinds: ['traffic_light', 'traffic_light', 'pit_cone'], colors: ['#22c55e', '#fde047', '#38f8ff'] },
  kitchen:    { primaryKind: 'soup_pot',      kinds: ['soup_pot', 'soup_pot'],                  colors: ['#fb923c', '#fde047', '#f472b6'] },
  world:      { primaryKind: 'world_penguin', kinds: ['world_penguin', 'world_penguin'],        colors: ['#38bdf8', '#fde047', '#4ade80'] },
  sky:        { primaryKind: 'cloud_buddy',   kinds: ['cloud_buddy', 'cloud_buddy'],            colors: ['#fde047', '#f472b6', '#38f8ff'] },
  cosmos:     { primaryKind: 'winking_moon',  kinds: ['winking_moon', 'winking_moon'],          colors: ['#fde047', '#c084fc', '#38f8ff'] },
  multiverse: { primaryKind: 'portal_sprite', kinds: ['portal_sprite', 'portal_sprite'],        colors: ['#ff52d9', '#38f8ff', '#fde047'] },
};

export const EMOTE_DURATION = 1.25;
export const EMOTE_COOLDOWN = 0.55;
export const HONK_CRITTER_RANGE = 600;
export const PROXIMITY_CRITTER_RANGE = 165;
export const CRITTER_CHEER_DURATION = 2.4;
export const CRITTER_CHEER_SCORE = 25;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function getRealmEmoteInfo(realmId) {
  return REALM_EMOTE_INFO[realmId] || REALM_EMOTE_INFO.reef;
}

export function getRealmCritterInfo(realmId) {
  return REALM_CRITTER_INFO[realmId] || REALM_CRITTER_INFO.reef;
}

/**
 * Populate interactive background critters / props for the active realm.
 * Always places at least 2 critters visibly inside the central view, clear of the top HUD.
 * In Wheels, critters are tucked strictly inside outer grass quadrants clear of driving lanes!
 */
export function populateRealmCritters(state) {
  const stage = STAGES[state.stageIndex] || STAGES[0];
  const realmId = stage.realmId || stage.biome || 'reef';
  const cfg = getRealmCritterInfo(realmId);
  const W = state.worldW;
  const H = state.worldH;
  const isCompact = state.viewportHeight <= 460;
  const topSafe = isCompact ? Math.max(155, H * 0.28) : Math.max(210, H * 0.24);
  const botSafe = H - Math.max(115, H * 0.14);
  const cx = W * 0.5;
  const cy = H * 0.52;

  const critters = [];

  if (realmId === 'wheels') {
    // Place Traffic Lights & Pit Cone neatly in the 4 outer roundabout grass quadrants
    // (100% clear of horizontal/vertical lanes and roundabout circle on desktop & phone!).
    const dx = isCompact ? 205 : 292;
    const dy = isCompact ? 182 : 258;
    const wheelSpots = [
      { kind: 'traffic_light', x: clamp(cx + dx, 110, W - 110), y: clamp(cy - dy, topSafe, botSafe), facing: -1 },
      { kind: 'traffic_light', x: clamp(cx - dx, 110, W - 110), y: clamp(cy + dy, topSafe, botSafe), facing: 1 },
      { kind: 'pit_cone',      x: clamp(cx + dx, 110, W - 110), y: clamp(cy + dy, topSafe, botSafe), facing: -1 },
    ];
    for (let i = 0; i < wheelSpots.length; i++) {
      const sp = wheelSpots[i];
      critters.push(createCritterObject(state, sp.kind, realmId, sp.x, sp.y, i, sp.facing));
    }
    state.critters = critters;
    return critters;
  }

  // Scenic framing offsets near the main arena view so kids spot & delight in them right away!
  const offsets = [
    { dx: isCompact ? 225 : 320, dy: isCompact ? 78 : 118, facing: -1 },
    { dx: isCompact ? -235 : -335, dy: isCompact ? -55 : -102, facing: 1 },
    { dx: isCompact ? -205 : -295, dy: isCompact ? 95 : 148, facing: 1 },
  ];

  for (let i = 0; i < cfg.kinds.length; i++) {
    const kind = cfg.kinds[i];
    const off = offsets[i % offsets.length];
    const gx = clamp(cx + off.dx, 120, W - 120);
    const gy = clamp(cy + off.dy, topSafe, botSafe);
    critters.push(createCritterObject(state, kind, realmId, gx, gy, i, off.facing));
  }

  state.critters = critters;
  return critters;
}

function createCritterObject(state, kind, realmId, x, y, index, facing = 1) {
  return {
    id: state.nextEntityId++,
    kind,
    realmId,
    x,
    y,
    radius: kind === 'rink_fans' ? 46 : kind === 'traffic_light' ? 38 : 34,
    facing,
    phase: index * 1.7,
    cheerTimer: 0,
    cheerDuration: CRITTER_CHEER_DURATION,
    cooldown: 0,
    cheerCount: 0,
    lightState: kind === 'traffic_light' ? 'amber' : 'idle', // traffic_light switches 'amber' -> 'green' when cheering!
    winkProgress: 0,
  };
}

/**
 * Make a single interactive critter bounce, wave back, flash green (for traffic light),
 * and toss celebratory sparkle stars. Never alters player size/stage pacing!
 */
export function triggerCritterCheer(state, critter, source, helpers) {
  if (!critter) return false;
  const stage = STAGES[state.stageIndex] || STAGES[0];
  const realmId = critter.realmId || stage.realmId || 'reef';
  const cfg = getRealmCritterInfo(realmId);

  critter.cheerTimer = CRITTER_CHEER_DURATION;
  critter.cooldown = source === 'honk' ? 0.55 : 1.65;
  critter.cheerCount = (critter.cheerCount || 0) + 1;
  if (critter.kind === 'traffic_light') {
    critter.lightState = 'green';
  }

  state.critterCheerCount = (state.critterCheerCount || 0) + 1;
  state.score = (state.score || 0) + CRITTER_CHEER_SCORE;

  if (helpers?.spawnShockwave) {
    helpers.spawnShockwave(state, critter.x, critter.y, critter.radius * 2.5, cfg.colors[0], 4.5);
  }
  if (helpers?.emitParticles) {
    // Toss a few cheerful celebratory sparkle stars & musical notes!
    helpers.emitParticles(state, critter.x, critter.y - critter.radius * 0.45, 7, cfg.colors, {
      kind: 'star',
      angle: -Math.PI * 0.5,
      spread: Math.PI * 1.15,
      minSpeed: 75,
      maxSpeed: 210,
      minR: 5,
      maxR: 9.5,
      life: 0.95,
    });
    helpers.emitParticles(state, critter.x, critter.y - critter.radius * 0.55, 4, cfg.colors, {
      kind: 'note',
      ringRadius: critter.radius * 0.65,
      angle: -Math.PI * 0.5,
      spread: Math.PI * 1.15,
      minSpeed: 75,
      maxSpeed: 155,
      minR: 11,
      maxR: 15,
      life: 1.2,
    });
  }

  state.tickEvents.push({
    type: 'critter_cheer',
    critterKind: critter.kind,
    critterId: critter.id,
    realmId,
    source,
  });
  return true;
}

/**
 * Trigger the Silly Honk / Dance Emote for Player 1 or Player 2!
 * Does a hilarious spin-dance, puffs musical notes + cartoon reaction bubble,
 * emits funny realm-themed SFX, and makes nearby interactive critters wave back!
 * Never alters player.size or player.targetSize.
 */
export function triggerHeroEmote(state, playerNum = 1, helpers = {}) {
  const player = playerNum === 2 && state.player2 ? state.player2 : state.player;
  if (!player) return false;
  if ((player.emoteCooldown || 0) > 0) return false;

  const stage = STAGES[state.stageIndex] || STAGES[0];
  const realmId = stage.realmId || stage.biome || 'reef';
  const info = getRealmEmoteInfo(realmId);

  player.emoteTimer = EMOTE_DURATION;
  player.emoteDuration = EMOTE_DURATION;
  player.emoteCooldown = EMOTE_COOLDOWN;
  player.emoteKind = info.kind;
  player.emoteBubble = info.bubbleKind;
  player.emoteDir = (player.emoteCount || 0) % 2 === 0 ? 1 : -1;
  player.emoteCount = (player.emoteCount || 0) + 1;
  player.joyTimer = Math.max(player.joyTimer || 0, 1.15);

  state.emoteCount = (state.emoteCount || 0) + 1;
  state.score = (state.score || 0) + 15;

  const visR = helpers.getPlayerVisualRadius ? helpers.getPlayerVisualRadius(state) : 34;

  if (helpers.spawnShockwave) {
    helpers.spawnShockwave(state, player.x, player.y, visR * 2.8, info.accent, 5);
  }
  if (helpers.emitParticles) {
    // Puff bold, colorful cartoon musical notes fanning out unmistakably around the hero!
    helpers.emitParticles(state, player.x, player.y - visR * 0.25, 10, info.colors, {
      kind: 'note',
      ringRadius: visR * 0.95,
      angle: -Math.PI * 0.5,
      spread: Math.PI * 1.45,
      minSpeed: 105,
      maxSpeed: 215,
      minR: 13,
      maxR: 17,
      life: 1.4,
    });
    helpers.emitParticles(state, player.x, player.y, 8, info.colors, {
      kind: realmId === 'reef' || realmId === 'micro' ? 'bubble' : 'star',
      ringRadius: visR * 0.85,
      minSpeed: 80,
      maxSpeed: 210,
      minR: 4.5,
      maxR: 9,
      life: 0.78,
    });
  }

  state.tickEvents.push({
    type: 'emote_honk',
    playerNum: player.playerNum || 1,
    realmId,
    emoteKind: info.kind,
    bubbleKind: info.bubbleKind,
  });

  // Immediately cheer nearby interactive critters!
  let cheered = 0;
  if (Array.isArray(state.critters)) {
    for (const c of state.critters) {
      const dist = Math.hypot(c.x - player.x, c.y - player.y);
      if (dist <= HONK_CRITTER_RANGE) {
        triggerCritterCheer(state, c, 'honk', helpers);
        cheered++;
      }
    }
  }
  return { triggered: true, realmId, emoteKind: info.kind, bubbleKind: info.bubbleKind, cheered };
}

/**
 * Step all interactive realm critters (idle sway, cheer animations, proximity reactions).
 */
export function stepCritters(state, dt, helpers = {}) {
  if (!Array.isArray(state.critters) || state.critters.length === 0) return;
  const players = helpers.getActivePlayers ? helpers.getActivePlayers(state) : [state.player];

  for (const c of state.critters) {
    c.phase += dt * (c.cheerTimer > 0 ? 7.5 : 2.3);
    if (c.cooldown > 0) c.cooldown = Math.max(0, c.cooldown - dt);
    if (c.cheerTimer > 0) {
      c.cheerTimer = Math.max(0, c.cheerTimer - dt);
      if (c.cheerTimer === 0 && c.kind === 'traffic_light') {
        c.lightState = 'amber';
      }
    }

    // Proximity reaction when any brother swims or drives nearby!
    if (c.cooldown <= 0) {
      for (const p of players) {
        if (!p) continue;
        const dist = Math.hypot(p.x - c.x, p.y - c.y);
        if (dist <= PROXIMITY_CRITTER_RANGE) {
          triggerCritterCheer(state, c, 'proximity', helpers);
          break;
        }
      }
    }
  }
}
