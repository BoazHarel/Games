/**
 * Scoped Service Worker for Monster World Tour.
 *
 * Rules:
 * - Registered strictly with scope './' (monster-world-tour/ only — never '/').
 * - Precaches the core game shell (< 3 MB) and runtime-caches visited country/brand assets
 *   within the <= 14 MB offline cap.
 * - Uses versioned cache names ('mwt-shell-v1', 'mwt-assets-v1'); bump CACHE_VERSION whenever
 *   shipped files change so old 'mwt-*' caches are pruned on activate.
 * - The shell cache is a snapshot of this version. Fetch never writes a newer file into the
 *   live shell cache (no stale-while-revalidate). A new version lands only when the next
 *   worker precaches its own cache. That keeps one reload from mixing old and new files.
 * - Never touches localStorage (mwt_save_v1 stays intact across all cache updates).
 * - Never caches non-200, opaque, redirected, cross-origin, or out-of-scope responses.
 */

const CACHE_VERSION = 'v3';
const CACHE_PREFIX = 'mwt-';
const SHELL_CACHE = `${CACHE_PREFIX}shell-${CACHE_VERSION}`;
const ASSETS_CACHE = `${CACHE_PREFIX}assets-${CACHE_VERSION}`;
const ACTIVE_CACHES = new Set([SHELL_CACHE, ASSETS_CACHE]);
const MIN_FULL_ASSET_COUNT = 82; // 41 real + 41 alt logos (+ flag SVGs)

const SHELL_URLS = [
  './play.html',
  './manifest.webmanifest',
  './assets/icon-pwa.svg',
  './assets/flags/IT.svg',
  './assets/logos/real/ferrari.svg',
  './src/styles.css',
  './src/tour-styles.css',
  './src/tour-main.js',
  './src/audio-roar.js',
  './src/audio-music.js',
  './src/driving-sim.js',
  './src/flag-art.js',
  './src/flags.js',
  './src/fps-meter.js',
  './src/logo-resolver.js',
  './src/renderer-tour-3d.js',
  './src/sim.js',
  './src/spike-sim.js',
  './src/stadium-theme.js',
  './src/storage.js',
  './src/tour-counters.js',
  './src/world-cup.js',
  './src/world-loader.js',
  './src/world-map.js',
  './vendor/three.module.min.js',
  './data/world.json',
];

function isInScope(urlObj) {
  if (urlObj.origin !== self.location.origin) return false;
  const scope = self.registration && self.registration.scope ? self.registration.scope : new URL('./', self.location.href).href;
  return urlObj.href.startsWith(scope);
}

function isCacheableResponse(response) {
  // A followed redirect is still status 200 / ok / basic, with redirected set. Only a direct 200 may be stored.
  if (!response || response.redirected === true) return false;
  return Boolean(response.ok && response.status === 200 && response.type === 'basic');
}

function isRuntimeAssetPath(pathname) {
  return /\/assets\/(logos|flags)\//.test(pathname);
}

function isShellUrl(urlObj) {
  const base = self.registration && self.registration.scope ? self.registration.scope : new URL('./', self.location.href).href;
  const normalized = urlObj.origin + urlObj.pathname;
  return SHELL_URLS.some((rel) => new URL(rel, base).href === normalized);
}

async function precacheShell() {
  const cache = await caches.open(SHELL_CACHE);
  const base = self.registration && self.registration.scope ? self.registration.scope : new URL('./', self.location.href).href;
  const BATCH_SIZE = 4;
  for (let i = 0; i < SHELL_URLS.length; i += BATCH_SIZE) {
    const batch = SHELL_URLS.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (rel) => {
        const targetUrl = new URL(rel, base).href;
        const response = await fetch(new Request(targetUrl, { cache: 'reload' }));
        if (!isCacheableResponse(response)) {
          throw new Error(`Refusing to cache non-200 shell asset: ${rel} (${response ? response.status : 'no response'})`);
        }
        await cache.put(targetUrl, response);
      })
    );
  }
}

async function warmVisitedAssets(urls, { batchSize = 4, yieldMs = 0 } = {}) {
  if (!Array.isArray(urls) || urls.length === 0) return { cached: 0, total: 0 };
  const cache = await caches.open(ASSETS_CACHE);
  const base = self.registration && self.registration.scope ? self.registration.scope : new URL('./', self.location.href).href;
  const uniqueKeys = [];
  const seen = new Set();
  for (const rawUrl of urls) {
    if (typeof rawUrl !== 'string' || !rawUrl) continue;
    let parsed;
    try {
      parsed = new URL(rawUrl, base);
    } catch {
      continue;
    }
    if (!isInScope(parsed) || !isRuntimeAssetPath(parsed.pathname)) continue;
    const cacheKey = parsed.origin + parsed.pathname;
    if (!seen.has(cacheKey)) {
      seen.add(cacheKey);
      uniqueKeys.push(cacheKey);
    }
  }

  let cached = 0;
  for (let i = 0; i < uniqueKeys.length; i += batchSize) {
    const batch = uniqueKeys.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (cacheKey) => {
        const existing = await cache.match(cacheKey);
        if (existing) {
          cached += 1;
          return;
        }
        try {
          const res = await fetch(cacheKey);
          if (isCacheableResponse(res)) {
            await cache.put(cacheKey, res);
            cached += 1;
          }
        } catch {
          // Offline or transient network error — leave uncached.
        }
      })
    );
    if (yieldMs > 0 && i + batchSize < uniqueKeys.length) {
      await new Promise((resolve) => setTimeout(resolve, yieldMs));
    }
  }
  return { cached, total: uniqueKeys.length };
}

