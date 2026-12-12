PocketArcade.ready.then(function () {
  "use strict";
  const S=globalThis.CandyMatch,A=globalThis.CandyArt,{ W,H }=A;
  const cv=document.querySelector("canvas"),c=cv.getContext("2d",{ alpha:false }),live=document.querySelector("#announcement");
  PocketArcade.guardRestarts(cv);
  const key="pocket-arcade:candy-match:v1",ink="#523653",muted="#79566b",paper="#fff4de",CELL=44,X=19,Y=209;
  const sans='system-ui, "Pocket CJK", "Microsoft YaHei", sans-serif',mono="ui-monospace, Consolas, monospace";
  function normalize(saved) {
    const stars={};
    if (saved.stars && typeof saved.stars==="object" && !Array.isArray(saved.stars)) {
      for (let n=1;n<=S.COUNT;n++) if (Object.hasOwn(saved.stars,n)&&[1,2,3].includes(saved.stars[n])) stars[n]=saved.stars[n];
    }
    return { stars,mute:saved.mute===true };
  }
  let data=PocketArcade.readSave(key,normalize);
  const unlocked=()=>{ let n=1; while (n<S.COUNT&&data.stars[n]) n++; return n; };
  const save=PocketArcade.saveStore(key,normalize,(latest)=>{ data=latest; PocketArcade.mute(audio,data.mute); paint(); });
  const tell=(s)=>{ live.textContent=s; };
  const durations={ swap:132,burst:236,fall:244,transform:285,shuffle:420,party:600,spread:320,delivery:300 };
  const labels={ score:"达到分数",collect:"收集点心",jelly:"清除果冻",ice:"解开冰层",choc:"清除巧克力",cherry:"运送樱桃" };
  const toolNames={ hammer:"棒棒糖锤",glove:"交换手套",ad:"模拟广告 +5 步" };
  let view="home",modal=null,run,zone=Math.floor((unlocked()-1)/8),btns=[],pointer,selected=-1,tool="",audio;
  let request=null,queue=[],active=null,at=0,pauseAt=0,idle=performance.now(),frameNumber=0,adReturn="",speed=1;
  const duration=()=>durations[active.kind]/speed;
  const paint=()=>{ if (request===null) request=requestAnimationFrame(draw); };
  function mode(v,m=null) {
    view=v; modal=m; pointer=null; paint();
  }
  const lobby=()=>{ location.href="../../index.html"; };
  const start=(n)=>{
    run=S.create(n); zone=run.level.z; queue=[]; active=null; idle=performance.now(); selected=-1; tool=""; speed=1;
    mode("field"); tell(`第 ${n} 关，${labels[run.level.type]}`);
  };
  const map=()=>{ mode("map"); };
  function pause() { pauseAt=performance.now(); mode("field","pause"); }
  function resume() {
    if (active) at+=performance.now()-pauseAt;
    idle=performance.now(); mode("field");
  }
  function toggleSpeed() {
    const now=performance.now(),next=speed===1?2:1;
    if (active) at=now-(now-at)*speed/next;
    speed=next;
    tell(`消除动画 ${speed} 倍速`);
    paint();
  }
  function ad() {
    if (!run.tools.ad) return;
    adReturn=modal; mode("field","ad");
    PocketArcade.rewardTimer(720,()=>{
      if (modal!=="ad") return;
      S.more(run); idle=performance.now();
      mode("field");
      tell("模拟广告完成，增加五步");
    },true);
  }
  function wake() {
    if (data.mute) return;
    try {
      const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
      if (!Audio) return;
      audio??=new Audio();
      void PocketArcade.resumeAudio(audio).catch(()=>{});
    } catch {}
  }
  function pip(hz,dur=.14,gain=.05,start=0,vowel=false) {
    if (data.mute||audio?.state!=="running") return;
    const t=audio.currentTime+start,o=audio.createOscillator(),a=audio.createGain(),filter=audio.createBiquadFilter();
    o.type=vowel?"sawtooth":"triangle"; o.frequency.setValueAtTime(hz,t); o.frequency.exponentialRampToValueAtTime(hz*.79,t+dur);
    filter.type="bandpass"; filter.frequency.value=vowel?1190:850; filter.Q.value=vowel?3:.45;
    a.gain.setValueAtTime(.001,t); a.gain.exponentialRampToValueAtTime(gain,t+.024); a.gain.exponentialRampToValueAtTime(.001,t+dur);
    o.connect(filter); filter.connect(a); a.connect(PocketArcade.output(audio));
    o.onended=()=>{ o.disconnect(); filter.disconnect(); a.disconnect(); }; o.start(t); o.stop(t+dur+.002);
  }
  function speak(f) {
    if (f.kind==="burst") {
      const d=f.comboDepth,base=330+Math.min(7,d)*59;
      pip(base,.15,.065); pip(base*1.5,.18,.05,.05);
      if (d>1) {
        const praise=d>=5?"神级":d>=3?"美味":"甜美"; tell(`${praise}，${d} 连锁`);
        pip(base*.81,.15,.10,.02,true); pip(base*1.28,.20,.105,.16,true);
      }
    } else if (f.kind==="party") {
      tell("甜蜜狂欢，剩余步数转成特效");
      [440,523,659,784].forEach((v,i)=>pip(v,.22,.08,.084*i));
    } else if (f.kind==="delivery") { tell("樱桃送到底部"); pip(610,.17,.075); }
    else if (f.kind==="shuffle") tell("没有可行步，已自动洗牌");
    else if (f.kind==="spread") tell("巧克力蔓延了一格");
  }
  function take(now) {
    active=queue.shift()??null; at=now;
    if (active) { frameNumber++; speak(active); return; }
    idle=now;
    if (run.phase==="won") {
      save((latest)=>{ latest.stars[run.level.n]=Math.max(latest.stars[run.level.n]??0,S.stars(run)); });
      mode("field","won"); tell(`通关，获得 ${S.stars(run)} 星`);
    }
    if (run.phase==="out") { mode("field","out"); tell("步数用完"); }
  }
  function action(fn) {
    const oldScore=run.score;
    const ok=fn();
    queue=run.frames; run.frames=[]; take(performance.now()); selected=-1;
    if (ok) tool="";
    if (!ok&&active) tell("没有组成三连，交换回弹");
    if (ok&&oldScore===run.score&&!queue.length) pip(275,.10,.033);
    paint();
  }
  const box=(...a)=>A.box(c,...a),oval=(...a)=>A.oval(c,...a);
  function text(v,x,y,s=14,color=ink,align="left",w=750,font=sans) {
    c.fillStyle=color; c.font=`${w} ${s}px ${font}`; c.textAlign=align; c.textBaseline="middle"; c.fillText(v,x,y);
  }
  const mid=(v,y,s,col,w)=>text(v,W/2,y,s,col,"center",w);
  function btn(id,x,y,w,h,v,fn,p=false,disabled=false) {
    const o=pointer?.button===id?2:0;
    box(x,y+o,w,h,12,disabled?"#e6d5d3":p?"#a55475":"#fff2d9",disabled?"#c9b6b9":p?"#784862":"#bd938f");
    text(v,x+w/2,y+h/2+o,p?16:13,disabled?"#9d8390":p?"#fff5db":ink,"center",880);
    if (!disabled) btns.push({ id,x,y,w,h,fn });
  }
  const wide=(id,y,v,fn,p=false)=>btn(id,43,y,304,48,v,fn,p);
  function soundBtn() { btn("sound",315,32,52,41,data.mute?"♪×":"♪",()=>{ save((latest)=>{ latest.mute=!latest.mute; }); wake(); }); }
  function homeView() {
    A.backdrop(c,0); soundBtn();
    text("NO. 14  /  POCKET ARCADE",27,52,12,muted,"left",800,mono);
    box(25,105,340,263,25,"#fff0d6","#bb8b9c"); box(35,115,320,243,19,"#edbcbd");
    for (let i=0;i<24;i++) oval((i*133)%306+43,(i*97)%225+124,i%6?2:4,i%6?2:4,"#fff7ddab");
    A.candy(c,{ c:2,s:"h" },112,248,2.15); A.candy(c,{ c:0,s:"pack" },199,209,3.1); A.candy(c,{ c:-1,s:"rainbow" },281,254,2.15);
    box(83,300,224,33,15,"#fff0d6","#c4979a"); mid("糖  霜  王  国",317,15,muted,900);
    mid("甜点消消乐",421,42,ink,950); mid("交换、连锁，点亮甜点王国路线",467,15,muted);
    wide("start",493,`出发 · 第 ${unlocked()} 关`,()=>start(unlocked()),true);
    wide("map",554,"甜点王国路线",map);
    wide("lobby",615,"返回大厅",lobby);
    mid(`完成 ${Object.keys(data.stars).length} / ${S.COUNT} 关`,757,14,muted);
  }
  function mapView() {
    A.backdrop(c,zone); soundBtn();
    text("甜点王国路线",24,55,30,ink,"left",950);
    mid(`第 ${zone+1} 站 / 5  ·  ${S.ZONES[zone]}`,125,18,muted,850);
    box(24,164,342,465,20,"#fff1d6ba","#b98e9d");
    const route=[[81,555],[194,570],[304,543],[288,444],[193,390],[93,429],[93,314],[233,239]];
    A.line(c,route,"#744b6f60",16); A.line(c,route,"#fff9dc",11);
    route.forEach(([x,y],i)=>{
      const n=zone*8+i+1,allowed=n<=unlocked(),stars=data.stars[n]??0,current=n===unlocked();
      A.candy(c,{ c:i%6,s:i===7?"h":"" },x+33,y-31,.62);
      btn(`level-${n}`,x-30,y-24,60,48,String(n),()=>start(n),current,!allowed);
      if (stars) text("★".repeat(stars),x,y+31,12,"#b97745","center",850);
    });
    btn("prev",34,652,144,46,"‹  上一站",()=>zone--,false,zone===0);
    btn("next",211,652,144,46,"下一站  ›",()=>zone++,false,zone===4);
    wide("home",719,"返回首页",()=>mode("home"));
  }
  const xx=(i)=>X+S.col(i)*CELL+CELL/2,yy=(i)=>Y+S.row(i)*CELL+CELL/2;
  const ease=(v)=>1-(1-v)**3;
  function board(now,progress) {
    const b=active?.board??run.board,g=active?.ground??run.ground,kind=active?.kind;
    const hit=new Set(active?.hit??[]);
    box(X-7,Y-7,S.COL*CELL+14,S.ROW*CELL+14,16,"#4e364d","#bc869e");
    c.save(); c.beginPath(); c.roundRect(X,Y,S.COL*CELL,S.ROW*CELL,9); c.clip();
    for (let i=0;i<S.N;i++) A.ground(c,g[i],xx(i)-CELL/2,yy(i)-CELL/2,CELL,(S.row(i)+S.col(i))%2);
    for (let i=0;i<S.N;i++) {
      const p=b[i]; if (!p) continue;
      let x=xx(i),y=yy(i),scale=1;
      if (kind==="swap"&&(i===active.a||i===active.b)) {
        const j=i===active.a?active.b:active.a,t=progress*progress*(3-2*progress);
        x+=(xx(j)-x)*t; y+=(yy(j)-y)*t;
        const arc=Math.sin(Math.PI*t),side=(i===active.a?1:-1)*arc*16;
        scale=1-.39*arc;
        if (S.row(i)===S.row(j)) y+=side; else x+=side;
      } else if (kind==="fall" && active.source[i]!==null) {
        y+=(active.source[i]-S.row(i))*CELL*(1-progress*progress);
      } else if (kind==="burst"&&hit.has(i)) {
        scale=progress<.34?1+.17*Math.sin(progress/.34*Math.PI*.5):1.17*(1-progress)/.66;
      } else if (kind==="shuffle") scale=.72+.28*ease(progress);
      else if (kind==="transform"&&hit.has(i)) scale=1+.16*Math.sin(progress*Math.PI);
      const spawn=active?.spawn?.[i];
      if (spawn>0) {
        c.save(); c.beginPath(); c.rect(xx(i)-CELL/2,Y+spawn*CELL,CELL,(S.ROW-spawn)*CELL); c.clip();
        A.candy(c,p,x,y,scale); c.restore();
      } else A.candy(c,p,x,y,scale);
    }
    for (let i=0;i<S.N;i++) if (g[i].ice) A.ice(c,g[i].ice,xx(i)-CELL/2,yy(i)-CELL/2,CELL);
    if (kind==="burst"||kind==="transform"||kind==="spread") {
      c.globalAlpha=(1-progress)*.74;
      for (const i of hit) {
        const x=xx(i),y=yy(i),spread=progress*18;
        for (let j=0;j<4;j++) oval(x+Math.cos(j*1.57+.4)*spread,y+Math.sin(j*1.57+.4)*spread,2.6,2.6,"#fff0ad");
      }
      for (const s of active.sparks??[]) {
        const x=xx(s.p),y=yy(s.p),w=18*(1-progress)+2;
        if (s.s==="h") A.line(c,[[X,y],[W-X,y]],"#fff0b6",w);
        if (s.s==="v") A.line(c,[[x,Y],[x,Y+S.ROW*CELL]],"#f3d5f5",w);
        if (["pack","large","rainbow"].includes(s.s)) {
          c.beginPath(); c.arc(x,y,10+progress*({ pack:83,large:149,rainbow:310 }[s.s]),0,6.29);
          c.lineWidth=w; c.strokeStyle="#fff2c5"; c.stroke();
        }
      }
      c.globalAlpha=1;
    }
    if (selected>=0&&!active) box(xx(selected)-20,yy(selected)-20,40,40,8,null,"#fff6c6");
    if (!active&&!modal&&pointer?.i>=0) {
      box(xx(pointer.i)-20,yy(pointer.i)-20,40,40,8,null,"#fff6c6");
      if (pointer.to>=0) box(xx(pointer.to)-19,yy(pointer.to)-19,38,38,8,"#fff1ba40","#fff1ba");
    }
    if (!active&&!modal&&!pointer&&run.hint&&now-idle>=5000) {
      c.globalAlpha=.64+.22*Math.sin(now*.009);
      for (const i of run.hint) box(xx(i)-19,yy(i)-19,38,38,8,null,"#fff0ab");
      const [a,b]=run.hint,mx=(xx(a)+xx(b))/2,my=(yy(a)+yy(b))/2;
      A.line(c,[[xx(a),yy(a)],[xx(b),yy(b)]],"#fff0bb",1.6); oval(mx,my,4,4,"#fff6d1"); c.globalAlpha=1;
    }
    c.restore();
    const banner=kind==="party"?`甜蜜狂欢 · ${active.bonus} 步`:kind==="shuffle"?"自动洗牌":
      kind==="delivery"?"樱桃送达":kind==="spread"?"巧克力蔓延":
      kind==="burst"&&active.comboDepth>1?`${active.comboDepth>=5?"神级":active.comboDepth>=3?"美味":"甜美"} · ${active.comboDepth} 连锁`:"";
    if (banner) { box(49,376,292,46,17,"#fff1dbe9","#bc8c94"); mid(banner,399,22,ink,950); }
  }
  function field(now,p) {
    A.backdrop(c,run.level.z); soundBtn();
    text(`第 ${run.level.n} 关 · ${S.ZONES[run.level.z]}`,24,54,16,ink,"left",880);
    btn("pause",256,32,47,41,"Ⅱ",pause);
    btn("speed",194,32,54,41,`${speed}×`,toggleSpeed);
    box(20,89,350,99,16,"#fff1d9","#bd929a");
    const k=run.level.type;
    text(k==="choc"?"待清巧克力":labels[k],40,112,13,muted); text("剩余步数",307,113,12,muted,"center");
    if (k==="collect"||k==="cherry") A.candy(c,k==="cherry"?{ c:-1,s:"cherry" }:{ c:run.level.color,s:"" },56,150,.65);
    const got=Math.min(active?.progress??S.progress(run),run.level.goal);
    const goalLabel=k==="choc"?`${run.level.goal-got} 格`:`${got} / ${run.level.goal}`;
    text(goalLabel,k==="collect"||k==="cherry"?78:39,152,23,ink,"left",920,mono);
    text(active?.moves??run.moves,307,153,32,"#a14c70","center",950,mono);
    board(now,p);
    const tools=[["hammer","棒棒糖锤"],["glove","交换手套"],["ad","+5 步"]];
    tools.forEach(([id,title],i)=>btn(id,20+i*119,642,111,48,`${title} · ${run.tools[id]}`,()=>{
      if (active) return;
      idle=performance.now(); selected=-1;
      if (id==="ad") ad();
      else { tool=tool===id?"":id; tell(tool===id?`已选${title}`:"已取消道具"); }
      paint();
    },tool===id,!run.tools[id]));
    const note=tool==="hammer"?"点按格子敲掉它 · 拖离取消":tool==="glove"?"依次点按两个相邻格 · 拖离取消":
      !active&&now-idle>=5000?"试着交换亮起的两个格子":`滑动交换 · 分数 ${active?.score??run.score}`;
    box(24,735,342,46,12,"#fff0d6","#be9aaa"); mid(note,758,14,muted);
  }
  function modalView() {
    btns=[]; c.fillStyle="#46334ea4"; c.fillRect(0,0,W,H);
    box(19,200,352,435,21,"#fff0d8","#a77e91");
    if (modal==="pause") {
      mid("甜点时间暂停",259,29,ink,950);
      wide("resume",307,"继续",resume,true); wide("retry",369,"重玩本关",()=>start(run.level.n)); wide("map",431,"返回路线",map); wide("lobby",493,"返回大厅",lobby);
    } else if (modal==="won") {
      mid("甜蜜订单完成！",254,30,ink,950);
      mid("★".repeat(S.stars(run))+"☆".repeat(3-S.stars(run)),323,35,"#ab7146",950);
      mid(`${run.score} 分 · 狂欢兑换 ${run.bonus} 步`,378,16,muted,850);
      wide("next",423,run.level.n<S.COUNT?"下一关":"返回路线",()=>{ if (run.level.n<S.COUNT) start(run.level.n+1); else map(); },true);
      if (run.level.n<S.COUNT) wide("map",486,"返回路线",map);
      wide("lobby",run.level.n<S.COUNT?549:486,"返回大厅",lobby);
    } else if (modal==="out") {
      mid("步数用完啦",254,31,ink,950); mid(run.tools.ad?"再试一次，或者补充五步":"本局补步已使用",321,15,muted);
      if (run.tools.ad) wide("ad",368,"模拟广告 · +5 步",ad,true);
      wide("retry",431,"重玩本关",()=>start(run.level.n),!run.tools.ad); wide("map",494,"返回路线",map); wide("lobby",557,"返回大厅",lobby);
    } else {
      mid("模拟广告",285,31,ink,950); mid(adReturn==="out"?"继续本关，立即补充五步":"无需联网，即将补充五步",355,15,muted);
    }
  }
  function draw(now) {
    request=null; btns=[];
    if (view==="field") {
      if (!modal&&active&&now-at>=duration()) take(now);
      const p=active?Math.max(0,Math.min(1,((modal==="pause"?pauseAt:now)-at)/duration())):0;
      field(now,p);
    } else if (view==="home") homeView(); else mapView();
    if (modal) modalView();
    cv.dataset.screen=modal??view;
    cv.dataset.gameState=modal||view==="map"?"menu":view==="field"?"playing":"ready";
    if (view==="field") {
      cv.dataset.animation=active?.kind??"idle"; cv.dataset.sequence=frameNumber;
      cv.dataset.moves=run.moves; cv.dataset.level=run.level.n;
      cv.dataset.hint=String(!active&&!modal&&!pointer&&now-idle>=5000&&Boolean(run.hint));
      cv.dataset.preview=String(pointer?.to??-1);
      if (!modal&&!document.hidden) paint();
    }
  }
  function fit() {
    const r=cv.getBoundingClientRect(),d=Math.min(3,devicePixelRatio||1);
    cv.width=Math.max(1,Math.round(r.width*d)); cv.height=Math.max(1,Math.round(r.height*d));
    c.setTransform(cv.width/W,0,0,cv.height/H,0,0); paint();
  }
  function point(e) {
    const r=cv.getBoundingClientRect(); return { x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height };
  }
  const button=(x,y)=> PocketArcade.targetAt(cv, W, H, btns, x, y);
  function cell(x,y) {
    const col=Math.floor((x-X)/CELL),row=Math.floor((y-Y)/CELL);
    return col>=0&&col<S.COL&&row>=0&&row<S.ROW?row*S.COL+col:-1;
  }
  function swipeTarget(p,x,y) {
    const dx=x-p.x,dy=y-p.y;
    if (Math.max(Math.abs(dx),Math.abs(dy))<=13) return null;
    const to=p.i+(Math.abs(dx)>Math.abs(dy)?Math.sign(dx):Math.sign(dy)*S.COL);
    return S.adj(p.i,to)?to:-1;
  }
  cv.addEventListener("pointerdown",(e)=>{
    if (e.button!==0||pointer) return;
    const { x,y }=point(e),b=button(x,y),i=cell(x,y);
    if (b) pointer={ id:e.pointerId,button:b.id };
    else if (view==="field"&&!modal&&!active&&i>=0) { pointer={ id:e.pointerId,x,y,i }; idle=performance.now(); }
    else return;
    wake(); cv.setPointerCapture(e.pointerId); paint();
  });
  cv.addEventListener("pointermove",(e)=>{
    if (pointer?.id!==e.pointerId||pointer.i===undefined||tool) return;
    const { x,y }=point(e); pointer.to=swipeTarget(pointer,x,y);
    idle=performance.now(); paint();
  });
  function release(e,apply) {
    if (pointer?.id!==e.pointerId) return;
    const p=pointer,{ x,y }=point(e); pointer=null;
    if (!apply) { paint(); return; }
    if (p.button) {
      const b=button(x,y); if (b?.id===p.button) PocketArcade.activate(cv, b, e); paint(); return;
    }
    if (modal||active||view!=="field") return;
    if (tool&&cell(x,y)!==p.i) { paint(); return; }
    if (tool==="hammer") { action(()=>S.hammer(run,p.i)); return; }
    const to=tool?null:swipeTarget(p,x,y);
    idle=performance.now();
    if (to!==null) {
      if (to>=0) action(()=>S.play(run,p.i,to));
    } else if (selected>=0&&S.adj(selected,p.i)) action(()=>S.play(run,selected,p.i,tool==="glove"));
    else { selected=selected===p.i?-1:p.i; paint(); }
  }
  cv.addEventListener("pointerup",(e)=>release(e,true));
  cv.addEventListener("pointercancel",(e)=>release(e,false)); cv.addEventListener("lostpointercapture",(e)=>release(e,false));
  window.addEventListener("keydown",(e)=>{
    if (e.code==="Escape"&&view==="field"&&!e.repeat) {
      if (modal==="pause") resume(); else if (!modal) pause();
    }
  });
  PocketArcade.onBackground(()=>{ if (view==="field"&&!modal) pause(); });
  new ResizeObserver(fit).observe(cv); window.addEventListener("resize",fit); fit();
});
