(function (D) {
  "use strict";
  const { W,H }=D;
  function box(c,x,y,w,h,r,fill,stroke) {
    c.beginPath(); c.roundRect(x,y,w,h,r);
    if (fill) { c.fillStyle=fill; c.fill(); }
    if (stroke) { c.strokeStyle=stroke; c.lineWidth=1; c.stroke(); }
  }
  function oval(c,x,y,a,b,color,turn=0) {
    c.beginPath(); c.ellipse(x,y,a,b,turn,0,Math.PI*2); c.fillStyle=color; c.fill();
  }
  function poly(c,points,color) {
    c.beginPath(); c.moveTo(...points[0]); for (let i=1;i<points.length;i++) c.lineTo(...points[i]);
    c.closePath(); c.fillStyle=color; c.fill();
  }
  function line(c,points,color,w=1) {
    c.beginPath(); c.moveTo(...points[0]); for (let i=1;i<points.length;i++) c.lineTo(...points[i]);
    c.lineJoin="round"; c.lineCap="round"; c.strokeStyle=color; c.lineWidth=w; c.stroke();
  }
  function fish(c,s,x,y,dir=1,k=1,wave=0,turn=0) {
    c.save(); c.translate(x,y); c.rotate(turn); c.scale(k*dir,k);
    const n=s.form;
    if (n===8) {
      for (let i=-2;i<=2;i++) line(c,[[i*5,0],[i*5+Math.sin(wave+i)*4,10],[i*5+Math.cos(wave+i)*4,18]],"#dcb0db",1.6);
      oval(c,0,-3,15,10,s.color); oval(c,-4,-6,8,4,"#fbdfed8a");
    } else if (n===9) {
      box(c,-15,-8,30,21,4,"#9d5f5c","#f7cf89");
      box(c,-16,-11,32,10,4,"#e9a768","#ffe59e"); box(c,-4,-3,8,11,2,"#ffe19b","#8d5e48");
    } else {
      const a=[15,16,12,19,18,13,22,23][n],b=[7,11,11,7,10,9,8,12][n];
      const tw=Math.sin(wave)*3;
      poly(c,[[-a+5,0],[-a-8,-b*.87+tw],[-a-6,0],[-a-8,b*.84+tw]],s.color);
      if (n!==2) poly(c,[[-a*.58,-b*.53],[-a*.3,-b-5],[a*.37,-b*.67]],s.color);
      oval(c,0,0,a,b,s.color);
      oval(c,1,b*.4,a*.77,b*.36,"#3d536044");
      oval(c,2,-b*.37,a*.67,b*.26,"#fff1cc64");
      if (n===1 || n===3 || n===6) {
        for (let i=0;i<3;i++) line(c,[[-a*.65+i*6,-b*.53],[-a*.55+i*6,0],[-a*.65+i*6,b*.44]],"#394d666b",1.5);
      } else if (n===2||n===7) {
        for (let i=0;i<5;i++) oval(c,-a*.56+i*a*.19,Math.cos(i*3.1)*b*.38,1.55,1.55,"#6d528388");
      }
      oval(c,a*.55,-b*.17,3.2,3.1,"#fff7dc"); oval(c,a*.62,-b*.16,1.72,1.9,"#293347");
      if (s.rarity===2) {
        poly(c,[[0,-b-4],[-2,-b-8],[-5,-b-9],[-2,-b-11],[0,-b-15],[2,-b-11],[5,-b-9],[2,-b-8]],"#f8e3a2");
      }
    }
    c.restore();
  }
  function boat(c,x,y,t,k=1) {
    c.save(); c.translate(x,y+Math.sin(t*2)*3); c.scale(k,k);
    poly(c,[[-81,0],[77,0],[58,21],[-62,21]],"#eb8c70");
    poly(c,[[-72,11],[67,11],[58,21],[-62,21]],"#aa5961");
    box(c,-69,-31,61,30,8,"#fff0c5","#406a70");
    box(c,-54,-23,19,14,3,"#6dadae"); box(c,-30,-23,14,14,3,"#6dadae");
    line(c,[[3,0],[22,-24],[72,-42]],"#3c6066",4);
    line(c,[[72,-42],[72,-20]],"#f0e2b0",1); oval(c,72,-19,3,3,"#ef9a6b");
    c.restore();
  }
  function horizon(c,region,t,y=640) {
    const s=c.createLinearGradient(0,0,0,y); s.addColorStop(0,"#203c59"); s.addColorStop(.58,region.bright); s.addColorStop(1,"#fee2ac");
    c.fillStyle=s; c.fillRect(0,0,W,H); oval(c,285,y*.37,51,51,"#ffebba85"); oval(c,285,y*.37,41,41,"#fff2c5");
    for (let i=0;i<7;i++) {
      const x=(69*i+47)%W,py=112+(i*61)%271;
      oval(c,x,py,25+i*1.7,4,"#f6f7da66");
    }
    poly(c,[[0,y-42],[42,y-68],[82,y-51],[126,y-32],[188,y-33],[250,y-12],[0,y+3]],"#688e93");
    const water=c.createLinearGradient(0,y,0,H); water.addColorStop(0,"#2a7880"); water.addColorStop(1,"#16374c");
    c.fillStyle=water; c.fillRect(0,y,W,H-y);
    for (let j=0;j<14;j++) {
      const x=((j*77+t*9*(j%2?1:-1))%460+460)%460-35,py=y+7+j*(H-y)/15;
      line(c,[[x-16,py],[x+10,py],[x+32,py-1]],j%3?"#a1d9c15a":"#f7deaa74",j%3?1.1:2);
    }
    boat(c,150,y+1,t,.76);
  }
  function underwater(c,r) {
    const fade=Math.min(1,r.depth/r.region.bottom),g=c.createLinearGradient(0,0,0,H);
    g.addColorStop(0,r.region.bright); g.addColorStop(.54,r.region.dark); g.addColorStop(1,"#0c172e");
    c.fillStyle=g; c.fillRect(0,0,W,H);
    c.fillStyle=`rgba(7, 15, 39, ${fade*.75})`; c.fillRect(0,0,W,H);
    for (let i=0;i<6;i++) {
      const x=32+i*69+Math.cos(r.t*.37+i)*17;
      poly(c,[[x-18,0],[x+7,0],[x+93,H],[x+21,H]],`rgba(208, 248, 214, ${(.049+i%2*.026)*(1-fade*.84)})`);
    }
    for (let i=0;i<42;i++) {
      const x=((i*71+19)%W)+Math.sin(i+r.t*.8)*6;
      const y=((i*197+r.depth-r.t*(12+i%4*5))%H+H)%H;
      const a=1.1+i%4*.54;
      c.beginPath(); c.arc(x,y,a,0,Math.PI*2); c.strokeStyle=i%5?"#cef5d83b":"#fff0bc68"; c.lineWidth=.75; c.stroke();
    }
    const floor=399+r.region.bottom-r.depth;
    if (floor<H+30) {
      poly(c,[[0,floor+34],[62,floor-17],[142,floor+23],[217,floor+3],[302,floor-9],[W,floor+28],[W,H],[0,H]],"#193149");
      for (let i=0;i<12;i++) {
        const x=(i*79+16)%W,y=floor+16+(i*17)%23;
        line(c,[[x,y],[x+5,y-12],[x+Math.sin(r.t+i)*6,y-30-i%3*7]],i%2?"#425d6e":"#747a85",2.4);
      }
    }
    const surface=399-r.depth;
    if (surface>110) {
      c.save(); c.beginPath(); c.rect(0,0,W,surface+9); c.clip();
      horizon(c,r.region,r.t,surface); c.restore();
    }
    else if (surface>0) {
      c.fillStyle="#95cabc"; c.fillRect(0,0,W,surface); line(c,[[0,surface],[W,surface]],"#c8e6c3",1.1);
    }
    for (const f of r.fish) {
      const y=399+f.d-r.depth;
      if (f.active && y>85 && y<H-30) fish(c,f.spec,f.x,y,f.spec.form>=8?1:f.vx>=0?1:-1,.82,r.t*7+f.wave);
    }
    const top=surface>0?surface-34:0;
    line(c,[[206,top],[r.x+9,(399+top)*.5],[r.x,399]],"#e6eac0bb",1.25);
    oval(c,r.x,398,6.5,6.5,"#fff1ad");
    c.beginPath(); c.moveTo(r.x,399); c.lineTo(r.x,410); c.arc(r.x+5,410,5,Math.PI,0,true);
    c.strokeStyle="#fff2ba"; c.lineWidth=2.4; c.stroke();
    for (let j=0;j<Math.min(8,r.caught.length);j++) {
      const i=r.caught.length-1-j;
      fish(c,r.caught[i],r.x+(j%2?-14:15),416+Math.floor(j/2)*14,j%2?-1:1,.37,r.t*9+j);
    }
  }
  globalThis.FishingArt={ box,oval,poly,line,fish,horizon,underwater };
})(globalThis.DeepFishing);
