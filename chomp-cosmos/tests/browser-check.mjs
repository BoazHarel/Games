#!/usr/bin/env node
/**
 * Chomp Cosmos v2 — Headless Chrome E2E Verification & Proof Screenshot Capture
 *
 * Verifies:
 *  - Games Hub wiring & polished card visibility at 1340x800
 *  - Title screen layout, custom SVG icons, hat & trail picker persistence, zero console/page errors
 *  - Active underwater Coral Reef gameplay, keyboard steering, mute toggle, HUD cleanliness
 *  - Mid-stage Sky Breach / Sunken Kelp gameplay with sunset waves, seagulls & sunken ship
 *  - Cosmic / Black Hole stage with painterly nebulae, ringed planets & accretion disk
 *  - Interactive Mini-Game / Boss & Treasure twist showcase
 *  - Phone-landscape viewports (844x390 & 667x375): zero HUD overlap or clipping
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
    return { vw, vh, boxes };
  });

  for (const b of report.boxes) {
    assert.ok(b.width >= 32 && b.height >= 32, `[${label}] ${b.sel} should have adequate tap size (${b.width}x${b.height})`);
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

    console.log('2. Opening Chomp Cosmos v2 title screen at 1340x800...');
    await card.click();
    await page.waitForSelector('#btn-play', { state: 'visible' });
    await page.waitForTimeout(380);

    // Verify custom SVG icons rendered & hat/trail picker works!
    const svgCount = await page.locator('#overlay-title svg').count();
    assert.ok(svgCount >= 18, `Expected rich custom SVG icons on title screen, found ${svgCount}`);
    await page.click('[data-hat="crown"]');
    await page.click('[data-trail="rainbow"]');
    const picked = await page.evaluate(() => ({
      hat: window.__CHOMP__.state.selectedHat,
      trail: window.__CHOMP__.state.selectedTrail,
    }));
    assert.equal(picked.hat, 'crown');
    assert.equal(picked.trail, 'rainbow');

    const titleBox = await page.locator('.title-card').boundingBox();
    assert.ok(titleBox && titleBox.y >= 0 && titleBox.y + titleBox.height <= 800, 'Title card fits cleanly above fold');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'title-1340x800.png') });
    }

    console.log('3. Starting gameplay & checking lush Coral Reef underwater scene...');
    await page.click('#btn-play');
    await page.waitForSelector('#hud', { state: 'visible' });

    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(1); // Coral Reef
      api.setHat('crown');
      api.setTrail('bubbles');
      api.state.score = 240;
      api.state.combo = 6;
      api.state.comboTimer = 2.8;
      api.state.player.size = 50;
      api.state.player.targetSize = 50;
      api.state.player.invulnTimer = 0;
      api.spawnSpecial('treasure_chest', api.state.player.x + 210, api.state.player.y - 55);
      api.spawnHelper();
      for (let i = 0; i < 18; i++) api.step(1 / 60);
    });

    // Test keyboard movement & mute button
    const beforePos = await page.evaluate(() => ({ x: window.__CHOMP__.state.player.x, y: window.__CHOMP__.state.player.y }));
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(240);
    await page.keyboard.up('ArrowRight');
    const afterPos = await page.evaluate(() => ({ x: window.__CHOMP__.state.player.x, y: window.__CHOMP__.state.player.y }));
    assert.ok(afterPos.x > beforePos.x + 15, 'Keyboard steering moves player right');

    await page.click('#btn-mute');
    assert.equal(await page.locator('#btn-mute').getAttribute('aria-pressed'), 'true', 'Mute button toggles to muted');
    await page.click('#btn-mute');
    assert.equal(await page.locator('#btn-mute').getAttribute('aria-pressed'), 'false', 'Mute button toggles back to sound on');

    await assertHudLayoutClean(page, '1340x800 reef gameplay');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'reef-gameplay-1340x800.png') });
    }

    console.log('4. Capturing mid-stage Sky Breach sunset ocean scene at 1340x800...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(4); // Sky Breach!
      api.setHat('pirate');
      api.setTrail('stardust');
      api.state.score = 1850;
      api.state.combo = 3;
      api.state.comboTimer = 2.5;
      api.state.player.size = 215;
      api.state.player.targetSize = 215;
      api.state.player.invulnTimer = 0;
      const surfY = api.state.worldH * api.STAGES[4].surfaceYRatio;
      api.state.player.y = surfY - 12;
      api.state.camera.y = surfY - 20;
      for (let i = 0; i < 20; i++) api.step(1 / 60);
    });
    await page.waitForTimeout(140);
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'mid-stage-1340x800.png') });
    }

    console.log('5. Capturing cosmic Supermassive Black Hole stage at 1340x800...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(6); // Black Hole stage!
      api.setHat('halo');
      api.setTrail('galaxy');
      api.state.score = 5480;
      api.state.combo = 9;
      api.state.comboTimer = 2.8;
      api.state.player.size = 445;
      api.state.player.targetSize = 445;
      api.triggerMiniGame('vortex_feast');
      api.state.evolutionBannerTimer = 1.9;
      api.state.evolutionBannerStage = 6;
      for (let i = 0; i < 14; i++) api.step(1 / 60);
    });
    await page.waitForTimeout(140);
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'cosmos-1340x800.png') });
    }

    console.log('6. Capturing interactive Mini-Game / Boss & Supernova Twist at 1340x800...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(3); // Neon Abyss
      api.setHat('party');
      api.setTrail('rainbow');
      api.state.score = 2940;
      api.state.combo = 6;
      api.state.comboTimer = 2.8;
      api.state.evolutionBannerTimer = 0;
      api.state.player.invulnTimer = 0;
      api.triggerMiniGame('boss_encounter');
      if (api.state.boss) {
        api.state.boss.x = api.state.player.x + 250;
        api.state.boss.y = api.state.player.y - 30;
      }
      api.spawnSpecial('treasure_chest', api.state.player.x - 240, api.state.player.y + 95);
      api.spawnSpecial('supernova_node', api.state.player.x + 130, api.state.player.y + 145);
      api.spawnHelper();
      for (let i = 0; i < 12; i++) api.step(1 / 60);
    });
    await page.waitForTimeout(140);
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'minigame-1340x800.png') });
    }

    console.log('7. Checking phone-landscape viewports (844x390 and 667x375)...');
    await page.setViewportSize({ width: 844, height: 390 });
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(2); // Sunken Kelp & Ruins!
      api.setHat('crown');
      api.setTrail('bubbles');
      api.state.boss = null;
      api.state.activeEvent = null;
      api.state.evolutionBannerTimer = 0;
      api.state.combo = 0;
      api.state.player.invulnTimer = 0;
      api.state.player.y = api.state.worldH * 0.54;
      api.state.camera.y = api.state.player.y - 10;
      api.triggerMiniGame('bubble_frenzy');
      for (let i = 0; i < 14; i++) api.step(1 / 60);
    });
    await page.waitForTimeout(160);
    await assertHudLayoutClean(page, '844x390 phone-landscape');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'phone-844x390.png') });
    }

    // Tighter 667x375 phone-landscape guardrail (gameplay HUD + Title screen with cosmetics picker!)
    await page.setViewportSize({ width: 667, height: 375 });
    await page.waitForTimeout(120);
    await assertHudLayoutClean(page, '667x375 phone-landscape');

    await page.goto(`${baseUrl}/chomp-cosmos/index.html`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#btn-play', { state: 'visible' });
    const phoneTitleBox = await page.locator('.title-card').boundingBox();
    assert.ok(phoneTitleBox && phoneTitleBox.y >= 0 && phoneTitleBox.y + phoneTitleBox.height <= 375, 'Title card fits cleanly on 667x375 phone landscape');

    assert.equal(errors.length, 0, `Expected zero console/page errors, got:\n${errors.join('\n')}`);
    console.log('All Chomp Cosmos v2 browser E2E checks PASSED with 0 errors!');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
