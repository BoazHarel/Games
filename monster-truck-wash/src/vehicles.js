/**
 * Monster Truck Wash & Tune-Up — Vehicle catalog, repair definitions, and icon SVGs.
 * Pure, DOM-free module (safe to import in Node unit tests and browser).
 */

export const STAGE_W = 800;
export const STAGE_H = 480;
export const GROUND_Y = 398;

export const WASH_TOOLS = Object.freeze([
  { id: 'sponge', color: '#ffd166', accent: '#f4a261' },
  { id: 'hose', color: '#4cc9f0', accent: '#0077b6' },
]);

export const REPAIR_TOOLS = Object.freeze([
  { id: 'tire', color: '#ff6b6b', accent: '#c92a2a' },
  { id: 'headlight', color: '#ffd43b', accent: '#e67700' },
  { id: 'bolt', color: '#74c0fc', accent: '#1971c2' },
  { id: 'polish', color: '#da77f2', accent: '#862e9c' },
]);

export const REPAIR_TOOL_BY_ID = Object.freeze(
  Object.fromEntries(REPAIR_TOOLS.map((t) => [t.id, t]))
);

/**
 * Each vehicle has:
 * - id, palette
 * - mudZones: list of { x, y, rx, ry } ellipses in STAGE_W x STAGE_H space covering the vehicle body & wheels
 * - repairs: list of { id, x, y, radius } matching REPAIR_TOOLS ids
 * - wheelBase: centers & radii for wheels (used for flat-tire squash & rotation)
 * - hornStyle: audio synth profile id
 */
export const VEHICLES = Object.freeze([
  {
    id: 'monster-truck',
    palette: {
      primary: '#e63946',
      secondary: '#ff9f1c',
      accent: '#ffd166',
      dark: '#2b2d42',
      glass: '#a8e6ff',
      chrome: '#e9ecef',
    },
    hornStyle: 'monster',
    mudZones: [
      { x: 255, y: 205, rx: 115, ry: 55 },
      { x: 430, y: 170, rx: 130, ry: 72 },
      { x: 565, y: 215, rx: 85, ry: 48 },
      { x: 255, y: 315, rx: 82, ry: 76 },
      { x: 555, y: 315, rx: 82, ry: 76 },
    ],
    repairs: [
      { id: 'tire', x: 555, y: 315, radius: 74 },
      { id: 'headlight', x: 626, y: 204, radius: 46 },
      { id: 'bolt', x: 255, y: 315, radius: 52 },
      { id: 'polish', x: 445, y: 196, radius: 58 },
    ],
    wheels: [
      { x: 255, y: 315, r: 82, flatTarget: false },
      { x: 555, y: 315, r: 82, flatTarget: true },
    ],
  },
  {
    id: 'fire-truck',
    palette: {
      primary: '#d62828',
      secondary: '#f8f9fa',
      accent: '#fcbf49',
      dark: '#22223b',
      glass: '#ade8f4',
      chrome: '#dee2e6',
    },
    hornStyle: 'firetruck',
    mudZones: [
      { x: 245, y: 245, rx: 110, ry: 68 },
      { x: 425, y: 245, rx: 115, ry: 68 },
      { x: 580, y: 245, rx: 95, ry: 68 },
      { x: 250, y: 342, rx: 58, ry: 54 },
      { x: 575, y: 342, rx: 58, ry: 54 },
    ],
    repairs: [
      { id: 'tire', x: 575, y: 342, radius: 58 },
      { id: 'headlight', x: 656, y: 274, radius: 44 },
      { id: 'bolt', x: 315, y: 235, radius: 52 },
      { id: 'polish', x: 530, y: 244, radius: 56 },
    ],
    wheels: [
      { x: 250, y: 342, r: 54, flatTarget: false },
      { x: 575, y: 342, r: 54, flatTarget: true },
    ],
  },
  {
    id: 'school-bus',
    palette: {
      primary: '#ffb703',
      secondary: '#fb8500',
      accent: '#212529',
      dark: '#2b2d42',
      glass: '#caf0f8',
      chrome: '#e9ecef',
    },
    hornStyle: 'bus',
    mudZones: [
      { x: 235, y: 245, rx: 105, ry: 72 },
      { x: 415, y: 245, rx: 120, ry: 74 },
      { x: 590, y: 270, rx: 90, ry: 56 },
      { x: 250, y: 346, rx: 54, ry: 50 },
      { x: 580, y: 346, rx: 54, ry: 50 },
    ],
    repairs: [
      { id: 'tire', x: 580, y: 346, radius: 56 },
      { id: 'headlight', x: 668, y: 282, radius: 44 },
      { id: 'bolt', x: 250, y: 346, radius: 50 },
      { id: 'polish', x: 420, y: 272, radius: 58 },
    ],
    wheels: [
      { x: 250, y: 346, r: 50, flatTarget: false },
      { x: 580, y: 346, r: 50, flatTarget: true },
    ],
  },
  {
    id: 'dump-truck',
    palette: {
      primary: '#f77f00',
      secondary: '#fcbf49',
      accent: '#5c677d',
      dark: '#242423',
      glass: '#b8f2e6',
      chrome: '#ced4da',
    },
    hornStyle: 'dump',
    mudZones: [
      { x: 295, y: 195, rx: 140, ry: 68 },
      { x: 380, y: 275, rx: 145, ry: 54 },
      { x: 575, y: 240, rx: 90, ry: 66 },
      { x: 255, y: 336, rx: 64, ry: 60 },
      { x: 578, y: 336, rx: 64, ry: 60 },
    ],
    repairs: [
      { id: 'tire', x: 578, y: 336, radius: 64 },
      { id: 'headlight', x: 656, y: 268, radius: 44 },
      { id: 'bolt', x: 240, y: 262, radius: 50 },
      { id: 'polish', x: 365, y: 192, radius: 60 },
    ],
    wheels: [
      { x: 255, y: 336, r: 60, flatTarget: false },
      { x: 578, y: 336, r: 60, flatTarget: true },
    ],
  },
  {
    id: 'tractor',
    palette: {
      primary: '#2b9348',
      secondary: '#55a630',
      accent: '#ffd166',
      dark: '#1b263b',
      glass: '#caf0f8',
      chrome: '#adb5bd',
    },
    hornStyle: 'tractor',
    mudZones: [
      { x: 270, y: 295, rx: 98, ry: 96 },
      { x: 340, y: 170, rx: 85, ry: 68 },
      { x: 500, y: 235, rx: 112, ry: 56 },
      { x: 568, y: 340, rx: 58, ry: 54 },
    ],
    repairs: [
      { id: 'tire', x: 270, y: 295, radius: 88 },
      { id: 'headlight', x: 620, y: 230, radius: 46 },
      { id: 'bolt', x: 568, y: 340, radius: 52 },
      { id: 'polish', x: 485, y: 215, radius: 56 },
    ],
    wheels: [
      { x: 270, y: 295, r: 98, flatTarget: true },
      { x: 568, y: 340, r: 54, flatTarget: false },
    ],
  },
]);

