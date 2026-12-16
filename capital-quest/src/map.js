/**
 * Capital Quest — Offline Canvas World Map Renderer with Smart Small-Country Zoom.
 *
 * Uses the repo's bundled Natural Earth 1:110m GeoJSON
 * (../flag_guessing/random-country/world.geojson).
 * Zero external libraries or runtime CDNs.
 */

export function featuresForIso3(collection, iso3) {
  if (!collection || !Array.isArray(collection.features)) return [];
  return collection.features.filter(
    (feature) => feature.properties && feature.properties.a3 === iso3
  );
}

/**
 * Computes bounding box for a country's GeoJSON features near its capital longitude,
 * ignoring distant overseas territories or antimeridian wraps so zoom stays focused.
 */
export function computeCountryBounds(collection, country) {
  const features = featuresForIso3(collection, country.iso3);
  if (features.length === 0) {
    return {
      hasShape: false,
      minLon: country.lon,
      maxLon: country.lon,
      minLat: country.lat,
      maxLat: country.lat,
      lonSpan: 0,
      latSpan: 0,
    };
  }

  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  function visitRing(ring) {
    if (!Array.isArray(ring) || ring.length === 0) return;
    // Skip polygons whose average point is > 45 deg away from capital lon (e.g. overseas islands or dateline wrap)
    let sumLon = 0;
    let sumLat = 0;
    for (const pt of ring) {
      sumLon += pt[0];
      sumLat += pt[1];
    }
    const avgLon = sumLon / ring.length;
    const avgLat = sumLat / ring.length;
    if (Math.abs(avgLon - country.lon) > 65 || Math.abs(avgLat - country.lat) > 45) {
      return;
    }
    for (const pt of ring) {
      if (pt[0] < minLon) minLon = pt[0];
      if (pt[0] > maxLon) maxLon = pt[0];
      if (pt[1] < minLat) minLat = pt[1];
      if (pt[1] > maxLat) maxLat = pt[1];
    }
  }

  for (const feature of features) {
    const geom = feature.geometry;
    if (!geom) continue;
    const polygons =
      geom.type === 'Polygon'
        ? [geom.coordinates]
        : geom.type === 'MultiPolygon'
          ? geom.coordinates
          : [];
    for (const poly of polygons) {
      for (const ring of poly) visitRing(ring);
    }
  }

  if (!Number.isFinite(minLon)) {
    return {
      hasShape: true,
      minLon: country.lon,
      maxLon: country.lon,
      minLat: country.lat,
      maxLat: country.lat,
      lonSpan: 0,
      latSpan: 0,
    };
  }

  return {
    hasShape: true,
    minLon,
    maxLon,
    minLat,
    maxLat,
    lonSpan: Math.max(0, maxLon - minLon),
    latSpan: Math.max(0, maxLat - minLat),
  };
}

/**
 * Computes the equirectangular map viewport window { minLon, maxLon, minLat, maxLat, zoomed }.
 * Large countries display on the full world map (zoom = 1).
 * Small countries smoothly zoom to a clear regional window (2.5x - 4.2x) so the country
 * and capital pin are unmistakable, while a corner mini-world inset shows global context.
 */
