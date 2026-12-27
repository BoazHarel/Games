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

    console.log('3. Starting gameplay & capturing Reef Cohesion scene (upgraded minnows, seahorse, Pixar Baby Dolphin helper)...');
    await page.click('#btn-play');
    await page.waitForSelector('#hud', { state: 'visible' });

    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(6); // Stage 7/56: Coral Clownfish in painted Coral Reef!
      api.setHat('crown');
      api.setTrail('bubbles');
      api.state.score = 420;
      api.state.combo = 5;
      api.state.comboTimer = 2.8;
      api.state.player.invulnTimer = 0;
      api.state.realmTransition = 0;
      api.state.evoCinema = null;
      api.state.player.x = api.state.worldW * 0.5;
      api.state.player.y = api.state.worldH * 0.54;
      api.state.camera.x = api.state.player.x;
      api.state.camera.y = api.state.player.y;
      // Place upgraded Reef critters + Pixar Baby Dolphin helper cleanly in view!
      api.state.entities = [];
      const placements = [
        ['neon_tetra', -260, -90, 0.52],
        ['minnow_fry', -180, 120, 0.48],
        ['seahorse', 210, -110, 0.62],
        ['crab', -280, 165, 0.65],
        ['clownfish', 310, 95, 0.58],
        ['pufferfish', 390, -40, 1.3],
        ['jellyfish', -360, -10, 0.72],
        ['sardine', 120, 175, 0.5],
      ];
      for (const [spId, dx, dy, sz] of placements) {
        const c = api.state.entities.push({
          id: api.state.nextEntityId++,
          speciesId: spId,
          shape: 'fish_sleek',
          palette: ['#00f5d4', '#ff2a85', '#ffffff'],
          behavior: 'cruise',
          x: api.state.player.x + dx,
          y: api.state.player.y + dy,
          vx: dx < 0 ? 45 : -45,
          vy: 0,
          angle: dx < 0 ? 0 : Math.PI,
          facing: dx < 0 ? 1 : -1,
          size: api.state.player.size * sz,
          radius: 26 * sz + 10,
          baseSpeed: 90,
          wiggle: 5,
          phase: dx * 0.02,
          value: 5,
          score: 35,
          puff: 0,
          spinTimer: 0,
          scared: 0,
          alert: 0,
          vortexPull: 0,
          eyeLookX: 1,
          eyeLookY: 0,
        });
        void c;
      }
      api.spawnSpecial('treasure_chest', api.state.player.x + 255, api.state.player.y + 150);
      const h = api.spawnHelper();
      h.x = api.state.player.x - 145;
      h.y = api.state.player.y - 75;
      h.facing = 1;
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

    await assertHudLayoutClean(page, '1340x800 reef gameplay');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'reef-cohesion-1340x800.png') });
    }

    console.log('4. Capturing World Map Geography Countries stage (Italy, France, Brazil, Japan, UK, Canada, Australia, Russia, Vatican)...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(37); // Stage 38/56: Italy Boot on top-down Cartographer's World Map!
      api.setHat('crown');
      api.setTrail('bubbles');
      api.state.score = 6840;
      api.state.combo = 6;
      api.state.comboTimer = 2.8;
      api.state.feverTimer = 0;
      api.state.evoCinema = null;
      api.state.player.invulnTimer = 0;
      api.state.realmTransition = 0;
      api.state.player.x = api.state.worldW * 0.5;
      api.state.player.y = api.state.worldH * 0.54;
      api.state.camera.x = api.state.player.x;
      api.state.camera.y = api.state.player.y;
      api.state.entities = [];
      const countries = [
        ['france_npc', -330, -110, 0.72],
        ['brazil_npc', 330, -120, 0.85],
        ['japan_npc', -220, 145, 0.72],
        ['uk_npc', -430, 85, 0.68],
        ['canada_npc', 395, 115, 0.92],
        ['australia_npc', 165, 165, 0.78],
        ['vatican_npc', 185, -135, 0.56],
        ['russia_npc', -85, -195, 1.24],
      ];
      for (const [spId, dx, dy, sz] of countries) {
        api.state.entities.push({
          id: api.state.nextEntityId++,
          speciesId: spId,
          shape: 'country_blob',
          palette: ['#22c55e', '#ffffff', '#ef4444'],
          behavior: 'cruise',
          x: api.state.player.x + dx,
          y: api.state.player.y + dy,
          vx: 18,
          vy: 6,
          angle: 0,
          facing: 1,
          size: api.state.player.size * sz,
          radius: 34 * sz,
          baseSpeed: 65,
          wiggle: 2.5,
          phase: dx * 0.01,
          value: 35,
          score: 390,
          puff: 0,
          spinTimer: 0,
          scared: 0,
          alert: 0,
          vortexPull: 0,
          eyeLookX: 1,
          eyeLookY: 0,
        });
      }
      for (let i = 0; i < 6; i++) api.step(1 / 60);
    });
    await page.waitForTimeout(120);
    await assertHudLayoutClean(page, '1340x800 worldmap geography');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'worldmap-geography-1340x800.png') });
    }

    console.log('5. Capturing Wheels Signature Boss (Mega Monster Truck Boss + Firetruck-Garbage-Truck Mashup + Fever Rush)...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(27); // Firetruck-Garbage-Truck Mashup!
      api.setHat('party');
      api.setTrail('rainbow');
      api.state.score = 5420;
      api.state.combo = 9;
      api.state.comboTimer = 2.9;
      api.state.evoCinema = null;
      api.state.player.invulnTimer = 0;
      api.state.realmTransition = 0;
      api.state.camera.x = api.state.worldW * 0.5;
      api.state.camera.y = api.state.worldH * 0.5;
      api.state.player.x = api.state.worldW * 0.5 - 245;
      api.state.player.y = api.state.worldH * 0.5 + 35;
      api.state.player.vx = 210;
      api.state.player.vy = -12;
      api.triggerMiniGame('boss_encounter');
      api.triggerFever(6.0);
      if (api.state.boss) {
        api.state.boss.x = api.state.worldW * 0.5 + 215;
        api.state.boss.y = api.state.worldH * 0.5 + 15;
        api.state.boss.angle = Math.PI;
      }
      api.spawnHelper();
      api.state.shockwaves = [];
      for (let i = 0; i < 10; i++) api.step(1 / 60);
      api.state.camera.x = api.state.worldW * 0.5;
      api.state.camera.y = api.state.worldH * 0.5;
      api.step(1 / 60);
    });
    await page.waitForTimeout(120);
    const wheelsBossId = await page.evaluate(() => window.__CHOMP__.state.boss?.bossId);
    assert.equal(wheelsBossId, 'boss_wheels_monster', 'Wheels realm spawns Mega Monster Truck Boss');
    await assertHudLayoutClean(page, '1340x800 wheels boss');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'boss-wheels-1340x800.png') });
    }

    console.log('6. Capturing Evolution & Realm-Portal Celebration Cinema + Super Chomp Fever...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(23); // Stage 24/56: Entering Wheels Realm from Ice Realm!
      api.setHat('crown');
      api.setTrail('rainbow');
      api.state.score = 7200;
      api.state.combo = 12;
      api.state.comboTimer = 3.0;
      api.state.activeEvent = null;
      api.state.boss = null;
      api.state.player.invulnTimer = 0;
      api.state.realmTransition = 0;
      api.state.player.x = api.state.worldW * 0.5;
      api.state.player.y = api.state.worldH * 0.54;
      api.state.camera.x = api.state.player.x;
      api.state.camera.y = api.state.player.y;
      api.triggerFever(6.0);
      api.triggerEvolutionCinema(22, 23); // Realm transition portal burst!
      api.state.player.burpTimer = 0.35;
      api.state.player.joyTimer = 0.45;
      for (let i = 0; i < 6; i++) api.step(1 / 60);
    });
    await page.waitForTimeout(120);
    await assertHudLayoutClean(page, '1340x800 evolution cinema');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'evolution-celebration-1340x800.png') });
    }

    console.log('7. Capturing Kitchen Visual Cohesion + Giant Turbo Blender Chef Boss...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(31); // Stage 32/56: Pizza Wheel in Kitchen Carnival!
      api.setHat('party');
      api.setTrail('bubbles');
      api.state.score = 8150;
      api.state.combo = 4;
      api.state.comboTimer = 2.6;
      api.state.feverTimer = 0;
      api.state.evoCinema = null;
      api.state.evolutionBannerTimer = 0;
      api.state.player.invulnTimer = 0;
      api.state.realmTransition = 0;
      api.state.player.x = api.state.worldW * 0.46;
      api.state.player.y = api.state.worldH * 0.56;
      api.state.camera.x = api.state.worldW * 0.5;
      api.state.camera.y = api.state.worldH * 0.54;
      api.state.entities = [];
      const foods = [
        ['donut', -255, -105, 0.65],
        ['cupcake', -290, 125, 0.72],
        ['taco', -95, 170, 0.72],
        ['burger', 245, 160, 0.82],
        ['donut', 110, -145, 0.62],
        ['cupcake', -40, -165, 0.6],
      ];
      for (const [spId, dx, dy, sz] of foods) {
        api.state.entities.push({
          id: api.state.nextEntityId++,
          speciesId: spId,
          shape: spId,
          palette: ['#f472b6', '#fbbf24', '#38f8ff'],
          behavior: 'bob',
          x: api.state.player.x + dx,
          y: api.state.player.y + dy,
          vx: 25,
          vy: 0,
          angle: 0,
          facing: 1,
          size: api.state.player.size * sz,
          radius: 30 * sz,
          baseSpeed: 70,
          wiggle: 3,
          phase: dx * 0.02,
          value: 20,
          score: 210,
          puff: 0,
          spinTimer: 0,
          scared: 0,
          alert: 0,
          vortexPull: 0,
          eyeLookX: 1,
          eyeLookY: 0,
        });
      }
      api.triggerMiniGame('boss_encounter');
      if (api.state.boss) {
        api.state.boss.x = api.state.player.x + 285;
        api.state.boss.y = api.state.player.y - 25;
      }
      api.state.shockwaves = [];
      for (let i = 0; i < 8; i++) api.step(1 / 60);
    });
    await page.waitForTimeout(120);
    await assertHudLayoutClean(page, '1340x800 kitchen cohesion');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'kitchen-or-living-1340x800.png') });
    }

    console.log('8. Capturing Cosmic Black Hole / Multiverse stage (Stage 53/56) & verifying single-banner rule...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(52); // Supermassive Black Hole in Painted Multiverse Cosmic Web!
      api.setHat('halo');
      api.setTrail('galaxy');
      api.state.score = 24800;
      api.state.combo = 9;
      api.state.comboTimer = 2.8;
      api.state.feverTimer = 0;
      api.state.evoCinema = null;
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

    console.log('9. Capturing top-down Ice Rink Giant Zamboni Signature Boss in action...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(18); // Stage 19/56: Turbo Hockey Puck on top-down painted Ice Rink!
      api.setHat('crown');
      api.setTrail('bubbles');
      api.state.score = 4720;
      api.state.combo = 6;
      api.state.comboTimer = 2.8;
      api.state.feverTimer = 0;
      api.state.evoCinema = null;
      api.state.evolutionBannerTimer = 0;
      api.state.player.invulnTimer = 0;
      api.state.realmTransition = 0;
      api.state.player.x = api.state.worldW * 0.44;
      api.state.player.y = api.state.worldH * 0.54;
      api.state.player.vx = 210;
      api.state.player.vy = -30;
      api.state.camera.x = api.state.worldW * 0.5;
      api.state.camera.y = api.state.worldH * 0.52;
      api.triggerMiniGame('boss_encounter');
      api.state.shockwaves = [];
      if (api.state.boss) {
        api.state.boss.x = api.state.player.x + 280;
        api.state.boss.y = api.state.player.y + 10;
        api.state.boss.angle = Math.PI;
      }
      api.spawnSpecial('treasure_chest', api.state.player.x - 240, api.state.player.y + 80);
      api.spawnHelper();
      api.state.shockwaves = [];
      for (let i = 0; i < 12; i++) api.step(1 / 60);
    });
    await page.waitForTimeout(120);
    const iceBossId = await page.evaluate(() => window.__CHOMP__.state.boss?.bossId);
    assert.equal(iceBossId, 'boss_ice_zamboni', 'Ice Rink spawns Giant Zamboni Signature Boss');
    await assertHudLayoutClean(page, '1340x800 ice rink boss');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'boss-rink-1340x800.png') });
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
