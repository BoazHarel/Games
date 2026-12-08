(function () {
  const NEMO = (globalThis.NEMO = globalThis.NEMO || {});

  const PREFERRED_VOICES = [
    'Samantha',
    'Google US English',
    'Microsoft Aria',
    'Microsoft Jenny',
    'Microsoft Zira',
    'Karen',
  ];

  const VOICE_TUNING = {
    nemo: { pitch: 1.42, rate: 1.05 },
    squirt: { pitch: 1.42, rate: 1.05 },
    friend: { pitch: 1.42, rate: 1.05 },
    dory: { pitch: 1.28, rate: 1.08 },
    marlin: { pitch: 1.0, rate: 1.0 },
    crush: { pitch: 0.86, rate: 0.92 },
    bruce: { pitch: 0.62, rate: 0.9 },
  };

  // 13-note rising C major pentatonic scale for pearl trails
  const PEARL_SCALE = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96, 98, 100];

  const MASTER_VOLUME = 0.45;

  let ctx = null;
  let masterGain = null;
  let noiseBuffer = null;
  let selectedVoice = null;
  let voiceListenerAttached = false;

  let mode = 2; // 2 = Music + SFX + Voice, 1 = Music + SFX, 0 = Mute
  let currentTheme = null;
  let musicTimer = null;
  let musicStep = 0;
  let musicGen = 0;
  let sharkIntensity = 0; // 0..1

  function getAudioContextCtor() {
    return globalThis.AudioContext || globalThis.webkitAudioContext || null;
  }

  function getSpeechSynthesis() {
    try {
      return typeof globalThis.speechSynthesis !== 'undefined'
        ? globalThis.speechSynthesis
        : null;
    } catch (_) {
      return null;
    }
  }

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function pickVoice() {
    const synth = getSpeechSynthesis();
    if (!synth || typeof synth.getVoices !== 'function') return null;

    let voices = [];
    try {
      voices = synth.getVoices() || [];
    } catch (_) {
      return null;
    }
    if (!voices.length) return null;

    for (let i = 0; i < PREFERRED_VOICES.length; i++) {
      const target = PREFERRED_VOICES[i].toLowerCase();
      const match = voices.find(
        (v) => v && v.name && v.name.toLowerCase().indexOf(target) !== -1
      );
      if (match) {
        selectedVoice = match;
        return selectedVoice;
      }
    }

    const english = voices.find(
      (v) => v && v.lang && v.lang.toLowerCase().indexOf('en') === 0
    );
    selectedVoice = english || voices[0] || null;
    return selectedVoice;
  }

  function createNoiseBuffer(audioCtx) {
    const length = audioCtx.sampleRate;
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function ensureMasterGainValue() {
    if (!ctx || !masterGain) return;
    const target = mode === 0 ? 0 : MASTER_VOLUME;
    try {
      masterGain.gain.setTargetAtTime(target, ctx.currentTime, 0.02);
    } catch (_) {
      masterGain.gain.value = target;
    }
  }

  function init() {
    const Ctor = getAudioContextCtor();
    if (Ctor) {
      try {
        if (!ctx) {
          ctx = new Ctor();
          masterGain = ctx.createGain();
          masterGain.gain.value = mode === 0 ? 0 : MASTER_VOLUME;
          masterGain.connect(ctx.destination);
          noiseBuffer = createNoiseBuffer(ctx);
        }
        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
          ctx.resume().catch(() => {});
        }
        ensureMasterGainValue();
      } catch (_) {
        // Ignore AudioContext initialization failures cleanly
      }
    }

    const synth = getSpeechSynthesis();
    if (synth) {
      pickVoice();
      if (!voiceListenerAttached && typeof synth.addEventListener === 'function') {
        voiceListenerAttached = true;
        try {
          synth.addEventListener('voiceschanged', pickVoice);
        } catch (_) {
          // Ignore
        }
      }
    }

    if (currentTheme && mode >= 1 && !musicTimer && ctx) {
      startSequencer(currentTheme);
    }
  }

  function hush() {
    const synth = getSpeechSynthesis();
    if (!synth || typeof synth.cancel !== 'function') return;
    try {
      synth.cancel();
    } catch (_) {
      // Ignore
    }
  }

  function clearMusicTimer() {
    musicGen++;
    if (musicTimer !== null) {
      clearTimeout(musicTimer);
      musicTimer = null;
    }
  }

  // --- Synthesis Primitives ---

  function playTone(opts) {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime + (opts.delay || 0);
    const dur = opts.dur || 0.25;
    const attack = opts.attack != null ? opts.attack : 0.01;
    const gainPeak = opts.gain != null ? opts.gain : 0.15;
    const freq = opts.freq || 440;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(freq, now);

    if (opts.freqEnd != null) {
      if (opts.expPitch) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, opts.freqEnd),
          now + dur
        );
      } else {
        osc.frequency.linearRampToValueAtTime(opts.freqEnd, now + dur);
      }
    }

    let outputNode = osc;
    if (opts.filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = opts.filterType || 'lowpass';
      filter.frequency.setValueAtTime(opts.filterFreq, now);
      if (opts.filterEnd != null) {
        filter.frequency.exponentialRampToValueAtTime(
          Math.max(40, opts.filterEnd),
          now + dur
        );
      }
      osc.connect(filter);
      outputNode = filter;
    }

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    outputNode.connect(g);
    g.connect(masterGain);

    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  function playMarimba(midi, gain, dur, delay) {
    const freq = midiToFreq(midi);
    const d = dur || 0.28;
    const g = gain != null ? gain : 0.14;
    const del = delay || 0;
    playTone({
      freq,
      type: 'sine',
      gain: g,
      attack: 0.006,
      dur: d,
      delay: del,
    });
    playTone({
      freq: freq * 2,
      type: 'triangle',
      gain: g * 0.28,
      attack: 0.004,
      dur: d * 0.45,
      delay: del,
    });
  }

  function playCelesta(midi, gain, dur, delay) {
    const freq = midiToFreq(midi);
    const d = dur || 0.55;
    const g = gain != null ? gain : 0.1;
    const del = delay || 0;
    playTone({
      freq,
      type: 'sine',
      gain: g,
      attack: 0.012,
      dur: d,
      delay: del,
    });
    playTone({
      freq: freq * 3,
      type: 'sine',
      gain: g * 0.16,
      attack: 0.006,
      dur: d * 0.35,
      delay: del,
    });
  }

  function playPad(midiList, gain, dur, delay) {
    const g = (gain != null ? gain : 0.05) / Math.max(1, midiList.length);
    for (let i = 0; i < midiList.length; i++) {
      playTone({
        freq: midiToFreq(midiList[i]),
        type: 'triangle',
        gain: g,
        attack: 0.08,
        dur: dur || 0.9,
        delay: delay || 0,
        filterFreq: 900,
      });
    }
  }

  function playNoise(opts) {
    if (!ctx || !masterGain || !noiseBuffer) return;
    const now = ctx.currentTime + (opts.delay || 0);
    const dur = opts.dur || 0.2;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType || 'bandpass';
    filter.frequency.setValueAtTime(opts.freq || 800, now);
    if (opts.freqEnd != null) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, opts.freqEnd),
        now + dur
      );
    }
    if (opts.Q != null) {
      filter.Q.setValueAtTime(opts.Q, now);
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(opts.gain != null ? opts.gain : 0.15, now + (opts.attack || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(masterGain);

    src.start(now);
    src.stop(now + dur + 0.03);
  }

  function playBubble(baseFreq, gain, delay) {
    const f = baseFreq || 520 + Math.random() * 240;
    playTone({
      freq: f,
      freqEnd: f * 1.75,
      expPitch: true,
      type: 'sine',
      gain: gain != null ? gain : 0.05,
      attack: 0.005,
      dur: 0.075,
      delay: delay || 0,
    });
  }

  // --- Procedural Music Sequencer ---

  // Tropical C major / pentatonic themes: 'title', 'reef', 'tank'
  const TROPICAL_CHORDS = [
    [60, 64, 67], // C
    [59, 62, 67], // G/B
    [57, 60, 64], // Am
    [53, 57, 60], // F
  ];
  const TROPICAL_MELODIES = {
    title: [72, 76, 79, 84, 81, 79, 76, null, 74, 76, 79, 81, 79, 76, 74, 72],
    reef: [76, null, 79, 81, 79, 76, 72, null, 74, 76, 79, null, 81, 79, 76, 74],
    tank: [79, 76, 74, 72, 74, 76, 79, null, 81, 79, 76, 74, 72, null, 76, 79],
  };

  // Jellyfish Forest dreamy arpeggios
  const JELLY_CHORDS = [
    [53, 57, 60, 64, 69], // Fmaj9
    [50, 57, 60, 64, 67], // Dm11
    [58, 62, 65, 69, 72], // Bbmaj9
    [48, 55, 60, 62, 67], // Csus2
  ];

  // EAC surfer island groove (G major / Mixolydian)
  const EAC_BASS = [43, null, 43, 50, 48, null, 48, 55, 45, null, 45, 52, 50, 48, 43, null];
  const EAC_RIFF = [79, 76, 79, null, 81, 79, 76, 74, 72, null, 74, 76, 79, 76, 74, 71];

  function stepMusic(theme, gen) {
    if (gen !== musicGen || mode < 1 || currentTheme !== theme) {
      musicTimer = null;
      return;
    }

    let nextMs = 260;
    const canSound = Boolean(ctx && ctx.state === 'running');

    if (theme === 'title' || theme === 'reef' || theme === 'tank') {
      nextMs = theme === 'tank' ? 280 : 245;
      if (canSound) {
        const s = musicStep % 16;
        const bar = Math.floor(s / 4);
        const chord = TROPICAL_CHORDS[bar];
        const melody = TROPICAL_MELODIES[theme] || TROPICAL_MELODIES.reef;

        // Sunny chord strum on beat 0 and gentle syncopated pluck on beat 2
        if (s % 4 === 0) {
          for (let i = 0; i < chord.length; i++) {
            playMarimba(chord[i], 0.065, 0.36, i * 0.025);
          }
          playTone({
            freq: midiToFreq(chord[0] - 12),
            type: 'sine',
            gain: 0.09,
            attack: 0.01,
            dur: 0.35,
          });
        } else if (s % 4 === 2) {
          playMarimba(chord[1], 0.045, 0.22);
        }

        const note = melody[s];
        if (note != null) {
          playMarimba(note, 0.11, 0.26);
        }

        if (s === 3 || s === 11 || (s === 7 && Math.random() < 0.5)) {
          playBubble(620 + (s % 5) * 70, 0.03);
        }
      }
    } else if (theme === 'jelly') {
      nextMs = 290;
      if (canSound) {
        const s = musicStep % 20;
        const bar = Math.floor(s / 5);
        const stepInBar = s % 5;
        const chord = JELLY_CHORDS[bar];

        if (stepInBar === 0) {
          playPad([chord[0], chord[1], chord[2]], 0.075, 1.35);
        }
        const arpNote = chord[stepInBar] + 12;
        playCelesta(arpNote, 0.085, 0.65);

        if (stepInBar === 3) {
          playBubble(740, 0.022, 0.08);
        }
      }
    } else if (theme === 'eac') {
      nextMs = 165;
      if (canSound) {
        const s = musicStep % 16;
        const bass = EAC_BASS[s];
        const riff = EAC_RIFF[s];

        if (bass != null) {
          playTone({
            freq: midiToFreq(bass),
            type: 'triangle',
            gain: 0.13,
            attack: 0.008,
            dur: 0.18,
            filterFreq: 550,
          });
        }
        if (riff != null) {
          playMarimba(riff, 0.105, 0.2);
        }
        if (s % 2 === 1) {
          playNoise({
            filterType: 'bandpass',
            freq: 3600,
            Q: 2.0,
            gain: s % 4 === 3 ? 0.035 : 0.018,
            attack: 0.002,
            dur: 0.045,
          });
        }
      }
    } else if (theme === 'sharks') {
      // Iconic alternating semitone "dun-dun... dun-dun..."
      const t = clamp(sharkIntensity, 0, 1);
      const baseMs = 460 - t * 255; // 460ms -> 205ms
      const patternStep = musicStep % 4;
      // Pause slightly longer after each "dun-dun" pair
      nextMs = patternStep === 1 ? baseMs * 1.45 : baseMs;

      if (canSound && (patternStep === 0 || patternStep === 1)) {
        const note = patternStep === 0 ? 40 : 41; // E2 -> F2
        const cutoff = 380 + t * 620;
        const gain = 0.15 + t * 0.09;
        const dur = (baseMs / 1000) * (patternStep === 0 ? 0.85 : 1.15);

        playTone({
          freq: midiToFreq(note),
          type: 'sawtooth',
          gain: gain * 0.7,
          attack: 0.015,
          dur,
          filterFreq: cutoff,
          filterEnd: Math.max(160, cutoff * 0.45),
        });
        playTone({
          freq: midiToFreq(note - 12),
          type: 'sine',
          gain: gain * 0.85,
          attack: 0.01,
          dur,
        });

        if (t > 0.55) {
          playTone({
            freq: midiToFreq(note + 12),
            type: 'triangle',
            gain: (t - 0.55) * 0.12,
            attack: 0.01,
            dur: dur * 0.7,
          });
        }
      }
    } else {
      // Fallback to sunny reef motif for any unrecognized theme name
      nextMs = 245;
      if (canSound) {
        const s = musicStep % 16;
        const note = TROPICAL_MELODIES.reef[s];
        if (note != null) playMarimba(note, 0.1, 0.24);
      }
    }

    musicStep++;
    musicTimer = setTimeout(() => stepMusic(theme, gen), nextMs);
  }

  function startSequencer(theme) {
    clearMusicTimer();
    musicStep = 0;
    const gen = musicGen;
    if (!getAudioContextCtor()) return;
    stepMusic(theme, gen);
  }

  function startMusic(theme) {
    if (!theme) {
      stopMusic();
      return;
    }
    if (theme === currentTheme && (musicTimer !== null || mode === 0 || !ctx)) {
      return;
    }
    currentTheme = theme;
    if (mode >= 1) {
      startSequencer(theme);
    }
  }

  function stopMusic() {
    currentTheme = null;
    clearMusicTimer();
  }

  function setSharkIntensity(t) {
    const n = Number(t);
    sharkIntensity = Number.isFinite(n) ? clamp(n, 0, 1) : 0;
  }

  function setMode(m) {
    const n = Number(m);
    const next = Number.isFinite(n) ? clamp(Math.round(n), 0, 2) : mode;
    mode = next;

    if (mode < 2) {
      hush();
    }

    ensureMasterGainValue();

    if (mode === 0) {
      clearMusicTimer();
    } else if (currentTheme && !musicTimer) {
      startSequencer(currentTheme);
    }
    return mode;
  }

  function getMode() {
    return mode;
  }

  function cycleMode() {
    const next = (mode + 2) % 3; // 2 -> 1 -> 0 -> 2
    setMode(next);
    return mode;
  }

  // --- Sound Effects ---

  function sfx(name, arg) {
    if (mode < 1) return;
    if (!ctx) init();
    if (!ctx || !masterGain) return;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }

    switch (name) {
      case 'swim': {
        playBubble(460, 0.09, 0);
        playTone({
          freq: 280,
          freqEnd: 520,
          expPitch: true,
          type: 'sine',
          gain: 0.08,
          attack: 0.008,
          dur: 0.11,
        });
        playNoise({
          filterType: 'bandpass',
          freq: 650,
          freqEnd: 1300,
          Q: 1.8,
          gain: 0.06,
          attack: 0.01,
          dur: 0.11,
        });
        break;
      }

      case 'boost': {
        playNoise({
          filterType: 'bandpass',
          freq: 420,
          freqEnd: 2400,
          Q: 1.4,
          gain: 0.2,
          attack: 0.02,
          dur: 0.38,
        });
        const notes = [72, 76, 79, 84];
        for (let i = 0; i < notes.length; i++) {
          playCelesta(notes[i], 0.09, 0.35, i * 0.045);
        }
        break;
      }

      case 'pearl': {
        const idx = (((arg | 0) % 13) + 13) % 13;
        const midi = PEARL_SCALE[idx];
        playMarimba(midi, 0.18, 0.3, 0);
        playCelesta(midi + 12, 0.07, 0.25, 0.01);
        break;
      }

      case 'chest': {
        playBubble(520, 0.1, 0);
        playBubble(740, 0.09, 0.05);
        const notes = [72, 76, 79, 84, 88];
        for (let i = 0; i < notes.length; i++) {
          playCelesta(notes[i], 0.11, 0.42, 0.06 + i * 0.055);
        }
        break;
      }

      case 'friend': {
        const jingle = [72, 76, 79, 84];
        for (let i = 0; i < jingle.length; i++) {
          const del = i * 0.095;
          const dur = i === jingle.length - 1 ? 0.65 : 0.24;
          playMarimba(jingle[i], 0.16, dur, del);
          playCelesta(jingle[i] + 12, 0.08, dur * 1.1, del + 0.01);
        }
        break;
      }

      case 'boing': {
        if (!ctx || !masterGain) break;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(165, now);
        osc.frequency.exponentialRampToValueAtTime(440, now + 0.09);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.18);
        osc.frequency.exponentialRampToValueAtTime(360, now + 0.27);
        osc.frequency.exponentialRampToValueAtTime(280, now + 0.36);

        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.22, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.4);

        playTone({
          freq: 330,
          freqEnd: 560,
          expPitch: true,
          type: 'triangle',
          gain: 0.07,
          attack: 0.01,
          dur: 0.22,
        });
        break;
      }

      case 'anemone': {
        const harp = [72, 74, 76, 79, 81, 84, 88];
        for (let i = 0; i < harp.length; i++) {
          playCelesta(harp[i], 0.08, 0.26, i * 0.032);
        }
        playBubble(780, 0.08, 0.2);
        playBubble(920, 0.08, 0.27);
        playBubble(1080, 0.08, 0.34);
        break;
      }

      case 'sharkIntro': {
        // Low bass boom
        playTone({
          freq: 115,
          freqEnd: 40,
          expPitch: true,
          type: 'sine',
          gain: 0.28,
          attack: 0.01,
          dur: 0.55,
        });
        // Brassy sawtooth sting
        playTone({
          freq: 130.8,
          type: 'sawtooth',
          gain: 0.13,
          attack: 0.03,
          dur: 0.45,
          filterFreq: 1400,
          filterEnd: 380,
          delay: 0.04,
        });
        playTone({
          freq: 155.6,
          type: 'sawtooth',
          gain: 0.1,
          attack: 0.03,
          dur: 0.45,
          filterFreq: 1400,
          filterEnd: 380,
          delay: 0.04,
        });
        // Snap!
        playNoise({
          filterType: 'bandpass',
          freq: 2200,
          Q: 1.5,
          gain: 0.22,
          attack: 0.002,
          dur: 0.065,
          delay: 0.32,
        });
        break;
      }

      case 'chomp': {
        playTone({
          freq: 140,
          freqEnd: 48,
          expPitch: true,
          type: 'sine',
          gain: 0.24,
          attack: 0.004,
          dur: 0.14,
        });
        playNoise({
          filterType: 'bandpass',
          freq: 1600,
          freqEnd: 500,
          Q: 1.2,
          gain: 0.24,
          attack: 0.002,
          dur: 0.09,
        });
        break;
      }

      case 'sharkBump': {
        // Playful cartoon bubble-shield BOING!
        playTone({
          freq: 190,
          freqEnd: 520,
          expPitch: true,
          type: 'sine',
          gain: 0.22,
          attack: 0.01,
          dur: 0.16,
        });
        playTone({
          freq: 520,
          freqEnd: 290,
          expPitch: true,
          type: 'sine',
          gain: 0.16,
          attack: 0.01,
          dur: 0.18,
          delay: 0.12,
        });
        playBubble(820, 0.11, 0.04);
        playBubble(1020, 0.09, 0.14);
        break;
      }

      case 'sharkBonk': {
        // Hollow coconut/coral BONK
        playTone({
          freq: 360,
          freqEnd: 190,
          expPitch: true,
          type: 'triangle',
          gain: 0.26,
          attack: 0.003,
          dur: 0.14,
        });
        playTone({
          freq: 540,
          freqEnd: 310,
          expPitch: true,
          type: 'sine',
          gain: 0.15,
          attack: 0.003,
          dur: 0.09,
        });
        // Dizzy slide whistle down
        playTone({
          freq: 980,
          freqEnd: 230,
          expPitch: true,
          type: 'sine',
          gain: 0.12,
          attack: 0.02,
          dur: 0.45,
          delay: 0.1,
        });
        break;
      }

      case 'volcano': {
        // Rumbling underwater volcano bubbles
        playNoise({
          filterType: 'lowpass',
          freq: 260,
          freqEnd: 90,
          gain: 0.24,
          attack: 0.03,
          dur: 0.45,
        });
        playBubble(320, 0.09, 0.03);
        playBubble(440, 0.09, 0.09);
        playBubble(580, 0.09, 0.15);
        // Upward launch whoosh
        playNoise({
          filterType: 'bandpass',
          freq: 350,
          freqEnd: 2200,
          Q: 1.5,
          gain: 0.18,
          attack: 0.04,
          dur: 0.42,
          delay: 0.12,
        });
        playTone({
          freq: 220,
          freqEnd: 880,
          expPitch: true,
          type: 'sine',
          gain: 0.14,
          attack: 0.02,
          dur: 0.4,
          delay: 0.12,
        });
        break;
      }

      case 'win': {
        // Grand 8-note Pixar-style underwater fanfare
        const melody = [
          { midi: 72, del: 0.0, dur: 0.18 },
          { midi: 76, del: 0.13, dur: 0.18 },
          { midi: 79, del: 0.26, dur: 0.18 },
          { midi: 84, del: 0.39, dur: 0.28 },
          { midi: 81, del: 0.62, dur: 0.18 },
          { midi: 79, del: 0.77, dur: 0.18 },
          { midi: 83, del: 0.92, dur: 0.22 },
          { midi: 84, del: 1.12, dur: 0.95 },
        ];
        for (let i = 0; i < melody.length; i++) {
          const n = melody[i];
          playMarimba(n.midi, 0.16, n.dur, n.del);
          playCelesta(n.midi + 12, 0.08, n.dur * 1.1, n.del + 0.01);
        }
        playPad([60, 64, 67, 72], 0.12, 1.1, 1.1);
        playBubble(880, 0.07, 1.18);
        playBubble(1120, 0.07, 1.28);
        break;
      }

      case 'click': {
        playTone({
          freq: 620,
          freqEnd: 1120,
          expPitch: true,
          type: 'sine',
          gain: 0.14,
          attack: 0.003,
          dur: 0.05,
        });
        break;
      }

      default:
        break;
    }
  }

  // --- Speech Synthesis & Comic Bubbles ---

  function say(text, opts) {
    const options = opts || {};
    const who = options.who || 'nemo';
    const bubbleText = options.short || text;

    if (typeof NEMO.onSpeech === 'function') {
      try {
        NEMO.onSpeech(bubbleText, who);
      } catch (_) {
        // Ignore callback errors
      }
    }

    if (mode !== 2 || !text) return;

    const synth = getSpeechSynthesis();
    const UtteranceCtor = globalThis.SpeechSynthesisUtterance;
    if (!synth || typeof UtteranceCtor !== 'function') return;

    try {
      if (options.force) {
        if (typeof synth.cancel === 'function') synth.cancel();
      } else if (synth.speaking || synth.pending) {
        return;
      }

      if (!selectedVoice) {
        pickVoice();
      }

      const utter = new UtteranceCtor(String(text));
      const tuning = VOICE_TUNING[who] || VOICE_TUNING.nemo;
      utter.pitch = tuning.pitch;
      utter.rate = tuning.rate;
      utter.volume = 0.95;
      if (selectedVoice) {
        utter.voice = selectedVoice;
      }
      synth.speak(utter);
    } catch (_) {
      // Ignore speech synthesis errors safely
    }
  }

  NEMO.Audio = {
    init,
    getMode,
    setMode,
    cycleMode,
    startMusic,
    stopMusic,
    setSharkIntensity,
    sfx,
    say,
    hush,
  };
})();
