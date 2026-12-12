import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { chromium } from "playwright";
import { watchCanvasText } from "./fixtures/canvas-text.mjs";
import "../games/car-escape/core.js";
import "../games/car-escape/levels.js";

const S=globalThis.CarEscape,L=S.levels,startDate=new Date(2026,3,11,12);
const origin="http://car-escape.test",url=origin+"/games/car-escape/index.html";
const vector=[[-1,0],[1,0],[0,-1],[0,1]];
function center(code,length) {
  const v=code>=25,pos=code%25;
  return [65+52*(pos%5+(v?.5:length/2)),275+52*(Math.floor(pos/5)+(v?length/2:.5))];
}

async function visit(check,fixture,viewport={width:390,height:844}) {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try {
    const page=await browser.newPage({viewport,deviceScaleFactor:2,isMobile:true,hasTouch:true});
    await page.route(origin+"/**",async(route)=>{
      const path=new URL(route.request().url()).pathname;
      await route.fulfill({body:await readFile(new URL(".."+path,import.meta.url)),
        contentType:path.endsWith(".html")?"text/html":path.endsWith(".css")?"text/css":
          path.endsWith(".svg")?"image/svg+xml":"application/javascript"});
    });
    const errors=[];
    page.on("pageerror",(e)=>errors.push(e.message));
    await page.clock.install({time:startDate});
    await page.clock.pauseAt(new Date(startDate.getTime()+1000));
    if(fixture) await page.addInitScript(({key,fixture})=>{
      if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(fixture));
    },{key:S.KEY,fixture});
    await page.goto(url);
    const cv=page.locator("canvas"),rect=await cv.boundingBox(),cdp=await page.context().newCDPSession(page);
    const p=(x,y)=>({x:rect.x+x*rect.width/390,y:rect.y+y*rect.height/820});
    const step=(ms=24)=>page.clock.runFor(ms);
    const tap=async(x,y)=>{ const q=p(x,y); await page.touchscreen.tap(q.x,q.y); await step(); };
    const stat=(name)=>cv.getAttribute("data-"+name);
    const shot=async(name)=>{
      if(process.env.CAR_ESCAPE_SCREENSHOTS) await page.screenshot({clip:rect,path:join(process.env.CAR_ESCAPE_SCREENSHOTS,`car-escape-${name}.png`)});
    };
    const touch=async(type,x,y)=>cdp.send("Input.dispatchTouchEvent",{type,
      touchPoints:x===undefined?[]:[p(x,y)]});
    const slide=async(x,y,d,distance,{cancel=false,preview}={})=>{
      const [dx,dy]=vector[d];
      await touch("touchStart",x,y);
      for(let i=1;i<=5;i++) await touch("touchMove",x+dx*distance*52*i/5,y+dy*distance*52*i/5);
      await step();
      if(preview) await preview();
      await touch(cancel?"touchCancel":"touchEnd"); await step();
    };
    const read=()=>page.evaluate((key)=>JSON.parse(localStorage.getItem(key)),S.KEY);
    const cars=async()=>String(await stat("cars")).split(",").map(Number);
    const announce=()=>page.locator("#announcement").textContent();
    const perform=async(l,action,options)=>{
      const [x,y]=center((await cars())[action.i],l.cars[action.i]);
      if(action.d===4) await tap(x,y);
      else await slide(x,y,action.d,action.to!==undefined&&action.to!==S.OUT?action.distance-.4:action.distance,options);
    };
    const solve=async(l,inspect)=>{
      const start={cars:await cars(),gate:await stat("gate")==="true"},path=S.solve(l,start);
      assert.ok(path);
      let now=start;
      for(const [i,action] of path.entries()) {
        await perform(l,action);
        if(inspect) await inspect(action,i);
        await step(2000);
        now=S.next(now,action);
        assert.deepEqual(await cars(),now.cars,`touch action ${i+1} in level ${l.id}`);
        assert.equal(await stat("gate"),String(now.gate));
      }
      assert.equal(await stat("screen"),"win");
    };
    await step();
    await check({page,tap,stat,shot,step,slide,read,cars,announce,perform,solve,rect});
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
}

