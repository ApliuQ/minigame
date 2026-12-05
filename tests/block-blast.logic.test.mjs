import assert from "node:assert/strict";
import { test } from "node:test";
import S from "../games/block-blast/core.js";

test("Block Blast: all 30 deterministic adventure orders replay within their move limits", (t) => {
  const boards = new Set();
  for (let i = 0; i < S.LEVELS; i++) {
    const run = S.create("adventure",i);
    const { grid,route,limit,goal } = run.level;
    assert.deepEqual(run.level,S.adventure(i));
    boards.add(grid.join(","));
    for (const { slot,x,y,id } of route) {
      if (run.status === "won") break;
      assert.equal(run.tray[slot].id,id,`shape: level ${i+1}`);
      assert.ok(S.place(run,slot,x,y),`placement: level ${i+1}`);
    }
    assert.equal(run.status,"won",`level ${i+1}`);
    assert.deepEqual(run.collected,goal);
    assert.ok(run.turn <= limit);
  }
  assert.equal(boards.size,30);
  t.diagnostic("30 unique gemstone boards replayed");
});

test("Block Blast: each dealt triple has a complete replay on dense and sparse grids", (t) => {
  const random = S.rng(127272);
  const early = S.weights(0), late = S.weights(3000);
  assert.ok(late[0] < early[0] && late[10] > early[10]);
  for (let i = 0; i < 240; i++) {
    const run = S.create("classic",0,random);
    const density = (i % 12) / 12;
    run.grid = S.empty().map((_,j) => j % 9 !== 0 && random() < density ? 1 : 0);
    const board = S.maskOf(run.grid), ids = S.deal(board,i*29,random);
    assert.equal(ids.length,3);
    const moves = S.backtrack(board,ids);
    run.tray = ids.map((id) => ({ id,color:2 }));
    assert.equal(moves.length,3);
    for (const { slot,x,y } of moves) assert.ok(S.place(run,slot,x,y));
  }
  t.diagnostic("240 dealt triples replayed completely");
});

test("Block Blast: crossing lines count the shared cell once, award a perfect clear and chain a combo", () => {
  const run = S.create();
  const cross = () => {
    run.grid = S.empty().map((_,i) => i && (i < 8 || i % 8 === 0) ? 3 : 0);
  };
  run.tray = [{ id:0,color:2 },{ id:0,color:3 },{ id:0,color:4 }];
  cross();
  run.grid[4] = 10;
  const preview = S.analyze(run.grid,0,0,0);
  assert.equal(preview.rows.length + preview.cols.length,2);
  assert.equal(preview.cells.length,15);
  assert.equal(preview.gems[0],1);
  const clear = S.place(run,0,0,0);
  assert.equal(clear.praise,"Unbelievable");
  assert.ok(clear.perfect && clear.delta >= 300);
  cross();
  assert.equal(S.place(run,1,0,0).multiplier,2);
  assert.equal(S.place(run,2,0,0).praise,null);
  assert.equal(run.combo,0);
});

test("Block Blast: blocked run gets one revival and adventure respects move cap", () => {
  const run = S.create();
  run.grid = S.empty().map((_,i) => i%8 === Math.floor(i/8) || i%8 === (Math.floor(i/8)+1)%8 ? 0 : 1);
  run.tray = [{ id:0,color:1 },{ id:10,color:2 },{ id:10,color:3 }];
  assert.ok(S.place(run,0,0,0));
  assert.equal(run.status,"stuck");
  const before = run.grid.slice();
  assert.ok(S.revive(run).length);
  assert.equal(run.status,"play");
  for (const [i,value] of run.grid.entries()) assert.equal(value,S.CENTER.includes(i) ? 0 : before[i]);
  assert.equal(S.revive(run),null);
  const adventure = S.create("adventure",0);
  adventure.turn = adventure.level.limit - 1;
  const [move] = adventure.level.route;
  assert.ok(S.place(adventure,move.slot,move.x,move.y));
  assert.equal(adventure.status,"timeout");
  assert.equal(S.canRevive(adventure),false);
  adventure.status = "stuck";
  adventure.grid = before.slice();
  adventure.tray = [{ id:10,color:3 }];
  const gem = 10 + adventure.level.goal.findIndex((n) => n > 0);
  const needed = adventure.level.goal[gem - 10] - adventure.collected[gem - 10];
  for (let i = 0; i < needed; i++) adventure.grid[S.CENTER[i]] = gem;
  assert.equal(S.canRevive(adventure),false,"revival must not erase a required gem");
});
