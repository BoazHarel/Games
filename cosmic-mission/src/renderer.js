/**
 * Cosmic Mission — Rich 2D Canvas Starfield, 20 Bespoke Astronomical Body
 * Illustrations, Friendly Starship with Thruster Trails & Scanner Beam,
 * and Celebration Sparkles.
 */

export function computeBodyLayout(bodies, width, height) {
  const isPortrait = height > width * 1.05;
  const cols = isPortrait ? 4 : 5;
  const rows = isPortrait ? 5 : 4;

  // Reserve comfortable edge margins so rings, tails, and labels never clip
  const padX = Math.max(36, Math.min(64, width * 0.065));
  const padTop = Math.max(24, Math.min(44, height * 0.075));
  const padBottom = Math.max(34, Math.min(54, height * 0.115));

  const innerW = Math.max(120, width - padX * 2);
  const innerH = Math.max(120, height - padTop - padBottom);

  const cellW = innerW / cols;
  const cellH = innerH / rows;
  const minCell = Math.min(cellW, cellH);

  // Adaptive radius: spacious on desktop/portrait, crisp and non-overlapping on 667x375
  const baseR = Math.max(13, Math.min(28, minCell * 0.255));
  const fontSize = width < 430 || height < 320 ? 10.5 : width > 950 ? 13 : 11.5;

  return bodies.map((body) => {
    const pos = isPortrait ? body.posPortrait : body.posLandscape;
    const x = padX + pos.x * innerW;
    const y = padTop + pos.y * innerH;
    const r = Math.round(baseR * body.radiusScale * 10) / 10;
    const hitR = Math.max(r + 12, Math.min(minCell * 0.44, 34));
    let labelGap = r + 11;
    if (body.id === 'saturn') labelGap = r * 0.95 + 12;
    else if (body.id === 'sun') labelGap = r * 1.18 + 10;
    else if (body.id === 'uranus') labelGap = r * 1.24 + 9;
    const labelY = Math.min(height - 10, y + labelGap);

    return {
      id: body.id,
      body,
      x,
      y,
      r,
      hitR,
      labelY,
      fontSize,
      isPortrait,
    };
  });
}

export function createStarfield(count = 150) {
  const stars = [];
  let s = 1337;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const palette = ['#ffffff', '#dbeeff', '#fff2cc', '#ffd9f0', '#b8f0ff'];
  for (let i = 0; i < count; i += 1) {
    stars.push({
      nx: next(),
      ny: next(),
      size: 0.65 + next() * 1.65,
      twinkleSpeed: 1.1 + next() * 2.6,
      phase: next() * Math.PI * 2,
      color: palette[Math.floor(next() * palette.length)],
      baseAlpha: 0.35 + next() * 0.55,
    });
  }
  return stars;
}

