// DOM-free simulation and performance math for Monster World Tour Chunk 1 spike.

export const SAMPLE_THEME = Object.freeze({
  countryId: 'IT',
  countryName: 'Italy',
  arenaName: 'Monza Mega Bowl',
  colors: ['#009246', '#ffffff', '#ce2b37'],
  skyTop: '#2ea8ff',
  skyBottom: '#9fe2ff',
  dirt: '#d69754',
  dirtDark: '#b87635',
  crowdColors: ['#009246', '#f8fafc', '#ce2b37'],
});

// Simplified continent polygons in [lon, lat] degrees for lightweight globe rendering.
export const CONTINENTS = Object.freeze([
  {
    name: 'North America',
    color: '#4ade80',
    poly: [
      [-168, 65], [-145, 70], [-115, 70], [-85, 65], [-60, 50], [-75, 35],
      [-82, 24], [-97, 22], [-90, 14], [-80, 9], [-88, 16], [-105, 20],
      [-117, 32], [-125, 48], [-150, 60],
    ],
  },
  {
    name: 'South America',
    color: '#22c55e',
    poly: [
      [-80, 10], [-62, 11], [-48, 0], [-35, -7], [-40, -22], [-53, -34],
      [-65, -45], [-70, -54], [-75, -46], [-72, -30], [-71, -16], [-81, -5],
    ],
  },
  {
    name: 'Europe',
    color: '#86efac',
    poly: [
      [-10, 37], [-9, 44], [0, 50], [10, 56], [24, 65], [45, 66],
      [55, 55], [40, 44], [28, 41], [22, 37], [15, 38], [12, 43],
      [5, 43], [-4, 37],
    ],
  },
  {
    name: 'Africa',
    color: '#a3e635',
    poly: [
      [-17, 15], [-6, 35], [10, 37], [32, 31], [43, 12], [51, 12],
      [41, -4], [35, -24], [20, -35], [14, -22], [9, 4], [-5, 5], [-16, 11],
    ],
  },
  {
    name: 'Asia',
    color: '#34d399',
    poly: [
      [28, 41], [45, 66], [95, 73], [140, 68], [170, 65], [145, 44],
      [130, 35], [122, 24], [108, 16], [103, 2], [96, 16], [80, 8],
      [68, 24], [55, 25], [45, 13], [35, 30],
    ],
  },
  {
    name: 'Australia',
    color: '#bef264',
    poly: [
      [114, -22], [130, -12], [144, -14], [153, -27], [149, -37],
      [138, -36], [125, -34], [115, -34],
    ],
  },
]);

export const GLOBE_PINS = Object.freeze([
  { id: 'IT', name: 'Italy', lat: 42.5, lon: 12.5, color: '#ef4444', isFeatured: true },
  { id: 'US', name: 'USA', lat: 39.0, lon: -98.0, color: '#3b82f6', isFeatured: false },
  { id: 'BR', name: 'Brazil', lat: -14.2, lon: -51.9, color: '#22c55e', isFeatured: false },
  { id: 'DE', name: 'Germany', lat: 51.1, lon: 10.4, color: '#facc15', isFeatured: false },
  { id: 'FR', name: 'France', lat: 46.2, lon: 2.2, color: '#60a5fa', isFeatured: false },
  { id: 'GB', name: 'UK', lat: 54.0, lon: -2.0, color: '#f87171', isFeatured: false },
  { id: 'JP', name: 'Japan', lat: 36.2, lon: 138.2, color: '#fb7185', isFeatured: false },
  { id: 'KR', name: 'Korea', lat: 36.5, lon: 127.8, color: '#38bdf8', isFeatured: false },
  { id: 'AU', name: 'Australia', lat: -25.2, lon: 133.7, color: '#f97316', isFeatured: false },
  { id: 'ZA', name: 'S. Africa', lat: -30.5, lon: 22.9, color: '#4ade80', isFeatured: false },
  { id: 'MX', name: 'Mexico', lat: 23.6, lon: -102.5, color: '#10b981', isFeatured: false },
  { id: 'SE', name: 'Sweden', lat: 60.1, lon: 18.6, color: '#eab308', isFeatured: false },
]);

export const FIREWORK_POOL_SIZE = 180;
export const GLOBE_PHASE_SEC = 3.0;

const RAMPS_3D = Object.freeze([
  { x: -7.5, z: 0, width: 3.4, length: 4.8, height: 1.9, dir: 1 },
  { x: 7.5, z: 0, width: 3.4, length: 4.8, height: 1.9, dir: -1 },
]);