export function computeMapViewport(collection, country) {
  const bounds = computeCountryBounds(collection, country);
  const isSmall = !bounds.hasShape || (bounds.lonSpan < 14 && bounds.latSpan < 11);

  if (!isSmall) {
    return {
      minLon: -180,
      maxLon: 180,
      minLat: -62,
      maxLat: 84,
      zoomed: false,
      bounds,
    };
  }

  // Regional zoom window keeping ~2:1 aspect ratio
  const centerLon = bounds.hasShape && bounds.lonSpan > 0
    ? (bounds.minLon + bounds.maxLon) * 0.5
    : country.lon;
  const centerLat = bounds.hasShape && bounds.latSpan > 0
    ? (bounds.minLat + bounds.maxLat) * 0.5
    : country.lat;

  const targetLonSpan = Math.max(38, Math.min(96, Math.max(bounds.lonSpan * 6.5, bounds.latSpan * 10)));
  const targetLatSpan = targetLonSpan * 0.48;

  let minLon = centerLon - targetLonSpan / 2;
  let maxLon = centerLon + targetLonSpan / 2;
  if (minLon < -180) {
    maxLon += -180 - minLon;
    minLon = -180;
  }
  if (maxLon > 180) {
    minLon -= maxLon - 180;
    maxLon = 180;
  }

  let minLat = centerLat - targetLatSpan / 2;
  let maxLat = centerLat + targetLatSpan / 2;
  if (minLat < -65) {
    maxLat += -65 - minLat;
    minLat = -65;
  }
  if (maxLat > 84) {
    minLat -= maxLat - 84;
    maxLat = 84;
  }

  return {
    minLon: Math.max(-180, minLon),
    maxLon: Math.min(180, maxLon),
    minLat: Math.max(-65, minLat),
    maxLat: Math.min(84, maxLat),
    zoomed: true,
    bounds,
  };
}

export function projectPoint(lon, lat, width, height, view) {
  const x = ((Number(lon) - view.minLon) / (view.maxLon - view.minLon)) * width;
  const y = ((view.maxLat - Number(lat)) / (view.maxLat - view.minLat)) * height;
  return { x, y };
}

function addRing(ctx, ring, width, height, view) {
  if (!ring || ring.length < 2) return;
  let started = false;
  for (let i = 0; i < ring.length; i += 1) {
    const pt = ring[i];
    if (i > 0 && Math.abs(pt[0] - ring[i - 1][0]) > 180) {
      if (started) ctx.closePath();
      started = false;
    }
    const p = projectPoint(pt[0], pt[1], width, height, view);
    if (!started) {
      ctx.moveTo(p.x, p.y);
      started = true;
    } else {
      ctx.lineTo(p.x, p.y);
    }
  }
  if (started) ctx.closePath();
}

