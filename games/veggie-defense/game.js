PocketArcade.ready.then(function () {
  "use strict";
  const S = globalThis.Veggie,A = globalThis.VegArt,{ W,H } = S;
  const { ink,cream,faded,green,navy,mono } = A;
  const canvas = document.querySelector("canvas"),ctx = canvas.getContext("2d",{ alpha:false });
  PocketArcade.guardRestarts(canvas);
  const notice = document.querySelector("#announcement"), reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const KEY = "pocket-arcade:veggie-defense:v1", map = document.createElement("canvas");
  map.width = W; map.height = 654;
  const mapCtx = map.getContext("2d",{ alpha:false });
  const towerIds = Object.keys(S.TOWERS);
  const short = { pea:"豌豆",onion:"洋葱",chili:"辣椒",corn:"玉米",fungi:"蘑菇" };
  function normalize(prior) {
    const stars = {};
    if (prior.stars && typeof prior.stars === "object" && !Array.isArray(prior.stars)) {
      for (let i=1;i<=S.LEVELS;i++) {
        if (Object.hasOwn(prior.stars,i) && [1,2,3].includes(prior.stars[i])) stars[i] = prior.stars[i];
      }
    }
    return { stars,mute:prior.mute === true };
  }
  let stored = PocketArcade.readSave(KEY,normalize);
  let screen = "home", modal, run, selected = -1, aiming = false, speed = 1;
  let frame = null, last = 0, carry = 0, press, buttons = [], effects = [], bumps = [], audio, message = "", expires = 0, messageTimer;
  const unlocked = () => Math.min(S.LEVELS,1+Math.max(0,...Object.keys(stored.stars).map(Number)));
  const lobby = () => { location.href = "../../index.html"; };
  const paint = () => { if (frame === null) frame = requestAnimationFrame(draw); };
  const save = PocketArcade.saveStore(KEY,normalize,(latest) => {
    stored = latest;
    PocketArcade.mute(audio,stored.mute);
    paint();
  });
  function say(m) {
    message = m; notice.textContent = m; expires = performance.now()+2150;
    clearTimeout(messageTimer); messageTimer = setTimeout(paint,2180); paint();
  }
  function show(value) { modal = value; last = carry = 0; press = null; paint(); }
  function home() { screen = "home"; run = null; expires = 0; show(null); }
  function start(n) {
    run = S.create(n); selected = -1; aiming = false; speed = 1; effects = []; bumps = [];
    A.soil(mapCtx,run.level);
    screen = "field"; show(null);
    say("点空地选择蔬菜塔，准备好后出波");
  }
  function sound(type) {
    if (stored.mute) return;
    try {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio) return;
      audio ??= new Audio();
      void PocketArcade.resumeAudio(audio).catch(()=>{});
      const notes = { build:[440,640],wave:[325,455],frost:[740,932],meteor:[142,205],leak:[225],won:[523,659,880],lost:[330,240] }[type];
      notes.forEach((hz,i) => {
        const at = audio.currentTime+i*.065, end = at+.13, osc = audio.createOscillator(), amp = audio.createGain();
        osc.type = type === "meteor" ? "triangle" : "sine";
        osc.frequency.setValueAtTime(hz,at);
        osc.frequency.exponentialRampToValueAtTime(hz*(type === "meteor" ? .53 : .92),end);
        amp.gain.setValueAtTime(.001,at); amp.gain.exponentialRampToValueAtTime(.065,at+.015);
        amp.gain.exponentialRampToValueAtTime(.001,end); osc.connect(amp); amp.connect(PocketArcade.output(audio));
        osc.onended = () => { osc.disconnect(); amp.disconnect(); }; osc.start(at); osc.stop(end);
      });
    } catch {}
  }
  function update(now) {
    if (last) carry += Math.min(.12,(now-last)/1000)*speed;
    last = now;
    while (carry >= S.DT && run.state === "play") { carry -= S.DT; S.step(run); }
    for (const e of run.events) {
      if (e.type === "build") { bumps[e.pad] = now; sound(e.type); }
      else if (e.type === "wave") {
        say(e.coins ? `提前出波 · 奖励 ${e.coins} 金币` : `第 ${run.wave} 波来袭`); sound(e.type);
      } else {
        const ttl = { damage:540,coin:770,shot:145,meteor:520,frost:570,leak:480,heal:475 }[e.type];
        if (ttl) effects.push({ ...e,born:now,ttl });
        if (e.type === "frost" || e.type === "meteor" || e.type === "leak") sound(e.type);
      }
    }
    run.events.length = 0;
    effects = effects.filter((e) => now-e.born < e.ttl).slice(-170);
    if (run.state !== "play") {
      if (run.state === "won") {
        const n = run.level.n;
        save((latest) => { latest.stars[n] = Math.max(latest.stars[n] ?? 0,S.stars(run)); });
      }
      sound(run.state); say(run.state === "won" ? `守园成功 · ${S.stars(run)} 星` : "菜篮被害虫闯破了");
      show("result");
    }
  }
  function box(...args) { A.box(ctx,...args); }
  function text(...args) { A.text(ctx,...args); }
  function mid(value,y,style) { text(value,W/2,y,{ ...style,align:"center" }); }
  function button(id,x,y,w,h,value,fn,style = {}) {
    const { fill = "#fcf0d7",edge = "#b7b99e",color = ink,size = 14,r = 11 } = style;
    const offset = press?.id === id ? 2 : 0;
    box(x,y+offset,w,h,r,fill,edge);
    if (value) text(value,x+w/2,y+h/2+offset,{ color,size,align:"center",weight:840 });
    if (fn) buttons.push({ id,x,y,w,h,fn });
  }
  function primary(id,y,label,fn) {
    box(46,y+4,298,48,13,"#32574f");
    button(id,46,y,298,48,label,fn,{ fill:green,edge:"#5d8d74",color:cream,size:17 });
  }
  function back(y,label,fn) { button(`back-${y}`,46,y,298,38,label,fn); }
  function mute(y) {
    button("mute",325,y,43,38,stored.mute ? "♫×" : "♫",() => {
      save((latest) => { latest.mute = !latest.mute; });
      PocketArcade.mute(audio, stored.mute); say(stored.mute ? "音效已关闭" : "音效已开启");
    },{ size:stored.mute ? 12 : 18 });
  }
  function drawHome(now) {
    box(26,29,159,26,13,"#e8edd1","#b6c5a3");
    text("✦ POCKET ARCADE / 08",36,43,{ face:mono,size:10,color:green }); mute(24);
    box(37,104,316,202,24,"#a9c49f","#779885",2);
    ctx.save(); ctx.beginPath(); ctx.roundRect(38,105,314,200,23); ctx.clip();
    A.poly(ctx,[38,272,105,242,145,197,209,199,251,141,359,111],null,"#ab917a",48);
    A.poly(ctx,[38,272,105,242,145,197,209,199,251,141,359,111],null,"#f1cfa0",41);
    for (const [i,x,y,k,s] of [[0,102,178,"pea",1.44],[1,269,223,"corn",1.42],[2,199,266,"fungi",1.34],[3,304,164,"onion",1.09]]) {
      A.plot(ctx,x,y,false,true); A.tower(ctx,x,y,k,s,i%3+1);
    }
    for (const [x,y] of [[67,127],[231,126],[303,271],[135,280],[62,202]]) {
      A.leaf(ctx,x,y,.45,"#7fa887",.8); A.leaf(ctx,x+8,y-3,-.39,"#9cbd85",.65);
      A.oval(ctx,x+4,y-2,2.4,2.4,"#ffe8a5");
    }
    A.pest(ctx,{ x:151,y:206,type:"grub",hp:1,max:1 },0);
    ctx.restore();
    box(118,291,154,25,12,navy);
    mid("VEGGIE GARDEN",304,{ face:mono,size:11,color:cream });
    mid("蔬菜保卫战",373,{ size:50,weight:950 });
    mid("蔬菜上岗，今晚不许偷吃！",415,{ size:15,color:faded });
    primary("start",455,`守住菜园 · 第 ${unlocked()} 关  ›`,() => start(unlocked()));
    button("levels",46,530,298,46,"选择菜园 / 15 关",() => show("levels"));
    box(46,609,298,53,13,"#edf0d8","#b5c7a8");
    text("★  历史星级",62,636,{ size:13,color:green });
    text(`${Object.values(stored.stars).reduce((a,b) => a+b,0)} / 45`,327,636,{ size:13,align:"right",color:faded });
    button("lobby",100,704,190,40,"‹ 返回游戏大厅",lobby,{ fill:null,edge:null,color:faded });
    mid(now < expires ? message : "PLANT  ·  UPGRADE  ·  PROTECT",790,{ size:11,face:mono,color:faded });
  }
  function header() {
    const lv = run.level;
    box(0,0,W,115,0,"#f7f1d9");
    text(`PATCH ${String(lv.n).padStart(2,"0")}  /  GARDEN DEFENSE`,20,23,{ size:10,face:mono,color:green });
    text(lv.name,19,53,{ size:22,weight:930 });
    text(`♥ ${run.life}   ◉ ${run.cash}`,20,87,{ size:16,color:green });
    text(`波次 ${run.wave} / ${lv.waves.length}`,230,87,{ size:12,align:"right",color:faded });
    button("speed",209,38,42,38,`${speed}×`,() => { speed = speed === 1 ? 2 : 1; say(`速度 ${speed} 倍`); },{ size:15 });
    button("pause",267,38,42,38,"Ⅱ",() => show("pause"),{ size:17 });
    mute(38);
  }
  function effect(e,now) {
    const t = (now-e.born)/e.ttl, x=e.x,y=e.y;
    if (t < 0 || t > 1) return;
    ctx.globalAlpha = 1-t;
    if (e.type === "shot") {
      const dx = e.tx-x,dy = e.ty-y, color = S.TOWERS[e.tower].color;
      if (e.tower === "fungi" || e.tower === "onion") A.poly(ctx,[x,y-13,e.tx,e.ty],null,color,e.tower === "fungi" ? 3.4 : 2.1);
      else if (e.tower === "chili") A.oval(ctx,x,y,36+t*35,36+t*35,null,"#f6b688",3.4);
      else {
        const s = reduce.matches ? 1 : Math.min(1,t*1.7);
        A.oval(ctx,x+dx*s,y-12+dy*s,e.tower === "pea" ? 4.2 : 7,4,color,"#ffffbb",1.5);
      }
    } else if (e.type === "meteor") {
      A.oval(ctx,x,y,79*(.45+t*.55),79*(.45+t*.55),"#f9d09759","#fff6ad",4);
      A.poly(ctx,[x-36,y-70*(1-t),x,y],null,"#fff0b7",6);
    } else if (e.type === "frost") {
      ctx.fillStyle = "#c9edff85"; ctx.fillRect(0,116,W,538);
    } else if (e.type === "heal") A.oval(ctx,x,y,9+t*47,9+t*47,null,"#ecffbe",3);
    else if (e.type === "leak") text("−♥",x,y-22-t*20,{ color:"#aa546b",size:15,align:"center" });
    else if (e.type === "damage") text(String(e.n),x,y-20-(reduce.matches ? 0 : t*22),{ color:"#67475f",size:10,align:"center",face:mono });
    else if (e.type === "coin") {
      const cy = y-16-(reduce.matches ? 0 : Math.sin(t*Math.PI*.8)*31);
      A.oval(ctx,x-13,cy,6,6,"#f9d085","#ad7c61",1.2);
      text(`+${e.n}`,x-3,cy,{ color:"#785238",size:11,face:mono });
    }
    ctx.globalAlpha = 1;
  }
  function drawField(now) {
    ctx.drawImage(map,0,0);
    ctx.save(); ctx.beginPath(); ctx.rect(0,115,W,539); ctx.clip();
    if (selected >= 0) {
      const p = run.level.pads[selected], r = run.towers[selected] ? S.stats(run.towers[selected]).range : S.TOWERS.pea.range;
      A.oval(ctx,p.x,p.y,r,r,"#fffbe040","#fff7d0",2);
    }
    if (aiming) {
      const p = press?.mapPos;
      if (p) A.oval(ctx,p.x,p.y,79,79,"#f4b48839","#9e5871",2);
      else box(48,123,294,31,10,"#fff0d8","#a67e90");
      if (!p) mid("点选菜园中的落点",139,{ color:"#835369",size:13 });
    }
    for (const [i,p] of run.level.pads.entries()) A.plot(ctx,p.x,p.y,i === selected,Boolean(run.towers[i]));
    const objects = [...run.pests.map((p) => ({ y:p.y,p })),...run.towers.flatMap((t,i) => t ? [{ y:t.y,t,i }] : [])];
    objects.sort((a,b) => a.y-b.y);
    for (const { p,t,i } of objects) {
      if (p) {
        A.pest(ctx,p,reduce.matches ? 0 : run.time);
        if (p.frost > run.time) A.oval(ctx,p.x,p.y-4,13,10,"#b9e8f084","#d9faff",1.4);
        else if (p.burn > run.time) A.oval(ctx,p.x,p.y-3,13,9,null,"#f4bb7b",1.5);
      } else {
        const age = Math.min(1,(now-(bumps[i] ?? 0))/390);
        const jump = reduce.matches ? 0 : Math.sin(age*Math.PI*2)*(1-age);
        A.tower(ctx,t.x,t.y-11*jump,t.type,1+.24*jump,t.rank);
      }
    }
    for (const e of effects) effect(e,now);
    ctx.restore();
    header();
  }
  function cast(id,x,y) {
    if (S.cast(run,id,x,y)) { aiming = false; say(`${S.SKILLS[id].name}！`); }
    else say("技能尚未就绪，或菜园没有害虫");
  }
  function controls(now) {
    box(0,654,W,166,0,"#f5efd8");
    box(12,660,366,77,13,"#e6eacd","#a9b898");
    if (selected >= 0 && !aiming) {
      const t = run.towers[selected];
      if (!t) {
        text("新建蔬菜塔",23,675,{ color:green,size:12 });
        text("范围参考：豌豆塔",363,675,{ align:"right",color:faded,size:10 });
        towerIds.forEach((id,i) => {
          const d = S.TOWERS[id],x = 19+i*71;
          const [role,scope] = d.desc.split(" · ");
          button(id,x,685,66,44,"",() => {
            if (S.build(run,selected,id)) say(`${d.name} · ${d.desc}`);
            else say("金币不够");
          },{ fill:run.cash >= d.price ? "#fff3d5" : "#dbddcd",r:7 });
          text(`${short[id]} ◉ ${d.price}`,x+33,694,{ color:ink,size:11,align:"center" });
          text(role,x+33,707,{ color:green,size:10,align:"center" });
          text(scope,x+33,720,{ color:faded,size:10,align:"center" });
        });
      } else {
        const d = S.TOWERS[t.type];
        text(`${d.name} · ${t.rank} 级`,24,680,{ color:green,size:13 });
        text(d.desc,24,710,{ color:faded,size:11 });
        button("upgrade",186,688,89,36,t.rank === 3 ? "已满级" : `升级 ${S.upgradePrice(t)}`,t.rank < 3 ? () => {
          if (S.upgrade(run,selected)) say(`升至 ${t.rank} 级`); else say("金币不够");
        } : null,{ size:12 });
        button("sell",282,688,86,36,`卖出 ${Math.floor(t.invested*.65)}`,() => {
          S.sell(run,selected); say("已卖出，可更换蔬菜塔");
        },{ size:12 });
      }
    } else {
      text("下一波预告",24,676,{ color:green,size:12 });
      if (run.wave >= run.level.waves.length) text("最后一波已进场",24,706,{ size:13,color:faded });
      else {
        const list = [...new Set(run.level.waves[run.wave].map((p) => p.type))];
        list.forEach((type,i) => {
          A.oval(ctx,31+i*27,706,8,7,S.PESTS[type].color,"#76667a");
        });
        text(`${run.level.waves[run.wave].length} 只`,34+list.length*27,706,{ size:11,color:faded });
        button("preview",273,684,94,42,"查看构成",() => show("preview"),{ size:12 });
      }
    }
    for (const [i,id] of ["frost","meteor"].entries()) {
      const rem = Math.max(0,Math.ceil(run.cooldown[id]-run.time)), active = id === "meteor" && aiming;
      button(id,15+i*102,748,95,41,rem ? `${S.SKILLS[id].name} ${rem}s` : active ? "取消瞄准" : S.SKILLS[id].name,() => {
        if (id === "frost") cast(id);
        else if (rem) say(`陨石冷却还有 ${rem} 秒`);
        else { aiming = !aiming; selected = -1; }
      },{ fill:active ? "#f3c6bd" : rem ? "#e3e5d1" : id === "frost" ? "#d8e8e8" : "#f6dfbe",size:11 });
    }
    const n = run.wave, next = run.nextAt;
    const title = !n ? "开始出波" : n >= run.level.waves.length ? "守住菜篮！" :
      next === null ? "害虫进场中" : `提前出波 +${S.bonus(run)}`;
    button("wave",224,748,150,41,title,n && next === null ? null : () => S.call(run),{ fill:!n || next !== null ? "#494f74" : "#cdd2b5",
      color:!n || next !== null ? cream : faded,size:13 });
    const hint = selected >= 0 && !aiming ? "点空白处收起建造面板" :
      !n ? "点空地选择蔬菜塔，准备好后出波" :
      next !== null ? `约 ${Math.ceil(next-run.time)} 秒后自动出波` : "点空地建塔，或点已有塔进行升级";
    mid(now < expires ? message : hint,806,{ size:10,color:faded });
  }
  function panel(y,h,title,caption) {
    buttons = []; ctx.fillStyle = "#2b3a54b9"; ctx.fillRect(0,0,W,H);
    box(22,y,346,h,24,"#faf1d7","#94aaa3",1.7);
    box(30,y+8,330,h-16,17,null,"#cbd1ae");
    mid(title,y+43,{ size:28,color:green,weight:940 });
    if (caption) mid(caption,y+76,{ size:13,color:faded });
  }
  function overlay() {
    if (modal === "levels") {
      panel(144,534,"选择菜园","通关即解锁下一座菜园");
      for (let i=1;i<=S.LEVELS;i++) {
        const x=48+((i-1)%3)*101,y=246+Math.floor((i-1)/3)*60,ready=i<=unlocked(),n=stored.stars[i] ?? 0;
        button(`level-${i}`,x,y,91,53,"",ready ? () => start(i) : null,{ fill:ready ? "#e2ebc5" : "#e9e7d7",r:8 });
        text(String(i).padStart(2,"0"),x+10,y+15,{ color:green,face:mono,size:11 });
        text(S.generate(i).name,x+45,y+27,{ size:11,align:"center" });
        text(n ? "★".repeat(n) : ready ? "可挑战" : "未解锁",x+45,y+44,{ size:9,align:"center",color:n ? "#9b6e4e" : faded });
      }
      back(595,"返回首页",home);
    } else if (modal === "preview") {
      const count = new Map();
      for (const p of run.level.waves[run.wave]) count.set(p.type,(count.get(p.type) ?? 0)+1);
      panel(223,376,`第 ${run.wave+1} 波`,"查看下一波构成 · 查看期间暂停");
      [...count].forEach(([type,n],i) => {
        const col=i%2,y=331+Math.floor(i/2)*42,x=49+col*150;
        box(x,y,143,34,8,"#e8eacd","#b7c0a2");
        A.oval(ctx,x+13,y+17,6,6,S.PESTS[type].color);
        text(S.PESTS[type].name,x+25,y+17,{ size:11 });
        text(`×${n}`,x+133,y+17,{ align:"right",color:green,size:11 });
      });
      const air = count.has("air"), armor = count.has("armor") || count.has("boss");
      const tips = [];
      if (air) tips.push("有飞蛾：用豌豆、洋葱或蘑菇对空");
      if (armor) tips.push("有重甲：蘑菇可贯穿并破甲");
      if (!tips.length) tips.push("新塔放在拐角，可覆盖更长一段路");
      tips.forEach((tip,i) => mid(tip,508+(i-(tips.length-1)/2)*21,{ size:11,color:green }));
      back(537,"返回菜园",() => show(null));
    } else if (modal === "pause") {
      panel(222,382,"休息片刻","害虫和技能冷却都暂停了");
      primary("resume",329,"继续守园",() => show(null));
      back(395,"重新开始",() => start(run.level.n));
      back(444,"返回首页",home); back(493,"返回游戏大厅",lobby);
    } else {
      const n=S.stars(run),win=n>0,next=win && run.level.n<S.LEVELS;
      panel(190,450,win ? "菜篮守住啦！" : "菜篮失守",run.level.name);
      mid("★".repeat(n)+"☆".repeat(3-n),322,{ size:46,color:"#a5754f" });
      mid(`剩余生命 ${run.life} / ${S.LIFE} · 击退 ${run.kills} 只`,391,{ size:14 });
      primary("again",452,next ? "下一关" : "再守一次",() => start(run.level.n+Number(next)));
      back(529,"返回首页",home);
    }
  }
  function draw(now) {
    frame = null; buttons = [];
    const playing = screen === "field" && !modal && !document.hidden;
    if (playing) update(now);
    const bg = ctx.createLinearGradient(0,0,0,H);
    bg.addColorStop(0,"#fff1d6"); bg.addColorStop(1,"#dce9d5");
    ctx.fillStyle = bg; ctx.fillRect(0,0,W,H);
    if (screen === "home") drawHome(now); else { drawField(now); controls(now); }
    if (modal) overlay();
    canvas.dataset.screen = modal ?? screen;
    canvas.dataset.gameState = modal ? "menu" : screen === "field" ? "playing" : "ready";
    if (playing && !modal && (run.wave || effects.length || aiming ||
      !reduce.matches && bumps.some((at) => now-at < 390))) paint();
  }
  function fit() {
    const r=canvas.getBoundingClientRect(),dpr=Math.min(3,devicePixelRatio||1),w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));
    if (w !== canvas.width || h !== canvas.height) { canvas.width=w; canvas.height=h; }
    ctx.setTransform(w/W,0,0,h/H,0,0); paint();
  }
  function point(e) {
    const r=canvas.getBoundingClientRect();
    return { x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height };
  }
  const buttonAt = (p) => PocketArcade.targetAt(canvas, W, H, buttons, p.x, p.y);
  const onField = (p) => !modal && screen === "field" && p.y>=115 && p.y<654;
  function fieldTap(p) {
    if (aiming) { cast("meteor",p.x,p.y); return; }
    let idx = -1, nearest = 24;
    for (const [i,q] of run.level.pads.entries()) {
      const d = Math.hypot(p.x-q.x,p.y-q.y);
      if (d <= nearest) { nearest = d; idx = i; }
    }
    selected=idx===selected ? -1 : idx;
  }
  canvas.addEventListener("pointerdown",(e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    const p=point(e),b=buttonAt(p);
    if (!b && !onField(p)) return;
    press={ pointer:e.pointerId,id:b?.id,mapPos:!b && aiming ? p : null };
    canvas.setPointerCapture(e.pointerId); paint();
  });
  canvas.addEventListener("pointermove",(e) => {
    const p=point(e);
    if (e.pointerType === "mouse") canvas.style.cursor=buttonAt(p) || onField(p) ? "pointer" : "default";
    if (e.pointerId === press?.pointer && press.mapPos) { press.mapPos=p; paint(); }
  });
  canvas.addEventListener("pointerup",(e) => {
    if (e.pointerId !== press?.pointer) return;
    const p=point(e),b=buttonAt(p),id=press.id; press=null;
    if (b && b.id === id) PocketArcade.activate(canvas, b, e);
    else if (!id && onField(p)) fieldTap(p);
    paint();
  });
  function cancel(e) { if (e.pointerId === press?.pointer) { press=null; paint(); } }
  canvas.addEventListener("pointercancel",cancel); canvas.addEventListener("lostpointercapture",cancel);
  PocketArcade.onBackground(() => { if (screen === "field" && !modal) show("pause"); });
  window.addEventListener("keydown",(e) => {
    if (e.key === "Escape" && screen === "field" && (!modal || modal === "pause")) show(modal ? null : "pause");
  });
  new ResizeObserver(fit).observe(canvas); window.addEventListener("resize",fit); fit();
});
