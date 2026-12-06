import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import "../games/car-escape/core.js";
import "../games/car-escape/levels.js";

const origin="http://arcade-saves.test";
const entries={
  "ball-rogue":{start:[195,526],mute:[347,69],progress:{best:6,coins:27}},
  "beat-cat":{mute:[342,58],progress:{unlocked:4,best:Array.from({length:24},(_,i)=>
    i<9&&i%3===0?{score:1000000,grade:"S",full:true}:null)}},
  "block-blast":{mute:[342,50],progress:{best:125,cleared:[0]}},
  "candy-match":{mute:[341,52],progress:{stars:{1:3}}},
  "car-escape":{mute:[336,55],progress:{stars:{1:3},coins:30}},
  "cat-runner":{mute:[334,55],progress:{best:315,coins:27}},
  "cat-tile":{mute:[344,50],progress:{levels:{1:3}}},
  "deep-fishing":{mute:[340,99],progress:{coins:48,deepest:139,seen:{0:1,1:1}}},
  "hole-city":{mute:[345,43],progress:{best:125,coins:27}},
  "merge-manor":{start:[195,577],screen:"board",mute:[348,50],progress:{coins:62,done:1}},
  "save-doge":{start:[195,525],mute:[345,73],progress:{stars:{1:3}}},
  "screw-jam":{mute:[343,44],progress:{best:{1:3}}},
  "sky-stack":{start:[195,526],mute:[335,83],progress:{best:8,coins:12,blocks:["sorbet","mint"],block:"mint"}},
  "snake-io":{start:[195,515],mute:[340,56],progress:{best:3048,coins:24,skin:"peach",hat:"leaf"}},
  "star-merge":{mute:[352,55],progress:{best:60,highest:3}},
  "tea-shop":{mute:[347,42],progress:{coins:48,stars:{1:1}}},
  "tiny-survivor":{mute:[344,50],progress:{coins:55,best:144,unlocked:["chick","bunny"],hero:"bunny"}},
  "veggie-defense":{mute:[346,43],progress:{stars:{1:3}}},
};
let browser;
before(async()=>{browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});});
after(async()=>{await browser?.close();});

for(const [id,{start,screen="field",mute,progress}] of Object.entries(entries)) {
  test(`Shared saves: ${id} preserves a progress transaction across a stale setting change`,{timeout:12000},async()=>{
    const context=await browser.newContext({viewport:{width:375,height:667},isMobile:true,hasTouch:true});
    try {
      await context.route(origin+"/**",async(route)=>{
        const path=new URL(route.request().url()).pathname;
        const body=await readFile(new URL(`..${path}`,import.meta.url));
        await route.fulfill({body:path==="/shared/arcade.js"?`${body}
          { const register=PocketArcade.saveStore;
            PocketArcade.saveStore=(key,normalize,refresh)=>{
              window.boundSaveKey=key;
              window.transactSave=register(key,normalize,(next)=>{window.boundProfile=next;refresh(next);});
              return window.transactSave;
            };
          }`:body,contentType:path.endsWith(".html")?"text/html":path.endsWith(".css")?"text/css":
          path.endsWith(".svg")?"image/svg+xml":"application/javascript"});
      });
      const entry=`${origin}/games/${id}/index.html`,a=await context.newPage(),b=await context.newPage();
      await b.addInitScript(()=>addEventListener("storage",(event)=>event.stopImmediatePropagation(),true));
      for(const page of [a,b]) {
        await page.goto(entry);
        await page.waitForFunction(()=>Boolean(window.transactSave));
        await page.locator('canvas[data-game-state="ready"]').waitFor();
      }
      const box=await b.locator("canvas").boundingBox();
      const tap=([x,y],page=b)=>page.touchscreen.tap(box.x+x*box.width/390,box.y+y*box.height/820);
      const expected={...progress,mute:true};
      if(id==="car-escape") {
        await a.bringToFront();
        await tap([195,610],a);
        const canvas=a.locator('canvas[data-screen="field"]');
        await canvas.waitFor();
        const S=globalThis.CarEscape,l=S.levels[0],cdp=await context.newCDPSession(a);
        const vectors=[[-1,0],[1,0],[0,-1],[0,1]];
        let state=S.initial(l);
        for(const action of S.solve(l)) {
          const code=state.cars[action.i],v=code>=25,pos=code%25,length=l.cars[action.i];
          const x=65+52*(pos%5+(v?.5:length/2)),y=275+52*(Math.floor(pos/5)+(v?length/2:.5));
          const [dx,dy]=vectors[action.d];
          const move=(type,x,y)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:x===undefined?[]:
            [{x:box.x+x*box.width/390,y:box.y+y*box.height/820}]});
          await move("touchStart",x,y);
          await move("touchMove",x+dx*52*action.distance,y+dy*52*action.distance);
          await move("touchEnd");
          state=S.next(state,action);
          await a.waitForFunction((cars)=>{
            const cv=document.querySelector("canvas");
            return cv.dataset.cars===cars&&!cv.dataset.motion;
          },state.cars.join(","));
        }
        await a.waitForFunction(()=>window.boundProfile?.coins===30);
      }
      if(id==="merge-manor") {
        await a.bringToFront();
        await tap(start,a); await a.locator('canvas[data-screen="board"]').waitFor();
        for(const [x,y] of [[145,336],[195,336],[195,386],[245,386]]) await tap([x,y],a);
        await tap([110,152],a); await tap([311,173],a);
        await a.waitForFunction(()=>window.boundProfile?.stars===2);
        await tap([60,681],a); await a.locator('canvas[data-screen="manor"]').waitFor();
        await tap([103,719],a); await a.waitForFunction(()=>window.boundProfile?.done===1);
        await tap([108,763],a); await a.locator('canvas[data-modal="reward"]').waitFor();
        await tap([117,450],a); await a.waitForFunction(()=>window.boundProfile?.coins===62);
        expected.daily=await a.evaluate(()=>window.boundProfile.daily);
      }
      await b.bringToFront();
      if(id==="merge-manor") await b.evaluate(()=>window.dispatchEvent(new Event("pagehide")));
      if(start) { await tap(start); await b.locator(`canvas[data-screen="${screen}"]`).waitFor(); }
      if(id!=="merge-manor"&&id!=="car-escape") await a.evaluate((progress)=>window.transactSave((latest)=>{
        Object.assign(latest,progress);
        if(latest.skin==="peach"&&latest.hat==="leaf") {
          latest.skins.push("peach"); latest.hats.push("leaf");
        }
      }),progress);
      if(id==="deep-fishing") {
        await b.evaluate(()=>window.dispatchEvent(new Event("pagehide")));
        await a.waitForFunction(()=>window.boundProfile?.deepest===139);
        assert.deepEqual(await b.evaluate(()=>JSON.parse(localStorage.getItem(window.boundSaveKey)).seen),progress.seen);
      }
      await tap(mute);
      await a.waitForFunction(()=>window.boundProfile?.mute===true);
      await a.reload();
      await a.waitForFunction(()=>Boolean(window.transactSave));
      const saved=await a.evaluate(()=>JSON.parse(localStorage.getItem(window.boundSaveKey)));
      for(const [field,value] of Object.entries(expected)) assert.deepEqual(saved[field],value,field);
    } finally { await context.close(); }
  });
}
