#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

function parseArgs(argv) {
  const opts = { logPath: null, screenshotsDir: null };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--log' && argv[i + 1]) {
      opts.logPath = path.resolve(process.cwd(), argv[++i]);
    } else if (argv[i] === '--screenshots' && argv[i + 1]) {
      opts.screenshotsDir = path.resolve(process.cwd(), argv[++i]);
    }
  }
  return opts;
}

export function getBenchmarkExitCode(r3dPass, r2dPass) {
  return r3dPass && r2dPass ? 0 : 1;
}

export function loadPlaywright() {
  for (const candidate of ['playwright-core', '/node_modules/playwright-core']) {
    try {
      return require(candidate);
    } catch {
      // try next
    }
  }
  throw new Error('Could not load playwright-core');
}

export function resolveChromeExecutable() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const msCache = path.join(process.env.HOME || '/home/box', '.cache/ms-playwright');
  if (fs.existsSync(msCache)) {
    const dirs = fs.readdirSync(msCache).filter((d) => d.startsWith('chromium-')).sort().reverse();
    for (const d of dirs) {
      const candidate = path.join(msCache, d, 'chrome-linux64', 'chrome');
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  if (fs.existsSync('/usr/bin/google-chrome')) return '/usr/bin/google-chrome';
  return undefined;
}

export function startStaticServer() {
  const server = http.createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0];
    let relPath = decodeURIComponent(cleanUrl).replace(/^\/+/, '');
    if (!relPath || relPath.endsWith('/')) relPath += 'index.html';
    const fullPath = path.resolve(REPO_ROOT, relPath);
    if (!fullPath.startsWith(REPO_ROOT)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    fs.readFile(fullPath, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      res.end(data);
    });
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function runSpikePage(browser, baseUrl, relUrl, label, screenshotsDir) {
  const context = await browser.newContext({
    viewport: { width: 1340, height: 800 },
    deviceScaleFactor: 1.5,
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

  const errors = [];
  const externalUrls = [];
  const assetBytes = new Map();

  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });
  page.on('response', async (resp) => {
    const url = resp.url();
    if (!url.startsWith(baseUrl)) {
      externalUrls.push(url);
    }
    try {
      const body = await resp.body();
      assetBytes.set(url, body.length);
    } catch {
      // ignore cancelled/redirected
    }
  });

  await page.goto(`${baseUrl}/${relUrl}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__mwtMetrics && window.__mwtMetrics.done), {
    timeout: 45000,
  });

  const metrics = await page.evaluate(() => window.__mwtMetrics);
  let payloadBytes = 0;
  for (const bytes of assetBytes.values()) payloadBytes += bytes;

  if (screenshotsDir) {
    const slug = label.toLowerCase();
    await page.screenshot({
      path: path.join(screenshotsDir, `spike-${slug}-1340x800.png`),
      scale: 'css',
    });
    await page.setViewportSize({ width: 1024, height: 600 });
    await page.waitForTimeout(350);
    await page.screenshot({
      path: path.join(screenshotsDir, `spike-${slug}-1024x600.png`),
      scale: 'css',
    });

    // Also capture globe view at 1340x800 for visual inspection
    await page.setViewportSize({ width: 1340, height: 800 });
    await page.goto(`${baseUrl}/${relUrl}?mode=globe`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(800);
    await page.screenshot({
      path: path.join(screenshotsDir, `spike-${slug}-globe-1340x800.png`),
      scale: 'css',
    });
  }

  await context.close();

  const totalErrors = errors.length + metrics.errorCount + externalUrls.length;
  const budgetOk =
    payloadBytes < 2 * 1024 * 1024 &&
    metrics.drawCalls <= 60 &&
    metrics.triangles < 25000 &&
    metrics.truckTriangles < 1500 &&
    externalUrls.length === 0;
  const pass = metrics.pass && budgetOk && totalErrors === 0;

  return {
    label,
    pass,
    metrics,
    payloadBytes,
    totalErrors,
    errors: errors.concat(metrics.errors || []),
    externalUrls,
    budgetOk,
  };
}

async function captureLandingScreenshots(browser, baseUrl, screenshotsDir) {
  const context = await browser.newContext({
    viewport: { width: 1340, height: 800 },
    deviceScaleFactor: 1.5,
  });
  const page = await context.newPage();
  await page.goto(`${baseUrl}/monster-world-tour/index.html`, { waitUntil: 'networkidle' });
  await page.screenshot({
    path: path.join(screenshotsDir, 'landing-1340x800.png'),
    scale: 'css',
  });
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.waitForTimeout(200);
  await page.screenshot({
    path: path.join(screenshotsDir, 'landing-1024x600.png'),
    scale: 'css',
  });
  await context.close();
}

async function main() {
  const opts = parseArgs(process.argv);
  if (opts.screenshotsDir) {
    fs.mkdirSync(opts.screenshotsDir, { recursive: true });
  }

  const lines = [];
  const log = (msg = '') => {
    lines.push(msg);
    console.log(msg);
  };

  const { chromium } = loadPlaywright();
  const executablePath = resolveChromeExecutable();
  const { server, baseUrl } = await startStaticServer();

  let browser3d;
  let browser2d;
  try {
    const args3d = ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'];
    const args2d = [];

    browser3d = await chromium.launch({ executablePath, headless: true, args: args3d });
    browser2d = await chromium.launch({ executablePath, headless: true, args: args2d });

    log(`=== Monster World Tour Chunk 1 Benchmark (${new Date().toISOString()}) ===`);
    log(`Server: ${baseUrl} | Viewport: 1340x800 | DPR: 1.5 | CDP CPU Throttle: 4x`);
    log(`3D Chrome args: ${JSON.stringify(args3d)}`);
    log(`2D Chrome args: ${JSON.stringify(args2d)}`);

    if (opts.screenshotsDir) {
      await captureLandingScreenshots(browser2d, baseUrl, opts.screenshotsDir);
    }

    const r3d = await runSpikePage(
      browser3d,
      baseUrl,
      'monster-world-tour/spike-3d.html',
      '3D',
      opts.screenshotsDir
    );
    const r2d = await runSpikePage(
      browser2d,
      baseUrl,
      'monster-world-tour/spike-2d.html',
      '2D',
      opts.screenshotsDir
    );

    for (const r of [r3d, r2d]) {
      const m = r.metrics;
      const ri = m.rendererInfo || {};
      log('');
      log(`[${r.label}] VERDICT: ${r.pass ? 'PASS' : 'FAIL'}`);
      log(`  avgFps:        ${m.avgFps.toFixed(2)} (bar >= 58.0)`);
      log(`  p95Ms:         ${m.p95Ms.toFixed(2)} (bar <= 20.0)`);
      log(`  worst500msFps: ${m.worst500msFps.toFixed(2)} (bar >= 55.0)`);
      log(`  frames/ms:     ${m.frameCount} frames over ${m.elapsedMs.toFixed(0)} ms`);
      log(`  drawCalls:     ${m.drawCalls} (budget <= 60)`);
      log(`  triangles:     ${m.triangles} (budget < 25000) | truckTriangles: ${m.truckTriangles} (budget < 1500)`);
      log(`  payloadBytes:  ${r.payloadBytes} (${(r.payloadBytes / 1024).toFixed(1)} KB, budget < 2048 KB)`);
      log(`  errors:        ${r.totalErrors} | externalRequests: ${r.externalUrls.length}`);
      log(`  renderer:      ${ri.api || 'unknown'} | ${ri.renderer || 'n/a'} | softwareGL=${Boolean(ri.isSoftwareGL)}`);
      if (!r.pass) {
        log(`  failReasons:   ${(m.reasons || []).join('; ') || 'budget/error check'}`);
        if (r.errors.length > 0) log(`  errorDetails:  ${r.errors.join(' | ')}`);
      }
    }

    if (opts.logPath) {
      fs.mkdirSync(path.dirname(opts.logPath), { recursive: true });
      fs.writeFileSync(opts.logPath, `${lines.join('\n')}\n`, 'utf8');
    }

    process.exitCode = getBenchmarkExitCode(r3d.pass, r2d.pass);
  } finally {
    if (browser3d) await browser3d.close();
    if (browser2d) await browser2d.close();
    server.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
