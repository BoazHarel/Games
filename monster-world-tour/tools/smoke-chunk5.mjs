#!/usr/bin/env node
/**
 * Chunk 5 UI End-to-End Playwright Verification & Screenshot Capture:
 * - Kid-style save persistence across reload & brand-new browser context (crushCount, equipped badge,
 *   visited countries, passport stamps, garage revCount, sessionStorage === 0)
 * - World Cup 90s show + glowing drive-through Geo Gates (miss -> hint + Retry/Skip with zero lock/bump;
 *   correct -> stamp earned + Super Nitro)
 * - Post-show Fact Card + World Passport honest continent counts
 * - Europe pin declustering & direct canvas pin tap
 * - Gal Zero-Glyph / Zero-Timer / Zero-Fail regression across Garage, Free-Smash, Logo Hunt
 * - Screenshots at 1340x800 (tablet touch) and 1920x1080 (desktop)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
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

function startStaticServer() {
  const server = http.createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0];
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
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      res.end(data);
    });
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function driveToPoint(page, targetX, targetZ, stopPredicate, maxSteps = 95) {
  let steer = 0;
  let gasDown = false;
  await page.dispatchEvent('#pedal-go', 'pointerdown', { pointerId: 41 });
  gasDown = true;

  for (let i = 0; i < maxSteps; i++) {
    const done = await page.evaluate(stopPredicate);
    if (done) break;
    const truck = await page.evaluate(() => window.__mwtGame.getState().truck);
    const dx = targetX - truck.x;
    const dz = targetZ - truck.z;
    const dist = Math.hypot(dx, dz);
    const desired = Math.atan2(dz, dx);
    let diff = desired - truck.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const needGas = !(dist < 9.0 && Math.abs(diff) > 0.85);
    if (needGas !== gasDown) {
      await page.dispatchEvent('#pedal-go', needGas ? 'pointerdown' : 'pointerup', { pointerId: 41 });
      gasDown = needGas;
    }
    const nextSteer = diff > 0.14 ? 1 : diff < -0.14 ? -1 : 0;
    if (nextSteer !== steer) {
      if (steer === -1) await page.dispatchEvent('#pedal-left', 'pointerup', { pointerId: 42 });
      if (steer === 1) await page.dispatchEvent('#pedal-right', 'pointerup', { pointerId: 43 });
      if (nextSteer === -1) await page.dispatchEvent('#pedal-left', 'pointerdown', { pointerId: 42 });
      if (nextSteer === 1) await page.dispatchEvent('#pedal-right', 'pointerdown', { pointerId: 43 });
      steer = nextSteer;
    }
    await page.waitForTimeout(70);
  }
  if (steer === -1) await page.dispatchEvent('#pedal-left', 'pointerup', { pointerId: 42 });
  if (steer === 1) await page.dispatchEvent('#pedal-right', 'pointerup', { pointerId: 43 });
  if (gasDown) await page.dispatchEvent('#pedal-go', 'pointerup', { pointerId: 41 });
}

async function assertGalClean(page, rootSelector, label) {
  const res = await page.evaluate((sel) => {
    const root = document.querySelector(sel);
    if (!root) return { missing: true };
    const isVisible = (el) => {
      let cur = el;
      while (cur && cur.nodeType === 1) {
        const cs = getComputedStyle(cur);
        if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
        cur = cur.parentElement;
      }
      return true;
    };
    const letters = [];
    const timers = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const val = (node.nodeValue || '').trim();
      if (!val) continue;
      const p = node.parentElement;
      if (!p || p.closest('svg title, svg desc') || !isVisible(p)) continue;
      if (/[A-Za-z\u00C0-\u024F]/.test(val)) letters.push(val);
      if (/\d+\s*:\s*\d+/.test(val)) timers.push(val);
    }
    const smallBtns = [];
    for (const btn of root.querySelectorAll('button')) {
      if (!isVisible(btn)) continue;
      const r = btn.getBoundingClientRect();
      if (r.width < 48 || r.height < 48) smallBtns.push({ id: btn.id, w: r.width, h: r.height });
    }
    return { missing: false, letters, timers, smallBtns, gal: window.__mwtGame.getState().gal };
  }, rootSelector);

  assert.equal(res.missing, false, `Missing ${rootSelector}`);
  assert.deepEqual(res.letters, [], `Gal letter glyphs leaked on ${label}: ${JSON.stringify(res.letters)}`);
  assert.deepEqual(res.timers, [], `Gal timer leaked on ${label}: ${JSON.stringify(res.timers)}`);
  assert.deepEqual(res.smallBtns, [], `Gal buttons < 48px on ${label}: ${JSON.stringify(res.smallBtns)}`);
  assert.equal(res.gal.hasTimer, false);
  assert.equal(res.gal.hasFailState, false);
  assert.equal(res.gal.over, false);
}

async function captureDesktopScreenshots(browser, baseUrl, outDir) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });

  await page.goto(`${baseUrl}/monster-world-tour/play.html`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__mwtGame));
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(outDir, 'after-globe-1920x1080.png'), scale: 'css' });

  await page.click('.cont-btn[data-continent="Europe"]');
  await page.waitForTimeout(320);
  await page.screenshot({ path: path.join(outDir, 'after-globe-europe-1920x1080.png'), scale: 'css' });

  await page.click('.dock-card[data-country-id="IT"]');
  await page.waitForFunction(() => window.__mwtGame.getState().activeScene === 'stadium');
  await page.waitForTimeout(650);
  await page.screenshot({ path: path.join(outDir, 'world-cup-geogate-1920x1080.png'), scale: 'css' });

  // Drive into wrong arch for miss hint screenshot
  const wrong = await page.evaluate(() => window.__mwtGame.getWorldCupState().arches.find((a) => !a.isCorrect));
  await driveToPoint(page, wrong.x, wrong.z, () => window.__mwtGame.getWorldCupState().gateState === 'miss');
  await page.waitForSelector('#geo-miss-banner:not(.is-hidden)');
  await page.screenshot({ path: path.join(outDir, 'world-cup-miss-hint-1920x1080.png'), scale: 'css' });

  // Retry, pass flag arch, then finish show for Fact Card + Passport screenshots
  await page.click('#btn-geo-retry');
  await page.waitForTimeout(700);
  const right = await page.evaluate(() => window.__mwtGame.getWorldCupState().arches.find((a) => a.isCorrect));
  await driveToPoint(page, right.x, right.z, () => window.__mwtGame.getWorldCupState().gatesCleared >= 1);
  await page.evaluate(() => window.__mwtGame.finishWorldCupShow());
  await page.waitForSelector('#fact-card-modal:not(.is-hidden)');
  await page.waitForTimeout(220);
  await page.screenshot({ path: path.join(outDir, 'fact-card-1920x1080.png'), scale: 'css' });

  await page.click('#btn-fact-passport');
  await page.waitForSelector('#passport-modal:not(.is-hidden)');
  await page.waitForTimeout(220);
  await page.screenshot({ path: path.join(outDir, 'passport-1920x1080.png'), scale: 'css' });

  assert.deepEqual(errors, [], `Desktop screenshot run errors: ${errors.join('; ')}`);
  await ctx.close();
}

async function main() {
  const opts = parseArgs(process.argv);
  if (opts.screenshotsDir) fs.mkdirSync(opts.screenshotsDir, { recursive: true });

  const lines = [];
  const log = (msg = '') => {
    lines.push(msg);
    console.log(msg);
  };

  const { chromium } = loadPlaywright();
  const executablePath = resolveChromeExecutable();
  const { server, baseUrl } = await startStaticServer();

  let browser;
  try {
    browser = await chromium.launch({
      executablePath,
      headless: true,
      args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'],
    });

    log(`=== Monster World Tour Chunk 5 UI E2E & Persistence Verification (${new Date().toISOString()}) ===`);

    const context = await browser.newContext({
      viewport: { width: 1340, height: 800 },
      deviceScaleFactor: 1.5,
      hasTouch: true,
    });
    const page = await context.newPage();

    const errors = [];
    const externalRequests = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
    });
    page.on('response', (resp) => {
      const url = resp.url();
      if (!url.startsWith(baseUrl) && !url.startsWith('data:')) externalRequests.push(url);
      if (resp.status() >= 400) errors.push(`HTTP ${resp.status()}: ${url}`);
    });

    await page.goto(`${baseUrl}/monster-world-tour/play.html`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => Boolean(window.__mwtGame));
    await page.waitForTimeout(350);

    if (opts.screenshotsDir) {
      await page.screenshot({ path: path.join(opts.screenshotsDir, 'after-globe-1340x800.png'), scale: 'css' });
    }

    // 1. Europe pin declustering & direct canvas pin tap
    await page.click('.cont-btn[data-continent="Europe"]');
    await page.waitForTimeout(350);

    const europePins = await page.evaluate(() =>
      window.__mwtGame.getProjectedPins().filter((p) => p.continent === 'Europe' && p.visible && p.facing >= 0.34)
    );
    assert.ok(europePins.length >= 16, `Expected >=16 front-facing Europe pins, got ${europePins.length}`);
    // Verify Europe pins are centered in the viewport (not bunched at the far-left rim x < 240)
    const avgX = europePins.reduce((a, p) => a + p.x, 0) / europePins.length;
    assert.ok(avgX > 420 && avgX < 920, `Europe pins should be centered horizontally, got avgX=${avgX.toFixed(1)}`);

    if (opts.screenshotsDir) {
      await page.screenshot({ path: path.join(opts.screenshotsDir, 'after-globe-europe-1340x800.png'), scale: 'css' });
    }

    // Tap directly on Italy's projected 3D pin on the canvas (avoiding floating chips by using Italy pin coords or dock)
    const italyPin = europePins.find((p) => p.id === 'IT');
    assert.ok(italyPin, 'Italy pin must be visible on Europe globe view');
    // Dismiss any floating chip intercept by tapping directly at Italy's canvas coordinates via mouse
    await page.mouse.click(italyPin.x, italyPin.y);
    await page.waitForFunction(() => window.__mwtGame.getState().activeScene === 'stadium', { timeout: 5000 });
    const tappedCountry = await page.evaluate(() => window.__mwtGame.getState().activeCountryId);
    assert.ok(
      europePins.some((p) => p.id === tappedCountry),
      `Direct Europe pin tap must open a European stadium, got ${tappedCountry}`
    );
    log(`Europe pin tap verified: ${europePins.length} front-facing pins (avgX=${avgX.toFixed(0)}px), tapped -> ${tappedCountry}`);

    // Now enter Italy deterministically for World Cup + Geo Gate + Crush persistence test
    await page.evaluate(() => window.__mwtGame.enterCountry('IT', 42));
    await page.waitForFunction(
      () => window.__mwtGame.getState().activeCountryId === 'IT' && window.__mwtGame.getWorldCupState().active
    );
    await page.waitForTimeout(650);

    if (opts.screenshotsDir) {
      await page.screenshot({ path: path.join(opts.screenshotsDir, 'world-cup-geogate-1340x800.png'), scale: 'css' });
    }

    // 2. Kid-style crush persistence: crush a car in Italy stadium, verify counter & localStorage, RELOAD, still there!
    await driveToPoint(page, -3.2, -3.0, () => window.__mwtGame.getState().crushCount >= 1);
    const afterFirstCrush = await page.evaluate(() => ({
      domStars: document.getElementById('crush-count')?.textContent?.trim(),
      stateCrush: window.__mwtGame.getState().crushCount,
      save: window.__mwtGame.getSave(),
      rawSave: localStorage.getItem('mwt_save_v1'),
      sessionLen: sessionStorage.length,
    }));
    assert.ok(afterFirstCrush.stateCrush >= 1, 'Expected crushCount >= 1 after smashing a car');
    assert.equal(afterFirstCrush.domStars, String(afterFirstCrush.stateCrush));
    assert.equal(afterFirstCrush.save.crushCount, afterFirstCrush.stateCrush);
    assert.ok(afterFirstCrush.save.visitedCountries.includes('IT'));
    assert.equal(afterFirstCrush.sessionLen, 0, 'sessionStorage must stay empty');
    assert.ok(afterFirstCrush.rawSave && afterFirstCrush.rawSave.includes('"crushCount"'));

    // RELOAD page and confirm crushCount + visitedCountries survived!
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => Boolean(window.__mwtGame));
    const afterReload1 = await page.evaluate(() => ({
      stateCrush: window.__mwtGame.getState().crushCount,
      save: window.__mwtGame.getSave(),
      domStars: document.getElementById('crush-count')?.textContent?.trim(),
      sessionLen: sessionStorage.length,
    }));
    assert.equal(afterReload1.stateCrush, afterFirstCrush.stateCrush, 'crushCount must survive page reload');
    assert.equal(afterReload1.domStars, String(afterFirstCrush.stateCrush));
    assert.ok(afterReload1.save.visitedCountries.includes('IT'));
    assert.equal(afterReload1.sessionLen, 0);

    // Re-enter Italy and crush another car to prove monotonic seq keeps incrementing after reload!
    await page.evaluate(() => window.__mwtGame.enterCountry('IT', 42));
    await page.waitForFunction(() => window.__mwtGame.getState().activeScene === 'stadium');
    await driveToPoint(
      page,
      -3.2,
      -3.0,
      new Function(`return window.__mwtGame.getState().crushCount > ${afterFirstCrush.stateCrush}`)
    );
    const afterSecondCrush = await page.evaluate(() => window.__mwtGame.getSave().crushCount);
    assert.ok(afterSecondCrush > afterFirstCrush.stateCrush, 'Crush after reload must continue incrementing');
    log(`Kid crush persistence verified: crush=${afterFirstCrush.stateCrush} -> reload=${afterReload1.stateCrush} -> crush2=${afterSecondCrush}`);

    // 3. Kid-style Garage persistence: equip Porsche + rev -> reload -> still Porsche & revCount persisted!
    await page.click('#btn-stadium-garage');
    await page.waitForFunction(() => window.__mwtGame.getState().activeScene === 'garage');
    await assertGalClean(page, '#garage-ui', 'Garage (Chunk 5 regression)');
    await page.click('.garage-logo-tile[data-maker-id="porsche"]');
    await page.click('#btn-garage-rev');
    await page.waitForTimeout(200);
    const beforeGarageReload = await page.evaluate(() => ({
      garage: window.__mwtGame.getGarageState(),
      save: window.__mwtGame.getSave(),
      revsKey: localStorage.getItem('mwt_garage_revs_v1'),
    }));
    assert.equal(beforeGarageReload.garage.equippedMakerId, 'porsche');
    assert.equal(beforeGarageReload.save.trucks.badgeMakerId, 'porsche');
    assert.ok(beforeGarageReload.garage.revCount >= 2);
    assert.equal(beforeGarageReload.revsKey, String(beforeGarageReload.garage.revCount));

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => Boolean(window.__mwtGame));
    await page.click('#btn-mode-garage');
    await page.waitForFunction(() => window.__mwtGame.getState().activeScene === 'garage');
    const afterGarageReload = await page.evaluate(() => ({
      garage: window.__mwtGame.getGarageState(),
      domRevs: document.getElementById('garage-rev-count')?.textContent?.trim(),
      save: window.__mwtGame.getSave(),
    }));
    assert.equal(afterGarageReload.garage.equippedMakerId, 'porsche', 'Equipped badge must survive reload');
    assert.equal(afterGarageReload.garage.revCount, beforeGarageReload.garage.revCount, 'Garage rev count must survive reload');
    assert.equal(afterGarageReload.domRevs, String(beforeGarageReload.garage.revCount));
    log(`Garage persistence verified: badge=porsche, revs=${afterGarageReload.garage.revCount} survived reload`);

    // 4. World Cup Geo Gates: miss -> hint + Retry (no lock/bump) -> pass -> skip Capital -> Fact Card
    await page.evaluate(() => window.__mwtGame.enterCountry('IT', 99));
    await page.waitForFunction(() => window.__mwtGame.getState().activeScene === 'stadium');
    await page.waitForTimeout(650);

    const wcStart = await page.evaluate(() => window.__mwtGame.getWorldCupState());
    assert.equal(wcStart.active, true);
    assert.equal(wcStart.activeGate.gateId, 'IT:flag');
    assert.ok(wcStart.timeRemaining > 80 && wcStart.timeRemaining <= 90);

    // Miss Flag Gate
    const wrongFlag = wcStart.arches.find((a) => !a.isCorrect);
    await driveToPoint(page, wrongFlag.x, wrongFlag.z, () => window.__mwtGame.getWorldCupState().gateState === 'miss');
    await page.waitForSelector('#geo-miss-banner:not(.is-hidden)');
    const afterMiss = await page.evaluate(() => ({
      wc: window.__mwtGame.getWorldCupState(),
      stamps: window.__mwtGame.getSave().passportStamps,
      hintText: document.getElementById('geo-miss-hint')?.textContent?.trim(),
      retryBox: document.getElementById('btn-geo-retry')?.getBoundingClientRect(),
      skipBox: document.getElementById('btn-geo-skip')?.getBoundingClientRect(),
    }));
    assert.equal(afterMiss.wc.cupRunLocked, false, 'Miss must never lock the run');
    assert.equal(afterMiss.stamps.includes('IT:flag'), false, 'Miss must never bump passport');
    assert.ok(afterMiss.hintText.length > 8);
    assert.ok(afterMiss.retryBox.height >= 48 && afterMiss.skipBox.height >= 48);

    if (opts.screenshotsDir) {
      await page.screenshot({ path: path.join(opts.screenshotsDir, 'world-cup-miss-hint-1340x800.png'), scale: 'css' });
    }

    // Retry Flag Gate -> drive through CORRECT Flag arch
    await page.click('#btn-geo-retry');
    await page.waitForFunction(() => window.__mwtGame.getWorldCupState().gateState === 'active');
    await page.waitForTimeout(720);

    const rightFlag = await page.evaluate(() => window.__mwtGame.getWorldCupState().arches.find((a) => a.isCorrect));
    await driveToPoint(page, rightFlag.x, rightFlag.z, () => window.__mwtGame.getWorldCupState().gatesCleared >= 1);
    const afterPassFlag = await page.evaluate(() => ({
      stamps: window.__mwtGame.getSave().passportStamps,
      wc: window.__mwtGame.getWorldCupState(),
    }));
    assert.ok(afterPassFlag.stamps.includes('IT:flag'), 'Correct Flag arch must persist IT:flag stamp');

    // Wait for Capital Gate -> miss -> Skip -> verify NO capital stamp and moves to Neighbor Gate
    await page.waitForFunction(() => window.__mwtGame.getWorldCupState().activeGate?.gateId === 'IT:capital', { timeout: 4000 });
    await page.waitForTimeout(550);
    const wrongCap = await page.evaluate(() => window.__mwtGame.getWorldCupState().arches.find((a) => !a.isCorrect));
    await driveToPoint(page, wrongCap.x, wrongCap.z, () => window.__mwtGame.getWorldCupState().gateState === 'miss');
    await page.click('#btn-geo-skip');
    await page.waitForFunction(() => window.__mwtGame.getWorldCupState().activeGate?.gateId === 'IT:neighbor', { timeout: 3000 });
    const afterSkipCap = await page.evaluate(() => window.__mwtGame.getSave().passportStamps);
    assert.equal(afterSkipCap.includes('IT:capital'), false, 'Skip must not award stamp');
    log('World Cup Geo Gates verified: miss -> hint/Retry -> pass (IT:flag) -> miss/Skip (no IT:capital bump)');

    // 5. Complete 90s show -> Fact Card opens with accurate info
    await page.evaluate(() => window.__mwtGame.advanceWorldCupTime(90));
    await page.waitForSelector('#fact-card-modal:not(.is-hidden)');
    await page.waitForTimeout(200);
    const factInfo = await page.evaluate(() => ({
      title: document.getElementById('fact-country-name')?.textContent?.trim(),
      capital: document.getElementById('fact-capital')?.textContent?.trim(),
      fact: document.getElementById('fact-text')?.textContent?.trim(),
      stars: document.getElementById('fact-stat-stars')?.textContent?.trim(),
      hasFlagStamp: Boolean(document.querySelector('[data-stamp-id="IT:flag"].is-earned')),
      makersCount: document.querySelectorAll('#fact-makers-list .fact-maker-btn').length,
      cardRect: document.querySelector('#fact-card-modal .fact-card')?.getBoundingClientRect(),
    }));
    assert.equal(factInfo.title, 'Italy');
    assert.match(factInfo.capital, /Rome/);
    assert.ok(factInfo.fact.length > 15);
    assert.equal(factInfo.hasFlagStamp, true);
    assert.ok(factInfo.makersCount >= 3);
    assert.ok(factInfo.cardRect.bottom <= 800, `Fact Card cut off below 800px fold: bottom=${factInfo.cardRect.bottom}`);

    if (opts.screenshotsDir) {
      await page.screenshot({ path: path.join(opts.screenshotsDir, 'fact-card-1340x800.png'), scale: 'css' });
    }

    // 6. Open World Passport from Fact Card -> defaults to Italy's continent (Europe) with Italy stamped,
    //    then switch to All tab to confirm all 46 countries and honest deduplicated counts
    await page.click('#btn-fact-passport');
    await page.waitForSelector('#passport-modal:not(.is-hidden)');
    await page.waitForTimeout(200);
    if (opts.screenshotsDir) {
      await page.screenshot({ path: path.join(opts.screenshotsDir, 'passport-1340x800.png'), scale: 'css' });
    }
    const europeTabInfo = await page.evaluate(() => ({
      cardCount: document.querySelectorAll('#passport-grid .passport-country-card').length,
      italyVisited: Boolean(document.querySelector('#passport-grid .passport-country-card[data-country-id="IT"].is-visited')),
    }));
    assert.equal(europeTabInfo.cardCount, 22);
    assert.equal(europeTabInfo.italyVisited, true);

    await page.click('#passport-continent-tabs .passport-tab[data-continent="ALL"]');
    await page.waitForTimeout(120);
    const passportInfo = await page.evaluate(() => ({
      countriesText: document.getElementById('passport-total-countries')?.textContent?.trim(),
      stampsText: document.getElementById('passport-total-stamps')?.textContent?.trim(),
      starsText: document.getElementById('passport-total-stars')?.textContent?.trim(),
      summary: window.__mwtGame.getPassportSummary(),
      tabCount: document.querySelectorAll('#passport-continent-tabs .passport-tab').length,
      cardCount: document.querySelectorAll('#passport-grid .passport-country-card').length,
    }));
    assert.equal(passportInfo.tabCount, 7); // All + 6 continents
    assert.equal(passportInfo.cardCount, 46);
    assert.equal(passportInfo.summary.earnedStamps, 1);
    assert.equal(passportInfo.countriesText, `${passportInfo.summary.visitedCountries} / 46`);
    log(`Fact Card & Passport verified: ${passportInfo.countriesText} countries, ${passportInfo.stampsText} stamps, ${passportInfo.starsText} stars`);

    // 7. Gal Free-Smash & Logo Hunt regression check (zero letter glyphs, zero timers, zero fail)
    await page.click('#btn-passport-close');
    await page.evaluate(() => window.__mwtGame.enterFreeSmash());
    await page.waitForFunction(() => window.__mwtGame.getState().activeScene === 'free-smash');
    await assertGalClean(page, '#stadium-ui', 'Free-Smash (Chunk 5 regression)');
    await page.evaluate(() => window.__mwtGame.enterLogoHunt(13));
    await page.waitForFunction(() => window.__mwtGame.getState().activeScene === 'logo-hunt');
    await assertGalClean(page, '#stadium-ui', 'Logo Hunt (Chunk 5 regression)');
    log('Gal zero-glyph / zero-timer / zero-fail regression passed for Garage, Free-Smash & Logo Hunt');

    // 8. Brand-new browser context (cross-session persistence check with dumped storageState)
    const expectedSnapshot = await page.evaluate(() => ({
      save: window.__mwtGame.getSave(),
      revs: localStorage.getItem('mwt_garage_revs_v1'),
      sessionLen: sessionStorage.length,
    }));
    assert.equal(expectedSnapshot.sessionLen, 0);
    const storageState = await context.storageState();
    await context.close();

    const revivedCtx = await browser.newContext({
      viewport: { width: 1340, height: 800 },
      deviceScaleFactor: 1.5,
      hasTouch: true,
      storageState,
    });
    const revivedPage = await revivedCtx.newPage();
    revivedPage.on('pageerror', (e) => errors.push(`revived pageerror: ${e.message}`));
    await revivedPage.goto(`${baseUrl}/monster-world-tour/play.html`, { waitUntil: 'networkidle' });
    await revivedPage.waitForFunction(() => Boolean(window.__mwtGame));

    const revivedSnapshot = await revivedPage.evaluate(() => ({
      state: window.__mwtGame.getState(),
      garage: window.__mwtGame.getGarageState(),
      save: window.__mwtGame.getSave(),
      sessionLen: sessionStorage.length,
    }));
    assert.equal(revivedSnapshot.state.crushCount, expectedSnapshot.save.crushCount);
    assert.equal(revivedSnapshot.garage.equippedMakerId, 'porsche');
    assert.equal(String(revivedSnapshot.garage.revCount), expectedSnapshot.revs);
    assert.deepEqual(revivedSnapshot.save.passportStamps, expectedSnapshot.save.passportStamps);
    assert.deepEqual(revivedSnapshot.save.visitedCountries, expectedSnapshot.save.visitedCountries);
    assert.equal(revivedSnapshot.sessionLen, 0);
    await revivedCtx.close();
    log(`New browser context persistence verified: crush=${revivedSnapshot.state.crushCount}, badge=${revivedSnapshot.garage.equippedMakerId}, revs=${revivedSnapshot.garage.revCount}, stamps=${revivedSnapshot.save.passportStamps.join(',')}`);

    // 9. Capture 1920x1080 desktop screenshots
    if (opts.screenshotsDir) {
      await captureDesktopScreenshots(browser, baseUrl, opts.screenshotsDir);
      log('Captured 1920x1080 desktop screenshots');
    }

    assert.equal(externalRequests.length, 0, `Forbidden external requests: ${externalRequests.join(', ')}`);
    assert.equal(errors.length, 0, `Errors detected: ${errors.join('; ')}`);
    log('ALL CHUNK 5 UI E2E & PERSISTENCE CHECKS PASSED');

    if (opts.logPath) {
      fs.mkdirSync(path.dirname(opts.logPath), { recursive: true });
      fs.writeFileSync(opts.logPath, `${lines.join('\n')}\n`, 'utf8');
    }
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
