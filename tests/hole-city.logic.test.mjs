import assert from "node:assert/strict";
import { test } from "node:test";
import S from "../games/hole-city/core.js";

test("Hole City: ten deterministic themes, fifteen object models, and reachable timed goals", (t) => {
  const times = [];
  assert.equal(S.THEMES.length,10);
  assert.equal(Object.keys(S.TYPES).length,15);
  const kinds = new Set();
  for (const [i,theme] of S.THEMES.entries()) {
    const map = S.generate(i);
    assert.deepEqual(S.generate(i),map);
    assert.notDeepEqual(S.generate(i,91357).objects,map.objects);
    for (const o of map.objects) {
      kinds.add(o.kind);
      assert.ok(o.x > 0 && o.y > 0 && o.x < S.WORLD_W && o.y < S.WORLD_H);
    }
    const run = S.create("classic",i);
    let dx = 0, dy = 0;
    if (i) {
      assert.ok(theme.pct > S.THEMES[i-1].pct);
      assert.ok(theme.limit < S.THEMES[i-1].limit);
    }
    assert.equal(run.goal,Math.ceil(run.goalTotal * theme.pct));
    for (let frame = 0; run.status === "live"; frame++) {
      if (frame % 9 === 0) {
        let target, best = Infinity;
        for (const o of run.objects) {
          if (o.state !== "up" || !S.edible(run.player,o)) continue;
          const weight = Math.hypot(o.x - run.player.x,o.y - run.player.y) * (theme.goal.includes(o.kind) ? 0.68 : 1.25);
          if (weight < best) { best = weight; target = o; }
        }
        if (target) {
          const angle = Math.atan2(target.y - run.player.y,target.x - run.player.x);
          dx = Math.cos(angle); dy = Math.sin(angle);
        }
      }
      S.step(run,dx,dy);
      run.events.length = 0;
    }
    assert.equal(run.status,"won",theme.name);
    times.push(Math.ceil(run.time));
  }
  assert.equal(kinds.size,15);
  t.diagnostic(`10 maps clear with simulated steering in ${Math.min(...times)}–${Math.max(...times)} game seconds`);
});

test("Hole City: outsize items push or block; eligible props tumble before growth and combos", () => {
  const run = S.create("classic",0), p = run.player;
  const car = S.makeObject("car",p.x + 23,p.y);
  run.objects = [car];
  for (let i = 0; i < 9; i++) S.step(run,1,0);
  assert.equal(car.state,"up");
  assert.ok(car.x > 548 && car.wobble > 0);
  const house = S.makeObject("house",p.x + 39,p.y);
  run.objects = [house];
  const x = p.x;
  for (let i = 0; i < 60; i++) S.step(run,1,0);
  assert.ok(p.x < x + 20);
  assert.equal(house.x,x + 39);
  run.objects = [
    S.makeObject("cone",p.x,p.y), S.makeObject("person",p.x,p.y),
  ];
  const radius = p.r;
  S.step(run);
  assert.equal(run.troops.length,2);
  assert.equal(p.r,radius);
  for (let i = 0; i < 30; i++) S.step(run);
  assert.ok(p.r > radius);
  assert.equal(run.collected,2);
  assert.ok(run.events.some((e) => e.combo === 2));
});

test("Hole City: named AI hunts smaller holes, battle ends at 120 seconds, and rankings compare size", () => {
  const run = S.create("arena",0);
  assert.equal(run.players.length,5);
  const [p,ai] = run.players;
  run.objects = [];
  ai.x = p.x + 100; ai.y = p.y; ai.r = 32;
  for (const other of run.players.slice(2)) other.state = "gone";
  for (let i = 0; i < 20 / S.DT - 1; i++) S.step(run);
  assert.equal(p.state,"up");
  ai.x = p.x + 100; ai.y = p.y; ai.vx = 0; ai.ready = 0;
  run.time = S.HUNT_TIME;
  assert.equal(S.threat(run),ai);
  S.step(run);
  assert.ok(ai.vx < 0);
  for (let i = 0; i < 90; i++) S.step(run);
  assert.equal(p.state,"gone");
  assert.ok(ai.xp > 0);
  assert.ok(run.events.some((e) => e.type === "out" && e.name === ai.name));
  run.time = 109.99;
  for (let i = 0; i < 640; i++) S.step(run);
  assert.equal(run.status,"rank");
  assert.equal(run.limit,120);
  assert.equal(S.ranking(run)[0],ai);
  const profile = S.profileFrom();
  assert.ok(S.settle(run,profile) > 0);
  assert.equal(S.settle(run,profile),0);
});

test("Hole City: six or more active arena routes place in the top three across eight seeds", (t) => {
  const ranks = [];
  for (let seed = 1; seed <= 8; seed++) {
    const idle = S.create("arena",0,"blue",seed);
    while (idle.time < 20 - S.DT) S.step(idle);
    assert.equal(idle.player.state,"up");
    const run = S.create("arena",0,"blue",seed);
    let dx = 0, dy = 0;
    for (let frame = 0; run.status === "live"; frame++) {
      if (frame % 24 === 0) {
        const p = run.player, threat = S.threat(run);
        let nearest, distance = Infinity;
        for (const o of run.objects) {
          if (o.state !== "up" || !S.edible(p,o)) continue;
          const d = Math.hypot(o.x-p.x,o.y-p.y);
          if (d < distance) { nearest = o; distance = d; }
        }
        dx = threat ? p.x-threat.x : nearest ? nearest.x-p.x : 0;
        dy = threat ? p.y-threat.y : nearest ? nearest.y-p.y : 0;
      }
      S.step(run,dx,dy);
    }
    ranks.push(S.ranking(run).indexOf(run.player)+1);
  }
  t.diagnostic(`8 idle seeds survived through the protected opening; active ranks: ${ranks.join(", ")}`);
  assert.ok(ranks.filter((n) => n <= 3).length >= 6);
});

test("Hole City: cosmetic purchases are one-time, reloadable and do not affect speed or starting size", () => {
  const p = S.profileFrom({ coins:40 });
  assert.equal(S.buy(p,"sun"),false);
  assert.equal(S.buy(p,"peach"),true);
  assert.equal(S.buy(p,"peach"),true);
  assert.equal(p.coins,22);
  const restored = S.profileFrom(JSON.parse(JSON.stringify(p)));
  assert.equal(restored.skin,"peach");
  const [normal,changed] = [S.create("classic",0),S.create("classic",0,restored.skin)];
  assert.equal(normal.player.r,changed.player.r);
  assert.equal(normal.player.speed,changed.player.speed);
});
