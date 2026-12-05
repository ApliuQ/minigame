(function () {
  "use strict";
  function box(c,x,y,w,h,r,fill,edge) {
    c.beginPath(); c.roundRect(x,y,w,h,r);
    if (fill) { c.fillStyle=fill; c.fill(); }
    if (edge) { c.strokeStyle=edge; c.lineWidth=1; c.stroke(); }
  }
  function oval(c,x,y,rx,ry,fill,edge) {
    c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2); c.fillStyle=fill; c.fill();
    if (edge) { c.strokeStyle=edge; c.lineWidth=1.4; c.stroke(); }
  }
  function poly(c,pts,fill,edge) {
    c.beginPath(); c.moveTo(...pts[0]); for (const p of pts.slice(1)) c.lineTo(...p); c.closePath();
    c.fillStyle=fill; c.fill();
    if (edge) { c.strokeStyle=edge; c.lineWidth=1.3; c.stroke(); }
  }
  function stroke(c,pts,color,width,dash) {
    if (pts.length<2) return;
    c.beginPath(); c.moveTo(...pts[0]); for (const p of pts.slice(1)) c.lineTo(...p);
    c.lineCap="round"; c.lineJoin="round"; c.strokeStyle=color; c.lineWidth=width;
    if (dash) c.setLineDash(dash); c.stroke(); if (dash) c.setLineDash([]);
  }
  function dog(c,x,y,scale,mood,now) {
    c.save(); c.translate(x,y); c.scale(scale,scale);
    const line="#7e4b3a",fur="#efaf65";
    oval(c,0,13,17,4,"#46574a24");
    poly(c,[[-14,-4],[-15,-15],[-13,-22],[-6,-19],[-3,-13],[6,-13],[11,-22],[15,-21],[17,-15],[15,-3]],fur,line);
    poly(c,[[-13,-14],[-12,-19],[-7,-15]],"#d78378"); poly(c,[[8,-15],[13,-19],[14,-13]],"#d78378");
    oval(c,0,-1,17,15,fur,line);
    oval(c,-8,5,9,7,"#fff0cd"); oval(c,7,5,9,7,"#fff0cd");
    oval(c,0,2,5.5,4.4,"#fff0cd"); oval(c,0,0,3.7,2.4,"#54393a");
    const happy=mood==="won"||mood==="proud",sad=mood==="lost",blink=!happy&&!sad&&now%3850>3680;
    if (happy || blink) {
      stroke(c,[[-10,-4],[-7,-7],[-4,-4]],line,1.6); stroke(c,[[4,-4],[7,-7],[10,-4]],line,1.6);
    } else {
      oval(c,-7,-4,1.65,sad?1.6:2.7,"#493237"); oval(c,7,-4,1.65,sad?1.6:2.7,"#493237");
      if (sad || mood==="scared") {
        stroke(c,[[-11,-10],[-5,-8]],line,1.4); stroke(c,[[5,-8],[11,-10]],line,1.4);
      }
    }
    if (mood==="won") { oval(c,0,6,4.8,4.5,"#623136"); oval(c,0,8,3.3,4.5,"#ee8b8c"); }
    else if (sad) {
      stroke(c,[[-4,7],[0,4],[4,7]],line,1.5);
      oval(c,-10,3+now%840/220,2.2,4.1,"#79c9f2"); oval(c,10,4,2.2,4.2,"#79c9f2");
    } else if (happy) stroke(c,[[-4,4],[0,7],[4,4]],line,1.4);
    else oval(c,0,6,2.2,2.6,"#754946");
    oval(c,-12,3,2.8,1.6,"#e98881"); oval(c,12,3,2.8,1.6,"#e98881");
    c.restore();
  }
  function bee(c,x,y,dir,now,scale=1) {
    c.save(); c.translate(x,y); c.scale(dir*scale,scale);
    const flutter=3+Math.sin(now/23)*1.7;
    oval(c,-2,-5,3.7,flutter,"#fffdf8d9"); oval(c,2,-4,3.2,flutter,"#fffdf8ce");
    poly(c,[[-7,0],[-4,-1],[-4,2]],"#66413d");
    oval(c,0,0,5.8,3.9,"#fac45e","#835546");
    stroke(c,[[-2,-3],[-2,3]],"#89634b",1.65); oval(c,2.7,-.7,.8,1,"#553843");
    c.restore();
  }
  function hive(c,x,y) {
    stroke(c,[[x+2,y-35],[x,y-22]],"#95705c",3);
    for (const [d,r] of [[15,12],[8,18],[1,21],[-6,18],[-13,13]]) {
      oval(c,x,y+d,r,8,"#f9c078","#ab714d");
      stroke(c,[[x-r*.38,y+d-3],[x+r*.12,y+d-4]],"#ffe2a0",1.7);
    }
    oval(c,x+3,y+4,6.3,5.2,"#7a4c40");
  }
  function meadow(c,group) {
    const g=c.createLinearGradient(0,153,0,670);
    const sky=["#bdddcb","#c2dfe4","#c6ddca","#d8ddc0","#d6d1e9","#eac7ab"];
    g.addColorStop(0,sky[group]); g.addColorStop(1,group===5?"#f7d8b1":"#f0ebc7");
    box(c,18,155,354,512,18,g);
    c.save(); c.beginPath(); c.roundRect(18,155,354,512,18); c.clip();
    oval(c,304,224,38,38,"#fff2cbaa"); oval(c,304,224,25,25,"#fff4ce");
    for (const [x,y,k] of [[63,238,.78],[267,334,1],[43,411,.86]]) {
      oval(c,x-15*k,y,28*k,8*k,"#fff9e98d"); oval(c,x+10*k,y-3*k,27*k,11*k,"#fff9e982");
    }
    poly(c,[[0,518],[64,465],[149,508],[206,461],[280,506],[390,461],[390,671],[0,671]],"#97b29856");
    poly(c,[[0,589],[101,523],[158,556],[270,524],[390,582],[390,671],[0,671]],"#a4b88d66");
    for (let i=0;i<46;i++) {
      const x=18+(i*87+i*i*13)%354,y=453+(i*35+i*i*7)%214;
      stroke(c,[[x-2,y-4],[x,y],[x+3,y-5]],"#5a8d7249",1.3);
      if (i%5===0) oval(c,x+3,y-6,2.5,2.5,i%2?"#f6eaa5":"#f5cac1");
    }
    c.restore();
  }
  function terrain(c,b) {
    if (b.kind==="boundary"||b.kind==="dog"||b.kind==="ink") return;
    const w=b.wide,h=b.high;
    c.save(); c.translate(b.x,b.y); c.rotate(b.angle);
    if (b.kind==="earth"||b.kind==="ramp") {
      box(c,-w/2,-h/2,w,h,Math.min(6,h/3),"#a68266","#806b54");
      box(c,-w/2,-h/2,w,Math.min(10,h),4,"#7f9a68","#687f5c");
      if (w>26) for (let x=-w/2+12;x<w/2-8;x+=28) oval(c,x,Math.min(5,h/5),3,1.5,"#785f52aa");
      else for (let y=-h/2+14;y<h/2-8;y+=16) oval(c,-1,y,3,1.8,"#785f52aa");
    } else if (b.kind==="crate") {
      box(c,-w/2,-h/2,w,h,4,"#d69f69","#875846");
      box(c,-w/2+4,-h/2+4,w-8,h-8,2,"#bf8a5e","#875846");
      stroke(c,[[-w/2+7,h/2-7],[w/2-7,-h/2+7]],"#f0c392",3);
    } else if (b.kind==="spring") {
      stroke(c,[[-w/3,h/2],[-w/3,-1],[w/3,1],[w/3,-h/2]],"#79558b",3);
      box(c,-w/2,-h/2,w,5,2,"#c390c7","#79558b");
      box(c,-w/2,h/2-4,w,5,2,"#af79bb");
    } else if (b.kind==="seesaw") {
      box(c,-w/2,-h/2,w,h,5,"#d6ab7d","#875846");
      oval(c,0,0,4,4,"#ffe1a8","#875846");
    } else if (b.kind==="bomb") {
      box(c,-w/2,-h/2,w,h,5,b.fuse?"#ef705a":"#bd735a","#764857");
      box(c,-w/2,-4,w,8,2,"#704d61"); oval(c,0,0,2.5,2.5,"#ffe39b");
    }
    c.restore();
  }
  function hazard(c,f,now) {
    const { x,y,w,h,kind }=f;
    if (kind==="spikes") {
      for (let i=0;i<w;i+=10) poly(c,[[x+i,y+h],[x+i+5,y],[x+Math.min(w,i+10),y+h]],"#828aa0","#646982");
      return;
    }
    box(c,x,y,w,h,7,kind==="lava"?"#df9275":"#80c1cb");
    for (let j=0;j<4;j++) {
      const a=x+18+(j*91)%Math.max(19,w-25),u=y+6+j*4+Math.sin(now/400+j)*2;
      if (u<y+h) stroke(c,[[a,u],[a+6,u-2],[a+13,u]],kind==="lava"?"#ffd09a":"#dcf1e7",1.7);
    }
  }
  function feature(c,f,now) {
    const { x,y,w,h,kind }=f;
    if (kind==="fan") {
      if (now) for (let i=0;i<4;i++) {
        const a=x+(i%2?1:-1)*(17+i*3),b=y-((now/26+i*24)%107)-16;
        stroke(c,[[a,b],[a+1,b-10]],"#eaffefb0",1.8);
      }
      box(c,x-w/2,y-h/2,w,h,6,"#7ba5a3","#567c80");
      oval(c,x,y,8,8,"#bfe2d6","#5f8b90");
      const t=now/130;
      for (let i=0;i<3;i++) stroke(c,[[x,y],[x+6*Math.cos(t+i*2.094),y+6*Math.sin(t+i*2.094)]],"#729d9c",1.8);
    } else {
      const color=kind==="portalA"?"#a386ca":"#69a9b8";
      oval(c,x,y,15,22,color,"#fff0f2"); oval(c,x,y,9,16,"#494564");
      stroke(c,[[x+5,y-12],[x+1,y-14],[x-4,y-8]],"#fff5e9",1.5);
    }
  }
  globalThis.DogeArt={ box,oval,poly,stroke,dog,bee,hive,meadow,terrain,hazard,feature };
})();
