import assert from "node:assert/strict";
import test from "node:test";
import "../games/beat-cat/core.js";
import "../games/beat-cat/audio.js";

const B=globalThis.BeatCat;

test("Beat Cat: scheduled synthesizer sources cover every note head on all 24 charts",()=>{
  const param=()=>({setValueAtTime(){},exponentialRampToValueAtTime(){}});
  for(const song of B.songs) {
    const onsets=[];
    const node=()=>({connect:(dest)=>dest,disconnect(){},gain:param(),frequency:param(),
      start:(t)=>onsets.push(t),stop(){}});
    const context={currentTime:0,destination:node(),sampleRate:8000,createGain:node,
      createOscillator:node,createBufferSource:node,createBiquadFilter:node,
      createBuffer:(_,size)=>({getChannelData:()=>new Float32Array(size)})};
    const synth=globalThis.BeatCatAudio.synth(context);
    const heads=[0,1,2].flatMap((difficulty)=>B.chart(song,difficulty).map((note)=>({...note,difficulty})));
    for(const time of [...new Set(heads.map((note)=>note.time))]) {
      const start=synth.play(song,time);
      synth.stop();
      assert.ok(onsets.some((onset)=>Math.abs(onset-start-time)<=.03),
        `${song.name} charts ${heads.filter((n)=>n.time===time).map((n)=>n.difficulty)} · step ${heads.find((n)=>n.time===time).step} at ${time.toFixed(3)}s`);
      onsets.length=0;
    }
  }
});

test("Beat Cat: all 24 charts share their melody clock and obey hand occupancy",(t)=>{
  assert.equal(B.songs.length,8);
  assert.equal(new Set(B.songs.map((s)=>s.rhythm)).size,8);
  const densities=[];
  for(const song of B.songs) {
    const rows=B.sequence(song);
    assert.equal(rows.length,B.STEPS);
    assert.ok(new Set(rows.map((r)=>r.lead)).size>=5);
    assert.deepEqual([...new Set(rows.map((r)=>r.section))],["intro","verse","chorus","break","outro"]);
    assert.ok(B.create(song,0).end>=60&&B.create(song,0).end<=100);
    const charts=[0,1,2].map((d)=>B.chart(song,d));
    const counts=charts.map((notes)=>notes.length);
    assert.ok(counts[0]<counts[1]&&counts[1]<counts[2]);
    for(const [d,notes] of charts.entries()) {
      assert.equal(B.verify(notes,song,d),true,song.name);
      assert.ok(notes.length>=[80,180,350][d]&&notes.length<=[150,300,550][d]);
      assert.ok(notes.some((n)=>n.kind==="hold")&&notes.some((n)=>n.kind==="slide"));
      assert.ok(notes.every((n)=>n.time===rows[n.step].time));
    }
    const hard=charts[2],chords=hard.filter((n,i)=>n.time===hard[i-1]?.time);
    assert.ok(chords.length>=15);
    assert.ok(hard.filter((n)=>n.kind==="hold"&&hard.some((p)=>p.kind==="tap"&&p.time>n.time&&
      p.time<n.end&&Math.floor(p.lane/2)!==Math.floor(n.lane/2))).length>=20);
    const invalid=charts[0].map((n)=>({...n}));
    invalid[1].time=invalid[0].time;
    assert.equal(B.verify(invalid,song,0),false);
    const opposite=hard.findIndex((n,i)=>n.time===hard[i-1]?.time);
    const sameHand=hard.map((n,i)=>i===opposite?{...n,lane:hard[i-1].lane^1}:n);
    assert.equal(B.verify(sameHand,song,2),false);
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
    const actions=run.notes.flatMap((n,i)=>[
      {t:n.time,fn:()=>assert.equal(B.press(run,n.lane,n.time,i),n)},
      ...(n.kind==="hold"?[{t:n.end-.02,fn:()=>B.release(run,i,n.end-.02)}]:
        n.kind==="slide"?[{t:n.time+.075,fn:()=>B.slide(run,i,n.direction,n.time+.075)}]:[]),
    ]);
    actions.sort((a,b)=>a.t-b.t).forEach(({fn})=>fn());
    B.advance(run,run.end);
    assert.equal(run.status,"finished");
    assert.equal(run.best,run.notes.length);
    assert.deepEqual(run.counts,[run.notes.length,0,0,0]);
    assert.equal(B.score(run),1e6);
    assert.equal(B.gradeFor(B.score(run)/1e6),"S");
    assert.deepEqual(B.stats(run),{accuracy:100,early:0,on:run.notes.length,late:0,bias:0,absolute:0});
  }
});

test("Beat Cat: a wrong swipe and an early hold release miss; an interrupted hold can be regripped",()=>{
  const song=B.songs[0],run=B.create(song,0);
  const hold=run.notes.find((n)=>n.kind==="hold");
  for(let i=0;i<run.notes.indexOf(hold);i++) perform(run,run.notes[i],i,i===0?.065:i===1?-.12:0);
  assert.equal(hold.kind,"hold");
  B.press(run,hold.lane,hold.time,42);
  B.interrupt(run);
  assert.equal(hold.finger,null);
  B.press(run,hold.lane,hold.time+.2,43);
  B.release(run,43,hold.end-.02);
  assert.equal(hold.grade,0);
  const swipe=run.notes.find((n)=>n.kind==="slide"&&n.time>hold.time);
  for(let i=run.notes.indexOf(hold)+1;i<run.notes.indexOf(swipe);i++) perform(run,run.notes[i],i);
  B.press(run,swipe.lane,swipe.time,42);
  B.slide(run,42,-swipe.direction,swipe.time+.04);
  assert.equal(swipe.grade,3);
  const later=run.notes.find((n)=>n.kind==="hold"&&n.time>swipe.time);
  for(let i=run.notes.indexOf(swipe)+1;i<run.notes.indexOf(later);i++) perform(run,run.notes[i],i);
  B.press(run,later.lane,later.time,1);
  B.release(run,1,later.time+.03);
  assert.equal(later.grade,3);
  assert.equal(run.counts[1],1);
  assert.equal(run.counts[2],1);
  const timing=B.stats(run);
  assert.equal(timing.early,1);
  assert.equal(timing.late,1);
  assert.ok(timing.bias<0&&timing.absolute>Math.abs(timing.bias));
  B.advance(run,run.end);
  assert.equal(run.status,"failed");
});
