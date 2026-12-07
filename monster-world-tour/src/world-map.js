/**
 * Recognisable 6-continent atlas for Monster World Tour.
 * Pure DOM-free polygon data + Canvas2D Earth texture painter.
 */

export const WORLD_CONTINENTS = Object.freeze([
  {
    id: 'north_america',
    name: 'North America',
    color: '#fb923c',
    stroke: '#9a3412',
    polygons: [
      // Mainland North & Central America
      [
        [-168, 65], [-162, 70], [-140, 70], [-125, 71], [-108, 69],
        [-95, 68], [-92, 60], [-82, 54], [-78, 62], [-66, 60],
        [-55, 52], [-64, 45], [-71, 41], [-76, 35], [-80, 25],
        [-83, 29], [-90, 29], [-97, 26], [-96, 19], [-89, 21],
        [-87, 16], [-83, 10], [-78, 8], [-82, 9], [-88, 14],
        [-95, 16], [-105, 20], [-110, 24], [-117, 32], [-124, 40],
        [-125, 48], [-136, 57], [-152, 60], [-164, 59],
      ],
      // Greenland
      [
        [-58, 76], [-42, 82], [-20, 81], [-18, 71], [-36, 65],
        [-45, 60], [-52, 66], [-56, 72],
      ],
      // Cuba / Greater Antilles
      [
        [-85, 22], [-79, 23], [-74, 20], [-78, 19], [-83, 21],
      ],
    ],
  },
  {
    id: 'south_america',
    name: 'South America',
    color: '#f472b6',
    stroke: '#9d174d',
    polygons: [
      [
        [-78, 9], [-72, 12], [-62, 11], [-50, 1], [-41, -3],
        [-35, -7], [-38, -16], [-41, -22], [-48, -28], [-53, -34],
        [-60, -39], [-66, -46], [-68, -54], [-74, -53], [-75, -43],
        [-72, -32], [-71, -18], [-77, -12], [-81, -5], [-79, 2],
      ],
    ],
  },
  {
    id: 'europe',
    name: 'Europe',
    color: '#a78bfa',
    stroke: '#5b21b6',
    polygons: [
      // Continental Europe with Iberia, France, Italian boot, Balkans, and Urals boundary (~57E)
      [
        [-9, 37], [-9, 43], [-2, 44], [-4, 48], [2, 51], [8, 54],
        [9, 57], [13, 55], [20, 55], [24, 58], [29, 60], [38, 66],
        [54, 68], [57, 62], [56, 52], [46, 46], [39, 46], [32, 46],
        [28, 42], [24, 38], [22, 37], [19, 41], [18, 40], [16, 38],
        [14, 38], [13, 41], [10, 44], [6, 43], [3, 42], [0, 38], [-5, 36],
      ],
      // Scandinavia (Norway, Sweden, Finland) cleanly wrapping the Baltic Sea
      [
        [5, 59], [10, 58], [13, 56], [19, 59], [21, 64], [25, 65],
        [29, 62], [31, 69], [25, 71], [16, 69], [10, 64], [5, 62],
      ],
      // Great Britain & Ireland
      [
        [-6, 50], [-2, 51], [1, 53], [-2, 58], [-6, 58], [-6, 54],
      ],
      [
        [-10, 52], [-6, 52], [-6, 55], [-10, 55],
      ],
      // Iceland
      [
        [-24, 64], [-14, 64], [-15, 66], [-23, 66],
      ],
    ],
  },
  {
    id: 'africa',
    name: 'Africa',
    color: '#22c55e',
    stroke: '#14532d',
    polygons: [
      // Mainland Africa (south of Mediterranean, west of Red Sea)
      [
        [-6, 35], [5, 36], [11, 35], [13, 32], [25, 32], [32, 31],
        [34, 26], [38, 19], [43, 12], [51, 12], [47, 4], [41, -3],
        [40, -11], [35, -20], [32, -28], [26, -34], [19, -35],
        [15, -26], [12, -16], [12, -5], [9, 4], [2, 6], [-7, 5],
        [-16, 12], [-17, 17], [-15, 25], [-9, 32],
      ],
      // Madagascar
      [
        [44, -25], [47, -25], [50, -14], [47, -14], [44, -20],
      ],
    ],
  },
  {
    id: 'asia',
    name: 'Asia',
    color: '#facc15',
    stroke: '#a16207',
    polygons: [
      // Mainland Asia (east of Urals ~60E, Turkey/Levant, Arabian Peninsula, India, SE Asia, China, Siberia)
      [
        [60, 68], [75, 72], [104, 77], [136, 72], [170, 66], [176, 65],
        [162, 58], [156, 51], [142, 53], [136, 44], [129, 39], [128, 35],
        [126, 38], [121, 39], [122, 31], [114, 22], [108, 20], [109, 12],
        [104, 2], [100, 7], [97, 16], [91, 22], [85, 19], [78, 8],
        [72, 19], [67, 24], [58, 25], [56, 22], [59, 20], [52, 15],
        [44, 13], [40, 20], [36, 28], [35, 36], [27, 37], [27, 41],
        [38, 41], [42, 44], [52, 45], [59, 52], [60, 62],
      ],
      // Japanese Archipelago (Kyushu, Honshu, Hokkaido)
      [
        [130, 31], [134, 33], [139, 35], [141, 39], [145, 44],
        [141, 45], [139, 41], [136, 37], [131, 34],
      ],
      // Borneo
      [
        [109, 0], [116, -3], [118, 5], [114, 6], [110, 2],
      ],
      // Sumatra
      [
        [95, 5], [103, 1], [105, -5], [102, -5], [96, 2],
      ],
      // Philippines
      [
        [120, 14], [122, 18], [126, 12], [125, 7], [122, 8],
      ],
    ],
  },
  {
    id: 'oceania',
    name: 'Australia',
    color: '#f87171',
    stroke: '#991b1b',
    polygons: [
      // Mainland Australia (with Gulf of Carpentaria notch and Great Australian Bight)
      [
        [114, -22], [122, -17], [130, -12], [136, -12], [137, -16],
        [141, -16], [142, -11], [146, -18], [153, -26], [150, -37],
        [142, -38], [136, -35], [130, -32], [122, -34], [115, -34], [113, -27],
      ],
      // Tasmania
      [
        [145, -41], [148, -41], [147, -43], [145, -43],
      ],
      // New Guinea
      [
        [132, -2], [142, -3], [150, -9], [144, -9], [136, -5],
      ],
      // New Zealand
      [
        [167, -46], [173, -41], [178, -38], [174, -36], [171, -41], [166, -45],
      ],
    ],
  },
]);

