#!/usr/bin/env node
/**
 * CDP 4x CPU Throttle FPS Benchmark for Chunk 6 (Audio ON: Globe calm loop + Stadium arena-rock + SFX)
 * at 1340x800 and 1024x600 (DPR 1.5).
 * Bars: avg >= 58 fps, p95 <= 20 ms, worst 500 ms >= 55 fps, <= 60 draw calls, < 25k tris, 0 errors.
 */
import fs from 'node:fs';
import http from 'node:http';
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
  '.webmanifest': 'application/manifest+json; charset=utf-8',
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

async function runViewportBench(browser, baseUrl, width, height) {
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

  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });
  page.on('response', (resp) => {
    const url = resp.url();
    if (!url.startsWith(baseUrl) && !url.startsWith('data:')) externalUrls.push(url);
  });

  // Default ?bench=1 runs 3s Globe + 7s Stadium (10s combined)
  await page.goto(`${baseUrl}/monster-world-tour/play.html?bench=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__mwtAudio && window.__mwtGame), { timeout: 15000 });

  // Unlock Web Audio via a genuine pointer tap on empty starfield during warmup so music + SFX run throughout the 10s bench
  await page.mouse.click(200, Math.round(height * 0.5));

  await page.waitForFunction(() => Boolean(window.__mwtMetrics && window.__mwtMetrics.done), {
    timeout: 45000,
  });

  const result = await page.evaluate(() => ({
    metrics: window.__mwtMetrics,
    audio: window.__mwtAudio.getTelemetry(),
  }));

  await context.close();

  const m = result.metrics;
  const a = result.audio;
  const pass =
    m.pass &&
    m.avgFps >= 58 &&
    m.p95Ms <= 20 &&
    m.worst500msFps >= 55 &&
    m.globeFrames > 0 &&
    m.stadiumFrames > 0 &&
    m.drawCalls <= 60 &&
    m.triangles < 25000 &&
    errors.length === 0 &&
    externalUrls.length === 0 &&
    a.unlocked === true &&
    a.musicActive === true &&
    a.musicNotesScheduled > 20 &&
    a.audioError === null;

  return {
    viewport: `${width}x${height}`,
    avgFps: m.avgFps,
    p95Ms: m.p95Ms,
    worst500msFps: m.worst500msFps,
    globeFrames: m.globeFrames,
    stadiumFrames: m.stadiumFrames,
    drawCalls: m.drawCalls,
    triangles: m.triangles,
    dpr: m.dpr,
    musicMode: a.musicMode,
    musicRegion: a.musicRegion,
    musicNotesScheduled: a.musicNotesScheduled,
    sfxTotal: Object.values(a.sfxCounts || {}).reduce((s, n) => s + n, 0),
    errors,
    externalUrls,
    reasons: m.reasons || [],
    pass,
  };
}

async function main() {
  const opts = parseArgs(process.argv);
  const { chromium } = loadPlaywright();
  const executablePath = resolveChromeExecutable();
  const { server, baseUrl } = await startStaticServer();

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'],
  });

  const lines = [
    '=== Monster World Tour Chunk 6 — CDP 4x FPS Bench (Audio ON: Globe + Stadium) ===',
    `Date: ${new Date().toISOString()}`,
  ];

  let allPass = true;
  try {
    for (const [w, h] of [
      [1340, 800],
      [1024, 600],
    ]) {
      const r = await runViewportBench(browser, baseUrl, w, h);
      allPass = allPass && r.pass;
      const line =
        `[CHUNK6 AUDIO ON ${r.viewport} DPR ${r.dpr.toFixed(2)}] ` +
        `verdict=${r.pass ? 'PASS' : 'FAIL'} ` +
        `avg=${r.avgFps.toFixed(1)}fps p95=${r.p95Ms.toFixed(1)}ms ` +
        `worst500ms=${r.worst500msFps.toFixed(1)}fps ` +
        `frames(G=${r.globeFrames},S=${r.stadiumFrames}) ` +
        `draws=${r.drawCalls} tris=${r.triangles} ` +
        `music(${r.musicRegion},notes=${r.musicNotesScheduled},sfx=${r.sfxTotal}) ` +
        `errors=${r.errors.length}` +
        (r.reasons.length ? ` reasons=${r.reasons.join('; ')}` : '');
      lines.push(line);
      console.log(line);
    }

    const summary = `OVERALL: ${allPass ? 'PASS' : 'FAIL'}`;
    lines.push(summary);
    console.log(summary);

    if (opts.logPath) {
      fs.mkdirSync(path.dirname(opts.logPath), { recursive: true });
      fs.writeFileSync(opts.logPath, lines.join('\n') + '\n', 'utf8');
    }
    if (!allPass) process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
