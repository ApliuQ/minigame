import assert from "node:assert/strict";
import test from "node:test";
import Ball from "../games/ball-rogue/core.js";
import Block from "../games/block-blast/core.js";
import Tile from "../games/cat-tile/core.js";
import Fish from "../games/deep-fishing/core.js";
import Hole from "../games/hole-city/core.js";
import Doge from "../games/save-doge/levels.js";
import Screw from "../games/screw-jam/core.js";
import Sky from "../games/sky-stack/core.js";
import Snake from "../games/snake-io/core.js";
import Star from "../games/star-merge/physics.js";
import Tea from "../games/tea-shop/core.js";
import Tiny from "../games/tiny-survivor/core.js";
import Veggie from "../games/veggie-defense/core.js";
import "../games/beat-cat/core.js";
import "../games/car-escape/core.js";
import "../games/car-escape/levels.js";
import "../games/cat-runner/core.js";
import "../games/merge-manor/core.js";

const { BeatCat, CarEscape, CatRunner, MergeManor }=globalThis;
const series=(n,f)=>Array.from({ length:n },(_,i)=>f(i));
const mean=(values)=>values.reduce((sum,n)=>sum+n,0)/values.length;
function bands(values,width) {
  return series(Math.ceil(values.length/width),(i)=>mean(values.slice(i*width,(i+1)*width)));
}
function increasing(name,measure) {
  test(`Difficulty curve: ${name}`,(t)=>{
    const values=measure();
    t.diagnostic(values.map((n)=>n.toFixed(2)).join(" → "));
    assert.ok(values.length>1 && values.every((n,i)=>Number.isFinite(n)&&(!i||n>values[i-1])),String(values));
  });
}

increasing("Cat Tile, picks per five levels",()=>bands(series(Tile.levelCount,(i)=>Tile.makeBoard({ level:i+1 }).solution.length),5));
increasing("Screw Jam, screws per five orders",()=>bands(series(Screw.LEVELS,(i)=>Screw.generate(i+1).boards.length*3),5));
increasing("Block Blast, built-in route length per six levels",()=>bands(series(Block.LEVELS,(i)=>Block.adventure(i).route.length),6));
increasing("Veggie Defense, total scheduled enemy HP per three levels",()=>bands(series(Veggie.LEVELS,(i)=>{
  const level=Veggie.generate(i+1);
  return level.waves.flat().reduce((sum,enemy)=>sum+Veggie.PESTS[enemy.type].hp*level.hpScale,0);
}),3));
increasing("Ball Rogue, new-row HP per five turns on an empty board",()=>{
  const run=Ball.create(undefined,9824), hp=[run.bricks.reduce((sum,b)=>sum+b.hp,0)];
  for (let i=1;i<30;i++) {
    run.bricks=[]; run.rings=[]; run.phase="fire";
    Ball.finish(run);
    hp.push(run.bricks.reduce((sum,b)=>sum+b.hp,0));
  }
  return bands(hp,5);
});
increasing("Car Escape, verified BFS par per district",()=>bands(CarEscape.levels.map((l)=>l.par),7));
increasing("Beat Cat, mean chart notes across all songs by tier",()=>series(3,(tier)=>
  mean(BeatCat.songs.map((song)=>BeatCat.chart(song,tier).length))));
increasing("Beat Cat, qualifying scores for the seven song unlocks",()=>series(BeatCat.songs.length-1,BeatCat.unlockScore));
increasing("Deep Fishing, jellyfish horizontal speed by region",()=>Fish.REGIONS.map((region)=>{
  const run=Fish.create({ ...Fish.profile(),region:region.i },region.i,934);
  run.fish=run.fish.filter((f)=>f.spec===Fish.JELLY);
  run.schools=run.fish.map((f)=>[f]);
  const jelly=run.fish[0],x=195;
  Object.assign(jelly,{ x,wave:-Fish.DT });
  run.phase="up"; run.depth=jelly.home;
  Fish.step(run);
  assert.equal(run.phase,"up");
  return (jelly.x-x)/Fish.DT;
}));
increasing("Merge Manor, base items per five repair orders from an empty board",()=>bands(MergeManor.tasks.map((_,i)=>{
  const save=MergeManor.create(0);
  save.done=i; save.board.fill(0);
  return MergeManor.needed(save,0)+MergeManor.needed(save,1);
}),5));
increasing("Tiny Survivor, regular enemy spawns in the first ten seconds of each wave",()=>series(5,(wave)=>{
  const run=Tiny.createRun(undefined,781);
  run.time=wave*60; run.nextElite=run.nextSupply=Infinity;
  run.player.hp=run.needed=Infinity;
  while (run.time<wave*60+10 && run.status==="live") Tiny.step(run,1,0);
  assert.ok(run.time>=wave*60+10);
  return run.spawnId;
}));
for (const mode of ["endless","timed"]) increasing(`Snake IO, unboosted bot speed after 30, 120 and 240 seconds (${mode})`,()=>[30,120,240].map((time)=>{
  const run=Snake.create(undefined,mode,782), bot=run.snakes[1];
  run.t=time; bot.think=Infinity;
  const { x,y }=bot;
  Snake.step(run);
  return Math.hypot(bot.x-x,bot.y-y)/Snake.DT;
}));
increasing("Sky Stack, mover speed per 25-floor segment, fixed seed",()=>{
  const run=Sky.create(undefined,"endless",undefined,1254), speeds=[];
  for (let i=0;i<125;i++) {
    const mover=run.mover;
    speeds.push(mover.speed);
    assert.ok(Sky.drop(run,Math.PI/(2*mover.speed)),`floor ${i+1}`);
  }
  return bands(speeds,25);
});
increasing("Tea Shop, customer orders per five days",()=>bands(series(Tea.DAYS,(i)=>Tea.generate(i+1).total),5));
increasing("Cat Runner, mean running speed through the three 450-metre bands before the cap",()=>bands(series(9,(i)=>{
  const run=CatRunner.create(CatRunner.load({}),781);
  run.z=i*150;
  CatRunner.tick(run);
  return run.speed;
}),3));
increasing("Star Merge, board area occupied by each tier",()=>Star.TIERS.map(({ radius })=>Math.PI*radius**2));
increasing("Hole City, objective fraction per second by classic map",()=>Hole.THEMES.map(({ pct,limit })=>100*pct/limit));
increasing("Save Doge, total initial bee speed budget per five levels",()=>bands(series(Doge.count,(i)=>{
  const level=Doge.level(i+1);
  return series(level.beeCount,(j)=>level.beeSpeed+j*37%26).reduce((sum,n)=>sum+n,0);
}),5));
