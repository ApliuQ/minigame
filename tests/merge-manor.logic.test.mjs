import assert from "node:assert/strict";
import test from "node:test";
import "../games/merge-manor/core.js";

const M=globalThis.MergeManor;

test("Merge Manor: all six chains merge through eight levels, then stop",()=>{
  const s=M.create(0);
  assert.equal(s.board.length,63);
  for(let c=0;c<6;c++) for(let lv=1;lv<=8;lv++) {
    const n=c*8+lv;
    s.board[0]=s.board[1]=n;
    assert.equal(M.item(n),M.chains[c].names[lv-1]);
    assert.equal(M.move(s,0,1).merged,lv<8?true:undefined);
    assert.equal(s.board[1],lv<8?n+1:n);
  }
  s.board[0]=1; s.board[1]=9;
  M.move(s,0,1);
  assert.deepEqual(s.board.slice(0,2),[9,1]);
});

test("Merge Manor: cooldown, offline energy, rewards and full-board recovery do not duplicate items",()=>{
  const s=M.create(0);
  const made=M.generate(s,0,0);
  assert.equal(made.value,1);
  assert.ok(M.generate(s,0,M.COOLDOWN-1).error);
  assert.equal(M.generate(s,0,M.COOLDOWN).value,1);
  s.board.fill(48);
  const energy=s.energy;
  assert.match(M.generate(s,1,1000).error,/棋盘满/);
  assert.equal(s.energy,energy);
  assert.ok(M.stash(s,0));
  assert.ok(M.generate(s,1,1000).value);
  assert.equal(M.take(s,0),false);
  assert.ok(M.sell(s,1));
  assert.ok(M.take(s,0));
  const loaded=M.load(JSON.parse(JSON.stringify(s)),M.DAY);
  M.sync(loaded,M.DAY);
  assert.equal(loaded.energy,M.CAP);
  assert.ok(M.daily(loaded,M.DAY));
  assert.equal(M.daily(loaded,M.DAY),false);
  assert.ok(M.expand(loaded));
  assert.equal(loaded.slots,7);
  loaded.chests=1; loaded.energy=1;
  assert.ok(M.chest(loaded,M.DAY));
  assert.equal(loaded.energy,17);
  assert.equal(M.chest(loaded,M.DAY),false);
});

test("Merge Manor: actual generation, merges and orders reach all 15 repairs on the offline clock",(t)=>{
  const s=M.create(0);
  let now=0;
  const cost=[],elapsed=[];
  for(const task of M.tasks) {
    assert.equal(M.repair(s),null);
    const start=now;
    let spent=0;
    for(let i=0;i<2;i++) {
      const goal=task.items[i],cat=M.chain(goal);
      while(!s.board.includes(goal)) {
        const pair=M.hint(s);
        if(pair.length) { assert.ok(M.move(s,...pair).merged); continue; }
        M.sync(s,now);
        if(s.energy<=M.CAP-16&&s.chests) M.chest(s,now);
        if(s.energy<=M.CAP-12) M.daily(s,now);
        if(!s.energy) now=s.stamp+M.refill(s);
        now=Math.max(now,s.ready[cat]);
        assert.ok(M.generate(s,cat,now).value);
        spent++;
      }
      assert.ok(M.deliver(s,i));
      assert.equal(M.deliver(s,i),false);
    }
    assert.equal(M.repair(s),task);
    cost.push(spent); elapsed.push(now-start);
  }
  assert.equal(s.done,15);
  assert.equal(s.stars,0);
  assert.equal(M.repair(s),null);
  assert.ok(elapsed[0]<15_000);
  assert.ok(elapsed[5]<18*60_000&&elapsed[7]<18*60_000,`repairs 6 and 8: ${elapsed[5]/60_000} / ${elapsed[7]/60_000} minutes`);
  assert.ok(elapsed.at(-1)>=M.DAY*.7&&elapsed.at(-1)<=M.DAY*2);
  t.diagnostic(`energy per repair: ${cost.join(" / ")}`);
  t.diagnostic(`wall hours per repair (virtual clock): ${elapsed.map((v)=>(v/3_600_000).toFixed(2)).join(" / ")}; total ${(now/3_600_000).toFixed(2)} h`);
});

test("Merge Manor: naturally filling the board does not spend energy on a blocked generation",()=>{
  const s=M.create(0);
  let now=0;
  while(s.board.includes(0)) {
    M.sync(s,now);
    if(!s.energy) now=s.stamp+M.refill(s);
    assert.ok(M.generate(s,0,now).value);
    now+=M.COOLDOWN;
  }
  M.sync(s,now);
  const energy=s.energy;
  assert.match(M.generate(s,0,now).error,/棋盘满/);
  assert.equal(s.energy,energy);
  assert.ok(M.move(s,...M.hint(s)).merged);
  if(!s.energy) now=s.stamp+M.refill(s);
  assert.ok(M.generate(s,0,now).value);
});