function addGeometry(ctx, geometry, width, height, view) {
  if (!geometry) return;
  const polygons =
    geometry.type === 'Polygon'
      ? [geometry.coordinates]
      : geometry.type === 'MultiPolygon'
        ? geometry.coordinates
        : [];
  for (const polygon of polygons) {
    for (const ring of polygon) addRing(ctx, ring, width, height, view);
  }
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawMiniInset(ctx, width, height, collection, country, view) {
  const insetW = Math.round(Math.max(88, Math.min(136, width * 0.24)));
  const insetH = Math.round(insetW * 0.5);
  const pad = Math.round(Math.max(8, width * 0.018));
  const ix = pad;
  const iy = height - insetH - pad;

  const fullView = { minLon: -180, maxLon: 180, minLat: -62, maxLat: 84 };

  ctx.save();
  drawRoundedRect(ctx, ix - 3, iy - 3, insetW + 6, insetH + 6, 8);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fill();

  drawRoundedRect(ctx, ix, iy, insetW, insetH, 6);
  ctx.clip();

  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(ix, iy, insetW, insetH);

  ctx.save();
  ctx.translate(ix, iy);
  ctx.beginPath();
  for (const feature of collection.features) {
    addGeometry(ctx, feature.geometry, insetW, insetH, fullView);
  }
  ctx.fillStyle = '#86efac';
  ctx.fill('evenodd');

  // Zoomed viewport rectangle on the mini world
  const tl = projectPoint(view.minLon, view.maxLat, insetW, insetH, fullView);
  const br = projectPoint(view.maxLon, view.minLat, insetW, insetH, fullView);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
  ctx.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);

  // Pin dot in mini inset
  const dot = projectPoint(country.lon, country.lat, insetW, insetH, fullView);
  ctx.beginPath();
  ctx.arc(dot.x, dot.y, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = '#ef4444';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

/**
 * Draws the highlighted country + capital pin on a Canvas 2D context.
 */
export function drawCapitalMap(ctx, width, height, collection, country) {
  const view = computeMapViewport(collection, country);
  ctx.clearRect(0, 0, width, height);

  // 1. Ocean gradient
  const ocean = ctx.createLinearGradient(0, 0, 0, height);
  ocean.addColorStop(0, '#7dd3fc');
  ocean.addColorStop(0.55, '#38bdf8');
  ocean.addColorStop(1, '#0284c7');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, width, height);

  // 2. Subtle atlas graticule
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1;
  const step = view.zoomed ? 15 : 30;
  for (let lon = -180; lon <= 180; lon += step) {
    if (lon < view.minLon || lon > view.maxLon) continue;
    const p1 = projectPoint(lon, view.maxLat, width, height, view);
    ctx.beginPath();
    ctx.moveTo(p1.x, 0);
    ctx.lineTo(p1.x, height);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 80; lat += step) {
    if (lat < view.minLat || lat > view.maxLat) continue;
    const p1 = projectPoint(view.minLon, lat, width, height, view);
    ctx.beginPath();
    ctx.moveTo(0, p1.y);
    ctx.lineTo(width, p1.y);
    ctx.stroke();
  }
  ctx.restore();

  // 3. All landmasses
  if (collection && Array.isArray(collection.features)) {
    ctx.beginPath();
    for (const feature of collection.features) {
      addGeometry(ctx, feature.geometry, width, height, view);
    }
    ctx.fillStyle = '#86efac';
    ctx.fill('evenodd');
    ctx.lineWidth = view.zoomed ? 1.1 : 0.75;
    ctx.strokeStyle = '#15803d';
    ctx.stroke();

    // 4. Highlighted country
    const highlighted = featuresForIso3(collection, country.iso3);
    if (highlighted.length > 0) {
      ctx.beginPath();
      for (const feature of highlighted) {
        addGeometry(ctx, feature.geometry, width, height, view);
      }
      ctx.fillStyle = '#facc15';
      ctx.fill('evenodd');
      ctx.lineWidth = Math.max(2, width / 260);
      ctx.strokeStyle = '#ea580c';
      ctx.stroke();
    }
  }

  // 5. Capital marker halo + star pin
  const pin = projectPoint(country.lon, country.lat, width, height, view);
  const haloR = Math.max(12, Math.min(width, height) * 0.056);
  ctx.beginPath();
  ctx.arc(pin.x, pin.y, haloR, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.stroke();

  const pinR = Math.max(6.5, Math.min(width, height) * 0.028);
  ctx.beginPath();
  ctx.arc(pin.x, pin.y, pinR, 0, Math.PI * 2);
  ctx.fillStyle = '#ef4444';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(pin.x, pin.y, pinR * 0.36, 0, Math.PI * 2);
  ctx.fillStyle = '#fef08a';
  ctx.fill();

  // 6. Crisp capital label badge near the pin (clamped inside canvas)
  const labelText = `★ ${country.capital}`;
  const fontSize = Math.round(Math.max(12, Math.min(17, width * 0.03)));
  ctx.font = `700 ${fontSize}px Fredoka, system-ui, -apple-system, sans-serif`;
  const textW = ctx.measureText(labelText).width;
  const boxW = textW + 18;
  const boxH = fontSize + 12;

  let lx = pin.x + haloR + 6;
  if (lx + boxW > width - 8) {
    lx = pin.x - haloR - 6 - boxW;
  }
  lx = Math.max(8, Math.min(width - boxW - 8, lx));

  let ly = pin.y - boxH / 2;
  if (ly < 8) ly = 8;
  if (ly + boxH > height - 8) ly = height - boxH - 8;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.32)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  drawRoundedRect(ctx, lx, ly, boxW, boxH, boxH / 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, lx, ly, boxW, boxH, boxH / 2);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelText, lx + 9, ly + boxH / 2 + 0.5);

  // 7. Mini world inset when zoomed in on a small country
  if (view.zoomed && collection && Array.isArray(collection.features)) {
    drawMiniInset(ctx, width, height, collection, country, view);
  }

  return view;
}
