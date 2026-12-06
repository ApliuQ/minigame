import assert from "node:assert/strict";
import { test } from "node:test";
import S from "../games/snake-io/core.js";

test("Snake IO: opening positions, bearings, and curved body samples stay varied as AI moves",()=>{
  const r=S.create(undefined,"timed",628),bots=r.snakes.slice(1);
  assert.ok(new Set(bots.map((s)=>Math.floor(s.a/(Math.PI/4)))).size>=7);
  for (const s of bots) {
    const h=S.slot(s,0),m=S.slot(s,7),t=S.slot(s,S.size(s)-1);
    assert.ok(Math.abs((s.px[m]-s.px[h])*(s.py[t]-s.py[h])-(s.py[m]-s.py[h])*(s.px[t]-s.px[h]))>50);
  }
  const initial=bots.map((s)=>[s.x,s.y,s.a]);
  for (let i=0;i<36;i++) S.step(r);
  assert.ok(bots.filter((s,i)=>s.alive&&Math.hypot(s.x-initial[i][0],s.y-initial[i][1])>25&&Math.abs(s.a-initial[i][2])>.1).length>=12);
});

test("Snake IO: dense arena, four AI styles, growth, sprint drops, and ring wrap",()=>{
  const r=S.create(undefined,"endless",634),p=r.player;
  assert.equal(r.food.reduce((n,c)=>n+c.length,0),104000);
  assert.equal(r.snakes.length,27);
  assert.equal(new Set(r.snakes.map((s)=>s.name)).size,27);
  assert.equal(new Set(r.snakes.filter((s)=>s.id).map((s)=>s.style)).size,4);
  assert.ok(r.snakes.filter((s)=>s.id&&Math.abs(s.x-p.x)<260&&Math.abs(s.y-p.y)<530).length>=20);
  for (const s of r.snakes.slice(1)) { s.alive=false; s.until=Infinity; }
  for (let i=0;i<48;i++) S.step(r);
  assert.ok(p.len>132 && S.rad(p)>9);
  const grew=p.len,eaten=r.eaten;
  S.control(r,0,true);
  for (let i=0;i<42;i++) S.step(r);
  assert.ok(p.boost && p.len<grew && r.eaten>eaten);
  assert.ok(r.food.some((bin)=>bin.some((f)=>f.value===2.4)));
  for (let i=0;i<2400;i++) { S.control(r,i*.008,false); S.step(r); }
  assert.equal(r.phase,"play"); assert.equal(p.count,p.px.length);
  const j=S.slot(p,0),tail=S.slot(p,S.size(p)-1);
  assert.notEqual(j,tail);
  assert.ok(Math.hypot(p.x-p.px[j],p.y-p.py[j])<=6);
});

test("Snake IO: crossing a rival coil spills energy, awards a streak, and endless revives once",()=>{
  const r=S.create(undefined,"endless",328),p=r.player;
  for (const s of r.snakes.slice(1)) { s.alive=false; s.until=Infinity; }
  for (const s of r.snakes.slice(1,3)) {
    const j=S.slot(p,9);
    s.alive=true; s.x=p.px[j]; s.y=p.py[j]; s.guard=0; s.think=Infinity;
    S.step(r); assert.equal(s.alive,false);
  }
  assert.equal(p.kills,2);
  assert.equal(p.chain,2);
  assert.ok(r.coins>=10 && r.events.some((e)=>e.chain===2));
  assert.ok(r.food.some((b)=>b.some((f)=>f.value>2.4)));
  p.x=3; S.step(r); assert.equal(r.phase,"lost");
  assert.equal(r.death.killer,""); assert.equal(r.death.mutual,false);
  assert.equal(S.revive(r),true); assert.equal(r.phase,"play"); assert.equal(r.death,null);
  p.x=3; S.step(r); assert.equal(r.phase,"lost"); assert.equal(S.revive(r),false);
});

test("Snake IO: five-minute clock ends a timed match with all entrants ranked by length",()=>{
  const r=S.create(undefined,"timed",782);
  let deaths=0;
  for (let i=0;i<18000;i++) {
    S.control(r,i*.007,false); S.step(r);
    if (i%97===0) assert.ok(r.rank.every((s,j)=>j===0||s.len<=r.rank[j-1].len));
    for (const event of r.events) if (event.target===0) deaths++;
    r.events.length=0;
  }
  assert.ok(deaths>0);
  assert.equal(r.phase,"done"); assert.equal(r.t,300); assert.equal(r.rank.length,27);
  assert.ok(r.rank.every((s,i)=>!i||s.len<=r.rank[i-1].len));
  assert.ok(r.foodCount>=104000);
  const p=S.profile();
  assert.ok(S.bank(r,p)); assert.ok(p.best>=132 && p.coins>0); assert.equal(S.bank(r,p),false);
  p.coins=30;
  assert.ok(S.buy(p,"hat","leaf") && S.buy(p,"skin","peach")); assert.equal(p.coins,8);
  assert.deepEqual(S.profile(JSON.parse(JSON.stringify(p))),p);
});

test("Snake IO: reciprocal head collisions record mutual death",()=>{
  const r=S.create(undefined,"endless",634),p=r.player,a=r.snakes[1];
  for (const s of r.snakes.slice(2)) { s.alive=false; s.until=Infinity; }
  for (const s of [p,a]) {
    s.x=1600; s.y=1600; s.guard=0; s.think=Infinity; s.boostWant=false;
    s.a=s.want=0;
  }
  S.step(r);
  assert.equal(r.phase,"lost");
  assert.equal(r.death.killer,a.name);
  assert.equal(r.death.mutual,true);
  assert.ok(r.events.some((e)=>e.target===a.id&&e.mutual));
});
