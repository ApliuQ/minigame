(function (S) {
  "use strict";
  const { W,H,SIZE,CELL }=S;
  function box(c,x,y,w,h,r,fill,stroke) {
    c.beginPath(); c.roundRect(x,y,w,h,r);
    if (fill) { c.fillStyle=fill; c.fill(); }
    if (stroke) { c.lineWidth=1; c.strokeStyle=stroke; c.stroke(); }
  }
  function dot(c,x,y,r,fill) {
    c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fillStyle=fill; c.fill();
  }
  function line(c,points,w,color) {
    c.beginPath(); c.moveTo(...points[0]);
    for (const p of points.slice(1)) c.lineTo(...p);
    c.lineWidth=w; c.lineCap="round"; c.lineJoin="round"; c.strokeStyle=color; c.stroke();
  }
  function head(c,x,y,a,r,skin,hat) {
    c.save(); c.translate(x,y); c.rotate(a);
    dot(c,0,0,r+1.6,"#132d30"); dot(c,0,0,r,skin.body); dot(c,r*.1,-r*.18,r*.73,skin.light);
    for (const d of [-1,1]) {
      dot(c,r*.38,d*r*.48,r*.23,"#f9f5db");
      dot(c,r*.48,d*r*.48,r*.13,"#1d3841");
    }
    dot(c,r*.83,0,r*.074,skin.ink);
    if (hat==="leaf") {
      c.fillStyle="#e3ed92"; c.beginPath(); c.ellipse(-r*.7,-r*.64,r*.61,r*.24,-.8,0,Math.PI*2); c.fill();
    } else if (hat==="crown") {
      const q=r*.65;
      c.beginPath(); c.moveTo(-q,-q); c.lineTo(-q*1.45,-q*1.8); c.lineTo(-q*.58,-q*1.35);
      c.lineTo(0,-q*2); c.lineTo(q*.62,-q*1.39); c.lineTo(q*1.05,-q*1.79); c.lineTo(q*.69,-q); c.closePath();
      c.fillStyle="#ffe49a"; c.fill(); c.strokeStyle="#a66544"; c.lineWidth=.6; c.stroke();
    }
    c.restore();
  }
  function snake(c,s) {
    const skin=S.SKINS.find((p)=>p.id===s.skin),r=S.rad(s);
    const points=[[s.x,s.y]],n=S.size(s);
    for (let i=1;i<n;i+=2) { const j=S.slot(s,i); points.push([s.px[j],s.py[j]]); }
    if (s.guard>0) c.globalAlpha=.62;
    if (s.boost) line(c,points,r*3.05,skin.light+"37");
    const tail=points.at(-1);
    const sheen=c.createLinearGradient(s.x-r*.5,s.y-r*.5,tail[0]+r*.5,tail[1]+r*.5);
    sheen.addColorStop(0,skin.light); sheen.addColorStop(.38,skin.body); sheen.addColorStop(1,skin.ink);
    line(c,points,r*2+3.1,"#142c30"); line(c,points,r*1.97,sheen);
    c.save(); c.translate(-r*.15,-r*.25); line(c,points,r*.74,skin.light+"90"); c.restore();
    for (let i=3;i<points.length;i+=3) {
      const [x,y]=points[i];
      dot(c,x+r*.19,y+r*.22,skin.id==="peach"?r*.23:r*.15,skin.ink+"9a");
      if (skin.id==="night"||skin.id==="sun") dot(c,x-r*.24,y-r*.22,r*.12,skin.light);
    }
    head(c,s.x,s.y,s.a,r,skin,s.hat);
    c.globalAlpha=1;
  }
  function foodTile(tile,bin,u,v) {
    const p=tile.getContext("2d");
    p.clearRect(0,0,CELL,CELL);
    for (let tone=0;tone<S.TONES.length;tone++) {
      for (const rich of [false,true]) {
        p.beginPath();
        for (const f of bin) if (f.tone===tone && (f.value>1)===rich) {
          const x=f.x-u,y=f.y-v;
          if (rich) { p.moveTo(x+2.7,y); p.arc(x,y,2.7,0,Math.PI*2); }
          else p.rect(x-.81,y-.81,1.62,1.62);
        }
        p.fillStyle=rich?S.TONES[tone]:S.TONES[tone]+"a0"; p.fill();
      }
    }
  }
  function outside(s,l,t,r,b) {
    if (s.x>=l && s.x<=r && s.y>=t && s.y<=b) return false;
    for (let i=0;i<S.size(s);i+=3) {
      const j=S.slot(s,i),x=s.px[j],y=s.py[j];
      if (x>=l&&x<=r&&y>=t&&y<=b) return false;
    }
    return true;
  }
  function scene(c,r,cam,cache) {
    const l=cam.x,t=cam.y,zoom=cam.zoom,edgeX=l+W/zoom,edgeY=t+H/zoom;
    c.setTransform(1,0,0,1,0,0); c.fillStyle="#101f25"; c.fillRect(0,0,W,H);
    c.setTransform(zoom,0,0,zoom,-l*zoom,-t*zoom);
    c.fillStyle="#253c3c"; c.fillRect(0,0,SIZE,SIZE);
    for (let y=Math.max(0,Math.floor(t/52)*52);y<Math.min(SIZE,edgeY);y+=52) for (let x=Math.max(0,Math.floor(l/52)*52);x<Math.min(SIZE,edgeX);x+=52) {
      c.fillStyle=(x/52+y/52)%2?"#294344":"#284042";
      c.fillRect(x,y,52,52);
      c.fillStyle="#52736a60"; c.fillRect(x+3,y+3,2,2);
    }
    c.strokeStyle="#f0a2a8"; c.lineWidth=7; c.strokeRect(0,0,SIZE,SIZE);
    c.strokeStyle="#b57583"; c.lineWidth=1; c.strokeRect(13,13,SIZE-26,SIZE-26);
    S.cells(r,l,t,W/zoom,H/zoom,(bin,x,y)=>{
      let item=cache.get(bin);
      if (!item) {
        const tile=document.createElement("canvas"); tile.width=CELL; tile.height=CELL;
        item={ tile,version:-1 };
      } else cache.delete(bin);
      cache.set(bin,item);
      if (item.version!==bin.version) { foodTile(item.tile,bin,x,y); item.version=bin.version; }
      c.drawImage(item.tile,x,y);
    });
    while (cache.size>286) cache.delete(cache.keys().next().value);
    let visible=0;
    for (const s of r.snakes) if (s.id && s.alive && !outside(s,l-32,t-32,edgeX+32,edgeY+32)) {
      snake(c,s);
      if (s.x>=l && s.x<=edgeX && s.y>=t && s.y<=edgeY) visible++;
    }
    if (r.player.alive) {
      snake(c,r.player);
      const { x,y }=r.player;
      c.beginPath(); c.moveTo(x-4,y+22); c.lineTo(x+4,y+22); c.lineTo(x,y+17);
      c.closePath(); c.fillStyle="#fbe2a1"; c.fill();
    }
    c.setTransform(1,0,0,1,0,0);
    return visible;
  }
  globalThis.SnakeArt={ box,dot,line,head,scene };
})(globalThis.SnakeIO);
