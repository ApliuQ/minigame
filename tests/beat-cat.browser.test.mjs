import assert from "node:assert/strict";
import { join } from "node:path";
import test from "node:test";
import { chromium } from "playwright";
import "../games/beat-cat/core.js";

const B=globalThis.BeatCat,key="pocket-arcade:beat-cat:v1";
const url=new URL("../games/beat-cat/index.html",import.meta.url).href;
const laneX=(lane)=>20+(lane+.5)*87.5;
const toHz=(midi)=>440*2**((midi-69)/12);

async function scheduleChart(page,notes,{pauseHold=-1,wrongSlide=-1}={}) {
  const chart=notes.flatMap((n,i)=>{
    if(wrongSlide>=0&&i>wrongSlide) return [];
    const id=1000+i,x=laneX(n.lane),resume=pauseHold>=0&&i>pauseHold;
    return [
      {id,x,at:n.time-.012,type:"pointerdown",resume},
      ...(i===pauseHold?[{id,x,at:n.time+.10,type:"hide",resume:false}]:[]),
      ...(n.kind==="slide"?[{id,x:x+n.direction*(i===wrongSlide?-49:49),at:n.time+.047,type:"pointermove",resume}]:[]),
      {id,x,at:n.kind==="hold"?n.end-.034:n.time+(n.kind==="slide"?.079:.024),type:"pointerup",resume:resume||i===pauseHold},
    ];
  }).sort((a,b)=>a.at-b.at);
  const regrip=pauseHold<0?null:{id:1000+pauseHold,x:laneX(notes[pauseHold].lane),type:"pointerdown"};
  await page.evaluate(({chart,regrip,key})=>{
    const canvas=document.querySelector("canvas"),rect=canvas.getBoundingClientRect();
    const capture=canvas.setPointerCapture.bind(canvas);
    const ids=new Set(chart.map(({id})=>id));
    // Synthetic pointers have no native capture; their entire gesture targets the canvas.
    canvas.setPointerCapture=(id)=>{ if(!ids.has(id)) capture(id); };
    const synth=window.BeatCatAudio.synth;
    const emit=({id,x,type})=>canvas.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:"touch",
      clientX:rect.x+x*rect.width/390,clientY:rect.y+692*rect.height/820,
      button:type==="pointermove"?-1:0,buttons:type==="pointerup"?0:1,bubbles:true}));
    window.beatReplay={dispatches:[],best:0,chords:0,overlaps:0,regrip:()=>emit(regrip)};
    window.BeatCatAudio.synth=(context)=>{
      const audio=synth(context),play=audio.play;
      audio.play=(...args)=>{
        const origin=play(...args);
        const actions=chart.filter((a)=>a.resume===(args[1]>0));
        const offset=(JSON.parse(localStorage.getItem(key))?.offset??0)/1000;
        const replay=window.beatReplay;
        replay.origin=origin;
        const active=new Set();
        let i=0;
        const dispatch=()=>{
          const t=context.currentTime-origin-offset;
          replay.best=Math.max(replay.best,Number(canvas.dataset.combo)||0);
          while(i<actions.length&&actions[i].at<=t) {
            const action=actions[i++],{id,x,type,at}=action;
            if(type==="pointerdown") {
              if(active.size) replay.overlaps++;
              if(actions[i]?.at===at&&actions[i].type==="pointerdown") replay.chords++;
              active.add(id);
            } else if(type==="pointerup") active.delete(id);
            replay.dispatches.push({id,type,at,actual:context.currentTime-origin-offset,
              sent:performance.timeOrigin+performance.now()});
            if(type==="hide") {
              Object.defineProperty(document,"hidden",{configurable:true,value:true});
              document.dispatchEvent(new Event("visibilitychange"));
              delete document.hidden;
              document.dispatchEvent(new Event("visibilitychange"));
              emit({id,x,type:"pointerup"});
            } else emit(action);
          }
          if(i<actions.length) setTimeout(dispatch,Math.min(12,Math.max(1,1000*(actions[i].at-t)-3)));
          else replay.done=true;
        };
        dispatch();
        return origin;
      };
      return audio;
    };
  },{chart,regrip,key});
}

