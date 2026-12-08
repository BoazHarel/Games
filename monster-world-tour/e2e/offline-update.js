import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readdirSync } from "node:fs";
import { extname, join, normalize, sep } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const repoRoot = fileURLToPath(new URL("../..", import.meta.url));
const proofPng = "/workspace/dev-team/grok/proof/games-18/offline-after-update.png";

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

const SEEDED_SAVE = JSON.stringify({
  version: 1,
  unlockedContinents: ["Europe", "Asia"],
  unlockedCountries: ["IT", "JP"],
  visitedCountries: ["IT", "JP"],
  visitedMakers: ["ferrari"],
  passportStamps: ["IT:capital"],
  trucks: {
    chassis: "stock",
    tires: "stock",
    paint: "stock",
    badgeMakerId: null,
    unlocked: { chassis: ["stock"], tires: ["stock"], paint: ["stock"], badges: [] },
  },
  settings: { muted: true, useRealLogos: null },
  trophies: [],
  worldCup: { showsPlayed: 1, completedCountries: [], bestPoints: { JP: 10 } },
  crushCount: 1,
  crushEventIds: ["stadium:IT:0:1"],
});

function chromePath() {
  const candidates = [
    process.env.MWT_CHROME,
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/opt/google/chrome/chrome",
  ].filter(Boolean);
  const direct = candidates.find((candidate) => existsSync(candidate));
  if (direct) return direct;
  const cache = join(process.env.HOME || "/home/box", ".cache/ms-playwright");
  if (existsSync(cache)) {
    const dirs = readdirSync(cache).filter((entry) => entry.startsWith("chromium-")).sort().reverse();
    for (const dir of dirs) {
      const candidate = join(cache, dir, "chrome-linux64", "chrome");
      if (existsSync(candidate)) return candidate;
    }
  }
  return null;
}

async function launchBrowser() {
  const executablePath = chromePath();
  return chromium.launch({
    executablePath: executablePath || undefined,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--enable-webgl", "--ignore-gpu-blocklist"],
  });
}

function startServer() {
  let generation = "new";
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? "/", "http://127.0.0.1");
      const cleanUrl = url.pathname;
      if (cleanUrl === "/monster-world-tour/assets/logos/real/redirect-probe.svg") {
        response.writeHead(302, {
          Location: "/monster-world-tour/assets/logos/real/redirect-target.svg",
          "Cache-Control": "no-store",
        });
        response.end();
        return;
      }
      if (cleanUrl === "/monster-world-tour/assets/logos/real/redirect-target.svg") {
        response.writeHead(200, { "Content-Type": "image/svg+xml", "Cache-Control": "no-store" });
        response.end('<svg xmlns="http://www.w3.org/2000/svg" data-probe="redirect-target"></svg>');
        return;
      }
      if (cleanUrl === "/monster-world-tour/assets/logos/real/direct-probe.svg") {
        response.writeHead(200, { "Content-Type": "image/svg+xml", "Cache-Control": "no-store" });
        response.end('<svg xmlns="http://www.w3.org/2000/svg" data-probe="direct"></svg>');
        return;
      }

      const relative = decodeURIComponent(cleanUrl).replace(/^\/+/, "");
      const filePath = normalize(join(repoRoot, relative));
      const rootPrefix = repoRoot.endsWith(sep) ? repoRoot : repoRoot + sep;
      if (filePath !== repoRoot && !filePath.startsWith(rootPrefix)) {
        response.writeHead(403);
        response.end("forbidden");
        return;
      }
      let body = await readFile(filePath);
      const version = generation === "old" ? "v2" : "v3";
      if (cleanUrl === "/monster-world-tour/service-worker.js") {
        body = Buffer.from(
          body.toString("utf8").replace(/const CACHE_VERSION = 'v\d+';/, `const CACHE_VERSION = '${version}';`),
        );
      } else if (cleanUrl === "/monster-world-tour/play.html") {
        body = Buffer.from(
          body.toString("utf8").replace("<head>", `<head>\n  <meta name="mwt-build" content="${generation}">`),
        );
      } else if (cleanUrl === "/monster-world-tour/src/tour-main.js") {
        body = Buffer.from(`globalThis.__MWT_BUILD="${generation}";\n${body.toString("utf8")}`);
      }
      response.writeHead(200, {
        "Content-Type": types[extname(filePath)] || "application/octet-stream",
        "Cache-Control": "no-store",
      });
      response.end(body);
    } catch {
      response.writeHead(404);
      response.end("missing");
    }
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      resolve({
        server,
        port: server.address().port,
        setGeneration(next) {
          generation = next;
        },
      });
    });
  });
}