const CARS_INITIAL = Object.freeze([
  { x: -3.2, z: -2.2, color: '#38bdf8' },
  { x: 0.0, z: 2.4, color: '#facc15' },
  { x: 3.2, z: -2.2, color: '#a855f7' },
  { x: -1.6, z: 5.8, color: '#fb923c' },
  { x: 2.2, z: -5.8, color: '#22c55e' },
]);

function createFireworkPool() {
  const pool = new Array(FIREWORK_POOL_SIZE);
  for (let i = 0; i < FIREWORK_POOL_SIZE; i++) {
    pool[i] = {
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1,
      colorIdx: 0,
    };
  }
  return pool;
}

export function createSim() {
  const state = {
    modeSetting: 'auto', // 'auto' | 'globe' | 'stadium'
    activeScene: 'globe', // 'globe' | 'stadium'
    elapsedSec: 0,
    globe: {
      lonDeg: 12.5,
      latDeg: 22.0,
      planeAngle: 0,
      pulsePhase: 0,
    },
    stadium: {
      time: 0,
      trackPhase: 0,
      crowdPhase: 0,
      nitroTimer: 0,
      crushCount: 0,
      ramps: RAMPS_3D,
      cars: CARS_INITIAL.map((c) => ({
        x: c.x,
        z: c.z,
        color: c.color,
        crush: 0,
        respawnTimer: 0,
      })),
      truck: {
        x: -11,
        y: 0,
        z: 0,
        vx: 11.5,
        vy: 0,
        vz: 0,
        heading: 0,
        pitch: 0,
        roll: 0,
        wheelAngle: 0,
        springOffset: 0,
        springVel: 0,
        onGround: true,
        nitro: 0,
      },
      fireworks: createFireworkPool(),
      nextFireworkIdx: 0,
      burstCooldown: 0.25,
    },
  };

  function spawnFireworkBurst(cx, cy, cz, count) {
    const fw = state.stadium.fireworks;
    for (let i = 0; i < count; i++) {
      const p = fw[state.stadium.nextFireworkIdx];
      state.stadium.nextFireworkIdx = (state.stadium.nextFireworkIdx + 1) % FIREWORK_POOL_SIZE;
      const theta = (i / count) * Math.PI * 2 + (i % 3) * 0.21;
      const phi = ((i * 7) % 11) / 11 * Math.PI * 0.75 + 0.15;
      const speed = 5.0 + ((i * 13) % 9) * 0.75;
      p.active = true;
      p.x = cx;
      p.y = cy;
      p.z = cz;
      p.vx = Math.cos(theta) * Math.sin(phi) * speed;
      p.vy = Math.cos(phi) * speed + 3.2;
      p.vz = Math.sin(theta) * Math.sin(phi) * speed;
      p.life = 0;
      p.maxLife = 0.85 + ((i * 5) % 5) * 0.12;
      p.colorIdx = i % 4;
    }
  }

  function reset(modeSetting = 'auto') {
    state.modeSetting = modeSetting;
    state.elapsedSec = 0;
    state.activeScene = modeSetting === 'stadium' ? 'stadium' : 'globe';

    state.globe.lonDeg = 12.5;
    state.globe.latDeg = 22.0;
    state.globe.planeAngle = 0;
    state.globe.pulsePhase = 0;

    state.stadium.time = 0;
    state.stadium.trackPhase = 0;
    state.stadium.crowdPhase = 0;
    state.stadium.nitroTimer = 0;
    state.stadium.crushCount = 0;
    state.stadium.burstCooldown = 0.2;

    for (let i = 0; i < state.stadium.cars.length; i++) {
      state.stadium.cars[i].crush = 0;
      state.stadium.cars[i].respawnTimer = 0;
    }

    const t = state.stadium.truck;
    t.x = -12.5;
    t.y = 0;
    t.z = 0;
    t.vx = 11.5;
    t.vy = 0;
    t.vz = 0;
    t.heading = 0;
    t.pitch = 0;
    t.roll = 0;
    t.wheelAngle = 0;
    t.springOffset = 0;
    t.springVel = 0;
    t.onGround = true;
    t.nitro = 0.8;

    for (let i = 0; i < FIREWORK_POOL_SIZE; i++) {
      state.stadium.fireworks[i].active = false;
    }
    spawnFireworkBurst(0, 7.5, -6, 36);
  }

  function setMode(modeSetting) {
    state.modeSetting = modeSetting;
    if (modeSetting === 'globe') {
      state.activeScene = 'globe';
    } else if (modeSetting === 'stadium') {
      state.activeScene = 'stadium';
    } else {
      state.activeScene = state.elapsedSec < GLOBE_PHASE_SEC ? 'globe' : 'stadium';
    }
  }

  function dragGlobe(deltaLonDeg, deltaLatDeg) {
    state.globe.lonDeg += deltaLonDeg;
    state.globe.latDeg = Math.max(-55, Math.min(55, state.globe.latDeg + deltaLatDeg));
  }

  function triggerBoost() {
    if (state.activeScene === 'globe') {
      state.globe.lonDeg += 22;
      state.globe.pulsePhase += 1.5;
      return;
    }
    const t = state.stadium.truck;
    t.nitro = 1.0;
    if (t.onGround) {
      t.vy = 9.5;
      t.onGround = false;
      t.springVel = -4.2;
    }
    spawnFireworkBurst(t.x, t.y + 7.2, t.z - 4, 32);
  }

  function step(rawDtSec) {
    const dt = Math.min(Math.max(rawDtSec, 0.0001), 0.05);
    state.elapsedSec += dt;

    if (state.modeSetting === 'auto') {
      const nextScene = state.elapsedSec < GLOBE_PHASE_SEC ? 'globe' : 'stadium';
      if (nextScene !== state.activeScene) {
        state.activeScene = nextScene;
        if (nextScene === 'stadium') {
          spawnFireworkBurst(-5, 8.0, -5, 36);
          spawnFireworkBurst(5, 8.0, -5, 36);
        }
      }
    }

    if (state.activeScene === 'globe') {
      state.globe.lonDeg = (state.globe.lonDeg + dt * 36) % 360;
      state.globe.planeAngle += dt * 1.45;
      state.globe.pulsePhase += dt * 4.5;
      return state;
    }

    // Stadium demo loop
    const st = state.stadium;
    st.time += dt;
    st.crowdPhase += dt * 6.5;

    // Periodic fireworks bursts so particle pool is continuously active in benchmark
    st.burstCooldown -= dt;
    if (st.burstCooldown <= 0) {
      st.burstCooldown = 1.1;
      const side = Math.sin(st.time * 1.7) >= 0 ? 1 : -1;
      spawnFireworkBurst(side * 6.5, 8.0, -6.5, 34);
    }

    // Drive truck along a figure-8 / stadium oval hitting ramps and crush cars
    const prevX = st.truck.x;
    const prevZ = st.truck.z;
    st.trackPhase += dt * 0.92;
    const targetX = Math.sin(st.trackPhase) * 12.8;
    const targetZ = Math.sin(st.trackPhase * 2) * 4.4;

    st.truck.vx = (targetX - prevX) / dt;
    st.truck.vz = (targetZ - prevZ) / dt;
    st.truck.x = targetX;
    st.truck.z = targetZ;

    const speed = Math.hypot(st.truck.vx, st.truck.vz);
    st.truck.heading = Math.atan2(st.truck.vz, st.truck.vx);
    st.truck.wheelAngle += (speed * dt) / 0.95;

    // Compute ramp height under truck
    let rampSurfaceY = 0;
    let rampSlopePitch = 0;
    for (let i = 0; i < st.ramps.length; i++) {
      const r = st.ramps[i];
      const dx = st.truck.x - r.x;
      const dz = st.truck.z - r.z;
      if (Math.abs(dz) <= r.width * 0.72 && Math.abs(dx) <= r.length * 0.52) {
        const u = (dx * r.dir + r.length * 0.5) / r.length; // 0..1 along climb
        const clamped = Math.max(0, Math.min(1, u));
        rampSurfaceY = clamped * r.height;
        rampSlopePitch = -0.35 * r.dir * Math.cos(st.truck.heading);
      }
    }

    // Launch jump when cresting a ramp
    if (st.truck.onGround && rampSurfaceY > 1.35) {
      st.truck.vy = 8.4;
      st.truck.onGround = false;
      st.truck.nitro = 1.0;
      spawnFireworkBurst(st.truck.x, st.truck.y + 6.5, st.truck.z - 4, 24);
    }

    // Vertical physics + gravity
    if (!st.truck.onGround) {
      st.truck.vy -= 22.0 * dt;
      st.truck.y += st.truck.vy * dt;
      if (st.truck.y <= rampSurfaceY) {
        st.truck.y = rampSurfaceY;
        st.truck.springVel = Math.min(-2.5, st.truck.vy * 0.45);
        st.truck.vy = 0;
        st.truck.onGround = true;
      }
    } else {
      st.truck.y = rampSurfaceY;
    }

    // Spring-damper suspension bounce
    const springK = 140;
    const springDamp = 14;
    const springAcc = -springK * st.truck.springOffset - springDamp * st.truck.springVel;
    st.truck.springVel += springAcc * dt;
    st.truck.springOffset += st.truck.springVel * dt;

    // Body pitch & roll
    const airPitch = st.truck.onGround ? rampSlopePitch : Math.max(-0.4, Math.min(0.4, st.truck.vy * 0.04));
    st.truck.pitch += (airPitch - st.truck.pitch) * Math.min(1, dt * 10);
    st.truck.roll = Math.cos(st.trackPhase * 2) * 0.14;
    st.truck.nitro = Math.max(0.15, st.truck.nitro - dt * 0.55);

    // Crushable cars interaction + auto-reset
    for (let i = 0; i < st.cars.length; i++) {
      const c = st.cars[i];
      if (c.crush > 0) {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) {
          c.crush = 0;
        }
      } else {
        const dist = Math.hypot(st.truck.x - c.x, st.truck.z - c.z);
        if (dist < 2.25 && st.truck.y < 2.4) {
          c.crush = 1;
          c.respawnTimer = 3.2;
          st.crushCount += 1;
          st.truck.springVel = 4.2;
          spawnFireworkBurst(c.x, 5.2, c.z - 2, 22);
        }
      }
    }

    // Update pooled fireworks
    const fw = st.fireworks;
    for (let i = 0; i < FIREWORK_POOL_SIZE; i++) {
      const p = fw[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.vy -= 9.8 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }

    return state;
  }

  reset('auto');
  return {
    state,
    reset,
    setMode,
    dragGlobe,
    triggerBoost,
    step,
    spawnFireworkBurst,
  };
}

