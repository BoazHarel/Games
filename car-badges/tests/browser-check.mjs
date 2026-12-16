#!/usr/bin/env node
/**
 * Badge Beep! — Automated browser E2E check + optional proof screenshot capture.
 *
 * Verifies phone portrait (390x844), tablet/desktop (1280x800), and phone
 * landscape (844x390, 667x375) across hub navigation and all 3 modes
 * (Soundboard, Hear & Spot with 2/3/4 choices, Badge Flip 2x2 and 2x3).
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

function proofFilename(vp, screen) {
  const tag = `${vp.w}x${vp.h}`;
  if (vp.isPhoneLandscape) {
    return `landscape-${tag}-${screen}.png`;
  }
  return `after-${screen}-${tag}.png`;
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
    await page.screenshot({ path: path.join(proofDir, proofFilename(vp, 'hub')) });
  }

  await hubTile.click();
  await page.waitForURL(/\/car-badges\/index\.html/);
  await page.goto(`${baseUrl}/car-badges/index.html?seed=42`, { waitUntil: 'networkidle' });

  /**
   * Asserts no horizontal overflow, and that every matching element is:
   * - non-overlapping with its siblings,
   * - at least minSize x minSize,
   * - either already fully inside the viewport OR reachable via scrolling (not clipped by an overflow:hidden ancestor).
   */
  async function assertElementsReachableAndClean(selector, label, minW, minH, checkNonOverlap = true) {
    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    assert.equal(overflowX, false, `${label} @ ${tag}: horizontal overflow detected`);

    const count = await page.locator(selector).count();
    assert.ok(count > 0, `${label} @ ${tag}: expected elements matching ${selector}`);

    // Pairwise overlap check in layout coordinates (scroll-invariant within same container)
    if (checkNonOverlap && count > 1) {
      const boxes = await page.locator(selector).evaluateAll((els) =>
        els.map((el, idx) => {
          const r = el.getBoundingClientRect();
          return {
            key: el.dataset.badgeId || el.dataset.cardUid || el.id || `#${idx}`,
            left: r.left,
            right: r.right,
            top: r.top,
            bottom: r.bottom,
            w: r.width,
            h: r.height,
          };
        })
      );
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          assert.ok(
            !(overlapX > 2 && overlapY > 2),
            `${label} @ ${tag}: overlapping tiles ${a.key} and ${b.key} (${Math.round(overlapX)}x${Math.round(overlapY)}px)`
          );
        }
      }
    }

    // Reachability & clipping check for every single element
    for (let i = 0; i < count; i++) {
      const loc = page.locator(selector).nth(i);
      const info = await loc.evaluate((el) => {
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const r = el.getBoundingClientRect();
        const key = el.dataset.badgeId || el.dataset.cardUid || el.id || el.className;

        // Check if any ancestor with overflow hidden/clip clips this element
        let clippedBy = null;
        let cur = el.parentElement;
        while (cur && cur !== document.documentElement) {
          const cs = getComputedStyle(cur);
          const oy = cs.overflowY;
          const ox = cs.overflowX;
          const cr = cur.getBoundingClientRect();
          if ((oy === 'hidden' || oy === 'clip') && (r.bottom > cr.bottom + 2 || r.top < cr.top - 2)) {
            clippedBy = `${cur.id || cur.className} (y: el [${Math.round(r.top)},${Math.round(r.bottom)}] vs box [${Math.round(cr.top)},${Math.round(cr.bottom)}])`;
            break;
          }
          if ((ox === 'hidden' || ox === 'clip') && (r.right > cr.right + 2 || r.left < cr.left - 2)) {
            clippedBy = `${cur.id || cur.className} (x: el [${Math.round(r.left)},${Math.round(r.right)}] vs box [${Math.round(cr.left)},${Math.round(cr.right)}])`;
            break;
          }
          cur = cur.parentElement;
        }

        return {
          key,
          left: Math.round(r.left),
          right: Math.round(r.right),
          top: Math.round(r.top),
          bottom: Math.round(r.bottom),
          w: Math.round(r.width),
          h: Math.round(r.height),
          vw: window.innerWidth,
          vh: window.innerHeight,
          clippedBy,
        };
      });

      assert.ok(
        info.w >= minW && info.h >= minH,
        `${label} @ ${tag}: ${info.key} too small (${info.w}x${info.h} < ${minW}x${minH})`
      );
      assert.equal(
        info.clippedBy,
        null,
        `${label} @ ${tag}: ${info.key} is clipped by ${info.clippedBy}`
      );
      assert.ok(
        info.left >= -2 && info.right <= info.vw + 2 && info.top >= -2 && info.bottom <= info.vh + 2,
        `${label} @ ${tag}: ${info.key} not reachable inside viewport [${info.left},${info.top}..${info.right},${info.bottom}] vs ${info.vw}x${info.vh}`
      );
    }

    // Reset scroll to top so subsequent screenshots/steps start cleanly
    await page.evaluate(() => {
      window.scrollTo(0, 0);
      for (const sc of document.querySelectorAll('.app, .main-area, .mode-panel, .soundboard-grid, .spot-choices, .pairs-grid')) {
        sc.scrollTop = 0;
      }
    });
  }

  async function assertTopBarHealthy(modeName) {
    await assertElementsReachableAndClean('.top-bar button, .top-bar a', `${modeName} top-bar`, 42, 42, true);
  }

  // In tall portrait & desktop (390x844, 1280x800), also preserve strict above-the-fold zero vertical overflow
  async function assertNoVerticalOverflowOnTallViewports(modeName) {
    if (vp.isPhoneLandscape) return;
    const overflowY = await page.evaluate(
      () => document.documentElement.scrollHeight > window.innerHeight + 1
    );
    assert.equal(overflowY, false, `${modeName} @ ${tag}: unexpected vertical overflow on tall viewport`);
  }

  const minTile = vp.isPhoneLandscape ? 54 : 72;

  // 2. Mode 1: Soundboard
  await assertTopBarHealthy('soundboard');
  await assertNoVerticalOverflowOnTallViewports('soundboard');
  assert.equal(await page.locator('.badge-tile').count(), 16, 'Soundboard must show all 16 badges');
  await assertElementsReachableAndClean('.badge-tile', 'soundboard tiles', minTile, minTile, true);

  await page.locator('.badge-tile[data-badge-id="lamborghini"]').click();
  await page.waitForTimeout(240);
  if (proofDir) {
    await page.screenshot({ path: path.join(proofDir, proofFilename(vp, 'soundboard')) });
  }
  const sbState = await page.evaluate(() => window.__badgeBeep.getState());
  assert.equal(sbState.discoveredCount, 1);

  // 3. Mode 2: Hear & Spot — test 2 choices, 3 choices, and 4 choices!
  await page.locator('#btn-mode-spot').click();
  await page.waitForTimeout(150);
  await assertTopBarHealthy('spot-2');
  await assertNoVerticalOverflowOnTallViewports('spot-2');

  // Headless Chrome has no TTS voices, so visual clue peek must already be visible
  const peekVisible = await page.locator('#spot-clue-peek').evaluate((el) => !el.classList.contains('is-hidden'));
  assert.equal(peekVisible, true, 'Visual clue peek must show when speech is unavailable');

  const spotState1 = await page.evaluate(() => window.__badgeBeep.getState().spot);
  assert.equal(spotState1.choices.length, 2, 'Round 1 Hear & Spot should have 2 choices');
  await assertElementsReachableAndClean('#btn-spot-speak, #btn-spot-clue', 'spot stage controls', 44, 44, true);
  await assertElementsReachableAndClean('.spot-card', 'spot 2-choice cards', minTile, minTile, true);

  // Wrong tap -> nudged, full opacity, target highlighted
  const wrongChoice = spotState1.choices.find((id) => id !== spotState1.targetId);
  await page.locator(`.spot-card[data-badge-id="${wrongChoice}"]`).click();
  await page.waitForTimeout(180);
  const nudgedOpacity = await page
    .locator(`.spot-card[data-badge-id="${wrongChoice}"]`)
    .evaluate((el) => Number.parseFloat(getComputedStyle(el).opacity));
  assert.equal(nudgedOpacity, 1, `Nudged choice card must stay fully visible (opacity=1) at ${tag}`);
  if (proofDir) {
    await page.screenshot({ path: path.join(proofDir, proofFilename(vp, 'spot')) });
  }
  assert.equal(await page.evaluate(() => window.__badgeBeep.getState().stars), 0);

  // Play through rounds so we exercise 2-choice -> 3-choice -> 4-choice layouts in the real DOM!
  const seenChoiceCounts = new Set([spotState1.choices.length]);
  for (let win = 0; win < 6; win++) {
    const cur = await page.evaluate(() => window.__badgeBeep.getState().spot);
    seenChoiceCounts.add(cur.choices.length);
    await assertElementsReachableAndClean('.spot-card', `spot ${cur.choices.length}-choice cards`, minTile, minTile, true);
    await page.locator(`.spot-card[data-badge-id="${cur.targetId}"]`).click();
    if (win < 5) {
      await page.waitForFunction(
        (prevRound) => window.__badgeBeep.getState().spot.round > prevRound,
        cur.round,
        { timeout: 3500 }
      );
    } else {
      await page.waitForTimeout(160);
    }
  }
  assert.ok(
    seenChoiceCounts.has(2) && seenChoiceCounts.has(3) && seenChoiceCounts.has(4),
    `Expected to verify 2, 3, and 4 Hear & Spot choices, saw: ${[...seenChoiceCounts].join(',')}`
  );
  assert.equal(await page.evaluate(() => window.__badgeBeep.getState().stars), 6);

  // 4. Mode 3: Badge Flip Memory (2x2 board completion -> +2 stars, then 2x3 board check)
  await page.locator('#btn-mode-pairs').click();
  await page.waitForTimeout(150);
  await assertTopBarHealthy('pairs-2x2');
  await assertNoVerticalOverflowOnTallViewports('pairs-2x2');

  const pairsCards = await page.evaluate(() => window.__badgeBeep.getState().pairs.cards);
  assert.equal(pairsCards.length, 4, 'First Badge Flip board should be 2x2 (4 cards)');
  const memoryFaceBoxes = await page.locator('.memory-card-inner').evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    })
  );
  const minMem = vp.isPhoneLandscape ? 60 : 120;
  for (const box of memoryFaceBoxes) {
    assert.ok(box.w >= minMem && box.h >= minMem, `Memory card inner collapsed at ${tag}: ${box.w}x${box.h}`);
  }
  await assertElementsReachableAndClean('.memory-card', 'pairs 2x2 cards', minTile, minTile, true);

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
    await page.screenshot({ path: path.join(proofDir, proofFilename(vp, 'pairs')) });
  }

  // Complete second pair -> board complete (+2 stars -> total 8)
  await page.locator(`.memory-card[data-card-uid="${pairB[0]}"]`).click();
  await page.locator(`.memory-card[data-card-uid="${pairB[1]}"]`).click();
  await page.waitForTimeout(160);
  assert.equal(await page.evaluate(() => window.__badgeBeep.getState().stars), 8);

  // Switch to 2x3 board explicitly and verify every card is reachable & non-overlapping
  await page.locator('#btn-pairs-2x3').click();
  await page.waitForTimeout(160);
  await assertTopBarHealthy('pairs-2x3');
  await assertNoVerticalOverflowOnTallViewports('pairs-2x3');
  assert.equal(await page.locator('.memory-card').count(), 6);
  await assertElementsReachableAndClean('.memory-card', 'pairs 2x3 cards', minTile, minTile, true);

  // 5. Mute toggle + reload persistence + back to hub
  await page.locator('#btn-mute').click();
  await page.reload({ waitUntil: 'networkidle' });
  const persisted = await page.evaluate(() => window.__badgeBeep.getState());
  assert.equal(persisted.stars, 8, 'Stars must persist across reload');
  assert.equal(persisted.muted, true, 'Mute state must persist across reload');

  await page.locator('#btn-home').click();
  await page.waitForURL((url) => url.pathname === '/' || url.pathname.endsWith('/index.html'));

  assert.deepEqual(consoleErrors, [], `Console errors at ${tag}: ${consoleErrors.join('; ')}`);
  assert.deepEqual(pageErrors, [], `Page errors at ${tag}: ${pageErrors.join('; ')}`);
  assert.deepEqual(externalRequests, [], `External requests at ${tag}: ${externalRequests.join('; ')}`);

  await context.close();
  console.log(`  PASS  Viewport ${tag} (hub, Soundboard, Spot 2/3/4, Pairs 2x2 & 2x3, persistence, zero errors)`);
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
  await checkViewport(browser, baseUrl, { w: 390, h: 844, isPhoneLandscape: false });
  await checkViewport(browser, baseUrl, { w: 1280, h: 800, isPhoneLandscape: false });
  await checkViewport(browser, baseUrl, { w: 844, h: 390, isPhoneLandscape: true });
  await checkViewport(browser, baseUrl, { w: 667, h: 375, isPhoneLandscape: true });
  console.log('\nAll Badge Beep! browser checks passed across portrait, desktop, and phone landscape.');
} finally {
  await browser.close();
  server.close();
}