function closeServer(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

async function readSnap(page) {
  return page.evaluate(() => {
    const canvas = document.getElementById("game-canvas");
    const state = window.__mwtGame?.getState?.();
    return {
      html: document.querySelector('meta[name="mwt-build"]')?.content || null,
      js: globalThis.__MWT_BUILD || null,
      countries: state?.counters?.totalCountries ?? null,
      visited: state?.counters?.visitedCountries ?? null,
      controlled: Boolean(navigator.serviceWorker?.controller),
      scope: navigator.serviceWorker?.controller?.scriptURL || null,
      canvasW: canvas ? Math.round(canvas.getBoundingClientRect().width) : 0,
      canvasH: canvas ? Math.round(canvas.getBoundingClientRect().height) : 0,
      save: localStorage.getItem("mwt_save_v1"),
    };
  });
}

async function waitForSnap(page, ready, timeoutMs) {
  const start = Date.now();
  let last = null;
  let updateRequested = false;
  while (Date.now() - start < timeoutMs) {
    try {
      last = await readSnap(page);
      if (ready(last)) return last;
      if (!updateRequested && last && last.controlled && last.js && last.html === last.js) {
        updateRequested = true;
        await page.evaluate(async () => {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg && typeof reg.update === "function") await reg.update();
        }).catch(() => {});
      }
    } catch {
      last = { navigation: true };
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`timed out waiting for page: ${JSON.stringify(last)}`);
}

async function shellAudit(page) {
  return page.evaluate(async () => {
    const keys = await caches.keys();
    const shells = {};
    for (const key of keys) {
      if (!key.startsWith("mwt-shell-")) continue;
      const cache = await caches.open(key);
      const reqs = await cache.keys();
      let html = null;
      let js = null;
      for (const req of reqs) {
        if (req.url.endsWith("/play.html")) html = await (await cache.match(req)).text();
        if (req.url.endsWith("/src/tour-main.js")) js = await (await cache.match(req)).text();
      }
      const htmlMark = html && (html.match(/name="mwt-build" content="([^"]+)"/) || [])[1];
      const jsMark = js && (js.match(/__MWT_BUILD="([^"]+)"/) || [])[1];
      shells[key] = { html: htmlMark || null, js: jsMark || null, files: reqs.length };
    }
    return { keys, shells };
  });
}

test("online reload after a version bump then offline reload stays on one version", { timeout: 120_000 }, async () => {
  const browser = await launchBrowser();
  const { server, port, setGeneration } = await startServer();
  setGeneration("old");
  const errors = [];
  try {
    const context = await browser.newContext({
      viewport: { width: 1340, height: 800 },
      deviceScaleFactor: 1,
      serviceWorkers: "allow",
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(String(error)));
    const url = `http://127.0.0.1:${port}/monster-world-tour/play.html`;

    await page.goto(url, { waitUntil: "domcontentloaded" });
    const primed = await waitForSnap(
      page,
      (snap) => snap.html === "old" && snap.js === "old" && snap.countries === 46 && snap.controlled && snap.canvasW > 100,
      30_000,
    );
    assert.equal(primed.html, primed.js);
    await page.evaluate(async (save) => {
      localStorage.setItem("mwt_save_v1", save);
      const cache = await caches.open("other-game-v1");
      await cache.put(new Request(`${location.origin}/other-game-marker.txt`), new Response("keep"));
    }, SEEDED_SAVE);

    setGeneration("new");
    await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});
    const updated = await waitForSnap(
      page,
      (snap) => snap.html === "new" && snap.js === "new" && snap.countries === 46 && snap.controlled && snap.canvasW > 100,
      30_000,
    );
    assert.equal(updated.html, "new");
    assert.equal(updated.js, "new");
    assert.equal(updated.visited, 2);
    const onlineCaches = await shellAudit(page);
    assert.deepEqual(Object.keys(onlineCaches.shells), ["mwt-shell-v3"]);
    assert.equal(onlineCaches.shells["mwt-shell-v3"].html, "new");
    assert.equal(onlineCaches.shells["mwt-shell-v3"].js, "new");
    assert.equal(onlineCaches.keys.includes("mwt-shell-v2"), false);
    assert.equal(onlineCaches.keys.includes("other-game-v1"), true);
    assert.equal(updated.scope.includes("/monster-world-tour/service-worker.js"), true);
    const regs = await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map((reg) => reg.scope));
    assert.deepEqual(regs, [`http://127.0.0.1:${port}/monster-world-tour/`]);

    const before = await page.evaluate(() => localStorage.getItem("mwt_save_v1"));
    assert.equal(typeof before, "string");
    assert.equal(before.includes("IT:capital"), true);
    assert.equal(before.includes("JP"), true);

    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    const offline = await waitForSnap(
      page,
      (snap) => snap.html === "new" && snap.js === "new" && snap.countries === 46 && snap.controlled && snap.canvasW > 100 && snap.visited === 2,
      20_000,
    );
    const after = offline.save;
    assert.equal(after, before);
    assert.equal(offline.html, offline.js);
    const offlineCaches = await shellAudit(page);
    assert.deepEqual(Object.keys(offlineCaches.shells), ["mwt-shell-v3"]);
    assert.equal(offlineCaches.shells["mwt-shell-v3"].html, "new");
    assert.equal(offlineCaches.shells["mwt-shell-v3"].js, "new");
    assert.equal(offlineCaches.keys.includes("mwt-shell-v2"), false);
    assert.equal(offlineCaches.keys.includes("other-game-v1"), true);
    assert.deepEqual(errors, []);

    mkdirSync("/workspace/dev-team/grok/proof/games-18", { recursive: true });
    await page.waitForTimeout(500);
    await page.screenshot({ path: proofPng, scale: "css" });
    await context.close();
  } finally {
    await browser.close();
    await closeServer(server);
  }
});

