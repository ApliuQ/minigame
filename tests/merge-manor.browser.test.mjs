import assert from "node:assert/strict";
import { join } from "node:path";
import test from "node:test";
import { chromium } from "playwright";
import "../games/merge-manor/core.js";

const M=globalThis.MergeManor;
const url=new URL("../games/merge-manor/index.html",import.meta.url).href;
const key="pocket-arcade:merge-manor:v1";
const pos=(i)=>[45+(i%7)*50,236+Math.floor(i/7)*50];
const at=Date.UTC(2026,11,5,12);

async function visit(check,fixture) {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
    const cv=page.locator("canvas");
    const errors=[];
    page.on("pageerror",(e)=>errors.push(e.message));
    await page.clock.install({time:at});
    await page.clock.pauseAt(at+1000);
    if(fixture) await page.addInitScript(({key,fixture})=>{
      if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(fixture));
    },{key,fixture});
    await page.goto(url);
    await page.clock.runFor(50);
    const rect=await cv.boundingBox();
    const p=(x,y)=>({x:rect.x+x*rect.width/390,y:rect.y+y*rect.height/820});
    const cdp=await page.context().newCDPSession(page);
    const tap=async(x,y)=>{ const q=p(x,y); await page.touchscreen.tap(q.x,q.y); await page.clock.runFor(48); };
    const touch=(type,point)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:point?[p(...point)]:[]});
    const drag=async(from,to)=>{
      await touch("touchStart",from);
      for(let n=1;n<=4;n++) await touch("touchMove",from.map((v,i)=>v+(to[i]-v)*n/4));
      await touch("touchEnd");
      await page.clock.runFor(48);
    };
    const state=()=>page.evaluate((k)=>JSON.parse(localStorage.getItem(k)),key);
    const notice=()=>page.locator("#announcement").textContent();
    const shot=async(name)=>{
      const dir=process.env.MERGE_MANOR_SCREENSHOTS;
      if(dir) await page.screenshot({clip:rect,path:join(dir,`merge-manor-${name}.png`)});
    };
    await tap(195,578);
    assert.equal(await cv.getAttribute("data-screen"),"board");
    await check({page,cv,tap,drag,touch,state,notice,shot});
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
}

test("Merge Manor: emergency supply and reward overflow survive the touch UI",{timeout:25_000},async()=>{
  await visit(async({tap,state,notice,shot})=>{
    await shot("order-guide");
    await tap(326,681);
    assert.match(await notice(),/应急补给/);
    assert.equal((await state()).energy,M.AID);
    await tap(62,681);
    await shot("repair-guide");
    await tap(102,763);
    assert.match(await notice(),/\+12 体力/);
    await tap(277,763);
    assert.match(await notice(),/\+16 体力/);
    assert.equal((await state()).energy,M.AID+M.DAILY+M.CHEST);
  },{...M.create(at),done:13,energy:0,board:Array(63).fill(0),chests:1});
});

test("Merge Manor round 1: touch merge, deliver, restore, organize, and reload from a fresh start",{timeout:45_000},async()=>{
  await visit(async({page,cv,tap,drag,touch,state,notice,shot})=>{
    await tap(327,681);
    assert.match(await notice(),/金框/);
    await touch("touchStart",pos(16));
    await touch("touchMove",pos(17));
    await page.clock.runFor(32);
    await shot("drag");
    await touch("touchEnd");
    await page.clock.runFor(100);
    await shot("merge");
    assert.equal((await state()).board[17],2);
    await drag(pos(24),pos(25));
    await tap(110,173); await tap(311,173);
    assert.equal((await state()).stars,2);
    await tap(60,681); await tap(103,719);
    assert.equal((await state()).done,1);
    await page.clock.runFor(260);
    await shot("repair-frame");
    await page.clock.runFor(620);
    await shot("repair");
    await tap(108,763); assert.match(await notice(),/收到每日包裹/);
    await tap(108,763); assert.match(await notice(),/已经领取/);
    await tap(280,719);
    await tap(69,720); await tap(69,720);
    assert.match(await notice(),/正在休息/);
    await touch("touchStart",pos(0)); await touch("touchMove",[380,780]); await touch("touchCancel");
    assert.equal((await state()).board[0],1);
    await drag(pos(0),[155,681]);
    assert.deepEqual((await state()).bag,[1]);
    await tap(155,681); await tap(190,470);
    assert.equal((await state()).slots,7);
    await tap(65,350); await tap(194,519);
    await drag(pos(0),[237,681]);
    assert.equal(await cv.getAttribute("data-modal"),"sell");
    await tap(271,450);
    assert.equal((await state()).board[0],1);
    await drag(pos(0),[237,681]); await tap(110,450);
    assert.equal((await state()).board[0],0);
    await tap(348,50); await tap(296,50);
    assert.equal(await cv.getAttribute("data-modal"),"pause");
    await tap(195,410);
    await page.reload(); await page.clock.runFor(50); await tap(195,578);
    const saved=await state();
    assert.equal(saved.done,1);
    assert.equal(saved.slots,7);
    assert.equal(saved.mute,true);
  });
});

test("Merge Manor round 2: full board, offline recovery, final two orders and celebration",{timeout:45_000},async()=>{
  const fixture=M.create(at-2*M.REFILL);
  fixture.done=14; fixture.energy=0; fixture.chests=1;
  fixture.board.fill(8);
  fixture.board.splice(0,4,31,31,47,47);
  fixture.bag=[1];
  await visit(async({page,cv,tap,drag,state,notice,shot})=>{
    await tap(304,757);
    assert.match(await notice(),/棋盘满/);
    await tap(155,681); await tap(66,350);
    assert.match(await notice(),/棋盘已满/);
    await tap(194,519);
    await drag(pos(0),pos(1)); await drag(pos(2),pos(3));
    await tap(304,757);
    assert.equal((await state()).energy,1);
    await tap(110,173); await tap(311,173);
    await tap(60,681); await tap(105,719);
    assert.equal(await cv.getAttribute("data-repaired"),"15");
    await page.clock.runFor(900);
    await shot("final");
    await tap(278,762);
    assert.equal((await state()).energy,17);
    await tap(278,719);
    await tap(296,50); await tap(193,463);
    assert.equal(await cv.getAttribute("data-screen"),"home");
    await tap(195,578);
    assert.equal(await cv.getAttribute("data-repaired"),"15");
  },fixture);
});
