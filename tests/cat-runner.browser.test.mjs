import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { chromium } from "playwright";
import "../games/cat-runner/core.js";

const S=globalThis.CatRunner,url=new URL("../games/cat-runner/index.html",import.meta.url).href;
const origin="http://cat-runner.test";
const when=new Date(2026,3,11,12),seed=1729,shots=process.env.CAT_RUNNER_SCREENSHOTS;
const vectors={left:[-65,0],right:[65,0],jump:[0,-76],roll:[0,76]};

async function visit(check,{clock=true,late=false,profile}={}) {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",msg=>{ if(msg.type()==="error") errors.push(msg.text()); });
    if(clock) {await page.clock.install({time:when});await page.clock.pauseAt(when.getTime()+1000);}
    if(profile) await page.addInitScript(({key,profile})=>{
      if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(profile));
    },{key:S.KEY,profile});
    await page.route(`${origin}/**`,async route=>{
      const path=new URL(route.request().url()).pathname;
      const body=await readFile(new URL(`..${path}`,import.meta.url));
      const contentType=path.endsWith(".html")?"text/html":path.endsWith(".css")?"text/css":
        path.endsWith(".svg")?"image/svg+xml":"application/javascript";
      await route.fulfill({body,contentType});
    });
    const raw=await readFile(new URL("core.js",url),"utf8");
    await page.route("**/core.js",route=>route.fulfill({contentType:"application/javascript",body:`${raw}
      { const create=CatRunner.create; CatRunner.create=(p,seed,day)=>{
        const run=window.running=create(p,${seed},day);
        if(${late}) {
          run.z=1862;run.nextChunk=Math.floor(run.z/CatRunner.BLOCK);run.pool.push(...run.entities);
          run.entities.length=0;run.grace=30;CatRunner.tick(run);
        }
        return run;
      }; }`}));
    await page.goto(`${origin}/games/cat-runner/index.html`);
    const cv=page.locator("canvas"),area=await cv.boundingBox(),cdp=await page.context().newCDPSession(page);
    const screen=()=>cv.getAttribute("data-screen");
    const pt=(x,y)=>({x:area.x+x*area.width/S.W,y:area.y+y*area.height/S.H});
    const step=(ms=35)=>page.clock.runFor(ms);
    if(clock) await step();
    const tap=async(x,y)=>{const q=pt(x,y);await page.touchscreen.tap(q.x,q.y);if(clock) await step();};
    const snap=()=>page.evaluate(()=>{
      const {z,x,lane,y,speed,score,clears,coins,powers,roll,magnet,double,jet,flight,board,charge,
        warning,dead,revived,grounded,roofTime,letters,grace}=window.running;
      return {z,x,lane,y,speed,score,clears,coins,powers,roll,magnet,double,jet,flight,board,charge,
        warning,dead,revived,grounded,roofTime,letters,grace};
    });
    const touch=(type,p)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:p?[p]:[]});
    const swipe=async(dir,{end=true}={})=>{
      const [dx,dy]=vectors[dir];
      await touch("touchStart",pt(195,661));
      await touch("touchMove",pt(195+dx*.45,661+dy*.45));
      if(end) await touch("touchEnd");
      await step();
    };
    const approach=async(z)=>{
      for(let i=0;i<25;i++) {
        const r=await snap();
        if(r.z>=z) return r;
        assert.equal(await screen(),"run",`cannot approach ${z} at ${r.z.toFixed(1)} m`);
        await step(Math.max(17,Math.min(1050,Math.floor(990*(z-r.z)/r.speed))));
      }
      assert.fail(`never reached ${z} m`);
    };
    const lane=async(to)=>{
      const from=(await snap()).lane;
      for(let i=0;i<Math.abs(from-to);i++) await swipe(to>from?"right":"left");
    };
    const shot=async(name)=>{if(shots) await page.screenshot({clip:area,path:join(shots,`cat-runner-${name}.png`)});};
    const save=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),S.KEY);
    await check({page,screen,step,tap,swipe,approach,lane,touch,shot,snap,save});
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
}

test("Cat Runner round one: real touch jumps, rolls, buffers a lane change, and runs on a train roof",{timeout:55_000},async(t)=>{
  await visit(async({page,screen,step,tap,swipe,approach,touch,shot,snap,save})=>{
    await shot("home");
    await tap(195,610);
    assert.equal(await screen(),"run");
    await approach(7);
    assert.ok((await snap()).magnet>0);
    await approach(14.2);
    await shot("station");
    await swipe("jump",{end:false});
    assert.ok((await snap()).y>.05,"swipe acts before release");
    await touch("touchCancel");
    await swipe("left");await swipe("right");
    await approach(18.2);await shot("jump");
    await approach(21);
    assert.equal((await snap()).clears,1);
    await approach(38.3); await swipe("roll");
    await approach(41); await shot("roll");
    await approach(43.2); assert.equal((await snap()).clears,2);
    await swipe("left");await swipe("right");
    assert.ok((await snap()).roll>0);
    await approach(60.1);await swipe("jump");
    await approach(75);
    const roof=await snap();
    assert.equal(roof.y,S.ROOF);
    assert.ok(roof.roofTime>.1&&!roof.warning&&roof.clears===3);
    await shot("roof");
    await page.evaluate(()=>{
      Object.defineProperty(document,"hidden",{configurable:true,value:true});
      document.dispatchEvent(new Event("visibilitychange"));
      delete document.hidden;
    });
    await step(); assert.equal(await screen(),"pause");
    await step(800);assert.equal((await snap()).z,roof.z);
    await tap(195,391);await approach(80);
    await tap(341,51);await tap(195,460);
    assert.equal(await screen(),"result");
    await shot("first-result");
    const record=await save();
    assert.ok(record.best>0&&record.coins>0&&record.progress.every(n=>n>0));
    await page.reload();await step();
    assert.equal(await screen(),"home");
    assert.deepEqual(await save(),record);
    t.diagnostic(`touch cleared low, high and train; roof contact ${roof.roofTime.toFixed(2)} s, background pause preserved distance`);
  },{profile:{mute:true}});
});

