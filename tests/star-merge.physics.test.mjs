import assert from "node:assert/strict";
import test from "node:test";
import P from "../games/star-merge/physics.js";

function step(world, count) {
  for (let i = 0; i < count; i++) P.step(world);
}

function overlap(world) {
  let deepest = 0;
  for (const [i, a] of world.bodies.entries()) {
    assert.ok([a.x, a.y, a.vx, a.vy].every(Number.isFinite));
    assert.ok(a.x - a.r >= P.LEFT - 1e-7 && a.x + a.r <= P.RIGHT + 1e-7);
    assert.ok(a.y - a.r >= P.ROOF - 1e-7 && a.y + a.r <= P.FLOOR + 1e-7);
    for (let j = i + 1; j < world.bodies.length; j++) {
      const b = world.bodies[j];
      deepest = Math.max(deepest, a.r + b.r - Math.hypot(a.x - b.x, a.y - b.y));
    }
  }
  return deepest;
}

test("swept collision catches a grazing merge between two non-overlapping endpoints", () => {
  const world = P.createWorld(42);
  P.addBody(world, 0, 194, 376.28, { vx: 720 });
  P.addBody(world, 0, 200, 400, { vx: -720 });
  P.step(world);
  assert.equal(world.bodies.length, 1);
  assert.equal(world.bodies[0].tier, 1);
  assert.equal(world.events[0].type, "merge");
});

test("high-speed mixed circles do not cross each other or the container walls", () => {
  const world = P.createWorld(8);
  const a = P.addBody(world, 0, 130, 400, { vx: 9500 });
  const b = P.addBody(world, 1, 211, 400, { vx: -9500 });
  for (let i = 0; i < 180; i++) {
    P.step(world);
    assert.ok(overlap(world) < 0.85);
    if (i <= 11) assert.ok(a.x < b.x, "head-on collision must not swap circle positions");
  }
});

test("mixed seven-body tower stays asleep for three simulated minutes", (t) => {
  const world = P.createWorld(42);
  let y = P.FLOOR;
  for (const tier of [4, 3, 2, 1, 0, 1, 0]) {
    const r = P.TIERS[tier].radius;
    P.addBody(world, tier, 195, y - r);
    y -= 2 * r;
  }
  step(world, 360);
  assert.equal(world.sleeping, true);
  const original = world.bodies.map((b) => [b.x, b.y, b.angle]);
  step(world, 180 * 120);
  const settledOverlap = overlap(world);
  assert.equal(world.status, "playing");
  assert.deepEqual(world.bodies.map((b) => [b.x, b.y, b.angle]), original);
  assert.ok(settledOverlap < 0.25);
  t.diagnostic(`180 s sleep, drift 0.000 px; maximum residual contact overlap ${settledOverlap.toFixed(3)} px`);
  assert.equal(P.shake(world), true);
  assert.equal(world.sleeping, false);
  step(world, 60);
  assert.notDeepEqual(world.bodies.map((b) => [b.x, b.y, b.angle]), original);
});

test("seeded dense drops, rolls, and merges stay finite for over 120 simulated seconds", (t) => {
  const world = P.createWorld(42);
  const columns = [45, 45, 45, 45, 90, 140, 190, 240, 290, 345, 205, 105];
  let deepest = 0;
  let largest = 0;
  let rescues = 0;
  for (let i = 0; i < 130 && world.status === "playing"; i++) {
    P.drop(world, columns[i % columns.length]);
    for (let frame = 0; frame < 115; frame++) {
      P.step(world);
      if (world.overflow > 1.5) {
        const threat = world.bodies.find((body) => body.age >= P.GRACE && body.y - body.r < P.WARNING - 1);
        if (threat && P.removeBody(world, threat.id)) rescues++;
      }
      deepest = Math.max(deepest, overlap(world));
      largest = Math.max(largest, world.bodies.length);
    }
    world.events.length = 0;
  }
  assert.ok(world.time > 120 && world.drops >= 125, `stress stopped at ${world.time}s and ${world.drops} drops`);
  assert.ok(largest >= 35 && world.highest >= 6 && rescues > 0);
  assert.ok(deepest < 2, `transient overlap ${deepest} px`);
  t.diagnostic(`${world.time.toFixed(1)} s, ${world.drops} drops, peak ${largest} bodies, transient overlap ${deepest.toFixed(3)} px`);
});

test("four opening meteorites produce a two-merge chain and bonus points", () => {
  const world = P.createWorld(42);
  for (let i = 0; i < 4; i++) {
    assert.equal(P.drop(world, 195), "dropped");
    assert.equal(P.drop(world, 195), "cooldown");
    step(world, 115);
  }
  assert.equal(P.TIERS.length, 11);
  assert.deepEqual(world.events.map(({ tier, combo, value }) => [tier, combo, value]),
    [[1, 1, 15], [1, 1, 15], [2, 2, 47]]);
  assert.equal(world.score, 77);
  assert.equal(world.bodies[0].tier, 2);
});

test("danger ignores new drops, resets if rescued, and requires two continuous seconds", () => {
  const world = P.createWorld(3);
  const first = P.addBody(world, 0, 195, P.WARNING - 10);
  world.sleeping = true;
  step(world, 90);
  assert.equal(world.overflow, 0);
  step(world, 60);
  assert.ok(world.overflow > 0);
  assert.equal(P.removeBody(world, first.id), true);
  P.step(world);
  assert.equal(world.overflow, 0);
  assert.equal(world.score, 0);
  P.addBody(world, 1, 195, P.WARNING - 10, { age: P.GRACE });
  world.sleeping = true;
  step(world, 239);
  assert.equal(world.status, "playing");
  P.step(world);
  assert.equal(world.status, "lost");
  assert.deepEqual(world.events.map((event) => event.type), ["remove", "lost"]);
});
