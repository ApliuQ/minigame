(function (S) {
  "use strict";
  const W=390,H=820;
  const tones=[
    ["#f5a1ae","#d74d74","#8f385a"],["#b8e9b4","#6cb98e","#3e7b70"],["#fbda95","#df9f4e","#98673d"],
    ["#d8abef","#a16ec7","#6b4b93"],["#a8d9f3","#6699d5","#416094"],["#ffc48d","#ed875a","#a94849"],
  ];
  function box(c,x,y,w,h,r,fill,border) {
    c.beginPath(); c.roundRect(x,y,w,h,r);
    if (fill) { c.fillStyle=fill; c.fill(); }
    if (border) { c.lineWidth=1; c.strokeStyle=border; c.stroke(); }
  }
  function oval(c,x,y,a,b,ink,angle=0) {
    c.beginPath(); c.ellipse(x,y,a,b,angle,0,6.284); c.fillStyle=ink; c.fill();
  }
  function line(c,points,ink,w=1) {
    c.beginPath(); c.moveTo(...points[0]); for (const p of points.slice(1)) c.lineTo(...p);
    c.strokeStyle=ink; c.lineWidth=w; c.lineJoin="round"; c.lineCap="round"; c.stroke();
  }
  function poly(c,points,ink) {
    c.beginPath(); c.moveTo(...points[0]); for (const p of points.slice(1)) c.lineTo(...p);
    c.closePath(); c.fillStyle=ink; c.fill();
  }
  function candy(c,p,x,y,scale=1) {
    if (!p||scale<=0) return;
    c.save(); c.translate(x,y); c.scale(scale,scale);
    oval(c,0,13,16,4,"#37253f48");
    if (p.s==="cherry") {
      line(c,[[-9,2],[0,-12],[6,-10],[8,2]],"#549e7a",2.5);
      oval(c,2,-12,6,3,"#98cc91",-.3);
      oval(c,-8,6,8,8,"#cf4569"); oval(c,8,6,8,8,"#e75467");
      oval(c,-10,3,3,2,"#ffc2b6"); oval(c,6,3,3,2,"#ffccbd");
    } else if (p.s==="rainbow") {
      oval(c,0,1,17,16,"#513e68");
      for (let i=0;i<6;i++) {
        const a=i*1.047; oval(c,Math.cos(a)*10,Math.sin(a)*9,4.1,4.1,tones[i][0]);
      }
      poly(c,[[0,-7],[2,-2],[7,0],[2,2],[0,7],[-2,2],[-7,0],[-2,-2]],"#fff0ca");
    } else {
      const [hi,mid,lo]=tones[p.c],grad=c.createLinearGradient(0,-15,0,17);
      grad.addColorStop(0,hi); grad.addColorStop(.62,mid); grad.addColorStop(1,lo);
      if (p.c===0) {
        box(c,-15,-12,30,28,10,lo); box(c,-14,-15,28,27,10,grad);
        poly(c,[[-8,-8],[-2,-11],[5,-9],[9,-3],[0,8],[-8,0]],"#dd5576");
        oval(c,-4,-4,1,1,"#ffe2c4"); oval(c,3,-2,1,1,"#ffe2c4");
      } else if (p.c===1) {
        poly(c,[[-17,-4],[-22,-11],[-23,10],[-16,8],[16,8],[23,10],[22,-11],[17,-4]],hi);
        oval(c,0,1,17,13,grad); line(c,[[-7,-7],[-3,-2],[-3,6]],"#edffd4bb",2);
      } else if (p.c===2) {
        const pts=Array.from({ length:18 },(_,i)=>{ const a=i*Math.PI/9,r=i%2?15.1:17; return [Math.cos(a)*r,Math.sin(a)*r]; });
        poly(c,pts,grad);
        for (const [a,b] of [[-6,-4],[3,-7],[6,3],[-3,5]]) oval(c,a,b,1.8,1.5,lo);
      } else if (p.c===3) {
        poly(c,[[0,-17],[17,-5],[13,10],[0,17],[-14,11],[-17,-5]],grad);
        poly(c,[[0,-13],[10,-5],[0,1],[-10,-5]],"#f9dffc93");
      } else if (p.c===4) {
        oval(c,0,1,16,15,grad); oval(c,-5,-6,6,3,"#e7f1ffb4",-.35);
        for (let i=0;i<3;i++) oval(c,2+i*4,5-i*2,1.25,1.25,"#cae5fe");
      } else {
        box(c,-15,-14,30,29,9,grad); box(c,-10,-9,20,18,5,"#ffd19f83");
        line(c,[[-6,5],[5,-5]],"#fff1be90",1.6);
      }
      if (p.s==="h"||p.s==="v") {
        c.save(); if (p.s==="v") c.rotate(Math.PI/2);
        for (const y of [-6,0,6]) line(c,[[-12,y],[12,y]],"#fff3d6e8",2.25); c.restore();
      } else if (p.s==="pack") {
        line(c,[[-13,-1],[13,-1]],"#fff1d4",3); line(c,[[0,-13],[0,13]],"#fff1d4",3);
        oval(c,-4,-5,5,2.8,"#fff1d4",.55); oval(c,4,-5,5,2.8,"#fff1d4",-.55);
      }
    }
    c.restore();
  }
  function backdrop(c,zone=0) {
    const g=c.createLinearGradient(0,0,0,H);
    g.addColorStop(0,["#f4cdbc","#cfe6c8","#efd7a7","#e4c2b5","#e3cafa"][zone]);
    g.addColorStop(.61,"#fae9d1"); g.addColorStop(1,"#dfbad2");
    c.fillStyle=g; c.fillRect(0,0,W,H);
    for (let i=0;i<55;i++) {
      const x=(i*157+19)%W,y=(i*97+i*i*7)%H;
      if (i%4) oval(c,x,y,2.05,2.05,"#fff9e589");
      else poly(c,[[x-4,y],[x,y-6],[x+4,y],[x,y+6]],"#fff9e5a5");
    }
    for (let i=0;i<4;i++) {
      oval(c,i*142-18,831,112,119,i%2?"#d89ec563":"#b891c458");
      oval(c,i*142-29,784,15,23,"#fff1db53",-.3);
    }
  }
  function ground(c,g,x,y,cell,alt) {
    box(c,x+1,y+1,cell-2,cell-2,8,alt?"#68495e":"#765367");
    if (g.jelly) {
      box(c,x+3,y+3,cell-6,cell-6,9,g.jelly===2?"#bf78ac":"#a472a7","#ecb7e5");
      if (g.jelly===2) box(c,x+6,y+6,cell-12,cell-12,7,null,"#f6c8d8");
    }
    if (g.choc) {
      box(c,x+3,y+3,cell-6,cell-6,8,"#553643","#c69586");
      for (const a of [0,1]) for (const b of [0,1]) box(c,x+7+a*15,y+7+b*15,13,13,3,"#89594f","#b27a5f");
    }
  }
  function ice(c,n,x,y,cell) {
    if (!n) return;
    box(c,x+2,y+2,cell-4,cell-4,7,n===2?"#a7e9f37c":"#c6f3f347","#cbf4f5");
    line(c,[[x+8,y+4],[x+14,y+15],[x+9,y+21]],"#e2f9fc",1.25);
    line(c,[[x+cell-3,y+cell-12],[x+cell-14,y+cell-15],[x+cell-19,y+cell-9]],"#d1f1fb",1.25);
  }
  globalThis.CandyArt={ box,oval,line,poly,candy,backdrop,ground,ice,W,H };
})(globalThis.CandyMatch);
