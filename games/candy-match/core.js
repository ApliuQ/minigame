(function (root) {
  "use strict";
  const COL=8,ROW=9,N=COL*ROW,COUNT=40;
  const NAMES=["草莓挞","薄荷糖","柠檬曲奇","葡萄果酱","蓝莓圆糖","橘子软糖"];
  const ZONES=["糖霜庭院","薄荷花园","曲奇山谷","可可城堡","星光樱桃园"];
  const BOARDS={ 8:801,16:1604,20:2001,22:2201,24:2401,32:3201,40:4001 };
  const row=(p)=>Math.floor(p/COL),col=(p)=>p%COL,adj=(a,b)=>Math.abs(row(a)-row(b))+Math.abs(col(a)-col(b))===1;
  const good=(i)=>Number.isInteger(i)&&i>=0&&i<N;
  const candy=(c,s="")=>({ c,s });
  const cut=(n,max)=>Math.max(0,Math.min(max-1,n));
  function rng(r) {
    r.seed=(Math.imul(r.seed,1664525)+1013904223)>>>0;
    return r.seed/4294967296;
  }
  function neighbors(p) {
    return [p-COL,p-1,p+1,p+COL].filter((i)=>good(i)&&adj(p,i));
  }
  function level(n) {
    n=Math.max(1,Math.min(COUNT,Math.floor(n)||1));
    const z=Math.floor((n-1)/8),k=(n-1)%8;
    const type=["score","collect","jelly","ice","choc","cherry","jelly","cherry"][k];
    const color=(z+k)%6,shift=z%3;
    const ground=Array.from({ length:N },()=>({ jelly:0,ice:0,choc:0 }));
    const cherries=[];
    if (type==="jelly") {
      for (let y=3+shift;y<=5+shift;y++) for (let x=1+(z%2);x<=5+(z%2);x++) {
        if ((x+y+k+z)%3!==0) ground[y*COL+x].jelly=k===6||z>2&&x%2?2:1;
      }
      if (z===4) for (const i of [51,52]) ground[i].jelly=2;
    }
    if (type==="ice"||type==="choc") {
      const p=type==="ice"?[27,28,35,36,41+shift,44+shift]:[33+shift,34+shift,41+shift,48+shift,50+shift];
      for (const a of p) ground[a][type]=type==="ice"&&z>=2&&a%2?2:1;
      if (z===4 && type==="choc") ground[59].choc=1;
    }
    if (type==="cherry") {
      cherries.push((k===7?1:3)*COL+1+z%3);
      if (k===7||z>=3) cherries.push(4*COL+5+z%2);
      if (z>1) { ground[46].ice=1; ground[53].ice=1; }
      if (z===4) for (const i of [54,56]) ground[i].ice=2;
    }
    const tally=ground.reduce((s,g)=>s+(g[type]||0),0);
    const goal=type==="score"?n===1?1450:1750+z*650:type==="collect"?14+z*4:type==="cherry"?cherries.length:tally;
    const moves=n===1?12:type==="cherry"?30+z:type==="jelly"?29+z:type==="choc"?27+z:22+z;
    return { n,z,k,type,color,ground,cherries,goal,moves,colors:n<3?5:6 };
  }
  function matches(r) {
    const b=r.board,groups=[];
    const color=(i)=>r.ground[i].choc||!b[i]||b[i].c<0?-1:b[i].c;
    function scan(i,step,count,h) {
      let run=[],last=-1;
      for (let j=0;j<=count;j++) {
        const p=i+j*step,c=j===count?-1:color(p);
        if (c!==last || c<0) {
          if (run.length>=3) groups.push({ ids:run,h });
          run=[];
        }
        if (c>=0) run.push(p);
        last=c;
      }
    }
    for (let y=0;y<ROW;y++) scan(y*COL,1,COL,true);
    for (let x=0;x<COL;x++) scan(x,COL,ROW,false);
    return groups;
  }
  const open=(r,i)=>good(i)&&r.board[i]&&!r.ground[i].ice&&!r.ground[i].choc;
  const rainbow=(p)=>p?.s==="rainbow";
  const cherry=(p)=>p?.s==="cherry";
  const combo=(a,b)=>a&&b&&!cherry(a)&&!cherry(b)&&(rainbow(a)||rainbow(b)||a.s&&b.s);
  function swap(r,a,b) { const x=r.board[a]; r.board[a]=r.board[b]; r.board[b]=x; }
  function valid(r,a,b) {
    if (!open(r,a)||!open(r,b)||!adj(a,b)) return false;
    if (combo(r.board[a],r.board[b])) return true;
    swap(r,a,b);
    const yes=matches(r).some((g)=>g.ids.includes(a)||g.ids.includes(b));
    swap(r,a,b); return yes;
  }
  function possible(r) {
    const out=[];
    for (let a=0;a<N;a++) for (const b of [a+1,a+COL]) if (valid(r,a,b)) out.push([a,b]);
    return out;
  }
  function randomCandy(r) { return candy(Math.floor(rng(r)*r.level.colors)); }
  function refillBoard(r) {
    for (let i=0;i<N;i++) {
      if (r.ground[i].choc) { r.board[i]=null; continue; }
      if (cherry(r.board[i])||r.ground[i].ice&&r.board[i]) continue;
      let t;
      do { t=randomCandy(r); } while (
        col(i)>1&&r.board[i-1]?.c===t.c&&r.board[i-2]?.c===t.c ||
        row(i)>1&&r.board[i-COL]?.c===t.c&&r.board[i-COL*2]?.c===t.c);
      r.board[i]=t;
    }
  }
  function create(n,seed) {
    const l=level(n),r={ level:l,seed:seed??BOARDS[l.n]??(0xc4a091+l.n*2713),board:Array(N).fill(null),ground:l.ground.map((g)=>({ ...g })),
      moves:l.moves,phase:"play",score:0,collect:Array(6).fill(0),delivered:0,depth:0,movesUsed:0,bonus:0,
      tools:{ hammer:1,glove:1,ad:1 },frames:[],hint:null };
    for (const p of l.cherries) r.board[p]=candy(-1,"cherry");
    refillBoard(r); clean(r); checkBoard(r,false);
    return r;
  }
  function clean(r) {
    for (let i=0;i<96;i++) {
      const groups=matches(r);
      if (!groups.length) return;
      for (const g of groups) {
        const p=g.ids.find((j)=>!r.ground[j].ice)??g.ids[1];
        r.board[p]=randomCandy(r);
      }
    }
  }
  function snapshot(r,kind,extra={}) {
    if (r.animate) r.frames.push({ kind,board:r.board.slice(),ground:r.ground.map((g)=>({ ...g })),
      score:r.score,moves:r.moves,progress:progress(r),...extra });
  }
  function checkBoard(r,animate=true) {
    r.hint=possible(r)[0]??null;
    if (r.hint) return;
    for (let t=0;t<90&&!r.hint;t++) {
      const ids=r.board.flatMap((p,i)=>open(r,i)&&p.c>=0?[i]:[]);
      for (let j=ids.length-1;j>0;j--) swap(r,ids[j],ids[Math.floor(rng(r)*(j+1))]);
      if (!matches(r).length) r.hint=possible(r)[0]??null;
    }
    if (!r.hint) {
      for (let i=0;i<90&&!r.hint;i++) { refillBoard(r); clean(r); r.hint=possible(r)[0]??null; }
    }
    if (animate) snapshot(r,"shuffle");
  }
  function gather(r,groups,preferred) {
    const parts=[];
    for (const g of groups) {
      const found=parts.filter((p)=>g.ids.some((i)=>p.cells.has(i)));
      const first=found[0]??{ cells:new Set(),runs:[] };
      if (!found.length) parts.push(first);
      first.runs.push(g); g.ids.forEach((i)=>first.cells.add(i));
      for (const p of found.slice(1)) {
        p.cells.forEach((i)=>first.cells.add(i)); first.runs.push(...p.runs);
        parts.splice(parts.indexOf(p),1);
      }
    }
    const make=new Map();
    for (const p of parts) {
      const long=p.runs.find((g)=>g.ids.length>=5),cross=[...p.cells].find((i)=>p.runs.filter((g)=>g.ids.includes(i)).length>1);
      const line=p.runs.find((g)=>g.ids.length===4);
      const s=long?"rainbow":cross!==undefined?"pack":line?(line.h?"h":"v"):"";
      if (!s) continue;
      const ideal=long?.ids??(cross!==undefined?[cross,...p.cells]:line.ids);
      const i=[...preferred.filter((j)=>ideal.includes(j)),...ideal.slice(1,-1),...ideal].find((j)=>!r.ground[j].ice&&!r.board[j].s);
      if (i!==undefined) make.set(i,candy(s==="rainbow"?-1:r.board[i].c,s));
    }
    return { hit:new Set(parts.flatMap((p)=>[...p.cells])),make };
  }
  function area(ids,p,radius) {
    for (let y=Math.max(0,row(p)-radius);y<=Math.min(ROW-1,row(p)+radius);y++) {
      for (let x=Math.max(0,col(p)-radius);x<=Math.min(COL-1,col(p)+radius);x++) ids.add(y*COL+x);
    }
  }
  function beam(ids,p,h) {
    if (h) for (let x=0;x<COL;x++) ids.add(row(p)*COL+x);
    else for (let y=0;y<ROW;y++) ids.add(y*COL+col(p));
  }
  function colorHit(r,ids,c) { for (let i=0;i<N;i++) if (r.board[i]?.c===c) ids.add(i); }
  function combined(r,a,b) {
    const before=[r.board[a],r.board[b]],ids=new Set([a,b]),used=new Set([a,b]);
    const [x,y]=before,sparks=[];
    if (rainbow(x)&&rainbow(y)) {
      for (let i=0;i<N;i++) ids.add(i);
      sparks.push({ p:b,s:"rainbow" });
    }
    else if (rainbow(x)||rainbow(y)) {
      const other=rainbow(x)?y:x,c=other.c;
      colorHit(r,ids,c);
      sparks.push({ p:b,s:"rainbow" });
      if (other.s) {
        for (const i of ids) if (!used.has(i)) r.board[i]=candy(c,other.s==="pack"?"pack":(row(i)+col(i))%2?"v":"h");
        snapshot(r,"transform",{ hit:[...ids] });
      }
    } else if (x.s==="pack"&&y.s==="pack") {
      area(ids,b,3); sparks.push({ p:b,s:"large" });
    }
    else if (x.s==="pack"||y.s==="pack") {
      for (let d=-1;d<=1;d++) {
        const h=cut(row(b)+d,ROW)*COL+col(b),v=row(b)*COL+cut(col(b)+d,COL);
        beam(ids,h,true); beam(ids,v,false); sparks.push({ p:h,s:"h" },{ p:v,s:"v" });
      }
    } else { beam(ids,b,true); beam(ids,b,false); sparks.push({ p:b,s:"h" },{ p:b,s:"v" }); }
    return { hit:ids,used,sparks };
  }
  function explode(r,hit,make=new Map(),used=new Set(),comboDepth=1,sparks=[]) {
    for (const i of hit) {
      const t=r.board[i];
      if (!t?.s||used.has(i)||make.has(i)||cherry(t)||r.ground[i].ice) continue;
      used.add(i); sparks.push({ p:i,s:t.s });
      if (t.s==="h"||t.s==="v") beam(hit,i,t.s==="h");
      else if (t.s==="pack") area(hit,i,1);
      else {
        const counts=Array(6).fill(0);
        for (const p of r.board) if (p?.c>=0) counts[p.c]++;
        colorHit(r,hit,counts.indexOf(Math.max(...counts)));
      }
    }
    snapshot(r,"burst",{ hit:[...hit],sparks,comboDepth });
    const exposed=new Set();
    for (const i of hit) {
      const g=r.ground[i],t=r.board[i];
      if (!g.choc&&t&&!cherry(t)) for (const j of neighbors(i)) if (r.ground[j].choc) exposed.add(j);
      if (g.choc) { exposed.add(i); continue; }
      if (g.jelly) { g.jelly--; r.score+=35; }
      if (g.ice) { g.ice--; r.score+=55; continue; }
      if (t&&!cherry(t)) {
        if (t.c>=0) r.collect[t.c]++;
        r.score+=55*comboDepth;
        r.board[i]=make.get(i)??null;
      }
    }
    for (const i of exposed) {
      r.ground[i].choc=0; r.score+=75; r.clearedChocolate=true;
    }
  }
  function drop(r) {
    const source=Array(N).fill(null),spawn=Array(N).fill(null);
    for (let x=0;x<COL;x++) {
      let target=ROW-1,top=0;
      for (let y=ROW-1;y>=-1;y--) {
        const i=y*COL+x;
        if (y<0||r.ground[i].choc||r.ground[i].ice) {
          top=y+1;
          for (let t=target;t>=top;t--) {
            const p=t*COL+x; r.board[p]=randomCandy(r); source[p]=top-1-(target-t); spawn[p]=top;
          }
          target=y-1; continue;
        }
        if (r.board[i]) {
          const p=target*COL+x;
          r.board[p]=r.board[i]; if (p!==i) r.board[i]=null;
          source[p]=y; target--;
        }
      }
    }
    snapshot(r,"fall",{ source,spawn });
    let c=0;
    for (let i=N-COL;i<N;i++) if (cherry(r.board[i])) { r.board[i]=null; c++; r.delivered++; r.score+=220; }
    if (c) { snapshot(r,"delivery"); drop(r); }
  }
  function progress(r) {
    const { type,color,goal }=r.level;
    if (type==="score") return r.score;
    if (type==="collect") return r.collect[color];
    if (type==="cherry") return r.delivered;
    return goal-r.ground.reduce((n,g)=>n+g[type],0);
  }
  function spread(r) {
    if (r.clearedChocolate||!r.ground.some((g)=>g.choc)) return;
    const near=new Set();
    for (let i=0;i<N;i++) if (r.ground[i].choc) {
      for (const j of neighbors(i)) if (open(r,j)&&r.board[j].c>=0&&!r.board[j].s) near.add(j);
    }
    if (!near.size) return;
    const p=[...near][Math.floor(rng(r)*near.size)]; r.ground[p].choc=1; r.board[p]=null;
    snapshot(r,"spread",{ hit:[p] });
  }
  function cascade(r,preferred=[],starting=1) {
    for (let i=starting;i<50;i++) {
      const list=matches(r);
      if (!list.length) break;
      const { hit,make }=gather(r,list,preferred);
      r.depth=Math.max(r.depth,i); explode(r,hit,make,new Set(),i); drop(r);
      preferred=[];
    }
  }
  function finish(r) {
    if (progress(r)>=r.level.goal) {
      r.bonus=r.moves; r.moves=0; snapshot(r,"party",{ bonus:r.bonus });
      const effects=r.board.flatMap((p,i)=>open(r,i)&&p.c>=0?[i]:[]);
      const hit=new Set();
      for (let i=0;i<Math.min(r.bonus,effects.length);i++) {
        const j=effects.splice(Math.floor(rng(r)*effects.length),1)[0];
        r.board[j]=candy(r.board[j].c,i%3===2?"pack":i%2?"h":"v"); hit.add(j);
      }
      r.score+=r.bonus*180;
      if (hit.size) { snapshot(r,"transform",{ hit:[...hit] }); explode(r,hit); drop(r); cascade(r); }
      r.phase="won"; return;
    }
    if (r.moves<=0) { r.phase="out"; return; }
    checkBoard(r);
  }
  function prepare(r,animate) { r.frames=[]; r.animate=animate; r.depth=0; r.clearedChocolate=false; }
  function play(r,a,b,glove=false,animate=true) {
    if (r.phase!=="play"||!open(r,a)||!open(r,b)||!adj(a,b)||glove&&!r.tools.glove) return false;
    prepare(r,animate);
    const effect=combo(r.board[a],r.board[b]);
    const yes=glove||effect||valid(r,a,b);
    snapshot(r,"swap",{ a,b }); swap(r,a,b);
    if (!yes) { snapshot(r,"swap",{ a,b }); swap(r,a,b); return false; }
    if (glove) r.tools.glove--;
    else { r.moves--; r.movesUsed++; }
    if (effect) {
      const { hit,used,sparks }=combined(r,a,b);
      explode(r,hit,new Map(),used,1,sparks); drop(r); cascade(r,[],2);
    } else { cascade(r,[b,a]); }
    if (!glove) spread(r);
    finish(r); return true;
  }
  function hammer(r,i,animate=true) {
    if (r.phase!=="play"||!good(i)||cherry(r.board[i])||!r.tools.hammer) return false;
    prepare(r,animate); r.tools.hammer--;
    explode(r,new Set([i])); drop(r); cascade(r); finish(r); return true;
  }
  function more(r) {
    if (!["out","play"].includes(r.phase)||!r.tools.ad) return false;
    r.tools.ad--; r.moves+=5; r.phase="play"; r.frames=[]; checkBoard(r,false); return true;
  }
  const stars=(r)=>r.phase==="won"?r.bonus>=Math.ceil(r.level.moves*.4)?3:r.bonus>=Math.ceil(r.level.moves*.16)?2:1:0;
  const api={ COL,ROW,N,COUNT,NAMES,ZONES,row,col,adj,level,create,matches,possible,progress,play,hammer,more,stars };
  if (typeof module==="object"&&module.exports) module.exports=api;
  else root.CandyMatch=api;
})(globalThis);
