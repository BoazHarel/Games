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
      { sel: '#btn-music', tapTarget: true },
      { sel: '#btn-atlas', tapTarget: true },
      { sel: '#btn-restart', tapTarget: true },
      { sel: '.evo-pill', tapTarget: false },
      { sel: '#hud-realm-dots', tapTarget: false },
      { sel: '.score-pill', tapTarget: false },
      { sel: '.hearts-pill', tapTarget: false },
      { sel: '#btn-dash', tapTarget: true },
      { sel: '#btn-emote', tapTarget: true },
    ];
    for (const opt of [
      { sel: '#btn-dash-p2', tapTarget: true },
      { sel: '#btn-emote-p2', tapTarget: true },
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
    console.log('1. Checking upgraded Games Hub card at 1340x800 from top of page (full hub view)...');
    await page.goto(`${baseUrl}/index.html`, { waitUntil: 'networkidle' });
    await page.evaluate(() => window.scrollTo(0, 0));
    const card = page.locator('a[href="chomp-cosmos/index.html"]');
    assert.equal(await card.count(), 1, 'Chomp Cosmos card present on hub');
    const thumbOk = await page.evaluate(() => {
      const img = document.querySelector('.chomp-hub-thumb');
      return Boolean(img && img.complete && img.naturalWidth > 200);
    });
    assert.ok(thumbOk, 'Upgraded Chomp Cosmos illustrated thumbnail decoded cleanly on Games Hub');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'hub-card-1340x800.png'), fullPage: true });
    }
    await card.scrollIntoViewIfNeeded();
    assert.ok(await card.isVisible(), 'Chomp Cosmos card visible on hub');

    console.log('2. Opening Chomp Cosmos v8 title screen, Trophy Room & expanded Silly Dress-Up persistence...');
    await card.click();
    await page.waitForSelector('#btn-play', { state: 'visible' });
    await page.waitForFunction(() => {
      const bg = window.__CHOMP__?.areImagesLoaded?.();
      const sp = window.__CHOMP__?.areSpritesLoaded?.();
      return bg && bg.loaded === bg.total && bg.total === 10 && sp && sp.loaded === sp.total && sp.total === 74;
    }, { timeout: 10000 });
    await page.evaluate(() => window.__CHOMP__.refreshStickers());
    await page.waitForTimeout(250);

    // Verify icon-only Chill Mode toggle on title screen (OFF by default, toggles cleanly, persists in localStorage!)
    const chillDefault = await page.locator('#btn-chill-mode').getAttribute('aria-pressed');
    assert.equal(chillDefault, 'false', 'Chill Mode toggle is OFF by default');
    const chillBox = await page.locator('#btn-chill-mode').boundingBox();
    assert.ok(chillBox && chillBox.width >= 48 && chillBox.height >= 40, 'Icon-only Chill Mode toggle clearly visible on Title screen');
    await page.click('#btn-chill-mode');
    assert.equal(await page.locator('#btn-chill-mode').getAttribute('aria-pressed'), 'true', 'Clicking #btn-chill-mode activates Chill Mode');

    // Capture Title screen proof showing Chill Mode toggle cleanly alongside Adventure / Turbo / 2P Co-op + Pet picker!
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'title-chill-1340x800.png') });
    }

    // Verify v16 Icon-Only Title Screen Randomize Outfit Dice button next to ★1 / ♥2 switcher!
    console.log('2-dice. Verifying v16 Icon-Only Title Screen Randomize Outfit Dice button...');
    const diceLayout = await page.evaluate(() => {
      const dice = document.getElementById('btn-randomize-outfit');
      const switcher = document.getElementById('title-player-switcher');
      const hats = document.getElementById('hat-picker');
      const card = document.querySelector('.title-card');
      const dr = dice.getBoundingClientRect();
      const sr = switcher.getBoundingClientRect();
      const hr = hats.getBoundingClientRect();
      const cr = card.getBoundingClientRect();
      return {
        visible: dr.width >= 36 && dr.height >= 36,
        textEmpty: dice.textContent.trim() === '',
        hasSvg: Boolean(dice.querySelector('svg')),
        insideCard: dr.left >= cr.left && dr.right <= cr.right && dr.top >= cr.top && dr.bottom <= cr.bottom,
        betweenSwitcherAndHats: dr.left >= sr.right - 1 && dr.right <= hr.left + 1,
      };
    });
    assert.equal(diceLayout.visible, true, 'Icon-only Randomize Outfit Dice button is clearly visible on title screen');
    assert.equal(diceLayout.textEmpty, true, 'Randomize Outfit Dice button has zero visible text (100% icon-only)');
    assert.equal(diceLayout.hasSvg, true, 'Randomize Outfit Dice button renders inline SVG die icon');
    assert.equal(diceLayout.insideCard, true, 'Randomize Outfit Dice button fits cleanly inside title card');
    assert.equal(diceLayout.betweenSwitcherAndHats, true, 'Randomize Outfit Dice button sits cleanly between ★1/♥2 switcher and hats with zero overlap');

    const p1BeforeDice = await page.evaluate(() => ({
      hat: window.__CHOMP__.state.selectedHat,
      accessory: window.__CHOMP__.state.selectedAccessory,
      trail: window.__CHOMP__.state.selectedTrail,
      paint: window.__CHOMP__.state.selectedPaint,
      pet: window.__CHOMP__.state.selectedPet,
      hat2: window.__CHOMP__.state.selectedHat2,
      paint2: window.__CHOMP__.state.selectedPaint2,
    }));
    await page.click('#btn-randomize-outfit');
    await page.waitForTimeout(120);
    const p1AfterDice = await page.evaluate(() => {
      const s = window.__CHOMP__.state;
      const saved = JSON.parse(localStorage.getItem('chomp_cosmos_v2_save') || '{}');
      const activeBtnsLocked = Array.from(document.querySelectorAll('#title-cosmetics-panel .cosmetic-btn.active.locked')).length;
      return {
        hat: s.selectedHat,
        accessory: s.selectedAccessory,
        trail: s.selectedTrail,
        paint: s.selectedPaint,
        pet: s.selectedPet,
        hat2: s.selectedHat2,
        paint2: s.selectedPaint2,
        saved,
        activeBtnsLocked,
      };
    });
    assert.equal(p1AfterDice.activeBtnsLocked, 0, 'Dice button ONLY chooses unlocked items for P1');
    assert.ok(
      p1AfterDice.hat !== p1BeforeDice.hat ||
      p1AfterDice.accessory !== p1BeforeDice.accessory ||
      p1AfterDice.trail !== p1BeforeDice.trail ||
      p1AfterDice.paint !== p1BeforeDice.paint ||
      p1AfterDice.pet !== p1BeforeDice.pet,
      'Clicking Dice button randomizes P1 outfit'
    );
    assert.equal(p1AfterDice.hat2, p1BeforeDice.hat2, 'Randomizing P1 preserves P2 hat');
    assert.equal(p1AfterDice.paint2, p1BeforeDice.paint2, 'Randomizing P1 preserves P2 paint');
    assert.equal(p1AfterDice.saved.selectedHat, p1AfterDice.hat, 'Randomized P1 hat persists to localStorage');
    assert.equal(p1AfterDice.saved.selectedPaint, p1AfterDice.paint, 'Randomized P1 paint persists to localStorage');
    assert.equal(p1AfterDice.saved.selectedPet, p1AfterDice.pet, 'Randomized P1 pet persists to localStorage');
    assert.equal(p1AfterDice.saved.selectedTrail, p1AfterDice.trail, 'Randomized P1 trail persists to localStorage');

    // Switch to ♥2, click Dice button -> randomizes P2 strictly from unlocked items, persists, preserves P1!
    await page.click('#title-switch-p2');
    await page.waitForTimeout(80);
    await page.click('#btn-randomize-outfit');
    await page.waitForTimeout(120);
    const p2AfterDice = await page.evaluate(() => {
      const s = window.__CHOMP__.state;
      const saved = JSON.parse(localStorage.getItem('chomp_cosmos_v2_save') || '{}');
      const activeBtnsLocked = Array.from(document.querySelectorAll('#title-cosmetics-panel .cosmetic-btn.active.locked')).length;
      return {
        hat: s.selectedHat,
        paint: s.selectedPaint,
        hat2: s.selectedHat2,
        accessory2: s.selectedAccessory2,
        paint2: s.selectedPaint2,
        pet2: s.selectedPet2,
        saved,
        activeBtnsLocked,
      };
    });
    assert.equal(p2AfterDice.activeBtnsLocked, 0, 'Dice button ONLY chooses unlocked items for P2');
    assert.equal(p2AfterDice.hat, p1AfterDice.hat, 'Randomizing P2 preserves P1 hat');
    assert.equal(p2AfterDice.paint, p1AfterDice.paint, 'Randomizing P2 preserves P1 paint');
    assert.equal(p2AfterDice.saved.selectedHat2, p2AfterDice.hat2, 'Randomized P2 hat persists to localStorage');
    assert.equal(p2AfterDice.saved.selectedPaint2, p2AfterDice.paint2, 'Randomized P2 paint persists to localStorage');
    assert.equal(p2AfterDice.saved.selectedPet2, p2AfterDice.pet2, 'Randomized P2 pet persists to localStorage');

    // Switch back to ★1 cleanly and capture the Title Dice proof screenshot!
    await page.click('#title-switch-p1');
    await page.waitForTimeout(120);
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'title-dice-1340x800.png') });
    }

    // Verify v15 Interactive Title Screen Diorama ("Tap-to-Boop!") via REAL pointer click outside .title-card!
    console.log('2-boop. Verifying v15 Interactive Title Screen Diorama ("Tap-to-Boop!") with zero UI interference...');
    const boopTarget = await page.evaluate(() => {
      const api = window.__CHOMP__;
      const card = document.querySelector('.title-card').getBoundingClientRect();
      const topBar = document.querySelector('.title-top-bar').getBoundingClientRect();
      const actors = api.getTitleActors();
      const isClearOfUi = (a) => {
        if (a.x < 65 || a.x > window.innerWidth - 65 || a.y < 95 || a.y > window.innerHeight - 55) return false;
        const inCard = a.x >= card.left - 24 && a.x <= card.right + 24 && a.y >= card.top - 24 && a.y <= card.bottom + 24;
        const inTop = a.y <= topBar.bottom + 24;
        return !inCard && !inTop;
      };
      // Prefer tapping a truck, UFO, fish, or planet visibly floating beside the Title Card!
      const preferredOrder = ['title_truck', 'title_ufo', 'title_fish', 'title_planet', 'title_kart', 'title_dolphin'];
      for (const id of preferredOrder) {
        const found = actors.find((a) => a.id === id && isClearOfUi(a));
        if (found) return found;
      }
      return actors.find(isClearOfUi) || null;
    });
    assert.ok(boopTarget, 'At least one floating title diorama actor is clearly visible outside the title card');
    await page.mouse.click(Math.round(boopTarget.x), Math.round(boopTarget.y));
    await page.waitForTimeout(140);
    const titleBoopCheck = await page.evaluate(() => {
      const d = window.__CHOMP__.state.titleDiorama;
      return {
        phase: window.__CHOMP__.state.phase,
        boopCount: d?.boopCount || 0,
        lastBoopedId: d?.lastBoopedId || null,
        activeSpin: (d?.actors || []).some((a) => a.boopTimer > 0.2),
        hasBubble: (d?.particles || []).some((p) => p.kind === 'bubble'),
        hasStar: (d?.particles || []).some((p) => p.kind === 'star'),
        hasHeart: (d?.particles || []).some((p) => p.kind === 'heart'),
        titleStillVisible: !document.getElementById('overlay-title').classList.contains('hidden'),
      };
    });
    assert.equal(titleBoopCheck.phase, 'title', 'Tap-to-Boop keeps user cleanly on title screen');
    assert.equal(titleBoopCheck.titleStillVisible, true, 'Title overlay stays visible without button interference');
    assert.ok(titleBoopCheck.boopCount >= 1, `Title actor booped via real pointer click (count=${titleBoopCheck.boopCount})`);
    assert.equal(titleBoopCheck.activeSpin, true, 'Booped title actor performs silly spin animation');
    assert.equal(titleBoopCheck.hasBubble && titleBoopCheck.hasStar && titleBoopCheck.hasHeart, true, 'Booped title actor puffs bubbles, stars & hearts');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'title-boop-1340x800.png') });
    }

    // Seed several earned boss trophies & milestone stickers (while leaving others as locked silhouettes!) and open Trophy Room!
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.awardBossTrophy('boss_micro_king');
      api.awardBossTrophy('boss_octopus');
      api.awardBossTrophy('boss_wheels_monster');
      api.awardBossTrophy('boss_kitchen_chef');
      api.awardBossTrophy('boss_cosmos_dragon');
      api.awardMilestoneSticker('duck_parade');
      api.awardMilestoneSticker('disco_party');
      api.awardMilestoneSticker('coop_high_five');
      api.awardMilestoneSticker('mega_chomp');
      api.awardMilestoneSticker('icecream_truck');
    });
    await page.click('#btn-trophy-title');
    await page.waitForSelector('#overlay-trophy', { state: 'visible' });
    // Equip Propeller Beanie + Superhero Cape + Tiny Monster Truck Pet directly inside the Trophy Room!
    await page.click('#trophy-hat-picker [data-hat="propeller"]');
    await page.click('#trophy-accessory-picker [data-accessory="cape"]');
    await page.click('#trophy-pet-picker [data-pet="tiny_truck"]');
    await page.waitForTimeout(160);

    // Verify v13 Icon-Only Hero Paint Shop inside Trophy Room (pixel diff on live preview + localStorage persistence!)
    const beforePaintSig = await page.evaluate(() => {
      const c = document.getElementById('trophy-preview-canvas');
      const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let sumR = 0, sumG = 0, sumB = 0;
      for (let i = 0; i < data.length; i += 16) {
        if (data[i + 3] > 30) { sumR += data[i]; sumG += data[i + 1]; sumB += data[i + 2]; }
      }
      return { sumR, sumG, sumB };
    });
    await page.click('#trophy-paint-picker [data-paint="golden"]');
    await page.waitForTimeout(200);
    const trophyStats = await page.evaluate(() => {
      const c = document.getElementById('trophy-preview-canvas');
      const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let sumR = 0, sumG = 0, sumB = 0;
      for (let i = 0; i < data.length; i += 16) {
        if (data[i + 3] > 30) { sumR += data[i]; sumG += data[i + 1]; sumB += data[i + 2]; }
      }
      const paintBtns = Array.from(document.querySelectorAll('#trophy-paint-picker [data-paint]'));
      const unlockedPaints = paintBtns.filter((b) => !b.classList.contains('locked')).length;
      const cardRect = document.querySelector('.trophy-card').getBoundingClientRect();
      return {
        bossSlots: document.querySelectorAll('#trophy-boss-grid .trophy-slot').length,
        earnedBosses: document.querySelectorAll('#trophy-boss-grid .trophy-slot.earned').length,
        stickerSlots: document.querySelectorAll('#trophy-sticker-grid .sticker-slot').length,
        earnedStickers: document.querySelectorAll('#trophy-sticker-grid .sticker-slot.earned').length,
        petButtons: document.querySelectorAll('#trophy-pet-picker [data-pet]').length,
        paintButtons: paintBtns.length,
        unlockedPaints,
        hat: window.__CHOMP__.state.selectedHat,
        acc: window.__CHOMP__.state.selectedAccessory,
        pet: window.__CHOMP__.state.selectedPet,
        paint: window.__CHOMP__.state.selectedPaint,
        afterPaintSig: { sumR, sumG, sumB },
        fitsViewport: cardRect.top >= 0 && cardRect.bottom <= window.innerHeight + 1 && cardRect.left >= 0 && cardRect.right <= window.innerWidth + 1,
      };
    });
    assert.equal(trophyStats.bossSlots, 10, 'Trophy Room displays all 10 realm boss trophies');
    assert.equal(trophyStats.earnedBosses, 5, '5 earned boss trophies bounce/sparkle alongside 5 locked silhouettes');
    assert.equal(trophyStats.stickerSlots, 8, 'Trophy Room displays all 8 milestone stickers');
    assert.equal(trophyStats.earnedStickers, 5, '5 earned stickers bounce alongside 3 locked silhouettes');
    assert.equal(trophyStats.petButtons, 7, 'Trophy Room Dress-Up bar displays None + all 6 Pet Sidekicks');
    assert.equal(trophyStats.paintButtons, 6, 'Trophy Room Hero Paint Shop displays all 6 paint styles');
    assert.ok(trophyStats.unlockedPaints >= 3, `At least 3 Hero Paints unlocked by default (${trophyStats.unlockedPaints})`);
    assert.equal(trophyStats.hat, 'propeller', 'Propeller beanie equipped from Trophy Room');
    assert.equal(trophyStats.acc, 'cape', 'Superhero cape equipped from Trophy Room');
    assert.equal(trophyStats.pet, 'tiny_truck', 'Tiny Monster Truck pet equipped from Trophy Room');
    assert.equal(trophyStats.paint, 'golden', 'Golden Sparkle Hero Paint equipped from Trophy Room');
    const paintDelta = Math.abs(trophyStats.afterPaintSig.sumR - beforePaintSig.sumR)
      + Math.abs(trophyStats.afterPaintSig.sumG - beforePaintSig.sumG)
      + Math.abs(trophyStats.afterPaintSig.sumB - beforePaintSig.sumB);
    assert.ok(paintDelta > 1500, `Hero Paint visibly updates Trophy Room live preview pixels (delta=${paintDelta})`);
    assert.equal(trophyStats.fitsViewport, true, 'Trophy Room with Paint Shop fits cleanly inside 1340x800 viewport');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'paint-shop-trophy-1340x800.png') });
    }
    // Verify Icon-Only Surprise Prize Wheel reachable from Trophy Room -> spin & guaranteed happy win + confetti!
    console.log('2a. Verifying Icon-Only Surprise Prize Wheel from Trophy Room (spinning, pegs, confetti & guaranteed prize)...');
    const trophyWheelBtn = page.locator('#btn-trophy-wheel');
    assert.ok(await trophyWheelBtn.isVisible(), 'Colorful Prize Wheel button visible inside Trophy Room');
    await trophyWheelBtn.click();
    await page.waitForSelector('#overlay-wheel', { state: 'visible' });
    await page.waitForTimeout(180);

    // Deterministically spin to slice 0 (Star Shower) through real physics ticks so peg clicks & confetti fireworks shine!
    const wheelResult = await page.evaluate(() => {
      const api = window.__CHOMP__;
      const scoreBefore = api.state.score;
      const sizeBefore = api.state.player.targetSize;
      api.spinPrizeWheel(0);
      let pegClicks = 0;
      let winEv = null;
      for (let i = 0; i < 600 && !winEv; i++) {
        const evs = api.stepPrizeWheel(1 / 60);
        for (const ev of evs) {
          if (ev.type === 'wheel_peg') pegClicks++;
          if (ev.type === 'wheel_win') winEv = ev;
        }
      }
      // Step 14 more frames so the confetti burst fans out vividly across the whole wheel!
      for (let f = 0; f < 14; f++) api.stepPrizeWheel(1 / 60);
      const canvas = document.getElementById('prize-wheel-canvas');
      const px = canvas.getContext('2d').getImageData(canvas.width >> 1, canvas.height >> 1, 1, 1).data;
      const cardRect = document.querySelector('.wheel-card').getBoundingClientRect();
      return {
        pegClicks,
        wonSliceId: winEv?.slice?.id || null,
        scoreGain: api.state.score - scoreBefore,
        sizeUnchanged: api.state.player.targetSize === sizeBefore,
        confettiCount: api.prizeWheel.confetti.length,
        popVisible: !document.getElementById('wheel-prize-pop').classList.contains('hidden'),
        nonBlankCanvas: px[3] > 200,
        fitsViewport: cardRect.top >= 0 && cardRect.bottom <= window.innerHeight + 1 && cardRect.left >= 0 && cardRect.right <= window.innerWidth + 1,
      };
    });
    assert.ok(wheelResult.pegClicks >= 8, `Prize Wheel emitted wooden-peg click events (${wheelResult.pegClicks})`);
    assert.equal(wheelResult.wonSliceId, 'star_shower', 'Prize Wheel landed on Star Shower prize');
    assert.ok(wheelResult.scoreGain >= 500, `Prize Wheel awarded joyful bonus stars (+${wheelResult.scoreGain})`);
    assert.equal(wheelResult.sizeUnchanged, true, 'Prize Wheel never shortens stage pacing');
    assert.ok(wheelResult.confettiCount >= 40, `Prize Wheel confetti fireworks active (${wheelResult.confettiCount})`);
    assert.equal(wheelResult.popVisible, true, 'Icon-only prize celebration pop visible');
    assert.equal(wheelResult.nonBlankCanvas, true, 'Prize Wheel canvas rendered crisp artwork');
    assert.equal(wheelResult.fitsViewport, true, 'Prize Wheel modal fits cleanly inside 1340x800 viewport');
    await page.waitForTimeout(260); // allow prize pop entrance to finish crisply
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'prize-wheel-1340x800.png') });
    }
    await page.click('#btn-wheel-close');
    await page.waitForSelector('#overlay-wheel', { state: 'hidden' });

    // Reload page to confirm localStorage persistence of Trophies, Stickers, Hat, Accessory, Pet & Chill Mode!
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('#btn-play', { state: 'visible' });
    await page.waitForFunction(() => {
      const bg = window.__CHOMP__?.areImagesLoaded?.();
      const sp = window.__CHOMP__?.areSpritesLoaded?.();
      return bg && bg.loaded === bg.total && sp && sp.loaded === sp.total;
    }, { timeout: 10000 });
    const persisted = await page.evaluate(() => ({
      hat: window.__CHOMP__.progress.selectedHat,
      acc: window.__CHOMP__.progress.selectedAccessory,
      pet: window.__CHOMP__.progress.selectedPet,
      paint: window.__CHOMP__.progress.selectedPaint,
      chillMode: window.__CHOMP__.progress.chillMode,
      bosses: window.__CHOMP__.progress.bossesDefeated.length,
      stickers: window.__CHOMP__.progress.stickersEarned.length,
    }));
    assert.equal(persisted.hat, 'propeller', 'Propeller beanie persisted in localStorage');
    assert.equal(persisted.acc, 'cape', 'Superhero cape persisted in localStorage');
    assert.equal(persisted.pet, 'tiny_truck', 'Equipped Pet Sidekick persisted in localStorage');
    assert.equal(persisted.paint, 'golden', 'Selected Hero Paint persisted in localStorage');
    assert.equal(persisted.chillMode, true, 'Chill Mode toggle persisted in localStorage');
    assert.equal(persisted.bosses, 5, 'Earned boss trophies persisted in localStorage');
    assert.equal(persisted.stickers, 5, 'Earned milestone stickers persisted in localStorage');

    const stageCount = await page.evaluate(() => window.__CHOMP__.STAGES.length);
    assert.ok(stageCount >= 50, `Browser sees ${stageCount} stages (>= 50)`);

    // Verify icon-only 2-Player Co-op mode button is clearly visible on title screen!
    const coopBtnBox = await page.locator('#mode-coop').boundingBox();
    assert.ok(coopBtnBox && coopBtnBox.width >= 50 && coopBtnBox.height >= 40, 'Icon-only 2-Player Co-op mode button is clearly visible');
    await page.click('#mode-coop');
    assert.equal(await page.locator('#mode-coop').getAttribute('aria-pressed'), 'true', 'Clicking #mode-coop activates 2-Player Co-op mode');

    // Keep Propeller Beanie + Superhero Cape + Rainbow Trail active!
    await page.click('#trail-picker [data-trail="rainbow"]');
    await page.evaluate(() => {
      window.__CHOMP__.progress.maxStageReached = 27;
      window.__CHOMP__.progress.sandboxAllUnlocked = false;
    });

    // Verify Icon-Only 56-Stage Journey Map from Title Screen (in Co-op mode showing BOTH brothers' shared progress!)
    console.log('2b. Verifying Icon-Only 56-Stage & 10-Realm Journey Map from Title Screen & Toybox...');
    await page.click('#btn-map-title');
    await page.waitForSelector('#overlay-map', { state: 'visible' });
    await page.waitForTimeout(220);
    const mapStats = await page.evaluate(() => {
      const realms = document.querySelectorAll('#journey-map-realms [data-map-realm]').length;
      const stages = document.querySelectorAll('#journey-map-realms [data-map-stage]').length;
      const currentNode = document.querySelector('#journey-map-realms [aria-current="step"]');
      const coopMarker = document.querySelector('#journey-map-realms [data-coop-marker="true"]');
      const coopPillVisible = !document.getElementById('map-coop-pill').classList.contains('hidden');
      const cardRect = document.querySelector('.map-card').getBoundingClientRect();
      return {
        realms,
        stages,
        currentStage: currentNode ? Number(currentNode.dataset.mapStage) : -1,
        hasCoopMarker: Boolean(coopMarker),
        coopPillVisible,
        fitsViewport: cardRect.top >= 0 && cardRect.bottom <= window.innerHeight + 1 && cardRect.left >= 0 && cardRect.right <= window.innerWidth + 1,
      };
    });
    assert.equal(mapStats.realms, 10, 'Journey Map renders all 10 realms');
    assert.equal(mapStats.stages, 56, 'Journey Map renders all 56 stage nodes');
    assert.equal(mapStats.currentStage, 27, 'Journey Map clearly marks current stage spot (#28)');
    assert.equal(mapStats.hasCoopMarker, true, 'Journey Map displays BOTH brothers shared Co-op marker on current spot');
    assert.equal(mapStats.coopPillVisible, true, 'Journey Map displays Co-op icon badge in header');
    assert.equal(mapStats.fitsViewport, true, 'Journey Map fits cleanly inside 1340x800 viewport');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'journey-map-1340x800.png') });
    }
    // Capture Tap-to-Warp interactive swirling portal on Star Ocean (#48) while 2P Co-op current marker shines on Wheels (#28)!
    await page.evaluate(() => {
      window.__CHOMP__.previewMapWarpPortal(47); // Star Ocean Realm 9!
    });
    await page.waitForTimeout(280);
    const portalPreviewOk = await page.evaluate(() => !document.getElementById('map-warp-portal').classList.contains('hidden'));
    assert.equal(portalPreviewOk, true, 'Journey Map swirling warp portal illuminates on tap');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'journey-warp-1340x800.png') });
    }
    // Verify tapping ANY realm card (even beyond maxStageReached!) warps straight into that realm in 2P Co-op!
    await page.click('#journey-map-realms [data-map-realm="8"]'); // Star Ocean Realm 9 (stage 44+)!
    await page.waitForSelector('#overlay-map', { state: 'hidden', timeout: 3000 });
    await page.waitForSelector('#hud', { state: 'visible' });
    const coopWarpCheck = await page.evaluate(() => ({
      isCoop: window.__CHOMP__.state.isCoop,
      hasP2: Boolean(window.__CHOMP__.state.player2),
      stageIndex: window.__CHOMP__.state.stageIndex,
      realmIndex: window.__CHOMP__.STAGES[window.__CHOMP__.state.stageIndex]?.realmIndex,
      hasPortal: Boolean(window.__CHOMP__.state.warpPortal && window.__CHOMP__.state.warpPortal.timer > 0),
    }));
    assert.equal(coopWarpCheck.isCoop, true, 'Tap-to-Warp from Journey Map preserves 2P Co-op mode');
    assert.equal(coopWarpCheck.hasP2, true, 'Tap-to-Warp spawns both brothers in 2P Co-op');
    assert.equal(coopWarpCheck.realmIndex, 8, 'Tapping Star Ocean realm card warped straight into Realm 9');
    assert.equal(coopWarpCheck.hasPortal, true, 'Swirling portal arrival effect active after warp');

    // Also verify tapping a specific stage dot in 1-Player Adventure mode warps straight to that exact stage!
    await page.evaluate(() => {
      window.__CHOMP__.setMode('adventure');
      window.__CHOMP__.state.phase = 'title';
    });
    await page.evaluate(() => window.__CHOMP__.openJourneyMap());
    await page.waitForSelector('#overlay-map', { state: 'visible' });
    await page.click('#journey-map-realms [data-map-stage="35"]'); // Stage 36 (World Map)!
    await page.waitForSelector('#overlay-map', { state: 'hidden', timeout: 3000 });
    const soloWarpCheck = await page.evaluate(() => ({
      isCoop: window.__CHOMP__.state.isCoop,
      stageIndex: window.__CHOMP__.state.stageIndex,
      hasPortal: Boolean(window.__CHOMP__.state.warpPortal && window.__CHOMP__.state.warpPortal.timer > 0),
    }));
    assert.equal(soloWarpCheck.isCoop, false, 'Tap-to-Warp works cleanly in 1-Player mode too');
    assert.equal(soloWarpCheck.stageIndex, 35, 'Tapping stage dot #36 warped straight to Stage 36');
    assert.equal(soloWarpCheck.hasPortal, true, 'Swirling portal arrival active in 1-Player warp');

    // Return cleanly to title screen in 2P Co-op for the existing Title + Toybox round-trip & Co-op steering checks!
    await page.goto(`${baseUrl}/chomp-cosmos/index.html`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#btn-play', { state: 'visible' });
    await page.waitForFunction(() => {
      const bg = window.__CHOMP__?.areImagesLoaded?.();
      const sp = window.__CHOMP__?.areSpritesLoaded?.();
      return bg && bg.loaded === bg.total && sp && sp.loaded === sp.total;
    }, { timeout: 10000 });
    await page.click('#mode-coop');
    await page.click('#btn-map-title');
    await page.waitForSelector('#overlay-map', { state: 'visible' });
    // Also verify Journey Map -> Toybox -> Journey Map round-trip!
    await page.click('#btn-map-toybox');
    await page.waitForSelector('#overlay-atlas', { state: 'visible' });
    await page.click('#btn-toybox-map');
    await page.waitForSelector('#overlay-map', { state: 'visible' });
    await page.click('#btn-map-close');
    await page.waitForSelector('#overlay-map', { state: 'hidden' });

    const titleBox = await page.locator('.title-card').boundingBox();
    assert.ok(titleBox && titleBox.y >= 0 && titleBox.y + titleBox.height <= 800, 'Title card fits cleanly above fold');
    const toyboxBtnBox = await page.locator('#btn-toybox-title').boundingBox();
    assert.ok(toyboxBtnBox && toyboxBtnBox.width >= 50, 'Title Toybox Quick-Jump button visible');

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
    // Isolate from random spawns/gimmicks so a random creature never bumps P1/P2 during the key hold.
    const steerStart = await page.evaluate(() => {
      const s = window.__CHOMP__.state;
      s.entities = [];
      s.specials = [];
      s.gimmicks = [];
      s.input.pointerActive = false;
      s.input2.pointerActive = false;
      s.player.x = s.worldW * 0.5 - 120;
      s.player.y = s.worldH * 0.5;
      s.player.vx = 0;
      s.player.vy = 0;
      s.player2.x = s.worldW * 0.5 + 120;
      s.player2.y = s.worldH * 0.5;
      s.player2.vx = 0;
      s.player2.vy = 0;
      return { p1x: s.player.x, p2x: s.player2.x };
    });
    await page.keyboard.down('KeyA');
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(220);
    await page.keyboard.up('KeyA');
    await page.keyboard.up('ArrowRight');
    const afterCoopSteer = await page.evaluate(() => ({
      p1x: window.__CHOMP__.state.player.x,
      p2x: window.__CHOMP__.state.player2.x,
    }));
    assert.ok(afterCoopSteer.p1x < steerStart.p1x - 10, 'WASD independently steers Player 1 left in Co-op');
    assert.ok(afterCoopSteer.p2x > steerStart.p2x + 10, 'Arrow keys independently steer Player 2 right in Co-op');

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

    console.log('3. Capturing 2P Co-op with Pet Sidekicks + Chill Mode HUD badge + verifying zero heart loss on predator bump...');
    const chillBumpCheck = await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setChillMode(true);
      api.setStage(6); // Sunlit Coral Reef!
      api.setHat('propeller');
      api.setAccessory('cape');
      api.setTrail('rainbow');
      api.setPet('ducky');
      api.state.score = 4280;
      api.state.realmTransition = 0;
      api.state.evoCinema = null;
      api.state.evolutionBannerTimer = 0;
      api.state.highFiveCooldown = 10;

      // Isolate predator-bump physics so random reef prey or prior Fever/Mega-Chomp never make the shark edible!
      api.state.feverTimer = 0;
      api.state.megaChompTimer = 0;
      api.state.activeEvent = null;
      api.state.slowMoTimer = 0;
      api.state.combo = 0;
      api.state.comboTimer = 0;
      api.state.chillBoingCount = 0;
      api.state.entities = [];
      api.state.specials = [];
      api.state.gimmicks = [];
      api.state.player.hearts = 3;
      api.state.player.invulnTimer = 0;
      api.state.player.boingTimer = 0;
      api.state.player.dashTimer = 0;
      api.state.player2.invulnTimer = 0;
      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.54;
      api.state.player.x = cx - 170;
      api.state.player.y = cy + 6;
      api.state.player.vx = 140;
      api.state.player.vy = 0;
      api.state.player.facing = 1;
      api.state.player.angle = 0;
      api.state.player2.x = cx + 170;
      api.state.player2.y = cy + 12;
      api.state.player2.vx = -140;
      api.state.player2.vy = 0;
      api.state.player2.facing = -1;
      api.state.player2.angle = Math.PI;
      // Place a big shark right onto P1 to verify Chill Mode BOING costs 0 hearts!
      const heartsBefore = api.state.player.hearts;
      const shark = {
        id: api.state.nextEntityId++,
        speciesId: 'hammerhead',
        shape: 'shark',
        palette: ['#38bdf8', '#1d4ed8', '#e0f2fe'],
        behavior: 'hunter',
        x: api.state.player.x + 6,
        y: api.state.player.y,
        vx: -110,
        vy: 0,
        angle: Math.PI,
        facing: -1,
        size: api.state.player.size * 1.65,
        radius: 46,
        baseSpeed: 130,
        wiggle: 4,
        phase: 0.4,
        value: 20,
        score: 220,
        puff: 0, spinTimer: 0, scared: 0, alert: 1, vortexPull: 0, eyeLookX: -1, eyeLookY: 0,
      };
      api.state.entities.push(shark);
      api.step(0.016);
      const heartsAfter = api.state.player.hearts;
      const boinged = api.state.chillBoingCount >= 1 && api.state.player.boingTimer > 0.4 && shark.spinTimer > 0.4;
      // Restore lush reef ecosystem & stage clean scenic pose with BOTH brothers + trailing Pet Sidekicks!
      api.setStage(6);
      api.state.score = 4280;
      api.state.combo = 5;
      api.state.comboTimer = 2.8;
      api.state.realmTransition = 0;
      api.state.evoCinema = null;
      api.state.evolutionBannerTimer = 0;
      api.state.player.x = cx - 165;
      api.state.player.y = cy + 14;
      api.state.player.vx = 150;
      api.state.player.vy = 0;
      api.state.player.facing = 1;
      api.state.player.invulnTimer = 0;
      api.state.player.boingTimer = 0.48;
      api.state.player2.x = cx + 165;
      api.state.player2.y = cy + 16;
      api.state.player2.vx = -150;
      api.state.player2.vy = 0;
      api.state.player2.facing = -1;
      api.state.player2.invulnTimer = 0;
      if (api.state.player.pet) {
        api.state.player.pet.x = cx - 265;
        api.state.player.pet.y = cy + 36;
        api.state.player.pet.facing = 1;
        api.state.player.pet.nibbleTimer = 0.25;
      }
      if (api.state.player2.pet) {
        api.state.player2.pet.x = cx + 265;
        api.state.player2.pet.y = cy - 12;
        api.state.player2.pet.facing = -1;
        api.state.player2.pet.nibbleTimer = 0.25;
      }
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.step(0.001);
      return {
        heartsBefore,
        heartsAfter,
        boinged,
        badgeVisible: !document.getElementById('hud-chill-badge').classList.contains('hidden'),
      };
    });
    assert.equal(chillBumpCheck.heartsAfter, chillBumpCheck.heartsBefore, 'Chill Mode predator bump costs 0 hearts in browser');
    assert.ok(chillBumpCheck.boinged, 'Chill Mode triggers bouncy rainbow BOING in browser');
    assert.ok(chillBumpCheck.badgeVisible, 'Chill Mode shield badge visible on HUD');
    await assertHudLayoutClean(page, '1340x800 coop pets chill');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'coop-pets-chill-1340x800.png') });
    }

    console.log('3b. Verifying v12 2-Player Co-op Rainbow Team Magnet Wave (dual-dash trigger, snack pull to BOTH brothers, zero free stage jump)...');
    const teamWaveCheck = await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(6); // Sunlit Coral Reef!
      api.setHat('propeller');
      api.setAccessory('cape');
      api.setTrail('rainbow');
      api.setPet('ducky');
      api.state.score = 6420;
      api.state.combo = 5;
      api.state.comboTimer = 3.0;
      api.state.realmTransition = 0;
      api.state.evoCinema = null;
      api.state.warpPortal = null;
      api.state.evolutionBannerTimer = 0;
      api.state.feverTimer = 0;
      api.state.megaChompTimer = 0;
      api.state.activeEvent = null;
      api.state.highFiveCooldown = 0;
      api.state.teamWave = null;
      api.state.teamWaveCount = 0;

      // Isolate entities & specials for deterministic non-flaky dual-dash + snack-pull test!
      const savedEntities = api.state.entities;
      const savedGimmicks = api.state.gimmicks;
      api.state.entities = [];
      api.state.specials = [];
      api.state.gimmicks = [];

      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.52;
      api.state.player.x = cx - 155;
      api.state.player.y = cy + 8;
      api.state.player.vx = 0;
      api.state.player.vy = 0;
      api.state.player.facing = 1;
      api.state.player.angle = 0;
      api.state.player.dashEnergy = 1;
      api.state.player.dashCooldown = 0;
      api.state.player.invulnTimer = 0;
      api.state.player2.x = cx + 155;
      api.state.player2.y = cy + 8;
      api.state.player2.vx = 0;
      api.state.player2.vy = 0;
      api.state.player2.facing = -1;
      api.state.player2.angle = Math.PI;
      api.state.player2.dashEnergy = 1;
      api.state.player2.dashCooldown = 0;
      api.state.player2.invulnTimer = 0;

      const sizeBefore = api.state.player.targetSize;
      api.state.input.dashRequested = true;
      api.state.input2.dashRequested = true;
      api.step(1 / 60);

      const waveTriggered = Boolean(api.state.teamWave && api.state.teamWave.timer > 3.0 && api.state.teamWaveCount >= 1);
      const sizeUnchangedOnTrigger = api.state.player.targetSize === sizeBefore;

      // Place deterministic edible reef snacks around BOTH brothers and verify Rainbow Team Wave pulls them in!
      api.state.player.dashTimer = 0;
      api.state.player2.dashTimer = 0;
      api.state.player.x = cx - 165;
      api.state.player.y = cy + 12;
      api.state.player.vx = 0;
      api.state.player.vy = 0;
      api.state.player2.x = cx + 165;
      api.state.player2.y = cy + 12;
      api.state.player2.vx = 0;
      api.state.player2.vy = 0;
      // Pause pet nibbles during the 8-frame magnet-pull distance measurement so ducky never steals a measured snack!
      if (api.state.player.pet) api.state.player.pet.nibbleCooldown = 10;
      if (api.state.player2.pet) api.state.player2.pet.nibbleCooldown = 10;

      const makeEdibleSnack = (idOffset, x, y, speciesId, shape, palette) => ({
        id: api.state.nextEntityId + idOffset,
        speciesId,
        shape,
        palette,
        behavior: 'swim',
        x,
        y,
        vx: 0,
        vy: 0,
        angle: 0,
        facing: x < cx ? 1 : -1,
        size: api.state.player.size * 0.56,
        radius: 22,
        baseSpeed: 70,
        wiggle: 5,
        phase: idOffset * 0.8,
        value: 5,
        score: 45,
        puff: 0,
        spinTimer: 0,
        scared: 0,
        alert: 0,
        vortexPull: 0,
        teamWavePull: 0,
        eyeLookX: 1,
        eyeLookY: 0,
      });

      const leftSnack = makeEdibleSnack(1, cx - 315, cy - 68, 'minnow', 'fish', ['#fde047', '#f59e0b', '#fffbeb']);
      const leftSnack2 = makeEdibleSnack(2, cx - 280, cy + 95, 'shrimp', 'fish', ['#fb7185', '#f43f5e', '#ffe4e6']);
      const rightSnack = makeEdibleSnack(3, cx + 315, cy - 64, 'tang', 'fish', ['#38f8ff', '#0284c7', '#e0f2fe']);
      const rightSnack2 = makeEdibleSnack(4, cx + 285, cy + 92, 'clownfish', 'fish', ['#fb923c', '#ea580c', '#ffffff']);
      const topSnack = makeEdibleSnack(5, cx - 40, cy - 135, 'seahorse', 'fish', ['#4ade80', '#16a34a', '#dcfce7']);
      const botSnack = makeEdibleSnack(6, cx + 45, cy + 138, 'minnow', 'fish', ['#c084fc', '#9333ea', '#f3e8ff']);
      api.state.entities.push(leftSnack, leftSnack2, rightSnack, rightSnack2, topSnack, botSnack);
      api.state.nextEntityId += 10;

      const sp1 = api.spawnSpecial('treasure_snack', cx - 245, cy - 115);
      const sp2 = api.spawnSpecial('treasure_snack', cx + 245, cy - 110);
      sp1.vx = 0; sp1.vy = 0;
      sp2.vx = 0; sp2.vy = 0;

      const dL0 = Math.hypot(api.state.player.x - leftSnack.x, api.state.player.y - leftSnack.y);
      const dR0 = Math.hypot(api.state.player2.x - rightSnack.x, api.state.player2.y - rightSnack.y);

      for (let i = 0; i < 8; i++) api.step(1 / 60);

      const dL1 = Math.hypot(api.state.player.x - leftSnack.x, api.state.player.y - leftSnack.y);
      const dR1 = Math.hypot(api.state.player2.x - rightSnack.x, api.state.player2.y - rightSnack.y);
      const pulledBoth = (dL1 < dL0 - 6) && (dR1 < dR0 - 6) && leftSnack.teamWavePull > 0.25 && rightSnack.teamWavePull > 0.25;

      // Restore ambient gimmicks (keeping our clean pulled snacks + rainbow heart wave!) & center camera for proof screenshot!
      api.state.gimmicks = savedGimmicks;
      api.state.entities.push(...savedEntities.filter((e) => Math.hypot(e.x - cx, e.y - cy) > 360).slice(0, 8));
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.step(0.001);

      return {
        waveTriggered,
        sizeUnchangedOnTrigger,
        pulledBoth,
        dL0: Math.round(dL0),
        dL1: Math.round(dL1),
        dR0: Math.round(dR0),
        dR1: Math.round(dR1),
      };
    });
    assert.equal(teamWaveCheck.waveTriggered, true, '2P Co-op dual-dash triggered Rainbow Team Magnet Wave in browser');
    assert.equal(teamWaveCheck.sizeUnchangedOnTrigger, true, 'Rainbow Team Magnet Wave granted zero free stage jumps');
    assert.equal(teamWaveCheck.pulledBoth, true, `Rainbow Team Magnet Wave pulled edible snacks toward BOTH P1 (${teamWaveCheck.dL0}->${teamWaveCheck.dL1}) & P2 (${teamWaveCheck.dR0}->${teamWaveCheck.dR1})`);
    await assertHudLayoutClean(page, '1340x800 coop rainbow team wave');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'coop-team-wave-1340x800.png') });
    }

    console.log('4. Capturing Clean Wheels Roundabout + Top-Down Runaway Ice Cream Truck + Pet Sidekicks...');
    const wheelsLaneCheck = await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(27); // Wheels realm: Firetruck-Garbage-Truck Mashup!
      api.setHat('firefighter');
      api.setAccessory('cape');
      api.setTrail('rainbow');
      api.setPet('tiny_truck');
      api.state.score = 8640;
      api.state.combo = 5;
      api.state.comboTimer = 2.8;
      api.state.realmTransition = 0;
      api.state.evoCinema = null;
      api.state.evolutionBannerTimer = 0;
      api.state.megaChompTimer = 0;
      api.state.player.invulnTimer = 0;
      api.state.player2.invulnTimer = 0;
      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.5;
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.state.player.x = cx - 220;
      api.state.player.y = cy + 72;
      api.state.player.vx = 200;
      api.state.player.vy = 0;
      api.state.player.angle = 0;
      api.state.player2.x = cx + 225;
      api.state.player2.y = cy - 68;
      api.state.player2.vx = -200;
      api.state.player2.vy = 0;
      api.state.player2.angle = Math.PI;
      if (api.state.player.pet) {
        api.state.player.pet.x = cx - 320;
        api.state.player.pet.y = cy + 92;
        api.state.player.pet.facing = 1;
      }
      if (api.state.player2.pet) {
        api.state.player2.pet.x = cx + 325;
        api.state.player2.pet.y = cy - 88;
        api.state.player2.pet.facing = -1;
      }
      api.state.specials = [];
      api.triggerEncounter('ice_cream_truck');
      // Position the Runaway Ice Cream Truck right in the scenic Wheels roundabout with its rainbow popsicle trail!
      api.state.encounter.x = cx + 55;
      api.state.encounter.y = cy - 6;
      api.state.encounter.vx = 210;
      api.state.specials = [];
      for (let k = 1; k <= 5; k++) {
        api.spawnSpecial('rainbow_popsicle', cx + 55 - k * 68, cy - 6 + Math.sin(k * 1.1) * 32);
      }
      for (let i = 0; i < 6; i++) api.step(1 / 60);
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.step(0.001);
      // Verify zero skyscrapers/roadside props sit inside the roundabout driving lane!
      const roadsideOnRoad = api.state.entities.filter((e) => {
        if (!['skyscraper', 'dumpster', 'fire_hydrant', 'mailbox'].includes(e.speciesId)) return false;
        const dx = Math.abs(e.x - cx);
        const dy = Math.abs(e.y - cy);
        return dy < 200 || dx < 220 || (dx * dx + dy * dy < 305 * 305);
      });
      return { truckOk: api.state.encounter?.kind === 'ice_cream_truck', roadsideOnRoadCount: roadsideOnRoad.length };
    });
    assert.ok(wheelsLaneCheck.truckOk, 'Runaway Ice Cream Truck active in Wheels realm');
    assert.equal(wheelsLaneCheck.roadsideOnRoadCount, 0, 'Wheels roundabout & driving lanes are completely clear of roadside props/helipads');
    await assertHudLayoutClean(page, '1340x800 wheels clean roundabout');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'wheels-clean-roundabout-1340x800.png') });
    }

    console.log('4b. Testing upgraded Toybox icon tabs (Realms / Boss Rush / Party Mini-Games), direct Boss Launch & Victory Polaroid Snapshot...');
    // Keep 2P Co-op active with Propeller Beanie + Superhero Cape to verify Co-op Boss Rush + Polaroid Snapshot!
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setHat('propeller');
      api.setAccessory('cape');
      api.state.encounter = null;
    });
    await page.click('#btn-atlas');
    await page.waitForSelector('#overlay-atlas', { state: 'visible' });
    const modeTabCount = await page.locator('#toybox-mode-tabs .toybox-mode-tab').count();
    assert.equal(modeTabCount, 3, 'Upgraded Toybox displays 3 icon mode tabs (Realms / Bosses / Party)');
    // Switch to Boss Rush tab & verify all 10 Realm Bosses render!
    await page.click('#toybox-tab-bosses');
    await page.waitForSelector('#atlas-boss-grid', { state: 'visible' });
    const bossCardCount = await page.locator('#atlas-boss-grid .atlas-boss-card').count();
    assert.equal(bossCardCount, 10, 'Toybox Boss Rush tab lists all 10 Realm Bosses');
    await page.waitForTimeout(160);
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'toybox-tabs-1340x800.png') });
    }

    // Also verify Party Mini-Games tab lists all 8 Party Spectacles & can launch Duck Parade / Disco Party / Piñata Candy Rain!
    await page.click('#toybox-tab-party');
    await page.waitForSelector('#atlas-party-grid', { state: 'visible' });
    const partyCardCount = await page.locator('#atlas-party-grid .atlas-party-card').count();
    assert.equal(partyCardCount, 8, 'Toybox Party Mini-Games tab lists all 8 Party Spectacles');
    await page.click('#atlas-party-grid [data-party-launch="duck_parade"]');
    await page.waitForSelector('#overlay-atlas', { state: 'hidden' });
    const duckLaunched = await page.evaluate(() => window.__CHOMP__.state.specials.some((s) => s.type === 'parade_duck'));
    assert.ok(duckLaunched, 'Launching Duck Parade from Toybox spawns rubber duck parade immediately');

    // Now launch Giant Zamboni Boss (#4) directly from Toybox Boss Rush tab!
    await page.click('#btn-atlas');
    await page.waitForSelector('#overlay-atlas', { state: 'visible' });
    await page.click('#toybox-tab-bosses');
    await page.waitForSelector('#atlas-boss-grid', { state: 'visible' });
    await page.click('#atlas-boss-grid [data-boss-rush="3"]'); // Realm 3 = Ice Rink Giant Zamboni Boss!
    await page.waitForSelector('#overlay-atlas', { state: 'hidden' });
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.state.activeEvent.introTimer = 0; // clear entrance curtain so boss + arena shine crisply!
      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.52;
      api.state.boss.x = cx + 120;
      api.state.boss.y = cy - 12;
      api.state.player.x = cx - 190;
      api.state.player.y = cy + 36;
      api.state.player.facing = 1;
      api.state.player.angle = -0.15;
      if (api.state.player2) {
        api.state.player2.x = cx - 120;
        api.state.player2.y = cy - 110;
        api.state.player2.facing = 1;
        api.state.player2.angle = 0.25;
      }
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      for (let i = 0; i < 6; i++) api.step(1 / 60);
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.step(0.001);
    });
    const launchedZamboni = await page.evaluate(() => window.__CHOMP__.state.boss?.bossId);
    assert.equal(launchedZamboni, 'boss_ice_zamboni', 'Boss Rush launched Giant Zamboni Boss Fight directly');
    await assertHudLayoutClean(page, '1340x800 toybox boss fight');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'toybox-boss-fight-1340x800.png') });
    }

    // Defeat the Toybox-launched Giant Zamboni Boss -> verify Trophy Room award + Victory Polaroid Snapshot Celebration!
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.state.entities = []; // isolate from random ice creatures/gimmicks during deterministic boss orb hits!
      api.state.gimmicks = [];
      api.state.specials = [];
      api.state.player.invulnTimer = 5;
      if (api.state.player2) api.state.player2.invulnTimer = 5;
      api.state.score = 14850;
      for (let round = 0; round < 6 && api.state.boss; round++) {
        const orb = api.state.boss.orbs?.find((o) => o.active);
        if (!orb) break;
        const a = orb.angle + api.state.boss.phase * 0.9;
        api.state.player.x = api.state.boss.x + Math.cos(a) * (api.state.boss.radius * 1.48);
        api.state.player.y = api.state.boss.y + Math.sin(a) * (api.state.boss.radius * 1.48);
        api.state.player.vx = 0;
        api.state.player.vy = 0;
        api.step(0.016);
      }
    });
    await page.waitForSelector('#overlay-snapshot', { state: 'visible', timeout: 5000 });
    await page.waitForTimeout(200);
    const snapshotCheck = await page.evaluate(() => {
      const hasZamboniTrophy = window.__CHOMP__.progress.bossesDefeated.includes('boss_ice_zamboni');
      const canvas = document.getElementById('snapshot-canvas');
      const ctx = canvas.getContext('2d');
      const px = ctx.getImageData(canvas.width >> 1, canvas.height >> 1, 1, 1).data;
      const wheelOfferVisible = Boolean(document.getElementById('btn-snapshot-wheel') && !document.getElementById('btn-snapshot-wheel').classList.contains('hidden'));
      return { hasZamboniTrophy, nonBlankCenter: px[3] > 200, wheelOfferVisible };
    });
    assert.ok(snapshotCheck.hasZamboniTrophy, 'Beating Toybox-launched Giant Zamboni awarded its shiny trophy in Trophy Room');
    assert.ok(snapshotCheck.nonBlankCenter, 'Victory Polaroid Snapshot canvas rendered crisp non-blank artwork');
    assert.ok(snapshotCheck.wheelOfferVisible, 'Victory Polaroid offers the Surprise Prize Wheel button after beating a boss');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'victory-snapshot-1340x800.png') });
    }
    // Verify tapping the Prize Wheel button directly from the Victory Polaroid opens the Surprise Prize Wheel!
    await page.click('#btn-snapshot-wheel');
    await page.waitForSelector('#overlay-wheel', { state: 'visible' });
    await page.click('#btn-wheel-close');
    await page.waitForSelector('#overlay-wheel', { state: 'hidden' });

    // Verify Sneezy Pepper Cloud in Kitchen runs cleanly with zero errors!
    const pepperTreats = await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(31);
      api.state.entities = [];
      api.state.gimmicks = [];
      api.state.specials = [];
      api.state.player.x = 120;
      api.state.player.y = 120;
      api.state.player.vx = 0;
      api.state.player.vy = 0;
      if (api.state.player.pet) api.state.player.pet.nibbleCooldown = 10;
      if (api.state.player2) {
        api.state.player2.x = 180;
        api.state.player2.y = 120;
        api.state.player2.vx = 0;
        api.state.player2.vy = 0;
        if (api.state.player2.pet) api.state.player2.pet.nibbleCooldown = 10;
      }
      api.triggerEncounter('sneezy_pepper');
      let sawTreats = false;
      for (let i = 0; i < 75; i++) {
        api.step(1 / 60);
        if (api.state.specials.some((s) => s.type === 'golden_seasoning')) sawTreats = true;
      }
      return sawTreats;
    });
    assert.ok(pepperTreats, 'Sneezy Pepper Cloud scattered golden seasoning treats in Kitchen');

    // Switch back to 1-Player Adventure mode to verify zero regressions + Toybox Atlas + Star Ocean Meteor Piñata!
    await page.evaluate(() => {
      window.__CHOMP__.setMode('adventure');
      window.__CHOMP__.start('adventure');
    });
    await page.waitForSelector('#btn-dash-p2', { state: 'hidden' });

    // Open Evolution Atlas / Toybox -> Realms tab -> Unlock all 56 -> verify 1-tap jump!
    await page.click('#btn-atlas');
    await page.waitForSelector('#overlay-atlas', { state: 'visible' });
    await page.click('#toybox-tab-realms');
    await page.waitForSelector('#atlas-realm-tabs', { state: 'visible' });
    const tabCount = await page.locator('#atlas-realm-tabs .realm-tab').count();
    assert.equal(tabCount, 10, 'Atlas shows all 10 realm tabs');
    await page.click('#btn-atlas-unlock');
    const unlockedText = await page.locator('#atlas-count').textContent();
    assert.equal(unlockedText.trim(), '56 / 56', 'Tapping Toybox Unlock-All Key unlocks all 56 stages immediately');
    await page.click('#atlas-realm-tabs [data-realm="8"]');
    await page.waitForTimeout(120);
    await page.click('#atlas-stage-grid [data-stage-jump="47"]');
    await page.waitForSelector('#overlay-atlas', { state: 'hidden' });
    await page.waitForSelector('#hud', { state: 'visible' });

    console.log('5. Capturing Meteor Piñata in upgraded Star Ocean / Cosmic realm...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(47); // Ringed Gas Giant in Star Ocean!
      api.setHat('viking');
      api.setAccessory('shades');
      api.setTrail('stardust');
      api.state.score = 26480;
      api.state.combo = 6;
      api.state.comboTimer = 2.8;
      api.state.player.invulnTimer = 0;
      api.state.realmTransition = 0;
      api.state.evoCinema = null;
      api.state.evolutionBannerTimer = 0;
      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.5;
      api.state.player.x = cx - 175;
      api.state.player.y = cy + 16;
      api.state.player.vx = 140;
      api.state.player.vy = 0;
      api.state.player.facing = 1;
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.state.specials = [];
      api.triggerEncounter('meteor_pinata');
      api.state.encounter.x = cx + 110;
      api.state.encounter.y = cy - 12;
      api.state.encounter.vx = -48;
      api.state.encounter.vy = 10;
      // Surround the Meteor Piñata with a glittering burst of glowing star-candy treats (clear of the 3 top star-pips!)
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
        api.spawnSpecial('star_candy', cx + 110 + Math.cos(a) * (135 + (k % 2) * 32), cy - 12 + Math.sin(a) * (112 + (k % 2) * 24));
      }
      for (let i = 0; i < 6; i++) api.step(1 / 60);
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.step(0.001);
    });
    await assertHudLayoutClean(page, '1340x800 space pinata');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'space-pinata-1340x800.png') });
    }

    console.log('5b. Verifying v11 Hidden Treasure Chest / Surprise Egg pop + Reef & Space/Ice Weather Spectacles...');
    // 5b-1: Treasure Chest popping open into a joyful shower of snacks + unlock toast (zero stage-size shortcut!)
    // Read all assertions atomically inside one evaluate so live rAF drift or random reef currents/predators never race the Surprise Egg check!
    const treasureCheck = await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setMode('coop');
      api.start('coop');
      api.setStage(6); // Sunlit Coral Reef!
      api.setHat('crown');
      api.setAccessory('wings');
      api.setPet('ducky');
      api.state.score = 4280;
      api.state.combo = 4;
      api.state.comboTimer = 3.0;
      api.state.player.invulnTimer = 0;
      api.state.player2.invulnTimer = 0;
      api.state.player.vx = 0;
      api.state.player.vy = 0;
      api.state.player2.vx = 0;
      api.state.player2.vy = 0;
      api.state.input.pointerActive = false;
      api.state.input2.pointerActive = false;
      api.state.realmTransition = 0;
      api.state.evolutionBannerTimer = 0;
      api.state.feverTimer = 0;
      api.state.megaChompTimer = 0;
      api.state.activeEvent = null;
      api.state.encounter = null;
      api.state.boss = null;
      api.state.specials = [];
      api.state.treasureBursts = [];
      api.state._forceTreasureReward = true;

      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.54;
      api.state.player.x = cx - 95;
      api.state.player.y = cy + 16;
      api.state.player.facing = 1;
      api.state.player2.x = cx + 165;
      api.state.player2.y = cy + 28;
      api.state.player2.facing = -1;
      api.state.camera.x = cx;
      api.state.camera.y = cy;

      // Isolate entities & gimmicks during deterministic pacing & Surprise Egg spawn verification!
      const savedEntities = api.state.entities;
      const savedGimmicks = api.state.gimmicks;
      api.state.entities = [];
      api.state.gimmicks = [];
      if (api.state.player.pet) api.state.player.pet.nibbleCooldown = 10;
      if (api.state.player2.pet) api.state.player2.pet.nibbleCooldown = 10;

      // 1) Pop a glowing Hidden Treasure Chest right beside P1 and verify targetSize is 100% unchanged!
      const sizeBefore = api.state.player.targetSize;
      const chest = api.spawnHiddenTreasure({ kind: 'treasure_chest', x: cx - 55, y: cy + 16 });
      chest.hp = 1;
      chest.hitCooldown = 0;
      api.state.player.x = cx - 60;
      api.state.player.y = cy + 16;
      api.step(1 / 60);
      api.state._forceTreasureReward = false;
      const sizeUnchangedOnPop = (api.state.player.targetSize === sizeBefore);

      // 2) Also verify eating showered treasure snacks awards score WITHOUT increasing targetSize!
      const poppedSnacks = api.state.specials.filter((sp) => sp.type === 'treasure_snack');
      const poppedSnackTotal = poppedSnacks.length;
      // Move P1 cleanly aside so only the 2 explicitly taste-tested snacks are collected (no accidental drift collisions!)
      api.state.player.x = cx - 260;
      api.state.player.y = cy + 24;
      const scoreAfterPop = api.state.score;
      for (const sn of poppedSnacks.slice(0, 2)) {
        sn.x = api.state.player.x + 2;
        sn.y = api.state.player.y;
        api.step(1 / 60);
      }
      const sizeUnchanged = sizeUnchangedOnPop && (api.state.player.targetSize === sizeBefore);
      const snackScoreGain = api.state.score - scoreAfterPop;

      // 3) Verify auto-placed Surprise Egg in 2P Co-op spawns cleanly clear of BOTH P1 and P2!
      api.state.player.x = cx - 185;
      api.state.player.y = cy + 24;
      api.state.player.vx = 0;
      api.state.player.vy = 0;
      api.state.player.facing = 1;
      api.state.player2.x = cx + 225;
      api.state.player2.y = cy + 36;
      api.state.player2.vx = 0;
      api.state.player2.vy = 0;
      api.state.player2.facing = -1;
      const autoEgg = api.spawnHiddenTreasure({ kind: 'surprise_egg' });
      const autoEggSafe = Boolean(
        autoEgg &&
        Math.hypot(autoEgg.x - api.state.player.x, autoEgg.y - api.state.player.y) >= 140 &&
        Math.hypot(autoEgg.x - api.state.player2.x, autoEgg.y - api.state.player2.y) >= 140
      );
      // Reposition egg to a scenic spot well clear of P1 & P2 (>= 155px) for the proof screenshot,
      // and restore only reef fish/gimmicks safely outside the players' & egg's immediate buffer!
      autoEgg.x = cx + 95;
      autoEgg.y = cy - 72;
      api.state.entities = savedEntities.filter((e) =>
        Math.hypot(e.x - api.state.player.x, e.y - api.state.player.y) > 150 &&
        Math.hypot(e.x - api.state.player2.x, e.y - api.state.player2.y) > 150
      );
      api.state.gimmicks = savedGimmicks.filter((g) =>
        Math.hypot(g.x - api.state.player.x, g.y - api.state.player.y) > 180 &&
        Math.hypot(g.x - api.state.player2.x, g.y - api.state.player2.y) > 180
      );
      for (let i = 0; i < 8; i++) api.step(1 / 60);
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.step(0.001);

      return {
        sizeUnchanged,
        snackScoreGain,
        poppedSnackTotal,
        autoEggSafe,
        snackCount: api.state.specials.filter((sp) => sp.type === 'treasure_snack').length,
        burstCount: api.state.treasureBursts.length,
        eggPresent: api.state.specials.some((sp) => sp.type === 'surprise_egg'),
        toastVisible: !document.getElementById('treasure-unlock-toast').classList.contains('hidden'),
      };
    });
    assert.equal(treasureCheck.sizeUnchanged, true, 'Popping Treasure Chest and eating its snacks in browser must NOT shorten stage pacing');
    assert.ok(treasureCheck.snackScoreGain >= 170, `Eating popped treasure snacks awards joyful score (got +${treasureCheck.snackScoreGain})`);
    assert.ok(treasureCheck.poppedSnackTotal >= 10 && treasureCheck.snackCount >= 6, `Popping Treasure Chest showers abundant snacks (${treasureCheck.poppedSnackTotal} popped, ${treasureCheck.snackCount} remaining after taste-test)`);
    assert.ok(treasureCheck.burstCount >= 1, 'Open Treasure Chest lid burst animation renders');
    assert.equal(treasureCheck.autoEggSafe, true, 'Auto-placed Surprise Egg spawns safely clear of both P1 and P2 in 2P Co-op');
    assert.equal(treasureCheck.eggPresent, true, 'Hidden Surprise Egg spawns cleanly in realm');
    await assertHudLayoutClean(page, '1340x800 treasure chest pop');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'treasure-chest-1340x800.png') });
    }

    // 5b-2: Coral Reef Ambient Weather Spectacle (sunbeams + rising bubbles, crisp readable hero & snacks!)
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setMode('adventure');
      api.start('adventure');
      api.setStage(6); // Clownfish in Coral Reef!
      api.setHat('crown');
      api.setAccessory('none');
      api.setPet('baby_shark');
      api.state.score = 1860;
      api.state.player.invulnTimer = 0;
      api.state.realmTransition = 0;
      api.state.evolutionBannerTimer = 0;
      api.state.activeEvent = null;
      api.state.treasureUnlockPop = null;
      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.52;
      api.state.player.x = cx - 40;
      api.state.player.y = cy + 12;
      api.state.player.facing = 1;
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.state.time = 2.4;
      for (let i = 0; i < 6; i++) api.step(1 / 60);
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.step(0.001);
    });
    await assertHudLayoutClean(page, '1340x800 weather reef');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'weather-reef-1340x800.png') });
    }

    // 5b-3: Second Realm Weather Spectacle — Space Star Ocean shooting stars & nebula shimmer (also verify Ice Rink snow & World Map leaves!)
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setStage(18); // Ice Rink soft snow quick render check
      api.step(1 / 60);
      api.setStage(35); // World Map drifting leaves quick render check
      api.step(1 / 60);
      api.setStage(47); // Cosmos Star Ocean with shooting stars!
      api.setHat('astro');
      api.setAccessory('cape');
      api.setPet('mini_planet');
      api.state.score = 31420;
      api.state.player.invulnTimer = 0;
      api.state.realmTransition = 0;
      api.state.evolutionBannerTimer = 0;
      api.state.activeEvent = null;
      api.state.encounter = null;
      api.state.boss = null;
      api.state.treasureUnlockPop = null;
      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.52;
      api.state.player.x = cx - 35;
      api.state.player.y = cy + 18;
      api.state.player.facing = 1;
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      // Pick timestamp right when multiple shooting stars streak gracefully across the open starfield!
      api.state.time = 3.05;
      for (let i = 0; i < 4; i++) api.step(1 / 60);
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.step(0.001);
    });
    await assertHudLayoutClean(page, '1340x800 weather space');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'weather-space-or-rink-1340x800.png') });
    }

    console.log('5c. Verifying v13 Silly Honk / Dance Emote, Interactive Realm Critters & Wheels Painted Trucks / Traffic Light...');
    // Deterministic Coral Reef Honk + Waving Crab proof (isolated from random spawns & pet nibbles!)
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setMode('adventure');
      api.start('adventure');
      api.setStage(6); // Coral Reef Clownfish!
      api.setHat('crown');
      api.setAccessory('none');
      api.setPet('none'); // isolate from pet nibbles
      api.setPaint('rainbow');
      api.state.score = 2480;
      api.state.specials = [];
      api.state.gimmicks = [];
      api.state.activeEvent = null;
      api.state.encounter = null;
      api.state.boss = null;
      api.state.evolutionBannerTimer = 0;
      api.state.treasureUnlockPop = null;
      api.state.realmTransition = 0;
      api.state.player.invulnTimer = 0;
      api.state.player.vx = 0;
      api.state.player.vy = 0;
      api.state.input.pointerActive = false;
      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.52;
      api.state.player.x = cx - 80;
      api.state.player.y = cy + 35;
      api.state.player.facing = 1;
      // Keep scenic background reef fish well outside a 260px safe bubble around hero so zero collisions can occur!
      api.state.entities = api.state.entities.filter((e) => Math.hypot(e.x - api.state.player.x, e.y - api.state.player.y) > 260);
      // Place waving crab clearly in scenic foreground-right of hero!
      if (api.state.critters && api.state.critters.length > 0) {
        api.state.critters[0].x = cx + 190;
        api.state.critters[0].y = cy + 68;
        api.state.critters[0].cheerTimer = 0;
        api.state.critters[0].cooldown = 0;
      }
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.step(0.001);
    });
    const reefEmoteCheck = await page.evaluate(() => {
      const api = window.__CHOMP__;
      const sizeBefore = api.state.player.targetSize;
      // Trigger via direct deterministic input flag (matching #btn-emote / Space / H)
      api.state.input.emoteRequested = true;
      api.step(1 / 60);
      // Step ~0.48s (29 frames) so the snappy 360° spin completes into an upright boogie-dance
      // while the chunky musical notes fan out vividly around the crisp Rainbow Clownfish!
      for (let i = 0; i < 29; i++) api.step(1 / 60);
      return {
        emoteActive: api.state.player.emoteTimer > 0.5,
        hasNotes: api.state.particles.some((p) => p.kind === 'note'),
        noteCount: api.state.particles.filter((p) => p.kind === 'note').length,
        crabCheering: api.state.critters[0]?.cheerTimer > 1.0,
        crabKind: api.state.critters[0]?.kind,
        sizeUnchanged: api.state.player.targetSize === sizeBefore,
        emoteBtnVisible: !document.getElementById('btn-emote').classList.contains('hidden'),
      };
    });
    assert.equal(reefEmoteCheck.emoteActive, true, 'Silly Honk / Dance Emote activates in Coral Reef');
    assert.equal(reefEmoteCheck.hasNotes, true, 'Silly Honk puffs visible musical notes');
    assert.equal(reefEmoteCheck.crabCheering, true, 'Interactive Reef Waving Crab bounces & waves back when hero honks');
    assert.equal(reefEmoteCheck.crabKind, 'waving_crab', 'Coral Reef critter is the shy waving crab');
    assert.equal(reefEmoteCheck.sizeUnchanged, true, 'Honk & waving crab never shorten stage pacing');
    assert.equal(reefEmoteCheck.emoteBtnVisible, true, 'Icon-only #btn-emote button visible in gameplay HUD');
    await assertHudLayoutClean(page, '1340x800 honk critters reef');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'honk-critters-1340x800.png') });
    }

    // Verify desktop KeyH and Space trigger P1 Emote cleanly, and #btn-emote-p2 triggers P2 Emote in 2P Co-op!
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.state.player.emoteTimer = 0;
      api.state.player.emoteCooldown = 0;
    });
    await page.keyboard.press('KeyH');
    await page.waitForTimeout(80);
    const keyHActive = await page.evaluate(() => window.__CHOMP__.state.player.emoteTimer > 0);
    assert.equal(keyHActive, true, 'Pressing H on desktop triggers Silly Honk / Dance Emote');

    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.state.player.emoteTimer = 0;
      api.state.player.emoteCooldown = 0;
    });
    await page.keyboard.press('Space');
    await page.waitForTimeout(80);
    const spaceActive = await page.evaluate(() => window.__CHOMP__.state.player.emoteTimer > 0);
    assert.equal(spaceActive, true, 'Pressing Space on desktop triggers Silly Honk / Dance Emote');

    // Deterministic Wheels Roundabout proof: Interactive Traffic Light flashing GREEN + Painted 2P Trucks!
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setMode('coop');
      api.start('coop');
      api.setStage(27); // Firetruck-Garbage-Truck Mashup in Wheels Roundabout!
      api.setHat('firefighter');
      api.setAccessory('none');
      api.setPet('none'); // deterministic isolation
      api.setPaint('golden');
      api.state.score = 19450;
      api.state.entities = [];
      api.state.specials = [];
      api.state.activeEvent = null;
      api.state.encounter = null;
      api.state.boss = null;
      api.state.evolutionBannerTimer = 0;
      api.state.treasureUnlockPop = null;
      api.state.realmTransition = 0;
      api.state.player.invulnTimer = 0;
      api.state.player2.invulnTimer = 0;
      api.state.player.vx = 0;
      api.state.player.vy = 0;
      api.state.player2.vx = 0;
      api.state.player2.vy = 0;
      api.state.input.pointerActive = false;
      api.state.input2.pointerActive = false;
      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.52;
      api.state.player.x = cx - 155;
      api.state.player.y = cy + 65;
      api.state.player.angle = -0.15;
      api.state.player.facing = 1;
      api.state.player2.x = cx + 155;
      api.state.player2.y = cy - 55;
      api.state.player2.angle = Math.PI + 0.15;
      api.state.player2.facing = -1;
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      // Trigger BOTH brothers honking so the Wheels Traffic Lights flash bright GREEN & raise checkered flags!
      api.state.input.emoteRequested = true;
      api.state.input2.emoteRequested = true;
      for (let i = 0; i < 28; i++) api.step(1 / 60);
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.step(0.001);
    });
    const wheelsCritterCheck = await page.evaluate(() => {
      const api = window.__CHOMP__;
      const lights = (api.state.critters || []).filter((c) => c.kind === 'traffic_light');
      return {
        lightCount: lights.length,
        anyGreen: lights.some((c) => c.lightState === 'green' && c.cheerTimer > 1.0),
        p1Emote: api.state.player.emoteTimer > 0.5,
        p2Emote: api.state.player2.emoteTimer > 0.5,
        paint: api.state.selectedPaint,
        p2EmoteBtnVisible: !document.getElementById('btn-emote-p2').classList.contains('hidden'),
      };
    });
    assert.ok(wheelsCritterCheck.lightCount >= 2, `Wheels Roundabout shows interactive Traffic Lights (${wheelsCritterCheck.lightCount})`);
    assert.equal(wheelsCritterCheck.anyGreen, true, 'Wheels Traffic Light flashes bright GREEN with sparkle cheer');
    assert.equal(wheelsCritterCheck.p1Emote, true, 'Wheels P1 painted truck performs Honk/Dance emote');
    assert.equal(wheelsCritterCheck.p2Emote, true, 'Wheels P2 painted truck performs Honk/Dance emote');
    assert.equal(wheelsCritterCheck.paint, 'golden', 'Painted trucks render with selected Golden Sparkle Hero Paint');
    assert.equal(wheelsCritterCheck.p2EmoteBtnVisible, true, 'Co-op P2 Emote button visible cleanly beside P2 Dash');
    await assertHudLayoutClean(page, '1340x800 wheels traffic light painted trucks');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'wheels-traffic-light-1340x800.png') });
    }

    console.log('5d. Verifying v14 Separate P1/P2 Dress-Up ("My Own Look!"), Expressive Boss Reactions & Victory Polaroid Photo Album...');
    // 1) Open Trophy Room, use the icon-only ★1 (cyan) / ♥2 (pink) switcher pill to dress P1 & P2 in two completely different outfits!
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.awardBossTrophy('boss_octopus');
      api.awardBossTrophy('boss_ice_zamboni');
      api.awardBossTrophy('boss_wheels_monster');
      api.awardMilestoneSticker('coop_high_five');
      api.awardMilestoneSticker('mega_chomp');
      api.openTrophyRoom('trophies');
    });
    await page.waitForSelector('#overlay-trophy', { state: 'visible' });
    await page.waitForSelector('#trophy-player-switcher', { state: 'visible' });

    // Dress P1 (★1 cyan): Golden Crown + Cool Shades + Golden Sparkle Paint + Rubber Ducky!
    await page.click('#trophy-switch-p1');
    await page.click('#trophy-hat-picker [data-hat="crown"]');
    await page.click('#trophy-accessory-picker [data-accessory="shades"]');
    await page.click('#trophy-paint-picker [data-paint="golden"]');
    await page.click('#trophy-pet-picker [data-pet="ducky"]');

    // Switch to P2 (♥2 pink) and dress P2 completely differently: Firefighter Helmet + Superhero Cape + Rainbow Paint + Baby Shark!
    await page.click('#trophy-switch-p2');
    await page.click('#trophy-hat-picker [data-hat="firefighter"]');
    await page.click('#trophy-accessory-picker [data-accessory="cape"]');
    await page.click('#trophy-paint-picker [data-paint="rainbow"]');
    await page.click('#trophy-pet-picker [data-pet="baby_shark"]');
    await page.waitForTimeout(120);

    const p1p2TrophyState = await page.evaluate(() => {
      const api = window.__CHOMP__;
      const saved = JSON.parse(localStorage.getItem('chomp_cosmos_v2_save') || '{}');
      const bar = document.getElementById('trophy-dressup-bar');
      const c = document.getElementById('trophy-preview-canvas');
      const ctx = c.getContext('2d');
      const p1Px = ctx.getImageData(Math.round(c.width * 0.34), Math.round(c.height * 0.49), 1, 1).data;
      const p2Px = ctx.getImageData(Math.round(c.width * 0.66), Math.round(c.height * 0.49), 1, 1).data;
      return {
        activePlayer: api.getActiveDressUpPlayer(),
        editingP2Class: bar.classList.contains('editing-p2'),
        p1: { hat: saved.selectedHat, acc: saved.selectedAccessory, paint: saved.selectedPaint, pet: saved.selectedPet },
        p2: { hat: saved.selectedHat2, acc: saved.selectedAccessory2, paint: saved.selectedPaint2, pet: saved.selectedPet2 },
        previewRendered: p1Px[3] > 50 && p2Px[3] > 50,
      };
    });
    assert.equal(p1p2TrophyState.activePlayer, 2, 'Trophy Room switcher toggled cleanly to ♥2 (Player 2)');
    assert.equal(p1p2TrophyState.editingP2Class, true, 'Trophy Room wardrobe highlights pink when editing ♥2');
    assert.deepEqual(p1p2TrophyState.p1, { hat: 'crown', acc: 'shades', paint: 'golden', pet: 'ducky' }, 'P1 dress-up saved independently');
    assert.deepEqual(p1p2TrophyState.p2, { hat: 'firefighter', acc: 'cape', paint: 'rainbow', pet: 'baby_shark' }, 'P2 dress-up saved independently');
    assert.equal(p1p2TrophyState.previewRendered, true, 'Trophy Room preview renders both brothers cleanly');

    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'p1-p2-dressup-1340x800.png') });
    }
    await page.click('#btn-trophy-close');
    await page.waitForSelector('#overlay-trophy', { state: 'hidden' });

    // 2) Verify persistence across full page reload + Title Screen ★1/♥2 switcher pill + 2P Co-op gameplay distinct looks!
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('#btn-play', { state: 'visible' });
    await page.waitForFunction(() => {
      const api = window.__CHOMP__;
      if (!api) return false;
      const bg = api.areImagesLoaded();
      const sp = api.areSpritesLoaded();
      return bg.loaded === bg.total && sp.loaded === sp.total;
    }, { timeout: 15000 });

    const reloadedLooks = await page.evaluate(() => {
      const s = window.__CHOMP__.state;
      return {
        p1: { hat: s.selectedHat, acc: s.selectedAccessory, paint: s.selectedPaint, pet: s.selectedPet },
        p2: { hat: s.selectedHat2, acc: s.selectedAccessory2, paint: s.selectedPaint2, pet: s.selectedPet2 },
      };
    });
    assert.deepEqual(reloadedLooks.p1, { hat: 'crown', acc: 'shades', paint: 'golden', pet: 'ducky' }, 'P1 dress-up persisted across full reload');
    assert.deepEqual(reloadedLooks.p2, { hat: 'firefighter', acc: 'cape', paint: 'rainbow', pet: 'baby_shark' }, 'P2 dress-up persisted across full reload');

    // Verify Title Screen ★1/♥2 switcher pill works cleanly too!
    await page.click('#title-switch-p2');
    const titleSwitchOk = await page.evaluate(() => ({
      active: window.__CHOMP__.getActiveDressUpPlayer(),
      hasP2Class: document.getElementById('title-cosmetics-panel').classList.contains('editing-p2'),
      firefighterActive: document.querySelector('#hat-picker [data-hat="firefighter"]').classList.contains('active'),
    }));
    assert.equal(titleSwitchOk.active, 2, 'Title switcher switches to ♥2');
    assert.equal(titleSwitchOk.hasP2Class, true, 'Title cosmetics panel shows pink ♥2 highlight');
    assert.equal(titleSwitchOk.firefighterActive, true, 'Title hat picker reflects P2 equipped firefighter helmet');
    await page.click('#title-switch-p1');

    // Deterministic 2P Co-op gameplay showcase: P1 & P2 wearing completely separate outfits, paints & pets!
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setMode('coop');
      api.start('coop');
      api.setStage(6); // Sunlit Coral Reef!
      api.state.score = 12480;
      api.state.entities = [];
      api.state.specials = [];
      api.state.gimmicks = [];
      api.state.activeEvent = null;
      api.state.encounter = null;
      api.state.boss = null;
      api.state.evolutionBannerTimer = 0;
      api.state.treasureUnlockPop = null;
      api.state.realmTransition = 0;
      api.state.player.invulnTimer = 0;
      api.state.player2.invulnTimer = 0;
      api.state.player.vx = 0;
      api.state.player.vy = 0;
      api.state.player2.vx = 0;
      api.state.player2.vy = 0;
      api.state.input.pointerActive = false;
      api.state.input2.pointerActive = false;
      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.54;
      api.state.player.x = cx - 155;
      api.state.player.y = cy;
      api.state.player.facing = 1;
      api.state.player2.x = cx + 155;
      api.state.player2.y = cy;
      api.state.player2.facing = -1;
      if (api.state.player.pet) {
        api.state.player.pet.x = cx - 260;
        api.state.player.pet.y = cy + 28;
        api.state.player.pet.facing = 1;
        api.state.player.pet.nibbleCooldown = 10;
      }
      if (api.state.player2.pet) {
        api.state.player2.pet.x = cx + 260;
        api.state.player2.pet.y = cy + 28;
        api.state.player2.pet.facing = -1;
        api.state.player2.pet.nibbleCooldown = 10;
      }
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.step(0.001);
    });
    const coopPetsCheck = await page.evaluate(() => ({
      p1Pet: window.__CHOMP__.state.player.pet?.petId,
      p2Pet: window.__CHOMP__.state.player2.pet?.petId,
      p1Hat: window.__CHOMP__.state.selectedHat,
      p2Hat: window.__CHOMP__.state.selectedHat2,
      p1Paint: window.__CHOMP__.state.selectedPaint,
      p2Paint: window.__CHOMP__.state.selectedPaint2,
    }));
    assert.equal(coopPetsCheck.p1Pet, 'ducky', 'Gameplay P1 renders with Rubber Ducky pet');
    assert.equal(coopPetsCheck.p2Pet, 'baby_shark', 'Gameplay P2 renders with Baby Shark pet');
    assert.notEqual(coopPetsCheck.p1Hat, coopPetsCheck.p2Hat, 'Gameplay P1 & P2 wear different hats');
    assert.notEqual(coopPetsCheck.p1Paint, coopPetsCheck.p2Paint, 'Gameplay P1 & P2 wear different paints');
    await assertHudLayoutClean(page, '1340x800 coop distinct looks');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'coop-distinct-looks-1340x800.png') });
    }

    // 3) Expressive Boss Reactions & Kid-Friendly Telegraphs (wind-up -> bonked surprised face -> defeated dizzy stars)!
    const bossReactCheck = await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setMode('coop');
      api.start('coop');
      api.launchBossRush(1); // Giant Crowned Octopus in sunlit Coral Reef!
      api.state.entities = [];
      api.state.specials = [];
      api.state.gimmicks = [];
      api.state.activeEvent.introTimer = 0;
      api.state.evolutionBannerTimer = 0;
      api.state.realmTransition = 0;
      api.state.player.invulnTimer = 0;
      api.state.player2.invulnTimer = 0;
      api.state.input.pointerActive = false;
      api.state.input2.pointerActive = false;
      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.54;
      api.state.boss.x = cx;
      api.state.boss.y = cy;
      api.state.boss.vx = 0;
      api.state.boss.vy = 0;
      api.state.player.x = cx - 220;
      api.state.player.y = cy + 60;
      api.state.player.facing = 1;
      api.state.player2.x = cx + 220;
      api.state.player2.y = cy + 60;
      api.state.player2.facing = -1;
      if (api.state.player.pet) { api.state.player.pet.x = cx - 300; api.state.player.pet.y = cy + 85; api.state.player.pet.nibbleCooldown = 10; }
      if (api.state.player2.pet) { api.state.player2.pet.x = cx + 300; api.state.player2.pet.y = cy + 85; api.state.player2.pet.nibbleCooldown = 10; }
      api.state.camera.x = cx;
      api.state.camera.y = cy;

      // Test wind-up telegraph first
      api.triggerBossWindup();
      const windupState = api.state.boss.reactionState;
      const windupTimer = api.state.boss.windupTimer;

      // Now bonk orb #1 cleanly for wide surprised eyes + pink comic bump lump!
      const orb0 = api.state.boss.orbs.find((o) => o.active);
      const a0 = orb0.angle + api.state.boss.phase * 0.9;
      api.state.player.x = api.state.boss.x + Math.cos(a0) * (api.state.boss.radius * 1.48);
      api.state.player.y = api.state.boss.y + Math.sin(a0) * (api.state.boss.radius * 1.48);
      api.state.player.vx = 0;
      api.state.player.vy = 0;
      api.step(0.016);
      const bonkedState = api.state.boss.reactionState;
      const bonkTimer = api.state.boss.bonkTimer;
      // Frame both brothers cleanly beside the bonked surprised boss!
      api.state.player.x = cx - 205;
      api.state.player.y = cy + 55;
      api.state.player.facing = 1;
      api.state.player.vx = 0;
      api.state.player.vy = 0;
      api.state.player2.x = cx + 205;
      api.state.player2.y = cy + 55;
      api.state.player2.facing = -1;
      api.state.player2.vx = 0;
      api.state.player2.vy = 0;
      if (api.state.player.pet) { api.state.player.pet.x = cx - 295; api.state.player.pet.y = cy + 25; api.state.player.pet.facing = 1; }
      if (api.state.player2.pet) { api.state.player2.pet.x = cx + 295; api.state.player2.pet.y = cy - 18; api.state.player2.facing = -1; }
      api.state.boss.x = cx;
      api.state.boss.y = cy - 10;
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.step(0.001);
      return { windupState, windupTimer, bonkedState, bonkTimer };
    });
    assert.equal(bossReactCheck.windupState, 'windup', 'Boss enters playful wind-up telegraph state');
    assert.ok(bossReactCheck.windupTimer >= 1.0, 'Boss wind-up gives >= 1.0s dodge window');
    assert.equal(bossReactCheck.bonkedState, 'bonked', 'Boss enters bonked surprised state on orb pop');
    assert.ok(bossReactCheck.bonkTimer > 0.7, 'Boss bonked surprised face persists visibly');
    await assertHudLayoutClean(page, '1340x800 boss reaction bonked');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'boss-reaction-1340x800.png') });
    }

    // Now finish defeating the boss -> verify goofy swirling dizzy stars FX + auto-save into Victory Polaroid Photo Album!
    const dizzyAndAlbum = await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.state.entities = [];
      api.state.specials = [];
      api.state.gimmicks = [];
      api.state.score = 18640;
      for (let k = 0; k < 6 && api.state.boss; k++) {
        const orb = api.state.boss.orbs.find((o) => o.active);
        if (!orb) break;
        const a = orb.angle + api.state.boss.phase * 0.9;
        api.state.player.x = api.state.boss.x + Math.cos(a) * (api.state.boss.radius * 1.48);
        api.state.player.y = api.state.boss.y + Math.sin(a) * (api.state.boss.radius * 1.48);
        api.state.player.vx = 0;
        api.state.player.vy = 0;
        api.step(0.016);
      }
      return {
        bossNull: api.state.boss === null,
        dizzyState: api.state.defeatedBossFx?.reactionState || null,
        albumLen: api.progress.polaroidAlbum?.length || 0,
        newestBoss: api.progress.polaroidAlbum?.[0]?.bossId || null,
        newestP1Hat: api.progress.polaroidAlbum?.[0]?.p1?.hat || null,
        newestP2Hat: api.progress.polaroidAlbum?.[0]?.p2?.hat || null,
      };
    });
    assert.equal(dizzyAndAlbum.bossNull, true, 'Boss defeated after remaining bonks');
    assert.equal(dizzyAndAlbum.dizzyState, 'defeated', 'Defeated boss displays goofy swirling dizzy stars FX');
    assert.ok(dizzyAndAlbum.albumLen >= 1, 'Boss victory automatically saved Polaroid to Photo Album');
    assert.equal(dizzyAndAlbum.newestBoss, 'boss_octopus', 'Newest album Polaroid captures exact defeated boss');
    assert.equal(dizzyAndAlbum.newestP1Hat, 'crown', 'Saved Polaroid records P1 exact hat');
    assert.equal(dizzyAndAlbum.newestP2Hat, 'firefighter', 'Saved Polaroid records P2 exact hat');

    // Wait for Victory Polaroid overlay to appear after dizzy-stars beat, then close it cleanly
    await page.waitForSelector('#overlay-snapshot', { state: 'visible', timeout: 5000 });
    await page.click('#btn-snapshot-continue');
    await page.waitForSelector('#overlay-snapshot', { state: 'hidden' });

    // 4) Victory Polaroid Photo Album inside Trophy Room (browse up to 6 saved Polaroids + tap to zoom)!
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      // Seed 3 additional iconic snapshots alongside the live Octopus boss win so the album looks rich & lively!
      api.savePolaroidToAlbum({
        id: 'pol_wheels_demo',
        kind: 'boss',
        stageIndex: 27,
        realmIndex: 4,
        bossId: 'boss_wheels_monster',
        bossSpriteKey: 'boss_wheels_monster',
        isCoop: true,
        score: 24200,
        p1: { hat: 'firefighter', accessory: 'shades', paint: 'golden', pet: 'tiny_truck' },
        p2: { hat: 'propeller', accessory: 'cape', paint: 'cosmic_neon', pet: 'baby_shark' },
      });
      api.savePolaroidToAlbum({
        id: 'pol_kitchen_demo',
        kind: 'boss',
        stageIndex: 31,
        realmIndex: 5,
        bossId: 'boss_kitchen_chef',
        bossSpriteKey: 'boss_kitchen_chef',
        isCoop: true,
        score: 31900,
        p1: { hat: 'viking', accessory: 'bowtie', paint: 'original', pet: 'happy_pizza' },
        p2: { hat: 'party', accessory: 'cape', paint: 'rainbow', pet: 'ducky' },
      });
      api.savePolaroidToAlbum({
        id: 'pol_finale_demo',
        kind: 'finale',
        stageIndex: 55,
        realmIndex: 9,
        bossId: null,
        bossSpriteKey: null,
        isCoop: true,
        score: 56840,
        p1: { hat: 'crown', accessory: 'shades', paint: 'golden', pet: 'ducky' },
        p2: { hat: 'firefighter', accessory: 'cape', paint: 'rainbow', pet: 'baby_shark' },
      });
      api.openTrophyRoom('trophies');
    });
    await page.waitForSelector('#overlay-trophy', { state: 'visible' });
    await page.click('#trophy-tab-album');
    await page.waitForSelector('#trophy-album-panel', { state: 'visible' });
    await page.waitForTimeout(120);

    const albumCheck = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('#trophy-album-grid .album-polaroid-card'));
      const nonBlankCount = cards.filter((card) => {
        const c = card.querySelector('canvas');
        if (!c) return false;
        const px = c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data;
        return px[3] > 200;
      }).length;
      return {
        savedCount: cards.length,
        nonBlankCount,
        badgeText: document.getElementById('trophy-album-count').textContent.trim(),
      };
    });
    assert.ok(albumCheck.savedCount >= 4 && albumCheck.savedCount <= 6, `Album shows saved Victory Polaroids (${albumCheck.savedCount})`);
    assert.equal(albumCheck.nonBlankCount, albumCheck.savedCount, 'Every saved Polaroid canvas rendered crisp artwork');
    assert.equal(albumCheck.badgeText, `${albumCheck.savedCount}/6`, 'Album tab counter matches saved Polaroid count');

    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'polaroid-album-1340x800.png') });
    }

    // Verify Tap-to-Zoom Lightbox opens, renders crisp Polaroid, navigates Next, and closes cleanly!
    await page.click('#trophy-album-grid .album-polaroid-card[data-album-index="0"]');
    await page.waitForSelector('#album-zoom-modal', { state: 'visible' });
    const zoomOk = await page.evaluate(() => {
      const c = document.getElementById('album-zoom-canvas');
      const px = c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data;
      return {
        nonBlank: px[3] > 200,
        indexText: document.getElementById('album-zoom-index').textContent.trim(),
      };
    });
    assert.equal(zoomOk.nonBlank, true, 'Zoomed Polaroid renders crisp artwork');
    assert.match(zoomOk.indexText, /^1 \/ [4-6]$/, `Zoom counter starts at 1/N (got ${zoomOk.indexText})`);
    await page.click('#btn-album-zoom-next');
    const zoomNextText = await page.locator('#album-zoom-index').textContent();
    assert.match(zoomNextText.trim(), /^2 \/ [4-6]$/, 'Zoom Next button flips to Polaroid #2');
    await page.click('#btn-album-zoom-close');
    await page.waitForSelector('#album-zoom-modal', { state: 'hidden' });
    await page.click('#btn-trophy-close');
    await page.waitForSelector('#overlay-trophy', { state: 'hidden' });

    console.log('5e. Verifying v15 Wheels Mega-Jump Ramps & World Map Cheering Landmarks...');
    // 1. Wheels Mega-Jump Ramp: launch a Firetruck-Garbage-Truck Mashup mid-air off the West approach ramp!
    const rampCheck = await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setMode('coop');
      api.start('coop');
      api.setStage(27); // Firetruck-Garbage-Truck Mashup in Wheels!
      api.setPlayerLook(1, { hat: 'crown', accessory: 'shades', paint: 'original', pet: 'none' });
      api.setPlayerLook(2, { hat: 'firefighter', accessory: 'cape', paint: 'golden', pet: 'none' });
      api.setTrail('bubbles');
      api.state.entities = [];
      api.state.specials = [];
      api.state.boss = null;
      api.state.activeEvent = null;
      api.state.realmTransition = 0;
      api.state.stageTransition = 0;
      api.state.evolutionBannerTimer = 0;
      api.state.player.invulnTimer = 0;
      api.state.player2.invulnTimer = 0;
      api.state.input.pointerActive = false;
      api.state.input2.pointerActive = false;

      const ramps = (api.state.gimmicks || []).filter((g) => g.kind === 'jump_ramp');
      const westRamp = ramps[0];
      const sizeBefore = api.state.player.targetSize;

      // Drive P1 straight onto the West straightaway Jump Ramp heading East toward roundabout!
      api.state.player.x = westRamp.x - 10;
      api.state.player.y = westRamp.y;
      api.state.player.vx = 280;
      api.state.player.vy = 0;
      api.state.player.facing = 1;
      // Place P2 cheering from the East approach lane cleanly on screen!
      api.state.player2.x = api.state.worldW * 0.5 + 215;
      api.state.player2.y = api.state.worldH * 0.5 - 58;
      api.state.player2.vx = -20;
      api.state.player2.vy = 0;
      api.state.player2.angle = Math.PI;
      api.state.player2.facing = -1;

      // Step 26 frames (~0.43s) so P1 clears the West ramp cleanly, soars high mid-air with crisp drop-shadow & rainbow sparks!
      let launched = false;
      for (let i = 0; i < 26; i++) {
        api.step(1 / 60);
        if (api.state.player.jumpTimer > 0) launched = true;
      }
      // Keep camera centered cleanly on the roundabout so all 4 straightaway Jump Ramps align with the roads!
      api.state.camera.x = api.state.worldW * 0.5;
      api.state.camera.y = api.state.worldH * 0.5;
      api.state.camera.zoom = 0.90;
      api.step(1 / 60);

      const airborneStars = api.state.specials.filter((sp) => sp.type === 'airborne_star');
      return {
        rampCount: ramps.length,
        launched,
        jumpTimer: api.state.player.jumpTimer,
        jumpHeight: api.state.player.jumpHeight,
        airborneStarCount: airborneStars.length,
        sparkCount: api.state.particles.length,
        pacingUnchanged: api.state.player.targetSize === sizeBefore,
      };
    });
    assert.equal(rampCheck.rampCount, 4, 'Wheels populates 4 colorful striped Jump Ramps on roundabout approaches');
    assert.equal(rampCheck.launched, true, 'Driving onto Wheels Jump Ramp launches truck into wheelie-jump');
    assert.ok(rampCheck.jumpHeight > 0.45, `Truck visibly flies mid-air off Jump Ramp (jumpHeight=${rampCheck.jumpHeight.toFixed(2)})`);
    assert.ok(rampCheck.airborneStarCount >= 1, `Jump Ramp spawns bonus airborne stars (${rampCheck.airborneStarCount})`);
    assert.ok(rampCheck.sparkCount >= 8, 'Mid-air wheelie-jump sprays rainbow tire sparks');
    assert.equal(rampCheck.pacingUnchanged, true, 'Wheels Jump Ramp & airborne stars never shorten Boaz longer stage pacing');
    await assertHudLayoutClean(page, '1340x800 wheels jump ramp');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'wheels-jump-ramp-1340x800.png') });
    }

    // 2. World Map Cheering Landmarks: Eiffel Tower, Pyramids, Statue of Liberty, Mount Fuji, Canada Maple Tower!
    const landmarkCheck = await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setMode('coop');
      api.start('coop');
      api.setStage(35); // Italy Boot on World Map (Realm 7)!
      api.setPlayerLook(1, { hat: 'crown', accessory: 'shades', paint: 'original', pet: 'none' });
      api.setPlayerLook(2, { hat: 'viking', accessory: 'wings', paint: 'golden', pet: 'none' });
      api.setTrail('bubbles');
      api.state.entities = [];
      api.state.specials = [];
      api.state.gimmicks = [];
      api.state.boss = null;
      api.state.activeEvent = null;
      api.state.realmTransition = 0;
      api.state.stageTransition = 0;
      api.state.evolutionBannerTimer = 0;
      api.state.player.invulnTimer = 0;
      api.state.player2.invulnTimer = 0;
      api.state.input.pointerActive = false;
      api.state.input2.pointerActive = false;

      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.52;
      const landmarks = (api.state.critters || []).filter((c) => c.isLandmark);
      const sizeBefore = api.state.player.targetSize;

      // Position P1 & P2 over the open Atlantic/Southern ocean cleanly below all 5 geographically-accurate landmarks, then honk!
      api.state.player.x = cx - 145;
      api.state.player.y = cy + 165;
      api.state.player.vx = 0;
      api.state.player.vy = 0;
      api.state.player.facing = 1;
      api.state.player2.x = cx + 195;
      api.state.player2.y = cy + 165;
      api.state.player2.vx = 0;
      api.state.player2.vy = 0;
      api.state.player2.facing = -1;
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.state.camera.zoom = 0.88;

      api.triggerEmote(1);
      api.triggerEmote(2);
      for (let i = 0; i < 10; i++) api.step(1 / 60);

      // Re-anchor camera & heroes cleanly for crisp screenshot with all 5 landmarks cheering & confetti flying!
      api.state.player.x = cx - 145;
      api.state.player.y = cy + 165;
      api.state.player2.x = cx + 195;
      api.state.player2.y = cy + 165;
      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.state.camera.zoom = 0.88;
      api.step(1 / 60);

      return {
        landmarkKinds: landmarks.map((l) => l.kind),
        cheeringCount: landmarks.filter((l) => l.cheerTimer > 0.5).length,
        confettiCount: api.state.particles.filter((p) => p.kind === 'confetti').length,
        noteCount: api.state.particles.filter((p) => p.kind === 'note').length,
        landmarkCheerCount: api.state.landmarkCheerCount || 0,
        pacingUnchanged: api.state.player.targetSize === sizeBefore,
      };
    });
    assert.equal(landmarkCheck.landmarkKinds.length, 5, 'World Map displays all 5 iconic landmarks');
    for (const k of ['canada_maple_tower', 'statue_of_liberty', 'eiffel_tower', 'egyptian_pyramids', 'mount_fuji']) {
      assert.ok(landmarkCheck.landmarkKinds.includes(k), `World Map renders landmark '${k}'`);
    }
    assert.ok(landmarkCheck.cheeringCount >= 3, `Honking makes iconic World Map landmarks bounce & cheer (${landmarkCheck.cheeringCount}/5)`);
    assert.ok(landmarkCheck.confettiCount >= 12, `Cheering landmarks burst with festive confetti (${landmarkCheck.confettiCount})`);
    assert.ok(landmarkCheck.noteCount >= 4, 'Cheering landmarks emit musical chime notes');
    assert.equal(landmarkCheck.pacingUnchanged, true, 'Cheering World Map landmarks never shorten stage pacing');
    await assertHudLayoutClean(page, '1340x800 world map landmarks');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'world-map-landmarks-1340x800.png') });
    }

    console.log('5f. Verifying v16 Wheels Bubbly Rainbow Car Wash, Ocean Sunken Pirate Ship & 2P Co-op Sibling Sparkle Burst...');
    // 1. Wheels Bubbly Rainbow Car Wash beside the roundabout (clear of main driving lanes & 4 jump ramps!)
    const carWashCheck = await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setMode('coop');
      api.start('coop');
      api.setStage(27); // Firetruck-Garbage-Truck Mashup in Wheels!
      api.setPlayerLook(1, { hat: 'crown', accessory: 'shades', paint: 'original', pet: 'none' });
      api.setPlayerLook(2, { hat: 'firefighter', accessory: 'cape', paint: 'golden', pet: 'none' });
      api.setTrail('bubbles');
      api.state.entities = [];
      api.state.specials = [];
      api.state.boss = null;
      api.state.activeEvent = null;
      api.state.realmTransition = 0;
      api.state.stageTransition = 0;
      api.state.evolutionBannerTimer = 0;
      api.state.player.invulnTimer = 0;
      api.state.player2.invulnTimer = 0;
      api.state.input.pointerActive = false;
      api.state.input2.pointerActive = false;

      const wash = (api.state.gimmicks || []).find((g) => g.kind === 'car_wash');
      const ramps = (api.state.gimmicks || []).filter((g) => g.kind === 'jump_ramp');
      const sizeBefore = api.state.player.targetSize;
      const scoreBefore = api.state.score;

      // Drive P1 cleanly through the Bubbly Rainbow Car Wash arch!
      api.state.player.x = wash.x - 12;
      api.state.player.y = wash.y;
      api.state.player.vx = 185;
      api.state.player.vy = 0;
      api.state.player.facing = 1;
      api.state.player.angle = 0;
      // Place P2 cruising neatly on the roundabout road below-right!
      api.state.player2.x = api.state.worldW * 0.5 + 165;
      api.state.player2.y = api.state.worldH * 0.5 + 58;
      api.state.player2.vx = 0;
      api.state.player2.vy = 0;
      api.state.player2.angle = Math.PI;
      api.state.player2.facing = -1;

      for (let i = 0; i < 10; i++) {
        api.step(1 / 60);
      }
      // Frame the roundabout + Car Wash arch + shining P1 truck + jump ramps crisply!
      api.state.player.x = wash.x + 112;
      api.state.player.y = wash.y + 4;
      api.state.player.vx = 0;
      api.state.player.vy = 0;
      api.state.player.angle = 0;
      api.state.player.facing = 1;
      api.state.camera.x = api.state.worldW * 0.5 - 65;
      api.state.camera.y = api.state.worldH * 0.5 - 55;
      api.state.camera.zoom = 0.90;
      api.step(1 / 60);

      const minRampDist = Math.min(...ramps.map((r) => Math.hypot(wash.x - r.x, wash.y - r.y)));
      return {
        hasCarWash: Boolean(wash),
        rampCount: ramps.length,
        minRampDist,
        shineTimer: api.state.player.carWashShineTimer,
        carWashCount: api.state.carWashCount,
        bubbleCount: api.state.particles.filter((p) => p.kind === 'bubble').length,
        scoreGained: api.state.score - scoreBefore,
        pacingUnchanged: api.state.player.targetSize === sizeBefore,
      };
    });
    assert.equal(carWashCheck.hasCarWash, true, 'Wheels populates Bubbly Rainbow Car Wash arch');
    assert.equal(carWashCheck.rampCount, 4, 'Wheels keeps all 4 Jump Ramps intact');
    assert.ok(carWashCheck.minRampDist >= 145, `Car Wash stays well clear of all 4 Jump Ramps (minDist=${Math.round(carWashCheck.minRampDist)})`);
    assert.ok(carWashCheck.shineTimer > 5.0, `Driving through Car Wash coats truck in rainbow shine (timer=${carWashCheck.shineTimer.toFixed(2)})`);
    assert.ok(carWashCheck.carWashCount >= 1, 'carWashCount increments');
    assert.ok(carWashCheck.bubbleCount >= 16, `Car Wash sprays sparkling soap bubbles (${carWashCheck.bubbleCount})`);
    assert.ok(carWashCheck.scoreGained >= 65, 'Car Wash awards small bonus score');
    assert.equal(carWashCheck.pacingUnchanged, true, 'Car Wash NEVER shortens Boaz longer stage pacing');
    await assertHudLayoutClean(page, '1340x800 wheels car wash');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'wheels-car-wash-1340x800.png') });
    }

    // 2. Ocean Sunken Pirate Ship set-piece with golden bubbles & cheerful waving octopus!
    const pirateShipCheck = await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setMode('adventure');
      api.start('adventure');
      api.setStage(6); // Coral Reef / Ocean Clownfish Hero!
      api.setPlayerLook(1, { hat: 'pirate', accessory: 'shades', paint: 'original', pet: 'none' });
      api.setTrail('bubbles');
      api.state.entities = [];
      api.state.specials = [];
      api.state.gimmicks = [];
      api.state.boss = null;
      api.state.activeEvent = null;
      api.state.realmTransition = 0;
      api.state.stageTransition = 0;
      api.state.evolutionBannerTimer = 0;
      api.state.player.invulnTimer = 0;
      api.state.input.pointerActive = false;

      const ship = (api.state.critters || []).find((c) => c.kind === 'pirate_ship');
      const sizeBefore = api.state.player.targetSize;

      // Swim P1 Clownfish right past the Sunken Pirate Ship!
      api.state.player.x = ship.x + 165;
      api.state.player.y = ship.y - 42;
      api.state.player.vx = 0;
      api.state.player.vy = 0;
      api.state.player.facing = -1;
      api.state.player.angle = Math.PI;

      // Also keep 3 colorful small reef snacks swimming cleanly in open water (never hidden by ship!)
      const snackOffsets = [[310, -105], [395, 20], [-205, -140]];
      for (const [ox, oy] of snackOffsets) {
        const sp = api.spawnSpecial('bonus_pearl', ship.x + ox, ship.y + oy);
        if (sp) { sp.vx = 0; sp.vy = 0; }
      }

      for (let i = 0; i < 12; i++) {
        api.state.player.x = ship.x + 165;
        api.state.player.y = ship.y - 42;
        api.state.player.vx = 0;
        api.state.player.vy = 0;
        api.step(1 / 60);
      }

      // Anchor camera cleanly showing the Sunken Pirate Ship resting on the sandy seabed, waving octopus, golden bubbles & crisp Clownfish hero!
      api.state.camera.x = ship.x + 115;
      api.state.camera.y = ship.y - 125;
      api.state.camera.zoom = 1.0;
      api.step(1 / 60);

      return {
        hasShip: Boolean(ship),
        cheerTimer: ship?.cheerTimer || 0,
        octopusPop: ship?.octopusPop || 0,
        pirateShipCheerCount: api.state.pirateShipCheerCount || 0,
        bubbleCount: api.state.particles.filter((p) => p.kind === 'bubble').length,
        pacingUnchanged: api.state.player.targetSize === sizeBefore,
      };
    });
    assert.equal(pirateShipCheck.hasShip, true, 'Ocean realm populates Sunken Pirate Ship set-piece');
    assert.ok(pirateShipCheck.cheerTimer > 2.0, `Sunken Pirate Ship cheers when hero swims past (cheerTimer=${pirateShipCheck.cheerTimer.toFixed(2)})`);
    assert.ok(pirateShipCheck.octopusPop >= 0.85, `Cheerful octopus pops up waving (${pirateShipCheck.octopusPop.toFixed(2)})`);
    assert.ok(pirateShipCheck.pirateShipCheerCount >= 1, 'pirateShipCheerCount increments');
    assert.ok(pirateShipCheck.bubbleCount >= 12, `Sunken Pirate Ship puffs golden bubbles (${pirateShipCheck.bubbleCount})`);
    assert.equal(pirateShipCheck.pacingUnchanged, true, 'Sunken Pirate Ship NEVER shortens stage pacing');
    await assertHudLayoutClean(page, '1340x800 ocean pirate ship');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'ocean-pirate-ship-1340x800.png') });
    }

    // 3. 2P Co-op Sibling Sparkle Burst (synced P1+P2 Honk within 1.5s -> Rainbow Confetti Ring + brief snack magnet pull!)
    const siblingBurstCheck = await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setMode('coop');
      api.start('coop');
      api.setStage(7); // Coral Reef Puffer King 2P Co-op!
      api.setPlayerLook(1, { hat: 'crown', accessory: 'shades', paint: 'golden', pet: 'none' });
      api.setPlayerLook(2, { hat: 'firefighter', accessory: 'cape', paint: 'rainbow', pet: 'none' });
      api.setTrail('bubbles');
      api.state.entities = [];
      api.state.specials = [];
      api.state.gimmicks = [];
      api.state.critters = [];
      api.state.boss = null;
      api.state.activeEvent = null;
      api.state.realmTransition = 0;
      api.state.stageTransition = 0;
      api.state.evolutionBannerTimer = 0;
      api.state.player.invulnTimer = 0;
      api.state.player2.invulnTimer = 0;
      api.state.input.pointerActive = false;
      api.state.input2.pointerActive = false;

      const cx = api.state.worldW * 0.5;
      const cy = api.state.worldH * 0.54;
      api.state.player.x = cx - 125;
      api.state.player.y = cy;
      api.state.player.vx = 0;
      api.state.player.vy = 0;
      api.state.player.facing = 1;
      api.state.player2.x = cx + 125;
      api.state.player2.y = cy;
      api.state.player2.vx = 0;
      api.state.player2.vy = 0;
      api.state.player2.facing = -1;

      // Place 4 gleaming edible bonus pearls around the brothers to verify brief magnet pull!
      const pearls = [
        api.spawnSpecial('bonus_pearl', cx - 265, cy - 125),
        api.spawnSpecial('bonus_pearl', cx + 265, cy - 125),
        api.spawnSpecial('bonus_pearl', cx - 255, cy + 135),
        api.spawnSpecial('bonus_pearl', cx + 255, cy + 135),
      ].filter(Boolean);
      for (const p of pearls) { p.vx = 0; p.vy = 0; }
      const avgDistBefore = pearls.reduce((acc, p) => acc + Math.hypot(p.x - cx, p.y - cy), 0) / pearls.length;
      const sizeBefore = api.state.player.targetSize;

      // P1 honks, wait 0.2s, then P2 honks -> triggers synchronized Super Sibling Sparkle Burst!
      api.triggerEmote(1);
      for (let i = 0; i < 12; i++) {
        api.state.player.x = cx - 125; api.state.player.y = cy; api.state.player.vx = 0; api.state.player.vy = 0;
        api.state.player2.x = cx + 125; api.state.player2.y = cy; api.state.player2.vx = 0; api.state.player2.vy = 0;
        api.step(1 / 60);
      }
      const res2 = api.triggerEmote(2);
      for (let i = 0; i < 10; i++) {
        api.state.player.x = cx - 125; api.state.player.y = cy; api.state.player.vx = 0; api.state.player.vy = 0;
        api.state.player2.x = cx + 125; api.state.player2.y = cy; api.state.player2.vx = 0; api.state.player2.vy = 0;
        api.step(1 / 60);
      }

      api.state.camera.x = cx;
      api.state.camera.y = cy;
      api.state.camera.zoom = 0.96;
      api.step(1 / 60);

      const avgDistAfter = pearls.reduce((acc, p) => acc + Math.hypot(p.x - cx, p.y - cy), 0) / pearls.length;
      return {
        triggered: Boolean(res2 && res2.siblingBurstTriggered),
        burstTimer: api.state.siblingBurst?.timer || 0,
        burstCount: api.state.siblingBurstCount || 0,
        pulledCount: api.state.siblingBurst?.pulledCount || 0,
        confettiCount: api.state.particles.filter((p) => p.kind === 'confetti').length,
        avgDistBefore,
        avgDistAfter,
        pacingUnchanged: api.state.player.targetSize === sizeBefore,
      };
    });
    assert.equal(siblingBurstCheck.triggered, true, 'Synced P1 & P2 Honk within 1.5s triggers Super Sibling Sparkle Burst');
    assert.ok(siblingBurstCheck.burstTimer > 2.0, `Sibling Sparkle Burst stays active (${siblingBurstCheck.burstTimer.toFixed(2)}s)`);
    assert.ok(siblingBurstCheck.burstCount >= 1, 'siblingBurstCount increments');
    assert.ok(siblingBurstCheck.confettiCount >= 24, `Synchronized rainbow confetti ring bursts (${siblingBurstCheck.confettiCount} pieces)`);
    assert.ok(siblingBurstCheck.pulledCount > 0 && siblingBurstCheck.avgDistAfter < siblingBurstCheck.avgDistBefore - 15, `Brief magnet pulls nearby edible snacks closer (${siblingBurstCheck.avgDistBefore.toFixed(1)} -> ${siblingBurstCheck.avgDistAfter.toFixed(1)})`);
    assert.equal(siblingBurstCheck.pacingUnchanged, true, 'Sibling Sparkle Burst NEVER grants a stage-growth shortcut');
    await assertHudLayoutClean(page, '1340x800 coop sibling burst');
    if (proofDir) {
      await page.screenshot({ path: path.join(proofDir, 'coop-sibling-burst-1340x800.png') });
    }

    console.log('6. Verifying Micro Realm & 1-Player keyboard/mute controls...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.setMode('adventure');
      api.start('adventure');
      api.setStage(5); // Pond Goldfish!
      for (let i = 0; i < 6; i++) api.step(1 / 60);
    });
    await assertHudLayoutClean(page, '1340x800 micro polished');

    // 1-Player keyboard steering & mute regression check
    const beforePos = await page.evaluate(() => {
      const s = window.__CHOMP__.state;
      s.entities = [];
      s.specials = [];
      s.gimmicks = [];
      s.input.pointerActive = false;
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

    // Verify independent icon-only Music-Note toggle + 10-realm music engine state in browser!
    await page.click('#btn-music');
    assert.equal(await page.locator('#btn-music').getAttribute('aria-pressed'), 'true', 'Music-note toggle mutes music');
    assert.equal(await page.locator('#btn-mute').getAttribute('aria-pressed'), 'false', 'Music toggle keeps master SFX active');
    await page.click('#btn-music');
    assert.equal(await page.locator('#btn-music').getAttribute('aria-pressed'), 'false', 'Music-note toggle unmutes music');
    const musicMeta = await page.evaluate(() => window.__CHOMP__.audio.getMusicState());
    assert.equal(musicMeta.themeCount, 10, 'Browser audio engine exposes all 10 unique realm music themes');

    console.log('7. Checking Stage 56 Grand Finale Polaroid Snapshot, single-banner rule & signature bosses...');
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.state.score = 56840;
      api.triggerVictory();
      for (let i = 0; i < 10; i++) api.step(1 / 60);
    });
    await page.waitForSelector('#overlay-victory', { state: 'visible' });
    const finaleSnapOk = await page.evaluate(() => {
      const c = document.getElementById('victory-snapshot-canvas');
      if (!c) return false;
      const px = c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data;
      return px[3] > 200;
    });
    assert.ok(finaleSnapOk, 'Stage 56 Grand Finale renders Polaroid Victory Snapshot canvas');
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

    // Measure live smooth frame pacing under heavy v15 stress load (2P Co-op + Distinct Hero Paints + Pet Sidekicks + Mega-Chomp + Boss + Fireworks!)
    await page.evaluate(() => {
      const api = window.__CHOMP__;
      api.clearPaintedSpriteCache();
      api.setMode('coop');
      api.start('coop');
      api.setStage(18);
      api.setPlayerLook(1, { hat: 'crown', accessory: 'shades', paint: 'golden', pet: 'mini_planet' });
      api.setPlayerLook(2, { hat: 'firefighter', accessory: 'cape', paint: 'rainbow', pet: 'pocket_ufo' });
      api.setChillMode(true);
      api.triggerMegaChomp(8.0);
      api.triggerMiniGame('boss_encounter');
      api.state.activeEvent.introTimer = 0;
      api.state.snapshotActive = true;
      api.state.finaleFireworks = [
        { xFrac: 0.15, yFrac: 0.25, color: '#fde047', radius: 140, spokes: 16, spin: 0.2, life: 1.3, maxLife: 1.75 },
        { xFrac: 0.85, yFrac: 0.25, color: '#38f8ff', radius: 145, spokes: 16, spin: 0.7, life: 1.1, maxLife: 1.75 },
        { xFrac: 0.5, yFrac: 0.16, color: '#ff52d9', radius: 130, spokes: 16, spin: 1.2, life: 1.2, maxLife: 1.75 },
      ];
    });
    const perfStats = await page.evaluate(() => new Promise((resolve) => {
      const times = [];
      let last = performance.now();
      let count = 0;
      function sample(now) {
        const dt = now - last;
        last = now;
        if (count >= 10) times.push(dt); // skip first 10 warm-up frames
        count++;
        if (count >= 60) {
          const avgMs = times.reduce((a, b) => a + b, 0) / times.length;
          const sorted = [...times].sort((a, b) => a - b);
          const p50Ms = sorted[sorted.length >> 1];
          const cache = window.__CHOMP__.getPaintedSpriteCacheStats();
          resolve({
            avgMs: Number(avgMs.toFixed(2)),
            p50Ms: Number(p50Ms.toFixed(2)),
            fps: Number((1000 / Math.max(1, avgMs)).toFixed(1)),
            cache,
          });
        } else {
          requestAnimationFrame(sample);
        }
      }
      requestAnimationFrame(sample);
    }));
    await page.evaluate(() => { window.__CHOMP__.state.snapshotActive = false; });
    console.log(`   Perf sample (headless Chrome 1340x800, 2P Co-op + Distinct Paints + Pets + Mega-Chomp + Boss + Fireworks): avg ${perfStats.avgMs} ms/frame, p50 ${perfStats.p50Ms} ms (~${perfStats.fps} fps), paintCache hits=${perfStats.cache.hits} misses=${perfStats.cache.misses}`);
    assert.ok(perfStats.cache.hits >= 80 && perfStats.cache.misses <= 4, `Painted-sprite cache serves steady hits with zero mid-run stalls (hits=${perfStats.cache.hits}, misses=${perfStats.cache.misses})`);
    assert.ok(perfStats.p50Ms <= 18.5, `Stress scene median frame time locks smoothly near 60fps (p50=${perfStats.p50Ms}ms, avg=${perfStats.avgMs}ms, ~${perfStats.fps} fps)`);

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
      api.setPlayerLook(1, { hat: 'crown', accessory: 'shades', paint: 'golden', pet: 'ducky' });
      api.setPlayerLook(2, { hat: 'firefighter', accessory: 'cape', paint: 'rainbow', pet: 'baby_shark' });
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
      // Trigger a real shared evolution from Stage 7 -> Stage 8 (Pufferfish) cleanly isolated from random spawns!
      const savedEntities = api.state.entities;
      api.state.entities = [];
      const st6 = api.STAGES[6];
      api.state.player.size = st6.nextSize + 1;
      api.state.player.targetSize = st6.nextSize + 1;
      api.step(0.016);
      api.state.entities = savedEntities;
      api.state.player.invulnTimer = 0;
      api.state.player2.invulnTimer = 0;
      api.state.player.vx = 0;
      api.state.player.vy = 0;
      api.state.player2.vx = 0;
      api.state.player2.vy = 0;
      api.state.input.pointerActive = false;
      api.state.input2.pointerActive = false;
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

    await page.goto(`${baseUrl}/chomp-cosmos/index.html`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#btn-play', { state: 'visible' });
    const phoneTitleCheck = await page.evaluate(() => {
      const card = document.querySelector('.title-card').getBoundingClientRect();
      const dice = document.getElementById('btn-randomize-outfit').getBoundingClientRect();
      const sw = document.getElementById('title-player-switcher').getBoundingClientRect();
      const hats = document.getElementById('hat-picker').getBoundingClientRect();
      return {
        cardFits: card.top >= 0 && card.bottom <= 375 && card.left >= 0 && card.right <= 667,
        diceFits: dice.width >= 24 && dice.height >= 24 && dice.left >= sw.right - 1 && dice.right <= hats.left + 1 && dice.right <= card.right,
      };
    });
    assert.equal(phoneTitleCheck.cardFits, true, 'Title card fits cleanly on 667x375 phone landscape');
    assert.equal(phoneTitleCheck.diceFits, true, 'Randomize Outfit Dice button fits cleanly with zero overlap on 667x375 phone landscape');

    assert.equal(errors.length, 0, `Expected zero console/page errors, got:\n${errors.join('\n')}`);
    console.log('All Chomp Cosmos v16 (Wheels Car Wash + Ocean Sunken Pirate Ship + Co-op Sibling Sparkle Burst + Title Outfit Dice) browser E2E checks PASSED with 0 errors!');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