test("Car Escape round one: fresh touch play cancels a drag, rebounds, yields on the road, and saves stars",{timeout:65_000},async(t)=>{
  await visit(async({page,tap,stat,shot,step,slide,read,cars,announce,solve})=>{
    const labels=await watchCanvasText(page);
    await shot("home");
    await tap(195,610);
    assert.equal(await stat("screen"),"field");
    await shot("lot");
    const l=L[0], [x,y]=center(l.start[2],l.cars[2]);
    await slide(x,y,0,3,{cancel:true,preview:async()=>{
      assert.ok("前方有障碍 · 松手会弹回" in await labels.read());
      await shot("blocked-preview");
    }});
    assert.equal(await stat("moves"),"0");
    assert.equal(await stat("motion"),"");
    await slide(x,y,0,3);
    assert.equal(await stat("motion"),"bump");
    assert.match(await announce(),/弹回原位/);
    await step(135);
    await shot("rebound");
    await step(410);
    assert.equal(await stat("moves"),"0");
    assert.deepEqual(await cars(),l.start);
    const waits=new Set();
    await solve(l,async(action)=>{
      if(action.to!==S.OUT) return;
      for(let ms=0;ms<750;ms+=38) {
        const traffic=await stat("traffic");
        if(traffic) {
          const text=traffic==="walk"?"停车礼让 · 行人先过":"停车等候 · 来车先过";
          assert.ok(text in await labels.read());
          if(!waits.size) await shot("yield");
          waits.add(traffic);
          break;
        }
        await step(38);
      }
    });
    assert.deepEqual([...waits].sort(),["car","walk"]);
    assert.equal((await read()).stars[1],3);
    await shot("win");
    await tap(195,449);
    await tap(96,699);
    const second=L[1],[xx,yy]=center(second.start[0],second.cars[0]);
    await slide(xx,yy,2,1);
    assert.equal(await stat("moves"),"0","crane selection must not activate for a swipe");
    await tap(xx,yy);
    assert.equal(await stat("motion"),"lift");
    await step(520);
    assert.equal((await cars())[0],S.OUT);
    await tap(280,699);
    assert.deepEqual(await cars(),second.start);
    await tap(96,699);
    await tap(xx,yy);
    assert.deepEqual(await cars(),second.start,"undo does not refund the crane");
    await solve(second);
    assert.equal((await read()).stars[2],1);
    await page.reload(); await step();
    assert.equal(await stat("screen"),"home");
    assert.deepEqual((await read()).stars,{"1":3,"2":1});
    t.diagnostic(`intro completed at par; canceled drag and rebound used 0 steps; observed road wait: ${[...waits].join(", ")}`);
  });
});

test("Car Escape: touch doubles the speed of a traffic-free rebound",async()=>{
  await visit(async({tap,stat,step,slide,announce})=>{
    await tap(195,610);
    const [x,y]=center(L[0].start[2],L[0].cars[2]);
    await slide(x,y,0,3);
    await step(170);
    assert.equal(await stat("motion"),"bump");
    await step(400);
    await tap(253,55);
    assert.match(await announce(),/移车动画 2 倍速/);
    await slide(x,y,0,3);
    await step(170);
    assert.equal(await stat("motion"),"");
    assert.equal(await stat("moves"),"0");
  },undefined,{width:375,height:667});
});

test("Car Escape: ordinary drags stop at the last slot or leave the lot; short-screen pause and mute respond at 21px",async()=>{
  await visit(async({tap,stat,slide,step,cars,rect,read})=>{
    await tap(336,55+21*820/rect.height);
    assert.equal((await read()).mute,true);
    await tap(195,610);
    const l=L[0];
    await tap(334,55+21*820/rect.height);
    assert.equal(await stat("screen"),"pause");
    await tap(195,411);
    await slide(...center(l.start[1],2),0,120*390/(rect.width*52));
    assert.equal((await cars())[1],16);
    assert.equal(await stat("moves"),"1");
    await step(400);
    await slide(...center(l.start[0],2),2,130*390/(rect.width*52));
    assert.equal((await cars())[0],S.OUT);
  },undefined,{width:375,height:667});
});

