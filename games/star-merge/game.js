PocketArcade.ready.then(function () {
  "use strict";

  const P = globalThis.StarPhysics;
  const A = globalThis.StarArt;
  const { W, H, LEFT, RIGHT, ROOF, FLOOR, LAUNCH, WARNING, LIMIT, TIERS } = P;
  const { ink, quiet, mint, lilac, amber, panel, mono } = A;
  const canvas = document.querySelector("canvas");
  PocketArcade.guardRestarts(canvas);
  const ctx = canvas.getContext("2d", { alpha: false });
  const announcement = document.querySelector("#announcement");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const key = "pocket-arcade:star-merge:v1";
  const names = { remove: "消除一颗", shake: "摇晃舱室" };
  function normalize(saved) {
    return {
      best: Number.isSafeInteger(saved.best) && saved.best >= 0 ? saved.best : 0,
      highest: Number.isInteger(saved.highest) && TIERS[saved.highest] ? saved.highest : 0,
      mute: saved.mute === true,
    };
  }
  let profile = PocketArcade.readSave(key,normalize);

  let scene = "home";
  let world, modal, pointer, audio, space, bay;
  let buttons = [];
  let frame = null;
  let lastFrame = 0;
  let bank = 0;
  let aim = W / 2;
  let targeting = false;
  let notice = "";
  let noticeUntil = 0;
  let effects = [];
  let particles = [];
  let shakeUntil = 0;
  let charges, rewarded;
  let cssWidth = W, cssHeight = H;
  let dropAfter = 0;

  const save = PocketArcade.saveStore(key,normalize,(latest) => { profile=latest; PocketArcade.mute(audio,profile.mute); invalidate(); });

  function invalidate() {
    if (frame === null) frame = requestAnimationFrame(render);
  }

  function say(message, ms = 2500) {
    notice = message;
    noticeUntil = performance.now() + ms;
    announcement.textContent = message;
    invalidate();
  }

  function clearClock() {
    lastFrame = 0;
    bank = 0;
  }

  function show(type) {
    modal?.timer?.cancel();
    modal = type ? { type } : null;
    pointer = null;
    targeting = false;
    clearClock();
    invalidate();
  }

  function begin() {
    world = P.createWorld();
    dropAfter = 0;
    scene = "flight";
    aim = W / 2;
    charges = { remove: 1, shake: 1 };
    rewarded = { remove: false, shake: false };
    effects = [];
    particles = [];
    shakeUntil = 0;
    show(null);
    say("拖动虚线瞄准，松手投放");
    audioCue("start");
  }

  function restart() {
    begin();
    dropAfter = performance.now() + 300;
  }

  function home() {
    scene = "home";
    show(null);
  }

  function lobby() {
    location.href = "../../index.html";
  }

  function mute() {
    save((latest) => { latest.mute = !latest.mute; });
    if (!profile.mute) audioCue("drop");
    announcement.textContent = profile.mute ? "音效已关闭" : "音效已开启";
    invalidate();
  }

  function audioCue(type, tier = 0, combo = 1) {
    if (profile.mute) return;
    try {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio) return;
      audio ??= new Audio();
      void PocketArcade.resumeAudio(audio).catch(()=>{});
      const steps = type === "merge" ? [0, 4, 7, 12] : type === "lost" ? [0, -3, -8]
        : type === "start" ? [0, 7] : [0];
      steps.forEach((note, i) => {
        const start = audio.currentTime + i * 0.048;
        const end = start + (type === "drop" ? 0.075 : 0.17);
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = type === "drop" ? "triangle" : "sine";
        osc.frequency.value = 294 * 2 ** ((note + tier + Math.min(combo - 1, 5)) / 12);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(type === "drop" ? 0.048 : 0.085, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, end);
        osc.connect(gain).connect(PocketArcade.output(audio));
        osc.onended = () => { osc.disconnect(); gain.disconnect(); };
        osc.start(start);
        osc.stop(end);
      });
    } catch {}
  }

  function burst(event, now) {
    if (event.type === "merge") {
      const highest = Math.max(profile.highest, event.tier);
      const best = Math.max(profile.best, world.score);
      if (highest !== profile.highest || best !== profile.best) {
        save((latest) => {
          latest.highest = Math.max(latest.highest, event.tier);
          latest.best = Math.max(latest.best, world.score);
        });
      }
      say(`${TIERS[event.tier].name}合成 · ${event.combo} 连 · 总分 ${world.score}`);
      audioCue("merge", event.tier, event.combo);
    } else {
      audioCue("start");
    }
    effects.push({ ...event, start: now });
    if (reduce.matches) return;
    shakeUntil = Math.max(shakeUntil, now + 145);
    for (let i = 0; i < 16; i++) {
      const angle = (i + Math.random()) * Math.PI / 8;
      const length = 30 + Math.random() * 75;
      particles.push({ x: event.x, y: event.y, dx: Math.cos(angle) * length, dy: Math.sin(angle) * length,
        start: now, size: 1.4 + i % 4 * 0.42, color: i % 3 ? TIERS[event.tier].color : "#f7f9ff" });
    }
  }

  function tick(now) {
    if (lastFrame) bank += Math.min(0.06, (now - lastFrame) / 1000);
    lastFrame = now;
    while (bank >= P.DT && world.status === "playing") {
      P.step(world);
      bank -= P.DT;
    }
    const events = world.events.splice(0);
    for (const event of events) {
      if (event.type === "lost") {
        say("警戒线超时 · 本次航行结束");
        show("result");
        audioCue("lost");
      } else burst(event, now);
    }
  }

  function tool(toolName) {
    if (toolName === "remove" && targeting) {
      targeting = false;
      say("已取消消除");
      return;
    }
    if (!world.bodies.length) {
      say("先投放一颗天体");
      return;
    }
    if (!charges[toolName]) {
      if (rewarded[toolName]) say("本局已用完这个道具");
      else {
        show("reward");
        modal.tool = toolName;
      }
      return;
    }
    if (toolName === "remove") {
      targeting = true;
      say("点选要移除的天体 · 再按道具可取消", 3600);
      return;
    }
    targeting = false;
    if (P.shake(world)) {
      charges.shake--;
      if (!reduce.matches) shakeUntil = performance.now() + 235;
      audioCue("start");
      say("舱室轻摇了一下");
    }
  }

  function settleReward(request) {
    if (modal !== request || document.hidden) return;
    charges[request.tool]++;
    rewarded[request.tool] = true;
    show(null);
    say(`已补充一次「${names[request.tool]}」`);
    audioCue("start");
  }

  function reward() {
    const request = modal;
    if (request.waiting) return;
    request.waiting = true;
    request.timer = PocketArcade.rewardTimer(700, () => settleReward(request));
    request.timer.resume();
    invalidate();
  }

  function button(id, x, y, w, h, label, run, options = {}) {
    const { fill = "#182446", color = ink, stroke = "#536597", size = 15, radius = 13, minTouch = 0 } = options;
    const pressed = pointer?.button === id;
    A.box(ctx, x, y, w, h, radius, pressed ? "#375780" : fill, stroke);
    if (label) A.text(ctx, label, x + w / 2, y + h / 2, { color, size, align: "center", weight: 800 });
    const hw = Math.max(w, minTouch * W / cssWidth), hh = Math.max(h, minTouch * H / cssHeight);
    buttons.push({ id, x: x + (w - hw) / 2, y: y + (h - hh) / 2, w: hw, h: hh, run });
  }

  function centered(label, y, options) {
    A.text(ctx, label, W / 2, y, { ...options, align: "center" });
  }

  function glyph(d, x, y, color = mint, size = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    A.path(ctx, d, null, color, 1.8);
    ctx.restore();
  }

  function soundButton() {
    button("mute", 330, 34, 45, 43, "", mute, { radius: 12, minTouch: 44 });
    glyph("M1 8 H6 L13 3 V21 L6 16 H1 Z", 341, 43);
    glyph(profile.mute ? "M17 8 L23 16 M23 8 L17 16" : "M16 7 Q22 12 16 17 M19 4 Q28 12 19 20", 341, 43);
  }

  function heading() {
    A.text(ctx, "✦   POCKET ARCADE / 02", 24, 32, { family: mono, size: 11, color: lilac, weight: 800 });
    A.text(ctx, "星球合成", 23, 62, { size: 27, weight: 900 });
    button("atlas", 205, 34, 46, 43, "", () => show("atlas"), { radius: 12, minTouch: 44 });
    glyph("M1 4 Q8 2 12 6 Q16 2 23 4 V20 Q16 18 12 22 Q8 18 1 20 Z M12 6 V22", 215, 42);
    button("pause", 268, 34, 45, 43, "", () => show("pause"), { radius: 12, minTouch: 44 });
    A.box(ctx, 284, 46, 4, 19, 2, mint);
    A.box(ctx, 293, 46, 4, 19, 2, mint);
    soundButton();
  }

  function drawHome() {
    A.box(ctx, 24, 34, 133, 27, 13, "#242954", "#5a5389");
    A.text(ctx, "✦  POCKET ARCADE", 37, 48, { family: mono, size: 11, color: lilac });
    soundButton();
    A.ellipse(ctx, 195, 214, 104, 104, A.radial(ctx, 195, 213, 115,
      [[0, "#695cbf9c"], [0.72, "#5452a243"], [1, "#5452a200"]]));
    A.ellipse(ctx, 195, 207, 140, 48, null, "#ae9dfb67", 1, -0.32);
    A.ellipse(ctx, 195, 207, 119, 42, null, "#78bdfa65", 1, 0.4);
    A.ellipse(ctx, 195, 207, 92, 92, null, "#837fd453");
    A.planet(ctx, 7, 195, 207, 82, -0.1);
    A.planet(ctx, 4, 288, 255, 23, 0.3);
    A.planet(ctx, 1, 101, 147, 17, -0.2);
    A.cross(ctx, 304, 144, 8, mint);
    A.cross(ctx, 78, 237, 7, lilac);
    A.cross(ctx, 267, 109, 5, "#ffc99e");
    centered("O R B I T A L   L A B", 310, { family: mono, color: mint, size: 14 });
    centered("星球合成", 351, { size: 52, weight: 900 });
    button("start", 25, 389, 340, 65, "启动采集舱  ›", begin,
      { fill: "#93f2e5", color: "#122942", stroke: "#b7faff", size: 20, radius: 17 });
    button("atlas", 25, 469, 340, 51, `星球图鉴   ${profile.highest + 1} / ${TIERS.length}`, () => show("atlas"));
    A.box(ctx, 25, 548, 340, 109, 17, "#151c37", "#495687");
    A.text(ctx, "航行记录 / BEST", 42, 570, { size: 11, color: lilac });
    A.text(ctx, String(profile.best), 42, 609, { size: 30, family: mono, weight: 800 });
    A.path(ctx, "M167 567 V635", null, "#4a5382");
    A.text(ctx, "拖动瞄准 · 松手投放", 184, 587, { color: ink, size: 14, weight: 700 });
    A.text(ctx, "相同天体相撞就会合成", 184, 619, { color: quiet, size: 12 });
    button("lobby", 105, 705, 180, 43, "‹ 返回游戏大厅", lobby, { fill: null, stroke: null, color: quiet, size: 14 });
    centered("DEEP SPACE  /  MINI MISSION", 783, { color: quiet, size: 11, family: mono });
  }

  function drawEffects(now) {
    for (const pulse of effects) {
      const t = Math.min(1, (now - pulse.start) / 730);
      const color = TIERS[pulse.tier].color;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      if (!reduce.matches && t < 0.68) {
        const r = TIERS[pulse.tier].radius + t * 124;
        A.ellipse(ctx, pulse.x, pulse.y, r, r, null, color, 2.5 * (1 - t));
        A.ellipse(ctx, pulse.x, pulse.y, r * 0.77, r * 0.77, null, "#ffffff88", 1);
      }
      if (pulse.value) A.text(ctx, `+${pulse.value}${pulse.combo > 1 ? ` · ${pulse.combo} 连` : ""}`,
        Math.min(RIGHT - 42, Math.max(LEFT + 42, pulse.x)), Math.max(250, pulse.y - 27 - t * 35),
        { color, align: "center", weight: 900, size: 14 });
      ctx.restore();
    }
    for (const dot of particles) {
      const t = Math.min(1, (now - dot.start) / 505);
      ctx.globalAlpha = 1 - t;
      A.ellipse(ctx, dot.x + dot.dx * t, dot.y + dot.dy * t + t * t * 18,
        dot.size, dot.size, dot.color);
    }
    ctx.globalAlpha = 1;
  }

  function flight(now) {
    heading();
    A.box(ctx, 22, 101, 346, 73, 16, "#171e3bea", "#4c6392");
    A.text(ctx, "采集分", 38, 122, { color: quiet, size: 11 });
    A.text(ctx, String(world.score), 37, 149, { size: 26, family: mono, weight: 900 });
    A.text(ctx, "最高分", 153, 122, { color: quiet, size: 11 });
    A.text(ctx, String(profile.best), 152, 149, { size: 21, family: mono, weight: 800, color: mint });
    A.path(ctx, "M264 114 V161", null, "#485781");
    A.text(ctx, "下一颗", 282, 122, { color: quiet, size: 11 });
    A.planet(ctx, world.next, 335, 137, 16);
    A.text(ctx, TIERS[world.next].name, 282, 151, { size: 11 });

    A.box(ctx, 19, 187, 352, 491, 22, "#1d2b50", "#7e94d4");
    A.box(ctx, 26, 194, 338, 477, 17, "#111932", "#455d93");
    ctx.save();
    ctx.beginPath();
    ctx.rect(LEFT, ROOF, RIGHT - LEFT, FLOOR - ROOF);
    ctx.clip();
    const magnitude = !reduce.matches && !modal ? Math.max(0, (shakeUntil - now) / 240) * 4 : 0;
    if (magnitude) ctx.translate(Math.sin(now * 0.085) * magnitude, Math.cos(now * 0.071) * magnitude * 0.5);
    ctx.drawImage(bay, 39, 310, 312, 360);
    const danger = world.overflow > 0;
    ctx.save();
    ctx.setLineDash([5, 6]);
    A.path(ctx, `M${LEFT} ${WARNING} H${RIGHT}`, null, danger ? "#ff9b8e" : "#daaa958a", danger ? 2 : 1);
    ctx.restore();
    A.box(ctx, 36, WARNING - 23, 64, 19, 8, danger ? "#602843" : "#28324d");
    A.text(ctx, "警戒线", 48, WARNING - 13, { size: 11, color: danger ? "#ffd4b8" : amber });
    if (danger) {
      A.box(ctx, 118, WARNING - 17, 221, 5, 2.5, "#5b3b54");
      A.box(ctx, 118, WARNING - 17, Math.max(1, 221 * Math.min(1, world.overflow / LIMIT)), 5, 2.5, "#ff9b8e");
    }

    if (!pointer?.cancelDrop && !targeting && world.status === "playing") {
      const x = P.aimX(world.current, aim);
      const r = TIERS[world.current].radius;
      const ready = world.time >= world.readyAt;
      ctx.save();
      ctx.globalAlpha = ready ? 1 : 0.42;
      ctx.setLineDash([4, 7]);
      A.path(ctx, `M${x} ${LAUNCH + r + 3} V${FLOOR - 9}`, null, "#8de8f190", 1);
      ctx.setLineDash([]);
      A.ellipse(ctx, x, LAUNCH, r + 4, r + 4, null, "#89eeeea5");
      A.planet(ctx, world.current, x, LAUNCH);
      ctx.restore();
    }
    for (const body of world.bodies) {
      if (targeting) A.ellipse(ctx, body.x, body.y, body.r + 2, body.r + 2, null, mint, 1.4);
      A.planet(ctx, body.tier, body.x, body.y, body.r, body.angle);
    }
    drawEffects(now);
    ctx.restore();
    A.path(ctx, "M30 242 V652 Q30 668 46 668 H344 Q360 668 360 652 V242", null, "#9ebdf2", 1.4);
    A.path(ctx, "M20 238 h7 M20 315 h7 M20 392 h7 M20 469 h7 M20 546 h7 M20 623 h7 M363 238 h7 M363 315 h7 M363 392 h7 M363 469 h7 M363 546 h7 M363 623 h7", null, "#7d91c4");

    for (const [i, id] of ["remove", "shake"].entries()) {
      const x = 22 + i * 176;
      const selected = id === "remove" && targeting;
      button(id, x, 693, 170, 62, "", () => tool(id), { fill: selected ? "#235568" : "#182446",
        stroke: selected ? mint : "#536597" });
      glyph(id === "remove" ? "M12 0 V7 M12 17 V24 M0 12 H7 M17 12 H24 M7 12 a5 5 0 1 1 10 0 a5 5 0 1 1 -10 0"
        : "M1 7 L5 3 L10 10 L15 3 L20 10 L24 6 M1 16 L5 12 L10 19 L15 12 L20 19 L24 15", x + 13, 711);
      A.text(ctx, selected ? "取消选择" : names[id], x + 49, 714, { weight: 800 });
      A.text(ctx, charges[id] ? "剩 1 次" : rewarded[id] ? "本局已用完" : "模拟广告 +1", x + 49, 736,
        { color: charges[id] ? quiet : lilac, size: 11 });
    }
    const hint = pointer?.cancelDrop ? "松手取消" : now < noticeUntil ? notice : world.drops < 2 ? "瞄准再松手 · 先合成两颗陨石"
      : danger ? "超出警戒线过久将结束" : "同种天体相撞即合成";
    centered(hint, 783, { size: pointer?.cancelDrop ? 16 : 12, color: danger || pointer?.cancelDrop ? amber : quiet });
  }

  function dialogBase(y, h) {
    buttons = [];
    ctx.fillStyle = "#060a1ad9";
    ctx.fillRect(0, 0, W, H);
    A.box(ctx, 24, y, 342, h, 24, "#171f41", "#8394da", 1.5);
    A.box(ctx, 33, y + 9, 324, h - 18, 17, null, "#414f88");
  }

  function action(id, y, label, run, prime = false) {
    button(id, 51, y, 288, 46, label, run, { minTouch: 44,
      ...(prime ? { fill: "#93f2e5", stroke: null, color: "#122942" } : {}) });
  }

  function atlas() {
    dialogBase(116, 586);
    centered("已解锁星球图鉴", 157, { size: 26, weight: 900 });
    centered(`${profile.highest + 1} / ${TIERS.length}   ·   合成后自动解锁`, 192, { size: 12, color: quiet });
    TIERS.forEach((tier, index) => {
      const opened = index <= profile.highest;
      const x = 44 + index % 3 * 102;
      const y = 219 + Math.floor(index / 3) * 98;
      A.box(ctx, x, y, 96, 89, 12, opened ? "#202b51" : "#10172e", "#424f7e");
      if (opened) A.planet(ctx, index, x + 48, y + 34, 22);
      else {
        A.ellipse(ctx, x + 48, y + 34, 19, 19, "#222b4a", "#474f77");
        glyph("M5 11 V8 a4 4 0 0 1 8 0 v3 M3 11 H15 V20 H3 Z", x + 39, y + 22, quiet);
      }
      A.text(ctx, opened ? tier.name : `#${String(index + 1).padStart(2, "0")} 未解锁`, x + 48, y + 70,
        { align: "center", size: 11, color: opened ? ink : quiet });
    });
    action("close", 634, "返回", () => show(null), true);
  }

  function overlay() {
    if (modal.type === "atlas") { atlas(); return; }
    dialogBase(218, 407);
    if (modal.type === "pause") {
      A.planet(ctx, 5, 195, 271, 26);
      centered("采集舱暂停", 318, { size: 27, weight: 900 });
      action("resume", 356, "继续飞行", () => show(null), true);
      action("restart", 418, "重新开局", restart);
      action("home", 473, "返回任务主页", home);
      action("lobby", 528, "返回游戏大厅", lobby);
    } else if (modal.type === "reward") {
      A.planet(ctx, 8, 195, 265, 25);
      centered("接收补给", 321, { size: 28, weight: 900 });
      centered(`领取一次「${names[modal.tool]}」`, 365, { color: lilac });
      centered("仅模拟广告，不联网。", 396, { color: quiet, size: 12 });
      action("reward-confirm", 443, modal.waiting ? "正在模拟…" : "观看模拟广告", reward, true);
      action("close", 520, "不用了", () => show(null));
    } else if (modal.type === "share") {
      centered("分享成绩", 281, { size: 29, weight: 900 });
      centered(`我在《星球合成》获得 ${world.score} 分！`, 344, { size: 15, color: mint });
      centered("这是分享占位，不会发布或联网。", 391, { size: 13, color: quiet });
      action("share-preview", 444, modal.done ? "模拟分享完成" : "模拟分享", () => {
        modal.done = true;
        say("已在本机模拟分享，未发布");
      }, true);
      action("close", 516, "返回结算", () => show("result"));
    } else {
      A.planet(ctx, world.highest, 195, 267, 27);
      centered("本次航行结束", 319, { size: 27, weight: 900 });
      centered(`采集分 ${world.score}  /  最高分 ${profile.best}`, 357, { color: mint, size: 15 });
      centered("舱内天体越过警戒线太久", 387, { color: quiet, size: 12 });
      action("restart", 423, "再次出航", restart, true);
      action("share", 482, "分享成绩", () => show("share"));
      action("home", 541, "返回任务主页", home);
    }
  }

  function render(now) {
    frame = null;
    const active = scene === "flight" && !modal && !document.hidden;
    if (active && !targeting) tick(now);
    else clearClock();
    effects = effects.filter((effect) => now - effect.start < 730);
    particles = particles.filter((dot) => now - dot.start < 505);
    buttons = [];
    ctx.drawImage(space, 0, 0, W, H);
    if (scene === "home") drawHome();
    else flight(now);
    if (modal) overlay();
    const screen = modal?.type ?? scene;
    if (canvas.dataset.screen !== screen) {
      canvas.dataset.screen = screen;
      canvas.dataset.gameState = scene === "home" && !modal ? "ready" : active && !modal ? "playing" : "menu";
    }
    if (active && !modal) invalidate();
  }

  function fit() {
    const box = canvas.getBoundingClientRect();
    cssWidth = box.width || W;
    cssHeight = box.height || H;
    const dpr = Math.min(3, devicePixelRatio || 1);
    const w = Math.max(1, Math.round(box.width * dpr));
    const h = Math.max(1, Math.round(box.height * dpr));
    if (!space || canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      ctx.setTransform(w / W, 0, 0, h / H, 0, 0);
      space = A.space(Math.max(1, w / W));
      bay = A.bay(Math.max(1, w / W));
    }
    invalidate();
  }

  function point(event) {
    const bounds = canvas.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) * W / bounds.width,
      y: (event.clientY - bounds.top) * H / bounds.height };
  }

  function atButton(p) {
    return PocketArcade.targetAt(canvas, W, H, buttons, p.x, p.y);
  }

  function arena(p) {
    return scene === "flight" && !modal && p.x >= 19 && p.x <= 371 && p.y >= 182 && p.y <= 678;
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    const p = point(event);
    const button = atButton(p);
    if (!button && (!arena(p) || performance.now() < dropAfter)) return;
    pointer = { id: event.pointerId, button: button?.id };
    if (!button && !targeting) aim = p.x;
    canvas.setPointerCapture(event.pointerId);
    invalidate();
  });

  canvas.addEventListener("pointermove", (event) => {
    const p = point(event);
    if (event.pointerType === "mouse") canvas.style.cursor = atButton(p) ? "pointer" : arena(p) ? "crosshair" : "default";
    if (pointer?.id === event.pointerId && !pointer.button && !targeting) {
      const cancelDrop = !arena(p) || Boolean(atButton(p));
      if (cancelDrop && !pointer.cancelDrop) announcement.textContent = "松手取消";
      pointer.cancelDrop = cancelDrop;
      if (!cancelDrop) aim = p.x;
    }
  });

  canvas.addEventListener("pointerup", (event) => {
    if (event.pointerId !== pointer?.id) return;
    const held = pointer;
    const p = point(event);
    pointer = null;
    if (held.button) {
      const current = atButton(p);
      if (current?.id === held.button) PocketArcade.activate(canvas, current, event);
    } else if (scene === "flight" && !modal) {
      if (targeting) {
        const body = world.bodies.findLast((b) => Math.hypot(p.x - b.x, p.y - b.y) <= b.r + 4);
        if (body && P.removeBody(world, body.id)) {
          charges.remove--;
          targeting = false;
          clearClock();
          say(`已移除${TIERS[body.tier].name}`);
        } else say("请点选舱中的天体");
      } else if (!arena(p) || atButton(p)) {
        say("已取消投放");
      } else {
        aim = p.x;
        const drop = P.drop(world, aim);
        if (drop === "dropped") {
          audioCue("drop");
          say(`已投放 · 下一手 ${TIERS[world.current].name}`, 1050);
        } else if (drop === "blocked") say("投放口被挡住了，试试另一边");
        else say("投放器充能中");
      }
    }
    invalidate();
  });

  function cancel(event) {
    if (pointer?.id === event.pointerId) pointer = null;
    invalidate();
  }

  canvas.addEventListener("pointercancel", cancel);
  canvas.addEventListener("lostpointercapture", cancel);
  PocketArcade.onBackground(() => {
    if (scene !== "flight" || world.status !== "playing") return;
    if (!modal) show("pause");
    else {
      modal.timer?.pause();
      pointer = null;
      clearClock();
      invalidate();
    }
  });
  function foreground() {
    if (document.hidden || scene !== "flight" || world.status !== "playing") return;
    modal?.timer?.resume();
    invalidate();
  }
  document.addEventListener("visibilitychange", foreground);
  window.addEventListener("focus", foreground);
  window.addEventListener("pageshow", foreground);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && scene === "flight" && (!modal || modal.type === "pause")) {
      show(modal ? null : "pause");
    }
  });
  new ResizeObserver(fit).observe(canvas);
  window.addEventListener("resize", fit);
  fit();
});
