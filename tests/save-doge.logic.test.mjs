import assert from "node:assert/strict";
import { test } from "node:test";
import S from "../games/save-doge/core.js";
import P from "../games/save-doge/physics.js";

function draw(run,points) {
  assert.ok(S.begin(run,...points[0]),`level ${run.level.n} start`);
  for (let i=1;i<points.length;i++) {
    const [x,y]=points[i-1],[a,b]=points[i],count=Math.ceil(Math.hypot(a-x,b-y)/14);
    for (let j=1;j<=count;j++) assert.ok(S.extend(run,x+(a-x)*j/count,y+(b-y)*j/count),`level ${run.level.n} segment ${i}`);
  }
  assert.ok(S.release(run));
}

test("Save Doge: all 30 stored strokes survive 10 seconds using the production physics and bees",(t)=>{
  const layouts=new Set(),items=new Set(),hazards=new Set();
  for (let level=1;level<=S.LEVELS;level++) {
    const run=S.create(level);
    const { items:terrain,hives,dog,hazards:danger }=run.level;
    layouts.add(JSON.stringify([terrain,hives,dog,danger]));
    for (const o of run.level.items) items.add(o.kind);
    for (const h of run.level.hazards) hazards.add(h.kind);
    draw(run,run.level.ref);
    for (let i=0;i<1200 && run.phase==="swarm";i++) S.step(run);
    assert.equal(run.phase,"won",`level ${level} ${run.cause||""} at ${run.t.toFixed(2)}s`);
    assert.equal(run.t,10);
    assert.equal(S.stars(run),3);
    assert.ok(run.bees.length>=12 && run.shield.shape.length>1);
  }
  assert.equal(layouts.size,30);
  for (const id of ["ramp","spring","crate","seesaw","bomb","portalA","portalB","fan"]) assert.ok(items.has(id),id);
  assert.deepEqual(hazards,new Set(["water","lava","spikes"]));
  t.diagnostic("30/30 reference strokes replayed for 10.0 seconds each; all earned three stars");
});

test("Save Doge: stroke can't start on the dog or tunnel through it; ink and star thresholds are enforced",()=>{
  const run=S.create(1);
  assert.equal(S.begin(run,run.dog.x,run.dog.y),false);
  assert.ok(S.begin(run,run.dog.x-45,run.dog.y));
  S.extend(run,run.dog.x+45,run.dog.y);
  assert.ok(run.stroke.at(-1)[0]<run.dog.x-S.DOG);
  S.cancel(run);
  assert.ok(S.begin(run,60,198));
  for (let i=0;i<20;i++) S.extend(run,i%2?80:300,198);
  assert.ok(run.ink<=run.level.ink && run.ink>=run.level.ink-.2);
  for (const [ratio,stars] of [[.7,3],[.9,2],[.99,1]]) {
    assert.equal(S.stars({ ...run,phase:"won",ink:run.level.ink*ratio }),stars);
  }
  for (const [raw,shown,stars] of [[82.9,83,3],[83.4,83,3],[83.6,84,2],[94.4,94,2],[94.6,95,1]]) {
    const cleared={ ...run,phase:"won",ink:run.level.ink*raw/100 };
    assert.equal(S.inkPercent(cleared),shown);
    assert.equal(S.stars(cleared),stars);
  }
});

test("Save Doge: a misplaced line fails to protect the dog; hazard variants end the attempt",()=>{
  for (const level of [1,16]) {
    const r=S.create(level);
    draw(r,[[221,190],[249,205]]);
    for (let i=0;i<1200&&r.phase==="swarm";i++) S.step(r);
    assert.equal(r.phase,"lost",`level ${level}`);
    assert.equal(r.cause,"bee");
  }
  for (const level of [6,7,8]) {
    const r=S.create(level),[h]=r.level.hazards;
    draw(r,r.level.ref);
    Object.assign(r.dog,{ x:h.x+h.w/2,y:h.y+h.h/2 });
    S.step(r);
    assert.equal(r.cause,h.kind);
  }
});

