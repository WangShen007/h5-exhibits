// Rest-space geometry. X runs down the cane; Y is height and Z is breadth.
// A convex ring profile gives a single, closed section for every plane that crosses it.
window.ClayModel = (() => {
  'use strict';
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
  const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  // 2-D hull; optional trailing members travel with the point (used by the cut ring).
  function hull(points) {
    const sorted=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    const p=sorted.filter((a,i)=>!i||Math.abs(a[0]-sorted[i-1][0])+Math.abs(a[1]-sorted[i-1][1])>1e-8);
    if(p.length<3)return p;
    const half=list=>{
      const s=[]; for(const v of list) {
        while(s.length>=2&&turn(s.at(-2),s.at(-1),v)<=1e-10)s.pop();
        s.push(v);
      }return s.slice(0,-1);
    };
    return half(p).concat(half(p.reverse()));
  }
  // Clip the FINITE pointer segment against the projected, counterclockwise silhouette.
  function intersection(poly,a,b) {
    let lo=0,hi=1;
    for(let j=0;j<poly.length;j++) {
      const p=poly[j],q=poly[(j+1)%poly.length],fa=turn(p,q,a),fb=turn(p,q,b),delta=fb-fa;
      if(Math.abs(delta)<1e-8){if(fa<0)return null;continue;}
      const t=-fa/delta;
      if(delta>0)lo=Math.max(lo,t);else hi=Math.min(hi,t);
      if(lo>hi)return null;
    }
    return {lo,hi,start:mix(a,b,lo),end:mix(a,b,hi)};
  }
  const inside=(poly,p)=>poly.every((a,i)=>turn(a,poly[(i+1)%poly.length],p)>=-1e-6);
  function edgeDepth(poly,p) {
    let d=Infinity;
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length];
      d=Math.min(d,turn(a,b,p)/Math.hypot(b[0]-a[0],b[1]-a[1]));
    }return d;
  }
  // Vertex: rest position, normal, unwrapped side UV, material (skin / old end / fresh cut).
  const P=v=>v.slice(0,3), vertex=(p,n,u,v,m)=>[...p,...n,u,v,m];
  const core=2.18, bevel=.15, length=core+bevel, tau=2*Math.PI;
  function cane() {
    const slices=32,around=96,rings=[],verts=[],tris=[],support=[],outline=[];
    const barrel=x=>1-.031*x/length-.029*(x/length)**2;
    for(let k=0;k<7;k++){
      const t=k*Math.PI/14,x=-core-bevel*Math.cos(t);
      rings.push([x,barrel(x)-.136*(1-Math.sin(t))]);
    }
    for(let k=0;k<=slices;k++){const x=core*(2*k/slices-1);rings.push([x,barrel(x)]);}
    for(let k=6;k>=0;k--){
      const t=k*Math.PI/14,x=core+bevel*Math.cos(t);
      rings.push([x,barrel(x)-.136*(1-Math.sin(t))]);
    }
    function pos(i,t) {
      const [x,r]=rings[i],w=r*(1+.019*Math.cos(3*t+.36)+.010*Math.sin(2*t+.41)+.0035*Math.cos(5*t-.52));
      return [x,.815*w*Math.sin(t),.94*w*Math.cos(t)];
    }
    for(let i=0;i<rings.length;i++){
      const row=[];
      for(let k=0;k<=around;k++){
        const t=tau*k/around,p=pos(i,t);
        const dx=sub(pos(Math.min(rings.length-1,i+1),t),pos(Math.max(0,i-1),t));
        const n=i===0?[-1,0,0]:i===rings.length-1?[1,0,0]:unit(cross(dx,sub(pos(i,t+.0001),pos(i,t-.0001))));
        row.push(vertex(p,n,.5+p[0]/(2*length),k/around,0));
        if(k<around){
          outline.push(p);
          if(k%3===0&&(i%3===0||i===rings.length-1))support.push(p);
        }
      }
      verts.push(row);
      if(i)for(let k=0;k<around;k++){
        const a=verts[i-1][k],b=row[k],c=row[k+1],d=verts[i-1][k+1];
        tris.push([a,b,c],[a,c,d]);
      }
    }
    for(const s of [-1,1]){
      const i=s<0?0:rings.length-1,n=[s,0,0],c=vertex([s*length,0,0],n,0,0,1);
      for(let k=0;k<around;k++){
        const a=vertex(P(verts[i][k]),n,0,0,1),b=vertex(P(verts[i][k+1]),n,0,0,1);
        tris.push(s<0?[c,a,b]:[c,b,a]);
      }
    }
    return {tris,support,outline};
  }
  // The two clipped shells and both caps are made in the SAME coordinates.
  // Intersections interpolate all vertex attributes, including the UV seam.
  function bisect(stock,normal,offset,along,eye) {
    const side=[[],[]],edge=[],signed=v=>normal[0]*v[0]+normal[1]*v[1]+normal[2]*v[2]-offset;
    for(const tri of stock.tris) {
      const d=tri.map(v=>{const h=signed(v);return Math.abs(h)<1e-8?0:h;});
      if(d.every(h=>h>0)){side[1].push(tri);continue;}
      if(d.every(h=>h<0)){side[0].push(tri);continue;}
      const halves=[[],[]];
      for(let j=0;j<3;j++){
        const k=(j+1)%3,v=tri[j];
        if(d[j]===0)edge.push(P(v));
        if(d[j]>=0)halves[1].push(v); if(d[j]<=0)halves[0].push(v);
        if(d[j]*d[k]<0) {
          const t=d[j]/(d[j]-d[k]),m=mix(v,tri[k],t);
          edge.push(P(m));halves[0].push(m);halves[1].push(m);
        }
      }
      halves.forEach((poly,i)=>{for(let j=1;j+1<poly.length;j++)side[i].push([poly[0],poly[j],poly[j+1]]);});
    }
    const ring=hull(edge.map(p=>[dot(p,along),dot(p,eye),p])).map(p=>p[2]);
    if(ring.length<3)return null;
    const centre=mul(ring.reduce((s,p)=>add(s,p),[0,0,0]),1/ring.length);
    const parts=side.map((tris,i)=>{
      const sign=i?1:-1,n=mul(normal,-sign),c=vertex(centre,n,0,0,2);
      const rim=ring.map(p=>vertex(p,n,0,0,2));
      for(let j=0;j<rim.length;j++){
        const a=rim[j],b=rim[(j+1)%rim.length];tris.push(i?[c,b,a]:[c,a,b]);
      }
      return {tris,support:stock.support.filter(p=>sign*signed(p)>=0).concat(ring),sign};
    });
    const depth=ring.map(p=>dot(p,eye)),back=Math.min(...depth),front=Math.max(...depth);
    const hinge=add(centre,mul(eye,back+.13*(front-back)-dot(centre,eye)));
    return {parts,normal,along,centre,hinge,offset,ring};
  }
  return {add,sub,mul,dot,cross,unit,mix,clamp,hull,intersection,inside,edgeDepth,cane,bisect,length};
})();
