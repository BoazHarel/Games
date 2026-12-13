import { VEHICLE_TYPES, PAINTS, WHEEL_STYLES, BADGES, ACCESSORIES } from './vehicles.js';
import { BIOMES } from './biomes.js';

const VEHICLE_SVGS = {
  bmx: `<svg viewBox="0 0 48 36"><circle cx="12" cy="24" r="7" fill="none" stroke="#263147" stroke-width="3.2"/><circle cx="36" cy="24" r="7" fill="none" stroke="#263147" stroke-width="3.2"/><path d="M12 24 L21 14 L32 14 L36 24 M21 14 L24 24 L12 24 M30 8 L33 14" fill="none" stroke="#f59e0b" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="22" cy="8" r="4" fill="#e63946"/></svg>`,
  monster: `<svg viewBox="0 0 48 36"><path d="M9 18 L12 10 L30 10 L35 16 L41 17 L41 22 L9 22 Z" fill="#43aa2b"/><circle cx="15" cy="26" r="8" fill="#263147"/><circle cx="15" cy="26" r="3.5" fill="#d8e0eb"/><circle cx="35" cy="26" r="8" fill="#263147"/><circle cx="35" cy="26" r="3.5" fill="#d8e0eb"/></svg>`,
  bronco: `<svg viewBox="0 0 48 36"><rect x="6" y="16" width="34" height="10" rx="2.5" fill="#2196f3"/><rect x="10" y="9" width="18" height="8" rx="1.5" fill="#f4f6f8"/><rect x="4" y="17" width="3" height="7" rx="1" fill="#263147"/><circle cx="14" cy="27" r="5.5" fill="#263147"/><circle cx="34" cy="27" r="5.5" fill="#263147"/></svg>`,
  pickup: `<svg viewBox="0 0 48 36"><path d="M7 18 L22 18 L22 10 L34 10 L39 17 L42 18 L42 25 L7 25 Z" fill="#fb6f24"/><circle cx="14" cy="15" r="3.5" fill="#ff595e"/><circle cx="14" cy="26" r="5.5" fill="#263147"/><circle cx="35" cy="26" r="5.5" fill="#263147"/></svg>`,
  fire: `<svg viewBox="0 0 48 36"><rect x="6" y="14" width="36" height="12" rx="2" fill="#e63946"/><rect x="28" y="9" width="12" height="7" rx="1.5" fill="#e63946"/><rect x="8" y="11" width="17" height="3" fill="#cbd5e1"/><rect x="31" y="6" width="5" height="3" rx="1" fill="#3b82f6"/><circle cx="14" cy="27" r="5.5" fill="#263147"/><circle cx="35" cy="27" r="5.5" fill="#263147"/></svg>`,
  rally: `<svg viewBox="0 0 48 36"><path d="M6 12 L11 18 L18 11 L30 11 L41 21 L41 25 L8 25 Z" fill="#8b5cf6"/><rect x="5" y="11" width="7" height="3" rx="1" fill="#263147"/><circle cx="14" cy="26" r="5.5" fill="#263147"/><circle cx="35" cy="26" r="5.5" fill="#263147"/></svg>`,
};

const WHEEL_SVGS = {
  street: `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="11" fill="#263147"/><circle cx="18" cy="18" r="6" fill="#d8e0eb"/></svg>`,
  knobby: `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="12" fill="none" stroke="#263147" stroke-width="5" stroke-dasharray="4 2.3"/><circle cx="18" cy="18" r="10" fill="#263147"/><circle cx="18" cy="18" r="5.5" fill="#d8e0eb"/></svg>`,
  monster: `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="14.5" fill="none" stroke="#263147" stroke-width="5" stroke-dasharray="5 2.5"/><circle cx="18" cy="18" r="12.5" fill="#263147"/><circle cx="18" cy="18" r="6" fill="#d8e0eb"/></svg>`,
  star: `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="12" fill="#263147"/><polygon points="18,9 20.5,14.5 26.5,15 22,19 23.2,25 18,22 12.8,25 14,19 9.5,15 15.5,14.5" fill="#ffd426"/></svg>`,
};

