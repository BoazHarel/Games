(function () {
  'use strict';

  const NEMO = (globalThis.NEMO = globalThis.NEMO || {});

  const SAVE_KEY = 'nemo.v2';
  const LOGICAL_H = 720;

  const hasDoc = typeof document !== 'undefined';
  const hasWin = typeof window !== 'undefined';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function dist(a, b) {
    return Math.hypot((a.x || 0) - (b.x || 0), (a.y || 0) - (b.y || 0));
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

  // ==================== Scene & Level Helpers ====================
  const FALLBACK_SCENES = [
    { index: 0, id: 'reef', theme: 'reef', hasDory: false, hasSharkChase: false, badgeKinds: ['pearl', 'tad', 'sheldon'] },
    { index: 1, id: 'sharks', theme: 'sharks', hasDory: true, hasSharkChase: true, badgeKinds: ['anchor', 'chum', 'moonfish'] },
    { index: 2, id: 'jelly', theme: 'jelly', hasDory: true, hasSharkChase: false, badgeKinds: ['squishy', 'moonfish', 'goggles'] },
    { index: 3, id: 'eac', theme: 'eac', hasDory: true, hasSharkChase: false, badgeKinds: ['squirt', 'shelly', 'flip'] },
    { index: 4, id: 'tank', theme: 'tank', hasDory: true, hasSharkChase: false, badgeKinds: ['bubbles', 'bloat', 'marlin'] }
  ];

  function getScenes() {
    if (NEMO.Levels && Array.isArray(NEMO.Levels.SCENES) && NEMO.Levels.SCENES.length) {
      return NEMO.Levels.SCENES;
    }
    return FALLBACK_SCENES;
  }

  function getSceneKey(scene, idx) {
    return (scene && (scene.id || scene.key)) || ('scene' + idx);
  }

  function buildFallbackLevel(idx) {
    const list = getScenes();
    const meta = list[idx] || list[0];
    return {
      index: idx,
      id: getSceneKey(meta, idx),
      theme: meta.theme || 'reef',
      width: 3800,
      height: LOGICAL_H,
      surfaceY: 72,
      spawn: { x: 200, y: 410 },
      hasDory: Boolean(meta.hasDory),
      doryJoinX: null,
      groundY: (x) => 638 + Math.sin((x || 0) * 0.005) * 14,
      terraces: [],
      anemones: [],
      shells: [],
      clams: [],
      cannons: [],
      jellies: [],
      turtles: [],
      puffers: [],
      moonfish: [],
      geysers: [],
      currents: [],
      friends: [],
      props: [],
      sharkScript: null,
      volcanoScript: null,
      goal: { x: 3540, y: 400, kind: 'mrray_takeoff', radius: 155 }
    };
  }

  function buildLevel(idx) {
    const list = getScenes();
    const safeIdx = clamp(Math.trunc(Number(idx) || 0), 0, Math.max(0, list.length - 1));
    if (NEMO.Levels && typeof NEMO.Levels.build === 'function') {
      return NEMO.Levels.build(safeIdx);
    }
    return buildFallbackLevel(safeIdx);
  }

  function safeGroundY(L, x) {
    if (L && typeof L.groundY === 'function') return L.groundY(x);
    return 638;
  }

  // ==================== Save State ====================
  function createDefaultSave() {
    const scenes = {};
    const list = getScenes();
    for (let i = 0; i < list.length; i++) {
      scenes[getSceneKey(list[i], i)] = { stars: 0, friends: 0 };
    }
    return {
      muted: false,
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
      const list = getScenes();
      const merged = {
        muted: Boolean(parsed.muted),
        lastScene: clamp(Math.floor(Number(parsed.lastScene) || 0), 0, Math.max(0, list.length - 1)),
        scenes: { ...def.scenes }
      };
      if (parsed.scenes && typeof parsed.scenes === 'object') {
        for (const k of Object.keys(parsed.scenes)) {
          const entry = parsed.scenes[k];
          if (entry && typeof entry === 'object') {
            merged.scenes[k] = {
              stars: clamp(Math.floor(Number(entry.stars) || 0), 0, 3),
              friends: Math.max(0, Math.floor(Number(entry.friends) || 0))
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

  // ==================== Audio Wrappers ====================
  function audioInit() {
    try {
      if (NEMO.Audio && typeof NEMO.Audio.init === 'function') {
        NEMO.Audio.init();
      }
    } catch (_) {
      // Ignore audio init failures
    }
  }

  function audioIsMuted() {
    try {
      if (NEMO.Audio && typeof NEMO.Audio.isMuted === 'function') {
        return Boolean(NEMO.Audio.isMuted());
      }
    } catch (_) {
      // Ignore
    }
    return Boolean(save.muted);
  }

  function audioSetMuted(b) {
    save.muted = Boolean(b);
    try {
      if (NEMO.Audio && typeof NEMO.Audio.setMuted === 'function') {
        NEMO.Audio.setMuted(save.muted);
      }
    } catch (_) {
      // Ignore
    }
    writeSave();
  }

  function audioToggleMute() {
    audioInit();
    try {
      if (NEMO.Audio && typeof NEMO.Audio.toggleMute === 'function') {
        const next = Boolean(NEMO.Audio.toggleMute());
        save.muted = next;
        writeSave();
        return next;
      }
    } catch (_) {
      // Ignore
    }
    audioSetMuted(!save.muted);
    return save.muted;
  }

  function audioStartMusic(theme) {
    try {
      if (NEMO.Audio && typeof NEMO.Audio.startMusic === 'function') {
        NEMO.Audio.startMusic(theme);
      }
    } catch (_) {
      // Ignore
    }
  }

  function audioSetSharkIntensity(t) {
    try {
      if (NEMO.Audio && typeof NEMO.Audio.setSharkIntensity === 'function') {
        NEMO.Audio.setSharkIntensity(t);
      }
    } catch (_) {
      // Ignore
    }
  }

  function audioSfx(name, arg) {
    try {
      if (NEMO.Audio && typeof NEMO.Audio.sfx === 'function') {
        NEMO.Audio.sfx(name, arg);
      }
    } catch (_) {
      // Ignore
    }
  }

  // ==================== Core Game State ====================
  let currentSceneIndex = clamp(save.lastScene || 0, 0, Math.max(0, getScenes().length - 1));
  let shellCombo = 0;
  let shellComboTimer = 0;
  let idleTimer = 0;
  let winTimers = [];
  let winStarsEarned = 0;
  let lastTapTime = 0;
  let lastTapX = 0;
  let lastTapY = 0;
  let lastHudShell = -1;
  let lastHudFriendSig = '';

  const cam = {
    x: 0,
    y: 0,
    w: 1280,
    h: LOGICAL_H,
    shake: 0,
    shakeX: 0,
    shakeY: 0
  };

  const state = {
    t: 0,
    mode: 'hub',
    L: null,
    nemo: {
      x: 200,
      y: 410,
      vx: 0,
      vy: 0,
      r: 42,
      facing: 1,
      angle: 0,
      bend: 0,
      tailPhase: 0,
      luckyFinPhase: 0,
      spinAnim: 0,
      boostTimer: 0,
      shieldTimer: 0,
      squash: 0,
      blinkTimer: 2,
      lookX: 0,
      lookY: 0,
      mood: 'happy',
      onGround: false,
      inCurrent: false,
      inCannon: null,
      volcanoRide: 0
    },
    marlin: null,
    dory: null,
    followers: [],
    shark: null,
    sharkThreat: 0,
    touchTrail: [],
    particles: [],
    shellCount: 0,
    friendsFound: 0,
    jellyCombo: 0,
    goalRideAnim: 0
  };

  // ==================== Input State ====================
  const keys = Object.create(null);
  let padPointerId = null;
  let padInputX = 0;
  let padInputY = 0;
  let canvasPointerId = null;
  let canvasTarget = null;
  let hubInteractTimer = 0;
  let apiInputX = 0;
  let apiInputY = 0;

  function resetInputs() {
    padPointerId = null;
    padInputX = 0;
    padInputY = 0;
    canvasPointerId = null;
    canvasTarget = null;
    apiInputX = 0;
    apiInputY = 0;
    for (const k of Object.keys(keys)) {
      keys[k] = false;
    }
    updateSwimThumbDOM(0, 0);
  }

  function clearWinTimers() {
    for (let i = 0; i < winTimers.length; i++) {
      clearTimeout(winTimers[i]);
    }
    winTimers = [];
  }

  // ==================== Particles & Touch Trail ====================
  const SPARKLE_COLORS = ['#ffe066', '#72efdd', '#ff8fab', '#a8ff78', '#ffffff'];

  function addParticle(p) {
    if (state.particles.length >= 220) {
      state.particles.shift();
    }
    state.particles.push(p);
  }

  function spawnBubble(x, y, vx, vy, r, maxLife) {
    const life = maxLife || (0.75 + Math.random() * 0.65);
    addParticle({
      kind: 'bubble',
      x,
      y,
      vx: vx || (Math.random() - 0.5) * 42,
      vy: vy || -(50 + Math.random() * 55),
      r: r || (4 + Math.random() * 6),
      size: r || 6,
      maxR: (r || 6) * 1.2,
      color: '#dcfbff',
      alpha: 0.85,
      life,
      maxLife: life,
      age: 0,
      rot: 0,
      vrot: 0
    });
  }

  function spawnShockwave(x, y, maxR, color, maxLife) {
    const life = maxLife || 0.45;
    addParticle({
      kind: 'shockwave',
      x,
      y,
      vx: 0,
      vy: 0,
      r: 14,
      size: 14,
      maxR: maxR || 120,
      color: color || '#90f4ff',
      alpha: 0.9,
      life,
      maxLife: life,
      age: 0,
      rot: 0,
      vrot: 0
    });
  }

  function spawnBurst(kind, x, y, count, speed, customColor) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / Math.max(1, count) + (Math.random() - 0.5) * 0.45;
      const spd = (speed || 160) * (0.55 + Math.random() * 0.75);
      const maxLife = kind === 'confetti' ? (1.1 + Math.random() * 0.8) : (0.6 + Math.random() * 0.55);
      const r = kind === 'bubble' ? 5 + Math.random() * 7 : 6 + Math.random() * 6;
      addParticle({
        kind,
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (kind === 'bubble' ? 42 : kind === 'confetti' ? 85 : 22),
        r,
        size: r,
        maxR: r,
        color: customColor || SPARKLE_COLORS[i % SPARKLE_COLORS.length],
        alpha: 1,
        life: maxLife,
        maxLife,
        age: 0,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 7
      });
    }
  }

  function addTouchDot(x, y) {
    if (state.touchTrail.length >= 28) {
      state.touchTrail.shift();
    }
    state.touchTrail.push({
      x,
      y,
      r: 9 + Math.random() * 5,
      color: SPARKLE_COLORS[state.touchTrail.length % SPARKLE_COLORS.length],
      life: 0.45,
      maxLife: 0.45
    });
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
      const prog = 1 - p.life / (p.maxLife || 1);
      if (p.kind === 'shockwave') {
        p.r = lerp(14, p.maxR || 120, prog);
        p.size = p.r;
        p.alpha = clamp(1 - prog, 0, 1);
        continue;
      }
      if (p.kind === 'bubble' || p.kind === 'ink_heart' || p.kind === 'heart') {
        p.vy -= 58 * dt;
        p.vx += Math.sin(state.t * 6 + i) * 16 * dt;
      } else if (p.kind === 'confetti') {
        p.vy += 170 * dt;
        p.vx *= Math.exp(-1.4 * dt);
      } else if (p.kind === 'wood') {
        p.vy += 260 * dt;
        p.vx *= Math.exp(-1.2 * dt);
      } else {
        p.vx *= Math.exp(-2.4 * dt);
        p.vy *= Math.exp(-2.4 * dt);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += (p.vrot || 0) * dt;
      p.alpha = clamp(p.life / (p.maxLife || 1), 0, 1);
    }

    const trail = state.touchTrail;
    for (let i = trail.length - 1; i >= 0; i--) {
      trail[i].life -= dt;
      if (trail[i].life <= 0) {
        trail.splice(i, 1);
      }
    }
  }

  // ==================== Level & Entity Initialization ====================
  function hydrateLevelEntities(L) {
    if (!L) return;
    const jellies = L.jellies || [];
    for (let i = 0; i < jellies.length; i++) {
      jellies[i].baseY = jellies[i].baseY ?? jellies[i].y;
      jellies[i].squash = jellies[i].squash || 0;
      jellies[i].glow = jellies[i].glow || 0;
      jellies[i].cooldown = 0;
    }
    const turtles = L.turtles || [];
    for (let i = 0; i < turtles.length; i++) {
      turtles[i].baseX = turtles[i].baseX ?? turtles[i].x;
      turtles[i].squash = turtles[i].squash || 0;
      turtles[i].cooldown = 0;
      turtles[i].facing = 1;
    }
    const puffers = L.puffers || [];
    for (let i = 0; i < puffers.length; i++) {
      puffers[i].puff = puffers[i].puff || 0;
      puffers[i].squash = puffers[i].squash || 0;
      puffers[i].cooldown = 0;
    }
    const anemones = L.anemones || [];
    for (let i = 0; i < anemones.length; i++) {
      anemones[i].wiggle = anemones[i].wiggle || 0;
      anemones[i].cooldown = 0;
    }
    const cannons = L.cannons || [];
    for (let i = 0; i < cannons.length; i++) {
      cannons[i].cooldown = cannons[i].cooldown || 0;
      cannons[i].loadAnim = cannons[i].loadAnim || 0;
    }
    const clams = L.clams || [];
    for (let i = 0; i < clams.length; i++) {
      clams[i].opened = Boolean(clams[i].opened);
      clams[i].openAnim = clams[i].opened ? 1 : 0;
    }
    const moonfish = L.moonfish || [];
    for (let i = 0; i < moonfish.length; i++) {
      moonfish[i].triggered = Boolean(moonfish[i].triggered);
      moonfish[i].morph = moonfish[i].morph || 0;
    }
    const friends = L.friends || [];
    for (let i = 0; i < friends.length; i++) {
      friends[i].found = Boolean(friends[i].found);
      friends[i].popAnim = friends[i].popAnim || 0;
    }
    if (L.volcanoScript) {
      L.volcanoScript.state = 'idle';
      L.volcanoScript.timer = 0;
      L.volcanoScript.triggered = false;
    }
  }

  function resetScene(sceneIdx, mode) {
    clearWinTimers();
    resetInputs();

    const list = getScenes();
    currentSceneIndex = clamp(Math.trunc(Number(sceneIdx) || 0), 0, Math.max(0, list.length - 1));
    const L = buildLevel(currentSceneIndex);
    hydrateLevelEntities(L);

    state.L = L;
    state.mode = mode;
    state.particles = [];
    state.touchTrail = [];
    state.followers = [];
    state.shellCount = 0;
    state.friendsFound = 0;
    state.jellyCombo = 0;
    state.goalRideAnim = 0;
    state.sharkThreat = 0;
    shellCombo = 0;
    shellComboTimer = 0;
    idleTimer = 0;
    hubInteractTimer = 0;
    lastHudShell = -1;
    lastHudFriendSig = '';
    cam.shake = 0;
    cam.shakeX = 0;
    cam.shakeY = 0;

    const spawnX = mode === 'hub' ? 255 : (L.spawn && typeof L.spawn.x === 'number' ? L.spawn.x : 200);
    const spawnY = mode === 'hub' ? 395 : (L.spawn && typeof L.spawn.y === 'number' ? L.spawn.y : 410);

    state.nemo = {
      x: spawnX,
      y: spawnY,
      vx: 0,
      vy: 0,
      r: 42,
      facing: 1,
      angle: 0,
      bend: 0,
      tailPhase: 0,
      luckyFinPhase: 0,
      spinAnim: 0,
      boostTimer: 0,
      shieldTimer: 0,
      squash: 0,
      blinkTimer: 2,
      lookX: 0.3,
      lookY: 0,
      mood: 'happy',
      onGround: false,
      inCurrent: false,
      inCannon: null,
      volcanoRide: 0
    };

    // Marlin in Reef / Hub and at Tank Reunion goal
    if (mode === 'hub' || L.id === 'reef') {
      const mx = 145;
      const my = clamp(safeGroundY(L, mx) - 185, 290, 445);
      state.marlin = {
        x: mx,
        y: my,
        vx: 0,
        vy: 0,
        facing: 1,
        tailPhase: 0,
        mood: 'happy',
        blinkTimer: 1.6,
        hugAnim: 0
      };
    } else if (L.id === 'tank' && L.goal) {
      state.marlin = {
        x: L.goal.x + 56,
        y: L.goal.y - 6,
        vx: 0,
        vy: 0,
        facing: -1,
        tailPhase: 0,
        mood: 'happy',
        blinkTimer: 1.4,
        hugAnim: 0
      };
    } else {
      state.marlin = null;
    }

    // Dory companion
    if (mode !== 'hub' && L.hasDory) {
      if (L.doryJoinX != null && L.doryJoinX > 0) {
        const dx = L.doryJoinX;
        const dy = clamp(safeGroundY(L, dx) - 200, 180, 420);
        state.dory = {
          active: true,
          joined: false,
          x: dx,
          y: dy,
          vx: 0,
          vy: 0,
          facing: -1,
          tailPhase: 0,
          blinkTimer: 1.8,
          mood: 'happy'
        };
      } else {
        state.dory = {
          active: true,
          joined: true,
          x: spawnX - 82,
          y: spawnY - 22,
          vx: 0,
          vy: 0,
          facing: 1,
          tailPhase: 0,
          blinkTimer: 1.8,
          mood: 'happy'
        };
      }
    } else {
      state.dory = null;
    }

    // Bruce Shark Chase
    if (mode !== 'hub' && L.sharkScript) {
      const sc = L.sharkScript;
      state.shark = {
        state: 'waiting',
        x: sc.startX ?? 390,
        y: sc.startY ?? 390,
        vx: 0,
        vy: 0,
        jawOpen: 0.12,
        revealTimer: 0,
        chompTimer: 2.3,
        lungeTimer: 0,
        stunTimer: 0,
        bonkTimer: 0
      };
    } else {
      state.shark = null;
    }

    // Initial Camera framing
    if (mode === 'hub') {
      cam.x = 0;
    } else {
      const ratio = state.shark ? 0.42 : 0.34;
      cam.x = clamp(state.nemo.x - cam.w * ratio, 0, Math.max(0, (L.width || 4000) - cam.w));
    }
    cam.y = 0;

    audioSetSharkIntensity(0);
    syncOverlays();
  }

  function startScene(idx) {
    audioInit();
    const list = getScenes();
    const safeIdx = clamp(Math.trunc(Number(idx) || 0), 0, Math.max(0, list.length - 1));
    save.lastScene = safeIdx;
    writeSave();

    resetScene(safeIdx, 'play');
    const scene = list[safeIdx];
    audioStartMusic((scene && scene.theme) || 'reef');
  }

  function goHome() {
    audioInit();
    resetScene(0, 'hub');
    audioStartMusic('hub');
  }

  function triggerHop() {
    if (state.mode === 'win') return;
    const nemo = state.nemo;
    if (nemo.inCannon) return;

    idleTimer = 0;
    hideTutorHand();

    if (state.mode === 'hub') {
      nemo.vy = -260;
      nemo.vx += nemo.facing * 120;
      nemo.spinAnim = 1.0;
      nemo.squash = 0.7;
      spawnBurst('bubble', nemo.x, nemo.y, 10, 145);
      spawnShockwave(nemo.x, nemo.y, 88, '#9bf6ff', 0.38);
      audioSfx('hop');
      return;
    }

    nemo.vy = -345;
    nemo.vx = clamp(nemo.vx + nemo.facing * 220, -560, 560);
    nemo.spinAnim = 1.0;
    nemo.boostTimer = Math.max(nemo.boostTimer, 0.35);
    nemo.squash = 0.78;
    nemo.onGround = false;

    spawnBurst('bubble', nemo.x, nemo.y + 8, 12, 165);
    spawnShockwave(nemo.x, nemo.y, 96, '#8cf2ff', 0.38);
    audioSfx('hop');
  }

  function setInput(obj) {
    if (!obj || typeof obj !== 'object') return;
    if (typeof obj.x === 'number' && Number.isFinite(obj.x)) {
      apiInputX = clamp(obj.x, -1, 1);
    }
    if (typeof obj.y === 'number' && Number.isFinite(obj.y)) {
      apiInputY = clamp(obj.y, -1, 1);
    }
    if (obj.hop) {
      triggerHop();
    }
  }

  // ==================== Friend Discovery ====================
  function collectFriend(f) {
    if (!f || f.found) return;
    f.found = true;
    f.popAnim = 1.0;
    state.friendsFound++;

    if (f.kind === 'pearl') {
      spawnBurst('ink_heart', f.x, f.y, 14, 155, '#ff85c0');
    } else {
      spawnBurst('heart', f.x, f.y, 10, 150, '#ff85a1');
      spawnBurst('sparkle', f.x, f.y, 10, 175, '#ffe066');
    }
    spawnShockwave(f.x, f.y, 110, '#ffd6e7', 0.45);
    audioSfx('friend');

    if (f.follow) {
      state.followers.push({
        id: f.id,
        kind: f.kind,
        x: f.x,
        y: f.y,
        vx: 0,
        vy: 0,
        facing: state.nemo.facing,
        tailPhase: Math.random() * Math.PI * 2,
        phase: state.followers.length * 0.9,
        popAnim: 1.0
      });
    }

    updateHudDOM();
  }

  // ==================== Simulation Step ====================
  function stepHub(dt) {
    const L = state.L;
    const nemo = state.nemo;
    const marlin = state.marlin;

    const homeX = 255;
    const homeY = clamp(safeGroundY(L, homeX) - 215, 290, 425);

    if (canvasTarget) {
      hubInteractTimer = 1.6;
      const dx = canvasTarget.x - nemo.x;
      const dy = canvasTarget.y - nemo.y;
      const d = Math.hypot(dx, dy);
      if (d > 8) {
        const spd = 340 * clamp(d / 75, 0.25, 1);
        nemo.vx = lerp(nemo.vx, (dx / d) * spd, clamp(dt * 8, 0, 1));
        nemo.vy = lerp(nemo.vy, (dy / d) * spd, clamp(dt * 8, 0, 1));
        if (Math.abs(dx) > 10) nemo.facing = dx >= 0 ? 1 : -1;
      } else {
        nemo.vx *= Math.exp(-5 * dt);
        nemo.vy *= Math.exp(-5 * dt);
      }
      if (Math.random() < dt * 10) {
        spawnBubble(nemo.x - nemo.facing * 24, nemo.y, -nemo.facing * 20, -50, 4 + Math.random() * 4, 0.7);
      }
    } else if (hubInteractTimer > 0) {
      hubInteractTimer -= dt;
      nemo.vx *= Math.exp(-2.8 * dt);
      nemo.vy += (homeY - nemo.y) * 1.4 * dt;
      nemo.vy *= Math.exp(-2.8 * dt);
    } else {
      const targetX = homeX + Math.sin(state.t * 0.85) * 95;
      const targetY = homeY + Math.sin(state.t * 1.7) * 32;
      const dx = targetX - nemo.x;
      const dy = targetY - nemo.y;
      nemo.vx = lerp(nemo.vx, clamp(dx * 2.4, -180, 180), clamp(dt * 4, 0, 1));
      nemo.vy = lerp(nemo.vy, clamp(dy * 2.4, -130, 130), clamp(dt * 4, 0, 1));
      if (Math.abs(nemo.vx) > 14) nemo.facing = nemo.vx >= 0 ? 1 : -1;
    }

    nemo.x += nemo.vx * dt;
    nemo.y += nemo.vy * dt;

    // Gentle bounds in hub around Home Anemone
    nemo.x = clamp(nemo.x, 70, Math.min(940, cam.w - 50));
    const ceilY = (L.surfaceY ?? 72) + nemo.r * 0.7;
    const floorY = safeGroundY(L, nemo.x) - nemo.r * 0.72;
    nemo.y = clamp(nemo.y, ceilY, floorY);

    nemo.tailPhase += dt * (5.5 + Math.hypot(nemo.vx, nemo.vy) * 0.03);
    nemo.luckyFinPhase += dt * 7.2;
    nemo.spinAnim = Math.max(0, nemo.spinAnim - dt * 2.2);
    nemo.squash = Math.max(0, nemo.squash - dt * 3.5);
    nemo.bend = lerp(nemo.bend, clamp(-nemo.vy / 380, -1, 1), clamp(dt * 8, 0, 1));
    nemo.angle = lerp(nemo.angle, clamp(nemo.vy / 700, -0.4, 0.4) * nemo.facing, clamp(dt * 8, 0, 1));
    nemo.lookX = lerp(nemo.lookX, nemo.facing * 0.35, clamp(dt * 6, 0, 1));
    nemo.lookY = lerp(nemo.lookY, 0, clamp(dt * 6, 0, 1));

    nemo.blinkTimer -= dt;
    if (nemo.blinkTimer <= -0.14) nemo.blinkTimer = 2.0 + Math.random() * 2.4;

    if (marlin) {
      const mx = 145 + Math.sin(state.t * 0.65) * 28;
      const my = clamp(safeGroundY(L, mx) - 185, 290, 445) + Math.cos(state.t * 1.2) * 16;
      marlin.vx = (mx - marlin.x) * 3;
      marlin.vy = (my - marlin.y) * 3;
      marlin.x = lerp(marlin.x, mx, clamp(dt * 4, 0, 1));
      marlin.y = lerp(marlin.y, my, clamp(dt * 4, 0, 1));
      marlin.facing = nemo.x >= marlin.x - 10 ? 1 : -1;
      marlin.tailPhase += dt * 5.2;
      marlin.blinkTimer -= dt;
      if (marlin.blinkTimer <= -0.14) marlin.blinkTimer = 2.4 + Math.random() * 2.2;
    }

    // Gently wiggle home anemone in hub
    const anemones = L.anemones || [];
    for (let i = 0; i < anemones.length; i++) {
      anemones[i].wiggle = Math.max(0, (anemones[i].wiggle || 0) - dt * 2);
      if (dist(nemo, anemones[i]) < (anemones[i].r || 58) + nemo.r * 0.5 && anemones[i].wiggle <= 0.1) {
        anemones[i].wiggle = 0.85;
      }
    }

    if (Math.random() < dt * 2.4) {
      spawnBubble(140 + Math.random() * 720, 620, (Math.random() - 0.5) * 18, -(45 + Math.random() * 45), 4 + Math.random() * 5, 2.2);
    }

    cam.x = lerp(cam.x, clamp(nemo.x - cam.w * 0.35, 0, Math.max(0, 1000 - cam.w)), clamp(dt * 4, 0, 1));
    updateParticles(dt);
  }

  function stepCannonState(dt) {
    const nemo = state.nemo;
    const L = state.L;
    const cannons = L.cannons || [];

    for (let i = 0; i < cannons.length; i++) {
      cannons[i].cooldown = Math.max(0, (cannons[i].cooldown || 0) - dt);
      cannons[i].loadAnim = Math.max(0, (cannons[i].loadAnim || 0) - dt * 2.5);
    }

    if (nemo.inCannon) {
      const ic = nemo.inCannon;
      const c = ic.cannon;
      ic.timer -= dt;
      nemo.x = lerp(nemo.x, c.x, clamp(dt * 18, 0, 1));
      nemo.y = lerp(nemo.y, c.y, clamp(dt * 18, 0, 1));
      nemo.vx = 0;
      nemo.vy = 0;
      nemo.angle = c.angle ?? -0.22;
      nemo.facing = Math.cos(nemo.angle) >= 0 ? 1 : -1;
      nemo.squash = 0.45;
      c.loadAnim = clamp(ic.timer / (ic.duration || 0.32), 0, 1);

      if (ic.timer <= 0) {
        const ang = c.angle ?? -0.22;
        const pwr = c.power ?? 700;
        nemo.inCannon = null;
        nemo.vx = Math.cos(ang) * pwr;
        nemo.vy = Math.sin(ang) * pwr;
        nemo.boostTimer = 0.85;
        nemo.shieldTimer = 0.85;
        nemo.spinAnim = 1.0;
        nemo.onGround = false;
        c.cooldown = 1.2;
        cam.shake = 10;
        spawnBurst('bubble', c.x + Math.cos(ang) * 32, c.y + Math.sin(ang) * 32, 18, 220);
        spawnBurst('sparkle', c.x, c.y, 10, 190, '#ffe066');
        spawnShockwave(c.x, c.y, 138, '#9bf6ff', 0.45);
        audioSfx('cannonFire');
      }
      return true;
    }

    for (let i = 0; i < cannons.length; i++) {
      const c = cannons[i];
      if ((c.cooldown || 0) <= 0 && dist(nemo, c) < 72) {
        nemo.inCannon = { cannon: c, timer: 0.32, duration: 0.32 };
        nemo.vx = 0;
        nemo.vy = 0;
        c.loadAnim = 1.0;
        spawnBurst('bubble', c.x, c.y, 6, 95);
        audioSfx('cannonLoad');
        return true;
      }
    }

    return false;
  }

  function stepNemoMovement(dt) {
    const L = state.L;
    const nemo = state.nemo;

    const keyX = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
    const keyY = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0);
    const inputX = clamp(padInputX + keyX + apiInputX, -1, 1);
    const inputY = clamp(padInputY + keyY + apiInputY, -1, 1);

    const hasDirectionalInput = Math.abs(inputX) > 0.05 || Math.abs(inputY) > 0.08;
    if (hasDirectionalInput || canvasTarget) {
      idleTimer = 0;
      hideTutorHand();
    }

    const prevX = nemo.x;
    const prevY = nemo.y;
    const wasInCurrent = nemo.inCurrent;
    nemo.inCurrent = false;

    if (canvasTarget) {
      const dx = canvasTarget.x - nemo.x;
      const dy = canvasTarget.y - nemo.y;
      const d = Math.hypot(dx, dy);
      const maxSpd = nemo.boostTimer > 0 ? 520 : 370;
      if (d > 8) {
        const factor = clamp(d / 65, 0.25, 1);
        const dvx = (dx / d) * maxSpd * factor;
        const dvy = (dy / d) * maxSpd * factor;
        nemo.vx = lerp(nemo.vx, dvx, clamp(dt * 8.5, 0, 1));
        nemo.vy = lerp(nemo.vy, dvy, clamp(dt * 8.5, 0, 1));
        if (Math.abs(dx) > 12) nemo.facing = dx >= 0 ? 1 : -1;
      } else {
        nemo.vx *= Math.exp(-6 * dt);
        nemo.vy *= Math.exp(-6 * dt);
      }
      nemo.onGround = false;
    } else {
      const targetMaxVx = nemo.boostTimer > 0 ? 520 : 330;
      if (Math.abs(inputX) > 0.05) {
        const tvx = inputX * targetMaxVx;
        if (nemo.boostTimer > 0 && Math.sign(nemo.vx) === Math.sign(inputX) && Math.abs(nemo.vx) > Math.abs(tvx)) {
          nemo.vx *= Math.exp(-1.1 * dt);
        } else {
          nemo.vx = lerp(nemo.vx, tvx, clamp(dt * 7.5, 0, 1));
        }
        nemo.facing = inputX > 0 ? 1 : -1;
      } else {
        nemo.vx *= Math.exp(-3.8 * dt);
      }

      const gY = safeGroundY(L, nemo.x);
      const cruiseY = clamp(gY - 185, 290, 455);

      if (Math.abs(inputY) > 0.08) {
        const tvy = inputY * 310;
        nemo.vy = lerp(nemo.vy, tvy, clamp(dt * 7.5, 0, 1));
        if (inputY < 0) nemo.onGround = false;
      } else if (!wasInCurrent) {
        if (nemo.y < cruiseY - 26 && !nemo.onGround) {
          // Graceful underwater gravity arc back down from hops / bounces
          nemo.vy = Math.min(260, nemo.vy + 340 * dt);
        } else if (!nemo.onGround) {
          // Smart Buoyancy eases smoothly toward comfortable reef-cruising depth
          const desiredVy = clamp((cruiseY - nemo.y) * 2.8, -165, 165);
          nemo.vy = lerp(nemo.vy, desiredVy, clamp(dt * 5.0, 0, 1));
        }
      }
    }

    // EAC Currents
    const currents = L.currents || [];
    for (let i = 0; i < currents.length; i++) {
      const cur = currents[i];
      const pts = cur.points || [];
      const curR = cur.radius || 84;
      const curSpeed = cur.speed || 430;
      for (let s = 0; s < pts.length - 1; s++) {
        const hit = distToSegment(nemo.x, nemo.y, pts[s].x, pts[s].y, pts[s + 1].x, pts[s + 1].y);
        if (hit.dist <= curR) {
          nemo.inCurrent = true;
          nemo.onGround = false;
          // Allow triggerHop() upward out of stream if rising fast
          if (nemo.vy > -230) {
            const pullX = hit.tx * curSpeed + (hit.qx - nemo.x) * 2.1;
            const pullY = hit.ty * curSpeed + (hit.qy - nemo.y) * 2.4;
            nemo.vx = lerp(nemo.vx, pullX, clamp(dt * 6.5, 0, 1));
            nemo.vy = lerp(nemo.vy, pullY, clamp(dt * 6.5, 0, 1));
            if (Math.abs(hit.tx) > 0.15) nemo.facing = hit.tx >= 0 ? 1 : -1;
          }
          break;
        }
      }
      if (nemo.inCurrent) break;
    }

    // Bubble Geysers
    const geysers = L.geysers || [];
    for (let i = 0; i < geysers.length; i++) {
      const g = geysers[i];
      if (Math.abs(nemo.x - g.x) <= (g.w || 84) * 0.65 && nemo.y <= g.y + 16 && nemo.y >= (g.topY || 220)) {
        const lift = -((g.power || 540) * 0.62);
        nemo.vy = lerp(nemo.vy, lift, clamp(dt * 4.5, 0, 1));
        nemo.onGround = false;
        if (Math.random() < dt * 10) {
          spawnBubble(g.x + (Math.random() - 0.5) * 32, nemo.y + 18, (Math.random() - 0.5) * 30, -140, 5 + Math.random() * 5, 0.8);
        }
      }
    }

    // Integrate position
    nemo.x += nemo.vx * dt;
    nemo.y += nemo.vy * dt;

    // Grounded Terraces (one-way upper landing)
    nemo.onGround = false;
    const terraces = L.terraces || L.platforms || [];
    const halfH = nemo.r * 0.72;
    const prevBottom = prevY + halfH;
    const curBottom = nemo.y + halfH;

    for (let i = 0; i < terraces.length; i++) {
      const plat = terraces[i];
      if (nemo.x >= plat.x - 10 && nemo.x <= plat.x + plat.w + 10) {
        const platY = plat.y + (plat.slope || 0) * (nemo.x - plat.x);
        if (prevBottom <= platY + 14 && curBottom >= platY && nemo.vy >= 0) {
          nemo.y = platY - halfH;
          nemo.vy = 0;
          nemo.onGround = true;
          state.jellyCombo = 0;

          if (plat.kind === 'ship_ramp' && (nemo.vx > 40 || inputX > 0)) {
            nemo.vx = clamp(nemo.vx + 180, 180, 540);
            nemo.vy = -210;
            nemo.onGround = false;
            nemo.boostTimer = Math.max(nemo.boostTimer, 0.35);
            spawnBurst('bubble', nemo.x, nemo.y + 18, 7, 115);
          }
          break;
        }
      }
    }

    // World Boundary Clamping
    nemo.x = clamp(nemo.x, 45, (L.width || 4200) - 45);
    const floorY = safeGroundY(L, nemo.x) - halfH;
    const ceilY = nemo.volcanoRide > 0 ? 16 : (L.surfaceY ?? 72) + nemo.r * 0.65;

    if (nemo.y >= floorY) {
      nemo.y = floorY;
      if (nemo.vy > 0) nemo.vy = 0;
      nemo.onGround = true;
      state.jellyCombo = 0;
    } else if (nemo.y < ceilY) {
      nemo.y = ceilY;
      if (nemo.vy < 0) nemo.vy *= 0.25;
    }

    // Swimming bubble trail when fast
    if (Math.hypot(nemo.vx, nemo.vy) > 210 && Math.random() < dt * 12) {
      spawnBubble(nemo.x - nemo.facing * 26, nemo.y + (Math.random() - 0.5) * 14, -nemo.vx * 0.15, -45, 4 + Math.random() * 4, 0.65);
    }
    if (canvasTarget && Math.hypot(nemo.x - prevX, nemo.y - prevY) > 1.5 && Math.random() < dt * 24) {
      addTouchDot(nemo.x - nemo.facing * 18, nemo.y);
    }
  }

  function stepWorldInteractions(dt) {
    const L = state.L;
    const nemo = state.nemo;

    // 1. Ticklish Anemones
    const anemones = L.anemones || [];
    for (let i = 0; i < anemones.length; i++) {
      const a = anemones[i];
      a.wiggle = Math.max(0, (a.wiggle || 0) - dt * 2.2);
      a.cooldown = Math.max(0, (a.cooldown || 0) - dt);
      if ((a.cooldown || 0) <= 0 && dist(nemo, a) < (a.r || 58) + nemo.r * 0.55) {
        a.wiggle = 1.0;
        a.cooldown = 0.28;
        nemo.vy = -370;
        nemo.onGround = false;
        nemo.squash = 0.6;
        spawnBurst('heart', a.x, a.y - 16, 7, 130, '#ff85c0');
        spawnBurst('bubble', a.x, a.y - 12, 8, 145);
        audioSfx('anemone');
      }
    }

    // 2. Yawning Clams / Chests
    const clams = L.clams || [];
    for (let i = 0; i < clams.length; i++) {
      const c = clams[i];
      if (c.opened) {
        c.openAnim = Math.min(1, (c.openAnim || 0) + dt * 4);
      } else if (dist(nemo, c) < 88) {
        c.opened = true;
        c.openAnim = 0.05;
        L.shells = L.shells || [];
        for (let k = 0; k < 4; k++) {
          const ang = -Math.PI * 0.8 + (k / 3) * (Math.PI * 0.6);
          const spd = 190 + (k % 2) * 35;
          L.shells.push({
            x: c.x,
            y: c.y - 14,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 45,
            r: 22,
            hue: k % 5,
            taken: false,
            phase: k * 0.7,
            popTimer: 0.25
          });
        }
        spawnBurst('sparkle', c.x, c.y - 14, 12, 165, '#ffe066');
        spawnBurst('bubble', c.x, c.y - 12, 8, 130);
        audioSfx('clam');
      }
    }

    // 3. Bioluminescent Jellyfish
    const jellies = L.jellies || [];
    for (let i = 0; i < jellies.length; i++) {
      const j = jellies[i];
      j.baseY = j.baseY ?? j.y;
      j.y = j.baseY + Math.sin(state.t * 1.8 + (j.phase || 0)) * 14;
      j.squash = Math.max(0, (j.squash || 0) - dt * 3.5);
      j.glow = Math.max(0, (j.glow || 0) - dt * 2.2);
      j.cooldown = Math.max(0, (j.cooldown || 0) - dt);

      if ((j.cooldown || 0) <= 0 && dist(nemo, j) < (j.r || 62) + nemo.r * 0.72) {
        j.squash = 1.0;
        j.glow = 1.0;
        j.cooldown = 0.22;
        nemo.vy = -510;
        nemo.vx = Math.max(nemo.vx, 220);
        nemo.onGround = false;
        nemo.squash = 0.75;
        nemo.spinAnim = Math.max(nemo.spinAnim, 0.55);
        state.jellyCombo++;
        spawnShockwave(j.x, j.y, (j.r || 62) * 1.9, '#ff66c4', 0.45);
        spawnBurst('sparkle', j.x, j.y - 12, 10, 170, '#ff85d8');
        audioSfx('jelly', state.jellyCombo);
      }
    }

    // 4. Morphing Silver Moonfish
    const moonfish = L.moonfish || [];
    for (let i = 0; i < moonfish.length; i++) {
      const m = moonfish[i];
      if (!m.triggered && dist(nemo, m) < 230) {
        m.triggered = true;
        audioSfx('moonfish');
        L.shells = L.shells || [];
        for (let k = 0; k < 3; k++) {
          const ang = -Math.PI * 0.72 + (k / 2) * (Math.PI * 0.44);
          L.shells.push({
            x: m.x,
            y: m.y,
            vx: Math.cos(ang) * 165,
            vy: Math.sin(ang) * 165 - 20,
            r: 22,
            hue: (k + 2) % 5,
            taken: false,
            phase: k * 0.8,
            popTimer: 0.25
          });
        }
        spawnBurst('sparkle', m.x, m.y, 12, 165, '#c8f4ff');
      }
      if (m.triggered) {
        m.morph = Math.min(1, (m.morph || 0) + dt * 1.4);
      }
    }

    // 5. Cruising Sea Turtles
    const turtles = L.turtles || [];
    for (let i = 0; i < turtles.length; i++) {
      const tr = turtles[i];
      tr.baseX = tr.baseX ?? tr.x;
      const rangeX = tr.rangeX || 150;
      const omega = (tr.speed || 70) > 5 ? (tr.speed || 70) / Math.max(40, rangeX) : (tr.speed || 0.9);
      const prevX = tr.x;
      tr.x = tr.baseX + Math.sin(state.t * omega + (tr.phase || 0)) * rangeX;
      tr.facing = tr.x >= prevX ? 1 : -1;
      tr.squash = Math.max(0, (tr.squash || 0) - dt * 3.5);
      tr.cooldown = Math.max(0, (tr.cooldown || 0) - dt);

      if ((tr.cooldown || 0) <= 0 && dist(nemo, tr) < (tr.r || 68) + nemo.r * 0.65) {
        tr.squash = 1.0;
        tr.cooldown = 0.24;
        nemo.vy = -420;
        nemo.vx = Math.max(nemo.vx, 340);
        nemo.onGround = false;
        nemo.boostTimer = Math.max(nemo.boostTimer, 0.45);
        nemo.squash = 0.68;
        spawnBurst('sparkle', tr.x, tr.y - 16, 10, 175, '#ffd43b');
        spawnShockwave(tr.x, tr.y, 108, '#80ed99', 0.42);
        audioSfx('turtleBounce');
      }
    }

    // 6. Inflatable Bloat Pufferfish
    const puffers = L.puffers || [];
    for (let i = 0; i < puffers.length; i++) {
      const p = puffers[i];
      const d = dist(nemo, p);
      const targetPuff = d < 210 ? 1 : 0;
      const prevPuff = p.puff || 0;
      p.puff = lerp(prevPuff, targetPuff, clamp(dt * (targetPuff > prevPuff ? 6.2 : 2.5), 0, 1));
      if (prevPuff <= 0.25 && p.puff > 0.25) {
        audioSfx('puffer');
      }
      p.squash = Math.max(0, (p.squash || 0) - dt * 3.5);
      p.cooldown = Math.max(0, (p.cooldown || 0) - dt);

      const curR = lerp(p.baseR || 32, p.puffR || 74, p.puff);
      if ((p.cooldown || 0) <= 0 && d < curR + nemo.r * 0.65) {
        p.squash = 1.0;
        p.cooldown = 0.26;
        nemo.vy = -520;
        nemo.onGround = false;
        nemo.squash = 0.72;
        spawnBurst('bubble', p.x, p.y, 12, 175);
        spawnShockwave(p.x, p.y, curR * 1.8, '#ffe066', 0.4);
        audioSfx('puffer');
      }
    }

    // 7. Magnetic Shells
    if (shellComboTimer > 0) {
      shellComboTimer -= dt;
      if (shellComboTimer <= 0) shellCombo = 0;
    }
    const shells = L.shells || [];
    for (let i = 0; i < shells.length; i++) {
      const s = shells[i];
      if (s.taken) continue;
      if ((s.popTimer || 0) > 0) {
        s.popTimer -= dt;
      }
      if (typeof s.vx === 'number' || typeof s.vy === 'number') {
        s.x += (s.vx || 0) * dt;
        s.y += (s.vy || 0) * dt;
        s.vx = (s.vx || 0) * Math.exp(-3.0 * dt);
        s.vy = ((s.vy || 0) + 120 * dt) * Math.exp(-2.2 * dt);
      }

      const dx = nemo.x - s.x;
      const dy = nemo.y - s.y;
      const d = Math.hypot(dx, dy);

      if (d < 155 && (s.popTimer || 0) <= 0) {
        const pull = 320 + (155 - d) * 3.0;
        s.x += (dx / Math.max(1, d)) * pull * dt;
        s.y += (dy / Math.max(1, d)) * pull * dt;
      }

      if (d < 68 && (s.popTimer || 0) <= 0.12) {
        s.taken = true;
        state.shellCount++;
        shellCombo++;
        shellComboTimer = 1.15;
        spawnBurst('sparkle', s.x, s.y, 8, 140, '#ffe066');
        audioSfx('shell', shellCombo - 1);
      }
    }

    // 8. Hide-and-Seek Friends
    const friends = L.friends || [];
    for (let i = 0; i < friends.length; i++) {
      const f = friends[i];
      if (f.popAnim > 0) {
        f.popAnim = Math.max(0, f.popAnim - dt * 1.4);
      }
      if (!f.found && dist(nemo, f) < 115) {
        collectFriend(f);
      }
    }
  }

  function stepCompanions(dt) {
    const nemo = state.nemo;
    const dory = state.dory;

    if (dory && dory.active) {
      if (!dory.joined) {
        dory.y += Math.sin(state.t * 2.4) * 16 * dt;
        dory.facing = nemo.x >= dory.x ? 1 : -1;
        dory.tailPhase += dt * 4.5;
        if (dist(nemo, dory) < 165 || nemo.x >= dory.x) {
          dory.joined = true;
          spawnBurst('heart', dory.x, dory.y - 14, 8, 130, '#74c0fc');
          audioSfx('friend');
        }
      } else {
        const targetX = nemo.x - nemo.facing * 82;
        const targetY = nemo.y - 24 + Math.sin(state.t * 3.1) * 14;
        dory.vx = (targetX - dory.x) * 4.2;
        dory.vy = (targetY - dory.y) * 4.2;
        dory.x += dory.vx * dt;
        dory.y += dory.vy * dt;
        dory.facing = Math.abs(targetX - dory.x) > 12 ? (targetX >= dory.x ? 1 : -1) : nemo.facing;
        dory.tailPhase += dt * (5.5 + Math.hypot(dory.vx, dory.vy) * 0.03);
      }
      dory.blinkTimer -= dt;
      if (dory.blinkTimer <= -0.14) dory.blinkTimer = 2.1 + Math.random() * 2.4;
      dory.mood = state.shark && state.shark.state !== 'waiting' && state.shark.state !== 'bonked' ? 'excited' : 'happy';
    }

    // Conga-line followers
    const followers = state.followers;
    let leadX = dory && dory.joined ? dory.x : nemo.x;
    let leadY = dory && dory.joined ? dory.y : nemo.y;
    let leadFacing = dory && dory.joined ? dory.facing : nemo.facing;

    for (let i = 0; i < followers.length; i++) {
      const fl = followers[i];
      const slotX = leadX - leadFacing * 64;
      const slotY = leadY + Math.sin(state.t * 3.4 + (fl.phase || 0)) * 14;
      fl.vx = (slotX - fl.x) * 4.6;
      fl.vy = (slotY - fl.y) * 4.6;
      fl.x += fl.vx * dt;
      fl.y += fl.vy * dt;
      fl.facing = Math.abs(slotX - fl.x) > 10 ? (slotX >= fl.x ? 1 : -1) : leadFacing;
      fl.tailPhase += dt * (6 + Math.hypot(fl.vx, fl.vy) * 0.028);
      fl.popAnim = Math.max(0, (fl.popAnim || 0) - dt * 1.5);
      leadX = fl.x;
      leadY = fl.y;
      leadFacing = fl.facing;
    }

    // Marlin in Reef or Tank
    const marlin = state.marlin;
    if (marlin) {
      if (state.L && state.L.id === 'tank' && state.mode === 'win') {
        const hugX = nemo.x + 48;
        const hugY = nemo.y;
        marlin.x = lerp(marlin.x, hugX, clamp(dt * 4, 0, 1));
        marlin.y = lerp(marlin.y, hugY, clamp(dt * 4, 0, 1));
        marlin.facing = -1;
        marlin.hugAnim = Math.min(1, (marlin.hugAnim || 0) + dt * 2.2);
      } else {
        marlin.y += Math.sin(state.t * 2.0) * 10 * dt;
        marlin.facing = nemo.x >= marlin.x ? 1 : -1;
      }
      marlin.tailPhase += dt * 5.2;
      marlin.blinkTimer -= dt;
      if (marlin.blinkTimer <= -0.14) marlin.blinkTimer = 2.3 + Math.random() * 2.2;
    }
  }

  function stepSharkScript(dt) {
    const L = state.L;
    const sc = L.sharkScript;
    const shark = state.shark;
    const nemo = state.nemo;
    if (!sc || !shark) {
      state.sharkThreat = 0;
      return;
    }

    const triggerX = sc.triggerX ?? 500;
    const archX = sc.archX ?? 4080;
    const minGap = sc.minGap ?? 170;
    const idealGap = sc.idealGap ?? 280;
    const maxGap = sc.maxGap ?? 395;

    if (shark.stunTimer > 0) shark.stunTimer = Math.max(0, shark.stunTimer - dt);

    if (shark.state === 'waiting') {
      shark.x = 390;
      shark.y = 390 + Math.sin(state.t * 2.2) * 8;
      shark.jawOpen = 0.12 + Math.sin(state.t * 3) * 0.04;
      state.sharkThreat = 0;
      audioSetSharkIntensity(0);

      if (nemo.x >= triggerX) {
        shark.state = 'reveal';
        shark.revealTimer = 0.9;
        cam.shake = 14;
        spawnBurst('wood', shark.x + 50, shark.y, 12, 220, '#8d6e63');
        spawnBurst('bubble', shark.x + 40, shark.y, 16, 200);
        audioSfx('sharkReveal');
      }
      return;
    }

    if (shark.state === 'reveal') {
      shark.revealTimer -= dt;
      shark.jawOpen = lerp(shark.jawOpen, 0.85, clamp(dt * 8, 0, 1));
      shark.x = lerp(shark.x, nemo.x - idealGap, clamp(dt * 2.5, 0, 1));
      shark.y = lerp(shark.y, nemo.y, clamp(dt * 3, 0, 1));
      state.sharkThreat = 0.65;
      audioSetSharkIntensity(0.65);

      if (shark.revealTimer <= 0) {
        shark.state = 'chasing';
        shark.chompTimer = 2.4;
      }
      return;
    }

    if (shark.state === 'bonked') {
      shark.bonkTimer = Math.max(0, (shark.bonkTimer || 12) - dt);
      shark.x = lerp(shark.x, archX - 65, clamp(dt * 6, 0, 1));
      shark.y = lerp(shark.y, 380, clamp(dt * 4, 0, 1)) + Math.sin(state.t * 5) * 2;
      shark.jawOpen = 0.08;
      state.sharkThreat = 0;
      audioSetSharkIntensity(0);
      return;
    }

    // Check reaching sunny arch
    if (nemo.x >= archX) {
      shark.state = 'bonked';
      shark.x = archX - 65;
      shark.bonkTimer = 12;
      cam.shake = 14;
      state.sharkThreat = 0;
      audioSetSharkIntensity(0);
      spawnBurst('sparkle', archX - 40, shark.y, 14, 210, '#ffe066');
      spawnBurst('bubble', archX - 40, shark.y, 16, 190);
      spawnShockwave(archX - 40, shark.y, 140, '#ffd43b', 0.5);
      audioSfx('sharkBonk');
      audioStartMusic('reef');
      return;
    }

    // Active Chase ('chasing' | 'windup' | 'lunge')
    shark.y = lerp(shark.y, nemo.y, clamp(dt * 4.2, 0, 1));

    const gap = nemo.x - shark.x;

    if (shark.state === 'chasing') {
      if (shark.stunTimer > 0) {
        // Knocked back safely while Nemo zooms ahead
        shark.vx = lerp(shark.vx, 90, clamp(dt * 3.5, 0, 1));
      } else {
        let targetSpeed = 245;
        if (gap > maxGap) {
          targetSpeed = 385;
        } else if (gap > idealGap) {
          targetSpeed = 315;
        } else if (gap < minGap + 35) {
          targetSpeed = 190;
        }
        shark.vx = lerp(shark.vx, targetSpeed, clamp(dt * 4.5, 0, 1));
      }
      shark.x += shark.vx * dt;

      // Keep Bruce rubber-banded inside maxGap unless stunned
      if (shark.stunTimer <= 0 && nemo.x - shark.x > maxGap) {
        shark.x = nemo.x - maxGap;
      }

      shark.jawOpen = lerp(shark.jawOpen, 0.2 + Math.sin(state.t * 4) * 0.06, clamp(dt * 6, 0, 1));

      if (shark.stunTimer <= 0) {
        shark.chompTimer -= dt;
        if (shark.chompTimer <= 0) {
          shark.state = 'windup';
          shark.lungeTimer = 0.55;
          audioSfx('sharkWindup');
        }
      }
    } else if (shark.state === 'windup') {
      shark.lungeTimer -= dt;
      shark.jawOpen = lerp(shark.jawOpen, 1.0, clamp(dt * 10, 0, 1));
      shark.x += 170 * dt;
      if (shark.lungeTimer <= 0) {
        shark.state = 'lunge';
        shark.lungeTimer = 0.35;
        cam.shake = 8;
        spawnShockwave(shark.x + 86, shark.y, 125, '#ffffff', 0.36);
        spawnBurst('bubble', shark.x + 82, shark.y, 10, 180);
        audioSfx('chomp');
      }
    } else if (shark.state === 'lunge') {
      shark.lungeTimer -= dt;
      shark.jawOpen = lerp(shark.jawOpen, 0.1, clamp(dt * 18, 0, 1));
      shark.x += 430 * dt;
      if (shark.lungeTimer <= 0) {
        shark.state = 'chasing';
        shark.chompTimer = 2.45;
      }
    }

    // Clamp Bruce safely behind arch
    if (shark.x > archX - 95) shark.x = archX - 95;

    // Toddler Safety Net: NEVER die! Bounce Nemo safely forward with golden bubble shield
    if (nemo.x - shark.x < minGap && shark.stunTimer <= 0 && !nemo.inCannon) {
      shark.stunTimer = 2.0;
      shark.state = 'chasing';
      shark.chompTimer = 2.4;
      nemo.shieldTimer = 1.9;
      nemo.boostTimer = 1.0;
      nemo.vx = 520;
      nemo.vy = Math.min(nemo.vy, -120);
      nemo.squash = 0.7;
      cam.shake = 7;
      spawnShockwave(nemo.x, nemo.y, 130, '#ffe066', 0.48);
      spawnBurst('heart', nemo.x, nemo.y, 8, 160, '#ff85c0');
      spawnBurst('bubble', nemo.x, nemo.y, 12, 185);
      audioSfx('sharkSafe');
    }

    const updatedGap = nemo.x - shark.x;
    const threat = clamp(1 - (updatedGap - minGap) / Math.max(40, maxGap - minGap), 0.15, 1);
    state.sharkThreat = shark.stunTimer > 0 ? threat * 0.4 : threat;
    audioSetSharkIntensity(state.sharkThreat);
  }

  function stepVolcanoScript(dt) {
    const L = state.L;
    const vs = L.volcanoScript;
    const nemo = state.nemo;
    if (!vs) return;

    const crater = { x: vs.craterX, y: vs.craterY };

    if (vs.state === 'idle') {
      const nearCrater = dist(nemo, crater) < 145 ||
        (Math.abs(nemo.x - vs.craterX) < 90 && nemo.y >= vs.craterY - 95 && nemo.y <= vs.craterY + 150);
      if (nearCrater) {
        vs.state = 'rumble';
        vs.timer = 0.55;
        audioSfx('volcanoRumble');
      }
    } else if (vs.state === 'rumble') {
      vs.timer -= dt;
      cam.shake = Math.max(cam.shake, 4.5);
      nemo.x = lerp(nemo.x, crater.x, clamp(dt * 7, 0, 1));
      nemo.y = lerp(nemo.y, crater.y - 10, clamp(dt * 7, 0, 1));
      if (Math.random() < dt * 28) {
        spawnBubble(crater.x + (Math.random() - 0.5) * 38, crater.y, (Math.random() - 0.5) * 50, -180, 6 + Math.random() * 6, 0.75);
      }
      if (vs.timer <= 0) {
        vs.state = 'launched';
        vs.triggered = true;
        cam.shake = 14;
        nemo.vx = 490;
        nemo.vy = -490;
        nemo.boostTimer = 1.4;
        nemo.shieldTimer = 1.4;
        nemo.volcanoRide = 1.0;
        nemo.spinAnim = 1.0;
        nemo.onGround = false;
        spawnBurst('bubble', crater.x, crater.y, 24, 260);
        spawnBurst('sparkle', crater.x, crater.y, 16, 250, '#ffe066');
        spawnShockwave(crater.x, crater.y, 175, '#72efdd', 0.55);
        audioSfx('volcanoBlast');
        audioStartMusic('reef');
      }
    }
  }

  function checkGoal() {
    const L = state.L;
    const nemo = state.nemo;
    const goal = L.goal;
    if (!goal) return;

    if (dist(nemo, goal) < (goal.radius || 155) || nemo.x >= goal.x) {
      triggerWin();
    }
  }

  function triggerWin() {
    if (state.mode === 'win') return;
    state.mode = 'win';
    state.goalRideAnim = 0.01;
    state.sharkThreat = 0;
    audioSetSharkIntensity(0);
    resetInputs();

    const L = state.L;
    const stars = clamp(1 + (state.shellCount >= 14 ? 1 : 0) + (state.friendsFound >= 2 ? 1 : 0), 1, 3);
    winStarsEarned = stars;

    const list = getScenes();
    const key = getSceneKey(list[currentSceneIndex], currentSceneIndex);
    const prev = save.scenes[key] || { stars: 0, friends: 0 };
    save.scenes[key] = {
      stars: Math.max(prev.stars || 0, stars),
      friends: Math.max(prev.friends || 0, state.friendsFound)
    };
    writeSave();

    spawnBurst('confetti', state.nemo.x, state.nemo.y - 40, 32, 240);
    spawnBurst('heart', state.nemo.x, state.nemo.y - 20, 14, 170, '#ff85c0');
    audioSfx('win');

    showWinModal(stars);
  }

  function stepWin(dt) {
    state.goalRideAnim = Math.min(1.5, state.goalRideAnim + dt * 0.7);
    const nemo = state.nemo;
    nemo.tailPhase += dt * 8.5;
    nemo.luckyFinPhase += dt * 9.0;
    nemo.spinAnim = Math.max(0, nemo.spinAnim - dt * 1.8);
    nemo.y += Math.sin(state.t * 4.2) * 28 * dt;
    nemo.angle = Math.sin(state.t * 3.5) * 0.14;
    nemo.mood = 'excited';
    nemo.blinkTimer -= dt;
    if (nemo.blinkTimer <= -0.14) nemo.blinkTimer = 2.0 + Math.random() * 2.0;

    if (Math.random() < dt * 7) {
      spawnBurst('confetti', nemo.x + (Math.random() - 0.5) * 180, nemo.y - 60, 2, 120);
    }

    stepCompanions(dt);
    updateParticles(dt);
  }

  function updateNemoVisuals(dt) {
    const L = state.L;
    const nemo = state.nemo;

    nemo.tailPhase += dt * (5.5 + Math.hypot(nemo.vx, nemo.vy) * 0.032);
    nemo.luckyFinPhase += dt * 7.2;
    nemo.spinAnim = Math.max(0, nemo.spinAnim - dt * 2.2);
    nemo.boostTimer = Math.max(0, nemo.boostTimer - dt);
    nemo.shieldTimer = Math.max(0, nemo.shieldTimer - dt);
    nemo.squash = Math.max(0, nemo.squash - dt * 3.5);
    nemo.volcanoRide = Math.max(0, nemo.volcanoRide - dt * 0.45);

    nemo.blinkTimer -= dt;
    if (nemo.blinkTimer <= -0.14) {
      nemo.blinkTimer = 2.0 + Math.random() * 2.6;
    }

    const targetBend = clamp(-nemo.vy / 380, -1, 1);
    nemo.bend = lerp(nemo.bend, targetBend, clamp(dt * 9, 0, 1));

    if (!nemo.inCannon) {
      const targetAngle = clamp(nemo.vy / 700, -0.48, 0.48) * nemo.facing;
      nemo.angle = lerp(nemo.angle, targetAngle, clamp(dt * 8, 0, 1));
    }

    // Gaze Tracking & Mood
    let looked = false;
    if (state.shark && (state.shark.state === 'chasing' || state.shark.state === 'windup' || state.shark.state === 'lunge')) {
      const sd = dist(nemo, state.shark);
      if (sd < 360) {
        nemo.mood = 'scared';
        nemo.lookX = lerp(nemo.lookX, (state.shark.x - nemo.x) / Math.max(1, sd), clamp(dt * 10, 0, 1));
        nemo.lookY = lerp(nemo.lookY, (state.shark.y - nemo.y) / Math.max(1, sd), clamp(dt * 10, 0, 1));
        looked = true;
      }
    }

    if (!looked) {
      nemo.mood = nemo.boostTimer > 0 ? 'excited' : 'happy';

      let bestTarget = null;
      let bestDist = 260;

      const friends = (L && L.friends) || [];
      for (let i = 0; i < friends.length; i++) {
        if (!friends[i].found) {
          const d = dist(nemo, friends[i]);
          if (d < bestDist) {
            bestDist = d;
            bestTarget = friends[i];
          }
        }
      }

      if (!bestTarget) {
        const shells = (L && L.shells) || [];
        for (let i = 0; i < shells.length; i++) {
          if (!shells[i].taken) {
            const d = dist(nemo, shells[i]);
            if (d < bestDist) {
              bestDist = d;
              bestTarget = shells[i];
            }
          }
        }
      }

      if (bestTarget && bestDist > 1) {
        nemo.lookX = lerp(nemo.lookX, (bestTarget.x - nemo.x) / bestDist, clamp(dt * 8, 0, 1));
        nemo.lookY = lerp(nemo.lookY, (bestTarget.y - nemo.y) / bestDist, clamp(dt * 8, 0, 1));
      } else {
        nemo.lookX = lerp(nemo.lookX, nemo.facing * 0.35, clamp(dt * 6, 0, 1));
        nemo.lookY = lerp(nemo.lookY, 0, clamp(dt * 6, 0, 1));
      }
    }
  }

  function step(rawDt) {
    const dt = clamp(Number(rawDt) || 0, 0, 0.05);
    if (dt <= 0) return state;

    state.t += dt;
    if (!state.L) resetScene(currentSceneIndex, state.mode);

    if (state.mode === 'hub') {
      stepHub(dt);
      return state;
    }

    if (state.mode === 'win') {
      stepWin(dt);
      return state;
    }

    // Play Mode
    idleTimer += dt;
    if (idleTimer >= 5.0) {
      showTutorHand();
    }

    const inBarrel = stepCannonState(dt);
    if (!inBarrel) {
      stepNemoMovement(dt);
    }

    stepWorldInteractions(dt);
    stepCompanions(dt);
    stepSharkScript(dt);
    stepVolcanoScript(dt);
    updateNemoVisuals(dt);
    updateParticles(dt);

    // Camera follow
    const L = state.L;
    const focusFrac = cam.w < 820
      ? (state.shark ? 0.56 : 0.40)
      : (state.shark ? 0.44 : 0.34);
    const lookAhead = state.nemo.facing * 75;
    const targetCamX = clamp(
      state.nemo.x + lookAhead - cam.w * focusFrac,
      0,
      Math.max(0, (L.width || 4200) - cam.w)
    );
    cam.x = lerp(cam.x, targetCamX, clamp(dt * 5.5, 0, 1));
    cam.shake = Math.max(0, cam.shake - dt * 26);
    if (cam.shake > 0.05) {
      cam.shakeX = (Math.random() - 0.5) * 2 * cam.shake;
      cam.shakeY = (Math.random() - 0.5) * 2 * cam.shake;
    } else {
      cam.shakeX = 0;
      cam.shakeY = 0;
    }

    checkGoal();
    updateHudDOM();

    return state;
  }

  // ==================== DOM & UI Wiring ====================
  const dom = {};

  function cacheDOM() {
    if (!hasDoc) return;
    dom.world = document.getElementById('world');
    dom.hubScreen = document.getElementById('hubScreen');
    dom.hubMuteBtn = document.getElementById('hubMuteBtn');
    dom.playBtn = document.getElementById('playBtn');
    dom.portalRow = document.getElementById('portalRow');
    dom.portalBtns = dom.portalRow ? Array.from(dom.portalRow.querySelectorAll('.portal-btn')) : [];
    dom.hud = document.getElementById('hud');
    dom.homeBtn = document.getElementById('homeBtn');
    dom.muteBtn = document.getElementById('muteBtn');
    dom.friendBar = document.getElementById('friendBar');
    dom.friendBadges = dom.friendBar ? Array.from(dom.friendBar.querySelectorAll('.friend-badge')) : [];
    dom.chaseBar = document.getElementById('chaseBar');
    dom.chaseFill = document.getElementById('chaseFill');
    dom.chaseSharkMarker = document.getElementById('chaseSharkMarker');
    dom.chaseNemoMarker = document.getElementById('chaseNemoMarker');
    dom.shellCount = document.getElementById('shellCount');
    dom.swimPad = document.getElementById('swimPad');
    dom.swimThumb = document.getElementById('swimThumb');
    dom.hopBtn = document.getElementById('hopBtn');
    dom.tutorHand = document.getElementById('tutorHand');
    dom.winOverlay = document.getElementById('winOverlay');
    dom.winCanvas = document.getElementById('winCanvas');
    dom.winStars = dom.winOverlay ? Array.from(dom.winOverlay.querySelectorAll('.win-star')) : [];
    dom.winShellCount = document.getElementById('winShellCount');
    dom.replayBtn = document.getElementById('replayBtn');
    dom.nextBtn = document.getElementById('nextBtn');
  }

  function updateMuteIcons() {
    if (!hasDoc) return;
    const icon = audioIsMuted() ? '🔇' : '🔊';
    if (dom.hubMuteBtn) dom.hubMuteBtn.textContent = icon;
    if (dom.muteBtn) dom.muteBtn.textContent = icon;
  }

  function updatePortalStars() {
    if (!hasDoc || !dom.portalBtns) return;
    const list = getScenes();
    for (let i = 0; i < dom.portalBtns.length; i++) {
      const btn = dom.portalBtns[i];
      const scene = list[i];
      const key = getSceneKey(scene, i);
      const earned = (save.scenes[key] && save.scenes[key].stars) || 0;
      btn.classList.toggle('active', i === currentSceneIndex);
      const stars = btn.querySelectorAll('.portal-star');
      for (let s = 0; s < stars.length; s++) {
        stars[s].classList.toggle('earned', s < earned);
      }
    }
  }

  function syncOverlays() {
    if (!hasDoc) return;
    const m = state.mode;
    if (dom.hubScreen) dom.hubScreen.classList.toggle('hidden', m !== 'hub');
    if (dom.hud) dom.hud.classList.toggle('hidden', m !== 'play');
    if (dom.winOverlay) dom.winOverlay.classList.toggle('hidden', m !== 'win');

    updateMuteIcons();
    updatePortalStars();

    if (m === 'play' && state.L) {
      const isChase = Boolean(state.L.sharkScript);
      if (dom.friendBar) dom.friendBar.classList.toggle('hidden', isChase);
      if (dom.chaseBar) dom.chaseBar.classList.toggle('hidden', !isChase);
      updateHudDOM();
    }
  }

  function showTutorHand() {
    if (hasDoc && dom.tutorHand && state.mode === 'play') {
      dom.tutorHand.classList.add('visible');
    }
  }

  function hideTutorHand() {
    if (hasDoc && dom.tutorHand) {
      dom.tutorHand.classList.remove('visible');
    }
  }

  function updateSwimThumbDOM(nx, ny) {
    if (!hasDoc || !dom.swimThumb) return;
    dom.swimThumb.style.transform = 'translate(' + (nx * 36).toFixed(1) + 'px, ' + (ny * 18).toFixed(1) + 'px)';
  }

  function updateHudDOM() {
    if (!hasDoc || !state.L) return;

    if (dom.shellCount && state.shellCount !== lastHudShell) {
      lastHudShell = state.shellCount;
      dom.shellCount.textContent = String(state.shellCount);
    }

    const friends = state.L.friends || [];
    const sig = friends.map((f) => (f.found ? '1' : '0')).join('');
    if (dom.friendBadges && sig !== lastHudFriendSig) {
      lastHudFriendSig = sig;
      for (let i = 0; i < dom.friendBadges.length; i++) {
        const found = Boolean(friends[i] && friends[i].found);
        dom.friendBadges[i].classList.toggle('found', found);
      }
    }

    if (state.L.sharkScript && dom.chaseBar) {
      const archX = state.L.sharkScript.archX || 4080;
      const startX = 200;
      const nemoPct = clamp(((state.nemo.x - startX) / Math.max(1, archX - startX)) * 100, 8, 98);
      const sharkX = state.shark ? state.shark.x : 390;
      const sharkPct = clamp(((sharkX - startX) / Math.max(1, archX - startX)) * 100, 3, 94);
      if (dom.chaseNemoMarker) dom.chaseNemoMarker.style.left = nemoPct.toFixed(1) + '%';
      if (dom.chaseSharkMarker) dom.chaseSharkMarker.style.left = sharkPct.toFixed(1) + '%';
      if (dom.chaseFill) dom.chaseFill.style.width = nemoPct.toFixed(1) + '%';
      dom.chaseBar.classList.toggle('danger', state.sharkThreat > 0.55);
    }
  }

  function showWinModal(stars) {
    if (!hasDoc) return;
    syncOverlays();

    if (dom.winShellCount) {
      dom.winShellCount.textContent = String(state.shellCount);
    }
    for (let i = 0; i < dom.winStars.length; i++) {
      const el = dom.winStars[i];
      el.classList.remove('earned', 'pop');
    }
    for (let i = 0; i < stars; i++) {
      const el = dom.winStars[i];
      if (!el) continue;
      const tId = setTimeout(() => {
        el.classList.add('earned', 'pop');
        audioSfx('shell', i * 2 + 4);
      }, 260 + i * 260);
      winTimers.push(tId);
    }
  }

  // ==================== Canvas & Sub-Canvas Rendering ====================
  function resizeWorldCanvas() {
    if (!hasDoc || !dom.world) return;
    const dpr = clamp(hasWin ? (window.devicePixelRatio || 1) : 1, 1, 2);
    const rect = dom.world.getBoundingClientRect();
    const cssW = Math.max(320, Math.round(rect.width || (hasWin ? window.innerWidth : 1280)));
    const cssH = Math.max(240, Math.round(rect.height || (hasWin ? window.innerHeight : 720)));
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (dom.world.width !== targetW || dom.world.height !== targetH) {
      dom.world.width = targetW;
      dom.world.height = targetH;
    }
    cam.h = LOGICAL_H;
    cam.w = LOGICAL_H * (targetW / Math.max(1, targetH));
  }

  function renderWorldCanvas() {
    if (!hasDoc || !dom.world) return;
    const ctx = dom.world.getContext('2d');
    if (!ctx) return;

    const cw = dom.world.width;
    const ch = dom.world.height;
    ctx.save();
    ctx.clearRect(0, 0, cw, ch);

    if (NEMO.Art && typeof NEMO.Art.drawWorld === 'function') {
      NEMO.Art.drawWorld(ctx, state, cam);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, ch);
      grad.addColorStop(0, '#1fc8e8');
      grad.addColorStop(1, '#064673');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, cw, ch);
    }
    ctx.restore();
  }

  function renderPortals() {
    if (!hasDoc || state.mode !== 'hub' || !dom.portalBtns) return;
    const drawPortal = NEMO.Art && typeof NEMO.Art.drawScenePortal === 'function' ? NEMO.Art.drawScenePortal : null;
    if (!drawPortal) return;

    for (let i = 0; i < dom.portalBtns.length; i++) {
      const cv = dom.portalBtns[i].querySelector('.portal-cv');
      if (!cv) continue;
      const pctx = cv.getContext('2d');
      if (!pctx) continue;
      pctx.clearRect(0, 0, cv.width, cv.height);
      pctx.save();
      drawPortal(pctx, i, cv.width, cv.height, state.t);
      pctx.restore();
    }
  }

  function renderFriendBadges() {
    if (!hasDoc || state.mode !== 'play' || !state.L || state.L.sharkScript) return;
    const drawBadge = NEMO.Art && typeof NEMO.Art.drawFriendBadge === 'function' ? NEMO.Art.drawFriendBadge : null;
    if (!drawBadge || !dom.friendBadges) return;

    const friends = state.L.friends || [];
    const list = getScenes();
    const meta = list[currentSceneIndex] || {};
    const fallbackKinds = meta.badgeKinds || ['pearl', 'tad', 'sheldon'];

    for (let i = 0; i < dom.friendBadges.length; i++) {
      const cv = dom.friendBadges[i].querySelector('.friend-badge-cv');
      if (!cv) continue;
      const bctx = cv.getContext('2d');
      if (!bctx) continue;
      const f = friends[i];
      const kind = (f && f.kind) || fallbackKinds[i] || 'pearl';
      const found = Boolean(f && f.found);
      bctx.clearRect(0, 0, cv.width, cv.height);
      bctx.save();
      drawBadge(bctx, kind, cv.width * 0.5, cv.height * 0.5, cv.width * 0.42, state.t, found);
      bctx.restore();
    }
  }

  function renderWinCanvas() {
    if (!hasDoc || state.mode !== 'win' || !dom.winCanvas) return;
    const cv = dom.winCanvas;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const w = cv.width;
    const h = cv.height;
    const t = state.t;

    ctx.clearRect(0, 0, w, h);

    // Warm underwater sunbeams
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#3be0ff');
    grad.addColorStop(1, '#0b609e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 6; i++) {
      const bx = ((i * 68 + t * 22) % (w + 40)) - 20;
      const by = h - ((t * 48 + i * 37) % (h + 30));
      ctx.beginPath();
      ctx.arc(bx, by, 5 + (i % 3) * 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Dancing Nemo & Friends
    const drawFriend = NEMO.Art && typeof NEMO.Art.drawFriendBadge === 'function' ? NEMO.Art.drawFriendBadge : null;
    if (drawFriend) {
      const friends = (state.L && state.L.friends) || [];
      const cxNemo = w * 0.5;
      const cyNemo = h * 0.52 + Math.sin(t * 5.2) * 12;

      const leftKind = (state.L && state.L.id === 'tank')
        ? 'marlin'
        : state.dory
          ? 'dory'
          : ((friends[0] && friends[0].kind) || 'pearl');
      const kRight = (friends[1] && friends[1].kind) || (friends[0] && friends[0].kind) || 'tad';

      drawFriend(ctx, leftKind, w * 0.22, h * 0.54 + Math.cos(t * 4.8) * 11, 40, t, true);
      drawFriend(ctx, 'nemo', cxNemo, cyNemo, 54, t, true);
      drawFriend(ctx, kRight, w * 0.78, h * 0.54 + Math.sin(t * 4.8 + 1) * 11, 40, t, true);
    } else {
      drawBadgeFallbackNemo(ctx, w * 0.5, h * 0.52 + Math.sin(t * 5.2) * 12, t);
    }

    // Celebratory sparkles
    for (let i = 0; i < 8; i++) {
      const sx = 35 + ((i * 53 + Math.sin(t * 2 + i) * 16) % (w - 60));
      const sy = 28 + ((i * 41 + Math.cos(t * 2.5 + i) * 14) % (h - 56));
      const sc = 4 + Math.sin(t * 6 + i) * 2;
      ctx.fillStyle = SPARKLE_COLORS[i % SPARKLE_COLORS.length];
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(2, sc), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBadgeFallbackNemo(ctx, cx, cy, t) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(t * 5) * 0.14);
    ctx.fillStyle = '#ff6b1a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-6, -21, 9, 42);
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(16, -5, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ==================== Input Event Listeners ====================
  function clientToWorld(clientX, clientY) {
    if (!dom.world) return { x: 0, y: 0 };
    const rect = dom.world.getBoundingClientRect();
    const rx = rect.width > 0 ? (clientX - rect.left) / rect.width : 0.5;
    const ry = rect.height > 0 ? (clientY - rect.top) / rect.height : 0.5;
    return {
      x: cam.x + rx * cam.w,
      y: cam.y + ry * cam.h
    };
  }

  function bindEvents() {
    if (!hasDoc) return;

    const unlock = () => {
      audioInit();
      if (state.mode === 'hub') {
        audioStartMusic('hub');
      } else if (state.mode === 'play' && state.L) {
        audioStartMusic(state.L.theme || 'reef');
      }
    };

    // Global first-gesture audio unlock
    const onFirstGesture = () => unlock();
    document.addEventListener('pointerdown', onFirstGesture, { passive: true });
    document.addEventListener('keydown', onFirstGesture, { passive: true });

    // Hub buttons
    if (dom.hubMuteBtn) {
      dom.hubMuteBtn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        unlock();
        audioToggleMute();
        updateMuteIcons();
        audioSfx('tap');
      });
    }

    if (dom.muteBtn) {
      dom.muteBtn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        unlock();
        audioToggleMute();
        updateMuteIcons();
        audioSfx('tap');
      });
    }

    if (dom.playBtn) {
      dom.playBtn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        unlock();
        audioSfx('tap');
        startScene(save.lastScene || 0);
      });
    }

    for (let i = 0; i < dom.portalBtns.length; i++) {
      const btn = dom.portalBtns[i];
      const sceneIdx = Number(btn.getAttribute('data-scene') || i);
      btn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        unlock();
        audioSfx('tap');
        startScene(sceneIdx);
      });
    }

    if (dom.homeBtn) {
      dom.homeBtn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        unlock();
        audioSfx('tap');
        goHome();
      });
    }

    if (dom.replayBtn) {
      dom.replayBtn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        unlock();
        audioSfx('tap');
        startScene(currentSceneIndex);
      });
    }

    if (dom.nextBtn) {
      dom.nextBtn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        unlock();
        audioSfx('tap');
        const list = getScenes();
        startScene((currentSceneIndex + 1) % list.length);
      });
    }

    // Swim Pad (bottom-left pill)
    if (dom.swimPad) {
      const updatePad = (e) => {
        const rect = dom.swimPad.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const rawX = clamp((e.clientX - cx) / Math.max(1, rect.width * 0.36), -1, 1);
        const rawY = clamp((e.clientY - cy) / Math.max(1, rect.height * 0.38), -1, 1);

        padInputX = Math.abs(rawX) < 0.12
          ? 0
          : Math.sign(rawX) * clamp(Math.max(0.6, Math.abs(rawX) * 1.15), 0, 1);

        padInputY = Math.abs(rawY) < 0.24
          ? 0
          : Math.sign(rawY) * clamp((Math.abs(rawY) - 0.24) / 0.76, 0, 1);

        updateSwimThumbDOM(padInputX, padInputY);
      };

      dom.swimPad.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        unlock();
        idleTimer = 0;
        hideTutorHand();
        padPointerId = e.pointerId;
        if (typeof dom.swimPad.setPointerCapture === 'function') {
          try { dom.swimPad.setPointerCapture(e.pointerId); } catch (_) {}
        }
        updatePad(e);
      });

      dom.swimPad.addEventListener('pointermove', (e) => {
        if (e.pointerId !== padPointerId) return;
        e.preventDefault();
        updatePad(e);
      });

      const endPad = (e) => {
        if (e.pointerId !== padPointerId) return;
        padPointerId = null;
        padInputX = 0;
        padInputY = 0;
        updateSwimThumbDOM(0, 0);
      };
      dom.swimPad.addEventListener('pointerup', endPad);
      dom.swimPad.addEventListener('pointercancel', endPad);
    }

    // Giant Bubble Hop Button
    if (dom.hopBtn) {
      dom.hopBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        unlock();
        dom.hopBtn.classList.add('pressed');
        triggerHop();
      });

      const endHop = () => {
        dom.hopBtn.classList.remove('pressed');
      };
      dom.hopBtn.addEventListener('pointerup', endHop);
      dom.hopBtn.addEventListener('pointercancel', endHop);
      dom.hopBtn.addEventListener('pointerleave', endHop);
    }

    // Direct Canvas Touch / Drag (works in BOTH hub and play!)
    if (dom.world) {
      dom.world.addEventListener('pointerdown', (e) => {
        if (state.mode === 'win') return;
        e.preventDefault();
        unlock();
        idleTimer = 0;
        hideTutorHand();

        const wp = clientToWorld(e.clientX, e.clientY);
        canvasPointerId = e.pointerId;
        canvasTarget = { x: wp.x, y: wp.y };
        addTouchDot(wp.x, wp.y);
        spawnBubble(wp.x, wp.y, (Math.random() - 0.5) * 24, -65, 6, 0.7);
        spawnShockwave(wp.x, wp.y, 46, 'rgba(255,255,255,0.75)', 0.3);

        if (typeof dom.world.setPointerCapture === 'function') {
          try { dom.world.setPointerCapture(e.pointerId); } catch (_) {}
        }

        // Tap directly on Nemo or double-tap triggers hop
        const now = Date.now();
        const isDoubleTap = (now - lastTapTime < 320) && Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY) < 80;
        lastTapTime = now;
        lastTapX = e.clientX;
        lastTapY = e.clientY;

        if (dist(wp, state.nemo) < 76 || (state.mode === 'play' && isDoubleTap)) {
          triggerHop();
        }

        // Direct tap on hiding friend in play mode
        if (state.mode === 'play' && state.L && state.L.friends) {
          const friends = state.L.friends;
          for (let i = 0; i < friends.length; i++) {
            if (!friends[i].found && dist(wp, friends[i]) < 110) {
              collectFriend(friends[i]);
            }
          }
        }
      });

      dom.world.addEventListener('pointermove', (e) => {
        if (e.pointerId !== canvasPointerId) return;
        const wp = clientToWorld(e.clientX, e.clientY);
        canvasTarget = { x: wp.x, y: wp.y };
        addTouchDot(wp.x, wp.y);
      });

      const endCanvas = (e) => {
        if (e.pointerId !== canvasPointerId) return;
        canvasPointerId = null;
        canvasTarget = null;
      };
      dom.world.addEventListener('pointerup', endCanvas);
      dom.world.addEventListener('pointercancel', endCanvas);
    }

    // Keyboard Support
    if (hasWin) {
      window.addEventListener('keydown', (e) => {
        if (e.code === 'Space') {
          e.preventDefault();
          if (!e.repeat) {
            unlock();
            triggerHop();
          }
          return;
        }
        if (e.code === 'Escape') {
          if (state.mode === 'play' || state.mode === 'win') {
            goHome();
          }
          return;
        }
        keys[e.code] = true;
      });

      window.addEventListener('keyup', (e) => {
        keys[e.code] = false;
      });

      window.addEventListener('resize', resizeWorldCanvas);
    }
  }

  // ==================== Main Loop & Boot ====================
  let lastFrameMs = 0;

  function rafLoop(nowMs) {
    if (!lastFrameMs) lastFrameMs = nowMs;
    const rawDt = (nowMs - lastFrameMs) / 1000;
    lastFrameMs = nowMs;

    step(rawDt);
    renderWorldCanvas();
    renderPortals();
    renderFriendBadges();
    renderWinCanvas();

    if (hasWin && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(rafLoop);
    }
  }

  function boot() {
    audioSetMuted(save.muted);
    resetScene(0, 'hub');

    if (hasDoc) {
      cacheDOM();
      resizeWorldCanvas();
      bindEvents();
      syncOverlays();
      renderWorldCanvas();
      renderPortals();
      if (hasWin && typeof window.requestAnimationFrame === 'function') {
        window.requestAnimationFrame(rafLoop);
      }
    }
  }

  NEMO.Game = {
    startScene,
    goHome,
    step,
    getState: () => state,
    triggerHop,
    setInput,
    getSave: () => save
  };

  boot();
})();
