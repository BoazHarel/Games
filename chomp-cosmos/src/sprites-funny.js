/**
 * Chomp Cosmos v2 — Wild, Funny & Cosmic Bespoke Sprite Library
 *
 * Draws expressive, 3D-shaded, animated custom heroes and themed NPCs across
 * all 56 growth stages — from Waterdrops, Tardigrades, Chomping Robot Vacuums,
 * Turbo Hockey Pucks, Giggling Zambonis, Firetruck-Garbage-Truck Mashups,
 * Spinning Pizzas, Crowned Vatican City, Kicking Italy Boot, Giant Russia,
 * to Quasars, Universe Bubbles, and the Multiverse Chomp King!
 */

export function drawExtendedHero(ctx, shape, r, t, wag, mouth, isRainbow, eyeInfo, helpers) {
  const { drawExpressiveEye, drawCuteMouth, drawStarShape } = helpers;
  const rb = (offset = 0) => `hsl(${(t * 220 + offset) % 360}, 95%, 62%)`;
  const bounce = Math.sin(t * 8) * r * 0.06;

  switch (shape) {
    case 'spark_crumb': {
      const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.45);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.42, isRainbow ? rb() : '#5ef2ff');
      g.addColorStop(0.75, '#fde047');
      g.addColorStop(1, 'rgba(94,242,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.rotate(t * 1.6);
      drawStarShape(ctx, 0, 0, r * 1.08, isRainbow ? rb(60) : '#fff9c4');
      ctx.restore();
      drawExpressiveEye(ctx, -r * 0.24, -r * 0.08, r * 0.24, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.28, -r * 0.08, r * 0.24, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.05, r * 0.34, r * 0.24, mouth, '#0369a1');
      return true;
    }

    case 'waterdrop': {
      // Glossy bouncy cartoon waterdrop!
      const g = ctx.createRadialGradient(-r * 0.25, -r * 0.2, r * 0.1, 0, r * 0.1, r * 1.25);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.38, isRainbow ? rb() : '#7dd3fc');
      g.addColorStop(0.82, '#0284c7');
      g.addColorStop(1, '#075985');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.15);
      ctx.bezierCurveTo(r * 0.95, -r * 0.1, r * 1.15, r * 0.92, 0, r * 0.98);
      ctx.bezierCurveTo(-r * 1.15, r * 0.92, -r * 0.95, -r * 0.1, 0, -r * 1.15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(224,249,255,0.85)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.34, -r * 0.05, r * 0.16, r * 0.32, 0.32, 0, Math.PI * 2);
      ctx.fill();
      drawExpressiveEye(ctx, r * 0.1, r * 0.12, r * 0.24, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.54, r * 0.14, r * 0.2, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.4, r * 0.52, r * 0.24, mouth, '#082f49');
      return true;
    }

    case 'water_bear': {
      // Adorable chubby 8-legged Tardigrade!
      ctx.fillStyle = isRainbow ? rb(40) : '#f9a8d4';
      for (let i = 0; i < 4; i++) {
        const lx = -r * 0.65 + i * r * 0.42;
        const kick = Math.sin(t * 10 + i * 1.4) * r * 0.14;
        ctx.beginPath();
        ctx.ellipse(lx, r * 0.68 + kick, r * 0.18, r * 0.24, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      const g = ctx.createRadialGradient(-r * 0.2, -r * 0.3, r * 0.1, 0, 0, r * 1.25);
      g.addColorStop(0, '#ffe4f2');
      g.addColorStop(0.55, isRainbow ? rb() : '#f472b6');
      g.addColorStop(1, '#be185d');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(-r * 1.05, -r * 0.68, r * 2.1, r * 1.32, r * 0.62);
      ctx.fill();
      // Cute chubby folds
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2.4;
      for (let s = -1; s <= 1; s++) {
        ctx.beginPath();
        ctx.arc(s * r * 0.32, 0, r * 0.55, -0.9, 0.9);
        ctx.stroke();
      }
      // Snout O-mouth!
      ctx.fillStyle = '#831843';
      ctx.beginPath();
      ctx.arc(r * 0.96, r * 0.12, r * (0.16 + mouth * 0.18), 0, Math.PI * 2);
      ctx.fill();
      drawExpressiveEye(ctx, r * 0.52, -r * 0.2, r * 0.22, '#0f172a', eyeInfo);
      return true;
    }

    case 'rain_puddle':
    case 'living_ocean': {
      const isOcean = shape === 'living_ocean';
      const g = ctx.createLinearGradient(0, -r, 0, r);
      g.addColorStop(0, '#e0f7ff');
      g.addColorStop(0.35, isRainbow ? rb() : isOcean ? '#0ea5e9' : '#38bdf8');
      g.addColorStop(1, isOcean ? '#0c4a6e' : '#0284c7');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-r * 1.15, r * 0.55);
      ctx.bezierCurveTo(-r * 1.25, -r * 0.55, -r * 0.2, -r * 1.18 + bounce, r * 0.72, -r * 0.85);
      ctx.bezierCurveTo(r * 1.28, -r * 0.58, r * 1.18, r * 0.58, r * 0.9, r * 0.68);
      ctx.quadraticCurveTo(0, r * 0.85, -r * 1.15, r * 0.55);
      ctx.closePath();
      ctx.fill();
      // Foamy curling wave crest!
      ctx.fillStyle = '#ffffff';
      for (let f = 0; f < 5; f++) {
        ctx.beginPath();
        ctx.arc(r * (0.35 + f * 0.16), -r * (0.72 - f * 0.14) + Math.sin(t * 9 + f) * 3, r * (0.22 - f * 0.025), 0, Math.PI * 2);
        ctx.fill();
      }
      if (isOcean) {
        // Tiny miniature boat surfing on top of our living ocean!
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-r * 0.45, -r * 1.05, r * 0.42, r * 0.16);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-r * 0.24, -r * 1.38); ctx.lineTo(-r * 0.04, -r * 1.05); ctx.lineTo(-r * 0.24, -r * 1.05); ctx.closePath();
        ctx.fill();
      }
      drawExpressiveEye(ctx, r * 0.22, -r * 0.06, r * 0.25, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.66, -r * 0.04, r * 0.22, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.58, r * 0.34, r * 0.3, mouth, '#082f49');
      return true;
    }

    case 'pond_goldfish': {
      ctx.save();
      ctx.translate(-r * 0.88, 0);
      ctx.rotate(wag * 1.3);
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-r * 0.5, -r * 0.95, -r * 1.1, -r * 0.9, -r * 1.15, -r * 0.35);
      ctx.quadraticCurveTo(-r * 0.6, 0, -r * 1.15, r * 0.35);
      ctx.bezierCurveTo(-r * 1.1, r * 0.9, -r * 0.5, r * 0.95, 0, 0);
      ctx.fill();
      ctx.restore();
      const g = ctx.createRadialGradient(r * 0.1, -r * 0.25, r * 0.1, 0, 0, r * 1.15);
      g.addColorStop(0, '#fff7b0');
      g.addColorStop(0.5, isRainbow ? rb() : '#fb923c');
      g.addColorStop(1, '#ea580c');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.06, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      drawExpressiveEye(ctx, r * 0.5, -r * 0.14, r * 0.26, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.92, r * 0.18, r * 0.26, mouth, '#7c2d12');
      return true;
    }

    case 'puffer_hero': {
      ctx.fillStyle = '#f59e0b';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + t * 0.4;
        const sp = r * (1.16 + mouth * 0.16);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.15) * r * 0.85, Math.sin(a - 0.15) * r * 0.85);
        ctx.lineTo(Math.cos(a) * sp, Math.sin(a) * sp);
        ctx.lineTo(Math.cos(a + 0.15) * r * 0.85, Math.sin(a + 0.15) * r * 0.85);
        ctx.closePath();
        ctx.fill();
      }
      const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
      g.addColorStop(0, '#fffce0');
      g.addColorStop(0.55, isRainbow ? rb() : '#facc15');
      g.addColorStop(1, '#ea580c');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(0, r * 0.26, r * 0.68, 0, Math.PI);
      ctx.fill();
      drawExpressiveEye(ctx, r * 0.38, -r * 0.16, r * 0.26, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.78, r * 0.18, r * 0.28, mouth, '#7c2d12');
      return true;
    }

    case 'turtle_hero': {
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.ellipse(r * 0.34, r * 0.6, r * 0.46, r * 0.2, 0.45 + wag, 0, Math.PI * 2);
      ctx.ellipse(-r * 0.48, r * 0.52, r * 0.36, r * 0.16, -0.4 - wag, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r * 0.98, 0, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
      const sG = ctx.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.1, 0, -r * 0.05, r * 0.95);
      sG.addColorStop(0, '#86efac');
      sG.addColorStop(0.6, isRainbow ? rb() : '#16a34a');
      sG.addColorStop(1, '#14532d');
      ctx.fillStyle = sG;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.05, r * 0.92, r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.05, r * 0.54, r * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
      drawExpressiveEye(ctx, r * 1.08, -r * 0.1, r * 0.19, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 1.18, r * 0.14, r * 0.22, mouth, '#14532d');
      return true;
    }

    // --- REALM 2: LIVING ROOM CHAOS ---
    case 'dust_bunny': {
      // Fluffy fuzzy grey-lavender dust bunny with floppy ears & giant googly eyes!
      ctx.fillStyle = isRainbow ? rb() : '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(-r * 0.32, -r * 0.92 + wag * r * 0.3, r * 0.22, r * 0.52, -0.25, 0, Math.PI * 2);
      ctx.ellipse(r * 0.26, -r * 0.94 - wag * r * 0.3, r * 0.22, r * 0.52, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f9a8d4';
      ctx.beginPath();
      ctx.ellipse(-r * 0.32, -r * 0.92, r * 0.1, r * 0.32, -0.25, 0, Math.PI * 2);
      ctx.ellipse(r * 0.26, -r * 0.94, r * 0.1, r * 0.32, 0.25, 0, Math.PI * 2);
      ctx.fill();
      const puffs = [[-0.55, 0.1, 0.55], [0.55, 0.1, 0.55], [0, -0.35, 0.62], [0, 0.22, 0.66], [-0.35, -0.35, 0.48], [0.38, -0.32, 0.48]];
      ctx.fillStyle = isRainbow ? rb(60) : '#e2e8f0';
      for (const [px, py, pr] of puffs) {
        ctx.beginPath();
        ctx.arc(px * r, py * r, pr * r, 0, Math.PI * 2);
        ctx.fill();
      }
      drawExpressiveEye(ctx, r * 0.02, -r * 0.1, r * 0.29, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.52, -r * 0.1, r * 0.26, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.36, r * 0.34, r * 0.28, mouth, '#be185d');
      return true;
    }

    case 'toy_duck': {
      // Glossy squeaky yellow rubber ducky!
      const g = ctx.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.1, 0, 0, r * 1.25);
      g.addColorStop(0, '#fef9c3');
      g.addColorStop(0.55, isRainbow ? rb() : '#facc15');
      g.addColorStop(1, '#ca8a04');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(-r * 0.1, r * 0.24, r * 1.05, r * 0.66, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cute upturned tail
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, r * 0.15);
      ctx.lineTo(-r * 1.32, -r * 0.35);
      ctx.lineTo(-r * 0.65, -r * 0.1);
      ctx.closePath();
      ctx.fill();
      // Round head
      ctx.beginPath();
      ctx.arc(r * 0.46, -r * 0.38, r * 0.58, 0, Math.PI * 2);
      ctx.fill();
      // Bright orange bill that opens to chomp!
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.ellipse(r * 1.05, -r * 0.28 - mouth * r * 0.14, r * 0.38, r * 0.16, -0.15 - mouth * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(r * 1.02, -r * 0.14 + mouth * r * 0.18, r * 0.34, r * 0.14, 0.15 + mouth * 0.35, 0, Math.PI * 2);
      ctx.fill();
      // Wing
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-r * 0.16, r * 0.22, r * 0.48, r * 0.26, -0.1 + wag * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawExpressiveEye(ctx, r * 0.56, -r * 0.5, r * 0.24, '#0f172a', eyeInfo);
      return true;
    }

    case 'robo_vac':
    case 'mega_vac_bot': {
      // Hilarious Chomping Robot Vacuum (and armored Super Vacuum Mech)!
      const isMech = shape === 'mega_vac_bot';
      // Spinning yellow side sweeper brushes!
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(r * 0.72, side * r * 0.65);
        ctx.rotate(t * 11 * side);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3.2;
        for (let b = 0; b < 3; b++) {
          const a = (b * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (isMech) {
        // Armored mech vacuum cannon arms!
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.roundRect(-r * 0.6, -r * 1.18, r * 1.15, r * 0.36, 8);
        ctx.roundRect(-r * 0.6, r * 0.82, r * 1.15, r * 0.36, 8);
        ctx.fill();
      }
      // Glossy metallic disc chassis!
      const discG = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 1.15);
      discG.addColorStop(0, '#94a3b8');
      discG.addColorStop(0.55, isRainbow ? rb() : isMech ? '#4f46e5' : '#334155');
      discG.addColorStop(1, '#0f172a');
      ctx.fillStyle = discG;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.12, r * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
      // Glowing neon cyan LED status ring!
      ctx.strokeStyle = isMech ? '#ff52d9' : '#38f8ff';
      ctx.lineWidth = Math.max(3.5, r * 0.12);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.82, r * 0.66, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Suction vortex mouth on front bumper!
      drawCuteMouth(ctx, r * 0.94, r * 0.16, r * 0.34, mouth, '#0284c7', true);
      drawExpressiveEye(ctx, r * 0.22, -r * 0.16, r * 0.24, '#38f8ff', eyeInfo);
      drawExpressiveEye(ctx, r * 0.62, -r * 0.14, r * 0.22, '#38f8ff', eyeInfo);
      return true;
    }

    case 'turbo_toaster': {
      // Pixar-Glossy Chrome Retro Toaster popping twin golden buttered toast slices with cheerful sparkles!
      const toastPop = r * (0.28 + mouth * 0.36 + Math.abs(Math.sin(t * 7)) * 0.18);
      for (const tx of [-0.26, 0.24]) {
        ctx.save();
        ctx.translate(tx * r, -r * 0.56 - toastPop);
        ctx.rotate(tx * 0.18);
        ctx.fillStyle = '#b45309'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = Math.max(2, r * 0.06);
        ctx.beginPath(); ctx.roundRect(-r * 0.34, -r * 0.42, r * 0.68, r * 0.68, [14, 14, 6, 6]); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath(); ctx.roundRect(-r * 0.26, -r * 0.34, r * 0.52, r * 0.54, 8); ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.roundRect(-r * 0.14, -r * 0.16, r * 0.28, r * 0.22, 5); ctx.fill();
        ctx.restore();
      }
      const g = ctx.createLinearGradient(-r, -r * 0.72, r, r * 0.72);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.28, isRainbow ? rb() : '#e2e8f0');
      g.addColorStop(0.55, '#94a3b8');
      g.addColorStop(0.85, '#475569');
      g.addColorStop(1, '#1e293b');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2.6, r * 0.08);
      ctx.beginPath();
      ctx.roundRect(-r * 0.98, -r * 0.66, r * 1.96, r * 1.38, r * 0.38);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.beginPath(); ctx.roundRect(-r * 0.82, -r * 0.5, r * 1.64, r * 0.2, 8); ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.roundRect(-r * 0.88, r * 0.48, r * 1.76, r * 0.16, 6); ctx.fill();
      ctx.fillStyle = '#ef4444'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-r * 1.18, -r * 0.1 + toastPop * 0.3, r * 0.28, r * 0.22, 6);
      ctx.fill(); ctx.stroke();
      drawExpressiveEye(ctx, r * 0.14, -r * 0.1, r * 0.25, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.58, -r * 0.1, r * 0.23, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.44, r * 0.34, r * 0.32, mouth, '#7c2d12');
      return true;
    }

    case 'couch_monster': {
      // Hilarious wide-mouthed purple sofa chomper!
      const g = ctx.createLinearGradient(0, -r, 0, r);
      g.addColorStop(0, isRainbow ? rb() : '#c084fc');
      g.addColorStop(1, '#6b21a8');
      ctx.fillStyle = g;
      // Backrest
      ctx.beginPath();
      ctx.roundRect(-r * 1.08, -r * 0.88, r * 2.16, r * 1.05, r * 0.32);
      ctx.fill();
      // Seat cushion + chomping jaw gap
      ctx.fillStyle = '#3b0764';
      ctx.beginPath();
      ctx.roundRect(-r * 0.92, -r * 0.08, r * 1.84, r * (0.42 + mouth * 0.42), 10);
      ctx.fill();
      // Cushion teeth!
      ctx.fillStyle = '#fef08a';
      for (let tIdx = -2; tIdx <= 2; tIdx++) {
        ctx.beginPath();
        ctx.arc(tIdx * r * 0.34, r * 0.04, r * 0.13, 0, Math.PI * 2);
        ctx.fill();
      }
      // Armrests
      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.roundRect(-r * 1.24, -r * 0.24, r * 0.36, r * 1.02, 14);
      ctx.roundRect(r * 0.88, -r * 0.24, r * 0.36, r * 1.02, 14);
      ctx.fill();
      drawExpressiveEye(ctx, -r * 0.24, -r * 0.42, r * 0.25, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.36, -r * 0.42, r * 0.25, '#0f172a', eyeInfo);
      return true;
    }

    // --- REALM 3: ICE RINK HOCKEY & SNOW-TO-MOUNTAIN ---
    case 'snowflake': {
      ctx.save();
      ctx.rotate(t * 1.2);
      ctx.strokeStyle = isRainbow ? rb() : '#e0f7ff';
      ctx.lineWidth = Math.max(4, r * 0.17);
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1);
        ctx.stroke();
        // Side crystal prongs
        const mx = Math.cos(a) * r * 0.65;
        const my = Math.sin(a) * r * 0.65;
        ctx.lineWidth = Math.max(2.5, r * 0.1);
        ctx.beginPath();
        ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(a + 0.7) * r * 0.35, my + Math.sin(a + 0.7) * r * 0.35);
        ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(a - 0.7) * r * 0.35, my + Math.sin(a - 0.7) * r * 0.35);
        ctx.stroke();
        ctx.lineWidth = Math.max(4, r * 0.17);
      }
      ctx.restore();
      const cG = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 0.65);
      cG.addColorStop(0, '#ffffff');
      cG.addColorStop(1, '#38bdf8');
      ctx.fillStyle = cG;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
      ctx.fill();
      drawExpressiveEye(ctx, -r * 0.18, -r * 0.08, r * 0.2, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.24, -r * 0.08, r * 0.2, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.06, r * 0.24, r * 0.2, mouth, '#0369a1');
      return true;
    }

    case 'hockey_puck': {
      // Glossy 3D vulcanized black Turbo Hockey Puck with ice-spray & googly eyes!
      // Lower cylinder thickness
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.26, r * 1.15, r * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-r * 1.15, -r * 0.16, r * 2.3, r * 0.44);
      // Neon speed stripe around rubber rim!
      ctx.strokeStyle = isRainbow ? rb() : '#38f8ff';
      ctx.lineWidth = Math.max(3, r * 0.12);
      ctx.beginPath();
      ctx.ellipse(0, r * 0.12, r * 1.14, r * 0.54, 0, 0.1, Math.PI - 0.1);
      ctx.stroke();
      // Top glossy bevel disc!
      const topG = ctx.createRadialGradient(-r * 0.3, -r * 0.32, r * 0.1, 0, -r * 0.16, r * 1.15);
      topG.addColorStop(0, '#475569');
      topG.addColorStop(0.55, '#1e293b');
      topG.addColorStop(1, '#020617');
      ctx.fillStyle = topG;
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.16, r * 1.15, r * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Giant goofy googly eyes + hilarious wide chomping grin!
      drawExpressiveEye(ctx, r * 0.02, -r * 0.38, r * 0.3, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.54, -r * 0.34, r * 0.28, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.65, r * 0.2, r * 0.36, mouth, '#ef4444', true);
      return true;
    }

    case 'zamboni': {
      // Iconic Giggling Blue & White Zamboni Ice Resurfacer!
      // Flashing golden roof beacon
      ctx.fillStyle = Math.floor(t * 10) % 2 === 0 ? '#fde047' : '#f97316';
      ctx.beginPath();
      ctx.arc(-r * 0.3, -r * 0.92, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      // Main boxy resurfacer body
      const zG = ctx.createLinearGradient(0, -r * 0.8, 0, r * 0.7);
      zG.addColorStop(0, '#f8fafc');
      zG.addColorStop(0.5, isRainbow ? rb() : '#38bdf8');
      zG.addColorStop(1, '#0369a1');
      ctx.fillStyle = zG;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-r * 1.15, -r * 0.72, r * 2.25, r * 1.24, 14);
      ctx.fill();
      ctx.stroke();
      // Red racing stripe
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-r * 1.12, -r * 0.05, r * 2.2, r * 0.22);
      // Wheels
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-r * 0.66, r * 0.62, r * 0.32, 0, Math.PI * 2);
      ctx.arc(r * 0.62, r * 0.62, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(-r * 0.66, r * 0.62, r * 0.13, 0, Math.PI * 2);
      ctx.arc(r * 0.62, r * 0.62, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      drawExpressiveEye(ctx, r * 0.34, -r * 0.34, r * 0.24, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.76, -r * 0.34, r * 0.22, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.86, r * 0.26, r * 0.3, mouth, '#7f1d1d', true);
      return true;
    }

    case 'hockey_arena': {
      // Walking Giant Hockey Stadium Dome with glowing scoreboard!
      const dG = ctx.createLinearGradient(0, -r * 1.05, 0, r * 0.5);
      dG.addColorStop(0, '#e2e8f0');
      dG.addColorStop(0.55, isRainbow ? rb() : '#38bdf8');
      dG.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = dG;
      ctx.beginPath();
      ctx.arc(0, r * 0.25, r * 1.16, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      // Stadium walls + glowing windows
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-r * 1.18, r * 0.15, r * 2.36, r * 0.62, 10);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      for (let w = -3; w <= 3; w++) {
        ctx.fillRect(w * r * 0.3 - r * 0.08, r * 0.3, r * 0.16, r * 0.22);
      }
      // Roof pennants
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.9); ctx.lineTo(r * 0.36, -r * 1.18); ctx.lineTo(0, -r * 1.12); ctx.closePath();
      ctx.fill();
      drawExpressiveEye(ctx, -r * 0.26, -r * 0.24, r * 0.24, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.3, -r * 0.24, r * 0.24, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.05, r * 0.08, r * 0.3, mouth, '#ef4444');
      return true;
    }

    case 'giant_snowball': {
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.08);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.65, '#e0f2fe');
      g.addColorStop(1, '#7dd3fc');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.02, 0, Math.PI * 2);
      ctx.fill();
      // Cozy red scarf fluttering!
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = Math.max(5, r * 0.22);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, r * 0.45);
      ctx.quadraticCurveTo(0, r * 0.68, r * 0.72, r * 0.45);
      ctx.stroke();
      // Carrot nose!
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(r * 0.44, -r * 0.02);
      ctx.lineTo(r * 1.12, r * 0.08);
      ctx.lineTo(r * 0.44, r * 0.2);
      ctx.closePath();
      ctx.fill();
      drawExpressiveEye(ctx, r * 0.1, -r * 0.24, r * 0.23, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.56, -r * 0.22, r * 0.21, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.38, r * 0.34, r * 0.26, mouth, '#0369a1');
      return true;
    }

    case 'glacier_mountain': {
      // Colossal Walking Snow-Capped Alpine Mountain!
      const mG = ctx.createLinearGradient(0, -r * 1.25, 0, r * 0.9);
      mG.addColorStop(0, '#ffffff');
      mG.addColorStop(0.42, '#bae6fd');
      mG.addColorStop(0.62, isRainbow ? rb() : '#475569');
      mG.addColorStop(1, '#1e293b');
      ctx.fillStyle = mG;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.26);
      ctx.lineTo(r * 1.24, r * 0.88);
      ctx.lineTo(-r * 1.24, r * 0.88);
      ctx.closePath();
      ctx.fill();
      // Jagged white snowcap!
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.26);
      ctx.lineTo(r * 0.54, -r * 0.32);
      ctx.lineTo(r * 0.22, -r * 0.48);
      ctx.lineTo(0, -r * 0.24);
      ctx.lineTo(-r * 0.25, -r * 0.46);
      ctx.lineTo(-r * 0.54, -r * 0.32);
      ctx.closePath();
      ctx.fill();
      drawExpressiveEye(ctx, -r * 0.22, r * 0.12, r * 0.24, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.34, r * 0.12, r * 0.24, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.12, r * 0.52, r * 0.32, mouth, '#0c4a6e');
      return true;
    }

    // --- REALM 4: TINY BIKE TO FIRETRUCK-GARBAGE-TRUCK MASHUP & SEMI ---
    case 'tricycle':
    case 'bmx_bike': {
      const isTrike = shape === 'tricycle';
      // Spinning spoked wheels!
      const wheelR = isTrike ? r * 0.42 : r * 0.48;
      for (const wx of [-r * 0.68, r * 0.68]) {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = Math.max(4, r * 0.16);
        ctx.beginPath();
        ctx.arc(wx, r * 0.42, wheelR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.save();
        ctx.translate(wx, r * 0.42);
        ctx.rotate(t * 10);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        for (let sp = 0; sp < 4; sp++) {
          const a = (sp * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(-Math.cos(a) * wheelR * 0.85, -Math.sin(a) * wheelR * 0.85);
          ctx.lineTo(Math.cos(a) * wheelR * 0.85, Math.sin(a) * wheelR * 0.85);
          ctx.stroke();
        }
        ctx.restore();
      }
      // Vibrant bike frame!
      ctx.strokeStyle = isRainbow ? rb() : isTrike ? '#ef4444' : '#06b6d4';
      ctx.lineWidth = Math.max(5, r * 0.18);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.68, r * 0.42);
      ctx.lineTo(-r * 0.08, -r * 0.34);
      ctx.lineTo(r * 0.52, -r * 0.45);
      ctx.lineTo(r * 0.68, r * 0.42);
      ctx.moveTo(-r * 0.08, -r * 0.34);
      ctx.lineTo(r * 0.08, r * 0.38);
      ctx.stroke();
      // Handlebars + cheerful front headlight face!
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(r * 0.56, -r * 0.52, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      drawExpressiveEye(ctx, r * 0.62, -r * 0.56, r * 0.22, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.72, -r * 0.24, r * 0.24, mouth, '#991b1b');
      return true;
    }

    case 'race_kart': {
      // Striped Turbo Go-Kart with exhaust flame!
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-r * 1.15, r * 0.1);
      ctx.lineTo(-r * (1.7 + Math.sin(t * 28) * 0.25), r * 0.24);
      ctx.lineTo(-r * 1.15, r * 0.38);
      ctx.closePath();
      ctx.fill();
      const kG = ctx.createLinearGradient(0, -r * 0.5, 0, r * 0.5);
      kG.addColorStop(0, isRainbow ? rb() : '#ff595e');
      kG.addColorStop(1, '#b91c1c');
      ctx.fillStyle = kG;
      ctx.beginPath();
      ctx.moveTo(r * 1.28, r * 0.32);
      ctx.lineTo(r * 0.85, -r * 0.24);
      ctx.lineTo(-r * 0.95, -r * 0.42);
      ctx.lineTo(-r * 1.18, r * 0.42);
      ctx.closePath();
      ctx.fill();
      // Racing stripe & spoiler
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-r * 0.85, -r * 0.02, r * 1.85, r * 0.16);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-r * 0.68, r * 0.48, r * 0.36, 0, Math.PI * 2);
      ctx.arc(r * 0.7, r * 0.48, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      drawExpressiveEye(ctx, r * 0.26, -r * 0.38, r * 0.25, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.95, r * 0.14, r * 0.28, mouth, '#7f1d1d');
      return true;
    }

    case 'garbage_truck':
    case 'fire_garbage_mashup':
    case 'mega_semi_trailer': {
      // BOAZ'S FAVORITES: Garbage Truck, Firetruck-Garbage-Truck Mashup, and 18-Wheeler Mega Semi!!
      const isMashup = shape === 'fire_garbage_mashup';
      const isSemi = shape === 'mega_semi_trailer';

      // Back compactor / trailer body!
      const backG = ctx.createLinearGradient(-r * 1.3, -r * 0.8, 0, r * 0.5);
      if (isSemi) {
        backG.addColorStop(0, '#38f8ff');
        backG.addColorStop(0.5, isRainbow ? rb() : '#a855f7');
        backG.addColorStop(1, '#ec4899');
      } else {
        backG.addColorStop(0, '#4ade80');
        backG.addColorStop(0.6, '#16a34a');
        backG.addColorStop(1, '#14532d');
      }
      ctx.fillStyle = backG;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-r * 1.38, -r * 0.78, r * 1.56, r * 1.24, 10);
      ctx.fill();
      ctx.stroke();

      // Rear chomping garbage jaws on garbage truck & mashup!
      if (!isSemi) {
        ctx.fillStyle = '#052e16';
        ctx.beginPath();
        ctx.roundRect(-r * 1.32, -r * 0.48, r * 0.44, r * (0.48 + mouth * 0.32), 6);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        for (let z = 0; z < 3; z++) {
          ctx.beginPath();
          ctx.arc(-r * 1.1, -r * 0.38 + z * r * 0.22, r * 0.08, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Rainbow star emblem on 18-wheeler trailer!
        drawStarShape(ctx, -r * 0.62, -r * 0.16, r * 0.36, '#fde047');
      }

      // Firetruck Ladder + Flashing Siren on the Mashup!
      if (isMashup) {
        ctx.save();
        ctx.translate(-r * 0.3, -r * 0.78);
        ctx.rotate(-0.22 + Math.sin(t * 5) * 0.06);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 4;
        ctx.strokeRect(-r * 0.85, -r * 0.24, r * 1.5, r * 0.24);
        for (let rung = -3; rung <= 2; rung++) {
          ctx.beginPath();
          ctx.moveTo(rung * r * 0.24, -r * 0.24);
          ctx.lineTo(rung * r * 0.24, 0);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Front Truck Cab (Crimson Firetruck on Mashup, Gleaming Red-Gold on Semi, Lime on Garbage!)
      const cabG = ctx.createLinearGradient(0, -r * 0.7, 0, r * 0.5);
      if (isMashup) {
        cabG.addColorStop(0, '#ff4d6d');
        cabG.addColorStop(1, '#b91c1c');
      } else if (isSemi) {
        cabG.addColorStop(0, '#f59e0b');
        cabG.addColorStop(1, '#b91c1c');
      } else {
        cabG.addColorStop(0, '#86efac');
        cabG.addColorStop(1, '#15803d');
      }
      ctx.fillStyle = cabG;
      ctx.beginPath();
      ctx.roundRect(r * 0.16, -r * 0.64, r * 1.05, r * 1.1, [12, 22, 8, 8]);
      ctx.fill();
      ctx.stroke();

      // Flashing red/blue siren beacon on Mashup or chrome stacks on Semi!
      if (isMashup) {
        ctx.fillStyle = Math.floor(t * 12) % 2 === 0 ? '#38f8ff' : '#ef4444';
        ctx.beginPath();
        ctx.arc(r * 0.62, -r * 0.78, r * 0.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (isSemi) {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(r * 0.18, -r * 1.14, r * 0.16, r * 0.54);
      }

      // Windshield + Expressive Eyes + Grille Chomp Mouth!
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.roundRect(r * 0.36, -r * 0.52, r * 0.74, r * 0.44, 8);
      ctx.fill();
      drawExpressiveEye(ctx, r * 0.54, -r * 0.3, r * 0.2, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.9, -r * 0.3, r * 0.19, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.94, r * 0.2, r * 0.32, mouth, '#450a0a', true);

      // Big monster/truck wheels!
      const wheels = isSemi ? [-r * 1.05, -r * 0.5, r * 0.76] : [-r * 0.85, r * 0.72];
      for (const wx of wheels) {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(wx, r * 0.56, r * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(wx, r * 0.56, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
      return true;
    }

    // --- REALM 5: FOOD FRENZY & GIANT KITCHEN CARNIVAL ---
    case 'popcorn_kernel': {
      const puffs = [[-0.45, -0.35, 0.52], [0.45, -0.32, 0.52], [0, -0.52, 0.55], [-0.48, 0.28, 0.5], [0.48, 0.28, 0.5], [0, 0.34, 0.54]];
      for (const [px, py, pr] of puffs) {
        const g = ctx.createRadialGradient(px * r, py * r, 2, px * r, py * r, pr * r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.65, '#fef08a');
        g.addColorStop(1, '#f59e0b');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px * r, py * r, pr * r, 0, Math.PI * 2);
        ctx.fill();
      }
      drawExpressiveEye(ctx, -r * 0.16, -r * 0.08, r * 0.24, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.32, -r * 0.08, r * 0.24, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.12, r * 0.32, r * 0.25, mouth, '#92400e');
      return true;
    }

    case 'sushi_roll': {
      // Cute Ninja Sushi Roll with headband!
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-r * 0.96, -r * 0.82, r * 1.92, r * 1.64, r * 0.42);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.1, r * 0.78, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      // Salmon & avocado core!
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(-r * 0.14, -r * 0.12, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(r * 0.22, -r * 0.04, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      // Ninja red headband ribbon!
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = Math.max(5, r * 0.2);
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, -r * 0.45);
      ctx.lineTo(r * 0.95, -r * 0.45);
      ctx.stroke();
      drawExpressiveEye(ctx, -r * 0.22, r * 0.16, r * 0.23, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.32, r * 0.16, r * 0.23, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.1, r * 0.54, r * 0.24, mouth, '#ef4444');
      return true;
    }

    case 'pizza_wheel': {
      // Spinning Golden Pepperoni Pizza!
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      ctx.fill();
      // Pepperonis!
      ctx.fillStyle = '#dc2626';
      const peps = [[-0.45, -0.35], [0.46, -0.38], [-0.42, 0.42], [0.42, 0.42], [0, -0.58]];
      for (const [px, py] of peps) {
        ctx.beginPath();
        ctx.arc(px * r, py * r, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
      drawExpressiveEye(ctx, -r * 0.2, -r * 0.08, r * 0.24, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.28, -r * 0.08, r * 0.24, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.08, r * 0.36, r * 0.3, mouth, '#991b1b');
      return true;
    }

    case 'birthday_cake': {
      // 3-Tier Frosted Party Cake with flickering glowing candles!
      ctx.fillStyle = '#fb7185';
      ctx.beginPath(); ctx.roundRect(-r * 1.08, r * 0.15, r * 2.16, r * 0.72, 12); ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.roundRect(-r * 0.82, -r * 0.42, r * 1.64, r * 0.62, 10); ctx.fill();
      ctx.fillStyle = '#38f8ff';
      ctx.beginPath(); ctx.roundRect(-r * 0.56, -r * 0.88, r * 1.12, r * 0.52, 10); ctx.fill();
      // Candles & flickering flames!
      for (const cx of [-r * 0.3, 0, r * 0.3]) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - r * 0.06, -r * 1.24, r * 0.12, r * 0.38);
        ctx.fillStyle = Math.sin(t * 20 + cx) > 0 ? '#fde047' : '#f97316';
        ctx.beginPath();
        ctx.ellipse(cx, -r * 1.36, r * 0.09, r * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      drawExpressiveEye(ctx, -r * 0.22, -r * 0.12, r * 0.22, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.28, -r * 0.12, r * 0.22, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.06, r * 0.42, r * 0.3, mouth, '#9d174d');
      return true;
    }

    case 'banana_blimp': {
      // Unmistakable Hilarious Curved Yellow Banana Blimp with red cabin gondola & tail fins!
      // Red tail fins at rear
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.beginPath();
      ctx.moveTo(-r * 0.82, -r * 0.25); ctx.lineTo(-r * 1.24, -r * 0.84); ctx.lineTo(-r * 0.48, -r * 0.42); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.82, r * 0.22); ctx.lineTo(-r * 1.18, r * 0.72); ctx.lineTo(-r * 0.42, r * 0.36); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Hanging airship gondola cabin underneath!
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-r * 0.24, r * 0.45); ctx.lineTo(-r * 0.24, r * 0.74); ctx.moveTo(r * 0.24, r * 0.45); ctx.lineTo(r * 0.24, r * 0.74); ctx.stroke();
      ctx.fillStyle = '#ef4444'; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.beginPath(); ctx.roundRect(-r * 0.42, r * 0.68, r * 0.84, r * 0.34, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(-r * 0.24, r * 0.76, r * 0.2, r * 0.16);
      ctx.fillRect(r * 0.06, r * 0.76, r * 0.2, r * 0.16);
      // Unmistakable curved crescent bright-yellow Banana hull!
      const bG = ctx.createLinearGradient(0, -r * 0.9, 0, r * 0.75);
      bG.addColorStop(0, '#fef9c3');
      bG.addColorStop(0.5, isRainbow ? rb() : '#facc15');
      bG.addColorStop(1, '#ca8a04');
      ctx.fillStyle = bG;
      ctx.strokeStyle = '#854d0e';
      ctx.lineWidth = Math.max(2.6, r * 0.09);
      ctx.beginPath();
      ctx.moveTo(-r * 1.24, -r * 0.62);
      ctx.bezierCurveTo(-r * 0.55, -r * 0.12, r * 0.45, -r * 0.14, r * 1.22, -r * 0.52);
      ctx.bezierCurveTo(r * 1.38, r * 0.08, r * 0.78, r * 0.76, -r * 0.08, r * 0.68);
      ctx.bezierCurveTo(-r * 0.88, r * 0.62, -r * 1.38, r * 0.02, -r * 1.24, -r * 0.62);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Brown banana stem tips on both ends!
      ctx.fillStyle = '#78350f';
      ctx.beginPath(); ctx.roundRect(-r * 1.34, -r * 0.76, r * 0.22, r * 0.24, 4); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 1.22, -r * 0.52, r * 0.11, 0, Math.PI * 2); ctx.fill();
      drawExpressiveEye(ctx, r * 0.22, r * 0.12, r * 0.24, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.68, r * 0.08, r * 0.22, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.52, r * 0.42, r * 0.24, mouth, '#78350f');
      return true;
    }

    // --- REALM 6: VATICAN TO RUSSIA WORLD MAP COUNTRIES ---
    case 'vatican_city': {
      // Adorable tiny Vatican City dome sitting on yellow-and-white country island!
      // Yellow & white Vatican map base!
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, r * 0.32, r * 0.85, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(r * 0.3, r * 0.32, r * 0.78, r * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Iconic St. Peter's Golden Dome!
      const dG = ctx.createRadialGradient(-r * 0.15, -r * 0.45, 4, 0, -r * 0.2, r * 0.85);
      dG.addColorStop(0, '#fffce0');
      dG.addColorStop(0.55, '#fbbf24');
      dG.addColorStop(1, '#b45309');
      ctx.fillStyle = dG;
      ctx.beginPath();
      ctx.arc(0, r * 0.08, r * 0.76, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, -r * 0.78, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      // Colonnade facade
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(-r * 0.72, r * 0.05, r * 1.44, r * 0.38);
      drawExpressiveEye(ctx, -r * 0.22, -r * 0.2, r * 0.22, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.26, -r * 0.2, r * 0.22, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.04, r * 0.26, r * 0.26, mouth, '#92400e');
      return true;
    }

    case 'italy_boot': {
      // Hilarious Kicking Green-White-Red Italy Boot!
      ctx.save();
      ctx.rotate(Math.sin(t * 7) * 0.16);
      const bG = ctx.createLinearGradient(-r, -r, r, r);
      bG.addColorStop(0, '#22c55e');
      bG.addColorStop(0.5, '#ffffff');
      bG.addColorStop(1, '#ef4444');
      ctx.fillStyle = bG;
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, -r * 1.05);
      ctx.lineTo(r * 0.18, -r * 1.05);
      ctx.lineTo(r * 0.42, r * 0.28);
      ctx.lineTo(r * 1.18, r * 0.52);
      ctx.quadraticCurveTo(r * 1.25, r * 0.96, r * 0.65, r * 0.98);
      ctx.lineTo(-r * 0.35, r * 0.84);
      ctx.lineTo(-r * 0.55, -r * 1.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawExpressiveEye(ctx, -r * 0.22, -r * 0.42, r * 0.22, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.18, -r * 0.42, r * 0.22, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.14, r * 0.08, r * 0.26, mouth, '#991b1b');
      ctx.restore();
      return true;
    }

    case 'mega_island_continent': {
      // Sunny golden-emerald bouncing Continent Island!
      const cG = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r * 1.25);
      cG.addColorStop(0, '#fde047');
      cG.addColorStop(0.55, '#f97316');
      cG.addColorStop(1, '#16a34a');
      ctx.fillStyle = cG;
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-r * 1.12, r * 0.18);
      ctx.bezierCurveTo(-r * 1.05, -r * 0.78, -r * 0.15, -r * 0.96, r * 0.52, -r * 0.72);
      ctx.bezierCurveTo(r * 1.24, -r * 0.45, r * 1.18, r * 0.55, r * 0.55, r * 0.85);
      ctx.bezierCurveTo(-r * 0.15, r * 0.65, -r * 0.78, r * 0.95, -r * 1.12, r * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawExpressiveEye(ctx, r * 0.1, -r * 0.18, r * 0.25, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.56, -r * 0.16, r * 0.23, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.42, r * 0.28, r * 0.3, mouth, '#7c2d12');
      return true;
    }

    case 'giant_russia': {
      // Colossal Transcontinental Russia with colorful painted Onion Domes!!
      const rG = ctx.createLinearGradient(0, -r * 0.5, 0, r * 0.85);
      rG.addColorStop(0, '#ffffff');
      rG.addColorStop(0.45, '#3b82f6');
      rG.addColorStop(1, '#dc2626');
      ctx.fillStyle = rG;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 1.38, r * 0.32);
      ctx.bezierCurveTo(-r * 1.25, -r * 0.48, -r * 0.4, -r * 0.55, r * 0.25, -r * 0.52);
      ctx.bezierCurveTo(r * 0.95, -r * 0.48, r * 1.42, -r * 0.15, r * 1.32, r * 0.45);
      ctx.bezierCurveTo(r * 0.6, r * 0.85, -r * 0.65, r * 0.85, -r * 1.38, r * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Colorful whimsical onion domes along the top!
      const domes = [[-0.65, '#ef4444', 0.34], [0, '#fde047', 0.44], [0.65, '#22c55e', 0.34]];
      for (const [dx, col, dh] of domes) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(dx * r, -r * (0.48 + dh * 1.7));
        ctx.bezierCurveTo((dx + 0.3) * r, -r * (0.48 + dh), (dx + 0.28) * r, -r * 0.42, dx * r, -r * 0.42);
        ctx.bezierCurveTo((dx - 0.28) * r, -r * 0.42, (dx - 0.3) * r, -r * (0.48 + dh), dx * r, -r * (0.48 + dh * 1.7));
        ctx.fill();
      }
      drawExpressiveEye(ctx, -r * 0.22, r * 0.04, r * 0.25, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.36, r * 0.04, r * 0.25, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.12, r * 0.46, r * 0.34, mouth, '#7f1d1d', true);
      return true;
    }

    // --- REALM 7: SKY BREACH & CLOUD KINGDOM ---
    case 'puff_cloud': {
      // Painterly sunset-kissed fluffy storybook cloud hero!
      const puffs = [[-0.68, 0.14, 0.54], [0.68, 0.14, 0.54], [-0.28, -0.32, 0.62], [0.32, -0.28, 0.6], [0, 0.18, 0.64]];
      ctx.fillStyle = 'rgba(157, 78, 128, 0.28)';
      for (const [px, py, pr] of puffs) {
        ctx.beginPath(); ctx.arc(px * r, (py + 0.09) * r, pr * r, 0, Math.PI * 2); ctx.fill();
      }
      const cg = ctx.createLinearGradient(0, -r * 0.9, 0, r * 0.8);
      cg.addColorStop(0, '#fffef7');
      cg.addColorStop(0.55, '#ffedd5');
      cg.addColorStop(1, '#fbcfe8');
      ctx.fillStyle = cg;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = Math.max(2.4, r * 0.08);
      for (const [px, py, pr] of puffs) {
        ctx.beginPath(); ctx.arc(px * r, py * r, pr * r, 0, Math.PI * 2); ctx.stroke();
      }
      for (const [px, py, pr] of puffs) {
        ctx.beginPath(); ctx.arc(px * r, py * r, pr * r, 0, Math.PI * 2); ctx.fill();
      }
      // Rosy storybook cheeks
      ctx.fillStyle = 'rgba(251, 113, 133, 0.48)';
      ctx.beginPath(); ctx.arc(-r * 0.44, r * 0.16, r * 0.14, 0, Math.PI * 2); ctx.arc(r * 0.52, r * 0.16, r * 0.14, 0, Math.PI * 2); ctx.fill();
      drawExpressiveEye(ctx, -r * 0.22, -r * 0.08, r * 0.24, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.32, -r * 0.08, r * 0.24, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.06, r * 0.32, r * 0.26, mouth, '#0284c7');
      return true;
    }

    case 'rainbow_blimp': {
      // Unmistakable Striped Rainbow Airship Blimp with tail fins & wicker gondola!
      ctx.fillStyle = '#a855f7'; ctx.strokeStyle = '#4c1d95'; ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.beginPath(); ctx.moveTo(-r * 0.78, -r * 0.28); ctx.lineTo(-r * 1.28, -r * 0.88); ctx.lineTo(-r * 0.42, -r * 0.45); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.78, r * 0.28); ctx.lineTo(-r * 1.24, r * 0.82); ctx.lineTo(-r * 0.42, r * 0.45); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Hanging wicker gondola basket
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-r * 0.24, r * 0.56); ctx.lineTo(-r * 0.24, r * 0.82); ctx.moveTo(r * 0.24, r * 0.56); ctx.lineTo(r * 0.24, r * 0.82); ctx.stroke();
      ctx.fillStyle = '#f59e0b'; ctx.strokeStyle = '#78350f';
      ctx.beginPath(); ctx.roundRect(-r * 0.38, r * 0.78, r * 0.76, r * 0.34, 7); ctx.fill(); ctx.stroke();
      // Striped rainbow dirigible hull!
      ctx.save();
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.24, r * 0.72, 0, 0, Math.PI * 2); ctx.clip();
      const stripes = ['#ef4444', '#fb923c', '#facc15', '#22c55e', '#38bdf8', '#a855f7'];
      const sh = (r * 1.48) / stripes.length;
      stripes.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(-r * 1.3, -r * 0.74 + i * sh, r * 2.6, sh + 1);
      });
      // Glossy specular sheen along upper curve
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.beginPath(); ctx.ellipse(-r * 0.15, -r * 0.36, r * 0.82, r * 0.18, -0.08, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#1e1b4b'; ctx.lineWidth = Math.max(2.6, r * 0.09);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.24, r * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
      drawExpressiveEye(ctx, r * 0.32, -r * 0.12, r * 0.24, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.78, -r * 0.1, r * 0.21, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.62, r * 0.26, r * 0.24, mouth, '#7f1d1d');
      return true;
    }

    case 'sky_dragon': {
      // Majestic Winged Golden Cloud Dragon!
      const flap = Math.sin(t * 8) * r * 0.36;
      const wingG = ctx.createLinearGradient(0, -r * 1.75, 0, -r * 0.2);
      wingG.addColorStop(0, '#fff9c4');
      wingG.addColorStop(0.55, '#fbbf24');
      wingG.addColorStop(1, 'rgba(34, 197, 94, 0.85)');
      ctx.fillStyle = wingG;
      ctx.beginPath();
      ctx.moveTo(r * 0.28, -r * 0.28);
      ctx.bezierCurveTo(r * 0.05, -r * 1.85 + flap, -r * 1.18, -r * 1.6 + flap, -r * 0.86, -r * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      for (let s = 4; s >= 1; s--) {
        ctx.fillStyle = s % 2 === 0 ? '#f59e0b' : '#22c55e';
        ctx.beginPath();
        ctx.arc(-r * (0.48 + s * 0.36), Math.sin(t * 7 - s * 0.8) * r * 0.2, r * (0.62 - s * 0.08), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(-r * (0.48 + s * 0.36) - r * 0.14, Math.sin(t * 7 - s * 0.8) * r * 0.2 - r * (0.55 - s * 0.07));
        ctx.lineTo(-r * (0.48 + s * 0.36), Math.sin(t * 7 - s * 0.8) * r * 0.2 - r * (0.98 - s * 0.1));
        ctx.lineTo(-r * (0.48 + s * 0.36) + r * 0.14, Math.sin(t * 7 - s * 0.8) * r * 0.2 - r * (0.55 - s * 0.07));
        ctx.closePath();
        ctx.fill();
      }
      const dG = ctx.createRadialGradient(r * 0.2, -r * 0.2, r * 0.1, 0, 0, r * 1.2);
      dG.addColorStop(0, '#fef08a');
      dG.addColorStop(0.55, '#f59e0b');
      dG.addColorStop(1, '#16a34a');
      ctx.fillStyle = dG;
      ctx.beginPath();
      ctx.ellipse(r * 0.08, 0, r * 1.18, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      // Flowing golden horns
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = Math.max(3.5, r * 0.12);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(r * 0.34, -r * 0.62);
      ctx.quadraticCurveTo(r * 0.02, -r * 1.32, -r * 0.45, -r * 1.08);
      ctx.stroke();
      drawExpressiveEye(ctx, r * 0.6, -r * 0.18, r * 0.26, '#0f172a', { ...eyeInfo, blink: false });
      drawCuteMouth(ctx, r * 0.96, r * 0.2, r * 0.34, mouth, '#991b1b', true);
      return true;
    }

    case 'rocket_megaship': {
      const fLen = 1.85 + Math.sin(t * 32) * 0.3;
      const flG = ctx.createLinearGradient(-r * 0.95, 0, -r * fLen, 0);
      flG.addColorStop(0, '#ffffff');
      flG.addColorStop(0.4, '#fde047');
      flG.addColorStop(0.75, '#f97316');
      flG.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = flG;
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, -r * 0.38); ctx.lineTo(-r * fLen, 0); ctx.lineTo(-r * 0.95, r * 0.38); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, -r * 0.48); ctx.lineTo(-r * 1.15, -r * 1.05); ctx.lineTo(-r * 0.96, -r * 0.24); ctx.closePath();
      ctx.moveTo(-r * 0.45, r * 0.48); ctx.lineTo(-r * 1.15, r * 1.05); ctx.lineTo(-r * 0.96, r * 0.24); ctx.closePath();
      ctx.fill();
      const bG = ctx.createLinearGradient(0, -r * 0.6, 0, r * 0.6);
      bG.addColorStop(0, '#ffffff');
      bG.addColorStop(0.7, '#cbd5e1');
      bG.addColorStop(1, '#64748b');
      ctx.fillStyle = bG;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.24, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(r * 0.72, -r * 0.48); ctx.lineTo(r * 1.48, 0); ctx.lineTo(r * 0.72, r * 0.48); ctx.closePath();
      ctx.fill();
      drawExpressiveEye(ctx, r * 0.32, -r * 0.1, r * 0.26, '#0284c7', eyeInfo);
      drawCuteMouth(ctx, r * 0.85, r * 0.22, r * 0.28, mouth, '#7f1d1d');
      return true;
    }

    case 'orbital_ring': {
      ctx.save();
      ctx.rotate(t * 1.1);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = Math.max(6, r * 0.22);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#38f8ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.92, 0); ctx.lineTo(r * 0.92, 0);
      ctx.moveTo(0, -r * 0.92); ctx.lineTo(0, r * 0.92);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#38f8ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawExpressiveEye(ctx, -r * 0.18, -r * 0.08, r * 0.2, '#38f8ff', eyeInfo);
      drawExpressiveEye(ctx, r * 0.22, -r * 0.08, r * 0.2, '#38f8ff', eyeInfo);
      drawCuteMouth(ctx, r * 0.04, r * 0.24, r * 0.22, mouth, '#38f8ff');
      return true;
    }

    // --- REALM 8 & 9: STAR OCEAN TO MULTIVERSE (Pixar Storybook Cosmic Polish!) ---
    case 'comet_rider': {
      const tail = ctx.createLinearGradient(0, 0, -r * 2.85, 0);
      tail.addColorStop(0, '#ffffff');
      tail.addColorStop(0.28, '#38f8ff');
      tail.addColorStop(0.65, '#a855f7');
      tail.addColorStop(1, 'rgba(168,85,247,0)');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.84);
      ctx.quadraticCurveTo(-r * 1.4, -r * 0.48 + Math.sin(t * 9) * r * 0.18, -r * 2.85, Math.sin(t * 7) * r * 0.22);
      ctx.quadraticCurveTo(-r * 1.4, r * 0.48 - Math.sin(t * 9) * r * 0.18, 0, r * 0.84);
      ctx.closePath();
      ctx.fill();
      const goldTail = ctx.createLinearGradient(0, 0, -r * 2.1, 0);
      goldTail.addColorStop(0, '#fde047'); goldTail.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.fillStyle = goldTail;
      ctx.beginPath(); ctx.moveTo(0, -r * 0.36); ctx.lineTo(-r * 2.1, 0); ctx.lineTo(0, r * 0.36); ctx.closePath(); ctx.fill();
      drawStarShape(ctx, -r * 1.55, -r * 0.25, r * 0.2, '#fde047');
      drawStarShape(ctx, -r * 1.95, r * 0.2, r * 0.16, '#ffffff');
      const halo = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.38);
      halo.addColorStop(0, 'rgba(186, 230, 253, 0.72)'); halo.addColorStop(1, 'rgba(56, 248, 255, 0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, r * 1.38, 0, Math.PI * 2); ctx.fill();
      const cG = ctx.createRadialGradient(-r * 0.24, -r * 0.24, r * 0.08, 0, 0, r * 0.98);
      cG.addColorStop(0, '#ffffff');
      cG.addColorStop(0.45, '#bae6fd');
      cG.addColorStop(0.8, '#0ea5e9');
      cG.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = cG; ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = Math.max(2.5, r * 0.08);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.36, r * 0.28, r * 0.13, -0.55, 0, Math.PI * 2); ctx.fill();
      drawExpressiveEye(ctx, r * 0.1, -r * 0.16, r * 0.24, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.54, -r * 0.14, r * 0.22, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.44, r * 0.28, r * 0.28, mouth, '#075985');
      return true;
    }

    case 'cheese_moon': {
      const glow = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 1.48);
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.55)'); glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, r * 1.48, 0, Math.PI * 2); ctx.fill();
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.05);
      g.addColorStop(0, '#fffef0');
      g.addColorStop(0.5, '#fde047');
      g.addColorStop(0.85, '#f59e0b');
      g.addColorStop(1, '#b45309');
      ctx.fillStyle = g; ctx.strokeStyle = '#fef9c3'; ctx.lineWidth = Math.max(2.6, r * 0.08);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      for (const [cx, cy, cr] of [[-0.46, -0.34, 0.21], [-0.4, 0.38, 0.17], [0.46, 0.4, 0.16], [0.54, -0.38, 0.13]]) {
        ctx.fillStyle = 'rgba(180, 83, 9, 0.32)';
        ctx.beginPath(); ctx.arc(cx * r, cy * r, cr * r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255, 253, 224, 0.65)'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(cx * r, cy * r, cr * r, Math.PI * 0.85, Math.PI * 1.85); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(251, 113, 133, 0.42)';
      ctx.beginPath(); ctx.arc(-r * 0.34, r * 0.16, r * 0.14, 0, Math.PI * 2); ctx.arc(r * 0.52, r * 0.16, r * 0.14, 0, Math.PI * 2); ctx.fill();
      drawExpressiveEye(ctx, -r * 0.14, -r * 0.14, r * 0.24, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.36, -r * 0.14, r * 0.24, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.16, r * 0.34, r * 0.3, mouth, '#78350f');
      const ma = t * 2.2;
      ctx.fillStyle = '#fff9c4'; ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(Math.cos(ma) * r * 1.28, Math.sin(ma) * r * 0.65, r * 0.17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      return true;
    }

    case 'ringed_giant': {
      ctx.save();
      ctx.rotate(-0.28);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.78)';
      ctx.lineWidth = Math.max(6, r * 0.24);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.78, r * 0.46, 0, Math.PI, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(56, 248, 255, 0.72)';
      ctx.lineWidth = Math.max(2.6, r * 0.09);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.48, r * 0.38, 0, Math.PI, Math.PI * 2); ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2); ctx.clip();
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.32, r * 0.1, 0, 0, r * 1.05);
      g.addColorStop(0, '#fffbeb');
      g.addColorStop(0.45, isRainbow ? rb() : '#fb923c');
      g.addColorStop(0.85, '#c2410c');
      g.addColorStop(1, '#7c2d12');
      ctx.fillStyle = g;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.rotate(-0.28);
      ctx.fillStyle = 'rgba(255, 243, 176, 0.38)'; ctx.fillRect(-r, -r * 0.5, r * 2, r * 0.18);
      ctx.fillStyle = 'rgba(251, 113, 133, 0.34)'; ctx.fillRect(-r, r * 0.18, r * 2, r * 0.18);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'; ctx.beginPath(); ctx.ellipse(-r * 0.28, -r * 0.4, r * 0.34, r * 0.14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = Math.max(2.4, r * 0.075);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2); ctx.stroke();

      drawExpressiveEye(ctx, -r * 0.18, -r * 0.16, r * 0.24, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.34, -r * 0.16, r * 0.24, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.12, r * 0.26, r * 0.28, mouth, '#7c2d12');
      ctx.save();
      ctx.rotate(-0.28);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = Math.max(6, r * 0.22);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.78, r * 0.46, 0, 0, Math.PI); ctx.stroke();
      ctx.strokeStyle = '#38f8ff';
      ctx.lineWidth = Math.max(2.6, r * 0.09);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.48, r * 0.38, 0, 0, Math.PI); ctx.stroke();
      drawStarShape(ctx, r * 1.56, r * 0.18, r * 0.22, '#ffffff');
      ctx.restore();
      return true;
    }

    case 'golden_sun': {
      const glow = ctx.createRadialGradient(0, 0, r * 0.42, 0, 0, r * 1.95);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.42, '#fde047');
      glow.addColorStop(0.74, 'rgba(249, 115, 22, 0.72)');
      glow.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.95, 0, Math.PI * 2); ctx.fill();

      ctx.save();
      ctx.rotate(t * 0.65);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const tip = r * (1.26 + Math.sin(t * 5 + i) * 0.1);
        ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#fb923c';
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.16) * r * 0.88, Math.sin(a - 0.16) * r * 0.88);
        ctx.lineTo(Math.cos(a) * tip, Math.sin(a) * tip);
        ctx.lineTo(Math.cos(a + 0.16) * r * 0.88, Math.sin(a + 0.16) * r * 0.88);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      const coreG = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 0.96);
      coreG.addColorStop(0, '#ffffff');
      coreG.addColorStop(0.5, '#fef08a');
      coreG.addColorStop(1, '#f59e0b');
      ctx.fillStyle = coreG; ctx.strokeStyle = '#fffbeb'; ctx.lineWidth = Math.max(2.6, r * 0.08);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(249, 115, 22, 0.38)';
      ctx.beginPath(); ctx.arc(-r * 0.44, r * 0.16, r * 0.14, 0, Math.PI * 2); ctx.arc(r * 0.48, r * 0.16, r * 0.14, 0, Math.PI * 2); ctx.fill();
      drawExpressiveEye(ctx, -r * 0.22, -r * 0.12, r * 0.24, '#9a3412', eyeInfo);
      drawExpressiveEye(ctx, r * 0.3, -r * 0.12, r * 0.24, '#9a3412', eyeInfo);
      drawCuteMouth(ctx, r * 0.06, r * 0.32, r * 0.3, mouth, '#9a3412');
      return true;
    }

    case 'quasar_pulsar': {
      ctx.save();
      ctx.rotate(-0.4 + Math.sin(t * 2) * 0.1);
      const jG = ctx.createLinearGradient(0, -r * 2.35, 0, r * 2.35);
      jG.addColorStop(0, 'rgba(56,248,255,0)');
      jG.addColorStop(0.3, 'rgba(56,248,255,0.88)');
      jG.addColorStop(0.5, '#ffffff');
      jG.addColorStop(0.7, 'rgba(217,70,239,0.88)');
      jG.addColorStop(1, 'rgba(217,70,239,0)');
      ctx.fillStyle = jG;
      ctx.beginPath();
      ctx.moveTo(-r * 0.34, -r * 2.35); ctx.lineTo(r * 0.34, -r * 2.35);
      ctx.lineTo(r * 0.14, 0); ctx.lineTo(r * 0.34, r * 2.35);
      ctx.lineTo(-r * 0.34, r * 2.35); ctx.lineTo(-r * 0.14, 0); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = Math.max(4, r * 0.14);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.45, r * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      const cG = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.08, 0, 0, r * 1.05);
      cG.addColorStop(0, '#ffffff');
      cG.addColorStop(0.45, '#38f8ff');
      cG.addColorStop(0.85, '#7c3aed');
      cG.addColorStop(1, '#3b0764');
      ctx.fillStyle = cG; ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = Math.max(2.5, r * 0.08);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      drawExpressiveEye(ctx, -r * 0.22, -r * 0.1, r * 0.22, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.28, -r * 0.1, r * 0.22, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.05, r * 0.28, r * 0.26, mouth, '#3b0764');
      return true;
    }

    case 'spiral_galaxy': {
      ctx.save();
      ctx.rotate(t * 1.05);
      const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.75);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.28, '#fde047');
      g.addColorStop(0.58, '#f472b6');
      g.addColorStop(0.82, 'rgba(56, 189, 248, 0.45)');
      g.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2); ctx.fill();
      for (let arm = 0; arm < 4; arm++) {
        ctx.save();
        ctx.rotate((arm * Math.PI) / 2);
        ctx.strokeStyle = arm % 2 === 0 ? '#f472b6' : '#38f8ff';
        ctx.lineWidth = Math.max(4.5, r * 0.22);
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let step = 0; step <= 12; step++) {
          const f = step / 12;
          const ang = f * 2.4;
          const d = f * r * 1.52;
          if (step === 0) ctx.moveTo(Math.cos(ang) * d, Math.sin(ang) * d);
          else ctx.lineTo(Math.cos(ang) * d, Math.sin(ang) * d);
        }
        ctx.stroke();
        drawStarShape(ctx, Math.cos(1.6) * r * 1.05, Math.sin(1.6) * r * 1.05, r * 0.16, '#fffbeb');
        ctx.restore();
      }
      ctx.restore();
      drawExpressiveEye(ctx, -r * 0.22, -r * 0.1, r * 0.22, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.26, -r * 0.1, r * 0.22, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, r * 0.04, r * 0.26, r * 0.26, mouth, '#701a75');
      return true;
    }

    case 'galaxy_cluster': {
      // Luminous Cosmic Web of 3 Interlocking Spiral Galaxies linked by cyan-gold filaments!
      const centers = [[-0.78, -0.45, '#38f8ff'], [0.82, -0.38, '#f472b6'], [0, 0.78, '#fde047']];
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.78)';
      ctx.lineWidth = Math.max(2.5, r * 0.09);
      ctx.beginPath();
      ctx.moveTo(centers[0][0] * r, centers[0][1] * r);
      ctx.lineTo(centers[1][0] * r, centers[1][1] * r);
      ctx.lineTo(centers[2][0] * r, centers[2][1] * r);
      ctx.closePath();
      ctx.stroke();
      for (const [gx, gy, col] of centers) {
        ctx.save();
        ctx.translate(gx * r, gy * r);
        ctx.rotate(t * 1.4 + gx);
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 0.62);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, col); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.62, r * 0.34, 0.3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      const core = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.08, 0, 0, r * 0.78);
      core.addColorStop(0, '#ffffff'); core.addColorStop(0.45, '#38f8ff'); core.addColorStop(1, '#312e81');
      ctx.fillStyle = core; ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      drawExpressiveEye(ctx, -r * 0.24, -r * 0.08, r * 0.22, '#0f172a', eyeInfo);
      drawExpressiveEye(ctx, r * 0.24, -r * 0.08, r * 0.22, '#0f172a', eyeInfo);
      drawCuteMouth(ctx, 0, r * 0.28, r * 0.24, mouth, '#1e1b4b');
      return true;
    }

    case 'universe_bubble': {
      // Shimmering Iridescent Crystal Soap-Bubble Universe cradling mini stars & Saturn inside!
      const bG = ctx.createRadialGradient(-r * 0.32, -r * 0.35, r * 0.1, 0, 0, r * 1.18);
      bG.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      bG.addColorStop(0.32, 'rgba(56, 248, 255, 0.45)');
      bG.addColorStop(0.68, 'rgba(139, 92, 246, 0.72)');
      bG.addColorStop(0.92, 'rgba(244, 114, 182, 0.88)');
      bG.addColorStop(1, 'rgba(253, 224, 71, 0.95)');
      ctx.fillStyle = bG;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.14, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(3, r * 0.1);
      ctx.stroke();
      // Tiny glowing stars & mini planet floating inside the bubble!
      drawStarShape(ctx, -r * 0.56, -r * 0.48, r * 0.2, '#fde047');
      drawStarShape(ctx, r * 0.62, -r * 0.34, r * 0.17, '#38f8ff');
      drawStarShape(ctx, -r * 0.48, r * 0.54, r * 0.16, '#f9a8d4');
      ctx.fillStyle = '#fb923c';
      ctx.beginPath(); ctx.arc(r * 0.46, r * 0.5, r * 0.18, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(r * 0.46, r * 0.5, r * 0.32, r * 0.1, -0.35, 0, Math.PI * 2); ctx.stroke();
      // Glossy soap-bubble crescent highlight
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.beginPath(); ctx.ellipse(-r * 0.44, -r * 0.56, r * 0.34, r * 0.14, -0.65, 0, Math.PI * 2); ctx.fill();
      drawExpressiveEye(ctx, -r * 0.28, -r * 0.04, r * 0.24, '#3b0764', eyeInfo);
      drawExpressiveEye(ctx, r * 0.28, -r * 0.04, r * 0.24, '#3b0764', eyeInfo);
      drawCuteMouth(ctx, 0, r * 0.34, r * 0.26, mouth, '#4c1d95');
      return true;
    }

    case 'multiverse_chomp': {
      // THE MULTIVERSE CHOMP KING!! Golden-crowned radiant sovereign with dual rainbow orbital rings!
      const aura = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, r * 1.65);
      aura.addColorStop(0, 'rgba(255, 250, 185, 0.95)');
      aura.addColorStop(0.5, 'rgba(249, 115, 22, 0.42)');
      aura.addColorStop(1, 'rgba(217, 70, 239, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2); ctx.fill();

      // Dual intersecting glowing rainbow rings!
      ctx.save(); ctx.rotate(-0.32);
      ctx.strokeStyle = '#38f8ff'; ctx.lineWidth = Math.max(3.5, r * 0.12);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.48, r * 0.44, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      ctx.save(); ctx.rotate(0.32);
      ctx.strokeStyle = '#f472b6'; ctx.lineWidth = Math.max(3.5, r * 0.12);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.48, r * 0.44, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();

      // Radiant Golden-Violet Sovereign Orb
      const bG = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.1, 0, 0, r * 1.0);
      bG.addColorStop(0, '#fffbeb');
      bG.addColorStop(0.4, '#fde047');
      bG.addColorStop(0.75, '#d946ef');
      bG.addColorStop(1, '#3b0764');
      ctx.fillStyle = bG;
      ctx.strokeStyle = '#fff7a8'; ctx.lineWidth = Math.max(3.5, r * 0.1);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Built-in Royal Golden Crown perched on top!
      ctx.fillStyle = '#fde047'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = Math.max(2.4, r * 0.08);
      ctx.beginPath();
      ctx.moveTo(-r * 0.52, -r * 0.78);
      ctx.lineTo(-r * 0.64, -r * 1.38);
      ctx.lineTo(-r * 0.22, -r * 1.05);
      ctx.lineTo(0, -r * 1.54);
      ctx.lineTo(r * 0.22, -r * 1.05);
      ctx.lineTo(r * 0.64, -r * 1.38);
      ctx.lineTo(r * 0.52, -r * 0.78);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath(); ctx.arc(0, -r * 1.02, r * 0.12, 0, Math.PI * 2); ctx.fill();

      // Sparkling golden star eyes + huge happy king grin!
      drawStarShape(ctx, -r * 0.3, -r * 0.12, r * 0.24, '#ffffff');
      drawStarShape(ctx, r * 0.3, -r * 0.12, r * 0.24, '#ffffff');
      ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = Math.max(3.6, r * 0.11);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, r * 0.18, r * (0.28 + mouth * 0.12), 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();
      return true;
    }

    default:
      return false;
  }
}

