(function () {
  'use strict';

  const NEMO = globalThis.NEMO = globalThis.NEMO || {};

  // ==================== Math & Canvas Safety Helpers ====================
  const TAU = Math.PI * 2;
  const EDGE_INK = 'rgba(30, 15, 5, 0.45)';
  const COOL_INK = 'rgba(12, 32, 58, 0.40)';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function posR(r) {
    return Number.isFinite(r) ? Math.max(0.1, r) : 0.1;
  }

  function safeArc(ctx, x, y, r, a0, a1, ccw) {
    ctx.arc(x, y, posR(r), a0, a1, !!ccw);
  }

  function safeEllipse(ctx, x, y, rx, ry, rot, a0, a1, ccw) {
    ctx.ellipse(x, y, posR(rx), posR(ry), rot || 0, a0, a1, !!ccw);
  }

  function safeRadial(ctx, x0, y0, r0, x1, y1, r1) {
    return ctx.createRadialGradient(x0, y0, posR(r0), x1, y1, posR(r1));
  }

  /** Rounded rectangle helper using arcTo for broad WebView compatibility. */
  function rr(ctx, x, y, w, h, radius) {
    const rw = Math.max(0.1, w);
    const rh = Math.max(0.1, h);
    const rad = Math.max(0, Math.min(radius || 0, rw * 0.5, rh * 0.5));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + rw - rad, y);
    ctx.arcTo(x + rw, y, x + rw, y + rad, rad);
    ctx.lineTo(x + rw, y + rh - rad);
    ctx.arcTo(x + rw, y + rh, x + rw - rad, y + rh, rad);
    ctx.lineTo(x + rad, y + rh);
    ctx.arcTo(x, y + rh, x, y + rh - rad, rad);
    ctx.lineTo(x, y + rad);
    ctx.arcTo(x, y, x + rad, y, rad);
    ctx.closePath();
  }

  function isInView(x, camX, viewW, pad) {
    const p = pad || 360;
    return x >= camX - p && x <= camX + viewW + p;
  }

  // ==================== Shared Pixar Eyes & Expression Helpers ====================
  function drawPixarEye(ctx, x, y, rx, ry, irisColor1, irisColor2, lookDx, lookDy, mood, blink) {
    const erx = posR(rx);
    const ery = posR(ry);

    if (mood === 'celebrate' || mood === 'excited') {
      // Happy squinting Pixar eye arc ^_^
      ctx.save();
      ctx.strokeStyle = 'rgba(35, 16, 6, 0.82)';
      ctx.lineWidth = Math.max(2, erx * 0.28);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y + ery * 0.25, erx * 0.9, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (blink) {
      ctx.save();
      ctx.strokeStyle = 'rgba(35, 16, 6, 0.72)';
      ctx.lineWidth = Math.max(1.8, erx * 0.22);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y + ery * 0.1, erx * 0.85, 0.15, Math.PI - 0.15);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const scaleBoost = mood === 'scared' ? 1.24 : 1;
    const srx = posR(erx * scaleBoost);
    const sry = posR(ery * scaleBoost);

    // Soft orbital shading
    ctx.save();
    ctx.beginPath();
    safeEllipse(ctx, x, y, srx * 1.12, sry * 1.12, 0, 0, TAU);
    ctx.fillStyle = 'rgba(20, 10, 4, 0.16)';
    ctx.fill();

    // Moist sclera
    const sg = safeRadial(ctx, x - srx * 0.25, y - sry * 0.3, srx * 0.1, x, y, srx * 1.05);
    sg.addColorStop(0, '#ffffff');
    sg.addColorStop(0.78, '#f4f8fc');
    sg.addColorStop(1, '#cddbe8');
    ctx.beginPath();
    safeEllipse(ctx, x, y, srx, sry, 0, 0, TAU);
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Clip iris & pupil inside sclera
    ctx.save();
    ctx.beginPath();
    safeEllipse(ctx, x, y, srx * 0.96, sry * 0.96, 0, 0, TAU);
    ctx.clip();

    const maxOffX = srx * 0.32;
    const maxOffY = sry * 0.30;
    const ix = x + clamp(lookDx || 0, -1, 1) * maxOffX;
    const iy = y + clamp(lookDy || 0, -1, 1) * maxOffY;
    const ir = posR(Math.min(srx, sry) * (mood === 'scared' ? 0.56 : 0.68));

    const ig = safeRadial(ctx, ix - ir * 0.2, iy - ir * 0.2, ir * 0.1, ix, iy, ir);
    ig.addColorStop(0, irisColor1 || '#ffcf54');
    ig.addColorStop(0.75, irisColor2 || '#b85c00');
    ig.addColorStop(1, '#3b1c04');
    ctx.beginPath();
    safeArc(ctx, ix, iy, ir, 0, TAU);
    ctx.fillStyle = ig;
    ctx.fill();

    const pr = posR(ir * (mood === 'scared' ? 0.52 : 0.58));
    ctx.beginPath();
    safeArc(ctx, ix, iy, pr, 0, TAU);
    ctx.fillStyle = '#151214';
    ctx.fill();

    // Glossy dual catchlights
    ctx.beginPath();
    safeArc(ctx, ix - ir * 0.3, iy - ir * 0.34, posR(ir * 0.32), 0, TAU);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.fill();
    ctx.beginPath();
    safeArc(ctx, ix + ir * 0.32, iy + ir * 0.28, posR(ir * 0.14), 0, TAU);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.fill();

    if (mood === 'chill') {
      // Half-lidded surfer eyelid
      ctx.fillStyle = 'rgba(90, 148, 86, 0.85)';
      ctx.fillRect(x - srx * 1.1, y - sry * 1.1, srx * 2.2, sry * 0.86);
      ctx.strokeStyle = 'rgba(30, 55, 28, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x - srx, y - sry * 0.24);
      ctx.lineTo(x + srx, y - sry * 0.24);
      ctx.stroke();
    }

    ctx.restore(); // end sclera clip
    ctx.restore();
  }

  function drawFinRays(ctx, ox, oy, angles, len, color) {
    ctx.save();
    ctx.strokeStyle = color || 'rgba(255, 244, 224, 0.55)';
    ctx.lineWidth = 1.25;
    ctx.lineCap = 'round';
    for (let i = 0; i < angles.length; i++) {
      const a = angles[i];
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.cos(a) * len, oy + Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBubbleSparkle(ctx, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color || 'rgba(255, 245, 175, 0.92)';
    ctx.beginPath();
    const sr = posR(r);
    ctx.moveTo(0, -sr);
    ctx.quadraticCurveTo(sr * 0.22, -sr * 0.22, sr, 0);
    ctx.quadraticCurveTo(sr * 0.22, sr * 0.22, 0, sr);
    ctx.quadraticCurveTo(-sr * 0.22, sr * 0.22, -sr, 0);
    ctx.quadraticCurveTo(-sr * 0.22, -sr * 0.22, 0, -sr);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawHeart(ctx, x, y, size, color) {
    const s = Math.max(2, size || 10);
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.35);
    ctx.bezierCurveTo(-s * 0.95, -s * 0.35, -s * 0.55, -s * 1.15, 0, -s * 0.45);
    ctx.bezierCurveTo(s * 0.55, -s * 1.15, s * 0.95, -s * 0.35, 0, s * 0.35);
    ctx.closePath();
    ctx.fillStyle = color || '#ff6ba6';
    ctx.fill();
    ctx.beginPath();
    safeArc(ctx, -s * 0.3, -s * 0.45, posR(s * 0.16), 0, TAU);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fill();
    ctx.restore();
  }

  function drawStar(ctx, x, y, r, rot, color) {
    const rad = posR(r);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const d = i % 2 === 0 ? rad : rad * 0.44;
      const px = Math.cos(a) * d;
      const py = Math.sin(a) * d;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color || '#ffe259';
    ctx.fill();
    ctx.strokeStyle = 'rgba(180, 105, 0, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // ==================== Clownfish (Nemo & Marlin) ====================
  function traceClownfishBody(ctx, r, s1Y, s2Y, s3Y) {
    // 3-segment spine: head (+0.95r), mid (0), tail peduncle (-0.98r)
    ctx.beginPath();
    ctx.moveTo(r * 0.96, s1Y + r * 0.04);
    ctx.bezierCurveTo(r * 0.92, s1Y - r * 0.58, r * 0.25, s2Y - r * 0.80, -r * 0.34, s2Y - r * 0.58);
    ctx.bezierCurveTo(-r * 0.68, s2Y - r * 0.44, -r * 0.86, s3Y - r * 0.26, -r * 0.98, s3Y - r * 0.18);
    ctx.lineTo(-r * 0.98, s3Y + r * 0.18);
    ctx.bezierCurveTo(-r * 0.86, s3Y + r * 0.26, -r * 0.68, s2Y + r * 0.48, -r * 0.34, s2Y + r * 0.62);
    ctx.bezierCurveTo(r * 0.25, s2Y + r * 0.82, r * 0.92, s1Y + r * 0.58, r * 0.96, s1Y + r * 0.04);
    ctx.closePath();
  }

  function drawClownfish(ctx, opts) {
    const r = posR(opts.r || 42);
    const t = opts.t || 0;
    const facing = opts.facing < 0 ? -1 : 1;
    const angle = opts.angle || 0;
    const bend = clamp(opts.bend || 0, -1.2, 1.2);
    const tailPhase = opts.tailPhase || t * 7.5;
    const luckyPhase = opts.luckyFinPhase || t * 14;
    const isMarlin = !!opts.isMarlin;
    const mood = opts.mood || 'happy';
    const blink = !!opts.blink;
    const spinAnim = opts.spinAnim || 0;
    const shieldTimer = opts.shieldTimer || 0;

    // 3-segment curved spine offsets
    const swimWave = Math.sin(tailPhase);
    const s1Y = bend * r * 0.06;
    const s2Y = bend * r * 0.14 + swimWave * r * 0.03;
    const s3Y = bend * r * 0.34 + swimWave * r * 0.13;

    ctx.save();
    ctx.rotate(angle);
    ctx.scale(facing, 1);

    // Barrel-roll scale shimmer during spinAnim
    if (spinAnim > 0) {
      const roll = Math.cos(spinAnim * Math.PI * 4);
      const sy = Math.max(0.25, Math.abs(roll));
      ctx.scale(1, sy);
    }

    const tailWag = Math.sin(tailPhase + 0.5) * r * 0.14;

    // Far-side pectoral fin (translucent warm orange)
    ctx.save();
    ctx.translate(r * 0.18, s2Y + r * 0.22);
    ctx.rotate(0.45 + Math.sin(tailPhase * 0.9) * 0.18);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-r * 0.26, r * 0.34, -r * 0.06, r * 0.44);
    ctx.quadraticCurveTo(r * 0.18, r * 0.34, r * 0.14, r * 0.04);
    ctx.closePath();
    ctx.fillStyle = isMarlin ? 'rgba(218, 80, 18, 0.78)' : 'rgba(245, 118, 28, 0.78)';
    ctx.fill();
    ctx.restore();

    // Fan-shaped translucent tail fin with delicate rays
    ctx.save();
    ctx.translate(-r * 0.94, s3Y);
    ctx.rotate(swimWave * 0.24 + bend * 0.22);
    const tg = ctx.createLinearGradient(0, 0, -r * 0.72, 0);
    tg.addColorStop(0, isMarlin ? '#e8480c' : '#ff5b14');
    tg.addColorStop(0.65, isMarlin ? 'rgba(255, 134, 48, 0.88)' : 'rgba(255, 168, 62, 0.88)');
    tg.addColorStop(1, 'rgba(255, 224, 175, 0.74)');
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.15);
    ctx.bezierCurveTo(-r * 0.32, -r * 0.52 + tailWag * 0.4, -r * 0.76, -r * 0.58 + tailWag, -r * 0.72, tailWag * 0.3);
    ctx.bezierCurveTo(-r * 0.78, r * 0.56 + tailWag, -r * 0.32, r * 0.52 + tailWag * 0.4, 0, r * 0.15);
    ctx.closePath();
    ctx.fillStyle = tg;
    ctx.fill();
    drawFinRays(ctx, -r * 0.06, 0, [Math.PI - 0.52, Math.PI - 0.24, Math.PI, Math.PI + 0.24, Math.PI + 0.52], r * 0.58, 'rgba(255, 238, 204, 0.55)');
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    // Two-lobed dorsal fins (translucent rayed)
    ctx.save();
    const dg = ctx.createLinearGradient(0, s2Y - r * 1.15, 0, s2Y - r * 0.4);
    dg.addColorStop(0, 'rgba(255, 214, 148, 0.86)');
    dg.addColorStop(0.45, isMarlin ? '#f05c1c' : '#ff7b24');
    dg.addColorStop(1, isMarlin ? '#c43606' : '#e04808');
    // Front dorsal lobe
    ctx.beginPath();
    ctx.moveTo(r * 0.22, s2Y - r * 0.62);
    ctx.bezierCurveTo(r * 0.14, s2Y - r * 1.08, -r * 0.16, s2Y - r * 1.12, -r * 0.24, s2Y - r * 0.56);
    ctx.closePath();
    ctx.fillStyle = dg;
    ctx.fill();
    drawFinRays(ctx, 0, s2Y - r * 0.6, [-1.85, -1.55, -1.25], r * 0.36, 'rgba(255, 240, 212, 0.5)');
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    // Rear dorsal lobe
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, s2Y - r * 0.52);
    ctx.bezierCurveTo(-r * 0.44, s2Y - r * 0.90, -r * 0.68, s2Y - r * 0.86, -r * 0.72, s3Y - r * 0.28);
    ctx.closePath();
    ctx.fillStyle = dg;
    ctx.fill();
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();

    // Bottom pelvic/anal fins
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-r * 0.24, s2Y + r * 0.54);
    ctx.quadraticCurveTo(-r * 0.46, s2Y + r * 0.86, -r * 0.68, s3Y + r * 0.28);
    ctx.lineTo(-r * 0.52, s2Y + r * 0.38);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 145, 56, 0.84)';
    ctx.fill();
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // Lush 3D warm-orange body gradient
    const bg = ctx.createLinearGradient(0, s2Y - r * 0.82, 0, s2Y + r * 0.82);
    if (isMarlin) {
      bg.addColorStop(0, '#ff9838');
      bg.addColorStop(0.5, '#e8480c');
      bg.addColorStop(1, '#9e2400');
    } else {
      bg.addColorStop(0, '#ffaa3b');
      bg.addColorStop(0.52, '#ff5b14');
      bg.addColorStop(1, '#c43000');
    }
    traceClownfishBody(ctx, r, s1Y, s2Y, s3Y);
    ctx.fillStyle = bg;
    ctx.fill();

    // Clip to body for the 3 organically curved white saddle stripes & subsurface rim-light
    ctx.save();
    traceClownfishBody(ctx, r, s1Y, s2Y, s3Y);
    ctx.clip();

    const stripes = [
      // Head collar stripe behind eye
      function () {
        ctx.beginPath();
        ctx.moveTo(r * 0.44, s1Y - r * 0.9);
        ctx.bezierCurveTo(r * 0.30, s1Y - r * 0.2, r * 0.32, s1Y + r * 0.3, r * 0.46, s1Y + r * 0.9);
        ctx.lineTo(r * 0.28, s1Y + r * 0.9);
        ctx.bezierCurveTo(r * 0.14, s1Y + r * 0.25, r * 0.12, s1Y - r * 0.25, r * 0.26, s1Y - r * 0.9);
        ctx.closePath();
      },
      // Broad mid-body saddle stripe
      function () {
        ctx.beginPath();
        ctx.moveTo(-r * 0.04, s2Y - r * 0.9);
        ctx.bezierCurveTo(r * 0.06, s2Y - r * 0.2, -r * 0.10, s2Y + r * 0.35, -r * 0.06, s2Y + r * 0.9);
        ctx.lineTo(-r * 0.30, s2Y + r * 0.9);
        ctx.bezierCurveTo(-r * 0.34, s2Y + r * 0.35, -r * 0.18, s2Y - r * 0.2, -r * 0.26, s2Y - r * 0.9);
        ctx.closePath();
      },
      // Tail peduncle ring stripe
      function () {
        ctx.beginPath();
        ctx.moveTo(-r * 0.68, s3Y - r * 0.6);
        ctx.quadraticCurveTo(-r * 0.60, s3Y, -r * 0.68, s3Y + r * 0.6);
        ctx.lineTo(-r * 0.82, s3Y + r * 0.6);
        ctx.quadraticCurveTo(-r * 0.74, s3Y, -r * 0.82, s3Y - r * 0.6);
        ctx.closePath();
      }
    ];

    for (let i = 0; i < stripes.length; i++) {
      // Velvety dark-brown/black hugging border
      stripes[i]();
      ctx.strokeStyle = 'rgba(34, 14, 4, 0.72)';
      ctx.lineWidth = r * 0.11;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Luminous pearly white stripe interior
      stripes[i]();
      const wg = ctx.createLinearGradient(0, s2Y - r * 0.7, 0, s2Y + r * 0.7);
      wg.addColorStop(0, '#ffffff');
      wg.addColorStop(0.75, '#f6f2eb');
      wg.addColorStop(1, '#d9cfc5');
      ctx.fillStyle = wg;
      ctx.fill();
    }

    // Soft subsurface top rim-light
    ctx.beginPath();
    ctx.moveTo(r * 0.85, s1Y - r * 0.22);
    ctx.bezierCurveTo(r * 0.45, s2Y - r * 0.78, -r * 0.30, s2Y - r * 0.65, -r * 0.82, s3Y - r * 0.20);
    ctx.strokeStyle = 'rgba(255, 232, 175, 0.46)';
    ctx.lineWidth = r * 0.14;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Rosy cheek blush
    ctx.beginPath();
    safeEllipse(ctx, r * 0.56, s1Y + r * 0.24, r * 0.13, r * 0.08, 0, 0, TAU);
    ctx.fillStyle = 'rgba(255, 110, 120, 0.32)';
    ctx.fill();

    ctx.restore(); // end body clip

    // CRITICAL CANVAS RULE: re-trace outer body path before stroking outline after restore()
    traceClownfishBody(ctx, r, s1Y, s2Y, s3Y);
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Gaze-tracking amber eye
    const eyeX = r * 0.54;
    const eyeY = s1Y - r * 0.12;
    let lookDx = 0.25;
    let lookDy = -0.05;
    if (Number.isFinite(opts.lookX) && Number.isFinite(opts.lookY)) {
      if (Math.abs(opts.lookX) <= 1.5 && Math.abs(opts.lookY) <= 1.5) {
        lookDx = clamp(opts.lookX * facing, -1, 1);
        lookDy = clamp(opts.lookY, -1, 1);
      } else if (Number.isFinite(opts.worldX) && Number.isFinite(opts.worldY)) {
        const dx = (opts.lookX - opts.worldX) * facing;
        const dy = opts.lookY - opts.worldY;
        const d = Math.hypot(dx, dy);
        if (d > 4) {
          lookDx = dx / d;
          lookDy = dy / d;
        }
      }
    }
    drawPixarEye(ctx, eyeX, eyeY, r * 0.21, r * 0.24, '#ffd052', '#b85c00', lookDx, lookDy, mood, blink);

    if (isMarlin) {
      // Protective warm Dad eyebrow
      ctx.save();
      ctx.strokeStyle = 'rgba(110, 32, 4, 0.72)';
      ctx.lineWidth = Math.max(2, r * 0.065);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(eyeX - r * 0.16, eyeY - r * 0.30);
      ctx.quadraticCurveTo(eyeX + r * 0.02, eyeY - r * 0.36, eyeX + r * 0.20, eyeY - r * 0.26);
      ctx.stroke();
      ctx.restore();
    }

    // Expressive smile / scared mouth
    ctx.save();
    ctx.strokeStyle = 'rgba(72, 20, 4, 0.78)';
    ctx.lineWidth = Math.max(1.6, r * 0.055);
    ctx.lineCap = 'round';
    if (mood === 'scared') {
      ctx.beginPath();
      safeEllipse(ctx, r * 0.80, s1Y + r * 0.18, r * 0.075, r * 0.095, 0, 0, TAU);
      ctx.fillStyle = '#5c140a';
      ctx.fill();
    } else if (mood === 'hug') {
      ctx.beginPath();
      ctx.arc(r * 0.74, s1Y + r * 0.12, r * 0.17, 0.15, 1.85);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(r * 0.72, s1Y + r * 0.08, r * 0.16, 0.2, 1.75);
      ctx.stroke();
    }
    ctx.restore();

    // Near-side pectoral fin: Marlin has full normal fin, Nemo has adorable tiny Lucky Fin!
    ctx.save();
    if (isMarlin) {
      const hugWave = opts.hugAnim > 0 ? Math.sin(t * 14) * 0.55 - 0.5 : Math.sin(tailPhase) * 0.2;
      ctx.translate(r * 0.22, s2Y + r * 0.16);
      ctx.rotate(hugWave);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-r * 0.14, r * 0.42, -r * 0.46, r * 0.36, -r * 0.34, r * 0.02);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 148, 60, 0.90)';
      ctx.fill();
      drawFinRays(ctx, -r * 0.04, r * 0.05, [2.1, 2.5, 2.9], r * 0.28, 'rgba(255, 238, 204, 0.5)');
      ctx.strokeStyle = EDGE_INK;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    } else {
      // Tiny Lucky Fin fluttering rapidly!
      const flutter = Math.sin(luckyPhase) * 0.55;
      ctx.translate(r * 0.18, s2Y + r * 0.18);
      ctx.rotate(-0.2 + flutter);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-r * 0.05, r * 0.22, -r * 0.24, r * 0.18, -r * 0.17, 0);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 165, 72, 0.94)';
      ctx.fill();
      ctx.strokeStyle = EDGE_INK;
      ctx.lineWidth = 1.15;
      ctx.stroke();
    }
    ctx.restore();

    // Spin barrel-roll shimmer ribbon
    if (spinAnim > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(180, 248, 255, 0.72)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      safeEllipse(ctx, 0, 0, r * 1.18, r * 0.52, -0.2, 0, Math.PI * 1.5);
      ctx.stroke();
      drawBubbleSparkle(ctx, r * 0.9, -r * 0.5, 8, '#fff7aa');
      drawBubbleSparkle(ctx, -r * 0.85, r * 0.45, 7, '#a8f6ff');
      ctx.restore();
    }

    // Iridescent Bubble Shield
    if (shieldTimer > 0) {
      ctx.save();
      const sr = posR(r * 1.38 + Math.sin(t * 7) * 2.5);
      const bsg = safeRadial(ctx, -sr * 0.3, -sr * 0.35, sr * 0.15, 0, 0, sr);
      bsg.addColorStop(0, 'rgba(255, 255, 255, 0.06)');
      bsg.addColorStop(0.72, 'rgba(130, 238, 255, 0.18)');
      bsg.addColorStop(0.92, 'rgba(255, 195, 255, 0.42)');
      bsg.addColorStop(1, 'rgba(255, 255, 255, 0.78)');
      ctx.beginPath();
      safeArc(ctx, 0, 0, sr, 0, TAU);
      ctx.fillStyle = bsg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(215, 252, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      safeArc(ctx, -sr * 0.38, -sr * 0.38, posR(sr * 0.22), 0.3, 1.5);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawNemoInCannon(ctx, nemo, t) {
    const angle = Number.isFinite(nemo.cannonAngle) ? nemo.cannonAngle : (nemo.angle || -0.55);
    ctx.save();
    ctx.translate(nemo.x, nemo.y);
    ctx.rotate(angle);

    // Whimsical coral-brass bubble cannon barrel
    const cg = ctx.createLinearGradient(0, -34, 0, 34);
    cg.addColorStop(0, '#ffd369');
    cg.addColorStop(0.45, '#e88b2e');
    cg.addColorStop(1, '#8c3d0c');
    rr(ctx, -46, -30, 78, 60, 20);
    ctx.fillStyle = cg;
    ctx.fill();
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Rim collar at front
    rr(ctx, 18, -34, 18, 68, 8);
    ctx.fillStyle = '#ffe596';
    ctx.fill();
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Cute striped Nemo head & excited eyes peeking out the front!
    ctx.save();
    ctx.translate(38, 0);
    const r = 28;
    const hg = safeRadial(ctx, 6, -6, 3, 0, 0, r);
    hg.addColorStop(0, '#ffae42');
    hg.addColorStop(0.65, '#ff5b14');
    hg.addColorStop(1, '#c43000');
    ctx.beginPath();
    safeEllipse(ctx, 0, 0, r * 0.95, r * 0.84, 0, 0, TAU);
    ctx.fillStyle = hg;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    safeEllipse(ctx, 0, 0, r * 0.95, r * 0.84, 0, 0, TAU);
    ctx.clip();
    ctx.beginPath();
    ctx.rect(-r * 0.55, -r, r * 0.28, r * 2);
    ctx.strokeStyle = 'rgba(34, 14, 4, 0.72)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    // Re-trace head outline after clip restore
    ctx.beginPath();
    safeEllipse(ctx, 0, 0, r * 0.95, r * 0.84, 0, 0, TAU);
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    drawPixarEye(ctx, r * 0.34, -r * 0.16, r * 0.28, r * 0.32, '#ffd052', '#b85c00', 0.4, -0.1, 'happy', false);
    ctx.beginPath();
    ctx.arc(r * 0.45, r * 0.18, r * 0.22, 0.15, 1.8);
    ctx.strokeStyle = 'rgba(72, 20, 4, 0.8)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.stroke();
    drawBubbleSparkle(ctx, r * 0.9, -r * 0.7 + Math.sin(t * 8) * 3, 6, '#fff4a8');
    ctx.restore();

    ctx.restore();
  }

  // ==================== Dory (Regal Blue Tang) ====================
  function traceDoryBody(ctx, r, bendY, tailY) {
    ctx.beginPath();
    ctx.moveTo(r * 0.98, bendY * 0.15 + r * 0.04);
    ctx.bezierCurveTo(r * 0.92, -r * 0.62, r * 0.25, bendY - r * 0.82, -r * 0.38, bendY - r * 0.56);
    ctx.bezierCurveTo(-r * 0.72, bendY - r * 0.40, -r * 0.88, tailY - r * 0.20, -r * 0.98, tailY - r * 0.15);
    ctx.lineTo(-r * 0.98, tailY + r * 0.15);
    ctx.bezierCurveTo(-r * 0.88, tailY + r * 0.20, -r * 0.72, bendY + r * 0.44, -r * 0.38, bendY + r * 0.58);
    ctx.bezierCurveTo(r * 0.25, bendY + r * 0.84, r * 0.92, r * 0.62, r * 0.98, bendY * 0.15 + r * 0.04);
    ctx.closePath();
  }

  function drawDory(ctx, dory, t) {
    const r = posR(dory.r || 38);
    const facing = dory.facing < 0 ? -1 : 1;
    const phase = dory.tailPhase || t * 7.2;
    const swim = Math.sin(phase);
    const bendY = (dory.bend || 0) * r * 0.15 + swim * r * 0.04;
    const tailY = (dory.bend || 0) * r * 0.3 + swim * r * 0.14;
    const mood = dory.mood || 'happy';

    ctx.save();
    ctx.translate(dory.x, dory.y);
    ctx.scale(facing, 1);
    if (dory.angle) ctx.rotate(dory.angle);

    // Sunny-yellow wedge tail with deep-navy trim
    ctx.save();
    ctx.translate(-r * 0.94, tailY);
    ctx.rotate(swim * 0.22);
    const ytg = ctx.createLinearGradient(0, 0, -r * 0.75, 0);
    ytg.addColorStop(0, '#ffcb1f');
    ytg.addColorStop(1, '#ffe95c');
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.14);
    ctx.lineTo(-r * 0.74, -r * 0.58);
    ctx.quadraticCurveTo(-r * 0.60, 0, -r * 0.74, r * 0.58);
    ctx.lineTo(0, r * 0.14);
    ctx.closePath();
    ctx.fillStyle = ytg;
    ctx.fill();
    drawFinRays(ctx, -r * 0.06, 0, [Math.PI - 0.45, Math.PI, Math.PI + 0.45], r * 0.56, 'rgba(255, 255, 220, 0.55)');
    // Navy top & bottom tail trim
    ctx.strokeStyle = '#0c1638';
    ctx.lineWidth = r * 0.09;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.13);
    ctx.lineTo(-r * 0.72, -r * 0.56);
    ctx.moveTo(0, r * 0.13);
    ctx.lineTo(-r * 0.72, r * 0.56);
    ctx.stroke();
    ctx.restore();

    // Sweeping royal-blue dorsal & anal fins
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(r * 0.24, bendY - r * 0.64);
    ctx.quadraticCurveTo(-r * 0.25, bendY - r * 1.02, -r * 0.72, tailY - r * 0.26);
    ctx.lineTo(-r * 0.45, bendY - r * 0.46);
    ctx.closePath();
    ctx.fillStyle = '#0c1638';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(r * 0.05, bendY + r * 0.65);
    ctx.quadraticCurveTo(-r * 0.35, bendY + r * 0.96, -r * 0.72, tailY + r * 0.26);
    ctx.lineTo(-r * 0.45, bendY + r * 0.45);
    ctx.closePath();
    ctx.fillStyle = '#1565d8';
    ctx.fill();
    ctx.restore();

    // Royal sapphire body gradient
    const bg = ctx.createLinearGradient(0, -r * 0.85, 0, r * 0.85);
    bg.addColorStop(0, '#3bb0ff');
    bg.addColorStop(0.55, '#0b63d6');
    bg.addColorStop(1, '#053887');
    traceDoryBody(ctx, r, bendY, tailY);
    ctx.fillStyle = bg;
    ctx.fill();

    // Clip to body for deep-navy saddle + glowing blue oval window
    ctx.save();
    traceDoryBody(ctx, r, bendY, tailY);
    ctx.clip();

    // Deep-navy sweeping saddle
    ctx.beginPath();
    ctx.moveTo(r * 0.64, -r * 0.9);
    ctx.bezierCurveTo(r * 0.36, -r * 0.12, r * 0.06, bendY + r * 0.28, -r * 0.48, bendY + r * 0.25);
    ctx.lineTo(-r * 1.05, tailY + r * 0.22);
    ctx.lineTo(-r * 1.05, -r * 0.95);
    ctx.closePath();
    ctx.fillStyle = '#0c1638';
    ctx.fill();

    // Glowing electric-blue oval window inside the saddle
    const wg = safeRadial(ctx, 0, bendY - r * 0.08, r * 0.05, 0, bendY - r * 0.08, r * 0.42);
    wg.addColorStop(0, '#55c6ff');
    wg.addColorStop(0.75, '#1982f5');
    wg.addColorStop(1, '#0b52ba');
    ctx.beginPath();
    safeEllipse(ctx, -r * 0.02, bendY - r * 0.08, r * 0.38, r * 0.22, -0.08, 0, TAU);
    ctx.fillStyle = wg;
    ctx.fill();

    // Subsurface top rim-light
    ctx.beginPath();
    ctx.moveTo(r * 0.8, -r * 0.3);
    ctx.quadraticCurveTo(0, bendY - r * 0.72, -r * 0.75, tailY - r * 0.22);
    ctx.strokeStyle = 'rgba(130, 224, 255, 0.38)';
    ctx.lineWidth = r * 0.12;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.restore(); // end body clip

    // Re-trace body outline after clip restore
    traceDoryBody(ctx, r, bendY, tailY);
    ctx.strokeStyle = COOL_INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Expressive magenta-pink Pixar eyes
    drawPixarEye(ctx, r * 0.56, -r * 0.12, r * 0.22, r * 0.25, '#ff73c6', '#bd1d7c', 0.25, -0.05, mood, false);

    // Cheerful wide grin & cute freckles
    ctx.save();
    ctx.strokeStyle = 'rgba(8, 22, 54, 0.78)';
    ctx.lineWidth = Math.max(1.6, r * 0.055);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(r * 0.72, r * 0.12, r * 0.17, 0.18, 1.85);
    ctx.stroke();
    ctx.restore();

    // Translucent yellow-tipped pectoral fin
    ctx.save();
    ctx.translate(r * 0.16, bendY + r * 0.2);
    ctx.rotate(0.25 + Math.sin(phase * 1.1) * 0.28);
    const pfg = ctx.createLinearGradient(0, 0, -r * 0.38, r * 0.32);
    pfg.addColorStop(0, 'rgba(20, 118, 232, 0.85)');
    pfg.addColorStop(0.65, 'rgba(62, 180, 255, 0.78)');
    pfg.addColorStop(1, 'rgba(255, 226, 72, 0.92)');
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-r * 0.14, r * 0.42, -r * 0.48, r * 0.34, -r * 0.34, 0);
    ctx.closePath();
    ctx.fillStyle = pfg;
    ctx.fill();
    drawFinRays(ctx, -r * 0.04, r * 0.05, [2.1, 2.5, 2.9], r * 0.28, 'rgba(255, 250, 205, 0.5)');
    ctx.strokeStyle = COOL_INK;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  // ==================== Bruce the Great White Shark & Pals ====================
  function traceBruceBody(ctx, r, tailBend, jawRad) {
    // r ~ 125, nose at +1.18r, tail base at -1.10r
    ctx.beginPath();
    ctx.moveTo(r * 1.18, -r * 0.04);
    ctx.bezierCurveTo(r * 0.98, -r * 0.42, r * 0.35, -r * 0.56, -r * 0.28, -r * 0.40 + tailBend * 0.25);
    ctx.bezierCurveTo(-r * 0.72, -r * 0.28 + tailBend * 0.55, -r * 0.96, -r * 0.14 + tailBend * 0.85, -r * 1.12, -r * 0.11 + tailBend);
    ctx.lineTo(-r * 1.12, r * 0.11 + tailBend);
    ctx.bezierCurveTo(-r * 0.96, r * 0.14 + tailBend * 0.85, -r * 0.72, r * 0.26 + tailBend * 0.55, -r * 0.24, r * 0.38 + tailBend * 0.25);
    ctx.bezierCurveTo(r * 0.18, r * 0.46, r * 0.48, r * 0.36 + jawRad * 0.12, r * 0.62, r * 0.22 + jawRad * 0.16);
    // Hinged lower jaw opening!
    ctx.quadraticCurveTo(r * 0.88, r * 0.24 + jawRad * 0.34, r * 1.04, r * 0.12 + jawRad * 0.28);
    ctx.lineTo(r * 0.72, r * 0.08);
    ctx.quadraticCurveTo(r * 0.95, r * 0.04, r * 1.18, -r * 0.04);
    ctx.closePath();
  }

  function drawAnchorHammerhead(ctx, x, y, r, t, facing) {
    const rad = posR(r || 38);
    const wag = Math.sin(t * 4.5) * 0.16;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing < 0 ? -1 : 1, 1);

    // Tail & torso
    ctx.beginPath();
    ctx.moveTo(rad * 0.55, 0);
    ctx.quadraticCurveTo(0, -rad * 0.42, -rad * 1.05, -rad * 0.12 + wag * rad);
    ctx.lineTo(-rad * 1.38, -rad * 0.48 + wag * rad);
    ctx.lineTo(-rad * 1.16, wag * rad);
    ctx.lineTo(-rad * 1.32, rad * 0.36 + wag * rad);
    ctx.lineTo(-rad * 1.02, rad * 0.12 + wag * rad);
    ctx.quadraticCurveTo(0, rad * 0.36, rad * 0.55, rad * 0.1);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -rad * 0.45, 0, rad * 0.4);
    g.addColorStop(0, '#6c87a3');
    g.addColorStop(0.6, '#4c6782');
    g.addColorStop(1, '#dbe6f0');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = COOL_INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Dorsal fin
    ctx.beginPath();
    ctx.moveTo(rad * 0.08, -rad * 0.28);
    ctx.quadraticCurveTo(-rad * 0.08, -rad * 0.86, -rad * 0.36, -rad * 0.22);
    ctx.closePath();
    ctx.fillStyle = '#536f8a';
    ctx.fill();

    // Hammerhead T-cephalofoil
    rr(ctx, rad * 0.32, -rad * 0.54, rad * 0.44, rad * 1.08, rad * 0.18);
    ctx.fillStyle = '#6c87a3';
    ctx.fill();
    ctx.strokeStyle = COOL_INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    drawPixarEye(ctx, rad * 0.58, -rad * 0.38, rad * 0.14, rad * 0.14, '#ffe47a', '#a66b00', 0.2, 0, 'happy', false);
    drawPixarEye(ctx, rad * 0.58, rad * 0.38, rad * 0.14, rad * 0.14, '#ffe47a', '#a66b00', 0.2, 0, 'happy', false);
    ctx.beginPath();
    ctx.arc(rad * 0.58, rad * 0.04, rad * 0.18, 0.2, 1.9);
    ctx.strokeStyle = 'rgba(20, 35, 55, 0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawChumMako(ctx, x, y, r, t, facing) {
    const rad = posR(r || 36);
    const wag = Math.sin(t * 5.2 + 1.3) * 0.16;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing < 0 ? -1 : 1, 1);

    // Sleek mako body
    ctx.beginPath();
    ctx.moveTo(rad * 1.05, 0);
    ctx.quadraticCurveTo(rad * 0.3, -rad * 0.48, -rad * 0.92, -rad * 0.10 + wag * rad);
    ctx.lineTo(-rad * 1.32, -rad * 0.48 + wag * rad);
    ctx.lineTo(-rad * 1.08, wag * rad);
    ctx.lineTo(-rad * 1.28, rad * 0.42 + wag * rad);
    ctx.lineTo(-rad * 0.90, rad * 0.10 + wag * rad);
    ctx.quadraticCurveTo(rad * 0.3, rad * 0.44, rad * 1.05, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -rad * 0.45, 0, rad * 0.42);
    g.addColorStop(0, '#4f7ca8');
    g.addColorStop(0.55, '#37618a');
    g.addColorStop(1, '#e6eff7');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = COOL_INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Dorsal fin
    ctx.beginPath();
    ctx.moveTo(rad * 0.12, -rad * 0.3);
    ctx.quadraticCurveTo(-rad * 0.04, -rad * 0.84, -rad * 0.32, -rad * 0.24);
    ctx.closePath();
    ctx.fillStyle = '#3f6b96';
    ctx.fill();

    drawPixarEye(ctx, rad * 0.56, -rad * 0.12, rad * 0.15, rad * 0.16, '#9ce8ff', '#1b5f9e', 0.25, 0, 'happy', false);
    // Friendly toothy grin
    ctx.beginPath();
    ctx.arc(rad * 0.66, rad * 0.1, rad * 0.22, 0.1, 1.6);
    ctx.strokeStyle = 'rgba(20, 35, 55, 0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawSharkThoughtBubble(ctx, x, y, t) {
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 3) * 4);
    // Trail dots
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    safeArc(ctx, -28, 36, 5, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    safeArc(ctx, -16, 24, 8, 0, TAU);
    ctx.fill();

    // Thought cloud
    rr(ctx, -18, -32, 108, 52, 24);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(40, 120, 175, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Wordless "🐟 = ❤️" icons inside!
    // Mini orange fish icon
    ctx.save();
    ctx.translate(6, -6);
    ctx.beginPath();
    safeEllipse(ctx, 2, 0, 11, 7.5, 0, 0, TAU);
    ctx.fillStyle = '#ff7426';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(-16, -6);
    ctx.lineTo(-16, 6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    safeArc(ctx, 7, -2, 2, 0, TAU);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    // Drawn "=" bars (no text!)
    ctx.fillStyle = '#3d6385';
    rr(ctx, 28, -11, 14, 3.5, 1.5);
    ctx.fill();
    rr(ctx, 28, -4, 14, 3.5, 1.5);
    ctx.fill();

    // Heart icon
    drawHeart(ctx, 64, -3, 13, '#ff4d88');
    ctx.restore();
  }

  function drawBruceAndPals(ctx, shark, L, t) {
    // Background Anchor & Chum near wreck/chase
    const anchorX = Number.isFinite(shark.anchorX) ? shark.anchorX : shark.x - 160;
    const anchorY = Number.isFinite(shark.anchorY) ? shark.anchorY : shark.y - 95;
    const chumX = Number.isFinite(shark.chumX) ? shark.chumX : shark.x - 210;
    const chumY = Number.isFinite(shark.chumY) ? shark.chumY : shark.y + 75;

    drawAnchorHammerhead(ctx, anchorX, anchorY + Math.sin(t * 2.1) * 7, 36, t, 1);
    drawChumMako(ctx, chumX, chumY + Math.cos(t * 2.4) * 7, 34, t, 1);

    if (shark.stunTimer > 0) {
      drawSharkThoughtBubble(ctx, anchorX + 24, anchorY - 54, t);
    }

    if (shark.state === 'waiting') {
      return;
    }

    const r = 125; // HUGE articulated Bruce (~290px long!)
    const isBonked = shark.state === 'bonked';
    const isStunned = shark.stunTimer > 0;
    const isWindup = shark.state === 'windup';
    const wagSpeed = isBonked ? 11 : (isWindup ? 9 : 6.5);
    const tailBend = Math.sin(t * wagSpeed) * r * (isBonked ? 0.24 : 0.16);
    const jawOpen = clamp(
      isWindup ? Math.max(0.75, shark.jawOpen || 0.8) : (isBonked || isStunned ? 0.12 : (shark.jawOpen ?? 0.35)),
      0,
      1.1
    );
    const jawRad = jawOpen * r * 0.72;

    const archX = L && L.sharkScript && Number.isFinite(L.sharkScript.archX) ? L.sharkScript.archX : shark.x;
    const bx = isBonked ? Math.min(shark.x, archX - r * 1.05) : shark.x;
    const by = shark.y;

    ctx.save();
    ctx.translate(bx, by);
    if (shark.facing === -1) ctx.scale(-1, 1);
    if (shark.angle && !isBonked) ctx.rotate(shark.angle);

    // Towering dorsal fin
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(r * 0.12, -r * 0.42);
    ctx.bezierCurveTo(r * 0.04, -r * 1.12, -r * 0.32, -r * 1.06, -r * 0.36, -r * 0.34);
    ctx.closePath();
    const dfg = ctx.createLinearGradient(0, -r * 1.1, 0, -r * 0.34);
    dfg.addColorStop(0, '#5a7e9e');
    dfg.addColorStop(1, '#314c66');
    ctx.fillStyle = dfg;
    ctx.fill();
    ctx.strokeStyle = COOL_INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // Far pectoral fin
    ctx.save();
    ctx.translate(r * 0.28, r * 0.28);
    ctx.rotate(0.45 + Math.sin(t * 4) * 0.1);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-r * 0.24, r * 0.56, -r * 0.48, r * 0.34);
    ctx.closePath();
    ctx.fillStyle = '#2d4761';
    ctx.fill();
    ctx.restore();

    // 3-segment thrashing crescent caudal fin
    ctx.save();
    ctx.translate(-r * 1.10, tailBend);
    ctx.rotate(Math.sin(t * wagSpeed + 0.5) * 0.22);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.10);
    ctx.bezierCurveTo(-r * 0.24, -r * 0.54, -r * 0.62, -r * 0.72, -r * 0.66, -r * 0.68);
    ctx.quadraticCurveTo(-r * 0.36, -r * 0.08, -r * 0.30, 0);
    ctx.quadraticCurveTo(-r * 0.36, r * 0.10, -r * 0.56, r * 0.54);
    ctx.bezierCurveTo(-r * 0.52, r * 0.58, -r * 0.20, r * 0.40, 0, r * 0.10);
    ctx.closePath();
    ctx.fillStyle = '#35526e';
    ctx.fill();
    ctx.strokeStyle = COOL_INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Bruce's main counter-shaded torso
    const bbg = ctx.createLinearGradient(0, -r * 0.6, 0, r * 0.55);
    bbg.addColorStop(0, '#5b7c99');
    bbg.addColorStop(0.55, '#34506b');
    bbg.addColorStop(1, '#1e3246');
    traceBruceBody(ctx, r, tailBend, jawRad);
    ctx.fillStyle = bbg;
    ctx.fill();

    // Clip to body for cream belly, water caustics, rosy maw & gleaming teeth
    ctx.save();
    traceBruceBody(ctx, r, tailBend, jawRad);
    ctx.clip();

    // Pale cream belly
    ctx.beginPath();
    ctx.moveTo(r * 1.1, r * 0.08);
    ctx.bezierCurveTo(r * 0.45, r * 0.08, -r * 0.2, r * 0.08 + tailBend * 0.25, -r * 1.15, r * 0.02 + tailBend);
    ctx.lineTo(-r * 1.15, r * 0.55 + tailBend);
    ctx.lineTo(r * 1.2, r * 0.75);
    ctx.closePath();
    const cbg = ctx.createLinearGradient(0, 0, 0, r * 0.5);
    cbg.addColorStop(0, '#eef4f8');
    cbg.addColorStop(1, '#cddbe6');
    ctx.fillStyle = cbg;
    ctx.fill();

    // Subtle water caustic dapples on his back
    ctx.strokeStyle = 'rgba(150, 224, 255, 0.20)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const cx = r * (0.48 - i * 0.34);
      const cy = -r * (0.28 - (i % 2) * 0.08) + Math.sin(t * 3 + i) * 3;
      ctx.beginPath();
      ctx.arc(cx, cy, posR(r * 0.14), 0.3, 2.3);
      ctx.stroke();
    }

    // Rosy coral maw inside open jaws + rows of gleaming teeth
    if (jawOpen > 0.06) {
      ctx.beginPath();
      ctx.moveTo(r * 0.66, r * 0.06);
      ctx.lineTo(r * 1.12, -r * 0.01);
      ctx.lineTo(r * 1.04, r * 0.16 + jawRad * 0.26);
      ctx.closePath();
      ctx.fillStyle = '#b8405a';
      ctx.fill();

      // Upper & lower teeth
      ctx.fillStyle = '#fcfdff';
      for (let i = 0; i < 5; i++) {
        const tx = r * (0.72 + i * 0.075);
        ctx.beginPath();
        ctx.moveTo(tx - 5, r * 0.04);
        ctx.lineTo(tx, r * 0.14);
        ctx.lineTo(tx + 5, r * 0.03);
        ctx.closePath();
        ctx.fill();

        const ly = r * 0.14 + jawRad * 0.21;
        ctx.beginPath();
        ctx.moveTo(tx - 4.5, ly + 4);
        ctx.lineTo(tx, ly - 6);
        ctx.lineTo(tx + 4.5, ly + 4);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore(); // end Bruce body clip

    // Re-trace Bruce outline after restore()
    traceBruceBody(ctx, r, tailBend, jawRad);
    ctx.strokeStyle = COOL_INK;
    ctx.lineWidth = 2;
    ctx.stroke();

    // 4 curved gill slits
    ctx.save();
    ctx.strokeStyle = 'rgba(20, 38, 58, 0.55)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (let g = 0; g < 4; g++) {
      const gx = r * (0.36 - g * 0.075);
      ctx.beginPath();
      ctx.arc(gx, 0, posR(r * 0.18), -0.45, 0.55);
      ctx.stroke();
    }
    ctx.restore();

    // Snout battle-character scars
    ctx.save();
    ctx.strokeStyle = 'rgba(220, 232, 245, 0.45)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r * 0.86, -r * 0.18);
    ctx.lineTo(r * 0.96, -r * 0.10);
    ctx.moveTo(r * 0.90, -r * 0.22);
    ctx.lineTo(r * 0.99, -r * 0.15);
    ctx.stroke();
    ctx.restore();

    // Expressive Bruce eyes & brow
    const eyeX = r * 0.72;
    const eyeY = -r * 0.18;
    drawPixarEye(ctx, eyeX, eyeY, r * 0.11, r * 0.12, '#ffe066', '#8f5200', 0.35, 0, isBonked ? 'celebrate' : 'happy', false);

    if (isWindup) {
      // Intense angled warning brow
      ctx.save();
      ctx.strokeStyle = 'rgba(20, 32, 48, 0.88)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(eyeX - r * 0.12, eyeY - r * 0.18);
      ctx.lineTo(eyeX + r * 0.14, eyeY - r * 0.08);
      ctx.stroke();
      ctx.restore();
    }

    // Near pectoral fin (covers snout sheepishly when stunned!)
    ctx.save();
    if (isStunned) {
      ctx.translate(r * 0.64, r * 0.12);
      ctx.rotate(-0.95);
    } else {
      ctx.translate(r * 0.26, r * 0.26);
      ctx.rotate(0.28 + Math.sin(t * 4) * 0.12);
    }
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-r * 0.18, r * 0.62, -r * 0.52, r * 0.38);
    ctx.closePath();
    ctx.fillStyle = '#3f5f7d';
    ctx.fill();
    ctx.strokeStyle = COOL_INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // Rosy blush & goofy grin / spinning stars for stunned & bonked states
    if (isStunned || isBonked) {
      ctx.beginPath();
      safeEllipse(ctx, r * 0.76, r * 0.02, r * 0.13, r * 0.075, 0, 0, TAU);
      ctx.fillStyle = 'rgba(255, 118, 152, 0.58)';
      ctx.fill();
    }

    if (isBonked) {
      // Goofy happy grin
      ctx.save();
      ctx.beginPath();
      ctx.arc(r * 0.86, r * 0.04, r * 0.14, 0.2, 1.8);
      ctx.strokeStyle = 'rgba(20, 32, 48, 0.78)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.stroke();
      // Orbiting golden stars around Bruce's head
      for (let s = 0; s < 3; s++) {
        const a = t * 4.2 + (s * TAU) / 3;
        drawStar(ctx, r * 0.74 + Math.cos(a) * 44, -r * 0.48 + Math.sin(a) * 14, 11, t * 3 + s, '#ffe55c');
      }
      ctx.restore();
    }

    ctx.restore();
  }

  // ==================== Supporting Cast Characters ====================
  function drawMrRay(ctx, x, y, span, t, glowing) {
    const half = posR((span || 220) * 0.5);
    const flap = Math.sin(t * 2.4) * half * 0.18;
    const hover = Math.sin(t * 1.8) * 7;

    ctx.save();
    ctx.translate(x, y + hover);

    if (glowing) {
      const gg = safeRadial(ctx, 0, 0, half * 0.2, 0, 0, half * 1.35);
      gg.addColorStop(0, 'rgba(130, 244, 255, 0.42)');
      gg.addColorStop(1, 'rgba(130, 244, 255, 0)');
      ctx.beginPath();
      safeArc(ctx, 0, 0, half * 1.35, 0, TAU);
      ctx.fillStyle = gg;
      ctx.fill();
    }

    // Long slender whip tail
    ctx.beginPath();
    ctx.moveTo(-half * 0.5, half * 0.12);
    ctx.bezierCurveTo(-half * 0.9, half * 0.24, -half * 1.15, half * 0.08 + flap * 0.5, -half * 1.38, half * 0.2 + flap);
    ctx.strokeStyle = '#1f426e';
    ctx.lineWidth = Math.max(3, half * 0.055);
    ctx.lineCap = 'round';
    ctx.stroke();

    // Sweeping spotted eagle-ray wings
    function traceRay() {
      ctx.beginPath();
      ctx.moveTo(half * 0.48, -half * 0.06);
      ctx.bezierCurveTo(half * 0.24, -half * 0.44, -half * 0.22, -half * 0.95 + flap, -half * 0.72, -half * 0.76 + flap);
      ctx.bezierCurveTo(-half * 0.42, -half * 0.25, -half * 0.46, 0, -half * 0.54, half * 0.18);
      ctx.bezierCurveTo(-half * 0.22, half * 0.65 - flap * 0.6, half * 0.34, half * 0.55 - flap * 0.5, half * 0.68, half * 0.14);
      ctx.quadraticCurveTo(half * 0.64, -half * 0.02, half * 0.48, -half * 0.06);
      ctx.closePath();
    }

    const mg = ctx.createLinearGradient(0, -half * 0.85, 0, half * 0.6);
    mg.addColorStop(0, '#366ea6');
    mg.addColorStop(0.58, '#234a78');
    mg.addColorStop(1, '#dcebf7');
    traceRay();
    ctx.fillStyle = mg;
    ctx.fill();

    // Clip cream spots onto Mr. Ray's back
    ctx.save();
    traceRay();
    ctx.clip();
    const spots = [
      [-0.22, -0.34, 0.075], [-0.42, -0.46, 0.065], [-0.08, -0.22, 0.06],
      [-0.32, -0.18, 0.07], [-0.48, -0.28, 0.055], [0.06, -0.14, 0.055]
    ];
    ctx.fillStyle = 'rgba(235, 247, 255, 0.72)';
    for (let i = 0; i < spots.length; i++) {
      ctx.beginPath();
      safeArc(ctx, spots[i][0] * half, spots[i][1] * half + flap * 0.35, spots[i][2] * half, 0, TAU);
      ctx.fill();
    }
    // Pale smiling underside
    ctx.beginPath();
    safeEllipse(ctx, half * 0.28, half * 0.22, half * 0.38, half * 0.24, 0.15, 0, TAU);
    ctx.fillStyle = '#eff6fc';
    ctx.fill();
    ctx.restore();

    traceRay();
    ctx.strokeStyle = COOL_INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    drawPixarEye(ctx, half * 0.44, -half * 0.02, half * 0.095, half * 0.105, '#ffe066', '#945b00', 0.25, 0, 'happy', false);
    ctx.beginPath();
    ctx.arc(half * 0.44, half * 0.16, half * 0.14, 0.15, 1.75);
    ctx.strokeStyle = 'rgba(24, 48, 82, 0.78)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  function drawNigelPelican(ctx, x, y, r, t) {
    const rad = posR(r || 48);
    const bob = Math.sin(t * 2.3) * 5;
    const flap = Math.sin(t * 4.2) * 0.18;

    ctx.save();
    ctx.translate(x, y + bob);

    // Plump white feather body
    const bg = safeRadial(ctx, -rad * 0.15, -rad * 0.15, rad * 0.1, 0, 0, rad);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.75, '#eef3f8');
    bg.addColorStop(1, '#c8d6e3');
    ctx.beginPath();
    safeEllipse(ctx, -rad * 0.12, rad * 0.16, rad * 0.72, rad * 0.58, -0.1, 0, TAU);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = COOL_INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Grey-brown cheering wing
    ctx.save();
    ctx.translate(-rad * 0.22, rad * 0.10);
    ctx.rotate(-0.35 + flap);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-rad * 0.55, -rad * 0.28, -rad * 0.78, rad * 0.34, -rad * 0.1, rad * 0.38);
    ctx.closePath();
    ctx.fillStyle = '#8b7b70';
    ctx.fill();
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();

    // Head & feathery crest
    ctx.beginPath();
    safeArc(ctx, rad * 0.28, -rad * 0.32, rad * 0.32, 0, TAU);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = COOL_INK;
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Big orange pelican pouch & beak
    const pg = ctx.createLinearGradient(rad * 0.4, -rad * 0.38, rad * 0.9, rad * 0.22);
    pg.addColorStop(0, '#ffb84d');
    pg.addColorStop(0.6, '#ff8524');
    pg.addColorStop(1, '#d95614');
    ctx.beginPath();
    ctx.moveTo(rad * 0.44, -rad * 0.38);
    ctx.lineTo(rad * 1.24, -rad * 0.18);
    ctx.quadraticCurveTo(rad * 1.12, rad * 0.26, rad * 0.42, rad * 0.08);
    ctx.closePath();
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    drawPixarEye(ctx, rad * 0.34, -rad * 0.36, rad * 0.11, rad * 0.12, '#ffe066', '#663a00', 0.25, 0, 'happy', false);
    ctx.restore();
  }

  function drawGillIdol(ctx, x, y, r, t) {
    const rad = posR(r || 36);
    const wave = Math.sin(t * 5.2) * 0.25;
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 2.6) * 4);

    // Tall sweeping Moorish-Idol dorsal streamer
    ctx.beginPath();
    ctx.moveTo(rad * 0.05, -rad * 0.72);
    ctx.bezierCurveTo(-rad * 0.35, -rad * 1.65, -rad * 0.95, -rad * 1.45 + wave * 18, -rad * 1.28, -rad * 1.05 + wave * 24);
    ctx.lineTo(-rad * 0.28, -rad * 0.56);
    ctx.closePath();
    ctx.fillStyle = '#fff9eb';
    ctx.fill();
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.3;
    ctx.stroke();

    function traceGill() {
      ctx.beginPath();
      ctx.moveTo(rad * 1.06, rad * 0.04);
      ctx.quadraticCurveTo(rad * 0.62, -rad * 0.26, rad * 0.16, -rad * 0.84);
      ctx.bezierCurveTo(-rad * 0.48, -rad * 0.74, -rad * 0.76, -rad * 0.18, -rad * 0.82, 0);
      ctx.bezierCurveTo(-rad * 0.76, rad * 0.38, -rad * 0.24, rad * 0.84, rad * 0.24, rad * 0.68);
      ctx.quadraticCurveTo(rad * 0.64, rad * 0.28, rad * 1.06, rad * 0.04);
      ctx.closePath();
    }

    // Black tail
    ctx.beginPath();
    ctx.moveTo(-rad * 0.78, -rad * 0.1);
    ctx.lineTo(-rad * 1.22, -rad * 0.42);
    ctx.lineTo(-rad * 1.12, 0);
    ctx.lineTo(-rad * 1.22, rad * 0.42);
    ctx.lineTo(-rad * 0.78, rad * 0.1);
    ctx.closePath();
    ctx.fillStyle = '#242228';
    ctx.fill();

    traceGill();
    ctx.fillStyle = '#fff8e8';
    ctx.fill();

    ctx.save();
    traceGill();
    ctx.clip();
    // Bold vertical dark charcoal & golden-yellow bands
    ctx.fillStyle = '#25232b';
    ctx.fillRect(rad * 0.02, -rad, rad * 0.34, rad * 2);
    ctx.fillRect(-rad * 0.68, -rad, rad * 0.34, rad * 2);
    ctx.fillStyle = '#ffd038';
    ctx.fillRect(-rad * 0.34, -rad, rad * 0.36, rad * 2);
    // Orange snout saddle
    ctx.fillStyle = '#ff7b24';
    ctx.fillRect(rad * 0.68, -rad * 0.25, rad * 0.3, rad * 0.3);
    ctx.restore();

    traceGill();
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    drawPixarEye(ctx, rad * 0.32, -rad * 0.18, rad * 0.16, rad * 0.17, '#ffe066', '#6e3d00', 0.2, 0, 'happy', false);
    // Waving fin
    ctx.save();
    ctx.translate(rad * 0.1, rad * 0.18);
    ctx.rotate(-0.4 + wave);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-rad * 0.28, rad * 0.35, -rad * 0.05, rad * 0.42);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 218, 95, 0.88)';
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function drawPearlOctopus(ctx, x, y, r, t, mood) {
    const rad = posR(r || 28);
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 3.5) * 3);

    // Wavy cute tentacles
    for (let i = -2; i <= 2; i++) {
      const wag = Math.sin(t * 6 + i * 0.9) * rad * 0.18;
      ctx.beginPath();
      ctx.moveTo(i * rad * 0.22, rad * 0.28);
      ctx.quadraticCurveTo(i * rad * 0.32 + wag, rad * 0.72, i * rad * 0.38 - wag * 0.5, rad * 0.92);
      ctx.strokeStyle = '#ff7eb6';
      ctx.lineWidth = Math.max(4, rad * 0.22);
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    const dg = safeRadial(ctx, -rad * 0.2, -rad * 0.25, rad * 0.1, 0, 0, rad * 0.85);
    dg.addColorStop(0, '#ffc2e0');
    dg.addColorStop(0.65, '#ff7bb8');
    dg.addColorStop(1, '#d63e85');
    ctx.beginPath();
    safeEllipse(ctx, 0, -rad * 0.05, rad * 0.72, rad * 0.65, 0, 0, TAU);
    ctx.fillStyle = dg;
    ctx.fill();
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    drawPixarEye(ctx, -rad * 0.22, -rad * 0.06, rad * 0.16, rad * 0.18, '#a06bff', '#461e99', 0.1, 0, mood || 'happy', false);
    drawPixarEye(ctx, rad * 0.22, -rad * 0.06, rad * 0.16, rad * 0.18, '#a06bff', '#461e99', 0.1, 0, mood || 'happy', false);
    ctx.beginPath();
    ctx.arc(0, rad * 0.12, rad * 0.14, 0.2, Math.PI - 0.2);
    ctx.strokeStyle = 'rgba(95, 18, 52, 0.8)';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  function drawTadButterfly(ctx, x, y, r, t, facing, mood) {
    const rad = posR(r || 26);
    const wag = Math.sin(t * 8) * rad * 0.12;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing < 0 ? -1 : 1, 1);

    // Tail
    ctx.beginPath();
    ctx.moveTo(-rad * 0.65, 0);
    ctx.lineTo(-rad * 1.12, -rad * 0.34 + wag);
    ctx.lineTo(-rad * 1.12, rad * 0.34 + wag);
    ctx.closePath();
    ctx.fillStyle = '#ffe55c';
    ctx.fill();

    // Rounded butterflyfish body
    ctx.beginPath();
    ctx.moveTo(rad * 1.05, rad * 0.08);
    ctx.quadraticCurveTo(rad * 0.45, -rad * 0.78, -rad * 0.72, -rad * 0.26);
    ctx.lineTo(-rad * 0.72, rad * 0.32);
    ctx.quadraticCurveTo(rad * 0.45, rad * 0.82, rad * 1.05, rad * 0.08);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -rad * 0.7, 0, rad * 0.7);
    g.addColorStop(0, '#fff7d1');
    g.addColorStop(0.45, '#ffd43b');
    g.addColorStop(1, '#f59f00');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Cute vertical dark mask stripe
    ctx.beginPath();
    ctx.moveTo(rad * 0.42, -rad * 0.45);
    ctx.lineTo(rad * 0.22, rad * 0.46);
    ctx.strokeStyle = 'rgba(42, 30, 12, 0.72)';
    ctx.lineWidth = rad * 0.16;
    ctx.lineCap = 'round';
    ctx.stroke();

    drawPixarEye(ctx, rad * 0.36, -rad * 0.10, rad * 0.17, rad * 0.18, '#ffd454', '#7a4500', 0.2, 0, mood || 'happy', false);
    ctx.beginPath();
    ctx.arc(rad * 0.68, rad * 0.12, rad * 0.14, 0.2, 1.8);
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  function drawSheldonSeahorse(ctx, x, y, r, t, mood) {
    const rad = posR(r || 26);
    const bob = Math.sin(t * 4) * 3;
    ctx.save();
    ctx.translate(x, y + bob);

    // Curled tail + upright body
    const g = ctx.createLinearGradient(0, -rad * 0.85, 0, rad * 0.9);
    g.addColorStop(0, '#ffdf6b');
    g.addColorStop(0.55, '#f7a531');
    g.addColorStop(1, '#d96814');

    ctx.beginPath();
    ctx.moveTo(rad * 0.56, -rad * 0.35);
    ctx.lineTo(rad * 0.18, -rad * 0.46);
    ctx.bezierCurveTo(rad * 0.12, -rad * 0.85, -rad * 0.38, -rad * 0.82, -rad * 0.34, -rad * 0.32);
    ctx.bezierCurveTo(-rad * 0.45, rad * 0.08, -rad * 0.36, rad * 0.58, -rad * 0.04, rad * 0.84);
    ctx.bezierCurveTo(rad * 0.32, rad * 0.98, rad * 0.46, rad * 0.55, rad * 0.18, rad * 0.48);
    ctx.bezierCurveTo(-rad * 0.02, rad * 0.44, rad * 0.24, rad * 0.15, rad * 0.18, -rad * 0.18);
    ctx.lineTo(rad * 0.56, -rad * 0.22);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Fluttering tiny dorsal fin
    ctx.beginPath();
    ctx.moveTo(-rad * 0.34, -rad * 0.15);
    ctx.quadraticCurveTo(-rad * 0.68 - Math.sin(t * 12) * 3, 0, -rad * 0.32, rad * 0.22);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 232, 148, 0.85)';
    ctx.fill();

    drawPixarEye(ctx, rad * 0.02, -rad * 0.44, rad * 0.16, rad * 0.17, '#a8ff78', '#2a7d14', 0.2, 0, mood || 'happy', false);
    ctx.restore();
  }

  function drawSquishyJelly(ctx, x, y, r, t) {
    const rad = posR(r || 26);
    const pulse = Math.sin(t * 4.5) * 0.08;
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 3) * 4);
    ctx.scale(1 + pulse, 1 - pulse);

    // Glowing tentacles
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * rad * 0.22, rad * 0.1);
      ctx.bezierCurveTo(
        i * rad * 0.26 + Math.sin(t * 5 + i) * 5,
        rad * 0.48,
        i * rad * 0.20 - Math.sin(t * 5 + i) * 5,
        rad * 0.75,
        i * rad * 0.24,
        rad * 0.98
      );
      ctx.strokeStyle = 'rgba(255, 130, 210, 0.78)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    const jg = safeRadial(ctx, -rad * 0.18, -rad * 0.24, rad * 0.08, 0, 0, rad * 0.85);
    jg.addColorStop(0, '#ffd4f2');
    jg.addColorStop(0.55, '#ff6ec7');
    jg.addColorStop(1, 'rgba(205, 42, 152, 0.88)');
    ctx.beginPath();
    ctx.arc(0, rad * 0.05, posR(rad * 0.68), Math.PI, 0);
    ctx.quadraticCurveTo(rad * 0.68, rad * 0.22, 0, rad * 0.18);
    ctx.quadraticCurveTo(-rad * 0.68, rad * 0.22, -rad * 0.68, rad * 0.05);
    ctx.closePath();
    ctx.fillStyle = jg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 220, 245, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    drawPixarEye(ctx, -rad * 0.2, -rad * 0.14, rad * 0.13, rad * 0.15, '#99e6ff', '#1b64b5', 0, 0, 'happy', false);
    drawPixarEye(ctx, rad * 0.2, -rad * 0.14, rad * 0.13, rad * 0.15, '#99e6ff', '#1b64b5', 0, 0, 'happy', false);
    ctx.restore();
  }

  function drawMoonfish(ctx, x, y, r, t) {
    const rad = posR(r || 26);
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 3.8) * 3);

    // Silvery-aqua diamond schooling fish
    const g = ctx.createLinearGradient(0, -rad * 0.8, 0, rad * 0.8);
    g.addColorStop(0, '#d8f6ff');
    g.addColorStop(0.5, '#72d2f0');
    g.addColorStop(1, '#3196c4');
    ctx.beginPath();
    ctx.moveTo(rad * 0.82, 0);
    ctx.lineTo(0, -rad * 0.85);
    ctx.lineTo(-rad * 0.76, 0);
    ctx.lineTo(-rad * 1.12, -rad * 0.34);
    ctx.lineTo(-rad * 1.0, 0);
    ctx.lineTo(-rad * 1.12, rad * 0.34);
    ctx.lineTo(-rad * 0.76, 0);
    ctx.lineTo(0, rad * 0.85);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = COOL_INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    drawPixarEye(ctx, rad * 0.28, -rad * 0.08, rad * 0.18, rad * 0.19, '#a6ffe0', '#167a63', 0.2, 0, 'happy', false);
    ctx.beginPath();
    ctx.arc(rad * 0.48, rad * 0.15, rad * 0.14, 0.2, 1.7);
    ctx.strokeStyle = COOL_INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  function drawGoggles(ctx, x, y, r, t, glowing) {
    const rad = posR(r || 30);
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 2.8) * 3);

    if (glowing) {
      const gg = safeRadial(ctx, 0, 0, rad * 0.2, 0, 0, rad * 1.7);
      gg.addColorStop(0, 'rgba(130, 248, 255, 0.55)');
      gg.addColorStop(1, 'rgba(130, 248, 255, 0)');
      ctx.beginPath();
      safeArc(ctx, 0, 0, rad * 1.7, 0, TAU);
      ctx.fillStyle = gg;
      ctx.fill();
    }

    // Strap loop
    ctx.beginPath();
    safeEllipse(ctx, 0, -rad * 0.1, rad * 1.05, rad * 0.55, 0, Math.PI, TAU);
    ctx.strokeStyle = '#1f5382';
    ctx.lineWidth = Math.max(4, rad * 0.16);
    ctx.stroke();

    // Diver mask rubber rim
    rr(ctx, -rad * 0.88, -rad * 0.42, rad * 1.76, rad * 0.94, rad * 0.34);
    ctx.fillStyle = '#2573b5';
    ctx.fill();
    ctx.strokeStyle = COOL_INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Glossy cyan glass pane
    const lg = ctx.createLinearGradient(-rad * 0.6, -rad * 0.3, rad * 0.6, rad * 0.4);
    lg.addColorStop(0, '#d6fbff');
    lg.addColorStop(0.5, '#7de5ff');
    lg.addColorStop(1, '#31a8d8');
    rr(ctx, -rad * 0.72, -rad * 0.28, rad * 1.44, rad * 0.62, rad * 0.24);
    ctx.fillStyle = lg;
    ctx.fill();

    // Diagonal shine bar
    ctx.beginPath();
    ctx.moveTo(-rad * 0.42, -rad * 0.22);
    ctx.lineTo(-rad * 0.12, -rad * 0.22);
    ctx.lineTo(-rad * 0.38, rad * 0.28);
    ctx.lineTo(-rad * 0.62, rad * 0.28);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fill();
    ctx.restore();
  }

  function drawSeaTurtle(ctx, opts) {
    const r = posR(opts.r || 68);
    const t = opts.t || 0;
    const facing = opts.facing < 0 ? -1 : 1;
    const squash = clamp(opts.squash || 0, -0.45, 0.45);
    const phase = opts.phase || 0;
    const isCrush = opts.isCrush !== undefined ? !!opts.isCrush : !opts.isBaby;
    const paddle = Math.sin(t * (opts.isBaby ? 7.2 : 4.2) + phase);
    const sx = Math.max(0.5, 1 + squash * 0.24);
    const sy = Math.max(0.5, 1 - squash * 0.22);
    const shellCol1 = opts.shell1 || (isCrush ? '#6ccf63' : '#7ae582');
    const shellCol2 = opts.shell2 || (isCrush ? '#2d7a3e' : '#259c6c');
    const skinCol = opts.skin || (isCrush ? '#82b86e' : '#9be88e');

    ctx.save();
    ctx.translate(opts.x, opts.y);
    ctx.scale(facing * sx, sy);
    if (opts.spin) ctx.rotate(opts.spin);

    // Back flipper
    ctx.save();
    ctx.translate(-r * 0.56, r * 0.26);
    ctx.rotate(0.25 - paddle * 0.22);
    ctx.beginPath();
    safeEllipse(ctx, -r * 0.18, r * 0.08, r * 0.26, r * 0.12, -0.3, 0, TAU);
    ctx.fillStyle = '#5e9150';
    ctx.fill();
    ctx.restore();

    // Cute turtle tail
    ctx.beginPath();
    ctx.moveTo(-r * 0.72, r * 0.06);
    ctx.lineTo(-r * 0.92, r * 0.14);
    ctx.lineTo(-r * 0.72, r * 0.2);
    ctx.closePath();
    ctx.fillStyle = skinCol;
    ctx.fill();

    // Far front flipper
    ctx.save();
    ctx.translate(r * 0.34, r * 0.18);
    ctx.rotate(-0.15 - paddle * 0.35);
    ctx.beginPath();
    safeEllipse(ctx, r * 0.12, r * 0.28, r * 0.16, r * 0.38, 0.35, 0, TAU);
    ctx.fillStyle = '#5e9150';
    ctx.fill();
    ctx.restore();

    // Head
    ctx.save();
    ctx.translate(r * 0.84, -r * 0.08);
    const hg = safeRadial(ctx, r * 0.06, -r * 0.06, r * 0.04, 0, 0, r * 0.32);
    hg.addColorStop(0, skinCol);
    hg.addColorStop(1, '#588c4b');
    ctx.beginPath();
    safeEllipse(ctx, 0, 0, r * 0.32, r * 0.25, -0.08, 0, TAU);
    ctx.fillStyle = hg;
    ctx.fill();
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    drawPixarEye(
      ctx,
      r * 0.08,
      -r * 0.06,
      r * 0.11,
      r * 0.12,
      '#ffdd66',
      '#784700',
      0.2,
      0,
      isCrush ? 'chill' : 'happy',
      false
    );

    // Laid-back surfer grin
    ctx.beginPath();
    ctx.arc(r * 0.14, r * 0.05, r * 0.13, 0.1, 1.65);
    ctx.strokeStyle = 'rgba(28, 48, 22, 0.8)';
    ctx.lineWidth = Math.max(1.6, r * 0.032);
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();

    // Rich patterned scute shell
    function traceShell() {
      ctx.beginPath();
      ctx.arc(0, r * 0.12, posR(r * 0.76), Math.PI, 0);
      ctx.bezierCurveTo(r * 0.78, r * 0.26, -r * 0.78, r * 0.26, -r * 0.76, r * 0.12);
      ctx.closePath();
    }

    const sg = safeRadial(ctx, -r * 0.18, -r * 0.36, r * 0.08, 0, 0, r * 0.82);
    sg.addColorStop(0, shellCol1);
    sg.addColorStop(0.65, shellCol2);
    sg.addColorStop(1, '#1b4d2b');
    traceShell();
    ctx.fillStyle = sg;
    ctx.fill();

    ctx.save();
    traceShell();
    ctx.clip();
    // Hexagonal scute pattern
    ctx.strokeStyle = 'rgba(218, 255, 175, 0.35)';
    ctx.lineWidth = Math.max(1.5, r * 0.035);
    const scuteX = [-0.34, 0, 0.34];
    for (let i = 0; i < scuteX.length; i++) {
      ctx.beginPath();
      safeEllipse(ctx, scuteX[i] * r, -r * 0.22, r * 0.18, r * 0.16, 0, 0, TAU);
      ctx.stroke();
    }
    // Pale cream rim along bottom of shell
    ctx.fillStyle = '#e8e3b0';
    ctx.fillRect(-r * 0.82, r * 0.08, r * 1.64, r * 0.16);
    ctx.restore();

    // Re-trace shell outline after restore()
    traceShell();
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Near paddling front flipper
    ctx.save();
    ctx.translate(r * 0.28, r * 0.16);
    ctx.rotate(0.2 + paddle * 0.42);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(r * 0.24, r * 0.32, r * 0.08, r * 0.62, -r * 0.16, r * 0.48);
    ctx.bezierCurveTo(-r * 0.26, r * 0.34, -r * 0.12, r * 0.08, 0, 0);
    ctx.closePath();
    ctx.fillStyle = skinCol;
    ctx.fill();
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  function drawBloatPuffer(ctx, p, t) {
    const puff = clamp(p.puff ?? 0, 0, 1);
    const r = posR(lerp(p.baseR || 32, p.puffR || 74, puff));
    const squash = clamp(p.squash || 0, -0.45, 0.45);
    const sx = Math.max(0.5, 1 + squash * 0.26);
    const sy = Math.max(0.5, 1 - squash * 0.24);
    const facing = p.facing < 0 ? -1 : 1;
    const phase = p.phase || 0;

    ctx.save();
    ctx.translate(p.x, p.y + Math.sin(t * 2.5 + phase) * 4);
    ctx.scale(facing * sx, sy);

    // Cute spikes popping out with puff!
    const spikeCount = 14;
    const spikeLen = r * (0.08 + puff * 0.18);
    ctx.fillStyle = '#d4a656';
    for (let i = 0; i < spikeCount; i++) {
      const a = (i * TAU) / spikeCount + Math.sin(t * 2 + i) * 0.03;
      const bx = Math.cos(a) * r * 0.88;
      const by = Math.sin(a) * r * 0.86;
      const tx = Math.cos(a) * (r * 0.94 + spikeLen);
      const ty = Math.sin(a) * (r * 0.92 + spikeLen);
      const px = -Math.sin(a) * r * 0.09;
      const py = Math.cos(a) * r * 0.09;
      ctx.beginPath();
      ctx.moveTo(bx + px, by + py);
      ctx.lineTo(tx, ty);
      ctx.lineTo(bx - px, by - py);
      ctx.closePath();
      ctx.fill();
    }

    // Little tail fin
    ctx.beginPath();
    ctx.moveTo(-r * 0.88, 0);
    ctx.lineTo(-r * 1.18, -r * 0.24);
    ctx.lineTo(-r * 1.18, r * 0.24);
    ctx.closePath();
    ctx.fillStyle = '#e5bc6a';
    ctx.fill();

    // Round body (slightly oval at puff=0, round beachball at puff=1)
    const rx = posR(r * lerp(1.12, 1.0, puff));
    const ry = posR(r * lerp(0.84, 0.98, puff));
    const bg = ctx.createLinearGradient(0, -ry, 0, ry);
    bg.addColorStop(0, '#dfb568');
    bg.addColorStop(0.55, '#f2d99b');
    bg.addColorStop(1, '#fff6df');

    ctx.beginPath();
    safeEllipse(ctx, 0, 0, rx, ry, 0, 0, TAU);
    ctx.fillStyle = bg;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    safeEllipse(ctx, 0, 0, rx, ry, 0, 0, TAU);
    ctx.clip();
    // Warm tan-olive spots on top
    ctx.fillStyle = 'rgba(165, 112, 42, 0.42)';
    const blotches = [[-0.35, -0.45, 0.16], [0.02, -0.52, 0.18], [-0.55, -0.18, 0.14]];
    for (let i = 0; i < blotches.length; i++) {
      ctx.beginPath();
      safeArc(ctx, blotches[i][0] * rx, blotches[i][1] * ry, blotches[i][2] * r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // Re-trace body outline after clip restore
    ctx.beginPath();
    safeEllipse(ctx, 0, 0, rx, ry, 0, 0, TAU);
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Wide surprised Pixar eyes (grow wider with puff!)
    const eyeScale = 1 + puff * 0.35;
    drawPixarEye(
      ctx,
      rx * 0.42,
      -ry * 0.18,
      r * 0.17 * eyeScale,
      r * 0.19 * eyeScale,
      '#ffe575',
      '#8f5500',
      0.2,
      0,
      puff > 0.4 ? 'scared' : 'happy',
      false
    );

    // Puffed rosy cheek & comical "o" mouth
    ctx.beginPath();
    safeArc(ctx, rx * 0.38, ry * 0.14, posR(r * (0.1 + puff * 0.08)), 0, TAU);
    ctx.fillStyle = 'rgba(255, 128, 146, 0.45)';
    ctx.fill();

    if (puff > 0.25) {
      ctx.beginPath();
      safeEllipse(ctx, rx * 0.72, ry * 0.10, r * 0.075, r * 0.095, 0, 0, TAU);
      ctx.fillStyle = '#733018';
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(rx * 0.68, ry * 0.08, r * 0.14, 0.2, 1.8);
      ctx.strokeStyle = EDGE_INK;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // Frantic tiny fluttering side fin
    ctx.save();
    ctx.translate(0, ry * 0.12);
    ctx.rotate(Math.sin(t * (9 + puff * 10) + phase) * 0.45);
    ctx.beginPath();
    safeEllipse(ctx, -r * 0.12, r * 0.08, r * 0.20, r * 0.11, 0.3, 0, TAU);
    ctx.fillStyle = 'rgba(255, 232, 168, 0.85)';
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function drawBubblesTang(ctx, x, y, r, t, mood) {
    const rad = posR(r || 26);
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 4.2) * 3);

    // Canary-yellow wedge tail
    ctx.beginPath();
    ctx.moveTo(-rad * 0.7, 0);
    ctx.lineTo(-rad * 1.18, -rad * 0.38);
    ctx.lineTo(-rad * 1.18, rad * 0.38);
    ctx.closePath();
    ctx.fillStyle = '#ffe53b';
    ctx.fill();

    // Yellow tang silhouette
    const g = ctx.createLinearGradient(0, -rad * 0.75, 0, rad * 0.75);
    g.addColorStop(0, '#fff266');
    g.addColorStop(0.55, '#ffd41f');
    g.addColorStop(1, '#e6a300');
    ctx.beginPath();
    ctx.moveTo(rad * 1.02, rad * 0.05);
    ctx.quadraticCurveTo(rad * 0.42, -rad * 0.78, -rad * 0.72, -rad * 0.24);
    ctx.lineTo(-rad * 0.72, rad * 0.28);
    ctx.quadraticCurveTo(rad * 0.42, rad * 0.80, rad * 1.02, rad * 0.05);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    drawPixarEye(ctx, rad * 0.38, -rad * 0.10, rad * 0.18, rad * 0.19, '#94e8ff', '#1b64b5', 0.2, 0, mood || 'happy', false);
    // Cute "My bubbles!" puckered O-mouth
    ctx.beginPath();
    safeArc(ctx, rad * 0.84, rad * 0.08, rad * 0.08, 0, TAU);
    ctx.fillStyle = '#a64d00';
    ctx.fill();
    ctx.restore();
  }

  function drawPeachStarfish(ctx, x, y, r, t, mood) {
    const rad = posR(r || 26);
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 3.1) * 2.5);
    ctx.rotate(Math.sin(t * 2.4) * 0.08);

    const g = safeRadial(ctx, -rad * 0.15, -rad * 0.2, rad * 0.1, 0, 0, rad * 0.95);
    g.addColorStop(0, '#ffb8d2');
    g.addColorStop(0.65, '#ff77a8');
    g.addColorStop(1, '#d94579');

    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const d = i % 2 === 0 ? rad * 0.96 : rad * 0.46;
      const px = Math.cos(a) * d;
      const py = Math.sin(a) * d;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = EDGE_INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    drawPixarEye(ctx, -rad * 0.16, -rad * 0.06, rad * 0.13, rad * 0.15, '#9ce8ff', '#275eb5', 0, 0, mood || 'happy', false);
    drawPixarEye(ctx, rad * 0.16, -rad * 0.06, rad * 0.13, rad * 0.15, '#9ce8ff', '#275eb5', 0, 0, mood || 'happy', false);
    ctx.beginPath();
    ctx.arc(0, rad * 0.12, rad * 0.13, 0.2, Math.PI - 0.2);
    ctx.strokeStyle = 'rgba(110, 22, 52, 0.8)';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  // ==================== Dispatch Any Character By Kind ====================
  function drawCharacterByKind(ctx, kind, x, y, r, t, mood) {
    const k = kind === 'moonfish_arrow' ? 'moonfish' : kind;
    switch (k) {
      case 'nemo':
        ctx.save();
        ctx.translate(x, y);
        drawClownfish(ctx, { r: r * 0.86, t, facing: 1, mood: mood || 'happy' });
        ctx.restore();
        break;
      case 'marlin':
        ctx.save();
        ctx.translate(x, y);
        drawClownfish(ctx, { r: r * 0.88, t, facing: 1, isMarlin: true, mood: mood || 'happy' });
        ctx.restore();
        break;
      case 'dory':
        drawDory(ctx, { x, y, r: r * 0.88, facing: 1, mood: mood || 'happy' }, t);
        break;
      case 'bruce':
        ctx.save();
        ctx.translate(x - r * 0.2, y);
        // Friendly compact Bruce head/bust for badges
        ctx.scale(r / 120, r / 120);
        drawBruceAndPals(ctx, { state: 'chase', x: 0, y: 0, jawOpen: 0.42, anchorX: -9999, chumX: -9999 }, null, t);
        ctx.restore();
        break;
      case 'mrray':
        drawMrRay(ctx, x, y, r * 2.1, t, false);
        break;
      case 'pearl':
        drawPearlOctopus(ctx, x, y, r, t, mood);
        break;
      case 'tad':
        drawTadButterfly(ctx, x, y, r * 0.92, t, 1, mood);
        break;
      case 'sheldon':
        drawSheldonSeahorse(ctx, x, y, r * 0.92, t, mood);
        break;
      case 'squishy':
        drawSquishyJelly(ctx, x, y, r * 0.95, t);
        break;
      case 'moonfish':
        drawMoonfish(ctx, x, y, r * 0.92, t);
        break;
      case 'goggles':
        drawGoggles(ctx, x, y, r * 0.92, t, false);
        break;
      case 'anchor':
        drawAnchorHammerhead(ctx, x + r * 0.12, y, r * 0.85, t, 1);
        break;
      case 'chum':
        drawChumMako(ctx, x + r * 0.1, y, r * 0.85, t, 1);
        break;
      case 'crush':
        drawSeaTurtle(ctx, { x, y, r: r * 0.95, t, facing: 1, isCrush: true });
        break;
      case 'squirt':
        drawSeaTurtle(ctx, { x, y, r: r * 0.9, t, facing: 1, isBaby: true, shell1: '#9ef066', shell2: '#3aa84b', skin: '#aaf58c' });
        break;
      case 'shelly':
        drawSeaTurtle(ctx, { x, y, r: r * 0.9, t, facing: 1, isBaby: true, shell1: '#7cf2d6', shell2: '#1a9e8f', skin: '#99f7dd' });
        break;
      case 'flip':
        drawSeaTurtle(ctx, { x, y, r: r * 0.9, t, facing: 1, isBaby: true, shell1: '#6fe8b8', shell2: '#1b8a6b', skin: '#8cf2c8' });
        break;
      case 'bubbles':
        drawBubblesTang(ctx, x, y, r * 0.92, t, mood);
        break;
      case 'bloat':
        drawBloatPuffer(ctx, { x, y, baseR: r * 0.8, puffR: r * 0.95, puff: 0.72 }, t);
        break;
      case 'peach':
        drawPeachStarfish(ctx, x, y, r * 0.95, t, mood);
        break;
      case 'gill':
        drawGillIdol(ctx, x, y + r * 0.15, r * 0.84, t);
        break;
      case 'nigel':
        drawNigelPelican(ctx, x - r * 0.15, y + r * 0.08, r * 0.82, t);
        break;
      default:
        drawBubblesTang(ctx, x, y, r * 0.9, t, mood);
        break;
    }
  }

  // ==================== Hiding Spots & Peek-a-Boo Friends ====================
  function normalizeHideKind(hideKind, kind) {
    if (hideKind === 'coral_fan' || hideKind === 'kelp_bush' || hideKind === 'sponge_tube' ||
        hideKind === 'eddy_swirl' || hideKind === 'glass_wave' || hideKind === 'porthole') {
      return hideKind;
    }
    if (hideKind === 'kelp') return 'kelp_bush';
    if (hideKind === 'sponge') return 'sponge_tube';
    if (hideKind === 'eddy') return 'eddy_swirl';
    if (hideKind === 'anemone' || hideKind === 'clam') return 'coral_fan';
    if (kind === 'anchor' || kind === 'chum') return 'porthole';
    if (kind === 'tad') return 'kelp_bush';
    if (kind === 'sheldon') return 'sponge_tube';
    if (kind === 'squirt' || kind === 'shelly' || kind === 'flip') return 'eddy_swirl';
    if (kind === 'peach') return 'glass_wave';
    return 'coral_fan';
  }

  function drawHidingFriend(ctx, f, t) {
    const x = f.x;
    const y = f.y;
    const kind = f.kind || f.id;
    const spot = normalizeHideKind(f.hideKind || f.hideStyle, kind);

    ctx.save();
    ctx.translate(x, y);

    // Soft golden shimmer ring so kids spot the living hide-and-seek secret!
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.4);
    const rg = safeRadial(ctx, 0, 0, 14, 0, 0, 62 + pulse * 8);
    rg.addColorStop(0, 'rgba(255, 240, 145, 0.24)');
    rg.addColorStop(0.7, 'rgba(255, 224, 105, 0.14)');
    rg.addColorStop(1, 'rgba(255, 224, 105, 0)');
    ctx.beginPath();
    safeArc(ctx, 0, 0, 62 + pulse * 8, 0, TAU);
    ctx.fillStyle = rg;
    ctx.fill();

    if (spot === 'coral_fan') {
      // Peek-a-boo character behind swaying purple coral fan
      if (kind === 'pearl') {
        // Two cute pink octopus tentacles peeking out and waving rhythmically!
        for (let i = 0; i < 2; i++) {
          const side = i === 0 ? -1 : 1;
          const wag = Math.sin(t * 4.5 + i * 1.4) * 10;
          ctx.beginPath();
          ctx.moveTo(side * 12, 18);
          ctx.bezierCurveTo(side * 28 + wag, -8, side * 38 - wag, -26, side * 30 + wag * 0.7, -34);
          ctx.strokeStyle = '#ff7eb6';
          ctx.lineWidth = 10;
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.beginPath();
          safeArc(ctx, side * 30 + wag * 0.7, -34, 5.5, 0, TAU);
          ctx.fillStyle = '#ffc2e0';
          ctx.fill();
        }
      } else {
        // Playful peeking buddy behind coral fan
        const peekX = Math.sin(t * 2.5) * 10 + 14;
        ctx.save();
        ctx.globalAlpha = 0.96;
        drawCharacterByKind(ctx, kind, peekX, -12, 22, t, 'happy');
        ctx.restore();
      }

      // Lush swaying purple coral fan in front
      const sway = Math.sin(t * 2.2) * 5;
      for (let b = -2; b <= 2; b++) {
        ctx.beginPath();
        ctx.moveTo(b * 6, 36);
        ctx.quadraticCurveTo(b * 18 + sway * 0.6, 4, b * 24 + sway, -24 + Math.abs(b) * 5);
        ctx.strokeStyle = b % 2 === 0 ? '#9e47c7' : '#c06be8';
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    } else if (spot === 'kelp_bush') {
      // Bright yellow-and-white butterflyfish tail (or friend) wagging behind rustling kelp fronds!
      const wag = Math.sin(t * 6.5) * 9;
      if (kind === 'tad') {
        ctx.save();
        ctx.translate(22, -6 + wag * 0.3);
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.lineTo(18, -14 + wag * 0.5);
        ctx.lineTo(18, 14 + wag * 0.5);
        ctx.closePath();
        ctx.fillStyle = '#ffe55c';
        ctx.fill();
        ctx.strokeStyle = EDGE_INK;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      } else {
        drawCharacterByKind(ctx, kind, 14 + wag * 0.4, -8, 22, t, 'happy');
      }

      // Rustling green kelp fronds
      for (let k = -2; k <= 2; k++) {
        const rustle = Math.sin(t * 3.8 + k * 0.8) * 7;
        ctx.beginPath();
        ctx.moveTo(k * 9, 40);
        ctx.bezierCurveTo(k * 13 + rustle, 12, k * 8 - rustle, -16, k * 11 + rustle * 0.8, -36 + Math.abs(k) * 5);
        ctx.strokeStyle = k % 2 === 0 ? '#2fa85b' : '#4cd17d';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    } else if (spot === 'sponge_tube') {
      // Seahorse snout (or character) peeking over the rim of a golden tube sponge puffing tiny bubbles!
      const bob = Math.sin(t * 3.6) * 3;
      if (kind === 'sheldon') {
        drawSheldonSeahorse(ctx, 4, -22 + bob, 20, t, 'happy');
        // Tiny rising puff bubbles
        for (let b = 0; b < 3; b++) {
          const prog = (t * 0.9 + b * 0.33) % 1;
          ctx.beginPath();
          safeArc(ctx, 18 + Math.sin(t * 5 + b) * 4, -30 - prog * 28, 3.5 - prog * 1.5, 0, TAU);
          ctx.fillStyle = `rgba(215, 250, 255, ${(1 - prog) * 0.85})`;
          ctx.fill();
        }
      } else {
        drawCharacterByKind(ctx, kind, 0, -20 + bob, 22, t, 'happy');
      }

      // Golden tube sponge body
      const spg = ctx.createLinearGradient(-22, -16, 24, 38);
      spg.addColorStop(0, '#ffd454');
      spg.addColorStop(1, '#d48917');
      rr(ctx, -20, -14, 40, 52, 16);
      ctx.fillStyle = spg;
      ctx.fill();
      ctx.strokeStyle = EDGE_INK;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Rim opening
      ctx.beginPath();
      safeEllipse(ctx, 0, -14, 18, 7, 0, 0, TAU);
      ctx.fillStyle = '#9e5c0a';
      ctx.fill();
      ctx.strokeStyle = '#ffe58f';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (spot === 'eddy_swirl') {
      // Glowing swirling bubble eddy with baby turtle (or character) spinning happily inside!
      for (let s = 0; s < 2; s++) {
        ctx.save();
        ctx.rotate(t * (2.6 + s) + s * Math.PI);
        ctx.strokeStyle = s === 0 ? 'rgba(130, 248, 255, 0.72)' : 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        safeArc(ctx, 0, 0, 34 - s * 8, 0.2, Math.PI * 1.45);
        ctx.stroke();
        ctx.restore();
      }
      const isTurtle = kind === 'squirt' || kind === 'shelly' || kind === 'flip';
      if (isTurtle) {
        drawSeaTurtle(ctx, {
          x: 0,
          y: 0,
          r: 23,
          t,
          facing: 1,
          isBaby: true,
          spin: t * 2.2,
          shell1: kind === 'shelly' ? '#7cf2d6' : '#9ef066',
          shell2: kind === 'shelly' ? '#1a9e8f' : '#2a8f46'
        });
      } else {
        ctx.save();
        ctx.rotate(Math.sin(t * 3) * 0.25);
        drawCharacterByKind(ctx, kind, 0, 0, 22, t, 'happy');
        ctx.restore();
      }
    } else if (spot === 'porthole') {
      // Glowing brass submarine porthole with friendly Anchor/Chum peeking forward!
      ctx.beginPath();
      safeArc(ctx, 0, 0, 34, 0, TAU);
      ctx.fillStyle = '#09243d';
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      safeArc(ctx, 0, 0, 32, 0, TAU);
      ctx.clip();
      const peekShift = Math.sin(t * 2.5) * 4;
      drawCharacterByKind(ctx, kind, 4 + peekShift, 4, 26, t, 'happy');
      ctx.restore();

      // Brass porthole ring & rivets
      ctx.beginPath();
      safeArc(ctx, 0, 0, 34, 0, TAU);
      ctx.strokeStyle = '#d49a35';
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.strokeStyle = EDGE_INK;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      for (let rv = 0; rv < 6; rv++) {
        const a = (rv * TAU) / 6;
        ctx.beginPath();
        safeArc(ctx, Math.cos(a) * 34, Math.sin(a) * 34, 2.3, 0, TAU);
        ctx.fillStyle = '#ffe082';
        ctx.fill();
      }
    } else {
      // 'glass_wave' (or Peach / Tank friend peeking playfully behind shimmering glass reflection wave)
      drawCharacterByKind(ctx, kind, Math.sin(t * 2.4) * 6, -4, 24, t, 'happy');
      // Shimmering aqua glass wave ribbon in front
      ctx.beginPath();
      ctx.moveTo(-36, 22);
      ctx.quadraticCurveTo(0, -10 + Math.sin(t * 3) * 6, 36, 18);
      ctx.lineTo(36, 38);
      ctx.lineTo(-36, 38);
      ctx.closePath();
      ctx.fillStyle = 'rgba(138, 236, 255, 0.42)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    ctx.restore();
  }

  // ==================== Landmarks & Goals ====================
  function drawMrRayWaiting(ctx, x, y, t, L) {
    drawMrRay(ctx, x, y, 220, t, true);

    // Wordless circular thought-bubble showing the 3 friend icons: Pearl, Tad, Sheldon (zero text!)
    const bx = x - 18;
    const by = y - 122 + Math.sin(t * 2.1) * 5;
    ctx.save();
    // Ascending thought bubbles
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    safeArc(ctx, x + 4, y - 56, 6, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    safeArc(ctx, x - 4, y - 74, 10, 0, TAU);
    ctx.fill();

    // Main circular thought cloud
    ctx.beginPath();
    safeArc(ctx, bx, by, 54, 0, TAU);
    ctx.fillStyle = 'rgba(244, 252, 255, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(72, 188, 235, 0.75)';
    ctx.lineWidth = 3;
    ctx.stroke();

    const kinds = ['pearl', 'tad', 'sheldon'];
    const offsets = [[-22, -12], [22, -12], [0, 18]];
    const friends = (L && Array.isArray(L.friends)) ? L.friends : [];
    for (let i = 0; i < 3; i++) {
      const fk = kinds[i];
      const fObj = friends.find((fr) => (fr.kind || fr.id) === fk);
      const isFound = !!(fObj && fObj.found);
      const ix = bx + offsets[i][0];
      const iy = by + offsets[i][1];
      ctx.save();
      if (!isFound) ctx.globalAlpha = 0.72;
      drawCharacterByKind(ctx, fk, ix, iy, 16, t, isFound ? 'excited' : 'happy');
      ctx.restore();
      if (isFound) {
        drawBubbleSparkle(ctx, ix + 12, iy - 12, 6, '#ffd84d');
      }
    }
    ctx.restore();
  }

  function drawLandmark(ctx, lm, t, L) {
    const k = lm.kind;
    if (k === 'mrray_waiting') {
      drawMrRayWaiting(ctx, lm.x, lm.y, t, L);
    } else if (k === 'nigel_surface' || k === 'nigel') {
      drawNigelPelican(ctx, lm.x, lm.y, 50 * (lm.scale || 1), t);
    } else if (k === 'gill_cheer' || k === 'gill') {
      drawGillIdol(ctx, lm.x, lm.y, 40 * (lm.scale || 1), t);
    }
  }

  function drawHomeAnemone(ctx, x, y, r, t) {
    const rad = posR(r || 85);
    ctx.save();
    ctx.translate(x, y);

    const gg = safeRadial(ctx, 0, 0, rad * 0.2, 0, 0, rad * 1.45);
    gg.addColorStop(0, 'rgba(255, 130, 195, 0.38)');
    gg.addColorStop(1, 'rgba(255, 130, 195, 0)');
    ctx.beginPath();
    safeArc(ctx, 0, 0, rad * 1.45, 0, TAU);
    ctx.fillStyle = gg;
    ctx.fill();

    // Lush swaying pink anemone tentacles
    for (let i = -5; i <= 5; i++) {
      const sway = Math.sin(t * 2.6 + i * 0.7) * 11;
      ctx.beginPath();
      ctx.moveTo(i * rad * 0.11, rad * 0.42);
      ctx.quadraticCurveTo(i * rad * 0.14 + sway * 0.6, 0, i * rad * 0.19 + sway, -rad * 0.48 + Math.abs(i) * 4);
      ctx.strokeStyle = i % 2 === 0 ? '#ff6ea8' : '#ff94c2';
      ctx.lineWidth = Math.max(8, rad * 0.15);
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.beginPath();
      safeArc(ctx, i * rad * 0.19 + sway, -rad * 0.48 + Math.abs(i) * 4, Math.max(4, rad * 0.08), 0, TAU);
      ctx.fillStyle = '#ffd6eb';
      ctx.fill();
    }
    ctx.restore();
  }

  function drawGoal(ctx, goal, state, t) {
    const gx = goal.x;
    const gy = goal.y;
    const kind = goal.kind;

    if (kind === 'mrray_takeoff' || kind === 'mrray') {
      drawMrRay(ctx, gx, gy, 220, t, true);
    } else if (kind === 'sunny_escape' || kind === 'kelp_gate' || kind === 'sunny_arch') {
      // Radiant sunlit turquoise coral reef haven with cheering fish!
      ctx.save();
      ctx.translate(gx, gy);
      const rg = safeRadial(ctx, 0, 0, 20, 0, 0, 155);
      rg.addColorStop(0, 'rgba(130, 255, 240, 0.55)');
      rg.addColorStop(0.6, 'rgba(72, 224, 255, 0.22)');
      rg.addColorStop(1, 'rgba(72, 224, 255, 0)');
      ctx.beginPath();
      safeArc(ctx, 0, 0, 155, 0, TAU);
      ctx.fillStyle = rg;
      ctx.fill();

      // Coral haven arch
      ctx.beginPath();
      ctx.arc(0, 35, 92, Math.PI, 0);
      ctx.strokeStyle = '#ff7b8a';
      ctx.lineWidth = 24;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 8;
      ctx.stroke();

      // Cheering reef fish
      drawMoonfish(ctx, -64, -36, 20, t + 0.5);
      drawTadButterfly(ctx, 64, -28, 20, t + 1.2, -1, 'happy');
      drawBubbleSparkle(ctx, 0, -90 + Math.sin(t * 4) * 5, 11, '#fff8aa');
      ctx.restore();
    } else if (kind === 'goggles_summit') {
      // Glowing P. Sherman Diver's Mask & strap resting on a shimmering coral pedestal
      ctx.save();
      ctx.translate(gx, gy);
      const pg = ctx.createLinearGradient(0, 22, 0, 110);
      pg.addColorStop(0, '#ff9ebb');
      pg.addColorStop(1, '#d14778');
      ctx.beginPath();
      ctx.moveTo(-48, 110);
      ctx.quadraticCurveTo(-34, 26, 0, 24);
      ctx.quadraticCurveTo(34, 26, 48, 110);
      ctx.closePath();
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.strokeStyle = EDGE_INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      drawGoggles(ctx, 0, -4, 44, t, true);
      ctx.restore();
    } else if (kind === 'crush_vortex' || kind === 'crush_exit') {
      // Swirling emerald-gold EAC exit vortex with Crush & smiling turtles!
      ctx.save();
      ctx.translate(gx, gy);
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate(t * (2.2 + i * 0.6) + i * 2.1);
        ctx.strokeStyle = i === 1 ? 'rgba(255, 228, 110, 0.72)' : 'rgba(85, 245, 195, 0.68)';
        ctx.lineWidth = 8 - i * 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        safeArc(ctx, 0, 0, 108 - i * 22, 0.2, Math.PI * 1.45);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      drawSeaTurtle(ctx, { x: gx + 12, y: gy - 10, r: 58, t, facing: 1, isCrush: true });
      drawSeaTurtle(ctx, { x: gx - 58, y: gy + 44, r: 28, t, facing: 1, isBaby: true });
    } else if (kind === 'dad_reunion' || kind === 'home_reunion') {
      // Lush glowing pink Home Anemone with Marlin swimming out with open fins & rising pink hearts!
      drawHomeAnemone(ctx, gx + 18, gy + 36, 94, t);
      if (!state || !state.marlin) {
        ctx.save();
        ctx.translate(gx - 28, gy - 8 + Math.sin(t * 2.5) * 6);
        drawClownfish(ctx, { r: 46, t, facing: -1, isMarlin: true, mood: 'hug', hugAnim: 1 });
        ctx.restore();
      }
      for (let h = 0; h < 4; h++) {
        const prog = (t * 0.55 + h * 0.25) % 1;
        drawHeart(ctx, gx - 24 + h * 18 + Math.sin(t * 3 + h) * 8, gy - 32 - prog * 75, 11 * (1 - prog * 0.3), '#ff6ba6');
      }
    }
  }

  // ==================== 1. NEMO.Art.drawWorld(ctx, state, cam) ====================
  function drawWorld(ctx, state, cam) {
    if (!ctx || !ctx.canvas) return;
    const s = state || {};
    const L = s.L || {};
    const c = cam || { x: 0, y: 0, shakeX: 0, shakeY: 0 };
    const t = s.t || 0;

    const scale = (ctx.canvas.height || 720) / 720;
    const viewW = (ctx.canvas.width || 1280) / scale;
    const viewH = 720;
    const camX = c.x || 0;
    const camY = c.y || 0;

    ctx.save();
    ctx.scale(scale, scale);

    // Backdrop
    if (NEMO.ArtWorld && typeof NEMO.ArtWorld.drawBackdrop === 'function') {
      NEMO.ArtWorld.drawBackdrop(ctx, L, c, viewW, viewH, t);
    } else {
      const bg = ctx.createLinearGradient(0, 0, 0, viewH);
      bg.addColorStop(0, '#1ab7db');
      bg.addColorStop(1, '#09446e');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // World Space
    ctx.save();
    ctx.translate(-camX + (c.shakeX || 0), -camY + (c.shakeY || 0));

    // 1. Midground and Terrain
    if (NEMO.ArtWorld && typeof NEMO.ArtWorld.drawMidgroundAndTerrain === 'function') {
      NEMO.ArtWorld.drawMidgroundAndTerrain(ctx, s, c, viewW, t);
    }

    // 2. Waiting / Cheering Landmarks
    if (Array.isArray(L.landmarks)) {
      for (let i = 0; i < L.landmarks.length; i++) {
        const lm = L.landmarks[i];
        if (lm && isInView(lm.x, camX, viewW, 380)) {
          drawLandmark(ctx, lm, t, L);
        }
      }
    }
    if (Array.isArray(L.props)) {
      for (let i = 0; i < L.props.length; i++) {
        const pr = L.props[i];
        if (!pr || !isInView(pr.x, camX, viewW, 380)) continue;
        if (pr.kind === 'mrray_waiting' || pr.kind === 'nigel_surface' || pr.kind === 'gill_cheer' ||
            (!L.landmarks && (pr.kind === 'nigel' || pr.kind === 'gill'))) {
          drawLandmark(ctx, pr, t, L);
        }
      }
    }

    // 3. Physical Hide-and-Seek Friends (L.friends)
    if (Array.isArray(L.friends)) {
      for (let i = 0; i < L.friends.length; i++) {
        const f = L.friends[i];
        if (!f || !isInView(f.x, camX, viewW, 240)) continue;
        if (!f.found) {
          drawHidingFriend(ctx, f, t);
        } else if (!f.follow) {
          const bounce = Math.sin(t * 4.5 + i) * 6;
          drawCharacterByKind(ctx, f.kind || f.id, f.x, f.y + bounce, 28, t, 'excited');
          drawBubbleSparkle(ctx, f.x - 26, f.y - 24 + bounce, 7, '#fff299');
          drawBubbleSparkle(ctx, f.x + 28, f.y - 18 - bounce, 6, '#9cf6ff');
        }
      }
    }

    // 4. Cruising Rideable Sea Turtles (L.turtles)
    if (Array.isArray(L.turtles)) {
      for (let i = 0; i < L.turtles.length; i++) {
        const tu = L.turtles[i];
        if (!tu || !isInView(tu.x, camX, viewW, 240)) continue;
        drawSeaTurtle(ctx, {
          x: tu.x,
          y: tu.y,
          r: tu.r || 68,
          t,
          facing: tu.facing ?? 1,
          squash: tu.squash || 0,
          phase: tu.phase || i * 1.1,
          isCrush: tu.isCrush !== undefined ? !!tu.isCrush : true
        });
      }
    }

    // 5. Inflatable Bloat Pufferfish (L.puffers)
    if (Array.isArray(L.puffers)) {
      for (let i = 0; i < L.puffers.length; i++) {
        const pf = L.puffers[i];
        if (!pf || !isInView(pf.x, camX, viewW, 240)) continue;
        drawBloatPuffer(ctx, pf, t);
      }
    }

    // 6. Goal Landmarks (L.goal)
    if (L.goal && isInView(L.goal.x, camX, viewW, 380)) {
      drawGoal(ctx, L.goal, s, t);
    }

    // 7. Marlin (state.marlin)
    if (s.marlin && isInView(s.marlin.x, camX, viewW, 260)) {
      const m = s.marlin;
      const hugAnim = m.hugAnim || 0;
      ctx.save();
      ctx.translate(m.x, m.y + Math.sin(t * 2.5) * 4);
      if (hugAnim > 0) {
        const spinScale = Math.max(0.35, Math.abs(Math.cos(hugAnim * Math.PI * 2)));
        ctx.scale(spinScale, 1);
      }
      drawClownfish(ctx, {
        r: m.r || 48,
        t,
        facing: m.facing ?? 1,
        angle: m.angle || 0,
        bend: m.bend || 0,
        tailPhase: m.tailPhase || t * 6.5,
        isMarlin: true,
        mood: hugAnim > 0 ? 'hug' : (m.mood || 'happy'),
        hugAnim
      });
      ctx.restore();
      if (hugAnim > 0) {
        for (let h = 0; h < 3; h++) {
          const prog = (t * 0.9 + h * 0.33) % 1;
          drawHeart(ctx, m.x + (h - 1) * 26, m.y - 38 - prog * 48, 11, '#ff6ba6');
        }
      }
    }

    // 8. Followers (state.followers)
    if (Array.isArray(s.followers)) {
      for (let i = 0; i < s.followers.length; i++) {
        const fl = s.followers[i];
        if (!fl || !isInView(fl.x, camX, viewW, 220)) continue;
        const fy = fl.y + Math.sin(t * 5 + i * 0.9) * 4;
        ctx.save();
        if (fl.facing === -1) {
          ctx.translate(fl.x, fy);
          ctx.scale(-1, 1);
          drawCharacterByKind(ctx, fl.kind || fl.id, 0, 0, fl.r || 25, t + i * 0.5, 'happy');
        } else {
          drawCharacterByKind(ctx, fl.kind || fl.id, fl.x, fy, fl.r || 25, t + i * 0.5, 'happy');
        }
        ctx.restore();
      }
    }

    // 9. Dory (state.dory)
    if (s.dory && s.dory.active !== false) {
      drawDory(ctx, s.dory, t);
    }

    // 10. Nemo (state.nemo) — THE STAR
    if (s.nemo) {
      const nemo = s.nemo;
      if (nemo.inCannon) {
        drawNemoInCannon(ctx, nemo, t);
      } else {
        const sq = clamp(nemo.squash || 0, -0.45, 0.45);
        const sx = Math.max(0.5, 1 + sq * 0.25);
        const sy = Math.max(0.5, 1 - sq * 0.22);
        const blink = typeof nemo.blinkTimer === 'number' && nemo.blinkTimer > 0 && nemo.blinkTimer < 0.14;
        ctx.save();
        ctx.translate(nemo.x, nemo.y);
        ctx.scale(sx, sy);
        drawClownfish(ctx, {
          r: nemo.r && nemo.r >= 36 ? nemo.r : 42,
          t,
          facing: nemo.facing ?? 1,
          angle: nemo.angle || 0,
          bend: nemo.bend || 0,
          tailPhase: nemo.tailPhase || t * 8,
          luckyFinPhase: nemo.luckyFinPhase || t * 15,
          spinAnim: nemo.spinAnim || 0,
          shieldTimer: nemo.shieldTimer || 0,
          mood: nemo.mood || 'happy',
          blink,
          lookX: nemo.lookX,
          lookY: nemo.lookY,
          worldX: nemo.x,
          worldY: nemo.y
        });
        ctx.restore();
      }
    }

    // 11. Bruce the Great White Shark & Pals (state.shark)
    if (s.shark) {
      drawBruceAndPals(ctx, s.shark, L, t);
    }

    ctx.restore(); // end world space

    // 12. Foreground
    if (NEMO.ArtWorld && typeof NEMO.ArtWorld.drawForeground === 'function') {
      NEMO.ArtWorld.drawForeground(ctx, s, c, viewW, viewH, ctx.canvas.width, ctx.canvas.height, t);
    }

    ctx.restore(); // end scale(scale, scale)
  }

  // ==================== 2. NEMO.Art.drawScenePortal(ctx, sceneIndex, w, h, t) ====================
  function drawScenePortal(ctx, sceneIndex, w, h, t) {
    if (!ctx) return;
    const idx = Math.max(0, Math.min(4, Math.trunc(Number(sceneIndex) || 0)));
    const time = t || 0;
    const cw = w || ctx.canvas?.width || 160;
    const ch = h || ctx.canvas?.height || 160;
    const cx = cw * 0.5;
    const cy = ch * 0.5;
    const R = posR(Math.min(cw, ch) * 0.44);

    ctx.save();
    ctx.clearRect(0, 0, cw, ch);

    // Clip to circular jewel diorama
    ctx.save();
    ctx.beginPath();
    safeArc(ctx, cx, cy, R, 0, TAU);
    ctx.clip();

    if (idx === 0) {
      // 0: Reef + Nemo & Anemone
      const g = ctx.createLinearGradient(0, cy - R, 0, cy + R);
      g.addColorStop(0, '#46e2ff');
      g.addColorStop(1, '#096799');
      ctx.fillStyle = g;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      // Sunbeams
      ctx.fillStyle = 'rgba(255, 255, 220, 0.16)';
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.4, cy - R);
      ctx.lineTo(cx + R * 0.1, cy - R);
      ctx.lineTo(cx + R * 0.4, cy + R);
      ctx.lineTo(cx - R * 0.1, cy + R);
      ctx.closePath();
      ctx.fill();
      drawHomeAnemone(ctx, cx + R * 0.36, cy + R * 0.56, R * 0.48, time);
      ctx.save();
      ctx.translate(cx - R * 0.12, cy - R * 0.04 + Math.sin(time * 3) * 3);
      drawClownfish(ctx, { r: R * 0.36, t: time, facing: 1, mood: 'happy' });
      ctx.restore();
    } else if (idx === 1) {
      // 1: Twilight Wreck + Grinning Bruce Fin
      const g = ctx.createLinearGradient(0, cy - R, 0, cy + R);
      g.addColorStop(0, '#1e5b8a');
      g.addColorStop(1, '#071b36');
      ctx.fillStyle = g;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      // Sunken submarine silhouette
      ctx.fillStyle = '#122f4a';
      rr(ctx, cx - R * 0.85, cy + R * 0.18, R * 1.4, R * 0.55, R * 0.25);
      ctx.fill();
      ctx.beginPath();
      safeArc(ctx, cx - R * 0.3, cy + R * 0.4, R * 0.12, 0, TAU);
      ctx.fillStyle = '#ffd666';
      ctx.fill();
      // Giant grinning Bruce dorsal fin + grin
      ctx.beginPath();
      ctx.moveTo(cx + R * 0.38, cy + R * 0.4);
      ctx.bezierCurveTo(cx + R * 0.28, cy - R * 0.72, cx - R * 0.28, cy - R * 0.62, cx - R * 0.25, cy + R * 0.4);
      ctx.closePath();
      ctx.fillStyle = '#4f7291';
      ctx.fill();
      drawPixarEye(ctx, cx + R * 0.16, cy + R * 0.02, R * 0.12, R * 0.13, '#ffe066', '#8f5200', 0.2, 0, 'happy', false);
      ctx.beginPath();
      ctx.arc(cx + R * 0.16, cy + R * 0.22, R * 0.22, 0.1, Math.PI - 0.1);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, R * 0.06);
      ctx.stroke();
    } else if (idx === 2) {
      // 2: Deep Violet + Glowing Pink Jellyfish & Dory
      const g = ctx.createLinearGradient(0, cy - R, 0, cy + R);
      g.addColorStop(0, '#3a57c7');
      g.addColorStop(1, '#4c1b7a');
      ctx.fillStyle = g;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      drawSquishyJelly(ctx, cx - R * 0.34, cy - R * 0.22, R * 0.38, time);
      drawSquishyJelly(ctx, cx + R * 0.40, cy - R * 0.32, R * 0.26, time + 1.4);
      drawDory(ctx, { x: cx + R * 0.1, y: cy + R * 0.24, r: R * 0.34, facing: -1, mood: 'happy' }, time);
    } else if (idx === 3) {
      // 3: Emerald EAC Swirl + Crush Turtle
      const g = ctx.createLinearGradient(0, cy - R, 0, cy + R);
      g.addColorStop(0, '#1cd9b3');
      g.addColorStop(1, '#045762');
      ctx.fillStyle = g;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      // EAC swirl ribbons
      for (let s = 0; s < 2; s++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(time * (1.8 + s * 0.5) + s * 1.8);
        ctx.strokeStyle = s === 0 ? 'rgba(175, 255, 232, 0.55)' : 'rgba(255, 238, 145, 0.48)';
        ctx.lineWidth = R * 0.14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        safeArc(ctx, 0, 0, R * (0.72 - s * 0.22), 0.1, Math.PI * 1.4);
        ctx.stroke();
        ctx.restore();
      }
      drawSeaTurtle(ctx, { x: cx, y: cy + R * 0.05, r: R * 0.48, t: time, facing: 1, isCrush: true });
    } else {
      // 4: Bubbling Volcano + Marlin & Nemo Heart
      const g = ctx.createLinearGradient(0, cy - R, 0, cy + R);
      g.addColorStop(0, '#3bc9db');
      g.addColorStop(1, '#512e82');
      ctx.fillStyle = g;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      // Volcano silhouette
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.72, cy + R);
      ctx.lineTo(cx - R * 0.22, cy + R * 0.18);
      ctx.lineTo(cx + R * 0.22, cy + R * 0.18);
      ctx.lineTo(cx + R * 0.72, cy + R);
      ctx.closePath();
      ctx.fillStyle = '#3d284f';
      ctx.fill();
      // Bubbles rising
      for (let b = 0; b < 3; b++) {
        const prog = (time * 0.7 + b * 0.33) % 1;
        ctx.beginPath();
        safeArc(ctx, cx + Math.sin(time * 4 + b) * R * 0.12, cy + R * 0.15 - prog * R * 0.9, R * 0.09, 0, TAU);
        ctx.fillStyle = 'rgba(255, 215, 245, 0.8)';
        ctx.fill();
      }
      drawHeart(ctx, cx, cy - R * 0.16, R * 0.58, 'rgba(255, 110, 165, 0.45)');
      ctx.save();
      ctx.translate(cx - R * 0.28, cy - R * 0.22);
      drawClownfish(ctx, { r: R * 0.26, t: time, facing: 1, isMarlin: true, mood: 'hug' });
      ctx.restore();
      ctx.save();
      ctx.translate(cx + R * 0.30, cy - R * 0.16);
      drawClownfish(ctx, { r: R * 0.22, t: time, facing: -1, mood: 'celebrate' });
      ctx.restore();
    }

    ctx.restore(); // end portal clip

    // CRITICAL CANVAS RULE: re-trace portal circle before stroking jewel bezel!
    ctx.beginPath();
    safeArc(ctx, cx, cy, R, 0, TAU);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = Math.max(3, R * 0.09);
    ctx.stroke();

    ctx.beginPath();
    safeArc(ctx, cx, cy, R + Math.max(2, R * 0.06), 0, TAU);
    ctx.strokeStyle = 'rgba(18, 92, 148, 0.45)';
    ctx.lineWidth = Math.max(1.5, R * 0.035);
    ctx.stroke();

    // Glossy top lens highlight
    ctx.beginPath();
    safeArc(ctx, cx, cy, posR(R * 0.84), Math.PI * 1.15, Math.PI * 1.85);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.lineWidth = Math.max(2, R * 0.08);
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.restore();
  }

  // ==================== 3. NEMO.Art.drawFriendBadge(ctx, kind, cx, cy, r, t, found) ====================
  function drawMysteriousSilhouette(ctx, kind, cx, cy, r) {
    const rad = posR(r);
    const k = kind === 'moonfish_arrow' ? 'moonfish' : kind;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(14, 68, 118, 0.62)';
    ctx.strokeStyle = 'rgba(145, 228, 255, 0.48)';
    ctx.lineWidth = 1.6;

    if (k === 'pearl') {
      ctx.beginPath();
      safeEllipse(ctx, 0, -rad * 0.12, rad * 0.56, rad * 0.50, 0, 0, TAU);
      ctx.fill();
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        safeEllipse(ctx, i * rad * 0.22, rad * 0.42, rad * 0.10, rad * 0.28, i * 0.15, 0, TAU);
        ctx.fill();
      }
    } else if (k === 'sheldon') {
      ctx.beginPath();
      safeEllipse(ctx, 0, -rad * 0.36, rad * 0.26, rad * 0.24, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      safeEllipse(ctx, -rad * 0.05, rad * 0.12, rad * 0.24, rad * 0.42, 0.1, 0, TAU);
      ctx.fill();
    } else if (k === 'squishy') {
      ctx.beginPath();
      ctx.arc(0, 0, posR(rad * 0.56), Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      for (let i = -1; i <= 1; i++) {
        ctx.fillRect(i * rad * 0.22 - 2, 0, 4, rad * 0.55);
      }
    } else if (k === 'peach') {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const d = i % 2 === 0 ? rad * 0.72 : rad * 0.34;
        if (i === 0) ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d);
        else ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
      }
      ctx.closePath();
      ctx.fill();
    } else if (k === 'goggles') {
      rr(ctx, -rad * 0.65, -rad * 0.3, rad * 1.3, rad * 0.65, rad * 0.22);
      ctx.fill();
    } else if (k === 'anchor') {
      rr(ctx, rad * 0.1, -rad * 0.48, rad * 0.36, rad * 0.96, rad * 0.14);
      ctx.fill();
      ctx.beginPath();
      safeEllipse(ctx, -rad * 0.15, 0, rad * 0.55, rad * 0.24, 0, 0, TAU);
      ctx.fill();
    } else if (k === 'crush' || k === 'squirt' || k === 'shelly' || k === 'flip') {
      ctx.beginPath();
      ctx.arc(-rad * 0.06, rad * 0.1, posR(rad * 0.56), Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      safeEllipse(ctx, rad * 0.5, -rad * 0.06, rad * 0.22, rad * 0.16, 0, 0, TAU);
      ctx.fill();
    } else {
      // Fish silhouette (clownfish, dory, tad, bubbles, bloat, gill, nigel, chum, moonfish)
      ctx.beginPath();
      safeEllipse(ctx, rad * 0.08, 0, rad * 0.56, rad * 0.40, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-rad * 0.42, 0);
      ctx.lineTo(-rad * 0.76, -rad * 0.28);
      ctx.lineTo(-rad * 0.76, rad * 0.28);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFriendBadge(ctx, kind, cx, cy, r, t, found) {
    if (!ctx) return;
    const rad = posR(r || 28);
    const time = t || 0;

    ctx.save();
    // Soft translucent ocean-bubble backdrop
    const bg = safeRadial(ctx, cx - rad * 0.3, cy - rad * 0.35, rad * 0.1, cx, cy, rad * 1.05);
    if (found) {
      bg.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
      bg.addColorStop(0.75, 'rgba(110, 232, 255, 0.26)');
      bg.addColorStop(1, 'rgba(255, 255, 255, 0.62)');
    } else {
      bg.addColorStop(0, 'rgba(130, 210, 255, 0.18)');
      bg.addColorStop(0.8, 'rgba(24, 96, 152, 0.26)');
      bg.addColorStop(1, 'rgba(165, 235, 255, 0.46)');
    }
    ctx.beginPath();
    safeArc(ctx, cx, cy, rad * 1.04, 0, TAU);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = found ? 'rgba(255, 255, 255, 0.78)' : 'rgba(155, 228, 255, 0.55)';
    ctx.lineWidth = Math.max(1.5, rad * 0.07);
    ctx.stroke();

    if (!found) {
      drawMysteriousSilhouette(ctx, kind, cx, cy, rad * 0.72);
    } else {
      drawCharacterByKind(ctx, kind, cx, cy, rad * 0.74, time, 'happy');
    }

    // Bubble rim highlight
    ctx.beginPath();
    safeArc(ctx, cx, cy, posR(rad * 0.86), Math.PI * 1.15, Math.PI * 1.65);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = Math.max(1.5, rad * 0.07);
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.restore();
  }

  NEMO.Art = {
    drawWorld,
    drawScenePortal,
    drawFriendBadge
  };
})();
