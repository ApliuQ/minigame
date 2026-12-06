import assert from "node:assert/strict";
import { test } from "node:test";
import C from "../games/tiny-survivor/core.js";

test("Tiny Survivor: invalid unlock records do not grant a hero", () => {
  const profile = C.profileFrom({ unlocked: "bunny", hero: "bunny", coins: 50, best: "99" });
  assert.deepEqual(profile.unlocked, ["chick"]);
  assert.equal(profile.hero, "chick");
  assert.equal(profile.best, 0);
  assert.equal(C.purchase(profile, "bunny"), false);
});

test("Tiny Survivor: maxed-out XP gives supplies without stopping the boss simulation", () => {
  const run = C.createRun(C.profileFrom(), 42);
  for (const id of Object.keys(run.ranks)) run.ranks[id] = C.SKILLS[id].max;
  run.time = C.BOSS_TIME;
  run.player.hp -= 20;
  run.xp = run.needed;
  C.step(run);
  assert.equal(run.status, "live");
  assert.deepEqual(run.options, []);
  assert.equal(run.lootCoins, 12);
  assert.ok(run.boss?.alive);
  assert.ok(run.events.some((e) => e.type === "supply" && e.heal === 12));
  const time = run.time;
  C.step(run);
  assert.ok(run.time > time);
});

test("Tiny Survivor: shop spends coins once, persists all three unlocks and applies upgrades", () => {
  let profile = C.profileFrom({ coins: 500 });
  for (const id of Object.keys(C.CAMP)) assert.equal(C.purchase(profile, id), true);
  let previous = profile.coins;
  for (const hero of C.HEROES.slice(1)) {
    assert.equal(C.purchase(profile, hero.id), true);
    assert.equal(profile.coins, previous - hero.cost);
    previous = profile.coins;
    assert.equal(C.purchase(profile, hero.id), true);
    profile = C.profileFrom(JSON.parse(JSON.stringify(profile)));
    const run = C.createRun(profile, 42);
    assert.equal(run.ranks[hero.weapon], 1);
    assert.equal(run.player.hp, 102);
    assert.equal(run.player.pickup, 80);
    assert.equal(run.player.damage, 1.08);
    assert.equal(profile.coins, previous);
  }
  assert.equal(profile.unlocked.length, 4);
  assert.equal(C.purchase(C.profileFrom(), "frog"), false);
});

test("Tiny Survivor: actual kills yield gems and slow motion, then exactly three distinct choices", () => {
  const run = C.createRun(C.profileFrom(), 42);
  let slow = false;
  for (let i = 0; i < 400 && run.status !== "choice"; i++) {
    C.step(run);
    slow ||= run.status === "slow";
  }
  assert.ok(run.kills >= 4);
  assert.equal(run.status, "choice");
  assert.equal(slow, true);
  assert.equal(new Set(run.options).size, 3);
  const clock = run.time;
  C.step(run, 1);
  assert.equal(run.time, clock);
  const selected = run.options[0];
  const old = run.ranks[selected];
  assert.equal(C.choose(run, 0), selected);
  assert.equal(run.ranks[selected], old + 1);
  assert.equal(C.choose(run, 0), null);
});

test("Tiny Survivor: each maxed weapon needs its paired rank-two passive to evolve", () => {
  for (const id of C.WEAPONS) {
    const run = C.createRun(C.profileFrom(), 42), skill = C.SKILLS[id];
    run.ranks[id] = skill.max - 1;
    run.ranks[skill.pair] = 1;
    run.status = "choice";
    run.options = [id];
    C.choose(run, 0);
    assert.equal(run.evolved[id], false, id);
    run.status = "choice";
    run.options = [skill.pair];
    C.choose(run, 0);
    assert.equal(run.evolved[id], true, id);
    assert.deepEqual(run.events.pop(), { type: "evolve", id });
    const enemy = C.spawnFoe(run, "elite", id === "orb" ? 74 : 42, 0);
    for (let i = 0; i < 95 && enemy.hp === enemy.maxHp; i++) C.step(run);
    assert.ok(enemy.hp < enemy.maxHp, id);
  }
});

test("Tiny Survivor: charging, ranged, splitting, timed boss, and all three pickups", () => {
  const run = C.createRun(C.profileFrom(), 33);
  run.time = 189;
  const ram = C.spawnFoe(run, "ram", 0, 130);
  const witch = C.spawnFoe(run, "witch", 0, -140);
  ram.cast = witch.cast = 0;
  C.step(run);
  assert.ok(ram.tell > run.time);
  assert.equal(run.hostile.items.length, 1);
  const shroom = C.spawnFoe(run, "mushroom", 39, 0);
  shroom.hp = 1;
  for (let i = 0; i < 60 && !run.foes.items.some((e) => e.kind === "sprout"); i++) C.step(run);
  assert.equal(run.foes.items.filter((e) => e.kind === "sprout").length, 2);
  run.player.hp = 40;
  for (const id of ["heart", "magnet", "chest"]) C.addLoot(run, id, run.player.x, run.player.y);
  C.step(run);
  assert.equal(run.player.hp, 76);
  assert.ok(run.magnetUntil > run.time);
  assert.equal(run.lootCoins, 11);
  run.status = "live";
  run.time = C.BOSS_TIME;
  C.step(run);
  assert.equal(run.wave, 5);
  assert.equal(run.boss.kind, "boss");
  const boss = run.boss;
  boss.cast = 0;
  run.status = "live";
  C.step(run);
  assert.ok(run.hostile.items.filter((b) => b.harm === 13).length >= 5);
  boss.hp = 1;
  boss.x = run.player.x + 6;
  boss.y = run.player.y;
  run.ranks.fire = 1;
  run.time = C.DURATION - C.DT;
  run.status = "live";
  C.step(run);
  assert.equal(run.status, "won");
  const profile = C.profileFrom();
  assert.ok(C.settle(run, profile) >= 70);
  assert.equal(profile.best, 300);
  assert.equal(C.settle(run, profile), null);
});

test("Tiny Survivor: five-minute cap and sustained 320+ enemy simulation use bounded pools", (t) => {
  const run = C.createRun(C.profileFrom(), 19);
  run.player.hp = 100000;
  run.ranks.knife = 0;
  run.needed = Infinity;
  for (let i = 0; i < 330; i++) C.spawnFoe(run, i % 3 ? "slime" : "ram", (i % 18) * 21 - 178, Math.floor(i / 18) * 24 - 448);
  let peak = 0;
  let testedReuse = false;
  for (let i = 0; i < C.DURATION / C.DT + 1 && run.status !== "lost"; i++) {
    C.step(run, Math.cos(run.time * 0.4), Math.sin(run.time * 0.4));
    peak = Math.max(peak, run.foes.items.length);
    assert.ok(run.foes.items.length >= 320 && run.foes.items.length <= 540);
    if (i === 300) {
      const item = run.foes.items.at(-1);
      item.alive = false;
      run.foes.clean();
      assert.equal(C.spawnFoe(run, "slime", 50, 50), item);
      testedReuse = true;
    }
  }
  assert.equal(testedReuse, true);
  assert.equal(run.status, "lost");
  assert.equal(Math.floor(run.time + 1e-7), 300);
  t.diagnostic(`300 simulated seconds, 320+ active throughout, peak ${peak}`);
});
