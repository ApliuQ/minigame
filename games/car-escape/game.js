PocketArcade.ready.then(function () {
  "use strict";
  const S=globalThis.CarEscape,A=globalThis.CarEscapeArt,{levels,districts}=S;
  const W=390,H=820,G=52,X=65,Y=275,Q=5*G;
  const cv=document.querySelector("canvas"),c=cv.getContext("2d",{alpha:false}),notice=document.querySelector("#announcement");
  PocketArcade.guardRestarts(cv);
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const ink="#122f39",cream="#fff1cf",pale="#c8e2d5",muted="#accbc1",gold="#ffd577",rose="#ff9e8f",mint="#92e0be";
  const vectors=[[-1,0],[1,0],[0,-1],[0,1]],angles=[Math.PI,0,-Math.PI/2,Math.PI/2];
  const hues=["#21424a","#41464a","#344767","#30534e","#4a4263","#3a4c68"];
  const describe=["沿车身滑动；长滑驶出，短滑挪一格","三格卡车更长，先给它腾出空间","跟随边缘箭头；反方向有路障","车轮经过黄色按钮，才能开启闸门","短车左端或上端对准转盘 · 轻点旋转","先看剩余时间或步数，再选疏散路线"];
  const normalize=(raw)=>S.load(raw,levels.length);
  let data=PocketArcade.readSave(S.KEY,normalize);
  let view="home",run,day=null,district=0,modal=null,report=null,buttons=[],pointer=null,tool=false;
  let anim=null,last=null,frame=null,toast="",until=0,audio,speed=1;
  const open=()=>Math.min(levels.length,1+Math.max(0,...Object.keys(data.stars).map(Number)));
  const save=PocketArcade.saveStore(S.KEY,normalize,(latest)=>{ data=latest; PocketArcade.mute(audio,data.mute); paint(); });
  const say=(message)=>{ notice.textContent=message; };
  const paint=()=>{ if(frame===null) frame=requestAnimationFrame(draw); };
  const tell=(message)=>{ toast=message; until=performance.now()+2350; say(message); paint(); };
  function go(where) {
    view=where; pointer=null; tool=false; modal=null; anim=null; last=null; toast=""; until=0; paint();
  }
  function start(l,d=null) {
    go("field"); run=S.start(l); day=d; district=l.district; report=null; speed=1;
    say(day?"每日挑战开始":`第 ${l.id} 关开始，${describe[district]}`);
  }
  function today() {
    const date=S.dateKey();
    start(levels[S.dailyIndex(date,levels.length)],date);
  }
  function pause() {
    if(view!=="field"||modal) return;
    modal="pause"; pointer=null; last=null; say("已暂停"); paint();
  }
  function resume() { modal=null; pointer=null; last=null; paint(); }
  function wake() {
    if(data.mute) return;
    try {
      const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
      if(!Audio) return;
      audio??=new Audio();
      void PocketArcade.resumeAudio(audio).catch(()=>{});
    } catch {}
  }
  function cue(type) {
    if(data.mute||audio?.state!=="running") return;
    const notes={hit:[125,85],step:[360],gate:[392,587],out:[523,659],turn:[440,570],win:[523,659,784,1047],lose:[294,220]};
    notes[type].forEach((hz,i)=>{
      const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.065;
      o.type=type==="hit"?"triangle":"sine"; o.frequency.value=hz;
      g.gain.setValueAtTime(.045,t); g.gain.exponentialRampToValueAtTime(.001,t+.11);
      o.connect(g); g.connect(PocketArcade.output(audio)); o.onended=()=>{o.disconnect();g.disconnect();};
      o.start(t); o.stop(t+.12);
    });
  }
  const box=(...args)=>A.box(c,...args),line=(...args)=>A.line(c,...args),dot=(...args)=>A.dot(c,...args);
  function text(value,x,y,size=15,color=cream,align="center",weight=750,width=W-32) {
    c.font=`${weight} ${size}px system-ui, "Pocket CJK", "Microsoft YaHei", sans-serif`;
    c.fillStyle=color; c.textAlign=align; c.textBaseline="middle"; c.fillText(value,x,y,width);
  }
  function button(id,x,y,w,h,label,fn,{fill="#31515a",color=cream,size=14,enabled=true}={}) {
    const down=pointer?.button===id;
    box(x,y+4,w,h,12,"#102b35");
    box(x,y+(down?2:0),w,h,12,enabled?fill:"#263b46",enabled?"#577480":"#3f535b");
    text(label,x+w/2,y+h/2+(down?2:0),size,enabled?color:muted,"center",800,w-10);
    if(enabled) buttons.push({id,x,y,w,h,fn});
  }
  function pill(label,x,y,w,fill="#31515a",color=pale) {
    box(x,y,w,27,13,fill); text(label,x+w/2,y+14,12,color,"center",800,w-8);
  }
  const totalStars=()=>Object.values(data.stars).reduce((a,b)=>a+b,0);
  const stars=(v)=>"★".repeat(v)+"☆".repeat(3-v);
  const palette=()=>S.skins[data.skin].colors;
  function foreground() {
    if(view==="home") {
      button("lobby",22,35,71,40,"大厅",()=>{ location.href="../../index.html"; });
      button("mute",304,35,64,40,data.mute?"静音":"声音",()=>{ save((latest)=>{ latest.mute=!latest.mute; }); wake(); });
      pill("POCKET ARCADE   /   17",104,108,182,"#224957",mint);
      text("停车场大逃脱",195,173,44,cream,"center",950);
      text("先挪挡道的车，再把全场送上路。",195,222,15,pale);
      c.save(); c.translate(195,399); c.rotate(-.13);
      box(-144,-116,288,230,29,"#152d38");
      box(-138,-130,276,224,27,"#334e56");
      box(-127,-119,254,202,21,"#52676b","#87a09b");
      for(let i=0;i<5;i++) line([[-105,-88+i*34],[105,-88+i*34]],"#8a9b93",1);
      for(let i=0;i<6;i++) line([[-102+i*41,-88],[-102+i*41,49]],"#8a9b93",1);
      A.car(c,-58,-72,116,palette()[0]); A.car(c,55,-28,123,palette()[1],Math.PI/2);
      A.car(c,-44,20,89,palette()[2]); A.car(c,78,41,85,palette()[3]);
      A.arrow(c,-94,65,Math.PI,mint,1.25); A.tree(c,-132,73,17); A.cone(c,113,-88);
      c.restore();
      text("沿车身滑动   ·   留意人行横道",195,536,15,pale);
      button("play",34,584,322,55,open()===1?"开始疏散":"继续 · 第 "+open()+" 关",()=>start(levels[open()-1]),{fill:gold,color:ink,size:19});
      button("select",34,654,151,48,"街区选关",()=>{ district=levels[open()-1].district; go("select"); });
      button("shop",205,654,151,48,"车辆皮肤",()=>go("shop"));
      const daily=data.daily[S.dateKey()];
      button("daily",34,718,322,48,daily?`每日挑战   ${stars(daily)}`:"每日挑战 · 今日新路线",today,{fill:"#315a5a"});
    } else if(view==="select") {
      button("back",22,38,65,40,"返回",()=>go("home"));
      text("街区路线",195,57,26);
      pill(`★ ${totalStars()} / ${levels.length*3}`,287,44,83);
      text(districts[district],195,140,30,gold);
      text(describe[district],195,185,14,pale);
      for(let i=0;i<7;i++) {
        const l=levels[district*7+i],y=218+i*69,unlocked=l.id<=open(),score=data.stars[l.id]||0;
        button("level-"+l.id,37,y,316,47,"",()=>start(l),{enabled:unlocked,fill:l.id===open()?"#44696b":"#31515a"});
        text(`第 ${String(l.id).padStart(2,"0")} 关`,58,y+24,16,unlocked?cream:muted,"left");
        text(`最少 ${l.par} 步`,184,y+24,13,pale);
        text(unlocked?stars(score):"未解锁",331,y+24,16,score?gold:muted,"right");
      }
      button("prev",37,720,91,43,"上一街区",()=>{ district--; },{enabled:district>0});
      button("next",262,720,91,43,"下一街区",()=>{ district++; },{enabled:district<districts.length-1});
      text(`${district+1} / ${districts.length}`,195,742,14,pale);
    } else {
      button("back",22,38,65,40,"返回",()=>go("home"));
      text("车队展厅",195,57,26);
      pill(`金币 ${data.coins}`,287,44,83,"#4b503e",gold);
      text("通关并刷新星级，即可赚取金币",195,131,16,pale);
      S.skins.forEach((skin,i)=>{
        const y=167+i*142,owned=data.owned.includes(i),equipped=data.skin===i;
        box(29,y,332,124,17,"#254751","#537378");
        text(skin.name,49,y+25,18,cream,"left");
        A.car(c,104,y+77,106,skin.colors[0]); A.car(c,213,y+77,87,skin.colors[1],0,{scale:.81});
        button("skin-"+i,261,y+53,81,43,equipped?"使用中":owned?"使用":`${skin.cost} 金币`,()=>{
          if(save((latest)=>S.equip(latest,i))) { cue("gate"); tell(`已换上${skin.name}`); }
          else tell("金币不足 · 通关或刷新星级可赚取金币");
        },{enabled:!equipped,fill:owned?"#517265":gold,color:owned?cream:ink});
      });
    }
  }
  const ease=(p)=>p*p*(3-2*p);
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  function pose(code,length) {
    const p=code%25,v=code>=25;
    return {x:X+G*(p%5+(v?.5:length/2)),y:Y+G*(Math.floor(p/5)+(v?length/2:.5)),angle:v?Math.PI/2:0};
  }
  function carAt(x,y) {
    const gx=Math.floor((x-X)/G),gy=Math.floor((y-Y)/G);
    if(gx<0||gx>4||gy<0||gy>4) return -1;
    const bit=1<<(gy*5+gx);
    return run.state.cars.findIndex((code,i)=>S.mask(run.l.cars[i],code)&bit);
  }
  function motionPreview(p) {
    const code=run.state.cars[p.i],v=code>=25,main=v?p.dy:p.dx,cross=v?p.dx:p.dy;
    if(Math.abs(main)<16) return {off:0,why:Math.abs(cross)>20?"axis":null};
    if(Math.abs(cross)>Math.abs(main)*1.35) return {off:0,why:"axis"};
    const d=(v?2:0)+Number(main>0),distance=Math.max(1,Math.round(Math.abs(main)/G));
    const action=S.move(run.l,run.state,p.i,d,distance,Math.abs(main)*cv.getBoundingClientRect().width/W>=120);
    return {d,action,off:action.why?Math.min(Math.abs(main),G*action.bump+10):Math.min(Math.abs(main),G*action.distance),why:action.why};
  }
  function borderPoint(d,j,inset=0) {
    const x=X+(j+.5)*G,y=Y+(j+.5)*G;
    return d===0?[X-inset,y]:d===1?[X+Q+inset,y]:d===2?[x,Y-inset]:[x,Y+Q+inset];
  }
  function streets() {
    box(17,Y-52,356,Q+104,30,"#77958b");
    box(21,Y-46,348,Q+92,22,"#324955");
    for(let n=0;n<17;n++) {
      const v=32+n*20;
      for(const y of [Y-24,Y+Q+25]) line([[v,y],[v+9,y]],"#859994",1);
    }
    for(let n=0;n<13;n++) {
      const v=Y+8+n*20;
      for(const x of [40,350]) line([[x,v],[x,v+9]],"#859994",1);
    }
    for(let d=0;d<4;d++) {
      const v=d<2,[x,y]=borderPoint(d,2,23);
      for(let stripe=-2;stripe<=2;stripe++) {
        if(v) box(x-12,y+stripe*5-1,24,3,1,"#b4c5af");
        else box(x+stripe*5-1,y-12,3,24,1,"#b4c5af");
      }
      const traffic=S.road(run.time,d),p=traffic.progress;
      if(traffic.type!=="clear") {
        const along=traffic.type==="walk"?((p-.5)*90):((p-.5)*(Q+18));
        const tx=x+(v?0:along),ty=y+(v?along:0);
        if(traffic.type==="walk") A.person(c,tx,ty,p);
        else A.car(c,tx,ty,54,"#a3b9bd",v?Math.PI/2:0,{scale:.69});
      }
    }
  }
  function board() {
    streets();
    box(X-5,Y-4,Q+10,Q+9,10,"#25414c");
    for(let i=0;i<25;i++) {
      const x=X+i%5*G,y=Y+Math.floor(i/5)*G,cx=x+G/2,cy=y+G/2;
      box(x+1,y+1,G-2,G-2,4,(i+i%5)%4<2?"#647c7b":"#5e7676","#829696");
      if(run.l.walls.includes(i)) {
        box(x+5,y+10,42,35,7,"#233c45"); box(x+5,y+6,42,34,7,"#668865","#9aab80");
        A.tree(c,cx-8,cy,10); A.tree(c,cx+9,cy-3,10);
      }
      if(run.l.turn===i) {
        dot(c,cx,cy,22,"#234854"); dot(c,cx,cy,17,"#63958f");
        c.beginPath(); c.arc(cx,cy,13,.15,1.72*Math.PI); c.strokeStyle=mint; c.lineWidth=2; c.stroke();
        A.arrow(c,cx+8,cy-9,.75,mint,.65);
      }
      if(run.l.plate===i) {
        box(cx-16,cy-16,32,32,9,run.state.gate?"#4b7a5f":"#c28a4c",cream);
        box(cx-10,cy-10,20,20,6,run.state.gate?mint:gold);
        text(run.state.gate?"开":"启",cx,cy+1,12,ink);
      }
    }
    for(let d=0;d<4;d++) for(let j=0;j<5;j++) {
      const [x,y]=borderPoint(d,j,4),allowed=run.l.exits&(1<<d);
      if(!allowed) {
        if(j===1||j===3) A.cone(c,x,y);
      } else if(!run.state.gate) {
        const v=d<2;
        box(x-(v?2:17),y-(v?17:2),v?4:34,v?34:4,2,rose);
        dot(c,x,y,2.4,cream);
      } else A.arrow(c,x,y,angles[d],mint,.68);
    }
    if(pointer?.i>=0&&pointer.preview?.d!==undefined) {
      const p=pointer.preview,[dx,dy]=vectors[p.d],o=pose(run.state.cars[pointer.i],run.l.cars[pointer.i]);
      const end=G*(p.action.why?p.action.bump:p.action.distance),color=p.why?rose:mint;
      line([[o.x,o.y],[o.x+dx*(end+20),o.y+dy*(end+20)]],color,4);
      A.arrow(c,o.x+dx*(end+19),o.y+dy*(end+19),angles[p.d],color,1);
    }
    run.state.cars.forEach((code,i)=>{
      if(code===S.OUT||anim?.i===i) return;
      const o=pose(code,run.l.cars[i]),p=pointer?.i===i?pointer.preview:null;
      const [dx,dy]=vectors[p?.d]??[0,0],offset=p?Math.min(p.off,24):0;
      A.car(c,o.x+offset*dx,o.y+offset*dy,run.l.cars[i]*G,palette()[i%5],o.angle,
        {selected:tool||pointer?.i===i});
    });
    if(anim) drawMotion();
    const turn=run.l.turn;
    if(turn>=0&&run.state.cars.some((code,i)=>S.mask(run.l.cars[i],code)&(1<<turn))) {
      const cx=X+(turn%5+.5)*G,cy=Y+(Math.floor(turn/5)+.5)*G;
      c.beginPath(); c.arc(cx,cy,19,0,2*Math.PI); c.strokeStyle=ink; c.lineWidth=6; c.stroke();
      c.strokeStyle=mint; c.lineWidth=3; c.stroke();
      dot(c,cx+14,cy-14,10,ink); text("↻",cx+14,cy-14,15,mint);
    }
    A.tree(c,31,Y-52,15); A.tree(c,359,Y+Q+48,15);
  }
  const waiting=()=>anim?.kind==="exit"&&anim.wait&&anim.t>=anim.travel&&anim.t<anim.travel+anim.wait?anim.traffic:"";
  function drawMotion() {
    const {i,from,action,t,duration,kind,travel,wait}=anim,base=pose(from,run.l.cars[i]),length=run.l.cars[i]*G;
    const [dx,dy]=vectors[action.d]??[0,0];
    let {x,y,angle}=base,scale=1;
    const p=clamp(t/duration,0,1);
    if(kind==="bump") {
      const offset=(G*action.bump+9)*Math.sin(Math.PI*p);
      x+=dx*offset; y+=dy*offset;
      const hit=clamp((p-.22)/.7,0,1);
      if(p>.21&&!reduced.matches) A.burst(c,x+dx*length*.48,y+dy*length*.48,hit,rose);
    } else if(kind==="turn") {
      const spin=ease(p)*(Math.PI/2)*(from>=25?-1:1),r=(length-G)/2;
      x=x-r*Math.cos(angle)+r*Math.cos(angle+spin);
      y=y-r*Math.sin(angle)+r*Math.sin(angle+spin); angle+=spin;
    } else if(kind==="lift") {
      y-=ease(p)*89; scale=1-p*.63; c.globalAlpha=1-p;
      line([[x,y-76],[x,y-18]],gold,2);
    } else if(kind==="exit") {
      const stop=(action.distance-1)*G+5;
      const ahead=ease(clamp(t/travel,0,1))*stop;
      const out=clamp((t-travel-wait)/.44,0,1),bend=ease(out);
      x+=dx*(ahead+bend*(length/2+25))-dy*bend*bend*80;
      y+=dy*(ahead+bend*(length/2+25))+dx*bend*bend*80;
      if(out>0) { angle+=bend*Math.PI/2; scale=1-bend*.23; c.globalAlpha=1-bend; }
    } else {
      x+=dx*action.distance*G*ease(p); y+=dy*action.distance*G*ease(p);
    }
    A.car(c,x,y,length,palette()[i%5],angle,{scale}); c.globalAlpha=1;
  }
  function field() {
    const {l}=run,left=run.state.cars.filter((code)=>code!==S.OUT).length;
    button("pause",301,34,66,43,"暂停",pause);
    button("speed",220,34,66,43,`倍速 ${speed}×`,()=>{ speed=speed===1?2:1; say(`移车动画 ${speed} 倍速`); });
    text(day?"每日挑战":`第 ${l.id} 关`,24,49,28,cream,"left",900,260);
    text(day?day:districts[district],25,79,14,pale,"left");
    const section=(x,label,value,color=cream)=>{
      box(x,112,107,64,13,"#244a56","#506d72");
      text(label,x+54,130,12,muted); text(value,x+54,153,21,color);
    };
    section(24,"待疏散",`${left} / ${l.cars.length}`);
    const remaining=l.limit-run.moves,seconds=Math.max(0,Math.ceil(l.seconds-run.time));
    section(141,l.limit?"剩余步数":"已用步数",l.limit?remaining:run.moves,l.limit&&remaining<=2?rose:cream);
    section(258,l.seconds?"剩余时间":"三星步数",l.seconds?`${seconds} 秒`:l.par,l.seconds&&seconds<=10?rose:gold);
    text(describe[district],195,203,13,pale);
    board();
    const preview=pointer?.preview,traffic=waiting();
    const status=tool?"点一辆车吊走 · 再点吊车可取消":
      traffic?traffic==="walk"?"停车礼让 · 行人先过":"停车等候 · 来车先过":
      preview?.why?{axis:"只能沿车身方向滑动",hit:"前方有障碍 · 松手会弹回",oneway:"前方单向禁行 · 松手会弹回",gate:"闸门未开 · 松手会弹回"}[preview.why]:
      preview?.action?preview.action.to===S.OUT?"松手 · 驶向道路":"松手 · 移到新车位":
      performance.now()<until?toast:
      run.l.plate>=0&&!run.state.gate?"▰  闸门未开 · 让车经过金色按钮":
      anim?.kind==="exit"?"车辆正在驶离":"短滑挪位   ·   长滑离场";
    box(25,615,340,37,11,tool||traffic?"#78533f":"#183946","#58757d");
    text(status,195,634,13,preview?.why&&!tool?rose:tool||traffic?gold:pale);
    button("crane",25,676,160,51,`吊车  ×${run.crane}`,()=>{ tool=!tool; say(tool?"点选要吊走的车辆":"吊车已取消"); },
      {fill:tool?gold:"#315862",color:tool?ink:cream,enabled:!!run.crane&&!anim});
    button("undo",205,676,160,51,`撤回  ×${run.undo}`,rewind,{enabled:!!run.undo&&!!run.history.length&&!anim});
    text("使用道具后，本局最高一星",195,757,12,muted);
    if(modal) drawModal();
  }
  function drawModal() {
    c.fillStyle="#102831c9"; c.fillRect(0,0,W,H); buttons=[];
    box(29,222,332,377,24,"#213e4b","#7ea194");
    if(modal==="pause") {
      text("暂停通行",195,283,33);
      text("时钟已暂停，继续后再出发。",195,336,15,pale);
      button("resume",60,385,270,52,"继续疏散",resume,{fill:gold,color:ink});
      button("retry",60,455,130,49,"重新开始",()=>start(run.l,day));
      button("menu",200,455,130,49,day?"回大厅页":"街区选关",leaveRun);
      button("mute",60,526,270,40,data.mute?"打开声音":"静音",()=>{ save((latest)=>{ latest.mute=!latest.mute; }); wake(); });
    } else {
      const success=modal==="win";
      text(success?"道路畅通！":"疏散未完成",195,277,34,success?cream:rose,"center",950);
      text(success?stars(report.stars):report.reason,195,328,success?38:17,success?gold:rose);
      text(success?`用了 ${run.moves} 步 · 最少 ${run.l.par} 步 · 金币 +${report.earned}`:"可以重开，再找一条疏散路线。",195,386,15,pale);
      if(success&&!day&&run.l.id<levels.length) {
        button("next",60,427,270,49,"下一关",()=>start(levels[run.l.id]),{fill:gold,color:ink});
      } else if(!success&&run.undo&&run.history.length&&report.reason!=="时间用完") {
        button("undo",60,427,270,49,"撤回一步",rewind,{fill:gold,color:ink});
      } else if(success) text(day?"今日成绩已保存":"六个街区全部疏散",195,453,16,mint);
      button("retry",60,508,130,47,success?"再玩一次":"重新开始",()=>start(run.l,day));
      button("menu",200,508,130,47,day?"回首页":"街区选关",leaveRun);
    }
  }
  function leaveRun() { go(day?"home":"select"); }
  function rewind() {
    if(anim||!S.undo(run)) return;
    resume(); tool=false; tell("已撤回上一手 · 本局最高一星");
  }
  function finish(win,reason) {
    if(win) report=save((latest)=>S.award(latest,run,run.l.id,day));
    else report={reason};
    modal=win?"win":"lose"; anim=null; pointer=null; tool=false;
    cue(win?"win":"lose"); say(win?`道路畅通，获得 ${report.stars} 星`:reason); paint();
  }
  function checkRun() {
    if(S.won(run)) finish(true);
    else if(run.l.seconds&&run.time>=run.l.seconds) finish(false,"时间用完");
    else if(run.l.limit&&run.moves>=run.l.limit) finish(false,"步数用完");
    else if(!run.crane&&!S.solve(run.l,run.state)) finish(false,"入口被堵，已无可行路线");
  }
  function animate(i,action) {
    const from=run.state.cars[i],crane=tool&&action.to===S.OUT&&action.d===4;
    let kind="slide",duration=reduced.matches?.14:.24,travel=0,wait=0,traffic;
    if(action.why) {
      if(action.why==="axis"||action.why==="turn") {
        tell(action.why==="axis"?"只能沿车身方向滑动":"转盘旁有障碍，先腾出转向空间"); return;
      }
      tell({hit:"前方有障碍 · 已弹回原位",oneway:"单向通行 · 找绿色箭头方向",gate:"闸门关闭 · 先压下金色按钮"}[action.why]);
      kind="bump"; duration=reduced.matches?.19:.34; cue("hit");
    } else {
      if(crane) { kind="lift"; duration=reduced.matches?.19:.45; tool=false; }
      else if(action.to===S.OUT) {
        kind="exit"; travel=.16+action.distance*.052;
        const crossing=S.road(run.time+travel,action.d);
        wait=crossing.wait; traffic=crossing.type; duration=travel+wait+.44;
        if(wait) say(traffic==="walk"?"车辆停车等待行人":"车辆停车等待来车");
      } else if(action.d===4) { kind="turn"; duration=reduced.matches?.16:.34; }
      const opened=!run.state.gate&&action.gate;
      S.commit(run,action,crane);
      cue(opened?"gate":kind==="turn"?"turn":crane?"out":"step");
      if(opened) tell("闸门已打开");
      else if(crane) tell("吊车已清走一辆 · 本局最高一星");
    }
    anim={i,from,action,t:0,duration,travel,wait,kind,traffic}; paint();
  }
  function draw(now) {
    frame=null;
    const dpr=Math.min(3,devicePixelRatio||1),w=Math.round(W*dpr),h=Math.round(H*dpr);
    if(cv.width!==w||cv.height!==h) { cv.width=w; cv.height=h; }
    c.setTransform(w/W,0,0,h/H,0,0);
    if(view==="field"&&!modal&&!document.hidden) {
      const dt=last===null?0:Math.min(.1,(now-last)/1000); last=now;
      if(anim) {
        const moveTime=Math.min(anim.duration-anim.t,dt*speed);
        anim.t+=moveTime;
        run.time+=dt+moveTime*(1-1/speed);
        if(anim.t>=anim.duration) {
          if(anim.kind==="exit") cue("out");
          const moved=!anim.action.why;
          anim=null;
          if(moved) checkRun();
        }
      } else run.time+=dt;
      if(!modal&&!anim&&run.l.seconds&&run.time>=run.l.seconds) finish(false,"时间用完");
    } else last=null;
    const gradient=c.createLinearGradient(0,0,W,H);
    gradient.addColorStop(0,view==="field"||view==="select"?hues[district]:"#254c55");
    gradient.addColorStop(1,"#142c37"); c.fillStyle=gradient; c.fillRect(0,0,W,H);
    for(let i=0;i<9;i++) line([[0,260+i*75],[390,71+i*75]],"#ffffff08",1);
    buttons=[];
    if(view==="field") field(); else foreground();
    if(view==="shop"&&now<until) pill(toast,43,755,304,"#443e34",gold);
    cv.dataset.gameState=view==="field"&&!modal?"playing":"ready";
    cv.dataset.screen=modal||view;
    if(view==="field") {
      cv.dataset.cars=run.state.cars.join(",");
      cv.dataset.moves=run.moves;
      cv.dataset.gate=String(run.state.gate);
      cv.dataset.motion=anim?.kind||"";
      cv.dataset.traffic=waiting();
      cv.dataset.seconds=run.l.seconds?Math.max(0,Math.ceil(run.l.seconds-run.time)):"";
    }
    if(view==="field"&&!modal&&!document.hidden||view==="shop"&&now<until) paint();
  }
  function point(e) {
    const r=cv.getBoundingClientRect();
    return {x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height};
  }
  const atButton=({x,y})=> PocketArcade.targetAt(cv, W, H, buttons, x, y);
  cv.addEventListener("pointerdown",(e)=>{
    if(pointer||e.button!==0) return;
    const p=point(e),b=atButton(p);
    if(b) pointer={id:e.pointerId,button:b.id};
    else if(view==="field"&&!modal&&!anim) {
      const i=carAt(p.x,p.y);
      if(i<0) return;
      pointer={id:e.pointerId,i,...p,dx:0,dy:0};
    } else return;
    cv.setPointerCapture(e.pointerId); wake(); paint();
  });
  cv.addEventListener("pointermove",(e)=>{
    if(pointer?.id!==e.pointerId||pointer.i===undefined||tool) return;
    const p=point(e); pointer.dx=p.x-pointer.x; pointer.dy=p.y-pointer.y;
    pointer.preview=motionPreview(pointer); paint();
  });
  function lift(e,apply) {
    if(pointer?.id!==e.pointerId) return;
    const old=pointer,p=point(e); pointer=null;
    if(apply&&old.button) {
      const b=atButton(p);
      if(b?.id===old.button) PocketArcade.activate(cv, b, e);
    } else if(apply&&!modal&&!anim&&old.i!==undefined) {
      old.dx=p.x-old.x; old.dy=p.y-old.y;
      const dist=Math.hypot(old.dx,old.dy),code=run.state.cars[old.i];
      if(tool) {
        if(dist<18&&carAt(p.x,p.y)===old.i) animate(old.i,{i:old.i,d:4,to:S.OUT,gate:run.state.gate});
      } else if(dist<16) {
        const length=run.l.cars[old.i],hint=S.turnHint(run.l,code,length);
        if(hint==="anchor") tell("将短车左端或上端移到转盘上，再轻点旋转");
        else if(hint==="short") tell("只有两格短车能使用转盘");
        else if(run.l.turn>=0&&code%25===run.l.turn) animate(old.i,S.move(run.l,run.state,old.i,4,0));
        else tell("沿车头或车尾方向滑动");
      } else {
        const result=motionPreview(old);
        if(result.action) animate(old.i,result.action);
        else if(result.why) tell("只能沿车身方向滑动");
      }
    }
    paint();
  }
  cv.addEventListener("pointerup",(e)=>lift(e,true));
  cv.addEventListener("pointercancel",(e)=>lift(e,false));
  cv.addEventListener("lostpointercapture",(e)=>lift(e,false));
  PocketArcade.onBackground(()=>{
    pause();
  });
  document.addEventListener("visibilitychange",()=>{ if(!document.hidden) { last=null; paint(); } });
  window.addEventListener("resize",paint);
  paint();
});
