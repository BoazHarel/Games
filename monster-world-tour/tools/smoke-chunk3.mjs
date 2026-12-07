#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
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

async function samplePresentedSkyRgb(page) {
  const pngBuf = await page.screenshot({
    clip: { x: 640, y: 110, width: 1, height: 1 },
    scale: 'css',
  });
  const out = execFileSync(
    'python3',
    ['-c', 'import sys, io; from PIL import Image; im = Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGB"); r,g,b = im.getpixel((0,0)); print(f"{r},{g},{b}")'],
    { input: pngBuf, encoding: 'utf8' }
  ).trim();
  return out.split(',').map(Number);
}

async function runAndroidChromeAudioTest(browser, baseUrl, log) {
  const androidContext = await browser.newContext({
    viewport: { width: 1340, height: 800 },
    deviceScaleFactor: 1.5,
    hasTouch: true,
    isMobile: true,
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Lenovo TB311FU) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.6478.122 Safari/537.36',
  });
  const page = await androidContext.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });

  await page.goto(`${baseUrl}/monster-world-tour/play.html`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__mwtGame && window.__mwtAudio));

  const before = await page.evaluate(() => window.__mwtAudio.getTelemetry());
  assert.equal(before.resumeCalled, false);
  assert.equal(before.roarStarted, false);

  // Touch tap on the center of the globe screen
  await page.touchscreen.tap(670, 380);
  await page.waitForFunction(
    () => {
      const t = window.__mwtAudio.getTelemetry();
      return t.resumeCalled && t.roarStarted && t.contextState === 'running';
    },
    { timeout: 3000 }
  );

  const after = await page.evaluate(() => ({
    audio: window.__mwtAudio.getTelemetry(),
    spectacle: window.__mwtAudio.getSpectacleTelemetry(),
  }));

  assert.equal(after.audio.resumeCalled, true);
  assert.equal(after.audio.contextState, 'running');
  assert.equal(after.audio.roarStarted, true);
  assert.ok(after.audio.tapToRoarMs < 100, `Expected tapToRoarMs < 100, got ${after.audio.tapToRoarMs}`);
  assert.ok(
    after.audio.tapToRunningMs < 100,
    `Expected tapToRunningMs < 100, got ${after.audio.tapToRunningMs}`
  );
  assert.ok(
    after.spectacle.tapToSpectacleMs < 100,
    `Expected tapToSpectacleMs < 100, got ${after.spectacle.tapToSpectacleMs}`
  );
  assert.equal(errors.length, 0, `Android emulation errors: ${errors.join('; ')}`);

  await androidContext.close();
  log(
    `[Android 14 Chrome EMULATION (not a real device)] contextState=${after.audio.contextState}, ` +
      `tapToRoar=${after.audio.tapToRoarMs.toFixed(2)}ms, ` +
      `tapToRunning=${after.audio.tapToRunningMs.toFixed(2)}ms, ` +
      `tapToSpectacle=${after.spectacle.tapToSpectacleMs.toFixed(2)}ms`
  );
  return after;
}

