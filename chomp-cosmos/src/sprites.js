/**
 * Chomp Cosmos — High-Craft Procedural Creature & Player Renderer
 *
 * Draws expressive, shaded, multi-part characters & species with animated fins,
 * expressive tracking eyes, chomping mouths, bioluminescent accents, and a
 * jaw-dropping relativistic Black Hole with swirling accretion disk & lensing ring.
 */

export function drawPlayerCreature(ctx, state, screenX, screenY, visR) {
  const player = state.player;
  const stageIdx = state.stageIndex;
  const t = state.time;
  const isRainbow = state.activeEvent?.type === 'rainbow_rush';

  ctx.save();
  ctx.translate(screenX, screenY);

  // Subtle squash-and-stretch on chomp!
  const chompPulse = player.chompTimer > 0 ? Math.sin((player.chompTimer / 0.24) * Math.PI) : 0;
  const sx = 1 + chompPulse * 0.16;
  const sy = 1 - chompPulse * 0.1;

  // Invulnerability shimmering protective bubble halo (keeps hero fish 100% vivid & saturated!)
  if (player.invulnTimer > 0) {
    const shAlpha = 0.36 + Math.sin(t * 14) * 0.16;
    ctx.strokeStyle = `rgba(145, 250, 255, ${shAlpha + 0.25})`;
    ctx.fillStyle = `rgba(145, 250, 255, ${shAlpha * 0.28})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, visR * 1.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Rainbow Rush glowing aura!
  if (isRainbow) {
    const hue = (t * 260) % 360;
    const aura = ctx.createRadialGradient(0, 0, visR * 0.5, 0, 0, visR * 1.9);
    aura.addColorStop(0, `hsla(${hue}, 100%, 70%, 0.55)`);
    aura.addColorStop(0.55, `hsla(${(hue + 90) % 360}, 100%, 60%, 0.24)`);
    aura.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, visR * 1.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stage 6: SUPERMASSIVE BLACK HOLE (no flip — radial cosmic majesty!)
  if (stageIdx === 6) {
    ctx.scale(sx, sy);
    drawBlackHolePlayer(ctx, visR, t, player, chompPulse);
    ctx.restore();
    return;
  }

  // Orient creature smoothly in swim direction without upside-down eyes!
  const flipY = player.facing < 0 ? -1 : 1;
  const tilt = player.facing < 0
    ? Math.atan2(player.vy, -player.vx) * 0.45
    : Math.atan2(player.vy, player.vx) * 0.45;
  ctx.rotate(clampAngle(tilt));
  ctx.scale(player.facing * sx, sy);

  const wag = Math.sin(player.swimPhase) * 0.26;
  const mouth = Math.max(player.mouthOpen * 0.7, chompPulse);

  switch (stageIdx) {
    case 0:
      drawHeroMicrobe(ctx, visR, t, wag, mouth, isRainbow);
      break;
    case 1:
      drawHeroReefFish(ctx, visR, t, wag, mouth, isRainbow);
      break;
    case 2:
      drawHeroOceanShark(ctx, visR, t, wag, mouth, isRainbow);
      break;
    case 3:
      drawHeroAbyssDragon(ctx, visR, t, wag, mouth, isRainbow);
      break;
    case 4:
      drawHeroMegaWhale(ctx, visR, t, wag, mouth, isRainbow);
      break;
    case 5:
      drawHeroSpaceWhale(ctx, visR, t, wag, mouth, isRainbow);
      break;
    default:
      drawHeroReefFish(ctx, visR, t, wag, mouth, isRainbow);
      break;
  }

  // Cute dizzy stars if just bumped
  if (player.dizzyTimer > 0) {
    ctx.scale(player.facing, 1);
    for (let k = 0; k < 3; k++) {
      const a = t * 7 + (k * Math.PI * 2) / 3;
      drawStarShape(ctx, Math.cos(a) * visR * 0.8, -visR * 0.85 + Math.sin(a) * 8, 6, '#ffe66d');
    }
  }

  // Suppress unused variable warning for flipY
  void flipY;
  ctx.restore();
}

function drawHeroMicrobe(ctx, r, t, wag, mouth, isRainbow) {
  // Wiggling flagellum tail
  ctx.strokeStyle = isRainbow ? `hsl(${(t * 240) % 360}, 95%, 72%)` : '#7ef9e8';
  ctx.lineWidth = Math.max(3, r * 0.14);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.85, 0);
  ctx.quadraticCurveTo(-r * 1.4, Math.sin(t * 14) * r * 0.45, -r * 1.9, Math.cos(t * 14) * r * 0.35);
  ctx.stroke();

  // Tiny cilia hairs around membrane
  ctx.strokeStyle = 'rgba(185, 255, 240, 0.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const wobble = Math.sin(t * 10 + i) * 0.14;
    const x1 = Math.cos(a) * r * 0.98;
    const y1 = Math.sin(a) * r * 0.82;
    const x2 = Math.cos(a + wobble) * r * 1.18;
    const y2 = Math.sin(a + wobble) * r * 0.98;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Translucent squishy membrane
  const grad = ctx.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.1, 0, 0, r * 1.15);
  if (isRainbow) {
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.5, `hsl(${(t * 220) % 360}, 95%, 65%)`);
    grad.addColorStop(1, `hsl(${(t * 220 + 80) % 360}, 90%, 45%)`);
  } else {
    grad.addColorStop(0, '#d8fffb');
    grad.addColorStop(0.45, '#4ef2dc');
    grad.addColorStop(1, '#0996a8');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const blob = 1 + Math.sin(a * 4 + t * 5 + wag) * 0.055;
    const px = Math.cos(a) * r * 1.06 * blob;
    const py = Math.sin(a) * r * 0.86 * blob;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(220, 255, 250, 0.85)';
  ctx.stroke();

  // Glowing inner nucleus + organelles
  ctx.fillStyle = 'rgba(186, 255, 112, 0.55)';
  ctx.beginPath();
  ctx.arc(-r * 0.24, r * 0.05, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.2, -r * 0.42, r * 0.42, r * 0.16, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Happy mouth & expressive eyes
  drawCuteMouth(ctx, r * 0.65, r * 0.18, r * 0.24, mouth, '#064e5e');
  drawCuteEye(ctx, r * 0.26, -r * 0.18, r * 0.24);
  drawCuteEye(ctx, r * 0.58, -r * 0.14, r * 0.19);
}

function drawHeroReefFish(ctx, r, t, wag, mouth, isRainbow) {
  // Flowing translucent fan tail
  ctx.save();
  ctx.translate(-r * 0.95, 0);
  ctx.rotate(wag * 1.15);
  const tailGrad = ctx.createLinearGradient(0, 0, -r * 0.95, 0);
  tailGrad.addColorStop(0, isRainbow ? `hsl(${(t * 240) % 360}, 95%, 60%)` : '#ff7b29');
  tailGrad.addColorStop(1, '#ffe66d');
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-r * 0.65, -r * 0.85, -r * 0.92, -r * 0.58);
  ctx.quadraticCurveTo(-r * 0.55, 0, -r * 0.92, r * 0.58);
  ctx.quadraticCurveTo(-r * 0.65, r * 0.85, 0, 0);
  ctx.fill();
  ctx.restore();

  // Dorsal & ventral fins
  ctx.fillStyle = '#38f2d8';
  ctx.beginPath();
  ctx.moveTo(-r * 0.45, -r * 0.62);
  ctx.quadraticCurveTo(0, -r * 1.25, r * 0.42, -r * 0.65);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-r * 0.35, r * 0.55);
  ctx.quadraticCurveTo(-r * 0.05, r * 1.05, r * 0.25, r * 0.58);
  ctx.closePath();
  ctx.fill();

  // Sculpted plump body
  const bodyGrad = ctx.createLinearGradient(0, -r * 0.8, 0, r * 0.85);
  if (isRainbow) {
    bodyGrad.addColorStop(0, `hsl(${(t * 240) % 360}, 95%, 64%)`);
    bodyGrad.addColorStop(0.5, `hsl(${(t * 240 + 60) % 360}, 95%, 62%)`);
    bodyGrad.addColorStop(1, `hsl(${(t * 240 + 120) % 360}, 95%, 56%)`);
  } else {
    bodyGrad.addColorStop(0, '#ffae38');
    bodyGrad.addColorStop(0.55, '#ff6b2b');
    bodyGrad.addColorStop(1, '#ffd166');
  }
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.12, r * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tropical shimmering stripes
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.12, r * 0.78, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.22, 0, r * 0.16, r * 0.9, 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(56, 242, 216, 0.75)';
  ctx.beginPath();
  ctx.ellipse(r * 0.18, 0, r * 0.12, r * 0.9, 0.12, 0, Math.PI * 2);
  ctx.fill();
  // Specular top sheen
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.beginPath();
  ctx.ellipse(r * 0.05, -r * 0.45, r * 0.65, r * 0.2, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Flapping pectoral fin
  ctx.save();
  ctx.translate(r * 0.05, r * 0.24);
  ctx.rotate(Math.sin(t * 11) * 0.35);
  ctx.fillStyle = 'rgba(255, 230, 109, 0.92)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.18, r * 0.12, r * 0.34, r * 0.18, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Rosy cheek, smile/chomp mouth, big sparkly eye
  ctx.fillStyle = 'rgba(255, 110, 150, 0.45)';
  ctx.beginPath();
  ctx.arc(r * 0.54, r * 0.16, r * 0.14, 0, Math.PI * 2);
  ctx.fill();

  drawCuteMouth(ctx, r * 0.92, r * 0.16, r * 0.28, mouth, '#7a1c1c');
  drawCuteEye(ctx, r * 0.52, -r * 0.16, r * 0.25);
}

function drawHeroOceanShark(ctx, r, t, wag, mouth, isRainbow) {
  // Crescent tail fin
  ctx.save();
  ctx.translate(-r * 1.15, 0);
  ctx.rotate(wag);
  ctx.fillStyle = isRainbow ? `hsl(${(t * 220) % 360}, 90%, 55%)` : '#1d78d8';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-r * 0.5, -r * 0.95, -r * 0.98, -r * 0.82);
  ctx.quadraticCurveTo(-r * 0.52, -r * 0.08, -r * 0.78, r * 0.68);
  ctx.quadraticCurveTo(-r * 0.35, r * 0.4, 0, 0);
  ctx.fill();
  ctx.restore();

  // Iconic Hero Dorsal Fin
  ctx.fillStyle = isRainbow ? `hsl(${(t * 220 + 40) % 360}, 95%, 55%)` : '#1a68c4';
  ctx.beginPath();
  ctx.moveTo(-r * 0.32, -r * 0.56);
  ctx.quadraticCurveTo(r * 0.05, -r * 1.42, r * 0.32, -r * 0.56);
  ctx.closePath();
  ctx.fill();

  // Sleek hydrodynamic body
  const grad = ctx.createLinearGradient(0, -r * 0.75, 0, r * 0.75);
  if (isRainbow) {
    grad.addColorStop(0, `hsl(${(t * 220) % 360}, 95%, 60%)`);
    grad.addColorStop(0.65, `hsl(${(t * 220 + 90) % 360}, 95%, 58%)`);
    grad.addColorStop(1, '#ffffff');
  } else {
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.55, '#1d6fd8');
    grad.addColorStop(0.7, '#e0f7ff');
    grad.addColorStop(1, '#ffffff');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(r * 1.32, r * 0.02);
  ctx.quadraticCurveTo(r * 0.72, -r * 0.78, -r * 0.25, -r * 0.64);
  ctx.quadraticCurveTo(-r * 1.0, -r * 0.42, -r * 1.25, 0);
  ctx.quadraticCurveTo(-r * 0.95, r * 0.45, -r * 0.2, r * 0.64);
  ctx.quadraticCurveTo(r * 0.65, r * 0.74, r * 1.32, r * 0.02);
  ctx.fill();

  // Gold racing stripes & cute gills
  ctx.strokeStyle = 'rgba(255, 215, 80, 0.85)';
  ctx.lineWidth = Math.max(2.5, r * 0.08);
  ctx.lineCap = 'round';
  for (let g = 0; g < 3; g++) {
    ctx.beginPath();
    ctx.moveTo(r * (0.08 - g * 0.16), -r * 0.12);
    ctx.lineTo(r * (0.02 - g * 0.16), r * 0.18);
    ctx.stroke();
  }

  // Sweeping side fin
  ctx.save();
  ctx.translate(r * 0.1, r * 0.35);
  ctx.rotate(Math.sin(t * 9) * 0.25);
  ctx.fillStyle = '#2589e8';
  ctx.beginPath();
  ctx.moveTo(r * 0.2, 0);
  ctx.quadraticCurveTo(-r * 0.25, r * 0.62, -r * 0.48, r * 0.35);
  ctx.quadraticCurveTo(-r * 0.2, r * 0.08, r * 0.2, 0);
  ctx.fill();
  ctx.restore();

  // Cheeky happy shark grin with tiny white triangles when chomping!
  drawCuteMouth(ctx, r * 0.94, r * 0.22, r * 0.32, mouth, '#7c1a2e', true);
  drawCuteEye(ctx, r * 0.64, -r * 0.16, r * 0.23);
}

function drawHeroAbyssDragon(ctx, r, t, wag, mouth, isRainbow) {
  // Glowing undulating sea-dragon body segments
  for (let s = 4; s >= 1; s--) {
    const segX = -r * (0.55 + s * 0.38);
    const segY = Math.sin(t * 8 - s * 0.9) * r * 0.22;
    const segR = r * (0.64 - s * 0.09);
    const col = isRainbow
      ? `hsl(${(t * 220 + s * 40) % 360}, 95%, 62%)`
      : s % 2 === 0 ? '#7b2cbf' : '#2563eb';
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(segX, segY, segR, 0, Math.PI * 2);
    ctx.fill();
    // Bioluminescent spine fin
    ctx.fillStyle = '#38f8ff';
    ctx.beginPath();
    ctx.moveTo(segX - segR * 0.4, segY - segR * 0.7);
    ctx.lineTo(segX, segY - segR * 1.45);
    ctx.lineTo(segX + segR * 0.4, segY - segR * 0.7);
    ctx.closePath();
    ctx.fill();
  }

  // Main luminous torso
  const grad = ctx.createRadialGradient(r * 0.2, -r * 0.2, r * 0.1, 0, 0, r * 1.25);
  grad.addColorStop(0, '#5ef2ff');
  grad.addColorStop(0.5, '#9d4edd');
  grad.addColorStop(1, '#3a0ca3');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(r * 0.05, 0, r * 1.15, r * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flowing neon magenta crown horns & whisker streamers
  ctx.strokeStyle = '#ff52d9';
  ctx.lineWidth = Math.max(3, r * 0.11);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(r * 0.3, -r * 0.65);
  ctx.quadraticCurveTo(r * 0.0, -r * 1.38, -r * 0.55, -r * 1.18 + wag * r);
  ctx.stroke();

  // Glowing cyan spots
  ctx.fillStyle = '#38f8ff';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(-r * 0.45 + i * r * 0.32, r * 0.12, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }

  drawCuteMouth(ctx, r * 0.95, r * 0.2, r * 0.32, mouth, '#4a044e', true);
  drawCuteEye(ctx, r * 0.58, -r * 0.18, r * 0.25, '#38f8ff');
}

function drawHeroMegaWhale(ctx, r, t, wag, mouth, isRainbow) {
  // Huge sweeping whale fluke tail
  ctx.save();
  ctx.translate(-r * 1.25, 0);
  ctx.rotate(wag * 0.85);
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-r * 0.55, -r * 0.88, -r * 0.98, -r * 0.7);
  ctx.quadraticCurveTo(-r * 0.45, 0, -r * 0.98, r * 0.7);
  ctx.quadraticCurveTo(-r * 0.55, r * 0.88, 0, 0);
  ctx.fill();
  ctx.restore();

  // Majestic Mega-Whale body
  const grad = ctx.createLinearGradient(0, -r * 0.95, 0, r * 0.95);
  if (isRainbow) {
    grad.addColorStop(0, `hsl(${(t * 220) % 360}, 95%, 60%)`);
    grad.addColorStop(1, `hsl(${(t * 220 + 110) % 360}, 95%, 65%)`);
  } else {
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.55, '#38bdf8');
    grad.addColorStop(0.7, '#fef3c7');
    grad.addColorStop(1, '#fde68a');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(r * 1.25, r * 0.12);
  ctx.quadraticCurveTo(r * 1.15, -r * 0.92, -r * 0.05, -r * 0.85);
  ctx.quadraticCurveTo(-r * 0.95, -r * 0.65, -r * 1.32, 0);
  ctx.quadraticCurveTo(-r * 0.88, r * 0.62, r * 0.1, r * 0.78);
  ctx.quadraticCurveTo(r * 1.12, r * 0.84, r * 1.25, r * 0.12);
  ctx.fill();

  // Cute golden King-of-the-Sea Crown!
  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(r * 0.15, -r * 0.82);
  ctx.lineTo(r * 0.05, -r * 1.25);
  ctx.lineTo(r * 0.32, -r * 1.02);
  ctx.lineTo(r * 0.48, -r * 1.32);
  ctx.lineTo(r * 0.64, -r * 1.02);
  ctx.lineTo(r * 0.85, -r * 1.2);
  ctx.lineTo(r * 0.74, -r * 0.76);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rainbow belly ridges
  ctx.strokeStyle = 'rgba(255, 160, 80, 0.55)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(r * 0.1, r * (0.42 + i * 0.13));
    ctx.quadraticCurveTo(r * 0.55, r * (0.46 + i * 0.12), r * 0.95, r * (0.34 + i * 0.1));
    ctx.stroke();
  }

  drawCuteMouth(ctx, r * 0.92, r * 0.25, r * 0.36, mouth, '#0f3c68');
  drawCuteEye(ctx, r * 0.68, -r * 0.12, r * 0.23);
}

function drawHeroSpaceWhale(ctx, r, t, wag, mouth, isRainbow) {
  // Cosmic glowing nebula aura behind fins
  const glow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.7);
  glow.addColorStop(0, 'rgba(192, 132, 252, 0.45)');
  glow.addColorStop(0.6, 'rgba(56, 248, 255, 0.18)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.7, 0, Math.PI * 2);
  ctx.fill();

  // Flowing cosmic ribbon tail
  ctx.save();
  ctx.translate(-r * 1.2, 0);
  ctx.rotate(wag);
  const tGrad = ctx.createLinearGradient(0, 0, -r * 1.2, 0);
  tGrad.addColorStop(0, '#c084fc');
  tGrad.addColorStop(1, '#38f8ff');
  ctx.fillStyle = tGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-r * 0.6, -r * 1.05, -r * 1.15, -r * 0.78);
  ctx.quadraticCurveTo(-r * 0.52, 0, -r * 1.15, r * 0.78);
  ctx.quadraticCurveTo(-r * 0.6, r * 1.05, 0, 0);
  ctx.fill();
  ctx.restore();

  // Star-filled Cosmic Whale body
  const bodyGrad = ctx.createLinearGradient(-r, -r, r, r);
  bodyGrad.addColorStop(0, isRainbow ? `hsl(${(t * 240) % 360}, 95%, 60%)` : '#4c1d95');
  bodyGrad.addColorStop(0.5, '#7c3aed');
  bodyGrad.addColorStop(1, '#06b6d4');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.24, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180, 250, 255, 0.7)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Constellation stars inside body!
  ctx.fillStyle = '#fff9c4';
  const stars = [[-0.55, -0.2], [-0.15, -0.35], [0.1, 0.12], [-0.3, 0.28], [0.35, -0.25]];
  ctx.strokeStyle = 'rgba(255, 249, 196, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  stars.forEach(([sx, sy], idx) => {
    if (idx === 0) ctx.moveTo(sx * r, sy * r);
    else ctx.lineTo(sx * r, sy * r);
  });
  ctx.stroke();
  stars.forEach(([sx, sy], idx) => {
    drawStarShape(ctx, sx * r, sy * r, 3.5 + (idx % 2) * 2, '#fff9c4');
  });

  // Orbiting mini planetary ring around torso!
  ctx.save();
  ctx.rotate(-0.28);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.45, r * 0.32, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();

  drawCuteMouth(ctx, r * 0.94, r * 0.18, r * 0.34, mouth, '#1e1b4b');
  drawCuteEye(ctx, r * 0.66, -r * 0.16, r * 0.25, '#fde047');
}

function drawBlackHolePlayer(ctx, r, t, player, chompPulse) {
  // 1. Gravitational lensing outer glow halo
  const halo = ctx.createRadialGradient(0, 0, r * 0.7, 0, 0, r * 2.55);
  halo.addColorStop(0, 'rgba(255, 180, 70, 0.9)');
  halo.addColorStop(0.32, 'rgba(249, 115, 22, 0.55)');
  halo.addColorStop(0.58, 'rgba(192, 38, 211, 0.32)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.55, 0, Math.PI * 2);
  ctx.fill();

  // 2. Swirling relativistic accretion disk (tilted ellipse)
  ctx.save();
  ctx.rotate(-0.24 + Math.sin(t * 1.2) * 0.05);
  for (let ring = 0; ring < 3; ring++) {
    ctx.save();
    ctx.rotate(t * (1.8 + ring * 0.5) * (ring % 2 === 0 ? 1 : -1));
    ctx.strokeStyle = ring === 0 ? 'rgba(255, 230, 110, 0.85)' : ring === 1 ? 'rgba(255, 120, 40, 0.72)' : 'rgba(217, 70, 239, 0.6)';
    ctx.lineWidth = Math.max(3, r * (0.15 - ring * 0.03));
    ctx.beginPath();
    ctx.ellipse(0, 0, r * (1.95 - ring * 0.28), r * (0.62 - ring * 0.08), 0, 0.2, Math.PI * 1.75);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // 3. Orbiting glowing stardust debris
  for (let i = 0; i < 8; i++) {
    const a = t * 2.6 + (i * Math.PI * 2) / 8;
    const ox = Math.cos(a) * r * (1.45 + (i % 3) * 0.22);
    const oy = Math.sin(a) * r * (0.78 + (i % 2) * 0.16);
    drawStarShape(ctx, ox, oy, 4 + (i % 3) * 1.8, i % 2 === 0 ? '#fde047' : '#38f8ff');
  }

  // 4. Blazing photon ring
  ctx.strokeStyle = '#fff3b0';
  ctx.lineWidth = Math.max(3.5, r * 0.12);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
  ctx.stroke();

  // 5. Event Horizon (pure deep cosmic void!)
  ctx.fillStyle = '#04010d';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
  ctx.fill();

  // 6. Cute glowing cosmic eyes + happy vortex smile so 3-year-old Gal immediately recognizes HIMSELF!
  const lookX = Math.cos(player.angle) * r * 0.12;
  const lookY = Math.sin(player.angle) * r * 0.12;
  const eyeScale = 1 + chompPulse * 0.18;
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.ellipse(-r * 0.27 + lookX, -r * 0.1 + lookY, r * 0.16 * eyeScale, r * 0.21 * eyeScale, 0, 0, Math.PI * 2);
  ctx.ellipse(r * 0.27 + lookX, -r * 0.1 + lookY, r * 0.16 * eyeScale, r * 0.21 * eyeScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-r * 0.22 + lookX, -r * 0.16 + lookY, r * 0.06, 0, Math.PI * 2);
  ctx.arc(r * 0.32 + lookX, -r * 0.16 + lookY, r * 0.06, 0, Math.PI * 2);
  ctx.fill();

  // Happy glowing grin
  ctx.strokeStyle = '#ff9e3d';
  ctx.lineWidth = Math.max(3, r * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(lookX, r * 0.18 + lookY, r * (0.24 + chompPulse * 0.12), 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

/**
 * Draw any NPC creature / cosmic object with crystal-clear size affordance!
 */
export function drawNpcCreature(ctx, e, edible, dangerous, t) {
  const r = e.radius * (1 + e.puff * 0.38);
  ctx.save();
  ctx.translate(e.x, e.y);

  // Crystal-clear visual affordance for 3-year-old Gal:
  // Dangerous predators get a soft pulsing crimson warning ring + tiny '!' bubble when alert!
  if (dangerous) {
    const pulse = 0.55 + Math.sin(t * 7 + e.id) * 0.25;
    ctx.strokeStyle = `rgba(255, 78, 98, ${0.38 + e.alert * 0.45 * pulse})`;
    ctx.lineWidth = Math.max(2.5, r * 0.07);
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (e.alert > 0.35) {
      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath();
      ctx.arc(0, -r * 1.35, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, -r * 1.34);
    }
  } else if (edible && e.vortexPull > 0.15) {
    // Glowing golden vortex spiral aura when being slurped!
    ctx.strokeStyle = `rgba(255, 224, 102, ${e.vortexPull * 0.7})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.22, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Space objects rotate gently; swimmers orient with facing
  const isRadial = ['diatom', 'planet', 'sun', 'moon', 'asteroid', 'galaxy', 'ufo', 'island', 'balloon', 'jelly', 'octopus'].includes(e.shape);
  if (!isRadial) {
    ctx.scale(e.facing, 1);
  }

  const wag = Math.sin(e.phase) * 0.28;
  const [c1, c2, c3] = e.palette;

  switch (e.shape) {
    case 'diatom': {
      ctx.rotate(e.phase * 0.25);
      ctx.fillStyle = c1;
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
      ctx.strokeStyle = c3;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'amoeba': {
      ctx.fillStyle = c1;
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const rad = r * (0.88 + Math.sin(a * 3 + e.phase) * 0.16);
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = c3;
      ctx.beginPath();
      ctx.arc(r * 0.15, -r * 0.1, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'paramecium':
    case 'shrimp': {
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.15, r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(-r * 1.55, -r * 0.42 + wag * r);
      ctx.lineTo(-r * 1.55, r * 0.42 + wag * r);
      ctx.closePath();
      ctx.fill();
      drawCuteEye(ctx, r * 0.55, -r * 0.1, r * 0.22);
      break;
    }
    case 'flea': {
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.05, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      // Spiky legs
      ctx.strokeStyle = c2;
      ctx.lineWidth = Math.max(2, r * 0.08);
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(k * r * 0.35, r * 0.55);
        ctx.lineTo(k * r * 0.5, r * 1.1 + Math.sin(e.phase + k) * 4);
        ctx.stroke();
      }
      drawCuteEye(ctx, r * 0.45, -r * 0.14, r * 0.24);
      if (dangerous) drawAngryBrow(ctx, r * 0.45, -r * 0.38, r * 0.25);
      break;
    }
    case 'fish_sleek':
    case 'fish_round': {
      const round = e.shape === 'fish_round';
      // Tail
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, 0);
      ctx.lineTo(-r * 1.48, -r * 0.55 + wag * r);
      ctx.lineTo(-r * 1.48, r * 0.55 + wag * r);
      ctx.closePath();
      ctx.fill();
      // Body
      const grad = ctx.createLinearGradient(0, -r * 0.8, 0, r * 0.8);
      grad.addColorStop(0, c1);
      grad.addColorStop(1, c2);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * (round ? 1.05 : 1.22), r * (round ? 0.82 : 0.58), 0, 0, Math.PI * 2);
      ctx.fill();
      // Accent stripe
      ctx.fillStyle = c3;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.16, r * (round ? 0.78 : 0.52), 0, 0, Math.PI * 2);
      ctx.fill();
      drawCuteEye(ctx, r * 0.52, -r * 0.12, r * 0.24);
      break;
    }
    case 'puffer': {
      // Spikes when puffed!
      ctx.fillStyle = c2;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const spike = r * (1.06 + e.puff * 0.25);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.15) * r * 0.85, Math.sin(a - 0.15) * r * 0.85);
        ctx.lineTo(Math.cos(a) * spike, Math.sin(a) * spike);
        ctx.lineTo(Math.cos(a + 0.15) * r * 0.85, Math.sin(a + 0.15) * r * 0.85);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c3;
      ctx.beginPath();
      ctx.arc(0, r * 0.26, r * 0.65, 0, Math.PI);
      ctx.fill();
      drawCuteEye(ctx, r * 0.36, -r * 0.16, r * 0.24);
      if (dangerous) drawAngryBrow(ctx, r * 0.36, -r * 0.42, r * 0.26);
      break;
    }
    case 'seahorse': {
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.arc(r * 0.15, -r * 0.42, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-r * 0.05, r * 0.12, r * 0.36, r * 0.58, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = c2;
      ctx.lineWidth = r * 0.22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-r * 0.05, r * 0.72, r * 0.24, -0.5, Math.PI * 1.2);
      ctx.stroke();
      drawCuteEye(ctx, r * 0.28, -r * 0.45, r * 0.18);
      break;
    }
    case 'crab': {
      // Cute pincers
      ctx.strokeStyle = c1;
      ctx.lineWidth = Math.max(3, r * 0.16);
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.2);
      ctx.lineTo(-r * 1.05, -r * 0.65);
      ctx.moveTo(r * 0.6, -r * 0.2);
      ctx.lineTo(r * 1.05, -r * 0.65);
      ctx.stroke();
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.05, r * 0.95, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      drawCuteEye(ctx, -r * 0.32, -r * 0.45, r * 0.2);
      drawCuteEye(ctx, r * 0.32, -r * 0.45, r * 0.2);
      break;
    }
    case 'jelly': {
      // Flowing neon tentacles
      ctx.strokeStyle = c2;
      ctx.lineWidth = Math.max(2, r * 0.1);
      ctx.lineCap = 'round';
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(k * r * 0.25, r * 0.15);
        ctx.quadraticCurveTo(
          k * r * 0.28 + Math.sin(e.phase + k) * r * 0.25,
          r * 0.75,
          k * r * 0.22 - Math.sin(e.phase + k) * r * 0.2,
          r * 1.28
        );
        ctx.stroke();
      }
      // Translucent pulsing bell
      const pulse = 1 + Math.sin(e.phase) * 0.08;
      const g = ctx.createRadialGradient(0, -r * 0.2, r * 0.1, 0, 0, r);
      g.addColorStop(0, c3);
      g.addColorStop(0.55, c1);
      g.addColorStop(1, c2);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, r * 0.15, r * 0.88 * pulse, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      drawCuteEye(ctx, -r * 0.22, -r * 0.12, r * 0.16);
      drawCuteEye(ctx, r * 0.22, -r * 0.12, r * 0.16);
      break;
    }
    case 'turtle': {
      // Flippers
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.ellipse(r * 0.3, r * 0.55, r * 0.42, r * 0.18, 0.5 + wag, 0, Math.PI * 2);
      ctx.ellipse(-r * 0.45, r * 0.48, r * 0.32, r * 0.15, -0.4 - wag, 0, Math.PI * 2);
      ctx.fill();
      // Head
      ctx.beginPath();
      ctx.arc(r * 0.95, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      // Patterned shell
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.05, r * 0.85, r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = c3;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.05, r * 0.5, r * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
      drawCuteEye(ctx, r * 1.05, -r * 0.08, r * 0.14);
      break;
    }
    case 'octopus':
    case 'squid': {
      // Wiggling tentacles
      ctx.strokeStyle = c1;
      ctx.lineWidth = Math.max(3, r * 0.18);
      ctx.lineCap = 'round';
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(k * r * 0.22, r * 0.3);
        ctx.quadraticCurveTo(k * r * 0.42 + Math.sin(e.phase + k) * r * 0.25, r * 0.9, k * r * 0.35, r * 1.22);
        ctx.stroke();
      }
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.arc(0, -r * 0.05, r * 0.78, 0, Math.PI * 2);
      ctx.fill();
      drawCuteEye(ctx, -r * 0.26, 0, r * 0.2);
      drawCuteEye(ctx, r * 0.26, 0, r * 0.2);
      if (dangerous) {
        drawAngryBrow(ctx, -r * 0.26, -r * 0.24, r * 0.22);
        drawAngryBrow(ctx, r * 0.26, -r * 0.24, r * 0.22);
      }
      break;
    }
    case 'shark':
    case 'whale':
    case 'dragon': {
      // Big sleek swimmer predator/prey
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, 0);
      ctx.lineTo(-r * 1.62, -r * 0.65 + wag * r);
      ctx.lineTo(-r * 1.45, r * 0.58 + wag * r);
      ctx.closePath();
      ctx.fill();

      // Dorsal fin
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.25, -r * 0.55);
      ctx.lineTo(r * 0.12, -r * 1.25);
      ctx.lineTo(r * 0.32, -r * 0.55);
      ctx.closePath();
      ctx.fill();

      const grad = ctx.createLinearGradient(0, -r * 0.75, 0, r * 0.75);
      grad.addColorStop(0, c1);
      grad.addColorStop(0.65, c2);
      grad.addColorStop(1, c3);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.22, r * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();

      drawCuteEye(ctx, r * 0.6, -r * 0.16, r * 0.22);
      if (dangerous) {
        drawAngryBrow(ctx, r * 0.6, -r * 0.42, r * 0.26);
        drawCuteMouth(ctx, r * 0.88, r * 0.2, r * 0.3, 0.7, '#7f1d1d', true);
      }
      break;
    }
    case 'angler': {
      // Glowing dangling lure!
      ctx.strokeStyle = c3;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(r * 0.3, -r * 0.65);
      ctx.quadraticCurveTo(r * 0.95, -r * 1.35, r * 1.25, -r * 0.45);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(r * 1.25, -r * 0.45, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.02, r * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();
      drawCuteEye(ctx, r * 0.45, -r * 0.2, r * 0.22, '#fef08a');
      if (dangerous) drawAngryBrow(ctx, r * 0.45, -r * 0.45, r * 0.25);
      break;
    }
    case 'manta': {
      const flap = Math.sin(e.phase) * r * 0.25;
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.moveTo(r * 1.0, 0);
      ctx.quadraticCurveTo(r * 0.1, -r * 1.35 + flap, -r * 0.8, 0);
      ctx.quadraticCurveTo(r * 0.1, r * 1.35 - flap, r * 1.0, 0);
      ctx.fill();
      ctx.strokeStyle = c2;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, 0);
      ctx.lineTo(-r * 1.65, wag * r);
      ctx.stroke();
      drawCuteEye(ctx, r * 0.48, -r * 0.24, r * 0.15);
      drawCuteEye(ctx, r * 0.48, r * 0.24, r * 0.15);
      break;
    }
    case 'submarine': {
      // Headlight beam!
      const beam = ctx.createLinearGradient(r, 0, r * 2.5, 0);
      beam.addColorStop(0, 'rgba(255, 245, 160, 0.45)');
      beam.addColorStop(1, 'rgba(255, 245, 160, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(r * 0.9, 0);
      ctx.lineTo(r * 2.5, -r * 0.7);
      ctx.lineTo(r * 2.5, r * 0.7);
      ctx.closePath();
      ctx.fill();
      // Periscope tower
      ctx.fillStyle = c2;
      ctx.fillRect(-r * 0.22, -r * 1.0, r * 0.44, r * 0.52);
      // Hull
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.15, r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      // Glass dome portholes
      ctx.fillStyle = c3;
      ctx.beginPath();
      ctx.arc(r * 0.45, -r * 0.05, r * 0.26, 0, Math.PI * 2);
      ctx.arc(-r * 0.15, -r * 0.05, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'boat':
    case 'ship': {
      // Hull
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(-r * 1.1, 0);
      ctx.lineTo(r * 1.15, 0);
      ctx.lineTo(r * 0.85, r * 0.52);
      ctx.lineTo(-r * 0.85, r * 0.52);
      ctx.closePath();
      ctx.fill();
      // Sail or Cruise decks
      ctx.fillStyle = c1;
      if (e.shape === 'boat') {
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.25);
        ctx.lineTo(r * 0.85, -r * 0.05);
        ctx.lineTo(0, -r * 0.05);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(-r * 0.72, -r * 0.5, r * 1.44, r * 0.5);
        ctx.fillStyle = c3;
        ctx.fillRect(-r * 0.2, -r * 0.9, r * 0.32, r * 0.42);
      }
      break;
    }
    case 'balloon': {
      // Basket
      ctx.fillStyle = '#92400e';
      ctx.fillRect(-r * 0.22, r * 0.78, r * 0.44, r * 0.34);
      // Colorful hot air balloon dome
      const g = ctx.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.1, 0, -r * 0.1, r * 0.9);
      g.addColorStop(0, c2);
      g.addColorStop(0.6, c1);
      g.addColorStop(1, c3);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -r * 0.1, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'island': {
      // Sandy islet + palm tree!
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.arc(0, r * 0.25, r * 0.95, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = Math.max(4, r * 0.16);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.1);
      ctx.quadraticCurveTo(r * 0.15, -r * 0.6, r * 0.25, -r * 0.92);
      ctx.stroke();
      ctx.fillStyle = c3;
      for (let f = 0; f < 4; f++) {
        const a = -0.6 + f * 0.95;
        ctx.beginPath();
        ctx.ellipse(r * 0.25 + Math.cos(a) * r * 0.38, -r * 0.92 + Math.sin(a) * r * 0.2, r * 0.42, r * 0.14, a, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'ufo': {
      // Glowing tractor beam ring
      ctx.fillStyle = 'rgba(56, 248, 255, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.42, r * 0.65, r * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      // Glass dome
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.arc(0, -r * 0.12, r * 0.56, Math.PI, 0);
      ctx.fill();
      // Metallic saucer
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.05, r * 1.15, r * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
      // Blinking lights
      for (let l = -2; l <= 2; l++) {
        ctx.fillStyle = (Math.floor(t * 6) + l) % 2 === 0 ? '#fde047' : c3;
        ctx.beginPath();
        ctx.arc(l * r * 0.38, r * 0.06, r * 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'satellite': {
      ctx.rotate(e.phase * 0.2);
      ctx.fillStyle = c2;
      ctx.fillRect(-r * 1.35, -r * 0.32, r * 0.85, r * 0.64);
      ctx.fillRect(r * 0.5, -r * 0.32, r * 0.85, r * 0.64);
      ctx.fillStyle = c1;
      ctx.fillRect(-r * 0.42, -r * 0.45, r * 0.84, r * 0.9);
      ctx.fillStyle = c3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'rocket': {
      // Flame
      ctx.fillStyle = '#ff9e00';
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, -r * 0.22);
      ctx.lineTo(-r * (1.6 + Math.sin(t * 30) * 0.25), 0);
      ctx.lineTo(-r * 0.95, r * 0.22);
      ctx.closePath();
      ctx.fill();
      // Rocket body
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.12, r * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      // Nose & fins
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(r * 0.72, -r * 0.36);
      ctx.lineTo(r * 1.32, 0);
      ctx.lineTo(r * 0.72, r * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = c3;
      ctx.beginPath();
      ctx.arc(r * 0.2, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'asteroid':
    case 'moon': {
      ctx.rotate(e.phase * 0.15);
      const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      grad.addColorStop(0, c3);
      grad.addColorStop(0.5, c1);
      grad.addColorStop(1, c2);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
      ctx.fill();
      // Cute craters
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.arc(-r * 0.25, -r * 0.18, r * 0.22, 0, Math.PI * 2);
      ctx.arc(r * 0.3, r * 0.22, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'comet': {
      // Glowing comet tail
      const tail = ctx.createLinearGradient(0, 0, -r * 2.4, 0);
      tail.addColorStop(0, c1);
      tail.addColorStop(0.5, c2);
      tail.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.65);
      ctx.lineTo(-r * 2.4, 0);
      ctx.lineTo(0, r * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = c3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'planet': {
      // Back ring
      ctx.save();
      ctx.rotate(-0.3);
      ctx.strokeStyle = c2;
      ctx.lineWidth = Math.max(4, r * 0.18);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.55, r * 0.42, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Planet sphere
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      g.addColorStop(0, c2);
      g.addColorStop(0.6, c1);
      g.addColorStop(1, '#7c2d12');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      ctx.fill();

      // Front ring
      ctx.save();
      ctx.rotate(-0.3);
      ctx.strokeStyle = c3;
      ctx.lineWidth = Math.max(4, r * 0.18);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.55, r * 0.42, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'sun': {
      // Blazing solar corona
      const glow = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 1.55);
      glow.addColorStop(0, '#fff7cc');
      glow.addColorStop(0.55, c1);
      glow.addColorStop(0.85, c2);
      glow.addColorStop(1, 'rgba(255, 84, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'galaxy': {
      ctx.rotate(t * 0.9 + e.id);
      const glow = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.4);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.35, c1);
      glow.addColorStop(0.7, c2);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.4, 0, Math.PI * 2);
      ctx.fill();
      // Spiral arms
      for (let arm = 0; arm < 3; arm++) {
        ctx.save();
        ctx.rotate((arm * Math.PI * 2) / 3);
        ctx.strokeStyle = arm % 2 === 0 ? c1 : c2;
        ctx.lineWidth = Math.max(3, r * 0.18);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(r * 0.32, 0, r * 0.52, 0, Math.PI * 1.25);
        ctx.stroke();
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

export function drawSpecialItem(ctx, sp, t) {
  const pulse = 1 + Math.sin(t * 6 + sp.phase) * 0.1;
  const r = sp.radius * pulse;
  ctx.save();
  ctx.translate(sp.x, sp.y);

  if (sp.type === 'pearl_bubble' || sp.type === 'frenzy_bubble') {
    const hue = sp.type === 'pearl_bubble' ? (t * 140) % 360 : sp.hue;
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.45, `hsla(${hue}, 95%, 72%, 0.45)`);
    g.addColorStop(0.88, `hsla(${(hue + 70) % 360}, 95%, 65%, 0.72)`);
    g.addColorStop(1, 'rgba(255,255,255,0.95)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Specular bubble highlight + tiny golden star inside!
    drawStarShape(ctx, 0, 0, r * 0.42, '#ffe66d');
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.36, -r * 0.36, r * 0.22, r * 0.11, -0.7, 0, Math.PI * 2);
    ctx.fill();
  } else if (sp.type === 'rainbow_star') {
    const hue = (t * 220) % 360;
    const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.7);
    glow.addColorStop(0, `hsla(${hue}, 100%, 75%, 0.85)`);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(t * 2.2);
    drawStarShape(ctx, 0, 0, r * 1.05, `hsl(${hue}, 100%, 64%)`);
    drawStarShape(ctx, 0, 0, r * 0.55, '#ffffff');
  } else if (sp.type === 'vortex_portal') {
    ctx.rotate(t * 3.4);
    for (let k = 0; k < 3; k++) {
      ctx.strokeStyle = k === 0 ? '#d946ef' : k === 1 ? '#38f8ff' : '#fde047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r * (1.15 - k * 0.28), k * 1.2, k * 1.2 + Math.PI * 1.35);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  } else if (sp.type === 'treasure_clam') {
    // Smiling Treasure Clam / Pinata with HP pips!
    const bounce = sp.hitCooldown > 0 ? 1.2 : 1;
    ctx.scale(bounce, 2 - bounce);
    // Golden glow
    const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.5);
    glow.addColorStop(0, 'rgba(255, 214, 102, 0.7)');
    glow.addColorStop(1, 'rgba(255, 214, 102, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
    ctx.fill();
    // Shell halves
    ctx.fillStyle = '#ff8fab';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.95, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fb6f92';
    ctx.beginPath();
    ctx.arc(0, r * 0.14, r * 0.95, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    // Glowing golden pearl peeking inside!
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.arc(0, r * 0.08, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    // Cute eyes on top shell
    drawCuteEye(ctx, -r * 0.28, -r * 0.34, r * 0.18);
    drawCuteEye(ctx, r * 0.28, -r * 0.34, r * 0.18);
    // 3 little golden pip dots above clam showing boops left!
    for (let h = 0; h < sp.hp; h++) {
      ctx.fillStyle = '#ffe66d';
      ctx.beginPath();
      ctx.arc((h - (sp.hp - 1) * 0.5) * 14, -r * 1.28, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawCuteEye(ctx, x, y, r, irisColor = '#0f172a') {
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = irisColor;
  ctx.beginPath();
  ctx.arc(x + r * 0.24, y, r * 0.58, 0, Math.PI * 2);
  ctx.fill();

  // Sparkling catchlights
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + r * 0.42, y - r * 0.24, r * 0.24, 0, Math.PI * 2);
  ctx.arc(x + r * 0.08, y + r * 0.22, r * 0.12, 0, Math.PI * 2);
  ctx.fill();
}

function drawAngryBrow(ctx, x, y, w) {
  ctx.strokeStyle = '#1e1b4b';
  ctx.lineWidth = Math.max(2.5, w * 0.22);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.7, y - w * 0.25);
  ctx.lineTo(x + w * 0.7, y + w * 0.25);
  ctx.stroke();
}

function drawCuteMouth(ctx, x, y, r, openAmount, color, teeth = false) {
  if (openAmount > 0.15) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x - r * 0.15, y, r * (0.45 + openAmount * 0.65), -0.45 * Math.PI, 0.45 * Math.PI);
    ctx.closePath();
    ctx.fill();
    if (teeth) {
      ctx.fillStyle = '#ffffff';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(x + r * 0.1, y + i * r * 0.28, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2.2, r * 0.24);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x - r * 0.2, y - r * 0.15, r * 0.55, 0.1 * Math.PI, 0.75 * Math.PI);
    ctx.stroke();
  }
}

export function drawStarShape(ctx, x, y, outerR, color) {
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

function clampAngle(a) {
  return Math.max(-0.55, Math.min(0.55, a));
}
