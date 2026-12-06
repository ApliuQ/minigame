import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import S from "../games/veggie-defense/core.js";
import { director } from "./fixtures/veggie-balance.mjs";
import { watchCanvasText } from "./fixtures/canvas-text.mjs";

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

test("Veggie Defense: a stale tab can mute without erasing a completed garden", async () => {
  const context = await browser.newContext({ viewport:{ width:375,height:667 },isMobile:true,hasTouch:true });
  const origin = "http://veggie.test";
  try {
    await context.route(`${origin}/**`,async (route) => {
      const path = new URL(route.request().url()).pathname;
      const body = await readFile(new URL(`..${path}`,import.meta.url),path.endsWith(".svg") ? undefined : "utf8");
      const contentType = path.endsWith(".html") ? "text/html" : path.endsWith(".css") ? "text/css" :
        path.endsWith(".svg") ? "image/svg+xml" : "application/javascript";
      await route.fulfill({ contentType,body:path === "/games/veggie-defense/core.js" ? `${body}
        const create = Veggie.create;
        Veggie.create = (...args) => globalThis.played = create(...args);` : body });
    });
    const a = await context.newPage(), b = await context.newPage();
    const entry = `${origin}/games/veggie-defense/index.html`;
    for (const page of [a,b]) {
      await page.clock.install();
      await page.goto(entry);
      await page.clock.runFor(85);
    }
    await b.evaluate(() => window.addEventListener("storage",(e) => e.stopImmediatePropagation(),true));
    await a.bringToFront();
    await tap(a,195,482);
    assert.equal(await screen(a),"field");
    await a.evaluate(() => { played.state = "won"; });
    await tap(a,250,55);
    assert.equal(await screen(a),"result");
    await b.bringToFront();
    await tap(b,346,44);
    assert.deepEqual(await b.evaluate((k) => JSON.parse(localStorage.getItem(k)),key),{ stars:{ 1:3 },mute:true });
    await a.bringToFront();
    await a.reload();
    await a.clock.runFor(85);
    await tap(a,195,482);
    assert.equal((await snapshot(a)).level.n,2);
  } finally { await context.close(); }
});

test("Veggie Defense: build roles, 44 px control edges, and mute during building", async () => {
  await play(async (page) => {
    const labels = await watchCanvasText(page);
    await tap(page,195,482);
    await labels.clear();
    await page.clock.runFor(3500);
    assert.ok("点空地选择蔬菜塔，准备好后出波" in await labels.read());
    assert.ok(!("点空白处收起建造面板" in await labels.read()));
    const [pad] = (await snapshot(page)).level.pads;
    await tap(page,pad.x,pad.y);
    const opened = await labels.read();
    for (const desc of Object.values(S.TOWERS).map((t) => t.desc)) {
      for (const label of desc.split(" · ")) assert.ok(label in opened,label);
    }
    assert.ok("点空白处收起建造面板" in opened);
    await shot(page,"build-roles");
    await page.evaluate(() => {
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (destination,...args) {
        if (destination instanceof AudioDestinationNode) window.buildBus = this;
        return connect.call(this,destination,...args);
      };
      const disconnect = AudioNode.prototype.disconnect;
      AudioNode.prototype.disconnect = function (...args) {
        if (this === window.buildBus) window.buildBusDisconnected = true;
        return disconnect.apply(this,args);
      };
    });
    await tap(page,51,705);
    assert.ok(await page.evaluate(() => Boolean(window.buildBus)));
    await tap(page,346,57);
    assert.ok(await page.evaluate(() => window.buildBusDisconnected));
    const edge = async (x,y,offset = -21) => {
      const box = await canvas(page).boundingBox();
      await page.touchscreen.tap(box.x+x*box.width/S.W,box.y+y*box.height/S.H+offset);
      await page.clock.runFor(36);
    };
    for (const [width,height] of [[375,667],[360,780],[390,844]]) {
      await page.setViewportSize({ width,height });
      await page.clock.runFor(85);
      await edge(288,57);
      assert.equal(await screen(page),"pause");
      await tap(page,195,366);
      assert.equal(await screen(page),"field");
      await edge(165,768.5,21);
      assert.ok("取消瞄准" in await labels.read());
      await labels.clear();
      await edge(165,768.5,21);
      assert.ok("天降陨石" in await labels.read());
      await tap(page,pad.x,pad.y);
      await page.evaluate(() => { played.cash = 300; });
      await edge(230.5,706);
      assert.equal((await snapshot(page)).towers[0].rank,2);
      await edge(325,706);
      assert.equal((await snapshot(page)).towers[0],null);
      await tap(page,51,705);
    }
  });
});

