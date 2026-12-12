import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import S from "../games/tea-shop/core.js";
import { watchCanvasText } from "./fixtures/canvas-text.mjs";

const url = new URL("../games/tea-shop/index.html",import.meta.url).href;
const key = "pocket-arcade:tea-shop:v1";
const screenshots = process.env.TEA_SHOP_SCREENSHOTS;
const stationY = (station) => 486.5+station*55;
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
async function deliver(page,customer = 0) {
  const a = await point(page,80,420), b = await point(page,74+121*customer,232), cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent",{ type:"touchStart",touchPoints:[a] });
  for (const f of [.55,1]) await cdp.send("Input.dispatchTouchEvent",{ type:"touchMove",
    touchPoints:[{ x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f }] });
  await cdp.send("Input.dispatchTouchEvent",{ type:"touchEnd",touchPoints:[] });
  await cdp.detach(); await page.clock.runFor(95);
}
async function visit(play,observe = false) {
  const page = await browser.newPage({ viewport:{ width:390,height:844 },deviceScaleFactor:2,isMobile:true,hasTouch:true });
  const errors = [];
  page.on("pageerror",(e) => errors.push(e.message));
  page.on("console",(m) => { if (m.type() === "error") errors.push(m.text()); });
  try {
    const time = Date.UTC(2026,11,5,12);
    await page.clock.install({ time });
    await page.clock.pauseAt(time+1000);
    if (observe) {
      const source = await readFile(new URL("core.js",url),"utf8");
      await page.route("**/core.js",(route) => route.fulfill({ contentType:"application/javascript",body:`${source}
        const create = Tea.create;
        Tea.create = (...args) => globalThis.played = create(...args);` }));
    }
    await page.goto(url); await page.clock.runFor(80);
    await play(page);
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}

test("Tea Shop: only the wait after the last customer can be accelerated", async () => {
  await visit(async (page) => {
    const labels = await watchCanvasText(page);
    await tap(page,196,482);
    assert.ok(!("1×" in await labels.read()));
    await page.evaluate(() => {
      played.next = played.level.jobs.length;
      played.customers.fill(null);
      played.time = Tea.LENGTH - 3;
    });
    await page.clock.runFor(45);
    assert.ok("1×" in await labels.read());
    await tap(page,236,62);
    await page.clock.runFor(1600);
    assert.equal(await state(page),"result");
  },true);
});

test("Tea Shop: stale mute writes preserve income, stars and the next day", async () => {
  const context = await browser.newContext({ viewport:{ width:375,height:667 },isMobile:true,hasTouch:true });
  const origin = "http://tea-shop.test";
  try {
    const raw = await readFile(new URL("core.js",url),"utf8");
    await context.route(`${origin}/**`,async (route) => {
      const path = new URL(route.request().url()).pathname;
      const body = path === "/games/tea-shop/core.js" ? `${raw}
        const create = Tea.create;
        Tea.create = (...args) => globalThis.played = create(...args);` : await readFile(new URL(`..${path}`,import.meta.url));
      const contentType = path.endsWith(".html") ? "text/html" : path.endsWith(".css") ? "text/css" :
        path.endsWith(".svg") ? "image/svg+xml" : "application/javascript";
      await route.fulfill({ body,contentType });
    });
    const a = await context.newPage(), b = await context.newPage();
    for (const page of [a,b]) {
      await page.clock.install();
      await page.goto(`${origin}/games/tea-shop/index.html`);
      await page.clock.runFor(85);
    }
    await b.evaluate(() => window.addEventListener("storage",(e) => e.stopImmediatePropagation(),true));
    await a.bringToFront();
    await tap(a,196,482);
    await a.evaluate(() => {
      Object.assign(played,{ status:"closed",earned:48,served:played.level.targets[0] });
    });
    await a.clock.runFor(80);
    assert.equal(await state(a),"result");
    await b.bringToFront();
    await tap(b,347,42);
    const { coins,stars,mute } = await profile(b);
    assert.deepEqual({ coins,stars,mute },{ coins:48,stars:{ 1:1 },mute:true });
    await a.bringToFront();
    await a.reload();
    await a.clock.runFor(85);
    await tap(a,196,482);
    assert.equal(await a.evaluate(() => played.level.day),2);
  } finally { await context.close(); }
});

test("Tea Shop: recipe edges and confirmation before discarding a day's income", async () => {
  await visit(async (page) => {
    const labels = await watchCanvasText(page);
    await tap(page,196,482);
    for (const [width,height] of [[375,667],[360,780],[390,844]]) {
      await page.setViewportSize({ width,height });
      await page.clock.runFor(80);
      const cup = await point(page,125,stationY(0));
      await page.touchscreen.tap(cup.x,cup.y-21);
      await page.clock.runFor(35);
      assert.equal(await page.evaluate(() => played.counter[0]?.job?.value),"short");
      const tea = await point(page,125,stationY(1));
      await page.clock.runFor(370);
      await page.touchscreen.tap(tea.x,tea.y+21);
      await page.clock.runFor(35);
      assert.equal(await page.evaluate(() => played.counter[0]?.job?.value),"black");
      await page.evaluate(() => { played.counter[0] = null; });
    }
    await page.evaluate(() => { played.earned = 12; });
    await tap(page,297,62);
    await tap(page,195,470);
    assert.equal(await state(page),"abandon");
    assert.ok("已赚 12 金币将不计入" in await labels.read());
    await shot(page,"confirm-abandon");
    await tap(page,195,394);
    assert.equal(await state(page),"pause");
    await tap(page,195,359);
    assert.equal(await state(page),"shop");
    assert.equal(await page.evaluate(() => played.earned),12);
    await tap(page,297,62);
    await tap(page,195,470);
    await tap(page,195,461);
    assert.equal(await state(page),"home");
    assert.equal((await profile(page))?.coins ?? 0,0);
  },true);
});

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
        await tap(page,125+i*66,stationY(station));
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

test("Tea Shop: late menu, empty-seat recovery, upgrades, failure and a mid-game shift", { timeout:100000 }, async () => {
  await visit(async (page) => {
    await page.evaluate((k) => localStorage.setItem(k,JSON.stringify({
      mute:true,coins:1500,stars:Object.fromEntries(Array.from({ length:29 },(_,i) => [i+1,1])),
    })),key);
    await page.reload(); await page.clock.runFor(90);
    await tap(page,273,550);
    assert.equal(await state(page),"gear");
    for (let i=0;i<S.GEAR.length;i++) await tap(page,197,258+i*70);
    assert.deepEqual((await profile(page)).gear,{ speed:1,capacity:1,decor:1,clerk:1,auto:1 });
    await shot(page,"upgrades");
    await tap(page,195,650);
    await tap(page,122,553);
    assert.equal(await state(page),"days");
    await tap(page,73,448);
    await tap(page,271,448);
    await tap(page,317,369);
    assert.equal(await state(page),"shop");
    const dessert = S.choices(30,5)[1][0];
    assert.equal(dessert,"cake");
    await tap(page,191,stationY(5));
    await page.clock.runFor(1900);
    await deliver(page,1);
    assert.match(await page.locator("#announcement").textContent(),/成品已放回出餐台/);
    await shot(page,"late-counter");
    await tap(page,327,778);
    assert.match(await page.locator("#announcement").textContent(),/清理/);
    for (let i=0;i<9;i++) await page.clock.runFor(10000);
    assert.equal(await state(page),"result");
    assert.equal((await profile(page)).stars[30],undefined);
    await shot(page,"late-failed");
    await tap(page,195,493);
    assert.equal(await state(page),"shop");
    await tap(page,298,60);
    await tap(page,195,470);
    await tap(page,122,552);
    await tap(page,116,448);
    await tap(page,135,295);
    assert.equal(await page.evaluate(() => played.level.day),12);
    const seen = new Set(), waits = [340,1120,580,550,1280,1530];
    while (await state(page) === "shop") {
      const run = await page.evaluate(() => played);
      const guest = run.customers.find(Boolean), order = guest?.orders[0];
      if (!order || run.time >= 85) { await page.clock.runFor(600); continue; }
      seen.add(guest.type);
      const stations = order.kind === "dessert" ? [5] : [0,1,2,3];
      for (const [j,s] of stations.entries()) {
        const i = S.choices(12,s).findIndex(([id]) => id === order.values[j]);
        await tap(page,125+i*66,stationY(s));
        await page.clock.runFor(waits[s]);
      }
      await page.clock.runFor(950);
    }
    assert.ok((await profile(page)).stars[12] >= 2);
    assert.ok(seen.has("vip") || seen.has("double"));
  },true);
});

test("Tea Shop: the service HUD uses this day's thresholds and highlights the next star", { timeout:15000 }, async () => {
  await visit(async (page) => {
    await page.evaluate((k) => localStorage.setItem(k,JSON.stringify({ mute:true,stars:{ 1:1,2:1 } })),key);
    await page.reload(); await page.clock.runFor(80);
    const labels = await watchCanvasText(page);
    await tap(page,196,482);
    const read = async (served) => {
      await labels.clear();
      await page.evaluate((n) => { played.served = n; },served);
      await page.clock.runFor(40);
      return labels.read();
    };
    const next = await read(4);
    assert.ok("已出餐 4 份" in next);
    assert.ok("★1 4 份" in next && "☆2 7 份" in next && "☆3 8 份" in next);
    assert.notEqual(next["☆2 7 份"],next["☆3 8 份"]);
    await shot(page,"star-progress");
    const done = await read(9);
    assert.ok("已出餐 9 份" in done);
    assert.ok(!Object.keys(done).some((label) => label.startsWith("出餐 9 /")));
    assert.equal(done["★2 7 份"],done["★3 8 份"]);
    assert.ok("★3 8 份" in done);
  },true);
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
