/**
 * Chomp Cosmos v5 — Interactive Realm Toys, Mini-Game Spectacle,
 * Animated Live-Diorama Title Screen & Stage 56 Grand Finale Renderer
 *
 * Crisp painterly/storybook vector + illustrated WebP sprite compositing at 60fps.
 * Zero text walls — 100% visual & icon-driven for Daniel (6) & Gal (3).
 */

import { drawIllustratedSprite, drawCachedGlow } from './sprite-art.js';
import { drawStarShape } from './sprites.js';
import { syncTitleDioramaLayout } from './title-diorama.js';

export function drawRealmGimmicks(ctx, state, t) {
  if (!state.gimmicks || state.gimmicks.length === 0) return;

  for (const g of state.gimmicks) {
    ctx.save();
    ctx.translate(g.x, g.y);

    const pulse = g.triggerAnim || 0;
    const bounceScale = 1 + Math.sin(pulse * Math.PI) * 0.24;

    switch (g.kind) {
      case 'speed_strip':
        drawWheelsSpeedStrip(ctx, g, t, pulse);
        break;
      case 'jump_ramp':
        drawWheelsJumpRamp(ctx, g, t, pulse);
        break;
      case 'car_wash':
        drawWheelsCarWash(ctx, g, t, pulse);
        break;
      case 'reef_current':
        drawReefUpdraftCurrent(ctx, g, t, pulse);
        break;
      case 'bouncy_cushion':
        drawLivingRoomCushion(ctx, g, t, pulse, bounceScale);
        break;
      case 'ice_glide':
        drawIceGlideZone(ctx, g, t, pulse);
        break;
      case 'rink_bumper':
        drawRinkBumper(ctx, g, t, pulse, bounceScale);
        break;
      case 'lazy_susan':
        drawKitchenLazySusan(ctx, g, t, pulse);
        break;
      case 'ocean_current':
        drawWorldOceanCurrent(ctx, g, t, pulse);
        break;
      case 'dew_trampoline':
        drawDewTrampoline(ctx, g, t, pulse, bounceScale);
        break;
      case 'cloud_trampoline':
        drawCloudTrampoline(ctx, g, t, pulse, bounceScale);
        break;
      case 'warp_ring':
        drawCosmosWarpRing(ctx, g, t, pulse);
        break;
      case 'gravity_well':
        drawMultiverseGravityWell(ctx, g, t, pulse);
        break;
      default:
        break;
    }
    ctx.restore();
  }
}

function drawWheelsSpeedStrip(ctx, g, t, pulse) {
  ctx.rotate(g.angle);
  const hl = g.length * 0.5;
  const hw = g.width * 0.5;

  // Flat painted road-marking underglow directly on the asphalt lane (zero opaque billboard!)
  ctx.fillStyle = pulse > 0.08
    ? `rgba(253, 224, 71, ${0.32 + pulse * 0.28})`
    : 'rgba(251, 191, 36, 0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 0, hl * 1.15, hw * 1.38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle painted lane side-rails (thin translucent amber road-paint ticks)
  ctx.strokeStyle = `rgba(254, 240, 138, ${0.55 + pulse * 0.4})`;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-hl + 6, -hw); ctx.lineTo(hl - 6, -hw);
  ctx.moveTo(-hl + 6, hw);  ctx.lineTo(hl - 6, hw);
  ctx.stroke();

  // 3 flat glowing chevrons painted directly on the road, sequentially pulsing forward >>>
  const wavePhase = (t * 6.5) % 3;
  const chevronXs = [-hl * 0.58, 0, hl * 0.58];
  const chevH = hw * 0.78;
  for (let i = 0; i < 3; i++) {
    const cx = chevronXs[i];
    const distWave = Math.abs(((wavePhase - i + 3) % 3) - 0.5);
    const lit = Math.max(0, 1 - distWave * 1.15);
    const alpha = Math.min(1, 0.52 + lit * 0.46 + pulse * 0.35);

    // Outer warm orange-gold painted glow stroke
    ctx.strokeStyle = `rgba(249, 115, 22, ${alpha * 0.72})`;
    ctx.lineWidth = 9.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 10, -chevH);
    ctx.lineTo(cx + 8, 0);
    ctx.lineTo(cx - 10, chevH);
    ctx.stroke();

    // Inner bright neon-gold road paint chevron
    ctx.strokeStyle = lit > 0.55 || pulse > 0.15
      ? `rgba(255, 252, 210, ${alpha})`
      : `rgba(253, 224, 71, ${alpha})`;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(cx - 10, -chevH);
    ctx.lineTo(cx + 8, 0);
    ctx.lineTo(cx - 10, chevH);
    ctx.stroke();
  }
}

function drawWheelsJumpRamp(ctx, g, t, pulse) {
  ctx.rotate(g.angle);
  const hl = g.length * 0.5;
  const hw = g.width * 0.5;
  const bounce = 1 + Math.sin(pulse * Math.PI) * 0.12;
  ctx.scale(bounce, bounce);

  // 1. Crisp elevated 3D asphalt drop-shadow cast off the high launch lip (+x)!
  ctx.fillStyle = 'rgba(10, 18, 36, 0.42)';
  ctx.beginPath();
  ctx.moveTo(-hl + 4, -hw + 3);
  ctx.lineTo(hl + 14, -hw + 8);
  ctx.lineTo(hl + 14, hw + 9);
  ctx.lineTo(-hl + 4, hw + 4);
  ctx.closePath();
  ctx.fill();

  // 2. Pulsing rainbow launch glow at the high lip!
  const glowAlpha = 0.28 + Math.sin(t * 7 + g.phase) * 0.12 + pulse * 0.42;
  drawCachedGlow(
    ctx,
    'jump_ramp_lip_glow',
    hl * 0.75,
    0,
    hw * 1.65,
    [[0, 'rgba(253, 224, 71, 0.85)'], [0.5, 'rgba(255, 82, 217, 0.42)'], [1, 'rgba(56, 248, 255, 0)']],
    glowAlpha
  );

  // 3. Sturdy side-guard steel rails (gives immediate 3D stunt-ramp silhouette!)
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-hl, -hw - 3, hl * 2, hw * 2 + 6, [6, 9, 9, 6]);
  ctx.fill();
  ctx.stroke();

  // 4. Vibrant rainbow stunt-ramp stripes ascending from low entry (-hl) to high lip (+hl)!
  const stripeCols = ['#38bdf8', '#4ade80', '#fde047', '#fb923c', '#ff595e', '#ff52d9'];
  const rampW = hl * 2 - 14;
  const stripeW = rampW / stripeCols.length;
  for (let i = 0; i < stripeCols.length; i++) {
    ctx.fillStyle = stripeCols[i];
    ctx.fillRect(-hl + 3 + i * stripeW, -hw + 1, stripeW + 0.6, hw * 2 - 2);
  }

  // Subtle highlight bevel showing upward slope toward the high launch lip (+x)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(0, -hw + 1, hl - 11, hw * 2 - 2);

  // 5. Classic black-and-white checkered racing launch lip on the right (+hl) edge!
  const lipX = hl - 11;
  const cells = 4;
  const cellH = (hw * 2 - 2) / cells;
  for (let c = 0; c < cells; c++) {
    ctx.fillStyle = c % 2 === 0 ? '#ffffff' : '#0f172a';
    ctx.fillRect(lipX, -hw + 1 + c * cellH, 9, cellH);
  }

  // 6. Bright animated white/gold launch chevrons pointing straight off the ramp!
  const shift = ((t * 58) % 24) - 12;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const bx of [-hl * 0.45 + shift * 0.4, hl * 0.12 + shift * 0.4]) {
    ctx.beginPath();
    ctx.moveTo(bx - 7, -hw * 0.56);
    ctx.lineTo(bx + 7, 0);
    ctx.lineTo(bx - 7, hw * 0.56);
    ctx.stroke();
  }

  // Glossy crisp yellow-white safety border
  ctx.strokeStyle = pulse > 0.1 ? '#fffbeb' : '#fde047';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-hl, -hw, hl * 2, hw * 2, [5, 7, 7, 5]);
  ctx.stroke();
}

