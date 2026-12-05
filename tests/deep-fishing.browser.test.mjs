import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { chromium } from "playwright";

const url=new URL("../games/deep-fishing/index.html",import.meta.url).href;

test("Deep Fishing: real touch steers both ways, pops airborne fish, upgrades and restores the logbook",{ timeout:45000 },async()=>{
  const browser=await chromium.launch({ executablePath:process.env.CHROMIUM_PATH||undefined });
  try {
    const page=await browser.newPage({ viewport:{ width:390,height:844 },deviceScaleFactor:2,isMobile:true,hasTouch:true });
    const errors=[],cv=page.locator("canvas"),ctime=new Date(2026,11,5,12).getTime();
    page.on("pageerror",(e)=>errors.push(e.message));
    page.on("console",(m)=>{ if (m.type()==="error") errors.push(m.text()); });
    await page.clock.install({ time:ctime }); await page.clock.pauseAt(ctime+1000);
    await page.goto(url); await page.clock.runFor(75);
    await page.evaluate(()=>{
      const core=globalThis.DeepFishing,make=core.create;
      core.create=(p,area)=>globalThis.fishingReplay=make(p,area,2);
    });
    const rect=await cv.boundingBox(),cdp=await page.context().newCDPSession(page);
    const pos=(x,y)=>({ x:rect.x+x*rect.width/390,y:rect.y+y*rect.height/820 });
    const phase=()=>cv.getAttribute("data-phase"),screen=()=>cv.getAttribute("data-screen");
    const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("pocket-arcade:deep-fishing:v1")));
    const tap=async(x,y,ms=40)=>{ const p=pos(x,y); await page.touchscreen.tap(p.x,p.y); await page.clock.runFor(ms); };
    const drag=(type,x,y)=>cdp.send("Input.dispatchTouchEvent",{ type,touchPoints:x===undefined?[]:[pos(x,y)] });
    const shot=async(name)=>{
      const dir=process.env.DEEP_FISHING_SCREENSHOTS;
      if (dir) await page.screenshot({ clip:rect,path:join(dir,`deep-fishing-${name}.png`) });
    };
    await tap(196,498); assert.equal(await phase(),"down");
    await drag("touchStart",195,552); await drag("touchMove",265,552);
    await page.clock.runFor(900);
    assert.equal(await phase(),"down");
    assert.ok(Number(await cv.getAttribute("data-depth"))>85);
    await shot("dive");
    await drag("touchEnd");
    for (let i=0;i<25&&await phase()==="down";i++) await page.clock.runFor(16);
    assert.equal(await phase(),"up");
    await page.evaluate(()=>{
      Object.defineProperty(document,"hidden",{ value:true,configurable:true }); document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.runFor(34); assert.equal(await screen(),"pause");
    const depth=await cv.getAttribute("data-depth");
    await page.clock.fastForward(95*60000);
    assert.equal(await cv.getAttribute("data-depth"),depth);
    await page.evaluate(()=>{ delete document.hidden; document.dispatchEvent(new Event("visibilitychange")); });
    await tap(194,315,18);
    await drag("touchStart",265,552);
    for (let i=0;i<19&&await phase()==="up";i++) {
      const aim=await page.evaluate(()=>{
        const r=globalThis.fishingReplay;
        return r.fish.filter((f)=>f.active&&f.spec.form!==8&&f.d<r.depth&&f.d>r.depth-70)
          .sort((a,b)=>Math.abs(a.x-r.x)+Math.abs(r.depth-a.d)-Math.abs(b.x-r.x)-Math.abs(r.depth-b.d))[0]?.x??r.target;
      });
      await drag("touchMove",aim,552); await page.clock.runFor(45);
    }
    await drag("touchEnd");
    assert.equal(await phase(),"air");
    await page.clock.runFor(474);
    await shot("air");
    let popped=0;
    for (let i=0;i<35&&await phase()==="air";i++) {
      const target=await page.evaluate(()=>{
        const r=globalThis.fishingReplay,f=r.air.find((v)=>v.active&&r.fly>=v.delay&&v.y<570);
        return f?[f.x,f.y]:null;
      });
      if (target) { await tap(...target,32); if (++popped===1) await shot("coins"); }
      else await page.clock.runFor(100);
    }
    assert.equal(await screen(),"result"); assert.ok(popped>0);
    assert.ok(Number(await cv.getAttribute("data-loot"))>0);
    await shot("result");
    const before=await save(); assert.ok(Object.keys(before.seen).length>0&&before.coins>=95&&before.deepest>=100);
    await tap(195,539); await tap(267,563); assert.equal(await screen(),"gear");
    await tap(295,221);
    const upgraded=await save(); assert.equal(upgraded.upgrades.line,1); assert.ok(upgraded.coins<before.coins);
    await page.reload(); await page.clock.runFor(80);
    assert.deepEqual((await save()).seen,before.seen); assert.equal((await save()).upgrades.line,1);
    await tap(120,623); assert.equal(await screen(),"book");
    await tap(196,727); await tap(196,684);
    await page.waitForURL(new URL("../../index.html",url).href);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});
