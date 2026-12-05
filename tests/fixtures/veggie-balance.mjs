import S from "../../games/veggie-defense/core.js";

function coverage(level,pad,radius) {
  const values = level.paths.map((path) => {
    let count = 0;
    for (let s = 0; s < path.total; s += 14) {
      const p = S.position(path,s);
      if (Math.hypot(p.x-pad.x,p.y-pad.y) <= radius) count++;
    }
    return count;
  });
  return values.reduce((a,b) => a+b,0)/values.length + 1.2*Math.min(...values);
}
export function director(level) {
  const radii = ["pea","onion","chili","corn","fungi"];
  const pads = Object.fromEntries(radii.map((type) => [type,level.pads.map((p) => coverage(level,p,S.TOWERS[type].range))]));
  return function orders(run,mode = "mixed") {
    const actions = [];
    const shadow = { ...run,towers:run.towers.map((t) => t && { ...t }),events:[] };
    const counts = Object.fromEntries(radii.map((type) => [type,shadow.towers.filter((t) => t?.type === type).length]));
    while (true) {
      let best;
      for (const [i,t] of shadow.towers.entries()) {
        if (t) {
          if (t.rank >= 3 || S.upgradePrice(t) > shadow.cash) continue;
          const merit = pads[t.type][i]*({ fungi:1.56,chili:1.23,corn:1.26,pea:1.10,onion:.60 })[t.type] /
            (t.rank === 1 ? 1 : 1.15);
          if (!best || merit > best.merit) best = { i,merit,action:"upgrade" };
          continue;
        }
        for (const type of mode === "pea" ? ["pea"] : radii) {
          if (S.TOWERS[type].price > shadow.cash) continue;
          const scale = { pea:1.01,onion:1.11,chili:1.67,corn:1.12,fungi:1.60 }[type];
          const yieldFactor = counts[type] ? { fungi:.91,onion:.29,chili:.75,corn:.75,pea:.72 }[type] : 1;
          const merit = pads[type][i]*scale*yieldFactor;
          if (!best || merit > best.merit) best = { i,type,merit,action:"build" };
        }
      }
      if (!best || mode === "mixed" && best.merit < pads.fungi.reduce((a,b) => Math.max(a,b),0)*.75 && shadow.cash < 84) break;
      if (best.action === "build") { S.build(shadow,best.i,best.type); counts[best.type]++; }
      else S.upgrade(shadow,best.i);
      actions.push(best);
    }
    if (mode === "mixed") {
      if (run.cooldown.meteor <= run.time) {
        let best;
        for (const a of run.pests) {
          const near = run.pests.filter((b) => Math.hypot(a.x-b.x,a.y-b.y) < 77);
          const score = near.reduce((n,e) => n+Math.min(188,e.hp),0);
          if (!best || score > best.score) best = { x:a.x,y:a.y,score,action:"meteor" };
        }
        if (best?.score >= 395) actions.push(best);
      }
      if (run.cooldown.frost <= run.time && run.pests.filter((p) =>
        run.level.paths[p.lane].total-p.progress < 300 || p.type === "boss").length >= 3) actions.push({ action:"frost" });
    }
    return actions;
  };
}
export function simulate(n,mode = "mixed") {
  const run = S.create(n), act = director(run.level);
  S.call(run);
  for (let i = 0;i < 7200 && run.state === "play";i++) {
    if (i%18 === 0 && mode !== "empty") for (const { action,i,x,y,type } of act(run,mode)) {
      if (action === "build") S.build(run,i,type);
      else if (action === "upgrade") S.upgrade(run,i);
      else S.cast(run,action,x,y);
    }
    S.step(run); run.events.length = 0;
  }
  return run;
}
