/**
 * Monster Truck Crush Arena — 5 Colorful Monster Truck Definitions & SVG Thumbnails.
 * Pure data + SVG builder (zero DOM dependency).
 */

export const TRUCKS = [
  {
    id: 'blaze',
    name: 'Blaze',
    theme: 'flames',
    bodyColor: '#e63946',
    bodyShade: '#b51d2a',
    accentColor: '#ffbe0b',
    accentColor2: '#ff6b00',
    cabGlass: '#caf0f8',
    rimColor: '#ffd166',
    springColor: '#ffbe0b',
    flameColor: '#ff7b00',
    hornPitch: 220,
  },
  {
    id: 'shark',
    name: 'Chomper',
    theme: 'shark',
    bodyColor: '#0077b6',
    bodyShade: '#023e8a',
    accentColor: '#90e0ef',
    accentColor2: '#ffffff',
    cabGlass: '#dff6ff',
    rimColor: '#48cae4',
    springColor: '#00b4d8',
    flameColor: '#00f5d4',
    hornPitch: 185,
  },
  {
    id: 'dino',
    name: 'Rex',
    theme: 'dino',
    bodyColor: '#2b9348',
    bodyShade: '#1b5e20',
    accentColor: '#aacc00',
    accentColor2: '#ff9f1c',
    cabGlass: '#e9f5db',
    rimColor: '#bfd200',
    springColor: '#ff9f1c',
    flameColor: '#b5e48c',
    hornPitch: 165,
  },
  {
    id: 'bolt',
    name: 'Bolt',
    theme: 'bolt',
    bodyColor: '#f77f00',
    bodyShade: '#c85a00',
    accentColor: '#ffea00',
    accentColor2: '#3a0ca3',
    cabGlass: '#fff3bf',
    rimColor: '#ffea00',
    springColor: '#7209b7',
    flameColor: '#4cc9f0',
    hornPitch: 262,
  },
  {
    id: 'galaxy',
    name: 'Nova',
    theme: 'galaxy',
    bodyColor: '#7209b7',
    bodyShade: '#480ca8',
    accentColor: '#f72585',
    accentColor2: '#ffd43b',
    cabGlass: '#e0c3fc',
    rimColor: '#f72585',
    springColor: '#4cc9f0',
    flameColor: '#f72585',
    hornPitch: 247,
  },
];

export function getTruckById(id) {
  return TRUCKS.find((t) => t.id === id) || TRUCKS[0];
}

/**
 * Generates a crisp, unmistakable picture-only SVG icon for the truck picker.
 * Designed for zero-reading recognition by young kids.
 */
export function createTruckThumbnailSvg(truck) {
  let themeDecal = '';
  if (truck.theme === 'flames') {
    themeDecal = `
      <path d="M22 33 Q28 24 34 30 Q39 22 47 29 Q42 36 22 36 Z" fill="${truck.accentColor}"/>
      <path d="M24 35 Q29 29 35 33 Q39 28 44 33 Z" fill="${truck.accentColor2}"/>
    `;
  } else if (truck.theme === 'shark') {
    themeDecal = `
      <path d="M35 16 L43 7 L47 16 Z" fill="${truck.bodyColor}" stroke="#14213d" stroke-width="2" stroke-linejoin="round"/>
      <path d="M51 31 L55 27 L58 31 L61 27 L64 31 L64 35 L51 35 Z" fill="#ffffff" stroke="#14213d" stroke-width="1.2"/>
      <circle cx="55" cy="24" r="2.2" fill="#ffffff"/>
      <circle cx="55.6" cy="24" r="1.1" fill="#14213d"/>
    `;
  } else if (truck.theme === 'dino') {
    themeDecal = `
      <polygon points="20,22 25,14 29,22" fill="${truck.accentColor2}" stroke="#14213d" stroke-width="1.5"/>
      <polygon points="28,17 33,9 38,16" fill="${truck.accentColor2}" stroke="#14213d" stroke-width="1.5"/>
      <polygon points="38,16 44,9 48,17" fill="${truck.accentColor2}" stroke="#14213d" stroke-width="1.5"/>
      <circle cx="28" cy="31" r="3" fill="${truck.accentColor}"/>
      <circle cx="38" cy="33" r="2.4" fill="${truck.accentColor}"/>
    `;
  } else if (truck.theme === 'bolt') {
    themeDecal = `
      <polygon points="38,24 27,31 35,31 30,38 45,29 36,29" fill="${truck.accentColor}" stroke="#14213d" stroke-width="1.3" stroke-linejoin="round"/>
    `;
  } else if (truck.theme === 'galaxy') {
    themeDecal = `
      <path d="M33 25 L35 29 L39 29.5 L36 32 L37 36 L33 34 L29 36 L30 32 L27 29.5 L31 29 Z" fill="${truck.accentColor2}"/>
      <circle cx="48" cy="28" r="2.2" fill="${truck.accentColor}"/>
      <circle cx="23" cy="29" r="1.8" fill="#4cc9f0"/>
    `;
  }

  return `<svg viewBox="0 0 80 54" aria-hidden="true">
    <!-- Suspension struts -->
    <line x1="24" y1="34" x2="24" y2="41" stroke="${truck.springColor}" stroke-width="4" stroke-linecap="round"/>
    <line x1="56" y1="34" x2="56" y2="41" stroke="${truck.springColor}" stroke-width="4" stroke-linecap="round"/>
    <!-- Body -->
    <path d="M13 35 L15 24 L27 23 L34 14 L52 14 L58 23 L68 25 L69 35 Z"
          fill="${truck.bodyColor}" stroke="#14213d" stroke-width="2.6" stroke-linejoin="round"/>
    <!-- Cab window -->
    <path d="M35 17 L49 17 L54 23 L31 23 Z" fill="${truck.cabGlass}" stroke="#14213d" stroke-width="1.8" stroke-linejoin="round"/>
    <!-- Theme decal -->
    ${themeDecal}
    <!-- Headlight -->
    <circle cx="67" cy="29" r="2.6" fill="#fff3bf" stroke="#14213d" stroke-width="1.2"/>
    <!-- Oversized monster tires -->
    <g>
      <circle cx="23" cy="40" r="11.5" fill="#212529" stroke="#111" stroke-width="2"/>
      <circle cx="23" cy="40" r="5.5" fill="${truck.rimColor}" stroke="#14213d" stroke-width="1.6"/>
      <circle cx="23" cy="40" r="2" fill="#14213d"/>
    </g>
    <g>
      <circle cx="57" cy="40" r="11.5" fill="#212529" stroke="#111" stroke-width="2"/>
      <circle cx="57" cy="40" r="5.5" fill="${truck.rimColor}" stroke="#14213d" stroke-width="1.6"/>
      <circle cx="57" cy="40" r="2" fill="#14213d"/>
    </g>
  </svg>`;
}
