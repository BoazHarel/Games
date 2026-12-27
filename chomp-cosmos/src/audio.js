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

export const REALM_SFX_PROFILES = {
  micro:      { id: 'micro',      label: 'squishy micro bloop' },
  reef:       { id: 'reef',       label: 'reef bubble pop' },
  livingroom: { id: 'livingroom', label: 'vacuum whir-gulp' },
  ice:        { id: 'ice',        label: 'hockey slapshot clack' },
  wheels:     { id: 'wheels',     label: 'truck honk-vroom' },
  kitchen:    { id: 'kitchen',    label: 'kitchen crunch-sizzle' },
  world:      { id: 'world',      label: 'world map chime' },
  sky:        { id: 'sky',        label: 'sky whoosh' },
  cosmos:     { id: 'cosmos',     label: 'cosmic bass-twinkle' },
  multiverse: { id: 'multiverse', label: 'multiverse reality-boing' },
};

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
  let noiseBuffer = null;
  let muted = false;
  let unlocked = false;
  let musicAccum = 0;
  let stepIndex = 0;

  function ensureNoiseBuffer(ac) {
    if (noiseBuffer) return noiseBuffer;
    const len = Math.floor(ac.sampleRate * 0.45);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buf;
    return noiseBuffer;
  }

  function playNoise({
    duration = 0.12,
    gain = 0.12,
    filterType = 'bandpass',
    filterFreq = 1200,
    endFilterFreq = null,
    Q = 1.6,
    delay = 0,
    bus = 'sfx',
  } = {}) {
    if (muted) return;
    const ac = ensureContext();
    if (!ac || !masterGain) return;
    const now = ac.currentTime + delay;
    const src = ac.createBufferSource();
    src.buffer = ensureNoiseBuffer(ac);

    const filter = ac.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(40, filterFreq), now);
    if (endFilterFreq != null) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFilterFreq), now + duration);
    }
    filter.Q.setValueAtTime(Q, now);

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + Math.min(0.015, duration * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const targetBus = bus === 'music' ? musicGain : sfxGain;
    src.connect(filter);
    filter.connect(g);
    g.connect(targetBus);
    src.start(now);
    src.stop(now + duration + 0.03);
  }

  function resolveRealmId(ev) {
    if (ev && ev.realmId && REALM_SFX_PROFILES[ev.realmId]) return ev.realmId;
    if (ev && ev.stageIndex != null && STAGES[ev.stageIndex]) return STAGES[ev.stageIndex].realmId;
    return 'reef';
  }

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

  function playRealmEatSfx(realmId, ev) {
    const noteIdx = Math.min(PENTATONIC.length - 1, (ev.combo || 1) - 1);
    const base = PENTATONIC[noteIdx] * (ev.stageIndex >= 40 ? 1.1 : 1.0);

    switch (realmId) {
      case 'micro':
        // Squishy bubbly micro BLOOP-SQUELCH!
        playTone(base * 0.58, { type: 'sine', duration: 0.12, gain: 0.18, endFreq: base * 1.95 });
        playTone(base * 1.15, { type: 'sine', duration: 0.09, gain: 0.1, endFreq: base * 0.72, delay: 0.045 });
        break;
      case 'reef':
        // Crisp underwater BUBBLE-POP + sunny marimba plip!
        playTone(base * 0.68, { type: 'sine', duration: 0.08, gain: 0.17, endFreq: base * 2.1 });
        playTone(base * 1.5, { type: 'triangle', duration: 0.11, gain: 0.1, delay: 0.03 });
        break;
      case 'livingroom':
        // Silly Robot-Vacuum WHIR-GULP!
        playNoise({ duration: 0.11, gain: 0.1, filterType: 'bandpass', filterFreq: 520, endFilterFreq: 1850, Q: 3.2 });
        playTone(170, { type: 'sawtooth', duration: 0.12, gain: 0.08, endFreq: 420, filterFreq: 1100 });
        playTone(base * 0.7, { type: 'sine', duration: 0.09, gain: 0.15, endFreq: base * 1.6, delay: 0.045 });
        break;
      case 'ice':
        // Crisp Hockey SLAPSHOT CLACK + frosty crystal chime!
        playNoise({ duration: 0.048, gain: 0.16, filterType: 'bandpass', filterFreq: 2100, Q: 2.2 });
        playTone(base * 1.8, { type: 'sine', duration: 0.13, gain: 0.11, delay: 0.02 });
        playTone(base * 2.4, { type: 'triangle', duration: 0.11, gain: 0.075, delay: 0.045 });
        break;
      case 'wheels':
        // Hilarious Cartoon Truck HONK-VROOM!
        playTone(118, { type: 'sawtooth', duration: 0.12, gain: 0.09, endFreq: 215, filterFreq: 680 });
        playTone(base * 0.85, { type: 'sawtooth', duration: 0.1, gain: 0.07, delay: 0.03, filterFreq: 1500 });
        playTone(base * 1.07, { type: 'square', duration: 0.09, gain: 0.048, delay: 0.03, filterFreq: 1400 });
        break;
      case 'kitchen':
        // Crispy Cartoon CRUNCH + bubbly pan SIZZLE!
        playNoise({ duration: 0.055, gain: 0.16, filterType: 'bandpass', filterFreq: 1550, Q: 1.5 });
        playNoise({ duration: 0.09, gain: 0.09, filterType: 'highpass', filterFreq: 4200, delay: 0.04 });
        playTone(base * 0.9, { type: 'triangle', duration: 0.08, gain: 0.12, endFreq: base * 1.45, delay: 0.02 });
        break;
      case 'world':
        // Cheerful World-Map Xylophone CHIME!
        playTone(base * 1.25, { type: 'triangle', duration: 0.11, gain: 0.14 });
        playTone(base * 1.5, { type: 'sine', duration: 0.14, gain: 0.11, delay: 0.04 });
        playTone(base * 2.0, { type: 'sine', duration: 0.16, gain: 0.08, delay: 0.08 });
        break;
      case 'sky':
        // Breezy Sky WHOOSH + sunny harp sparkle!
        playNoise({ duration: 0.13, gain: 0.09, filterType: 'bandpass', filterFreq: 750, endFilterFreq: 2400, Q: 2.0 });
        playTone(base * 1.0, { type: 'triangle', duration: 0.12, gain: 0.13, endFreq: base * 1.65 });
        playTone(base * 2.0, { type: 'sine', duration: 0.14, gain: 0.08, delay: 0.04 });
        break;
      case 'cosmos':
        // Cosmic BASS-TWINKLE (deep warm sub-thump + celestial shimmer)!
        playTone(92, { type: 'sine', duration: 0.16, gain: 0.18, endFreq: 52 });
        playTone(base * 1.5, { type: 'sine', duration: 0.15, gain: 0.11, delay: 0.025 });
        playTone(base * 2.25, { type: 'triangle', duration: 0.16, gain: 0.09, delay: 0.06 });
        break;
      case 'multiverse':
      default:
        // Wobbly Multiverse REALITY-GULP + prismatic bell!
        playTone(110, { type: 'sine', duration: 0.18, gain: 0.17, endFreq: 65 });
        playTone(base * 0.85, { type: 'triangle', duration: 0.14, gain: 0.11, endFreq: base * 2.1, delay: 0.02 });
        playTone(base * 2.5, { type: 'sine', duration: 0.18, gain: 0.09, delay: 0.055 });
        break;
    }

    if ((ev.combo || 0) >= 3 && (ev.combo || 0) % 3 === 0) {
      playTone(base * 2.0, { type: 'sine', duration: 0.18, gain: 0.09, delay: 0.06 });
    }
  }

  function playRealmDashSfx(realmId) {
    switch (realmId) {
      case 'micro':
        playTone(260, { type: 'sine', duration: 0.19, gain: 0.16, endFreq: 860 });
        playTone(540, { type: 'sine', duration: 0.12, gain: 0.1, endFreq: 1120, delay: 0.04 });
        break;
      case 'livingroom':
        // Turbo Vacuum Zoom!
        playNoise({ duration: 0.24, gain: 0.11, filterType: 'bandpass', filterFreq: 420, endFilterFreq: 2100, Q: 2.5 });
        playTone(165, { type: 'sawtooth', duration: 0.24, gain: 0.09, endFreq: 540, filterFreq: 1300 });
        break;
      case 'ice':
        // Hockey Skate Scrape + Slapshot Zip!
        playNoise({ duration: 0.18, gain: 0.13, filterType: 'highpass', filterFreq: 2600, endFilterFreq: 4800 });
        playTone(620, { type: 'triangle', duration: 0.16, gain: 0.12, endFreq: 1240 });
        break;
      case 'wheels':
        // Monster Truck VROOOM + Cheeky Horn Toot!
        playTone(95, { type: 'sawtooth', duration: 0.26, gain: 0.12, endFreq: 265, filterFreq: 850 });
        playTone(392, { type: 'sawtooth', duration: 0.1, gain: 0.08, delay: 0.08, filterFreq: 1500 });
        playTone(493.88, { type: 'sawtooth', duration: 0.1, gain: 0.075, delay: 0.08, filterFreq: 1500 });
        break;
      case 'kitchen':
        // Sizzling Wok Swoosh!
        playNoise({ duration: 0.22, gain: 0.12, filterType: 'highpass', filterFreq: 3200 });
        playTone(310, { type: 'triangle', duration: 0.18, gain: 0.12, endFreq: 780 });
        break;
      case 'world':
        // Compass Wind Whoosh + Travel Chime!
        playNoise({ duration: 0.22, gain: 0.1, filterType: 'bandpass', filterFreq: 680, endFilterFreq: 1950 });
        playTone(523.25, { type: 'triangle', duration: 0.15, gain: 0.11, endFreq: 783.99, delay: 0.03 });
        break;
      case 'sky':
        // Jet Sky WHOOSH!
        playNoise({ duration: 0.26, gain: 0.13, filterType: 'bandpass', filterFreq: 550, endFilterFreq: 2800, Q: 1.4 });
        playTone(340, { type: 'sine', duration: 0.2, gain: 0.11, endFreq: 980, delay: 0.03 });
        break;
      case 'cosmos':
      case 'multiverse':
        // Sci-fi Warp Bass-Zwoom!
        playTone(115, { type: 'sine', duration: 0.24, gain: 0.16, endFreq: 420 });
        playTone(480, { type: 'triangle', duration: 0.2, gain: 0.11, endFreq: 1320, delay: 0.04 });
        break;
      case 'reef':
      default:
        playTone(190, { type: 'triangle', duration: 0.22, gain: 0.14, endFreq: 490 });
        playTone(340, { type: 'sine', duration: 0.18, gain: 0.09, endFreq: 720, delay: 0.04 });
        break;
    }
  }

  function playRealmBounceSfx(realmId) {
    switch (realmId) {
      case 'micro':
        // Squishy Jelly BOIOIOING!
        playTone(190, { type: 'sine', duration: 0.28, gain: 0.18, endFreq: 620 });
        playTone(440, { type: 'sine', duration: 0.16, gain: 0.11, endFreq: 260, delay: 0.09 });
        break;
      case 'wheels':
        // Bouncy Cartoon Honk-Boing!
        playTone(349.23, { type: 'sawtooth', duration: 0.11, gain: 0.085, filterFreq: 1500 });
        playTone(440.0, { type: 'sawtooth', duration: 0.13, gain: 0.08, delay: 0.11, filterFreq: 1500 });
        playTone(160, { type: 'sine', duration: 0.22, gain: 0.14, endFreq: 460 });
        break;
      case 'ice':
        // Hockey Dasher-Board THWACK-BOING!
        playNoise({ duration: 0.06, gain: 0.16, filterType: 'bandpass', filterFreq: 1650, Q: 2.0 });
        playTone(210, { type: 'triangle', duration: 0.2, gain: 0.14, endFreq: 640, delay: 0.02 });
        break;
      case 'kitchen':
        // Comical Pan BONG-SIZZLE!
        playTone(280, { type: 'triangle', duration: 0.22, gain: 0.15, endFreq: 560 });
        playNoise({ duration: 0.14, gain: 0.1, filterType: 'highpass', filterFreq: 3800, delay: 0.03 });
        break;
      case 'sky':
        // Fluffy Cloud POOF-BOING!
        playNoise({ duration: 0.14, gain: 0.11, filterType: 'lowpass', filterFreq: 1100 });
        playTone(240, { type: 'sine', duration: 0.24, gain: 0.16, endFreq: 720, delay: 0.02 });
        break;
      case 'cosmos':
      case 'multiverse':
        // Cosmic Laser-Harp BWOING!
        playTone(125, { type: 'sine', duration: 0.26, gain: 0.17, endFreq: 580 });
        playTone(587.33, { type: 'triangle', duration: 0.2, gain: 0.11, endFreq: 1174.66, delay: 0.04 });
        break;
      default:
        playTone(165, { type: 'sine', duration: 0.26, gain: 0.18, endFreq: 540 });
        playTone(340, { type: 'triangle', duration: 0.2, gain: 0.12, endFreq: 720, delay: 0.05 });
        break;
    }
  }

  function handleEvents(events) {
    if (muted || !events || events.length === 0) return;
    for (const ev of events) {
      const realmId = resolveRealmId(ev);
      switch (ev.type) {
        case 'eat': {
          playRealmEatSfx(realmId, ev);
          break;
        }
        case 'bubble_pop': {
          const base = PENTATONIC[(ev.combo || 1) % PENTATONIC.length] * 1.3;
          playTone(base * 0.62, { type: 'sine', duration: 0.085, gain: 0.15, endFreq: base * 2.15 });
          break;
        }
        case 'dash': {
          playRealmDashSfx(realmId);
          break;
        }
        case 'high_five': {
          // Joyful Brothers High-Five! Crisp clap + twin harmonizing gold/magenta sparkle chimes!
          playNoise({ duration: 0.065, gain: 0.16, filterType: 'bandpass', filterFreq: 1750, Q: 1.4 });
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.22, gain: 0.13, delay: 0.02 + idx * 0.036 });
          });
          playTone(329.63, { type: 'sine', duration: 0.26, gain: 0.13, endFreq: 659.25, delay: 0.01 });
          if (realmId === 'wheels') {
            // Cheeky twin truck honk on a truck high-five!
            playTone(440, { type: 'sawtooth', duration: 0.1, gain: 0.075, delay: 0.16, filterFreq: 1500 });
            playTone(554.37, { type: 'sawtooth', duration: 0.12, gain: 0.075, delay: 0.16, filterFreq: 1500 });
          }
          break;
        }
        case 'splash': {
          playNoise({ duration: 0.18, gain: 0.11, filterType: 'bandpass', filterFreq: 1300, endFilterFreq: 650 });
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
          playRealmBounceSfx(realmId);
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
          // Realm-flavored roaring speed boost (Wheels honk-vroom vs Cosmos warp chime!)
          if (realmId === 'wheels') {
            playTone(105, { type: 'sawtooth', duration: 0.28, gain: 0.13, endFreq: 310, filterFreq: 1100 });
            playTone(440, { type: 'sawtooth', duration: 0.1, gain: 0.08, delay: 0.05, filterFreq: 1600 });
            playTone(554.37, { type: 'sawtooth', duration: 0.13, gain: 0.08, delay: 0.15, filterFreq: 1600 });
          } else {
            playTone(210, { type: 'sawtooth', duration: 0.24, gain: 0.1, endFreq: 760, filterFreq: 1800 });
            playTone(523.25, { type: 'triangle', duration: 0.18, gain: 0.12, endFreq: 1046.5, delay: 0.04 });
          }
          break;
        }
        case 'gimmick_boing': {
          playRealmBounceSfx(realmId);
          break;
        }
        case 'gimmick_current': {
          // Bubbly sparkling water/ocean jet-stream whoosh + travel chime!
          playNoise({ duration: 0.2, gain: 0.09, filterType: 'bandpass', filterFreq: 850, endFilterFreq: 2100 });
          playTone(320, { type: 'sine', duration: 0.22, gain: 0.14, endFreq: 680 });
          playTone(640, { type: 'sine', duration: 0.16, gain: 0.1, endFreq: 980, delay: 0.06 });
          break;
        }
        case 'gimmick_glide': {
          // Shimmering frosty crystalline ice-glide scrape + chime!
          playNoise({ duration: 0.15, gain: 0.1, filterType: 'highpass', filterFreq: 3000 });
          [783.99, 987.77, 1318.5].forEach((f, idx) => {
            playTone(f, { type: 'sine', duration: 0.16, gain: 0.11, delay: idx * 0.035 });
          });
          break;
        }
        case 'gimmick_sizzle': {
          // Playful kitchen sizzle-pop & marimba swirl!
          playNoise({ duration: 0.18, gain: 0.11, filterType: 'highpass', filterFreq: 3800 });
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
        case 'mega_chomp_start': {
          // Giant elastic GROW fanfare!
          playTone(110, { type: 'sawtooth', duration: 0.32, gain: 0.14, endFreq: 440, filterFreq: 1400 });
          [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.24, gain: 0.13, delay: idx * 0.042 });
          });
          break;
        }
        case 'mega_chomp_burp': {
          // Comical deep GIANT chomp + bubbly burp!
          playTone(88, { type: 'sine', duration: 0.22, gain: 0.2, endFreq: 255 });
          playTone(195, { type: 'triangle', duration: 0.16, gain: 0.12, endFreq: 460, delay: 0.08 });
          playTone(540, { type: 'sine', duration: 0.09, gain: 0.1, endFreq: 980, delay: 0.14 });
          break;
        }
        case 'icecream_jingle': {
          // Cheerful music-box Ice Cream Truck melody!
          const jingle = [523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33];
          const note = jingle[(ev.step || 0) % jingle.length];
          playTone(note, { type: 'triangle', duration: 0.22, gain: 0.11 });
          playTone(note * 2, { type: 'sine', duration: 0.14, gain: 0.045, delay: 0.02 });
          break;
        }
        case 'pepper_sneeze': {
          // Giant cartoon AH-CHOO! sneeze burst!
          playTone(320, { type: 'sine', duration: 0.12, gain: 0.12, endFreq: 680 });
          playNoise({ duration: 0.26, gain: 0.19, filterType: 'bandpass', filterFreq: 2600, endFilterFreq: 650, delay: 0.1 });
          playTone(580, { type: 'triangle', duration: 0.22, gain: 0.14, endFreq: 180, delay: 0.1 });
          break;
        }
        case 'pinata_bonk': {
          // Festive wooden bonk + sparkly chime!
          const pitch = 360 + (3 - (ev.remaining || 1)) * 130;
          playTone(pitch, { type: 'triangle', duration: 0.14, gain: 0.16, endFreq: pitch * 1.45 });
          playTone(pitch * 2, { type: 'sine', duration: 0.1, gain: 0.08, delay: 0.04 });
          break;
        }
        case 'pinata_burst': {
          // Huge star-candy piñata explosion fanfare!
          playNoise({ duration: 0.18, gain: 0.14, filterType: 'highpass', filterFreq: 1800 });
          [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.25, gain: 0.13, delay: idx * 0.042 });
          });
          break;
        }
        case 'encounter_start': {
          [440, 587.33, 783.99, 1046.5].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.18, gain: 0.11, delay: idx * 0.05 });
          });
          break;
        }
        case 'encounter_treat': {
          const noteIdx = Math.min(PENTATONIC.length - 1, (ev.combo || 1) - 1);
          const f = PENTATONIC[noteIdx] * 1.2;
          playTone(f, { type: 'triangle', duration: 0.14, gain: 0.14, endFreq: f * 1.25 });
          playTone(f * 1.5, { type: 'sine', duration: 0.1, gain: 0.09, delay: 0.04 });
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
          // Cinematic orchestral bass swell + shimmering cosmic chord cascade + cheeky realm signature tail!
          playTone(130.81, { type: 'sine', duration: 0.85, gain: 0.2, endFreq: 196 });
          playTone(196.0, { type: 'triangle', duration: 0.75, gain: 0.12, endFreq: 261.63, delay: 0.08, filterFreq: 1200 });
          const chord = ev.isRealmChange
            ? [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
            : [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
          chord.forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.36, gain: 0.12, delay: idx * 0.048 });
          });
          if (realmId === 'wheels') {
            playTone(392, { type: 'sawtooth', duration: 0.12, gain: 0.085, delay: 0.36, filterFreq: 1600 });
            playTone(523.25, { type: 'sawtooth', duration: 0.16, gain: 0.09, delay: 0.48, filterFreq: 1600 });
          } else if (realmId === 'ice') {
            playNoise({ duration: 0.06, gain: 0.12, filterType: 'bandpass', filterFreq: 2200, delay: 0.34 });
          } else if (realmId === 'kitchen') {
            playNoise({ duration: 0.16, gain: 0.1, filterType: 'highpass', filterFreq: 4000, delay: 0.34 });
          } else if (realmId === 'sky') {
            playNoise({ duration: 0.24, gain: 0.1, filterType: 'bandpass', filterFreq: 750, endFilterFreq: 2500, delay: 0.3 });
          }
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
