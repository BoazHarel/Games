#!/usr/bin/env node
/**
 * Build-time generator for Monster World Tour dual logo SVGs:
 * - 34 real logos composed from Simple Icons (CC0 1.0) paths in brand-signature badges
 * - 7 clean original vector recreations for brands not present in Simple Icons
 * - 41 original look-alike badges matching altName/altLogoId in data/world.json
 * - assets/logos/ATTRIBUTION.md license & takedown manifest
 *
 * Run only during asset authoring/regeneration (NOT at runtime). Zero runtime CDN.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MWT_ROOT = path.resolve(__dirname, '..');
const WORLD_PATH = path.join(MWT_ROOT, 'data', 'world.json');
const REAL_DIR = path.join(MWT_ROOT, 'assets', 'logos', 'real');
const ALT_DIR = path.join(MWT_ROOT, 'assets', 'logos', 'alt');
const ATTR_PATH = path.join(MWT_ROOT, 'assets', 'logos', 'ATTRIBUTION.md');

const SIMPLE_ICONS_SLUGS = {
  'aston-martin': 'astonmartin',
  audi: 'audi',
  bentley: 'bentley',
  bmw: 'bmw',
  bugatti: 'bugatti',
  chevrolet: 'chevrolet',
  citroen: 'citroen',
  ferrari: 'ferrari',
  fiat: 'fiat',
  ford: 'ford',
  honda: 'honda',
  hyundai: 'hyundai',
  jeep: 'jeep',
  kia: 'kia',
  koenigsegg: 'koenigsegg',
  lamborghini: 'lamborghini',
  maserati: 'maserati',
  mazda: 'mazda',
  mclaren: 'mclaren',
  mitsubishi: 'mitsubishi',
  nissan: 'nissan',
  peugeot: 'peugeot',
  porsche: 'porsche',
  renault: 'renault',
  'rolls-royce': 'rollsroyce',
  seat: 'seat',
  skoda: 'skoda',
  subaru: 'subaru',
  suzuki: 'suzuki',
  tata: 'tata',
  tesla: 'tesla',
  toyota: 'toyota',
  volkswagen: 'volkswagen',
  volvo: 'volvo',
};

// Signature badge framing around each Simple Icons 24x24 silhouette
const REAL_STYLE = {
  'aston-martin': { frame: 'plate', bg: '#064e3b', stroke: '#34d399', fg: '#f8fafc', scale: 3.1 },
  audi: { frame: 'plate', bg: '#0f172a', stroke: '#94a3b8', fg: '#e2e8f0', scale: 3.15 },
  bentley: { frame: 'plate', bg: '#0f172a', stroke: '#d4af37', fg: '#f8fafc', scale: 3.2 },
  bmw: { frame: 'roundel', bg: '#0f172a', inner: '#38bdf8', stroke: '#e2e8f0', fg: '#ffffff', scale: 2.95 },
  bugatti: { frame: 'oval', bg: '#dc2626', stroke: '#f8fafc', fg: '#ffffff', scale: 3.0 },
  chevrolet: { frame: 'plate', bg: '#1e293b', stroke: '#fbbf24', fg: '#f59e0b', scale: 3.15 },
  citroen: { frame: 'circle', bg: '#ffffff', stroke: '#dc2626', fg: '#b91c1c', scale: 2.75 },
  ferrari: { frame: 'shield', bg: '#fde047', stroke: '#111827', fg: '#111827', stripe: true, scale: 2.55, dy: 6 },
  fiat: { frame: 'circle', bg: '#991b1b', stroke: '#e2e8f0', fg: '#ffffff', scale: 2.85 },
  ford: { frame: 'oval', bg: '#003478', stroke: '#f8fafc', fg: '#ffffff', scale: 3.1 },
  honda: { frame: 'plate', bg: '#ffffff', stroke: '#dc2626', fg: '#dc2626', scale: 2.85 },
  hyundai: { frame: 'oval', bg: '#002c5f', stroke: '#cbd5e1', fg: '#f8fafc', scale: 2.9 },
  jeep: { frame: 'plate', bg: '#3f6212', stroke: '#bef264', fg: '#ffffff', scale: 3.05 },
  kia: { frame: 'plate', bg: '#0f172a', stroke: '#f43f5e', fg: '#ffffff', scale: 3.15 },
  koenigsegg: { frame: 'shield', bg: '#f8fafc', stroke: '#1e293b', fg: '#dc2626', scale: 2.75 },
  lamborghini: { frame: 'shield', bg: '#111827', stroke: '#facc15', fg: '#facc15', scale: 2.65 },
  maserati: { frame: 'oval', bg: '#0c192c', stroke: '#e2e8f0', fg: '#f8fafc', accent: '#dc2626', scale: 2.8 },
  mazda: { frame: 'circle', bg: '#1e293b', stroke: '#cbd5e1', fg: '#f1f5f9', scale: 2.85 },
  mclaren: { frame: 'plate', bg: '#18181b', stroke: '#ff8000', fg: '#ff8000', scale: 3.1 },
  mitsubishi: { frame: 'circle', bg: '#ffffff', stroke: '#1e293b', fg: '#e60012', scale: 2.8 },
  nissan: { frame: 'circle', bg: '#ffffff', stroke: '#334155', fg: '#c3002f', scale: 2.85 },
  peugeot: { frame: 'shield', bg: '#0f172a', stroke: '#facc15', fg: '#f8fafc', scale: 2.65 },
  porsche: { frame: 'shield', bg: '#eab308', stroke: '#111827', fg: '#111827', scale: 2.6 },
  renault: { frame: 'plate', bg: '#facc15', stroke: '#111827', fg: '#111827', scale: 2.85 },
  'rolls-royce': { frame: 'plate', bg: '#1e1b4b', stroke: '#cbd5e1', fg: '#f8fafc', scale: 2.8 },
  seat: { frame: 'plate', bg: '#18181b', stroke: '#ef4444', fg: '#e2e8f0', scale: 2.85 },
  skoda: { frame: 'circle', bg: '#064e3b', stroke: '#4ade80', fg: '#4ade80', scale: 2.85 },
  subaru: { frame: 'oval', bg: '#003399', stroke: '#e2e8f0', fg: '#ffffff', scale: 2.95 },
  suzuki: { frame: 'plate', bg: '#f8fafc', stroke: '#1d4ed8', fg: '#e11d48', scale: 2.8 },
  tata: { frame: 'oval', bg: '#1d4ed8', stroke: '#f8fafc', fg: '#ffffff', scale: 2.85 },
  tesla: { frame: 'shield', bg: '#dc2626', stroke: '#f8fafc', fg: '#ffffff', scale: 2.75 },
  toyota: { frame: 'circle', bg: '#ffffff', stroke: '#dc2626', fg: '#dc2626', scale: 2.95 },
  volkswagen: { frame: 'circle', bg: '#001e50', stroke: '#e2e8f0', fg: '#ffffff', scale: 2.95 },
  volvo: { frame: 'circle', bg: '#0f172a', stroke: '#cbd5e1', fg: '#38bdf8', scale: 2.9 },
};

function escXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildFrameSvg(style) {
  const parts = [];
  switch (style.frame) {
    case 'shield':
      parts.push(
        `<path d="M14 10h72v38c0 24-16 38-36 45C30 86 14 72 14 48Z" fill="${style.bg}" stroke="${style.stroke}" stroke-width="5" stroke-linejoin="round"/>`
      );
      if (style.stripe) {
        parts.push(`<rect x="17" y="13" width="22" height="8" fill="#16a34a"/>`);
        parts.push(`<rect x="39" y="13" width="22" height="8" fill="#ffffff"/>`);
        parts.push(`<rect x="61" y="13" width="22" height="8" fill="#dc2626"/>`);
      }
      break;
    case 'oval':
      parts.push(
        `<ellipse cx="50" cy="50" rx="45" ry="33" fill="${style.bg}" stroke="${style.stroke}" stroke-width="5"/>`
      );
      parts.push(
        `<ellipse cx="50" cy="50" rx="40" ry="28" fill="none" stroke="${style.accent || style.stroke}" stroke-width="1.6" opacity="0.55"/>`
      );
      break;
    case 'roundel':
      parts.push(`<circle cx="50" cy="50" r="45" fill="${style.bg}" stroke="${style.stroke}" stroke-width="5"/>`);
      parts.push(`<circle cx="50" cy="50" r="32" fill="${style.inner}" opacity="0.22"/>`);
      break;
    case 'circle':
      parts.push(`<circle cx="50" cy="50" r="45" fill="${style.bg}" stroke="${style.stroke}" stroke-width="5"/>`);
      break;
    case 'plate':
    default:
      parts.push(
        `<rect x="6" y="12" width="88" height="76" rx="18" fill="${style.bg}" stroke="${style.stroke}" stroke-width="5"/>`
      );
      break;
  }
  return parts.join('');
}

function wrapSvg(title, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><title>${escXml(title)}</title>${body}</svg>\n`;
}

// 7 clean vector recreations for makers missing from Simple Icons
const HANDCRAFTED_REAL = {
  'alfa-romeo': (title) =>
    wrapSvg(
      title,
      `<circle cx="50" cy="50" r="45" fill="#0f294a" stroke="#eab308" stroke-width="5"/>` +
        `<clipPath id="ar-clip"><circle cx="50" cy="50" r="33"/></clipPath>` +
        `<g clip-path="url(#ar-clip)">` +
        `<rect x="17" y="17" width="33" height="66" fill="#ffffff"/>` +
        `<rect x="50" y="17" width="33" height="66" fill="#7dd3fc"/>` +
        `<rect x="30" y="21" width="8" height="58" fill="#dc2626"/>` +
        `<rect x="18" y="46" width="32" height="8" fill="#dc2626"/>` +
        `<path d="M62 74c-4-7 7-13 6-20-1-7-9-9-7-17 1-5 6-8 10-8 3 0 5 3 2 6-3 3-8 1-8 5 0 5 9 8 10 15 1 9-7 13-5 19z" fill="#15803d"/>` +
        `<polygon points="69,25 75,21 77,29" fill="#dc2626"/>` +
        `</g>` +
        `<circle cx="50" cy="50" r="33" fill="none" stroke="#eab308" stroke-width="3"/>`
    ),
  byd: (title) =>
    wrapSvg(
      title,
      `<rect x="6" y="16" width="88" height="68" rx="18" fill="#0f172a" stroke="#ef4444" stroke-width="5"/>` +
        `<ellipse cx="50" cy="50" rx="39" ry="24" fill="none" stroke="#cbd5e1" stroke-width="3"/>` +
        `<text x="50" y="58" text-anchor="middle" font-family="Arial Black,Impact,sans-serif" font-weight="900" font-size="24" letter-spacing="1.5" fill="#ef4444">BYD</text>`
    ),
  dodge: (title) =>
    wrapSvg(
      title,
      `<rect x="6" y="16" width="88" height="68" rx="16" fill="#18181b" stroke="#94a3b8" stroke-width="4.5"/>` +
        `<polygon points="65,22 74,22 61,78 52,78" fill="#dc2626"/>` +
        `<polygon points="78,22 87,22 74,78 65,78" fill="#dc2626"/>` +
        `<text x="35" y="56" text-anchor="middle" font-family="Arial Black,sans-serif" font-weight="900" font-size="14.5" fill="#f8fafc">DODGE</text>`
    ),
  holden: (title) =>
    wrapSvg(
      title,
      `<circle cx="50" cy="50" r="45" fill="#dc2626" stroke="#e2e8f0" stroke-width="5"/>` +
        `<circle cx="50" cy="50" r="36" fill="none" stroke="#991b1b" stroke-width="3"/>` +
        `<path d="M36 66c0-10 7-15 14-15 8 0 15 5 15 15z" fill="#f8fafc"/>` +
        `<path d="M31 54c-3-10 2-22 13-25 8-2 17 2 21 9l-7 5c-4-4-9-4-13-1 6 3 9 9 6 15l-10-4c-3 4-7 4-10 1z" fill="#f8fafc"/>` +
        `<circle cx="50" cy="61" r="7" fill="#dc2626"/>`
    ),
  jaguar: (title) =>
    wrapSvg(
      title,
      `<rect x="6" y="16" width="88" height="68" rx="18" fill="#111827" stroke="#dc2626" stroke-width="5"/>` +
        `<path d="M14 58c8-14 24-21 44-21 9 0 15-4 20-8l3-5 3 6c3 2 3 6-2 9-6 3-11 5-14 10 4 4 8 9 11 13l-7 3c-5-4-9-8-14-11-9 2-17 6-24 13l-8-3c5-4 8-7 11-9-7 1-14 3-19 7-3 1-5-1-4-4z" fill="#e2e8f0"/>`
    ),
  'land-rover': (title) =>
    wrapSvg(
      title,
      `<ellipse cx="50" cy="50" rx="45" ry="32" fill="#005a2b" stroke="#d4af37" stroke-width="5"/>` +
        `<ellipse cx="50" cy="50" rx="39" ry="26" fill="none" stroke="#f8fafc" stroke-width="2"/>` +
        `<text x="45" y="47" text-anchor="middle" font-family="Arial Black,sans-serif" font-weight="900" font-size="14" fill="#ffffff">LAND</text>` +
        `<text x="55" y="63" text-anchor="middle" font-family="Arial Black,sans-serif" font-weight="900" font-size="14" fill="#ffffff">ROVER</text>`
    ),
  'mercedes-benz': (title) =>
    wrapSvg(
      title,
      `<circle cx="50" cy="50" r="45" fill="#0f172a" stroke="#e2e8f0" stroke-width="5"/>` +
        `<circle cx="50" cy="50" r="35" fill="none" stroke="#cbd5e1" stroke-width="4.5"/>` +
        `<polygon points="50,15 55,47 81,68 50,55 19,68 45,47" fill="#f8fafc"/>`
    ),
};

// 41 original look-alike badges (sharing color family & silhouette vibe, distinct geometry)
const ALT_SPECS = {
  'alfa-romeo': { shape: 'circle', bg: '#1e3a8a', rim: '#facc15', fg: '#ef4444', fg2: '#22c55e', motif: 'cross_wave' },
  'aston-martin': { shape: 'plate', bg: '#065f46', rim: '#6ee7b7', fg: '#f8fafc', fg2: '#34d399', motif: 'wings' },
  audi: { shape: 'plate', bg: '#0f172a', rim: '#94a3b8', fg: '#e2e8f0', fg2: '#38bdf8', motif: 'quad_hex' },
  bentley: { shape: 'plate', bg: '#1e293b', rim: '#eab308', fg: '#f8fafc', fg2: '#facc15', motif: 'winged_crown' },
  bmw: { shape: 'circle', bg: '#0f172a', rim: '#e2e8f0', fg: '#38bdf8', fg2: '#ffffff', motif: 'pinwheel' },
  bugatti: { shape: 'oval', bg: '#dc2626', rim: '#ffffff', fg: '#ffffff', fg2: '#fde047', motif: 'horseshoe' },
  byd: { shape: 'plate', bg: '#111827', rim: '#ef4444', fg: '#f8fafc', fg2: '#ef4444', motif: 'spark_arc' },
  chevrolet: { shape: 'plate', bg: '#1e293b', rim: '#fbbf24', fg: '#f59e0b', fg2: '#fde047', motif: 'bolt' },
  citroen: { shape: 'circle', bg: '#ffffff', rim: '#dc2626', fg: '#dc2626', fg2: '#991b1b', motif: 'chevrons_up' },
  dodge: { shape: 'plate', bg: '#18181b', rim: '#ef4444', fg: '#ef4444', fg2: '#ffffff', motif: 'double_slash' },
  ferrari: { shape: 'shield', bg: '#fde047', rim: '#111827', fg: '#dc2626', fg2: '#16a34a', motif: 'roar_lion', stripe: true },
  fiat: { shape: 'circle', bg: '#b91c1c', rim: '#f8fafc', fg: '#ffffff', fg2: '#fde047', motif: 'four_dots' },
  ford: { shape: 'oval', bg: '#0369a1', rim: '#ffffff', fg: '#ffffff', fg2: '#bae6fd', motif: 'oval_wave' },
  holden: { shape: 'circle', bg: '#dc2626', rim: '#f8fafc', fg: '#ffffff', fg2: '#fde047', motif: 'lion_wheel' },
  honda: { shape: 'plate', bg: '#ffffff', rim: '#dc2626', fg: '#dc2626', fg2: '#1e293b', motif: 'wing_beat' },
  hyundai: { shape: 'oval', bg: '#1d4ed8', rim: '#e2e8f0', fg: '#ffffff', fg2: '#60a5fa', motif: 'wave_bar' },
  jaguar: { shape: 'plate', bg: '#0f172a', rim: '#ef4444', fg: '#e2e8f0', fg2: '#ef4444', motif: 'cat_claw' },
  jeep: { shape: 'plate', bg: '#3f6212', rim: '#d9f99d', fg: '#ffffff', fg2: '#bef264', motif: 'grille7' },
  kia: { shape: 'oval', bg: '#18181b', rim: '#f43f5e', fg: '#ffffff', fg2: '#f43f5e', motif: 'rocket_k' },
  koenigsegg: { shape: 'shield', bg: '#f8fafc', rim: '#0f172a', fg: '#dc2626', fg2: '#facc15', motif: 'ghost_shield' },
  lamborghini: { shape: 'shield', bg: '#111827', rim: '#facc15', fg: '#facc15', fg2: '#fb923c', motif: 'horn_rhino' },
  'land-rover': { shape: 'oval', bg: '#15803d', rim: '#facc15', fg: '#ffffff', fg2: '#fde047', motif: 'mountain_trail' },
  maserati: { shape: 'oval', bg: '#0f172a', rim: '#cbd5e1', fg: '#f8fafc', fg2: '#ef4444', motif: 'trident_fork' },
  mazda: { shape: 'circle', bg: '#1e293b', rim: '#94a3b8', fg: '#f8fafc', fg2: '#38bdf8', motif: 'v_wings' },
  mclaren: { shape: 'plate', bg: '#18181b', rim: '#ff8000', fg: '#ff8000', fg2: '#fde047', motif: 'papaya_swoosh' },
  'mercedes-benz': { shape: 'circle', bg: '#0f172a', rim: '#e2e8f0', fg: '#f8fafc', fg2: '#38bdf8', motif: 'compass4' },
  mitsubishi: { shape: 'circle', bg: '#ffffff', rim: '#1e293b', fg: '#ef4444', fg2: '#991b1b', motif: 'tri_gem' },
  nissan: { shape: 'circle', bg: '#ffffff', rim: '#dc2626', fg: '#dc2626', fg2: '#f59e0b', motif: 'sunrise' },
  peugeot: { shape: 'shield', bg: '#0f172a', rim: '#facc15', fg: '#facc15', fg2: '#ffffff', motif: 'crown_paw' },
  porsche: { shape: 'shield', bg: '#eab308', rim: '#111827', fg: '#dc2626', fg2: '#111827', motif: 'check_crest' },
  renault: { shape: 'plate', bg: '#facc15', rim: '#111827', fg: '#111827', fg2: '#ffffff', motif: 'diamond_dash' },
  'rolls-royce': { shape: 'plate', bg: '#1e1b4b', rim: '#e2e8f0', fg: '#f8fafc', fg2: '#a5b4fc', motif: 'twin_pillars' },
  seat: { shape: 'plate', bg: '#18181b', rim: '#ef4444', fg: '#e2e8f0', fg2: '#ef4444', motif: 'arrow_zig' },
  skoda: { shape: 'circle', bg: '#064e3b', rim: '#4ade80', fg: '#4ade80', fg2: '#ffffff', motif: 'feather_arrow' },
  subaru: { shape: 'oval', bg: '#1d4ed8', rim: '#f8fafc', fg: '#fde047', fg2: '#ffffff', motif: 'six_stars' },
  suzuki: { shape: 'plate', bg: '#f8fafc', rim: '#1d4ed8', fg: '#e11d48', fg2: '#2563eb', motif: 'speed_s' },
  tata: { shape: 'oval', bg: '#2563eb', rim: '#f8fafc', fg: '#ffffff', fg2: '#93c5fd', motif: 't_arch' },
  tesla: { shape: 'shield', bg: '#dc2626', rim: '#f8fafc', fg: '#ffffff', fg2: '#fde047', motif: 'coil_bolt' },
  toyota: { shape: 'circle', bg: '#ffffff', rim: '#dc2626', fg: '#dc2626', fg2: '#111827', motif: 'tiger_claw' },
  volkswagen: { shape: 'circle', bg: '#002868', rim: '#f8fafc', fg: '#ffffff', fg2: '#38bdf8', motif: 'beetle_bug' },
  volvo: { shape: 'circle', bg: '#0f172a', rim: '#38bdf8', fg: '#f8fafc', fg2: '#38bdf8', motif: 'nord_compass' },
};

function renderAltMotif(spec) {
  const { fg, fg2 } = spec;
  switch (spec.motif) {
    case 'roar_lion':
      return `<path d="M50 28l8 8 10-2-4 10 8 8-10 4v12l-12 8-12-8V56l-10-4 8-8-4-10 10 2z" fill="${fg}"/><circle cx="44" cy="48" r="3" fill="#fde047"/><circle cx="56" cy="48" r="3" fill="#fde047"/><path d="M43 58h14l-7 7z" fill="#111827"/>`;
    case 'compass4':
      return `<circle cx="50" cy="50" r="31" fill="none" stroke="${fg}" stroke-width="3.5"/><polygon points="50,18 57,43 82,50 57,57 50,82 43,57 18,50 43,43" fill="${fg}"/><circle cx="50" cy="50" r="6" fill="${fg2}"/>`;
    case 'tiger_claw':
      return `<circle cx="50" cy="50" r="29" fill="none" stroke="${fg}" stroke-width="6"/><path d="M32 34c10-4 26-4 36 0M30 50h40M36 66c8 4 20 4 28 0" fill="none" stroke="${fg2}" stroke-width="6" stroke-linecap="round"/>`;
    case 'bolt':
      return `<polygon points="56,18 30,54 48,54 42,82 70,44 52,44" fill="${fg}" stroke="${fg2}" stroke-width="2.5" stroke-linejoin="round"/>`;
    case 'nord_compass':
      return `<circle cx="50" cy="53" r="22" fill="none" stroke="${fg}" stroke-width="7"/><path d="M62 38l16-16M64 22h14v14" fill="none" stroke="${fg2}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><polygon points="50,37 56,53 50,69 44,53" fill="${fg2}"/>`;
    case 'quad_hex':
      return `<g fill="none" stroke="${fg}" stroke-width="4.5"><polygon points="24,41 31,41 34,50 31,59 24,59 21,50"/><polygon points="39,41 46,41 49,50 46,59 39,59 36,50"/><polygon points="54,41 61,41 64,50 61,59 54,59 51,50"/><polygon points="69,41 76,41 79,50 76,59 69,59 66,50"/></g>`;
    case 'pinwheel':
      return `<circle cx="50" cy="50" r="30" fill="none" stroke="${fg}" stroke-width="3"/><path d="M50 22a28 28 0 0 1 28 28H50Z" fill="${fg}"/><path d="M50 78a28 28 0 0 1-28-28h28Z" fill="${fg}"/><path d="M50 22a28 28 0 0 0-28 28h28Z" fill="${fg2}"/><path d="M50 78a28 28 0 0 0 28-28H50Z" fill="${fg2}"/>`;
    case 'horn_rhino':
      return `<polygon points="28,30 38,44 62,44 72,30 68,54 50,74 32,54" fill="${fg}"/><polygon points="44,48 50,32 56,48" fill="#111827"/>`;
    case 'trident_fork':
      return `<path d="M50 20v56M32 28v18c0 10 36 10 36 0V28" fill="none" stroke="${fg}" stroke-width="6" stroke-linecap="round"/><polygon points="50,15 44,27 56,27" fill="${fg2}"/><polygon points="32,20 27,31 37,31" fill="${fg2}"/><polygon points="68,20 63,31 73,31" fill="${fg2}"/>`;
    case 'coil_bolt':
      return `<path d="M24 30c16-9 36-9 52 0" fill="none" stroke="${fg}" stroke-width="6" stroke-linecap="round"/><path d="M50 32v44M40 44h20M43 56h14" fill="none" stroke="${fg2}" stroke-width="6" stroke-linecap="round"/>`;
    case 'six_stars':
      return `<polygon points="34,36 37,43 44,43 38,48 40,55 34,51 28,55 30,48 24,43 31,43" fill="${fg}"/><circle cx="58" cy="36" r="4.5" fill="${fg2}"/><circle cx="68" cy="46" r="4.5" fill="${fg2}"/><circle cx="56" cy="54" r="4.5" fill="${fg2}"/><circle cx="68" cy="61" r="4" fill="${fg}"/><circle cx="48" cy="65" r="4" fill="${fg}"/>`;
    case 'beetle_bug':
      return `<ellipse cx="50" cy="54" rx="22" ry="24" fill="${fg}"/><circle cx="50" cy="30" r="10" fill="${fg2}"/><path d="M50 32v46M28 50h44" stroke="#002868" stroke-width="4.5"/>`;
    case 'wing_beat':
      return `<path d="M20 34c10 10 18 28 30 28s20-18 30-28l-8 34H28z" fill="${fg}"/><circle cx="50" cy="36" r="7" fill="${fg2}"/>`;
    case 'papaya_swoosh':
      return `<path d="M18 60c14-26 42-34 64-24-22 4-36 16-42 30z" fill="${fg}"/><circle cx="68" cy="60" r="7" fill="${fg2}"/>`;
    case 'oval_wave':
      return `<path d="M18 54c12-18 26 14 40-6 8-12 18-10 24 0" fill="none" stroke="${fg}" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="34" r="5" fill="${fg2}"/>`;
    case 'grille7':
      return `<g fill="${fg}"><rect x="22" y="31" width="5" height="38" rx="2.5"/><rect x="30.5" y="31" width="5" height="38" rx="2.5"/><rect x="39" y="31" width="5" height="38" rx="2.5"/><rect x="47.5" y="31" width="5" height="38" rx="2.5"/><rect x="56" y="31" width="5" height="38" rx="2.5"/><rect x="64.5" y="31" width="5" height="38" rx="2.5"/><rect x="73" y="31" width="5" height="38" rx="2.5"/></g><circle cx="14.5" cy="50" r="4.8" fill="${fg2}"/><circle cx="85.5" cy="50" r="4.8" fill="${fg2}"/>`;
    case 'cross_wave':
      return `<rect x="30" y="24" width="8" height="52" fill="${fg}"/><rect x="20" y="46" width="28" height="8" fill="${fg}"/><path d="M56 30c12 10-8 24 10 38" fill="none" stroke="${fg2}" stroke-width="8" stroke-linecap="round"/>`;
    case 'wings':
      return `<path d="M14 40l36 14 36-14-12 20H26z" fill="${fg}"/><polygon points="50,32 58,48 42,48" fill="${fg2}"/>`;
    case 'winged_crown':
      return `<path d="M14 46h24l12-16 12 16h24l-14 16H28z" fill="${fg}"/><circle cx="50" cy="54" r="9" fill="${fg2}"/>`;
    case 'horseshoe':
      return `<path d="M32 68V44a18 18 0 0 1 36 0v24" fill="none" stroke="${fg}" stroke-width="10" stroke-linecap="round"/><circle cx="50" cy="48" r="6" fill="${fg2}"/>`;
    case 'spark_arc':
      return `<path d="M22 64a28 28 0 0 1 56 0" fill="none" stroke="${fg}" stroke-width="7" stroke-linecap="round"/><polygon points="50,24 56,42 72,42 59,52 64,68 50,58 36,68 41,52 28,42 44,42" fill="${fg2}"/>`;
    case 'chevrons_up':
      return `<path d="M24 64l26-22 26 22M24 44l26-22 26 22" fill="none" stroke="${fg}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'double_slash':
      return `<polygon points="36,24 48,24 34,76 22,76" fill="${fg}"/><polygon points="62,24 74,24 60,76 48,76" fill="${fg2}"/>`;
    case 'four_dots':
      return `<circle cx="34" cy="38" r="8" fill="${fg}"/><circle cx="66" cy="38" r="8" fill="${fg}"/><circle cx="34" cy="62" r="8" fill="${fg2}"/><circle cx="66" cy="62" r="8" fill="${fg2}"/>`;
    case 'lion_wheel':
      return `<circle cx="50" cy="50" r="24" fill="none" stroke="${fg}" stroke-width="7"/><polygon points="50,26 58,50 50,74 42,50" fill="${fg2}"/>`;
    case 'wave_bar':
      return `<path d="M24 62c6-20 14-24 26-10s20 8 26-14" fill="none" stroke="${fg}" stroke-width="8" stroke-linecap="round"/>`;
    case 'cat_claw':
      return `<path d="M24 66c10-20 34-30 54-28-14 8-22 18-26 28M30 34l12 10" fill="none" stroke="${fg}" stroke-width="7" stroke-linecap="round"/>`;
    case 'rocket_k':
      return `<path d="M32 28v44M68 28L42 50l26 22" fill="none" stroke="${fg}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="68" cy="50" r="6" fill="${fg2}"/>`;
    case 'ghost_shield':
      return `<polygon points="50,22 72,50 50,76 28,50" fill="${fg}"/><circle cx="50" cy="50" r="8" fill="${fg2}"/>`;
    case 'mountain_trail':
      return `<polygon points="18,64 38,34 54,54 66,38 82,64" fill="${fg}"/><circle cx="68" cy="30" r="5" fill="${fg2}"/>`;
    case 'v_wings':
      return `<path d="M22 36l28 32 28-32" fill="none" stroke="${fg}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 34c10 10 26 10 36 0" fill="none" stroke="${fg2}" stroke-width="5" stroke-linecap="round"/>`;
    case 'tri_gem':
      return `<polygon points="50,18 61,38 50,52 39,38" fill="${fg}"/><polygon points="50,52 34,74 18,64 34,46" fill="${fg}"/><polygon points="50,52 66,74 82,64 66,46" fill="${fg2}"/>`;
    case 'sunrise':
      return `<circle cx="50" cy="50" r="24" fill="${fg2}"/><rect x="18" y="42" width="64" height="16" rx="8" fill="${fg}"/>`;
    case 'crown_paw':
      return `<polygon points="24,66 24,36 38,48 50,28 62,48 76,36 76,66" fill="${fg}"/><circle cx="50" cy="55" r="5" fill="${fg2}"/>`;
    case 'check_crest':
      return `<rect x="28" y="28" width="22" height="22" fill="${fg}"/><rect x="50" y="28" width="22" height="22" fill="${fg2}"/><rect x="28" y="50" width="22" height="22" fill="${fg2}"/><rect x="50" y="50" width="22" height="22" fill="${fg}"/>`;
    case 'diamond_dash':
      return `<polygon points="50,18 76,50 50,82 24,50" fill="none" stroke="${fg}" stroke-width="8"/><polygon points="50,34 62,50 50,66 38,50" fill="${fg2}"/>`;
    case 'twin_pillars':
      return `<rect x="30" y="26" width="12" height="48" rx="4" fill="${fg}"/><rect x="58" y="26" width="12" height="48" rx="4" fill="${fg}"/><rect x="24" y="22" width="52" height="8" rx="4" fill="${fg2}"/><rect x="24" y="70" width="52" height="8" rx="4" fill="${fg2}"/>`;
    case 'arrow_zig':
      return `<path d="M26 32h44l-22 18h22L28 72" fill="none" stroke="${fg}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="70" cy="32" r="5" fill="${fg2}"/>`;
    case 'feather_arrow':
      return `<path d="M22 52h46M54 34l18 18-18 18" fill="none" stroke="${fg}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M26 42l12 10-12 10" fill="none" stroke="${fg2}" stroke-width="5" stroke-linecap="round"/>`;
    case 'speed_s':
      return `<path d="M66 30H38l-8 16h38l-8 24H30" fill="none" stroke="${fg}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 't_arch':
    default:
      return `<path d="M24 38c14-14 38-14 52 0M50 32v40" fill="none" stroke="${fg}" stroke-width="9" stroke-linecap="round"/><circle cx="50" cy="28" r="5" fill="${fg2}"/>`;
  }
}

function buildAltSvg(maker, spec) {
  const frame = buildFrameSvg({
    frame: spec.shape,
    bg: spec.bg,
    stroke: spec.rim,
    accent: spec.fg2,
    stripe: spec.stripe,
  });
  return wrapSvg(maker.altName, `${frame}${renderAltMotif(spec)}`);
}

function extractSimpleIconPaths(svgText) {
  const paths = [];
  const re = /<path\b[^>]*\bd="([^"]+)"[^>]*>/g;
  let m;
  while ((m = re.exec(svgText)) !== null) {
    paths.push(m[1]);
  }
  return paths;
}

async function main() {
  const world = JSON.parse(fs.readFileSync(WORLD_PATH, 'utf8'));
  fs.mkdirSync(REAL_DIR, { recursive: true });
  fs.mkdirSync(ALT_DIR, { recursive: true });

  const simpleIconsUsed = [];
  const handcraftedUsed = [];

  for (const maker of world.makers) {
    const realFile = path.join(REAL_DIR, `${maker.realLogoId}.svg`);
    const altFile = path.join(ALT_DIR, `${maker.altLogoId}.svg`);

    if (HANDCRAFTED_REAL[maker.id]) {
      const svg = HANDCRAFTED_REAL[maker.id](maker.name);
      fs.writeFileSync(realFile, svg, 'utf8');
      handcraftedUsed.push(maker);
    } else {
      const slug = SIMPLE_ICONS_SLUGS[maker.id];
      if (!slug) throw new Error(`Missing slug mapping for ${maker.id}`);
      const url = `https://raw.githubusercontent.com/simple-icons/simple-icons/develop/icons/${slug}.svg`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
      const rawSvg = await res.text();
      const paths = extractSimpleIconPaths(rawSvg);
      if (paths.length === 0) throw new Error(`No <path> found in ${url}`);

      const style = REAL_STYLE[maker.id] || { frame: 'plate', bg: '#1e293b', stroke: '#fde047', fg: '#ffffff', scale: 2.8 };
      const sc = style.scale || 2.8;
      const offset = (100 - 24 * sc) / 2;
      const dy = style.dy || 0;
      const frame = buildFrameSvg(style);
      const pathEls = paths
        .map((d) => `<path d="${d}" fill="${style.fg}"/>`)
        .join('');
      const body = `${frame}<g transform="translate(${offset.toFixed(2)},${(offset + dy).toFixed(2)}) scale(${sc})">${pathEls}</g>`;
      fs.writeFileSync(realFile, wrapSvg(maker.name, body), 'utf8');
      simpleIconsUsed.push({ maker, slug, url });
    }

    const altSpec = ALT_SPECS[maker.id];
    if (!altSpec) throw new Error(`Missing ALT_SPECS for ${maker.id}`);
    fs.writeFileSync(altFile, buildAltSvg(maker, altSpec), 'utf8');
  }

  const attrLines = [
    '# Monster World Tour — Logo Assets Attribution & Takedown Guide',
    '',
    'All 41 real car-brand logos are isolated in `monster-world-tour/assets/logos/real/` behind `USE_REAL_LOGOS` in `monster-world-tour/src/flags.js`.',
    'All 41 original look-alike badges live in `monster-world-tour/assets/logos/alt/`.',
    '',
    '## Quick 5-Minute Takedown Procedure',
    '',
    '1. Set `export const USE_REAL_LOGOS = false;` in `monster-world-tour/src/flags.js`.',
    '2. Delete `monster-world-tour/assets/logos/real/`.',
    '3. Redeploy static files (look-alike names and `assets/logos/alt/*.svg` remain 100% playable).',
    '',
    `## Simple Icons Sources (${simpleIconsUsed.length} brands — CC0 1.0 Universal)`,
    '',
    '- Source repository: <https://github.com/simple-icons/simple-icons> (License: CC0 1.0 Universal; brand trademark notices apply)',
    `- Fetched/composed date: ${new Date().toISOString().slice(0, 10)}`,
    '',
    ...simpleIconsUsed.map(
      ({ maker, slug, url }) => `- \`${maker.realLogoId}.svg\` (${maker.name}) — Simple Icons slug \`${slug}\` (${url})`
    ),
    '',
    `## Clean Vector Recreations (${handcraftedUsed.length} brands not in Simple Icons)`,
    '',
    'The following brands were not present in Simple Icons and are clean original SVG recreations designed for preschool legibility:',
    '',
    ...handcraftedUsed.map(
      (maker) => `- \`${maker.realLogoId}.svg\` (${maker.name}) — clean vector recreation`
    ),
    '',
    `## Original Look-Alike Badges (${world.makers.length} brands — CC0)`,
    '',
    'All 41 look-alike badges in `assets/logos/alt/` are original geometric vector emblems created for Monster World Tour (`CC0-1.0`).',
    '',
  ];
  fs.writeFileSync(ATTR_PATH, attrLines.join('\n'), 'utf8');

  console.log(
    `Generated ${world.makers.length} real SVGs (${simpleIconsUsed.length} Simple Icons + ${handcraftedUsed.length} recreations) and ${world.makers.length} alt SVGs.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
