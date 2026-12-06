(function (root) {
  "use strict";
  const themes = [
    { name:"暮色糖纸", bg:"#24223f", end:"#17192e", panel:"#363353", board:"#1d1d35", slot:"#302d4a",
      ink:"#fff3dd", dim:"#bfb9d9", edge:"#625c82", gold:"#ffd289", button:"#7661b9",
      shades:[["#f8a49e","#c25c84"],["#9cc7ff","#577ccb"],["#fcd68b","#d88957"],["#98e0bf","#4caa9d"],["#dab0ff","#8f6ac8"],["#ffaed1","#cf6b9f"],["#a1e4ed","#5f9cbc"]] },
    { name:"薄荷邮戳", bg:"#173735", end:"#102629", panel:"#264643", board:"#132d2d", slot:"#244340",
      ink:"#f7f1d1", dim:"#bdd7be", edge:"#53786b", gold:"#fbe09a", button:"#4d8871",
      shades:[["#f8ad9f","#b5626a"],["#b7d8f0","#669cbd"],["#f4d893","#bf914e"],["#aaddad","#619a73"],["#c7bef7","#8a78bd"],["#f0b8cb","#ae789a"],["#a9e8db","#56aa9c"]] },
    { name:"珊瑚日落", bg:"#482b40", end:"#281e37", panel:"#58354d", board:"#312337", slot:"#4a3046",
      ink:"#fff1db", dim:"#ecc9d2", edge:"#8e5d73", gold:"#ffd799", button:"#a45979",
      shades:[["#ffac98","#c9676a"],["#a8d7ff","#637cc7"],["#ffe1a0","#c9945c"],["#b9e7c6","#67a990"],["#e5bcff","#9e73c8"],["#ffc6dd","#d07c9d"],["#aff2f2","#70aab9"]] },
  ];
  const gems = [
    { name:"红晶", fill:"#ff8faa", dark:"#bb426f", light:"#ffdae0" },
    { name:"绿晶", fill:"#84ebc5", dark:"#318f76", light:"#d4fff0" },
    { name:"琥珀", fill:"#ffd475", dark:"#b87942", light:"#fff2bd" },
    { name:"紫晶", fill:"#d9aeff", dark:"#8262bc", light:"#f6e3ff" },
  ];
  const font = '"Pocket CJK", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
  const mono = 'Consolas, "Courier New", monospace';
  function box(ctx,x,y,w,h,r,color,edge,width = 1) {
    ctx.beginPath(); ctx.roundRect(x,y,w,h,r);
    if (color) { ctx.fillStyle = color; ctx.fill(); }
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = width; ctx.stroke(); }
  }
  function text(ctx,value,x,y,{ size = 14,color = "#fff3dd",weight = 700,align = "left",face = font } = {}) {
    ctx.font = `${weight} ${size}px ${face}`; ctx.textAlign = align; ctx.textBaseline = "middle";
    ctx.fillStyle = color; ctx.fillText(value,x,y);
  }
  function poly(ctx,points,color) {
    ctx.beginPath(); ctx.moveTo(points[0],points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i],points[i+1]);
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  }
  function jewel(ctx,x,y,r,id) {
    const c = gems[id], vertices = [
      [[0,-1],[0.94,-0.24],[0.63,0.63],[0,1],[-0.63,0.63],[-0.94,-0.24]],
      [[-0.58,-0.71],[0.55,-0.71],[1,0.05],[0.53,0.78],[-0.52,0.78],[-1,0.05]],
      [[-0.76,-0.63],[0.76,-0.63],[1,-0.06],[0,1],[-1,-0.06]],
      [[0,-1],[1,0],[0,1],[-1,0]],
    ][id];
    const points = vertices.flatMap(([a,b]) => [x+a*r,y+b*r]);
    poly(ctx,points,c.dark);
    poly(ctx,vertices.flatMap(([a,b]) => [x+a*r*0.83,y-0.5+b*r*0.78]),c.fill);
    poly(ctx,[x-r*0.43,y-r*0.1,x,y-r*0.63,x+r*0.38,y-r*0.19,x,y+r*0.4],c.light);
    poly(ctx,[x+r*0.38,y-r*0.19,x+r*0.5,y+r*0.32,x,y+r*0.59,x,y+r*0.4],c.dark);
  }
  function tile(ctx,t,value,x,y,s,dim = false) {
    const color = value >= 10 ? [gems[value-10].fill,gems[value-10].dark] : t.shades[value - 1];
    const [light,dark] = dim ? ["#827e97","#4f4e61"] : color;
    const gap = s >= 30 ? 3.5 : 2, w = s-gap;
    x += gap/2; y += gap/2;
    if (value >= 10 && !dim) {
      box(ctx,x,y,w,w,w*0.2,dark);
      box(ctx,x+1.5,y+1,w-3,w-4,w*0.17,t.panel,light,1.25);
      jewel(ctx,x+w/2,y+w*.46,w*.36,value-10);
    } else {
      box(ctx,x,y,w,w,w*0.18,dark);
      box(ctx,x+1,y+1,w-2,w-4,w*0.17,light);
      box(ctx,x+w*.2,y+w*.17,w*.41,Math.max(1,w*.045),1,"#fff9df66");
      if (w >= 27) box(ctx,x+w*.74,y+w*.69,w*.11,w*.11,2,"#fff9df55");
    }
  }
  function stamp(ctx,x,y,r,color) {
    poly(ctx,[x-r,y,x-r*.19,y-r*.19,x,y-r,x+r*.19,y-r*.19,x+r,y,x+r*.19,y+r*.19,x,y+r,x-r*.19,y+r*.19],color);
  }
  root.BlastArt = { themes,gems,box,text,tile,jewel,stamp,mono };
})(globalThis);