test("Save Doge: bee pressure and ink constraint rise and generic shelters fail at choke points",()=>{
  let count=0,speed=0,portion=0;
  for (let n=1;n<=S.LEVELS;n++) {
    const { beeCount,beeSpeed,ref,ink }=S.create(n).level;
    const length=ref.slice(1).reduce((sum,[x,y],i)=>sum+Math.hypot(x-ref[i][0],y-ref[i][1]),0);
    assert.ok(beeCount>=count && beeSpeed>speed && length/ink>=portion-.005);
    [count,speed,portion]=[beeCount,beeSpeed,length/ink];
  }
  for (const n of [16,26,28,30]) {
    const [x,y]=S.create(n).level.dog;
    for (const points of [
      [[x-72,y-53],[x+72,y-53]],
      [[x-8,y-6],[x+40,y-6],[x+40,y-40],[x-8,y-40],[x-8,y-6]],
    ]) {
      const run=S.create(n);
      S.begin(run,...points[0]);
      for (const [i,[u,v]] of points.slice(1).entries()) {
        const [a,b]=points[i],steps=Math.ceil(Math.hypot(u-a,v-b)/14);
        for (let j=1;j<=steps;j++) S.extend(run,a+(u-a)*j/steps,b+(v-b)*j/steps);
      }
      if (S.release(run)) {
        while (run.phase==="swarm") S.step(run);
        assert.equal(run.phase,"lost",`level ${n}`);
      } else assert.equal(run.phase,"draw",`level ${n}: terrain blocks the stroke`);
    }
  }
});

test("Save Doge: convex bodies stack, slope contacts rotate, springs bounce, and a fixed hinge responds to load",()=>{
  const ground=P.body(0,180,[P.box(350,24)]),a=P.body(0,143,[P.box(30,30)],{ mass:1 }),b=P.body(0,109,[P.box(28,28)],{ mass:1 });
  for (let i=0;i<680;i++) P.step([ground,a,b],S.DT);
  assert.ok(Math.abs(a.y-153)<1 && Math.abs(b.y-124)<1);
  assert.ok(Math.abs(a.vy)<1 && Math.abs(b.vy)<1);
  const ramp=P.body(0,150,[P.box(140,15)],{ angle:.3 }),crate=P.body(-30,99,[P.box(26,26)],{ mass:1 });
  for (let i=0;i<90;i++) P.step([ramp,crate],S.DT);
  assert.ok(Math.abs(crate.angle)>.09);
  const spring=P.body(0,100,[P.box(50,12)],{ kind:"spring" }),orb=P.body(0,54,[P.disc(10)],{ mass:1 });
  let up=false;
  for (let i=0;i<120;i++) { P.step([spring,orb],S.DT); up ||= orb.vy< -150; }
  assert.ok(up);
  const pivot=P.body(0,120,[P.box(90,12)],{ pivot:true,mass:5 }),load=P.body(26,79,[P.box(24,24)],{ mass:1 });
  for (let i=0;i<60;i++) P.step([pivot,load],S.DT);
  assert.equal(pivot.x,0); assert.equal(pivot.y,120); assert.ok(Math.abs(pivot.angle)>.08);
});

test("Save Doge: portal transfer, fan lift and an ink-triggered explosion change the physics state",()=>{
  const portal=S.create(21);
  draw(portal,portal.level.ref);
  const [src,exit]=portal.features.filter((o)=>o.kind.startsWith("portal"));
  Object.assign(portal.shield,{ x:src.x,y:src.y });
  S.step(portal);
  assert.ok(portal.events.some((e)=>e.type==="portal" && Math.abs(e.x-exit.x)<=22));
  const jet=portal.features.find((o)=>o.kind==="fan");
  const fly={ x:jet.x,y:jet.y-38,vx:0,vy:0,spd:0,phase:0 };
  portal.bees.push(fly); S.step(portal);
  assert.ok(fly.vy<0);
  const barrel=S.create(18);
  draw(barrel,barrel.level.ref);
  const bomb=barrel.bodies.find((b)=>b.kind==="bomb");
  bomb.touch=new Set(["ink"]);
  S.step(barrel); assert.ok(bomb.fuse>barrel.t);
  for (let i=0;i<62;i++) S.step(barrel);
  assert.ok(barrel.events.some((e)=>e.type==="pop"));
  assert.ok(!barrel.bodies.includes(bomb));
});
