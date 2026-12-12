PocketArcade.ready.then(function () {
  "use strict";
  const S = globalThis.HoleSim, A = globalThis.HoleArt;
  const { W,H,DT,THEMES,SKINS } = S;
  const { ink, faded, white, dark, indigo, mono } = A;
  const canvas = document.querySelector("canvas"), ctx = canvas.getContext("2d", { alpha: false });
  PocketArcade.guardRestarts(canvas);
  const sr = document.querySelector("#announcement"), reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const key = "pocket-arcade:hole-city:v1";
  const TOP = 132, BOTTOM = 733, CY = 429, ISO = 0.81;
  const labels = { cone:"路锥", hydrant:"消防栓", person:"行人", crate:"木箱", bin:"垃圾桶", umbrella:"遮阳伞", bench:"长椅",
    bike:"单车", shrub:"灌木", cart:"小摊", car:"汽车", tree:"树木", van:"货车" };
  const mapCanvas = document.createElement("canvas");
  mapCanvas.width = S.WORLD_W; mapCanvas.height = S.WORLD_H;
  const mapContext = mapCanvas.getContext("2d", { alpha: false });
  let profile = PocketArcade.readSave(key,S.profileFrom), scene = "home", modal = null, run, reward = 0, audio, background;
  let pointer, stick, frame = null, prev = 0, bank = 0, buttons = [], message = "", messageUntil = 0, notice;
  let camera, shakeUntil = 0, floats = [], keys = new Set(), speed = 1;
  const preview = [
    ["house",101,164,2],["tree",278,169,1],["kiosk",250,246,0],["car",107,253,1],
    ["cone",158,174,0],["person",143,218,3],["hydrant",275,265,2],["crate",206,274,0],
  ];
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2,"0")}`;
  const lobby = () => { location.href = "../../index.html"; };
  const save = PocketArcade.saveStore(key,S.profileFrom,(latest) => { profile=latest; PocketArcade.mute(audio,profile.mute); paint(); });
  function paint() { if (frame === null) frame = requestAnimationFrame(render); }
  function say(value, time = 1900) {
    message = value; sr.textContent = value; messageUntil = performance.now() + time;
    clearTimeout(notice); notice = setTimeout(paint, time + 20); paint();
  }
  function show(value) { modal = value; pointer = stick = null; keys.clear(); bank = prev = 0; paint(); }
  function home() { scene = "home"; messageUntil = 0; show(null); }
  let abandon;
  function leave(action) {
    if (!run.player.eaten) return action();
    abandon=action; show("abandon");
  }
  function start(mode, index) {
    run = S.create(mode,index,profile.skin);
    A.pave(mapContext,run);
    scene = "city"; floats = []; shakeUntil = 0; speed = 1;
    camera = { x: run.player.x, y: run.player.y, zoom: 1.02 };
    show(null);
    say(mode === "arena" ? "小洞先觅食，大洞才能追" : "拖动走位 · 按目标清单进食");
    sound("start");
  }
  function sound(type) {
    if (profile.mute) return;
    try {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio) return;
      audio ??= new Audio();
      void PocketArcade.resumeAudio(audio).catch(()=>{});
      const frequencies = { start:[440,588,784], eat:[425], combo:[470,660], big:[160,270],
        tick:[750], result:[523,659,784], out:[315,192], tap:[560] }[type];
      frequencies.forEach((f,i) => {
        const at = audio.currentTime + i * 0.052, end = at + 0.09;
        const osc = audio.createOscillator(), amp = audio.createGain();
        osc.type = type === "tick" ? "triangle" : "sine";
        osc.frequency.setValueAtTime(f, at); osc.frequency.exponentialRampToValueAtTime(f * 0.8, end);
        amp.gain.setValueAtTime(0.001, at);
        amp.gain.exponentialRampToValueAtTime(type === "eat" ? 0.027 : 0.08, at + 0.009);
        amp.gain.exponentialRampToValueAtTime(0.001, end);
        osc.connect(amp).connect(PocketArcade.output(audio));
        osc.onended = () => { osc.disconnect(); amp.disconnect(); };
        osc.start(at); osc.stop(end);
      });
    } catch {}
  }
  function mid(value,y,style) { A.text(ctx,value,W / 2,y,{ ...style, align:"center" }); }
  function button(id,x,y,w,h,value,fn,style = {}) {
    const { fill = white, edge = "#a3b5cc", color = ink, r = 13, size = 14, raised = false } = style;
    const offset = pointer?.hit === id ? 2 : 0;
    if (raised) A.box(ctx,x,y + 4,w,h,r,"#2d4979");
    A.box(ctx,x,y + offset,w,h,r,fill,edge);
    if (value) A.text(ctx,value,x + w / 2,y + h / 2 + offset,{ size,color,align:"center",weight:850 });
    buttons.push({ id,x,y,w,h,fn });
  }
  function primary(id,y,value,fn) {
    button(id,47,y,296,50,value,fn,{ fill:indigo, color:white, edge:"#324877",size:17,raised:true });
  }
  function closeButton(y,fn,value = "返回首页") { button(`close-${y}`,47,y,296,40,value,fn); }
  function audioButton(y) {
    button("audio",323,y,43,40,"",() => {
      save((latest) => { latest.mute = !latest.mute; }); sound("tap");
      say(profile.mute ? "音效已关闭" : "音效已开启");
    });
    A.poly(ctx,[332,y+17,338,y+17,345,y+11,345,y+29,338,y+23,332,y+23],indigo);
    if (profile.mute) {
      A.poly(ctx,[350,y+16,358,y+24],null,indigo,1.5);
      A.poly(ctx,[358,y+16,350,y+24],null,indigo,1.5);
    } else A.poly(ctx,[350,y+11,356,y+15,358,y+20,356,y+25,350,y+29],null,indigo,1.5);
  }
  function drawHome(now) {
    A.box(ctx,24,29,150,27,13,"#d9e9f2","#9db8cc");
    A.text(ctx,"✦ POCKET ARCADE / 05",34,43,{ face:mono,size:10,color:indigo });
    audioButton(23);
    A.box(ctx,29,84,332,228,24,"#c7d4e5","#a7bad7",1.5);
    ctx.save();
    ctx.beginPath(); ctx.roundRect(30,85,330,226,23); ctx.clip();
    A.poly(ctx,[38,223,258,101,369,176,139,301],"#afc3d9","#f7f0d2",4);
    A.poly(ctx,[28,195,102,153,226,224,144,270],"#b8d5ac","#e3ecba",3);
    A.poly(ctx,[199,142,269,104,350,155,273,198],"#c7dba9");
    A.poly(ctx,[213,249,261,221,323,250,270,280],"#c6dba7");
    for (const kind of preview.filter((p) => p[2] < 200)) A.sprite(ctx,{ kind:kind[0],variant:kind[3] },kind[1],kind[2]);
    A.ring(ctx,183,214,46,profile.skin,0.6);
    for (const kind of preview.filter((p) => p[2] >= 200)) A.sprite(ctx,{ kind:kind[0],variant:kind[3] },kind[1],kind[2]);
    ctx.restore();
    A.box(ctx,121,292,148,23,11,indigo);
    mid("POCKET CITY FEAST",304,{ face:mono,color:white,size:10 });
    mid("黑洞大胃王",373,{ size:49,weight:950 });
    mid("从路边零嘴，吃到整栋小楼",413,{ size:15,color:faded });
    button("duel",27,449,336,57,"街区对战 · 120 秒  ›",() => start("arena",0),
      { fill:indigo,color:white,edge:"#324877",size:20,raised:true,r:16 });
    button("classic",27,531,164,51,"经典关卡",() => show("maps"));
    button("shop",199,531,164,51,"洞口商店",() => show("shop"));
    A.box(ctx,27,615,336,59,14,"#e0edf1","#b2c7d4");
    A.text(ctx,`◉  ${profile.coins} 金币`,43,645,{ color:indigo,size:15 });
    A.text(ctx,`最高经验 ${profile.best}`,344,645,{ color:faded,align:"right",size:13 });
    button("lobby",100,708,190,40,"‹ 返回游戏大厅",lobby,{ fill:null,edge:null,color:faded });
    mid(now < messageUntil ? message : "START SMALL · EAT BIG",790,{ size:11,color:faded,face:mono });
  }
  function update(now) {
    const delta = prev ? Math.min(0.075,(now - prev) / 1000) : 0;
    prev = now; bank += delta * (run.player.state === "up" ? 1 : speed);
    const dx = stick?.dx ?? (Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft")));
    const dy = stick?.dy ?? (Number(keys.has("s") || keys.has("arrowdown")) - Number(keys.has("w") || keys.has("arrowup")));
    while (bank >= DT && run.status === "live") { S.step(run,dx,dy); bank -= DT; }
    for (const e of run.events) {
      if (e.type === "tick") sound("tick");
      else if (e.type === "out") { sound("out"); say(`被${e.name}吞掉 · 观战至结算`,3700); }
      else {
        if (e.type === "big" || e.combo >= 2) {
          if (floats.length >= 18) floats.shift();
          floats.push({ x:e.x, y:e.y, born:run.time, label:e.combo >= 2 ? `${e.combo} 连吞！` : "大餐！" });
        }
        if (e.type === "big" && !reduce.matches) shakeUntil = now + 156;
        sound(e.type === "big" ? "big" : e.combo === 2 || e.combo % 5 === 0 ? "combo" : "eat");
      }
    }
    run.events.length = 0;
    floats = floats.filter((f) => run.time - f.born < 0.75);
    const focus = run.player.state === "gone" ? S.ranking(run).find((h) => h.state === "up") ?? run.player : run.player;
    const mix = Math.min(1,delta * 7);
    camera.x += (focus.x - camera.x) * mix;
    camera.y += (focus.y - camera.y) * mix;
    camera.zoom += (Math.max(0.61,1.05 - (focus.r - 18) * 0.006) - camera.zoom) * mix;
    if (run.status !== "live") {
      reward = save((latest) => S.settle(run,latest));
      sr.textContent = run.status === "won" ? "目标达成" : run.status === "rank" ? "街区对战结束" : "时间到，目标未达成";
      show("result"); sound("result");
    }
  }
  function screenPoint(x,y) { return [195 + (x - camera.x) * camera.zoom,CY + (y - camera.y) * camera.zoom * ISO]; }
  function drawOffscreenGoals() {
    const left = run.goal - run.collected;
    if (run.mode !== "classic" || left < 1 || left > 3) return;
    const [px,py] = screenPoint(run.player.x,run.player.y), arrows = [];
    const targets = run.objects.flatMap((o) => {
      if (o.state !== "up" || !run.theme.goal.includes(o.kind) || !S.edible(run.player,o)) return [];
      const [x,y] = screenPoint(o.x,o.y);
      if (x >= 0 && x <= W && y >= TOP && y <= BOTTOM) return [];
      return [{ dx:x-px,dy:y-py,distance:Math.hypot(x-px,y-py) }];
    }).sort((a,b) => a.distance-b.distance);
    const sx = Math.max(15,Math.min(W-15,px)), sy = Math.max(TOP+15,Math.min(BOTTOM-15,py));
    for (const { dx,dy } of targets) {
      const scale = Math.min(dx > 0 ? (W-15-sx)/dx : dx < 0 ? (15-sx)/dx : Infinity,
        dy > 0 ? (BOTTOM-15-sy)/dy : dy < 0 ? (TOP+15-sy)/dy : Infinity);
      const x = sx+dx*scale, y = sy+dy*scale;
      if (arrows.some(([ax,ay]) => Math.hypot(x-ax,y-ay) < 27)) continue;
      arrows.push([x,y]);
      ctx.save(); ctx.translate(x,y); ctx.rotate(Math.atan2(dy,dx));
      ctx.beginPath(); ctx.moveTo(10,0); ctx.lineTo(-7,8); ctx.lineTo(-4,0); ctx.lineTo(-7,-8); ctx.closePath();
      ctx.lineWidth = 2; ctx.strokeStyle = "#273c65"; ctx.fillStyle = "#fff0a7"; ctx.fill(); ctx.stroke(); ctx.restore();
      if (arrows.length === left) break;
    }
  }
  function drawWorld(now) {
    const z = camera.zoom;
    ctx.save(); ctx.beginPath(); ctx.rect(0,TOP,W,BOTTOM - TOP); ctx.clip();
    ctx.fillStyle = run.theme.path; ctx.fillRect(0,TOP,W,BOTTOM - TOP);
    if (!modal && now < shakeUntil && !reduce.matches) ctx.translate(Math.sin(now * 0.2) * 2,Math.cos(now * 0.17) * 2);
    const [mx,my] = screenPoint(0,0);
    ctx.drawImage(mapCanvas,mx,my,S.WORLD_W * z,S.WORLD_H * z * ISO);
    for (const h of run.players) {
      if (h.state !== "up") continue;
      const [x,y] = screenPoint(h.x,h.y);
      if (x < -112 || x > W + 112 || y < TOP - 75 || y > BOTTOM + 75) continue;
      A.ring(ctx,x,y,h.r * z,h.skin,run.time * (reduce.matches ? 0 : 2));
    }
    const visible = [];
    for (const o of run.objects) {
      if (o.state !== "up") continue;
      const [x,y] = screenPoint(o.x,o.y);
      if (x > -61 && x < W + 60 && y > TOP - 45 && y < BOTTOM + 75) visible.push([o,x,y]);
    }
    visible.sort((a,b) => a[2] - b[2]);
    for (const [o,x,y] of visible) {
      A.ellipse(ctx,x + 2,y + 2,o.r * 0.65 * z,o.r * 0.25 * z,"#31477227");
      A.sprite(ctx,o,x,y,reduce.matches ? 0 : Math.sin(run.time * 33) * o.wobble * 0.13,z);
      if (run.mode === "classic" && run.theme.goal.includes(o.kind)) {
        const edible = S.edible(run.player,o), markY = y - o.height * z - 4;
        A.ellipse(ctx,x,markY,5,5,edible ? "#fff0a7" : "#3a4672","#ffedb8",1);
        if (!edible) A.ellipse(ctx,x,markY,1.2,1.2,"#ffedb8");
      }
    }
    for (const o of run.troops) {
      const t = o.age / o.duration, by = o.by;
      const x0 = o.fromX + (by.x - o.fromX) * t, y0 = o.fromY + (by.y - o.fromY) * t;
      const [x,y] = screenPoint(x0,y0), fall = t * t * Math.min(18,o.r);
      if (x < -60 || x > W + 60 || y < TOP - 56 || y > BOTTOM + 56) continue;
      const size = (1 - t * 0.93) * z;
      ctx.globalAlpha = 1 - t * t * 0.8;
      if (o.kind) A.sprite(ctx,o,x,y + fall,reduce.matches ? 0 : (by.x >= o.fromX ? 1 : -1) * t * 1.45,size);
      else A.ring(ctx,x,y + fall,Math.max(3,o.r * size),o.skin,t * 2);
      ctx.globalAlpha = 1;
    }
    for (const h of run.players) {
      if (h.state !== "up") continue;
      const [x,y] = screenPoint(h.x,h.y);
      if (x < -42 || x > W + 42 || y < TOP - 56 || y > BOTTOM + 45) continue;
      const labelY = y - h.r * z * 0.7 - 15;
      A.box(ctx,x - (h.index ? 27 : 15),labelY - 7,h.index ? 54 : 30,15,7,h.index ? "#273c65d1" : "#4579b6");
      A.text(ctx,h.name,x,labelY,{ color:white,align:"center",size:10 });
    }
    for (const f of floats) {
      const [x,y] = screenPoint(f.x,f.y), t = (run.time - f.born) / 0.75;
      ctx.globalAlpha = 1 - t;
      A.box(ctx,x-38,y-47-t*31,76,24,10,"#ffedb8","#af8253");
      A.text(ctx,f.label,x,y-35-t*31,{ size:13,align:"center",weight:850 });
    }
    ctx.restore();
    drawOffscreenGoals();
  }
  function drawGame(now) {
    drawWorld(now);
    A.text(ctx,run.theme.sign,23,24,{ face:mono,color:indigo,size:10 });
    A.text(ctx,fmt(run.second),21,65,{ face:mono,size:36,weight:950,color:run.second <= 10 ? "#bc4d5c" : ink });
    A.text(ctx,run.theme.name,119,53,{ size:16,weight:900 });
    A.text(ctx,run.mode === "arena" ? `对战 · ${run.players.filter((h) => h.state === "up").length} 洞在场` :
      `经典 · 收集 ${run.collected} / ${run.goal}`,119,75,{ size:11,color:faded });
    button("pause",270,40,43,40,"",() => show("pause"));
    for (const x of [284,294]) A.box(ctx,x,52,4,16,1.5,indigo);
    audioButton(40);
    if (run.mode === "classic") {
      const total = Math.floor(100 * run.collected / run.goalTotal);
      A.text(ctx,`${run.theme.goal.map((id) => labels[id]).join(" / ")} · ${total}% / ${Math.round(run.theme.pct * 100)}%`,23,105,{ size:12,color:ink });
      A.box(ctx,23,117,343,5,2,"#b8c9dc");
      if (run.collected) A.box(ctx,23,117,343 * Math.min(1,run.collected / run.goal),5,2,"#4a91aa");
    } else {
      const order = S.ranking(run);
      A.text(ctx,run.player.state === "up" ? `实时第 ${order.indexOf(run.player) + 1} 名` : "观战中",23,103,{ size:12,color:ink });
      A.text(ctx,`领先 · ${order[0].name}`,366,103,{ size:12,color:faded,align:"right" });
      if (run.player.state !== "up") button("speed",195,39,64,42,`${speed}×`,() => {
        speed = speed === 1 ? 2 : 1; prev = 0; say(`观战 ${speed} 倍速`);
      });
      if (run.player.state === "up" && run.time < S.SHIELD_TIME) {
        const [x,y] = screenPoint(run.player.x,run.player.y);
        const r = (run.player.r + 9) * camera.zoom;
        A.ellipse(ctx,x,y,r,r * ISO,null,"#80e8ff",3);
        mid(`开局护盾 · ${Math.ceil(S.SHIELD_TIME - run.time)} 秒`,129,{ size:12,color:indigo });
      } else if (S.threat(run)) {
        A.box(ctx,5,TOP + 4,W - 10,BOTTOM - TOP - 8,15,null,"#db4a61",5);
        mid(run.time < S.HUNT_TIME ? "大洞在附近 · 趁现在多吃小物件" : "大洞靠近 · 快拉开距离",129,{ size:13,color:"#ac243c" });
      }
    }
    if (stick && !modal && run.player.state === "up") {
      A.ellipse(ctx,stick.x,stick.y,33,33,"#f9f2d995","#4c67938f",1.4);
      A.ellipse(ctx,stick.x + stick.dx * 24,stick.y + stick.dy * 24,14,14,"#4b77b7c5","#fff8e5");
    }
    A.text(ctx,`半径 ${run.player.r.toFixed(1)} m`,23,758,{ size:13 });
    A.text(ctx,`已吞 ${run.player.eaten} 件 · ${run.player.xp} XP`,368,758,{ size:12,color:faded,align:"right" });
    mid(now < messageUntil ? message : run.player.state !== "up" ? "观战中 · 镜头跟随领先者，等待结算" :
      run.mode === "classic" ? "黄点：可吞目标 · 空心点：需先长大" :
      "单指拖动 · 比洞口小的都能吃",794,{ size:12,color:faded });
  }
  function panel(y,h) {
    buttons = [];
    ctx.fillStyle = "#172844bb"; ctx.fillRect(0,0,W,H);
    A.box(ctx,23,y,344,h,25,"#f4f4e8","#9db2c5",1.7);
    A.box(ctx,32,y + 9,326,h - 18,19,null,"#cad8da");
  }
  function drawMaps() {
    panel(136,553);
    mid("经典街区",173,{ size:29,weight:900 });
    mid("任选街区 · 吞完指定比例",208,{ size:13,color:faded });
    THEMES.forEach((map,i) => {
      const x = 42 + (i % 2) * 157,y = 232 + Math.floor(i / 2) * 73;
      button(`map-${i}`,x,y,149,63,"",() => start("classic",i),{ fill:map.card ?? map.block,edge:"#a7b7bd",r:10 });
      A.box(ctx,x+10,y+10,20,20,7,map.accent);
      A.text(ctx,String(i+1).padStart(2,"0"),x+20,y+21,{ face:mono,size:10,color:dark,align:"center" });
      A.text(ctx,map.name,x+39,y+21,{ size:13,weight:900 });
      A.text(ctx,`${Math.round(map.pct * 100)}% · ${map.limit}s`,x+39,y+39,{ size:10,color:ink });
      A.text(ctx,map.goal.map((id) => labels[id]).join(" · "),x+10,y+54,{ size:9,color:ink });
      if (profile.cleared.includes(i)) A.text(ctx,"✓",x+136,y+39,{ size:12,color:"#276d62",align:"right" });
    });
    closeButton(620,home);
  }
  function shop(now) {
    panel(141,538);
    mid("洞口商店",177,{ size:29,weight:900 });
    mid(`◉  ${profile.coins} 金币 · 仅改变外观`,214,{ size:13,color:faded });
    SKINS.forEach((skin,i) => {
      const y = 236 + i * 69;
      button(`skin-${skin.id}`,44,y,302,59,"",() => {
        if (save((latest) => S.buy(latest,skin.id))) { say(`正在使用「${skin.name}」`); sound("tap"); }
        else say("金币不足 · 完成关卡或对战可赚取");
      });
      A.ring(ctx,82,y+29,18,skin.id);
      A.text(ctx,skin.name,122,y+30,{ size:16,weight:850 });
      A.text(ctx,profile.skin === skin.id ? "使用中" : profile.owned.includes(skin.id) ? "换上" : `${skin.price} 金币`,
        328,y+30,{ size:12,color:indigo,align:"right" });
    });
    if (now < messageUntil) mid(message,583,{ size:11,color:faded });
    closeButton(611,home);
  }
  function drawResult() {
    panel(191,450);
    if (run.status === "rank") {
      const order = S.ranking(run), place = order.indexOf(run.player) + 1;
      mid(`街区对战 · 第 ${place} 名`,230,{ size:25,weight:900 });
      for (const [i,h] of order.entries()) {
        const y = 266 + 38 * i;
        A.box(ctx,43,y,304,33,9,h.index ? white : "#d5e8f1","#c1d1dc");
        A.text(ctx,`#${i+1}`,56,y+17,{ face:mono,size:13 });
        A.ring(ctx,103,y+16,8,h.skin);
        A.text(ctx,h.name,122,y+17,{ size:13 });
        A.text(ctx,`${h.r.toFixed(1)} m${h.state === "up" ? "" : " · 出局"}`,331,y+17,{ size:11,color:faded,align:"right" });
      }
    } else {
      A.ring(ctx,195,272,35,profile.skin);
      mid(run.status === "won" ? "目标达成！" : "时间到",336,{ size:31,weight:900 });
      mid(`${run.theme.name} · 收集 ${run.collected} / ${run.goal}`,385,{ color:indigo,size:16 });
      mid(`半径 ${run.player.r.toFixed(1)} m · ${run.player.xp} XP`,424,{ color:faded,size:13 });
    }
    mid(`获得 ${reward} 金币   ·   吞下 ${run.player.eaten} 件`,475,{ color:indigo,size:13 });
    const next = run.status === "won" && run.index < THEMES.length - 1;
    primary("again",507,next ? "下一个街区" : "再吃一局",() => start(run.mode,run.index + Number(next)));
    closeButton(574,home);
  }
  function overlay(now) {
    if (modal === "maps") drawMaps();
    else if (modal === "shop") shop(now);
    else if (modal === "result") drawResult();
    else if (modal === "abandon") {
      panel(250,300);
      mid("放弃本局？",303,{ size:26,weight:900 });
      mid("已吞下的物件与未结算奖励将丢失",349,{ size:14,color:faded });
      primary("keep",391,"继续保留本局",() => show("pause"));
      closeButton(458,abandon,"确认放弃");
    }
    else {
      panel(223,373);
      A.ring(ctx,195,273,29,profile.skin);
      mid("歇一会儿",330,{ size:26,weight:900 });
      primary("resume",367,"继续",() => show(null));
      closeButton(433,() => leave(() => start(run.mode,run.index)),"重新开始");
      closeButton(481,() => leave(home));
      closeButton(529,() => leave(lobby),"返回游戏大厅");
    }
  }
  function render(now) {
    frame = null; buttons = [];
    const playing = scene === "city" && !modal && !document.hidden;
    if (playing) update(now);
    ctx.fillStyle = background; ctx.fillRect(0,0,W,H);
    if (scene === "home") drawHome(now); else drawGame(now);
    if (modal) overlay(now);
    const screen = modal ?? scene;
    if (canvas.dataset.screen !== screen) {
      canvas.dataset.screen = screen;
      canvas.dataset.gameState = modal ? "menu" : scene === "city" ? "playing" : "ready";
    }
    if (playing && !modal) paint();
  }
  let bounds;
  function fit() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(3,devicePixelRatio || 1);
    if (stick && bounds && ["left","top","width","height"].some((key) => bounds[key] !== r[key])) {
      Object.assign(stick,point(stick.last,r),{ dx:0,dy:0 });
    }
    bounds = r;
    const w = Math.max(1,Math.round(r.width * dpr)),h = Math.max(1,Math.round(r.height * dpr));
    if (!background || w !== canvas.width || h !== canvas.height) {
      canvas.width = w; canvas.height = h;
      ctx.setTransform(w / W,0,0,h / H,0,0);
      background = ctx.createLinearGradient(0,0,W,H);
      background.addColorStop(0,"#fff7de"); background.addColorStop(0.48,"#eff2df"); background.addColorStop(1,"#dceaf0");
    }
    paint();
  }
  function point(e,r = canvas.getBoundingClientRect()) {
    return { x:(e.clientX - r.left) * W / r.width,y:(e.clientY - r.top) * H / r.height };
  }
  const at = (p) => PocketArcade.targetAt(canvas, W, H, buttons, p.x, p.y);
  const field = (p) => scene === "city" && !modal && run.player.state === "up" && p.y >= TOP && p.y < BOTTOM;
  canvas.addEventListener("pointerdown",(e) => {
    if (!e.isPrimary || e.button !== 0) return;
    const p = point(e),b = at(p);
    if (!b && !field(p)) return;
    pointer = { id:e.pointerId,hit:b?.id };
    if (!b) stick = { ...p,dx:0,dy:0,last:{ clientX:e.clientX,clientY:e.clientY } };
    canvas.setPointerCapture(e.pointerId); paint();
  });
  canvas.addEventListener("pointermove",(e) => {
    const p = point(e);
    if (e.pointerType === "mouse") canvas.style.cursor = at(p) ? "pointer" : field(p) ? "grab" : "default";
    if (e.pointerId !== pointer?.id || !stick) return;
    stick.last = { clientX:e.clientX,clientY:e.clientY };
    const dx = p.x - stick.x,dy = p.y - stick.y,n = Math.max(32,Math.hypot(dx,dy));
    stick.dx = dx / n; stick.dy = dy / n;
  });
  canvas.addEventListener("pointerup",(e) => {
    if (e.pointerId !== pointer?.id) return;
    const hit = pointer.hit,b = at(point(e));
    pointer = stick = null;
    if (b && b.id === hit) PocketArcade.activate(canvas, b, e);
    paint();
  });
  function cancel(e) { if (e.pointerId === pointer?.id) { pointer = stick = null; paint(); } }
  canvas.addEventListener("pointercancel",cancel);
  canvas.addEventListener("lostpointercapture",cancel);
  document.addEventListener("keydown",(e) => {
    if (scene !== "city") return;
    const k = e.key.toLowerCase();
    if (k === "escape" && (!modal || modal === "pause")) show(modal ? null : "pause");
    if (!modal && ["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright"].includes(k)) {
      keys.add(k); e.preventDefault();
    }
  });
  document.addEventListener("keyup",(e) => keys.delete(e.key.toLowerCase()));
  PocketArcade.onBackground(() => { if (scene === "city" && !modal) show("pause"); });
  new ResizeObserver(fit).observe(canvas);
  window.addEventListener("resize",fit);
  fit();
});
