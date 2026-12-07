/**
 * Pure, DOM-free stadium theme resolver for all 46 countries in data/world.json.
 * Maps every country's `theme` ({ colors, groundTint, crowdPalette, landmarks })
 * onto the ONE reusable stadium without hand art per country.
 */

export const LANDMARK_ARCHETYPES = Object.freeze([
  'colosseum',
  'tower',
  'mountain',
  'arch_gate',
  'pyramid',
  'castle_palace',
  'statue',
  'opera_sails',
  'water_oasis',
  'aurora_pines',
]);

const LANDMARK_RULES = [
  ['colosseum', /colosseum|amphitheat|leptis/i],
  ['pyramid', /pyramid|chich[eé]n|tikal|machu picchu/i],
  ['statue', /statue|christ the redeemer|moai|genghis|mermaid/i],
  ['opera_sails', /opera house|vasa|viking ship/i],
  ['water_oasis', /rainforest|falls|river|confluence|bay|lake|fjord/i],
  ['tower', /tower|big ben|eiffel|obelisco|atomium|sagrada|cathedral|bellas artes|salvo|pont|chillon/i],
  ['mountain', /fuji|everest|matterhorn|uluru|canyon|andes|atlas|pyrenees|glacier|cliffs|gobi|sahara|k2/i],
  ['arch_gate', /gate|bridge|wall|stonehenge|windmill|nazca|rambla/i],
  ['castle_palace', /castle|palace|mosque|taj mahal|alhambra|forbidden|monastery|parliament|grand-place|rijksmuseum|casa|casbah|medina|mont-saint-michel|suomenlinna|swayambhunath|gamla stan/i],
];

/**
 * Classifies any landmark name in world.json into one of the 10 reusable 3D archetypes.
 */
export function classifyLandmarkArchetype(landmarkName, country) {
  const text = String(landmarkName || '');
  for (const [archetype, pattern] of LANDMARK_RULES) {
    if (pattern.test(text)) return archetype;
  }
  if (Math.abs(country?.lat || 0) >= 58) return 'aurora_pines';
  return 'castle_palace';
}

function normalizeHex(hex, fallback = '#38bdf8') {
  if (typeof hex !== 'string') return fallback;
  const clean = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean;
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
  }
  return fallback;
}

export function scaleHex(hex, factor) {
  const h = normalizeHex(hex, '#808080');
  const r = Math.min(255, Math.max(0, Math.round(parseInt(h.slice(1, 3), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(h.slice(3, 5), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(h.slice(5, 7), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function chooseSkyColor(country) {
  const id = country?.id;
  if (id === 'JP') return '#ffc8dd';
  if (id === 'KR') return '#bae6fd';
  if (id === 'SE' || id === 'NO' || id === 'FI') return '#16325b';
  if (id === 'BR') return '#38bdf8';
  if (id === 'AU') return '#60a5fa';
  if (id === 'US') return '#7dd3fc';
  if (id === 'EG' || id === 'SD' || id === 'LY' || id === 'DZ' || id === 'MA' || id === 'TN') return '#fbbf24';

  const cont = country?.continent;
  if (cont === 'South America') return '#4cc9f0';
  if (cont === 'Africa') return '#fde68a';
  if (cont === 'Oceania') return '#60a5fa';
  if (cont === 'North America') return '#7dd3fc';
  if (cont === 'Asia') return '#bae6fd';
  return '#4eb8ff';
}

/**
 * Resolves a complete stadium theme object from any world.json country entry.
 */
export function buildStadiumTheme(country) {
  if (!country || !country.theme) {
    throw new Error(`Missing theme for country ${country?.id || 'unknown'}`);
  }
  const th = country.theme;
  const rawCols = Array.isArray(th.colors) && th.colors.length > 0 ? th.colors : ['#009246', '#FFFFFF', '#CE2B37'];
  const c0 = normalizeHex(rawCols[0], '#0284c7');
  const c1 = normalizeHex(rawCols[1] || rawCols[0], '#f8fafc');
  const c2 = normalizeHex(rawCols[2] || rawCols[0], '#facc15');

  const groundTint = normalizeHex(th.groundTint, '#8a7a5a');
  const groundTrackTint = scaleHex(groundTint, 0.78);

  const rawCrowd = Array.isArray(th.crowdPalette) && th.crowdPalette.length > 0 ? th.crowdPalette : [c0, c1, c2];
  const crowdPalette = [
    normalizeHex(rawCrowd[0], c0),
    normalizeHex(rawCrowd[1] || c1, c1),
    normalizeHex(rawCrowd[2] || c2, c2),
  ];

  // Choose vivid non-white ramp & truck hood colors where possible
  const vividPrimary = c0.toLowerCase() === '#ffffff' && c1.toLowerCase() !== '#ffffff' ? c1 : c0;
  const vividSecondary = c2.toLowerCase() === '#ffffff' ? vividPrimary : c2;

  const landmarks = Array.isArray(th.landmarks) ? th.landmarks : [];
  let leftLandmark = classifyLandmarkArchetype(landmarks[0], country);
  let rightLandmark = classifyLandmarkArchetype(landmarks[1] || landmarks[0], country);
  if (rightLandmark === leftLandmark) {
    rightLandmark = Math.abs(country.lat || 0) >= 56
      ? 'aurora_pines'
      : leftLandmark === 'tower'
        ? 'castle_palace'
        : 'tower';
  }

  const isWarmSandstone = landmarks.some((l) => /uluru|canyon|sahara|gobi/i.test(String(l)));
  const mountainColors = isWarmSandstone ? ['#b45309', '#f59e0b'] : ['#334155', '#ffffff'];

  return {
    countryId: country.id,
    skyColor: chooseSkyColor(country),
    groundTint,
    groundTrackTint,
    wallColors: [c0, c1, c2],
    crowdPalette,
    rampColor: vividPrimary,
    truckColors: [vividPrimary, c1, vividSecondary],
    fireworkColors: [vividPrimary, c1, vividSecondary, '#fde047'],
    mountainColors,
    leftLandmark,
    rightLandmark,
    landmarkKey: `${leftLandmark}+${rightLandmark}`,
  };
}
