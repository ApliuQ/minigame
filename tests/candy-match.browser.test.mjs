import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { chromium } from "playwright";
import S from "../games/candy-match/core.js";
import { choose } from "./fixtures/candy-player.mjs";
import { watchCanvasText } from "./fixtures/canvas-text.mjs";

const url=new URL("../games/candy-match/index.html",import.meta.url).href;
const savedKey="pocket-arcade:candy-match:v1";
const tests=[
  { name:"opening six goal types",levels:[1,2,3,4,5,6],suffix:"early" },
  { name:"late goals, double jelly and delivery",levels:[31,32,33,34,36,37,40],suffix:"late" },
];
const origin=(i)=>[41+S.col(i)*44,231+S.row(i)*44];

async function harness(browser){
  const page=await browser.newPage({ viewport:{ width:390,height:844 },deviceScaleFactor:2,isMobile:true,hasTouch:true });
  const errors=[],at=Date.UTC(2026,11,5,12);
  page.on("pageerror",(e)=>errors.push(e.message));
  page.on("console",(m)=>{ if (m.type()==="error") errors.push(m.text()); });
  await page.clock.install({ time:at }); await page.clock.pauseAt(at+1000); await page.goto(url); await page.clock.runFor(65);
  const c=page.locator("canvas"),rect=await c.boundingBox(),cdp=await page.context().newCDPSession(page);
  const pos=(x,y)=>({ x:rect.x+x*rect.width/390,y:rect.y+y*rect.height/820 });
  const get=(attr)=>c.getAttribute(`data-${attr}`);
  const tap=async(x,y)=>{ const p=pos(x,y); await page.touchscreen.tap(p.x,p.y); await page.clock.runFor(20); };
  const swipe=async(a,b,preview)=>{
    const p=pos(...origin(a)),q=pos(...origin(b));
    await cdp.send("Input.dispatchTouchEvent",{ type:"touchStart",touchPoints:[p] });
    await cdp.send("Input.dispatchTouchEvent",{ type:"touchMove",touchPoints:[q] });
    if (preview) { await page.clock.runFor(35); await preview(); }
    await cdp.send("Input.dispatchTouchEvent",{ type:"touchEnd",touchPoints:[] });
    await page.clock.runFor(20);
  };
  const shot=async(name)=>{
    const dir=process.env.CANDY_MATCH_SCREENSHOTS;
    if (dir) await page.screenshot({ clip:rect,path:join(dir,`candy-match-${name}.png`) });
  };
  const start=async(n)=>{
    await page.evaluate(({ n,key })=>{
      const stars=Object.fromEntries(Array.from({ length:n-1 },(_,i)=>[i+1,2]));
      localStorage.setItem(key,JSON.stringify({ stars,mute:false }));
    },{ n,key:savedKey });
    await page.reload(); await page.clock.runFor(60); await tap(195,518);
    assert.equal(await get("level"),String(n));
  };
  const runFor=async(ms)=>{ await page.clock.runFor(ms); };
  const skip=async(ms)=>{ await page.clock.fastForward(ms); };
  const finish=async()=>{
    for (let i=0;i<75&&await get("animation")!=="idle";i++) await skip(640);
    assert.equal(await get("animation"),"idle");
  };
  const wait=async(kind)=>{
    for (let i=0;i<310;i++) { if (await get("animation")===kind) return true; if (await get("animation")==="idle") return false; await skip(38); }
    return false;
  };
  return { page,c,tap,swipe,start,shot,get,runFor,skip,finish,wait,errors };
}

test("Candy Match: the speed control halves the opening swap animation",async()=>{
  const browser=await chromium.launch({ executablePath:process.env.CHROMIUM_PATH||undefined });
  try {
    const h=await harness(browser),{ a,b }=choose(S.create(1));
    await h.start(1);
    await h.swipe(a,b);
    await h.runFor(78);
    assert.equal(await h.get("animation"),"swap");
    await h.start(1);
    await h.tap(221,52);
    await h.swipe(a,b);
    await h.runFor(78);
    assert.notEqual(await h.get("animation"),"swap");
    assert.deepEqual(h.errors,[]);
  } finally { await browser.close(); }
});

