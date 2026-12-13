// Equirectangular world map. No network and no D3 — the quiz modes keep their own globe.

export function projectEquirectangular(lon, lat, width, height) {
  return {
    x: ((Number(lon) + 180) / 360) * width,
    y: ((90 - Number(lat)) / 180) * height,
  };
}

export function featuresForIso3(collection, iso3) {
  if (!collection || !Array.isArray(collection.features)) return [];
  return collection.features.filter((feature) => feature.properties && feature.properties.a3 === iso3);
}

function addRing(ctx, ring, width, height) {
  if (!ring || ring.length < 2) return;
  let started = false;
  for (let i = 0; i < ring.length; i++) {
    const pt = ring[i];
    if (i > 0 && Math.abs(pt[0] - ring[i - 1][0]) > 180) {
      if (started) ctx.closePath();
      started = false;
    }
    const p = projectEquirectangular(pt[0], pt[1], width, height);
    if (!started) {
      ctx.moveTo(p.x, p.y);
      started = true;
    } else {
      ctx.lineTo(p.x, p.y);
    }
  }
  if (started) ctx.closePath();
}

function addGeometry(ctx, geometry, width, height) {
  if (!geometry) return;
  const polygons = geometry.type === 'Polygon'
    ? [geometry.coordinates]
    : geometry.type === 'MultiPolygon'
      ? geometry.coordinates
      : [];
  for (const polygon of polygons) {
    for (const ring of polygon) addRing(ctx, ring, width, height);
  }
}

export function drawWorldMap(ctx, width, height, collection, country) {
  ctx.clearRect(0, 0, width, height);

  const ocean = ctx.createLinearGradient(0, 0, 0, height);
  ocean.addColorStop(0, '#8FDBFF');
  ocean.addColorStop(0.55, '#3FA6EC');
  ocean.addColorStop(1, '#1D63B8');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, width, height);

  ctx.beginPath();
  for (const feature of collection.features) addGeometry(ctx, feature.geometry, width, height);
  ctx.fillStyle = '#8FD56E';
  ctx.fill('evenodd');
  ctx.lineWidth = 0.7;
  ctx.strokeStyle = '#3E8E45';
  ctx.stroke();

  const highlighted = featuresForIso3(collection, country.iso3);
  if (highlighted.length) {
    ctx.beginPath();
    for (const feature of highlighted) addGeometry(ctx, feature.geometry, width, height);
    ctx.fillStyle = '#FFC93C';
    ctx.fill('evenodd');
    ctx.lineWidth = Math.max(1.6, width / 380);
    ctx.strokeStyle = '#E2570F';
    ctx.stroke();
  }

  const pin = projectEquirectangular(country.lon, country.lat, width, height);
  const halo = Math.max(28, Math.min(width, height) * 0.085);
  ctx.beginPath();
  ctx.arc(pin.x, pin.y, halo, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 107, 87, 0.38)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.stroke();

  const radius = Math.max(12, Math.min(width, height) * 0.032);
  ctx.beginPath();
  ctx.arc(pin.x, pin.y, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#FF6B57';
  ctx.fill();
  ctx.lineWidth = Math.max(2.5, radius * 0.34);
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pin.x, pin.y, radius * 0.38, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}
