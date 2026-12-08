#!/usr/bin/env node
/**
 * Renders a visual contact sheet comparing all 41 real vs look-alike SVGs
 * side-by-side with home country flags and brand names.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const MWT_ROOT = path.resolve(__dirname, '..');
const OUT_PATH = path.join(MWT_ROOT, 'proof', 'chunk4', 'logo-contact-sheet.png');

function loadPlaywright() {
  for (const c of ['playwright-core', '/node_modules/playwright-core']) {
    try {
      return require(c);
    } catch {
      // next
    }
  }
  throw new Error('playwright-core not found');
}

function resolveChromeExecutable() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const msCache = path.join(process.env.HOME || '/home/box', '.cache/ms-playwright');
  if (fs.existsSync(msCache)) {
    const dirs = fs.readdirSync(msCache).filter((d) => d.startsWith('chromium-')).sort().reverse();
    for (const d of dirs) {
      const p = path.join(msCache, d, 'chrome-linux64', 'chrome');
      if (fs.existsSync(p)) return p;
    }
  }
  if (fs.existsSync('/usr/bin/google-chrome')) return '/usr/bin/google-chrome';
  return undefined;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function startServer() {
  const server = http.createServer((req, res) => {
    let rel = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '');
    if (!rel || rel.endsWith('/')) rel += 'index.html';
    const fp = path.resolve(REPO_ROOT, rel);
    fs.readFile(fp, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, baseUrl: `http://127.0.0.1:${server.address().port}` }));
  });
}

async function main() {
  const world = JSON.parse(fs.readFileSync(path.join(MWT_ROOT, 'data', 'world.json'), 'utf8'));
  const { chromium } = loadPlaywright();
  const { server, baseUrl } = await startServer();

  let browser;
  try {
    browser = await chromium.launch({ executablePath: resolveChromeExecutable(), headless: true });
    const page = await browser.newPage({ viewport: { width: 1400, height: 1200 }, deviceScaleFactor: 1 });

    await page.setContent(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  body { margin: 0; padding: 20px; background: #0f172a; color: #f8fafc; font-family: system-ui, sans-serif; }
  h1 { margin: 0 0 14px; font-size: 22px; color: #fde047; }
  .grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; }
  .card { background: #1e293b; border: 2px solid #334155; border-radius: 12px; padding: 8px; display: flex; flex-direction: column; gap: 6px; }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .slot { background: #0b1222; border-radius: 8px; padding: 5px; display: flex; flex-direction: column; align-items: center; gap: 3px; }
  .slot img { width: 64px; height: 64px; object-fit: contain; display: block; }
  .lbl { font-size: 11px; font-weight: 700; color: #e2e8f0; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 96px; }
  .meta { font-size: 10px; color: #94a3b8; display: flex; justify-content: space-between; }
</style>
</head>
<body>
  <h1>Monster World Tour — Dual Logos Contact Sheet (${world.makers.length} Real vs ${world.makers.length} Look-Alikes)</h1>
  <div class="grid">
    ${world.makers
      .map(
        (m) => `
      <div class="card">
        <div class="pair">
          <div class="slot">
            <img src="${baseUrl}/monster-world-tour/assets/logos/real/${m.realLogoId}.svg" alt="${m.name}">
            <div class="lbl">${m.name}</div>
          </div>
          <div class="slot">
            <img src="${baseUrl}/monster-world-tour/assets/logos/alt/${m.altLogoId}.svg" alt="${m.altName}">
            <div class="lbl">${m.altName}</div>
          </div>
        </div>
        <div class="meta"><span>${m.id}</span><span>${m.countryId}</span></div>
      </div>`
      )
      .join('')}
  </div>
</body>
</html>`, { waitUntil: 'networkidle' });

    const broken = await page.evaluate(() => {
      return [...document.querySelectorAll('img')].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src);
    });
    if (broken.length > 0) {
      throw new Error(`Broken logo images on contact sheet: ${broken.join(', ')}`);
    }

    fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
    await page.screenshot({ path: OUT_PATH, fullPage: true });
    console.log(`Saved ${OUT_PATH} (${world.makers.length * 2} SVGs rendered, 0 broken)`);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
