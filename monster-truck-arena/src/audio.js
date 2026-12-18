/**
 * Monster Truck Crush Arena — Pure Web Audio API Synthesizer.
 * Zero external audio files, zero CDNs. Safe in headless/muted environments.
 */

export function createAudio() {
  let ctx = null;
  let muted = false;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let noiseBuffer = null;

  function ensureContext() {
    if (muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      try {
        ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!noiseBuffer && ctx) {
      const len = Math.floor(ctx.sampleRate * 1.2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      noiseBuffer = buf;
    }
    return ctx;
  }

  function ensureEngine() {
    const c = ensureContext();
    if (!c || engineOsc) return;
    try {
      engineOsc = c.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 52;

      engineFilter = c.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 180;

      engineGain = c.createGain();
      engineGain.gain.value = 0.0001;

      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(c.destination);
      engineOsc.start();
    } catch {
      engineOsc = null;
    }
  }

  function updateEngine(speedAbs, boosting) {
    if (muted || !ctx || ctx.state !== 'running') {
      if (engineGain && ctx) {
        engineGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05);
      }
      return;
    }
    if (!engineOsc) return;
    const now = ctx.currentTime;
    const ratio = Math.min(1, speedAbs / 620);
    const freq = 46 + ratio * 74 + (boosting ? 32 : 0);
    const gain = speedAbs > 18 || boosting ? 0.032 + ratio * 0.038 + (boosting ? 0.025 : 0) : 0.006;
    engineOsc.frequency.setTargetAtTime(freq, now, 0.06);
    engineFilter.frequency.setTargetAtTime(160 + ratio * 420 + (boosting ? 260 : 0), now, 0.06);
    engineGain.gain.setTargetAtTime(gain, now, 0.08);
  }

  function unlock() {
    const c = ensureContext();
    if (c) ensureEngine();
  }

  function setMuted(next) {
    muted = Boolean(next);
    if (muted && engineGain && ctx) {
      engineGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03);
    }
  }

  function isMuted() {
    return muted;
  }

  /** Heavy metallic junk car crunch + pop + brief crowd cheer */
  function playCrush(fromAirSlam = false) {
    const c = ensureContext();
    if (!c || !noiseBuffer) return;
    const now = c.currentTime;

    // 1. Metallic crunch noise burst
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(fromAirSlam ? 950 : 750, now);
    bp.frequency.exponentialRampToValueAtTime(180, now + 0.28);
    bp.Q.value = 1.4;

    const ng = c.createGain();
    ng.gain.setValueAtTime(fromAirSlam ? 0.28 : 0.22, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    src.connect(bp);
    bp.connect(ng);
    ng.connect(c.destination);
    src.start(now);
    src.stop(now + 0.32);

    // 2. Low thud bass impact
    const osc = c.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(fromAirSlam ? 145 : 120, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.22);

    const og = c.createGain();
    og.gain.setValueAtTime(0.28, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(og);
    og.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.25);

    // 3. Bright star chime right after crunch
    playStarChime(fromAirSlam ? 1.18 : 1.0);
  }

  /** Ramp launch or jump/boost rocket whoosh */
  function playJumpBoost(isRamp = false) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;

    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isRamp ? 150 : 120, now);
    osc.frequency.exponentialRampToValueAtTime(isRamp ? 540 : 420, now + 0.26);

    const flt = c.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(900, now);

    const g = c.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(flt);
    flt.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  /** Musical monster truck airhorn + playful roar */
  function playHonk(basePitch = 220) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;

    // Dual-tone truck airhorn chord (fifth + octave)
    const freqs = [basePitch, basePitch * 1.25, basePitch * 1.5];
    for (const f of freqs) {
      const osc = c.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 0.96, now);
      osc.frequency.linearRampToValueAtTime(f, now + 0.05);
      osc.frequency.setValueAtTime(f, now + 0.26);
      osc.frequency.linearRampToValueAtTime(f * 0.94, now + 0.42);

      const flt = c.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = f * 2.4;
      flt.Q.value = 1.6;

      const g = c.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.095, now + 0.03);
      g.gain.setValueAtTime(0.09, now + 0.28);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

      osc.connect(flt);
      flt.connect(g);
      g.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.46);
    }

    playCrowdCheer(0.65);
  }

  /** Stadium crowd roar/cheer swell */
  function playCrowdCheer(duration = 0.9) {
    const c = ensureContext();
    if (!c || !noiseBuffer) return;
    const now = c.currentTime;

    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(850, now);
    bp.frequency.linearRampToValueAtTime(1450, now + duration * 0.45);
    bp.frequency.linearRampToValueAtTime(900, now + duration);
    bp.Q.value = 1.2;

    const g = c.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(bp);
    bp.connect(g);
    g.connect(c.destination);
    src.start(now);
    src.stop(now + duration + 0.05);
  }

  /** Sparkly star pickup chime */
  function playStarChime(pitchMult = 1.0) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const notes = [523.25 * pitchMult, 659.25 * pitchMult, 783.99 * pitchMult];
    notes.forEach((freq, i) => {
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.045);

      const g = c.createGain();
      g.gain.setValueAtTime(0.001, now + i * 0.045);
      g.gain.linearRampToValueAtTime(0.11, now + i * 0.045 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.22);

      osc.connect(g);
      g.connect(c.destination);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.24);
    });
  }

  /** Flip celebration swoosh + arpeggio */
  function playFlip() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, i) => {
      const osc = c.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      const g = c.createGain();
      g.gain.setValueAtTime(0.14, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.25);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.27);
    });
    playCrowdCheer(1.0);
  }

  /** Firework burst pop & crackle */
  function playFirework() {
    const c = ensureContext();
    if (!c || !noiseBuffer) return;
    const now = c.currentTime;

    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1200, now);

    const g = c.createGain();
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    src.connect(hp);
    hp.connect(g);
    g.connect(c.destination);
    src.start(now);
    src.stop(now + 0.36);
  }

  /** Joyful spring boing for auto self-righting */
  function playBoing() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(310, now + 0.28);

    const g = c.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  /** Milestone Trophy Fanfare */
  function playMilestoneFanfare() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const melody = [
      { f: 523.25, t: 0, d: 0.14 },
      { f: 659.25, t: 0.12, d: 0.14 },
      { f: 783.99, t: 0.24, d: 0.14 },
      { f: 1046.5, t: 0.38, d: 0.42 },
    ];
    for (const n of melody) {
      const osc = c.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.f, now + n.t);
      const g = c.createGain();
      g.gain.setValueAtTime(0.16, now + n.t);
      g.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.02);
    }
    playCrowdCheer(1.4);
    playFirework();
  }

  return {
    unlock,
    setMuted,
    isMuted,
    updateEngine,
    playCrush,
    playJumpBoost,
    playHonk,
    playCrowdCheer,
    playStarChime,
    playFlip,
    playFirework,
    playBoing,
    playMilestoneFanfare,
  };
}
