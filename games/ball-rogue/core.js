(function (root) {
  "use strict";
  const W=390,H=820,LEFT=17,RIGHT=373,TOP=164,FLOOR=674,CELL=50,X=20,Y=180,DT=1/120,SPEED=620;
  const RELICS={
    split:["分裂棱镜","部分弹珠首次命中时分裂"],
    pierce:["穿云针","每珠穿透前几块砖"],
    flame:["焰纹余烬","命中触发邻砖溅射"],
    ice:["冰环护符","回合末冻住最低一行"],
    magnet:["磁星","扩大 +1 光环拾取范围"],
    crit:["幸运骰","几率造成三倍伤害"],
    size:["巨珠核心","增大弹珠碰撞半径"],
    bounce:["折返引擎","碰墙后下一击加伤"],
    chain:["爆裂导线","炸弹可连爆且范围扩大"],
    haste:["收弹旋钮","尾段加速，提早结束回合"],
    quiver:["双轨弹夹","连发额外弹珠"],
    gold:["淘金指环","碎砖额外掉金币"],
  };
  const TYPES={
    normal:["常规","#6e80db"],bomb:["炸弹","#f39378"],shield:["护盾","#6ba6c0"],
    shift:["移动","#a47fcd"],heal:["治疗","#77b69d"],gem:["钻石","#e2b961"],boss:["Boss","#c56f9a"],
  };
  const SKINS=[
    { id:"moon",name:"月光",color:"#fff1c4",price:0 },{ id:"peach",name:"蜜桃",color:"#ffadab",price:18 },
    { id:"aqua",name:"湖光",color:"#83e8db",price:32 },{ id:"lilac",name:"梦紫",color:"#d5a5ff",price:48 },
  ];
  const STARTERS=[
    { id:"magnet",price:15 },{ id:"crit",price:29 },{ id:"split",price:45 },{ id:"bounce",price:56 },
  ];
  const EPS=1e-7, clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), range=(n)=>Array.from({length:n},(_,i)=>i);
  function rng(seed) {
    return ()=>{ seed^=seed<<13; seed^=seed>>>17; seed^=seed<<5; return (seed>>>0)/4294967296; };
  }
  function profileFrom(value={}) {
    const number=(v)=>Number.isFinite(v) ? Math.max(0,Math.floor(v)) : 0;
    const contains=(list,id)=>Array.isArray(list)&&list.includes(id);
    const owned=SKINS.filter((s)=>!s.price || contains(value.owned,s.id)).map((s)=>s.id);
    const starters=STARTERS.filter((s)=>contains(value.starters,s.id)).map((s)=>s.id);
    return { coins:number(value.coins),best:number(value.best),owned,skin:owned.includes(value.skin) ? value.skin : "moon",
      starters,active:starters.filter((id)=>contains(value.active,id)),mute:value.mute===true };
  }
  function buy(p,id,starter=false) {
    const def=(starter ? STARTERS : SKINS).find((a)=>a.id===id), owned=starter ? p.starters : p.owned;
    if (!def) return false;
    if (!owned.includes(id)) {
      if (def.price>p.coins) return false;
      p.coins-=def.price; owned.push(id);
      if (starter) p.active.push(id);
    } else if (starter) p.active=p.active.includes(id) ? p.active.filter((s)=>s!==id) : [...p.active,id];
    if (!starter) p.skin=id;
    return true;
  }
  function addBrick(run,col,row,type,hp) {
    const b={ id:++run.serial,col,row,type,hp,max:hp,armor:type==="shield" ? 2 : 0,dir:col<3 ? 1 : -1,age:0 };
    run.bricks.push(b); return b;
  }
  function generateRow(run) {
    const turn=run.turn, strength=Math.ceil(3+turn*.68+Math.max(0,turn-20)*.34);
    const cols=range(7).filter((col)=>!run.bricks.some((b)=>b.col===col && b.row===0));
    for (let i=cols.length-1;i>0;i--) {
      const j=Math.floor(run.random()*(i+1)); [cols[i],cols[j]]=[cols[j],cols[i]];
    }
    if (turn===1) {
      addBrick(run,2,0,"normal",4); addBrick(run,4,0,"normal",5); addBrick(run,3,0,"gem",4);
      run.rings.push({ col:3,row:1 }); return;
    }
    if (turn%25===0) {
      const col=[3,2,4,1,5,0,6].find((c)=>cols.includes(c));
      addBrick(run,col,0,"boss",Math.round(19+turn*1.38));
      cols.splice(cols.indexOf(col),1);
    }
    const count=turn<5 ? 3 : turn<14 ? 4 : turn<29 ? 4+Number(turn%4===0) : 5;
    const filled=Math.min(count,Math.max(0,cols.length-1));
    for (let i=0;i<filled;i++) {
      let type="normal";
      if (i===0 && turn>=3) type=["bomb","shield","shift","heal","gem"][(turn-3)%5];
      else if (i===1 && turn>12 && turn%3===0) type=["bomb","shield","shift","heal"][Math.floor(turn/3)%4];
      const n=strength+Math.floor(run.random()*3)-1;
      addBrick(run,cols[i],0,type,type==="gem" ? Math.max(3,Math.round(n*.59)) : type==="heal" ? Math.round(n*.82) : n);
    }
    if (cols.length) run.rings.push({ col:cols[filled],row:0 });
  }
  function create(profile=profileFrom(),seed=Date.now()) {
    seed=(seed>>>0)||1;
    const random=rng(seed);
    const run={ turn:1, phase:"aim",seed,random,serial:0, bricks:[],rings:[],balls:[], count:7,x:195,
      relics:{},options:[],time:0,pending:0,launchAt:0,first:null,combo:0,topCombo:0,coins:0,paid:0,events:[],skin:profile.skin };
    if (profile.active.length) run.relics[profile.active[Math.floor(random()*profile.active.length)]]=1;
    generateRow(run); return run;
  }
  const level=(r,id)=>r.relics[id]??0;
  const radius=(r)=>5+Math.min(4,level(r,"size")*1.1);
  const rect=(b)=>({ x:X+b.col*CELL+3,y:Y+b.row*CELL+3,w:CELL-6,h:CELL-6 });
  const center=(b)=>({ x:X+(b.col+.5)*CELL,y:Y+(b.row+.5)*CELL });
  function direction(dx,dy) {
    if (dy>=-9 || Math.hypot(dx,dy)<16) return null;
    const angle=clamp(Math.atan2(dx,-dy),-1.24,1.24);
    return { x:Math.sin(angle),y:-Math.cos(angle) };
  }
  function circleImpact(x,y,dx,dy,cx,cy,r) {
    const u=x-cx,v=y-cy,a=dx*dx+dy*dy,b=u*dx+v*dy,c=u*u+v*v-r*r;
    if (c<=0) return 0;
    const disc=b*b-a*c;
    if (b>=0 || disc<0 || !a) return Infinity;
    return (-b-Math.sqrt(disc))/a;
  }
  function sweep(x,y,dx,dy,r,b) {
    const rx=b.x+b.w,by=b.y+b.h;
    let best=null;
    function face(t,nx,ny,okay) {
      if (okay && t>=-EPS && t<=1 && (!best || t<best.t) && dx*nx+dy*ny< -EPS) best={ t:Math.max(0,t),nx,ny };
    }
    if (dx>0) { const t=(b.x-r-x)/dx; face(t,-1,0,y+dy*t>=b.y-EPS && y+dy*t<=by+EPS); }
    if (dx<0) { const t=(rx+r-x)/dx; face(t,1,0,y+dy*t>=b.y-EPS && y+dy*t<=by+EPS); }
    if (dy>0) { const t=(b.y-r-y)/dy; face(t,0,-1,x+dx*t>=b.x-EPS && x+dx*t<=rx+EPS); }
    if (dy<0) { const t=(by+r-y)/dy; face(t,0,1,x+dx*t>=b.x-EPS && x+dx*t<=rx+EPS); }
    for (const [cx,cy,sx,sy] of [[b.x,b.y,-1,-1],[rx,b.y,1,-1],[b.x,by,-1,1],[rx,by,1,1]]) {
      const t=circleImpact(x,y,dx,dy,cx,cy,r);
      if (t>1 || t<0) continue;
      const nx=(x+dx*t-cx)/r,ny=(y+dy*t-cy)/r;
      face(t,nx,ny,nx*sx>=-EPS && ny*sy>=-EPS && nx*nx+ny*ny>.998);
    }
    return best;
  }
  function impact(run,x,y,dx,dy,r,ignore) {
    let best={ t:1,nx:0,ny:0,kind:"none" };
    function wall(t,nx,ny,kind="wall") {
      if (t>=-EPS && t<=best.t) best={ t:Math.max(0,t),nx,ny,kind };
    }
    if (dx<0) wall((LEFT+r-x)/dx,1,0);
    if (dx>0) wall((RIGHT-r-x)/dx,-1,0);
    if (dy<0) wall((TOP+r-y)/dy,0,1);
    if (dy>0) wall((FLOOR-y)/dy,0,-1,"floor");
    const l=Math.min(x,x+dx)-r,h=Math.max(x,x+dx)+r,u=Math.min(y,y+dy)-r,d=Math.max(y,y+dy)+r;
    for (const b of run.bricks) {
      if (b.hp<=0 || ignore?.has(b.id)) continue;
      const a=rect(b);
      if (a.x>h || a.x+a.w<l || a.y>d || a.y+a.h<u) continue;
      const hit=sweep(x,y,dx,dy,r,a);
      if (hit && hit.t<best.t) best={ ...hit,kind:"brick",b };
    }
    return best;
  }
  function prediction(run,dir) {
    if (!dir) return [];
    const points=[{ x:run.x,y:FLOOR-1 }], r=radius(run);
    let { x,y }=points[0], dx=dir.x,dy=dir.y;
    const ignored=new Set();
    let pass=level(run,"pierce");
    for (let i=0;i<2;i++) {
      let a=impact(run,x,y,dx*1400,dy*1400,r,ignored);
      while (pass>0 && a.kind==="brick") {
        pass--; ignored.add(a.b.id);
        a=impact(run,x,y,dx*1400,dy*1400,r,ignored);
      }
      x+=dx*1400*a.t; y+=dy*1400*a.t;
      points.push({ x,y });
      if (a.kind==="floor" || a.kind==="none") break;
      const dot=dx*a.nx+dy*a.ny;
      dx-=2*dot*a.nx; dy-=2*dot*a.ny;
      x+=a.nx*.02; y+=a.ny*.02;
      ignored.clear();
    }
    return points;
  }
  function shoot(run,dir) {
    if (run.phase!=="aim" || !dir) return false;
    run.phase="fire"; run.time=0; run.launchAt=0; run.first=null; run.combo=0;
    run.pending=run.count+level(run,"quiver")*4; run.heading=dir; run.launched=0;
    run.balls=[]; return true;
  }
  function orb(run,x,y,vx,vy,child) {
    return { x,y,vx,vy,r:radius(run),bonus:0,split:child,pass:child ? 0 : level(run,"pierce"),
      ignored:new Set(),serial:++run.launched,gone:false };
  }
  function damage(run,b,hit,blast=false) {
    if (b.hp<=0) return;
    if (b.armor>0) { b.armor--; hit=Math.max(1,Math.floor(hit*.48)); }
    b.hp-=hit;
    const p=center(b);
    if (b.hp>0) return;
    const gain=(b.type==="gem" ? 5 : b.type==="boss" ? 13 : 1)+level(run,"gold");
    run.coins+=gain;
    run.events.push({ type:"break",...p,kind:b.type,gain });
    if (b.type==="bomb" && (!blast || level(run,"chain"))) {
      for (const n of run.bricks) if (n.hp>0 && Math.abs(n.col-b.col)+Math.abs(n.row-b.row)<=1+Math.min(2,level(run,"chain"))) {
        damage(run,n,3+level(run,"chain")*2,true);
      }
    }
  }
  function brickHit(run,ball,b) {
    run.combo++; run.topCombo=Math.max(run.topCombo,run.combo);
    const crit=run.random()<Math.min(.65,level(run,"crit")*.17);
    let power=1+Math.floor(run.turn/24)+ball.bonus;
    if (crit) power*=3;
    ball.bonus=0;
    damage(run,b,power);
    if (level(run,"flame") && run.combo%Math.max(2,5-level(run,"flame"))===0) {
      for (const n of run.bricks) if (n!==b && n.hp>0 && Math.abs(n.col-b.col)+Math.abs(n.row-b.row)<=1) damage(run,n,level(run,"flame"));
    }
    run.events.push({ type:"hit",...center(b),combo:run.combo,crit,power });
  }
  function pick(run,b,dx,dy,fraction) {
    const r=b.r+9+level(run,"magnet")*10;
    for (let i=run.rings.length-1;i>=0;i--) {
      const ring=run.rings[i], p=center(ring);
      if (circleImpact(b.x,b.y,dx,dy,p.x,p.y,r)<=fraction) {
        run.rings.splice(i,1); run.count++; run.events.push({ type:"ring",...p });
      }
    }
  }
  function splitOrb(run,b,a,passed) {
    if (b.split || !level(run,"split") || b.serial%Math.max(2,5-level(run,"split")) ||
      run.balls.length>=110) return;
    b.split=true;
    const theta=(b.serial%2 ? 1 : -1)*.23;
    let vx=b.vx*Math.cos(theta)-b.vy*Math.sin(theta),vy=b.vx*Math.sin(theta)+b.vy*Math.cos(theta);
    const dot=vx*a.nx+vy*a.ny;
    if (!passed && dot<0) { vx-=2*dot*a.nx; vy-=2*dot*a.ny; }
    const child=orb(run,b.x,b.y,vx,vy,true);
    child.ignored=new Set(b.ignored);
    run.balls.push(child);
  }
  function advanceBall(run,b,dt) {
    for (let iter=0;dt>EPS && iter<14;iter++) {
      const dx=b.vx*dt,dy=b.vy*dt;
      const a=impact(run,b.x,b.y,dx,dy,b.r,b.ignored);
      pick(run,b,dx,dy,a.t);
      b.x+=dx*a.t; b.y+=dy*a.t;
      if (a.kind==="none") break;
      if (a.kind==="floor") {
        if (run.first===null) run.first=b.x;
        b.gone=true; return;
      }
      dt*=1-a.t;
      if (a.kind==="brick") {
        brickHit(run,b,a.b);
        if (b.pass>0) {
          b.pass--; b.ignored.add(a.b.id); splitOrb(run,b,a,true); continue;
        }
      } else b.bonus=Math.min(6,b.bonus+level(run,"bounce"));
      const dot=b.vx*a.nx+b.vy*a.ny;
      b.vx-=2*dot*a.nx; b.vy-=2*dot*a.ny;
      b.x+=a.nx*.019; b.y+=a.ny*.019;
      if (a.kind==="brick") splitOrb(run,b,a,false);
      if (Math.abs(b.vy)<35) {
        const mag=Math.hypot(b.vx,b.vy);
        b.vy=b.vy<0 ? -35 : 35; b.vx=Math.sign(b.vx||1)*Math.sqrt(mag*mag-35*35);
      }
    }
    for (const id of b.ignored) {
      const brick=run.bricks.find((a)=>a.id===id), r=brick && rect(brick);
      if (!r || b.x<r.x-b.r-EPS || b.x>r.x+r.w+b.r+EPS || b.y<r.y-b.r-EPS || b.y>r.y+r.h+b.r+EPS) b.ignored.delete(id);
    }
  }
  function finish(run) {
    if (run.phase!=="fire") return false;
    run.x=clamp(run.first??run.x,LEFT+radius(run)+2,RIGHT-radius(run)-2);
    run.balls=[]; run.pending=0; run.bricks=run.bricks.filter((b)=>b.hp>0);
    const closed=run.turn;
    const freeze=level(run,"ice") && closed%25!==24 && closed%Math.max(2,5-level(run,"ice"))===0
      ? Math.max(-1,...run.bricks.map((b)=>b.row)) : -1;
    if (freeze>0) run.events.push({ type:"freeze",row:freeze });
    const occupied=new Set(run.bricks.map((b)=>b.row*7+b.col));
    for (const b of run.bricks) {
      b.age++;
      if (b.type==="shift") {
        const go=(dir)=> b.col+dir>=0 && b.col+dir<7 && !occupied.has(b.row*7+b.col+dir);
        if (!go(b.dir)) b.dir*=-1;
        if (go(b.dir)) { occupied.delete(b.row*7+b.col); b.col+=b.dir; occupied.add(b.row*7+b.col); }
      }
      if (b.type==="heal" || b.type==="boss") for (const near of run.bricks) {
        if (near!==b && Math.abs(near.row-b.row)+Math.abs(near.col-b.col)<=1) near.hp=Math.min(near.max,near.hp+(b.type==="boss" ? 5 : 3));
      }
      if (b.type==="boss" && b.age%2===0) {
        b.hp=Math.min(b.max,b.hp+6);
        const col=[b.col-1,b.col+1].find((c)=>c>=0&&c<7&&!occupied.has(b.row*7+c));
        if (col!==undefined) {
          addBrick(run,col,b.row,"shield",Math.max(4,Math.round(b.max*.17)));
          occupied.add(b.row*7+col);
        }
        run.events.push({ type:"boss",...center(b) });
      }
    }
    const stay=new Set();
    for (const b of [...run.bricks].sort((a,b)=>b.row-a.row)) {
      if (freeze>0 && (b.row===freeze || stay.has((b.row+1)*7+b.col))) stay.add(b.row*7+b.col);
      else b.row++;
    }
    for (const ring of run.rings) ring.row++;
    run.rings=run.rings.filter((r)=>rect(r).y+CELL<FLOOR && !run.bricks.some((b)=>b.row===r.row && b.col===r.col));
    run.phase=run.bricks.some((b)=>rect(b).y+CELL>=FLOOR) ? "lost" : "aim";
    if (run.phase==="lost") return true;
    run.turn++;
    generateRow(run);
    if (closed%5===0) {
      run.options=Object.keys(RELICS).map((id)=>({ id,k:run.random() })).sort((a,b)=>a.k-b.k).slice(0,3).map((o)=>o.id);
      run.phase="relic";
    }
    return true;
  }
  function choose(run,id) {
    if (run.phase!=="relic" || !run.options.includes(id)) return false;
    run.relics[id]=level(run,id)+1; run.options=[]; run.phase="aim";
    return true;
  }
  function step(run,dt=DT) {
    if (run.phase!=="fire") return;
    run.time+=dt;
    while (run.pending && run.launchAt<=run.time+EPS) {
      run.launchAt+=.081;
      run.pending--;
      const { x,y }=run.heading;
      run.balls.push(orb(run,run.x,FLOOR-1,x*SPEED,y*SPEED,false));
    }
    const limit=18-Math.min(7,level(run,"haste")*2);
    const fast=!run.pending && run.time>5 ? 1+.2*Math.min(4,level(run,"haste")) : 1;
    for (const b of run.balls.slice()) advanceBall(run,b,dt*fast);
    run.balls=run.balls.filter((b)=>!b.gone);
    if (!run.balls.length && !run.pending || run.time>=limit) finish(run);
  }
  function bank(run,profile) {
    const gain=run.coins-run.paid;
    profile.coins+=gain; run.paid=run.coins;
    const n=Math.max(profile.best,run.turn);
    const changed=gain>0 || n!==profile.best;
    profile.best=n; return changed;
  }
  const api={ W,H,LEFT,RIGHT,TOP,FLOOR,CELL,X,Y,DT,SPEED,RELICS,TYPES,SKINS,STARTERS,profileFrom,buy,create,
    addBrick,sweep,rect,center,direction,prediction,shoot,step,finish,choose,bank,radius };
  if (typeof module==="object" && module.exports) module.exports=api;
  else root.Rogue=api;
})(globalThis);
