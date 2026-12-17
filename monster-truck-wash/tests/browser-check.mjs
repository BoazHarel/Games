#!/usr/bin/env node
/**
 * Monster Truck Wash & Tune-Up — Automated browser E2E check + optional proof screenshot capture.
 *
 * Verifies all 4 required viewports:
 * - Phone portrait:   390x844
 * - Phone landscape:  844x390 AND 667x375
 * - Tablet / desktop: 1280x800
 *
 * Plays a full interactive cycle using real pointer drags & taps:
 *   hub tile -> muddy arrival -> drag scrub (sponge + hose, no page scroll) ->
 *   tune-up (tap tools & hotspot) -> celebration (+1 star) -> next vehicle ->
 *   mute & star persistence across reload -> back to hub.
 *
 * Run from repo root:
 *   node monster-truck-wash/tests/browser-check.mjs
 *   node monster-truck-wash/tests/browser-check.mjs --proof-dir /workspace/dev-team/gemini/proof/games-34
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');

const require = createRequire(import.meta.url);
function loadPlaywright() {
  const candidates = [
    'playwright-core',
    '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core',
  ];
  for (const id of candidates) {
    try {
      return require(id);
    } catch {
      // try next
    }
  }
  throw new Error('playwright-core not found');
}

const { chromium } = loadPlaywright();

const args = process.argv.slice(2);
const proofIdx = args.indexOf('--proof-dir');
const proofDir = proofIdx !== -1 ? args[proofIdx + 1] : null;
if (proofDir) {
  fs.mkdirSync(proofDir, { recursive: true });
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
};

function startServer() {
  const server = http.createServer((req, res) => {
    const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
    let filePath = path.join(repoRoot, cleanUrl === '/' ? 'index.html' : cleanUrl);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }
    if (!fs.existsSync(filePath)) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

async function checkViewport(browser, baseUrl, vp) {
  const tag = `${vp.w}x${vp.h}`;
  console.log(`\nChecking viewport ${tag}...`);

  const context = await browser.newContext({
    viewport: { width: vp.w, height: vp.h },
    hasTouch: vp.hasTouch,
  });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  const externalRequests = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    pageErrors.push(String(err));
  });
  page.on('request', (req) => {
    const url = req.url();
    if (!url.startsWith(baseUrl) && !url.startsWith('data:') && !url.startsWith('blob:')) {
      externalRequests.push(url);
    }
  });

  async function saveProof(name) {
    if (!proofDir) return;
    await page.screenshot({ path: path.join(proofDir, `after-${name}-${tag}.png`) });
  }

  /**
   * Asserts zero horizontal/vertical overflow, non-overlapping visible controls,
   * minimum touch size, and zero clipping inside viewport or overflow:hidden ancestors.
   */
  async function assertLayoutClean(label) {
    const metrics = await page.evaluate(() => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const overflowX = document.documentElement.scrollWidth > vw + 1;
      const overflowY = document.documentElement.scrollHeight > vh + 1;

      const visibleButtons = [];
      for (const el of document.querySelectorAll('a, button')) {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;

        let clippedBy = null;
        let cur = el.parentElement;
        while (cur && cur !== document.documentElement) {
          const pcs = getComputedStyle(cur);
          const cr = cur.getBoundingClientRect();
          if (
            (pcs.overflowY === 'hidden' || pcs.overflowY === 'clip') &&
            (r.bottom > cr.bottom + 2 || r.top < cr.top - 2)
          ) {
            clippedBy = cur.id || cur.className;
            break;
          }
          if (
            (pcs.overflowX === 'hidden' || pcs.overflowX === 'clip') &&
            (r.right > cr.right + 2 || r.left < cr.left - 2)
          ) {
            clippedBy = cur.id || cur.className;
            break;
          }
          cur = cur.parentElement;
        }

        visibleButtons.push({
          key: el.id || el.dataset.vehicleId || el.dataset.repairId || el.className,
          left: Math.round(r.left),
          right: Math.round(r.right),
          top: Math.round(r.top),
          bottom: Math.round(r.bottom),
          w: Math.round(r.width),
          h: Math.round(r.height),
          clippedBy,
        });
      }

      const canvasEl = document.getElementById('garage-canvas');
      const cr = canvasEl.getBoundingClientRect();
      const touchAction = getComputedStyle(canvasEl).touchAction;

      return {
        vw,
        vh,
        overflowX,
        overflowY,
        visibleButtons,
        canvas: {
          w: Math.round(cr.width),
          h: Math.round(cr.height),
          left: Math.round(cr.left),
          right: Math.round(cr.right),
          top: Math.round(cr.top),
          bottom: Math.round(cr.bottom),
          touchAction,
        },
      };
    });

    assert.equal(metrics.overflowX, false, `${label} @ ${tag}: horizontal overflow`);
    assert.equal(metrics.overflowY, false, `${label} @ ${tag}: vertical overflow (clipped off bottom)`);
    assert.equal(metrics.canvas.touchAction, 'none', `${label} @ ${tag}: canvas must set touch-action: none`);
    assert.ok(
      metrics.canvas.w >= 260 && metrics.canvas.h >= 200,
      `${label} @ ${tag}: canvas stage too small (${metrics.canvas.w}x${metrics.canvas.h})`
    );
    assert.ok(
      metrics.canvas.left >= -2 &&
        metrics.canvas.right <= metrics.vw + 2 &&
        metrics.canvas.top >= -2 &&
        metrics.canvas.bottom <= metrics.vh + 2,
      `${label} @ ${tag}: canvas out of viewport`
    );

    assert.ok(metrics.visibleButtons.length >= 9, `${label} @ ${tag}: expected >= 9 visible controls`);

    for (const b of metrics.visibleButtons) {
      assert.ok(b.w >= 42 && b.h >= 42, `${label} @ ${tag}: control ${b.key} too small (${b.w}x${b.h})`);
      assert.equal(b.clippedBy, null, `${label} @ ${tag}: control ${b.key} clipped by ${b.clippedBy}`);
      assert.ok(
        b.left >= -2 && b.right <= metrics.vw + 2 && b.top >= -2 && b.bottom <= metrics.vh + 2,
        `${label} @ ${tag}: control ${b.key} outside viewport [${b.left},${b.top}..${b.right},${b.bottom}] vs ${metrics.vw}x${metrics.vh}`
      );
    }

    // Check pairwise non-overlap of visible buttons
    for (let i = 0; i < metrics.visibleButtons.length; i++) {
      for (let j = i + 1; j < metrics.visibleButtons.length; j++) {
        const a = metrics.visibleButtons[i];
        const b = metrics.visibleButtons[j];
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        assert.ok(
          !(ox > 2 && oy > 2),
          `${label} @ ${tag}: overlapping controls ${a.key} & ${b.key} (${ox}x${oy}px)`
        );
      }
    }
  }

  // 1. Hub -> Monster Truck Wash navigation
  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  const hubTile = page.locator('a[href="monster-truck-wash/index.html"]');
  assert.equal(await hubTile.count(), 1, 'Hub must have exactly 1 Monster Truck Wash tile');
  await hubTile.scrollIntoViewIfNeeded();
  await page.waitForTimeout(100);
  await saveProof('hub');

  await hubTile.click();
  await page.waitForURL(/\/monster-truck-wash\/index\.html/);
  await page.goto(`${baseUrl}/monster-truck-wash/index.html?seed=42`, { waitUntil: 'networkidle' });

  // Wait for initial roll-in animation to settle cleanly
  await page.waitForTimeout(750);
  await assertLayoutClean('muddy-arrival');
  await saveProof('muddy');

  const initState = await page.evaluate(() => window.__truckWash.getState());
  assert.equal(initState.phase, 'washing');
  assert.equal(initState.vehicleId, 'monster-truck');
  assert.equal(initState.cleanProgress, 0);

  // 2. Scrub half the mud with Sponge using real pointer drags (verify page scroll stays 0)
  const scrollBefore = await page.evaluate(() => window.scrollY);
  const firstHalfBlobs = initState.mudBlobs.slice(0, Math.floor(initState.mudBlobs.length * 0.45));
  const firstPt = await page.evaluate(
    ([x, y]) => window.__truckWash.stageToClient(x, y),
    [firstHalfBlobs[0].x, firstHalfBlobs[0].y]
  );

  await page.mouse.move(firstPt.x, firstPt.y);
  await page.mouse.down();
  for (const blob of firstHalfBlobs) {
    const pt = await page.evaluate(([x, y]) => window.__truckWash.stageToClient(x, y), [blob.x, blob.y]);
    await page.mouse.move(pt.x, pt.y, { steps: 3 });
  }
  await page.waitForTimeout(120);
  await saveProof('mid-scrub');
  await page.mouse.up();

  const midState = await page.evaluate(() => window.__truckWash.getState());
  assert.ok(
    midState.cleanProgress > 0.25 && midState.cleanProgress < 1,
    `Expected mid-scrub progress between 25% and 100%, got ${Math.round(midState.cleanProgress * 100)}%`
  );
  assert.equal(await page.evaluate(() => window.scrollY), scrollBefore, 'Scrubbing must not scroll page');

  // Switch to Water Hose and finish washing the rest of the truck
  await page.locator('#tool-hose').click();
  await page.waitForTimeout(80);
  for (let pass = 0; pass < 4; pass++) {
    const cur = await page.evaluate(() => window.__truckWash.getState());
    if (cur.phase !== 'washing') break;
    const dirty = cur.mudBlobs.filter((b) => b.mud > 0.05);
    if (!dirty.length) break;
    const p0 = await page.evaluate(([x, y]) => window.__truckWash.stageToClient(x, y), [dirty[0].x, dirty[0].y]);
    await page.mouse.move(p0.x, p0.y);
    await page.mouse.down();
    for (const blob of dirty) {
      const pt = await page.evaluate(([x, y]) => window.__truckWash.stageToClient(x, y), [blob.x, blob.y]);
      await page.mouse.move(pt.x, pt.y, { steps: 2 });
    }
    await page.mouse.up();
  }

  await page.waitForTimeout(220);
  const tuneupState = await page.evaluate(() => window.__truckWash.getState());
  assert.equal(tuneupState.phase, 'tuneup', `Wash must advance to tuneup at ${tag}`);
  await assertLayoutClean('tuneup');
  await saveProof('tuneup');

  // 3. Tune-Up: fix 1st part by tapping directly on the truck hotspot, remaining 3 via dock tool buttons!
  const tireRepair = tuneupState.repairs.find((r) => r.id === 'tire');
  const tireClient = await page.evaluate(
    ([x, y]) => window.__truckWash.stageToClient(x, y),
    [tireRepair.x, tireRepair.y]
  );
  await page.mouse.click(tireClient.x, tireClient.y);
  await page.waitForTimeout(160);
  assert.equal(
    await page.evaluate(() => window.__truckWash.getState().fixedCount),
    1,
    'Tapping flat tire hotspot directly on truck must fix it'
  );

  await page.locator('#repair-headlight').click();
  await page.waitForTimeout(140);
  await page.locator('#repair-bolt').click();
  await page.waitForTimeout(140);
  await page.locator('#repair-polish').click();
  await page.waitForTimeout(320);

  // 4. Celebration check (+1 star, confetti, wheelie, next button)
  const celebState = await page.evaluate(() => window.__truckWash.getState());
  assert.equal(celebState.phase, 'celebration', `Completing all 4 repairs must trigger celebration at ${tag}`);
  assert.equal(celebState.stars, 1, 'Completing vehicle must award 1 star');
  await assertLayoutClean('celebration');
  await saveProof('celebration');

  // 5. Next vehicle rolls in cleanly
  await page.locator('#btn-next-truck').click();
  await page.waitForTimeout(350);
  const nextState = await page.evaluate(() => window.__truckWash.getState());
  assert.equal(nextState.phase, 'washing');
  assert.equal(nextState.vehicleId, 'fire-truck', 'Next vehicle should be fire-truck');
  assert.equal(nextState.cleanProgress, 0);

  // 6. Horn + Mute toggle + Persistence across reload + Back to Hub
  await page.locator('#btn-horn').click();
  await page.locator('#btn-mute').click();
  await page.reload({ waitUntil: 'networkidle' });
  const persisted = await page.evaluate(() => window.__truckWash.getState());
  assert.equal(persisted.stars, 1, 'Stars must persist across reload');
  assert.equal(persisted.muted, true, 'Mute state must persist across reload');

  await page.locator('#btn-home').click();
  await page.waitForURL((url) => url.pathname === '/' || url.pathname.endsWith('/index.html'));

  assert.deepEqual(consoleErrors, [], `Console errors at ${tag}: ${consoleErrors.join('; ')}`);
  assert.deepEqual(pageErrors, [], `Page errors at ${tag}: ${pageErrors.join('; ')}`);
  assert.deepEqual(externalRequests, [], `External requests at ${tag}: ${externalRequests.join('; ')}`);

  await context.close();
  console.log(`  PASS  Viewport ${tag} (hub, wash, tune-up, celebration, next vehicle, persistence, 0 errors)`);
}

const { server, port } = await startServer();
const baseUrl = `http://127.0.0.1:${port}`;
const chromePath = process.env.CHROME_PATH || '/usr/bin/google-chrome';

const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
});

try {
  await checkViewport(browser, baseUrl, { w: 390, h: 844, hasTouch: true });
  await checkViewport(browser, baseUrl, { w: 844, h: 390, hasTouch: true });
  await checkViewport(browser, baseUrl, { w: 667, h: 375, hasTouch: true });
  await checkViewport(browser, baseUrl, { w: 1280, h: 800, hasTouch: false });
  console.log('\nAll Monster Truck Wash & Tune-Up browser checks passed across all 4 viewports.');
} finally {
  await browser.close();
  server.close();
}
