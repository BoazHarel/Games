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
