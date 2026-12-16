#!/usr/bin/env node
/**
 * Badge Beep! — Automated browser E2E check + optional proof screenshot capture.
 *
 * Run from repo root:
 *   node car-badges/tests/browser-check.mjs
 *   node car-badges/tests/browser-check.mjs --proof-dir /workspace/dev-team/gemini/proof/games-30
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

  const context = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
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

  // 1. Hub -> Badge Beep! navigation
  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  const hubTile = page.locator('a[href="car-badges/index.html"]');
  assert.equal(await hubTile.count(), 1, 'Hub must have exactly 1 Badge Beep! tile');
  await hubTile.scrollIntoViewIfNeeded();
  await page.waitForTimeout(100);
  if (proofDir) {
    await page.screenshot({ path: path.join(proofDir, `after-hub-${tag}.png`) });
  }

  await hubTile.click();
  await page.waitForURL(/\/car-badges\/index\.html/);
  await page.goto(`${baseUrl}/car-badges/index.html?seed=42`, { waitUntil: 'networkidle' });

  // Layout helper
  async function assertLayoutHealthy(modeName) {
    const metrics = await page.evaluate(() => {
      const overflowX = document.documentElement.scrollWidth > window.innerWidth + 1;
      const overflowY = document.documentElement.scrollHeight > window.innerHeight + 1;
      const topBtns = [...document.querySelectorAll('.top-bar button, .top-bar a')].map((el) => {
        const r = el.getBoundingClientRect();
        return { id: el.id, w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right) };
      });
      return {
        overflowX,
        overflowY,
        scrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
        scrollH: document.documentElement.scrollHeight,
        innerH: window.innerHeight,
        topBtns,
      };
    });
    assert.equal(
      metrics.overflowX,
      false,
      `${modeName} @ ${tag} horizontal overflow (${metrics.scrollW} > ${metrics.innerW})`
    );
    assert.equal(
      metrics.overflowY,
      false,
      `${modeName} @ ${tag} vertical overflow (${metrics.scrollH} > ${metrics.innerH})`
    );
    for (const b of metrics.topBtns) {
      assert.ok(b.w >= 44 && b.h >= 44, `${modeName} @ ${tag} top button ${b.id} too small: ${b.w}x${b.h}`);
      assert.ok(b.right <= vp.w + 1, `${modeName} @ ${tag} top button ${b.id} clips right edge`);
    }
  }

  // 2. Mode 1: Soundboard
  await assertLayoutHealthy('soundboard');
  const tileBoxes = await page.locator('.badge-tile').evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { id: el.dataset.badgeId, w: Math.round(r.width), h: Math.round(r.height), bottom: Math.round(r.bottom) };
    })
  );
  assert.equal(tileBoxes.length, 16, 'Soundboard must show all 16 badges');
  for (const box of tileBoxes) {
    assert.ok(box.w >= 72 && box.h >= 72, `Soundboard tile ${box.id} too small at ${tag}: ${box.w}x${box.h}`);
    assert.ok(box.bottom <= vp.h + 1, `Soundboard tile ${box.id} clips below fold at ${tag}`);
  }

  await page.locator('.badge-tile[data-badge-id="lamborghini"]').click();
  await page.waitForTimeout(240);
  if (proofDir) {
    await page.screenshot({ path: path.join(proofDir, `after-soundboard-${tag}.png`) });
  }
  const sbState = await page.evaluate(() => window.__badgeBeep.getState());
  assert.equal(sbState.discoveredCount, 1);

  // 3. Mode 2: Hear & Spot (verify visual clue fallback when speech is unavailable/muted, wrong tap nudge, right tap win)
  await page.locator('#btn-mode-spot').click();
  await page.waitForTimeout(150);
  await assertLayoutHealthy('spot');

  // Headless Chrome has no TTS voices, so visual clue peek must already be visible
  const peekVisible = await page.locator('#spot-clue-peek').evaluate((el) => !el.classList.contains('is-hidden'));
  assert.equal(peekVisible, true, 'Visual clue peek must show when speech is unavailable');

  const spotState1 = await page.evaluate(() => window.__badgeBeep.getState().spot);
  assert.equal(spotState1.choices.length, 2, 'First Hear & Spot round should have 2 choices');
  const wrongChoice = spotState1.choices.find((id) => id !== spotState1.targetId);

  // Tap wrong choice -> nudged, zero fail state, card stays full opacity/legible, target gets glowing hint halo
  await page.locator(`.spot-card[data-badge-id="${wrongChoice}"]`).click();
  await page.waitForTimeout(180);
  const nudgedOpacity = await page
    .locator(`.spot-card[data-badge-id="${wrongChoice}"]`)
    .evaluate((el) => Number.parseFloat(getComputedStyle(el).opacity));
  assert.equal(nudgedOpacity, 1, `Nudged choice card must stay fully visible (opacity=1) at ${tag}`);
  if (proofDir) {
    await page.screenshot({ path: path.join(proofDir, `after-spot-${tag}.png`) });
  }
  const starsAfterWrong = await page.evaluate(() => window.__badgeBeep.getState().stars);
  assert.equal(starsAfterWrong, 0, 'Wrong tap must not change stars');

  // Tap right choice -> earns star
  await page.locator(`.spot-card[data-badge-id="${spotState1.targetId}"]`).click();
  await page.waitForTimeout(180);
  const starsAfterWin = await page.evaluate(() => window.__badgeBeep.getState().stars);
  assert.equal(starsAfterWin, 1, 'Correct tap must award 1 star');

  // 4. Mode 3: Badge Flip Memory (2x2 board completion -> +2 stars, then check 2x3 board)
  await page.locator('#btn-mode-pairs').click();
  await page.waitForTimeout(150);
  await assertLayoutHealthy('pairs-2x2');

  const pairsCards = await page.evaluate(() => window.__badgeBeep.getState().pairs.cards);
  assert.equal(pairsCards.length, 4, 'First Badge Flip board should be 2x2 (4 cards)');
  const memoryFaceBoxes = await page.locator('.memory-card-inner').evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    })
  );
  for (const box of memoryFaceBoxes) {
    assert.ok(box.w >= 120 && box.h >= 120, `Memory card inner collapsed at ${tag}: ${box.w}x${box.h}`);
  }
  const grouped = new Map();
  for (const c of pairsCards) {
    if (!grouped.has(c.badgeId)) grouped.set(c.badgeId, []);
    grouped.get(c.badgeId).push(c.uid);
  }
  const [pairA, pairB] = [...grouped.values()];

  await page.locator(`.memory-card[data-card-uid="${pairA[0]}"]`).click();
  await page.waitForTimeout(140);
  await page.locator(`.memory-card[data-card-uid="${pairA[1]}"]`).click();
  await page.waitForTimeout(260);
  if (proofDir) {
    await page.screenshot({ path: path.join(proofDir, `after-pairs-${tag}.png`) });
  }

  // Complete second pair -> board complete (+2 stars -> total 3)
  await page.locator(`.memory-card[data-card-uid="${pairB[0]}"]`).click();
  await page.locator(`.memory-card[data-card-uid="${pairB[1]}"]`).click();
  await page.waitForTimeout(160);
  const starsAfterBoard = await page.evaluate(() => window.__badgeBeep.getState().stars);
  assert.equal(starsAfterBoard, 3, 'Clearing 2x2 board should add 2 stars (total 3)');

  // Switch to 2x3 board explicitly and verify layout fits cleanly
  await page.locator('#btn-pairs-2x3').click();
  await page.waitForTimeout(160);
  await assertLayoutHealthy('pairs-2x3');
  assert.equal(await page.locator('.memory-card').count(), 6);

  // 5. Mute toggle + reload persistence + back to hub
  await page.locator('#btn-mute').click();
  await page.reload({ waitUntil: 'networkidle' });
  const persisted = await page.evaluate(() => window.__badgeBeep.getState());
  assert.equal(persisted.stars, 3, 'Stars must persist across reload');
  assert.equal(persisted.muted, true, 'Mute state must persist across reload');

  await page.locator('#btn-home').click();
  await page.waitForURL((url) => url.pathname === '/' || url.pathname.endsWith('/index.html'));

  assert.deepEqual(consoleErrors, [], `Console errors at ${tag}: ${consoleErrors.join('; ')}`);
  assert.deepEqual(pageErrors, [], `Page errors at ${tag}: ${pageErrors.join('; ')}`);
  assert.deepEqual(externalRequests, [], `External requests at ${tag}: ${externalRequests.join('; ')}`);

  await context.close();
  console.log(`  PASS  Viewport ${tag} (hub, 3 modes, persistence, zero errors, zero overflow)`);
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
  await checkViewport(browser, baseUrl, { w: 390, h: 844 });
  await checkViewport(browser, baseUrl, { w: 1280, h: 800 });
  console.log('\nAll Badge Beep! browser checks passed.');
} finally {
  await browser.close();
  server.close();
}
