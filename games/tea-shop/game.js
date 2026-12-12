PocketArcade.ready.then(function () {
  "use strict";
  const S = globalThis.Tea,A = globalThis.TeaArt,W = 390,H = 820;
  const { ink,muted,cream,berry,green,dark,mono } = A;
  const canvas = document.querySelector("canvas"), ctx = canvas.getContext("2d",{ alpha:false });
  PocketArcade.guardRestarts(canvas);
  const notice = document.querySelector("#announcement"), reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const KEY = "pocket-arcade:tea-shop:v1", COUNTER_Y = 382, STATION_Y = 468, STATION_STEP = 55;
  let profile = PocketArcade.readSave(KEY,S.profileFrom);
  let screen = "home", modal, run, selection = -1, frame = null, previous = 0, down, drag, buttons = [], audio;
  let beat = 0,nextNote = 0, floaters = [], note = "", noteUntil = 0, dayPage = 0;
  const letters = new Map(S.MENU.flatMap((station) => station.options.map(([id,name,short]) => [id,{ name,short }])));
  const kinds = { normal:"#ede1e9",vip:"#ffe0a4",double:"#d5e7f0",picky:"#ffd4ca" };
  const clients = [0,1,2].map((i) => ({ x:15+i*121,y:153,w:118,h:174 }));
  let abandon;
  let speed = 1;
  const closing = () => run.next === run.level.jobs.length &&
    !run.customers.some(Boolean) && !run.counter.some((cup) => cup?.job);
  const lobby = () => { location.href = "../../index.html"; };
  const paint = () => { if (frame === null) frame = requestAnimationFrame(draw); };
  const save = PocketArcade.saveStore(KEY,S.profileFrom,(latest) => {
    profile = latest;
    PocketArcade.mute(audio,profile.mute);
    paint();
  });
  function say(value) {
    note = value; noteUntil = performance.now()+2800; notice.textContent = value; paint();
  }
  function show(value) { modal = value; down = drag = null; previous = 0; paint(); }
  function home() { screen = "home"; run = null; noteUntil = 0; show(null); }
  function leave(action) {
    if (!run.earned) { action(); return; }
    abandon = action;
    show("abandon");
  }
  function play(day = S.unlocked(profile)) {
    run = S.create(day,profile.gear); selection = -1; floaters = []; beat = 0; nextNote = 0;
    speed = 1; screen = "shop"; show(null);
    say(day === 1 ? "先选矮杯 · 按小票顺序制作" : `第 ${day} 天，开门营业！`);
    sound("open");
  }
  function openDays() { dayPage = Math.floor((S.unlocked(profile)-1)/10); show("days"); }
  function getAudio() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (profile.mute || !Audio) return null;
    audio ??= new Audio();
    void PocketArcade.resumeAudio(audio).catch(()=>{});
    return audio;
  }
  function tone(a,f,start,len,volume,wave = "sine") {
    const osc = a.createOscillator(), amp = a.createGain();
    osc.type = wave; osc.frequency.value = f;
    amp.gain.setValueAtTime(.001,start);
    amp.gain.exponentialRampToValueAtTime(volume,start+.012);
    amp.gain.exponentialRampToValueAtTime(.001,start+len);
    osc.connect(amp); amp.connect(PocketArcade.output(a));
    osc.onended = () => { osc.disconnect(); amp.disconnect(); };
    osc.start(start); osc.stop(start+len);
  }
  function sound(type) {
    try {
      const a = getAudio();
      if (!a) return;
      const notes = { click:[400],serve:[740,988,1318],wrong:[255,194],leave:[286,218],open:[440,588,784],close:[523,659,784,1046] }[type];
      notes.forEach((hz,i) => tone(a,hz,a.currentTime+i*.055,.12,.07,type === "serve" ? "triangle" : "sine"));
    } catch {}
  }
  function music() {
    if (!audio || audio.state !== "running" || profile.mute || run.time < nextNote) return;
    const rush = run.time >= S.RUSH, notes = [261.63,329.63,392,440,392,329.63,293.66,349.23,440,523.25,440,349.23];
    const hz = notes[beat++ % notes.length], now = audio.currentTime;
    nextNote = run.time + (rush ? .205 : .36);
    tone(audio,hz,now,rush ? .16 : .25,rush ? .028 : .019,"triangle");
    if ((beat % 2) === 1) tone(audio,hz/2,now,rush ? .16 : .27,.014);
  }
  function advance(now) {
    if (previous) {
      const dt = Math.min(.1,(now-previous)/1000);
      const steps = closing() ? speed : 1;
      for (let i = 0; i < steps; i++) S.tick(run,dt);
    }
    previous = now;
    for (const event of run.events) {
      if (event.type === "serve") {
        const x = clients[event.slot].x+clients[event.slot].w/2;
        floaters.push({ at:now,x,y:200,...event }); sound("serve");
        say(`出餐 +${event.value} 金币${event.tip ? ` · 小费 +${event.tip}` : ""}${event.combo > 1 ? ` · ${event.combo} 连送` : ""}`);
      } else if (event.type === "wrong") {
        sound("wrong"); say("还不符合小票，客人的耐心减少了");
      } else if (event.type === "leave") {
        floaters.push({ at:now,x:clients[event.slot].x+clients[event.slot].w/2,y:202,...event });
        sound("leave"); say("有客人等不及离开了");
      }
    }
    run.events.length = 0; floaters = floaters.filter((item) => now-item.at < 870);
    if (selection !== -1 && !run.counter[selection]) selection = -1;
    if (drag && !run.counter[drag.slot]) drag = null;
    if (run.status === "closed") {
      save((latest) => S.settle(run,latest)); sound("close");
      say(`打烊 · ${S.stars(run)} 星 · 收入 ${run.earned}`); show("result");
    } else music();
  }
  const box = (...args) => A.box(ctx,...args);
  const text = (...args) => A.text(ctx,...args);
  function mid(value,y,style) { text(value,W/2,y,{ ...style,align:"center" }); }
  const inside = (p,r) => p.x >= r.x && p.x < r.x+r.w && p.y >= r.y && p.y < r.y+r.h;
  function button(id,x,y,w,h,label,fn,opt = {}) {
    const { color = ink, fill = "#fff2dc", edge = "#c2a6b9", size = 14, r = 12 } = opt;
    const press = down?.hit === id ? 2 : 0;
    box(x,y+press,w,h,r,fill,edge);
    if (label) text(label,x+w/2,y+h/2+press,{ size,color,align:"center",weight:840 });
    if (fn) buttons.push({ id,x,y,w,h,fn });
  }
  function primary(id,y,label,fn) {
    box(47,y+4,296,48,13,"#714461");
    button(id,47,y,296,48,label,fn,{ fill:berry,edge:"#a8658b",color:cream,size:17 });
  }
  function back(y,label,fn) { button(`back-${y}`,47,y,296,38,label,fn); }
  function mute(y) {
    button("mute",326,y,42,38,profile.mute ? "♫×" : "♫",() => {
      save((latest) => { latest.mute = !latest.mute; });
      PocketArcade.mute(audio, profile.mute); sound("click");
      say(profile.mute ? "音效与伴奏已关闭" : "音效与伴奏已开启");
    },{ size:profile.mute ? 13 : 18 });
  }
  function stripes(x,y,w,h) {
    for (let i = 0;i < 12;i++) box(x+i*w/12,y,w/12+.3,h,[0,0,9,9],i%2 ? "#e1a6ba" : "#fff0d5");
  }
  function house() {
    box(38,120,314,190,22,"#c498ae");
    box(45,113,300,185,22,"#e6b9c7","#b57f9a");
    box(62,144,266,128,16,"#8d82aa","#e9c9d3",2);
    box(67,153,255,97,13,"#b7a1c4");
    for (const x of [134,253]) box(x,152,3,100,1,"#f3d7df85");
    A.oval(ctx,259,183,17,17,"#f9dbaa");
    A.animal(ctx,195,218,1.55,"cat",1);
    A.drink(ctx,260,237,1.15,{ ready:true,kind:"drink",values:["tall","black","pearl","iced","sealed"] });
    A.drink(ctx,116,239,1.03,{ ready:true,kind:"dessert",values:["waffle"] });
    box(58,252,274,22,7,"#efc394","#d39a8b");
    stripes(46,120,298,27);
    box(128,282,134,23,11,dark);
    mid("PURR & POUR",294,{ face:mono,size:11,color:cream });
  }
  function drawHome(now) {
    box(24,27,151,28,14,"#f6dfd3","#c3a5bc");
    text("✿ POCKET ARCADE / 07",34,42,{ size:10,face:mono,color:berry });
    mute(23); house();
    mid("喵喵奶茶铺",371,{ size:49,weight:950 });
    mid("晚一点打烊，给街坊留一杯",411,{ size:15,color:muted });
    primary("play",458,`营业 · 第 ${S.unlocked(profile)} 天  ›`,() => play());
    button("days",47,529,141,48,"营业日历",openDays);
    button("gear",201,529,141,48,"经营升级",() => show("gear"));
    box(47,618,295,51,14,"#f9e7d6","#c5a0ae");
    text(`◉  ${profile.coins} 金币`,65,644,{ size:14,color:berry });
    text(`★  ${Object.values(profile.stars).reduce((a,b) => a+b,0)} / 90`,323,644,{ size:13,color:muted,align:"right" });
    button("lobby",99,708,192,40,"‹ 返回游戏大厅",lobby,{ fill:null,edge:null,color:muted });
    mid(now < noteUntil ? note : "STEEP · SHAKE · SHARE",790,{ face:mono,size:11,color:muted });
  }
  function itemCode(o) {
    return o.kind === "dessert" ? o.values : o.values.slice(0,4);
  }
  function drawCustomers() {
    box(11,129,368,205,21,"#6a577d","#b58ca8",2);
    box(17,143,356,184,17,"#9b83a1");
    for (const [i,b] of clients.entries()) {
      const { x,y,w,h } = b,c = run.customers[i],hover = drag && inside(drag,b), cx = x+w/2;
      box(x,y,w,h,14,c ? "#fae8de" : "#c3afd0",hover ? "#a6577e" : "#8b6c93",hover ? 2.8 : 1);
      if (!c) {
        A.paws(ctx,cx,225,1.25,"#9c83a8");
        text(hover ? "这里没有客人" : "候餐区",cx,261,{ align:"center",size:11,color:"#614b78" });
        continue;
      }
      const frac = Math.max(0,c.patience/c.limit);
      A.animal(ctx,cx,y+59,1.02,c.species,c.upset > run.time ? .05 : frac);
      box(x+13,y+91,w-26,6,3,"#e3c7ca");
      if (frac > 0) box(x+13,y+91,(w-26)*frac,6,3,frac <= .25 ? "#c96385" : frac <= .6 ? "#dc9a6e" : "#80ad94");
      box(x+21,y+7,w-42,17,7,kinds[c.type]);
      text(S.CROWD[c.type].name,cx,y+16,{ size:10,align:"center",color:ink });
      for (const [j,o] of c.orders.entries()) {
        const code = itemCode(o), r = y+106+28*j, start = cx-code.length*22/2;
        for (const [m,k] of code.entries()) {
          box(start+m*22+1,r,20,20,5,A.palette[k],"#ad838f");
          text(letters.get(k).short,start+m*22+11,r+10,{ align:"center",size:11 });
        }
      }
      if (hover) text(c.orders.some((o) => S.matches(run.counter[drag.slot],o)) ? "松手送餐" : "配方不符",
        cx,y+163,{ size:9,align:"center",color:berry });
    }
    stripes(12,128,366,19);
  }
  function trayRect(i) {
    const w = 340/run.counter.length;
    return { x:25+i*w,y:COUNTER_Y,w:w-5,h:76 };
  }
  function workAt(station,value) {
    const placed = S.work(run,station,value,selection);
    if (placed >= 0) { selection = placed; sound("click"); }
  }
  function drawCounter() {
    text("出 餐 台",22,360,{ size:13,color:berry });
    text("选杯切换 · 成品拖给客人",368,360,{ size:11,align:"right",color:muted });
    box(17,375,356,96,16,"#d9abc0","#aa809f");
    for (const [i,item] of run.counter.entries()) {
      const r = trayRect(i),x = r.x+r.w/2;
      const color = i === selection ? "#ac628c" : "#ab869f";
      box(r.x,r.y,r.w,r.h,11,item?.ready ? "#f7eacf" : "#f3d9df",color,i === selection ? 2.4 : 1);
      if (!item || drag?.slot === i) { A.paws(ctx,x,425,.75,"#d2afc4"); continue; }
      A.drink(ctx,x,417,run.counter.length > 4 ? .8 : .98,item);
      text(item.job ? "制作中" : item.ready ? "可送餐" : S.MENU[item.step].name,x,451,{ align:"center",size:10,color:item.ready ? green : berry });
      if (item.job) {
        const frac = Math.max(0,(run.time-item.job.at)/(item.job.end-item.job.at));
        box(r.x+7,458,(r.w-14)*frac,2,1,berry);
      }
    }
  }
  function drawStations() {
    const day = run.level.day;
    for (const [station,{ key,name }] of S.MENU.entries()) {
      const y = STATION_Y+station*STATION_STEP;
      const options = S.choices(day,station), busy = run.counter.some((c) => c?.job?.station === station);
      box(19,y-1,352,39,9,station % 2 ? "#f1dce3" : "#fae4df","#d2afc2");
      text(name,28,y+18,{ size:12,color:busy ? berry : ink });
      if (busy) A.oval(ctx,75,y+18,3,3,"#c17c9d");
      if (!options.length) {
        text("第 7 天解锁甜点机",109,y+18,{ size:11,color:muted }); continue;
      }
      for (const [i,[value,label]] of options.entries()) {
        const able = S.canWork(run,station,value,selection);
        button(`${key}-${value}`,95+i*66,y+4,61,29,label,() => workAt(station,value),
          { fill:able ? A.palette[value] : "#e6d3dd",color:able ? ink : "#725e79",edge:able ? "#a77395" : "#c4a9bb",size:11,r:7 });
      }
    }
    const canDiscard = Boolean(run.counter[selection]);
    button("discard",283,763,87,31,"丢弃选中",canDiscard ? () => {
      if (S.discard(run,selection)) { selection = -1; say("已清理这一份"); }
    } : null,{ fill:canDiscard ? "#f7dfd8" : "#e0d0de",size:11 });
  }
  function drawShop(now) {
    const seconds = Math.ceil(S.LENGTH-run.time);
    const rush = run.time >= S.RUSH;
    text(`DAY ${String(run.level.day).padStart(2,"0")}  /  ${rush ? "RUSH HOUR" : "BUBBLE BAR"}`,21,29,{ face:mono,size:11,color:berry });
    text(`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,"0")}`,19,64,{ face:mono,size:36,weight:940,color:rush ? "#a34b75" : ink });
    text(`◉ ${run.earned}`,132,55,{ size:16,color:berry });
    text(`已出餐 ${run.served} 份`,132,78,{ size:12,color:muted });
    button("pause",276,43,42,38,"Ⅱ",() => show("pause"),{ size:18 }); mute(43);
    if (closing()) button("speed",208,42,55,41,`${speed}×`,() => {
      speed = speed === 1 ? 2 : 1; previous = 0; say(`打烊倒计时 ${speed} 倍速`);
    });
    text(rush ? "晚高峰 · 加快出餐！" : "★ 今日目标",21,107,{ size:11,color:berry });
    const next = run.level.targets.findIndex((n) => run.served < n);
    run.level.targets.forEach((n,i) => {
      const x = 191+i*72, highlight = i === next;
      if (highlight) box(x-34,96,68,22,8,"#fee5ad","#b18469");
      text(`${run.served >= n ? "★" : "☆"}${i+1} ${n} 份`,x,107,
        { size:11,align:"center",color:highlight ? berry : muted,weight:highlight ? 900 : 750 });
    });
    drawCustomers(); drawCounter(); drawStations();
    for (const f of floaters) {
      const age = (now-f.at)/870, y = f.y-35*(reduce.matches ? 0 : age);
      ctx.globalAlpha = Math.max(0,1-age**2);
      if (f.type === "serve") {
        box(f.x-33,y-13,66,25,10,"#fee5ad","#b18469");
        text(`◉ +${f.value}`,f.x,y,{ color:berry,align:"center",size:14 });
        if (f.combo > 1) text(`${f.combo} 连送`,f.x,y+24,{ align:"center",size:12,color:berry });
      } else {
        A.animal(ctx,f.x+age*(reduce.matches ? 0 : 32),y,.71,f.species,0);
        text("等不及啦！",f.x,y+30,{ size:10,align:"center",color:berry });
      }
      ctx.globalAlpha = 1;
    }
    const message = now < noteUntil ? note : drag ? "按小票送餐 · 松开在空白处可取消" : "奶茶顺序：杯 · 茶 · 料 · 温 · 封";
    text(message,21,807,{ size:11,color:muted });
    if (drag && run.counter[drag.slot]) A.drink(ctx,drag.x,drag.y-32,1.13,run.counter[drag.slot]);
  }
  function panel(y,h,title,caption) {
    buttons = []; ctx.fillStyle = "#39294fae"; ctx.fillRect(0,0,W,H);
    box(22,y,346,h,24,"#fff0dc","#a985ab",1.7);
    box(31,y+9,328,h-18,18,null,"#e2bcc5");
    mid(title,y+43,{ size:28,weight:930,color:berry });
    if (caption) mid(caption,y+77,{ size:13,color:muted });
  }
  function drawModal(now) {
    if (modal === "days") {
      panel(160,502,"营业日历",`第 ${dayPage+1} 页 / 3`);
      for (let i = 0;i < 10;i++) {
        const day = dayPage*10+i+1, ready = day <= S.unlocked(profile), n = profile.stars[day] ?? 0;
        const x = 44+(i%5)*61,y = 268+Math.floor(i/5)*73;
        button(`day-${day}`,x,y,55,58,String(day).padStart(2,"0"),ready ? () => play(day) : null,
          { fill:ready ? "#edd0df" : "#eddfdf",color:ready ? ink : muted,size:15 });
        text(n ? "★".repeat(n) : ready ? "可营业" : "未解锁",x+27,y+46,{ align:"center",size:9,color:berry });
      }
      button("prev",51,428,132,39,"‹ 上一页",dayPage ? () => { dayPage--; } : null);
      button("next",207,428,132,39,"下一页 ›",dayPage < 2 ? () => { dayPage++; } : null);
      mid("至少一星解锁下一天",505,{ size:13,color:muted }); back(570,"返回首页",home);
    } else if (modal === "gear") {
      panel(121,590,"经营升级",`◉ ${profile.coins} 金币`);
      S.GEAR.forEach((item,i) => {
        const y = 229+i*70, n = profile.gear[item.id], price = item.price[n];
        button(item.id,43,y,304,60,"",price ? () => {
          let bought;
          save((latest) => { bought = S.buy(latest,item.id); });
          if (bought) { sound("serve"); say(`已升级：${item.name}`); }
          else say("金币不够，再营业一天吧");
        } : null,{ fill:"#f3dce1" });
        text(item.name,56,y+19,{ size:14 });
        text(item.desc,56,y+41,{ size:10,color:muted });
        text(price ? `${n}/${item.price.length} · ◉${price}` : "已装好",333,y+20,{ align:"right",size:11,color:berry });
      });
      if (now < noteUntil) mid(note,603,{ size:11,color:berry });
      back(632,"返回首页",home);
    } else if (modal === "pause") {
      panel(223,370,"休息一会儿","时间和顾客的耐心都已暂停");
      primary("resume",335,"继续营业",() => show(null));
      back(403,"重新开始今天",() => leave(() => play(run.level.day)));
      back(453,"返回首页",() => leave(home)); back(503,"返回游戏大厅",() => leave(lobby));
    } else if (modal === "abandon") {
      panel(263,285,"放弃今日营业？",`已赚 ${run.earned} 金币将不计入`);
      primary("keep",370,"保留今日营业",() => { abandon = null; show("pause"); });
      back(442,"确认放弃",() => { const action = abandon; abandon = null; action(); });
    } else {
      const n = S.stars(run),day = run.level.day;
      panel(185,493,n ? "今天辛苦啦！" : "今天先歇歇","已打烊 · 今日小票");
      mid("★".repeat(n)+"☆".repeat(3-n),315,{ color:"#b57561",size:43 });
      mid(`出餐 ${run.served} 份 · 小费 ${run.tip} · 离开 ${run.departed} 位`,375,{ size:14 });
      mid(`◉  今日收入 ${run.earned}`,416,{ size:20,color:berry,weight:900 });
      primary("again",468,n && day < S.DAYS ? "下一天" : "再营业一次",() => play(n && day < S.DAYS ? day+1 : day));
      back(536,"经营升级",() => { home(); show("gear"); });
      back(582,"返回首页",home);
    }
  }
  function draw(now) {
    frame = null; buttons = [];
    const running = screen === "shop" && !modal && !document.hidden;
    if (running) advance(now);
    const bg = ctx.createLinearGradient(0,0,0,H);
    bg.addColorStop(0,"#fff1d6"); bg.addColorStop(.53,"#f5dbe0"); bg.addColorStop(1,"#e2d0e7");
    ctx.fillStyle = bg; ctx.fillRect(0,0,W,H);
    if (screen === "home") drawHome(now); else drawShop(now);
    if (modal) drawModal(now);
    canvas.dataset.screen = modal ?? screen;
    canvas.dataset.gameState = modal ? "menu" : screen === "shop" ? "playing" : "ready";
    if (running && !modal) paint();
  }
  function fit() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(3,devicePixelRatio || 1);
    const w = Math.max(1,Math.round(r.width*dpr)),h = Math.max(1,Math.round(r.height*dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(w/W,0,0,h/H,0,0); paint();
  }
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return { x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height };
  }
  const hit = (p) => PocketArcade.targetAt(canvas, W, H, buttons, p.x, p.y);
  function trayHit(p) {
    return !modal && screen === "shop" ? run.counter.findIndex((item,i) => item && inside(p,trayRect(i))) : -1;
  }
  canvas.addEventListener("pointerdown",(e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    const p = point(e),b = hit(p),slot = trayHit(p);
    if (!b && slot < 0) return;
    down = { id:e.pointerId,hit:b?.id };
    if (slot >= 0) {
      selection = slot;
      if (run.counter[slot].ready) drag = { ...p,slot };
    }
    canvas.setPointerCapture(e.pointerId); paint();
  });
  canvas.addEventListener("pointermove",(e) => {
    const p = point(e);
    if (e.pointerType === "mouse") canvas.style.cursor = drag ? "grabbing" : hit(p) || trayHit(p) >= 0 ? "pointer" : "default";
    if (e.pointerId === down?.id && drag) { Object.assign(drag,p); paint(); }
  });
  canvas.addEventListener("pointerup",(e) => {
    if (e.pointerId !== down?.id) return;
    const p = point(e),b = hit(p),pressed = down.hit,finished = drag;
    down = drag = null;
    if (finished) {
      const slot = clients.findIndex((r) => inside(p,r));
      if (slot >= 0) {
        const customer = run.customers[slot];
        if (customer?.patience > 0) S.serve(run,finished.slot,slot);
        else say("这里没有客人 · 成品已放回出餐台");
      }
    } else if (b && b.id === pressed) PocketArcade.activate(canvas, b, e);
    paint();
  });
  function cancel(e) { if (e.pointerId === down?.id) { down = drag = null; paint(); } }
  canvas.addEventListener("pointercancel",cancel);
  canvas.addEventListener("lostpointercapture",cancel);
  PocketArcade.onBackground(() => { if (screen === "shop" && !modal) show("pause"); });
  window.addEventListener("keydown",(e) => {
    if (e.key === "Escape" && modal === "abandon") { abandon = null; show("pause"); return; }
    if (e.key === "Escape" && screen === "shop" && (!modal || modal === "pause")) show(modal ? null : "pause");
  });
  new ResizeObserver(fit).observe(canvas); window.addEventListener("resize",fit); fit();
});