async function visit(check,fixture,diagnose=false) {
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
    if(diagnose) await page.evaluate(()=>{
      const cv=document.querySelector("canvas"),B=window.BeatCat;
      const trace=window.beatTrace={frames:[],pointers:[],judgments:[]};
      const now=()=>({wall:performance.timeOrigin+performance.now(),audio:window.beatContext?.currentTime});
      const sampleFrame=(t)=>{
        if(cv.dataset.screen==="play") trace.frames.push({...now(),t});
        requestAnimationFrame(sampleFrame);
      };
      requestAnimationFrame(sampleFrame);
      for(const type of ["pointerdown","pointermove","pointerup","pointercancel","lostpointercapture"]) {
        cv.addEventListener(type,(event)=>{
          if(cv.dataset.screen==="play") trace.pointers.push({...now(),type,
            eventWall:performance.timeOrigin+event.timeStamp,x:event.clientX,id:event.pointerId});
        },true);
      }
      const timeIndex={advance:0,press:1,slide:2,release:1};
      for(const [method,index] of Object.entries(timeIndex)) {
        const original=B[method];
        B[method]=(run,...args)=>{
          const result=original(run,...args),t=args[index];
          for(const note of run.notes) {
            if(note.time>t+B.WINDOWS[2]+1e-8) break;
            if(note.status!=="done"||note.traced) continue;
            note.traced=true;
            trace.judgments.push({...now(),method,step:note.step,lane:note.lane,kind:note.kind,
              planned:note.time,end:note.end,actual:t,delta:t-note.time,headDelta:note.delta,
              grade:note.grade,cancelled:method==="release"?args[2]:undefined});
          }
          return result;
        };
      }
    });
    const rect=await cv.boundingBox();
    const p=(x,y)=>({x:rect.x+x*rect.width/390,y:rect.y+y*rect.height/820});
    const tap=async(x,y)=>{ const q=p(x,y); await page.touchscreen.tap(q.x,q.y); };
    const wait=(time)=>page.waitForFunction((time)=>Number(document.querySelector("canvas").dataset.songTime)>=time,
      time,{timeout:12000,polling:4});
    const audioWait=async(time)=>{ await page.waitForFunction((time)=>window.beatContext?.currentTime>=time,time,{timeout:7000}); };
    const waitScreen=(screen,timeout=7000)=>page.waitForFunction((screen)=>document.querySelector("canvas").dataset.screen===screen,
      screen,{timeout});
    const state=()=>page.evaluate((k)=>JSON.parse(localStorage.getItem(k)),key);
    const counts=async()=>String(await cv.getAttribute("data-counts")).split(",").map(Number);
    const shot=async(name)=>{
      const dir=process.env.BEAT_CAT_SCREENSHOTS;
      if(dir) await page.screenshot({clip:rect,path:join(dir,`beat-cat-${name}.png`)});
    };
    const misses=async(notes)=>{
      const {frames,pointers,judgments,dispatches}=await page.evaluate(()=>({...window.beatTrace,
        dispatches:window.beatReplay?.dispatches??[]}));
      return judgments.filter((entry)=>entry.grade===3).map((entry)=>{
        const i=notes.findIndex((n)=>n.step===entry.step&&n.lane===entry.lane);
        const dispatch=dispatches.filter(({id})=>id===1000+i);
        const from=Math.min(dispatch[0]?.sent??Infinity,entry.wall)-175;
        const to=Math.max(dispatch.at(-1)?.sent??0,entry.wall)+70;
        return {...entry,note:i+1,dispatch,pointers:pointers.filter((p)=>p.wall>=from&&p.wall<=to),
          frames:frames.flatMap((frame,j)=>j&&frame.wall>=from&&frames[j-1].wall<=to?
            [{wall:frame.wall,audio:frame.audio,gapMs:frame.t-frames[j-1].t}]:[])};
      });
    };
    await check({page,tap,wait,audioWait,waitScreen,state,counts,shot,misses});
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
}

