import assert from "node:assert/strict";
import test from "node:test";
import "../games/cat-runner/core.js";

const S=globalThis.CatRunner;
const day="2026-04-11";
function advance(r,predicate,seconds=25) {
  for(let i=0;i<seconds/S.STEP;i++) {
    if(predicate(r)) return;
    S.tick(r);
    if(r.dead&&!predicate(r)) break;
  }
  assert.ok(predicate(r),`at ${r.z.toFixed(1)} m, x=${r.x}, y=${r.y.toFixed(2)}`);
}
const until=(r,z)=>advance(r,()=>r.z>=z);
function command(r,dir,ticks=1) {
  S.command(r,dir);
  for(let i=0;i<ticks;i++) S.tick(r);
}

test("Cat Runner: conservative lane solver finds a continuous route at max speed across seeded blocks",t=>{
  let count=0,dense=0;
  for(let seed=1;seed<=36;seed++) {
    for(let index=0;index<60;index++) {
      const block=S.chunk(seed,index);
      assert.deepEqual(block,S.chunk(seed,index));
      for(const from of S.LANES) {
        const route=S.route(block.rows,from);
        assert.equal(route?.length,4,`seed ${seed} block ${index} from lane ${from}`);
        route.forEach((lane,j)=>assert.ok(!block.rows[j].obstacles.some((o)=>o.lane===lane)));
      }
      if(block.rows.some((row)=>row.obstacles.length===2)) dense++;
      count++;
    }
    const run=S.create(S.load(null),seed,day),target=1400;
    for(let block=0;block<14;block++) {
      const at=block*S.BLOCK,{rows}=S.chunk(seed,block),plan=S.route(rows,run.lane);
      let safe=at;
      for(const [j,row] of rows.entries()) {
        until(run,safe);
        if(run.lane!==plan[j]) {
          const dir=run.lane<plan[j]?"right":"left";
          for(let left=Math.abs(run.lane-plan[j]);left>0;left--) {
            command(run,dir);
            advance(run,()=>Math.abs(run.x-run.lane)<.001);
          }
        }
        safe=at+row.z+Math.max(...row.obstacles.map(o=>o.length))+2;
        until(run,safe);
      }
    }
    assert.ok(run.z>=target&&!run.warning&&!run.dead,`playback collision with seed ${seed}`);
    assert.ok(run.entities.length<190&&run.entities.length+run.pool.length===320);
  }
  assert.ok(dense>1000);
  assert.equal(S.route([{z:19,obstacles:S.LANES.map((lane)=>({lane,length:1}))}]),null);
  t.diagnostic(`${count} chunks × 3 entries; 36 production-physics replays through max-speed sections`);
});

test("Cat Runner: jump, roll and roof support use geometry and buffer steering and landing inputs",()=>{
  const run=S.create(S.load(null),17,day);
  until(run,14.5);
  command(run,"jump",4);
  command(run,"left"); command(run,"right");
  until(run,21);
  assert.equal(run.clears,1); assert.equal(run.lane,0); assert.equal(run.warning,false);
  until(run,38.3);
  command(run,"roll");
  until(run,43.3);
  assert.equal(run.clears,2);
  command(run,"left",6); command(run,"right");
  until(run,50);
  assert.equal(run.lane,0);
  until(run,60.1);
  command(run,"jump");
  until(run,74.9);
  assert.ok(run.roofTime>.15,`roof ${run.roofTime.toFixed(3)} s`);
  assert.equal(run.y,S.ROOF);
  command(run,"jump",8);
  assert.ok(run.y>S.ROOF);
  while(run.y>.45||run.vy>=0) S.tick(run);
  command(run,"roll");
  advance(run,()=>run.roll>0,1);
  assert.equal(run.warning,false);
});

test("Cat Runner: shield absorbs one crash, two hits catch the runner, one revive resets warning",()=>{
  const run=S.create(S.load(null),1,day);
  command(run,"board");
  until(run,23);
  assert.equal(run.charge,0); assert.equal(run.board,0); assert.equal(run.warning,false);
  assert.ok(run.events.includes("shield"));
  until(run,46); assert.equal(run.warning,true); assert.equal(run.dead,false);
  advance(run,()=>run.dead); assert.ok(run.z>64.7&&run.z<65.2);
  assert.ok(S.revive(run)); assert.equal(run.warning,false); assert.ok(run.grace>1);
  run.dead=true; assert.equal(S.revive(run),false);
});

test("Cat Runner: powers change collection and score, and jet creates a protected sky corridor",()=>{
  const run=S.create(S.load(null),4,day);
  until(run,7);
  assert.ok(run.magnet>8);
  until(run,16);
  assert.ok(run.coins>0,"magnet picked a coin from another lane or height");
  for(const [index,name] of [[1,"double"],[2,"jet"],[3,"board"]]) {
    const z=index*S.BLOCK+6,lane=S.chunk(4,index).powerLane;
    run.z=z-1; run.x=run.lane=lane;
    if(name==="double") {
      const before=run.score;
      until(run,z+2);
      assert.ok(run.double>11&&run.score-before>(run.z-z+1)*1.6);
    } else if(name==="jet") {
      until(run,z+12);
      assert.ok(run.flight>.95&&run.entities.some(e=>e.kind==="coin"&&e.height>S.SKY));
      assert.equal(run.warning,false);
    } else {
      run.jet=run.flight=run.y=0;
      until(run,z+1);
      assert.ok(run.board>20);
    }
  }
});

test("Cat Runner: three parallel missions increase score multiplier, daily letters and unlocked skins persist once",()=>{
  const p=S.load(null),r=S.create(p,30,day);
  r.z=360;r.coins=44;r.powers=3;r.score=870;r.letters=15;
  assert.deepEqual(S.bank(p,r),{best:true,treasure:100,completed:true,reward:140});
  assert.equal(S.bank(p,r),null);
  assert.equal(S.multiplier(p),2);assert.deepEqual(p.progress,[0,0,0]);
  assert.equal(S.bank(p,S.create(p,3,day)).treasure,0);
  assert.equal(S.dayMask(p,"2026-04-12"),0);
  assert.ok(S.equip(p,"avatar",1)); assert.ok(S.equip(p,"board",1)); assert.equal(p.coins,9);
  assert.ok(S.equip(p,"avatar",0)); assert.ok(S.equip(p,"avatar",1)); assert.equal(p.coins,9);
  assert.equal(S.equip(p,"board",3),false);
  assert.deepEqual(S.load(JSON.parse(JSON.stringify(p))),p);
});
