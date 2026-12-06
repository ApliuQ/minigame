import assert from "node:assert/strict";
import { test } from "node:test";
import S from "../games/sky-stack/core.js";

test("Sky Stack: a perfect input is sampled at its timestamp even between frames",()=>{
  const run=S.create(),m=run.mover,center=Math.PI/(2*m.speed);
  S.step(run,center+.055);
  assert.equal(S.isPerfect(m),false);
  assert.equal(S.drop(run,-.043),true);
  assert.equal(run.perfect,1);
});

function timeFor(run,offset=0) {
  const m=run.mover;
  return Math.acos(-offset/(m.start*m.reach))/m.speed;
}
function land(run,offset=0) {
  S.step(run,timeFor(run,offset));
  assert.ok(S.drop(run));
  const events=run.events.slice();
  run.events.length=0;
  return events;
}

test("Sky Stack: rectangular and circular polygon cuts conserve area and preserve the supported portion",()=>{
  const support=S.rect(0,0,100,80),mover=S.rect(20,0,100,80);
  const { keep,shards }=S.cut(mover,support);
  assert.deepEqual(S.bounds(keep),{ x:10,z:0,w:80,d:80 });
  assert.equal(S.area(keep),6400);
  assert.deepEqual(shards.map(S.area),[1600]);
  const circle=(dx)=>Array.from({ length:20 },(_,i)=>[dx+48*Math.cos(i*Math.PI/10),48*Math.sin(i*Math.PI/10)]);
  const c=S.cut(circle(15),circle(0));
  assert.ok(c.keep.length>4 && c.shards.length>1);
  assert.ok(Math.abs(S.area(c.keep)+c.shards.reduce((n,b)=>n+S.area(b),0)-S.area(circle(15)))<1e-6);
});

test("Sky Stack: alternating placement slices wood, rewards tolerance and restores width with a streak",()=>{
  const r=S.create(undefined,"endless","2026-12-05",73);
  assert.equal(r.mover.axis,"x");
  const events=land(r,27);
  assert.equal(r.perfect,0);
  assert.ok(events.some((e)=>e.type==="shard"));
  assert.ok(Math.abs(S.bounds(r.blocks.at(-1).poly).w-126)<1e-6);
  assert.equal(r.mover.axis,"z");
  land(r,4.7);
  assert.equal(r.perfect,1);
  assert.equal(r.coins,2);
  land(r);
  assert.ok(land(r).some((e)=>e.restored));
  assert.equal(r.streak,3);
  assert.equal(S.bounds(r.blocks.at(-1).poly).d,144);
  land(r); land(r); land(r);
  assert.ok(Math.abs(S.bounds(r.blocks.at(-1).poly).w-134)<1e-6);
});

test("Sky Stack: local day selects deterministic motion and coins; route adds narrower beams, wind and round platforms", (t)=>{
  const p=S.storeFrom();
  const date=S.dayKey(new Date(2026,11,5,23,47)),a=S.create(p,"daily",date,1),b=S.create(p,"daily",date,24);
  assert.equal(date,"2026-12-05");
  assert.notEqual(a.seed,S.create(p,"daily","2026-12-06").seed);
  for (let level=1;level<=110;level++) {
    assert.deepEqual(a.mover,b.mover);
    if (level===26) assert.ok(S.bounds(a.mover.form).d<118);
    if (level===51) {
      assert.ok(a.mover.form.length>4);
      const at={ ...a.mover,t:timeFor(a)*.84 };
      assert.notEqual(S.position(at).z,0);
    }
    assert.deepEqual(land(a),land(b));
    assert.ok(a.blocks.length<=26);
  }
  assert.equal(a.height,110);
  assert.equal(a.perfect,110);
  t.diagnostic(`deterministic daily route reached ${a.height} floors, ${a.perfect} Perfect, ${a.coins} coins`);
});

test("Sky Stack: missed placement keeps the tower; only one revival, distinct records and idempotent coins",()=>{
  const p=S.storeFrom({ best:20,coins:25 });
  assert.ok(S.buy(p,"sky","rose"));
  assert.equal(S.buy(p,"block","lunar"),false);
  assert.ok(S.buy(p,"block","mint"));
  const r=S.create(p,"daily","2026-12-05");
  assert.equal(r.sky,"rose"); assert.equal(r.block,"mint");
  land(r); land(r);
  const old=r.blocks.at(-1);
  assert.equal(S.drop(r),false);
  assert.equal(r.state,"lost");
  assert.equal(r.blocks.at(-1),old);
  assert.ok(S.revive(r));
  assert.equal(r.height,2);
  assert.equal(S.bank(r,p),true); assert.equal(S.bank(r,p),false);
  assert.equal(p.coins,3);
  assert.equal(p.best,20); assert.equal(p.daily[r.date],2);
  assert.equal(S.drop(r),false);
  assert.equal(S.revive(r),false);
});