test("Beat Cat round 1: scheduled touch gestures clear the live audio track and unlock the next song",{timeout:120_000},async(t)=>{
  await visit(async({page,tap,wait,waitScreen,state,counts,shot,misses})=>{
    await shot("songbook");
    const song=B.songs[0],rows=B.sequence(song),notes=B.chart(song,0);
    await scheduleChart(page,notes);
    await tap(195,685); await waitScreen("play");
    await wait(notes[0].time-.52);
    await shot("approach");
    const errors=[];
    for(const i of [0,5,12]) {
      const n=notes[i];
      await wait(n.time);
      const freq=toHz(rows[n.step].lead);
      const trace=await page.evaluate(({freq,time})=>{
        const t=Number(document.querySelector("canvas").dataset.songTime),audio=window.beatContext.currentTime;
        const expected=window.beatReplay.origin+time;
        const lead=window.beatOscillators.filter(({f})=>Math.abs(f-freq)<.007).sort((a,b)=>
          Math.abs(a.time-expected)-Math.abs(b.time-expected))[0];
        return {offset:audio-t,lead};
      },{freq,time:n.time});
      assert.ok(trace.lead&&trace.lead.time>=trace.lead.now);
      errors.push(Math.abs(trace.lead.time-(trace.offset+n.time)));
      if(i===5) await shot("hit");
    }
    await waitScreen("result",100_000);
    const countsNow=await counts(),saved=await state();
    assert.ok(await page.evaluate(()=>window.beatReplay.done));
    const failed=await misses(notes);
    t.diagnostic(`touch judgments ${countsNow.join("/")}; melody–visual clock maximum sampled difference ${Math.max(...errors).toFixed(3)} s; misses ${JSON.stringify(failed)}`);
    assert.equal(countsNow.reduce((a,b)=>a+b,0),notes.length);
    assert.equal(countsNow[3],0);
    assert.ok(countsNow[0]+countsNow[1]>=notes.length*.95,countsNow.join(","));
    assert.ok(countsNow[0]>=notes.length*.85,countsNow.join(","));
    assert.ok(errors.every((e)=>e<.06),JSON.stringify(errors));
    assert.equal(saved.best[0].full,true);
    assert.equal(saved.best[0].grade,"S");
    assert.equal(saved.unlocked,2);
    await shot("result");
    await tap(195,683); await waitScreen("home");
    await page.reload(); await waitScreen("home");
    assert.equal((await state()).best[0].full,true);
  },undefined,true);
});

test("Beat Cat round 2: touch calibrates against synthesized clicks, visibility pauses a hold, and resume counts down",{timeout:65_000},async(t)=>{
  await visit(async({page,tap,wait,audioWait,waitScreen,state,counts,shot,misses})=>{
    const notes=B.chart(B.songs[1],1),firstHold=notes.findIndex((n)=>n.kind==="hold"),hold=notes[firstHold];
    const wrongSlide=notes.findIndex((n,i)=>i>firstHold&&n.kind==="slide"),swipe=notes[wrongSlide];
    await scheduleChart(page,notes,{pauseHold:firstHold,wrongSlide});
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
    await waitScreen("pause");
    const frozen=await counts();
    assert.equal(frozen[3],0,JSON.stringify(await misses(notes)));
    assert.equal(frozen.slice(0,3).reduce((a,b)=>a+b,0),firstHold);
    await tap(198,404); await waitScreen("resume");
    const resumedAt=await page.evaluate(()=>window.beatContext.currentTime);
    await shot("resume");
    await audioWait(resumedAt+1);
    assert.deepEqual(await counts(),frozen);
    await page.evaluate(()=>window.beatReplay.regrip());
    await waitScreen("play");
    const resumed=await page.evaluate(()=>({
      t:Number(document.querySelector("canvas").dataset.songTime),audio:window.beatContext.currentTime,
    }));
    assert.ok(resumed.audio-resumedAt>=2.75);
    assert.ok(resumed.t>=hold.time&&resumed.t<hold.end,`resume at ${resumed.t}, hold ends at ${hold.end}`);
    await wait(hold.end+.05);
    const after=await counts();
    assert.equal(after[3],0,JSON.stringify(await misses(notes)));
    const prefix=await page.evaluate((step)=>window.beatTrace.judgments
      .filter((entry)=>entry.step<=step).map(({step,grade})=>({step,grade})),hold.step);
    assert.deepEqual(prefix.map(({step})=>step),notes.slice(0,firstHold+1).map(({step})=>step));
    assert.ok(prefix.every(({grade})=>grade<3));
    await wait(swipe.time+.11);
    assert.equal((await counts())[3],1);
    assert.deepEqual((await misses(notes)).map(({note})=>note),[wrongSlide+1]);
    await tap(345,61); await waitScreen("pause");
    await tap(190,471); await waitScreen("home");
    t.diagnostic(`calibration measured +${offset} ms; resumed from ${resumed.t.toFixed(3)} s after countdown`);
  },{unlocked:2},true);
});

