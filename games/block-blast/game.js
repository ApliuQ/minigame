PocketArcade.ready.then(function () {
  "use strict";
  const S = globalThis.Blast, A = globalThis.BlastArt;
  const canvas = document.querySelector("canvas"), ctx = canvas.getContext("2d",{ alpha:false });
  PocketArcade.guardRestarts(canvas);
  const notice = document.querySelector("#announcement"), reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const W = 390,H = 820,X = 27,Y = 225,C = 42,TRAY = 619,LIFT = 62;
  const KEY = "pocket-arcade:block-blast:v1";
  function normalize(prior) {
    return {
      best:Number.isFinite(prior.best) ? Math.max(0,Math.floor(prior.best)) : 0,
      cleared:Array.isArray(prior.cleared) ? [...new Set(prior.cleared.filter((n) => Number.isInteger(n) && n >= 0 && n < S.LEVELS))] : [],
      theme:Number.isInteger(prior.theme) && prior.theme >= 0 && prior.theme < A.themes.length ? prior.theme : 0,mute:prior.mute === true,
    };
  }
  let store = PocketArcade.readSave(KEY,normalize);
  let run, screen = "home", modal, buttons = [], down, drag, effect, frame = null, audio, adTimer;
  let playable = [], invalidUntil = 0, reviveAvailable;
  const theme = () => A.themes[store.theme];
  const save = PocketArcade.saveStore(KEY,normalize,(latest) => { store=latest; PocketArcade.mute(audio,store.mute); paint(); });
  const lobby = () => { location.href = "../../index.html"; };
  const say = (value) => { notice.textContent = value; };
  const paint = () => { if (frame === null) frame = requestAnimationFrame(draw); };
  const slots = [0,1,2].map((n) => ({ x:25 + n*115,y:TRAY,w:110,h:105 }));
  function show(next) { modal = next; down = drag = null; paint(); }
  function cancelAd() { adTimer?.cancel(); adTimer = null; }
  function home() { screen = "home"; run = effect = null; cancelAd(); show(null); }
  function refresh() {
    playable = run.tray.map((p) => S.available(run,p));
    reviveAvailable = S.canRevive(run);
  }
  function start(mode,index) {
    cancelAd();
    run = S.create(mode,index); refresh();
    screen = "game"; effect = null; invalidUntil = 0; show(null);
    say(mode === "classic" ? "经典模式开始" : `宝石冒险第 ${index + 1} 关`);
    sound(0);
  }
  function sound(level = 0) {
    if (store.mute) return;
    try {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio) return;
      audio ??= new Audio();
      void PocketArcade.resumeAudio(audio).catch(()=>{});
      const scale = level ? [440,554,659,880,1109,1318].slice(0,Math.min(6,level+2)) : [340];
      scale.forEach((f,i) => {
        const at = audio.currentTime + i*.056,end = at+.13;
        const osc = audio.createOscillator(), amp = audio.createGain();
        osc.type = level ? "triangle" : "sine";
        osc.frequency.setValueAtTime(f,at);
        amp.gain.setValueAtTime(.001,at);
        amp.gain.exponentialRampToValueAtTime(level ? .085 : .045,at+.012);
        amp.gain.exponentialRampToValueAtTime(.001,end);
        osc.connect(amp).connect(PocketArcade.output(audio));
        osc.onended = () => { osc.disconnect(); amp.disconnect(); };
        osc.start(at); osc.stop(end);
      });
    } catch {}
  }
  function maintain(move) {
    if (run.mode === "classic" && run.score > store.best) save((latest) => { latest.best = Math.max(latest.best,run.score); });
    if (run.status === "won" && !store.cleared.includes(run.level.index)) {
      save((latest) => { if (!latest.cleared.includes(run.level.index)) latest.cleared.push(run.level.index); });
    }
    if (run.status !== "play") {
      if (!move?.cells.length) show("result");
      say(run.status === "won" ? "宝石目标达成" : run.status === "timeout" ? "步数用尽" : "剩余方块无处可放");
    }
  }
  function burst(move) {
    const at = performance.now(), particles = [], t = theme();
    for (const { i,color } of move.cells) {
      for (let j = 0; j < 4 && particles.length < 132; j++) {
        const a = j*Math.PI/2 + Math.random()*.8, speed = 46 + Math.random()*125;
        particles.push({ x:X+(i%8+.5)*C,y:Y+(Math.floor(i/8)+.5)*C,
          vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,r:2.8+Math.random()*5,
          spin:(Math.random()-.5)*14,color:color >= 10 ? A.gems[color-10].fill : t.shades[color-1][Math.random() < .75 ? 0 : 1] });
      }
    }
    effect = { ...move,at,particles }; paint();
  }
  function place(slot,x,y) {
    const move = S.place(run,slot,x,y);
    if (!move) return;
    refresh();
    if (move.cells.length) {
      burst(move);
      say(`${move.praise}${move.perfect ? "，全盘清空" : ""}，消除 ${move.rows.length+move.cols.length} 条，获得 ${move.delta} 分`);
    }
    sound(move.rows.length + move.cols.length + (move.perfect ? 2 : 0));
    maintain(move);
  }
  function ad() {
    show("ad");
    adTimer = PocketArcade.rewardTimer(750, () => {
      adTimer = null;
      const cells = S.revive(run);
      if (!cells) { show("result"); return; }
      refresh(); effect = null; show(null); say("已清除中心九宫格，继续挑战");
      if (cells.length) burst({ cells,rows:[],cols:[],praise:null,delta:0 });
      sound(2);
    });
    adTimer.resume();
  }
  function resume() {
    if (document.hidden) return;
    show(adTimer ? "ad" : null);
    adTimer?.resume();
  }
  function bx(x,y,w,h,r,fill,edge,weight) { A.box(ctx,x,y,w,h,r,fill,edge,weight); }
  function txt(value,x,y,opt) { A.text(ctx,value,x,y,{ color:theme().ink,...opt }); }
  function mid(value,y,opt) { txt(value,W/2,y,{ ...opt,align:"center" }); }
  function button(id,x,y,w,h,label,fn,style = {}) {
    const t = theme(), { fill = t.panel,edge = t.edge,color = t.ink,size = 14,raised = false } = style;
    const offset = down?.hit === id ? 2 : 0;
    if (raised) bx(x,y+4,w,h,13,t.board);
    bx(x,y+offset,w,h,13,fill,edge);
    if (label) txt(label,x+w/2,y+h/2+offset,{ size,color,align:"center",weight:850 });
    buttons.push({ id,x,y,w,h,fn });
  }
  function action(id,y,label,fn) { button(id,48,y,294,49,label,fn,{ fill:theme().button,raised:true,size:17 }); }
  function back(y,label,fn) { button(`back-${y}`,48,y,294,39,label,fn); }
  function audioButton(y) {
    const t = theme();
    button("audio",320,y,45,41,store.mute ? "♫ ×" : "♫",() => {
      save((latest) => { latest.mute = !latest.mute; }); sound();
      say(store.mute ? "音效已关闭" : "音效已开启");
    },{ size:store.mute ? 12 : 19,color:t.gold });
  }
  function homeArt() {
    const t = theme();
    bx(30,101,330,197,25,t.board,t.edge,1.3);
    ctx.save(); ctx.translate(194,194); ctx.rotate(-.115);
    bx(-116,-75,232,151,13,t.panel,t.edge);
    for (let row = 0; row < 4; row++) for (let col = 0; col < 6; col++) {
      const x = -108 + col*36,y = -70 + row*35;
      bx(x+2,y+2,32,31,6,t.slot);
      const value = [
        [0,5,5,0,0,0],[0,0,5,0,11,0],[10,2,2,2,11,3],[4,0,0,4,0,3],
      ][row][col];
      if (value) A.tile(ctx,t,value,x,y,35);
    }
    ctx.restore();
    for (const [x,y,r] of [[310,149,14],[77,207,11],[292,251,8],[91,133,7]]) A.stamp(ctx,x,y,r,t.gold);
    bx(116,281,158,25,11,t.button,t.edge);
    mid("GEM POST OFFICE",294,{ color:t.ink,face:A.mono,size:11 });
  }
  function drawHome() {
    const t = theme();
    txt("✦  POCKET ARCADE / 06",25,50,{ face:A.mono,color:t.gold,size:12 });
    audioButton(30);
    homeArt();
    mid("方块爆爆乐",367,{ size:50,weight:950 });
    mid("把星星拼进格子，把宝石寄出去",409,{ size:15,color:t.dim });
    action("classic",454,"经典模式  ›",() => start("classic"));
    button("adventure",48,527,178,48,"宝石冒险",() => show("levels"),{ color:t.gold });
    button("themes",237,527,105,48,"换主题",() => show("themes"));
    bx(48,608,294,54,13,t.board,t.edge);
    txt(`最高分  ${store.best}`,64,635,{ color:t.gold,size:14 });
    txt(`邮票  ${store.cleared.length} / 30`,326,635,{ color:t.dim,align:"right",size:13 });
    button("lobby",109,703,172,40,"‹ 返回游戏大厅",lobby,{ fill:null,edge:null,color:t.dim });
    mid("PLACE  ·  CLEAR  ·  COLLECT",788,{ face:A.mono,size:11,color:t.dim });
  }
  function piece(p,x,y,size,dim) {
    const t = theme();
    for (const [dx,dy] of S.SHAPES[p.id].cells) A.tile(ctx,t,p.color,x+dx*size,y+dy*size,size,dim);
  }
  function aim(p) {
    if (!drag) return;
    const block = run.tray[drag.slot], shape = S.SHAPES[block.id];
    drag.p = p;
    drag.x = Math.round((p.x - shape.w*C/2 - X)/C);
    drag.y = Math.round((p.y - LIFT - shape.h*C/2 - Y)/C);
    drag.preview = S.analyze(run.grid,block.id,drag.x,drag.y,block.color);
  }
  function drawHeader() {
    const t = theme();
    txt(run.level ? `GEM ADVENTURE / ${String(run.level.index+1).padStart(2,"0")}` : "CLASSIC / HIGH SCORE",25,42,
      { face:A.mono,color:t.gold,size:11 });
    txt(run.level ? `剩余 ${Math.max(0,run.level.limit-run.turn)} 步` : run.score.toLocaleString(),23,90,
      { size:run.level ? 34 : 43,weight:950 });
    button("pause",265,48,45,41,"Ⅱ",() => show("pause"),{ size:18,color:t.gold });
    audioButton(48);
    if (run.level) {
      const goals = run.level.goal.map((n,i) => ({ n,i })).filter(({ n }) => n);
      goals.forEach(({ n,i },j) => {
        const x = 25+j*86;
        bx(x,135,81,39,11,t.panel,t.edge);
        A.jewel(ctx,x+17,154,10,i);
        const count = Math.min(run.collected[i],n);
        txt(`${count}/${n}`,x+34,155,{ face:A.mono,size:14,color:count === n ? t.gold : t.ink });
      });
      txt("消除有宝石的行列，完成上方订单",26,193,{ size:12,color:t.dim });
    } else {
      txt(`纪录 ${store.best.toLocaleString()}`,25,151,{ size:13,color:t.dim });
      txt(run.combo ? `COMBO ×${Math.min(run.combo,5)}` : "每批 3 块 · 任意顺序",365,151,
        { size:12,color:run.combo ? t.gold : t.dim,align:"right" });
      bx(26,176,338,1,0,t.edge);
      txt("填满任意一行或一列",26,194,{ size:12,color:t.dim });
    }
  }
  function drawBoard() {
    const t = theme();
    bx(X-8,Y-8,C*8+16,C*8+16,18,t.board,t.edge,1.3);
    for (let i = 0; i < 64; i++) {
      const x = X+i%8*C,y = Y+Math.floor(i/8)*C;
      bx(x+2,y+2,C-4,C-4,7,t.slot);
      if (run.grid[i]) A.tile(ctx,t,run.grid[i],x,y,C);
    }
    if (!drag?.preview) return;
    const { rows,cols,indices } = drag.preview;
    for (const i of indices) bx(X+(i%8)*C+3,Y+Math.floor(i/8)*C+3,C-6,C-6,6,t.shades[run.tray[drag.slot].color-1][1],t.ink,1.6);
    for (const row of rows) bx(X+1,Y+row*C+1,C*8-2,C-2,8,"#ffe19444",t.gold,2);
    for (const col of cols) bx(X+col*C+1,Y+1,C-2,C*8-2,8,"#ffe19444",t.gold,2);
  }
  function drawTray() {
    const t = theme();
    txt("邮 票 盘",27,594,{ color:t.gold,size:12 });
    txt("拖动方块上桌",363,594,{ color:t.dim,size:11,align:"right" });
    for (let i = 0; i < slots.length; i++) {
      const { x,y,w,h } = slots[i], p = run.tray[i];
      bx(x,y,w,h,15,t.board,t.edge);
      if (!p || drag?.slot === i) {
        A.stamp(ctx,x+w/2,y+h/2,8,t.edge); continue;
      }
      const shape = S.SHAPES[p.id],size = Math.min(22,92/shape.w,81/shape.h);
      piece(p,x+(w-shape.w*size)/2,y+(h-shape.h*size)/2,size,!playable[i]);
    }
    const hoveringBoard = drag && drag.p.y - LIFT >= Y && drag.p.y - LIFT < Y + C*8;
    const hint = hoveringBoard ? drag.preview ? "松手放置" : "此处放不下 · 换一个位置"
      : run.level ? "拖动方块 · 收齐订单宝石" : run.revived ? "复活已使用" : "无落点时可复活一次";
    mid(invalidUntil > performance.now() ? "未放置 · 不扣步数" : hint,762,{ color:t.dim,size:12 });
    mid("08 × 08  /  BLOCK POST",790,{ color:t.dim,size:10,face:A.mono });
  }
  function drawGhost() {
    if (!drag) return;
    const p = run.tray[drag.slot],shape = S.SHAPES[p.id];
    ctx.globalAlpha = drag.preview ? .86 : .53;
    piece(p,drag.p.x-shape.w*C/2,drag.p.y-LIFT-shape.h*C/2,C,!drag.preview);
    ctx.globalAlpha = 1;
  }
  function drawEffect(now) {
    const elapsed = (now - effect.at)/1000,t = theme();
    if (!reduced.matches) {
      ctx.globalAlpha = Math.max(0,1-elapsed/.59);
      for (const q of effect.particles) {
        ctx.save(); ctx.translate(q.x+q.vx*elapsed,q.y+q.vy*elapsed+245*elapsed*elapsed);
        ctx.rotate(q.spin*elapsed); bx(-q.r/2,-q.r/2,q.r,q.r,1.1,q.color); ctx.restore();
      }
      if (elapsed < .37) {
        ctx.globalAlpha = .74*(1-elapsed/.37);
        for (const row of effect.rows) {
          const gx = X+elapsed/.37*8*C, gradient = ctx.createLinearGradient(gx-55,0,gx+18,0);
          gradient.addColorStop(0,"#ffdf9900"); gradient.addColorStop(.75,t.gold); gradient.addColorStop(1,"#fff7d900");
          bx(X,Y+row*C,C*8,C,5,gradient);
        }
        for (const col of effect.cols) {
          const gy = Y+elapsed/.37*8*C, gradient = ctx.createLinearGradient(0,gy-55,0,gy+18);
          gradient.addColorStop(0,"#ffdf9900"); gradient.addColorStop(.75,t.gold); gradient.addColorStop(1,"#fff7d900");
          bx(X+col*C,Y,C,8*C,5,gradient);
        }
      }
      ctx.globalAlpha = 1;
    }
    if (effect.praise && !drag) {
      const fade = Math.max(0,Math.min(1,(.87-elapsed)/.18)), y = 373-Math.min(elapsed,.25)*68;
      ctx.globalAlpha = fade;
      bx(50,y-39,290,100,21,t.board+"ed",t.gold,1.7);
      mid(effect.praise,y-9,{ size:effect.praise.length > 9 ? 33 : 41,color:t.gold,weight:950 });
      mid(`${effect.perfect ? "全盘清空  ·  " : ""}+${effect.delta}${effect.multiplier > 1 ? `  ·  COMBO ×${effect.multiplier}` : ""}`,
        y+28,{ size:14 });
      ctx.globalAlpha = 1;
    }
  }
  function panel(y,h,title,caption) {
    const t = theme();
    buttons = [];
    ctx.fillStyle = "#100e23b9"; ctx.fillRect(0,0,W,H);
    bx(22,y,346,h,23,t.panel,t.edge,1.5);
    bx(30,y+8,330,h-16,17,null,t.edge);
    mid(title,y+42,{ size:27,weight:920,color:t.gold });
    if (caption) mid(caption,y+76,{ size:13,color:t.dim });
  }
  function overlays() {
    const t = theme();
    if (modal === "levels") {
      panel(140,519,"宝石冒险",`${store.cleared.length} / 30 张宝石邮票`);
      for (let i = 0; i < 30; i++) {
        const x = 48+(i%5)*60,y = 251+Math.floor(i/5)*54,done = store.cleared.includes(i);
        button(`level-${i}`,x,y,53,46,`0${i+1}`.slice(-2),() => start("adventure",i),
          { fill:done ? t.button : t.board,color:done ? t.gold : t.ink,edge:done ? t.gold : t.edge });
        if (done) A.stamp(ctx,x+42,y+10,4.5,t.gold);
      }
      back(596,"返回首页",home);
    } else if (modal === "themes") {
      panel(199,394,"主题配色","换一种糖纸，玩法不变");
      A.themes.forEach((item,i) => {
        const y = 303+i*64;
        button(`theme-${i}`,48,y,294,52,"",() => { save((latest) => { latest.theme = i; }); say(`当前主题：${item.name}`); },{ fill:item.bg,edge:item.edge });
        for (let j = 0; j < 3; j++) A.tile(ctx,item,j+1,66+j*23,y+16,21);
        txt(item.name,152,y+26,{ color:item.ink,size:15 });
        txt(store.theme === i ? "使用中" : "使用",323,y+26,{ color:item.gold,align:"right",size:12 });
      });
      back(533,"返回首页",home);
    } else if (modal === "pause") {
      panel(220,374,"歇一会儿",run.level ? "宝石冒险" : "经典模式");
      action("resume",328,"继续",resume);
      back(400,"重新开始",() => start(run.mode,run.level?.index));
      back(455,"返回首页",home);
      back(510,"返回游戏大厅",lobby);
    } else if (modal === "ad") {
      panel(304,177,"模拟补给","仅本地模拟 · 不播放广告");
      mid("正在清理中心 3 × 3 区域…",428,{ color:t.gold,size:15 });
    } else {
      const won = run.status === "won", next = won && run.level.index < S.LEVELS-1;
      panel(208,395,won ? "宝石已寄出！" : run.status === "timeout" ? "步数用尽" : "没有落点了",
        won ? `第 ${run.level.index+1} 关 · ${run.turn} 步完成` : run.level ? "还有宝石未收齐" : `最高纪录  ${store.best.toLocaleString()}`);
      mid(run.score.toLocaleString(),331,{ size:49,color:t.ink,weight:950 });
      mid(won ? "订单完成 · 获得新邮戳" : run.level && run.status === "stuck" && !run.revived && !reviveAvailable
        ? "清除中心后无法保证有通关路线" : "本局得分",373,{ color:t.dim,size:13 });
      const retry = () => start(run.mode,run.level ? run.level.index + Number(next) : undefined);
      if (reviveAvailable) {
        action("revive",403,"模拟广告 · 清中心复活",ad);
        back(468,"重新开始",retry);
      } else action("again",419,next ? "下一关" : "再来一局",retry);
      back(529,run.level ? "回到关卡选择" : "返回首页",() => { const level = run.level; home(); if (level) show("levels"); });
    }
  }
  function draw(now) {
    frame = null; buttons = [];
    const t = theme(), g = ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,t.bg); g.addColorStop(1,t.end);
    ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
    if (screen === "home") drawHome();
    else {
      drawHeader(); drawBoard(); drawTray(); drawGhost();
      if (effect && !modal) {
        if (now-effect.at < 870) { drawEffect(now); paint(); }
        else {
          effect = null;
          if (run.status !== "play") show("result");
        }
      }
    }
    if (modal) overlays();
    canvas.dataset.screen = modal ?? screen;
    canvas.dataset.gameState = modal ? "menu" : screen === "game" ? "playing" : "ready";
    canvas.dataset.previewLines = drag?.preview ? String(drag.preview.rows.length + drag.preview.cols.length) : "";
  }
  function fit() {
    const rect = canvas.getBoundingClientRect(), ratio = Math.min(3,devicePixelRatio || 1);
    const w = Math.max(1,Math.round(rect.width*ratio)),h = Math.max(1,Math.round(rect.height*ratio));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(w/W,0,0,h/H,0,0); paint();
  }
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return { x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height };
  }
  const inside = (p,r) => p.x >= r.x && p.x < r.x+r.w && p.y >= r.y && p.y < r.y+r.h;
  const hit = (p) => PocketArcade.targetAt(canvas, W, H, buttons, p.x, p.y);
  canvas.addEventListener("pointerdown",(e) => {
    if (!e.isPrimary || e.button !== 0) return;
    const p = point(e), b = hit(p), slot = slots.findIndex((r) => inside(p,r));
    if (!b && (modal || screen !== "game" || run.status !== "play" || !playable[slot])) return;
    down = { id:e.pointerId,hit:b?.id };
    if (!b) { invalidUntil = 0; drag = { slot }; aim(p); }
    canvas.setPointerCapture(e.pointerId); paint();
  });
  canvas.addEventListener("pointermove",(e) => {
    const p = point(e);
    if (e.pointerType === "mouse") canvas.style.cursor = hit(p) ? "pointer" : drag ? "grabbing" :
      !modal && screen === "game" && slots.some((r,i) => playable[i] && inside(p,r)) ? "grab" : "default";
    if (e.pointerId === down?.id && drag) { aim(p); paint(); }
  });
  canvas.addEventListener("pointerup",(e) => {
    if (e.pointerId !== down?.id) return;
    const p = point(e), b = hit(p), pressed = down.hit;
    if (drag) aim(p);
    const dropped = drag;
    down = drag = null;
    if (dropped?.preview) place(dropped.slot,dropped.x,dropped.y);
    else if (dropped && p.y - LIFT >= Y && p.y - LIFT < Y + C*8) {
      invalidUntil = performance.now() + 1250;
      say("未放置 · 不扣步数");
      setTimeout(paint,1270);
    }
    else if (b && b.id === pressed) PocketArcade.activate(canvas, b, e);
    paint();
  });
  function cancel(e) { if (e.pointerId === down?.id) { down = drag = null; paint(); } }
  canvas.addEventListener("pointercancel",cancel);
  canvas.addEventListener("lostpointercapture",cancel);
  PocketArcade.onBackground(() => {
    if (modal === "ad") { adTimer.pause(); show("pause"); }
    else if (screen === "game" && !modal) show(run.status === "play" ? "pause" : "result");
  });
  window.addEventListener("keydown",(e) => {
    if (e.key !== "Escape" || screen !== "game") return;
    if (modal === "pause") resume();
    else if (!modal && run.status === "play") show("pause");
  });
  new ResizeObserver(fit).observe(canvas);
  window.addEventListener("resize",fit);
  fit();
});