export const VEHICLE_BY_ID = Object.freeze(
  Object.fromEntries(VEHICLES.map((v) => [v.id, v]))
);

/**
 * Icon-only self-contained SVGs for the vehicle picker bar (zero <text>, zero external URLs).
 */
export function renderVehicleIconSvg(vehicleId) {
  switch (vehicleId) {
    case 'monster-truck':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 44" aria-hidden="true">
        <rect x="10" y="13" width="44" height="14" rx="4" fill="#e63946" stroke="#222" stroke-width="2.2"/>
        <path d="M22 13 L27 5 H43 L47 13 Z" fill="#e63946" stroke="#222" stroke-width="2.2"/>
        <path d="M27 7 H41 L44 12 H25 Z" fill="#a8e6ff"/>
        <path d="M12 22 L28 17 L24 23 L38 19 L30 25 Z" fill="#ffd166"/>
        <circle cx="18" cy="32" r="10" fill="#2b2d42" stroke="#111" stroke-width="2"/>
        <circle cx="18" cy="32" r="4.5" fill="#ffd166"/>
        <circle cx="46" cy="32" r="10" fill="#2b2d42" stroke="#111" stroke-width="2"/>
        <circle cx="46" cy="32" r="4.5" fill="#ffd166"/>
      </svg>`;
    case 'fire-truck':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 44" aria-hidden="true">
        <rect x="8" y="14" width="48" height="17" rx="3.5" fill="#d62828" stroke="#222" stroke-width="2.2"/>
        <rect x="8" y="22" width="48" height="4" fill="#f8f9fa"/>
        <rect x="42" y="16" width="11" height="8" rx="1.5" fill="#ade8f4"/>
        <rect x="12" y="9" width="30" height="5" rx="2" fill="#dee2e6" stroke="#222" stroke-width="1.8"/>
        <circle cx="48" cy="11" r="3" fill="#4cc9f0" stroke="#222" stroke-width="1.4"/>
        <circle cx="19" cy="33" r="7.5" fill="#22223b" stroke="#111" stroke-width="2"/>
        <circle cx="19" cy="33" r="3" fill="#dee2e6"/>
        <circle cx="47" cy="33" r="7.5" fill="#22223b" stroke="#111" stroke-width="2"/>
        <circle cx="47" cy="33" r="3" fill="#dee2e6"/>
      </svg>`;
    case 'school-bus':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 44" aria-hidden="true">
        <path d="M8 14 Q8 11 12 11 H46 Q49 11 50 16 L51 20 H56 Q58 20 58 24 V31 H8 Z" fill="#ffb703" stroke="#222" stroke-width="2.2"/>
        <rect x="12" y="15" width="7" height="7" rx="1" fill="#caf0f8" stroke="#222" stroke-width="1.2"/>
        <rect x="22" y="15" width="7" height="7" rx="1" fill="#caf0f8" stroke="#222" stroke-width="1.2"/>
        <rect x="32" y="15" width="7" height="7" rx="1" fill="#caf0f8" stroke="#222" stroke-width="1.2"/>
        <rect x="42" y="15" width="6" height="7" rx="1" fill="#caf0f8" stroke="#222" stroke-width="1.2"/>
        <rect x="9" y="25" width="48" height="2.5" fill="#212529"/>
        <circle cx="19" cy="33" r="7" fill="#2b2d42" stroke="#111" stroke-width="2"/>
        <circle cx="19" cy="33" r="2.8" fill="#e9ecef"/>
        <circle cx="48" cy="33" r="7" fill="#2b2d42" stroke="#111" stroke-width="2"/>
        <circle cx="48" cy="33" r="2.8" fill="#e9ecef"/>
      </svg>`;
    case 'dump-truck':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 44" aria-hidden="true">
        <polygon points="8,11 40,11 38,26 11,26" fill="#fcbf49" stroke="#222" stroke-width="2.2"/>
        <rect x="11" y="25" width="46" height="6" rx="2" fill="#5c677d" stroke="#222" stroke-width="2"/>
        <path d="M40 14 H53 L57 22 V30 H40 Z" fill="#f77f00" stroke="#222" stroke-width="2.2"/>
        <polygon points="43,16 51,16 54,22 43,22" fill="#b8f2e6"/>
        <circle cx="20" cy="33" r="8" fill="#242423" stroke="#111" stroke-width="2"/>
        <circle cx="20" cy="33" r="3.4" fill="#fcbf49"/>
        <circle cx="48" cy="33" r="8" fill="#242423" stroke="#111" stroke-width="2"/>
        <circle cx="48" cy="33" r="3.4" fill="#fcbf49"/>
      </svg>`;
    case 'tractor':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 44" aria-hidden="true">
        <rect x="20" y="8" width="16" height="14" rx="2" fill="#caf0f8" stroke="#2b9348" stroke-width="2.6"/>
        <rect x="35" y="16" width="20" height="12" rx="3" fill="#2b9348" stroke="#222" stroke-width="2.2"/>
        <rect x="47" y="7" width="3.5" height="10" rx="1" fill="#495057" stroke="#222" stroke-width="1.3"/>
        <circle cx="21" cy="29" r="11.5" fill="#1b263b" stroke="#111" stroke-width="2"/>
        <circle cx="21" cy="29" r="5" fill="#ffd166"/>
        <circle cx="49" cy="33" r="7" fill="#1b263b" stroke="#111" stroke-width="2"/>
        <circle cx="49" cy="33" r="3" fill="#ffd166"/>
      </svg>`;
    default:
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 44" aria-hidden="true"><circle cx="32" cy="22" r="14" fill="#e63946"/></svg>`;
  }
}

