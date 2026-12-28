/**
 * Chomp Cosmos v12 — Glossy Canvas Renderer for the Icon-Only Surprise Prize Wheel
 *
 * Draws the 8-slice candy-rainbow wheel, chasing carnival bulbs, wooden pegs,
 * spring-animated top pointer flapper, cached crisp SVG slice icons, and
 * celebratory confetti fireworks — 100% icon-only, zero text walls, 60fps!
 */

import { WHEEL_SLICES, SLICE_ARC } from './prize-wheel.js';
import { getUiIconSvg, getEventSvg, getHatSvg, getPetSvg, getStickerSvg } from './icons.js';

const sliceIconImages = new Map();
let iconCacheInit = false;

function getSliceSvgMarkup(slice) {
  switch (slice.iconKind) {
    case 'event':
      return getEventSvg(slice.iconId);
    case 'hat':
      return getHatSvg(slice.iconId);
    case 'pet':
      return getPetSvg(slice.iconId);
    case 'sticker':
      return getStickerSvg(slice.iconId);
    case 'ui':
    default:
      return getUiIconSvg(slice.iconId);
  }
}

export function preloadPrizeWheelIcons() {
  if (iconCacheInit || typeof Image === 'undefined') return;
  iconCacheInit = true;
  for (const slice of WHEEL_SLICES) {
    const svg = getSliceSvgMarkup(slice);
    const img = new Image();
    img.decoding = 'async';
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    sliceIconImages.set(slice.id, img);
  }
}

