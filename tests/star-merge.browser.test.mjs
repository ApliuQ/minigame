import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { readFile } from "node:fs/promises";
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

async function inBrowser(play, virtual = false, setup) {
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
    await setup?.(page);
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
    await tap(page, 195, 444);
    await page.clock.runFor(50);
    assert.match(await page.locator("#announcement").textContent(), /松手投放/);
    await page.clock.runFor(280);
    await tap(page, 195, 444);
    assert.match(await page.locator("#announcement").textContent(), /已投放/);
  }, true);
});

test("Star Merge: visibility leaves atlas intact and grants a pending reward on return", { timeout: 25_000 }, async () => {
  await inBrowser(async (page) => {
    const tapAndRun = async (x, y, ms = 45) => {
      await tap(page, x, y); await page.clock.runFor(ms);
    };
    const hidden = (value) => page.evaluate((value) => {
      if (value) Object.defineProperty(document, "hidden", { value: true, configurable: true });
      else delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    }, value);
    await tapAndRun(195, 419);
    await tapAndRun(229, 55);
    await hidden(true); await page.clock.runFor(200); await hidden(false);
    await screen(page, "atlas");
    await shot(page, "atlas-retained");
    await tapAndRun(195, 657);
    await tapAndRun(195, 221, 1100);
    await tapAndRun(285, 721);
    await tapAndRun(285, 721);
    await screen(page, "reward");
    await tapAndRun(195, 465);
    await hidden(true);
    await page.clock.runFor(730);
    await screen(page, "reward");
    await hidden(false);
    await page.clock.runFor(45);
    await screen(page, "reward");
    await page.clock.runFor(700);
    await screen(page, "flight");
    const note = page.locator("#announcement");
    assert.match(await note.textContent(), /已补充一次「摇晃舱室」/);
    await shot(page, "reward-resumed");
    await tapAndRun(285, 721);
    assert.match(await note.textContent(), /轻摇/);
    await tapAndRun(285, 721);
    assert.match(await note.textContent(), /本局已用完/);
  }, true);
});

test("Star Merge: sized touch targets work on three portrait viewports", async () => {
  await inBrowser(async (page) => {
    await tap(page, 195, 419);
    await screen(page, "flight");
    let muted = false;
    for (const [width, height] of [[375,667],[360,780],[390,844]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      const edge = async (x, y) => {
        const center = await point(page, x, y);
        await page.touchscreen.tap(center.x, center.y + 20);
      };
      await edge(352.5, 55.5);
      muted = !muted;
      assert.equal((await saved(page)).mute, muted);
      await edge(290.5, 55.5);
      await screen(page, "pause");
      if (width === 375) await shot(page, "short-pause-edge");
      await edge(195, 379);
      await screen(page, "flight");
    }
  });
});

test("Star Merge: Saturn's opaque surface extends to its collision boundary", async () => {
  await inBrowser(async (page) => {
    const [inside, outside] = await page.evaluate(() => {
      const r = StarPhysics.TIERS[7].radius, tile = document.createElement("canvas");
      tile.width = tile.height = 160;
      const ctx = tile.getContext("2d", { willReadFrequently: true });
      StarArt.planet(ctx, 7, 80, 80, r);
      return [.94, 1.04].map((ratio) => ctx.getImageData(80, 80 - Math.round(r * ratio), 1, 1).data[3]);
    });
    assert.ok(inside > 215, `Saturn inside the hit radius is only ${inside}/255 opaque`);
    assert.equal(outside, 0);
  });
});

if (process.env.STAR_MERGE_PERF) test("Star Merge: live cadence with 44 dense bodies", { timeout: 25_000 }, async (t) => {
  await inBrowser(async (page) => {
    await tap(page, 195, 419);
    await screen(page, "flight");
    const intervals = (await frames(page, 4200)).sort((a,b)=>a-b);
    const count = await page.evaluate(() => window.stressCount);
    const p95 = intervals[Math.floor(intervals.length*.95)];
    t.diagnostic(`${count} bodies · ${intervals.length} frame intervals · p95 ${p95.toFixed(1)} ms · max ${intervals.at(-1).toFixed(1)} ms`);
    assert.equal(count, 44);
    assert.ok(intervals.length > 185 && p95 <= 26, `dense scene p95 ${p95.toFixed(1)} ms`);
    await shot(page, "dense-review");
  }, false, (page) => page.route("**/physics.js", async (route) => {
    const body = await readFile(new URL("../games/star-merge/physics.js", import.meta.url), "utf8");
    await route.fulfill({ contentType: "application/javascript", body: body + `
      { const create = StarPhysics.createWorld;
        function fill(world) {
          world.bodies.length = 0;
          world.events.length = 0;
          for(let row=0;row<5;row++) for(let col=0;col<(row===4?8:9);col++)
            StarPhysics.addBody(world,(row+col)%2,52+col*35+(row%2)*2,650-row*30);
        }
        StarPhysics.createWorld = () => {
          const world = create(42);
          fill(world);
          window.stressCount = world.bodies.length;
          return world;
        };
        const step = StarPhysics.step;
        StarPhysics.step = (world) => {
          if (world.bodies.length < 44) fill(world);
          step(world);
        };
      }` });
  }));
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
