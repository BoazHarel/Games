// High-DPI Canvas 2D Renderer for Geo Truck Bowling — Exact Cartographic Edition
(function (root) {
  const BIOME_PALETTES = {
    grass:    { turfA: '#58C454', turfB: '#4BB448', rim: '#2D7D32', shadow: 'rgba(14,56,28,0.28)' },
    tropical: { turfA: '#3FD07A', turfB: '#32BC6A', rim: '#1B7E47', shadow: 'rgba(8,64,46,0.28)' },
    desert:   { turfA: '#E8C56E', turfB: '#DFB95E', rim: '#B07B27', shadow: 'rgba(110,68,14,0.28)' },
    savanna:  { turfA: '#B8CC52', turfB: '#A7BD42', rim: '#738222', shadow: 'rgba(65,72,14,0.28)' },
    alpine:   { turfA: '#69BF74', turfB: '#5BB067', rim: '#2E6F40', shadow: 'rgba(16,46,34,0.30)' },
    ice:      { turfA: '#B6E6F7', turfB: '#A3DCF2', rim: '#4794B8', shadow: 'rgba(18,54,84,0.26)' }
  };

  const TRUCK_SKINS = [
    { id: 'flame',   name: 'Flame Crusher', stars: 0,  body: '#FF4B3A', stripe: '#FFD23F', cab: '#D92B1D', rim: '#FFE066', desc: 'Classic blazing red monster truck!' },
    { id: 'flag',    name: 'Flag Wrap',     stars: 0,  body: 'FLAG',    stripe: 'FLAG',    cab: 'FLAG',    rim: '#FFFFFF', desc: 'Paints your truck in every country\'s flag!' },
    { id: 'shark',   name: 'Ocean Shark',   stars: 5,  body: '#1D8FE1', stripe: '#7CE8FF', cab: '#0E5C9E', rim: '#A5F3FC', desc: 'Fins & waves built for island bridges!' },
    { id: 'dino',    name: 'Dino Chomper',  stars: 15, body: '#2FBF4A', stripe: '#FACC15', cab: '#1A8532', rim: '#FDE047', desc: 'Spiky green jungle crusher!' },
    { id: 'yeti',    name: 'Arctic Yeti',   stars: 30, body: '#E0F2FE', stripe: '#38BDF8', cab: '#7DD3FC', rim: '#FFFFFF', desc: 'Frosty glacier prowler!' },
    { id: 'magma',   name: 'Volcano Magma', stars: 50, body: '#27272A', stripe: '#FF6B00', cab: '#18181B', rim: '#FB923C', desc: 'Glowing lava treads!' },
    { id: 'galaxy',  name: 'Galaxy Comet',  stars: 80, body: '#6D28D9', stripe: '#F472B6', cab: '#4C1D95', rim: '#FDE68A', desc: 'Starry cosmic champion!' }
  ];

  const flagImageCache = new Map();

  function getFlagImage(iso2) {
    if (!iso2) return null;
    const key = iso2.toLowerCase();
    let entry = flagImageCache.get(key);
    if (!entry) {
      entry = { img: new Image(), loaded: false, failed: false };
      entry.img.crossOrigin = 'anonymous';
      entry.img.onload = () => { entry.loaded = true; };
      entry.img.onerror = () => { entry.failed = true; };
      entry.img.src = `https://flagcdn.com/${key}.svg`;
      flagImageCache.set(key, entry);
    }
    return entry;
  }

  function tracePoly(ctx, pts) {
    if (!pts || pts.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  }

  function traceCompoundRings(ctx, rings, holes) {
    ctx.beginPath();
    if (rings) {
      for (const pts of rings) {
        if (!pts || pts.length < 3) continue;
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();
      }
    }
    if (holes) {
      for (const pts of holes) {
        if (!pts || pts.length < 3) continue;
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();
      }
    }
  }

  function computeCourseBounds(course, exactOnly = false) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const expand = (pts) => {
      if (!pts) return;
      for (const [x, y] of pts) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    };
    const rings = course.rings && course.rings.length > 0 ? course.rings : [course.wall];
    for (const r of rings) expand(r);
    if (!exactOnly) expand(course.wall);
    return { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
  }

  function drawTruckSprite(ctx, opts) {
    const {
      x = 0, y = 0, angle = 0, scale = 1,
      wheelPhase = 0, squash = 0,
      skinId = 'flame',
      flagColors = ['#FF4B3A', '#FFFFFF', '#0055BF'],
      flagImgEntry = null,
      tireMode = 'standard',
      revShake = 0
    } = opts;

    const skin = TRUCK_SKINS.find(s => s.id === skinId) || TRUCK_SKINS[0];
    const isFlag = skin.id === 'flag';
    const bodyCol = isFlag ? (flagColors[0] || '#FF4B3A') : skin.body;
    const stripeCol = isFlag ? (flagColors[1] || '#FFFFFF') : skin.stripe;
    const accentCol = isFlag ? (flagColors[2] || flagColors[0]) : skin.cab;

    ctx.save();
    ctx.translate(x, y);
    if (revShake > 0) {
      ctx.translate((Math.random() - 0.5) * revShake * 2.2, (Math.random() - 0.5) * revShake * 2.2);
    }
    ctx.rotate(angle);
    const sx = scale * (1 - squash * 0.45);
    const sy = scale * (1 + squash * 0.5);
    ctx.scale(sx, sy);

    // Ground drop shadow
    ctx.fillStyle = 'rgba(12, 24, 40, 0.30)';
    ctx.beginPath();
    ctx.roundRect(-22, -16, 46, 36, 10);
    ctx.fill();

    const rimGlow = tireMode === 'bouncy' ? '#FACC15' : tireMode === 'heavy' ? '#F97316' : skin.rim;

    // 4 Oversized Knobby Monster Truck Tires
    const wheelCoords = [
      [-12, -16.5], [11, -16.5],
      [-12,  16.5], [11,  16.5]
    ];
    const treadShift = ((wheelPhase % 6) + 6) % 6;
    const tireH = tireMode === 'heavy' ? 10.5 : 8.8;
    const tireW = tireMode === 'heavy' ? 16.5 : 14.5;

    for (const [wx, wy] of wheelCoords) {
      ctx.save();
      ctx.translate(wx, wy);
      ctx.fillStyle = '#1E242B';
      ctx.beginPath();
      ctx.roundRect(-tireW / 2, -tireH / 2, tireW, tireH, 3.5);
      ctx.fill();
      ctx.fillStyle = '#3B4452';
      for (let tx = -tireW / 2 + 1 + (treadShift % 4.5); tx < tireW / 2 - 1.5; tx += 4.5) {
        ctx.fillRect(tx, -tireH / 2 + 0.8, 2.2, tireH - 1.6);
      }
      ctx.strokeStyle = rimGlow;
      ctx.lineWidth = tireMode === 'standard' ? 1.1 : 1.8;
      ctx.beginPath();
      ctx.roundRect(-tireW / 2 + 1, -tireH / 2 + 1, tireW - 2, tireH - 2, 2.5);
      ctx.stroke();
      ctx.restore();
    }

    // Metallic Suspension Axles
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(-14, -12, 4.5, 24);
    ctx.fillRect(9.5, -12, 4.5, 24);

    // Chrome Front Bullbar & Rear Exhaust Pipes
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.roundRect(18, -9.5, 5, 19, 2.5);
    ctx.fill();
    ctx.fillStyle = '#64748B';
    ctx.fillRect(-21.5, -7.5, 4, 3);
    ctx.fillRect(-21.5, 4.5, 4, 3);

    // Main Monster Truck Chassis Body
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-19, -12.5, 38, 25, 6.5);
    ctx.clip();

    if (isFlag && flagImgEntry && flagImgEntry.loaded && !flagImgEntry.failed) {
      ctx.drawImage(flagImgEntry.img, -19, -12.5, 38, 25);
      const gloss = ctx.createLinearGradient(0, -12.5, 0, 12.5);
      gloss.addColorStop(0, 'rgba(255,255,255,0.28)');
      gloss.addColorStop(0.5, 'rgba(255,255,255,0.0)');
      gloss.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = gloss;
      ctx.fillRect(-19, -12.5, 38, 25);
    } else {
      ctx.fillStyle = bodyCol;
      ctx.fillRect(-19, -12.5, 38, 25);
      if (isFlag) {
        ctx.fillStyle = stripeCol;
        ctx.fillRect(-19, -4.2, 38, 8.4);
        ctx.fillStyle = accentCol;
        ctx.fillRect(-19, 4.2, 38, 8.3);
      } else {
        ctx.fillStyle = stripeCol;
        ctx.fillRect(-19, -3.6, 38, 7.2);
        ctx.fillStyle = accentCol;
        ctx.fillRect(-19, -12.5, 11, 25);
      }
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-19, -12.5, 38, 25, 6.5);
    ctx.stroke();

    // Truck Bed (rear)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
    ctx.beginPath();
    ctx.roundRect(-16.5, -9, 10, 18, 2.5);
    ctx.fill();

    // Windshield
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.roundRect(4.5, -9.2, 6.5, 18.4, 2.4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(6, -7.8, 2.2, 10);

    // Roof Cab
    ctx.fillStyle = isFlag ? 'rgba(255,255,255,0.22)' : accentCol;
    ctx.beginPath();
    ctx.roundRect(-6.5, -9.5, 11.5, 19, 3.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Headlights
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(18.5, -7.2, 2.4, 0, Math.PI * 2);
    ctx.arc(18.5, 7.2, 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Roof light bar
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(3.2, -7.5, 2.2, 15);
    ctx.fillStyle = '#FEF9C3';
    for (const ly of [-5, 0, 5]) {
      ctx.beginPath();
      ctx.arc(4.8, ly, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (skin.id === 'galaxy') {
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(-1, -4, 1.4, 0, Math.PI * 2);
      ctx.arc(-3, 3, 1.1, 0, Math.PI * 2);
      ctx.arc(13, 0, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (skin.id === 'dino') {
      ctx.fillStyle = '#FACC15';
      for (const sx2 of [-4, 0]) {
        ctx.beginPath();
        ctx.moveTo(sx2 - 2, -2);
        ctx.lineTo(sx2 + 2, 0);
        ctx.lineTo(sx2 - 2, 2);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore();
  }

  class CourseRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.dpr = 1;
      this.viewW = 1000;
      this.viewH = 650;
      this.scale = 1;
      this.offX = 0;
      this.offY = 0;
      this.bounds = null;
      this.particles = [];
      this.tracks = [];
      this.callouts = [];
      this.shake = 0;
      this.resize();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.viewW = Math.max(300, rect.width || window.innerWidth);
      this.viewH = Math.max(300, rect.height || window.innerHeight);
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.viewW * this.dpr);
      this.canvas.height = Math.round(this.viewH * this.dpr);
      if (this.bounds) this._fitBounds(this.bounds);
    }

    setCourse(course) {
      this.bounds = computeCourseBounds(course, false);
      this.particles = [];
      this.tracks = [];
      this.callouts = [];
      this.shake = 0;
      this._fitBounds(this.bounds);
      getFlagImage(course.iso2);
    }

    _fitBounds(b) {
      const topPad = this.viewH < 540 ? 64 : 84;
      const botPad = this.viewH < 540 ? 68 : 88;
      const sidePad = Math.max(20, Math.min(48, this.viewW * 0.04));
      const availW = Math.max(120, this.viewW - sidePad * 2);
      const availH = Math.max(120, this.viewH - topPad - botPad);
      const padWorld = 48;
      const bw = Math.max(180, b.w + padWorld * 2);
      const bh = Math.max(180, b.h + padWorld * 2);
      this.scale = Math.min(availW / bw, availH / bh);
      this.offX = (this.viewW - b.w * this.scale) * 0.5 - b.minX * this.scale;
      this.offY = topPad + (availH - b.h * this.scale) * 0.5 - b.minY * this.scale;
    }

    screenToWorld(sx, sy) {
      return [(sx - this.offX) / this.scale, (sy - this.offY) / this.scale];
    }

    worldToScreen(wx, wy) {
      return [wx * this.scale + this.offX, wy * this.scale + this.offY];
    }

    addShake(amount) {
      this.shake = Math.min(12, Math.max(this.shake, amount));
    }

    spawnBurst(x, y, colors, count = 16, speed = 170) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.85);
        this.particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          r: 2.6 + Math.random() * 4.0,
          life: 0.45 + Math.random() * 0.45,
          maxLife: 0.9,
          color: colors[i % colors.length],
          star: Math.random() < 0.35
        });
      }
    }

    spawnDust(x, y, color, vx = 0, vy = 0) {
      if (this.particles.length > 160) return;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: vx * 0.15 + (Math.random() - 0.5) * 24,
        vy: vy * 0.15 + (Math.random() - 0.5) * 24,
        r: 3 + Math.random() * 3.5,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        color,
        star: false
      });
    }

    addTrack(x, y, angle, scale) {
      this.tracks.push({ x, y, angle, scale, life: 3.5 });
      if (this.tracks.length > 90) this.tracks.shift();
    }

    addCallout(x, y, text, color = '#FFD23F') {
      this.callouts.push({ x, y, text, color, life: 1.25, maxLife: 1.25 });
    }

    updateEffects(dt, sim) {
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 32);

      if (sim && sim.shotActive) {
        const t = sim.truck;
        const sc = (sim.course.truckRadius || 12.5) / 14.5;
        const spd = Math.hypot(t.vx, t.vy);
        if (spd > 110 && Math.random() < 0.45) {
          const dustCol = t.onSand ? 'rgba(245,205,112,0.75)' : t.onIce ? 'rgba(224,247,255,0.8)' : 'rgba(255,255,255,0.45)';
          const bx = t.x - Math.cos(t.angle) * 15 * sc;
          const by = t.y - Math.sin(t.angle) * 15 * sc;
          this.spawnDust(bx, by, dustCol, -t.vx, -t.vy);
        }
        if (spd > 90 && (this.tracks.length === 0 || Math.hypot(t.x - this.tracks[this.tracks.length - 1].x, t.y - this.tracks[this.tracks.length - 1].y) > 13)) {
          this.addTrack(t.x, t.y, t.angle, sc);
        }
      }

      for (let i = this.tracks.length - 1; i >= 0; i--) {
        this.tracks[i].life -= dt;
        if (this.tracks[i].life <= 0) this.tracks.splice(i, 1);
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.08, dt);
        p.vy *= Math.pow(0.08, dt);
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.callouts.length - 1; i >= 0; i--) {
        const c = this.callouts[i];
        c.y -= 36 * dt;
        c.life -= dt;
        if (c.life <= 0) this.callouts.splice(i, 1);
      }
    }

    render(sim, uiState) {
      const ctx = this.ctx;
      const course = sim.course;
      const t = sim.time;
      const pal = BIOME_PALETTES[course.biome] || BIOME_PALETTES.grass;
      const truckScale = (course.truckRadius || 12.5) / 14.5;

      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // 1. Geography Backdrop (Ocean for coastal/island vs Sunlit Atlas Land for landlocked!)
      this._drawBackdrop(ctx, course.landlocked, t);

      ctx.save();
      const sx = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
      const sy = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
      ctx.translate(this.offX + sx, this.offY + sy);
      ctx.scale(this.scale, this.scale);

      // 2. 100% Exact Country Cartography + Outer Bumper Curbs + Bridges
      this._drawCountryCourse(ctx, course, pal, t);

      // 3. Tire tracks
      for (const tr of this.tracks) {
        ctx.save();
        ctx.translate(tr.x, tr.y);
        ctx.rotate(tr.angle);
        const s = tr.scale || 0.85;
        ctx.scale(s, s);
        ctx.fillStyle = `rgba(25, 45, 25, ${Math.min(0.22, tr.life * 0.08)})`;
        ctx.fillRect(-5, -14, 10, 4);
        ctx.fillRect(-5, 10, 10, 4);
        ctx.restore();
      }

      // 4. Obstacles
      this._drawObstacles(ctx, course, t);

      // 5. Tee Pad Marker
      this._drawTeeMarker(ctx, course.tee, course.colors, truckScale);

      // 6. Waving Country Flag on Flagpole near pin zone!
      this._drawFlagPole(ctx, course, t);

      // 7. Bowling Pins
      this._drawPins(ctx, sim, course, uiState);

      // 8. Aiming Slingshot & Trajectory Preview
      if (uiState.aiming && !sim.shotActive) {
        this._drawAimPreview(ctx, sim, uiState);
      } else if (uiState.showTutorial && !sim.shotActive && sim.shotNumber === 0) {
        this._drawTutorialCue(ctx, sim, t);
      }

      // 9. Monster Truck!
      const flagEntry = getFlagImage(course.iso2);
      drawTruckSprite(ctx, {
        x: sim.truck.x,
        y: sim.truck.y,
        angle: uiState.aiming && !sim.shotActive ? uiState.aimAngle : sim.truck.angle,
        scale: truckScale,
        wheelPhase: sim.truck.wheelPhase,
        squash: uiState.aiming ? uiState.aimPower * 0.16 : sim.truck.squash,
        skinId: uiState.skinId || 'flame',
        flagColors: course.colors,
        flagImgEntry: flagEntry,
        tireMode: sim.tireMode,
        revShake: uiState.aiming ? uiState.aimPower : 0
      });

      // 10. Particles & Floating Callouts
      this._drawParticlesAndCallouts(ctx);

      ctx.restore();
    }

    _drawBackdrop(ctx, landlocked, t) {
      const w = this.viewW, h = this.viewH;
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      if (landlocked) {
        grad.addColorStop(0, '#F5E8C8');
        grad.addColorStop(0.55, '#ECD8AF');
        grad.addColorStop(1, '#DFC492');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = 'rgba(139, 105, 58, 0.12)';
        ctx.lineWidth = 1.5;
        for (let r = 80; r < Math.max(w, h) * 0.9; r += 68) {
          ctx.beginPath();
          ctx.ellipse(w * 0.18, h * 0.22, r * 1.15, r * 0.72, 0.2, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        grad.addColorStop(0, '#2E9CE6');
        grad.addColorStop(0.5, '#3BB4F2');
        grad.addColorStop(1, '#1E7BC6');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        const spacingX = 120, spacingY = 76;
        for (let y = 36; y < h; y += spacingY) {
          const shift = ((t * 14 + y * 0.7) % spacingX);
          for (let x = -spacingX + shift; x < w + spacingX; x += spacingX) {
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.quadraticCurveTo(x + 14, y - 5, x + 28, y);
            ctx.stroke();
          }
        }
      }

      ctx.strokeStyle = landlocked ? 'rgba(120, 88, 45, 0.08)' : 'rgba(255, 255, 255, 0.10)';
      ctx.lineWidth = 1;
      for (let x = 64; x < w; x += 96) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 64; y < h; y += 96) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      // Compass Rose Watermark
      ctx.save();
      ctx.translate(w - 58, h - 108);
      ctx.globalAlpha = landlocked ? 0.22 : 0.24;
      ctx.strokeStyle = landlocked ? '#6B4E26' : '#FFFFFF';
      ctx.fillStyle = landlocked ? '#6B4E26' : '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        ctx.beginPath();
        ctx.moveTo(0, -21); ctx.lineTo(4.5, 0); ctx.lineTo(-4.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.font = '700 10px Fredoka, Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('N', 0, -27);
      ctx.restore();
    }

    _strokeFlagBumper(ctx, colors, outerW, stripeW) {
      const [c1, c2, c3] = colors;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#1B2A4E';
      ctx.lineWidth = outerW;
      ctx.stroke();

      ctx.strokeStyle = c1;
      ctx.lineWidth = stripeW;
      ctx.stroke();

      ctx.strokeStyle = c2;
      ctx.setLineDash([18, 22]);
      ctx.lineWidth = stripeW * 0.96;
      ctx.stroke();

      if (c3 && c3 !== c1 && c3 !== c2) {
        ctx.strokeStyle = c3;
        ctx.lineDashOffset = -18;
        ctx.setLineDash([10, 30]);
        ctx.lineWidth = stripeW * 0.94;
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    _drawCountryCourse(ctx, course, pal, t) {
      const rings = course.rings && course.rings.length > 0 ? course.rings : [course.wall];
      const holes = course.holes || [];
      const hasBridges = course.bridges && course.bridges.length > 0;
      const hasCurbPad = (course.curbPad || 0) > 0;
      const [c1, c2, c3] = course.colors;

      // Step A: For ultra-thin necks / tiny coral atolls (`curbPad > 0`), render a subtle translucent
      // shallow turquoise reef / coastal boardwalk apron under the 100% EXACT green country!
      if (hasCurbPad) {
        ctx.save();
        tracePoly(ctx, course.wall);
        ctx.fillStyle = course.landlocked ? 'rgba(255, 248, 226, 0.44)' : 'rgba(120, 232, 250, 0.30)';
        ctx.fill();
        this._strokeFlagBumper(ctx, course.colors, 7.5, 4.8);
        ctx.restore();
      }

      // Step B: Draw sleek wooden minigolf bridges UNDER the exact island shorelines so coastlines stay razor-sharp!
      if (hasBridges) {
        for (const [x1, y1, x2, y2, bw] of course.bridges) {
          const ang = Math.atan2(y2 - y1, x2 - x1);
          const len = Math.hypot(x2 - x1, y2 - y1);
          const deckW = bw * 0.86;
          ctx.save();
          ctx.translate((x1 + x2) / 2, (y1 + y2) / 2);
          ctx.rotate(ang);
          // Shadow on water
          ctx.fillStyle = 'rgba(10, 42, 74, 0.28)';
          ctx.fillRect(-len / 2 - 4, -deckW / 2 + 4, len + 8, deckW);
          // Cedar timber deck
          ctx.fillStyle = '#C98A4B';
          ctx.fillRect(-len / 2 - 6, -deckW / 2, len + 12, deckW);
          // Plank seams
          ctx.strokeStyle = '#8F5824';
          ctx.lineWidth = 1.6;
          for (let px = -len / 2 - 2; px <= len / 2 + 2; px += 9) {
            ctx.beginPath();
            ctx.moveTo(px, -deckW / 2);
            ctx.lineTo(px, deckW / 2);
            ctx.stroke();
          }
          // Golden minigolf side bumper rails
          ctx.fillStyle = '#1B2A4E';
          ctx.fillRect(-len / 2 - 6, -deckW / 2 - 2, len + 12, 5.5);
          ctx.fillRect(-len / 2 - 6, deckW / 2 - 3.5, len + 12, 5.5);
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(-len / 2 - 6, -deckW / 2 - 1, len + 12, 3.2);
          ctx.fillRect(-len / 2 - 6, deckW / 2 - 2.2, len + 12, 3.2);
          ctx.restore();
        }
      }

      // Step C: Soft coastal wave shimmer halo (only on exact coastal islands)
      if (!course.landlocked && !hasCurbPad) {
        ctx.save();
        traceCompoundRings(ctx, rings, holes);
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.24 + Math.sin(t * 2.2) * 0.06})`;
        ctx.lineWidth = 16;
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.restore();
      }

      // Step D: Extruded 3D drop shadow of EXACT country shape
      ctx.save();
      ctx.translate(0, 7);
      traceCompoundRings(ctx, rings, holes);
      ctx.fillStyle = pal.shadow;
      ctx.fill('evenodd');
      ctx.restore();

      // Step E: OUTER-ONLY Flag-Striped Bumper Wall (drawn BEFORE turf fill so inner half is completely covered,
      // preserving 100% razor-sharp exact cartographic corners, peninsulas, bays, and fjords!)
      if (!hasCurbPad) {
        ctx.save();
        traceCompoundRings(ctx, rings, []);
        this._strokeFlagBumper(ctx, course.colors, 11.5, 7.6);
        ctx.restore();
      }

      // Crisp exterior dark coastline border (drawn BEFORE turf fill so touching sovereign pieces like Cyprus/Somalia
      // have ZERO internal seam lines while every exterior island shore gets a razor-sharp 1.6px outline!)
      ctx.save();
      traceCompoundRings(ctx, rings, []);
      ctx.strokeStyle = '#1B2A4E';
      ctx.lineWidth = 3.2;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();

      // Step F: Fill 100% EXACT Natural Earth 10m Country Landmass (`rings` minus `holes` via evenodd!)
      ctx.save();
      traceCompoundRings(ctx, rings, holes);
      ctx.clip('evenodd');

      ctx.fillStyle = pal.turfA;
      ctx.fillRect(0, 0, 1000, 650);

      // Diagonal mowed minigolf fairway stripes
      ctx.fillStyle = pal.turfB;
      ctx.save();
      ctx.translate(500, 325);
      ctx.rotate(-0.45);
      for (let sx = -900; sx < 900; sx += 38) {
        ctx.fillRect(sx, -800, 19, 1600);
      }
      ctx.restore();

      // Subtle painted flag-colored pin deck under the pins
      let pxSum = 0, pySum = 0;
      for (const p of course.pins) { pxSum += p[0]; pySum += p[1]; }
      const pcx = pxSum / course.pins.length;
      const pcy = pySum / course.pins.length;
      ctx.save();
      ctx.globalAlpha = 0.20;
      ctx.beginPath(); ctx.arc(pcx, pcy, 76, 0, Math.PI * 2); ctx.fillStyle = c1; ctx.fill();
      ctx.beginPath(); ctx.arc(pcx, pcy, 50, 0, Math.PI * 2); ctx.fillStyle = c2; ctx.fill();
      ctx.beginPath(); ctx.arc(pcx, pcy, 26, 0, Math.PI * 2); ctx.fillStyle = c3; ctx.fill();
      ctx.restore();

      ctx.restore();

      // Step G: Crisp border around interior enclave holes (e.g., Lesotho inside South Africa!)
      if (holes.length > 0) {
        ctx.save();
        for (const h of holes) {
          tracePoly(ctx, h);
          this._strokeFlagBumper(ctx, course.colors, 7.5, 4.5);
          ctx.strokeStyle = '#1B2A4E';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    _drawObstacles(ctx, course, t) {
      for (const obs of course.obstacles) {
        if (obs.type === 'sand') {
          ctx.save();
          ctx.translate(obs.x, obs.y);
          ctx.rotate(obs.ang);
          ctx.fillStyle = '#F3CF7A';
          ctx.beginPath();
          ctx.ellipse(0, 0, obs.rx, obs.ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#D4A244';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(180, 126, 38, 0.36)';
          ctx.lineWidth = 1.8;
          for (let ry = -obs.ry * 0.45; ry <= obs.ry * 0.45; ry += 9) {
            ctx.beginPath();
            ctx.moveTo(-obs.rx * 0.55, ry);
            ctx.quadraticCurveTo(0, ry - 4, obs.rx * 0.55, ry);
            ctx.stroke();
          }
          ctx.restore();
        } else if (obs.type === 'ice') {
          ctx.save();
          ctx.translate(obs.x, obs.y);
          ctx.rotate(obs.ang);
          ctx.fillStyle = 'rgba(186, 238, 255, 0.85)';
          ctx.beginPath();
          ctx.ellipse(0, 0, obs.rx, obs.ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-obs.rx * 0.45, -obs.ry * 0.2);
          ctx.lineTo(-obs.rx * 0.1, -obs.ry * 0.52);
          ctx.moveTo(obs.rx * 0.05, obs.ry * 0.35);
          ctx.lineTo(obs.rx * 0.42, -obs.ry * 0.05);
          ctx.stroke();
          ctx.restore();
        } else if (obs.type === 'boost') {
          ctx.save();
          ctx.translate(obs.x, obs.y);
          ctx.rotate(obs.ang);
          const hw = obs.w * 0.5, hh = obs.h * 0.5;
          ctx.fillStyle = '#1E293B';
          ctx.beginPath();
          ctx.roundRect(-hw, -hh, obs.w, obs.h, 6);
          ctx.fill();
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 2.2;
          ctx.stroke();

          const phase = (t * 3.5) % 1;
          for (let i = -1; i <= 1; i++) {
            const cx = i * (obs.w * 0.26) + (phase - 0.5) * 12;
            if (cx < -hw + 5 || cx > hw - 5) continue;
            ctx.strokeStyle = i === 1 ? '#F97316' : '#FDE047';
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(cx - 4, -hh + 5);
            ctx.lineTo(cx + 3.5, 0);
            ctx.lineTo(cx - 4, hh - 5);
            ctx.stroke();
          }
          ctx.restore();
        } else if (obs.type === 'mountain') {
          ctx.save();
          ctx.translate(obs.x, obs.y);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
          ctx.beginPath();
          ctx.arc(2, 4, obs.r + 1, 0, Math.PI * 2);
          ctx.fill();
          const g = ctx.createRadialGradient(-obs.r * 0.3, -obs.r * 0.3, 2, 0, 0, obs.r);
          g.addColorStop(0, '#94A3B8');
          g.addColorStop(0.65, '#64748B');
          g.addColorStop(1, '#334155');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, obs.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          for (let i = 0; i < 12; i++) {
            const a = (i * Math.PI) / 6;
            const rr = i % 2 === 0 ? obs.r * 0.58 : obs.r * 0.36;
            const px = Math.cos(a) * rr, py = Math.sin(a) * rr - 1;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (obs.type === 'gate') {
          const seg = root.GeoPhysics.getGateSegment(obs, t);
          ctx.save();
          const tx1 = obs.x - Math.cos(obs.ang) * obs.amp;
          const ty1 = obs.y - Math.sin(obs.ang) * obs.amp;
          const tx2 = obs.x + Math.cos(obs.ang) * obs.amp;
          const ty2 = obs.y + Math.sin(obs.ang) * obs.amp;
          ctx.strokeStyle = 'rgba(30,41,59,0.28)';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(tx1, ty1); ctx.lineTo(tx2, ty2); ctx.stroke();

          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 13;
          ctx.beginPath(); ctx.moveTo(seg.ax, seg.ay); ctx.lineTo(seg.bx, seg.by); ctx.stroke();
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = 9.5;
          ctx.beginPath(); ctx.moveTo(seg.ax, seg.ay); ctx.lineTo(seg.bx, seg.by); ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.setLineDash([7, 7]);
          ctx.lineWidth = 8.5;
          ctx.beginPath(); ctx.moveTo(seg.ax, seg.ay); ctx.lineTo(seg.bx, seg.by); ctx.stroke();
          ctx.setLineDash([]);

          if (obs.isWindmill) {
            ctx.translate(seg.cx, seg.cy);
            ctx.rotate(t * 2.6);
            ctx.strokeStyle = '#92400E';
            ctx.lineWidth = 2.8;
            for (let i = 0; i < 4; i++) {
              ctx.rotate(Math.PI / 2);
              ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(14, 0); ctx.stroke();
              ctx.fillStyle = '#FEF3C7';
              ctx.fillRect(4.5, 1, 8.5, 3.8);
            }
            ctx.fillStyle = '#D97706';
            ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }
      }
    }

    _drawTeeMarker(ctx, tee, colors, scale) {
      ctx.save();
      ctx.translate(tee[0], tee[1]);
      ctx.strokeStyle = 'rgba(255,255,255,0.68)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 22 * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = colors[0] || '#FF6B57';
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.arc(0, 0, 18 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawFlagPole(ctx, course, t) {
      let pxSum = 0, pySum = 0;
      for (const p of course.pins) { pxSum += p[0]; pySum += p[1]; }
      const fx = pxSum / course.pins.length;
      const fy = pySum / course.pins.length - 48;

      const entry = getFlagImage(course.iso2);
      ctx.save();
      ctx.translate(fx, fy);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath();
      ctx.ellipse(3, 2, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -44); ctx.stroke();
      ctx.strokeStyle = '#FCD34D';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -44); ctx.stroke();

      ctx.fillStyle = '#F59E0B';
      ctx.beginPath(); ctx.arc(0, -46, 3.8, 0, Math.PI * 2); ctx.fill();

      const fw = 42, fh = 26;
      const wave = Math.sin(t * 4.2) * 2.2;
      ctx.save();
      ctx.translate(2, -44);
      if (entry && entry.loaded && !entry.failed) {
        const strips = 6;
        const natW = entry.img.naturalWidth || 300;
        const natH = entry.img.naturalHeight || 200;
        const aspect = natW / natH;
        const drawW = Math.min(46, Math.max(26, fh * aspect));
        const stripW = drawW / strips;
        for (let i = 0; i < strips; i++) {
          const dy = Math.sin(t * 5 - i * 0.7) * (0.5 + i * 0.4);
          ctx.drawImage(
            entry.img,
            (i / strips) * natW, 0, natW / strips, natH,
            i * stripW, dy, stripW + 0.6, fh
          );
        }
        if (course.iso2 !== 'np') {
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
          ctx.lineWidth = 1.1;
          ctx.strokeRect(0, wave * 0.15, drawW, fh);
        }
      } else {
        ctx.fillStyle = course.colors[0] || '#EF4444';
        ctx.fillRect(0, 0, fw, fh / 3);
        ctx.fillStyle = course.colors[1] || '#FFFFFF';
        ctx.fillRect(0, fh / 3, fw, fh / 3);
        ctx.fillStyle = course.colors[2] || '#2563EB';
        ctx.fillRect(0, (fh * 2) / 3, fw, fh / 3);
        ctx.strokeStyle = 'rgba(15,23,42,0.4)';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(0, 0, fw, fh);
      }
      ctx.restore();
      ctx.restore();
    }

    _drawPins(ctx, sim, course, uiState) {
      const [c1, c2] = course.colors;
      const stripeCol = c1 === '#FFFFFF' ? c2 : c1;
      const pinScale = (course.pinRadius || 7.8) / 8.8;

      const sorted = [...sim.pins].sort((a, b) => {
        const ord = s => (s === 'down' ? 0 : s === 'standing' ? 1 : 2);
        return ord(a.state) - ord(b.state) || a.y - b.y;
      });

      for (const pin of sorted) {
        if (pin.state === 'down') {
          ctx.save();
          ctx.translate(pin.x, pin.y);
          ctx.rotate(pin.rot);
          ctx.scale(pinScale, pinScale);
          ctx.globalAlpha = 0.52;
          ctx.fillStyle = '#F8FAFC';
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, 11, 5.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = stripeCol;
          ctx.fillRect(2, -4.5, 3, 9);
          ctx.restore();
          continue;
        }

        if (pin.state === 'tumbling') {
          const lift = (1 + pin.z * 0.008) * pinScale;
          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
          ctx.beginPath();
          ctx.ellipse(pin.x + 3, pin.y + 4, 8 * pinScale, 4.5 * pinScale, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.translate(pin.x, pin.y - pin.z * 0.45);
          ctx.rotate(pin.rot);
          ctx.scale(lift, lift);
          this._drawPinBody(ctx, stripeCol, pin.isCapital, true);
          ctx.restore();
          continue;
        }

        ctx.save();
        ctx.translate(pin.x, pin.y);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.beginPath();
        ctx.ellipse(1.5, 4 * pinScale, 9 * pinScale, 5 * pinScale, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.scale(pinScale, pinScale);
        this._drawPinBody(ctx, stripeCol, pin.isCapital, false);
        ctx.restore();

        if (pin.isCapital) {
          ctx.save();
          ctx.translate(0, -23 * pinScale);
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#92400E';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(-5.5, 2);
          ctx.lineTo(-6.5, -4.5);
          ctx.lineTo(-2.2, -1.2);
          ctx.lineTo(0, -6.5);
          ctx.lineTo(2.2, -1.2);
          ctx.lineTo(6.5, -4.5);
          ctx.lineTo(5.5, 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          if (sim.shotNumber === 0 && !uiState.mysteryMode) {
            const label = `★ ${course.capital}`;
            ctx.font = '800 11px Nunito, Fredoka, sans-serif';
            const tw = ctx.measureText(label).width;
            ctx.fillStyle = 'rgba(27, 42, 78, 0.85)';
            ctx.beginPath();
            ctx.roundRect(-tw / 2 - 7, -24, tw + 14, 17, 8);
            ctx.fill();
            ctx.fillStyle = '#FDE047';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, 0, -15.5);
          }
          ctx.restore();
        }
        ctx.restore();
      }
    }

    _drawPinBody(ctx, stripeCol, isCapital, horizontal) {
      ctx.save();
      if (horizontal) ctx.rotate(Math.PI / 2);
      const grad = ctx.createLinearGradient(-8, -10, 8, -10);
      grad.addColorStop(0, isCapital ? '#FEF9C3' : '#FFFFFF');
      grad.addColorStop(0.65, isCapital ? '#FDE68A' : '#F1F5F9');
      grad.addColorStop(1, isCapital ? '#EAB308' : '#CBD5E1');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.8;

      ctx.beginPath();
      ctx.moveTo(-5.5, 4);
      ctx.bezierCurveTo(-9.5, 2, -9.2, -7, -4.4, -12);
      ctx.bezierCurveTo(-3.2, -14.5, -5.2, -17, -4.8, -19.2);
      ctx.arc(0, -19.2, 4.8, Math.PI, 0, false);
      ctx.bezierCurveTo(5.2, -17, 3.2, -14.5, 4.4, -12);
      ctx.bezierCurveTo(9.2, -7, 9.5, 2, 5.5, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = stripeCol;
      ctx.fillRect(-4.6, -15.2, 9.2, 2.3);
      ctx.fillRect(-5.0, -11.8, 10.0, 2.1);

      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(-3.2, -4.5, 1.8, 4.2, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawAimPreview(ctx, sim, uiState) {
      const { aimAngle, aimPower } = uiState;
      if (aimPower < 0.06) return;
      const tx = sim.truck.x, ty = sim.truck.y;
      const col = aimPower < 0.45 ? '#22C55E' : aimPower < 0.78 ? '#FACC15' : '#FF5A36';
      const pullLen = 24 + aimPower * 82;
      const bx = tx - Math.cos(aimAngle) * pullLen;
      const by = ty - Math.sin(aimAngle) * pullLen;

      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 3.5;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(tx, ty, sim.truck.r + 7, aimAngle - aimPower * 1.1, aimAngle + aimPower * 1.1);
      ctx.stroke();

      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = col;
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx, by); ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(bx, by, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      const preview = sim.computeTrajectoryPreview(aimAngle, aimPower);
      for (let i = 1; i < preview.pts.length; i++) {
        const [px, py] = preview.pts[i];
        const frac = i / preview.pts.length;
        ctx.globalAlpha = Math.max(0.18, 0.92 - frac * 0.72);
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#1B2A4E';
        ctx.lineWidth = 1.8;
        const r = Math.max(2.6, 5.2 - frac * 2.2);
        ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }

    _drawTutorialCue(ctx, sim, t) {
      const tx = sim.truck.x, ty = sim.truck.y;
      const ang = sim.truck.angle;
      const pulse = (Math.sin(t * 3.2) + 1) * 0.5;
      const pull = 24 + pulse * 48;
      const hx = tx - Math.cos(ang) * pull;
      const hy = ty - Math.sin(ang) * pull;

      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#FFD23F';
      ctx.strokeStyle = '#1B2A4E';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(hx, hy, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      ctx.font = '800 13px Fredoka, Nunito, sans-serif';
      ctx.textAlign = 'center';
      const label = 'Pull back & release!';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(27, 42, 78, 0.88)';
      ctx.beginPath();
      ctx.roundRect(hx - tw / 2 - 10, hy + 15, tw + 20, 24, 11);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(label, hx, hy + 31.5);
      ctx.restore();
    }

    _drawParticlesAndCallouts(ctx) {
      for (const p of this.particles) {
        const a = Math.max(0, Math.min(1, p.life / (p.maxLife * 0.5)));
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(p.x, p.y);
        ctx.fillStyle = p.color;
        if (p.star) {
          ctx.beginPath();
          for (let i = 0; i < 10; i++) {
            const r = i % 2 === 0 ? p.r * 1.4 : p.r * 0.55;
            const ang = (i * Math.PI) / 5;
            if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
            else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
          }
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      for (const c of this.callouts) {
        const a = Math.min(1, (c.life / c.maxLife) * 2.2);
        const pop = 1 + Math.max(0, (c.life / c.maxLife - 0.75) * 1.6);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(c.x, c.y);
        ctx.scale(pop, pop);
        ctx.font = '700 21px Fredoka, Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = '#1B2A4E';
        ctx.strokeText(c.text, 0, 0);
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, 0, 0);
        ctx.restore();
      }
    }
  }

  // 100% Pure Exact Cartographic Silhouette Drawer for the 193-Country Atlas!
  function drawMiniSilhouette(canvas, course) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const rings = course.rings && course.rings.length > 0 ? course.rings : [course.wall];
    const holes = course.holes || [];
    const b = computeCourseBounds(course, true);
    const pad = 6;
    const sc = Math.min((w - pad * 2) / Math.max(10, b.w), (h - pad * 2) / Math.max(10, b.h));
    const ox = (w - b.w * sc) * 0.5 - b.minX * sc;
    const oy = (h - b.h * sc) * 0.5 - b.minY * sc;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(sc, sc);
    // Exterior dark outline first (covers any touching seams cleanly), then exact fill!
    traceCompoundRings(ctx, rings, []);
    ctx.strokeStyle = '#1B2A4E';
    ctx.lineWidth = 2.4 / sc;
    ctx.lineJoin = 'round';
    ctx.stroke();

    traceCompoundRings(ctx, rings, holes);
    const pal = BIOME_PALETTES[course.biome] || BIOME_PALETTES.grass;
    ctx.fillStyle = pal.turfA;
    ctx.fill('evenodd');

    if (holes.length > 0) {
      traceCompoundRings(ctx, holes, []);
      ctx.strokeStyle = '#1B2A4E';
      ctx.lineWidth = 1.4 / sc;
      ctx.stroke();
    }
    ctx.restore();
  }

  const exportsObj = {
    CourseRenderer,
    TRUCK_SKINS,
    BIOME_PALETTES,
    drawTruckSprite,
    drawMiniSilhouette,
    getFlagImage
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = exportsObj;
  if (typeof root !== 'undefined') root.GeoRenderer = exportsObj;
})(typeof globalThis !== 'undefined' ? globalThis : window);