function drawMiniStar(ctx, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.46;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMiniHeart(ctx, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.72);
  ctx.bezierCurveTo(-r * 1.1, r * 0.05, -r * 1.0, -r * 0.85, 0, -r * 0.25);
  ctx.bezierCurveTo(r * 1.0, -r * 0.85, r * 1.1, r * 0.05, 0, r * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawPrizeWheelCanvas(ctx, width, height, wheel) {
  if (!ctx || !wheel) return;
  preloadPrizeWheelIcons();

  const cx = width * 0.5;
  const cy = height * 0.52;
  const wheelR = Math.min(width, height) * 0.405;
  const rimR = wheelR + 17;
  const t = wheel.lightsPhase || 0;

  ctx.clearRect(0, 0, width, height);

  // 1. Soft spinning festive radial glow behind the wheel
  ctx.save();
  ctx.translate(cx, cy);
  const bgGlow = ctx.createRadialGradient(0, 0, wheelR * 0.4, 0, 0, rimR * 1.24);
  bgGlow.addColorStop(0, 'rgba(253, 224, 71, 0.34)');
  bgGlow.addColorStop(0.65, 'rgba(255, 82, 217, 0.16)');
  bgGlow.addColorStop(1, 'rgba(56, 248, 255, 0)');
  ctx.fillStyle = bgGlow;
  ctx.beginPath();
  ctx.arc(0, 0, rimR * 1.24, 0, Math.PI * 2);
  ctx.fill();

  // Subtle spinning starburst rays behind rim during celebration or spin!
  const rayAlpha = wheel.celebrating ? 0.28 : 0.14;
  ctx.save();
  ctx.rotate(t * 0.18);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.fillStyle = i % 2 === 0
      ? `rgba(253, 224, 71, ${rayAlpha})`
      : `rgba(56, 248, 255, ${rayAlpha * 0.85})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a - 0.08) * rimR * 1.2, Math.sin(a - 0.08) * rimR * 1.2);
    ctx.lineTo(Math.cos(a + 0.08) * rimR * 1.2, Math.sin(a + 0.08) * rimR * 1.2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 2. Outer golden carnival bezel + drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  const bezelGrad = ctx.createLinearGradient(-rimR, -rimR, rimR, rimR);
  bezelGrad.addColorStop(0, '#fef08a');
  bezelGrad.addColorStop(0.35, '#f59e0b');
  bezelGrad.addColorStop(0.7, '#d97706');
  bezelGrad.addColorStop(1, '#fde047');
  ctx.fillStyle = bezelGrad;
  ctx.beginPath();
  ctx.arc(0, 0, rimR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#fffbeb';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, rimR - 1.5, 0, Math.PI * 2);
  ctx.stroke();

  // 3. Chasing carnival rim bulbs (16 sparkling bulbs!)
  const bulbCount = 16;
  const activeStep = Math.floor(t * 2) % 2;
  for (let b = 0; b < bulbCount; b++) {
    const ba = (b / bulbCount) * Math.PI * 2;
    const bx = Math.cos(ba) * (wheelR + 8.5);
    const by = Math.sin(ba) * (wheelR + 8.5);
    const lit = (b % 2) === activeStep || wheel.celebrating;
    ctx.fillStyle = lit ? '#ffffff' : '#fef08a';
    ctx.beginPath();
    ctx.arc(bx, by, lit ? 5.2 : 3.8, 0, Math.PI * 2);
    ctx.fill();
    if (lit) {
      ctx.fillStyle = b % 3 === 0 ? 'rgba(56, 248, 255, 0.55)' : b % 3 === 1 ? 'rgba(255, 82, 217, 0.5)' : 'rgba(253, 224, 71, 0.65)';
      ctx.beginPath();
      ctx.arc(bx, by, 8.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4. Rotating 8-slice wheel disk
  ctx.save();
  ctx.rotate(wheel.angle);

  for (let i = 0; i < WHEEL_SLICES.length; i++) {
    const slice = WHEEL_SLICES[i];
    const a0 = i * SLICE_ARC;
    const a1 = a0 + SLICE_ARC;
    const midA = a0 + SLICE_ARC * 0.5;

    // Glossy radial slice fill
    const sg = ctx.createRadialGradient(0, 0, wheelR * 0.16, 0, 0, wheelR);
    sg.addColorStop(0, slice.rimColor);
    sg.addColorStop(0.28, slice.colorA);
    sg.addColorStop(1, slice.colorB);
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, wheelR, a0, a1);
    ctx.closePath();
    ctx.fill();

    // Highlight winning slice during celebration!
    if (wheel.celebrating && wheel.lastPrize && wheel.lastPrize.id === slice.id) {
      const pulse = 0.25 + 0.18 * Math.sin(t * 5);
      ctx.fillStyle = `rgba(255, 255, 255, ${pulse})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, wheelR, a0, a1);
      ctx.closePath();
      ctx.fill();
    }

    // Crisp white slice divider
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a0) * wheelR, Math.sin(a0) * wheelR);
    ctx.stroke();

    // Slice icon emblem (large, bright, zero reading required!)
    ctx.save();
    const iconDist = wheelR * 0.64;
    const ix = Math.cos(midA) * iconDist;
    const iy = Math.sin(midA) * iconDist;
    ctx.translate(ix, iy);
    ctx.rotate(midA + Math.PI / 2);

    // Glossy soft medallion backing behind icon for maximum contrast
    ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
    ctx.beginPath();
    ctx.arc(0, 0, wheelR * 0.175, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const img = sliceIconImages.get(slice.id);
    const iconSize = wheelR * 0.28;
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -iconSize * 0.5, -iconSize * 0.5, iconSize, iconSize);
    } else {
      drawMiniStar(ctx, 0, 0, iconSize * 0.42, '#fffbeb');
    }
    ctx.restore();
  }

  // Glossy inner rim highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
  ctx.stroke();

  // 5. 8 Shiny Wooden/Golden Rim Pegs right on slice borders!
  for (let i = 0; i < WHEEL_SLICES.length; i++) {
    const a = i * SLICE_ARC;
    const px = Math.cos(a) * (wheelR - 5);
    const py = Math.sin(a) * (wheelR - 5);
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.arc(px, py + 1.5, 6.2, 0, Math.PI * 2);
    ctx.fill();
    const pg = ctx.createRadialGradient(px - 2, py - 2, 1, px, py, 6);
    pg.addColorStop(0, '#fffbeb');
    pg.addColorStop(0.55, '#fde047');
    pg.addColorStop(1, '#b45309');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(px, py, 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  ctx.restore(); // end wheel rotation

  // 6. Center golden ring frame (HTML #btn-wheel-spin sits cleanly centered inside!)
  const hubR = wheelR * 0.24;
  ctx.fillStyle = '#1e1b4b';
  ctx.beginPath();
  ctx.arc(0, 0, hubR + 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  ctx.stroke();

  // 7. Spring-animated Top Pointer Flapper at 12 o'clock!
  ctx.save();
  ctx.translate(0, -rimR - 4);
  ctx.rotate(wheel.flapperAngle || 0);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  const flapGrad = ctx.createLinearGradient(0, -10, 0, 38);
  flapGrad.addColorStop(0, '#ff4d6d');
  flapGrad.addColorStop(0.6, '#e11d48');
  flapGrad.addColorStop(1, '#fbbf24');
  ctx.fillStyle = flapGrad;
  ctx.beginPath();
  ctx.moveTo(-19, -4);
  ctx.quadraticCurveTo(0, -14, 19, -4);
  ctx.lineTo(0, 42);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // Pivot golden stud
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(0, 2, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();

  // 8. Joyful Confetti Fireworks bursting across the wheel!
  if (Array.isArray(wheel.confetti) && wheel.confetti.length > 0) {
    for (const c of wheel.confetti) {
      const alpha = Math.max(0, Math.min(1, c.life / 0.55));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      if (c.shape === 'star') {
        drawMiniStar(ctx, 0, 0, c.r * 1.15, c.color);
      } else if (c.shape === 'heart') {
        drawMiniHeart(ctx, 0, 0, c.r * 1.1, c.color);
      } else if (c.shape === 'circle') {
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.arc(0, 0, c.r * 0.72, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.r, -c.r * 0.55, c.r * 2, c.r * 1.1);
      }
      ctx.restore();
    }
  }

  ctx.restore(); // end translate(cx, cy)
}