test("Cat Runner round two: touch survives late sections and proves sky coins, treasure, shop, shield and one revive",{timeout:100_000},async(t)=>{
  await visit(async({page,screen,step,tap,swipe,approach,lane,shot,snap,save})=>{
    await tap(195,610);
    for(let index=0;index<4;index++) {
      const at=index*S.BLOCK,block=S.chunk(seed,index);
      if(index) {await approach(at);await lane(block.powerLane);}
      await approach(at+12);
      const picked=await snap();
      assert.ok(picked.powers>=index+1,`missed ${block.power} in chunk ${index} at ${picked.z.toFixed(1)} m`);
      if(index===1) assert.ok(picked.double>0);
      if(index===2) {
        assert.ok(picked.jet>0);
        const dir=picked.lane===1?"left":"right",other=dir==="left"?"right":"left";
        await swipe(dir);await step(160);assert.notEqual((await snap()).lane,picked.lane);
        await shot("jet");await swipe(other);
        await approach(at+18);
      }
      if(index===3) assert.ok(picked.board>0);
      const route=S.route(block.rows,(await snap()).lane);
      for(const [j,row] of block.rows.entries()) {
        await lane(route[j]);await approach(at+row.z+Math.max(...row.obstacles.map(o=>o.length))+2);
      }
      if(index===2) assert.ok((await snap()).coins>picked.coins+5);
    }
    await approach(437);
    const road=await snap();
    assert.equal(road.letters,15);
    assert.ok(road.speed>=19&&!road.warning);
    await tap(341,51);await tap(195,460);
    const result=await save();
    assert.equal(result.daily[S.dayKey(when)],15);
    assert.equal(result.tier,1);
    assert.ok(result.coins>=road.coins+140);
    await shot("result");
    await tap(269,540);await shot("missions");
    await tap(56,55);await tap(276,678);
    await tap(298,423);
    assert.equal((await save()).avatar,1);
    await tap(275,228);await tap(295,422);await shot("shop");
    assert.equal((await save()).board,1);
    await page.reload();await step();assert.equal((await save()).board,1);
    await tap(195,610);await tap(333,761);
    assert.ok((await snap()).board>0);
    await approach(22);assert.equal((await snap()).board,0);assert.equal((await snap()).warning,false);
    await approach(44);assert.equal((await snap()).warning,true);await shot("chase");
    await step(1750);assert.equal(await screen(),"caught");
    await tap(195,404);assert.equal(await screen(),"ad");
    await step(1200);assert.equal(await screen(),"run");
    assert.ok((await snap()).revived&&!(await snap()).warning);
    await step(2000);
    for(let i=0;i<7&&await screen()==="run";i++) {
      const r=await snap(),preview=S.chunk(seed,Math.floor(r.z/S.BLOCK));
      const at=Math.floor(r.z/S.BLOCK)*S.BLOCK;
      const row=preview.rows.find(row=>at+row.z-r.z>4);
      if(!row) {await approach(at+S.BLOCK);continue;}
      await lane(row.obstacles[0].lane);await step(1000*(at+row.z-r.z+1)/r.speed);
    }
    assert.equal(await screen(),"result","the second catch offers no second revive");
    t.diagnostic(`four chunks reached ${Math.floor(road.z)} m at ${road.speed.toFixed(1)} m/s; ${road.coins} coins, ${road.powers} powers, MEOW and multiplier ×2`);
  },{profile:{coins:150,mute:true}});
});

if(process.env.CAT_RUNNER_PERF) test("Cat Runner performance: real frame cadence at max speed and mobile DPR 2",{timeout:32_000},async(t)=>{
  await visit(async({page,tap,snap,shot})=>{
    await page.waitForFunction(()=>document.querySelector("canvas").dataset.screen==="home");
    await tap(195,610);
    await page.waitForFunction(()=>window.running.speed===32);
    const {gaps,counts}=await page.evaluate(()=>new Promise(resolve=>{
      const gaps=[],counts=[];
      let last,n=0;
      const sample=(now)=>{
        if(n>35) {
          gaps.push(now-last); counts.push(window.running.entities.length);
        }
        last=now;
        if(++n<=275) requestAnimationFrame(sample);
        else resolve({gaps,counts});
      };
      requestAnimationFrame(sample);
    }));
    const r=await snap();assert.equal(r.speed,32);
    gaps.sort((a,b)=>a-b);
    const p50=gaps[Math.floor(gaps.length*.50)],p95=gaps[Math.floor(gaps.length*.95)];
    t.diagnostic(`${gaps.length} frames at ${r.speed} m/s with ${Math.min(...counts)}–${Math.max(...counts)} pooled objects, mobile DPR 2: median ${p50.toFixed(1)} ms, p95 ${p95.toFixed(1)} ms`);
    assert.ok(p50<=18&&p95<=20,`frame cadence ${p50.toFixed(1)} / ${p95.toFixed(1)} ms`);
    await shot("max-speed");
  },{clock:false,late:true,profile:{mute:true}});
});
