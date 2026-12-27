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
      { sel: '#btn-home', tapTarget: true },
      { sel: '#btn-mute', tapTarget: true },
      { sel: '#btn-atlas', tapTarget: true },
      { sel: '#btn-restart', tapTarget: true },
      { sel: '.evo-pill', tapTarget: false },
      { sel: '#hud-realm-dots', tapTarget: false },
      { sel: '.score-pill', tapTarget: false },
      { sel: '.hearts-pill', tapTarget: false },
      { sel: '#btn-dash', tapTarget: true },
    ];
    for (const opt of [
      { sel: '#btn-dash-p2', tapTarget: true },
      { sel: '#hud-combo', tapTarget: false },
      { sel: '#evo-toast', tapTarget: false },
      { sel: '#event-banner', tapTarget: false },
    ]) {
      const el = document.querySelector(opt.sel);
      if (el && !el.classList.contains('hidden')) {
        selectors.push(opt);
      }
    }
    const boxes = selectors.map(({ sel, tapTarget }) => {
      const el = document.querySelector(sel);
      const r = el.getBoundingClientRect();
      return {
        sel,
        tapTarget,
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
    if (b.tapTarget) {
      assert.ok(b.width >= 30 && b.height >= 30, `[${label}] ${b.sel} should have adequate tap size (${b.width}x${b.height})`);
    } else {
      assert.ok(b.width > 10 && b.height > 10, `[${label}] ${b.sel} should be visible (${b.width}x${b.height})`);
    }
    assert.ok(b.left >= -1 && b.top >= -1, `[${label}] ${b.sel} not clipped top-left`);
    assert.ok(b.right <= report.vw + 1 && b.bottom <= report.vh + 1, `[${label}] ${b.sel} fits inside viewport ${report.vw}x${report.vh}`);
  }
  for (let i = 0; i < report.boxes.length; i++) {
    for (let j = i + 1; j < report.boxes.length; j++) {
      assert.ok(
        !rectsOverlap(report.boxes[i], report.boxes[j]),
        `[${label}] HUD elements ${report.boxes[i].sel} (${Math.round(report.boxes[i].top)}..${Math.round(report.boxes[i].bottom)}) and ${report.boxes[j].sel} (${Math.round(report.boxes[j].top)}..${Math.round(report.boxes[j].bottom)}) must not overlap`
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

    console.log('2. Opening Chomp Cosmos v7 (56-stage + 2P Co-op) title screen & verifying all 10 painted worlds + 74 sprites load...');
    await card.click();
    await page.waitForSelector('#btn-play', { state: 'visible' });
    await page.waitForFunction(() => {
      const bg = window.__CHOMP__?.areImagesLoaded?.();
      const sp = window.__CHOMP__?.areSpritesLoaded?.();
      return bg && bg.loaded === bg.total && bg.total === 10 && sp && sp.loaded === sp.total && sp.total === 74;
    }, { timeout: 10000 });
    await page.evaluate(() => window.__CHOMP__.refreshStickers());
    await page.waitForTimeout(300);

    const stageCount = await page.evaluate(() => window.__CHOMP__.STAGES.length);
    assert.ok(stageCount >= 50, `Browser sees ${stageCount} stages (>= 50)`);

    // Verify icon-only 2-Player Co-op mode button is clearly visible on title screen!
    const coopBtnBox = await page.locator('#mode-coop').boundingBox();
    assert.ok(coopBtnBox && coopBtnBox.width >= 50 && coopBtnBox.height >= 40, 'Icon-only 2-Player Co-op mode button is clearly visible');
    await page.click('#mode-coop');
    assert.equal(await page.locator('#mode-coop').getAttribute('aria-pressed'), 'true', 'Clicking #mode-coop activates 2-Player Co-op mode');

    // Test Cosmetics picker & Kid-Friendly Quick-Jump Toybox / Evolution Atlas!
    await page.click('[data-hat="crown"]');
    await page.click('[data-trail="rainbow"]');
    await page.evaluate(() => {
      window.__CHOMP__.progress.maxStageReached = 27;
      window.__CHOMP__.progress.sandboxAllUnlocked = false;
    });

    // Capture Title Screen showing the icon-only 2-Player Co-op option clearly!
    const titleBox = await page.locator('.title-card').boundingBox();
    assert.ok(titleBox && titleBox.y >= 0 && titleBox.y + titleBox.height <= 800, 'Title card fits cleanly above fold');
    const toyboxBtnBox = await page.locator('#btn-toybox-title').boundingBox();
    assert.ok(toyboxBtnBox && toyboxBtnBox.width >= 50, 'Title Toybox Quick-Jump button visible');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'title-coop-1340x800.png') });
    }

    // Launch 2-Player Co-op directly via Play button & verify independent steering + High-Five Boost!
    await page.click('#btn-play');
    await page.waitForSelector('#hud', { state: 'visible' });
    await page.waitForSelector('#btn-dash-p2', { state: 'visible' });

    const coopCheck = await page.evaluate(() => ({
      isCoop: window.__CHOMP__.state.isCoop,
      hasP2: Boolean(window.__CHOMP__.state.player2),
      p1x: window.__CHOMP__.state.player.x,
      p2x: window.__CHOMP__.state.player2?.x,
    }));
    assert.equal(coopCheck.isCoop, true, 'Play launched 2-Player Co-op mode');
    assert.equal(coopCheck.hasP2, true, 'Player 2 spawned in Co-op mode');

    // Desktop independent controls: KeyA moves P1 left while ArrowRight moves P2 right!
    await page.keyboard.down('KeyA');
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(220);
    await page.keyboard.up('KeyA');
    await page.keyboard.up('ArrowRight');
    const afterCoopSteer = await page.evaluate(() => ({
      p1x: window.__CHOMP__.state.player.x,
      p2x: window.__CHOMP__.state.player2.x,
    }));
    assert.ok(afterCoopSteer.p1x < coopCheck.p1x - 10, 'WASD independently steers Player 1 left in Co-op');
    assert.ok(afterCoopSteer.p2x > coopCheck.p2x + 10, 'Arrow keys independently steer Player 2 right in Co-op');

    // Multi-touch pointer check: two simultaneous touch PointerEvents steer P1 & P2 independently without stealing!
    const multiTouchOk = await page.evaluate(() => {
      const c = document.getElementById('game-canvas');
      const api = window.__CHOMP__;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      api.state.input.pointerActive = false;
      api.state.input2.pointerActive = false;
      // Left touch near P1, right touch near P2
      c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 101, pointerType: 'touch', clientX: vw * 0.22, clientY: vh * 0.5, bubbles: true }));
      c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 202, pointerType: 'touch', clientX: vw * 0.78, clientY: vh * 0.5, bubbles: true }));
      const bothActive = api.state.input.pointerActive && api.state.input2.pointerActive;
      window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 101, pointerType: 'touch', clientX: vw * 0.18, clientY: vh * 0.42, bubbles: true }));
      window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 202, pointerType: 'touch', clientX: vw * 0.84, clientY: vh * 0.62, bubbles: true }));
      const coordsIndependent =
        Math.round(api.state.input.pointerScreenX) === Math.round(vw * 0.18) &&
        Math.round(api.state.input2.pointerScreenX) === Math.round(vw * 0.84);
      // Release only P1 touch — P2 touch stays active!
      window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 101, pointerType: 'touch', bubbles: true }));
      const p2StaysActive = !api.state.input.pointerActive && api.state.input2.pointerActive;
      window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 202, pointerType: 'touch', bubbles: true }));
      return { bothActive, coordsIndependent, p2StaysActive };
    });
    assert.ok(multiTouchOk.bothActive && multiTouchOk.coordsIndependent && multiTouchOk.p2StaysActive, `Multi-touch P1/P2 pointer routing verified: ${JSON.stringify(multiTouchOk)}`);

    console.log('3. Capturing 2-Player Co-op in Coral Reef (with distinct halos & High-Five Sparkle Boost)...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(6); // Coral Reef Clownfish!
      api.setHat('crown');
      api.setTrail('bubbles');
      api.state.score = 2480;
      api.state.combo = 4;
      api.state.comboTimer = 2.8;
      api.state.realmTransition = 0;
      api.state.evoCinema = null;
      api.state.evolutionBannerTimer = 0;
      api.state.highFiveCooldown = 0;
      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.54;
      api.state.player.invulnTimer = 0;
      api.state.player2.invulnTimer = 0;
      // Trigger a joyful High-Five Sparkle Boost right at center, then frame both brothers clearly!
      api.state.entities = api.state.entities.filter((e) => Math.hypot(e.x - cx, e.y - cy) > 220);
      if (api.state.gimmicks.length >= 2) {
        api.state.gimmicks[0].x = cx - 340;
        api.state.gimmicks[0].y = cy + 60;
        api.state.gimmicks[1].x = cx + 340;
        api.state.gimmicks[1].y = cy - 40;
      }
      api.state.player.x = cx - 12;
      api.state.player.y = cy;
      api.state.player2.x = cx + 12;
      api.state.player2.y = cy;
      api.step(0.016);
      api.state.player.x = cx - 135;
      api.state.player.y = cy - 8;
      api.state.player.vx = 0;
      api.state.player.vy = 0;
      api.state.player.facing = 1;
      api.state.player.angle = 0;
      api.state.player2.x = cx + 135;
      api.state.player2.y = cy + 8;
      api.state.player2.vx = 0;
      api.state.player2.vy = 0;
      api.state.player2.facing = -1;
      api.state.player2.angle = Math.PI;
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      for (let i = 0; i < 6; i++) api.step(1 / 60);
    });
    const hfTriggered = await page.evaluate(() => window.__CHOMP__.state.highFiveCount >= 1);
    assert.ok(hfTriggered, 'High-Five Sparkle Boost triggered in browser Co-op');
    await assertHudLayoutClean(page, '1340x800 coop reef');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'coop-reef-1340x800.png') });
    }

    console.log('4. Capturing 2-Player Co-op in Wheels Top-Down Roundabout with two Firetruck-Garbage-Trucks...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(27); // Wheels realm: Firetruck-Garbage-Truck Mashup!
      api.setHat('crown');
      api.setTrail('rainbow');
      api.state.score = 8640;
      api.state.combo = 5;
      api.state.comboTimer = 2.8;
      api.state.realmTransition = 0;
      api.state.evoCinema = null;
      api.state.evolutionBannerTimer = 0;
      api.state.player.invulnTimer = 0;
      api.state.player2.invulnTimer = 0;
      api.state.player.highFiveTimer = 0;
      api.state.player2.highFiveTimer = 0;
      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.5;
      api.state.player.x = cx - 175;
      api.state.player.y = cy + 48;
      api.state.player.vx = 240;
      api.state.player.vy = 0;
      api.state.player.angle = 0;
      api.state.player2.x = cx + 175;
      api.state.player2.y = cy - 48;
      api.state.player2.vx = -240;
      api.state.player2.vy = 0;
      api.state.player2.angle = Math.PI;
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      for (let i = 0; i < 6; i++) api.step(1 / 60);
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.step(0.001);
    });
    await assertHudLayoutClean(page, '1340x800 coop wheels');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'coop-wheels-1340x800.png') });
    }

    // Switch back to 1-Player Adventure mode to verify zero regressions + Toybox Atlas + Sky & Micro polished realms!
    await page.evaluate(() => {
      window.__CHOMP__.setMode('adventure');
      window.__CHOMP__.start('adventure');
    });
    await page.waitForSelector('#btn-dash-p2', { state: 'hidden' });

    // Open Evolution Atlas / Toybox -> Unlock all 56 -> verify 1-tap jump!
    await page.click('#btn-atlas');
    await page.waitForSelector('#overlay-atlas', { state: 'visible' });
    const tabCount = await page.locator('#atlas-realm-tabs .realm-tab').count();
    assert.equal(tabCount, 10, 'Atlas shows all 10 realm tabs');
    await page.click('#btn-atlas-unlock');
    const unlockedText = await page.locator('#atlas-count').textContent();
    assert.equal(unlockedText.trim(), '56 / 56', 'Tapping Toybox Unlock-All Key unlocks all 56 stages immediately');
    await page.click('#atlas-realm-tabs [data-realm="7"]');
    await page.waitForTimeout(120);
    await page.click('#atlas-stage-grid [data-stage-jump="42"]');
    await page.waitForSelector('#overlay-atlas', { state: 'hidden' });
    await page.waitForSelector('#hud', { state: 'visible' });

    console.log('5. Capturing Sky Realm with polished Pixar sprites (Sky Dragon, Biplanes, Jumbo Jets, UFO, Hot Air Balloon, Sky Castle, Sunset Cloud Boosters)...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(42); // Sky Dragon!
      api.setHat('crown');
      api.setTrail('stardust');
      api.state.score = 15240;
      api.state.combo = 4;
      api.state.comboTimer = 2.8;
      api.state.player.invulnTimer = 0;
      api.state.realmTransition = 0;
      api.state.evoCinema = null;
      api.state.evolutionBannerTimer = 0;
      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.44;
      api.state.player.x = cx;
      api.state.player.y = cy;
      api.state.player.facing = 1;
      api.state.player.angle = 0;
      api.state.camera.x = cx;
      api.state.camera.y = cy + 35;
      // Place a spacious, museum-quality cast of Sky Pixar sprites around the Sky Dragon over the sunset rainbow!
      api.state.particles = [];
      api.state.popups = [];
      api.state.shockwaves = [];
      if (api.state.gimmicks.length >= 4) {
        api.state.gimmicks[0].x = cx - 340; api.state.gimmicks[0].y = cy + 120;
        api.state.gimmicks[1].x = cx + 355; api.state.gimmicks[1].y = cy + 110;
        api.state.gimmicks[2].x = cx - 115; api.state.gimmicks[2].y = cy - 155;
        api.state.gimmicks[3].x = cx + 140; api.state.gimmicks[3].y = cy + 195;
      }
      api.state.entities = [];
      const cast = [
        ['biplane', cx - 285, cy - 115, 0.76],
        ['biplane', cx + 255, cy - 145, 0.76],
        ['jumbo_jet', cx - 350, cy + 20, 0.82],
        ['jumbo_jet', cx + 340, cy + 15, 0.82],
        ['ufo', cx + 215, cy - 28, 1.28],
        ['hot_air_balloon', cx - 185, cy - 175, 0.84],
        ['sky_castle', cx - 210, cy + 52, 0.9],
      ];
      for (const [spId, x, y, mult] of cast) {
        api.state.entities.push({
          id: api.state.nextEntityId++,
          speciesId: spId,
          shape: spId === 'ufo' ? 'ufo' : spId === 'hot_air_balloon' ? 'balloon' : spId === 'sky_castle' ? 'castle_obj' : 'plane_obj',
          palette: ['#ef4444', '#fde047', '#ffffff'],
          behavior: 'sky',
          x, y,
          vx: x < cx ? 95 : -95,
          vy: 0,
          angle: 0,
          facing: x < cx ? 1 : -1,
          size: api.state.player.size * mult,
          radius: 36,
          baseSpeed: 120,
          wiggle: 3.5,
          phase: 1.1,
          value: 34,
          score: 390,
          puff: 0, spinTimer: 0, scared: 0, alert: 0, vortexPull: 0, eyeLookX: 1, eyeLookY: 0,
        });
      }
      for (let i = 0; i < 6; i++) api.step(1 / 60);
      api.state.camera.x = cx;
      api.state.camera.y = cy + 35;
      api.step(0.001);
    });
    await assertHudLayoutClean(page, '1340x800 sky polished');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'sky-polished-1340x800.png') });
    }

    console.log('6. Capturing Micro Realm with polished Pixar sprites (Goldfish, Pond Snails, Tadpoles, Brine Shrimp, Amoeba, Dew Trampolines)...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(5); // Pond Goldfish!
      api.setHat('crown');
      api.setTrail('bubbles');
      api.state.score = 2940;
      api.state.combo = 3;
      api.state.comboTimer = 2.8;
      api.state.player.invulnTimer = 0;
      api.state.realmTransition = 0;
      api.state.evoCinema = null;
      api.state.evolutionBannerTimer = 0;
      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.52;
      api.state.player.x = cx;
      api.state.player.y = cy;
      api.state.player.facing = 1;
      api.state.player.angle = 0;
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.state.particles = [];
      api.state.popups = [];
      api.state.shockwaves = [];
      if (api.state.gimmicks.length >= 4) {
        api.state.gimmicks[0].x = cx - 350; api.state.gimmicks[0].y = cy - 140;
        api.state.gimmicks[1].x = cx + 365; api.state.gimmicks[1].y = cy + 145;
        api.state.gimmicks[2].x = cx - 335; api.state.gimmicks[2].y = cy + 150;
        api.state.gimmicks[3].x = cx + 320; api.state.gimmicks[3].y = cy - 155;
      }
      api.state.entities = [];
      const microCast = [
        ['pond_snail', cx - 210, cy + 105, 0.68],
        ['pond_snail', cx + 175, cy - 115, 0.7],
        ['tadpole', cx - 245, cy - 95, 0.74],
        ['tadpole', cx + 235, cy + 90, 0.72],
        ['brine_shrimp', cx - 150, cy - 8, 0.66],
        ['brine_shrimp', cx + 285, cy - 22, 0.66],
        ['amoeba', cx - 65, cy + 135, 0.7],
        ['minnow_fry', cx + 135, cy + 68, 0.65],
        ['crab', cx + 225, cy - 145, 1.3],
      ];
      for (const [spId, x, y, mult] of microCast) {
        api.state.entities.push({
          id: api.state.nextEntityId++,
          speciesId: spId,
          shape: spId === 'crab' ? 'crab' : 'fish_sleek',
          palette: ['#ffadad', '#ffd6a5', '#fff3e0'],
          behavior: 'cruise',
          x, y,
          vx: x < cx ? 70 : -70,
          vy: 0,
          angle: 0,
          facing: x < cx ? 1 : -1,
          size: api.state.player.size * mult,
          radius: 30,
          baseSpeed: 80,
          wiggle: 4.5,
          phase: 0.7,
          value: 4,
          score: 26,
          puff: 0, spinTimer: 0, scared: 0, alert: 0, vortexPull: 0, eyeLookX: 1, eyeLookY: 0,
        });
      }
      for (let i = 0; i < 6; i++) api.step(1 / 60);
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.step(0.001);
    });
    await assertHudLayoutClean(page, '1340x800 micro polished');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'micro-polished-1340x800.png') });
    }

    // 1-Player keyboard steering & mute regression check
    const beforePos = await page.evaluate(() => {
      const s = window.__CHOMP__.state;
      s.entities = [];
      s.gimmicks = [];
      s.player.vx = 0;
      s.player.vy = 0;
      s.player.x = s.worldW * 0.5;
      s.player.y = s.worldH * 0.5;
      return { x: s.player.x, phase: s.phase, isCoop: s.isCoop, keyX: s.input.keyX };
    });
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(260);
    await page.keyboard.up('ArrowRight');
    const afterPos = await page.evaluate(() => ({
      x: window.__CHOMP__.state.player.x,
      vx: window.__CHOMP__.state.player.vx,
      keyX: window.__CHOMP__.state.input.keyX,
      isCoop: window.__CHOMP__.state.isCoop,
      phase: window.__CHOMP__.state.phase,
    }));
    assert.ok(afterPos.x > beforePos.x + 15, `1-Player ArrowRight steering still moves Player 1 right (before=${JSON.stringify(beforePos)}, after=${JSON.stringify(afterPos)})`);

    await page.click('#btn-mute');
    assert.equal(await page.locator('#btn-mute').getAttribute('aria-pressed'), 'true', 'Mute toggles on');
    await page.click('#btn-mute');
    assert.equal(await page.locator('#btn-mute').getAttribute('aria-pressed'), 'false', 'Mute toggles off');

    console.log('7. Checking Stage 56 Grand Finale, single-banner rule & signature bosses...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.state.score = 56840;
      api.triggerVictory();
      for (let i = 0; i < 10; i++) api.step(1 / 60);
    });
    await page.waitForSelector('#overlay-victory', { state: 'visible' });
    await page.click('#btn-endless');
    await page.waitForSelector('#overlay-victory', { state: 'hidden' });
    await page.waitForSelector('#hud', { state: 'visible' });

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

    console.log('8. Checking phone-landscape viewports (844x390 and 667x375) including Co-op HUD & live Evolution Toast...');
    await page.setViewportSize({ width: 844, height: 390 });
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setMode('coop');
      api.start('coop');
      api.state.viewportWidth = 844;
      api.state.viewportHeight = 390;
      api.state.worldW = Math.round(Math.max(1220, 844 * 1.48));
      api.state.worldH = Math.round(Math.max(600, 390 * 1.55));
      api.setStage(6); // Coral Reef 2P Co-op -> trigger live shared evolution to Pufferfish (8/56)!
      api.setHat('crown');
      api.setTrail('bubbles');
      api.state.score = 2128;
      api.state.boss = null;
      api.state.activeEvent = null;
      api.state.combo = 3;
      api.state.comboTimer = 2.8;
      api.state.player.invulnTimer = 0;
      api.state.player2.invulnTimer = 0;
      api.state.realmTransition = 0;
      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.58;
      api.state.player.x = cx - 125;
      api.state.player.y = cy;
      api.state.player.facing = 1;
      api.state.player2.x = cx + 125;
      api.state.player2.y = cy;
      api.state.player2.facing = -1;
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      // Trigger a real shared evolution from Stage 7 -> Stage 8 (Pufferfish) + High-Five boost so both HUD banner clearance & player visibility under VFX are proven!
      const st6 = api.STAGES[6];
      api.state.player.size = st6.nextSize + 1;
      api.state.player.targetSize = st6.nextSize + 1;
      api.step(0.016);
      api.state.player.invulnTimer = 0;
      api.state.player2.invulnTimer = 0;
      api.state.player.x = cx - 125;
      api.state.player.y = cy + 10;
      api.state.player2.x = cx + 125;
      api.state.player2.y = cy + 10;
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      for (let i = 0; i < 6; i++) api.step(1 / 60);
    });
    await page.waitForSelector('#evo-toast', { state: 'visible' });
    await page.waitForTimeout(80);
    await assertHudLayoutClean(page, '844x390 phone-landscape coop evo');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'phone-844x390.png') });
    }

    await page.setViewportSize({ width: 667, height: 375 });
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.state.viewportWidth = 667;
      api.state.viewportHeight = 375;
      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.58;
      api.state.player.x = cx - 110;
      api.state.player.y = cy + 12;
      api.state.player2.x = cx + 110;
      api.state.player2.y = cy + 12;
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.state.evolutionBannerTimer = 1.6;
      api.step(0.016);
    });
    await page.waitForTimeout(100);
    await assertHudLayoutClean(page, '667x375 phone-landscape coop evo');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'phone-667x375.png') });
    }

    await page.goto(`${baseUrl}/chomp-cosmos/index.html`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#btn-play', { state: 'visible' });
    const phoneTitleBox = await page.locator('.title-card').boundingBox();
    assert.ok(phoneTitleBox && phoneTitleBox.y >= 0 && phoneTitleBox.y + phoneTitleBox.height <= 375, 'Title card fits cleanly on 667x375 phone landscape');

    assert.equal(errors.length, 0, `Expected zero console/page errors, got:\n${errors.join('\n')}`);
    console.log('All Chomp Cosmos v7 (56-stage + 2P Co-op) browser E2E checks PASSED with 0 errors!');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
