/**
 * Badge Beep! — Real car manufacturer logos & vehicle silhouettes.
 *
 * All 16 badges render faithful, full-color manufacturer logos (sourced from
 * car-badges/assets/logos/<id>.svg and bundled inline via real-logos.js for
 * zero runtime network fetches). Pure DOM-free ES module.
 */

import { REAL_LOGO_SVG_INNER } from './real-logos.js';

/** @typedef {'supercar' | 'wedge' | 'suv' | 'pickup' | 'hatch' | 'rally'} CarStyle */

/**
 * @typedef {object} HornProfile
 * @property {'sweep' | 'honk' | 'chime' | 'ev' | 'rally' | 'airhorn' | 'melody' | 'trill'} kind
 * @property {'sawtooth' | 'square' | 'triangle' | 'sine'} wave
 * @property {number[]} notes - Primary note/chord frequencies in Hz (always rendered by audio.js)
 * @property {number[]} pattern - Pulse start offsets in seconds
 * @property {number[]} [pulseLengths] - Optional per-pulse durations in seconds
 * @property {number} revStart - Engine/sweep start Hz
 * @property {number} revEnd - Engine/sweep peak Hz
 * @property {number} duration - Total seconds
 * @property {number} [vibratoHz] - Optional wobble/trill modulation rate in Hz
 */

/**
 * @typedef {object} CarBadge
 * @property {string} id
 * @property {string} spokenName
 * @property {[string, string, string]} palette - [primary, secondary, accent]
 * @property {CarStyle} carStyle
 * @property {HornProfile} hornProfile
 * @property {string} logoAsset - Relative path to the standalone real logo SVG under car-badges/
 * @property {string} svgInner - Real manufacturer logo SVG markup inside a 100x100 viewBox
 */

