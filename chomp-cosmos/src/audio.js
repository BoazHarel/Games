/**
 * Chomp Cosmos v2 — Adaptive Procedural Web Audio Music & SFX Engine
 *
 * Pure Web Audio API (zero external files, zero CDNs).
 * Audio unlocks strictly after a user gesture and respects mute cleanly.
 * Features a joyful adaptive soundtrack that morphs seamlessly across:
 *   - Tidepool / Coral Reef / Kelp (playful bubbly marimba & harp)
 *   - Neon Abyss (mysterious bioluminescent crystal bells & deep pulse)
 *   - Sky Breach (breezy sunlit adventure synth)
 *   - Star Ocean & Black Hole (heroic soaring cosmic synth & celestial pads)
 */

import { STAGES } from './stages.js';

const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

// Realm musical themes (frequencies in Hz)
const THEMES = {
  reef: {
    stepSec: 0.25,
    melody: [523.25, 0, 659.25, 587.33, 783.99, 0, 659.25, 523.25, 587.33, 659.25, 783.99, 0, 880.0, 783.99, 659.25, 0],
    bass:   [130.81, 0, 0, 0, 196.0, 0, 0, 0, 146.83, 0, 0, 0, 196.0, 0, 164.81, 0],
    arp:    [261.63, 329.63, 392.0, 523.25],
    leadType: 'triangle',
    bassType: 'sine',
    leadGain: 0.045,
    padFreqs: [261.63, 329.63, 392.0],
  },
  playful: {
    stepSec: 0.21,
    melody: [523.25, 659.25, 783.99, 659.25, 880.0, 0, 783.99, 659.25, 587.33, 659.25, 523.25, 0, 783.99, 880.0, 1046.5, 0],
    bass:   [130.81, 0, 196.0, 0, 174.61, 0, 196.0, 0, 146.83, 0, 196.0, 0, 130.81, 0, 196.0, 0],
    arp:    [329.63, 392.0, 523.25, 659.25],
    leadType: 'triangle',
    bassType: 'triangle',
    leadGain: 0.044,
    padFreqs: [261.63, 329.63, 440.0],
  },
  ice: {
    stepSec: 0.26,
    melody: [659.25, 0, 783.99, 987.77, 1046.5, 0, 987.77, 783.99, 880.0, 0, 783.99, 659.25, 587.33, 0, 659.25, 0],
    bass:   [164.81, 0, 0, 0, 196.0, 0, 0, 0, 146.83, 0, 0, 0, 130.81, 0, 0, 0],
    arp:    [392.0, 523.25, 659.25, 783.99],
    leadType: 'sine',
    bassType: 'sine',
    leadGain: 0.042,
    padFreqs: [329.63, 392.0, 523.25],
  },
  wheels: {
    stepSec: 0.20,
    melody: [392.0, 392.0, 523.25, 0, 587.33, 659.25, 783.99, 0, 659.25, 587.33, 523.25, 392.0, 523.25, 659.25, 783.99, 0],
    bass:   [130.81, 0, 130.81, 0, 146.83, 0, 196.0, 0, 174.61, 0, 196.0, 0, 130.81, 0, 196.0, 0],
    arp:    [261.63, 329.63, 392.0, 523.25],
    leadType: 'sawtooth',
    bassType: 'triangle',
    leadGain: 0.024,
    padFreqs: [261.63, 329.63, 392.0],
  },
  abyss: {
    stepSec: 0.30,
    melody: [440.0, 0, 523.25, 0, 659.25, 587.33, 0, 440.0, 392.0, 0, 523.25, 0, 587.33, 0, 440.0, 0],
    bass:   [110.0, 0, 0, 0, 130.81, 0, 0, 0, 98.0, 0, 0, 0, 110.0, 0, 0, 0],
    arp:    [220.0, 329.63, 440.0, 523.25],
    leadType: 'sine',
    bassType: 'triangle',
    leadGain: 0.042,
    padFreqs: [220.0, 261.63, 329.63],
  },
  surface: {
    stepSec: 0.23,
    melody: [587.33, 659.25, 783.99, 0, 880.0, 783.99, 659.25, 587.33, 659.25, 783.99, 987.77, 0, 880.0, 783.99, 659.25, 0],
    bass:   [146.83, 0, 196.0, 0, 164.81, 0, 196.0, 0, 146.83, 0, 220.0, 0, 196.0, 0, 146.83, 0],
    arp:    [293.66, 392.0, 493.88, 587.33],
    leadType: 'triangle',
    bassType: 'sine',
    leadGain: 0.048,
    padFreqs: [293.66, 369.99, 440.0],
  },
  cosmos: {
    stepSec: 0.24,
    melody: [523.25, 0, 659.25, 783.99, 987.77, 0, 880.0, 783.99, 698.46, 0, 783.99, 987.77, 1046.5, 0, 880.0, 783.99],
    bass:   [130.81, 0, 0, 196.0, 174.61, 0, 0, 196.0, 146.83, 0, 0, 220.0, 130.81, 0, 196.0, 0],
    arp:    [261.63, 392.0, 493.88, 659.25],
    leadType: 'sawtooth',
    bassType: 'sine',
    leadGain: 0.026,
    padFreqs: [261.63, 392.0, 493.88],
  },
};

