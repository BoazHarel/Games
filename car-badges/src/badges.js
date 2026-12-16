/**
 * Badge Beep! — Original stylized geometric car badges & vehicle silhouettes.
 *
 * 100% original hand-authored inline geometric SVG emblems (no trademarked logo
 * image files copied from the web, no external URLs, no <image> elements).
 * Pure DOM-free ES module so Node unit tests can validate every entry directly.
 */

/** @typedef {'supercar' | 'wedge' | 'suv' | 'pickup' | 'hatch' | 'rally'} CarStyle */

/**
 * @typedef {object} HornProfile
 * @property {'rev' | 'honk' | 'ev' | 'rally' | 'chime' | 'airhorn'} kind
 * @property {number[]} notes - Primary frequencies in Hz
 * @property {number} revStart - Engine sweep start Hz
 * @property {number} revEnd - Engine sweep peak Hz
 * @property {number} duration - Seconds
 */

/**
 * @typedef {object} CarBadge
 * @property {string} id
 * @property {string} spokenName
 * @property {[string, string, string]} palette - [primary, secondary, accent]
 * @property {CarStyle} carStyle
 * @property {HornProfile} hornProfile
 * @property {string} svgInner - Hand-drawn geometric SVG markup inside a 100x100 viewBox
 */

/** @type {readonly CarBadge[]} */
export const BADGES = Object.freeze([
  Object.freeze({
    id: 'ferrari',
    spokenName: 'Ferrari',
    palette: ['#dc2626', '#fde047', '#16a34a'],
    carStyle: 'supercar',
    hornProfile: { kind: 'rev', notes: [523, 659], revStart: 130, revEnd: 460, duration: 0.46 },
    svgInner: `
      <path d="M16 10h68v38c0 24-15 37-34 44C31 85 16 72 16 48Z" fill="#fde047" stroke="#18181b" stroke-width="4.5" stroke-linejoin="round"/>
      <rect x="20" y="14" width="20" height="8" rx="1" fill="#16a34a"/>
      <rect x="40" y="14" width="20" height="8" rx="1" fill="#ffffff"/>
      <rect x="60" y="14" width="20" height="8" rx="1" fill="#dc2626"/>
      <path d="M44 74c2-11 7-18 6-24-4 4-9 6-14 4 4-6 10-12 13-18-3-1-5-3-5-6 4-1 7 1 10 3 2-3 4-5 7-6-1 3-1 6 1 8 4 3 7 8 7 14-4-2-7-2-10 0 2 5 6 10 10 14-5 2-9 0-12-4-1 6 1 12 3 17-5 2-11 2-16-2Z" fill="#18181b"/>
      <path d="M23 26c14-3 36-3 54 0" stroke="#ffffff" stroke-opacity="0.45" stroke-width="2.5" stroke-linecap="round" fill="none"/>
    `,
  }),
  Object.freeze({
    id: 'lamborghini',
    spokenName: 'Lamborghini',
    palette: ['#facc15', '#111827', '#f97316'],
    carStyle: 'wedge',
    hornProfile: { kind: 'rev', notes: [294, 440], revStart: 95, revEnd: 360, duration: 0.5 },
    svgInner: `
      <path d="M16 14L50 8l34 6v36c0 22-14 35-34 42C30 85 16 72 16 50Z" fill="#111827" stroke="#facc15" stroke-width="5" stroke-linejoin="round"/>
      <path d="M26 30c4-8 12-9 18-4l6 4 6-4c6-5 14-4 18 4-5-1-9 0-13 5l-2 11 7 12-16 14-16-14 7-12-2-11c-4-5-8-6-13-5Z" fill="#facc15"/>
      <circle cx="43" cy="46" r="2.8" fill="#111827"/>
      <circle cx="57" cy="46" r="2.8" fill="#111827"/>
      <path d="M44 58h12l-6 6Z" fill="#111827"/>
    `,
  }),
  Object.freeze({
    id: 'porsche',
    spokenName: 'Porsche',
    palette: ['#eab308', '#dc2626', '#111827'],
    carStyle: 'supercar',
    hornProfile: { kind: 'rev', notes: [392, 587], revStart: 120, revEnd: 410, duration: 0.44 },
    svgInner: `
      <path d="M16 12h68v38c0 22-15 35-34 42C31 85 16 72 16 50Z" fill="#eab308" stroke="#111827" stroke-width="4.5" stroke-linejoin="round"/>
      <rect x="20" y="16" width="60" height="10" fill="#111827"/>
      <path d="M20 26h30v26H20Z" fill="#fde047"/>
      <path d="M50 26h30v26H50Z" fill="#dc2626"/>
      <rect x="50" y="33" width="30" height="5" fill="#111827"/>
      <rect x="50" y="43" width="30" height="5" fill="#111827"/>
      <path d="M20 52h30v24c-14-4-24-12-30-24Z" fill="#dc2626"/>
      <rect x="24" y="58" width="26" height="5" fill="#111827"/>
      <path d="M50 52h30c-6 12-16 20-30 24Z" fill="#fde047"/>
      <polygon points="50,36 62,48 50,64 38,48" fill="#facc15" stroke="#111827" stroke-width="3"/>
      <circle cx="50" cy="49" r="5" fill="#111827"/>
    `,
  }),
  Object.freeze({
    id: 'bmw',
    spokenName: 'BMW',
    palette: ['#0284c7', '#f8fafc', '#0f172a'],
    carStyle: 'rally',
    hornProfile: { kind: 'chime', notes: [440, 554], revStart: 140, revEnd: 310, duration: 0.38 },
    svgInner: `
      <circle cx="50" cy="50" r="43" fill="#0f172a" stroke="#e2e8f0" stroke-width="5"/>
      <circle cx="50" cy="50" r="30" fill="#ffffff" stroke="#94a3b8" stroke-width="2.5"/>
      <path d="M50 20A30 30 0 0 0 20 50h30Z" fill="#0ea5e9"/>
      <path d="M50 80A30 30 0 0 0 80 50H50Z" fill="#0ea5e9"/>
      <line x1="20" y1="50" x2="80" y2="50" stroke="#0f172a" stroke-width="2.5"/>
      <line x1="50" y1="20" x2="50" y2="80" stroke="#0f172a" stroke-width="2.5"/>
      <circle cx="50" cy="14" r="3" fill="#e2e8f0"/>
    `,
  }),
  Object.freeze({
    id: 'mercedes',
    spokenName: 'Mercedes-Benz',
    palette: ['#64748b', '#e2e8f0', '#0f172a'],
    carStyle: 'supercar',
    hornProfile: { kind: 'chime', notes: [392, 494, 587], revStart: 130, revEnd: 260, duration: 0.44 },
    svgInner: `
      <circle cx="50" cy="50" r="43" fill="#0f172a" stroke="#cbd5e1" stroke-width="5.5"/>
      <circle cx="50" cy="50" r="36" fill="none" stroke="#f8fafc" stroke-width="3.5"/>
      <polygon points="50,15 56,46 50,51 44,46" fill="#f8fafc"/>
      <polygon points="81,68 51,55 50,51 56,47" fill="#cbd5e1"/>
      <polygon points="19,68 44,47 50,51 49,55" fill="#e2e8f0"/>
      <circle cx="50" cy="50" r="4" fill="#ffffff"/>
    `,
  }),
  Object.freeze({
    id: 'audi',
    spokenName: 'Audi',
    palette: ['#334155', '#f1f5f9', '#dc2626'],
    carStyle: 'rally',
    hornProfile: { kind: 'honk', notes: [415, 523], revStart: 135, revEnd: 320, duration: 0.4 },
    svgInner: `
      <rect x="6" y="20" width="88" height="60" rx="30" fill="#1e293b" stroke="#cbd5e1" stroke-width="4.5"/>
      <circle cx="26" cy="50" r="13.5" fill="none" stroke="#f8fafc" stroke-width="5"/>
      <circle cx="42" cy="50" r="13.5" fill="none" stroke="#e2e8f0" stroke-width="5"/>
      <circle cx="58" cy="50" r="13.5" fill="none" stroke="#f8fafc" stroke-width="5"/>
      <circle cx="74" cy="50" r="13.5" fill="none" stroke="#e2e8f0" stroke-width="5"/>
    `,
  }),
  Object.freeze({
    id: 'tesla',
    spokenName: 'Tesla',
    palette: ['#dc2626', '#f8fafc', '#38bdf8'],
    carStyle: 'wedge',
    hornProfile: { kind: 'ev', notes: [523, 784, 1046], revStart: 220, revEnd: 880, duration: 0.48 },
    svgInner: `
      <path d="M16 14h68v34c0 22-14 36-34 44C30 84 16 70 16 48Z" fill="#dc2626" stroke="#f8fafc" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M25 27c15-5 35-5 50 0l-3 6c-13-3-31-3-44 0Z" fill="#ffffff"/>
      <path d="M29 36c13-3 29-3 42 0l-5 7h-10l-6 34-6-34H34Z" fill="#ffffff"/>
      <polygon points="50,43 54,53 50,53 52,63 45,51 49,51" fill="#fde047"/>
    `,
  }),
  Object.freeze({
    id: 'ford',
    spokenName: 'Ford',
    palette: ['#1d4ed8', '#f8fafc', '#60a5fa'],
    carStyle: 'pickup',
    hornProfile: { kind: 'honk', notes: [349, 440], revStart: 110, revEnd: 270, duration: 0.42 },
    svgInner: `
      <ellipse cx="50" cy="50" rx="44" ry="29" fill="#1d4ed8" stroke="#f8fafc" stroke-width="5"/>
      <ellipse cx="50" cy="50" rx="38" ry="23" fill="none" stroke="#93c5fd" stroke-width="2.5"/>
      <path d="M21 56c8-18 19-20 27-10 8 9 19 8 31-8" fill="none" stroke="#ffffff" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M27 60c13-4 28-4 45-10" fill="none" stroke="#bfdbfe" stroke-width="3.5" stroke-linecap="round"/>
    `,
  }),
  Object.freeze({
    id: 'chevrolet',
    spokenName: 'Chevrolet',
    palette: ['#f59e0b', '#1e293b', '#fde047'],
    carStyle: 'pickup',
    hornProfile: { kind: 'airhorn', notes: [262, 330], revStart: 90, revEnd: 250, duration: 0.46 },
    svgInner: `
      <rect x="8" y="16" width="84" height="68" rx="20" fill="#1e293b" stroke="#f8fafc" stroke-width="4"/>
      <polygon points="15,43 37,43 40,34 63,34 60,43 85,43 79,57 60,57 57,66 34,66 37,57 21,57" fill="#facc15" stroke="#f8fafc" stroke-width="4" stroke-linejoin="round"/>
      <polygon points="22,47 41,47 43,39 58,39 56,47 78,47 75,53 56,53 54,61 39,61 41,53 25,53" fill="#f59e0b"/>
    `,
  }),
  Object.freeze({
    id: 'jeep',
    spokenName: 'Jeep',
    palette: ['#15803d', '#fde047', '#1e293b'],
    carStyle: 'suv',
    hornProfile: { kind: 'airhorn', notes: [247, 311], revStart: 85, revEnd: 230, duration: 0.48 },
    svgInner: `
      <rect x="8" y="20" width="84" height="60" rx="18" fill="#15803d" stroke="#f8fafc" stroke-width="4.5"/>
      <circle cx="22" cy="50" r="10" fill="#fde047" stroke="#18181b" stroke-width="3"/>
      <circle cx="78" cy="50" r="10" fill="#fde047" stroke="#18181b" stroke-width="3"/>
      <rect x="35" y="32" width="4.5" height="36" rx="2.2" fill="#18181b"/>
      <rect x="42.5" y="32" width="4.5" height="36" rx="2.2" fill="#18181b"/>
      <rect x="50" y="32" width="4.5" height="36" rx="2.2" fill="#18181b"/>
      <rect x="57.5" y="32" width="4.5" height="36" rx="2.2" fill="#18181b"/>
      <rect x="65" y="32" width="4.5" height="36" rx="2.2" fill="#18181b"/>
    `,
  }),
  Object.freeze({
    id: 'toyota',
    spokenName: 'Toyota',
    palette: ['#dc2626', '#f8fafc', '#1e293b'],
    carStyle: 'suv',
    hornProfile: { kind: 'honk', notes: [466, 587], revStart: 120, revEnd: 290, duration: 0.36 },
    svgInner: `
      <circle cx="50" cy="50" r="43" fill="#dc2626" stroke="#f8fafc" stroke-width="4.5"/>
      <ellipse cx="50" cy="50" rx="34" ry="23" fill="none" stroke="#ffffff" stroke-width="5.5"/>
      <ellipse cx="50" cy="50" rx="11" ry="22" fill="none" stroke="#ffffff" stroke-width="5"/>
      <ellipse cx="50" cy="39" rx="22" ry="9" fill="none" stroke="#ffffff" stroke-width="5"/>
    `,
  }),
  Object.freeze({
    id: 'subaru',
    spokenName: 'Subaru',
    palette: ['#1e3a8a', '#facc15', '#38bdf8'],
    carStyle: 'rally',
    hornProfile: { kind: 'rally', notes: [330, 440, 554], revStart: 115, revEnd: 375, duration: 0.45 },
    svgInner: `
      <ellipse cx="50" cy="50" rx="44" ry="30" fill="#1e3a8a" stroke="#e2e8f0" stroke-width="5"/>
      <polygon points="31,32 35,45 47,49 35,53 31,66 27,53 15,49 27,45" fill="#fde047"/>
      <polygon points="56,31 58.5,37 64,39 58.5,41 56,47 53.5,41 48,39 53.5,37" fill="#fef08a"/>
      <polygon points="72,34 74,39 79,41 74,43 72,48 70,43 65,41 70,39" fill="#fef08a"/>
      <polygon points="54,52 56.5,57 62,59 56.5,61 54,66 51.5,61 46,59 51.5,57" fill="#fef08a"/>
      <polygon points="69,50 71,55 76,57 71,59 69,64 67,59 62,57 67,55" fill="#fef08a"/>
      <polygon points="81,46 82.5,50 86.5,51.5 82.5,53 81,57 79.5,53 75.5,51.5 79.5,50" fill="#fef08a"/>
    `,
  }),
  Object.freeze({
    id: 'volkswagen',
    spokenName: 'Volkswagen',
    palette: ['#2563eb', '#f8fafc', '#0f172a'],
    carStyle: 'hatch',
    hornProfile: { kind: 'honk', notes: [523, 698], revStart: 140, revEnd: 310, duration: 0.36 },
    svgInner: `
      <circle cx="50" cy="50" r="43" fill="#2563eb" stroke="#f8fafc" stroke-width="5"/>
      <circle cx="50" cy="50" r="35" fill="none" stroke="#ffffff" stroke-width="4"/>
      <polyline points="30,24 50,52 70,24" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <polyline points="24,42 38,74 50,52 62,74 76,42" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    `,
  }),
  Object.freeze({
    id: 'volvo',
    spokenName: 'Volvo',
    palette: ['#0369a1', '#e2e8f0', '#facc15'],
    carStyle: 'suv',
    hornProfile: { kind: 'chime', notes: [349, 440, 523], revStart: 120, revEnd: 270, duration: 0.42 },
    svgInner: `
      <circle cx="47" cy="53" r="34" fill="#0369a1" stroke="#e2e8f0" stroke-width="6"/>
      <line x1="23" y1="77" x2="71" y2="29" stroke="#f8fafc" stroke-width="9" stroke-linecap="round"/>
      <line x1="70" y1="30" x2="86" y2="14" stroke="#e2e8f0" stroke-width="6.5" stroke-linecap="round"/>
      <polyline points="71,14 86,14 86,29" fill="none" stroke="#e2e8f0" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="26" y="45" width="42" height="16" rx="6" fill="#0f172a" stroke="#f8fafc" stroke-width="3"/>
      <circle cx="38" cy="53" r="3" fill="#facc15"/>
      <circle cx="47" cy="53" r="3" fill="#facc15"/>
      <circle cx="56" cy="53" r="3" fill="#facc15"/>
    `,
  }),
  Object.freeze({
    id: 'maserati',
    spokenName: 'Maserati',
    palette: ['#1e3a8a', '#f8fafc', '#dc2626'],
    carStyle: 'supercar',
    hornProfile: { kind: 'rev', notes: [370, 494], revStart: 115, revEnd: 400, duration: 0.46 },
    svgInner: `
      <ellipse cx="50" cy="50" rx="34" ry="43" fill="#1e3a8a" stroke="#f8fafc" stroke-width="4.5"/>
      <rect x="46.5" y="24" width="7" height="54" rx="3" fill="#f8fafc"/>
      <path d="M29 36v14c0 10 9 16 21 16s21-6 21-16V36" fill="none" stroke="#f8fafc" stroke-width="6.5" stroke-linecap="round"/>
      <polygon points="50,15 57,29 43,29" fill="#dc2626"/>
      <polygon points="29,26 35,39 23,39" fill="#f8fafc"/>
      <polygon points="71,26 77,39 65,39" fill="#f8fafc"/>
      <rect x="37" y="75" width="26" height="6" rx="3" fill="#dc2626"/>
    `,
  }),
  Object.freeze({
    id: 'mitsubishi',
    spokenName: 'Mitsubishi',
    palette: ['#e11d48', '#f8fafc', '#1e293b'],
    carStyle: 'rally',
    hornProfile: { kind: 'rally', notes: [392, 523, 659], revStart: 130, revEnd: 390, duration: 0.42 },
    svgInner: `
      <circle cx="50" cy="50" r="43" fill="#f8fafc" stroke="#1e293b" stroke-width="4.5"/>
      <polygon points="50,15 62,36 50,53 38,36" fill="#e11d48"/>
      <polygon points="50,53 32,53 20,74 38,74" fill="#e11d48"/>
      <polygon points="50,53 68,53 80,74 62,74" fill="#e11d48"/>
    `,
  }),
]);

