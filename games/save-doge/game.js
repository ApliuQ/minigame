PocketArcade.ready.then(function () {
  "use strict";
  const S=globalThis.SaveDoge,A=globalThis.DogeArt,{ W,H }=S;
  const { box,oval,stroke,dog,bee,hive }=A;
  const canvas=document.querySelector("canvas"),c=canvas.getContext("2d",{ alpha:false }),notice=document.querySelector("#announcement");
  PocketArcade.guardRestarts(canvas);
  const scenery=document.createElement("canvas"); scenery.width=W; scenery.height=H;
  const key="pocket-arcade:save-doge:v1",reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const ink="#354e44",dim="#59705d",gold="#a56a40",paper="#fff3db",sans='system-ui, "Pocket CJK", "Microsoft YaHei", sans-serif',mono="ui-monospace, Consolas, monospace";
  function normalize(saved) {
    const stars={};
    if (saved.stars && typeof saved.stars==="object" && !Array.isArray(saved.stars)) {
      for (let i=1;i<=S.LEVELS;i++) if (Object.hasOwn(saved.stars,i)&&[1,2,3].includes(saved.stars[i])) stars[i]=saved.stars[i];
    }
    return { stars,mute:saved.mute===true };
  }
  let data=PocketArcade.readSave(key,normalize);
  let screen="home",modal=null,run,press,frame=null,last=null,carry=0,speed=1,buttons=[],hint=false,audio,buzz,bursts=[],draftNote="";
  const unlock=()=>{ let n=1; while (n<S.LEVELS&&data.stars[n]) n++; return n; };
  const paint=()=>{ if (frame===null) frame=requestAnimationFrame(draw); };
  const say=(words)=>{ notice.textContent=words; };
  const save=PocketArcade.saveStore(key,normalize,(latest)=>{ data=latest; if(data.mute) hum(false); PocketArcade.mute(audio,data.mute); paint(); });
  const lobby=()=>{ location.href="../../index.html"; };
  function wake() {
    if (data.mute) return;
    try {
      const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
      if (!Audio) return;
      audio??=new Audio();
      void PocketArcade.resumeAudio(audio).catch(()=>{});
    } catch {}
  }
  function hum(active) {
    if (!active || data.mute) {
      if (buzz) { buzz.osc.stop(); buzz.lfo.stop(); buzz=null; }
      return;
    }
    if (buzz || audio?.state!=="running") return;
    const osc=audio.createOscillator(),amp=audio.createGain(),lfo=audio.createOscillator(),depth=audio.createGain();
    osc.type="triangle"; osc.frequency.value=117; amp.gain.value=.027;
    lfo.frequency.value=11; depth.gain.value=14; lfo.connect(depth); depth.connect(osc.frequency);
    osc.connect(amp); amp.connect(PocketArcade.output(audio));
    osc.onended=()=>{ osc.disconnect(); amp.disconnect(); };
    lfo.onended=()=>{ lfo.disconnect(); depth.disconnect(); };
    osc.start(); lfo.start(); buzz={ osc,lfo };
  }
  function cue(win) {
    if (data.mute||audio?.state!=="running") return;
    for (const [i,hz] of (win?[523,659,784,1047]:[340,235]).entries()) {
      const at=audio.currentTime+i*.082,end=at+.14,o=audio.createOscillator(),g=audio.createGain();
      o.frequency.value=hz; g.gain.setValueAtTime(.001,at); g.gain.exponentialRampToValueAtTime(.12,at+.012);
      g.gain.exponentialRampToValueAtTime(.001,end); o.connect(g); g.connect(PocketArcade.output(audio));
      o.onended=()=>{ o.disconnect(); g.disconnect(); }; o.start(at); o.stop(end+.01);
    }
  }
  function show(m) { modal=m; press=null; carry=0; last=null; if (m) hum(false); paint(); }
  function home() { hum(false); run=null; screen="home"; show(null); }
  function start(n) {
    run=S.create(n); hint=false; speed=1; screen="field"; bursts=[]; draftNote="";
    const ctx=scenery.getContext("2d"); ctx.clearRect(0,0,W,H); A.meadow(ctx,run.level.group);
    show(null); say("在空白处画一笔，抬手开始防守");
  }
  function previewHint() {
    draftNote="";
    show("ad");
    PocketArcade.rewardTimer(850,()=>{
      if (modal!=="ad") return;
      hint=true; show(null);
      say("已显示虚线提示，沿轮廓画一笔");
    },true);
  }
  function update(now) {
    if (run.phase!=="swarm") return;
    if (last!==null) carry+=Math.min(.075,(now-last)/1000)*speed; last=now;
    while (carry>=S.DT && run.phase==="swarm") { S.step(run); carry-=S.DT; }
    hum(run.phase==="swarm" && run.t>.25);
    for (const e of run.events) bursts.push({ ...e,at:now });
    run.events.length=0; bursts=bursts.filter((e)=>now-e.at<475).slice(-30);
    if (run.phase==="swarm") return;
    const win=run.phase==="won",stars=S.stars(run);
    if (win && stars>(data.stars[run.level.n]??0)) save((latest)=>{ latest.stars[run.level.n]=Math.max(stars,latest.stars[run.level.n]??0); });
    cue(win); show("result");
    say(win?`成功保护狗狗 · ${stars} 星`:"狗狗没有躲过去");
  }
  function label(value,x,y,{ size=14,color=ink,weight=700,align="left",font=sans }={}) {
    c.textAlign=align; c.textBaseline="middle"; c.fillStyle=color; c.font=`${weight} ${size}px ${font}`; c.fillText(value,x,y);
  }
  function mid(value,y,style) { label(value,195,y,{ ...style,align:"center" }); }
  function button(id,x,y,w,h,labelValue,fn,primary=false,size=14) {
    const on=press?.id===id?2:0;
    box(c,x,y+on,w,h,11,primary?"#477461":fn?"#fff1d8":"#e4dbc5",primary?"#688b71":"#9ca88a");
    if (labelValue) label(labelValue,x+w/2,y+h/2+on,{ align:"center",size,color:primary?"#fffbdc":fn?ink:"#748174",weight:850 });
    if (fn) buttons.push({ id,x,y,w,h,fn });
  }
  function big(id,y,title,fn,primary=false) { button(id,47,y,296,46,title,fn,primary,16); }
  function homeView(now) {
    A.meadow(c,0);
    box(c,22,28,346,72,14,paper,"#a3b395");
    label("NO. 11   /   POCKET ARCADE",39,51,{ size:12,color:dim,font:mono });
    label("蜂蜜警报",39,76,{ size:18,weight:900 });
    oval(c,196,308,117,112,"#fff5deae","#fdf1d0");
    stroke(c,[[98,372],[94,276],[143,227],[248,227],[295,276],[292,372]],"#4e7e73",11);
    stroke(c,[[98,372],[94,276],[143,227],[248,227],[295,276],[292,372]],"#a1c7ab",3);
    dog(c,195,314,3.1,"won",now);
    hive(c,330,239);
    bee(c,325,303,-1,now,1.6); bee(c,68,310,1,now+30,1.5);
    mid("画线救狗狗",433,{ size:41,weight:950 });
    mid("画一笔，替狗狗挡住十秒蜂群",478,{ size:15,color:dim });
    big("start",502,`开始 · 第 ${unlock()} 关`,()=>start(unlock()),true);
    big("levels",562,"选择关卡",()=>{ screen="levels"; show(null); });
    big("lobby",622,"返回大厅",lobby);
    mid(`集齐 ${Object.values(data.stars).reduce((a,b)=>a+b,0)} / 90 星`,719,{ size:14,color:gold,font:mono });
  }
  function levelsView() {
    label("救援记录",26,69,{ size:31,weight:900 });
    label("30 关 · 墨水用得越少，星越多",27,111,{ size:14,color:dim });
    for (let i=0;i<S.LEVELS;i++) {
      const n=i+1,x=24+(i%5)*70,y=159+Math.floor(i/5)*76,stars=data.stars[n]??0,locked=n>unlock();
      button(n,x,y,62,60,null,locked?null:()=>start(n),n===unlock());
      label(String(n).padStart(2,"0"),x+31,y+23,{ align:"center",size:18,font:mono,color:locked?"#85907d":n===unlock()?"#fff4dc":ink });
      label(locked?"未解锁":stars?"★".repeat(stars):"未完成",x+31,y+44,{ align:"center",size:11,color:locked?"#85907d":n===unlock()?"#fff4dc":gold });
    }
    big("home",666,"返回首页",home);
  }
  function fieldView(now) {
    label(`关卡 ${String(run.level.n).padStart(2,"0")} / 30`,24,36,{ size:12,color:dim,font:mono });
    label(run.level.name,23,73,{ size:30,weight:900 });
    button("pause",270,52,43,42,"Ⅱ",pause);
    button("mute",324,52,43,42,data.mute?"♪×":"♪",()=>{ save((latest)=>{ latest.mute=!latest.mute; }); wake(); hum(run.phase==="swarm"); });
    label(run.phase==="draw"?"墨水":"守护时间",24,119,{ size:13,color:dim });
    const draw=run.phase==="draw",left=draw?Math.max(0,1-run.ink/run.level.ink):Math.max(0,1-run.t/S.TIME);
    box(c,94,112,194,14,7,"#dfd8bf","#c7cab3");
    if (left>0) box(c,94,112,194*left,14,7,draw?"#6d9c80":"#edb266");
    if (draw) for (const t of [.06,.17]) stroke(c,[[94+t*194,113],[94+t*194,125]],"#fff1dcaa",1);
    label(draw?`${Math.ceil(left*100)}%`:`${Math.max(0,S.TIME-run.t).toFixed(1)} s`,364,119,{ align:"right",size:14,font:mono });
    c.drawImage(scenery,0,0);
    c.save(); c.beginPath(); c.roundRect(18,155,354,512,18); c.clip();
    for (const h of run.level.hazards) A.hazard(c,h,reduce.matches?0:now);
    for (const b of run.bodies) A.terrain(c,b);
    for (const f of run.features) A.feature(c,f,reduce.matches?0:now);
    for (const p of run.level.hives) hive(c,...p);
    if (hint && draw) {
      stroke(c,run.level.ref,"#fff5d5",7,[4,8]); stroke(c,run.level.ref,"#698673",2,[4,8]);
      oval(c,...run.level.ref[0],4.5,4.5,"#688f79","#fff6dc");
    }
    if (run.shield) {
      const b=run.shield,cos=Math.cos(b.angle),sin=Math.sin(b.angle);
      const path=b.line.map(([x,y])=>[b.x+x*cos-y*sin,b.y+x*sin+y*cos]);
      stroke(c,path,"#385a51",S.INK*2); stroke(c,path,"#8fb192",2);
    } else {
      stroke(c,run.stroke,"#385a51",S.INK*2); stroke(c,run.stroke,"#8fb192",2);
    }
    const mood=run.phase==="won"?"won":run.phase==="lost"?"lost":draw?"idle":run.t<6?"scared":"proud";
    dog(c,run.dog.x,run.dog.y,.88,mood,reduce.matches?0:now);
    for (const b of run.bees) bee(c,b.x,b.y,b.vx<0?-1:1,reduce.matches?0:now+b.phase*100,.85);
    if (!reduce.matches) for (const p of bursts) {
      const t=(now-p.at)/475;
      if (t<1) {
        c.globalAlpha=1-t; oval(c,p.x,p.y,5+38*t,5+38*t,p.type==="pop"?"#e2866e":"#bdb3ed"); c.globalAlpha=1;
      }
    }
    c.restore();
    box(c,18,154,354,514,18,null,"#88a18b");
    if (draw) {
      mid(draftNote||(hint?"从圆点沿虚线画一笔":"空白处起笔 · 抬手释放 · 保护 10 秒"),703,{ size:13,color:draftNote?"#8b4b40":dim });
      button("hint",24,731,163,47,hint?"隐藏提示":"提示 · 模拟广告",()=>{ cancelDraft(); if (hint) hint=false; else previewHint(); });
      button("retry",202,731,164,47,"重开本关",()=>start(run.level.n));
    } else {
      mid(run.t<6?"挡住蜂群！":"狗狗好像没那么怕了",704,{ size:15,color:dim });
      button("speed",24,731,163,47,`倍速 ${speed}×`,()=>{ speed=speed===1?2:1; last=null; say(`${speed} 倍速`); },true,16);
      button("retry",202,731,164,47,"重开本关",()=>start(run.level.n));
    }
  }
  function menu(now) {
    c.fillStyle="#23382eb5"; c.fillRect(0,0,W,H); buttons=[];
    box(c,21,193,348,modal==="result"?465:389,21,paper,"#fbf9e7");
    if (modal==="result") {
      const win=run.phase==="won",stars=S.stars(run),cause={ bee:"蜂群绕过了防护",spikes:"碰到了尖刺",water:"掉进了水里",lava:"碰到了岩浆" }[run.cause];
      mid(win?"狗狗得救啦！":"狗狗需要帮忙",239,{ size:29,weight:900 });
      dog(c,195,324,2.05,win?"won":"lost",now);
      mid(win?"★".repeat(stars)+"☆".repeat(3-stars):cause,399,{ size:win?36:17,color:gold });
      mid(win?`撑满 10 秒 · 用墨 ${S.inkPercent(run)}%`:`坚持了 ${run.t.toFixed(1)} 秒 · 再画一笔试试`,449,{ size:14,color:dim });
      const next=win&&run.level.n<S.LEVELS;
      big("next",493,next?"下一关":win?"再玩本关":"再试一次",()=>start(run.level.n+Number(next)),true);
      big("levels",551,"选择关卡",()=>{ screen="levels"; show(null); });
      big("home",607,"返回首页",home);
    } else if (modal==="ad") {
      mid("模拟广告",303,{ size:30,weight:900 });
      mid("无需联网，即将显示提示轮廓",360,{ size:14,color:dim });
    } else {
      mid("救援暂停",245,{ size:29,weight:900 });
      big("resume",294,"继续救援",()=>show(null),true);
      big("retry",353,"重开本关",()=>start(run.level.n));
      big("home",412,"返回首页",home); big("lobby",471,"返回大厅",lobby);
    }
  }
  function draw(now) {
    frame=null; buttons=[];
    if (screen==="field" && !modal && !document.hidden) update(now);
    const bg=c.createLinearGradient(0,0,0,H); bg.addColorStop(0,"#fff1d4"); bg.addColorStop(1,"#e7ead0");
    c.fillStyle=bg; c.fillRect(0,0,W,H);
    if (screen==="home") homeView(now); else if (screen==="levels") levelsView(); else fieldView(now);
    if (modal) menu(now);
    canvas.dataset.screen=modal??screen;
    canvas.dataset.gameState=modal||screen==="levels"?"menu":screen==="field"?"playing":"ready";
    canvas.dataset.phase=screen==="field"?run.phase:"";
    canvas.dataset.elapsed=screen==="field"?run.t.toFixed(3):"";
    if (screen==="field" && !modal && !document.hidden && run.phase==="swarm") paint();
  }
  function fit() {
    const r=canvas.getBoundingClientRect(),d=Math.min(3,devicePixelRatio||1),w=Math.max(1,Math.round(r.width*d)),h=Math.max(1,Math.round(r.height*d));
    if (canvas.width!==w || canvas.height!==h) { canvas.width=w; canvas.height=h; }
    c.setTransform(w/W,0,0,h/H,0,0); paint();
  }
  function point(e) {
    const r=canvas.getBoundingClientRect();
    return { x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height };
  }
  const buttonAt=(p)=> PocketArcade.targetAt(canvas, W, H, buttons, p.x, p.y);
  const canDraw=()=>!modal&&screen==="field"&&run.phase==="draw";
  function cancelDraft() { S.cancel(run); draftNote=""; }
  canvas.addEventListener("pointerdown",(e)=>{
    if (!e.isPrimary && e.pointerType==="touch" && press?.draw) {
      cancelDraft(); press=null;
      draftNote="请用一根手指重新画线"; say(draftNote); paint(); return;
    }
    if (!e.isPrimary||e.button!==0) return;
    const p=point(e),b=buttonAt(p);
    if (!b && (!canDraw()||!S.begin(run,p.x,p.y))) {
      if (canDraw() && p.y>=S.TOP && p.y<S.END) {
        draftNote="请从空白处起笔"; say(draftNote); paint();
      }
      return;
    }
    if (!b) draftNote="";
    wake(); press={ pointer:e.pointerId,id:b?.id,draw:!b };
    canvas.setPointerCapture(e.pointerId); paint();
  });
  canvas.addEventListener("pointermove",(e)=>{
    if (press?.pointer===e.pointerId&&press.draw) {
      for (const sample of e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e]) {
        const { x,y }=point(sample);
        const moved=S.extend(run,x,y),end=run.stroke.at(-1);
        if (Math.hypot(x-end[0],y-end[1])>11) {
          draftNote=run.ink>=run.level.ink-.2?"墨水用完了 · 抬手放下":"挡住了 · 从笔尖绕开障碍";
        } else if (moved) draftNote="";
      }
      paint();
    }
  });
  canvas.addEventListener("pointerup",(e)=>{
    if (press?.pointer!==e.pointerId) return;
    const p=point(e),b=buttonAt(p),down=press; press=null;
    if (down.draw && canDraw()) {
      S.extend(run,p.x,p.y);
      if (S.release(run)) say("蜂群出动，守住十秒！");
      else { draftNote="线太短了 · 拉长再松手"; say(draftNote); }
    } else if (b&&down.id===b.id) PocketArcade.activate(canvas, b, e);
    paint();
  });
  function cancel(e) {
    if (press?.pointer!==e.pointerId) return;
    if (press.draw) { cancelDraft(); say("在空白处画一笔，抬手开始防守"); }
    press=null; paint();
  }
  canvas.addEventListener("pointercancel",cancel); canvas.addEventListener("lostpointercapture",cancel);
  function pause() { if (canDraw()) cancelDraft(); show("pause"); }
  PocketArcade.onBackground(()=>{ if (screen==="field" && !modal) pause(); });
  window.addEventListener("keydown",(e)=>{ if (e.key==="Escape"&&screen==="field"&&(!modal||modal==="pause")) { if (modal) show(null); else pause(); } });
  new ResizeObserver(fit).observe(canvas); window.addEventListener("resize",fit); fit();
});
