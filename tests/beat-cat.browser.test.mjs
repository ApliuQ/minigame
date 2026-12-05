import assert from "node:assert/strict";
import { join } from "node:path";
import test from "node:test";
import { chromium } from "playwright";
import "../games/beat-cat/core.js";

const B=globalThis.BeatCat,key="pocket-arcade:beat-cat:v1";
const url=new URL("../games/beat-cat/index.html",import.meta.url).href;
const laneX=(lane)=>20+(lane+.5)*87.5;
const toHz=(midi)=>440*2**((midi-69)/12);

async function visit(check,fixture) {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
    const cv=page.locator("canvas"),errors=[];
    page.on("pageerror",(e)=>errors.push(e.message));
    await page.addInitScript(({key,fixture})=>{
      if(fixture&&!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(fixture));
      const sample=new WeakMap(),set=AudioParam.prototype.setValueAtTime,start=OscillatorNode.prototype.start;
      window.beatOscillators=[];
      AudioParam.prototype.setValueAtTime=function(value,time) { sample.set(this,value); return set.call(this,value,time); };
      OscillatorNode.prototype.start=function(time) {
        window.beatOscillators.push({time,f:sample.get(this.frequency),now:this.context.currentTime});
        return start.call(this,time);
      };
      const Native=AudioContext;
      window.AudioContext=class extends Native { constructor() { super(); window.beatContext=this; } };
    },{key,fixture});
    await page.goto(url);
    await page.locator('canvas[data-screen="home"]').waitFor();
    const rect=await cv.boundingBox(),cdp=await page.context().newCDPSession(page);
    const p=(x,y)=>({x:rect.x+x*rect.width/390,y:rect.y+y*rect.height/820});
    const tap=async(x,y)=>{ const q=p(x,y); await page.touchscreen.tap(q.x,q.y); };
    const touch=(type,x,y)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:x===undefined?[]:[p(x,y)]});
    const wait=async(time)=>{
      await page.waitForFunction((time)=>Number(document.querySelector("canvas").dataset.songTime)>=time,time,{timeout:12000});
    };
    const audioWait=async(time)=>{ await page.waitForFunction((time)=>window.beatContext?.currentTime>=time,time,{timeout:7000}); };
    const waitScreen=(screen)=>page.waitForFunction((screen)=>document.querySelector("canvas").dataset.screen===screen,
      screen,{timeout:7000});
    const state=()=>page.evaluate((k)=>JSON.parse(localStorage.getItem(k)),key);
    const counts=async()=>String(await cv.getAttribute("data-counts")).split(",").map(Number);
    const shot=async(name)=>{
      const dir=process.env.BEAT_CAT_SCREENSHOTS;
      if(dir) await page.screenshot({clip:rect,path:join(dir,`beat-cat-${name}.png`)});
    };
    const play=async(n)=>{
      const x=laneX(n.lane);
      await wait(n.time-.019);
      if(n.kind==="tap") await tap(x,692);
      else {
        await touch("touchStart",x,692);
        if(n.kind==="slide") await touch("touchMove",x+n.direction*49,692);
        else await wait(n.end-.062);
        await touch("touchEnd");
      }
    };
    await check({page,tap,touch,wait,audioWait,waitScreen,state,counts,shot,play});
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
}

test("Beat Cat round 1: touch clears all gesture types against the live audio track and unlocks the next song",{timeout:65_000},async(t)=>{
  await visit(async({page,tap,wait,waitScreen,state,counts,shot,play})=>{
    await shot("songbook");
    await tap(195,685); await waitScreen("play");
    const song=B.songs[0],rows=B.sequence(song),notes=B.chart(song,0);
    await wait(notes[0].time-.52);
    await shot("approach");
    const errors=[];
    for(let i=0;i<notes.length;i++) {
      const n=notes[i];
      await play(n);
      if(i===0||i===5||i===12) {
        const row=rows[n.step],freq=toHz(row.lead);
        const trace=await page.evaluate(({freq})=>{
          const t=Number(document.querySelector("canvas").dataset.songTime),audio=window.beatContext.currentTime;
          const lead=window.beatOscillators.filter(({f})=>Math.abs(f-freq)<.007).sort((a,b)=>
            Math.abs(a.time-audio)-Math.abs(b.time-audio))[0];
          return {offset:audio-t,lead};
        },{freq});
        assert.ok(trace.lead&&trace.lead.time>=trace.lead.now);
        errors.push(Math.abs(trace.lead.time-(trace.offset+n.time)));
      }
      if(i===5) await shot("hit");
    }
    await waitScreen("result");
    const countsNow=await counts(),saved=await state();
    assert.equal(countsNow.reduce((a,b)=>a+b,0),notes.length);
    assert.equal(countsNow[3],0);
    assert.ok(countsNow[0]>=20,countsNow.join(","));
    assert.ok(errors.every((e)=>e<.06),JSON.stringify(errors));
    assert.equal(saved.best[0].full,true);
    assert.equal(saved.best[0].grade,"S");
    assert.equal(saved.unlocked,2);
    await shot("result");
    await tap(195,683); await waitScreen("home");
    await page.reload(); await waitScreen("home");
    assert.equal((await state()).best[0].full,true);
    t.diagnostic(`touch judgments ${countsNow.join("/")}; melody–visual clock maximum sampled difference ${Math.max(...errors).toFixed(3)} s`);
  });
});

