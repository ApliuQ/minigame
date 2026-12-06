(function (root) {
  "use strict";
  const W = 390, H = 820, WORLD_W = 1050, WORLD_H = 900, CELL = 150, DUEL_TIME = 120, DT = 1 / 60;
  const TYPES = {
    cone: [6, 2, 15], hydrant: [8, 3, 15], person: [7, 3, 21], crate: [10, 4, 12],
    bin: [9, 4, 17], umbrella: [11, 5, 25], bench: [15, 7, 13], bike: [13, 6, 15],
    shrub: [12, 5, 15], cart: [16, 7, 20], car: [20, 12, 15], tree: [17, 10, 41, true],
    van: [24, 16, 22], kiosk: [29, 22, 33, true], house: [38, 34, 46, true],
  };
  const THEMES = [
    { name: "晴空市区", sign: "DOWNTOWN", ground: "#bddcb2", path: "#9fafd1", block: "#dbe8bd", water: "#74c4d9", accent: "#ec7c6b", pool: ["person","hydrant","cone","bench","car","tree","van","house"], goal: ["person","hydrant","cone"], pct: 0.56, limit: 88, plan: "grid" },
    { name: "风铃公园", sign: "GREEN PARK", ground: "#a9d4a1", path: "#e6ce9e", block: "#c8e4a7", water: "#78c9c7", accent: "#f5a85e", pool: ["person","bench","shrub","bin","bike","tree","umbrella","kiosk"], goal: ["bench","shrub","bin"], pct: 0.55, limit: 90, plan: "pond" },
    { name: "泡泡海滩", sign: "SUNNY BEACH", ground: "#f4d891", path: "#ddb879", block: "#ffeab1", water: "#76cee5", accent: "#f9837a", pool: ["person","umbrella","crate","bin","cart","shrub","kiosk","van"], goal: ["umbrella","cart","crate"], pct: 0.54, limit: 91, plan: "shore" },
    { name: "星灯夜市", sign: "NIGHT MARKET", ground: "#65749d", path: "#505c84", block: "#8182a7", card: "#d4d5eb", water: "#53658d", accent: "#fa9c9c", pool: ["crate","person","cart","umbrella","bike","bin","car","kiosk"], goal: ["cart","umbrella","bike"], pct: 0.55, limit: 93, plan: "rows" },
    { name: "南瓜农场", sign: "PUMPKIN FARM", ground: "#c6d38e", path: "#dfbb86", block: "#ded194", water: "#78b8c7", accent: "#df9161", pool: ["crate","shrub","cart","person","tree","kiosk","van","house"], goal: ["shrub","crate","cart"], pct: 0.56, limit: 94, plan: "rows" },
    { name: "蓝桥运河", sign: "BLUE CANAL", ground: "#b7d4b6", path: "#b9b8d6", block: "#dee4b2", water: "#6dbbcc", accent: "#8590d1", pool: ["bike","bench","person","bin","crate","tree","car","house"], goal: ["bike","bench","car"], pct: 0.52, limit: 96, plan: "canal" },
    { name: "橘子校园", sign: "ORANGE CAMPUS", ground: "#c1dca0", path: "#e0c2a0", block: "#f0e0a7", water: "#79c5d7", accent: "#ef997c", pool: ["bike","person","bench","bin","cone","tree","car","house"], goal: ["person","bike","bench"], pct: 0.60, limit: 96, plan: "plaza" },
    { name: "奶霜雪镇", sign: "SNOW VILLAGE", ground: "#d3e4ec", path: "#aebfd4", block: "#eaf8fa", water: "#8ab8d4", accent: "#dc8892", pool: ["cone","hydrant","crate","bin","tree","van","house","shrub"], goal: ["hydrant","shrub","van"], pct: 0.52, limit: 98, plan: "grid" },
    { name: "汽笛码头", sign: "WHISTLE PIER", ground: "#b7cbaf", path: "#d8b58c", block: "#e6cda1", water: "#5eb3cf", accent: "#e98567", pool: ["crate","cone","cart","bench","person","car","kiosk","van"], goal: ["crate","cart","van"], pct: 0.53, limit: 98, plan: "shore" },
    { name: "蜜桃果园", sign: "PEACH ORCHARD", ground: "#b2ce8b", path: "#e4ba8c", block: "#d7db98", water: "#80bec5", accent: "#eb8e90", pool: ["shrub","crate","tree","cart","person","bike","van","house"], goal: ["tree","cart","shrub"], pct: 0.61, limit: 100, plan: "pond" },
  ];
  const SKINS = [
    { id: "blue", name: "晴空环", edge: "#6ce2ef", base: "#2e4d86", price: 0 },
    { id: "peach", name: "桃汽水", edge: "#ffb297", base: "#a74876", price: 18 },
    { id: "lime", name: "青柠泡", edge: "#cde979", base: "#487e64", price: 32 },
    { id: "dusk", name: "星云紫", edge: "#d8b2ff", base: "#6240a3", price: 55 },
    { id: "sun", name: "太阳饼", edge: "#ffe081", base: "#b55a48", price: 82 },
  ];
  const OPPONENTS = [
    ["泡泡队长", "peach", 18.6, 125], ["咕噜仔", "lime", 20.2, 112],
    ["宵夜侠", "dusk", 17.8, 138], ["布丁团", "sun", 21.2, 104],
  ];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function rng(seed) {
    return () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
  }
  function tileKind(theme, x, y) {
    if (theme.plan === "shore" && y === 0) return x % 2 ? "pier" : "water";
    if (theme.plan === "canal" && x === 3 && y !== 1 && y !== 4) return "water";
    if (theme.plan === "pond" && (x === 1 || x === 5) && (y === 1 || y === 4)) return "water";
    if (theme.plan === "plaza" && (x === 2 || x === 4) && (y === 2 || y === 3)) return "plaza";
    if (theme.plan === "rows" && (y === 2 || y === 4)) return "rows";
    return "block";
  }
  function makeObject(kind, x, y, variant = 0) {
    const [r, xp, height, anchored] = TYPES[kind];
    return { kind, x, y, r, xp, height, anchored: Boolean(anchored), variant, vx: 0, vy: 0, state: "up", wobble: 0 };
  }
  function generate(index, seed = 5551 + index * 3319) {
    const theme = THEMES[index], random = rng(seed || 1), objects = [], tiles = [];
    for (let row = 0; row < WORLD_H / CELL; row++) for (let col = 0; col < WORLD_W / CELL; col++) {
      const kind = tileKind(theme, col, row), cx = col * CELL + CELL / 2, cy = row * CELL + CELL / 2;
      tiles.push({ col, row, kind, variant: Math.floor(random() * 4) });
      if (kind === "water") continue;
      const shuffled = theme.pool.map((type) => [type, random()]).sort((a, b) => a[1] - b[1]).map(([type]) => type);
      const light = shuffled.filter((type) => TYPES[type][0] <= 13);
      const heavier = shuffled.filter((type) => TYPES[type][0] > 13);
      for (let slot = 0; slot < 7; slot++) {
        const list = slot < 4 ? light : heavier;
        const type = list[(slot < 4 ? slot : slot - 4) % list.length];
        const a = slot * Math.PI * 2 / 7 + (random() - 0.5) * 0.23;
        const distance = 45 + random() * 4;
        const x = clamp(cx + Math.cos(a) * distance, 36, WORLD_W - 36);
        const y = clamp(cy + Math.sin(a) * distance, 36, WORLD_H - 36);
        if (objects.some((o) => Math.hypot(x - o.x, y - o.y) < 0.8 * (o.r + TYPES[type][0]) + 3)) continue;
        objects.push(makeObject(type, x, y, Math.floor(random() * 4)));
      }
    }
    const spawn = { x: 525, y: 456 };
    ["cone","hydrant","person","crate","bin","bike"].forEach((id, k) => {
      const angle = (k - 2) * 0.9;
      const x = spawn.x + Math.cos(angle) * 33, y = spawn.y + Math.sin(angle) * 33;
      if (!objects.some((o) => Math.hypot(x - o.x, y - o.y) < o.r + 9)) objects.push(makeObject(id, x, y, k % 4));
    });
    return { theme, objects, tiles, spawn };
  }
  function profileFrom(value = {}) {
    const owned = ["blue", ...SKINS.slice(1).filter((skin) => Array.isArray(value.owned) && value.owned.includes(skin.id)).map((skin) => skin.id)];
    const num = (n) => Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
    const cleared = [...new Set((Array.isArray(value.cleared) ? value.cleared : []).filter((n) => Number.isInteger(n) && n >= 0 && n < THEMES.length))];
    return { coins: num(value.coins), owned, skin: owned.includes(value.skin) ? value.skin : "blue",
      cleared, best: num(value.best), mute: value.mute === true };
  }
  function buy(profile, id) {
    const item = SKINS.find((s) => s.id === id);
    if (!item) return false;
    if (!profile.owned.includes(id)) {
      if (profile.coins < item.price) return false;
      profile.coins -= item.price;
      profile.owned.push(id);
    }
    profile.skin = id;
    return true;
  }
  function hole(index, name, skin, x, y, r, speed) {
    return { index, name, skin, x, y, r, start: r, speed, xp: 0, vx: 0, vy: 0, combo: 0,
      last: -10, state: "up", eaten: 0, hits: 0, ready: 0, dx: 0, dy: 0 };
  }
  function create(mode, index, skin = "blue", seed) {
    const map = generate(index, seed);
    const player = hole(0, "你", skin, map.spawn.x, map.spawn.y, 18, 178);
    const starts = [[170,170],[875,170],[850,726],[175,716]];
    const players = [player, ...(mode === "arena" ? OPPONENTS.map(([name, id, r, speed], i) =>
      hole(i + 1, name, id, ...starts[i], r, speed)) : [])];
    const goalTotal = map.objects.filter((o) => map.theme.goal.includes(o.kind)).length;
    return { ...map, index, mode, player, players, goalTotal, goal: Math.ceil(goalTotal * map.theme.pct), collected: 0,
      time: 0, limit: mode === "arena" ? DUEL_TIME : map.theme.limit, status: "live", events: [], paid: false,
      second: Math.ceil(mode === "arena" ? DUEL_TIME : map.theme.limit), troops: [], shake: 0 };
  }

  function edible(h, o) { return o.r <= h.r * 0.95; }
  function gain(run, h, xp, name, big = false) {
    if (h.state !== "up") return;
    h.xp += xp;
    h.r = Math.min(102, Math.sqrt(h.start ** 2 + h.xp * 11));
    h.eaten++;
    h.combo = run.time - h.last < 1.45 ? h.combo + 1 : 1;
    h.last = run.time;
    if (h !== run.player) return;
    if (run.mode === "classic" && run.theme.goal.includes(name)) run.collected++;
    run.events.push({ type: big ? "big" : "eat", combo: h.combo, x: h.x, y: h.y });
  }
  function swallow(run, object, by) {
    object.state = "fall"; object.by = by; object.age = 0;
    object.fromX = object.x; object.fromY = object.y;
    object.duration = object.index === undefined ? 0.30 + object.r * 0.006 : 0.48;
    run.troops.push(object);
  }
  function overlaps(h, o, dt) {
    const dx = o.x - h.x, dy = o.y - h.y;
    const d = Math.hypot(dx, dy), nx = d > 0.001 ? dx / d : 1, ny = d > 0.001 ? dy / d : 0;
    const reach = h.r * 0.69 + o.r * 0.75;
    if (d >= reach) return;
    const penetration = reach - d;
    o.wobble = Math.min(1, penetration / 10);
    if (o.anchored) {
      const correction = Math.min(penetration, 345 * dt);
      h.x -= nx * correction; h.y -= ny * correction;
    } else {
      o.vx += nx * Math.min(22, penetration * 2.6);
      o.vy += ny * Math.min(22, penetration * 2.6);
      h.x -= nx * Math.min(0.52, penetration * 0.075);
      h.y -= ny * Math.min(0.52, penetration * 0.075);
    }
  }
  const SHIELD_TIME = 8, HUNT_TIME = 20;
  function threat(run) {
    if (run.mode !== "arena" || run.player.state !== "up" || run.time < SHIELD_TIME) return null;
    const p = run.player;
    return run.players.slice(1).find((h) => h.state === "up" && h.r >= p.r * 1.22 && Math.hypot(h.x - p.x,h.y - p.y) < 140);
  }
  function steer(run, h) {
    let prey, danger, preyDist = Infinity, dangerDist = Infinity, target, cost = Infinity;
    for (const other of run.players) {
      if (other === h || other.state !== "up") continue;
      const d = Math.hypot(h.x - other.x, h.y - other.y);
      if ((other !== run.player || run.time >= HUNT_TIME) && h.r >= other.r * 1.22 && d < preyDist && d < 150) { prey = other; preyDist = d; }
      if (other.r >= h.r * 1.24 && d < dangerDist && d < 160) { danger = other; dangerDist = d; }
    }
    if (danger) {
      h.dx = h.x - danger.x; h.dy = h.y - danger.y;
      if (h.x < 55 || h.x > WORLD_W - 55) { h.dx = (WORLD_W / 2 - h.x) * 0.10; h.dy += h.y < 455 ? 70 : -70; }
      if (h.y < 55 || h.y > WORLD_H - 55) { h.dy = (WORLD_H / 2 - h.y) * 0.10; h.dx += h.x < 525 ? 70 : -70; }
    } else if (prey) {
      h.dx = prey.x - h.x + prey.vx * 0.14; h.dy = prey.y - h.y + prey.vy * 0.14;
    } else {
      for (const item of run.objects) {
        if (item.state !== "up" || !edible(h, item)) continue;
        const d = Math.hypot(item.x - h.x, item.y - h.y) / (1 + item.xp * 0.023);
        if (d < cost) { cost = d; target = item; }
      }
      h.dx = target ? target.x - h.x : Math.cos(run.time * 0.4 + h.index) * 70;
      h.dy = target ? target.y - h.y : Math.sin(run.time * 0.4 + h.index) * 70;
    }
    const norm = Math.hypot(h.dx, h.dy) || 1;
    h.dx /= norm; h.dy /= norm;
    h.ready = run.time + 0.12 + h.index * 0.009;
  }
  function move(run, h, dx, dy, dt) {
    if (h.state !== "up") return;
    const norm = Math.max(1, Math.hypot(dx, dy));
    const speed = h.speed / (1 + Math.max(0, h.r - 19) * 0.0028);
    const accel = Math.min(1, dt * 13);
    h.vx += (dx * speed / norm - h.vx) * accel; h.vy += (dy * speed / norm - h.vy) * accel;
    h.x += h.vx * dt; h.y += h.vy * dt;
    for (const o of run.objects) {
      if (o.state !== "up" || Math.abs(o.x - h.x) > h.r + o.r || Math.abs(o.y - h.y) > h.r + o.r) continue;
      if (edible(h, o)) {
        if (Math.hypot(o.x - h.x, o.y - h.y) <= h.r - o.r * 0.38) swallow(run, o, h);
      } else overlaps(h, o, dt);
    }
    h.x = clamp(h.x, 19, WORLD_W - 19); h.y = clamp(h.y, 19, WORLD_H - 19);
  }
  function duel(run) {
    for (let i = 0; i < run.players.length; i++) for (let j = i + 1; j < run.players.length; j++) {
      const a = run.players[i], b = run.players[j];
      if (a.state !== "up" || b.state !== "up") continue;
      const [big, small] = a.r >= b.r ? [a, b] : [b, a];
      const dx = small.x - big.x, dy = small.y - big.y, d = Math.hypot(dx, dy);
      const protectedPlayer = small === run.player && run.time < HUNT_TIME;
      if (!protectedPlayer && big.r >= small.r * 1.22 && d < big.r - small.r * 0.48) {
        small.outAt = run.time;
        swallow(run, small, big);
        if (small === run.player) run.events.push({ type: "out", name: big.name });
      } else if (d < (big.r + small.r) * 0.56 && d > 0.01) {
        const sep = Math.min(2, (big.r + small.r) * 0.56 - d);
        if (protectedPlayer || big.r < small.r * 1.22) {
          small.x += dx / d * sep;
          small.y += dy / d * sep;
          big.x -= dx / d * sep;
          big.y -= dy / d * sep;
        }
      }
    }
  }
  function step(run, dx = 0, dy = 0, dt = DT) {
    if (run.status !== "live") return;
    run.time = Math.min(run.limit, run.time + dt);
    move(run, run.player, dx, dy, dt);
    for (const ai of run.players.slice(1)) {
      if (ai.state !== "up") continue;
      if (run.time >= ai.ready) steer(run, ai);
      move(run, ai, ai.dx, ai.dy, dt);
    }
    if (run.mode === "arena") duel(run);
    for (const o of run.objects) {
      if (o.state !== "up") continue;
      o.wobble = Math.max(0, o.wobble - dt * 1.8);
      if (!o.anchored && (Math.abs(o.vx) > 0.03 || Math.abs(o.vy) > 0.03)) {
        o.x = clamp(o.x + o.vx * dt, o.r, WORLD_W - o.r);
        o.y = clamp(o.y + o.vy * dt, o.r, WORLD_H - o.r);
        o.vx *= 0.83; o.vy *= 0.83;
      }
    }
    let pending = 0;
    for (const item of run.troops) {
      item.age += dt;
      if (item.age < item.duration) run.troops[pending++] = item;
      else {
        item.state = "gone";
        const isHole = item.index !== undefined;
        gain(run, item.by, isHole ? 13 + Math.ceil(item.xp * 0.58) : item.xp,
          item.kind, isHole || item.r >= 23);
      }
    }
    run.troops.length = pending;
    const seconds = Math.ceil(run.limit - run.time - 1e-6);
    if (seconds !== run.second) {
      run.second = seconds;
      if (seconds >= 1 && seconds <= 10) run.events.push({ type: "tick" });
    }
    if (run.mode === "classic" && run.collected >= run.goal) run.status = "won";
    else if (run.time >= run.limit - 1e-8) run.status = run.mode === "arena" ? "rank" : "lost";
  }
  function ranking(run) {
    return [...run.players].sort((a, b) => b.r - a.r || b.xp - a.xp || a.index - b.index);
  }
  function settle(run, profile) {
    if (run.paid || run.status === "live") return 0;
    run.paid = true;
    const places = ranking(run);
    const rank = places.indexOf(run.player);
    const coins = Math.floor(run.player.eaten / 9) + (run.status === "won" ? 21 : run.status === "rank" ? (5 - rank) * 4 : 0);
    if (run.status === "won" && !profile.cleared.includes(run.index)) profile.cleared.push(run.index);
    profile.coins += coins;
    profile.best = Math.max(profile.best, Math.round(run.player.xp));
    return coins;
  }
  const api = { W, H, WORLD_W, WORLD_H, CELL, DUEL_TIME, DT, TYPES, THEMES, SKINS, generate, create,
    edible, step, ranking, settle, profileFrom, buy, makeObject, SHIELD_TIME, HUNT_TIME, threat };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.HoleSim = api;
})(globalThis);
