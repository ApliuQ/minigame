(function () {
  "use strict";
  const M=globalThis.MergeManor,A=globalThis.ManorArt,W=390,H=820;
  const canvas=document.querySelector("canvas"),ctx=canvas.getContext("2d",{alpha:false});
  const sr=document.querySelector("#announcement"),reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const key="pocket-arcade:merge-manor:v1",X=20,Y=211,C=50;
  const ink="#314e40",dim="#526e5e",paper="#f8efd8",gold="#e2b960",green="#365e49";
  let raw;
  try { raw=JSON.parse(localStorage.getItem(key)); } catch {}
  const s=M.load(raw,Date.now());
  let screen="home",modal=null,buttons=[],pointer=null,selected=-1,frame=null,audio;
  let message="",noticeUntil=0,effect=null,restoration=null,sale=-1,suggest=[],hintUntil=0;
  const save=()=>{ try { localStorage.setItem(key,JSON.stringify(s)); } catch {} };
  const paint=()=>{ if(frame===null&&!document.hidden) frame=requestAnimationFrame(draw); };
  function say(value) { sr.textContent=value; message=value; noticeUntil=performance.now()+2600; paint(); }
  const box=(...args)=>A.box(ctx,...args);
  function text(value,x,y,size=14,color=ink,align="left",weight=700,width=350) {
    ctx.fillStyle=color; ctx.textAlign=align; ctx.textBaseline="middle";
    ctx.font=`${weight} ${size}px "Microsoft YaHei", "PingFang SC", sans-serif`;
    ctx.fillText(value,x,y,width);
  }
  const mid=(value,y,size,color,weight,width)=>text(value,195,y,size,color,"center",weight,width);
  const center=(i)=>[X+(i%7+.5)*C,Y+(Math.floor(i/7)+.5)*C];
  const hit=(b,x,y)=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h;
  const open=(id)=>{ modal=id; pointer=null; paint(); };
  const go=(view)=>{ screen=view; selected=-1; open(null); };
  function sound(notes) {
    if(s.mute) return;
    try {
      audio??=new AudioContext();
      if(audio.state==="suspended") void audio.resume().catch(()=>{});
      notes.forEach((hz,i)=>{
        const t=audio.currentTime+i*.06,osc=audio.createOscillator(),amp=audio.createGain();
        osc.frequency.value=hz; osc.type="triangle"; amp.gain.setValueAtTime(.001,t);
        amp.gain.exponentialRampToValueAtTime(.055,t+.012);
        amp.gain.exponentialRampToValueAtTime(.001,t+.16);
        osc.connect(amp).connect(audio.destination); osc.start(t); osc.stop(t+.17);
      });
    } catch {}
  }
  function button(id,x,y,w,h,label,fn,{fill=paper,color=ink,border="#c3c5a3",size=13}={}) {
    box(x,y+2,w,h,9,"#3a584233");
    box(x,y,w,h,9,fill,border);
    text(label,x+w/2,y+h/2,size,color,"center",800,w-8);
    buttons.push({id,x,y,w,h,fn});
  }
  function tile(n,x,y,k=1) {
    const cat=M.chain(n),lv=M.level(n);
    box(x-21*k,y-21*k,42*k,42*k,8*k,A.palette[cat],"#fff4d5");
    A.token(ctx,cat,lv,x,y-5*k,k*.83);
    text(M.item(n),x,y+13*k,9*k,ink,"center",800,38*k);
    box(x+10*k,y-20*k,10*k,11*k,3*k,paper);
    text(lv,x+15*k,y-14*k,7*k,ink,"center",800,10*k);
  }
  function source(c,now) {
    const result=M.generate(s,c,now);
    if(result.error) return say(result.error);
    selected=-1; suggest=[]; effect={...result,atTime:performance.now()};
    say(`获得 ${M.item(result.value)} · 体力 −1`); save(); sound([460]);
  }
  function moved(a,b) {
    const result=M.move(s,a,b);
    if(!result) return;
    selected=b; suggest=[]; save();
    if(result.merged) {
      effect={...result,atTime:performance.now()};
      say(`合成 ${M.item(result.value)} · Lv.${M.level(result.value)}`);
      sound([440,587,784]);
    } else paint();
  }
  function deliver(i) {
    if(!M.deliver(s,i)) return say("先把订单所需物品放在棋盘上");
    selected=-1; suggest=[]; save(); sound([520,660,880]);
    say(s.stars===2?"订单齐了 · 去庄园修复":"交付成功 · 获得金币和 1 颗星");
  }
  function repair() {
    const task=M.repair(s);
    if(!task) return say("完成两张订单，攒够 2 颗星再修复");
    save(); sound([440,554,659,880]);
    restoration={task,at:performance.now()};
    say(`已修复：${task.name}${s.done%3===0?" · 掉落宝箱":""}`);
  }
  function stash(i) {
    if(!M.stash(s,i)) return say("背包满了 · 先取出一件或扩容");
    selected=-1; suggest=[]; save(); say("已存入背包");
  }
  function askSell(i) { sale=i; open("sell"); }
  function useHint() {
    suggest=M.hint(s); hintUntil=performance.now()+3800;
    say(suggest.length?"金框内两件物品可以合成":"没有可合成的对子 · 试试生成新物品");
  }
  function header(now) {
    text("口袋游乐场  /  第十五号庄园",20,24,10,dim);
    text(screen==="board"?"合成工作台":"合成小庄园",19,58,28);
    button("pause",275,31,44,38,"Ⅱ",()=>open("pause"),{size:18});
    button("mute",326,31,44,38,s.mute?"静":"音",()=>{
      s.mute=!s.mute; save(); if(!s.mute) sound([520]); say(s.mute?"音效关闭":"音效开启");
    });
    const remaining=Math.max(0,Math.ceil((M.REFILL-(now-s.stamp))/1000));
    const clock=`${Math.floor(remaining/60)}:${String(remaining%60).padStart(2,"0")}`;
    box(18,80,354,33,11,"#e5e9cb");
    text(`体力 ${s.energy}/${M.CAP}${s.energy<M.CAP?` · +1 ${clock}`:""}`,29,97,12);
    text(`金币 ${s.coins}`,219,97,12);
    text(`星星 ${s.stars}`,314,97,12);
  }
  function home() {
    box(18,34,354,752,28,"#e9e8c7","#acba88");
    mid("爷爷留下了一封信",82,15,dim);
    mid("合成小庄园",132,43,ink,900);
    mid("旧花园 · 新故事",164,15,dim);
    ctx.save(); ctx.translate(29,31); ctx.scale(.85,.85); A.garden(ctx,s.done); ctx.restore();
    mid(s.done?"回到工作台，继续给老朋友送货":"合成小物件，把荒掉的院子修回来",534,15,dim);
    button("start",69,554,252,48,s.done?"继续打理":"开始打理",()=>go("board"),{fill:green,color:paper,size:18});
    button("lobby",99,622,192,40,"返回游戏大厅",()=>{ location.href="../../index.html"; });
    mid(`庄园档案  ${s.done} / ${M.tasks.length} 处焕新`,731,13,dim);
  }
  function board(now,t) {
    const task=M.tasks[s.done];
    for(let i=0;i<2;i++) {
      const x=18+i*181;
      box(x,123,174,80,12,"#fbf4df","#d4c79d");
      if(!task) {
        text(i===0?"所有修复已完成":"继续合成或整理收藏",x+10,163,13,dim);
        continue;
      }
      const n=task.items[i],ready=s.board.includes(n)&&!s.delivered[i];
      tile(n,x+26,165,.85);
      text(`${task.npcs[i]} · ${M.item(n)}`,x+47,138,11,ink,"left",800,120);
      const gap=M.orderGap(s,n);
      text(`${M.chains[M.chain(n)].name} Lv.${M.level(n)}${s.delivered[i]||ready?"":gap?` · 差 ${gap} 级`:" · 在背包"}`,
        x+47,155,10,dim,"left",700,120);
      button(`order${i}`,x+49,168,114,28,s.delivered[i]?"已交付":ready?"交付  +1 ★":"尚未备齐",
        ()=>{ if(!s.delivered[i]) deliver(i); },{fill:ready?green:"#eee7cf",color:ready?paper:dim});
    }
    box(15,Y-3,360,C*9+6,12,"#b7c59a","#9bad7f");
    const dragging=pointer?.drag,origin=pointer?.i,value=dragging?s.board[origin]:s.board[selected];
    const target=dragging?cell(pointer.x,pointer.y):-1;
    for(let i=0;i<s.board.length;i++) {
      const [x,y]=center(i),n=s.board[i];
      const pair=M.canMerge(value,n)&&i!==(dragging?origin:selected);
      const glow=i===target||i===selected||pair||(t<hintUntil&&suggest.includes(i));
      box(x-23,y-23,46,46,7,i===target&&pair?"#f7d68a":i===target?"#e9efcb":i%2?"#e5ead1":"#edf0dc",glow?"#997124":null);
      if(!n||(dragging&&i===origin)) continue;
      const age=effect?.at===i?t-effect.atTime:500;
      const bump=!reduced.matches&&age<420?Math.sin(age/420*Math.PI)*.19:0;
      tile(n,x,y,1+bump);
      if(bump&&effect.merged) for(let j=0;j<8;j++) {
        const a=j*Math.PI/4,travel=12+age*.07;
        A.oval(ctx,x+Math.cos(a)*travel,y+Math.sin(a)*travel,2+2*bump,2+2*bump,gold);
      }
    }
    button("manor",20,666,82,31,`庄园 ${s.done}/15`,()=>go("manor"),{fill:green,color:paper,size:11});
    button("bag",109,666,82,31,`背包 ${s.bag.length}/${s.slots}`,()=>open("bag"),{size:11});
    button("sell",198,666,78,31,"出售",()=>selected>=0?askSell(selected):say("先选一格，或把物品拖到「出售」"));
    const aid=M.canAid(s);
    button("hint",283,666,87,31,aid?`领 ${M.AID} 体力`:"合成提示",()=>{
      if(!aid) return useHint();
      if(M.aid(s,Date.now())) { save(); say(`已领取应急补给 · +${M.AID} 体力`); }
    },aid?{fill:gold}:{});
    M.chains.forEach(({name},i)=>{
      const x=20+i%3*118,y=706+Math.floor(i/3)*37,wait=now<s.ready[i];
      button(`gen${i}`,x,y,114,32,`${name} ${wait?"· 冷却":"· −1⚡"}`,()=>source(i,Date.now()),
        {fill:wait?"#e6e7d1":A.palette[i],size:12});
    });
    if(dragging&&value) {
      const snap=target>=0?center(target):[pointer.x,pointer.y-23];
      ctx.save(); ctx.globalAlpha=.94; tile(value,...snap,1.09); ctx.restore();
    }
    if(t>=noticeUntil) mid(selected>=0&&s.board[selected]?`${M.item(s.board[selected])} · Lv.${M.level(s.board[selected])}  /  拖到背包可收纳`:
      aid?"无可合成物 · 领取一次应急补给":s.done===0&&s.board[16]===1&&s.board[17]===1?"先把两颗种子拖到一起，给奶奶合成幼芽":"拖动同类同级物品合成 · 下方生成器补货",800,12,dim);
  }
  function manor(now,t) {
    const task=M.tasks[s.done],story=restoration?.task??M.tasks[s.done-1];
    mid(`庄园修复日志  ·  ${s.done} / 15`,147,17);
    const progress=restoration&&!reduced.matches?Math.min(1,(t-restoration.at)/820):1;
    A.garden(ctx,s.done,progress);
    box(18,597,354,93,13,paper,"#cabe99");
    mid(task?`下一处 · ${task.name}`:"庄园焕新完成",611,17);
    mid(task?`目标：${task.items.map(M.item).join("、")} · ${s.stars}/2 ★`:"谢谢你，让旧庄园有了新的故事。",634,11,dim);
    mid(story?`最近修复 · ${story.name}`:"奶奶：先看看邮箱里那两张订单。",655,11,ink);
    if(story) mid(`「${story.line}」`,675,12,dim,700,326);
    if(task) button("repair",19,701,173,36,"修复下一处",repair,{fill:s.stars===2?green:paper,color:s.stars===2?paper:dim});
    button("board",198,701,173,36,"返回工作台",()=>go("board"));
    const avail=s.daily<Math.floor(now/M.DAY);
    button("daily",19,746,173,36,avail?`每日包裹  +${M.DAILY}⚡`:"每日包裹已领取",()=>{
      if(!M.daily(s,Date.now())) return say("今天的包裹已经领取");
      save(); sound([520,680]); say(`收到每日包裹 · +${M.DAILY} 体力 +18 金币`);
    });
    button("chest",198,746,173,36,s.chests?`宝箱 ×${s.chests} · +${M.CHEST}⚡`:"宝箱 · 每修 3 处掉落",()=>{
      if(!M.chest(s,Date.now())) return say("每修复三处庄园景观，邮差会送来宝箱");
      save(); sound([520,680,810]); say(`打开宝箱 · +${M.CHEST} 体力 +30 金币`);
    });
  }
  function overlay() {
    buttons=[];
    box(0,0,W,H,0,"#263b31ae");
    if(modal==="bag") {
      box(20,245,350,315,23,paper,"#a6a67f");
      mid(`整理背包  ${s.bag.length}/${s.slots}`,279,24);
      mid("点物品放回棋盘；在工作台可拖物品存入",307,12,dim);
      for(let i=0;i<s.slots;i++) {
        const x=45+i%6*51,y=328+Math.floor(i/6)*54;
        box(x,y,46,46,8,"#e7e7cc");
        if(!s.bag[i]) continue;
        tile(s.bag[i],x+23,y+23);
        buttons.push({id:`take${i}`,x,y,w:46,h:46,fn:()=>{
          if(!M.take(s,i)) return say("棋盘已满，先空出一格");
          save(); say("已取回棋盘");
        }});
      }
      if(s.slots<12) button("expand",46,455,298,37,`扩容 +1 格 · ${M.bagPrice(s)} 金币`,()=>{
        if(!M.expand(s)) return say("金币不够 · 交订单或出售可赚金币");
        save(); say("背包扩容成功");
      });
      button("close",46,501,298,37,"回到工作台",()=>open(null),{fill:green,color:paper});
    } else if(modal==="sell") {
      box(20,280,350,233,23,paper,"#a6a67f");
      mid(`出售 ${M.item(s.board[sale])}？`,323,24);
      mid(`获得 ${M.price(s.board[sale])} 金币 · 物品无法撤回`,365,13,dim);
      button("confirm",43,428,145,45,"确认出售",()=>{
        if(M.sell(s,sale)) { selected=-1; suggest=[]; save(); say("物品已出售"); }
        open(null);
      },{fill:green,color:paper});
      button("cancel",202,428,145,45,"保留物品",()=>open(null));
    } else {
      box(20,283,350,250,23,paper,"#a6a67f");
      mid("歇一小会儿",322,27);
      mid("庄园进度已保存，体力会继续恢复",361,13,dim);
      button("resume",49,390,292,40,"继续打理",()=>open(null),{fill:green,color:paper});
      button("home",49,443,292,38,"返回标题页",()=>go("home"));
    }
  }
  function draw(t) {
    frame=null;
    const now=Date.now();
    M.sync(s,now); buttons=[];
    const dpr=Math.min(3,devicePixelRatio||1),w=Math.round(W*dpr),h=Math.round(H*dpr);
    if(canvas.width!==w||canvas.height!==h) { canvas.width=w; canvas.height=h; }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const gradient=ctx.createLinearGradient(0,0,0,H);
    gradient.addColorStop(0,"#f5efda"); gradient.addColorStop(1,"#d4deb7");
    box(0,0,W,H,0,gradient);
    if(screen==="home") home();
    else { header(now); if(screen==="board") board(now,t); else manor(now,t); }
    if(modal) overlay();
    if(t<noticeUntil&&screen!=="home") {
      box(18,787,354,25,9,green);
      mid(message,800,12,paper,700,338);
    }
    canvas.dataset.gameState=screen==="home"?"ready":"playing";
    canvas.dataset.screen=screen; canvas.dataset.modal=modal??"";
    canvas.dataset.repaired=s.done;
    if((effect&&t-effect.atTime<420)||(screen==="manor"&&restoration&&t-restoration.at<820)) paint();
  }
  function cell(x,y) {
    const col=Math.floor((x-X)/C),row=Math.floor((y-Y)/C);
    return col>=0&&row>=0&&col<7&&row<9?row*7+col:-1;
  }
  const atButton=(x,y)=>buttons.find((b)=>hit(b,x,y));
  function point(e) {
    const r=canvas.getBoundingClientRect();
    return {x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height};
  }
  canvas.addEventListener("pointerdown",(e)=>{
    if(e.button!==0||pointer) return;
    const p=point(e),b=atButton(p.x,p.y),i=!b&&!modal&&screen==="board"?cell(p.x,p.y):-1;
    if(!b&&i<0) return;
    pointer={...p,id:e.pointerId,b:b?.id,i,startX:p.x,startY:p.y};
    canvas.setPointerCapture(e.pointerId); paint();
  });
  canvas.addEventListener("pointermove",(e)=>{
    if(pointer?.id!==e.pointerId||pointer.i<0||!s.board[pointer.i]) return;
    const p=point(e);
    if(Math.hypot(p.x-pointer.startX,p.y-pointer.startY)>8) pointer.drag=true;
    Object.assign(pointer,p); paint();
  });
  canvas.addEventListener("pointerup",(e)=>{
    if(pointer?.id!==e.pointerId) return;
    const held=pointer,{x,y}=point(e),b=atButton(x,y),i=cell(x,y);
    pointer=null;
    if(b&&b.id===held.b) b.fn();
    else if(held.drag) {
      if(b?.id==="bag") stash(held.i);
      else if(b?.id==="sell") askSell(held.i);
      else if(i>=0&&i!==held.i) moved(held.i,i);
      else if(i<0) say("已放回 · 拖到格子、背包或出售");
    } else if(!held.b&&i===held.i&&i>=0) {
      if(selected>=0&&selected!==i&&M.canMerge(s.board[selected],s.board[i])) moved(selected,i);
      else selected=i===selected||!s.board[i]?-1:i;
    }
    paint();
  });
  const cancel=(e)=>{ if(pointer?.id===e.pointerId) { pointer=null; paint(); } };
  canvas.addEventListener("pointercancel",cancel);
  canvas.addEventListener("lostpointercapture",cancel);
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden) { pointer=null; save(); if(!modal&&screen!=="home") open("pause"); }
    else paint();
  });
  window.addEventListener("pagehide",save);
  setInterval(()=>{ if(screen!=="home") paint(); },250);
  paint();
})();