const BADGE_SVGS = {
  horse: `<svg viewBox="0 0 36 36"><rect x="4" y="6" width="28" height="24" rx="5" fill="#cbd5e1"/><path d="M10 24 L13 17 L9 14 L15 12 L20 9 L25 11 L23 16 L26 23 L22 24 L20 19 L14 19 Z" fill="#263147"/></svg>`,
  oval: `<svg viewBox="0 0 36 36"><ellipse cx="18" cy="18" rx="14" ry="9" fill="#1664d9" stroke="#cbd5e1" stroke-width="2.5"/><ellipse cx="18" cy="18" rx="8" ry="4.5" fill="none" stroke="#ffffff" stroke-width="2"/></svg>`,
  star: `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="12" fill="#263147"/><polygon points="18,9 20.6,14.5 26.8,15.3 22.3,19.6 23.4,25.7 18,22.8 12.6,25.7 13.7,19.6 9.2,15.3 15.4,14.5" fill="#ffd426"/></svg>`,
  bolt: `<svg viewBox="0 0 36 36"><rect x="4" y="6" width="28" height="24" rx="5" fill="#263147"/><polygon points="20,7 11,19 17,19 15,29 25,16 19,16" fill="#ffe12b"/></svg>`,
  crown: `<svg viewBox="0 0 36 36"><rect x="4" y="6" width="28" height="24" rx="5" fill="#475569"/><polygon points="8,24 7,12 14,17 18,9 22,17 29,12 28,24" fill="#ffca28"/></svg>`,
  shield: `<svg viewBox="0 0 36 36"><path d="M9 8 L27 8 L27 19 L18 29 L9 19 Z" fill="#e63946" stroke="#cbd5e1" stroke-width="2.2"/><rect x="16.5" y="9" width="3" height="17" fill="#ffd426"/></svg>`,
};

const ACCESSORY_SVGS = {
  none: `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="11" fill="none" stroke="#94a3b8" stroke-width="3"/><line x1="10" y1="26" x2="26" y2="10" stroke="#94a3b8" stroke-width="3" stroke-linecap="round"/></svg>`,
  lightbar: `<svg viewBox="0 0 36 36"><rect x="5" y="14" width="13" height="8" rx="2" fill="#ff3b30"/><rect x="18" y="14" width="13" height="8" rx="2" fill="#2196f3"/></svg>`,
  flag: `<svg viewBox="0 0 36 36"><rect x="11" y="7" width="3" height="22" rx="1.5" fill="#475569"/><polygon points="14,8 30,13 14,18" fill="#ff4b3e"/></svg>`,
  surfboard: `<svg viewBox="0 0 36 36"><ellipse cx="18" cy="18" rx="14" ry="5.5" transform="rotate(-24 18 18)" fill="#20d6c7"/><line x1="7" y1="23" x2="29" y2="13" stroke="#ffd23f" stroke-width="2.5"/></svg>`,
  flames: `<svg viewBox="0 0 36 36"><path d="M18 6 C25 14 27 22 21 28 C19 23 15 24 15 28 C9 23 11 14 18 6 Z" fill="#ff7b1c"/><path d="M18 14 C21 19 21 24 18 27 C15 24 15 19 18 14 Z" fill="#ffd426"/></svg>`,
};

export class GarageUI {
  constructor(callbacks) {
    this.cb = callbacks;
    this.drawer = document.getElementById('garage-drawer');
    this.starPill = document.getElementById('star-pill');
    this.starCountEl = document.getElementById('star-count');
    this.btnMood = document.getElementById('btn-mood');
    this.btnMute = document.getElementById('btn-mute');
    this.btnStage = document.getElementById('btn-stage');
    this.btnGarage = document.getElementById('btn-garage');
    this.btnHorn = document.getElementById('btn-horn');
    this.btnPlay = document.getElementById('btn-play');

    this.isOpen = false;
    this._bindHud();
    this._renderGarageRows();
  }

