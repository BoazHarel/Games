#!/usr/bin/env node
/**
 * CDP 4x CPU Throttle FPS Benchmark for Chunk 5 World Cup Stadium (with 3D Geo Gate arches)
 * at 1340x800 and 1024x600 (DPR 1.5).
 * Bars: avg >= 58 fps, p95 <= 20 ms, worst 500 ms >= 55 fps, <= 60 draw calls, < 25k tris, 0 errors.
 */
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
  const opts = { logPath: null };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--log' && argv[i + 1]) {
      opts.logPath = path.resolve(process.cwd(), argv[++i]);
    }
  }
  return opts;
}

function loadPlaywright() {
  for (const candidate of ['playwright-core', '/node_modules/playwright-core']) {
    try {
      return require(candidate);
    } catch {
      // next
    }
  }
  throw new Error('Could not load playwright-core');
}

function resolveChromeExecutable() {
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

function startStaticServer() {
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

async function runViewportBench(browser, baseUrl, sceneName, width, height) {
  const context = await browser.newContext({
    viewport: { width, height },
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
    if (!url.startsWith(baseUrl) && !url.startsWith('data:')) externalUrls.push(url);
    try {
      const body = await resp.body();
      assetBytes.set(url, body.length);
    } catch {
      // ignore
    }
  });

  await page.goto(`${baseUrl}/monster-world-tour/play.html?bench=1&scene=${sceneName}`, {
    waitUntil: 'domcontentloaded',
  });
  await page.waitForFunction(() => Boolean(window.__mwtMetrics && window.__mwtMetrics.done), {
    timeout: 45000,
  });

  const metrics = await page.evaluate(() => window.__mwtMetrics);
  let payloadBytes = 0;
  for (const bytes of assetBytes.values()) payloadBytes += bytes;
  await context.close();

  const totalErrors = errors.length + metrics.errorCount + externalUrls.length;
  const budgetOk =
    payloadBytes < 3 * 1024 * 1024 &&
    metrics.drawCalls <= 60 &&
    metrics.triangles < 25000 &&
    metrics.truckTriangles < 1500 &&
    externalUrls.length === 0;
  const pass = metrics.pass && budgetOk && totalErrors === 0;

  return {
    scene: sceneName,
    viewport: `${width}x${height}`,
    pass,
    metrics,
    payloadBytes,
    totalErrors,
    errors: errors.concat(metrics.errors || []),
  };
}

async function main() {
  const opts = parseArgs(process.argv);
  const lines = [];
  const log = (msg = '') => {
    lines.push(msg);
    console.log(msg);
  };

  const { chromium } = loadPlaywright();
  const executablePath = resolveChromeExecutable();
  const { server, baseUrl } = await startStaticServer();

  let browser;
  try {
    const args = ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'];
    browser = await chromium.launch({ executablePath, headless: true, args });

    log(`=== Monster World Tour Chunk 5 World Cup Benchmark (${new Date().toISOString()}) ===`);
    log(`Scenes: world-cup (stadium + 3D Geo Gate arches) & default (globe + world-cup stadium) | DPR: 1.5 | CDP CPU Throttle: 4x`);

    const runs = [
      ['world-cup', 1340, 800],
      ['world-cup', 1024, 600],
      ['default', 1340, 800],
    ];

    const results = [];
    for (const [sceneName, w, h] of runs) {
      results.push(await runViewportBench(browser, baseUrl, sceneName, w, h));
    }

    for (const r of results) {
      const m = r.metrics;
      const ri = m.rendererInfo || {};
      log('');
      log(`[${r.scene} @ ${r.viewport}] VERDICT: ${r.pass ? 'PASS' : 'FAIL'}`);
      log(`  avgFps:        ${m.avgFps.toFixed(2)} (bar >= 58.0)`);
      log(`  p95Ms:         ${m.p95Ms.toFixed(2)} (bar <= 20.0)`);
      log(`  worst500msFps: ${m.worst500msFps.toFixed(2)} (bar >= 55.0)`);
      log(`  frames/ms:     ${m.frameCount} frames over ${m.elapsedMs.toFixed(0)} ms`);
      log(`  drawCalls:     ${m.drawCalls} (budget <= 60)`);
      log(`  triangles:     ${m.triangles} (budget < 25000) | truckTriangles: ${m.truckTriangles} (budget < 1500)`);
      log(`  payloadBytes:  ${r.payloadBytes} (${(r.payloadBytes / 1024).toFixed(1)} KB, budget < 3072 KB)`);
      log(`  errors:        ${r.totalErrors}`);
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

    if (results.some((r) => !r.pass)) {
      process.exitCode = 1;
    }
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