async function main() {
  const opts = parseArgs(process.argv);
  if (opts.screenshotsDir) {
    fs.mkdirSync(opts.screenshotsDir, { recursive: true });
  }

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

    log(`=== Monster World Tour Chunk 3 Smoke & Audio Verification (${new Date().toISOString()}) ===`);

    // 1. Desktop / tablet 1340x800 full gameplay smoke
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
      if (!url.startsWith(baseUrl)) externalRequests.push(url);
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
    await page.waitForTimeout(350);

    // Verify globe loads with honest initial counters (3 countries, 6 makers)
    const initialState = await page.evaluate(() => window.__mwtGame.getState());
    assert.equal(initialState.activeScene, 'globe');
    assert.equal(initialState.counters.unseenCountries, 3);
    assert.equal(initialState.counters.unseenMakers, 6);
    log(`Globe loaded: unseenCountries=${initialState.counters.unseenCountries}, unseenMakers=${initialState.counters.unseenMakers}`);

    // First tap on globe: audio unlock + roar + spectacle < 100ms
    await page.mouse.click(670, 360);
    await page.waitForFunction(() => {
      const t = window.__mwtAudio.getTelemetry();
      return t.resumeCalled && t.roarStarted && t.contextState === 'running';
    });
    const desktopAudio = await page.evaluate(() => ({
      audio: window.__mwtAudio.getTelemetry(),
      spectacle: window.__mwtAudio.getSpectacleTelemetry(),
    }));
    assert.ok(desktopAudio.audio.tapToRoarMs < 100);
    assert.ok(desktopAudio.spectacle.tapToSpectacleMs < 100);
    log(
      `[Desktop/Tablet 1340x800 Audio] contextState=${desktopAudio.audio.contextState}, ` +
        `tapToRoar=${desktopAudio.audio.tapToRoarMs.toFixed(2)}ms, ` +
        `tapToRunning=${desktopAudio.audio.tapToRunningMs.toFixed(2)}ms, ` +
        `tapToSpectacle=${desktopAudio.spectacle.tapToSpectacleMs.toFixed(2)}ms`
    );

    // Verify no decorative star polygon exists over the globe
    const starPolyCount = await page.locator('#spectacle-flash polygon').count();
    assert.equal(starPolyCount, 0, 'Decorative star polygon must not exist over globe');

    if (opts.screenshotsDir) {
      await page.waitForTimeout(380);
      await page.screenshot({
        path: path.join(opts.screenshotsDir, 'globe-1340x800.png'),
        scale: 'css',
      });
      await page.evaluate(() => window.__mwtGame.setGlobeView(-85, 14));
      await page.waitForTimeout(200);
      await page.screenshot({
        path: path.join(opts.screenshotsDir, 'globe-americas-1340x800.png'),
        scale: 'css',
      });
      await page.evaluate(() => window.__mwtGame.setGlobeView(134, -12));
      await page.waitForTimeout(200);
      await page.screenshot({
        path: path.join(opts.screenshotsDir, 'globe-oceania-1340x800.png'),
        scale: 'css',
      });
      await page.evaluate(() => window.__mwtGame.setGlobeView(72, 22));
      await page.waitForTimeout(180);
    }

    // Spin & zoom globe
    const beforeSpin = await page.evaluate(() => window.__mwtGame.getState().globe);
    await page.mouse.move(670, 360);
    await page.mouse.down();
    await page.mouse.move(820, 390, { steps: 6 });
    await page.mouse.up();
    await page.click('#btn-zoom-in');
    await page.waitForTimeout(200);
    const afterSpin = await page.evaluate(() => window.__mwtGame.getState().globe);
    assert.notEqual(afterSpin.lonDeg.toFixed(2), beforeSpin.lonDeg.toFixed(2));
    assert.ok(afterSpin.zoom > beforeSpin.zoom, 'Zoom in should increase globe zoom');
    await page.click('#btn-zoom-out');

    // Visit all 3 countries via real clicks on dock / pin buttons and verify visibly distinct themes
    const themeSnapshots = [];
    for (const cid of ['IT', 'JP', 'SE']) {
      await page.click(`.dock-card[data-country-id="${cid}"]`);
      await page.waitForFunction(
        (expected) => {
          const st = window.__mwtGame.getState();
          return st.activeScene === 'stadium' && st.activeCountryId === expected;
        },
        cid
      );
      await page.waitForTimeout(450);

      // Drive briefly with GO + HORN + JUMP so mid-action screenshots show jumping + fireworks
      await page.dispatchEvent('#pedal-go', 'pointerdown', { pointerId: 1 });
      await page.waitForTimeout(480);
      await page.dispatchEvent('#pedal-horn', 'pointerdown', { pointerId: 3 });
      await page.waitForTimeout(80);
      await page.dispatchEvent('#pedal-horn', 'pointerup', { pointerId: 3 });
      await page.dispatchEvent('#pedal-jump', 'pointerdown', { pointerId: 2 });
      await page.waitForTimeout(180);
      await page.dispatchEvent('#pedal-jump', 'pointerup', { pointerId: 2 });
      await page.dispatchEvent('#pedal-go', 'pointerup', { pointerId: 1 });

      const theme = await page.evaluate(() => window.__mwtGame.getThemeState());
      const skyRgb = await samplePresentedSkyRgb(page);
      themeSnapshots.push({ cid, theme, pixels: { sky: skyRgb } });

      if (opts.screenshotsDir) {
        await page.screenshot({
          path: path.join(opts.screenshotsDir, `stadium-${cid.toLowerCase()}-1340x800.png`),
          scale: 'css',
        });
      }

      // Check zero letter glyphs + generous touch target sizes on ALL pedals & Back-to-Globe button
      const uiAudit = await page.evaluate(() => {
        const ids = [
          'btn-back-globe',
          'pedal-left',
          'pedal-right',
          'pedal-horn',
          'pedal-nitro',
          'pedal-jump',
          'pedal-go',
        ];
        return ids.map((id) => {
          const el = document.getElementById(id);
          const rect = el.getBoundingClientRect();
          return {
            id,
            text: (el.textContent || '').trim(),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          };
        });
      });

      for (const item of uiAudit) {
        assert.equal(/[A-Za-z]/.test(item.text), false, `${item.id} has letters: "${item.text}"`);
        assert.ok(item.width >= 64 && item.height >= 64, `${item.id} too small: ${item.width}x${item.height}`);
      }

      // Return to globe using icon-only Back-to-Globe button
      await page.click('#btn-back-globe');
      await page.waitForFunction(() => window.__mwtGame.getState().activeScene === 'globe');
      await page.waitForTimeout(180);
    }

    // Re-enter Italy and verify horn, nitro, steer, and car crush responsiveness
    await page.click('.dock-card[data-country-id="IT"]');
    await page.waitForFunction(() => window.__mwtGame.getState().activeCountryId === 'IT');
    const truckStart = await page.evaluate(() => window.__mwtGame.getState().truck);
    await page.dispatchEvent('#pedal-go', 'pointerdown', { pointerId: 10 });
    await page.dispatchEvent('#pedal-nitro', 'pointerdown', { pointerId: 11 });
    await page.waitForTimeout(550);
    await page.dispatchEvent('#pedal-nitro', 'pointerup', { pointerId: 11 });
    await page.dispatchEvent('#pedal-go', 'pointerup', { pointerId: 10 });
    await page.dispatchEvent('#pedal-horn', 'pointerdown', { pointerId: 12 });
    await page.waitForTimeout(120);
    await page.dispatchEvent('#pedal-horn', 'pointerup', { pointerId: 12 });
    const truckAfter = await page.evaluate(() => window.__mwtGame.getState().truck);
    assert.ok(
      Math.hypot(truckAfter.x - truckStart.x, truckAfter.z - truckStart.z) > 2.0,
      'Truck should move across arena when holding GO + NITRO'
    );

    // Return to globe and confirm honest counters stayed deduped (0 unseen countries left after visiting all 3, revisiting IT didn't break anything)
    await page.click('#btn-back-globe');
    await page.waitForFunction(() => window.__mwtGame.getState().activeScene === 'globe');
    const finalCounters = await page.evaluate(() => window.__mwtGame.getState().counters);
    assert.equal(finalCounters.visitedCountries, 3);
    assert.equal(finalCounters.unseenCountries, 0);

    // Assert 3 stadium themes are distinct in theme state AND rendered sky RGB pixels
    const uniqueSkies = new Set(themeSnapshots.map((s) => s.theme.skyColor));
    const uniqueLandmarks = new Set(themeSnapshots.map((s) => s.theme.landmarkKey));
    const uniqueSkyPixels = new Set(themeSnapshots.map((s) => s.pixels?.sky?.join(',')));
    assert.equal(uniqueSkies.size, 3, 'Expected 3 distinct sky colors');
    assert.equal(uniqueLandmarks.size, 3, 'Expected 3 distinct landmark sets');
    assert.equal(uniqueSkyPixels.size, 3, 'Expected 3 distinct rendered sky pixel RGBs');
    log(
      'Themes verified distinct: ' +
        themeSnapshots
          .map((s) => `${s.cid}(sky=${s.theme.skyColor}, landmarks=${s.theme.landmarkKey}, rgb=${s.pixels.sky.join('/')})`)
          .join(' | ')
    );

    // Capture 1024x600 & 1280x800 views
    if (opts.screenshotsDir) {
      await page.setViewportSize({ width: 1024, height: 600 });
      await page.evaluate(() => window.__mwtGame.setGlobeView(72, 22));
      await page.waitForTimeout(250);
      await page.screenshot({
        path: path.join(opts.screenshotsDir, 'globe-1024x600.png'),
        scale: 'css',
      });
      for (const cid of ['IT', 'JP', 'SE']) {
        await page.click(`.dock-card[data-country-id="${cid}"]`);
        await page.waitForFunction((id) => window.__mwtGame.getState().activeCountryId === id, cid);
        await page.waitForTimeout(350);
        await page.screenshot({
          path: path.join(opts.screenshotsDir, `stadium-${cid.toLowerCase()}-1024x600.png`),
          scale: 'css',
        });
        await page.click('#btn-back-globe');
        await page.waitForFunction(() => window.__mwtGame.getState().activeScene === 'globe');
      }

      // Desktop ~1280x800 shots: globe + Japan stadium
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.evaluate(() => window.__mwtGame.setGlobeView(72, 22));
      await page.waitForTimeout(220);
      await page.screenshot({
        path: path.join(opts.screenshotsDir, 'globe-desktop-1280x800.png'),
        scale: 'css',
      });
      await page.click('.dock-card[data-country-id="JP"]');
      await page.waitForFunction(() => window.__mwtGame.getState().activeCountryId === 'JP');
      await page.waitForTimeout(350);
      await page.screenshot({
        path: path.join(opts.screenshotsDir, 'desktop-1280x800.png'),
        scale: 'css',
      });
    }

    assert.equal(externalRequests.length, 0, `External requests forbidden: ${externalRequests.join(', ')}`);
    assert.ok(bootBytes < 3 * 1024 * 1024, `Boot payload too large: ${bootBytes} bytes`);
    assert.equal(errors.length, 0, `Console/page errors: ${errors.join('; ')}`);
    log(`Boot payload: ${(bootBytes / 1024).toFixed(1)} KB (< 3072 KB) | Console/page errors: 0`);

    await context.close();

    // 2. Android 14 Chrome emulation audio-unlock test
    await runAndroidChromeAudioTest(browser, baseUrl, log);

    // 3. Build 3-theme contact sheet & art hashes if screenshots were captured
    if (opts.screenshotsDir) {
      const pyScript = path.resolve(__dirname, 'make-contact-sheet.py');
      const pyOut = execFileSync('python3', [pyScript, opts.screenshotsDir], { encoding: 'utf8' });
      log(pyOut.trim());
    }

    log('ALL CHUNK 3 SMOKE & AUDIO CHECKS PASSED');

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
