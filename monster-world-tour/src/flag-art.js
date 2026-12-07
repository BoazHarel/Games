/**
 * Pure vector flag generator (SVG data URL + Canvas2D banner painter)
 * covering all 46 countries in data/world.json with zero external requests.
 */

const FLAG_SPECS = Object.freeze({
  AD: { type: 'v3', c: ['#0018A8', '#FEDF00', '#D52B1E'], emblem: '#8B4513' },
  AR: { type: 'h3', c: ['#74ACDF', '#FFFFFF', '#74ACDF'], emblem: '#F6B40E' },
  AT: { type: 'h3', c: ['#ED2939', '#FFFFFF', '#ED2939'] },
  AU: { type: 'cantonStars', bg: '#012169', canton: '#012169', cross: '#FFFFFF', cross2: '#E4002B', star: '#FFFFFF' },
  BE: { type: 'v3', c: ['#000000', '#FAE042', '#ED2939'] },
  BR: { type: 'brazil', bg: '#009C3B', diamond: '#FFDF00', disc: '#002776' },
  CA: { type: 'v3', c: ['#FF0000', '#FFFFFF', '#FF0000'], emblem: '#FF0000', w: [1, 2, 1] },
  CH: { type: 'swiss', bg: '#D52B1E', cross: '#FFFFFF' },
  CL: { type: 'cantonStripe', top: '#FFFFFF', bottom: '#D52B1E', canton: '#0039A6', star: '#FFFFFF' },
  CN: { type: 'starField', bg: '#DE2910', star: '#FFDE00', count: 4 },
  CZ: { type: 'chevron', top: '#FFFFFF', bottom: '#D7141A', tri: '#11457E' },
  DE: { type: 'h3', c: ['#000000', '#DD0000', '#FFCE00'] },
  DK: { type: 'nordic', bg: '#C60C30', cross: '#FFFFFF' },
  DZ: { type: 'v2emblem', left: '#006233', right: '#FFFFFF', emblem: '#D21034' },
  EG: { type: 'h3', c: ['#CE1126', '#FFFFFF', '#000000'], emblem: '#C09300' },
  ES: { type: 'h3', c: ['#AA151B', '#F1BF00', '#AA151B'], h: [1, 2, 1], emblem: '#AA151B' },
  FI: { type: 'nordic', bg: '#FFFFFF', cross: '#003580' },
  FR: { type: 'v3', c: ['#0055A4', '#FFFFFF', '#EF4135'] },
  GB: { type: 'union', bg: '#012169', white: '#FFFFFF', red: '#C8102E' },
  GT: { type: 'v3', c: ['#4997D0', '#FFFFFF', '#4997D0'], emblem: '#2E7D32' },
  HU: { type: 'h3', c: ['#CE2939', '#FFFFFF', '#477050'] },
  IE: { type: 'v3', c: ['#169B62', '#FFFFFF', '#FF883E'] },
  IN: { type: 'h3', c: ['#FF9933', '#FFFFFF', '#138808'], emblem: '#000080' },
  IT: { type: 'v3', c: ['#009246', '#FFFFFF', '#CE2B37'] },
  JP: { type: 'disc', bg: '#FFFFFF', disc: '#BC002D' },
  KR: { type: 'disc', bg: '#FFFFFF', disc: '#CD2E3A', disc2: '#0047A0' },
  LU: { type: 'h3', c: ['#EF3340', '#FFFFFF', '#00A3E0'] },
  LY: { type: 'h3', c: ['#E70013', '#000000', '#239E46'], h: [1, 2, 1], emblem: '#FFFFFF' },
  MA: { type: 'disc', bg: '#C1272D', disc: '#006233', r: 10 },
  MN: { type: 'v3', c: ['#DA2032', '#0066B3', '#DA2032'], leftEmblem: '#FFD900' },
  MX: { type: 'v3', c: ['#006847', '#FFFFFF', '#CE1126'], emblem: '#7C4D25' },
  NL: { type: 'h3', c: ['#AE1C28', '#FFFFFF', '#21468B'] },
  NO: { type: 'nordic', bg: '#BA0C2F', cross: '#FFFFFF', inner: '#00205B' },
  NP: { type: 'nepal', bg: '#DC143C', border: '#003893', emblem: '#FFFFFF' },
  PE: { type: 'v3', c: ['#D91023', '#FFFFFF', '#D91023'] },
  PK: { type: 'v2emblem', left: '#FFFFFF', right: '#01411C', emblem: '#FFFFFF', w: [1, 3] },
  PL: { type: 'h2', c: ['#FFFFFF', '#DC143C'] },
  PT: { type: 'v2emblem', left: '#006600', right: '#FF0000', emblem: '#FFCC00', w: [2, 3] },
  SD: { type: 'chevron', top: '#D21034', mid: '#FFFFFF', bottom: '#000000', tri: '#007229' },
  SE: { type: 'nordic', bg: '#006AA7', cross: '#FECC00' },
  SI: { type: 'h3', c: ['#FFFFFF', '#005DA4', '#ED1C24'], cantonEmblem: '#FFCC00' },
  SK: { type: 'h3', c: ['#FFFFFF', '#0B4EA2', '#EE1C25'], cantonEmblem: '#EE1C25' },
  TN: { type: 'disc', bg: '#E70013', disc: '#FFFFFF', innerDisc: '#E70013' },
  US: { type: 'us', bg: '#B22234', stripe: '#FFFFFF', canton: '#3C3B6E', star: '#FFFFFF' },
  UY: { type: 'uy', bg: '#FFFFFF', stripe: '#0038A8', canton: '#FFFFFF', sun: '#FCD116' },
  VN: { type: 'starField', bg: '#DA251D', star: '#FFFF00', count: 1 },
});

