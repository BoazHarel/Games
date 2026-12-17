/**
 * Monster Truck Wash & Tune-Up — Pure Web Audio sound synthesizer.
 * Zero external audio assets; joyful, responsive, kid-friendly garage sounds.
 */

export function createGarageAudio({ initiallyMuted = false } = {}) {
  let ctx = null;
  let muted = Boolean(initiallyMuted);
  let noiseBuffer = null;
  let lastScrubTime = 0;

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
      const length = Math.floor(ctx.sampleRate * 0.6);
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return ctx;
  }

  function unlock() {
    ensureContext();
  }

  function setMuted(val) {
    muted = Boolean(val);
  }

  function isMuted() {
    return muted;
  }

  function playTone({
    freq = 440,
    endFreq = freq,
    duration = 0.16,
    type = 'sine',
    gain = 0.14,
    delay = 0,
    filterHz = 0,
  }) {
    const c = ensureContext();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + duration);
    }

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.025, duration * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    if (filterHz > 0) {
      const filt = c.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(filterHz, t0);
      osc.connect(filt);
      filt.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function playNoise({
    duration = 0.12,
    gain = 0.08,
    filterType = 'bandpass',
    freq = 1200,
    endFreq = freq,
    q = 1.4,
    delay = 0,
  }) {
    const c = ensureContext();
    if (!c || !noiseBuffer) return;
    const t0 = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;

    const filt = c.createBiquadFilter();
    filt.type = filterType;
    filt.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) {
      filt.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), t0 + duration);
    }
    filt.Q.setValueAtTime(q, t0);

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filt);
    filt.connect(g);
    g.connect(c.destination);
    src.start(t0);
    src.stop(t0 + duration + 0.02);
  }

  function playPop(pitch = 520) {
    playTone({ freq: pitch * 0.72, endFreq: pitch * 1.35, duration: 0.09, type: 'sine', gain: 0.12 });
  }

  function playScrub(toolId = 'sponge') {
    const now = performance.now();
    const minGap = toolId === 'hose' ? 75 : 95;
    if (now - lastScrubTime < minGap) return;
    lastScrubTime = now;

    if (toolId === 'hose') {
      // Sparkling water spray hiss + splash droplet
      playNoise({
        duration: 0.11,
        gain: 0.075,
        filterType: 'bandpass',
        freq: 2200 + Math.random() * 600,
        endFreq: 1300,
        q: 1.2,
      });
      if (Math.random() < 0.65) {
        const dropF = 620 + Math.random() * 520;
        playTone({ freq: dropF, endFreq: dropF * 1.45, duration: 0.06, type: 'sine', gain: 0.055 });
      }
    } else {
      // Soft soapy squeak + bubbly bloop
      playNoise({
        duration: 0.085,
        gain: 0.05,
        filterType: 'bandpass',
        freq: 900 + Math.random() * 450,
        q: 2.2,
      });
      const bubbleF = 340 + Math.random() * 340;
      playTone({ freq: bubbleF, endFreq: bubbleF * 1.75, duration: 0.075, type: 'sine', gain: 0.07 });
    }
  }

  function playCleanFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      playTone({
        freq: n,
        duration: 0.2,
        type: 'triangle',
        gain: 0.15,
        delay: i * 0.075,
      });
    });
  }

  function playToolRepair(repairId) {
    switch (repairId) {
      case 'tire':
        // Pneumatic pump hiss-puff x2 + bouncy rubber boing
        playNoise({ duration: 0.14, gain: 0.09, filterType: 'highpass', freq: 1800, endFreq: 3200, delay: 0 });
        playNoise({ duration: 0.15, gain: 0.1, filterType: 'highpass', freq: 2000, endFreq: 3600, delay: 0.16 });
        playTone({ freq: 160, endFreq: 390, duration: 0.18, type: 'triangle', gain: 0.16, delay: 0.3 });
        playTone({ freq: 390, endFreq: 520, duration: 0.12, type: 'sine', gain: 0.12, delay: 0.42 });
        break;
      case 'headlight':
        // Switch click + bright glowing power-up chord
        playNoise({ duration: 0.03, gain: 0.08, filterType: 'bandpass', freq: 2400, q: 3 });
        playTone({ freq: 440, endFreq: 880, duration: 0.22, type: 'triangle', gain: 0.13, delay: 0.04 });
        playTone({ freq: 659.25, duration: 0.26, type: 'sine', gain: 0.11, delay: 0.11 });
        playTone({ freq: 1046.5, duration: 0.28, type: 'sine', gain: 0.1, delay: 0.17 });
        break;
      case 'bolt':
        // Satisfying mechanical ratchet click-click-click-clunk!
        for (let i = 0; i < 4; i++) {
          playNoise({
            duration: 0.032,
            gain: 0.09,
            filterType: 'bandpass',
            freq: 1700 + i * 240,
            q: 4.5,
            delay: i * 0.075,
          });
          playTone({
            freq: 480 + i * 95,
            endFreq: 360 + i * 80,
            duration: 0.045,
            type: 'square',
            gain: 0.06,
            delay: i * 0.075,
            filterHz: 1800,
          });
        }
        playTone({ freq: 280, endFreq: 560, duration: 0.14, type: 'triangle', gain: 0.14, delay: 0.33 });
        break;
      case 'polish':
        // Shimmering sparkle glissando
        [659.25, 783.99, 987.77, 1318.5, 1567.98].forEach((n, idx) => {
          playTone({
            freq: n,
            duration: 0.22,
            type: 'sine',
            gain: 0.1,
            delay: idx * 0.055,
          });
        });
        break;
      default:
        playPop(600);
    }
  }

  function playHorn(hornStyle = 'monster') {
    switch (hornStyle) {
      case 'monster':
        // Deep booming dual-tone air horn!
        playTone({ freq: 146.8, endFreq: 144, duration: 0.42, type: 'sawtooth', gain: 0.12, filterHz: 850 });
        playTone({ freq: 185, endFreq: 182, duration: 0.42, type: 'sawtooth', gain: 0.11, filterHz: 950 });
        playTone({ freq: 220, duration: 0.16, type: 'sawtooth', gain: 0.08, delay: 0.48, filterHz: 900 });
        playTone({ freq: 146.8, duration: 0.22, type: 'sawtooth', gain: 0.11, delay: 0.48, filterHz: 850 });
        break;
      case 'firetruck':
        // Cheerful two-tone fire siren whoop + horn
        playTone({ freq: 440, endFreq: 780, duration: 0.26, type: 'sawtooth', gain: 0.1, filterHz: 1500 });
        playTone({ freq: 780, endFreq: 490, duration: 0.26, type: 'sawtooth', gain: 0.1, delay: 0.26, filterHz: 1500 });
        break;
      case 'bus':
        // Friendly classic double beep-beep!
        playTone({ freq: 349.2, duration: 0.16, type: 'sawtooth', gain: 0.1, filterHz: 1200 });
        playTone({ freq: 440, duration: 0.16, type: 'sawtooth', gain: 0.08, filterHz: 1200 });
        playTone({ freq: 349.2, duration: 0.2, type: 'sawtooth', gain: 0.1, delay: 0.21, filterHz: 1200 });
        playTone({ freq: 440, duration: 0.2, type: 'sawtooth', gain: 0.08, delay: 0.21, filterHz: 1200 });
        break;
      case 'dump':
        // Heavy truck blast + playful backup beep
        playTone({ freq: 130.8, duration: 0.34, type: 'sawtooth', gain: 0.12, filterHz: 700 });
        playTone({ freq: 164.8, duration: 0.34, type: 'sawtooth', gain: 0.1, filterHz: 750 });
        playTone({ freq: 880, duration: 0.1, type: 'square', gain: 0.06, delay: 0.4, filterHz: 1600 });
        break;
      case 'tractor':
        // Cheerful bright farm horn honk-honk!
        playTone({ freq: 293.7, endFreq: 311, duration: 0.17, type: 'square', gain: 0.08, filterHz: 1100 });
        playTone({ freq: 370, endFreq: 392, duration: 0.22, type: 'square', gain: 0.08, delay: 0.21, filterHz: 1150 });
        break;
      default:
        playTone({ freq: 220, duration: 0.25, type: 'sawtooth', gain: 0.1, filterHz: 900 });
    }
  }

  function playEngineRev(hornStyle = 'monster') {
    const base = hornStyle === 'monster' || hornStyle === 'dump' ? 68 : hornStyle === 'tractor' ? 82 : 95;
    // Rumbling motor rev up & settle
    playTone({ freq: base, endFreq: base * 2.4, duration: 0.36, type: 'sawtooth', gain: 0.12, filterHz: 420 });
    playTone({
      freq: base * 2.4,
      endFreq: base * 1.4,
      duration: 0.3,
      type: 'sawtooth',
      gain: 0.1,
      delay: 0.35,
      filterHz: 380,
    });
    playNoise({ duration: 0.45, gain: 0.045, filterType: 'lowpass', freq: 340, endFreq: 680 });
  }

  function playRollIn(hornStyle = 'monster') {
    const base = hornStyle === 'monster' ? 62 : 78;
    playTone({ freq: base * 1.5, endFreq: base, duration: 0.35, type: 'sawtooth', gain: 0.075, filterHz: 320 });
    playNoise({ duration: 0.14, gain: 0.04, filterType: 'bandpass', freq: 1400, delay: 0.28 });
  }

  function playCelebration(hornStyle = 'monster') {
    playEngineRev(hornStyle);
    setTimeout(() => {
      playHorn(hornStyle);
    }, 280);
    // Joyous victory chime melody
    const melody = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    melody.forEach((n, idx) => {
      playTone({
        freq: n,
        duration: 0.24,
        type: 'triangle',
        gain: 0.14,
        delay: 0.55 + idx * 0.095,
      });
    });
  }

  return {
    unlock,
    setMuted,
    isMuted,
    playPop,
    playScrub,
    playCleanFanfare,
    playToolRepair,
    playHorn,
    playEngineRev,
    playRollIn,
    playCelebration,
  };
}