test("Beat Cat: first hard start offers safe practice; blur and pagehide each pause play",{timeout:55_000},async()=>{
  await visit(async({page,tap,wait,waitScreen,state,counts,shot})=>{
    await tap(311,528); await tap(194,687); await waitScreen("hard-intro");
    await shot("hard-intro");
    await tap(195,404); await waitScreen("play");
    await wait(2.2); await shot("practice");
    await page.evaluate(()=>window.dispatchEvent(new Event("blur")));
    await waitScreen("pause");
    const frozen=await counts();
    assert.ok(frozen[3]>0);
    await tap(195,403); await waitScreen("resume");
    await page.evaluate(()=>window.dispatchEvent(new Event("pagehide")));
    await waitScreen("pause");
    assert.deepEqual(await counts(),frozen);
    await tap(195,403); await waitScreen("resume");
    await waitScreen("practice-result",26_000);
    assert.deepEqual(await counts(),[0,0,0,B.practice(B.songs[0]).notes.length]);
    assert.ok((await state()).best.every((row)=>row===null));
    assert.equal((await state()).hardSeen,true);
    await tap(195,470); await waitScreen("home");
    await tap(194,687); await waitScreen("play");
  });
});

test("Beat Cat polish: scheduled touch pointers finish a full hard chart and preserve two-finger gestures",{timeout:110_000},async(t)=>{
  await visit(async({page,tap,wait,waitScreen,state,counts,shot})=>{
    const song=B.songs[4],notes=B.chart(song,2);
    await scheduleChart(page,notes);
    await tap(101,378); await tap(311,528); await tap(194,687); await waitScreen("hard-intro");
    await tap(194,475); await waitScreen("play");
    const firstChord=notes.find((n,i)=>notes[i+1]?.time===n.time);
    if(process.env.BEAT_CAT_SCREENSHOTS) {
      await wait(firstChord.time-.75); await shot("hard-chord");
      await page.waitForFunction(()=>Number(document.querySelector("canvas").dataset.combo)>=50);
      await shot("hard-milestone");
    }
    await waitScreen("result",85_000);
    const result=await counts(),saved=await state();
    const {done,best,chords,overlaps}=await page.evaluate(()=>window.beatReplay);
    t.diagnostic(`hard ${B.create(song,2).end.toFixed(1)} s, ${notes.length} notes, ${chords} chords, ${overlaps} inputs while one finger was already down; judgments ${result.join("/")}, observed combo ${best}`);
    assert.ok(done);
    assert.equal(result.reduce((sum,n)=>sum+n,0),notes.length);
    assert.ok(result[3]<=notes.length*.075,result.join(","));
    assert.ok(chords>=15&&overlaps>=25);
    assert.equal(saved.best[4*3+2].grade,"S");
    await shot("hard-result");
  },{unlocked:5});
});
