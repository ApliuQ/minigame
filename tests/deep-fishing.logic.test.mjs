import assert from "node:assert/strict";
import { test } from "node:test";
import D from "../games/deep-fishing/core.js";

const now=new Date(2026,11,5,12).getTime();

test("Deep Fishing: five seas contain forty unique fish across progressively deeper habitats",()=>{
  const p=D.profile({ coins:10000,upgrades:{ line:7 } },now);
  assert.equal(new Set(D.FISH.map((f)=>f.name)).size,40);
  for (const area of D.REGIONS) {
    if (area.i) assert.ok(D.unlock(p,area.i));
    const r=D.create(p,area.i,13),fish=r.fish.filter((f)=>Number.isInteger(f.spec.id));
    assert.equal(r.limit,area.bottom);
    assert.equal(new Set(fish.map((f)=>f.spec.id)).size,8);
    assert.ok(fish.some((f)=>f.spec.rarity===2&&f.home>area.bottom*.8));
    assert.ok(r.fish.some((f)=>f.spec===D.JELLY)&&r.fish.some((f)=>f.spec===D.CHEST));
    const before=fish[0].x; for (let i=0;i<12;i++) D.step(r); assert.notEqual(fish[0].x,before);
  }
});

test("Deep Fishing: safe steering, first collision reverses, jelly drops a fish, weapon hits chain with chest loot",()=>{
  const p=D.profile({ upgrades:{ shot:2 } },now),r=D.create(p,0,2);
  D.steer(r,D.LEFT);
  while (r.phase==="down") D.step(r);
  assert.equal(r.maxDepth,r.limit);
  const place=(spec,y)=>({ spec,x:r.x,d:y,home:y,vx:0,vy:0,wave:0,active:true });
  r.fish=[place(D.FISH[0],r.depth-2),place(D.FISH[1],r.depth-2)];
  D.step(r); assert.deepEqual(r.caught,[D.FISH[0],D.FISH[1]]);
  r.fish=[place(D.JELLY,r.depth-2),place(D.CHEST,r.depth-2)];
  D.step(r); assert.deepEqual(r.caught,[D.FISH[0],D.CHEST]);
  while (r.phase==="up") D.step(r);
  assert.equal(r.phase,"air"); assert.equal(D.pop(r,195,637),0);
  for (let i=0;i<26;i++) D.step(r);
  const [f,box]=r.air;
  assert.ok(D.pop(r,f.x,f.y)>0);
  assert.ok(D.pop(r,box.x,box.y)>0);
  assert.equal(r.bestCombo,2); assert.equal(r.hits,1);
  assert.equal(r.loot,D.FISH[0].value+Math.round(D.CHEST.value*1.35));
  while (r.phase==="air") D.step(r);
  assert.equal(D.settle(r,p,now),true); assert.equal(D.settle(r,p,now),false);
  assert.equal(p.seen[0],1); assert.equal(p.coins,r.loot);
  const collision=D.create(p,0,2);
  D.steer(collision,265); while (collision.phase==="down") D.step(collision);
  assert.ok(collision.caught.length>0&&collision.maxDepth<collision.limit);
});

test("Deep Fishing: upgrades, region costs, local-day claims, and capped offline earnings are persistent",()=>{
  const p=D.profile({ coins:2000,away:now-10*3600000 },now);
  assert.equal(D.offline(p,now),480); assert.equal(D.offline(p,now),0);
  assert.equal(D.unlock(p,2),false); assert.ok(D.unlock(p,1));
  const initial=D.create(p,1,2);
  for (const id of ["line","hook","sink","shot"]) assert.ok(D.upgrade(p,id));
  const after=D.create(p,1,2);
  for (const stat of ["limit","capacity","sink","shot"]) assert.ok(after[stat]>initial[stat]);
  const task=D.daily(p,now); assert.equal(D.claim(p,now),false); p.daily.count=task.goal;
  assert.equal(D.claim(p,now),true); assert.equal(D.claim(p,now),false);
  assert.deepEqual(D.profile(JSON.parse(JSON.stringify(p)),now),p);
  assert.equal(D.daily(p,now+86400000).count,0);
  assert.equal(D.daily(p,now+86400000).claimed,false);
});

test("Deep Fishing: early catches earn useful coins and the trench permits a deep descent",(t)=>{
  const early=[],depths=[];
  for(let seed=1;seed<=10;seed++) {
    const run=D.create(D.profile(),0,seed);
    D.steer(run,seed%2?72:315);
    while(run.phase!=="result") {
      if(run.phase==="up") {
        const target=run.fish.filter((f)=>f.active&&f.spec!==D.JELLY&&f.d<run.depth&&f.d>run.depth-45)
          .sort((a,b)=>Math.abs(a.x-run.x)-Math.abs(b.x-run.x))[0];
        if(target) D.steer(run,target.x);
      } else if(run.phase==="air") {
        const target=run.air.find((f)=>f.active&&run.fly>=f.delay);
        if(target) D.pop(run,target.x,target.y);
      }
      D.step(run);
    }
    early.push(run.loot);
    const trench=D.create(D.profile({region:4,upgrades:{line:7}}),4,seed);
    while(trench.phase==="down") D.step(trench);
    depths.push(Math.floor(trench.maxDepth));
    assert.ok(trench.maxDepth>=trench.limit*.7);
  }
  early.sort((a,b)=>a-b);
  const median=(early[4]+early[5])/2;
  assert.ok(median>=35,`median ${median}: ${early.join(", ")}`);
  t.diagnostic(`10 scripted coastal casts: median ${median} coins; trench depths ${depths.join(", ")} m`);
});
