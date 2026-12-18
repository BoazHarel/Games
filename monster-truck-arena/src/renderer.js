/**
 * Monster Truck Crush Arena — 2D Canvas Stadium Arena Renderer.
 * Draws night stadium sky, sweeping floodlights, tiered cheering crowd,
 * dirt floor & chevron ramps, colorful junk cars & flying parts, 5 themed
 * monster trucks with spring suspension, fireworks, confetti, and milestone bursts.
 */

import { ARENA_WIDTH, getGroundAt } from './sim.js';
import { getTruckById } from './trucks.js';

const CROWD_SHIRTS = [
  '#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#f72585',
  '#4cc9f0', '#ff9f1c', '#9b5de5', '#06d6a0', '#ffffff',
];

const CROWD_SKINS = ['#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#8d5524'];

function buildCrowdLayout() {
  const spectators = [];
  const rows = [
    { row: 0, yOffset: 118, spacing: 36, size: 11 },
    { row: 1, yOffset: 146, spacing: 34, size: 10.5 },
    { row: 2, yOffset: 174, spacing: 32, size: 10 },
  ];
  let idx = 0;
  for (const r of rows) {
    for (let x = 20; x < ARENA_WIDTH; x += r.spacing) {
      idx += 1;
      const hash = ((idx * 2654435761) >>> 0) % 1000;
      spectators.push({
        x: x + (hash % 11) - 5,
        y: r.yOffset,
        size: r.size,
        shirt: CROWD_SHIRTS[hash % CROWD_SHIRTS.length],
        skin: CROWD_SKINS[(hash >> 3) % CROWD_SKINS.length],
        phase: (hash % 628) / 100,
        hasFoamFinger: hash % 5 === 0,
        hasFlag: hash % 7 === 0,
        flagColor: CROWD_SHIRTS[(hash + 3) % CROWD_SHIRTS.length],
      });
    }
  }
  return spectators;
}

function buildSkyStars() {
  const stars = [];
  for (let i = 0; i < 64; i += 1) {
    const h1 = ((i * 73856093) ^ 19349663) >>> 0;
    const h2 = ((i * 83492791) ^ 2971215073) >>> 0;
    stars.push({
      u: (h1 % 1000) / 1000,
      v: (h2 % 480) / 1000,
      r: 1.0 + (h1 % 22) / 10,
      phase: (h2 % 628) / 100,
    });
  }
  return stars;
}

