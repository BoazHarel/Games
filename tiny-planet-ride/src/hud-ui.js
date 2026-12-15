import { BIOMES } from './biomes.js';

export function renderCelestialSVG(biome) {
  const t = biome.iconType;
  const c = biome.iconColor;
  const r = biome.iconRing;
  if (t === 'sun') {
    return `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="9" fill="#ff9e1b" stroke="#ffe866" stroke-width="2"/><g stroke="#ffe047" stroke-width="2.6" stroke-linecap="round"><line x1="18" y1="2" x2="18" y2="6"/><line x1="18" y1="30" x2="18" y2="34"/><line x1="2" y1="18" x2="6" y2="18"/><line x1="30" y1="18" x2="34" y2="18"/><line x1="6.5" y1="6.5" x2="9.5" y2="9.5"/><line x1="26.5" y1="26.5" x2="29.5" y2="29.5"/><line x1="29.5" y1="6.5" x2="26.5" y2="9.5"/><line x1="9.5" y1="26.5" x2="6.5" y2="29.5"/></g></svg>`;
  }
  if (t === 'earth') {
    return `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="12" fill="#2e95eb" stroke="#ffffff" stroke-width="1.8"/><path d="M11 13 Q15 10 19 13 Q21 16 17 19 Q13 18 11 13 Z M20 20 Q24 18 26 22 Q24 27 19 26 Q18 23 20 20 Z" fill="#56c446"/></svg>`;
  }
  if (t === 'moon') {
    return `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="12" fill="#bcc5d9" stroke="#ffffff" stroke-width="1.6"/><circle cx="13" cy="14" r="3" fill="#8d96ad"/><circle cx="22" cy="21" r="3.6" fill="#8d96ad"/><circle cx="22" cy="12" r="2" fill="#9ca5bc"/></svg>`;
  }
  if (t === 'jupiter') {
    return `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="12.5" fill="#e09a63" stroke="#ffffff" stroke-width="1.6"/><rect x="6" y="12" width="24" height="3" rx="1.5" fill="#f7dcb4"/><rect x="6" y="19" width="24" height="3" rx="1.5" fill="#bf5a2c"/><ellipse cx="22" cy="22" rx="4.2" ry="2.6" fill="#d93818"/></svg>`;
  }
  if (t === 'saturn') {
    return `<svg viewBox="0 0 36 36"><ellipse cx="18" cy="18" rx="16" ry="5" transform="rotate(-22 18 18)" fill="none" stroke="#ffe5a3" stroke-width="3.2"/><circle cx="18" cy="18" r="9.5" fill="#e8c47a" stroke="#ffffff" stroke-width="1.5"/><path d="M4 23 A16 5 -22 0 0 32 13" fill="none" stroke="#7ceeff" stroke-width="2.2"/></svg>`;
  }
  if (t === 'uranus') {
    return `<svg viewBox="0 0 36 36"><ellipse cx="18" cy="18" rx="4.5" ry="15.5" transform="rotate(14 18 18)" fill="none" stroke="#cff9ff" stroke-width="2.5"/><circle cx="18" cy="18" r="9.5" fill="#7ce3eb" stroke="#ffffff" stroke-width="1.5"/></svg>`;
  }
  if (t === 'neptune') {
    return `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="12" fill="#2c68e8" stroke="#8ce3ff" stroke-width="1.8"/><path d="M9 15 Q18 12 27 16" fill="none" stroke="#99e9ff" stroke-width="2.4" stroke-linecap="round"/><circle cx="22" cy="22" r="2.6" fill="#13338a"/></svg>`;
  }
  if (t === 'io') {
    return `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="12" fill="#f2c738" stroke="#ffffff" stroke-width="1.6"/><circle cx="13" cy="14" r="3" fill="#ff521b"/><circle cx="23" cy="20" r="3.4" fill="#d93818"/><circle cx="19" cy="11" r="2" fill="#ff7b1c"/></svg>`;
  }
  if (t === 'europa') {
    return `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="12" fill="#e4f3ff" stroke="#79b8d9" stroke-width="1.8"/><path d="M9 14 L26 22 M12 26 L25 11 M10 20 L27 17" stroke="#5c9ec4" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  if (t === 'ganymede') {
    return `<svg viewBox="0 0 36 36"><path d="M8 10 Q18 1 28 10" fill="none" stroke="#3ef59e" stroke-width="3.2" stroke-linecap="round"/><path d="M11 12 Q18 5 25 12" fill="none" stroke="#73e8ff" stroke-width="2.2" stroke-linecap="round"/><circle cx="18" cy="20" r="10" fill="#999286" stroke="#ffffff" stroke-width="1.5"/></svg>`;
  }
  if (t === 'pluto') {
    return `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="12" fill="#c99c83" stroke="#ffffff" stroke-width="1.6"/><path d="M18 25 C11 20 11 13 15 13 C17 13 18 15 18 16 C18 15 19 13 21 13 C25 13 25 20 18 25 Z" fill="#f7f3ee"/></svg>`;
  }
  if (t === 'ceres') {
    return `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="12" fill="#7d828f" stroke="#ffffff" stroke-width="1.6"/><circle cx="18" cy="18" r="4.2" fill="#ffffff"/><circle cx="12" cy="12" r="2" fill="#525763"/></svg>`;
  }
  if (t === 'asteroids') {
    return `<svg viewBox="0 0 36 36"><polygon points="10,12 19,7 28,13 26,24 16,28 8,22" fill="#87786a" stroke="#d8cfc4" stroke-width="1.8"/><circle cx="16" cy="16" r="2.5" fill="#5e5349"/><circle cx="22" cy="21" r="2" fill="#5e5349"/></svg>`;
  }
  if (t === 'comet') {
    return `<svg viewBox="0 0 36 36"><path d="M22 14 L5 29 L11 29 L24 19 Z" fill="#73e8ff" opacity="0.85"/><path d="M21 13 L8 22 L12 24 L23 17 Z" fill="#ffffff" opacity="0.9"/><circle cx="24" cy="13" r="6.5" fill="#66d4ff" stroke="#ffffff" stroke-width="2"/></svg>`;
  }
  if (t === 'nebula') {
    return `<svg viewBox="0 0 36 36"><circle cx="14" cy="18" r="8" fill="#d946ef" opacity="0.8"/><circle cx="22" cy="16" r="8" fill="#38bdf8" opacity="0.8"/><circle cx="18" cy="22" r="7" fill="#a855f7" opacity="0.8"/><circle cx="18" cy="17" r="2.2" fill="#ffffff"/><circle cx="25" cy="11" r="1.6" fill="#ffe066"/><circle cx="10" cy="24" r="1.5" fill="#ffffff"/></svg>`;
  }
  if (t === 'phobos') {
    return `<svg viewBox="0 0 36 36" data-icon="phobos">
      <circle cx="26" cy="10" r="6" fill="#db653b" opacity="0.88"/>
      <path d="M7 19 C6 13 13 9 20 11 C27 12 31 18 28 24 C25 29 14 30 9 26 C7 24 7 21 7 19 Z" fill="#9c735c" stroke="#f0d5c4" stroke-width="1.6"/>
      <circle cx="15" cy="19" r="4.2" fill="#5e3f30" stroke="#c99f86" stroke-width="1.2"/>
      <circle cx="23" cy="22" r="2.0" fill="#6b4a3a"/>
    </svg>`;
  }
  if (t === 'enceladus') {
    return `<svg viewBox="0 0 36 36" data-icon="enceladus">
      <path d="M13 28 L10 34 M18 29 L18 35 M23 28 L26 34" stroke="#38f2ff" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="18" cy="17" r="11.5" fill="#f0f9ff" stroke="#7dd3fc" stroke-width="1.8"/>
      <path d="M10 17 Q18 19 26 15 M11 21 Q18 23 25 20 M13 24.5 Q18 26 23 24" fill="none" stroke="#06b6d4" stroke-width="2.1" stroke-linecap="round"/>
    </svg>`;
  }
  if (t === 'triton') {
    return `<svg viewBox="0 0 36 36" data-icon="triton">
      <circle cx="18" cy="19" r="11.5" fill="#e8a8b8" stroke="#ffffff" stroke-width="1.6"/>
      <path d="M9 17 Q14 14 18 17 Q22 20 27 17 M10 22 Q15 19 20 22 Q24 24 27 21" fill="none" stroke="#6ee7d8" stroke-width="2" stroke-linecap="round"/>
      <path d="M18 13 L18 4 L25 5" fill="none" stroke="#4c1d95" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="24" cy="5.5" r="2.2" fill="#6ee7d8"/>
    </svg>`;
  }
  if (t === 'haumea') {
    return `<svg viewBox="0 0 36 36" data-icon="haumea">
      <ellipse cx="18" cy="18" rx="16.2" ry="5.6" transform="rotate(-24 18 18)" fill="none" stroke="#f472b6" stroke-width="2.2"/>
      <ellipse cx="18" cy="18" rx="12.5" ry="7.6" transform="rotate(-24 18 18)" fill="#f5efec" stroke="#ffffff" stroke-width="1.6"/>
      <ellipse cx="21" cy="17" rx="3.4" ry="2.2" transform="rotate(-24 21 17)" fill="#b83b50"/>
    </svg>`;
  }
  if (t === 'pulsar') {
    return `<svg viewBox="0 0 36 36" data-icon="pulsar">
      <polygon points="18,18 4,3 11,2" fill="#38f2ff" opacity="0.82"/>
      <polygon points="18,18 32,33 25,34" fill="#38f2ff" opacity="0.82"/>
      <ellipse cx="18" cy="18" rx="13" ry="5.2" transform="rotate(42 18 18)" fill="none" stroke="#a855f7" stroke-width="2.2"/>
      <circle cx="18" cy="18" r="5.5" fill="#ffffff" stroke="#38f2ff" stroke-width="2.2"/>
    </svg>`;
  }
  if (t === 'blackhole') {
    // Unmistakable Interstellar Black Hole: pitch-black event horizon + fiery photon ring + gravitational lensing halo (NOT a ringed planet!)
    return `<svg viewBox="0 0 36 36" data-icon="blackhole">
      <circle cx="18" cy="18" r="15.5" fill="#090418" opacity="0.92"/>
      <circle cx="18" cy="18" r="13.2" fill="none" stroke="#7c3aed" stroke-width="2.6" opacity="0.85"/>
      <path d="M6 18 C8 8 28 8 30 18" fill="none" stroke="#ff6b1a" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M7 19 C10 28 26 28 29 19" fill="none" stroke="#ea580c" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="18" cy="18" r="9.4" fill="#020308" stroke="#fff3b0" stroke-width="1.9"/>
      <path d="M3 19.5 Q18 24.5 33 16.5" fill="none" stroke="#ffb703" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M5 19.2 Q18 23.2 31 17.0" fill="none" stroke="#fff9db" stroke-width="1.2" stroke-linecap="round"/>
    </svg>`;
  }
  // Mercury, Venus, Mars, Titan fallback rich orb
  return `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="12" fill="${c}" stroke="#ffffff" stroke-width="1.6"/><circle cx="14" cy="14" r="3" fill="${r}" opacity="0.75"/><circle cx="22" cy="21" r="2.4" fill="${r}" opacity="0.7"/></svg>`;
}

export class HudUI {
  constructor(callbacks) {
    this.cb = callbacks;
    this.celestialDrawer = document.getElementById('celestial-drawer');
    this.celestialGrid = document.getElementById('celestial-grid');
    this.stageBadge = document.getElementById('stage-badge');
    this.stageBadgeIcon = document.getElementById('stage-badge-icon');
    this.stageNameEl = document.getElementById('stage-name');
    this.arrivalBanner = document.getElementById('arrival-banner');
    this.arrivalIcon = document.getElementById('arrival-icon');
    this.arrivalTitle = document.getElementById('arrival-title');

    this.starPill = document.getElementById('star-pill');
    this.starCountEl = document.getElementById('star-count');
    this.btnMood = document.getElementById('btn-mood');
    this.btnMute = document.getElementById('btn-mute');
    this.btnFact = document.getElementById('btn-fact');
    this.btnStage = document.getElementById('btn-stage');
    this.btnHorn = document.getElementById('btn-horn');
    this.factCard = document.getElementById('fact-card');
    this.factIcon = document.getElementById('fact-icon');
    this.factText = document.getElementById('fact-text');
    this.btnFactClose = document.getElementById('btn-fact-close');
    this.fpsOverlay = document.getElementById('fps-overlay');

    this.pickerOpen = false;
    this.factOpen = false;
    this._currentBiomeIndex = 0;
    this._arrivalTimer = null;

    this._bindHud();
    this._renderCelestialPicker();
  }

  _bindHud() {
    const stop = (e) => e.stopPropagation();
    [
      this.btnMood,
      this.btnMute,
      this.btnFact,
      this.btnStage,
      this.btnHorn,
      this.btnFactClose,
      this.stageBadge,
      this.celestialDrawer,
    ].forEach((el) => {
      if (el) el.addEventListener('pointerdown', stop);
    });

    this.btnMood.addEventListener('click', () => this.cb.onCycleMood());
    this.btnMute.addEventListener('click', () => this.cb.onToggleMute());
    if (this.btnFact) {
      this.btnFact.addEventListener('click', () => {
        this.setFactOpen(!this.factOpen);
        if (this.cb.onToggleFact) this.cb.onToggleFact(this.factOpen);
      });
    }
    if (this.btnFactClose) {
      this.btnFactClose.addEventListener('click', () => this.setFactOpen(false));
    }
    this.btnStage.addEventListener('click', () => this.setPickerOpen(!this.pickerOpen));
    this.stageBadge.addEventListener('click', () => this.setPickerOpen(!this.pickerOpen));
    this.btnHorn.addEventListener('pointerdown', () => this.cb.onHorn());

    this.btnHorn.innerHTML = `<svg viewBox="0 0 44 44"><path d="M8 17 L16 17 L28 9 L28 35 L16 27 L8 27 Z" fill="#263147" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/><path d="M32 15 Q37 22 32 29" fill="none" stroke="#263147" stroke-width="3" stroke-linecap="round"/><path d="M36 11 Q43 22 36 33" fill="none" stroke="#263147" stroke-width="3" stroke-linecap="round"/></svg>`;
    this._renderFactBtnIcon();
  }

  _renderFactBtnIcon() {
    if (!this.btnFact) return;
    const strokeCol = this.factOpen ? '#1e293b' : '#ffe066';
    const bulbFill = this.factOpen ? '#ffffff' : '#ffd43b';
    this.btnFact.innerHTML = `<svg viewBox="0 0 36 36"><path d="M18 5 C12.5 5 8.5 9.2 8.5 14.3 C8.5 17.8 10.6 20.5 12.8 22.3 C13.5 22.9 13.8 23.6 13.8 24.6 L22.2 24.6 C22.2 23.6 22.5 22.9 23.2 22.3 C25.4 20.5 27.5 17.8 27.5 14.3 C27.5 9.2 23.5 5 18 5 Z" fill="${bulbFill}" stroke="${strokeCol}" stroke-width="2" stroke-linejoin="round"/><line x1="14" y1="28.2" x2="22" y2="28.2" stroke="${strokeCol}" stroke-width="2.4" stroke-linecap="round"/><line x1="15.5" y1="31.5" x2="20.5" y2="31.5" stroke="${strokeCol}" stroke-width="2.4" stroke-linecap="round"/></svg>`;
  }

  _renderCelestialPicker() {
    this.celestialBtns = [];
    BIOMES.forEach((b, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'c-item';
      btn.dataset.bodyId = b.id;
      btn.innerHTML = renderCelestialSVG(b);
      btn.addEventListener('click', () => {
        this.setPickerOpen(false);
        this.cb.onSelectStage(idx);
      });
      this.celestialGrid.appendChild(btn);
      this.celestialBtns.push({ idx, el: btn });
    });
  }

  showArrivalPop(biomeIndex, durationMs = 2400) {
    const b = BIOMES[biomeIndex] || BIOMES[0];
    this.arrivalIcon.innerHTML = renderCelestialSVG(b);
    this.arrivalTitle.textContent = b.name;
    this.arrivalBanner.classList.remove('hidden');
    clearTimeout(this._arrivalTimer);
    if (durationMs > 0) {
      this._arrivalTimer = setTimeout(() => {
        this.arrivalBanner.classList.add('hidden');
      }, durationMs);
    }
  }

  hideArrivalPop() {
    clearTimeout(this._arrivalTimer);
    this.arrivalBanner.classList.add('hidden');
    this.arrivalTitle.textContent = '';
  }

  setFpsVisible(visible) {
    if (!this.fpsOverlay) return;
    this.fpsOverlay.classList.toggle('hidden', !visible);
    if (!visible) this.fpsOverlay.textContent = '';
  }

  updateFpsReadout(fps, frameMs, drawCalls, triangles) {
    if (!this.fpsOverlay || this.fpsOverlay.classList.contains('hidden')) return;
    const triK = (triangles / 1000).toFixed(1);
    this.fpsOverlay.textContent = `${fps.toFixed(1)} FPS • ${frameMs.toFixed(1)} ms • ${drawCalls} DC • ${triK}k △`;
  }

  syncState(moodKey, muted, biomeIndex, stars) {
    this.celestialBtns.forEach((x) => x.el.classList.toggle('active', x.idx === biomeIndex));

    if (moodKey === 'day') {
      this.btnMood.innerHTML = `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="7.5" fill="#ffb703"/><g stroke="#ffb703" stroke-width="2.6" stroke-linecap="round"><line x1="18" y1="3" x2="18" y2="7"/><line x1="18" y1="29" x2="18" y2="33"/><line x1="3" y1="18" x2="7" y2="18"/><line x1="29" y1="18" x2="33" y2="18"/><line x1="7.5" y1="7.5" x2="10.2" y2="10.2"/><line x1="25.8" y1="25.8" x2="28.5" y2="28.5"/><line x1="28.5" y1="7.5" x2="25.8" y2="10.2"/><line x1="10.2" y1="25.8" x2="7.5" y2="28.5"/></g></svg>`;
    } else if (moodKey === 'sunset') {
      this.btnMood.innerHTML = `<svg viewBox="0 0 36 36"><path d="M9 23 A9 9 0 0 1 27 23 Z" fill="#ff7b29"/><line x1="5" y1="24" x2="31" y2="24" stroke="#ff9f1c" stroke-width="3" stroke-linecap="round"/><line x1="9" y1="29" x2="27" y2="29" stroke="#ffb703" stroke-width="2.5" stroke-linecap="round"/></svg>`;
    } else {
      this.btnMood.innerHTML = `<svg viewBox="0 0 36 36"><path d="M23 7 A11 11 0 1 0 29 25 A8.5 8.5 0 1 1 23 7 Z" fill="#4f6bed"/><circle cx="26" cy="11" r="2" fill="#ffd426"/></svg>`;
    }

    if (muted) {
      this.btnMute.innerHTML = `<svg viewBox="0 0 36 36"><path d="M6 14 L12 14 L20 8 L20 28 L12 22 L6 22 Z" fill="#64748b"/><line x1="24" y1="13" x2="31" y2="23" stroke="#ef4444" stroke-width="3" stroke-linecap="round"/><line x1="31" y1="13" x2="24" y2="23" stroke="#ef4444" stroke-width="3" stroke-linecap="round"/></svg>`;
    } else {
      this.btnMute.innerHTML = `<svg viewBox="0 0 36 36"><path d="M6 14 L12 14 L20 8 L20 28 L12 22 L6 22 Z" fill="#263147"/><path d="M24 13 Q28 18 24 23" fill="none" stroke="#2196f3" stroke-width="2.8" stroke-linecap="round"/><path d="M27.5 9.5 Q33.5 18 27.5 26.5" fill="none" stroke="#2196f3" stroke-width="2.8" stroke-linecap="round"/></svg>`;
    }

    // Current Celestial Body Icon + Crisp Stage Name Badge (for Daniel!)
    this._currentBiomeIndex = biomeIndex;
    const b = BIOMES[biomeIndex] || BIOMES[0];
    const svg = renderCelestialSVG(b);
    this.btnStage.innerHTML = svg;
    this.stageBadgeIcon.innerHTML = svg;
    this.stageNameEl.textContent = b.name;
    if (this.factIcon && this.factText) {
      this.factIcon.innerHTML = svg;
      this.factText.textContent = b.funFact || '';
    }

    if (this.starCountEl.textContent !== String(stars)) {
      this.starCountEl.textContent = String(stars);
      this.starPill.classList.add('pop');
      clearTimeout(this._popTimer);
      this._popTimer = setTimeout(() => this.starPill.classList.remove('pop'), 220);
    }
  }

  setPickerOpen(open) {
    this.pickerOpen = !!open;
    if (this.pickerOpen && this.factOpen) {
      this.setFactOpen(false);
    }
    this.celestialDrawer.classList.toggle('hidden', !this.pickerOpen);
  }

  setFactOpen(open) {
    this.factOpen = !!open;
    if (this.factOpen) {
      if (this.pickerOpen) this.setPickerOpen(false);
      this.hideArrivalPop();
      const b = BIOMES[this._currentBiomeIndex] || BIOMES[0];
      if (this.factIcon) this.factIcon.innerHTML = renderCelestialSVG(b);
      if (this.factText) this.factText.textContent = b.funFact || '';
    }
    if (this.factCard) {
      this.factCard.classList.toggle('hidden', !this.factOpen);
    }
    if (this.btnFact) {
      this.btnFact.classList.toggle('active', this.factOpen);
    }
    this._renderFactBtnIcon();
  }
}
