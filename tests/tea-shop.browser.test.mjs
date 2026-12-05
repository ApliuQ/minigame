import assert from "node:assert/strict";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import S from "../games/tea-shop/core.js";

const url = new URL("../games/tea-shop/index.html",import.meta.url).href;
const key = "pocket-arcade:tea-shop:v1";
const screenshots = process.env.TEA_SHOP_SCREENSHOTS;
let browser;
before(async () => { browser = await chromium.launch({ executablePath:process.env.CHROMIUM_PATH || undefined }); });
after(async () => { await browser?.close(); });
const canvas = (page) => page.locator("canvas");
const state = (page) => canvas(page).getAttribute("data-screen");
const profile = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)),key);
async function point(page,x,y) {
  const r = await canvas(page).boundingBox();
  return { x:r.x + x*r.width/390,y:r.y + y*r.height/820 };
}
async function tap(page,x,y) {
  const p = await point(page,x,y);
  await page.touchscreen.tap(p.x,p.y);
  await page.clock.runFor(35);
}
async function shot(page,name) {
  if (screenshots) await page.screenshot({ clip:await canvas(page).boundingBox(),path:join(screenshots,`tea-shop-${name}.png`) });
}
async function deliver(page) {
  const a = await point(page,80,420), b = await point(page,74,232), cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent",{ type:"touchStart",touchPoints:[a] });
  for (const f of [.55,1]) await cdp.send("Input.dispatchTouchEvent",{ type:"touchMove",
    touchPoints:[{ x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f }] });
  await cdp.send("Input.dispatchTouchEvent",{ type:"touchEnd",touchPoints:[] });
  await cdp.detach(); await page.clock.runFor(95);
}
async function visit(play) {
  const page = await browser.newPage({ viewport:{ width:390,height:844 },deviceScaleFactor:2,isMobile:true,hasTouch:true });
  const errors = [];
  page.on("pageerror",(e) => errors.push(e.message));
  page.on("console",(m) => { if (m.type() === "error") errors.push(m.text()); });
  try {
    const time = Date.UTC(2026,11,5,12);
    await page.clock.install({ time });
    await page.clock.pauseAt(time+1000);
    await page.goto(url); await page.clock.runFor(80);
    await play(page);
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}

test("Tea Shop: real touch cooks and serves all day, then buys equipment and persists stars", { timeout:100000 }, async () => {
  await visit(async (page) => {
    await tap(page,347,42);
    await tap(page,196,482);
    assert.equal(await state(page),"shop");
    const waits = [370,1320,690,650,770];
    let elapsed = 35;
    let paid = 0;
    const orders = S.generate(1).jobs;
    for (const job of orders) {
      const delta = Math.max(0,Math.ceil(job.at*1000+70-elapsed));
      await page.clock.runFor(delta);
      elapsed += delta;
      const order = job.orders[0];
      for (const [station,value] of order.values.entries()) {
        const i = S.choices(1,station).findIndex((o) => o[0] === value);
        await tap(page,125+i*66,511+station*43);
        if (paid === 0 && station === 1) await shot(page,"counter");
        await page.clock.runFor(waits[station]);
        elapsed += 35+waits[station];
      }
      await deliver(page); elapsed += 95;
      if (elapsed >= 90000) break;
      assert.match(await page.locator("#announcement").textContent(),/出餐 \+\d+ 金币/,`order at ${job.at}s`);
      paid++;
      if (paid === 1) await shot(page,"service");
    }
    await page.clock.runFor(Math.max(300,91000-elapsed));
    assert.equal(await state(page),"result");
    const saved = await profile(page);
    assert.equal(saved.stars[1],3);
    assert.ok(saved.coins >= 50);
    await shot(page,"result");
    await tap(page,194,557);
    assert.equal(await state(page),"gear");
    await tap(page,196,257);
    assert.equal((await profile(page)).gear.speed,1);
    assert.equal((await profile(page)).coins,saved.coins-21);
    await page.reload(); await page.clock.runFor(75);
    assert.equal(await state(page),"home");
    assert.equal((await profile(page)).gear.speed,1);
    assert.equal((await profile(page)).stars[1],3);
  });
});

test("Tea Shop: visibility pauses service and returns to the lobby", { timeout:35000 }, async () => {
  await visit(async (page) => {
    await tap(page,118,554);
    assert.equal(await state(page),"days");
    await tap(page,72,297);
    assert.equal(await state(page),"shop");
    await page.evaluate(() => {
      Object.defineProperty(document,"hidden",{ value:true,configurable:true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.runFor(100);
    assert.equal(await state(page),"pause");
    await page.clock.fastForward(95000);
    assert.equal(await state(page),"pause");
    await page.evaluate(() => { delete document.hidden; });
    await tap(page,195,359);
    assert.equal(await state(page),"shop");
    await tap(page,295,61);
    await tap(page,195,522);
    await page.waitForURL(new URL("../../index.html",url).href);
  });
});
