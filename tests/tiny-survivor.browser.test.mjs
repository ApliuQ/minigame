import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { join } from "node:path";
import { chromium } from "playwright";

const url = new URL("../games/tiny-survivor/index.html", import.meta.url).href;
const dir = process.env.TINY_SURVIVOR_SCREENSHOTS;
const saveKey = "pocket-arcade:tiny-survivor:v1";
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }); });
after(async () => { await browser?.close(); });

async function visit(play, prepare = async () => {}) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  try {
    await prepare(page);
    await page.goto(url);
    await play(page);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

async function point(page, x, y) {
  const box = await page.locator("canvas").boundingBox();
  assert.ok(box);
  return { x: box.x + x * box.width / 390, y: box.y + y * box.height / 820 };
}
async function tap(page, x, y) {
  const p = await point(page, x, y);
  await page.touchscreen.tap(p.x, p.y);
}
function state(page) { return page.locator("canvas").getAttribute("data-screen"); }
async function shot(page, name) {
  if (dir) await page.screenshot({ clip: await page.locator("canvas").boundingBox(), path: join(dir, `tiny-survivor-${name}.png`) });
}

test("Tiny Survivor: stale tab mute keeps earned gold and best after reload", async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const first = await context.newPage(), second = await context.newPage();
    await Promise.all([first.goto(url), second.goto(url)]);
    await second.evaluate((key) => localStorage.setItem(key, JSON.stringify({ coins: 72, best: 92, unlocked: ["chick"] })), saveKey);
    await first.bringToFront();
    await first.waitForFunction(() => document.querySelector("canvas").dataset.screen === "home");
    await tap(first, 343, 50);
    await first.reload();
    const record = await first.evaluate((key) => JSON.parse(localStorage.getItem(key)), saveKey);
    assert.equal(record.coins, 72);
    assert.equal(record.best, 92);
    assert.equal(record.mute, true);
  } finally {
    await context.close();
  }
});

test("Tiny Survivor: real touch joystick, three-way upgrades and natural settlement; camp and pause persist", { timeout: 120000 }, async () => {
  await visit(async (page) => {
    await page.clock.runFor(60);
    assert.equal(await state(page), "home");
    await tap(page, 343, 50);
    await page.clock.runFor(30);
    await tap(page, 195, 417);
    await page.clock.runFor(68);
    assert.equal(await state(page), "field");
    const cdp = await page.context().newCDPSession(page);
    const from = await point(page, 190, 652), to = await point(page, 228, 652);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [to] });
    await page.clock.runFor(550);
    await shot(page, "field");
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.runFor(50);
    assert.equal(await state(page), "pause");
    await page.evaluate(() => { delete document.hidden; });
    await tap(page, 195, 376);
    let picks = 0;
    for (let i = 0; i < 180; i++) {
      await page.clock.runFor(1000);
      const screen = await state(page);
      if (screen === "result") break;
      if (screen !== "choice") continue;
      if (!picks) await shot(page, "upgrade");
      await tap(page, 194, picks < 2 ? 328 : 514);
      picks++;
    }
    assert.ok(picks > 0);
    assert.equal(await state(page), "result");
    await shot(page, "result");
    const saved = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), saveKey);
    const result = await saved();
    assert.ok(result.best > 8 && result.coins > 0);
    assert.equal(result.mute, true);
    await tap(page, 195, 530);
    await page.clock.runFor(33);
    assert.equal(await state(page), "camp");
    await tap(page, 200, result.coins >= 16 ? 300 : 492);
    await page.clock.runFor(33);
    const perk = result.coins >= 16 ? "power" : "magnet";
    assert.equal((await saved()).perks[perk], Number(result.coins >= (perk === "power" ? 16 : 12)));
    await page.reload();
    await page.clock.runFor(60);
    assert.equal(await state(page), "home");
    assert.equal((await saved()).best, result.best);
    await tap(page, 194, 728);
    await page.waitForURL((next) => !next.pathname.includes("tiny-survivor"));
  }, async (page) => {
    const date = new Date(2026, 11, 5, 12);
    await page.clock.install({ time: date });
    await page.clock.pauseAt(new Date(date.getTime() + 1000));
    await page.addInitScript(() => { Math.random = () => 42 / 4294967296; });
  });
});

