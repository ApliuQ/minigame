PocketArcade.ready.then(function () {
  "use strict";
  const D=globalThis.DeepFishing,A=globalThis.FishingArt,{ W,H }=D;
  const canvas=document.querySelector("canvas"),c=canvas.getContext("2d",{ alpha:false }),notice=document.querySelector("#announcement");
  PocketArcade.guardRestarts(canvas);
  const key="pocket-arcade:deep-fishing:v1",sand="#ffeec8",mint="#bbe8d4",soft="#9cbfc5",gold="#ffce83";
  const sans='system-ui, "Pocket CJK", "Microsoft YaHei", sans-serif',mono="ui-monospace, Consolas, monospace";
  let data=PocketArcade.readSave(key,D.profile);
  let screen="home",overlay=null,catalog=data.selected,run,frame=null,last=null,carry=0,btns=[],pressed,drag,fx=[],toast="",until=0,audio,scrollTick=0;
  const say=(s)=>{ notice.textContent=s; };
  const save=PocketArcade.saveStore(key,D.profile,(latest)=>{ data=latest; PocketArcade.mute(audio,data.mute); paint(); });
  const paint=()=>{ if (frame===null) frame=requestAnimationFrame(draw); };
  const lobby=()=>{ location.href="../../index.html"; };
  let abandon;
  function leave(action) {
    if (!run.loot&&!run.caught.length) return action();
    abandon=action; switchTo("field","abandon");
  }
  function notify(s) { toast=s; until=performance.now()+2150; say(s); setTimeout(paint,2200); paint(); }
  const gained=save((latest)=>D.offline(latest));
  if (gained) notify(`离线渔船带回 ${gained} 金币`);
  function switchTo(view,modal=null) {
    if (screen!==view || overlay!==modal) { toast=""; until=0; }
    screen=view; overlay=modal; last=null; carry=0; pressed=drag=null; paint();
  }
  function start() {
    run=D.create(data,data.selected); fx=[]; scrollTick=0; switchTo("field"); say("下钩，左右拖动躲鱼");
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
  function tone(hz,dur=.12,vol=.05,to=hz,type="sine",offset=0) {
    if (data.mute||audio?.state!=="running") return;
    const o=audio.createOscillator(),v=audio.createGain(),at=audio.currentTime+offset,end=at+dur;
    o.type=type; o.frequency.setValueAtTime(hz,at); o.frequency.exponentialRampToValueAtTime(to,end);
    v.gain.setValueAtTime(.001,at); v.gain.exponentialRampToValueAtTime(vol,at+.008); v.gain.exponentialRampToValueAtTime(.001,end);
    o.connect(v); v.connect(PocketArcade.output(audio)); o.onended=()=>{ o.disconnect(); v.disconnect(); }; o.start(at); o.stop(end+.001);
  }
  function update(now) {
    if (last!==null) carry+=Math.min(.07,(now-last)/1000);
    last=now;
    while (carry>=D.DT && run.phase!=="result") { D.step(run); carry-=D.DT; }
    if (run.phase==="up"&&run.t>=scrollTick) { scrollTick=run.t+.095; tone(205,.058,.027,108,"triangle"); }
    for (const e of run.events) {
      if (e.type==="pull") { tone(449,.20,.07,257,"triangle"); say("开始收线，拖动勾鱼"); }
      if (e.type==="catch") tone(525+run.caught.length*37,.1,.05,760,"triangle");
      if (e.type==="jelly") { tone(156,.27,.08,77,"triangle"); notify(e.lost?`水母撞掉了${e.lost}`:"鱼钩碰到水母"); }
      if (e.type==="splash") { tone(104,.28,.09,55,"triangle"); say("出水，点鱼或宝箱赚金币"); }
      if (e.type==="miss") { tone(221,.075,.025,112,"triangle"); fx.push({ ...e,at:now }); }
      if (e.type==="coin") {
        tone(543+e.combo*112,.17,.075,800+e.combo*125,"triangle");
        tone(922+e.combo*123,.15,.045,1200+e.combo*145,"sine",.049);
        fx.push({ ...e,at:now });
      }
    }
    run.events.length=0; fx=fx.filter((f)=>now-f.at<660);
    if (run.phase==="result" && save((latest)=>{
      if (!D.settle(run,latest)) return false;
      latest.away=Date.now(); return true;
    })) {
      switchTo("field","result");
      say(`本次获得 ${run.loot} 金币，最深 ${Math.floor(run.maxDepth)} 米`);
    }
  }
  const box=(...args)=>A.box(c,...args),oval=(...args)=>A.oval(c,...args);
  function text(value,x,y,size=14,color=sand,align="left",weight=700,font=sans) {
    c.font=`${weight} ${size}px ${font}`; c.fillStyle=color; c.textAlign=align; c.textBaseline="middle"; c.fillText(value,x,y);
  }
  const mid=(v,y,s,col,weight)=>text(v,W/2,y,s,col,"center",weight);
  function btn(id,x,y,w,h,title,fn,highlight=false) {
    const off=pressed?.id===id?2:0;
    box(x,y+off,w,h,12,highlight?"#a9dfc1":"#264d59",highlight?"#d7edc0":"#73a5a6");
    text(title,x+w/2,y+h/2+off,highlight?16:14,highlight?"#20464d":sand,"center",850);
    btns.push({ id,x,y,w,h,fn });
  }
  const wide=(id,y,title,fn,p=false)=>btn(id,42,y,306,49,title,fn,p);
  const home=()=>switchTo("home");
  function backdrop() {
    const g=c.createLinearGradient(0,0,0,H); g.addColorStop(0,"#214951"); g.addColorStop(1,"#102c43");
    c.fillStyle=g; c.fillRect(0,0,W,H);
    for (let i=0;i<41;i++) oval((i*89+11)%W,(i*139+71)%H,1+i%3,1+i%3,i%5?"#aacfc138":"#ffde9757");
  }
  const able=(i)=>i<=data.region;
  function ticker() {
    text(`◆ ${data.coins}`,368,53,17,gold,"right",900,mono);
    btn("sound",313,81,54,36,data.mute?"♪×":"♪",()=>{ save((latest)=>{ latest.mute=!latest.mute; }); wake(); });
  }
  function homeView() {
    A.horizon(c,D.REGIONS[data.selected],0,326);
    box(17,18,356,111,17,"#20444bdc","#a6c5b0");
    text("NO. 13   /   POCKET ARCADE",32,44,11,mint,"left",800,mono);
    text("潮汐手记",31,84,23,sand,"left",900); ticker();
    mid("深海钓鱼王",403,39,sand,950); mid("下钩躲鱼 · 收线捞鱼 · 出水点鱼",449,14,mint);
    wide("start",474,`出航 · ${D.REGIONS[data.selected].name}`,start,true);
    btn("atlas",42,541,148,47,"海域航图",()=>switchTo("map"));
    btn("gear",200,541,148,47,"渔具升级",()=>switchTo("gear"));
    btn("fish",42,600,148,47,"鱼类图鉴",()=>{ catalog=data.selected; switchTo("book"); });
    btn("daily",200,600,148,47,"每日任务",()=>switchTo("daily"));
    wide("lobby",661,"返回大厅",lobby);
    mid(`最深 ${data.deepest} 米   /   图鉴 ${Object.keys(data.seen).length} / 40`,756,13,mint);
  }
  function heading(title,sub) {
    text(title,26,53,31,sand,"left",950); text(sub,27,100,13,soft); ticker();
  }
  function mapView() {
    const limit=D.lineLimit(data);
    heading("海域航图",`当前鱼线最长 ${limit} 米`);
    D.REGIONS.forEach((r,i)=>{
      const y=158+i*100;
      box(23,y,344,80,14,"#254957","#678b90");
      oval(57,y+39,19,19,r.bright); oval(56,y+45,15,10,r.dark);
      text(r.name,88,y+28,18); text(`海底 ${r.bottom} 米 · ${limit<r.bottom?"需升级线长":"8 种鱼"}`,88,y+57,12,soft);
      btn(`region-${i}`,253,y+20,102,41,able(i)?(data.selected===i?"当前海域":"选择"):`◆ ${r.price}`,()=>{
        if (save((latest)=>{
          if (i>latest.region&&!D.unlock(latest,i)) return false;
          latest.selected=i; return true;
        })) say(`已选${r.name}`);
        else notify(i>data.region+1?"请先解锁上一个海域":"金币不足");
      },data.selected===i);
    });
    wide("home",700,"返回港口",home);
  }
  function gearView() {
    heading("渔具工房","把出航赚到的金币投入下一趟");
    const detail=["探得更深，接触稀有鱼","一次能带回更多鱼","更快抵达深水，留意走位","拍击范围扩大，可同时命中"];
    D.UP.forEach((u,i)=>{
      const y=174+i*114,l=data.upgrades[u.id];
      box(26,y,338,94,16,"#244a58","#6e9899");
      text(u.name,46,y+28,19); text(detail[i],46,y+62,12,soft);
      text(`Lv.${l+1}`,221,y+26,12,mint,"right",820,mono);
      btn(u.id,240,y+24,108,44,l>=u.max?"已满级":`◆ ${D.cost(u,data)}`,()=>{
        if (save((latest)=>D.upgrade(latest,u.id))) { notify(`${u.name}升级完成`); tone(625,.15,.055,1010,"triangle"); }
        else notify(l>=u.max?"已经是最高级":"金币不足");
      },l<u.max&&data.coins>=D.cost(u,data));
    });
    wide("home",700,"返回港口",home);
  }
  function bookView() {
    heading("鱼类图鉴",`已发现 ${Object.keys(data.seen).length} / 40 种`);
    btn("prev",27,147,55,40,"‹",()=>{ catalog=(catalog+4)%5; });
    btn("next",308,147,55,40,"›",()=>{ catalog=(catalog+1)%5; });
    mid(D.REGIONS[catalog].name,168,19,mint);
    D.FISH.filter((f)=>f.region===catalog).forEach((f,i)=>{
      const x=24+i%2*175,y=216+Math.floor(i/2)*111,seen=data.seen[f.id];
      box(x,y,166,95,14,"#244755",seen?"#92b8aa":"#527581");
      c.globalAlpha=seen?1:.25; A.fish(c,f,x+37,y+36,1,.81,.5); c.globalAlpha=1;
      text(seen?f.name:"未发现",x+66,y+35,13,seen?sand:soft);
      text(`${["常见","稀有","传说"][f.rarity]} · ${Math.round(62+(D.REGIONS[catalog].bottom-62)*f.depth)} 米`,x+15,y+73,12,f.rarity?gold:soft);
      if (seen) text(`×${seen}`,x+153,y+73,11,mint,"right",700,mono);
    });
    wide("home",704,"返回港口",home);
  }
  function dailyView() {
    heading("每日委托","每天按本地日期更新，完成后领取报酬");
    const d=D.daily(data);
    box(26,200,338,244,18,"#254b58","#84ada9");
    text(d.date,49,229,13,mint,"left",700,mono);
    mid(d.label,277,22,sand,900);
    box(63,322,264,9,4,"#142e44");
    if (d.count) box(63,322,264*Math.min(1,d.count/d.goal),9,4,"#aad8b2");
    mid(`${d.count} / ${d.goal}  ·  ◆ ${d.prize}`,354,15,gold);
    btn("claim",99,380,192,43,d.claimed?"已领取":"领取奖励",()=>{
      if (save((latest)=>D.claim(latest))) notify(`到账 ${d.prize} 金币`);
      else notify(d.claimed?"今日奖励已领取":"还未完成委托");
    },!d.claimed&&d.count>=d.goal);
    box(26,480,338,106,16,"#214551","#60878e");
    text("离线渔船",44,512,17); text(`离开时每分钟 ${data.region+1} 金币，最多计八小时。`,44,553,13,soft);
    wide("home",694,"返回港口",home);
  }
  const phaseName={ down:"下钩",up:"收线",air:"出水",result:"结算" };
  function fieldView(now) {
    if (run.phase==="air"||run.phase==="result") {
      A.horizon(c,run.region,run.t,642);
      for (const f of run.air) if (f.active && run.fly>=f.delay) A.fish(c,f.spec,f.x,f.y,1,1.35,run.t*8,Math.sin(f.a)*.47);
      for (const e of fx) {
        const age=Math.max(0,(now-e.at)/660),spread=age*43+9;
        c.globalAlpha=1-Math.min(1,age);
        if (e.type==="coin") {
          for (let i=0;i<8;i++) oval(e.x+Math.cos(i*.785)*spread,e.y+Math.sin(i*.785)*spread-age*21,4,3,i%2?gold:"#fff4bf");
          text(`+${e.coins}${e.combo>1?` · ${e.combo} 连击`:""}`,e.x,e.y-25-age*36,18,"#fff0b6","center",950);
        } else { c.beginPath(); c.arc(e.x,e.y,spread*.5,0,Math.PI*2); c.strokeStyle="#fff7d7"; c.lineWidth=1.5; c.stroke(); }
        c.globalAlpha=1;
      }
    } else A.underwater(c,run);
    box(16,20,358,81,15,"#183e50ee","#9fbbb4");
    text(`${run.region.name}   /   ${phaseName[run.phase]}`,30,45,12,mint,"left",800);
    text(`${Math.floor(run.phase==="down"||run.phase==="up"?run.depth:run.maxDepth)} 米`,30,75,23,sand,"left",950,mono);
    text(`钩 ${run.caught.length}/${run.capacity}`,170,75,13,mint);
    btn("pause",258,39,44,41,"Ⅱ",()=>switchTo("field","pause"));
    btn("sound",317,39,44,41,data.mute?"♪×":"♪",()=>{ save((latest)=>{ latest.mute=!latest.mute; }); wake(); });
    const note={ down:D.sheltered(run)?"下潜保护中 · 可安全穿过浅层鱼群":"左右拖动躲鱼 · 碰到鱼或触底就收线",up:"左右拖动勾鱼 · 小心水母撞掉渔获",air:"点空中的鱼或宝箱 · 连续命中加倍率",result:"渔获已入图鉴" }[run.phase];
    box(22,772,346,33,10,"#163749ea","#688d93"); mid(note,788,13,mint);
    if (run.phase==="air") {
      box(19,115,124,36,12,"#234956e8"); text(`本轮 ◆ ${run.loot}`,31,132,14,gold);
      const time=Math.max(0,1-(run.fly-run.lastHit)/D.CHAIN_WINDOW);
      if (run.combo>0 && time>0) {
        box(245,115,126,36,10,"#234956e8");
        text(`连击 ×${run.combo}`,258,129,13,gold);
        box(256,139,102,4,2,"#142e44"); box(256,139,102*time,4,2,gold);
      }
    }
  }
  function modalView() {
    btns=[]; c.fillStyle="#101e32a8"; c.fillRect(0,0,W,H);
    box(19,198,352,overlay==="result"?438:403,20,"#254b57","#b3cbbb");
    if (overlay==="abandon") {
      mid("放弃本次出航？",258,26,sand,930);
      mid(run.loot?`已收获的 ${run.loot} 金币将不计入`:"尚未结算的鱼获将丢失",321,14,soft);
      wide("keep",364,"继续保留鱼获",()=>switchTo("field","pause"),true);
      wide("confirm",432,"确认放弃",abandon);
      return;
    }
    if (overlay==="pause") {
      mid("出航暂停",246,30,sand,930);
      wide("resume",289,"继续出航",()=>switchTo("field"),true);
      wide("restart",350,"重新下钩",()=>leave(start));
      wide("home",411,"返回港口",()=>leave(home));
      wide("lobby",472,"返回大厅",()=>leave(lobby));
      return;
    }
    mid("渔获入港",253,32,sand,950);
    mid(`◆ +${run.loot}`,323,41,gold,950);
    mid(`最深 ${Math.floor(run.maxDepth)} 米 · 上岸 ${run.caught.length} 件`,379,16,mint);
    mid(run.caught.length&&!run.loot?"鱼出水后点击切鱼换币":`击中 ${run.hits} 条鱼 · 最高 ${run.bestCombo} 连击`,409,14,soft);
    wide("again",451,"再钓一竿",start,true);
    wide("home",513,"返回港口",home);
    wide("lobby",575,"返回大厅",lobby);
  }
  function draw(now) {
    frame=null; btns=[];
    if (screen==="field"&&!overlay&&!document.hidden) update(now);
    if (screen==="field") fieldView(now);
    else {
      backdrop();
      ({ home:homeView,map:mapView,gear:gearView,book:bookView,daily:dailyView })[screen]();
    }
    if (overlay) modalView();
    if (toast&&now<until) { box(28,731,334,31,9,"#1e3c53ef","#8ba6a4"); mid(toast,746,12,sand); }
    canvas.dataset.screen=overlay??screen;
    canvas.dataset.gameState=overlay?"menu":screen==="field"?"playing":screen==="home"?"ready":"menu";
    if (screen==="field") {
      canvas.dataset.phase=run.phase; canvas.dataset.depth=Math.floor(run.depth); canvas.dataset.loot=run.loot;
      if (!overlay&&!document.hidden) paint();
    }
  }
  function point(e) {
    const rect=canvas.getBoundingClientRect();
    return { x:(e.clientX-rect.left)*W/rect.width,y:(e.clientY-rect.top)*H/rect.height };
  }
  const btnAt=({ x,y })=> PocketArcade.targetAt(canvas, W, H, btns, x, y);
  function fit() {
    const rect=canvas.getBoundingClientRect(),d=Math.min(3,devicePixelRatio||1);
    canvas.width=Math.max(1,Math.round(rect.width*d)); canvas.height=Math.max(1,Math.round(rect.height*d));
    c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0); paint();
  }
  const active=()=>screen==="field"&&!overlay;
  canvas.addEventListener("pointerdown",(e)=>{
    if (e.button!==0 || drag!=null || pressed) return;
    const at=point(e),b=btnAt(at); wake();
    if (b) pressed={ id:b.id,pointer:e.pointerId };
    else if (active()) {
      if (run.phase==="air") D.pop(run,at.x,at.y);
      else { drag=e.pointerId; D.steer(run,at.x); }
    } else return;
    canvas.setPointerCapture(e.pointerId); paint();
  });
  canvas.addEventListener("pointermove",(e)=>{
    if (active()&&drag===e.pointerId&&run.phase!=="air") D.steer(run,point(e).x);
  });
  function release(e,apply) {
    if (drag===e.pointerId) drag=null;
    if (pressed?.pointer===e.pointerId) {
      const b=btnAt(point(e)),id=pressed.id; pressed=null;
      if (apply && b?.id===id) PocketArcade.activate(canvas, b, e);
    }
    paint();
  }
  canvas.addEventListener("pointerup",(e)=>release(e,true));
  canvas.addEventListener("pointercancel",(e)=>release(e,false));
  canvas.addEventListener("lostpointercapture",(e)=>release(e,false));
  window.addEventListener("keydown",(e)=>{
    if (e.code==="Escape"&&screen==="field"&&(!overlay||overlay==="pause")&&!e.repeat) switchTo("field",overlay?null:"pause");
    if (active()&&run.phase!=="air"&&(e.code==="ArrowLeft"||e.code==="ArrowRight")) {
      e.preventDefault(); D.steer(run,run.target+(e.code==="ArrowLeft"?-27:27));
    }
  });
  PocketArcade.onBackground(()=>{
    save((latest)=>{ latest.away=Date.now(); }); if (active()) switchTo("field","pause");
  });
  document.addEventListener("visibilitychange",()=>{
    if (!document.hidden) {
      const got=save((latest)=>D.offline(latest)); if (got) notify(`离线渔船带回 ${got} 金币`);
    }
  });
  new ResizeObserver(fit).observe(canvas); window.addEventListener("resize",fit); fit();
});
