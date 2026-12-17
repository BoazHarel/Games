/**
 * Cosmic Mission — Synthesized Web Audio sound effects (zero external assets).
 * Sounds: thruster whoosh, scanner hum, stamp chime, celebration fanfare,
 * gentle encouraging retry boop, and radar hint ping.
 */

export function createAudioEngine(isMutedFn) {
  let ctx = null;
  let noiseBuffer = null;

  function ensureContext() {
    if (isMutedFn()) return null;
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
    return ctx;
  }

  function getNoiseBuffer(ac) {
    if (noiseBuffer && noiseBuffer.sampleRate === ac.sampleRate) {
      return noiseBuffer;
    }
    const len = Math.floor(ac.sampleRate * 0.5);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buffer;
    return buffer;
  }

  function playTone(ac, freq, startOffset, duration, type = 'sine', peakGain = 0.14, freqEnd = null) {
    const now = ac.currentTime + startOffset;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + Math.min(0.025, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playThruster() {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;

    // Soft bandpass-filtered noise whoosh
    const src = ac.createBufferSource();
    src.buffer = getNoiseBuffer(ac);
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(2.2, now);
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.exponentialRampToValueAtTime(920, now + 0.22);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.42);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);
    src.stop(now + 0.45);

    // Subtle rising warp purr
    playTone(ac, 180, 0, 0.28, 'triangle', 0.06, 360);
  }

  function playScanner() {
    const ac = ensureContext();
    if (!ac) return;
    // Warm sci-fi dual harmonic hum sweep
    playTone(ac, 440, 0, 0.30, 'sine', 0.09, 620);
    playTone(ac, 660, 0.03, 0.28, 'triangle', 0.055, 880);
  }

  function playStamp() {
    const ac = ensureContext();
    if (!ac) return;
    // Sparkling chime arpeggio
    const notes = [587.33, 783.99, 1046.5, 1318.51];
    notes.forEach((f, idx) => {
      playTone(ac, f, idx * 0.065, 0.28, 'sine', 0.12);
    });
  }

  function playCelebration() {
    const ac = ensureContext();
    if (!ac) return;
    // Joyful space fanfare chord climb
    const seq = [
      { f: 523.25, t: 0.0, d: 0.18, type: 'triangle', g: 0.12 },
      { f: 659.25, t: 0.09, d: 0.18, type: 'triangle', g: 0.12 },
      { f: 783.99, t: 0.18, d: 0.22, type: 'triangle', g: 0.13 },
      { f: 1046.5, t: 0.28, d: 0.45, type: 'sine', g: 0.15 },
      { f: 1318.51, t: 0.32, d: 0.42, type: 'sine', g: 0.10 },
    ];
    for (const n of seq) {
      playTone(ac, n.f, n.t, n.d, n.type, n.g);
    }
  }

  function playRetry() {
    const ac = ensureContext();
    if (!ac) return;
    // Warm, gentle, curious encouraging boop (never harsh!)
    playTone(ac, 392, 0.0, 0.14, 'sine', 0.11, 330);
    playTone(ac, 440, 0.13, 0.18, 'sine', 0.10, 494);
  }

  function playHint() {
    const ac = ensureContext();
    if (!ac) return;
    // Gentle sonar radar ping
    playTone(ac, 740, 0.0, 0.22, 'sine', 0.09, 880);
    playTone(ac, 1108, 0.11, 0.28, 'sine', 0.06);
  }

  function playClick() {
    const ac = ensureContext();
    if (!ac) return;
    playTone(ac, 540, 0, 0.06, 'sine', 0.07, 680);
  }

  return {
    playThruster,
    playScanner,
    playStamp,
    playCelebration,
    playRetry,
    playHint,
    playClick,
  };
}