test("Tiny Survivor: first stationary hit teaches steering; victory opens camp directly", async () => {
  await visit(async (page) => {
    await page.clock.runFor(70);
    await tap(page, 195, 417); await page.clock.runFor(100);
    assert.match(await page.locator("#announcement").textContent(), /拖动摇杆走位 · 躲开敌人/);
    await shot(page, "first-hurt");
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [await point(page, 195, 656)] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [await point(page, 235, 656)] });
    await page.clock.runFor(100);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    assert.equal(await state(page), "result");
    assert.match(await page.locator("#announcement").textContent(), /守林成功/);
    await tap(page, 195, 530); await page.clock.runFor(50);
    assert.equal(await state(page), "camp");
  }, async (page) => {
    const time = Date.UTC(2026, 11, 5, 12);
    await page.clock.install({ time }); await page.clock.pauseAt(time + 1000);
    const raw = await readFile(new URL("core.js", url), "utf8");
    await page.route("**/core.js", (route) => route.fulfill({ contentType: "application/javascript", body: `${raw}
      { const step = TinySim.step; let hit = false;
        TinySim.step = (run, x, y) => {
          if (!hit) { hit = true; run.events.push({ type: "hurt" }); }
          if (Math.hypot(x, y) > .08) { run.status = "won"; run.events.push({ type: "result" }); }
          else step(run, x, y);
        }; }` }));
  });
});

test("Tiny Survivor: live browser frame cadence with 324+ on-screen enemies", { timeout: 30000 }, async (t) => {
  const count = 324;
  await visit(async (page) => {
    const browserSession = await browser.newBrowserCDPSession();
    const { gpu } = await browserSession.send("SystemInfo.getInfo");
    await browserSession.detach();
    t.diagnostic(`Chromium ${browser.version()}: Canvas ${gpu.featureStatus["2d_canvas"]}, raster ${gpu.featureStatus.rasterization}`);
    await page.locator('canvas[data-screen="home"]').waitFor();
    await tap(page, 195, 417);
    const traceFile = process.env.TINY_SURVIVOR_TRACE;
    const cdp = traceFile ? await page.context().newCDPSession(page) : null;
    if (cdp) await cdp.send("Tracing.start", {
      categories: "devtools.timeline,blink.user_timing,cc,viz,benchmark,disabled-by-default-devtools.timeline.frame",
    });
    const { intervals, minimum } = await page.evaluate(() => new Promise((resolve) => {
      const intervals = [];
      let last, start, minimum = Infinity;
      function sample(now) {
        if (start === undefined) { start = now; performance.mark("tiny-stress-start"); }
        if (last !== undefined) intervals.push(now - last);
        last = now;
        const run = globalThis.stressRun;
        const { x, y } = run.player;
        let visible = 0;
        for (const foe of run.foes.items) {
          if (Math.abs(foe.x - x) < 195 && Math.abs(foe.y - y) < 271) visible++;
        }
        minimum = Math.min(minimum, visible);
        if (now - start < 5000) requestAnimationFrame(sample);
        else { performance.mark("tiny-stress-end"); resolve({ intervals, minimum }); }
      }
      requestAnimationFrame(sample);
    }));
    if (cdp) {
      const events = [];
      cdp.on("Tracing.dataCollected", ({ value }) => { for (const event of value) events.push(event); });
      const done = new Promise((resolve) => cdp.once("Tracing.tracingComplete", resolve));
      await cdp.send("Tracing.end");
      await done;
      await writeFile(traceFile, JSON.stringify({ traceEvents: events }));
      await cdp.detach();
    }
    intervals.sort((a, b) => a - b);
    const median = intervals[Math.floor(intervals.length / 2)];
    const p95 = intervals[Math.floor(intervals.length * 0.95)];
    t.diagnostic(`Chromium mobile viewport DPR 2, minimum ${minimum} on screen: ${intervals.length} intervals, median ${median.toFixed(1)} ms (${(1000 / median).toFixed(1)} Hz), p95 ${p95.toFixed(1)} ms`);
    assert.ok(minimum >= count);
    assert.ok(intervals.length > 250 && median < 19 && p95 <= 20);
  }, async (page) => {
    const source = await readFile(new URL("core.js", url), "utf8");
    await page.route("**/core.js", async (route) => {
      await route.fulfill({ contentType: "application/javascript", body: `${source}
        const original = TinySim.createRun;
        if (${Boolean(process.env.TINY_SURVIVOR_TRACE)}) {
          const step = TinySim.step;
          TinySim.step = (...args) => {
            const begin = performance.now();
            step(...args);
            performance.measure("tiny-step", { start: begin, end: performance.now() });
          };
        }
        TinySim.createRun = (...args) => {
          const run = globalThis.stressRun = original(...args);
          run.player.hp = run.player.maxHp = 100000;
          run.ranks.knife = 0;
          for (let i = 0; i < ${count}; i++)
            TinySim.spawnFoe(run, i % 4 === 0 ? "ram" : "slime", 20 * (i % 18) - 170, 23 * Math.floor(i / 18) - 196);
          return run;
        };` });
    });
  });
});
