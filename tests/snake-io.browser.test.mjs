import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { chromium } from "playwright";
import { watchCanvasText } from "./fixtures/canvas-text.mjs";

const url=new URL("../games/snake-io/index.html",import.meta.url).href;
const launch=()=>chromium.launch({ executablePath:process.env.CHROMIUM_PATH||undefined });
const mobile={ viewport:{ width:390,height:844 },deviceScaleFactor:2,isMobile:true,hasTouch:true };

test("Snake IO: a first start wakes audio, the outer ring waits 410 ms, and background stops audio",async()=>{
  const browser=await launch();
  try {
    const page=await browser.newPage({...mobile,viewport:{width:375,height:667}});
    await page.addInitScript(()=>{
      const Native=AudioContext;
      window.AudioContext=class extends Native { constructor(){super();window.playAudio=this;} };
      Date.now=()=>634;
    });
    const at=Date.UTC(2026,11,5,12);
    await page.clock.install({time:at});
    await page.clock.pauseAt(at+1000);
    await page.goto(url);
    const cv=page.locator("canvas");
    await page.evaluate(()=>document.fonts.ready); await page.clock.runFor(50);
    await page.locator('canvas[data-screen="home"]').waitFor();
    const rect=await cv.boundingBox(),cdp=await page.context().newCDPSession(page);
    const pos=(x,y)=>({x:rect.x+x*rect.width/390,y:rect.y+y*rect.height/820});
    const tap=async(x,y)=>{const p=pos(x,y);await page.touchscreen.tap(p.x,p.y);await page.clock.runFor(40);};
    const labels=await watchCanvasText(page);
    await tap(196,633); await page.locator('canvas[data-screen="shop"]').waitFor(); await tap(299,350);
    await page.waitForFunction(()=>window.canvasText.has("金币不足"));
    assert.ok(Object.hasOwn(await labels.read(),"金币不足"));
    await page.reload(); await page.evaluate(()=>document.fonts.ready); await page.clock.runFor(50);
    await page.locator('canvas[data-screen="home"]').waitFor();
    await tap(196,515);
    await page.waitForFunction(()=>window.playAudio?.state==="running");
    await page.evaluate(()=>window.dispatchEvent(new Event("blur")));
    await page.clock.runFor(40);
    await page.waitForFunction(()=>window.playAudio.state==="suspended");
    await page.locator('canvas[data-screen="pause"]').waitFor();
    await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await page.waitForFunction(()=>window.playAudio.state==="running");
    await tap(194,316);
    await page.locator('canvas[data-screen="field"]').waitFor();
    await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[pos(80,730)]});
    await page.clock.runFor(610);
    await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[pos(123,730)]});
    await page.clock.runFor(325);
    assert.equal(await cv.getAttribute("data-boost"),"false");
    await page.clock.runFor(115);
    assert.equal(await cv.getAttribute("data-boost"),"true",`screen=${await cv.getAttribute("data-screen")}, length=${await cv.getAttribute("data-length")}`);
    await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    await tap(279.5+21*390/rect.width,56-21*820/rect.height);
    await page.locator('canvas[data-screen="pause"]').waitFor();
  } finally { await browser.close(); }
});