function getSpec(country) {
  const id = (country?.id || '').toUpperCase();
  if (FLAG_SPECS[id]) return FLAG_SPECS[id];
  const cols = country?.theme?.colors || ['#0284c7', '#ffffff', '#facc15'];
  return { type: 'h3', c: [cols[0] || '#0284c7', cols[1] || '#ffffff', cols[2] || '#facc15'] };
}

/**
 * Produces SVG primitives inside a 90x60 viewBox for the given country.
 */
function buildSvgBody(spec) {
  const parts = [];
  const rect = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
  const circle = (cx, cy, r, fill) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;

  switch (spec.type) {
    case 'v3': {
      const weights = spec.w || [1, 1, 1];
      const total = weights[0] + weights[1] + weights[2];
      let x = 0;
      for (let i = 0; i < 3; i++) {
        const w = (weights[i] / total) * 90;
        parts.push(rect(x.toFixed(2), 0, w.toFixed(2), 60, spec.c[i]));
        x += w;
      }
      if (spec.emblem) parts.push(circle(45, 30, 8, spec.emblem));
      if (spec.leftEmblem) parts.push(circle(15, 30, 7, spec.leftEmblem));
      break;
    }
    case 'h3': {
      const weights = spec.h || [1, 1, 1];
      const total = weights[0] + weights[1] + weights[2];
      let y = 0;
      for (let i = 0; i < 3; i++) {
        const h = (weights[i] / total) * 60;
        parts.push(rect(0, y.toFixed(2), 90, h.toFixed(2), spec.c[i]));
        y += h;
      }
      if (spec.emblem) parts.push(circle(45, 30, 7, spec.emblem));
      if (spec.cantonEmblem) parts.push(circle(24, 21, 7, spec.cantonEmblem));
      break;
    }
    case 'h2':
      parts.push(rect(0, 0, 90, 30, spec.c[0]), rect(0, 30, 90, 30, spec.c[1]));
      break;
    case 'nordic':
      parts.push(rect(0, 0, 90, 60, spec.bg));
      parts.push(rect(24, 0, 12, 60, spec.cross), rect(0, 24, 90, 12, spec.cross));
      if (spec.inner) {
        parts.push(rect(27, 0, 6, 60, spec.inner), rect(0, 27, 90, 6, spec.inner));
      }
      break;
    case 'disc':
      parts.push(rect(0, 0, 90, 60, spec.bg));
      parts.push(circle(45, 30, spec.r || 17, spec.disc));
      if (spec.disc2) parts.push(`<path d="M28,30 A17,17 0 0,0 62,30 Z" fill="${spec.disc2}"/>`);
      if (spec.innerDisc) parts.push(circle(48, 30, 10, spec.innerDisc));
      break;
    case 'swiss':
      parts.push(rect(0, 0, 90, 60, spec.bg));
      parts.push(rect(39, 13, 12, 34, spec.cross), rect(28, 24, 34, 12, spec.cross));
      break;
    case 'brazil':
      parts.push(rect(0, 0, 90, 60, spec.bg));
      parts.push(`<polygon points="45,8 80,30 45,52 10,30" fill="${spec.diamond}"/>`);
      parts.push(circle(45, 30, 12, spec.disc));
      break;
    case 'chevron':
      if (spec.mid) {
        parts.push(rect(0, 0, 90, 20, spec.top), rect(0, 20, 90, 20, spec.mid), rect(0, 40, 90, 20, spec.bottom));
      } else {
        parts.push(rect(0, 0, 90, 30, spec.top), rect(0, 30, 90, 30, spec.bottom));
      }
      parts.push(`<polygon points="0,0 40,30 0,60" fill="${spec.tri}"/>`);
      break;
    case 'v2emblem': {
      const weights = spec.w || [1, 1];
      const total = weights[0] + weights[1];
      const lw = (weights[0] / total) * 90;
      parts.push(rect(0, 0, lw.toFixed(2), 60, spec.left));
      parts.push(rect(lw.toFixed(2), 0, (90 - lw).toFixed(2), 60, spec.right));
      parts.push(circle(lw.toFixed(2), 30, 10, spec.emblem));
      break;
    }
    case 'union':
      parts.push(rect(0, 0, 90, 60, spec.bg));
      parts.push(`<path d="M0,0 L90,60 M90,0 L0,60" stroke="${spec.white}" stroke-width="11"/>`);
      parts.push(`<path d="M0,0 L90,60 M90,0 L0,60" stroke="${spec.red}" stroke-width="6"/>`);
      parts.push(rect(37, 0, 16, 60, spec.white), rect(0, 22, 90, 16, spec.white));
      parts.push(rect(40, 0, 10, 60, spec.red), rect(0, 25, 90, 10, spec.red));
      break;
    case 'us': {
      parts.push(rect(0, 0, 90, 60, spec.bg));
      const sh = 60 / 13;
      for (let i = 1; i < 13; i += 2) {
        parts.push(rect(0, (i * sh).toFixed(2), 90, sh.toFixed(2), spec.stripe));
      }
      parts.push(rect(0, 0, 38, (sh * 7).toFixed(2), spec.canton));
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          parts.push(circle(6 + c * 8.5, 6.5 + r * 9.5, 1.7, spec.star));
        }
      }
      break;
    }
    case 'uy': {
      parts.push(rect(0, 0, 90, 60, spec.bg));
      const sh = 60 / 9;
      for (let i = 1; i < 9; i += 2) {
        parts.push(rect(0, (i * sh).toFixed(2), 90, sh.toFixed(2), spec.stripe));
      }
      parts.push(rect(0, 0, 34, (sh * 5).toFixed(2), spec.canton));
      parts.push(circle(17, (sh * 2.5).toFixed(2), 8, spec.sun));
      break;
    }
    case 'cantonStripe':
      parts.push(rect(0, 0, 90, 30, spec.top), rect(0, 30, 90, 30, spec.bottom));
      parts.push(rect(0, 0, 30, 30, spec.canton), circle(15, 15, 6, spec.star));
      break;
    case 'cantonStars':
      parts.push(rect(0, 0, 90, 60, spec.bg));
      parts.push(rect(0, 0, 42, 30, spec.canton));
      parts.push(`<path d="M0,0 L42,30 M42,0 L0,30" stroke="${spec.cross}" stroke-width="5"/>`);
      parts.push(rect(17, 0, 8, 30, spec.cross), rect(0, 11, 42, 8, spec.cross));
      parts.push(rect(19, 0, 4, 30, spec.cross2), rect(0, 13, 42, 4, spec.cross2));
      parts.push(circle(21, 44, 4.5, spec.star), circle(64, 15, 3.2, spec.star), circle(74, 29, 3.2, spec.star), circle(65, 45, 3.2, spec.star));
      break;
    case 'starField':
      parts.push(rect(0, 0, 90, 60, spec.bg));
      if (spec.count === 1) {
        parts.push(`<polygon points="45,12 49,25 63,25 52,33 56,46 45,38 34,46 38,33 27,25 41,25" fill="${spec.star}"/>`);
      } else {
        parts.push(`<polygon points="18,10 21,18 29,18 23,23 25,31 18,26 11,31 13,23 7,18 15,18" fill="${spec.star}"/>`);
        parts.push(circle(34, 11, 2.4, spec.star), circle(38, 18, 2.4, spec.star), circle(36, 26, 2.4, spec.star), circle(30, 32, 2.4, spec.star));
      }
      break;
    case 'nepal':
      parts.push(rect(0, 0, 90, 60, '#e2e8f0'));
      parts.push(`<polygon points="14,6 68,30 34,30 74,54 14,54" fill="${spec.bg}" stroke="${spec.border}" stroke-width="4"/>`);
      parts.push(circle(30, 22, 4.5, spec.emblem), circle(32, 43, 5.5, spec.emblem));
      break;
    default:
      parts.push(rect(0, 0, 90, 60, '#0284c7'));
  }
  return parts.join('');
}

