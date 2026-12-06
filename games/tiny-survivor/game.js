PocketArcade.ready.then(function () {
  "use strict";

  const C = globalThis.TinySim, A = globalThis.TinyArt;
  const { W, H, HEROES, CAMP, SKILLS } = C;
  const { ink, muted, paper, cream, teal, gold, red, dark, mono } = A;
  const canvas = document.querySelector("canvas");
  PocketArcade.guardRestarts(canvas);
  const ctx = canvas.getContext("2d", { alpha: false });
  const announcer = document.querySelector("#announcement");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const saveKey = "pocket-arcade:tiny-survivor:v1";
  const CX = 195, CY = 424, TOP = 141, BOTTOM = 718;
  const grass = A.meadow();
  const actors = Object.fromEntries(Object.entries(C.FOES).map(([id, foe]) => [
    id, [false, true].map((flash) => A.compactSprite(id, foe.r * (id === "slime" ? 2.95 : 2.85), flash)),
  ]));
  const gems = [A.compactSprite("gem", 31), A.compactSprite("gem", 37)];
  const field = document.createElement("canvas");
  field.width = W;
  field.height = BOTTOM - TOP;
  const fieldContext = field.getContext("2d", { alpha: false });
  const grassPattern = fieldContext.createPattern(grass, "repeat");
  const grassTransform = new DOMMatrix().scaleSelf(0.5);
  const damageLabels = new Map();

  function damageLabel(label) {
    let image = damageLabels.get(label);
    if (image) return image;
    image = document.createElement("canvas");
    image.width = label.length * 8 + 4;
    image.height = 18;
    const pen = image.getContext("2d");
    pen.font = `800 13px ${mono}`;
    pen.textAlign = "center"; pen.textBaseline = "middle";
    pen.strokeStyle = "#433b35"; pen.lineWidth = 2.1;
    pen.strokeText(label, image.width / 2, 9);
    pen.fillStyle = "#fff3d5";
    pen.fillText(label, image.width / 2, 9);
    if (damageLabels.size >= 128) damageLabels.delete(damageLabels.keys().next().value);
    damageLabels.set(label, image);
    return image;
  }
  let profile = PocketArcade.readSave(saveKey,C.profileFrom);

  let scene = "home", modal = null, run, summary, audio, pointer, stick, backdrop;
  let cssWidth = W, cssHeight = H;
  let frame = null, previous = 0, bank = 0, shakeUntil = 0, hitUntil = 0;
  let message = "", messageUntil = 0, noticeTimer;
  let hits = [], moving = false, teachStick = false, stickHintUntil = 0;
  const keys = new Set();

  function invalidate() {
    if (frame === null) frame = requestAnimationFrame(render);
  }
  const persist = PocketArcade.saveStore(saveKey,C.profileFrom,(latest) => {
    profile = latest; syncSound(); invalidate();
  });
  function clearInput() {
    pointer = null; stick = null; keys.clear();
  }
  function show(next) {
    modal = next;
    clearInput();
    previous = 0; bank = 0;
    invalidate();
  }
  function say(text, ms = 2300) {
    message = text;
    messageUntil = performance.now() + ms;
    announcer.textContent = text;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(invalidate, ms + 20);
    invalidate();
  }
  function fresh() {
    run = C.createRun(profile);
    summary = null; scene = "field";
    shakeUntil = 0; hitUntil = 0;
    teachStick = !profile.best; stickHintUntil = 0;
    show(null);
    say("拖动摇杆走位 · 武器会自动攻击");
    sound("begin");
  }
  function home() {
    scene = "home";
    messageUntil = 0;
    show(null);
  }
  function lobby() { location.href = "../../index.html"; }
  let abandon;
  function leave(action) {
    if (run.kills<6 && run.time<12 && !run.lootCoins) return action();
    abandon=action; show("abandon");
  }
  function toggleSound() {
    persist((latest) => { latest.mute = !latest.mute; });
    if (!profile.mute) sound("tap");
    say(profile.mute ? "音效已关闭" : "音效已开启");
  }
  function syncSound() {
    PocketArcade.mute(audio,profile.mute);
  }
  function sound(kind) {
    if (profile.mute) return;
    try {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio) return;
      audio ??= new Audio();
      void PocketArcade.resumeAudio(audio).catch(()=>{});
      const notes = {
        tap: [494], begin: [392, 494, 587], level: [523, 659, 784, 1047], hit: [440],
        hurt: [197, 148], result: [523, 440, 392], loot: [587, 784], boss: [196, 247, 175],
      }[kind];
      notes.forEach((frequency, i) => {
        const start = audio.currentTime + i * 0.05;
        const end = start + (notes.length === 1 ? 0.055 : 0.13);
        const osc = audio.createOscillator(), gain = audio.createGain();
        osc.type = ["hurt", "hit"].includes(kind) ? "triangle" : "sine";
        osc.frequency.value = frequency;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(kind === "hit" ? 0.035 : 0.083, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, end);
        osc.connect(gain).connect(PocketArcade.output(audio));
        osc.onended = () => { osc.disconnect(); gain.disconnect(); };
        osc.start(start); osc.stop(end);
      });
    } catch {}
  }
  function settle() {
    summary = persist((latest) => C.settle(run, latest));
    show("result");
    say(run.status === "won" ? "守林成功！" : "本局已结算");
    sound(run.status === "won" ? "level" : "result");
  }
  function applyEvent(event, now) {
    if (event.type === "result") { settle(); return; }
    if (event.type === "level") { sound("level"); return; }
    if (event.type === "supply") {
      say(`自动补给 · +12 金币${event.heal ? ` · +${event.heal} 生命` : ""}`);
      sound("loot");
      return;
    }
    if (event.type === "hurt") {
      hitUntil = now + 155;
      if (!reduced.matches) shakeUntil = now + 145;
      if (teachStick && !moving && now >= stickHintUntil) {
        stickHintUntil = now + 2700;
        say("拖动摇杆走位 · 躲开敌人", 2700);
      }
      sound("hurt"); return;
    }
    if (event.type === "hit") { sound("hit"); return; }
    if (event.type === "boss" || event.type === "burst") {
      if (!reduced.matches) shakeUntil = now + 195;
      if (event.type === "boss") say("苔冠王现身！避开扇形弹幕", 3200);
      sound(event.type === "boss" ? "boss" : "loot"); return;
    }
    const text = {
      elite: "金纹精英出现 · 击败后掉落宝箱", heart: "喝下血瓶 · 回复生命",
      magnet: "磁铁生效 · 经验宝石正飞来", chest: "宝箱 · +11 金币 +7 经验",
      "boss-down": "首领已击破！守到 5:00 即胜利",
    }[event.type];
    if (text) say(text);
    if (["heart", "magnet", "chest", "boss-down"].includes(event.type)) sound("loot");
  }
  function choose(index) {
    const id = C.choose(run, index);
    if (!id) return;
    show(null);
    const evolution = run.events.find((event) => event.type === "evolve");
    say(evolution ? `进化成了「${SKILLS[evolution.id].evo}」！` : `获得「${SKILLS[id].name}」`);
    sound(evolution ? "level" : "tap");
  }
  function tick(now) {
    if (previous) bank += Math.min(0.075, (now - previous) / 1000) * (run.status === "slow" ? 0.23 : 1);
    previous = now;
    const kx = Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft"));
    const ky = Number(keys.has("s") || keys.has("arrowdown")) - Number(keys.has("w") || keys.has("arrowup"));
    const dx = stick?.dx ?? kx, dy = stick?.dy ?? ky;
    moving = Math.hypot(dx, dy) > 0.08;
    if (moving) { teachStick = false; stickHintUntil = 0; }
    while (bank >= C.DT && (run.status === "live" || run.status === "slow")) {
      C.step(run, dx, dy);
      bank -= C.DT;
    }
    for (const event of run.events) applyEvent(event, now);
    run.events.length = 0;
    if (run.status === "choice") {
      show("choice");
      announcer.textContent = `等级 ${run.level} · 请选择一项升级`;
    }
  }

  function centered(label, y, opts) { A.text(ctx, label, W / 2, y, { ...opts, align: "center" }); }
  function time(value) { const n = Math.floor(value + 1e-7); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`; }
  function button(id, x, y, w, h, label, perform, options = {}) {
    const { fill = cream, color = ink, stroke = "#aaa477", size = 16, radius = 14, depth = false, minTouch = 0 } = options;
    const down = pointer?.hit === id;
    if (depth) A.box(ctx, x, y + 4, w, h, radius, "#204942");
    A.box(ctx, x, y + (down ? 2 : 0), w, h, radius, fill, stroke);
    if (label) A.text(ctx, label, x + w / 2, y + h / 2 + (down ? 2 : 0), { size, color, align: "center", weight: 800 });
    const hw = Math.max(w, minTouch * W / cssWidth), hh = Math.max(h, minTouch * H / cssHeight);
    hits.push({ id, x: x + (w - hw) / 2, y: y + (h - hh) / 2, w: hw, h: hh, perform });
  }
  function primary(id, y, text, run) {
    button(id, 47, y, 296, 50, text, run, { fill: teal, color: cream, stroke: dark, depth: true });
  }
  function secondary(id, y, text, run) { button(id, 47, y, 296, 44, text, run); }

  function soundButton(x, y) {
    button("sound", x, y, 44, 42, "", toggleSound, { radius: 12, minTouch: 44 });
    ctx.save(); ctx.translate(x + 9, y + 8);
    A.path(ctx, "M2 9 H8 L14 4 V22 L8 17 H2 Z", teal);
    A.path(ctx, profile.mute ? "M18 10 L24 16 M24 10 L18 16" : "M17 8 Q23 13 17 18 M21 5 Q30 13 21 21", null, teal, 1.6);
    ctx.restore();
  }

  function drawHome() {
    A.box(ctx, 24, 31, 139, 29, 14, "#d6e7ca", "#a5ba91");
    A.text(ctx, "✦ POCKET ARCADE / 03", 34, 46, { weight: 900, size: 10, color: teal, face: mono });
    soundButton(322, 29);
    A.ellipse(ctx, 194, 196, 123, 107, "#dbe7ae", "#bfcf8b");
    A.ellipse(ctx, 194, 205, 111, 90, "#d1e294", "#e9edb3");
    A.path(ctx, "M83 228 Q126 200 187 229 Q250 260 306 222 L302 242 Q244 276 169 248 Q128 233 94 253 Z", "#bbd08d");
    for (const [x, y, size] of [[90, 207, 7], [283, 222, 7], [113, 148, 5], [265, 144, 6], [211, 121, 7]]) A.bloom(ctx, x, y, "#fff3bb", size);
    A.ellipse(ctx, 195, 254, 53, 9, "#6b96504e");
    A.sprite(ctx, "slime", 100, 245, 63);
    A.sprite(ctx, "mushroom", 282, 251, 70);
    A.sprite(ctx, profile.hero, 194, 208, 132);
    A.box(ctx, 136, 267, 118, 25, 12, "#28776a");
    centered("MEADOW WATCH", 280, { face: mono, color: cream, size: 11, weight: 800 });
    centered("萌兵割草", 326, { size: 51, weight: 900 });
    centered("守林员，五分钟后见！", 367, { size: 16, color: muted });
    button("start", 26, 389, 338, 61, "出发守林  ›", fresh,
      { fill: teal, stroke: dark, color: cream, size: 22, depth: true, radius: 17 });
    button("heroes", 26, 474, 163, 52, "守林小队", () => show("heroes"));
    button("camp", 201, 474, 163, 52, "营地强化", () => show("camp"));
    A.box(ctx, 26, 551, 338, 96, 16, "#e6ebc9", "#bac698");
    A.sprite(ctx, "coin", 58, 583, 44);
    A.text(ctx, `${profile.coins} 枚金币`, 82, 582, { size: 15, weight: 900 });
    A.text(ctx, `最好记录 · ${time(profile.best)}`, 46, 616, { size: 13, color: muted });
    A.path(ctx, "M193 566 V629", null, "#b8c494");
    A.text(ctx, "一指走位", 211, 582, { weight: 900 });
    A.text(ctx, "自动攻击 · 拾取升级", 211, 616, { size: 12, color: muted });
    button("lobby", 105, 705, 180, 44, "‹ 返回游戏大厅", lobby, { fill: null, stroke: null, color: muted, size: 14 });
    centered("FIELD MANUAL    /    FIVE-MINUTE RUN", 783, { size: 10, color: muted, face: mono });
  }

  function offset() { return [CX - run.player.x, CY - run.player.y]; }
  function visible(x, y, bleed = 25) { return x > -bleed && x < W + bleed && y > TOP - bleed && y < BOTTOM + bleed; }
  function drawActors(ctx, now) {
    const [ox, oy] = offset(), p = run.player;
    grassTransform.e = Math.round(ox) % 144;
    grassTransform.f = Math.round(oy) % 144;
    grassPattern.setTransform(grassTransform);
    ctx.fillStyle = grassPattern;
    ctx.fillRect(-3, TOP - 3, W + 6, BOTTOM - TOP + 6);
    const minX = ox - C.LIMIT, minY = oy - C.LIMIT, maxX = ox + C.LIMIT, maxY = oy + C.LIMIT;
    ctx.fillStyle = "#507b5c70";
    if (minX > 0) ctx.fillRect(0, TOP, minX, BOTTOM - TOP);
    if (maxX < W) ctx.fillRect(maxX, TOP, W - maxX, BOTTOM - TOP);
    if (minY > TOP) ctx.fillRect(0, TOP, W, minY - TOP);
    if (maxY < BOTTOM) ctx.fillRect(0, maxY, W, BOTTOM - maxY);
    for (const g of run.gems.items) {
      const x = g.x + ox, y = g.y + oy;
      if (!visible(x, y)) continue;
      const gem = gems[Number(g.value > 5)];
      ctx.drawImage(gem.canvas, Math.round(x + gem.left), Math.round(y + gem.top));
    }
    for (const item of run.loot.items) {
      const x = item.x + ox, y = item.y + oy;
      if (!visible(x, y)) continue;
      A.ellipse(ctx, x, y + 2, 18, 18, item.kind === "chest" ? "#fff097aa" : "#fff8cc8c");
      A.sprite(ctx, item.kind, x, y + (reduced.matches ? 0 : Math.sin(run.time * 5) * 3), 51);
    }
    for (const e of run.foes.items) {
      const x = e.x + ox, y = e.y + oy;
      if (!visible(x, y, e.r * 2.3)) continue;
      if (e.tell) {
        A.path(ctx, `M${x} ${y} l${e.chargeX * 72} ${e.chargeY * 72}`, null, "#d57e68c4", 3);
        A.ellipse(ctx, x, y, e.r + 4, e.r + 4, null, "#d07964", 1.6);
      }
      const icon = actors[e.kind][Number(e.flash > 0)];
      ctx.drawImage(icon.canvas, Math.round(x + icon.left), Math.round(y + icon.top));
    }
    for (const b of run.hostile.items) {
      const x = b.x + ox, y = b.y + oy;
      if (visible(x, y)) A.ellipse(ctx, x, y, 4.6, 4.6, "#f17f95", "#9b4f6e", 1.4);
    }
    for (const b of run.bolts.items) {
      const x = b.x + ox, y = b.y + oy;
      if (!visible(x, y)) continue;
      A.glyph(ctx, b.kind, x, y, b.kind === "knife" ? 0.72 : 0.82, "#6a4d42",
        b.kind === "knife" ? Math.atan2(b.vy, b.vx) + Math.PI / 4 : b.age * 12);
    }
    C.orbs(run, (x, y) => {
      A.ellipse(ctx, x + ox, y + oy, 9, 9, "#cdace7", "#735d9c");
      A.ellipse(ctx, x + ox - 2.4, y + oy - 2.4, 2.45, 2.45, "#fff0ff");
    });
    if (p.shield) A.ellipse(ctx, CX, CY, 25, 25, "#e1faf74a", "#5ba2a4", 1.7);
    A.ellipse(ctx, CX, CY + 13, 16, 6, "#4b795970");
    const bob = moving && !reduced.matches ? Math.sin(run.time * 21) * 2.2 : 0;
    A.sprite(ctx, run.hero.id, CX, CY + bob, 57, p.facing, p.flash > 0);
    for (const fx of run.fx.items) {
      const x = fx.x + ox, y = fx.y + oy;
      if (!visible(x, y, 100)) continue;
      const t = fx.age / fx.life;
      ctx.globalAlpha = 1 - t;
      if (fx.kind === "arc") {
        const xx = fx.x2 + ox, yy = fx.y2 + oy;
        A.path(ctx, `M${x} ${y} L${(x + xx) / 2 + 7} ${(y + yy) / 2 - 7} L${xx} ${yy}`, null, "#fff0aa", 3);
      } else if (fx.kind === "ring") {
        const radius = fx.r * (reduced.matches ? 1 : 0.58 + t * 0.5);
        A.ellipse(ctx, x, y, radius, radius, null, fx.color, 2);
      } else if (!reduced.matches) A.ellipse(ctx, x, y, fx.r, fx.r, fx.color);
    }
    ctx.globalAlpha = 1;
    for (const n of run.numbers.items) {
      const x = n.x + ox, y = n.y + oy;
      if (!visible(x, y)) continue;
      ctx.globalAlpha = 1 - n.age / n.life;
      const image = damageLabel(n.text);
      ctx.drawImage(image, Math.round(x - image.width / 2), Math.round(y - image.height / 2));
    }
    ctx.globalAlpha = 1;
    if (now < hitUntil && !modal && !reduced.matches) {
      ctx.fillStyle = "#c8485650";
      ctx.fillRect(0, TOP, W, BOTTOM - TOP);
    }
  }

  function meter(x, y, w, fraction, color) {
    A.box(ctx, x, y, w, 6, 3, "#c4c7a3");
    if (fraction > 0) A.box(ctx, x, y, w * Math.min(fraction, 1), 6, 3, color);
  }
  function drawField(now) {
    let shakeX = 0, shakeY = 0;
    if (now < shakeUntil && !modal && !reduced.matches) {
      const intensity = (shakeUntil - now) / 75;
      shakeX = Math.round(Math.sin(now * 0.12) * intensity);
      shakeY = Math.round(Math.cos(now * 0.1) * intensity);
    }
    fieldContext.setTransform(1, 0, 0, 1, shakeX, shakeY - TOP);
    drawActors(fieldContext, now);
    ctx.drawImage(field, 0, TOP);
    A.path(ctx, "M0 141 H390 M0 718 H390", null, "#668260", 2);
    A.text(ctx, "✦  五分钟守林 / FIELD LOG", 22, 27, { color: teal, size: 10, weight: 800 });
    A.text(ctx, time(run.time), 20, 67, { size: 34, weight: 900, face: mono });
    A.box(ctx, 105, 50, 68, 29, 12, "#d3e2ac", "#9caf78");
    A.text(ctx, `波次 ${run.wave}/5`, 139, 65, { size: 12, weight: 900, align: "center" });
    A.text(ctx, `${run.kills} 击破`, 200, 65, { size: 13, weight: 900 });
    button("pause", 263, 42, 44, 42, "", () => show("pause"), { radius: 12, minTouch: 44 });
    A.box(ctx, 285, 54, 4, 18, 1.6, teal);
    A.box(ctx, 294, 54, 4, 18, 1.6, teal);
    soundButton(322, 42);
    A.text(ctx, `生命  ${run.player.hp} / ${run.player.maxHp}`, 22, 106, { size: 12, weight: 800 });
    A.text(ctx, `Lv.${run.level}   经验 ${run.xp} / ${run.needed}`, 200, 106, { size: 12, weight: 800 });
    meter(22, 122, 162, run.player.hp / run.player.maxHp, "#e58b85");
    meter(200, 122, 165, run.xp / run.needed, "#459a89");
    if (run.boss?.alive) {
      A.box(ctx, 24, 153, 342, 34, 11, "#5b4b46e6");
      A.text(ctx, "苔冠王", 38, 170, { color: "#fff0cc", size: 12, weight: 900 });
      meter(104, 167, 245, run.boss.hp / run.boss.maxHp, "#f08f8d");
    }
    if (!modal && now < stickHintUntil) {
      const x = stick?.x ?? 195, y = stick?.y ?? 656;
      A.ellipse(ctx, x, y, 46, 46, null, "#ffebb1", 3);
      A.ellipse(ctx, x, y, 28, 28, "#fcf9dcb8", "#466e58");
      A.ellipse(ctx, x, y, 13, 13, "#297b6d");
    } else if (stick) {
      A.ellipse(ctx, stick.x, stick.y, 39, 39, "#fcf9dc83", "#466e58af", 1.6);
      A.ellipse(ctx, stick.x + stick.dx * 29, stick.y + stick.dy * 29, 17, 17, "#297b6da4", "#fdf9df");
    } else if (run.time < 12 && !modal) {
      A.ellipse(ctx, 195, 656, 29, 29, "#f1efd37a", "#5f876e80");
      A.ellipse(ctx, 195, 656, 10, 10, "#58937a90");
    }
    A.text(ctx, "武器", 22, 749, { size: 12, weight: 900 });
    let offset = 75;
    for (const id of C.WEAPONS) {
      if (!run.ranks[id]) continue;
      const evolved = run.evolved[id];
      A.box(ctx, offset - 18, 733, 41, 34, 8, evolved ? "#f6cf79" : cream, evolved ? "#bb8850" : "#b1b288");
      A.glyph(ctx, id, offset - 4, 750, 0.77, teal);
      A.text(ctx, evolved ? "★" : String(run.ranks[id]), offset + 13, 751, { size: 11, align: "center", weight: 900 });
      offset += 50;
    }
    centered(now < messageUntil ? message : "拖动走位 · 先避开，再捡宝石", 796, { color: muted, size: 12 });
  }

  function panel(top, height) {
    hits = [];
    ctx.fillStyle = "#243a32bc"; ctx.fillRect(0, 0, W, H);
    A.box(ctx, 23, top, 344, height, 25, paper, "#b1b180", 1.8);
    A.box(ctx, 32, top + 9, 326, height - 18, 19, null, "#e2d3a3");
  }
  function choices() {
    panel(184, 426);
    A.box(ctx, 141, 204, 108, 25, 12, "#d6e9b6");
    centered(`LEVEL ${String(run.level).padStart(2, "0")}`, 217, { face: mono, color: teal, size: 12, weight: 900 });
    centered("挑一份守林秘籍", 253, { size: 28, weight: 900 });
    run.options.forEach((id, index) => {
      const item = SKILLS[id], y = 290 + 93 * index;
      const rank = run.ranks[id];
      const weapon = item.pair ? item : C.WEAPONS.map((id) => SKILLS[id]).find((skill) => skill.pair === id);
      button(`pick-${index}`, 43, y, 304, 78, "", () => choose(index), { fill: cream, radius: 14 });
      A.box(ctx, 55, y + 16, 46, 46, 12, item.color, "#9d946a");
      A.glyph(ctx, id, 78, y + 39, 1.02);
      A.text(ctx, item.name, 113, y + 22, { size: 18, weight: 900 });
      A.text(ctx, item.desc, 113, y + (weapon ? 44 : 52), { size: 11, color: muted });
      if (weapon) A.text(ctx, `${weapon.name} Lv.${weapon.max} + ${SKILLS[weapon.pair].name} Lv.2 → ${weapon.evo}`,
        113, y + 62, { size: 10, color: teal, weight: 700 });
      A.text(ctx, rank ? `Lv.${rank + 1}` : item.max ? "新" : "补给", 330, y + 23,
        { size: 11, color: teal, align: "right", weight: 900 });
    });
    centered("选一项马上生效", 584, { size: 11, color: muted });
  }
  function buy(id) {
    const bought = persist((latest) => CAMP[id] && latest.perks[id] >= 5 ? "max" : C.purchase(latest, id));
    if (bought === "max") { say("这项强化已满级"); return; }
    if (bought) {
      say(CAMP[id] ? "营地强化成功" : `已派出${HEROES.find((hero) => hero.id === id).name}`);
      sound("loot");
    } else say("金币不足，先出发守林吧");
  }
  function management(now) {
    const heroMode = modal === "heroes";
    panel(heroMode ? 102 : 146, heroMode ? 614 : 526);
    centered(heroMode ? "守林小队" : "营地强化", heroMode ? 148 : 192, { size: 29, weight: 900 });
    centered(`可用金币 ${profile.coins}`, heroMode ? 187 : 231, { color: muted, size: 14 });
    const ids = heroMode ? HEROES.map((h) => h.id) : Object.keys(CAMP);
    ids.forEach((id, i) => {
      const y = (heroMode ? 217 : 261) + i * 96;
      button(`buy-${id}`, 43, y, 304, 80, "", () => buy(id), { fill: cream });
      if (heroMode) {
        const hero = HEROES[i], available = profile.unlocked.includes(id);
        A.ellipse(ctx, 81, y + 40, 25, 25, hero.color);
        A.sprite(ctx, id, 81, y + 42, 68);
        A.text(ctx, `${hero.name} · ${hero.title}`, 117, y + 24, { size: 17, weight: 900 });
        A.text(ctx, `初始 · ${SKILLS[hero.weapon].name}`, 117, y + 53, { size: 12, color: muted });
        A.text(ctx, profile.hero === id ? "已派出" : available ? "选用" : `${hero.cost} 金币`, 332, y + 54,
          { size: 11, color: teal, align: "right", weight: 800 });
      } else {
        const item = CAMP[id], level = profile.perks[id];
        A.box(ctx, 57, y + 17, 46, 46, 12, SKILLS[id].color);
        A.glyph(ctx, id, 80, y + 40, 1.0);
        A.text(ctx, item.name, 117, y + 25, { size: 17, weight: 900 });
        A.text(ctx, `${item.desc} · Lv.${level}`, 117, y + 54, { size: 11, color: muted });
        A.text(ctx, level >= 5 ? "满级" : `${C.price(profile, id)} 金币`, 332, y + 53,
          { size: 11, color: teal, align: "right", weight: 800 });
      }
    });
    centered(now < messageUntil ? message : "在这里花费结算获得的金币", heroMode ? 603 : 551, { size: 12, color: muted });
    primary("close", heroMode ? 630 : 582, "返回营地主页", () => show(null));
  }
  function overlay(now) {
    if (modal === "choice") { choices(); return; }
    if (modal === "heroes" || modal === "camp") { management(now); return; }
    panel(195, 427);
    A.ellipse(ctx, 195, 254, 35, 35, "#d7e1ab");
    A.sprite(ctx, run.hero.id, 195, 258, 88);
    if (modal === "abandon") {
      centered("放弃本局？",317,{ size:29,weight:900 });
      centered("未结算的金币将丢失",369,{ size:15,color:muted });
      primary("keep",407,"继续保留本局",() => show("pause"));
      secondary("confirm",490,"确认放弃",abandon);
    } else if (modal === "pause") {
      centered("歇一会儿", 317, { size: 31, weight: 900 });
      primary("resume", 351, "继续守林", () => show(null));
      secondary("restart", 422, "重新出发", () => leave(fresh));
      secondary("home", 476, "返回营地", () => leave(home));
      secondary("lobby", 530, "返回游戏大厅", () => leave(lobby));
    } else {
      centered(run.status === "won" ? "草甸守住啦！" : "今日巡林结束", 317, { size: 31, weight: 900 });
      centered(`存活 ${time(run.time)}  /  击破 ${run.kills}`, 357, { color: teal, size: 17, weight: 800 });
      centered(`收获 ${summary} 金币  ·  最佳 ${time(profile.best)}`, 388, { color: muted, size: 13 });
      if (run.time >= C.DURATION - 1e-8 && run.status !== "won") centered("撑过五分钟了，下次记得击破苔冠王", 415, { size: 11 });
      primary("restart", 442, "再巡一趟", fresh);
      secondary("home", 510, "回营地强化", () => { home(); show("camp"); });
      secondary("lobby", 564, "返回游戏大厅", lobby);
    }
  }
  function render(now) {
    frame = null;
    const playing = scene === "field" && !modal && !document.hidden;
    if (playing) tick(now);
    else previous = 0;
    hits = [];
    ctx.fillStyle = backdrop;
    if (scene === "home") {
      ctx.fillRect(0, 0, W, H);
      drawHome();
    } else {
      ctx.fillRect(0, 0, W, TOP + 1);
      ctx.fillRect(0, BOTTOM - 1, W, H - BOTTOM + 1);
      drawField(now);
    }
    if (modal) overlay(now);
    const current = modal ?? scene;
    if (canvas.dataset.screen !== current) {
      canvas.dataset.screen = current;
      canvas.dataset.gameState = modal ? "menu" : scene === "field" ? "playing" : "ready";
    }
    if (playing && !modal) invalidate();
  }
  function fit() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1);
    if (r.width !== cssWidth || r.height !== cssHeight) { pointer = stick = null; }
    cssWidth = r.width || W; cssHeight = r.height || H;
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (!backdrop || w !== canvas.width || h !== canvas.height) {
      canvas.width = w; canvas.height = h;
      ctx.setTransform(w / W, 0, 0, h / H, 0, 0);
      backdrop = ctx.createLinearGradient(0, 0, W, H);
      backdrop.addColorStop(0, "#fff3d0");
      backdrop.addColorStop(0.56, "#f5efcf");
      backdrop.addColorStop(1, "#dce9c7");
    }
    invalidate();
  }
  function point(event) {
    const r = canvas.getBoundingClientRect();
    return { x: (event.clientX - r.left) / r.width * W, y: (event.clientY - r.top) / r.height * H };
  }
  function at(point) { return PocketArcade.targetAt(canvas, W, H, hits, point.x, point.y); }
  function arena(point) { return scene === "field" && !modal && point.y >= TOP && point.y <= BOTTOM; }

  canvas.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    const p = point(event), hit = at(p);
    if (!hit && !arena(p)) return;
    pointer = { id: event.pointerId, hit: hit?.id };
    if (!hit) stick = { x: p.x, y: p.y, dx: 0, dy: 0 };
    canvas.setPointerCapture(pointer.id);
    invalidate();
  });
  canvas.addEventListener("pointermove", (event) => {
    const p = point(event);
    if (event.pointerType === "mouse") canvas.style.cursor = at(p) ? "pointer" : arena(p) ? "grab" : "default";
    if (pointer?.id !== event.pointerId || !stick) return;
    const dx = p.x - stick.x, dy = p.y - stick.y, norm = Math.max(34, Math.hypot(dx, dy));
    stick.dx = dx / norm; stick.dy = dy / norm;
  });
  canvas.addEventListener("pointerup", (event) => {
    if (pointer?.id !== event.pointerId) return;
    const held = pointer, hit = at(point(event));
    pointer = null; stick = null;
    if (hit && hit.id === held.hit) PocketArcade.activate(canvas, hit, event);
    invalidate();
  });
  function cancel(event) {
    if (pointer?.id === event.pointerId) { pointer = null; stick = null; invalidate(); }
  }
  canvas.addEventListener("pointercancel", cancel);
  canvas.addEventListener("lostpointercapture", cancel);
  document.addEventListener("keydown", (event) => {
    if (scene !== "field") return;
    const key = event.key.toLowerCase();
    if (key === "escape" && (!modal || modal === "pause")) show(modal ? null : "pause");
    if (!modal && ["w", "a", "s", "d", "arrowleft", "arrowright", "arrowup", "arrowdown"].includes(key)) {
      keys.add(key); event.preventDefault();
    }
  });
  document.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  PocketArcade.onBackground(() => {
    if (scene === "field" && !modal) show("pause");
  });
  new ResizeObserver(fit).observe(canvas);
  window.addEventListener("resize", fit);
  fit();
});
