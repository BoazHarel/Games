/**
 * Badge Beep! — Original stylized geometric car badges & vehicle silhouettes.
 *
 * All 16 badges are 100% original playful geometric toy emblems inspired loosely
 * by brand color palettes and driving themes (racing, rally, EV, off-road, etc.)
 * — NOT reproductions of trademarked manufacturer logos.
 * Zero external URLs, zero <image> elements, pure DOM-free ES module.
 */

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
 * @property {string} svgInner - Original hand-drawn geometric SVG markup inside a 100x100 viewBox
 */

/** @type {readonly CarBadge[]} */
export const BADGES = Object.freeze([
  // 1. Ferrari — Scarlet & Gold racing flame hexagon (no horse shield)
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
    svgInner: `
      <polygon points="50,6 88,26 88,74 50,94 12,74 12,26" fill="#dc2626" stroke="#18181b" stroke-width="5" stroke-linejoin="round"/>
      <polygon points="50,15 79,30 79,70 50,85 21,70 21,30" fill="none" stroke="#fde047" stroke-width="3" stroke-linejoin="round"/>
      <path d="M52 21c8 12 20 20 18 37-1 13-11 21-20 21s-19-8-20-21c-1-10 4-19 10-25 1 6 4 9 7 10-1-9 1-16 5-22Z" fill="#fde047" stroke="#18181b" stroke-width="3" stroke-linejoin="round"/>
      <path d="M50 43c6 7 9 13 8 20-1 6-4 10-8 10s-7-4-8-10c-1-7 2-13 8-20Z" fill="#f97316"/>
      <rect x="35" y="75" width="10" height="5" rx="1" fill="#16a34a"/>
      <rect x="45" y="75" width="10" height="5" rx="1" fill="#ffffff"/>
      <rect x="55" y="75" width="10" height="5" rx="1" fill="#fde047"/>
    `,
  }),

  // 2. Lamborghini — Black & Neon-Yellow angular turbo-bolt diamond (no bull shield)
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
    svgInner: `
      <polygon points="50,7 93,50 50,93 7,50" fill="#111827" stroke="#facc15" stroke-width="5.5" stroke-linejoin="round"/>
      <polygon points="50,18 82,50 50,82 18,50" fill="#1e293b"/>
      <polygon points="27,48 49,26 57,34 43,48 73,48 51,74 43,66 57,52" fill="#facc15" stroke="#f97316" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="50" cy="50" r="6" fill="#f97316" stroke="#111827" stroke-width="2.5"/>
    `,
  }),

  // 3. Porsche — Gold & Crimson checkered racing-wheel trophy medallion (no quartered crest)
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
    svgInner: `
      <circle cx="50" cy="50" r="42" fill="#eab308" stroke="#18181b" stroke-width="5"/>
      <circle cx="50" cy="50" r="32" fill="#18181b"/>
      <circle cx="50" cy="50" r="24" fill="#dc2626" stroke="#fde047" stroke-width="3.5"/>
      <line x1="50" y1="26" x2="50" y2="74" stroke="#fde047" stroke-width="5"/>
      <line x1="26" y1="50" x2="74" y2="50" stroke="#fde047" stroke-width="5"/>
      <line x1="33" y1="33" x2="67" y2="67" stroke="#fde047" stroke-width="4"/>
      <line x1="67" y1="33" x2="33" y2="67" stroke="#fde047" stroke-width="4"/>
      <circle cx="50" cy="50" r="10" fill="#18181b" stroke="#ffffff" stroke-width="3.5"/>
      <circle cx="50" cy="50" r="4" fill="#fde047"/>
    `,
  }),

  // 4. BMW — Sky-Blue & Navy spinning 3-blade pinwheel turbine (not a 4-quadrant circle)
  Object.freeze({
    id: 'bmw',
    spokenName: 'BMW',
    palette: ['#0284c7', '#38bdf8', '#0f172a'],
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
    svgInner: `
      <rect x="10" y="10" width="80" height="80" rx="24" fill="#0f172a" stroke="#0284c7" stroke-width="5"/>
      <circle cx="50" cy="50" r="31" fill="#e0f2fe" stroke="#0284c7" stroke-width="3"/>
      <path d="M50 50 C44 33, 52 20, 66 25 C69 36, 61 46, 50 50 Z" fill="#0284c7" stroke="#0f172a" stroke-width="2.5"/>
      <path d="M50 50 C67 54, 75 68, 63 76 C53 75, 48 63, 50 50 Z" fill="#38bdf8" stroke="#0f172a" stroke-width="2.5"/>
      <path d="M50 50 C34 58, 22 50, 27 36 C36 33, 45 41, 50 50 Z" fill="#0369a1" stroke="#0f172a" stroke-width="2.5"/>
      <circle cx="50" cy="50" r="9" fill="#ffffff" stroke="#0f172a" stroke-width="3.5"/>
    `,
  }),

  // 5. Mercedes-Benz — Royal-Slate & Gold 5-peak luxury crown octagon (no 3-pointed star)
  Object.freeze({
    id: 'mercedes',
    spokenName: 'Mercedes-Benz',
    palette: ['#334155', '#facc15', '#38bdf8'],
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
    svgInner: `
      <polygon points="30,8 70,8 92,30 92,70 70,92 30,92 8,70 8,30" fill="#1e293b" stroke="#64748b" stroke-width="5" stroke-linejoin="round"/>
      <path d="M20 68 L24 34 L40 50 L50 26 L60 50 L76 34 L80 68 Z" fill="#facc15" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
      <rect x="22" y="68" width="56" height="9" rx="4" fill="#38bdf8" stroke="#0f172a" stroke-width="3"/>
      <circle cx="24" cy="31" r="4" fill="#38bdf8" stroke="#0f172a" stroke-width="2"/>
      <circle cx="50" cy="23" r="4.5" fill="#fb7185" stroke="#0f172a" stroke-width="2"/>
      <circle cx="76" cy="31" r="4" fill="#38bdf8" stroke="#0f172a" stroke-width="2"/>
    `,
  }),

  // 6. Audi — Charcoal & Crimson figure-8 infinity racetrack badge (no 4 interlocking rings)
  Object.freeze({
    id: 'audi',
    spokenName: 'Audi',
    palette: ['#dc2626', '#1e293b', '#f8fafc'],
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
    svgInner: `
      <rect x="7" y="16" width="86" height="68" rx="26" fill="#1e293b" stroke="#dc2626" stroke-width="5"/>
      <path d="M31 33 C17 33 17 67 31 67 C43 67 57 33 69 33 C83 33 83 67 69 67 C57 67 43 33 31 33 Z" fill="none" stroke="#f8fafc" stroke-width="11" stroke-linecap="round"/>
      <path d="M31 33 C17 33 17 67 31 67 C43 67 57 33 69 33 C83 33 83 67 69 67 C57 67 43 33 31 33 Z" fill="none" stroke="#dc2626" stroke-width="3.5" stroke-dasharray="7 7"/>
      <circle cx="72" cy="34" r="6" fill="#fde047" stroke="#18181b" stroke-width="2.5"/>
    `,
  }),

  // 7. Tesla — Electric Red & Cyan charging-plug lightning badge (no arched T crest)
  Object.freeze({
    id: 'tesla',
    spokenName: 'Tesla',
    palette: ['#dc2626', '#38bdf8', '#fde047'],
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
    svgInner: `
      <circle cx="50" cy="50" r="42" fill="#dc2626" stroke="#18181b" stroke-width="5"/>
      <circle cx="50" cy="50" r="33" fill="#0f172a"/>
      <polygon points="56,17 28,53 47,53 41,83 73,45 53,45" fill="#fde047" stroke="#38bdf8" stroke-width="3.5" stroke-linejoin="round"/>
      <circle cx="26" cy="30" r="4" fill="#38bdf8"/>
      <circle cx="75" cy="70" r="4" fill="#38bdf8"/>
    `,
  }),

  // 8. Ford — Royal-Blue classic highway & mountain road-trip badge (no blue script oval)
  Object.freeze({
    id: 'ford',
    spokenName: 'Ford',
    palette: ['#1d4ed8', '#60a5fa', '#fde047'],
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
    svgInner: `
      <rect x="9" y="12" width="82" height="76" rx="22" fill="#1d4ed8" stroke="#0f172a" stroke-width="5"/>
      <circle cx="72" cy="30" r="9" fill="#fde047"/>
      <polygon points="14,66 38,30 62,66" fill="#93c5fd" stroke="#0f172a" stroke-width="3" stroke-linejoin="round"/>
      <polygon points="44,66 64,38 86,66" fill="#ffffff" stroke="#0f172a" stroke-width="3" stroke-linejoin="round"/>
      <path d="M14 66 H86 V74 C86 79 81 83 75 83 H25 C19 83 14 79 14 74 Z" fill="#0f172a"/>
      <path d="M44 66 L34 83 H66 L56 66 Z" fill="#60a5fa"/>
      <line x1="50" y1="68" x2="50" y2="81" stroke="#fde047" stroke-width="3.5" stroke-dasharray="4 3"/>
    `,
  }),

  // 9. Chevrolet — Golden sunburst racing-gear & stripe badge (no bowtie)
  Object.freeze({
    id: 'chevrolet',
    spokenName: 'Chevrolet',
    palette: ['#f59e0b', '#1e293b', '#fde047'],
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
    svgInner: `
      <circle cx="50" cy="50" r="42" fill="#1e293b" stroke="#f59e0b" stroke-width="5"/>
      <path d="M44 16 h12 l3 9 a24 24 0 0 1 8 3 l8 -5 l8 8 l-5 8 a24 24 0 0 1 3 8 l9 3 v12 l-9 3 a24 24 0 0 1 -3 8 l5 8 l-8 8 l-8 -5 a24 24 0 0 1 -8 3 l-3 9 h-12 l-3 -9 a24 24 0 0 1 -8 -3 l-8 5 l-8 -8 l5 -8 a24 24 0 0 1 -3 -8 l-9 -3 v-12 l9 -3 a24 24 0 0 1 3 -8 l-5 -8 l8 -8 l8 5 a24 24 0 0 1 8 -3 Z" fill="#facc15" stroke="#b45309" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="50" cy="50" r="14" fill="#1e293b" stroke="#ffffff" stroke-width="3.5"/>
      <polygon points="50,40 53,47 60,47 54.5,51.5 56.5,58.5 50,54 43.5,58.5 45.5,51.5 40,47 47,47" fill="#f97316"/>
    `,
  }),

  // 10. Jeep — Trail-Green pine-tree & sunny off-road camp badge (no 7-slot grille)
  Object.freeze({
    id: 'jeep',
    spokenName: 'Jeep',
    palette: ['#15803d', '#fde047', '#92400e'],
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
    svgInner: `
      <rect x="8" y="10" width="84" height="80" rx="24" fill="#15803d" stroke="#0f172a" stroke-width="5"/>
      <circle cx="72" cy="28" r="10" fill="#fde047" stroke="#0f172a" stroke-width="2.5"/>
      <polygon points="44,18 22,48 33,48 18,70 70,70 55,48 66,48" fill="#4ade80" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
      <rect x="38" y="70" width="12" height="14" rx="2" fill="#92400e" stroke="#0f172a" stroke-width="3"/>
      <path d="M14 78 Q50 70 86 78" fill="none" stroke="#fde047" stroke-width="4" stroke-linecap="round"/>
    `,
  }),

  // 11. Toyota — Crimson rising-sun & winding hills adventure badge (no intersecting ovals)
  Object.freeze({
    id: 'toyota',
    spokenName: 'Toyota',
    palette: ['#dc2626', '#fde047', '#1e293b'],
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
    svgInner: `
      <circle cx="50" cy="50" r="42" fill="#fff7ed" stroke="#dc2626" stroke-width="6"/>
      <circle cx="50" cy="46" r="21" fill="#dc2626"/>
      <line x1="50" y1="14" x2="50" y2="21" stroke="#f97316" stroke-width="4.5" stroke-linecap="round"/>
      <line x1="25" y1="24" x2="31" y2="29" stroke="#f97316" stroke-width="4.5" stroke-linecap="round"/>
      <line x1="75" y1="24" x2="69" y2="29" stroke="#f97316" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M13 66 Q32 48 54 62 T87 58 L84 74 A42 42 0 0 1 16 74 Z" fill="#1e293b"/>
      <path d="M22 72 Q46 58 78 72" fill="none" stroke="#fde047" stroke-width="4" stroke-linecap="round"/>
    `,
  }),

  // 12. Subaru — Rally-Blue shooting golden comet badge (no 6-star Pleiades oval)
  Object.freeze({
    id: 'subaru',
    spokenName: 'Subaru',
    palette: ['#1e3a8a', '#facc15', '#38bdf8'],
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
    svgInner: `
      <rect x="8" y="14" width="84" height="72" rx="34" fill="#1e3a8a" stroke="#0f172a" stroke-width="5"/>
      <path d="M18 68 Q40 58 64 38" fill="none" stroke="#38bdf8" stroke-width="11" stroke-linecap="round"/>
      <path d="M24 72 Q46 62 66 44" fill="none" stroke="#fde047" stroke-width="6" stroke-linecap="round"/>
      <polygon points="69,20 74,33 87,34 77,43 80,56 69,48 58,56 61,43 51,34 64,33" fill="#facc15" stroke="#0f172a" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="28" cy="36" r="5" fill="#7dd3fc"/>
    `,
  }),

  // 13. Volkswagen — Cobalt-Blue friendly steering-wheel & sunny wave badge (no stacked VW)
  Object.freeze({
    id: 'volkswagen',
    spokenName: 'Volkswagen',
    palette: ['#2563eb', '#fde047', '#ffffff'],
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
    svgInner: `
      <circle cx="50" cy="50" r="42" fill="#2563eb" stroke="#0f172a" stroke-width="5"/>
      <circle cx="50" cy="50" r="30" fill="none" stroke="#ffffff" stroke-width="8"/>
      <circle cx="50" cy="50" r="12" fill="#fde047" stroke="#0f172a" stroke-width="3.5"/>
      <line x1="22" y1="48" x2="38" y2="50" stroke="#ffffff" stroke-width="7" stroke-linecap="round"/>
      <line x1="62" y1="50" x2="78" y2="48" stroke="#ffffff" stroke-width="7" stroke-linecap="round"/>
      <line x1="50" y1="62" x2="50" y2="79" stroke="#ffffff" stroke-width="7" stroke-linecap="round"/>
      <path d="M44 51 Q50 57 56 51" fill="none" stroke="#0f172a" stroke-width="2.8" stroke-linecap="round"/>
    `,
  }),

  // 14. Volvo — Steel-Blue & Gold Nordic snow-compass shield (high contrast, no grey diagonal arrow)
  Object.freeze({
    id: 'volvo',
    spokenName: 'Volvo',
    palette: ['#0369a1', '#facc15', '#0f172a'],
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
    svgInner: `
      <path d="M16 14 H84 V50 C84 72 68 85 50 92 C32 85 16 72 16 50 Z" fill="#0369a1" stroke="#0f172a" stroke-width="5" stroke-linejoin="round"/>
      <line x1="50" y1="24" x2="50" y2="76" stroke="#facc15" stroke-width="6" stroke-linecap="round"/>
      <line x1="27" y1="37" x2="73" y2="63" stroke="#7dd3fc" stroke-width="6" stroke-linecap="round"/>
      <line x1="73" y1="37" x2="27" y2="63" stroke="#7dd3fc" stroke-width="6" stroke-linecap="round"/>
      <circle cx="50" cy="50" r="11" fill="#facc15" stroke="#0f172a" stroke-width="3.5"/>
      <circle cx="50" cy="24" r="4.5" fill="#ffffff"/>
      <circle cx="50" cy="76" r="4.5" fill="#ffffff"/>
    `,
  }),

  // 15. Maserati — Royal-Navy & Coral racing-helmet badge (no trident)
  Object.freeze({
    id: 'maserati',
    spokenName: 'Maserati',
    palette: ['#1e3a8a', '#fb7185', '#fde047'],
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
    svgInner: `
      <circle cx="50" cy="50" r="42" fill="#1e3a8a" stroke="#0f172a" stroke-width="5"/>
      <path d="M22 60 C20 34 36 20 55 21 C74 22 82 36 80 56 L77 68 C75 73 70 76 63 76 L32 76 C25 76 22 69 22 60 Z" fill="#f8fafc" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M46 39 H78 C80 46 79 53 76 58 H48 C43 58 41 53 41 48 C41 43 43 39 46 39 Z" fill="#0f172a"/>
      <path d="M48 45 H74" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/>
      <path d="M28 33 Q48 22 69 30" fill="none" stroke="#fb7185" stroke-width="6" stroke-linecap="round"/>
      <circle cx="34" cy="57" r="5" fill="#fde047" stroke="#0f172a" stroke-width="2.5"/>
    `,
  }),

  // 16. Mitsubishi — Ruby-Red & Slate supersonic turbo jet-wing octagon (no 3 diamonds)
  Object.freeze({
    id: 'mitsubishi',
    spokenName: 'Mitsubishi',
    palette: ['#e11d48', '#1e293b', '#f8fafc'],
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
    svgInner: `
      <rect x="9" y="9" width="82" height="82" rx="24" fill="#1e293b" stroke="#e11d48" stroke-width="5"/>
      <polygon points="82,22 54,82 44,58 18,48" fill="#e11d48" stroke="#ffffff" stroke-width="3.5" stroke-linejoin="round"/>
      <polygon points="82,22 48,54 44,58 34,42" fill="#fb7185"/>
      <line x1="22" y1="74" x2="38" y2="62" stroke="#fde047" stroke-width="5" stroke-linecap="round"/>
      <line x1="28" y1="81" x2="40" y2="71" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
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
