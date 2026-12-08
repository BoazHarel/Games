// High-DPI Canvas 2D Renderer for Geo Truck Bowling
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

  function computeCourseBounds(course) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of course.wall) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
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

    // Tire mode rim glow accent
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
      // Rubber body
      ctx.fillStyle = '#1E242B';
      ctx.beginPath();
      ctx.roundRect(-tireW / 2, -tireH / 2, tireW, tireH, 3.5);
      ctx.fill();
      // Rotating tread knobs
      ctx.fillStyle = '#3B4452';
      for (let tx = -tireW / 2 + 1 + (treadShift % 4.5); tx < tireW / 2 - 1.5; tx += 4.5) {
        ctx.fillRect(tx, -tireH / 2 + 0.8, 2.2, tireH - 1.6);
      }
      // Sidewall highlight / mode rim ring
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
      // Paint actual country flag right across the truck body!
      ctx.drawImage(flagImgEntry.img, -19, -12.5, 38, 25);
      // Soft gloss overlay so it looks like lacquered truck paint
      const gloss = ctx.createLinearGradient(0, -12.5, 0, 12.5);
      gloss.addColorStop(0, 'rgba(255,255,255,0.28)');
      gloss.addColorStop(0.5, 'rgba(255,255,255,0.0)');
      gloss.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = gloss;
      ctx.fillRect(-19, -12.5, 38, 25);
    } else {
      ctx.fillStyle = bodyCol;
      ctx.fillRect(-19, -12.5, 38, 25);
      // Racing Stripes / Pattern
      if (isFlag) {
        ctx.fillStyle = stripeCol;
        ctx.fillRect(-19, -4.2, 38, 8.4);
        ctx.fillStyle = accentCol;
        ctx.fillRect(-19, 4.2, 38, 8.3);
      } else {
        ctx.fillStyle = stripeCol;
        ctx.fillRect(-19, -3.6, 38, 7.2);
        // Side flame/chevron accent
        ctx.fillStyle = accentCol;
        ctx.fillRect(-19, -12.5, 11, 25);
      }
    }
    ctx.restore();

    // Crisp body outline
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

    // Windshield (angled glass with glossy reflection)
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.roundRect(4.5, -9.2, 6.5, 18.4, 2.4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(6, -7.8, 2.2, 10);

    // Roof Cab + Twin Off-Road Spotlights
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

    // Galaxy stars or Dino spikes flair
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
      this.bounds = computeCourseBounds(course);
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
      const padWorld = 56;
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
          r: 3 + Math.random() * 4.5,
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
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: vx * 0.15 + (Math.random() - 0.5) * 28,
        vy: vy * 0.15 + (Math.random() - 0.5) * 28,
        r: 3.5 + Math.random() * 4,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        color,
        star: false
      });
    }

    addTrack(x, y, angle) {
      this.tracks.push({ x, y, angle, life: 3.5 });
      if (this.tracks.length > 90) this.tracks.shift();
    }

    addCallout(x, y, text, color = '#FFD23F') {
      this.callouts.push({ x, y, text, color, life: 1.25, maxLife: 1.25 });
    }

    updateEffects(dt, sim) {
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 32);

      // Emit dust & tire tracks while rolling
      if (sim && sim.shotActive) {
        const t = sim.truck;
        const spd = Math.hypot(t.vx, t.vy);
        if (spd > 110 && Math.random() < 0.45) {
          const dustCol = t.onSand ? 'rgba(245,205,112,0.75)' : t.onIce ? 'rgba(224,247,255,0.8)' : 'rgba(255,255,255,0.45)';
          const bx = t.x - Math.cos(t.angle) * 18;
          const by = t.y - Math.sin(t.angle) * 18;
          this.spawnDust(bx, by, dustCol, -t.vx, -t.vy);
        }
        if (spd > 90 && (this.tracks.length === 0 || Math.hypot(t.x - this.tracks[this.tracks.length - 1].x, t.y - this.tracks[this.tracks.length - 1].y) > 15)) {
          this.addTrack(t.x, t.y, t.angle);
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

      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // 1. Geography Backdrop (Ocean for coastal/island vs Sunlit Atlas Land for landlocked!)
      this._drawBackdrop(ctx, course.landlocked, t);

      // Apply world transform + subtle camera impact shake
      ctx.save();
      const sx = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
      const sy = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
      ctx.translate(this.offX + sx, this.offY + sy);
      ctx.scale(this.scale, this.scale);

      // 2. Country Drop Shadow + Bridges + Turf
      this._drawCountryCourse(ctx, course, pal, t);

      // 3. Tire tracks inside country
      for (const tr of this.tracks) {
        ctx.save();
        ctx.translate(tr.x, tr.y);
        ctx.rotate(tr.angle);
        ctx.fillStyle = `rgba(25, 45, 25, ${Math.min(0.22, tr.life * 0.08)})`;
        ctx.fillRect(-5, -14, 10, 4);
        ctx.fillRect(-5, 10, 10, 4);
        ctx.restore();
      }

      // 4. Obstacles (Sand, Ice, Boost Pads, Mountains, Moving Gates)
      this._drawObstacles(ctx, course, t);

      // 5. Tee Pad Marker
      this._drawTeeMarker(ctx, course.tee, course.colors);

      // 6. Waving Country Flag on Flagpole near pin zone!
      this._drawFlagPole(ctx, course, t);

      // 7. Fallen & Tumbling & Standing Bowling Pins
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
        scale: 1,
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
        // Warm sunlit topographic atlas backdrop for landlocked nations!
        grad.addColorStop(0, '#F5E8C8');
        grad.addColorStop(0.55, '#ECD8AF');
        grad.addColorStop(1, '#DFC492');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Subtle topographic contour rings
        ctx.strokeStyle = 'rgba(139, 105, 58, 0.12)';
        ctx.lineWidth = 1.5;
        for (let r = 80; r < Math.max(w, h) * 0.9; r += 68) {
          ctx.beginPath();
          ctx.ellipse(w * 0.18, h * 0.22, r * 1.15, r * 0.72, 0.2, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        // Vibrant sunlit ocean for coastal & island nations!
        grad.addColorStop(0, '#2E9CE6');
        grad.addColorStop(0.5, '#3BB4F2');
        grad.addColorStop(1, '#1E7BC6');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Animated gentle sunlit ocean wave dashes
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

      // Subtle Latitude / Longitude Atlas Grid
      ctx.strokeStyle = landlocked ? 'rgba(120, 88, 45, 0.08)' : 'rgba(255, 255, 255, 0.10)';
      ctx.lineWidth = 1;
      for (let x = 64; x < w; x += 96) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 64; y < h; y += 96) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      // Charming Compass Rose Watermark (bottom-right)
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

    _drawCountryCourse(ctx, course, pal, t) {
      const hasBridges = course.bridges && course.bridges.length > 0;
      const [c1, c2, c3] = course.colors;

      // Soft shoreline foam halo for coastal countries
      if (!course.landlocked) {
        ctx.save();
        tracePoly(ctx, course.wall);
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.26 + Math.sin(t * 2.2) * 0.06})`;
        ctx.lineWidth = 22;
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.restore();
      }

      // Extruded 3D Landmass Depth Drop Shadow
      ctx.save();
      ctx.translate(0, 10);
      tracePoly(ctx, course.wall);
      ctx.fillStyle = pal.shadow;
      ctx.fill();
      ctx.lineWidth = 12;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = pal.shadow;
      ctx.stroke();
      ctx.restore();

      // Clip interior to playable country polygon & paint mowed biome turf!
      ctx.save();
      tracePoly(ctx, course.wall);
      ctx.clip();

      ctx.fillStyle = pal.turfA;
      ctx.fillRect(0, 0, 1000, 650);

      // Crisp diagonal mowed-grass minigolf stripes
      ctx.fillStyle = pal.turfB;
      ctx.save();
      ctx.translate(500, 325);
      ctx.rotate(-0.45);
      for (let sx = -900; sx < 900; sx += 44) {
        ctx.fillRect(sx, -800, 22, 1600);
      }
      ctx.restore();

      // Painted Flag-Colored Pin Deck Zone around the pins!
      let pxSum = 0, pySum = 0;
      for (const p of course.pins) { pxSum += p[0]; pySum += p[1]; }
      const pcx = pxSum / course.pins.length;
      const pcy = pySum / course.pins.length;
      ctx.save();
      ctx.globalAlpha = 0.20;
      ctx.beginPath();
      ctx.arc(pcx, pcy, 88, 0, Math.PI * 2);
      ctx.fillStyle = c1;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pcx, pcy, 58, 0, Math.PI * 2);
      ctx.fillStyle = c2;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pcx, pcy, 30, 0, Math.PI * 2);
      ctx.fillStyle = c3;
      ctx.fill();
      ctx.restore();

      // If archipelago with bridges, draw sparkling water channels beneath wooden-plank minigolf bridges!
      if (hasBridges) {
        for (const [x1, y1, x2, y2, bw] of course.bridges) {
          const ang = Math.atan2(y2 - y1, x2 - x1);
          const len = Math.hypot(x2 - x1, y2 - y1);
          ctx.save();
          ctx.translate((x1 + x2) / 2, (y1 + y2) / 2);
          ctx.rotate(ang);
          // Sparkling lagoon strait flowing under the bridge
          ctx.fillStyle = '#2CA7EC';
          ctx.fillRect(-len * 0.48, -bw * 0.95, len * 0.96, bw * 1.9);
          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-len * 0.48, -bw * 0.95); ctx.lineTo(-len * 0.48, bw * 0.95);
          ctx.moveTo(len * 0.48, -bw * 0.95);  ctx.lineTo(len * 0.48, bw * 0.95);
          ctx.stroke();
          // Warm cedar timber deck
          ctx.fillStyle = '#C98A4B';
          ctx.fillRect(-len / 2 - 10, -bw * 0.42, len + 20, bw * 0.84);
          // Wooden planks
          ctx.strokeStyle = '#8F5824';
          ctx.lineWidth = 2;
          for (let px = -len / 2 - 4; px <= len / 2 + 4; px += 11) {
            ctx.beginPath();
            ctx.moveTo(px, -bw * 0.42);
            ctx.lineTo(px, bw * 0.42);
            ctx.stroke();
          }
          // Golden minigolf bridge rails
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(-len / 2 - 10, -bw * 0.45, len + 20, 5);
          ctx.fillRect(-len / 2 - 10, bw * 0.45 - 5, len + 20, 5);
          ctx.restore();
        }
      }

      // Subtle inner rim vignette
      tracePoly(ctx, course.wall);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
      ctx.lineWidth = 10;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();

      // Chunky 3D Minigolf Bumper Wall painted in the country's real flag colors!
      ctx.save();
      tracePoly(ctx, course.wall);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Dark outer outline for crisp contrast
      ctx.strokeStyle = '#1B2A4E';
      ctx.lineWidth = 13.5;
      ctx.stroke();

      // Primary flag color base rail
      ctx.strokeStyle = c1;
      ctx.lineWidth = 9.5;
      ctx.stroke();

      // Secondary flag color bold dashes
      ctx.strokeStyle = c2;
      ctx.setLineDash([22, 26]);
      ctx.lineWidth = 9.2;
      ctx.stroke();

      // Accent flag color segments
      if (c3 && c3 !== c1 && c3 !== c2) {
        ctx.strokeStyle = c3;
        ctx.lineDashOffset = -22;
        ctx.setLineDash([12, 36]);
        ctx.lineWidth = 9.0;
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Glossy top bevel highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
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
          ctx.lineWidth = 3;
          ctx.stroke();
          // Rippled dune lines
          ctx.strokeStyle = 'rgba(180, 126, 38, 0.36)';
          ctx.lineWidth = 2;
          for (let ry = -obs.ry * 0.45; ry <= obs.ry * 0.45; ry += 10) {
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
          ctx.lineWidth = 3;
          ctx.stroke();
          // Glossy ice glints
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.lineWidth = 3;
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
          ctx.roundRect(-hw, -hh, obs.w, obs.h, 7);
          ctx.fill();
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Animated glowing turbo chevrons
          const phase = (t * 3.5) % 1;
          for (let i = -1; i <= 1; i++) {
            const cx = i * 16 + (phase - 0.5) * 14;
            if (cx < -hw + 6 || cx > hw - 6) continue;
            ctx.strokeStyle = i === 1 ? '#F97316' : '#FDE047';
            ctx.lineWidth = 3.5;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(cx - 5, -hh + 6);
            ctx.lineTo(cx + 4, 0);
            ctx.lineTo(cx - 5, hh - 6);
            ctx.stroke();
          }
          ctx.restore();
        } else if (obs.type === 'mountain') {
          ctx.save();
          ctx.translate(obs.x, obs.y);
          // Shadow
          ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
          ctx.beginPath();
          ctx.arc(2, 5, obs.r + 1, 0, Math.PI * 2);
          ctx.fill();
          // Rocky mountain bumper base
          const g = ctx.createRadialGradient(-obs.r * 0.3, -obs.r * 0.3, 2, 0, 0, obs.r);
          g.addColorStop(0, '#94A3B8');
          g.addColorStop(0.65, '#64748B');
          g.addColorStop(1, '#334155');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, obs.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          // Snowy mountain peak star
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
          // Track slot
          const tx1 = obs.x - Math.cos(obs.ang) * obs.amp;
          const ty1 = obs.y - Math.sin(obs.ang) * obs.amp;
          const tx2 = obs.x + Math.cos(obs.ang) * obs.amp;
          const ty2 = obs.y + Math.sin(obs.ang) * obs.amp;
          ctx.strokeStyle = 'rgba(30,41,59,0.28)';
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(tx1, ty1); ctx.lineTo(tx2, ty2); ctx.stroke();

          // Moving striped minigolf bumper bar
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 15;
          ctx.beginPath(); ctx.moveTo(seg.ax, seg.ay); ctx.lineTo(seg.bx, seg.by); ctx.stroke();
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = 11;
          ctx.beginPath(); ctx.moveTo(seg.ax, seg.ay); ctx.lineTo(seg.bx, seg.by); ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.setLineDash([8, 8]);
          ctx.lineWidth = 10;
          ctx.beginPath(); ctx.moveTo(seg.ax, seg.ay); ctx.lineTo(seg.bx, seg.by); ctx.stroke();
          ctx.setLineDash([]);

          // Cute Netherlands spinning windmill blades decoration!
          if (obs.isWindmill) {
            ctx.translate(seg.cx, seg.cy);
            ctx.rotate(t * 2.6);
            ctx.strokeStyle = '#92400E';
            ctx.lineWidth = 3;
            for (let i = 0; i < 4; i++) {
              ctx.rotate(Math.PI / 2);
              ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(15, 0); ctx.stroke();
              ctx.fillStyle = '#FEF3C7';
              ctx.fillRect(5, 1, 9, 4);
            }
            ctx.fillStyle = '#D97706';
            ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }
      }
    }

    _drawTeeMarker(ctx, tee, colors) {
      ctx.save();
      ctx.translate(tee[0], tee[1]);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = colors[0] || '#FF6B57';
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawFlagPole(ctx, course, t) {
      // Plant a crisp waving country flag right beside the pin zone!
      let pxSum = 0, pySum = 0;
      for (const p of course.pins) { pxSum += p[0]; pySum += p[1]; }
      const fx = pxSum / course.pins.length;
      const fy = pySum / course.pins.length - 54;

      const entry = getFlagImage(course.iso2);
      ctx.save();
      ctx.translate(fx, fy);

      // Pole ground shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath();
      ctx.ellipse(3, 2, 10, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Brass pole
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -48); ctx.stroke();
      ctx.strokeStyle = '#FCD34D';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -48); ctx.stroke();

      // Gold finial ball
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath(); ctx.arc(0, -50, 4.2, 0, Math.PI * 2); ctx.fill();

      // Waving Flag Cloth
      const fw = 44, fh = 28;
      const wave = Math.sin(t * 4.2) * 2.5;
      ctx.save();
      ctx.translate(2, -48);
      if (entry && entry.loaded && !entry.failed) {
        // Draw in 6 gentle waving strips
        const strips = 6;
        const sw = fw / strips;
        const natW = entry.img.naturalWidth || 300;
        const natH = entry.img.naturalHeight || 200;
        const aspect = natW / natH;
        const drawW = Math.min(48, Math.max(28, fh * aspect));
        const stripW = drawW / strips;
        for (let i = 0; i < strips; i++) {
          const dy = Math.sin(t * 5 - i * 0.7) * (0.6 + i * 0.45);
          ctx.drawImage(
            entry.img,
            (i / strips) * natW, 0, natW / strips, natH,
            i * stripW, dy, stripW + 0.6, fh
          );
        }
        // Subtle crisp outline unless Nepal (double pennant)
        if (course.iso2 !== 'np') {
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(0, wave * 0.15, drawW, fh);
        }
      } else {
        // Instant procedural tricolor fallback
        ctx.fillStyle = course.colors[0] || '#EF4444';
        ctx.fillRect(0, 0, fw, fh / 3);
        ctx.fillStyle = course.colors[1] || '#FFFFFF';
        ctx.fillRect(0, fh / 3, fw, fh / 3);
        ctx.fillStyle = course.colors[2] || '#2563EB';
        ctx.fillRect(0, (fh * 2) / 3, fw, fh / 3);
        ctx.strokeStyle = 'rgba(15,23,42,0.4)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(0, 0, fw, fh);
      }
      ctx.restore();
      ctx.restore();
    }

    _drawPins(ctx, sim, course, uiState) {
      const [c1, c2] = course.colors;
      const stripeCol = c1 === '#FFFFFF' ? c2 : c1;

      // Draw fallen pins first so standing/tumbling pins render cleanly on top
      const sorted = [...sim.pins].sort((a, b) => {
        const ord = s => (s === 'down' ? 0 : s === 'standing' ? 1 : 2);
        return ord(a.state) - ord(b.state) || a.y - b.y;
      });

      for (const pin of sorted) {
        if (pin.state === 'down') {
          ctx.save();
          ctx.translate(pin.x, pin.y);
          ctx.rotate(pin.rot);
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
          const lift = 1 + pin.z * 0.008;
          ctx.save();
          // Ground shadow
          ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
          ctx.beginPath();
          ctx.ellipse(pin.x + 3, pin.y + 5, 9, 5, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.translate(pin.x, pin.y - pin.z * 0.45);
          ctx.rotate(pin.rot);
          ctx.scale(lift, lift);
          this._drawPinBody(ctx, stripeCol, pin.isCapital, true);
          ctx.restore();
          continue;
        }

        // Standing 2.5D bowling pin!
        ctx.save();
        ctx.translate(pin.x, pin.y);
        // Contact shadow
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.beginPath();
        ctx.ellipse(1.5, 4.5, 9.5, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();

        this._drawPinBody(ctx, stripeCol, pin.isCapital, false);

        // Capital City Golden Crown + subtle label before first shot (hidden in Mystery Mode!)
        if (pin.isCapital) {
          ctx.save();
          ctx.translate(0, -23);
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#92400E';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-6, 2);
          ctx.lineTo(-7, -5);
          ctx.lineTo(-2.5, -1.5);
          ctx.lineTo(0, -7);
          ctx.lineTo(2.5, -1.5);
          ctx.lineTo(7, -5);
          ctx.lineTo(6, 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          if (sim.shotNumber === 0 && !uiState.mysteryMode) {
            const label = `★ ${course.capital}`;
            ctx.font = '800 11px Nunito, Fredoka, sans-serif';
            const tw = ctx.measureText(label).width;
            ctx.fillStyle = 'rgba(27, 42, 78, 0.85)';
            ctx.beginPath();
            ctx.roundRect(-tw / 2 - 7, -25, tw + 14, 17, 8);
            ctx.fill();
            ctx.fillStyle = '#FDE047';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, 0, -16.5);
          }
          ctx.restore();
        }
        ctx.restore();
      }
    }

    _drawPinBody(ctx, stripeCol, isCapital, horizontal) {
      ctx.save();
      if (horizontal) ctx.rotate(Math.PI / 2);
      // Glossy 2.5D upright bowling pin silhouette (origin at base)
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

      // Flag-colored twin bowling-pin neck stripes!
      ctx.fillStyle = stripeCol;
      ctx.fillRect(-4.6, -15.2, 9.2, 2.3);
      ctx.fillRect(-5.0, -11.8, 10.0, 2.1);

      // Gloss highlight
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

      // Color shifts Green -> Gold -> Fiery Orange with power
      const col = aimPower < 0.45 ? '#22C55E' : aimPower < 0.78 ? '#FACC15' : '#FF5A36';

      // Slingshot elastic pull-back band behind truck
      const pullLen = 28 + aimPower * 88;
      const bx = tx - Math.cos(aimAngle) * pullLen;
      const by = ty - Math.sin(aimAngle) * pullLen;

      ctx.save();
      // Power ring around truck
      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(tx, ty, 24, aimAngle - aimPower * 1.1, aimAngle + aimPower * 1.1);
      ctx.stroke();

      // Stretched rubber band handle
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = col;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = col;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(bx, by, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Dotted trajectory preview with 1 bank bounce!
      const preview = sim.computeTrajectoryPreview(aimAngle, aimPower);
      for (let i = 1; i < preview.pts.length; i++) {
        const [px, py] = preview.pts[i];
        const frac = i / preview.pts.length;
        ctx.globalAlpha = Math.max(0.18, 0.92 - frac * 0.72);
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#1B2A4E';
        ctx.lineWidth = 2;
        const r = Math.max(3, 5.8 - frac * 2.5);
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawTutorialCue(ctx, sim, t) {
      const tx = sim.truck.x, ty = sim.truck.y;
      const ang = sim.truck.angle;
      const pulse = (Math.sin(t * 3.2) + 1) * 0.5;
      const pull = 28 + pulse * 52;
      const hx = tx - Math.cos(ang) * pull;
      const hy = ty - Math.sin(ang) * pull;

      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#FFD23F';
      ctx.strokeStyle = '#1B2A4E';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(hx, hy, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      ctx.font = '800 14px Fredoka, Nunito, sans-serif';
      ctx.textAlign = 'center';
      const label = 'Pull back & release!';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(27, 42, 78, 0.88)';
      ctx.beginPath();
      ctx.roundRect(hx - tw / 2 - 10, hy + 16, tw + 20, 26, 12);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(label, hx, hy + 34);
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
        ctx.font = '700 22px Fredoka, Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#1B2A4E';
        ctx.strokeText(c.text, 0, 0);
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, 0, 0);
        ctx.restore();
      }
    }
  }

  // Tiny crisp country silhouette drawer for Atlas cards!
  function drawMiniSilhouette(canvas, course) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const b = computeCourseBounds(course);
    const pad = 8;
    const sc = Math.min((w - pad * 2) / Math.max(10, b.w), (h - pad * 2) / Math.max(10, b.h));
    const ox = (w - b.w * sc) * 0.5 - b.minX * sc;
    const oy = (h - b.h * sc) * 0.5 - b.minY * sc;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(sc, sc);
    tracePoly(ctx, course.wall);
    const pal = BIOME_PALETTES[course.biome] || BIOME_PALETTES.grass;
    ctx.fillStyle = pal.turfA;
    ctx.fill();
    ctx.strokeStyle = course.colors[0] || '#1B2A4E';
    ctx.lineWidth = 10 / sc / 4 + 6;
    ctx.lineJoin = 'round';
    ctx.stroke();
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