/**
 * Icon-only SVGs for all wash & repair tools (big, unmistakable for a pre-reader).
 */
export function renderToolIconSvg(toolId) {
  switch (toolId) {
    case 'sponge':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">
        <rect x="10" y="18" width="44" height="30" rx="9" fill="#ffd166" stroke="#8d5524" stroke-width="3.2"/>
        <rect x="10" y="38" width="44" height="10" rx="5" fill="#52b788" stroke="#2d6a4f" stroke-width="2.6"/>
        <circle cx="21" cy="26" r="3" fill="#e9a03b"/>
        <circle cx="33" cy="24" r="2.4" fill="#e9a03b"/>
        <circle cx="44" cy="28" r="3.2" fill="#e9a03b"/>
        <circle cx="27" cy="33" r="2.2" fill="#e9a03b"/>
        <circle cx="18" cy="12" r="5.5" fill="#e0fbfc" stroke="#4cc9f0" stroke-width="2"/>
        <circle cx="48" cy="11" r="4" fill="#e0fbfc" stroke="#4cc9f0" stroke-width="1.8"/>
        <circle cx="35" cy="9" r="3" fill="#e0fbfc" stroke="#4cc9f0" stroke-width="1.6"/>
      </svg>`;
    case 'hose':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M10 48 Q12 34 26 32" fill="none" stroke="#0077b6" stroke-width="7" stroke-linecap="round"/>
        <rect x="22" y="24" width="18" height="14" rx="4" fill="#4cc9f0" stroke="#023e8a" stroke-width="2.6"/>
        <polygon points="39,26 48,22 48,40 39,36" fill="#ffd166" stroke="#8d5524" stroke-width="2.4"/>
        <path d="M51 24 L60 16 M52 31 L62 31 M51 38 L60 46" stroke="#48cae4" stroke-width="3.6" stroke-linecap="round"/>
        <circle cx="57" cy="12" r="2.6" fill="#90e0ef"/>
        <circle cx="58" cy="50" r="2.6" fill="#90e0ef"/>
      </svg>`;
    case 'tire':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">
        <rect x="16" y="10" width="22" height="6" rx="3" fill="#ff6b6b" stroke="#222" stroke-width="2.4"/>
        <rect x="24" y="16" width="6" height="12" fill="#adb5bd" stroke="#222" stroke-width="2"/>
        <rect x="20" y="26" width="14" height="26" rx="4" fill="#ff6b6b" stroke="#222" stroke-width="2.6"/>
        <rect x="13" y="50" width="28" height="6" rx="3" fill="#495057" stroke="#222" stroke-width="2.4"/>
        <path d="M34 45 Q46 46 49 34" fill="none" stroke="#222" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="50" cy="24" r="9" fill="#2b2d42" stroke="#111" stroke-width="2.2"/>
        <circle cx="50" cy="24" r="3.6" fill="#ffd166"/>
      </svg>`;
    case 'headlight':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M32 6 V12 M12 14 L17 19 M52 14 L47 19 M8 31 H14 M50 31 H56" stroke="#f59f00" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M21 31 A11 11 0 1 1 43 31 C43 37 39 40 39 45 H25 C25 40 21 37 21 31 Z" fill="#ffe066" stroke="#b06b00" stroke-width="2.8"/>
        <rect x="25" y="45" width="14" height="5" rx="2" fill="#adb5bd" stroke="#222" stroke-width="2"/>
        <rect x="27" y="50" width="10" height="5" rx="2" fill="#6c757d" stroke="#222" stroke-width="2"/>
        <path d="M28 32 L32 25 L36 32" fill="none" stroke="#f08c00" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
    case 'bolt':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">
        <g transform="rotate(-38 32 32)">
          <rect x="26" y="18" width="12" height="34" rx="5" fill="#74c0fc" stroke="#1864ab" stroke-width="2.8"/>
          <path d="M21 10 A12 12 0 1 0 43 10 L38 18 H26 Z" fill="#a5d8ff" stroke="#1864ab" stroke-width="2.8" stroke-linejoin="round"/>
          <circle cx="32" cy="46" r="3.5" fill="#1864ab"/>
        </g>
      </svg>`;
    case 'polish':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M14 26 Q24 14 40 18 Q54 21 52 38 Q48 52 28 50 Q10 48 14 26 Z" fill="#da77f2" stroke="#862e9c" stroke-width="2.8"/>
        <path d="M22 30 Q32 24 44 29" fill="none" stroke="#f3d9fa" stroke-width="3" stroke-linecap="round"/>
        <path d="M47 10 L49 16 L55 18 L49 20 L47 26 L45 20 L39 18 L45 16 Z" fill="#ffd43b" stroke="#e67700" stroke-width="1.5"/>
        <path d="M16 12 L17.5 16 L21.5 17.5 L17.5 19 L16 23 L14.5 19 L10.5 17.5 L14.5 16 Z" fill="#fff3bf" stroke="#f08c00" stroke-width="1.3"/>
      </svg>`;
    default:
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="20" fill="#ffd166"/></svg>`;
  }
}