const dataUrlCache = new Map();

/**
 * Returns an inline SVG data URL for any country in world.json.
 */
export function renderFlagDataUrl(country) {
  const key = country?.id || 'DEFAULT';
  if (dataUrlCache.has(key)) return dataUrlCache.get(key);
  const spec = getSpec(country);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 60">${buildSvgBody(spec)}</svg>`;
  const url = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  dataUrlCache.set(key, url);
  return url;
}

/**
 * Paints the same crisp vector flag onto a 2D canvas (for Three.js hero banners).
 */
export function paintFlagBannerCanvas(ctx, country) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const sx = w / 90;
  const sy = h / 60;
  const spec = getSpec(country);

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  const fillR = (x, y, rw, rh, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(x * sx, y * sy, rw * sx, rh * sy);
  };
  const fillC = (cx, cy, r, col) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(cx * sx, cy * sy, r * Math.min(sx, sy), 0, Math.PI * 2);
    ctx.fill();
  };

  switch (spec.type) {
    case 'v3': {
      const weights = spec.w || [1, 1, 1];
      const total = weights[0] + weights[1] + weights[2];
      let x = 0;
      for (let i = 0; i < 3; i++) {
        const bw = (weights[i] / total) * 90;
        fillR(x, 0, bw, 60, spec.c[i]);
        x += bw;
      }
      if (spec.emblem) fillC(45, 30, 8, spec.emblem);
      if (spec.leftEmblem) fillC(15, 30, 7, spec.leftEmblem);
      break;
    }
    case 'h3': {
      const weights = spec.h || [1, 1, 1];
      const total = weights[0] + weights[1] + weights[2];
      let y = 0;
      for (let i = 0; i < 3; i++) {
        const bh = (weights[i] / total) * 60;
        fillR(0, y, 90, bh, spec.c[i]);
        y += bh;
      }
      if (spec.emblem) fillC(45, 30, 7, spec.emblem);
      if (spec.cantonEmblem) fillC(24, 21, 7, spec.cantonEmblem);
      break;
    }
    case 'h2':
      fillR(0, 0, 90, 30, spec.c[0]);
      fillR(0, 30, 90, 30, spec.c[1]);
      break;
    case 'nordic':
      fillR(0, 0, 90, 60, spec.bg);
      fillR(24, 0, 12, 60, spec.cross);
      fillR(0, 24, 90, 12, spec.cross);
      if (spec.inner) {
        fillR(27, 0, 6, 60, spec.inner);
        fillR(0, 27, 90, 6, spec.inner);
      }
      break;
    case 'disc':
      fillR(0, 0, 90, 60, spec.bg);
      fillC(45, 30, spec.r || 17, spec.disc);
      if (spec.innerDisc) fillC(48, 30, 10, spec.innerDisc);
      break;
    case 'swiss':
      fillR(0, 0, 90, 60, spec.bg);
      fillR(39, 13, 12, 34, spec.cross);
      fillR(28, 24, 34, 12, spec.cross);
      break;
    case 'brazil':
      fillR(0, 0, 90, 60, spec.bg);
      ctx.fillStyle = spec.diamond;
      ctx.beginPath();
      ctx.moveTo(45 * sx, 8 * sy);
      ctx.lineTo(80 * sx, 30 * sy);
      ctx.lineTo(45 * sx, 52 * sy);
      ctx.lineTo(10 * sx, 30 * sy);
      ctx.closePath();
      ctx.fill();
      fillC(45, 30, 12, spec.disc);
      break;
    case 'chevron':
      if (spec.mid) {
        fillR(0, 0, 90, 20, spec.top);
        fillR(0, 20, 90, 20, spec.mid);
        fillR(0, 40, 90, 20, spec.bottom);
      } else {
        fillR(0, 0, 90, 30, spec.top);
        fillR(0, 30, 90, 30, spec.bottom);
      }
      ctx.fillStyle = spec.tri;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(40 * sx, 30 * sy);
      ctx.lineTo(0, 60 * sy);
      ctx.closePath();
      ctx.fill();
      break;
    case 'v2emblem': {
      const weights = spec.w || [1, 1];
      const total = weights[0] + weights[1];
      const lw = (weights[0] / total) * 90;
      fillR(0, 0, lw, 60, spec.left);
      fillR(lw, 0, 90 - lw, 60, spec.right);
      fillC(lw, 30, 10, spec.emblem);
      break;
    }
    case 'union':
      fillR(0, 0, 90, 60, spec.bg);
      ctx.strokeStyle = spec.white;
      ctx.lineWidth = 10 * sx;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w, h);
      ctx.moveTo(w, 0); ctx.lineTo(0, h);
      ctx.stroke();
      ctx.strokeStyle = spec.red;
      ctx.lineWidth = 5 * sx;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w, h);
      ctx.moveTo(w, 0); ctx.lineTo(0, h);
      ctx.stroke();
      fillR(37, 0, 16, 60, spec.white);
      fillR(0, 22, 90, 16, spec.white);
      fillR(40, 0, 10, 60, spec.red);
      fillR(0, 25, 90, 10, spec.red);
      break;
    case 'us': {
      fillR(0, 0, 90, 60, spec.bg);
      const sh = 60 / 13;
      for (let i = 1; i < 13; i += 2) fillR(0, i * sh, 90, sh, spec.stripe);
      fillR(0, 0, 38, sh * 7, spec.canton);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) fillC(6 + c * 8.5, 6.5 + r * 9.5, 1.8, spec.star);
      }
      break;
    }
    case 'uy': {
      fillR(0, 0, 90, 60, spec.bg);
      const sh = 60 / 9;
      for (let i = 1; i < 9; i += 2) fillR(0, i * sh, 90, sh, spec.stripe);
      fillR(0, 0, 34, sh * 5, spec.canton);
      fillC(17, sh * 2.5, 8, spec.sun);
      break;
    }
    case 'cantonStripe':
      fillR(0, 0, 90, 30, spec.top);
      fillR(0, 30, 90, 30, spec.bottom);
      fillR(0, 0, 30, 30, spec.canton);
      fillC(15, 15, 6, spec.star);
      break;
    case 'cantonStars':
      fillR(0, 0, 90, 60, spec.bg);
      fillR(0, 0, 42, 30, spec.canton);
      fillR(17, 0, 8, 30, spec.cross);
      fillR(0, 11, 42, 8, spec.cross);
      fillR(19, 0, 4, 30, spec.cross2);
      fillR(0, 13, 42, 4, spec.cross2);
      fillC(21, 44, 4.5, spec.star);
      fillC(64, 15, 3.2, spec.star);
      fillC(74, 29, 3.2, spec.star);
      fillC(65, 45, 3.2, spec.star);
      break;
    case 'starField':
      fillR(0, 0, 90, 60, spec.bg);
      fillC(spec.count === 1 ? 45 : 22, 26, spec.count === 1 ? 11 : 8, spec.star);
      break;
    case 'nepal':
      fillR(0, 0, 90, 60, '#e2e8f0');
      ctx.fillStyle = spec.bg;
      ctx.beginPath();
      ctx.moveTo(14 * sx, 6 * sy);
      ctx.lineTo(68 * sx, 30 * sy);
      ctx.lineTo(34 * sx, 30 * sy);
      ctx.lineTo(74 * sx, 54 * sy);
      ctx.lineTo(14 * sx, 54 * sy);
      ctx.closePath();
      ctx.fill();
      fillC(30, 22, 4.5, spec.emblem);
      fillC(32, 43, 5.5, spec.emblem);
      break;
    default:
      fillR(0, 0, 90, 60, '#0284c7');
  }
  ctx.restore();
}
