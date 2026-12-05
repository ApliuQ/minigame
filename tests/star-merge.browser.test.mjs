import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { join } from "node:path";
import { chromium } from "playwright";
import P from "../games/star-merge/physics.js";

const url = new URL("../games/star-merge/index.html", import.meta.url).href;
const screenshotDir = process.env.STAR_MERGE_SCREENSHOTS;
let browser;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
});
after(async () => { await browser?.close(); });

async function inBrowser(play, virtual = false) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  });
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  try {
    if (virtual) {
      const date = new Date(2026, 11, 5, 12);
      await page.clock.install({ time: date });
      await page.clock.pauseAt(new Date(date.getTime() + 1000));
      await page.addInitScript(() => {
        const random = Math.random;
        Math.random = () => { Math.random = random; return 42 / 4294967296; };
      });
    }
    await page.goto(url);
    if (virtual) await page.clock.runFor(60);
    await screen(page, "home");
    await play(page);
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
  return { x: box.x + x * box.width / P.W, y: box.y + y * box.height / P.H };
}

async function tap(page, x, y) {
  const p = await point(page, x, y);
  await page.touchscreen.tap(p.x, p.y);
}

async function drag(page, x) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const from = await point(page, 120, 226);
    const to = await point(page, x, 229);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
    for (let i = 1; i <= 5; i++) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove", touchPoints: [{ x: from.x + (to.x - from.x) * i / 5, y: to.y }],
      });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } finally {
    await cdp.detach();
  }
}

function saved(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem("pocket-arcade:star-merge:v1")));
}

function frames(page, duration) {
  return page.evaluate((duration) => new Promise((resolve) => {
    const intervals = [];
    let first, last;
    function sample(now) {
      first ??= now;
      if (last !== undefined) intervals.push(now - last);
      last = now;
      if (now - first < duration) requestAnimationFrame(sample);
      else resolve(intervals);
    }
    requestAnimationFrame(sample);
  }), duration);
}

async function shot(page, name) {
  if (!screenshotDir) return;
  const clip = await page.locator("canvas").boundingBox();
  await page.screenshot({ clip, path: join(screenshotDir, `star-merge-${name}.png`) });
}

test("Star Merge: real drag and collisions, unlock persistence, and live frame cadence", { timeout: 30_000 }, async (t) => {
  await inBrowser(async (page) => {
    await tap(page, 195, 419);
    await screen(page, "flight");
    const intervals = [];
    for (let i = 0; i < 4; i++) {
      await drag(page, 194);
      intervals.push(...await frames(page, 1020));
    }
    assert.deepEqual(await saved(page), { highest: 2, best: 77, mute: false });
    intervals.sort((a, b) => a - b);
    const median = intervals[Math.floor(intervals.length / 2)];
    const p95 = intervals[Math.floor(intervals.length * 0.95)];
    assert.ok(intervals.length > 140 && median < 22 && p95 < 41);
    t.diagnostic(`Chromium mobile viewport DPR 2: ${intervals.length} frame intervals, median ${median.toFixed(1)} ms (${(1000 / median).toFixed(1)} Hz), p95 ${p95.toFixed(1)} ms`);
    await tap(page, 238, 53);
    await screen(page, "atlas");
    await page.reload();
    await screen(page, "home");
    assert.equal((await saved(page)).highest, 2);
  });
});

test("Star Merge: seeded drag play produces a real overflow result, screenshots and share preview", { timeout: 55_000 }, async () => {
  await inBrowser(async (page) => {
    await tap(page, 195, 419);
    await page.clock.runFor(45);
    await screen(page, "flight");
    for (let i = 0; i < 22; i++) {
      if (await page.locator('[data-screen="result"]').count()) break;
      if (i === 0) await drag(page, 195);
      else await tap(page, 195, 229);
      await page.clock.runFor(960);
      if (i === 12) {
        assert.ok((await saved(page)).highest >= 3);
        await shot(page, "flight");
      }
    }
    await screen(page, "result");
    await shot(page, "result");
    assert.ok((await saved(page)).best >= 300);
    await tap(page, 194, 504);
    await page.clock.runFor(40);
    await screen(page, "share");
    await tap(page, 195, 468);
    assert.match(await page.locator("#announcement").textContent(), /模拟分享/);
    await tap(page, 195, 536);
    await page.clock.runFor(40);
    await screen(page, "result");
    await tap(page, 195, 444);
    await page.clock.runFor(40);
    await screen(page, "flight");
  }, true);
});

test("Star Merge: dragging to the HUD cancels the drop and returning to the bay restores aim", async () => {
  await inBrowser(async (page) => {
    await tap(page, 195, 419); await page.clock.runFor(60);
    const cdp = await page.context().newCDPSession(page);
    const touch = async (type, x, y) => cdp.send("Input.dispatchTouchEvent", {
      type, touchPoints: type === "touchEnd" ? [] : [await point(page, x, y)],
    });
    const message = page.locator("#announcement");
    await touch("touchStart", 180, 230);
    await touch("touchMove", 238, 53);
    await page.clock.runFor(50);
    assert.match(await message.textContent(), /松手取消/);
    await shot(page, "cancel-drop");
    await touch("touchEnd");
    assert.match(await message.textContent(), /已取消投放/);
    await touch("touchStart", 180, 230);
    await touch("touchMove", 238, 53);
    await touch("touchMove", 190, 240);
    await touch("touchEnd");
    assert.match(await message.textContent(), /已投放/);
    await cdp.detach();
  }, true);
});

test("Star Merge: cancel or use removal, replenish from a mock ad, shake and visibility-pause", { timeout: 25_000 }, async () => {
  await inBrowser(async (page) => {
    const tapAndRun = async (x, y, ms = 40) => {
      await tap(page, x, y);
      await page.clock.runFor(ms);
    };
    await tapAndRun(340, 56);
    assert.equal((await saved(page)).mute, true);
    await tapAndRun(195, 419);
    await tapAndRun(195, 221, 1100);
    await tapAndRun(104, 721);
    await tapAndRun(104, 721);
    assert.match(await page.locator("#announcement").textContent(), /取消消除/);
    await tapAndRun(104, 721);
    await tapAndRun(195, 653);
    assert.match(await page.locator("#announcement").textContent(), /已移除陨石/);
    await tapAndRun(195, 221, 1100);
    await tapAndRun(103, 723);
    await screen(page, "reward");
    await tapAndRun(195, 465, 760);
    await screen(page, "flight");
    assert.match(await page.locator("#announcement").textContent(), /已补充/);
    await tapAndRun(285, 721);
    assert.match(await page.locator("#announcement").textContent(), /轻摇/);
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
      delete document.hidden;
    });
    await page.clock.runFor(40);
    await screen(page, "pause");
    await tapAndRun(195, 380);
    await screen(page, "flight");
    await page.setViewportSize({ width: 320, height: 590 });
    await page.clock.runFor(50);
    const p = await point(page, 289, 56);
    await page.mouse.click(p.x, p.y);
    await page.clock.runFor(35);
    await screen(page, "pause");
    await tap(page, 195, 549);
    await page.getByRole("heading", { name: "口袋游乐场" }).waitFor();
  }, true);
});
