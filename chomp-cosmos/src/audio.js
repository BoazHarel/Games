/**
 * Chomp Cosmos — Procedural Web Audio Synthesizer
 * Zero external audio files. Unlocks cleanly on first user interaction.
 * Supports full mute toggle.
 */

const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

export function createAudioEngine() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        try {
          ctx = new AC();
        } catch {
          return null;
        }
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, {
    type = 'sine',
    duration = 0.14,
    gain = 0.16,
    endFreq = null,
    delay = 0,
  } = {}) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq != null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function handleEvents(events) {
    if (muted || !events || events.length === 0) return;
    for (const ev of events) {
      switch (ev.type) {
        case 'eat': {
          const noteIdx = Math.min(PENTATONIC.length - 1, (ev.combo || 1) - 1);
          const base = PENTATONIC[noteIdx] * (ev.stageIndex >= 5 ? 1.15 : 1.0);
          // Juicy water bloop + sparkling chime
          playTone(base * 0.72, { type: 'sine', duration: 0.11, gain: 0.16, endFreq: base * 1.45 });
          playTone(base * 1.5, { type: 'triangle', duration: 0.09, gain: 0.08, delay: 0.03 });
          break;
        }
        case 'bubble_pop': {
          const base = PENTATONIC[(ev.combo || 1) % PENTATONIC.length] * 1.3;
          playTone(base * 0.6, { type: 'sine', duration: 0.08, gain: 0.15, endFreq: base * 2.1 });
          break;
        }
        case 'dash': {
          playTone(190, { type: 'triangle', duration: 0.22, gain: 0.14, endFreq: 460 });
          playTone(320, { type: 'sine', duration: 0.18, gain: 0.09, endFreq: 680, delay: 0.04 });
          break;
        }
        case 'splash': {
          playTone(260, { type: 'sine', duration: 0.16, gain: 0.12, endFreq: 95 });
          playTone(440, { type: 'triangle', duration: 0.12, gain: 0.08, endFreq: 720, delay: 0.03 });
          break;
        }
        case 'bump': {
          // Comical rubbery boing!
          playTone(230, { type: 'sawtooth', duration: 0.18, gain: 0.12, endFreq: 95 });
          playTone(145, { type: 'sine', duration: 0.22, gain: 0.15, endFreq: 290, delay: 0.06 });
          break;
        }
        case 'clam_boop': {
          const pitch = 320 + (3 - (ev.remaining || 0)) * 120;
          playTone(pitch, { type: 'triangle', duration: 0.12, gain: 0.16, endFreq: pitch * 1.35 });
          break;
        }
        case 'clam_burst': {
          [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.18, gain: 0.13, delay: idx * 0.045 });
          });
          break;
        }
        case 'heal': {
          playTone(523.25, { type: 'sine', duration: 0.15, gain: 0.14 });
          playTone(783.99, { type: 'sine', duration: 0.22, gain: 0.14, delay: 0.08 });
          break;
        }
        case 'minigame_start': {
          [392, 493.88, 587.33, 783.99, 987.77].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.22, gain: 0.13, delay: idx * 0.055 });
          });
          break;
        }
        case 'evolve': {
          // Triumphant shimmering arpeggio + warm bass swell
          playTone(130.81, { type: 'sine', duration: 0.65, gain: 0.18, endFreq: 196 });
          const chord = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
          chord.forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.34, gain: 0.13, delay: idx * 0.06 });
          });
          break;
        }
        case 'victory': {
          const fanfare = [392, 523.25, 659.25, 783.99, 659.25, 1046.5];
          fanfare.forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.32, gain: 0.15, delay: idx * 0.09 });
          });
          break;
        }
        case 'start': {
          playTone(329.63, { type: 'sine', duration: 0.12, gain: 0.14 });
          playTone(523.25, { type: 'triangle', duration: 0.2, gain: 0.14, delay: 0.07 });
          break;
        }
        default:
          break;
      }
    }
  }

  return {
    unlock: ensureContext,
    handleEvents,
    isMuted: () => muted,
    setMuted: (val) => {
      muted = Boolean(val);
    },
    toggleMute: () => {
      muted = !muted;
      if (!muted) ensureContext();
      return muted;
    },
  };
}
