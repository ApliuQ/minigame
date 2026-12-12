(function (root) {
  "use strict";
  const W=390,H=820,LEFT=32,RIGHT=358,DT=1/60,CHAIN_WINDOW=.68;
  const REGIONS=[
    ["近海","#7ccbc4","#114967",0,480,["银尾沙丁","橘纹鲷","雨点河豚","青脊鲭","风铃鲽","条纹乌贼","宝蓝旗鱼","日轮鱼"]],
    ["珊瑚礁","#6bd9ca","#3d396d",400,680,["珊瑚雀","粉鳍小丑鱼","花园鳗","蝴蝶鱼","蓝吊","帝王虾虎","彩虹鹦嘴鱼","玫瑰狮子鱼"]],
    ["冰海","#90cef0","#1c396a",1100,910,["冰银鳕","蓝背鲱","雪斑鳚","极光鳉","冰晶鲉","玻璃鱼","极夜大比目","霜冠王鱼"]],
    ["深渊","#858dd3","#212042",2500,1190,["墨背鳀","黑口巨鱼","三脚鱼","月牙龙鱼","幽灵鲨","灯笼鮟鱇","透明管眼鱼","群星鲸"]],
    ["火山海沟","#e59d9f","#492439",5000,1490,["赤铜鲷","硫磺雀","熔纹鳗","烟霞蝠鲼","铁甲鲉","炭火龙鱼","赤玉皇带鱼","地心凤凰鱼"]],
  ].map(([name,bright,dark,price,bottom,names],i)=>({ i,name,bright,dark,price,bottom,names,jellyDrift:9+3*i }));
  const COLORS=["#f3bd79","#fb968f","#bcede0","#8eafe8","#caa6ef","#f2e0a0","#75d8dc","#f88091"];
  const FISH=REGIONS.flatMap((r)=>r.names.map((name,j)=>({
    id:r.i*8+j,name,region:r.i,form:j,color:COLORS[(j+r.i*2)%8],rarity:j===7?2:j>=5?1:0,
    depth:[.14,.17,.27,.38,.49,.6,.72,.87][j],value:r.i===0?[20,26,29,33,38,46,58,76][j]:[6,8,10,12,16,23,32,50][j]+r.i*6,
  })));
  const JELLY={ id:"jelly",name:"水母",form:8,color:"#d6a9e7",value:0 };
  const CHEST={ id:"chest",name:"宝箱",form:9,color:"#ffe28f",value:55 };
  const UP=[
    { id:"line",name:"鱼线长度",max:7,base:76 },{ id:"hook",name:"钩子容量",max:5,base:65 },
    { id:"sink",name:"下沉速度",max:5,base:57 },{ id:"shot",name:"出水武器",max:5,base:88 },
  ];
  const MISSIONS=[
    ["dives","完成 3 次出航",3,75],["fish","击中 15 条鱼",15,100],
    ["depth","单次探到 300 米",300,120],["coins","出水赚到 150 金币",150,100],
  ];
  const clamp=(n,l,h)=>Math.max(l,Math.min(h,n)),int=(x)=>Number.isFinite(x)?Math.max(0,Math.floor(x)):0;
  function today(now=Date.now()) {
    const d=new Date(now);
    return [d.getFullYear(),d.getMonth()+1,d.getDate()].map((n)=>String(n).padStart(2,"0")).join("-");
  }
  function daily(p,now=Date.now()) {
    const date=today(now);
    if (p.daily?.date!==date) p.daily={ date,count:0,claimed:false };
    const idx=Math.abs(date.split("-").reduce((s,n)=>s*31+Number(n),0))%MISSIONS.length;
    const [kind,label,goal,prize]=MISSIONS[idx];
    return { kind,label,goal,prize,...p.daily };
  }
  function profile(v={},now=Date.now()) {
    const p={ coins:int(v.coins),deepest:int(v.deepest),region:clamp(int(v.region),0,REGIONS.length-1),
      upgrades:{},seen:{},away:Math.min(int(v.away)||now,now),daily:null };
    p.selected=Number.isInteger(v.selected)&&v.selected>=0&&v.selected<=p.region?v.selected:p.region;
    for (const u of UP) p.upgrades[u.id]=clamp(int(v.upgrades?.[u.id]),0,u.max);
    for (const f of FISH) { const n=int(v.seen?.[f.id]); if (n) p.seen[f.id]=n; }
    if (v.daily?.date===today(now)) p.daily={ date:v.daily.date,count:int(v.daily.count),claimed:v.daily.claimed===true };
    p.mute=v.mute===true; daily(p,now); return p;
  }
  function offline(p,now=Date.now()) {
    const minutes=clamp(Math.floor((now-p.away)/60000),0,480),coins=minutes*(1+p.region);
    p.away=now; p.coins+=coins; return coins;
  }
  const cost=(u,p)=>Math.round(u.base*1.61**p.upgrades[u.id]);
  function upgrade(p,id) {
    const u=UP.find((s)=>s.id===id);
    if (!u||p.upgrades[id]>=u.max||p.coins<cost(u,p)) return false;
    p.coins-=cost(u,p); p.upgrades[id]++; return true;
  }
  function unlock(p,i) {
    const area=REGIONS[i];
    if (!area||i!==p.region+1||p.coins<area.price) return false;
    p.coins-=area.price; p.region=i; return true;
  }
  function claim(p,now=Date.now()) {
    const d=daily(p,now);
    if (d.claimed||d.count<d.goal) return false;
    p.daily.claimed=true; p.coins+=d.prize; return true;
  }
  function random(seed) {
    let n=seed>>>0;
    return ()=>{ n=(Math.imul(n,1664525)+1013904223)>>>0; return n/4294967296; };
  }
  const lineLimit=(p)=>285+p.upgrades.line*175;
  const sheltered=(r)=>r.phase==="down"&&r.region.i===REGIONS.length-1&&r.depth<r.limit*.7;
  function create(p,area=0,seed=Date.now()) {
    const region=REGIONS[clamp(int(area),0,p.region)],rand=random(seed);
    const r={ region,rand,t:0,phase:"down",depth:0,maxDepth:0,x:W/2,target:W/2,
      limit:Math.min(region.bottom,lineLimit(p)),capacity:5+p.upgrades.hook*2,
      sink:102+p.upgrades.sink*17,shot:p.upgrades.shot,fish:[],schools:[],caught:[],air:[],
      loot:0,hits:0,bestCombo:0,combo:0,lastHit:-Infinity,fly:0,settled:false,events:[],caughtTotal:0 };
    populate(r); return r;
  }
  function populate(r) {
    const rand=r.rand,region=r.region,list=FISH.filter((f)=>f.region===region.i);
    function school(spec,x,d,n,water=false) {
      const group=[];
      for (let i=0;i<n;i++) {
        const dir=(water||rand()>.43)?1:-1;
        const f={ spec,x:clamp(x+(rand()-.5)*(n>1?58:0),LEFT,RIGHT),d:d+(rand()-.5)*(n>1?33:0),home:d,
          vx:dir*(16+rand()*25),vy:(rand()-.5)*15,dir,wave:rand()*6.28,active:true };
        r.fish.push(f); group.push(f);
      }
      r.schools.push(group);
    }
    for (let i=0;i<list.length;i++) {
      const s=list[i],d=62+(region.bottom-62)*s.depth;
      const sets=i<4?3:i<6?2:1;
      for (let j=0;j<sets;j++) school(s,43+rand()*304,d+(j-(sets-1)*.5)*37,i===7?1:i>=5?2:3+Math.floor(rand()*3));
    }
    for (let d=region.bottom*.34;d<region.bottom*.96;d+=Math.max(130,region.bottom*.21)) {
      school(JELLY,47+rand()*293,d,1,true);
    }
    school(CHEST,68+rand()*248,region.bottom*(.43+rand()*.14),1,true);
    school(CHEST,68+rand()*248,region.bottom*.91,1,true);
  }
  function swim(r,dt) {
    for (const group of r.schools) for (const f of group) {
      if (!f.active || Math.abs(f.d-r.depth)>520) continue;
      if (f.spec===CHEST) { f.yaw=Math.sin(r.t*2+f.wave); continue; }
      if (f.spec===JELLY) {
        f.d=f.home+Math.sin(r.t*1.55+f.wave)*11;
        f.x=clamp(f.x+Math.cos(r.t+f.wave)*r.region.jellyDrift*dt,LEFT,RIGHT); continue;
      }
      let x=0,y=0,v=0,w=0,sx=0,sy=0,n=0;
      for (const g of group) {
        const dx=g.x-f.x,dy=g.d-f.d,sq=dx*dx+dy*dy;
        if (!g.active||g===f||sq>67**2) continue;
        x+=dx; y+=dy; v+=g.vx; w+=g.vy; n++;
        if (sq<21**2) { const k=(1-Math.sqrt(sq)/21); sx-=dx*k; sy-=dy*k; }
      }
      if (f.x<LEFT+13) f.dir=1;
      if (f.x>RIGHT-13) f.dir=-1;
      const dir=(n>0?v/n:f.vx);
      f.vx+=((f.dir*31-f.vx)*1.7+(n?(dir-f.vx)*.34+x/n*.27:0)+sx*2.8)*dt;
      f.vy+=(Math.sin(r.t*2+f.wave)*15+(f.home-f.d)*.68-f.vy*.98+(n?(w/n-f.vy)*.55+y/n*.4:0)+sy*3)*dt;
      f.x=clamp(f.x+clamp(f.vx,-53,53)*dt,LEFT,RIGHT); f.d+=clamp(f.vy,-32,32)*dt;
    }
  }
  function steer(r,x) { if (Number.isFinite(x)) r.target=clamp(x,LEFT,RIGHT); }
  function pull(r) {
    r.phase="up"; r.maxDepth=Math.max(r.maxDepth,r.depth); r.events.push({ type:"pull" });
  }
  function touch(r,f) {
    if (r.phase==="down") pull(r);
    if (f.spec===JELLY) {
      const lostAt=r.caught.findLastIndex((s)=>s!==CHEST);
      const lost=lostAt<0?null:r.caught.splice(lostAt,1)[0];
      f.active=false; r.events.push({ type:"jelly",lost:lost?.name }); return;
    }
    if (r.caught.length>=r.capacity) return;
    r.caught.push(f.spec); f.active=false; r.caughtTotal++; r.events.push({ type:"catch",spec:f.spec });
  }
  function launch(r) {
    r.phase="air"; r.fly=0; r.air=r.caught.map((spec,i)=>{
      const aim=(i%2?1:-1)*(43+r.rand()*91);
      return { spec,x:W/2+(r.rand()-.5)*36,y:637,vx:aim,vy:-530-r.rand()*85,
        delay:.12+i*.17,active:true,a:r.rand()*6.28 };
    });
    r.events.push({ type:"splash" });
  }
  function pop(r,x,y) {
    if (r.phase!=="air") return 0;
    const reach=24+r.shot*6;
    const targets=r.air.filter((f)=>f.active&&r.fly>=f.delay&&Math.hypot(f.x-x,f.y-y)<=reach+(f.spec===CHEST?13:6));
    if (!targets.length) { r.events.push({ type:"miss",x,y }); return 0; }
    r.combo=r.fly-r.lastHit<=CHAIN_WINDOW?r.combo+1:1; r.lastHit=r.fly; r.bestCombo=Math.max(r.bestCombo,r.combo);
    const mult=1+Math.min(4,r.combo-1)*.35;
    for (const f of targets) {
      f.active=false; f.hit=true; const coins=Math.round(f.spec.value*mult);
      r.loot+=coins; if (f.spec!==CHEST) r.hits++;
      r.events.push({ type:"coin",x:f.x,y:f.y,coins,combo:r.combo,spec:f.spec });
    }
    return targets.length;
  }
  function step(r,dt=DT) {
    if (r.phase==="result") return;
    r.t+=dt;
    if (r.phase==="air") {
      r.fly+=dt;
      for (const f of r.air) if (f.active && r.fly>=f.delay) {
        f.x+=f.vx*dt; f.y+=f.vy*dt; f.vy+=470*dt; f.a+=f.vx*.016*dt;
        if (f.x<28||f.x>W-28) { f.x=clamp(f.x,28,W-28); f.vx*=-.9; }
        if (f.y>637 && f.vy>0) f.active=false;
      }
      if (r.fly>.66 && !r.air.some((f)=>f.active)) r.phase="result";
      return;
    }
    r.x+=clamp(r.target-r.x,-365*dt,365*dt);
    if (r.phase==="down") r.depth+=r.sink*dt;
    else r.depth-=154*dt;
    r.maxDepth=Math.max(r.maxDepth,Math.min(r.limit,r.depth));
    swim(r,dt);
    if (!sheltered(r)) for (const f of r.fish) {
      if (!f.active || Math.abs(r.depth-f.d)>17 || Math.abs(r.x-f.x)>17) continue;
      touch(r,f);
    }
    if (r.phase==="down" && r.depth>=r.limit) { r.depth=r.limit; pull(r); }
    else if (r.phase==="up" && r.depth<=0) { r.depth=0; launch(r); }
  }
  function settle(r,p,now=Date.now()) {
    if (r.phase!=="result"||r.settled) return false;
    r.settled=true; p.coins+=r.loot; p.deepest=Math.max(p.deepest,Math.floor(r.maxDepth));
    for (const f of r.caught) if (f!==CHEST) p.seen[f.id]=(p.seen[f.id]??0)+1;
    const d=daily(p,now);
    if (!d.claimed) {
      const got={ dives:1,fish:r.hits,depth:Math.floor(r.maxDepth),coins:r.loot }[d.kind];
      p.daily.count=Math.min(d.goal,d.kind==="depth"?Math.max(d.count,got):d.count+got);
    }
    return true;
  }
  const api={ W,H,LEFT,RIGHT,DT,CHAIN_WINDOW,REGIONS,FISH,JELLY,CHEST,UP,profile,daily,offline,cost,upgrade,unlock,claim,create,lineLimit,sheltered,steer,step,pop,settle };
  if (typeof module==="object" && module.exports) module.exports=api;
  else root.DeepFishing=api;
})(globalThis);
