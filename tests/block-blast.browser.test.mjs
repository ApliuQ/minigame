import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { before, after, test } from "node:test";
import { chromium } from "playwright";
import S from "../games/block-blast/core.js";
import { watchCanvasText } from "./fixtures/canvas-text.mjs";

const url = new URL("../games/block-blast/index.html",import.meta.url).href;
const key = "pocket-arcade:block-blast:v1";
const shots = process.env.BLOCK_BLAST_SCREENSHOTS;
let browser;
before(async () => { browser = await chromium.launch({ executablePath:process.env.CHROMIUM_PATH || undefined }); });
after(async () => { await browser?.close(); });
const board = (p) => p.locator("canvas");
const waitScreen = (p,s) => p.waitForFunction((s) => document.querySelector("canvas").dataset.screen === s,s);
const saved = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)),key);
async function session(play,fixture = "",viewport = { width:390,height:844 }) {
  const page = await browser.newPage({ viewport,deviceScaleFactor:2,isMobile:true,hasTouch:true });
  const errors = [];
  page.on("pageerror",(e) => errors.push(e.message));
  page.on("console",(m) => { if (m.type() === "error") errors.push(m.text()); });
  try {
    if (fixture) {
      const raw = await readFile(new URL("core.js",url),"utf8");
      await page.route("**/core.js",(route) => route.fulfill({ contentType:"application/javascript",body:`${raw}\n${fixture}` }));
    }
    await page.goto(url);
    await waitScreen(page,"home");
    await play(page);
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}
async function point(page,x,y) {
  const b = await board(page).boundingBox();
  return { x:b.x+x*b.width/390,y:b.y+y*b.height/820 };
}
async function tap(page,x,y) {
  const p = await point(page,x,y);
  await page.touchscreen.tap(p.x,p.y);
}
async function shot(page,name) {
  if (shots) await board(page).screenshot({ path:join(shots,`block-blast-${name}.png`) });
}
async function gesture(page,m,inspect) {
  const s = S.SHAPES[m.id];
  const from = await point(page,80+m.slot*115,672);
  const to = await point(page,27+(m.x+s.w/2)*42,225+(m.y+s.h/2)*42+62);
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send("Input.dispatchTouchEvent",{ type:"touchStart",touchPoints:[from] });
    for (const f of [.43,1]) await cdp.send("Input.dispatchTouchEvent",{ type:"touchMove",
      touchPoints:[{ x:from.x+(to.x-from.x)*f,y:from.y+(to.y-from.y)*f }] });
    if (inspect) await inspect();
    await cdp.send("Input.dispatchTouchEvent",{ type:"touchEnd",touchPoints:[] });
  } finally { await cdp.detach(); }
}

test("Block Blast: touch previews a gem line, animates the clear and completes the first order", { timeout:30000 }, async () => {
  await session(async (page) => {
    await tap(page,342,50);
    await tap(page,132,551);
    await waitScreen(page,"levels");
    await tap(page,73,273);
    await waitScreen(page,"game");
    const level = S.adventure(0);
    for (const [i,move] of level.route.entries()) await gesture(page,move,i === 0 ? async () => {
      await page.waitForFunction(() => document.querySelector("canvas").dataset.previewLines === "1");
      await shot(page,"preview");
    } : undefined);
    await page.waitForFunction(() => document.querySelector("#announcement").textContent.includes("达成"));
    await shot(page,"clear");
    await waitScreen(page,"result");
    assert.deepEqual((await saved(page)).cleared,[0]);
    await shot(page,"result");
    await page.reload();
    await waitScreen(page,"home");
    assert.deepEqual((await saved(page)).cleared,[0]);
  });
});

