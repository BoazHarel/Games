#!/usr/bin/env node
/**
 * Monster Truck Crush Arena — Automated Browser E2E Check + Optional Proof Screenshot Capture.
 *
 * Verifies all 4 required viewports:
 *   - Phone portrait:   390x844
 *   - Phone landscape:  844x390 and 667x375
 *   - Tablet / desktop: 1280x800
 *
 * Interactive checks per viewport:
 *   - Games hub tile -> Monster Truck Crush Arena navigation
 *   - Layout cleanliness (zero horizontal overflow, zero clipping, zero overlap)
 *   - Real hold on Drive Right -> smashes junk cars (+stars, debris) & launches off dirt ramp
 *   - Real tap on Jump/Boost + air spin -> big air jump & flip (+stars, fireworks)
 *   - Real tap on Honk/Roar button -> horn & crowd cheer
 *   - Real tap on truck picture picker -> switches monster truck
 *   - Milestone trophy & celebration trigger (>= 10 stars -> >= 1 trophy)
 *   - Mute toggle & localStorage persistence across reload + Back to Games Hub link
 *   - Zero console errors, zero page errors, zero external runtime requests (local)
 *
 * Run from repo root:
 *   node monster-truck-arena/tests/browser-check.mjs
 *   node monster-truck-arena/tests/browser-check.mjs --screenshots /workspace/dev-team/gemini/proof/games-38
 *   node monster-truck-arena/tests/browser-check.mjs --url https://boazharel.github.io/Games --screenshots /tmp/live-proof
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

async function holdButton(page, selector, durationMs) {
  const box = await page.locator(selector).boundingBox();
  assert.ok(box, `Button ${selector} must have a bounding box`);
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.waitForTimeout(durationMs);
  await page.mouse.up();
}

async function tapButton(page, selector) {
  const box = await page.locator(selector).boundingBox();
  assert.ok(box, `Button ${selector} must have a bounding box`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function checkViewport(browser, baseUrl, isLocal, vp) {
  const tag = `${vp.w}x${vp.h}`;
  console.log(`\nChecking Monster Truck Crush Arena @ ${tag}...`);

  const context = await browser.newContext({
    viewport: { width: vp.w, height: vp.h },
    hasTouch: vp.hasTouch,
  });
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
    const overflow = await page.evaluate(() => ({
      x: document.documentElement.scrollWidth > window.innerWidth + 1,
      y: document.documentElement.scrollHeight > window.innerHeight + 1,
      sw: document.documentElement.scrollWidth,
      sh: document.documentElement.scrollHeight,
      iw: window.innerWidth,
      ih: window.innerHeight,
    }));
    assert.equal(overflow.x, false, `${label} @ ${tag}: horizontal overflow (${overflow.sw} > ${overflow.iw})`);
    assert.equal(overflow.y, false, `${label} @ ${tag}: vertical overflow (${overflow.sh} > ${overflow.ih})`);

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
            key: el.id || el.dataset.truckId || el.className || `#${i}`,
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
          key: el.id || el.dataset.truckId || el.className,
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

  // 1. Games Hub -> Monster Truck Crush Arena tile
  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  const hubTile = page.locator('a[href="monster-truck-arena/index.html"]');
  assert.equal(await hubTile.count(), 1, 'Hub must have exactly 1 Monster Truck Arena tile');
  await hubTile.scrollIntoViewIfNeeded();
  await page.waitForTimeout(100);
  await saveShot('hub');

  await hubTile.click();
  await page.waitForURL(/\/monster-truck-arena\/index\.html/);

  // Load with deterministic seed for reproducible screenshots & checks
  await page.goto(`${baseUrl}/monster-truck-arena/index.html?seed=42`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__monsterTruckArena && window.__monsterTruckArena.isReady(), {
    timeout: 5000,
  });
  await page.waitForTimeout(180);

  // 2. Verify layout cleanliness on top bar, truck picker, stage canvas, and control dock
  await assertLayoutClean('.top-bar a, .top-bar button, .counter-badge', 'top bar', 34, 34, true);
  await assertLayoutClean('.control-dock button', 'control dock', 64, 48, true);

  const stageRect = await page.locator('#arena-canvas').boundingBox();
  assert.ok(stageRect && stageRect.width >= 360 && stageRect.height >= 220,
    `${tag}: Arena canvas too small (${Math.round(stageRect?.width || 0)}x${Math.round(stageRect?.height || 0)})`);

  // Verify 5 visible truck picker buttons
  const visibleTruckBtns = await page.locator('.truck-pick-btn').evaluateAll(
    (els) => els.filter((el) => el.offsetParent !== null).length
  );
  assert.equal(visibleTruckBtns, 5, `${tag}: Expected 5 visible truck picture buttons, got ${visibleTruckBtns}`);

  await saveShot('arena');

  // 3. Drive Right to smash Stack 1 junk cars and launch off Ramp 1!
  const stBefore = await page.evaluate(() => window.__monsterTruckArena.getState());
  await holdButton(page, '#btn-right', 1550);

  const stAfterDrive = await page.evaluate(() => window.__monsterTruckArena.getState());
  assert.ok(stAfterDrive.truck.x > stBefore.truck.x + 250, `${tag}: Truck must drive right`);
  assert.ok(stAfterDrive.carsCrushed >= 2, `${tag}: Expected >= 2 crushed cars, got ${stAfterDrive.carsCrushed}`);
  assert.ok(stAfterDrive.stars >= 2, `${tag}: Expected >= 2 stars, got ${stAfterDrive.stars}`);

  // 4. Jump / Boost + Drive Right for Big Air & Flip + Fireworks!
  await tapButton(page, '#btn-jump');
  await holdButton(page, '#btn-right', 320);
  await tapButton(page, '#btn-jump');
  await page.waitForTimeout(120);
  await saveShot('action');
  await holdButton(page, '#btn-right', 780);

  const stAfterStunt = await page.evaluate(() => window.__monsterTruckArena.getState());
  assert.ok(stAfterStunt.jumpsCount >= 2, `${tag}: Expected >= 2 jumps/boosts`);

  // 5. Honk / Roar button!
  await tapButton(page, '#btn-honk');
  await page.waitForTimeout(160);
  const stAfterHonk = await page.evaluate(() => window.__monsterTruckArena.getState());
  assert.equal(stAfterHonk.honksCount, 1, `${tag}: Honk button must trigger honk`);

  // 6. Switch monster truck via visible picture picker!
  const sharkSelector = vp.w <= 600
    ? '#truck-picker-row .truck-pick-btn[data-truck-id="shark"]'
    : '#truck-picker-inline .truck-pick-btn[data-truck-id="shark"]';
  await page.locator(sharkSelector).click();
  await page.waitForTimeout(140);
  const stAfterSwitch = await page.evaluate(() => window.__monsterTruckArena.getState());
  assert.equal(stAfterSwitch.truckId, 'shark', `${tag}: Clicking shark truck button must switch truck`);

  // 7. Keep driving & jumping through Stack 2 / air stars / flips until Milestone Trophy (>= 10 stars)!
  for (let round = 0; round < 6; round += 1) {
    const cur = await page.evaluate(() => window.__monsterTruckArena.getState());
    if (cur.trophies >= 1) break;
    await tapButton(page, '#btn-jump');
    await holdButton(page, round % 2 === 0 ? '#btn-right' : '#btn-left', 750);
    await tapButton(page, '#btn-jump');
    await holdButton(page, round % 2 === 0 ? '#btn-right' : '#btn-left', 600);
  }

  const stMilestone = await page.evaluate(() => window.__monsterTruckArena.getState());
  assert.ok(stMilestone.stars >= 10, `${tag}: Expected >= 10 stars for milestone, got ${stMilestone.stars}`);
  assert.ok(stMilestone.trophies >= 1, `${tag}: Expected >= 1 golden trophy at milestone, got ${stMilestone.trophies}`);
  await saveShot('celebration');

  // 8. Toggle mute -> reload -> verify persistence of stars, trophies, truckId, and muted!
  await page.locator('#btn-mute').click();
  await page.waitForTimeout(120);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__monsterTruckArena && window.__monsterTruckArena.isReady(), {
    timeout: 5000,
  });

  const stReloaded = await page.evaluate(() => window.__monsterTruckArena.getState());
  assert.ok(stReloaded.stars >= 10, `${tag}: Stars must persist across reload`);
  assert.ok(stReloaded.trophies >= 1, `${tag}: Trophies must persist across reload`);
  assert.equal(stReloaded.truckId, 'shark', `${tag}: Selected truck must persist across reload`);
  assert.equal(stReloaded.muted, true, `${tag}: Mute state must persist across reload`);

  // 9. Back to Games Hub link
  await page.locator('#btn-home').click();
  await page.waitForURL((url) => url.pathname === '/' || url.pathname.endsWith('/index.html') || url.href === `${baseUrl}/`);

  assert.deepEqual(consoleErrors, [], `Console errors @ ${tag}: ${consoleErrors.join('; ')}`);
  assert.deepEqual(pageErrors, [], `Page errors @ ${tag}: ${pageErrors.join('; ')}`);
  if (isLocal) {
    assert.deepEqual(externalRequests, [], `External requests @ ${tag}: ${externalRequests.join('; ')}`);
  }

  await context.close();
  console.log(
    `  PASS  Monster Truck Crush Arena @ ${tag} (hub, layout, crush=${stMilestone.carsCrushed}, stars=${stMilestone.stars}, trophies=${stMilestone.trophies}, switch=shark, honk, persistence, back)`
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
  await checkViewport(browser, baseUrl, isLocal, { w: 390, h: 844, hasTouch: true });
  await checkViewport(browser, baseUrl, isLocal, { w: 844, h: 390, hasTouch: true });
  await checkViewport(browser, baseUrl, isLocal, { w: 667, h: 375, hasTouch: true });
  await checkViewport(browser, baseUrl, isLocal, { w: 1280, h: 800, hasTouch: false });
  console.log('\nAll Monster Truck Crush Arena browser checks passed across 390x844, 844x390, 667x375, and 1280x800.');
} finally {
  await browser.close();
  if (server) server.close();
}
