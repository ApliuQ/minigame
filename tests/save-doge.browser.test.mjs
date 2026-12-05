import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { chromium } from "playwright";
import levels from "../games/save-doge/levels.js";

const url=new URL("../games/save-doge/index.html",import.meta.url).href;
const shots=process.env.SAVE_DOGE_SCREENSHOTS;

test("Save Doge: touch saves three-star runs through level 30, fails weak strokes and persists stars",{ timeout:100000 },async()=>{
  const browser=await chromium.launch({ executablePath:process.env.CHROMIUM_PATH||undefined });
  try {
    const page=await browser.newPage({ viewport:{ width:390,height:844 },deviceScaleFactor:2,isMobile:true,hasTouch:true });
    const errors=[];
    page.on("pageerror",(e)=>errors.push(e.message));
    page.on("console",(m)=>{ if (m.type()==="error") errors.push(m.text()); });
    const at=Date.UTC(2026,11,5,12);
    await page.clock.install({ time:at }); await page.clock.pauseAt(at+1000);
    await page.goto(url); await page.clock.runFor(70);
    const cv=page.locator("canvas"),rect=await cv.boundingBox(),notice=page.locator("#announcement");
    const screen=()=>cv.getAttribute("data-screen"),phase=()=>cv.getAttribute("data-phase");
    const cdp=await page.context().newCDPSession(page);
    const p=(x,y)=>({ x:rect.x+x*rect.width/390,y:rect.y+y*rect.height/820 });
    const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("pocket-arcade:save-doge:v1")));
    async function tap(x,y) { const pos=p(x,y); await page.touchscreen.tap(pos.x,pos.y); await page.clock.runFor(44); }
    async function shot(name) { if (shots) await page.screenshot({ clip:rect,path:join(shots,`save-doge-${name}.png`) }); }
    async function draw(points,preview=false) {
      await cdp.send("Input.dispatchTouchEvent",{ type:"touchStart",touchPoints:[p(...points[0])] });
      for (let i=1;i<points.length;i++) {
        const [x,y]=points[i-1],[u,v]=points[i];
        for (let j=1;j<=6;j++) await cdp.send("Input.dispatchTouchEvent",{
          type:"touchMove",touchPoints:[p(x+(u-x)*j/6,y+(v-y)*j/6)],
        });
      }
      if (preview) { await page.clock.runFor(60); await shot("draw"); }
      await cdp.send("Input.dispatchTouchEvent",{ type:"touchEnd",touchPoints:[] });
      await page.clock.runFor(46);
    }
    await tap(195,525); assert.equal(await screen(),"field");
    const first=levels.level(1);
    await tap(...first.dog);
    assert.match(await notice.textContent(),/空白处起笔/);
    await draw([[40,175],[46,179]]);
    assert.match(await notice.textContent(),/线太短/);
    await tap(101,754); assert.equal(await screen(),"ad");
    await page.clock.runFor(940);
    assert.equal(await screen(),"field");
    assert.match(await notice.textContent(),/虚线提示/);
    await draw(first.ref,true);
    assert.equal(await phase(),"swarm");
    await page.clock.runFor(3550); await shot("swarm");
    await page.evaluate(()=>{
      Object.defineProperty(document,"hidden",{ value:true,configurable:true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.runFor(40); assert.equal(await screen(),"pause");
    await page.clock.fastForward(12000); assert.equal(await phase(),"swarm");
    await page.evaluate(()=>{ delete document.hidden; });
    await tap(195,316);
    await page.clock.runFor(6800);
    assert.equal(await phase(),"won");
    assert.equal(await screen(),"result");
    await shot("result");
    assert.equal((await state()).stars[1],3);
    await tap(195,516);
    await draw([[38,194],[104,199]]);
    await page.clock.runFor(7250);
    assert.equal(await phase(),"lost"); assert.equal(await screen(),"result");
    await shot("lost");
    await page.reload(); await page.clock.runFor(65);
    assert.equal((await state()).stars[1],3);
    await tap(195,585); assert.equal(await screen(),"levels");
    await tap(123,188); assert.equal(await screen(),"field");
    await draw(levels.level(2).ref);
    await page.clock.runFor(10300);
    assert.equal(await phase(),"won"); assert.equal((await state()).stars[2],3);
    await tap(195,629); await tap(195,645);
    await page.waitForURL(new URL("../../index.html",url).href);
    await page.goto(url);
    await page.evaluate(()=>localStorage.setItem("pocket-arcade:save-doge:v1",JSON.stringify({
      stars:Object.fromEntries(Array.from({ length:29 },(_,i)=>[i+1,3])),mute:true,
    })));
    await page.reload(); await page.clock.runFor(65);
    await tap(195,585); await tap(195,337);
    await draw(levels.level(13).ref);
    await page.clock.runFor(10300);
    assert.equal(await phase(),"won");
    await tap(195,629); await tap(195,585); await tap(335,567);
    await draw(levels.level(30).ref);
    assert.equal(await phase(),"swarm");
    await page.clock.runFor(2300); await shot("late-swarm");
    await page.clock.runFor(8100);
    assert.equal(await phase(),"won");
    assert.equal((await state()).stars[30],3);
    await shot("late-win");
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});
