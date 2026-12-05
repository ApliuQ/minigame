(function (g) {
  "use strict";
  const COLS=7,ROWS=9,CAP=36,REFILL=300_000,COOLDOWN=900,DAY=86_400_000,DAILY=12,CHEST=16,AID=4;
  const chains=[
    ["园艺","#648a51","种子 幼芽 香草 盆栽 菜篮 藤架 果树 温室"],
    ["烘焙","#bb794a","面粉 面团 饼干 小蛋糕 果酱派 吐司篮 千层塔 庄园蛋糕"],
    ["工具","#527b91","螺帽 扳手 小锤 工具带 木工箱 台钳 工作台 修缮工坊"],
    ["花艺","#a96279","花瓣 花枝 花束 花瓶 花环 花墙 拱门 花艺展"],
    ["茶具","#8672ad","茶叶 茶包 茶匙 茶杯 茶壶 茶托盘 茶具组 下午茶席"],
    ["宠物用品","#ab794d","毛球 玩具铃 狗饼干 食盆 软垫 猫爬架 宠物窝 宠物乐园"],
  ].map(([name,color,names])=>({name,color,names:names.split(" ")}));
  const npcs=["奶奶","邮差","小猫"];
  const tasks=[
    ["香草门廊","门口有香草味了，欢迎回家。",0,2,1,2],
    ["早茶长椅","这下送完信，有地方坐坐了。",2,2,4,3],
    ["花径围栏","喵！我会沿着花走，不踩泥。",3,3,5,3],
    ["厨房窗台","开窗吹一吹，烤香就飘出去了。",1,3,0,4],
    ["午后茶桌","茶已经泡好，信可以晚点拆。",4,4,3,4],
    ["小猫角落","这张坐垫归我，旁边那张给你。",5,4,2,5],
    ["修补工具棚","总算不用在厨房找锤子了。",2,5,0,5],
    ["藤下野餐","把派端出来，在藤架下面吃吧。",1,5,4,5],
    ["花边浅池","水里倒映着花，像两座花园。",3,6,5,5],
    ["果园小桥","沿这座桥走，就能闻到果香。",0,6,2,6],
    ["日落露台","留一盏灯，等最后一班邮车。",4,6,1,7],
    ["动物小院","猫窝旁边也给小狗留了位置。",5,7,3,6],
    ["绿玻璃温室","下雨也没关系，里面总是春天。",0,8,4,7],
    ["手作暖房","忙了一天，正好一起分蛋糕。",2,8,1,7],
    ["庄园庆典","不是恢复成原样，是我们一起造了新家。",3,8,5,8],
  ].map(([name,line,a,b,c,d],id)=>({name,line,items:[a*8+b,c*8+d],npcs:[npcs[id%3],npcs[(id+1)%3]]}));
  const valid=(n)=>Number.isInteger(n)&&n>=1&&n<=48;
  const chain=(n)=>Math.floor((n-1)/8),level=(n)=>(n-1)%8+1;
  const item=(n)=>chains[chain(n)].names[level(n)-1];
  const slot=(i,n)=>Number.isInteger(i)&&i>=0&&i<n;
  const range=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
  function create(now) {
    const board=Array(COLS*ROWS).fill(0);
    board[16]=board[17]=1; board[24]=board[25]=9;
    return {board,bag:[],slots:6,energy:CAP,stamp:now,coins:0,stars:0,done:0,
      delivered:[false,false],ready:Array(6).fill(0),daily:-1,chests:0,mute:false,aidUsed:false};
  }
  function load(raw,now) {
    const s=create(now);
    if (!raw||!Array.isArray(raw.board)||raw.board.length!==s.board.length||
        !raw.board.every((v)=>v===0||valid(v))||!range(raw.done,tasks.length)) return s;
    s.board=raw.board.slice();
    for (const [key,max] of [["done",15],["coins",1e8],["energy",Number.MAX_SAFE_INTEGER],["stamp",Number.MAX_SAFE_INTEGER],["chests",5]]) {
      if (range(raw[key],max)) s[key]=raw[key];
    }
    if (range(raw.slots,12)&&raw.slots>=6) s.slots=raw.slots;
    if (Array.isArray(raw.bag)) s.bag=raw.bag.filter(valid).slice(0,s.slots);
    if (Array.isArray(raw.delivered)&&raw.delivered.length===2) s.delivered=raw.delivered.map((v)=>v===true);
    s.stars=s.delivered.filter(Boolean).length;
    if (Array.isArray(raw.ready)&&raw.ready.length===6) s.ready=raw.ready.map((v)=>range(v,now+COOLDOWN)?v:0);
    if (range(raw.daily,Math.floor(now/DAY))) s.daily=raw.daily;
    s.mute=raw.mute===true;
    s.aidUsed=raw.aidUsed===true;
    return s;
  }
  function sync(s,now) {
    if (s.stamp>now) s.stamp=now;
    if (s.energy>=CAP) { s.stamp=now; return; }
    const units=Math.floor((now-s.stamp)/REFILL);
    s.energy=Math.min(CAP,s.energy+units);
    s.stamp=s.energy===CAP?now:s.stamp+units*REFILL;
  }
  function generate(s,c,now) {
    if (!slot(c,chains.length)) return {error:"没有这个生成器"};
    sync(s,now);
    const at=s.board.indexOf(0);
    if (at<0) return {error:"棋盘满了 · 合成、出售或存入背包"};
    if (!s.energy) return {error:"体力不足 · 歇一会儿，离线也恢复"};
    if (now<s.ready[c]) return {error:"生成器正在休息"};
    s.energy--; s.ready[c]=now+COOLDOWN; s.board[at]=c*8+1;
    return {at,value:s.board[at]};
  }
  const canMerge=(a,b)=>a>0&&a===b&&level(a)<8;
  function move(s,a,b) {
    if (!slot(a,s.board.length)||!slot(b,s.board.length)||a===b||!s.board[a]) return null;
    const value=s.board[a],target=s.board[b];
    if (canMerge(value,target)) {
      s.board[b]++; s.board[a]=0;
      return {at:b,value:s.board[b],merged:true};
    }
    s.board[a]=target; s.board[b]=value;
    return {at:b,value};
  }
  function hint(s) {
    const seen=new Map();
    for (let i=0;i<s.board.length;i++) {
      const n=s.board[i];
      if (!n||level(n)===8) continue;
      if (seen.has(n)) return [seen.get(n),i];
      seen.set(n,i);
    }
    return [];
  }
  const canAid=(s)=>!s.aidUsed&&s.energy===0&&!hint(s).length;
  function aid(s,now) {
    sync(s,now);
    if (!canAid(s)) return false;
    s.aidUsed=true; s.energy=AID; return true;
  }
  function orderGap(s,n) {
    let best=0;
    for (const v of [...s.board,...s.bag]) {
      if(v&&chain(v)===chain(n)&&level(v)<=level(n)) best=Math.max(best,level(v));
    }
    return level(n)-best;
  }
  function stash(s,i) {
    if (!slot(i,s.board.length)||!s.board[i]||s.bag.length>=s.slots) return false;
    s.bag.push(s.board[i]); s.board[i]=0;
    return true;
  }
  function take(s,i) {
    const at=s.board.indexOf(0);
    if (at<0||!slot(i,s.bag.length)) return false;
    s.board[at]=s.bag.splice(i,1)[0]; return true;
  }
  const price=(n)=>2**(level(n)-1);
  function sell(s,i) {
    if (!slot(i,s.board.length)||!s.board[i]) return false;
    s.coins+=price(s.board[i]); s.board[i]=0; return true;
  }
  const bagPrice=(s)=>25+(s.slots-6)*20;
  function expand(s) {
    const cost=bagPrice(s);
    if (s.slots>=12||s.coins<cost) return false;
    s.coins-=cost; s.slots++; return true;
  }
  function deliver(s,i) {
    if (!slot(i,2)||s.delivered[i]||!tasks[s.done]) return false;
    const n=tasks[s.done].items[i],at=s.board.indexOf(n);
    if (at<0) return false;
    s.board[at]=0; s.delivered[i]=true; s.stars++; s.coins+=10+6*level(n);
    return true;
  }
  function repair(s) {
    if (s.stars!==2||!tasks[s.done]) return null;
    const task=tasks[s.done++];
    s.stars=0; s.delivered=[false,false];
    if (s.done%3===0) s.chests++;
    return task;
  }
  function daily(s,now) {
    const day=Math.floor(now/DAY);
    if (day<=s.daily) return false;
    sync(s,now); s.daily=day; s.energy+=DAILY; s.coins+=18;
    return true;
  }
  function chest(s,now) {
    if (!s.chests) return false;
    sync(s,now); s.chests--; s.energy+=CHEST; s.coins+=30;
    return true;
  }
  g.MergeManor={COLS,ROWS,CAP,REFILL,COOLDOWN,DAY,DAILY,CHEST,AID,chains,tasks,chain,level,item,create,load,sync,
    generate,canMerge,move,hint,canAid,aid,orderGap,stash,take,price,sell,bagPrice,expand,deliver,repair,daily,chest};
})(globalThis);
