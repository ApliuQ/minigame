PocketArcade.ready.then(function () {
  "use strict";
  const S = globalThis.ScrewSim, A = globalThis.ScrewArt;
  const { W, H, TOP, BOTTOM, COLORS, TOOLS } = S;
  const { ink, muted, paper, brass, cream, primary, teal, mono } = A;
  const canvas = document.querySelector("canvas"), ctx = canvas.getContext("2d", { alpha: false });
  PocketArcade.guardRestarts(canvas);
  const sr = document.querySelector("#announcement");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const key = "pocket-arcade:screw-jam:v1";
  const names = { hole: "加一孔", hammer: "拆板锤", clear: "清暂存" };
  const preview = S.generate(4).boards;
  const lobby = () => { location.href = "../../index.html"; };
  function normalize(saved) {
    const best = {};
    for (let n = 1; n <= S.LEVELS; n++) {
      const stars = saved.best && typeof saved.best === "object" && !Array.isArray(saved.best)
        && Object.hasOwn(saved.best,n) && saved.best[n];
      if (![1, 2, 3].includes(stars)) break;
      best[n] = stars;
    }
    return { best, mute: saved.mute === true };
  }
  let profile = PocketArcade.readSave(key,normalize);
  const save = PocketArcade.saveStore(key,normalize,(latest) => { profile=latest; PocketArcade.mute(audio,profile.mute); paint(); });
  const unlocked = () => Math.min(S.LEVELS, 1 + Object.keys(profile.best).length);

  let screen = "home", modal = null, selected = unlocked(), run, motion, blocked, audio, down, ads, backdrop;
  let raf = null, buttons = [], hammer = false, note = "", until = 0, confetti, speed = 1;
  let boardLayers, pegboard;
  const queuedPoints = [];
  function paint() { if (raf === null) raf = requestAnimationFrame(render); }
  function say(value, duration = 1800) {
    note = value; sr.textContent = value; until = performance.now() + duration;
    paint();
  }
  function show(value) {
    modal = value; down = null;
    if (value !== "pause" && value !== null) queuedPoints.length = 0;
    paint();
  }
  function home() {
    if (modal === "won") selected = unlocked();
    screen = "home"; motion = confetti = null; hammer = false; until = 0; queuedPoints.length = 0; show(null);
  }
  function start(level = selected) {
    boardLayers = null;
    selected = level;
    run = S.create(S.generate(level)); screen = "workshop";
    motion = blocked = confetti = null; hammer = false; speed = 1; until = 0; queuedPoints.length = 0; show(null);
    chime("begin");
  }
  function chime(name) {
    if (profile.mute) return;
    try {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio) return;
      audio ??= new Audio();
      void PocketArcade.resumeAudio(audio).catch(()=>{});
      const notes = { begin: [420, 635], turn: [960, 748, 1150], blocked: [185], wood: [191, 130],
        acrylic: [430, 340], box: [540, 820], won: [523, 659, 784, 1046], tap: [470] }[name];
      notes.forEach((frequency, i) => {
        const t = audio.currentTime + i * 0.055, osc = audio.createOscillator(), gain = audio.createGain();
        osc.type = name === "turn" ? "triangle" : "sine";
        const end = t + (name === "turn" ? 0.05 : 0.11);
        osc.frequency.setValueAtTime(frequency, t);
        osc.frequency.exponentialRampToValueAtTime(frequency * (name === "turn" ? 0.82 : 0.94), end);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.exponentialRampToValueAtTime(name === "turn" ? 0.05 : 0.08, t + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.001, end);
        osc.connect(gain).connect(PocketArcade.output(audio));
        osc.onended = () => { osc.disconnect(); gain.disconnect(); };
        osc.start(t); osc.stop(end);
      });
    } catch {}
  }
  const inRect = (p, r) => p.x >= r.x && p.y >= r.y && p.x < r.x + r.w && p.y < r.y + r.h;
  const mid = (s, y, style) => A.text(ctx, s, 195, y, { ...style, align: "center" });
  const scale = () => (reduce.matches ? 0.38 : 1) / speed;
  function toggleSpeed() {
    speed = speed === 1 ? 2 : 1;
    if (motion) {
      const now = performance.now(), next = scale();
      motion.at = now - (now - motion.at) * next / motion.speed;
      motion.speed = next;
    }
    say(`拆卸动画 ${speed} 倍速`);
  }

  function button(id, x, y, w, h, label, fn, { color = ink, fill = paper, stroke = "#c39d79", size = 15, radius = 12, depth = false } = {}) {
    if (depth) A.box(ctx, x, y + 4, w, h, radius, "#6f372b");
    const push = down?.id === id ? 2 : 0;
    A.box(ctx, x, y + push, w, h, radius, fill, stroke);
    if (label) A.text(ctx, label, x + w / 2, y + h / 2 + push, { size, color, align: "center", weight: 850 });
    if (fn) buttons.push({ id, x, y, w, h, fn });
  }
  function primaryButton(id, y, label, fn) {
    button(id, 53, y, 284, 49, label, fn, { fill: primary, stroke: "#833b2e", color: paper, depth: true, size: 17 });
  }
  function smallButton(id, y, label, fn) { button(id, 53, y, 284, 40, label, fn, { size: 14 }); }
  function soundButton(y, x = 321) {
    button("sound", x, y, 45, 41, "", () => {
      save((latest) => { latest.mute = !latest.mute; }); chime("tap");
      say(profile.mute ? "音效已关闭" : "音效已开启");
    });
    A.glyph(ctx, profile.mute ? "muted" : "sound", x + 21, y + 21, 1, primary);
  }
  function prizeStars(amount, x, y, step, size) {
    for (let i = 0; i < 3; i++) A.glyph(ctx, "star", x + i * step, y, size,
      i < amount ? "#9d552a" : "#b49975", i < amount ? "#fbc767" : "#dcc7a1");
  }
  function drawHome(now) {
    A.box(ctx, 25, 31, 148, 26, 13, "#eed3ad", "#bd9270");
    A.text(ctx, "✦ POCKET ARCADE / 04", 35, 44, { size: 10, face: mono, color: primary });
    soundButton(24);
    A.box(ctx, 30, 102, 330, 231, 29, "#edcfa3", "#b88d65", 1.5);
    A.box(ctx, 42, 114, 306, 206, 22, "#fae4bb", "#ddbb8f");
    for (let y = 130; y < 307; y += 18) for (let x = 59; x < 341; x += 18) A.circle(ctx, x, y, 1.35, "#b790665b");
    for (const [i, x, y, angle] of [[0, 173, 184, 0.49], [1, 226, 212, -0.48], [2, 173, 245, 0.16]]) {
      A.panel(ctx, preview[i], { x, y, angle }, 7);
    }
    A.box(ctx, 126, 293, 138, 23, 11, teal);
    mid("COLOR BOLT WORKSHOP", 305, { size: 10, color: paper, face: mono });
    mid("拧螺丝大作战", 383, { size: 43, weight: 950 });
    mid("彩钉工坊 · 看准再拧", 426, { size: 15, color: muted });
    button("start", 28, 465, 334, 56, selected === 1 ? "开工 · 第一单  ›" : `继续 · 工单 ${selected}  ›`, () => start(),
      { fill: primary, color: paper, stroke: "#843b2d", size: 20, depth: true, radius: 16 });
    button("levels", 28, 545, 334, 52, "选择工单", () => show("levels"), { size: 16 });
    A.box(ctx, 28, 621, 334, 53, 12, "#eee0bf", "#dcbf94");
    A.text(ctx, "已完成工单", 48, 647, { size: 13, color: muted });
    A.text(ctx, `${Object.keys(profile.best).length} / 30`, 338, 647, { color: teal, size: 17, align: "right", face: mono });
    button("lobby", 110, 714, 170, 39, "‹ 返回游戏大厅", lobby, { fill: null, stroke: null, color: muted });
    mid(now < until ? note : "WORKSHOP NOTES   /   SORT IN THREES", 791, { size: 10, color: muted, face: now < until ? undefined : mono });
  }

  function drawRack(elapsed) {
    const active = motion?.kind === "turn" && elapsed < 0.44;
    const { index, filled, tray, reserve } = active ? motion.rack : run.rack, queue = run.level.queue;
    if (index < queue.length) A.crate(ctx, 23, 99, queue[index], filled);
    else {
      A.box(ctx, 23, 99, 182, 64, 13, "#d9d9b5", "#a0a685");
      A.text(ctx, "✓  全部装盒", 45, 131, { color: teal });
    }
    if (queue[index + 1] !== undefined) {
      A.text(ctx, "下一盒", 225, 110, { size: 10, color: muted });
      A.crate(ctx, 225, 117, queue[index + 1], 0, true);
    }
    const remaining = run.level.boards.length - index;
    A.text(ctx, `余 ${remaining} 盒`, 365, 132, { size: 11, align: "right", color: muted });
    A.text(ctx, "暂 存", 27, 188, { size: 12, color: muted });
    for (let i = 0; i < run.capacity; i++) {
      const x = 92 + i * 39;
      A.circle(ctx, x, 187, 13, "#c9ac87", "#aa8765");
      A.circle(ctx, x, 186, 9.6, "#85695c9e");
      if (i < tray.length) A.screw(ctx, x, 186, tray[i], 8);
    }
    if (reserve.length) A.text(ctx, `袋 ${reserve.length}`, 366, 187, { size: 11, color: teal, align: "right" });
    if (motion?.packed.length && elapsed >= 0.44) {
      for (const [i, id] of motion.packed.entries()) {
        const t = Math.max(0, (elapsed - 0.44) * 3.4 - i * 0.14);
        if (t >= 1) continue;
        ctx.save(); ctx.globalAlpha = 1 - t;
        ctx.translate(23 + t * 342, 99 - t * 81); ctx.rotate(t * 0.3);
        A.crate(ctx, 0, 0, id, 3); ctx.restore();
      }
    }
  }

  function layer(w, h, draw) {
    const image = document.createElement("canvas");
    image.width = Math.ceil(w * canvas.width / W);
    image.height = Math.ceil(h * canvas.height / H);
    const pen = image.getContext("2d");
    pen.scale(image.width / w, image.height / h);
    draw(pen);
    return image;
  }

  function staticPanel(index, board, pose, mask) {
    boardLayers ??= [];
    let cached = boardLayers[index];
    if (cached?.mask !== mask) {
      const half = Math.ceil(Math.hypot(board.w, board.h) / 2) + 8;
      const size = half * 2;
      const image = layer(size, size, (pen) => {
        A.panel(pen, board, { x: half, y: half, angle: pose.angle }, mask);
      });
      cached = boardLayers[index] = { mask, half, size, image };
    }
    ctx.drawImage(cached.image, pose.x - cached.half, pose.y - cached.half, cached.size, cached.size);
  }

  function drawWorkshop(now) {
    A.text(ctx, "彩 钉 工 坊   /   WORK ORDER", 24, 31, { size: 10, color: primary });
    A.text(ctx, `工单 ${String(selected).padStart(2, "0")}`, 24, 66, { size: 29, weight: 900 });
    A.text(ctx, `${run.remaining} 颗待拆`, 190, 66, { size: 12, color: muted, align: "center" });
    button("pause", 265, 36, 44, 41, "", pause, { radius: 12 });
    A.glyph(ctx, "pause", 287, 56, 1, primary);
    soundButton(36);
    button("speed", 215, 36, 43, 41, `${speed}×`, toggleSpeed, { size: 15 });
    const elapsed = motion ? Math.max(0, ((motion.paused ?? now) - motion.at) / 1000 / motion.speed) : Infinity;
    drawRack(elapsed);
    pegboard ??= layer(358, BOTTOM - TOP + 4, (pen) => {
      pen.translate(-16, 2 - TOP);
      A.box(pen, 18, TOP, 354, BOTTOM - TOP, 19, "#dabb92", "#a57a59", 1.7);
      A.box(pen, 26, TOP + 8, 338, BOTTOM - TOP - 16, 14, "#ecd0a7", "#cca177");
      pen.beginPath(); pen.roundRect(26, TOP + 8, 338, BOTTOM - TOP - 16, 14); pen.clip();
      for (let y = TOP + 21; y < BOTTOM - 9; y += 18) for (let x = 38; x < 355; x += 18) {
        A.circle(pen, x, y, 1.6, "#ae825969");
      }
    });
    ctx.drawImage(pegboard, 16, TOP - 2, 358, BOTTOM - TOP + 4);
    ctx.save();
    ctx.beginPath(); ctx.roundRect(26, TOP + 8, 338, BOTTOM - TOP - 16, 14); ctx.clip();
    const { boards } = run.level;
    for (const [i, board] of boards.entries()) {
      const m = run.masks[i], anim = motion?.b === i ? motion : null;
      const shaking = blocked?.b === i && now < blocked.until;
      if (anim && anim.kind === "turn" && elapsed < 0.24 && !anim.loose) {
        A.panel(ctx, board, anim.before, anim.oldMask, anim.i);
      } else if ((!m || run.broken[i]) && anim && (anim.kind === "hammer" || !anim.loose)) {
        const t = Math.max(0, elapsed - (anim.kind === "turn" ? 0.24 : 0));
        A.panel(ctx, board, S.falling(anim.before, t, i % 2 ? -1 : 1), 0);
      } else if (m && !run.broken[i]) {
        let pose = anim?.hinge ? S.hinged(board, m, elapsed - 0.24) : S.poseOf(board, m);
        if (shaking && !reduce.matches) pose = { ...pose, x: pose.x + Math.sin(now * 0.085) * 1.7 };
        if (anim?.hinge || shaking) A.panel(ctx, board, pose, m);
        else staticPanel(i, board, pose, m);
      }
      if (m && run.broken[i]) {
        for (let j = 0; j < 3; j++) if (m & (1 << j)) {
          const p = S.pinPoint(board, j);
          A.screw(ctx, p.x, p.y, board.colors[j], 11);
        }
      }
      if (anim?.kind === "turn" && elapsed < 0.24) {
        const t = elapsed / 0.24;
        A.screw(ctx, anim.point.x, anim.point.y, anim.color, 11, t * 9, t * 14);
      }
    }
    ctx.restore();
    if (motion?.kind === "turn" && elapsed >= 0.24 && elapsed < 0.44) {
      const t = (elapsed - 0.24) / 0.21, src = motion.point, dst = motion.dest;
      A.screw(ctx, src.x + (dst.x - src.x) * t, src.y - 14 + (dst.y - src.y + 14) * t - Math.sin(t * Math.PI) * 31,
        motion.color, 10, 9 + t * 3);
    }
    if (hammer) {
      A.box(ctx, 54, TOP + 14, 282, 29, 13, "#a34735e8");
      mid("锤子已举起 · 点一块板", TOP + 29, { color: paper, size: 12 });
    } else if (selected === 1 && run.remaining === 3) {
      A.box(ctx, 52, TOP + 16, 286, 37, 14, "#ffefd0", "#bd9472");
      mid("点螺丝，收齐三个同色彩钉", TOP + 35, { color: muted, size: 13 });
    }
    TOOLS.forEach((id, i) => {
      const x = 23 + i * 116, count = run.stock[id];
      button(id, x, 659, 112, 62, "", () => tool(id), { fill: id === "hammer" && hammer ? "#f5c98c" : paper });
      A.glyph(ctx, id, x + 23, 689, 0.9, primary);
      A.text(ctx, names[id], x + 42, 680, { size: 13 });
      A.text(ctx, count ? `余 ${count} 次` : run.ads[id] ? "已用完" : "模拟补给", x + 42, 701, { size: 10, color: teal });
    });
    A.line(ctx, "M25 745 H365", "#d1ae87");
    mid(now < until ? note : "先找当前盒的颜色 · 别塞满暂存架", 769, { size: 12, color: muted });
    mid("SORT.  UNSCREW.  REPEAT.", 798, { size: 10, color: primary, face: mono });
  }

  function use(id, board) {
    if (!S.use(run, id, board)) { say(id === "clear" ? "暂存架是空的" : "此时不能使用"); return false; }
    if (modal === "lost" && run.status === "playing") show(null);
    say(id === "hole" ? "已多出一个暂存孔" : id === "clear" ? "彩钉已移入回收袋" : "板已拆掉 · 彩钉留在台面");
    chime(id === "hammer" ? "wood" : "tap");
    return true;
  }
  function tool(id) {
    if (motion) { say("正在拆卸 · 请稍候再用道具"); return; }
    if (!run.stock[id]) {
      if (run.ads[id]) { say("此道具补给已用完"); return; }
      ads = { id, returnTo: modal };
      show("ad"); return;
    }
    if (id === "hammer") {
      hammer = !hammer;
      say(hammer ? "点一块板来拆除，原螺丝仍留在台面" : "已放下拆板锤");
    } else use(id);
  }
  function pause() {
    if (motion) motion.paused = performance.now();
    show("pause");
  }
  function resume() {
    if (motion?.paused !== undefined) {
      motion.at += performance.now() - motion.paused;
      delete motion.paused;
    }
    show(null);
  }
  const onBoard = (p) => inRect(p, { x: 26, y: TOP + 8, w: 338, h: BOTTOM - TOP - 16 });
  function playPoint(p, queued = false) {
    if (!onBoard(p)) return;
    const { boards, queue } = run.level;
    if (hammer) {
      for (let b = boards.length - 1; b >= 0; b--) {
        if (!run.masks[b] || run.broken[b]) continue;
        const before = S.poseOf(boards[b], run.masks[b]);
        if (!S.covers(boards[b], before, p.x, p.y)) continue;
        if (use("hammer", b)) {
          hammer = false;
          motion = { kind: "hammer", b, before, at: performance.now(), speed: scale(), length: 0.70, packed: [] };
        }
        return;
      }
      return;
    }
    let covered = null, target;
    const sx = canvas.clientWidth / W, sy = canvas.clientHeight / H;
    for (let b = boards.length - 1; b >= 0; b--) {
      for (let i = 0; i < 3; i++) {
        if (!(run.masks[b] & (1 << i))) continue;
        const pos = S.pinPoint(boards[b], i), dx = p.x - pos.x, dy = p.y - pos.y;
        const dist = Math.hypot(dx * sx, dy * sy);
        if (dist > 22) continue;
        if (S.exposed(run.level, run.masks, run.broken, b, i)) {
          if (!target || dist < target.dist) target = { b, i, dist };
        } else covered ??= b;
      }
    }
    if (!target) {
      if (covered !== null) {
        blocked = { b: covered, until: performance.now() + 220 };
        say("这颗被上层板挡住了"); chime("blocked");
      } else if (queued) say("排队位置已没有可拆螺丝");
      return;
    }
    const { b, i } = target, oldMask = run.masks[b];
    const rack = { ...run.rack, tray: [...run.rack.tray], reserve: [...run.rack.reserve] };
    const result = S.remove(run, b, i);
    const hinge = result.mask > 0 && (result.mask & (result.mask - 1)) === 0 && !result.loose;
    const dest = queue[rack.index] === result.color ? { x: 63 + rack.filled * 50, y: 141 } : { x: 92 + rack.tray.length * 39, y: 186 };
    const length = Math.max(result.packed.length ? 0.75 + (result.packed.length - 1) * 0.045 : 0.45,
      hinge ? 0.75 : !result.mask && !result.loose ? 0.86 : 0.45);
    motion = { ...result, kind: "turn", oldMask, rack, dest, hinge, at: performance.now(), speed: scale(), length };
    chime("turn"); paint();
  }

  function complete(now) {
    if (run.status === "won") {
      save((latest) => { latest.best[selected] = Math.max(latest.best[selected] || 0, S.stars(run)); });
      show("won"); chime("won");
      sr.textContent = `工单完成，获得 ${S.stars(run)} 颗星`;
      if (!reduce.matches) confetti = Array.from({ length: 53 }, (_, i) => ({
        at: now, x: 49 + (i * 73) % 292, y: 251 + i % 22, vx: ((i * 19) % 181) - 90,
        vy: -150 - ((i * 29) % 160), angle: i % 7, color: COLORS[i % COLORS.length].fill,
      }));
    } else if (run.status === "lost") { show("lost"); sr.textContent = "暂存满了，使用道具或重新开始"; }
  }
  function advance(now) {
    if (!motion || modal) return;
    const t = (now - motion.at) / 1000 / motion.speed;
    if (motion.kind === "turn" && t >= 0.44 && !motion.boxSound && motion.packed.length) {
      motion.boxSound = true; chime("box");
    }
    if (motion.kind === "turn" && t >= 0.63 && !motion.fallSound && !motion.mask && !motion.loose) {
      motion.fallSound = true; chime(run.level.boards[motion.b].material);
    }
    if (t >= motion.length) {
      motion = null; complete(now);
      while (!modal && !motion && queuedPoints.length) playPoint(queuedPoints.shift(), true);
    }
  }

  function panel(y, h) {
    buttons = [];
    ctx.fillStyle = "#392820a7"; ctx.fillRect(0, 0, W, H);
    A.box(ctx, 22, y, 346, h, 23, cream, "#ab7d59", 1.7);
    A.box(ctx, 31, y + 9, 328, h - 18, 17, null, "#d7ae83");
  }
  function drawModal(now) {
    if (modal === "levels") {
      panel(145, 534);
      mid("工坊工单", 183, { size: 27, weight: 900 });
      mid("完成当前工单，解锁下一单", 214, { size: 12, color: muted });
      for (let i = 0; i < 30; i++) {
        const n = i + 1, x = 43 + (i % 5) * 62, y = 239 + Math.floor(i / 5) * 59;
        const available = n <= unlocked();
        button(`level-${n}`, x, y, 55, 51, "", available ? () => { selected = n; start(); } : null,
          { fill: available ? paper : "#e2d0ad", stroke: "#c5a583", radius: 8 });
        A.text(ctx, String(n).padStart(2, "0"), x + 27, y + 17, { align: "center", color: available ? ink : muted, size: 15, face: mono });
        if (available) prizeStars(profile.best[n] || 0, x + 15, y + 36, 12, 0.36);
        else A.text(ctx, "未开", x + 27, y + 36, { align: "center", color: muted, size: 9 });
      }
      smallButton("home", 606, "返回工坊", home);
      return;
    }
    if (modal === "ad") {
      panel(224, 342);
      mid("工坊补给", 279, { size: 27, weight: 900 });
      mid(`${names[ads.id]} · 可补充一次`, 327, { size: 16, color: teal });
      mid("仅模拟回调，不加载广告或联网", 361, { size: 12, color: muted });
      primaryButton("mock-ad", 399, "模拟播放并领取", () => {
        if (S.refill(run, ads.id)) { show(ads.returnTo); say("已收到一份道具"); chime("tap"); }
      });
      smallButton("ad-cancel", 470, "不领取", () => show(ads.returnTo));
      return;
    }
    panel(188, 432);
    if (modal === "pause") {
      mid("工坊休息中", 254, { size: 29, weight: 900 });
      primaryButton("resume", 306, "继续拧螺丝", resume);
      smallButton("retry", 373, "重新拧一遍", () => start());
      smallButton("home", 425, "返回工坊", home);
      smallButton("lobby", 477, "返回游戏大厅", lobby);
    } else if (modal === "won") {
      mid("工单完成！", 256, { size: 34, weight: 900 });
      prizeStars(S.stars(run), 139, 324, 56, 1.65);
      mid(run.used ? `使用 ${run.used} 次道具 · 最佳 ${profile.best[selected]} 星` : "不用道具，就拆得干干净净", 376, { size: 13, color: teal });
      primaryButton("next", 416, selected === S.LEVELS ? "全部完工 · 回工坊" : "领取下一工单", selected === S.LEVELS ? home : () => start(selected + 1));
      smallButton("retry", 481, "再拧一遍", () => start());
      smallButton("home", 533, "返回工坊", home);
    } else {
      mid("暂存架满了", 253, { size: 30, weight: 900 });
      mid("加一孔或清暂存，可以接着拧", 306, { size: 13, color: muted });
      button("rescue-hole", 53, 345, 138, 43, run.stock.hole ? "加一孔" : "补给加孔", () => tool("hole"));
      button("rescue-clear", 199, 345, 138, 43, run.stock.clear ? "清暂存" : "补给清空", () => tool("clear"));
      primaryButton("retry", 422, "重新拧一遍", () => start());
      smallButton("home", 486, "返回工坊", home);
    }
    if (now < until && modal !== "won") mid(note, 583, { color: muted, size: 11 });
  }
  function ribbons(now) {
    for (const r of confetti) {
      const t = (now - r.at) / 1000;
      const x = r.x + r.vx * t, y = r.y + r.vy * t + 310 * t * t;
      ctx.save(); ctx.translate(x, y); ctx.rotate(r.angle + t * 5); ctx.globalAlpha = Math.min(1, 2.1 - t);
      ctx.fillStyle = r.color; ctx.fillRect(-2, -4, 5, 9); ctx.restore();
    }
    if (now - confetti[0].at >= 1930) confetti = null;
  }
  function render(now) {
    raf = null; advance(now); buttons = [];
    ctx.fillStyle = backdrop; ctx.fillRect(0, 0, W, H);
    if (screen === "home") drawHome(now); else drawWorkshop(now);
    if (modal) drawModal(now);
    if (confetti) ribbons(now);
    canvas.dataset.screen = modal ?? screen;
    canvas.dataset.gameState = modal ? "menu" : screen === "home" ? "ready" : "playing";
    if ((motion && !modal) || confetti || now < until) paint();
  }
  function fit() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (!backdrop || w !== canvas.width || h !== canvas.height) {
      canvas.width = w; canvas.height = h;
      boardLayers = pegboard = null;
      ctx.setTransform(w / W, 0, 0, h / H, 0, 0);
      backdrop = ctx.createLinearGradient(0, 0, W, H);
      backdrop.addColorStop(0, "#faf0d8"); backdrop.addColorStop(1, "#e7c197");
    }
    paint();
  }
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }
  const at = (p) => PocketArcade.targetAt(canvas, W, H, buttons, p.x, p.y);
  canvas.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    const p = point(e);
    down = { pointer: e.pointerId, id: at(p)?.id, ...p };
    canvas.setPointerCapture(e.pointerId); paint();
  });
  canvas.addEventListener("pointerup", (e) => {
    if (down?.pointer !== e.pointerId) return;
    const p = point(e), b = at(p), held = down;
    down = null;
    if (Math.hypot(p.x - held.x, p.y - held.y) < 15) {
      if (b && b.id === held.id) PocketArcade.activate(canvas, b, e);
      else if (!b && !held.id && screen === "workshop" && !modal && onBoard(p)) {
        if (!motion) playPoint(p);
        else if (queuedPoints.length < 4) {
          queuedPoints.push(p);
          say("已排队 · 动画结束后拆卸");
        } else say("排队已满 · 请稍候");
      }
    }
    paint();
  });
  function cancel(e) { if (down?.pointer === e.pointerId) { down = null; paint(); } }
  canvas.addEventListener("pointercancel", cancel);
  canvas.addEventListener("lostpointercapture", cancel);
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") canvas.style.cursor = at(point(e)) || (!modal && screen === "workshop") ? "pointer" : "default";
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && screen === "workshop" && (!modal || modal === "pause")) modal ? resume() : pause();
  });
  PocketArcade.onBackground(() => {
    if (screen === "workshop" && !modal) pause();
  });
  new ResizeObserver(fit).observe(canvas);
  window.addEventListener("resize", fit);
  fit();
});
