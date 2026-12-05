(function () {
  "use strict";
  function box(c,x,y,w,h,r,fill,stroke) {
    c.beginPath(); c.roundRect(x,y,w,h,r);
    c.fillStyle=fill; c.fill();
    if(stroke) { c.strokeStyle=stroke; c.lineWidth=1; c.stroke(); }
  }
  function line(c,points,color,width=1) {
    c.beginPath();
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    c.strokeStyle=color; c.lineWidth=width; c.lineCap="round"; c.lineJoin="round"; c.stroke();
  }
  function dot(c,x,y,r,fill) {
    c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fillStyle=fill; c.fill();
  }
  function car(c,x,y,length,color,angle=0,{selected=false,scale=1}={}) {
    c.save(); c.translate(x,y); c.rotate(angle); c.scale(scale,scale);
    const w=length-10,h=35,left=-w/2;
    box(c,left+2,-12,w+1,h,10,"#182c34");
    for(const a of [left+11,-left-24]) for(const b of [-19,13]) box(c,a,b,13,7,3,"#152b32");
    if(selected) box(c,left-3,-20,w+6,h+6,11,"#fff0b1");
    box(c,left,-18,w,h,10,color,"#102932");
    box(c,left+5,-14,w-10,h-8,8,"#203845");
    box(c,left+9,-13,w-22,h-10,7,color);
    const cab=left+(w>110?w-37:w*.65);
    box(c,cab-10,-11,19,22,5,"#254753");
    line(c,[[cab-6,-8],[cab+4,-8],[cab+7,-5]],"#6c9aa0",1.5);
    if(w>110) {
      box(c,left+8,-13,w-58,26,5,"#f5e6bb");
      for(let i=left+19;i<left+w-55;i+=10) line(c,[[i,-9],[i,9]],"#ba9c79",1);
    } else {
      box(c,left+10,-10,12,20,5,"#345965");
      line(c,[[left+28,-9],[cab-14,-9]],"#fff0c4",2);
    }
    for(const a of [-10,9]) {
      box(c,-left-6,a,4,5,2,"#fff0ad");
      box(c,left+2,a,4,5,2,"#d35058");
    }
    c.restore();
  }
  function arrow(c,x,y,angle,color,scale=1) {
    c.save(); c.translate(x,y); c.rotate(angle); c.scale(scale,scale);
    line(c,[[-8,0],[8,0],[2,-5]],color,2);
    line(c,[[8,0],[2,5]],color,2); c.restore();
  }
  function person(c,x,y,phase) {
    dot(c,x,y+5,7,"#203941");
    line(c,[[x-3,y+4],[x-3+Math.sin(phase*30)*4,y+8]],"#192e38",2);
    line(c,[[x+3,y+4],[x+3-Math.sin(phase*30)*4,y+8]],"#192e38",2);
    box(c,x-5,y-5,10,12,4,"#ef856a");
    dot(c,x,y-6,4,"#fad394");
  }
  function tree(c,x,y,r) {
    dot(c,x+4,y+6,r,"#203b43"); dot(c,x,y,r,"#569a7d"); dot(c,x-3,y-4,r*.71,"#87bb88");
  }
  function cone(c,x,y) {
    box(c,x-9,y+4,18,5,2,"#263d45");
    c.beginPath(); c.moveTo(x,y-11); c.lineTo(x+7,y+5); c.lineTo(x-7,y+5); c.closePath(); c.fillStyle="#ee9761"; c.fill();
    line(c,[[x-4,y],[x+4,y]],"#fff0c1",2);
  }
  function burst(c,x,y,t,color) {
    c.save(); c.globalAlpha=1-t;
    for(let a=0;a<8;a++) {
      const angle=a*Math.PI/4+t*.25,r=10+t*38;
      const xx=Math.cos(angle),yy=Math.sin(angle);
      line(c,[[x+xx*r,y+yy*r],[x+xx*(r+8),y+yy*(r+8)]],color,2);
    }
    c.restore();
  }
  globalThis.CarEscapeArt={box,line,dot,car,arrow,person,tree,cone,burst};
})();
