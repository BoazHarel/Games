/**
 * Monster Truck Wash & Tune-Up — Cartoon Garage Canvas 2D Renderer.
 *
 * Draws:
 * - Bright, cheerful cartoon wash bay (open sky doorway, tiled floor, wash arch, banners)
 * - 5 distinct, chunky, kid-delighting vehicles with spring bounce, wheelie tilt, spinning tires,
 *   flat-tire squash, flickering/beaming headlights, rattling loose bolts, and gleaming polish shine
 * - Organic mud splatters & soapy foam suds right on the vehicle silhouette
 * - Interactive particles (bubbles, water droplets, spray stream, sparkles, confetti, exhaust puffs)
 * - Animated active tool under the finger/cursor + repair animations
 */

import { STAGE_W, STAGE_H, GROUND_Y, VEHICLE_BY_ID } from './vehicles.js';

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

export function createGarageRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  // Viewport transform from logical STAGE_W x STAGE_H -> CSS canvas pixels
  const view = {
    cssW: STAGE_W,
    cssH: STAGE_H,
    dpr: 1,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  };

  // Visual animation state
  const anim = {
    time: 0,
    truckX: 0, // horizontal offset for roll-in (-900 -> 0) and roll-out (0 -> +950)
    truckTargetX: 0,
    wheelAngle: 0,
    bounceY: 0,
    bounceVel: 0,
    wheelieAngle: 0,
    wheelieVel: 0,
    hornFlash: 0,
    celebrationTime: 0,
    pointerActive: false,
    pointerX: 400,
    pointerY: 240,
    particles: [],
    repairFx: [], // active tool animations { id, x, y, t, duration }
  };

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(200, Math.round(rect.width));
    const cssH = Math.max(160, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;

    // Uniform scale so the vehicle fits big & bold with zero clipping on every aspect ratio
    const isNarrowPortrait = cssH > cssW * 1.15;
    const fitW = isNarrowPortrait ? 650 : STAGE_W;
    const sx = cssW / fitW;
    const sy = cssH / STAGE_H;
    view.scale = Math.min(sx, sy);
    view.offsetX = (cssW - STAGE_W * view.scale) * 0.5;
    view.offsetY = (cssH - STAGE_H * view.scale) * (isNarrowPortrait ? 0.54 : 0.52);
  }

  function clientToStage(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const cx = clientX - rect.left;
    const cy = clientY - rect.top;
    return {
      x: (cx - view.offsetX) / view.scale,
      y: (cy - view.offsetY) / view.scale,
    };
  }

  function stageToClient(stageX, stageY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: rect.left + view.offsetX + stageX * view.scale,
      y: rect.top + view.offsetY + stageY * view.scale,
    };
  }

  function triggerRollIn() {
    anim.truckX = -760;
    anim.truckTargetX = 0;
    anim.wheelieAngle = 0;
    anim.wheelieVel = 0;
    anim.bounceY = 0;
    anim.bounceVel = -220;
    anim.celebrationTime = 0;
  }

  function triggerBounce(strength = 360) {
    anim.bounceVel = -strength;
  }

  function triggerHornEffect(vehicle) {
    anim.hornFlash = 0.65;
    triggerBounce(320);
    // Musical note / puff bursts from front hood
    const fxX = 635;
    const fxY = 200;
    for (let i = 0; i < 6; i++) {
      const a = -0.7 + (i / 5) * 1.1;
      anim.particles.push({
        kind: 'note',
        x: fxX,
        y: fxY,
        vx: Math.cos(a) * (110 + Math.random() * 80),
        vy: Math.sin(a) * 110 - 65,
        r: 12 + Math.random() * 6,
        life: 0,
        maxLife: 0.85,
        color: i % 2 === 0 ? '#ffd166' : '#ff6b6b',
      });
    }
    if (vehicle) {
      spawnExhaustPuffs(vehicle, 3);
    }
  }

  function spawnExhaustPuffs(vehicle, count = 4) {
    const exX = vehicle.id === 'tractor' ? 545 : 195;
    const exY = vehicle.id === 'tractor' ? 115 : 275;
    for (let i = 0; i < count; i++) {
      anim.particles.push({
        kind: 'puff',
        x: exX + (Math.random() - 0.5) * 18,
        y: exY + (Math.random() - 0.5) * 14,
        vx: -70 - Math.random() * 60,
        vy: -35 - Math.random() * 55,
        r: 11 + Math.random() * 11,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.3,
        color: '#e9ecef',
      });
    }
  }

  function spawnScrubParticles(x, y, toolId) {
    if (toolId === 'hose') {
      for (let i = 0; i < 5; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 90 + Math.random() * 140;
        anim.particles.push({
          kind: 'droplet',
          x: x + (Math.random() - 0.5) * 26,
          y: y + (Math.random() - 0.5) * 26,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 70,
          r: 5 + Math.random() * 5,
          life: 0,
          maxLife: 0.48 + Math.random() * 0.22,
          color: i % 2 === 0 ? '#4cc9f0' : '#caf0f8',
        });
      }
    } else {
      for (let i = 0; i < 4; i++) {
        anim.particles.push({
          kind: 'bubble',
          x: x + (Math.random() - 0.5) * 44,
          y: y + (Math.random() - 0.5) * 44,
          vx: (Math.random() - 0.5) * 55,
          vy: -45 - Math.random() * 75,
          r: 8 + Math.random() * 12,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.45,
          color: '#ffffff',
        });
      }
    }
    if (anim.particles.length > 220) {
      anim.particles.splice(0, anim.particles.length - 220);
    }
  }

  function spawnSparkleBurst(x, y, count = 14, palette = ['#ffd43b', '#ffffff', '#74c0fc']) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const sp = 75 + Math.random() * 140;
      anim.particles.push({
        kind: 'sparkle',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 35,
        r: 9 + Math.random() * 8,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.35,
        color: palette[i % palette.length],
        rot: Math.random() * Math.PI,
      });
    }
  }

  function triggerRepairAnimation(repair) {
    anim.repairFx.push({
      id: repair.id,
      x: repair.x,
      y: repair.y,
      t: 0,
      duration: 0.85,
    });
    triggerBounce(260);
    const colors =
      repair.id === 'headlight'
        ? ['#ffe066', '#fff9db', '#fcc419']
        : repair.id === 'polish'
          ? ['#f3d9fa', '#ffd43b', '#ffffff']
          : ['#ffd43b', '#74c0fc', '#69db7c'];
    spawnSparkleBurst(repair.x, repair.y, 16, colors);
  }

  function triggerCelebrationBurst(vehicle) {
    anim.celebrationTime = 0.01;
    anim.wheelieVel = -2.8;
    triggerBounce(420);
    spawnExhaustPuffs(vehicle, 7);

    const confettiColors = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff9f1c'];
    for (let i = 0; i < 65; i++) {
      const side = i % 2 === 0 ? 150 : 650;
      anim.particles.push({
        kind: 'confetti',
        x: side + (Math.random() - 0.5) * 180,
        y: 80 + Math.random() * 80,
        vx: (Math.random() - 0.5) * 320,
        vy: -120 - Math.random() * 200,
        w: 10 + Math.random() * 9,
        h: 6 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        life: 0,
        maxLife: 2.2 + Math.random() * 1.1,
        color: confettiColors[i % confettiColors.length],
      });
    }
    spawnSparkleBurst(410, 170, 20, ['#ffd43b', '#fff3bf', '#ff922b']);
  }

  function setPointer(active, x, y) {
    anim.pointerActive = active;
    if (Number.isFinite(x)) anim.pointerX = x;
    if (Number.isFinite(y)) anim.pointerY = y;
  }

  function update(dt, simState) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    anim.time += safeDt;

    // Roll-in smooth approach
    if (Math.abs(anim.truckTargetX - anim.truckX) > 0.5) {
      const prevX = anim.truckX;
      anim.truckX += (anim.truckTargetX - anim.truckX) * Math.min(1, safeDt * 6.5);
      const dx = anim.truckX - prevX;
      anim.wheelAngle += dx / 52;
      if (Math.abs(anim.truckTargetX - anim.truckX) < 3) {
        anim.truckX = anim.truckTargetX;
      }
    }

    // Spring-damper bounce
    const k = 150;
    const damp = 14;
    const accY = -k * anim.bounceY - damp * anim.bounceVel;
    anim.bounceVel += accY * safeDt;
    anim.bounceY += anim.bounceVel * safeDt;

    // Celebration joyful wheelie & bounce loop
    if (simState.phase === 'celebration') {
      anim.celebrationTime += safeDt;
      const targetWheelie = -0.17 - Math.sin(anim.celebrationTime * 6.5) * 0.06;
      const wAcc = 90 * (targetWheelie - anim.wheelieAngle) - 9 * anim.wheelieVel;
      anim.wheelieVel += wAcc * safeDt;
      anim.wheelieAngle += anim.wheelieVel * safeDt;
      anim.wheelAngle += safeDt * 5.2;
    } else {
      const wAcc = -100 * anim.wheelieAngle - 12 * anim.wheelieVel;
      anim.wheelieVel += wAcc * safeDt;
      anim.wheelieAngle += anim.wheelieVel * safeDt;
    }

    if (anim.hornFlash > 0) {
      anim.hornFlash = Math.max(0, anim.hornFlash - safeDt);
    }

    // Update particles
    for (let i = anim.particles.length - 1; i >= 0; i--) {
      const p = anim.particles[i];
      p.life += safeDt;
      if (p.life >= p.maxLife) {
        anim.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * safeDt;
      p.y += p.vy * safeDt;
      if (p.kind === 'droplet' || p.kind === 'confetti') {
        p.vy += (p.kind === 'confetti' ? 280 : 520) * safeDt;
      } else if (p.kind === 'bubble') {
        p.x += Math.sin(anim.time * 6 + i) * 18 * safeDt;
      }
      if (p.rot !== undefined && p.vrot !== undefined) {
        p.rot += p.vrot * safeDt;
      }
    }

    // Update repair animations
    for (let i = anim.repairFx.length - 1; i >= 0; i--) {
      anim.repairFx[i].t += safeDt;
      if (anim.repairFx[i].t >= anim.repairFx[i].duration) {
        anim.repairFx.splice(i, 1);
      }
    }
  }

  function drawBackground() {
    const { cssW, cssH, scale, offsetX, offsetY } = view;

    // 1. Full-bleed sunny garage wall & floor (never letterboxed!)
    const floorScreenY = offsetY + GROUND_Y * scale;

    // Warm cream/sky garage back wall
    const wallGrad = ctx.createLinearGradient(0, 0, 0, floorScreenY);
    wallGrad.addColorStop(0, '#c8f0ff');
    wallGrad.addColorStop(0.55, '#eef8ff');
    wallGrad.addColorStop(1, '#fff3d6');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, cssW, Math.max(0, floorScreenY));

    // Concrete wash-bay floor
    const floorGrad = ctx.createLinearGradient(0, floorScreenY, 0, cssH);
    floorGrad.addColorStop(0, '#a8b5c2');
    floorGrad.addColorStop(0.25, '#8e9eab');
    floorGrad.addColorStop(1, '#6f7f8e');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorScreenY, cssW, cssH - floorScreenY);

    // Logical-space architectural details inside the wash bay
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // Big open sunny bay window behind the truck (leaves clean headroom for top HUD pill)
    roundRectPath(ctx, 90, 66, 620, 294, 22);
    const skyGrad = ctx.createLinearGradient(0, 66, 0, 360);
    skyGrad.addColorStop(0, '#62c8ff');
    skyGrad.addColorStop(0.72, '#bfefff');
    skyGrad.addColorStop(1, '#e8f9e9');
    ctx.fillStyle = skyGrad;
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#ff9f1c';
    ctx.stroke();

    // Cheerful sun & drifting clouds outside the garage bay
    ctx.save();
    ctx.beginPath();
    roundRectPath(ctx, 94, 70, 612, 286, 18);
    ctx.clip();

    // Rolling green hills outside
    ctx.fillStyle = '#74c69d';
    ctx.beginPath();
    ctx.ellipse(220, 365, 220, 72, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#52b788';
    ctx.beginPath();
    ctx.ellipse(575, 372, 260, 82, 0, Math.PI, 0);
    ctx.fill();

    // Smiling sun
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(632, 122, 34, 0, Math.PI * 2);
    ctx.fill();

    // Fluffy clouds
    const cloudShift = (anim.time * 9) % 720;
    drawCloud(150 + ((cloudShift + 80) % 660) - 80, 120, 0.9);
    drawCloud(420 + ((cloudShift + 300) % 660) - 240, 146, 0.72);
    ctx.restore();

    // Wash-bay red/white racing stripe along floor edge
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(-200, GROUND_Y - 12, STAGE_W + 400, 14);
    ctx.fillStyle = '#e63946';
    for (let sx = -180; sx < STAGE_W + 220; sx += 64) {
      ctx.fillRect(sx, GROUND_Y - 12, 32, 14);
    }

    // Subtle cartoon garage floor drain grate & perspective lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 3;
    for (const fx of [140, 275, 410, 545, 680]) {
      ctx.beginPath();
      ctx.moveTo(fx, GROUND_Y + 4);
      ctx.lineTo(fx + (fx - 410) * 0.35, GROUND_Y + 180);
      ctx.stroke();
    }

    // Wet soapy puddle reflection beneath vehicle
    ctx.fillStyle = 'rgba(76, 201, 240, 0.3)';
    ctx.beginPath();
    ctx.ellipse(412, GROUND_Y + 26, 285, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hanging festive garage pennants along left & right corners (leaving center open for HUD!)
    const pennantColors = ['#ff595e', '#ffca3a', '#4cc9f0', '#8ac926', '#ff9f1c'];
    ctx.strokeStyle = '#343a40';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(40, 26);
    ctx.quadraticCurveTo(155, 58, 265, 36);
    ctx.moveTo(535, 36);
    ctx.quadraticCurveTo(645, 58, 760, 26);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.5) / 4;
      const lx = 48 + t * 208;
      const ly = 32 + Math.sin(t * Math.PI) * 14;
      ctx.fillStyle = pennantColors[i % pennantColors.length];
      ctx.beginPath();
      ctx.moveTo(lx - 14, ly);
      ctx.lineTo(lx + 14, ly);
      ctx.lineTo(lx, ly + 22);
      ctx.closePath();
      ctx.fill();

      const rx = 544 + t * 208;
      const ry = 32 + Math.sin(t * Math.PI) * 14;
      ctx.fillStyle = pennantColors[(i + 2) % pennantColors.length];
      ctx.beginPath();
      ctx.moveTo(rx - 14, ry);
      ctx.lineTo(rx + 14, ry);
      ctx.lineTo(rx, ry + 22);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  function drawCloud(cx, cy, s) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(cx, cy, 22 * s, 0, Math.PI * 2);
    ctx.arc(cx + 22 * s, cy - 8 * s, 26 * s, 0, Math.PI * 2);
    ctx.arc(cx + 46 * s, cy, 20 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawWheel(x, y, r, rimColor, isFlat, hasLooseBolt, wheelAngle) {
    ctx.save();
    ctx.translate(x, y);

    if (isFlat) {
      // Squished, sad wobbly flat tire resting low on the floor
      ctx.translate(0, r * 0.14);
      ctx.scale(1.13, 0.78);
    }

    // Outer rubber tire with chunky knobby treads
    ctx.save();
    ctx.rotate(wheelAngle);
    const lugs = r > 70 ? 14 : 10;
    ctx.fillStyle = '#1f232c';
    for (let i = 0; i < lugs; i++) {
      const a = (i / lugs) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      roundRectPath(ctx, -r * 0.13, -r - 7, r * 0.26, 14, 4);
      ctx.fill();
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#2b2d42';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#11141c';
    ctx.stroke();

    // Inner tire wall highlight
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.strokeStyle = '#495057';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Bright chunky hubcap
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
    ctx.fillStyle = rimColor;
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#1b1d28';
    ctx.stroke();

    // 5 lug nuts around rim
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.28, Math.sin(a) * r * 0.28, Math.max(4, r * 0.08), 0, Math.PI * 2);
      ctx.fillStyle = '#343a40';
      ctx.fill();
    }

    // Center cap
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
    ctx.fillStyle = '#f8f9fa';
    ctx.fill();
    ctx.restore();

    // Loose wobbling bolt visual when broken
    if (hasLooseBolt) {
      const wobble = Math.sin(anim.time * 18) * 4;
      ctx.save();
      ctx.translate(wobble, -wobble * 0.5);
      ctx.fillStyle = '#ced4da';
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = Math.cos(a) * 14;
        const py = Math.sin(a) * 14;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawHeadlightBeam(x, y, isBroken, celebrating, hornFlash) {
    if (isBroken) {
      // Flickering dim cracked headlight
      const flick = Math.sin(anim.time * 24) > 0.35;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, 17, 0, Math.PI * 2);
      ctx.fillStyle = flick ? '#ffe066' : '#6c757d';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#222';
      ctx.stroke();
      // Crack lines
      ctx.beginPath();
      ctx.moveTo(x - 8, y - 6);
      ctx.lineTo(x + 2, y + 1);
      ctx.lineTo(x - 4, y + 9);
      ctx.strokeStyle = '#212529';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Bright healthy glowing headlight + golden light cone!
    const pulse = celebrating || hornFlash > 0 ? 0.55 + Math.sin(anim.time * 16) * 0.25 : 0.35;
    ctx.save();
    const cone = ctx.createLinearGradient(x, y, x + 150, y);
    cone.addColorStop(0, `rgba(255, 240, 120, ${pulse})`);
    cone.addColorStop(1, 'rgba(255, 240, 120, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(x + 6, y - 12);
    ctx.lineTo(x + 150, y - 48);
    ctx.lineTo(x + 150, y + 48);
    ctx.lineTo(x + 6, y + 12);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x, y, 17, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3bf';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#e67700';
    ctx.stroke();
    ctx.restore();
  }

  function drawVehicleArt(vehicle, repairMap, celebrating) {
    const p = vehicle.palette;
    const flatBroken = !repairMap.tire;
    const lightBroken = !repairMap.headlight;
    const boltBroken = !repairMap.bolt;
    const polishFixed = Boolean(repairMap.polish);

    if (vehicle.id === 'monster-truck') {
      // Heavy lifted undercarriage & yellow suspension coils
      ctx.fillStyle = '#2b2d42';
      roundRectPath(ctx, 220, 232, 360, 44, 12);
      ctx.fill();

      // Coil spring shocks
      for (const sx of [255, 555]) {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(sx, 238);
        ctx.lineTo(sx - 12, 255);
        ctx.lineTo(sx + 12, 270);
        ctx.lineTo(sx - 12, 286);
        ctx.lineTo(sx, 302);
        ctx.stroke();
      }

      // Chrome twin exhaust stacks behind cab
      ctx.fillStyle = '#dee2e6';
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 3.5;
      roundRectPath(ctx, 292, 92, 18, 92, 6);
      ctx.fill();
      ctx.stroke();

      // Main monster truck pickup body
      ctx.fillStyle = p.primary;
      ctx.strokeStyle = '#1b1d28';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(160, 170);
      ctx.lineTo(318, 170);
      ctx.lineTo(352, 96);
      ctx.lineTo(486, 96);
      ctx.lineTo(526, 166);
      ctx.lineTo(626, 176);
      ctx.quadraticCurveTo(646, 182, 646, 206);
      ctx.lineTo(644, 246);
      ctx.lineTo(154, 246);
      ctx.lineTo(154, 182);
      ctx.quadraticCurveTo(154, 170, 160, 170);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Flame decals on side
      ctx.fillStyle = p.secondary;
      ctx.beginPath();
      ctx.moveTo(612, 208);
      ctx.quadraticCurveTo(535, 182, 470, 204);
      ctx.quadraticCurveTo(510, 212, 450, 224);
      ctx.quadraticCurveTo(515, 228, 490, 238);
      ctx.lineTo(614, 238);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.moveTo(612, 218);
      ctx.quadraticCurveTo(558, 204, 514, 218);
      ctx.quadraticCurveTo(552, 224, 530, 234);
      ctx.lineTo(612, 234);
      ctx.closePath();
      ctx.fill();

      // Windshield & cab window
      ctx.fillStyle = p.glass;
      ctx.strokeStyle = '#1b1d28';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(364, 112);
      ctx.lineTo(474, 112);
      ctx.lineTo(504, 166);
      ctx.lineTo(344, 166);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Roof light bar (flashes during celebration or horn)
      const lightGlow = celebrating || anim.hornFlash > 0 ? '#fff3bf' : '#ffd166';
      for (const lx of [388, 418, 448]) {
        ctx.fillStyle = lightGlow;
        ctx.beginPath();
        ctx.arc(lx, 86, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#222';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      // Big chrome bumper & happy grille smile
      ctx.fillStyle = p.chrome;
      roundRectPath(ctx, 628, 226, 30, 26, 8);
      ctx.fill();
      ctx.stroke();

      drawHeadlightBeam(626, 204, lightBroken, celebrating, anim.hornFlash);

      // Giant monster wheels
      drawWheel(255, 315, 82, p.accent, false, boltBroken, anim.wheelAngle);
      drawWheel(555, 315, 82, p.accent, flatBroken, false, anim.wheelAngle);
    } else if (vehicle.id === 'fire-truck') {
      // Extendable silver ladder on top
      ctx.fillStyle = '#dee2e6';
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 3.5;
      roundRectPath(ctx, 162, 134, 310, 24, 6);
      ctx.fill();
      ctx.stroke();
      for (let rx = 186; rx <= 452; rx += 26) {
        ctx.beginPath();
        ctx.moveTo(rx, 134);
        ctx.lineTo(rx, 158);
        ctx.stroke();
      }

      // Main fire engine body
      ctx.fillStyle = p.primary;
      ctx.strokeStyle = '#1b1d28';
      ctx.lineWidth = 5;
      roundRectPath(ctx, 140, 162, 526, 168, 20);
      ctx.fill();
      ctx.stroke();

      // Crisp white safety stripe
      ctx.fillStyle = p.secondary;
      ctx.fillRect(143, 250, 520, 26);

      // Chrome hose compartments
      ctx.fillStyle = '#e9ecef';
      ctx.strokeStyle = '#343a40';
      ctx.lineWidth = 3;
      roundRectPath(ctx, 176, 186, 105, 52, 8);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, 302, 186, 138, 52, 8);
      ctx.fill();
      ctx.stroke();

      // Front cab window
      ctx.fillStyle = p.glass;
      ctx.strokeStyle = '#1b1d28';
      ctx.lineWidth = 4;
      roundRectPath(ctx, 520, 182, 118, 62, 12);
      ctx.fill();
      ctx.stroke();

      // Flashing siren roof beacon
      const beaconOn = celebrating || anim.hornFlash > 0 || Math.sin(anim.time * 8) > 0;
      ctx.fillStyle = beaconOn ? '#4cc9f0' : '#ff4d6d';
      ctx.beginPath();
      ctx.arc(572, 150, 17, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Chrome front bumper
      ctx.fillStyle = p.chrome;
      roundRectPath(ctx, 648, 296, 30, 28, 7);
      ctx.fill();
      ctx.stroke();

      drawHeadlightBeam(656, 274, lightBroken, celebrating, anim.hornFlash);

      // Loose side panel bolt when broken
      if (boltBroken) {
        drawLooseBoltMarker(315, 235);
      }

      drawWheel(250, 342, 54, '#e9ecef', false, false, anim.wheelAngle);
      drawWheel(575, 342, 54, '#e9ecef', flatBroken, false, anim.wheelAngle);
    } else if (vehicle.id === 'school-bus') {
      // Classic long-nose sunny school bus body
      ctx.fillStyle = p.primary;
      ctx.strokeStyle = '#1b1d28';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(138, 176);
      ctx.quadraticCurveTo(138, 152, 166, 152);
      ctx.lineTo(525, 152);
      ctx.quadraticCurveTo(558, 152, 568, 186);
      ctx.lineTo(582, 230);
      ctx.lineTo(656, 240);
      ctx.quadraticCurveTo(676, 246, 676, 272);
      ctx.lineTo(676, 326);
      ctx.lineTo(138, 326);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Row of cheerful passenger windows
      ctx.fillStyle = p.glass;
      ctx.strokeStyle = '#1b1d28';
      ctx.lineWidth = 3.5;
      for (const wx of [168, 250, 332, 414, 496]) {
        const ww = wx === 496 ? 62 : 66;
        roundRectPath(ctx, wx, 174, ww, 58, 9);
        ctx.fill();
        ctx.stroke();
      }

      // Bold black school-bus side stripes
      ctx.fillStyle = '#212529';
      ctx.fillRect(142, 252, 444, 10);
      ctx.fillRect(142, 268, 444, 7);

      // Red stop-sign badge on side
      ctx.fillStyle = '#e63946';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const px = 492 + Math.cos(a) * 20;
        const py = 278 + Math.sin(a) * 20;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Roof flashing amber lights
      const flash = celebrating || anim.hornFlash > 0 || Math.sin(anim.time * 7) > 0;
      ctx.fillStyle = flash ? '#ff595e' : '#ffb703';
      ctx.beginPath();
      ctx.arc(522, 144, 11, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      drawHeadlightBeam(668, 282, lightBroken, celebrating, anim.hornFlash);

      drawWheel(250, 346, 50, '#ffd166', false, boltBroken, anim.wheelAngle);
      drawWheel(580, 346, 50, '#ffd166', flatBroken, false, anim.wheelAngle);
    } else if (vehicle.id === 'dump-truck') {
      // Heavy ribbed construction dump bed (tilts slightly up during celebration!)
      ctx.save();
      ctx.translate(230, 268);
      if (celebrating) {
        ctx.rotate(-0.18 - Math.sin(anim.time * 8) * 0.06);
      }
      ctx.fillStyle = p.secondary;
      ctx.strokeStyle = '#1b1d28';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-98, -148);
      ctx.lineTo(240, -148);
      ctx.lineTo(260, -166);
      ctx.lineTo(295, -166);
      ctx.lineTo(295, -138);
      ctx.lineTo(234, -138);
      ctx.lineTo(212, -2);
      ctx.lineTo(-68, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Structural steel ribs on dump bed
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 6;
      for (const rx of [-35, 35, 105, 175]) {
        ctx.beginPath();
        ctx.moveTo(rx, -142);
        ctx.lineTo(rx + 8, -8);
        ctx.stroke();
      }
      ctx.restore();

      // Heavy chassis beam
      ctx.fillStyle = p.accent;
      ctx.strokeStyle = '#1b1d28';
      ctx.lineWidth = 4.5;
      roundRectPath(ctx, 166, 266, 492, 54, 12);
      ctx.fill();
      ctx.stroke();

      // Orange dump truck cab
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.moveTo(466, 152);
      ctx.lineTo(590, 152);
      ctx.lineTo(654, 218);
      ctx.lineTo(664, 240);
      ctx.lineTo(664, 316);
      ctx.lineTo(466, 316);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cab window
      ctx.fillStyle = p.glass;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(494, 170);
      ctx.lineTo(582, 170);
      ctx.lineTo(626, 222);
      ctx.lineTo(494, 222);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Roof construction beacon
      ctx.fillStyle = celebrating || Math.sin(anim.time * 9) > 0 ? '#ffd43b' : '#f77f00';
      roundRectPath(ctx, 528, 130, 26, 22, 8);
      ctx.fill();
      ctx.stroke();

      drawHeadlightBeam(656, 268, lightBroken, celebrating, anim.hornFlash);

      if (boltBroken) {
        drawLooseBoltMarker(240, 262);
      }

      drawWheel(255, 336, 60, p.secondary, false, false, anim.wheelAngle);
      drawWheel(578, 336, 60, p.secondary, flatBroken, false, anim.wheelAngle);
    } else if (vehicle.id === 'tractor') {
      // Vertical exhaust stack with bouncing rain flapper cap
      ctx.fillStyle = '#495057';
      ctx.strokeStyle = '#1b1d28';
      ctx.lineWidth = 4;
      roundRectPath(ctx, 530, 98, 22, 96, 6);
      ctx.fill();
      ctx.stroke();
      // Flapper cap
      ctx.save();
      ctx.translate(534, 98);
      ctx.rotate(celebrating ? -0.45 - Math.abs(Math.sin(anim.time * 14)) * 0.4 : -0.15);
      roundRectPath(ctx, -4, -6, 28, 8, 3);
      ctx.fillStyle = '#adb5bd';
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Tractor glass cab
      ctx.fillStyle = p.glass;
      ctx.strokeStyle = p.primary;
      ctx.lineWidth = 10;
      roundRectPath(ctx, 250, 96, 152, 128, 14);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#1b1d28';
      ctx.stroke();

      // Green roof visor
      ctx.fillStyle = p.primary;
      roundRectPath(ctx, 232, 84, 188, 24, 10);
      ctx.fill();
      ctx.stroke();

      // Tractor engine hood & chassis
      ctx.fillStyle = p.primary;
      ctx.lineWidth = 5;
      roundRectPath(ctx, 384, 186, 244, 108, 18);
      ctx.fill();
      ctx.stroke();

      // Sunny yellow racing stripe on hood
      ctx.fillStyle = p.accent;
      ctx.fillRect(390, 232, 232, 16);

      // Dark engine block lower frame
      ctx.fillStyle = '#2b2d42';
      roundRectPath(ctx, 280, 276, 304, 48, 12);
      ctx.fill();
      ctx.stroke();

      // Rear fender over giant wheel
      ctx.strokeStyle = p.primary;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(270, 295, 108, Math.PI * 1.05, Math.PI * 1.85);
      ctx.stroke();

      drawHeadlightBeam(620, 230, lightBroken, celebrating, anim.hornFlash);

      // Giant rear lug wheel (flat target) + front steering wheel
      drawWheel(270, 295, 98, p.accent, flatBroken, false, anim.wheelAngle * 0.7);
      drawWheel(568, 340, 54, p.accent, false, boltBroken, anim.wheelAngle * 1.3);
    }

    // Dull scuff patch (before polish) vs gleaming animated shine streaks (after polish)
    const polishSpot = vehicle.repairs.find((r) => r.id === 'polish');
    if (polishSpot) {
      if (!polishFixed) {
        ctx.save();
        ctx.translate(polishSpot.x, polishSpot.y);
        ctx.fillStyle = 'rgba(110, 100, 90, 0.42)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 44, 24, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(70, 60, 55, 0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-24, -6);
        ctx.lineTo(18, -10);
        ctx.moveTo(-16, 8);
        ctx.lineTo(24, 2);
        ctx.stroke();
        ctx.restore();
      } else {
        // Gleaming animated specular star glint!
        const glint = 0.65 + Math.sin(anim.time * 6) * 0.35;
        drawFourPointStar(polishSpot.x, polishSpot.y, 18 * glint, '#ffffff');
        drawFourPointStar(polishSpot.x + 28, polishSpot.y - 14, 11 * (1.2 - glint * 0.4), '#fff3bf');
      }
    }
  }

  function drawLooseBoltMarker(x, y) {
    const wob = Math.sin(anim.time * 18) * 4;
    ctx.save();
    ctx.translate(x + wob, y);
    ctx.fillStyle = '#dee2e6';
    ctx.strokeStyle = '#212529';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * 14;
      const py = Math.sin(a) * 14;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawFourPointStar(x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? size : size * 0.28;
      const a = (i / 8) * Math.PI * 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawMudAndSoap(mudBlobs) {
    for (const b of mudBlobs) {
      if (b.mud > 0.03) {
        const rad = b.r * (0.42 + 0.58 * b.mud);
        ctx.save();
        ctx.globalAlpha = Math.min(0.95, 0.28 + b.mud * 0.7);
        ctx.fillStyle = b.tone;

        // Smooth, gooey rounded cartoon mud splat cluster (no sharp polygon corners!)
        ctx.beginPath();
        ctx.arc(b.x, b.y, rad * 0.82, 0, Math.PI * 2);
        const s = b.wobbleSeed;
        for (let i = 0; i < 5; i++) {
          const a = s + (i / 5) * Math.PI * 2;
          const ox = Math.cos(a) * rad * 0.48;
          const oy = Math.sin(a) * rad * 0.42;
          const lr = rad * (0.42 + (i % 2) * 0.16);
          ctx.moveTo(b.x + ox + lr, b.y + oy);
          ctx.arc(b.x + ox, b.y + oy, lr, 0, Math.PI * 2);
        }
        ctx.fill();

        // Soft glossy highlight + tiny rounded splatter drops
        ctx.fillStyle = 'rgba(255, 224, 185, 0.16)';
        ctx.beginPath();
        ctx.ellipse(b.x - rad * 0.22, b.y - rad * 0.24, rad * 0.28, rad * 0.16, -0.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#3b2416';
        ctx.beginPath();
        ctx.arc(b.x + Math.cos(s + 0.8) * rad * 0.95, b.y + Math.sin(s + 0.8) * rad * 0.82, Math.max(3, rad * 0.14), 0, Math.PI * 2);
        ctx.arc(b.x + Math.cos(s + 3.6) * rad * 0.88, b.y + Math.sin(s + 3.6) * rad * 0.78, Math.max(2.5, rad * 0.11), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Cheerful white foamy soap suds created by sponge!
      if (b.soap > 0.05) {
        const sRad = b.r * 0.62 * b.soap;
        ctx.save();
        ctx.globalAlpha = Math.min(0.92, b.soap * 0.9);
        ctx.fillStyle = '#f8fdff';
        ctx.strokeStyle = '#90e0ef';
        ctx.lineWidth = 2;
        for (const [ox, oy, k] of [
          [0, 0, 1],
          [-sRad * 0.6, sRad * 0.3, 0.72],
          [sRad * 0.55, -sRad * 0.25, 0.65],
        ]) {
          ctx.beginPath();
          ctx.arc(b.x + ox, b.y + oy, Math.max(4, sRad * k), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  function drawRepairCallouts(repairs, phase) {
    if (phase !== 'tuneup' && phase !== 'washing') return;
    const isTuneup = phase === 'tuneup';

    for (const r of repairs) {
      if (r.fixed) continue;
      const pulse = 1 + Math.sin(anim.time * 6.5 + r.x * 0.02) * 0.12;
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.globalAlpha = isTuneup ? 0.96 : 0.42;

      // Pulsing glowing ring
      ctx.beginPath();
      ctx.arc(0, 0, (isTuneup ? 30 : 20) * pulse, 0, Math.PI * 2);
      ctx.fillStyle = isTuneup ? 'rgba(255, 255, 255, 0.92)' : 'rgba(255, 255, 255, 0.7)';
      ctx.fill();
      ctx.lineWidth = isTuneup ? 4.5 : 3;
      ctx.strokeStyle =
        r.id === 'tire'
          ? '#ff6b6b'
          : r.id === 'headlight'
            ? '#f59f00'
            : r.id === 'bolt'
              ? '#1971c2'
              : '#9c36b5';
      ctx.stroke();

      // Simple crisp icon inside badge
      const s = isTuneup ? 1 : 0.68;
      ctx.scale(s, s);
      if (r.id === 'tire') {
        // Air pump arrow + wheel icon
        ctx.fillStyle = '#ff6b6b';
        ctx.fillRect(-10, -14, 20, 4);
        ctx.fillRect(-3, -10, 6, 8);
        roundRectPath(ctx, -7, -2, 14, 16, 3);
        ctx.fill();
      } else if (r.id === 'headlight') {
        // Lightbulb
        ctx.fillStyle = '#ffd43b';
        ctx.strokeStyle = '#b06b00';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, -3, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#868e96';
        ctx.fillRect(-5, 7, 10, 6);
      } else if (r.id === 'bolt') {
        // Wrench
        ctx.rotate(-0.65);
        ctx.fillStyle = '#339af0';
        roundRectPath(ctx, -4, -6, 8, 22, 3);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -10, 8, 0.35 * Math.PI, 2.15 * Math.PI);
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#1971c2';
        ctx.stroke();
      } else if (r.id === 'polish') {
        // Sparkle star
        drawFourPointStar(0, 0, 14, '#ae3ec9');
        drawFourPointStar(10, -9, 6, '#ffd43b');
      }
      ctx.restore();
    }
  }

  function drawRepairFx() {
    for (const fx of anim.repairFx) {
      const p = fx.t / fx.duration;
      ctx.save();
      ctx.translate(fx.x, fx.y);
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, (p - 0.7) / 0.3));

      if (fx.id === 'tire') {
        // Bouncing red pump pumping up and down!
        const pumpY = Math.sin(p * Math.PI * 6) * 14;
        ctx.translate(28, -12);
        ctx.fillStyle = '#ff6b6b';
        ctx.strokeStyle = '#222';
        ctx.lineWidth = 3;
        roundRectPath(ctx, -14, -40 + pumpY, 28, 9, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#adb5bd';
        ctx.fillRect(-4, -31 + pumpY, 8, 22 - pumpY * 0.5);
        ctx.fillStyle = '#ff6b6b';
        roundRectPath(ctx, -10, -10, 20, 34, 5);
        ctx.fill();
        ctx.stroke();
      } else if (fx.id === 'bolt') {
        // Spinning blue wrench tightening the bolt!
        ctx.rotate(Math.sin(p * Math.PI * 5) * 0.85 - 0.3);
        ctx.fillStyle = '#74c0fc';
        ctx.strokeStyle = '#1864ab';
        ctx.lineWidth = 3.5;
        roundRectPath(ctx, -8, -8, 16, 48, 6);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -14, 15, 0.35 * Math.PI, 2.15 * Math.PI);
        ctx.lineWidth = 7;
        ctx.stroke();
      } else if (fx.id === 'headlight') {
        // Expanding golden light halo
        ctx.strokeStyle = '#ffd43b';
        ctx.lineWidth = 6 * (1 - p);
        ctx.beginPath();
        ctx.arc(0, 0, 16 + p * 54, 0, Math.PI * 2);
        ctx.stroke();
      } else if (fx.id === 'polish') {
        // Swishing purple polish cloth wiping back & forth
        const swipeX = Math.sin(p * Math.PI * 4) * 32;
        const swipeY = Math.cos(p * Math.PI * 4) * 10;
        ctx.translate(swipeX, swipeY);
        ctx.fillStyle = '#da77f2';
        ctx.strokeStyle = '#862e9c';
        ctx.lineWidth = 3;
        roundRectPath(ctx, -24, -18, 48, 36, 14);
        ctx.fill();
        ctx.stroke();
        drawFourPointStar(18, -16, 12, '#ffd43b');
      }

      ctx.restore();
    }
  }

  function drawActiveWashTool(washTool, phase) {
    if (phase !== 'washing' || !anim.pointerActive) return;
    ctx.save();
    ctx.translate(anim.pointerX, anim.pointerY);

    if (washTool === 'sponge') {
      const wobble = Math.sin(anim.time * 24) * 0.12;
      ctx.rotate(wobble);
      roundRectPath(ctx, -34, -22, 68, 42, 12);
      ctx.fillStyle = '#ffd166';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#8d5524';
      ctx.stroke();
      roundRectPath(ctx, -34, 8, 68, 12, 6);
      ctx.fillStyle = '#52b788';
      ctx.fill();
      ctx.fillStyle = '#e9a03b';
      for (const [hx, hy, hr] of [
        [-18, -8, 4],
        [0, -11, 3.2],
        [16, -6, 4.2],
        [-6, 1, 3],
      ]) {
        ctx.beginPath();
        ctx.arc(hx, hy, hr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Water hose spray nozzle shooting a shimmering water jet!
      ctx.strokeStyle = 'rgba(76, 201, 240, 0.72)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(42, 26);
      ctx.lineTo(0, 0);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(40, 24);
      ctx.lineTo(0, 0);
      ctx.stroke();

      ctx.translate(46, 28);
      ctx.rotate(-0.55);
      roundRectPath(ctx, -18, -11, 32, 22, 6);
      ctx.fillStyle = '#4cc9f0';
      ctx.fill();
      ctx.strokeStyle = '#023e8a';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      roundRectPath(ctx, -28, -9, 12, 18, 3);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawParticles() {
    for (const p of anim.particles) {
      const progress = p.life / p.maxLife;
      const alpha = Math.max(0, 1 - progress);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === 'bubble') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(224, 251, 252, 0.72)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#4cc9f0';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(p.x - p.r * 0.32, p.y - p.r * 0.32, p.r * 0.28, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      } else if (p.kind === 'droplet') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      } else if (p.kind === 'puff') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1 + progress * 0.9), 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      } else if (p.kind === 'sparkle') {
        drawFourPointStar(p.x, p.y, p.r * (1 - progress * 0.4), p.color);
      } else if (p.kind === 'confetti') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      } else if (p.kind === 'note') {
        // Cheerful musical eighth-note icon for horn blasts
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#222';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.r * 0.55, p.r * 0.4, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(p.x + p.r * 0.42, p.y);
        ctx.lineTo(p.x + p.r * 0.42, p.y - p.r * 1.5);
        ctx.lineTo(p.x + p.r * 1.15, p.y - p.r * 1.15);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3.5;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function render(simState) {
    resize();
    ctx.save();
    ctx.scale(view.dpr, view.dpr);

    drawBackground();

    const vehicle = VEHICLE_BY_ID[simState.vehicleId];
    const repairMap = Object.fromEntries(simState.repairs.map((r) => [r.id, r.fixed]));
    const celebrating = simState.phase === 'celebration';

    // Logical stage transform
    ctx.save();
    ctx.translate(view.offsetX, view.offsetY);
    ctx.scale(view.scale, view.scale);

    // Ground shadow under truck
    ctx.fillStyle = 'rgba(20, 30, 42, 0.24)';
    ctx.beginPath();
    ctx.ellipse(410 + anim.truckX, GROUND_Y + 6, 255, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Vehicle + attached mud + attached repair hotspots
    ctx.save();
    // Pivot around rear wheel for joyful wheelies!
    const pivotX = 255 + anim.truckX;
    const pivotY = 345;
    ctx.translate(pivotX, pivotY + anim.bounceY);
    ctx.rotate(anim.wheelieAngle);
    ctx.translate(-255, -345);

    drawVehicleArt(vehicle, repairMap, celebrating);
    drawMudAndSoap(simState.mudBlobs);
    drawRepairCallouts(simState.repairs, simState.phase);
    drawRepairFx();

    ctx.restore();

    // Particles & active wash tool cursor
    drawParticles();
    drawActiveWashTool(simState.washTool, simState.phase);

    ctx.restore();
    ctx.restore();
  }

  return {
    resize,
    clientToStage,
    stageToClient,
    triggerRollIn,
    triggerBounce,
    triggerHornEffect,
    triggerRepairAnimation,
    triggerCelebrationBurst,
    spawnScrubParticles,
    spawnSparkleBurst,
    setPointer,
    update,
    render,
    getView: () => ({ ...view }),
  };
}
