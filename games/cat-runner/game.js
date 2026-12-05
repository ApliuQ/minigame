(function () {
  "use strict";
  const S=globalThis.CatRunner,A=globalThis.CatRunnerArt,{W,H,STEP}=S;
  const cv=document.querySelector("canvas"),c=cv.getContext("2d",{alpha:false}),notice=document.querySelector("#announcement");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)"),renderList=[];
  const {cream,ink,mint,gold,rose}=A,lavender="#d1cee8",soft="#a9accd";
  const names={magnet:"磁铁",double:"双倍",jet:"喷气背包",board:"滑板"};
  const tips={hurdle:"↑ 上划，跳过矮栏",rail:"↓ 下划，从高杆下翻滚",train:"↑ 提前跳上车顶，或者横划换道"};
  const number=(n)=>Math.floor(n).toLocaleString("zh-CN");
  let p;
  try { p=S.load(JSON.parse(localStorage.getItem(S.KEY))); } catch { p=S.load(null); }
  let view="home",shop="avatar",run,report,pointer,buttons=[],audio,frame=null,last=null,carry=0;
  let toast="",until=0,flash=0,adUntil=0,adRemaining=0,adLast=null;
  const paint=()=>{ if(frame===null) frame=requestAnimationFrame(draw); };
  const say=(text)=>{ notice.textContent=text; };
  const save=()=>{ try { localStorage.setItem(S.KEY,JSON.stringify(p)); } catch {} };
  const tell=(text)=>{ toast=text; until=performance.now()+1950; say(text); paint(); };
  function go(where) {
    view=where;pointer=null;buttons=[];last=null;carry=0;toast="";until=0;adLast=null;paint();
  }
  function start() {
    const day=S.dayKey(),seed=(Date.now()^Math.floor(Math.random()*0xffffffff))>>>0;
    run=S.create(p,seed,day); flash=0; report=null; go("run");
    say("开始酷跑，横划换道，向上跳、向下滚");
  }
  function finish() {
    report=S.bank(p,run); save(); go("result");
    say(`本局 ${number(run.score)} 分，获得 ${run.coins+(report?.reward||0)} 金币`);
  }
  function caught() {
    if(run.revived) finish();
    else { go("caught"); say("被保安狗追上，可免费模拟复活一次"); }
  }
  function beginAd() { go("ad"); adRemaining=1.1; adUntil=performance.now()+1100; }
  function continueRun() {
    if(S.revive(run)) { go("run"); tell("已复活 · 两秒保护"); }
  }
  function wake() {
    if(p.mute) return;
    try {
      const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
      if(!Audio) return; audio??=new Audio();
      if(audio.state==="suspended") void audio.resume().catch(()=>{});
    } catch {}
  }
  function ping(kind) {
    if(p.mute||audio?.state!=="running") return;
    const seq={coin:[910],jump:[330,475],roll:[286],roof:[493,740],magnet:[530,730],double:[659,784],
      jet:[392,590,905],board:[550,690],shield:[270,810],warning:[191,139],caught:[245,125],letter:[523,659,880],revive:[460,710]}[kind];
    if(!seq) return;
    seq.forEach((hz,i)=>{
      const time=audio.currentTime+i*.052,o=audio.createOscillator(),g=audio.createGain();
      o.type=kind==="warning"?"triangle":"sine"; o.frequency.value=hz;
      g.gain.setValueAtTime(kind==="coin"?.02:.056,time);g.gain.exponentialRampToValueAtTime(.001,time+.098);
      o.connect(g);g.connect(audio.destination);o.onended=()=>{o.disconnect();g.disconnect();};o.start(time);o.stop(time+.11);
    });
  }
  function pullEvents() {
    let coin=false;
    for(const event of run.events) {
      if(event==="coin") { coin=true; continue; }
      ping(event);
      if(event==="warning") { flash=.48; tell("保安狗贴近了 · 再撞就会被抓"); }
      if(event==="shield") { flash=.31; tell("滑板挡下一撞！"); }
      if(event==="roof") tell("上车顶！可以继续换道和跳跃");
      if(event==="letter") tell(run.letters===15?"集齐 M E O W · 结算领取宝藏":"拾到了每日宝藏字母");
      if(event==="jet") tell("空中金币走廊 · 左右划收集");
      if(event==="magnet") tell("金币磁铁 · 近处金币自动吸收");
      if(event==="double") tell("两倍得分 · 不消耗金币");
      if(event==="board") tell("滑板保护 · 可以抵挡一次碰撞");
    }
    if(coin) ping("coin");
    run.events.length=0;
  }
  function step(now) {
    if(view==="ad") {
      if(document.hidden) { adLast=null; return; }
      if(adLast===null) adUntil=now+adRemaining*1000;
      adLast=now; adRemaining=Math.max(0,(adUntil-now)/1000);
      if(adRemaining<=0) continueRun();
      return;
    }
    if(view!=="run"||document.hidden) { last=null; return; }
    const dt=last===null?0:Math.min(.085,(now-last)/1000);last=now;carry+=dt;
    while(carry>=STEP&&!run.dead) { S.tick(run); carry-=STEP; }
    flash=Math.max(0,flash-dt);
    pullEvents();
    if(run.dead) caught();
  }
  const box=(...args)=>A.box(c,...args),oval=(...args)=>A.oval(c,...args),line=(...args)=>A.line(c,...args);
  function text(text,x,y,size=15,color=cream,align="center",weight=800,width=W-26) {
    c.textAlign=align;c.textBaseline="middle";c.font=`${weight} ${size}px system-ui, "Microsoft YaHei", sans-serif`;
    c.fillStyle=color;c.fillText(text,x,y,width);
  }
  function button(id,x,y,w,h,title,fn,{accent=false,color=cream,enabled=true,size=15,fill="#343656"}={}) {
    const down=pointer?.button===id,dy=down?2:0;
    box(x,y+4,w,h,12,"#191d36");
    box(x,y+dy,w,h,12,enabled?accent?gold:fill:"#30334d",enabled?accent?"#ffe9ac":"#717297":"#4d5070");
    text(title,x+w/2,y+h/2+dy,size,enabled?accent?ink:color:soft,"center",850,w-10);
    if(enabled) buttons.push({id,x,y,w,h,fn});
  }
  function tag(textValue,x,y,w,color=lavender,fill="#323550") {
    box(x,y,w,26,12,fill);text(textValue,x+w/2,y+13,11,color,"center",850,w-8);
  }
  function word(mask,x,y) {
    for(let i=0;i<S.WORD.length;i++) {
      const active=!!(mask&(1<<i)),left=x+i*34;
      box(left,y,28,30,8,active?"#dfc4ff":"#3d3e64",active?"#ffe4ff":"#6b688e");
      text(S.WORD[i],left+14,y+15,15,active?"#4d3769":soft);
    }
  }
  function front() {
    c.drawImage(A.backdrop,0,0,W,H);
    const veil=c.createLinearGradient(0,0,0,H);
    veil.addColorStop(0,"#21233f50");veil.addColorStop(.48,"#34325288");veil.addColorStop(1,"#202641");
    c.fillStyle=veil;c.fillRect(0,0,W,H);
  }
  function home(now) {
    button("lobby",22,35,72,40,"大厅",()=>{location.href="../../index.html";});
    button("mute",301,35,67,40,p.mute?"静音":"声音",()=>{p.mute=!p.mute;save();wake();});
    tag("POCKET ARCADE  /  18",105,108,180,cream,"#544266");
    text("喵喵酷跑",195,173,56,cream,"center",950);
    text("穿过日落车站，把保安狗甩在身后。",195,226,15,cream);
    box(45,272,300,258,22,"#363955","#827491");
    oval(c,207,453,114,28,"#262d49");
    oval(c,195,369,77,77,"#56496c");
    line([[72,451],[311,451]],"#f5ac9663",2);line([[73,471],[318,471]],"#f5ac963b",2);
    const lift=reduced.matches?0:Math.sin(now*.0033)*5;
    A.hero(c,p.avatar,4,197,471+lift,1.78);
    A.board(c,203,462+lift,1.62,S.boards[p.board]);
    for(const [x,y,r] of [[83,338,3],[301,321,3],[103,399,2],[290,403,3],[313,365,2]]) {
      line([[x-r*2,y],[x+r*2,y]],gold,1.5);line([[x,y-r*2],[x,y+r*2]],gold,1.5);
    }
    tag(`最高 ${number(p.best)} 分`,51,497,126,lavender);
    tag(`金币 ${number(p.coins)}`,211,497,126,gold,"#50435b");
    button("start",32,584,326,54,"开始酷跑",start,{accent:true,size:21});
    button("missions",32,654,154,51,"任务与寻宝",()=>go("missions"));
    button("shop",204,654,154,51,"角色与滑板",()=>go("shop"));
    text("← → 换道    ↑ 跳    ↓ 翻滚",195,750,14,lavender);
  }
  function heading(title,detail) {
    button("back",22,35,69,40,"返回",()=>go("home"));
    text(title,195,132,34,cream,"center",950);
    text(detail,195,180,14,lavender);
  }
  function missionView() {
    heading("任务与寻宝",`完成三项任务后提升分数倍率 · 当前 ×${S.multiplier(p)}`);
    for(const [i,mission] of S.missions(p.tier).entries()) {
      const y=221+i*105,value=p.progress[i],ready=value>=mission.goal;
      box(30,y,330,87,15,"#373a5b","#747394");
      text(mission.name,48,y+25,16,cream,"left");
      text(ready?"已完成":`${value} / ${mission.goal}${mission.unit}`,341,y+25,13,ready?mint:lavender,"right");
      box(48,y+52,294,12,6,"#262a48");
      if(value>0) box(48,y+52,294*value/mission.goal,12,6,ready?mint:gold);
    }
    box(30,555,330,166,15,"#3d3b61","#8175a2");
    text("每日寻宝",195,581,20,cream);
    const day=S.dayKey(),mask=S.dayMask(p,day);
    word(mask,130,610);
    text(mask===15?"今日宝藏已领取":"跑过区块收集字母 · 拼出 MEOW 得 100 金币",195,671,13,lavender);
    text(day,195,697,12,soft);
  }
  function shopView(now) {
    heading("跑酷商店",`金币 ${number(p.coins)} · 外观不改变能力`);
    button("avatar-tab",31,210,157,40,"猫咪角色",()=>{shop="avatar";},{accent:shop==="avatar"});
    button("board-tab",202,210,157,40,"滑板外观",()=>{shop="board";},{accent:shop==="board"});
    const items=shop==="avatar"?S.avatars:S.boards,owned=shop==="avatar"?p.ownedAvatar:p.ownedBoard;
    for(const [i,item] of items.entries()) {
      const y=272+i*109,selected=p[shop]===i;
      box(31,y,328,91,14,"#373a59",selected?"#91bcae":"#717294");
      if(shop==="avatar") A.hero(c,i,2,88,y+78,.62);
      else A.board(c,88,y+45,.88,item);
      text(item.name,139,y+44,15,cream,"left",850,100);
      button("equip-"+i,252,y+23,91,41,selected?"使用中":owned.includes(i)?"装备":`${item.cost} 金币`,()=>{
        if(S.equip(p,shop,i)) { save(); ping("letter"); tell(`已装备${item.name}`); }
        else tell("金币不足 · 继续酷跑收集");
      },{enabled:!selected,accent:!owned.includes(i)});
    }
    if(now<until) tag(toast,63,731,264,gold,"#57425c");
  }
  function runHUD(now) {
    box(20,29,166,68,13,"#2b304def","#7e7491");
    text(number(run.score),34,50,23,cream,"left",950,135);
    text(`${number(run.z)} 米  ·  ×${run.multiplier*(run.double>0?2:1)}`,34,77,12,lavender,"left");
    box(199,29,98,68,13,"#2b304def","#7e7491");
    text("金币",213,50,12,lavender,"left");text(number(run.coins),213,76,21,gold,"left",900,70);
    button("pause",311,29,59,43,"暂停",()=>go("pause"),{size:13});
    word(run.letters,22,110);
    if(run.warning) tag("保安狗贴近",184,111,108,rose,"#624052");
    const active=Object.keys(names).filter((key)=>run[key]>0);
    active.forEach((key,i)=>tag(`${names[key]} ${Math.ceil(run[key])} 秒`,21+i*87,149,82,A.colors[key],"#353450e9"));
    if(run.board<=0) button("skate",293,739,76,51,`滑板 ×${run.charge}`,()=>S.command(run,"board"),
      {enabled:run.charge>0,fill:"#305b62",color:mint,size:13});
    const next=run.z<89&&!run.flight?run.entities.find((e)=>tips[e.kind]&&e.z>=run.z+.15&&e.z-run.z<13&&e.lane===run.lane):null;
    if(view==="run") {
      const live=now<until,urgent=run.warning||flash>0;
      const tip=next&&tips[next.kind],msg=(urgent&&live?toast:tip)||(live?toast:run.z<21?"横划换道 · 上划跳 · 下划翻滚":"");
      if(msg) {
        box(20,743,267,42,10,"#282e50ef","#797699");
        text(msg,153,764,12,msg===toast?mint:cream,"center",850,254);
      }
    }
  }
  function panel(now) {
    c.fillStyle="#161a36bc";c.fillRect(0,0,W,H);buttons=[];
    box(27,201,336,411,23,"#303553","#8c81a6");
    if(view==="pause") {
      text("站台歇一歇",195,265,34);
      text("回到跑道时，从原地继续。",195,317,15,lavender);
      button("resume",53,365,284,55,"继续酷跑",()=>go("run"),{accent:true,size:18});
      button("end",53,438,284,48,"结束本局并结算",finish);
      button("mute",53,507,284,49,p.mute?"打开声音":"静音",()=>{p.mute=!p.mute;save();wake();});
    } else if(view==="caught") {
      text("被保安狗追上了",195,269,29,rose);
      text(`${number(run.z)} 米  ·  ${number(run.score)} 分`,195,327,17,lavender);
      button("revive",53,378,284,56,"复活一次 · 模拟广告",beginAd,{accent:true,size:17});
      button("skip",53,454,284,49,"直接结算",finish);
      text("本局限用一次，无网络请求。",195,556,12,soft);
    } else if(view==="ad") {
      text("模拟广告",195,294,35);
      text("无需联网 · 即将回到跑道",195,351,15,lavender);
      box(67,405,256,13,7,"#212442");
      box(67,405,Math.max(1,256*(1-adRemaining/1.1)),13,7,mint);
    } else {
      text(report?.best?"新纪录！":"本次酷跑",195,250,34,report?.best?gold:cream);
      text(`${number(run.score)} 分  ·  ${number(run.z)} 米`,195,305,20);
      text(`金币 +${number(run.coins+(report?.reward||0))}  ·  道具 ${run.powers}`,195,347,15,lavender);
      const reward=report?.completed?`任务完成 · 下局倍率 ×${S.multiplier(p)}`:report?.treasure?"MEOW 集齐 · 领取 100 金币":"金币与任务进度已保存";
      text(reward,195,383,13,mint);
      if(report?.completed&&report.treasure) text("每日宝藏 +100 金币",195,410,12,gold);
      button("retry",53,443,284,54,"再跑一局",start,{accent:true,size:18});
      button("home",53,520,135,48,"回首页",()=>go("home"));
      button("missions",202,520,135,48,"任务进度",()=>go("missions"));
    }
  }
  function draw(now) {
    frame=null; step(now);
    const dpr=Math.min(3,devicePixelRatio||1),w=Math.round(W*dpr),h=Math.round(H*dpr);
    if(cv.width!==w||cv.height!==h) {cv.width=w;cv.height=h;}
    c.setTransform(w/W,0,0,h/H,0,0);
    buttons=[];
    if(view==="home"||view==="missions"||view==="shop") {
      front();
      if(view==="home") home(now);
      else if(view==="missions") missionView();
      else shopView(now);
    } else {
      A.scene(c,run,p,renderList,reduced.matches);runHUD(now);
      if(flash>0&&!reduced.matches) {
        c.strokeStyle=run.warning?`rgba(255,118,146,${flash*.95})`:`rgba(152,250,206,${flash})`;
        c.lineWidth=13; c.strokeRect(0,0,W,H);
      }
      if(view!=="run") panel(now);
    }
    cv.dataset.gameState=view==="run"?"playing":"ready";
    cv.dataset.screen=view;
    if((view==="run"||view==="ad")&&!document.hidden||view==="home"&&!reduced.matches||view==="shop"&&now<until) paint();
  }
  function point(e) {
    const r=cv.getBoundingClientRect();
    return {x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height};
  }
  const at=({x,y})=>buttons.find((b)=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
  function swipe(p) {
    if(!pointer||pointer.done||pointer.button||view!=="run") return;
    const dx=p.x-pointer.x,dy=p.y-pointer.y;
    if(Math.max(Math.abs(dx),Math.abs(dy))<23) return;
    pointer.done=true;
    S.command(run,Math.abs(dx)>Math.abs(dy)?dx>0?"right":"left":dy>0?"roll":"jump");
  }
  cv.addEventListener("pointerdown",(e)=>{
    if(pointer||e.button!==0) return;
    const p=point(e),b=at(p);
    if(!b&&view!=="run") return;
    pointer={...p,id:e.pointerId,button:b?.id,done:false};
    cv.setPointerCapture(e.pointerId);wake();paint();
  });
  cv.addEventListener("pointermove",(e)=>{ if(pointer?.id===e.pointerId) swipe(point(e)); });
  function release(e,apply) {
    if(pointer?.id!==e.pointerId) return;
    const p=point(e),old=pointer;
    if(apply&&!old.button) swipe(p);
    pointer=null;
    if(apply&&old.button) { const b=at(p);if(b?.id===old.button)b.fn(); }
    paint();
  }
  cv.addEventListener("pointerup",(e)=>release(e,true));
  cv.addEventListener("pointercancel",(e)=>release(e,false));
  cv.addEventListener("lostpointercapture",(e)=>release(e,false));
  window.addEventListener("keydown",(e)=>{
    const command={ArrowLeft:"left",ArrowRight:"right",ArrowUp:"jump",ArrowDown:"roll"," ":"board"}[e.key];
    if(view==="run"&&command) {e.preventDefault();if(!e.repeat)S.command(run,command);}
    if(e.key==="Escape") {
      if(view==="run") go("pause");
      else if(view==="pause") go("run");
    }
  });
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden) {
      if(view==="run") go("pause");
      adLast=null;
      if(audio?.state==="running") void audio.suspend().catch(()=>{});
    }
    else paint();
  });
  window.addEventListener("resize",paint);
  paint();
})();
