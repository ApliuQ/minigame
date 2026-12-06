import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const root = new URL("../", import.meta.url);
const games = (await readdir(new URL("games/", root), { withFileTypes: true }))
  .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
  .map((entry) => entry.name)
  .sort();
let browser;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
}, { timeout: 20_000 });

after(async () => {
  await browser?.close();
});

async function visit(relativeUrl, check, init) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(4_000);
  const errors = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("requestfailed", (request) => {
    errors.push(`${request.url()}: ${request.failure()?.errorText}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  try {
    if (init) await page.addInitScript(init);
    try {
      await page.goto(new URL(relativeUrl, root).href);
      await check(page);
    } catch (error) {
      if (!errors.length) throw error;
      throw new AggregateError([error, ...errors.map((message) => new Error(message))],
        `Page failed: ${errors.join("; ")}`);
    }
    assert.deepEqual(errors, [], "Browser reported errors");
  } finally {
    await page.close();
  }
}

function readPoint(value, fallback, box) {
  const parts = (value ?? fallback).split(",").map((part) => part.trim());
  const [x, y] = parts.map(Number);
  assert.ok(
    parts.length === 2 && parts.every(Boolean) && x >= 0 && x <= 1 && y >= 0 && y <= 1,
    `Invalid smoke point: ${value}`,
  );
  return { x: box.x + x * box.width, y: box.y + y * box.height };
}

async function touchDrag(page, from, to) {
  const session = await page.context().newCDPSession(page);
  try {
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
    for (let step = 1; step <= 8; step++) {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{
          x: from.x + (to.x - from.x) * step / 8,
          y: from.y + (to.y - from.y) * step / 8,
        }],
      });
    }
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } finally {
    await session.detach();
  }
}

async function startGame(page, suppliedInput) {
  const ready = page.locator('canvas[data-game-state="ready"]');
  await ready.waitFor({ state: "visible" });
  const canvas = page.locator("canvas[data-game-state]");
  const box = await canvas.boundingBox();
  assert.ok(box && box.width > 0 && box.height > 0, "Game Canvas must be visible");
  const input = await canvas.getAttribute("data-smoke-input") ?? "tap";
  if (suppliedInput) assert.equal(input, suppliedInput);
  assert.ok(["tap", "drag"].includes(input), `Unknown smoke input: ${input}`);
  const from = readPoint(await canvas.getAttribute("data-smoke-from"), "0.5,0.5", box);
  if (input === "tap") {
    await page.touchscreen.tap(from.x, from.y);
  } else {
    const to = readPoint(await canvas.getAttribute("data-smoke-to"), "0.8,0.5", box);
    await touchDrag(page, from, to);
  }
  await page.locator('canvas[data-game-state="playing"]').waitFor({ state: "visible" });
}

test("portrait lobby lists exactly the available games", async () => {
  await visit("index.html", async (page) => {
    await page.getByRole("heading", { name: "口袋游乐场" }).waitFor();
    const links = await page.locator("#games a").evaluateAll(
      (items) => items.map((item) => item.getAttribute("href")),
    );
    assert.deepEqual(links.sort(), games.map((id) => `./games/${id}/index.html`));
    await page.getByText("游戏列表暂空，敬请期待。").waitFor({
      state: games.length ? "hidden" : "visible",
    });
  });
});

for (const input of ["tap", "drag"]) {
  test(`Canvas harness: real touch ${input} starts the fixture`, async () => {
    await visit(`tests/fixtures/canvas.html?input=${input}`, (page) => startGame(page, input));
  });
}

for (const id of games) {
  test(`game: ${id} opens and starts without browser errors`, async () => {
    assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    const files = await readdir(new URL(`games/${id}/`, root), { withFileTypes: true });
    assert.ok(files.some((file) => file.isFile() && file.name.endsWith(".js")), "Missing local JS");
    await visit(`games/${id}/index.html`, async (page) => {
      assert.deepEqual(await page.evaluate(async () => {
        await PocketArcade.ready;
        return [...document.fonts].filter((font) => font.family.includes("Pocket CJK")).map((font) => font.status);
      }), ["loaded"]);
      await page.waitForFunction(() => window.pocketFirstCjkDraw);
      await startGame(page);
    }, () => {
      const draw = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (value, ...args) {
        if (/[\u3400-\u9fff]/.test(value) && this.font.includes("Pocket CJK")
          && document.fonts.check('16px "Pocket CJK"', value)) window.pocketFirstCjkDraw = true;
        draw.call(this, value, ...args);
      };
    });
  });
}

if (!games.length) test("no game directories yet", { skip: "only the harness is exercised" }, () => {});
