(function () {
  "use strict";
  const B=globalThis.BeatCat,A=globalThis.BeatCatArt,canvas=document.querySelector("canvas");
  const ctx=canvas.getContext("2d",{alpha:false}),sr=document.querySelector("#announcement");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const W=390,H=820,X=20,LANE=87.5,TOP=260,LINE=680,SPEED=280;
  const cream="#fff0e1",muted="#cbb8dc",gold="#ffd97f",pink="#ffa8bd",cyan="#85ebdd";
  const colors=["#ffa5bc","#a9c4ff","#b5ebc1","#dfabff"];
  const tiers=["轻拍","律动","狂热"],key="pocket-arcade:beat-cat:v1";
  let raw;
  try { raw=JSON.parse(localStorage.getItem(key)); } catch {}
  const s={
    unlocked:Number.isInteger(raw?.unlocked)?Math.max(1,Math.min(B.songs.length,raw.unlocked)):1,
    best:Array.from({length:B.songs.length*3},(_,i)=>{
      const row=raw?.best?.[i];
      return row&&Number.isInteger(row.score)&&row.score>=0&&row.score<=1e6&&["S","A","B","C"].includes(row.grade)
        ?{score:row.score,grade:row.grade,full:row.full===true}:null;
    }),
    offset:Number.isInteger(raw?.offset)?Math.max(-180,Math.min(180,raw.offset)):0,
    mute:raw?.mute===true,
    hardSeen:raw?.hardSeen===true,
  };
  let screen="home",selected=0,difficulty=0,buttons=[],frame=null,pressing=null,ctxAudio,synth,busy=false;
  let run=null,start=0,position=0,resumeEnd=0,flash=[],verdict=null,cal=null,report=null,note="",until=0;
  let dance=0,milestone=null;
  const fingers=new Map();
  const save=()=>{ try { localStorage.setItem(key,JSON.stringify(s)); } catch {} };
  const paint=()=>{ if(frame===null&&!document.hidden) frame=requestAnimationFrame(draw); };
  const say=(text)=>{ sr.textContent=text; note=text; until=performance.now()+2500; paint(); };
  const box=(...args)=>A.box(ctx,...args);
  const song=()=>B.songs[selected];
  const songTime=()=>ctxAudio.currentTime-start-s.offset/1000;
  const center=(lane)=>X+(lane+.5)*LANE;
  const laneAt=(x)=>Math.floor((x-X)/LANE);
  const best=()=>s.best[selected*3+difficulty];
  const displayScore=(n)=>String(n).padStart(7,"0");
  const offsetLabel=()=>`${s.offset>0?"+":""}${s.offset} ms`;
  function text(value,x,y,size=14,color=cream,align="left",weight=750,width=350) {
    ctx.font=`${weight} ${size}px "Microsoft YaHei", "PingFang SC", sans-serif`;
    ctx.textBaseline="middle"; ctx.textAlign=align; ctx.fillStyle=color; ctx.fillText(value,x,y,width);
  }
  const mid=(value,y,size,color,weight,width)=>text(value,195,y,size,color,"center",weight,width);
  function button(id,x,y,w,h,label,fn,fill="#433258",color=cream,size=13) {
    box(x,y+3,w,h,11,"#19152e");
    box(x,y,w,h,11,fill,"#80688b");
    text(label,x+w/2,y+h/2,size,color,"center",850,w-9);
    buttons.push({id,x,y,w,h,fn});
  }
  function go(view,keepFingers=false) {
    screen=view; pressing=null; if(!keepFingers) fingers.clear(); paint();
  }
  async function withAudio(action) {
    if(busy) return;
    busy=true;
    try {
      ctxAudio??=new AudioContext();
      synth??=globalThis.BeatCatAudio.synth(ctxAudio);
      await ctxAudio.resume();
      if(document.hidden) return;
      synth.mute(s.mute); action();
    } catch { say("音频未启动 · 请检查浏览器声音设置再试"); }
    finally { busy=false; }
  }
  function begin(practice=false) {
    if(!practice&&difficulty===2&&!s.hardSeen) return go("hard-intro");
    withAudio(()=>{
      run=practice?B.practice(song()):B.create(song(),difficulty); report=null; verdict=null; flash=[]; until=0; dance=0; milestone=null;
      start=startAudio(0); go("play"); sr.textContent=practice?"手势练习 · 准备":`${song().name} · 准备`;
    });
  }
  function startAudio(position) {
    if(!run.practice) return synth.play(song(),position);
    const origin=ctxAudio.currentTime+.075-position;
    synth.metronome(Array.from({length:35},(_,i)=>1.5+i*.5).filter((t)=>t>=position)
      .map((t)=>origin+t+s.offset/1000));
    return origin;
  }
  function leave() { synth?.stop(); run=null; cal=null; go("home"); }
  function pause() {
    if(screen!=="play"&&screen!=="resume") return;
    if(screen==="play") position=Math.max(0,ctxAudio.currentTime-start);
    B.interrupt(run); synth.stop(); go("pause"); sr.textContent="已暂停";
  }
  function resume() {
    withAudio(()=>{
      const t=ctxAudio.currentTime;
      resumeEnd=t+3; synth.metronome([t+.025,t+1,t+2]);
      go("resume"); sr.textContent="三秒后继续";
    });
  }
  function settle() {
    if(run.practice) { synth.stop(); go("practice-result"); return; }
    const score=B.score(run),grade=B.gradeFor(score/1e6);
    const full=run.status==="finished"&&run.best===run.notes.length;
    const old=best();
    if(!old||score>old.score||full&&!old.full) {
      s.best[selected*3+difficulty]=score>=(old?.score??0)?{score,grade,full:full||old?.full===true}:{...old,full};
    }
    const unlock=run.status==="finished"&&score>=680000&&selected===s.unlocked-1&&s.unlocked<B.songs.length;
    if(unlock) s.unlocked++;
    report={score,grade,full,unlock,...B.stats(run)};
    synth.stop(); save(); go("result");
    sr.textContent=`${grade} 评级 · ${score} 分${full?" · 全连":""}`;
  }
  function startCalibration() {
    if(s.mute) return say("请先开启声音，再按听到的节拍校准");
    withAudio(()=>{
      const t=ctxAudio.currentTime+.9;
      cal={times:Array.from({length:8},(_,i)=>t+i*.62),taps:new Map(),done:false};
      synth.metronome(cal.times); paint(); sr.textContent="听到滴声时轻点校准区";
    });
  }
  function tapCalibration() {
    if(!cal||cal.done) return;
    const now=ctxAudio.currentTime;
    let nearest=0;
    for(let i=1;i<cal.times.length;i++) if(Math.abs(now-cal.times[i])<Math.abs(now-cal.times[nearest])) nearest=i;
    const delta=now-cal.times[nearest];
    if(Math.abs(delta)<=.28&&!cal.taps.has(nearest)) cal.taps.set(nearest,delta);
    paint();
  }
  function finishCalibration() {
    cal.done=true; cal.offset=B.calibration([...cal.taps.values()]); synth.stop();
    sr.textContent=cal.offset===null?"有效样本不足，再试一次":`建议补偿 ${cal.offset} 毫秒`;
  }
  function changeOffset(delta) {
    s.offset=Math.max(-180,Math.min(180,s.offset+delta)); save(); paint();
  }
  function mainMenu() {
    text("口袋游乐场  /  BEAT CAT",22,27,10,muted);
    button("volume",316,40,52,37,s.mute?"静音":"音效",()=>{
      s.mute=!s.mute; synth?.mute(s.mute); save(); say(s.mute?"已静音":"音效开启");
    });
    text("节奏喵喵",21,75,39);
    text("和猫咪一起，踩准每一拍",23,116,14,muted);
    A.cat(ctx,310,130,.76,0,song().color);
    const d=new Date(),localDay=Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000);
    const daily=B.recommendation(localDay,s.unlocked);
    button("daily",20,161,350,45,`今日推荐 · ${B.songs[daily].name} ›`,()=>{ selected=daily; paint(); },"#6a463f",gold);
    B.songs.forEach((entry,i)=>{
      const x=20+i%2*178,y=223+Math.floor(i/2)*67,locked=i>=s.unlocked;
      box(x,y,171,58,12,i===selected?"#583f69":"#312747",i===selected?entry.color:"#584867",i===selected?2:1);
      A.oval(ctx,x+14,y+17,3,3,locked?"#72647d":entry.color);
      text(entry.name,x+25,y+18,15,locked?muted:cream,"left",850,129);
      text(`${entry.style} · ${entry.bpm} BPM`,x+12,y+40,11,muted,"left",650,107);
      text(locked?"未解锁":s.best[i*3+difficulty]?.grade??"待演奏",x+160,y+40,10,locked?muted:entry.color,"right",800,47);
      buttons.push({id:`song${i}`,x,y,w:171,h:58,fn:()=>{
        if(locked) return say("上一首任一难度达到 B 级，即可解锁");
        selected=i; paint();
      }});
    });
    tiers.forEach((label,i)=>button(`tier${i}`,20+i*118,508,113,43,label,()=>{ difficulty=i; paint(); },
      i===difficulty?"#846087":"#392c52"));
    if(best()) text(`最佳 ${displayScore(best().score)} · ${best().grade}${best().full?" · 全连":""}`,20,583,13,muted);
    else text("点拍 ◆ 长按 ▰ 滑动 ⇆",20,583,13,muted);
    button("practice",251,565,119,34,"手势练习",()=>begin(true));
    button("calibration",20,614,350,39,`同步校准 · ${offsetLabel()}`,()=>{ cal=null; go("calibrate"); });
    button("start",20,661,350,50,"开始演奏",begin,song().color,"#291e3d",20);
    button("lobby",100,744,190,39,"返回游戏大厅",()=>{ location.href="../../index.html"; });
  }
  function practiceMenu() {
    const complete=screen==="practice-result";
    mid(complete?"练习完成":"狂热谱面 · 两指准备",216,29);
    mid(complete?`命中 ${run.notes.length-run.counts[3]} / ${run.notes.length} · 漏拍不掉血`:"18 秒练习，不掉血、不计正式成绩",271,15,muted);
    mid("点拍 · 长按接拍 · 左右滑 · 双指同拍",311,15,muted);
    button("practice",39,380,312,49,complete?"再练一次":"先练习",()=>{
      if(!complete) { s.hardSeen=true; save(); }
      begin(true);
    },cyan,"#291e3d",18);
    button("continue",39,450,312,49,complete?"返回选曲":"跳过练习 · 开始演奏",()=>{
      if(complete) return leave();
      s.hardSeen=true; save(); begin();
    });
  }
  function hud(t) {
    text(run.practice?"手势练习  /  不掉血":`${song().name}  /  ${tiers[difficulty]}`,21,31,14,cream,"left",800,290);
    text(displayScore(B.score(run)),20,68,32);
    const width=242;
    box(20,103,width,10,5,"#4d375c");
    if(run.hp) box(20,103,width*run.hp/100,10,5,run.hp<28?pink:cyan);
    text(`HP ${run.hp}`,274,108,10,muted);
    const section=B.sectionAt(Math.floor((t-B.INTRO)/(4*B.beat(song()))));
    const hint=t<4?"点拍":t<10?"接拍":t<13?"滑动":"双押";
    text(run.practice?hint:section.name,21,128,11,song().color);
    box(83,125,213,5,2,"#4d375c");
    if(t>0) box(83,125,213*Math.min(1,t/run.end),5,2,song().color);
    button("pause",323,42,46,44,"Ⅱ",pause,"#44335f",cream,20);
  }
  function tile(n,t) {
    const x=center(n.lane),y=LINE-(n.time-t)*SPEED,color=colors[n.lane];
    if(n.kind==="hold") {
      const tail=LINE-(n.end-t)*SPEED,head=Math.min(y,LINE+7);
      if(head>tail) {
        box(x-11,tail,22,head-tail,7,color+"64",color);
        A.line(ctx,[[x,tail+5],[x,head-2]],cream+"60",2);
      }
    }
    if(n.status==="active"&&n.kind==="hold") {
      box(x-32,LINE-10,64,20,7,color,cream,2);
      if(n.finger===null) text("接续长按",x,LINE-23,11,cream,"center",850,72);
      return;
    }
    box(x-29,y-24,58,19,8,color+"36");
    box(x-32,y-11,64,22,8,n.kind==="slide"?"#f1c578":color,cream);
    if(n.kind==="slide") text(n.direction===1?"→":"←",x,y,20,"#3b2846","center",950,44);
    else if(n.kind==="hold") text("━",x,y,15,"#3b2846","center",900,44);
    else A.star(ctx,x,y,5,"#fff4eb");
  }
  function field(t,now) {
    hud(t);
    const phase=(t-B.INTRO)/B.beat(song()),pulse=t<B.INTRO?0:1-(phase-Math.floor(phase));
    const bounce=reduced.matches?0:Math.sin(phase*Math.PI)*Math.min(run.combo/12,1)*12;
    A.cat(ctx,196,185-bounce,1+.08*Math.min(run.combo/50,1),bounce*.068,song().color,dance);
    if(milestone&&now-milestone.at<1050) {
      const age=(now-milestone.at)/1050;
      text(`${milestone.combo} 连击!`,73,207,18,gold,"center",900,95);
      if(!reduced.matches) for(let j=0;j<7;j++) {
        const a=j*Math.PI*2/7;
        A.star(ctx,196+Math.cos(a)*(50+age*30),177+Math.sin(a)*(25+age*20),5*(1-age),gold);
      }
    }
    if(run.combo>1) {
      text(run.combo,311,175,29,gold,"center",900);
      text("COMBO",311,201,9,gold,"center",900);
    }
    box(X,TOP,W-X*2,476,14,"#241d39","#69557f");
    ctx.save(); ctx.beginPath(); ctx.roundRect(X,TOP,W-X*2,476,14); ctx.clip();
    for(let lane=0;lane<4;lane++) {
      const x=X+lane*LANE;
      box(x,TOP,LANE,476,0,lane%2?"#302345":"#28203f");
      A.line(ctx,[[x,TOP],[x,736]],"#69557f",1);
      const spark=flash[lane],age=spark?(now-spark.at)/385:1;
      if(age<1&&!reduced.matches) {
        if(spark.type==="Miss") {
          if(age<.5) box(x,TOP,LANE,476,0,`rgba(255,62,87,${.27*(1-2*age)})`);
        } else {
          const beam=ctx.createLinearGradient(0,LINE-184,0,LINE);
          beam.addColorStop(0,colors[lane]+"00");
          beam.addColorStop(1,colors[lane]+Math.round((1-age)*175).toString(16).padStart(2,"0"));
          box(x+7,LINE-184,LANE-14,187,13,beam);
          if(spark.type==="Perfect") {
            ctx.save(); ctx.globalAlpha=1-age;
            ctx.beginPath(); ctx.ellipse(center(lane),LINE,8+38*age,4+20*age,0,0,Math.PI*2);
            ctx.lineWidth=3; ctx.strokeStyle=cream; ctx.stroke(); ctx.restore();
          }
          for(let j=0;j<6;j++) A.star(ctx,center(lane)+(j-2.5)*(9+12*age),LINE-(j%3)*13-45*age,
            (1-age)*6,cream);
        }
      } else if(age<.5&&spark.type==="Miss") {
        box(x+2,LINE-8,LANE-4,18,4,null,pink,2);
      }
    }
    for(let i=Math.max(0,Math.floor(phase));i<Math.ceil(phase+4);i++) {
      const y=LINE-(B.INTRO+i*B.beat(song())-t)*SPEED;
      if(y>=TOP&&y<LINE) A.line(ctx,[[X,y],[W-X,y]],i%4===0?"#78608a":"#473b5c",1);
    }
    for(let i=0;i<run.notes.length;i++) {
      const n=run.notes[i],next=run.notes[i+1];
      if(n.status==="done") continue;
      if(n.time>t+(LINE-TOP+35)/SPEED) break;
      if(next?.time===n.time&&next.status!=="done") {
        const y=LINE-(n.time-t)*SPEED;
        A.line(ctx,[[center(n.lane),y],[center(next.lane),y]],"#f9dd8a",4);
      }
    }
    for(const n of run.notes) {
      if(n.status==="done") continue;
      if(n.time>t+(LINE-TOP+35)/SPEED) break;
      tile(n,t);
    }
    A.line(ctx,[[X,LINE],[W-X,LINE]],cream,2+pulse);
    for(let i=0;i<4;i++) box(center(i)-25,LINE+15,50,27,7,"#443758",colors[i]);
    ctx.restore();
    if(verdict&&now-verdict.at<680) {
      box(121,220,148,30,10,"#241a39");
      mid(verdict.type,235,18,verdict.type==="Miss"?pink:gold,900);
    } else if(t<.78) mid("跟拍：音符到达判定线时触碰",235,14,muted);
    mid(difficulty===2?"金线相连需双指同按 · 长按时另一指继续点拍":
      "♦ 点按    ━ 长按到尾端    → ← 按住沿箭头划",771,13,muted);
    if(run.notes.some((n)=>n.status==="active"&&n.kind==="hold"&&n.finger===null))
      mid("暂停前的长按：按回原轨继续",796,12,gold);
  }
  function pauseMenu() {
    buttons=[];
    box(0,0,W,H,0,"#191329b3");
    box(24,275,342,245,24,"#362746","#967aa0");
    mid(screen==="resume"?"准备继续":"节拍暂停",313,25);
    if(screen==="resume") {
      mid(Math.max(1,Math.ceil(resumeEnd-ctxAudio.currentTime)),395,62,gold);
      if(run.notes.some((n)=>n.status==="active"&&n.kind==="hold")) mid("可先按住原轨，接续长按",466,14,cyan);
    }
    else {
      mid("音乐与判定一起停住",351,13,muted);
      button("resume",52,382,286,45,"继续 · 倒数三秒",resume,song().color,"#291e3d",16);
      button("back",52,450,286,38,"返回选曲",leave);
    }
  }
  function calibrationPage() {
    mid("延迟校准",87,32);
    mid("听到「滴」就点一下，不必看画面抢拍。",140,15,muted);
    mid("自动取有效样本的中位数，也可手动微调。",169,13,muted);
    const now=ctxAudio?.currentTime??0;
    for(let i=0;i<8;i++) {
      const beat=cal&&Math.abs(now-cal.times[i])<.085;
      A.oval(ctx,55+i*40,242,beat?8:6,beat?8:6,cal?.taps.has(i)?cyan:beat?gold:"#705984");
    }
    button("tap",40,295,310,143,cal&&!cal.done?`跟拍区 · 已采 ${cal.taps.size}/8`:"听到节拍就在这里点",tapCalibration,"#55406d",cream,18);
    if(cal?.done) mid(cal.offset===null?"有效样本不足四次，再试一次。":`建议补偿 ${cal.offset>0?"+":""}${cal.offset} ms`,476,16,gold);
    button("sample",37,517,153,44,"播放八拍 / 重测",startCalibration);
    button("apply",201,517,153,44,"应用建议",()=>{
      if(cal?.offset==null) return say("先测到至少四个有效样本");
      s.offset=cal.offset; save(); say(`已保存补偿 ${offsetLabel()}`);
    },cal?.offset!=null?cyan:"#413354",cal?.offset!=null?"#291e3d":cream);
    button("minus",37,589,77,43,"−5 ms",()=>changeOffset(-5));
    mid(offsetLabel(),610,17);
    button("plus",277,589,77,43,"+5 ms",()=>changeOffset(5));
    button("close",38,677,315,46,"返回选曲",leave);
  }
  function result() {
    box(20,123,350,452,24,"#3c2b50","#8e719c",2);
    mid(run.status==="failed"?"演奏中断":"演奏结束",153,16,muted);
    mid(report.grade,211,65,gold,950);
    mid(`${song().name} · ${tiers[difficulty]}`,265,15);
    mid(displayScore(report.score),304,32);
    mid(`准确率 ${report.accuracy.toFixed(2)}%  ·  最大连击 ${run.best}${report.full?"  ·  全连":""}`,
      339,13,report.full?cyan:cream);
    B.names.forEach((name,i)=>{
      text(name,51+(i%2)*162,374+Math.floor(i/2)*29,13,i===3?pink:cream);
      text(run.counts[i],169+(i%2)*162,374+Math.floor(i/2)*29,14,muted,"right");
    });
    A.line(ctx,[[43,427],[347,427]],"#81688d",1);
    mid(`偏早 ${report.early}  /  对拍 ${report.on}  /  偏晚 ${report.late}`,452,14,muted);
    const bias=report.bias===null?"—":`${report.bias>=0?"+":""}${report.bias.toFixed(1)} ms`;
    const absolute=report.absolute===null?"—":`${report.absolute.toFixed(1)} ms`;
    mid(`平均偏差 ${bias}  ·  平均绝对偏差 ${absolute}`,480,12,cream);
    mid("仅统计命中起拍 · ±12 ms 为对拍 · 正值偏晚",505,11,muted);
    if(report.unlock) mid(`已解锁 · ${B.songs[s.unlocked-1].name}`,546,14,cyan);
    button("retry",21,596,348,49,"再演奏一次",begin,song().color,"#291e3d",16);
    button("back",21,663,348,45,"返回选曲",leave);
  }
  function update(now) {
    if(screen==="resume"&&ctxAudio.currentTime>=resumeEnd) {
      start=startAudio(position); go("play",true);
    }
    if(screen==="calibrate"&&cal&&!cal.done&&ctxAudio.currentTime>cal.times.at(-1)+.3) finishCalibration();
    if(screen!=="play") return;
    B.advance(run,songTime());
    for(const evt of run.events.splice(0)) {
      verdict={...evt,at:now}; flash[evt.lane]=verdict;
      const stage=[50,100,200].indexOf(evt.combo)+1;
      if(stage) { dance=stage; milestone={combo:evt.combo,at:now}; }
      sr.textContent=`${evt.type} · ${evt.combo} 连击`;
    }
    if(run.status!=="play") settle();
  }
  function draw(now) {
    frame=null; update(now); buttons=[];
    const dpr=Math.min(3,devicePixelRatio||1),w=Math.round(W*dpr),h=Math.round(H*dpr);
    if(canvas.width!==w||canvas.height!==h) { canvas.width=w; canvas.height=h; }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const t=screen==="play"?songTime():position-s.offset/1000;
    const phase=(t-B.INTRO)/B.beat(song());
    A.backdrop(ctx,song().color,screen==="play"&&!reduced.matches&&phase>=0?1-(phase-Math.floor(phase)):0);
    if(screen==="home") mainMenu();
    else if(screen==="calibrate") calibrationPage();
    else if(screen==="result") result();
    else if(screen==="hard-intro"||screen==="practice-result") practiceMenu();
    else { field(t,now); if(screen!=="play") pauseMenu(); }
    if(noticeActive(now)) {
      box(18,790,354,25,9,"#514166");
      mid(note,803,12,cream,750,336);
    }
    canvas.dataset.gameState=run?"playing":"ready";
    canvas.dataset.screen=screen;
    if(screen==="play") canvas.dataset.songTime=t.toFixed(4); else delete canvas.dataset.songTime;
    if(run) {
      canvas.dataset.combo=run.combo;
      canvas.dataset.counts=run.counts.join(",");
    }
    if(screen==="play"||screen==="resume"||screen==="calibrate"&&cal&&!cal.done||noticeActive(now)) paint();
  }
  const noticeActive=(now)=>now<until;
  function point(e) {
    const r=canvas.getBoundingClientRect();
    return {x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height};
  }
  const atButton=({x,y})=>buttons.find((b)=>x>=b.x&&y>=b.y&&x<b.x+b.w&&y<b.y+b.h);
  canvas.addEventListener("pointerdown",(e)=>{
    if(e.button!==0) return;
    const p=point(e),button=atButton(p);
    if(button&&!pressing) {
      if(screen==="calibrate"&&button.id==="tap") tapCalibration();
      else pressing={id:e.pointerId,button:button.id};
      canvas.setPointerCapture(e.pointerId); return;
    }
    const lane=laneAt(p.x);
    if((screen!=="play"&&screen!=="resume")||lane<0||lane>=4||p.y<TOP||p.y>750) return;
    if(screen==="resume"&&p.y<LINE-60) return;
    const n=screen==="resume"?B.regrip(run,lane,e.pointerId):B.press(run,lane,songTime(),e.pointerId);
    if(n?.status==="active") fingers.set(e.pointerId,{...p,n});
    canvas.setPointerCapture(e.pointerId); paint();
  });
  canvas.addEventListener("pointermove",(e)=>{
    const finger=fingers.get(e.pointerId);
    if(!finger) return;
    const dx=point(e).x-finger.x;
    if(screen==="resume") {
      if(Math.abs(dx)>72) { finger.n.finger=null; fingers.delete(e.pointerId); paint(); }
      return;
    }
    if(screen!=="play") return;
    if(finger.n.kind==="slide"&&Math.abs(dx)>=36) {
      B.slide(run,e.pointerId,Math.sign(dx),songTime()); fingers.delete(e.pointerId);
    } else if(finger.n.kind==="hold"&&Math.abs(dx)>72) {
      B.release(run,e.pointerId,songTime(),true); fingers.delete(e.pointerId);
    }
  });
  function release(e,cancelled) {
    if(pressing?.id===e.pointerId) {
      const held=pressing; pressing=null;
      const b=atButton(point(e));
      if(!cancelled&&b?.id===held.button) b.fn();
    }
    const finger=fingers.get(e.pointerId);
    if(finger) {
      fingers.delete(e.pointerId);
      if(screen==="play") B.release(run,e.pointerId,songTime(),cancelled);
      else if(screen==="resume") finger.n.finger=null;
    }
    paint();
  }
  canvas.addEventListener("pointerup",(e)=>release(e,false));
  canvas.addEventListener("pointercancel",(e)=>release(e,true));
  canvas.addEventListener("lostpointercapture",(e)=>release(e,true));
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden) {
      pressing=null;
      if(screen==="calibrate"&&cal&&!cal.done) { synth.stop(); cal=null; }
      pause();
    } else paint();
  });
  window.addEventListener("blur",pause);
  window.addEventListener("pagehide",()=>{ pause(); synth?.stop(); });
  paint();
})();
