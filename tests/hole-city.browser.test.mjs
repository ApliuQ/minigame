import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test, before, after } from "node:test";
import { chromium } from "playwright";
import S from "../games/hole-city/core.js";
import { watchCanvasText } from "./fixtures/canvas-text.mjs";

const url = new URL("../games/hole-city/index.html",import.meta.url).href;
const screenshots = process.env.HOLE_CITY_SCREENSHOTS;
const key = "pocket-arcade:hole-city:v1";
let browser;
before(async () => { browser = await chromium.launch({ executablePath:process.env.CHROMIUM_PATH || undefined }); });
after(async () => { await browser?.close(); });
async function visit(play) {
  const page = await browser.newPage({ viewport:{ width:390,height:844 },deviceScaleFactor:2,isMobile:true,hasTouch:true });
  const errors = [];
  page.on("pageerror",(error) => errors.push(error.message));
  page.on("console",(message) => { if (message.type() === "error") errors.push(message.text()); });
  try {
    const date = new Date(2026,11,5,12);
    await page.clock.install({ time:date });
    await page.clock.pauseAt(new Date(date.getTime() + 1000));
    const source = await readFile(new URL("core.js",url),"utf8");
    await page.route("**/core.js",(route) => route.fulfill({ contentType:"application/javascript",body:`${source}
      const create = HoleSim.create;
      HoleSim.create = (...args) => (globalThis.played = create(...args));` }));
    await page.goto(url);
    await page.clock.runFor(55);
    await play(page);
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}
async function point(page,x,y) {
  const box = await page.locator("canvas").boundingBox();
  assert.ok(box);
  return { x:box.x + x * box.width / S.W,y:box.y + y * box.height / S.H };
}
async function tap(page,x,y) {
  const p = await point(page,x,y);
  await page.touchscreen.tap(p.x,p.y);
  await page.clock.runFor(36);
}
function state(page) { return page.locator("canvas").getAttribute("data-screen"); }
function saved(page) { return page.evaluate((key) => JSON.parse(localStorage.getItem(key)),key); }
async function shot(page,name) {
  if (screenshots) await page.screenshot({ clip:await page.locator("canvas").boundingBox(),path:join(screenshots,`hole-city-${name}.png`) });
}
async function dragStart(page) {
  const cdp = await page.context().newCDPSession(page), base = await point(page,192,621), offset = await point(page,233,662);
  await cdp.send("Input.dispatchTouchEvent",{ type:"touchStart",touchPoints:[base] });
  return { cdp,base,d:offset.x - base.x };
}
async function steer(drag,dx,dy) {
  const { cdp,base,d } = drag;
  await cdp.send("Input.dispatchTouchEvent",{ type:"touchMove",touchPoints:[{ x:base.x + d * dx,y:base.y + d * dy }] });
}
async function dragEnd({ cdp }) {
  await cdp.send("Input.dispatchTouchEvent",{ type:"touchEnd",touchPoints:[] });
  await cdp.detach();
}
function target(page) {
  return page.evaluate(() => {
    const run = globalThis.played;
    let best, score = Infinity;
    for (const o of run.objects) {
      if (o.state !== "up" || !HoleSim.edible(run.player,o)) continue;
      const d = Math.hypot(o.x - run.player.x,o.y - run.player.y);
      const cost = d * (run.theme.goal.includes(o.kind) ? 0.68 : 1.25);
      if (cost < score) { score = cost; best = { dx:o.x - run.player.x,dy:o.y - run.player.y }; }
    }
    if (!best) return [0,0,run.collected,run.status];
    const n = Math.hypot(best.dx,best.dy) || 1;
    return [best.dx / n,best.dy / n,run.collected,run.status];
  });
}

test("Hole City: touch steering clears a classic objective, grows the hole and buys a persistent skin", { timeout:85000 }, async () => {
  await visit(async (page) => {
    await tap(page,343,43);
    await tap(page,100,554);
    assert.equal(await state(page),"maps");
    await tap(page,111,258);
    assert.equal(await state(page),"city");
    const drag = await dragStart(page);
    let photographed = false;
    for (let i = 0; i < 650; i++) {
      const [dx,dy,count,status] = await target(page);
      if (status !== "live") break;
      await steer(drag,dx,dy);
      if (!photographed && count >= 12) { photographed = true; await shot(page,"classic"); }
      await page.clock.runFor(160);
    }
    await dragEnd(drag);
    assert.ok(photographed);
    assert.equal(await state(page),"result");
    const cleared = await saved(page);
    assert.deepEqual(cleared.cleared,[0]);
    assert.ok(cleared.coins >= 21 && cleared.best > 100);
    await shot(page,"clear");
    await tap(page,195,591);
    await tap(page,276,557);
    assert.equal(await state(page),"shop");
    await tap(page,195,333);
    assert.equal((await saved(page)).skin,"peach");
    assert.equal((await saved(page)).coins,cleared.coins - 18);
    await page.reload();
    await page.clock.runFor(55);
    assert.equal(await state(page),"home");
    assert.equal((await saved(page)).skin,"peach");
  });
});

test("Hole City: plays a full 120-second battle with four opponents, visibility pause and ranked result", { timeout:100000 }, async () => {
  await visit(async (page) => {
    await tap(page,344,43);
    await tap(page,195,471);
    assert.equal(await state(page),"city");
    const drag = await dragStart(page);
    await steer(drag,1,0);
    await page.clock.runFor(850);
    await dragEnd(drag);
    await page.evaluate(() => {
      Object.defineProperty(document,"hidden",{ value:true,configurable:true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.runFor(50);
    assert.equal(await state(page),"pause");
    const time = () => page.evaluate(() => globalThis.played.time);
    const atPause = await time();
    await page.clock.runFor(3000);
    assert.equal(await time(),atPause);
    await page.evaluate(() => { delete document.hidden; });
    await tap(page,195,393);
    for (let i = 0; i < 13 && await state(page) === "city"; i++) await page.clock.runFor(10000);
    assert.equal(await state(page),"result");
    const stats = await page.evaluate(() => {
      const run = globalThis.played;
      return { time:run.time,status:run.status,names:HoleSim.ranking(run).map((h) => h.name),eaten:run.player.eaten };
    });
    assert.ok(Math.abs(stats.time - 120) < 1e-6);
    assert.equal(stats.status,"rank");
    assert.equal(new Set(stats.names).size,5);
    assert.ok(stats.eaten > 0);
    await shot(page,"ranking");
  });
});

test("Hole City: held drag stays horizontal after resize; short-screen controls and spectator HUD work", async () => {
  await visit(async (page) => {
    const labels = await watchCanvasText(page);
    await tap(page,195,471);
    assert.ok(Object.keys(await labels.read()).some((s) => s.startsWith("开局护盾")));
    await shot(page,"arena-shield");
    const drag = await dragStart(page);
    await steer(drag,1,0);
    await page.clock.runFor(170);
    await page.setViewportSize({ width:360,height:640 });
    await page.clock.runFor(80);
    await steer(drag,1 + 8 / drag.d,0);
    await page.clock.runFor(160);
    const velocity = await page.evaluate(() => ({ x:played.player.vx,y:played.player.vy }));
    assert.ok(velocity.x > 15 && Math.abs(velocity.y) < 2,JSON.stringify(velocity));
    await dragEnd(drag);
    const edge = async (x,y,dy) => {
      const p = await point(page,x,y);
      await page.touchscreen.tap(p.x,p.y+dy);
      await page.clock.runFor(45);
    };
    await edge(344,60,-21);
    assert.equal((await saved(page)).mute,true);
    await edge(292,60,-21);
    assert.equal(await state(page),"pause");
    await tap(page,195,393);
    await page.evaluate(() => {
      const { player,players } = played;
      Object.assign(players[1],{ x:player.x+100,y:player.y,r:40 });
      played.time=HoleSim.SHIELD_TIME;
    });
    await page.clock.runFor(45);
    assert.ok("大洞在附近 · 趁现在多吃小物件" in await labels.read());
    await shot(page,"arena-warning");
    await labels.clear();
    await page.evaluate(() => { played.player.state="gone"; });
    await page.clock.runFor(4500);
    assert.ok("观战中 · 镜头跟随领先者，等待结算" in await labels.read());
    assert.ok(!("单指拖动 · 比洞口小的都能吃" in await labels.read()));
    await shot(page,"arena-spectator");
    await edge(227,60,-21);
    assert.match(await page.locator("#announcement").textContent(),/观战 2 倍速/);
    const time=()=>page.evaluate(()=>played.time);
    const before=await time();
    await page.clock.runFor(1000);
    assert.ok(Math.abs(await time()-before-2)<.07);
    await tap(page,292,60);
    assert.equal(await state(page),"pause");
    const paused=await time();
    await page.clock.runFor(1000);
    assert.equal(await time(),paused);
  });
});

test("Hole City: the night-market card is brighter and only edible offscreen goals get arrows", { timeout:15000 }, async () => {
  await visit(async (page) => {
    await tap(page,343,43);
    await tap(page,100,554);
    assert.equal(await state(page),"maps");
    const card = await page.evaluate(() => {
      const canvas = document.querySelector("canvas"), c = canvas.getContext("2d");
      return [...c.getImageData(Math.round(338*canvas.width/390),Math.round(351*canvas.height/820),1,1).data];
    });
    assert.deepEqual(card,[212,213,235,255]);
    await shot(page,"night-market-card");
    await tap(page,272,332);
    assert.equal(await state(page),"city");
    await page.evaluate(() => {
      const fill = CanvasRenderingContext2D.prototype.fill;
      window.arrowAngles = [];
      CanvasRenderingContext2D.prototype.fill = function (...args) {
        if (this.canvas === document.querySelector("canvas") && this.fillStyle === "#fff0a7" && this.lineWidth === 2) {
          const { a,b } = this.getTransform();
          arrowAngles.push(Math.atan2(b,a));
        }
        return fill.apply(this,args);
      };
      const r = played, template = r.objects.find((o) => r.theme.goal.includes(o.kind));
      const item = (dx,dy,radius,kind = template.kind) => ({
        ...template,x:r.player.x+dx,y:r.player.y+dy,r:radius,kind,state:"up",vx:0,vy:0,
      });
      r.objects = [item(400,0,6),item(-420,0,6),item(0,440,2*r.player.r),item(0,-440,6,"crate"),item(80,60,6)];
    });
    const angles = async (left) => {
      await page.evaluate((n) => { played.collected = played.goal-n; arrowAngles.length = 0; },left);
      await page.clock.runFor(48);
      return page.evaluate(() => [...new Set(arrowAngles.map((a) => (Math.round(a*180/Math.PI)+360)%360))]);
    };
    assert.deepEqual(await angles(4),[]);
    assert.deepEqual(await angles(3),[0,180]);
    await shot(page,"night-market-arrows");
    assert.deepEqual(await angles(1),[0]);
  });
});

test("Hole City: touch steers through the canal and orchard, then retries a timed-out orchard", { timeout:110000 }, async () => {
  await visit(async (page) => {
    await tap(page,343,43);
    for (const index of [5,9]) {
      await tap(page,100,554);
      await tap(page,115+(index%2)*157,259+Math.floor(index/2)*73);
      assert.equal(await state(page),"city");
      const drag = await dragStart(page);
      let captured = false;
      for (let i=0; i<300; i++) {
        const [dx,dy,count,status] = await target(page);
        if (status !== "live") break;
        await steer(drag,dx,dy);
        if (!captured && index === 9 && count >= 6) { await shot(page,"orchard"); captured = true; }
        await page.clock.runFor(200);
      }
      await dragEnd(drag);
      assert.equal(await state(page),"result");
      assert.ok((await saved(page)).cleared.includes(index));
      if (index !== 9) await tap(page,195,591);
    }
    await tap(page,195,530);
    assert.equal(await state(page),"city");
    for (let i=0;i<11 && await state(page) === "city";i++) await page.clock.runFor(10000);
    assert.equal(await state(page),"result");
    assert.equal(await page.evaluate(() => played.status),"lost");
    await shot(page,"orchard-timeout");
    await tap(page,195,530);
    assert.equal(await state(page),"city");
    assert.equal(await page.evaluate(() => played.index),9);
  });
});
