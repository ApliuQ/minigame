(function (S) {
  "use strict";
  const { W,H,TALL }=S;
  const rgb=(s)=>[1,3,5].map((i)=>parseInt(s.slice(i,i+2),16));
  const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
  const mapped=(values,other,t)=>values.map((a,i)=>a+(other[i]-a)*t);
  const css=(c)=>`rgb(${c.map((n)=>Math.round(clamp(n,0,255))).join(",")})`;
  const shade=(color,value)=>css(rgb(color).map((c)=>c+value));
  const palette=[
    [0,"#70b7dc","#dff3ef","#fff0d0"],
    [22,"#7795cd","#f6cbd6","#ffe0b0"],
    [32,"#625eaa","#dd91ae","#ffd5a7"],
    [53,"#202750","#454376","#b0809e"],
    [76,"#141a37","#29305e","#5b5681"],
    [101,"#11152b","#1c2646","#4b456c"],
  ];
  function path(ctx,points,fill,stroke) {
    if (!points.length) return;
    ctx.beginPath(); ctx.moveTo(...points[0]);
    for (const p of points.slice(1)) ctx.lineTo(...p);
    ctx.closePath();
    if (fill) { ctx.fillStyle=fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle=stroke; ctx.lineWidth=.9; ctx.stroke(); }
  }
  function ellipse(ctx,x,y,rx,ry,color) {
    ctx.beginPath(); ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2); ctx.fillStyle=color; ctx.fill();
  }
  function line(ctx,x,y,a,b,c,w=1) {
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(a,b); ctx.strokeStyle=c; ctx.lineWidth=w; ctx.stroke();
  }
  function cloud(ctx,x,y,k,opacity) {
    ctx.globalAlpha=opacity;
    ellipse(ctx,x,y+10*k,56*k,13*k,"#5d699b36");
    const fill="#fff8ed";
    ellipse(ctx,x-24*k,y,36*k,11*k,fill); ellipse(ctx,x-9*k,y-9*k,31*k,17*k,fill);
    ellipse(ctx,x+14*k,y-3*k,25*k,14*k,fill); ellipse(ctx,x+28*k,y+2*k,34*k,9*k,fill);
    ctx.globalAlpha=1;
  }
  function star(ctx,x,y,r,color) {
    path(ctx,[[x,y-r],[x+r*.27,y-r*.25],[x+r*.76,y],[x+r*.26,y+r*.25],[x,y+r],
      [x-r*.25,y+r*.24],[x-r*.76,y],[x-r*.23,y-r*.25]],color);
  }
  function sky(ctx,height,skin) {
    const shift=S.SKIES.find((s)=>s.id===skin).shift,t=Math.max(0,height);
    let hi=palette.findIndex((row)=>row[0]>=t);
    if (hi<=0) hi=t===0?1:palette.length-1;
    const a=palette[hi-1],b=palette[hi],k=clamp((t-a[0])/(b[0]-a[0]));
    const grad=ctx.createLinearGradient(0,0,0,H);
    for (const [i,pos] of [[1,0],[2,.65],[3,1]]) grad.addColorStop(pos,css(mapped(rgb(a[i]),rgb(b[i]),k).map((n,j)=>n+shift[j])));
    ctx.fillStyle=grad; ctx.fillRect(0,0,W,H);
    const twilight=clamp((t-20)/36),orbit=clamp((t-58)/30);
    const sunY=175+twilight*235;
    ctx.globalAlpha=1-twilight;
    ellipse(ctx,306,sunY,58,58,"#fff0bc40"); ellipse(ctx,306,sunY,36,36,"#fff4cfdd");
    ctx.globalAlpha=twilight;
    for (let i=0;i<73;i++) {
      const x=(23+i*149+i*i*7)%W,y=(44+i*73+i*i*11)%(H-60),r=i%9===0?3.1:1;
      if (r>1) star(ctx,x,y,r,"#fcdbdc9c"); else ellipse(ctx,x,y,r,r,"#f3e7ff75");
    }
    ellipse(ctx,302,183,29,29,"#dfdfff22"); ellipse(ctx,302,183,20,20,"#fcf2d4");
    ellipse(ctx,310,176,17,17,css(mapped(rgb(a[1]),rgb(b[1]),k).map((n,j)=>n+shift[j])));
    ctx.globalAlpha=1;
    for (const [x,y,f,alpha] of [[35,216,.67,.66],[314,316,.86,.75],[45,486,1.23,.67],[374,573,1.39,.55],[37,744,1.15,.86],[343,791,1.35,.64]]) {
      cloud(ctx,x,y+Math.sin(t*.1+x)*18,f,alpha*(1-twilight)*(1-orbit));
    }
    ctx.globalAlpha=(1-twilight)*.58;
    for (const [x,y,r] of [[56,294,11],[81,277,8],[344,386,9]]) {
      ctx.beginPath(); ctx.moveTo(x-r,y-4); ctx.quadraticCurveTo(x-r*.4,y-6,x,y);
      ctx.quadraticCurveTo(x+r*.4,y-6,x+r,y-4); ctx.strokeStyle="#58688b"; ctx.lineWidth=1.6; ctx.stroke();
    }
    ctx.globalAlpha=orbit;
    ctx.save(); ctx.translate(59,328-t*.8%78); ctx.rotate(-.38);
    path(ctx,[[-10,-9],[10,-9],[10,9],[-10,9]],"#f8d8a0","#fff1c9");
    for (const x of [-39,17]) {
      path(ctx,[[x,-8],[x+22,-8],[x+22,8],[x,8]],"#7e91c9","#b6c0e1");
      line(ctx,x+11,-8,x+11,8,"#c3d0ec");
    }
    line(ctx,-17,0,-10,0,"#f9e0bf"); line(ctx,10,0,17,0,"#f9e0bf");
    line(ctx,0,-10,0,-20,"#f9e0bf");
    ctx.restore(); ctx.globalAlpha=1;
  }
  function project(x,y,z,c) {
    return [195+((x-c.x)-(z-c.z))*.78,431+((x-c.x)+(z-c.z))*.32-(y-c.y)];
  }
  function brick(ctx,poly,height,color,c,pose=null) {
    const { x:cx,z:cz }=pose ? S.bounds(poly) : { x:0,z:0 };
    function point(x,y,z) {
      if (pose) {
        const cos=Math.cos(pose.roll??0),sin=Math.sin(pose.roll??0);
        x=(x-cx)*pose.scale; z=(z-cz)*pose.scale;
        if (pose.axis==="x") [x,y]=[x*cos-y*sin,x*sin+y*cos];
        else [z,y]=[z*cos-y*sin,z*sin+y*cos];
        x+=cx+pose.x; z+=cz+pose.z; y+=pose.y;
      }
      return project(x,y+height,z,c);
    }
    const top=poly.map(([x,z])=>point(x,0,z)),base=poly.map(([x,z])=>point(x,-TALL,z));
    const side=poly.map(([x,z],i)=>{
      const j=(i+1)%poly.length, [nx,nz]=poly[j],a=nz-z,b=x-nx;
      return { face:[top[i],base[i],base[j],top[j]],tone:-48+38*(a-b)/(Math.hypot(a,b)||1) };
    });
    const signed=(p)=>p.reduce((sum,[x,y],i)=>{ const [a,b]=p[(i+1)%p.length]; return sum+x*b-y*a; },0);
    if (pose?.roll && signed(base)<0) path(ctx,[...base].reverse(),shade(color,-55),"#37345c38");
    for (const { face,tone } of side) if (signed(face)>.03) path(ctx,face,shade(color,tone),"#2f325436");
    if (signed(top)>.03) path(ctx,top,color,"#fff6e6a8");
  }
  function outline(ctx,poly,height,c,color) {
    ctx.setLineDash([5,6]);
    path(ctx,poly.map(([x,z])=>project(x,height,z,c)),null,color); ctx.setLineDash([]);
  }
  function coin(ctx,x,y,tx) {
    ellipse(ctx,x,y,14,14,"#ffe69a40"); ellipse(ctx,x,y,8+2*Math.cos(tx),10,"#f4b95f");
    ellipse(ctx,x-1,y-1,5+1.5*Math.cos(tx),7,"#ffdd93"); star(ctx,x,y,4.4,"#9c6539");
  }
  function halo(ctx,x,y,k) {
    ctx.globalAlpha=k;
    ctx.beginPath(); ctx.ellipse(x,y,45+(1-k)*46,14+(1-k)*17,0,0,Math.PI*2);
    ctx.strokeStyle="#fff3bc"; ctx.lineWidth=2*k+1; ctx.stroke();
    for (let i=0;i<6;i++) {
      const a=i*Math.PI/3,dx=Math.cos(a)*(41+(1-k)*46),dy=Math.sin(a)*(13+(1-k)*19);
      star(ctx,x+dx,y+dy,3+k*4,"#fff3bc");
    }
    ctx.globalAlpha=1;
  }
  function blockColor(skin,level) {
    const colors=S.BLOCKS.find((s)=>s.id===skin).colors;
    return colors[(level+colors.length-1)%colors.length];
  }
  globalThis.SkyArt={ sky,brick,outline,project,coin,halo,blockColor,path };
})(globalThis.SkyStack);
