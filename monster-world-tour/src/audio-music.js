/**
 * Pure-data regional music scales, grooves, and arena-rock patterns for Monster World Tour.
 * 100% Web Audio synthesis (zero external audio files, $0, DOM-free).
 */

export function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Six distinct regional musical flavours mapped by continent,
 * plus a calm ambient globe theme and an upbeat garage groove.
 * Each pattern is a 16-step (two 8-step bars, eighth-note grid) loop
 * designed for very low CPU overhead (<= 2 melodic voices + lightweight drum pulse).
 */
export const REGIONAL_THEMES = Object.freeze({
  Europe: Object.freeze({
    id: 'Europe',
    label: 'Classic Arena Rock',
    bpm: 132,
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    cutoffHz: 1750,
    // E minor pentatonic / Dorian anthemic power riff
    scaleMidi: [64, 67, 69, 71, 74, 76],
    bassSteps: [40, 40, null, 40, 43, null, 45, 43, 40, 40, null, 40, 47, 45, 43, 42],
    leadSteps: [64, null, 67, 69, 71, null, 69, 67, 64, null, 71, 74, 76, null, 74, 71],
    kickSteps: [1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 1, 0],
    snareSteps: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
  }),
  Asia: Object.freeze({
    id: 'Asia',
    label: 'Pentatonic Electro-Rock',
    bpm: 136,
    leadWave: 'triangle',
    bassWave: 'sawtooth',
    cutoffHz: 2200,
    // D Yo / major pentatonic bright koto-inspired lead
    scaleMidi: [62, 64, 67, 69, 71, 74],
    bassSteps: [38, null, 38, 45, 43, null, 45, null, 38, null, 38, 45, 47, 45, 43, 45],
    leadSteps: [74, 71, 69, null, 67, 69, 71, 74, 76, null, 74, 71, 69, 67, 64, 62],
    kickSteps: [1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 1, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
  }),
  'North America': Object.freeze({
    id: 'North America',
    label: 'Monster Blues-Rock',
    bpm: 128,
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    cutoffHz: 1550,
    // A blues / mixolydian stomping stadium riff
    scaleMidi: [57, 60, 62, 63, 64, 67, 69],
    bassSteps: [45, null, 45, 48, 45, null, 43, 45, 45, null, 48, 50, 48, 45, 43, 40],
    leadSteps: [69, null, 67, 64, 63, 62, 60, null, 64, null, 67, 69, 72, null, 69, 67],
    kickSteps: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0],
    snareSteps: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
  }),
  'South America': Object.freeze({
    id: 'South America',
    label: 'Carnival Samba-Rock',
    bpm: 134,
    leadWave: 'triangle',
    bassWave: 'triangle',
    cutoffHz: 2100,
    // G major / mixolydian buoyant syncopated groove
    scaleMidi: [67, 69, 71, 72, 74, 76, 79],
    bassSteps: [43, null, 47, 50, null, 43, 47, 50, 45, null, 48, 52, 50, null, 47, 45],
    leadSteps: [71, 74, null, 76, 74, null, 71, 69, 72, 76, null, 79, 76, 74, 71, null],
    kickSteps: [1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1],
    snareSteps: [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0],
  }),
  Africa: Object.freeze({
    id: 'Africa',
    label: 'Afrobeat Stadium Groove',
    bpm: 130,
    leadWave: 'triangle',
    bassWave: 'triangle',
    cutoffHz: 1950,
    // F major pentatonic poly-rhythmic bounce
    scaleMidi: [65, 67, 69, 72, 74, 77],
    bassSteps: [41, null, 45, 48, 41, null, 43, 45, 41, null, 48, 45, 43, null, 45, 48],
    leadSteps: [69, null, 72, 74, null, 72, 69, 67, 65, 69, null, 72, 77, null, 74, 72],
    kickSteps: [1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1],
    snareSteps: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0],
  }),
  Oceania: Object.freeze({
    id: 'Oceania',
    label: 'Surf Garage Rock',
    bpm: 138,
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    cutoffHz: 2050,
    // C major surf-rock bounce
    scaleMidi: [60, 62, 64, 67, 69, 72],
    bassSteps: [48, 48, 52, 55, 53, 53, 55, 52, 48, 48, 50, 52, 55, 52, 50, 47],
    leadSteps: [72, 72, 74, 76, null, 74, 72, 69, 67, null, 69, 72, 76, 74, 72, null],
    kickSteps: [1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0],
    snareSteps: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
  }),
});

export const GLOBE_THEME = Object.freeze({
  id: 'globe',
  label: 'Calm World Globe',
  bpm: 92,
  leadWave: 'sine',
  bassWave: 'sine',
  cutoffHz: 1100,
  // Calm C major pentatonic marimba/bell pulse
  scaleMidi: [60, 64, 67, 69, 72, 76],
  bassSteps: [48, null, null, null, 45, null, null, null, 41, null, null, null, 43, null, null, null],
  leadSteps: [60, null, 67, null, 72, null, 69, null, 64, null, 67, null, 72, null, 67, null],
  kickSteps: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  snareSteps: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
});

export const GARAGE_THEME = Object.freeze({
  id: 'garage',
  label: 'Cruising Garage Groove',
  bpm: 112,
  leadWave: 'triangle',
  bassWave: 'triangle',
  cutoffHz: 1350,
  scaleMidi: [60, 63, 65, 67, 70, 72],
  bassSteps: [48, null, 48, null, 51, null, 53, null, 48, null, 46, null, 48, null, 55, null],
  leadSteps: [null, null, 67, null, 70, null, 72, null, null, null, 70, null, 67, null, 63, null],
  kickSteps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
  snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
});

/**
 * Resolves the music preset for a given scene and optional country object.
 */
export function resolveMusicPreset(mode, country = null) {
  if (mode === 'globe') return GLOBE_THEME;
  if (mode === 'garage') return GARAGE_THEME;
  const continent = country && typeof country.continent === 'string' ? country.continent : null;
  if (continent && REGIONAL_THEMES[continent]) {
    return REGIONAL_THEMES[continent];
  }
  return REGIONAL_THEMES.Europe;
}

/**
 * Deterministic subtle pitch transpose (-2..+2 semitones) per country ID
 * so neighboring countries in the same continent still feel distinct.
 */
export function countryTransposeSemitones(countryId) {
  if (typeof countryId !== 'string' || countryId.length < 2) return 0;
  const code = (countryId.charCodeAt(0) * 31 + countryId.charCodeAt(1)) % 5;
  return code - 2; // -2, -1, 0, +1, +2
}

/**
 * Duration of one 8th-note step in seconds for a preset.
 */
export function stepDurationSec(preset) {
  const bpm = preset && preset.bpm > 0 ? preset.bpm : 120;
  return 60 / bpm / 2;
}