export function drawBackground(ctx, width, height, stars, time, isPortrait) {
  // Deep cosmic sky gradient
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#050819');
  bg.addColorStop(0.5, '#0b1330');
  bg.addColorStop(1, '#120d2c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle nebula washes for visual depth
  const washes = [
    { x: 0.14, y: 0.35, r: 0.34, color: 'rgba(255, 162, 54, 0.08)' },
    { x: 0.52, y: 0.55, r: 0.38, color: 'rgba(64, 152, 255, 0.07)' },
    { x: 0.88, y: 0.25, r: 0.34, color: 'rgba(232, 86, 206, 0.09)' },
    { x: 0.86, y: 0.82, r: 0.32, color: 'rgba(92, 118, 255, 0.08)' },
  ];
  const diag = Math.hypot(width, height);
  for (const w of washes) {
    const cx = w.x * width;
    const cy = w.y * height;
    const rad = w.r * diag * 0.5;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, w.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }

  // Subtle dashed cosmic sector lanes & asteroid pebble dust
  ctx.save();
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.09)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 7]);
  if (!isPortrait) {
    for (const frac of [0.22, 0.42, 0.63, 0.83]) {
      ctx.beginPath();
      ctx.moveTo(width * frac, 10);
      ctx.quadraticCurveTo(width * (frac + 0.025), height * 0.5, width * frac, height - 10);
      ctx.stroke();
    }
  } else {
    for (const frac of [0.22, 0.41, 0.61, 0.81]) {
      ctx.beginPath();
      ctx.moveTo(10, height * frac);
      ctx.quadraticCurveTo(width * 0.5, height * (frac + 0.02), width - 10, height * frac);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Twinkling starfield
  for (const st of stars) {
    const alpha = st.baseAlpha * (0.65 + 0.35 * Math.sin(time * st.twinkleSpeed + st.phase));
    ctx.fillStyle = st.color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(st.nx * width, st.ny * height, st.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSphere(ctx, cx, cy, r, stops) {
  const g = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.32, r * 0.12, cx, cy, r);
  for (const [offset, color] of stops) {
    g.addColorStop(offset, color);
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawShadowRim(ctx, cx, cy, r, strength = 0.38) {
  const shade = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.25, cx, cy, r);
  shade.addColorStop(0, 'rgba(255,255,255,0.12)');
  shade.addColorStop(0.68, 'rgba(0,0,0,0)');
  shade.addColorStop(1, `rgba(4,8,24,${strength})`);
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Draws a rich, bespoke illustration of any of the 20 astronomical bodies.
 * Used both on the interactive space chart AND in Discovery / Passport cards.
 */
export function drawBodyIllustration(ctx, body, cx, cy, r, time = 0, opts = {}) {
  const silhouette = Boolean(opts.silhouette);
  ctx.save();

  if (silhouette) {
    // Uncharted mystery silhouette for unstamped Space Passport slots
    const g = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.1, cx, cy, r * 1.25);
    g.addColorStop(0, 'rgba(130, 158, 224, 0.34)');
    g.addColorStop(0.75, 'rgba(40, 56, 108, 0.45)');
    g.addColorStop(1, 'rgba(18, 26, 56, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(160, 196, 255, 0.38)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(204, 224, 255, 0.72)';
    ctx.font = `700 ${Math.round(r * 0.95)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', cx, cy + 1);
    ctx.restore();
    return;
  }

  switch (body.id) {
    case 'sun': {
      // Animated corona halo
      const pulse = 1 + Math.sin(time * 2.4) * 0.05;
      const halo = ctx.createRadialGradient(cx, cy, r * 0.65, cx, cy, r * 1.65 * pulse);
      halo.addColorStop(0, 'rgba(255, 224, 102, 0.85)');
      halo.addColorStop(0.45, 'rgba(255, 138, 28, 0.36)');
      halo.addColorStop(1, 'rgba(255, 92, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.65 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Solar rays
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 0.25);
      for (let i = 0; i < 12; i += 1) {
        const a = (i * Math.PI * 2) / 12;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 214, 74, 0.65)' : 'rgba(255, 140, 32, 0.5)';
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.14) * r * 0.92, Math.sin(a - 0.14) * r * 0.92);
        ctx.lineTo(Math.cos(a) * r * 1.24, Math.sin(a) * r * 1.24);
        ctx.lineTo(Math.cos(a + 0.14) * r * 0.92, Math.sin(a + 0.14) * r * 0.92);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      drawSphere(ctx, cx, cy, r, [
        [0, '#fff9c4'],
        [0.45, '#ffd447'],
        [0.82, '#ff8e1f'],
        [1, '#e64c00'],
      ]);
      break;
    }

    case 'mercury': {
      drawSphere(ctx, cx, cy, r, [
        [0, '#dad5cd'],
        [0.55, '#a29b91'],
        [1, '#5d5750'],
      ]);
      const craters = [
        [-0.32, -0.22, 0.22],
        [0.24, 0.16, 0.26],
        [-0.1, 0.36, 0.16],
        [0.34, -0.30, 0.14],
      ];
      for (const [dx, dy, cr] of craters) {
        ctx.fillStyle = 'rgba(66, 61, 56, 0.55)';
        ctx.beginPath();
        ctx.arc(cx + dx * r, cy + dy * r, cr * r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(235, 228, 218, 0.42)';
        ctx.lineWidth = Math.max(1, r * 0.06);
        ctx.beginPath();
        ctx.arc(cx + dx * r - r * 0.03, cy + dy * r - r * 0.03, cr * r * 0.85, Math.PI * 0.9, Math.PI * 1.8);
        ctx.stroke();
      }
      drawShadowRim(ctx, cx, cy, r, 0.35);
      break;
    }

    case 'venus': {
      // Warm atmospheric glow
      const glow = ctx.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 1.32);
      glow.addColorStop(0, 'rgba(255, 206, 112, 0.42)');
      glow.addColorStop(1, 'rgba(255, 180, 72, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.32, 0, Math.PI * 2);
      ctx.fill();

      drawSphere(ctx, cx, cy, r, [
        [0, '#fff0ba'],
        [0.45, '#f2bb5a'],
        [0.85, '#c97c2b'],
        [1, '#8c4b14'],
      ]);

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 240, 196, 0.45)';
      ctx.lineWidth = r * 0.22;
      ctx.lineCap = 'round';
      for (const yOff of [-0.42, -0.04, 0.34]) {
        ctx.beginPath();
        ctx.moveTo(cx - r * 1.1, cy + yOff * r);
        ctx.bezierCurveTo(
          cx - r * 0.3,
          cy + (yOff - 0.16) * r,
          cx + r * 0.3,
          cy + (yOff + 0.16) * r,
          cx + r * 1.1,
          cy + yOff * r
        );
        ctx.stroke();
      }
      ctx.restore();
      drawShadowRim(ctx, cx, cy, r, 0.32);
      break;
    }

    case 'earth': {
      const atmo = ctx.createRadialGradient(cx, cy, r * 0.82, cx, cy, r * 1.32);
      atmo.addColorStop(0, 'rgba(92, 198, 255, 0.45)');
      atmo.addColorStop(1, 'rgba(64, 152, 255, 0)');
      ctx.fillStyle = atmo;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.32, 0, Math.PI * 2);
      ctx.fill();

      drawSphere(ctx, cx, cy, r, [
        [0, '#6ed1ff'],
        [0.5, '#1e82e6'],
        [1, '#0d3f8c'],
      ]);

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      // Lush green continents
      ctx.fillStyle = '#4cd97b';
      ctx.beginPath();
      ctx.ellipse(cx - r * 0.34, cy - r * 0.16, r * 0.34, r * 0.42, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + r * 0.34, cy - r * 0.08, r * 0.36, r * 0.3, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + r * 0.2, cy + r * 0.42, r * 0.24, r * 0.2, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Polar ice cap
      ctx.fillStyle = 'rgba(245, 252, 255, 0.85)';
      ctx.beginPath();
      ctx.ellipse(cx, cy - r * 0.9, r * 0.5, r * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();

      // Swirling white clouds
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.ellipse(cx - r * 0.1, cy - r * 0.35, r * 0.44, r * 0.1, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + r * 0.18, cy + r * 0.2, r * 0.42, r * 0.09, 0.12, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      drawShadowRim(ctx, cx, cy, r, 0.34);
      break;
    }

    case 'moon': {
      drawSphere(ctx, cx, cy, r, [
        [0, '#f5f7fc'],
        [0.58, '#c5ccd9'],
        [1, '#7e8698'],
      ]);
      // Soft dark maria + craters
      ctx.fillStyle = 'rgba(105, 114, 134, 0.42)';
      ctx.beginPath();
      ctx.arc(cx - r * 0.24, cy - r * 0.16, r * 0.28, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.28, cy + r * 0.12, r * 0.24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(84, 92, 110, 0.5)';
      for (const [dx, dy, cr] of [
        [0.14, -0.34, 0.14],
        [-0.28, 0.32, 0.18],
        [0.02, 0.08, 0.12],
      ]) {
        ctx.beginPath();
        ctx.arc(cx + dx * r, cy + dy * r, cr * r, 0, Math.PI * 2);
        ctx.fill();
      }
      drawShadowRim(ctx, cx, cy, r, 0.3);
      break;
    }

    case 'mars': {
      drawSphere(ctx, cx, cy, r, [
        [0, '#ff9a70'],
        [0.5, '#d95732'],
        [1, '#7d2612'],
      ]);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      // Darker basaltic plains
      ctx.fillStyle = 'rgba(118, 34, 16, 0.48)';
      ctx.beginPath();
      ctx.ellipse(cx + r * 0.16, cy + r * 0.08, r * 0.46, r * 0.22, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx - r * 0.34, cy - r * 0.2, r * 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Tiny white north polar cap
      ctx.fillStyle = 'rgba(255, 246, 242, 0.88)';
      ctx.beginPath();
      ctx.ellipse(cx, cy - r * 0.88, r * 0.34, r * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      drawShadowRim(ctx, cx, cy, r, 0.34);
      break;
    }

    case 'ceres': {
      drawSphere(ctx, cx, cy, r, [
        [0, '#c8d0dc'],
        [0.55, '#8791a1'],
        [1, '#4b5260'],
      ]);
      // Craters + famous Occator bright salt spots
      ctx.fillStyle = 'rgba(55, 62, 74, 0.55)';
      ctx.beginPath();
      ctx.arc(cx - r * 0.26, cy + r * 0.22, r * 0.22, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.2, cy - r * 0.16, r * 0.24, 0, Math.PI * 2);
      ctx.fill();

      // Glowing white salt spots in Occator crater
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + r * 0.2, cy - r * 0.16, Math.max(1.8, r * 0.11), 0, Math.PI * 2);
      ctx.arc(cx + r * 0.31, cy - r * 0.1, Math.max(1.1, r * 0.06), 0, Math.PI * 2);
      ctx.fill();
      drawShadowRim(ctx, cx, cy, r, 0.34);
      break;
    }

    case 'vesta': {
      // Mini asteroid belt pebbles orbiting around Vesta
      const pebbles = [
        [-1.25, -0.55, 0.14],
        [-1.08, 0.62, 0.11],
        [1.18, -0.44, 0.13],
        [1.24, 0.48, 0.1],
        [0.25, -1.16, 0.1],
        [-0.35, 1.12, 0.11],
      ];
      ctx.fillStyle = '#9e8f80';
      for (const [px, py, pr] of pebbles) {
        const wobble = Math.sin(time * 1.4 + px * 3) * 1.2;
        ctx.beginPath();
        ctx.arc(cx + px * r, cy + py * r + wobble, Math.max(1.5, pr * r), 0, Math.PI * 2);
        ctx.fill();
      }

      // Lumpy irregular potato-shaped Vesta body
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.18);
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, -r * 0.15);
      ctx.bezierCurveTo(-r * 0.85, -r * 0.92, r * 0.25, -r * 0.98, r * 0.88, -r * 0.44);
      ctx.bezierCurveTo(r * 1.1, r * 0.18, r * 0.72, r * 0.88, -r * 0.08, r * 0.85);
      ctx.bezierCurveTo(-r * 0.78, r * 0.82, -r * 1.05, r * 0.35, -r * 0.95, -r * 0.15);
      ctx.closePath();

      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.12, 0, 0, r * 1.1);
      g.addColorStop(0, '#e0d0bc');
      g.addColorStop(0.55, '#9d8974');
      g.addColorStop(1, '#54463b');
      ctx.fillStyle = g;
      ctx.fill();

      // Rheasilvia giant south crater & grooves
      ctx.fillStyle = 'rgba(68, 56, 46, 0.55)';
      ctx.beginPath();
      ctx.arc(r * 0.15, r * 0.32, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-r * 0.34, -r * 0.22, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'jupiter': {
      drawSphere(ctx, cx, cy, r, [
        [0, '#f8e6cc'],
        [0.6, '#d99e68'],
        [1, '#8c542b'],
      ]);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      const bands = [
        [-0.72, 0.22, '#c78c5a'],
        [-0.42, 0.2, '#f5e1c3'],
        [-0.14, 0.22, '#b9653b'],
        [0.14, 0.2, '#f0d5b0'],
        [0.44, 0.22, '#c47446'],
        [0.72, 0.24, '#9a5a36'],
      ];
      for (const [yOff, h, col] of bands) {
        ctx.fillStyle = col;
        ctx.fillRect(cx - r * 1.1, cy + yOff * r, r * 2.2, h * r);
      }

      // Great Red Spot
      ctx.fillStyle = '#e04f2e';
      ctx.beginPath();
      ctx.ellipse(cx + r * 0.28, cy + r * 0.22, r * 0.28, r * 0.17, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 224, 196, 0.65)';
      ctx.lineWidth = Math.max(1, r * 0.06);
      ctx.stroke();

      ctx.restore();
      drawShadowRim(ctx, cx, cy, r, 0.34);
      break;
    }

    case 'europa': {
      drawSphere(ctx, cx, cy, r, [
        [0, '#f4fbff'],
        [0.58, '#c5e2f2'],
        [1, '#79a4c4'],
      ]);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      // Iconic reddish-brown tectonic ice cracks (lineae)
      ctx.strokeStyle = 'rgba(176, 98, 66, 0.68)';
      ctx.lineWidth = Math.max(1, r * 0.075);
      const cracks = [
        [-0.9, -0.35, 0.85, 0.45],
        [-0.75, 0.45, 0.78, -0.38],
        [-0.22, -0.92, 0.36, 0.9],
        [-0.85, 0.05, 0.9, -0.08],
      ];
      for (const [x1, y1, x2, y2] of cracks) {
        ctx.beginPath();
        ctx.moveTo(cx + x1 * r, cy + y1 * r);
        ctx.quadraticCurveTo(cx, cy + (y1 + y2) * 0.25 * r, cx + x2 * r, cy + y2 * r);
        ctx.stroke();
      }
      ctx.restore();
      drawShadowRim(ctx, cx, cy, r, 0.3);
      break;
    }

    case 'saturn': {
      // Back half of Saturn's dazzling icy rings
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.32);

      // Outer ring back arc
      ctx.strokeStyle = 'rgba(244, 214, 148, 0.82)';
      ctx.lineWidth = Math.max(3, r * 0.28);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.72, r * 0.52, 0, Math.PI, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 240, 198, 0.65)';
      ctx.lineWidth = Math.max(1.5, r * 0.1);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.38, r * 0.41, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Planet sphere
      drawSphere(ctx, cx, cy, r * 0.88, [
        [0, '#fff4cf'],
        [0.52, '#e6c278'],
        [1, '#9c783c'],
      ]);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = 'rgba(182, 138, 66, 0.35)';
      ctx.fillRect(cx - r, cy - r * 0.32, r * 2, r * 0.22);
      ctx.fillRect(cx - r, cy + r * 0.14, r * 2, r * 0.22);
      ctx.restore();
      drawShadowRim(ctx, cx, cy, r * 0.88, 0.32);

      // Front half of rings crossing over planet
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.32);
      ctx.strokeStyle = 'rgba(248, 224, 166, 0.92)';
      ctx.lineWidth = Math.max(3, r * 0.28);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.72, r * 0.52, 0, 0, Math.PI);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(128, 96, 48, 0.55)';
      ctx.lineWidth = Math.max(1, r * 0.06);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.56, r * 0.47, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'titan': {
      // Thick golden-orange atmospheric haze
      const haze = ctx.createRadialGradient(cx, cy, r * 0.72, cx, cy, r * 1.38);
      haze.addColorStop(0, 'rgba(255, 192, 82, 0.55)');
      haze.addColorStop(0.7, 'rgba(245, 146, 36, 0.22)');
      haze.addColorStop(1, 'rgba(245, 146, 36, 0)');
      ctx.fillStyle = haze;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.38, 0, Math.PI * 2);
      ctx.fill();

      drawSphere(ctx, cx, cy, r, [
        [0, '#ffe299'],
        [0.52, '#f0a63a'],
        [1, '#a85a16'],
      ]);
      drawShadowRim(ctx, cx, cy, r, 0.28);
      break;
    }

    case 'uranus': {
      // Vertical tilted ring (back)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(1.38);
      ctx.strokeStyle = 'rgba(190, 246, 255, 0.55)';
      ctx.lineWidth = Math.max(2, r * 0.13);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.48, r * 0.34, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      drawSphere(ctx, cx, cy, r * 0.92, [
        [0, '#d8fbff'],
        [0.52, '#7ce3ee'],
        [1, '#3996b0'],
      ]);
      drawShadowRim(ctx, cx, cy, r * 0.92, 0.28);

      // Vertical tilted ring (front)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(1.38);
      ctx.strokeStyle = 'rgba(208, 250, 255, 0.78)';
      ctx.lineWidth = Math.max(2, r * 0.13);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.48, r * 0.34, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'neptune': {
      const glow = ctx.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 1.3);
      glow.addColorStop(0, 'rgba(84, 134, 255, 0.42)');
      glow.addColorStop(1, 'rgba(54, 92, 230, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.3, 0, Math.PI * 2);
      ctx.fill();

      drawSphere(ctx, cx, cy, r, [
        [0, '#7eb0ff'],
        [0.48, '#3668eb'],
        [1, '#162d80'],
      ]);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      // High-altitude wispy white methane wind streaks + dark storm
      ctx.fillStyle = 'rgba(18, 42, 128, 0.58)';
      ctx.beginPath();
      ctx.ellipse(cx - r * 0.2, cy + r * 0.15, r * 0.26, r * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(218, 240, 255, 0.72)';
      ctx.lineWidth = Math.max(1.2, r * 0.1);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.62, cy - r * 0.34);
      ctx.lineTo(cx + r * 0.44, cy - r * 0.28);
      ctx.moveTo(cx - r * 0.3, cy + r * 0.42);
      ctx.lineTo(cx + r * 0.56, cy + r * 0.36);
      ctx.stroke();
      ctx.restore();
      drawShadowRim(ctx, cx, cy, r, 0.32);
      break;
    }

    case 'pluto': {
      drawSphere(ctx, cx, cy, r, [
        [0, '#eed9cb'],
        [0.55, '#c49b84'],
        [1, '#6f4e40'],
      ]);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      // Iconic bright snowy heart (Tombaugh Regio)
      ctx.fillStyle = '#fff5ee';
      const hx = cx + r * 0.12;
      const hy = cy + r * 0.08;
      const hs = r * 0.46;
      ctx.beginPath();
      ctx.moveTo(hx, hy + hs * 0.72);
      ctx.bezierCurveTo(hx - hs * 0.95, hy + hs * 0.08, hx - hs * 0.75, hy - hs * 0.75, hx, hy - hs * 0.25);
      ctx.bezierCurveTo(hx + hs * 0.75, hy - hs * 0.75, hx + hs * 0.95, hy + hs * 0.08, hx, hy + hs * 0.72);
      ctx.fill();
      ctx.restore();
      drawShadowRim(ctx, cx, cy, r, 0.32);
      break;
    }

    case 'halleys-comet': {
      // Sweeping translucent blue ion tail + pale gold dust tail
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.42);

      const ionGrad = ctx.createLinearGradient(-r * 0.4, 0, r * 1.8, 0);
      ionGrad.addColorStop(0, 'rgba(134, 245, 255, 0.92)');
      ionGrad.addColorStop(0.5, 'rgba(84, 198, 255, 0.42)');
      ionGrad.addColorStop(1, 'rgba(84, 198, 255, 0)');
      ctx.fillStyle = ionGrad;
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, -r * 0.28);
      ctx.quadraticCurveTo(r * 0.55, -r * 0.52, r * 1.75, -r * 0.26);
      ctx.lineTo(r * 1.55, r * 0.16);
      ctx.quadraticCurveTo(r * 0.45, r * 0.28, -r * 0.45, r * 0.28);
      ctx.closePath();
      ctx.fill();

      const dustGrad = ctx.createLinearGradient(-r * 0.4, 0, r * 1.5, r * 0.5);
      dustGrad.addColorStop(0, 'rgba(255, 248, 214, 0.72)');
      dustGrad.addColorStop(1, 'rgba(255, 232, 168, 0)');
      ctx.fillStyle = dustGrad;
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, 0);
      ctx.quadraticCurveTo(r * 0.4, r * 0.58, r * 1.42, r * 0.54);
      ctx.lineTo(r * 1.1, r * 0.05);
      ctx.closePath();
      ctx.fill();

      // Bright icy coma + sparkling nucleus
      const coma = ctx.createRadialGradient(-r * 0.42, 0, r * 0.08, -r * 0.42, 0, r * 0.68);
      coma.addColorStop(0, '#ffffff');
      coma.addColorStop(0.45, 'rgba(176, 246, 255, 0.85)');
      coma.addColorStop(1, 'rgba(104, 214, 255, 0)');
      ctx.fillStyle = coma;
      ctx.beginPath();
      ctx.arc(-r * 0.42, 0, r * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'orion-nebula': {
      // Glowing pink, purple, and cyan star nursery clouds
      const puffs = [
        [-0.36, -0.22, 0.92, 'rgba(255, 76, 198, 0.78)'],
        [0.34, 0.2, 0.94, 'rgba(154, 88, 255, 0.78)'],
        [0.14, -0.32, 0.78, 'rgba(72, 224, 255, 0.65)'],
        [-0.2, 0.34, 0.8, 'rgba(255, 134, 222, 0.68)'],
        [0, 0, 0.65, 'rgba(255, 240, 252, 0.92)'],
      ];
      for (const [dx, dy, pr, col] of puffs) {
        const g = ctx.createRadialGradient(
          cx + dx * r,
          cy + dy * r,
          0,
          cx + dx * r,
          cy + dy * r,
          pr * r * 1.25
        );
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx + dx * r, cy + dy * r, pr * r * 1.25, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sparkling newborn Trapezium stars inside
      const babyStars = [
        [-0.14, -0.1, 2.2],
        [0.18, -0.06, 2.0],
        [-0.04, 0.16, 1.8],
        [0.32, 0.28, 1.6],
        [-0.36, 0.12, 1.5],
      ];
      ctx.fillStyle = '#ffffff';
      for (const [sx, sy, sr] of babyStars) {
        const tw = 0.7 + 0.3 * Math.sin(time * 3 + sx * 10);
        ctx.globalAlpha = tw;
        ctx.beginPath();
        ctx.arc(cx + sx * r, cy + sy * r, Math.max(1.2, sr * (r / 20)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }

    case 'crab-nebula': {
      // Glowing teal pulsar heart + fiery orange tangled filaments
      const core = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r * 1.25);
      core.addColorStop(0, 'rgba(220, 255, 255, 0.95)');
      core.addColorStop(0.35, 'rgba(66, 232, 206, 0.72)');
      core.addColorStop(0.75, 'rgba(255, 118, 52, 0.34)');
      core.addColorStop(1, 'rgba(255, 84, 42, 0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.25, 0, Math.PI * 2);
      ctx.fill();

      // Web of bright orange-red filaments
      ctx.strokeStyle = 'rgba(255, 134, 68, 0.85)';
      ctx.lineWidth = Math.max(1.2, r * 0.085);
      ctx.lineCap = 'round';
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI * 2) / 8 + 0.25;
        const a2 = a + 0.55;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r * 0.28, cy + Math.sin(a) * r * 0.28);
        ctx.quadraticCurveTo(
          cx + Math.cos(a + 0.25) * r * 1.08,
          cy + Math.sin(a + 0.25) * r * 1.08,
          cx + Math.cos(a2) * r * 0.82,
          cy + Math.sin(a2) * r * 0.82
        );
        ctx.stroke();
      }

      // Bright pulsar sparkle in center
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(2, r * 0.16), 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'black-hole': {
      // Fiery golden gravitational light halo & tilted glowing ring
      const glow = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r * 1.5);
      glow.addColorStop(0, 'rgba(255, 198, 92, 0.92)');
      glow.addColorStop(0.45, 'rgba(255, 118, 34, 0.55)');
      glow.addColorStop(1, 'rgba(255, 68, 12, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Tilted glowing golden swirl disk (back)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.24);
      ctx.strokeStyle = 'rgba(255, 224, 128, 0.92)';
      ctx.lineWidth = Math.max(2.6, r * 0.22);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.55, r * 0.36, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Bent top light arch + pitch-black center
      ctx.strokeStyle = 'rgba(255, 212, 114, 0.9)';
      ctx.lineWidth = Math.max(2, r * 0.14);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#03040a';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.64, 0, Math.PI * 2);
      ctx.fill();

      // Front glowing disk slice
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.24);
      ctx.strokeStyle = 'rgba(255, 240, 178, 0.96)';
      ctx.lineWidth = Math.max(2.4, r * 0.2);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.55, r * 0.36, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'andromeda-galaxy': {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.42);
      ctx.scale(1.38, 0.58);

      // Outer violet-blue galactic disk glow
      const disk = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 1.2);
      disk.addColorStop(0, 'rgba(255, 248, 220, 0.98)');
      disk.addColorStop(0.28, 'rgba(246, 212, 255, 0.72)');
      disk.addColorStop(0.62, 'rgba(136, 124, 255, 0.42)');
      disk.addColorStop(1, 'rgba(92, 80, 220, 0)');
      ctx.fillStyle = disk;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.2, 0, Math.PI * 2);
      ctx.fill();

      // Two glowing spiral arms
      ctx.strokeStyle = 'rgba(218, 212, 255, 0.85)';
      ctx.lineWidth = Math.max(1.8, r * 0.16);
      ctx.lineCap = 'round';
      for (let arm = 0; arm < 2; arm += 1) {
        ctx.beginPath();
        for (let t = 0; t <= 16; t += 1) {
          const frac = t / 16;
          const angle = arm * Math.PI + frac * Math.PI * 1.85 + time * 0.15;
          const rad = frac * r * 1.05;
          const px = Math.cos(angle) * rad;
          const py = Math.sin(angle) * rad;
          if (t === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // Warm golden bright core
      ctx.fillStyle = '#fff9df';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    default: {
      drawSphere(ctx, cx, cy, r, [
        [0, '#ffffff'],
        [1, body.accentColor || '#88b4ff'],
      ]);
      break;
    }
  }

  ctx.restore();
}

export function drawBodyBadgeOverlay(ctx, item, isStamped, isHinted, isHovered, time) {
  const { x, y, r, labelY, fontSize, body } = item;

  // Soft hint radar ring when Hint is active on the mission target
  if (isHinted) {
    const pulse = (time * 1.15) % 1;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 224, 102, ${(1 - pulse) * 0.88})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.15 + pulse * r * 1.1, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 224, 102, 0.55)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Hover highlight ring
  if (isHovered) {
    ctx.save();
    ctx.strokeStyle = 'rgba(134, 240, 255, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Collected passport stamp star badge at top-right of body
  if (isStamped) {
    const bx = x + r * 0.82;
    const by = y - r * 0.78;
    const br = Math.max(6.5, Math.min(9.5, r * 0.38));
    ctx.save();
    ctx.fillStyle = '#10214a';
    ctx.strokeStyle = '#ffd84d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawStarShape(ctx, bx, by, br * 0.66, 5, '#ffe052');
    ctx.restore();
  }

  // Crisp high-contrast label pill below body
  ctx.save();
  ctx.font = `700 ${fontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = body.shortName;
  const textW = ctx.measureText(label).width;
  const pillW = textW + 12;
  const pillH = fontSize + 6;
  const px = x - pillW / 2;
  const py = labelY - pillH / 2;

  ctx.fillStyle = isStamped ? 'rgba(17, 36, 74, 0.88)' : 'rgba(9, 15, 38, 0.82)';
  ctx.strokeStyle = isStamped ? 'rgba(255, 216, 77, 0.55)' : 'rgba(148, 186, 255, 0.28)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, px, py, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f2f7ff';
  ctx.fillText(label, x, labelY + 0.5);
  ctx.restore();
}

export function drawScannerBeam(ctx, shipX, shipY, targetX, targetY, targetR, progress, time) {
  const dx = targetX - shipX;
  const dy = targetY - shipY;
  const angle = Math.atan2(dy, dx);
  const dist = Math.hypot(dx, dy);
  const spread = Math.max(targetR * 1.05, 18);

  const perpX = -Math.sin(angle);
  const perpY = Math.cos(angle);

  ctx.save();
  // Translucent cyan-mint scanner cone
  const grad = ctx.createLinearGradient(shipX, shipY, targetX, targetY);
  grad.addColorStop(0, 'rgba(120, 255, 240, 0.72)');
  grad.addColorStop(0.65, 'rgba(64, 224, 255, 0.34)');
  grad.addColorStop(1, 'rgba(92, 255, 214, 0.14)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(shipX + Math.cos(angle) * 12, shipY + Math.sin(angle) * 12);
  ctx.lineTo(targetX + perpX * spread, targetY + perpY * spread);
  ctx.lineTo(targetX - perpX * spread, targetY - perpY * spread);
  ctx.closePath();
  ctx.fill();

  // Animated scan wave lines traveling down the beam
  for (let i = 0; i < 3; i += 1) {
    const t = ((time * 2.8 + i / 3) % 1);
    const sx = shipX + dx * (0.18 + t * 0.82);
    const sy = shipY + dy * (0.18 + t * 0.82);
    const halfW = spread * (0.18 + t * 0.82);
    ctx.strokeStyle = `rgba(176, 255, 246, ${(1 - t) * 0.85})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx + perpX * halfW, sy + perpY * halfW);
    ctx.lineTo(sx - perpX * halfW, sy - perpY * halfW);
    ctx.stroke();
  }

  // Pulsing target lock ring around the scanned body
  ctx.strokeStyle = 'rgba(110, 255, 226, 0.92)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(targetX, targetY, targetR * (1.18 + Math.sin(time * 12) * 0.06), 0, Math.PI * 2);
  ctx.stroke();

  // Scan progress arc
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(targetX, targetY, targetR * 1.34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, progress));
  ctx.stroke();
  ctx.restore();
}

export function drawStarship(ctx, x, y, angle, scale, thrusting, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Animated thruster flame
  const flameLen = thrusting ? 15 + Math.sin(time * 42) * 5 : 6 + Math.sin(time * 16) * 2;
  const flameGrad = ctx.createLinearGradient(-10, 0, -10 - flameLen, 0);
  flameGrad.addColorStop(0, '#ffffff');
  flameGrad.addColorStop(0.35, '#5ceeff');
  flameGrad.addColorStop(0.75, '#ff9c38');
  flameGrad.addColorStop(1, 'rgba(255, 110, 20, 0)');
  ctx.fillStyle = flameGrad;
  ctx.beginPath();
  ctx.moveTo(-10, -4.5);
  ctx.lineTo(-10 - flameLen, 0);
  ctx.lineTo(-10, 4.5);
  ctx.closePath();
  ctx.fill();

  // Coral-orange side fins
  ctx.fillStyle = '#ff6b4a';
  ctx.beginPath();
  ctx.moveTo(-4, -5);
  ctx.lineTo(-12, -13);
  ctx.lineTo(-10, -4);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-4, 5);
  ctx.lineTo(-12, 13);
  ctx.lineTo(-10, 4);
  ctx.closePath();
  ctx.fill();

  // Sleek white-silver hull
  const hullGrad = ctx.createLinearGradient(0, -8, 0, 8);
  hullGrad.addColorStop(0, '#ffffff');
  hullGrad.addColorStop(0.55, '#dce8ff');
  hullGrad.addColorStop(1, '#8ea6d6');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.quadraticCurveTo(8, -8.5, -9, -6.5);
  ctx.lineTo(-11, 0);
  ctx.lineTo(-9, 6.5);
  ctx.quadraticCurveTo(8, 8.5, 16, 0);
  ctx.closePath();
  ctx.fill();

  // Friendly glowing cyan cockpit window
  const dome = ctx.createRadialGradient(4.5, -1.5, 0.6, 3.5, 0, 5.2);
  dome.addColorStop(0, '#ffffff');
  dome.addColorStop(0.45, '#5ceeff');
  dome.addColorStop(1, '#1272c4');
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.ellipse(3.5, 0, 5, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bright nose tip accent
  ctx.fillStyle = '#ff6b4a';
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(10.5, -3.2);
  ctx.lineTo(10.5, 3.2);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (p.kind === 'star') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      drawStarShape(ctx, 0, 0, p.size, 5, p.color);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.45 + alpha * 0.55), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawStarShape(ctx, cx, cy, outerR, points, fill) {
  const innerR = outerR * 0.45;
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const rad = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}
