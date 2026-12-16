/**
 * Badge Beep! — Synthesized Web Audio horns/engines + safe Web Speech engine.
 *
 * Zero external audio files, $0 cost, offline-ready.
 * Gracefully degrades when speechSynthesis is absent, has no voices, or audio is muted.
 */

/**
 * Detects whether Web Speech synthesis appears usable in the current browser.
 * Note: browsers may load voices asynchronously, so we also listen to voiceschanged.
 */
export function createBadgeAudio() {
  let audioCtx = null;
  let muted = false;
  let selectedVoice = null;
  let speechAvailable =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function';

  function pickEnglishVoice() {
    if (!speechAvailable) return null;
    try {
      const voices = window.speechSynthesis.getVoices();
      if (!Array.isArray(voices) || voices.length === 0) return null;
      const enVoices = voices.filter((v) => /^en(-|_|$)/i.test(v.lang || ''));
      if (enVoices.length === 0) return voices[0];
      // Prefer friendly local / standard voices if present
      return (
        enVoices.find((v) => /samantha|google us english|natural|aria|alex/i.test(v.name || '')) ||
        enVoices.find((v) => v.localService) ||
        enVoices[0]
      );
    } catch {
      return null;
    }
  }

  if (speechAvailable) {
    selectedVoice = pickEnglishVoice();
    try {
      window.speechSynthesis.addEventListener?.('voiceschanged', () => {
        selectedVoice = pickEnglishVoice();
      });
    } catch {
      // Ignore if addEventListener is unavailable on speechSynthesis
    }
  }

  function ensureContext() {
    if (muted) return null;
    if (typeof window === 'undefined') return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      try {
        audioCtx = new Ctx();
      } catch {
        return null;
      }
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (muted && speechAvailable) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  function isMuted() {
    return muted;
  }

  function isSpeechReady() {
    if (muted || !speechAvailable) return false;
    try {
      const voices = window.speechSynthesis.getVoices();
      // Some mobile browsers report empty list before first speak but still speak;
      // headless Linux Chrome reports 0 voices and never speaks.
      if (Array.isArray(voices) && voices.length > 0) return true;
      const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
      return /iPhone|iPad|Android/i.test(ua);
    } catch {
      return false;
    }
  }

  /**
   * Speaks a brand name aloud inside a user gesture; never throws.
   * @param {string} text
   */
  function speakBrand(text) {
    if (muted || !speechAvailable || !text) return false;
    try {
      window.speechSynthesis.cancel();
      const utter = new window.SpeechSynthesisUtterance(text);
      if (!selectedVoice) selectedVoice = pickEnglishVoice();
      if (selectedVoice) utter.voice = selectedVoice;
      utter.lang = 'en-US';
      utter.rate = 0.94;
      utter.pitch = 1.08;
      utter.volume = 1.0;
      window.speechSynthesis.speak(utter);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Plays a brand-specific synthesized engine rev, chime, trill, melody, or horn sound.
   * Uses all HornProfile parameters (kind, wave, notes, pattern, pulseLengths, revStart/revEnd, vibratoHz).
   * @param {import('./badges.js').HornProfile} profile
   */
  function playBrandSound(profile) {
    const ctx = ensureContext();
    if (!ctx || !profile) return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.24, now);
    master.connect(ctx.destination);

    const wave = profile.wave || 'triangle';
    const notes = Array.isArray(profile.notes) && profile.notes.length > 0 ? profile.notes : [440];
    const pattern = Array.isArray(profile.pattern) && profile.pattern.length > 0 ? profile.pattern : [0];
    const pulseLengths = Array.isArray(profile.pulseLengths) ? profile.pulseLengths : [];

    if (profile.kind === 'sweep') {
      // One or two revving engine bursts + harmonic note sparkle + optional growl vibrato
      const burstLen = Math.max(0.18, profile.duration / pattern.length);
      pattern.forEach((offset, idx) => {
        const start = now + offset;
        const osc = ctx.createOscillator();
        const sub = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = wave;
        sub.type = 'triangle';
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(650, start);
        filter.frequency.exponentialRampToValueAtTime(2400, start + burstLen * 0.55);
        filter.frequency.exponentialRampToValueAtTime(550, start + burstLen);

        const peak = profile.revEnd * (1 + idx * 0.12);
        osc.frequency.setValueAtTime(profile.revStart, start);
        osc.frequency.exponentialRampToValueAtTime(peak, start + burstLen * 0.52);
        osc.frequency.exponentialRampToValueAtTime(profile.revStart * 1.15, start + burstLen);

        sub.frequency.setValueAtTime(Math.max(40, profile.revStart * 0.5), start);
        sub.frequency.exponentialRampToValueAtTime(Math.max(60, peak * 0.5), start + burstLen * 0.52);

        if (profile.vibratoHz > 0) {
          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();
          lfo.frequency.setValueAtTime(profile.vibratoHz, start);
          lfoGain.gain.setValueAtTime(16, start);
          lfo.connect(lfoGain);
          lfoGain.connect(osc.frequency);
          lfo.start(start);
          lfo.stop(start + burstLen + 0.02);
        }

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.8, start + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, start + burstLen);

        osc.connect(filter);
        sub.connect(filter);
        filter.connect(gain);
        gain.connect(master);

        osc.start(start);
        sub.start(start);
        osc.stop(start + burstLen + 0.02);
        sub.stop(start + burstLen + 0.02);

        // Accent overtone from profile.notes
        const accentFreq = notes[idx % notes.length];
        const accentOsc = ctx.createOscillator();
        const accentGain = ctx.createGain();
        accentOsc.type = 'sine';
        accentOsc.frequency.setValueAtTime(accentFreq, start + burstLen * 0.3);
        accentGain.gain.setValueAtTime(0.001, start + burstLen * 0.3);
        accentGain.gain.linearRampToValueAtTime(0.22, start + burstLen * 0.35);
        accentGain.gain.exponentialRampToValueAtTime(0.001, start + burstLen);
        accentOsc.connect(accentGain);
        accentGain.connect(master);
        accentOsc.start(start + burstLen * 0.3);
        accentOsc.stop(start + burstLen + 0.02);
      });
    } else if (profile.kind === 'rally') {
      // Rhythmic stepped rally blips / boxer chugs following profile.pattern and profile.notes
      pattern.forEach((offset, idx) => {
        const start = now + offset;
        const stepLen = pulseLengths[idx] || 0.11;
        const baseFreq = notes[idx % notes.length];
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = wave;
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1400, start);
        osc.frequency.setValueAtTime(baseFreq, start);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, start + stepLen * 0.7);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.72, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, start + stepLen);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        osc.start(start);
        osc.stop(start + stepLen + 0.02);
      });
    } else if (profile.kind === 'ev') {
      // Futuristic electric sweep or turbo spool + optional chirp pulse
      const sweepLen = pulseLengths[0] || profile.duration * 0.85;
      const osc = ctx.createOscillator();
      const harm = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = wave;
      harm.type = 'sine';
      osc.frequency.setValueAtTime(profile.revStart, now);
      osc.frequency.exponentialRampToValueAtTime(profile.revEnd, now + sweepLen);
      harm.frequency.setValueAtTime(notes[0], now);
      harm.frequency.exponentialRampToValueAtTime(notes[notes.length - 1], now + sweepLen);

      if (profile.vibratoHz > 0) {
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.setValueAtTime(profile.vibratoHz, now);
        lfoGain.gain.setValueAtTime(22, now);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        lfo.start(now);
        lfo.stop(now + sweepLen + 0.02);
      }

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.62, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + sweepLen);

      osc.connect(gain);
      harm.connect(gain);
      gain.connect(master);
      osc.start(now);
      harm.start(now);
      osc.stop(now + sweepLen + 0.02);
      harm.stop(now + sweepLen + 0.02);

      // Optional blow-off chirp if pattern has a second pulse
      if (pattern.length > 1) {
        const chirpStart = now + pattern[1];
        const chirpLen = pulseLengths[1] || 0.12;
        const chirp = ctx.createOscillator();
        const cGain = ctx.createGain();
        chirp.type = 'triangle';
        chirp.frequency.setValueAtTime(notes[0], chirpStart);
        chirp.frequency.exponentialRampToValueAtTime(notes[notes.length - 1], chirpStart + chirpLen);
        cGain.gain.setValueAtTime(0.001, chirpStart);
        cGain.gain.linearRampToValueAtTime(0.55, chirpStart + 0.015);
        cGain.gain.exponentialRampToValueAtTime(0.001, chirpStart + chirpLen);
        chirp.connect(cGain);
        cGain.connect(master);
        chirp.start(chirpStart);
        chirp.stop(chirpStart + chirpLen + 0.02);
      }
    } else if (profile.kind === 'chime' || profile.kind === 'melody') {
      // Distinct pitched melodic motifs / chimes (each note in sequence)
      notes.forEach((freq, idx) => {
        const start = now + (pattern[idx] ?? idx * 0.1);
        const noteLen = pulseLengths[idx] || (profile.kind === 'chime' ? 0.28 : 0.14);
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, start);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(wave === 'sawtooth' || wave === 'square' ? 1800 : 4000, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.68, start + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.001, start + noteLen);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        osc.start(start);
        osc.stop(start + noteLen + 0.02);
      });
    } else {
      // 'honk', 'airhorn', or 'trill' — patterned chordal horns with optional warble
      pattern.forEach((offset, idx) => {
        const start = now + offset;
        const pulseLen = pulseLengths[idx] || (profile.kind === 'airhorn' ? 0.44 : 0.11);
        for (const freq of notes) {
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = wave;
          osc.frequency.setValueAtTime(freq, start);
          if (profile.vibratoHz > 0) {
            const lfo = ctx.createOscillator();
            const lfoGain = ctx.createGain();
            lfo.frequency.setValueAtTime(profile.vibratoHz, start);
            lfoGain.gain.setValueAtTime(28, start);
            lfo.connect(lfoGain);
            lfoGain.connect(osc.frequency);
            lfo.start(start);
            lfo.stop(start + pulseLen + 0.02);
          }
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(profile.kind === 'airhorn' ? 820 : 1900, start);
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.linearRampToValueAtTime(0.42, start + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.001, start + pulseLen);
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(master);
          osc.start(start);
          osc.stop(start + pulseLen + 0.02);
        }
      });
    }
  }

  /** Soft playful boop on gentle wrong tap (never harsh/buzzer). */
  function playNudge() {
    const ctx = ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  /** Crisp pop when flipping a memory card. */
  function playFlip() {
    const ctx = ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /** Joyful ascending fanfare on match / round win. */
  function playCelebrate(big = false) {
    const ctx = ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = big ? [523, 659, 784, 1046] : [523, 659, 784];
    chord.forEach((freq, idx) => {
      const start = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.22, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  return {
    setMuted,
    isMuted,
    isSpeechReady,
    speakBrand,
    playBrandSound,
    playNudge,
    playFlip,
    playCelebrate,
  };
}
