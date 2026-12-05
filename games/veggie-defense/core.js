(function (root) {
  "use strict";
  const W = 390, H = 820, LEVELS = 15, LIFE = 15, DT = 1/30;
  const TOWERS = {
    pea:{ name:"豌豆机枪", price:54, range:94, rate:.42, damage:13, color:"#60a87e", desc:"快速单体 · 对空" },
    onion:{ name:"洋葱冰手", price:53, range:99, rate:1.15, damage:8, color:"#ae83c4", desc:"减速 · 对空" },
    chili:{ name:"辣椒火盆", price:78, range:80, rate:.92, damage:11, color:"#d37473", desc:"范围灼烧 · 对地" },
    corn:{ name:"玉米火炮", price:90, range:124, rate:1.28, damage:27, color:"#d7a150", desc:"落点溅射 · 对地" },
    fungi:{ name:"蘑菇法师", price:84, range:111, rate:.94, damage:22, color:"#9588d0", desc:"贯穿与破甲 · 对空" },
  };
  const PESTS = {
    grub:{ name:"毛毛虫", hp:90, speed:38, gold:8, color:"#91b677", damage:1 },
    fast:{ name:"疾风蚁", hp:69, speed:64, gold:8, color:"#d28c70", damage:1 },
    armor:{ name:"铁甲虫", hp:197, speed:31, gold:14, color:"#877cae", armor:.52, damage:2 },
    air:{ name:"飞蛾", hp:97, speed:57, gold:11, color:"#86bad0", air:true, damage:1 },
    split:{ name:"分裂瓢虫", hp:156, speed:38, gold:13, color:"#d77c89", damage:2 },
    medic:{ name:"花蜜蜂医", hp:125, speed:41, gold:14, color:"#ddb24d", damage:2 },
    boss:{ name:"铁冠虫王", hp:840, speed:27, gold:44, color:"#815d9b", armor:.29, damage:5 },
    mini:{ name:"小瓢虫", hp:40, speed:55, gold:2, color:"#ec9e92", damage:1 },
  };
  const SKILLS = {
    frost:{ name:"全园冰冻", time:29 },
    meteor:{ name:"天降陨石", time:24, range:79 },
  };
  const NAMES = ["晨露小径","生菜回廊","豌豆桥","洋葱水渠","金玉岔道","兔子田埂","双溪苗圃","辣椒岗","蘑菇石庭","夕照沟渠","麦芽荒地","三风路口","月光田畦","萤火暗径","丰收要塞"];
  const PALETTES = [
    ["#cce5b5","#b4d7a7","#a0c797","#90b68b","#f0d2a0","#bc9a77"],
    ["#c1e2bc","#aad2bd","#90bfae","#83ad9e","#e9d2aa","#b3967e"],
    ["#d9e4b2","#cbd49e","#b2c690","#a4af82","#efcb9b","#bd8e71"],
    ["#d5cee3","#bebbd9","#a4a9ce","#9f9abf","#e6c4b4","#ab8c9e"],
    ["#beccd9","#a9bbc8","#8faebb","#8998a9","#dfc7ac","#9e8b88"],
  ];
  const T = [
    [[[105,115],[105,244],[285,244],[285,421],[104,421],[104,537],[194,537],[194,625]]],
    [[[68,115],[68,208],[306,208],[306,307],[130,307],[130,472],[273,472],[273,551],[194,551],[194,625]]],
    [[[78,115],[78,224],[190,224],[190,330],[290,330],[290,491],[194,491],[194,625]],
      [[315,115],[315,224],[190,224],[190,330],[290,330],[290,491],[194,491],[194,625]]],
    [[[193,115],[193,202],[79,202],[79,391],[193,391],[193,468],[288,468],[288,547],[194,547],[194,625]],
      [[193,115],[193,202],[310,202],[310,391],[193,391],[193,468],[288,468],[288,547],[194,547],[194,625]]],
    [[[80,115],[80,271],[190,271],[190,391],[93,391],[93,508],[194,508],[194,625]],
      [[310,115],[310,225],[263,225],[263,330],[190,330],[190,391],[93,391],[93,508],[194,508],[194,625]],
      [[190,115],[190,391],[285,391],[285,508],[194,508],[194,625]]],
  ];
  const clamp = (v,a,b) => Math.min(b,Math.max(a,v));
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  function toPath(points) {
    let total = 0;
    const sections = points.slice(1).map(([x,y],i) => {
      const [sx,sy] = points[i], length = Math.hypot(x-sx,y-sy), from = total;
      total += length;
      return { sx,sy,x,y,from,length };
    });
    return { points,sections,total };
  }
  function position(path,progress) {
    const seg = path.sections.find((s) => progress < s.from+s.length) ?? path.sections.at(-1);
    const t = clamp((progress-seg.from)/seg.length,0,1);
    return { x:seg.sx+(seg.x-seg.sx)*t,y:seg.sy+(seg.y-seg.sy)*t };
  }
  function distSegment(x,y,s) {
    const dx = s.x-s.sx,dy = s.y-s.sy,t = clamp(((x-s.sx)*dx+(y-s.sy)*dy)/(s.length*s.length),0,1);
    return Math.hypot(x-s.sx-t*dx,y-s.sy-t*dy);
  }
  function generate(number) {
    const n = clamp(Math.floor(number),1,LEVELS);
    const group = Math.floor((n-1)/3), v = (n-1)%3;
    const px = new Map(), py = new Map();
    const paths = T[group].map((points) => toPath(points.map(([x,y]) => {
      if (!px.has(x)) px.set(x,x === 194 ? x : v === 1 ? 390-x : v === 2 ? x+(x < 194 ? 13 : -14) : x);
      if (!py.has(y)) py.set(y,v === 2 && y > 130 && y < 600 ? y+(y < 360 ? 12 : -14) : y);
      return [px.get(x),py.get(y)];
    })));
    const pads = [];
    const segs = paths.flatMap((path) => path.sections);
    for (let y = 158; y <= 587; y += 48) for (let x = 37; x <= 358; x += 53) {
      const xx = x+(Math.floor(y/48)%2 ? 7 : -4);
      const edge = Math.min(...segs.map((s) => distSegment(xx,y,s)));
      if (edge >= 32 && edge <= 77 && (y < 558 || Math.abs(xx-194) > 65)) pads.push({ x:xx,y });
    }
    const waves = [];
    const max = 4 + Math.floor((n-1)/5);
    for (let wave = 0; wave < max; wave++) {
      const add = 8 + wave*2 + Math.floor((n-1)/3), entries = [];
      for (let i = 0; i < add; i++) {
        let type = (i+wave) % 4 === 2 ? "fast" : "grub";
        if ((wave >= 1 || n >= 9) && i%6 === 3) type = "armor";
        if ((wave >= 2 || n >= 6) && (i+wave)%7 === 5) type = "air";
        if ((wave >= 2 || n >= 7) && i%7 === 1) type = "split";
        if ((wave >= 3 || n >= 11) && i%9 === 6) type = "medic";
        if (wave === max-1 && (i === Math.floor(add*.68) || n >= 13 && i === add-1)) type = "boss";
        const path = (i+wave*(group === 2 ? 1 : 2) + Math.floor(i/3)) % paths.length;
        entries.push({ type,path,at:i*Math.max(.41,.86-.023*n-.045*wave) });
      }
      waves.push(entries);
    }
    return { n,name:NAMES[n-1],palette:PALETTES[group],paths,pads,waves,cash:154+group*26,
      hpScale:0.78+n*.047 };
  }
  function create(n) {
    const level = generate(n);
    return { level, towers:level.pads.map(() => null), pests:[], queue:[], events:[], time:0, wave:0,
      nextAt:null, life:LIFE, cash:level.cash, cooldown:{ frost:0,meteor:0 }, state:"play", kills:0 };
  }
  function stats(tower) {
    const b = TOWERS[tower.type], n = tower.rank-1;
    return { range:b.range+n*9, damage:b.damage*(1+n*.52), rate:b.rate*(1-n*.09) };
  }
  function upgradePrice(tower) { return Math.floor(TOWERS[tower.type].price*(.78+(tower.rank-1)*.45)); }
  function build(run,pad,type) {
    const data = TOWERS[type];
    if (run.state !== "play" || !run.level.pads[pad] || run.towers[pad] || !data || data.price > run.cash) return false;
    run.cash -= data.price;
    run.towers[pad] = { ...run.level.pads[pad], type, rank:1, invested:data.price, ready:0 };
    run.events.push({ type:"build",pad });
    return true;
  }
  function upgrade(run,pad) {
    const t = run.towers[pad];
    if (run.state !== "play" || !t || t.rank >= 3 || upgradePrice(t) > run.cash) return false;
    const price = upgradePrice(t);
    run.cash -= price; t.invested += price; t.rank++;
    run.events.push({ type:"build",pad });
    return true;
  }
  function sell(run,pad) {
    const t = run.towers[pad];
    if (run.state !== "play" || !t) return false;
    run.cash += Math.floor(t.invested*.65); run.towers[pad] = null;
    return true;
  }
  function bonus(run) { return run.nextAt === null ? 0 : Math.max(0,Math.ceil((run.nextAt-run.time)*1.35)); }
  function call(run,early = true) {
    if (run.state !== "play" || run.wave >= run.level.waves.length || run.nextAt === null && run.wave > 0) return false;
    const coins = early ? bonus(run) : 0;
    run.cash += coins;
    run.queue.push(...run.level.waves[run.wave++].map((p) => ({ ...p,when:run.time+p.at })));
    run.events.push({ type:"wave",coins });
    run.nextAt = null;
    return true;
  }
  function spawn(run,type,lane,progress = 0) {
    const d = PESTS[type], p = run.level.paths[lane], hp = d.hp*run.level.hpScale;
    const unit = { ...position(p,progress), type,lane,progress,hp,max:hp,slow:0,frost:0,burn:0,burnPower:0,heal:run.time+1.2 };
    run.pests.push(unit);
    return unit;
  }
  function hit(run,e,amount,pierce = false,flash = true) {
    if (e.hp <= 0) return;
    const damage = amount*(pierce ? 1 : (1-(PESTS[e.type].armor ?? 0)));
    e.hp -= damage;
    if (flash) run.events.push({ type:"damage",x:e.x,y:e.y,n:Math.round(damage) });
    if (e.hp > 0) return;
    run.kills++; run.cash += PESTS[e.type].gold;
    run.events.push({ type:"coin",x:e.x,y:e.y,n:PESTS[e.type].gold });
    if (e.type === "split") {
      spawn(run,"mini",e.lane,e.progress);
      spawn(run,"mini",e.lane,Math.max(0,e.progress-17));
    }
  }
  function cast(run,id,x = 194,y = 370) {
    if (run.state !== "play" || !SKILLS[id] || run.cooldown[id] > run.time || !run.pests.some((e) => e.hp > 0)) return false;
    run.cooldown[id] = run.time+SKILLS[id].time;
    if (id === "frost") {
      for (const e of run.pests) e.frost = run.time+(e.type === "boss" ? 2.1 : 3.6);
    } else {
      for (const e of run.pests.slice()) if (distance(e,{ x,y }) <= SKILLS.meteor.range) hit(run,e,188,true);
    }
    run.events.push({ type:id,x,y }); return true;
  }
  function attack(run,t) {
    const s = stats(t), e = run.pests.filter((p) => p.hp > 0 && distance(p,t) <= s.range &&
      (!PESTS[p.type].air || t.type !== "chili" && t.type !== "corn"))
      .sort((a,b) => (run.level.paths[a.lane].total-a.progress)-(run.level.paths[b.lane].total-b.progress))[0];
    if (!e) return;
    t.ready = run.time+s.rate;
    run.events.push({ type:"shot",tower:t.type,x:t.x,y:t.y,tx:e.x,ty:e.y });
    if (t.type === "pea") hit(run,e,s.damage);
    else if (t.type === "onion") {
      e.slow = run.time+2.2+(t.rank-1)*.38;
      hit(run,e,s.damage,true);
    } else if (t.type === "chili" || t.type === "corn") {
      for (const p of run.pests.slice()) {
        if (p.hp <= 0 || PESTS[p.type].air || distance(p,t.type === "chili" ? t : e) > (t.type === "chili" ? s.range : 52)) continue;
        if (t.type === "chili") { p.burn = run.time+2.25; p.burnPower = s.damage*1.1; }
        hit(run,p,s.damage,t.type === "chili");
      }
    } else {
      const length = distance(t,e) || 1, dx = (e.x-t.x)/length,dy = (e.y-t.y)/length;
      for (const p of run.pests.slice()) {
        const ux = p.x-t.x, uy = p.y-t.y,along = ux*dx+uy*dy;
        if (p === e || (along >= 0 && along <= s.range && Math.abs(ux*dy-uy*dx) <= 20)) hit(run,p,s.damage,true);
      }
    }
  }
  function step(run,dt = DT) {
    if (run.state !== "play" || !run.wave) return;
    run.time += dt;
    run.queue = run.queue.filter((q) => {
      if (q.when > run.time) return true;
      spawn(run,q.type,q.path);
      return false;
    });
    if (!run.queue.length && run.nextAt === null && run.wave < run.level.waves.length) run.nextAt = run.time+8;
    if (run.nextAt !== null && run.time >= run.nextAt) call(run,false);
    for (const t of run.towers) if (t && t.ready <= run.time) attack(run,t);
    for (const e of run.pests.slice()) {
      if (e.hp <= 0) continue;
      if (e.burn > run.time) hit(run,e,e.burnPower*dt,true,false);
      if (e.hp <= 0 || e.frost > run.time) continue;
      if (e.type === "medic" && e.heal <= run.time) {
        e.heal = run.time+1.45;
        for (const other of run.pests) if (other !== e && other.hp > 0 && distance(e,other) < 63) {
          other.hp = Math.min(other.max,other.hp+other.max*.105);
        }
        run.events.push({ type:"heal",x:e.x,y:e.y });
      }
      const p = run.level.paths[e.lane];
      e.progress += PESTS[e.type].speed*(e.slow > run.time ? e.type === "boss" ? .78 : .56 : 1)*dt;
      Object.assign(e,position(p,e.progress));
      if (e.progress >= p.total) {
        e.hp = 0; run.life = Math.max(0,run.life-PESTS[e.type].damage);
        run.events.push({ type:"leak",x:e.x,y:e.y });
      }
    }
    run.pests = run.pests.filter((e) => e.hp > 0);
    if (!run.life) run.state = "lost";
    else if (!run.pests.length && !run.queue.length && run.wave === run.level.waves.length) run.state = "won";
  }
  function stars(run) { return run.state !== "won" ? 0 : run.life >= 13 ? 3 : run.life >= 8 ? 2 : 1; }
  const api = { W,H,LEVELS,LIFE,DT,TOWERS,PESTS,SKILLS,generate,position,create,build,upgrade,upgradePrice,sell,stats,call,bonus,cast,step,stars };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Veggie = api;
})(globalThis);
