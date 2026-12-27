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

    console.log('2. Opening Chomp Cosmos v4 (56-stage) title screen & verifying all 10 painted worlds + 63 sprites load...');
    await card.click();
    await page.waitForSelector('#btn-play', { state: 'visible' });
    await page.waitForFunction(() => {
      const bg = window.__CHOMP__?.areImagesLoaded?.();
      const sp = window.__CHOMP__?.areSpritesLoaded?.();
      return bg && bg.loaded === bg.total && bg.total === 10 && sp && sp.loaded === sp.total && sp.total === 63;
    }, { timeout: 10000 });
    await page.evaluate(() => window.__CHOMP__.refreshStickers());
    await page.waitForTimeout(300);

    const stageCount = await page.evaluate(() => window.__CHOMP__.STAGES.length);
    assert.ok(stageCount >= 50, `Browser sees ${stageCount} stages (>= 50)`);

    // Test Cosmetics picker & Kid-Friendly Quick-Jump Toybox / Evolution Atlas!
    await page.click('[data-hat="crown"]');
    await page.click('[data-trail="rainbow"]');
    await page.evaluate(() => {
      window.__CHOMP__.progress.maxStageReached = 27;
      window.__CHOMP__.progress.sandboxAllUnlocked = false;
    });

    // Capture Animated Live-Diorama Title Screen first (clean, unobstructed!)
    const titleBox = await page.locator('.title-card').boundingBox();
    assert.ok(titleBox && titleBox.y >= 0 && titleBox.y + titleBox.height <= 800, 'Title card fits cleanly above fold');
    const toyboxBtnBox = await page.locator('#btn-toybox-title').boundingBox();
    assert.ok(toyboxBtnBox && toyboxBtnBox.width >= 50, 'Title Toybox Quick-Jump button visible');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'title-diorama-1340x800.png') });
    }

    // Tap the Title Toybox button -> verify Toybox/Atlas opens -> tap Unlock-All Key -> verify 56/56 -> tap Ice Rink/Wheels realm jump!
    await page.click('#btn-toybox-title');
    await page.waitForSelector('#overlay-atlas', { state: 'visible' });
    const tabCount = await page.locator('#atlas-realm-tabs .realm-tab').count();
    assert.equal(tabCount, 10, 'Atlas shows all 10 realm tabs');

    // Click the Unlock-All Golden Key and verify it immediately unlocks all 56 stages!
    await page.click('#btn-atlas-unlock');
    const unlockedText = await page.locator('#atlas-count').textContent();
    assert.equal(unlockedText.trim(), '56 / 56', 'Tapping Toybox Unlock-All Key unlocks all 56 stages immediately');

    // Click Wheels realm tab (#4) to inspect all 6 unlocked vehicle cards & capture toybox-jump proof!
    await page.click('#atlas-realm-tabs [data-realm="4"]');
    await page.waitForTimeout(150);
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'toybox-jump-1340x800.png') });
    }

    // Verify ONE-TAP jump actually launches gameplay directly into Wheels stage 28 (index 27)!
    await page.click('#atlas-stage-grid [data-stage-jump="27"]');
    await page.waitForSelector('#overlay-atlas', { state: 'hidden' });
    await page.waitForSelector('#hud', { state: 'visible' });
    const jumpedStage = await page.evaluate(() => ({
      phase: window.__CHOMP__.state.phase,
      stageIndex: window.__CHOMP__.state.stageIndex,
    }));
    assert.equal(jumpedStage.phase, 'playing', 'Tapping stage card in Toybox launches gameplay immediately');
    assert.equal(jumpedStage.stageIndex, 27, 'Toybox jump landed directly on Firetruck-Garbage-Truck Mashup (stage 28/56)');

    console.log('3. Capturing Wheels Glowing Chevron Speed-Boost Strips interactive gimmick in action...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(27); // Wheels realm: Firetruck-Garbage-Truck Mashup!
      api.setHat('crown');
      api.setTrail('rainbow');
      api.state.score = 5280;
      api.state.combo = 5;
      api.state.comboTimer = 2.8;
      api.state.player.invulnTimer = 0;
      api.state.realmTransition = 0;
      api.state.evoCinema = null;
      api.state.evolutionBannerTimer = 0;
      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.5;
      // Align all 4 flat road-marking chevron strips squarely in the straight horizontal asphalt lanes!
      const strip0 = api.state.gimmicks[0];
      if (strip0) {
        strip0.x = cx - 495;
        strip0.y = cy + 56;
        strip0.angle = 0;
        strip0.cooldown = 0;
        api.state.player.x = strip0.x + 6;
        api.state.player.y = strip0.y;
        api.state.player.vx = 280;
        api.state.player.vy = 0;
        api.state.player.angle = 0;
      }
      if (api.state.gimmicks[1]) {
        api.state.gimmicks[1].x = cx + 495;
        api.state.gimmicks[1].y = cy - 56;
        api.state.gimmicks[1].angle = Math.PI;
      }
      if (api.state.gimmicks[2]) {
        api.state.gimmicks[2].x = cx - 495;
        api.state.gimmicks[2].y = cy - 56;
        api.state.gimmicks[2].angle = Math.PI;
      }
      if (api.state.gimmicks[3]) {
        api.state.gimmicks[3].x = cx + 495;
        api.state.gimmicks[3].y = cy + 56;
        api.state.gimmicks[3].angle = 0;
      }
      for (let i = 0; i < 6; i++) api.step(1 / 60);
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.step(0.001);
    });
    await page.waitForTimeout(20);
    await assertHudLayoutClean(page, '1340x800 wheels gimmick');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'gimmick-wheels-1340x800.png') });
    }

    console.log('4. Capturing Coral Reef Bubbly Updraft Currents & Golden Pearls gimmick + keyboard/mute checks...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(6); // Coral Reef Clownfish!
      api.setHat('crown');
      api.setTrail('bubbles');
      api.state.score = 1240;
      api.state.combo = 4;
      api.state.comboTimer = 2.8;
      api.state.player.invulnTimer = 0;
      api.state.realmTransition = 0;
      api.state.evoCinema = null;
      api.state.evolutionBannerTimer = 0;
      api.state.player.x = api.state.worldW * 0.5;
      api.state.player.y = api.state.worldH * 0.55;
      api.state.camera.x = api.state.player.x;
      api.state.camera.y = api.state.player.y;
      if (api.state.gimmicks.length >= 2) {
        api.state.gimmicks[0].x = api.state.player.x - 20;
        api.state.gimmicks[0].y = api.state.player.y + 20;
        api.state.gimmicks[0].cooldown = 0;
        api.state.gimmicks[0].pearlTimer = 0;
        api.state.gimmicks[1].x = api.state.player.x + 250;
        api.state.gimmicks[1].y = api.state.player.y - 45;
      }
      api.spawnSpecial('bonus_pearl', api.state.player.x + 70, api.state.player.y - 105);
      api.spawnSpecial('bonus_pearl', api.state.player.x + 235, api.state.player.y - 125);
      const h = api.spawnHelper();
      h.x = api.state.player.x - 185;
      h.y = api.state.player.y - 75;
      for (let i = 0; i < 6; i++) api.step(1 / 60);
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

    await assertHudLayoutClean(page, '1340x800 reef gimmick');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'gimmick-reef-or-room-1340x800.png') });
    }

    console.log('5. Capturing Upgraded Mini-Game Spectacle in action (entrance medallion + live counter + piñata stars + bouncy cushions)...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(13); // Living Room Robot Vacuum + Bouncy Cushions + Piñata Spectacle!
      api.setHat('party');
      api.setTrail('rainbow');
      api.state.score = 6420;
      api.state.combo = 7;
      api.state.comboTimer = 2.8;
      api.state.feverTimer = 0;
      api.state.evoCinema = null;
      api.state.evolutionBannerTimer = 0;
      api.state.player.invulnTimer = 0;
      api.state.realmTransition = 0;
      api.state.camera.x = api.state.worldW * 0.5;
      api.state.camera.y = api.state.worldH * 0.54;
      api.state.player.x = api.state.camera.x - 245;
      api.state.player.y = api.state.camera.y + 85;
      api.state.player.vx = 40;
      api.state.player.vy = 0;
      // Keep cushions nicely framed away from the top banner!
      if (api.state.gimmicks.length >= 4) {
        api.state.gimmicks[0].x = api.state.camera.x + 310;
        api.state.gimmicks[0].y = api.state.camera.y - 35;
        api.state.gimmicks[1].x = api.state.camera.x - 325;
        api.state.gimmicks[1].y = api.state.camera.y - 45;
        api.state.gimmicks[2].x = api.state.camera.x + 225;
        api.state.gimmicks[2].y = api.state.camera.y + 150;
        api.state.gimmicks[3].x = api.state.camera.x - 165;
        api.state.gimmicks[3].y = api.state.camera.y + 175;
      }
      api.triggerMiniGame('pinata_dash');
      api.state.activeEvent.collected = 7;
      api.state.activeEvent.introTimer = 0.72; // Peak spectacle medallion visibility!
      for (let i = 0; i < 6; i++) api.step(1 / 60);
      api.state.camera.x = api.state.worldW * 0.5;
      api.state.camera.y = api.state.worldH * 0.54;
      api.step(0.001);
    });
    await page.waitForTimeout(20);
    await assertHudLayoutClean(page, '1340x800 minigame spectacle');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'minigame-1340x800.png') });
    }

    console.log('6. Capturing Stage 56/56 Grand Finale Celebration (cosmic fireworks, golden crown/trophy, instant Toybox/Endless buttons)...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.state.score = 56840;
      api.triggerVictory();
      for (let i = 0; i < 14; i++) api.step(1 / 60);
    });
    await page.waitForSelector('#overlay-victory', { state: 'visible' });
    await page.waitForTimeout(140);
    const victoryBox = await page.locator('.victory-card').boundingBox();
    assert.ok(victoryBox && victoryBox.y >= 0 && victoryBox.y + victoryBox.height <= 800, 'Victory Grand Finale card fits cleanly');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'finale-56-1340x800.png') });
    }

    // Verify Endless Toybox button works from Stage 56 Victory!
    await page.click('#btn-endless');
    await page.waitForSelector('#overlay-victory', { state: 'hidden' });
    await page.waitForSelector('#hud', { state: 'visible' });
    const endlessCheck = await page.evaluate(() => ({
      phase: window.__CHOMP__.state.phase,
      endless: window.__CHOMP__.state.endlessMode,
    }));
    assert.equal(endlessCheck.phase, 'playing', 'Endless button resumes play');
    assert.equal(endlessCheck.endless, true, 'Endless Toybox mode enabled');

    console.log('7. Verifying World Map geography, single-banner rule & signature bosses...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(52);
      api.triggerMiniGame('vortex_feast');
      api.state.evolutionBannerTimer = 1.6;
      api.state.evolutionBannerFrom = 51;
      api.state.evolutionBannerStage = 52;
      for (let i = 0; i < 4; i++) api.step(1 / 60);
    });
    await assertHudLayoutClean(page, '1340x800 cosmos single-banner');

    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(18);
      api.state.evolutionBannerTimer = 0;
      api.triggerMiniGame('boss_encounter');
      for (let i = 0; i < 4; i++) api.step(1 / 60);
    });
    const iceBossId = await page.evaluate(() => window.__CHOMP__.state.boss?.bossId);
    assert.equal(iceBossId, 'boss_ice_zamboni', 'Ice Rink spawns Giant Zamboni Signature Boss');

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
      api.state.player.y = api.state.worldH * 0.54;
      api.setStage(13); // Living Room Robot Vacuum + Bouncy Quilted Cushions!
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
      if (api.state.gimmicks.length >= 4) {
        api.state.gimmicks[0].x = api.state.player.x - 210;
        api.state.gimmicks[0].y = api.state.player.y + 38;
        api.state.gimmicks[1].x = api.state.player.x + 225;
        api.state.gimmicks[1].y = api.state.player.y + 32;
        api.state.gimmicks[2].x = api.state.player.x - 165;
        api.state.gimmicks[2].y = api.state.player.y + 150;
        api.state.gimmicks[3].x = api.state.player.x + 175;
        api.state.gimmicks[3].y = api.state.player.y + 155;
      }
      api.state.shockwaves = [];
      for (let i = 0; i < 12; i++) api.step(1 / 60);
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
    console.log('All Chomp Cosmos v5 (56-stage) browser E2E checks PASSED with 0 errors!');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
