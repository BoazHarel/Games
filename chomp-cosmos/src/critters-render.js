/**
 * Chomp Cosmos v13 — Interactive Background Critters & Cartoon Honk Bubble Renderer
 *
 * Crisp, joyful Pixar-storybook Canvas 2D art for all 10 realm critters/props
 * plus icon-only realm-themed cartoon reaction bubbles for the Silly Honk / Dance Emote.
 * Zero external assets, zero English text, engineered for smooth ~60fps.
 */

import { drawCachedGlow, drawCachedStar } from './sprite-art.js';

const GLOW_GREEN_LIGHT = [[0, 'rgba(74, 222, 128, 0.92)'], [0.45, 'rgba(34, 197, 94, 0.45)'], [1, 'rgba(34, 197, 94, 0)']];
const GLOW_AMBER_LIGHT = [[0, 'rgba(253, 224, 71, 0.72)'], [0.5, 'rgba(245, 158, 11, 0.28)'], [1, 'rgba(245, 158, 11, 0)']];
const GLOW_CHEER_GOLD = [[0, 'rgba(253, 224, 71, 0.56)'], [0.55, 'rgba(56, 248, 255, 0.22)'], [1, 'rgba(255, 255, 255, 0)']];
const GLOW_MOON_SOFT = [[0, 'rgba(254, 240, 138, 0.58)'], [0.55, 'rgba(192, 132, 252, 0.22)'], [1, 'rgba(192, 132, 252, 0)']];

const idleCritterCache = new Map();
const noteSpriteCache = new Map();

function drawCritterArt(ctx, c, t, isCheering, cheerFrac) {
  switch (c.kind) {
    case 'waving_crab':
      drawWavingCrab(ctx, c, t, isCheering, cheerFrac);
      break;
    case 'pirate_ship':
      drawSunkenPirateShip(ctx, c, t, isCheering, cheerFrac);
      break;
    case 'traffic_light':
      drawTrafficLight(ctx, c, t, isCheering, cheerFrac);
      break;
    case 'pit_cone':
      drawPitCone(ctx, c, t, isCheering, cheerFrac);
      break;
    case 'rink_fans':
      drawRinkFans(ctx, c, t, isCheering, cheerFrac);
      break;
    case 'soup_pot':
      drawSoupPot(ctx, c, t, isCheering, cheerFrac);
      break;
    case 'winking_moon':
      drawWinkingMoon(ctx, c, t, isCheering, cheerFrac);
      break;
    case 'world_penguin':
      drawWorldPenguin(ctx, c, t, isCheering, cheerFrac);
      break;
    case 'eiffel_tower':
      drawEiffelTower(ctx, c, t, isCheering, cheerFrac);
      break;
    case 'egyptian_pyramids':
      drawEgyptianPyramids(ctx, c, t, isCheering, cheerFrac);
      break;
    case 'statue_of_liberty':
      drawStatueOfLiberty(ctx, c, t, isCheering, cheerFrac);
      break;
    case 'mount_fuji':
      drawMountFuji(ctx, c, t, isCheering, cheerFrac);
      break;
    case 'canada_maple_tower':
      drawCanadaMapleTower(ctx, c, t, isCheering, cheerFrac);
      break;
    case 'dew_snail':
      drawDewSnail(ctx, c, t, isCheering, cheerFrac);
      break;
    case 'toy_jackbox':
      drawToyJackbox(ctx, c, t, isCheering, cheerFrac);
      break;
    case 'cloud_buddy':
      drawCloudBuddy(ctx, c, t, isCheering, cheerFrac);
      break;
    case 'portal_sprite':
    default:
      drawPortalSprite(ctx, c, t, isCheering, cheerFrac);
      break;
  }
}

/**
 * Offscreen cached bitmap for idle (non-cheering) critters (tight bounds to minimize fill-rate!).
 * Turns 25-40 Canvas path/roundRect/stroke calls per idle critter into ONE tight drawImage!
 */
const IDLE_CRITTER_BOUNDS = {
  rink_fans:     { w: 96,  h: 86,  ox: 48, oy: 34 },
  traffic_light: { w: 76,  h: 94,  ox: 38, oy: 50 },
  pit_cone:      { w: 68,  h: 72,  ox: 34, oy: 32 },
  waving_crab:   { w: 94,  h: 78,  ox: 47, oy: 38 },
  pirate_ship:   { w: 228, h: 204, ox: 114, oy: 132 },
  soup_pot:      { w: 78,  h: 82,  ox: 39, oy: 42 },
  winking_moon:  { w: 100, h: 100, ox: 50, oy: 50 },
  world_penguin:      { w: 84,  h: 78,  ox: 38, oy: 38 },
  eiffel_tower:       { w: 120, h: 142, ox: 60, oy: 92 },
  egyptian_pyramids:  { w: 146, h: 116, ox: 73, oy: 66 },
  statue_of_liberty:  { w: 122, h: 144, ox: 61, oy: 92 },
  mount_fuji:         { w: 144, h: 118, ox: 72, oy: 68 },
  canada_maple_tower: { w: 126, h: 146, ox: 63, oy: 94 },
  dew_snail:     { w: 74,  h: 70,  ox: 37, oy: 30 },
  toy_jackbox:   { w: 72,  h: 80,  ox: 36, oy: 40 },
  cloud_buddy:   { w: 74,  h: 70,  ox: 37, oy: 30 },
  portal_sprite: { w: 74,  h: 74,  ox: 37, oy: 34 },
};

function getIdleCritterSprite(c) {
  if (typeof document === 'undefined') return null;
  const key = `${c.kind}:${c.facing >= 0 ? 1 : -1}`;
  let entry = idleCritterCache.get(key);
  if (entry) return entry;
  const b = IDLE_CRITTER_BOUNDS[c.kind] || { w: 96, h: 88, ox: 48, oy: 48 };
  const off = document.createElement('canvas');
  off.width = b.w;
  off.height = b.h;
  const octx = off.getContext('2d');
  if (!octx) return null;
  octx.translate(b.ox, b.oy);
  // Shadow baked into idle bitmap
  octx.fillStyle = 'rgba(4, 14, 34, 0.26)';
  octx.beginPath();
  octx.ellipse(0, c.radius * 0.78, c.radius * 0.92, c.radius * 0.28, 0, 0, Math.PI * 2);
  octx.fill();
  drawCritterArt(octx, { ...c, phase: 0 }, 0, false, 0);
  entry = { canvas: off, w: b.w, h: b.h, ox: b.ox, oy: b.oy };
  idleCritterCache.set(key, entry);
  return entry;
}

/**
 * Draw all interactive background critters / props for the active realm.
 */
