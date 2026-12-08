(function () {
  'use strict';

  const NEMO = globalThis.NEMO = globalThis.NEMO || {};

  // ==================== Safety & Math Helpers ====================
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function posR(r) {
    return Math.max(0.1, Number.isFinite(r) ? r : 0.1);
  }

  function rr(ctx, x, y, w, h, r) {
    const rw = Math.max(0, w);
    const rh = Math.max(0, h);
    const rad = Math.max(0, Math.min(r || 0, rw * 0.5, rh * 0.5));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + rw, y, x + rw, y + rh, rad);
    ctx.arcTo(x + rw, y + rh, x, y + rh, rad);
    ctx.arcTo(x, y + rh, x, y, rad);
    ctx.arcTo(x, y, x + rw, y, rad);
    ctx.closePath();
  }

  function safeArc(ctx, x, y, r, startAngle, endAngle, ccw) {
    ctx.arc(
      x,
      y,
      posR(r),
      startAngle === undefined ? 0 : startAngle,
      endAngle === undefined ? Math.PI * 2 : endAngle,
      Boolean(ccw)
    );
  }

  function safeEllipse(ctx, x, y, rx, ry, rot, startAngle, endAngle, ccw) {
    ctx.ellipse(
      x,
      y,
      posR(rx),
      posR(ry),
      rot || 0,
      startAngle === undefined ? 0 : startAngle,
      endAngle === undefined ? Math.PI * 2 : endAngle,
      Boolean(ccw)
    );
  }

  function safeRadGrad(ctx, x0, y0, r0, x1, y1, r1) {
    return ctx.createRadialGradient(
      x0,
      y0,
      posR(r0),
      x1,
      y1,
      posR(r1)
    );
  }

  function setDash(ctx, arr, offset) {
    if (typeof ctx.setLineDash === 'function') {
      ctx.setLineDash(arr);
      if (offset !== undefined) ctx.lineDashOffset = offset;
    }
  }

  function hash01(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  function hexToRgb(hex) {
    const h = String(hex || '#000000').replace('#', '');
    const full = h.length === 3
      ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2]
      : h;
    const num = parseInt(full, 16) || 0;
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  function rgbToCss(rgb, a) {
    const r = Math.round(clamp(rgb[0], 0, 255));
    const g = Math.round(clamp(rgb[1], 0, 255));
    const b = Math.round(clamp(rgb[2], 0, 255));
    if (a === undefined || a >= 0.999) {
      return `rgb(${r}, ${g}, ${b})`;
    }
    return `rgba(${r}, ${g}, ${b}, ${clamp(a, 0, 1).toFixed(3)})`;
  }

  function lerpHex(hexA, hexB, t, alpha) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    return rgbToCss([
      lerp(a[0], b[0], t),
      lerp(a[1], b[1], t),
      lerp(a[2], b[2], t)
    ], alpha);
  }

  function shadeHex(hex, factor, alpha) {
    const rgb = hexToRgb(hex);
    if (factor >= 1) {
      const k = clamp(factor - 1, 0, 1);
      return rgbToCss([
        lerp(rgb[0], 255, k),
        lerp(rgb[1], 255, k),
        lerp(rgb[2], 255, k)
      ], alpha);
    }
    const k = clamp(factor, 0, 1);
    return rgbToCss([rgb[0] * k, rgb[1] * k, rgb[2] * k], alpha);
  }

  function groundAt(L, x) {
    if (L && typeof L.groundY === 'function') {
      return L.groundY(x);
    }
    return 642;
  }

  // ==================== Theme Palettes & Parallax Caches ====================
  const THEME_GRADIENTS = {
    reef: ['#3be0f2', '#0ea5d8', '#07538a'],
    sharks: ['#0d3b52', '#072235', '#04111e'],
    jelly: ['#133a85', '#28185e', '#110a33'],
    eac: ['#1ee3c2', '#0a9387', '#044c59'],
    tank: ['#67e8f9', '#22a6cf', '#1e6091'],
    tank_reef: ['#65efe0', '#18b4d8', '#085991']
  };

  const LAYER_W = 1200;
  const LAYER_H = 720;
  const LAYER_CACHE = {};

  function renderParallaxLayer(ctx, theme, layerIdx, W, H) {
    const tName = THEME_GRADIENTS[theme] ? theme : 'reef';

    if (tName === 'reef' || tName === 'tank_reef') {
      if (layerIdx === 0) {
        // Towering cathedral coral canyons & spires in soft depth haze
        const spires = [
          { x: 90, w: 190, h: 420 },
          { x: 310, w: 140, h: 320 },
          { x: 520, w: 230, h: 460 },
          { x: 800, w: 160, h: 350 },
          { x: 1010, w: 210, h: 410 }
        ];
        for (let i = 0; i < spires.length; i++) {
          const sp = spires[i];
          for (let wrap = -1; wrap <= 1; wrap++) {
            const cx = sp.x + wrap * W;
            if (cx + sp.w < -40 || cx - sp.w > W + 40) continue;
            const g = ctx.createLinearGradient(cx, H - sp.h, cx, H);
            g.addColorStop(0, 'rgba(34, 174, 212, 0.34)');
            g.addColorStop(0.55, 'rgba(13, 108, 158, 0.42)');
            g.addColorStop(1, 'rgba(6, 62, 108, 0.56)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(cx - sp.w * 0.55, H);
            ctx.bezierCurveTo(
              cx - sp.w * 0.48, H - sp.h * 0.55,
              cx - sp.w * 0.24, H - sp.h * 0.92,
              cx, H - sp.h
            );
            ctx.bezierCurveTo(
              cx + sp.w * 0.24, H - sp.h * 0.92,
              cx + sp.w * 0.48, H - sp.h * 0.52,
              cx + sp.w * 0.58, H
            );
            ctx.closePath();
            ctx.fill();

            // Soft cathedral arch cutout hint on taller spires
            if (i % 2 === 0) {
              ctx.fillStyle = 'rgba(42, 198, 224, 0.18)';
              ctx.beginPath();
              safeEllipse(ctx, cx, H - sp.h * 0.28, sp.w * 0.16, sp.h * 0.2, 0, Math.PI, Math.PI * 2);
              ctx.lineTo(cx + sp.w * 0.16, H);
              ctx.lineTo(cx - sp.w * 0.16, H);
              ctx.closePath();
              ctx.fill();
            }
          }
        }
      } else if (layerIdx === 1) {
        // Mid-distance coral fans, brain-coral domes, staghorn antlers
        const ridge = ctx.createLinearGradient(0, 420, 0, H);
        ridge.addColorStop(0, 'rgba(10, 92, 138, 0.48)');
        ridge.addColorStop(1, 'rgba(5, 52, 92, 0.68)');
        ctx.fillStyle = ridge;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 40) {
          const a = (x / W) * Math.PI * 2;
          const y = 550 - Math.sin(a * 2 + 0.4) * 42 - Math.cos(a * 3) * 26;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();

        // Sea fans & staghorn silhouettes
        for (let i = 0; i < 9; i++) {
          const x = i * (W / 9) + 65;
          const baseY = 555 - Math.sin((x / W) * Math.PI * 4 + 0.4) * 38;
          for (let wrap = -1; wrap <= 1; wrap++) {
            const cx = x + wrap * W;
            if (cx < -120 || cx > W + 120) continue;
            if (i % 3 === 0) {
              // Brain dome
              ctx.fillStyle = 'rgba(16, 114, 152, 0.52)';
              ctx.beginPath();
              safeEllipse(ctx, cx, baseY + 12, 68, 48, 0, Math.PI, Math.PI * 2);
              ctx.fill();
            } else if (i % 3 === 1) {
              // Coral fan
              ctx.strokeStyle = 'rgba(28, 138, 174, 0.42)';
              ctx.lineCap = 'round';
              for (let b = -3; b <= 3; b++) {
                ctx.lineWidth = 5 - Math.abs(b) * 0.7;
                ctx.beginPath();
                ctx.moveTo(cx, baseY + 18);
                ctx.quadraticCurveTo(cx + b * 14, baseY - 46, cx + b * 24, baseY - 96 + Math.abs(b) * 10);
                ctx.stroke();
              }
            } else {
              // Staghorn antlers
              ctx.strokeStyle = 'rgba(18, 124, 162, 0.5)';
              ctx.lineWidth = 9;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(cx, baseY + 20);
              ctx.lineTo(cx, baseY - 72);
              ctx.moveTo(cx, baseY - 28);
              ctx.quadraticCurveTo(cx - 26, baseY - 56, cx - 34, baseY - 88);
              ctx.moveTo(cx, baseY - 42);
              ctx.quadraticCurveTo(cx + 28, baseY - 68, cx + 36, baseY - 98);
              ctx.stroke();
            }
          }
        }
      } else {
        // Layer 2: Tall swaying kelp groves & distant reef shelves
        for (let i = 0; i < 12; i++) {
          const x = i * (W / 12) + 45;
          for (let wrap = -1; wrap <= 1; wrap++) {
            const cx = x + wrap * W;
            if (cx < -90 || cx > W + 90) continue;
            const h = 210 + (i % 4) * 48;
            ctx.strokeStyle = 'rgba(8, 72, 114, 0.55)';
            ctx.lineWidth = 10;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx, H);
            ctx.bezierCurveTo(cx - 24, H - h * 0.35, cx + 26, H - h * 0.7, cx - 8, H - h);
            ctx.stroke();
            // Kelp blades
            ctx.fillStyle = 'rgba(11, 90, 134, 0.45)';
            for (let k = 1; k <= 4; k++) {
              const ky = H - h * (k * 0.21);
              const dir = k % 2 === 0 ? 1 : -1;
              ctx.beginPath();
              safeEllipse(ctx, cx + dir * 18, ky, 22, 8, dir * 0.35);
              ctx.fill();
            }
          }
        }
      }
      return;
    }

    if (tName === 'sharks') {
      if (layerIdx === 0) {
        // Massive sunken naval cruiser silhouette + abyssal cliff ridges
        ctx.fillStyle = 'rgba(5, 22, 36, 0.65)';
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 40) {
          const a = (x / W) * Math.PI * 2;
          const y = 470 - Math.sin(a * 2) * 58 - Math.cos(a * 3 + 0.5) * 32;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();

        // Tilted sunken destroyer hull silhouette
        ctx.save();
        ctx.translate(640, 415);
        ctx.rotate(-0.14);
        ctx.fillStyle = 'rgba(6, 26, 42, 0.75)';
        ctx.beginPath();
        ctx.moveTo(-280, 120);
        ctx.lineTo(-220, -40);
        ctx.lineTo(240, -52);
        ctx.lineTo(310, -82);
        ctx.lineTo(260, 130);
        ctx.closePath();
        ctx.fill();
        // Bridge tower
        rr(ctx, -60, -135, 110, 95, 8);
        ctx.fill();
        // Leaning smokestack
        ctx.fillRect(85, -118, 36, 75);
        ctx.restore();
      } else if (layerIdx === 1) {
        // Sunken ship masts, yardarms, and skeletal hull ribs
        ctx.strokeStyle = 'rgba(8, 34, 54, 0.72)';
        ctx.lineCap = 'round';
        const masts = [210, 560, 950];
        for (let i = 0; i < masts.length; i++) {
          const mx = masts[i];
          const tilt = (i % 2 === 0 ? -1 : 1) * 0.16;
          ctx.save();
          ctx.translate(mx, H);
          ctx.rotate(tilt);
          ctx.lineWidth = 14;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, -430);
          ctx.stroke();
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.moveTo(-110, -290);
          ctx.lineTo(110, -280);
          ctx.moveTo(-80, -370);
          ctx.lineTo(85, -365);
          ctx.stroke();
          // Rigging lines
          ctx.lineWidth = 2;
          ctx.strokeStyle = 'rgba(18, 56, 82, 0.45)';
          ctx.beginPath();
          ctx.moveTo(0, -420);
          ctx.lineTo(-105, -290);
          ctx.moveTo(0, -420);
          ctx.lineTo(105, -280);
          ctx.stroke();
          ctx.restore();
        }
        // Exposed hull ribs
        ctx.strokeStyle = 'rgba(7, 29, 46, 0.76)';
        ctx.lineWidth = 11;
        for (let r = 0; r < 10; r++) {
          const rx = 60 + r * 118;
          ctx.beginPath();
          ctx.moveTo(rx, H);
          ctx.quadraticCurveTo(rx - 18, H - 150, rx + 24, H - 220);
          ctx.stroke();
        }
      } else {
        // Dark deep-sea kelp & hanging anchor chains
        ctx.strokeStyle = 'rgba(5, 20, 34, 0.75)';
        for (let i = 0; i < 6; i++) {
          const cx = 110 + i * 200;
          ctx.lineWidth = 4;
          for (let y = 0; y < 320 + (i % 2) * 90; y += 22) {
            ctx.beginPath();
            safeEllipse(ctx, cx, y, 6, 12, (y / 22) % 2 ? 0.25 : -0.25);
            ctx.stroke();
          }
        }
        ctx.fillStyle = 'rgba(5, 21, 35, 0.8)';
        for (let i = 0; i < 10; i++) {
          const kx = 50 + i * 120;
          ctx.beginPath();
          ctx.moveTo(kx - 28, H);
          ctx.quadraticCurveTo(kx - 8, H - 140, kx + 14, H - 190);
          ctx.quadraticCurveTo(kx + 24, H - 100, kx + 32, H);
          ctx.closePath();
          ctx.fill();
        }
      }
      return;
    }

    if (tName === 'jelly') {
      if (layerIdx === 0) {
        // Soft glowing magenta jellyfish nebula domes & deep violet canyons
        const neb = [
          { x: 220, y: 240, r: 170 },
          { x: 650, y: 190, r: 210 },
          { x: 1020, y: 260, r: 160 }
        ];
        for (let i = 0; i < neb.length; i++) {
          const nb = neb[i];
          const g = safeRadGrad(ctx, nb.x, nb.y, 10, nb.x, nb.y, nb.r);
          g.addColorStop(0, 'rgba(255, 110, 214, 0.22)');
          g.addColorStop(0.55, 'rgba(148, 62, 224, 0.12)');
          g.addColorStop(1, 'rgba(40, 24, 94, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          safeArc(ctx, nb.x, nb.y, nb.r);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(24, 15, 68, 0.62)';
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 40) {
          const a = (x / W) * Math.PI * 2;
          const y = 470 - Math.sin(a * 2 + 1) * 70 - Math.cos(a * 3) * 35;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
      } else if (layerIdx === 1) {
        // Distant glowing jelly silhouettes & violet coral fans
        for (let i = 0; i < 6; i++) {
          const jx = 120 + i * 195;
          const jy = 210 + (i % 3) * 78;
          const g = safeRadGrad(ctx, jx, jy, 4, jx, jy, 48);
          g.addColorStop(0, 'rgba(255, 160, 232, 0.34)');
          g.addColorStop(1, 'rgba(180, 70, 210, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          safeArc(ctx, jx, jy, 48);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 130, 220, 0.25)';
          ctx.beginPath();
          safeEllipse(ctx, jx, jy, 24, 16, 0, Math.PI, Math.PI * 2);
          ctx.fill();
        }
        // Deep violet tube sponges
        for (let i = 0; i < 8; i++) {
          const sx = 80 + i * 150;
          ctx.fillStyle = 'rgba(48, 22, 102, 0.66)';
          for (let t = -1; t <= 1; t++) {
            const th = 120 + (i % 3) * 40 - Math.abs(t) * 28;
            rr(ctx, sx + t * 20 - 8, H - th, 16, th, 8);
            ctx.fill();
          }
        }
      } else {
        // Glowing magenta kelp & violet crystal spires
        for (let i = 0; i < 11; i++) {
          const kx = 55 + i * 108;
          const kh = 190 + (i % 4) * 36;
          ctx.strokeStyle = 'rgba(65, 28, 128, 0.68)';
          ctx.lineWidth = 9;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(kx, H);
          ctx.quadraticCurveTo(kx + ((i % 2) * 2 - 1) * 28, H - kh * 0.55, kx, H - kh);
          ctx.stroke();
          ctx.fillStyle = 'rgba(235, 102, 214, 0.22)';
          ctx.beginPath();
          safeArc(ctx, kx, H - kh, 9);
          ctx.fill();
        }
      }
      return;
    }

    if (tName === 'eac') {
      if (layerIdx === 0) {
        // Deep sea canyon cliffs & sweeping emerald current trails
        ctx.fillStyle = 'rgba(6, 74, 88, 0.52)';
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 40) {
          const a = (x / W) * Math.PI * 2;
          const y = 460 - Math.sin(a * 2 + 0.3) * 65 - Math.cos(a * 4) * 25;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
      } else if (layerIdx === 1) {
        // Streamlined current-swept coral spires & kelp leaning right
        for (let i = 0; i < 10; i++) {
          const sx = 60 + i * 120;
          const sh = 180 + (i % 3) * 55;
          ctx.strokeStyle = 'rgba(8, 102, 104, 0.55)';
          ctx.lineWidth = 11;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sx, H);
          ctx.bezierCurveTo(sx + 20, H - sh * 0.4, sx + 55, H - sh * 0.75, sx + 90, H - sh);
          ctx.stroke();
        }
      } else {
        // Sleek emerald sea whips & current-bent ridges
        ctx.fillStyle = 'rgba(4, 68, 76, 0.68)';
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 30) {
          const a = (x / W) * Math.PI * 2;
          ctx.lineTo(x, 600 - Math.sin(a * 3) * 26);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
      }
      return;
    }

    // 'tank' aquarium background layers
    if (layerIdx === 0) {
      // Blurred distant aquarium castle & sunken ornament silhouettes
      ctx.fillStyle = 'rgba(18, 104, 152, 0.32)';
      // Castle silhouette
      rr(ctx, 240, 390, 170, 330, 8);
      ctx.fill();
      rr(ctx, 210, 330, 62, 390, 6);
      ctx.fill();
      rr(ctx, 380, 310, 68, 410, 6);
      ctx.fill();
      // Castle roofs
      ctx.beginPath();
      ctx.moveTo(204, 332);
      ctx.lineTo(241, 265);
      ctx.lineTo(278, 332);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(372, 312);
      ctx.lineTo(414, 240);
      ctx.lineTo(456, 312);
      ctx.closePath();
      ctx.fill();

      // Distant soft aquarium rock arch
      ctx.beginPath();
      ctx.moveTo(730, H);
      ctx.quadraticCurveTo(850, 360, 990, H);
      ctx.closePath();
      ctx.fill();
    } else if (layerIdx === 1) {
      // Broad-leaf aquarium Amazon sword plants & decorative coral resin domes
      for (let i = 0; i < 8; i++) {
        const px = 85 + i * 150;
        for (let b = -2; b <= 2; b++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(24, 146, 150, 0.42)' : 'rgba(42, 128, 184, 0.42)';
          ctx.beginPath();
          safeEllipse(ctx, px + b * 18, H - 115 - Math.abs(b) * 14, 16, 105 - Math.abs(b) * 12, b * 0.22);
          ctx.fill();
        }
      }
    } else {
      // Decorative aquarium terraces & colorful silhouette stones
      ctx.fillStyle = 'rgba(24, 78, 134, 0.48)';
      for (let i = 0; i < 6; i++) {
        const rx = 90 + i * 200;
        ctx.beginPath();
        safeEllipse(ctx, rx, H - 20, 95, 58, 0, Math.PI, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function getCachedLayer(theme, layerIdx) {
    if (typeof document === 'undefined') return null;
    const key = `${theme}:${layerIdx}`;
    if (LAYER_CACHE[key]) return LAYER_CACHE[key];
    try {
      const c = document.createElement('canvas');
      c.width = LAYER_W;
      c.height = LAYER_H;
      const lctx = c.getContext('2d');
      if (!lctx) return null;
      renderParallaxLayer(lctx, theme, layerIdx, LAYER_W, LAYER_H);
      LAYER_CACHE[key] = c;
      return c;
    } catch (_) {
      return null;
    }
  }

  function drawParallaxLayer(ctx, theme, layerIdx, scrollX, viewW, viewH, alpha) {
    if (alpha <= 0.01) return;
    const cached = getCachedLayer(theme, layerIdx);
    const offset = ((scrollX % LAYER_W) + LAYER_W) % LAYER_W;
    const scaleY = (viewH || 720) / LAYER_H;

    ctx.save();
    if (alpha < 0.999) ctx.globalAlpha *= alpha;
    if (scaleY !== 1) ctx.scale(1, scaleY);

    for (let x = -offset; x < viewW; x += LAYER_W) {
      if (cached) {
        ctx.drawImage(cached, x, 0);
      } else {
        ctx.save();
        ctx.translate(x, 0);
        renderParallaxLayer(ctx, theme, layerIdx, LAYER_W, LAYER_H);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // ==================== Backdrop Elements ====================
  function drawDentistWindow(ctx, cam, viewW, viewH, alpha, t) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= alpha;

    const shift = -(cam ? cam.x : 0) * 0.04;
    const winX = viewW * 0.54 + shift;
    const winY = 65;
    const winW = 460;
    const winH = 380;

    // Soft bright sunlight halo outside the tank glass
    const sun = safeRadGrad(ctx, winX + winW * 0.45, winY + winH * 0.4, 20, winX + winW * 0.45, winY + winH * 0.4, 340);
    sun.addColorStop(0, 'rgba(255, 250, 215, 0.48)');
    sun.addColorStop(0.55, 'rgba(215, 248, 255, 0.22)');
    sun.addColorStop(1, 'rgba(103, 232, 249, 0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    safeArc(ctx, winX + winW * 0.45, winY + winH * 0.4, 340);
    ctx.fill();

    // Blurred window pane rectangle
    ctx.fillStyle = 'rgba(235, 252, 255, 0.20)';
    rr(ctx, winX, winY, winW, winH, 16);
    ctx.fill();

    // Window cross-frame silhouette
    ctx.fillStyle = 'rgba(22, 88, 128, 0.16)';
    ctx.fillRect(winX + winW * 0.48, winY, 16, winH);
    ctx.fillRect(winX, winY + winH * 0.5, winW, 14);

    // Venetian blinds silhouettes gently angled
    ctx.fillStyle = 'rgba(14, 68, 108, 0.12)';
    const sway = Math.sin(t * 0.7) * 2;
    for (let by = winY + 18; by < winY + winH - 18; by += 26) {
      ctx.fillRect(winX + 12, by + sway * 0.2, winW - 24, 9);
    }

    // Subtle dentist lamp silhouette off to left
    ctx.fillStyle = 'rgba(18, 72, 110, 0.14)';
    ctx.beginPath();
    safeEllipse(ctx, viewW * 0.18 + shift * 0.7, 155, 58, 24, -0.22);
    ctx.fill();

    ctx.restore();
  }

  function drawGodRays(ctx, theme, sunnyBlend, cam, viewW, surfaceY, t) {
    ctx.save();
    const isSharks = theme === 'sharks';
    const isJelly = theme === 'jelly';
    const rayColor = isSharks
      ? lerpHex('#7ec4e8', '#fff5c8', sunnyBlend)
      : isJelly
        ? '#e5b8ff'
        : '#fffbe0';

    const baseAlpha = isSharks ? lerp(0.055, 0.13, sunnyBlend) : isJelly ? 0.08 : 0.13;
    const camOff = ((cam ? cam.x : 0) * 0.18) % 340;

    for (let i = -1; i < 6; i++) {
      const rx = i * 260 - camOff + Math.sin(t * 0.4 + i) * 35;
      const topW = 46 + (i % 3) * 26;
      const botW = topW * 3.1;
      const slant = 165 + (i % 2) * 40;
      const pulse = 0.72 + 0.28 * Math.sin(t * 0.85 + i * 1.4);

      const g = ctx.createLinearGradient(rx, surfaceY, rx + slant, 690);
      g.addColorStop(0, rayColor);
      g.addColorStop(0.55, rayColor);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.globalAlpha = baseAlpha * pulse;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(rx - topW * 0.5, surfaceY);
      ctx.lineTo(rx + topW * 0.5, surfaceY);
      ctx.lineTo(rx + slant + botW * 0.5, 690);
      ctx.lineTo(rx + slant - botW * 0.5, 690);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWaterSurface(ctx, L, cam, viewW, t, tankLeftBlend) {
    const sy = (L && typeof L.surfaceY === 'number') ? L.surfaceY : 75;
    const camX = cam ? cam.x : 0;

    ctx.save();

    // Luminous top water band above surfaceY
    const topG = ctx.createLinearGradient(0, 0, 0, sy + 28);
    topG.addColorStop(0, tankLeftBlend > 0.5 ? 'rgba(218, 252, 255, 0.55)' : 'rgba(175, 248, 255, 0.42)');
    topG.addColorStop(0.7, 'rgba(130, 238, 255, 0.22)');
    topG.addColorStop(1, 'rgba(80, 210, 245, 0)');
    ctx.fillStyle = topG;
    ctx.fillRect(0, 0, viewW, sy + 28);

    // Three layered translucent silver-cyan wave crests
    const waves = [
      { amp: 6.5, freq: 0.013, speed: 1.7, dy: -4, color: 'rgba(210, 252, 255, 0.36)', lw: 3 },
      { amp: 5.0, freq: 0.021, speed: -2.2, dy: 2, color: 'rgba(136, 236, 255, 0.44)', lw: 2.5 },
      { amp: 3.5, freq: 0.032, speed: 2.9, dy: 7, color: 'rgba(255, 255, 255, 0.52)', lw: 2 }
    ];

    for (let w = 0; w < waves.length; w++) {
      const wv = waves[w];
      ctx.strokeStyle = wv.color;
      ctx.lineWidth = wv.lw;
      ctx.beginPath();
      for (let x = 0; x <= viewW; x += 18) {
        const wx = x + camX * 0.45;
        const y = sy + wv.dy + Math.sin(wx * wv.freq + t * wv.speed) * wv.amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Specular silver glints dancing on surface
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    for (let i = 0; i < 9; i++) {
      const gx = ((i * 173 - camX * 0.5 + t * 28) % (viewW + 120) + (viewW + 120)) % (viewW + 120) - 60;
      const gy = sy + Math.sin((gx + camX * 0.45) * 0.013 + t * 1.7) * 5;
      const shimmer = 0.35 + 0.65 * Math.max(0, Math.sin(t * 3.1 + i * 1.9));
      ctx.globalAlpha = shimmer * 0.7;
      ctx.beginPath();
      safeEllipse(ctx, gx, gy, 16 * shimmer + 4, 2.6, 0);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawAmbientPlankton(ctx, theme, cam, viewW, viewH, t) {
    ctx.save();
    const camX = cam ? cam.x : 0;
    const isJelly = theme === 'jelly';
    const isSharks = theme === 'sharks';

    for (let i = 0; i < 32; i++) {
      const px = ((hash01(i * 3.1) * viewW * 1.2 - camX * (0.3 + (i % 4) * 0.1) + t * (8 + (i % 5) * 3)) % viewW + viewW) % viewW;
      const py = 95 + hash01(i * 7.7) * (viewH - 165) + Math.sin(t * 1.3 + i) * 14;
      const rad = 1.6 + (i % 3) * 0.9;
      const pulse = 0.25 + 0.38 * (0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.7));

      ctx.globalAlpha = pulse;
      ctx.fillStyle = isJelly
        ? (i % 2 === 0 ? '#ff9ee6' : '#a8e6ff')
        : isSharks
          ? '#82c8de'
          : (i % 3 === 0 ? '#ffe999' : '#c6fbff');
      ctx.beginPath();
      safeArc(ctx, px, py, rad);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBackgroundFishSchools(ctx, theme, sunnyBlend, viewW, viewH, t) {
    ctx.save();
    const schools = [
      { cx: viewW * 0.28, cy: viewH * 0.34, rx: 220, ry: 56, speed: 0.42, count: 8, color: theme === 'jelly' ? '#f5b8ff' : '#a4f2ff', alpha: 0.36 },
      { cx: viewW * 0.68, cy: viewH * 0.25, rx: 260, ry: 68, speed: -0.35, count: 9, color: theme === 'sharks' ? lerpHex('#699ab8', '#ffd98e', sunnyBlend) : '#ffe599', alpha: 0.34 },
      { cx: viewW * 0.52, cy: viewH * 0.56, rx: 300, ry: 48, speed: 0.29, count: 7, color: '#9cf5e0', alpha: 0.28 }
    ];

    for (let s = 0; s < schools.length; s++) {
      const sc = schools[s];
      ctx.fillStyle = sc.color;
      ctx.globalAlpha = sc.alpha;
      const baseAngle = t * sc.speed + s * 2.1;

      for (let f = 0; f < sc.count; f++) {
        const lag = f * 0.14;
        const ang = baseAngle - Math.sign(sc.speed) * lag;
        const fx = sc.cx + Math.cos(ang) * sc.rx + Math.sin(f * 2.4) * 14;
        const fy = sc.cy + Math.sin(ang * 2) * sc.ry + Math.cos(f * 3.1 + t * 2) * 9;
        const vx = -Math.sin(ang) * sc.rx * sc.speed;
        const vy = 2 * Math.cos(ang * 2) * sc.ry * sc.speed;
        const dirAng = Math.atan2(vy, vx);
        const sz = 5.5 + (f % 3) * 1.4;

        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(dirAng);
        ctx.beginPath();
        ctx.moveTo(sz * 1.4, 0);
        ctx.quadraticCurveTo(0, -sz * 0.72, -sz * 1.1, 0);
        ctx.quadraticCurveTo(0, sz * 0.72, sz * 1.4, 0);
        ctx.lineTo(-sz * 1.7, -sz * 0.55);
        ctx.lineTo(-sz * 1.4, 0);
        ctx.lineTo(-sz * 1.7, sz * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawBackdrop(ctx, L, cam, viewW, viewH, t) {
    const w = viewW || 1280;
    const h = viewH || 720;
    const theme = (L && L.theme) || 'reef';
    const camX = cam ? cam.x : 0;
    const midX = camX + w * 0.5;

    // Smooth thematic transition for sharks (into sunny arch) and tank (out of dentist tank)
    let sunnyBlend = 0;
    let tankLeftBlend = theme === 'tank' ? 1 : 0;

    if (theme === 'sharks') {
      const archX = (L && L.sharkScript && L.sharkScript.archX) ? L.sharkScript.archX : 4080;
      sunnyBlend = smoothstep(archX - 680, archX + 140, midX);
    } else if (theme === 'tank') {
      tankLeftBlend = 1 - smoothstep(2160, 2600, midX);
    }

    // 1. Multi-stop ocean depth gradient
    const gStops = THEME_GRADIENTS[theme] || THEME_GRADIENTS.reef;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    if (theme === 'sharks' && sunnyBlend > 0.005) {
      const target = THEME_GRADIENTS.reef;
      grad.addColorStop(0, lerpHex(gStops[0], target[0], sunnyBlend));
      grad.addColorStop(0.5, lerpHex(gStops[1], target[1], sunnyBlend));
      grad.addColorStop(1, lerpHex(gStops[2], target[2], sunnyBlend));
    } else if (theme === 'tank' && tankLeftBlend < 0.995) {
      const target = THEME_GRADIENTS.tank_reef;
      const outT = 1 - tankLeftBlend;
      grad.addColorStop(0, lerpHex(gStops[0], target[0], outT));
      grad.addColorStop(0.5, lerpHex(gStops[1], target[1], outT));
      grad.addColorStop(1, lerpHex(gStops[2], target[2], outT));
    } else {
      grad.addColorStop(0, gStops[0]);
      grad.addColorStop(0.5, gStops[1]);
      grad.addColorStop(1, gStops[2]);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Soft dentist office window & blinds outside left half of tank
    if (theme === 'tank' && tankLeftBlend > 0.02) {
      drawDentistWindow(ctx, cam, w, h, tankLeftBlend, t || 0);
    }

    // 2. Three cached tileable parallax ocean layers
    const activeTheme = (theme === 'tank' && tankLeftBlend < 0.35) ? 'reef' : theme;
    const layerFactors = [0.12, 0.30, 0.46];
    for (let li = 0; li < 3; li++) {
      const scroll = camX * layerFactors[li];
      if (theme === 'sharks' && sunnyBlend > 0.05) {
        drawParallaxLayer(ctx, 'sharks', li, scroll, w, h, 1 - sunnyBlend * 0.85);
        drawParallaxLayer(ctx, 'reef', li, scroll, w, h, sunnyBlend * 0.9);
      } else if (theme === 'tank' && tankLeftBlend > 0.05 && tankLeftBlend < 0.95) {
        drawParallaxLayer(ctx, 'tank', li, scroll, w, h, tankLeftBlend);
        drawParallaxLayer(ctx, 'reef', li, scroll, w, h, 1 - tankLeftBlend);
      } else {
        drawParallaxLayer(ctx, activeTheme, li, scroll, w, h, 1);
      }
    }

    // 3. Volumetric diagonal sunbeams (god rays)
    drawGodRays(ctx, theme, sunnyBlend, cam, w, (L && L.surfaceY) || 75, t || 0);

    // 4. Shimmering animated water surface
    drawWaterSurface(ctx, L, cam, w, t || 0, tankLeftBlend);

    // 5. Living reef fish schools & ambient plankton motes
    drawBackgroundFishSchools(ctx, theme, sunnyBlend, w, h, t || 0);
    drawAmbientPlankton(ctx, theme, cam, w, h, t || 0);
  }

  // ==================== Midground & Terrain ====================
  function drawTankBackGlass(ctx, L, cam, viewW, t) {
    const theme = (L && L.theme) || '';
    const props = (L && L.props) || [];
    let wallX = null;
    let hasTankGlass = theme === 'tank';

    for (let i = 0; i < props.length; i++) {
      if (props[i].kind === 'tank_end_wall') wallX = props[i].x;
      if (props[i].kind === 'tank_glass') hasTankGlass = true;
    }
    if (theme === 'tank' && wallX === null) wallX = 2360;
    if (!hasTankGlass && wallX === null) return;

    const camX = cam ? cam.x : 0;
    const visRight = camX + (viewW || 1280);
    const sy = (L && typeof L.surfaceY === 'number') ? L.surfaceY : 75;

    // Subtle gleaming glass reflection streaks across left tank half
    const limitX = wallX !== null ? wallX : 2360;
    if (camX < limitX) {
      ctx.save();
      for (let gx = 280; gx < limitX - 80; gx += 480) {
        if (gx + 220 < camX || gx - 120 > visRight) continue;
        const g = ctx.createLinearGradient(gx, sy, gx + 140, 620);
        g.addColorStop(0, 'rgba(255, 255, 255, 0.11)');
        g.addColorStop(0.5, 'rgba(210, 252, 255, 0.05)');
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(gx, sy);
        ctx.lineTo(gx + 58, sy);
        ctx.lineTo(gx - 95, 620);
        ctx.lineTo(gx - 155, 620);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Vertical tank divider glass rim at x = 2360
    if (wallX !== null && wallX >= camX - 120 && wallX <= visRight + 120) {
      ctx.save();
      const gy = groundAt(L, wallX) + 28;
      const topY = Math.max(0, sy - 42);

      // Thick bevelled aquarium glass pane edge
      const glassG = ctx.createLinearGradient(wallX - 14, 0, wallX + 14, 0);
      glassG.addColorStop(0, 'rgba(130, 238, 255, 0.14)');
      glassG.addColorStop(0.45, 'rgba(230, 254, 255, 0.62)');
      glassG.addColorStop(0.7, 'rgba(110, 218, 240, 0.35)');
      glassG.addColorStop(1, 'rgba(255, 255, 255, 0.5)');
      ctx.fillStyle = glassG;
      rr(ctx, wallX - 13, topY, 26, gy - topY, 6);
      ctx.fill();

      // Silicone seal frame + bright specular highlight
      ctx.strokeStyle = 'rgba(28, 118, 152, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(wallX - 4, topY + 10);
      ctx.lineTo(wallX - 4, gy - 14);
      ctx.stroke();

      // Top aquarium rim cap
      ctx.fillStyle = '#1d3557';
      rr(ctx, wallX - 24, topY - 8, 48, 22, 6);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fillRect(wallX - 18, topY - 4, 36, 4);

      // Shimmering droplet glint
      const pulse = 0.5 + 0.5 * Math.sin((t || 0) * 3);
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.3 + 0.4 * pulse).toFixed(2)})`;
      ctx.beginPath();
      safeArc(ctx, wallX, topY + 60, 4 + pulse * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  function traceSpline(ctx, pts) {
    if (!pts || pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 2) {
      ctx.lineTo(pts[1].x, pts[1].y);
      return;
    }
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) * 0.5;
      const my = (pts[i].y + pts[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
  }

  function sampleSpline(pts, u) {
    if (!pts || pts.length < 2) return { x: 0, y: 0, ang: 0 };
    const t = clamp(u, 0, 1) * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(t));
    const lt = t - i;
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const x = 0.5 * (
      (2 * p1.x) +
      (-p0.x + p2.x) * lt +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * lt * lt +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * lt * lt * lt
    );
    const y = 0.5 * (
      (2 * p1.y) +
      (-p0.y + p2.y) * lt +
      (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * lt * lt +
      (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * lt * lt * lt
    );
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    return { x, y, ang: Math.atan2(dy, dx) };
  }

  function drawCurrents(ctx, L, cam, viewW, t) {
    const currents = (L && L.currents) || [];
    if (!currents.length) return;
    const visLeft = (cam ? cam.x : 0) - 200;
    const visRight = (cam ? cam.x : 0) + (viewW || 1280) + 200;

    for (let i = 0; i < currents.length; i++) {
      const c = currents[i];
      const pts = c.points;
      if (!pts || pts.length < 2) continue;
      if (pts[pts.length - 1].x < visLeft || pts[0].x > visRight) continue;

      const rad = c.radius || 72;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Outer luminous emerald-aqua aura
      traceSpline(ctx, pts);
      ctx.strokeStyle = 'rgba(26, 232, 192, 0.16)';
      ctx.lineWidth = rad * 2.15;
      ctx.stroke();

      // Mid emerald stream ribbon
      traceSpline(ctx, pts);
      ctx.strokeStyle = 'rgba(54, 245, 198, 0.24)';
      ctx.lineWidth = rad * 1.45;
      ctx.stroke();

      // Bright core ribbon
      traceSpline(ctx, pts);
      ctx.strokeStyle = 'rgba(182, 255, 235, 0.24)';
      ctx.lineWidth = rad * 0.62;
      ctx.stroke();

      // Animated flowing white-gold water ribbons
      traceSpline(ctx, pts);
      setDash(ctx, [46, 38], -t * 240 - i * 40);
      ctx.strokeStyle = 'rgba(255, 248, 192, 0.56)';
      ctx.lineWidth = 6;
      ctx.stroke();

      traceSpline(ctx, pts);
      setDash(ctx, [28, 52], -t * 310 + 25);
      ctx.strokeStyle = 'rgba(195, 255, 246, 0.65)';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      setDash(ctx, [], 0);

      // Streaming chevrons along the EAC curve
      const chevCount = Math.max(4, Math.floor(pts.length * 1.5));
      ctx.strokeStyle = 'rgba(255, 253, 215, 0.72)';
      ctx.lineWidth = 4;
      for (let k = 0; k < chevCount; k++) {
        const u = ((k / chevCount) + t * 0.28) % 1;
        const pos = sampleSpline(pts, u);
        if (pos.x < visLeft || pos.x > visRight) continue;
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(pos.ang);
        ctx.beginPath();
        ctx.moveTo(-10, -13);
        ctx.lineTo(5, 0);
        ctx.lineTo(-10, 13);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    }
  }

  function drawGeysers(ctx, L, cam, viewW, t) {
    const geysers = (L && L.geysers) || [];
    if (!geysers.length) return;
    const visLeft = (cam ? cam.x : 0) - 140;
    const visRight = (cam ? cam.x : 0) + (viewW || 1280) + 140;
    const isTank = L && L.theme === 'tank';

    for (let i = 0; i < geysers.length; i++) {
      const g = geysers[i];
      if (g.x < visLeft || g.x > visRight) continue;
      const baseY = groundAt(L, g.x) + 10;
      const topY = g.topY !== undefined ? g.topY : baseY - 270;
      const halfW = (g.w || 74) * 0.5;
      const pulse = 0.65 + 0.35 * Math.sin(t * 3.5 + (g.phase || 0));

      ctx.save();

      // Upward shimmering bubble plume gradient
      const plumeG = ctx.createLinearGradient(g.x, baseY - 12, g.x, topY);
      plumeG.addColorStop(0, `rgba(145, 250, 255, ${(0.28 * pulse).toFixed(3)})`);
      plumeG.addColorStop(0.6, `rgba(175, 252, 255, ${(0.16 * pulse).toFixed(3)})`);
      plumeG.addColorStop(1, 'rgba(200, 255, 255, 0)');
      ctx.fillStyle = plumeG;
      ctx.beginPath();
      ctx.moveTo(g.x - halfW * 0.55, baseY - 12);
      ctx.quadraticCurveTo(g.x - halfW * 0.95, (baseY + topY) * 0.5, g.x - halfW * 0.72, topY);
      ctx.lineTo(g.x + halfW * 0.72, topY);
      ctx.quadraticCurveTo(g.x + halfW * 0.95, (baseY + topY) * 0.5, g.x + halfW * 0.55, baseY - 12);
      ctx.closePath();
      ctx.fill();

      // Rising translucent bubbles in the column
      const colH = Math.max(80, baseY - topY);
      for (let b = 0; b < 12; b++) {
        const u = ((b / 12) + t * 0.78 + (g.phase || 0) * 0.15) % 1;
        const by = baseY - 18 - u * colH;
        const bx = g.x + Math.sin(t * 4.2 + b * 1.9) * (halfW * 0.52 * (0.4 + u * 0.6));
        const br = (5 + (b % 4) * 3) * (1 - u * 0.25);

        ctx.globalAlpha = (1 - u * 0.75) * 0.85;
        const bg = safeRadGrad(ctx, bx - br * 0.3, by - br * 0.3, br * 0.1, bx, by, br);
        bg.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
        bg.addColorStop(0.55, 'rgba(145, 245, 255, 0.35)');
        bg.addColorStop(1, 'rgba(85, 215, 255, 0.65)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        safeArc(ctx, bx, by, br);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Seabed nozzle: aquarium treasure-chest vent in tank left half, rocky coral vent elsewhere
      if (isTank && g.x < 2360 && i % 2 === 0) {
        // Ornate mini treasure-chest bubble nozzle
        ctx.fillStyle = '#7c4220';
        rr(ctx, g.x - 32, baseY - 30, 64, 34, 8);
        ctx.fill();
        ctx.fillStyle = '#f6b93b';
        ctx.fillRect(g.x - 32, baseY - 18, 64, 6);
        // Slightly ajar lid venting bubbles
        ctx.save();
        ctx.translate(g.x - 30, baseY - 30);
        ctx.rotate(-0.35 - pulse * 0.1);
        ctx.fillStyle = '#9a5429';
        rr(ctx, 0, -14, 60, 16, 7);
        ctx.fill();
        ctx.restore();
      } else {
        // Sculpted rocky hydrothermal vent
        const ventG = ctx.createLinearGradient(g.x, baseY - 40, g.x, baseY + 10);
        ventG.addColorStop(0, '#5a6f8a');
        ventG.addColorStop(1, '#2a394f');
        ctx.fillStyle = ventG;
        ctx.beginPath();
        ctx.moveTo(g.x - 42, baseY + 12);
        ctx.quadraticCurveTo(g.x - 32, baseY - 22, g.x - 22, baseY - 34);
        ctx.lineTo(g.x + 22, baseY - 34);
        ctx.quadraticCurveTo(g.x + 32, baseY - 22, g.x + 42, baseY + 12);
        ctx.closePath();
        ctx.fill();

        // Glowing aqua fissure inside vent mouth
        ctx.fillStyle = `rgba(140, 252, 255, ${(0.55 + 0.35 * pulse).toFixed(2)})`;
        ctx.beginPath();
        safeEllipse(ctx, g.x, baseY - 33, 18, 6, 0);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  // ==================== Grounded Sculptural Terraces ====================
  function resolveTerraceKind(tr, theme) {
    if (tr.kind) return tr.kind;
    const st = tr.style || '';
    if (st === 'deck') return 'ship_ramp';
    if (st === 'rock' || st === 'pebble') {
      return theme === 'tank' && tr.x < 2360 ? 'aquarium_rock' : 'brain_dome';
    }
    return 'table_coral';
  }

  function drawTableCoralTerrace(ctx, x, y, w, floorY, color) {
    const cx = x + w * 0.5;
    const baseColor = color || '#ff7b72';
    const stemW = Math.min(54, Math.max(30, w * 0.18));

    // Curved organic coral pedestal trunk anchored into floorY
    const trunkG = ctx.createLinearGradient(cx - stemW, y, cx + stemW, floorY);
    trunkG.addColorStop(0, shadeHex(baseColor, 0.78));
    trunkG.addColorStop(0.55, shadeHex(baseColor, 0.58));
    trunkG.addColorStop(1, shadeHex(baseColor, 0.38));
    ctx.fillStyle = trunkG;
    ctx.beginPath();
    ctx.moveTo(cx - stemW * 1.45, floorY);
    ctx.bezierCurveTo(
      cx - stemW * 0.72, lerp(floorY, y, 0.45),
      cx - stemW * 0.55, lerp(floorY, y, 0.78),
      cx - stemW * 1.15, y + 14
    );
    ctx.lineTo(cx + stemW * 1.15, y + 14);
    ctx.bezierCurveTo(
      cx + stemW * 0.55, lerp(floorY, y, 0.78),
      cx + stemW * 0.72, lerp(floorY, y, 0.45),
      cx + stemW * 1.55, floorY
    );
    ctx.closePath();
    ctx.fill();

    // Secondary lower shelf for layered organic sculptural feel
    const subW = w * 0.62;
    const subY = lerp(y, floorY, 0.34);
    if (floorY - y > 95) {
      ctx.fillStyle = shadeHex(baseColor, 0.66);
      ctx.beginPath();
      safeEllipse(ctx, cx + w * 0.1, subY + 10, subW * 0.48, 15, -0.05);
      ctx.fill();
      ctx.fillStyle = shadeHex(baseColor, 0.92);
      ctx.beginPath();
      safeEllipse(ctx, cx + w * 0.1, subY + 4, subW * 0.46, 11, -0.05);
      ctx.fill();
    }

    // Deep cool underwater underside shadow of main shelf
    ctx.fillStyle = 'rgba(8, 22, 54, 0.38)';
    ctx.beginPath();
    safeEllipse(ctx, cx, y + 18, w * 0.49, 17, 0);
    ctx.fill();

    // Scalloped main table-coral shelf
    const shelfG = ctx.createLinearGradient(cx, y - 10, cx, y + 26);
    shelfG.addColorStop(0, shadeHex(baseColor, 1.24));
    shelfG.addColorStop(0.45, baseColor);
    shelfG.addColorStop(1, shadeHex(baseColor, 0.68));
    ctx.fillStyle = shelfG;

    const lobes = Math.max(5, Math.round(w / 38));
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 6);
    ctx.quadraticCurveTo(x + w * 0.5, y - 10, x + w - 4, y + 6);
    for (let i = lobes; i >= 1; i--) {
      const lx1 = x + (i / lobes) * w;
      const lx0 = x + ((i - 1) / lobes) * w;
      const lxm = (lx0 + lx1) * 0.5;
      ctx.quadraticCurveTo(lxm, y + 25, lx0, y + 12);
    }
    ctx.closePath();
    ctx.fill();

    // Warm sunlit top rim
    ctx.strokeStyle = 'rgba(255, 250, 225, 0.62)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 14, y + 4);
    ctx.quadraticCurveTo(cx, y - 5, x + w - 14, y + 4);
    ctx.stroke();

    // Tiny coral polyps along the surface
    ctx.fillStyle = shadeHex(baseColor, 1.38, 0.72);
    const polypCount = Math.max(5, Math.floor(w / 32));
    for (let p = 0; p < polypCount; p++) {
      const px = x + 22 + ((p + 0.5) / polypCount) * (w - 44);
      const py = y + 6 + hash01(x + p * 17) * 6;
      ctx.beginPath();
      safeArc(ctx, px, py, 3 + (p % 2));
      ctx.fill();
    }
  }

  function drawBrainDomeTerrace(ctx, x, y, w, floorY, color) {
    const cx = x + w * 0.5;
    const baseColor = color || '#e08e79';
    const domeH = Math.max(48, floorY - y);

    const g = ctx.createLinearGradient(cx, y, cx, floorY);
    g.addColorStop(0, shadeHex(baseColor, 1.22));
    g.addColorStop(0.38, baseColor);
    g.addColorStop(1, shadeHex(baseColor, 0.45));
    ctx.fillStyle = g;

    // Grounded rounded hill rising cleanly from floorY
    ctx.beginPath();
    ctx.moveTo(x - 16, floorY);
    ctx.bezierCurveTo(
      x - 12, y + domeH * 0.16,
      x + w * 0.18, y - 6,
      cx, y
    );
    ctx.bezierCurveTo(
      x + w * 0.82, y - 6,
      x + w + 12, y + domeH * 0.16,
      x + w + 16, floorY
    );
    ctx.closePath();
    ctx.fill();

    // Wavy brain-coral ridge folds
    ctx.strokeStyle = shadeHex(baseColor, 0.62, 0.5);
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    const rows = Math.max(2, Math.min(5, Math.floor(domeH / 34)));
    for (let r = 0; r < rows; r++) {
      const ry = y + 18 + r * 26;
      const span = w * (0.36 + r * 0.08);
      ctx.beginPath();
      for (let dx = -span; dx <= span; dx += 18) {
        const px = cx + dx;
        const py = ry + Math.sin(dx * 0.12 + r * 1.6) * 5;
        if (dx === -span) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Sunlit top highlight rim
    ctx.strokeStyle = 'rgba(255, 250, 224, 0.55)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.18, y + 6);
    ctx.quadraticCurveTo(cx, y - 4, x + w * 0.82, y + 6);
    ctx.stroke();
  }

  function drawCoralArchTerrace(ctx, x, y, w, floorY, color) {
    const cx = x + w * 0.5;
    const baseColor = color || '#ff85a1';
    const g = ctx.createLinearGradient(cx, y, cx, floorY);
    g.addColorStop(0, shadeHex(baseColor, 1.2));
    g.addColorStop(0.5, baseColor);
    g.addColorStop(1, shadeHex(baseColor, 0.48));

    const innerPeakY = Math.min(floorY - 8, y + 42);
    const innerShoulderY = Math.min(floorY - 6, y + 48);

    // Outer organic arch bridge + two thick pillars grounded in seabed
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 12, floorY);
    ctx.quadraticCurveTo(x + 2, lerp(floorY, y, 0.65), x + 12, y + 14);
    ctx.quadraticCurveTo(cx, y - 10, x + w - 12, y + 14);
    ctx.quadraticCurveTo(x + w - 2, lerp(floorY, y, 0.65), x + w + 12, floorY);
    // Inner swim-through cavern opening
    ctx.lineTo(x + w - 42, floorY);
    ctx.quadraticCurveTo(x + w - 46, innerShoulderY, cx, innerPeakY);
    ctx.quadraticCurveTo(x + 46, innerShoulderY, x + 42, floorY);
    ctx.closePath();
    ctx.fill();

    // Inner arch shadow rim
    ctx.strokeStyle = 'rgba(8, 22, 54, 0.42)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x + 42, floorY - 4);
    ctx.quadraticCurveTo(x + 46, innerShoulderY, cx, innerPeakY);
    ctx.quadraticCurveTo(x + w - 46, innerShoulderY, x + w - 42, floorY - 4);
    ctx.stroke();

    // Top sunlit rim
    ctx.strokeStyle = 'rgba(255, 250, 224, 0.58)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 20, y + 10);
    ctx.quadraticCurveTo(cx, y - 4, x + w - 20, y + 10);
    ctx.stroke();
  }

  function drawShipRampTerrace(ctx, x, y, w, floorY, color) {
    const cx = x + w * 0.5;
    const woodBase = color || '#6e5846';

    // Sunken wooden ship ribs & cross-braced support beams anchored into floorY
    ctx.strokeStyle = shadeHex(woodBase, 0.55);
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 32, floorY);
    ctx.quadraticCurveTo(x + 26, lerp(floorY, y, 0.55), x + 36, y + 16);
    ctx.moveTo(x + w - 32, floorY);
    ctx.quadraticCurveTo(x + w - 26, lerp(floorY, y, 0.55), x + w - 36, y + 16);
    ctx.stroke();

    // Cross timber brace
    ctx.lineWidth = 9;
    ctx.strokeStyle = shadeHex(woodBase, 0.45);
    ctx.beginPath();
    ctx.moveTo(x + 34, floorY - 12);
    ctx.lineTo(x + w - 36, y + 22);
    ctx.moveTo(x + w - 34, floorY - 12);
    ctx.lineTo(x + 36, y + 22);
    ctx.stroke();

    // Main weathered wooden deck plank platform
    const plankG = ctx.createLinearGradient(cx, y, cx, y + 26);
    plankG.addColorStop(0, shadeHex(woodBase, 1.2));
    plankG.addColorStop(0.55, woodBase);
    plankG.addColorStop(1, shadeHex(woodBase, 0.55));
    ctx.fillStyle = plankG;
    rr(ctx, x, y, w, 24, 7);
    ctx.fill();

    // Plank seams & rusty iron rivets
    ctx.strokeStyle = 'rgba(20, 14, 10, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 12);
    ctx.lineTo(x + w - 6, y + 12);
    ctx.stroke();

    ctx.fillStyle = '#3b4248';
    for (let rx = x + 18; rx < x + w - 12; rx += 42) {
      ctx.beginPath();
      safeArc(ctx, rx, y + 7, 2.6);
      safeArc(ctx, rx, y + 17, 2.6);
      ctx.fill();
    }

    // Clinging barnacles & seaweed moss on deck edge
    ctx.fillStyle = '#9aa89c';
    for (let bx = x + 28; bx < x + w - 24; bx += 64) {
      ctx.beginPath();
      safeEllipse(ctx, bx, y + 22, 7, 4, 0);
      ctx.fill();
    }
  }

  function drawAquariumRockTerrace(ctx, x, y, w, floorY, color) {
    const cx = x + w * 0.5;
    const baseColor = color || '#8b74bd';
    const g = ctx.createLinearGradient(cx, y, cx, floorY);
    g.addColorStop(0, shadeHex(baseColor, 1.24));
    g.addColorStop(0.5, baseColor);
    g.addColorStop(1, shadeHex(baseColor, 0.52));

    // Layered pagoda-like resin rock tiers grounded to gravel bed
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 14, floorY);
    ctx.lineTo(x + 8, lerp(floorY, y, 0.55));
    ctx.lineTo(x - 2, y + 22);
    ctx.quadraticCurveTo(x + 6, y, x + 24, y);
    ctx.lineTo(x + w - 24, y);
    ctx.quadraticCurveTo(x + w - 6, y, x + w + 2, y + 22);
    ctx.lineTo(x + w - 8, lerp(floorY, y, 0.55));
    ctx.lineTo(x + w + 14, floorY);
    ctx.closePath();
    ctx.fill();

    // Decorative carved pagoda archway window if tall enough
    if (floorY - y > 90) {
      ctx.fillStyle = 'rgba(18, 52, 92, 0.45)';
      ctx.beginPath();
      safeEllipse(ctx, cx, floorY - 12, w * 0.2, Math.min(48, (floorY - y) * 0.42), 0, Math.PI, Math.PI * 2);
      ctx.lineTo(cx + w * 0.2, floorY);
      ctx.lineTo(cx - w * 0.2, floorY);
      ctx.closePath();
      ctx.fill();
    }

    // Sunlit top resin rim
    ctx.strokeStyle = 'rgba(220, 252, 255, 0.6)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 22, y + 4);
    ctx.lineTo(x + w - 22, y + 4);
    ctx.stroke();
  }

  function drawTerraces(ctx, L, cam, viewW, t) {
    const list = (L && (L.terraces || L.platforms)) || [];
    if (!list.length) return;
    const visLeft = (cam ? cam.x : 0) - 240;
    const visRight = (cam ? cam.x : 0) + (viewW || 1280) + 240;
    const theme = (L && L.theme) || 'reef';

    for (let i = 0; i < list.length; i++) {
      const tr = list[i];
      if (tr.x + tr.w < visLeft || tr.x > visRight) continue;
      const floorY = groundAt(L, tr.x + tr.w * 0.5) + 24;
      const kind = resolveTerraceKind(tr, theme);

      ctx.save();
      if (kind === 'brain_dome') {
        drawBrainDomeTerrace(ctx, tr.x, tr.y, tr.w, floorY, tr.color);
      } else if (kind === 'coral_arch') {
        drawCoralArchTerrace(ctx, tr.x, tr.y, tr.w, floorY, tr.color);
      } else if (kind === 'ship_ramp' || kind === 'wreck_deck') {
        drawShipRampTerrace(ctx, tr.x, tr.y, tr.w, floorY, tr.color);
      } else if (kind === 'aquarium_rock') {
        drawAquariumRockTerrace(ctx, tr.x, tr.y, tr.w, floorY, tr.color);
      } else {
        drawTableCoralTerrace(ctx, tr.x, tr.y, tr.w, floorY, tr.color);
      }
      ctx.restore();
    }
    void t;
  }

  // ==================== Rolling Caustic-Dappled Seabed ====================
  function drawSeabed(ctx, L, cam, viewW, t) {
    const camX = cam ? cam.x : 0;
    const step = 28;
    const startX = Math.floor((camX - 56) / step) * step;
    const endX = Math.ceil((camX + (viewW || 1280) + 56) / step) * step;
    const theme = (L && L.theme) || 'reef';

    ctx.save();

    // Sample contour once
    const pts = [];
    for (let x = startX; x <= endX; x += step) {
      pts.push({ x, y: groundAt(L, x) });
    }
    if (pts.length < 2) {
      ctx.restore();
      return;
    }

    // Seabed base gradient
    const minY = 610;
    const grad = ctx.createLinearGradient(0, minY, 0, 735);
    if (theme === 'sharks') {
      grad.addColorStop(0, '#2e4b64');
      grad.addColorStop(0.45, '#1b3044');
      grad.addColorStop(1, '#0d1926');
    } else if (theme === 'jelly') {
      grad.addColorStop(0, '#4c387a');
      grad.addColorStop(0.45, '#2b1d52');
      grad.addColorStop(1, '#140c2b');
    } else if (theme === 'tank') {
      // Purple-magenta aquarium gravel on left, transitioning cleanly into golden reef sand past x = 2360
      const tankBlend = 1 - smoothstep(2220, 2480, camX + (viewW || 1280) * 0.5);
      grad.addColorStop(0, lerpHex('#f4cf82', '#9d5ce6', tankBlend));
      grad.addColorStop(0.45, lerpHex('#cf9246', '#6b2c91', tankBlend));
      grad.addColorStop(1, lerpHex('#8f5924', '#3f165e', tankBlend));
    } else {
      grad.addColorStop(0, '#f4cf82');
      grad.addColorStop(0.45, '#cf9246');
      grad.addColorStop(1, '#8f5924');
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, 760);
    for (let i = 0; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.lineTo(pts[pts.length - 1].x, 760);
    ctx.closePath();
    ctx.fill();

    // Soft bright upper sand/gravel highlight & dancing caustic light ripples
    ctx.strokeStyle = theme === 'sharks'
      ? 'rgba(130, 196, 224, 0.32)'
      : theme === 'jelly'
        ? 'rgba(222, 148, 255, 0.36)'
        : 'rgba(255, 246, 195, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) ctx.moveTo(pts[i].x, pts[i].y + 2);
      else ctx.lineTo(pts[i].x, pts[i].y + 2);
    }
    ctx.stroke();

    // Animated dancing caustic light webs just below the sand rim
    ctx.strokeStyle = theme === 'sharks'
      ? 'rgba(120, 210, 235, 0.16)'
      : theme === 'jelly'
        ? 'rgba(255, 165, 240, 0.20)'
        : 'rgba(255, 244, 175, 0.34)';
    ctx.lineWidth = 2.5;
    for (let c = 0; c < 2; c++) {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const wave = Math.sin(p.x * 0.045 + t * (2.1 + c * 0.8) + c * 2.2) * 5;
        const py = p.y + 12 + c * 13 + wave;
        if (i === 0) ctx.moveTo(p.x, py);
        else ctx.lineTo(p.x, py);
      }
      ctx.stroke();
    }

    // World-locked pebbles, colorful aquarium gravel, starfish, and seagrass tufts
    const cellStart = Math.floor(startX / 84);
    const cellEnd = Math.ceil(endX / 84);
    for (let cell = cellStart; cell <= cellEnd; cell++) {
      const wx = cell * 84 + hash01(cell * 11.3) * 56;
      const wy = groundAt(L, wx) + 14 + hash01(cell * 23.7) * 26;
      const r = hash01(cell * 37.9);

      // Pebbles (vibrant aquarium gravel in tank < 2360)
      if (theme === 'tank' && wx < 2360) {
        const gravelColors = ['#c77dff', '#ff70a6', '#48cae4', '#ffe066', '#9d4edd'];
        ctx.fillStyle = gravelColors[Math.abs(cell) % gravelColors.length];
        ctx.beginPath();
        safeEllipse(ctx, wx, wy, 7 + r * 5, 4.5 + r * 2.5, (r - 0.5) * 0.6);
        ctx.fill();
      } else {
        ctx.fillStyle = theme === 'sharks'
          ? 'rgba(20, 38, 56, 0.65)'
          : theme === 'jelly'
            ? 'rgba(34, 22, 68, 0.6)'
            : 'rgba(138, 96, 48, 0.45)';
        ctx.beginPath();
        safeEllipse(ctx, wx, wy, 7 + r * 6, 4 + r * 2, (r - 0.5) * 0.5);
        ctx.fill();
      }

      // Occasional cute starfish
      if (Math.abs(cell) % 5 === 2) {
        const sx = wx + 18;
        const sy = groundAt(L, sx) + 16;
        ctx.fillStyle = theme === 'jelly' ? '#ff70a6' : '#ff8a5b';
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(r * 0.8);
        ctx.beginPath();
        for (let arm = 0; arm < 5; arm++) {
          const a0 = (arm * Math.PI * 2) / 5;
          const a1 = a0 + Math.PI / 5;
          const ox = Math.cos(a0) * 11;
          const oy = Math.sin(a0) * 7.5;
          const ix = Math.cos(a1) * 4.2;
          const iy = Math.sin(a1) * 3;
          if (arm === 0) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
          ctx.lineTo(ix, iy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Gentle swaying seagrass tufts
      if (Math.abs(cell) % 3 === 0) {
        const gx = wx - 16;
        const gy = groundAt(L, gx) + 6;
        ctx.strokeStyle = theme === 'sharks'
          ? '#1e5c6b'
          : theme === 'jelly'
            ? '#7b3fa8'
            : '#20a878';
        ctx.lineCap = 'round';
        ctx.lineWidth = 4;
        for (let bl = -1; bl <= 1; bl++) {
          const bh = 28 + (Math.abs(bl) === 0 ? 12 : 0) + r * 14;
          const sway = Math.sin(t * 2.3 + cell + bl * 0.7) * 9;
          ctx.beginPath();
          ctx.moveTo(gx + bl * 5, gy);
          ctx.quadraticCurveTo(gx + bl * 9 + sway * 0.4, gy - bh * 0.55, gx + bl * 12 + sway, gy - bh);
          ctx.stroke();
        }
      }
    }

    ctx.restore();
  }

  // ==================== Landmarks (Props) ====================
  function drawSubWreck(ctx, p, state, t) {
    const sc = p.scale || 1.25;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(sc, sc);
    ctx.rotate(-0.12);

    // Seabed rocks cradling the submarine
    ctx.fillStyle = '#1b3044';
    ctx.beginPath();
    safeEllipse(ctx, -60, 14, 95, 28, 0.1);
    safeEllipse(ctx, 75, 22, 85, 24, -0.05);
    ctx.fill();

    // Tilted WWII rusty-steel submarine hull
    const hullG = ctx.createLinearGradient(0, -135, 0, 25);
    hullG.addColorStop(0, '#4f6d7a');
    hullG.addColorStop(0.5, '#2f4550');
    hullG.addColorStop(1, '#1a2730');
    ctx.fillStyle = hullG;
    ctx.beginPath();
    ctx.moveTo(-210, -25);
    ctx.bezierCurveTo(-185, -108, 120, -108, 185, -45);
    ctx.quadraticCurveTo(215, -15, 190, 12);
    ctx.lineTo(-195, 22);
    ctx.closePath();
    ctx.fill();

    // Conning tower
    ctx.fillStyle = '#364f5e';
    rr(ctx, -45, -165, 96, 78, 14);
    ctx.fill();
    // Broken periscope
    ctx.strokeStyle = '#5c7a89';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(10, -162);
    ctx.lineTo(10, -198);
    ctx.lineTo(28, -198);
    ctx.stroke();

    // Rusty weathered patches & rivets
    ctx.fillStyle = 'rgba(138, 72, 42, 0.42)';
    ctx.beginPath();
    safeEllipse(ctx, -95, -45, 42, 18, 0.2);
    safeEllipse(ctx, 90, -35, 34, 14, -0.2);
    ctx.fill();

    // Dark open hatch doorway — glowing Bruce eyes & grin when waiting!
    const hx = 28;
    const hy = -42;
    ctx.fillStyle = '#050c14';
    rr(ctx, hx - 36, hy - 34, 72, 64, 14);
    ctx.fill();
    ctx.strokeStyle = '#5c788a';
    ctx.lineWidth = 4;
    ctx.stroke();

    if (state && state.shark && state.shark.state === 'waiting') {
      const blink = 0.75 + 0.25 * Math.sin(t * 2.8);
      ctx.save();
      ctx.globalAlpha = blink;
      // Two eerie glowing yellow eyes peeking out
      ctx.fillStyle = '#ffe14d';
      ctx.beginPath();
      safeEllipse(ctx, hx - 12, hy - 12, 6.5, 4.5, -0.15);
      safeEllipse(ctx, hx + 12, hy - 12, 6.5, 4.5, 0.15);
      ctx.fill();
      // Faint curved white toothy grin
      ctx.strokeStyle = 'rgba(240, 250, 255, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(hx - 20, hy + 8);
      ctx.quadraticCurveTo(hx, hy + 20, hx + 20, hy + 8);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      for (let tx = -14; tx <= 14; tx += 7) {
        ctx.beginPath();
        ctx.moveTo(hx + tx - 2.5, hy + 11);
        ctx.lineTo(hx + tx, hy + 17);
        ctx.lineTo(hx + tx + 2.5, hy + 11);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Round portholes
    ctx.fillStyle = '#0e1d2b';
    ctx.strokeStyle = '#6c8a99';
    ctx.lineWidth = 3;
    const ports = [-120, -68, 108];
    for (let i = 0; i < ports.length; i++) {
      ctx.beginPath();
      safeArc(ctx, ports[i], -42, 12);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawHangingMine(ctx, x, y, r, t, seed) {
    const bob = Math.sin(t * 1.6 + (seed || x * 0.01)) * 7;
    const my = y + bob;
    ctx.save();

    // Iron tether chain hanging from above
    ctx.strokeStyle = '#33485c';
    ctx.lineWidth = 3.5;
    for (let cy = -20; cy < my - r * 0.7; cy += 18) {
      ctx.beginPath();
      safeEllipse(ctx, x, cy, 4.5, 9, (cy / 18) % 2 ? 0.2 : -0.2);
      ctx.stroke();
    }

    // Blunt contact horns
    ctx.fillStyle = '#3a5166';
    for (let k = 0; k < 8; k++) {
      const ang = (k * Math.PI * 2) / 8 + Math.sin(t * 0.6) * 0.05;
      ctx.save();
      ctx.translate(x + Math.cos(ang) * (r * 0.85), my + Math.sin(ang) * (r * 0.85));
      ctx.rotate(ang);
      rr(ctx, -4, -5, 15, 10, 4);
      ctx.fill();
      ctx.restore();
    }

    // Weathered spherical mine float
    const mg = safeRadGrad(ctx, x - r * 0.3, my - r * 0.3, r * 0.1, x, my, r);
    mg.addColorStop(0, '#6a879e');
    mg.addColorStop(0.55, '#3b546b');
    mg.addColorStop(1, '#1c2b3a');
    ctx.fillStyle = mg;
    ctx.beginPath();
    safeArc(ctx, x, my, r * 0.86);
    ctx.fill();

    // Seam band & rivets
    ctx.strokeStyle = 'rgba(15, 25, 36, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    safeEllipse(ctx, x, my, r * 0.84, r * 0.22, -0.2);
    ctx.stroke();

    // Soft barnacles & specular glint
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    safeArc(ctx, x - r * 0.32, my - r * 0.32, r * 0.18);
    ctx.fill();

    ctx.restore();
  }

  function drawTorpedoArchBack(ctx, p, t) {
    const sc = p.scale || 1.25;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(sc, sc);

    // Sunny glowing reef opening inside the archway
    const glow = safeRadGrad(ctx, 20, -165, 12, 20, -165, 175);
    glow.addColorStop(0, 'rgba(140, 252, 255, 0.65)');
    glow.addColorStop(0.5, 'rgba(38, 206, 232, 0.34)');
    glow.addColorStop(1, 'rgba(14, 165, 216, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    safeArc(ctx, 20, -165, 175);
    ctx.fill();

    // Back half (left & deep inner shadow) of the coral-encrusted sunken torpedo/rock arch
    const backG = ctx.createLinearGradient(-115, -310, 40, 20);
    backG.addColorStop(0, '#3e5e6e');
    backG.addColorStop(0.6, '#273c4a');
    backG.addColorStop(1, '#192936');
    ctx.fillStyle = backG;
    ctx.beginPath();
    safeEllipse(ctx, 0, -168, 96, 152, 0, Math.PI * 0.5, Math.PI * 1.5);
    ctx.lineTo(14, -312);
    ctx.quadraticCurveTo(-56, -168, 14, -22);
    ctx.closePath();
    ctx.fill();

    // Seabed rock anchor
    ctx.fillStyle = '#2c4658';
    ctx.beginPath();
    safeEllipse(ctx, 0, 8, 118, 34, 0);
    ctx.fill();

    // Coral clusters on back shoulder
    ctx.fillStyle = '#ff7b72';
    ctx.beginPath();
    safeArc(ctx, -68, -242, 22);
    safeArc(ctx, -84, -214, 16);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    safeArc(ctx, -56, -264, 14);
    ctx.fill();

    void t;
    ctx.restore();
  }

  function drawVolcano(ctx, p, L, t) {
    const sc = p.scale || 1.25;
    const vs = L && L.volcanoScript;
    const erupting = Boolean(vs && (vs.state === 'rumble' || vs.triggered));
    const vibX = erupting ? Math.sin(t * 38) * 4 : 0;

    ctx.save();
    ctx.translate(p.x + vibX, p.y);
    ctx.scale(sc, sc);

    // Volcano cone grounded in purple aquarium gravel
    const coneG = ctx.createLinearGradient(0, -245, 0, 24);
    coneG.addColorStop(0, '#624b7a');
    coneG.addColorStop(0.5, '#46335c');
    coneG.addColorStop(1, '#2d1e40');
    ctx.fillStyle = coneG;
    ctx.beginPath();
    ctx.moveTo(-145, 22);
    ctx.quadraticCurveTo(-92, -85, -48, -225);
    ctx.lineTo(48, -225);
    ctx.quadraticCurveTo(92, -85, 145, 22);
    ctx.closePath();
    ctx.fill();

    // Sculpted lava rock ridges
    ctx.strokeStyle = 'rgba(26, 16, 40, 0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-26, -215);
    ctx.quadraticCurveTo(-48, -110, -88, 12);
    ctx.moveTo(24, -215);
    ctx.quadraticCurveTo(52, -100, 96, 14);
    ctx.stroke();

    // Warm glowing orange-magenta lava inside crater!
    const craterPulse = 0.72 + 0.28 * Math.sin(t * (erupting ? 12 : 3.2));
    const glow = safeRadGrad(ctx, 0, -228, 6, 0, -228, erupting ? 115 : 75);
    glow.addColorStop(0, `rgba(255, 180, 60, ${(0.85 * craterPulse).toFixed(2)})`);
    glow.addColorStop(0.45, `rgba(255, 72, 140, ${(0.45 * craterPulse).toFixed(2)})`);
    glow.addColorStop(1, 'rgba(255, 72, 140, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    safeArc(ctx, 0, -228, erupting ? 115 : 75);
    ctx.fill();

    // Crater rim mouth
    ctx.fillStyle = '#ff6d3a';
    ctx.beginPath();
    safeEllipse(ctx, 0, -224, 46, 13, 0);
    ctx.fill();
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    safeEllipse(ctx, 0, -224, 28, 7, 0);
    ctx.fill();

    // Billowing volcano bubbles
    const bCount = erupting ? 11 : 5;
    for (let b = 0; b < bCount; b++) {
      const u = ((b / bCount) + t * (erupting ? 1.15 : 0.45)) % 1;
      const by = -232 - u * (erupting ? 175 : 95);
      const bx = Math.sin(t * 4.5 + b * 2.1) * (16 + u * 26);
      const br = (erupting ? 11 : 7) * (1 - u * 0.35);
      ctx.globalAlpha = 1 - u * 0.8;
      ctx.fillStyle = erupting && b % 2 === 0 ? 'rgba(255, 200, 140, 0.75)' : 'rgba(175, 250, 255, 0.75)';
      ctx.beginPath();
      safeArc(ctx, bx, by, br);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawTiki(ctx, p) {
    const sc = p.scale || 1.05;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(sc, sc);

    // Carved stone/wood Polynesian aquarium tiki body
    const tg = ctx.createLinearGradient(-34, -140, 34, 14);
    tg.addColorStop(0, '#8d6e63');
    tg.addColorStop(0.55, '#6d4c41');
    tg.addColorStop(1, '#4e342e');
    ctx.fillStyle = tg;
    rr(ctx, -32, -138, 64, 152, 16);
    ctx.fill();

    // Colorful carved tribal paint bands
    ctx.fillStyle = '#ff70a6';
    rr(ctx, -30, -124, 60, 16, 6);
    ctx.fill();
    ctx.fillStyle = '#48cae4';
    rr(ctx, -30, -48, 60, 12, 4);
    ctx.fill();

    // Expressive carved tiki eyes & grimacing teeth
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    safeEllipse(ctx, -13, -92, 9, 6, -0.2);
    safeEllipse(ctx, 13, -92, 9, 6, 0.2);
    ctx.fill();
    ctx.fillStyle = '#2d1e17';
    ctx.beginPath();
    safeArc(ctx, -13, -92, 3.2);
    safeArc(ctx, 13, -92, 3.2);
    ctx.fill();

    // Mouth with white carved teeth blocks
    ctx.fillStyle = '#2d1e17';
    rr(ctx, -22, -72, 44, 18, 6);
    ctx.fill();
    ctx.fillStyle = '#fff5e4';
    for (let tx = -16; tx <= 10; tx += 9) {
      ctx.fillRect(tx, -70, 6, 14);
    }

    // Leafy aquarium crown on top
    ctx.fillStyle = '#2ec4b6';
    for (let lf = -2; lf <= 2; lf++) {
      ctx.beginPath();
      safeEllipse(ctx, lf * 10, -148, 8, 20, lf * 0.28);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawTallKelpProp(ctx, p, t) {
    const sc = p.scale || 1.0;
    ctx.save();
    ctx.translate(p.x, p.y + 8);
    ctx.scale(sc, sc);
    for (let s = -1; s <= 1; s++) {
      const h = 190 - Math.abs(s) * 28;
      const sway = Math.sin(t * 1.9 + p.x * 0.01 + s) * 16;
      ctx.strokeStyle = s === 0 ? '#1e9c72' : '#147a5b';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s * 12, 0);
      ctx.bezierCurveTo(s * 14 + sway * 0.3, -h * 0.35, s * 16 - sway * 0.4, -h * 0.7, s * 14 + sway, -h);
      ctx.stroke();

      ctx.fillStyle = '#2bc48a';
      for (let b = 1; b <= 5; b++) {
        const u = b / 5.5;
        const bx = s * 14 + sway * u * 0.7;
        const by = -h * u;
        const dir = b % 2 === 0 ? 1 : -1;
        ctx.beginPath();
        safeEllipse(ctx, bx + dir * 13, by, 15, 6, dir * 0.35);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawPropsBack(ctx, L, state, cam, viewW, t) {
    const props = (L && L.props) || [];
    if (!props.length) return;
    const visLeft = (cam ? cam.x : 0) - 340;
    const visRight = (cam ? cam.x : 0) + (viewW || 1280) + 340;

    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.x < visLeft || p.x > visRight) continue;
      if (p.kind === 'sub_wreck') {
        drawSubWreck(ctx, p, state, t);
      } else if (p.kind === 'hanging_mine') {
        drawHangingMine(ctx, p.x, p.y, 28 * (p.scale || 1), t, i);
      } else if (p.kind === 'torpedo_arch') {
        drawTorpedoArchBack(ctx, p, t);
      } else if (p.kind === 'volcano') {
        drawVolcano(ctx, p, L, t);
      } else if (p.kind === 'tiki') {
        drawTiki(ctx, p);
      } else if (p.kind === 'kelp_tall') {
        drawTallKelpProp(ctx, p, t);
      } else if (p.kind === 'coral_arch') {
        drawCoralArchTerrace(ctx, p.x - 105, p.y - 260, 210, p.y + 20, '#ff85a1');
      } else if (p.kind === 'home_anemone' || p.kind === 'anemone') {
        drawAnemoneItem(ctx, { x: p.x, y: p.y, scale: p.scale || 1, wiggle: 0 }, L, t);
      }
    }
  }

  // ==================== Interactive Toys ====================
  function drawAnemoneItem(ctx, a, L, t) {
    const baseY = a.y !== undefined ? a.y : groundAt(L, a.x);
    const sc = a.scale || 1.0;
    const wiggleBoost = (a.wiggle || 0) * 14;
    const count = 16;

    ctx.save();
    ctx.translate(a.x, baseY + 6);
    ctx.scale(sc, sc);

    // Fleshy pleated coral-pink base
    const baseG = ctx.createLinearGradient(0, -24, 0, 12);
    baseG.addColorStop(0, '#c94a86');
    baseG.addColorStop(1, '#7a2050');
    ctx.fillStyle = baseG;
    ctx.beginPath();
    safeEllipse(ctx, 0, 0, 44, 18, 0);
    ctx.fill();

    // 16 wavy glowing pink/coral/violet bulb-tipped tentacles
    const colors = ['#ff7eb6', '#ff8f70', '#d883ff', '#ffa6c9'];
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const frac = i / (count - 1) - 0.5;
      const bx = frac * 62;
      const len = 54 + (1 - Math.abs(frac) * 1.4) * 28;
      const sway = Math.sin(t * 2.8 + i * 0.55 + a.x * 0.02) * (9 + wiggleBoost);
      const tx = frac * 94 + sway;
      const ty = -len + Math.cos(t * 2.1 + i) * 4;
      const col = colors[i % colors.length];

      ctx.strokeStyle = col;
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.moveTo(bx, -4);
      ctx.quadraticCurveTo(bx + sway * 0.5, -len * 0.55, tx, ty);
      ctx.stroke();

      // Glowing bulb tip
      ctx.fillStyle = shadeHex(col, 1.38);
      ctx.beginPath();
      safeArc(ctx, tx, ty, 5.2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawAnemones(ctx, L, cam, viewW, t) {
    const list = (L && L.anemones) || [];
    if (!list.length) return;
    const visLeft = (cam ? cam.x : 0) - 140;
    const visRight = (cam ? cam.x : 0) + (viewW || 1280) + 140;
    for (let i = 0; i < list.length; i++) {
      if (list[i].x < visLeft || list[i].x > visRight) continue;
      drawAnemoneItem(ctx, list[i], L, t);
    }
  }

  function drawClamsAndChests(ctx, L, cam, viewW, t) {
    const list = (L && (L.clams || L.chests)) || [];
    if (!list.length) return;
    const visLeft = (cam ? cam.x : 0) - 140;
    const visRight = (cam ? cam.x : 0) + (viewW || 1280) + 140;

    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.x < visLeft || c.x > visRight) continue;
      const open = clamp(c.openAnim !== undefined ? c.openAnim : (c.opened ? 1 : 0), 0, 1);

      ctx.save();
      ctx.translate(c.x, c.y);

      // Warm golden inner radiance when opening/open
      if (open > 0.05) {
        const glow = safeRadGrad(ctx, 0, -14, 4, 0, -14, 62);
        glow.addColorStop(0, `rgba(255, 240, 150, ${(0.72 * open).toFixed(2)})`);
        glow.addColorStop(0.55, `rgba(255, 195, 65, ${(0.28 * open).toFixed(2)})`);
        glow.addColorStop(1, 'rgba(255, 195, 65, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        safeArc(ctx, 0, -14, 62);
        ctx.fill();
      }

      if (c.kind === 'chest') {
        // Wooden pirate treasure chest
        ctx.fillStyle = '#7c431f';
        rr(ctx, -30, -8, 60, 32, 6);
        ctx.fill();
        ctx.fillStyle = '#f6b93b';
        ctx.fillRect(-20, -8, 7, 32);
        ctx.fillRect(13, -8, 7, 32);
        ctx.fillRect(-30, 4, 60, 5);

        // Glowing golden coins inside when open
        if (open > 0.1) {
          ctx.fillStyle = '#ffe066';
          for (let g = -16; g <= 16; g += 8) {
            ctx.beginPath();
            safeArc(ctx, g, -9, 5.5);
            ctx.fill();
          }
        }

        // Hinged chest lid
        ctx.save();
        ctx.translate(-28, -8);
        ctx.rotate(-open * 0.95);
        ctx.fillStyle = '#9a5429';
        rr(ctx, 0, -18, 56, 18, 9);
        ctx.fill();
        ctx.fillStyle = '#f6b93b';
        ctx.fillRect(8, -18, 7, 18);
        ctx.fillRect(41, -18, 7, 18);
        ctx.restore();
      } else {
        // Fluted lavender/gold giant clamshell
        // Lower shell cup
        const botG = ctx.createLinearGradient(0, -4, 0, 22);
        botG.addColorStop(0, '#e3b5ff');
        botG.addColorStop(1, '#8450b5');
        ctx.fillStyle = botG;
        ctx.beginPath();
        safeEllipse(ctx, 0, 6, 36, 16, 0);
        ctx.fill();

        // Pearlescent inner tongue + glowing pearl
        if (open > 0.08) {
          ctx.fillStyle = '#ff9ebb';
          ctx.beginPath();
          safeEllipse(ctx, 0, 2, 24, 8, 0);
          ctx.fill();

          const pg = safeRadGrad(ctx, -2, -6, 1, 0, -4, 11);
          pg.addColorStop(0, '#ffffff');
          pg.addColorStop(0.6, '#fff5cc');
          pg.addColorStop(1, '#ffd166');
          ctx.fillStyle = pg;
          ctx.beginPath();
          safeArc(ctx, 0, -4 - Math.sin(t * 3 + i) * 1.5, 9.5);
          ctx.fill();
        }

        // Hinged fluted upper shell
        ctx.save();
        ctx.translate(0, 2);
        ctx.scale(1, 0.45 + 0.55 * (1 - open));
        const topG = ctx.createLinearGradient(0, -34, 0, 4);
        topG.addColorStop(0, '#f3d1ff');
        topG.addColorStop(0.6, '#b97fe8');
        topG.addColorStop(1, '#7c45ad');
        ctx.fillStyle = topG;
        ctx.beginPath();
        safeEllipse(ctx, 0, -12, 36, 22, 0, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill();

        // Shell ribs
        ctx.strokeStyle = 'rgba(255, 240, 255, 0.48)';
        ctx.lineWidth = 2;
        for (let r = -2; r <= 2; r++) {
          ctx.beginPath();
          ctx.moveTo(0, -2);
          ctx.lineTo(r * 13, -30 + Math.abs(r) * 3);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.restore();
    }
  }

  function drawCannons(ctx, L, cam, viewW, t) {
    const list = (L && L.cannons) || [];
    if (!list.length) return;
    const visLeft = (cam ? cam.x : 0) - 160;
    const visRight = (cam ? cam.x : 0) + (viewW || 1280) + 160;

    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.x < visLeft || c.x > visRight) continue;
      const load = clamp(c.loadAnim || 0, 0, 1);
      const recoil = Math.sin(load * Math.PI) * 12;
      const ang = c.angle || 0;

      ctx.save();
      ctx.translate(c.x, c.y);

      // Sturdy timber & coral saddle mount
      ctx.fillStyle = '#5a3a24';
      rr(ctx, -28, 4, 56, 22, 8);
      ctx.fill();
      ctx.fillStyle = '#d4a359';
      ctx.beginPath();
      safeArc(ctx, 0, 4, 10);
      ctx.fill();

      // Rotated chunky barrel-cannon
      ctx.rotate(ang);
      ctx.translate(-recoil, 0);
      if (load > 0.01) {
        const sq = 1 + Math.sin(load * Math.PI) * 0.14;
        ctx.scale(1 / sq, sq);
      }

      // Barrel body (warm weathered oak + brass bands)
      const bg = ctx.createLinearGradient(0, -24, 0, 24);
      bg.addColorStop(0, '#9c5a32');
      bg.addColorStop(0.5, '#6e3b1e');
      bg.addColorStop(1, '#3d1e0d');
      ctx.fillStyle = bg;
      rr(ctx, -38, -22, 74, 44, 14);
      ctx.fill();

      // Brass rings
      ctx.fillStyle = '#f3b749';
      rr(ctx, -24, -24, 9, 48, 4);
      ctx.fill();
      rr(ctx, 14, -24, 9, 48, 4);
      ctx.fill();

      // Glowing aqua launch nozzle rim
      ctx.fillStyle = '#254a66';
      rr(ctx, 28, -25, 14, 50, 6);
      ctx.fill();

      const pulse = 0.65 + 0.35 * Math.sin(t * 5 + i);
      const ng = safeRadGrad(ctx, 40, 0, 2, 40, 0, 22);
      ng.addColorStop(0, `rgba(180, 255, 255, ${(0.95 * pulse).toFixed(2)})`);
      ng.addColorStop(1, 'rgba(40, 220, 255, 0)');
      ctx.fillStyle = ng;
      ctx.beginPath();
      safeArc(ctx, 40, 0, 22);
      ctx.fill();

      // Pulsing » » water-jet chevrons
      ctx.strokeStyle = 'rgba(185, 255, 255, 0.85)';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      for (let a = 0; a < 2; a++) {
        const shift = ((t * 36 + a * 16) % 32);
        ctx.globalAlpha = 1 - shift / 34;
        ctx.beginPath();
        ctx.moveTo(46 + shift, -10);
        ctx.lineTo(56 + shift, 0);
        ctx.lineTo(46 + shift, 10);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  function drawSingleJelly(ctx, j, t) {
    const r = j.r || 48;
    const sq = clamp(j.squash || 0, 0, 1);
    const glow = clamp(j.glow || 0, 0, 1);
    const bob = Math.sin(t * 2.4 + (j.phase || 0)) * 5;
    const sx = 1 + sq * 0.28 + Math.sin(t * 3 + (j.phase || 0)) * 0.04;
    const sy = 1 - sq * 0.24 - Math.sin(t * 3 + (j.phase || 0)) * 0.04;

    ctx.save();
    ctx.translate(j.x, j.y + bob);

    // Expanding bright pink bounce ring when bounced
    if (glow > 0.02) {
      const ringR = r * (1.1 + (1 - glow) * 1.1);
      ctx.strokeStyle = `rgba(255, 160, 235, ${(glow * 0.85).toFixed(2)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      safeArc(ctx, 0, -4, ringR);
      ctx.stroke();
    }

    // Outer bioluminescent halo
    const halo = safeRadGrad(ctx, 0, -6, r * 0.2, 0, -6, r * 1.55);
    halo.addColorStop(0, `rgba(255, 145, 230, ${(0.36 + glow * 0.34).toFixed(2)})`);
    halo.addColorStop(0.6, 'rgba(220, 75, 200, 0.14)');
    halo.addColorStop(1, 'rgba(180, 50, 190, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    safeArc(ctx, 0, -6, r * 1.55);
    ctx.fill();

    // 6 gently undulating ribbon tentacles (drawn beneath bell)
    ctx.lineCap = 'round';
    for (let k = 0; k < 6; k++) {
      const frac = k / 5 - 0.5;
      const tx0 = frac * r * 0.95;
      const len = r * (1.05 + (k % 2) * 0.32);
      const wv1 = Math.sin(t * 3.4 + k * 0.9 + (j.phase || 0)) * 11;
      const wv2 = Math.cos(t * 2.9 + k * 1.2) * 13;

      ctx.strokeStyle = k % 2 === 0 ? 'rgba(255, 145, 224, 0.72)' : 'rgba(232, 110, 240, 0.62)';
      ctx.lineWidth = 4 - (k % 2);
      ctx.beginPath();
      ctx.moveTo(tx0, 4);
      ctx.bezierCurveTo(tx0 + wv1, len * 0.36, tx0 - wv2, len * 0.72, tx0 + wv1 * 0.6, len);
      ctx.stroke();
    }

    // Bell transform with elastic jelly squash
    ctx.scale(sx, sy);

    // Outer translucent magenta-pink dome bell
    const bellG = safeRadGrad(ctx, -r * 0.22, -r * 0.38, r * 0.1, 0, -r * 0.1, r * 1.05);
    bellG.addColorStop(0, 'rgba(255, 232, 250, 0.92)');
    bellG.addColorStop(0.45, 'rgba(255, 116, 208, 0.78)');
    bellG.addColorStop(1, 'rgba(194, 48, 168, 0.66)');
    ctx.fillStyle = bellG;
    ctx.beginPath();
    safeEllipse(ctx, 0, 2, r * 0.94, r * 0.68, 0, Math.PI, Math.PI * 2);
    ctx.quadraticCurveTo(r * 0.5, 12, 0, 8);
    ctx.quadraticCurveTo(-r * 0.5, 12, -r * 0.94, 2);
    ctx.closePath();
    ctx.fill();

    // Inner glowing bioluminescent core dome
    const coreG = safeRadGrad(ctx, 0, -r * 0.22, 2, 0, -r * 0.18, r * 0.52);
    coreG.addColorStop(0, 'rgba(255, 250, 255, 0.9)');
    coreG.addColorStop(0.55, 'rgba(255, 150, 235, 0.55)');
    coreG.addColorStop(1, 'rgba(255, 90, 200, 0)');
    ctx.fillStyle = coreG;
    ctx.beginPath();
    safeEllipse(ctx, 0, -r * 0.16, r * 0.54, r * 0.36, 0);
    ctx.fill();

    // Delicate radial scalloped skirt along bottom rim
    ctx.fillStyle = 'rgba(255, 185, 238, 0.62)';
    const scallops = 7;
    for (let s = 0; s < scallops; s++) {
      const fx = ((s + 0.5) / scallops - 0.5) * r * 1.66;
      ctx.beginPath();
      safeArc(ctx, fx, 5, r * 0.14);
      ctx.fill();
    }

    // Crisp glossy top crescent highlight (NO cartoon googly eyes!)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    safeArc(ctx, -r * 0.08, -r * 0.08, r * 0.58, Math.PI * 1.15, Math.PI * 1.55);
    ctx.stroke();

    ctx.restore();
  }

  function drawJellies(ctx, L, cam, viewW, t) {
    const visLeft = (cam ? cam.x : 0) - 140;
    const visRight = (cam ? cam.x : 0) + (viewW || 1280) + 140;
    const jellies = (L && L.jellies) || [];
    for (let i = 0; i < jellies.length; i++) {
      if (jellies[i].x < visLeft || jellies[i].x > visRight) continue;
      drawSingleJelly(ctx, jellies[i], t);
    }

    // Also render jelly/mine_float/sponge/bloat bouncers if present on L.bouncers
    const bouncers = (L && L.bouncers) || [];
    for (let i = 0; i < bouncers.length; i++) {
      const b = bouncers[i];
      if (b.x < visLeft || b.x > visRight) continue;
      if (b.kind === 'jelly') {
        drawSingleJelly(ctx, b, t);
      } else if (b.kind === 'mine_float') {
        drawHangingMine(ctx, b.x, b.y, b.r || 42, t, i + 10);
      } else if (b.kind === 'sponge') {
        drawSpongeBouncer(ctx, b, t);
      } else if (b.kind === 'bloat') {
        drawBloatBouncer(ctx, b, t);
      }
    }
  }

  function drawSpongeBouncer(ctx, b, t) {
    const r = b.r || 44;
    const sq = clamp(b.squash || 0, 0, 1);
    const sx = 1 + sq * 0.26;
    const sy = 1 - sq * 0.22;
    ctx.save();
    ctx.translate(b.x, b.y + 12);
    ctx.scale(sx, sy);

    const sg = ctx.createLinearGradient(0, -r, 0, 18);
    sg.addColorStop(0, '#ffe169');
    sg.addColorStop(0.55, '#ff9f1c');
    sg.addColorStop(1, '#c96408');
    ctx.fillStyle = sg;
    ctx.beginPath();
    safeEllipse(ctx, 0, -r * 0.35, r * 0.92, r * 0.72, 0);
    ctx.fill();

    // Sponge pores
    ctx.fillStyle = 'rgba(155, 62, 5, 0.38)';
    for (let p = -2; p <= 2; p++) {
      ctx.beginPath();
      safeArc(ctx, p * 13, -r * 0.42 + (p % 2) * 10, 4.5 + Math.abs(p % 2) * 1.5);
      ctx.fill();
    }
    void t;
    ctx.restore();
  }

  function drawBloatBouncer(ctx, b, t) {
    const r = b.r || 44;
    const sq = clamp(b.squash || 0, 0, 1);
    const bob = Math.sin(t * 2.2 + (b.phase || 0)) * 5;
    ctx.save();
    ctx.translate(b.x, b.y + bob);
    ctx.scale(1 + sq * 0.25, 1 - sq * 0.2);

    // Puffer spikes
    ctx.fillStyle = '#e8c589';
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI * 2) / 12;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.14) * r * 0.78, Math.sin(a - 0.14) * r * 0.78);
      ctx.lineTo(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05);
      ctx.lineTo(Math.cos(a + 0.14) * r * 0.78, Math.sin(a + 0.14) * r * 0.78);
      ctx.closePath();
      ctx.fill();
    }

    // Puffed tan-cream body
    const bg = safeRadGrad(ctx, 0, 6, 4, 0, 0, r * 0.85);
    bg.addColorStop(0, '#fff7e0');
    bg.addColorStop(0.6, '#d9ab6c');
    bg.addColorStop(1, '#9c6b35');
    ctx.fillStyle = bg;
    ctx.beginPath();
    safeArc(ctx, 0, 0, r * 0.82);
    ctx.fill();

    // Cute puffer eyes & rosy cheeks
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    safeArc(ctx, -12, -10, 7);
    safeArc(ctx, 12, -10, 7);
    ctx.fill();
    ctx.fillStyle = '#1d2d44';
    ctx.beginPath();
    safeArc(ctx, -11, -10, 3.5);
    safeArc(ctx, 11, -10, 3.5);
    ctx.fill();

    ctx.restore();
  }

  // ==================== Morphing 36-Fish Moonfish Schools ====================
  const MOONFISH_COUNT = 36;

  function getMoonfishTarget(shape, idx) {
    if (shape === 'whale') {
      // 36-fish whale silhouette
      if (idx < 18) {
        // Oval body perimeter
        const a = (idx / 18) * Math.PI * 2;
        return { x: Math.cos(a) * 95 - 10, y: Math.sin(a) * 46 + 8 };
      }
      if (idx < 26) {
        // Tail fluke on left
        const k = idx - 18;
        const side = k < 4 ? -1 : 1;
        const step = k % 4;
        return { x: -112 - step * 10, y: 8 + side * (12 + step * 11) };
      }
      if (idx < 31) {
        // Dorsal wave / belly line
        const k = idx - 26;
        return { x: -55 + k * 28, y: 12 };
      }
      if (idx < 35) {
        // Water spout arc
        const k = idx - 31;
        return { x: 25 + (k % 2 === 0 ? -1 : 1) * (10 + k * 6), y: -52 - k * 10 };
      }
      // Whale eye
      return { x: 48, y: -6 };
    }

    if (shape === 'arrow') {
      // Giant Sparkling Arrow ➜ pointing right
      if (idx < 18) {
        // Horizontal shaft (2 rows of 9)
        const row = idx < 9 ? -14 : 14;
        const col = idx % 9;
        return { x: -105 + col * 20, y: row };
      }
      // Bold triangular arrowhead
      const k = idx - 18;
      if (k < 9) {
        return { x: 45 + k * 9, y: -64 + k * 8 };
      }
      return { x: 45 + (k - 9) * 9, y: 64 - (k - 9) * 8 };
    }

    // Default: Giant Smiley Face ('smile')
    if (idx < 22) {
      const a = (idx / 22) * Math.PI * 2;
      return { x: Math.cos(a) * 86, y: Math.sin(a) * 84 };
    }
    if (idx < 25) {
      const a = ((idx - 22) / 3) * Math.PI * 2;
      return { x: -32 + Math.cos(a) * 10, y: -26 + Math.sin(a) * 10 };
    }
    if (idx < 28) {
      const a = ((idx - 25) / 3) * Math.PI * 2;
      return { x: 32 + Math.cos(a) * 10, y: -26 + Math.sin(a) * 10 };
    }
    // Cheerful curved smile (8 fish)
    const u = (idx - 28) / 7;
    const sa = lerp(Math.PI * 0.18, Math.PI * 0.82, u);
    return { x: Math.cos(sa) * 48, y: 8 + Math.sin(sa) * 38 };
  }

  function drawMoonfishSchools(ctx, L, cam, viewW, t) {
    const list = (L && L.moonfish) || [];
    if (!list.length) return;
    const visLeft = (cam ? cam.x : 0) - 200;
    const visRight = (cam ? cam.x : 0) + (viewW || 1280) + 200;

    for (let s = 0; s < list.length; s++) {
      const m = list[s];
      if (m.x < visLeft || m.x > visRight) continue;
      const rawMorph = m.morph !== undefined ? m.morph : (m.triggered ? 1 : 0);
      const ease = clamp(rawMorph, 0, 1);
      const morphT = ease * ease * (3 - 2 * ease);

      ctx.save();
      ctx.translate(m.x, m.y);

      for (let i = 0; i < MOONFISH_COUNT; i++) {
        // Swirling school orbit
        const orbAng = t * (1.2 + (i % 3) * 0.25) + i * 0.45;
        const orbRx = 42 + (i % 5) * 15;
        const orbRy = 28 + (i % 4) * 11;
        const swirlX = Math.cos(orbAng) * orbRx;
        const swirlY = Math.sin(orbAng * 1.3 + i) * orbRy;

        // Target formation coordinate
        const tgt = getMoonfishTarget(m.shape || 'smile', i);
        const fx = lerp(swirlX, tgt.x + Math.sin(t * 2.5 + i) * 2.5, morphT);
        const fy = lerp(swirlY, tgt.y + Math.cos(t * 2.8 + i) * 2.5, morphT);

        // Swim direction angle
        const swimAng = lerp(orbAng + Math.PI * 0.5, Math.sin(t * 2 + i) * 0.12, morphT);
        const sz = 7.2 + (i % 3) * 1.1;

        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(swimAng);

        // Shimmering silver-blue diamond moonfish
        const fg = ctx.createLinearGradient(-sz, -sz, sz, sz);
        fg.addColorStop(0, '#eef9ff');
        fg.addColorStop(0.55, '#99d9f5');
        fg.addColorStop(1, '#4895cf');
        ctx.fillStyle = fg;

        ctx.beginPath();
        ctx.moveTo(sz * 1.15, 0);
        ctx.lineTo(0, -sz * 0.85);
        ctx.lineTo(-sz * 0.95, 0);
        ctx.lineTo(0, sz * 0.85);
        ctx.closePath();
        ctx.fill();

        // Forked tail
        ctx.beginPath();
        ctx.moveTo(-sz * 0.85, 0);
        ctx.lineTo(-sz * 1.45, -sz * 0.48);
        ctx.lineTo(-sz * 1.2, 0);
        ctx.lineTo(-sz * 1.45, sz * 0.48);
        ctx.closePath();
        ctx.fill();

        // Tiny glint dot
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        safeArc(ctx, sz * 0.35, -sz * 0.15, 1.4);
        ctx.fill();

        ctx.restore();
      }

      ctx.restore();
    }
  }

  function drawShells(ctx, L, cam, viewW, t) {
    const list = (L && (L.shells || L.pearls)) || [];
    if (!list.length) return;
    const visLeft = (cam ? cam.x : 0) - 100;
    const visRight = (cam ? cam.x : 0) + (viewW || 1280) + 100;

    for (let i = 0; i < list.length; i++) {
      const sh = list[i];
      if (sh.taken || sh.collected) continue;
      if (sh.x < visLeft || sh.x > visRight) continue;

      const phase = sh.phase !== undefined ? sh.phase : i * 0.7;
      const bobY = Math.sin(t * 2.6 + phase) * 5;
      const tilt = Math.sin(t * 1.9 + phase) * 0.14;
      const r = sh.r || 19;

      ctx.save();
      ctx.translate(sh.x, sh.y + bobY);

      // Soft golden-pearl halo
      const halo = safeRadGrad(ctx, 0, 0, 2, 0, 0, r * 1.65);
      halo.addColorStop(0, 'rgba(255, 245, 180, 0.55)');
      halo.addColorStop(0.55, 'rgba(255, 200, 95, 0.22)');
      halo.addColorStop(1, 'rgba(255, 200, 95, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      safeArc(ctx, 0, 0, r * 1.65);
      ctx.fill();

      ctx.rotate(tilt);

      // Sculpted golden-iridescent scallop shell silhouette
      const sg = ctx.createLinearGradient(-r, -r, r, r);
      sg.addColorStop(0, '#fff9db');
      sg.addColorStop(0.42, '#ffd86b');
      sg.addColorStop(0.8, '#ff9f43');
      sg.addColorStop(1, '#ffd4e8');
      ctx.fillStyle = sg;

      ctx.beginPath();
      ctx.moveTo(0, r * 0.78);
      ctx.lineTo(-r * 0.92, -r * 0.12);
      ctx.quadraticCurveTo(-r * 0.72, -r * 0.92, 0, -r * 0.94);
      ctx.quadraticCurveTo(r * 0.72, -r * 0.92, r * 0.92, -r * 0.12);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Delicate radiating shell ribs
      ctx.strokeStyle = 'rgba(185, 108, 22, 0.35)';
      ctx.lineWidth = 1.4;
      for (let rb = -2; rb <= 2; rb++) {
        ctx.beginPath();
        ctx.moveTo(0, r * 0.68);
        ctx.lineTo(rb * r * 0.34, -r * 0.68 + Math.abs(rb) * 3);
        ctx.stroke();
      }

      // Crisp 4-point specular star glint
      const glint = 0.55 + 0.45 * Math.sin(t * 4.2 + phase);
      const glR = 6.5 * glint;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(r * 0.36, -r * 0.48 - glR);
      ctx.lineTo(r * 0.36 + glR * 0.28, -r * 0.48 - glR * 0.28);
      ctx.lineTo(r * 0.36 + glR, -r * 0.48);
      ctx.lineTo(r * 0.36 + glR * 0.28, -r * 0.48 + glR * 0.28);
      ctx.lineTo(r * 0.36, -r * 0.48 + glR);
      ctx.lineTo(r * 0.36 - glR * 0.28, -r * 0.48 + glR * 0.28);
      ctx.lineTo(r * 0.36 - glR, -r * 0.48);
      ctx.lineTo(r * 0.36 - glR * 0.28, -r * 0.48 - glR * 0.28);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  function drawMidgroundAndTerrain(ctx, state, cam, viewW, t) {
    if (!state || !state.L) return;
    const L = state.L;
    const time = t || 0;

    drawTankBackGlass(ctx, L, cam, viewW, time);
    drawCurrents(ctx, L, cam, viewW, time);
    drawPropsBack(ctx, L, state, cam, viewW, time);
    drawGeysers(ctx, L, cam, viewW, time);
    drawTerraces(ctx, L, cam, viewW, time);
    drawSeabed(ctx, L, cam, viewW, time);
    drawAnemones(ctx, L, cam, viewW, time);
    drawClamsAndChests(ctx, L, cam, viewW, time);
    drawCannons(ctx, L, cam, viewW, time);
    drawJellies(ctx, L, cam, viewW, time);
    drawMoonfishSchools(ctx, L, cam, viewW, time);
    drawShells(ctx, L, cam, viewW, time);
  }

  // ==================== Foreground (World + Parallax + Pixel Space) ====================
  function drawTorpedoArchFront(ctx, L, cam, viewW) {
    const props = (L && L.props) || [];
    const visLeft = (cam ? cam.x : 0) - 240;
    const visRight = (cam ? cam.x : 0) + (viewW || 1280) + 240;

    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.kind !== 'torpedo_arch') continue;
      if (p.x < visLeft || p.x > visRight) continue;
      const sc = p.scale || 1.25;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(sc, sc);

      // Front right & outer curved rim drawn OVER Nemo & Bruce
      const rimG = ctx.createLinearGradient(0, -310, 96, -20);
      rimG.addColorStop(0, '#5c8194');
      rimG.addColorStop(0.55, '#3b5768');
      rimG.addColorStop(1, '#223644');
      ctx.fillStyle = rimG;

      ctx.beginPath();
      safeEllipse(ctx, 0, -168, 96, 152, 0, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.lineTo(14, -22);
      ctx.quadraticCurveTo(64, -168, 14, -312);
      ctx.closePath();
      ctx.fill();

      // Rusty rivets & coral crust on front rim
      ctx.strokeStyle = 'rgba(255, 250, 230, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      safeEllipse(ctx, 2, -168, 86, 142, 0, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();

      ctx.fillStyle = '#ff85a1';
      ctx.beginPath();
      safeArc(ctx, 72, -196, 18);
      safeArc(ctx, 78, -172, 13);
      ctx.fill();
      ctx.fillStyle = '#2ec4b6';
      ctx.beginPath();
      safeArc(ctx, 64, -110, 15);
      ctx.fill();

      ctx.restore();
    }
  }

  function drawTouchTrail(ctx, state) {
    const tr = state && state.touchTrail;
    if (!Array.isArray(tr) || tr.length < 2) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 1; i < tr.length; i++) {
      const p0 = tr[i - 1];
      const p1 = tr[i];
      const u = i / (tr.length - 1);
      const ptAlpha = p1.alpha !== undefined ? p1.alpha : u;

      ctx.globalAlpha = clamp(ptAlpha * 0.65, 0, 1);
      ctx.strokeStyle = i % 2 === 0 ? '#9cf8ff' : '#ffe999';
      ctx.lineWidth = 2 + u * 8;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();

      if (i % 3 === 0) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        safeArc(ctx, p1.x + (i % 2 ? 5 : -5), p1.y - 4, 2.5 + u * 2.5);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function drawHeartPath(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.72);
    ctx.bezierCurveTo(x - r * 1.15, y + r * 0.05, x - r * 0.95, y - r * 0.85, x, y - r * 0.28);
    ctx.bezierCurveTo(x + r * 0.95, y - r * 0.85, x + r * 1.15, y + r * 0.05, x, y + r * 0.72);
    ctx.closePath();
  }

  function drawParticles(ctx, state, cam, viewW) {
    const arr = (state && state.particles) || [];
    if (!arr.length) return;
    const visLeft = (cam ? cam.x : 0) - 120;
    const visRight = (cam ? cam.x : 0) + (viewW || 1280) + 120;

    ctx.save();
    for (let i = 0; i < arr.length; i++) {
      const p = arr[i];
      if (p.x < visLeft || p.x > visRight) continue;
      const lifeRatio = p.maxLife ? clamp(p.life / p.maxLife, 0, 1) : 1;
      const alpha = (p.alpha !== undefined ? p.alpha : 1) * lifeRatio;
      if (alpha <= 0.01) continue;

      const r = p.r || p.size || 6;
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);

      if (p.kind === 'bubble') {
        const bg = safeRadGrad(ctx, p.x - r * 0.3, p.y - r * 0.3, r * 0.1, p.x, p.y, r);
        bg.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
        bg.addColorStop(0.55, 'rgba(155, 245, 255, 0.25)');
        bg.addColorStop(1, 'rgba(95, 215, 255, 0.65)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        safeArc(ctx, p.x, p.y, r);
        ctx.fill();
        ctx.strokeStyle = 'rgba(220, 252, 255, 0.85)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (p.kind === 'sparkle') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.color || '#ffe761';
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.35);
        ctx.lineTo(r * 0.34, -r * 0.34);
        ctx.lineTo(r * 1.35, 0);
        ctx.lineTo(r * 0.34, r * 0.34);
        ctx.lineTo(0, r * 1.35);
        ctx.lineTo(-r * 0.34, r * 0.34);
        ctx.lineTo(-r * 1.35, 0);
        ctx.lineTo(-r * 0.34, -r * 0.34);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'heart') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.color || '#ff7eb6';
        drawHeartPath(ctx, 0, 0, r * 1.25);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        safeArc(ctx, -r * 0.38, -r * 0.28, r * 0.24);
        ctx.fill();
      } else if (p.kind === 'ink_heart') {
        // Fluffy pink octopus ink-heart cloud
        const grow = 1 + (1 - lifeRatio) * 0.55;
        ctx.translate(p.x, p.y);
        ctx.scale(grow, grow);
        ctx.fillStyle = p.color || '#ff9cd2';
        drawHeartPath(ctx, 0, 0, r * 1.5);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 212, 238, 0.65)';
        ctx.beginPath();
        safeArc(ctx, -r * 0.45, -r * 0.3, r * 0.52);
        safeArc(ctx, r * 0.45, -r * 0.3, r * 0.52);
        ctx.fill();
      } else if (p.kind === 'shockwave' || p.kind === 'ring') {
        const expR = p.radius !== undefined
          ? p.radius
          : (p.maxR !== undefined ? r : r + (1 - lifeRatio) * (p.maxRadius || 68));
        ctx.strokeStyle = p.color || '#ff94e8';
        ctx.lineWidth = Math.max(1.5, 4.5 * lifeRatio);
        ctx.beginPath();
        safeArc(ctx, p.x, p.y, expR);
        ctx.stroke();
      } else if (p.kind === 'confetti') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.scale(1, Math.cos((p.age || 0) * 9 + (p.rot || 0)));
        ctx.fillStyle = p.color || '#ffe761';
        rr(ctx, -r * 0.7, -r * 0.4, r * 1.4, r * 0.8, 2);
        ctx.fill();
      } else if (p.kind === 'splash') {
        const ang = Math.atan2(p.vy || 0, p.vx || 1);
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.fillStyle = p.color || '#d8fbff';
        ctx.beginPath();
        safeEllipse(ctx, 0, 0, r * 1.35, r * 0.55, 0);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color || '#ffffff';
        ctx.beginPath();
        safeArc(ctx, p.x, p.y, r);
        ctx.fill();
      }

      ctx.restore();
    }
    ctx.restore();
  }

  function drawForegroundKelp(ctx, L, cam, viewW, viewH, t) {
    const w = viewW || 1280;
    const h = viewH || 720;
    const camX = cam ? cam.x : 0;
    const theme = (L && L.theme) || 'reef';
    const scroll = camX * 1.18;
    const period = 920;
    const off = ((scroll % period) + period) % period;

    ctx.save();
    ctx.fillStyle = theme === 'jelly'
      ? 'rgba(14, 6, 36, 0.52)'
      : theme === 'sharks'
        ? 'rgba(3, 12, 22, 0.60)'
        : 'rgba(4, 34, 62, 0.44)';

    // Soft dark-silhouetted swaying kelp fronds along bottom corners & foreground edges
    const anchors = [
      { bx: 36, h: 165, dir: 1 },
      { bx: 88, h: 120, dir: 1 },
      { bx: w - 42, h: 175, dir: -1 },
      { bx: w - 96, h: 125, dir: -1 }
    ];

    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      const sway = Math.sin(t * 1.65 + i * 1.3) * 16;
      ctx.beginPath();
      ctx.moveTo(a.bx - 22, h + 10);
      ctx.quadraticCurveTo(a.bx - 8 + sway * 0.4, h - a.h * 0.55, a.bx + a.dir * 16 + sway, h - a.h);
      ctx.quadraticCurveTo(a.bx + 26 + sway * 0.3, h - a.h * 0.45, a.bx + 24, h + 10);
      ctx.closePath();
      ctx.fill();
    }

    // Periodic foreground 1.18x silhouette tufts skimming the very bottom edge
    for (let x = -off; x < w + 120; x += period) {
      for (let b = 0; b < 2; b++) {
        const kx = x + b * 42;
        const kh = 84 + b * 24;
        const sway = Math.sin(t * 2.1 + b + x * 0.01) * 12;
        ctx.beginPath();
        ctx.moveTo(kx - 14, h + 8);
        ctx.quadraticCurveTo(kx + sway * 0.5, h - kh * 0.55, kx + sway, h - kh);
        ctx.quadraticCurveTo(kx + 18 + sway * 0.4, h - kh * 0.5, kx + 14, h + 8);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function drawThreatVignette(ctx, state, pxW, pxH, t) {
    const threat = state ? (state.sharkThreat || 0) : 0;
    if (threat <= 0.02) return;

    const w = pxW || 1280;
    const h = pxH || 720;
    const pulse = 0.72 + 0.28 * Math.sin((t || 0) * 7.2);
    const alpha = clamp(threat * 0.62 * pulse, 0, 0.75);

    ctx.save();
    if (typeof ctx.setTransform === 'function') {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }

    const cx = w * 0.5;
    const cy = h * 0.5;
    const innerR = Math.min(w, h) * 0.34;
    const outerR = Math.hypot(w, h) * 0.55;
    const vg = safeRadGrad(ctx, cx, cy, innerR, cx, cy, outerR);
    vg.addColorStop(0, 'rgba(8, 12, 48, 0)');
    vg.addColorStop(0.65, `rgba(12, 16, 62, ${(alpha * 0.45).toFixed(3)})`);
    vg.addColorStop(1, `rgba(6, 8, 36, ${alpha.toFixed(3)})`);

    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function drawForeground(ctx, state, cam, viewW, viewH, pxW, pxH, t) {
    const time = t || 0;
    const L = state && state.L;

    // 1. World-space front layers (torpedo arch front rim, touch trail, particles)
    ctx.save();
    ctx.translate(-(cam ? (cam.x || 0) : 0) + (cam ? (cam.shakeX || 0) : 0), -(cam ? (cam.y || 0) : 0) + (cam ? (cam.shakeY || 0) : 0));
    drawTorpedoArchFront(ctx, L, cam, viewW);
    drawTouchTrail(ctx, state);
    drawParticles(ctx, state, cam, viewW);
    ctx.restore();

    // 2. Foreground parallax (1.18x) in logical viewport space (0..viewW, 0..720)
    drawForegroundKelp(ctx, L, cam, viewW, viewH, time);

    // 3. Pixel-space suspense edge vignette
    drawThreatVignette(ctx, state, pxW, pxH, time);
  }

  NEMO.ArtWorld = {
    drawBackdrop,
    drawMidgroundAndTerrain,
    drawForeground,
    rr,
    safeArc,
    safeEllipse,
    safeRadGrad
  };
})();
