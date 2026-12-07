#!/usr/bin/env node
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  loadPlaywright,
  resolveChromeExecutable,
  startStaticServer,
} from './bench.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROOF_DIR = path.resolve(__dirname, '..', 'proof', 'chunk1');

async function testModeSwitchRestartsAndRejectsGlobeOnly(browser, baseUrl) {
  const ctx = await browser.newContext({
    viewport: { width: 1340, height: 800 },
    deviceScaleFactor: 1.5,
  });
  const page = await ctx.newPage();
  await page.goto(`${baseUrl}/monster-world-tour/spike-2d.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.__mwtMetrics && window.__mwtMetrics.phase === 'measuring' && window.__mwtMetrics.elapsedMs >= 600,
    { timeout: 15000 }
  );

  await page.click('#btn-globe');
  const afterClick = await page.evaluate(() => window.__mwtMetrics);
  assert.ok(
    afterClick.phase === 'warmup' || afterClick.elapsedMs < 350,
    `Expected Globe tap to restart meter, got phase=${afterClick.phase} elapsedMs=${afterClick.elapsedMs}`
  );

  await page.waitForFunction(() => Boolean(window.__mwtMetrics && window.__mwtMetrics.done), {
    timeout: 25000,
  });
  const finalM = await page.evaluate(() => ({
    metrics: window.__mwtMetrics,
    verdictText: document.querySelector('[data-role="verdict"]')?.textContent?.trim(),
    reasonText: document.querySelector('[data-role="reason"]')?.textContent?.trim(),
  }));

  assert.equal(finalM.metrics.pass, false, 'Globe-only run must not PASS');
  assert.equal(finalM.metrics.stadiumFrames, 0, 'Globe-only run should have 0 stadium frames');
  assert.equal(finalM.verdictText, 'FAIL');
  assert.match(finalM.reasonText || '', /Stadium not measured/i);

  await ctx.close();
  console.log('PASS [blocking #2]: Globe tap restarts run & globe-only cannot PASS');
}

async function testHiddenTabPausesAndRestartsWithoutFalseFail(browser, baseUrl) {
  const ctx = await browser.newContext({
    viewport: { width: 1340, height: 800 },
    deviceScaleFactor: 1.5,
  });
  const page = await ctx.newPage();
  await page.goto(`${baseUrl}/monster-world-tour/spike-2d.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.__mwtMetrics && window.__mwtMetrics.phase === 'measuring' && window.__mwtMetrics.elapsedMs >= 800,
    { timeout: 15000 }
  );

  // Simulate hiding the tab
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });

  await page.waitForTimeout(150);
  const pausedState = await page.evaluate(() => ({
    phase: window.__mwtMetrics?.phase,
    verdictText: document.querySelector('[data-role="verdict"]')?.textContent?.trim(),
  }));
  assert.equal(pausedState.phase, 'paused');
  assert.match(pausedState.verdictText || '', /PAUSED/i);

  // Stay hidden for 1.1s (would fail worst-500ms if not paused)
  await page.waitForTimeout(1100);

  // Restore visibility -> meter must restart cleanly and pass
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });

  const resumed = await page.evaluate(() => window.__mwtMetrics);
  assert.ok(
    resumed.phase === 'warmup' || resumed.elapsedMs < 350,
    `Expected meter to restart after hidden tab becomes visible, got phase=${resumed.phase}`
  );

  await page.waitForFunction(() => Boolean(window.__mwtMetrics && window.__mwtMetrics.done), {
    timeout: 25000,
  });
  const finalM = await page.evaluate(() => window.__mwtMetrics);
  assert.equal(finalM.pass, true, `Expected clean restart after hidden tab to PASS, got reasons=${finalM.reasons}`);
  assert.ok(finalM.worst500msFps >= 55, `Expected worst500ms >= 55, got ${finalM.worst500msFps}`);

  await ctx.close();
  console.log('PASS [blocking #3]: Hidden tab pauses and restarts cleanly without false FAIL');
}

async function testWebGLUnavailableShowsBadgeAnd2DLink(browser, baseUrl) {
  const ctx = await browser.newContext({
    viewport: { width: 1340, height: 800 },
    deviceScaleFactor: 1.5,
  });
  const page = await ctx.newPage();

  // Force WebGL context creation to fail before Three.js initializes
  await page.addInitScript(() => {
    const origGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (typeof type === 'string' && /webgl/i.test(type)) {
        return null;
      }
      return origGetContext.call(this, type, ...args);
    };
  });

  await page.goto(`${baseUrl}/monster-world-tour/spike-3d.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.fps-hud', { timeout: 10000 });
  await page.waitForSelector('#fallback-2d-link', { timeout: 10000 });

  const state = await page.evaluate(() => ({
    metrics: window.__mwtMetrics,
    verdictText: document.querySelector('[data-role="verdict"]')?.textContent?.trim(),
    fallbackHref: document.getElementById('fallback-2d-link')?.getAttribute('href'),
    fallbackVisible: Boolean(document.querySelector('.webgl-fallback')),
  }));

  assert.equal(state.metrics.done, true);
  assert.equal(state.metrics.pass, false);
  assert.equal(state.metrics.webglUnavailable, true);
  assert.match(state.verdictText || '', /FAIL/i);
  assert.match(state.verdictText || '', /UNAVAILABLE/i);
  assert.equal(state.fallbackVisible, true);
  assert.equal(state.fallbackHref, 'spike-2d.html');

  await page.screenshot({
    path: path.join(PROOF_DIR, 'spike-3d-webgl-unavailable-1340x800.png'),
    scale: 'css',
  });

  // Verify clicking the big 2D fallback button navigates to spike-2d.html
  await Promise.all([
    page.waitForURL('**/monster-world-tour/spike-2d.html'),
    page.click('#fallback-2d-link'),
  ]);

  await ctx.close();
  console.log('PASS [blocking #4a]: WebGL unavailable shows FAIL badge, message, 2D button, and screenshot');
}

async function testWebGLContextLossMidRunShowsFallback(browser3d, baseUrl) {
  const ctx = await browser3d.newContext({
    viewport: { width: 1340, height: 800 },
    deviceScaleFactor: 1.5,
  });
  const page = await ctx.newPage();
  await page.goto(`${baseUrl}/monster-world-tour/spike-3d.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.__mwtMetrics && window.__mwtMetrics.phase === 'measuring' && window.__mwtMetrics.elapsedMs >= 500,
    { timeout: 15000 }
  );

  await page.evaluate(() => {
    const c = document.getElementById('game-canvas');
    c.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
  });

  await page.waitForSelector('#fallback-2d-link', { timeout: 5000 });
  const state = await page.evaluate(() => ({
    metrics: window.__mwtMetrics,
    verdictText: document.querySelector('[data-role="verdict"]')?.textContent?.trim(),
  }));

  assert.equal(state.metrics.done, true);
  assert.equal(state.metrics.pass, false);
  assert.match(state.verdictText || '', /WEBGL LOST/i);

  await ctx.close();
  console.log('PASS [blocking #4b]: Mid-run WebGL context loss shows FAIL badge and 2D fallback');
}

