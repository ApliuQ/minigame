PocketArcade.ready.then(function () {
  "use strict";
  const S=globalThis.Rogue,{ W,H,FLOOR,TOP,CELL }=S;
  const canvas=document.querySelector("canvas"),ctx=canvas.getContext("2d",{ alpha:false }),notice=document.querySelector("#announcement");
  PocketArcade.guardRestarts(canvas);
  const KEY="pocket-arcade:ball-rogue:v1",reduce=matchMedia("(prefers-reduced-motion: reduce)"),gold="#f9d795",ink="#f7ecff",dim="#b6aace";
  const mono='ui-monospace, Consolas, monospace',sans='system-ui, "Pocket CJK", "Microsoft YaHei", sans-serif';
  const bg=document.createElement("canvas"); bg.width=W; bg.height=H;
  const g=bg.getContext("2d"), grad=g.createLinearGradient(0,0,W,H);
  grad.addColorStop(0,"#251d44"); grad.addColorStop(.48,"#161633"); grad.addColorStop(1,"#211a38");
  g.fillStyle=grad; g.fillRect(0,0,W,H);
  for (let i=0;i<135;i++) {
    const x=(i*127.123+i*i*3.739)%W,y=(i*83.433+i*i*11.9)%H;
    g.fillStyle=i%8===0 ? "#a58ac18c" : "#8b82b239";
    g.fillRect(x,y,i%8===0 ? 2 : 1,i%8===0 ? 2 : 1);
  }
  let profile=PocketArcade.readSave(KEY,S.profileFrom);
  let screen="home",modal=null,run,speed=1,press,heading,frame=null,last=0,carry=0,buttons=[],fx=[],audio,sounded=-Infinity,tab="skins";
  const paint=()=>{ if (frame===null) frame=requestAnimationFrame(draw); };
  const say=(words)=>{ notice.textContent=words; };
  const save=PocketArcade.saveStore(KEY,S.profileFrom,(latest)=>{ profile=latest; PocketArcade.mute(audio,profile.mute); paint(); });
  const lobby=()=>{ location.href="../../index.html"; };
  const sync=()=>{ if (run && (run.coins>run.paid || run.turn>profile.best)) save((latest)=>S.bank(run,latest)); };
  function show(value) { modal=value; heading=press=null; last=carry=0; paint(); }
  function home() { sync(); screen="home"; run=null; show(null); }
  function start() { run=S.create(profile); screen="field"; speed=1; fx=[]; sync(); show(null); say("向上拖动底部发射口，松手发射"); }
  function wake() {
    if (profile.mute || document.hidden) return;
    try {
      const Audio=window.AudioContext||window.webkitAudioContext;
      if (!Audio) return;
      audio??=new Audio();
      void PocketArcade.resumeAudio(audio).catch(()=>{});
    } catch {}
  }
  function tone(f,now,kind) {
    if (profile.mute || audio?.state!=="running" || now-sounded<45) return;
    sounded=now;
    const at=audio.currentTime,o=audio.createOscillator(),v=audio.createGain();
    o.frequency.setValueAtTime(f,at); o.type=kind==="break" ? "triangle" : "sine";
    v.gain.setValueAtTime(.001,at); v.gain.exponentialRampToValueAtTime(.09,at+.012);
    v.gain.exponentialRampToValueAtTime(.001,at+.105);
    o.connect(v); v.connect(PocketArcade.output(audio)); o.onended=()=>{ o.disconnect(); v.disconnect(); }; o.start(at); o.stop(at+.11);
  }
  function update(now) {
    if (run.phase==="fire") {
      if (last) carry+=Math.min(.045,(now-last)/1000)*speed;
      last=now;
      while (carry>=S.DT && run.phase==="fire") { S.step(run); carry-=S.DT; }
    } else last=carry=0;
    if (run.events.length) {
      let note;
      for (const e of run.events) {
        if (e.type!=="hit") fx.push({ ...e,at:now });
        if (e.type==="ring") say("拾取光环，弹珠加一");
        if (e.type==="boss") say("核心发动防御技能");
        if (e.type==="hit") note=e;
        else if (e.type==="ring" && !note) note=e;
      }
      if (note) tone(note.type==="hit" ? 235*2**(Math.min(24,note.combo)/14) : 860,now, note.crit ? "break" : note.type);
      run.events.length=0;
    }
    fx=fx.filter((e)=>now-e.at<650).slice(-24);
    sync();
    if (run.phase==="lost" && !modal) { show("result"); say(`砖阵触底。本局第 ${run.turn} 回合`); }
    if (run.phase==="relic" && !modal) { show("relic"); say("选择一件遗物"); }
  }
  function box(x,y,w,h,r,fill,stroke) {
    ctx.beginPath(); ctx.roundRect(x,y,w,h,r);
    if (fill) { ctx.fillStyle=fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle=stroke; ctx.lineWidth=1; ctx.stroke(); }
  }
  function text(value,x,y,{ size=14,color=ink,weight=700,align="left",font=sans }={}) {
    ctx.textAlign=align; ctx.textBaseline="middle"; ctx.font=`${weight} ${size}px ${font}`; ctx.fillStyle=color; ctx.fillText(value,x,y);
  }
  function mid(value,y,style) { text(value,W/2,y,{ ...style,align:"center" }); }
  function line(x1,y1,x2,y2,color,width=1) {
    ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.strokeStyle=color; ctx.lineWidth=width; ctx.stroke();
  }
  function circle(x,y,r,fill,stroke,width=1) {
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2);
    if (fill) { ctx.fillStyle=fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle=stroke; ctx.lineWidth=width; ctx.stroke(); }
  }
  function button(id,x,y,w,h,label,fn,primary=false) {
    const on=press?.id===id ? 2 : 0;
    box(x,y+on,w,h,11,primary ? "#edc47e" : "#33294f",primary ? "#ffe2a1" : "#675881");
    if (label) text(label,x+w/2,y+h/2+on,{ align:"center",size:primary ? 16 : 14,color:primary ? "#31223c" : ink,weight:800 });
    if (fn) buttons.push({ id,x,y,w,h,fn });
  }
  function big(id,y,label,fn,primary=false) { button(id,51,y,288,49,label,fn,primary); }
  function marble(x,y,r,color) {
    circle(x,y,r,color,"#fff7dc99");
    circle(x-r*.24,y-r*.3,r*.27,"#ffffffb0");
    if (r>9) circle(x+r*.17,y+r*.17,r*.68,null,"#3a2e594a");
  }
  function homeView() {
    box(22,24,346,64,14,"#211c37","#595079");
    text("NO. 09   /   POCKET ARCADE",39,46,{ font:mono,size:12,color:dim });
    text("星轨弹珠馆",39,67,{ size:13,color:gold });
    text(`◆ ${profile.coins}`,347,56,{ align:"right",color:gold,font:mono });
    circle(195,266,127,null,"#534978");
    circle(195,266,106,null,"#423b62");
    circle(195,266,73,"#2a2545","#73638e");
    line(69,318,272,200,"#917ab177");
    line(103,167,291,339,"#917ab177");
    marble(195,266,54,skinColor(profile.skin));
    marble(81,309,10,"#cf9ee5"); marble(273,203,13,"#9fe1cb"); marble(280,333,6,gold);
    mid("弹珠肉鸽",430,{ size:46,weight:900 });
    mid("瞄准星轨，把整串弹珠打进砖阵",474,{ size:15,color:dim });
    big("start",503,"开始远航",start,true);
    big("shop",567,"涂装与起始遗物",()=>{ screen="shop"; tab="skins"; show(null); });
    big("lobby",631,"返回大厅",lobby);
    mid(`最高回合  ${profile.best||"—"}`,727,{ color:gold,font:mono });
  }
  const skinColor=(id)=>S.SKINS.find((s)=>s.id===id).color;
  function shopView() {
    text("星轨补给站",24,53,{ size:29,color:gold });
    text(`◆ ${profile.coins}`,366,53,{ align:"right",size:17,color:gold,font:mono });
    button("skins",24,108,161,45,"弹珠涂装",()=>{ tab="skins"; },tab==="skins");
    button("pool",205,108,161,45,"起始遗物池",()=>{ tab="pool"; },tab==="pool");
    mid(tab==="skins" ? "涂装仅改变外观" : "每局从已加入池的遗物中抽一件",185,{ size:13,color:dim });
    const pool=tab==="pool";
    (pool ? S.STARTERS : S.SKINS).forEach((e,i)=>{
      const y=220+i*104, owned=(pool ? profile.starters : profile.owned).includes(e.id);
      const active=pool ? profile.active.includes(e.id) : profile.skin===e.id;
      box(24,y,342,89,14,"#27203e","#59486d");
      if (!pool) marble(57,y+43,15,e.color);
      const x=pool ? 40 : 85;
      text(pool ? S.RELICS[e.id][0] : e.name,x,y+31,{ size:17 });
      text(pool ? S.RELICS[e.id][1] : active ? "当前使用" : "弹珠涂装",x,y+58,{ size:12,color:dim });
      button(e.id,253,y+25,97,39,owned ? active ? pool ? "移出池" : "已装备" : pool ? "加入池" : "装备" : `◆ ${e.price}`,()=>{
        if (save((latest)=>S.buy(latest,e.id,pool))) say("已更新装备"); else say("金币不足");
      },!owned && profile.coins>=e.price);
      if (!owned && profile.coins<e.price) text("金币不足",302,y+76,{ align:"center",size:10,color:dim });
    });
    big("home",683,"返回首页",home);
  }
  const marks={ bomb:"✷",shield:"⛨",shift:"↔",heal:"+",gem:"◆",boss:"✦" };
  function brickView(b) {
    const { x,y,w,h }=S.rect(b),color=S.TYPES[b.type][1],boss=b.type==="boss";
    box(x,y+2,w,h,8,"#0c0c20");
    box(x,y,w,h,8,color,boss ? gold : "#f7e6ff65");
    box(x+3,y+3,w-6,h-6,6,boss ? "#84426c" : "#1b1b452a","#fff0ff32");
    if (b.type!=="normal") text(marks[b.type],x+w/2,y+10,{ align:"center",size:12,color:b.type==="gem" ? "#40304a" : "#fff4f5" });
    text(b.hp,x+w/2,y+(b.type==="normal" ? 22 : 28),{ align:"center",size:b.hp>=100 ? 15 : 18,font:mono,weight:900,color:b.type==="gem" ? "#33253a" : "#fff8fc" });
    if (b.armor) line(x+11,y+h-5,x+11+b.armor*10,y+h-5,"#d9faff",2);
    if (boss) line(x+5,y+h-5,x+5+(w-10)*b.hp/b.max,y+h-5,gold,2);
  }
  function drawFX(now) {
    let coins=0, rings=0, pulse=false;
    for (const e of fx) {
      const t=(now-e.at)/650,k=Math.max(0,1-t);
      ctx.globalAlpha=k;
      if (e.type==="freeze") box(S.LEFT,S.Y+e.row*CELL,S.RIGHT-S.LEFT,CELL,4,"#afedff8c");
      else if (e.type==="break") {
        if (!reduce.matches) for (let i=0;i<8;i++) {
          const a=i*2.399+e.gain,x=e.x+Math.cos(a)*(7+34*t),y=e.y+Math.sin(a)*(4+34*t)+16*t*t;
          box(x,y,5-i%3,5-i%3,1,S.TYPES[e.kind][1]);
        }
        coins+=e.gain;
      } else if (e.type==="ring") {
        circle(e.x,e.y,11+t*12,null,"#aef1df",2);
        rings++;
      } else if (e.type==="boss") pulse=true;
      ctx.globalAlpha=1;
    }
    if (coins || rings || pulse) mid([coins && `+${coins} ◆`,rings && `+${rings} 弹珠`,pulse && "护盾脉冲"].filter(Boolean).join("   ·   "),139,{ color:gold,size:12 });
  }
  function fieldView(now) {
    text("星轨弹珠馆   /   ENDLESS",22,35,{ font:mono,color:dim,size:12 });
    text(`第 ${run.turn} 回合`,22,71,{ size:29,weight:900 });
    text(`● ${run.count}   ◆ ${run.coins}`,24,116,{ font:mono,size:16,color:gold });
    button("speed",224,48,42,43,`${speed}×`,()=>{ speed=speed===1?2:speed===2?4:1; say(`${speed} 倍速`); });
    button("pause",276,48,42,43,"Ⅱ",()=>show("pause"));
    button("mute",325,48,44,43,profile.mute?"♪×":"♪",()=>{ save((latest)=>{ latest.mute=!latest.mute; }); wake(); });
    text(run.combo>1 ? `连击 ×${run.combo}` : `最佳 ${profile.best}`,368,116,{ align:"right",color:dim });
    box(S.LEFT,TOP,S.RIGHT-S.LEFT,FLOOR-TOP+2,10,"#111326","#5c507f");
    for (let i=0;i<7;i++) for (let j=0;j<10;j++) {
      const x=S.X+i*CELL,y=S.Y+j*CELL;
      if (y+46<FLOOR) box(x+2,y+2,CELL-4,CELL-4,7,(i+j)%2 ? "#191830" : "#1d1b35");
    }
    const danger=run.bricks.some((b)=>b.hp>0&&S.rect(b).y+2*CELL>=FLOOR);
    if (danger) box(S.LEFT,FLOOR-CELL-41,S.RIGHT-S.LEFT,CELL,5,"#ac3f5a55","#ff9b99");
    drawFX(now);
    for (const b of run.bricks) if (b.hp>0) brickView(b);
    for (const r of run.rings) {
      const p=S.center(r);
      circle(p.x,p.y,13,"#123b3e","#8ee3ce",2);
      text("+1",p.x,p.y,{ align:"center",size:12,color:"#bafbea",font:mono });
    }
    const color=skinColor(run.skin);
    for (const b of run.balls) {
      if (!reduce.matches) line(b.x,b.y,b.x-b.vx*.016,b.y-b.vy*.016,color+"65",3);
      marble(b.x,b.y,b.r,color);
    }
    if (heading) {
      const path=S.prediction(run,heading);
      ctx.setLineDash([4,7]);
      for (let i=1;i<path.length;i++) line(path[i-1].x,path[i-1].y,path[i].x,path[i].y,i===1 ? "#ffe2a2" : "#d4a6df",2);
      ctx.setLineDash([]);
      for (const p of path.slice(1)) circle(p.x,p.y,4,"#ffebac");
    }
    ctx.setLineDash([5,6]); line(S.LEFT,FLOOR,S.RIGHT,FLOOR,danger?"#ff9b99":"#c582a7",danger?2:1); ctx.setLineDash([]);
    circle(run.x,FLOOR-1,17,"#383354","#a494bf");
    marble(run.x,FLOOR-1,S.radius(run),color);
    if (run.first!==null && run.phase==="fire") circle(run.first,FLOOR,8,null,"#ead8ff",1.3);
    if (run.phase==="fire") button("recall",230,706,139,40,"一键收回",()=>{ S.finish(run); paint(); });
    text(run.phase==="fire" ? `场上 ${run.balls.length} · 待发 ${run.pending}` : "向上拖动 · 松手发射",23,727,{ size:13,color:dim });
    box(22,766,346,34,10,"#231c38","#4f4267");
    const levels=Object.entries(run.relics);
    text(levels.length ? `遗物 ${levels.length} 种 · ${levels.map(([id,n])=>`${S.RELICS[id][0].slice(0,2)}×${n}`).slice(-4).join("  ")}`
      : `遗物舱 · 再打 ${5-(run.turn-1)%5} 回合开启`,35,783,{ size:12,color:gold });
  }
  function menu() {
    ctx.fillStyle="#0b0819c4"; ctx.fillRect(0,0,W,H); buttons=[];
    if (modal==="relic") {
      box(19,154,352,511,21,"#26203e","#8e78a6");
      mid("星轨遗物",205,{ size:32,color:gold });
      mid(`完成第 ${run.turn-1} 回合，三选一 · 可叠加`,247,{ color:dim });
      run.options.forEach((id,i)=>{
        const y=283+i*111;
        button(id,37,y,316,92,null,()=>{ S.choose(run,id); show(null); say(`获得${S.RELICS[id][0]}`); });
        text("✦",62,y+42,{ align:"center",size:23,color:gold });
        text(S.RELICS[id][0],87,y+30,{ size:19 });
        text(S.RELICS[id][1],87,y+61,{ color:dim,size:13 });
        text(`Lv.${(run.relics[id]??0)+1}`,333,y+30,{ align:"right",font:mono,color:gold,size:12 });
      });
      return;
    }
    box(22,218,346,modal==="result"?417:389,22,"#292041","#8e78a6");
    if (modal==="result") {
      mid("砖阵触底",275,{ size:34,color:gold });
      mid(`第 ${run.turn} 回合   /   最高 ${profile.best}`,331,{ size:18 });
      mid(`最高连击 ${run.topCombo}   ·   获得 ◆ ${run.coins}`,372,{ color:dim });
      big("retry",424,"再来一航",start,true); big("home",489,"返回首页",home); big("lobby",554,"返回大厅",lobby);
    } else {
      mid("航行暂停",276,{ size:33,color:gold });
      big("resume",322,"继续航行",()=>show(null),true);
      big("retry",385,"重新开局",start);
      big("home",448,"返回首页",home); big("lobby",511,"返回大厅",lobby);
    }
  }
  function draw(now) {
    frame=null; buttons=[];
    if (screen==="field" && !modal && !document.hidden) update(now);
    ctx.drawImage(bg,0,0);
    if (screen==="home") homeView(); else if (screen==="shop") shopView(); else fieldView(now);
    if (modal) menu();
    canvas.dataset.screen=modal??screen;
    canvas.dataset.gameState=modal || screen==="shop" ? "menu" : screen==="field" ? "playing" : "ready";
    canvas.dataset.phase=run?.phase??"";
    if (run) canvas.dataset.turn=run.turn; else delete canvas.dataset.turn;
    if (screen==="field" && !modal && !document.hidden && (run.phase==="fire" || fx.length)) paint();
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
  const buttonAt=(p)=> PocketArcade.targetAt(canvas, W, H, buttons, p.x, p.y);
  const launcher=(p)=>!modal&&screen==="field"&&run.phase==="aim"&&p.y>=FLOOR-38&&p.y<=FLOOR+75;
  canvas.addEventListener("pointerdown",(e)=>{
    if (e.button!==0 || !e.isPrimary) return;
    const p=point(e),b=buttonAt(p);
    if (!b && !launcher(p)) return;
    wake(); press={ pointer:e.pointerId,id:b?.id,from:p }; canvas.setPointerCapture(e.pointerId); paint();
  });
  canvas.addEventListener("pointermove",(e)=>{
    const p=point(e);
    if (e.pointerType==="mouse") canvas.style.cursor=buttonAt(p)||launcher(p) ? "pointer" : "default";
    if (e.pointerId===press?.pointer && !press.id) { heading=S.direction(p.x-press.from.x,p.y-press.from.y); paint(); }
  });
  canvas.addEventListener("pointerup",(e)=>{
    if (e.pointerId!==press?.pointer) return;
    const p=point(e),b=buttonAt(p),{ id,from }=press; press=null; heading=null;
    if (id && b?.id===id) PocketArcade.activate(canvas, b, e);
    else if (!id && !modal && S.shoot(run,S.direction(p.x-from.x,p.y-from.y))) { last=carry=0; say("发射"); }
    paint();
  });
  function cancel(e) { if (e.pointerId===press?.pointer) { heading=press=null; paint(); } }
  canvas.addEventListener("pointercancel",cancel); canvas.addEventListener("lostpointercapture",cancel);
  PocketArcade.onBackground(()=>{
    PocketArcade.mute(audio,true);
    if (screen==="field" && !modal) show("pause");
  });
  window.addEventListener("keydown",(e)=>{ if (e.key==="Escape" && screen==="field" && (!modal||modal==="pause")) show(modal?null:"pause"); });
  new ResizeObserver(fit).observe(canvas); window.addEventListener("resize",fit); fit();
});