function drawWheelsCarWash(ctx, g, t, pulse) {
  const hl = (g.length || 128) * 0.5;
  const hw = (g.width || 76) * 0.5;
  const bounce = 1 + Math.sin(pulse * Math.PI) * 0.1;
  const spinRate = 3.2 + (g.washSpin || 0) * 8.5;

  // 1. Soft aquatic wash-bay shadow + rounded soapy sky-blue driveway tile pad
  ctx.fillStyle = 'rgba(10, 22, 46, 0.30)';
  ctx.beginPath();
  ctx.roundRect(-hl - 4, -hw + 5, hl * 2 + 8, hw * 2 + 4, 22);
  ctx.fill();

  ctx.fillStyle = '#0ea5e9';
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.roundRect(-hl, -hw, hl * 2, hw * 2, 20);
  ctx.fill();
  ctx.stroke();

  // Inner shimmering wet soap-water lane bay
  ctx.fillStyle = `rgba(186, 230, 253, ${0.42 + pulse * 0.25})`;
  ctx.beginPath();
  ctx.roundRect(-hl + 7, -hw + 9, hl * 2 - 14, hw * 2 - 18, 13);
  ctx.fill();

  // Subtle wet soapy puddles & drive-through chevron arrows pointing cleanly through the bay!
  ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.beginPath();
  ctx.ellipse(-hl * 0.44, 12, 22, 10, -0.15, 0, Math.PI * 2);
  ctx.ellipse(hl * 0.42, -10, 20, 9, 0.2, 0, Math.PI * 2);
  ctx.fill();

  const shift = ((t * 44) % 24) - 12;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const cx of [-hl * 0.58 + shift * 0.35, hl * 0.52 + shift * 0.35]) {
    ctx.beginPath();
    ctx.moveTo(cx - 7, -11);
    ctx.lineTo(cx + 6, 0);
    ctx.lineTo(cx - 7, 11);
    ctx.stroke();
  }

  // 2. Soft rainbow glow halo behind the overhead car-wash arch
  drawCachedGlow(
    ctx,
    'car_wash_rainbow_glow',
    0,
    -6,
    hl * 1.15,
    [[0, 'rgba(56, 248, 255, 0.55)'], [0.5, 'rgba(255, 82, 217, 0.26)'], [1, 'rgba(253, 224, 71, 0)']],
    0.58 + pulse * 0.38
  );

  // 3. Spinning fluffy foam brush rollers flanking top & bottom of the drive-through lane!
  const rollerCols = ['#ff52d9', '#38f8ff'];
  for (let side = 0; side < 2; side++) {
    const sy = side === 0 ? -hw + 4 : hw - 4;
    ctx.save();
    ctx.translate(0, sy);
    ctx.rotate(t * spinRate * (side === 0 ? 1 : -1));
    ctx.fillStyle = rollerCols[side];
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    // 8 fluffy bristle petals around each roller hub
    for (let b = 0; b < 8; b++) {
      const a = (b / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 11, Math.sin(a) * 11, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 4. Twin candy-striped wash arch pillars on top and bottom curbs!
  for (const py of [-hw - 2, hw + 2]) {
    ctx.fillStyle = '#ff595e';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-24, py - 9, 48, 18, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-10, py - 7, 8, 14);
    ctx.fillRect(6, py - 7, 8, 14);
  }

  // 5. Big Iconic 6-Band Bubbly Rainbow Overhead Arch!
  ctx.save();
  ctx.scale(bounce, bounce);
  const archBands = ['#ff595e', '#fb923c', '#fde047', '#4ade80', '#38bdf8', '#c084fc'];
  for (let i = 0; i < archBands.length; i++) {
    const r = hw + 2 - i * 3.8;
    ctx.strokeStyle = archBands[i];
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 2, r, Math.PI * 0.58, Math.PI * 1.42, false);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 2, r, -Math.PI * 0.42, Math.PI * 0.42, false);
    ctx.stroke();
  }

  // Overhead central rainbow-ribbon gantry beam spanning across the arch top
  const beamW = 24;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-beamW * 0.5, -hw - 12, beamW, hw * 2 + 24, 12);
  ctx.fill();
  ctx.stroke();

  // Rainbow stripes painted along the overhead gantry bar!
  const segH = (hw * 2 + 12) / archBands.length;
  for (let i = 0; i < archBands.length; i++) {
    ctx.fillStyle = archBands[i];
    ctx.beginPath();
    ctx.roundRect(-beamW * 0.5 + 3, -hw - 6 + i * segH, beamW - 6, segH - 1.5, 4);
    ctx.fill();
  }

  // Animated cyan water-spray mist jets fanning softly from the gantry!
  const sprayPulse = 0.55 + Math.sin(t * 9) * 0.25 + pulse * 0.35;
  ctx.strokeStyle = `rgba(125, 249, 255, ${sprayPulse})`;
  ctx.lineWidth = 2.4;
  for (const sy of [-22, 0, 22]) {
    for (const dir of [-1, 1]) {
      const len = 18 + Math.sin(t * 12 + sy) * 5 + pulse * 10;
      ctx.beginPath();
      ctx.moveTo(dir * 12, sy);
      ctx.lineTo(dir * (12 + len), sy + Math.sin(t * 8 + sy) * 5);
      ctx.stroke();
    }
  }

  // 6. Fluffy cartoon soap-suds foam puffs & rising iridescent bubbles on the arch!
  const foamPuffs = [
    [-12, -hw - 10, 11], [0, -hw - 15, 13.5], [12, -hw - 9, 10.5],
    [-11, hw + 10, 10.5], [0, hw + 14, 12.5], [12, hw + 9, 10],
  ];
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#bae6fd';
  ctx.lineWidth = 2;
  for (const [fx, fy, fr] of foamPuffs) {
    ctx.beginPath();
    ctx.arc(fx, fy, fr + Math.sin(t * 5 + fx) * 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Floating animated iridescent soap bubbles drifting around the arch
  for (let i = 0; i < 6; i++) {
    const phase = (t * 0.7 + i * 0.17) % 1;
    const bx = Math.sin(phase * 6 + i * 2.1) * (hl * 0.72);
    const by = -hw + 6 + ((i * 29) % Math.round(hw * 1.8)) - phase * 18;
    const br = 5.5 + (i % 3) * 2.4 + pulse * 2.2;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(224, 249, 255, 0.72)' : 'rgba(252, 231, 243, 0.72)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Twinkling 4-point squeaky-clean stars crowning the car-wash arch!
  const starScale = 1 + Math.sin(t * 7) * 0.18 + pulse * 0.35;
  drawStarShape(ctx, 0, -hw - 17, 8.5 * starScale, '#fde047');
  drawStarShape(ctx, 18, -hw + 2, 6 * starScale, '#ffffff');
  drawStarShape(ctx, -18, hw - 4, 6 * starScale, '#38f8ff');
  ctx.restore();
}

function drawReefUpdraftCurrent(ctx, g, t, pulse) {
  ctx.rotate(g.angle);
  const L = g.length;
  const W = g.width;
  const hl = L * 0.5;
  const hw = W * 0.5;

  // Shimmering aqua stream ribbon aura
  const grad = ctx.createLinearGradient(-hl, 0, hl, 0);
  grad.addColorStop(0, `rgba(56, 248, 255, ${0.14 + pulse * 0.24})`);
  grad.addColorStop(0.5, `rgba(94, 242, 255, ${0.34 + pulse * 0.3})`);
  grad.addColorStop(1, 'rgba(123, 241, 168, 0.06)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, hl * 1.05, hw * 1.02, 0, 0, Math.PI * 2);
  ctx.fill();

  // Coral vent ring at the base of the updraft
  ctx.fillStyle = '#0e7490';
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(-hl + 14, 0, 12, hw * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 3 silky undulating translucent current flow ribbons
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let r = -1; r <= 1; r++) {
    const oy = r * (hw * 0.42);
    ctx.strokeStyle = r === 0
      ? `rgba(255, 255, 255, ${0.76 + pulse * 0.22})`
      : `rgba(125, 249, 255, ${0.56 + pulse * 0.25})`;
    ctx.lineWidth = r === 0 ? 4.2 : 2.8;
    ctx.beginPath();
    for (let x = -hl + 14; x <= hl - 10; x += 6) {
      const wave = Math.sin(x * 0.032 - t * 6.5 + r * 1.4 + g.phase) * 5.2;
      if (x === -hl + 14) ctx.moveTo(x, oy + wave);
      else ctx.lineTo(x, oy + wave);
    }
    ctx.stroke();
  }

  // Flowing directional arrow chevrons + rising luminous bubbles
  const shift = (t * 115) % 54;
  for (let x = -hl + 16 + shift; x < hl - 12; x += 54) {
    const fade = 1 - Math.abs(x) / hl;
    ctx.strokeStyle = `rgba(255, 252, 220, ${0.45 + fade * 0.5})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(x - 10, -14);
    ctx.lineTo(x + 6, 0);
    ctx.lineTo(x - 10, 14);
    ctx.stroke();
  }

  // Animated pearl bubbles riding the stream
  for (let i = 0; i < 6; i++) {
    const frac = ((t * 0.8 + i * 0.17 + g.phase * 0.1) % 1);
    const bx = -hl + 15 + frac * (L - 25);
    const by = Math.sin(frac * 9 + i * 2) * (hw * 0.5);
    const br = 4.5 + (i % 3) * 2.5;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 244, 175, 0.78)' : 'rgba(220, 252, 255, 0.65)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawLivingRoomCushion(ctx, g, t, pulse, bounceScale) {
  ctx.rotate(g.angle);
  const squishX = bounceScale * (1 + Math.sin(t * 3.5 + g.phase) * 0.03);
  const squishY = (2 - bounceScale) * (1 - Math.sin(t * 3.5 + g.phase) * 0.03);
  ctx.scale(squishX, squishY);

  const r = g.radius;
  const [cMain, cLight, cTrim] = g.palette;

  // Soft floor contact shadow
  ctx.fillStyle = 'rgba(25, 16, 40, 0.34)';
  ctx.beginPath();
  ctx.roundRect(-r + 6, -r * 0.84 + 10, r * 2, r * 1.68, 26);
  ctx.fill();

  // Pulsing bounce halo ring underneath cushion
  const ringR = r * (1.16 + Math.sin(t * 5 + g.phase) * 0.07 + pulse * 0.25);
  ctx.strokeStyle = `rgba(255, 230, 109, ${0.48 + pulse * 0.45})`;
  ctx.lineWidth = 3.2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Plump quilted pillow silhouette with pinched plush corners
  const bodyGrad = ctx.createRadialGradient(-r * 0.28, -r * 0.25, r * 0.12, 0, 0, r * 1.15);
  bodyGrad.addColorStop(0, '#ffffff');
  bodyGrad.addColorStop(0.22, cLight);
  bodyGrad.addColorStop(0.75, cMain);
  bodyGrad.addColorStop(1, '#581c87');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-r, -r * 0.72);
  ctx.quadraticCurveTo(0, -r * 0.96, r, -r * 0.72);
  ctx.quadraticCurveTo(r * 1.06, 0, r, r * 0.72);
  ctx.quadraticCurveTo(0, r * 0.96, -r, r * 0.72);
  ctx.quadraticCurveTo(-r * 1.06, 0, -r, -r * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Quilted diamond stitching lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r * 0.65, -r * 0.55); ctx.lineTo(r * 0.65, r * 0.55);
  ctx.moveTo(r * 0.65, -r * 0.55); ctx.lineTo(-r * 0.65, r * 0.55);
  ctx.stroke();

  // Golden piping corner tassels
  for (const [cx, cy] of [[-r * 0.92, -r * 0.68], [r * 0.92, -r * 0.68], [-r * 0.92, r * 0.68], [r * 0.92, r * 0.68]]) {
    ctx.fillStyle = cTrim;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Glossy tufted golden center button + bouncy spring star!
  ctx.fillStyle = cTrim;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawStarShape(ctx, 0, 0, 8.5, '#ffffff');
}

function drawIceGlideZone(ctx, g, t, pulse) {
  ctx.rotate(g.angle);
  const hl = g.length * 0.5;
  const hw = g.width * 0.5;

  // Lightweight translucent crystalline ice-slick oval (zero ctx.clip(), zero per-frame gradient!)
  ctx.fillStyle = `rgba(186, 230, 253, ${0.26 + pulse * 0.24})`;
  ctx.strokeStyle = `rgba(224, 249, 255, ${0.72 + pulse * 0.25})`;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, hl, hw, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crisp inner glossy sheen
  ctx.fillStyle = `rgba(255, 255, 255, ${0.22 + pulse * 0.2})`;
  ctx.beginPath();
  ctx.ellipse(-hl * 0.12, -hw * 0.16, hl * 0.66, hw * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3 pulsing frosty speed chevrons inside the slick patch (zero clipping!)
  const wave = (t * 5.2) % 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 3; i++) {
    const cx = (i - 1) * (hl * 0.48);
    const lit = Math.max(0, 1 - Math.abs(((wave - i + 3) % 3) - 0.5) * 1.1);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.45 + lit * 0.52})`;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(cx - 8, -12);
    ctx.lineTo(cx + 8, 0);
    ctx.lineTo(cx - 8, 12);
    ctx.stroke();
  }
}

function drawRinkBumper(ctx, g, t, pulse, bounceScale) {
  ctx.rotate(g.angle);
  ctx.scale(bounceScale, 2 - bounceScale);
  const hl = (g.length || 80) * 0.5;
  const hw = (g.width || 22) * 0.5;

  // Classic red-yellow-white hockey dasher-board bouncy bumper (fast flat fills!)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.beginPath();
  ctx.roundRect(-hl + 2, -hw + 4, hl * 2, hw * 2, hw);
  ctx.fill();

  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-hl, -hw, hl * 2, hw * 2, hw);
  ctx.fill();
  ctx.stroke();

  // Top yellow kick-plate stripe
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.roundRect(-hl + 4, -hw + 2.5, hl * 2 - 8, hw * 0.72, hw * 0.4);
  ctx.fill();

  // Flashing bumper indicator dots
  const glow = 0.7 + Math.sin(t * 8 + g.phase) * 0.3;
  ctx.fillStyle = `rgba(255, 255, 255, ${glow})`;
  ctx.beginPath();
  for (const bx of [-hl * 0.55, 0, hl * 0.55]) {
    ctx.moveTo(bx + 4 + pulse * 2, 0);
    ctx.arc(bx, 0, 4 + pulse * 2, 0, Math.PI * 2);
  }
  ctx.fill();
}

function drawKitchenLazySusan(ctx, g, t, pulse) {
  const r = g.radius;
  const spin = t * 1.8 * g.spinDir;

  // Warm sizzling stove-top outer halo
  const aura = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r * (1.28 + pulse * 0.25));
  aura.addColorStop(0, `rgba(253, 224, 71, ${0.42 + pulse * 0.3})`);
  aura.addColorStop(0.65, `rgba(244, 114, 182, ${0.26 + pulse * 0.25})`);
  aura.addColorStop(1, 'rgba(244, 114, 182, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, r * (1.28 + pulse * 0.25), 0, Math.PI * 2);
  ctx.fill();

  // Rotating pastel-gold wooden/candy lazy-susan turntable
  ctx.save();
  ctx.rotate(spin);

  const disc = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r);
  disc.addColorStop(0, '#fff7ed');
  disc.addColorStop(0.55, '#fde68a');
  disc.addColorStop(1, '#fb7185');
  ctx.fillStyle = disc;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Concentric glowing stove-sizzle spiral arcs
  for (let ring = 0; ring < 3; ring++) {
    const rr = r * (0.34 + ring * 0.23);
    ctx.strokeStyle = ring % 2 === 0 ? 'rgba(255, 82, 217, 0.78)' : 'rgba(249, 115, 22, 0.85)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, rr, ring * 1.1, ring * 1.1 + Math.PI * 1.35);
    ctx.stroke();
  }

  // 4 curved swirl arrows + colorful sprinkle studs
  const sprinkleCols = ['#ff595e', '#38bdf8', '#4ade80', '#a855f7'];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const sx = Math.cos(a) * (r * 0.74);
    const sy = Math.sin(a) * (r * 0.74);
    ctx.fillStyle = sprinkleCols[i];
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  drawStarShape(ctx, 0, 0, 14 + pulse * 4, '#ffffff');
  ctx.restore();
}

function drawWorldOceanCurrent(ctx, g, t, pulse) {
  ctx.rotate(g.angle);
  const L = g.length;
  const W = g.width;
  const hl = L * 0.5;
  const hw = W * 0.5;

  // Cartographer's glowing cerulean jet-stream ribbon
  const grad = ctx.createLinearGradient(-hl, 0, hl, 0);
  grad.addColorStop(0, 'rgba(56, 189, 248, 0.12)');
  grad.addColorStop(0.5, `rgba(103, 232, 249, ${0.38 + pulse * 0.32})`);
  grad.addColorStop(1, 'rgba(253, 224, 71, 0.16)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, hl * 1.05, hw * 0.95, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated dashed nautical current streamlines
  ctx.save();
  ctx.setLineDash([18, 12]);
  ctx.lineDashOffset = -t * 95;
  for (let r = -1; r <= 1; r++) {
    const oy = r * (hw * 0.44);
    ctx.strokeStyle = r === 0 ? '#fef08a' : 'rgba(224, 249, 255, 0.85)';
    ctx.lineWidth = r === 0 ? 4.2 : 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = -hl + 14; x <= hl - 14; x += 16) {
      const wave = Math.sin(x * 0.04 - t * 6 + r) * 6.5;
      if (x === -hl + 14) ctx.moveTo(x, oy + wave);
      else ctx.lineTo(x, oy + wave);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Ornate golden compass rose medallion at stream entry
  ctx.save();
  ctx.translate(-hl * 0.48, 0);
  ctx.rotate(t * 1.2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawStarShape(ctx, 0, 0, 14, '#fde047');
  ctx.restore();

  // Directional jet-stream arrowheads
  const shift = (t * 105) % 58;
  for (let x = -hl * 0.2 + shift; x < hl - 12; x += 58) {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(x + 12, 0);
    ctx.lineTo(x - 6, -11);
    ctx.lineTo(x - 2, 0);
    ctx.lineTo(x - 6, 11);
    ctx.closePath();
    ctx.fill();
  }
}

function drawDewTrampoline(ctx, g, t, pulse, bounceScale) {
  ctx.scale(bounceScale, 2 - bounceScale);
  const r = g.radius;

  // Soft aqua-emerald bioluminescent halo underneath the dew-drop pad
  const aura = ctx.createRadialGradient(0, 0, r * 0.45, 0, 0, r * (1.36 + pulse * 0.2));
  aura.addColorStop(0, `rgba(94, 242, 255, ${0.34 + pulse * 0.25})`);
  aura.addColorStop(0.65, 'rgba(183, 255, 112, 0.16)');
  aura.addColorStop(1, 'rgba(94, 242, 255, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, r * (1.36 + pulse * 0.2), 0, Math.PI * 2);
  ctx.fill();

  // Translucent botanical dew-drop cushion with rich storybook depth & warm lime caustic core
  const g1 = ctx.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.08, 0, r * 0.08, r);
  g1.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
  g1.addColorStop(0.28, 'rgba(165, 243, 252, 0.78)');
  g1.addColorStop(0.64, 'rgba(52, 211, 153, 0.62)');
  g1.addColorStop(0.88, 'rgba(14, 165, 233, 0.74)');
  g1.addColorStop(1, 'rgba(7, 89, 133, 0.85)');
  ctx.fillStyle = g1;
  ctx.strokeStyle = 'rgba(224, 255, 252, 0.92)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Warm bottom-right refracted golden-lime caustic crescent (real water-droplet optics!)
  const caustic = ctx.createRadialGradient(r * 0.24, r * 0.28, r * 0.04, r * 0.22, r * 0.26, r * 0.56);
  caustic.addColorStop(0, 'rgba(236, 252, 203, 0.82)');
  caustic.addColorStop(0.55, 'rgba(134, 239, 172, 0.42)');
  caustic.addColorStop(1, 'rgba(134, 239, 172, 0)');
  ctx.fillStyle = caustic;
  ctx.beginPath();
  ctx.arc(r * 0.18, r * 0.2, r * 0.56, 0, Math.PI * 2);
  ctx.fill();

  // Twin glossy curved studio specular highlights
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.3, -r * 0.32, r * 0.28, r * 0.14, -0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-r * 0.52, -r * 0.05, r * 0.075, 0, Math.PI * 2);
  ctx.fill();

  // Gentle springy inner ripple + twinkling water sparkle
  const rip = ((t * 1.15 + g.phase) % 1);
  ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - rip) * 0.65})`;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, r * (0.34 + rip * 0.64), 0, Math.PI * 2);
  ctx.stroke();
  drawStarShape(ctx, -r * 0.36, -r * 0.38, 6 + pulse * 3, '#ffffff');
}

function drawCloudTrampoline(ctx, g, t, pulse, bounceScale) {
  ctx.scale(bounceScale, 2 - bounceScale);
  const r = g.radius;

  // Warm sunset golden-rose halo framing the storybook cloud booster!
  const aura = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * (1.42 + pulse * 0.22));
  aura.addColorStop(0, `rgba(255, 240, 175, ${0.42 + pulse * 0.28})`);
  aura.addColorStop(0.58, 'rgba(251, 146, 60, 0.18)');
  aura.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, r * (1.42 + pulse * 0.22), 0, Math.PI * 2);
  ctx.fill();

  // Soft painted pastel rainbow ribbon arching softly over the cloud
  const cols = ['rgba(255, 107, 138, 0.85)', 'rgba(254, 215, 102, 0.88)', 'rgba(103, 232, 249, 0.85)'];
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = cols[i];
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.arc(0, 6, r * (0.98 - i * 0.11), Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
  }

  // Painterly Ghibli/Pixar volumetric sunset cloud (peach-cream lit crown + warm lavender-coral shadow base!)
  const puffs = [
    [-r * 0.54, 8, r * 0.42],
    [r * 0.54, 8, r * 0.42],
    [-r * 0.24, -4, r * 0.48],
    [r * 0.26, -3, r * 0.45],
    [0, -10, r * 0.52],
    [0, 11, r * 0.48],
  ];

  // Warm rose-violet underside shadow layer
  ctx.fillStyle = 'rgba(157, 78, 128, 0.34)';
  ctx.beginPath();
  for (const [px, py, pr] of puffs) {
    ctx.moveTo(px + pr, py + 5);
    ctx.arc(px, py + 5, pr * 0.98, 0, Math.PI * 2);
  }
  ctx.fill();

  // Rich sunset-lit volumetric cloud fill
  const cloudG = ctx.createLinearGradient(0, -r * 0.68, 0, r * 0.62);
  cloudG.addColorStop(0, '#fffdf5');
  cloudG.addColorStop(0.45, '#ffedd5');
  cloudG.addColorStop(0.82, '#fbcfe8');
  cloudG.addColorStop(1, '#c084fc');
  ctx.fillStyle = cloudG;
  ctx.beginPath();
  for (const [px, py, pr] of puffs) {
    ctx.moveTo(px + pr, py);
    ctx.arc(px, py, pr, 0, Math.PI * 2);
  }
  ctx.fill();

  // Sun-kissed creamy golden top puff highlights
  for (const [hx, hy, hr] of [[-r * 0.26, -r * 0.2, r * 0.26], [r * 0.04, -r * 0.3, r * 0.32], [r * 0.34, -r * 0.12, r * 0.22]]) {
    const hg = ctx.createRadialGradient(hx, hy, 1, hx, hy, hr);
    hg.addColorStop(0, 'rgba(255, 255, 245, 0.95)');
    hg.addColorStop(1, 'rgba(255, 250, 220, 0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft golden-tinted outline around cloud silhouette
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, -10, r * 0.52, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  // Floating glowing turquoise-gold upward wind-boost chevrons + stars!
  const bob = Math.sin(t * 6.5 + g.phase) * 4.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 5.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-11, 2 + bob);
  ctx.lineTo(0, -10 + bob);
  ctx.lineTo(11, 2 + bob);
  ctx.stroke();
  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  drawStarShape(ctx, -r * 0.62, -r * 0.35 + bob * 0.4, 5.5, '#fef08a');
  drawStarShape(ctx, r * 0.64, -r * 0.28 - bob * 0.4, 5, '#ffffff');
}

function drawCosmosWarpRing(ctx, g, t, pulse) {
  ctx.rotate(g.angle);
  const r = g.radius;
  const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.4);
  glow.addColorStop(0, `rgba(56, 248, 255, ${0.42 + pulse * 0.4})`);
  glow.addColorStop(0.6, 'rgba(192, 132, 252, 0.25)');
  glow.addColorStop(1, 'rgba(192, 132, 252, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Tilted glowing sci-fi portal ring
  ctx.strokeStyle = '#38f8ff';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.52, r * 1.02, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.lineDashOffset = -t * 55;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.68, r * 1.15, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Forward boost chevron
  const shift = Math.sin(t * 8 + g.phase) * 6;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6 + shift, -14);
  ctx.lineTo(12 + shift, 0);
  ctx.lineTo(-6 + shift, 14);
  ctx.stroke();
}

function drawMultiverseGravityWell(ctx, g, t, pulse) {
  const r = g.radius;
  const spin = t * 2.2 * g.spinDir;

  const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, r * (1.28 + pulse * 0.25));
  aura.addColorStop(0, 'rgba(255, 244, 175, 0.72)');
  aura.addColorStop(0.32, 'rgba(255, 158, 61, 0.44)');
  aura.addColorStop(0.68, 'rgba(217, 70, 239, 0.28)');
  aura.addColorStop(1, 'rgba(217, 70, 239, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, r * (1.28 + pulse * 0.25), 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(spin);
  for (let arm = 0; arm < 3; arm++) {
    ctx.save();
    ctx.rotate((arm * Math.PI * 2) / 3);
    ctx.strokeStyle = arm === 0 ? '#fde047' : arm === 1 ? '#38f8ff' : '#d946ef';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let s = 0; s <= 18; s++) {
      const f = s / 18;
      const a = f * Math.PI * 1.65;
      const rad = 14 + f * (r * 0.85);
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Luminous violet-black core with golden ring
  ctx.fillStyle = '#140328';
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, 16 + pulse * 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

/**
 * Draw crisp non-blocking Mini-Game Spectacle Entrance Medallion & End Reward Shower!
 * Zero English text — purely vivid icons, starbursts, and glowing counters!
 */
export function drawMiniGameSpectacle(ctx, state, w, h, t) {
  // 1. Mini-Game Entrance Curtain Burst (first ~1.35s of any mini-game)
  const ev = state.activeEvent;
  if (ev && ev.introTimer > 0) {
    const dur = ev.introMax || 1.35;
    const prog = 1 - ev.introTimer / dur; // 0 -> 1
    const alpha = prog < 0.2 ? prog / 0.2 : prog > 0.72 ? (1 - prog) / 0.28 : 1;
    const scale = prog < 0.25
      ? 0.45 + (prog / 0.25) * 0.72
      : 1.17 - Math.min(0.17, (prog - 0.25) * 0.3);

    const cx = w * 0.5;
    const cy = Math.min(h * 0.46, Math.max(180, h * 0.44));
    const accent = getMiniGameColor(ev.type);

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Radiant rotating starburst behind the entrance medallion (batched into 2 draw calls!)
    ctx.save();
    ctx.rotate(t * 2.2);
    for (let parity = 0; parity < 2; parity++) {
      ctx.fillStyle = parity === 0 ? `${accent}66` : 'rgba(255, 240, 130, 0.35)';
      ctx.beginPath();
      for (let i = parity; i < 16; i += 2) {
        const a = (i / 16) * Math.PI * 2;
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a - 0.1) * 145, Math.sin(a - 0.1) * 145);
        ctx.lineTo(Math.cos(a + 0.1) * 145, Math.sin(a + 0.1) * 145);
        ctx.closePath();
      }
      ctx.fill();
    }
    ctx.restore();

    // Glossy storybook circular medallion (fast crisp concentric fills)
    ctx.fillStyle = '#1e1b4b';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 72, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(79, 70, 229, 0.38)';
    ctx.beginPath();
    ctx.arc(-12, -14, 48, 0, Math.PI * 2);
    ctx.fill();

    // Secondary accent ring
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 82, t * 3, t * 3 + Math.PI * 1.5);
    ctx.stroke();

    // Bold, unmistakable mini-game emblem (zero words!)
    drawMiniGameEmblem(ctx, ev.type, state.boss?.spriteKey, 46, t);

    // Orbiting celebratory stars
    for (let k = 0; k < 6; k++) {
      const a = t * 4.5 + (k * Math.PI * 2) / 6;
      drawStarShape(ctx, Math.cos(a) * 94, Math.sin(a) * 94, 10, k % 2 === 0 ? '#fde047' : accent);
    }
    ctx.restore();
  }

  // 2. Mini-Game End Celebratory Reward Shower Medallion!
  const cel = state.eventCelebration;
  if (cel && cel.timer > 0) {
    const frac = Math.max(0, Math.min(1, cel.timer / cel.maxTimer));
    const alpha = frac > 0.8 ? (1 - frac) / 0.2 : frac < 0.25 ? frac / 0.25 : 1;
    const cx = w * 0.5;
    const cy = Math.min(h * 0.36, 250);

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(cx, cy - (1 - frac) * 18);

    // Golden reward aura
    const rg = ctx.createRadialGradient(0, 0, 12, 0, 0, 118);
    rg.addColorStop(0, 'rgba(255, 240, 130, 0.72)');
    rg.addColorStop(0.55, 'rgba(255, 165, 40, 0.32)');
    rg.addColorStop(1, 'rgba(255, 165, 40, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, 118, 0, Math.PI * 2);
    ctx.fill();

    // Giant sparkling star + bonus numeric score badge (icon + number only!)
    drawStarShape(ctx, 0, -10, 44, '#fde047');
    drawStarShape(ctx, -56, 6, 18, '#38f8ff');
    drawStarShape(ctx, 56, 6, 18, '#ff52d9');

    ctx.font = '900 32px "Trebuchet MS", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    const label = `+${cel.bonusScore}`;
    ctx.strokeText(label, 0, 44);
    ctx.fillStyle = '#fffbeb';
    ctx.fillText(label, 0, 44);

    ctx.restore();
  }
}

function getMiniGameColor(type) {
  switch (type) {
    case 'bubble_frenzy': return '#5ef2ff';
    case 'rainbow_rush': return '#ffca3a';
    case 'vortex_feast': return '#d946ef';
    case 'comet_rush': return '#38f8ff';
    case 'supernova_chain': return '#ff9e00';
    case 'pinata_dash': return '#ff52d9';
    case 'boss_encounter': return '#ff52d9';
    default: return '#fde047';
  }
}

function drawMiniGameEmblem(ctx, type, bossSpriteKey, r, t) {
  if (type === 'boss_encounter' && bossSpriteKey) {
    if (drawIllustratedSprite(ctx, bossSpriteKey, r * 2.35, t, { wobble: 0.05 })) {
      return;
    }
  }
  if (type === 'bubble_frenzy') {
    for (const [bx, by, br, col] of [[-14, 10, 22, '#5ef2ff'], [18, -14, 16, '#ff8fab'], [18, 18, 12, '#fde047']]) {
      ctx.fillStyle = `${col}88`;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    return;
  }
  if (type === 'rainbow_rush') {
    const cols = ['#ff595e', '#ffca3a', '#38f8ff'];
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = cols[i];
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 14, 38 - i * 9, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    drawStarShape(ctx, 0, 8, 18, '#ffffff');
    return;
  }
  if (type === 'pinata_dash') {
    if (!drawIllustratedSprite(ctx, 'treasure_chest', r * 2.1, t, { wobble: 0.06 })) {
      drawStarShape(ctx, 0, 0, 34, '#ff52d9');
    }
    return;
  }
  if (type === 'comet_rush') {
    ctx.strokeStyle = '#38f8ff';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-30, 26);
    ctx.lineTo(14, -14);
    ctx.stroke();
    drawStarShape(ctx, 18, -18, 22, '#fde047');
    return;
  }
  if (type === 'supernova_chain') {
    drawStarShape(ctx, 0, 0, 38, '#ff9e00');
    drawStarShape(ctx, 0, 0, 18, '#ffffff');
    return;
  }
  // Vortex Feast default swirl
  ctx.strokeStyle = '#d946ef';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, 30, t * 4, t * 4 + Math.PI * 1.45);
  ctx.stroke();
  ctx.strokeStyle = '#38f8ff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 17, -t * 5, -t * 5 + Math.PI * 1.4);
  ctx.stroke();
  drawStarShape(ctx, 0, 0, 11, '#fde047');
}

/**
 * Draw the vibrant Animated Live-Diorama Title Screen across the full viewport!
 * Shows a living multi-realm storybook panorama with creatures, monster trucks,
 * robot vacuums, hockey pucks, world countries, and cosmic planets gliding live!
 */
export function drawTitleDiorama(ctx, state, w, h, t, bgImages) {
  // 1. Panoramic Storybook Gradient: Cosmic Nebula Top -> Sunlit Sky Horizon -> Coral Reef Ocean Bottom
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
  skyGrad.addColorStop(0, '#0f0836');
  skyGrad.addColorStop(0.28, '#1e3a8a');
  skyGrad.addColorStop(0.54, '#0ea5e9');
  skyGrad.addColorStop(0.76, '#0284c7');
  skyGrad.addColorStop(1, '#064e6b');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Softly composite our painted Cosmos sky at top & painted Coral Reef at bottom with silky horizon blend!
  const cosmosImg = bgImages.get('cosmos');
  const reefImg = bgImages.get('reef');
  if (cosmosImg && cosmosImg.complete && cosmosImg.naturalWidth > 0) {
    ctx.save();
    ctx.globalAlpha = 0.68;
    ctx.drawImage(cosmosImg, 0, 0, w, h * 0.58);
    ctx.restore();
  }
  if (reefImg && reefImg.complete && reefImg.naturalWidth > 0) {
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.drawImage(reefImg, 0, h * 0.42, w, h * 0.58);
    ctx.restore();
  }

  // Deep silky atmospheric horizon mist that melts Cosmos seamlessly into Sunlit Coral Reef!
  const seam = ctx.createLinearGradient(0, h * 0.28, 0, h * 0.66);
  seam.addColorStop(0, 'rgba(15, 23, 66, 0)');
  seam.addColorStop(0.36, 'rgba(22, 78, 148, 0.72)');
  seam.addColorStop(0.52, 'rgba(14, 140, 198, 0.82)');
  seam.addColorStop(0.7, 'rgba(12, 118, 165, 0.48)');
  seam.addColorStop(1, 'rgba(6, 78, 107, 0)');
  ctx.fillStyle = seam;
  ctx.fillRect(0, h * 0.28, w, h * 0.38);

  // 2. Twinkling Cosmic Starfield & Shooting Comets in Upper Sky
  for (let i = 0; i < 65; i++) {
    const sx = ((i * 197.3 + t * (6 + (i % 3) * 4)) % w + w) % w;
    const sy = ((i * 89.7) % (h * 0.42));
    const tw = 0.4 + Math.sin(t * 3.2 + i * 1.3) * 0.5;
    ctx.fillStyle = i % 4 === 0 ? `rgba(253, 224, 71, ${tw})` : i % 3 === 0 ? `rgba(103, 232, 249, ${tw})` : `rgba(255, 255, 255, ${tw})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.3 + (i % 3) * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sunlit underwater caustic shafts across the lower ocean band
  for (let i = 0; i < 6; i++) {
    const rx = ((i + 0.15) / 6) * w + Math.sin(t * 0.6 + i) * 35;
    const rg = ctx.createLinearGradient(rx, h * 0.45, rx + 70, h);
    rg.addColorStop(0, 'rgba(210, 255, 250, 0.16)');
    rg.addColorStop(1, 'rgba(210, 255, 250, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(rx - 28, h * 0.45);
    ctx.lineTo(rx + 28, h * 0.45);
    ctx.lineTo(rx + 105, h);
    ctx.lineTo(rx + 10, h);
    ctx.closePath();
    ctx.fill();
  }

  // 3. Sweeping Translucent Rainbow Highway Ribbon Across Mid-Horizon (for Wheels & Countries!)
  ctx.save();
  const ribbonCols = ['rgba(255,89,94,0.22)', 'rgba(255,202,58,0.24)', 'rgba(56,248,255,0.24)'];
  for (let b = 0; b < 3; b++) {
    ctx.strokeStyle = ribbonCols[b];
    ctx.lineWidth = 11;
    ctx.beginPath();
    for (let x = -40; x <= w + 40; x += 36) {
      const y = h * 0.5 + b * 10 + Math.sin(x * 0.0045 + t * 0.9) * 28;
      if (x === -40) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 4. Live Interactive Parading Cast from ALL Favorite Realms (Tap-to-Boop!)
  const compact = h <= 460;
  const sc = compact ? 0.62 : 1.0;
  const diorama = syncTitleDioramaLayout(state, w, h);
  const parade = diorama.actors;

  // Expanding celebratory shockwaves from tapped title actors!
  for (let i = 0; i < diorama.shockwaves.length; i++) {
    const sw = diorama.shockwaves[i];
    const alpha = Math.max(0, sw.life / Math.max(0.05, sw.maxLife));
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = alpha * 0.85;
    ctx.lineWidth = 4.5 * alpha + 1.5;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  for (let i = 0; i < parade.length; i++) {
    const a = parade[i];
    const sz = a.drawSize || (a.size * sc);
    const boopFrac = a.boopTimer > 0 ? Math.max(0, Math.min(1, a.boopTimer / Math.max(0.1, a.boopDuration || 1.05))) : 0;
    const boopProg = 1 - boopFrac;
    let boopSpin = 0;
    let boopPop = 1;
    let boopHop = 0;
    if (boopFrac > 0) {
      // Hilarious snappy 360° spin + bouncy elastic pop when tapped!
      const easeSpin = boopProg < 0.55
        ? Math.sin((boopProg / 0.55) * Math.PI * 0.5) * Math.PI * 2
        : Math.PI * 2 + Math.sin((boopProg - 0.55) * Math.PI * 6) * 0.22 * boopFrac;
      boopSpin = easeSpin * (a.boopDir || 1);
      boopPop = 1 + Math.sin(boopProg * Math.PI * 3) * 0.22 * boopFrac + 0.14 * boopFrac;
      boopHop = Math.abs(Math.sin(boopProg * Math.PI * 2)) * 18 * boopFrac;
    }

    ctx.save();
    ctx.translate(a.x, a.y - boopHop);

    if (boopFrac > 0) {
      drawCachedGlow(
        ctx,
        'title_boop_halo',
        0,
        0,
        sz * 0.92,
        [[0, 'rgba(255, 251, 210, 0.85)'], [0.48, 'rgba(255, 82, 217, 0.44)'], [1, 'rgba(56, 248, 255, 0)']],
        boopFrac * 0.9
      );
    }

    ctx.rotate(boopSpin);
    ctx.scale(boopPop, boopPop);

    if (a.kind === 'planet') {
      // Painterly Saturn-style ringed planet
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.82)';
      ctx.lineWidth = 6 * sc;
      ctx.beginPath();
      ctx.ellipse(0, 0, sz * 0.82, sz * 0.24, -0.26, 0, Math.PI * 2);
      ctx.stroke();

      const pg = ctx.createRadialGradient(-sz * 0.18, -sz * 0.18, 4, 0, 0, sz * 0.48);
      pg.addColorStop(0, '#fef08a');
      pg.addColorStop(0.55, '#fb923c');
      pg.addColorStop(1, '#c2410c');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else if (a.kind === 'blackhole') {
      const bhG = ctx.createRadialGradient(0, 0, sz * 0.25, 0, 0, sz * 1.15);
      bhG.addColorStop(0, 'rgba(255, 200, 95, 0.85)');
      bhG.addColorStop(0.55, 'rgba(217, 70, 239, 0.42)');
      bhG.addColorStop(1, 'rgba(217, 70, 239, 0)');
      ctx.fillStyle = bhG;
      ctx.beginPath();
      ctx.arc(0, 0, sz * 1.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 4 * sc;
      ctx.beginPath();
      ctx.ellipse(0, 0, sz * 0.92, sz * 0.28, -0.24 + Math.sin(t * 2) * 0.05, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#070215';
      ctx.strokeStyle = '#fff3b0';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cute smiling eyes!
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-sz * 0.14, -sz * 0.05, sz * 0.075, 0, Math.PI * 2);
      ctx.arc(sz * 0.14, -sz * 0.05, sz * 0.075, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Soft radiant backlight rim so illustrated cast pops crisply!
      drawCachedGlow(
        ctx,
        'title_actor_rim',
        0,
        0,
        sz * 0.65,
        [[0, 'rgba(255, 255, 255, 0.22)'], [1, 'rgba(255, 255, 255, 0)']]
      );

      if (a.roadSpark) {
        // Playful turbo sparks trailing behind trucks & karts!
        for (let k = 0; k < 3; k++) {
          const ox = -(sz * 0.45 + ((t * 95 + k * 24) % 48));
          const oy = Math.sin(t * 14 + k * 2) * 8;
          drawStarShape(ctx, ox * (a.flip || 1), oy, 6 * sc, k % 2 === 0 ? '#fde047' : '#fb923c');
        }
      }

      ctx.scale(a.flip || 1, 1);
      drawIllustratedSprite(ctx, a.key, sz, t, { wobble: 0.04, phase: i * 1.2 });
    }
    ctx.restore();
  }

  // Celebratory Tap-to-Boop bubbles, stars & hearts bursting around tapped actors!
  for (let i = 0; i < diorama.particles.length; i++) {
    const p = diorama.particles[i];
    ctx.globalAlpha = p.alpha;
    if (p.kind === 'bubble') {
      ctx.fillStyle = 'rgba(186, 250, 255, 0.28)';
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x - p.r * 0.32, p.y - p.r * 0.32, p.r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'star') {
      drawStarShape(ctx, p.x, p.y, p.r * 1.35, p.color);
    } else if (p.kind === 'heart') {
      const s = p.r * 1.15;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.72);
      ctx.bezierCurveTo(-s * 1.1, s * 0.1, -s * 1.05, -s * 0.85, 0, -s * 0.22);
      ctx.bezierCurveTo(s * 1.05, -s * 0.85, s * 1.1, s * 0.1, 0, s * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;

  // 5. Rising Iridescent Diorama Bubbles along left & right frame borders
  for (let i = 0; i < 24; i++) {
    const side = i % 2 === 0 ? 0.05 + (i % 5) * 0.035 : 0.95 - (i % 5) * 0.035;
    const bx = w * side + Math.sin(t * 1.8 + i * 1.3) * 18;
    const by = h - (((t * (38 + (i % 4) * 14) + i * 73) % (h + 60)) - 30);
    const br = (5 + (i % 4) * 3.5) * sc;
    ctx.strokeStyle = 'rgba(220, 252, 255, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Draw real-time Stage 56/56 Grand Finale Cosmic Fireworks & Golden Star Shower on canvas!
 */
export function drawVictoryFinaleCanvas(ctx, state, w, h, t) {
  const rockets = state.finaleFireworks || [];
  if (rockets.length > 0) {
    ctx.lineCap = 'round';
    for (let rIdx = 0; rIdx < rockets.length; rIdx++) {
      const fw = rockets[rIdx];
      const age = fw.maxLife - fw.life;
      const prog = Math.max(0, Math.min(1, age / fw.maxLife));
      const alpha = 1 - Math.pow(prog, 1.5);
      if (alpha <= 0.02) continue;
      const cx = fw.xFrac * w;
      const cy = fw.yFrac * h;

      ctx.globalAlpha = alpha;

      // Expanding glowing halo ring (cached offscreen glow sprite!)
      const ringR = 14 + prog * fw.radius;
      drawCachedGlow(
        ctx,
        `fw_glow_${fw.color}`,
        cx,
        cy,
        ringR * 1.05,
        [[0, `${fw.color}aa`], [0.55, `${fw.color}33`], [1, 'rgba(0,0,0,0)']]
      );

      // Radial sparkling firework rays batched into 2 stroke passes + cached star tips!
      const spokes = Math.min(12, fw.spokes || 12);
      const d1 = ringR * 0.25;
      const drop = prog * prog * 36;
      ctx.lineWidth = Math.max(2.2, 4.8 * (1 - prog * 0.7));
      for (let parity = 0; parity < 2; parity++) {
        ctx.strokeStyle = parity === 0 ? fw.color : '#ffffff';
        ctx.beginPath();
        for (let i = parity; i < spokes; i += 2) {
          const a = (i / spokes) * Math.PI * 2 + fw.spin;
          const cosA = Math.cos(a);
          const sinA = Math.sin(a);
          const d2 = ringR * (0.88 + parity * 0.24);
          ctx.moveTo(cx + cosA * d1, cy + sinA * d1 + drop * 0.3);
          ctx.lineTo(cx + cosA * d2, cy + sinA * d2 + drop);
        }
        ctx.stroke();
      }
      const tipSize = Math.max(4.5, 10.5 * (1 - prog * 0.45));
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2 + fw.spin;
        const d2 = ringR * (0.88 + (i % 2) * 0.24);
        drawStarShape(ctx, cx + Math.cos(a) * d2, cy + Math.sin(a) * d2 + drop, tipSize, i % 2 === 0 ? '#fde047' : fw.color);
      }

      // Bright starburst core flash
      drawStarShape(ctx, cx, cy, Math.max(6, 17 * (1 - prog * 0.7)), '#ffffff');
    }
    ctx.globalAlpha = 1;
  }

  // Gentle falling golden cosmic confetti rain (zero per-piece ctx.save/restore!)
  const cols = ['#fde047', '#ff52d9', '#38f8ff', '#7bf1a8', '#ff9e3d'];
  for (let c = 0; c < cols.length; c++) {
    ctx.fillStyle = cols[c];
    for (let i = c; i < 25; i += cols.length) {
      const cx = ((i * 173.7 + Math.sin(t * 2 + i) * 32) % w + w) % w;
      const cy = ((t * (58 + (i % 5) * 16) + i * 97) % (h + 40)) - 20;
      const tilt = Math.abs(Math.cos(t * 3.5 + i));
      ctx.fillRect(cx - 5, cy - 3 * tilt, 10, Math.max(2, 6 * tilt));
    }
  }
}
