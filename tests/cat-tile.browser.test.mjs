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

async function playInBrowser(run, { viewport = { width: 390, height: 844 }, deviceScaleFactor = 2, setup } = {}) {
  const page = await browser.newPage({
    viewport, deviceScaleFactor, isMobile: true, hasTouch: true,
  });
  page.setDefaultTimeout(3500);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  try {
    await setup?.(page);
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

test("Cat Tile: malformed save fields don't prevent tutorial settlement", { timeout: 20_000 }, async () => {
  await playInBrowser(async (page) => {
    await page.evaluate(() => localStorage.setItem("pocket-arcade:cat-tile:v1", JSON.stringify({
      levels: "bad", daily: { "2026-12-04": 3, "2026-02-30": 2, "2026-12-05": "3" }, endless: -1, mute: true,
    })));
    await page.reload();
    await screen(page, "home");
    await tap(page, 195, 419);
    await screen(page, "game");
    await finish(page, C.makeBoard({ level: 1 }));
    assert.deepEqual(await progress(page), {
      levels: { 1: 3 }, daily: { "2026-12-04": 3 }, endless: 0, mute: true,
    });
    await saveShot(page, "recovered-save");
  });
});

test("Cat Tile: pause and mute respond at the 44 px target edges on a short phone viewport", async () => {
  await playInBrowser(async (page) => {
    await tap(page, 195, 419);
    await screen(page, "game");
    const mute = await point(page, 347, 60.5);
    await page.touchscreen.tap(mute.x, mute.y + 20);
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("pocket-arcade:cat-tile:v1"))?.mute === true);
    const pause = await point(page, 287, 60.5);
    await page.touchscreen.tap(pause.x, pause.y + 20);
    await screen(page, "pause");
    await saveShot(page, "short-pause-edge");
  }, { viewport: { width: 375, height: 667 }, deviceScaleFactor: 1 });
});

test("Cat Tile: a pending simulated reward survives backgrounding and grants once", { timeout: 20_000 }, async () => {
  await playInBrowser(async (page) => {
    await tap(page, 195, 419);
    await screen(page, "game");
    const board = C.makeBoard({ level: 1 }), id = board.solution[0];
    await pick(page, board, id);
    await tap(page, 76, 750);
    await pick(page, board, id);
    await tap(page, 76, 750);
    await screen(page, "reward");
    await tap(page, 195, 481);
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await screen(page, "pause");
    await page.waitForTimeout(800);
    await page.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await tap(page, 195, 392);
    await screen(page, "game");
    const notice = page.locator("#announcement");
    assert.match(await notice.textContent(), /已领取 1 次「撤回」/);
    await saveShot(page, "reward-resumed");
    await tap(page, 76, 750);
    assert.match(await notice.textContent(), /已撤回一步/);
    await pick(page, board, id);
    await tap(page, 76, 750);
    assert.match(await notice.textContent(), /本局已用完/);
  });
});

test("Cat Tile: trying undo after stashing explains the lost history", async () => {
  await playInBrowser(async (page) => {
    await tap(page, 270, 601);
    await screen(page, "game");
    const board = C.makeBoard({ mode: "endless" }), state = C.createSession(board);
    for (let i = 0; i < 3; i++) {
      const tile = state.tiles.find(({ id, kind }) => C.isFree(state, id)
        && state.tray.every((held) => state.tiles[held].kind !== kind));
      assert.ok(tile);
      C.select(state, tile.id);
      await pick(page, board, tile.id);
    }
    await tap(page, 196, 750);
    await tap(page, 76, 750);
    assert.match(await page.locator("#announcement").textContent(), /暂存已清空撤回记录 · 再取一张后可撤回/);
    await saveShot(page, "stash-undo-note");
    await tap(page, 235, 681);
    await tap(page, 76, 750);
    assert.match(await page.locator("#announcement").textContent(), /已撤回一步/);
  });
});

if (process.env.CAT_TILE_PERF) test("Cat Tile level 20: touch release to completed Canvas draw stays within a frame", { timeout: 25_000 }, async (t) => {
  await playInBrowser(async (page) => {
    await tap(page, 195, 419);
    await screen(page, "game");
    await saveShot(page, "level20-opening");
    await page.evaluate(() => { window.measureTiles = true; });
    await finish(page, C.makeBoard({ level: 20 }));
    const samples = await page.evaluate(() => window.tileLatency);
    assert.equal(samples.length, 87);
    samples.sort((a, b) => a - b);
    const at = (p) => samples[Math.ceil(samples.length * p) - 1];
    t.diagnostic(`${samples.length} touch releases · completed Canvas draw median ${at(.5).toFixed(1)} ms, p95 ${at(.95).toFixed(1)} ms`);
    assert.ok(at(.95) <= 20, `p95 ${at(.95).toFixed(1)} ms exceeds 20 ms`);
  }, { setup: (page) => page.addInitScript(() => {
    localStorage.setItem("pocket-arcade:cat-tile:v1", JSON.stringify({
      levels: Object.fromEntries(Array.from({ length: 19 }, (_, i) => [i + 1, 3])), mute: true,
    }));
    window.tileLatency = [];
    let release;
    window.addEventListener("pointerup", (event) => {
      if (window.measureTiles && event.target instanceof HTMLCanvasElement) release = event.timeStamp;
    }, true);
    const observe = () => new MutationObserver(() => {
      if (release !== undefined) {
        window.tileLatency.push(performance.now() - release);
        release = undefined;
      }
    }).observe(document.querySelector("canvas"), { attributeFilter: ["data-screen"] });
    document.addEventListener("DOMContentLoaded", observe, { once: true });
  }) });
});
