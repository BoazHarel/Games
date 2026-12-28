/**
 * Chomp Cosmos v9 — Adaptive 10-Realm Procedural Web Audio Music & SFX Engine
 *
 * Pure Web Audio API (zero external files, zero CDNs).
 * Audio unlocks strictly after a user gesture, respects master mute and music-note toggle cleanly,
 * smoothly cross-fades across all 10 unique realm melody loops, and gently ducks background music
 * during big SFX, boss fanfares, and celebrations.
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

// 10 distinct, gentle, cheerful, catchy procedural Web Audio realm themes!
export const REALM_MUSIC_THEMES = {
  micro: {
    id: 'micro',
    label: 'Bouncy Dewdrop Toybox Chime',
    groove: 'toybox',
    stepSec: 0.22,
    melody: [659.25, 0, 783.99, 1046.5, 880.0, 783.99, 659.25, 0, 587.33, 659.25, 783.99, 0, 1046.5, 880.0, 783.99, 0],
    bass:   [261.63, 0, 196.0, 0, 220.0, 0, 196.0, 0, 174.61, 0, 196.0, 0, 261.63, 0, 196.0, 0],
    arp:    [523.25, 659.25, 783.99, 1046.5],
    leadType: 'sine',
    bassType: 'sine',
    leadGain: 0.046,
    overtoneRatio: 2.0,
    overtoneGain: 0.014,
    filterFreq: 3000,
    padFreqs: [261.63, 329.63, 392.0],
  },
  reef: {
    id: 'reef',
    label: 'Bubbly Coral Marimba',
    groove: 'marimba',
    stepSec: 0.24,
    melody: [523.25, 0, 659.25, 587.33, 783.99, 0, 659.25, 523.25, 587.33, 659.25, 783.99, 0, 880.0, 783.99, 659.25, 0],
    bass:   [130.81, 0, 0, 196.0, 174.61, 0, 0, 196.0, 146.83, 0, 0, 196.0, 130.81, 0, 164.81, 0],
    arp:    [261.63, 329.63, 392.0, 523.25],
    leadType: 'triangle',
    bassType: 'sine',
    leadGain: 0.05,
    overtoneRatio: 3.0,
    overtoneGain: 0.008,
    filterFreq: 2100,
    padFreqs: [261.63, 329.63, 392.0],
  },
  livingroom: {
    id: 'livingroom',
    label: 'Bouncy Living Room Toybox Chime',
    groove: 'toybox',
    stepSec: 0.20,
    melody: [523.25, 659.25, 783.99, 659.25, 880.0, 0, 783.99, 659.25, 587.33, 698.46, 587.33, 523.25, 783.99, 880.0, 1046.5, 0],
    bass:   [130.81, 0, 196.0, 0, 174.61, 0, 196.0, 0, 146.83, 0, 196.0, 0, 130.81, 0, 196.0, 0],
    arp:    [329.63, 392.0, 523.25, 659.25],
    leadType: 'triangle',
    bassType: 'triangle',
    leadGain: 0.044,
    overtoneRatio: 2.0,
    overtoneGain: 0.012,
    filterFreq: 2600,
    padFreqs: [261.63, 329.63, 440.0],
  },
  ice: {
    id: 'ice',
    label: 'Upbeat Hockey Rink Organ',
    groove: 'organ',
    stepSec: 0.21,
    melody: [523.25, 659.25, 783.99, 1046.5, 0, 783.99, 1046.5, 0, 880.0, 783.99, 659.25, 587.33, 659.25, 783.99, 1046.5, 0],
    bass:   [130.81, 0, 196.0, 0, 164.81, 0, 196.0, 0, 174.61, 0, 196.0, 0, 130.81, 0, 196.0, 0],
    arp:    [392.0, 523.25, 659.25, 783.99],
    leadType: 'sawtooth',
    bassType: 'triangle',
    leadGain: 0.025,
    overtoneRatio: 2.0,
    overtoneGain: 0.012,
    filterFreq: 1650,
    padFreqs: [261.63, 329.63, 392.0, 523.25],
  },
  wheels: {
    id: 'wheels',
    label: 'Groovy Monster-Truck Bass & Funk',
    groove: 'funk',
    stepSec: 0.19,
    melody: [392.0, 0, 440.0, 523.25, 0, 587.33, 659.25, 587.33, 523.25, 0, 440.0, 392.0, 523.25, 659.25, 783.99, 0],
    bass:   [98.0, 0, 98.0, 110.0, 130.81, 0, 146.83, 0, 130.81, 0, 110.0, 98.0, 130.81, 0, 146.83, 196.0],
    arp:    [261.63, 329.63, 392.0, 466.16],
    leadType: 'sawtooth',
    bassType: 'sawtooth',
    leadGain: 0.024,
    overtoneRatio: 1.5,
    overtoneGain: 0.008,
    filterFreq: 1500,
    padFreqs: [196.0, 246.94, 293.66],
  },
  kitchen: {
    id: 'kitchen',
    label: 'Playful Kitchen Xylophone',
    groove: 'xylophone',
    stepSec: 0.195,
    melody: [659.25, 783.99, 659.25, 523.25, 698.46, 880.0, 783.99, 0, 659.25, 587.33, 523.25, 587.33, 659.25, 783.99, 523.25, 0],
    bass:   [174.61, 0, 261.63, 0, 196.0, 0, 261.63, 0, 146.83, 0, 220.0, 0, 196.0, 0, 130.81, 0],
    arp:    [523.25, 659.25, 783.99, 880.0],
    leadType: 'sine',
    bassType: 'triangle',
    leadGain: 0.048,
    overtoneRatio: 3.0,
    overtoneGain: 0.015,
    filterFreq: 3400,
    padFreqs: [261.63, 349.23, 440.0],
  },
  world: {
    id: 'world',
    label: 'Globetrotting Marimba & Travel Chimes',
    groove: 'travel',
    stepSec: 0.22,
    melody: [587.33, 0, 739.99, 880.0, 987.77, 880.0, 739.99, 587.33, 659.25, 739.99, 880.0, 0, 1174.66, 987.77, 880.0, 0],
    bass:   [146.83, 0, 220.0, 0, 196.0, 0, 220.0, 0, 164.81, 0, 220.0, 0, 146.83, 0, 220.0, 0],
    arp:    [293.66, 369.99, 440.0, 587.33],
    leadType: 'triangle',
    bassType: 'sine',
    leadGain: 0.048,
    overtoneRatio: 2.0,
    overtoneGain: 0.011,
    filterFreq: 2500,
    padFreqs: [293.66, 369.99, 440.0],
  },
  sky: {
    id: 'sky',
    label: 'Breezy Cloud-Kingdom Flute-Synth',
    groove: 'flute',
    stepSec: 0.25,
    melody: [659.25, 739.99, 880.0, 0, 987.77, 0, 880.0, 739.99, 659.25, 0, 783.99, 880.0, 1174.66, 0, 987.77, 880.0],
    bass:   [164.81, 0, 0, 246.94, 196.0, 0, 0, 246.94, 146.83, 0, 0, 220.0, 164.81, 0, 246.94, 0],
    arp:    [329.63, 440.0, 493.88, 659.25],
    leadType: 'sine',
    bassType: 'sine',
    leadGain: 0.046,
    overtoneRatio: 2.0,
    overtoneGain: 0.007,
    filterFreq: 2200,
    padFreqs: [329.63, 415.3, 493.88],
  },
  cosmos: {
    id: 'cosmos',
    label: 'Dreamy Star-Ocean Cosmic Bells',
    groove: 'bells',
    stepSec: 0.26,
    melody: [523.25, 0, 659.25, 783.99, 987.77, 0, 880.0, 783.99, 698.46, 0, 783.99, 987.77, 1046.5, 0, 880.0, 783.99],
    bass:   [130.81, 0, 0, 196.0, 174.61, 0, 0, 196.0, 146.83, 0, 0, 220.0, 130.81, 0, 196.0, 0],
    arp:    [261.63, 392.0, 493.88, 659.25],
    leadType: 'sine',
    bassType: 'sine',
    leadGain: 0.044,
    overtoneRatio: 1.5,
    overtoneGain: 0.015,
    filterFreq: 2400,
    padFreqs: [261.63, 392.0, 493.88],
  },
  multiverse: {
    id: 'multiverse',
    label: 'Radiant Multiverse Celestial Bells',
    groove: 'prismatic',
    stepSec: 0.23,
    melody: [587.33, 0, 880.0, 987.77, 1174.66, 0, 1318.51, 1174.66, 987.77, 0, 880.0, 1174.66, 1318.51, 0, 1567.98, 1174.66],
    bass:   [146.83, 0, 220.0, 0, 174.61, 0, 261.63, 0, 196.0, 0, 293.66, 0, 146.83, 0, 220.0, 0],
    arp:    [293.66, 440.0, 587.33, 880.0],
    leadType: 'triangle',
    bassType: 'sine',
    leadGain: 0.042,
    overtoneRatio: 2.0,
    overtoneGain: 0.016,
    filterFreq: 2800,
    padFreqs: [293.66, 440.0, 554.37, 659.25],
  },
};

function getThemeKey(stageIndex) {
  const st = STAGES[stageIndex];
  const key = st?.musicTheme || st?.realmId || 'reef';
  return REALM_MUSIC_THEMES[key] ? key : 'reef';
}

export function createAudioEngine({ initialMusicMuted = false } = {}) {
  let ctx = null;
  let masterGain = null;
  let musicGain = null;
  let musicDuckGain = null;
  let musicMuteGain = null;
  let sfxGain = null;
  let noiseBuffer = null;
  let muted = false;
  let musicMuted = Boolean(initialMusicMuted);
  let unlocked = false;
  let musicAccum = 0;
  let stepIndex = 0;

  // Smooth cross-fade state across all 10 realm themes
  let activeRealmId = 'reef';
  let prevRealmId = null;
  let crossfade = 1.0; // 0 -> 1 over CROSSFADE_SEC
  const CROSSFADE_SEC = 1.1;

  // Gentle music volume ducking during big SFX / fanfares / celebrations
  let duckLevel = 1.0;
  let duckTarget = 1.0;
  let duckHoldTimer = 0;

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
    if (bus === 'music' && musicMuted) return;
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

          musicMuteGain = ctx.createGain();
          musicMuteGain.gain.value = musicMuted ? 0.0001 : 1.0;
          musicMuteGain.connect(masterGain);

          musicDuckGain = ctx.createGain();
          musicDuckGain.gain.value = duckLevel;
          musicDuckGain.connect(musicMuteGain);

          musicGain = ctx.createGain();
          musicGain.gain.value = 0.62;
          musicGain.connect(musicDuckGain);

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

  function triggerMusicDuck(target = 0.36, holdSec = 0.7) {
    duckTarget = Math.min(duckTarget, target);
    duckHoldTimer = Math.max(duckHoldTimer, holdSec);
    duckLevel = Math.min(duckLevel, Math.max(0.2, target));
    if (musicDuckGain && ctx) {
      musicDuckGain.gain.setTargetAtTime(duckLevel, ctx.currentTime, 0.04);
    }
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
    if (bus === 'music' && musicMuted) return;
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

  function playThemeStep(theme, idx, stepDur, volScale, state) {
    if (!theme || volScale <= 0.015) return;
    const inMiniGame = Boolean(state.activeEvent) || (state.feverTimer || 0) > 0;
    const isVictory = state.phase === 'victory';
    const melNote = theme.melody[idx];
    const bassNote = theme.bass[idx];
    const pitchMult = isVictory ? 1.25 : inMiniGame ? 1.122 : 1.0;

    // Gentle cheerful melodic lead with realm-specific harmonic overtone color
    if (melNote > 0) {
      const leadFreq = melNote * pitchMult;
      const leadVol = (inMiniGame ? Math.max(0.044, theme.leadGain * 1.15) : theme.leadGain) * volScale;
      playTone(leadFreq, {
        type: inMiniGame ? 'triangle' : theme.leadType,
        duration: theme.groove === 'xylophone' || theme.groove === 'marimba' ? stepDur * 0.86 : stepDur * 1.16,
        gain: leadVol,
        bus: 'music',
        filterFreq: inMiniGame ? 3200 : (theme.filterFreq || 2400),
      });
      if (theme.overtoneRatio && theme.overtoneGain) {
        playTone(leadFreq * theme.overtoneRatio, {
          type: 'sine',
          duration: stepDur * 0.72,
          gain: theme.overtoneGain * volScale,
          bus: 'music',
          filterFreq: 3600,
        });
      }
    }

    // Realm-flavored rhythmic pulse (funk groove in Wheels, rink chime in Ice, party pulse in Mini-Games!)
    if ((inMiniGame || theme.groove === 'funk') && (idx % 2 === 0)) {
      playTone(idx % 4 === 0 ? 112 : 520, {
        type: idx % 4 === 0 ? 'sine' : 'triangle',
        duration: 0.055,
        gain: (idx % 4 === 0 ? 0.052 : 0.02) * volScale,
        endFreq: idx % 4 === 0 ? 48 : 820,
        bus: 'music',
      });
    } else if (theme.groove === 'organ' && (idx % 4 === 2)) {
      // Classic upbeat hockey rink offbeat organ chord stab
      for (const f of theme.padFreqs.slice(0, 3)) {
        playTone(f * 1.0, {
          type: 'triangle',
          duration: stepDur * 0.7,
          gain: 0.016 * volScale,
          bus: 'music',
          filterFreq: 1800,
        });
      }
    }

    // Warm foundational bass
    if (bassNote > 0) {
      playTone(bassNote, {
        type: theme.bassType,
        duration: theme.groove === 'funk' ? stepDur * 0.95 : stepDur * 1.75,
        gain: (theme.groove === 'funk' ? 0.042 : 0.05) * volScale,
        bus: 'music',
        filterFreq: theme.groove === 'funk' ? 680 : 520,
      });
    }

    // Sparkling background arpeggio shimmer
    if (idx % 2 === 0 || inMiniGame) {
      const arpFreq = theme.arp[stepIndex % theme.arp.length] * (inMiniGame ? 2.0 : 1.0);
      playTone(arpFreq, {
        type: 'sine',
        duration: stepDur * 0.72,
        gain: (inMiniGame ? 0.025 : 0.018) * volScale,
        bus: 'music',
      });
    }

    // Lush atmospheric pad swell every 8 beats
    if (idx === 0 || idx === 8) {
      const padVol = (theme.groove === 'bells' || theme.groove === 'prismatic' || theme.groove === 'flute' ? 0.02 : 0.013) * volScale;
      for (const f of theme.padFreqs) {
        playTone(f, {
          type: 'sine',
          duration: stepDur * 6.4,
          gain: padVol,
          bus: 'music',
          filterFreq: 1050,
        });
      }
    }
  }

  function updateMusic(state, dt) {
    if (!state) return;

    // 1. Track realm theme transitions & smooth cross-fade progress (works cleanly even in Node tests!)
    const targetRealmId = getThemeKey(state.stageIndex);
    if (targetRealmId !== activeRealmId) {
      prevRealmId = activeRealmId;
      activeRealmId = targetRealmId;
      crossfade = 0;
    }
    if (crossfade < 1) {
      crossfade = Math.min(1, crossfade + dt / CROSSFADE_SEC);
      if (crossfade >= 1) prevRealmId = null;
    }

    // 2. Smoothly recover gentle SFX/fanfare volume ducking
    if (duckHoldTimer > 0) {
      duckHoldTimer = Math.max(0, duckHoldTimer - dt);
    } else if (duckLevel < 1.0) {
      duckTarget = 1.0;
      duckLevel = Math.min(1.0, duckLevel + dt * 1.15);
      if (musicDuckGain && ctx) {
        musicDuckGain.gain.setTargetAtTime(duckLevel, ctx.currentTime, 0.08);
      }
    }

    if (muted || musicMuted || !unlocked || state.phase === 'gameover') return;
    const ac = ensureContext();
    if (!ac || ac.state !== 'running') return;

    const theme = REALM_MUSIC_THEMES[activeRealmId] || REALM_MUSIC_THEMES.reef;
    const prevTheme = prevRealmId ? REALM_MUSIC_THEMES[prevRealmId] : null;
    const inMiniGame = Boolean(state.activeEvent) || (state.feverTimer || 0) > 0;
    const isVictory = state.phase === 'victory';
    const stepDur = theme.stepSec * (
      isVictory ? 0.88 :
      state.feverTimer > 0 ? 0.76 :
      inMiniGame ? 0.8 :
      state.phase === 'title' ? 1.15 : 1.0
    );
    const baseVol = state.phase === 'title' ? 0.5 : 1.0;

    musicAccum += dt;
    if (musicAccum < stepDur) return;
    musicAccum -= stepDur;

    const idx = stepIndex % 16;
    // Equal-power smooth cross-fade between previous realm theme and newly entered realm theme!
    const inWeight = Math.sin(crossfade * Math.PI * 0.5);
    const outWeight = Math.cos(crossfade * Math.PI * 0.5);

    playThemeStep(theme, idx, stepDur, baseVol * inWeight, state);
    if (prevTheme && outWeight > 0.05) {
      playThemeStep(prevTheme, idx, stepDur, baseVol * outWeight * 0.85, state);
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
    if (!events || events.length === 0) return;
    // Gently duck background music on big SFX, fanfares & celebrations (even if audio context is headless)
    for (const ev of events) {
      if (ev.type === 'victory' || ev.type === 'boss_defeat' || ev.type === 'evolve') {
        triggerMusicDuck(0.26, 1.15);
      } else if (
        ev.type === 'boss_appear' ||
        ev.type === 'minigame_start' ||
        ev.type === 'minigame_end' ||
        ev.type === 'mega_chomp_start' ||
        ev.type === 'pinata_burst' ||
        ev.type === 'high_five' ||
        ev.type === 'sibling_sparkle_burst' ||
        ev.type === 'car_wash_splash' ||
        ev.type === 'disco_party' ||
        ev.type === 'mystery_pop' ||
        ev.type === 'pepper_sneeze' ||
        ev.type === 'clam_burst' ||
        ev.type === 'fever_start'
      ) {
        triggerMusicDuck(0.42, 0.72);
      }
    }
    if (muted) return;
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
        case 'chill_boing': {
          // Hilarious bouncy cartoon spring "B-O-O-O-I-N-G!" + rainbow sparkle chimes!
          playTone(155, { type: 'sine', duration: 0.14, gain: 0.18, endFreq: 540 });
          playTone(540, { type: 'sine', duration: 0.11, gain: 0.15, endFreq: 250, delay: 0.11 });
          playTone(250, { type: 'sine', duration: 0.14, gain: 0.14, endFreq: 690, delay: 0.2 });
          [587.33, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.15, gain: 0.095, delay: 0.05 + idx * 0.04 });
          });
          break;
        }
        case 'pet_nibble': {
          // Cute tiny sparkly pet nibble chirp!
          playTone(760, { type: 'sine', duration: 0.07, gain: 0.11, endFreq: 1240 });
          playTone(1046.5, { type: 'triangle', duration: 0.09, gain: 0.085, endFreq: 1396.9, delay: 0.04 });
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
        case 'boss_windup': {
          // Playful cartoon wiggle-whistle telegraph so a 3-year-old hears & sees the boss winding up!
          playTone(280, { type: 'sine', duration: 0.22, gain: 0.12, endFreq: 520 });
          playTone(520, { type: 'triangle', duration: 0.18, gain: 0.11, endFreq: 740, delay: 0.16 });
          break;
        }
        case 'boss_bonk': {
          // Silly cartoon boing-bonk sound when a boss is bonked!
          playTone(420, { type: 'sine', duration: 0.14, gain: 0.15, endFreq: 190 });
          playTone(220, { type: 'triangle', duration: 0.16, gain: 0.13, endFreq: 660, delay: 0.06 });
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
        case 'treasure_pop': {
          // Joyful treasure chest lid-pop / surprise egg crack + sparkling rainbow arpeggio!
          playNoise({ duration: 0.075, gain: 0.14, filterType: 'bandpass', filterFreq: 1900, Q: 1.8 });
          playTone(260, { type: 'sine', duration: 0.12, gain: 0.15, endFreq: 740 });
          [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.22, gain: 0.12, delay: 0.03 + idx * 0.04 });
          });
          break;
        }
        case 'treasure_snack': {
          // Crisp sparkly candy-crunch chime!
          const pitch = PENTATONIC[(ev.combo || 1) % PENTATONIC.length] * 1.15;
          playTone(pitch, { type: 'triangle', duration: 0.11, gain: 0.12, endFreq: pitch * 1.25 });
          playTone(pitch * 1.5, { type: 'sine', duration: 0.09, gain: 0.08, delay: 0.03 });
          break;
        }
        case 'treasure_unlock': {
          // Magical treasure discovery fanfare when a sticker or silly dress-up unlocks!
          triggerMusicDuck(0.38, 0.9);
          [587.33, 739.99, 880.0, 1174.66, 1479.98].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.26, gain: 0.14, delay: idx * 0.055 });
          });
          break;
        }
        case 'wheel_peg': {
          // Crisp, tactile wooden-peg click as each Prize Wheel slice crosses the top flapper!
          const speedBoost = 1 + Math.min(0.38, (ev.speed || 0.5) * 0.35);
          playNoise({
            duration: 0.024,
            gain: 0.14,
            filterType: 'bandpass',
            filterFreq: 1850 * speedBoost,
            Q: 3.4,
          });
          playTone(620 * speedBoost, {
            type: 'triangle',
            duration: 0.038,
            gain: 0.16,
            endFreq: 290 * speedBoost,
          });
          break;
        }
        case 'wheel_win': {
          // Joyful carnival prize wheel jackpot fanfare!
          triggerMusicDuck(0.32, 1.15);
          playNoise({ duration: 0.11, gain: 0.12, filterType: 'highpass', filterFreq: 2400 });
          [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.28, gain: 0.14, delay: idx * 0.052 });
          });
          playTone(261.63, { type: 'sine', duration: 0.45, gain: 0.16, endFreq: 523.25 });
          break;
        }
        case 'portal_warp': {
          // Swirling rainbow-cosmic Tap-to-Warp Journey Map portal whoosh + sparkling chime!
          triggerMusicDuck(0.42, 0.75);
          playNoise({ duration: 0.28, gain: 0.12, filterType: 'bandpass', filterFreq: 520, endFilterFreq: 2800, Q: 2.2 });
          playTone(220, { type: 'sine', duration: 0.32, gain: 0.16, endFreq: 880 });
          [523.25, 659.25, 880.0, 1174.66, 1567.98].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.22, gain: 0.11, delay: 0.04 + idx * 0.045 });
          });
          break;
        }
        case 'team_wave': {
          // Cheerful 2-Player Co-op Rainbow Team Magnet Wave shimmering heart-harp chime!
          playTone(392.0, { type: 'sine', duration: 0.24, gain: 0.14, endFreq: 783.99 });
          [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.24, gain: 0.12, delay: idx * 0.036 });
          });
          break;
        }
        case 'emote_honk': {
          // Hilarious 10-realm Silly Honk / Dance Emote procedural SFX!
          switch (realmId) {
            case 'wheels':
              // Classic Cartoon Monster Truck Double HONK-HONK!
              playTone(349.23, { type: 'sawtooth', duration: 0.12, gain: 0.12, filterFreq: 1600 });
              playTone(440.0,  { type: 'sawtooth', duration: 0.12, gain: 0.11, filterFreq: 1600 });
              playTone(349.23, { type: 'sawtooth', duration: 0.18, gain: 0.13, delay: 0.15, filterFreq: 1650 });
              playTone(440.0,  { type: 'sawtooth', duration: 0.18, gain: 0.12, delay: 0.15, filterFreq: 1650 });
              break;
            case 'reef':
              // Bubbly Underwater Giggle-Pop Trio!
              [420, 560, 740, 960].forEach((f, idx) => {
                playTone(f, { type: 'sine', duration: 0.085, gain: 0.14, endFreq: f * 1.65, delay: idx * 0.055 });
              });
              break;
            case 'kitchen':
              // Funny Kitchen Sneeze-POP + Pan Ping!
              playTone(360, { type: 'sine', duration: 0.09, gain: 0.13, endFreq: 720 });
              playNoise({ duration: 0.16, gain: 0.16, filterType: 'bandpass', filterFreq: 2400, endFilterFreq: 800, delay: 0.08 });
              playTone(880, { type: 'triangle', duration: 0.15, gain: 0.12, endFreq: 1320, delay: 0.12 });
              break;
            case 'cosmos':
              // Adorable R2D2-Style Cosmic Beep-Boop-Bleep!
              [783.99, 1174.66, 659.25, 1396.91].forEach((f, idx) => {
                playTone(f, { type: 'sine', duration: 0.075, gain: 0.13, endFreq: f * (idx % 2 === 0 ? 1.25 : 0.8), delay: idx * 0.065 });
              });
              break;
            case 'ice':
              // Upbeat Hockey Arena Goal Horn + Rink Sparkle!
              playTone(146.83, { type: 'sawtooth', duration: 0.28, gain: 0.11, filterFreq: 950 });
              playTone(220.0,  { type: 'sawtooth', duration: 0.28, gain: 0.09, filterFreq: 1100 });
              playTone(880.0,  { type: 'triangle', duration: 0.14, gain: 0.1, delay: 0.16 });
              break;
            case 'livingroom':
              // Cheeky Silly Kazoo / Vacuum Toot!
              playTone(220, { type: 'sawtooth', duration: 0.12, gain: 0.1, endFreq: 480, filterFreq: 1400 });
              playTone(480, { type: 'triangle', duration: 0.15, gain: 0.12, endFreq: 260, delay: 0.11 });
              break;
            case 'world':
              // Cheerful Globetrotting Whistle-Chime!
              [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
                playTone(f, { type: 'triangle', duration: 0.11, gain: 0.13, delay: idx * 0.05 });
              });
              break;
            case 'sky':
              // Playful Slide-Whistle Cloud Toot!
              playTone(440, { type: 'sine', duration: 0.14, gain: 0.14, endFreq: 1180 });
              playTone(1180, { type: 'sine', duration: 0.14, gain: 0.12, endFreq: 660, delay: 0.13 });
              break;
            case 'micro':
              // Squishy Dewdrop Bloop-Giggle!
              playTone(280, { type: 'sine', duration: 0.1, gain: 0.15, endFreq: 860 });
              playTone(460, { type: 'sine', duration: 0.1, gain: 0.14, endFreq: 1080, delay: 0.09 });
              break;
            case 'multiverse':
            default:
              // Wobbly Prismatic Party-Horn Boing!
              playTone(260, { type: 'triangle', duration: 0.16, gain: 0.14, endFreq: 780 });
              playTone(620, { type: 'sine', duration: 0.16, gain: 0.12, endFreq: 1320, delay: 0.08 });
              break;
          }
          break;
        }
        case 'critter_cheer': {
          // Cute tiny sparkle-cheer chirp when an interactive critter waves back!
          playTone(659.25, { type: 'triangle', duration: 0.09, gain: 0.1, endFreq: 987.77 });
          playTone(1046.5, { type: 'sine', duration: 0.12, gain: 0.09, endFreq: 1318.51, delay: 0.05 });
          break;
        }
        case 'landmark_cheer': {
          // Festive World Map Landmark celebratory musical chime arpeggio!
          [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.18, gain: 0.11, delay: idx * 0.045 });
          });
          playTone(1567.98, { type: 'sine', duration: 0.24, gain: 0.09, delay: 0.22 });
          break;
        }
        case 'gimmick_jump_ramp': {
          // Hilarious Wheels Mega-Jump Ramp cartoon rev-whoosh + bouncy airborne whistle!
          playTone(92, { type: 'sawtooth', duration: 0.26, gain: 0.13, endFreq: 285, filterFreq: 1150 });
          playNoise({ duration: 0.28, gain: 0.12, filterType: 'bandpass', filterFreq: 520, endFilterFreq: 2600, Q: 1.8 });
          playTone(290, { type: 'sine', duration: 0.28, gain: 0.14, endFreq: 960, delay: 0.05 });
          [587.33, 880.0, 1174.66].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.16, gain: 0.1, delay: 0.12 + idx * 0.045 });
          });
          break;
        }
        case 'airborne_star': {
          // Twinkling bonus airborne sky-star chime!
          const lift = 1 + Math.min(0.45, ((ev.combo || 1) % 6) * 0.08);
          playTone(783.99 * lift, { type: 'triangle', duration: 0.12, gain: 0.12, endFreq: 1046.5 * lift });
          playTone(1318.51 * lift, { type: 'sine', duration: 0.16, gain: 0.1, delay: 0.04 });
          break;
        }
        case 'car_wash_splash': {
          // Squeaky-clean bubbly rainbow car-wash splash + double cartoon squeak + sparkling chime!
          playNoise({ duration: 0.28, gain: 0.13, filterType: 'bandpass', filterFreq: 920, endFilterFreq: 2700, Q: 1.4 });
          // Cute bubbly bloop pops
          playTone(340, { type: 'sine', duration: 0.09, gain: 0.13, endFreq: 840, delay: 0.02 });
          playTone(460, { type: 'sine', duration: 0.09, gain: 0.12, endFreq: 1080, delay: 0.08 });
          // Squeaky-clean double rub squeak!
          playTone(1180, { type: 'sine', duration: 0.075, gain: 0.11, endFreq: 1620, delay: 0.13 });
          playTone(1320, { type: 'sine', duration: 0.08, gain: 0.11, endFreq: 1860, delay: 0.21 });
          // Sparkling rainbow chime arpeggio
          [783.99, 987.77, 1174.66, 1567.98, 1975.53].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.19, gain: 0.1, delay: 0.14 + idx * 0.042 });
          });
          break;
        }
        case 'pirate_ship_cheer': {
          // Friendly underwater golden-bubble cascade + joyful pirate marimba chime!
          [320, 440, 580, 760].forEach((f, idx) => {
            playTone(f, { type: 'sine', duration: 0.09, gain: 0.12, endFreq: f * 1.65, delay: idx * 0.055 });
          });
          [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.16, gain: 0.11, delay: 0.08 + idx * 0.048 });
          });
          break;
        }
        case 'sibling_sparkle_burst': {
          // Celebratory Super Sibling Sparkle Burst happy chord fanfare!
          playTone(261.63, { type: 'sine', duration: 0.42, gain: 0.15, endFreq: 523.25 });
          playTone(392.0, { type: 'triangle', duration: 0.36, gain: 0.12, delay: 0.02 });
          [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98].forEach((f, idx) => {
            playTone(f, { type: 'triangle', duration: 0.28, gain: 0.13, delay: idx * 0.042 });
          });
          playTone(2093.0, { type: 'sine', duration: 0.28, gain: 0.09, delay: 0.28 });
          break;
        }
        case 'dice_pop': {
          // Goofy cartoon dice-rattle + bouncy upward bloop-POP SFX for Gal's Randomize Outfit button!
          playNoise({ duration: 0.032, gain: 0.12, filterType: 'bandpass', filterFreq: 2100, Q: 3.0 });
          playNoise({ duration: 0.032, gain: 0.11, filterType: 'bandpass', filterFreq: 2500, Q: 3.0, delay: 0.045 });
          playTone(280, { type: 'sine', duration: 0.11, gain: 0.16, endFreq: 940, delay: 0.075 });
          playTone(783.99, { type: 'triangle', duration: 0.14, gain: 0.12, endFreq: 1318.51, delay: 0.12 });
          break;
        }
        case 'title_boop': {
          // Adorable Interactive Title Screen Tap-to-Boop SFX!
          const k = ev.sfxKind || 'bubble_boop';
          if (k === 'truck_honk') {
            playTone(349.23, { type: 'sawtooth', duration: 0.1, gain: 0.11, filterFreq: 1550 });
            playTone(440.0, { type: 'sawtooth', duration: 0.1, gain: 0.1, filterFreq: 1550 });
            playTone(392.0, { type: 'sawtooth', duration: 0.13, gain: 0.11, delay: 0.12, filterFreq: 1650 });
          } else if (k === 'ufo_beep') {
            [880, 1318.5, 987.8, 1568].forEach((f, idx) => {
              playTone(f, { type: 'sine', duration: 0.07, gain: 0.11, endFreq: f * 1.2, delay: idx * 0.05 });
            });
          } else if (k === 'cosmic_boing') {
            playTone(220, { type: 'sine', duration: 0.22, gain: 0.14, endFreq: 720 });
            playTone(783.99, { type: 'triangle', duration: 0.18, gain: 0.1, endFreq: 1174.66, delay: 0.06 });
          } else {
            // Bubbly cute cartoon boop-giggle!
            playTone(360, { type: 'sine', duration: 0.11, gain: 0.15, endFreq: 860 });
            playTone(620, { type: 'triangle', duration: 0.13, gain: 0.11, endFreq: 1046.5, delay: 0.055 });
          }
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
    if (musicMuteGain && ctx) {
      musicMuteGain.gain.setTargetAtTime(musicMuted ? 0.0001 : 1.0, ctx.currentTime, 0.03);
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
    isMusicMuted: () => musicMuted,
    setMusicMuted: (val) => {
      musicMuted = Boolean(val);
      applyMuteGain();
    },
    toggleMusicMuted: () => {
      musicMuted = !musicMuted;
      if (!musicMuted && !muted) unlock();
      applyMuteGain();
      return musicMuted;
    },
    getMusicState: () => ({
      activeRealmId,
      prevRealmId,
      crossfade,
      duckLevel,
      musicMuted,
      muted,
      themeCount: Object.keys(REALM_MUSIC_THEMES).length,
    }),
  };
}
