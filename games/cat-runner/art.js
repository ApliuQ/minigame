(function () {
  "use strict";
  const S=globalThis.CatRunner,{W,H,ROOF,SKY}=S;
  const cream="#fff0c7",ink="#272b48",mint="#9bfcd4",gold="#ffda82",rose="#ff9caf";
  const colors={magnet:"#ff8ead",double:"#ffd481",jet:"#a3e9ff",board:"#9bfcd4"};
  function box(c,x,y,w,h,r,fill,edge) {
    c.beginPath(); c.roundRect(x,y,w,h,r); c.fillStyle=fill; c.fill();
    if(edge) { c.strokeStyle=edge;c.lineWidth=1;c.stroke(); }
  }
  function poly(c,points,fill) {
    c.beginPath();
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y)); c.closePath(); c.fillStyle=fill; c.fill();
  }
  function line(c,points,color,width=1) {
    c.beginPath();
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    c.strokeStyle=color; c.lineWidth=width; c.lineCap="round"; c.lineJoin="round"; c.stroke();
  }
  function oval(c,x,y,rx,ry,fill) {
    c.beginPath(); c.ellipse(x,y,rx,ry,0,0,2*Math.PI); c.fillStyle=fill; c.fill();
  }
  function label(c,word,x,y,size,color,weight=800) {
    c.textAlign="center"; c.textBaseline="middle"; c.font=`${weight} ${size}px system-ui, "Microsoft YaHei", sans-serif`;
    c.fillStyle=color; c.fillText(word,x,y);
  }
  function bitmap(w,h,draw) {
    const tile=document.createElement("canvas"); tile.width=w*2; tile.height=h*2;
    const c=tile.getContext("2d"); c.scale(2,2); draw(c);
    return tile;
  }
  const backdrop=bitmap(W,H,(c)=>{
    const sky=c.createLinearGradient(0,0,0,292);
    sky.addColorStop(0,"#342852"); sky.addColorStop(.58,"#b36982"); sky.addColorStop(.87,"#f2a485"); sky.addColorStop(1,"#f8b98d");
    c.fillStyle=sky;c.fillRect(0,0,W,H);
    oval(c,195,169,54,54,"#fbc78b"); oval(c,195,166,49,49,"#ffda9a");
    for(let i=0;i<5;i++) {
      const y=173+i*7; line(c,[[140,y],[251,y]],"#edaa85",1+i*.75);
    }
    for(const [depth,fill] of [[0,"#af7082"],[1,"#805b77"],[2,"#594664"]]) {
      for(let i=0;i<18;i++) {
        const x=i*25-15+depth*11,h=12+(S.hash(`${i}:${depth}`)%53);
        const base=236+depth*8;
        box(c,x,base-h,20+depth*3,h,1,fill);
        if((i+depth)%3===0) line(c,[[x+10,base-h],[x+10,base-h-10]],fill,1);
        if(depth===2) for(let j=0;j<4;j++) {
          const wy=base-7-j*9;
          if(wy>base-h+5) box(c,x+5+3*(j%2),wy,4,3,1,"#dda17f");
        }
      }
    }
    const ground=c.createLinearGradient(0,224,0,H);
    ground.addColorStop(0,"#ac8085"); ground.addColorStop(.23,"#564a68"); ground.addColorStop(1,"#2b2d48");
    c.fillStyle=ground;c.fillRect(0,259,W,H-259);
  });
  const coin=bitmap(38,38,(c)=>{
    oval(c,19,19,17.5,17.5,"#ffd48631"); oval(c,19,19,12.7,12.7,"#a96251");
    oval(c,18.5,17.5,11.4,11.2,"#ffce67"); oval(c,18.5,17.5,8.2,8,"#ffea91");
    poly(c,[[19,9],[21,15],[27,17],[21,19],[19,25],[17,19],[11,17],[17,15]],"#c98350");
    oval(c,29,7,2.2,2.2,"#fff1bc");
  });
  const powers=Object.fromEntries(Object.entries(colors).map(([id,color])=>[id,bitmap(54,54,(c)=>{
    oval(c,27,27,25,25,`${color}38`); box(c,9,9,36,36,11,"#353650",color);
    box(c,12,11,30,28,8,color); label(c,{magnet:"U",double:"×2",jet:"↑",board:"▰"}[id],27,26,22,ink,950);
  })]));
  const letters=[...S.WORD].map((word)=>bitmap(54,54,(c)=>{
    oval(c,27,27,25,25,"#bbc7ff3c"); box(c,9,9,36,36,10,"#41426a","#d5caff");
    box(c,13,12,28,28,8,"#e2caff"); label(c,word,27,27,21,"#493c6b",950);
  }));
  const cats=S.avatars.map((avatar)=>["run0","run1","run2","run3","jump","roll"].map((pose,i)=>bitmap(112,128,(c)=>{
    const {fur,stripe,scarf}=avatar,roll=pose==="roll",air=pose==="jump";
    const sway=air?-4:roll?3:[0,-3,0,-2][i];
    c.translate(56,108); c.translate(0,sway);
    c.rotate(roll?-.13:air?-.1:0);
    const y=roll?-24:-50,tail=roll?-1:-11;
    line(c,[[ -13,y+13],[-29,y+5],[-39,y+tail],[-34,y-20]],stripe,13);
    line(c,[[ -31,y+2],[-39,y+tail],[-34,y-20]],fur,8);
    const beat=air?17:roll?0:[5,-3,-8,4][i];
    oval(c,-12+beat*.35,roll?-6:-10+beat*.52,9,13,stripe);
    oval(c,14-beat*.32,roll?-6:-12-beat*.52,9,13,stripe);
    oval(c,-13+beat*.35,roll?-5:-8+beat*.52,8,8,fur);
    oval(c,14-beat*.32,roll?-5:-10-beat*.52,8,8,fur);
    oval(c,0,y+19,26,roll?17:24,stripe); oval(c,0,y+16,24,roll?16:21,fur);
    oval(c,1,y+23,12,roll?10:13,"#ffe6bd");
    line(c,[[14,y+7],[27,y+(air?-5:13)]],stripe,11);
    line(c,[[14,y+6],[27,y+(air?-6:12)]],fur,7);
    poly(c,[[-21,y+3],[-36,y-5],[-24,y+11],[-38,y+17],[-15,y+15]],scarf);
    oval(c,0,y+6,23,7,scarf);
    poly(c,[[-25,y-14],[-24,y-43],[-6,y-29],[-6,y-15]],stripe);
    poly(c,[[7,y-15],[9,y-29],[28,y-43],[25,y-12]],stripe);
    poly(c,[[-21,y-18],[-21,y-39],[-8,y-28]],fur);
    poly(c,[[12,y-26],[25,y-38],[23,y-18]],fur);
    poly(c,[[-18,y-22],[-18,y-33],[-10,y-27]],"#ef9c98");
    poly(c,[[15,y-26],[23,y-33],[21,y-23]],"#ef9c98");
    oval(c,0,y-16,27,20,stripe); oval(c,0,y-18,25,18,fur);
    oval(c,4,y-11,16,9,"#ffe4b5");
    line(c,[[-1,y-34],[0,y-26]],stripe,3);
    line(c,[[-9,y-32],[-7,y-27]],stripe,2);
    oval(c,-8,y-18,roll?4:2.8,roll?1.5:4,ink); oval(c,14,y-18,roll?4:2.8,roll?1.5:4,ink);
    oval(c,4,y-12,3,2.3,stripe); oval(c,-15,y-12,3,1.8,"#f38f8e");
    oval(c,21,y-12,3,1.8,"#f38f8e");
  })));
  const pursuer=bitmap(113,126,(c)=>{
    c.translate(56,106);
    oval(c,-17,-8,10,12,"#9c655b"); oval(c,17,-8,10,12,"#9c655b");
    oval(c,0,-26,29,23,"#5d7590");
    box(c,-16,-32,32,13,5,"#455878");
    box(c,-6,-31,13,8,3,"#ffdd8b");
    oval(c,-26,-66,10,21,"#926158"); oval(c,26,-66,10,21,"#926158");
    oval(c,0,-64,26,25,"#daa17e"); oval(c,3,-53,20,14,"#f2d1aa");
    oval(c,4,-60,8,5,ink); oval(c,-10,-69,3,4,ink); oval(c,13,-69,3,4,ink);
    box(c,-22,-91,45,14,4,"#455878"); box(c,-26,-82,51,7,3,"#748aa0");
    oval(c,1,-87,5,4,gold);
  });
  function sprite(c,tile,x,y,w,h) { c.drawImage(tile,x-w/2,y-h/2,w,h); }
  function board(c,x,y,s,skin) {
    c.save(); c.translate(x,y); c.scale(s,s); c.rotate(-.084);
    box(c,-39,-5,77,13,7,skin.edge); box(c,-38,-7,76,10,5,skin.color);
    for(const cx of [-23,-16,21]) oval(c,cx,-2,2.7,1.8,cream);
    poly(c,[[-4,-6],[8,-6],[2,-2],[9,-2],[-4,4],[0,-1],[-8,-1]],skin.edge);
    c.restore();
  }
  function hero(c,avatar,pose,x,y,s=1) {
    const h=128*s,w=112*s;
    sprite(c,cats[avatar][pose],x,y-44*s,w,h);
  }
  function projection(z,lane=0,height=0,bias=0) {
    const p=12/(12+Math.max(-2.48,z));
    return {x:195+(lane*96-bias)*p,y:232+(458-height*81)*p,p};
  }
  function flat(c,a,b,color,width) { line(c,[[a.x,a.y],[b.x,b.y]],color,width); }
  function fog(c,tile,d,x,y,w,h) {
    c.globalAlpha=Math.max(.22,1-Math.max(0,d-19)/150);
    sprite(c,tile,x,y,w,h);c.globalAlpha=1;
  }
  function track(c,z,bias) {
    const P=(d,l=0,h=0)=>projection(d,l,h,bias);
    const ground=c.createLinearGradient(0,238,0,H);
    ground.addColorStop(0,"#dbab99"); ground.addColorStop(.31,"#776078"); ground.addColorStop(1,"#393a56");
    poly(c,[[-11,820],[P(130,-1.65).x,P(130).y],[P(130,1.65).x,P(130).y],[401,820]],ground);
    for(const edge of [-1.62,1.62]) {
      flat(c,P(-2.48,edge),P(130,edge),"#c29d9b",3);
      flat(c,P(-2.48,edge*1.055),P(130,edge*1.055),"#312d4d",4);
    }
    for(let lane=-1;lane<=1;lane++) {
      for(const offset of [-.28,.28]) {
        flat(c,P(-2.48,lane+offset),P(150,lane+offset),"#312e49",3);
        flat(c,P(-2.48,lane+offset+.03),P(150,lane+offset+.03),"#9d8497",1);
      }
    }
    for(const [min,max,width] of [[22,72,.75],[7,22,1.8],[-2.4,7,3.4]]) {
      c.beginPath();
      for(let d=70-z%3.35;d>=min;d-=3.35) {
        if(d>=max) continue;
        const q=P(d),gap=96*q.p;
        for(let l=-1;l<=1;l++) {
          c.moveTo(q.x+(l-.33)*gap,q.y); c.lineTo(q.x+(l+.33)*gap,q.y);
        }
      }
      c.strokeStyle="#39334e";c.lineWidth=width;c.stroke();
    }
    for(let d=105-z%11;d> -1;d-=11) {
      for(const l of [-2,2]) {
        const b=P(d,l),a=P(d,l,1.65),distant=P(d+11,l,1.6);
        flat(c,a,b,"#5d4b6d",Math.max(.75,b.p*7)); flat(c,a,distant,"#a1768b",Math.max(.5,b.p*2));
        oval(c,a.x,a.y,Math.max(.7,5*b.p),Math.max(.45,4*b.p),gold);
      }
    }
  }
  function obstacle(c,e,d,bias) {
    const P=(z,side,h=0)=>projection(z,e.lane+side,h,bias);
    const near=Math.max(-2.46,d),far=d+e.length;
    if(far< -2.46) return;
    const alpha=Math.max(.30,1-Math.max(0,d-14)/151);
    c.globalAlpha=alpha;
    if(e.kind==="train") {
      const h=ROOF,faceL=P(near,-.42),faceR=P(near,.42),topL=P(near,-.42,h-.12),topR=P(near,.42,h-.12);
      const side=topL.x+topR.x>390?-.42:.42;
      const panel=(a,b,l,h1,h2,color)=>poly(c,[
        P(a,l,h1),P(b,l,h1),P(b,l,h2),P(a,l,h2)
      ].map(({x,y})=>[x,y]),color);
      const roof=(l,r,h1,h2,color)=>poly(c,[
        P(near,l,h1),P(far,l,h1),P(far,r,h2),P(near,r,h2)
      ].map(({x,y})=>[x,y]),color);
      panel(near,far,side,0,h-.12,side<0?"#3c7991":"#255570");
      panel(near,far,side,.14,.22,"#6db6ba");
      for(let z=d+.95;z+.2<far-.4;z+=2.05) {
        const a=Math.max(near,z),b=Math.min(z+1.35,far-.45);
        if(b<=a) continue;
        panel(a,b,side,.43,.76,"#203952");
        panel(a,b,side,.69,.74,"#7db2c3");
      }
      roof(-.42,-.30,h-.12,h,"#a9e3d4");
      roof(-.30,.30,h,h,"#77c7c4");
      roof(.30,.42,h,h-.12,"#4f94a4");
      flat(c,P(near,-.24,h+.012),P(far,-.24,h+.012),"#ceeccc",Math.max(.58,1.7*faceL.p));
      for(let z=d+2;z<far-1;z+=3.2) {
        if(z<near) continue;
        flat(c,P(z,-.27,h+.018),P(z,.27,h+.018),"#64aaad",1.6*P(z,0).p);
      }
      box(c,faceL.x,topL.y,faceR.x-faceL.x,faceL.y-topL.y,Math.max(.55,3.2*faceL.p),"#427c94","#8abec3");
      const p=faceL.p;
      const cab=P(near,0,.65);
      box(c,cab.x-28*p,cab.y-12*p,56*p,26*p,4*p,"#243c58");
      flat(c,P(near,0,.79),P(near,0,.5),"#6398af",1.6*p);
      flat(c,P(near,-.25,.74),P(near,-.045,.74),"#88bbca",1.8*p);
      flat(c,P(near,-.39,.27),P(near,.39,.27),"#e1b375",3.5*p);
      for(const side of [-.29,.29]) { const q=P(near,side,.16); oval(c,q.x,q.y,3.3*p,3*p,"#fff0ae"); }
      if(d<30&&d>=-.1) label(c,"↑",P(near,0,.40).x,P(near,0,.40).y,Math.max(7,14*p),cream,950);
    } else {
      const hurdle=e.kind==="hurdle",height=hurdle?.62:1.36,bar=hurdle?"#ffc66f":"#ff9bb0";
      const a=P(near,-.41,height),b=P(near,.41,height),p=a.p;
      for(const l of [-.41,.41]) {
        flat(c,P(near,l),P(near,l,height+.05),"#3c3450",Math.max(.7,9*p));
        flat(c,P(near,l),P(near,l,height+.05),hurdle?"#cb8c6f":"#b55f89",Math.max(.55,4*p));
      }
      box(c,a.x-4*p,a.y-5*p,b.x-a.x+8*p,(hurdle?27:16)*p,3*p,bar,"#473a59");
      for(let j=0;j<3;j++) {
        const x=a.x+(12+j*24)*p;
        line(c,[[x,a.y+3*p],[x-4*p,a.y+(hurdle?15:6)*p]],"#71516c",Math.max(.6,2*p));
      }
      if(d<32&&d>=-.2) label(c,hurdle?"↑":"↓",(a.x+b.x)/2,a.y-(hurdle?14:15)*p,Math.max(8,19*p),cream,950);
    }
    c.globalAlpha=1;
  }
  const order=(a,b)=>b.z-a.z;
  function scene(c,run,p,renderList,reduced) {
    c.drawImage(backdrop,0,0,W,H);
    const bias=run.x*10;
    track(c,run.z,bias);
    renderList.length=0;
    for(const e of run.entities) {
      if(e.z+e.length<run.z-2.5||e.z>run.z+136) continue;
      renderList.push(e);
    }
    renderList.sort(order);
    for(const e of renderList) {
      const d=e.z-run.z;
      if(e.kind==="train"||e.kind==="rail"||e.kind==="hurdle") obstacle(c,e,d,bias);
      else if(d>=-1.7) {
        const q=projection(d,e.lane,e.height,bias);
        const tile=e.kind==="coin"?coin:e.kind==="letter"?letters[e.value]:powers[e.kind];
        const size=(e.kind==="coin"?36:55)*q.p;
        const spin=reduced||e.kind!=="coin"?1:.60+.40*Math.abs(Math.cos(run.time*6+e.z*.28));
        fog(c,tile,d,q.x,q.y,size*spin,size);
      }
    }
    const plane=projection(0,run.x,run.grounded&&run.y>=ROOF-.05?ROOF:0,bias);
    const actor=projection(0,run.x,run.y,bias);
    if(run.flight>0) {
      c.globalAlpha=.5+.2*Math.sin(run.time*8);
      poly(c,[[actor.x-13,actor.y-4],[actor.x+13,actor.y-4],[actor.x+20,actor.y+46],[actor.x,actor.y+78],[actor.x-20,actor.y+46]],"#9de2ff");
      c.globalAlpha=1;
      line(c,[[actor.x-21,actor.y+16],[actor.x-18,actor.y+49]],cream,4);
      line(c,[[actor.x+24,actor.y+10],[actor.x+21,actor.y+46]],mint,4);
    }
    if(run.warning&&!run.flight) {
      const q=projection(-.95,run.x*.66+(run.x<-.45?.36:-.36),0,bias);
      oval(c,q.x,q.y+1,33,8,"#242540ba"); sprite(c,pursuer,q.x,q.y-32,70,77);
    }
    oval(c,plane.x,plane.y,Math.max(12,33-run.y*5),6,"#26243d88");
    if(run.board>0&&!run.flight) board(c,actor.x,actor.y+5,1.04,S.boards[p.board]);
    if(run.magnet>0&&!run.flight) {
      c.beginPath();c.arc(actor.x,actor.y-43,44,Math.PI*.16,Math.PI*1.96);
      c.strokeStyle="#ff9dbf85";c.lineWidth=2.5;c.stroke();
    }
    if(run.grace<=0||reduced||Math.floor(run.grace*14)%2===0) {
      const pose=run.roll>0?5:!run.grounded?4:Math.floor(run.time*(7+run.speed*.2))%4;
      hero(c,p.avatar,pose,actor.x,actor.y,reduced?.85:.93);
    }
  }
  globalThis.CatRunnerArt={box,line,poly,oval,label,hero,board,scene,backdrop,colors,cream,ink,mint,gold,rose,SKY};
})();
