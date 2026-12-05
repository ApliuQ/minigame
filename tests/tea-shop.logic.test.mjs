import assert from "node:assert/strict";
import { test } from "node:test";
import S from "../games/tea-shop/core.js";

function prepare(run,order) {
  const stations = order.kind === "dessert" ? [5] : [0,1,2,3,4];
  let index;
  for (const [i,station] of stations.entries()) {
    index = S.work(run,station,order.values[i],index);
    assert.notEqual(index,-1);
    S.tick(run,run.counter[index].job.end-run.time+.001);
    if (run.status !== "live") break;
  }
  return index;
}

test("Tea Shop: all 30 deterministic shifts permit three stars, with new ingredients and guests", (t) => {
  const types = new Set(), values = new Set();
  for (let day = 1; day <= S.DAYS; day++) {
    const run = S.create(day);
    assert.deepEqual(run.level,S.generate(day));
    for (const job of run.level.jobs) {
      types.add(job.type);
      for (const item of job.orders) item.values.forEach((v) => values.add(v));
    }
    while (run.status === "live") {
      const slot = run.customers.findIndex(Boolean);
      if (slot === -1) { S.tick(run,.2); continue; }
      const index = prepare(run,run.customers[slot].orders[0]);
      if (run.status === "live") assert.ok(S.serve(run,index,slot));
    }
    assert.equal(S.stars(run),3,`day ${day}: served ${run.served}/${run.level.total}`);
    assert.equal(run.time,90);
  }
  assert.deepEqual(types,new Set(["normal","vip","double","picky"]));
  assert.equal(values.size,S.MENU.flatMap((s) => s.options).length);
  t.diagnostic("30 shifts earned three stars in simulation without upgrades");
});

test("Tea Shop: separate devices work in parallel; five-step recipe, correct tips and wrong order penalty", () => {
  const run = S.create(1);
  assert.equal(S.work(run,1,"black",0),-1);
  assert.equal(S.work(run,0,"short"),0);
  S.tick(run,.33);
  assert.equal(S.work(run,1,"black",0),0);
  assert.equal(S.work(run,0,"short"),1);
  S.tick(run,.34);
  assert.equal(run.counter[1].step,1);
  assert.equal(run.counter[0].job.station,1);
  assert.equal(S.work(run,1,"black",1),-1);
  const recipe = run.customers[0].orders[0];
  const wrong = { ...recipe,values:["short","black","plain","iced","sealed"] };
  S.tick(run,1);
  const i = prepare(run,wrong);
  const before = run.customers[0].patience;
  assert.equal(S.serve(run,i,0),false);
  assert.equal(run.customers[0].patience,before-3);
  assert.ok(S.discard(run,i));
  const good = prepare(run,recipe);
  assert.ok(S.serve(run,good,0));
  assert.equal(run.earned,S.CROWD.normal.value);
  const fresh = S.create(1);
  assert.ok(S.serve(fresh,prepare(fresh,recipe),0));
  assert.equal(fresh.tip,3);
  for (let i = 0; i < 350; i++) S.tick(run,.2);
  assert.ok(run.departed > 0);
  assert.ok(run.events.some((e) => e.type === "leave"));
});

test("Tea Shop: equipment, decor, automatic sealing/serving, and idempotent payouts persist", () => {
  const profile = S.profileFrom({ coins:340 });
  for (const gear of S.GEAR) assert.ok(S.buy(profile,gear.id));
  assert.equal(S.buy(profile,"clerk"),false);
  assert.deepEqual(S.profileFrom(JSON.parse(JSON.stringify(profile))),profile);
  const run = S.create(1,profile.gear), customer = run.customers[0];
  assert.equal(run.counter.length,4);
  assert.equal(customer.limit,S.CROWD.normal.wait+3);
  const order = customer.orders[0], start = run.time;
  for (let i = 0;i < 4;i++) {
    assert.equal(S.work(run,i,order.values[i],0),0);
    S.tick(run,run.counter[0].job.end-run.time+.001);
  }
  assert.ok(run.time-start < 2.5);
  assert.equal(run.counter[0].job.station,4);
  S.tick(run,.7);
  assert.equal(run.counter[0].ready,true);
  assert.equal(run.served,0);
  S.tick(run,.86);
  assert.equal(run.served,1);
  assert.equal(run.customers[0],null);
  S.tick(run,90);
  const coins = profile.coins;
  assert.ok(S.settle(run,profile));
  assert.equal(S.settle(run,profile),false);
  assert.equal(profile.coins,coins+run.earned);
});

test("Tea Shop: two orders for one customer preserve the second order and award a combo", () => {
  const run = S.create(11);
  const double = run.level.jobs.find((c) => c.type === "double");
  assert.ok(double);
  S.tick(run,25);
  run.customers[0] = { ...double,orders:double.orders.slice(),patience:29,limit:29 };
  for (let i = 0;i < 2;i++) {
    const index = prepare(run,run.customers[0].orders[0]);
    assert.ok(S.serve(run,index,0));
    if (!i) assert.equal(run.customers[0].orders.length,1);
  }
  assert.equal(run.customers[0],null);
  assert.equal(run.streak,2);
  assert.ok(run.events.some((e) => e.type === "serve" && e.combo === 2));
});
