/**
 * Chomp Cosmos v12 — Glossy Canvas Renderer for the Icon-Only Surprise Prize Wheel
 *
 * Draws the 8-slice candy-rainbow wheel, chasing carnival bulbs, wooden pegs,
 * spring-animated top pointer flapper, cached offscreen wheel disk for locked 60fps,
 * and celebratory confetti fireworks — 100% icon-only, zero text walls!
 */

import { WHEEL_SLICES, SLICE_ARC } from './prize-wheel.js';
import { getUiIconSvg, getEventSvg, getHatSvg, getPetSvg, getStickerSvg } from './icons.js';

const sliceIconImages = new Map();
let iconCacheInit = false;
let diskCache = null;
let diskCacheR = 0;
let diskCacheIconsReady = 0;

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

function countReadyIcons() {
  let ready = 0;
  for (const img of sliceIconImages.values()) {
    if (img && img.complete && img.naturalWidth > 0) ready++;
  }
  return ready;
}

/**
 * Pre-render the static 8-slice candy wheel disk (slices, gradients, dividers,
 * medallions, crisp SVG icons, rim highlight & 8 wooden pegs) onto an offscreen canvas
 * so every spin frame rotates a single cached image at locked 60fps!
 */
function getWheelDiskCache(wheelR) {
  const ready = countReadyIcons();
  const rInt = Math.round(wheelR);
  if (diskCache && diskCacheR === rInt && diskCacheIconsReady === ready) {
    return diskCache;
  }
  if (typeof document === 'undefined') return null;
  const pad = 12;
  const dim = (rInt + pad) * 2;
  const off = document.createElement('canvas');
  off.width = dim;
  off.height = dim;
  const octx = off.getContext('2d');
  if (!octx) return null;

  octx.save();
  octx.translate(dim * 0.5, dim * 0.5);

  for (let i = 0; i < WHEEL_SLICES.length; i++) {
    const slice = WHEEL_SLICES[i];
    const a0 = i * SLICE_ARC;
    const a1 = a0 + SLICE_ARC;
    const midA = a0 + SLICE_ARC * 0.5;

    const sg = octx.createRadialGradient(0, 0, wheelR * 0.16, 0, 0, wheelR);
    sg.addColorStop(0, slice.rimColor);
    sg.addColorStop(0.28, slice.colorA);
    sg.addColorStop(1, slice.colorB);
    octx.fillStyle = sg;
    octx.beginPath();
    octx.moveTo(0, 0);
    octx.arc(0, 0, wheelR, a0, a1);
    octx.closePath();
    octx.fill();

    octx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    octx.lineWidth = 3.2;
    octx.beginPath();
    octx.moveTo(0, 0);
    octx.lineTo(Math.cos(a0) * wheelR, Math.sin(a0) * wheelR);
    octx.stroke();

    octx.save();
    const iconDist = wheelR * 0.64;
    octx.translate(Math.cos(midA) * iconDist, Math.sin(midA) * iconDist);
    octx.rotate(midA + Math.PI / 2);

    octx.fillStyle = 'rgba(15, 23, 42, 0.26)';
    octx.beginPath();
    octx.arc(0, 0, wheelR * 0.175, 0, Math.PI * 2);
    octx.fill();
    octx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    octx.lineWidth = 2;
    octx.stroke();

    const img = sliceIconImages.get(slice.id);
    const iconSize = wheelR * 0.28;
    if (img && img.complete && img.naturalWidth > 0) {
      octx.drawImage(img, -iconSize * 0.5, -iconSize * 0.5, iconSize, iconSize);
    } else {
      drawMiniStar(octx, 0, 0, iconSize * 0.42, '#fffbeb');
    }
    octx.restore();
  }

  octx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  octx.lineWidth = 3.5;
  octx.beginPath();
  octx.arc(0, 0, wheelR, 0, Math.PI * 2);
  octx.stroke();

  // 8 Shiny Wooden/Golden Rim Pegs
  for (let i = 0; i < WHEEL_SLICES.length; i++) {
    const a = i * SLICE_ARC;
    const px = Math.cos(a) * (wheelR - 5);
    const py = Math.sin(a) * (wheelR - 5);
    octx.fillStyle = '#92400e';
    octx.beginPath();
    octx.arc(px, py + 1.5, 6.2, 0, Math.PI * 2);
    octx.fill();
    const pg = octx.createRadialGradient(px - 2, py - 2, 1, px, py, 6);
    pg.addColorStop(0, '#fffbeb');
    pg.addColorStop(0.55, '#fde047');
    pg.addColorStop(1, '#b45309');
    octx.fillStyle = pg;
    octx.beginPath();
    octx.arc(px, py, 5.8, 0, Math.PI * 2);
    octx.fill();
    octx.strokeStyle = '#ffffff';
    octx.lineWidth = 1.6;
    octx.stroke();
  }

  octx.restore();

  diskCache = off;
  diskCacheR = rInt;
  diskCacheIconsReady = ready;
  return diskCache;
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

  ctx.save();
  ctx.translate(cx, cy);

  // 1. Soft festive backdrop glow (fast concentric translucent circles — zero expensive shadowBlur!)
  ctx.fillStyle = 'rgba(255, 82, 217, 0.14)';
  ctx.beginPath();
  ctx.arc(0, 0, rimR * 1.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(253, 224, 71, 0.2)';
  ctx.beginPath();
  ctx.arc(0, 0, rimR * 1.07, 0, Math.PI * 2);
  ctx.fill();

  // Subtle spinning starburst rays behind rim
  const rayAlpha = wheel.celebrating ? 0.28 : 0.14;
  ctx.save();
  ctx.rotate(t * 0.18);
  for (let parity = 0; parity < 2; parity++) {
    ctx.fillStyle = parity === 0
      ? `rgba(253, 224, 71, ${rayAlpha})`
      : `rgba(56, 248, 255, ${rayAlpha * 0.85})`;
    ctx.beginPath();
    for (let i = parity; i < 16; i += 2) {
      const a = (i / 16) * Math.PI * 2;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - 0.08) * rimR * 1.2, Math.sin(a - 0.08) * rimR * 1.2);
      ctx.lineTo(Math.cos(a + 0.08) * rimR * 1.2, Math.sin(a + 0.08) * rimR * 1.2);
      ctx.closePath();
    }
    ctx.fill();
  }
  ctx.restore();

  // 2. Outer golden carnival bezel + fast soft drop-shadow ring (zero ctx.shadowBlur stall!)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.arc(0, 9, rimR + 4, 0, Math.PI * 2);
  ctx.fill();

  const bezelGrad = ctx.createLinearGradient(-rimR, -rimR, rimR, rimR);
  bezelGrad.addColorStop(0, '#fef08a');
  bezelGrad.addColorStop(0.35, '#f59e0b');
  bezelGrad.addColorStop(0.7, '#d97706');
  bezelGrad.addColorStop(1, '#fde047');
  ctx.fillStyle = bezelGrad;
  ctx.beginPath();
  ctx.arc(0, 0, rimR, 0, Math.PI * 2);
  ctx.fill();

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
    if (lit) {
      ctx.fillStyle = b % 3 === 0 ? 'rgba(56, 248, 255, 0.55)' : b % 3 === 1 ? 'rgba(255, 82, 217, 0.5)' : 'rgba(253, 224, 71, 0.65)';
      ctx.beginPath();
      ctx.arc(bx, by, 8.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = lit ? '#ffffff' : '#fef08a';
    ctx.beginPath();
    ctx.arc(bx, by, lit ? 5.2 : 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Rotating cached 8-slice wheel disk (single rotated drawImage = locked 60fps!)
  const cachedDisk = getWheelDiskCache(wheelR);
  ctx.save();
  ctx.rotate(wheel.angle);
  if (cachedDisk) {
    ctx.drawImage(cachedDisk, -cachedDisk.width * 0.5, -cachedDisk.height * 0.5);
  }
  // Highlight winning slice during celebration!
  if (wheel.celebrating && wheel.lastPrize) {
    const winIdx = WHEEL_SLICES.findIndex((s) => s.id === wheel.lastPrize.id);
    if (winIdx >= 0) {
      const a0 = winIdx * SLICE_ARC;
      const pulse = 0.25 + 0.18 * Math.sin(t * 5);
      ctx.fillStyle = `rgba(255, 255, 255, ${pulse})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, wheelR, a0, a0 + SLICE_ARC);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();

  // 5. Center golden ring frame
  const hubR = wheelR * 0.24;
  ctx.fillStyle = '#1e1b4b';
  ctx.beginPath();
  ctx.arc(0, 0, hubR + 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  ctx.stroke();

  // 6. Spring-animated Top Pointer Flapper at 12 o'clock (fast offset drop shadow!)
  ctx.save();
  ctx.translate(0, -rimR - 4);
  ctx.rotate(wheel.flapperAngle || 0);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.moveTo(-19, 1);
  ctx.quadraticCurveTo(0, -9, 19, 1);
  ctx.lineTo(0, 47);
  ctx.closePath();
  ctx.fill();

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

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(0, 2, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();

  // 7. Joyful Confetti Fireworks bursting across the wheel!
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

  ctx.restore();
}
