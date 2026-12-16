#!/usr/bin/env node
/**
 * Capital Quest — Automated Browser E2E Check + Optional Proof Screenshot Capture.
 *
 * Verifies phone portrait (390x844), phone landscape (844x390 and 667x375),
 * and tablet/desktop (1280x800) across:
 *   - Hub tile -> Capital Quest navigation
 *   - Question layout (no overlap, no clipping, no horizontal overflow, big tap targets)
 *   - Wrong answer (gentle reveal, no lives lost, world map shown, Next works)
 *   - Correct answer (+1 star, world map shown, Next works)
 *   - Full 10-question round completion -> End screen -> Play Again
 *   - Reverse mode toggle + persistence across reload + Back to Hub link
 *   - Zero console errors, zero page errors, zero external network requests
 *
 * Run from repo root:
 *   node capital-quest/tests/browser-check.mjs
 *   node capital-quest/tests/browser-check.mjs --proof-dir /workspace/dev-team/gemini/proof/games-32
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
  '.geojson': 'application/json; charset=utf-8',
  '.ttf': 'font/ttf',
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
  console.log(`\nChecking Capital Quest @ ${tag}...`);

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

  async function saveProof(screen) {
    if (!proofDir) return;
    await page.screenshot({ path: path.join(proofDir, `after-${screen}-${tag}.png`) });
  }

  /**
   * Asserts zero horizontal overflow, zero pairwise overlap among visible matching controls,
   * minimum tap target size, zero overflow:hidden clipping, and reachability inside viewport.
   */
  async function assertLayoutClean(selector, label, minW, minH, checkOverlap = true) {
    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    assert.equal(overflowX, false, `${label} @ ${tag}: horizontal overflow detected`);

    const visibleLoc = page.locator(selector);
    const total = await visibleLoc.count();
    const visibleIndices = [];
    for (let i = 0; i < total; i += 1) {
      if (await visibleLoc.nth(i).isVisible()) visibleIndices.push(i);
    }
    assert.ok(visibleIndices.length > 0, `${label} @ ${tag}: expected visible elements for ${selector}`);

    if (checkOverlap && visibleIndices.length > 1) {
      const boxes = [];
      for (const idx of visibleIndices) {
        const box = await visibleLoc.nth(idx).evaluate((el, i) => {
          const r = el.getBoundingClientRect();
          return {
            key: el.id || el.dataset.choiceId || el.dataset.mode || `#${i}`,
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
      const info = await visibleLoc.nth(idx).evaluate((el) => {
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const r = el.getBoundingClientRect();
        let clippedBy = null;
        let cur = el.parentElement;
        while (cur && cur !== document.documentElement) {
          const cs = getComputedStyle(cur);
          const cr = cur.getBoundingClientRect();
          if ((cs.overflowY === 'hidden' || cs.overflowY === 'clip') && (r.bottom > cr.bottom + 2 || r.top < cr.top - 2)) {
            clippedBy = `${cur.id || cur.className} (y)`;
            break;
          }
          if ((cs.overflowX === 'hidden' || cs.overflowX === 'clip') && (r.right > cr.right + 2 || r.left < cr.left - 2)) {
            clippedBy = `${cur.id || cur.className} (x)`;
            break;
          }
          cur = cur.parentElement;
        }
        return {
          key: el.id || el.dataset.choiceId || el.dataset.mode || el.className,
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
        `${label} @ ${tag}: ${info.key} unreachable [${info.left},${info.top}..${info.right},${info.bottom}] vs ${info.vw}x${info.vh}`
      );
    }

    await page.evaluate(() => window.scrollTo(0, 0));
  }

  // 1. Hub -> Capital Quest tile
  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  const hubTile = page.locator('a[href="capital-quest/index.html"]');
  assert.equal(await hubTile.count(), 1, 'Hub must have exactly 1 Capital Quest tile');
  await hubTile.scrollIntoViewIfNeeded();
  await page.waitForTimeout(120);
  await saveProof('hub');

  await hubTile.click();
  await page.waitForURL(/\/capital-quest\/index\.html/);
  await page.goto(`${baseUrl}/capital-quest/index.html?seed=42`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__capitalQuest && window.__capitalQuest.isMapLoaded(), {
    timeout: 5000,
  });

  // 2. Question screen check
  await assertLayoutClean('.top-bar a, .top-bar button', 'question top-bar', 34, 34, true);
  await assertLayoutClean('.choice-btn', 'question choices', 110, 50, true);
  await saveProof('question');

  // 3. Q1: Tap CORRECT answer -> verify +1 star, map canvas visible & drawn, Next reachable
  const st1 = await page.evaluate(() => window.__capitalQuest.getState());
  assert.equal(st1.roundIndex, 0);
  assert.equal(st1.question.choices.length, 4);
  await page.locator(`.choice-btn[data-choice-id="${st1.question.correctChoiceId}"]`).click();
  await page.waitForTimeout(260);

  const st1After = await page.evaluate(() => window.__capitalQuest.getState());
  assert.equal(st1After.phase, 'feedback');
  assert.equal(st1After.roundStars, 1);
  assert.equal(st1After.totalStars, 1);
  await assertLayoutClean('#btn-next', 'correct next button', 100, 44, false);
  await assertLayoutClean('#world-map-canvas', 'correct world map', 220, 100, false);
  await saveProof('correct');

  // Advance to Q2
  await page.locator('#btn-next').click();
  await page.waitForTimeout(120);

  // 4. Q2: Tap WRONG answer -> verify gentle feedback, no stars lost, map shown, Next reachable
  const st2 = await page.evaluate(() => window.__capitalQuest.getState());
  assert.equal(st2.roundIndex, 1);
  const wrongChoice = st2.question.choices.find((c) => !c.isCorrect);
  await page.locator(`.choice-btn[data-choice-id="${wrongChoice.id}"]`).click();
  await page.waitForTimeout(260);

  const st2After = await page.evaluate(() => window.__capitalQuest.getState());
  assert.equal(st2After.phase, 'feedback');
  assert.equal(st2After.lastResult.outcome, 'wrong');
  assert.equal(st2After.roundStars, 1, 'wrong answer must never deduct stars');
  assert.ok(
    (await page.locator('#feedback-title').textContent()).includes(st2.question.capital),
    'wrong feedback must clearly show the correct capital'
  );
  await assertLayoutClean('#btn-next', 'wrong next button', 100, 44, false);
  await assertLayoutClean('#world-map-canvas', 'wrong world map', 220, 100, false);
  await saveProof('wrong');

  // 5. Play through remaining questions Q3..Q10 to reach the End Screen
  await page.locator('#btn-next').click();
  for (let qIdx = 2; qIdx < 10; qIdx += 1) {
    const cur = await page.evaluate(() => window.__capitalQuest.getState());
    assert.equal(cur.roundIndex, qIdx);
    // Tap wrong on Q5 as well so review list shows a couple capitals, right on the rest
    const pick =
      qIdx === 4
        ? cur.question.choices.find((c) => !c.isCorrect).id
        : cur.question.correctChoiceId;
    await page.locator(`.choice-btn[data-choice-id="${pick}"]`).click();
    await page.waitForTimeout(60);
    await page.locator('#btn-next').click();
    await page.waitForTimeout(60);
  }

  // 6. End screen verification
  await page.waitForTimeout(200);
  const summaryState = await page.evaluate(() => window.__capitalQuest.getState());
  assert.equal(summaryState.phase, 'summary');
  assert.equal(summaryState.roundStars, 8);
  assert.equal(summaryState.bestRoundScore, 8);
  assert.equal(summaryState.totalStars, 8);
  await assertLayoutClean('#btn-play-again, #btn-switch-mode, #btn-summary-home', 'end screen buttons', 120, 40, true);
  await saveProof('end');

  // 7. Play Again -> Reverse mode check -> Reload persistence -> Back to hub
  await page.locator('#btn-play-again').click();
  await page.waitForTimeout(100);
  assert.equal((await page.evaluate(() => window.__capitalQuest.getState())).phase, 'question');

  await page.locator('#btn-mode-reverse').click();
  await page.waitForTimeout(120);
  const revState = await page.evaluate(() => window.__capitalQuest.getState());
  assert.equal(revState.mode, 'reverse');
  assert.equal(revState.question.kind, 'reverse');
  await assertLayoutClean('.choice-btn', 'reverse choices', 110, 50, true);

  await page.reload({ waitUntil: 'networkidle' });
  const persisted = await page.evaluate(() => window.__capitalQuest.getState());
  assert.equal(persisted.totalStars, 8, 'totalStars must persist across reload');
  assert.equal(persisted.bestRoundScore, 8, 'bestRoundScore must persist across reload');
  assert.equal(persisted.mode, 'reverse', 'mode preference must persist across reload');

  await page.locator('#btn-home').click();
  await page.waitForURL((url) => url.pathname === '/' || url.pathname.endsWith('/index.html'));

  assert.deepEqual(consoleErrors, [], `Console errors @ ${tag}: ${consoleErrors.join('; ')}`);
  assert.deepEqual(pageErrors, [], `Page errors @ ${tag}: ${pageErrors.join('; ')}`);
  assert.deepEqual(externalRequests, [], `External requests @ ${tag}: ${externalRequests.join('; ')}`);

  await context.close();
  console.log(`  PASS  Capital Quest @ ${tag} (hub, question, correct, wrong, full 10Q round, end, reverse, persistence, back)`);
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
  await checkViewport(browser, baseUrl, { w: 844, h: 390 });
  await checkViewport(browser, baseUrl, { w: 667, h: 375 });
  await checkViewport(browser, baseUrl, { w: 1280, h: 800 });
  console.log('\nAll Capital Quest browser checks passed across 390x844, 844x390, 667x375, and 1280x800.');
} finally {
  await browser.close();
  server.close();
}
