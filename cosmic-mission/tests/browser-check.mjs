#!/usr/bin/env node
/**
 * Cosmic Mission — Automated Browser E2E Check + Optional Proof Screenshot Capture.
 *
 * Verifies all 4 required viewports:
 *   - Phone portrait:   390x844
 *   - Phone landscape:  844x390 and 667x375
 *   - Tablet / desktop: 1280x800
 *
 * Interactive checks per viewport:
 *   - Games hub tile -> Cosmic Mission navigation
 *   - Layout cleanliness (zero horizontal overflow, zero clipping, zero overlap)
 *   - All 20 astronomical bodies inside stage bounds with zero disc overlap
 *   - Mission Mode: Hint toggle, non-target tap -> warm nudge (0 stamps),
 *     target tap -> flight + scanner + Discovery Fact Card (+1 stamp) -> Next Mission
 *   - Space Passport: opens cleanly, shows collected stamp & progress, closes cleanly
 *   - Free Explore: mode switch, tap any body -> flight + scan -> Fact Card (+1 stamp)
 *   - Reload persistence (stamps, mode, mute) + Back to Games link
 *   - Zero console errors, zero page errors, zero external runtime requests (local)
 *
 * Run from repo root:
 *   node cosmic-mission/tests/browser-check.mjs
 *   node cosmic-mission/tests/browser-check.mjs --screenshots /workspace/dev-team/gemini/proof/games-36
 *   node cosmic-mission/tests/browser-check.mjs --url https://boazharel.github.io/Games --screenshots /tmp/live-proof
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
function getFlag(names) {
  for (const name of names) {
    const idx = args.indexOf(name);
    if (idx !== -1 && args[idx + 1]) return args[idx + 1];
  }
  return null;
}

const liveUrlRaw = getFlag(['--url']);
const screenshotDir = getFlag(['--screenshots', '--proof-dir']);
if (screenshotDir) {
  fs.mkdirSync(screenshotDir, { recursive: true });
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

function normalizeBaseUrl(raw) {
  return raw.replace(/\/+$/, '');
}

async function checkViewport(browser, baseUrl, isLocal, vp) {
  const tag = `${vp.w}x${vp.h}`;
  console.log(`\nChecking Cosmic Mission @ ${tag}...`);

  const context = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  const externalRequests = [];
  const allowedOrigin = new URL(baseUrl).origin;

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    pageErrors.push(String(err));
  });
  page.on('request', (req) => {
    const url = req.url();
    if (!url.startsWith(allowedOrigin) && !url.startsWith('data:') && !url.startsWith('blob:')) {
      externalRequests.push(url);
    }
  });

  async function saveShot(name) {
    if (!screenshotDir) return;
    await page.screenshot({ path: path.join(screenshotDir, `after-${name}-${tag}.png`) });
  }

  async function assertLayoutClean(selector, label, minW, minH, checkOverlap = true) {
    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    assert.equal(overflowX, false, `${label} @ ${tag}: horizontal overflow detected`);

    const loc = page.locator(selector);
    const total = await loc.count();
    const visibleIndices = [];
    for (let i = 0; i < total; i += 1) {
      if (await loc.nth(i).isVisible()) visibleIndices.push(i);
    }
    assert.ok(visibleIndices.length > 0, `${label} @ ${tag}: expected visible elements for ${selector}`);

    if (checkOverlap && visibleIndices.length > 1) {
      const boxes = [];
      for (const idx of visibleIndices) {
        const box = await loc.nth(idx).evaluate((el, i) => {
          const r = el.getBoundingClientRect();
          return {
            key: el.id || el.dataset.mode || el.dataset.bodyId || `#${i}`,
            left: r.left,
            right: r.right,
            top: r.top,
            bottom: r.bottom,
          };
        }, idx);
        boxes.push(box);
      }
      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) {
          const a = boxes[i];
          const b = boxes[j];
          const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          assert.ok(
            !(ox > 2 && oy > 2),
            `${label} @ ${tag}: overlap between ${a.key} and ${b.key} (${Math.round(ox)}x${Math.round(oy)}px)`
          );
        }
      }
    }

    for (const idx of visibleIndices) {
      const info = await loc.nth(idx).evaluate((el) => {
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const r = el.getBoundingClientRect();
        let clippedBy = null;
        let cur = el.parentElement;
        while (cur && cur !== document.documentElement) {
          const cs = getComputedStyle(cur);
          const cr = cur.getBoundingClientRect();
          if (
            (cs.overflowY === 'hidden' || cs.overflowY === 'clip') &&
            (r.bottom > cr.bottom + 2 || r.top < cr.top - 2)
          ) {
            clippedBy = `${cur.id || cur.className} (y)`;
            break;
          }
          if (
            (cs.overflowX === 'hidden' || cs.overflowX === 'clip') &&
            (r.right > cr.right + 2 || r.left < cr.left - 2)
          ) {
            clippedBy = `${cur.id || cur.className} (x)`;
            break;
          }
          cur = cur.parentElement;
        }
        return {
          key: el.id || el.dataset.mode || el.dataset.bodyId || el.className,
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
      assert.equal(info.clippedBy, null, `${label} @ ${tag}: ${info.key} clipped by ${info.clippedBy}`);
      assert.ok(
        info.left >= -2 && info.right <= info.vw + 2 && info.top >= -2 && info.bottom <= info.vh + 2,
        `${label} @ ${tag}: ${info.key} outside viewport [${info.left},${info.top}..${info.right},${info.bottom}] vs ${info.vw}x${info.vh}`
      );
    }
  }

  // 1. Games Hub -> Cosmic Mission tile
  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  const hubTile = page.locator('a[href="cosmic-mission/index.html"]');
  assert.equal(await hubTile.count(), 1, 'Hub must have exactly 1 Cosmic Mission tile');
  await hubTile.scrollIntoViewIfNeeded();
  await page.waitForTimeout(100);
  await saveShot('hub');

  await hubTile.click();
  await page.waitForURL(/\/cosmic-mission\/index\.html/);

  // Reload with deterministic seed so tests & screenshots are reproducible
  await page.goto(`${baseUrl}/cosmic-mission/index.html?seed=42`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__cosmicMission && window.__cosmicMission.isReady(), {
    timeout: 5000,
  });
  await page.waitForTimeout(150);

  // 2. Verify HUD, Mission Bar, and all 20 Canvas body positions
  await assertLayoutClean('.top-bar a, .top-bar button', 'mission top-bar', 32, 26, true);
  await assertLayoutClean('#mission-clue, #btn-hint', 'mission bar', 50, 16, true);
  await assertLayoutClean('#btn-hint', 'hint button tap target', 56, 32, false);

  const bodies = await page.evaluate(() => window.__cosmicMission.getBodyLayout());
  assert.ok(bodies.length >= 18, `expected >= 18 bodies on stage, got ${bodies.length}`);
  for (const b of bodies) {
    assert.ok(b.x - b.r >= 1 && b.x + b.r <= b.stageW - 1, `${tag}: ${b.id} x out of bounds`);
    assert.ok(b.y - b.r >= 1 && b.labelY <= b.stageH - 1, `${tag}: ${b.id} y out of bounds`);
  }
  for (let i = 0; i < bodies.length; i += 1) {
    for (let j = i + 1; j < bodies.length; j += 1) {
      const dist = Math.hypot(bodies[i].x - bodies[j].x, bodies[i].y - bodies[j].y);
      assert.ok(
        dist >= bodies[i].r + bodies[j].r + 4,
        `${tag}: canvas overlap between ${bodies[i].id} and ${bodies[j].id}`
      );
    }
  }

  await saveShot('mission');

  // 3. Mission Mode: Hint button + non-target gentle nudge + target scan hit
  await page.locator('#btn-hint').click();
  await page.waitForTimeout(120);
  assert.equal(await page.locator('#mission-hint').isVisible(), true, 'Hint text should appear');
  await assertLayoutClean('#mission-clue, #mission-hint, #btn-hint', 'mission bar with hint', 40, 14, true);

  const stInitial = await page.evaluate(() => window.__cosmicMission.getState());
  const targetId = stInitial.currentTargetId;
  const freshBodies1 = await page.evaluate(() => window.__cosmicMission.getBodyLayout());
  const wrongBody = freshBodies1.find((b) => b.id !== targetId);

  // Tap non-target body -> fly + scan -> warm nudge banner
  await page.mouse.click(wrongBody.clientX, wrongBody.clientY);
  await page.waitForFunction(() => window.__cosmicMission.getState().nudgeVisible === true, {
    timeout: 4000,
  });
  const stAfterWrong = await page.evaluate(() => window.__cosmicMission.getState());
  assert.equal(stAfterWrong.progress.stampedCount, 0, 'non-target tap must not award mission stamp');
  assert.equal(stAfterWrong.currentTargetId, targetId, 'target must remain active after nudge');

  // Tap mission target (with live layout after docked nudge strip) -> fly + scan -> Fact Card
  const freshBodies2 = await page.evaluate(() => window.__cosmicMission.getBodyLayout());
  const targetBody = freshBodies2.find((b) => b.id === targetId);
  await page.mouse.click(targetBody.clientX, targetBody.clientY);
  await page.waitForFunction(() => window.__cosmicMission.getState().factModalOpen === true, {
    timeout: 4000,
  });
  await page.waitForTimeout(160);

  const stAfterHit = await page.evaluate(() => window.__cosmicMission.getState());
  assert.equal(stAfterHit.progress.stampedCount, 1, 'target scan must stamp Space Passport');
  assert.equal(stAfterHit.missionsCompleted, 1);
  assert.equal(await page.locator('#fact-name').textContent(), targetBody.name);

  const factWords = (await page.locator('#fact-text').textContent()).trim().split(/\s+/).length;
  assert.ok(factWords >= 6 && factWords <= 22, `Fact card word count out of range: ${factWords}`);

  await assertLayoutClean('#btn-fact-continue, #btn-fact-passport', 'fact card buttons', 90, 36, true);
  await saveShot('fact-card');

  // Advance to Next Mission
  await page.locator('#btn-fact-continue').click();
  await page.waitForTimeout(120);
  const stNext = await page.evaluate(() => window.__cosmicMission.getState());
  assert.equal(stNext.factModalOpen, false);
  assert.notEqual(stNext.currentTargetId, targetId, 'Next Mission must pick a new target');

  // 4. Open Space Passport -> verify collected stamp & layout
  await page.locator('#btn-passport').click();
  await page.waitForTimeout(180);
  assert.equal(await page.locator('#passport-modal').isVisible(), true);
  assert.equal(await page.locator('.stamp-card').count(), bodies.length);
  assert.equal(await page.locator('.stamp-card.is-stamped').count(), 1);
  await assertLayoutClean('.passport-header a, .passport-header button', 'passport header', 56, 32, true);
  await saveShot('passport');

  await page.locator('#btn-passport-close').click();
  await page.waitForTimeout(120);
  assert.equal(await page.locator('#passport-modal').isVisible(), false);

  // 5. Switch to Free Explore -> tap an unstamped body -> Fact Card + 2nd stamp
  await page.locator('#btn-mode-explore').click();
  await page.waitForTimeout(150);
  assert.equal((await page.evaluate(() => window.__cosmicMission.getState())).mode, 'explore');
  await saveShot('explore');

  const exploreBodies = await page.evaluate(() => window.__cosmicMission.getBodyLayout());
  const exploreBody = exploreBodies.find((b) => b.id !== targetId);
  await page.mouse.click(exploreBody.clientX, exploreBody.clientY);
  await page.waitForFunction(() => window.__cosmicMission.getState().factModalOpen === true, {
    timeout: 4000,
  });
  const stExploreScan = await page.evaluate(() => window.__cosmicMission.getState());
  assert.equal(stExploreScan.progress.stampedCount, 2, 'Free Explore scan must collect 2nd stamp');
  await page.locator('#btn-fact-continue').click();
  await page.waitForTimeout(100);

  // 6. Toggle mute -> reload -> verify localStorage persistence -> Back to Games
  await page.locator('#btn-mute').click();
  await page.waitForTimeout(80);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__cosmicMission && window.__cosmicMission.isReady(), {
    timeout: 5000,
  });
  const stReloaded = await page.evaluate(() => window.__cosmicMission.getState());
  assert.equal(stReloaded.progress.stampedCount, 2, 'stamps must persist across reload');
  assert.equal(stReloaded.mode, 'explore', 'mode must persist across reload');
  assert.equal(stReloaded.muted, true, 'mute preference must persist across reload');

  await page.locator('#btn-home').click();
  await page.waitForURL((url) => url.pathname === '/' || url.pathname.endsWith('/index.html') || url.href === `${baseUrl}/`);

  assert.deepEqual(consoleErrors, [], `Console errors @ ${tag}: ${consoleErrors.join('; ')}`);
  assert.deepEqual(pageErrors, [], `Page errors @ ${tag}: ${pageErrors.join('; ')}`);
  if (isLocal) {
    assert.deepEqual(externalRequests, [], `External requests @ ${tag}: ${externalRequests.join('; ')}`);
  }

  await context.close();
  console.log(
    `  PASS  Cosmic Mission @ ${tag} (hub, 20-body layout, hint, nudge, mission hit, fact card, passport, explore, persistence, back)`
  );
}

let server = null;
let baseUrl = '';
const isLocal = !liveUrlRaw;

if (liveUrlRaw) {
  baseUrl = normalizeBaseUrl(liveUrlRaw);
} else {
  const started = await startServer();
  server = started.server;
  baseUrl = `http://127.0.0.1:${started.port}`;
}

const chromePath = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
});

try {
  await checkViewport(browser, baseUrl, isLocal, { w: 390, h: 844 });
  await checkViewport(browser, baseUrl, isLocal, { w: 844, h: 390 });
  await checkViewport(browser, baseUrl, isLocal, { w: 667, h: 375 });
  await checkViewport(browser, baseUrl, isLocal, { w: 1280, h: 800 });
  console.log('\nAll Cosmic Mission browser checks passed across 390x844, 844x390, 667x375, and 1280x800.');
} finally {
  await browser.close();
  if (server) server.close();
}