test("Car Escape: covered turntables stay labeled and explain non-anchor taps",async()=>{
  await visit(async({page,tap,stat,step,slide,announce})=>{
    const labels=await watchCanvasText(page);
    const levels=[29,30,32,33,34,35,36,37,38,39,40];
    for(const id of levels) {
      await labels.clear();
      await tap(111,680);
      const l=L[id-1];
      if(l.district===4) await tap(80,742);
      await tap(190,241+(id-1)%7*69);
      assert.equal(await stat("screen"),"field");
      if(id===32) {
        await slide(...center(l.start[2],l.cars[2]),2,1);
        await step(400);
      }
      assert.ok("↻" in await labels.read(),`level ${id} turntable overlay`);
      if(id===32) {
        await tap(...center(l.start[2]-5,2));
        assert.match(await announce(),/左端或上端/);
      }
      await tap(334,55); await tap(260,479); await tap(54,55);
    }
  },{stars:{41:3},mute:true});
});

test("Car Escape round two: touch solves the final level, exercises gate and turntable, timeout, daily and shop",{timeout:100_000},async(t)=>{
  await visit(async({page,tap,stat,shot,step,read,cars,announce,perform,solve})=>{
    await tap(195,613);
    const l=L.at(-1);
    assert.deepEqual(await cars(),l.start);
    const blocked=l.start.flatMap((_,i)=>[0,1,2,3].map(d=>{
      const action=S.move(l,S.initial(l),i,d,4);
      return {i,d,...action,distance:(action.bump??0)+1};
    }));
    const oneWay=blocked.find((a)=>a.why==="oneway"),gate=blocked.find((a)=>a.why==="gate");
    assert.ok(oneWay&&gate);
    await perform(l,oneWay);
    assert.match(await announce(),/单向通行/);
    await step(390);
    await perform(l,gate);
    assert.match(await announce(),/闸门关闭/);
    await step(390);
    assert.equal(await stat("moves"),"0");
    await tap(332,55);
    const remaining=await stat("seconds");
    await step(4000);
    assert.equal(await stat("seconds"),remaining);
    await tap(195,415);
    await step(61_000);
    assert.equal(await stat("screen"),"lose");
    assert.match(await announce(),/时间用完/);
    await shot("timeout");
    await tap(123,531);
    assert.deepEqual(await cars(),l.start);
    const route=S.solve(l);
    const back={i:route[0].i,d:0,distance:2};
    for(let i=0;i<2;i++) {
      await perform(l,route[0]); await step(260);
      await perform(l,back); await step(260);
    }
    assert.deepEqual(await cars(),l.start);
    for(const action of route.slice(0,l.limit-4)) {
      await perform(l,action); await step(2000);
    }
    assert.equal(await stat("screen"),"lose");
    assert.match(await announce(),/步数用完/);
    await tap(123,531);
    await solve(l,async(action)=>{
      if(action.d===4) {
        assert.equal(await stat("motion"),"turn");
        await step(120);
        await shot("turntable");
      }
      if(await stat("gate")==="true"&&await stat("moves")==="4") await shot("gate");
    });
    assert.equal(await stat("moves"),"10");
    assert.equal((await read()).stars[42],3);
    await shot("final");
    await tap(257,533);
    assert.equal(await stat("screen"),"select");
    await tap(54,55);
    await tap(272,673);
    await tap(298,242);
    assert.equal((await read()).skin,0);
    await tap(300,390);
    const equipped=await read();
    assert.equal(equipped.skin,1);
    assert.equal(equipped.coins,35);
    await shot("shop");
    await tap(54,56);
    const date=S.dateKey(startDate),daily=L[S.dailyIndex(date,L.length)];
    await tap(195,742);
    assert.deepEqual(await cars(),daily.start);
    await solve(daily);
    assert.equal((await read()).daily[date],3);
    await page.reload(); await step();
    assert.equal((await read()).skin,1);
    assert.equal((await read()).daily[date],3);
    t.diagnostic(`level 42 cleared in ${l.par} touch moves; daily reused level ${daily.id} in ${daily.par} moves; skin and daily record survived reload`);
  },{stars:{41:3},coins:75,mute:true});
});