  _bindHud() {
    const stop = (e) => e.stopPropagation();
    [this.btnMood, this.btnMute, this.btnStage, this.btnGarage, this.btnHorn, this.drawer].forEach((el) => {
      el.addEventListener('pointerdown', stop);
    });

    this.btnMood.addEventListener('click', () => this.cb.onCycleMood());
    this.btnMute.addEventListener('click', () => this.cb.onToggleMute());
    this.btnStage.addEventListener('click', () => this.cb.onCycleStage());
    this.btnGarage.addEventListener('click', () => this.setOpen(!this.isOpen));
    this.btnPlay.addEventListener('click', () => this.setOpen(false));
    this.btnHorn.addEventListener('pointerdown', () => this.cb.onHorn());

    this.btnHorn.innerHTML = `<svg viewBox="0 0 44 44"><path d="M8 17 L16 17 L28 9 L28 35 L16 27 L8 27 Z" fill="#263147" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/><path d="M32 15 Q37 22 32 29" fill="none" stroke="#263147" stroke-width="3" stroke-linecap="round"/><path d="M36 11 Q43 22 36 33" fill="none" stroke="#263147" stroke-width="3" stroke-linecap="round"/></svg>`;
    this.btnGarage.innerHTML = `<svg viewBox="0 0 40 40"><path d="M8 22 L11 14 L25 14 L29 19 L34 20 L34 26 L8 26 Z" fill="#2196f3"/><circle cx="14" cy="27" r="4" fill="#263147"/><circle cx="29" cy="27" r="4" fill="#263147"/><path d="M26 7 A5 5 0 0 1 33 14 L28 19 L25 16 L30 11" fill="none" stroke="#263147" stroke-width="3" stroke-linecap="round"/></svg>`;
  }

  _renderGarageRows() {
    this.vehicleBtns = [];
    this.paintBtns = [];
    this.wheelBtns = [];
    this.badgeBtns = [];
    this.accBtns = [];

    const rowV = document.getElementById('row-vehicles');
    VEHICLE_TYPES.forEach((v) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'g-item';
      b.innerHTML = VEHICLE_SVGS[v];
      b.addEventListener('click', () => this.cb.onCustomize({ vehicle: v }));
      rowV.appendChild(b);
      this.vehicleBtns.push({ id: v, el: b });
    });

    const rowP = document.getElementById('row-paints');
    PAINTS.forEach((p, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'g-item g-paint';
      b.style.background = p.hex;
      b.addEventListener('click', () => this.cb.onCustomize({ paint: idx }));
      rowP.appendChild(b);
      this.paintBtns.push({ id: idx, el: b });
    });

    const rowW = document.getElementById('row-wheels');
    WHEEL_STYLES.forEach((w, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'g-item';
      b.innerHTML = WHEEL_SVGS[w.id];
      b.addEventListener('click', () => this.cb.onCustomize({ wheel: idx }));
      rowW.appendChild(b);
      this.wheelBtns.push({ id: idx, el: b });
    });

    const rowB = document.getElementById('row-badges');
    BADGES.forEach((badge, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'g-item';
      b.innerHTML = BADGE_SVGS[badge];
      b.addEventListener('click', () => this.cb.onCustomize({ badge: idx }));
      rowB.appendChild(b);
      this.badgeBtns.push({ id: idx, el: b });
    });

