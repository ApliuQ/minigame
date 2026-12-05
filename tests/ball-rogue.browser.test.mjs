import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { chromium } from "playwright";

const url=new URL("../games/ball-rogue/index.html",import.meta.url).href;
const shots=process.env.BALL_ROGUE_SCREENSHOTS,key="pocket-arcade:ball-rogue:v1";

test("Ball Rogue: touch aim, live volleys, relic choice, recall, pause and local progress",{ timeout:60000 },async()=>{
  const browser=await chromium.launch({ executablePath:process.env.CHROMIUM_PATH||undefined });
  try {
    const page=await browser.newPage({ viewport:{ width:390,height:844 },deviceScaleFactor:2,isMobile:true,hasTouch:true });
    const errors=[];
    page.on("pageerror",(e)=>errors.push(e.message));
    page.on("console",(m)=>{ if (m.type()==="error") errors.push(m.text()); });
    const t=Date.UTC(2026,11,5,12);
    await page.clock.install({ time:t }); await page.clock.pauseAt(t+1000);
    const raw=await readFile(new URL("core.js",url),"utf8");
    await page.route("**/core.js",(route)=>route.fulfill({ contentType:"application/javascript",body:`${raw}
      { const create = Rogue.create; Rogue.create = (p) => globalThis.played = create(p,991); }` }));
    await page.goto(url); await page.clock.runFor(60);
    const canvas=page.locator("canvas"),area=await canvas.boundingBox();
    const point=(x,y)=>({ x:area.x+x*area.width/390,y:area.y+y*area.height/820 });
    const screen=()=>canvas.getAttribute("data-screen");
    const snap=()=>page.evaluate(()=>{ const { random,...r }=globalThis.played; return r; });
    const cdp=await page.context().newCDPSession(page);
    const touch=(type,x,y)=>cdp.send("Input.dispatchTouchEvent",{ type,touchPoints:type==="touchEnd" ? [] : [point(x,y)] });
    async function tap(x,y) { const p=point(x,y); await page.touchscreen.tap(p.x,p.y); await page.clock.runFor(45); }
    async function shot(name) { if (shots) await page.screenshot({ clip:area,path:join(shots,`ball-rogue-${name}.png`) }); }
    async function fire(x,dx=0,preview=false) {
      await touch("touchStart",x,674);
      if (preview) {
        await touch("touchMove",x+140,624); await page.clock.runFor(34); await shot("aim");
      }
      for (let i=1;i<=4;i++) await touch("touchMove",x+dx*i/4,674-45*i);
      await touch("touchEnd"); await page.clock.runFor(80);
      assert.equal((await snap()).phase,"fire");
    }
    await tap(195,527); assert.equal(await screen(),"field");
    await tap(250,69);
    assert.match(await page.locator("#announcement").textContent(),/2 倍速/);
    await tap(250,69);
    assert.match(await page.locator("#announcement").textContent(),/4 倍速/);
    await fire(195,0,true);
    await page.clock.runFor(190);
    assert.ok((await snap()).time>.65);
    await shot("volley");
    await page.evaluate(()=>{
      Object.defineProperty(document,"hidden",{ value:true,configurable:true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.runFor(30); assert.equal(await screen(),"pause");
    const paused=(await snap()).time; await page.clock.fastForward(25000);
    assert.equal((await snap()).time,paused);
    await page.evaluate(()=>{ delete document.hidden; });
    await tap(195,346);
    await page.clock.runFor(4800);
    assert.equal((await snap()).count,8);
    for (let turn=2;turn<=5;turn++) {
      const r=await snap(),target=r.rings.find((b)=>b.row===0)??r.rings[0];
      const dx=target ? (45+target.col*50-r.x)*180/(674-(205+target.row*50)) : 0;
      await fire(r.x,dx);
      await page.clock.runFor(4750);
    }
    assert.equal(await screen(),"relic");
    await shot("relic");
    const id=(await snap()).options[0];
    await tap(195,329); assert.equal((await snap()).relics[id],1);
    await fire((await snap()).x);
    await tap(300,726);
    assert.equal((await snap()).turn,7);
    for (let i=0;i<10 && await screen()!=="result";i++) {
      if (await screen()==="relic") await tap(195,329);
      const { x }=await snap();
      await fire(x,x<195 ? 138 : -138);
      await tap(300,726);
    }
    const ended=await snap();
    assert.equal(await screen(),"result");
    await page.reload(); await page.clock.runFor(70);
    assert.equal(await screen(),"home");
    const p=await page.evaluate((k)=>JSON.parse(localStorage.getItem(k)),key);
    assert.equal(p.best,ended.turn); assert.equal(p.coins,ended.coins); assert.ok(p.coins>=5);
    await tap(195,592); assert.equal(await screen(),"shop");
    await tap(282,130);
    await tap(303,264);
    const active=await page.evaluate((k)=>JSON.parse(localStorage.getItem(k)).active,key);
    assert.deepEqual(active,p.coins>=15 ? ["magnet"] : []);
    await tap(195,707); await tap(195,655);
    await page.waitForURL(new URL("../../index.html",url).href);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});