async function testRerunClearsOldErrors(browser, baseUrl) {
  const ctx = await browser.newContext({
    viewport: { width: 1340, height: 800 },
    deviceScaleFactor: 1.5,
  });
  const page = await ctx.newPage();
  await page.goto(`${baseUrl}/monster-world-tour/spike-2d.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.__mwtMetrics && window.__mwtMetrics.phase === 'measuring',
    { timeout: 15000 }
  );

  await page.evaluate(() => {
    window.dispatchEvent(new ErrorEvent('error', { message: 'injected test error' }));
  });
  await page.waitForTimeout(100);

  const beforeRerun = await page.evaluate(() => window.__mwtMetrics);
  assert.ok(beforeRerun.errorCount >= 1, 'Expected injected error to be counted');

  await page.click('#btn-auto');
  await page.waitForTimeout(100);

  const afterRerun = await page.evaluate(() => window.__mwtMetrics);
  assert.equal(afterRerun.errorCount, 0, 'Expected Re-run to clear errorCount');
  assert.equal(afterRerun.errors.length, 0, 'Expected Re-run to clear errors list');

  await ctx.close();
  console.log('PASS [nit #2]: Re-run clears old errors from the meter');
}

async function testHubAndTestsLinksAndControlSizes(browser, baseUrl) {
  const ctx = await browser.newContext({
    viewport: { width: 1340, height: 800 },
    deviceScaleFactor: 1.5,
  });
  const page = await ctx.newPage();

  for (const vp of [
    { width: 1340, height: 800 },
    { width: 1024, height: 600 },
  ]) {
    await page.setViewportSize(vp);
    for (const rel of ['monster-world-tour/spike-3d.html', 'monster-world-tour/spike-2d.html']) {
      await page.goto(`${baseUrl}/${rel}`, { waitUntil: 'domcontentloaded' });
      const info = await page.evaluate(() => {
        const hub = document.getElementById('link-hub');
        const tests = document.getElementById('link-tests');
        const btns = Array.from(document.querySelectorAll('.controls-bar .ctrl-btn'));
        return {
          hubHrefAttr: hub?.getAttribute('href'),
          hubUrl: hub?.href,
          testsHrefAttr: tests?.getAttribute('href'),
          testsUrl: tests?.href,
          heights: btns.map((b) => ({
            text: b.textContent.trim(),
            height: b.getBoundingClientRect().height,
          })),
        };
      });

      assert.equal(info.hubHrefAttr, '../index.html', `${rel}: #link-hub must link to ../index.html`);
      assert.equal(info.testsHrefAttr, 'index.html', `${rel}: #link-tests must link to index.html`);
      for (const b of info.heights) {
        assert.ok(b.height >= 46, `${rel} ${vp.width}x${vp.height}: button "${b.text}" height ${b.height} < 46`);
      }

      const hubResp = await fetch(info.hubUrl);
      assert.equal(hubResp.status, 200);
      const hubHtml = await hubResp.text();
      assert.match(hubHtml, /grid-container/, 'Hub link must resolve to main Games root index');

      const testsResp = await fetch(info.testsUrl);
      assert.equal(testsResp.status, 200);
    }
  }

  await ctx.close();
  console.log('PASS [nit #3]: Hub -> repo root (200), Tests -> landing (200), all controls >= 46px');
}

async function main() {
  const { chromium } = loadPlaywright();
  const executablePath = resolveChromeExecutable();
  const { server, baseUrl } = await startStaticServer();

  let browser2d;
  let browser3d;
  try {
    browser2d = await chromium.launch({ executablePath, headless: true, args: [] });
    browser3d = await chromium.launch({
      executablePath,
      headless: true,
      args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'],
    });

    await testModeSwitchRestartsAndRejectsGlobeOnly(browser2d, baseUrl);
    await testHiddenTabPausesAndRestartsWithoutFalseFail(browser2d, baseUrl);
    await testWebGLUnavailableShowsBadgeAnd2DLink(browser2d, baseUrl);
    await testWebGLContextLossMidRunShowsFallback(browser3d, baseUrl);
    await testRerunClearsOldErrors(browser2d, baseUrl);
    await testHubAndTestsLinksAndControlSizes(browser2d, baseUrl);
    console.log('ALL REVIEW CHECKS PASSED');
  } finally {
    if (browser2d) await browser2d.close();
    if (browser3d) await browser3d.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