test("Snake IO: real touch steers and sprints, a crash ends the run, revive is offered once",{ timeout:40000 },async()=>{
  const browser=await launch();
  try {
    const page=await browser.newPage(mobile),errors=[],cv=page.locator("canvas");
    page.on("pageerror",(e)=>errors.push(e.message));
    page.on("console",(e)=>{ if (e.type()==="error") errors.push(e.text()); });
    const at=Date.UTC(2026,11,5,12);
    await page.addInitScript(()=>{ Date.now=()=>634; });
    await page.clock.install({ time:at }); await page.clock.pauseAt(at+1000);
    await page.goto(url); await page.clock.runFor(65);
    const rect=await cv.boundingBox(),cdp=await page.context().newCDPSession(page);
    const pos=(x,y)=>({ x:rect.x+x*rect.width/390,y:rect.y+y*rect.height/820 });
    const screen=()=>cv.getAttribute("data-screen");
    const tap=async(x,y)=>{ const { x:u,y:v }=pos(x,y); await page.touchscreen.tap(u,v); await page.clock.runFor(50); };
    const shot=async(name)=>{ if (process.env.SNAKE_IO_SCREENSHOTS) await page.screenshot({ clip:rect,path:join(process.env.SNAKE_IO_SCREENSHOTS,`snake-io-${name}.png`) }); };
    const touch=(type,...pts)=>cdp.send("Input.dispatchTouchEvent",{ type,touchPoints:pts.map(([x,y,id])=>({ ...pos(x,y),id })) });
    await tap(196,515); assert.equal(await screen(),"field");
    assert.ok(Number(await cv.getAttribute("data-visible-ai"))>=20);
    assert.ok(Number(await cv.getAttribute("data-food"))>=104000);
    await shot("arena");
    await tap(313,130);
    assert.equal(await cv.getAttribute("data-rank"),"closed");
    await shot("rank-collapsed");
    await tap(313,130);
    assert.equal(await cv.getAttribute("data-rank"),"open");
    await touch("touchStart",[79,721,0]); await touch("touchMove",[109,716,0]);
    await page.clock.runFor(320);
    await touch("touchStart",[109,716,0],[311,722,1]);
    await page.clock.runFor(215);
    assert.equal(await cv.getAttribute("data-boost"),"true");
    await shot("boost"); await touch("touchEnd");
    await page.evaluate(()=>{
      Object.defineProperty(document,"hidden",{ value:true,configurable:true }); document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.runFor(45); assert.equal(await screen(),"pause");
    await page.evaluate(()=>{ delete document.hidden; }); await tap(194,316);
    for (let i=0;i<23 && await screen()==="field";i++) await page.clock.runFor(1000);
    assert.equal(await screen(),"result"); await shot("result");
    await tap(195,456); assert.equal(await screen(),"ad");
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    await page.clock.runFor(1000); assert.equal(await screen(),"ad");
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await page.clock.runFor(975); assert.equal(await screen(),"field");
    for (let i=0;i<41 && await screen()==="field";i++) await page.clock.runFor(1000);
    assert.equal(await screen(),"result"); await tap(195,456); assert.equal(await screen(),"result");
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("pocket-arcade:snake-io:v1")));
    assert.ok(saved.best>132);
    await page.reload(); await page.clock.runFor(60);
    await tap(195,633); assert.equal(await screen(),"shop"); await tap(281,142); await shot("shop");
    const restored=await page.evaluate(()=>JSON.parse(localStorage.getItem("pocket-arcade:snake-io:v1")));
    assert.deepEqual(restored,saved);
    await tap(195,711); await tap(195,687);
    await page.waitForURL(new URL("../../index.html",url).href);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});

test("Snake IO: rotating touch steering completes a full five-minute ranked match",{ timeout:150000 },async(t)=>{
  const browser=await launch();
  try {
    const page=await browser.newPage(mobile),cv=page.locator("canvas");
    const at=Date.UTC(2026,11,5,12);
    await page.addInitScript(()=>{ Date.now=()=>642; });
    await page.clock.install({ time:at }); await page.clock.pauseAt(at+1000);
    await page.addInitScript(()=>{
      // Render at 15 Hz under the virtual clock; the game still simulates at 60 Hz.
      requestAnimationFrame=(callback)=>setTimeout(()=>callback(performance.now()),64);
      cancelAnimationFrame=clearTimeout;
    });
    await page.goto(url); await page.clock.runFor(130);
    const rect=await cv.boundingBox(),cdp=await page.context().newCDPSession(page);
    const p=(x,y)=>({ x:rect.x+x*rect.width/390,y:rect.y+y*rect.height/820 });
    const tap=async(x,y)=>{ const to=p(x,y); await page.touchscreen.tap(to.x,to.y); await page.clock.runFor(130); };
    const touch=(type,point)=>cdp.send("Input.dispatchTouchEvent",{ type,touchPoints:point?[point]:[] });
    const screen=()=>cv.getAttribute("data-screen");
    await tap(195,575); assert.equal(await screen(),"field");
    await tap(312,130);
    await touch("touchStart",p(81,728));
    for (let i=0;i<160&&await screen()==="field";i++) {
      const a=i*.54;
      await touch("touchMove",p(81+31*Math.cos(a),728+31*Math.sin(a)));
      await page.clock.runFor(2000);
    }
    await touch("touchEnd");
    assert.equal(await screen(),"result");
    assert.equal(await cv.getAttribute("data-phase"),"done");
    const dir=process.env.SNAKE_IO_SCREENSHOTS;
    if (dir) await page.screenshot({ clip:rect,path:join(dir,"snake-io-timed-finish.png") });
    t.diagnostic(`completed timed match at length ${await cv.getAttribute("data-length")}`);
  } finally { await browser.close(); }
});

test("Snake IO: dense opening sustains 60 Hz on a desktop Chromium touch viewport",{ timeout:70000 },async(t)=>{
  const browser=await launch();
  try {
    const page=await browser.newPage(mobile),cv=page.locator("canvas");
    const wait=(name)=>page.locator(`canvas[data-screen="${name}"]`).waitFor();
    const samples=[],counts=[];
    await page.addInitScript(()=>{ Date.now=()=>Number(new URL(location.href).searchParams.get("seed")); });
    const openings=[628,644,655,634,642];
    for (const seed of [...openings,...openings]) {
      await page.goto(`${url}?seed=${seed}`); await wait("home");
      const rect=await cv.boundingBox();
      await page.touchscreen.tap(rect.x+rect.width*.5,rect.y+rect.height*(574/820));
      await wait("field");
      const elapsed=await page.evaluate(()=>new Promise((resolve)=>{
        const c=document.querySelector("canvas"),gaps=[],crowd=[];
        let prev=0,n=0;
        const sample=(now)=>{
          const count=Number(c.dataset.visibleAi);
          if (prev&&count>=20&&Number(c.dataset.food)>=100000&&n>5) { gaps.push(now-prev); crowd.push(count); }
          prev=now;
          if (++n<63) requestAnimationFrame(sample); else resolve({ gaps,crowd });
        };
        requestAnimationFrame(sample);
      }));
      samples.push(...elapsed.gaps); counts.push(...elapsed.crowd);
    }
    samples.sort((x,y)=>x-y);
    assert.ok(samples.length>=100,`dense frame intervals: ${samples.length}`);
    const median=samples[Math.floor(samples.length*.5)],p95=samples[Math.floor(samples.length*.95)];
    t.diagnostic(`Chromium mobile DPR 2: ${samples.length} frames with ${Math.min(...counts)}+ AI and 100k+ energy; median ${median.toFixed(1)} ms (${(1000/median).toFixed(1)} Hz), p95 ${p95.toFixed(1)} ms`);
    assert.ok(median<=18 && p95<=20,`frame cadence ${median.toFixed(1)} / ${p95.toFixed(1)} ms`);
  } finally { await browser.close(); }
});
