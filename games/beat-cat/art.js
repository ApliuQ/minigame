(function (g) {
  "use strict";
  function box(c,x,y,w,h,r,fill,stroke,width=1) {
    c.beginPath(); c.roundRect(x,y,w,h,r);
    if(fill) { c.fillStyle=fill; c.fill(); }
    if(stroke) { c.lineWidth=width; c.strokeStyle=stroke; c.stroke(); }
  }
  function oval(c,x,y,rx,ry,fill) {
    c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2); c.fillStyle=fill; c.fill();
  }
  function line(c,points,color,width=2,fill=false) {
    c.beginPath(); points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    if(fill) { c.closePath(); c.fillStyle=color; c.fill(); }
    else { c.lineWidth=width; c.lineCap="round"; c.lineJoin="round"; c.strokeStyle=color; c.stroke(); }
  }
  function star(c,x,y,r,color) {
    line(c,[[x-r,y],[x-r*.24,y-r*.24],[x,y-r],[x+r*.24,y-r*.24],
      [x+r,y],[x+r*.24,y+r*.24],[x,y+r],[x-r*.24,y+r*.24]],color,1,true);
  }
  function cat(c,x,y,s,tilt,accent="#ffadad",pose=0) {
    c.save(); c.translate(x,y); c.scale(s,s);
    oval(c,0,36,46,6,"#14122866");
    c.rotate(tilt*.16);
    line(c,[[25,25],[45,22],[53,10],[50,3]],"#a2699c",9);
    oval(c,0,21,26,18,"#ffd5a9");
    oval(c,pose===1?-33:-22,24-tilt*9-(pose%2?23:0),13,6,"#f4ae9e");
    oval(c,pose===2?35:23,22+tilt*9-(pose>=2?24:0),13,6,"#f4ae9e");
    line(c,[[-36,-9],[-33,-37],[-11,-22],[13,-22],[35,-37],[35,-9]],"#ffd5a9",1,true);
    line(c,[[-31,-15],[-30,-30],[-17,-20]],accent,1,true);
    line(c,[[32,-15],[32,-30],[19,-20]],accent,1,true);
    oval(c,0,-3,39,26,"#ffe0ae");
    line(c,[[-12,-26],[-10,-20],[-6,-24],[-4,-17]],"#ca8b79",3);
    line(c,[[2,-25],[4,-16]],"#ca8b79",3);
    oval(c,-16,-2,3.4,5,"#402c4e"); oval(c,16,-2,3.4,5,"#402c4e");
    oval(c,0,4,4,2.5,"#b56678");
    line(c,[[-6,9],[-3,11],[0,7],[3,11],[6,9]],"#704361",1.4);
    oval(c,-25,6,6,2.5,accent); oval(c,25,6,6,2.5,accent);
    box(c,-40,-11,7,15,3,"#65557f"); box(c,33,-11,7,15,3,"#65557f");
    c.restore();
  }
  function backdrop(c,color,pulse) {
    const sky=c.createLinearGradient(0,0,390,820);
    sky.addColorStop(0,"#231941"); sky.addColorStop(.6,"#34264e"); sky.addColorStop(1,"#191935");
    box(c,0,0,390,820,0,sky);
    c.save(); c.globalAlpha=.12+.11*pulse;
    oval(c,196,202,152+11*pulse,119+7*pulse,color);
    c.globalAlpha=.07; oval(c,193,202,180,153,color); c.restore();
    for(let i=0;i<36;i++) {
      const x=(i*73+21)%387,y=(i*59+31)%778;
      if(i%5===0) star(c,x,y,3+i%4,"#eed0e5aa");
      else oval(c,x,y,1,1,"#fff3dd59");
    }
  }
  g.BeatCatArt={box,oval,line,star,cat,backdrop};
})(globalThis);