/**
 * Pure performance verdict calculation matching Chunk 1 ADR 0001 pass bar:
 * - avgFps >= 58
 * - p95Ms <= 20
 * - worst500msFps >= 55 (no 500 ms rolling window under 55 fps, including first measured frame)
 * - errorCount === 0
 * - optional requireBothScenes: both globeMs >= 2000 and stadiumMs >= 5000 measured
 */
export function computePerfMetrics(timestampsMs, dtsMs, errorCount = 0, options = {}) {
  const count = dtsMs.length;
  const globeMs = options.globeMs ?? 0;
  const stadiumMs = options.stadiumMs ?? 0;
  const requireBothScenes = Boolean(options.requireBothScenes);

  if (count < 2) {
    return {
      frameCount: count,
      elapsedMs: 0,
      avgFps: 0,
      p95Ms: 999,
      worst500msFps: 0,
      globeMs,
      stadiumMs,
      errorCount,
      pass: false,
      reasons: ['Insufficient frames recorded'],
    };
  }

  // Build cumulative edge times starting at 0 so the first measured frame dtsMs[0]
  // is included in all 500 ms rolling windows [left, right).
  const edges = new Float64Array(count + 1);
  for (let i = 0; i < count; i++) {
    edges[i + 1] = edges[i] + dtsMs[i];
  }

  const spanMs = Math.max(edges[count], 1);
  const avgFps = (count * 1000) / spanMs;

  const sortedDts = Array.from(dtsMs).sort((a, b) => a - b);
  const p95Idx = Math.min(count - 1, Math.max(0, Math.ceil(0.95 * count) - 1));
  const p95Ms = sortedDts[p95Idx];

  let worst500msFps = avgFps;
  let foundWindow = false;

  // Handle any single frame >= 500 ms explicitly as well
  for (let k = 0; k < count; k++) {
    if (dtsMs[k] >= 500) {
      const f = 1000 / dtsMs[k];
      if (!foundWindow || f < worst500msFps) {
        worst500msFps = f;
        foundWindow = true;
      }
    }
  }

  let left = 0;
  for (let right = 1; right <= count; right++) {
    while (left + 1 < right && edges[right] - edges[left + 1] >= 500) {
      left++;
    }
    const winSpan = edges[right] - edges[left];
    if (winSpan >= 500) {
      const winFrames = right - left;
      const winFps = (winFrames * 1000) / winSpan;
      if (!foundWindow || winFps < worst500msFps) {
        worst500msFps = winFps;
        foundWindow = true;
      }
    }
  }

  const reasons = [];
  if (avgFps < 58) reasons.push(`avg ${avgFps.toFixed(1)} < 58 fps`);
  if (p95Ms > 20) reasons.push(`p95 ${p95Ms.toFixed(1)} > 20 ms`);
  if (worst500msFps < 55) reasons.push(`worst 500ms ${worst500msFps.toFixed(1)} < 55 fps`);
  if (requireBothScenes) {
    if (globeMs < 2000) reasons.push('Globe not measured — tap Re-run 10s');
    if (stadiumMs < 5000) reasons.push('Stadium not measured — tap Re-run 10s');
  }
  if (errorCount > 0) reasons.push(`${errorCount} error(s)`);

  return {
    frameCount: count,
    elapsedMs: spanMs,
    avgFps,
    p95Ms,
    worst500msFps,
    globeMs,
    stadiumMs,
    errorCount,
    pass: reasons.length === 0,
    reasons,
  };
}
