import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { chromium } from "playwright";
import S from "../games/sky-stack/core.js";

const url=new URL("../games/sky-stack/index.html",import.meta.url).href;
const shots=process.env.SKY_STACK_SCREENSHOTS,key="pocket-arcade:sky-stack:v1";

test("Sky Stack: touch builds into orbit and to the daily round platforms",{ timeout:110000 },async(t)=>{
  const browser=await chromium.launch({ executablePath:process.env.CHROMIUM_PATH||undefined });
  try {
    const page=await browser.newPage({ viewport:{ width:390,height:844 },deviceScaleFactor:2,isMobile:true,hasTouch:true });
    const errors=[];
    page.on("pageerror",(e)=>errors.push(e.message));
    page.on("console",(m)=>{ if (m.type()==="error") errors.push(m.text()); });
    const at=Date.UTC(2026,11,5,12);
    await page.clock.install({ time:at }); await page.clock.pauseAt(at+1000);
    const raw=await readFile(new URL("core.js",url),"utf8");
    await page.route("**/core.js",(route)=>route.fulfill({ contentType:"application/javascript",body:`${raw}
      { const saved = SkyStack.create; SkyStack.create = (profile, mode) =>
          globalThis.played = saved(profile, mode, SkyStack.dayKey(), 73); }` }));
    await page.goto(url); await page.clock.runFor(70);
    const canvas=page.locator("canvas"),area=await canvas.boundingBox();
    const screen=()=>canvas.getAttribute("data-screen");
    const snap=()=>page.evaluate(()=>globalThis.played);
    async function tap(x,y,ms=36) {
      await page.touchscreen.tap(area.x+x*area.width/S.W,area.y+y*area.height/S.H);
      await page.clock.runFor(ms);
    }
    async function shot(name) { if (shots) await page.screenshot({ clip:area,path:join(shots,`sky-stack-${name}.png`) }); }
    async function miss() {
      const { mover:m }=await snap();
      const end=Math.ceil(m.t*m.speed/Math.PI)*Math.PI/m.speed;
      await page.clock.runFor(Math.ceil((end-m.t)*1000)+15);
      await tap(38,704);
      assert.equal((await snap()).state,"lost");
      await page.clock.runFor(835); assert.equal(await screen(),"result");
    }
    async function land(offset=0) {
      let { mover:m,height }=await snap();
      const first=Math.acos(-offset/(m.start*m.reach))/m.speed;
      const aligned=()=>Math.abs(S.position(m)[m.axis]-offset)<(offset?12:4.6);
      for (let pass=0;pass<5 && !aligned();pass++) {
        const target=first+pass*Math.PI/m.speed;
        if (m.t<target-.018) await page.clock.runFor((target-m.t-.013)*1000);
        m=(await snap()).mover;
        for (let i=0;i<6 && !aligned() && m.t<target+.016;i++) {
          await page.clock.runFor(9);
          m=(await snap()).mover;
        }
      }
      assert.ok(aligned(),`floor ${height+1}: no matching displayed position`);
      await tap(38,704);
      assert.equal((await snap()).height,height+1);
    }
    await tap(195,526); assert.equal(await screen(),"field");
    await land(25);
    assert.equal((await snap()).perfect,0);
    await page.clock.runFor(120); await shot("cut");
    for (let i=2;i<=77;i++) {
      await land();
      if (i===6) {
        assert.equal((await snap()).perfect,5);
        await page.clock.runFor(85); await shot("perfect");
      }
      if (i===25) {
        assert.equal((await snap()).mover.stage.name,"暮光窄梁");
        await page.clock.runFor(175); await shot("dusk");
      }
      if (i===51) assert.ok((await snap()).blocks.at(-1).poly.length>4);
      if (i===77) { await page.clock.runFor(245); await shot("orbit"); }
    }
    const { perfect,coins }=await snap();
    assert.ok(perfect>=70 && coins>=30);
    await page.evaluate(()=>{
      Object.defineProperty(document,"hidden",{ value:true,configurable:true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.runFor(36); assert.equal(await screen(),"pause");
    const paused=(await snap()).mover.t;
    await page.clock.fastForward(20000); assert.equal((await snap()).mover.t,paused);
    await page.evaluate(()=>{ delete document.hidden; });
    await tap(195,336);
    await miss();
    await shot("result");
    await tap(195,473); assert.equal(await screen(),"ad");
    await page.clock.runFor(1050); assert.equal(await screen(),"field");
    assert.ok((await snap()).revived); assert.equal((await snap()).height,77);
    await miss();
    await tap(195,473); assert.equal(await screen(),"result");
    await tap(195,585); await tap(195,641); assert.equal(await screen(),"shop");
    await tap(303,354);
    await tap(195,715);
    await tap(195,585);
    assert.equal((await snap()).mode,"daily");
    assert.equal((await snap()).block,"mint");
    for (let i=0;i<52;i++) await land();
    assert.ok((await snap()).blocks.at(-1).poly.length>4);
    await shot("daily-round");
    const dailyCoins=(await snap()).coins;
    const day=(await snap()).date;
    await page.reload(); await page.clock.runFor(75);
    assert.equal(await screen(),"home");
    const data=await page.evaluate((k)=>JSON.parse(localStorage.getItem(k)),key);
    assert.equal(data.best,77); assert.equal(data.daily[day],52);
    assert.equal(data.block,"mint"); assert.equal(data.coins,coins-9+dailyCoins);
    await tap(195,697); await page.waitForURL(new URL("../../index.html",url).href);
    assert.deepEqual(errors,[]);
    t.diagnostic(`touch play reached 77 floors with ${perfect} Perfect and ${coins} coins before the one-time revive`);
  } finally { await browser.close(); }
});
