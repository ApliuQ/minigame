(function(g) {
  "use strict";
  const INTRO=2.2,STEPS=576,WINDOWS=[.045,.09,.14];
  const weights=[1,.8,.5,0],names=["Perfect","Great","Good","Miss"];
  const sections=[
    {bar:0,id:"intro",name:"前奏"},{bar:4,id:"verse",name:"主歌"},
    {bar:12,id:"chorus",name:"副歌"},{bar:20,id:"break",name:"间奏"},
    {bar:24,id:"chorus",name:"副歌再现"},{bar:33,id:"outro",name:"尾声"},
  ];
  const songs=[
    {name:"棉花糖电台",style:"流行",bpm:104,key:60,color:"#fa9f99",wave:"triangle",swing:0,scale:[0,2,4,5,7,9,11],chords:[0,4,5,3],motif:[0,2,4,4,2,1,0,2],rhythm:"pop"},
    {name:"霓虹猫步",style:"电子",bpm:128,key:57,color:"#62dfd7",wave:"sawtooth",swing:0,scale:[0,2,3,5,7,8,10],chords:[0,5,2,6],motif:[0,4,1,6,0,4,3,2],rhythm:"house"},
    {name:"午夜鱼罐头",style:"摇摆爵士",bpm:112,key:58,color:"#e8b675",wave:"triangle",swing:.29,scale:[0,2,3,5,7,9,10],chords:[1,4,0,3],motif:[2,4,3,1,5,4,2,0],rhythm:"swing"},
    {name:"月下瓦檐",style:"古风五声",bpm:94,key:62,color:"#b0d2aa",wave:"sine",swing:0,scale:[0,2,4,7,9],chords:[0,3,1,4],motif:[0,1,3,4,3,2,1,0],rhythm:"waltz"},
    {name:"像素鱼跃",style:"8-bit",bpm:138,key:65,color:"#e6d36f",wave:"square",swing:0,scale:[0,2,4,5,7,9,11],chords:[0,2,3,4],motif:[0,4,0,2,6,4,2,1],rhythm:"chip"},
    {name:"雨滴便签",style:"Lo-fi",bpm:98,key:53,color:"#c1a5df",wave:"sine",swing:.15,scale:[0,2,3,5,7,8,10],chords:[3,0,5,2],motif:[4,2,1,1,3,5,4,2],rhythm:"half"},
    {name:"屋顶散步",style:"放克",bpm:119,key:55,color:"#ffb181",wave:"triangle",swing:.12,scale:[0,2,3,5,7,9,10],chords:[0,3,0,4],motif:[0,0,3,2,5,3,1,4],rhythm:"funk"},
    {name:"极光巡游",style:"合成波",bpm:122,key:59,color:"#92a9f6",wave:"sawtooth",swing:0,scale:[0,2,3,5,7,8,10],chords:[0,5,6,4],motif:[0,2,6,4,3,6,2,1],rhythm:"wave"},
  ];
  const beat=(song)=>60/song.bpm;
  const at=(song,step)=>INTRO+(step+[0,1,2,1][step%4]*song.swing)*beat(song)/4;
  const sectionAt=(bar)=>sections.findLast((entry)=>bar>=entry.bar)??sections[0];
  function pitch(song,degree) {
    const n=song.scale.length;
    return song.key+song.scale[(degree%n+n)%n]+12*Math.floor(degree/n);
  }
  function sequence(song) {
    const rows=[];
    for(let i=0;i<STEPS;i++) {
      const bar=Math.floor(i/16),k=Math.floor(i%16/2),section=sectionAt(bar);
      const root=song.chords[(bar+(section.id==="break"?2:0))%4];
      const phrase=bar%4===3?[0,1,0,-1,0,2,1,0][k]:0;
      const shift=section.id==="chorus"?2:section.id==="break"?4:0;
      const degree=song.motif[(k+shift+(bar%3===2?2:0))%8]+phrase+root+(i%2?1:0);
      const register=section.id==="chorus"&&k>=4?12:section.id==="outro"?-12:0;
      rows.push({i,time:at(song,i),lead:pitch(song,degree)+register,degree,section:section.id,
        bass:pitch(song,root+(k===5?4:k===7?2:0))-24,
        chord:[0,2,4,song.rhythm==="swing"?6:8].map((d)=>pitch(song,root+d)-12)});
    }
    return rows;
  }
  function chart(song,difficulty) {
    const notes=[],rows=sequence(song),period=beat(song);
    const available=[0,0];
    let turn=0;
    function add(row,side,kind) {
      const lane=side*2+(row.degree+Math.floor(row.i/16)+Math.floor(row.i/2))%2;
      const end=kind==="hold"?row.time+period*(difficulty===2?1.32:.82):row.time;
      const direction=lane%2?-1:1;
      notes.push({lane,time:row.time,kind,end,direction,step:row.i,status:"pending"});
      available[side]=end+(kind==="hold"?.065:kind==="slide"?.26:.13);
    }
    for(const row of rows) {
      const {i,time,section}=row,bar=Math.floor(i/16),step=i%16;
      const quiet=section==="intro"||section==="break"||section==="outro";
      const chorus=section==="chorus";
      const pattern=difficulty===0?(quiet?[0,8]:[0,6,12]):difficulty===1?
        (quiet?[0,4,8,12,14]:[0,2,5,8,11,14]):quiet?[0,2,4,6,8,10,12,14]:
          chorus?(song.bpm>=122?[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14]:
            [0,1,2,4,5,6,8,9,10,12,13,14]):[0,2,3,4,6,8,10,11,12,14];
      if(!pattern.includes(step)) continue;
      if(difficulty<2) {
        if(time<Math.max(...available)-1e-8) continue;
        add(row,turn++%2,step===0&&bar%4===1?"hold":step===8&&bar%4===2||step===12&&bar%4===0?"slide":"tap");
      } else {
        const ready=[turn,1-turn].filter((side)=>time>=available[side]-1e-8);
        if(!ready.length) continue;
        const chord=ready.length===2&&!quiet&&(step===0||chorus&&step===8);
        if(chord) {
          add(row,0,"tap"); add(row,1,"tap");
        } else {
          const side=ready[0];
          const kind=(step===4&&!quiet||step===8&&quiet&&bar%2===0)?"hold":
            (step===10&&bar%2===1||step===14&&chorus&&bar%3===0)?"slide":"tap";
          add(row,side,kind); turn=1-side;
        }
      }
    }
    return notes;
  }
  function verify(notes,song,difficulty) {
    const free=[0,0];
    let last=-Infinity;
    return notes.every((n)=>{
      const side=Math.floor(n.lane/2);
      const valid=Number.isInteger(n.lane)&&n.lane>=0&&n.lane<4&&
        Number.isInteger(n.step)&&n.step>=0&&n.step<STEPS&&["tap","hold","slide"].includes(n.kind)&&
        Math.abs(n.time-at(song,n.step))<1e-8&&n.end>=n.time&&n.time>=last-1e-8&&
        n.time>=(difficulty===2?free[side]:Math.max(...free))-1e-8&&
        (n.kind!=="slide"||Math.abs(n.direction)===1&&Math.floor((n.lane+n.direction)/2)===side)&&
        (n.kind!=="hold"||n.end-n.time>=.30)&&n.end<at(song,STEPS+1);
      free[side]=n.end+(n.kind==="hold"?.065:n.kind==="slide"?.26:.13);
      last=n.time;
      return valid;
    });
  }
  const gradeFor=(points)=>points>=.95?"S":points>=.83?"A":points>=.68?"B":"C";
  function judgment(delta) {
    const i=WINDOWS.findIndex((w)=>Math.abs(delta)<=w+1e-9);
    return i<0?3:i;
  }
  function create(song,difficulty) {
    return {song,difficulty,notes:chart(song,difficulty),hp:100,combo:0,best:0,total:0,
      counts:[0,0,0,0],events:[],timing:{early:0,on:0,late:0,sum:0,absolute:0},
      end:at(song,STEPS+2),status:"play"};
  }
  function practice(song) {
    const run=create(song,0);
    run.practice=true; run.end=18;
    run.notes=[[2,0],[2.5,2],[3,1],[3.5,3],[5,1,"hold",7],[6,3],
      [8,2,"hold",9.5],[8.75,0],[11,0,"slide",1],[12,3,"slide",-1],
      [14,0],[14,2],[15,1],[15,3],[16.5,0],[16.5,3]].map(([time,lane,kind="tap",value],step)=>
      ({step,time,lane,kind,end:kind==="hold"?value:time,direction:kind==="slide"?value:0,status:"pending",finger:null}));
    return run;
  }
  const score=(run)=>Math.round(1e6*run.total/run.notes.length);
  function stats(run) {
    const {early,on,late,sum,absolute}=run.timing,n=early+on+late;
    return {accuracy:run.total/run.notes.length*100,early,on,late,
      bias:n?sum/n*1000:null,absolute:n?absolute/n*1000:null};
  }
  function judge(run,n,i) {
    if(n.status==="done") return;
    n.status="done"; n.grade=i; run.counts[i]++; run.total+=weights[i];
    if(i===3) { run.combo=0; if(!run.practice) run.hp=Math.max(0,run.hp-11); }
    else {
      run.combo++; run.best=Math.max(run.best,run.combo);
      run.hp=Math.min(100,run.hp+(i===0?2:1));
      const t=run.timing,d=n.delta;
      if(d<-.012) t.early++; else if(d>.012) t.late++; else t.on++;
      t.sum+=d; t.absolute+=Math.abs(d);
    }
    run.events.push({type:names[i],lane:n.lane,kind:n.kind,combo:run.combo});
  }
  function advance(run,t) {
    if(run.status!=="play") return;
    for(const n of run.notes) {
      if(n.time>t+WINDOWS[2]) break;
      if(n.status==="pending"&&t>n.time+WINDOWS[2]) judge(run,n,3);
      if(n.status==="active"&&n.kind==="slide"&&t>n.time+.23) judge(run,n,3);
      if(n.status==="active"&&n.kind==="hold"&&t>=n.end) judge(run,n,n.finger!==null?n.head:3);
    }
    if(run.hp<=0) run.status="failed";
    else if(t>=run.end) {
      for(const n of run.notes) if(n.status!=="done") judge(run,n,3);
      run.status="finished";
    }
  }
  function press(run,lane,t,id) {
    advance(run,t);
    if(run.status!=="play") return null;
    const held=regrip(run,lane,id);
    if(held) return held;
    let n=null,distance=Infinity;
    for(const candidate of run.notes) {
      if(candidate.time>t+WINDOWS[2]) break;
      const delta=Math.abs(t-candidate.time);
      if(candidate.status==="pending"&&candidate.lane===lane&&delta<distance&&judgment(delta)<3) {
        n=candidate; distance=delta;
      }
    }
    if(!n) return null;
    n.delta=t-n.time;
    const i=judgment(n.delta);
    if(n.kind==="tap") judge(run,n,i);
    else { n.status="active"; n.head=i; n.finger=id; }
    return n;
  }
  function regrip(run,lane,id) {
    const held=run.notes.find((n)=>n.status==="active"&&n.kind==="hold"&&n.finger===null&&n.lane===lane);
    if(held) held.finger=id;
    return held;
  }
  function slide(run,id,direction,t) {
    advance(run,t);
    if(run.status!=="play") return;
    const n=run.notes.find((n)=>n.status==="active"&&n.kind==="slide"&&n.finger===id);
    if(n) judge(run,n,direction===n.direction?n.head:3);
  }
  function release(run,id,t,cancelled=false) {
    advance(run,t);
    if(run.status!=="play") return;
    const n=run.notes.find((n)=>n.status==="active"&&n.finger===id);
    if(n) judge(run,n,!cancelled&&n.kind==="hold"&&t>=n.end-.12?n.head:3);
  }
  function interrupt(run) {
    for(const n of run.notes) {
      if(n.status!=="active") continue;
      if(n.kind==="hold") n.finger=null;
      else { n.status="pending"; n.finger=null; }
    }
  }
  function calibration(taps) {
    if(taps.length<4) return null;
    const sorted=taps.slice().sort((a,b)=>a-b),m=sorted.length>>1;
    const median=sorted.length%2?sorted[m]:(sorted[m-1]+sorted[m])/2;
    return Math.round(Math.max(-180,Math.min(180,median*1000)));
  }
  const recommendation=(day,count=songs.length)=>((day%count)+count)%count;
  g.BeatCat={INTRO,STEPS,WINDOWS,names,songs,beat,at,sectionAt,sequence,chart,verify,gradeFor,create,practice,
    judgment,score,stats,advance,press,regrip,slide,release,interrupt,calibration,recommendation};
})(globalThis);
