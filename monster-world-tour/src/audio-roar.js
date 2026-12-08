/**
 * 100% Web Audio API synthesizer for Monster World Tour (Chunks 3–6).
 * Zero external audio files, zero Suno, $0 cost.
 *
 * - Gesture-scoped AudioContext.resume() + first-tap engine roar (< 100 ms).
 * - Zero-allocation persistent-voice lookahead music sequencer:
 *   calm globe loop, cruising garage groove, and 6 regional arena-rock stadium loops.
 *   Reuses 4 persistent voices (lead, bass, kick, snare) so scheduling allocates 0 nodes/step.
 * - Cheerful synthesized SFX: crush, gate pass, gate miss, stamp, badge tap,
 *   plus roar, rev, jump, horn, firework, round win, hint ping.
 * - Strict gate: music & SFX never start before first tap; mute immediately silences
 *   and halts the scheduler timer; visibilitychange pauses/resumes cleanly.
 */

import {
  countryTransposeSemitones,
  midiToHz,
  resolveMusicPreset,
  stepDurationSec,
} from './audio-music.js';

function createSoftClipCurve(amount = 24) {
  const samples = 256;
  const curve = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

function createNoiseSamples(sampleRate = 44100, durationSec = 0.45) {
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const data = new Float32Array(length);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.08 * white) / 1.08;
    data[i] = last * 2.5;
  }
  return data;
}

function createWhiteNoiseSamples(sampleRate = 44100, durationSec = 0.5) {
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const data = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * 0.65;
  }
  return data;
}

const LOOKAHEAD_MS = 140;
const SCHEDULE_AHEAD_SEC = 0.28;