function drawFivePointStar(ctx, cx, cy, outerR, innerR, fill, stroke = null, strokeW = 2) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeW;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowd = buildCrowdLayout();
  const skyStars = buildSkyStars();
  let cssW = 800;
  let cssH = 450;
  let dpr = 1;

  function resize(width, height) {
    cssW = Math.max(100, Math.floor(width));
    cssH = Math.max(100, Math.floor(height));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
  }

  function render(sim) {
    ctx.save();
    ctx.scale(dpr, dpr);

    // Coordinate transform: world (x, y up) -> screen (sx, sy down)
    // Guarantees at least 560 world units visible horizontally even on narrow portrait phones!
    const baseViewHeight = 460;
    const minWorldWidth = 560;
    const baseScale = Math.min(cssH / baseViewHeight, cssW / minWorldWidth);
    const scale = baseScale * sim.cameraZoom;
    const groundScreenY = cssH - Math.max(52, Math.min(cssH * 0.2, 82 * scale));

    // Subtle camera shake
    const shakeMag = sim.cameraShake * 11;
    const shakeX = shakeMag > 0.2 ? Math.sin(sim.time * 58) * shakeMag : 0;
    const shakeY = shakeMag > 0.2 ? Math.cos(sim.time * 47) * shakeMag * 0.7 : 0;

    const worldToScreenX = (wx) => (wx - sim.cameraX) * scale + shakeX;
    const worldToScreenY = (wy) => groundScreenY - wy * scale + shakeY;

    // 1. Stadium Night-Sunset Sky
    const skyGrad = ctx.createLinearGradient(0, 0, 0, cssH);
    skyGrad.addColorStop(0, '#0b132b');
    skyGrad.addColorStop(0.42, '#1c2541');
    skyGrad.addColorStop(0.72, '#3a506b');
    skyGrad.addColorStop(1, '#5c3c24');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    // Twinkling sky stars
    for (const s of skyStars) {
      const alpha = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(sim.time * 2.4 + s.phase));
      ctx.fillStyle = `rgba(255, 250, 220, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.u * cssW, s.v * cssH, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Sweeping Stadium Floodlight Beams
    const towerPositions = [320, 960, 1620, 2280];
    for (let i = 0; i < towerPositions.length; i += 1) {
      const tx = worldToScreenX(towerPositions[i]);
      const ty = worldToScreenY(345);
      if (tx < -420 || tx > cssW + 420) continue;

      const sweep = Math.sin(sim.time * (0.9 + sim.crowdExcitement * 1.4) + i * 1.7) * 0.16;
      const beamColor = sim.celebrationTimer > 0
        ? (i % 2 === 0 ? 'rgba(255, 212, 59, 0.22)' : 'rgba(76, 201, 240, 0.22)')
        : 'rgba(255, 248, 210, 0.13)';

      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(sweep);
      const beamGrad = ctx.createLinearGradient(0, 0, 0, 380 * scale);
      beamGrad.addColorStop(0, beamColor);
      beamGrad.addColorStop(1, 'rgba(255, 248, 210, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(-26 * scale, 0);
      ctx.lineTo(26 * scale, 0);
      ctx.lineTo(155 * scale, 390 * scale);
      ctx.lineTo(-155 * scale, 390 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 3. Fireworks (behind stands / high in stadium sky)
    drawFireworks(ctx, sim, worldToScreenX, worldToScreenY, scale);

    // 4. Stadium Light Towers & Roof Structure
    drawStadiumStructure(ctx, sim, worldToScreenX, worldToScreenY, scale, cssW);

    // 5. Tiered Stadium Stands & Animated Cheering Crowd
    drawStadiumCrowd(ctx, sim, crowd, worldToScreenX, worldToScreenY, scale, cssW);

    // 6. Arena Barrier Wall & Checkered Banners
    drawArenaWall(ctx, sim, worldToScreenX, worldToScreenY, scale, cssW);

    // 7. Dirt Ramps (with bold launch chevrons!)
    drawRamps(ctx, sim, worldToScreenX, worldToScreenY, scale);

    // 8. Dirt Track Floor & Mounds
    drawDirtFloor(ctx, sim, worldToScreenX, worldToScreenY, scale, cssW, cssH);

    // 9. Padded Stadium End Bumpers
    drawEndBumpers(ctx, worldToScreenX, worldToScreenY, scale);

    // 10. Floating Air Stars above ramps
    drawAirStars(ctx, sim, worldToScreenX, worldToScreenY, scale);

    // 11. Junk Car Stacks (intact & crushed pancakes)
    drawJunkCars(ctx, sim, worldToScreenX, worldToScreenY, scale);

    // 12. Flying Car Parts (Debris)
    drawDebris(ctx, sim, worldToScreenX, worldToScreenY, scale);

    // 13. The Monster Truck!
    drawMonsterTruck(ctx, sim, worldToScreenX, worldToScreenY, scale);

    // 14. Dirt puffs, exhaust flames, star sparks, horn soundwaves
    drawParticlesAndWaves(ctx, sim, worldToScreenX, worldToScreenY, scale);

    // 15. Confetti & Floating +Star / Flip Icon Bursts
    drawConfetti(ctx, sim, worldToScreenX, worldToScreenY, scale);
    drawFloatingIcons(ctx, sim, worldToScreenX, worldToScreenY, scale);

    // 16. Non-blocking Milestone Trophy Celebration Crest (zero reading!)
    if (sim.celebrationTimer > 0) {
      drawMilestoneCrest(ctx, sim, cssW, cssH);
    }

    ctx.restore();
  }

  return {
    resize,
    render,
    getSize: () => ({ width: cssW, height: cssH }),
  };
}

function drawStadiumStructure(ctx, sim, sx, sy, scale, cssW) {
  const towerPositions = [320, 960, 1620, 2280];
  for (const wx of towerPositions) {
    const x = sx(wx);
    if (x < -120 || x > cssW + 120) continue;
    const topY = sy(348);
    const baseY = sy(185);

    // Steel tower mast
    ctx.strokeStyle = '#33415c';
    ctx.lineWidth = Math.max(3, 6 * scale);
    ctx.beginPath();
    ctx.moveTo(x - 10 * scale, baseY);
    ctx.lineTo(x - 4 * scale, topY);
    ctx.moveTo(x + 10 * scale, baseY);
    ctx.lineTo(x + 4 * scale, topY);
    ctx.stroke();

    // Light rack housing
    const rackW = 68 * scale;
    const rackH = 22 * scale;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    ctx.beginPath();
    ctx.roundRect(x - rackW / 2, topY - rackH / 2, rackW, rackH, 5 * scale);
    ctx.fill();
    ctx.stroke();

    // Glowing stadium floodlight bulbs
    for (let b = -2; b <= 2; b += 1) {
      const bx = x + b * 12 * scale;
      ctx.fillStyle = '#fff9db';
      ctx.beginPath();
      ctx.arc(bx, topY, 4.2 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawStadiumCrowd(ctx, sim, crowd, sx, sy, scale, cssW) {
  // Bleacher backdrop
  const standsTop = sy(205);
  const standsBot = sy(74);
  const standGrad = ctx.createLinearGradient(0, standsTop, 0, standsBot);
  standGrad.addColorStop(0, '#1b263b');
  standGrad.addColorStop(1, '#2c3e55');
  ctx.fillStyle = standGrad;
  ctx.fillRect(0, standsTop, cssW, standsBot - standsTop);

  // Tier ledges
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = Math.max(1.5, 2.2 * scale);
  for (const tierY of [186, 158, 130, 102]) {
    const py = sy(tierY);
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(cssW, py);
    ctx.stroke();
  }

  // Cheering crowd spectators!
  const excite = sim.crowdExcitement;
  const bounceSpeed = 4.5 + excite * 9.5;
  const bounceAmp = (2.5 + excite * 11.5) * scale;

  for (const person of crowd) {
    const px = sx(person.x);
    if (px < -24 || px > cssW + 24) continue;

    // Stadium wave + excitement bounce
    const wave = Math.sin(sim.time * bounceSpeed - person.x * 0.014 + person.phase);
    const jump = Math.max(0, wave) * bounceAmp;
    const py = sy(person.y) - jump;
    const r = person.size * scale;

    // Shoulders / torso
    ctx.fillStyle = person.shirt;
    ctx.beginPath();
    ctx.arc(px, py + r * 0.9, r * 0.95, Math.PI, 0);
    ctx.fill();

    // Head
    ctx.fillStyle = person.skin;
    ctx.beginPath();
    ctx.arc(px, py - r * 0.15, r * 0.52, 0, Math.PI * 2);
    ctx.fill();

    // Raised cheering arms / foam fingers / pennants when excited!
    if (excite > 0.38 && (person.hasFoamFinger || person.hasFlag || wave > 0.25)) {
      const armWave = Math.sin(sim.time * 12 + person.phase) * 0.35;
      ctx.strokeStyle = person.shirt;
      ctx.lineWidth = Math.max(1.5, 2.4 * scale);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px - r * 0.65, py + r * 0.45);
      ctx.lineTo(px - r * (1.05 + armWave), py - r * 0.75);
      ctx.moveTo(px + r * 0.65, py + r * 0.45);
      ctx.lineTo(px + r * (1.05 - armWave), py - r * 0.75);
      ctx.stroke();

      if (person.hasFlag) {
        ctx.fillStyle = person.flagColor;
        ctx.beginPath();
        ctx.moveTo(px + r * (1.05 - armWave), py - r * 0.75);
        ctx.lineTo(px + r * (2.1 - armWave), py - r * 1.15);
        ctx.lineTo(px + r * (1.15 - armWave), py - r * 1.55);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
}

function drawArenaWall(ctx, sim, sx, sy, scale, cssW) {
  const wallTop = sy(76);
  const wallBot = sy(4);
  const wallH = wallBot - wallTop;

  // Stadium barrier wall
  ctx.fillStyle = '#1d3557';
  ctx.fillRect(0, wallTop, cssW, wallH);

  // Checkered racing stripe across top of barrier
  const sq = Math.max(8, 18 * scale);
  const startWorld = Math.floor(sim.cameraX / 36) * 36;
  const endWorld = sim.cameraX + cssW / scale + 72;
  for (let wx = startWorld; wx < endWorld; wx += 18) {
    const x = sx(wx);
    const idx = Math.floor(wx / 18);
    ctx.fillStyle = idx % 2 === 0 ? '#ffd166' : '#e63946';
    ctx.fillRect(x, wallTop, sq + 0.6, Math.max(5, 11 * scale));
  }

  // Festive colorful stadium banners (icons only — zero reading!)
  for (let wx = 180; wx < ARENA_WIDTH; wx += 360) {
    const bx = sx(wx);
    if (bx < -120 || bx > cssW + 120) continue;
    const bw = 110 * scale;
    const bh = 36 * scale;
    const by = wallTop + 20 * scale;

    ctx.fillStyle = '#264653';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = Math.max(1.5, 2.2 * scale);
    ctx.beginPath();
    ctx.roundRect(bx - bw / 2, by, bw, bh, 6 * scale);
    ctx.fill();
    ctx.stroke();

    // 3 shiny banner stars
    drawFivePointStar(ctx, bx - 28 * scale, by + bh / 2, 9 * scale, 4 * scale, '#ffd43b');
    drawFivePointStar(ctx, bx, by + bh / 2, 12 * scale, 5.2 * scale, '#ff9f1c');
    drawFivePointStar(ctx, bx + 28 * scale, by + bh / 2, 9 * scale, 4 * scale, '#ffd43b');
  }
}

function drawRamps(ctx, sim, sx, sy, scale) {
  for (const r of sim.ramps) {
    const x0 = sx(r.xStart);
    const x1 = sx(r.xEnd);
    const span = r.xEnd - r.xStart;

    // Draw smooth curved dirt ramp body
    ctx.beginPath();
    ctx.moveTo(x0, sy(0));
    const steps = 18;
    for (let i = 0; i <= steps; i += 1) {
      const rawT = i / steps;
      const wx = r.xStart + rawT * span;
      const t = r.dir === 1 ? rawT : 1 - rawT;
      const h = r.peakHeight * (0.25 * t + 0.75 * t * t);
      ctx.lineTo(sx(wx), sy(h));
    }
    ctx.lineTo(x1, sy(0));
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, sy(r.peakHeight), 0, sy(0));
    grad.addColorStop(0, '#c68b59');
    grad.addColorStop(0.45, '#9c6644');
    grad.addColorStop(1, '#6f4518');
    ctx.fillStyle = grad;
    ctx.fill();

    // Top ramp deck highlight + bright safety launch lip!
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = Math.max(2.5, 5 * scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= steps; i += 1) {
      const rawT = i / steps;
      const wx = r.xStart + rawT * span;
      const t = r.dir === 1 ? rawT : 1 - rawT;
      const h = r.peakHeight * (0.25 * t + 0.75 * t * t);
      if (i === 0) ctx.moveTo(sx(wx), sy(h));
      else ctx.lineTo(sx(wx), sy(h));
    }
    ctx.stroke();

    // Bold launch chevron arrows painted on ramp side (pre-reader visual cue!)
    const lipX = r.dir === 1 ? r.xEnd - 44 : r.xStart + 44;
    const lipY = r.peakHeight * 0.45;
    ctx.save();
    ctx.translate(sx(lipX), sy(lipY));
    if (r.dir === -1) ctx.scale(-1, 1);
    for (let c = -1; c <= 1; c += 1) {
      const ox = c * 18 * scale;
      const oy = -c * 11 * scale;
      ctx.strokeStyle = c === 1 ? '#ffea00' : '#ff9f1c';
      ctx.lineWidth = Math.max(2.5, 4.5 * scale);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(ox - 7 * scale, oy - 8 * scale);
      ctx.lineTo(ox + 5 * scale, oy - 2 * scale);
      ctx.lineTo(ox - 5 * scale, oy + 7 * scale);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawDirtFloor(ctx, sim, sx, sy, scale, cssW, cssH) {
  // Continuous undulating dirt track
  const stepPx = 18;
  ctx.beginPath();
  ctx.moveTo(0, cssH);
  for (let px = 0; px <= cssW + stepPx; px += stepPx) {
    const wx = sim.cameraX + px / scale;
    const baseH = Math.sin(wx * 0.0085) * 3.5 + Math.cos(wx * 0.019) * 2.0 + 4;
    ctx.lineTo(px, sy(baseH));
  }
  ctx.lineTo(cssW + stepPx, cssH);
  ctx.closePath();

  const dirtGrad = ctx.createLinearGradient(0, sy(10), 0, cssH);
  dirtGrad.addColorStop(0, '#b0723b');
  dirtGrad.addColorStop(0.28, '#8d5524');
  dirtGrad.addColorStop(1, '#583101');
  ctx.fillStyle = dirtGrad;
  ctx.fill();

  // Top dirt rim highlight
  ctx.strokeStyle = '#d49a6a';
  ctx.lineWidth = Math.max(2, 3.5 * scale);
  ctx.beginPath();
  for (let px = 0; px <= cssW + stepPx; px += stepPx) {
    const wx = sim.cameraX + px / scale;
    const baseH = Math.sin(wx * 0.0085) * 3.5 + Math.cos(wx * 0.019) * 2.0 + 4;
    if (px === 0) ctx.moveTo(px, sy(baseH));
    else ctx.lineTo(px, sy(baseH));
  }
  ctx.stroke();

  // Subtle pebbles & tire tracks on the dirt floor
  const startTile = Math.floor(sim.cameraX / 64) * 64;
  const endTile = sim.cameraX + cssW / scale + 64;
  ctx.fillStyle = 'rgba(60, 28, 5, 0.35)';
  for (let wx = startTile; wx < endTile; wx += 64) {
    const x = sx(wx);
    ctx.beginPath();
    ctx.ellipse(x + 14 * scale, sy(-16), 14 * scale, 4 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + 42 * scale, sy(-32), 9 * scale, 3 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEndBumpers(ctx, sx, sy, scale) {
  const bumpers = [
    { x: 24, dir: 1 },
    { x: ARENA_WIDTH - 24, dir: -1 },
  ];
  for (const b of bumpers) {
    const bx = sx(b.x);
    const by = sy(74);
    const bw = 34 * scale;
    const bh = 74 * scale;
    ctx.fillStyle = '#e63946';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = Math.max(2, 3.5 * scale);
    ctx.beginPath();
    ctx.roundRect(bx - bw / 2, by, bw, bh, 10 * scale);
    ctx.fill();
    ctx.stroke();

    // Bouncy chevron stripe
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx - bw * 0.32, by + bh * 0.25, bw * 0.64, bh * 0.16);
    ctx.fillRect(bx - bw * 0.32, by + bh * 0.58, bw * 0.64, bh * 0.16);
  }
}

function drawAirStars(ctx, sim, sx, sy, scale) {
  for (const star of sim.airStars) {
    if (star.collected) continue;
    const x = sx(star.x);
    const y = sy(star.y + Math.sin(star.bobPhase) * 8);
    const pulse = 1 + 0.1 * Math.sin(sim.time * 5 + star.bobPhase);

    // Glow halo
    const glow = ctx.createRadialGradient(x, y, 2 * scale, x, y, 30 * scale * pulse);
    glow.addColorStop(0, 'rgba(255, 224, 102, 0.72)');
    glow.addColorStop(1, 'rgba(255, 224, 102, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 30 * scale * pulse, 0, Math.PI * 2);
    ctx.fill();

    drawFivePointStar(
      ctx,
      x,
      y,
      19 * scale * pulse,
      8.5 * scale * pulse,
      '#ffd43b',
      '#e67700',
      Math.max(1.8, 2.6 * scale)
    );
  }
}

function drawJunkCars(ctx, sim, sx, sy, scale) {
  for (const car of sim.junkCars) {
    const cx = sx(car.x);
    const baseY = sy(car.y);
    const crush = car.crushProgress;
    const scaleY = 1 - crush * 0.66; // flattens into a funny pancake!
    const scaleX = 1 + crush * 0.18; // squashes slightly wider!

    ctx.save();
    ctx.translate(cx, baseY);
    ctx.rotate(car.wobble * 0.08);
    ctx.scale(scaleX, scaleY);

    const w = car.width * scale;
    const h = car.height * scale;

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 2 * scale, w * 0.48, 5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lower body
    ctx.fillStyle = car.color;
    ctx.strokeStyle = '#14213d';
    ctx.lineWidth = Math.max(1.6, 2.5 * scale);
    ctx.beginPath();
    ctx.roundRect(-w * 0.48, -h * 0.62, w * 0.96, h * 0.44, 6 * scale);
    ctx.fill();
    ctx.stroke();

    // Roof / cabin silhouette by car style
    ctx.fillStyle = car.roof;
    ctx.beginPath();
    if (car.style === 'van') {
      ctx.roundRect(-w * 0.44, -h * 1.0, w * 0.78, h * 0.46, 5 * scale);
    } else if (car.style === 'hatch') {
      ctx.moveTo(-w * 0.36, -h * 0.6);
      ctx.lineTo(-w * 0.28, -h * 0.98);
      ctx.lineTo(w * 0.18, -h * 0.98);
      ctx.lineTo(w * 0.34, -h * 0.6);
      ctx.closePath();
    } else {
      ctx.moveTo(-w * 0.32, -h * 0.6);
      ctx.lineTo(-w * 0.2, -h * 0.98);
      ctx.lineTo(w * 0.2, -h * 0.98);
      ctx.lineTo(w * 0.32, -h * 0.6);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();

    // Windows
    ctx.fillStyle = crush > 0.3 ? '#6c757d' : '#caf0f8';
    ctx.beginPath();
    ctx.roundRect(-w * 0.22, -h * 0.91, w * 0.42, h * 0.27, 3 * scale);
    ctx.fill();
    ctx.stroke();

    // Taxi checker stripe if taxi
    if (car.style === 'taxi') {
      for (let i = 0; i < 6; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? '#111' : '#fff';
        ctx.fillRect(-w * 0.36 + i * (w * 0.12), -h * 0.44, w * 0.12, h * 0.11);
      }
    }

    // Crushed zigzag cracks
    if (crush > 0.2) {
      ctx.strokeStyle = '#14213d';
      ctx.lineWidth = Math.max(1.5, 2.2 * scale);
      ctx.beginPath();
      ctx.moveTo(-w * 0.18, -h * 0.85);
      ctx.lineTo(-w * 0.05, -h * 0.62);
      ctx.lineTo(w * 0.08, -h * 0.78);
      ctx.lineTo(w * 0.16, -h * 0.45);
      ctx.stroke();
    }

    // Junk car wheels
    const wheelR = 10 * scale;
    for (const wx of [-w * 0.3, w * 0.3]) {
      ctx.fillStyle = '#212529';
      ctx.beginPath();
      ctx.arc(wx, -wheelR * 0.85, wheelR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#adb5bd';
      ctx.beginPath();
      ctx.arc(wx, -wheelR * 0.85, wheelR * 0.44, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawDebris(ctx, sim, sx, sy, scale) {
  for (const d of sim.debris) {
    const x = sx(d.x);
    const y = sy(d.y);
    const alpha = Math.min(1, d.life / 0.45);
    const s = d.size * scale;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(d.rot);

    if (d.kind === 'wheel') {
      ctx.fillStyle = '#212529';
      ctx.beginPath();
      ctx.arc(0, 0, s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#adb5bd';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'spring') {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = Math.max(2, 2.6 * scale);
      ctx.beginPath();
      ctx.moveTo(-s * 0.7, -s * 0.3);
      ctx.lineTo(-s * 0.2, s * 0.35);
      ctx.lineTo(s * 0.25, -s * 0.35);
      ctx.lineTo(s * 0.7, s * 0.3);
      ctx.stroke();
    } else {
      ctx.fillStyle = d.color;
      ctx.strokeStyle = '#14213d';
      ctx.lineWidth = Math.max(1.2, 1.8 * scale);
      ctx.beginPath();
      ctx.roundRect(-s * 0.85, -s * 0.42, s * 1.7, s * 0.84, 3 * scale);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }
}

function drawMonsterTruck(ctx, sim, sx, sy, scale) {
  const t = sim.truck;
  const spec = getTruckById(sim.truckId);
  const cx = sx(t.x);
  const groundH = getGroundAt(sim, t.x).height;
  const wheelR = 25 * scale;
  const cy = sy(t.y) - wheelR;

  // Dynamic soft ground shadow under the truck (shrinks as truck flies high!)
  const alt = Math.max(0, t.y - groundH);
  const shadowScale = Math.max(0.32, 1 - alt / 340);
  ctx.fillStyle = `rgba(0, 0, 0, ${(0.34 * shadowScale).toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(cx, sy(groundH) + 3 * scale, 56 * scale * shadowScale, 8 * scale * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t.angle);
  if (t.dir === -1) {
    ctx.scale(-1, 1);
  }

  const suspY = t.suspensionOffset * scale;
  const axleY = 0;
  const bodyBaseY = -20 * scale + suspY;

  // Rear turbo exhaust flame when boosting!
  if (t.boostTimer > 0) {
    const flicker = 0.8 + 0.35 * Math.sin(sim.time * 60);
    ctx.fillStyle = spec.flameColor;
    ctx.beginPath();
    ctx.moveTo(-58 * scale, bodyBaseY - 2 * scale);
    ctx.lineTo((-96 - 18 * flicker) * scale, bodyBaseY - 12 * scale);
    ctx.lineTo((-78 - 10 * flicker) * scale, bodyBaseY + 2 * scale);
    ctx.lineTo((-104 - 14 * flicker) * scale, bodyBaseY + 10 * scale);
    ctx.lineTo(-56 * scale, bodyBaseY + 12 * scale);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fff3bf';
    ctx.beginPath();
    ctx.moveTo(-58 * scale, bodyBaseY + 1 * scale);
    ctx.lineTo((-80 - 8 * flicker) * scale, bodyBaseY + 4 * scale);
    ctx.lineTo(-58 * scale, bodyBaseY + 9 * scale);
    ctx.closePath();
    ctx.fill();
  }

  // Heavy-duty coiled suspension springs & chassis bars
  ctx.strokeStyle = '#2b2d42';
  ctx.lineWidth = Math.max(3, 5 * scale);
  ctx.beginPath();
  ctx.moveTo(-36 * scale, axleY);
  ctx.lineTo(36 * scale, axleY);
  ctx.stroke();

  for (const wx of [-36 * scale, 36 * scale]) {
    ctx.strokeStyle = spec.springColor;
    ctx.lineWidth = Math.max(2.5, 4 * scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(wx, axleY - 4 * scale);
    ctx.lineTo(wx - 5 * scale, (axleY + bodyBaseY) * 0.55);
    ctx.lineTo(wx + 5 * scale, (axleY + bodyBaseY) * 0.78);
    ctx.lineTo(wx, bodyBaseY + 4 * scale);
    ctx.stroke();
  }

  // Exhaust pipe behind cab
  ctx.fillStyle = '#adb5bd';
  ctx.strokeStyle = '#14213d';
  ctx.lineWidth = Math.max(1.5, 2.2 * scale);
  ctx.beginPath();
  ctx.roundRect(-48 * scale, bodyBaseY - 44 * scale, 8 * scale, 28 * scale, 3 * scale);
  ctx.fill();
  ctx.stroke();

  // Main Monster Truck Body
  ctx.fillStyle = spec.bodyColor;
  ctx.strokeStyle = '#14213d';
  ctx.lineWidth = Math.max(2, 3.2 * scale);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-58 * scale, bodyBaseY + 8 * scale);
  ctx.lineTo(-55 * scale, bodyBaseY - 18 * scale);
  ctx.lineTo(-26 * scale, bodyBaseY - 21 * scale);
  ctx.lineTo(-14 * scale, bodyBaseY - 46 * scale);
  ctx.lineTo(22 * scale, bodyBaseY - 46 * scale);
  ctx.lineTo(35 * scale, bodyBaseY - 22 * scale);
  ctx.lineTo(59 * scale, bodyBaseY - 16 * scale);
  ctx.lineTo(61 * scale, bodyBaseY + 8 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lower body shading stripe
  ctx.fillStyle = spec.bodyShade;
  ctx.fillRect(-56 * scale, bodyBaseY - 1 * scale, 114 * scale, 8 * scale);

  // Cab window
  ctx.fillStyle = spec.cabGlass;
  ctx.beginPath();
  ctx.moveTo(-11 * scale, bodyBaseY - 40 * scale);
  ctx.lineTo(18 * scale, bodyBaseY - 40 * scale);
  ctx.lineTo(28 * scale, bodyBaseY - 22 * scale);
  ctx.lineTo(-19 * scale, bodyBaseY - 22 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Happy helmeted kid driver silhouette inside window!
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(4 * scale, bodyBaseY - 30 * scale, 7.5 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#14213d';
  ctx.lineWidth = Math.max(1.2, 1.8 * scale);
  ctx.stroke();
  ctx.fillStyle = '#1d3557';
  ctx.beginPath();
  ctx.arc(7.5 * scale, bodyBaseY - 30 * scale, 3.2 * scale, -0.7, 0.7);
  ctx.fill();

  // Truck Theme Custom Art (Flames, Shark, Dino, Bolt, Galaxy)
  drawTruckThemeDecal(ctx, spec, bodyBaseY, scale);

  // Front chrome bumper + glowing headlight beam
  ctx.fillStyle = '#e9ecef';
  ctx.strokeStyle = '#14213d';
  ctx.lineWidth = Math.max(1.5, 2.2 * scale);
  ctx.beginPath();
  ctx.roundRect(56 * scale, bodyBaseY - 4 * scale, 10 * scale, 13 * scale, 3 * scale);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fff3bf';
  ctx.beginPath();
  ctx.arc(57 * scale, bodyBaseY - 10 * scale, 5.2 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Soft headlight cone
  const cone = ctx.createLinearGradient(58 * scale, bodyBaseY - 10 * scale, 155 * scale, bodyBaseY + 10 * scale);
  cone.addColorStop(0, 'rgba(255, 243, 191, 0.34)');
  cone.addColorStop(1, 'rgba(255, 243, 191, 0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(60 * scale, bodyBaseY - 14 * scale);
  ctx.lineTo(155 * scale, bodyBaseY - 32 * scale);
  ctx.lineTo(155 * scale, bodyBaseY + 24 * scale);
  ctx.lineTo(60 * scale, bodyBaseY - 4 * scale);
  ctx.closePath();
  ctx.fill();

  // Oversized Knobby Monster Tires (drawn in front of axles!)
  const wheelSpin = t.dir === 1 ? t.wheelAngle : -t.wheelAngle;
  for (const wx of [-36 * scale, 36 * scale]) {
    drawMonsterWheel(ctx, wx, axleY, wheelR, wheelSpin, spec.rimColor, scale);
  }

  ctx.restore();
}

function drawTruckThemeDecal(ctx, spec, bodyBaseY, scale) {
  if (spec.theme === 'flames') {
    ctx.fillStyle = spec.accentColor;
    ctx.beginPath();
    ctx.moveTo(-48 * scale, bodyBaseY + 4 * scale);
    ctx.quadraticCurveTo(-24 * scale, bodyBaseY - 22 * scale, -8 * scale, bodyBaseY - 8 * scale);
    ctx.quadraticCurveTo(10 * scale, bodyBaseY - 24 * scale, 32 * scale, bodyBaseY - 8 * scale);
    ctx.quadraticCurveTo(18 * scale, bodyBaseY + 6 * scale, -48 * scale, bodyBaseY + 6 * scale);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = spec.accentColor2;
    ctx.beginPath();
    ctx.moveTo(-42 * scale, bodyBaseY + 4 * scale);
    ctx.quadraticCurveTo(-20 * scale, bodyBaseY - 12 * scale, -4 * scale, bodyBaseY - 2 * scale);
    ctx.quadraticCurveTo(10 * scale, bodyBaseY - 14 * scale, 22 * scale, bodyBaseY + 4 * scale);
    ctx.closePath();
    ctx.fill();
  } else if (spec.theme === 'shark') {
    // Dorsal fin on roof
    ctx.fillStyle = spec.bodyColor;
    ctx.strokeStyle = '#14213d';
    ctx.lineWidth = Math.max(1.6, 2.5 * scale);
    ctx.beginPath();
    ctx.moveTo(-4 * scale, bodyBaseY - 45 * scale);
    ctx.quadraticCurveTo(12 * scale, bodyBaseY - 68 * scale, 18 * scale, bodyBaseY - 45 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Shark teeth grin on hood
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(28 * scale, bodyBaseY + 5 * scale);
    ctx.lineTo(34 * scale, bodyBaseY - 5 * scale);
    ctx.lineTo(39 * scale, bodyBaseY + 5 * scale);
    ctx.lineTo(45 * scale, bodyBaseY - 5 * scale);
    ctx.lineTo(51 * scale, bodyBaseY + 5 * scale);
    ctx.closePath();
    ctx.fill();

    // Fierce friendly shark eye
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(44 * scale, bodyBaseY - 13 * scale, 4.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14213d';
    ctx.beginPath();
    ctx.arc(45.5 * scale, bodyBaseY - 13 * scale, 2.2 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (spec.theme === 'dino') {
    // Stego/T-Rex spikes along back & roof
    ctx.fillStyle = spec.accentColor2;
    ctx.strokeStyle = '#14213d';
    ctx.lineWidth = Math.max(1.5, 2.2 * scale);
    const spikes = [
      [-46, -19, -38, -34, -30, -20],
      [-12, -45, -4, -62, 4, -46],
      [6, -46, 15, -62, 22, -45],
    ];
    for (const [x1, y1, x2, y2, x3, y3] of spikes) {
      ctx.beginPath();
      ctx.moveTo(x1 * scale, bodyBaseY + y1 * scale);
      ctx.lineTo(x2 * scale, bodyBaseY + y2 * scale);
      ctx.lineTo(x3 * scale, bodyBaseY + y3 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Dino spots
    ctx.fillStyle = spec.accentColor;
    ctx.beginPath();
    ctx.arc(-26 * scale, bodyBaseY - 6 * scale, 6 * scale, 0, Math.PI * 2);
    ctx.arc(-6 * scale, bodyBaseY - 10 * scale, 4.8 * scale, 0, Math.PI * 2);
    ctx.arc(16 * scale, bodyBaseY - 6 * scale, 5.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (spec.theme === 'bolt') {
    // Electric lightning bolt across side
    ctx.fillStyle = spec.accentColor;
    ctx.strokeStyle = '#14213d';
    ctx.lineWidth = Math.max(1.4, 2 * scale);
    ctx.beginPath();
    ctx.moveTo(22 * scale, bodyBaseY - 18 * scale);
    ctx.lineTo(-10 * scale, bodyBaseY - 6 * scale);
    ctx.lineTo(6 * scale, bodyBaseY - 4 * scale);
    ctx.lineTo(-18 * scale, bodyBaseY + 7 * scale);
    ctx.lineTo(28 * scale, bodyBaseY - 8 * scale);
    ctx.lineTo(10 * scale, bodyBaseY - 10 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (spec.theme === 'galaxy') {
    // Cosmic stars & neon swooshes
    drawFivePointStar(ctx, 4 * scale, bodyBaseY - 8 * scale, 11 * scale, 4.8 * scale, spec.accentColor2, '#14213d', 1.4 * scale);
    drawFivePointStar(ctx, -24 * scale, bodyBaseY - 7 * scale, 7 * scale, 3 * scale, '#4cc9f0');
    drawFivePointStar(ctx, 32 * scale, bodyBaseY - 9 * scale, 6.5 * scale, 2.8 * scale, spec.accentColor);
  }
}

function drawMonsterWheel(ctx, x, y, r, angle, rimColor, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Tire knobby lugs around circumference
  const lugs = 12;
  ctx.fillStyle = '#181a1d';
  for (let i = 0; i < lugs; i += 1) {
    const a = (i / lugs) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillRect(-3.4 * scale, -r - 3.2 * scale, 6.8 * scale, 6 * scale);
    ctx.restore();
  }

  // Main rubber tire
  ctx.fillStyle = '#212529';
  ctx.strokeStyle = '#0d0f12';
  ctx.lineWidth = Math.max(1.8, 2.5 * scale);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sidewall ring
  ctx.strokeStyle = '#343a40';
  ctx.lineWidth = Math.max(1.4, 2.4 * scale);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
  ctx.stroke();

  // Bright metallic monster rim
  ctx.fillStyle = rimColor;
  ctx.strokeStyle = '#14213d';
  ctx.lineWidth = Math.max(1.5, 2.2 * scale);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 5 wheel lug bolts so wheel spin is unmistakably visible!
  ctx.fillStyle = '#14213d';
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.28, Math.sin(a) * r * 0.28, 2.2 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 3.2 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawParticlesAndWaves(ctx, sim, sx, sy, scale) {
  for (const p of sim.particles) {
    const x = sx(p.x);
    const y = sy(p.y);
    const alpha = Math.max(0, Math.min(1, p.life / (p.maxLife || 0.6)));
    ctx.save();
    ctx.globalAlpha = alpha;
    if (p.kind === 'star') {
      drawFivePointStar(ctx, x, y, p.size * 1.4 * scale, p.size * 0.62 * scale, p.color);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(x, y, p.size * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Cartoon horn soundwave arcs
  for (const w of sim.soundWaves) {
    const x = sx(w.x);
    const y = sy(w.y);
    const alpha = Math.max(0, w.life / w.maxLife);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 209, 102, ${alpha.toFixed(2)})`;
    ctx.lineWidth = Math.max(2.5, 4.5 * scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (w.dir === 1) {
      ctx.arc(x, y, w.radius * scale, -0.75, 0.75);
    } else {
      ctx.arc(x, y, w.radius * scale, Math.PI - 0.75, Math.PI + 0.75);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawFireworks(ctx, sim, sx, sy, scale) {
  for (const fw of sim.fireworks) {
    const fx = sx(fw.x);
    const fy = sy(fw.y);
    if (fw.ringAlpha > 0) {
      ctx.save();
      ctx.strokeStyle = fw.color;
      ctx.globalAlpha = fw.ringAlpha * 0.65;
      ctx.lineWidth = Math.max(2, 3 * scale);
      ctx.beginPath();
      ctx.arc(fx, fy, fw.ringRadius * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const s of fw.sparks) {
      if (s.life <= 0) continue;
      const alpha = Math.min(1, s.life / 0.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(sx(s.x), sy(s.y), s.size * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawConfetti(ctx, sim, sx, sy, scale) {
  for (const c of sim.confetti) {
    ctx.save();
    ctx.translate(sx(c.x), sy(c.y));
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect((-c.w / 2) * scale, (-c.h / 2) * scale, c.w * scale, c.h * scale);
    ctx.restore();
  }
}

function drawFloatingIcons(ctx, sim, sx, sy, scale) {
  for (const f of sim.floatingIcons) {
    const x = sx(f.x);
    const y = sy(f.y);
    const alpha = Math.min(1, f.life / 0.35);
    const pop = 1 + 0.25 * Math.sin((1 - f.life / f.maxLife) * Math.PI);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(f.scale * pop, f.scale * pop);

    if (f.kind === 'flip') {
      // Pure visual 360-degree curved arrow + golden star (zero reading!)
      ctx.strokeStyle = '#4cc9f0';
      ctx.lineWidth = Math.max(3, 4.5 * scale);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 22 * scale, 0.4, Math.PI * 1.85);
      ctx.stroke();
      drawFivePointStar(ctx, 0, 0, 14 * scale, 6.2 * scale, '#ffd43b', '#e67700', 2 * scale);
    } else {
      // +Star visual burst (1 to 3 stars arranged cleanly)
      const n = Math.min(3, f.count || 1);
      for (let i = 0; i < n; i += 1) {
        const ox = (i - (n - 1) / 2) * 20 * scale;
        const oy = Math.abs(i - (n - 1) / 2) * 4 * scale;
        drawFivePointStar(ctx, ox, oy, 13 * scale, 5.8 * scale, '#ffd43b', '#e67700', 2 * scale);
      }
    }

    ctx.restore();
  }
}

function drawMilestoneCrest(ctx, sim, cssW, cssH) {
  // Non-blocking golden trophy & star burst floating near top-center of arena!
  const progress = 1 - sim.celebrationTimer / 3.6;
  const fade = sim.celebrationTimer < 0.5 ? sim.celebrationTimer / 0.5 : 1;
  const pop = progress < 0.14 ? 0.5 + (progress / 0.14) * 0.65 : 1 + Math.sin(sim.time * 8) * 0.05;
  const cx = cssW * 0.5;
  const cy = Math.max(66, Math.min(118, cssH * 0.34));
  const r = Math.min(44, cssH * 0.16);

  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(cx, cy);
  ctx.scale(pop, pop);

  // Radiant golden starburst halo
  const halo = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.9);
  halo.addColorStop(0, 'rgba(255, 212, 59, 0.85)');
  halo.addColorStop(0.55, 'rgba(255, 159, 28, 0.35)');
  halo.addColorStop(1, 'rgba(255, 159, 28, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
  ctx.fill();

  // Golden Trophy cup icon (pure picture — zero reading!)
  ctx.fillStyle = '#ffd43b';
  ctx.strokeStyle = '#9c5700';
  ctx.lineWidth = Math.max(2.2, r * 0.08);
  ctx.lineJoin = 'round';

  // Handles
  ctx.beginPath();
  ctx.arc(-r * 0.55, -r * 0.18, r * 0.26, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(r * 0.55, -r * 0.18, r * 0.26, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();

  // Cup body
  ctx.beginPath();
  ctx.moveTo(-r * 0.52, -r * 0.52);
  ctx.lineTo(r * 0.52, -r * 0.52);
  ctx.quadraticCurveTo(r * 0.45, r * 0.28, 0, r * 0.34);
  ctx.quadraticCurveTo(-r * 0.45, r * 0.28, -r * 0.52, -r * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Stem & base
  ctx.fillRect(-r * 0.14, r * 0.32, r * 0.28, r * 0.28);
  ctx.strokeRect(-r * 0.14, r * 0.32, r * 0.28, r * 0.28);
  ctx.fillStyle = '#e67700';
  ctx.beginPath();
  ctx.roundRect(-r * 0.44, r * 0.56, r * 0.88, r * 0.22, 4);
  ctx.fill();
  ctx.stroke();

  // Orbiting mini stars around the trophy
  for (let i = 0; i < 6; i += 1) {
    const a = sim.time * 2.6 + (i * Math.PI * 2) / 6;
    drawFivePointStar(
      ctx,
      Math.cos(a) * r * 1.25,
      Math.sin(a) * r * 0.85,
      r * 0.24,
      r * 0.11,
      i % 2 === 0 ? '#ffffff' : '#ffea00'
    );
  }

  ctx.restore();
}
