import assert from "node:assert/strict";
import test from "node:test";
import "../games/car-escape/core.js";
import "../games/car-escape/levels.js";

const S=globalThis.CarEscape,L=S.levels;

test("Car Escape: all 42 boards have distinct layouts and replay their BFS minimum within the limits",()=>{
  assert.equal(L.length,42);
  const layouts=new Set(),times=[],means=[];
  for(let district=0;district<6;district++) {
    let sum=0;
    for(const l of L.slice(district*7,district*7+7)) {
      layouts.add(JSON.stringify([l.start.map((code,i)=>[code,l.cars[i]]).sort(),l.walls,l.exits,l.plate,l.turn]));
      const route=S.solve(l);
      assert.equal(route?.length,l.par,`level ${l.id}`);
      if(l.limit) assert.ok(route.length<l.limit);
      if(l.seconds) {
        assert.ok(l.seconds>route.length*3,"allow a second to aim each move plus the worst road wait and animation");
        times.push(l.seconds);
      }
      const run=S.start(l);
      for(const next of route) {
        const action=S.move(l,run.state,next.i,next.d,next.distance);
        assert.deepEqual(action,next,`level ${l.id} move ${run.moves+1}`);
        S.commit(run,action);
      }
      assert.ok(S.won(run),`level ${l.id}`);
      assert.equal(S.rating(run),3);
      sum+=l.par;
    }
    means.push(sum/7);
  }
  assert.equal(layouts.size,L.length);
  assert.ok(means.every((value,i)=>!i||value>means[i-1]));
  assert.ok(times.length>=3&&times.every((value)=>value>=50));
  assert.equal(S.solve({...L[28],turn:-1}),null);
  assert.ok(S.solve(L[41]).some((a)=>a.d===4));
});

test("Car Escape: blocked slide keeps its origin, one-way curbs and gate pressure govern exit",()=>{
  const l=S.level({cars:[[0,2,1,2],[2,3,0,2]],exits:2,plate:5,par:2});
  const run=S.start(l);
  assert.deepEqual(S.move(l,run.state,1,0,3),{why:"hit",bump:1});
  assert.deepEqual(S.move(l,run.state,1,1,2),{why:"gate",bump:1});
  assert.deepEqual(S.move(l,run.state,0,3,3),{why:"oneway",bump:1});
  assert.deepEqual(S.move(l,run.state,0,1,2),{why:"axis",bump:0});
  assert.equal(S.commit(run,S.move(l,run.state,1,0,3)),false);
  assert.deepEqual(run.state,S.initial(l));
  S.commit(run,S.move(l,run.state,0,2,2));
  assert.equal(run.state.gate,true);
  assert.deepEqual(S.move(l,run.state,1,1,2),{i:1,d:1,distance:2,to:S.OUT,gate:true});
});

test("Car Escape: rotation checks its swept corner and traffic holds for both pedestrian and car",()=>{
  const l=S.level({cars:[[1,1,0,2],[2,2,0,2]],turn:6});
  const run=S.start(l);
  assert.deepEqual(S.move(l,run.state,0,4,0),{why:"turn",bump:0});
  S.commit(run,S.move(l,run.state,1,1,4));
  assert.equal(S.move(l,run.state,0,4,0).to,31);
  for(const [time,type] of [[.2,"walk"],[3,"car"],[2,"clear"]]) {
    const traffic=S.road(time,0);
    assert.equal(traffic.type,type);
    assert.equal(S.road(time+traffic.wait,0).type,"clear");
  }
});

test("Car Escape: undo restores the gate without replenishing crane, and rewards are improvement-only",()=>{
  const run=S.start(L[21]),route=S.solve(run.l);
  S.commit(run,route[0]);
  S.commit(run,route[1]);
  assert.equal(run.state.gate,true);
  assert.ok(S.undo(run));
  assert.equal(run.state.gate,false);
  assert.equal(run.moves,1);
  S.commit(run,{i:3,d:4,to:S.OUT,gate:false},true);
  assert.ok(S.undo(run));
  assert.equal(run.crane,0);
  assert.equal(run.undo,0);
  const data=S.load(null,L.length);
  assert.deepEqual(S.award(data,run,22),{stars:1,earned:10});
  assert.deepEqual(S.award(data,run,22),{stars:1,earned:0});
  const today=S.dateKey(new Date(2026,3,11));
  assert.equal(today,"2026-04-11");
  assert.notEqual(S.dailyIndex(today,L.length),S.dailyIndex("2026-04-12",L.length));
  assert.equal(S.award(data,run,22,today).earned,15);
  assert.equal(S.award(data,run,22,today).earned,0);
  assert.equal(S.equip(data,1),false);
  data.coins=90;
  assert.ok(S.equip(data,1));
  assert.equal(data.coins,20);
  assert.deepEqual(S.load(JSON.parse(JSON.stringify(data)),42),data);
});