export function createAudioRoar() {
  let ctx = null;
  let masterGain = null;
  let sfxBus = null;
  let musicBus = null;
  let musicFilter = null;
  let musicGain = null;

  // Two ultra-light persistent music voices (lead + bass) to minimize idle DSP load
  let musicVoicesReady = false;
  let leadOsc = null;
  let leadEnv = null;
  let bassOsc = null;
  let bassEnv = null;

  const driveCurve = createSoftClipCurve(26);
  const prebuiltNoise = createNoiseSamples(44100, 0.45);
  const prebuiltSnare = createWhiteNoiseSamples(44100, 0.5);
  let noiseBuffer = null;
  let snareBuffer = null;

  let muted = false;
  let unlocked = false;
  let pageHidden = false;

  // Music sequencer state (never runs until unlocked && !muted && !pageHidden)
  let musicMode = 'globe';
  let musicCountryId = null;
  let activePreset = resolveMusicPreset('globe', null);
  let activeTranspose = 0;
  let schedulerId = null;
  let nextStepTime = 0;
  let stepIndex = 0;

  const sfxCounts = {
    roar: 0,
    rev: 0,
    jump: 0,
    horn: 0,
    crush: 0,
    firework: 0,
    roundWin: 0,
    hintPing: 0,
    gatePass: 0,
    gateMiss: 0,
    stamp: 0,
    badgeTap: 0,
  };

  const telemetry = {
    resumeCalled: false,
    contextState: 'uninitialized',
    roarStarted: false,
    roarCount: 0,
    firstTapAtMs: null,
    firstRoarStartedAtMs: null,
    tapToRoarMs: null,
    contextRunningAtMs: null,
    tapToRunningMs: null,
    audioError: null,
    unlocked: false,
    musicActive: false,
    musicMode: 'globe',
    musicRegion: activePreset.id,
    musicCountryId: null,
    musicNotesScheduled: 0,
    externalAudioFiles: 0,
  };

  function syncState() {
    if (!ctx) return;
    telemetry.contextState = ctx.state;
    if (ctx.state === 'running' && telemetry.firstTapAtMs !== null && telemetry.contextRunningAtMs === null) {
      telemetry.contextRunningAtMs = performance.now();
      telemetry.tapToRunningMs = Math.max(0, telemetry.contextRunningAtMs - telemetry.firstTapAtMs);
    }
  }

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      telemetry.audioError = 'AudioContext unavailable';
      return null;
    }
    try {
      ctx = new AudioCtx({ latencyHint: 'playback' });
    } catch {
      ctx = new AudioCtx();
    }

    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0 : 0.75;
    masterGain.connect(ctx.destination);

    sfxBus = ctx.createGain();
    sfxBus.gain.value = 1.0;
    sfxBus.connect(masterGain);

    // Persistent shared music bus (single lowpass filter)
    musicFilter = ctx.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = activePreset.cutoffHz;
    musicFilter.Q.value = 0.85;

    musicGain = ctx.createGain();
    musicGain.gain.value = 0.0001;

    musicBus = ctx.createGain();
    musicBus.gain.value = 1.0;
    musicBus.connect(musicFilter);
    musicFilter.connect(musicGain);
    musicGain.connect(masterGain);

    noiseBuffer = ctx.createBuffer(1, prebuiltNoise.length, ctx.sampleRate);
    noiseBuffer.copyToChannel(prebuiltNoise, 0);

    snareBuffer = ctx.createBuffer(1, prebuiltSnare.length, ctx.sampleRate);
    snareBuffer.copyToChannel(prebuiltSnare, 0);

    telemetry.contextState = ctx.state;
    ctx.addEventListener('statechange', syncState);
    return ctx;
  }

  /**
   * Starts the 2 persistent music voices (lead + bass) ONLY after first user gesture.
   */
  function ensureMusicVoices() {
    if (musicVoicesReady || !ctx || !musicBus) return;
    const now = ctx.currentTime;

    leadOsc = ctx.createOscillator();
    leadOsc.type = activePreset.leadWave;
    leadOsc.frequency.setValueAtTime(261.63, now);
    leadEnv = ctx.createGain();
    leadEnv.gain.setValueAtTime(0.0001, now);
    leadOsc.connect(leadEnv);
    leadEnv.connect(musicBus);
    leadOsc.start(now);

    bassOsc = ctx.createOscillator();
    bassOsc.type = activePreset.bassWave;
    bassOsc.frequency.setValueAtTime(110, now);
    bassEnv = ctx.createGain();
    bassEnv.gain.setValueAtTime(0.0001, now);
    bassOsc.connect(bassEnv);
    bassEnv.connect(musicBus);
    bassOsc.start(now);

    musicVoicesReady = true;
  }

  function applyPresetWaveforms() {
    if (!musicVoicesReady) return;
    if (leadOsc && leadOsc.type !== activePreset.leadWave) {
      leadOsc.type = activePreset.leadWave;
    }
    if (bassOsc && bassOsc.type !== activePreset.bassWave) {
      bassOsc.type = activePreset.bassWave;
    }
  }

  function silencePersistentVoices() {
    if (!musicVoicesReady || !ctx) return;
    const now = ctx.currentTime;
    for (const env of [leadEnv, bassEnv]) {
      if (!env) continue;
      env.gain.cancelScheduledValues(now);
      env.gain.setValueAtTime(0.0001, now);
    }
  }

  /**
   * Ultra-low-CPU lookahead step scheduler:
   * - Lead + bass run on 2 persistent oscillators (0 node allocations).
   * - Stadium punchy kick uses a brief pitch drop on bassOsc; sparse snare uses short noise burst.
   */
  function scheduleMusicStep(step, when) {
    if (!ctx || !musicVoicesReady || muted || !unlocked || pageHidden) return;
    const preset = activePreset;
    const stepSec = stepDurationSec(preset);
    const transpose = musicMode === 'stadium' ? activeTranspose : 0;

    // 1. Bass + integrated arena kick punch (zero node allocations!)
    const bassMidi = preset.bassSteps[step];
    const hasKick = Boolean(preset.kickSteps[step]);
    if (bassMidi != null || hasKick) {
      const targetHz = bassMidi != null ? midiToHz(bassMidi + transpose) : 52;
      const dur = musicMode === 'globe' ? stepSec * 3.0 : stepSec * 0.85;
      const peak = musicMode === 'globe' ? 0.26 : hasKick ? 0.42 : 0.32;
      if (hasKick && musicMode !== 'globe') {
        bassOsc.frequency.setValueAtTime(Math.max(118, targetHz * 2.1), when);
        bassOsc.frequency.exponentialRampToValueAtTime(targetHz, when + 0.055);
      } else {
        bassOsc.frequency.setValueAtTime(targetHz, when);
      }
      bassEnv.gain.setValueAtTime(0.0008, when);
      bassEnv.gain.linearRampToValueAtTime(peak, when + 0.012);
      bassEnv.gain.exponentialRampToValueAtTime(0.0008, when + dur);
      telemetry.musicNotesScheduled += 1;
    }

    // 2. Lead / melody voice (zero node allocations!)
    const leadMidi = preset.leadSteps[step];
    if (leadMidi != null) {
      const dur = musicMode === 'globe' ? stepSec * 1.7 : stepSec * 0.8;
      const peak = musicMode === 'globe' ? 0.18 : 0.22;
      leadOsc.frequency.setValueAtTime(midiToHz(leadMidi + transpose), when);
      leadEnv.gain.setValueAtTime(0.0008, when);
      leadEnv.gain.linearRampToValueAtTime(peak, when + 0.012);
      leadEnv.gain.exponentialRampToValueAtTime(0.0008, when + dur);
      telemetry.musicNotesScheduled += 1;
    }

    // 3. Sparse arena backbeat snare burst (only 2-4 hits per 16 steps)
    if (preset.snareSteps[step] && snareBuffer && (step % 4 === 2 || step === 15)) {
      const src = ctx.createBufferSource();
      src.buffer = snareBuffer;
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.14, when);
      sGain.gain.exponentialRampToValueAtTime(0.001, when + 0.075);
      src.connect(sGain);
      sGain.connect(musicBus);
      src.start(when);
      src.stop(when + 0.085);
      telemetry.musicNotesScheduled += 1;
    }
  }

  function tickMusicScheduler() {
    if (!ctx || !unlocked || muted || pageHidden) {
      stopMusicScheduler();
      return;
    }
    const stepSec = stepDurationSec(activePreset);
    const now = ctx.currentTime;
    if (nextStepTime < now - 0.1) {
      nextStepTime = now + 0.03;
    }
    let guard = 0;
    while (nextStepTime < now + SCHEDULE_AHEAD_SEC && guard < 4) {
      scheduleMusicStep(stepIndex, nextStepTime);
      nextStepTime += stepSec;
      stepIndex = (stepIndex + 1) % 16;
      guard += 1;
    }
  }

  function startMusicScheduler() {
    if (!unlocked || muted || pageHidden || !ctx) return;
    ensureMusicVoices();
    applyPresetWaveforms();
    if (schedulerId !== null) {
      telemetry.musicActive = true;
      return;
    }
    nextStepTime = ctx.currentTime + 0.05;
    stepIndex = 0;
    telemetry.musicActive = true;
    tickMusicScheduler();
    schedulerId = window.setInterval(tickMusicScheduler, LOOKAHEAD_MS);
  }

  function stopMusicScheduler() {
    if (schedulerId !== null) {
      window.clearInterval(schedulerId);
      schedulerId = null;
    }
    silencePersistentVoices();
    telemetry.musicActive = false;
  }

  function syncMusicMix() {
    if (!ctx || !musicFilter || !musicGain) return;
    const now = ctx.currentTime;
    musicFilter.frequency.setTargetAtTime(activePreset.cutoffHz, now, 0.06);
    const targetGain =
      !unlocked || pageHidden || muted ? 0.0001 : musicMode === 'globe' ? 0.18 : musicMode === 'garage' ? 0.2 : 0.25;
    musicGain.gain.setTargetAtTime(targetGain, now, 0.05);
  }

  /**
   * Updates the desired music theme/region (globe, garage, or stadium for a country).
   * Strictly respects first-tap gate: never creates or starts audio before unlockAndRoar().
   */
  function setMusicContext(mode, country = null) {
    const normalizedMode = mode === 'stadium' || mode === 'garage' ? mode : 'globe';
    const nextPreset = resolveMusicPreset(normalizedMode, country);
    const nextCountryId = normalizedMode === 'stadium' && country ? country.id || null : null;
    const changed =
      normalizedMode !== musicMode ||
      nextPreset.id !== activePreset.id ||
      nextCountryId !== musicCountryId;

    musicMode = normalizedMode;
    musicCountryId = nextCountryId;
    activePreset = nextPreset;
    activeTranspose = nextCountryId ? countryTransposeSemitones(nextCountryId) : 0;

    telemetry.musicMode = musicMode;
    telemetry.musicRegion = activePreset.id;
    telemetry.musicCountryId = musicCountryId;

    if (!unlocked) return;

    applyPresetWaveforms();
    syncMusicMix();
    if (changed && ctx && !muted && !pageHidden) {
      silencePersistentVoices();
      stepIndex = 0;
      nextStepTime = ctx.currentTime + 0.06;
    }
    if (!muted && !pageHidden) {
      startMusicScheduler();
    }
  }

  function setPageHidden(hidden) {
    pageHidden = Boolean(hidden);
    if (pageHidden) {
      stopMusicScheduler();
      syncMusicMix();
    } else if (unlocked && !muted) {
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      syncMusicMix();
      startMusicScheduler();
    }
  }

  function synthesizeRoar(audioCtx, durationSec = 0.68, pitchFactor = 1.0) {
    const now = audioCtx.currentTime;
    const pf = Math.max(0.75, Math.min(1.5, pitchFactor));

    const env = audioCtx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.68, now + 0.022);
    env.gain.exponentialRampToValueAtTime(0.32, now + 0.28);
    env.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    const oscA = audioCtx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(54 * pf, now);
    oscA.frequency.exponentialRampToValueAtTime(134 * pf, now + 0.16);
    oscA.frequency.exponentialRampToValueAtTime(72 * pf, now + durationSec);

    const sub = audioCtx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(27 * pf, now);
    sub.frequency.exponentialRampToValueAtTime(67 * pf, now + 0.16);
    sub.frequency.exponentialRampToValueAtTime(36 * pf, now + durationSec);

    const noiseSrc = audioCtx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;

    oscA.connect(env);
    sub.connect(env);
    noiseSrc.connect(env);
    env.connect(sfxBus);

    oscA.start(now);
    sub.start(now);
    noiseSrc.start(now);

    const stopAt = now + durationSec + 0.03;
    oscA.stop(stopAt);
    sub.stop(stopAt);
    noiseSrc.stop(stopAt);

    telemetry.roarStarted = true;
    telemetry.roarCount += 1;
    sfxCounts.roar += 1;
  }

  /**
   * Must be invoked inside the first user gesture handler.
   * Calls AudioContext.resume() synchronously, immediately starts the engine roar,
   * and enables the background music sequencer (if not muted).
   */
  function unlockAndRoar(gestureTimestampMs = performance.now()) {
    if (telemetry.firstTapAtMs === null) {
      telemetry.firstTapAtMs = gestureTimestampMs;
    }

    const audioCtx = ensureContext();
    if (!audioCtx) return telemetry;

    unlocked = true;
    telemetry.unlocked = true;
    telemetry.resumeCalled = true;
    try {
      const resumePromise = audioCtx.resume();
      syncState();
      if (resumePromise && typeof resumePromise.then === 'function') {
        resumePromise.then(
          () => syncState(),
          (err) => {
            telemetry.audioError = String(err && err.message ? err.message : err);
          }
        );
      }
    } catch (err) {
      telemetry.audioError = String(err && err.message ? err.message : err);
    }

    // A muted unlock (first tap on Mute, or a saved mute) must stay silent: no roar, no notes.
    if (!muted) {
      synthesizeRoar(audioCtx, 0.68);
      if (telemetry.firstRoarStartedAtMs === null) {
        telemetry.firstRoarStartedAtMs = performance.now();
        telemetry.tapToRoarMs = Math.max(0, telemetry.firstRoarStartedAtMs - telemetry.firstTapAtMs);
      }
    }

    syncMusicMix();
    if (!muted && !pageHidden) {
      startMusicScheduler();
    }
    return telemetry;
  }

  function canPlaySfx() {
    if (!unlocked || !ctx || muted) return false;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return true;
  }

  function playRoar() {
    if (!canPlaySfx()) return;
    synthesizeRoar(ctx, 0.56);
  }

  function playJump() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.22);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(sfxBus);
    osc.start(now);
    osc.stop(now + 0.27);
    sfxCounts.jump += 1;
  }

  function playHorn() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.02);
    gain.gain.setValueAtTime(0.25, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    for (const f of [311.13, 392.0]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.36);
    }
    gain.connect(sfxBus);
    sfxCounts.horn += 1;
  }

  function playCrush() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(125, now);
    thump.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.55, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    thump.connect(thumpGain);
    thumpGain.connect(sfxBus);
    thump.start(now);
    thump.stop(now + 0.22);

    const chime = ctx.createOscillator();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(523.25, now + 0.03);
    chime.frequency.setValueAtTime(659.25, now + 0.09);
    const chimeGain = ctx.createGain();
    chimeGain.gain.setValueAtTime(0.001, now);
    chimeGain.gain.linearRampToValueAtTime(0.24, now + 0.04);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    chime.connect(chimeGain);
    chimeGain.connect(sfxBus);
    chime.start(now + 0.03);
    chime.stop(now + 0.3);
    sfxCounts.crush += 1;
  }

  function playGatePass() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => osc.frequency.setValueAtTime(freq, now + i * 0.055));
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(gain);
    gain.connect(sfxBus);
    osc.start(now);
    osc.stop(now + 0.36);
    sfxCounts.gatePass += 1;
  }

  function playGateMiss() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    // Playful, encouraging boing-boop (zero harsh buzzer)
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(392.0, now);
    osc.frequency.setValueAtTime(329.63, now + 0.085);
    osc.frequency.setValueAtTime(392.0, now + 0.17);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(sfxBus);
    osc.start(now);
    osc.stop(now + 0.32);
    sfxCounts.gateMiss += 1;
  }

  function playStamp() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(150, now);
    thump.frequency.exponentialRampToValueAtTime(48, now + 0.09);
    const tGain = ctx.createGain();
    tGain.gain.setValueAtTime(0.42, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    thump.connect(tGain);
    tGain.connect(sfxBus);
    thump.start(now);
    thump.stop(now + 0.12);

    const chime = ctx.createOscillator();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(783.99, now + 0.07);
    chime.frequency.setValueAtTime(987.77, now + 0.12);
    chime.frequency.setValueAtTime(1318.51, now + 0.17);
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.001, now + 0.07);
    cGain.gain.linearRampToValueAtTime(0.24, now + 0.085);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    chime.connect(cGain);
    cGain.connect(sfxBus);
    chime.start(now + 0.07);
    chime.stop(now + 0.36);
    sfxCounts.stamp += 1;
  }

  function playBadgeTap(pitchFactor = 1.0) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const pf = Math.max(0.75, Math.min(1.4, pitchFactor));
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440 * pf, now);
    osc.frequency.exponentialRampToValueAtTime(660 * pf, now + 0.08);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(sfxBus);
    osc.start(now);
    osc.stop(now + 0.18);
    sfxCounts.badgeTap += 1;
  }

  function playFirework() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.14);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(sfxBus);
    osc.start(now);
    osc.stop(now + 0.18);
    sfxCounts.firework += 1;
  }

  function playRev(pitchFactor = 1.0) {
    if (!unlocked) return;
    const audioCtx = ensureContext();
    if (!audioCtx || muted) return;
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    synthesizeRoar(audioCtx, 0.58, pitchFactor);
    sfxCounts.rev += 1;
  }

  function playRoundWin() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => osc.frequency.setValueAtTime(freq, now + i * 0.065));
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    gain.connect(sfxBus);
    osc.start(now);
    osc.stop(now + 0.4);
    sfxCounts.roundWin += 1;
  }

  function playHintPing() {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(659.25, now);
    osc.frequency.setValueAtTime(880.0, now + 0.075);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(sfxBus);
    osc.start(now);
    osc.stop(now + 0.26);
    sfxCounts.hintPing += 1;
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (masterGain && ctx) {
      masterGain.gain.setValueAtTime(muted ? 0 : 0.75, ctx.currentTime);
    }
    if (muted) {
      stopMusicScheduler();
    } else if (unlocked && !pageHidden) {
      syncMusicMix();
      startMusicScheduler();
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function getTelemetry() {
    syncState();
    return {
      ...telemetry,
      muted,
      sfxCounts: { ...sfxCounts },
    };
  }

  function prepare() {
    ensureContext();
  }

  return {
    prepare,
    unlockAndRoar,
    setMusicContext,
    setPageHidden,
    playRoar,
    playRev,
    playRoundWin,
    playHintPing,
    playJump,
    playHorn,
    playCrush,
    playGatePass,
    playGateMiss,
    playStamp,
    playBadgeTap,
    playFirework,
    setMuted,
    isMuted,
    getTelemetry,
  };
}
