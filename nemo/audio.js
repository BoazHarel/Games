(function () {
  'use strict';

  const NEMO = (globalThis.NEMO = globalThis.NEMO || {});

  const MASTER_GAIN = 0.46;
  const LOWPASS_HZ = 6500;
  const DELAY_TIME = 0.22;
  const DELAY_FEEDBACK = 0.24;
  const DELAY_LOWPASS_HZ = 1800;
  const DELAY_WET_GAIN = 0.26;
  const NOISE_DURATION_SEC = 1.5;

  // 16-note ascending C Lydian / pentatonic scale for shell chimes
  const SHELL_SCALE = [
    60, 62, 64, 66, 67, 69, 71, 72,
    74, 76, 78, 79, 81, 83, 84, 86,
  ];

  // 8 ascending dreamy celesta chords for jellyfish bounces
  const JELLY_CHORDS = [
    [60, 64, 67, 71],
    [62, 65, 69, 72],
    [64, 67, 71, 74],
    [65, 69, 72, 76],
    [67, 71, 74, 79],
    [69, 72, 76, 81],
    [71, 74, 79, 83],
    [72, 76, 79, 84],
  ];

  const VALID_THEMES = {
    hub: true,
    reef: true,
    sharks: true,
    jelly: true,
    eac: true,
    tank: true,
  };

  let ctx = null;
  let masterGain = null;
  let masterLowpass = null;
  let delayNode = null;
  let delayFilter = null;
  let delayFeedbackGain = null;
  let delayWetGain = null;
  let noiseBuffer = null;

  let muted = false;
  let currentTheme = null;
  let musicTimer = null;
  let musicStep = 0;
  let musicGen = 0;
  let sharkIntensity = 0;

  function getAudioContextCtor() {
    return globalThis.AudioContext || globalThis.webkitAudioContext || null;
  }

  function clamp(val, min, max) {
    if (typeof val !== 'number' || Number.isNaN(val)) return min;
    return Math.max(min, Math.min(max, val));
  }

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function createFilteredNoiseBuffer(audioCtx) {
    const length = Math.max(1, Math.floor(audioCtx.sampleRate * NOISE_DURATION_SEC));
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);

    // Paul Kellet pink-noise approximation for warm aquatic noise
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    let peak = 0.001;

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;

      // Blend mostly pink with a hint of soft white for airy bubble fizz
      const sample = pink * 0.82 + white * 0.18;
      data[i] = sample;
      const abs = Math.abs(sample);
      if (abs > peak) peak = abs;
    }

    const norm = 0.9 / peak;
    for (let i = 0; i < length; i++) {
      data[i] *= norm;
    }

    return buffer;
  }

  function updateMasterGain(immediate) {
    if (!ctx || !masterGain) return;
    const target = muted ? 0 : MASTER_GAIN;
    try {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      if (immediate) {
        masterGain.gain.setValueAtTime(target, now);
      } else {
        masterGain.gain.setTargetAtTime(target, now, 0.025);
      }
    } catch (_) {
      masterGain.gain.value = target;
    }
  }

  function init() {
    const Ctor = getAudioContextCtor();
    if (!Ctor) return;

    try {
      if (!ctx) {
        ctx = new Ctor();

        masterGain = ctx.createGain();
        masterGain.gain.value = muted ? 0 : MASTER_GAIN;

        masterLowpass = ctx.createBiquadFilter();
        masterLowpass.type = 'lowpass';
        masterLowpass.frequency.value = LOWPASS_HZ;
        masterLowpass.Q.value = 0.5;

        delayNode = ctx.createDelay(1.0);
        delayNode.delayTime.value = DELAY_TIME;

        delayFilter = ctx.createBiquadFilter();
        delayFilter.type = 'lowpass';
        delayFilter.frequency.value = DELAY_LOWPASS_HZ;
        delayFilter.Q.value = 0.5;

        delayFeedbackGain = ctx.createGain();
        delayFeedbackGain.gain.value = DELAY_FEEDBACK;

        delayWetGain = ctx.createGain();
        delayWetGain.gain.value = DELAY_WET_GAIN;

        // Dry path: masterGain -> soft lowpass -> destination
        masterGain.connect(masterLowpass);
        masterLowpass.connect(ctx.destination);

        // Wet underwater delay send: masterGain -> delay -> 1800Hz LP -> feedback + destination
        masterGain.connect(delayNode);
        delayNode.connect(delayFilter);
        delayFilter.connect(delayFeedbackGain);
        delayFeedbackGain.connect(delayNode);
        delayFilter.connect(delayWetGain);
        delayWetGain.connect(ctx.destination);

        noiseBuffer = createFilteredNoiseBuffer(ctx);
      }

      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume().catch(() => {});
      }

      updateMasterGain(false);
    } catch (_) {
      // Ignore AudioContext startup restrictions safely
    }

    if (currentTheme && !muted && !musicTimer && ctx) {
      scheduleMusicLoop(currentTheme);
    }
  }

  function clearMusicTimer() {
    musicGen++;
    if (musicTimer !== null) {
      clearTimeout(musicTimer);
      musicTimer = null;
    }
  }

  function isMuted() {
    return muted;
  }

  function setMuted(bool) {
    const next = Boolean(bool);
    if (next === muted) return;
    muted = next;
    updateMasterGain(false);

    if (muted) {
      clearMusicTimer();
    } else if (currentTheme && ctx && !musicTimer) {
      scheduleMusicLoop(currentTheme);
    }
  }

  function toggleMute() {
    setMuted(!muted);
    return muted;
  }

  // --- Core Warm Synthesis Primitives ---

  function playTone(opts) {
    if (!ctx || !masterGain || muted) return;
    const now = ctx.currentTime + (opts.delay || 0);
    const dur = Math.max(0.02, opts.dur || 0.25);
    const attack = Math.max(0.004, opts.attack != null ? opts.attack : 0.012);
    const gainPeak = opts.gain != null ? opts.gain : 0.14;
    const freq = Math.max(20, opts.freq || 440);
    const type = opts.type || 'sine';

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    if (opts.freqEnd != null) {
      const targetFreq = Math.max(20, opts.freqEnd);
      if (opts.expPitch) {
        osc.frequency.exponentialRampToValueAtTime(targetFreq, now + dur);
      } else {
        osc.frequency.linearRampToValueAtTime(targetFreq, now + dur);
      }
    }

    if (opts.freqMid != null) {
      const midTime = now + dur * (opts.midRatio != null ? opts.midRatio : 0.45);
      const midFreq = Math.max(20, opts.freqMid);
      if (opts.expPitch) {
        osc.frequency.exponentialRampToValueAtTime(midFreq, midTime);
        if (opts.freqEnd != null) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), now + dur);
        }
      } else {
        osc.frequency.linearRampToValueAtTime(midFreq, midTime);
        if (opts.freqEnd != null) {
          osc.frequency.linearRampToValueAtTime(Math.max(20, opts.freqEnd), now + dur);
        }
      }
    }

    let head = osc;
    if (opts.filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = opts.filterType || 'lowpass';
      filter.frequency.setValueAtTime(opts.filterFreq, now);
      if (opts.filterQ != null) filter.Q.value = opts.filterQ;
      if (opts.filterEnd != null) {
        filter.frequency.exponentialRampToValueAtTime(
          Math.max(30, opts.filterEnd),
          now + dur
        );
      }
      head.connect(filter);
      head = filter;
    }

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gainPeak, now + Math.min(attack, dur * 0.45));
    if (opts.hold != null && opts.hold > 0) {
      env.gain.setValueAtTime(gainPeak, now + Math.min(dur * 0.7, attack + opts.hold));
    }
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    head.connect(env);
    env.connect(masterGain);

    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  function playNoise(opts) {
    if (!ctx || !masterGain || !noiseBuffer || muted) return;
    const now = ctx.currentTime + (opts.delay || 0);
    const dur = Math.max(0.03, opts.dur || 0.25);
    const attack = Math.max(0.005, opts.attack != null ? opts.attack : 0.02);
    const gainPeak = opts.gain != null ? opts.gain : 0.12;

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = dur > NOISE_DURATION_SEC;

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType || 'bandpass';
    filter.frequency.setValueAtTime(Math.max(30, opts.filterFreq || 600), now);
    filter.Q.value = opts.filterQ != null ? opts.filterQ : 1.4;
    if (opts.filterEnd != null) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(30, opts.filterEnd),
        now + dur
      );
    }

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gainPeak, now + Math.min(attack, dur * 0.4));
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(env);
    env.connect(masterGain);

    const offset = Math.random() * Math.max(0.01, NOISE_DURATION_SEC - Math.min(dur, NOISE_DURATION_SEC * 0.5));
    src.start(now, offset);
    src.stop(now + dur + 0.03);
  }

  // --- Acoustic & Musical Instrument Voices ---

  function playMarimba(freq, dur, gain, delay) {
    playTone({
      type: 'sine',
      freq: freq,
      dur: dur || 0.36,
      attack: 0.005,
      gain: gain || 0.15,
      delay: delay || 0,
    });
    // Soft wooden 4th harmonic mallet bloom
    playTone({
      type: 'triangle',
      freq: freq * 3.98,
      dur: 0.04,
      attack: 0.002,
      gain: (gain || 0.15) * 0.22,
      delay: delay || 0,
      filterFreq: 3200,
    });
  }

  function playHarp(freq, dur, gain, delay) {
    playTone({
      type: 'triangle',
      freq: freq,
      dur: dur || 0.65,
      attack: 0.008,
      gain: gain || 0.11,
      delay: delay || 0,
      filterFreq: Math.min(4800, freq * 3.5),
      filterEnd: Math.max(180, freq * 1.25),
    });
    playTone({
      type: 'sine',
      freq: freq * 2,
      dur: (dur || 0.65) * 0.45,
      attack: 0.008,
      gain: (gain || 0.11) * 0.28,
      delay: delay || 0,
    });
  }

  function playCelesta(freq, dur, gain, delay) {
    const g = gain || 0.095;
    const d = dur || 0.72;
    playTone({
      type: 'sine',
      freq: freq,
      dur: d,
      attack: 0.006,
      gain: g,
      delay: delay || 0,
    });
    playTone({
      type: 'sine',
      freq: freq * 2,
      dur: d * 0.6,
      attack: 0.006,
      gain: g * 0.3,
      delay: delay || 0,
    });
    playTone({
      type: 'sine',
      freq: freq * 3,
      dur: d * 0.28,
      attack: 0.004,
      gain: g * 0.12,
      delay: delay || 0,
    });
  }

  function playPad(freq, dur, gain, delay) {
    const g = gain || 0.055;
    const d = dur || 1.8;
    const atk = Math.min(0.45, d * 0.35);
    playTone({
      type: 'sine',
      freq: freq,
      dur: d,
      attack: atk,
      hold: d * 0.25,
      gain: g,
      delay: delay || 0,
    });
    playTone({
      type: 'sine',
      freq: freq * 1.003,
      dur: d,
      attack: atk,
      hold: d * 0.25,
      gain: g * 0.75,
      delay: delay || 0,
    });
  }

  function playPizz(freq, dur, gain, delay) {
    playTone({
      type: 'triangle',
      freq: freq,
      dur: dur || 0.18,
      attack: 0.004,
      gain: gain || 0.11,
      delay: delay || 0,
      filterFreq: Math.min(2600, freq * 3.2),
      filterEnd: Math.max(120, freq * 1.1),
    });
  }

  function playSurferBass(freq, dur, gain, delay) {
    const g = gain || 0.14;
    const d = dur || 0.28;
    playTone({
      type: 'triangle',
      freq: freq,
      dur: d,
      attack: 0.008,
      gain: g,
      delay: delay || 0,
      filterFreq: 520,
      filterEnd: 180,
    });
    playTone({
      type: 'sine',
      freq: freq,
      dur: d * 1.05,
      attack: 0.008,
      gain: g * 0.8,
      delay: delay || 0,
    });
  }

  function playXylo(freq, dur, gain, delay) {
    const g = gain || 0.11;
    playTone({
      type: 'sine',
      freq: freq,
      dur: dur || 0.24,
      attack: 0.003,
      gain: g,
      delay: delay || 0,
    });
    playTone({
      type: 'sine',
      freq: freq * 3,
      dur: 0.035,
      attack: 0.002,
      gain: g * 0.25,
      delay: delay || 0,
    });
  }

  function playCelloPulse(freq, dur, gain, delay) {
    const g = gain || 0.2;
    const d = dur || 0.28;
    // Deep warm resonant bowed cello/tuba blend
    playTone({
      type: 'sine',
      freq: freq,
      dur: d,
      attack: 0.018,
      gain: g,
      delay: delay || 0,
    });
    playTone({
      type: 'sawtooth',
      freq: freq * 2,
      dur: d * 0.92,
      attack: 0.024,
      gain: g * 0.45,
      delay: delay || 0,
      filterFreq: 360,
      filterEnd: 130,
      filterQ: 1.5,
    });
  }

  function playBubblePop(freqStart, freqEnd, dur, gain, delay) {
    playTone({
      type: 'sine',
      freq: freqStart,
      freqEnd: freqEnd,
      expPitch: true,
      dur: dur || 0.07,
      attack: 0.004,
      gain: gain || 0.09,
      delay: delay || 0,
    });
  }

  // --- Adaptive Music Sequencer ---

  // Hub & Reef: Thomas-Newman-inspired C/F Lydian marimba + harp + warm pad
  const LYDIAN_HUB_ARP = [60, 64, 67, 71, 74, 71, 67, 64, 65, 69, 72, 76, 79, 76, 72, 69];
  const LYDIAN_HUB_MARIMBA = [72, 0, 76, 74, 71, 0, 74, 72, 74, 0, 79, 76, 72, 0, 69, 0];
  const LYDIAN_HUB_PAD = [48, 53]; // C3, F3

  const LYDIAN_REEF_ARP = [65, 69, 72, 76, 79, 76, 72, 69, 60, 64, 67, 71, 74, 71, 67, 64];
  const LYDIAN_REEF_MARIMBA = [76, 74, 72, 0, 79, 76, 74, 0, 76, 79, 81, 0, 79, 74, 72, 0];
  const LYDIAN_REEF_PAD = [53, 48]; // F3, C3

  // Jelly: Dreamy celesta & glass-harp pentatonic arpeggios
  const JELLY_ARP = [65, 69, 72, 76, 79, 81, 79, 76, 62, 65, 69, 72, 76, 79, 76, 72];
  const JELLY_BELLS = [84, 0, 0, 81, 0, 0, 79, 0, 86, 0, 0, 81, 0, 0, 76, 0];
  const JELLY_PAD = [53, 50]; // F3, D3

  // EAC: Joyful tropical marimba + surfer acoustic bass groove
  const EAC_BASS = [43, 0, 50, 47, 43, 0, 50, 47, 48, 0, 55, 52, 45, 0, 52, 50];
  const EAC_MARIMBA = [71, 74, 79, 0, 76, 74, 71, 74, 72, 76, 79, 0, 74, 71, 67, 0];
  const EAC_HARP = [67, 0, 74, 0, 71, 0, 74, 0, 72, 0, 76, 0, 69, 0, 74, 0];

  // Tank: Playful bubbly pizzicato & xylophone aquarium melody
  const TANK_PIZZ = [60, 67, 64, 67, 65, 69, 67, 64, 62, 67, 65, 67, 64, 60, 67, 60];
  const TANK_XYLO = [72, 0, 76, 79, 0, 76, 74, 0, 77, 0, 74, 72, 71, 0, 72, 0];

  function scheduleMusicLoop(theme) {
    clearMusicTimer();
    if (!ctx || muted || !VALID_THEMES[theme]) return;

    const gen = musicGen;

    function tick() {
      if (gen !== musicGen || muted || !ctx || currentTheme !== theme) return;

      let nextMs = 260;

      if (theme === 'hub' || theme === 'reef') {
        const isReef = theme === 'reef';
        const arp = isReef ? LYDIAN_REEF_ARP : LYDIAN_HUB_ARP;
        const mar = isReef ? LYDIAN_REEF_MARIMBA : LYDIAN_HUB_MARIMBA;
        const pad = isReef ? LYDIAN_REEF_PAD : LYDIAN_HUB_PAD;
        const idx = musicStep % arp.length;

        if (idx % 8 === 0) {
          const padNote = pad[Math.floor(idx / 8) % pad.length];
          playPad(midiToFreq(padNote), 2.1, 0.055, 0);
          playPad(midiToFreq(padNote + 7), 2.1, 0.032, 0.04);
        }

        playHarp(midiToFreq(arp[idx]), 0.62, 0.065, 0);

        const mNote = mar[idx];
        if (mNote) {
          playMarimba(midiToFreq(mNote), 0.34, 0.095, 0.01);
        }

        nextMs = isReef ? 225 : 265;
      } else if (theme === 'sharks') {
        if (sharkIntensity <= 0.05) {
          // Stealthy eerie underwater sonar pings + soft tiptoe pizzicato
          const tiptoe = [52, 0, 55, 0, 59, 0, 53, 0]; // E3, G3, B3, F3
          const idx = musicStep % tiptoe.length;
          if (idx === 0) {
            // Quiet resonant sonar ping
            playTone({
              type: 'sine',
              freq: midiToFreq(76), // E5
              dur: 0.95,
              attack: 0.01,
              gain: 0.055,
            });
          }
          if (tiptoe[idx]) {
            playPizz(midiToFreq(tiptoe[idx]), 0.16, 0.065, 0);
          }
          nextMs = 360;
        } else {
          // Chase active! Iconic deep semitone "DUN-DUN... DUN-DUN" (E1 -> F1)
          const t = clamp((sharkIntensity - 0.05) / 0.95, 0, 1);
          const pairGapSec = 0.22 - t * 0.1; // 0.22s down to 0.12s
          const cycleMs = Math.round(640 - t * 370); // 640ms down to 270ms

          const pulseDur = Math.max(0.14, pairGapSec * 0.92);
          const level = 0.16 + t * 0.07;

          playCelloPulse(midiToFreq(28), pulseDur, level, 0); // E1
          playCelloPulse(midiToFreq(29), pulseDur * 1.15, level * 1.08, pairGapSec); // F1

          if (t > 0.45 && musicStep % 2 === 1) {
            // Subtle anxious pizzicato pulse on high intensity
            playPizz(midiToFreq(52), 0.12, 0.05, 0.02);
          }

          nextMs = cycleMs;
        }
      } else if (theme === 'jelly') {
        const idx = musicStep % JELLY_ARP.length;
        if (idx % 8 === 0) {
          const padNote = JELLY_PAD[Math.floor(idx / 8) % JELLY_PAD.length];
          playPad(midiToFreq(padNote), 2.3, 0.055, 0);
          playPad(midiToFreq(padNote + 12), 2.3, 0.025, 0.06);
        }

        playCelesta(midiToFreq(JELLY_ARP[idx]), 0.78, 0.058, 0);
        const bell = JELLY_BELLS[idx];
        if (bell) {
          playCelesta(midiToFreq(bell), 1.05, 0.075, 0.02);
        }
        nextMs = 260;
      } else if (theme === 'eac') {
        const idx = musicStep % EAC_BASS.length;
        if (EAC_BASS[idx]) {
          playSurferBass(midiToFreq(EAC_BASS[idx]), 0.26, 0.13, 0);
        }
        if (EAC_MARIMBA[idx]) {
          playMarimba(midiToFreq(EAC_MARIMBA[idx]), 0.28, 0.105, 0);
        }
        if (EAC_HARP[idx]) {
          playHarp(midiToFreq(EAC_HARP[idx]), 0.36, 0.05, 0.02);
        }
        nextMs = 190;
      } else if (theme === 'tank') {
        const idx = musicStep % TANK_PIZZ.length;
        playPizz(midiToFreq(TANK_PIZZ[idx]), 0.17, 0.085, 0);
        if (TANK_XYLO[idx]) {
          playXylo(midiToFreq(TANK_XYLO[idx]), 0.24, 0.085, 0.01);
        }
        if (idx % 6 === 3) {
          playBubblePop(540 + (idx * 25), 860 + (idx * 20), 0.06, 0.035, 0.03);
        }
        nextMs = 220;
      }

      musicStep++;
      if (gen === musicGen && !muted && currentTheme === theme) {
        musicTimer = setTimeout(tick, nextMs);
      }
    }

    tick();
  }

  function startMusic(theme) {
    if (!VALID_THEMES[theme]) return;
    if (theme === currentTheme) return;

    currentTheme = theme;
    musicStep = 0;
    clearMusicTimer();

    if (!muted && ctx) {
      scheduleMusicLoop(theme);
    }
  }

  function stopMusic() {
    currentTheme = null;
    clearMusicTimer();
  }

  function setSharkIntensity(t) {
    const next = clamp(t, 0, 1);
    const prev = sharkIntensity;
    sharkIntensity = next;

    // If crossing between stealth (<=0.05) and chase (>0.05) while sharks theme is active,
    // reset timer promptly so the iconic semitone pulse kicks in right away.
    if (
      currentTheme === 'sharks' &&
      !muted &&
      ctx &&
      ((prev <= 0.05 && next > 0.05) || (prev > 0.05 && next <= 0.05))
    ) {
      scheduleMusicLoop('sharks');
    }
  }

  // --- 23 Warm Tactile Sound Effects ---

  function sfx(name, arg) {
    if (!ctx || !masterGain || muted) return;

    switch (name) {
      case 'swim': {
        // Soft bubbly water droplet + silky fin swish
        playNoise({
          filterType: 'bandpass',
          filterFreq: 380,
          filterEnd: 240,
          filterQ: 1.2,
          dur: 0.16,
          attack: 0.025,
          gain: 0.065,
        });
        playBubblePop(380, 670, 0.065, 0.06, 0.02);
        break;
      }

      case 'hop': {
        // Springy dolphin-leap marimba swoop up + fizzy bubbles
        playTone({
          type: 'sine',
          freq: 330,
          freqEnd: 740,
          expPitch: true,
          dur: 0.18,
          attack: 0.008,
          gain: 0.13,
        });
        playMarimba(659.25, 0.22, 0.11, 0.04);
        playBubblePop(520, 920, 0.055, 0.06, 0.05);
        playBubblePop(660, 1140, 0.055, 0.05, 0.095);
        break;
      }

      case 'spin': {
        // Sparkling bubble-dash whoosh + twinkling upper harp harmonics
        playNoise({
          filterType: 'bandpass',
          filterFreq: 480,
          filterEnd: 1600,
          filterQ: 1.6,
          dur: 0.26,
          attack: 0.02,
          gain: 0.09,
        });
        const notes = [84, 88, 91, 95]; // C6 E6 G6 B6
        for (let i = 0; i < notes.length; i++) {
          playHarp(midiToFreq(notes[i]), 0.34, 0.075, i * 0.036);
        }
        break;
      }

      case 'shell': {
        // Warm kalimba/harp chime on 16-note ascending Lydian/pentatonic scale
        const n = Math.floor(Number(arg) || 0);
        const idx = ((n % 16) + 16) % 16;
        const freq = midiToFreq(SHELL_SCALE[idx]);
        playMarimba(freq, 0.42, 0.15, 0);
        playHarp(freq * 2, 0.48, 0.06, 0.012);
        break;
      }

      case 'clam': {
        // Bubbly hollow pop + shimmering 3-note warm chord
        playBubblePop(210, 560, 0.09, 0.14, 0);
        const chord = [72, 76, 79]; // C5 E5 G5
        for (let i = 0; i < chord.length; i++) {
          playCelesta(midiToFreq(chord[i]), 0.55, 0.085, 0.04 + i * 0.035);
        }
        break;
      }

      case 'anemone': {
        // Ticklish upward harp glissando + giggling bubble chirps
        const gliss = [67, 69, 72, 74, 76, 79];
        for (let i = 0; i < gliss.length; i++) {
          playHarp(midiToFreq(gliss[i]), 0.32, 0.07, i * 0.028);
        }
        playBubblePop(620, 980, 0.055, 0.075, 0.11);
        playBubblePop(740, 1180, 0.055, 0.07, 0.165);
        playBubblePop(820, 1320, 0.06, 0.065, 0.22);
        break;
      }

      case 'peek': {
        // Cute soft woodwind rustle + tiny inquisitive upward blip
        playNoise({
          filterType: 'bandpass',
          filterFreq: 850,
          filterEnd: 1200,
          filterQ: 2.0,
          dur: 0.14,
          attack: 0.02,
          gain: 0.055,
        });
        playTone({
          type: 'sine',
          freq: 510,
          freqEnd: 740,
          expPitch: true,
          dur: 0.11,
          attack: 0.012,
          gain: 0.1,
          delay: 0.04,
        });
        break;
      }

      case 'friend': {
        // Joyful melodic creature chirp-giggle ("blub-blub-wheee!") + 4-note celebration trill
        playBubblePop(420, 680, 0.065, 0.11, 0);
        playBubblePop(480, 790, 0.065, 0.11, 0.075);
        playTone({
          type: 'sine',
          freq: 580,
          freqMid: 980,
          freqEnd: 880,
          expPitch: true,
          dur: 0.18,
          attack: 0.012,
          gain: 0.12,
          delay: 0.15,
        });
        const trill = [72, 76, 79, 84]; // C5 E5 G5 C6
        for (let i = 0; i < trill.length; i++) {
          playCelesta(midiToFreq(trill[i]), 0.36, 0.085, 0.26 + i * 0.055);
        }
        break;
      }

      case 'jelly': {
        // Deep rubbery water-drum BOING + ascending shimmering celesta chord indexed by (arg || 0) % 8
        const n = Math.floor(Number(arg) || 0);
        const idx = ((n % 8) + 8) % 8;
        playTone({
          type: 'sine',
          freq: 92,
          freqMid: 240,
          freqEnd: 138,
          midRatio: 0.32,
          expPitch: true,
          dur: 0.28,
          attack: 0.008,
          gain: 0.22,
        });
        playTone({
          type: 'triangle',
          freq: 184,
          freqEnd: 310,
          expPitch: true,
          dur: 0.16,
          attack: 0.006,
          gain: 0.09,
          filterFreq: 900,
        });
        const chord = JELLY_CHORDS[idx];
        for (let i = 0; i < chord.length; i++) {
          playCelesta(midiToFreq(chord[i]), 0.56, 0.075, 0.03 + i * 0.035);
        }
        break;
      }

      case 'moonfish': {
        // Magical shimmering glass-harp sweep
        const sweep = [72, 74, 76, 79, 81, 84, 88];
        for (let i = 0; i < sweep.length; i++) {
          playCelesta(midiToFreq(sweep[i]), 0.65, 0.068, i * 0.042);
        }
        playNoise({
          filterType: 'bandpass',
          filterFreq: 1600,
          filterEnd: 3200,
          filterQ: 2.2,
          dur: 0.36,
          attack: 0.05,
          gain: 0.045,
        });
        break;
      }

      case 'cannonLoad': {
        // Hollow wooden barrel thump + rising playful whirl
        playTone({
          type: 'triangle',
          freq: 145,
          freqEnd: 74,
          expPitch: true,
          dur: 0.16,
          attack: 0.005,
          gain: 0.2,
          filterFreq: 500,
        });
        playTone({
          type: 'triangle',
          freq: 190,
          freqEnd: 520,
          expPitch: true,
          dur: 0.24,
          attack: 0.02,
          gain: 0.09,
          delay: 0.06,
          filterFreq: 1200,
        });
        break;
      }

      case 'cannonFire': {
        // Big exciting underwater FWOOMP! bubble-cannon blast + rising brassy-warm chime
        playTone({
          type: 'sine',
          freq: 165,
          freqEnd: 46,
          expPitch: true,
          dur: 0.34,
          attack: 0.006,
          gain: 0.26,
        });
        playNoise({
          filterType: 'lowpass',
          filterFreq: 950,
          filterEnd: 160,
          filterQ: 0.9,
          dur: 0.38,
          attack: 0.01,
          gain: 0.18,
        });
        playBubblePop(320, 740, 0.07, 0.09, 0.08);
        playBubblePop(440, 920, 0.07, 0.08, 0.14);
        playMarimba(midiToFreq(60), 0.32, 0.11, 0.08);
        playMarimba(midiToFreq(67), 0.36, 0.12, 0.15);
        playHarp(midiToFreq(72), 0.5, 0.1, 0.22);
        break;
      }

      case 'sharkReveal': {
        // Creaking wooden ship hull groan + dramatic deep sub-bass/low-brass sting
        playTone({
          type: 'sawtooth',
          freq: 118,
          freqMid: 102,
          freqEnd: 92,
          dur: 0.48,
          attack: 0.04,
          gain: 0.085,
          filterFreq: 420,
          filterEnd: 240,
          filterQ: 3.0,
        });
        playCelloPulse(midiToFreq(28), 0.65, 0.22, 0.1); // E1
        playCelloPulse(midiToFreq(35), 0.6, 0.14, 0.12); // B1
        playCelloPulse(midiToFreq(40), 0.58, 0.1, 0.14); // E2
        break;
      }

      case 'sharkWindup': {
        // Tense low rumbling growl-swell before Bruce lunges
        playNoise({
          filterType: 'lowpass',
          filterFreq: 110,
          filterEnd: 260,
          filterQ: 1.5,
          dur: 0.42,
          attack: 0.08,
          gain: 0.13,
        });
        playTone({
          type: 'triangle',
          freq: 56,
          freqEnd: 105,
          expPitch: true,
          dur: 0.42,
          attack: 0.06,
          gain: 0.17,
          filterFreq: 260,
        });
        break;
      }

      case 'chomp': {
        // Crisp low jaw-clack + deep sub-bass underwater bubble shockwave
        playTone({
          type: 'triangle',
          freq: 360,
          freqEnd: 95,
          expPitch: true,
          dur: 0.09,
          attack: 0.002,
          gain: 0.2,
          filterFreq: 1400,
        });
        playNoise({
          filterType: 'bandpass',
          filterFreq: 520,
          filterEnd: 140,
          filterQ: 1.2,
          dur: 0.14,
          attack: 0.004,
          gain: 0.13,
        });
        playTone({
          type: 'sine',
          freq: 92,
          freqEnd: 36,
          expPitch: true,
          dur: 0.32,
          attack: 0.006,
          gain: 0.24,
        });
        break;
      }

      case 'sharkSafe': {
        // Comical friendly tuba "oops" bloop + springy golden bubble-pop launch
        playTone({
          type: 'sawtooth',
          freq: 165,
          freqMid: 112,
          freqEnd: 175,
          midRatio: 0.55,
          dur: 0.26,
          attack: 0.015,
          gain: 0.12,
          filterFreq: 380,
          filterEnd: 280,
        });
        playBubblePop(460, 880, 0.07, 0.1, 0.16);
        playCelesta(midiToFreq(79), 0.42, 0.1, 0.2);
        playCelesta(midiToFreq(84), 0.5, 0.11, 0.26);
        break;
      }

      case 'sharkBonk': {
        // Hilarious hollow metal-pipe CLANG-BONK! + wobbling dizzy vibraphone spin
        const pipePartials = [242, 378, 594];
        for (let i = 0; i < pipePartials.length; i++) {
          playTone({
            type: 'sine',
            freq: pipePartials[i],
            freqEnd: pipePartials[i] * 0.96,
            dur: 0.34,
            attack: 0.003,
            gain: 0.13 / (i + 1),
          });
        }
        const dizzy = [76, 79, 74, 77, 72];
        for (let i = 0; i < dizzy.length; i++) {
          playCelesta(midiToFreq(dizzy[i]), 0.24, 0.075, 0.12 + i * 0.07);
        }
        break;
      }

      case 'puffer': {
        // Funny rubber-balloon inflation fwoomp-BOING! for Bloat
        playNoise({
          filterType: 'bandpass',
          filterFreq: 260,
          filterEnd: 720,
          filterQ: 1.8,
          dur: 0.22,
          attack: 0.03,
          gain: 0.1,
        });
        playTone({
          type: 'sine',
          freq: 130,
          freqMid: 320,
          freqEnd: 225,
          midRatio: 0.62,
          expPitch: true,
          dur: 0.32,
          attack: 0.02,
          gain: 0.18,
        });
        playBubblePop(310, 620, 0.08, 0.08, 0.18);
        break;
      }

      case 'turtleBounce': {
        // Warm hollow shell knock + sunny surfer guitar/marimba chord
        playTone({
          type: 'triangle',
          freq: 270,
          freqEnd: 120,
          expPitch: true,
          dur: 0.11,
          attack: 0.003,
          gain: 0.19,
          filterFreq: 850,
        });
        const surferChord = [55, 59, 62, 66, 69]; // Gmaj9
        for (let i = 0; i < surferChord.length; i++) {
          playHarp(midiToFreq(surferChord[i]), 0.5, 0.075, 0.03 + i * 0.022);
        }
        break;
      }

      case 'volcanoRumble': {
        // Deep bubbling underwater rumble buildup
        playNoise({
          filterType: 'lowpass',
          filterFreq: 85,
          filterEnd: 220,
          filterQ: 1.4,
          dur: 0.65,
          attack: 0.1,
          gain: 0.16,
        });
        playTone({
          type: 'sine',
          freq: 52,
          freqEnd: 74,
          dur: 0.6,
          attack: 0.1,
          gain: 0.16,
        });
        for (let i = 0; i < 5; i++) {
          const base = 75 + i * 16;
          playBubblePop(base, base * 1.9, 0.08, 0.075, 0.06 + i * 0.1);
        }
        break;
      }

      case 'volcanoBlast': {
        // Massive joyful bubble-geyser eruption + soaring harp glissando + big splash
        playTone({
          type: 'sine',
          freq: 140,
          freqEnd: 38,
          expPitch: true,
          dur: 0.45,
          attack: 0.008,
          gain: 0.25,
        });
        playNoise({
          filterType: 'lowpass',
          filterFreq: 1800,
          filterEnd: 340,
          filterQ: 0.8,
          dur: 0.72,
          attack: 0.015,
          gain: 0.19,
        });
        const gliss = [60, 62, 64, 67, 69, 72, 76, 79, 84];
        for (let i = 0; i < gliss.length; i++) {
          playHarp(midiToFreq(gliss[i]), 0.6, 0.08, 0.06 + i * 0.042);
        }
        for (let i = 0; i < 4; i++) {
          playBubblePop(440 + i * 95, 860 + i * 110, 0.075, 0.06, 0.18 + i * 0.07);
        }
        break;
      }

      case 'win': {
        // Warm cinematic marimba/harp/pad victory fanfare
        playPad(midiToFreq(53), 1.6, 0.08, 0); // F3
        playPad(midiToFreq(55), 1.6, 0.07, 0.28); // G3
        playPad(midiToFreq(48), 2.1, 0.09, 0.56); // C3
        playPad(midiToFreq(60), 2.0, 0.06, 0.58); // C4

        const fanfare = [
          { m: 72, t: 0.0 },
          { m: 76, t: 0.14 },
          { m: 79, t: 0.28 },
          { m: 81, t: 0.42 },
          { m: 84, t: 0.58 },
        ];
        for (let i = 0; i < fanfare.length; i++) {
          const item = fanfare[i];
          playMarimba(midiToFreq(item.m), 0.55, 0.14, item.t);
          playHarp(midiToFreq(item.m), 0.75, 0.08, item.t + 0.01);
        }

        const topChord = [76, 79, 83, 84];
        for (let i = 0; i < topChord.length; i++) {
          playCelesta(midiToFreq(topChord[i]), 1.35, 0.08, 0.62 + i * 0.04);
        }
        break;
      }

      case 'tap': {
        // Soft, pleasant water-droplet UI bubble pop
        playBubblePop(520, 880, 0.048, 0.095, 0);
        break;
      }

      default:
        break;
    }
  }

  NEMO.Audio = {
    init: init,
    isMuted: isMuted,
    setMuted: setMuted,
    toggleMute: toggleMute,
    startMusic: startMusic,
    stopMusic: stopMusic,
    setSharkIntensity: setSharkIntensity,
    sfx: sfx,
  };
})();
