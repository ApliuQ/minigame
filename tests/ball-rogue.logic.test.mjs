import assert from "node:assert/strict";
import { test } from "node:test";
import S from "../games/ball-rogue/core.js";

const runShot=(run,dir)=>{
  assert.ok(S.shoot(run,dir));
  for (let i=0;i<2400 && run.phase==="fire";i++) S.step(run);
  assert.notEqual(run.phase,"fire");
};

test("Ball Rogue: swept circle finds fast face and corner hits without false corner collisions",()=>{
  const box={ x:100,y:200,w:44,h:44 };
  assert.deepEqual(S.sweep(120,400,0,-300,5,box),{ t:151/300,nx:0,ny:1 });
  const corner=S.sweep(80,180,40,40,5,box);
  assert.ok(corner.t<.5 && Math.abs(corner.nx+Math.SQRT1_2)<1e-9 && Math.abs(corner.ny+Math.SQRT1_2)<1e-9);
  assert.equal(S.sweep(90,197,5.9,0,5,box),null);
  const r=S.create(undefined,8),dir=S.direction(130,-45);
  const points=S.prediction(r,dir);
  assert.equal(points.length,3);
  assert.ok(Math.abs(points[1].x-(S.RIGHT-S.radius(r)))<1e-9);
  assert.ok(points[2].x<points[1].x);
  assert.ok(S.prediction(r,S.direction(0,-100))[1].y>S.TOP+S.radius(r));
  r.relics.pierce=1;
  assert.equal(S.prediction(r,S.direction(0,-100))[1].y,S.TOP+S.radius(r));
});

test("Ball Rogue: volley picks up permanent extra marbles; returning advances and fifth turn offers stackable relics",()=>{
  const r=S.create(undefined,14);
  assert.equal(S.direction(0,60),null);
  runShot(r,S.direction(0,-150));
  assert.equal(r.turn,2); assert.equal(r.count,8); assert.ok(r.coins>=5);
  for (let i=0;i<4;i++) {
    assert.ok(S.shoot(r,S.direction(0,-100))); assert.ok(S.finish(r));
  }
  assert.equal(r.turn,6); assert.equal(r.phase,"relic");
  assert.equal(new Set(r.options).size,3);
  const id=r.options[0]; r.relics[id]=1;
  assert.equal(S.choose(r,"invalid"),false);
  assert.ok(S.choose(r,id)); assert.equal(r.relics[id],2);
  while (r.phase!=="lost") {
    if (r.phase==="relic") S.choose(r,r.options[0]);
    assert.ok(S.shoot(r,S.direction(0,-100))); S.finish(r);
    assert.ok(r.turn<20);
  }
});

test("Ball Rogue: pierce and split combine; blast chains require the relic",()=>{
  for (const chain of [0,1]) {
    const r=S.create(undefined,1);
    r.bricks=[]; r.rings=[]; r.count=4;
    const a=S.addBrick(r,3,4,"bomb",1),b=S.addBrick(r,4,4,"bomb",1),c=S.addBrick(r,5,4,"normal",3);
    r.relics={ chain,pierce:1,split:3 };
    const survivor=S.addBrick(r,3,2,"normal",45);
    assert.ok(S.shoot(r,S.direction(0,-100)));
    for (let i=0;i<110;i++) S.step(r);
    assert.ok(a.hp<=0 && b.hp<=0);
    assert.equal(c.hp<=0,Boolean(chain));
    assert.ok(survivor.hp<45);
    assert.ok(r.launched>4);
  }
});

test("Ball Rogue: healing, shifting and Boss shield pulses resolve on turn end",()=>{
  const r=S.create(undefined,21);
  r.bricks=[]; r.rings=[]; r.turn=24;
  S.shoot(r,S.direction(0,-100)); S.finish(r);
  const boss=r.bricks.find((b)=>b.type==="boss");
  assert.equal(r.turn,25); assert.ok(boss);
  r.bricks=[boss];
  const heal=S.addBrick(r,boss.col,1,"heal",13);
  const shift=S.addBrick(r,0,2,"shift",11);
  const target=S.addBrick(r,boss.col,2,"normal",12);
  target.hp=1; boss.hp-=16;
  S.shoot(r,S.direction(0,-100)); S.finish(r);
  assert.equal(shift.col,1); assert.equal(target.hp,4); assert.equal(boss.hp,boss.max-13);
  S.choose(r,r.options[0]);
  r.bricks=[boss,heal,shift,target];
  S.shoot(r,S.direction(0,-100)); S.finish(r);
  assert.equal(boss.hp,boss.max-4);
  assert.ok(r.bricks.some((b)=>b.type==="shield" && b.armor===2 && b.row===boss.row));
  assert.ok(r.events.some((e)=>e.type==="boss"));
  assert.equal(new Set(r.bricks.map((b)=>b.row*7+b.col)).size,r.bricks.length);
});

