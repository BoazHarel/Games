/**
 * Capital Quest — Synthesized Web Audio feedback (zero external audio files).
 *
 * Happy sparkle chime for right answers, gentle soft marimba tap for wrong
 * answers (never harsh or punishing), and a cheerful fanfare for round complete.
 */

export function createQuestAudio() {
  let audioCtx = null;
  let muted = false;

  function ensureContext() {
    if (muted || typeof window === 'undefined') return null;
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

  function playTone(ctx, freq, startOffset, duration, type = 'triangle', peakGain = 0.16) {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    setMuted(next) {
      muted = Boolean(next);
    },
    isMuted() {
      return muted;
    },
    playCorrect() {
      const ctx = ensureContext();
      if (!ctx) return;
      playTone(ctx, 523.25, 0.0, 0.16, 'triangle', 0.16); // C5
      playTone(ctx, 659.25, 0.09, 0.18, 'triangle', 0.16); // E5
      playTone(ctx, 783.99, 0.18, 0.26, 'sine', 0.18); // G5
      playTone(ctx, 1046.5, 0.27, 0.34, 'sine', 0.14); // C6
    },
    playGentleTry() {
      const ctx = ensureContext();
      if (!ctx) return;
      // Soft friendly two-note marimba nudge (never a harsh buzzer)
      playTone(ctx, 392.0, 0.0, 0.16, 'sine', 0.11); // G4
      playTone(ctx, 329.63, 0.12, 0.22, 'sine', 0.1); // E4
    },
    playFanfare() {
      const ctx = ensureContext();
      if (!ctx) return;
      playTone(ctx, 523.25, 0.0, 0.16, 'triangle', 0.16);
      playTone(ctx, 659.25, 0.11, 0.16, 'triangle', 0.16);
      playTone(ctx, 783.99, 0.22, 0.18, 'triangle', 0.18);
      playTone(ctx, 1046.5, 0.34, 0.45, 'sine', 0.18);
    },
    playTap() {
      const ctx = ensureContext();
      if (!ctx) return;
      playTone(ctx, 600, 0.0, 0.06, 'sine', 0.07);
    },
  };
}
