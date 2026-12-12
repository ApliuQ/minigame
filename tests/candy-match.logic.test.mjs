import assert from "node:assert/strict";
import { test } from "node:test";
import S from "../games/candy-match/core.js";
import { choose } from "./fixtures/candy-player.mjs";

test("Candy Match: 40 distinct legal starts and clean settled boards; goal-aware player can complete every order",t=>{
  const boards=new Set(),zones=[];
  for (let n=1;n<=40;n++) {
    let r=S.create(n);
    assert.equal(S.matches(r).length,0);
    assert.ok(S.possible(r).length&&r.hint);
    boards.add(JSON.stringify(r.board));
    const seen=new Set();
    while (r.phase==="play") {
      const option=choose(r); assert.ok(option,`No legal move on level ${n}`);
      r=option.next;
      const { board,ground }=r;
      assert.ok(board.every((v,i)=>ground[i].choc?!v:Boolean(v)),`Unfilled cell in level ${n}`);
      assert.equal(S.matches(r).length,0,`Unsettled match in level ${n}`);
      seen.add(r.movesUsed);
    }
    assert.equal(r.phase,"won",`Level ${n}`); assert.ok(seen.size>0);
    (zones[r.level.z]??=[]).push(r.movesUsed);
  }
  assert.equal(boards.size,40);
  const averages=zones.map((l)=>l.reduce((a,b)=>a+b)/l.length);
  assert.ok(averages.every((mean,i)=>!i||mean>averages[i-1]),averages.join(", "));
  t.diagnostic(`40/40 won without tools; average moves by zone: ${averages.map((mean)=>mean.toFixed(2)).join(", ")}`);
});

test("Candy Match: compare goal-aware route to three casual policies per order",t=>{
  const rates=Array(5).fill(0);
  for (let n=1;n<=S.COUNT;n++) for (let trial=0;trial<3;trial++) {
    let seed=n*173+trial*1937;
    const roll=()=>{ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/2**32; };
    let r=S.create(n);
    while (r.phase==="play") r=choose(r,"casual",roll).next;
    if (r.phase==="won") rates[r.level.z]++;
  }
  t.diagnostic(`Casual bot, wins per 24 attempts by zone: ${rates.join(", ")}`);
  assert.ok(rates[0]>=Math.ceil(24*.55)&&rates[4]<rates[0]);
});

const fixture=()=>{
  const r=S.create(1); r.level.goal=1e7;
  r.board=Array.from({ length:S.N },(_,i)=>({ c:(S.col(i)+2*S.row(i))%5,s:"" }));
  return r;
};
const item=(c,s="")=>({ c,s });
test("Candy Match: horizontal and vertical fours, L/T, and five create the matching special",()=>{
  for (const [ids,swap,special] of [
    [[17,18,20],[11,19],"h"],[[10,18,34],[27,26],"v"],[[25,26,28,19,11],[35,27],"pack"],[[16,17,19,20],[26,18],"rainbow"],
  ]) {
    const r=fixture();
    for (const i of ids) r.board[i]=item(5);
    r.board[swap[0]]=item(5);
    assert.ok(S.play(r,...swap));
    assert.ok(r.frames.find((f)=>f.kind==="fall").board.some((p)=>p?.s===special),special);
  }
});

test("Candy Match: all special combinations have distinct first-burst footprints",()=>{
  const a=35,b=36;
  for (const [x,y,hit,beam] of [
    ["h","v",16,2],["h","pack",42,6],["pack","pack",49,1],["rainbow","rainbow",72,1],
    ["rainbow","",null,1],["rainbow","h",null,null],["rainbow","pack",null,null],
  ]) {
    const r=fixture(); r.board[a]=item(x==="rainbow"?-1:1,x); r.board[b]=item(y==="rainbow"?-1:3,y);
    assert.ok(S.play(r,a,b));
    const f=r.frames.find((s)=>s.kind==="burst");
    if (hit) assert.equal(f.hit.length,hit,`${x} + ${y}`);
    if (beam) assert.equal(f.sparks.length,beam);
    if (x==="rainbow"&&y==="") assert.ok(f.hit.every((p)=>p===a||p===b||f.board[p]?.c===3));
    if (x==="rainbow"&&["h","pack"].includes(y)) assert.ok(r.frames.some((s)=>s.kind==="transform"));
  }
});

test("Candy Match: invalid swap refunds, chocolate spreads, tools consume once, and no-move layout reshuffles",()=>{
  const r=fixture(),a=0,b=1;
  assert.equal(S.play(r,a,b),false); assert.equal(r.moves,r.level.moves); assert.deepEqual(r.frames.map((f)=>f.kind),["swap","swap"]);
  assert.ok(r.frames.every((f)=>f.moves===r.level.moves&&f.score===0&&f.progress===0));
  assert.ok(S.play(r,a,b,true)); assert.equal(r.tools.glove,0); assert.equal(r.moves,r.level.moves);
  assert.ok(S.hammer(r,b)); assert.equal(r.tools.hammer,0); assert.equal(S.hammer(r,b),false);
  const out=S.create(5); out.phase="out"; out.moves=0;
  assert.ok(S.more(out)); assert.equal(out.moves,5); assert.equal(S.more(out),false);
  const choke=fixture();
  choke.ground[71].choc=1; choke.board[71]=null;
  choke.board[1]=item(2); choke.board[2]=item(5); choke.board[3]=item(2); choke.board[10]=item(2);
  assert.ok(S.play(choke,10,2)); assert.ok(choke.frames.some((f)=>f.kind==="spread"));
  const iced=fixture();
  iced.ground[51].ice=1;
  assert.ok(S.hammer(iced,67));
  const fall=iced.frames.find((f)=>f.kind==="fall");
  assert.equal(fall.source[67],7);
  assert.equal(fall.spawn[59],7); assert.equal(fall.source[59],6);
  const stuck=fixture();
  assert.equal(S.possible(stuck).length,0);
  assert.ok(S.more(stuck)); assert.ok(stuck.hint&&S.possible(stuck).some(([a,b])=>a===stuck.hint[0]&&b===stuck.hint[1]));
});