for (const n of [1,8]) test(`Veggie Defense: touch clears garden ${n} with three stars and persists progress`, { timeout:85000 }, async () => {
  await play(async (page) => {
    if (n > 1) {
      await page.evaluate(({ key,n }) => localStorage.setItem(key,JSON.stringify({ stars:{ [n-1]:3 } })),{ key,n });
      await page.reload(); await page.clock.runFor(75);
    }
    await tap(page,346,44);
    await tap(page,195,482);
    assert.equal(await screen(page),"field");
    await tap(page,319,703);
    assert.equal(await screen(page),"preview");
    await tap(page,195,551);
    assert.equal(await screen(page),"field");
    const level = S.generate(n), actions = director(level), ids = Object.keys(S.TOWERS);
    let selected = -1, built = 0, upgraded = 0, frost = 0, meteor = 0, early = false;
    async function execute({ action,i,type,x,y }) {
      if (action === "build" || action === "upgrade") {
        if (selected !== i) { await tap(page,level.pads[i].x,level.pads[i].y); selected = i; }
        if (action === "build") {
          if (!built && n === 1) await shot(page,"build");
          await tap(page,51+ids.indexOf(type)*71,706);
          built++;
        } else { await tap(page,230,705); upgraded++; }
      } else if (action === "frost") {
        await tap(page,64,768); frost++;
      } else {
        await tap(page,160,770); selected = -1;
        await tap(page,x,y); meteor++;
        if (meteor === 1 && n === 1) await shot(page,"battle");
      }
    }
    for (const a of actions(await snapshot(page))) await execute(a);
    await tap(page,300,769);
    await tap(page,252,56);
    for (let i = 0;i < 100 && await screen(page) === "field";i++) {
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
    if (n === 1) await shot(page,"result");
    await page.reload();
    await page.clock.runFor(80);
    assert.equal(await screen(page),"home");
    const data = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)),key);
    assert.equal(data.stars[n],3);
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

test("Veggie Defense: final garden touch placement, sell and retry after leaks", { timeout:65000 }, async () => {
  await play(async (page) => {
    await page.evaluate((k) => localStorage.setItem(k,JSON.stringify({ stars:{ 14:3 },mute:true })),key);
    await page.reload(); await page.clock.runFor(75);
    await tap(page,195,550);
    assert.equal(await screen(page),"levels");
    await tap(page,296,510);
    assert.equal(await screen(page),"field");
    const initial = await snapshot(page), { level } = initial;
    assert.equal(level.n,15);
    const [pad] = level.pads;
    await tap(page,pad.x+22,pad.y);
    await tap(page,51,707);
    assert.equal((await snapshot(page)).towers[0]?.type,"pea");
    await tap(page,324,706);
    assert.equal((await snapshot(page)).towers[0],null);
    await tap(page,195,150);
    await tap(page,318,702);
    assert.equal(await screen(page),"preview");
    await shot(page,"late-preview");
    await tap(page,195,551);
    const mixed = level.waves.findIndex((wave) => wave.some(({ type }) => type === "air") &&
      wave.some(({ type }) => type === "armor" || type === "boss"));
    assert.ok(mixed >= 0);
    const labels = await watchCanvasText(page);
    await page.evaluate((i) => { played.wave = i; },mixed);
    await tap(page,318,702);
    assert.equal(await screen(page),"preview");
    const warnings = await labels.read();
    assert.ok("有飞蛾：用豌豆、洋葱或蘑菇对空" in warnings);
    assert.ok("有重甲：蘑菇可贯穿并破甲" in warnings);
    await shot(page,"mixed-preview");
    await tap(page,195,551);
    await page.evaluate(() => { played.wave = 0; });
    await tap(page,300,770);
    await tap(page,253,56);
    await page.clock.runFor(2000);
    await tap(page,160,770);
    await tap(page,160,770);
    await shot(page,"late-field");
    for (let i=0;i<12 && await screen(page) === "field";i++) await page.clock.runFor(7000);
    assert.equal(await screen(page),"result");
    assert.equal((await snapshot(page)).state,"lost");
    await shot(page,"late-failed");
    await tap(page,195,477);
    assert.equal(await screen(page),"field");
    assert.equal((await snapshot(page)).level.n,15);
  });
});