function getThemeKey(stageIndex) {
  const st = STAGES[stageIndex];
  return st?.musicTheme || 'reef';
}

export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let musicGain = null;
  let sfxGain = null;
  let muted = false;
  let unlocked = false;
  let musicAccum = 0;
  let stepIndex = 0;

  function ensureContext() {
    if (!unlocked) return null;
    if (!ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        try {
          ctx = new AC();
          masterGain = ctx.createGain();
          masterGain.gain.value = muted ? 0.0001 : 0.9;
          masterGain.connect(ctx.destination);

          musicGain = ctx.createGain();
          musicGain.gain.value = 0.65;
          musicGain.connect(masterGain);

          sfxGain = ctx.createGain();
          sfxGain.gain.value = 1.0;
          sfxGain.connect(masterGain);
        } catch {
          return null;
        }
      }
    }
    if (ctx && ctx.state === 'suspended' && !muted) {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    unlocked = true;
    return ensureContext();
  }

  function playTone(freq, {
    type = 'sine',
    duration = 0.14,
    gain = 0.15,
    endFreq = null,
    delay = 0,
    bus = 'sfx',
    filterFreq = null,
  } = {}) {
    if (muted) return;
    const ac = ensureContext();
    if (!ac || !masterGain) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freq), now);
    if (endFreq != null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + Math.min(0.025, duration * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const targetBus = bus === 'music' ? musicGain : sfxGain;
    if (filterFreq) {
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, now);
      osc.connect(filter);
      filter.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(targetBus);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  function updateMusic(state, dt) {
    if (muted || !unlocked || !state || state.phase === 'gameover') return;
    const ac = ensureContext();
    if (!ac || ac.state !== 'running') return;

    const themeKey = getThemeKey(state.stageIndex);
    const theme = THEMES[themeKey];
    const inMiniGame = Boolean(state.activeEvent) || (state.feverTimer || 0) > 0;
    const isVictory = state.phase === 'victory';
    const stepDur = theme.stepSec * (
      isVictory ? 0.88 :
      state.feverTimer > 0 ? 0.74 :
      inMiniGame ? 0.78 :
      state.phase === 'title' ? 1.15 : 1.0
    );
    const volScale = state.phase === 'title' ? 0.52 : 1.0;

    musicAccum += dt;
    if (musicAccum < stepDur) return;
    musicAccum -= stepDur;

    const idx = stepIndex % 16;
    const melNote = theme.melody[idx];
    const bassNote = theme.bass[idx];

    // Gentle melodic voice (shifts up & brighter during Mini-Games and Victory!)
    if (melNote > 0) {
      playTone(melNote * (isVictory ? 1.25 : inMiniGame ? 1.189 : 1.0), {
        type: inMiniGame ? 'triangle' : theme.leadType,
        duration: stepDur * 1.12,
        gain: (inMiniGame ? Math.max(0.048, theme.leadGain * 1.18) : theme.leadGain) * volScale,
        bus: 'music',
        filterFreq: inMiniGame ? 3200 : themeKey === 'cosmos' ? 1450 : 2400,
      });
    }

    // Energetic bouncy party-percussion pulse during Mini-Games & Fever!
    if (inMiniGame && (idx % 2 === 0)) {
      playTone(idx % 4 === 0 ? 115 : 540, {
        type: idx % 4 === 0 ? 'sine' : 'triangle',
        duration: 0.055,
        gain: (idx % 4 === 0 ? 0.06 : 0.025) * volScale,
        endFreq: idx % 4 === 0 ? 48 : 860,
        bus: 'music',
      });
    }

    // Warm aquatic / cosmic bass foundation
    if (bassNote > 0) {
      playTone(bassNote, {
        type: theme.bassType,
        duration: stepDur * 1.9,
        gain: 0.055 * volScale,
        bus: 'music',
        filterFreq: 520,
      });
    }

    // Sparkling background arpeggio pulse
    if (idx % 2 === 0 || inMiniGame) {
      const arpFreq = theme.arp[stepIndex % theme.arp.length] * (inMiniGame ? 2.0 : 1.0);
      playTone(arpFreq, {
        type: 'sine',
        duration: stepDur * 0.72,
        gain: (inMiniGame ? 0.028 : 0.02) * volScale,
        bus: 'music',
      });
    }

    // Lush atmospheric pad swell every 8 beats (extra magical in Abyss & Cosmos!)
    if (idx === 0 || idx === 8) {
      const padVol = (themeKey === 'abyss' || themeKey === 'cosmos' ? 0.022 : 0.014) * volScale;
      for (const f of theme.padFreqs) {
        playTone(f, {
          type: 'sine',
          duration: stepDur * 6.5,
          gain: padVol,
          bus: 'music',
          filterFreq: 950,
        });
      }
    }

    stepIndex = (stepIndex + 1) % 64;
  }

  function handleEvents(events) {
    if (muted || !events || events.length === 0) return;
    for (const ev of events) {
      switch (ev.type) {
        case 'eat': {
          const noteIdx = Math.min(PENTATONIC.length - 1, (ev.combo || 1) - 1);
          const base = PENTATONIC[noteIdx] * (ev.stageIndex >= 5 ? 1.12 : 1.0);
          playTone(base * 0.72, { type: 'sine', duration: 0.11, gain: 0.16, endFreq: base * 1.5 });
          playTone(base * 1.5, { type: 'triangle', duration: 0.1, gain: 0.085, delay: 0.028 });
          if ((ev.combo || 0) >= 3 && (ev.combo || 0) % 3 === 0) {
            playTone(base * 2.0, { type: 'sine', duration: 0.18, gain: 0.09, delay: 0.05 });
          }
          break;
        }
        case 'bubble_pop': {
          const base = PENTATONIC[(ev.combo || 1) % PENTATONIC.length] * 1.3;
          playTone(base * 0.62, { type: 'sine', duration: 0.085, gain: 0.15, endFreq: base * 2.15 });
          break;
        }
        case 'dash': {
          playTone(190, { type: 'triangle', duration: 0.22, gain: 0.14, endFreq: 490 });
          playTone(340, { type: 'sine', duration: 0.18, gain: 0.09, endFreq: 720, delay: 0.04 });
          break;
        }
        case 'splash': {
          playTone(260, { type: 'sine', duration: 0.18, gain: 0.13, endFreq: 95 });
          playTone(460, { type: 'triangle', duration: 0.14, gain: 0.08, endFreq: 760, delay: 0.03 });
          break;
        }
        case 'bump': {
          playTone(230, { type: 'sawtooth', duration: 0.18, gain: 0.1, endFreq: 95, filterFreq: 900 });
          playTone(145, { type: 'sine', duration: 0.22, gain: 0.15, endFreq: 290, delay: 0.06 });
          break;
        }
        case 'puffer_bounce': {
          // Comical bouncy trampoline BOING!
          playTone(180, { type: 'sine', duration: 0.24, gain: 0.18, endFreq: 520 });
          playTone(320, { type: 'triangle', duration: 0.18, gain: 0.1, endFreq: 680, delay: 0.04 });
          break;
        }
        case 'comet_whoosh': {
          const base = PENTATONIC[(ev.combo || 1) % PENTATONIC.length] * 1.25;
          playTone(base * 0.75, { type: 'triangle', duration: 0.2, gain: 0.14, endFreq: base * 2.2 });
          playTone(base * 1.5, { type: 'sine', duration: 0.16, gain: 0.09, delay: 0.05 });
          break;
        }
        case 'supernova_blast': {
          const pitchLift = 1 + (ev.depth || 0) * 0.18;
          playTone(150 * pitchLift, { type: 'sine', duration: 0.34, gain: 0.18, endFreq: 55 });
          [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
            playTone(f * pitchLift, { type: 'triangle', duration: 0.2, gain: 0.1, delay: idx * 0.035 });
          });
          break;
        }
        case 'helper_join': {
          [523.25, 659.25, 880.0, 1046.5].forEach((f, idx) => {
            playTone(f, { type: 'sine', duration: 0.14, gain: 0.12, endFreq: f * 1.08, delay: idx * 0.05 });
          });
          break;
        }
        case 'boss_appear': {
          [196.0, 246.94, 293.66, 392.0].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.25, gain: 0.12, delay: idx * 0.07 });
          });
          break;
        }
        case 'boss_defeat': {
          [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.28, gain: 0.14, delay: idx * 0.065 });
          });
          break;
        }
        case 'clam_boop': {
          const pitch = 330 + (3 - (ev.remaining || 0)) * 125;
          playTone(pitch, { type: 'triangle', duration: 0.13, gain: 0.16, endFreq: pitch * 1.38 });
          break;
        }
        case 'clam_burst': {
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.2, gain: 0.13, delay: idx * 0.045 });
          });
          break;
        }
        case 'heal': {
          playTone(523.25, { type: 'sine', duration: 0.15, gain: 0.14 });
          playTone(783.99, { type: 'sine', duration: 0.24, gain: 0.14, delay: 0.08 });
          break;
        }
        case 'minigame_start': {
          // Exciting carnival/arcade fanfare entrance!
          [392, 493.88, 587.33, 783.99, 987.77, 1174.66].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.24, gain: 0.14, delay: idx * 0.045 });
          });
          playTone(196, { type: 'sine', duration: 0.35, gain: 0.15, endFreq: 392 });
          break;
        }
        case 'minigame_end': {
          // Big celebratory reward shower fanfare!
          [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.28, gain: 0.14, delay: idx * 0.05 });
          });
          break;
        }
        case 'gimmick_boost': {
          // Roaring turbo speed-strip whoosh & sci-fi warp chime!
          playTone(210, { type: 'sawtooth', duration: 0.24, gain: 0.1, endFreq: 760, filterFreq: 1800 });
          playTone(523.25, { type: 'triangle', duration: 0.18, gain: 0.12, endFreq: 1046.5, delay: 0.04 });
          break;
        }
        case 'gimmick_boing': {
          // Joyful springy cushion / trampoline BOING!
          playTone(165, { type: 'sine', duration: 0.26, gain: 0.18, endFreq: 540 });
          playTone(340, { type: 'triangle', duration: 0.2, gain: 0.12, endFreq: 720, delay: 0.05 });
          break;
        }
        case 'gimmick_current': {
          // Bubbly sparkling water/ocean jet-stream whoosh!
          playTone(320, { type: 'sine', duration: 0.22, gain: 0.14, endFreq: 680 });
          playTone(640, { type: 'sine', duration: 0.16, gain: 0.1, endFreq: 980, delay: 0.06 });
          break;
        }
        case 'gimmick_glide': {
          // Shimmering frosty crystalline ice-glide chime!
          [783.99, 987.77, 1318.5].forEach((f, idx) => {
            playTone(f, { type: 'sine', duration: 0.16, gain: 0.11, delay: idx * 0.035 });
          });
          break;
        }
        case 'gimmick_sizzle': {
          // Playful kitchen sizzle-pop & marimba swirl!
          [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.12, gain: 0.11, endFreq: f * 1.15, delay: idx * 0.032 });
          });
          break;
        }
        case 'gimmick_swirl': {
          // Mesmerizing cosmic gravity swirl chime!
          playTone(220, { type: 'sine', duration: 0.3, gain: 0.14, endFreq: 660 });
          playTone(440, { type: 'triangle', duration: 0.26, gain: 0.1, endFreq: 880, delay: 0.05 });
          break;
        }
        case 'firework_pop': {
          // Sparkling cosmic firework burst!
          playTone(580, { type: 'sine', duration: 0.14, gain: 0.09, endFreq: 180 });
          playTone(1046.5, { type: 'triangle', duration: 0.16, gain: 0.08, endFreq: 1567.98, delay: 0.05 });
          break;
        }
        case 'burp': {
          // Hilarious bubbly cartoon gulp-burp bloop!
          playTone(135, { type: 'sine', duration: 0.14, gain: 0.15, endFreq: 310 });
          playTone(260, { type: 'triangle', duration: 0.1, gain: 0.09, endFreq: 540, delay: 0.07 });
          break;
        }
        case 'fever_start': {
          // Dazzling upbeat rainbow-magnet Fever stinger!
          [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.22, gain: 0.13, delay: idx * 0.042 });
          });
          break;
        }
        case 'disco_party': {
          // Funky upbeat synth-boogie disco chord stinger!
          [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.2, gain: 0.13, delay: idx * 0.045 });
          });
          playTone(196, { type: 'sine', duration: 0.28, gain: 0.15, endFreq: 392 });
          break;
        }
        case 'mystery_pop': {
          // Comical Jack-in-the-Box BOING + TA-DA!
          playTone(170, { type: 'sine', duration: 0.22, gain: 0.17, endFreq: 560 });
          [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.18, gain: 0.13, delay: 0.12 + idx * 0.05 });
          });
          break;
        }
        case 'duck_squeak': {
          // Hilarious squeaky rubber-ducky pop!
          const lift = 1 + Math.min(0.4, (ev.combo || 1) * 0.04);
          playTone(720 * lift, { type: 'sine', duration: 0.09, gain: 0.14, endFreq: 1180 * lift });
          playTone(980 * lift, { type: 'triangle', duration: 0.07, gain: 0.09, endFreq: 640 * lift, delay: 0.06 });
          break;
        }
        case 'evolve': {
          // Cinematic orchestral bass swell + shimmering cosmic chord cascade!
          playTone(130.81, { type: 'sine', duration: 0.85, gain: 0.2, endFreq: 196 });
          playTone(196.0, { type: 'triangle', duration: 0.75, gain: 0.12, endFreq: 261.63, delay: 0.08, filterFreq: 1200 });
          const chord = ev.isRealmChange
            ? [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
            : [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
          chord.forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.36, gain: 0.12, delay: idx * 0.048 });
          });
          break;
        }
        case 'victory': {
          // Grand Stage 56/56 Multiverse Victory Fanfare!
          playTone(130.81, { type: 'sine', duration: 1.1, gain: 0.2, endFreq: 196 });
          const fanfare = [392, 523.25, 659.25, 783.99, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
          fanfare.forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.38, gain: 0.15, delay: idx * 0.082 });
          });
          break;
        }
        case 'start': {
          playTone(329.63, { type: 'sine', duration: 0.12, gain: 0.14 });
          playTone(523.25, { type: 'triangle', duration: 0.22, gain: 0.14, delay: 0.07 });
          break;
        }
        default:
          break;
      }
    }
  }

  function applyMuteGain() {
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.9, ctx.currentTime, 0.02);
    }
  }

  return {
    unlock,
    updateMusic,
    handleEvents,
    isMuted: () => muted,
    setMuted: (val) => {
      muted = Boolean(val);
      applyMuteGain();
    },
    toggleMute: () => {
      muted = !muted;
      if (!muted) unlock();
      applyMuteGain();
      return muted;
    },
  };
}