export function drawRealmCritters(ctx, state, t, minX = -Infinity, maxX = Infinity, minY = -Infinity, maxY = Infinity) {
  const critters = state.critters;
  if (!Array.isArray(critters) || critters.length === 0) return;

  for (let i = 0; i < critters.length; i++) {
    const c = critters[i];
    if (c.x < minX || c.x > maxX || c.y < minY || c.y > maxY) continue;
    const cheerFrac = c.cheerTimer > 0 ? Math.min(1, c.cheerTimer / Math.max(0.1, c.cheerDuration || 2.4)) : 0;
    const isCheering = cheerFrac > 0.01;

    // Fast path for idle critters: 1 tight cached drawImage blit (zero per-frame save/restore/strokes!)
    if (!isCheering) {
      const idleEntry = getIdleCritterSprite(c);
      if (idleEntry) {
        const bob = Math.sin(t * 2.4 + c.phase) * 2.2;
        ctx.drawImage(idleEntry.canvas, Math.round(c.x - idleEntry.ox), Math.round(c.y - idleEntry.oy - bob));
        continue;
      }
    }

    const bounce = c.kind === 'pirate_ship'
      ? Math.sin(t * 2.2 + c.phase) * 1.6
      : (isCheering ? Math.abs(Math.sin(t * 14 + c.id)) * 12 * cheerFrac : Math.sin(t * 2.4 + c.phase) * 2.2);

    ctx.save();
    ctx.translate(c.x, c.y);

    // Subtle ground shadow + happy golden glow aura when waving/cheering!
    ctx.fillStyle = 'rgba(4, 14, 34, 0.26)';
    ctx.beginPath();
    ctx.ellipse(0, c.radius * 0.78, c.radius * 0.92, c.radius * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isCheering) {
      drawCachedGlow(ctx, 'critter_cheer_gold', 0, -bounce * 0.4, c.radius * 2.0, GLOW_CHEER_GOLD, 0.75 * cheerFrac + 0.25);
    }

    ctx.translate(0, -bounce);
    drawCritterArt(ctx, c, t, isCheering, cheerFrac);

    // Celebratory floating sparkle stars right over the cheering critter!
    if (isCheering) {
      const spColors = ['#fde047', '#38f8ff', '#ff52d9'];
      for (let k = 0; k < 3; k++) {
        const a = -Math.PI * 0.8 + k * 0.8 + Math.sin(t * 9 + k) * 0.2;
        const sr = c.radius * (1.28 + Math.sin(t * 11 + k * 2) * 0.14);
        drawCachedStar(ctx, Math.cos(a) * sr, Math.sin(a) * sr - 6, 6.5 * cheerFrac + 3, spColors[k]);
      }
    }

    ctx.restore();
  }
}