for (const scenario of tests) test(`Candy Match touch tour: ${scenario.name}`,{ timeout:180000 },async(t)=>{
  const browser=await chromium.launch({ executablePath:process.env.CHROMIUM_PATH||undefined });
  try {
    const h=await harness(browser),orders=[];
    for (const n of scenario.levels) {
      let r=S.create(n);
      await h.start(n);
      if (n===1) {
        await h.skip(5090); assert.equal(await h.get("hint"),"true"); await h.shot("hint");
        const bad=S.possible(r);
        const row0=Array.from({ length:7 },(_,i)=>[i,i+1]).find(([a,b])=>!bad.some(([x,y])=>x===a&&y===b));
        assert.ok(row0); await h.swipe(...row0); assert.equal(await h.get("animation"),"swap");
        await h.runFor(188); assert.equal(await h.get("animation"),"swap"); await h.finish();
        assert.equal(Number(await h.get("moves")),r.moves);
      }
      if (n===3) await h.shot("jelly");
      if (n===31) await h.shot("double-jelly");
      if (n===37) await h.shot("chocolate");
      while (r.phase==="play") {
        const { a,b,next }=choose(r);
        await h.swipe(a,b,n===31&&r.movesUsed===0?async()=>{
          assert.equal(await h.get("preview"),String(b)); await h.shot("drag-preview");
        }:null);
        assert.equal(await h.get("animation"),"swap");
        if (r.movesUsed===0&&(n===1||n===31)) {
          const tag=n===1?"early":"late";
          await h.runFor(48); await h.shot(`${tag}-swap`);
          assert.ok(await h.wait("burst")); await h.runFor(54); await h.shot(`${tag}-burst`);
          assert.ok(await h.wait("fall")); await h.runFor(80); await h.shot(`${tag}-fall`);
        }
        if (r.level.type==="cherry"&&next.delivered>r.delivered) {
          assert.ok(await h.wait("delivery")); await h.shot(`${scenario.suffix}-cherry`);
        }
        if (next.phase==="won"&&n===1) { assert.ok(await h.wait("party")); await h.shot("party"); }
        await h.finish(); r=next;
        assert.equal(Number(await h.get("moves")),r.moves);
      }
      assert.equal(r.phase,"won"); assert.equal(await h.get("screen"),"won");
      orders.push(`${n}:${r.movesUsed}`);
      if (n===40) await h.shot("final-order");
      if (n===1) {
        await h.shot("result");
        const progress=await h.page.evaluate((k)=>JSON.parse(localStorage.getItem(k)),savedKey);
        assert.equal(progress.stars[1],S.stars(r));
        await h.tap(195,511); assert.equal(await h.get("screen"),"map"); await h.shot("map");
      }
    }
    t.diagnostic(`${scenario.suffix} touch clear, level:moves ${orders.join(" ")}`);
    assert.deepEqual(h.errors,[]);
  } finally { await browser.close(); }
});

test("Candy Match real touch tools, a lost run, pause, and special pair effects",{ timeout:110000 },async()=>{
  const browser=await chromium.launch({ executablePath:process.env.CHROMIUM_PATH||undefined });
  try {
    const h=await harness(browser);
    await h.start(8);
    let r=S.create(8);
    while (r.phase==="play") {
      const { a,b,next }=choose(r,"waste"); await h.swipe(a,b); await h.finish(); r=next;
    }
    assert.equal(await h.get("screen"),"out"); await h.shot("out");
    await h.tap(195,393); assert.equal(await h.get("screen"),"ad");
    await h.runFor(770); assert.equal(await h.get("screen"),"field"); assert.equal(await h.get("moves"),"5");
    assert.ok(S.more(r));
    await h.page.evaluate(()=>{
      Object.defineProperty(document,"hidden",{ value:true,configurable:true }); document.dispatchEvent(new Event("visibilitychange"));
    });
    await h.runFor(48); assert.equal(await h.get("screen"),"pause");
    await h.page.evaluate(()=>{ delete document.hidden; });
    await h.tap(195,328);
    const labels=await watchCanvasText(h.page);
    const piece=r.board.findIndex((p)=>p&&p.s!=="cherry");
    await h.tap(74,665);
    await h.swipe(piece,piece+S.COL);
    assert.equal(await h.get("animation"),"idle");
    assert.ok("棒棒糖锤 · 1" in await labels.read());
    await h.tap(...origin(piece)); await h.finish();
    assert.ok(S.hammer(r,piece));
    assert.equal(await h.get("moves"),"5");
    await labels.clear();
    await h.tap(195,665); await h.swipe(0,1);
    assert.equal(await h.get("animation"),"idle");
    assert.ok("交换手套 · 1" in await labels.read());
    await h.tap(...origin(0)); await h.tap(...origin(1)); await h.finish();
    assert.ok(S.play(r,0,1,true));
    assert.equal(await h.get("moves"),"5");
    await labels.clear();
    while (r.phase==="play") {
      const { a,b,next }=choose(r,"waste"); await h.swipe(a,b); await h.finish(); r=next;
    }
    assert.equal(await h.get("screen"),"out");
    const used=await labels.read();
    assert.ok("本局补步已使用" in used);
    assert.ok(!("再试一次，或者补充五步" in used));
    await h.shot("refill-used");
    await h.start(5);
    r=S.create(5);
    const growth=S.possible(r).find(([a,b])=>{
      S.play(r,a,b);
      const spreads=r.frames.some((f)=>f.kind==="spread");
      r=S.create(5);
      return spreads;
    });
    assert.ok(growth); await h.swipe(...growth);
    assert.ok(await h.wait("spread")); await h.shot("spread"); await h.finish();
    await h.page.evaluate(()=>{
      const S=globalThis.CandyMatch,base=S.create;
      S.create=(n)=>{
        const r=base(n);
        r.board[35]={ c:0,s:"h" }; r.board[36]={ c:1,s:"pack" };
        return r;
      };
    });
    await h.tap(279,52); await h.tap(195,392);
    await h.swipe(35,36);
    assert.ok(await h.wait("burst")); await h.runFor(67); await h.shot("special");
    assert.deepEqual(h.errors,[]);
  } finally { await browser.close(); }
});