/**
 * Draws all the funny, wild, and cosmic NPC object shapes!
 * Returns true if handled, false to fall back to core sprites.js shapes.
 */
export function drawExtendedNpc(ctx, e, r, t, wag, dangerous, npcEye, helpers) {
  const { drawExpressiveEye, drawAngryBrow, drawStarShape } = helpers;
  const [c1, c2, c3] = e.palette;

  switch (e.shape) {
    case 'dew_drop': {
      // Painterly glistening botanical dewdrop with caustic inner glow & cute sparkling eyes!
      const g = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.06, 0, r * 0.08, r * 0.96);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, c1);
      g.addColorStop(0.78, c2);
      g.addColorStop(1, '#075985');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(224,255,255,0.92)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.3, -r * 0.32, r * 0.26, r * 0.13, -0.5, 0, Math.PI * 2);
      ctx.fill();
      drawExpressiveEye(ctx, r * 0.26, -r * 0.05, r * 0.18, '#0f172a', npcEye);
      return true;
    }
    case 'snail': {
      ctx.fillStyle = c3;
      ctx.beginPath();
      ctx.ellipse(r * 0.1, r * 0.42, r * 0.92, r * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.arc(-r * 0.12, -r * 0.05, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = c2;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-r * 0.12, -r * 0.05, r * 0.35, 0, Math.PI * 1.5);
      ctx.stroke();
      drawExpressiveEye(ctx, r * 0.72, r * 0.1, r * 0.18, '#0f172a', npcEye);
      return true;
    }
    case 'tadpole': {
      ctx.strokeStyle = c2;
      ctx.lineWidth = Math.max(3, r * 0.22);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, 0);
      ctx.quadraticCurveTo(-r * 1.1, wag * r * 1.4, -r * 1.65, -wag * r);
      ctx.stroke();
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.ellipse(r * 0.15, 0, r * 0.78, r * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      drawExpressiveEye(ctx, r * 0.48, -r * 0.16, r * 0.2, '#0f172a', npcEye);
      return true;
    }
    case 'cookie_crumb': {
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c3;
      for (const [dx, dy] of [[-0.3, -0.2], [0.28, -0.15], [0, 0.32]]) {
        ctx.beginPath();
        ctx.arc(dx * r, dy * r, r * 0.15, 0, Math.PI * 2);
        ctx.fill();
      }
      return true;
    }
    case 'paperclip': {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = '#334155'; ctx.lineWidth = Math.max(5.5, r * 0.28);
      ctx.beginPath(); ctx.roundRect(-r * 0.9, -r * 0.42, r * 1.8, r * 0.84, r * 0.42); ctx.stroke();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = Math.max(3.2, r * 0.16);
      ctx.beginPath(); ctx.roundRect(-r * 0.9, -r * 0.42, r * 1.8, r * 0.84, r * 0.42); ctx.stroke();
      ctx.strokeStyle = '#334155'; ctx.lineWidth = Math.max(4.5, r * 0.22);
      ctx.beginPath(); ctx.roundRect(-r * 0.54, -r * 0.2, r * 1.18, r * 0.4, r * 0.2); ctx.stroke();
      ctx.strokeStyle = c3; ctx.lineWidth = Math.max(2.4, r * 0.11);
      ctx.beginPath(); ctx.roundRect(-r * 0.54, -r * 0.2, r * 1.18, r * 0.4, r * 0.2); ctx.stroke();
      return true;
    }
    case 'lego_brick': {
      ctx.fillStyle = c1;
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-r * 0.95, -r * 0.35, r * 1.9, r * 0.92, 6);
      ctx.fill();
      ctx.stroke();
      for (const sx of [-r * 0.52, 0, r * 0.52]) {
        ctx.fillRect(sx - r * 0.18, -r * 0.62, r * 0.36, r * 0.3);
      }
      return true;
    }
    case 'sock': {
      const g = ctx.createLinearGradient(-r * 0.5, -r * 0.9, r * 0.8, r * 0.6);
      g.addColorStop(0, '#fda4af'); g.addColorStop(0.5, c1); g.addColorStop(1, '#be123c');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#881337'; ctx.lineWidth = Math.max(2.2, r * 0.1);
      ctx.beginPath();
      ctx.roundRect(-r * 0.38, -r * 0.92, r * 0.68, r * 1.25, 10);
      ctx.roundRect(-r * 0.38, r * 0.05, r * 1.22, r * 0.58, 12);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath(); ctx.roundRect(-r * 0.42, -r * 0.96, r * 0.76, r * 0.28, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c2;
      ctx.fillRect(-r * 0.34, -r * 0.54, r * 0.6, r * 0.18);
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(r * 0.66, r * 0.34, r * 0.24, -Math.PI * 0.5, Math.PI * 0.5); ctx.fill();
      return true;
    }
    case 'duck_toy': {
      const g = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, r * 0.1, r * 0.98);
      g.addColorStop(0, '#fef9c3'); g.addColorStop(0.55, c1); g.addColorStop(1, '#ca8a04');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#854d0e'; ctx.lineWidth = Math.max(2, r * 0.1);
      ctx.beginPath(); ctx.ellipse(-r * 0.1, r * 0.22, r * 0.88, r * 0.55, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(r * 0.38, -r * 0.32, r * 0.48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c2;
      ctx.beginPath(); ctx.ellipse(r * 0.86, -r * 0.24, r * 0.28, r * 0.14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      drawExpressiveEye(ctx, r * 0.45, -r * 0.42, r * 0.19, '#0f172a', npcEye);
      return true;
    }
    case 'slipper': {
      ctx.fillStyle = '#f3e8ff'; ctx.strokeStyle = '#6b21a8'; ctx.lineWidth = Math.max(2, r * 0.09);
      ctx.beginPath();
      ctx.ellipse(-r * 0.15, -r * 0.58, r * 0.24, r * 0.42, -0.35, 0, Math.PI * 2);
      ctx.ellipse(r * 0.18, -r * 0.58, r * 0.24, r * 0.42, 0.3, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      const g = ctx.createRadialGradient(-r * 0.2, -r * 0.1, r * 0.1, 0, r * 0.1, r * 1.05);
      g.addColorStop(0, '#f3e8ff'); g.addColorStop(0.55, c1); g.addColorStop(1, '#6b21a8');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, r * 0.18, r * 1.05, r * 0.54, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c2;
      ctx.beginPath(); ctx.arc(r * 0.32, 0, r * 0.52, Math.PI, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f472b6';
      ctx.beginPath(); ctx.arc(r * 0.8, r * 0.04, r * 0.12, 0, Math.PI * 2); ctx.fill();
      drawExpressiveEye(ctx, r * 0.44, -r * 0.22, r * 0.18, '#0f172a', npcEye);
      return true;
    }
    case 'cat_bowl': {
      const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 0.96);
      g.addColorStop(0, '#bae6fd'); g.addColorStop(0.6, c1); g.addColorStop(1, '#0369a1');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#0c4a6e'; ctx.lineWidth = Math.max(2.2, r * 0.1);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#92400e';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c2;
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32, r * 0.15, 0, Math.PI * 2); ctx.fill();
      }
      return true;
    }
    case 'toy_train': {
      ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = Math.max(2.2, r * 0.1);
      const g = ctx.createLinearGradient(-r, -r * 0.5, r, r * 0.5);
      g.addColorStop(0, '#f87171'); g.addColorStop(0.5, c1); g.addColorStop(1, '#991b1b');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.roundRect(-r * 0.98, -r * 0.52, r * 1.96, r * 1.04, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c2; ctx.strokeStyle = '#14532d';
      ctx.beginPath(); ctx.roundRect(-r * 0.86, -r * 0.42, r * 0.78, r * 0.84, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c3; ctx.strokeStyle = '#854d0e';
      ctx.beginPath(); ctx.arc(r * 0.55, 0, r * 0.26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      return true;
    }
    case 'robo_vac_obj': {
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.02, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = c2; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.72, r * 0.56, 0, 0, Math.PI * 2); ctx.stroke();
      drawExpressiveEye(ctx, r * 0.35, -r * 0.14, r * 0.2, c2, npcEye);
      if (dangerous) drawAngryBrow(ctx, r * 0.35, -r * 0.4, r * 0.24);
      return true;
    }
    case 'pillow': {
      // Plush Pixar Top-Down Quilted Throw Cushion with pinched corners, stitched gold piping, tufting & expressive face!
      ctx.save();
      function tracePillowShape() {
        ctx.beginPath();
        ctx.moveTo(-r * 0.86, -r * 0.78);
        ctx.quadraticCurveTo(0, -r * 0.62, r * 0.86, -r * 0.78);
        ctx.quadraticCurveTo(r * 0.74, 0, r * 0.86, r * 0.78);
        ctx.quadraticCurveTo(0, r * 0.62, -r * 0.86, r * 0.78);
        ctx.quadraticCurveTo(-r * 0.74, 0, -r * 0.86, -r * 0.78);
        ctx.closePath();
      }
      // Corner fabric tassels!
      ctx.fillStyle = '#fde047'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = Math.max(1.8, r * 0.06);
      for (const [tx, ty] of [[-0.86,-0.78],[0.86,-0.78],[-0.86,0.78],[0.86,0.78]]) {
        ctx.beginPath(); ctx.arc(tx * r, ty * r, r * 0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      // Velvet shaded cushion body
      const pG = ctx.createRadialGradient(-r * 0.25, -r * 0.28, r * 0.1, 0, 0, r * 1.15);
      pG.addColorStop(0, '#fdf2f8');
      pG.addColorStop(0.35, '#f9a8d4');
      pG.addColorStop(0.76, '#ec4899');
      pG.addColorStop(1, '#9d174d');
      tracePillowShape();
      ctx.fillStyle = pG;
      ctx.fill();
      // Decorative quilted diamond stitching clipped inside
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(131, 24, 67, 0.22)';
      ctx.lineWidth = Math.max(1.6, r * 0.05);
      for (let d = -2; d <= 2; d++) {
        ctx.beginPath(); ctx.moveTo(-r, d * r * 0.45 - r); ctx.lineTo(r, d * r * 0.45 + r); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(r, d * r * 0.45 - r); ctx.lineTo(-r, d * r * 0.45 + r); ctx.stroke();
      }
      // Warm specular puff highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath(); ctx.ellipse(-r * 0.28, -r * 0.34, r * 0.42, r * 0.18, -0.45, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // Stitched cream-gold piping & rich berry outline
      tracePillowShape();
      ctx.strokeStyle = '#831843'; ctx.lineWidth = Math.max(3, r * 0.1); ctx.stroke();
      ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = Math.max(1.5, r * 0.045); ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
      // Center velvet tuft dimple + cute expressive cushion face!
      ctx.fillStyle = '#fde047'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = Math.max(1.6, r * 0.05);
      ctx.beginPath(); ctx.arc(0, r * 0.28, r * 0.13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      drawExpressiveEye(ctx, -r * 0.28, -r * 0.12, r * 0.21, '#831843', npcEye);
      drawExpressiveEye(ctx, r * 0.28, -r * 0.12, r * 0.21, '#831843', npcEye);
      if (dangerous) {
        drawAngryBrow(ctx, -r * 0.28, -r * 0.38, r * 0.26);
        drawAngryBrow(ctx, r * 0.28, -r * 0.38, r * 0.26);
      }
      ctx.restore();
      return true;
    }
    case 'lamp': {
      // Top-down glowing pleated golden lampshade!
      const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.18);
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.65)'); glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2); ctx.fill();
      const g = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.08, 0, 0, r * 0.92);
      g.addColorStop(0, '#fffbeb'); g.addColorStop(0.55, c1); g.addColorStop(1, c2);
      ctx.fillStyle = g; ctx.strokeStyle = '#92400e'; ctx.lineWidth = Math.max(2.5, r * 0.09);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(146, 64, 14, 0.3)'; ctx.lineWidth = Math.max(1.5, r * 0.05);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88); ctx.stroke();
      }
      ctx.fillStyle = '#b45309'; ctx.strokeStyle = '#78350f';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      return true;
    }
    case 'sofa_obj': {
      const g = ctx.createLinearGradient(-r, -r * 0.6, r, r * 0.6);
      g.addColorStop(0, '#6ee7b7'); g.addColorStop(0.5, c1); g.addColorStop(1, c2);
      ctx.fillStyle = g; ctx.strokeStyle = '#064e3b'; ctx.lineWidth = Math.max(2.5, r * 0.09);
      ctx.beginPath(); ctx.roundRect(-r * 1.02, -r * 0.68, r * 2.04, r * 1.24, 16); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c2;
      ctx.beginPath(); ctx.roundRect(-r * 1.15, -r * 0.22, r * 0.32, r * 0.84, 10); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(r * 0.83, -r * 0.22, r * 0.32, r * 0.84, 10); ctx.fill(); ctx.stroke();
      drawExpressiveEye(ctx, -r * 0.26, -r * 0.2, r * 0.2, '#0f172a', npcEye);
      drawExpressiveEye(ctx, r * 0.26, -r * 0.2, r * 0.2, '#0f172a', npcEye);
      if (dangerous) drawAngryBrow(ctx, 0, -r * 0.46, r * 0.56);
      return true;
    }
    case 'tv_obj': {
      // Retro cartoon glowing TV with rabbit-ear antennas & specular glass!
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = Math.max(2.2, r * 0.08);
      ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 0.68); ctx.lineTo(-r * 0.52, -r * 1.08); ctx.moveTo(r * 0.2, -r * 0.68); ctx.lineTo(r * 0.52, -r * 1.08); ctx.stroke();
      const cG = ctx.createLinearGradient(-r, -r * 0.7, r, r * 0.7);
      cG.addColorStop(0, '#475569'); cG.addColorStop(1, c1);
      ctx.fillStyle = cG; ctx.strokeStyle = '#020617'; ctx.lineWidth = Math.max(2.6, r * 0.09);
      ctx.beginPath(); ctx.roundRect(-r * 1.05, -r * 0.72, r * 2.1, r * 1.32, 14); ctx.fill(); ctx.stroke();
      const sG = ctx.createRadialGradient(-r * 0.3, -r * 0.2, 4, -r * 0.1, 0, r * 0.95);
      sG.addColorStop(0, '#a5f3fc'); sG.addColorStop(0.65, c2); sG.addColorStop(1, '#0284c7');
      ctx.fillStyle = sG;
      ctx.beginPath(); ctx.roundRect(-r * 0.88, -r * 0.54, r * 1.44, r * 0.96, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(r * 0.78, -r * 0.24, r * 0.12, 0, Math.PI * 2); ctx.arc(r * 0.78, r * 0.16, r * 0.12, 0, Math.PI * 2); ctx.fill();
      return true;
    }
    case 'bookshelf': {
      const wG = ctx.createLinearGradient(-r, -r, r, r);
      wG.addColorStop(0, '#b45309'); wG.addColorStop(1, '#78350f');
      ctx.fillStyle = wG; ctx.strokeStyle = '#451a03'; ctx.lineWidth = Math.max(2.6, r * 0.09);
      ctx.beginPath(); ctx.roundRect(-r * 0.82, -r * 1.02, r * 1.64, r * 2.04, 10); ctx.fill(); ctx.stroke();
      const bCols = [c2, c3, '#fde047', '#22c55e'];
      for (let row = 0; row < 3; row++) {
        ctx.fillStyle = '#451a03';
        ctx.fillRect(-r * 0.68, -r * 0.86 + row * r * 0.62, r * 1.36, r * 0.48);
        for (let b = 0; b < 4; b++) {
          ctx.fillStyle = bCols[(row + b) % 4];
          ctx.beginPath(); ctx.roundRect(-r * 0.64 + b * r * 0.33, -r * 0.84 + row * r * 0.62, r * 0.26, r * 0.44, 3); ctx.fill();
        }
      }
      return true;
    }
    case 'piano': {
      // Glossy curved grand piano top-down!
      const pG = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 6, 0, 0, r * 1.2);
      pG.addColorStop(0, '#475569'); pG.addColorStop(0.55, '#1e293b'); pG.addColorStop(1, '#020617');
      ctx.fillStyle = pG; ctx.strokeStyle = '#020617'; ctx.lineWidth = Math.max(2.6, r * 0.09);
      ctx.beginPath(); ctx.roundRect(-r * 1.02, -r * 0.78, r * 2.04, r * 1.44, 22); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#334155'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-r * 0.86, r * 0.14, r * 1.72, r * 0.4, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0f172a';
      for (let k = -3; k <= 3; k++) {
        ctx.fillRect(k * r * 0.22 - r * 0.05, r * 0.14, r * 0.1, r * 0.23);
      }
      return true;
    }
    case 'snowflake_obj': {
      ctx.rotate(t * 1.1);
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.15);
      glow.addColorStop(0, 'rgba(224, 249, 255, 0.75)');
      glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0284c7'; ctx.lineWidth = Math.max(4.5, r * 0.26); ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95); ctx.stroke();
      }
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2.6, r * 0.14);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const bx = Math.cos(a) * r * 0.58, by = Math.sin(a) * r * 0.58;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92);
        ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a + 0.65) * r * 0.28, by + Math.sin(a + 0.65) * r * 0.28);
        ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a - 0.65) * r * 0.28, by + Math.sin(a - 0.65) * r * 0.28);
        ctx.stroke();
      }
      return true;
    }
    case 'icicle': {
      // Faceted glowing ice crystal diamond shard (looks gorgeous on top-down ice!)
      const g = ctx.createLinearGradient(-r * 0.6, -r, r * 0.6, r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#7dd3fc'); g.addColorStop(1, '#0284c7');
      ctx.fillStyle = g; ctx.strokeStyle = '#0369a1'; ctx.lineWidth = Math.max(2.2, r * 0.11);
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.02); ctx.lineTo(r * 0.56, -r * 0.12);
      ctx.lineTo(0, r * 1.02); ctx.lineTo(-r * 0.56, -r * 0.12); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.9); ctx.lineTo(-r * 0.05, r * 0.82); ctx.lineTo(-r * 0.44, -r * 0.12); ctx.closePath();
      ctx.fill();
      return true;
    }
    case 'puck_obj': {
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.02, r * 0.56, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = c2; ctx.lineWidth = 3; ctx.stroke();
      return true;
    }
    case 'ice_skate': {
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.roundRect(-r * 0.55, -r * 0.82, r * 0.85, r * 1.15, 10); ctx.fill();
      ctx.beginPath(); ctx.roundRect(-r * 0.55, -r * 0.05, r * 1.35, r * 0.55, 12); ctx.fill();
      ctx.strokeStyle = c2; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-r * 0.65, r * 0.66); ctx.lineTo(r * 0.92, r * 0.66); ctx.stroke();
      return true;
    }
    case 'hockey_stick': {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = Math.max(8, r * 0.34);
      ctx.beginPath(); ctx.moveTo(-r * 0.82, -r * 0.78); ctx.lineTo(r * 0.18, r * 0.52); ctx.lineTo(r * 1.02, r * 0.45); ctx.stroke();
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = Math.max(5, r * 0.22);
      ctx.beginPath(); ctx.moveTo(-r * 0.82, -r * 0.78); ctx.lineTo(r * 0.18, r * 0.52); ctx.stroke();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = Math.max(6, r * 0.24);
      ctx.beginPath(); ctx.moveTo(r * 0.22, r * 0.52); ctx.lineTo(r * 1.02, r * 0.45); ctx.stroke();
      return true;
    }
    case 'hockey_player': {
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.roundRect(-r * 0.62, -r * 0.25, r * 1.24, r * 1.05, 12); ctx.fill();
      ctx.fillStyle = c3;
      ctx.beginPath(); ctx.arc(0, -r * 0.56, r * 0.46, 0, Math.PI * 2); ctx.fill();
      drawExpressiveEye(ctx, r * 0.16, -r * 0.56, r * 0.18, '#0f172a', npcEye);
      if (dangerous) drawAngryBrow(ctx, r * 0.16, -r * 0.8, r * 0.24);
      return true;
    }
    case 'goalie_net': {
      ctx.strokeStyle = c1; ctx.lineWidth = Math.max(4, r * 0.16);
      ctx.strokeRect(-r * 0.95, -r * 0.65, r * 1.9, r * 1.3);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.6;
      for (let g = -2; g <= 2; g++) {
        ctx.beginPath(); ctx.moveTo(g * r * 0.35, -r * 0.65); ctx.lineTo(g * r * 0.35, r * 0.65); ctx.stroke();
      }
      return true;
    }
    case 'zamboni_obj':
    case 'bus_obj':
    case 'truck_obj':
    case 'car_obj': {
      const isCar = e.shape === 'car_obj';
      const isBus = e.shape === 'bus_obj';
      const vG = ctx.createLinearGradient(0, -r * 0.75, 0, r * 0.55);
      vG.addColorStop(0, c1);
      vG.addColorStop(1, c2);
      ctx.fillStyle = vG;
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-r * 1.14, -r * (isCar ? 0.35 : 0.68), r * 2.28, r * (isCar ? 0.82 : 1.16), 12);
      ctx.fill();
      ctx.stroke();
      if (isCar) {
        ctx.beginPath(); ctx.roundRect(-r * 0.55, -r * 0.78, r * 1.15, r * 0.52, 10); ctx.fill(); ctx.stroke();
      }
      // Side windows & headlight glow!
      ctx.fillStyle = c3;
      if (isBus) {
        for (let w = -2; w <= 1; w++) {
          ctx.beginPath(); ctx.roundRect(w * r * 0.42 - r * 0.1, -r * 0.5, r * 0.32, r * 0.36, 4); ctx.fill();
        }
      } else {
        ctx.beginPath(); ctx.roundRect(r * 0.24, -r * 0.52, r * 0.7, r * 0.38, 6); ctx.fill();
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(r * 1.1, r * 0.16, r * 0.14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(-r * 0.64, r * 0.54, r * 0.31, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.64, r * 0.54, r * 0.31, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.arc(-r * 0.64, r * 0.54, r * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.64, r * 0.54, r * 0.12, 0, Math.PI * 2); ctx.fill();
      drawExpressiveEye(ctx, r * 0.66, -r * 0.32, r * 0.19, '#0f172a', npcEye);
      if (dangerous) drawAngryBrow(ctx, r * 0.66, -r * 0.56, r * 0.24);
      return true;
    }
    case 'pine_tree': {
      // Lush multi-tiered snow-frosted evergreen pine tree!
      ctx.fillStyle = '#78350f'; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-r * 0.18, r * 0.44, r * 0.36, r * 0.48, 4); ctx.fill(); ctx.stroke();
      for (const [ty, bw, th] of [[r * 0.48, r * 0.94, r * 0.72], [r * 0.08, r * 0.78, r * 0.68], [-r * 0.3, r * 0.6, r * 0.75]]) {
        const tg = ctx.createLinearGradient(0, ty - th, 0, ty);
        tg.addColorStop(0, '#4ade80'); tg.addColorStop(0.55, c1); tg.addColorStop(1, '#14532d');
        ctx.fillStyle = tg; ctx.strokeStyle = '#052e16'; ctx.lineWidth = Math.max(1.8, r * 0.07);
        ctx.beginPath(); ctx.moveTo(0, ty - th); ctx.lineTo(bw, ty); ctx.lineTo(-bw, ty); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(0, -r * 1.05); ctx.lineTo(r * 0.34, -r * 0.56); ctx.quadraticCurveTo(0, -r * 0.44, -r * 0.34, -r * 0.56); ctx.closePath(); ctx.fill();
      return true;
    }
    case 'chalet': {
      // Cozy glowing storybook alpine ski chalet with snow-laden roof & chimney puff!
      const wg = ctx.createLinearGradient(-r * 0.8, 0, r * 0.8, r * 0.8);
      wg.addColorStop(0, '#d97706'); wg.addColorStop(1, '#78350f');
      ctx.fillStyle = wg; ctx.strokeStyle = '#451a03'; ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.beginPath(); ctx.roundRect(-r * 0.82, -r * 0.12, r * 1.64, r * 0.92, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.moveTo(0, -r * 1.02); ctx.lineTo(r * 1.12, -r * 0.06); ctx.lineTo(-r * 1.12, -r * 0.06); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Thick fluffy white snow cap on roof
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(0, -r * 1.04); ctx.lineTo(r * 1.06, -r * 0.14); ctx.quadraticCurveTo(0, -r * 0.34, -r * 1.06, -r * 0.14); ctx.closePath(); ctx.fill();
      // Warm glowing amber cabin windows
      ctx.fillStyle = '#fef08a'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.8;
      ctx.fillRect(-r * 0.46, r * 0.12, r * 0.32, r * 0.32); ctx.strokeRect(-r * 0.46, r * 0.12, r * 0.32, r * 0.32);
      ctx.fillRect(r * 0.14, r * 0.12, r * 0.32, r * 0.32); ctx.strokeRect(r * 0.14, r * 0.12, r * 0.32, r * 0.32);
      return true;
    }
    case 'yeti': {
      const yg = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 0.96);
      yg.addColorStop(0, '#ffffff'); yg.addColorStop(0.65, c1); yg.addColorStop(1, '#38bdf8');
      ctx.fillStyle = yg; ctx.strokeStyle = '#0369a1'; ctx.lineWidth = Math.max(2.2, r * 0.08);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c2;
      ctx.beginPath(); ctx.ellipse(0, -r * 0.1, r * 0.58, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
      drawExpressiveEye(ctx, -r * 0.22, -r * 0.16, r * 0.22, '#0f172a', npcEye);
      drawExpressiveEye(ctx, r * 0.22, -r * 0.16, r * 0.22, '#0f172a', npcEye);
      if (dangerous) drawAngryBrow(ctx, 0, -r * 0.42, r * 0.45);
      return true;
    }
    case 'mountain_obj': {
      // Faceted sparkling crystal glacier peak with shaded ice face & snow cap!
      const mg = ctx.createLinearGradient(-r, -r, r, r);
      mg.addColorStop(0, '#7dd3fc'); mg.addColorStop(0.55, '#0284c7'); mg.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = mg; ctx.strokeStyle = '#082f49'; ctx.lineWidth = Math.max(2.2, r * 0.08);
      ctx.beginPath(); ctx.moveTo(0, -r * 1.08); ctx.lineTo(r * 1.08, r * 0.78); ctx.lineTo(-r * 1.08, r * 0.78); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(224, 249, 255, 0.42)';
      ctx.beginPath(); ctx.moveTo(0, -r * 1.04); ctx.lineTo(0, r * 0.76); ctx.lineTo(-r * 1.02, r * 0.76); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(0, -r * 1.08); ctx.lineTo(r * 0.46, -r * 0.24); ctx.lineTo(r * 0.18, -r * 0.36); ctx.lineTo(0, -r * 0.18); ctx.lineTo(-r * 0.2, -r * 0.36); ctx.lineTo(-r * 0.46, -r * 0.24); ctx.closePath(); ctx.fill();
      return true;
    }
    case 'cone': {
      // Crisp top-down bright orange-and-white striped traffic cone!
      ctx.fillStyle = '#ea580c'; ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = Math.max(2, r * 0.09);
      ctx.beginPath(); ctx.roundRect(-r * 0.82, -r * 0.82, r * 1.64, r * 1.64, 10); ctx.fill(); ctx.stroke();
      const cG = ctx.createRadialGradient(-r * 0.15, -r * 0.15, 2, 0, 0, r * 0.68);
      cG.addColorStop(0, '#fdba74'); cG.addColorStop(0.55, '#f97316'); cG.addColorStop(1, '#c2410c');
      ctx.fillStyle = cG;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(3, r * 0.14);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#431407';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2); ctx.fill();
      return true;
    }
    case 'skateboard':
    case 'scooter':
    case 'bike_obj': {
      // Crisp top-down painted skateboard / scooter with wheels & deck stripes!
      ctx.fillStyle = '#0f172a';
      for (const [wx, wy] of [[-0.55,-0.52],[0.55,-0.52],[-0.55,0.52],[0.55,0.52]]) {
        ctx.beginPath(); ctx.roundRect(wx * r - r * 0.16, wy * r - r * 0.12, r * 0.32, r * 0.24, 4); ctx.fill();
      }
      const dG = ctx.createLinearGradient(-r, -r * 0.4, r, r * 0.4);
      dG.addColorStop(0, c2); dG.addColorStop(0.5, c1); dG.addColorStop(1, c3);
      ctx.fillStyle = dG; ctx.strokeStyle = '#1e1b4b'; ctx.lineWidth = Math.max(2.2, r * 0.09);
      ctx.beginPath(); ctx.roundRect(-r * 1.04, -r * 0.44, r * 2.08, r * 0.88, r * 0.42); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.beginPath(); ctx.moveTo(-r * 0.62, 0); ctx.lineTo(r * 0.62, 0); ctx.stroke();
      return true;
    }
    case 'mailbox':
    case 'hydrant':
    case 'dumpster':
    case 'hotdog_cart':
    case 'picnic_table': {
      if (e.shape === 'hydrant') {
        const g = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 2, 0, 0, r * 0.88);
        g.addColorStop(0, '#fca5a5'); g.addColorStop(0.55, '#ef4444'); g.addColorStop(1, '#991b1b');
        ctx.fillStyle = g; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = Math.max(2.2, r * 0.1);
        ctx.beginPath(); ctx.roundRect(-r * 0.95, -r * 0.24, r * 1.9, r * 0.48, 6); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (e.shape === 'dumpster') {
        const g = ctx.createLinearGradient(-r, -r * 0.7, r, r * 0.7);
        g.addColorStop(0, '#4ade80'); g.addColorStop(0.5, '#16a34a'); g.addColorStop(1, '#14532d');
        ctx.fillStyle = g; ctx.strokeStyle = '#052e16'; ctx.lineWidth = Math.max(2.2, r * 0.1);
        ctx.beginPath(); ctx.roundRect(-r * 0.96, -r * 0.72, r * 1.92, r * 1.44, 10); ctx.fill(); ctx.stroke();
        // Twin dark plastic dumpster lid flaps + yellow recycling stripe!
        ctx.fillStyle = '#1e293b';
        ctx.beginPath(); ctx.roundRect(-r * 0.82, -r * 0.56, r * 0.74, r * 1.12, 6); ctx.fill();
        ctx.beginPath(); ctx.roundRect(r * 0.08, -r * 0.56, r * 0.74, r * 1.12, 6); ctx.fill();
        ctx.fillStyle = '#fde047'; ctx.fillRect(-r * 0.88, r * 0.48, r * 1.76, r * 0.16);
      } else if (e.shape === 'hotdog_cart') {
        // Festive top-down red-and-yellow striped umbrella cart!
        ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = Math.max(2, r * 0.09);
        for (let i = 0; i < 8; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#ef4444' : '#fde047';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, r * 0.96, (i * Math.PI) / 4, ((i + 1) * Math.PI) / 4);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else {
        const g = ctx.createLinearGradient(-r, -r * 0.7, r, r * 0.7);
        g.addColorStop(0, c1); g.addColorStop(1, c2);
        ctx.fillStyle = g; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = Math.max(2, r * 0.1);
        ctx.beginPath(); ctx.roundRect(-r * 0.88, -r * 0.65, r * 1.76, r * 1.24, 12); ctx.fill(); ctx.stroke();
        ctx.fillStyle = c3; ctx.fillRect(-r * 0.72, -r * 0.46, r * 1.44, r * 0.28);
      }
      return true;
    }
    case 'skyscraper': {
      ctx.fillStyle = c2;
      ctx.beginPath(); ctx.roundRect(-r * 0.62, -r * 1.15, r * 1.24, r * 2.2, 6); ctx.fill();
      ctx.fillStyle = c3;
      for (let ry = 0; ry < 5; ry++) {
        for (let cx = -1; cx <= 1; cx++) {
          ctx.fillRect(cx * r * 0.34 - r * 0.1, -r * 0.95 + ry * r * 0.4, r * 0.2, r * 0.24);
        }
      }
      return true;
    }
    case 'berry': {
      // Glossy plump blueberry with leafy star calyx & specular shine!
      const bg = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 0.95);
      bg.addColorStop(0, '#93c5fd'); bg.addColorStop(0.45, '#2563eb'); bg.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = bg; ctx.strokeStyle = '#172554'; ctx.lineWidth = Math.max(2, r * 0.09);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Cute 5-point green berry crown
      ctx.fillStyle = '#22c55e';
      drawStarShape(ctx, 0, -r * 0.78, r * 0.34, '#22c55e');
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.25, r * 0.26, r * 0.14, -0.5, 0, Math.PI * 2); ctx.fill();
      return true;
    }
    case 'dumpling': {
      // Adorable pleated steamed dim-sum dumpling with rosy cheeks & smiling eyes!
      const dg = ctx.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.1, 0, r * 0.1, r * 1.05);
      dg.addColorStop(0, '#fffbeb'); dg.addColorStop(0.65, '#fef3c7'); dg.addColorStop(1, '#d97706');
      ctx.fillStyle = dg; ctx.strokeStyle = '#92400e'; ctx.lineWidth = Math.max(2.2, r * 0.09);
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, r * 0.22);
      ctx.quadraticCurveTo(-r * 0.88, -r * 0.72, 0, -r * 0.88);
      ctx.quadraticCurveTo(r * 0.88, -r * 0.72, r * 0.95, r * 0.22);
      ctx.quadraticCurveTo(0, r * 0.78, -r * 0.95, r * 0.22);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Crimped top dumpling pleats
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.55)'; ctx.lineWidth = Math.max(2, r * 0.08); ctx.lineCap = 'round';
      for (const px of [-0.45, -0.18, 0.18, 0.45]) {
        ctx.beginPath(); ctx.moveTo(px * r, -r * 0.72); ctx.lineTo(px * r * 0.7, -r * 0.38); ctx.stroke();
      }
      // Rosy blush cheeks & cute eyes
      ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
      ctx.beginPath(); ctx.arc(-r * 0.46, r * 0.22, r * 0.14, 0, Math.PI * 2); ctx.arc(r * 0.46, r * 0.22, r * 0.14, 0, Math.PI * 2); ctx.fill();
      drawExpressiveEye(ctx, -r * 0.26, r * 0.02, r * 0.18, '#0f172a', npcEye);
      drawExpressiveEye(ctx, r * 0.26, r * 0.02, r * 0.18, '#0f172a', npcEye);
      return true;
    }
    case 'donut': {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2); ctx.fill();
      return true;
    }
    case 'cupcake': {
      ctx.fillStyle = c3;
      ctx.beginPath(); ctx.moveTo(-r * 0.68, 0); ctx.lineTo(r * 0.68, 0); ctx.lineTo(r * 0.5, r * 0.82); ctx.lineTo(-r * 0.5, r * 0.82); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.arc(0, -r * 0.15, r * 0.72, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(0, -r * 0.88, r * 0.2, 0, Math.PI * 2); ctx.fill();
      return true;
    }
    case 'taco': {
      ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(0, r * 0.15, r * 0.94, Math.PI, 0); ctx.fill();
      ctx.fillStyle = c1; ctx.beginPath(); ctx.arc(0, r * 0.28, r * 0.96, Math.PI, 0); ctx.fill();
      return true;
    }
    case 'burger': {
      ctx.fillStyle = c1; ctx.beginPath(); ctx.arc(0, -r * 0.15, r * 0.92, Math.PI, 0); ctx.fill();
      ctx.fillStyle = c2; ctx.fillRect(-r * 0.95, -r * 0.15, r * 1.9, r * 0.22);
      ctx.fillStyle = '#78350f'; ctx.fillRect(-r * 0.92, r * 0.06, r * 1.84, r * 0.28);
      ctx.fillStyle = c1; ctx.beginPath(); ctx.roundRect(-r * 0.9, r * 0.34, r * 1.8, r * 0.36, 10); ctx.fill();
      drawExpressiveEye(ctx, r * 0.34, -r * 0.45, r * 0.18, '#0f172a', npcEye);
      if (dangerous) drawAngryBrow(ctx, r * 0.34, -r * 0.68, r * 0.24);
      return true;
    }
    case 'pizza_slice': {
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.moveTo(r * 1.05, 0); ctx.lineTo(-r * 0.88, -r * 0.72); ctx.lineTo(-r * 0.88, r * 0.72); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c3; ctx.fillRect(-r * 0.98, -r * 0.74, r * 0.24, r * 1.48);
      ctx.fillStyle = c2;
      ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.2, r * 0.18, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.2, r * 0.14, r * 0.16, 0, Math.PI * 2); ctx.fill();
      return true;
    }
    case 'ferris_wheel':
    case 'rollercoaster': {
      ctx.rotate(t * 0.7);
      ctx.strokeStyle = c1; ctx.lineWidth = Math.max(4, r * 0.15);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.fillStyle = i % 2 === 0 ? c2 : c3;
        ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, r * 0.2, 0, Math.PI * 2); ctx.fill();
      }
      return true;
    }
    case 'lighthouse': {
      ctx.fillStyle = c2;
      ctx.beginPath(); ctx.moveTo(-r * 0.35, -r * 0.8); ctx.lineTo(r * 0.35, -r * 0.8); ctx.lineTo(r * 0.56, r * 0.95); ctx.lineTo(-r * 0.56, r * 0.95); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c1; ctx.fillRect(-r * 0.44, -r * 0.2, r * 0.88, r * 0.35);
      ctx.fillStyle = c3; ctx.beginPath(); ctx.arc(0, -r * 0.9, r * 0.3, 0, Math.PI * 2); ctx.fill();
      return true;
    }
    case 'flag_obj': {
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-r * 0.55, -r * 0.95); ctx.lineTo(-r * 0.55, r * 0.95); ctx.stroke();
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.roundRect(-r * 0.52, -r * 0.92, r * 1.25, r * 0.78, 6); ctx.fill();
      drawStarShape(ctx, r * 0.1, -r * 0.52, r * 0.24, c2);
      return true;
    }
    case 'country_blob':
    case 'vatican_obj':
    case 'italy_obj':
    case 'russia_obj': {
      // Richly painted geographic miniature relief country island (zero plain ovals!)
      ctx.save();
      function traceCountryShape() {
        ctx.beginPath();
        if (e.speciesId === 'brazil_npc') {
          ctx.moveTo(-r * 0.7, -r * 0.75); ctx.lineTo(r * 0.35, -r * 0.85); ctx.lineTo(r * 1.05, -r * 0.2);
          ctx.lineTo(r * 0.75, r * 0.65); ctx.lineTo(r * 0.05, r * 1.02); ctx.lineTo(-r * 0.55, r * 0.35);
          ctx.lineTo(-r * 0.95, -r * 0.15); ctx.closePath();
        } else if (e.speciesId === 'canada_npc') {
          ctx.moveTo(-r * 1.08, -r * 0.3); ctx.lineTo(-r * 0.55, -r * 0.88); ctx.lineTo(r * 0.2, -r * 0.65);
          ctx.lineTo(r * 0.95, -r * 0.78); ctx.lineTo(r * 1.08, r * 0.15); ctx.lineTo(r * 0.42, r * 0.72);
          ctx.lineTo(-r * 0.65, r * 0.68); ctx.closePath();
        } else {
          // Charming coastal island principality (Monaco / Mediterranean islet!)
          ctx.moveTo(-r * 0.95, -r * 0.18); ctx.lineTo(-r * 0.52, -r * 0.76); ctx.lineTo(r * 0.38, -r * 0.68);
          ctx.lineTo(r * 0.98, -r * 0.08); ctx.lineTo(r * 0.62, r * 0.68); ctx.lineTo(-r * 0.42, r * 0.74); ctx.closePath();
        }
      }
      // Turquoise shallow-water halo
      traceCountryShape();
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)'; ctx.lineWidth = Math.max(7, r * 0.26); ctx.lineJoin = 'round'; ctx.stroke();
      const g = ctx.createLinearGradient(-r, -r, r, r);
      g.addColorStop(0, c1); g.addColorStop(0.55, c2); g.addColorStop(1, c3);
      ctx.fillStyle = g; ctx.fill();
      // Golden parchment coastline outline
      ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = Math.max(3, r * 0.12); ctx.stroke();
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.6; ctx.stroke();
      // Tiny flag star badge + cute Pixar eyes
      drawExpressiveEye(ctx, -r * 0.22, -r * 0.1, r * 0.22, '#0f172a', npcEye);
      drawExpressiveEye(ctx, r * 0.3, -r * 0.1, r * 0.22, '#0f172a', npcEye);
      if (dangerous) drawAngryBrow(ctx, r * 0.04, -r * 0.38, r * 0.48);
      ctx.restore();
      return true;
    }
    case 'seagull_obj': {
      ctx.strokeStyle = c1; ctx.lineWidth = Math.max(4, r * 0.2); ctx.lineCap = 'round';
      const fl = Math.sin(e.phase * 1.4) * r * 0.45;
      ctx.beginPath(); ctx.moveTo(-r * 0.95, fl); ctx.quadraticCurveTo(-r * 0.45, -r * 0.45, 0, 0);
      ctx.quadraticCurveTo(r * 0.45, -r * 0.45, r * 0.95, fl); ctx.stroke();
      return true;
    }
    case 'kite_obj': {
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.78, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.78, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = c2; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.moveTo(-r * 0.78, 0); ctx.lineTo(r * 0.78, 0); ctx.stroke();
      return true;
    }
    case 'cloud_obj': {
      const cg = ctx.createLinearGradient(0, -r * 0.7, 0, r * 0.6);
      cg.addColorStop(0, '#fffef7'); cg.addColorStop(0.6, '#ffedd5'); cg.addColorStop(1, '#fbcfe8');
      ctx.fillStyle = cg;
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(-r * 0.45, r * 0.1, r * 0.48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -r * 0.18, r * 0.56, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(r * 0.48, r * 0.1, r * 0.46, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      return true;
    }
    case 'plane_obj': {
      // Painterly shaded fallback toy airplane with warm specular highlights, ink contour & propeller!
      const wingG = ctx.createLinearGradient(0, -r, 0, r);
      wingG.addColorStop(0, '#fef08a'); wingG.addColorStop(0.5, c2); wingG.addColorStop(1, '#b45309');
      ctx.fillStyle = wingG;
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.15, -r * 0.15);
      ctx.lineTo(-r * 0.58, -r * 0.96);
      ctx.lineTo(r * 0.08, -r * 0.96);
      ctx.lineTo(r * 0.32, -r * 0.15);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.92, -r * 0.1);
      ctx.lineTo(-r * 1.24, -r * 0.62);
      ctx.lineTo(-r * 0.72, -r * 0.1);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      const bodyG = ctx.createLinearGradient(0, -r * 0.4, 0, r * 0.4);
      bodyG.addColorStop(0, '#ffffff'); bodyG.addColorStop(0.45, c1); bodyG.addColorStop(1, '#475569');
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.22, r * 0.38, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(r * 0.58, -r * 0.1, r * 0.32, r * 0.16, 0.15, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = wingG;
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, r * 0.1);
      ctx.lineTo(-r * 0.45, r * 0.78);
      ctx.lineTo(r * 0.15, r * 0.78);
      ctx.lineTo(r * 0.35, r * 0.1);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      return true;
    }
    case 'castle_obj': {
      // Storybook Floating Cloud-Castle perched on a fluffy sunlit puff with golden spires & waving flags!
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 2;
      for (const [cx, cy, cr] of [[-0.58, 0.58, 0.36], [0, 0.66, 0.44], [0.58, 0.58, 0.36]]) {
        ctx.beginPath(); ctx.arc(cx * r, cy * r, cr * r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      const wallG = ctx.createLinearGradient(-r * 0.7, -r * 0.3, r * 0.7, r * 0.6);
      wallG.addColorStop(0, '#fffbeb'); wallG.addColorStop(0.55, c1); wallG.addColorStop(1, '#f59e0b');
      ctx.fillStyle = wallG; ctx.strokeStyle = '#92400e'; ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.beginPath(); ctx.roundRect(-r * 0.74, -r * 0.22, r * 1.48, r * 0.82, 8); ctx.fill(); ctx.stroke();
      // Central tall keep & side turrets
      ctx.fillRect(-r * 0.24, -r * 0.68, r * 0.48, r * 0.52);
      ctx.strokeRect(-r * 0.24, -r * 0.68, r * 0.48, r * 0.52);
      // Conical violet-rose fairytale spires + waving golden flags!
      for (const [tx, ty, tw, th] of [[-r * 0.58, -r * 0.22, r * 0.48, r * 0.58], [0, -r * 0.68, r * 0.58, r * 0.62], [r * 0.58, -r * 0.22, r * 0.48, r * 0.58]]) {
        ctx.fillStyle = c2;
        ctx.beginPath(); ctx.moveTo(tx, ty - th); ctx.lineTo(tx + tw * 0.5, ty); ctx.lineTo(tx - tw * 0.5, ty); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Tiny fluttering pennant flag!
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.moveTo(tx, ty - th); ctx.lineTo(tx + r * 0.26, ty - th + r * 0.1); ctx.lineTo(tx, ty - th + r * 0.2); ctx.closePath(); ctx.fill();
      }
      // Arched glowing royal portal door
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(0, r * 0.24, r * 0.2, Math.PI, 0); ctx.lineTo(r * 0.2, r * 0.58); ctx.lineTo(-r * 0.2, r * 0.58); ctx.closePath(); ctx.fill();
      return true;
    }
    case 'nebula_obj':
    case 'filament_obj': {
      // Lush Jewel-Toned Nebula Cloud + Sparkling 5-Star Constellation Cluster!
      const pts = [
        [-0.6, -0.3, 0.28],
        [0.06, -0.56, 0.34],
        [0.64, -0.1, 0.26],
        [0.24, 0.5, 0.3],
        [-0.44, 0.38, 0.24],
      ];
      const g = ctx.createRadialGradient(0, 0, r * 0.06, 0, 0, r * 1.12);
      g.addColorStop(0, 'rgba(255, 240, 200, 0.62)');
      g.addColorStop(0.38, 'rgba(244, 114, 182, 0.44)');
      g.addColorStop(0.72, 'rgba(56, 248, 255, 0.26)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(224, 249, 255, 0.85)';
      ctx.lineWidth = Math.max(2, r * 0.06);
      ctx.beginPath();
      pts.forEach(([px, py], idx) => {
        if (idx === 0) ctx.moveTo(px * r, py * r);
        else ctx.lineTo(px * r, py * r);
      });
      ctx.closePath();
      ctx.stroke();
      pts.forEach(([px, py, sr], idx) => {
        drawStarShape(ctx, px * r, py * r, sr * r, idx % 2 === 0 ? c3 : '#ffffff');
      });
      return true;
    }
    case 'pulsar_obj': {
      ctx.rotate(t * 2.2);
      const jG = ctx.createLinearGradient(0, -r * 1.55, 0, r * 1.55);
      jG.addColorStop(0, 'rgba(56,248,255,0)');
      jG.addColorStop(0.35, 'rgba(56,248,255,0.82)');
      jG.addColorStop(0.5, '#ffffff');
      jG.addColorStop(0.65, 'rgba(192,132,252,0.82)');
      jG.addColorStop(1, 'rgba(192,132,252,0)');
      ctx.fillStyle = jG;
      ctx.beginPath();
      ctx.moveTo(-r * 0.18, -r * 1.55); ctx.lineTo(r * 0.18, -r * 1.55);
      ctx.lineTo(r * 0.07, 0); ctx.lineTo(r * 0.18, r * 1.55);
      ctx.lineTo(-r * 0.18, r * 1.55); ctx.lineTo(-r * 0.07, 0); ctx.closePath();
      ctx.fill();
      const cG = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 0.85);
      cG.addColorStop(0, '#ffffff');
      cG.addColorStop(0.45, c1);
      cG.addColorStop(1, 'rgba(56,248,255,0)');
      ctx.fillStyle = cG;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2); ctx.fill();
      return true;
    }
    case 'mini_bh_obj': {
      // Luminous Swirling Wormhole Star Jewel (ZERO flat solid-black placeholder discs!)
      ctx.rotate(t * 1.5);
      const glow = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.12);
      glow.addColorStop(0, '#fffce0');
      glow.addColorStop(0.45, 'rgba(255, 180, 70, 0.72)');
      glow.addColorStop(0.78, 'rgba(217, 70, 239, 0.32)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = Math.max(2.4, r * 0.12);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.94, r * 0.34, 0.35, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#38f8ff';
      ctx.lineWidth = Math.max(2, r * 0.09);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.86, r * 0.32, -0.55, 0, Math.PI * 2); ctx.stroke();
      drawStarShape(ctx, 0, 0, r * 0.44, '#ffffff');
      return true;
    }
    case 'universe_obj': {
      // Iridescent Crystal Soap-Bubble Universe cradling a miniature Ringed Saturn Planet & Sparkling Stars!
      const aura = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.25);
      aura.addColorStop(0, 'rgba(244, 114, 182, 0.42)'); aura.addColorStop(1, 'rgba(56, 248, 255, 0)');
      ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2); ctx.fill();
      const g = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.08, 0, 0, r * 0.98);
      g.addColorStop(0, 'rgba(255,255,255,0.92)');
      g.addColorStop(0.42, 'rgba(56, 248, 255, 0.48)');
      g.addColorStop(0.78, 'rgba(168, 85, 247, 0.68)');
      g.addColorStop(1, 'rgba(253, 224, 71, 0.90)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 252, 220, 0.95)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      // Miniature glowing Ringed Planet & twin stars inside!
      ctx.fillStyle = '#fb923c';
      ctx.beginPath(); ctx.arc(r * 0.12, r * 0.14, r * 0.26, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(r * 0.12, r * 0.14, r * 0.46, r * 0.14, -0.35, 0, Math.PI * 2); ctx.stroke();
      drawStarShape(ctx, -r * 0.38, -r * 0.28, r * 0.24, '#fff9c4');
      drawStarShape(ctx, r * 0.42, -r * 0.34, r * 0.16, '#38f8ff');
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.34, -r * 0.36, r * 0.24, r * 0.1, -0.7, 0, Math.PI * 2);
      ctx.fill();
      return true;
    }
    default:
      return false;
  }
}
