/**
 * 100% Web Audio API synthesizer for Monster World Tour Chunk 3.
 * Zero audio files, zero Suno.
 * Implements gesture-scoped AudioContext.resume() + first-tap engine roar (< 100 ms).
 */

function createSoftClipCurve(amount = 24) {
  const samples = 256;
  const curve = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

function createNoiseSamples(sampleRate = 44100, durationSec = 0.45) {
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const data = new Float32Array(length);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.08 * white) / 1.08;
    data[i] = last * 2.5;
  }
  return data;
}

export function createAudioRoar() {
  let ctx = null;
  let masterGain = null;
  const driveCurve = createSoftClipCurve(26);
  const prebuiltNoise = createNoiseSamples(44100, 0.45);
  let noiseBuffer = null;
  let muted = false;

  const telemetry = {
    resumeCalled: false,
    contextState: 'uninitialized',
    roarStarted: false,
    roarCount: 0,
    firstTapAtMs: null,
    firstRoarStartedAtMs: null,
    tapToRoarMs: null,
    contextRunningAtMs: null,
    tapToRunningMs: null,
    audioError: null,
  };

  function syncState() {
    if (!ctx) return;
    telemetry.contextState = ctx.state;
    if (ctx.state === 'running' && telemetry.firstTapAtMs !== null && telemetry.contextRunningAtMs === null) {
      telemetry.contextRunningAtMs = performance.now();
      telemetry.tapToRunningMs = Math.max(0, telemetry.contextRunningAtMs - telemetry.firstTapAtMs);
    }
  }

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      telemetry.audioError = 'AudioContext unavailable';
      return null;
    }
    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0 : 0.75;
    masterGain.connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, prebuiltNoise.length, ctx.sampleRate);
    noiseBuffer.copyToChannel(prebuiltNoise, 0);
    telemetry.contextState = ctx.state;
    ctx.addEventListener('statechange', syncState);
    return ctx;
  }

  function synthesizeRoar(audioCtx, durationSec = 0.68, pitchFactor = 1.0) {
    const now = audioCtx.currentTime;
    const pf = Math.max(0.75, Math.min(1.5, pitchFactor));

    const shaper = audioCtx.createWaveShaper();
    shaper.curve = driveCurve;
    shaper.oversample = '2x';

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 3.4;
    filter.frequency.setValueAtTime(210 * pf, now);
    filter.frequency.exponentialRampToValueAtTime(1150 * pf, now + 0.14);
    filter.frequency.exponentialRampToValueAtTime(340 * pf, now + durationSec);

    const env = audioCtx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.68, now + 0.022);
    env.gain.exponentialRampToValueAtTime(0.32, now + 0.28);
    env.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    // Twin detuned V8 sawtooth oscillators + sub triangle growl
    const oscA = audioCtx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(54 * pf, now);
    oscA.frequency.exponentialRampToValueAtTime(134 * pf, now + 0.16);
    oscA.frequency.exponentialRampToValueAtTime(72 * pf, now + durationSec);

    const oscB = audioCtx.createOscillator();
    oscB.type = 'sawtooth';
    oscB.frequency.setValueAtTime(56.2 * pf, now);
    oscB.frequency.exponentialRampToValueAtTime(139 * pf, now + 0.16);
    oscB.frequency.exponentialRampToValueAtTime(74.5 * pf, now + durationSec);

    const sub = audioCtx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(27 * pf, now);
    sub.frequency.exponentialRampToValueAtTime(67 * pf, now + 0.16);
    sub.frequency.exponentialRampToValueAtTime(36 * pf, now + durationSec);

    const subGain = audioCtx.createGain();
    subGain.gain.value = 0.65;

    // Exhaust rumble burst
    const noiseSrc = audioCtx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;
    const noiseFilter = audioCtx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(180, now);
    noiseFilter.Q.value = 1.2;
    const noiseGain = audioCtx.createGain();
    noiseGain.gain.setValueAtTime(0.45, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, now + durationSec * 0.85);

    oscA.connect(shaper);
    oscB.connect(shaper);
    sub.connect(subGain);
    subGain.connect(shaper);
    shaper.connect(filter);

    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(filter);

    filter.connect(env);
    env.connect(masterGain);

    oscA.start(now);
    oscB.start(now);
    sub.start(now);
    noiseSrc.start(now);

    const stopAt = now + durationSec + 0.03;
    oscA.stop(stopAt);
    oscB.stop(stopAt);
    sub.stop(stopAt);
    noiseSrc.stop(stopAt);

    telemetry.roarStarted = true;
    telemetry.roarCount += 1;
  }

  /**
   * Must be invoked inside the first user gesture handler.
   * Calls AudioContext.resume() synchronously and immediately starts the engine roar.
   */
  function unlockAndRoar(gestureTimestampMs = performance.now()) {
    if (telemetry.firstTapAtMs === null) {
      telemetry.firstTapAtMs = gestureTimestampMs;
    }

    const audioCtx = ensureContext();
    if (!audioCtx) return telemetry;

    telemetry.resumeCalled = true;
    try {
      const resumePromise = audioCtx.resume();
      syncState();
      if (resumePromise && typeof resumePromise.then === 'function') {
        resumePromise.then(
          () => syncState(),
          (err) => {
            telemetry.audioError = String(err && err.message ? err.message : err);
          }
        );
      }
    } catch (err) {
      telemetry.audioError = String(err && err.message ? err.message : err);
    }

    synthesizeRoar(audioCtx, 0.68);
    if (telemetry.firstRoarStartedAtMs === null) {
      telemetry.firstRoarStartedAtMs = performance.now();
      telemetry.tapToRoarMs = Math.max(0, telemetry.firstRoarStartedAtMs - telemetry.firstTapAtMs);
    }
    return telemetry;
  }

  function playRoar() {
    if (!ctx || muted) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    synthesizeRoar(ctx, 0.56);
  }

  function playJump() {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.22);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  function playHorn() {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1600;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.02);
    gain.gain.setValueAtTime(0.25, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    const freqs = [311.13, 392.0];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + 0.36);
    }
    filter.connect(gain);
    gain.connect(masterGain);
  }

  function playCrush() {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    // Punchy low thump
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(115, now);
    thump.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.55, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    thump.connect(thumpGain);
    thumpGain.connect(masterGain);
    thump.start(now);
    thump.stop(now + 0.22);

    // Bright celebratory chime
    const chime = ctx.createOscillator();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(523.25, now + 0.03);
    chime.frequency.setValueAtTime(659.25, now + 0.09);
    const chimeGain = ctx.createGain();
    chimeGain.gain.setValueAtTime(0.001, now);
    chimeGain.gain.linearRampToValueAtTime(0.22, now + 0.04);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    chime.connect(chimeGain);
    chimeGain.connect(masterGain);
    chime.start(now + 0.03);
    chime.stop(now + 0.3);
  }

  function playFirework() {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.14);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  function playRev(pitchFactor = 1.0) {
    const audioCtx = ensureContext();
    if (!audioCtx || muted) return;
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    synthesizeRoar(audioCtx, 0.58, pitchFactor);
  }

  function playRoundWin() {
    if (!ctx || muted) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const start = now + i * 0.065;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.28, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  function playHintPing() {
    if (!ctx || muted) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const notes = [659.25, 880.0];
    notes.forEach((freq, i) => {
      const start = now + i * 0.075;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.24, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (masterGain && ctx) {
      masterGain.gain.setValueAtTime(muted ? 0 : 0.75, ctx.currentTime);
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function getTelemetry() {
    syncState();
    return { ...telemetry, muted };
  }

  function prepare() {
    ensureContext();
  }

  return {
    prepare,
    unlockAndRoar,
    playRoar,
    playRev,
    playRoundWin,
    playHintPing,
    playJump,
    playHorn,
    playCrush,
    playFirework,
    setMuted,
    isMuted,
    getTelemetry,
  };
}