test("Ball Rogue: Boss heals a nearby brick and caps its own regeneration at full health",()=>{
  const r=S.create(undefined,21);
  r.bricks=[]; r.rings=[];
  const boss=S.addBrick(r,3,1,"boss",50),near=S.addBrick(r,3,2,"normal",20),far=S.addBrick(r,5,2,"normal",20);
  boss.age=1; boss.hp=48; near.hp=10; far.hp=10;
  S.shoot(r,S.direction(0,-100)); S.finish(r);
  assert.equal(boss.hp,50);
  assert.equal(near.hp,15);
  assert.equal(far.hp,10);
});

test("Ball Rogue: corrupt ownership cannot unlock cosmetics or starter relics; the run seed replays the opening",()=>{
  const p=S.profileFrom({owned:"peach aqua",skin:"aqua",starters:"magnet",active:["magnet"]});
  assert.deepEqual(p.owned,["moon"]);
  assert.equal(p.skin,"moon");
  assert.deepEqual(p.starters,[]);
  assert.deepEqual(p.active,[]);
  assert.deepEqual(S.profileFrom({owned:["peach","aqua","constructor","aqua"]}).owned,["moon","peach","aqua"]);
  const a=S.create(p),b=S.create(p,a.seed);
  assert.ok(Number.isInteger(a.seed) && a.seed>0);
  assert.deepEqual(a.bricks,b.bricks);
  assert.deepEqual(a.rings,b.rings);
});

test("Ball Rogue: a trajectory search survives the first Boss and uses the regular progression", (t)=>{
  const a=S.create(undefined,991);
  let sawBoss=false;
  while (a.turn<=25 && a.phase!=="lost") {
    if (a.phase==="relic") S.choose(a,a.options.find((id)=>["quiver","pierce","split","flame"].includes(id))??a.options[0]);
    sawBoss ||= a.bricks.some((b)=>b.type==="boss");
    let best=-Infinity,opt;
    for (let i=-18;i<=18;i++) {
      const r={ ...a,bricks:a.bricks.map((b)=>({...b})),rings:a.rings.map((b)=>({...b})),events:[],random:()=>.6 };
      const d=S.direction(i*11,-100);
      runShot(r,d);
      const score=(r.coins-a.coins)*.7+(r.count-a.count)*3+r.combo*.17
        -r.bricks.reduce((n,b)=>n+b.hp*(b.row/4)**3,0)-(r.phase==="lost" ? 1e4 : 0);
      if (score>best) { best=score; opt=d; }
    }
    runShot(a,opt); a.events.length=0;
  }
  assert.ok(sawBoss);
  assert.equal(a.turn,26);
  assert.equal(a.bricks.some((b)=>b.type==="boss"),false);
  t.diagnostic(`seed 991: first Boss cleared, ${a.count} marbles, best combo ${a.topCombo}`);
});

test("Ball Rogue: spending, equipping starters and banking cannot charge twice or duplicate earnings",()=>{
  const p=S.profileFrom({ coins:38,skin:"fake" });
  assert.equal(S.buy(p,"lilac"),false);
  assert.ok(S.buy(p,"peach"));
  assert.ok(S.buy(p,"magnet",true));
  assert.equal(p.coins,5);
  const r=S.create(p,1);
  assert.equal(r.skin,"peach"); assert.equal(r.relics.magnet,1);
  assert.ok(S.buy(p,"magnet",true));
  assert.deepEqual(S.profileFrom(p).active,[]);
  r.coins=7; assert.ok(S.bank(r,p)); assert.equal(S.bank(r,p),false);
  assert.equal(p.coins,12); assert.equal(p.best,1);
});
