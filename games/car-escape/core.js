(function () {
  "use strict";
  const SIZE=5,OUT=50,ALL=15,KEY="pocket-arcade:car-escape:v1";
  const axis=[1,1,SIZE,SIZE], signs=[-1,1,-1,1];
  const skins=[
    {name:"街角车队",cost:0,colors:["#f7ad4a","#64c8b5","#f17d7c","#93a8ff","#ffcc63"]},
    {name:"汽水车队",cost:70,colors:["#f986ad","#83df68","#ffe063","#bf9cf1","#72d9f3"]},
    {name:"霓虹车队",cost:150,colors:["#65f3e0","#ff8ae3","#88a5ff","#fac079","#def279"]},
    {name:"巡游车队",cost:260,colors:["#f7dcab","#a2dfc9","#de9876","#d8a7dd","#a6c2f3"]},
  ];
  const cellBit=(cell)=>1<<cell;
  const footprints=[2,3].map((length)=>Array.from({length:OUT},(_,code)=>{
    const p=code%25,v=code>=25;
    if((v?Math.floor(p/SIZE):p%SIZE)+length>SIZE) return 0;
    let m=0;
    for(let j=0;j<length;j++) m|=cellBit(p+j*(v?SIZE:1));
    return m;
  }));
  function mask(length,code) { return footprints[length-2][code]||0; }
  function level(spec) {
    const {cars,exits=ALL,walls=[],plate=-1,turn=-1,...rest}=spec;
    let used=walls.reduce((m,p)=>m|cellBit(p),0);
    const start=[];
    for(const [x,y,v,length] of cars) {
      const code=y*SIZE+x+(v?25:0),m=mask(length,code);
      if(x<0||x>=SIZE||y<0||y>=SIZE||!m||(m&used)) throw new Error("Invalid parking layout");
      used|=m; start.push(code);
    }
    return {...rest,cars:cars.map((c)=>c[3]),start,exits,walls,blocked:walls.reduce((m,p)=>m|cellBit(p),0),plate,turn};
  }
  function occupied(l,state) {
    return state.cars.reduce((m,code,i)=>m|mask(l.cars[i],code),l.blocked);
  }
  function slides(l,state,i,d,blocked) {
    const code=state.cars[i],v=code>=25,p=code%25,length=l.cars[i];
    if(code===OUT||v!==(d>=2)) return [];
    const step=signs[d],stride=axis[d],pos=v?Math.floor(p/SIZE):p%SIZE;
    const options=[];
    let gate=state.gate,lead=pos+(step>0?length-1:0);
    for(let distance=1;;distance++) {
      lead+=step;
      if(lead<0||lead>=SIZE) {
        if(!(l.exits&(1<<d))) return Object.assign(options,{why:"oneway",bump:distance-1});
        if(!gate&&l.plate>=0) return Object.assign(options,{why:"gate",bump:distance-1});
        options.push({i,d,distance,to:OUT,gate}); return options;
      }
      const leading=p+(step*distance+(step>0?length-1:0))*stride;
      if(blocked&cellBit(leading)) return Object.assign(options,{why:"hit",bump:distance-1});
      gate||=leading===l.plate;
      options.push({i,d,distance,to:code+step*distance*stride,gate});
    }
  }
  function rotation(l,state,i,blocked) {
    const code=state.cars[i],length=l.cars[i];
    if(code===OUT||l.turn<0||code%25!==l.turn||length!==2) return null;
    const to=(code+25)%OUT,fromMask=mask(length,code),toMask=mask(length,to);
    const sweep=cellBit(l.turn+SIZE+1);
    if(!toMask||((toMask|sweep)&blocked)) return null;
    return {i,d:4,distance:0,to,gate:state.gate||(l.plate>=0&&!!((toMask&~fromMask)&cellBit(l.plate)))};
  }
  function move(l,state,i,d,distance,long=false) {
    const code=state.cars[i];
    if(code===undefined||code===OUT||d<0||d>4) return {why:"axis",bump:0};
    const blocked=occupied(l,state)&~mask(l.cars[i],code);
    if(d===4) return rotation(l,state,i,blocked)||{why:turnHint(l,code,l.cars[i])||"turn",bump:0};
    const options=slides(l,state,i,d,blocked);
    const furthest=options.at(-1);
    if(long&&furthest?.to===OUT) return furthest;
    return options[Math.min(distance,options.length)-1]||
      {why:options.why||"axis",bump:options.bump||0};
  }
  function turnHint(l,code,length) {
    if(l.turn<0||!(mask(length,code)&cellBit(l.turn))) return "";
    return length!==2?"short":code%25!==l.turn?"anchor":"";
  }
  function next(state,action) {
    const cars=state.cars.slice();
    cars[action.i]=action.to;
    return {cars,gate:action.gate};
  }
  function initial(l) { return {cars:l.start.slice(),gate:l.plate<0}; }
  function solve(l,origin=initial(l)) {
    const keyOf=(s)=>s.cars.reduce((n,code)=>n*51+code,Number(s.gate));
    const queue=[{state:origin,prev:-1,action:null}],seen=new Set([keyOf(origin)]);
    for(let head=0;head<queue.length;head++) {
      const {state}=queue[head];
      if(state.cars.every((code)=>code===OUT)) {
        const path=[];
        for(let at=head;at>0;at=queue[at].prev) path.push(queue[at].action);
        return path.reverse();
      }
      const full=occupied(l,state),actions=[];
      state.cars.forEach((code,i)=>{
        if(code===OUT) return;
        const blocked=full&~mask(l.cars[i],code),base=code>=25?2:0;
        actions.push(...slides(l,state,i,base,blocked),...slides(l,state,i,base+1,blocked));
        const turn=rotation(l,state,i,blocked);
        if(turn) actions.push(turn);
      });
      for(const action of actions) {
        const target=next(state,action),key=keyOf(target);
        if(seen.has(key)) continue;
        seen.add(key); queue.push({state:target,prev:head,action});
      }
    }
    return null;
  }
  function road(t,lane) {
    const phase=((t+lane*1.07)%4.8+4.8)%4.8;
    if(phase<1.27) return {type:"walk",progress:phase/1.27,wait:1.27-phase+.10};
    if(phase>=2.63&&phase<3.72) return {type:"car",progress:(phase-2.63)/1.09,wait:3.72-phase+.10};
    return {type:"clear",progress:0,wait:0};
  }
  function start(l) {
    return {l,state:initial(l),moves:0,time:0,undo:2,crane:1,assisted:false,history:[]};
  }
  function commit(run,action,crane=false) {
    if(action.to===undefined||crane&&!run.crane) return false;
    run.history.push({state:run.state,moves:run.moves});
    run.state=next(run.state,action); run.moves++;
    if(crane) { run.crane--; run.assisted=true; }
    return true;
  }
  function undo(run) {
    if(!run.undo||!run.history.length) return false;
    const old=run.history.pop();
    run.state=old.state; run.moves=old.moves; run.undo--; run.assisted=true;
    return true;
  }
  function won(run) { return run.state.cars.every((code)=>code===OUT); }
  function rating(run) { return run.assisted?1:run.moves<=run.l.par?3:run.moves<=run.l.par+2?2:1; }
  function dateKey(date=new Date()) {
    return [date.getFullYear(),date.getMonth()+1,date.getDate()].map((n)=>String(n).padStart(2,"0")).join("-");
  }
  function dailyIndex(key,total) {
    const days=Math.floor(Date.parse(key+"T00:00:00Z")/86400000);
    return 12+((days%(total-12))+(total-12))%(total-12);
  }
  function load(raw,total) {
    const data={stars:{},coins:0,owned:[0],skin:0,daily:{},mute:false};
    if(!raw||typeof raw!=="object") return data;
    for(let i=1;i<=total;i++) if([1,2,3].includes(raw.stars?.[i])) data.stars[i]=raw.stars[i];
    data.coins=Number.isSafeInteger(raw.coins)&&raw.coins>0?raw.coins:0;
    if(Array.isArray(raw.owned)) data.owned=data.owned.concat(skins.flatMap((_,i)=>i&&raw.owned.includes(i)?[i]:[]));
    if(data.owned.includes(raw.skin)) data.skin=raw.skin;
    for(const [day,stars] of Object.entries(raw.daily||{}).slice(-60)) {
      if(/^\d{4}-\d{2}-\d{2}$/.test(day)&&[1,2,3].includes(stars)) data.daily[day]=stars;
    }
    data.mute=raw.mute===true;
    return data;
  }
  function award(data,run,id,day) {
    const stars=rating(run),record=day?data.daily:data.stars,key=day||id,old=record[key]||0;
    const earned=Math.max(0,stars-old)*(day?15:10);
    if(earned) { record[key]=stars; data.coins+=earned; }
    return {stars,earned};
  }
  function equip(data,i) {
    if(!skins[i]) return false;
    if(!data.owned.includes(i)) {
      if(data.coins<skins[i].cost) return false;
      data.coins-=skins[i].cost; data.owned.push(i);
    }
    data.skin=i; return true;
  }
  globalThis.CarEscape={SIZE,OUT,KEY,skins,level,mask,move,turnHint,next,solve,initial,road,start,commit,undo,won,rating,dateKey,dailyIndex,load,award,equip};
})();
