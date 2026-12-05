(function () {
  "use strict";
  const W=390,H=820,KEY="pocket-arcade:cat-runner:v1",BLOCK=108,STEP=1/120,MAX_SPEED=32;
  const LANES=[-1,0,1],laneTime=.126,clearance=.065,TRACK=12,ROOF=1.02,SKY=3.72,LAUNCH=7.95,GRAVITY=19;
  const BOARD_TIME=24,POWER_TIME={magnet:11,double:12,jet:6.2},WORD="MEOW";
  const avatars=[
    {name:"橘橘",cost:0,fur:"#f7aa5e",stripe:"#b96351",scarf:"#63dfd1"},
    {name:"小墨",cost:95,fur:"#7d83ad",stripe:"#565578",scarf:"#ffc86b"},
    {name:"蜜桃",cost:180,fur:"#ffd3b2",stripe:"#d981a1",scarf:"#f883a8"},
    {name:"云团",cost:320,fur:"#d9edee",stripe:"#7d99c4",scarf:"#8ee7ad"},
  ];
  const boards=[
    {name:"青柠飞板",cost:0,color:"#76ebbc",edge:"#256e69"},
    {name:"日落滑板",cost:80,color:"#ffac70",edge:"#ba4e6f"},
    {name:"汽水浪板",cost:170,color:"#84dfff",edge:"#4b76ba"},
    {name:"霓虹飞星",cost:285,color:"#e8a1ff",edge:"#8545b2"},
  ];
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function random(seed) {
    let n=seed>>>0;
    return ()=>{ n=(n+0x6d2b79f5)|0; let t=Math.imul(n^(n>>>15),n|1);
      t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; };
  }
  function hash(value) {
    let n=2166136261;
    for(const ch of String(value)) n=Math.imul(n^ch.charCodeAt(0),16777619);
    return n>>>0;
  }
  const dayKey=(now=new Date())=>[now.getFullYear(),now.getMonth()+1,now.getDate()]
    .map((value)=>String(value).padStart(2,"0")).join("-");
  function route(rows,entry=0) {
    let at=0,reachable=new Map([[entry,[]]]);
    for(const row of rows) {
      const after=new Map(),gap=(row.z-2-at)/MAX_SPEED;
      for(const lane of LANES) {
        if(row.obstacles.some((ob)=>ob.lane===lane)) continue;
        for(const [from,path] of reachable) {
          if(lane===from||gap>=Math.abs(lane-from)*laneTime+clearance) {
            after.set(lane,[...path,lane]); break;
          }
        }
      }
      if(!after.size) return null;
      reachable=after; at=row.z+Math.max(0,...row.obstacles.map((ob)=>ob.length))+2;
    }
    if((BLOCK+17-at)/MAX_SPEED<2*laneTime+clearance) return null;
    return reachable.values().next().value;
  }
  const obstacle=(lane,kind)=>({lane,kind,length:kind==="train"?TRACK:kind==="rail"?1.05:.8});
  function chunk(seed,index) {
    const rng=random(seed^Math.imul(index+1,0x45d9f3b)),pick=(items)=>items[Math.floor(rng()*items.length)];
    let rows;
    for(let attempt=0;attempt<20;attempt++) {
      rows=[19,42,65,88].map((z,j)=>{
        let options;
        if(index===0) {
          options=[[0,"hurdle"],[0,"rail"],[0,"train"],[1,"hurdle"]];
          return {z,obstacles:[obstacle(...options[j])]};
        }
        const lanes=[...LANES],obstacles=[],count=rng()<Math.min(.52,.22+index*.03)?2:1;
        for(let i=0;i<count;i++) {
          const lane=lanes.splice(Math.floor(rng()*lanes.length),1)[0];
          const kind=pick(["hurdle","rail","train","hurdle","rail"]);
          obstacles.push(obstacle(lane,kind));
        }
        return {z,obstacles};
      });
      if(LANES.every((lane)=>route(rows,lane))) break;
      rows=null;
    }
    rows??=[19,42,65,88].map((z)=>({z,obstacles:[obstacle(0,pick(["hurdle","rail","train"]))]}));
    const lane=pick(LANES),powers=["magnet","double","jet","board"];
    return {rows,lane,power:index===0?"magnet":powers[index%powers.length],powerLane:index===0?0:lane};
  }
  function missions(tier) {
    const scale=Math.min(6,tier);
    return [
      {id:"distance",name:"跑过站台",goal:360+scale*140,unit:" 米"},
      {id:"coins",name:"收集金币",goal:44+scale*21,unit:" 枚"},
      tier%2===0?{id:"powers",name:"拾取道具",goal:3+scale,unit:" 次"}:
        {id:"clears",name:"越障或钻杆",goal:4+scale*2,unit:" 次"},
    ];
  }
  const nat=(n)=>Number.isSafeInteger(n)&&n>0?n:0;
  const maskDaily=(n)=>Number.isInteger(n)?n&15:0;
  const dayMask=(p,day)=>p.daily[day]||0;
  function load(raw) {
    const p={coins:0,best:0,tier:0,progress:[0,0,0],daily:{},avatar:0,board:0,
      ownedAvatar:[0],ownedBoard:[0],mute:false};
    if(!raw||typeof raw!=="object") return p;
    p.coins=nat(raw.coins); p.best=nat(raw.best); p.tier=Math.min(999,nat(raw.tier));
    p.progress=missions(p.tier).map(({goal},i)=>Math.min(goal,nat(raw.progress?.[i])));
    for(const [day,mask] of Object.entries(raw.daily||{}).slice(-14)) if(/^\d{4}-\d{2}-\d{2}$/.test(day)) p.daily[day]=maskDaily(mask);
    for(const [type,list] of [["Avatar",avatars],["Board",boards]]) {
      const owned="owned"+type,key=type.toLowerCase();
      if(Array.isArray(raw[owned])) for(let i=1;i<list.length;i++) if(raw[owned].includes(i)) p[owned].push(i);
      if(p[owned].includes(raw[key])) p[key]=raw[key];
    }
    p.mute=raw.mute===true; return p;
  }
  function equip(p,type,i) {
    const items=type==="avatar"?avatars:type==="board"?boards:null,item=items?.[i];
    if(!item) return false;
    const owned=p[type==="avatar"?"ownedAvatar":"ownedBoard"];
    if(!owned.includes(i)) {
      if(p.coins<item.cost) return false;
      p.coins-=item.cost; owned.push(i);
    }
    p[type]=i; return true;
  }
  const multiplier=(p)=>1+Math.min(11,p.tier);
  function bank(p,r) {
    if(r.banked) return null;
    r.banked=true;
    const best=Math.floor(r.score)>p.best;
    p.best=Math.max(p.best,Math.floor(r.score));
    const prev=dayMask(p,r.day),letters=prev|r.letters;
    p.daily[r.day]=letters;
    const days=Object.keys(p.daily).sort();
    for(const day of days.slice(0,Math.max(0,days.length-14))) delete p.daily[day];
    const treasure=prev!==15&&letters===15?100:0;
    const stats={distance:Math.floor(r.z),coins:r.coins,powers:r.powers,clears:r.clears};
    p.progress=missions(p.tier).map(({id,goal},i)=>Math.min(goal,p.progress[i]+stats[id]));
    const completed=missions(p.tier).every(({goal},i)=>p.progress[i]===goal);
    if(completed) { p.tier=Math.min(999,p.tier+1); p.progress=[0,0,0]; }
    const reward=treasure+(completed?40:0);
    p.coins+=r.coins+reward;
    return {best,treasure,completed,reward};
  }
  function entity(run,kind,lane,z,length=0,height=.27,value=0) {
    const e=run.pool.pop()??{};
    e.kind=kind; e.lane=lane; e.z=z; e.length=length; e.height=height; e.value=value; e.dead=false; e.passed=false;
    run.entities.push(e); return e;
  }
  function spawn(run,index) {
    const at=index*BLOCK,{rows,lane,power,powerLane}=chunk(run.seed,index);
    for(const [j,row] of rows.entries()) {
      for(const ob of row.obstacles) {
        entity(run,ob.kind,ob.lane,at+row.z,ob.length);
        if(ob.kind==="train") for(let i=1;i<=5;i++) entity(run,"coin",ob.lane,at+row.z+i*1.8,0,ROOF+.23);
        if(ob.kind==="hurdle") for(let i=-2;i<=1;i++) entity(run,"coin",ob.lane,at+row.z+i*1.05,0,1.13+(.45-.12*Math.abs(i)));
      }
      const free=LANES.filter((value)=>!row.obstacles.some((ob)=>ob.lane===value));
      const coinLane=free[(j+index)%free.length];
      for(let i=0;i<6;i++) entity(run,"coin",coinLane,at+row.z-5+i*1.8);
    }
    entity(run,power,powerLane,at+6);
    const letter=((index+run.wordOffset)%WORD.length);
    if(!(run.letters&(1<<letter))) {
      entity(run,"letter",index===0?0:lane,at+12,0,.36,letter);
      if(power==="jet") entity(run,"letter",lane,at+17,0,SKY+.25,letter);
    }
  }
  function create(profile,seed,day=dayKey()) {
    const run={seed:seed>>>0,day,z:0,x:0,lane:0,y:0,vy:0,speed:13,score:0,time:0,grounded:true,
      coyote:.09,roll:0,vertical:null,lateral:null,magnet:0,double:0,jet:0,flight:0,board:0,charge:1,
      grace:0,warning:false,dead:false,revived:false,banked:false,letters:dayMask(profile,day),wordOffset:hash(day)%4,
      multiplier:multiplier(profile),coins:0,powers:0,clears:0,roofTime:0,nextChunk:0,
      pool:Array.from({length:320},()=>({})),entities:[],events:[]};
    fill(run); return run;
  }
  function fill(run) {
    while(run.nextChunk*BLOCK<run.z+151) spawn(run,run.nextChunk++);
  }
  function command(run,dir) {
    if(run.dead) return;
    if(dir==="left"||dir==="right") {
      const d=dir==="left"?-1:1;
      if(Math.abs(run.x-run.lane)<.001) run.lane=clamp(run.lane+d,-1,1);
      else run.lateral={d,until:run.time+.19};
    } else if(dir==="jump"||dir==="roll") run.vertical={dir,until:run.time+.19};
    else if(dir==="board"&&run.charge&&!run.board) {
      run.charge--; run.board=BOARD_TIME; run.events.push("board");
    }
  }
  function collect(run,e) {
    e.dead=true;
    if(e.kind==="coin") { run.coins++; run.score+=10*run.multiplier*(run.double>0?2:1); run.events.push("coin"); }
    else if(e.kind==="letter") {
      if(!(run.letters&(1<<e.value))) { run.letters|=1<<e.value; run.events.push("letter"); }
    } else {
      run.powers++; run.events.push(e.kind);
      if(e.kind==="board") run.board=BOARD_TIME;
      else if(e.kind==="jet") {
        const landing=(Math.floor(e.z/BLOCK)+1)*BLOCK-22;
        run.jet=Math.min(POWER_TIME.jet,(landing-run.z)/Math.min(MAX_SPEED,run.speed+2));
        run.roll=0; run.vy=0;
        const span=run.speed*(run.jet-.42);
        for(let j=0;j<Math.floor(span/3.3);j++) {
          const lane=LANES[(Math.floor(j/7)+run.lane+4)%3];
          for(const offset of [0,1]) entity(run,"coin",offset===0?lane:run.lane,run.z+5+j*3.3+offset*.9,0,SKY+.26);
        }
      } else run[e.kind]=POWER_TIME[e.kind];
    }
  }
  function collide(run) {
    if(run.grace>0||run.flight>0) return;
    if(run.board>0) { run.board=0; run.grace=1.1; run.events.push("shield"); }
    else if(!run.warning) { run.warning=true; run.grace=1.15; run.events.push("warning"); }
    else { run.dead=true; run.events.push("caught"); }
  }
  const hazard=(e)=>e.kind==="train"||e.kind==="rail"||e.kind==="hurdle";
  function onRoof(run) {
    return run.entities.some((e)=>e.kind==="train"&&Math.abs(e.lane-run.x)<.40&&
      run.z>=e.z-.19&&run.z<e.z+e.length);
  }
  function revive(run) {
    if(!run.dead||run.revived||run.banked) return false;
    run.dead=false; run.revived=true; run.warning=false; run.grace=2; run.roll=0;
    run.x=run.lane=0; run.vy=0; run.y=0; run.grounded=true; run.coyote=.09; run.events.push("revive");
    run.vertical=run.lateral=null;
    return true;
  }
  function tick(r,dt=STEP) {
    if(r.dead) return;
    r.time+=dt;
    for(const timer of ["roll","magnet","double","jet","board","grace"]) r[timer]=Math.max(0,r[timer]-dt);
    if(r.lateral&&r.time>r.lateral.until) r.lateral=null;
    if(r.lateral&&Math.abs(r.x-r.lane)<.001) {
      r.lane=clamp(r.lane+r.lateral.d,-1,1); r.lateral=null;
    }
    r.x+=clamp(r.lane-r.x,-dt/laneTime,dt/laneTime);
    if(r.vertical&&r.time>r.vertical.until) r.vertical=null;
    if(r.jet>0) {
      r.flight=Math.min(1,r.flight+dt*3.8); r.y=SKY*r.flight;
      r.vy=0; r.grounded=false; r.coyote=0;
    } else {
      if(r.flight>0) { r.flight=0; r.vy=0; }
      if(r.vertical&&r.roll<=0&&(r.grounded||r.vertical.dir==="jump"&&r.coyote>0)) {
        if(r.vertical.dir==="jump") { r.vy=LAUNCH; r.grounded=false; r.coyote=0; r.events.push("jump"); }
        else { r.roll=.62; r.events.push("roll"); }
        r.vertical=null;
      }
      r.vy-=GRAVITY*dt; r.y+=r.vy*dt;
    }
    r.speed=Math.min(MAX_SPEED,13+r.z*.014);
    r.z+=r.speed*dt; r.score+=r.speed*dt*r.multiplier*(r.double>0?2:1);
    let roofReady=false;
    if(!r.flight) {
      roofReady=r.y>=ROOF-.05&&onRoof(r);
      const floor=roofReady?ROOF:0;
      if(r.vy<=0&&r.y<=floor+.013) {
        r.y=floor; r.vy=0; r.grounded=true; r.coyote=.09;
        if(roofReady) r.roofTime+=dt;
      } else { r.grounded=false; r.coyote=Math.max(0,r.coyote-dt); }
    }
    const size=r.entities.length;
    for(let i=0;i<size;i++) {
      const e=r.entities[i],rel=e.z-r.z,side=Math.abs(e.lane-r.x);
      if(e.dead||rel>9) continue;
      if(hazard(e)) {
        if(e.passed||rel< -e.length-.24||rel>.21||side>=.40||r.flight) continue;
        const safe=e.kind==="train"?r.y>=ROOF-.06:e.kind==="hurdle"?r.y>=.62:r.roll>0&&r.y<.20;
        if(!safe) { e.passed=true; collide(r); if(r.dead) break; }
        else if(e.kind==="train"||rel<=-e.length*.58) {
          e.passed=true; r.clears++;
          if(e.kind==="train") r.events.push("roof");
        }
      } else if((e.kind==="coin"&&r.magnet>0&&Math.abs(rel)<=4.5&&Math.abs(e.height-(r.y+.27))<=1.8)||
        Math.abs(rel)<=.92&&side<.43&&Math.abs(e.height-(r.y+.27))<.66) {
        collect(r,e);
      }
    }
    let kept=0;
    for(const e of r.entities) {
      if(e.dead||e.z+e.length<r.z-9) r.pool.push(e);
      else r.entities[kept++]=e;
    }
    r.entities.length=kept; fill(r);
  }
  globalThis.CatRunner={W,H,KEY,BLOCK,STEP,MAX_SPEED,TRACK,ROOF,SKY,WORD,LANES,avatars,boards,
    hash,dayKey,dayMask,load,equip,bank,multiplier,missions,route,chunk,create,command,revive,tick};
})();
