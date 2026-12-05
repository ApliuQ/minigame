import assert from "node:assert/strict";
import test from "node:test";
import C from "../games/cat-tile/core.js";

function overlaps(a, b) {
  return a.layer < b.layer &&
    Math.abs(a.x - b.x) < C.TILE_W && Math.abs(a.y - b.y) < C.TILE_H;
}

function verifySolution(state, solution) {
  assert.equal(solution.length, state.remaining.size);
  const open = new Set(state.remaining);
  const counts = new Map();
  for (const id of solution) {
    const tile = state.tiles[id];
    assert.ok(open.delete(id), `duplicate or missing tile ${id}`);
    for (const other of open) assert.ok(!overlaps(tile, state.tiles[other]), `tile ${id} covered by ${other}`);
    counts.set(tile.kind, (counts.get(tile.kind) ?? 0) + 1);
    if (counts.get(tile.kind) === 3) counts.delete(tile.kind);
    assert.ok([...counts.values()].reduce((sum, count) => sum + count, 0) <= 6, "solver would overflow tray");
    assert.ok(C.select(state, id));
  }
  assert.equal(state.status, "won");
  assert.equal(state.cleared, state.board.tiles.length);
}

for (let level = 1; level <= 20; level++) {
  test(`Cat Tile solver clears level ${level} without tools`, () => {
    const board = C.makeBoard({ level });
    const state = C.createSession(board);
    verifySolution(state, board.solution);
    assert.equal(C.stars(state), 3);
    if (level > 1) {
      const previous = C.makeBoard({ level: level - 1 });
      assert.ok(board.tiles.length > previous.tiles.length);
      assert.ok(board.tiles.some((tile) => tile.covers.length > 0));
    } else assert.equal(board.tiles.length, 9);
  });
}

test("daily seed is stable by calendar date; endless ramps and then keeps changing", () => {
  const date = C.dateKey(new Date(2026, 11, 4, 23, 59));
  assert.equal(date, "2026-12-04");
  const daily = C.makeBoard({ mode: "daily", date });
  assert.deepEqual(daily, C.makeBoard({ mode: "daily", date }));
  for (const board of [daily, C.makeBoard({ mode: "daily", date: "2026-12-05" })]) {
    verifySolution(C.createSession(board), board.solution);
  }
  assert.notDeepEqual(daily.tiles, C.makeBoard({ mode: "daily", date: "2026-12-05" }).tiles);
  const endless = [1, 2, 8, 9].map((level) => C.makeBoard({ mode: "endless", level }));
  assert.ok(endless[0].tiles.length < endless[1].tiles.length);
  assert.notDeepEqual(endless[2].tiles, endless[3].tiles);
  for (const board of endless) verifySolution(C.createSession(board), board.solution);
});

test("blocked tiles don't enter the tray; slot seven clears first or loses with an undo", () => {
  const state = C.createSession(C.makeBoard({ level: 20 }));
  const blocked = state.tiles.find((tile) => tile.covers.length);
  assert.equal(C.select(state, blocked.id), null);
  assert.equal(state.moves, 0);
  while (state.tray.length < 6) {
    const candidate = state.tiles.find((tile) => C.isFree(state, tile.id)
      && state.tray.filter((id) => state.tiles[id].kind === tile.kind).length < 2);
    assert.ok(candidate);
    C.select(state, candidate.id);
  }
  const safe = state.tiles.find((tile) => C.isFree(state, tile.id)
    && state.tray.filter((id) => state.tiles[id].kind === tile.kind).length === 2);
  assert.ok(safe);
  assert.equal(C.select(state, safe.id).matched, true);
  assert.equal(state.tray.length, 4);
  assert.ok(C.useTool(state, "undo"));
  assert.equal(state.tray.length, 6);
  assert.equal(state.score, 0);

  const unsafe = state.tiles.find((tile) => C.isFree(state, tile.id)
    && state.tray.filter((id) => state.tiles[id].kind === tile.kind).length < 2);
  assert.ok(unsafe);
  assert.equal(C.select(state, unsafe.id).status, "lost");
  assert.equal(state.tray.length, 7);
  assert.ok(C.grantTool(state, "undo"));
  assert.ok(C.useTool(state, "undo"));
  assert.equal(state.status, "playing");
  assert.equal(state.tray.length, 6);
  assert.equal(C.grantTool(state, "undo"), false);
});

test("temporarily removed cards remain playable and shuffling preserves eliminated cards", () => {
  const board = C.makeBoard();
  const state = C.createSession(board);
  for (const id of [...board.solution.slice(0, 3), 1, 2, 3]) assert.ok(C.select(state, id));
  assert.equal(state.cleared, 3);
  assert.ok(C.useTool(state, "stash"));
  assert.equal(state.tray.length, 0);
  assert.equal(state.reserve.length, 3);
  const first = state.reserve[0];
  assert.ok(C.select(state, first));
  assert.ok(state.tray.includes(first));
  assert.equal(state.reserve.length, 2);
  const shuffled = C.useTool(state, "shuffle");
  assert.ok(shuffled);
  assert.equal(state.cleared, 3);
  assert.equal(state.tray.length + state.reserve.length, 0);
  assert.equal(state.remaining.size, 6);
  verifySolution(state, shuffled.solution);
  assert.equal(C.stars(state), 2);
});