async function getOfflineReadiness() {
  const shell = await caches.open(SHELL_CACHE);
  const playUrl = new URL('./play.html', self.registration.scope).href;
  const shellReady = Boolean(await shell.match(playUrl));
  const assets = await caches.open(ASSETS_CACHE);
  const assetKeys = await assets.keys();
  const fullAssetsReady = assetKeys.length >= MIN_FULL_ASSET_COUNT;
  return {
    shellReady,
    fullAssetsReady,
    ready: shellReady && fullAssetsReady,
    assetCount: assetKeys.length,
    version: CACHE_VERSION,
    scope: self.registration.scope,
  };
}

async function broadcastReadiness() {
  const status = await getOfflineReadiness();
  if (!status.ready) return status;
  const clientList = await self.clients.matchAll({ type: 'window' });
  for (const client of clientList) {
    client.postMessage({
      type: 'MWT_OFFLINE_READY',
      ...status,
      caches: Array.from(ACTIVE_CACHES),
    });
  }
  return status;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    precacheShell().then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && !ACTIVE_CACHES.has(key))
          .map((key) => caches.delete(key))
      );
      // Claim so the first visit is controlled without an extra reload. The page reloads
      // itself when that swaps an already-controlled client onto this version, so a page
      // that started on the previous snapshot does not keep running after the swap.
      await self.clients.claim();
      const status = await getOfflineReadiness();
      const clientList = await self.clients.matchAll({ type: 'window' });
      for (const client of clientList) {
        client.postMessage({
          type: 'MWT_SW_ACTIVATED',
          ...status,
          caches: Array.from(ACTIVE_CACHES),
        });
      }
    })()
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'MWT_WARM_ALL_ASSETS') {
    event.waitUntil(
      warmVisitedAssets(data.urls, { batchSize: 1, yieldMs: 35 }).then(() => broadcastReadiness())
    );
  } else if (data.type === 'MWT_CACHE_ASSETS') {
    event.waitUntil(warmVisitedAssets(data.urls, { batchSize: 4, yieldMs: 0 }));
  } else if (data.type === 'MWT_GET_STATUS') {
    event.waitUntil(
      (async () => {
        const status = await getOfflineReadiness();
        if (event.source && typeof event.source.postMessage === 'function') {
          event.source.postMessage({
            type: 'MWT_STATUS',
            ...status,
          });
        }
      })()
    );
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (!isInScope(url)) return;

  const normalizedUrl = url.origin + url.pathname;
  const isPlayNav =
    request.mode === 'navigate' &&
    (url.pathname.endsWith('/play.html') || url.pathname.endsWith('/monster-world-tour/') || url.pathname === new URL('./', self.registration.scope).pathname);

  if (isPlayNav) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(SHELL_CACHE);
        const playKey = new URL('./play.html', self.registration.scope).href;
        const cached = await cache.match(playKey);
        if (cached) return cached;
        try {
          const networkRes = await fetch(request);
          if (isCacheableResponse(networkRes)) {
            await cache.put(playKey, networkRes.clone());
          }
          return networkRes;
        } catch {
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        }
      })()
    );
    return;
  }

  if (isShellUrl(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(SHELL_CACHE);
        const cached = await cache.match(normalizedUrl);
        // Serve the precached snapshot. Do not revalidate into this cache; a newer
        // file belongs to the next CACHE_VERSION, filled only during that install.
        if (cached) return cached;
        const networkRes = await fetch(request);
        if (isCacheableResponse(networkRes)) {
          await cache.put(normalizedUrl, networkRes.clone());
        }
        return networkRes;
      })()
    );
    return;
  }

  if (isRuntimeAssetPath(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(ASSETS_CACHE);
        const cached = await cache.match(normalizedUrl);
        if (cached) return cached;
        const networkRes = await fetch(request);
        if (isCacheableResponse(networkRes)) {
          await cache.put(normalizedUrl, networkRes.clone());
        }
        return networkRes;
      })()
    );
    return;
  }

  // All other same-scope requests (e.g., unknown/404 paths): pass through without caching.
});
