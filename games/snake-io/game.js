PocketArcade.ready.then(function () {
  "use strict";
  const S=globalThis.SnakeIO,A=globalThis.SnakeArt,{ W,H,SIZE }=S;
  const canvas=document.querySelector("canvas"),c=canvas.getContext("2d",{ alpha:false }),notice=document.querySelector("#announcement");
  PocketArcade.guardRestarts(canvas);
  const world=document.createElement("canvas"); world.width=W; world.height=H;
  const wc=world.getContext("2d",{ alpha:false }),tiles=new Map();
  const key="pocket-arcade:snake-io:v1",paper="#f8ebcb",dim="#abc8b9",mint="#aee2b3";
  const mono="ui-monospace, Consolas, monospace",sans='system-ui, "Pocket CJK", "Microsoft YaHei", sans-serif';
  let data=PocketArcade.readSave(key,S.profile);
  let screen="home",modal=null,run,cam,frame=null,last=null,carry=0,tab="skin",buttons=[],joystick,accelerate,menuPress,feed=[],fx=[],audio;
  let cursorAngle=NaN,visible=0,rankOpen=true,shopNotice;
  const held=new Set(),clearInputs=()=>{ joystick=accelerate=menuPress=null; held.clear(); cursorAngle=NaN; };
  const paint=()=>{ if (frame===null) frame=requestAnimationFrame(draw); };
  const say=(words)=>{ notice.textContent=words; };
  const save=PocketArcade.saveStore(key,S.profile,(latest)=>{ data=latest; PocketArcade.mute(audio,data.mute); paint(); });
  const lobby=()=>{ location.href="../../index.html"; };
  const sync=()=>{ if (run && (S.runCoins(run)>run.paid||Math.floor(run.peak)>data.best)) save((latest)=>S.bank(run,latest)); };
  function show(m) { modal=m; clearInputs(); last=null; carry=0; paint(); }
  function home() { sync(); run=null; shopNotice=null; tiles.clear(); screen="home"; show(null); }
  function focus() {
    const zoom=Math.max(.59,.716-(S.rad(run.player)-9)*.006);
    return { x:run.player.x-W/zoom/2,y:run.player.y-H/zoom*.54,zoom };
  }
  function start(mode) {
    run=S.create(data,mode); cam=focus(); tiles.clear(); feed=[]; fx=[]; screen="field"; show(null);
    say(mode==="timed"?"五分钟长度赛开始":"无尽竞技开始，拖动摇杆转向");
  }
  function revive() {
    show("ad");
    PocketArcade.rewardTimer(900,()=>{
      if (modal!=="ad") return;
      if (!S.revive(run)) { show("result"); return; }
      cam=focus(); show(null); say("已复活，无尽模式每局仅一次");
    },true);
  }
  function wake() {
    if (data.mute) return;
    try {
      const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
      if (!Audio) return;
      audio??=new Audio();
      void PocketArcade.resumeAudio(audio).catch(()=>{});
    } catch {}
  }
  const lossText=(e)=>e.mutual?`你与 ${e.killer} 同归于尽`:e.killer?`撞上 ${e.killer} 的蛇身`:"撞到竞技场边界";
  function sound(up) {
    if (data.mute || audio?.state!=="running") return;
    for (const [i,hz] of (up?[493,622,784]:[271,179]).entries()) {
      const at=audio.currentTime+i*.07,end=at+.125,o=audio.createOscillator(),v=audio.createGain();
      o.type="triangle"; o.frequency.value=hz;
      v.gain.setValueAtTime(.001,at); v.gain.exponentialRampToValueAtTime(.08,at+.012); v.gain.exponentialRampToValueAtTime(.001,end);
      o.connect(v); v.connect(PocketArcade.output(audio)); o.onended=()=>{ o.disconnect(); v.disconnect(); }; o.start(at); o.stop(end+.001);
    }
  }
  function update(now) {
    const target=focus();
    const x=Number(held.has("ArrowRight")||held.has("KeyD"))-Number(held.has("ArrowLeft")||held.has("KeyA"));
    const y=Number(held.has("ArrowDown")||held.has("KeyS"))-Number(held.has("ArrowUp")||held.has("KeyW"));
    const boost=Boolean(accelerate)||held.has("Space")||(joystick?.outsideSince!=null&&now-joystick.outsideSince>=410);
    S.control(run,x||y?Math.atan2(y,x):cursorAngle,boost);
    if (last!==null) carry+=Math.min(.075,(now-last)/1000); last=now;
    while (carry>=S.DT && run.phase==="play") { S.step(run); carry-=S.DT; }
    const t=focus(),jump=Math.hypot(t.x-target.x,t.y-target.y)>250,follow=jump?1:.23;
    for (const k of ["x","y","zoom"]) cam[k]+=(t[k]-cam[k])*follow;
    const playerDeath=run.events.findLast((e)=>e.target===0);
    for (const e of run.events) {
      if (e.mutual && (e.id===0 || e.target!==0 && e.id>e.target)) continue;
      const words=e.target===0?lossText(e):e.mutual?`${e.killer} 与 ${e.victim} 同归于尽`:
        e.killer?`${e.killer} 击倒 ${e.victim}`:`${e.victim} 撞到边界`;
      feed.unshift({ words,at:now,own:e.id===0||e.target===0 });
      if (e.id===0) {
        if (!playerDeath) { say(words); sound(true); }
        if (e.chain>=2) fx.push({ ...e,at:now,words:`${e.chain} 连杀！` });
      }
    }
    if (playerDeath) { say(lossText(playerDeath)); sound(false); }
    run.events.length=0; feed=feed.filter((e)=>now-e.at<4500).slice(0,3); fx=fx.filter((e)=>now-e.at<1100);
    sync();
    if (run.phase!=="play") show("result");
  }
  const box=(...args)=>A.box(c,...args),dot=(...args)=>A.dot(c,...args);
  function text(value,x,y,{ size=14,color=paper,weight=700,align="left",font=sans }={}) {
    c.font=`${weight} ${size}px ${font}`; c.textAlign=align; c.textBaseline="middle"; c.fillStyle=color; c.fillText(value,x,y);
  }
  const mid=(v,y,s)=>text(v,W/2,y,{ ...s,align:"center" });
  function btn(id,x,y,w,h,title,fn,primary=false) {
    const off=menuPress?.id===id?2:0;
    box(x,y+off,w,h,12,primary?"#97cda0":"#304d49",primary?"#cae6b7":"#708e78");
    text(title,x+w/2,y+h/2+off,{ size:primary?16:14,align:"center",color:primary?"#1e3931":paper,weight:850 });
    buttons.push({ id,x,y,w,h,fn });
  }
  const big=(id,y,title,fn,primary=false)=>btn(id,45,y,300,47,title,fn,primary);
  function base() {
    const g=c.createLinearGradient(0,0,W,H);
    g.addColorStop(0,"#213b3a"); g.addColorStop(.55,"#193332"); g.addColorStop(1,"#25433c"); c.fillStyle=g; c.fillRect(0,0,W,H);
    for (let i=0;i<58;i++) dot((26+i*151+i*i*9)%W,(23+i*119+i*i*3)%H,i%6?1.2:2.15,S.TONES[i%S.TONES.length]+"a0");
  }
  function homeView() {
    box(23,25,344,67,14,"#254542","#648377");
    text("NO. 12   /   POCKET ARCADE",41,48,{ size:12,font:mono,color:dim });
    text("发光牧场",41,72,{ size:17,color:mint }); text(`◆ ${data.coins}`,349,59,{ align:"right",font:mono,color:"#f9d792" });
    box(34,133,322,243,23,"#203d3b","#648377");
    const main=S.SKINS.find((s)=>s.id===data.skin);
    for (const [k,color] of [[0,main.body],[1,S.SKINS[1].body]]) {
      const pts=Array.from({ length:56 },(_,i)=>{ const a=i/55*Math.PI*1.63+.58+k*Math.PI; return [195+Math.cos(a)*(k?95:117),253+Math.sin(a)*(k?62:82)]; });
      A.line(c,pts,24,"#172d30"); A.line(c,pts,19,color); A.line(c,pts.map(([x,y])=>[x,y-3]),6,k?S.SKINS[1].light:main.light);
      const a=pts.at(-1),b=pts.at(-2); A.head(c,...a,Math.atan2(a[1]-b[1],a[0]-b[0]),12,k?S.SKINS[1]:main,k?"leaf":data.hat);
    }
    mid("贪吃蛇大作战",435,{ size:38,weight:950 });
    mid("吃光点 · 冲刺截击 · 争夺长度榜",472,{ size:14,color:dim });
    big("endless",490,"无尽竞技",()=>start("endless"),true);
    big("timed",549,"五分钟长度赛",()=>start("timed"));
    big("shop",608,"花纹和头饰",()=>{ screen="shop"; tab="skin"; show(null); });
    big("lobby",667,"返回大厅",lobby);
    mid(`最高长度 ${data.best||"—"}`,762,{ size:14,color:mint,font:mono });
  }
  function shopView() {
    text("发光补给站",24,62,{ size:32,weight:950 });
    text(`◆ ${data.coins}`,366,66,{ size:16,font:mono,color:"#f9d792",align:"right" });
    btn("skin",25,118,160,43,"蛇身花纹",()=>{ tab="skin"; },tab==="skin");
    btn("hat",205,118,160,43,"头饰",()=>{ tab="hat"; },tab==="hat");
    const items=tab==="skin"?S.SKINS:S.HATS;
    items.forEach((item,i)=>{
      const y=209+i*102,active=data[tab]===item.id,owned=data[tab+"s"].includes(item.id);
      box(24,y,342,86,14,"#254744","#648377");
      A.head(c,62,y+43,-.6,17,tab==="skin"?item:S.SKINS[0],tab==="hat"?item.id:data.hat);
      text(item.name,96,y+42,{ size:16 });
      const nudge=shopNotice?.id===item.id&&!shopNotice.bought?4:0;
      btn(item.id,252+nudge,y+22,96,42,owned?(active?"已装备":"装备"):`◆ ${item.price}`,()=>{
        const bought=save((latest)=>S.buy(latest,tab,item.id));
        const message=bought?`已装备${item.name}`:"金币不足";
        const notice={id:item.id,message,bought};
        shopNotice=notice; say(message); paint();
        setTimeout(()=>{ if (shopNotice===notice) { shopNotice=null; paint(); } },2100);
      },!owned && data.coins>=item.price);
    });
    big("home",686,"返回首页",home);
    if (shopNotice) mid(shopNotice.message,751,{color:shopNotice.bought?mint:"#ffdb9a",size:17});
  }
  const len=(s)=>Math.floor(s.len);
  function timeLabel(secs) { const s=Math.max(0,Math.floor(secs)); return `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`; }
  function mini() {
    const z=81,x=21,y=110;
    box(x,y,z,z,10,"#122c30df","#759887");
    c.save(); c.beginPath(); c.roundRect(x+4,y+4,z-8,z-8,7); c.clip();
    for (const s of run.snakes) if (s.alive) dot(x+5+s.x/SIZE*(z-10),y+5+s.y/SIZE*(z-10),s.id?1.32:3.2,s.id?"#a9c9a3":"#f8d793");
    c.restore(); text("小地图",x+1,y+95,{ size:10,color:dim });
  }
  function fieldView(now) {
    visible=A.scene(wc,run,cam,tiles);
    c.drawImage(world,0,0);
    box(15,20,360,72,15,"#173332ed","#6a8c7e");
    text(run.mode==="timed"?`限时 ${timeLabel(Math.ceil(S.LIMIT-run.t))}`:`无尽 ${timeLabel(run.t)}`,30,44,{ size:12,font:mono,color:mint });
    text(`长度 ${len(run.player)}  /  击杀 ${run.player.kills}`,30,69,{ size:16,weight:900 });
    btn("pause",258,36,43,40,"Ⅱ",()=>show("pause"));
    btn("mute",319,36,42,40,data.mute?"♪×":"♪",()=>{ save((latest)=>{ latest.mute=!latest.mute; }); wake(); });
    mini();
    box(247,109,128,rankOpen?243:39,12,"#173033e5","#648477");
    const place=run.rank.indexOf(run.player)+1;
    text(rankOpen?"长度榜 / TOP 10":`当前第 ${place} 名`,259,128,{ size:11,color:mint,font:mono });
    text(rankOpen?"▴":"▾",364,128,{ size:14,align:"right",color:mint });
    buttons.push({ id:"rank",x:247,y:109,w:128,h:39,fn:()=>{ rankOpen=!rankOpen; paint(); } });
    if (rankOpen) run.rank.slice(0,10).forEach((s,i)=>{
      const y=150+i*19.2;
      if (!s.id) box(253,y-8.5,116,17,4,"#476553");
      text(i+1,258,y,{ size:10,font:mono,color:dim });
      text(s.name,276,y,{ size:11,color:s.id?paper:"#fce1a0" });
      text(len(s),365,y,{ size:10,align:"right",font:mono,color:"#e8d9b1" });
    });
    for (const [i,e] of feed.entries()) {
      const y=225+i*27; box(16,y-10,192,21,7,"#173236df");
      text(e.words,23,y,{ size:11,color:e.own?"#ffe0a1":dim });
    }
    for (const s of run.snakes) {
      const x=(s.x-cam.x)*cam.zoom,y=(s.y-cam.y)*cam.zoom;
      const labelY=y-S.rad(s)*cam.zoom-9;
      if (s.id && s.alive && x>25 && x<W-25 && labelY>99 && labelY<693 &&
          (x>127||labelY>215) && (x<221||labelY>(rankOpen?360:155)) && (x>220||labelY<210||labelY>290||!feed.length)) {
        text(s.name,x,labelY,{ align:"center",size:9,color:"#eff0cf" });
      }
    }
    for (const e of fx) {
      const t=(now-e.at)/1100;
      c.globalAlpha=1-t;
      text(e.words,195,385-45*t,{ align:"center",size:28,color:"#ffe194",weight:950 }); c.globalAlpha=1;
    }
    if (!run.player.alive && run.phase==="play") {
      box(66,362,258,59,18,"#173236ec","#99baa6");
      mid("准备重生…",391,{ size:21,color:paper });
    }
    const j=joystick??{ x:81,y:728,dx:0,dy:0 };
    dot(j.x,j.y,43,"#172c30ad"); dot(j.x,j.y,35,"#92bdab35"); dot(j.x+j.dx,j.y+j.dy,15,"#c6e2baca");
    dot(312,725,46,run.player.boost?"#a4d4a3":"#213d3bd9");
    dot(312,725,37,run.player.boost?"#84b294":"#527c70");
    text("»",312,712,{ align:"center",size:28,color:paper,font:mono });
    text("按住冲刺",312,741,{ align:"center",size:11,color:paper });
    box(29,788,332,23,9,"#183033de");
    mid(run.player.len<=87?"长度不足，先吃光点补充":"拖动转向  /  按住冲刺键或摇杆外圈",799,{ size:11,color:dim });
  }
  function menu() {
    c.fillStyle="#132327ba"; c.fillRect(0,0,W,H); buttons=[];
    box(20,197,350,modal==="result"?452:391,21,"#274542","#99ae8e");
    if (modal==="result") {
      const timed=run.phase==="done",rank=run.rank.indexOf(run.player)+1;
      mid(timed?"五分钟赛结束":"蛇蛇出局",245,{ size:29,weight:950 });
      if (!timed&&run.death) mid(lossText(run.death),280,{ size:14,color:"#ffdb9a" });
      mid(timed?`第 ${rank} 名 / ${run.rank.length}`:`最高长度 ${Math.floor(run.peak)}`,315,{ size:31,color:"#f6d88d",weight:950 });
      mid(`终场长度 ${len(run.player)} · 击杀 ${run.player.kills}`,366,{ color:mint });
      mid(`历史最高 ${data.best}  /  金币 +${run.paid}`,400,{ size:13,color:dim });
      if (!timed && !run.revived) big("revive",437,"模拟广告 · 复活一次",revive,true);
      big("retry",495,"再来一局",()=>start(run.mode),timed||run.revived);
      big("home",554,"返回首页",home);
    } else if (modal==="ad") {
      mid("模拟广告",314,{ size:31,color:paper }); mid("无需联网，即将回到竞技场",372,{ color:dim });
    } else {
      mid("竞技暂停",252,{ size:31,weight:950 });
      big("resume",295,"继续竞技",()=>show(null),true);
      big("retry",354,"重新开局",()=>start(run.mode));
      big("home",413,"返回首页",home);
      big("lobby",472,"返回大厅",lobby);
    }
  }
  function draw(now) {
    frame=null; buttons=[];
    if (screen==="field" && !modal && !document.hidden) update(now);
    if (screen==="field") fieldView(now);
    else { base(); if (screen==="home") homeView(); else shopView(); }
    if (modal) menu();
    canvas.dataset.screen=modal??screen;
    canvas.dataset.gameState=modal||screen==="shop"?"menu":screen==="field"?"playing":"ready";
    if (screen==="field") {
      canvas.dataset.visibleAi=visible; canvas.dataset.food=run.foodCount;
      canvas.dataset.length=len(run.player); canvas.dataset.boost=run.player.boost;
      canvas.dataset.rank=rankOpen?"open":"closed"; canvas.dataset.phase=run.phase;
      if (!modal && !document.hidden) paint();
    }
  }
  function fit() {
    const r=canvas.getBoundingClientRect(),d=Math.min(3,devicePixelRatio||1),w=Math.max(1,Math.round(r.width*d)),h=Math.max(1,Math.round(r.height*d));
    if (canvas.width!==w || canvas.height!==h) { clearInputs(); canvas.width=w; canvas.height=h; }
    c.setTransform(w/W,0,0,h/H,0,0); paint();
  }
  function point(e) {
    const r=canvas.getBoundingClientRect(); return { x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height };
  }
  const btnAt=(p)=> PocketArcade.targetAt(canvas, W, H, buttons, p.x, p.y);
  const playing=()=>screen==="field"&&!modal;
  canvas.addEventListener("pointerdown",(e)=>{
    if (e.button!==0) return;
    const p=point(e),b=btnAt(p);
    if (b) menuPress={ id:b.id,pointer:e.pointerId };
    else if (!playing()) return;
    else if (Math.hypot(p.x-312,p.y-725)<53 && !accelerate) accelerate={ pointer:e.pointerId };
    else if (e.pointerType!=="mouse" && !joystick) joystick={ ...p,pointer:e.pointerId,outsideSince:null,dx:0,dy:0 };
    else if (e.pointerType==="mouse") accelerate={ pointer:e.pointerId };
    else return;
    wake(); canvas.setPointerCapture(e.pointerId); paint();
  });
  canvas.addEventListener("pointermove",(e)=>{
    if (!playing()) return;
    const p=point(e);
    if (joystick?.pointer===e.pointerId) {
      const dx=p.x-joystick.x,dy=p.y-joystick.y,d=Math.hypot(dx,dy),k=Math.min(1,36/(d||1));
      Object.assign(joystick,{ dx:dx*k,dy:dy*k,outsideSince:d>36?(joystick.outsideSince??performance.now()):null });
      if (d>7) cursorAngle=Math.atan2(dy,dx);
    } else if (e.pointerType==="mouse") {
      const x=(run.player.x-cam.x)*cam.zoom,y=(run.player.y-cam.y)*cam.zoom;
      if (Math.hypot(p.x-x,p.y-y)>7) cursorAngle=Math.atan2(p.y-y,p.x-x);
    }
  });
  function release(e,dispatch) {
    if (joystick?.pointer===e.pointerId) joystick=null;
    if (accelerate?.pointer===e.pointerId) accelerate=null;
    if (menuPress?.pointer===e.pointerId) {
      const b=btnAt(point(e)),id=menuPress.id; menuPress=null;
      if (dispatch && b?.id===id) { wake(); PocketArcade.activate(canvas, b, e); }
    }
    paint();
  }
  canvas.addEventListener("pointerup",(e)=>release(e,true));
  canvas.addEventListener("pointercancel",(e)=>release(e,false)); canvas.addEventListener("lostpointercapture",(e)=>release(e,false));
  window.addEventListener("keydown",(e)=>{
    if (e.code==="Escape" && screen==="field" && (!modal||modal==="pause") && !e.repeat) show(modal?null:"pause");
    if (playing() && ["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowLeft","ArrowDown","ArrowRight","Space"].includes(e.code)) {
      e.preventDefault(); held.add(e.code); wake();
    }
  });
  window.addEventListener("keyup",(e)=>held.delete(e.code));
  PocketArcade.onBackground(()=>{ if (playing()) show("pause"); });
  new ResizeObserver(fit).observe(canvas); window.addEventListener("resize",fit); fit();
});
