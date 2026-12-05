(function (root) {
  "use strict";
  const DAYS = 30, LENGTH = 90, RUSH = 62;
  const MENU = [
    { key:"cup", name:"杯型", options:[["short","矮杯","矮",1],["tall","高杯","高",2]] },
    { key:"tea", name:"茶底", options:[["black","红茶","红",1],["jasmine","茉莉","茉",3],["matcha","抹茶","抹",10],["berry","莓果","莓",18]] },
    { key:"top", name:"小料", options:[["plain","不加","无",1],["pearl","珍珠","珠",1],["jelly","椰果","椰",5],["pudding","布丁","布",13]] },
    { key:"temp", name:"温度", options:[["iced","加冰","冰",1],["hot","热饮","热",1]] },
    { key:"seal", name:"封口", options:[["sealed","封口","封",1]] },
    { key:"dessert", name:"甜点", options:[["waffle","华夫","华",7],["cake","草莓糕","糕",16]] },
  ];
  const DURATION = [0.31,1.26,0.62,0.58,0.71,1.75];
  const SPECIES = ["cat","rabbit","bear","fox","panda","frog"];
  const CROWD = {
    normal:{ name:"街坊", wait:25, value:9 },
    vip:{ name:"急客 VIP", wait:14, value:15 },
    double:{ name:"双份单", wait:29, value:10 },
    picky:{ name:"挑剔客", wait:20, value:12 },
  };
  const GEAR = [
    { id:"speed", name:"快手设备", desc:"每级缩短所有设备工时", price:[21,43,76] },
    { id:"capacity", name:"宽操作台", desc:"三位增至四位 / 五位", price:[26,51] },
    { id:"decor", name:"窗边花房", desc:"每级让客人多等 3 秒", price:[21,42,74] },
    { id:"clerk", name:"封口猫店员", desc:"空闲时自动给待封杯封口", price:[48] },
    { id:"auto", name:"自动递餐机", desc:"优先送给快等不及的匹配客人", price:[69] },
  ];
  const profileBase = () => ({ coins:0,stars:{},gear:{ speed:0,capacity:0,decor:0,clerk:0,auto:0 },mute:false });
  function profileFrom(data) {
    const p = profileBase();
    if (!data || typeof data !== "object") return p;
    p.coins = Number.isFinite(data.coins) ? Math.max(0,Math.floor(data.coins)) : 0;
    p.mute = data.mute === true;
    for (let i = 1; i <= DAYS; i++) {
      const stars = data.stars?.[i];
      if (Number.isInteger(stars) && stars >= 1 && stars <= 3) p.stars[i] = stars;
    }
    for (const { id,price } of GEAR) {
      const level = data.gear?.[id];
      if (Number.isInteger(level)) p.gear[id] = Math.min(price.length,Math.max(0,level));
    }
    return p;
  }
  function unlocked(p) {
    let n = 1;
    while (p.stars[n] && n < DAYS) n++;
    return n;
  }
  function buy(p,id) {
    const item = GEAR.find((g) => g.id === id);
    const value = item?.price[p.gear[id]];
    if (!value || p.coins < value) return false;
    p.coins -= value; p.gear[id]++; return true;
  }
  function rng(seed) {
    return () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
  }
  function choices(day,station) { return MENU[station].options.filter((o) => day >= o[3]); }
  function generate(day) {
    const random = rng(4771 + day * 2881);
    const jobs = [];
    let at = 0;
    while (at < 86) {
      const i = jobs.length, roll = random();
      const type = i > 0 && day >= 15 && roll < 0.22 ? "picky" :
        i > 0 && day >= 11 && roll < (day >= 15 ? 0.42 : 0.24) ? "double" :
        i > 0 && day >= 5 && roll < (day >= 15 ? 0.63 : day >= 11 ? 0.48 : 0.28) ? "vip" : "normal";
      const orders = [];
      for (let k = 0; k < (type === "double" ? 2 : 1); k++) {
        if (type !== "double" && day >= 7 && i && (i === 3 || random() < 0.16)) {
          const opts = choices(day,5);
          orders.push({ kind:"dessert",values:[opts[Math.floor(random()*opts.length)][0]] });
        } else {
          const values = MENU.slice(0,5).map((_,s) => {
            const opts = choices(day,s); return opts[Math.floor(random()*opts.length)][0];
          });
          orders.push({ kind:"drink",values });
        }
      }
      if (i === 0 && day === 1) orders[0].values = ["short","black","pearl","iced","sealed"];
      jobs.push({ at,type,species:SPECIES[(i + day - 1) % SPECIES.length],orders });
      const gap = Math.max(3.7,10.3 - (day - 1) * 0.17);
      at += (at >= RUSH - 7 ? gap * 0.69 : gap) + random()*1.4;
    }
    const total = jobs.reduce((sum,j) => sum + j.orders.length,0);
    return { day,jobs,total,targets:[Math.ceil(total*.40),Math.ceil(total*.61),Math.ceil(total*.80)] };
  }
  function create(day,gear = profileBase().gear) {
    const level = generate(day);
    const run = { level,gear:{ ...gear },time:0,next:0,serial:0,status:"live",customers:[null,null,null],
      counter:Array(3 + gear.capacity).fill(null),events:[],served:0,departed:0,earned:0,streak:0,
      lastServe:-100,tip:0,paid:false };
    arrivals(run);
    return run;
  }
  function arrivals(run) {
    const { jobs } = run.level;
    while (run.next < jobs.length && jobs[run.next].at <= run.time) {
      const slot = run.customers.indexOf(null);
      if (slot < 0) {
        if (run.time - jobs[run.next].at < 4) break;
        run.next++; continue;
      }
      const client = jobs[run.next++];
      const patience = CROWD[client.type].wait + run.gear.decor * 3;
      run.customers[slot] = { ...client,orders:client.orders.slice(),patience,limit:patience };
      run.events.push({ type:"arrive",slot });
    }
  }
  function canWork(run,station,value,index) {
    if (run.status !== "live" || !choices(run.level.day,station).some((o) => o[0] === value)) return false;
    if (run.counter.some((c) => c?.job?.station === station)) return false;
    if (station === 0 || station === 5) return run.counter.includes(null);
    const cup = run.counter[index];
    return cup?.kind === "drink" && !cup.job && cup.step === station;
  }
  function work(run,station,value,index) {
    if (!canWork(run,station,value,index)) return -1;
    if (station === 0 || station === 5) {
      index = run.counter.indexOf(null);
      run.counter[index] = { id:++run.serial,kind:station === 5 ? "dessert" : "drink",step:station,values:[],ready:false };
    }
    const duration = DURATION[station] * (1 - run.gear.speed*.17);
    run.counter[index].job = { station,value,at:run.time,end:run.time+duration };
    return index;
  }
  function matches(item,order) {
    return Boolean(item?.ready && item.kind === order.kind && item.values.length === order.values.length &&
      order.values.every((v,i) => item.values[i] === v));
  }
  function serve(run,index,slot) {
    const item = run.counter[index], c = run.customers[slot];
    if (run.status !== "live" || !c || c.patience <= 0 || !item?.ready) return false;
    const order = c.orders.findIndex((o) => matches(item,o));
    if (order < 0) {
      c.patience -= c.type === "picky" ? 6 : 3;
      c.upset = run.time + 0.7; run.streak = 0; run.lastServe = -100;
      run.events.push({ type:"wrong",slot }); return false;
    }
    c.orders.splice(order,1);
    run.counter[index] = null;
    if (!c.orders.length) run.customers[slot] = null;
    run.streak = run.time-run.lastServe <= 9.2 ? run.streak+1 : 1;
    run.lastServe = run.time; run.served++;
    const tip = (c.patience >= c.limit*.62 ? c.type === "vip" ? 5 : 3 : 0) + Math.min(5,run.streak-1);
    run.tip += tip;
    const value = CROWD[c.type].value + tip + Number(item.kind === "dessert")*4;
    run.earned += value;
    run.events.push({ type:"serve",slot,value,tip,combo:run.streak });
    return true;
  }
  function discard(run,index) {
    if (run.status !== "live" || !run.counter[index]) return false;
    run.counter[index] = null; return true;
  }
  function tick(run,dt) {
    if (run.status !== "live") return;
    run.time = Math.min(LENGTH,run.time+dt);
    if (run.time >= LENGTH) { run.status = "closed"; return; }
    for (let i = 0; i < run.customers.length; i++) {
      const c = run.customers[i];
      if (!c) continue;
      c.patience -= dt;
      if (c.patience <= 0) {
        run.customers[i] = null; run.departed++; run.streak = 0; run.lastServe = -100;
        run.events.push({ type:"leave",slot:i,species:c.species });
      }
    }
    arrivals(run);
    for (const c of run.counter) {
      if (!c?.job || c.job.end > run.time) continue;
      c.values.push(c.job.value); c.step = c.job.station+1;
      c.ready = c.kind === "dessert" || c.step === 5;
      if (c.ready) c.readyAt = run.time;
      c.job = null;
    }
    if (run.gear.clerk) {
      const i = run.counter.findIndex((c) => c?.kind === "drink" && c.step === 4 && !c.job);
      if (i >= 0) work(run,4,"sealed",i);
    }
    if (run.gear.auto) {
      for (const [i,cup] of run.counter.entries()) {
        if (!cup?.ready || run.time-cup.readyAt < 0.85) continue;
        let slot = -1, waiting = Infinity;
        for (const [j,c] of run.customers.entries()) if (c && c.patience < waiting && c.orders.some((o) => matches(cup,o))) {
          slot = j; waiting = c.patience;
        }
        if (slot >= 0) serve(run,i,slot);
      }
    }
  }
  function stars(run) { return run.level.targets.filter((n) => run.served >= n).length; }
  function settle(run,p) {
    if (run.status !== "closed" || run.paid) return false;
    run.paid = true; p.coins += run.earned;
    const n = stars(run), d = run.level.day;
    if (n > (p.stars[d] ?? 0)) p.stars[d] = n;
    return true;
  }
  const api = { DAYS,LENGTH,RUSH,MENU,GEAR,CROWD,choices,profileFrom,unlocked,buy,generate,create,
    canWork,work,matches,serve,discard,tick,stars,settle };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Tea = api;
})(globalThis);
