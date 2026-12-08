// Procedural Web Audio API sound engine for Geo Truck Bowling
(function (root) {
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.revOsc = null;
      this.revGain = null;
      this.revFilter = null;
    }

    setMuted(m) {
      this.muted = !!m;
      if (this.muted) this.stopRev();
    }

    unlock() {
      if (this.muted) return;
      try {
        if (!this.ctx) {
          const AC = root.AudioContext || root.webkitAudioContext;
          if (AC) this.ctx = new AC();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      } catch (_) {}
    }

    _ok() {
      return !this.muted && this.ctx && this.ctx.state === 'running';
    }

    updateRev(power01) {
      if (this.muted) return;
      this.unlock();
      if (!this._ok()) return;
      const now = this.ctx.currentTime;
      if (!this.revOsc) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(180, now);
        gain.gain.setValueAtTime(0.001, now);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        this.revOsc = osc;
        this.revFilter = filter;
        this.revGain = gain;
      }
      const p = Math.max(0, Math.min(1, power01));
      this.revOsc.frequency.setTargetAtTime(48 + p * 82, now, 0.04);
      this.revFilter.frequency.setTargetAtTime(150 + p * 380, now, 0.04);
      this.revGain.gain.setTargetAtTime(0.025 + p * 0.045, now, 0.05);
    }

    stopRev() {
      if (!this.revOsc || !this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        this.revGain.gain.cancelScheduledValues(now);
        this.revGain.gain.setTargetAtTime(0.0001, now, 0.03);
        const oldOsc = this.revOsc;
        setTimeout(() => {
          try { oldOsc.stop(); oldOsc.disconnect(); } catch (_) {}
        }, 120);
      } catch (_) {}
      this.revOsc = null;
      this.revGain = null;
      this.revFilter = null;
    }

    launch(power01, tireMode) {
      this.stopRev();
      this.unlock();
      if (!this._ok()) return;
      const now = this.ctx.currentTime;
      const p = Math.max(0.2, Math.min(1, power01));

      // Monster truck roar
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = tireMode === 'heavy' ? 'sawtooth' : 'triangle';
      const baseF = tireMode === 'heavy' ? 68 : tireMode === 'bouncy' ? 110 : 88;
      osc.frequency.setValueAtTime(baseF, now);
      osc.frequency.exponentialRampToValueAtTime(baseF * (1.7 + p * 0.9), now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(baseF * 0.85, now + 0.34);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420 + p * 500, now);
      gain.gain.setValueAtTime(0.14 * p, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    }

    wallHit(speed, bouncy) {
      if (!this._ok()) return;
      const now = this.ctx.currentTime;
      const vol = Math.min(0.16, Math.max(0.025, speed / 2600));
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = bouncy ? 'sine' : 'triangle';
      const f0 = bouncy ? 210 : 125;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(bouncy ? 390 : 62, now + (bouncy ? 0.14 : 0.09));
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (bouncy ? 0.16 : 0.1));
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    mountainHit(speed) {
      if (!this._ok()) return;
      const now = this.ctx.currentTime;
      const vol = Math.min(0.17, Math.max(0.04, speed / 2200));
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(460, now + 0.18);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    }

    pinHit(comboIndex, isCapital) {
      if (!this._ok()) return;
      const now = this.ctx.currentTime;
      const notes = [523.25, 587.33, 659.25, 783.99, 880, 987.77, 1046.5, 1174.66, 1318.5, 1567.98];
      const f = notes[Math.min(notes.length - 1, Math.max(0, comboIndex))];

      // Crisp wooden clack
      const clack = this.ctx.createOscillator();
      const cGain = this.ctx.createGain();
      clack.type = 'square';
      clack.frequency.setValueAtTime(280 + (comboIndex % 4) * 45, now);
      clack.frequency.exponentialRampToValueAtTime(110, now + 0.045);
      cGain.gain.setValueAtTime(0.09, now);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      clack.connect(cGain);
      cGain.connect(this.ctx.destination);
      clack.start(now);
      clack.stop(now + 0.055);

      // Melodic marimba/chime pop
      const tone = this.ctx.createOscillator();
      const tGain = this.ctx.createGain();
      tone.type = 'triangle';
      tone.frequency.setValueAtTime(f, now);
      tGain.gain.setValueAtTime(0.11, now);
      tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      tone.connect(tGain);
      tGain.connect(this.ctx.destination);
      tone.start(now);
      tone.stop(now + 0.23);

      // Golden sparkle chord for Capital Pin!
      if (isCapital) {
        [1046.5, 1318.5, 1567.98].forEach((freq, i) => {
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = 'sine';
          const t0 = now + i * 0.045;
          o.frequency.setValueAtTime(freq, t0);
          g.gain.setValueAtTime(0.09, t0);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
          o.connect(g);
          g.connect(this.ctx.destination);
          o.start(t0);
          o.stop(t0 + 0.3);
        });
      }
    }

    boost() {
      if (!this._ok()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(400, now);
      filter.frequency.exponentialRampToValueAtTime(1800, now + 0.24);
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.24);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.27);
    }

    holeClear(isStrike) {
      if (!this._ok()) return;
      const now = this.ctx.currentTime;
      const seq = isStrike
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
        : [523.25, 659.25, 783.99, 1046.5];
      seq.forEach((freq, idx) => {
        const t0 = now + idx * 0.085;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = idx === seq.length - 1 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.12, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + (idx === seq.length - 1 ? 0.55 : 0.24));
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.58);
      });
    }

    uiClick() {
      this.unlock();
      if (!this._ok()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.05);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    }
  }

  const exportsObj = { SoundEngine };
  if (typeof module !== 'undefined' && module.exports) module.exports = exportsObj;
  if (typeof root !== 'undefined') root.GeoAudio = exportsObj;
})(typeof globalThis !== 'undefined' ? globalThis : window);
