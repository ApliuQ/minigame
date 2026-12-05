(function (root) {
  "use strict";
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function box(w,h) { return [[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]; }
  function disc(radius,n=14) {
    return Array.from({ length:n },(_,i)=>[radius*Math.cos(i*2*Math.PI/n),radius*Math.sin(i*2*Math.PI/n)]);
  }
  function capsule(a,b,r) {
    const angle=Math.atan2(b[1]-a[1],b[0]-a[0]),out=[];
    for (const [p,start] of [[b,-Math.PI/2],[a,Math.PI/2]]) {
      for (let i=0;i<=5;i++) {
        const t=angle+start+i*Math.PI/5;
        out.push([p[0]+r*Math.cos(t),p[1]+r*Math.sin(t)]);
      }
    }
    return out;
  }
  function body(x,y,parts,o={}) {
    const m=o.mass??0;
    const extent=parts.reduce((n,p)=>Math.max(n,...p.map(([u,v])=>u*u+v*v)),0);
    return { x,y,vx:0,vy:0,angle:o.angle??0,w:0,inv:m>0&&!o.pivot?1/m:0,
      ii:m>0&&!o.upright?1/(m*Math.max(20,extent)*.44):0,parts,shape:[],
      grip:o.grip??.72,bounce:o.bounce??.04,kind:o.kind??"earth",pivot:o.pivot,hold:o.upright };
  }
  function transform(b) {
    const c=Math.cos(b.angle),s=Math.sin(b.angle);
    b.shape=b.parts.map((p)=>{
      const v=p.map(([x,y])=>[b.x+x*c-y*s,b.y+x*s+y*c]);
      let l=Infinity,r=-Infinity,t=Infinity,d=-Infinity;
      for (const [x,y] of v) { l=Math.min(l,x); r=Math.max(r,x); t=Math.min(t,y); d=Math.max(d,y); }
      const axes=[];
      for (let i=0;i<v.length;i++) {
        const next=v[(i+1)%v.length],dx=next[0]-v[i][0],dy=next[1]-v[i][1],len=Math.hypot(dx,dy);
        if (len>.001) axes.push([dy/len,-dx/len]);
      }
      return { v,l,r,t,d,axes };
    });
    return b.shape;
  }
  function boundsOverlap(a,b) { return a.l<b.r && a.r>b.l && a.t<b.d && a.d>b.t; }
  function spans(poly,nx,ny) {
    let lo=Infinity,hi=-Infinity;
    for (const [x,y] of poly) {
      const v=x*nx+y*ny; if (v<lo) lo=v; if (v>hi) hi=v;
    }
    return [lo,hi];
  }
  function face(poly,nx,ny,max) {
    let d=max?-Infinity:Infinity;
    for (const [x,y] of poly) {
      const q=x*nx+y*ny; d=max?Math.max(d,q):Math.min(d,q);
    }
    let lo=Infinity,hi=-Infinity;
    for (const [x,y] of poly) if (Math.abs(x*nx+y*ny-d)<.85) {
      const u=-x*ny+y*nx; lo=Math.min(lo,u); hi=Math.max(hi,u);
    }
    return { d,lo,hi };
  }
  function contact(a,b) {
    if (!boundsOverlap(a,b)) return null;
    let depth=Infinity,nx=0,ny=0;
    for (const axes of [a.axes,b.axes]) for (const [x,y] of axes) {
      const [al,ar]=spans(a.v,x,y),[bl,br]=spans(b.v,x,y);
      const ab=ar-bl,ba=br-al,p=Math.min(ab,ba);
      if (p<=0) return null;
      if (p<depth) { depth=p; nx=ab<=ba?x:-x; ny=ab<=ba?y:-y; }
    }
    const sa=face(a.v,nx,ny,true),sb=face(b.v,nx,ny,false),d=(sa.d+sb.d)/2;
    const lo=Math.max(sa.lo,sb.lo),hi=Math.min(sa.hi,sb.hi);
    const coords=hi-lo>5?[lo,hi]:[(lo+hi)/2];
    return { depth,nx,ny,points:coords.map((u)=>({ x:nx*d-ny*u,y:ny*d+nx*u,normal:0,tangent:0 })) };
  }
  function nearest(s,x,y,r) {
    if (x<s.l-r||x>s.r+r||y<s.t-r||y>s.d+r) return null;
    let inside=true,d2=Infinity,px=0,py=0,ix=0,iy=0;
    for (let i=0;i<s.v.length;i++) {
      const a=s.v[i],b=s.v[(i+1)%s.v.length],dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy;
      if (!d) continue;
      const u=x-a[0],v=y-a[1];
      if (dx*v-dy*u<0) inside=false;
      const t=clamp((u*dx+v*dy)/d,0,1),qx=u-dx*t,qy=v-dy*t,sq=qx*qx+qy*qy;
      if (sq<d2) { d2=sq; px=qx; py=qy; ix=dy/Math.sqrt(d); iy=-dx/Math.sqrt(d); }
    }
    if (!inside && d2>=r*r) return null;
    const d=Math.sqrt(d2);
    return { nx:d>.001?px/d*(inside?-1:1):ix,ny:d>.001?py/d*(inside?-1:1):iy,depth:inside?r+d:r-d };
  }
  function step(bodies,dt) {
    const moving=[],fixed=[];
    for (const b of bodies) {
      if (!b.inv && !b.ii) { if (!b.shape.length) transform(b); fixed.push(b); continue; }
      if (b.inv) {
        b.vx=clamp(b.vx*.998,-470,470);
        b.vy=clamp((b.vy+715*dt)*.999,-470,470);
        b.x+=b.vx*dt; b.y+=b.vy*dt;
      }
      if (b.pivot) b.w-=b.angle*14*dt;
      b.w=clamp(b.w*(b.pivot?.989:.996),-6,6); b.angle+=b.w*dt;
      if (b.pivot && Math.abs(b.angle)>.66) { b.angle=Math.sign(b.angle)*.66; b.w*= -.2; }
      transform(b); moving.push(b);
    }
    const contacts=[];
    function pair(a,b) {
      a.touch??=new Set(); b.touch??=new Set();
      let hits=[];
      for (const x of a.shape) for (const y of b.shape) {
        const c=contact(x,y);
        if (c) hits.push(c);
      }
      if (!hits.length) return;
      a.touch.add(b.kind); b.touch.add(a.kind);
      const strongest=hits.reduce((s,c)=>c.depth>s.depth?c:s);
      const distance=Math.max(0,strongest.depth-.19)*.57/(a.inv+b.inv||1);
      a.x-=strongest.nx*distance*a.inv; a.y-=strongest.ny*distance*a.inv;
      b.x+=strongest.nx*distance*b.inv; b.y+=strongest.ny*distance*b.inv;
      hits=hits.sort((u,v)=>v.depth-u.depth).slice(0,5);
      for (const c of hits) for (const p of c.points) {
        const ax=p.x-a.x,ay=p.y-a.y,bx=p.x-b.x,by=p.y-b.y;
        const na=ax*c.ny-ay*c.nx,nb=bx*c.ny-by*c.nx,ta=ax*c.nx+ay*c.ny,tb=bx*c.nx+by*c.ny;
        const inv=a.inv+b.inv;
        const nMass=inv+na*na*a.ii+nb*nb*b.ii,tMass=inv+ta*ta*a.ii+tb*tb*b.ii;
        if (nMass<1e-8 || tMass<1e-8) continue;
        const vx=b.vx-b.w*by-a.vx+a.w*ay,vy=b.vy+b.w*bx-a.vy-a.w*ax;
        const speed=vx*c.nx+vy*c.ny;
        p.kick=speed< -65?Math.max(a.bounce,b.bounce)*(-speed):0;
        if (speed< -22 && (a.kind==="spring"||b.kind==="spring")) p.kick=Math.max(p.kick,235);
        contacts.push({ a,b,c,p,ax,ay,bx,by,nMass,tMass,grip:Math.sqrt(a.grip*b.grip) });
      }
    }
    for (const b of bodies) b.touch?.clear();
    for (let i=0;i<moving.length;i++) {
      const a=moving[i];
      for (const b of fixed) pair(a,b);
      for (let j=i+1;j<moving.length;j++) pair(a,moving[j]);
    }
    function impulse(a,b,ax,ay,bx,by,ix,iy) {
      a.vx-=ix*a.inv; a.vy-=iy*a.inv; a.w-=(ax*iy-ay*ix)*a.ii;
      b.vx+=ix*b.inv; b.vy+=iy*b.inv; b.w+=(bx*iy-by*ix)*b.ii;
    }
    for (let i=0;i<8;i++) for (const { a,b,c,p,ax,ay,bx,by,nMass,tMass,grip } of contacts) {
      const { nx,ny }=c;
      const vx=b.vx-b.w*by-a.vx+a.w*ay,vy=b.vy+b.w*bx-a.vy-a.w*ax;
      const normal=Math.max(0,p.normal+(p.kick-vx*nx-vy*ny)/nMass), j=normal-p.normal;
      p.normal=normal;
      impulse(a,b,ax,ay,bx,by,j*nx,j*ny);
      const tx=b.vx-b.w*by-a.vx+a.w*ay,ty=b.vy+b.w*bx-a.vy-a.w*ax,lim=grip*normal;
      const tangent=clamp(p.tangent+(tx*ny-ty*nx)/tMass,-lim,lim),k=tangent-p.tangent;
      p.tangent=tangent;
      impulse(a,b,ax,ay,bx,by,-ny*k,nx*k);
    }
    for (const b of moving) transform(b);
  }
  const api={ box,disc,capsule,body,transform,contact,nearest,step };
  if (typeof module==="object" && module.exports) module.exports=api;
  else root.DogePhysics=api;
})(globalThis);
