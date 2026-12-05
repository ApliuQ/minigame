import assert from "node:assert/strict";
import { test } from "node:test";
import S from "../games/screw-jam/core.js";

test("Screw Jam: independent search verifies all 30 generated levels and payouts", (t) => {
  const sizes = [];
  for (let n = 1; n <= S.LEVELS; n++) {
    const level = S.generate(n), path = S.solve(level);
    const run = S.create(level);
    sizes.push(run.remaining);
    assert.equal(path?.length, run.remaining, `level ${n}`);
    assert.deepEqual(S.generate(n), level);
    for (const move of path) {
      const b = Math.floor(move / 3), i = move % 3;
      const point = S.pinPoint(level.boards[b], i);
      assert.ok(point.x >= 26 && point.x < 364 && point.y >= S.TOP + 8 && point.y < S.BOTTOM - 8);
      assert.ok(S.remove(run, b, i), `level ${n}, move ${move}`);
      assert.notEqual(run.status, "lost");
    }
    assert.equal(run.status, "won");
    assert.equal(run.rack.index, level.queue.length);
    assert.deepEqual(run.rack.tray, []);
    assert.equal(S.stars(run), 3);
  }
  assert.ok(sizes.every((n, i) => !i || n >= sizes[i - 1]));
  t.diagnostic(`30 solvable deterministic levels, ${sizes[0]}–${sizes.at(-1)} screws`);
});

test("Screw Jam: upper panels cover screws and swinging keeps the pivot anchored", () => {
  const board = { x: 180, y: 390, angle: 0.2, w: 140, h: 46, pins: [-42, 8, 42], colors: [0, 0, 0] };
  const upper = { ...board, angle: -0.25, colors: [0, 0, 0] };
  const run = S.create({ boards: [board, upper], queue: [0, 0] });
  assert.equal(S.remove(run, 0, 1), null);
  assert.ok(S.remove(run, 1, 1));
  assert.ok(S.remove(run, 1, 2));
  const pivot = S.pinPoint(upper, 0);
  for (const seconds of [0, 0.1, 0.25, 0.49]) {
    const pose = S.hinged(upper, 1, seconds);
    const point = S.pinPoint({ ...upper, ...pose }, 0);
    assert.ok(Math.hypot(point.x - pivot.x, point.y - pivot.y) < 1e-8);
  }
  assert.deepEqual(S.hinged(upper, 1, 0.49), S.poseOf(upper, 1));
  assert.ok(S.exposed(run.level, run.masks, run.broken, 0, 1), "the swung board no longer covers the lower pin");
  const removed = S.remove(run, 1, 0);
  assert.equal(removed.mask, 0);
  const fall = S.falling(removed.before, 0.5, 1);
  assert.ok(fall.y > removed.before.y + 200 && fall.angle > removed.before.angle);
});

test("Screw Jam: five mismatches fail, tool recovery conserves screws and ad refill is capped", () => {
  const level = S.generate(3), run = S.create(level);
  for (const move of [6, 3, 5, 0, 1]) assert.ok(S.remove(run, Math.floor(move / 3), move % 3));
  assert.equal(run.status, "lost");
  assert.equal(run.rack.tray.length, 5);
  assert.equal(S.use(run, "hole"), true);
  assert.equal(run.capacity, 6);
  assert.equal(run.status, "playing");
  assert.equal(S.refill(run, "hole"), true);
  assert.equal(S.refill(run, "hole"), false);
  assert.equal(S.use(run, "clear"), true);
  assert.equal(run.rack.tray.length, 0);
  assert.equal(run.rack.reserve.length, 5);
  const remaining = run.remaining;
  const board = run.masks.findLastIndex(Boolean);
  assert.ok(S.use(run, "hammer", board));
  assert.equal(run.remaining, remaining);
  assert.equal(run.broken[board], true);
  while (run.status === "playing") {
    const move = S.candidates(level, run.masks, run.broken)[0];
    assert.ok(S.remove(run, Math.floor(move / 3), move % 3));
  }
  assert.equal(run.status, "won");
  assert.equal(run.rack.reserve.length, 0);
  assert.equal(run.rack.index, level.queue.length);
  assert.equal(S.stars(run), 1);
});
