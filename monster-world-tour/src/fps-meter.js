import { computePerfMetrics } from './spike-sim.js';

const WARMUP_MS = 500;
const WARMUP_MIN_FRAMES = 15;
const MEASURE_DURATION_MS = 10000;
const MAX_SAMPLES = 4096;
const HUD_UPDATE_INTERVAL_MS = 250;

export function createFpsMeter({ container, engineLabel, onMeasureStart, requireBothScenes = true }) {
  const hud = document.createElement('aside');
  hud.className = 'fps-hud';
  hud.setAttribute('aria-label', 'FPS Performance Meter');
  hud.innerHTML = `
    <div class="fps-hud-header">
      <span class="fps-hud-title" data-role="title">${engineLabel}</span>
      <span class="fps-hud-timer" data-role="timer">0.0 / 10.0s</span>
    </div>
    <div class="fps-grid">
      <div class="fps-stat">
        <span class="fps-label">Live FPS</span>
        <span class="fps-val" data-role="live">--</span>
      </div>
      <div class="fps-stat">
        <span class="fps-label">Avg FPS (&ge;58)</span>
        <span class="fps-val" data-role="avg">--</span>
      </div>
      <div class="fps-stat">
        <span class="fps-label">p95 ms (&le;20)</span>
        <span class="fps-val" data-role="p95">--</span>
      </div>
      <div class="fps-stat">
        <span class="fps-label">500ms Min (&ge;55)</span>
        <span class="fps-val" data-role="w500">--</span>
      </div>
    </div>
    <div class="fps-meta" data-role="meta">Initializing...</div>
    <div class="fps-verdict warmup" data-role="verdict">WARMUP...</div>
    <div class="fps-reason" data-role="reason"></div>
  `;
  container.appendChild(hud);

  const elTitle = hud.querySelector('[data-role="title"]');
  const elTimer = hud.querySelector('[data-role="timer"]');
  const elLive = hud.querySelector('[data-role="live"]');
  const elAvg = hud.querySelector('[data-role="avg"]');
  const elP95 = hud.querySelector('[data-role="p95"]');
  const elW500 = hud.querySelector('[data-role="w500"]');
  const elMeta = hud.querySelector('[data-role="meta"]');
  const elVerdict = hud.querySelector('[data-role="verdict"]');
  const elReason = hud.querySelector('[data-role="reason"]');

  const timestamps = new Float64Array(MAX_SAMPLES);
  const dts = new Float64Array(MAX_SAMPLES);
  const errors = [];

  let phase = 'warmup'; // 'warmup' | 'measuring' | 'paused' | 'done' | 'fatal'
  let warmupStartMs = 0;
  let warmupFrames = 0;
  let measureStartMs = 0;
  let prevTsMs = 0;
  let sampleCount = 0;
  let lastHudUpdateMs = 0;
  let liveFpsSmooth = 0;
  let finalResult = null;
  let maxDrawCalls = 0;
  let maxTriangles = 0;
  let truckTriangles = 0;
  let lastRendererInfo = null;
  let globeMs = 0;
  let stadiumMs = 0;
  let globeFrames = 0;
  let stadiumFrames = 0;
  let lastActiveScene = '';
  let webglUnavailable = false;
  let lastRenderStats = null;

  function recordError(msg) {
    const text = String(msg || 'Unknown error');
    errors.push(text);
    elMeta.textContent = formatMeta(lastRenderStats, errors.length);
    if (finalResult) {
      finalResult.errorCount = errors.length;
      finalResult.pass = false;
      if (!finalResult.reasons.some((r) => r.includes('error'))) {
        finalResult.reasons.push(`${errors.length} error(s)`);
      }
      if (phase !== 'fatal') {
        renderFinalHud(finalResult);
      } else {
        elReason.textContent = finalResult.reasons.join(' · ');
      }
      publishMetrics(finalResult.elapsedMs || 0, finalResult, lastActiveScene);
    } else {
      publishMetrics(phase === 'measuring' ? prevTsMs - measureStartMs : 0, null, lastActiveScene);
    }
  }

  window.addEventListener('error', (ev) => {
    recordError(ev.message || 'window error');
  });
  window.addEventListener('unhandledrejection', (ev) => {
    recordError(ev.reason && ev.reason.message ? ev.reason.message : ev.reason);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (phase === 'warmup' || phase === 'measuring') {
        phase = 'paused';
        elVerdict.className = 'fps-verdict paused';
        elVerdict.textContent = 'PAUSED (HIDDEN)';
        elReason.textContent = 'Tab hidden — run will restart when visible';
        publishMetrics(0, null, lastActiveScene);
      }
    } else if (phase === 'paused') {
      restart(performance.now(), 'Restarted after tab was hidden');
    } else if (phase === 'done') {
      prevTsMs = performance.now();
    }
  });

  function renderFinalHud(res) {
    elTimer.textContent = `${(res.elapsedMs / 1000).toFixed(1)} / 10.0s`;
    elAvg.textContent = res.avgFps.toFixed(1);
    elP95.textContent = res.p95Ms.toFixed(1);
    elW500.textContent = res.worst500msFps.toFixed(1);
    elVerdict.className = `fps-verdict ${res.pass ? 'pass' : 'fail'}`;
    elVerdict.textContent = res.pass ? 'PASS' : 'FAIL';
    elReason.textContent = res.pass ? 'All 60fps tablet bars met' : res.reasons.join(' · ');
  }

  function publishMetrics(elapsedMs, res, activeScene = '') {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    window.__mwtMetrics = {
      engine: engineLabel,
      activeScene,
      phase,
      warmupDone: phase !== 'warmup' && phase !== 'paused',
      done: phase === 'done' || phase === 'fatal',
      elapsedMs,
      frameCount: res ? res.frameCount : sampleCount,
      liveFps: liveFpsSmooth,
      avgFps: res ? res.avgFps : 0,
      p95Ms: res ? res.p95Ms : 0,
      worst500msFps: res ? res.worst500msFps : 0,
      globeMs,
      stadiumMs,
      globeFrames,
      stadiumFrames,
      pass: res ? res.pass : false,
      reasons: res ? res.reasons : [],
      triangles: maxTriangles,
      truckTriangles,
      drawCalls: maxDrawCalls,
      errorCount: errors.length,
      errors: errors.slice(),
      webglUnavailable,
      dpr,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      rendererInfo: lastRendererInfo,
    };
  }

  function restart(nowMs = performance.now(), noticeText = '') {
    phase = 'warmup';
    warmupStartMs = nowMs;
    warmupFrames = 0;
    measureStartMs = 0;
    prevTsMs = nowMs;
    sampleCount = 0;
    lastHudUpdateMs = 0;
    liveFpsSmooth = 0;
    finalResult = null;
    maxDrawCalls = 0;
    maxTriangles = 0;
    globeMs = 0;
    stadiumMs = 0;
    globeFrames = 0;
    stadiumFrames = 0;
    webglUnavailable = false;
    errors.length = 0;

    elVerdict.className = 'fps-verdict warmup';
    elVerdict.textContent = 'WARMUP...';
    elReason.textContent = noticeText;
    elTimer.textContent = '0.0 / 10.0s';
    elLive.textContent = '--';
    elAvg.textContent = '--';
    elP95.textContent = '--';
    elW500.textContent = '--';
    elMeta.textContent = formatMeta(lastRenderStats, 0);
    publishMetrics(0, null, lastActiveScene);
  }

  function failFatal(badgeText, reasonText) {
    const reason = String(reasonText || '3D WebGL unavailable');
    webglUnavailable = true;
    errors.push(reason);
    phase = 'fatal';
    const elapsedMs = measureStartMs > 0 ? Math.max(0, prevTsMs - measureStartMs) : 0;
    finalResult = {
      frameCount: sampleCount,
      elapsedMs,
      avgFps: 0,
      p95Ms: 0,
      worst500msFps: 0,
      globeMs,
      stadiumMs,
      errorCount: errors.length,
      pass: false,
      reasons: [reason],
    };
    elTitle.textContent = `${engineLabel} · UNAVAILABLE`;
    elLive.textContent = '0.0';
    elAvg.textContent = '0.0';
    elP95.textContent = '--';
    elW500.textContent = '0.0';
    elMeta.textContent = formatMeta(lastRenderStats, errors.length);
    elVerdict.className = 'fps-verdict fail';
    elVerdict.textContent = badgeText || 'FAIL · 3D UNAVAILABLE';
    elReason.textContent = reason;
    publishMetrics(elapsedMs, finalResult, lastActiveScene);
  }

  function tick(nowMs, renderStats, activeScene) {
    lastActiveScene = activeScene || lastActiveScene;
    if (renderStats) lastRenderStats = renderStats;

    if (document.hidden) {
      if (phase === 'warmup' || phase === 'measuring') {
        phase = 'paused';
        elVerdict.className = 'fps-verdict paused';
        elVerdict.textContent = 'PAUSED (HIDDEN)';
        elReason.textContent = 'Tab hidden — run will restart when visible';
        publishMetrics(0, null, lastActiveScene);
      }
      return 0;
    }

    if (phase === 'paused' || phase === 'fatal') {
      return 0;
    }

    if (warmupStartMs === 0) {
      warmupStartMs = nowMs;
      prevTsMs = nowMs;
    }

    const dtMs = Math.max(0.1, nowMs - prevTsMs);
    prevTsMs = nowMs;

    if (renderStats) {
      if (renderStats.drawCalls > maxDrawCalls) maxDrawCalls = renderStats.drawCalls;
      if (renderStats.triangles > maxTriangles) maxTriangles = renderStats.triangles;
      if (renderStats.truckTriangles > 0) truckTriangles = renderStats.truckTriangles;
      if (renderStats.rendererInfo) lastRendererInfo = renderStats.rendererInfo;
    }

    const instantFps = 1000 / dtMs;
    liveFpsSmooth = liveFpsSmooth === 0 ? instantFps : liveFpsSmooth * 0.85 + instantFps * 0.15;

    if (phase === 'warmup') {
      warmupFrames++;
      if (nowMs - warmupStartMs >= WARMUP_MS && warmupFrames >= WARMUP_MIN_FRAMES) {
        phase = 'measuring';
        measureStartMs = nowMs;
        sampleCount = 0;
        globeMs = 0;
        stadiumMs = 0;
        globeFrames = 0;
        stadiumFrames = 0;
        lastHudUpdateMs = nowMs;
        elVerdict.className = 'fps-verdict testing';
        elVerdict.textContent = 'TESTING 10s...';
        elReason.textContent = '';
        if (onMeasureStart) onMeasureStart();
      }
      return dtMs / 1000;
    }

    const elapsedMs = nowMs - measureStartMs;

    if (phase === 'measuring') {
      if (sampleCount < MAX_SAMPLES) {
        timestamps[sampleCount] = elapsedMs;
        dts[sampleCount] = dtMs;
        sampleCount++;
      }
      if (activeScene === 'globe') {
        globeMs += dtMs;
        globeFrames++;
      } else if (activeScene === 'stadium') {
        stadiumMs += dtMs;
        stadiumFrames++;
      }

      if (elapsedMs >= MEASURE_DURATION_MS || sampleCount >= MAX_SAMPLES) {
        phase = 'done';
        finalResult = computePerfMetrics(
          timestamps.subarray(0, sampleCount),
          dts.subarray(0, sampleCount),
          errors.length,
          { requireBothScenes, globeMs, stadiumMs }
        );
        renderFinalHud(finalResult);
        elLive.textContent = liveFpsSmooth.toFixed(1);
        elTitle.textContent = `${engineLabel} · ${activeScene.toUpperCase()}`;
        elMeta.textContent = formatMeta(renderStats, errors.length);
        publishMetrics(elapsedMs, finalResult, activeScene);
        return dtMs / 1000;
      }

      if (nowMs - lastHudUpdateMs >= HUD_UPDATE_INTERVAL_MS) {
        lastHudUpdateMs = nowMs;
        const partial = computePerfMetrics(
          timestamps.subarray(0, sampleCount),
          dts.subarray(0, sampleCount),
          errors.length,
          { requireBothScenes, globeMs, stadiumMs }
        );
        elTitle.textContent = `${engineLabel} · ${activeScene.toUpperCase()}`;
        elTimer.textContent = `${Math.min(10, elapsedMs / 1000).toFixed(1)} / 10.0s`;
        elLive.textContent = liveFpsSmooth.toFixed(1);
        elAvg.textContent = partial.avgFps.toFixed(1);
        elP95.textContent = partial.p95Ms.toFixed(1);
        elW500.textContent = partial.worst500msFps.toFixed(1);
        elMeta.textContent = formatMeta(renderStats, errors.length);
        publishMetrics(elapsedMs, partial, activeScene);
      }
    } else if (phase === 'done' && nowMs - lastHudUpdateMs >= HUD_UPDATE_INTERVAL_MS) {
      lastHudUpdateMs = nowMs;
      elTitle.textContent = `${engineLabel} · ${activeScene.toUpperCase()}`;
      elLive.textContent = liveFpsSmooth.toFixed(1);
      elMeta.textContent = formatMeta(renderStats, errors.length);
    }

    return dtMs / 1000;
  }

  function formatMeta(stats, errCount) {
    const dc = stats ? stats.drawCalls : 0;
    const tris = stats ? stats.triangles : 0;
    const tTris = stats && stats.truckTriangles ? ` · Truck ${stats.truckTriangles}` : '';
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5).toFixed(2);
    return `DC ${dc} · Tris ${tris}${tTris} · DPR ${dpr} · Err ${errCount}`;
  }

  restart();

  return {
    tick,
    restart,
    recordError,
    failFatal,
  };
}
