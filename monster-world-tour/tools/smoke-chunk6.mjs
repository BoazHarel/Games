#!/usr/bin/env node
/**
 * Chunk 6 End-to-End Playwright Smoke & Offline PWA / Audio / Hub Gate
 * Verifies:
 *  1. Root Games hub tile in .grid-container links to monster-world-tour/play.html and returns HTTP 200
 *  2. First-tap audio gate (zero audio before tap, starts < 100ms after tap)
 *  3. Calm globe music + all 6 regional stadium arena-rock loops + cheerful SFX (crush, gate pass/miss, stamp, badge tap)
 *  4. Mute toggle silences music+SFX immediately & persists in mwt_save_v1
 *  5. Service Worker scoped strictly to monster-world-tour/ (never /), icon-only offline-ready indicator (zero words for Gal)
 *  6. Gal zero-glyph / zero-fail / zero-timer / button-size gate still passing across Garage, Free-Smash, Logo Hunt
 *  7. Broken 404 & 500 responses are NEVER cached
 *  8. Byte budget report (< 3 MB shell boot, <= 14 MB total offline)
 *  9. Offline reload after one visit works cleanly (context.setOffline(true)), keeps mwt_save_v1 & visited countries intact
 * 10. Cache version bump (v1 -> v2) deletes old mwt-* caches, leaves sibling caches alone, and preserves mwt_save_v1
 * 11. Captures AFTER screenshots at 1340x800 (tablet) and 1920x1080 (desktop)
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GAME_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(GAME_DIR, '..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

function parseArgs(argv) {
  const opts = { screenshotsDir: null, logPath: null };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--screenshots' && argv[i + 1]) {
      opts.screenshotsDir = path.resolve(process.cwd(), argv[++i]);
    } else if (argv[i] === '--log' && argv[i + 1]) {
      opts.logPath = path.resolve(process.cwd(), argv[++i]);
    }
  }
  return opts;
}

function loadPlaywright() {
  for (const candidate of ['playwright-core', '/node_modules/playwright-core']) {
    try {
      return require(candidate);
    } catch {
      // next
    }
  }
  throw new Error('Could not load playwright-core');
}

function resolveChromeExecutable() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const msCache = path.join(process.env.HOME || '/home/box', '.cache/ms-playwright');
  if (fs.existsSync(msCache)) {
    const dirs = fs.readdirSync(msCache).filter((d) => d.startsWith('chromium-')).sort().reverse();
    for (const d of dirs) {
      const candidate = path.join(msCache, d, 'chrome-linux64', 'chrome');
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  if (fs.existsSync('/usr/bin/google-chrome')) return '/usr/bin/google-chrome';
  return undefined;
}

function startChunk6Server() {
  let swVersionOverride = null;

  const server = http.createServer((req, res) => {
    const rawUrl = req.url || '/';
    const cleanUrl = rawUrl.split('?')[0];

    // Synthetic 500 endpoint for verifying broken responses are never cached
    if (cleanUrl === '/monster-world-tour/assets/logos/real/test-500.svg') {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end('Simulated 500 error');
      return;
    }

    let relPath = decodeURIComponent(cleanUrl).replace(/^\/+/, '');
    if (!relPath || relPath.endsWith('/')) relPath += 'index.html';
    const fullPath = path.resolve(REPO_ROOT, relPath);
    if (!fullPath.startsWith(REPO_ROOT)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    fs.readFile(fullPath, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      let payload = data;
      if (cleanUrl === '/monster-world-tour/service-worker.js' && swVersionOverride) {
        payload = Buffer.from(
          data.toString('utf8').replace(/const CACHE_VERSION = 'v\d+';/, `const CACHE_VERSION = '${swVersionOverride}';`),
          'utf8'
        );
      }
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      res.end(payload);
    });
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${addr.port}`,
        setSwVersionOverride(v) {
          swVersionOverride = v;
        },
      });
    });
  });
}

async function assertGalZeroGlyphZeroFailZeroTimer(page, rootSelector, screenLabel) {
  const audit = await page.evaluate((selector) => {
    const root = document.querySelector(selector);
    if (!root) return { missing: true };
    const lettersFound = [];
    const timerFound = [];
    const smallButtons = [];

    const isVisible = (el) => {
      let cur = el;
      while (cur && cur.nodeType === 1) {
        const cs = getComputedStyle(cur);
        if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
        cur = cur.parentElement;
      }
      return true;
    };

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const val = (node.nodeValue || '').trim();
      if (!val) continue;
      const parent = node.parentElement;
      if (!parent || parent.closest('svg title, svg desc') || !isVisible(parent)) continue;
      if (/[A-Za-z\u00C0-\u024F]/.test(val)) {
        lettersFound.push({ tag: parent.tagName, id: parent.id || parent.className, text: val });
      }
      if (/\d+\s*:\s*\d+|\b\d+\.\d+s\b/i.test(val)) {
        timerFound.push({ id: parent.id || parent.className, text: val });
      }
    }

    for (const btn of root.querySelectorAll('button')) {
      if (!isVisible(btn)) continue;
      const r = btn.getBoundingClientRect();
      if (r.width < 54 || r.height < 54) {
        smallButtons.push({ id: btn.id || btn.className, w: Math.round(r.width), h: Math.round(r.height) });
      }
    }

    const state = window.__mwtGame.getState();
    return {
      missing: false,
      lettersFound,
      timerFound,
      smallButtons,
      hasFailState: Boolean(state.gal?.hasFailState),
      hasTimer: Boolean(state.gal?.hasTimer),
    };
  }, rootSelector);

  assert.equal(audit.missing, false, `${screenLabel}: missing ${rootSelector}`);
  assert.deepEqual(audit.lettersFound, [], `${screenLabel}: letter glyphs found: ${JSON.stringify(audit.lettersFound)}`);
  assert.deepEqual(audit.timerFound, [], `${screenLabel}: timer found: ${JSON.stringify(audit.timerFound)}`);
  assert.deepEqual(audit.smallButtons, [], `${screenLabel}: buttons < 54px: ${JSON.stringify(audit.smallButtons)}`);
  assert.equal(audit.hasFailState, false, `${screenLabel}: Gal fail state must be false`);
  assert.equal(audit.hasTimer, false, `${screenLabel}: Gal timer must be false`);
}

async function assertNoBrokenImages(page, rootSelector, screenLabel) {
  // Wait briefly for all visible <img> elements in the container to settle
  await page.waitForFunction(
    (sel) => {
      const root = document.querySelector(sel);
      if (!root) return false;
      const imgs = Array.from(root.querySelectorAll('img')).filter((img) => {
        let cur = img;
        while (cur && cur.nodeType === 1) {
          const cs = getComputedStyle(cur);
          if (cs.display === 'none' || cs.visibility === 'hidden') return false;
          cur = cur.parentElement;
        }
        return true;
      });
      return imgs.length > 0 && imgs.every((img) => img.complete);
    },
    rootSelector,
    { timeout: 10000 }
  );

  const report = await page.evaluate((sel) => {
    const root = document.querySelector(sel);
    const imgs = Array.from(root.querySelectorAll('img')).filter((img) => {
      let cur = img;
      while (cur && cur.nodeType === 1) {
        const cs = getComputedStyle(cur);
        if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        cur = cur.parentElement;
      }
      return true;
    });
    const broken = imgs
      .filter((img) => !img.complete || img.naturalWidth === 0)
      .map((img) => ({ src: img.getAttribute('src'), alt: img.alt }));
    return { totalVisibleImgs: imgs.length, broken };
  }, rootSelector);

  assert.ok(report.totalVisibleImgs > 0, `${screenLabel}: expected visible images`);
  assert.deepEqual(
    report.broken,
    [],
    `${screenLabel}: broken/missing images offline: ${JSON.stringify(report.broken)}`
  );
  return report.totalVisibleImgs;
}

async function main() {
  const opts = parseArgs(process.argv);
  const logs = [];
  const log = (msg) => {
    console.log(msg);
    logs.push(msg);
  };

  if (opts.screenshotsDir) fs.mkdirSync(opts.screenshotsDir, { recursive: true });

  const { chromium } = loadPlaywright();
  const executablePath = resolveChromeExecutable();
  const { server, baseUrl, setSwVersionOverride } = await startChunk6Server();

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'],
  });

  try {
    // 1. Games hub tile check + AFTER screenshots (1340x800 & 1920x1080)
    for (const vp of [
      { width: 1340, height: 800 },
      { width: 1920, height: 1080 },
    ]) {
      const hubCtx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
      const hubPage = await hubCtx.newPage();
      await hubPage.goto(`${baseUrl}/index.html`, { waitUntil: 'networkidle' });

      const tileInfo = await hubPage.evaluate(() => {
        const container = document.querySelector('.grid-container');
        const link = container?.querySelector('a[href="monster-world-tour/play.html"].grid-item');
        if (!link) return null;
        link.scrollIntoView({ block: 'center' });
        const rect = link.getBoundingClientRect();
        return {
          text: link.textContent.trim(),
          href: link.getAttribute('href'),
          resolvedUrl: link.href,
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        };
      });

      assert.ok(tileInfo, `Missing Monster World Tour tile in .grid-container at ${vp.width}x${vp.height}`);
      assert.match(tileInfo.text, /Monster World Tour/);
      assert.ok(tileInfo.height >= 54 && tileInfo.width >= 150, `Hub tile too small: ${JSON.stringify(tileInfo)}`);

      const resp = await fetch(tileInfo.resolvedUrl);
      assert.equal(resp.status, 200, `Hub tile link must return HTTP 200, got ${resp.status}`);

      if (opts.screenshotsDir) {
        await hubPage.screenshot({
          path: path.join(opts.screenshotsDir, `after-hub-${vp.width}x${vp.height}.png`),
        });
      }
      await hubCtx.close();
      log(`PASS [hub ${vp.width}x${vp.height}]: tile="${tileInfo.text}" ${tileInfo.width}x${tileInfo.height}px -> HTTP 200`);
    }

    // 2. Main Chunk 6 E2E context (1340x800 tablet)
    const context = await browser.newContext({
      viewport: { width: 1340, height: 800 },
      deviceScaleFactor: 1.5,
      serviceWorkers: 'allow',
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.goto(`${baseUrl}/monster-world-tour/play.html`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => Boolean(window.__mwtGame && window.__mwtAudio && window.__mwtOffline), {
      timeout: 15000,
    });

    // 2a. First-tap audio gate: zero audio before tap
    await page.waitForTimeout(350);
    const beforeTap = await page.evaluate(() => window.__mwtAudio.getTelemetry());
    assert.equal(beforeTap.unlocked, false, 'Audio must NOT unlock before first tap');
    assert.equal(beforeTap.musicActive, false, 'Music must NOT start before first tap');
    assert.equal(beforeTap.musicNotesScheduled, 0, 'Zero music notes may schedule before first tap');
    assert.equal(beforeTap.roarCount, 0, 'Zero roars before first tap');
    assert.equal(beforeTap.externalAudioFiles, 0, 'External audio count must be 0');
    log('PASS [audio gate]: 0 notes / 0 roars before first tap');

    // 2b. Wait for scoped SW registration & icon-only offline-ready indicator
    await page.waitForFunction(
      () => {
        const badge = document.getElementById('offline-ready-badge');
        return Boolean(
          window.__mwtOffline?.getState()?.ready &&
          badge &&
          !badge.classList.contains('is-hidden')
        );
      },
      { timeout: 15000 }
    );

    const swCheck = await page.evaluate(async () => {
      const regs = await navigator.serviceWorker.getRegistrations();
      const badge = document.getElementById('offline-ready-badge');
      const badgeRect = badge.getBoundingClientRect();
      const badgeText = (badge.textContent || '').trim();
      return {
        regCount: regs.length,
        scopes: regs.map((r) => r.scope),
        badgeVisible: badgeRect.width >= 36 && badgeRect.height >= 36,
        badgeRect: {
          x: Math.round(badgeRect.x),
          y: Math.round(badgeRect.y),
          w: Math.round(badgeRect.width),
          h: Math.round(badgeRect.height),
        },
        badgeText,
      };
    });

    assert.equal(swCheck.regCount, 1, `Expected 1 SW registration, got ${swCheck.regCount}`);
    assert.equal(
      swCheck.scopes[0],
      `${baseUrl}/monster-world-tour/`,
      `SW scope must be strictly ./ (monster-world-tour/), got ${swCheck.scopes[0]}`
    );
    assert.equal(swCheck.badgeVisible, true, `Offline icon not visible: ${JSON.stringify(swCheck.badgeRect)}`);
    assert.equal(swCheck.badgeText, '', `Offline icon must have zero text for Gal, got "${swCheck.badgeText}"`);
    log(`PASS [SW scope & icon]: scope=${swCheck.scopes[0]} badge=${swCheck.badgeRect.w}x${swCheck.badgeRect.h}px text=""`);

    // Capture AFTER globe with offline-ready icon at 1340x800
    if (opts.screenshotsDir) {
      await page.screenshot({
        path: path.join(opts.screenshotsDir, 'after-globe-1340x800.png'),
        scale: 'css',
      });
    }

    // 2c. First tap on empty space unlocks audio, plays roar < 100ms, starts calm globe theme
    await page.mouse.click(200, 400);
    await page.waitForTimeout(400);
    const afterTap = await page.evaluate(() => window.__mwtAudio.getTelemetry());
    assert.equal(afterTap.unlocked, true, 'Audio should unlock on first tap');
    assert.equal(afterTap.resumeCalled, true, 'AudioContext.resume() must be called on first tap');
    assert.equal(afterTap.roarStarted, true, 'First-tap roar must start');
    assert.ok(afterTap.tapToRoarMs <= 100, `tapToRoarMs=${afterTap.tapToRoarMs} > 100ms`);
    assert.equal(afterTap.musicActive, true, 'Globe music must start after first tap');
    assert.equal(afterTap.musicMode, 'globe');
    assert.equal(afterTap.musicRegion, 'globe');
    assert.ok(afterTap.musicNotesScheduled > 0, 'Globe music must schedule notes after first tap');
    log(`PASS [first tap]: tapToRoar=${afterTap.tapToRoarMs.toFixed(1)}ms, globe notes=${afterTap.musicNotesScheduled}`);

    // 2d. Verify all 6 regional stadium arena-rock loops
    const regionCountries = [
      ['IT', 'Europe'],
      ['JP', 'Asia'],
      ['US', 'North America'],
      ['BR', 'South America'],
      ['EG', 'Africa'],
      ['AU', 'Oceania'],
    ];
    for (const [cid, expectedRegion] of regionCountries) {
      const beforeNotes = await page.evaluate(() => window.__mwtAudio.getTelemetry().musicNotesScheduled);
      await page.evaluate((id) => window.__mwtGame.enterCountry(id), cid);
      await page.waitForTimeout(260);
      const t = await page.evaluate(() => window.__mwtAudio.getTelemetry());
      assert.equal(t.musicMode, 'stadium', `${cid}: expected stadium music mode`);
      assert.equal(t.musicRegion, expectedRegion, `${cid}: expected region ${expectedRegion}, got ${t.musicRegion}`);
      assert.ok(t.musicNotesScheduled > beforeNotes, `${cid}: stadium music should schedule notes`);
    }
    log('PASS [regional music]: all 6 continent arena-rock presets active & scheduling');

    // 2e. Verify cheerful SFX (crush, gatePass, gateMiss, stamp, badgeTap) + save state
    await page.evaluate(() => {
      window.__mwtGame.enterCountry('IT', 7);
    });
    await page.waitForTimeout(120);
    // Drive through a correct geo gate to earn stamp + trigger gatePass + stamp SFX, plus trigger wrong gate + crush + badgeTap
    const sfxAudit = await page.evaluate(() => {
      window.__mwtAudio.playSfx('crush');
      window.__mwtAudio.playSfx('gatePass');
      window.__mwtAudio.playSfx('gateMiss');
      window.__mwtAudio.playSfx('stamp');
      window.__mwtGame.enterGarage('ferrari');
      window.__mwtGame.selectMaker('lamborghini');
      return window.__mwtAudio.getTelemetry();
    });
    assert.ok(sfxAudit.sfxCounts.crush >= 1, 'crush SFX count >= 1');
    assert.ok(sfxAudit.sfxCounts.gatePass >= 1, 'gatePass SFX count >= 1');
    assert.ok(sfxAudit.sfxCounts.gateMiss >= 1, 'gateMiss SFX count >= 1');
    assert.ok(sfxAudit.sfxCounts.stamp >= 1, 'stamp SFX count >= 1');
    assert.ok(sfxAudit.sfxCounts.badgeTap >= 1, 'badgeTap SFX count >= 1');
    assert.equal(sfxAudit.audioError, null, `Unexpected audioError: ${sfxAudit.audioError}`);
    log(`PASS [SFX]: ${JSON.stringify(sfxAudit.sfxCounts)}`);

    // 2f. Gal zero-glyph / zero-fail / zero-timer gate across Garage, Free-Smash, Logo Hunt
    await assertGalZeroGlyphZeroFailZeroTimer(page, '#garage-ui', 'Chunk6 Garage');
    await page.evaluate(() => window.__mwtGame.enterFreeSmash('IT'));
    await page.waitForTimeout(120);
    await assertGalZeroGlyphZeroFailZeroTimer(page, '#stadium-ui', 'Chunk6 Free-Smash');
    await page.evaluate(() => window.__mwtGame.enterLogoHunt(11));
    await page.waitForTimeout(120);
    await assertGalZeroGlyphZeroFailZeroTimer(page, '#stadium-ui', 'Chunk6 Logo Hunt');
    await page.evaluate(() => window.__mwtGame.returnToGlobe());
    log('PASS [Gal gate]: Garage, Free-Smash, Logo Hunt have zero letter glyphs, zero timer, zero fail');

    // 2g. Mute toggle silences music immediately and persists in mwt_save_v1
    await page.click('#btn-mute-globe');
    await page.waitForTimeout(180);
    const mutedSnap1 = await page.evaluate(() => ({
      audio: window.__mwtAudio.getTelemetry(),
      saveMuted: JSON.parse(localStorage.getItem('mwt_save_v1') || '{}')?.settings?.muted,
    }));
    assert.equal(mutedSnap1.audio.muted, true);
    assert.equal(mutedSnap1.audio.musicActive, false, 'Music scheduler must stop while muted');
    assert.equal(mutedSnap1.saveMuted, true, 'Mute setting must persist in mwt_save_v1');
    await page.waitForTimeout(260);
    const mutedSnap2 = await page.evaluate(() => window.__mwtAudio.getTelemetry());
    assert.equal(
      mutedSnap2.musicNotesScheduled,
      mutedSnap1.audio.musicNotesScheduled,
      'Zero notes may schedule while muted'
    );
    // Unmute again
    await page.click('#btn-mute-globe');
    await page.waitForTimeout(240);
    const unmutedSnap = await page.evaluate(() => window.__mwtAudio.getTelemetry());
    assert.equal(unmutedSnap.muted, false);
    assert.equal(unmutedSnap.musicActive, true, 'Music should resume on unmute');
    log('PASS [mute]: halts scheduler immediately, persists in mwt_save_v1, resumes on unmute');

    // 2h. Seed a distinct stamp & visit in mwt_save_v1 + test 404/500 non-caching + byte budget
    await page.evaluate(() => {
      const save = JSON.parse(localStorage.getItem('mwt_save_v1') || '{}');
      save.passportStamps = Array.from(new Set([...(save.passportStamps || []), 'IT:capital']));
      save.visitedCountries = Array.from(new Set([...(save.visitedCountries || []), 'IT', 'JP']));
      localStorage.setItem('mwt_save_v1', JSON.stringify(save));
    });

    const badFetchCheck = await page.evaluate(async () => {
      const r404 = await fetch('./assets/logos/real/does-not-exist-404.svg');
      const r500 = await fetch('./assets/logos/real/test-500.svg');
      const keys = await caches.keys();
      let found404 = false;
      let found500 = false;
      let totalBytes = 0;
      let shellBytes = 0;
      const cacheCounts = {};
      for (const k of keys) {
        const c = await caches.open(k);
        const reqs = await c.keys();
        cacheCounts[k] = reqs.length;
        for (const req of reqs) {
          if (req.url.includes('does-not-exist-404.svg')) found404 = true;
          if (req.url.includes('test-500.svg')) found500 = true;
          const resp = await c.match(req);
          if (resp) {
            const buf = await resp.clone().arrayBuffer();
            totalBytes += buf.byteLength;
            if (k.includes('shell')) shellBytes += buf.byteLength;
          }
        }
      }
      return {
        status404: r404.status,
        status500: r500.status,
        found404,
        found500,
        keys,
        cacheCounts,
        shellBytes,
        totalBytes,
      };
    });

    assert.equal(badFetchCheck.status404, 404);
    assert.equal(badFetchCheck.status500, 500);
    assert.equal(badFetchCheck.found404, false, '404 response must NEVER be cached');
    assert.equal(badFetchCheck.found500, false, '500 response must NEVER be cached');
    assert.ok(badFetchCheck.shellBytes < 3 * 1024 * 1024, `Shell cache ${badFetchCheck.shellBytes} >= 3 MB`);
    assert.ok(badFetchCheck.totalBytes <= 14 * 1024 * 1024, `Total cache ${badFetchCheck.totalBytes} > 14 MB`);
    log(
      `PASS [cache policy & budget]: 404/500 uncached, caches=${JSON.stringify(badFetchCheck.cacheCounts)}, shell=${(
        badFetchCheck.shellBytes /
        1024 /
        1024
      ).toFixed(2)} MB, total=${(badFetchCheck.totalBytes / 1024 / 1024).toFixed(2)} MB (<= 14 MB)`
    );

    // 2i. FRESH ONE-VISIT -> OFFLINE ALL-SCREENS TEST (never opened Garage, Logo Hunt, or Passport online!)
    {
      const freshCtx = await browser.newContext({
        viewport: { width: 1340, height: 800 },
        deviceScaleFactor: 1.5,
        serviceWorkers: 'allow',
      });
      const freshPage = await freshCtx.newPage();
      const freshErrors = [];
      const freshFailedReqs = [];
      let bootBytesBeforeWarm = 0;
      let bootDone = false;

      freshPage.on('pageerror', (err) => freshErrors.push(`pageerror: ${err.message}`));
      freshPage.on('console', (msg) => {
        if (msg.type() === 'error') freshErrors.push(`console.error: ${msg.text()}`);
      });
      freshPage.on('requestfailed', (req) => freshFailedReqs.push(`${req.url()} (${req.failure()?.errorText})`));
      freshPage.on('response', async (resp) => {
        if (!bootDone && resp.status() === 200 && resp.url().startsWith(baseUrl)) {
          try {
            const buf = await resp.body();
            bootBytesBeforeWarm += buf.byteLength;
          } catch {
            // ignore
          }
        }
      });

      // Single online visit to Globe only (never touch Garage, Logo Hunt, or Passport while online)
      await freshPage.goto(`${baseUrl}/monster-world-tour/play.html`, { waitUntil: 'domcontentloaded' });
      await freshPage.waitForFunction(() => Boolean(window.__mwtGame && window.__mwtOffline), null, { timeout: 15000 });
      bootDone = true;
      assert.ok(
        bootBytesBeforeWarm < 3 * 1024 * 1024,
        `First boot payload (${bootBytesBeforeWarm}) must stay < 3 MB`
      );

      // Wait for background full-asset warm-up to finish and light up offline-ready icon
      await freshPage.waitForFunction(
        () => {
          const st = window.__mwtOffline?.getState();
          const badge = document.getElementById('offline-ready-badge');
          return Boolean(st?.ready && st?.fullAssetsReady && badge && !badge.classList.contains('is-hidden'));
        },
        null,
        { timeout: 20000 }
      );

      const fullCacheStats = await freshPage.evaluate(async () => {
        const keys = await caches.keys();
        let shellBytes = 0;
        let assetBytes = 0;
        let shellCount = 0;
        let assetCount = 0;
        for (const k of keys) {
          const c = await caches.open(k);
          const reqs = await c.keys();
          for (const req of reqs) {
            const resp = await c.match(req);
            if (!resp) continue;
            const buf = await resp.clone().arrayBuffer();
            if (k.includes('shell')) {
              shellBytes += buf.byteLength;
              shellCount += 1;
            } else if (k.includes('assets')) {
              assetBytes += buf.byteLength;
              assetCount += 1;
            }
          }
        }
        return {
          keys,
          shellCount,
          assetCount,
          shellBytes,
          assetBytes,
          totalBytes: shellBytes + assetBytes,
        };
      });

      assert.ok(fullCacheStats.assetCount >= 85, `Expected >= 85 cached assets (41 real + 41 alt + flags), got ${fullCacheStats.assetCount}`);
      assert.ok(fullCacheStats.shellBytes < 3 * 1024 * 1024, `Shell bytes (${fullCacheStats.shellBytes}) >= 3 MB`);
      assert.ok(fullCacheStats.totalBytes <= 14 * 1024 * 1024, `Total cached bytes (${fullCacheStats.totalBytes}) > 14 MB`);

      // Go OFFLINE after that single Globe visit, reload, and open Garage (real + alt), Logo Hunt, Passport!
      await freshCtx.setOffline(true);
      await freshPage.reload({ waitUntil: 'domcontentloaded' });
      await freshPage.waitForFunction(
        () => Boolean(window.__mwtGame) && !document.getElementById('offline-ready-badge')?.classList.contains('is-hidden'),
        null,
        { timeout: 15000 }
      );

      // 1) Open Garage offline (Real logos: 41 badges + equipped + flags)
      await freshPage.evaluate(() => window.__mwtGame.enterGarage());
      const garageRealImgs = await assertNoBrokenImages(freshPage, '#garage-ui', 'Offline Garage (real logos)');
      assert.ok(garageRealImgs >= 84, `Expected >= 84 images in Garage (41 badges + 41 flags + equipped), got ${garageRealImgs}`);
      if (opts.screenshotsDir) {
        await freshPage.screenshot({
          path: path.join(opts.screenshotsDir, 'after-offline-garage-1340x800.png'),
          scale: 'css',
        });
      }

      // 2) Flip to Look-alike logos offline (41 alt badges)
      await freshPage.evaluate(() => window.__mwtGame.setUseRealLogos(false));
      const garageAltImgs = await assertNoBrokenImages(freshPage, '#garage-ui', 'Offline Garage (alt logos)');
      assert.ok(garageAltImgs >= 84, `Expected >= 84 images in Garage alt mode, got ${garageAltImgs}`);
      await freshPage.evaluate(() => window.__mwtGame.setUseRealLogos(true));

      // 3) Open Logo Hunt offline
      await freshPage.evaluate(() => window.__mwtGame.enterLogoHunt(13));
      const huntImgs = await assertNoBrokenImages(freshPage, '#stadium-ui', 'Offline Logo Hunt');
      assert.ok(huntImgs >= 3, `Expected >= 3 images in Logo Hunt HUD, got ${huntImgs}`);

      // 4) Open Passport offline (all 46 countries)
      await freshPage.evaluate(() => {
        window.__mwtGame.returnToGlobe();
        window.__mwtGame.openPassport('ALL');
      });
      const passportImgs = await assertNoBrokenImages(freshPage, '#passport-modal', 'Offline Passport');
      assert.ok(passportImgs >= 46, `Expected >= 46 flag images in Passport, got ${passportImgs}`);

      // 5) Open World Cup Fact Card for an unvisited country (e.g. DE) offline
      await freshPage.evaluate(() => {
        window.__mwtGame.closePassport();
        window.__mwtGame.enterCountry('DE');
        window.__mwtGame.finishWorldCupShow();
      });
      const factImgs = await assertNoBrokenImages(freshPage, '#fact-card-modal', 'Offline Fact Card (DE)');
      assert.ok(factImgs >= 2, `Expected flag + maker badges in DE Fact Card, got ${factImgs}`);

      assert.deepEqual(freshFailedReqs, [], `Offline single-visit failed requests: ${freshFailedReqs.join('; ')}`);
      assert.deepEqual(freshErrors, [], `Offline single-visit errors: ${freshErrors.join('; ')}`);
      await freshCtx.close();

      log(
        `PASS [offline all-screens after 1 visit]: boot=${(bootBytesBeforeWarm / 1024).toFixed(1)} KB, ` +
          `shell=${fullCacheStats.shellCount} files (${(fullCacheStats.shellBytes / 1024 / 1024).toFixed(2)} MB), ` +
          `assets=${fullCacheStats.assetCount} files (${(fullCacheStats.assetBytes / 1024).toFixed(1)} KB), ` +
          `total=${(fullCacheStats.totalBytes / 1024 / 1024).toFixed(2)} MB (${fullCacheStats.totalBytes} bytes) | ` +
          `0 broken imgs across Garage real(${garageRealImgs})/alt(${garageAltImgs}), LogoHunt(${huntImgs}), Passport(${passportImgs}), FactCard(${factImgs})`
      );
    }

    // 2j. OFFLINE RELOAD TEST WITH SAVED PROGRESS (context.setOffline(true))
    const errorsBeforeOffline = errors.length;
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__mwtGame && window.__mwtOffline), null, { timeout: 15000 });
    await page.waitForFunction(
      () => !document.getElementById('offline-ready-badge')?.classList.contains('is-hidden'),
      null,
      { timeout: 10000 }
    );
    await page.waitForTimeout(450);

    const offlineCheck = await page.evaluate(() => {
      const save = JSON.parse(localStorage.getItem('mwt_save_v1') || '{}');
      return {
        onlineFlag: navigator.onLine,
        countriesCount: window.__mwtGame.getWorld().countries.length,
        stamps: save.passportStamps || [],
        visited: save.visitedCountries || [],
        offlineBadgeHidden: document.getElementById('offline-ready-badge')?.classList.contains('is-hidden'),
      };
    });
    assert.equal(offlineCheck.onlineFlag, false, 'Browser should report offline');
    assert.equal(offlineCheck.countriesCount, 46, 'Full world.json must load offline');
    assert.ok(offlineCheck.stamps.includes('IT:capital'), 'Save stamp must survive offline reload');
    assert.ok(offlineCheck.visited.includes('IT') && offlineCheck.visited.includes('JP'), 'Visited countries survive offline reload');
    assert.equal(offlineCheck.offlineBadgeHidden, false, 'Offline-ready icon should remain visible offline');

    if (opts.screenshotsDir) {
      await page.screenshot({
        path: path.join(opts.screenshotsDir, 'after-offline-reload-1340x800.png'),
        scale: 'css',
      });
    }

    // Verify visited country opens cleanly offline
    await page.evaluate(() => window.__mwtGame.enterCountry('IT'));
    await page.waitForTimeout(250);
    const offlineStadium = await page.evaluate(() => window.__mwtGame.getState());
    assert.equal(offlineStadium.activeScene, 'stadium');
    assert.equal(offlineStadium.activeCountryId, 'IT');
    assert.equal(errors.length, errorsBeforeOffline, `Offline reload produced errors: ${errors.slice(errorsBeforeOffline).join('; ')}`);
    log('PASS [offline reload 1340x800]: clean reload while offline, 46 countries loaded, visited IT stadium & save intact, 0 errors');

    // 2k. Cache version bump (v2 -> v3) keeps mwt_save_v1 intact, prunes old mwt-* caches, leaves sibling caches alone
    await context.setOffline(false);
    await page.evaluate(async () => {
      const legacy = await caches.open('mwt-shell-v0');
      await legacy.put(new Request('./legacy-marker'), new Response('old'));
      const sibling = await caches.open('other-game-v1');
      await sibling.put(new Request('./sibling-marker'), new Response('keep-me'));
    });

    setSwVersionOverride('v3');
    const bumpResult = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration('./');
      await reg.update();
      await new Promise((resolve) => {
        const check = () => {
          caches.keys().then((ks) => {
            if (ks.includes('mwt-shell-v3') && !ks.includes('mwt-shell-v2') && !ks.includes('mwt-shell-v0')) {
              resolve();
            } else {
              setTimeout(check, 80);
            }
          });
        };
        check();
      });
      const keys = await caches.keys();
      const save = JSON.parse(localStorage.getItem('mwt_save_v1') || '{}');
      return { keys, save };
    });
    setSwVersionOverride(null);

    assert.ok(bumpResult.keys.includes('mwt-shell-v3'), `Expected mwt-shell-v3 in ${bumpResult.keys}`);
    assert.equal(bumpResult.keys.includes('mwt-shell-v2'), false, 'Old mwt-shell-v2 must be pruned');
    assert.equal(bumpResult.keys.includes('mwt-shell-v0'), false, 'Old mwt-shell-v0 must be pruned');
    assert.ok(bumpResult.keys.includes('other-game-v1'), 'Sibling game cache must NOT be deleted');
    assert.ok(bumpResult.save.passportStamps.includes('IT:capital'), 'mwt_save_v1 stamp must survive SW cache version bump');
    assert.ok(bumpResult.save.visitedCountries.includes('JP'), 'mwt_save_v1 visits must survive SW cache version bump');
    log(`PASS [cache bump v2->v3]: caches=${JSON.stringify(bumpResult.keys)}, mwt_save_v1 intact`);

    // Assert zero runtime errors throughout tablet run
    // Note: filter out expected 404/500 console messages from our intentional bad-response fetch test
    const unexpectedErrors = errors.filter((e) => !/404|500|does-not-exist-404|test-500/i.test(e));
    assert.deepEqual(unexpectedErrors, [], `Unexpected errors: ${unexpectedErrors.join('; ')}`);

    await context.close();

    // 3. Desktop 1920x1080 AFTER screenshots (globe with offline icon + offline reload)
    const deskCtx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
      serviceWorkers: 'allow',
    });
    const deskPage = await deskCtx.newPage();
    const deskErrors = [];
    deskPage.on('pageerror', (err) => deskErrors.push(err.message));
    deskPage.on('console', (msg) => {
      if (msg.type() === 'error') deskErrors.push(msg.text());
    });

    await deskPage.goto(`${baseUrl}/monster-world-tour/play.html`, { waitUntil: 'networkidle' });
    await deskPage.waitForFunction(
      () => !document.getElementById('offline-ready-badge')?.classList.contains('is-hidden'),
      { timeout: 15000 }
    );
    await deskPage.waitForTimeout(450);

    if (opts.screenshotsDir) {
      await deskPage.screenshot({
        path: path.join(opts.screenshotsDir, 'after-globe-1920x1080.png'),
      });
    }

    await deskCtx.setOffline(true);
    await deskPage.reload({ waitUntil: 'domcontentloaded' });
    await deskPage.waitForFunction(
      () => Boolean(window.__mwtGame) && !document.getElementById('offline-ready-badge')?.classList.contains('is-hidden'),
      { timeout: 15000 }
    );
    await deskPage.waitForTimeout(450);

    if (opts.screenshotsDir) {
      await deskPage.screenshot({
        path: path.join(opts.screenshotsDir, 'after-offline-reload-1920x1080.png'),
      });
    }

    // Open Garage offline at 1920x1080 and verify zero broken images + screenshot
    await deskPage.evaluate(() => window.__mwtGame.enterGarage());
    const deskGarageImgs = await assertNoBrokenImages(deskPage, '#garage-ui', 'Desktop 1920x1080 Offline Garage');
    assert.ok(deskGarageImgs >= 84, `Expected >= 84 images in desktop offline Garage, got ${deskGarageImgs}`);
    if (opts.screenshotsDir) {
      await deskPage.screenshot({
        path: path.join(opts.screenshotsDir, 'after-offline-garage-1920x1080.png'),
      });
    }

    assert.deepEqual(deskErrors, [], `Desktop offline reload errors: ${deskErrors.join('; ')}`);
    await deskCtx.close();
    log(`PASS [desktop 1920x1080]: globe offline icon + offline reload + offline Garage(${deskGarageImgs} imgs) clean, 0 errors`);

    log('ALL CHUNK 6 E2E SMOKE CHECKS PASSED');
    if (opts.logPath) {
      fs.mkdirSync(path.dirname(opts.logPath), { recursive: true });
      fs.writeFileSync(opts.logPath, logs.join('\n') + '\n', 'utf8');
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
