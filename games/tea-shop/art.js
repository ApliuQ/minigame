(function (root) {
  "use strict";
  const ink = "#493454", muted = "#725978", cream = "#fff3d9", berry = "#9e547a", green = "#578471", dark = "#392b54";
  const mono = 'Consolas, "Courier New", monospace';
  const font = '"Pocket CJK", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
  function box(c,x,y,w,h,r,fill,edge,width = 1) {
    c.beginPath(); c.roundRect(x,y,w,h,r);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(); }
  }
  function oval(c,x,y,rx,ry,fill) {
    c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2); c.fillStyle = fill; c.fill();
  }
  function text(c,value,x,y,{ color = ink,size = 14,align = "left",weight = 700,face = font } = {}) {
    c.font = `${weight} ${size}px ${face}`; c.fillStyle = color;
    c.textAlign = align; c.textBaseline = "middle"; c.fillText(value,x,y);
  }
  function poly(c,points,fill,edge,width = 1) {
    c.beginPath(); c.moveTo(points[0],points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i],points[i+1]);
    if (fill) { c.closePath(); c.fillStyle = fill; c.fill(); }
    if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.lineCap = "round"; c.lineJoin = "round"; c.stroke(); }
  }
  function paws(c,x,y,scale,color) {
    oval(c,x,y,7*scale,5*scale,color);
    for (const [a,b] of [[-7,-7],[0,-10],[7,-7]]) oval(c,x+a*scale,y+b*scale,2.6*scale,3.2*scale,color);
  }
  const coats = { cat:["#f7be88","#d08768"], rabbit:["#f6d5d1","#c68da3"], bear:["#d1a07f","#9a6f68"],
    fox:["#eea47a","#b36870"], panda:["#f3e4d4","#74678c"], frog:["#b1d3a4","#729e87"] };
  function animal(c,x,y,s,species,mood = 1) {
    const [fur,shade] = coats[species];
    c.save(); c.translate(x,y); c.scale(s,s);
    oval(c,0,24,24,8,"#9c729747");
    if (species === "rabbit") for (const side of [-1,1]) {
      oval(c,side*12,-24,6,15,shade); oval(c,side*12,-25,3.5,10,"#f3a9ad");
    }
    else if (species === "cat" || species === "fox") for (const side of [-1,1]) {
      poly(c,[side*9,-12,side*19,-29,side*25,-9],fur,shade,1.5);
      poly(c,[side*13,-13,side*19,-23,side*22,-12],"#e79a9c");
    } else for (const side of [-1,1]) oval(c,side*17,-14,8,8,shade);
    oval(c,0,4,25,21,shade); oval(c,0,2,24,20,fur);
    if (species === "fox") {
      oval(c,-10,8,13,8,"#fff0d7"); oval(c,10,8,13,8,"#fff0d7");
    }
    if (species === "panda") for (const side of [-1,1]) oval(c,side*10,0,7,8,shade);
    for (const side of [-1,1]) {
      if (mood <= .25) poly(c,[side*6,-2,side*13,-5],null,dark,1.9);
      else oval(c,side*9,0,1.8,2.8,dark);
      oval(c,side*15,7,3.4,1.9,"#f2919e");
    }
    oval(c,0,6,2.8,1.8,dark);
    if (mood > .6) poly(c,[-5,10,-2,13,0,11,2,13,5,10],null,dark,1.1);
    else if (mood > .25) poly(c,[-3,11,3,11],null,dark,1.3);
    else poly(c,[-4,13,0,10,4,13],null,dark,1.4);
    c.restore();
  }
  const palette = { black:"#c98c72", jasmine:"#eac681", matcha:"#9dba87", berry:"#e190b1", plain:"#e9ddd1",
    pearl:"#c9a3b2", jelly:"#b3cfa8", pudding:"#f1c889", iced:"#b5d6ea", hot:"#efa792", sealed:"#dbc1df",
    short:"#e8bb9c", tall:"#d6b6dc", waffle:"#e7b06e", cake:"#eda0b0" };
  function drink(c,x,y,s,item) {
    const values = item.values, dessert = item.kind === "dessert";
    c.save(); c.translate(x,y); c.scale(s,s);
    if (dessert) {
      oval(c,0,11,19,5,"#af86a574");
      box(c,-14,-6,28,17,5,palette[values[0] ?? item.job?.value],"#b87f88",1.3);
      if ((values[0] ?? item.job?.value) === "cake") {
        box(c,-13,-9,26,5,2,"#fff0da"); oval(c,4,-10,4,3,"#ce6b8d");
      } else for (const a of [-8,0,8]) for (const b of [-1,5]) box(c,a-2,b-2,4,4,1,"#c58967");
    } else {
      const tall = (values[0] ?? item.job?.value) === "tall", top = tall ? -21 : -15;
      oval(c,0,18,16,4,"#af86a569");
      poly(c,[-16,top,16,top,12,18,-12,18],palette[values[1]] ?? "#f7dec9","#9d6f87",1.5);
      poly(c,[-10,top+5,-8,11],null,"#fffaf0a5",2);
      if (values[2] && values[2] !== "plain") {
        for (const [a,b] of [[-6,11],[0,13],[7,10],[4,5]]) oval(c,a,b,2.4,2.3,values[2] === "pearl" ? "#634662" : palette[values[2]]);
      }
      if (values[3] === "iced") box(c,2,top+8,7,6,2,"#fff9e6aa");
      if (values[3] === "hot") poly(c,[3,top+14,6,top+10,4,top+6],null,"#fff1d4",1.4);
      box(c,-17,top-2,34,5,2,item.ready ? "#e8a8bd" : "#faf0de","#a87d92",1);
      if (item.ready && values[3] === "iced") poly(c,[6,top-1,10,top-12],null,"#8c6599",2.5);
    }
    c.restore();
  }
  root.TeaArt = { ink,muted,cream,berry,green,dark,mono,palette,box,oval,text,poly,paws,animal,drink };
})(globalThis);