export const BADGE_BY_ID = Object.freeze(
  Object.fromEntries(BADGES.map((badge) => [badge.id, badge]))
);

/**
 * Renders an original stylized badge SVG string.
 * @param {CarBadge} badge
 * @param {string} [className]
 * @returns {string}
 */
export function renderBadgeSvg(badge, className = 'badge-svg') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" class="${className}" aria-hidden="true" focusable="false">${badge.svgInner}</svg>`;
}

/**
 * Renders a playful stylized side-profile car SVG painted in the brand's palette.
 * @param {CarStyle} carStyle
 * @param {[string, string, string]} palette
 * @returns {string}
 */
export function renderCarSvg(carStyle, palette) {
  const [primary, secondary, accent] = palette;
  const bodies = {
    supercar: `
      <path d="M12 52 L28 36 L68 32 L106 36 L138 48 L154 52 C158 53 160 57 160 61 L156 67 L14 67 C9 67 8 56 12 52 Z" fill="${primary}" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M46 37 L70 34 L100 37 L112 48 L42 48 Z" fill="#e0f2fe" stroke="#0f172a" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="20" y="54" width="124" height="5" rx="2.5" fill="${secondary}"/>
      <path d="M12 43 L24 46 L18 50 L10 49 Z" fill="${accent}" stroke="#0f172a" stroke-width="2"/>
    `,
    wedge: `
      <path d="M10 56 L36 37 L84 31 L148 47 L159 56 L156 67 L12 67 Z" fill="${primary}" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M52 37 L85 33 L116 44 L54 46 Z" fill="#bae6fd" stroke="#0f172a" stroke-width="2.5" stroke-linejoin="round"/>
      <polygon points="18,56 138,53 142,58 18,60" fill="${secondary}"/>
      <rect x="142" y="51" width="11" height="5" rx="2.5" fill="#fef08a"/>
    `,
    suv: `
      <path d="M14 34 C14 27 20 24 27 24 L104 24 C112 24 118 28 122 36 L150 42 C156 44 159 48 159 54 L159 67 L14 67 Z" fill="${primary}" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
      <rect x="26" y="31" width="32" height="17" rx="4" fill="#e0f2fe" stroke="#0f172a" stroke-width="2.5"/>
      <rect x="65" y="31" width="40" height="17" rx="4" fill="#e0f2fe" stroke="#0f172a" stroke-width="2.5"/>
      <rect x="24" y="53" width="120" height="5" rx="2.5" fill="${secondary}"/>
      <circle cx="151" cy="52" r="5" fill="#fef08a" stroke="#0f172a" stroke-width="2"/>
    `,
    pickup: `
      <path d="M12 42 L68 42 L68 25 L108 25 C115 25 121 30 125 38 L152 43 C157 44 160 48 160 54 L160 67 L12 67 Z" fill="${primary}" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M76 31 L106 31 L115 44 L76 44 Z" fill="#e0f2fe" stroke="#0f172a" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="18" y="53" width="130" height="5" rx="2.5" fill="${secondary}"/>
      <rect x="146" y="49" width="10" height="7" rx="3" fill="#fef08a" stroke="#0f172a" stroke-width="2"/>
    `,
    hatch: `
      <path d="M18 52 C20 34 38 24 68 24 L98 24 C116 24 128 34 134 44 L150 47 C156 48 159 53 159 59 L157 67 L16 67 Z" fill="${primary}" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M40 44 C44 33 56 30 76 30 L76 44 Z" fill="#e0f2fe" stroke="#0f172a" stroke-width="2.5"/>
      <path d="M84 30 L98 30 C110 30 118 36 122 44 L84 44 Z" fill="#e0f2fe" stroke="#0f172a" stroke-width="2.5"/>
      <rect x="26" y="53" width="118" height="5" rx="2.5" fill="${secondary}"/>
      <circle cx="149" cy="54" r="5" fill="#fef08a" stroke="#0f172a" stroke-width="2"/>
    `,
    rally: `
      <path d="M12 46 L26 46 L42 29 L102 29 L124 44 L152 48 C157 49 160 53 160 58 L158 67 L14 67 Z" fill="${primary}" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M48 34 L98 34 L112 45 L42 45 Z" fill="#e0f2fe" stroke="#0f172a" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M10 35 L26 35 L22 46 L14 46 Z" fill="${accent}" stroke="#0f172a" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="24" y="53" width="120" height="5" rx="2.5" fill="${secondary}"/>
      <circle cx="150" cy="54" r="4.5" fill="#fef08a" stroke="#0f172a" stroke-width="2"/>
    `,
  };

  const body = bodies[carStyle] || bodies.supercar;
  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 172 86" class="car-svg" aria-hidden="true" focusable="false">
      ${body}
      <g class="car-wheel-back">
        <circle cx="44" cy="67" r="14" fill="#18181b" stroke="#f8fafc" stroke-width="3"/>
        <circle cx="44" cy="67" r="6" fill="${secondary}"/>
      </g>
      <g class="car-wheel-front">
        <circle cx="128" cy="67" r="14" fill="#18181b" stroke="#f8fafc" stroke-width="3"/>
        <circle cx="128" cy="67" r="6" fill="${secondary}"/>
      </g>
    </svg>
  `;
}
