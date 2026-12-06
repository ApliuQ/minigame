(function (root) {
  "use strict";
  const P=typeof module==="object" ? require("./physics.js") : root.DogePhysics;
  const L=typeof module==="object" ? require("./levels.js") : root.DogeLevels;
  const W=390,H=820,DT=1/120,TIME=10,INK=5,DOG=15,BEE=4.5,LEFT=18,RIGHT=372,TOP=157,END=667;
  const STEP=11,NC=Math.floor((RIGHT-LEFT)/STEP),NR=Math.floor((END-TOP)/STEP);
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  function add(run,b) { P.transform(b); run.bodies.push(b); return b; }
  function create(n) {
    const level=L.level(clamp(Math.floor(n)||1,1,L.count));
    const run={ level,phase:"draw",bodies:[],features:[],bees:[],events:[],t:0,spawned:0,next:.28,ink:0,stroke:[],navAt:0 };
    for (const [x,y,w,h] of [[12,412,12,532],[378,412,12,532],[195,150,360,14],[195,671,360,8]]) {
      add(run,P.body(x,y,[P.box(w,h)],{ kind:"boundary" }));
    }
    for (const m of level.items) {
      if (["portalA","portalB","fan"].includes(m.kind)) { run.features.push(m); continue; }
      const body=add(run,P.body(m.x,m.y,[P.box(m.w,m.h)],{ kind:m.kind,angle:m.angle,
        mass:m.kind==="crate"?1.5:m.kind==="bomb"?1.3:m.kind==="seesaw"?6:0,pivot:m.kind==="seesaw",grip:m.kind==="spring"?.2:.92 }));
      body.wide=m.w; body.high=m.h;
    }
    run.dog=add(run,P.body(...level.dog,[P.disc(DOG)],{ kind:"dog",mass:2.2,upright:true,grip:1 }));
    return run;
  }
  function free(run,x,y) {
    return x>=LEFT+INK && x<=RIGHT-INK && y>=TOP+INK && y<=END-INK
      && !run.level.hives.some(([u,v])=>Math.hypot(x-u,y-v)<26+INK)
      && !run.level.hazards.some((h)=>x>h.x-INK && x<h.x+h.w+INK && y>h.y-INK && y<h.y+h.h+INK)
      && !run.features.some((f)=>Math.abs(f.x-x)<f.w/2+INK && Math.abs(f.y-y)<f.h/2+INK)
      && !run.bodies.some((b)=>b.shape.some((s)=>P.nearest(s,x,y,INK+.5)));
  }
  function begin(run,x,y) {
    if (run.phase!=="draw" || run.stroke.length || !free(run,x,y)) return false;
    run.stroke=[[x,y]]; return true;
  }
  function extend(run,x,y) {
    if (run.phase!=="draw" || !run.stroke.length || run.stroke.length>=110 || run.ink>=run.level.ink-.2) return false;
    const a=run.stroke.at(-1),total=dist(a,[x,y]),length=Math.min(total,run.level.ink-run.ink);
    if (length<2) return false;
    const cx=(x-a[0])/total,cy=(y-a[1])/total,steps=Math.ceil(length/2.5);
    let go=0;
    for (let i=1;i<=steps;i++) {
      const d=length*i/steps;
      if (!free(run,a[0]+cx*d,a[1]+cy*d)) break;
      go=d;
    }
    if (go<1.6) return false;
    const pt=[a[0]+cx*go,a[1]+cy*go];
    const prev=run.stroke.at(-2);
    if (prev && dist(prev,a)+go<28 && Math.abs((a[0]-prev[0])*cy-(a[1]-prev[1])*cx)<1.1 && (a[0]-prev[0])*cx+(a[1]-prev[1])*cy>0) run.stroke.pop();
    run.stroke.push(pt); run.ink+=go; return true;
  }
  function cancel(run) { if (run.phase==="draw") { run.stroke=[]; run.ink=0; } }
  function release(run) {
    if (run.phase!=="draw" || run.stroke.length<2 || run.ink<12) { cancel(run); return false; }
    const pts=run.stroke,lengths=pts.slice(1).map((b,i)=>dist(b,pts[i]));
    const sum=lengths.reduce((n,d)=>n+d,0);
    const [x,y]=[0,1].map((axis)=>lengths.reduce((n,d,i)=>n+(pts[i][axis]+pts[i+1][axis])*d/2,0)/sum);
    const local=pts.map(([u,v])=>[u-x,v-y]);
    const parts=local.slice(1).map((b,i)=>P.capsule(local[i],b,INK));
    run.shield=add(run,P.body(x,y,parts,{ kind:"ink",mass:Math.max(.65,run.ink/106),grip:1.14 }));
    run.shield.line=local; run.phase="swarm"; return true;
  }
  function blockers(run) { return run.bodies.filter((b)=>b!==run.dog).flatMap((b)=>b.shape); }
  function cell(x,y) { return clamp(Math.floor((y-TOP)/STEP),0,NR-1)*NC+clamp(Math.floor((x-LEFT)/STEP),0,NC-1); }
  function center(i) { return [LEFT+(i%NC+.5)*STEP,TOP+(Math.floor(i/NC)+.5)*STEP]; }
  function neighbors(i) {
    const result=[];
    if (i%NC>0) result.push(i-1);
    if (i%NC+1<NC) result.push(i+1);
    if (i>=NC) result.push(i-NC);
    if (i+NC<NC*NR) result.push(i+NC);
    return result;
  }
  function navigate(run,solids) {
    const f=new Int16Array(NC*NR).fill(-1);
    for (let i=0;i<f.length;i++) {
      const [x,y]=center(i);
      if (solids.some((s)=>P.nearest(s,x,y,BEE+1))) f[i]=-2;
    }
    const start=cell(run.dog.x,run.dog.y),queue=[start];
    f[start]=0;
    for (let i=0;i<queue.length;i++) {
      for (const dst of neighbors(queue[i])) if (f[dst]===-1) { f[dst]=f[queue[i]]+1; queue.push(dst); }
    }
    run.nav=f;
  }
  function spawn(run) {
    const i=run.spawned++, [x,y]=run.level.hives[i%run.level.hives.length],a=i*2.399;
    run.bees.push({ x:x+Math.cos(a)*13,y:y+Math.sin(a)*11,vx:0,vy:0,phase:a,spd:84+(i*37%26)+run.level.group*4 });
  }
  function steer(run,b,solids) {
    const i=cell(b.x,b.y), rank=run.nav[i];
    let x=run.dog.x,y=run.dog.y;
    if (rank>0 || rank===-2) {
      const choices=neighbors(i).filter((j)=>run.nav[j]>=0 && (rank<0 || run.nav[j]<rank));
      const best=choices.sort((a,c)=>run.nav[a]-run.nav[c]||a-c)[0];
      if (best!==undefined) [x,y]=center(best);
    }
    const dx=x-b.x,dy=y-b.y,n=Math.hypot(dx,dy)||1;
    let vx=dx/n*b.spd,vy=dy/n*b.spd;
    for (const other of run.bees) {
      if (other===b) continue;
      const x=b.x-other.x,y=b.y-other.y,d=Math.hypot(x,y);
      if (d<14 && d>.01) { vx+=x/d*(14-d)*5; vy+=y/d*(14-d)*5; }
    }
    vx+=Math.cos(run.t*8+b.phase)*13; vy+=Math.sin(run.t*8+b.phase)*13;
    if (rank<0) {
      const px=b.x+b.vx*.1,py=b.y+b.vy*.1,obstacle=solids.map((s)=>P.nearest(s,px,py,BEE+3)).find(Boolean);
      if (obstacle) {
        const side=Math.sin(b.phase)>.1?1:-1;
        vx-=obstacle.ny*side*45; vy+=obstacle.nx*side*45;
      }
    }
    b.vx+=clamp(vx-b.vx,-20,20)*.25; b.vy+=clamp(vy-b.vy,-20,20)*.25;
  }
  function beeStep(run,dt) {
    const solids=blockers(run);
    if (run.t>=run.navAt) { navigate(run,solids); run.navAt=run.t+.14; }
    for (const b of run.bees) {
      steer(run,b,solids);
      b.x=clamp(b.x+b.vx*dt,LEFT+BEE,RIGHT-BEE); b.y=clamp(b.y+b.vy*dt,TOP+BEE,END-BEE);
      for (let pass=0;pass<2;pass++) for (const s of solids) {
        const c=P.nearest(s,b.x,b.y,BEE);
        if (!c) continue;
        b.x+=c.nx*(c.depth+.08); b.y+=c.ny*(c.depth+.08);
        const against=b.vx*c.nx+b.vy*c.ny;
        if (against<0) { b.vx-=against*1.13*c.nx; b.vy-=against*1.13*c.ny; }
      }
      if (Math.hypot(run.dog.x-b.x,run.dog.y-b.y)<DOG+BEE-1) return true;
    }
    return false;
  }
  function mechanisms(run,dt) {
    const [a,b]=run.features.filter((m)=>m.kind.startsWith("portal"));
    for (const item of [...run.bodies.filter((p)=>p.inv),...run.bees]) {
      for (const f of run.features) if (f.kind==="fan") {
        const dx=item.x-f.x,dy=f.y-item.y;
        if (dy>0 && dy<149 && Math.abs(dx)<35+dy*.14) { item.vy-=620*(1-dy/170)*dt; item.vx+=dx*.5*dt; }
      }
      if (a && b && (item.portalAt??-1)<run.t) {
        const src=[a,b].find((m)=>Math.hypot(item.x-m.x,item.y-m.y)<14);
        if (src) {
          const exit=src===a?b:a;
          item.x=exit.x+(exit.x<195?21:-21); item.y=exit.y; item.portalAt=run.t+1;
          if (item.parts) P.transform(item);
          run.events.push({ type:"portal",x:item.x,y:item.y });
        }
      }
    }
    for (const b of run.bodies) if (b.kind==="bomb" && b.touch?.has("ink")) b.fuse??=run.t+.44;
    for (const b of run.bodies.filter((q)=>q.fuse<=run.t)) {
      for (const other of run.bodies) {
        const x=other.x-b.x,y=other.y-b.y,d=Math.hypot(x,y);
        if (other.inv && d<114 && d>1) {
          other.vx+=x/d*(114-d)*5;
          other.vy+=(y/d*(114-d)-27)*5;
          other.w+=(other.ii?Math.sign(x)*2:0);
        }
      }
      run.events.push({ type:"pop",x:b.x,y:b.y });
      run.bodies=run.bodies.filter((q)=>q!==b);
    }
  }
  function hazard(run) {
    const { x,y }=run.dog;
    return run.level.hazards.find((h)=>{
      const a=clamp(x,h.x,h.x+h.w),b=clamp(y,h.y,h.y+h.h);
      return Math.hypot(x-a,y-b)<DOG-1;
    })?.kind;
  }
  function step(run,dt=DT) {
    if (run.phase!=="swarm") return;
    run.t+=dt;
    if (run.spawned<12+run.level.group*2 && run.t>=run.next) { spawn(run); run.next+=.105; }
    mechanisms(run,dt);
    P.step(run.bodies,dt);
    const fail=hazard(run)||(beeStep(run,dt)?"bee":null);
    if (fail) { run.phase="lost"; run.cause=fail; }
    else if (run.t>=TIME-1e-7) { run.t=TIME; run.phase="won"; }
  }
  const inkPercent=(run)=>Math.round(run.ink/run.level.ink*100);
  function stars(run) {
    const percent=inkPercent(run);
    return run.phase!=="won"?0:percent<=83?3:percent<=94?2:1;
  }
  const api={ W,H,DT,TIME,INK,DOG,BEE,LEFT,RIGHT,TOP,END,LEVELS:L.count,create,begin,extend,cancel,release,step,stars,inkPercent };
  if (typeof module==="object" && module.exports) module.exports=api;
  else root.SaveDoge=api;
})(globalThis);
