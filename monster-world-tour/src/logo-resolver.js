import { USE_REAL_LOGOS, makerView } from './flags.js';

export const SPOTLIGHT_MAKER_ORDER = Object.freeze([
  'ferrari',
  'lamborghini',
  'porsche',
  'bmw',
  'mercedes-benz',
  'audi',
  'toyota',
  'tesla',
  'ford',
  'chevrolet',
  'jeep',
  'volkswagen',
  'volvo',
  'subaru',
  'mclaren',
  'honda',
  'nissan',
  'dodge',
  'maserati',
  'alfa-romeo',
]);

const MAKER_PALETTES = Object.freeze({
  'alfa-romeo': ['#dc2626', '#f8fafc', '#15803d'],
  'aston-martin': ['#065f46', '#e2e8f0', '#064e3b'],
  audi: ['#334155', '#f1f5f9', '#dc2626'],
  bentley: ['#0f172a', '#d4af37', '#1e293b'],
  bmw: ['#ffffff', '#2563eb', '#0f172a'],
  bugatti: ['#0284c7', '#1e293b', '#dc2626'],
  byd: ['#1e293b', '#f8fafc', '#dc2626'],
  chevrolet: ['#f59e0b', '#1e293b', '#facc15'],
  citroen: ['#dc2626', '#ffffff', '#1e293b'],
  dodge: ['#18181b', '#dc2626', '#18181b'],
  ferrari: ['#dc2626', '#fde047', '#dc2626'],
  fiat: ['#991b1b', '#f8fafc', '#16a34a'],
  ford: ['#1d4ed8', '#f8fafc', '#003478'],
  holden: ['#dc2626', '#f8fafc', '#1e293b'],
  honda: ['#ef4444', '#ffffff', '#1e293b'],
  hyundai: ['#0284c7', '#f1f5f9', '#002c5f'],
  jaguar: ['#065f46', '#e2e8f0', '#111827'],
  jeep: ['#3f6212', '#fde047', '#365314'],
  kia: ['#18181b', '#f43f5e', '#f8fafc'],
  koenigsegg: ['#f8fafc', '#facc15', '#dc2626'],
  lamborghini: ['#facc15', '#111827', '#facc15'],
  'land-rover': ['#15803d', '#f8fafc', '#d4af37'],
  maserati: ['#1e3a8a', '#f8fafc', '#dc2626'],
  mazda: ['#dc2626', '#334155', '#f8fafc'],
  mclaren: ['#ff8000', '#18181b', '#ff8000'],
  'mercedes-benz': ['#94a3b8', '#0f172a', '#e2e8f0'],
  mitsubishi: ['#e60012', '#ffffff', '#1e293b'],
  nissan: ['#dc2626', '#f8fafc', '#334155'],
  peugeot: ['#1e3a8a', '#facc15', '#0f172a'],
  porsche: ['#eab308', '#dc2626', '#111827'],
  renault: ['#facc15', '#111827', '#facc15'],
  'rolls-royce': ['#312e81', '#e2e8f0', '#1e1b4b'],
  seat: ['#dc2626', '#334155', '#18181b'],
  skoda: ['#16a34a', '#f8fafc', '#064e3b'],
  subaru: ['#1d4ed8', '#facc15', '#003399'],
  suzuki: ['#e11d48', '#2563eb', '#f8fafc'],
  tata: ['#2563eb', '#f8fafc', '#1e40af'],
  tesla: ['#dc2626', '#f8fafc', '#1e293b'],
  toyota: ['#dc2626', '#ffffff', '#1e293b'],
  volkswagen: ['#1d4ed8', '#ffffff', '#001e50'],
  volvo: ['#0369a1', '#e2e8f0', '#facc15'],
});

/**
 * Resolves effective logo flag from Grok's src/flags.js.
 * @param {boolean | null | undefined} override
 * @returns {boolean}
 */
export function resolveUseRealLogos(override = null) {
  return override == null ? USE_REAL_LOGOS : Boolean(override);
}

/**
 * Returns relative SVG asset path for a given logoId and mode.
 * @param {string} logoId
 * @param {boolean} isReal
 */
export function getLogoUrl(logoId, isReal) {
  return isReal ? `assets/logos/real/${logoId}.svg` : `assets/logos/alt/${logoId}.svg`;
}

/**
 * Returns full display & asset metadata for a maker through Grok's makerView.
 * @param {object} maker
 * @param {boolean | null | undefined} [useRealOverride]
 */
export function getMakerLogoInfo(maker, useRealOverride = null) {
  const isReal = resolveUseRealLogos(useRealOverride);
  const view = makerView(maker, useRealOverride);
  return {
    id: maker.id,
    countryId: maker.countryId,
    name: view.name,
    logoId: view.logoId,
    src: getLogoUrl(view.logoId, isReal),
    isReal,
  };
}

/**
 * Returns 3-color truck livery [hood, cab, bed] tailored to the maker's signature colors.
 * @param {string} makerId
 * @param {object | null | undefined} fallbackCountry
 * @returns {[string, string, string]}
 */
export function getMakerPaintPalette(makerId, fallbackCountry = null) {
  if (makerId && MAKER_PALETTES[makerId]) {
    return MAKER_PALETTES[makerId];
  }
  const cols = fallbackCountry?.theme?.colors;
  if (Array.isArray(cols) && cols.length >= 3) {
    return [cols[0], cols[1], cols[2]];
  }
  return ['#16a34a', '#f8fafc', '#e11d48'];
}

/**
 * Orders makers with iconic kid-favorite brands first, then remaining makers sorted by name.
 * @param {object[]} makers
 */
export function getOrderedMakers(makers = []) {
  const rank = new Map(SPOTLIGHT_MAKER_ORDER.map((id, idx) => [id, idx]));
  return [...makers].sort((a, b) => {
    const ra = rank.has(a.id) ? rank.get(a.id) : 999;
    const rb = rank.has(b.id) ? rank.get(b.id) : 999;
    if (ra !== rb) return ra - rb;
    return String(a.name).localeCompare(String(b.name));
  });
}
