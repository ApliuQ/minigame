import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { join } from "node:path";
import { chromium } from "playwright";
import C from "../games/cat-tile/core.js";

const url = new URL("../games/cat-tile/index.html", import.meta.url).href;
const screenshotDir = process.env.CAT_TILE_SCREENSHOTS;
let browser;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
});
after(async () => {
  await browser?.close();
});

async function playInBrowser(run) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  });
  page.setDefaultTimeout(3500);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  try {
    await page.goto(url);
    await screen(page, "home");
    await run(page);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

function screen(page, name) {
  return page.locator(`canvas[data-screen="${name}"]`).waitFor({ state: "visible" });
}

async function point(page, x, y) {
  const box = await page.locator("canvas").boundingBox();
  assert.ok(box);
  return { x: box.x + x / C.WIDTH * box.width, y: box.y + y / C.HEIGHT * box.height };
}

async function tap(page, x, y) {
  const p = await point(page, x, y);
  await page.touchscreen.tap(p.x, p.y);
  await page.evaluate(() => new Promise(requestAnimationFrame));
}

async function pick(page, board, id) {
  const tile = board.tiles[id];
  await tap(page, tile.x, tile.y);
}

async function finish(page, board, from = 0) {
  for (const id of board.solution.slice(from)) await pick(page, board, id);
  await screen(page, "won");
}

async function saveShot(page, name) {
  if (screenshotDir) await page.locator("canvas").screenshot({ path: join(screenshotDir, `cat-tile-${name}.png`) });
}

async function progress(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem("pocket-arcade:cat-tile:v1")));
}

test("Cat Tile: real touches clear tutorial and two stacked levels; stars survive reload", { timeout: 30_000 }, async () => {
  await playInBrowser(async (page) => {
    await tap(page, 195, 419);
    await screen(page, "game");
    for (let level = 1; level <= 3; level++) {
      const board = C.makeBoard({ level });
      if (level === 3) {
        for (const id of board.solution.slice(0, 2)) await pick(page, board, id);
        await saveShot(page, "stacked");
        await finish(page, board, 2);
        await saveShot(page, "result");
      } else await finish(page, board);
      if (level < 3) await tap(page, 194, 452);
    }
    assert.deepEqual((await progress(page)).levels, { 1: 3, 2: 3, 3: 3 });
    await page.reload();
    await screen(page, "home");
    await tap(page, 196, 495);
    await screen(page, "levels");
    await tap(page, 329, 221);
    await screen(page, "game");
  });
});

test("Cat Tile: endless title leaves room for pause and tray warns at five tiles", { timeout: 30000 }, async () => {
  await playInBrowser(async (page) => {
    await page.evaluate(() => {
      const fill = CanvasRenderingContext2D.prototype.fillText;
      window.trayWarnings = 0;
      CanvasRenderingContext2D.prototype.fillText = function (label, x, y, maxWidth) {
        if (String(label).startsWith("不打烊 · 第")) window.titleRight = x + Math.min(this.measureText(label).width, maxWidth ?? Infinity);
        if (String(label).startsWith("危险 ·")) window.trayWarnings++;
        return fill.apply(this, arguments);
      };
    });
    await tap(page, 270, 601);
    await screen(page, "game");
    assert.ok(await page.evaluate(() => titleRight <= 256));
    const board = C.makeBoard({ mode: "endless", level: 1 });
    const model = C.createSession(board);
    while (model.tray.length < 5) {
      const next = model.tiles.find((tile) => C.isFree(model, tile.id)
        && model.tray.filter((id) => model.tiles[id].kind === tile.kind).length < 2);
      assert.ok(next);
      C.select(model, next.id);
      await pick(page, board, next.id);
      if (model.tray.length < 5) assert.equal(await page.evaluate(() => trayWarnings), 0);
    }
    await page.waitForFunction(() => trayWarnings > 0);
    await saveShot(page, "endless-danger");
    await tap(page, 290, 60); await screen(page, "pause");
  });
});

test("Cat Tile: tray overflow, undo, simulated ad, visibility pause, and return to lobby", { timeout: 30_000 }, async () => {
  await playInBrowser(async (page) => {
    const date = new Date(2026, 11, 5, 12);
    await page.clock.setFixedTime(date);
    await tap(page, 344, 49);
    assert.equal((await progress(page)).mute, true);
    await tap(page, 101, 601);
    await screen(page, "game");
    const board = C.makeBoard({ mode: "daily", date: C.dateKey(date) });
    const model = C.createSession(board);
    while (model.status === "playing") {
      const next = model.tiles.find((tile) => C.isFree(model, tile.id)
        && model.tray.filter((id) => model.tiles[id].kind === tile.kind).length < 2);
      assert.ok(next);
      C.select(model, next.id);
      await pick(page, board, next.id);
    }
    await screen(page, "lost");
    await tap(page, 195, 506);
    await screen(page, "game");
    await tap(page, 76, 750);
    await screen(page, "reward");
    await tap(page, 195, 481);
    await screen(page, "game");
    await tap(page, 76, 750);
    assert.match(await page.locator("#announcement").textContent(), /撤回一步/);

    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
      delete document.hidden;
    });
    await screen(page, "pause");
    await tap(page, 195, 392);
    await screen(page, "game");
    await page.setViewportSize({ width: 320, height: 595 });
    await page.waitForFunction(() => {
      const canvas = document.querySelector("canvas");
      return canvas.width === Math.round(canvas.getBoundingClientRect().width * devicePixelRatio)
        && canvas.getBoundingClientRect().height <= window.innerHeight;
    });
    const pause = await point(page, 291, 60);
    await page.mouse.click(pause.x, pause.y);
    await screen(page, "pause");
    await tap(page, 195, 453);
    await screen(page, "game");
    await tap(page, 290, 60);
    await screen(page, "pause");
    const lobby = await point(page, 194, 556);
    await page.touchscreen.tap(lobby.x, lobby.y);
    await page.getByRole("heading", { name: "口袋游乐场" }).waitFor();
  });
});
