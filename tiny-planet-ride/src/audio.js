export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.lastTickAt = 0;
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.03);
    }
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);

      // Soft engine purr oscillator
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'triangle';
      this.engineOsc.frequency.value = 68;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 240;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;
      this.engineOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineOsc.start();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _tone(freqStart, freqEnd, dur, type = 'sine', vol = 0.25, delay = 0) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freqStart), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noiseBurst(dur, filterFreq, q, vol = 0.2) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start();
  }

  updateContinuous(dt, time, vehicleType, speedNorm, isAirborne, caveFactor, garageOpen) {
    if (!this.ctx || this.ctx.state !== 'running' || !this.engineGain) return;
    if (this.muted || garageOpen) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      return;
    }

    if (vehicleType === 'bmx') {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      // Soft bicycle freewheel click when airborne or coasting fast
      const interval = isAirborne ? 0.10 : 0.18;
      if (time - this.lastTickAt > interval) {
        this.lastTickAt = time;
        this._tone(1600, 900, 0.025, 'triangle', 0.045);
      }
    } else {
      const baseHz = vehicleType === 'monster' ? 48 : vehicleType === 'rally' ? 88 : 66;
      const pitch = baseHz * (0.85 + speedNorm * 0.55 + (isAirborne ? 0.25 : 0));
      const vol = (isAirborne ? 0.05 : 0.085) * (1 + caveFactor * 0.35);
      this.engineOsc.frequency.setTargetAtTime(pitch, this.ctx.currentTime, 0.06);
      this.engineGain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.06);
    }
  }

  playJump() {
    this._tone(210, 520, 0.18, 'sine', 0.26);
    this._tone(320, 680, 0.14, 'triangle', 0.12, 0.02);
  }

  playSuperLaunch() {
    this._tone(260, 780, 0.24, 'sine', 0.30);
    this._tone(520, 1040, 0.20, 'triangle', 0.16, 0.05);
  }

  playFlipWhoosh() {
    this._noiseBurst(0.24, 650, 1.5, 0.16);
    this._tone(320, 620, 0.22, 'sine', 0.12);
  }

  playLand(intensity = 0.6, caveFactor = 0) {
    this._tone(115, 46, 0.14, 'triangle', 0.28 * Math.min(1.2, intensity));
    if (caveFactor > 0.35) {
      this._tone(95, 42, 0.22, 'sine', 0.14 * caveFactor, 0.08);
    }
  }

  playBridgeClack() {
    this._tone(280, 150, 0.05, 'square', 0.09);
  }

  playPuddleSplash() {
    this._noiseBurst(0.25, 1100, 0.9, 0.22);
    this._tone(360, 580, 0.12, 'sine', 0.14);
  }

  playConeBonk() {
    this._tone(340, 210, 0.10, 'sine', 0.22);
  }

  playStarPickup(combo = 0) {
    const semitones = Math.min(12, combo % 10);
    const freq = 587.33 * Math.pow(2, semitones / 12);
    this._tone(freq, freq * 1.25, 0.13, 'sine', 0.22);
    this._tone(freq * 1.5, freq * 2.0, 0.14, 'triangle', 0.11, 0.04);
  }

  playBoostRing() {
    this._tone(440, 880, 0.16, 'triangle', 0.22);
    this._tone(660, 1320, 0.20, 'sine', 0.18, 0.06);
  }

  playCelebration() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this._tone(n, n * 1.04, 0.20, 'triangle', 0.22, idx * 0.09);
    });
  }

  playWarpPortal() {
    this._tone(330, 990, 0.35, 'sine', 0.24);
    this._tone(495, 1320, 0.35, 'triangle', 0.16, 0.08);
  }

  playGaragePop() {
    this._tone(420, 640, 0.09, 'sine', 0.18);
  }

  playHorn(vehicleType) {
    this.unlock();
    if (vehicleType === 'bmx') {
      // Crisp bicycle bell ring-ring!
      this._tone(1980, 1960, 0.18, 'sine', 0.24);
      this._tone(2960, 2940, 0.14, 'sine', 0.12);
      this._tone(1980, 1960, 0.22, 'sine', 0.24, 0.16);
    } else if (vehicleType === 'monster') {
      // Deep dual-tone airhorn
      this._tone(145, 140, 0.38, 'sawtooth', 0.18);
      this._tone(182, 178, 0.38, 'sawtooth', 0.16);
    } else if (vehicleType === 'fire') {
      // Playful wee-woo siren chirp
      this._tone(620, 880, 0.18, 'triangle', 0.22);
      this._tone(880, 560, 0.22, 'triangle', 0.22, 0.18);
    } else if (vehicleType === 'rally') {
      // Punchy turbo rev + exhaust pop!
      this._tone(110, 310, 0.22, 'sawtooth', 0.18);
      this._tone(310, 140, 0.14, 'sawtooth', 0.15, 0.22);
      this._noiseBurst(0.10, 380, 1.2, 0.28);
    } else if (vehicleType === 'pickup') {
      this._tone(290, 285, 0.16, 'sawtooth', 0.16);
      this._tone(365, 360, 0.16, 'sawtooth', 0.14);
      this._tone(290, 285, 0.22, 'sawtooth', 0.16, 0.20);
    } else {
      // Bronco classic double-honk
      this._tone(340, 336, 0.14, 'triangle', 0.22);
      this._tone(425, 420, 0.14, 'triangle', 0.20);
      this._tone(340, 336, 0.22, 'triangle', 0.22, 0.18);
      this._tone(425, 420, 0.22, 'triangle', 0.20, 0.18);
    }
  }
}
