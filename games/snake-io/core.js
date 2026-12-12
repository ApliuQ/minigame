(function (root) {
  "use strict";
  const W=390,H=820,SIZE=3200,DT=1/60,LIMIT=300,FOOD=104000,AI=26,SPACE=6,CAP=512,MIN=86,BASE=132,MAX=SPACE*(CAP-4);
  const SKINS=[
    { id:"mint",name:"薄荷斑纹",body:"#78d7a8",light:"#b5f5c6",ink:"#438c78",price:0 },
    { id:"peach",name:"蜜桃圆点",body:"#e99499",light:"#ffd5b7",ink:"#bb585e",price:12 },
    { id:"night",name:"夜蓝星带",body:"#9f9de8",light:"#e3daff",ink:"#655bab",price:23 },
    { id:"sun",name:"金橘环纹",body:"#efb16e",light:"#ffe298",ink:"#ba6857",price:39 },
  ];
  const HATS=[{ id:"none",name:"无头饰",price:0 },{ id:"leaf",name:"嫩芽",price:10 },{ id:"crown",name:"小冠军冠",price:26 }];
  const STYLES=["觅食","围猎","谨慎","截击"];
  const NAMES=["奶油泡泡","糯米团","卷卷","夜行灯","青柚","慢半拍","旋风卷","跳跳糖","微光","北斗","焦糖","梦游客","叮铃","松果","玫瑰汽水","薄荷冰","豆沙团","长长","小橘灯","香草云","桃乐丝","星星草","绿豆沙","蓝莓","果冻","暮色"];
  const TONES=["#f9d896","#b9a4ed","#77dccc","#f4a8a0","#9dcdf0","#b4e6a5"];
  const CELL=64,FN=SIZE/CELL,BCELL=32,BN=SIZE/BCELL,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function profile(v={}) {
    const n=(x)=>Number.isFinite(x)?Math.max(0,Math.floor(x)):0;
    const skins=SKINS.filter((s)=>!s.price||Array.isArray(v.skins)&&v.skins.includes(s.id)).map((s)=>s.id);
    const hats=HATS.filter((s)=>!s.price||Array.isArray(v.hats)&&v.hats.includes(s.id)).map((s)=>s.id);
    return { best:n(v.best),coins:n(v.coins),mute:v.mute===true,skins,hats,
      skin:skins.includes(v.skin)?v.skin:"mint",hat:hats.includes(v.hat)?v.hat:"none" };
  }
  function buy(p,type,id) {
    if (type!=="skin" && type!=="hat") return false;
    const item=(type==="skin"?SKINS:HATS).find((s)=>s.id===id), owned=p[type+"s"];
    if (!item) return false;
    if (!owned.includes(id)) {
      if (p.coins<item.price) return false;
      p.coins-=item.price; owned.push(id);
    }
    p[type]=id; return true;
  }
  function seedRandom(seed) {
    let state=(seed>>>0)||1;
    return ()=>{ state^=state<<13; state^=state>>>17; state^=state<<5; return (state>>>0)/4294967296; };
  }
  const angle=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
  const rad=(s)=>clamp(9+(s.len-BASE)/100,8,28);
  const size=(s)=>Math.min(s.count,Math.floor(s.len/SPACE));
  const slot=(s,i)=>(s.cursor-i+CAP)&(CAP-1);
  function addPoint(s,x,y) { s.cursor=(s.cursor+1)&(CAP-1); s.px[s.cursor]=x; s.py[s.cursor]=y; s.count=Math.min(CAP,s.count+1); }
  function setup(s,x,y,a,len,curve=0) {
    s.x=x; s.y=y; s.a=a; s.want=a; s.len=len; s.oldX=x; s.oldY=y; s.cursor=0; s.count=0; s.travel=0;
    s.alive=true; s.until=0; s.boost=false; s.shed=0; s.think=0; s.guard=0; s.boostWant=false;
    const n=Math.floor(len/SPACE);
    for (let i=n-1;i>=0;i--) {
      const d=i*SPACE,half=curve*d*.5,k=half?Math.sin(half)/half:1;
      addPoint(s,x-Math.cos(a+half)*d*k,y-Math.sin(a+half)*d*k);
    }
  }
  function snake(id,x,y,a,style,skin,hat,len) {
    const s={ id,name:id?NAMES[id-1]:"你",style,skin,hat,px:new Float32Array(CAP),py:new Float32Array(CAP),
      kills:0,chain:0,lastKill:-Infinity,alive:true };
    setup(s,x,y,a,len); return s;
  }
  const index=(x,y)=>clamp(Math.floor(y/CELL),0,FN-1)*FN+clamp(Math.floor(x/CELL),0,FN-1);
  function feed(r,x,y,value,tone) {
    if (x<5||x>SIZE-5||y<5||y>SIZE-5) return;
    const bin=r.food[index(x,y)];
    bin.push({ x,y,value,tone }); bin.version=(bin.version??0)+1; r.foodCount++;
  }
  function refill(r) {
    const rand=r.random;
    feed(r,12+rand()*(SIZE-24),12+rand()*(SIZE-24),.31,Math.floor(rand()*TONES.length));
  }
  function cells(r,x,y,w,h,visit) {
    const from=clamp(Math.floor(x/CELL),0,FN-1),to=clamp(Math.floor((x+w)/CELL),0,FN-1);
    const top=clamp(Math.floor(y/CELL),0,FN-1),end=clamp(Math.floor((y+h)/CELL),0,FN-1);
    for (let j=top;j<=end;j++) for (let i=from;i<=to;i++) visit(r.food[j*FN+i],i*CELL,j*CELL);
  }
  function create(p=profile(),mode="endless",seed=Date.now()) {
    const r={ mode,t:0,phase:"play",random:seedRandom(seed),food:Array.from({ length:FN*FN },()=>[]),foodCount:0,snakes:[],
      grid:{ head:new Int32Array(BN*BN),next:new Int32Array((AI+1)*CAP),owner:new Uint8Array((AI+1)*CAP),
        x:new Float32Array((AI+1)*CAP),y:new Float32Array((AI+1)*CAP) },
      coins:0,paid:0,peak:BASE,revived:false,events:[],rank:[],eaten:0,death:null,
    };
    for (let i=0;i<FOOD;i++) refill(r);
    r.player=snake(0,SIZE/2,SIZE/2,-Math.PI/2,0,p.skin,p.hat,BASE);
    r.snakes.push(r.player); bake(r);
    for (let i=0;i<AI;i++) {
      const rand=r.random,len=95+Math.floor(rand()*68);
      const bot=snake(i+1,0,0,0,i%4,SKINS[(i+1)%SKINS.length].id,i%7===3?"leaf":i%11===2?"crown":"none",len);
      for (let attempt=0;;attempt++) {
        const near=i<23 && attempt<360;
        const x=near?SIZE/2+(rand()-.5)*475:220+rand()*(SIZE-440);
        const y=near?SIZE/2+(rand()-.5)*900+35:220+rand()*(SIZE-440);
        const a=rand()*Math.PI*2,curve=(rand()<.5?-1:1)*(.008+rand()*.008);
        setup(bot,x,y,a,len,curve);
        if (openingClear(r,bot)) break;
      }
      bot.think=.12+rand()*.32;
      r.snakes.push(bot); bake(r);
    }
    leaderboard(r);
    return r;
  }
  function bake(r) {
    const g=r.grid; g.head.fill(-1); let cursor=0;
    for (const s of r.snakes) {
      if (!s.alive) continue;
      const n=size(s);
      for (let i=-1;i<n;i++) {
        const j=slot(s,i),x=i<0?s.x:s.px[j],y=i<0?s.y:s.py[j];
        const k=clamp(Math.floor(x/BCELL),0,BN-1)+clamp(Math.floor(y/BCELL),0,BN-1)*BN;
        g.x[cursor]=x; g.y[cursor]=y; g.owner[cursor]=s.id; g.next[cursor]=g.head[k]; g.head[k]=cursor++;
      }
    }
  }
  function hit(r,s,x,y,pad=0,scale=.87) {
    const g=r.grid,limit=rad(s)+31+pad;
    const l=clamp(Math.floor((x-limit)/BCELL),0,BN-1),rr=clamp(Math.floor((x+limit)/BCELL),0,BN-1);
    const t=clamp(Math.floor((y-limit)/BCELL),0,BN-1),b=clamp(Math.floor((y+limit)/BCELL),0,BN-1);
    for (let i=t;i<=b;i++) for (let j=l;j<=rr;j++) {
      for (let k=g.head[i*BN+j];k>=0;k=g.next[k]) {
        const id=g.owner[k];
        if (id===s.id) continue;
        const other=r.snakes[id],dist=(rad(s)+rad(other))*scale+pad,dx=x-g.x[k],dy=y-g.y[k];
        if (other.alive && other.guard<=0 && dx*dx+dy*dy<dist*dist) return other;
      }
    }
    return null;
  }
  function openingClear(r,s) {
    const blocked=(x,y)=>hit(r,s,x,y,8,1) || (Math.abs(x-r.player.x)<42 && y>r.player.y-174 && y<r.player.y+35);
    for (let i=0;i<size(s);i++) {
      const j=slot(s,i);
      if (blocked(s.px[j],s.py[j])) return false;
    }
    return [14,30,48].every((d)=>!blocked(s.x+Math.cos(s.a)*d,s.y+Math.sin(s.a)*d));
  }
  const rim=(x,y,pad)=>x<=pad||x>=SIZE-pad||y<=pad||y>=SIZE-pad;
  function eat(r,s) {
    const x=s.x,y=s.y,reach=rad(s)+7,sq=reach*reach;
    cells(r,x-reach,y-reach,reach*2,reach*2,(bin)=>{
      for (let i=bin.length-1;i>=0;i--) {
        const f=bin[i],dx=x-f.x,dy=y-f.y;
        if (dx*dx+dy*dy>sq) continue;
        s.len=Math.min(MAX,s.len+f.value); bin[i]=bin.at(-1); bin.pop(); bin.version++; r.foodCount--;
        if (s.id===0) r.eaten++;
      }
    });
  }
  function scout(r,s) {
    let rival=null,d=Infinity;
    for (const other of r.snakes) {
      if (other===s||!other.alive||other.guard>0) continue;
      const q=(other.x-s.x)**2+(other.y-s.y)**2;
      if (q<d) { d=q; rival=other; }
    }
    return d<320**2?rival:null;
  }
  function choose(r,s) {
    const rand=r.random,target=scout(r,s);
    let aim=s.want+(rand()-.5)*1.62, dash=false;
    if (target && s.style!==0) {
      const x=target.x-s.x,y=target.y-s.y,d=Math.hypot(x,y);
      if (s.style===1 && d<250) {
        const around=Math.atan2(y,x),range=clamp(s.len*.17+27,49,97);
        aim=around+(s.id%2===0?1:-1)*clamp(1.57+(range-d)*.024,.16,2.35);
      }
      if (s.style===2 && d<160) { aim=Math.atan2(-y,-x); dash=d<90; }
      if (s.style===3 && d<238) {
        aim=Math.atan2(y+Math.sin(target.a)*Math.min(d*.58,130),x+Math.cos(target.a)*Math.min(d*.58,130));
        dash=d<127;
      }
    } else if (!target || s.style===0) {
      let best=-Infinity;
      cells(r,s.x-65,s.y-65,130,130,(bin)=>{
        if (!bin.length) return;
        const offset=Math.floor(rand()*bin.length);
        for (let j=0;j<bin.length && j<8;j++) {
          const f=bin[(offset+j)%bin.length],x=f.x-s.x,y=f.y-s.y,a=Math.atan2(y,x),d=Math.hypot(x,y),turn=Math.abs(angle(s.a,a));
          const score=f.value*3.8-turn*4-Math.abs(d-36)*.043;
          if (turn<1.6 && d>16 && score>best) { best=score; aim=a; }
        }
      });
    }
    let safe=aim,highest=-Infinity;
    for (const off of [0,.45,-.45,.95,-.95,1.48,-1.48,Math.PI]) {
      const a=aim+off,turn=Math.abs(angle(s.a,a));
      let score=-Math.abs(off)*2.3-turn*.52;
      for (const n of [23,44,72]) {
        const x=s.x+Math.cos(a)*n,y=s.y+Math.sin(a)*n;
        if (rim(x,y,rad(s)+9) || hit(r,s,x,y,5,1)) score-=n===23?28:n===44?12:7;
      }
      if (score>highest) { highest=score; safe=a; }
    }
    s.want=safe; s.boostWant=dash && highest> -5 && s.len>MIN+21;
  }
  function move(r,s,dt,pressure) {
    s.guard=Math.max(0,s.guard-dt);
    if (s.id && r.t>=s.think) { choose(r,s); s.think=r.t+.105+(s.id%4)*.015; }
    s.boost=s.boostWant && s.len>MIN;
    const turn=(s.boost?3.15:4.4)*dt,delta=angle(s.a,s.want);
    s.a+=clamp(delta,-turn,turn);
    const speed=(s.boost?220:s.id?(101+(s.id%5)*4)*pressure:119)-Math.min(18,(rad(s)-8)*.9),reach=speed*dt;
    s.oldX=s.x; s.oldY=s.y; s.x+=Math.cos(s.a)*reach; s.y+=Math.sin(s.a)*reach;
    const first=SPACE-s.travel;
    for (let dist=first;dist<=reach;dist+=SPACE) addPoint(s,s.oldX+(s.x-s.oldX)*dist/reach,s.oldY+(s.y-s.oldY)*dist/reach);
    s.travel=(s.travel+reach)%SPACE;
    if (s.boost) {
      s.len=Math.max(MIN,s.len-21*dt); s.shed+=dt;
      if (s.shed>.12) {
        s.shed-=.12;
        const tail=slot(s,Math.max(0,size(s)-1));
        feed(r,s.px[tail]+(r.random()-.5)*5,s.py[tail]+(r.random()-.5)*5,2.4,(s.id+1)%TONES.length);
      }
    } else s.shed=0;
  }
  function control(r,want,boost) {
    if (Number.isFinite(want)) r.player.want=want;
    r.player.boostWant=Boolean(boost);
  }
  function leaderboard(r) {
    r.rank=r.snakes.filter((s)=>s.alive||s.id===0||r.phase==="done").sort((a,b)=>b.len-a.len||a.id-b.id);
    return r.rank;
  }
  function defeat(r,s,by,mutual) {
    s.alive=false; s.until=r.t+(s.id?2.1:1.45); s.boost=false;
    const n=size(s);
    for (let i=0;i<n;i+=2) {
      const j=slot(s,i),x=s.px[j],y=s.py[j];
      for (let k=0;k<3;k++) feed(r,x+(r.random()-.5)*12,y+(r.random()-.5)*12,2.4+(s.len/240),(s.id+k)%TONES.length);
    }
    if (by && by!==s) {
      by.kills++;
      by.chain=r.t-by.lastKill<9?by.chain+1:1; by.lastKill=r.t;
      if (by.id===0) r.coins+=4+Math.min(10,(by.chain-1)*2);
    }
    const event={ type:"kill",victim:s.name,killer:by?.name??"",id:by?.id??-1,target:s.id,chain:by?.chain??0,x:s.x,y:s.y,mutual };
    r.events.push(event);
    if (s.id===0) {
      r.death=event;
      if (r.mode==="endless") r.phase="lost";
    }
  }
  function respawn(r,s,len=BASE) {
    const rand=r.random,near=r.player.alive && s.id!==0;
    let x=SIZE/2,y=SIZE/2,a=rand()*6.28;
    for (let j=0;j<70;j++) {
      if (near && j<36) {
        const dir=rand()*6.28,d=220+rand()*290;
        x=clamp(r.player.x+Math.cos(dir)*d,210,SIZE-210); y=clamp(r.player.y+Math.sin(dir)*d,210,SIZE-210);
      } else { x=220+rand()*(SIZE-440); y=220+rand()*(SIZE-440); }
      let safe=true;
      for (let d=0;d<len;d+=20) if (hit(r,s,x-Math.cos(a)*d,y-Math.sin(a)*d,14,1)) { safe=false; break; }
      if (safe) break;
      a=rand()*6.28;
    }
    setup(s,x,y,a,len); s.guard=1.1; s.chain=0;
  }
  function revive(r) {
    if (r.mode!=="endless"||r.phase!=="lost"||r.revived) return false;
    const len=Math.max(BASE,Math.min(r.player.len*.45,275));
    respawn(r,r.player,len); r.revived=true; r.phase="play"; r.death=null; leaderboard(r); return true;
  }
  function step(r,dt=DT) {
    if (r.phase!=="play") return;
    r.t+=dt;
    const pressure=r.t<=60?1:1+Math.min((r.t-60)/180,1)*.16;
    for (const s of r.snakes) {
      if (!s.alive && r.t>=s.until) respawn(r,s);
      if (s.alive) move(r,s,dt,pressure);
    }
    bake(r);
    const dead=[];
    for (const s of r.snakes) if (s.alive) {
      if (rim(s.x,s.y,rad(s))) dead.push([s,null]);
      else {
        const who=s.guard<=0 && hit(r,s,s.x,s.y);
        if (who) dead.push([s,who]);
        else eat(r,s);
      }
    }
    for (const [s,by] of dead) defeat(r,s,by,Boolean(by&&dead.some(([victim,killer])=>victim===by&&killer===s)));
    while (r.foodCount<FOOD) refill(r);
    r.peak=Math.max(r.peak,r.player.len);
    if (r.mode==="timed" && r.t>=LIMIT-1e-7) {
      r.t=LIMIT; r.phase="done"; leaderboard(r);
      r.coins+=Math.max(1,10-r.rank.indexOf(r.player));
    } else leaderboard(r);
  }
  const runCoins=(r)=>r.coins+Math.floor(r.peak/65)-Math.floor(BASE/65);
  function bank(r,p) {
    const own=runCoins(r),got=own-r.paid,peak=Math.floor(r.peak);
    const change=got>0||peak>p.best;
    r.paid=own; p.coins+=got; p.best=Math.max(p.best,peak); return change;
  }
  const api={ W,H,SIZE,DT,LIMIT,FOOD,AI,CELL,SKINS,HATS,STYLES,TONES,profile,buy,create,step,control,rad,size,slot,revive,bank,runCoins,cells };
  if (typeof module==="object" && module.exports) module.exports=api;
  else root.SnakeIO=api;
})(globalThis);
