(function (root) {
  "use strict";
  const W=390,H=820,TALL=23,EPS=1e-5;
  const SEGMENTS=[
    { name:"晨光工地",mode:"square",rate:1,wind:0 },
    { name:"暮光窄梁",mode:"beam",rate:1.18,wind:0 },
    { name:"星夜圆台",mode:"round",rate:1.26,wind:7 },
    { name:"近地轨道",mode:"beam",rate:1.44,wind:10 },
    { name:"深空平台",mode:"round",rate:1.56,wind:12 },
  ];
  const BLOCKS=[
    { id:"sorbet",name:"汽水积木",price:0,colors:["#ffd78c","#f8ad9f","#f6cbe1","#a38cda","#84cee3","#a8e6d1"] },
    { id:"mint",name:"薄荷矿石",price:9,colors:["#c6f6b4","#86e5c8","#79c9e8","#a7ccf3"] },
    { id:"ember",name:"晚霞琉璃",price:19,colors:["#f7c97d","#fd9c91","#e681a3","#e6a8ce"] },
    { id:"lunar",name:"月白陶瓷",price:32,colors:["#dbeeff","#c7d6ff","#dde0f7","#c6f4ee"] },
  ];
  const SKIES=[
    { id:"classic",name:"晴空航线",price:0,shift:[0,0,0] },
    { id:"rose",name:"玫瑰极光",price:15,shift:[24,-8,8] },
    { id:"jade",name:"翡翠云海",price:25,shift:[-19,13,14] },
  ];
  function storeFrom(v={}) {
    const number=(n)=>Number.isFinite(n) ? Math.max(0,Math.floor(n)) : 0;
    const blocks=BLOCKS.filter((s)=>!s.price||Array.isArray(v.blocks)&&v.blocks.includes(s.id)).map((s)=>s.id);
    const skies=SKIES.filter((s)=>!s.price||Array.isArray(v.skies)&&v.skies.includes(s.id)).map((s)=>s.id);
    const daily={};
    for (const [day,n] of Object.entries(v.daily??{}).filter(([day])=>/^\d{4}-\d{2}-\d{2}$/.test(day)).sort().slice(-30)) daily[day]=number(n);
    return { best:number(v.best),daily,coins:number(v.coins),blocks,skies,
      block:blocks.includes(v.block)?v.block:"sorbet",sky:skies.includes(v.sky)?v.sky:"classic",mute:v.mute===true };
  }
  function buy(p,category,id) {
    if (category!=="block" && category!=="sky") return false;
    const entry=(category==="block"?BLOCKS:SKIES).find((s)=>s.id===id),owned=category==="block"?p.blocks:p.skies;
    if (!entry) return false;
    if (!owned.includes(id)) {
      if (p.coins<entry.price) return false;
      p.coins-=entry.price; owned.push(id);
    }
    p[category]=id; return true;
  }
  function dayKey(d=new Date()) {
    const pad=(n)=>String(n).padStart(2,"0");
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  }
  function seedFor(day) {
    let seed=2166136261;
    for (const c of day) seed=Math.imul(seed^c.charCodeAt(0),16777619);
    return seed>>>0;
  }
  function sample(seed,n) {
    let v=Math.imul(n+1,0x9e3779b1)^seed;
    v=Math.imul(v^(v>>>16),0x21f0aaad); v=Math.imul(v^(v>>>15),0x735a2d97);
    return ((v^(v>>>15))>>>0)/4294967296;
  }
  const rect=(cx,cz,w,d)=>[[cx-w/2,cz-d/2],[cx+w/2,cz-d/2],[cx+w/2,cz+d/2],[cx-w/2,cz+d/2]];
  const move=(poly,x,z)=>poly.map(([u,v])=>[u+x,v+z]);
  function bounds(poly) {
    const x=poly.map((p)=>p[0]),z=poly.map((p)=>p[1]);
    const l=Math.min(...x),r=Math.max(...x),f=Math.min(...z),b=Math.max(...z);
    return { x:(l+r)/2,z:(f+b)/2,w:r-l,d:b-f };
  }
  const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
  function area(poly) {
    return Math.abs(poly.reduce((n,p,i)=>{ const q=poly[(i+1)%poly.length]; return n+p[0]*q[1]-q[0]*p[1]; },0))/2;
  }
  function half(poly,a,b,side) {
    const result=[];
    for (let i=0;i<poly.length;i++) {
      const p=poly[i],q=poly[(i+1)%poly.length],u=side*cross(a,b,p),v=side*cross(a,b,q);
      if (u>=-EPS) result.push(p);
      if ((u>EPS && v< -EPS)||(u< -EPS && v>EPS)) result.push([p[0]+(q[0]-p[0])*u/(u-v),p[1]+(q[1]-p[1])*u/(u-v)]);
    }
    return result;
  }
  function cut(poly,support) {
    let keep=poly;
    const shards=[];
    for (let i=0;i<support.length && keep.length;i++) {
      const a=support[i],b=support[(i+1)%support.length],out=half(keep,a,b,-1);
      if (area(out)>.45) shards.push(out);
      keep=half(keep,a,b,1);
    }
    return { keep,shards };
  }
  const contains=(poly,p)=>poly.every((a,i)=>cross(a,poly[(i+1)%poly.length],p)>=-EPS);
  function segment(floor) {
    const stage=Math.floor((floor-1)/25);
    return SEGMENTS[Math.min(stage,SEGMENTS.length-1)];
  }
  function template(top,mode,axis,entry) {
    const { x,z,w,d }=bounds(top);
    if (mode==="square" || !entry) return top;
    if (mode==="beam") return cut(top,rect(x,z,w*(axis==="x" ? .78 : .96),d*(axis==="z" ? .78 : .96))).keep;
    const oval=[];
    for (let i=0;i<20;i++) {
      const theta=i*Math.PI/10;
      oval.push([x+Math.cos(theta)*w*.474,z+Math.sin(theta)*d*.474]);
    }
    return cut(oval,top).keep;
  }
  function launch(run) {
    const n=run.height+1,axis=n%2?"x":"z",stage=segment(n),top=run.blocks.at(-1).poly;
    const variation=sample(run.seed,n*4), start=n===1 ? 1 : sample(run.seed,n*4+1)<.5 ? -1 : 1;
    const form=template(top,stage.mode,axis,n%25===1);
    const { x,z,w,d }=bounds(form),cx=axis==="x"?x:z;
    const coin=n%4===2 ? { x:x+(sample(run.seed,n*4+2)-.5)*w*.72,z:z+(sample(run.seed,n*4+3)-.5)*d*.72 } : null;
    return { axis,form,stage,cx,start,coin,t:0,phase:variation*Math.PI*2,
      reach:Math.max(138,Math.min(184,(axis==="x"?w:d)+38)),
      speed:(1.95+Math.min(.92,n*.017)+variation*.18)*stage.rate };
  }
  function create(profile=storeFrom(),mode="endless",date=dayKey(),seed=Date.now()) {
    const run={ mode,date,seed:mode==="daily"?seedFor(date):seed>>>0,prior:mode==="daily"?profile.daily[date]??0:profile.best,
      height:0,perfect:0,streak:0,coins:0,paid:0,state:"play",revived:false,blocks:[{ poly:rect(0,0,153,144),level:0 }],
      block:profile.block,sky:profile.sky,events:[] };
    run.mover=launch(run); return run;
  }
  function position(mover,delta=0) {
    const p=Math.max(0,mover.t+delta)*mover.speed,along=-mover.start*Math.cos(p)*mover.reach;
    const wind=mover.stage.wind*Math.sin(p*.87+mover.phase)*Math.sin(p*2);
    return mover.axis==="x" ? { x:along,z:wind } : { x:wind,z:along };
  }
  const isPerfect=(mover,{x,z}=position(mover))=>
    Math.hypot(x,z)<=Math.max(4.8,mover.reach*mover.speed*.018);
  function step(run,seconds) {
    if (run.state==="play") run.mover.t+=Math.max(0,seconds);
  }
  function restore(poly,axis) {
    const { x,z,w,d }=bounds(poly),span=axis==="x"?w:d;
    const stretch=1+Math.min(8,Math.max(0,(axis==="x"?153:144)-span))/span;
    return poly.map(([u,v])=>axis==="x" ? [x+(u-x)*stretch,v] : [u,z+(v-z)*stretch]);
  }
  function drop(run,delta=0) {
    if (run.state!=="play") return false;
    const mover=run.mover,offset=position(mover,delta),{x,z}=offset,ideal=isPerfect(mover,offset);
    const poly=ideal?mover.form:move(mover.form,x,z),support=run.blocks.at(-1).poly;
    const { keep,shards }=ideal?{ keep:poly,shards:[] }:cut(poly,support);
    const level=run.height+1, size=bounds(keep);
    if (area(keep)<64 || Math.min(size.w,size.d)<4) {
      run.state="lost"; run.events.push({ type:"miss",poly,level,axis:mover.axis }); return false;
    }
    const didCoin=mover.coin && contains(keep,[mover.coin.x,mover.coin.z]);
    run.streak=ideal?run.streak+1:0;
    if (ideal) run.perfect++;
    if (didCoin) run.coins+=2;
    const restored=ideal && run.streak%3===0;
    const landed=restored?restore(keep,mover.axis):keep;
    run.height=level;
    run.blocks.push({ poly:landed,level });
    if (run.blocks.length>26) run.blocks.shift();
    run.events.push({ type:"land",level,perfect:ideal,streak:run.streak,poly:landed,restored });
    if (didCoin) run.events.push({ type:"coin",...mover.coin,level });
    for (const shard of shards) run.events.push({ type:"shard",poly:shard,level,axis:mover.axis });
    run.mover=launch(run);
    if (level%25===0) run.events.push({ type:"segment",name:run.mover.stage.name });
    return true;
  }
  function revive(run) {
    if (run.state!=="lost" || run.revived) return false;
    run.revived=true; run.state="play"; run.streak=0; run.mover=launch(run); return true;
  }
  function bank(run,p) {
    const bonus=run.coins-run.paid;
    p.coins+=bonus; run.paid=run.coins;
    const best=run.mode==="daily"?p.daily[run.date]??0:p.best;
    if (run.height>best) {
      if (run.mode==="daily") {
        p.daily[run.date]=run.height;
        for (const day of Object.keys(p.daily).sort().slice(0,-30)) delete p.daily[day];
      } else p.best=run.height;
    }
    return bonus>0 || run.height>best;
  }
  const api={ W,H,TALL,SEGMENTS,BLOCKS,SKIES,storeFrom,buy,dayKey,seedFor,rect,area,bounds,cut,create,position,isPerfect,step,drop,revive,bank,segment };
  if (typeof module==="object" && module.exports) module.exports=api;
  else root.SkyStack=api;
})(globalThis);
