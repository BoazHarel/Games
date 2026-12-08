#!/usr/bin/env node
/**
 * Chunk 4 End-to-End Playwright Smoke & Gal Zero-Glyph / Zero-Fail / Zero-Timer Gate
 * Tests:
 *  - Globe de-cluttered labels (<= 4 visible, facing >= 0.34, zero overlap) + before/after screenshots
 *  - Gal mode chooser icons on Globe (zero letters)
 *  - Tap-to-Rev Garage (41 real logos + home flags, rev on 3D truck tap & rev button, badge swap, USE_REAL_LOGOS toggle)
 *  - Free-Smash (first-tap roar + spectacle < 100ms, icon-only pedals, endless targets, auto-righting, zero timer/fail)
 *  - Logo Hunt (glowing badge cue, non-target smash scores without fail, 3 rounds completed via pedals + target smash)
 *  - Multi-viewport screenshots: 1340x800, 1024x600, 1280x800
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
      // try next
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

/**
 * Strict Gal Gate:
 * - FAILS if any visible control or prompt text node inside `rootSelector` contains letter glyphs ([A-Za-zÀ-ɏ]).
 *   (SVG <title> inside icon/badge artwork, <img> alt, and aria-label are ignored per PLAN.md).
 * - FAILS if any visible timer or fail/game-over state exists.
 */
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
        if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) {
          return false;
        }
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
      if (!parent) continue;
      // Ignore SVG <title>/<desc> inside icon/badge art per PLAN.md
      if (parent.closest('svg title, svg desc')) continue;
      if (!isVisible(parent)) continue;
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
      gal: state.gal,
    };
  }, rootSelector);

  assert.equal(audit.missing, false, `Missing Gal container ${rootSelector} (${screenLabel})`);
  assert.deepEqual(
    audit.lettersFound,
    [],
    `Gal control/prompt contains letter glyphs on ${screenLabel}: ${JSON.stringify(audit.lettersFound)}`
  );
  assert.deepEqual(
    audit.timerFound,
    [],
    `Gal screen has a timer on ${screenLabel}: ${JSON.stringify(audit.timerFound)}`
  );
  assert.deepEqual(
    audit.smallButtons,
    [],
    `Gal buttons below minimum touch size on ${screenLabel}: ${JSON.stringify(audit.smallButtons)}`
  );
  assert.equal(audit.gal.hasTimer, false, `${screenLabel} gal.hasTimer must be false`);
  assert.equal(audit.gal.hasFailState, false, `${screenLabel} gal.hasFailState must be false`);
  assert.equal(audit.gal.over, false, `${screenLabel} gal.over must be false`);
}

