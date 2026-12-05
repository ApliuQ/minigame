(function(g) {
  "use strict";
  const palette=["#dbc879","#ebc491","#a4baca","#e9b6be","#cbb5da","#edd1aa"];
  function box(c,x,y,w,h,r,fill,stroke) {
    c.beginPath(); c.roundRect(x,y,w,h,r);
    if (fill) { c.fillStyle=fill; c.fill(); }
    if (stroke) { c.lineWidth=1; c.strokeStyle=stroke; c.stroke(); }
  }
  function oval(c,x,y,rx,ry,fill) {
    c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2); c.fillStyle=fill; c.fill();
  }
  function path(c,points,color,fill=true,width=2) {
    c.beginPath(); points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    if (fill) { c.closePath(); c.fillStyle=color; c.fill(); }
    else { c.strokeStyle=color; c.lineWidth=width; c.lineCap="round"; c.lineJoin="round"; c.stroke(); }
  }
  function token(c,cat,l,x,y,k=1) {
    c.save(); c.translate(x,y); c.scale(k,k);
    const color=g.MergeManor.chains[cat].color,light=palette[cat];
    oval(c,0,9,14,4,"#43302022");
    if (cat===0) {
      if (l===1) { oval(c,0,1,7,9,color); path(c,[[-2,5],[2,-4]],light,false); }
      else {
        path(c,[[0,7],[0,-11]],color,false);
        oval(c,-5,-6,6,4,color); oval(c,6,-11,6,4,"#87aa55");
        if(l>3) path(c,[[-9,1],[9,1],[6,11],[-6,11]],"#b57c52");
        if(l>5) { oval(c,-8,-9,3,3,"#d77a5b"); oval(c,9,-13,3,3,"#deb85e"); }
      }
    } else if (cat===1) {
      if(l<4) { oval(c,0,0,12,9,light); for(let i=0;i<l+2;i++) oval(c,(i%3-1)*6,(Math.floor(i/3)-.5)*6,1.8,1.8,color); }
      else {
        path(c,[[-12,-2],[12,-2],[8,11],[-8,11]],color);
        oval(c,0,-3,13,5,light); oval(c,0,-8,l+1,5,"#efe5b7"); oval(c,0,-12,3,3,"#b95f58");
      }
    } else if (cat===2) {
      if(l===1) { path(c,[[-9,-6],[0,-12],[9,-6],[9,6],[0,12],[-9,6]],light); oval(c,0,0,4,4,color); }
      else if(l<4) {
        path(c,[[-8,9],[7,-7]],color,false,6);
        path(c,[[1,-10],[4,-3],[12,-4],[13,-10]],light,false,5);
      } else {
        box(c,-13,-5,26,17,3,color); box(c,-6,-11,12,7,3,null,color); box(c,-3,0,6,5,1,"#edcf89");
      }
    } else if (cat===3) {
      if(l>1) path(c,[[0,11],[0,-5]],"#66864e",false);
      for(let i=0;i<5;i++) oval(c,Math.cos(i*1.257)*6,Math.sin(i*1.257)*6-3,4,4,light);
      oval(c,0,-3,3.5,3.5,color);
      if(l>3) path(c,[[-7,4],[7,4],[5,12],[-5,12]],color);
    } else if(cat===4) {
      if(l<3) { oval(c,0,-1,8,10,color); path(c,[[-3,5],[4,-7]],light,false); }
      else {
        box(c,5,-4,9,10,4,null,color);
        path(c,[[-12,-6],[9,-6],[7,6],[3,10],[-7,10]],light);
        oval(c,-1,-6,10,2,color);
        if(l>=5) { oval(c,-1,-9,10,3,color); oval(c,-1,-13,3,2,light); }
      }
    } else {
      if(l===1) {
        oval(c,0,0,11,11,light); path(c,[[-9,4],[4,-9],[8,-4],[-5,8],[6,8],[11,11]],color,false);
      } else {
        oval(c,0,5,11,7,light); for(let i=0;i<4;i++) oval(c,(i-1.5)*6,-5+(i===0||i===3?3:0),2.6,3.6,color);
        oval(c,0,5,5,4,color);
      }
    }
    c.restore();
  }
  function garden(c,done,progress=1) {
    box(c,18,176,354,411,25,"#dce6c0","#a8b885");
    for(let i=0;i<66;i++) {
      const x=28+(i*73)%334,y=186+(i*31)%390;
      oval(c,x,y,2+i%4,1+i%2,i%3?"#c4d3a3":"#edf0c9");
    }
    path(c,[[195,565],[195,225]],"#eee0b4",false,22);
    for(let row=0;row<5;row++) path(c,[[54,249+66*row],[336,249+66*row]],"#eee0b4",false,9);
    for(let i=0;i<15;i++) {
      const x=68+127*(i%3),y=230+66*Math.floor(i/3),live=i<done;
      if(i===done-1&&progress<1) {
        oval(c,x,y,35+17*progress,21+13*progress,`rgba(255,222,120,${1-progress})`);
        c.save(); c.globalAlpha=.3+.7*progress;
      }
      oval(c,x,y+16,37,10,live?"#879c66":"#b8bc98");
      if(!live) {
        box(c,x-23,y-7,46,23,5,"#c5c3a4");
        path(c,[[x-18,y+10],[x+13,y-3],[x+18,y+8]],"#9c9d84",false);
      } else if(i===8) {
        oval(c,x,y,32,18,"#87bdbe"); oval(c,x-10,y-2,7,3,"#d9eee0"); oval(c,x+8,y+8,6,3,"#d9eee0");
      } else if(i===1) {
        box(c,x-24,y-12,48,13,4,"#759884");
        box(c,x-26,y+1,52,9,3,"#a6764d");
        for(const j of [-20,20]) box(c,x+j-3,y+8,6,8,2,"#5f6f56");
      } else if(i===2) {
        path(c,[[x-29,y-1],[x+29,y-1]],"#b28155",false,4);
        for(let j=-27;j<=27;j+=9) {
          box(c,x+j-2,y-9,4,18,2,"#dfbf81");
          if(j%2) token(c,3,2,x+j,y+8,.42);
        }
      } else if(i===4||i===7||i===10) {
        oval(c,x,y,28,13,i===10?"#c78c8a":"#d4b071");
        if(i===7) {
          path(c,[[x-30,y+13],[x-30,y-17],[x+30,y-17],[x+30,y+13]],"#977455",false,4);
          for(let j=-26;j<=26;j+=7) oval(c,x+j,y-18+(j%3),5,4,"#80a559");
        }
        token(c,i===7?1:4,5,x-8,y,.6); token(c,4,4,x+10,y+1,.48);
      } else if(i===5||i===11) {
        oval(c,x,y+5,29,12,i===5?"#ceb1cd":"#aec58a");
        for(const j of [-15,13]) {
          path(c,[[x+j-9,y],[x+j-7,y-13],[x+j,y-9],[x+j+7,y-13],[x+j+9,y]],"#b88257");
          oval(c,x+j,y,9,6,"#d7a070"); oval(c,x+j,y+1,2,2,"#725749");
        }
      } else if([0,3,6,12,13].includes(i)) {
        box(c,x-25,y-3,50,23,4,i===12?"#a8cfab":"#f6d79b");
        path(c,[[x-32,y],[x,y-25],[x+32,y]],i===12?"#689e89":"#bf7b59");
        box(c,x-6,y+5,12,15,2,"#7e6a51"); box(c,x+12,y+5,8,7,2,"#d4ece5");
      } else if(i===9) {
        box(c,x-34,y-9,68,21,10,"#9ac5c2"); box(c,x-14,y-14,28,31,4,"#ad7851");
        for(let j=-10;j<=10;j+=5) path(c,[[x-12,y+j],[x+12,y+j]],"#ddab6d",false);
      } else {
        box(c,x-29,y-9,58,27,8,"#efca92");
        token(c,3,8,x-14,y+2,.7); token(c,5,8,x+14,y+2,.7);
        path(c,[[x-34,y-21],[x,y-13],[x+34,y-21]],"#a96279",false,2);
        for(let j=-25;j<=25;j+=10) path(c,[[x+j-3,y-18],[x+j+5,y-17],[x+j,y-10]],palette[(j+25)/10]);
      }
      if(i===done-1&&progress<1) c.restore();
    }
  }
  g.ManorArt={box,oval,path,token,garden,palette};
})(globalThis);
