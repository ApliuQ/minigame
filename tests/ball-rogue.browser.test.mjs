import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { chromium } from "playwright";
import S from "../games/ball-rogue/core.js";
import { watchCanvasText } from "./fixtures/canvas-text.mjs";

const url=new URL("../games/ball-rogue/index.html",import.meta.url).href;
const shots=process.env.BALL_ROGUE_SCREENSHOTS,key="pocket-arcade:ball-rogue:v1";

test("Ball Rogue: touch controls, saved shop, and first Boss cleared by aimed volleys",{ timeout:150000 },async(t)=>{
  const browser=await chromium.launch({ executablePath:process.env.CHROMIUM_PATH||undefined });
  try {
    const page=await browser.newPage({ viewport:{ width:390,height:844 },deviceScaleFactor:2,isMobile:true,hasTouch:true });
    const errors=[];
    page.on("pageerror",(e)=>errors.push(e.message));
    page.on("console",(m)=>{ if (m.type()==="error") errors.push(m.text()); });
    const time=Date.UTC(2026,11,5,12);
    await page.clock.install({ time }); await page.clock.pauseAt(time+1000);
    const raw=await readFile(new URL("core.js",url),"utf8");
    await page.route("**/core.js",(route)=>route.fulfill({ contentType:"application/javascript",body:`${raw}
      { const create = Rogue.create; Rogue.create = (p) => globalThis.played = create(p,991); }` }));
    await page.goto(url); await page.clock.runFor(60);
    const canvas=page.locator("canvas"),area=await canvas.boundingBox();
    const point=(x,y)=>({ x:area.x+x*area.width/390,y:area.y+y*area.height/820 });
    const screen=()=>canvas.getAttribute("data-screen");
    const snap=()=>page.evaluate(()=>{ const { random,...r }=globalThis.played; return r; });
    const cdp=await page.context().newCDPSession(page);
    const touch=(type,x,y)=>cdp.send("Input.dispatchTouchEvent",{ type,touchPoints:type==="touchEnd" ? [] : [point(x,y)] });
    async function tap(x,y) { const p=point(x,y); await page.touchscreen.tap(p.x,p.y); await page.clock.runFor(45); }
    async function shot(name) { if (shots) await page.screenshot({ clip:area,path:join(shots,`ball-rogue-${name}.png`) }); }
    async function fire(x,dx=0,preview=false) {
      await touch("touchStart",x,674);
      if (preview) {
        await touch("touchMove",x+140,624); await page.clock.runFor(34); await shot("aim");
      }
      for (let i=1;i<=4;i++) await touch("touchMove",x+dx*i/4,674-45*i);
      await touch("touchEnd"); await page.clock.runFor(80);
      assert.equal((await snap()).phase,"fire");
    }
    await tap(195,527); assert.equal(await screen(),"field");
    t.diagnostic(`reproduction seed: ${(await snap()).seed}`);
    assert.equal((await snap()).seed,991);
    await tap(250,69);
    assert.match(await page.locator("#announcement").textContent(),/2 倍速/);
    await tap(250,69);
    assert.match(await page.locator("#announcement").textContent(),/4 倍速/);
    await fire(195,0,true);
    await page.clock.runFor(190);
    assert.ok((await snap()).time>.65);
    await shot("volley");
    await page.evaluate(()=>{
      Object.defineProperty(document,"hidden",{ value:true,configurable:true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.runFor(30); assert.equal(await screen(),"pause");
    const paused=(await snap()).time; await page.clock.fastForward(25000);
    assert.equal((await snap()).time,paused);
    await page.evaluate(()=>{ delete document.hidden; });
    await tap(195,346);
    await page.clock.runFor(4800);
    assert.equal((await snap()).count,8);
    for (let turn=2;turn<=5;turn++) {
      const r=await snap(),target=r.rings.find((b)=>b.row===0)??r.rings[0];
      const dx=target ? (45+target.col*50-r.x)*180/(674-(205+target.row*50)) : 0;
      await fire(r.x,dx);
      await page.clock.runFor(4750);
    }
    assert.equal(await screen(),"relic");
    await shot("relic");
    const id=(await snap()).options[0];
    await tap(195,329); assert.equal((await snap()).relics[id],1);
    await fire((await snap()).x);
    await tap(300,726);
    assert.equal((await snap()).turn,7);
    for (let i=0;i<10 && await screen()!=="result";i++) {
      if (await screen()==="relic") await tap(195,329);
      const { x }=await snap();
      await fire(x,x<195 ? 138 : -138);
      await tap(300,726);
    }
    const ended=await snap();
    assert.equal(await screen(),"result");
    await page.reload(); await page.clock.runFor(70);
    assert.equal(await screen(),"home");
    const p=await page.evaluate((k)=>JSON.parse(localStorage.getItem(k)),key);
    assert.equal(p.best,ended.turn); assert.equal(p.coins,ended.coins); assert.ok(p.coins>=5);
    await tap(195,592); assert.equal(await screen(),"shop");
    await tap(282,130);
    await tap(303,264);
    const active=await page.evaluate((k)=>JSON.parse(localStorage.getItem(k)).active,key);
    assert.deepEqual(active,p.coins>=15 ? ["magnet"] : []);
    await tap(195,707); await tap(195,655);
    await page.waitForURL(new URL("../../index.html",url).href);
    await page.goto(url);
    await page.evaluate((k)=>localStorage.removeItem(k),key);
    await page.reload(); await page.clock.runFor(70);
    await tap(195,527);
    await tap(250,69); await tap(250,69);
    for (let turn=1;turn<=30;turn++) {
      const before=await snap();
      assert.equal(before.turn,turn);
      if (before.phase==="relic") {
        const options=before.options;
        const slot=options.findIndex((id)=>["quiver","pierce","split","flame"].includes(id));
        await tap(195,329+Math.max(0,slot)*111);
      }
      const r=await snap();
      if (turn===25) { assert.ok(r.bricks.some((b)=>b.type==="boss")); await shot("boss"); }
      let best=-Infinity,aim=0;
      for (let dx=-187;dx<=187;dx+=11) {
        const sim={ ...r,bricks:r.bricks.map((b)=>({...b})),rings:r.rings.map((b)=>({...b})),events:[],random:()=>.6 };
        S.shoot(sim,S.direction(dx,-100));
        for (let i=0;i<2400&&sim.phase==="fire";i++) S.step(sim);
        const score=(sim.coins-r.coins)*.7+(sim.count-r.count)*3+sim.combo*.17
          -sim.bricks.reduce((n,b)=>n+(b.type==="boss"?b.hp*4:0),0)
          -sim.bricks.reduce((n,b)=>n+b.hp*(b.row/4)**3,0)-(sim.phase==="lost"?1e4:0);
        if (score>best) { best=score; aim=dx; }
      }
      await touch("touchStart",195,696);
      await touch("touchMove",195+aim,596);
      await touch("touchEnd");
      await page.clock.runFor(80);
      for (let i=0;i<26&&(await snap()).phase==="fire";i++) await page.clock.runFor(250);
      const after=await snap();
      assert.notEqual(after.phase,"lost",`turn ${turn}`);
      if (after.turn>25&&!after.bricks.some((b)=>b.type==="boss")) break;
    }
    const final=await snap();
    assert.ok(final.turn>=26); assert.ok(!final.bricks.some((b)=>b.type==="boss"));
    t.diagnostic(`${final.turn-1} touch volleys reached turn ${final.turn} without a Boss brick`);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});

test("Ball Rogue: short-screen HUD edges and aggregated feedback leave brick HP visible",async()=>{
  const browser=await chromium.launch({ executablePath:process.env.CHROMIUM_PATH||undefined });
  try {
    const page=await browser.newPage({ viewport:{width:375,height:667},isMobile:true,hasTouch:true });
    const time=Date.UTC(2026,11,5,12);
    await page.clock.install({time}); await page.clock.pauseAt(time+1000);
    const raw=await readFile(new URL("core.js",url),"utf8");
    await page.route("**/core.js",route=>route.fulfill({contentType:"application/javascript",body:`${raw}
      const create=Rogue.create;
      Rogue.create=(p)=>globalThis.played=create(p,991);`}));
    await page.goto(url); await page.clock.runFor(65);
    const canvas=page.locator("canvas");
    const tap=async(x,y,offset=0)=>{
      const r=await canvas.boundingBox();
      await page.touchscreen.tap(r.x+x*r.width/390,r.y+y*r.height/820+offset);
      await page.clock.runFor(40);
    };
    await tap(195,592,-21);
    assert.equal(await canvas.getAttribute("data-screen"),"shop");
    await tap(195,707);
    await tap(195,527);
    await tap(245,69.5,-21);
    assert.match(await page.locator("#announcement").textContent(),/2 倍速/);
    await tap(297,69.5,-21);
    assert.equal(await canvas.getAttribute("data-screen"),"pause");
    await tap(195,346);
    await tap(347,69.5,-21);
    assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).mute,key),true);
    const labels=await watchCanvasText(page);
    await page.evaluate(()=>{
      const r=played;
      r.bricks.length=0;
      Rogue.addBrick(r,3,2,"normal",79);
      r.combo=25;
      for(let i=0;i<5;i++) r.events.push({type:"break",x:195,y:305,kind:"gem",gain:2},{type:"ring",x:195,y:305},{type:"hit",x:195,y:305,combo:5*(i+1)});
    });
    await tap(245,69.5);
    const drawn=await labels.read();
    assert.ok("+10 ◆   ·   +5 弹珠" in drawn);
    assert.ok("79" in drawn && "连击 ×25" in drawn);
    assert.ok(!("+1 弹珠" in drawn) && !("25 连击" in drawn));
    if(shots) await page.screenshot({clip:await canvas.boundingBox(),path:join(shots,"ball-rogue-feedback.png")});
  } finally { await browser.close(); }
});
