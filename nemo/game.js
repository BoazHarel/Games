(function () {
  'use strict';

  const NEMO = (globalThis.NEMO = globalThis.NEMO || {});

  const SAVE_KEY = 'nemo.v1';
  const GRAVITY = 420;
  const TERMINAL_SINK = 190;
  const LOGICAL_H = 720;

  const hasDoc = typeof document !== 'undefined';
  const hasWin = typeof window !== 'undefined';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq <= 0.0001) {
      return { dist: Math.hypot(px - x1, py - y1), qx: x1, qy: y1, tx: 1, ty: 0 };
    }
    const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
    const qx = x1 + t * dx;
    const qy = y1 + t * dy;
    const len = Math.sqrt(lenSq);
    return {
      dist: Math.hypot(px - qx, py - qy),
      qx,
      qy,
      tx: dx / len,
      ty: dy / len
    };
  }

  function getScenes() {
    if (NEMO.Levels && Array.isArray(NEMO.Levels.SCENES) && NEMO.Levels.SCENES.length) {
      return NEMO.Levels.SCENES;
    }
    return [
      { id: 'reef', title: 'Coral Reef', icon: '🐠' },
      { id: 'jelly', title: 'Jellyfish Bounce', icon: '🪼' },
      { id: 'shark', title: "Bruce's Chase", icon: '🦈' },
      { id: 'eac', title: 'EAC Current', icon: '🐢' },
      { id: 'volcano', title: 'Wannahockaloogie', icon: '🌋' }
    ];
  }

  function getSceneKey(scene, idx) {
    return (scene && (scene.id || scene.key)) || ('scene' + idx);
  }

  function buildFallbackLevel(idx) {
    return {
      id: getSceneKey(getScenes()[idx], idx),
      title: getScenes()[idx]?.title || 'Coral Reef',
      width: 3200,
      surfaceY: 64,
      groundY: (x) => 630 + Math.sin(x * 0.006) * 18,
      platforms: [],
      bouncers: [],
      geysers: [],
      rings: [],
      currents: [],
      pearls: [],
      chests: [],
      friends: [],
      goal: { x: 3000, y: 420, radius: 95 }
    };
  }

  function buildLevel(idx) {
    if (NEMO.Levels && typeof NEMO.Levels.build === 'function') {
      return NEMO.Levels.build(idx);
    }
    return buildFallbackLevel(idx);
  }

  // ==================== Save State ====================
  function createDefaultSave() {
    const scenes = {};
    const list = getScenes();
    for (let i = 0; i < list.length; i++) {
      scenes[getSceneKey(list[i], i)] = { stars: 0, friends: 0 };
    }
    if (!scenes.reef) scenes.reef = { stars: 0, friends: 0 };
    return {
      audioMode: 2,
      lastScene: 0,
      scenes
    };
  }

  function loadSave() {
    const def = createDefaultSave();
    try {
      if (typeof localStorage === 'undefined') return def;
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return def;
      const merged = {
        audioMode: typeof parsed.audioMode === 'number' ? clamp(parsed.audioMode, 0, 2) : 2,
        lastScene: typeof parsed.lastScene === 'number'
          ? clamp(Math.floor(parsed.lastScene), 0, Math.max(0, getScenes().length - 1))
          : 0,
        scenes: { ...def.scenes }
      };
      if (parsed.scenes && typeof parsed.scenes === 'object') {
        for (const k of Object.keys(parsed.scenes)) {
          const entry = parsed.scenes[k];
          if (entry && typeof entry === 'object') {
            merged.scenes[k] = {
              stars: Number(entry.stars) || 0,
              friends: Number(entry.friends) || 0
            };
          }
        }
      }
      return merged;
    } catch (_) {
      return def;
    }
  }

  function writeSave() {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch (_) {
      // Ignore storage quota or private mode errors
    }
  }

  const save = loadSave();

  // ==================== Core State ====================
  let currentSceneIndex = clamp(save.lastScene || 0, 0, Math.max(0, getScenes().length - 1));
  let pearlCombo = 0;
  let pearlComboTimer = 0;
  let idleTimer = 0;
  let speechTimer = null;
  let winTimers = [];
  let trail = [];
  let lastHudPearlCount = -1;
  let lastHudFriendMask = '';
  let pendingSpeechKind = null;

  const cam = {
    x: 0,
    y: 0,
    w: 1280,
    h: LOGICAL_H,
    shake: 0
  };

  const state = {
    t: 0,
    mode: 'menu',
    L: null,
    nemo: {
      x: 160,
      y: 360,
      vx: 0,
      vy: 0,
      r: 26,
      facing: 1,
      angle: 0,
      tailPhase: 0,
      luckyFinPhase: 0,
      boostTimer: 0,
      shieldTimer: 0,
      squash: 0,
      blinkTimer: 2,
      mood: 'happy',
      onGround: false,
      inCurrent: false,
      volcanoLaunch: 0
    },
    dory: null,
    followers: [],
    shark: null,
    sharkThreat: 0,
    touchTarget: null,
    particles: [],
    pearlCount: 0,
    friendsFound: 0
  };

  function safeGroundY(L, x) {
    if (L && typeof L.groundY === 'function') return L.groundY(x);
    return 630;
  }

  function resetEntitiesForLevel(L, sceneIdx, isMenuDemo) {
    state.L = L;
    state.particles = [];
    state.touchTarget = null;
    state.pearlCount = 0;
    state.friendsFound = 0;
    state.followers = [];
    state.sharkThreat = 0;
    pearlCombo = 0;
    pearlComboTimer = 0;
    idleTimer = 0;
    trail = [];
    lastHudPearlCount = -1;
    lastHudFriendMask = '';
    cam.shake = 0;

    const spawnX = L.spawn && typeof L.spawn.x === 'number' ? L.spawn.x : 150;
    const defaultSpawnY = safeGroundY(L, spawnX) - 140;
    const spawnY = L.spawn && typeof L.spawn.y === 'number'
      ? L.spawn.y
      : clamp(defaultSpawnY, (L.surfaceY ?? 64) + 80, 480);

    state.nemo = {
      x: spawnX,
      y: spawnY,
      vx: 0,
      vy: 0,
      r: 26,
      facing: 1,
      angle: 0,
      tailPhase: 0,
      luckyFinPhase: 0,
      boostTimer: 0,
      shieldTimer: 0,
      squash: 0,
      blinkTimer: 2,
      mood: 'happy',
      onGround: false,
      inCurrent: false,
      volcanoLaunch: 0
    };

    // Dory companion setup
    if (L.hasDory && L.doryJoinX != null && L.doryJoinX > 0 && !isMenuDemo) {
      const dx = L.doryJoinX;
      const dy = L.doryJoinY != null ? L.doryJoinY : clamp(safeGroundY(L, dx) - 160, 140, 440);
      state.dory = {
        active: true,
        joined: false,
        x: dx,
        y: dy,
        vx: 0,
        vy: 0,
        facing: -1,
        tailPhase: 0,
        mood: 'happy'
      };
    } else if (!isMenuDemo && (L.hasDory || L.doryStartsJoined)) {
      state.dory = {
        active: true,
        joined: true,
        x: spawnX - 72,
        y: spawnY - 16,
        vx: 0,
        vy: 0,
        facing: 1,
        tailPhase: 0,
        mood: 'happy'
      };
    } else {
      state.dory = null;
    }

    // Bruce Shark Chase setup
    if (!isMenuDemo && L.sharkScript) {
      const sc = L.sharkScript;
      state.shark = {
        state: 'waiting',
        x: sc.startX ?? 320,
        y: sc.startY ?? 390,
        vx: 0,
        vy: 0,
        jawOpen: 0.12,
        chompTimer: 1.5,
        introTimer: 0,
        stunTimer: 0,
        bonkTimer: 0,
        anchorX: sc.anchorX ?? sc.startX ?? 320,
        anchorY: sc.anchorY ?? sc.startY ?? 390,
        chumX: sc.chumX ?? (sc.startX ?? 320) - 90,
        chumY: sc.chumY ?? (sc.startY ?? 390) + 40
      };
    } else {
      state.shark = null;
    }

    if (L.volcanoScript) {
      L.volcanoScript.triggered = false;
    }

    const isChase = Boolean(state.shark);
    const targetCamX = clamp(
      state.nemo.x - cam.w * (isChase ? 0.40 : 0.34),
      0,
      Math.max(0, (L.width || 3200) - cam.w)
    );
    cam.x = targetCamX;
    cam.y = 0;

    if (NEMO.Audio && typeof NEMO.Audio.setSharkIntensity === 'function') {
      NEMO.Audio.setSharkIntensity(0);
    }
  }

  // ==================== Particle Helpers ====================
  const SPARKLE_COLORS = ['#ffe761', '#7ef4ff', '#ff94d6', '#98ff98', '#ffffff'];

  function addParticle(p) {
    if (state.particles.length >= 190) {
      state.particles.shift();
    }
    state.particles.push(p);
  }

  function spawnBubble(x, y, vx, vy, r, maxLife) {
    addParticle({
      kind: 'bubble',
      x,
      y,
      vx: vx || (Math.random() - 0.5) * 40,
      vy: vy || -(45 + Math.random() * 55),
      r: r || (4 + Math.random() * 6),
      size: r || 6,
      color: '#d8fbff',
      alpha: 0.85,
      life: maxLife || (0.8 + Math.random() * 0.7),
      maxLife: maxLife || 1.2,
      age: 0,
      rot: 0,
      vrot: 0
    });
  }

  function spawnBurst(kind, x, y, count, speed, customColor) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = (speed || 150) * (0.55 + Math.random() * 0.75);
      const maxLife = 0.65 + Math.random() * 0.55;
      const r = kind === 'bubble' ? 5 + Math.random() * 7 : 6 + Math.random() * 6;
      addParticle({
        kind,
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (kind === 'bubble' ? 40 : 20),
        r,
        size: r,
        color: customColor || SPARKLE_COLORS[i % SPARKLE_COLORS.length],
        alpha: 1,
        life: maxLife,
        maxLife,
        age: 0,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 6
      });
    }
  }

  function updateParticles(dt) {
    const arr = state.particles;
    for (let i = arr.length - 1; i >= 0; i--) {
      const p = arr[i];
      p.age += dt;
      p.life -= dt;
      if (p.life <= 0) {
        arr.splice(i, 1);
        continue;
      }
      if (p.kind === 'bubble' || p.kind === 'ring') {
        p.vy -= 55 * dt;
        p.vx += Math.sin(state.t * 6 + i) * 14 * dt;
      } else if (p.kind === 'splash') {
        p.vy += 320 * dt;
      } else {
        p.vx *= Math.exp(-2.2 * dt);
        p.vy *= Math.exp(-2.2 * dt);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += (p.vrot || 0) * dt;
      p.alpha = clamp(p.life / (p.maxLife || 1), 0, 1);
    }
  }

  // ==================== Input State ====================
  const keys = Object.create(null);
  let stickPointerId = null;
  let stickX = 0;
  let stickY = 0;
  let swimPointerId = null;
  let swimHeld = false;
  let canvasPointerId = null;

  function markActiveInput() {
    idleTimer = 0;
    if (hasDoc && dom.tutorHand) {
      dom.tutorHand.classList.add('hidden');
    }
  }

  function getKeyboardAxes() {
    let kx = 0;
    let ky = 0;
    if (keys.ArrowLeft || keys.KeyA) kx -= 1;
    if (keys.ArrowRight || keys.KeyD) kx += 1;
    if (keys.ArrowUp || keys.KeyW) ky -= 1;
    if (keys.ArrowDown || keys.KeyS) ky += 1;
    if (kx !== 0 && ky !== 0) {
      const inv = 1 / Math.SQRT2;
      kx *= inv;
      ky *= inv;
    }
    return { kx, ky };
  }

  function triggerSwim() {
    if (state.mode !== 'play') return;
    markActiveInput();
    if (NEMO.Audio && typeof NEMO.Audio.init === 'function') NEMO.Audio.init();

    const n = state.nemo;
    n.vy = Math.max(-380, Math.min(n.vy, 0) - 310);
    n.vx = clamp(n.vx + n.facing * 135, -480, 480);
    n.luckyFinPhase += 2.2;
    n.squash = 0.5;

    for (let i = 0; i < 7; i++) {
      spawnBubble(
        n.x - n.facing * 16 + (Math.random() - 0.5) * 18,
        n.y + 8 + (Math.random() - 0.5) * 18,
        -n.facing * (45 + Math.random() * 65),
        -(30 + Math.random() * 70),
        4 + Math.random() * 5,
        0.65 + Math.random() * 0.45
      );
    }

    if (NEMO.Audio && typeof NEMO.Audio.sfx === 'function') {
      NEMO.Audio.sfx('swim');
    }
  }

  // ==================== Physics & Gameplay Step ====================
  function collectPearl(p) {
    p.taken = true;
    state.pearlCount++;
    pearlCombo = (pearlCombo + 1) % 13;
    pearlComboTimer = 1.6;
    if (NEMO.Audio && typeof NEMO.Audio.sfx === 'function') {
      NEMO.Audio.sfx('pearl', pearlCombo);
    }
    spawnBurst('sparkle', p.x, p.y, 7, 130, '#fff7a8');
  }

  function findFriend(f) {
    if (f.found) return;
    f.found = true;
    state.friendsFound++;
    if (NEMO.Audio && typeof NEMO.Audio.sfx === 'function') {
      NEMO.Audio.sfx('friend');
    }
    if (NEMO.Audio && typeof NEMO.Audio.say === 'function' && f.line) {
      pendingSpeechKind = f.kind || f.id || 'nemo';
      NEMO.Audio.say(f.line, { who: f.who || f.kind, force: true });
    }
    const isPearlOctopus = f.kind === 'pearl';
    spawnBurst('heart', f.x, f.y - 12, 12, 175, isPearlOctopus ? '#ff7ac6' : '#ffe36e');
    spawnBurst('star', f.x, f.y - 12, 8, 190, '#8cf5ff');

    if (f.follow) {
      state.followers.push({
        kind: f.kind,
        name: f.name || f.kind,
        x: f.x,
        y: f.y,
        vx: 0,
        vy: 0,
        facing: state.nemo.facing,
        tailPhase: 0,
        mood: 'happy'
      });
    }

    syncHud(true);
  }

  function updateTrail() {
    const n = state.nemo;
    if (trail.length === 0) {
      trail.push({ x: n.x, y: n.y });
      return;
    }
    const head = trail[0];
    if (Math.hypot(n.x - head.x, n.y - head.y) >= 8) {
      trail.unshift({ x: n.x, y: n.y });
      if (trail.length > 96) trail.pop();
    }
  }

  function steerCompanion(comp, targetX, targetY, dt) {
    const dx = targetX - comp.x;
    const dy = targetY - comp.y;
    const dist = Math.hypot(dx, dy);
    const maxSpd = 380;
    const desiredVx = dist > 6 ? clamp(dx * 5.2, -maxSpd, maxSpd) : 0;
    const desiredVy = dist > 6 ? clamp(dy * 5.2, -maxSpd, maxSpd) : 0;
    comp.vx = lerp(comp.vx, desiredVx, Math.min(1, dt * 8));
    comp.vy = lerp(comp.vy, desiredVy, Math.min(1, dt * 8));
    comp.x += comp.vx * dt;
    comp.y += comp.vy * dt;
    if (Math.abs(comp.vx) > 16) comp.facing = comp.vx >= 0 ? 1 : -1;
    comp.tailPhase += dt * (4.5 + Math.hypot(comp.vx, comp.vy) * 0.03);
  }

  function updateCompanions(dt) {
    const n = state.nemo;
    if (state.dory && state.dory.active) {
      const d = state.dory;
      if (!d.joined) {
        d.tailPhase += dt * 4.2;
        d.y += Math.sin(state.t * 2.5) * 12 * dt;
        d.facing = n.x >= d.x ? 1 : -1;
        if (Math.hypot(n.x - d.x, n.y - d.y) < 130) {
          d.joined = true;
          d.mood = 'excited';
          if (NEMO.Audio && typeof NEMO.Audio.sfx === 'function') NEMO.Audio.sfx('friend');
          if (NEMO.Audio && typeof NEMO.Audio.say === 'function') {
            NEMO.Audio.say("Hi! I'm Dory! Just keep swimming!", { who: 'dory', force: true });
          }
          spawnBurst('heart', d.x, d.y - 10, 10, 150, '#72e8ff');
        }
      } else {
        const sampleIdx = Math.min(trail.length - 1, 9);
        const pt = trail[sampleIdx];
        const tx = pt ? pt.x - n.facing * 24 : n.x - n.facing * 75;
        const ty = (pt ? pt.y : n.y) - 14 + Math.sin(state.t * 3.1) * 8;
        steerCompanion(d, tx, ty, dt);
        d.mood = state.sharkThreat > 0.6 ? 'surprised' : 'happy';
      }
    }

    for (let i = 0; i < state.followers.length; i++) {
      const f = state.followers[i];
      const idx = Math.min(trail.length - 1, 16 + i * 8);
      const pt = trail[idx];
      const tx = pt ? pt.x - n.facing * (28 + i * 22) : n.x - n.facing * (120 + i * 52);
      const ty = (pt ? pt.y : n.y) + Math.sin(state.t * 2.8 + i) * 12;
      steerCompanion(f, tx, ty, dt);
    }
  }

  function updateShark(dt) {
    const s = state.shark;
    const L = state.L;
    if (!s || !L || !L.sharkScript) return;

    const sc = L.sharkScript;
    const n = state.nemo;
    const triggerX = sc.triggerX ?? 400;
    const archX = sc.archX ?? 3920;
    const idealGap = sc.idealGap ?? 250;
    const maxGap = sc.maxGap ?? 355;
    const minGap = sc.minGap ?? 145;

    if (s.state === 'waiting') {
      s.y = (sc.startY ?? 390) + Math.sin(state.t * 2.2) * 10;
      s.jawOpen = 0.1 + 0.06 * Math.sin(state.t * 3);
      if (n.x >= triggerX) {
        s.state = 'intro';
        s.introTimer = 1.1;
        cam.shake = Math.max(cam.shake, 10);
        if (NEMO.Audio && typeof NEMO.Audio.sfx === 'function') NEMO.Audio.sfx('sharkIntro');
        if (NEMO.Audio && typeof NEMO.Audio.say === 'function') {
          NEMO.Audio.say("HEEEERE'S BRUCEY!! Swim fast!", { who: 'bruce', force: true });
        }
      }
      return;
    }

    if (s.state === 'intro') {
      s.introTimer -= dt;
      s.jawOpen = 0.6 + 0.35 * Math.sin(state.t * 14);
      if (s.introTimer <= 0) {
        s.state = 'chasing';
      }
      return;
    }

    if (s.state === 'chasing') {
      if (n.x >= archX) {
        s.state = 'bonked';
        s.x = archX - 55;
        s.vx = 0;
        s.vy = 0;
        s.bonkTimer = 10;
        s.jawOpen = 0.2;
        state.sharkThreat = 0;
        cam.shake = Math.max(cam.shake, 14);
        if (NEMO.Audio) {
          NEMO.Audio.setSharkIntensity?.(0);
          NEMO.Audio.sfx?.('sharkBonk');
          NEMO.Audio.say?.("BONK! G'day little mate, you're too fast! Bye-bye!", {
            who: 'bruce',
            force: true
          });
          NEMO.Audio.startMusic?.('reef');
        }
        spawnBurst('star', s.x + 25, s.y - 25, 16, 210, '#ffe45e');
        spawnBurst('bubble', s.x + 25, s.y - 10, 14, 180, '#d8fbff');
        return;
      }

      if (s.stunTimer > 0) s.stunTimer = Math.max(0, s.stunTimer - dt);

      const gap = n.x - s.x;
      let targetVx;
      if (s.stunTimer > 0) {
        targetVx = Math.max(60, n.vx * 0.35);
      } else if (gap > maxGap) {
        targetVx = Math.max(330, n.vx + (gap - idealGap) * 1.45);
      } else if (gap > idealGap) {
        targetVx = Math.max(210, n.vx + (gap - idealGap) * 0.85);
      } else {
        targetVx = Math.max(150, n.vx * 0.85 + 42);
      }

      s.vx = lerp(s.vx, clamp(targetVx, 50, 560), Math.min(1, dt * 4.5));
      s.x += s.vx * dt;

      const targetY = clamp(n.y - 8, (L.surfaceY ?? 64) + 60, safeGroundY(L, s.x) - 55);
      s.vy = (targetY - s.y) * 2.6;
      s.y += s.vy * dt;

      s.chompTimer -= dt;
      if (s.chompTimer <= 0) {
        s.chompTimer = 1.5 + Math.random() * 0.9;
        s.jawOpen = 1.0;
        cam.shake = Math.max(cam.shake, 3.5);
        if (NEMO.Audio && typeof NEMO.Audio.sfx === 'function') NEMO.Audio.sfx('chomp');
      } else {
        s.jawOpen = Math.max(0.1, s.jawOpen - dt * 2.2);
      }

      state.sharkThreat = clamp(1 - (gap - minGap) / Math.max(1, maxGap - minGap), 0, 1);
      if (NEMO.Audio && typeof NEMO.Audio.setSharkIntensity === 'function') {
        NEMO.Audio.setSharkIntensity(state.sharkThreat);
      }

      // Toddler Safety Net: never lose!
      if (gap < minGap && s.stunTimer <= 0) {
        s.stunTimer = 1.8;
        n.shieldTimer = 1.8;
        n.boostTimer = Math.max(n.boostTimer, 1.1);
        n.vx = Math.max(n.vx, 500);
        n.facing = 1;
        n.squash = 0.55;
        cam.shake = Math.max(cam.shake, 8);
        if (NEMO.Audio) {
          NEMO.Audio.sfx?.('sharkBump');
          NEMO.Audio.say?.('Whoa! Fish are friends, not food! Oopsie!', {
            who: 'bruce',
            force: true
          });
        }
        spawnBurst('bubble', n.x, n.y, 16, 220, '#9bf3ff');
      }
      return;
    }

    if (s.state === 'bonked') {
      s.bonkTimer = Math.max(0, s.bonkTimer - dt);
      state.sharkThreat = 0;
    }
  }

  function completeLevel() {
    if (state.mode === 'win') return;
    state.mode = 'win';
    state.sharkThreat = 0;
    if (NEMO.Audio && typeof NEMO.Audio.setSharkIntensity === 'function') {
      NEMO.Audio.setSharkIntensity(0);
    }

    const stars = clamp(
      1 + (state.pearlCount >= 12 ? 1 : 0) + (state.friendsFound >= 2 ? 1 : 0),
      1,
      3
    );

    const scenes = getScenes();
    const sceneDef = scenes[currentSceneIndex] || {};
    const sceneId = getSceneKey(sceneDef, currentSceneIndex);
    const prev = save.scenes[sceneId] || { stars: 0, friends: 0 };
    save.scenes[sceneId] = {
      stars: Math.max(prev.stars || 0, stars),
      friends: Math.max(prev.friends || 0, state.friendsFound)
    };
    save.lastScene = (currentSceneIndex + 1) % scenes.length;
    writeSave();

    if (NEMO.Audio && typeof NEMO.Audio.sfx === 'function') {
      NEMO.Audio.sfx('win');
    }

    const isLast = currentSceneIndex === scenes.length - 1;
    const goal = state.L && state.L.goal ? state.L.goal : {};
    const winLine = goal.line || (isLast
      ? 'Nemo! You made it home! Daddy loves you!'
      : 'Yay! We did it! Awesome swimming!');
    const winWho = goal.who || (isLast ? 'marlin' : 'nemo');
    if (NEMO.Audio && typeof NEMO.Audio.say === 'function') {
      NEMO.Audio.say(winLine, { who: winWho, force: true });
    }

    spawnBurst('star', state.nemo.x, state.nemo.y - 20, 20, 260);
    spawnBurst('bubble', state.nemo.x, state.nemo.y, 18, 220);

    showWinOverlay(stars, sceneDef, winWho);
  }

  function stepMenu(dt) {
    const L = state.L;
    if (!L) return;
    const n = state.nemo;
    const prevX = n.x;
    n.x = 560 + Math.sin(state.t * 0.42) * 260;
    n.y = 300 + Math.sin(state.t * 0.84) * 55;
    n.vx = (n.x - prevX) / Math.max(0.001, dt);
    n.vy = Math.cos(state.t * 0.84) * 46;
    n.facing = n.vx >= 0 ? 1 : -1;
    n.angle = clamp((n.vy / 250) * 0.25 * n.facing, -0.3, 0.3);
    n.tailPhase += dt * 7.5;
    n.luckyFinPhase += dt * 8;
    n.mood = 'happy';

    n.blinkTimer -= dt;
    if (n.blinkTimer < -0.14) n.blinkTimer = 2.2 + Math.random() * 2.2;

    if (Math.random() < dt * 4.5) {
      spawnBubble(
        n.x - n.facing * 20,
        n.y + 4,
        -n.facing * 20,
        -45 - Math.random() * 35,
        3.5 + Math.random() * 4.5,
        1.1
      );
    }

    updateParticles(dt);

    const targetCamX = clamp(
      n.x - cam.w * 0.42,
      0,
      Math.max(0, (L.width || 3000) - cam.w)
    );
    cam.x = lerp(cam.x, targetCamX, Math.min(1, dt * 3.5));
  }

  function stepPlay(dt) {
    const L = state.L;
    if (!L) return;
    const n = state.nemo;

    if (pearlComboTimer > 0) {
      pearlComboTimer -= dt;
      if (pearlComboTimer <= 0) pearlCombo = 0;
    }

    if (n.boostTimer > 0) n.boostTimer = Math.max(0, n.boostTimer - dt);
    if (n.shieldTimer > 0) n.shieldTimer = Math.max(0, n.shieldTimer - dt);
    if (n.volcanoLaunch > 0) n.volcanoLaunch = Math.max(0, n.volcanoLaunch - dt);
    if (n.squash > 0) n.squash = Math.max(0, n.squash - dt * 4.5);

    n.blinkTimer -= dt;
    if (n.blinkTimer < -0.14) n.blinkTimer = 2.0 + Math.random() * 2.6;

    // Combine Stick + Keyboard + Direct Touch Target
    const { kx, ky } = getKeyboardAxes();
    let ix = clamp(stickX + kx, -1, 1);
    let iy = clamp(stickY + ky, -1, 1);

    const hasManualDir = Math.abs(ix) > 0.08 || Math.abs(iy) > 0.08;
    if (hasManualDir) {
      state.touchTarget = null;
      markActiveInput();
    } else if (state.touchTarget) {
      state.touchTarget.age += dt;
      const dx = state.touchTarget.x - n.x;
      const dy = state.touchTarget.y - n.y;
      const d = Math.hypot(dx, dy);
      if (d < 30 || state.touchTarget.age > 3.5) {
        state.touchTarget = null;
      } else {
        ix = clamp(dx / 85, -1, 1);
        iy = clamp(dy / 85, -1, 1);
      }
    }

    const swimKeyHeld = Boolean(keys.Space);
    if (swimHeld || swimKeyHeld) {
      markActiveInput();
      n.vy = Math.max(-340, n.vy - 430 * dt);
      n.vx = clamp(n.vx + n.facing * 170 * dt, -480, 480);
      n.luckyFinPhase += dt * 16;
      if (Math.random() < dt * 12) {
        spawnBubble(n.x - n.facing * 18, n.y + 6, -n.facing * 45, -50, 4 + Math.random() * 3, 0.7);
      }
    } else if (!hasManualDir && !state.touchTarget) {
      idleTimer += dt;
      if (idleTimer >= 5 && hasDoc && dom.tutorHand) {
        dom.tutorHand.classList.remove('hidden');
      }
    }

    // Horizontal swim control
    const maxSpeed = n.boostTimer > 0 ? 470 : 300;
    if (Math.abs(ix) > 0.05) {
      const targetVx = ix * maxSpeed;
      n.vx += (targetVx - n.vx) * Math.min(1, dt * 7.5);
      n.facing = ix > 0 ? 1 : -1;
    } else {
      n.vx *= Math.exp(-3.6 * dt);
    }

    // Vertical control + water buoyancy gravity
    n.vy += GRAVITY * dt;
    if (iy < -0.25) {
      n.vy = Math.max(-360, n.vy - 680 * dt);
    } else if (iy > 0.35) {
      n.vy += 420 * dt;
    }

    const maxSink = iy > 0.35 ? 270 : TERMINAL_SINK;
    if (n.vy > maxSink) n.vy = maxSink;

    // EAC Current Ribbons
    n.inCurrent = false;
    const currents = L.currents || [];
    for (let ci = 0; ci < currents.length; ci++) {
      const cur = currents[ci];
      const pts = cur.points || [];
      const curR = cur.radius || 72;
      let hit = null;
      for (let pi = 0; pi < pts.length - 1; pi++) {
        const res = distToSegment(n.x, n.y, pts[pi].x, pts[pi].y, pts[pi + 1].x, pts[pi + 1].y);
        if (res.dist <= curR) {
          hit = res;
          break;
        }
      }
      if (hit) {
        n.inCurrent = true;
        const cSpeed = cur.speed || 390;
        n.vx += (hit.tx * cSpeed - n.vx) * Math.min(1, dt * 6);
        if (iy >= -0.3 && !swimHeld && !swimKeyHeld) {
          n.vy += (hit.ty * cSpeed - n.vy) * Math.min(1, dt * 5);
        }
        n.facing = hit.tx >= 0 ? 1 : -1;
        n.boostTimer = Math.max(n.boostTimer, 0.22);
        if (Math.random() < dt * 10) {
          spawnBubble(n.x - hit.tx * 20, n.y + (Math.random() - 0.5) * 18, -hit.tx * 60, -25, 4, 0.6);
        }
        break;
      }
    }

    // Integrate Nemo position
    const prevBottom = n.y + n.r;
    n.x += n.vx * dt;
    n.y += n.vy * dt;
    n.x = clamp(n.x, n.r + 12, (L.width || 3200) - n.r - 12);

    // One-way coral platforms
    const newBottom = n.y + n.r;
    n.onGround = false;
    const platforms = L.platforms || [];
    if (iy <= 0.65) {
      for (let i = 0; i < platforms.length; i++) {
        const plat = platforms[i];
        if (
          prevBottom <= plat.y + 12 &&
          n.vy >= 0 &&
          n.x + 16 > plat.x &&
          n.x - 16 < plat.x + plat.w &&
          newBottom >= plat.y
        ) {
          n.y = plat.y - n.r;
          n.vy = 0;
          n.onGround = true;
          break;
        }
      }
    }

    // Rolling sandy seabed (never any pits!)
    const floorY = safeGroundY(L, n.x) - n.r;
    if (n.y > floorY) {
      n.y = floorY;
      if (n.vy > 0) n.vy = 0;
      n.onGround = true;
    }

    // Playful water surface bounce
    const surfaceLimit = (L.surfaceY ?? 64) + 14;
    if (n.y < surfaceLimit) {
      if (n.vy < -65) {
        spawnBurst('splash', n.x, surfaceLimit - 6, 8, 130, '#e8fbff');
      }
      n.y = surfaceLimit;
      n.vy = Math.max(n.vy, 110);
    }

    // Bouncers (jellyfish / anemones)
    const bouncers = L.bouncers || [];
    for (let i = 0; i < bouncers.length; i++) {
      const b = bouncers[i];
      if (b.squash > 0) b.squash = Math.max(0, b.squash - dt * 3.5);
      const br = b.r || 38;
      if (Math.hypot(n.x - b.x, n.y - b.y) < br + n.r + 12) {
        if (n.y > b.y + 8) {
          n.y = b.y - br - n.r - 2;
        }
        n.vy = -490;
        b.squash = 1.0;
        n.squash = 0.6;
        if (NEMO.Audio && typeof NEMO.Audio.sfx === 'function') NEMO.Audio.sfx('boing');
        spawnBurst('sparkle', b.x, b.y - br * 0.4, 10, 170, '#ffb8ef');
        spawnBurst('bubble', b.x, b.y - br * 0.4, 6, 120);
      }
    }

    // Bubble geysers
    const geysers = L.geysers || [];
    for (let i = 0; i < geysers.length; i++) {
      const g = geysers[i];
      const halfW = (g.w || 64) / 2;
      const topY = g.topY != null ? g.topY : g.y - 260;
      if (n.x >= g.x - halfW && n.x <= g.x + halfW && n.y >= topY && n.y <= g.y + 20) {
        n.vy = Math.max(-340, n.vy - (g.power || 980) * dt);
        if (Math.random() < dt * 16) {
          spawnBubble(n.x + (Math.random() - 0.5) * 28, n.y + 18, (Math.random() - 0.5) * 25, -140, 5 + Math.random() * 5, 0.8);
        }
      }
    }

    // Jet-Bubble Boost Rings
    const rings = L.rings || [];
    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i];
      if ((ring.cooldown || 0) > 0) {
        ring.cooldown = Math.max(0, ring.cooldown - dt);
      }
      const rr = ring.r || 42;
      if (Math.hypot(n.x - ring.x, n.y - ring.y) < rr + n.r + 12 && (ring.cooldown || 0) <= 0) {
        n.boostTimer = 1.3;
        n.vx = Math.max(n.vx, 480);
        n.facing = 1;
        ring.cooldown = 1.5;
        if (NEMO.Audio && typeof NEMO.Audio.sfx === 'function') NEMO.Audio.sfx('boost');
        spawnBurst('ring', ring.x, ring.y, 10, 180, '#8ff6ff');
        spawnBurst('sparkle', ring.x, ring.y, 8, 200, '#ffffff');
      }
    }

    // Magnetic Pearls
    const pearls = L.pearls || [];
    for (let i = 0; i < pearls.length; i++) {
      const p = pearls[i];
      if (p.taken) continue;
      const dx = n.x - p.x;
      const dy = n.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 140 && d > 1) {
        const pull = 360 * (1 - d / 160) + 140;
        p.x += (dx / d) * pull * dt;
        p.y += (dy / d) * pull * dt;
      }
      if (d < 64) {
        collectPearl(p);
      }
    }

    // Treasure Chests
    const chests = L.chests || [];
    for (let i = 0; i < chests.length; i++) {
      const c = chests[i];
      if (c.opened) continue;
      if (Math.hypot(n.x - c.x, n.y - c.y) < (c.r || 42) + n.r + 18) {
        c.opened = true;
        if (NEMO.Audio && typeof NEMO.Audio.sfx === 'function') NEMO.Audio.sfx('chest');
        spawnBurst('sparkle', c.x, c.y - 16, 14, 200, '#ffe45e');
        if (!L.pearls) L.pearls = [];
        const offsets = [-38, 0, 38];
        for (let k = 0; k < offsets.length; k++) {
          L.pearls.push({
            x: c.x + offsets[k],
            y: c.y - 46 - (k === 1 ? 14 : 0),
            r: 13,
            taken: false
          });
        }
      }
    }

    // Friends
    const friends = L.friends || [];
    for (let i = 0; i < friends.length; i++) {
      const f = friends[i];
      if (f.found) continue;
      const fr = f.findRadius || 85;
      const tappedNear =
        state.touchTarget &&
        state.touchTarget.age < 0.2 &&
        Math.hypot(state.touchTarget.x - f.x, state.touchTarget.y - f.y) < 80 &&
        Math.hypot(n.x - f.x, n.y - f.y) < Math.max(fr, 240);
      if (Math.hypot(n.x - f.x, n.y - f.y) <= fr || tappedNear) {
        findFriend(f);
      }
    }

    // Mount Wannahockaloogie Volcano
    const v = L.volcanoScript;
    if (v && !v.triggered && Math.hypot(n.x - v.craterX, n.y - v.craterY) < 115) {
      v.triggered = true;
      cam.shake = Math.max(cam.shake, 14);
      n.vx = 470;
      n.vy = -430;
      n.facing = 1;
      n.boostTimer = 1.4;
      n.volcanoLaunch = 1.0;
      n.squash = 0.65;
      if (NEMO.Audio) {
        NEMO.Audio.sfx?.('volcano');
        NEMO.Audio.say?.('WHOOOOA! Mount Wannahockaloogie!!', { who: 'nemo', force: true });
      }
      spawnBurst('bubble', v.craterX, v.craterY, 26, 280, '#a8f8ff');
      spawnBurst('sparkle', v.craterX, v.craterY, 16, 260, '#ffae42');
    }

    // Update Nemo animation state
    const spd = Math.hypot(n.vx, n.vy);
    n.tailPhase += dt * (4.5 + spd * 0.032);
    n.luckyFinPhase += dt * (n.boostTimer > 0 ? 18 : 6.5);
    const targetAng = clamp((n.vy / 420) * 0.36 * n.facing, -0.42, 0.42);
    n.angle = lerp(n.angle, targetAng, Math.min(1, dt * 8));
    n.mood = (n.boostTimer > 0 || n.volcanoLaunch > 0)
      ? 'excited'
      : state.sharkThreat > 0.65 && state.shark && state.shark.state === 'chasing'
        ? 'surprised'
        : 'happy';

    updateTrail();
    updateCompanions(dt);
    updateShark(dt);
    updateParticles(dt);

    // Camera tracking & shake decay
    if (cam.shake > 0) cam.shake = Math.max(0, cam.shake - dt * 18);
    const isChase = Boolean(state.shark);
    const targetCamX = clamp(
      n.x - cam.w * (isChase ? 0.40 : 0.34),
      0,
      Math.max(0, (L.width || 3200) - cam.w)
    );
    cam.x = lerp(cam.x, targetCamX, Math.min(1, dt * 6.5));

    // Level Goal Check
    if (L.goal && (Math.hypot(n.x - L.goal.x, n.y - L.goal.y) < (L.goal.radius || 90) || n.x >= L.goal.x)) {
      completeLevel();
    }

    syncHud(false);
  }

  function step(dt) {
    const clampedDt = Math.min(0.05, Math.max(0.001, Number(dt) || 0.016));
    state.t += clampedDt;

    if (!state.L) {
      resetEntitiesForLevel(buildLevel(0), 0, state.mode === 'menu');
    }

    if (state.mode === 'menu') {
      stepMenu(clampedDt);
    } else if (state.mode === 'play') {
      stepPlay(clampedDt);
    } else if (state.mode === 'win') {
      state.nemo.tailPhase += clampedDt * 8;
      state.nemo.luckyFinPhase += clampedDt * 10;
      state.nemo.mood = 'excited';
      if (cam.shake > 0) cam.shake = Math.max(0, cam.shake - clampedDt * 18);
      updateParticles(clampedDt);
    }
  }

  // ==================== Speech Bubble Hook ====================
  function showSpeech(text, who) {
    if (!hasDoc || !dom.speechBubble || !dom.speechText) return;
    const iconKind = pendingSpeechKind || who || 'nemo';
    pendingSpeechKind = null;
    if (!text) return;

    dom.speechText.textContent = text;
    if (dom.speechIcon && NEMO.Art && typeof NEMO.Art.drawCharacterIcon === 'function') {
      const sctx = dom.speechIcon.getContext('2d');
      if (sctx) {
        const w = dom.speechIcon.width;
        const h = dom.speechIcon.height;
        sctx.clearRect(0, 0, w, h);
        NEMO.Art.drawCharacterIcon(sctx, iconKind, w / 2, h / 2, w * 0.36, state.t, 'happy');
      }
    }

    dom.speechBubble.classList.add('visible');
    dom.speechBubble.setAttribute('aria-hidden', 'false');

    if (speechTimer) clearTimeout(speechTimer);
    speechTimer = setTimeout(() => {
      if (dom.speechBubble) {
        dom.speechBubble.classList.remove('visible');
        dom.speechBubble.setAttribute('aria-hidden', 'true');
      }
    }, 3200);
  }

  NEMO.onSpeech = showSpeech;

  // ==================== DOM & UI Wiring ====================
  const dom = {};
  const sceneThumbCanvases = [];
  const castIconCanvases = [];
  const hudFriendCanvases = [];

  function soundEmoji(mode) {
    if (mode === 0) return '🔇';
    if (mode === 1) return '🔉';
    return '🔊';
  }

  function updateSoundButtons() {
    const m = NEMO.Audio && typeof NEMO.Audio.getMode === 'function'
      ? NEMO.Audio.getMode()
      : save.audioMode;
    const icon = soundEmoji(m);
    if (dom.menuSoundBtn) dom.menuSoundBtn.textContent = icon;
    if (dom.soundBtn) dom.soundBtn.textContent = icon;
  }

  function handleSoundToggle() {
    if (!NEMO.Audio) return;
    if (typeof NEMO.Audio.init === 'function') NEMO.Audio.init();
    const m = typeof NEMO.Audio.cycleMode === 'function' ? NEMO.Audio.cycleMode() : 2;
    save.audioMode = m;
    writeSave();
    updateSoundButtons();
    if (m > 0 && typeof NEMO.Audio.sfx === 'function') NEMO.Audio.sfx('click');
  }

  function buildSceneGrid() {
    if (!hasDoc || !dom.sceneGrid) return;
    dom.sceneGrid.innerHTML = '';
    sceneThumbCanvases.length = 0;

    const scenes = getScenes();
    for (let i = 0; i < scenes.length; i++) {
      const sc = scenes[i];
      const key = getSceneKey(sc, i);
      const saved = save.scenes[key] || { stars: 0, friends: 0 };

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'scene-card' + (i === currentSceneIndex ? ' active-scene' : '');
      card.setAttribute('role', 'listitem');
      card.setAttribute('aria-label', sc.title || sc.name || ('Scene ' + (i + 1)));

      const thumbWrap = document.createElement('div');
      thumbWrap.className = 'scene-thumb-wrap';

      const thumb = document.createElement('canvas');
      thumb.className = 'scene-thumb';
      thumb.width = 240;
      thumb.height = 150;
      thumbWrap.appendChild(thumb);
      sceneThumbCanvases.push({ canvas: thumb, sceneDef: sc });

      const badge = document.createElement('div');
      badge.className = 'scene-badge';
      badge.textContent = sc.icon || '🐠';
      thumbWrap.appendChild(badge);

      const title = document.createElement('div');
      title.className = 'scene-title';
      title.textContent = sc.title || sc.name || ('Scene ' + (i + 1));

      const meta = document.createElement('div');
      meta.className = 'scene-meta';

      const starsRow = document.createElement('div');
      starsRow.className = 'star-row';
      for (let s = 0; s < 3; s++) {
        const star = document.createElement('span');
        star.className = 'star-slot' + (s < (saved.stars || 0) ? ' earned' : '');
        star.textContent = '⭐';
        starsRow.appendChild(star);
      }

      const dotsRow = document.createElement('div');
      dotsRow.className = 'friend-dots';
      for (let f = 0; f < 3; f++) {
        const dot = document.createElement('span');
        dot.className = 'friend-dot' + (f < (saved.friends || 0) ? ' found' : '');
        dotsRow.appendChild(dot);
      }

      meta.appendChild(starsRow);
      meta.appendChild(dotsRow);

      card.appendChild(thumbWrap);
      card.appendChild(title);
      card.appendChild(meta);

      card.addEventListener('click', () => {
        if (NEMO.Audio) {
          NEMO.Audio.init?.();
          NEMO.Audio.sfx?.('click');
        }
        startScene(i);
      });

      dom.sceneGrid.appendChild(card);
    }
  }

  function buildCastBar() {
    if (!hasDoc || !dom.castBar) return;
    dom.castBar.innerHTML = '';
    castIconCanvases.length = 0;

    const cast = NEMO.Levels && Array.isArray(NEMO.Levels.CAST) ? NEMO.Levels.CAST : [];
    for (let i = 0; i < cast.length; i++) {
      const c = cast[i];
      const kind = c.kind || c.id || 'nemo';
      const voiceWho = c.who || kind;
      const line = c.line || c.catchphrase || c.speech || '';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cast-btn';
      btn.setAttribute('aria-label', c.name || kind);

      const cvs = document.createElement('canvas');
      cvs.width = 112;
      cvs.height = 112;
      btn.appendChild(cvs);

      castIconCanvases.push({ canvas: cvs, kind, mood: 'happy', bounceUntil: 0 });

      btn.addEventListener('click', () => {
        if (NEMO.Audio) {
          NEMO.Audio.init?.();
          NEMO.Audio.sfx?.('click');
          pendingSpeechKind = kind;
          NEMO.Audio.say?.(line, { who: voiceWho, force: true });
        }
        btn.classList.remove('bouncing');
        void btn.offsetWidth;
        btn.classList.add('bouncing');
        const entry = castIconCanvases[i];
        if (entry) entry.bounceUntil = state.t + 0.8;
        spawnBurst('bubble', state.nemo.x, state.nemo.y - 20, 8, 140);
      });

      dom.castBar.appendChild(btn);
    }
  }

  function buildHudFriendSlots() {
    if (!hasDoc || !dom.friendSlots) return;
    dom.friendSlots.innerHTML = '';
    hudFriendCanvases.length = 0;

    const friends = (state.L && state.L.friends) || [];
    for (let i = 0; i < friends.length; i++) {
      const f = friends[i];
      const slot = document.createElement('div');
      slot.className = 'friend-slot' + (f.found ? ' found' : '');

      const cvs = document.createElement('canvas');
      cvs.width = 84;
      cvs.height = 84;
      slot.appendChild(cvs);

      hudFriendCanvases.push({ slot, canvas: cvs, friend: f });
      dom.friendSlots.appendChild(slot);
    }
    drawHudFriendSlots();
  }

  function drawHudFriendSlots() {
    for (let i = 0; i < hudFriendCanvases.length; i++) {
      const item = hudFriendCanvases[i];
      const ctx = item.canvas.getContext('2d');
      if (!ctx) continue;
      const w = item.canvas.width;
      const h = item.canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (item.friend.found) {
        item.slot.classList.add('found');
      } else {
        item.slot.classList.remove('found');
      }

      ctx.save();
      if (!item.friend.found) {
        ctx.filter = 'brightness(0.18) contrast(1.4)';
        ctx.globalAlpha = 0.55;
      }
      if (NEMO.Art && typeof NEMO.Art.drawCharacterIcon === 'function') {
        NEMO.Art.drawCharacterIcon(
          ctx,
          item.friend.kind,
          w / 2,
          h / 2,
          w * 0.36,
          state.t,
          item.friend.found ? 'excited' : 'happy'
        );
      }
      ctx.restore();
    }
  }

  function syncHud(force) {
    if (!hasDoc || state.mode !== 'play') return;

    if (dom.pearlCount && (force || lastHudPearlCount !== state.pearlCount)) {
      const changed = lastHudPearlCount !== -1 && lastHudPearlCount !== state.pearlCount;
      lastHudPearlCount = state.pearlCount;
      dom.pearlCount.textContent = String(state.pearlCount);
      if (changed && dom.pearlPill) {
        dom.pearlPill.classList.remove('bump');
        void dom.pearlPill.offsetWidth;
        dom.pearlPill.classList.add('bump');
      }
    }

    const friends = (state.L && state.L.friends) || [];
    let mask = '';
    for (let i = 0; i < friends.length; i++) mask += friends[i].found ? '1' : '0';
    if (force || mask !== lastHudFriendMask) {
      lastHudFriendMask = mask;
      drawHudFriendSlots();
    }
  }

  function clearWinTimers() {
    for (let i = 0; i < winTimers.length; i++) clearTimeout(winTimers[i]);
    winTimers = [];
  }

  function showWinOverlay(stars, sceneDef, winWho) {
    if (!hasDoc || !dom.winOverlay) return;
    clearWinTimers();

    if (dom.hud) dom.hud.classList.add('hidden');
    if (dom.winTitle) dom.winTitle.textContent = 'Hooray!';
    if (dom.winSub) dom.winSub.textContent = sceneDef.title || sceneDef.name || 'Great Swimming!';
    if (dom.winPearlNum) dom.winPearlNum.textContent = String(state.pearlCount);

    // Stars pop in sequentially with chimes
    if (dom.winStars) {
      dom.winStars.innerHTML = '';
      for (let i = 0; i < 3; i++) {
        const star = document.createElement('span');
        star.className = 'win-star';
        star.textContent = '⭐';
        dom.winStars.appendChild(star);

        if (i < stars) {
          const timer = setTimeout(() => {
            star.classList.add('lit');
            if (NEMO.Audio && typeof NEMO.Audio.sfx === 'function') {
              NEMO.Audio.sfx('pearl', i + 3);
            }
          }, 260 + i * 340);
          winTimers.push(timer);
        }
      }
    }

    // Found friend portraits
    if (dom.winFriends) {
      dom.winFriends.innerHTML = '';
      const friends = (state.L && state.L.friends) || [];
      for (let i = 0; i < friends.length; i++) {
        const f = friends[i];
        const slot = document.createElement('div');
        slot.className = 'win-friend-slot' + (f.found ? ' found' : '');
        const cvs = document.createElement('canvas');
        cvs.width = 80;
        cvs.height = 80;
        slot.appendChild(cvs);
        dom.winFriends.appendChild(slot);

        const fctx = cvs.getContext('2d');
        if (fctx && NEMO.Art && typeof NEMO.Art.drawCharacterIcon === 'function') {
          fctx.save();
          if (!f.found) {
            fctx.filter = 'brightness(0.18) contrast(1.4)';
            fctx.globalAlpha = 0.55;
          }
          NEMO.Art.drawCharacterIcon(fctx, f.kind, 40, 40, 28, state.t, f.found ? 'excited' : 'happy');
          fctx.restore();
        }
      }
    }

    dom.winOverlay.dataset.who = winWho || 'nemo';
    dom.winOverlay.classList.remove('hidden');
  }

  // ==================== Public Lifecycle API ====================
  function startScene(sceneIndex) {
    clearWinTimers();
    const scenes = getScenes();
    currentSceneIndex = clamp(Math.floor(Number(sceneIndex) || 0), 0, Math.max(0, scenes.length - 1));
    save.lastScene = currentSceneIndex;
    writeSave();

    const L = buildLevel(currentSceneIndex);
    state.mode = 'play';
    resetEntitiesForLevel(L, currentSceneIndex, false);

    const sceneDef = scenes[currentSceneIndex] || {};
    if (NEMO.Audio) {
      NEMO.Audio.init?.();
      const theme = L.music || L.theme || (L.sharkScript ? 'shark' : 'reef');
      NEMO.Audio.startMusic?.(theme);
      if (sceneDef.introLine && sceneDef.introLine.text) {
        pendingSpeechKind = sceneDef.introLine.who || 'nemo';
        NEMO.Audio.say?.(sceneDef.introLine.text, {
          who: sceneDef.introLine.who || 'nemo',
          force: true
        });
      }
    }

    if (hasDoc) {
      dom.menuScreen?.classList.add('hidden');
      dom.winOverlay?.classList.add('hidden');
      dom.hud?.classList.remove('hidden');
      dom.tutorHand?.classList.add('hidden');
      buildHudFriendSlots();
      syncHud(true);
      updateSoundButtons();
    }
  }

  function goHome() {
    clearWinTimers();
    stickPointerId = null;
    stickX = 0;
    stickY = 0;
    swimPointerId = null;
    swimHeld = false;
    canvasPointerId = null;

    state.mode = 'menu';
    const L = buildLevel(0);
    resetEntitiesForLevel(L, 0, true);

    if (NEMO.Audio) {
      NEMO.Audio.hush?.();
      NEMO.Audio.setSharkIntensity?.(0);
      NEMO.Audio.startMusic?.('reef');
    }

    if (hasDoc) {
      if (dom.stickKnob) dom.stickKnob.style.transform = 'translate(0px, 0px)';
      dom.stickZone?.classList.remove('active');
      dom.swimBtn?.classList.remove('pressed');
      dom.hud?.classList.add('hidden');
      dom.winOverlay?.classList.add('hidden');
      dom.menuScreen?.classList.remove('hidden');
      buildSceneGrid();
      buildCastBar();
      updateSoundButtons();
    }
  }

  // ==================== Canvas Rendering & Main Loop ====================
  function resizeCanvas() {
    if (!hasDoc || !dom.world) return;
    const dpr = Math.min(2, (hasWin && window.devicePixelRatio) || 1);
    const w = (hasWin && window.innerWidth) || dom.world.clientWidth || 1024;
    const h = (hasWin && window.innerHeight) || dom.world.clientHeight || 720;
    const pw = Math.max(1, Math.round(w * dpr));
    const ph = Math.max(1, Math.round(h * dpr));
    if (dom.world.width !== pw || dom.world.height !== ph) {
      dom.world.width = pw;
      dom.world.height = ph;
    }
    cam.h = LOGICAL_H;
    cam.w = (pw / ph) * LOGICAL_H;
  }

  function renderMenuPreviews() {
    if (!NEMO.Art) return;
    if (typeof NEMO.Art.drawScenePreview === 'function') {
      for (let i = 0; i < sceneThumbCanvases.length; i++) {
        const item = sceneThumbCanvases[i];
        const tctx = item.canvas.getContext('2d');
        if (tctx) {
          NEMO.Art.drawScenePreview(tctx, item.sceneDef, item.canvas.width, item.canvas.height, state.t);
        }
      }
    }
    if (typeof NEMO.Art.drawCharacterIcon === 'function') {
      for (let i = 0; i < castIconCanvases.length; i++) {
        const item = castIconCanvases[i];
        const cctx = item.canvas.getContext('2d');
        if (cctx) {
          const w = item.canvas.width;
          const h = item.canvas.height;
          cctx.clearRect(0, 0, w, h);
          const mood = item.bounceUntil > state.t ? 'excited' : item.mood;
          NEMO.Art.drawCharacterIcon(cctx, item.kind, w / 2, h / 2, w * 0.36, state.t, mood);
        }
      }
    }
  }

  function renderWinPortrait() {
    if (!dom.winArt || !NEMO.Art || typeof NEMO.Art.drawCharacterIcon !== 'function') return;
    const wctx = dom.winArt.getContext('2d');
    if (!wctx) return;
    const w = dom.winArt.width;
    const h = dom.winArt.height;
    wctx.clearRect(0, 0, w, h);
    const who = (dom.winOverlay && dom.winOverlay.dataset.who) || 'nemo';
    NEMO.Art.drawCharacterIcon(wctx, who, w / 2, h / 2, w * 0.36, state.t, 'excited');
  }

  function renderFrame() {
    if (!hasDoc || !dom.world) return;
    const ctx = dom.world.getContext('2d');
    if (!ctx) return;

    resizeCanvas();

    if (NEMO.Art && typeof NEMO.Art.drawWorld === 'function') {
      NEMO.Art.drawWorld(ctx, state, cam);
    } else {
      ctx.fillStyle = '#0e7eb5';
      ctx.fillRect(0, 0, dom.world.width, dom.world.height);
    }

    if (state.mode === 'menu') {
      renderMenuPreviews();
    } else if (state.mode === 'win') {
      renderWinPortrait();
    }
  }

  let lastFrameMs = 0;
  function rafLoop(nowMs) {
    if (!lastFrameMs) lastFrameMs = nowMs;
    const dt = (nowMs - lastFrameMs) / 1000;
    lastFrameMs = nowMs;

    step(dt);
    renderFrame();

    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(rafLoop);
    }
  }

  // ==================== Multi-Touch & Keyboard Wiring ====================
  function updateStickFromPointer(clientX, clientY) {
    if (!dom.stickZone) return;
    const rect = dom.stickZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.max(24, rect.width * 0.35);
    let dx = clientX - cx;
    let dy = clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    stickX = dx / maxR;
    stickY = dy / maxR;

    if (dom.stickKnob) {
      dom.stickKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    }
  }

  function screenToWorld(clientX, clientY) {
    if (!dom.world) return { x: state.nemo.x, y: state.nemo.y };
    const rect = dom.world.getBoundingClientRect();
    const scale = Math.max(0.01, rect.height / LOGICAL_H);
    return {
      x: cam.x + (clientX - rect.left) / scale,
      y: cam.y + (clientY - rect.top) / scale
    };
  }

  function setupDom() {
    if (!hasDoc) return;

    dom.world = document.getElementById('world');
    dom.menuScreen = document.getElementById('menuScreen');
    dom.menuSoundBtn = document.getElementById('menuSoundBtn');
    dom.playBtn = document.getElementById('playBtn');
    dom.sceneGrid = document.getElementById('sceneGrid');
    dom.castBar = document.getElementById('castBar');

    dom.hud = document.getElementById('hud');
    dom.homeBtn = document.getElementById('homeBtn');
    dom.soundBtn = document.getElementById('soundBtn');
    dom.friendSlots = document.getElementById('friendSlots');
    dom.pearlPill = document.getElementById('pearlPill');
    dom.pearlCount = document.getElementById('pearlCount');
    dom.stickZone = document.getElementById('stickZone');
    dom.stickKnob = document.getElementById('stickKnob');
    dom.swimBtn = document.getElementById('swimBtn');
    dom.tutorHand = document.getElementById('tutorHand');

    dom.speechBubble = document.getElementById('speechBubble');
    dom.speechIcon = document.getElementById('speechIcon');
    dom.speechText = document.getElementById('speechText');

    dom.winOverlay = document.getElementById('winOverlay');
    dom.winArt = document.getElementById('winArt');
    dom.winTitle = document.getElementById('winTitle');
    dom.winSub = document.getElementById('winSub');
    dom.winStars = document.getElementById('winStars');
    dom.winFriends = document.getElementById('winFriends');
    dom.winPearlNum = document.getElementById('winPearlNum');
    dom.replayBtn = document.getElementById('replayBtn');
    dom.nextBtn = document.getElementById('nextBtn');

    if (NEMO.Audio && typeof NEMO.Audio.setMode === 'function') {
      NEMO.Audio.setMode(save.audioMode);
    }
    updateSoundButtons();

    dom.menuSoundBtn?.addEventListener('click', handleSoundToggle);
    dom.soundBtn?.addEventListener('click', handleSoundToggle);
    dom.homeBtn?.addEventListener('click', () => {
      if (NEMO.Audio) {
        NEMO.Audio.init?.();
        NEMO.Audio.sfx?.('click');
      }
      goHome();
    });

    dom.playBtn?.addEventListener('click', () => {
      if (NEMO.Audio) {
        NEMO.Audio.init?.();
        NEMO.Audio.sfx?.('click');
      }
      startScene(save.lastScene || 0);
    });

    dom.replayBtn?.addEventListener('click', () => {
      if (NEMO.Audio) {
        NEMO.Audio.init?.();
        NEMO.Audio.sfx?.('click');
      }
      startScene(currentSceneIndex);
    });

    dom.nextBtn?.addEventListener('click', () => {
      if (NEMO.Audio) {
        NEMO.Audio.init?.();
        NEMO.Audio.sfx?.('click');
      }
      const nextIdx = (currentSceneIndex + 1) % getScenes().length;
      startScene(nextIdx);
    });

    // Slide-Pad multi-touch
    if (dom.stickZone) {
      dom.stickZone.addEventListener('pointerdown', (e) => {
        if (state.mode !== 'play') return;
        e.preventDefault();
        if (NEMO.Audio && typeof NEMO.Audio.init === 'function') NEMO.Audio.init();
        stickPointerId = e.pointerId;
        dom.stickZone.setPointerCapture?.(e.pointerId);
        dom.stickZone.classList.add('active');
        markActiveInput();
        updateStickFromPointer(e.clientX, e.clientY);
      });

      dom.stickZone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== stickPointerId) return;
        e.preventDefault();
        updateStickFromPointer(e.clientX, e.clientY);
      });

      const releaseStick = (e) => {
        if (e.pointerId !== stickPointerId) return;
        stickPointerId = null;
        stickX = 0;
        stickY = 0;
        dom.stickZone.classList.remove('active');
        if (dom.stickKnob) dom.stickKnob.style.transform = 'translate(0px, 0px)';
      };
      dom.stickZone.addEventListener('pointerup', releaseStick);
      dom.stickZone.addEventListener('pointercancel', releaseStick);
    }

    // Giant Swim Button multi-touch
    if (dom.swimBtn) {
      dom.swimBtn.addEventListener('pointerdown', (e) => {
        if (state.mode !== 'play') return;
        e.preventDefault();
        swimPointerId = e.pointerId;
        swimHeld = true;
        dom.swimBtn.setPointerCapture?.(e.pointerId);
        dom.swimBtn.classList.add('pressed');
        triggerSwim();
      });

      const releaseSwim = (e) => {
        if (e.pointerId !== swimPointerId) return;
        swimPointerId = null;
        swimHeld = false;
        dom.swimBtn.classList.remove('pressed');
      };
      dom.swimBtn.addEventListener('pointerup', releaseSwim);
      dom.swimBtn.addEventListener('pointercancel', releaseSwim);
    }

    // Direct canvas touch-to-swim target
    if (dom.world) {
      dom.world.addEventListener('pointerdown', (e) => {
        if (state.mode !== 'play') return;
        if (e.button && e.button !== 0) return;
        if (NEMO.Audio && typeof NEMO.Audio.init === 'function') NEMO.Audio.init();
        canvasPointerId = e.pointerId;
        dom.world.setPointerCapture?.(e.pointerId);
        const pt = screenToWorld(e.clientX, e.clientY);
        state.touchTarget = { x: pt.x, y: pt.y, age: 0 };
        markActiveInput();
      });

      dom.world.addEventListener('pointermove', (e) => {
        if (e.pointerId !== canvasPointerId || state.mode !== 'play') return;
        const pt = screenToWorld(e.clientX, e.clientY);
        state.touchTarget = { x: pt.x, y: pt.y, age: 0 };
      });

      const releaseCanvas = (e) => {
        if (e.pointerId !== canvasPointerId) return;
        canvasPointerId = null;
      };
      dom.world.addEventListener('pointerup', releaseCanvas);
      dom.world.addEventListener('pointercancel', releaseCanvas);
    }

    // Keyboard controls
    if (hasWin && typeof window.addEventListener === 'function') {
      window.addEventListener('keydown', (e) => {
        keys[e.code] = true;
        if (state.mode === 'play') {
          if (e.code === 'Space') {
            e.preventDefault();
            if (!e.repeat) triggerSwim();
          } else if (
            e.code === 'ArrowLeft' ||
            e.code === 'ArrowRight' ||
            e.code === 'ArrowUp' ||
            e.code === 'ArrowDown'
          ) {
            e.preventDefault();
            markActiveInput();
          }
        }
      });

      window.addEventListener('keyup', (e) => {
        keys[e.code] = false;
      });

      window.addEventListener('resize', resizeCanvas);
    }
  }

  // ==================== Boot ====================
  function boot() {
    resetEntitiesForLevel(buildLevel(0), 0, true);
    if (hasDoc) {
      setupDom();
      resizeCanvas();
      buildSceneGrid();
      buildCastBar();
      renderFrame();
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(rafLoop);
      }
    }
  }

  NEMO.Game = {
    startScene,
    goHome,
    step,
    getState: () => state,
    triggerSwim,
    getSave: () => save
  };

  if (hasDoc) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  } else {
    boot();
  }
})();
