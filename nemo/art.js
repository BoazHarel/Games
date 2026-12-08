(function () {
  const NEMO = globalThis.NEMO = globalThis.NEMO || {};

  // ============================================================================
  // Compatibility & Math Helpers (arcTo rounded rects; guarded arc / ellipse radii)
  // ============================================================================
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, k) {
    return a + (b - a) * k;
  }

  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const n = parseInt(clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function mixColor(c1, c2, k) {
    const t = clamp(k, 0, 1);
    const a = hexToRgb(c1);
    const b = hexToRgb(c2);
    const r = Math.round(lerp(a[0], b[0], t));
    const g = Math.round(lerp(a[1], b[1], t));
    const bl = Math.round(lerp(a[2], b[2], t));
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  function rr(ctx, x, y, w, h, r) {
    const aw = Math.abs(w);
    const ah = Math.abs(h);
    const x0 = w < 0 ? x + w : x;
    const y0 = h < 0 ? y + h : y;
    const rad = Math.max(0, Math.min(r || 0, aw * 0.5, ah * 0.5));
    ctx.beginPath();
    ctx.moveTo(x0 + rad, y0);
    ctx.lineTo(x0 + aw - rad, y0);
    ctx.arcTo(x0 + aw, y0, x0 + aw, y0 + rad, rad);
    ctx.lineTo(x0 + aw, y0 + ah - rad);
    ctx.arcTo(x0 + aw, y0 + ah, x0 + aw - rad, y0 + ah, rad);
    ctx.lineTo(x0 + rad, y0 + ah);
    ctx.arcTo(x0, y0 + ah, x0, y0 + ah - rad, rad);
    ctx.lineTo(x0, y0 + rad);
    ctx.arcTo(x0, y0, x0 + rad, y0, rad);
    ctx.closePath();
  }

  function safeArc(ctx, x, y, r, s, e, ccw) {
    ctx.arc(x, y, Math.max(0.1, r || 0.1), s, e, !!ccw);
  }

  function safeEllipse(ctx, x, y, rx, ry, rot, s, e, ccw) {
    const rrx = Math.max(0.1, rx || 0.1);
    const rry = Math.max(0.1, ry || 0.1);
    if (typeof ctx.ellipse === 'function') {
      ctx.ellipse(x, y, rrx, rry, rot || 0, s, e, !!ccw);
    } else {
      ctx.save();
      ctx.translate(x, y);
      if (rot) ctx.rotate(rot);
      const maxR = Math.max(rrx, rry);
      ctx.scale(rrx / maxR, rry / maxR);
      safeArc(ctx, 0, 0, maxR, s, e, ccw);
      ctx.restore();
    }
  }

  function safeRadGrad(ctx, x0, y0, r0, x1, y1, r1) {
    return ctx.createRadialGradient(
      x0, y0, Math.max(0.1, r0 || 0.1),
      x1, y1, Math.max(0.1, r1 || 0.1)
    );
  }

  // Deterministic pseudo-random helper for repeatable scenery details
  function hash01(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  // ============================================================================
  // Shared Eye, Sparkle & Bubble Primitives
  // ============================================================================
  function drawPixarEye(ctx, x, y, r, opts) {
    const o = opts || {};
    const mood = o.mood || 'happy';
    const irisColor = o.iris || '#d97706';
    const blink = !!o.blink;
    const lookX = o.lookX || 0;
    const lookY = o.lookY || 0;

    if (blink) {
      ctx.save();
      ctx.strokeStyle = o.outline || '#1f2937';
      ctx.lineWidth = Math.max(1.5, r * 0.28);
      ctx.lineCap = 'round';
      ctx.beginPath();
      safeArc(ctx, x, y + r * 0.15, r * 0.85, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (mood === 'celebrate') {
      ctx.save();
      ctx.strokeStyle = o.outline || '#1f2937';
      ctx.lineWidth = Math.max(1.8, r * 0.32);
      ctx.lineCap = 'round';
      ctx.beginPath();
      safeArc(ctx, x, y + r * 0.25, r * 0.85, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (mood === 'bonked' || mood === 'dizzy') {
      ctx.save();
      const scl = r * 1.08;
      ctx.fillStyle = '#fff9db';
      ctx.beginPath();
      safeArc(ctx, x, y, scl, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = Math.max(1.2, r * 0.14);
      ctx.stroke();
      // Spiral dizzy pupil
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = Math.max(1.2, r * 0.16);
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 4.2; a += 0.35) {
        const sr = (a / (Math.PI * 4.2)) * r * 0.72;
        const sx = x + Math.cos(a + (o.t || 0) * 8) * sr;
        const sy = y + Math.sin(a + (o.t || 0) * 8) * sr;
        if (a === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.restore();
      return;
    }

    const eyeR = mood === 'scared' ? r * 1.18 : r;
    const pupilScale = mood === 'scared' ? 0.36 : 0.56;

    // Sclera
    ctx.fillStyle = o.sclera || '#ffffff';
    ctx.beginPath();
    safeArc(ctx, x, y, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = o.outline || 'rgba(15,23,42,0.75)';
    ctx.lineWidth = Math.max(1, r * 0.14);
    ctx.stroke();

    // Iris
    const px = x + lookX * eyeR * 0.25;
    const py = y + lookY * eyeR * 0.25;
    ctx.fillStyle = irisColor;
    ctx.beginPath();
    safeArc(ctx, px, py, eyeR * 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Pupil
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    safeArc(ctx, px + eyeR * 0.06, py, eyeR * pupilScale, 0, Math.PI * 2);
    ctx.fill();

    // Double glossy specular highlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    safeArc(ctx, px - eyeR * 0.22, py - eyeR * 0.26, eyeR * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    safeArc(ctx, px + eyeR * 0.22, py + eyeR * 0.22, eyeR * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawStar(ctx, x, y, outerR, innerR, points, rot) {
    ctx.beginPath();
    const step = Math.PI / points;
    for (let i = 0; i < points * 2; i++) {
      const rrVal = i % 2 === 0 ? outerR : innerR;
      const a = (rot || 0) + i * step - Math.PI / 2;
      const px = x + Math.cos(a) * rrVal;
      const py = y + Math.sin(a) * rrVal;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawBubble(ctx, x, y, r, alpha) {
    const rad = Math.max(1, r);
    ctx.save();
    ctx.globalAlpha = (alpha == null ? 0.75 : alpha);
    const g = safeRadGrad(ctx, x - rad * 0.3, y - rad * 0.3, rad * 0.1, x, y, rad);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.65, 'rgba(186,230,253,0.22)');
    g.addColorStop(1, 'rgba(125,211,252,0.75)');
    ctx.fillStyle = g;
    ctx.beginPath();
    safeArc(ctx, x, y, rad, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = Math.max(0.8, rad * 0.1);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    safeEllipse(ctx, x - rad * 0.34, y - rad * 0.34, rad * 0.26, rad * 0.14, -0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ============================================================================
  // Star & Supporting Cast Character Painters (centered at 0,0, facing +X)
  // ============================================================================
  function paintClownfish(ctx, r, t, opts) {
    const o = opts || {};
    const isMarlin = !!o.isMarlin;
    const mood = o.mood || 'happy';
    const tailPhase = o.tailPhase != null ? o.tailPhase : t * 7;
    const luckyPhase = o.luckyFinPhase != null ? o.luckyFinPhase : t * 22;
    const blink = !!o.blink;
    const tailWag = Math.sin(tailPhase) * 0.28;

    const topCol = isMarlin ? '#ff7626' : '#ff9436';
    const midCol = isMarlin ? '#ef4d08' : '#ff5e0e';
    const botCol = isMarlin ? '#bd2b00' : '#d63700';

    ctx.save();

    // Rear dorsal fin
    ctx.save();
    ctx.translate(-r * 0.35, -r * 0.56);
    ctx.rotate(-0.15 + Math.sin(tailPhase * 0.5) * 0.08);
    ctx.fillStyle = midCol;
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = Math.max(1.4, r * 0.075);
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, r * 0.12);
    ctx.quadraticCurveTo(-r * 0.12, -r * 0.42, r * 0.22, -r * 0.32);
    ctx.quadraticCurveTo(r * 0.36, -r * 0.1, r * 0.28, r * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Front dorsal fin
    ctx.save();
    ctx.translate(r * 0.12, -r * 0.62);
    ctx.fillStyle = topCol;
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = Math.max(1.4, r * 0.075);
    ctx.beginPath();
    ctx.moveTo(-r * 0.26, r * 0.15);
    ctx.quadraticCurveTo(-r * 0.08, -r * 0.48, r * 0.22, -r * 0.28);
    ctx.quadraticCurveTo(r * 0.3, -r * 0.04, r * 0.2, r * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Tail fin (wagging)
    ctx.save();
    ctx.translate(-r * 0.86, 0);
    ctx.rotate(tailWag);
    const tg = ctx.createLinearGradient(0, 0, -r * 0.72, 0);
    tg.addColorStop(0, midCol);
    tg.addColorStop(0.75, topCol);
    tg.addColorStop(1, '#18181b');
    ctx.fillStyle = tg;
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = Math.max(1.5, r * 0.08);
    ctx.beginPath();
    ctx.moveTo(r * 0.08, 0);
    ctx.quadraticCurveTo(-r * 0.3, -r * 0.52, -r * 0.66, -r * 0.44);
    ctx.quadraticCurveTo(-r * 0.78, 0, -r * 0.66, r * 0.44);
    ctx.quadraticCurveTo(-r * 0.3, r * 0.52, r * 0.08, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Bottom ventral fins
    ctx.save();
    ctx.fillStyle = midCol;
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = Math.max(1.2, r * 0.07);
    ctx.beginPath();
    ctx.moveTo(-r * 0.15, r * 0.56);
    ctx.quadraticCurveTo(-r * 0.35, r * 0.94, -r * 0.52, r * 0.72);
    ctx.quadraticCurveTo(-r * 0.42, r * 0.5, -r * 0.2, r * 0.52);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Far-side normal pectoral fin (peeking behind belly/chest)
    ctx.save();
    ctx.translate(r * 0.26, r * 0.38);
    ctx.rotate(0.45 + Math.sin(t * 6) * 0.15);
    ctx.fillStyle = botCol;
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = Math.max(1.2, r * 0.065);
    ctx.beginPath();
    safeEllipse(ctx, 0, r * 0.22, r * 0.2, r * 0.32, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Main plump body + clipped 3 crisp white stripes with bold black borders
    ctx.save();
    ctx.beginPath();
    safeEllipse(ctx, 0, 0, r * 1.0, r * 0.72, 0, 0, Math.PI * 2);
    const bodyGrad = ctx.createLinearGradient(0, -r * 0.72, 0, r * 0.72);
    bodyGrad.addColorStop(0, topCol);
    bodyGrad.addColorStop(0.55, midCol);
    bodyGrad.addColorStop(1, botCol);
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // Clip to body for clean clownfish stripes & Pixar shading
    ctx.save();
    ctx.clip();

    // Glossy top rim light
    ctx.fillStyle = 'rgba(255,244,214,0.28)';
    ctx.beginPath();
    safeEllipse(ctx, r * 0.1, -r * 0.42, r * 0.75, r * 0.22, -0.05, 0, Math.PI * 2);
    ctx.fill();

    function drawStripe(cx, w, bulgeX) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = Math.max(1.6, r * 0.09);
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.5, -r * 0.85);
      ctx.quadraticCurveTo(cx + bulgeX - w * 0.4, 0, cx - w * 0.45, r * 0.85);
      ctx.lineTo(cx + w * 0.45, r * 0.85);
      ctx.quadraticCurveTo(cx + bulgeX + w * 0.45, 0, cx + w * 0.5, -r * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 3 iconic Nemo stripes
    drawStripe(r * 0.34, r * 0.22, -r * 0.06);  // Head stripe
    drawStripe(-r * 0.12, r * 0.26, r * 0.14);  // Middle stripe with forward curve
    drawStripe(-r * 0.66, r * 0.17, -r * 0.04); // Tail-base stripe

    ctx.restore(); // unclip

    // Outer body outline
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = Math.max(1.5, r * 0.075);
    ctx.beginPath();
    safeEllipse(ctx, 0, 0, r * 1.0, r * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Near-side pectoral fin: Lucky Fin for Nemo, full fin for Marlin!
    ctx.save();
    if (isMarlin) {
      ctx.translate(r * 0.06, r * 0.22);
      ctx.rotate(-0.2 + Math.sin(tailPhase * 0.7) * 0.18);
      ctx.fillStyle = topCol;
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = Math.max(1.4, r * 0.07);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-r * 0.38, -r * 0.12, -r * 0.42, r * 0.28);
      ctx.quadraticCurveTo(-r * 0.14, r * 0.36, 0, r * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Adorable tiny Lucky Fin fluttering super fast!
      ctx.translate(r * 0.06, r * 0.2);
      ctx.rotate(-0.15 + Math.sin(luckyPhase) * 0.48);
      ctx.fillStyle = '#ffa94d';
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = Math.max(1.3, r * 0.07);
      ctx.beginPath();
      safeEllipse(ctx, -r * 0.13, r * 0.06, r * 0.17, r * 0.12, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Rosy cheek blush
    ctx.fillStyle = 'rgba(255, 110, 140, 0.38)';
    ctx.beginPath();
    safeEllipse(ctx, r * 0.56, r * 0.2, r * 0.13, r * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();

    // Big warm Pixar eyes (near + slightly smaller far eye peeking on snout)
    const eyeSize = isMarlin ? r * 0.22 : r * 0.26;
    drawPixarEye(ctx, r * 0.84, -r * 0.14, eyeSize * 0.78, {
      mood: mood,
      blink: blink,
      iris: '#b45309',
      t: t
    });
    drawPixarEye(ctx, r * 0.58, -r * 0.1, eyeSize, {
      mood: mood,
      blink: blink,
      iris: '#d97706',
      t: t
    });

    // Marlin's expressive dad eyebrows
    if (isMarlin && mood !== 'celebrate') {
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = Math.max(1.4, r * 0.075);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(r * 0.44, -r * 0.39);
      ctx.quadraticCurveTo(r * 0.58, -r * 0.44, r * 0.7, -r * 0.35);
      ctx.stroke();
    }

    // Mouth expression
    ctx.strokeStyle = '#431407';
    ctx.lineWidth = Math.max(1.4, r * 0.07);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (mood === 'scared') {
      ctx.fillStyle = '#431407';
      safeEllipse(ctx, r * 0.82, r * 0.2, r * 0.1, r * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (mood === 'celebrate') {
      ctx.fillStyle = '#991b1b';
      ctx.moveTo(r * 0.66, r * 0.14);
      ctx.quadraticCurveTo(r * 0.82, r * 0.38, r * 0.94, r * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.moveTo(r * 0.68, r * 0.16);
      ctx.quadraticCurveTo(r * 0.82, r * 0.28, r * 0.94, r * 0.14);
      ctx.stroke();
    }

    ctx.restore();
  }

  function paintDory(ctx, r, t, opts) {
    const o = opts || {};
    const mood = o.mood || 'happy';
    const tailPhase = o.tailPhase != null ? o.tailPhase : t * 6.5;
    const wag = Math.sin(tailPhase) * 0.25;

    ctx.save();

    // Sunny yellow wedge tail
    ctx.save();
    ctx.translate(-r * 0.82, 0);
    ctx.rotate(wag);
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#071b45';
    ctx.lineWidth = Math.max(1.4, r * 0.07);
    ctx.beginPath();
    ctx.moveTo(r * 0.06, 0);
    ctx.lineTo(-r * 0.62, -r * 0.46);
    ctx.quadraticCurveTo(-r * 0.56, 0, -r * 0.62, r * 0.46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Black outer rim on yellow tail
    ctx.strokeStyle = '#071b45';
    ctx.lineWidth = Math.max(1.6, r * 0.08);
    ctx.beginPath();
    ctx.moveTo(-r * 0.35, -r * 0.26);
    ctx.lineTo(-r * 0.62, -r * 0.46);
    ctx.moveTo(-r * 0.35, r * 0.26);
    ctx.lineTo(-r * 0.62, r * 0.46);
    ctx.stroke();
    ctx.restore();

    // Dorsal & anal fins
    ctx.fillStyle = '#1d4ed8';
    ctx.strokeStyle = '#071b45';
    ctx.lineWidth = Math.max(1.2, r * 0.065);
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -r * 0.55);
    ctx.quadraticCurveTo(-r * 0.15, -r * 0.88, r * 0.28, -r * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Royal blue tang body
    const bg = ctx.createLinearGradient(0, -r * 0.74, 0, r * 0.74);
    bg.addColorStop(0, '#38a3ff');
    bg.addColorStop(0.55, '#1e88e5');
    bg.addColorStop(1, '#0b4db5');
    ctx.fillStyle = bg;
    ctx.beginPath();
    safeEllipse(ctx, 0, 0, r * 0.98, r * 0.74, 0, 0, Math.PI * 2);
    ctx.fill();

    // Iconic sweeping dark-navy palette marking
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#071b45';
    ctx.beginPath();
    ctx.moveTo(-r * 0.95, -r * 0.22);
    ctx.bezierCurveTo(-r * 0.55, -r * 0.82, r * 0.35, -r * 0.78, r * 0.42, -r * 0.28);
    ctx.bezierCurveTo(r * 0.45, r * 0.05, r * 0.02, r * 0.14, -r * 0.25, -r * 0.05);
    ctx.bezierCurveTo(-r * 0.48, -r * 0.22, -r * 0.72, -r * 0.02, -r * 0.95, r * 0.18);
    ctx.closePath();
    ctx.fill();
    // Bright royal-blue oval window inside the navy sweep
    ctx.fillStyle = '#1e88e5';
    ctx.beginPath();
    safeEllipse(ctx, -r * 0.14, -r * 0.24, r * 0.28, r * 0.14, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Highlight sheen
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    safeEllipse(ctx, r * 0.15, -r * 0.48, r * 0.55, r * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Body border
    ctx.strokeStyle = '#071b45';
    ctx.lineWidth = Math.max(1.4, r * 0.07);
    ctx.beginPath();
    safeEllipse(ctx, 0, 0, r * 0.98, r * 0.74, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Yellow-tipped pectoral fin
    ctx.save();
    ctx.translate(r * 0.05, r * 0.22);
    ctx.rotate(-0.15 + Math.sin(t * 9) * 0.26);
    const fg = ctx.createLinearGradient(0, 0, -r * 0.45, r * 0.15);
    fg.addColorStop(0, '#0b4db5');
    fg.addColorStop(0.55, '#1e88e5');
    fg.addColorStop(1, '#fde047');
    ctx.fillStyle = fg;
    ctx.strokeStyle = '#071b45';
    ctx.lineWidth = Math.max(1.2, r * 0.06);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-r * 0.42, -r * 0.1, -r * 0.48, r * 0.22);
    ctx.quadraticCurveTo(-r * 0.16, r * 0.32, 0, r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Big cheerful goofy Dory eyes
    drawPixarEye(ctx, r * 0.78, -r * 0.14, r * 0.22, { mood: mood, iris: '#c026d3', t: t });
    drawPixarEye(ctx, r * 0.52, -r * 0.12, r * 0.27, { mood: mood, iris: '#d946ef', t: t });

    // Big goofy smile
    ctx.strokeStyle = '#071b45';
    ctx.lineWidth = Math.max(1.4, r * 0.07);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r * 0.62, r * 0.18);
    ctx.quadraticCurveTo(r * 0.8, r * 0.34, r * 0.92, r * 0.14);
    ctx.stroke();

    ctx.restore();
  }

  function paintBruce(ctx, r, t, opts) {
    const o = opts || {};
    const mood = o.mood || 'happy';
    const jawOpen = clamp(o.jawOpen != null ? o.jawOpen : 0.32, 0, 1);
    const isBonked = mood === 'bonked' || mood === 'dizzy';
    const tailWag = Math.sin(t * (isBonked ? 2.5 : 5.5)) * 0.18;

    ctx.save();

    // Muscular shark tail fin
    ctx.save();
    ctx.translate(-r * 1.12, 0);
    ctx.rotate(tailWag);
    const tg = ctx.createLinearGradient(0, -r * 0.6, 0, r * 0.5);
    tg.addColorStop(0, '#466885');
    tg.addColorStop(1, '#1d3557');
    ctx.fillStyle = tg;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.6, r * 0.05);
    ctx.beginPath();
    ctx.moveTo(r * 0.15, -r * 0.14);
    ctx.quadraticCurveTo(-r * 0.3, -r * 0.76, -r * 0.7, -r * 0.72);
    ctx.quadraticCurveTo(-r * 0.42, -r * 0.15, -r * 0.22, 0);
    ctx.quadraticCurveTo(-r * 0.42, r * 0.2, -r * 0.56, r * 0.54);
    ctx.quadraticCurveTo(-r * 0.15, r * 0.34, r * 0.15, r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Tall dramatic Great White dorsal fin
    ctx.save();
    ctx.fillStyle = '#33526e';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.6, r * 0.05);
    ctx.beginPath();
    ctx.moveTo(-r * 0.38, -r * 0.44);
    ctx.quadraticCurveTo(-r * 0.22, -r * 1.18, r * 0.06, -r * 1.14);
    ctx.quadraticCurveTo(r * 0.02, -r * 0.72, r * 0.18, -r * 0.46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Lower jaw (hinged when jawOpen > 0)
    ctx.save();
    ctx.translate(r * 0.38, r * 0.2);
    ctx.rotate(jawOpen * 0.45);
    // Mouth interior
    ctx.fillStyle = '#be185d';
    ctx.beginPath();
    ctx.moveTo(-r * 0.15, -r * 0.08);
    ctx.quadraticCurveTo(r * 0.38, -r * 0.1, r * 0.65, r * 0.02);
    ctx.quadraticCurveTo(r * 0.36, r * 0.26, -r * 0.1, r * 0.16);
    ctx.closePath();
    ctx.fill();
    // Bottom teeth
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 4; i++) {
      const tx = r * (0.08 + i * 0.13);
      ctx.beginPath();
      ctx.moveTo(tx - r * 0.05, r * 0.06);
      ctx.lineTo(tx, -r * 0.07);
      ctx.lineTo(tx + r * 0.05, r * 0.06);
      ctx.closePath();
      ctx.fill();
    }
    // Cream lower chin
    ctx.fillStyle = '#eef4f8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.5, r * 0.045);
    ctx.beginPath();
    ctx.moveTo(-r * 0.15, r * 0.04);
    ctx.quadraticCurveTo(r * 0.32, r * 0.06, r * 0.64, r * 0.02);
    ctx.quadraticCurveTo(r * 0.45, r * 0.32, -r * 0.12, r * 0.26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Main muscular torpedo body
    function traceBruceBody() {
      ctx.beginPath();
      ctx.moveTo(-r * 1.15, 0);
      ctx.bezierCurveTo(-r * 0.9, -r * 0.56, r * 0.25, -r * 0.68, r * 1.14, -r * 0.04);
      ctx.quadraticCurveTo(r * 1.05, r * 0.18, r * 0.42, r * 0.2);
      ctx.quadraticCurveTo(-r * 0.2, r * 0.58, -r * 1.15, 0);
      ctx.closePath();
    }

    ctx.save();
    traceBruceBody();

    const sg = ctx.createLinearGradient(0, -r * 0.62, 0, r * 0.52);
    sg.addColorStop(0, '#4d7291');
    sg.addColorStop(0.55, '#2b4a69');
    sg.addColorStop(1, '#182b42');
    ctx.fillStyle = sg;
    ctx.fill();

    // Clip cream belly counter-shading
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#e8f1f8';
    ctx.beginPath();
    ctx.moveTo(-r * 1.15, r * 0.04);
    ctx.bezierCurveTo(-r * 0.5, r * 0.02, r * 0.05, r * 0.2, r * 0.55, r * 0.15);
    ctx.lineTo(r * 0.55, r * 0.7);
    ctx.lineTo(-r * 1.2, r * 0.7);
    ctx.closePath();
    ctx.fill();

    // Top specular highlight
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    safeEllipse(ctx, r * 0.1, -r * 0.42, r * 0.65, r * 0.12, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    traceBruceBody();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.6, r * 0.048);
    ctx.stroke();
    ctx.restore();

    // Upper gleaming white teeth row along snout mouth
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = Math.max(0.8, r * 0.02);
    for (let i = 0; i < 5; i++) {
      const tx = r * (0.44 + i * 0.12);
      const ty = r * (0.14 - i * 0.015);
      ctx.beginPath();
      ctx.moveTo(tx - r * 0.055, ty);
      ctx.lineTo(tx, ty + r * 0.13);
      ctx.lineTo(tx + r * 0.055, ty);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Gill slits
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.4, r * 0.038);
    ctx.lineCap = 'round';
    for (let g = 0; g < 3; g++) {
      const gx = r * (0.04 - g * 0.1);
      ctx.beginPath();
      ctx.moveTo(gx, -r * 0.12);
      ctx.quadraticCurveTo(gx - r * 0.04, r * 0.05, gx, r * 0.2);
      ctx.stroke();
    }

    // Large sweeping pectoral fin
    ctx.save();
    ctx.translate(r * 0.02, r * 0.34);
    ctx.rotate(isBonked ? Math.sin(t * 8) * 0.25 : Math.sin(t * 4) * 0.12);
    ctx.fillStyle = '#2b4a69';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.5, r * 0.045);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-r * 0.45, r * 0.22, -r * 0.56, r * 0.58);
    ctx.quadraticCurveTo(-r * 0.18, r * 0.48, r * 0.14, r * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Snout scars & nostril
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = Math.max(1.2, r * 0.028);
    ctx.beginPath();
    ctx.moveTo(r * 0.78, -r * 0.2);
    ctx.lineTo(r * 0.9, -r * 0.15);
    ctx.moveTo(r * 0.82, -r * 0.14);
    ctx.lineTo(r * 0.92, -r * 0.1);
    ctx.stroke();

    // Expressive yellow Bruce eye
    drawPixarEye(ctx, r * 0.58, -r * 0.18, r * 0.17, {
      mood: mood,
      iris: '#fde047',
      t: t
    });

    // Heavy brow ridge (or raised sheepish brow when bonked)
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.8, r * 0.06);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (isBonked) {
      ctx.moveTo(r * 0.42, -r * 0.38);
      ctx.quadraticCurveTo(r * 0.56, -r * 0.46, r * 0.72, -r * 0.34);
    } else {
      ctx.moveTo(r * 0.42, -r * 0.38);
      ctx.lineTo(r * 0.74, -r * 0.26);
    }
    ctx.stroke();

    // Funny blushed cheeks + spinning cartoon stars when bonked/stunned!
    if (isBonked) {
      ctx.fillStyle = 'rgba(244, 114, 182, 0.55)';
      ctx.beginPath();
      safeEllipse(ctx, r * 0.55, r * 0.05, r * 0.13, r * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let s = 0; s < 3; s++) {
        const ang = t * 5 + (s * Math.PI * 2) / 3;
        const sx = r * 0.65 + Math.cos(ang) * r * 0.36;
        const sy = -r * 0.58 + Math.sin(ang) * r * 0.12;
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = Math.max(1, r * 0.025);
        drawStar(ctx, sx, sy, r * 0.11, r * 0.05, 5, t * 4 + s);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  function paintTurtle(ctx, r, t, isSquirt, mood) {
    ctx.save();
    const bob = Math.sin(t * 4) * 0.08;
    const flap = Math.sin(t * (isSquirt ? 8 : 4.5)) * 0.25;

    // Back flipper
    ctx.save();
    ctx.translate(-r * 0.55, r * 0.28);
    ctx.rotate(-0.3 - flap * 0.4);
    ctx.fillStyle = isSquirt ? '#4ade80' : '#4d7c0f';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = Math.max(1.3, r * 0.06);
    ctx.beginPath();
    safeEllipse(ctx, -r * 0.2, r * 0.12, r * 0.28, r * 0.14, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Domed shell
    const shGrad = ctx.createRadialGradient(-r * 0.15, -r * 0.25, r * 0.1, -r * 0.1, -r * 0.05, r * 0.9);
    shGrad.addColorStop(0, isSquirt ? '#86efac' : '#84cc16');
    shGrad.addColorStop(0.55, isSquirt ? '#22c55e' : '#2d8a4e');
    shGrad.addColorStop(1, '#14532d');
    ctx.fillStyle = shGrad;
    ctx.strokeStyle = '#052e16';
    ctx.lineWidth = Math.max(1.5, r * 0.07);
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, r * 0.18);
    ctx.bezierCurveTo(-r * 0.72, -r * 0.78, r * 0.32, -r * 0.78, r * 0.42, r * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Scutes pattern on shell
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
    ctx.lineWidth = Math.max(1.1, r * 0.045);
    ctx.beginPath();
    safeEllipse(ctx, -r * 0.18, -r * 0.22, r * 0.28, r * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Cream belly rim
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = Math.max(1.2, r * 0.055);
    ctx.beginPath();
    safeEllipse(ctx, -r * 0.16, r * 0.24, r * 0.58, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.save();
    ctx.translate(r * 0.56, -r * 0.04 + bob * r);
    ctx.fillStyle = isSquirt ? '#4ade80' : '#65a30d';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = Math.max(1.4, r * 0.065);
    ctx.beginPath();
    safeEllipse(ctx, 0, 0, isSquirt ? r * 0.36 : r * 0.34, isSquirt ? r * 0.34 : r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute spots on head
    ctx.fillStyle = isSquirt ? '#16a34a' : '#3f6212';
    ctx.beginPath();
    safeArc(ctx, -r * 0.1, -r * 0.14, r * 0.06, 0, Math.PI * 2);
    safeArc(ctx, -r * 0.18, -r * 0.02, r * 0.045, 0, Math.PI * 2);
    ctx.fill();

    // Eye (relaxed half-lid for Crush, huge bright eyes for Squirt!)
    const eyeR = isSquirt ? r * 0.16 : r * 0.13;
    drawPixarEye(ctx, r * 0.12, -r * 0.06, eyeR, {
      mood: mood,
      iris: isSquirt ? '#15803d' : '#a16207',
      t: t
    });
    if (!isSquirt && mood !== 'scared') {
      // Chill half-closed surfer eyelid
      ctx.fillStyle = '#65a30d';
      ctx.beginPath();
      safeArc(ctx, r * 0.12, -r * 0.06, eyeR * 1.05, Math.PI * 1.05, Math.PI * 1.95);
      ctx.closePath();
      ctx.fill();
    }

    // Smile
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = Math.max(1.2, r * 0.055);
    ctx.beginPath();
    ctx.moveTo(r * 0.06, r * 0.12);
    ctx.quadraticCurveTo(r * 0.22, r * 0.22, r * 0.32, r * 0.08);
    ctx.stroke();
    ctx.restore();

    // Long front wing flipper
    ctx.save();
    ctx.translate(r * 0.18, r * 0.2);
    ctx.rotate(0.2 + flap);
    ctx.fillStyle = isSquirt ? '#4ade80' : '#65a30d';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = Math.max(1.4, r * 0.06);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-r * 0.1, r * 0.56, -r * 0.48, r * 0.52);
    ctx.quadraticCurveTo(-r * 0.28, r * 0.18, -r * 0.12, -r * 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  function paintMrRay(ctx, r, t, mood) {
    ctx.save();
    const wingBeat = Math.sin(t * 4) * 0.18;

    // Long slender tail
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = Math.max(2, r * 0.08);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.72, 0);
    ctx.quadraticCurveTo(-r * 1.15, Math.sin(t * 4) * r * 0.25, -r * 1.45, r * 0.08);
    ctx.stroke();

    // Sweeping diamond eagle-ray wings
    const rg = ctx.createLinearGradient(0, -r * 0.85, 0, r * 0.7);
    rg.addColorStop(0, '#3b82f6');
    rg.addColorStop(0.55, '#1d4ed8');
    rg.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = rg;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.5, r * 0.06);

    ctx.beginPath();
    ctx.moveTo(r * 0.85, 0);
    ctx.quadraticCurveTo(r * 0.28, -r * (0.88 + wingBeat), -r * 0.35, -r * (0.95 + wingBeat));
    ctx.quadraticCurveTo(-r * 0.45, -r * 0.25, -r * 0.78, 0);
    ctx.quadraticCurveTo(-r * 0.45, r * 0.25, -r * 0.35, r * (0.95 - wingBeat));
    ctx.quadraticCurveTo(r * 0.28, r * (0.88 - wingBeat), r * 0.85, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pale aqua polka-dots on wings
    ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
    const spots = [
      [-0.18, -0.45, 0.09], [-0.32, -0.24, 0.08], [0.05, -0.32, 0.075],
      [-0.18, 0.45, 0.09], [-0.32, 0.24, 0.08], [0.05, 0.32, 0.075],
      [-0.45, 0, 0.08]
    ];
    for (let i = 0; i < spots.length; i++) {
      ctx.beginPath();
      safeArc(ctx, r * spots[i][0], r * spots[i][1], r * spots[i][2], 0, Math.PI * 2);
      ctx.fill();
    }

    // Friendly wide eyes & warm smile
    drawPixarEye(ctx, r * 0.42, -r * 0.22, r * 0.16, { mood: mood, iris: '#0284c7', t: t });
    drawPixarEye(ctx, r * 0.42, r * 0.22, r * 0.16, { mood: mood, iris: '#0284c7', t: t });
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = Math.max(1.5, r * 0.06);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r * 0.56, -r * 0.14);
    ctx.quadraticCurveTo(r * 0.68, 0, r * 0.56, r * 0.14);
    ctx.stroke();

    ctx.restore();
  }

  function paintGenericFriend(ctx, kind, r, t, mood) {
    ctx.save();

    if (kind === 'pearl') {
      // Pink flapjack octopus!
      for (let i = -2; i <= 2; i++) {
        const ax = i * r * 0.28;
        const wave = Math.sin(t * 5 + i) * r * 0.08;
        ctx.fillStyle = '#f472b6';
        ctx.strokeStyle = '#831843';
        ctx.lineWidth = Math.max(1.2, r * 0.06);
        ctx.beginPath();
        safeEllipse(ctx, ax, r * 0.52 + wave, r * 0.16, r * 0.28, i * 0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      const og = safeRadGrad(ctx, -r * 0.2, -r * 0.2, r * 0.1, 0, 0, r * 0.8);
      og.addColorStop(0, '#fbcfe8');
      og.addColorStop(1, '#ec4899');
      ctx.fillStyle = og;
      ctx.strokeStyle = '#831843';
      ctx.lineWidth = Math.max(1.5, r * 0.07);
      ctx.beginPath();
      safeEllipse(ctx, 0, -r * 0.04, r * 0.72, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Cute darker pink spots
      ctx.fillStyle = '#db2777';
      ctx.beginPath();
      safeArc(ctx, -r * 0.35, -r * 0.32, r * 0.09, 0, Math.PI * 2);
      safeArc(ctx, r * 0.34, -r * 0.36, r * 0.07, 0, Math.PI * 2);
      ctx.fill();
      drawPixarEye(ctx, -r * 0.22, 0, r * 0.19, { mood: mood, iris: '#701a75', t: t });
      drawPixarEye(ctx, r * 0.24, 0, r * 0.19, { mood: mood, iris: '#701a75', t: t });
      ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
      ctx.beginPath();
      safeEllipse(ctx, -r * 0.38, r * 0.16, r * 0.1, r * 0.06, 0, 0, Math.PI * 2);
      safeEllipse(ctx, r * 0.4, r * 0.16, r * 0.1, r * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#831843';
      ctx.lineWidth = Math.max(1.3, r * 0.06);
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, r * 0.2);
      ctx.quadraticCurveTo(0, r * 0.32, r * 0.12, r * 0.2);
      ctx.stroke();

    } else if (kind === 'squishy') {
      // Cute glowing pink baby jellyfish
      ctx.strokeStyle = '#f9a8d4';
      ctx.lineWidth = Math.max(1.8, r * 0.08);
      ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        const tx = i * r * 0.22;
        ctx.beginPath();
        ctx.moveTo(tx, r * 0.1);
        ctx.quadraticCurveTo(tx + Math.sin(t * 5 + i) * r * 0.18, r * 0.45, tx, r * 0.78);
        ctx.stroke();
      }
      const jg = safeRadGrad(ctx, 0, -r * 0.25, r * 0.1, 0, -r * 0.1, r * 0.78);
      jg.addColorStop(0, '#fdf2f8');
      jg.addColorStop(0.55, '#f472b6');
      jg.addColorStop(1, '#db2777');
      ctx.fillStyle = jg;
      ctx.strokeStyle = '#9d174d';
      ctx.lineWidth = Math.max(1.4, r * 0.065);
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, r * 0.12);
      ctx.bezierCurveTo(-r * 0.72, -r * 0.85, r * 0.72, -r * 0.85, r * 0.72, r * 0.12);
      ctx.quadraticCurveTo(0, r * 0.28, -r * 0.72, r * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawPixarEye(ctx, -r * 0.2, -r * 0.14, r * 0.16, { mood: mood, iris: '#831843', t: t });
      drawPixarEye(ctx, r * 0.22, -r * 0.14, r * 0.16, { mood: mood, iris: '#831843', t: t });
      ctx.strokeStyle = '#831843';
      ctx.lineWidth = Math.max(1.2, r * 0.055);
      ctx.beginPath();
      ctx.moveTo(-r * 0.08, r * 0.02);
      ctx.quadraticCurveTo(0, r * 0.12, r * 0.08, r * 0.02);
      ctx.stroke();

    } else if (kind === 'sheldon') {
      // Cute golden-peach seahorse
      ctx.fillStyle = '#fb923c';
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = Math.max(1.4, r * 0.065);
      // Fluttering back fin
      ctx.save();
      ctx.translate(-r * 0.28, 0);
      ctx.rotate(Math.sin(t * 14) * 0.35);
      ctx.fillStyle = '#fed7aa';
      ctx.beginPath();
      safeEllipse(ctx, -r * 0.14, 0, r * 0.18, r * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      // Seahorse S-body + curled tail
      const sg = ctx.createLinearGradient(0, -r * 0.8, 0, r * 0.8);
      sg.addColorStop(0, '#fdba74');
      sg.addColorStop(1, '#ea580c');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(r * 0.1, -r * 0.72);
      ctx.quadraticCurveTo(r * 0.45, -r * 0.55, r * 0.32, -r * 0.22);
      ctx.lineTo(r * 0.62, -r * 0.25); // snout
      ctx.lineTo(r * 0.62, -r * 0.12);
      ctx.lineTo(r * 0.22, -r * 0.08);
      ctx.quadraticCurveTo(r * 0.44, r * 0.28, r * 0.05, r * 0.52);
      ctx.quadraticCurveTo(-r * 0.34, r * 0.85, -r * 0.42, r * 0.52);
      ctx.quadraticCurveTo(-r * 0.15, r * 0.45, -r * 0.1, r * 0.24);
      ctx.quadraticCurveTo(-r * 0.32, -r * 0.12, -r * 0.18, -r * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawPixarEye(ctx, r * 0.16, -r * 0.38, r * 0.16, { mood: mood, iris: '#9a3412', t: t });

    } else if (kind === 'peach') {
      // Bright pink starfish with 5 rounded arms
      const pg = safeRadGrad(ctx, 0, 0, r * 0.1, 0, 0, r * 0.9);
      pg.addColorStop(0, '#fda4af');
      pg.addColorStop(1, '#e11d48');
      ctx.fillStyle = pg;
      ctx.strokeStyle = '#881337';
      ctx.lineWidth = Math.max(1.5, r * 0.07);
      drawStar(ctx, 0, 0, r * 0.92, r * 0.42, 5, Math.sin(t * 2) * 0.06);
      ctx.fill();
      ctx.stroke();
      // Little light-pink dots on arms
      ctx.fillStyle = '#ffe4e6';
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        ctx.beginPath();
        safeArc(ctx, Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58, r * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
      drawPixarEye(ctx, -r * 0.18, -r * 0.08, r * 0.14, { mood: mood, iris: '#881337', t: t });
      drawPixarEye(ctx, r * 0.18, -r * 0.08, r * 0.14, { mood: mood, iris: '#881337', t: t });
      ctx.strokeStyle = '#881337';
      ctx.lineWidth = Math.max(1.3, r * 0.06);
      ctx.beginPath();
      ctx.moveTo(-r * 0.12, r * 0.12);
      ctx.quadraticCurveTo(0, r * 0.24, r * 0.12, r * 0.12);
      ctx.stroke();

    } else if (kind === 'bloat') {
      // Spiky-cute round pufferfish Bloat!
      const spk = 12;
      ctx.fillStyle = '#fde68a';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = Math.max(1.2, r * 0.055);
      for (let i = 0; i < spk; i++) {
        const a = (i * Math.PI * 2) / spk;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.12) * r * 0.78, Math.sin(a - 0.12) * r * 0.78);
        ctx.lineTo(Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02);
        ctx.lineTo(Math.cos(a + 0.12) * r * 0.78, Math.sin(a + 0.12) * r * 0.78);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      const bg = safeRadGrad(ctx, -r * 0.2, -r * 0.3, r * 0.1, 0, 0, r * 0.9);
      bg.addColorStop(0, '#fef3c7');
      bg.addColorStop(0.55, '#f59e0b');
      bg.addColorStop(1, '#b45309');
      ctx.fillStyle = bg;
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = Math.max(1.5, r * 0.07);
      ctx.beginPath();
      safeArc(ctx, 0, 0, r * 0.84, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Cream tummy
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      safeEllipse(ctx, 0, r * 0.38, r * 0.54, r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      drawPixarEye(ctx, r * 0.18, -r * 0.18, r * 0.2, { mood: mood, iris: '#78350f', t: t });
      drawPixarEye(ctx, r * 0.5, -r * 0.16, r * 0.17, { mood: mood, iris: '#78350f', t: t });
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      safeEllipse(ctx, r * 0.44, r * 0.15, r * 0.1, r * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();

    } else if (kind === 'gill') {
      // Black & white striped Moorish idol with yellow accent & streamer!
      ctx.save();
      // Tail
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, 0);
      ctx.lineTo(-r * 0.95, -r * 0.38);
      ctx.lineTo(-r * 0.85, 0);
      ctx.lineTo(-r * 0.95, r * 0.38);
      ctx.closePath();
      ctx.fill();
      // Long sweeping dorsal pennant
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, r * 0.1);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.05, -r * 0.65);
      ctx.quadraticCurveTo(-r * 0.45, -r * 1.15, -r * 0.95, -r * 0.85 + Math.sin(t * 4) * r * 0.15);
      ctx.stroke();

      // Disc body
      ctx.beginPath();
      ctx.moveTo(r * 0.92, r * 0.05); // pointed snout
      ctx.quadraticCurveTo(r * 0.45, -r * 0.72, -r * 0.48, -r * 0.58);
      ctx.quadraticCurveTo(-r * 0.72, 0, -r * 0.48, r * 0.58);
      ctx.quadraticCurveTo(r * 0.38, r * 0.7, r * 0.92, r * 0.05);
      ctx.closePath();
      ctx.fillStyle = '#f8fafc';
      ctx.fill();

      ctx.save();
      ctx.clip();
      // Bold black bands
      ctx.fillStyle = '#111827';
      ctx.fillRect(r * 0.12, -r, r * 0.3, r * 2);
      ctx.fillRect(-r * 0.65, -r, r * 0.34, r * 2);
      // Yellow saddle accent
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-r * 0.31, -r, r * 0.43, r * 0.45);
      ctx.restore();

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(1.5, r * 0.065);
      ctx.stroke();

      // Cool eye & tiny scar
      drawPixarEye(ctx, r * 0.28, -r * 0.12, r * 0.17, { mood: mood, iris: '#475569', t: t });
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = Math.max(1.2, r * 0.04);
      ctx.beginPath();
      ctx.moveTo(r * 0.42, 0);
      ctx.lineTo(r * 0.54, r * 0.12);
      ctx.stroke();
      ctx.restore();

    } else if (kind === 'nigel') {
      // Friendly white-and-grey pelican!
      // Wings & body
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = Math.max(1.5, r * 0.065);
      ctx.beginPath();
      safeEllipse(ctx, -r * 0.1, r * 0.1, r * 0.68, r * 0.56, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Slate grey wing feather accent
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      safeEllipse(ctx, -r * 0.22, r * 0.14, r * 0.42, r * 0.26, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Head
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      safeArc(ctx, r * 0.24, -r * 0.32, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Big golden-orange pelican beak pouch
      const bk = ctx.createLinearGradient(r * 0.35, -r * 0.4, r * 1.0, r * 0.1);
      bk.addColorStop(0, '#fbbf24');
      bk.addColorStop(1, '#ea580c');
      ctx.fillStyle = bk;
      ctx.beginPath();
      ctx.moveTo(r * 0.4, -r * 0.38);
      ctx.lineTo(r * 1.05, -r * 0.22);
      ctx.quadraticCurveTo(r * 0.82, r * 0.22, r * 0.35, -r * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawPixarEye(ctx, r * 0.28, -r * 0.38, r * 0.14, { mood: mood, iris: '#0f766e', t: t });

    } else if (kind === 'anchor' || kind === 'chum') {
      const isHammer = kind === 'anchor';
      const topC = isHammer ? '#64748b' : '#38bdf8';
      const botC = isHammer ? '#334155' : '#0369a1';
      // Tail
      ctx.fillStyle = botC;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(1.4, r * 0.06);
      ctx.beginPath();
      ctx.moveTo(-r * 0.65, 0);
      ctx.lineTo(-r * 1.05, -r * 0.42);
      ctx.lineTo(-r * 0.85, 0);
      ctx.lineTo(-r * 1.02, r * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Dorsal
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, -r * 0.38);
      ctx.lineTo(-r * 0.02, -r * 0.82);
      ctx.lineTo(r * 0.18, -r * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Body
      const sg = ctx.createLinearGradient(0, -r * 0.5, 0, r * 0.5);
      sg.addColorStop(0, topC);
      sg.addColorStop(1, botC);
      ctx.fillStyle = sg;
      ctx.beginPath();
      safeEllipse(ctx, 0, 0, r * 0.85, r * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Cream belly
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      safeEllipse(ctx, r * 0.05, r * 0.22, r * 0.64, r * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();

      if (isHammer) {
        // Wide T-hammer head
        ctx.fillStyle = topC;
        rr(ctx, r * 0.45, -r * 0.48, r * 0.36, r * 0.96, r * 0.15);
        ctx.fill();
        ctx.stroke();
        drawPixarEye(ctx, r * 0.64, -r * 0.34, r * 0.14, { mood: mood, iris: '#facc15', t: t });
        drawPixarEye(ctx, r * 0.64, r * 0.34, r * 0.14, { mood: mood, iris: '#facc15', t: t });
      } else {
        drawPixarEye(ctx, r * 0.45, -r * 0.12, r * 0.16, { mood: mood, iris: '#facc15', t: t });
      }
      // Goofy toothy grin
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(r * 0.3, r * 0.1);
      ctx.quadraticCurveTo(r * 0.52, r * 0.28, r * 0.72, r * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

    } else if (kind === 'shelly') {
      // Cute lavender spiral shell + smiling coral snail head
      ctx.fillStyle = '#fb7185';
      ctx.strokeStyle = '#881337';
      ctx.lineWidth = Math.max(1.4, r * 0.06);
      ctx.beginPath();
      safeEllipse(ctx, r * 0.1, r * 0.32, r * 0.68, r * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Spiral shell
      const shg = safeRadGrad(ctx, -r * 0.2, -r * 0.15, r * 0.1, -r * 0.15, -r * 0.05, r * 0.65);
      shg.addColorStop(0, '#f3e8ff');
      shg.addColorStop(1, '#9333ea');
      ctx.fillStyle = shg;
      ctx.beginPath();
      safeArc(ctx, -r * 0.15, -r * 0.02, r * 0.54, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#581c87';
      ctx.beginPath();
      safeArc(ctx, -r * 0.15, -r * 0.02, r * 0.28, 0, Math.PI * 1.5);
      ctx.stroke();
      // Head & eye stalks
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      safeArc(ctx, r * 0.5, r * 0.08, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawPixarEye(ctx, r * 0.44, -r * 0.22, r * 0.14, { mood: mood, iris: '#be185d', t: t });
      drawPixarEye(ctx, r * 0.62, -r * 0.18, r * 0.13, { mood: mood, iris: '#be185d', t: t });

    } else {
      // Tropical reef fish variants: tad, bubbles, goggles, moonfish, flip, or fallback
      let cTop = '#fde047', cBot = '#eab308', outline = '#713f12';
      let rx = 0.82, ry = 0.68;
      if (kind === 'moonfish') {
        cTop = '#93c5fd'; cBot = '#3b82f6'; outline = '#1e3a8a'; rx = 0.72; ry = 0.82;
      } else if (kind === 'goggles') {
        cTop = '#5eead4'; cBot = '#0d9488'; outline = '#134e4a';
      } else if (kind === 'flip') {
        cTop = '#fb7185'; cBot = '#e11d48'; outline = '#881337'; rx = 0.92; ry = 0.56;
      }

      // Tail
      ctx.save();
      ctx.translate(-r * rx * 0.85, 0);
      ctx.rotate(Math.sin(t * 7) * 0.22);
      ctx.fillStyle = cTop;
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.3, r * 0.06);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-r * 0.5, -r * 0.38);
      ctx.lineTo(-r * 0.42, 0);
      ctx.lineTo(-r * 0.5, r * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Body
      const fg = ctx.createLinearGradient(0, -r * ry, 0, r * ry);
      fg.addColorStop(0, cTop);
      fg.addColorStop(1, cBot);
      ctx.fillStyle = fg;
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.4, r * 0.065);
      ctx.beginPath();
      safeEllipse(ctx, 0, 0, r * rx, r * ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (kind === 'tad') {
        // Butterflyfish bold dark vertical stripe
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(r * 0.22, -r * 0.52, r * 0.18, r * 1.04);
      } else if (kind === 'flip') {
        // Golden racing stripe
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-r * 0.5, -r * 0.1, r * 1.0, r * 0.2);
      }

      drawPixarEye(ctx, r * 0.42, -r * 0.12, r * 0.2, { mood: mood, iris: outline, t: t });

      if (kind === 'goggles') {
        // Oversized aqua swim goggles!
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = Math.max(1.8, r * 0.08);
        ctx.beginPath();
        ctx.moveTo(-r * 0.68, -r * 0.12);
        ctx.lineTo(r * 0.24, -r * 0.12);
        ctx.stroke();
        ctx.fillStyle = 'rgba(125, 211, 252, 0.42)';
        ctx.strokeStyle = '#0284c7';
        ctx.beginPath();
        safeArc(ctx, r * 0.42, -r * 0.12, r * 0.27, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (kind === 'bubbles') {
        // Pursed "o" bubble mouth!
        ctx.fillStyle = '#9a3412';
        ctx.beginPath();
        safeArc(ctx, r * 0.72, r * 0.12, r * 0.1, 0, Math.PI * 2);
        ctx.fill();
        drawBubble(ctx, r * 1.02, -r * 0.08, r * 0.14, 0.85);
      } else {
        ctx.strokeStyle = outline;
        ctx.lineWidth = Math.max(1.3, r * 0.06);
        ctx.beginPath();
        ctx.moveTo(r * 0.52, r * 0.15);
        ctx.quadraticCurveTo(r * 0.66, r * 0.25, r * 0.76, r * 0.12);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  function paintCharacter(ctx, kind, r, t, opts) {
    const o = opts || {};
    const mood = o.mood || 'happy';
    if (kind === 'nemo') return paintClownfish(ctx, r, t, o);
    if (kind === 'marlin') return paintClownfish(ctx, r, t, Object.assign({}, o, { isMarlin: true }));
    if (kind === 'dory') return paintDory(ctx, r, t, o);
    if (kind === 'bruce') return paintBruce(ctx, r, t, o);
    if (kind === 'crush') return paintTurtle(ctx, r, t, false, mood);
    if (kind === 'squirt') return paintTurtle(ctx, r, t, true, mood);
    if (kind === 'mrray') return paintMrRay(ctx, r, t, mood);
    return paintGenericFriend(ctx, kind, r, t, mood);
  }

  // ============================================================================
  // API 2: drawCharacterIcon(ctx, kind, cx, cy, r, t, mood)
  // ============================================================================
  function drawCharacterIcon(ctx, kind, cx, cy, r, t, mood) {
    const rad = Math.max(4, r || 24);
    const time = t || 0;
    ctx.save();
    ctx.translate(cx, cy);

    if (mood === 'silhouette') {
      // Mysterious glowing deep-blue bubble silhouette with golden '?' glint
      const bg = safeRadGrad(ctx, -rad * 0.25, -rad * 0.25, rad * 0.1, 0, 0, rad);
      bg.addColorStop(0, '#164e7a');
      bg.addColorStop(1, '#071b33');
      ctx.fillStyle = bg;
      ctx.beginPath();
      safeArc(ctx, 0, 0, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
      ctx.lineWidth = Math.max(1.5, rad * 0.08);
      ctx.stroke();

      // Subtle golden question glint
      const pulse = 0.6 + 0.4 * Math.sin(time * 4);
      ctx.fillStyle = 'rgba(253, 224, 71, ' + (0.45 + 0.35 * pulse) + ')';
      ctx.font = 'bold ' + Math.round(rad * 0.9) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, rad * 0.04);
      ctx.restore();
      return;
    }

    // Soft glowing ocean portrait medallion
    const mg = safeRadGrad(ctx, -rad * 0.25, -rad * 0.3, rad * 0.1, 0, 0, rad);
    mg.addColorStop(0, 'rgba(224, 247, 255, 0.92)');
    mg.addColorStop(0.65, 'rgba(56, 189, 248, 0.42)');
    mg.addColorStop(1, 'rgba(14, 116, 144, 0.65)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    safeArc(ctx, 0, 0, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = Math.max(1.4, rad * 0.075);
    ctx.stroke();

    const charR = kind === 'bruce' ? rad * 0.52 : kind === 'mrray' ? rad * 0.56 : rad * 0.62;
    const offsetX = kind === 'bruce' ? -rad * 0.05 : 0;
    ctx.translate(offsetX, Math.sin(time * 3.2) * rad * 0.04);
    paintCharacter(ctx, kind, charR, time, { mood: mood || 'happy', jawOpen: 0.25 });

    ctx.restore();
  }

  // ============================================================================
  // Backdrops, Sunbeams, & Parallax Scenery
  // ============================================================================
  function drawSunbeams(ctx, viewW, viewH, t, colorHex, intensity) {
    if (intensity <= 0.02) return;
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const baseX = (i * 0.22 - 0.05) * viewW + Math.sin(t * 0.45 + i * 1.7) * 45;
      const topW = 55 + (i % 3) * 32;
      const botW = topW * 2.6;
      const drift = 160 + (i % 2) * 70;
      const alpha = (0.065 + 0.035 * Math.sin(t * 0.9 + i * 2.1)) * intensity;
      const g = ctx.createLinearGradient(baseX, 0, baseX + drift, viewH * 0.9);
      g.addColorStop(0, 'rgba(' + colorHex + ', ' + (alpha * 1.45).toFixed(3) + ')');
      g.addColorStop(0.65, 'rgba(' + colorHex + ', ' + (alpha * 0.55).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(' + colorHex + ', 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(baseX, 0);
      ctx.lineTo(baseX + topW, 0);
      ctx.lineTo(baseX + drift + botW, viewH);
      ctx.lineTo(baseX + drift - botW * 0.25, viewH);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDistantFishSchool(ctx, viewW, camX, t, count, yBase, speed, color) {
    ctx.save();
    ctx.fillStyle = color;
    for (let i = 0; i < count; i++) {
      const span = viewW + 240;
      const rawX = (i * 190 - camX * 0.22 + t * speed + hash01(i) * 80) % span;
      const fx = rawX < 0 ? rawX + span - 120 : rawX - 120;
      const fy = yBase + Math.sin(t * 2.1 + i * 1.4) * 18 + (i % 3) * 16;
      const s = 7 + (i % 3) * 2.5;
      ctx.beginPath();
      safeEllipse(ctx, fx, fy, s, s * 0.48, 0, 0, Math.PI * 2);
      ctx.moveTo(fx - s * 0.8, fy);
      ctx.lineTo(fx - s * 1.35, fy - s * 0.42);
      ctx.lineTo(fx - s * 1.35, fy + s * 0.42);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawParallaxBackdrop(ctx, theme, viewW, viewH, camX, t) {
    // Compute theme-specific smooth blends
    const sharkSunnyMix = theme === 'sharks'
      ? clamp((camX + viewW * 0.55 - 3720) / 520, 0, 1)
      : 0;
    const tankReefMix = theme === 'tank'
      ? clamp((camX + viewW * 0.5 - 2250) / 420, 0, 1)
      : 0;

    // 1. Ocean vertical gradient
    let topC = '#38d9f5', midC = '#0ea5e9', botC = '#0369a1';
    if (theme === 'jelly') {
      topC = '#3b82f6'; midC = '#312e81'; botC = '#1e1b4b';
    } else if (theme === 'sharks') {
      topC = mixColor('#0a2b46', '#38d9f5', sharkSunnyMix);
      midC = mixColor('#061c33', '#0ea5e9', sharkSunnyMix);
      botC = mixColor('#041322', '#0369a1', sharkSunnyMix);
    } else if (theme === 'eac') {
      topC = '#2dd4bf'; midC = '#059669'; botC = '#064e3b';
    } else if (theme === 'tank') {
      topC = mixColor('#67e8f9', '#38d9f5', tankReefMix);
      midC = mixColor('#06b6d4', '#0ea5e9', tankReefMix);
      botC = mixColor('#0e7490', '#0369a1', tankReefMix);
    }

    const bg = ctx.createLinearGradient(0, 0, 0, viewH);
    bg.addColorStop(0, topC);
    bg.addColorStop(0.52, midC);
    bg.addColorStop(1, botC);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, viewW, viewH);

    // 2. Volumetric Sunbeams / God Rays
    if (theme === 'sharks') {
      drawSunbeams(ctx, viewW, viewH, t, '110, 231, 183', lerp(0.38, 0.0, sharkSunnyMix));
      drawSunbeams(ctx, viewW, viewH, t, '254, 240, 138', sharkSunnyMix * 0.95);
    } else if (theme === 'jelly') {
      drawSunbeams(ctx, viewW, viewH, t, '192, 132, 252', 0.45);
    } else if (theme === 'eac') {
      drawSunbeams(ctx, viewW, viewH, t, '167, 243, 208', 0.8);
    } else {
      drawSunbeams(ctx, viewW, viewH, t, '254, 249, 195', 0.95);
    }

    // 3. Far Parallax Layer (0.14x)
    ctx.save();
    if (theme === 'reef' || (theme === 'tank' && tankReefMix > 0.1) || (theme === 'sharks' && sharkSunnyMix > 0.2)) {
      const alpha = theme === 'reef' ? 0.35 : theme === 'tank' ? 0.35 * tankReefMix : 0.35 * sharkSunnyMix;
      ctx.fillStyle = 'rgba(14, 116, 144, ' + alpha.toFixed(3) + ')';
      const span = 420;
      const startI = Math.floor((camX * 0.14) / span) - 1;
      const endI = startI + Math.ceil(viewW / span) + 3;
      for (let i = startI; i <= endI; i++) {
        const px = i * span - camX * 0.14;
        const h = 150 + hash01(i * 3) * 140;
        ctx.beginPath();
        ctx.moveTo(px - 60, viewH);
        ctx.quadraticCurveTo(px + 90, viewH - h, px + 210, viewH - h * 0.65);
        ctx.quadraticCurveTo(px + 330, viewH - h * 1.05, px + 470, viewH);
        ctx.closePath();
        ctx.fill();
      }
    }

    if (theme === 'tank' && tankReefMix < 0.95) {
      // Dentist's bright aquarium background: distant colorful castle/tiki silhouettes & gentle blinds glow
      ctx.save();
      ctx.globalAlpha = (1 - tankReefMix) * 0.25;
      ctx.fillStyle = '#083344';
      const castleX = 480 - camX * 0.14;
      rr(ctx, castleX, 340, 190, 380, 12);
      ctx.fill();
      rr(ctx, castleX + 25, 280, 50, 80, 6);
      ctx.fill();
      rr(ctx, castleX + 115, 270, 50, 90, 6);
      ctx.fill();
      const tikiX = 1150 - camX * 0.14;
      rr(ctx, tikiX, 390, 110, 330, 24);
      ctx.fill();
      ctx.restore();
    }

    if (theme === 'jelly') {
      // Distant glowing pink jellyfish silhouettes drifting in parallax
      for (let i = 0; i < 8; i++) {
        const jx = ((i * 260 - camX * 0.18 + t * 12) % (viewW + 240)) - 120;
        const fx = jx < -120 ? jx + viewW + 240 : jx;
        const fy = 150 + (i % 4) * 105 + Math.sin(t * 1.4 + i) * 24;
        const jr = 22 + (i % 3) * 12;
        ctx.save();
        ctx.globalAlpha = 0.28 + 0.1 * Math.sin(t * 2 + i);
        const jg = safeRadGrad(ctx, fx, fy, 2, fx, fy, jr * 1.4);
        jg.addColorStop(0, '#fbcfe8');
        jg.addColorStop(0.55, '#ec4899');
        jg.addColorStop(1, 'rgba(236, 72, 153, 0)');
        ctx.fillStyle = jg;
        ctx.beginPath();
        safeArc(ctx, fx, fy, jr * 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(244, 114, 182, 0.55)';
        ctx.beginPath();
        safeArc(ctx, fx, fy, jr, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    if (theme === 'sharks' && sharkSunnyMix < 0.95) {
      // Sunken ship silhouettes & tethered silhouette mines in far abyss
      ctx.save();
      ctx.globalAlpha = (1 - sharkSunnyMix) * 0.42;
      ctx.fillStyle = '#020b17';
      const shipX = 420 - camX * 0.12;
      ctx.beginPath();
      ctx.moveTo(shipX, 520);
      ctx.lineTo(shipX + 340, 470);
      ctx.lineTo(shipX + 290, 620);
      ctx.lineTo(shipX + 30, 650);
      ctx.closePath();
      ctx.fill();
      // Silhouette tethered mines
      for (let m = 0; m < 6; m++) {
        const mx = 220 + m * 310 - ((camX * 0.18) % 1860);
        const my = 170 + (m % 3) * 75 + Math.sin(t * 1.3 + m) * 8;
        ctx.strokeStyle = 'rgba(2, 11, 23, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx, viewH);
        ctx.stroke();
        ctx.beginPath();
        safeArc(ctx, mx, my, 20, 0, Math.PI * 2);
        ctx.fill();
        for (let k = 0; k < 6; k++) {
          const ka = (k * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(mx + Math.cos(ka) * 18, my + Math.sin(ka) * 18);
          ctx.lineTo(mx + Math.cos(ka) * 28, my + Math.sin(ka) * 28);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    if (theme === 'eac') {
      // Sweeping distant current streaks + gliding sea turtle silhouettes!
      ctx.save();
      ctx.strokeStyle = 'rgba(167, 243, 208, 0.22)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      for (let s = 0; s < 5; s++) {
        const sx = ((s * 340 - camX * 0.2 + t * 85) % (viewW + 400)) - 200;
        const sy = 140 + s * 95;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + 130, sy - 24, sx + 260, sy + 10);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(6, 78, 59, 0.35)';
      for (let tt = 0; tt < 4; tt++) {
        const tx = ((tt * 410 - camX * 0.16 + t * 50) % (viewW + 300)) - 150;
        const ty = 180 + tt * 90 + Math.sin(t * 2 + tt) * 12;
        ctx.save();
        ctx.translate(tx, ty);
        safeEllipse(ctx, 0, 0, 22, 12, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        safeEllipse(ctx, 22, -2, 8, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.restore();

    // 4. Tiny darting background fish schools
    if (theme === 'reef' || theme === 'eac' || (theme === 'tank' && tankReefMix > 0.35)) {
      drawDistantFishSchool(ctx, viewW, camX, t, 14, 190, 32, 'rgba(255, 255, 255, 0.22)');
    }
  }

  // ============================================================================
  // Water Surface, Seabed, Platforms & World Environment
  // ============================================================================
  function drawWaterSurface(ctx, L, camX, viewW, t) {
    const sy = L && L.surfaceY != null ? L.surfaceY : 70;
    const x0 = camX - 64;
    const x1 = camX + viewW + 64;

    ctx.save();
    // Bright sunlit air/surface shimmer above surfaceY
    const sky = ctx.createLinearGradient(0, 0, 0, sy + 18);
    sky.addColorStop(0, 'rgba(224, 247, 255, 0.52)');
    sky.addColorStop(1, 'rgba(125, 211, 252, 0.08)');
    ctx.fillStyle = sky;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x1, 0);
    for (let x = x1; x >= x0; x -= 32) {
      const wy = sy + Math.sin(x * 0.018 + t * 2.4) * 5 + Math.cos(x * 0.009 - t * 1.7) * 3;
      ctx.lineTo(x, wy);
    }
    ctx.closePath();
    ctx.fill();

    // Sparkling surface crest line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = x0; x <= x1; x += 24) {
      const wy = sy + Math.sin(x * 0.018 + t * 2.4) * 5 + Math.cos(x * 0.009 - t * 1.7) * 3;
      if (x === x0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();

    // Tank glass reflection lines for Scene 5 (x < 2450)
    if (L && L.theme === 'tank' && x0 < 2520) {
      const rightEdge = Math.min(x1, 2450);
      if (rightEdge > x0) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 18;
        for (let gx = Math.floor(x0 / 480) * 480; gx < rightEdge; gx += 480) {
          ctx.beginPath();
          ctx.moveTo(gx, sy);
          ctx.lineTo(gx - 180, 720);
          ctx.stroke();
        }
        // Glass rim border at x = 2450 opening into the ocean!
        if (x1 > 2380 && x0 < 2540) {
          const wg = ctx.createLinearGradient(2440, 0, 2465, 0);
          wg.addColorStop(0, 'rgba(186, 230, 253, 0.55)');
          wg.addColorStop(1, 'rgba(186, 230, 253, 0)');
          ctx.fillStyle = wg;
          ctx.fillRect(2440, sy, 25, 650);
        }
      }
    }
    ctx.restore();
  }

  function drawSeabed(ctx, L, camX, viewW, t) {
    const groundFn = L && typeof L.groundY === 'function' ? L.groundY : function () { return 645; };
    const x0 = Math.floor((camX - 64) / 32) * 32;
    const x1 = camX + viewW + 96;
    const isTank = L && L.theme === 'tank';
    const isSharks = L && L.theme === 'sharks';

    // Sample points every 32px
    const pts = [];
    for (let x = x0; x <= x1; x += 32) {
      pts.push({ x: x, y: groundFn(x) });
    }
    if (pts.length < 2) return;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.lineTo(pts[pts.length - 1].x, 760);
    ctx.lineTo(pts[0].x, 760);
    ctx.closePath();

    // Sand / Aquarium Pebble gradient
    const midX = (x0 + x1) * 0.5;
    let sandTop = '#fde68a', sandBot = '#d97706';
    if (isTank) {
      const m = clamp((midX - 2350) / 300, 0, 1);
      sandTop = mixColor('#c084fc', '#fde68a', m);
      sandBot = mixColor('#6b21a8', '#d97706', m);
    } else if (isSharks) {
      const m = clamp((midX - 3750) / 450, 0, 1);
      sandTop = mixColor('#334155', '#fde68a', m);
      sandBot = mixColor('#0f172a', '#d97706', m);
    }

    const sg = ctx.createLinearGradient(0, 560, 0, 740);
    sg.addColorStop(0, sandTop);
    sg.addColorStop(1, sandBot);
    ctx.fillStyle = sg;
    ctx.fill();

    // Animated caustic light wave along the crest
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const cy = p.y + 3 + Math.sin(p.x * 0.04 + t * 2.5) * 2.5;
      if (i === 0) ctx.moveTo(p.x, cy);
      else ctx.lineTo(p.x, cy);
    }
    ctx.stroke();

    // Decorative pebbles, shells, starfish, and swaying sea-grass blades
    for (let i = 0; i < pts.length; i += 2) {
      const p = pts[i];
      const h = hash01(p.x * 0.13);
      if (isTank && p.x < 2450) {
        // Colorful aquarium pebbles
        const cols = ['#ec4899', '#22d3ee', '#a855f7', '#f472b6'];
        ctx.fillStyle = cols[Math.floor(h * cols.length) % cols.length];
        ctx.beginPath();
        safeEllipse(ctx, p.x + 8, p.y + 12, 8, 5, h, 0, Math.PI * 2);
        ctx.fill();
      } else if (h < 0.36) {
        // Swaying sea-grass cluster
        ctx.strokeStyle = isSharks && p.x < 3850 ? '#065f46' : '#10b981';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        for (let b = -1; b <= 1; b++) {
          const sway = Math.sin(t * 2.2 + p.x * 0.02 + b) * 10;
          ctx.beginPath();
          ctx.moveTo(p.x + b * 7, p.y + 4);
          ctx.quadraticCurveTo(p.x + b * 8 + sway * 0.5, p.y - 24, p.x + b * 10 + sway, p.y - 44 - (b === 0 ? 10 : 0));
          ctx.stroke();
        }
      } else if (h > 0.78) {
        // Tiny decorative starfish or shell
        ctx.fillStyle = h > 0.9 ? '#fda4af' : '#fef3c7';
        if (h > 0.9) {
          drawStar(ctx, p.x + 6, p.y + 12, 9, 4.5, 5, h * 3);
          ctx.fill();
        } else {
          ctx.beginPath();
          safeEllipse(ctx, p.x + 6, p.y + 10, 7, 5, 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawPlatforms(ctx, platforms, camX, viewW, t) {
    if (!platforms || !platforms.length) return;
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      const pw = p.w || 140;
      const ph = p.h || 28;
      if (p.x + pw < camX - 100 || p.x > camX + viewW + 100) continue;

      const kind = p.kind || 'coral';
      ctx.save();
      if (kind === 'deck') {
        // Weathered sunken wooden planks with rivets
        const wg = ctx.createLinearGradient(p.x, p.y, p.x, p.y + ph);
        wg.addColorStop(0, '#78553a');
        wg.addColorStop(1, '#452c1a');
        ctx.fillStyle = wg;
        rr(ctx, p.x, p.y, pw, ph, 6);
        ctx.fill();
        ctx.strokeStyle = '#29180d';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Plank seams & brass rivets
        ctx.strokeStyle = 'rgba(41, 24, 13, 0.55)';
        for (let sx = p.x + 36; sx < p.x + pw - 12; sx += 36) {
          ctx.beginPath();
          ctx.moveTo(sx, p.y + 2);
          ctx.lineTo(sx, p.y + ph - 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#fbbf24';
        for (let rx = p.x + 14; rx < p.x + pw - 8; rx += 36) {
          ctx.beginPath();
          safeArc(ctx, rx, p.y + ph * 0.5, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        let cTop = '#fb7185', cBot = '#be123c', cRim = '#fecdd3';
        if (kind === 'staghorn') {
          cTop = '#2dd4bf'; cBot = '#0f766e'; cRim = '#ccfbf1';
        } else if (kind === 'rock') {
          cTop = '#64748b'; cBot = '#1e293b'; cRim = '#94a3b8';
        } else if (kind === 'pebble') {
          cTop = '#c084fc'; cBot = '#7e22ce'; cRim = '#f3e8ff';
        }

        const cg = ctx.createLinearGradient(p.x, p.y, p.x, p.y + ph);
        cg.addColorStop(0, cTop);
        cg.addColorStop(1, cBot);
        ctx.fillStyle = cg;
        rr(ctx, p.x, p.y, pw, ph, Math.min(18, ph * 0.5));
        ctx.fill();

        // Organic coral bumps along top ridge
        const bumps = Math.max(3, Math.floor(pw / 32));
        for (let b = 0; b < bumps; b++) {
          const bx = p.x + ((b + 0.5) / bumps) * pw;
          const br = 8 + (b % 2) * 4;
          ctx.beginPath();
          safeArc(ctx, bx, p.y + 2, br, Math.PI, 0);
          ctx.fill();
        }

        // Specular top highlight
        ctx.strokeStyle = cRim;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x + 12, p.y + 5);
        ctx.lineTo(p.x + pw - 12, p.y + 5);
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Tiny glowing polyp dots
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        for (let dx = p.x + 20; dx < p.x + pw - 16; dx += 26) {
          ctx.beginPath();
          safeArc(ctx, dx, p.y + ph * 0.55 + Math.sin(dx) * 3, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  // ============================================================================
  // EAC Currents, Geysers, Bouncers, Rings, Pearls, Chests
  // ============================================================================
  function drawCurrents(ctx, currents, camX, viewW, t) {
    if (!currents || !currents.length) return;
    for (let i = 0; i < currents.length; i++) {
      const c = currents[i];
      const pts = c.points || c.pts;
      if (!pts || pts.length < 2) continue;
      const w = c.width || 68;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Outer emerald-cyan glow ribbon
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.28)';
      ctx.lineWidth = w * 1.15;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let p = 1; p < pts.length; p++) {
        ctx.lineTo(pts[p].x, pts[p].y);
      }
      ctx.stroke();

      // Inner bright aqua stream
      ctx.strokeStyle = 'rgba(110, 231, 183, 0.42)';
      ctx.lineWidth = w * 0.55;
      ctx.stroke();

      // Animated flowing chevron sparkles along segments
      for (let p = 0; p < pts.length - 1; p++) {
        const a = pts[p], b = pts[p + 1];
        const dx = b.x - a.x, dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const ang = Math.atan2(dy, dx);
        const step = 95;
        const offset = ((t * 170) % step);
        for (let d = offset; d < len; d += step) {
          const cx = a.x + (dx / len) * d;
          const cy = a.y + (dy / len) * d;
          if (cx < camX - 60 || cx > camX + viewW + 60) continue;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ang);
          ctx.strokeStyle = 'rgba(236, 253, 245, 0.85)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-8, -10);
          ctx.lineTo(6, 0);
          ctx.lineTo(-8, 10);
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.restore();
    }
  }

  function drawGeysers(ctx, geysers, camX, viewW, t) {
    if (!geysers || !geysers.length) return;
    for (let i = 0; i < geysers.length; i++) {
      const g = geysers[i];
      if (g.x < camX - 100 || g.x > camX + viewW + 100) continue;
      const h = g.h || 240;
      const w = g.w || 46;

      ctx.save();
      // Rising shimmering stream column
      const col = ctx.createLinearGradient(g.x, g.y, g.x, g.y - h);
      col.addColorStop(0, 'rgba(125, 211, 252, 0.48)');
      col.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(g.x - w * 0.35, g.y);
      ctx.lineTo(g.x + w * 0.35, g.y);
      ctx.lineTo(g.x + w * 0.72, g.y - h);
      ctx.lineTo(g.x - w * 0.72, g.y - h);
      ctx.closePath();
      ctx.fill();

      // Animated rising bubbles
      for (let b = 0; b < 7; b++) {
        const prog = ((t * 0.9 + b / 7 + (g.phase || 0)) % 1);
        const by = g.y - prog * h;
        const bx = g.x + Math.sin(t * 4 + b * 2) * (w * 0.25);
        drawBubble(ctx, bx, by, (1 - prog * 0.4) * (5 + (b % 3) * 2.5), 0.75 * (1 - prog * 0.6));
      }

      // Rocky thermal vent base
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(g.x - w * 0.65, g.y + 14);
      ctx.lineTo(g.x - w * 0.38, g.y - 10);
      ctx.lineTo(g.x + w * 0.38, g.y - 10);
      ctx.lineTo(g.x + w * 0.65, g.y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawBouncers(ctx, bouncers, camX, viewW, t) {
    if (!bouncers || !bouncers.length) return;
    for (let i = 0; i < bouncers.length; i++) {
      const b = bouncers[i];
      const r = b.r || 36;
      if (b.x + r * 2 < camX - 80 || b.x - r * 2 > camX + viewW + 80) continue;

      const sq = b.squash || 0;
      const sx = 1 + sq * 0.35;
      const sy = 1 - sq * 0.28;
      const kind = b.kind || 'jelly';

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(sx, sy);

      if (kind === 'sponge') {
        // Bright sunny bouncy sea sponge with pores!
        const sg = safeRadGrad(ctx, -r * 0.2, -r * 0.2, r * 0.1, 0, 0, r);
        sg.addColorStop(0, '#fef08a');
        sg.addColorStop(1, '#eab308');
        ctx.fillStyle = sg;
        ctx.strokeStyle = '#a16207';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        safeEllipse(ctx, 0, 0, r * 1.05, r * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ca8a04';
        const pores = [[-0.45, -0.25, 0.12], [0.38, -0.3, 0.1], [-0.2, 0.35, 0.11], [0.45, 0.22, 0.12]];
        for (let p = 0; p < pores.length; p++) {
          ctx.beginPath();
          safeArc(ctx, r * pores[p][0], r * pores[p][1], r * pores[p][2], 0, Math.PI * 2);
          ctx.fill();
        }
        drawPixarEye(ctx, -r * 0.2, -r * 0.05, r * 0.16, { iris: '#713f12', t: t });
        drawPixarEye(ctx, r * 0.2, -r * 0.05, r * 0.16, { iris: '#713f12', t: t });

      } else if (kind === 'bloat') {
        paintGenericFriend(ctx, 'bloat', r, t, 'happy');

      } else if (kind === 'mine_float') {
        // Goofy cartoony rubber-bumper naval mine float
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, r * 0.7);
        ctx.lineTo(0, r * 3.5);
        ctx.stroke();

        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.5;
        for (let k = 0; k < 8; k++) {
          const ka = (k * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ka - 0.14) * r * 0.8, Math.sin(ka - 0.14) * r * 0.8);
          ctx.lineTo(Math.cos(ka) * r * 1.18, Math.sin(ka) * r * 1.18);
          ctx.lineTo(Math.cos(ka + 0.14) * r * 0.8, Math.sin(ka + 0.14) * r * 0.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        const mg = safeRadGrad(ctx, -r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 0.9);
        mg.addColorStop(0, '#94a3b8');
        mg.addColorStop(0.55, '#475569');
        mg.addColorStop(1, '#1e293b');
        ctx.fillStyle = mg;
        ctx.beginPath();
        safeArc(ctx, 0, 0, r * 0.88, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Cute warning stripe
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        safeArc(ctx, 0, 0, r * 0.22, 0, Math.PI * 2);
        ctx.fill();

      } else {
        // Gorgeous translucent glowing magenta-pink jellyfish bell!
        const pulse = Math.sin(t * 3.4 + (b.phase || i)) * 0.06;
        // Outer radial glow
        const glow = safeRadGrad(ctx, 0, -r * 0.1, r * 0.2, 0, 0, r * 1.45);
        glow.addColorStop(0, 'rgba(244, 114, 182, 0.48)');
        glow.addColorStop(1, 'rgba(236, 72, 153, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        safeArc(ctx, 0, 0, r * 1.45, 0, Math.PI * 2);
        ctx.fill();

        // Trailing wavy ribbons
        ctx.strokeStyle = 'rgba(249, 168, 212, 0.78)';
        ctx.lineWidth = Math.max(2.5, r * 0.1);
        ctx.lineCap = 'round';
        for (let tIdx = -2; tIdx <= 2; tIdx++) {
          const rx = tIdx * r * 0.24;
          ctx.beginPath();
          ctx.moveTo(rx, r * 0.15);
          ctx.bezierCurveTo(
            rx + Math.sin(t * 4 + tIdx) * r * 0.22, r * 0.55,
            rx - Math.cos(t * 4 + tIdx) * r * 0.22, r * 0.85,
            rx + Math.sin(t * 3 + tIdx) * r * 0.15, r * 1.18
          );
          ctx.stroke();
        }

        // Jellyfish bell
        const jg = safeRadGrad(ctx, -r * 0.15, -r * 0.35, r * 0.1, 0, 0, r);
        jg.addColorStop(0, 'rgba(253, 242, 248, 0.92)');
        jg.addColorStop(0.45, 'rgba(244, 114, 182, 0.85)');
        jg.addColorStop(1, 'rgba(219, 39, 119, 0.9)');
        ctx.fillStyle = jg;
        ctx.strokeStyle = '#fdf2f8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-r * (1.02 + pulse), r * 0.16);
        ctx.bezierCurveTo(-r * (1.02 + pulse), -r * 1.05, r * (1.02 + pulse), -r * 1.05, r * (1.02 + pulse), r * 0.16);
        ctx.quadraticCurveTo(0, r * 0.32, -r * (1.02 + pulse), r * 0.16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Cute friendly eyes
        drawPixarEye(ctx, -r * 0.25, -r * 0.16, r * 0.15, { iris: '#9d174d', t: t });
        drawPixarEye(ctx, r * 0.25, -r * 0.16, r * 0.15, { iris: '#9d174d', t: t });
      }

      ctx.restore();
    }
  }

  function drawRings(ctx, rings, camX, viewW, t) {
    if (!rings || !rings.length) return;
    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i];
      const r = ring.r || 38;
      if (ring.x + r < camX - 60 || ring.x - r > camX + viewW + 60) continue;

      ctx.save();
      ctx.translate(ring.x, ring.y);
      if (ring.angle) ctx.rotate(ring.angle);

      const spin = t * 3 + i;
      // Glowing outer aura
      const aura = safeRadGrad(ctx, 0, 0, r * 0.4, 0, 0, r * 1.35);
      aura.addColorStop(0, 'rgba(56, 189, 248, 0)');
      aura.addColorStop(0.65, 'rgba(34, 211, 238, 0.35)');
      aura.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      safeArc(ctx, 0, 0, r * 1.35, 0, Math.PI * 2);
      ctx.fill();

      // Spinning aqua-gold bubble ring
      ctx.strokeStyle = ring.triggered ? 'rgba(253, 224, 71, 0.95)' : '#22d3ee';
      ctx.lineWidth = 7;
      ctx.beginPath();
      safeEllipse(ctx, 0, 0, r * 0.6, r, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      safeEllipse(ctx, 0, 0, r * 0.56, r * 0.94, 0, spin, spin + Math.PI * 1.2);
      ctx.stroke();

      // Animated forward chevron (») inside!
      const chevPulse = Math.sin(t * 6) * 4;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let c = -1; c <= 0; c++) {
        const cx = c * 11 + chevPulse;
        ctx.beginPath();
        ctx.moveTo(cx - 5, -10);
        ctx.lineTo(cx + 5, 0);
        ctx.lineTo(cx - 5, 10);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawPearls(ctx, pearls, camX, viewW, t) {
    if (!pearls || !pearls.length) return;
    for (let i = 0; i < pearls.length; i++) {
      const p = pearls[i];
      if (p.collected) continue;
      const r = p.r || 13;
      if (p.x + r * 2 < camX - 40 || p.x - r * 2 > camX + viewW + 40) continue;

      const py = p.y + Math.sin(t * 3.2 + i * 1.3) * 5;
      ctx.save();
      ctx.translate(p.x, py);

      // Tiny shimmering rainbow halo
      const halo = safeRadGrad(ctx, 0, 0, r * 0.2, 0, 0, r * 1.8);
      halo.addColorStop(0, 'rgba(255, 255, 255, 0.7)');
      halo.addColorStop(0.55, 'rgba(244, 114, 182, 0.28)');
      halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      safeArc(ctx, 0, 0, r * 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Iridescent pearl body
      const pg = safeRadGrad(ctx, -r * 0.32, -r * 0.35, r * 0.1, 0, 0, r);
      pg.addColorStop(0, '#ffffff');
      pg.addColorStop(0.45, '#fbcfe8');
      pg.addColorStop(0.8, '#bae6fd');
      pg.addColorStop(1, '#c084fc');
      ctx.fillStyle = pg;
      ctx.beginPath();
      safeArc(ctx, 0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Crisp white specular dot
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      safeArc(ctx, -r * 0.34, -r * 0.34, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawChests(ctx, chests, camX, viewW, t) {
    if (!chests || !chests.length) return;
    for (let i = 0; i < chests.length; i++) {
      const c = chests[i];
      const w = c.w || 68;
      const h = c.h || 50;
      if (c.x + w < camX - 60 || c.x - w > camX + viewW + 60) continue;

      ctx.save();
      ctx.translate(c.x, c.y);

      if (c.opened) {
        // Warm golden light radiating from open clam/chest!
        const glow = safeRadGrad(ctx, 0, -h * 0.2, 4, 0, -h * 0.2, w * 0.9);
        glow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
        glow.addColorStop(0.55, 'rgba(250, 204, 21, 0.35)');
        glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        safeArc(ctx, 0, -h * 0.2, w * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }

      if (c.kind === 'clam') {
        // Giant fluted purple clamshell!
        const cg = ctx.createLinearGradient(0, -h, 0, h * 0.3);
        cg.addColorStop(0, '#d8b4fe');
        cg.addColorStop(1, '#7e22ce');
        ctx.fillStyle = cg;
        ctx.strokeStyle = '#4c1d95';
        ctx.lineWidth = 2.5;
        // Bottom shell
        ctx.beginPath();
        safeEllipse(ctx, 0, h * 0.18, w * 0.52, h * 0.26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Pearl inside when closed or glowing when open
        if (!c.opened) {
          ctx.fillStyle = '#fef9c3';
          ctx.beginPath();
          safeArc(ctx, 0, h * 0.04, 11, 0, Math.PI * 2);
          ctx.fill();
        }

        // Top fluted lid
        ctx.save();
        ctx.translate(0, h * 0.05);
        ctx.rotate(c.opened ? -0.95 : -0.18 + Math.sin(t * 2 + i) * 0.04);
        ctx.fillStyle = cg;
        ctx.beginPath();
        safeEllipse(ctx, 0, -h * 0.24, w * 0.5, h * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        // Golden treasure chest
        ctx.fillStyle = '#92400e';
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 2.5;
        rr(ctx, -w * 0.48, -h * 0.25, w * 0.96, h * 0.55, 6);
        ctx.fill();
        ctx.stroke();
        // Gold trim bands
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-w * 0.34, -h * 0.25, 8, h * 0.55);
        ctx.fillRect(w * 0.26, -h * 0.25, 8, h * 0.55);

        // Lid
        ctx.save();
        ctx.translate(-w * 0.48, -h * 0.25);
        ctx.rotate(c.opened ? -0.95 : 0);
        ctx.fillStyle = '#b45309';
        rr(ctx, 0, -h * 0.35, w * 0.96, h * 0.35, 10);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  // ============================================================================
  // Props, Goal & Hiding/Found Friends
  // ============================================================================
  function drawAnemone(ctx, x, y, w, h, t, isHome) {
    ctx.save();
    ctx.translate(x, y);
    const tentacles = isHome ? 13 : 9;
    for (let i = 0; i < tentacles; i++) {
      const frac = i / (tentacles - 1) - 0.5;
      const bx = frac * (w || 90);
      const sway = Math.sin(t * 2.5 + i * 0.8) * 14;
      const th = (h || 65) * (0.78 + 0.28 * Math.sin(i * 1.9));
      const tg = ctx.createLinearGradient(bx, 0, bx + sway, -th);
      tg.addColorStop(0, isHome ? '#fb7185' : '#f472b6');
      tg.addColorStop(1, isHome ? '#fda4af' : '#fbcfe8');
      ctx.strokeStyle = tg;
      ctx.lineWidth = isHome ? 12 : 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx, 8);
      ctx.quadraticCurveTo(bx + sway * 0.5, -th * 0.55, bx + sway, -th);
      ctx.stroke();

      // Glowing coral tip
      ctx.fillStyle = '#ffe4e6';
      ctx.beginPath();
      safeArc(ctx, bx + sway, -th, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Marlin peeking & waving at home_anemone!
    if (isHome) {
      ctx.save();
      ctx.translate(0, -32 + Math.sin(t * 2.8) * 4);
      paintCharacter(ctx, 'marlin', 24, t, { mood: 'happy' });
      ctx.restore();
    }
    ctx.restore();
  }

  function drawCoralArchHalf(ctx, p, isFront) {
    const w = p.w || 180;
    const h = p.h || 240;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (!isFront) {
      // Back arch behind actors
      const bg = ctx.createLinearGradient(-w * 0.5, -h, w * 0.5, 0);
      bg.addColorStop(0, '#9f1239');
      bg.addColorStop(1, '#4c0519');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(-w * 0.65, 20);
      ctx.bezierCurveTo(-w * 0.72, -h * 1.15, w * 0.72, -h * 1.15, w * 0.65, 20);
      ctx.lineTo(w * 0.36, 20);
      ctx.bezierCurveTo(w * 0.36, -h * 0.68, -w * 0.36, -h * 0.68, -w * 0.36, 20);
      ctx.closePath();
      ctx.fill();
    } else {
      // Front rocky-coral rim drawn IN FRONT of Nemo & Bruce's wedged snout!
      const fg = ctx.createLinearGradient(0, -h, 0, 20);
      fg.addColorStop(0, '#fb7185');
      fg.addColorStop(0.6, '#e11d48');
      fg.addColorStop(1, '#881337');
      ctx.fillStyle = fg;
      ctx.strokeStyle = '#4c0519';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-w * 0.42, 20);
      ctx.bezierCurveTo(-w * 0.44, -h * 0.82, w * 0.44, -h * 0.82, w * 0.42, 20);
      ctx.lineTo(w * 0.25, 20);
      ctx.bezierCurveTo(w * 0.24, -h * 0.58, -w * 0.24, -h * 0.58, -w * 0.25, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawProps(ctx, props, state, camX, viewW, t, frontPass) {
    if (!props || !props.length) return;
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.x < camX - 380 || p.x > camX + viewW + 380) continue;

      if (p.kind === 'coral_arch') {
        drawCoralArchHalf(ctx, p, frontPass);
        continue;
      }
      if (frontPass) continue; // Only coral_arch front rim goes in frontPass

      if (p.kind === 'home_anemone' || p.kind === 'anemone') {
        drawAnemone(ctx, p.x, p.y, p.w || 100, p.h || 70, t, p.kind === 'home_anemone');

      } else if (p.kind === 'sub_wreck') {
        // Dramatic tilted rusty-navy sunken submarine nose & conning tower
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(-0.14);
        const sg = ctx.createLinearGradient(-160, -140, 160, 120);
        sg.addColorStop(0, '#334155');
        sg.addColorStop(0.55, '#1e293b');
        sg.addColorStop(1, '#0f172a');
        ctx.fillStyle = sg;
        ctx.strokeStyle = '#020617';
        ctx.lineWidth = 4;
        // Main hull
        ctx.beginPath();
        safeEllipse(ctx, 0, 0, 210, 92, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Conning tower
        rr(ctx, -45, -148, 90, 74, 12);
        ctx.fill();
        ctx.stroke();
        // Glowing portholes
        for (let ph = -1; ph <= 1; ph++) {
          ctx.fillStyle = '#fde047';
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 3;
          ctx.beginPath();
          safeArc(ctx, ph * 70, -12, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        // Dark open hatch
        ctx.fillStyle = '#020617';
        ctx.beginPath();
        safeEllipse(ctx, 115, 6, 36, 44, 0, 0, Math.PI * 2);
        ctx.fill();
        // Two eerie glowing yellow eyes peeking when shark is waiting!
        if (state && state.shark && state.shark.state === 'waiting') {
          const blink = Math.sin(t * 2.2) > 0.94 ? 0.2 : 1;
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          safeEllipse(ctx, 105, -4, 7, 5 * blink, 0, 0, Math.PI * 2);
          safeEllipse(ctx, 125, -4, 7, 5 * blink, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

      } else if (p.kind === 'volcano') {
        // Iconic Mount Wannahockaloogie tiki-volcano!
        const w = p.w || 160;
        const h = p.h || 170;
        ctx.save();
        ctx.translate(p.x, p.y);
        // Warm glowing lava-light from crater
        const lg = safeRadGrad(ctx, 0, -h, 8, 0, -h - 20, w * 0.9);
        lg.addColorStop(0, 'rgba(251, 146, 60, 0.85)');
        lg.addColorStop(0.5, 'rgba(249, 115, 22, 0.3)');
        lg.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        safeArc(ctx, 0, -h, w * 0.9, 0, Math.PI * 2);
        ctx.fill();

        // Volcano cone
        const vg = ctx.createLinearGradient(0, -h, 0, 10);
        vg.addColorStop(0, '#78350f');
        vg.addColorStop(1, '#292524');
        ctx.fillStyle = vg;
        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-w * 0.56, 12);
        ctx.lineTo(-w * 0.22, -h);
        ctx.lineTo(w * 0.22, -h);
        ctx.lineTo(w * 0.56, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glowing crater rim
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        safeEllipse(ctx, 0, -h, w * 0.22, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        // Carved tiki face on volcano front
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        safeArc(ctx, -18, -h * 0.52, 8, 0, Math.PI * 2);
        safeArc(ctx, 18, -h * 0.52, 8, 0, Math.PI * 2);
        ctx.fill();
        rr(ctx, -20, -h * 0.3, 40, 14, 5);
        ctx.fill();

        // Rising warm lava-lit bubbles!
        for (let b = 0; b < 5; b++) {
          const prog = (t * 0.75 + b * 0.2) % 1;
          drawBubble(ctx, Math.sin(t * 3 + b) * 14, -h - prog * 95, 7 - prog * 3, 0.85 * (1 - prog));
        }
        ctx.restore();

      } else if (p.kind === 'tiki') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = '#92400e';
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 2.5;
        rr(ctx, -26, -110, 52, 118, 12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        safeArc(ctx, -10, -76, 6, 0, Math.PI * 2);
        safeArc(ctx, 10, -76, 6, 0, Math.PI * 2);
        ctx.fill();
        rr(ctx, -14, -50, 28, 12, 4);
        ctx.fill();
        ctx.restore();

      } else if (p.kind === 'kelp_tall') {
        ctx.save();
        ctx.translate(p.x, p.y);
        const kh = p.h || 220;
        ctx.strokeStyle = '#059669';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 8);
        for (let ky = 0; ky <= kh; ky += 28) {
          const sway = Math.sin(t * 2 + ky * 0.03 + p.x * 0.01) * 16 * (ky / kh);
          ctx.lineTo(sway, -ky);
        }
        ctx.stroke();
        ctx.fillStyle = '#34d399';
        for (let ky = 30; ky < kh; ky += 36) {
          const sway = Math.sin(t * 2 + ky * 0.03 + p.x * 0.01) * 16 * (ky / kh);
          const side = ((ky / 36) % 2 === 0) ? 1 : -1;
          ctx.beginPath();
          safeEllipse(ctx, sway + side * 14, -ky, 14, 6, side * 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

      } else if (p.kind === 'crush_guide' || p.kind === 'nigel' || p.kind === 'gill') {
        const ck = p.kind === 'crush_guide' ? 'crush' : p.kind;
        ctx.save();
        ctx.translate(p.x, p.y + Math.sin(t * 2.5 + i) * 6);
        paintCharacter(ctx, ck, p.r || 32, t, { mood: 'happy' });
        ctx.restore();
      }
    }
  }

  function drawFriends(ctx, friends, camX, viewW, t) {
    if (!friends || !friends.length) return;
    for (let i = 0; i < friends.length; i++) {
      const f = friends[i];
      if (f.follow) continue; // Followers are rendered via state.followers
      if (f.x < camX - 100 || f.x > camX + viewW + 100) continue;

      ctx.save();
      ctx.translate(f.x, f.y);

      if (!f.found) {
        // Gently wiggling hiding spot + bright bobbing '?' bubble & peeking eyes!
        const wiggle = Math.sin(t * 4.5 + i * 1.7) * 0.08;
        ctx.save();
        ctx.rotate(wiggle);
        const hk = f.hideKind || 'clam';
        if (hk === 'kelp') {
          ctx.fillStyle = '#10b981';
          ctx.strokeStyle = '#064e3b';
          ctx.lineWidth = 2;
          for (let b = -1; b <= 1; b++) {
            ctx.beginPath();
            safeEllipse(ctx, b * 12, -12, 12, 30, b * 0.18, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else if (hk === 'sponge') {
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#a16207';
          ctx.lineWidth = 2;
          ctx.beginPath();
          safeEllipse(ctx, 0, 0, 30, 26, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (hk === 'anemone') {
          drawAnemone(ctx, 0, 22, 54, 46, t, false);
        } else if (hk === 'porthole') {
          ctx.fillStyle = '#334155';
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 4;
          ctx.beginPath();
          safeArc(ctx, 0, 0, 28, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (hk === 'eddy') {
          ctx.strokeStyle = '#6ee7b7';
          ctx.lineWidth = 4;
          ctx.beginPath();
          safeArc(ctx, 0, 0, 28, t * 4, t * 4 + Math.PI * 1.5);
          ctx.stroke();
        } else {
          // Clam hiding spot
          ctx.fillStyle = '#c084fc';
          ctx.strokeStyle = '#581c87';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          safeEllipse(ctx, 0, 4, 30, 22, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        // Cute peeking eyes!
        drawPixarEye(ctx, -9, -2, 6, { iris: '#0f172a', t: t });
        drawPixarEye(ctx, 9, -2, 6, { iris: '#0f172a', t: t });
        ctx.restore();

        // Bright bobbing '?' speech bubble so a 3-year-old spots them immediately!
        const qy = -46 + Math.sin(t * 4 + i) * 5;
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = '#ca8a04';
        ctx.lineWidth = 2;
        ctx.beginPath();
        safeArc(ctx, 0, qy, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#713f12';
        ctx.font = 'bold 19px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', 0, qy + 1);
      } else {
        // Found stationary friend waving cheerfully with happy sparkles!
        const bob = Math.sin(t * 4.2 + i) * 5;
        ctx.translate(0, bob);
        paintCharacter(ctx, f.kind || 'tad', 26, t, { mood: 'celebrate' });
        ctx.fillStyle = '#fde047';
        drawStar(ctx, -26, -26, 7, 3, 4, t * 3);
        ctx.fill();
        drawStar(ctx, 28, -22, 6, 2.5, 4, -t * 3);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawGoal(ctx, goal, camX, viewW, t) {
    if (!goal) return;
    if (goal.x < camX - 240 || goal.x > camX + viewW + 240) return;

    ctx.save();
    ctx.translate(goal.x, goal.y);

    // Warm celebratory beacon glow
    const glow = safeRadGrad(ctx, 0, 0, 12, 0, 0, 130);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.52)');
    glow.addColorStop(0.6, 'rgba(56, 189, 248, 0.22)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    safeArc(ctx, 0, 0, 130, 0, Math.PI * 2);
    ctx.fill();

    const kind = goal.kind || 'mrray';
    if (kind === 'mrray') {
      ctx.translate(0, Math.sin(t * 2.2) * 10);
      paintCharacter(ctx, 'mrray', 62, t, { mood: 'happy' });
    } else if (kind === 'kelp_gate') {
      // Sunlit glowing kelp victory arch!
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      safeArc(ctx, 0, 30, 78, Math.PI, 0);
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 4;
      ctx.stroke();
    } else if (kind === 'sunny_arch') {
      // Bright sunny reef victory buoy + cheering fish
      ctx.fillStyle = '#fb7185';
      ctx.strokeStyle = '#881337';
      ctx.lineWidth = 3;
      ctx.beginPath();
      safeArc(ctx, 0, 10, 56, Math.PI, 0);
      ctx.stroke();
      ctx.save();
      ctx.translate(-35, -35);
      paintCharacter(ctx, 'dory', 22, t, { mood: 'celebrate' });
      ctx.restore();
    } else if (kind === 'crush_exit') {
      // Crush & smiling sea turtles welcoming Nemo with a sparkling vortex!
      ctx.strokeStyle = 'rgba(167, 243, 208, 0.78)';
      ctx.lineWidth = 6;
      for (let r = 28; r <= 76; r += 24) {
        ctx.beginPath();
        safeArc(ctx, 0, 0, r, t * 2 + r, t * 2 + r + Math.PI * 1.4);
        ctx.stroke();
      }
      paintCharacter(ctx, 'crush', 44, t, { mood: 'celebrate' });
      ctx.save();
      ctx.translate(54, -36);
      paintCharacter(ctx, 'squirt', 22, t, { mood: 'celebrate' });
      ctx.restore();
    } else if (kind === 'home_reunion') {
      // Glowing Home Anemone with Marlin (Daddy!), heart bubbles, and cheering reef friends!
      drawAnemone(ctx, 0, 48, 120, 86, t, true);
      for (let h = 0; h < 3; h++) {
        const hy = -55 - ((t * 28 + h * 26) % 70);
        const hx = Math.sin(t * 3 + h * 2) * 26;
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        safeArc(ctx, hx - 5, hy, 6, 0, Math.PI * 2);
        safeArc(ctx, hx + 5, hy, 6, 0, Math.PI * 2);
        ctx.moveTo(hx - 11, hy + 2);
        ctx.lineTo(hx, hy + 14);
        ctx.lineTo(hx + 11, hy + 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // ============================================================================
  // Dynamic Actors: Nemo, Dory, Followers, Shark (Bruce + Anchor + Chum)
  // ============================================================================
  function drawNemoActor(ctx, nemo, t) {
    if (!nemo) return;
    const r = nemo.r || 26;
    const sq = nemo.squash || 0;
    const sx = 1 + sq * 0.25;
    const sy = 1 - sq * 0.22;

    ctx.save();
    ctx.translate(nemo.x, nemo.y);

    // Rainbow slipstream trail when boostTimer > 0!
    if (nemo.boostTimer > 0) {
      const dir = nemo.facing < 0 ? 1 : -1;
      const cols = ['rgba(251,113,133,0.45)', 'rgba(250,204,21,0.45)', 'rgba(56,189,248,0.45)'];
      for (let c = 0; c < cols.length; c++) {
        ctx.strokeStyle = cols[c];
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, (c - 1) * 9);
        ctx.lineTo(dir * (55 + Math.sin(t * 20 + c) * 12), (c - 1) * 12);
        ctx.stroke();
      }
    }

    ctx.save();
    ctx.scale((nemo.facing < 0 ? -1 : 1) * sx, sy);
    if (nemo.angle) ctx.rotate(nemo.angle);

    paintClownfish(ctx, r, t, {
      isMarlin: false,
      tailPhase: nemo.tailPhase,
      luckyFinPhase: nemo.luckyFinPhase,
      blink: nemo.blinkTimer > 0,
      mood: nemo.mood || 'happy'
    });
    ctx.restore();

    // Soft glowing bubble shield when shieldTimer > 0!
    if (nemo.shieldTimer > 0) {
      const pulse = 1 + Math.sin(t * 8) * 0.05;
      drawBubble(ctx, 0, 0, r * 1.48 * pulse, 0.72);
    }
    ctx.restore();
  }

  function drawDoryActor(ctx, dory, t) {
    if (!dory || dory.active === false) return;
    ctx.save();
    ctx.translate(dory.x, dory.y);
    ctx.scale(dory.facing < 0 ? -1 : 1, 1);
    paintDory(ctx, 25, t, {
      tailPhase: dory.tailPhase,
      mood: dory.mood || 'happy'
    });
    ctx.restore();
  }

  function drawFollowers(ctx, followers, t) {
    if (!followers || !followers.length) return;
    for (let i = 0; i < followers.length; i++) {
      const f = followers[i];
      ctx.save();
      ctx.translate(f.x, f.y + Math.sin(t * 4 + (f.phase || i)) * 4);
      ctx.scale(f.facing < 0 ? -1 : 1, 1);
      paintCharacter(ctx, f.kind || 'tad', 18, t + (f.phase || 0), { mood: 'happy' });
      ctx.restore();
    }
  }

  function drawSharkActors(ctx, shark, t) {
    if (!shark) return;
    // Playful background pals Anchor & Chum
    if (shark.anchorX != null && shark.anchorY != null) {
      ctx.save();
      ctx.translate(shark.anchorX, shark.anchorY);
      paintCharacter(ctx, 'anchor', 38, t, { mood: 'happy' });
      ctx.restore();
    }
    if (shark.chumX != null && shark.chumY != null) {
      ctx.save();
      ctx.translate(shark.chumX, shark.chumY);
      paintCharacter(ctx, 'chum', 34, t + 1.2, { mood: 'happy' });
      ctx.restore();
    }

    if (shark.state === 'waiting') return; // Peeking eyes drawn inside sub_wreck!

    const isBonked = shark.state === 'bonked' || shark.bonkTimer > 0 || shark.stunTimer > 0;
    const facing = (shark.vx != null && shark.vx < -5) ? -1 : 1;

    ctx.save();
    ctx.translate(shark.x, shark.y);
    ctx.scale(facing, 1);
    paintBruce(ctx, 88, t, {
      jawOpen: shark.jawOpen != null ? shark.jawOpen : (shark.state === 'chasing' ? 0.55 : 0.2),
      mood: isBonked ? 'bonked' : 'happy'
    });
    ctx.restore();
  }

  // ============================================================================
  // Touch Target Ripple & Particles
  // ============================================================================
  function drawTouchTarget(ctx, touchTarget) {
    if (!touchTarget) return;
    const age = touchTarget.age || 0;
    const alpha = clamp(1 - age / 0.85, 0, 1);
    if (alpha <= 0.01) return;

    ctx.save();
    for (let ring = 0; ring < 2; ring++) {
      const r = 12 + age * 65 + ring * 14;
      ctx.strokeStyle = 'rgba(103, 232, 249, ' + (alpha * (ring === 0 ? 0.85 : 0.45)).toFixed(3) + ')';
      ctx.lineWidth = ring === 0 ? 3.5 : 2;
      ctx.beginPath();
      safeArc(ctx, touchTarget.x, touchTarget.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawParticles(ctx, particles) {
    if (!particles || !particles.length) return;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const maxL = p.maxLife || 1;
      const alpha = clamp((p.life != null ? p.life : maxL) / maxL, 0, 1);
      if (alpha <= 0.01) continue;

      const r = Math.max(1, p.r || 6);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      if (p.rot) ctx.rotate(p.rot);

      if (p.kind === 'bubble') {
        drawBubble(ctx, 0, 0, r, alpha);
      } else if (p.kind === 'sparkle') {
        ctx.fillStyle = p.color || '#fef08a';
        drawStar(ctx, 0, 0, r, r * 0.35, 4, 0);
        ctx.fill();
      } else if (p.kind === 'heart') {
        ctx.fillStyle = p.color || '#fb7185';
        ctx.beginPath();
        safeArc(ctx, -r * 0.4, -r * 0.2, r * 0.45, 0, Math.PI * 2);
        safeArc(ctx, r * 0.4, -r * 0.2, r * 0.45, 0, Math.PI * 2);
        ctx.moveTo(-r * 0.82, 0);
        ctx.lineTo(0, r * 0.88);
        ctx.lineTo(r * 0.82, 0);
        ctx.fill();
      } else if (p.kind === 'ring') {
        ctx.strokeStyle = p.color || '#67e8f9';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        safeArc(ctx, 0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'confetti') {
        ctx.fillStyle = p.color || '#f472b6';
        ctx.fillRect(-r, -r * 0.45, r * 2, r * 0.9);
      } else {
        // 'ink' or 'splash'
        ctx.fillStyle = p.color || (p.kind === 'ink' ? '#1e1b4b' : '#bae6fd');
        ctx.beginPath();
        safeArc(ctx, 0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // ============================================================================
  // API 1: drawWorld(ctx, state, cam)
  // ============================================================================
  function drawWorld(ctx, state, cam) {
    const s = state || {};
    const c = cam || {};
    const L = s.L || { theme: 'reef', width: 4000, surfaceY: 70 };
    const t = s.t || 0;
    const ch = (ctx.canvas && ctx.canvas.height) || 720;
    const cw = (ctx.canvas && ctx.canvas.width) || Math.round((c.w || 1280) * (ch / 720));
    const scale = ch / 720;
    const viewW = c.w || (cw / scale);
    const viewH = 720;
    const camX = c.x || 0;
    const camY = c.y || 0;
    const shakeX = c.shakeX || 0;
    const shakeY = c.shakeY || 0;

    ctx.save();
    ctx.scale(scale, scale);

    // 1. Viewport-space lush ocean backdrop & parallax
    drawParallaxBackdrop(ctx, L.theme || 'reef', viewW, viewH, camX, t);

    // 2. World-space camera transform
    ctx.save();
    ctx.translate(-camX + shakeX, -camY + shakeY);

    drawWaterSurface(ctx, L, camX, viewW, t);
    drawCurrents(ctx, L.currents, camX, viewW, t);
    drawProps(ctx, L.props, s, camX, viewW, t, false);
    drawSeabed(ctx, L, camX, viewW, t);
    drawPlatforms(ctx, L.platforms, camX, viewW, t);
    drawGeysers(ctx, L.geysers, camX, viewW, t);
    drawGoal(ctx, L.goal, camX, viewW, t);
    drawBouncers(ctx, L.bouncers, camX, viewW, t);
    drawRings(ctx, L.rings, camX, viewW, t);
    drawPearls(ctx, L.pearls, camX, viewW, t);
    drawChests(ctx, L.chests, camX, viewW, t);
    drawFriends(ctx, L.friends, camX, viewW, t);

    drawFollowers(ctx, s.followers, t);
    drawDoryActor(ctx, s.dory, t);
    drawSharkActors(ctx, s.shark, t);
    drawNemoActor(ctx, s.nemo, t);

    // Front rocky-coral rim of coral_arch IN FRONT of Nemo & Bruce!
    drawProps(ctx, L.props, s, camX, viewW, t, true);

    drawTouchTarget(ctx, s.touchTarget);
    drawParticles(ctx, s.particles);

    ctx.restore(); // exit world-space
    ctx.restore(); // exit scaled viewport-space back to pixel space

    // 3. Screen-space dramatic pulsing deep-blue-indigo Shark Threat Vignette
    const threat = clamp(s.sharkThreat || 0, 0, 1);
    if (threat > 0.01) {
      ctx.save();
      const pulse = 0.72 + 0.28 * Math.sin(t * 7.5);
      const alpha = clamp(threat * 0.78 * pulse, 0, 0.85);
      const vg = safeRadGrad(
        ctx,
        cw * 0.5, ch * 0.5, Math.min(cw, ch) * 0.25,
        cw * 0.5, ch * 0.5, Math.max(cw, ch) * 0.72
      );
      vg.addColorStop(0, 'rgba(6, 18, 56, 0)');
      vg.addColorStop(0.55, 'rgba(10, 24, 72, ' + (alpha * 0.45).toFixed(3) + ')');
      vg.addColorStop(1, 'rgba(4, 10, 38, ' + alpha.toFixed(3) + ')');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, cw, ch);
      ctx.restore();
    }
  }

  // ============================================================================
  // API 3: drawScenePreview(ctx, sceneDef, w, h, t)
  // ============================================================================
  function drawScenePreview(ctx, sceneDef, w, h, t) {
    const pw = Math.max(40, w || 260);
    const ph = Math.max(40, h || 160);
    const time = t || 0;
    const theme = typeof sceneDef === 'string'
      ? sceneDef
      : (sceneDef && (sceneDef.theme || sceneDef.id)) || 'reef';

    ctx.save();
    // Clip rounded postcard frame
    rr(ctx, 0, 0, pw, ph, 14);
    ctx.clip();

    // Sky/Ocean backdrop scaled to miniature card
    drawParallaxBackdrop(ctx, theme, pw, ph, time * 18, time);

    // Sand or pebble floor strip
    const floorY = ph * 0.8;
    const fg = ctx.createLinearGradient(0, floorY, 0, ph);
    if (theme === 'tank') {
      fg.addColorStop(0, '#c084fc'); fg.addColorStop(1, '#7e22ce');
    } else if (theme === 'sharks') {
      fg.addColorStop(0, '#334155'); fg.addColorStop(1, '#0f172a');
    } else {
      fg.addColorStop(0, '#fde68a'); fg.addColorStop(1, '#d97706');
    }
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.quadraticCurveTo(pw * 0.5, floorY - 10, pw, floorY + 4);
    ctx.lineTo(pw, ph);
    ctx.lineTo(0, ph);
    ctx.closePath();
    ctx.fill();

    // Theme-specific landmark & star character!
    if (theme === 'jelly') {
      drawBouncers(ctx, [{ x: pw * 0.28, y: ph * 0.42 + Math.sin(time * 2) * 5, r: ph * 0.2, kind: 'jelly' }], 0, pw, time);
      ctx.save();
      ctx.translate(pw * 0.66, ph * 0.52 + Math.sin(time * 3) * 5);
      paintCharacter(ctx, 'dory', ph * 0.19, time, { mood: 'happy' });
      ctx.restore();
    } else if (theme === 'sharks') {
      ctx.save();
      ctx.translate(pw * 0.24, ph * 0.62);
      ctx.scale(0.32, 0.32);
      drawProps(ctx, [{ kind: 'sub_wreck', x: 0, y: 0 }], null, -500, 1000, time, false);
      ctx.restore();
      ctx.save();
      ctx.translate(pw * 0.68, ph * 0.5 + Math.sin(time * 2.2) * 4);
      ctx.scale(-1, 1);
      paintCharacter(ctx, 'bruce', ph * 0.24, time, { mood: 'happy', jawOpen: 0.45 });
      ctx.restore();
    } else if (theme === 'eac') {
      drawCurrents(ctx, [{
        points: [{ x: 0, y: ph * 0.65 }, { x: pw * 0.45, y: ph * 0.42 }, { x: pw, y: ph * 0.5 }],
        width: ph * 0.22
      }], 0, pw, time);
      ctx.save();
      ctx.translate(pw * 0.55, ph * 0.46 + Math.sin(time * 3) * 4);
      paintCharacter(ctx, 'crush', ph * 0.22, time, { mood: 'happy' });
      ctx.restore();
    } else if (theme === 'tank') {
      ctx.save();
      ctx.translate(pw * 0.3, floorY + 4);
      ctx.scale(0.45, 0.45);
      drawProps(ctx, [{ kind: 'volcano', x: 0, y: 0, w: 120, h: 135 }], null, -500, 1000, time, false);
      ctx.restore();
      ctx.save();
      ctx.translate(pw * 0.7, ph * 0.5 + Math.sin(time * 3) * 4);
      paintCharacter(ctx, 'marlin', ph * 0.19, time, { mood: 'happy' });
      ctx.restore();
    } else {
      // 'reef'
      drawAnemone(ctx, pw * 0.22, floorY + 6, 56, 42, time, false);
      drawPearls(ctx, [{ x: pw * 0.82, y: ph * 0.35, r: 7 }], 0, pw, time);
      ctx.save();
      ctx.translate(pw * 0.54, ph * 0.48 + Math.sin(time * 3.2) * 5);
      paintCharacter(ctx, 'nemo', ph * 0.21, time, { mood: 'happy' });
      ctx.restore();
    }

    ctx.restore();
  }

  NEMO.Art = {
    drawWorld: drawWorld,
    drawCharacterIcon: drawCharacterIcon,
    drawScenePreview: drawScenePreview
  };
})();
