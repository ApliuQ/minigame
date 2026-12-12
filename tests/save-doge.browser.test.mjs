import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { chromium } from "playwright";
import levels from "../games/save-doge/levels.js";
import { watchCanvasText } from "./fixtures/canvas-text.mjs";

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
    const elapsed=async()=>Number(await cv.getAttribute("data-elapsed"));
    const beforeNormal=await elapsed();
    await page.clock.runFor(1000);
    assert.ok(Math.abs(await elapsed()-beforeNormal-1)<.04);
    await tap(106,754);
    assert.match(await notice.textContent(),/2 倍速/);
    const beforeFast=await elapsed();
    await page.clock.runFor(1000);
    assert.ok(Math.abs(await elapsed()-beforeFast-2)<.05);
    await shot("swarm");
    await page.evaluate(()=>{
      Object.defineProperty(document,"hidden",{ value:true,configurable:true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.runFor(40); assert.equal(await screen(),"pause");
    const paused=await elapsed();
    await page.clock.fastForward(12000); assert.equal(await phase(),"swarm");
    assert.equal(await elapsed(),paused);
    await page.evaluate(()=>{ delete document.hidden; });
    await tap(195,316);
    await page.clock.runFor(6800);
    assert.equal(await phase(),"won");
    assert.equal(await screen(),"result");
    await shot("result");
    assert.equal((await state()).stars[1],3);
    await tap(195,516);
    await draw([[38,194],[104,199]]);
    const restartElapsed=await elapsed();
    await page.clock.runFor(500);
    assert.ok(Math.abs(await elapsed()-restartElapsed-.5)<.04);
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

test("Save Doge: a second finger cancels ink and a stale tab cannot erase stars", { timeout:45_000 },async()=>{
  const browser=await chromium.launch({ executablePath:process.env.CHROMIUM_PATH||undefined });
  try {
    const context=await browser.newContext({ viewport:{ width:375,height:667 },isMobile:true,hasTouch:true });
    const origin="http://save-doge.test",entry=origin+"/games/save-doge/index.html",key="pocket-arcade:save-doge:v1";
    await context.route(origin+"/**",async(route)=>{
      const path=new URL(route.request().url()).pathname;
      const body=await readFile(new URL(`..${path}`,import.meta.url));
      await route.fulfill({body,contentType:path.endsWith(".html")?"text/html":path.endsWith(".css")?"text/css":
        path.endsWith(".svg")?"image/svg+xml":"application/javascript"});
    });
    const a=await context.newPage(),b=await context.newPage();
    for(const p of [a,b]) {
      await p.clock.install(); await p.goto(entry);
      await p.locator('canvas[data-screen="home"]').waitFor();
    }
    await b.evaluate(()=>addEventListener("storage",(e)=>e.stopImmediatePropagation(),true));
    const box=await a.locator("canvas").boundingBox(),cdp=await context.newCDPSession(a);
    const pos=(x,y,id=1)=>({x:box.x+x*box.width/390,y:box.y+y*box.height/820,id});
    const tap=async(p,x,y)=>{const q=pos(x,y); await p.touchscreen.tap(q.x,q.y); await p.clock.runFor(50);};
    const touch=(type,...touchPoints)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints});
    const phase=()=>a.locator("canvas").getAttribute("data-phase");
    await a.bringToFront();
    await tap(a,195,525);
    const first=levels.level(1),[x,y]=first.dog;
    await touch("touchStart",pos(x-45,y));
    await touch("touchMove",pos(x+45,y));
    await touch("touchStart",pos(x+45,y),pos(53,286,2));
    await touch("touchEnd",pos(53,286,2));
    assert.match(await a.locator("#announcement").textContent(),/一根手指/);
    assert.equal(await phase(),"draw");
    await touch("touchEnd");
    const labels=await watchCanvasText(a);
    await tap(a,101,754);
    await a.clock.runFor(900);
    assert.ok(Object.hasOwn(await labels.read(),"从圆点沿虚线画一笔"));
    await tap(a,291,73-21*820/box.height);
    assert.equal(await a.locator("canvas").getAttribute("data-screen"),"pause");
    await tap(a,195,317-21*820/box.height);
    assert.equal(await a.locator("canvas").getAttribute("data-screen"),"field");
    await touch("touchStart",pos(...first.ref[0]));
    for(let i=1;i<first.ref.length;i++) {
      const [x,y]=first.ref[i-1],[u,v]=first.ref[i];
      for(let j=1;j<=6;j++) await touch("touchMove",pos(x+(u-x)*j/6,y+(v-y)*j/6));
    }
    await touch("touchEnd"); await a.clock.runFor(10_300);
    assert.equal(await phase(),"won");
    await b.bringToFront();
    await tap(b,195,525); await tap(b,345,73-21*820/box.height);
    await a.bringToFront(); await a.reload();
    await a.locator('canvas[data-screen="home"]').waitFor();
    assert.deepEqual(await a.evaluate((key)=>JSON.parse(localStorage.getItem(key)),key),{stars:{1:3},mute:true});
    await a.evaluate((key)=>localStorage.setItem(key,JSON.stringify({stars:{29:3}})),key);
    await a.reload(); await a.locator('canvas[data-screen="home"]').waitFor();
    await tap(a,195,585); await tap(a,335,567);
    assert.equal(await a.locator("canvas").getAttribute("data-screen"),"levels");
  } finally { await browser.close(); }
});