test("Block Blast: classic touch blocks, revives once, saves high score and pauses in the background", { timeout:30000 }, async () => {
  await session(async (page) => {
    await tap(page,288,550);
    await waitScreen(page,"themes");
    await tap(page,190,391);
    await tap(page,194,553);
    await waitScreen(page,"home");
    const labels = await watchCanvasText(page);
    await tap(page,195,480);
    await waitScreen(page,"game");
    assert.ok("无落点时可复活一次" in await labels.read());
    await gesture(page,{ slot:0,id:0,x:0,y:0 });
    await waitScreen(page,"result");
    assert.equal((await saved(page)).best,1);
    await tap(page,194,430);
    await waitScreen(page,"ad");
    await page.evaluate(() => {
      Object.defineProperty(document,"hidden",{ value:true,configurable:true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await waitScreen(page,"pause");
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => globalThis.played.revived),false);
    await page.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await waitScreen(page,"pause");
    await tap(page,195,351);
    await waitScreen(page,"ad");
    await waitScreen(page,"game");
    assert.deepEqual(await page.evaluate(() => Blast.CENTER.map((i) => globalThis.played.grid[i])),Array(9).fill(0));
    assert.equal(await page.evaluate(() => globalThis.played.revived),true);
    await page.evaluate(() => {
      Object.defineProperty(document,"hidden",{ value:true,configurable:true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await waitScreen(page,"pause");
    await page.evaluate(() => { delete document.hidden; });
    await tap(page,195,351);
    await waitScreen(page,"game");
    await page.reload();
    await waitScreen(page,"home");
    const profile = await saved(page);
    assert.equal(profile.best,1);
    assert.equal(profile.theme,1);
    await tap(page,196,725);
    await page.waitForURL(new URL("../../index.html",url).href);
  },`
    const create = Blast.create;
    Blast.create = (...args) => {
      const run = create(...args);
      run.grid = run.grid.map((_,i) => i%8 === (i>>3) || i%8 === ((i>>3)+1)%8 ? 0 : 1);
      run.tray = [{ id:0,color:2 },{ id:10,color:4 },{ id:10,color:5 }];
      return globalThis.played = run;
    };
  `);
});

test("Block Blast: malformed theme falls back and duplicate stamps count only once", async () => {
  await session(async (page) => {
    await page.evaluate((key) => localStorage.setItem(key,JSON.stringify({
      theme:"length",cleared:[1,1,1,-1,30,"2"],
    })),key);
    await page.reload();
    await waitScreen(page,"home");
    const reloaded = await watchCanvasText(page);
    await tap(page,342,50);
    await page.waitForFunction(() => window.canvasText.has("邮票  1 / 30"));
    assert.deepEqual((await saved(page)).cleared,[1]);
    assert.equal((await saved(page)).theme,0);
    await tap(page,132,551);
    await waitScreen(page,"levels");
    assert.ok("1 / 30 张宝石邮票" in await reloaded.read());
  });
});

for (const viewport of [{ width:375,height:667 },{ width:360,height:780 },{ width:390,height:844 }]) {
  test(`Block Blast: 44 px control edges at ${viewport.width}×${viewport.height}`, async () => {
    await session(async (page) => {
      const edge = async (x,y,dx,dy) => {
        const p = await point(page,x,y);
        await page.touchscreen.tap(p.x+dx,p.y+dy);
      };
      await edge(195,478.5,0,21);
      await waitScreen(page,"game");
      await edge(342.5,68.5,21,0);
      assert.equal((await saved(page)).mute,true);
      await edge(287.5,68.5,0,-21);
      await waitScreen(page,"pause");
      await edge(195,474.5,0,21);
      await waitScreen(page,"home");
    },"",viewport);
  });
}

test("Block Blast: order 15 gives a direct retry when all post-revive placements lose", async () => {
  await session(async (page) => {
    const labels = await watchCanvasText(page);
    await tap(page,132,551);
    await waitScreen(page,"levels");
    await tap(page,314,382);
    await waitScreen(page,"game");
    const run = S.create("adventure",14);
    for (const [slot,x,y] of [[0,1,3],[2,3,6],[1,3,3],[0,1,0],[2,2,4],[1,2,6],[0,5,2],[1,3,0]]) {
      await gesture(page,{ slot,x,y,id:run.tray[slot].id });
      assert.ok(S.place(run,slot,x,y));
    }
    await waitScreen(page,"result");
    const rendered = await labels.read();
    assert.ok("清除中心后无法保证有通关路线" in rendered);
    assert.ok(!("模拟广告 · 清中心复活" in rendered));
    await shot(page,"adventure-revive-unavailable");
    await tap(page,195,442);
    await waitScreen(page,"game");
  });
});

test("Block Blast: an exhausted adventure does not show the classic revive hint", { timeout:15000 }, async () => {
  await session(async (page) => {
    const labels = await watchCanvasText(page);
    await tap(page,132,551);
    await waitScreen(page,"levels");
    await tap(page,74,274);
    await waitScreen(page,"game");
    await gesture(page,{ slot:0,id:0,x:0,y:0 });
    await waitScreen(page,"result");
    const rendered = await labels.read();
    assert.ok("步数用尽" in rendered);
    assert.ok(!Object.keys(rendered).some((label) => label.includes("复活")));
    await shot(page,"adventure-exhausted");
  },`
    const create = Blast.create;
    Blast.create = (...args) => {
      const run = create(...args);
      run.level.limit = 1;
      run.grid[0] = 0;
      run.tray[0] = { id:0,color:1 };
      return run;
    };
  `);
});

test("Block Blast: middle and final orders accept touch; rejected drops keep the tray and steps", { timeout:35000 }, async () => {
  await session(async (page) => {
    await tap(page,342,50);
    for (const index of [14,29]) {
      await tap(page,132,551);
      await waitScreen(page,"levels");
      await tap(page,74+(index%5)*60,274+Math.floor(index/5)*54);
      await waitScreen(page,"game");
      const level = S.adventure(index), first = level.route[0];
      const overlapped = Array.from({ length:64 },(_,i) => [i%8,i>>3]).find(([x,y]) =>
        !S.analyze(level.grid,first.id,x,y,1) && y <= 6);
      assert.ok(overlapped);
      await gesture(page,{ ...first,x:overlapped[0],y:overlapped[1] });
      assert.match(await page.locator("#announcement").textContent(),/未放置/);
      let photographed = false;
      for (const m of level.route) await gesture(page,m,index === 29 && !photographed ? async () => {
        await page.waitForFunction(() => document.querySelector("canvas").dataset.previewLines !== "");
        if (Number(await board(page).getAttribute("data-preview-lines")) > 0) {
          await shot(page,"late-preview"); photographed = true;
        }
      } : undefined);
      if (index === 29) assert.ok(photographed);
      await waitScreen(page,"result");
      assert.ok((await saved(page)).cleared.includes(index));
      await tap(page,195,549);
      await waitScreen(page,"levels");
      await tap(page,195,615);
      await waitScreen(page,"home");
    }
  });
});