test("first tap on Mute schedules no roar and no music notes", { timeout: 60_000 }, async () => {
  const browser = await launchBrowser();
  const { server, port } = await startServer();
  const errors = [];
  try {
    const context = await browser.newContext({
      viewport: { width: 1340, height: 800 },
      deviceScaleFactor: 1,
      serviceWorkers: "allow",
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(String(error)));
    await page.goto(`http://127.0.0.1:${port}/monster-world-tour/play.html`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => Boolean(window.__mwtAudio && window.__mwtGame), { timeout: 20_000 });
    const before = await page.evaluate(() => window.__mwtAudio.getTelemetry());
    assert.equal(before.unlocked, false);
    assert.equal(before.roarCount, 0);
    assert.equal(before.musicNotesScheduled, 0);
    assert.equal(before.muted, false);

    await page.click("#btn-mute-globe");
    await page.waitForTimeout(400);
    const after = await page.evaluate(() => ({
      audio: window.__mwtAudio.getTelemetry(),
      save: localStorage.getItem("mwt_save_v1"),
    }));
    assert.equal(after.audio.muted, true);
    assert.equal(after.audio.roarCount, 0);
    assert.equal(after.audio.sfxCounts.roar, 0);
    assert.equal(after.audio.musicNotesScheduled, 0);
    assert.equal(after.audio.musicActive, false);
    assert.equal(JSON.parse(after.save).settings.muted, true);

    await page.click("#btn-mute-globe");
    await page.waitForTimeout(400);
    const unmuted = await page.evaluate(() => window.__mwtAudio.getTelemetry());
    assert.equal(unmuted.muted, false);
    assert.equal(unmuted.musicActive, true);
    assert.ok(unmuted.musicNotesScheduled > 0);
    assert.deepEqual(errors, []);
    await context.close();
  } finally {
    await browser.close();
    await closeServer(server);
  }
});

test("a followed redirect is not stored and a direct 200 is", { timeout: 60_000 }, async () => {
  const browser = await launchBrowser();
  const { server, port } = await startServer();
  const errors = [];
  try {
    const context = await browser.newContext({
      viewport: { width: 1340, height: 800 },
      deviceScaleFactor: 1,
      serviceWorkers: "allow",
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(String(error)));
    await page.goto(`http://127.0.0.1:${port}/monster-world-tour/play.html`, { waitUntil: "domcontentloaded" });
    await waitForSnap(page, (snap) => snap.controlled && snap.countries === 46, 30_000);
    const result = await page.evaluate(async () => {
      const redirected = await fetch("./assets/logos/real/redirect-probe.svg");
      const direct = await fetch("./assets/logos/real/direct-probe.svg");
      const keys = await caches.keys();
      const urls = [];
      for (const key of keys) {
        const cache = await caches.open(key);
        for (const req of await cache.keys()) urls.push(`${key} ${req.url}`);
      }
      return {
        redirectedStatus: redirected.status,
        redirectedFlag: redirected.redirected,
        directStatus: direct.status,
        directFlag: direct.redirected,
        urls,
      };
    });
    assert.equal(result.redirectedStatus, 200);
    assert.equal(result.redirectedFlag, true);
    assert.equal(result.directStatus, 200);
    assert.equal(result.directFlag, false);
    assert.equal(result.urls.some((entry) => entry.includes("redirect-probe.svg")), false);
    assert.equal(result.urls.some((entry) => entry.includes("redirect-target.svg")), false);
    assert.equal(result.urls.some((entry) => entry.includes("mwt-assets-") && entry.includes("direct-probe.svg")), true);
    assert.deepEqual(errors, []);
    await context.close();
  } finally {
    await browser.close();
    await closeServer(server);
  }
});
