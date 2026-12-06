(function (root) {
  "use strict";

  const W = 390, H = 820, DT = 1 / 60, DURATION = 300, BOSS_TIME = 240, LIMIT = 1060;
  const HEROES = [
    { id: "chick", name: "露露", title: "小鸡斥候", weapon: "knife", cost: 0, color: "#ffda79" },
    { id: "bunny", name: "芽芽", title: "兔兔法师", weapon: "orb", cost: 55, color: "#eacbff" },
    { id: "fox", name: "栗栗", title: "狐狸游侠", weapon: "boomerang", cost: 95, color: "#ffab79" },
    { id: "frog", name: "点点", title: "青蛙雷师", weapon: "lightning", cost: 125, color: "#b8df9b" },
  ];
  const SKILLS = {
    knife: { name: "飞刀", desc: "朝最近的敌人掷出飞刀", color: "#f0a26d", evo: "星雨飞刃", pair: "power", max: 5 },
    orb: { name: "环绕法球", desc: "绕在身边，阻挡成群敌人", color: "#b58bea", evo: "月环守卫", pair: "shield", max: 5 },
    lightning: { name: "闪电链", desc: "跳跃攻击多个邻近目标", color: "#edc34d", evo: "雷步连锁", pair: "haste", max: 5 },
    fire: { name: "火圈", desc: "定期灼烧身边的敌人", color: "#f0806c", evo: "太阳结界", pair: "vigor", max: 5 },
    boomerang: { name: "回旋镖", desc: "飞出再折返，两段都能命中", color: "#67c9a9", evo: "回风大镖", pair: "magnet", max: 5 },
    shield: { name: "护盾", desc: "周期恢复护盾，挡下一击", color: "#8bbef8", max: 3 },
    haste: { name: "移速", desc: "走得更快，留出更多空间", color: "#7bcfa5", max: 3 },
    magnet: { name: "磁铁", desc: "远处宝石也会被吸过来", color: "#f79aa8", max: 3 },
    power: { name: "攻击", desc: "所有武器伤害提高", color: "#f5b27d", max: 3 },
    vigor: { name: "血量", desc: "增加生命上限并稍许恢复", color: "#f39693", max: 3 },
    heal: { name: "甜心补给", desc: "立即恢复 35 点生命", color: "#f39693" },
    coins: { name: "黄金松果", desc: "本局结算金币增加 12 枚", color: "#edc34d" },
    ward: { name: "暖风屏障", desc: "挡下下一次伤害", color: "#8bbef8" },
  };
  const WEAPONS = ["knife", "orb", "lightning", "fire", "boomerang"];
  const ENGINE_SKILLS = Object.keys(SKILLS).filter((id) => SKILLS[id].max);
  const CAMP = {
    power: { name: "勇气磨刀石", desc: "每级 +8% 初始攻击", price: 16 },
    vigor: { name: "野莓茶杯", desc: "每级 +12 初始生命", price: 14 },
    magnet: { name: "拾光铃铛", desc: "每级 +13 初始拾取范围", price: 12 },
  };
  const FOES = {
    slime: { hp: 9, speed: 40, r: 11, harm: 10, xp: 1 },
    ram: { hp: 23, speed: 44, r: 13, harm: 15, xp: 2 },
    witch: { hp: 24, speed: 34, r: 12, harm: 11, xp: 3 },
    mushroom: { hp: 31, speed: 38, r: 14, harm: 12, xp: 3 },
    sprout: { hp: 7, speed: 70, r: 7, harm: 6, xp: 1 },
    elite: { hp: 110, speed: 36, r: 20, harm: 19, xp: 9 },
    boss: { hp: 2100, speed: 41, r: 34, harm: 25, xp: 24 },
  };
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const tau = Math.PI * 2;

  class Pool {
    constructor() { this.items = []; this.free = []; }
    add(values) {
      const item = this.free.pop() || {};
      Object.assign(item, values, { alive: true });
      this.items.push(item);
      return item;
    }
    clean() {
      let length = 0;
      for (const item of this.items) {
        if (item.alive) this.items[length++] = item;
        else this.free.push(item);
      }
      this.items.length = length;
    }
  }

  class Grid {
    constructor() { this.cells = new Map(); this.free = []; }
    rebuild(items) {
      for (const bucket of this.cells.values()) {
        bucket.length = 0;
        this.free.push(bucket);
      }
      this.cells.clear();
      for (const item of items) {
        if (!item.alive) continue;
        const key = Math.floor(item.x / 44) * 256 + Math.floor(item.y / 44);
        let bucket = this.cells.get(key);
        if (!bucket) this.cells.set(key, bucket = this.free.pop() || []);
        bucket.push(item);
      }
    }
    near(x, y, r, work) {
      const left = Math.floor((x - r) / 44), right = Math.floor((x + r) / 44);
      const top = Math.floor((y - r) / 44), bottom = Math.floor((y + r) / 44);
      for (let cx = left; cx <= right; cx++) {
        for (let cy = top; cy <= bottom; cy++) {
          const bucket = this.cells.get(cx * 256 + cy);
          if (!bucket) continue;
          for (const item of bucket) if (item.alive && work(item) === false) return;
        }
      }
    }
  }

  function profileFrom(saved = {}) {
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) saved = {};
    const num = (value, max = Number.MAX_SAFE_INTEGER) => Number.isFinite(value)
      ? clamp(Math.floor(value), 0, max) : 0;
    const owned = Array.isArray(saved.unlocked) ? saved.unlocked : [];
    const unlocked = ["chick", ...HEROES.slice(1).filter((h) => owned.includes(h.id)).map((h) => h.id)];
    return { coins: num(saved.coins), best: num(saved.best, DURATION),
      perks: Object.fromEntries(Object.keys(CAMP).map((id) => [id, num(saved.perks?.[id], 5)])),
      unlocked, hero: unlocked.includes(saved.hero) ? saved.hero : "chick", mute: saved.mute === true };
  }

  function price(profile, id) { return CAMP[id].price + profile.perks[id] * 12; }

  function purchase(profile, id) {
    if (CAMP[id]) {
      if (profile.perks[id] >= 5 || profile.coins < price(profile, id)) return false;
      profile.coins -= price(profile, id);
      profile.perks[id]++;
      return true;
    }
    const hero = HEROES.find((item) => item.id === id);
    if (!hero) return false;
    if (!profile.unlocked.includes(id)) {
      if (profile.coins < hero.cost) return false;
      profile.coins -= hero.cost;
      profile.unlocked.push(id);
    }
    profile.hero = id;
    return true;
  }

  function rand(run) {
    let n = run.seed;
    n ^= n << 13; n ^= n >>> 17; n ^= n << 5;
    run.seed = n >>> 0;
    return run.seed / 4294967296;
  }

  function derive(run) {
    const r = run.ranks, p = run.player;
    p.maxHp = 90 + 12 * run.perks.vigor + 16 * r.vigor;
    p.speed = 124 * (1 + 0.15 * r.haste);
    p.pickup = 67 + 13 * run.perks.magnet + 25 * r.magnet;
    p.damage = 1 + 0.08 * run.perks.power + 0.19 * r.power;
    for (const id of WEAPONS) run.evolved[id] = r[id] === SKILLS[id].max && r[SKILLS[id].pair] >= 2;
  }

  function createRun(profile = profileFrom(), seed = Math.floor(Math.random() * 4294967296)) {
    const hero = HEROES.find((h) => h.id === profile.hero);
    const run = {
      seed: seed >>> 0 || 25931, status: "live", time: 0, wave: 1, level: 1, xp: 0, needed: 4,
      hero, perks: { ...profile.perks }, ranks: Object.fromEntries(ENGINE_SKILLS.map((id) => [id, 0])),
      evolved: {}, cooldown: { knife: 0.06, orb: 0, lightning: 0.2, fire: 0.22, boomerang: 0.08 },
      player: { x: 0, y: 0, facing: 1, hp: 90, maxHp: 90, hitAt: -5, flash: 0,
        shield: false, shieldAt: 0, pickup: 67, damage: 1, speed: 124 },
      foes: new Pool(), bolts: new Pool(), hostile: new Pool(), gems: new Pool(), loot: new Pool(),
      fx: new Pool(), numbers: new Pool(), grid: new Grid(),
      events: [], options: [], slow: 0, scaledSpawn: 0, spawnId: 0, serial: 1, separationPhase: 0, kills: 0, lootCoins: 0,
      boss: null, bossDefeated: false, magnetUntil: 0, nextElite: 46, nextSupply: 22, settled: false,
    };
    run.ranks[hero.weapon] = 1;
    derive(run);
    run.player.hp = run.player.maxHp;
    for (const angle of [0.3, 1.8, 3.4, 5.2]) spawnFoe(run, "slime", Math.cos(angle) * 78, Math.sin(angle) * 78);
    return run;
  }

  function spawnFoe(run, kind, x, y) {
    if (run.foes.items.length >= 540) return null;
    const stats = FOES[kind];
    const scale = kind === "boss" ? 1 : 1 + (run.wave - 1) * 0.22;
    return run.foes.add({ id: run.serial++, kind, x: clamp(x, -LIMIT, LIMIT), y: clamp(y, -LIMIT, LIMIT),
      hp: stats.hp * scale, maxHp: stats.hp * scale, speed: stats.speed * (1 + (run.wave - 1) * 0.09),
      r: stats.r, harm: stats.harm, xp: stats.xp, flash: 0, orbAt: 0, knockX: 0, knockY: 0,
      cast: run.time + 0.6 + rand(run) * 1.8, burstEnd: 0, chargeX: 0, chargeY: 0, tell: 0, facing: 1 });
  }

  function spawnRing(run, kind, radius = 236) {
    const angle = (run.spawnId++ * 2.39996 + rand(run) * 0.7) % tau;
    return spawnFoe(run, kind, run.player.x + Math.cos(angle) * radius, run.player.y + Math.sin(angle) * radius);
  }

  function wave(run, dt) {
    run.wave = Math.min(5, 1 + Math.floor(run.time / 60));
    const within = run.time % 60;
    const rate = run.time < 12 ? 2.0 : 2.8 + (run.wave - 1) * 2.35 + within * 0.034;
    run.scaledSpawn += dt * rate;
    while (run.scaledSpawn >= 1) {
      run.scaledSpawn--;
      const roll = rand(run);
      let kind = "slime";
      if (run.time >= 30 && roll < 0.21) kind = "ram";
      if (run.time >= 70 && roll >= 0.21 && roll < 0.39) kind = "witch";
      if (run.time >= 112 && roll >= 0.39 && roll < 0.58) kind = "mushroom";
      spawnRing(run, kind, run.time < 14 ? 125 + rand(run) * 25 : 222 + rand(run) * 52);
    }
    if (run.time >= run.nextElite) {
      run.nextElite += 42;
      spawnRing(run, "elite", 186);
      run.events.push({ type: "elite" });
    }
    if (run.time >= run.nextSupply) {
      const n = Math.floor(run.nextSupply / 22);
      run.nextSupply += 22;
      const angle = rand(run) * tau;
      addLoot(run, n % 3 === 0 ? "chest" : n % 3 === 1 ? "heart" : "magnet",
        run.player.x + Math.cos(angle) * 126, run.player.y + Math.sin(angle) * 126);
    }
    if (run.time >= BOSS_TIME && !run.boss && !run.bossDefeated) {
      if (run.foes.items.length >= 540) {
        const replace = run.foes.items.find((e) => e.alive && e.kind === "slime");
        if (replace) { replace.alive = false; run.foes.clean(); }
      }
      run.boss = spawnRing(run, "boss", 137);
      if (run.boss) run.events.push({ type: "boss" });
    }
  }

  function spark(run, x, y, color, count, ring = 0) {
    if (ring && run.fx.items.length < 380) run.fx.add({ kind: "ring", x, y, color, r: ring, age: 0, life: 0.34, vx: 0, vy: 0 });
    for (let i = 0; i < count && run.fx.items.length < 380; i++) {
      const angle = rand(run) * tau;
      const speed = 24 + rand(run) * 108;
      run.fx.add({ kind: "dot", x, y, color, r: 1.5 + rand(run) * 2.3, age: 0, life: 0.23 + rand(run) * 0.23,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed });
    }
  }

  function gem(run, x, y, value) {
    if (run.gems.items.length >= 650) {
      let closest = run.gems.items[0], distance = Infinity;
      for (const item of run.gems.items) {
        const d = (item.x - x) ** 2 + (item.y - y) ** 2;
        if (d < distance) { distance = d; closest = item; }
      }
      closest.value += value;
    } else run.gems.add({ x, y, value });
  }

  function addLoot(run, kind, x, y) {
    return run.loot.add({ kind, x: clamp(x, -LIMIT, LIMIT), y: clamp(y, -LIMIT, LIMIT), expires: run.time + 44 });
  }

  function hurt(run, target, damage, x, y, color) {
    if (!target.alive) return;
    const dealt = Math.round(damage * run.player.damage);
    target.hp -= dealt;
    target.flash = 0.083;
    const dx = target.x - x, dy = target.y - y, dist = Math.hypot(dx, dy) || 1;
    const knock = target.kind === "boss" ? 13 : 121;
    target.knockX = dx / dist * knock;
    target.knockY = dy / dist * knock;
    if (run.numbers.items.length < 95)
      run.numbers.add({ x: target.x, y: target.y - target.r - 3, text: String(dealt), life: 0.46, age: 0, color });
    if (target.hp > 0) return;
    target.alive = false;
    run.kills++;
    gem(run, target.x, target.y, target.xp);
    if (target.kind === "mushroom") {
      spawnFoe(run, "sprout", target.x - 12, target.y + 5);
      spawnFoe(run, "sprout", target.x + 12, target.y - 5);
    }
    if (target.kind === "elite" || target.kind === "boss") {
      addLoot(run, "chest", target.x, target.y);
      run.events.push({ type: "burst" });
    } else if (run.kills % 11 === 0) run.events.push({ type: "hit" });
    if (target.kind === "boss") {
      run.bossDefeated = true;
      run.boss = null;
      run.events.push({ type: "boss-down" });
    }
    spark(run, target.x, target.y, color, target.r >= 18 ? 12 : 4, target.r >= 18 ? target.r * 2.3 : 0);
  }

  function takeDamage(run, harm, x, y) {
    const p = run.player;
    if (run.time - p.hitAt < 0.58) return;
    p.hitAt = run.time;
    if (p.shield) {
      p.shield = false;
      p.shieldAt = run.time + Math.max(4, 13 - run.ranks.shield * 2.1);
    } else {
      p.hp = Math.max(0, p.hp - harm);
      const dx = p.x - x, dy = p.y - y, dist = Math.hypot(dx, dy) || 1;
      p.x = clamp(p.x + dx / dist * 14, -LIMIT, LIMIT);
      p.y = clamp(p.y + dy / dist * 14, -LIMIT, LIMIT);
      p.flash = 0.19;
    }
    spark(run, p.x, p.y, "#ffd991", 6, 25);
    run.events.push({ type: "hurt" });
  }

  function enemyShot(run, e, angle, speed) {
    if (run.hostile.items.length >= 130) return;
    run.hostile.add({ x: e.x, y: e.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      harm: e.kind === "boss" ? 13 : 9, life: 4 });
  }

  function moveFoes(run, dt) {
    const p = run.player, foes = run.foes.items;
    for (const e of foes) {
      if (!e.alive) continue;
      const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy) || 1;
      let vx = dx / dist * e.speed, vy = dy / dist * e.speed;
      e.facing = dx < 0 ? -1 : 1;
      if (e.kind === "ram") {
        if (!e.tell && run.time >= e.cast && dist < 168) {
          e.tell = run.time + 0.53;
          e.chargeX = dx / dist; e.chargeY = dy / dist;
        }
        if (e.tell) {
          if (run.time < e.tell) vx = vy = 0;
          else {
            e.tell = 0; e.burstEnd = run.time + 0.45; e.cast = run.time + 3.4;
          }
        }
        if (run.time < e.burstEnd) { vx = e.chargeX * 232; vy = e.chargeY * 232; }
      } else if (e.kind === "witch") {
        const retreat = dist < 112 ? -0.72 : dist < 156 ? 0.16 : 1;
        vx *= retreat; vy *= retreat;
        if (run.time >= e.cast && dist < 236) {
          e.cast = run.time + 2.7 + rand(run);
          enemyShot(run, e, Math.atan2(dy, dx), 107);
        }
      } else if (e.kind === "boss" && run.time >= e.cast) {
        e.cast = run.time + 2.75;
        const angle = Math.atan2(dy, dx);
        for (let i = -2; i <= 2; i++) enemyShot(run, e, angle + i * 0.28, 142);
        spark(run, e.x, e.y, "#ef9eab", 6, 49);
      }
      e.x = clamp(e.x + (vx + e.knockX) * dt, -LIMIT, LIMIT);
      e.y = clamp(e.y + (vy + e.knockY) * dt, -LIMIT, LIMIT);
      e.knockX *= 0.82; e.knockY *= 0.82;
      e.flash = Math.max(0, e.flash - dt);
    }
    run.grid.rebuild(foes);
    const phase = run.separationPhase++ & 3;
    for (const a of foes) {
      if (!a.alive) continue;
      if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < (a.r + 9) ** 2) takeDamage(run, a.harm, a.x, a.y);
      if (foes.length > 200 && (a.id & 3) !== phase) continue;
      let count = 0;
      run.grid.near(a.x, a.y, a.r + 32, (b) => {
        if (b.id <= a.id) return;
        const dx = b.x - a.x, dy = b.y - a.y, range = (a.r + b.r) * 0.88;
        const square = dx * dx + dy * dy;
        if (square >= range * range) return;
        const d = Math.sqrt(square);
        const shift = Math.min(foes.length > 200 ? 2.5 : 1.25, (range - d) * 0.24);
        const nx = d > 1e-5 ? dx / d : (a.id % 2 ? 1 : -1);
        const ny = d > 1e-5 ? dy / d : 0;
        const aWeight = a.kind === "boss" ? 0.18 : 1;
        const bWeight = b.kind === "boss" ? 0.18 : 1;
        a.x = clamp(a.x - nx * shift * aWeight, -LIMIT, LIMIT);
        a.y = clamp(a.y - ny * shift * aWeight, -LIMIT, LIMIT);
        b.x = clamp(b.x + nx * shift * bWeight, -LIMIT, LIMIT);
        b.y = clamp(b.y + ny * shift * bWeight, -LIMIT, LIMIT);
        if (++count >= 12) return false;
      });
    }
  }

  function nearest(run, x, y, range, exclude) {
    let best = null, min = range * range;
    run.grid.near(x, y, range, (e) => {
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < min && !exclude?.includes(e.id)) { best = e; min = d; }
    });
    return best;
  }

  function projectile(run, kind, angle, speed, damage, life, pierce) {
    const p = run.player;
    if (run.bolts.items.length >= 155) return;
    const tail = run.bolts.add({ kind, x: p.x, y: p.y, vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed, damage, life, age: 0, pierce, returned: false });
    (tail.hitIds ??= []).length = 0;
  }

  function orbs(run, visit) {
    const rank = run.ranks.orb;
    if (!rank) return;
    const count = 1 + Math.floor(rank / 2) + (run.evolved.orb ? 2 : 0);
    const radius = 46 + rank * 3 + (run.evolved.orb ? 14 : 0);
    for (let i = 0; i < count; i++) {
      const angle = run.time * (2.9 + rank * 0.24) + i * tau / count;
      visit(run.player.x + Math.cos(angle) * radius, run.player.y + Math.sin(angle) * radius);
    }
  }

  function fireWeapons(run) {
    const p = run.player;
    for (const id of WEAPONS) {
      const level = run.ranks[id], evolved = run.evolved[id];
      if (!level || id === "orb" || run.time < run.cooldown[id]) continue;
      const target = id === "fire" ? null : nearest(run, p.x, p.y, id === "lightning" ? 235 : 300);
      if (!target && id !== "fire") continue;
      const angle = target ? Math.atan2(target.y - p.y, target.x - p.x) : 0;
      if (id === "knife") {
        const count = evolved ? 6 : 1 + Math.floor((level - 1) / 2);
        for (let i = 0; i < count; i++)
          projectile(run, id, angle + (i - (count - 1) / 2) * 0.19, 345, 11 + level * 5 + (evolved ? 10 : 0), 0.89, evolved ? 5 : 1 + Math.floor(level / 3));
        run.cooldown[id] = run.time + Math.max(0.26, 0.66 - level * 0.064);
      } else if (id === "boomerang") {
        for (let i = 0; i < (evolved ? 3 : 1 + Math.floor(level / 3)); i++)
          projectile(run, id, angle + (i - (evolved ? 1 : 0)) * 0.25, 243, 14 + level * 5, 1.48, 28);
        run.cooldown[id] = run.time + 1.56 - level * 0.102;
      } else if (id === "lightning") {
        const hit = [];
        let e = target, x = p.x, y = p.y;
        for (let i = 0; e && i < level + (evolved ? 5 : 1); i++) {
          hit.push(e.id);
          if (run.fx.items.length < 380)
            run.fx.add({ kind: "arc", x, y, x2: e.x, y2: e.y, life: 0.21, age: 0, vx: 0, vy: 0, color: SKILLS[id].color });
          hurt(run, e, 11 + level * 6 + (evolved ? 9 : 0), x, y, SKILLS[id].color);
          x = e.x; y = e.y;
          e = nearest(run, x, y, evolved ? 142 : 83, hit);
        }
        run.cooldown[id] = run.time + (evolved ? 0.83 : 1.64 - level * 0.09);
      } else {
        const range = 42 + level * 11 + (evolved ? 39 : 0);
        run.grid.near(p.x, p.y, range + 34, (e) => {
          if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 <= (range + e.r) ** 2)
            hurt(run, e, 8 + level * 5 + (evolved ? 12 : 0), p.x, p.y, SKILLS[id].color);
        });
        spark(run, p.x, p.y, SKILLS[id].color, 6, range);
        run.cooldown[id] = run.time + (evolved ? 0.58 : 1.38 - level * 0.101);
      }
    }
    orbs(run, (x, y) => {
      run.grid.near(x, y, 48, (e) => {
        if (run.time >= e.orbAt && (e.x - x) ** 2 + (e.y - y) ** 2 < (e.r + (run.evolved.orb ? 14 : 9)) ** 2) {
          e.orbAt = run.time + (run.evolved.orb ? 0.19 : 0.35);
          hurt(run, e, 8 + run.ranks.orb * 6, p.x, p.y, SKILLS.orb.color);
        }
      });
    });
  }

  function bolts(run, dt) {
    const p = run.player;
    for (const shot of run.bolts.items) {
      shot.age += dt;
      if (shot.age >= shot.life) { shot.alive = false; continue; }
      if (shot.kind === "boomerang" && shot.age > 0.53) {
        if (!shot.returned) { shot.returned = true; shot.hitIds.length = 0; }
        const dx = p.x - shot.x, dy = p.y - shot.y, d = Math.hypot(dx, dy);
        if (d < 10) { shot.alive = false; continue; }
        shot.vx = dx / d * 294; shot.vy = dy / d * 294;
      }
      shot.x += shot.vx * dt; shot.y += shot.vy * dt;
      const radius = shot.kind === "knife" ? 5 : run.evolved.boomerang ? 13 : 8;
      run.grid.near(shot.x, shot.y, radius + 36, (e) => {
        if (!shot.hitIds.includes(e.id) && (e.x - shot.x) ** 2 + (e.y - shot.y) ** 2 <= (e.r + radius) ** 2) {
          shot.hitIds.push(e.id);
          hurt(run, e, shot.damage, p.x, p.y, SKILLS[shot.kind].color);
          if (--shot.pierce <= 0) { shot.alive = false; return false; }
        }
      });
    }
    for (const b of run.hostile.items) {
      b.life -= dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if ((p.x - b.x) ** 2 + (p.y - b.y) ** 2 < 15 ** 2) {
        takeDamage(run, b.harm, b.x, b.y);
        b.alive = false;
      } else if (b.life <= 0) b.alive = false;
    }
  }

  function collect(run, dt) {
    const p = run.player;
    for (const g of run.gems.items) {
      const dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy);
      if (d < 14) { run.xp += g.value; g.alive = false; }
      else if (d < p.pickup || run.time < run.magnetUntil) {
        const speed = Math.min(d, (run.time < run.magnetUntil ? 460 : 254) * dt);
        g.x += dx / d * speed; g.y += dy / d * speed;
      }
    }
    for (const item of run.loot.items) {
      if (run.time >= item.expires) { item.alive = false; continue; }
      if ((p.x - item.x) ** 2 + (p.y - item.y) ** 2 >= 25 ** 2) continue;
      item.alive = false;
      if (item.kind === "heart") p.hp = Math.min(p.maxHp, p.hp + 36);
      if (item.kind === "magnet") run.magnetUntil = run.time + 4;
      if (item.kind === "chest") { run.lootCoins += 11; run.xp += 7; }
      run.events.push({ type: item.kind });
      spark(run, item.x, item.y, "#fff1a4", 9, 32);
    }
  }

  function offer(run) {
    const choices = ENGINE_SKILLS.filter((id) => run.ranks[id] < SKILLS[id].max);
    run.xp -= run.needed;
    run.level++;
    run.needed = 4 + Math.floor((run.level - 1) * 2.5);
    if (!choices.length) {
      const heal = Math.min(12, run.player.maxHp - run.player.hp);
      run.player.hp += heal;
      run.lootCoins += 12;
      run.events.push({ type: "supply", heal });
      return;
    }
    for (let i = choices.length - 1; i > 0; i--) {
      const j = Math.floor(rand(run) * (i + 1));
      [choices[i], choices[j]] = [choices[j], choices[i]];
    }
    const owned = choices.find((id) => WEAPONS.includes(id) && run.ranks[id]);
    if (owned) choices.splice(0, 0, ...choices.splice(choices.indexOf(owned), 1));
    run.options = choices.concat("heal", "coins", "ward").slice(0, 3);
    run.status = "slow";
    run.slow = 0.1;
    run.events.push({ type: "level" });
  }

  function choose(run, index) {
    if (run.status !== "choice" || !run.options[index]) return null;
    const id = run.options[index];
    const previous = { ...run.evolved };
    if (id === "heal") run.player.hp = Math.min(run.player.maxHp, run.player.hp + 35);
    else if (id === "coins") run.lootCoins += 12;
    else if (id === "ward") run.player.shield = true;
    else run.ranks[id]++;
    derive(run);
    if (id === "vigor") run.player.hp = Math.min(run.player.maxHp, run.player.hp + 17);
    if (id === "shield") run.player.shield = true;
    for (const weapon of WEAPONS) {
      if (run.evolved[weapon] && !previous[weapon]) run.events.push({ type: "evolve", id: weapon });
    }
    run.options = [];
    run.status = "live";
    return id;
  }

  function step(run, inputX = 0, inputY = 0, dt = DT) {
    if (run.status !== "live" && run.status !== "slow") return;
    const p = run.player;
    run.time = Math.min(DURATION, run.time + dt);
    const norm = Math.max(1, Math.hypot(inputX, inputY));
    p.x = clamp(p.x + inputX / norm * p.speed * dt, -LIMIT, LIMIT);
    p.y = clamp(p.y + inputY / norm * p.speed * dt, -LIMIT, LIMIT);
    if (Math.abs(inputX) > 0.08) p.facing = inputX < 0 ? -1 : 1;
    p.flash = Math.max(0, p.flash - dt);
    if (run.ranks.shield && !p.shield && run.time >= p.shieldAt) p.shield = true;
    wave(run, dt);
    moveFoes(run, dt);
    fireWeapons(run);
    bolts(run, dt);
    collect(run, dt);
    for (const f of run.fx.items) { f.x += f.vx * dt; f.y += f.vy * dt; f.age += dt; if (f.age >= f.life) f.alive = false; }
    for (const n of run.numbers.items) { n.y -= 29 * dt; n.age += dt; if (n.age >= n.life) n.alive = false; }
    for (const pool of [run.foes, run.bolts, run.hostile, run.gems, run.loot, run.fx, run.numbers]) pool.clean();
    if (p.hp <= 0 || run.time >= DURATION - 1e-8) {
      run.status = p.hp > 0 && run.bossDefeated ? "won" : "lost";
      run.events.push({ type: "result" });
    } else if (run.status === "slow") {
      run.slow -= dt;
      if (run.slow <= 0) run.status = "choice";
    } else if (run.xp >= run.needed) offer(run);
  }

  function settle(run, profile) {
    if (run.settled || (run.status !== "won" && run.status !== "lost")) return null;
    run.settled = true;
    const coins = Math.floor(run.kills / 6) + Math.floor(run.time / 12) + run.lootCoins + (run.status === "won" ? 45 : 0);
    profile.coins += coins;
    profile.best = Math.max(profile.best, Math.floor(run.time));
    return coins;
  }

  const api = { W, H, DT, DURATION, BOSS_TIME, LIMIT, HEROES, SKILLS, CAMP, WEAPONS, FOES,
    profileFrom, price, purchase, createRun, step, choose, settle, orbs, spawnFoe, addLoot };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TinySim = api;
})(globalThis);
