(function(g) {
  "use strict";
  const INTRO=2.2,STEPS=96,WINDOWS=[.045,.09,.14];
  const weights=[1,.8,.5,0],names=["Perfect","Great","Good","Miss"];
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
  const at=(song,step)=>INTRO+(step+(step%2?song.swing:0))*beat(song)/2;
  function pitch(song,degree) {
    const n=song.scale.length;
    return song.key+song.scale[(degree%n+n)%n]+12*Math.floor(degree/n);
  }
  function sequence(song) {
    const rows=[];
    for(let i=0;i<STEPS;i++) {
      const bar=Math.floor(i/8),k=i%8,root=song.chords[bar%4];
      const phrase=bar%4===3?[0,1,0,-1,0,2,1,0][k]:0;
      const degree=song.motif[(k+(bar%3===2?2:0))%8]+phrase+root;
      rows.push({i,time:at(song,i),lead:pitch(song,degree),degree,
        bass:pitch(song,root+(k===5?4:k===7?2:0))-24,
        chord:[0,2,4,song.rhythm==="swing"?6:8].map((d)=>pitch(song,root+d)-12)});
    }
    return rows;
  }
  function chart(song,difficulty) {
    const notes=[];
    const spacing=[4,2,1][difficulty],period=beat(song),rows=sequence(song);
    let available=0,prior=-1;
    for(const row of rows) {
      const {i,time,degree}=row,bar=Math.floor(i/8),step=i%8;
      if(i%spacing||(difficulty===2&&(bar+step)%9===7)||time<available-1e-8) continue;
      let lane=(degree+bar+i/spacing)%4;
      if(lane===prior&&notes.length%3!==0) lane=(lane+1)%4;
      const kind=notes.length%[8,9,11][difficulty]===3?"hold":
        notes.length%[7,8,10][difficulty]===5?"slide":"tap";
      const direction=lane===0?1:lane===3?-1:((row.degree+bar)%2?1:-1);
      const end=kind==="hold"?time+period*.82:time;
      notes.push({lane,time,kind,end,direction,step:i,status:"pending"});
      available=end+(kind==="hold"?.22:kind==="slide"?.31:.15);
      prior=kind==="slide"?lane+direction:lane;
    }
    return notes;
  }
  function verify(notes,song) {
    let last=-Infinity;
    return notes.every((n)=>{
      const valid=Number.isInteger(n.lane)&&n.lane>=0&&n.lane<4&&
        Math.abs(n.time-at(song,n.step))<1e-8&&n.end>=n.time&&n.time>=last-1e-8&&
        (n.kind!=="slide"||Math.abs(n.direction)===1&&n.lane+n.direction>=0&&n.lane+n.direction<4)&&
        (n.kind!=="hold"||n.end-n.time>=.30)&&n.end<at(song,STEPS+1);
      last=n.end+(n.kind==="hold"?.22:n.kind==="slide"?.31:.15);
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
      counts:[0,0,0,0],events:[],end:at(song,STEPS+2),status:"play"};
  }
  const score=(run)=>Math.round(1e6*run.total/run.notes.length);
  function judge(run,n,i) {
    if(n.status==="done") return;
    n.status="done"; n.grade=i; run.counts[i]++; run.total+=weights[i];
    run.events.push({type:names[i],lane:n.lane,kind:n.kind});
    if(i===3) { run.combo=0; run.hp=Math.max(0,run.hp-11); }
    else {
      run.combo++; run.best=Math.max(run.best,run.combo);
      run.hp=Math.min(100,run.hp+(i===0?2:1));
    }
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
    const n=run.notes.find((n)=>n.status==="pending"&&n.lane===lane&&judgment(t-n.time)<3);
    if(!n) return null;
    const i=judgment(t-n.time);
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
  g.BeatCat={INTRO,STEPS,WINDOWS,names,songs,beat,at,sequence,chart,verify,gradeFor,create,
    judgment,score,advance,press,regrip,slide,release,interrupt,calibration,recommendation};
})(globalThis);
