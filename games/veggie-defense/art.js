(function (root) {
  "use strict";
  const S = root.Veggie, ink = "#2b3b4d", cream = "#fff2d5", faded = "#5d6b71", green = "#3b786c", navy = "#263e52";
  const mono = 'Consolas, "Courier New", monospace', font = '"Pocket CJK", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
  function text(c,val,x,y,{ color = ink, size = 14, weight = 700, align = "left", face = font } = {}) {
    c.font = `${weight} ${size}px ${face}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = "middle"; c.fillText(val,x,y);
  }
  function box(c,x,y,w,h,r,fill,stroke,width = 1) {
    c.beginPath(); c.roundRect(x,y,w,h,r);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
  }
  function oval(c,x,y,rx,ry,color,stroke,width = 1) {
    c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    if (color) { c.fillStyle = color; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
  }
  function poly(c,points,color,stroke,width = 1) {
    c.beginPath(); c.moveTo(points[0],points[1]);
    for (let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    if (color) { c.closePath(); c.fillStyle = color; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.lineCap = "round"; c.lineJoin = "round"; c.stroke(); }
  }
  function leaf(c,x,y,angle,color,size = 1) {
    c.save(); c.translate(x,y); c.rotate(angle); c.scale(size,size);
    c.beginPath(); c.moveTo(-12,0); c.quadraticCurveTo(0,-11,12,0); c.quadraticCurveTo(0,10,-12,0);
    c.fillStyle = color; c.fill(); c.restore();
  }
  function plot(c,x,y,selected,filled) {
    oval(c,x,y+3,17,12,"#586f6656");
    oval(c,x,y,16,11,filled ? "#bd9474" : "#cba78a",selected ? "#fff5bf" : "#847f76",selected ? 2.8 : 1.4);
    if (!filled) {
      poly(c,[x-5,y,x+5,y],null,"#81684e",1.3); poly(c,[x,y-4,x,y+4],null,"#81684e",1.3);
    }
  }
  function tower(c,x,y,kind,scale = 1,rank = 1) {
    c.save(); c.translate(x,y); c.scale(scale,scale);
    const t = S.TOWERS[kind];
    leaf(c,-9,-1,.32,"#6b946a"); leaf(c,7,0,-.35,"#77a76e");
    if (kind === "pea") {
      box(c,-3,-22,5,24,2,"#568366");
      oval(c,-2,-19,15,12,t.color,"#3e786c",1.5);
      oval(c,10,-18,8,7,"#84bd89","#418574",1.3);
      oval(c,13,-18,4,4,"#39645c");
      oval(c,-5,-22,2,3,ink); oval(c,-11,-24,3,1.4,"#b6d9a2");
    } else if (kind === "onion") {
      poly(c,[0,-20,-5,-32,-3,-34,2,-27,4,-35,7,-30,4,-20],"#77a483");
      oval(c,0,-15,15,15,"#b788c8","#816e9d",1.3);
      c.beginPath(); c.ellipse(0,-15,8,13,0,0,Math.PI*2);
      c.strokeStyle = "#e6badd"; c.lineWidth = 1.6; c.stroke();
      for (const a of [-4,5]) oval(c,a,-16,1.9,2.7,ink);
    } else if (kind === "chili") {
      poly(c,[-8,-2,4,-8,7,-18,1,-27,8,-29,14,-22,15,-13,8,-3],"#e67973","#a7566d",1.6);
      leaf(c,5,-28,-.16,"#6c9e6f",.69);
      for (const a of [5,10]) oval(c,a,-17,1.6,2.6,ink);
      poly(c,[-14,-4,-11,-12,-7,-5,-6,-2],"#fbd692");
    } else if (kind === "corn") {
      leaf(c,-10,-7,-.96,"#669779"); leaf(c,12,-7,-2.1,"#75a379");
      box(c,-10,-34,22,31,8,"#e9ba67","#9b8057",1.2);
      for (let a=-5;a<10;a+=6) for (let b=-28;b<-5;b+=6) box(c,a,b,4.6,4.4,1,"#f7cf7d","#d7a15f",.4);
      oval(c,-4,-17,1.5,2,ink); oval(c,6,-17,1.5,2,ink);
    } else {
      box(c,-7,-23,15,24,6,"#f0dfc4","#8d7d9c");
      c.beginPath(); c.moveTo(-18,-18); c.bezierCurveTo(-16,-38,15,-41,18,-18); c.quadraticCurveTo(1,-12,-18,-18);
      c.fillStyle = "#9483c9"; c.fill(); c.strokeStyle = "#675e99"; c.lineWidth = 1.4; c.stroke();
      oval(c,-7,-25,4,4,"#d0b4ee"); oval(c,8,-23,3,3,"#dcc4ea"); oval(c,1,-31,2,2,"#dcc4ea");
      for (const a of [-3,4]) oval(c,a,-11,1.8,2.5,ink);
    }
    if (rank > 1) for (let i=0;i<rank;i++) oval(c,(i-(rank-1)/2)*6,5,2.1,2.1,"#ffe185","#ab8654");
    c.restore();
  }
  function pest(c,e,now) {
    const d = S.PESTS[e.type], boss = e.type === "boss", flight = d.air;
    const x=e.x, y=e.y, s=boss ? 1.58 : e.type === "mini" ? .69 : 1;
    oval(c,x,y+5,12*s,5*s,"#25374d39");
    c.save(); c.translate(x,y-(flight ? 10+Math.sin(now*11)*2 : 5)); c.scale(s,s);
    if (flight) {
      const flap = Math.max(3,8+Math.sin(now*31)*4);
      oval(c,-10,-4,flap,7,"#d8edf0","#679bbb"); oval(c,10,-4,flap,7,"#d8edf0","#679bbb");
    } else for (const side of [-1,1]) for (let i=-4;i<=6;i+=5) {
      poly(c,[side*7,i,side*13,i+3],null,"#544c66",1.2);
    }
    oval(c,0,0,11,9,d.color,"#5d546b",1);
    if (e.type === "armor" || boss) {
      oval(c,0,-2,9,6,"#b6a9cb"); poly(c,[0,-6,0,7],null,"#655b81",1);
    }
    if (e.type === "split" || e.type === "mini") for (const [a,b] of [[-4,-4],[4,-4],[-5,2],[5,2]]) oval(c,a,b,1.7,1.7,"#9f566c");
    if (e.type === "medic") {
      box(c,-1,-7,2,8,1,"#fff7d8"); box(c,-4,-4,8,2,1,"#fff7d8");
    }
    if (boss) poly(c,[-8,-7,-10,-14,-5,-12,0,-16,5,-12,10,-14,8,-7],"#f6d18c","#98765a");
    for (const a of [-3.6,3.6]) oval(c,a,4,1.4,1.8,"#43425c");
    c.restore();
    const r = (boss ? 17 : 10), top = y-(boss ? 32 : flight ? 27 : 21);
    box(c,x-r,top,r*2,3,1.5,"#665b76");
    box(c,x-r,top,r*2*Math.max(0,e.hp/e.max),3,1.5,d.armor ? "#f1b77c" : "#fcf0a6");
  }
  function soil(c,level) {
    const [base,band,edge,flora,path,outline] = level.palette;
    const g = c.createLinearGradient(0,110,0,654); g.addColorStop(0,base); g.addColorStop(1,band);
    c.fillStyle = g; c.fillRect(0,0,390,654);
    for (let row=0;row<12;row++) for (let col=0;col<8;col++) {
      const x = col*49+(row%2)*11, y = 125+row*43;
      box(c,x+4,y,39,29,10,row%2 ? "#ffffff12" : "#496c7112");
      for (let k=0;k<4;k++) oval(c,x+8+(k*11+row*3)%31,y+6+(k*7+col*5)%19,1.5,1,edge);
      if ((col+row*3)%5 === 0) {
        leaf(c,x+16,y+15,-.6,flora,.38); leaf(c,x+10,y+18,.5,flora,.33);
        oval(c,x+16,y+17,2,2,"#ffe8ac");
      }
    }
    const lanes = (color,width) => {
      c.beginPath();
      for (const { points } of level.paths) {
        c.moveTo(...points[0]); for (const p of points.slice(1)) c.lineTo(...p);
      }
      c.strokeStyle = color; c.lineWidth = width; c.lineCap = "round"; c.lineJoin = "round"; c.stroke();
    };
    lanes("#65587032",36); lanes(outline,33); lanes(path,28);
    c.setLineDash([2,8]); lanes("#fff7d982",2.3); c.setLineDash([]);
    for (const { points } of level.paths) {
      const [x,y] = points[0];
      poly(c,[x-6,y+3,x,y+9,x+6,y+3],null,"#8a6b69",2);
    }
    basket(c,194,629);
  }
  function basket(c,x,y) {
    oval(c,x,y+7,31,8,"#64795b55");
    oval(c,x,y-14,17,18,null,"#915a63",3.3);
    box(c,x-26,y-13,52,26,10,"#e4a973","#986b65",1.6);
    box(c,x-28,y-15,56,8,5,"#f5cb83","#b27b67");
    for (let i=-16;i<=16;i+=8) poly(c,[x+i,y-5,x+i,y+8],null,"#ffdb97",1.6);
  }
  root.VegArt = { ink,cream,faded,green,navy,mono,text,box,oval,poly,leaf,plot,tower,pest,soil,basket };
})(globalThis);