// Subtle inland seas painted over continental blocks for clear Mediterranean/Black/Caspian landmarks
export const INLAND_SEAS = Object.freeze([
  // Black Sea
  [
    [28, 42], [34, 41], [41, 42], [40, 45], [33, 46], [29, 45],
  ],
  // Caspian Sea
  [
    [48, 37], [53, 37], [54, 42], [52, 47], [48, 45], [49, 41],
  ],
]);

/**
 * Ray-casting point-in-polygon check in [lon, lat] space.
 */
export function pointInPolygon(lon, lat, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];

    const intersect =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Returns the continent id at [lon, lat], or null if over ocean / inland sea.
 */
export function findContinentAt(lon, lat) {
  for (const sea of INLAND_SEAS) {
    if (pointInPolygon(lon, lat, sea)) return null;
  }
  for (const cont of WORLD_CONTINENTS) {
    for (const poly of cont.polygons) {
      if (pointInPolygon(lon, lat, poly)) return cont.id;
    }
  }
  return null;
}

function tracePoly(ctx, poly, w, h) {
  ctx.beginPath();
  for (let i = 0; i < poly.length; i++) {
    const x = ((poly[i][0] + 180) / 360) * w;
    const y = ((90 - poly[i][1]) / 180) * h;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/**
 * Paints an equirectangular world atlas onto the supplied 2D canvas.
 * @param {HTMLCanvasElement} canvas
 */
export function paintEarthCanvas(canvas) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');

  // Deep crisp ocean gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#38bdf8');
  grad.addColorStop(0.5, '#0284c7');
  grad.addColorStop(1, '#1d4ed8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle lat/lon grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = Math.max(1, w / 680);
  for (let lon = -150; lon <= 150; lon += 30) {
    const x = ((lon + 180) / 360) * w;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const y = ((90 - lat) / 180) * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Distinct colour-coded continents
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1.5, w / 360);
  for (const cont of WORLD_CONTINENTS) {
    ctx.fillStyle = cont.color;
    ctx.strokeStyle = cont.stroke;
    for (const poly of cont.polygons) {
      tracePoly(ctx, poly, w, h);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Inland seas (Black Sea, Caspian Sea) painted ocean-blue so Eurasia geography reads clearly
  ctx.fillStyle = '#0284c7';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = Math.max(1, w / 600);
  for (const sea of INLAND_SEAS) {
    tracePoly(ctx, sea, w, h);
    ctx.fill();
    ctx.stroke();
  }

  // Antarctica snow shelf at South Pole (keeps North Polar ocean open around Scandinavia/Greenland)
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(0, h * 0.91, w, h * 0.09);
  ctx.fillRect(0, 0, w, h * 0.045);

  return ctx;
}
