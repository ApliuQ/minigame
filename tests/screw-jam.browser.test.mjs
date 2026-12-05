import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { join } from "node:path";
import { chromium } from "playwright";
import S from "../games/screw-jam/core.js";

const url = new URL("../games/screw-jam/index.html", import.meta.url).href;
const dir = process.env.SCREW_JAM_SCREENSHOTS;
const key = "pocket-arcade:screw-jam:v1";
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }); });
after(async () => { await browser?.close(); });

async function visit(play, profile) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  try {
    const date = new Date(2026, 11, 5, 12);
    await page.clock.install({ time: date });
    await page.clock.pauseAt(new Date(date.getTime() + 1000));
    if (profile) await page.addInitScript(([key, saved]) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(saved));
    }, [key, profile]);
    await page.goto(url);
    await page.clock.runFor(50);
    await play(page);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function tap(page, x, y) {
  const box = await page.locator("canvas").boundingBox();
  assert.ok(box);
  await page.touchscreen.tap(box.x + x * box.width / S.W, box.y + y * box.height / S.H);
  await page.clock.runFor(33);
}
function state(page) { return page.locator("canvas").getAttribute("data-screen"); }
function saved(page) { return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key); }
async function shot(page, name) {
  if (dir) await page.screenshot({ clip: await page.locator("canvas").boundingBox(), path: join(dir, `screw-jam-${name}.png`) });
}
async function pull(page, level, move, wait = 960) {
  const { x, y } = S.pinPoint(level.boards[Math.floor(move / 3)], move % 3);
  await tap(page, x, y);
  await page.clock.runFor(wait);
}

test("Screw Jam: real touch clears three orders and saves stars; hinged workshop and result screenshots", { timeout: 40000 }, async () => {
  await visit(async (page) => {
    assert.equal(await state(page), "home");
    await tap(page, 343, 45);
    await tap(page, 195, 492);
    for (let n = 1; n <= 3; n++) {
      assert.equal(await state(page), "workshop");
      const level = S.generate(n);
      const route = S.solve(level);
      assert.ok(route);
      const run = S.create(level);
      let photographed = false;
      for (const move of route) {
        const b = Math.floor(move / 3), i = move % 3;
        const result = S.remove(run, b, i);
        assert.ok(result);
        const hinge = n === 3 && !photographed && [1, 2, 4].includes(result.mask);
        await pull(page, level, move, hinge ? 364 : undefined);
        if (hinge) {
          photographed = true;
          await shot(page, "workshop");
          await page.clock.runFor(650);
        }
      }
      assert.equal(await state(page), "won");
      assert.equal((await saved(page)).best[n], 3);
      if (n === 3) {
        assert.equal(photographed, true);
        await page.clock.runFor(250);
        await shot(page, "result");
      } else await tap(page, 195, 439);
    }
    await page.reload();
    await page.clock.runFor(50);
    assert.deepEqual(await saved(page), { best: { 1: 3, 2: 3, 3: 3 }, mute: true });
  });
});

test("Screw Jam: touch respects covered screws, failure, tool rescue, simulated refill and visibility pause", { timeout: 30000 }, async () => {
  await visit(async (page) => {
    await tap(page, 195, 491);
    const level = S.generate(7), run = S.create(level);
    const covered = level.boards.flatMap((b, i) => b.pins.map((_, j) => [i, j]))
      .find(([b, i]) => !S.exposed(level, run.masks, run.broken, b, i));
    assert.ok(covered);
    await pull(page, level, covered[0] * 3 + covered[1], 30);
    assert.match(await page.locator("#announcement").textContent(), /挡住/);
    for (const move of [12, 14, 9, 11, 6]) {
      assert.ok(S.remove(run, Math.floor(move / 3), move % 3));
      await pull(page, level, move);
    }
    assert.equal(await state(page), "lost");
    await tap(page, 124, 366);
    assert.equal(await state(page), "workshop");
    await tap(page, 78, 686);
    assert.equal(await state(page), "ad");
    await tap(page, 195, 421);
    assert.equal(await state(page), "workshop");
    await tap(page, 313, 686);
    assert.match(await page.locator("#announcement").textContent(), /回收袋/);
    await tap(page, 197, 686);
    const b = run.masks.findLastIndex(Boolean);
    const top = S.poseOf(level.boards[b], run.masks[b]);
    await tap(page, top.x, top.y);
    assert.match(await page.locator("#announcement").textContent(), /板已拆掉/);
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.runFor(1000);
    assert.equal(await state(page), "pause");
    await page.evaluate(() => { delete document.hidden; });
    await tap(page, 195, 329);
    await page.clock.runFor(1000);
    assert.equal(await state(page), "workshop");
    await tap(page, 285, 59);
    await tap(page, 195, 493);
    assert.equal(new URL(page.url()).pathname.endsWith("/screw-jam/index.html"), false);
  }, { best: { 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 3 }, mute: true });
});

test("Screw Jam: quick taps queue behind the drop animation and advance the same order", { timeout: 30000 }, async () => {
  await visit(async (page) => {
    await tap(page, 195, 492);
    const level = S.generate(1), route = S.solve(level);
    const announcement = page.locator("#announcement");
    for (let i = 0; i < route.length; i += 3) {
      for (const move of route.slice(i, i + 3)) await pull(page, level, move, 0);
      assert.match(await announcement.textContent(), /已排队/);
      if (i === 0) {
        await page.clock.runFor(300);
        assert.equal(await state(page), "workshop");
        await shot(page, "queued");
      }
      await page.clock.runFor(3000);
    }
    assert.equal(await state(page), "won");
    assert.equal((await saved(page)).best[1], 3);
  });
});