function drawWavingCrab(ctx, c, t, isCheering, cheerFrac) {
  const wave = isCheering ? Math.sin(t * 22 + c.id) * 0.52 : Math.sin(t * 3.2 + c.phase) * 0.14;
  // Little sandy coral rock the shy crab peeks behind
  ctx.fillStyle = '#d97706';
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 18, 34, 14, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crab legs
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    for (let l = 0; l < 2; l++) {
      ctx.beginPath();
      ctx.moveTo(s * 14, 6 + l * 4);
      ctx.lineTo(s * (25 + l * 4), 12 + l * 3 + Math.sin(t * 10 + l) * (isCheering ? 3 : 0.8));
      ctx.stroke();
    }
  }

  // Big waving claws held wide open clear of eye stalks!
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 20, -2);
    ctx.rotate(s * (0.28 + (isCheering ? 0.16 : 0)) + wave * s);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(s * 12, -16);
    ctx.stroke();
    // Pincer claw
    ctx.fillStyle = '#ff595e';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(s * 14, -21, 9.5, 0.35, Math.PI * 1.85);
    ctx.lineTo(s * 14, -21);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Glossy coral-red shell body
  ctx.fillStyle = '#ff595e';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 2, 22, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Shell shine
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.beginPath();
  ctx.ellipse(-6, -4, 8, 4, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Tall cute eye stalks!
  for (const s of [-1, 1]) {
    ctx.strokeStyle = '#ff595e';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(s * 7, -10);
    ctx.lineTo(s * 9, -20);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(s * 9, -21, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(s * 9 + c.facing * 1.2, -21, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(s * 9 + 1.4, -22.4, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rosy cheeks + big happy smile!
  ctx.fillStyle = 'rgba(255, 180, 210, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-11, 4, 3.6, 2.2, 0, 0, Math.PI * 2);
  ctx.ellipse(11, 4, 3.6, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  if (isCheering) {
    ctx.arc(0, 3, 7, 0.15, Math.PI - 0.15);
  } else {
    ctx.arc(0, 3, 5.5, 0.25, Math.PI - 0.25);
  }
  ctx.stroke();
}

function drawSunkenPirateShip(ctx, c, t, isCheering, cheerFrac) {
  const octPop = isCheering ? Math.max(0.82, Math.min(1, c.octopusPop || cheerFrac)) : 0;
  const sway = Math.sin(t * 2.4 + c.phase) * 0.02;

  // 1. Soft sunlit sandy seabed mound + colorful reef coral sprigs anchoring the ship to the ocean floor!
  ctx.fillStyle = '#d97706';
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 42, 86, 20, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Friendly swaying teal & coral sea-plants beside the sunken keel
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  for (const [sx, sh] of [[-70, 28], [-58, 22], [66, 30], [76, 21]]) {
    const lean = Math.sin(t * 2.8 + sx) * 4;
    ctx.beginPath();
    ctx.moveTo(sx, 40);
    ctx.quadraticCurveTo(sx + lean, 40 - sh * 0.55, sx + lean * 1.4, 40 - sh);
    ctx.stroke();
  }

  // Ship group gently tilted like a cozy storybook sunken galleon!
  ctx.save();
  ctx.rotate(-0.08 + sway);

  // 2. Wooden main mast + striped sail + smiling golden-star pennant cleanly on the LEFT half (-30)!
  // (Gives the waving octopus its own wide-open unobstructed hero stage on the RIGHT half!)
  ctx.fillStyle = '#78350f';
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-34, -92, 11, 98, 4);
  ctx.fill();
  ctx.stroke();

  // Billowing patched cream-and-coral striped cartoon sail leaning left
  const billow = Math.sin(t * 3.1 + c.phase) * 3.5;
  ctx.fillStyle = '#fffbeb';
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-30, -76);
  ctx.quadraticCurveTo(-72 - billow, -60, -64 - billow, -24);
  ctx.lineTo(-30, -28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cheerful coral-red horizontal sail stripe
  ctx.fillStyle = '#ff595e';
  ctx.beginPath();
  ctx.moveTo(-31, -60);
  ctx.quadraticCurveTo(-64 - billow * 0.8, -51, -62 - billow * 0.8, -42);
  ctx.lineTo(-31, -46);
  ctx.closePath();
  ctx.fill();

  // Kid-friendly golden star pennant waving at the mast tip (zero scary skulls!)
  const flagWave = Math.sin(t * (isCheering ? 12 : 4.2)) * 4;
  ctx.fillStyle = '#7c3aed';
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-26, -92);
  ctx.lineTo(14, -84 + flagWave);
  ctx.lineTo(5, -75 + flagWave * 0.7);
  ctx.lineTo(-26, -77);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  drawCachedStar(ctx, -10, -83 + flagWave * 0.5, 5.8, '#fde047');

  // 3. Cheerful Waving Octopus! Positioned clearly in open water on the RIGHT deck (+30)!
  const octY = isCheering ? (-28 - octPop * 26 + Math.sin(t * 10) * 3) : -14;
  const octX = 28;
  ctx.save();
  ctx.translate(octX, octY);

  // 4 thick bouncy magenta-purple tentacles waving enthusiastically with cute pale suction highlights!
  const waveAmp = isCheering ? 0.68 : 0.14;
  const waveFreq = isCheering ? 13 : 3.2;
  ctx.lineCap = 'round';
  const tentacleSpecs = [
    { x: -19, y: 10, dir: -1, up: isCheering ? -28 : -4 },
    { x: -8,  y: 14, dir: -1, up: isCheering ? -14 : 4 },
    { x: 8,   y: 14, dir: 1,  up: isCheering ? -14 : 4 },
    { x: 19,  y: 10, dir: 1,  up: isCheering ? -28 : -4 },
  ];
  for (let i = 0; i < tentacleSpecs.length; i++) {
    const ts = tentacleSpecs[i];
    const wv = Math.sin(t * waveFreq + i * 1.45) * (isCheering ? 13 : 3);
    const tipX = ts.x + ts.dir * 30;
    const tipY = ts.y + ts.up + wv;
    const ctrlX = ts.x + ts.dir * 18;
    const ctrlY = ts.y + ts.up * 0.52 + wv * waveAmp;
    // Crisp white sticker rim under each waving tentacle for ultra-clear silhouette!
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 12.5;
    ctx.beginPath();
    ctx.moveTo(ts.x, ts.y);
    ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
    ctx.stroke();

    ctx.strokeStyle = '#c026d3';
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(ts.x, ts.y);
    ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
    ctx.stroke();

    ctx.strokeStyle = '#f5d0fe';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(ts.x + ts.dir * 4, ts.y + 1);
    ctx.quadraticCurveTo(ctrlX, ctrlY, tipX - ts.dir * 2, tipY);
    ctx.stroke();
  }

  // Plump glossy cartoon octopus head!
  ctx.fillStyle = '#d946ef';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 23, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Cute dome highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.44)';
  ctx.beginPath();
  ctx.ellipse(-7, -7, 7.5, 4.4, -0.4, 0, Math.PI * 2);
  ctx.fill();

  // Jaunty red-and-gold pirate bandana on the octopus!
  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, -5, 19.5, Math.PI * 1.06, Math.PI * 1.94);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Big twinkling friendly octopus eyes + rosy cheeks + huge beaming smile!
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(s * 7.8, 0.5, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(s * 7.8 + 0.8, 0.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(s * 7.8 + 2.1, -1.4, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 182, 213, 0.85)';
  ctx.beginPath();
  ctx.ellipse(-13, 7, 4, 2.4, 0, 0, Math.PI * 2);
  ctx.ellipse(13, 7, 4, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#581c87';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  if (isCheering) {
    ctx.arc(0, 6.5, 7.8, 0.1, Math.PI - 0.1);
  } else {
    ctx.arc(0, 6.5, 5.2, 0.25, Math.PI - 0.25);
  }
  ctx.stroke();
  ctx.restore();

  // 4. Overflowing golden treasure chest sitting on the left bow deck!
  ctx.fillStyle = '#92400e';
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-60, -14, 28, 18, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  for (const cx of [-53, -46, -39]) {
    ctx.beginPath();
    ctx.arc(cx, -14, 4.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Warm storybook curved wooden galleon hull + golden trim rail + gleaming brass portholes!
  ctx.fillStyle = '#b45309';
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-74, -4);
  ctx.lineTo(76, -10);
  ctx.quadraticCurveTo(68, 34, 40, 38);
  ctx.lineTo(-44, 38);
  ctx.quadraticCurveTo(-66, 32, -74, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Horizontal wooden plank accent band + golden trim stripe
  ctx.fillStyle = '#92400e';
  ctx.beginPath();
  ctx.roundRect(-64, 14, 128, 12, 5);
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(-72, 1);
  ctx.lineTo(74, -4);
  ctx.stroke();

  // 3 glowing round brass portholes (shimmering warm gold when cheering!)
  for (const px of [-36, 0, 36]) {
    ctx.fillStyle = isCheering ? '#fde047' : '#38bdf8';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, 16, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.beginPath();
    ctx.arc(px - 2.6, 13.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Rising golden bubbles floating cleanly from bow & stern (framing the waving octopus!)
  if (isCheering) {
    const bubbleXs = [-58, -44, -18, 62, 74];
    for (let b = 0; b < bubbleXs.length; b++) {
      const bf = ((t * 0.95 + b * 0.21) % 1);
      const bx = bubbleXs[b] + Math.sin(t * 5 + b * 2) * 6;
      const by = -22 - bf * 78;
      const br = 5 + (b % 3) * 2.4;
      ctx.fillStyle = 'rgba(253, 224, 71, 0.72)';
      ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawTrafficLight(ctx, c, t, isCheering, cheerFrac) {
  const tilt = isCheering ? Math.sin(t * 18 + c.id) * 0.14 : Math.sin(t * 2 + c.phase) * 0.025;
  ctx.save();
  ctx.rotate(tilt);

  // Cute grassy curb base & steel pole
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  ctx.fillRect(-5, 10, 10, 26);
  ctx.strokeRect(-5, 10, 10, 26);
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.ellipse(0, 35, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Waving checkered cheer flag popping out the side when GREEN!
  if (isCheering) {
    ctx.save();
    ctx.translate(18, -14);
    ctx.rotate(-0.4 + Math.sin(t * 20) * 0.32);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(14, -18);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.6;
    ctx.fillRect(10, -24, 18, 12);
    ctx.strokeRect(10, -24, 18, 12);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(10, -24, 6, 6);
    ctx.fillRect(22, -24, 6, 6);
    ctx.fillRect(16, -18, 6, 6);
    ctx.restore();
  }

  // Glossy cartoon yellow traffic light housing
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-18, -36, 36, 52, 10);
  ctx.fill();
  ctx.stroke();

  // Inner dark visor face
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(-13, -31, 26, 42, 7);
  ctx.fill();

  const isGreen = c.lightState === 'green' || isCheering;

  // Red lens (dim when green, soft when amber)
  ctx.fillStyle = isGreen ? '#450a0a' : '#7f1d1d';
  ctx.beginPath();
  ctx.arc(0, -22, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Amber lens (glows softly in idle)
  if (!isGreen) {
    drawCachedGlow(ctx, 'tl_amber', 0, -10, 18, GLOW_AMBER_LIGHT, 0.8 + Math.sin(t * 4) * 0.2);
  }
  ctx.fillStyle = isGreen ? '#451a03' : '#fde047';
  ctx.beginPath();
  ctx.arc(0, -10, 5.8, 0, Math.PI * 2);
  ctx.fill();

  // GREEN lens (explodes into bright radiant green sparkle when you honk or drive nearby!)
  if (isGreen) {
    drawCachedGlow(ctx, 'tl_green', 0, 2, 34, GLOW_GREEN_LIGHT, 0.9 + Math.sin(t * 16) * 0.1);
  }
  ctx.fillStyle = isGreen ? '#4ade80' : '#14532d';
  ctx.beginPath();
  ctx.arc(0, 2, isGreen ? 6.8 : 5.5, 0, Math.PI * 2);
  ctx.fill();
  if (isGreen) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-2, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cute friendly cartoon eyes peeking above the top hood!
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(s * 7, -38, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(s * 7 + c.facing * 1.2, -38, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPitCone(ctx, c, t, isCheering) {
  const wiggle = isCheering ? Math.sin(t * 20) * 0.2 : Math.sin(t * 2.5 + c.phase) * 0.04;
  ctx.save();
  ctx.rotate(wiggle);
  // Base
  ctx.fillStyle = '#ea580c';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-22, 12, 44, 10, 5);
  ctx.fill();
  ctx.stroke();
  // Cone body
  ctx.fillStyle = '#fb923c';
  ctx.beginPath();
  ctx.moveTo(-16, 14);
  ctx.lineTo(-5, -24);
  ctx.lineTo(5, -24);
  ctx.lineTo(16, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // White reflective stripe
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-11, -1);
  ctx.lineTo(-8, -11);
  ctx.lineTo(8, -11);
  ctx.lineTo(11, -1);
  ctx.closePath();
  ctx.fill();
  // Cute happy eyes & smile
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-5, -6, 2.3, 0, Math.PI * 2);
  ctx.arc(5, -6, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7c2d12';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 3, 5, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.restore();
}

function drawRinkFans(ctx, c, t, isCheering) {
  // Mini arena rail bench
  ctx.fillStyle = '#1e3a8a';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-42, 8, 84, 16, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(-38, 14, 76, 4);

  // 3 adorable hockey fans doing a staggered stadium Mexican wave!
  const jerseys = ['#ef4444', '#38bdf8', '#fde047'];
  for (let i = 0; i < 3; i++) {
    const fx = (i - 1) * 26;
    const waveJump = isCheering ? Math.max(0, Math.sin(t * 14 - i * 1.15)) * 16 : Math.sin(t * 2.8 + i) * 1.8;
    const armUp = isCheering ? -18 - Math.max(0, Math.sin(t * 14 - i * 1.15)) * 10 : -4;
    ctx.save();
    ctx.translate(fx, -waveJump);
    // Arms + pom-poms waving!
    ctx.strokeStyle = jerseys[i];
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, 2); ctx.lineTo(-13, armUp);
    ctx.moveTo(8, 2); ctx.lineTo(13, armUp);
    ctx.stroke();
    if (isCheering) {
      ctx.fillStyle = i === 2 ? '#ff52d9' : '#fde047';
      ctx.beginPath();
      ctx.arc(-13, armUp, 5, 0, Math.PI * 2);
      ctx.arc(13, armUp, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Torso
    ctx.fillStyle = jerseys[i];
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-9, -4, 18, 16, 6);
    ctx.fill();
    ctx.stroke();
    // Cute bear/penguin head + beanie
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath();
    ctx.arc(0, -12, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = jerseys[i];
    ctx.beginPath();
    ctx.arc(0, -15, 8.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -24, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Eyes
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-3, -12, 1.6, 0, Math.PI * 2);
    ctx.arc(3, -12, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawSoupPot(ctx, c, t, isCheering) {
  const rattle = isCheering ? Math.sin(t * 28) * 6 : Math.sin(t * 6 + c.phase) * 1.4;
  const lidLift = isCheering ? 12 + Math.abs(Math.sin(t * 16)) * 10 : 2 + Math.abs(Math.sin(t * 3 + c.phase)) * 2.5;

  // Steam puffs rising when lid rattles!
  for (let s = 0; s < 3; s++) {
    const p = ((t * (isCheering ? 2.6 : 1.0) + s * 0.33) % 1);
    ctx.fillStyle = `rgba(255, 255, 255, ${(1 - p) * (isCheering ? 0.72 : 0.35)})`;
    ctx.beginPath();
    ctx.arc((s - 1) * 11 + Math.sin(t * 5 + s) * 4, -18 - p * 34, 5 + p * 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pot side handles
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-24, 2, 7, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(24, 2, 7, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();

  // Cheerful red soup pot body
  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-24, -10, 48, 32, [6, 6, 16, 16]);
  ctx.fill();
  ctx.stroke();

  // Happy kawaii eyes & blush on the pot!
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-9, 4, 4.8, 0, Math.PI * 2);
  ctx.arc(9, 4, 4.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-8.5, 4, 2.5, 0, Math.PI * 2);
  ctx.arc(9.5, 4, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 10, 6, 0.15, Math.PI - 0.15);
  ctx.stroke();

  // Golden rattling lid popping up!
  ctx.save();
  ctx.translate(0, -12 - lidLift);
  ctx.rotate(rattle * 0.045);
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 27, 8, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.arc(0, -10, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawWinkingMoon(ctx, c, t, isCheering) {
  const rock = isCheering ? Math.sin(t * 14) * 0.22 : Math.sin(t * 2.2 + c.phase) * 0.07;
  drawCachedGlow(ctx, 'moon_critter_glow', 0, 0, 48, GLOW_MOON_SOFT, isCheering ? 0.95 : 0.65);

  ctx.save();
  ctx.rotate(rock);
  // Warm golden cheese moon disc
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#fffbeb';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute moon craters
  ctx.fillStyle = 'rgba(217, 119, 6, 0.28)';
  ctx.beginPath(); ctx.arc(-13, -8, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(14, 9, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-11, 12, 3.2, 0, Math.PI * 2); ctx.fill();

  // Starry nightcap hat on top!
  ctx.fillStyle = '#7c3aed';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-16, -20);
  ctx.quadraticCurveTo(0, -44, 22, -30);
  ctx.lineTo(14, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  drawCachedStar(ctx, 22, -30, 7, '#38f8ff');

  // Left eye (wide open bright), Right eye (playful WINK when cheering!)
  ctx.fillStyle = '#1e1b4b';
  ctx.beginPath();
  ctx.arc(-8, -2, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-7, -3.4, 1.4, 0, Math.PI * 2);
  ctx.fill();

  if (isCheering) {
    ctx.strokeStyle = '#1e1b4b';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(8, -1, 4.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.arc(8, -2, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(9, -3.4, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rosy cheeks + cheerful moon grin!
  ctx.fillStyle = 'rgba(244, 114, 182, 0.55)';
  ctx.beginPath();
  ctx.ellipse(-14, 5, 3.8, 2.2, 0, 0, Math.PI * 2);
  ctx.ellipse(14, 5, 3.8, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 5, 7.5, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.restore();
}

function drawWorldPenguin(ctx, c, t, isCheering) {
  const flap = isCheering ? Math.sin(t * 22) * 0.65 : Math.sin(t * 3 + c.phase) * 0.14;
  // Waving travel flag held in flipper!
  ctx.save();
  ctx.translate(16, 0);
  ctx.rotate(-0.2 + flap * 0.65);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.lineTo(0, -28);
  ctx.stroke();
  ctx.fillStyle = '#22c55e';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -28);
  ctx.lineTo(22, -21);
  ctx.lineTo(0, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Feet
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.ellipse(-7, 21, 7, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(7, 21, 7, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flapping flippers
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.save(); ctx.translate(-15, 2); ctx.rotate(-0.6 - flap); ctx.beginPath(); ctx.ellipse(-4, 0, 9, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.save(); ctx.translate(15, 2); ctx.rotate(0.6 + flap); ctx.beginPath(); ctx.ellipse(4, 0, 9, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();

  // Penguin body & white tummy
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 2, 17, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, 6, 11, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cheerful red explorer scarf
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.roundRect(-13, -8, 26, 6, 3);
  ctx.fill();

  // Eyes & orange beak
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-5.5, -10, 3.6, 0, Math.PI * 2); ctx.arc(5.5, -10, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath(); ctx.arc(-5, -10, 2, 0, Math.PI * 2); ctx.arc(6, -10, 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fb923c';
  ctx.beginPath(); ctx.moveTo(-4, -6); ctx.lineTo(4, -6); ctx.lineTo(0, -1); ctx.closePath(); ctx.fill();
}

/**
 * Helper: crisp tiny waving country flag mounted on a golden pole beside each World Map Landmark!
 */
function drawWavingLandmarkFlag(ctx, x, y, t, isCheering, style) {
  const wave = isCheering ? Math.sin(t * 22) * 0.28 : Math.sin(t * 4.5 + x) * 0.08;
  const flutter = isCheering ? Math.sin(t * 24) * 3.5 : Math.sin(t * 5 + y) * 1.2;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(wave);

  // Pole + shiny golden finial ball
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.lineTo(0, -24);
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(0, -26, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Waving flag cloth (28x18)
  const fw = 28;
  const fh = 18;
  const fy = -24;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(1, fy);
  ctx.quadraticCurveTo(fw * 0.5, fy + flutter, fw, fy - flutter * 0.6);
  ctx.lineTo(fw, fy + fh - flutter * 0.6);
  ctx.quadraticCurveTo(fw * 0.5, fy + fh + flutter, 1, fy + fh);
  ctx.closePath();
  ctx.clip();

  if (style === 'france') {
    ctx.fillStyle = '#2563eb'; ctx.fillRect(1, fy - 4, fw / 3, fh + 8);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(1 + fw / 3, fy - 4, fw / 3, fh + 8);
    ctx.fillStyle = '#ef4444'; ctx.fillRect(1 + (fw * 2) / 3, fy - 4, fw / 3 + 2, fh + 8);
  } else if (style === 'canada') {
    ctx.fillStyle = '#ef4444'; ctx.fillRect(1, fy - 4, fw * 0.26, fh + 8);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(1 + fw * 0.26, fy - 4, fw * 0.48, fh + 8);
    ctx.fillStyle = '#ef4444'; ctx.fillRect(1 + fw * 0.74, fy - 4, fw * 0.28, fh + 8);
    // Crisp iconic red Maple Leaf in center!
    ctx.fillStyle = '#dc2626';
    const mx = 1 + fw * 0.5;
    const my = fy + fh * 0.52;
    ctx.beginPath();
    ctx.moveTo(mx, my - 6.2);
    ctx.lineTo(mx + 2, my - 2.2);
    ctx.lineTo(mx + 5.4, my - 2.6);
    ctx.lineTo(mx + 3.6, my + 0.6);
    ctx.lineTo(mx + 5, my + 2.4);
    ctx.lineTo(mx + 1, my + 2);
    ctx.lineTo(mx + 0.8, my + 5.5);
    ctx.lineTo(mx - 0.8, my + 5.5);
    ctx.lineTo(mx - 1, my + 2);
    ctx.lineTo(mx - 5, my + 2.4);
    ctx.lineTo(mx - 3.6, my + 0.6);
    ctx.lineTo(mx - 5.4, my - 2.6);
    ctx.lineTo(mx - 2, my - 2.2);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'usa') {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(1, fy - 4, fw + 2, fh + 8);
    ctx.fillStyle = '#ef4444';
    for (let s = 0; s < 5; s++) {
      ctx.fillRect(1, fy + s * 4, fw + 2, 2);
    }
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(1, fy - 2, fw * 0.44, fh * 0.58);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(5.5, fy + 3.5, 1.1, 0, Math.PI * 2);
    ctx.arc(10.5, fy + 3.5, 1.1, 0, Math.PI * 2);
    ctx.arc(8, fy + 6.8, 1.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'japan') {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(1, fy - 4, fw + 2, fh + 8);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(1 + fw * 0.5, fy + fh * 0.5, 5.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Egypt tricolor (red, white with golden emblem, dark navy)
    ctx.fillStyle = '#ef4444'; ctx.fillRect(1, fy - 3, fw + 2, fh * 0.36 + 3);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(1, fy + fh * 0.34, fw + 2, fh * 0.34);
    ctx.fillStyle = '#1e293b'; ctx.fillRect(1, fy + fh * 0.66, fw + 2, fh * 0.4 + 2);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.arc(1 + fw * 0.5, fy + fh * 0.5, 2.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Crisp white sticker outline around the flag cloth
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(1, fy);
  ctx.quadraticCurveTo(fw * 0.5, fy + flutter, fw, fy - flutter * 0.6);
  ctx.lineTo(fw, fy + fh - flutter * 0.6);
  ctx.quadraticCurveTo(fw * 0.5, fy + fh + flutter, 1, fy + fh);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawLandmarkPedestal(ctx, rx, color = '#4ade80') {
  ctx.fillStyle = color;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 26, rx, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawEiffelTower(ctx, c, t, isCheering) {
  const sway = isCheering ? Math.sin(t * 16 + c.id) * 0.14 : Math.sin(t * 2.2 + c.phase) * 0.025;
  const scX = isCheering ? 1 + Math.sin(t * 18) * 0.09 : 1;
  const scY = isCheering ? 1 - Math.sin(t * 18) * 0.08 : 1;

  drawLandmarkPedestal(ctx, 36, '#22c55e');

  ctx.save();
  ctx.translate(0, 24);
  ctx.rotate(sway);
  ctx.scale(scX, scY);

  // Iconic wrought-iron Eiffel Tower silhouette (warm Parisian gold-bronze with crisp white sticker rim!)
  ctx.fillStyle = '#d97706';
  ctx.strokeStyle = '#fffbeb';
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.quadraticCurveTo(-13, -36, -4.5, -86);
  ctx.lineTo(0, -104);
  ctx.lineTo(4.5, -86);
  ctx.quadraticCurveTo(13, -36, 26, 0);
  ctx.lineTo(13, 0);
  ctx.quadraticCurveTo(0, -24, -13, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner golden lattice highlight & criss-cross beams
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-16, -24); ctx.lineTo(16, -24);
  ctx.moveTo(-11, -50); ctx.lineTo(11, -50);
  ctx.moveTo(-12, -26); ctx.lineTo(8, -48);
  ctx.moveTo(12, -26);  ctx.lineTo(-8, -48);
  ctx.moveTo(-8, -52);  ctx.lineTo(4, -76);
  ctx.moveTo(8, -52);   ctx.lineTo(-4, -76);
  ctx.stroke();

  // Observation deck platforms
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-20, -27, 40, 6.5, 3);
  ctx.roundRect(-13, -53, 26, 5.5, 3);
  ctx.fill();
  ctx.stroke();

  // Sparkling beacon tip at the top!
  if (isCheering) {
    drawCachedStar(ctx, 0, -106, 11, '#fde047');
  } else {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -105, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cute joyful eyes & grin on the first deck when cheering!
  if (isCheering) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(-6, -37, 2.5, 0, Math.PI * 2); ctx.arc(6, -37, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fffbeb'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, -34, 5, 0.15, Math.PI - 0.15); ctx.stroke();
  }
  ctx.restore();

  // Tiny waving French tricolor flag beside the base!
  drawWavingLandmarkFlag(ctx, 25, 10, t, isCheering, 'france');
}

function drawEgyptianPyramids(ctx, c, t, isCheering) {
  const hop = isCheering ? Math.sin(t * 16 + c.id) * 0.08 : 0;
  const scX = 1 + hop;
  const scY = 1 - hop * 0.85;

  // Warm golden desert sand mound pedestal
  drawLandmarkPedestal(ctx, 48, '#facc15');

  ctx.save();
  ctx.translate(0, 24);
  ctx.scale(scX, scY);

  // Back-left medium Pyramid of Giza
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#fffbeb';
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-46, 0);
  ctx.lineTo(-18, -46);
  ctx.lineTo(6, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Shaded right face
  ctx.fillStyle = '#b45309';
  ctx.beginPath();
  ctx.moveTo(-18, -46);
  ctx.lineTo(-10, 0);
  ctx.lineTo(6, 0);
  ctx.closePath();
  ctx.fill();

  // Hero front-right Great Pyramid!
  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-16, 4);
  ctx.lineTo(14, -58);
  ctx.lineTo(44, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Rich warm shaded right face
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.moveTo(14, -58);
  ctx.lineTo(24, 4);
  ctx.lineTo(44, 4);
  ctx.closePath();
  ctx.fill();
  // Gleaming golden pyramidion capstone & stone block courses
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.moveTo(8.5, -46);
  ctx.lineTo(14, -58);
  ctx.lineTo(19.5, -46);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(146, 64, 14, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-4, -18); ctx.lineTo(20, -18);
  ctx.moveTo(2, -32);  ctx.lineTo(18, -32);
  ctx.stroke();

  // Adorable tiny green oasis palm tree on the left!
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-38, 2); ctx.quadraticCurveTo(-44, -14, -36, -24); ctx.stroke();
  ctx.fillStyle = '#22c55e';
  for (const ang of [-2.4, -1.4, -0.3, 0.5]) {
    ctx.save(); ctx.translate(-36, -24); ctx.rotate(ang);
    ctx.beginPath(); ctx.ellipse(9, 0, 10, 3.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Cheerful cartoon sun winking over the pyramids when cheering!
  if (isCheering) {
    drawCachedStar(ctx, 14, -66, 10, '#fde047');
  }
  ctx.restore();

  // Tiny waving Egyptian flag beside the pyramids!
  drawWavingLandmarkFlag(ctx, -40, 12, t, isCheering, 'egypt');
}

function drawStatueOfLiberty(ctx, c, t, isCheering) {
  const sway = isCheering ? Math.sin(t * 16 + c.id) * 0.13 : Math.sin(t * 2.1 + c.phase) * 0.025;
  drawLandmarkPedestal(ctx, 34, '#38bdf8');

  ctx.save();
  ctx.translate(0, 24);
  ctx.rotate(sway);

  // Stone Liberty Island pedestal
  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-20, -20, 40, 22, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(-15, -14, 30, 12);

  // Iconic copper-mint Lady Liberty draped robe!
  ctx.fillStyle = '#2dd4bf';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-15, -20);
  ctx.lineTo(-11, -64);
  ctx.lineTo(11, -64);
  ctx.lineTo(15, -20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Draped toga folds
  ctx.strokeStyle = '#0f766e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-8, -56); ctx.lineTo(10, -34);
  ctx.moveTo(-10, -42); ctx.lineTo(11, -24);
  ctx.stroke();

  // Tablet held in left arm
  ctx.fillStyle = '#5eead4';
  ctx.strokeStyle = '#0f766e';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-17, -54, 10, 14, 2);
  ctx.fill();
  ctx.stroke();

  // Raised right arm holding the GOLDEN TORCH high!
  const armWave = isCheering ? Math.sin(t * 22) * 0.28 : 0;
  ctx.save();
  ctx.translate(10, -60);
  ctx.rotate(-0.18 + armWave);
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(8, -28); ctx.stroke();
  // Torch cup
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(4, -28); ctx.lineTo(12, -28); ctx.lineTo(10, -21); ctx.lineTo(6, -21); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Glowing golden flame!
  ctx.fillStyle = '#fde047';
  ctx.beginPath(); ctx.moveTo(8, -42); ctx.quadraticCurveTo(15, -33, 8, -28); ctx.quadraticCurveTo(1, -33, 8, -42); ctx.fill();
  if (isCheering) {
    drawCachedStar(ctx, 8, -40, 10, '#fde047');
  }
  ctx.restore();

  // Head & iconic 7-ray Liberty Crown!
  ctx.fillStyle = '#2dd4bf';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(0, -73, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#99f6e4';
  ctx.lineWidth = 2.6;
  for (let s = -2; s <= 2; s++) {
    const a = -Math.PI * 0.5 + s * 0.42;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 9, -73 + Math.sin(a) * 9);
    ctx.lineTo(Math.cos(a) * 18, -73 + Math.sin(a) * 18);
    ctx.stroke();
  }
  // Happy tiny cartoon eyes & smile!
  ctx.fillStyle = '#0f172a';
  ctx.beginPath(); ctx.arc(-3.5, -73, 1.8, 0, Math.PI * 2); ctx.arc(3.5, -73, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#0f766e'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(0, -70, 3.8, 0.15, Math.PI - 0.15); ctx.stroke();
  ctx.restore();

  // Tiny waving US stars-and-stripes flag!
  drawWavingLandmarkFlag(ctx, -28, 12, t, isCheering, 'usa');
}

function drawMountFuji(ctx, c, t, isCheering) {
  const scX = isCheering ? 1 + Math.sin(t * 16) * 0.08 : 1;
  const scY = isCheering ? 1 - Math.sin(t * 16) * 0.07 : 1;

  drawLandmarkPedestal(ctx, 48, '#4ade80');

  ctx.save();
  ctx.translate(0, 24);
  ctx.scale(scX, scY);

  // Rising warm red-gold Japanese sun peeking cheerfully behind Mount Fuji!
  ctx.fillStyle = '#fb7185';
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(20, -44, isCheering ? 18 : 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Iconic graceful symmetrical indigo-blue Mount Fuji volcano cone!
  ctx.fillStyle = '#2563eb';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-46, 2);
  ctx.quadraticCurveTo(-24, -18, -10, -56);
  ctx.lineTo(10, -56);
  ctx.quadraticCurveTo(24, -18, 46, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crisp scalloped white snow-cap on Mount Fuji's peak!
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-10, -56);
  ctx.lineTo(10, -56);
  ctx.lineTo(20, -34);
  ctx.lineTo(10, -39);
  ctx.lineTo(0, -31);
  ctx.lineTo(-10, -39);
  ctx.lineTo(-20, -34);
  ctx.closePath();
  ctx.fill();

  // Pink sakura cherry-blossom tree puffs tucked beside the mountain foot!
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(-36, 4); ctx.lineTo(-34, -14); ctx.stroke();
  ctx.fillStyle = '#f9a8d4';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-40, -16, 8, 0, Math.PI * 2);
  ctx.arc(-28, -16, 7.5, 0, Math.PI * 2);
  ctx.arc(-34, -23, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (isCheering) {
    // Happy kawaii eyes on Mount Fuji when cheering!
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-9, -20, 3.2, 0, Math.PI * 2); ctx.arc(9, -20, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(-9, -20, 1.8, 0, Math.PI * 2); ctx.arc(9, -20, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, -16, 5, 0.15, Math.PI - 0.15); ctx.stroke();
  }
  ctx.restore();

  // Tiny waving Japanese flag!
  drawWavingLandmarkFlag(ctx, 30, 12, t, isCheering, 'japan');
}

function drawCanadaMapleTower(ctx, c, t, isCheering) {
  const sway = isCheering ? Math.sin(t * 16 + c.id) * 0.13 : Math.sin(t * 2.2 + c.phase) * 0.025;
  drawLandmarkPedestal(ctx, 38, '#22c55e');

  ctx.save();
  ctx.translate(0, 24);
  ctx.rotate(sway);

  // Sleek iconic Canadian CN Tower (crisp white concrete spire + glowing red/white SkyPod observation deck!)
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(-6, -64);
  ctx.lineTo(-3, -104);
  ctx.lineTo(3, -104);
  ctx.lineTo(6, -64);
  ctx.lineTo(14, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Iconic CN Tower round saucer observation pod!
  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, -64, 20, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(-13, -66.5, 26, 4.5);

  // Red-and-white spire tip beacon
  ctx.fillStyle = '#ef4444';
  ctx.beginPath(); ctx.arc(0, -106, 4.2, 0, Math.PI * 2); ctx.fill();
  if (isCheering) {
    drawCachedStar(ctx, 0, -106, 11, '#fde047');
  }

  // Proud bright red Maple Leaf badge gleaming on the tower base!
  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, -24, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -31);
  ctx.lineTo(2.4, -26.5);
  ctx.lineTo(6.5, -27);
  ctx.lineTo(4.2, -23.5);
  ctx.lineTo(5.8, -21);
  ctx.lineTo(1.2, -21.5);
  ctx.lineTo(1, -17.5);
  ctx.lineTo(-1, -17.5);
  ctx.lineTo(-1.2, -21.5);
  ctx.lineTo(-5.8, -21);
  ctx.lineTo(-4.2, -23.5);
  ctx.lineTo(-6.5, -27);
  ctx.lineTo(-2.4, -26.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Proud waving Canadian Maple Leaf flag right beside the tower!
  drawWavingLandmarkFlag(ctx, 20, 8, t, isCheering, 'canada');
}

function drawDewSnail(ctx, c, t, isCheering) {
  const wiggle = isCheering ? Math.sin(t * 20) * 4 : Math.sin(t * 3 + c.phase) * 1.2;
  // Soft mint snail body
  ctx.fillStyle = '#7bf1a8';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-24, 4, 48, 15, 8);
  ctx.fill();
  ctx.stroke();
  // Rainbow spiral shell!
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(-5, -4, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-5, -4, 10, 0, Math.PI * 1.65);
  ctx.stroke();
  // Cute wiggling eyestalks
  for (const dx of [14, 21]) {
    ctx.strokeStyle = '#7bf1a8';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(dx, 5);
    ctx.lineTo(dx + wiggle * 0.4, -10);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(dx + wiggle * 0.4, -12, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(dx + wiggle * 0.4 + 0.8, -12, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawToyJackbox(ctx, c, t, isCheering) {
  const pop = isCheering ? 16 + Math.abs(Math.sin(t * 16)) * 8 : 5 + Math.sin(t * 3 + c.phase) * 2;
  // Polka-dot toy box
  ctx.fillStyle = '#ec4899';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-20, 0, 40, 26, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.beginPath(); ctx.arc(-9, 13, 4.2, 0, Math.PI * 2); ctx.arc(9, 13, 4.2, 0, Math.PI * 2); ctx.fill();

  // Spring coil
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-6, -pop * 0.35);
  ctx.lineTo(6, -pop * 0.65);
  ctx.lineTo(0, -pop);
  ctx.stroke();

  // Smiling teddy popping out & waving!
  ctx.save();
  ctx.translate(0, -pop - 8);
  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(-10, -10, 5.5, 0, Math.PI * 2); ctx.arc(10, -10, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 12.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath(); ctx.arc(-4.5, -2, 2.2, 0, Math.PI * 2); ctx.arc(4.5, -2, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(0, 3, 4.5, 0.15, Math.PI - 0.15); ctx.stroke();
  ctx.restore();
}

function drawCloudBuddy(ctx, c, t, isCheering) {
  if (isCheering) {
    // Mini celebratory rainbow arc over the cloud buddy!
    const cols = ['#ff595e', '#fde047', '#38f8ff'];
    for (let i = 0; i < cols.length; i++) {
      ctx.strokeStyle = cols[i];
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 2, 34 - i * 4.5, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(-14, 4, 13, 0, Math.PI * 2);
  ctx.arc(14, 4, 13, 0, Math.PI * 2);
  ctx.arc(0, -4, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Cute rosy cheeks & happy eyes
  ctx.fillStyle = '#f472b6';
  ctx.beginPath(); ctx.ellipse(-11, 5, 3.6, 2, 0, 0, Math.PI * 2); ctx.ellipse(11, 5, 3.6, 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath(); ctx.arc(-6, -1, 2.5, 0, Math.PI * 2); ctx.arc(6, -1, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, 4, 5.5, 0.15, Math.PI - 0.15); ctx.stroke();
}

function drawPortalSprite(ctx, c, t, isCheering) {
  const spin = t * (isCheering ? 6.5 : 1.8) + c.phase;
  // Swirling mini-portal ring
  ctx.strokeStyle = '#38f8ff';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(0, 14, 24, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Dancing star-sprite body
  ctx.save();
  ctx.rotate(Math.sin(spin) * (isCheering ? 0.35 : 0.1));
  drawCachedStar(ctx, 0, -4, 24, '#ff52d9');
  drawCachedStar(ctx, 0, -4, 15, '#fde047');
  ctx.fillStyle = '#0f172a';
  ctx.beginPath(); ctx.arc(-4.5, -5, 2.4, 0, Math.PI * 2); ctx.arc(4.5, -5, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#701a75';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(0, -1, 4.5, 0.15, Math.PI - 0.15); ctx.stroke();
  ctx.restore();
}

/**
 * Draw an unmistakable, 100% ICON-ONLY glossy cartoon reaction bubble
 * floating above a hero doing the Silly Honk / Dance Emote!
 */
export function drawHeroEmoteBubble(ctx, player, visR, t) {
  if (!player || !(player.emoteTimer > 0)) return;
  const dur = Math.max(0.2, player.emoteDuration || 1.25);
  const frac = Math.max(0, Math.min(1, player.emoteTimer / dur));
  const popIn = Math.min(1, (1 - frac) * 7);
  const fadeOut = Math.min(1, frac * 3.5);
  const scale = (0.45 + popIn * 0.55) * (1 + Math.sin(t * 18) * 0.05);

  const bx = (player.facing >= 0 ? 1 : -1) * Math.min(54, visR * 0.95);
  const by = -visR * 1.48 - (1 - frac) * 18;
  const rx = 30;
  const ry = 22;

  ctx.save();
  ctx.globalAlpha = fadeOut;
  ctx.translate(bx, by);
  ctx.scale(scale, scale);

  // Glossy comic speech bubble body + tail pointing to hero
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Speech bubble tail
  const tailDir = player.facing >= 0 ? -1 : 1;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(tailDir * 10, ry - 4);
  ctx.lineTo(tailDir * 22, ry + 11);
  ctx.lineTo(tailDir * 2, ry - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cover seam inside bubble
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx - 2, ry - 2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Realm-specific icon-only cartoon symbol inside the bubble!
  const kind = player.emoteBubble || 'bubble_giggle';
  switch (kind) {
    case 'horn_honk':
    case 'goal_horn': {
      // Cartoon megaphone / brass truck horn + bold sound blast lines!
      ctx.fillStyle = kind === 'goal_horn' ? '#ef4444' : '#f59e0b';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-16, 4);
      ctx.lineTo(4, -10);
      ctx.lineTo(6, 10);
      ctx.lineTo(-16, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(5, 0, 4, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Sound wave lines
      ctx.strokeStyle = '#ff595e';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(12, -8); ctx.lineTo(20, -12);
      ctx.moveTo(13, 0); ctx.lineTo(22, 0);
      ctx.moveTo(12, 8); ctx.lineTo(20, 12);
      ctx.stroke();
      break;
    }
    case 'sneeze_pop': {
      // Comical starry kitchen popcorn/sneeze POP burst!
      drawCachedStar(ctx, -4, 0, 14, '#fb923c');
      drawCachedStar(ctx, -4, 0, 8, '#fde047');
      ctx.fillStyle = '#f472b6';
      ctx.beginPath(); ctx.arc(13, -7, 4.5, 0, Math.PI * 2); ctx.arc(15, 6, 3.8, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'beep_boop':
    case 'prismatic_boing': {
      // Cosmic radar beep-boop wave rings + glowing star!
      ctx.strokeStyle = kind === 'prismatic_boing' ? '#ff52d9' : '#0284c7';
      ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.arc(-4, 0, 12, -0.9, 0.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(-4, 0, 19, -0.75, 0.75); ctx.stroke();
      drawCachedStar(ctx, -7, 0, 11, '#a855f7');
      drawCachedStar(ctx, -7, 0, 6, '#38f8ff');
      break;
    }
    case 'rainbow_toot': {
      // Mini happy rainbow arc + sparkle!
      const cols = ['#ff595e', '#fde047', '#38bdf8'];
      for (let i = 0; i < cols.length; i++) {
        ctx.strokeStyle = cols[i];
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.arc(0, 8, 16 - i * 4, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'globe_wave': {
      // Cheerful tiny spinning blue-green globe + music note!
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(-5, 0, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath(); ctx.ellipse(-8, -3, 5, 4, 0.3, 0, Math.PI * 2); ctx.ellipse(-1, 4, 4, 3, -0.2, 0, Math.PI * 2); ctx.fill();
      drawMiniNote(ctx, 13, 2, 7.5, '#f59e0b');
      break;
    }
    case 'bubble_giggle':
    case 'droplet_giggle':
    case 'toot_cloud':
    default: {
      // Glossy giggling bubbles + colorful musical note!
      ctx.fillStyle = 'rgba(56, 248, 255, 0.45)';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(-10, 3, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -7, 5.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(-12.5, 0, 2.2, 0, Math.PI * 2); ctx.fill();
      drawMiniNote(ctx, 12, 2, 8.5, '#ec4899');
      break;
    }
  }

  // Two bold cartoon musical notes bobbing right outside the comic bubble!
  drawMiniNote(ctx, rx + 12, -12 + Math.sin(t * 14) * 3.5, 13, '#fde047', true);
  drawMiniNote(ctx, -rx - 11, -8 + Math.cos(t * 14) * 3.5, 12, '#38f8ff', false);
  ctx.restore();
}

function getCachedNoteSprite(color, isDouble) {
  if (typeof document === 'undefined') return null;
  const key = `${color}:${isDouble ? '2' : '1'}`;
  let off = noteSpriteCache.get(key);
  if (off) return off;
  if (noteSpriteCache.size > 48) return null;
  const sz = 64;
  off = document.createElement('canvas');
  off.width = sz;
  off.height = sz;
  const nctx = off.getContext('2d');
  if (!nctx) return null;

  nctx.translate(sz * 0.5, sz * 0.54);
  nctx.lineCap = 'round';
  nctx.lineJoin = 'round';

  const drawShape = (strokeColor, extraW, fillIt) => {
    if (isDouble) {
      // Chunky beamed double eighth-note (♫)
      if (strokeColor) {
        nctx.strokeStyle = strokeColor;
        nctx.lineWidth = extraW;
        nctx.beginPath();
        nctx.moveTo(-6, 10); nctx.lineTo(-6, -15); nctx.lineTo(15, -19); nctx.lineTo(15, 6);
        nctx.stroke();
        nctx.beginPath();
        nctx.ellipse(-11, 11, 7.5, 5.5, -0.3, 0, Math.PI * 2);
        nctx.ellipse(10, 7, 7.5, 5.5, -0.3, 0, Math.PI * 2);
        nctx.stroke();
      }
      if (fillIt) {
        nctx.strokeStyle = color;
        nctx.lineWidth = 4.6;
        nctx.beginPath();
        nctx.moveTo(-6, 10); nctx.lineTo(-6, -15); nctx.lineTo(15, -19); nctx.lineTo(15, 6);
        nctx.stroke();
        nctx.fillStyle = color;
        nctx.beginPath();
        nctx.ellipse(-11, 11, 7.5, 5.5, -0.3, 0, Math.PI * 2);
        nctx.ellipse(10, 7, 7.5, 5.5, -0.3, 0, Math.PI * 2);
        nctx.fill();
        // Glossy white notehead shine
        nctx.fillStyle = 'rgba(255,255,255,0.65)';
        nctx.beginPath();
        nctx.arc(-13, 9.5, 2.2, 0, Math.PI * 2);
        nctx.arc(8, 5.5, 2.2, 0, Math.PI * 2);
        nctx.fill();
      }
    } else {
      // Chunky single eighth-note (♪)
      if (strokeColor) {
        nctx.strokeStyle = strokeColor;
        nctx.lineWidth = extraW;
        nctx.beginPath();
        nctx.moveTo(2, 10); nctx.lineTo(2, -17);
        nctx.quadraticCurveTo(18, -13, 13, -1);
        nctx.stroke();
        nctx.beginPath();
        nctx.ellipse(-4, 11, 8.2, 6, -0.35, 0, Math.PI * 2);
        nctx.stroke();
      }
      if (fillIt) {
        nctx.strokeStyle = color;
        nctx.lineWidth = 5;
        nctx.beginPath();
        nctx.moveTo(2, 10); nctx.lineTo(2, -17);
        nctx.quadraticCurveTo(18, -13, 13, -1);
        nctx.stroke();
        nctx.fillStyle = color;
        nctx.beginPath();
        nctx.ellipse(-4, 11, 8.2, 6, -0.35, 0, Math.PI * 2);
        nctx.fill();
        nctx.fillStyle = 'rgba(255,255,255,0.68)';
        nctx.beginPath();
        nctx.arc(-6.5, 9.2, 2.4, 0, Math.PI * 2);
        nctx.fill();
      }
    }
  };

  // Thick glossy white sticker border -> crisp dark comic outline -> vivid fill!
  drawShape('#ffffff', 12, false);
  drawShape('#0f172a', 8, false);
  drawShape(null, 0, true);

  noteSpriteCache.set(key, off);
  return off;
}

export function drawMiniNote(ctx, x, y, size, color, isDouble = false) {
  const sprite = getCachedNoteSprite(color, isDouble);
  if (sprite) {
    const drawSz = Math.max(16, size * 2.45);
    ctx.drawImage(sprite, x - drawSz * 0.5, y - drawSz * 0.5, drawSz, drawSz);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(-size * 0.25, size * 0.35, size * 0.5, size * 0.38, -0.35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2.4, size * 0.28);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.14, size * 0.25);
  ctx.lineTo(size * 0.14, -size * 0.85);
  ctx.quadraticCurveTo(size * 0.85, -size * 0.65, size * 0.62, -size * 0.15);
  ctx.stroke();
  ctx.restore();
}