test("Beat Cat round 2: touch calibrates against synthesized clicks, visibility pauses a hold, and resume counts down",{timeout:65_000},async(t)=>{
  await visit(async({page,tap,touch,wait,audioWait,waitScreen,state,counts,shot,play})=>{
    await tap(195,635); await waitScreen("calibrate");
    await tap(115,539);
    await page.waitForFunction(()=>window.beatOscillators.length===8);
    const times=await page.evaluate(()=>window.beatOscillators.map((e)=>e.time));
    for(const time of times) { await audioWait(time+.035); await tap(195,365); }
    await audioWait(times.at(-1)+.4);
    await tap(282,539);
    const offset=(await state()).offset;
    assert.ok(offset>=20&&offset<=125,`offset ${offset}`);
    await shot("calibration");
    await tap(313,610);
    assert.equal((await state()).offset,offset+5);
    await tap(193,702); await waitScreen("home");
    await tap(276,245); await tap(195,527); await tap(195,686); await waitScreen("play");
    const notes=B.chart(B.songs[1],1),hold=notes[3];
    for(const n of notes.slice(0,3)) await play(n);
    assert.equal(hold.kind,"hold");
    await wait(hold.time-.016); await touch("touchStart",laneX(hold.lane),685);
    await wait(hold.time+.10);
    await page.evaluate(()=>{
      Object.defineProperty(document,"hidden",{configurable:true,value:true});
      document.dispatchEvent(new Event("visibilitychange"));
      Object.defineProperty(document,"hidden",{configurable:true,value:false});
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await touch("touchEnd");
    await waitScreen("pause");
    const frozen=await counts();
    await tap(198,404); await waitScreen("resume");
    const resumedAt=await page.evaluate(()=>window.beatContext.currentTime);
    await shot("resume");
    await audioWait(resumedAt+1);
    assert.deepEqual(await counts(),frozen);
    await touch("touchStart",laneX(hold.lane),686);
    await waitScreen("play");
    const resumed=await page.evaluate(()=>({
      t:Number(document.querySelector("canvas").dataset.songTime),audio:window.beatContext.currentTime,
    }));
    assert.ok(resumed.audio-resumedAt>=2.75);
    assert.ok(resumed.t>=hold.time&&resumed.t<hold.end,`resume at ${resumed.t}, hold ends at ${hold.end}`);
    await wait(hold.end-.06); await touch("touchEnd");
    await wait(hold.end+.05);
    const after=await counts();
    assert.equal(after[3],0);
    assert.equal(after.slice(0,3).reduce((a,b)=>a+b,0),4);
    const swipe=notes.slice(4).find((n)=>n.kind==="slide");
    for(const n of notes.slice(4,notes.indexOf(swipe))) await play(n);
    await wait(swipe.time-.018);
    await touch("touchStart",laneX(swipe.lane),687);
    await touch("touchMove",laneX(swipe.lane)-swipe.direction*43,687);
    await touch("touchEnd");
    await wait(swipe.time+.11);
    assert.equal((await counts())[3],1);
    await tap(345,61); await waitScreen("pause");
    await tap(190,471); await waitScreen("home");
    t.diagnostic(`calibration measured +${offset} ms; resumed from ${resumed.t.toFixed(3)} s after countdown`);
  },{unlocked:2});
});
