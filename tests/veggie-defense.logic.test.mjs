import assert from "node:assert/strict";
import { test } from "node:test";
import S from "../games/veggie-defense/core.js";
import { simulate } from "./fixtures/veggie-balance.mjs";

test("Veggie Defense: 15 maps permit three stars with path coverage; static pea-only strategy struggles", (t) => {
  const layouts = new Set(), appearances = new Set(), lives = [];
  let peaShort = 0, peaLost = 0, sawFork = false, sawMultipleEntries = false;
  for (let i=1;i<=S.LEVELS;i++) {
    const level=S.generate(i), win=simulate(i), pea=simulate(i,"pea");
    layouts.add(JSON.stringify(level.paths.map((p) => p.points)));
    sawFork ||= level.paths.length > 1 && level.paths.every((p) => p.points[0][0] === level.paths[0].points[0][0]);
    sawMultipleEntries ||= new Set(level.paths.map((p) => p.points[0][0])).size > 1;
    assert.equal(S.stars(win),3,`level ${i}: ${win.life} lives`);
    assert.equal(win.wave,level.waves.length);
    assert.equal(simulate(i,"empty").state,"lost");
    lives.push(win.life);
    peaShort += Number(S.stars(pea) < 3);
    peaLost += Number(pea.state === "lost");
    for (const p of level.waves.flat()) appearances.add(p.type);
  }
  assert.ok(sawFork && sawMultipleEntries);
  assert.equal(layouts.size,15);
  assert.equal(appearances.size,7);
  assert.ok(peaShort >= 5 && peaLost >= 3);
  t.diagnostic(`15/15 maps three stars (${Math.min(...lives)}–${Math.max(...lives)} lives); pea-only misses three stars on ${peaShort}/15, loses ${peaLost}/15`);
});

test("Veggie Defense: all tower types are buildable, ranks cap at three and selling refunds 65%", () => {
  const run=S.create(1);
  run.cash=995;
  for (const [index,type] of Object.keys(S.TOWERS).entries()) {
    assert.ok(S.build(run,index,type));
    assert.equal(S.build(run,index,type),false);
    const tower=run.towers[index], base=S.stats(tower);
    assert.ok(S.upgrade(run,index));
    assert.ok(S.upgrade(run,index));
    assert.equal(S.upgrade(run,index),false);
    assert.equal(tower.rank,3);
    assert.ok(S.stats(tower).range > base.range && S.stats(tower).damage > base.damage);
    const before=run.cash;
    assert.ok(S.sell(run,index));
    assert.equal(run.cash-before,Math.floor(tower.invested*.65));
  }
});

test("Veggie Defense: waves can launch early for a reward; both hero skills enforce cooldowns", () => {
  const run=S.create(1);
  assert.equal(S.cast(run,"frost"),false);
  assert.ok(S.call(run));
  assert.equal(S.call(run),false);
  S.step(run);
  const [pest]=run.pests;
  assert.ok(S.cast(run,"frost"));
  assert.equal(S.cast(run,"frost"),false);
  const before=pest.progress;
  S.step(run);
  assert.equal(pest.progress,before);
  assert.ok(S.cast(run,"meteor",pest.x,pest.y));
  assert.equal(S.cast(run,"meteor",pest.x,pest.y),false);
  assert.equal(pest.hp <= 0,true);
  while (run.nextAt === null) S.step(run);
  const bonus=S.bonus(run),cash=run.cash;
  assert.ok(bonus > 0 && S.call(run));
  assert.equal(run.cash,cash+bonus);
  assert.equal(run.wave,2);
});

test("Veggie Defense: ground fire cannot hit fliers, fungus pierces armor, split spawns minis", () => {
  const run=S.create(1);
  run.wave=1;
  run.towers[0]={ x:100,y:200,type:"corn",rank:3,ready:0 };
  function unit(type,x,hp) {
    return { x,y:200,type,hp,max:hp,lane:0,progress:85,slow:0,frost:10,burn:0,heal:10 };
  }
  const air=unit("air",140,90), armor=unit("armor",150,120);
  run.pests=[air,armor]; S.step(run);
  assert.equal(air.hp,air.max);
  assert.ok(armor.hp < armor.max);
  run.towers[0].type="fungi"; run.towers[0].ready=0;
  const before=armor.hp;
  S.step(run);
  assert.equal(armor.hp,before-S.stats(run.towers[0]).damage);
  assert.ok(air.hp < air.max);
  const split=unit("split",140,50);
  run.pests=[split];
  assert.ok(S.cast(run,"meteor",split.x,split.y));
  assert.equal(run.pests.filter((p) => p.type === "mini").length,2);
});
