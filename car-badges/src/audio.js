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
   * Plays a brand-specific synthesized engine rev or horn sound.
   * @param {import('./badges.js').HornProfile} profile
   */
  function playBrandSound(profile) {
    const ctx = ensureContext();
    if (!ctx || !profile) return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.24, now);
    master.connect(ctx.destination);

    if (profile.kind === 'rev' || profile.kind === 'rally') {
      // Sawtooth engine sweep + warm sub harmonic
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = profile.kind === 'rally' ? 'square' : 'sawtooth';
      sub.type = 'triangle';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(750, now);
      filter.frequency.exponentialRampToValueAtTime(2200, now + profile.duration * 0.55);
      filter.frequency.exponentialRampToValueAtTime(600, now + profile.duration);

      osc.frequency.setValueAtTime(profile.revStart, now);
      osc.frequency.exponentialRampToValueAtTime(profile.revEnd, now + profile.duration * 0.52);
      osc.frequency.exponentialRampToValueAtTime(profile.revStart * 1.15, now + profile.duration);

      sub.frequency.setValueAtTime(profile.revStart * 0.5, now);
      sub.frequency.exponentialRampToValueAtTime(profile.revEnd * 0.5, now + profile.duration * 0.52);
      sub.frequency.exponentialRampToValueAtTime(profile.revStart * 0.55, now + profile.duration);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.8, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + profile.duration);

      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(master);

      osc.start(now);
      sub.start(now);
      osc.stop(now + profile.duration + 0.02);
      sub.stop(now + profile.duration + 0.02);
    } else if (profile.kind === 'ev') {
      // Futuristic electric shimmer sweep + bright chime
      const osc = ctx.createOscillator();
      const harm = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      harm.type = 'triangle';
      osc.frequency.setValueAtTime(profile.revStart, now);
      osc.frequency.exponentialRampToValueAtTime(profile.revEnd, now + profile.duration * 0.7);
      harm.frequency.setValueAtTime(profile.revStart * 1.5, now);
      harm.frequency.exponentialRampToValueAtTime(profile.revEnd * 1.5, now + profile.duration * 0.7);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.65, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + profile.duration);

      osc.connect(gain);
      harm.connect(gain);
      gain.connect(master);

      osc.start(now);
      harm.start(now);
      osc.stop(now + profile.duration + 0.02);
      harm.stop(now + profile.duration + 0.02);
    } else if (profile.kind === 'chime') {
      // Warm luxury multi-note car chime
      const notes = profile.notes || [440, 554];
      notes.forEach((freq, idx) => {
        const start = now + idx * 0.09;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.75, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
        osc.connect(gain);
        gain.connect(master);
        osc.start(start);
        osc.stop(start + 0.3);
      });
    } else {
      // Friendly double-beep honk or hearty SUV/pickup airhorn
      const notes = profile.notes || [349, 440];
      const pulses = profile.kind === 'airhorn' ? [0] : [0, 0.16];
      const pulseLen = profile.kind === 'airhorn' ? 0.34 : 0.12;
      for (const offset of pulses) {
        const start = now + offset;
        for (const freq of notes) {
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = profile.kind === 'airhorn' ? 'sawtooth' : 'square';
          osc.frequency.setValueAtTime(freq, start);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(profile.kind === 'airhorn' ? 1100 : 1600, start);
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.linearRampToValueAtTime(0.45, start + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.001, start + pulseLen);
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(master);
          osc.start(start);
          osc.stop(start + pulseLen + 0.02);
        }
      }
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