/** @type {readonly CarBadge[]} */
export const BADGES = Object.freeze([
  // 1. Ferrari — Yellow shield with black prancing horse and Italian flag top band
  Object.freeze({
    id: 'ferrari',
    spokenName: 'Ferrari',
    palette: ['#dc2626', '#fde047', '#16a34a'],
    carStyle: 'supercar',
    hornProfile: {
      kind: 'sweep',
      wave: 'sawtooth',
      notes: [659, 880],
      pattern: [0, 0.22],
      revStart: 240,
      revEnd: 780,
      duration: 0.52,
    },
    logoAsset: 'assets/logos/ferrari.svg',
    svgInner: REAL_LOGO_SVG_INNER.ferrari,
  }),

  // 2. Lamborghini — Gold charging bull on black shield with gold border
  Object.freeze({
    id: 'lamborghini',
    spokenName: 'Lamborghini',
    palette: ['#facc15', '#111827', '#f97316'],
    carStyle: 'wedge',
    hornProfile: {
      kind: 'sweep',
      wave: 'sawtooth',
      notes: [110, 147],
      pattern: [0],
      revStart: 68,
      revEnd: 210,
      duration: 0.56,
      vibratoHz: 18,
    },
    logoAsset: 'assets/logos/lamborghini.svg',
    svgInner: REAL_LOGO_SVG_INNER.lamborghini,
  }),

  // 3. Porsche — Gold, black, and crimson crest with antlers, stripes, and Stuttgart horse
  Object.freeze({
    id: 'porsche',
    spokenName: 'Porsche',
    palette: ['#eab308', '#dc2626', '#111827'],
    carStyle: 'supercar',
    hornProfile: {
      kind: 'rally',
      wave: 'triangle',
      notes: [330, 494, 659],
      pattern: [0, 0.12, 0.24],
      revStart: 210,
      revEnd: 540,
      duration: 0.48,
    },
    logoAsset: 'assets/logos/porsche.svg',
    svgInner: REAL_LOGO_SVG_INNER.porsche,
  }),

  // 4. BMW — Blue and white Bavarian roundel inside a black ring with BMW lettering
  Object.freeze({
    id: 'bmw',
    spokenName: 'BMW',
    palette: ['#0066b1', '#38bdf8', '#111827'],
    carStyle: 'rally',
    hornProfile: {
      kind: 'chime',
      wave: 'sine',
      notes: [587, 880],
      pattern: [0, 0.14],
      revStart: 587,
      revEnd: 880,
      duration: 0.42,
    },
    logoAsset: 'assets/logos/bmw.svg',
    svgInner: REAL_LOGO_SVG_INNER.bmw,
  }),

  // 5. Mercedes-Benz — Silver three-pointed star inside a ring on dark circle
  Object.freeze({
    id: 'mercedes',
    spokenName: 'Mercedes-Benz',
    palette: ['#334155', '#cbd5e1', '#94a3b8'],
    carStyle: 'supercar',
    hornProfile: {
      kind: 'chime',
      wave: 'triangle',
      notes: [784, 659, 523, 392],
      pattern: [0, 0.09, 0.18, 0.27],
      revStart: 784,
      revEnd: 392,
      duration: 0.54,
    },
    logoAsset: 'assets/logos/mercedes.svg',
    svgInner: REAL_LOGO_SVG_INNER.mercedes,
  }),

  // 6. Audi — Four interlocked silver rings on dark badge
  Object.freeze({
    id: 'audi',
    spokenName: 'Audi',
    palette: ['#dc2626', '#1e293b', '#e2e8f0'],
    carStyle: 'rally',
    hornProfile: {
      kind: 'honk',
      wave: 'triangle',
      notes: [660],
      pattern: [0, 0.08, 0.16, 0.24],
      pulseLengths: [0.055, 0.055, 0.055, 0.075],
      revStart: 660,
      revEnd: 660,
      duration: 0.38,
    },
    logoAsset: 'assets/logos/audi.svg',
    svgInner: REAL_LOGO_SVG_INNER.audi,
  }),

  // 7. Tesla — Red shield with silver T emblem
  Object.freeze({
    id: 'tesla',
    spokenName: 'Tesla',
    palette: ['#dc2626', '#cbd5e1', '#1e293b'],
    carStyle: 'wedge',
    hornProfile: {
      kind: 'ev',
      wave: 'sine',
      notes: [523, 1046],
      pattern: [0],
      revStart: 260,
      revEnd: 1240,
      duration: 0.52,
      vibratoHz: 10,
    },
    logoAsset: 'assets/logos/tesla.svg',
    svgInner: REAL_LOGO_SVG_INNER.tesla,
  }),

  // 8. Ford — Royal blue oval with white Ford script
  Object.freeze({
    id: 'ford',
    spokenName: 'Ford',
    palette: ['#003478', '#60a5fa', '#e2e8f0'],
    carStyle: 'pickup',
    hornProfile: {
      kind: 'honk',
      wave: 'square',
      notes: [330, 415],
      pattern: [0, 0.15],
      pulseLengths: [0.09, 0.26],
      revStart: 330,
      revEnd: 415,
      duration: 0.46,
    },
    logoAsset: 'assets/logos/ford.svg',
    svgInner: REAL_LOGO_SVG_INNER.ford,
  }),

  // 9. Chevrolet — Gold bowtie with silver trim on dark badge
  Object.freeze({
    id: 'chevrolet',
    spokenName: 'Chevrolet',
    palette: ['#f59e0b', '#1e293b', '#facc15'],
    carStyle: 'pickup',
    hornProfile: {
      kind: 'airhorn',
      wave: 'sawtooth',
      notes: [131, 165, 196],
      pattern: [0],
      pulseLengths: [0.46],
      revStart: 131,
      revEnd: 165,
      duration: 0.54,
    },
    logoAsset: 'assets/logos/chevrolet.svg',
    svgInner: REAL_LOGO_SVG_INNER.chevrolet,
  }),

  // 10. Jeep — Trail-green badge with white Jeep wordmark
  Object.freeze({
    id: 'jeep',
    spokenName: 'Jeep',
    palette: ['#3f6212', '#bef264', '#15803d'],
    carStyle: 'suv',
    hornProfile: {
      kind: 'melody',
      wave: 'square',
      notes: [392, 392, 523],
      pattern: [0, 0.11, 0.22],
      pulseLengths: [0.08, 0.08, 0.22],
      revStart: 392,
      revEnd: 523,
      duration: 0.48,
    },
    logoAsset: 'assets/logos/jeep.svg',
    svgInner: REAL_LOGO_SVG_INNER.jeep,
  }),

  // 11. Toyota — Red overlapping ellipses in white circle
  Object.freeze({
    id: 'toyota',
    spokenName: 'Toyota',
    palette: ['#dc2626', '#f8fafc', '#1e293b'],
    carStyle: 'suv',
    hornProfile: {
      kind: 'honk',
      wave: 'triangle',
      notes: [698, 880],
      pattern: [0, 0.1, 0.2],
      pulseLengths: [0.07, 0.07, 0.11],
      revStart: 698,
      revEnd: 880,
      duration: 0.38,
    },
    logoAsset: 'assets/logos/toyota.svg',
    svgInner: REAL_LOGO_SVG_INNER.toyota,
  }),

  // 12. Subaru — Deep blue oval with silver six-star Pleiades cluster
  Object.freeze({
    id: 'subaru',
    spokenName: 'Subaru',
    palette: ['#003399', '#cbd5e1', '#38bdf8'],
    carStyle: 'rally',
    hornProfile: {
      kind: 'rally',
      wave: 'square',
      notes: [147, 165, 196, 220],
      pattern: [0, 0.09, 0.18, 0.27],
      revStart: 110,
      revEnd: 240,
      duration: 0.48,
    },
    logoAsset: 'assets/logos/subaru.svg',
    svgInner: REAL_LOGO_SVG_INNER.subaru,
  }),

  // 13. Volkswagen — Deep blue circle with crisp white V over W
  Object.freeze({
    id: 'volkswagen',
    spokenName: 'Volkswagen',
    palette: ['#001e50', '#94a3b8', '#ffffff'],
    carStyle: 'hatch',
    hornProfile: {
      kind: 'trill',
      wave: 'square',
      notes: [587, 740],
      pattern: [0, 0.15],
      pulseLengths: [0.11, 0.15],
      revStart: 587,
      revEnd: 740,
      duration: 0.4,
      vibratoHz: 26,
    },
    logoAsset: 'assets/logos/volkswagen.svg',
    svgInner: REAL_LOGO_SVG_INNER.volkswagen,
  }),

  // 14. Volvo — Iron-mark circle with blue diagonal arrow and VOLVO
  Object.freeze({
    id: 'volvo',
    spokenName: 'Volvo',
    palette: ['#0369a1', '#38bdf8', '#0f172a'],
    carStyle: 'suv',
    hornProfile: {
      kind: 'melody',
      wave: 'sine',
      notes: [294, 440, 294],
      pattern: [0, 0.14, 0.28],
      pulseLengths: [0.11, 0.11, 0.16],
      revStart: 294,
      revEnd: 440,
      duration: 0.48,
    },
    logoAsset: 'assets/logos/volvo.svg',
    svgInner: REAL_LOGO_SVG_INNER.volvo,
  }),

  // 15. Maserati — Silver trident on dark navy oval with subtle red accent
  Object.freeze({
    id: 'maserati',
    spokenName: 'Maserati',
    palette: ['#0c192c', '#dc2626', '#cbd5e1'],
    carStyle: 'supercar',
    hornProfile: {
      kind: 'melody',
      wave: 'sawtooth',
      notes: [262, 330, 392, 523],
      pattern: [0, 0.1, 0.2, 0.32],
      pulseLengths: [0.08, 0.08, 0.09, 0.22],
      revStart: 262,
      revEnd: 523,
      duration: 0.58,
    },
    logoAsset: 'assets/logos/maserati.svg',
    svgInner: REAL_LOGO_SVG_INNER.maserati,
  }),

  // 16. Mitsubishi — Three red diamonds in white circle with dark ring
  Object.freeze({
    id: 'mitsubishi',
    spokenName: 'Mitsubishi',
    palette: ['#e60012', '#1e293b', '#f8fafc'],
    carStyle: 'rally',
    hornProfile: {
      kind: 'ev',
      wave: 'triangle',
      notes: [988, 659],
      pattern: [0, 0.3],
      pulseLengths: [0.26, 0.12],
      revStart: 420,
      revEnd: 1120,
      duration: 0.46,
    },
    logoAsset: 'assets/logos/mitsubishi.svg',
    svgInner: REAL_LOGO_SVG_INNER.mitsubishi,
  }),
]);

export const BADGE_BY_ID = Object.freeze(
  Object.fromEntries(BADGES.map((badge) => [badge.id, badge]))
);

/**
 * Renders a real manufacturer car badge SVG string.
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
