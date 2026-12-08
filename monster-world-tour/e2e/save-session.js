import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("..", import.meta.url));
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
};

function chromePath() {
  const candidates = [
    process.env.MWT_CHROME,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/opt/google/chrome/chrome",
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate)) ?? null;
}

function startServer() {
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? "/", "http://127.0.0.1");
      const relative = decodeURIComponent(url.pathname).replace(/^\/+/, "");
      const filePath = normalize(join(root, relative));
      const rootPrefix = root.endsWith(sep) ? root : root + sep;
      if (filePath !== root && !filePath.startsWith(rootPrefix)) {
        response.writeHead(403);
        response.end("forbidden");
        return;
      }
      const body = await readFile(filePath);
      response.writeHead(200, { "content-type": types[extname(filePath)] || "application/octet-stream" });
      response.end(body);
    } catch {
      response.writeHead(404);
      response.end("missing");
    }
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

test("saved progress survives a new browser context with the same storage state", { timeout: 60_000 }, async () => {
  const chrome = chromePath();
  assert.ok(chrome, "local Chrome is required for the cross-session check");
  const server = await startServer();
  const { port } = server.address();
  const url = `http://127.0.0.1:${port}/e2e/harness.html`;
  const browser = await chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const errors = [];
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(String(error)));
    await page.goto(url);
    await page.waitForSelector("body[data-ready='1']");
    await page.locator("#stamp").click();
    await page.locator("#visit").click();
    await page.locator("#save").click();
    await page.waitForFunction(() => document.body.dataset.passport === "IT:capital");
    assert.equal(await page.locator("#passport").textContent(), "IT:capital");
    assert.equal(await page.locator("#visits").textContent(), "IT");
    assert.equal(await page.evaluate(() => sessionStorage.length), 0);
    const stored = await page.evaluate(() => localStorage.getItem("mwt_save_v1"));
    assert.equal(stored?.includes("IT:capital"), true);
    assert.equal(JSON.parse(stored).visitedCountries[0], "IT");

    await page.reload();
    await page.waitForSelector("body[data-ready='1']");
    assert.equal(await page.locator("body").getAttribute("data-passport"), "IT:capital");
    assert.equal(await page.locator("#passport").textContent(), "IT:capital");

    const dumped = await context.storageState();
    await context.close();

    const revived = await browser.newContext({ storageState: dumped });
    const revivedPage = await revived.newPage();
    revivedPage.on("pageerror", (error) => errors.push(String(error)));
    await revivedPage.goto(url);
    await revivedPage.waitForSelector("body[data-ready='1']");
    assert.equal(await revivedPage.locator("#passport").textContent(), "IT:capital");
    assert.equal(await revivedPage.locator("#visits").textContent(), "IT");
    assert.equal(await revivedPage.locator("body").getAttribute("data-continents"), "Europe");
    assert.equal(await revivedPage.evaluate(() => sessionStorage.length), 0);
    const restored = await revivedPage.evaluate(() => localStorage.getItem("mwt_save_v1"));
    assert.equal(JSON.parse(restored).passportStamps[0], "IT:capital");
    assert.deepEqual(errors, []);
    await revived.close();
  } finally {
    await browser.close();
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("a full disk at boot still shows the saved progress and a later write sticks", { timeout: 60_000 }, async () => {
  const chrome = chromePath();
  assert.ok(chrome, "local Chrome is required for the cross-session check");
  const server = await startServer();
  const { port } = server.address();
  const url = `http://127.0.0.1:${port}/e2e/harness.html`;
  const seeded = {
    version: 1,
    unlockedContinents: ["Europe"],
    unlockedCountries: ["IT"],
    visitedCountries: ["IT"],
    visitedMakers: [],
    passportStamps: ["IT:capital"],
    trophies: ["geo:IT"],
    worldCup: { showsPlayed: 3, completedCountries: ["IT"], bestPoints: { IT: 900 } },
    crushCount: 4,
    crushEventIds: ["stadium:IT:0:1", "stadium:IT:1:1", "stadium:IT:2:1", "stadium:IT:3:1"],
    settings: { muted: false, useRealLogos: null },
  };
  const raw = JSON.stringify(seeded);
  const browser = await chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const errors = [];
  try {
    const context = await browser.newContext();
    await context.addInitScript((saved) => {
      const origSet = Storage.prototype.setItem;
      const origGet = Storage.prototype.getItem;
      if (origGet.call(localStorage, "__mwt_seeded") !== "1") {
        origSet.call(localStorage, "mwt_save_v1", saved);
        origSet.call(localStorage, "__mwt_test_block", "1");
        origSet.call(localStorage, "__mwt_seeded", "1");
      }
      Storage.prototype.setItem = function (key, value) {
        const blocked = this === localStorage && origGet.call(localStorage, "__mwt_test_block") === "1";
        if (blocked) {
          throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
        }
        return origSet.call(this, key, value);
      };
    }, raw);

    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(String(error)));
    await page.goto(url);
    await page.waitForSelector("body[data-ready='1']");
    assert.equal(await page.locator("#passport").textContent(), "IT:capital");
    assert.equal(await page.locator("#visits").textContent(), "IT");
    assert.equal(await page.locator("#stars").textContent(), "4");
    assert.equal(await page.locator("body").getAttribute("data-continents"), "Europe");
    assert.equal(await page.evaluate(() => sessionStorage.length), 0);

    const duringBoot = await page.evaluate(async () => {
      const mod = await import("/src/storage.js");
      const save = mod.loadSave();
      return {
        stamps: save.passportStamps,
        visits: save.visitedCountries,
        continents: save.unlockedContinents,
        trophies: save.trophies,
        showsPlayed: save.worldCup.showsPlayed,
        crushCount: save.crushCount,
        stored: localStorage.getItem("mwt_save_v1"),
        probeSeen: true,
        status: mod.persistenceStatus(),
      };
    });
    assert.deepEqual(duringBoot.stamps, ["IT:capital"]);
    assert.deepEqual(duringBoot.visits, ["IT"]);
    assert.deepEqual(duringBoot.continents, ["Europe"]);
    assert.deepEqual(duringBoot.trophies, ["geo:IT"]);
    assert.equal(duringBoot.showsPlayed, 3);
    assert.equal(duringBoot.crushCount, 4);
    assert.equal(duringBoot.status.readable, true);
    assert.equal(duringBoot.status.persistent, false);
    const storedBoot = JSON.parse(duringBoot.stored);
    assert.ok(storedBoot.passportStamps.includes("IT:capital"));
    assert.ok(storedBoot.visitedCountries.includes("IT"));
    assert.ok(storedBoot.unlockedContinents.includes("Europe"));
    assert.deepEqual(storedBoot.trophies, ["geo:IT"]);
    assert.equal(storedBoot.worldCup.showsPlayed, 3);
    assert.notDeepEqual(storedBoot.passportStamps, []);

    await page.reload();
    await page.waitForSelector("body[data-ready='1']");
    assert.equal(await page.locator("#passport").textContent(), "IT:capital");
    assert.equal(await page.locator("#visits").textContent(), "IT");
    assert.equal(await page.locator("#stars").textContent(), "4");
    assert.equal(await page.locator("body").getAttribute("data-continents"), "Europe");
    const afterReload = JSON.parse(await page.evaluate(() => localStorage.getItem("mwt_save_v1")));
    assert.ok(afterReload.passportStamps.includes("IT:capital"));
    assert.ok(afterReload.visitedCountries.includes("IT"));
    assert.equal(afterReload.worldCup.showsPlayed, 3);
    assert.equal(await page.evaluate(() => sessionStorage.length), 0);

    await page.evaluate(() => localStorage.removeItem("__mwt_test_block"));
    await page.locator("#crush").click();
    await page.locator("#crush").click();
    await page.waitForFunction(() => document.body.dataset.stars === "5");
    assert.equal(await page.locator("#stars").textContent(), "5");
    assert.equal(await page.locator("#passport").textContent(), "IT:capital");

    const written = JSON.parse(await page.evaluate(() => localStorage.getItem("mwt_save_v1")));
    assert.equal(written.crushCount, 5);
    assert.ok(written.crushEventIds.includes("stadium:IT:4:1"));
    assert.ok(written.passportStamps.includes("IT:capital"));
    assert.ok(written.visitedCountries.includes("IT"));
    assert.ok(written.unlockedContinents.includes("Europe"));
    assert.deepEqual(written.trophies, ["geo:IT"]);
    assert.equal(written.worldCup.showsPlayed, 3);
    assert.equal(written.version, 1);

    await page.reload();
    await page.waitForSelector("body[data-ready='1']");
    assert.equal(await page.locator("#passport").textContent(), "IT:capital");
    assert.equal(await page.locator("#visits").textContent(), "IT");
    assert.equal(await page.locator("#stars").textContent(), "5");
    assert.equal(await page.locator("body").getAttribute("data-continents"), "Europe");
    assert.equal(await page.evaluate(() => sessionStorage.length), 0);
    const reloaded = JSON.parse(await page.evaluate(() => localStorage.getItem("mwt_save_v1")));
    assert.equal(reloaded.crushCount, 5);
    assert.ok(reloaded.passportStamps.includes("IT:capital"));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});
