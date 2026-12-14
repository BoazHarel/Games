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

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'triangle';
      this.engineOsc.frequency.value = 68;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 250;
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

  _noiseBurst(dur, filterFreq, q, vol = 0.2, filterType = 'bandpass') {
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
    filter.type = filterType;
    filter.frequency.value = filterFreq;
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start();
  }

  updateContinuous(dt, time, speedNorm, isAirborne, caveFactor) {
    if (!this.ctx || this.ctx.state !== 'running' || !this.engineGain) return;
    if (this.muted) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      return;
    }

    // Crisp freewheel bike clicks + subtle wind/tire hum
    this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    const interval = isAirborne ? 0.095 : 0.175 / Math.max(0.7, speedNorm);
    if (time - this.lastTickAt > interval) {
      this.lastTickAt = time;
      this._tone(1620, 920, 0.024, 'triangle', isAirborne ? 0.032 : 0.045);
    }
  }

  playJump() {
    this._tone(220, 520, 0.16, 'sine', 0.24);
    this._tone(330, 660, 0.12, 'triangle', 0.11, 0.02);
  }

  playOkayJump() {
    // Softer, lower bounce sound for a mistimed/okay hop
    this._tone(190, 390, 0.13, 'sine', 0.18);
  }

  playPrimeTick() {
    // Crisp tactile spring-load ping when tapping inside the glowing launch zone
    this._tone(520, 780, 0.07, 'triangle', 0.15);
  }

  playPerfectJump() {
    // Bright, joyful rising harmonic chord + launch whoosh for PERFECT timed jump!
    this._tone(280, 840, 0.24, 'sine', 0.30);
    this._tone(523.25, 1046.5, 0.22, 'triangle', 0.20, 0.03);
    this._tone(659.25, 1318.5, 0.24, 'sine', 0.16, 0.07);
  }

  playSuperLaunch() {
    this.playPerfectJump();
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

  playMudSplash() {
    // Squelchy mud plop + low resonant gloop
    this._noiseBurst(0.22, 340, 2.2, 0.24, 'lowpass');
    this._tone(190, 95, 0.16, 'sine', 0.22);
    this._tone(130, 240, 0.10, 'triangle', 0.12, 0.06);
  }

  playWaterSpray() {
    // Crisp sparkling water rooster-tail spray
    this._noiseBurst(0.28, 1850, 0.8, 0.22, 'highpass');
    this._tone(420, 740, 0.14, 'sine', 0.14);
  }

  playPuddleSplash() {
    this.playWaterSpray();
  }

  playBatChirp() {
    // Cute playful cave bat chirps
    this._tone(2200, 3400, 0.06, 'sine', 0.11);
    this._tone(2800, 1900, 0.07, 'sine', 0.10, 0.08);
    this._tone(2500, 3600, 0.05, 'sine', 0.08, 0.18);
  }

  playSpaceLaunch() {
    // Rising rocket whoosh + starry chime
    this._noiseBurst(0.65, 520, 0.9, 0.26, 'bandpass');
    this._tone(110, 560, 0.55, 'sawtooth', 0.16);
    this._tone(523.25, 1046.5, 0.42, 'sine', 0.18, 0.15);
  }

  playPlanetSplashdown() {
    // Cushioned shockwave thud + springy boing + celebratory chord
    this._tone(140, 42, 0.26, 'triangle', 0.34);
    this._tone(180, 420, 0.18, 'sine', 0.18, 0.06);
    this._tone(523.25, 523.25, 0.24, 'triangle', 0.14, 0.08);
    this._tone(659.25, 659.25, 0.24, 'triangle', 0.14, 0.12);
    this._tone(783.99, 783.99, 0.28, 'triangle', 0.14, 0.16);
  }

  playPropSmash(propType) {
    if (propType === 'snowman') {
      this._noiseBurst(0.18, 1200, 0.7, 0.18, 'lowpass');
      this._tone(360, 180, 0.12, 'sine', 0.14);
    } else if (propType === 'crate' || propType === 'lunarCrate') {
      this._noiseBurst(0.14, 720, 1.4, 0.22);
      this._tone(240, 110, 0.12, 'square', 0.14);
    } else if (propType === 'beachball') {
      this._tone(240, 540, 0.16, 'sine', 0.24);
    } else {
      this._tone(340, 210, 0.10, 'sine', 0.22);
    }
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

  playUiPop() {
    this._tone(420, 640, 0.09, 'sine', 0.18);
  }

  playHorn() {
    this.unlock();
    // Cheerful double bicycle bell ring!
    this._tone(1980, 1960, 0.18, 'sine', 0.24);
    this._tone(2960, 2940, 0.14, 'sine', 0.12);
    this._tone(1980, 1960, 0.22, 'sine', 0.24, 0.16);
  }
}