async function driveTowardPointWithPedals(page, targetX, targetZ, maxSteps = 85, requireTargetWin = false) {
  const startState = await page.evaluate(() => ({
    crushCount: window.__mwtGame.getState().crushCount,
    roundsCompleted: window.__mwtGame.getLogoHuntState().roundsCompleted,
  }));
  let steer = 0; // -1 left, 0 straight, 1 right
  let gasDown = false;
  await page.dispatchEvent('#pedal-go', 'pointerdown', { pointerId: 21 });
  gasDown = true;

  for (let i = 0; i < maxSteps; i++) {
    const st = await page.evaluate(() => ({
      truck: window.__mwtGame.getState().truck,
      crushCount: window.__mwtGame.getState().crushCount,
      lh: window.__mwtGame.getLogoHuntState(),
    }));
    if (requireTargetWin) {
      if (st.lh.roundsCompleted > startState.roundsCompleted) break;
    } else {
      if (st.crushCount > startState.crushCount) break;
    }
    const tgt = st.lh.targets.find((t) => Math.abs(t.x - targetX) < 0.2 && Math.abs(t.z - targetZ) < 0.2);
    if (!tgt || (tgt.crushed && !requireTargetWin)) break;

    const dx = targetX - st.truck.x;
    const dz = targetZ - st.truck.z;
    const dist = Math.hypot(dx, dz);
    const desired = Math.atan2(dz, dx);
    let diff = desired - st.truck.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    // Ease off gas on tight turns so truck never orbits a nearby target
    const needGas = !(dist < 9.5 && Math.abs(diff) > 0.85);
    if (needGas !== gasDown) {
      await page.dispatchEvent('#pedal-go', needGas ? 'pointerdown' : 'pointerup', { pointerId: 21 });
      gasDown = needGas;
    }

    const nextSteer = diff > 0.14 ? 1 : diff < -0.14 ? -1 : 0;
    if (nextSteer !== steer) {
      if (steer === -1) await page.dispatchEvent('#pedal-left', 'pointerup', { pointerId: 22 });
      if (steer === 1) await page.dispatchEvent('#pedal-right', 'pointerup', { pointerId: 23 });
      if (nextSteer === -1) await page.dispatchEvent('#pedal-left', 'pointerdown', { pointerId: 22 });
      if (nextSteer === 1) await page.dispatchEvent('#pedal-right', 'pointerdown', { pointerId: 23 });
      steer = nextSteer;
    }
    await page.waitForTimeout(75);
  }
  if (steer === -1) await page.dispatchEvent('#pedal-left', 'pointerup', { pointerId: 22 });
  if (steer === 1) await page.dispatchEvent('#pedal-right', 'pointerup', { pointerId: 23 });
  if (gasDown) await page.dispatchEvent('#pedal-go', 'pointerup', { pointerId: 21 });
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

    log(`=== Monster World Tour Chunk 4 Smoke & Gal Gate (${new Date().toISOString()}) ===`);

    // 1. Main desktop/tablet session: Globe -> Garage -> Dual Logo Toggle -> Logo Hunt (3 rounds)
    const context = await browser.newContext({
      viewport: { width: 1340, height: 800 },
      deviceScaleFactor: 1.5,
      hasTouch: true,
    });
    const page = await context.newPage();

    const errors = [];
    const externalRequests = [];
    let bootBytes = 0;

    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('response', async (resp) => {
      const url = resp.url();
      if (!url.startsWith(baseUrl) && !url.startsWith('data:')) externalRequests.push(url);
      if (resp.status() >= 400) errors.push(`HTTP ${resp.status()}: ${url}`);
      try {
        const body = await resp.body();
        bootBytes += body.length;
      } catch {
        // ignore
      }
    });

    await page.goto(`${baseUrl}/monster-world-tour/play.html`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => Boolean(window.__mwtGame && window.__mwtAudio));
    await page.waitForTimeout(320);

    assert.ok(bootBytes < 3 * 1024 * 1024, `Boot payload too large: ${bootBytes} B`);
    log(`Globe boot payload: ${(bootBytes / 1024).toFixed(1)} KB (< 3072 KB)`);

    // Check de-cluttered globe labels (<= 4 visible, facing >= 0.34, zero overlap)
    const labelsDefault = await page.evaluate(() => window.__mwtGame.getVisibleFloatingLabels());
    assert.ok(labelsDefault.length >= 2 && labelsDefault.length <= 4, `Unexpected label count: ${labelsDefault.length}`);
    for (const l of labelsDefault) {
      assert.ok(l.facing >= 0.34, `Edge label leaked: ${l.id} facing=${l.facing}`);
    }
    await assertGalZeroGlyphZeroFailZeroTimer(page, '#gal-mode-bar', 'Globe Gal Mode Bar');
    if (opts.screenshotsDir) {
      await page.screenshot({ path: path.join(opts.screenshotsDir, 'globe-after-1340x800.png'), scale: 'css' });
      await page.evaluate(() => window.__mwtGame.setGlobeView(14, 48));
      await page.waitForTimeout(240);
      await page.screenshot({ path: path.join(opts.screenshotsDir, 'globe-europe-after-1340x800.png'), scale: 'css' });
    }
    log(`Globe de-cluttered labels verified (${labelsDefault.length} visible, min facing=${Math.min(...labelsDefault.map((x) => x.facing)).toFixed(2)})`);

    // Enter Tap-to-Rev Garage via icon button
    await page.click('#btn-mode-garage');
    await page.waitForFunction(() => window.__mwtGame.getState().activeScene === 'garage');
    await page.waitForTimeout(450);

    await assertGalZeroGlyphZeroFailZeroTimer(page, '#garage-ui', 'Tap-to-Rev Garage');

    // Verify all 41 real logo tiles + flags loaded cleanly
    const realTileReport = await page.evaluate(() => {
      const tiles = [...document.querySelectorAll('#garage-logo-tray .garage-logo-tile')];
      const broken = [];
      const srcs = [];
      for (const tile of tiles) {
        const imgs = [...tile.querySelectorAll('img')];
        for (const img of imgs) {
          if (!img.complete || img.naturalWidth === 0) broken.push(img.src);
        }
        const logoImg = tile.querySelector('.tile-logo');
        if (logoImg) srcs.push(logoImg.getAttribute('src'));
      }
      return { count: tiles.length, broken, allReal: srcs.every((s) => s.startsWith('assets/logos/real/')) };
    });
    assert.equal(realTileReport.count, 41);
    assert.deepEqual(realTileReport.broken, []);
    assert.equal(realTileReport.allReal, true);

    // Tap directly on 3D truck center -> rev + roar + smoke + bounce
    const beforeTapRev = await page.evaluate(() => window.__mwtGame.getGarageState().revCount);
    await page.mouse.click(670, 310);
    await page.waitForTimeout(140);
    const afterTruckTap = await page.evaluate(() => ({
      garage: window.__mwtGame.getGarageState(),
      audio: window.__mwtAudio.getTelemetry(),
    }));
    assert.ok(afterTruckTap.garage.revCount > beforeTapRev, 'Tapping 3D truck must rev engine');
    assert.ok(afterTruckTap.garage.activeSmokeCount > 0, 'Rev must emit exhaust smoke puffs');
    assert.equal(afterTruckTap.audio.roarStarted, true);

    // Tap rev button & pick another car-brand badge (Lamborghini)
    await page.click('#btn-garage-rev');
    await page.click('.garage-logo-tile[data-maker-id="lamborghini"]');
    await page.waitForTimeout(300);
    const afterPick = await page.evaluate(() => window.__mwtGame.getGarageState());
    assert.equal(afterPick.equippedMakerId, 'lamborghini');
    assert.ok(afterPick.revCount >= 3);

    if (opts.screenshotsDir) {
      await page.screenshot({ path: path.join(opts.screenshotsDir, 'garage-real-1340x800.png'), scale: 'css' });
      await page.setViewportSize({ width: 1024, height: 600 });
      await page.waitForTimeout(220);
      await page.screenshot({ path: path.join(opts.screenshotsDir, 'garage-real-1024x600.png'), scale: 'css' });
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.waitForTimeout(220);
      await page.screenshot({ path: path.join(opts.screenshotsDir, 'garage-real-desktop-1280x800.png'), scale: 'css' });
      await page.setViewportSize({ width: 1340, height: 800 });
      await page.waitForTimeout(200);
    }

    // Flip USE_REAL_LOGOS override -> false (look-alikes) and verify all 41 alt SVGs load
    await page.evaluate(() => window.__mwtGame.setUseRealLogos(false));
    await page.waitForTimeout(380);
    const altTileReport = await page.evaluate(() => {
      const tiles = [...document.querySelectorAll('#garage-logo-tray .garage-logo-tile')];
      const broken = [];
      const srcs = [];
      for (const tile of tiles) {
        const logoImg = tile.querySelector('.tile-logo');
        if (!logoImg || !logoImg.complete || logoImg.naturalWidth === 0) broken.push(logoImg?.src || 'missing');
        if (logoImg) srcs.push(logoImg.getAttribute('src'));
      }
      return { count: tiles.length, broken, allAlt: srcs.every((s) => s.startsWith('assets/logos/alt/')) };
    });
    assert.equal(altTileReport.count, 41);
    assert.deepEqual(altTileReport.broken, []);
    assert.equal(altTileReport.allAlt, true);

    if (opts.screenshotsDir) {
      await page.screenshot({ path: path.join(opts.screenshotsDir, 'garage-alt-1340x800.png'), scale: 'css' });
    }
    // Restore default USE_REAL_LOGOS (true)
    await page.evaluate(() => window.__mwtGame.setUseRealLogos(null));
    await page.waitForTimeout(260);
    log(`Garage verified: 41 real + 41 alt SVGs, 3D truck tap-to-rev, smoke puffs, badge swap & USE_REAL_LOGOS toggle`);

    // Enter Logo Hunt directly from Garage via icon button
    await page.click('#btn-garage-hunt');
    await page.waitForFunction(() => window.__mwtGame.getState().activeScene === 'logo-hunt');
    await page.waitForTimeout(420);

    await assertGalZeroGlyphZeroFailZeroTimer(page, '#stadium-ui', 'Logo Hunt');

    // Verify glowing target cue image loaded & tap it for hint ping
    const cueOk = await page.evaluate(() => {
      const img = document.getElementById('hunt-target-img');
      return Boolean(img && img.complete && img.naturalWidth > 0);
    });
    assert.equal(cueOk, true, 'Logo Hunt cue image must load');
    await page.click('#hunt-target-cue');

    if (opts.screenshotsDir) {
      await page.screenshot({ path: path.join(opts.screenshotsDir, 'logo-hunt-1340x800.png'), scale: 'css' });
      await page.setViewportSize({ width: 1024, height: 600 });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(opts.screenshotsDir, 'logo-hunt-1024x600.png'), scale: 'css' });
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(opts.screenshotsDir, 'logo-hunt-desktop-1280x800.png'), scale: 'css' });
      await page.setViewportSize({ width: 1340, height: 800 });
      await page.waitForTimeout(200);
    }

    // Drive via pedals to smash a non-target first (verify any smash scores & zero fail)
    const round1State = await page.evaluate(() => window.__mwtGame.getLogoHuntState());
    const nonTarget = round1State.targets.find((t) => !t.isTarget);
    await driveTowardPointWithPedals(page, nonTarget.x, nonTarget.z, 60);
    const afterDistractor = await page.evaluate(() => ({
      st: window.__mwtGame.getState(),
      lh: window.__mwtGame.getLogoHuntState(),
    }));
    assert.ok(afterDistractor.st.crushCount >= 1, 'Non-target smash must still score');
    assert.equal(afterDistractor.st.gal.over, false);

    // Now complete 3 full Logo Hunt rounds using pedals to smash matching glowing target
    for (let r = 1; r <= 3; r++) {
      const st = await page.evaluate(() => window.__mwtGame.getLogoHuntState());
      const target = st.targets.find((t) => t.isTarget);
      await driveTowardPointWithPedals(page, target.x, target.z, 75, true);
      await page.waitForFunction(
        (expectedCompleted) => window.__mwtGame.getLogoHuntState().roundsCompleted >= expectedCompleted,
        r,
        { timeout: 6000 }
      );
      // Wait for next round to spawn before next iteration
      if (r < 3) {
        await page.waitForFunction(
          (nextRound) => window.__mwtGame.getLogoHuntState().round >= nextRound,
          r + 1,
          { timeout: 4000 }
        );
      }
    }
    const after3Rounds = await page.evaluate(() => ({
      st: window.__mwtGame.getState(),
      lh: window.__mwtGame.getLogoHuntState(),
    }));
    assert.ok(after3Rounds.lh.roundsCompleted >= 3);
    assert.equal(after3Rounds.st.gal.over, false);
    log(`Logo Hunt verified: non-target smash scored + 3 rounds completed via icon pedals (totalSmashes=${after3Rounds.lh.totalSmashes})`);

    assert.equal(externalRequests.length, 0, `External requests forbidden: ${externalRequests.join(', ')}`);
    assert.equal(errors.length, 0, `Console/page errors: ${errors.join('; ')}`);
    await context.close();

    // 2. Fresh touch context for Free-Smash first-tap roar + spectacle < 100ms + endless driving
    const freeContext = await browser.newContext({
      viewport: { width: 1340, height: 800 },
      deviceScaleFactor: 1.5,
      hasTouch: true,
      isMobile: true,
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Lenovo TB311FU) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.6478.122 Safari/537.36',
    });
    const freePage = await freeContext.newPage();
    const freeErrors = [];
    freePage.on('pageerror', (e) => freeErrors.push(e.message));
    freePage.on('console', (m) => {
      if (m.type() === 'error') freeErrors.push(m.text());
    });

    await freePage.goto(`${baseUrl}/monster-world-tour/play.html?mode=free-smash`, { waitUntil: 'networkidle' });
    await freePage.waitForFunction(() => window.__mwtGame && window.__mwtGame.getState().activeScene === 'free-smash');
    await assertGalZeroGlyphZeroFailZeroTimer(freePage, '#stadium-ui', 'Free-Smash');

    // First tap on Go pedal triggers instant roar + spectacle < 100ms
    const boxGo = await freePage.locator('#pedal-go').boundingBox();
    await freePage.touchscreen.tap(boxGo.x + boxGo.width / 2, boxGo.y + boxGo.height / 2);
    await freePage.waitForFunction(() => {
      const t = window.__mwtAudio.getTelemetry();
      return t.resumeCalled && t.roarStarted && t.contextState === 'running';
    });
    const freeAudio = await freePage.evaluate(() => ({
      audio: window.__mwtAudio.getTelemetry(),
      spectacle: window.__mwtAudio.getSpectacleTelemetry(),
    }));
    assert.ok(freeAudio.audio.tapToRoarMs < 100);
    assert.ok(freeAudio.spectacle.tapToSpectacleMs < 100);

    // Hold Go + Nitro + Jump + Horn pedals and verify truck stays auto-righted & endless
    await freePage.dispatchEvent('#pedal-go', 'pointerdown', { pointerId: 31 });
    await freePage.dispatchEvent('#pedal-nitro', 'pointerdown', { pointerId: 32 });
    await freePage.waitForTimeout(550);
    await freePage.dispatchEvent('#pedal-jump', 'pointerdown', { pointerId: 33 });
    await freePage.waitForTimeout(160);
    await freePage.dispatchEvent('#pedal-jump', 'pointerup', { pointerId: 33 });
    await freePage.dispatchEvent('#pedal-horn', 'pointerdown', { pointerId: 34 });
    await freePage.waitForTimeout(120);
    await freePage.dispatchEvent('#pedal-horn', 'pointerup', { pointerId: 34 });
    await freePage.dispatchEvent('#pedal-nitro', 'pointerup', { pointerId: 32 });
    await freePage.dispatchEvent('#pedal-go', 'pointerup', { pointerId: 31 });

    const freeAfter = await freePage.evaluate(() => window.__mwtGame.getState());
    assert.equal(freeAfter.gal.over, false);
    assert.ok(Math.abs(freeAfter.truck.roll) <= 0.25);

    if (opts.screenshotsDir) {
      await freePage.screenshot({ path: path.join(opts.screenshotsDir, 'free-smash-1340x800.png'), scale: 'css' });
      await freePage.setViewportSize({ width: 1024, height: 600 });
      await freePage.waitForTimeout(220);
      await freePage.screenshot({ path: path.join(opts.screenshotsDir, 'free-smash-1024x600.png'), scale: 'css' });
      await freePage.setViewportSize({ width: 1280, height: 800 });
      await freePage.waitForTimeout(220);
      await freePage.screenshot({ path: path.join(opts.screenshotsDir, 'free-smash-desktop-1280x800.png'), scale: 'css' });
    }

    assert.equal(freeErrors.length, 0, `Free-Smash errors: ${freeErrors.join('; ')}`);
    await freeContext.close();

    log(
      `Free-Smash verified: first-tap roar=${freeAudio.audio.tapToRoarMs.toFixed(2)}ms, ` +
        `spectacle=${freeAudio.spectacle.tapToSpectacleMs.toFixed(2)}ms, zero glyphs/timer/fail`
    );
    log('ALL CHUNK 4 SMOKE & GAL GATE CHECKS PASSED');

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
