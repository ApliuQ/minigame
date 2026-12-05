import assert from "node:assert/strict";
import test from "node:test";
import "../games/beat-cat/core.js";

const B=globalThis.BeatCat;

test("Beat Cat: all 24 charts share their melody clock and obey single-finger reachability",(t)=>{
  assert.equal(B.songs.length,8);
  assert.equal(new Set(B.songs.map((s)=>s.rhythm)).size,8);
  const densities=[];
  for(const song of B.songs) {
    const rows=B.sequence(song);
    assert.equal(rows.length,B.STEPS);
    assert.ok(new Set(rows.map((r)=>r.lead)).size>=5);
    const charts=[0,1,2].map((d)=>B.chart(song,d));
    const counts=charts.map((notes)=>notes.length);
    assert.ok(counts[0]<counts[1]&&counts[1]<counts[2]);
    for(const notes of charts) {
      assert.equal(B.verify(notes,song),true,song.name);
      assert.ok(notes.some((n)=>n.kind==="hold")&&notes.some((n)=>n.kind==="slide"));
      assert.ok(notes.every((n)=>n.time===rows[n.step].time));
    }
    const invalid=charts[0].map((n)=>({...n}));
    invalid[1].time=invalid[0].time;
    assert.equal(B.verify(invalid,song),false);
    densities.push(counts.join("/"));
  }
  t.diagnostic(`notes by difficulty: ${densities.join(" · ")}`);
});

test("Beat Cat: strict millisecond windows, signed calibration and stable daily recommendation",()=>{
  for(const [ms,expected] of [[0,0],[45,0],[46,1],[90,1],[91,2],[140,2],[141,3]]) {
    assert.equal(B.judgment(ms/1000),expected);
    assert.equal(B.judgment(-ms/1000),expected);
  }
  assert.equal(B.calibration([.038,.044,.042,.28]),43);
  assert.equal(B.calibration([-.25,-.24,-.26,-.23]),-180);
  assert.equal(B.calibration([.04,.02,.01]),null);
  assert.equal(B.recommendation(20000),B.recommendation(20008));
  assert.notEqual(B.recommendation(20000),B.recommendation(20001));
  assert.deepEqual([8,9,10,11].map((day)=>B.recommendation(day,3)),[2,0,1,2]);
});

function perform(run,n,id,offset=0) {
  assert.equal(B.press(run,n.lane,n.time+offset,id),n);
  if(n.kind==="hold") B.release(run,id,n.end-.05);
  if(n.kind==="slide") B.slide(run,id,n.direction,n.time+.075);
}

test("Beat Cat: tap, hold and slide can earn a perfect full combo on every chart",()=>{
  for(const song of B.songs) for(let d=0;d<3;d++) {
    const run=B.create(song,d);
    run.notes.forEach((n,i)=>perform(run,n,i));
    B.advance(run,run.end);
    assert.equal(run.status,"finished");
    assert.equal(run.best,run.notes.length);
    assert.deepEqual(run.counts,[run.notes.length,0,0,0]);
    assert.equal(B.score(run),1e6);
    assert.equal(B.gradeFor(B.score(run)/1e6),"S");
  }
});

test("Beat Cat: a wrong swipe and an early hold release miss; an interrupted hold can be regripped",()=>{
  const song=B.songs[0],run=B.create(song,0);
  for(let i=0;i<3;i++) perform(run,run.notes[i],i,i===0?.065:i===1?-.12:0);
  const hold=run.notes[3];
  assert.equal(hold.kind,"hold");
  B.press(run,hold.lane,hold.time,42);
  B.interrupt(run);
  assert.equal(hold.finger,null);
  B.press(run,hold.lane,hold.time+.2,43);
  B.release(run,43,hold.end-.02);
  assert.equal(hold.grade,0);
  const swipe=run.notes.find((n)=>n.kind==="slide");
  B.press(run,swipe.lane,swipe.time,42);
  B.slide(run,42,-swipe.direction,swipe.time+.04);
  assert.equal(swipe.grade,3);
  const later=run.notes.find((n)=>n.kind==="hold"&&n.time>swipe.time);
  B.press(run,later.lane,later.time,1);
  B.release(run,1,later.time+.03);
  assert.equal(later.grade,3);
  assert.equal(run.counts[1],1);
  assert.equal(run.counts[2],1);
  B.advance(run,run.end);
  assert.equal(run.status,"failed");
});
