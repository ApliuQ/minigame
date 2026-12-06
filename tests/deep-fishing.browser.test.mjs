import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { chromium } from "playwright";

const url=new URL("../games/deep-fishing/index.html",import.meta.url).href;
const origin="http://deep-fishing.test",voyage=origin+"/games/deep-fishing/index.html";

test("Deep Fishing: short-screen touch edges reach start, mute, pause and resume",async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try {
    const page=await browser.newPage({viewport:{width:375,height:667},isMobile:true,hasTouch:true});
    await page.goto(url);
    await page.locator('canvas[data-screen="home"]').waitFor();
    const box=await page.locator("canvas").boundingBox();
    const tap=([x,y,dy=0,dx=0])=>page.touchscreen.tap(box.x+x*box.width/390+dx,box.y+y*box.height/820+dy);
    await tap([195,498.5,-21]); await page.locator('canvas[data-screen="field"]').waitFor();
    await tap([339,59.5,-21,-21]);
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem("pocket-arcade:deep-fishing:v1"))?.mute===true);
    await tap([280,59.5,-21,21]); await page.locator('canvas[data-screen="pause"]').waitFor();
    await tap([195,313.5,-21]); await page.locator('canvas[data-screen="field"]').waitFor();
  } finally { await browser.close(); }
});

test("Deep Fishing: touch plays both coasts and the volcanic trench through settlement",{ timeout:120000 },async()=>{
  const browser=await chromium.launch({ executablePath:process.env.CHROMIUM_PATH||undefined });
  try {
    const page=await browser.newPage({ viewport:{ width:390,height:844 },deviceScaleFactor:2,isMobile:true,hasTouch:true });
    await page.route(origin+"/**",async(route)=>{
      const path=new URL(route.request().url()).pathname;
      await route.fulfill({body:await readFile(new URL(".."+path,import.meta.url)),
        contentType:path.endsWith(".html")?"text/html":path.endsWith(".css")?"text/css":
          path.endsWith(".svg")?"image/svg+xml":"application/javascript"});
    });
    const errors=[],cv=page.locator("canvas"),ctime=new Date(2026,11,5,12).getTime();
    page.on("pageerror",(e)=>errors.push(e.message));
    page.on("console",(m)=>{ if (m.type()==="error") errors.push(m.text()); });
    await page.clock.install({ time:ctime }); await page.clock.pauseAt(ctime+1000);
    await page.goto(voyage); await page.clock.runFor(75);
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
    await drag("touchStart",195,552);
    await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{...pos(195,552),id:0},{...pos(325,552),id:1}]});
    assert.ok(Math.abs(await page.evaluate(()=>fishingReplay.target)-195)<2);
    await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{...pos(265,552),id:0},{...pos(320,552),id:1}]});
    assert.ok(Math.abs(await page.evaluate(()=>fishingReplay.target)-265)<2);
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
    await page.waitForURL(new URL("../../index.html",voyage).href);
    await page.addInitScript(()=>{
      if (location.search==="?trench"&&!sessionStorage.getItem("trenchFixture")) {
        sessionStorage.setItem("trenchFixture","1");
        localStorage.setItem("pocket-arcade:deep-fishing:v1",JSON.stringify({
          coins:6000,region:3,upgrades:{ line:7,hook:3,shot:3 },mute:true,
        }));
      }
    });
    await page.goto(`${voyage}?trench`); await page.clock.runFor(80);
    await tap(120,565); assert.equal(await screen(),"map");
    await tap(306,598); assert.equal((await save()).region,4);
    await tap(306,198); assert.equal((await save()).selected,0);
    await page.reload(); await page.clock.runFor(80);
    assert.equal((await save()).selected,0);
    await tap(120,565); await tap(306,598); assert.equal((await save()).selected,4);
    await tap(195,725);
    await page.evaluate(()=>{
      const core=globalThis.DeepFishing,make=core.create;
      core.create=(p,area)=>globalThis.fishingReplay=make(p,area,2);
    });
    await tap(195,498);
    await drag("touchStart",195,551);
    let photographed=false;
    for (let i=0;i<300&&(await phase()==="down"||await phase()==="up");i++) {
      const aim=await page.evaluate(()=>{
        const r=globalThis.fishingReplay;
        if (r.phase==="up") {
          return r.fish.filter((f)=>f.active&&f.spec.form!==8&&f.d<r.depth+12&&f.d>r.depth-70)
            .sort((a,b)=>Math.abs(a.x-r.x)+1.6*Math.abs(r.depth-a.d)-Math.abs(b.x-r.x)-1.6*Math.abs(r.depth-b.d))[0]?.x??r.target;
        }
        let best=Infinity,target=r.x;
        for (let x=34;x<=356;x+=7) {
          let cost=Math.abs(x-r.x)*.018;
          for (const f of r.fish) {
            if (!f.active) continue;
            for (const t of [.04,.13,.24,.35,.49]) {
              if (Math.abs(f.d-r.depth-r.sink*t)>22) continue;
              const hook=r.x+Math.sign(x-r.x)*Math.min(Math.abs(x-r.x),365*t);
              const projected=f.x+(f.vx||0)*t;
              cost+=Math.max(0,34-Math.abs(projected-hook))**2/35;
            }
          }
          if (cost<best) { best=cost; target=x; }
        }
        return target;
      });
      await drag("touchMove",aim,551); await page.clock.runFor(85);
      if (!photographed&&Number(await cv.getAttribute("data-depth"))>=800) {
        photographed=true; await shot("trench-dive");
      }
    }
    await drag("touchEnd");
    assert.equal(await phase(),"air");
    for(let i=0;i<100&&await phase()==="air";i++) {
      const target=await page.evaluate(()=>{
        const r=globalThis.fishingReplay,f=r.air.find((v)=>v.active&&r.fly>=v.delay&&v.y<580);
        return f?[f.x,f.y]:null;
      });
      if (target) await tap(...target,35); else await page.clock.runFor(65);
    }
    assert.equal(await screen(),"result");
    const trench=await page.evaluate(()=>({ depth:fishingReplay.maxDepth,loot:fishingReplay.loot,region:fishingReplay.region.i }));
    assert.equal(trench.region,4);
    assert.ok(trench.depth>=800&&trench.loot>0,JSON.stringify(trench));
    await shot("trench-result");
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});
