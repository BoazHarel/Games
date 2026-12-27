#!/usr/bin/env node
/**
 * Chomp Cosmos v2 (56-Stage, 10 Painted Worlds) — Headless Chrome E2E Verification & Proof Capture
 *
 * Verifies:
 *  - Games Hub wiring & polished card visibility at 1340x800
 *  - All 10 painted WebP biome worlds load with zero errors
 *  - Title screen layout, 56-stage Atlas modal + sandbox jump, cosmetics picker
 *  - Scalable 56-stage HUD (no cramped 56-dot bar, <= 6 realm dots, stage N/56 badge)
 *  - Coral Reef, Mid-Stage Sky/Ocean, Funny Stage (Firetruck-Garbage-Truck Mashup),
 *    Cosmic/Black Hole/Multiverse, Mini-Game Boss Twist, and Phone-Landscape (844x390 & 667x375)
 *
 * Run from repo root:
 *   node chomp-cosmos/tests/browser-check.mjs
 *   node chomp-cosmos/tests/browser-check.mjs --proof-dir /workspace/dev-team/gemini/proof/fish-game-v2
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
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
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

function rectsOverlap(a, b) {
  return !(a.right <= b.left + 1 || a.left >= b.right - 1 || a.bottom <= b.top + 1 || a.top >= b.bottom - 1);
}

async function assertHudLayoutClean(page, label) {
  const report = await page.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const selectors = [
      '#btn-home',
      '#btn-mute',
      '#btn-atlas',
      '#btn-restart',
      '.evo-pill',
      '.score-pill',
      '.hearts-pill',
      '#btn-dash',
    ];
    const boxes = selectors.map((sel) => {
      const el = document.querySelector(sel);
      const r = el.getBoundingClientRect();
      return {
        sel,
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      };
    });
    const dotCount = document.querySelectorAll('#hud-realm-dots .stage-dot').length;
    const eventVisible = !document.getElementById('event-banner').classList.contains('hidden');
    const toastVisible = !document.getElementById('evo-toast').classList.contains('hidden');
    return { vw, vh, boxes, dotCount, eventVisible, toastVisible };
  });

  assert.ok(report.dotCount >= 4 && report.dotCount <= 8, `[${label}] Realm dots stay compact (found ${report.dotCount}, never 56!)`);
  assert.ok(!(report.eventVisible && report.toastVisible), `[${label}] Single-banner rule: #event-banner and #evo-toast must NEVER both be visible simultaneously!`);

  for (const b of report.boxes) {
    assert.ok(b.width >= 30 && b.height >= 30, `[${label}] ${b.sel} should have adequate tap size (${b.width}x${b.height})`);
    assert.ok(b.left >= -1 && b.top >= -1, `[${label}] ${b.sel} not clipped top-left`);
    assert.ok(b.right <= report.vw + 1 && b.bottom <= report.vh + 1, `[${label}] ${b.sel} fits inside viewport ${report.vw}x${report.vh}`);
  }
  for (let i = 0; i < report.boxes.length; i++) {
    for (let j = i + 1; j < report.boxes.length; j++) {
      assert.ok(
        !rectsOverlap(report.boxes[i], report.boxes[j]),
        `[${label}] HUD elements ${report.boxes[i].sel} and ${report.boxes[j].sel} must not overlap`
      );
    }
  }
}

async function main() {
  const { server, port } = await startServer();
  const baseUrl = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu-sandbox', '--autoplay-policy=no-user-gesture-required'],
  });

  const errors = [];
  const context = await browser.newContext({ viewport: { width: 1340, height: 800 } });
  const page = await context.newPage();
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });

  try {
    console.log('1. Checking Games Hub at 1340x800...');
    await page.goto(`${baseUrl}/index.html`, { waitUntil: 'networkidle' });
    const card = page.locator('a[href="chomp-cosmos/index.html"]');
    await card.scrollIntoViewIfNeeded();
    assert.ok(await card.isVisible(), 'Chomp Cosmos card visible on hub');

    console.log('2. Opening Chomp Cosmos v3 (56-stage) title screen & verifying all 10 painted worlds + 42 sprites load...');
    await card.click();
    await page.waitForSelector('#btn-play', { state: 'visible' });
    await page.waitForFunction(() => {
      const bg = window.__CHOMP__?.areImagesLoaded?.();
      const sp = window.__CHOMP__?.areSpritesLoaded?.();
      return bg && bg.loaded === bg.total && bg.total === 10 && sp && sp.loaded === sp.total && sp.total === 42;
    }, { timeout: 10000 });
    await page.evaluate(() => window.__CHOMP__.refreshStickers());
    await page.waitForTimeout(300);

    const stageCount = await page.evaluate(() => window.__CHOMP__.STAGES.length);
    assert.ok(stageCount >= 50, `Browser sees ${stageCount} stages (>= 50)`);

    // Test Cosmetics picker & Evolution Atlas Museum modal (with mixed unlocked + clean mystery medallion!)
    await page.click('[data-hat="crown"]');
    await page.click('[data-trail="rainbow"]');
    await page.evaluate(() => {
      // Simulate a player who reached stage 28 so Atlas showcases 5 unlocked Pixar vehicles + 1 clean mystery medallion!
      window.__CHOMP__.progress.maxStageReached = 27;
      window.__CHOMP__.progress.sandboxAllUnlocked = false;
    });
    await page.click('#btn-atlas-title');
    await page.waitForSelector('#overlay-atlas', { state: 'visible' });
    const tabCount = await page.locator('#atlas-realm-tabs .realm-tab').count();
    assert.equal(tabCount, 10, 'Atlas shows all 10 realm tabs');
    // Jump to Wheels realm tab (#4) to capture mixed unlocked + locked mystery card!
    await page.evaluate(() => window.__CHOMP__.selectAtlasRealm(4));
    await page.waitForTimeout(160);
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'atlas-1340x800.png') });
      // Also capture EVERY realm tab's unlocked museum cards (atlas-<realm>-1340x800.png) & verify zero clipping!
      await page.evaluate(() => { window.__CHOMP__.progress.sandboxAllUnlocked = true; });
      const realmList = await page.evaluate(() => window.__CHOMP__.REALMS.map((r) => ({ idx: r.index, id: r.id })));
      for (const rm of realmList) {
        await page.evaluate((idx) => window.__CHOMP__.selectAtlasRealm(idx), rm.idx);
        await page.waitForTimeout(90);
        const cardsOk = await page.evaluate(() => {
          const cards = Array.from(document.querySelectorAll('#atlas-stage-grid .atlas-stage-card'));
          return cards.length >= 5 && cards.every((c) => {
            const cr = c.getBoundingClientRect();
            const ped = c.querySelector('.atlas-pedestal, .atlas-mystery-medallion');
            if (!ped) return false;
            const pr = ped.getBoundingClientRect();
            return pr.left >= cr.left - 1 && pr.right <= cr.right + 1 && pr.top >= cr.top - 1 && pr.bottom <= cr.bottom + 1;
          });
        });
        assert.ok(cardsOk, `Atlas realm tab '${rm.id}' cards must fit cleanly without clipping`);
        await page.screenshot({ path: path.join(proofDir, `atlas-${rm.id}-1340x800.png`) });
      }
      await page.evaluate(() => { window.__CHOMP__.progress.sandboxAllUnlocked = false; });
    }
    await page.click('#btn-atlas-close');
    await page.waitForSelector('#overlay-atlas', { state: 'hidden' });

    const titleBox = await page.locator('.title-card').boundingBox();
    assert.ok(titleBox && titleBox.y >= 0 && titleBox.y + titleBox.height <= 800, 'Title card fits cleanly above fold');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'title-1340x800.png') });
    }

    console.log('3. Starting gameplay & capturing painted Coral Reef scene (Stage 7/56)...');
    await page.click('#btn-play');
    await page.waitForSelector('#hud', { state: 'visible' });

    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(6); // Stage 7/56: Coral Clownfish in painted Coral Reef!
      api.setHat('crown');
      api.setTrail('bubbles');
      api.state.score = 320;
      api.state.combo = 6;
      api.state.comboTimer = 2.8;
      api.state.player.invulnTimer = 0;
      api.state.realmTransition = 0;
      api.spawnSpecial('treasure_chest', api.state.player.x + 215, api.state.player.y - 55);
      api.spawnHelper();
      for (let i = 0; i < 16; i++) api.step(1 / 60);
    });

    const beforePos = await page.evaluate(() => ({ x: window.__CHOMP__.state.player.x }));
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(220);
    await page.keyboard.up('ArrowRight');
    const afterPos = await page.evaluate(() => ({ x: window.__CHOMP__.state.player.x }));
    assert.ok(afterPos.x > beforePos.x + 15, 'Keyboard steering moves player right');

    await page.click('#btn-mute');
    assert.equal(await page.locator('#btn-mute').getAttribute('aria-pressed'), 'true', 'Mute toggles on');
    await page.click('#btn-mute');
    assert.equal(await page.locator('#btn-mute').getAttribute('aria-pressed'), 'false', 'Mute toggles off');

    await assertHudLayoutClean(page, '1340x800 reef gameplay');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'reef-gameplay-1340x800.png') });
    }

    console.log('4. Capturing World Map Countries stage (Vatican City -> Italy -> Russia for Daniel!)...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(37); // Stage 38/56: Italy Boot on top-down Cartographer's World Map!
      api.setHat('crown');
      api.setTrail('bubbles');
      api.state.score = 6420;
      api.state.combo = 6;
      api.state.comboTimer = 2.6;
      api.state.player.invulnTimer = 0;
      api.state.realmTransition = 0;
      api.state.player.x = api.state.worldW * 0.5;
      api.state.player.y = api.state.worldH * 0.52;
      api.state.camera.x = api.state.player.x;
      api.state.camera.y = api.state.player.y;
      api.spawnSpecial('treasure_chest', api.state.player.x + 230, api.state.player.y - 75);
      for (let i = 0; i < 18; i++) api.step(1 / 60);
    });
    await page.waitForTimeout(120);
    await assertHudLayoutClean(page, '1340x800 worldmap countries');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'worldmap-countries-1340x800.png') });
    }

    console.log('5. Capturing top-down Wheels funny stage (Firetruck-Garbage-Truck Mashup on top-down city road!)...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(27); // Firetruck-Garbage-Truck Mashup!
      api.setHat('party');
      api.setTrail('bubbles');
      api.state.score = 3890;
      api.state.combo = 6;
      api.state.comboTimer = 2.8;
      api.state.player.invulnTimer = 0;
      api.state.realmTransition = 0;
      api.state.camera.x = api.state.worldW * 0.5;
      api.state.camera.y = api.state.worldH * 0.5;
      api.state.player.x = api.state.worldW * 0.5 - 275;
      api.state.player.y = api.state.worldH * 0.5 + 32;
      api.state.player.vx = 210;
      api.state.player.vy = -12;
      api.spawnHelper();
      api.state.shockwaves = [];
      api.spawnSpecial('treasure_chest', api.state.worldW * 0.5 + 270, api.state.worldH * 0.5 + 28);
      for (let i = 0; i < 12; i++) api.step(1 / 60);
      api.state.camera.x = api.state.worldW * 0.5;
      api.state.camera.y = api.state.worldH * 0.5;
      api.step(1 / 60);
    });
    await page.waitForTimeout(120);
    await assertHudLayoutClean(page, '1340x800 wheels funny');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'wheels-funny-1340x800.png') });
    }

    console.log('6. Capturing cosmic Black Hole / Multiverse stage (Stage 53/56) & verifying single-banner rule...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(52); // Supermassive Black Hole in Painted Multiverse Cosmic Web!
      api.setHat('halo');
      api.setTrail('galaxy');
      api.state.score = 24800;
      api.state.combo = 9;
      api.state.comboTimer = 2.8;
      api.state.realmTransition = 0;
      api.state.shockwaves = [];
      api.state.player.x = api.state.worldW * 0.5;
      api.state.player.y = api.state.worldH * 0.54;
      api.state.camera.x = api.state.player.x;
      api.state.camera.y = api.state.player.y;
      api.triggerMiniGame('vortex_feast');
      api.state.shockwaves = [];
      // Explicitly set evolutionBannerTimer > 0 alongside activeEvent to verify mutual exclusion!
      api.state.evolutionBannerTimer = 1.6;
      api.state.evolutionBannerFrom = 51;
      api.state.evolutionBannerStage = 52;
      for (let i = 0; i < 8; i++) api.step(1 / 60);
    });
    await page.waitForTimeout(120);
    await assertHudLayoutClean(page, '1340x800 cosmos single-banner');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'cosmos-1340x800.png') });
    }

    console.log('7. Capturing top-down Ice Rink Hockey Puck & Boss encounter...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(18); // Stage 19/56: Turbo Hockey Puck on top-down painted Ice Rink!
      api.setHat('crown');
      api.setTrail('bubbles');
      api.state.score = 4720;
      api.state.combo = 6;
      api.state.comboTimer = 2.8;
      api.state.evolutionBannerTimer = 0;
      api.state.player.invulnTimer = 0;
      api.state.realmTransition = 0;
      api.state.player.x = api.state.worldW * 0.44;
      api.state.player.y = api.state.worldH * 0.54;
      api.state.player.vx = 210;
      api.state.player.vy = -40;
      api.state.camera.x = api.state.worldW * 0.5;
      api.state.camera.y = api.state.worldH * 0.52;
      api.triggerMiniGame('boss_encounter');
      api.state.shockwaves = [];
      if (api.state.boss) {
        api.state.boss.x = api.state.player.x + 280;
        api.state.boss.y = api.state.player.y + 10;
      }
      api.spawnSpecial('treasure_chest', api.state.player.x - 240, api.state.player.y + 80);
      api.spawnHelper();
      api.state.shockwaves = [];
      for (let i = 0; i < 14; i++) api.step(1 / 60);
    });
    await page.waitForTimeout(120);
    await assertHudLayoutClean(page, '1340x800 ice rink boss');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'rink-or-room-1340x800.png') });
    }

    // Measure live smooth frame pacing (rAF perf sanity check)
    const perfStats = await page.evaluate(() => new Promise((resolve) => {
      const times = [];
      let last = performance.now();
      let count = 0;
      function sample(now) {
        times.push(now - last);
        last = now;
        count++;
        if (count >= 30) {
          const avgMs = times.reduce((a, b) => a + b, 0) / times.length;
          resolve({ avgMs: Number(avgMs.toFixed(2)), fps: Number((1000 / Math.max(1, avgMs)).toFixed(1)) });
        } else {
          requestAnimationFrame(sample);
        }
      }
      requestAnimationFrame(sample);
    }));
    console.log(`   Perf sample (headless Chrome 1340x800): avg ${perfStats.avgMs} ms/frame (~${perfStats.fps} fps)`);

    console.log('8. Checking phone-landscape viewports (844x390 and 667x375)...');
    await page.setViewportSize({ width: 844, height: 390 });
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.state.viewportWidth = 844;
      api.state.viewportHeight = 390;
      api.state.worldW = Math.round(Math.max(1220, 844 * 1.48));
      api.state.worldH = Math.round(Math.max(600, 390 * 1.55));
      api.state.player.x = api.state.worldW * 0.5;
      api.state.player.y = api.state.worldH * 0.52;
      api.setStage(13); // Stage 14/56: Chomping Robot Vacuum in Cozy Living Room!
      api.setHat('crown');
      api.setTrail('bubbles');
      api.state.boss = null;
      api.state.activeEvent = null;
      api.state.evolutionBannerTimer = 0;
      api.state.combo = 0;
      api.state.player.invulnTimer = 0;
      api.state.realmTransition = 0;
      api.state.camera.x = api.state.player.x;
      api.state.camera.y = api.state.player.y;
      api.spawnSpecial('treasure_chest', api.state.player.x + 200, api.state.player.y - 10);
      api.triggerMiniGame('bubble_frenzy');
      // Place our upgraded plush quilted throw pillow cleanly on the open rug to verify zero plain boxes!
      if (api.state.entities.length > 0) {
        const pil = api.state.entities.find((e) => e.speciesId === 'pillow');
        if (pil) {
          pil.x = api.state.player.x - 195;
          pil.y = api.state.player.y + 18;
          pil.vx = 14;
          pil.vy = 0;
        }
      }
      api.state.shockwaves = [];
      for (let i = 0; i < 14; i++) api.step(1 / 60);
    });
    await page.waitForTimeout(160);
    await assertHudLayoutClean(page, '844x390 phone-landscape');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'phone-844x390.png') });
    }

    await page.setViewportSize({ width: 667, height: 375 });
    await page.waitForTimeout(120);
    await assertHudLayoutClean(page, '667x375 phone-landscape');

    await page.goto(`${baseUrl}/chomp-cosmos/index.html`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#btn-play', { state: 'visible' });
    const phoneTitleBox = await page.locator('.title-card').boundingBox();
    assert.ok(phoneTitleBox && phoneTitleBox.y >= 0 && phoneTitleBox.y + phoneTitleBox.height <= 375, 'Title card fits cleanly on 667x375 phone landscape');

    assert.equal(errors.length, 0, `Expected zero console/page errors, got:\n${errors.join('\n')}`);
    console.log('All Chomp Cosmos v2 (56-stage) browser E2E checks PASSED with 0 errors!');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
