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

export const WORLD_LANDMARK_KINDS = [
  'canada_maple_tower',
  'statue_of_liberty',
  'eiffel_tower',
  'egyptian_pyramids',
  'mount_fuji',
];

export const REALM_CRITTER_INFO = {
  micro:      { primaryKind: 'dew_snail',     kinds: ['dew_snail', 'dew_snail'],                colors: ['#5ef2ff', '#b7ff70', '#fde047'] },
  reef:       { primaryKind: 'waving_crab',   kinds: ['waving_crab', 'waving_crab', 'pirate_ship'], colors: ['#ff595e', '#fde047', '#38f8ff'] },
  livingroom: { primaryKind: 'toy_jackbox',   kinds: ['toy_jackbox', 'toy_jackbox'],            colors: ['#ff79c6', '#fde047', '#38f8ff'] },
  ice:        { primaryKind: 'rink_fans',     kinds: ['rink_fans', 'rink_fans'],                colors: ['#ef4444', '#38bdf8', '#fde047'] },
  wheels:     { primaryKind: 'traffic_light', kinds: ['traffic_light', 'traffic_light', 'pit_cone'], colors: ['#22c55e', '#fde047', '#38f8ff'] },
  kitchen:    { primaryKind: 'soup_pot',      kinds: ['soup_pot', 'soup_pot'],                  colors: ['#fb923c', '#fde047', '#f472b6'] },
  world:      { primaryKind: 'eiffel_tower',  kinds: WORLD_LANDMARK_KINDS,                      colors: ['#fde047', '#ff595e', '#38bdf8', '#4ade80', '#ff52d9'] },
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

  if (realmId === 'world') {
    // Iconic World Map Cheering Landmarks placed accurately on their real continents/regions,
    // clear of top HUD and center spawn so they never hide players, snacks, or HUD!
    const sx = isCompact ? 0.62 : 1.0;
    const sy = isCompact ? 0.56 : 1.0;
    const landmarkSpots = [
      { kind: 'canada_maple_tower', dx: -445, dy: -182, facing: 1 },
      { kind: 'statue_of_liberty',  dx: -325, dy: -42,  facing: 1 },
      { kind: 'eiffel_tower',       dx: 28,   dy: -168, facing: -1 },
      { kind: 'egyptian_pyramids',  dx: 160,  dy: 42,   facing: -1 },
      { kind: 'mount_fuji',         dx: 485,  dy: -105, facing: -1 },
    ];
    for (let i = 0; i < landmarkSpots.length; i++) {
      const sp = landmarkSpots[i];
      const lx = clamp(cx + sp.dx * sx, 110, W - 110);
      const ly = clamp(cy + sp.dy * sy, topSafe + 16, botSafe - 10);
      const obj = createCritterObject(state, sp.kind, realmId, lx, ly, i, sp.facing);
      obj.isLandmark = true;
      obj.landmarkId = sp.kind;
      critters.push(obj);
    }
    state.critters = critters;
    return critters;
  }

  if (realmId === 'reef') {
    // Two friendly waving crabs + the iconic Ocean Sunken Pirate Ship set-piece!
    // Placed clear of center spawn, top HUD, and reef currents so it never hides players, snacks, or HUD.
    const crabSpots = [
      { dx: isCompact ? 225 : 320, dy: isCompact ? 78 : 118, facing: -1 },
      { dx: isCompact ? -235 : -335, dy: isCompact ? -55 : -102, facing: 1 },
    ];
    for (let i = 0; i < crabSpots.length; i++) {
      const sp = crabSpots[i];
      critters.push(createCritterObject(
        state,
        'waving_crab',
        realmId,
        clamp(cx + sp.dx, 120, W - 120),
        clamp(cy + sp.dy, topSafe, botSafe),
        i,
        sp.facing
      ));
    }
    const shipX = clamp(cx - (isCompact ? 210 : 285), 140, W - 140);
    const shipY = clamp(cy + (isCompact ? 115 : 195), topSafe + 40, botSafe - 8);
    const ship = createCritterObject(state, 'pirate_ship', realmId, shipX, shipY, 2, 1);
    ship.isSetPiece = true;
    critters.push(ship);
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
  const isLandmark = WORLD_LANDMARK_KINDS.includes(kind);
  return {
    id: state.nextEntityId++,
    kind,
    realmId,
    isLandmark,
    landmarkId: isLandmark ? kind : null,
    isSetPiece: kind === 'pirate_ship',
    x,
    y,
    radius: kind === 'pirate_ship' ? 62 : isLandmark ? 44 : kind === 'rink_fans' ? 46 : kind === 'traffic_light' ? 38 : 34,
    facing,
    phase: index * 1.7,
    cheerTimer: 0,
    cheerDuration: kind === 'pirate_ship' ? 3.2 : CRITTER_CHEER_DURATION,
    cooldown: 0,
    cheerCount: 0,
    lightState: kind === 'traffic_light' ? 'amber' : 'idle', // traffic_light switches 'amber' -> 'green' when cheering!
    winkProgress: 0,
    octopusPop: 0,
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

  const isPirateShip = critter.kind === 'pirate_ship';
  critter.cheerDuration = isPirateShip ? 3.2 : CRITTER_CHEER_DURATION;
  critter.cheerTimer = critter.cheerDuration;
  critter.cooldown = source === 'honk' ? 0.55 : 1.65;
  critter.cheerCount = (critter.cheerCount || 0) + 1;
  if (critter.kind === 'traffic_light') {
    critter.lightState = 'green';
  }
  if (isPirateShip) {
    critter.octopusPop = 1.0;
    state.pirateShipCheerCount = (state.pirateShipCheerCount || 0) + 1;
  }

  state.critterCheerCount = (state.critterCheerCount || 0) + 1;
  if (critter.isLandmark) {
    state.landmarkCheerCount = (state.landmarkCheerCount || 0) + 1;
  }
  state.score = (state.score || 0) + CRITTER_CHEER_SCORE;

  if (helpers?.spawnShockwave) {
    helpers.spawnShockwave(state, critter.x, critter.y, critter.radius * (isPirateShip ? 2.4 : critter.isLandmark ? 2.85 : 2.5), isPirateShip ? '#fde047' : cfg.colors[0], critter.isLandmark || isPirateShip ? 5.5 : 4.5);
  }
  if (helpers?.emitParticles) {
    if (isPirateShip) {
      // Ocean Sunken Pirate Ship puffs gleaming golden bubbles cleanly from bow & stern!
      helpers.emitParticles(state, critter.x - 42, critter.y - 12, 10, ['#fde047', '#fef08a', '#fbbf24', '#fffbeb'], {
        kind: 'bubble',
        angle: -Math.PI * 0.58,
        spread: 0.85,
        minSpeed: 85,
        maxSpeed: 210,
        minR: 5.5,
        maxR: 13,
        life: 1.25,
      });
      helpers.emitParticles(state, critter.x + 56, critter.y - 10, 8, ['#fde047', '#fef08a', '#fbbf24', '#38f8ff'], {
        kind: 'bubble',
        angle: -Math.PI * 0.42,
        spread: 0.85,
        minSpeed: 85,
        maxSpeed: 205,
        minR: 5.5,
        maxR: 12.5,
        life: 1.25,
      });
    }
    if (critter.isLandmark) {
      // Festive World Map Landmark confetti fountain + sparkle stars + musical chimes!
      helpers.emitParticles(state, critter.x, critter.y - critter.radius * 0.5, 16, ['#ff595e', '#fde047', '#38bdf8', '#4ade80', '#ff52d9', '#ffffff'], {
        kind: 'confetti',
        angle: -Math.PI * 0.5,
        spread: Math.PI * 1.35,
        minSpeed: 95,
        maxSpeed: 265,
        minR: 5.5,
        maxR: 10.5,
        life: 1.15,
      });
    }
    // Toss a few cheerful celebratory sparkle stars & musical notes!
    helpers.emitParticles(state, critter.x, critter.y - critter.radius * 0.45, critter.isLandmark ? 9 : 7, cfg.colors, {
      kind: 'star',
      angle: -Math.PI * 0.5,
      spread: Math.PI * 1.15,
      minSpeed: 75,
      maxSpeed: 210,
      minR: 5,
      maxR: 9.5,
      life: 0.95,
    });
    helpers.emitParticles(state, critter.x, critter.y - critter.radius * 0.55, critter.isLandmark ? 5 : 4, cfg.colors, {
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
  if (critter.isLandmark) {
    state.tickEvents.push({
      type: 'landmark_cheer',
      landmarkId: critter.kind,
      critterId: critter.id,
      realmId,
      source,
    });
  }
  if (isPirateShip) {
    state.tickEvents.push({
      type: 'pirate_ship_cheer',
      critterId: critter.id,
      realmId,
      source,
    });
  }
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
      if (c.kind === 'pirate_ship') {
        c.octopusPop = Math.min(1, (c.octopusPop || 0) + dt * 5.2);
        // Keep puffing shimmering golden bubbles while the cheerful octopus waves!
        if (helpers?.emitParticles && state.rng && state.rng() < dt * 7.5) {
          helpers.emitParticles(state, c.x + (state.rng() - 0.5) * 44, c.y - 18, 2, ['#fde047', '#fef08a', '#fbbf24', '#fffbeb'], {
            kind: 'bubble',
            angle: -Math.PI * 0.5,
            spread: 0.75,
            minSpeed: 55,
            maxSpeed: 135,
            minR: 4.5,
            maxR: 10.5,
            life: 1.05,
          });
        }
      }
    } else if (c.kind === 'pirate_ship' && (c.octopusPop || 0) > 0) {
      c.octopusPop = Math.max(0, c.octopusPop - dt * 3.2);
    }

    // Proximity reaction when any brother swims or drives nearby!
    if (c.cooldown <= 0) {
      const proxRange = c.kind === 'pirate_ship' ? PROXIMITY_CRITTER_RANGE + 45 : PROXIMITY_CRITTER_RANGE;
      for (const p of players) {
        if (!p) continue;
        const dist = Math.hypot(p.x - c.x, p.y - c.y);
        if (dist <= proxRange) {
          triggerCritterCheer(state, c, 'proximity', helpers);
          break;
        }
      }
    }
  }
}