    const rowA = document.getElementById('row-accessories');
    ACCESSORIES.forEach((acc, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'g-item';
      b.innerHTML = ACCESSORY_SVGS[acc];
      b.addEventListener('click', () => this.cb.onCustomize({ accessory: idx }));
      rowA.appendChild(b);
      this.accBtns.push({ id: idx, el: b });
    });
  }

  syncState(config, moodKey, muted, biomeIndex, stars) {
    this.vehicleBtns.forEach((x) => x.el.classList.toggle('active', x.id === config.vehicle));
    this.paintBtns.forEach((x) => x.el.classList.toggle('active', x.id === config.paint));
    this.wheelBtns.forEach((x) => x.el.classList.toggle('active', x.id === config.wheel));
    this.badgeBtns.forEach((x) => x.el.classList.toggle('active', x.id === config.badge));
    this.accBtns.forEach((x) => x.el.classList.toggle('active', x.id === config.accessory));

    // Mood icon: sun / sunset / moon
    if (moodKey === 'day') {
      this.btnMood.innerHTML = `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="7.5" fill="#ffb703"/><g stroke="#ffb703" stroke-width="2.6" stroke-linecap="round"><line x1="18" y1="3" x2="18" y2="7"/><line x1="18" y1="29" x2="18" y2="33"/><line x1="3" y1="18" x2="7" y2="18"/><line x1="29" y1="18" x2="33" y2="18"/><line x1="7.5" y1="7.5" x2="10.2" y2="10.2"/><line x1="25.8" y1="25.8" x2="28.5" y2="28.5"/><line x1="28.5" y1="7.5" x2="25.8" y2="10.2"/><line x1="10.2" y1="25.8" x2="7.5" y2="28.5"/></g></svg>`;
    } else if (moodKey === 'sunset') {
      this.btnMood.innerHTML = `<svg viewBox="0 0 36 36"><path d="M9 23 A9 9 0 0 1 27 23 Z" fill="#ff7b29"/><line x1="5" y1="24" x2="31" y2="24" stroke="#ff9f1c" stroke-width="3" stroke-linecap="round"/><line x1="9" y1="29" x2="27" y2="29" stroke="#ffb703" stroke-width="2.5" stroke-linecap="round"/></svg>`;
    } else {
      this.btnMood.innerHTML = `<svg viewBox="0 0 36 36"><path d="M23 7 A11 11 0 1 0 29 25 A8.5 8.5 0 1 1 23 7 Z" fill="#4f6bed"/><circle cx="26" cy="11" r="2" fill="#ffd426"/></svg>`;
    }

    // Mute icon
    if (muted) {
      this.btnMute.innerHTML = `<svg viewBox="0 0 36 36"><path d="M6 14 L12 14 L20 8 L20 28 L12 22 L6 22 Z" fill="#64748b"/><line x1="24" y1="13" x2="31" y2="23" stroke="#ef4444" stroke-width="3" stroke-linecap="round"/><line x1="31" y1="13" x2="24" y2="23" stroke="#ef4444" stroke-width="3" stroke-linecap="round"/></svg>`;
    } else {
      this.btnMute.innerHTML = `<svg viewBox="0 0 36 36"><path d="M6 14 L12 14 L20 8 L20 28 L12 22 L6 22 Z" fill="#263147"/><path d="M24 13 Q28 18 24 23" fill="none" stroke="#2196f3" stroke-width="2.8" stroke-linecap="round"/><path d="M27.5 9.5 Q33.5 18 27.5 26.5" fill="none" stroke="#2196f3" stroke-width="2.8" stroke-linecap="round"/></svg>`;
    }

    // Stage Planet icon
    const b = BIOMES[biomeIndex] || BIOMES[0];
    this.btnStage.innerHTML = `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="11" fill="${b.iconColor}" stroke="#263147" stroke-width="2"/><ellipse cx="18" cy="18" rx="15" ry="4.5" transform="rotate(-20 18 18)" fill="none" stroke="${b.iconRing}" stroke-width="3"/></svg>`;

    // Star counter
    if (this.starCountEl.textContent !== String(stars)) {
      this.starCountEl.textContent = String(stars);
      this.starPill.classList.add('pop');
      clearTimeout(this._popTimer);
      this._popTimer = setTimeout(() => this.starPill.classList.remove('pop'), 220);
    }
  }

  setOpen(open) {
    this.isOpen = !!open;
    this.drawer.classList.toggle('hidden', !this.isOpen);
    this.cb.onGarageToggle(this.isOpen);
  }
}
