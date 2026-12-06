PocketArcade.ready.then(function () {
  "use strict";

  const C = globalThis.CatTile;
  const A = globalThis.CatArt;
  const { WIDTH: W, HEIGHT: H, TILE_W, TILE_H } = C;
  const canvas = document.querySelector("canvas");
  PocketArcade.guardRestarts(canvas);
  const ctx = canvas.getContext("2d", { alpha: false });
  const announcement = document.querySelector("#announcement");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const saveKey = "pocket-arcade:cat-tile:v1";
  const tools = {
    undo: { name: "撤回", glyph: "M16 4 L7 4 L7 0 M7 4 L12 9 M7 4 H16 Q22 4 22 10 Q22 16 16 16 H10",
      hint: "退回最近一次取牌，也可撤回一次失误。" },
    stash: { name: "移出 3 张", glyph: "M4 9 H22 V17 H4 Z M3 8 L6 4 H20 L23 8 M10 12 H16",
      hint: "槽里至少有 3 张，暂存区必须是空的。" },
    shuffle: { name: "洗牌", glyph: "M2 4 H6 Q10 4 13 10 Q16 16 20 16 H24 M20 12 L24 16 L20 20 M2 16 H6 Q9 16 11 12 M15 7 Q17 4 20 4 H24 M20 0 L24 4 L20 8",
      hint: "保留已消除的牌，其余归位并重排为可解盘面。" },
  };

  function records(value, validKey) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([key, stars]) =>
      validKey(key) && Number.isInteger(stars) && stars >= 1 && stars <= 3));
  }

  function normalize(saved) {
    return {
      levels: records(saved.levels, (key) => /^[1-9]\d*$/.test(key) && Number(key) <= C.levelCount),
      daily: records(saved.daily, (key) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
        const date = new Date(`${key}T00:00:00Z`);
        return Number.isFinite(+date) && date.toISOString().slice(0, 10) === key;
      }),
      endless: Number.isSafeInteger(saved.endless) && saved.endless >= 0 ? saved.endless : 0,
      mute: saved.mute === true,
    };
  }

  let progress = PocketArcade.readSave(saveKey,normalize);
  const background = document.createElement("canvas");
  let scene = "home";
  let dialog = null;
  let session = null;
  let hits = [];
  let pressed = null;
  let frame = null;
  let audio;
  let notice = "";
  let noticeTimer;
  let lastKind = null;
  let particles = [];
  let burst = null;
  let cssWidth = W, cssHeight = H;
  let visibleTiles = null;
  let undoBarrier = null;

  const { ink, muted, rust, cream, accent, teal, serif } = A;
  const tileTrayX = (i) => 48 + 49 * i;
  const reserveX = (i) => 235 + 41 * i;
  const unlocked = () => Math.min(C.levelCount, 1 + Object.keys(progress.levels).length);

  const persist = PocketArcade.saveStore(saveKey,normalize,(latest) => {
    progress = latest; PocketArcade.mute(audio,progress.mute); invalidate();
  });

  function say(text) {
    announcement.textContent = text;
    notice = text;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => {
      notice = "";
      invalidate();
    }, 2200);
    invalidate();
  }

  function invalidate() {
    if (frame === null) frame = requestAnimationFrame(render);
  }

  function sound(type, combo = 0) {
    if (progress.mute) return;
    try {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio) return;
      audio ??= new Audio();
      void PocketArcade.resumeAudio(audio).catch(()=>{});
      const notes = type === "match" ? [523.25, 659.25, 783.99]
        : type === "win" ? [523.25, 659.25, 783.99, 1046.5]
          : type === "lost" ? [261.63, 196] : [type === "tool" ? 392 : 523.25];
      notes.forEach((frequency, i) => {
        const start = audio.currentTime + i * 0.065;
        const duration = notes.length > 1 ? 0.15 : 0.06;
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.type = type === "tap" ? "triangle" : "sine";
        oscillator.frequency.value = frequency * (1 + Math.min(combo, 6) * 0.035);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(type === "tap" ? 0.045 : 0.095, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        oscillator.connect(gain).connect(PocketArcade.output(audio));
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
        oscillator.start(start);
        oscillator.stop(start + duration);
      });
    } catch {
      // Audio is optional on hosts without Web Audio.
    }
  }

  function haptic() {
    if (reducedMotion.matches) return;
    try {
      if (globalThis.wx?.vibrateShort) globalThis.wx.vibrateShort({ type: "light" });
      else navigator.vibrate?.(15);
    } catch {
      // Not all runtimes support haptics.
    }
  }

  function changeScene(next) {
    (dialog?.previous ?? dialog)?.timer?.cancel();
    scene = next;
    dialog = null;
    pressed = null;
    notice = "";
    particles = [];
    burst = null;
    invalidate();
  }

  function begin(mode, level = 1, date = C.dateKey()) {
    session = C.createSession(C.makeBoard({ mode, level, date }));
    visibleTiles = null;
    undoBarrier = null;
    lastKind = null;
    changeScene("game");
    sound("tool");
    announcement.textContent = mode === "levels" ? `第 ${level} 关开始` : "挑战开始";
  }

  function restart() {
    const { mode, level, date } = session.board;
    begin(mode, level, date);
  }

  function quit() {
    location.href = "../../index.html";
  }

  function setDialog(type) {
    dialog?.timer?.cancel();
    dialog = type ? { type } : null;
    pressed = null;
    invalidate();
  }

  function pauseGame() {
    if (dialog?.type === "pause") { pressed = null; return; }
    const previous = dialog;
    previous?.timer?.pause();
    dialog = { type: "pause", previous };
    pressed = null;
    invalidate();
  }

  function resumeGame() {
    if (document.hidden) return;
    dialog = dialog.previous ?? null;
    dialog?.timer?.resume();
    pressed = null;
    invalidate();
  }

  function toggleMute() {
    persist((latest) => { latest.mute = !latest.mute; });
    if (!progress.mute) sound("tap");
    announcement.textContent = progress.mute ? "音效已关闭" : "音效已开启";
    invalidate();
  }

  function win() {
    const { mode, level, date } = session.board;
    const stars = C.stars(session);
    persist((latest) => {
      if (mode === "levels") latest.levels[level] = Math.max(latest.levels[level] ?? 0, stars);
      if (mode === "daily") latest.daily[date] = Math.max(latest.daily[date] ?? 0, stars);
      if (mode === "endless") latest.endless = Math.max(latest.endless, level);
    });
    say(`整理完成，获得 ${stars} 星`);
    setDialog("won");
    sound("win");
  }

  function celebrate(kind, combo, x, y) {
    haptic();
    const start = performance.now();
    burst = { kind, combo, start };
    if (reducedMotion.matches) return;
    for (let i = 0; i < 19; i++) {
      const angle = (i + Math.random()) * Math.PI * 2 / 19;
      const distance = 23 + Math.random() * 58;
      particles.push({ x, y, dx: Math.cos(angle) * distance, dy: Math.sin(angle) * distance,
        size: 2 + i % 3, color: i % 3 ? A.colors[kind] : "#fbcd72", start, star: i % 4 === 0 });
    }
  }

  function pick(id) {
    const current = session;
    const outcome = C.select(current, id);
    if (!outcome) {
      say("这张牌上面还有瓷牌");
      return;
    }
    lastKind = outcome.kind;
    visibleTiles = null;
    if (outcome.matched) {
      celebrate(outcome.kind, outcome.combo, tileTrayX(Math.min(6, current.tray.length + 1)), 619);
      if (outcome.status !== "won") sound("match", outcome.combo);
      announcement.textContent = `${A.names[outcome.kind]}三消${outcome.combo > 1 ? `，${outcome.combo} 连` : ""}`;
    } else sound("tap");
    if (outcome.status === "won") win();
    else if (outcome.status === "lost") {
      say("七个槽位已满");
      setDialog("lost");
      sound("lost");
    }
    invalidate();
  }

  function handleTool(tool) {
    if (!C.toolReady(session, tool)) {
      say(tool === "undo" && undoBarrier
        ? `${undoBarrier === "stash" ? "暂存" : "洗牌"}已清空撤回记录 · 再取一张后可撤回`
        : tool === "undo" ? "还没取牌 · 取牌后可撤回" : tools[tool].hint);
      return;
    }
    if (!session.charges[tool]) {
      if (session.rewards[tool]) say("本局已用完这个道具");
      else {
        setDialog("reward");
        dialog.tool = tool;
      }
      return;
    }
    if (!C.useTool(session, tool)) return;
    if (tool !== "undo") undoBarrier = tool;
    visibleTiles = null;
    lastKind = null;
    burst = null;
    particles = [];
    if (dialog?.type === "lost") setDialog(null);
    sound("tool");
    say({ undo: "已撤回一步", stash: "已暂存 3 张，可以逐张点回", shuffle: "已重新整理，盘面仍可解" }[tool]);
  }

  function finishReward(request, current) {
    if (dialog !== request || session !== current) return;
    if (C.grantTool(current, request.tool)) say(`已领取 1 次「${tools[request.tool].name}」`);
    setDialog(request.returnTo);
    sound("tool");
  }
  function simulateReward() {
    const request = dialog;
    const current = session;
    if (request.waiting) return;
    request.waiting = true;
    request.timer = PocketArcade.rewardTimer(750, () => finishReward(request, current));
    request.timer.resume();
    invalidate();
  }

  function button(key, x, y, w, h, label, action, options = {}) {
    const { fill = cream, color = ink, stroke = "#d8b598", size = 17, radius = 13, depth = false, minTouch = 0 } = options;
    const down = pressed?.key === key;
    if (depth) A.box(ctx, x, y + 5, w, h, radius, "#79392d");
    A.box(ctx, x, y + (down ? 2 : 0), w, h, radius, fill, stroke);
    if (label) A.text(ctx, label, x + w / 2, y + h / 2 + (down ? 2 : 0),
      { align: "center", color, size, weight: 700 });
    if (action) {
      const hw = Math.max(w, minTouch * W / cssWidth), hh = Math.max(h, minTouch * H / cssHeight);
      hits.push({ key, x: x + (w - hw) / 2, y: y + (h - hh) / 2, w: hw, h: hh, action });
    }
  }

  function centered(label, y, options) {
    A.text(ctx, label, W / 2, y, { ...options, align: "center" });
  }

  function backdrop(ctx) {
    const gradient = ctx.createLinearGradient(0, 0, W, H);
    gradient.addColorStop(0, "#fff3dc");
    gradient.addColorStop(0.55, "#f6e3cd");
    gradient.addColorStop(1, "#ecd4bd");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);
    for (let y = 16; y < H; y += 26) {
      for (let x = (y % 4 ? 15 : 9); x < W; x += 25) {
        A.ellipse(ctx, x, y, 0.8, 0.8, "#87544719");
      }
    }
    ctx.fillStyle = rust;
    ctx.fillRect(0, 0, W, 7);
  }

  function soundButton(x, y) {
    button("mute", x, y, 44, 43, "", toggleMute, { radius: 12, minTouch: 44 });
    ctx.save();
    ctx.translate(x + 10, y + 11);
    A.path(ctx, "M1 7 H5 L12 2 V20 L5 15 H1 Z", rust, null);
    if (progress.mute) A.line(ctx, "M15 8 L22 15 M22 8 L15 15", rust);
    else A.line(ctx, "M16 7 Q21 11 16 15 M19 3 Q27 11 19 19", rust);
    ctx.restore();
  }

  function showHome() {
    A.box(ctx, 24, 33, 123, 28, 14, "#f2d9bd");
    A.text(ctx, "✦  POCKET ARCADE", 37, 47, { size: 10, color: rust, weight: 800 });
    soundButton(322, 29);

    A.ellipse(ctx, 195, 201, 111, 97, "#f4d0a9");
    A.ellipse(ctx, 195, 201, 99, 86, "#fbd9ad", "#efd1ac");
    A.star(ctx, 95, 126, 11, "#efad66");
    A.star(ctx, 299, 222, 13, "#bc7560");
    A.star(ctx, 279, 133, 7, "#c08164");
    A.star(ctx, 103, 253, 7, "#f2b276");
    for (const [kind, x, y, angle] of [[3, 134, 210, -0.19], [5, 256, 207, 0.19], [1, 195, 187, 0.02]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      A.card(ctx, kind, 0, 0, kind === 1 ? 98 : 68, kind === 1 ? 101 : 72, { highlight: kind === 1 });
      ctx.restore();
    }
    A.box(ctx, 144, 250, 102, 28, 14, teal);
    centered("瓷牌点心铺", 264, { color: cream, size: 13 });
    centered("喵铺三消", 322, { size: 54, font: serif, weight: 900 });
    centered("三张一套，慢慢收好。", 361, { color: muted, size: 16 });

    const level = unlocked();
    button("start", 25, 389, 340, 62, level === 1 ? "开始整理 · 第 1 关" : `继续整理 · 第 ${level} 关`,
      () => begin("levels", level), { fill: rust, color: cream, stroke: null, depth: true, size: 20 });
    button("levels", 25, 470, 340, 51, `关卡簿    ${Object.keys(progress.levels).length} / ${C.levelCount}`,
      () => changeScene("levels"));

    for (const item of [
      { id: "daily", x: 25, title: "今日订单", fill: "#e1eee0", color: teal, kind: 9,
        detail: progress.daily[C.dateKey()] ? "今日已完成" : "每天一个新盘面", action: () => begin("daily") },
      { id: "endless", x: 201, title: "不打烊", fill: "#f4dbd0", color: rust, kind: 8,
        detail: progress.endless ? `纪录 · ${progress.endless} 层` : "无尽叠叠乐",
        action: () => begin("endless") },
    ]) {
      button(item.id, item.x, 545, 164, 112, "", item.action, { fill: item.fill, radius: 16 });
      A.icon(ctx, item.kind, item.x + 124, 579, 45);
      A.text(ctx, item.title, item.x + 15, 582, { size: 20, color: item.color, weight: 800 });
      A.text(ctx, item.detail, item.x + 15, 624, { size: 12, color: muted });
    }
    button("quit", 115, 704, 160, 46, "‹ 返回游戏大厅", quit, { fill: null, stroke: null, size: 14 });
    centered("一局几分钟，动动手指就开张", 791, { color: muted, size: 11 });
  }

  function showLevels() {
    button("back", 24, 31, 72, 42, "‹ 店铺", () => changeScene("home"), { size: 13 });
    soundButton(322, 31);
    centered("关卡簿", 123, { size: 43, font: serif, weight: 900 });
    centered("从试营业，到满满一柜的瓷牌。", 161, { size: 14, color: muted });
    for (let i = 0; i < C.levelCount; i++) {
      const level = i + 1;
      const available = level <= unlocked();
      const stars = progress.levels[level] ?? 0;
      const x = 25 + (i % 4) * 88;
      const y = 192 + Math.floor(i / 4) * 94;
      button(`level-${level}`, x, y, 76, 78, "", available ? () => begin("levels", level) : null,
        { fill: available ? cream : "#ead8c8", stroke: level === unlocked() ? rust : "#d9bca6" });
      A.text(ctx, String(level).padStart(2, "0"), x + 38, y + 28, { align: "center",
        size: 24, weight: 800, color: available ? ink : "#90776b" });
      if (available) {
        for (let s = 0; s < 3; s++) A.star(ctx, x + 22 + s * 16, y + 56, 6, s < stars ? "#dd9d46" : "#e9d8c7");
      } else {
        A.box(ctx, x + 34, y + 53, 8, 7, 1, "#9d8274");
        A.line(ctx, `M${x + 35} ${y + 53} v-2 a3 3 0 0 1 6 0 v2`, "#9d8274", 1.4);
      }
    }
    A.box(ctx, 25, 680, 340, 52, 13, "#e6d4bc");
    centered("完成当前关卡，自动解锁下一关。", 706, { size: 14, color: muted });
  }

  function stageName(board) {
    if (board.mode === "daily") return "今日订单";
    if (board.mode === "endless") return `不打烊 · 第 ${board.level} 层`;
    return `第 ${String(board.level).padStart(2, "0")} 关`;
  }

  function tip() {
    if (notice) return notice;
    if (!session.board.isTutorial) return "优先清露在外面的牌，给配对留一点空间";
    if (lastKind === null) return "试着点一只猫，再找两只一样的";
    const inTray = session.tray.filter((id) => session.tiles[id].kind === lastKind).length;
    return inTray ? `${A.names[lastKind]}还差 ${3 - inTray} 张` : "漂亮！再凑一套试试";
  }

  function showGame(now) {
    const { board, tray, reserve } = session;
    A.text(ctx, "喵铺三消  /  CAT TILE", 24, 37, { color: rust, size: 11, weight: 800 });
    A.text(ctx, stageName(board), 23, 74, { size: 31, weight: 900, font: serif, maxWidth: 233 });
    button("pause", 265, 39, 44, 43, "", pauseGame, { radius: 12, minTouch: 44 });
    A.box(ctx, 281, 51, 4, 19, 2, rust);
    A.box(ctx, 289, 51, 4, 19, 2, rust);
    soundButton(325, 39);

    A.box(ctx, 19, 105, 352, 77, 16, "#ffefd9", "#ddbea0");
    A.text(ctx, board.mode === "daily" ? board.date : board.isTutorial ? "试营业 · 三张一套" : "整理进度",
      34, 123, { size: 12, color: muted });
    A.text(ctx, `${session.cleared} / ${board.tiles.length}`, 35, 146, { size: 19, weight: 800 });
    A.box(ctx, 34, 163, 193, 7, 3.5, "#e8cdb4");
    if (session.cleared) A.box(ctx, 34, 163, 193 * session.cleared / board.tiles.length, 7, 3.5, teal);
    A.line(ctx, "M248 120 V166", "#e1c5a9", 1);
    A.text(ctx, "点心分", 349, 123, { color: muted, size: 12, align: "right" });
    A.text(ctx, String(session.score), 349, 151, { size: 24, color: rust, align: "right", weight: 800 });

    A.box(ctx, 15, 198, 360, 361, 23, "#e9c9a9", "#c49d80");
    A.box(ctx, 21, 204, 348, 349, 19, "#ecd1b3", "#f3dbc2");
    for (let x = 34; x < 360; x += 9) A.ellipse(ctx, x, 208, 1.1, 1.1, "#af7e5c73");
    A.text(ctx, board.isTutorial ? "新手练习 · 只点相同的猫咪" : `${Math.max(...board.tiles.map((tile) => tile.layer)) + 1} 层瓷牌 · 先取没被盖住的`,
      32, 226, { color: "#795646", size: 11, weight: 700 });
    if (!session.remaining.size) {
      A.icon(ctx, 6, W / 2, 367, 67);
      centered(reserve.length ? "别忘了暂存区里的牌" : "牌桌收拾干净了", 420, { color: muted });
    }
    visibleTiles ??= session.tiles.filter((tile) => session.remaining.has(tile.id)).map((tile) => {
      const key = `tile-${tile.id}`;
      return { tile, free: C.isFree(session, tile.id), hit: { key,
        x: tile.x - TILE_W / 2, y: tile.y - TILE_H / 2, w: TILE_W, h: TILE_H, action: () => pick(tile.id) } };
    });
    for (const { tile, free, hit } of visibleTiles) {
      A.card(ctx, tile.kind, tile.x, tile.y, TILE_W, TILE_H, { blocked: !free, layer: tile.layer,
        highlight: free && (pressed?.key === hit.key || (board.isTutorial && lastKind === tile.kind)) });
      if (!dialog) hits.push(hit);
    }

    A.text(ctx, "收集槽", 26, 575, { size: 13, weight: 800 });
    if (tray.length >= 5) A.text(ctx, "危险 · 优先凑齐三张", 107, 575, { size: 12, color: rust, weight: 800 });
    A.text(ctx, `${tray.length} / 7`, 364, 575, { align: "right", size: 13,
      color: tray.length >= 5 ? rust : muted, weight: 800 });
    for (let i = 0; i < C.CAPACITY; i++) {
      const x = tileTrayX(i);
      A.box(ctx, x - 23, 591, 46, 55, 9, tray.length >= 5 ? "#e4b5a0" : "#d7b396",
        tray.length >= 5 ? "#b26a58" : "#b89273");
      if (i < tray.length) A.card(ctx, session.tiles[tray[i]].kind, x, 617, 40, 46);
      else A.ellipse(ctx, x, 618, 2.4, 2.4, "#af846b");
    }
    A.box(ctx, 24, 659, 342, 48, 12, "#f1dac1", "#d8b89b");
    A.text(ctx, "暂存区", 36, 677, { size: 12, weight: 800 });
    A.text(ctx, reserve.length ? "点击放回收集槽" : "移出的牌会放在这里", 36, 693, { size: 10, color: muted });
    for (let i = 0; i < 3; i++) {
      const x = reserveX(i);
      A.box(ctx, x - 17, 664, 34, 37, 7, "#e3c7ad");
      if (i >= reserve.length) continue;
      const id = reserve[i];
      A.card(ctx, session.tiles[id].kind, x, 682, 32, 33, { highlight: pressed?.key === `reserve-${id}` });
      if (!dialog) hits.push({ key: `reserve-${id}`, x: x - 18, y: 661, w: 36, h: 45, action: () => pick(id) });
    }
    C.TOOLS.forEach((tool, index) => {
      const x = 24 + index * 116;
      const available = C.toolReady(session, tool);
      const charge = session.charges[tool];
      const rewarded = session.rewards[tool];
      button(tool, x, 721, 110, 58, "", () => handleTool(tool),
        { fill: available ? cream : "#ecd8c3", stroke: available ? "#cda487" : "#d6bba1" });
      ctx.save();
      ctx.translate(x + 9, 735);
      ctx.scale(0.69, 0.69);
      A.line(ctx, tools[tool].glyph, available ? rust : muted, 2.3);
      ctx.restore();
      A.text(ctx, tools[tool].name, x + 33, 741, { size: 13, color: available ? ink : muted, weight: 800 });
      A.text(ctx, charge ? "剩 1 次" : rewarded ? "本局用完" : "广告 +1", x + 33, 762,
        { size: 10, color: charge || rewarded ? muted : teal });
    });
    centered(tip(), 801, { size: 11, color: notice ? rust : muted });

    if (burst) {
      const age = now - burst.start;
      if (age < 790) {
        const msg = burst.combo > 1 ? `${burst.combo} 连 · +${100 + (burst.combo - 1) * 35}` : "三张成套！";
        ctx.save();
        ctx.globalAlpha = Math.min(1, (790 - age) / 200);
        A.box(ctx, 132, 183, 126, 30, 15, teal);
        centered(msg, 198, { size: 13, color: cream });
        ctx.restore();
      } else {
        burst = null;
      }
    }
    particles = particles.filter((p) => now - p.start < 590);
    for (const p of particles) {
      const t = Math.max(0, (now - p.start) / 590);
      const drift = 1 - (1 - t) ** 2;
      const x = p.x + p.dx * drift;
      const y = p.y + p.dy * drift + 13 * t * t;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      if (p.star) A.star(ctx, x, y, p.size * 1.6, p.color);
      else A.ellipse(ctx, x, y, p.size, p.size, p.color);
      ctx.restore();
    }
  }

  function primary(key, y, label, action) {
    button(key, 56, y, 278, 49, label, action, { fill: rust, color: cream, stroke: null, depth: true });
  }

  function secondary(key, y, label, action) {
    button(key, 56, y, 278, 43, label, action, { size: 14 });
  }

  function showDialog() {
    hits = [];
    ctx.fillStyle = "#372721b8";
    ctx.fillRect(0, 0, W, H);
    A.box(ctx, 33, 222, 324, 395, 24, "#fff4df", "#e5bf91", 2);
    A.box(ctx, 44, 233, 302, 373, 16, null, "#eed6b9");
    const type = dialog.type;
    if (type === "pause") {
      A.icon(ctx, 9, 195, 274, 58);
      centered("休息一下", 326, { size: 31, font: serif, weight: 900 });
      primary("resume", 366, "继续整理", resumeGame);
      secondary("restart", 432, "重新开局", restart);
      secondary("home", 485, "回到店铺", () => changeScene("home"));
      secondary("lobby", 538, "返回游戏大厅", quit);
      return;
    }
    if (type === "reward") {
      A.icon(ctx, 8, 195, 281, 60);
      centered("补给铃响了", 335, { size: 30, font: serif, weight: 900 });
      centered(`领取一次「${tools[dialog.tool].name}」`, 378, { color: muted, size: 15 });
      centered("仅模拟广告，不联网。", 412, { color: muted, size: 12 });
      primary("reward-confirm", 458, dialog.waiting ? "正在模拟…" : "观看模拟广告", simulateReward);
      secondary("reward-cancel", 531, "不用了", () => setDialog(dialog.returnTo));
      return;
    }
    if (type === "won") {
      const { mode, level } = session.board;
      const stars = C.stars(session);
      for (let i = 0; i < 3; i++) {
        A.star(ctx, 145 + i * 50, i === 1 ? 271 : 282, i === 1 ? 25 : 20,
          i < stars ? "#f5c16e" : "#e8d7c6", i < stars ? "#aa6742" : "#cfb9a6");
      }
      centered("今日有好喵！", 328, { size: 31, font: serif, weight: 900 });
      centered(`整理完成 · ${stars} 星`, 367, { color: rust, size: 16 });
      centered(`点心分 ${session.score}   /   最高 ${session.bestCombo} 连`, 397, { color: muted, size: 13 });
      const next = mode === "endless" || (mode === "levels" && level < C.levelCount);
      if (next) {
        primary("next", 427, mode === "endless" ? "下一层" : "下一关", () => begin(mode, level + 1));
        secondary("replay", 490, "再玩一次", restart);
      } else primary("replay", 427, "再玩一次", restart);
      secondary("home", 545, "回到店铺", () => changeScene("home"));
      return;
    }
    A.icon(ctx, 2, 195, 280, 64);
    centered("暂时装不下啦", 329, { size: 30, font: serif, weight: 900 });
    centered("收集槽满了，先试着清掉一组。", 373, { color: muted, size: 13 });
    primary("retry", 421, "再整理一次", restart);
    if (C.toolReady(session, "undo") && (session.charges.undo || !session.rewards.undo)) {
      secondary("lose-undo", 487, session.charges.undo ? "撤回一步" : "模拟广告 · 领撤回", () => {
        if (session.charges.undo) handleTool("undo");
        else {
          setDialog("reward");
          Object.assign(dialog, { tool: "undo", returnTo: "lost" });
        }
      });
    }
    secondary("home", 543, "回到店铺", () => changeScene("home"));
  }

  function render(now) {
    frame = null;
    const { width, height } = canvas.getBoundingClientRect();
    cssWidth = width || W;
    cssHeight = height || H;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const pixelWidth = Math.max(1, Math.round(width * dpr));
    const pixelHeight = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    ctx.setTransform(pixelWidth / W, 0, 0, pixelHeight / H, 0, 0);
    hits = [];
    if (background.width !== pixelWidth || background.height !== pixelHeight) {
      background.width = pixelWidth;
      background.height = pixelHeight;
      const layer = background.getContext("2d", { alpha: false });
      layer.setTransform(pixelWidth / W, 0, 0, pixelHeight / H, 0, 0);
      backdrop(layer);
    }
    ctx.drawImage(background, 0, 0, W, H);
    if (scene === "home") showHome();
    if (scene === "levels") showLevels();
    if (scene === "game") showGame(now);
    if (dialog) showDialog();
    const ready = scene === "home" ? "ready" : scene === "game" && !dialog ? "playing" : "menu";
    canvas.dataset.gameState = ready;
    canvas.dataset.screen = dialog?.type ?? scene;
    if (burst || particles.length) invalidate();
  }

  function pointOf(event) {
    const bounds = canvas.getBoundingClientRect();
    return { x: (event.clientX - bounds.x) * W / bounds.width, y: (event.clientY - bounds.y) * H / bounds.height };
  }

  function hitAt({ x, y }) {
    return PocketArcade.targetAt(canvas, W, H, hits, x, y);
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    const start = pointOf(event);
    const hit = hitAt(start);
    if (!hit) return;
    pressed = { key: hit.key, id: event.pointerId, ...start };
    canvas.setPointerCapture(event.pointerId);
    invalidate();
  });

  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") canvas.style.cursor = hitAt(pointOf(event)) ? "pointer" : "default";
  });

  canvas.addEventListener("pointerup", (event) => {
    if (pressed?.id !== event.pointerId) return;
    const point = pointOf(event);
    const hit = hitAt(point);
    const activate = hit?.key === pressed.key && Math.hypot(pressed.x - point.x, pressed.y - point.y) < 24;
    pressed = null;
    if (activate) {
      PocketArcade.activate(canvas, hit, event);
      if (hit.key.startsWith("tile-") || hit.key.startsWith("reserve-")) {
        if (frame !== null) cancelAnimationFrame(frame);
        render(performance.now());
        return;
      }
    }
    invalidate();
  });

  function cancelPointer(event) {
    if (pressed?.id === event.pointerId) {
      pressed = null;
      invalidate();
    }
  }

  canvas.addEventListener("pointercancel", cancelPointer);
  canvas.addEventListener("lostpointercapture", cancelPointer);
  PocketArcade.onBackground(() => {
    if (scene === "game" && (session.status === "playing" || dialog?.type === "reward")) pauseGame();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && scene === "game" && (!dialog || dialog.type === "pause")) {
      if (dialog) resumeGame();
      else pauseGame();
    }
  });
  new ResizeObserver(invalidate).observe(canvas);
  window.addEventListener("resize", invalidate);
  invalidate();
});
