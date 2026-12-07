import { CONTINENTS, FIREWORK_POOL_SIZE, GLOBE_PINS, SAMPLE_THEME } from './spike-sim.js';

const DEG2RAD = Math.PI / 180;
const FW_COLORS = ['#fde047', '#ef4444', '#22c55e', '#38bdf8'];

const STARS = Array.from({ length: 80 }, (_, i) => ({
  u: ((i * 73) % 97) / 97,
  v: ((i * 41) % 89) / 89,
  r: (i % 3) * 0.7 + 1.0,
}));

const CROWD = Array.from({ length: 90 }, (_, i) => ({
  u: (i + 0.5) / 90,
  row: i % 2,
  group: i % 3,
}));

export function createRenderer2D(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });

  let cssW = 1340;
  let cssH = 800;
  let dpr = 1;
  let globeRadius = 250;

  const fwBuckets = [
    new Int16Array(FIREWORK_POOL_SIZE),
    new Int16Array(FIREWORK_POOL_SIZE),
    new Int16Array(FIREWORK_POOL_SIZE),
    new Int16Array(FIREWORK_POOL_SIZE),
  ];
  const fwCounts = new Int16Array(4);

  let lastDrawCalls = 0;

  function resize() {
    cssW = Math.max(320, window.innerWidth);
    cssH = Math.max(240, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    globeRadius = Math.round(Math.min(cssW, cssH) * 0.34);
  }

  resize();

  function projectPoint(latDeg, lonDeg, centerLonDeg, centerLatDeg, cx, cy, r) {
    const phi = latDeg * DEG2RAD;
    const lam = lonDeg * DEG2RAD;
    const lam0 = centerLonDeg * DEG2RAD;
    const phi0 = centerLatDeg * DEG2RAD;

    const dLam = lam - lam0;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const sinPhi0 = Math.sin(phi0);
    const cosPhi0 = Math.cos(phi0);
    const cosDLam = Math.cos(dLam);

    const cosC = sinPhi0 * sinPhi + cosPhi0 * cosPhi * cosDLam;
    const x = cx + r * cosPhi * Math.sin(dLam);
    const y = cy - r * (cosPhi0 * sinPhi - sinPhi0 * cosPhi * cosDLam);
    return { x, y, cosC };
  }

  function renderGlobe(simState) {
    let dc = 0;
    const cx = cssW * 0.5;
    const cy = cssH * 0.51;
    const r = globeRadius;

    ctx.fillStyle = '#091326';
    ctx.fillRect(0, 0, cssW, cssH);
    dc++;

    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    for (let i = 0; i < STARS.length; i++) {
      const s = STARS[i];
      ctx.rect(s.u * cssW, s.v * cssH, s.r, s.r);
    }
    ctx.fill();
    dc++;

    ctx.fillStyle = '#0f2847';
    ctx.beginPath();
    ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(cx - r * 0.14, cy - r * 0.14, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    dc += 3;

    const cLon = simState.globe.lonDeg;
    const cLat = simState.globe.latDeg;
    const safeR = r - 1;
    for (let cIdx = 0; cIdx < CONTINENTS.length; cIdx++) {
      const cont = CONTINENTS[cIdx];
      let visibleCount = 0;
      ctx.beginPath();
      for (let i = 0; i < cont.poly.length; i++) {
        const [lon, lat] = cont.poly[i];
        const pt = projectPoint(lat, lon, cLon, cLat, cx, cy, safeR);
        if (pt.cosC > -0.15) visibleCount++;
        let px = pt.x;
        let py = pt.y;
        if (pt.cosC < 0) {
          const dx = px - cx;
          const dy = py - cy;
          const len = Math.hypot(dx, dy) || 1;
          px = cx + (dx / len) * safeR;
          py = cy + (dy / len) * safeR;
        }
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      if (visibleCount > 0) {
        ctx.closePath();
        ctx.fillStyle = cont.color;
        ctx.fill();
        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 2;
        ctx.stroke();
        dc += 2;
      }
    }

    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    dc++;

    const pulse = 1 + Math.sin(simState.globe.pulsePhase) * 0.16;
    for (let i = 0; i < GLOBE_PINS.length; i++) {
      const pin = GLOBE_PINS[i];
      const pt = projectPoint(pin.lat, pin.lon, cLon, cLat, cx, cy, r);
      if (pt.cosC <= 0.05) continue;

      const pinR = pin.isFeatured ? 10 * pulse : 7;
      ctx.fillStyle = pin.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pinR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      dc += 2;

      if (pin.isFeatured) {
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pin.name.toUpperCase(), pt.x, pt.y - 16);
        dc++;
      }
    }

    const pa = simState.globe.planeAngle;
    const planeX = cx + Math.cos(pa) * (r + 34);
    const planeY = cy + Math.sin(pa * 2) * (r * 0.28);
    ctx.save();
    ctx.translate(planeX, planeY);
    ctx.rotate(Math.cos(pa * 2) * 0.35);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-10, -7);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-10, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    dc++;

    return dc;
  }

  function renderStadium(simState) {
    let dc = 0;
    const st = simState.stadium;
    const t = st.truck;

    const camX = t.x * 0.35;
    const scaleX = cssW / 32;
    const groundY = cssH * 0.78;
    const depthScaleY = cssH * 0.011;
    const heightScale = cssH * 0.036;

    const toScreenX = (wx) => cssW * 0.5 + (wx - camX) * scaleX;
    const toScreenY = (wy, wz) => groundY + wz * depthScaleY - wy * heightScale;

    // 1. Non-overlapping sky, bleachers, and dirt bands
    const standTop = Math.round(cssH * 0.52);
    const tierH = Math.round(cssH * 0.05);
    const dirtTop = standTop + tierH * 3;

    ctx.fillStyle = '#48b8ff';
    ctx.fillRect(0, 0, cssW, standTop);
    ctx.fillStyle = '#ce2b37';
    ctx.fillRect(0, standTop, cssW, tierH);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, standTop + tierH, cssW, tierH);
    ctx.fillStyle = '#009246';
    ctx.fillRect(0, standTop + tierH * 2, cssW, tierH);
    ctx.fillStyle = '#cc8b4a';
    ctx.fillRect(0, dirtTop, cssW, cssH - dirtTop);
    ctx.fillStyle = '#b47435';
    ctx.fillRect(0, groundY - 8, cssW, 24);
    dc += 6;

    // 2. Parallax Alpine peaks (single fast polygon)
    const segW = cssW / 5;
    const shift = (((-camX * 6) % segW) + segW) % segW - segW;
    ctx.fillStyle = '#93c5fd';
    ctx.beginPath();
    ctx.moveTo(0, standTop);
    for (let i = 0; i <= 6; i++) {
      const mx = shift + i * segW;
      ctx.lineTo(mx + segW * 0.5, standTop - cssH * 0.18);
      ctx.lineTo(mx + segW, standTop);
    }
    ctx.closePath();
    ctx.fill();
    dc++;

    // 3. Parallax Italy Landmarks (Colosseum + Leaning Tower of Pisa)
    const par2 = -camX * 12;
    const colX = cssW * 0.16 + par2;
    ctx.fillStyle = '#e7d3b0';
    ctx.fillRect(colX, standTop - 72, 170, 72);
    ctx.fillRect(colX, standTop - 94, 128, 22);
    ctx.fillStyle = '#48b8ff';
    ctx.fillRect(colX + 16, standTop - 52, 20, 32);
    ctx.fillRect(colX + 54, standTop - 52, 20, 32);
    ctx.fillRect(colX + 92, standTop - 52, 20, 32);
    ctx.fillRect(colX + 130, standTop - 52, 20, 32);
    dc += 6;

    // Leaning Tower of Pisa (clean stacked tilted tiers — zero save/restore overhead)
    const pisaX = cssW * 0.62 + par2;
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(pisaX - 18, standTop - 28, 36, 28);
    ctx.fillRect(pisaX - 15, standTop - 56, 36, 28);
    ctx.fillRect(pisaX - 12, standTop - 84, 36, 28);
    ctx.fillRect(pisaX - 9, standTop - 108, 36, 24);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(pisaX - 2, standTop - 126, 26, 18);
    dc += 5;

    // 4. Pooled Cheering Crowd (90 spectators in 3 batched fill calls)
    const crowdSpan = cssW * 1.15;
    for (let g = 0; g < 3; g++) {
      const bounce = Math.max(0, Math.sin(st.crowdPhase + g * 2.1)) * 7;
      ctx.fillStyle = SAMPLE_THEME.crowdColors[g];
      ctx.beginPath();
      for (let i = 0; i < CROWD.length; i++) {
        const c = CROWD[i];
        if (c.group !== g) continue;
        const cx = ((c.u * crowdSpan - camX * 14) % crowdSpan + crowdSpan) % crowdSpan - cssW * 0.05;
        const cy = standTop + (c.row === 0 ? 14 : 38) - bounce;
        ctx.rect(cx - 4, cy - 10, 8, 13);
      }
      ctx.fill();
      dc++;
    }

    // 5. 2 Ramps
    for (let i = 0; i < st.ramps.length; i++) {
      const r = st.ramps[i];
      const x0 = toScreenX(r.x - r.dir * r.length * 0.5);
      const x1 = toScreenX(r.x + r.dir * r.length * 0.5);
      const yBase = toScreenY(0, r.z);
      const yTop = toScreenY(r.height, r.z);

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(x0, yBase);
      ctx.lineTo(x1, yBase);
      ctx.lineTo(x1, yTop);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x0, yBase);
      ctx.lineTo(x1, yTop);
      ctx.stroke();
      dc += 2;
    }

    // 6. 5 Crushable Cars + Blob Shadows (batched shadows, windows & wheels)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    for (let i = 0; i < st.cars.length; i++) {
      const c = st.cars[i];
      const cx = toScreenX(c.x);
      const cy = toScreenY(0, c.z);
      ctx.rect(cx - 38, cy - 3, 76, 10);
    }
    ctx.fill();
    dc++;

    for (let i = 0; i < st.cars.length; i++) {
      const c = st.cars[i];
      const cx = toScreenX(c.x);
      const cy = toScreenY(0, c.z);
      const sy = c.crush ? 0.35 : 1.0;
      const sx = c.crush ? 1.15 : 1.0;
      const bw = 68 * sx;
      const bh = 22 * sy;
      const rw = 38 * sx;
      const rh = 18 * sy;
      ctx.fillStyle = c.color;
      ctx.fillRect(cx - bw * 0.5, cy - 6 - bh, bw, bh);
      ctx.fillRect(cx - rw * 0.5, cy - 6 - bh - rh + 2, rw, rh);
      dc += 2;
    }

    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    for (let i = 0; i < st.cars.length; i++) {
      const c = st.cars[i];
      const cx = toScreenX(c.x);
      const cy = toScreenY(0, c.z);
      const sy = c.crush ? 0.35 : 1.0;
      const sx = c.crush ? 1.15 : 1.0;
      const rw = 38 * sx;
      const bh = 22 * sy;
      const rh = 18 * sy;
      ctx.rect(cx - rw * 0.36, cy - 6 - bh - rh + 5, rw * 0.72, rh * 0.6);
    }
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    for (let i = 0; i < st.cars.length; i++) {
      const c = st.cars[i];
      const cx = toScreenX(c.x);
      const cy = toScreenY(0, c.z);
      const sy = c.crush ? 0.35 : 1.0;
      const sx = c.crush ? 1.15 : 1.0;
      ctx.rect(cx - 26 * sx, cy - 14 * sy, 14, 14 * sy);
      ctx.rect(cx + 12 * sx, cy - 14 * sy, 14, 14 * sy);
    }
    ctx.fill();
    dc += 2;

    // 7. Monster Truck + Blob Shadow
    const tx = toScreenX(t.x);
    const tyGround = toScreenY(0, t.z);
    const ty = toScreenY(t.y, t.z);
    const facing = t.vx >= 0 ? 1 : -1;

    const shW = Math.max(80, 140 - t.y * 7);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(tx, tyGround + 4, shW * 0.5, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    dc++;

    const bounceY = t.springOffset * 14;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.scale(facing, 1);

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-42, -26);
    ctx.lineTo(-42, -54 + bounceY);
    ctx.moveTo(42, -26);
    ctx.lineTo(42, -54 + bounceY);
    ctx.stroke();

    // 2 rotating monster tires (vector circles + tread ticks)
    for (let w = 0; w < 2; w++) {
      const wx = w === 0 ? -42 : 42;
      ctx.save();
      ctx.translate(wx, -24);
      ctx.rotate(t.wheelAngle);
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.fillRect(-3, -24, 6, 6);
      ctx.fillRect(-3, 18, 6, 6);
      ctx.restore();
    }

    ctx.translate(0, -54 + bounceY);
    ctx.rotate(t.pitch * facing);

    const flameLen = 28 * t.nitro * (0.8 + 0.25 * Math.sin(st.time * 40));
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(-66, -12);
    ctx.lineTo(-66 - flameLen, -20);
    ctx.lineTo(-66, -28);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-62, -10, 124, 14);
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(-64, -36, 44, 28);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-20, -54, 48, 46);
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(28, -34, 38, 26);

    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(2, -48, 22, 18);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-10, -61, 26, 7);
    ctx.fillRect(62, -24, 9, 14);

    ctx.restore();
    dc += 12;

    // 8. Pooled Fireworks (single pass bucketed into 4 batched fills)
    const fw = st.fireworks;
    fwCounts[0] = 0;
    fwCounts[1] = 0;
    fwCounts[2] = 0;
    fwCounts[3] = 0;
    for (let i = 0; i < FIREWORK_POOL_SIZE; i++) {
      const p = fw[i];
      if (!p.active) continue;
      const cIdx = p.colorIdx;
      fwBuckets[cIdx][fwCounts[cIdx]++] = i;
    }
    for (let cIdx = 0; cIdx < 4; cIdx++) {
      const len = fwCounts[cIdx];
      if (len === 0) continue;
      const bucket = fwBuckets[cIdx];
      ctx.fillStyle = FW_COLORS[cIdx];
      ctx.beginPath();
      for (let k = 0; k < len; k++) {
        const p = fw[bucket[k]];
        const px = toScreenX(p.x);
        const py = toScreenY(p.y, p.z);
        const size = Math.max(3, (1 - p.life / p.maxLife) * 9);
        ctx.rect(px - size * 0.5, py - size * 0.5, size, size);
      }
      ctx.fill();
      dc++;
    }

    return dc;
  }

  function render(simState) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lastDrawCalls = simState.activeScene === 'globe'
      ? renderGlobe(simState)
      : renderStadium(simState);
  }

  function getStats() {
    return {
      drawCalls: lastDrawCalls,
      triangles: 0,
      truckTriangles: 0,
      rendererInfo: {
        api: 'Canvas2D',
        vendor: 'Browser 2D',
        renderer: 'HTML5 Canvas 2D',
        isSoftwareGL: false,
      },
    };
  }

  return {
    render,
    resize,
    getStats,
  };
}
