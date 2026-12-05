import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import S from "../games/veggie-defense/core.js";
import { director } from "./fixtures/veggie-balance.mjs";

const url = new URL("../games/veggie-defense/index.html",import.meta.url).href;
const key = "pocket-arcade:veggie-defense:v1";
const screenshots = process.env.VEGGIE_DEFENSE_SCREENSHOTS;
let browser;
before(async () => { browser = await chromium.launch({ executablePath:process.env.CHROMIUM_PATH || undefined }); });
after(async () => { await browser?.close(); });
const canvas = (p) => p.locator("canvas");
const screen = (p) => canvas(p).getAttribute("data-screen");
const snapshot = (p) => p.evaluate(() => globalThis.played);
async function tap(page,x,y) {
  const box = await canvas(page).boundingBox();
  await page.touchscreen.tap(box.x+x*box.width/S.W,box.y+y*box.height/S.H);
  await page.clock.runFor(36);
}
async function shot(page,name) {
  if (screenshots) await page.screenshot({ clip:await canvas(page).boundingBox(),path:join(screenshots,`veggie-defense-${name}.png`) });
}
async function play(fn) {
  const page = await browser.newPage({ viewport:{ width:390,height:844 },deviceScaleFactor:2,isMobile:true,hasTouch:true });
  const errors = [];
  page.on("pageerror",(e) => errors.push(e.message));
  page.on("console",(m) => { if (m.type() === "error") errors.push(m.text()); });
  try {
    const t = Date.UTC(2026,11,5,12);
    await page.clock.install({ time:t });
    await page.clock.pauseAt(t+1000);
    const raw = await readFile(new URL("core.js",url),"utf8");
    await page.route("**/core.js",(route) => route.fulfill({ contentType:"application/javascript",body:`${raw}
      const create = Veggie.create;
      Veggie.create = (...args) => globalThis.played = create(...args);` }));
    await page.goto(url);
    await page.clock.runFor(85);
    await fn(page);
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}

test("Veggie Defense: real touch previews, builds, casts and earns three stars; progress survives reload", { timeout:85000 }, async () => {
  await play(async (page) => {
    await tap(page,346,44);
    await tap(page,195,482);
    assert.equal(await screen(page),"field");
    await tap(page,319,703);
    assert.equal(await screen(page),"preview");
    await tap(page,195,551);
    assert.equal(await screen(page),"field");
    const level = S.generate(1), actions = director(level), ids = Object.keys(S.TOWERS);
    let selected = -1, built = 0, upgraded = 0, frost = 0, meteor = 0, early = false;
    async function execute({ action,i,type,x,y }) {
      if (action === "build" || action === "upgrade") {
        if (selected !== i) { await tap(page,level.pads[i].x,level.pads[i].y); selected = i; }
        if (action === "build") {
          if (!built) await shot(page,"build");
          await tap(page,51+ids.indexOf(type)*71,706);
          built++;
        } else { await tap(page,230,705); upgraded++; }
      } else if (action === "frost") {
        await tap(page,64,768); frost++;
      } else {
        await tap(page,160,770); selected = -1;
        await tap(page,x,y); meteor++;
        if (meteor === 1) await shot(page,"battle");
      }
    }
    for (const a of actions(await snapshot(page))) await execute(a);
    await tap(page,300,769);
    await tap(page,252,56);
    for (let i = 0;i < 75 && await screen(page) === "field";i++) {
      const run = await snapshot(page);
      if (!early && run.wave === 1 && run.nextAt !== null) {
        await tap(page,300,768);
        assert.match(await page.locator("#announcement").textContent(),/提前出波/);
        early = true;
      }
      for (const a of actions(await snapshot(page))) await execute(a);
      if (!frost && i > 12 && (await snapshot(page)).pests.length) await execute({ action:"frost" });
      await page.clock.runFor(780);
    }
    assert.equal(await screen(page),"result");
    assert.ok(built >= 2 && upgraded > 0 && early && frost > 0 && meteor > 0);
    const stats = await snapshot(page);
    assert.ok(stats.cooldown.frost > 0 && stats.cooldown.meteor > 0 && stats.time > 30);
    assert.equal(S.stars(stats),3);
    await shot(page,"result");
    await page.reload();
    await page.clock.runFor(80);
    assert.equal(await screen(page),"home");
    const data = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)),key);
    assert.equal(data.stars[1],3);
  });
});

test("Veggie Defense: background pauses a started wave and pause menu returns to lobby", { timeout:25000 }, async () => {
  await play(async (page) => {
    await tap(page,195,482);
    await tap(page,298,769);
    await page.clock.runFor(450);
    await page.evaluate(() => {
      Object.defineProperty(document,"hidden",{ value:true,configurable:true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.runFor(80);
    assert.equal(await screen(page),"pause");
    const at = (await snapshot(page)).time;
    await page.clock.fastForward(65000);
    assert.equal((await snapshot(page)).time,at);
    await page.evaluate(() => { delete document.hidden; });
    await tap(page,195,510);
    await page.waitForURL(new URL("../../index.html",url).href);
  });
});
