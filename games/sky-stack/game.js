(function () {
  "use strict";
  const S=globalThis.SkyStack,A=globalThis.SkyArt,{ W,H,TALL }=S;
  const canvas=document.querySelector("canvas"),ctx=canvas.getContext("2d",{ alpha:false }),notice=document.querySelector("#announcement");
  const KEY="pocket-arcade:sky-stack:v1",reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const ink="#293957",pale="#fff4dc",gold="#ffdf9c",dim="#5d6785",sans='system-ui, "Microsoft YaHei", sans-serif',mono="ui-monospace, Consolas, monospace";
  let profile=S.storeFrom();
  try { profile=S.storeFrom(JSON.parse(localStorage.getItem(KEY))??{}); } catch {}
  let screen="home",modal=null,run,cam={ x:0,z:0,y:0 },frame=null,last=null,buttons=[],press,tab="block",audio;
  let fragments=[],land,coins=[],banners=[],lostAt=null;
  const paint=()=>{ if (frame===null) frame=requestAnimationFrame(draw); };
  const say=(text)=>{ notice.textContent=text; };
  const save=()=>{ try { localStorage.setItem(KEY,JSON.stringify(profile)); } catch {} };
  const lobby=()=>{ location.href="../../index.html"; };
  const sync=()=>{ if (run && S.bank(run,profile)) save(); };
  function show(value) { modal=value; press=null; last=null; paint(); }
  function home() { sync(); screen="home"; run=null; show(null); }
  function start(mode) {
    run=S.create(profile,mode); cam={ x:0,z:0,y:0 }; screen="field";
    fragments=[]; land=null; coins=[]; banners=[]; lostAt=null; show(null);
    say("点屏幕放下移动中的积木");
  }
  function wake() {
    if (profile.mute) return;
    try {
      const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
      if (!Audio) return;
      audio??=new Audio();
      if (audio.state==="suspended") void audio.resume().catch(()=>{});
    } catch {}
  }
  function sound(kind,streak=0) {
    if (profile.mute || audio?.state!=="running") return;
    const perfect=393*Math.pow(2,[0,2,4,7,9,12,14,16,19][Math.min(8,Math.max(0,streak-1))]/12);
    const notes={ perfect:[perfect,perfect*1.5],drop:[208],miss:[188,138],coin:[870,1090] }[kind];
    for (const [i,hz] of notes.entries()) {
      const at=audio.currentTime+i*.055,out=at+.13,o=audio.createOscillator(),amp=audio.createGain();
      o.type=kind==="drop" || kind==="miss" ? "triangle" : "sine";
      o.frequency.setValueAtTime(hz,at); o.frequency.exponentialRampToValueAtTime(hz*(kind==="miss"?.76:.98),out);
      amp.gain.setValueAtTime(.001,at); amp.gain.exponentialRampToValueAtTime(.075,at+.012); amp.gain.exponentialRampToValueAtTime(.001,out);
      o.connect(amp); amp.connect(audio.destination); o.onended=()=>{ o.disconnect(); amp.disconnect(); };
      o.start(at); o.stop(out+.004);
    }
  }
  function put(now) {
    if (modal || run.state!=="play") return;
    S.drop(run);
    for (const e of run.events) {
      if (e.type==="land") {
        land={ ...e,at:now }; sound(e.perfect?"perfect":"drop",e.streak);
        say(e.perfect?`Perfect！连续 ${e.streak} 次，已叠 ${run.height} 层`:`已叠 ${run.height} 层`);
      } else if (e.type==="coin") {
        coins.push({ ...e,at:now }); sound("coin");
      } else if (e.type==="segment") {
        banners.push({ ...e,at:now }); say(`新主题段：${e.name}`);
      } else {
        const main=S.bounds(run.blocks.at(-1).poly),side=S.bounds(e.poly),dir=Math.sign(side[e.axis]-main[e.axis])||1;
        fragments.push({ ...e,dir,at:now });
        if (e.type==="miss") { lostAt=now; sound("miss"); say("方块落空"); }
      }
    }
    run.events.length=0; sync(); paint();
  }
  function resumeAd() {
    show("ad");
    setTimeout(()=>{
      if (!S.revive(run)) { show("result"); return; }
      fragments=[]; land=null; coins=[]; banners=[]; lostAt=null;
      show(document.hidden?"pause":null); say("已复活，本局无法再复活");
    },950);
  }
  function box(x,y,w,h,r,fill,stroke) {
    ctx.beginPath(); ctx.roundRect(x,y,w,h,r);
    if (fill) { ctx.fillStyle=fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle=stroke; ctx.lineWidth=1; ctx.stroke(); }
  }
  function text(value,x,y,{ size=14,color=ink,weight=700,align="left",font=sans }={}) {
    ctx.textAlign=align; ctx.textBaseline="middle"; ctx.font=`${weight} ${size}px ${font}`;
    ctx.fillStyle=color; ctx.fillText(value,x,y);
  }
  function mid(value,y,style) { text(value,W/2,y,{ ...style,align:"center" }); }
  function button(id,x,y,w,h,label,fn,primary=false) {
    const bump=press?.id===id?2:0;
    box(x,y+bump,w,h,12,primary?"#3b557b":"#fcf0da","#6b7b9baa");
    text(label,x+w/2,y+h/2+bump,{ align:"center",size:primary?16:14,color:primary?pale:ink,weight:850 });
    buttons.push({ id,x,y,w,h,fn });
  }
  function big(id,y,label,fn,primary=false) { button(id,47,y,296,46,label,fn,primary); }
  function header(title,kicker,color=ink) {
    text(kicker,25,43,{ color,font:mono,size:12 });
    text(title,24,82,{ color,size:33,weight:900 });
  }
  function homeView() {
    A.sky(ctx,0,profile.sky);
    header("天际施工队","NO. 10   /   POCKET ARCADE");
    box(263,48,102,42,13,"#fcf2dbab","#fff6dcaa");
    text(`◆ ${profile.coins}`,314,70,{ color:ink,font:mono,size:15,align:"center" });
    const c={ x:0,z:0,y:-80 };
    for (let i=0;i<7;i++) A.brick(ctx,S.rect(0,0,143-i*6,136-i*5),i*TALL,A.blockColor(profile.block,i),c);
    A.brick(ctx,S.rect(-61,0,101,101),7*TALL+15,A.blockColor(profile.block,7),c);
    mid("云端叠叠高",446,{ size:44,weight:950 });
    mid("一指叠塔，从云海到太空",481,{ size:15,color:dim });
    big("endless",504,"开始叠高",()=>start("endless"),true);
    const day=S.dayKey();
    big("daily",561,`每日挑战   ${day.slice(5)}`,()=>start("daily"));
    big("shop",618,"积木与天空商店",()=>{ screen="shop"; tab="block"; show(null); });
    big("lobby",675,"返回大厅",lobby);
    mid(`无尽最高 ${profile.best}   /   今日最高 ${profile.daily[day]??0}`,764,{ color:dim,font:mono,size:13 });
  }
  function shopView() {
    A.sky(ctx,tab==="sky"?26:0,profile.sky);
    header("云端补给站","SKIN STUDIO");
    text(`◆ ${profile.coins}`,364,76,{ align:"right",color:ink,font:mono,size:16 });
    button("blocks",24,127,163,44,"积木材质",()=>{ tab="block"; },tab==="block");
    button("skies",203,127,163,44,"天空主题",()=>{ tab="sky"; },tab==="sky");
    const buyingBlocks=tab==="block",entries=buyingBlocks?S.BLOCKS:S.SKIES;
    entries.forEach((e,i)=>{
      const y=206+i*104,on=profile[tab]===e.id,owned=(buyingBlocks?profile.blocks:profile.skies).includes(e.id);
      box(24,y,342,88,15,"#fff4e3d8","#8192ae");
      text(e.name,47,y+28,{ size:18 });
      if (buyingBlocks) e.colors.forEach((c,j)=>box(47+j*18,y+49,13,13,3,c,"#4e598d60"));
      else text(on?"天空随高度渐变":"更换整条航线色调",47,y+56,{ color:dim,size:12 });
      button(e.id,255,y+24,98,41,owned?(on?"使用中":"装备"):`◆ ${e.price}`,()=>{
        if (S.buy(profile,tab,e.id)) { save(); say(`已装备${e.name}`); } else say("金币不足");
      },!owned && profile.coins>=e.price);
    });
    big("home",695,"返回首页",home);
  }
  function fieldView(now) {
    A.sky(ctx,cam.y/TALL,run.sky);
    const dark=cam.y/TALL>=34,textColor=dark?pale:ink,sub=dark?"#ded8f0":dim,base=run.blocks.at(-1);
    box(18,25,354,119,18,dark?"#24283fa8":"#ffefd67d",dark?"#afa6cc71":"#fff5dda0");
    text(run.mode==="daily"?`每日挑战 / ${run.date.slice(5)}`:"自由叠高 / ENDLESS",34,50,{ size:12,font:mono,color:sub });
    text(`${run.height} 层`,32,89,{ size:34,weight:950,color:textColor });
    text(`◆ ${run.coins}   /   Perfect ${run.perfect}`,35,124,{ color:sub,size:13,font:mono });
    button("pause",260,62,43,42,"Ⅱ",()=>show("pause"));
    button("mute",314,62,43,42,profile.mute?"♪×":"♪",()=>{ profile.mute=!profile.mute; save(); wake(); });
    text(`航段 ${String(Math.floor(run.height/25)+1).padStart(2,"0")} · ${run.mover.stage.name}`,25,177,{ color:textColor,size:13 });
    text(`纪录 ${Math.max(run.prior,run.height)}`,365,177,{ align:"right",color:textColor,size:13 });
    const active=run.state==="play",m=run.mover,t=now-(land?.at??-Infinity),y=base.level*TALL;
    const breathe=reduce.matches?0:Math.sin(m.t*8)*2.3;
    if (active) {
      const { x,z }=S.position(m);
      if (m.stage.wind && !reduce.matches) {
        ctx.globalAlpha=.4;
        for (let i=0;i<4;i++) {
          const px=(m.t*97+i*135)%435-28,py=309+i*56;
          box(px,py,21+i*5,1.4,1,dark?"#e5ddfa":"#fffff4");
        }
        ctx.globalAlpha=1;
      }
      A.outline(ctx,m.form,y+TALL+9,cam,dark?"#fef2d2a0":"#3c57737f");
      if (x+z<0) A.brick(ctx,m.form,y+TALL+11,A.blockColor(run.block,run.height+1),cam,{ x,z,y:breathe,scale:1 });
    }
    for (const b of run.blocks) {
      if (b.level*TALL<cam.y-445) continue;
      const bounce=b===base&&t<310&&!reduce.matches;
      const pulse=bounce&&land.perfect?1+Math.sin(t/310*Math.PI)*.055:1;
      A.brick(ctx,b.poly,b.level*TALL,A.blockColor(run.block,b.level),cam,bounce?
        { x:0,z:0,scale:pulse,y:Math.max(0,1-t/105)*11 }:null);
    }
    if (active) {
      const { x,z }=S.position(m);
      const aligned=Math.hypot(x,z)<=4.8;
      A.outline(ctx,m.form.map(([u,v])=>[u+x,v+z]),y+TALL+1,cam,aligned?"#fff2a0":dark?"#d8e5ff85":"#274f6485");
    }
    if (active) {
      const { x,z }=S.position(m);
      if (x+z>=0) A.brick(ctx,m.form,y+TALL+11,A.blockColor(run.block,run.height+1),cam,{ x,z,y:breathe,scale:1 });
      if (m.coin) A.coin(ctx,...A.project(m.coin.x,y+TALL+44+breathe,m.coin.z,cam),m.t*4);
    }
    for (const f of fragments) {
      const sec=Math.max(0,now-f.at)/1000,slide=f.dir*(42*sec+31*sec*sec);
      if (!reduce.matches) A.brick(ctx,f.poly,f.level*TALL,A.blockColor(run.block,f.level),cam,
        { x:f.axis==="x"?slide:0,z:f.axis==="z"?slide:0,y:10-530*sec*sec,scale:1,roll:f.dir*sec*5.7,axis:f.axis });
    }
    if (land?.perfect && t<705) {
      const { x,z }=S.bounds(land.poly),[px,py]=A.project(x,land.level*TALL,z,cam),k=Math.max(0,1-t/705);
      if (!reduce.matches) A.halo(ctx,px,py,k);
      const h=py-103-(1-k)*23;
      box(px-73,h-19,146,37,16,dark?"#37304d":"#475477");
      text(`Perfect${land.streak>1?` ×${land.streak}`:"!"}`,px,h,{ size:19,color:gold,align:"center",weight:950,font:mono });
    }
    for (const e of coins) {
      const [x,p]=A.project(e.x,e.level*TALL+42,e.z,cam),t=(now-e.at)/620;
      text("+2 ◆",x,p-22*t,{ color:dark?gold:"#79522a",size:15,align:"center",font:mono });
    }
    box(23,718,344,78,17,dark?"#22263cec":"#fff1dbed",dark?"#b3a0c36b":"#fff8e6b0");
    mid(run.height<3?"方块在塔顶对齐时，点任意空白处":"点一下落下方块",742,{ color:textColor,size:15 });
    if (banners.length) {
      box(56,658,278,42,15,"#36486d","#ffe7b4");
      mid(`新航段 · ${banners.at(-1).name}`,679,{ color:gold,size:15 });
    }
    mid("25 层一换景  /  连续 3 次 Perfect 恢复少许宽度",776,{ color:textColor,size:12 });
  }
  function menu() {
    ctx.fillStyle="#172038ac"; ctx.fillRect(0,0,W,H); buttons=[];
    box(20,209,350,modal==="result"?457:397,22,"#fff1db","#fff9ec");
    if (modal==="result") {
      mid("本次施工完成",256,{ size:28,weight:900 });
      mid(`${run.height} 层`,314,{ size:45,weight:950 });
      mid(`Perfect ${run.perfect}   /   金币 +${run.coins}`,358,{ size:15,color:dim,font:mono });
      mid(`最高纪录 ${Math.max(run.prior,run.height)} 层`,391,{ color:dim });
      mid(run.height>run.prior?"新的高度纪录！":`差 ${run.prior+1-run.height} 层破纪录`,420,{ color:"#83522c",size:14 });
      if (!run.revived) big("ad",450,"模拟广告 · 复活一次",resumeAd,true);
      big("retry",507,"再叠一塔",()=>start(run.mode),run.revived);
      big("home",564,"返回首页",home);
    } else if (modal==="ad") {
      mid("模拟广告",317,{ size:31,weight:900 });
      mid("无需联网，结束后回到原塔",369,{ color:dim });
    } else {
      mid("施工暂停",269,{ size:32,weight:900 });
      big("resume",314,"继续叠高",()=>show(null),true);
      big("retry",373,"重新开局",()=>start(run.mode));
      big("home",432,"返回首页",home);
      big("lobby",491,"返回大厅",lobby);
    }
  }
  function draw(now) {
    frame=null; buttons=[];
    if (screen==="field" && !modal && !document.hidden) {
      const dt=last===null?0:Math.min(.05,(now-last)/1000); last=now;
      S.step(run,dt);
      const b=S.bounds(run.blocks.at(-1).poly),r=reduce.matches?1:1-Math.exp(-12*dt);
      cam.x+=(b.x-cam.x)*r; cam.z+=(b.z-cam.z)*r; cam.y+=(run.height*TALL-cam.y)*r;
      fragments=fragments.filter((e)=>now-e.at<1060); coins=coins.filter((e)=>now-e.at<620); banners=banners.filter((b)=>now-b.at<1550);
      if (lostAt!==null && now-lostAt>(reduce.matches?100:730)) show("result");
    }
    if (screen==="home") homeView(); else if (screen==="shop") shopView(); else fieldView(now);
    if (modal) menu();
    canvas.dataset.screen=modal??screen;
    canvas.dataset.gameState=modal||screen==="shop"?"menu":screen==="field"?"playing":"ready";
    if (run) canvas.dataset.height=run.height; else delete canvas.dataset.height;
    if (screen==="field" && !modal && !document.hidden) paint();
  }
  function fit() {
    const r=canvas.getBoundingClientRect(),d=Math.min(3,devicePixelRatio||1),w=Math.max(1,Math.round(r.width*d)),h=Math.max(1,Math.round(r.height*d));
    if (canvas.width!==w || canvas.height!==h) { canvas.width=w; canvas.height=h; }
    ctx.setTransform(w/W,0,0,h/H,0,0); paint();
  }
  function point(e) {
    const r=canvas.getBoundingClientRect();
    return { x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height };
  }
  const buttonAt=(p)=>buttons.findLast((b)=>p.x>=b.x&&p.x<b.x+b.w&&p.y>=b.y&&p.y<b.y+b.h);
  const canDrop=()=>!modal&&screen==="field"&&run.state==="play";
  canvas.addEventListener("pointerdown",(e)=>{
    if (!e.isPrimary || e.button!==0) return;
    const b=buttonAt(point(e));
    if (!b && !canDrop()) return;
    wake(); press={ pointer:e.pointerId,id:b?.id }; canvas.setPointerCapture(e.pointerId); paint();
  });
  canvas.addEventListener("pointerup",(e)=>{
    if (press?.pointer!==e.pointerId) return;
    const id=press.id,b=buttonAt(point(e)); press=null;
    if (id && b?.id===id) b.fn();
    else if (!id && !b && canDrop()) put(performance.now());
    paint();
  });
  function cancel(e) { if (press?.pointer===e.pointerId) { press=null; paint(); } }
  canvas.addEventListener("pointercancel",cancel); canvas.addEventListener("lostpointercapture",cancel);
  document.addEventListener("visibilitychange",()=>{ if (document.hidden && canDrop()) show("pause"); });
  window.addEventListener("keydown",(e)=>{
    if (e.repeat) return;
    if (e.key==="Escape" && screen==="field" && (canDrop()||modal==="pause")) show(modal?null:"pause");
    if (e.code==="Space" && canDrop()) { e.preventDefault(); wake(); put(performance.now()); }
  });
  new ResizeObserver(fit).observe(canvas); window.addEventListener("resize",fit); fit();
})();
