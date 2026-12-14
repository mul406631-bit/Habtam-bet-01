// Organic characters are "sculpted" from soft shapes, turned into one smooth mesh
// (surface nets) and bound to bones, so joints bend without gaps.
const Sculpt = (()=>{
  // round cone between a and b (radius ra -> rb)
  const cone=(bone,a,b,ra,rb,col,o={})=>({type:0,bone,a,b,ra,rb,col,k:.07,...o});
  // ellipsoid with centre c and radii r
  const ball=(bone,c,r,col,o={})=>({type:1,bone,a:c,r,col,k:.07,...o});

  function prepare(prims){
    for(const p of prims){
      const m=.2;
      if(p.type===0){const R=Math.max(p.ra,p.rb)+m;
        p.lo=p.a.map((v,i)=>Math.min(v,p.b[i])-R);p.hi=p.a.map((v,i)=>Math.max(v,p.b[i])+R);
        p.d=p.b.map((v,i)=>v-p.a[i]);p.l2=p.d[0]*p.d[0]+p.d[1]*p.d[1]+p.d[2]*p.d[2]||1e-6;
      } else {p.lo=p.a.map((v,i)=>v-p.r[i]-m);p.hi=p.a.map((v,i)=>v+p.r[i]+m);}
    }
    return prims;
  }
  function dist(p,x,y,z){
    if(p.type===0){
      const ax=x-p.a[0],ay=y-p.a[1],az=z-p.a[2],d=p.d;
      let t=(ax*d[0]+ay*d[1]+az*d[2])/p.l2;t=t<0?0:t>1?1:t;
      const dx=ax-d[0]*t,dy=ay-d[1]*t,dz=az-d[2]*t;
      return Math.sqrt(dx*dx+dy*dy+dz*dz)-(p.ra+(p.rb-p.ra)*t);
    }
    const qx=(x-p.a[0])/p.r[0],qy=(y-p.a[1])/p.r[1],qz=(z-p.a[2])/p.r[2];
    const k0=Math.sqrt(qx*qx+qy*qy+qz*qz),a=qx/p.r[0],b=qy/p.r[1],c=qz/p.r[2],k1=Math.sqrt(a*a+b*b+c*c);
    return k1<1e-6?-Math.min(p.r[0],p.r[1],p.r[2]):k0*(k0-1)/k1;
  }
  function field(prims,x,y,z){
    let d=1;
    for(let i=0;i<prims.length;i++){
      const p=prims[i],lo=p.lo,hi=p.hi;
      if(x<lo[0]||x>hi[0]||y<lo[1]||y>hi[1]||z<lo[2]||z>hi[2]) continue;
      const e=dist(p,x,y,z),h=Math.max(p.k-Math.abs(d-e),0)/p.k;
      d=Math.min(d,e)-h*h*p.k*.25;
    }
    return d;
  }
  function normal(prims,p){
    const e=.012,[x,y,z]=p;
    return V.norm([field(prims,x+e,y,z)-field(prims,x-e,y,z),field(prims,x,y+e,z)-field(prims,x,y-e,z),field(prims,x,y,z+e)-field(prims,x,y,z-e)]);
  }
  // walk from outside towards `to` and return the first point on the skin
  function surface(prims,from,to,offset=0){
    const d=V.sub(to,from),len=V.len(d),n=Math.ceil(len/.02);let prev=0;
    for(let i=1;i<=n;i++){
      const t=i/n,q=V.add(from,V.mul(d,t));
      if(field(prims,...q)<0){
        let a=prev,b=t;for(let k=0;k<9;k++){const m=(a+b)/2;if(field(prims,...V.add(from,V.mul(d,m)))<0)b=m;else a=m;}
        const s=V.add(from,V.mul(d,a)),nn=normal(prims,s);return {p:V.add(s,V.mul(nn,offset)),n:nn};
      }
      prev=t;
    }
    return null;
  }
  // three strongest bones for a point near the skin
  function weights(prims,p,soft=.13,ds){
    const near=new Map();let min=1;
    for(let i=0;i<prims.length;i++){const q=prims[i];if(q.noBind) continue;const d=ds?ds[i]:dist(q,...p);if(d<min)min=d;const old=near.get(q.bone);if(old===undefined||d<old)near.set(q.bone,d);}
    const list=[...near].map(([bone,d])=>{const w=Math.max(0,1-(d-min)/soft);return [bone,w*w*w];}).filter(a=>a[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,3);
    const sum=list.reduce((s,a)=>s+a[1],0)||1;
    while(list.length<3) list.push([0,0]);
    return [list[0][0],list[1][0],list[2][0],list[0][1]/sum,list[1][1]/sum,list[2][1]/sum];
  }
  function colour(prims,ds){
    let min=1;for(const d of ds) if(d<min)min=d;
    const c=[0,0,0];let sum=0;
    for(let i=0;i<prims.length;i++){const w=Math.exp(-(ds[i]-min)*70);if(w<.002)continue;const col=prims[i].col;c[0]+=col[0]*w;c[1]+=col[1]*w;c[2]+=col[2]*w;sum+=w;}
    return c.map(v=>v/sum);
  }
  // surface nets over a regular grid
  function polygonise(prims,cell){
    prepare(prims);
    const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
    for(const p of prims)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p.lo[k]+.14);hi[k]=Math.max(hi[k],p.hi[k]-.14);}
    const n=lo.map((v,k)=>Math.ceil((hi[k]-v)/cell)+2),[nx,ny,nz]=n;
    const F=new Float32Array(nx*ny*nz),at=(i,j,k)=>i+nx*(j+ny*k);
    // Work in small blocks: each only looks at the shapes that reach it, and blocks
    // far from the skin are filled with one value. The mesh is the same, found much sooner.
    const B=6,pad=cell*2+.02,bx=Math.ceil(nx/B),by=Math.ceil(ny/B),bz=Math.ceil(nz/B),near=new Array(bx*by*bz);
    for(let c=0;c<bz;c++)for(let b=0;b<by;b++)for(let a=0;a<bx;a++){
      const i0=a*B,j0=b*B,k0=c*B,i1=Math.min(nx,i0+B),j1=Math.min(ny,j0+B),k1=Math.min(nz,k0+B);
      const p0=[lo[0]+i0*cell,lo[1]+j0*cell,lo[2]+k0*cell],p1=[lo[0]+(i1-1)*cell,lo[1]+(j1-1)*cell,lo[2]+(k1-1)*cell];
      const list=near[a+bx*(b+by*c)]=prims.filter(q=>q.lo.every((v,n)=>v<=p1[n]+pad&&q.hi[n]>=p0[n]-pad));
      const r=Math.hypot(p1[0]-p0[0],p1[1]-p0[1],p1[2]-p0[2])/2;
      const mid=field(list,(p0[0]+p1[0])/2,(p0[1]+p1[1])/2,(p0[2]+p1[2])/2);
      // a value of 1 means "no shape here"; it says nothing about the distance
      const far=!list.length||(mid<.999&&Math.abs(mid)>r*2+.04);
      for(let k=k0;k<k1;k++)for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++)
        F[at(i,j,k)]=!list.length?1:far?mid:field(list,lo[0]+i*cell,lo[1]+j*cell,lo[2]+k*cell);
    }
    const ids=new Int32Array(nx*ny*nz).fill(-1),pos=[],nrm=[],idx=[];
    const corners=[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]];
    const edges=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
    const val=new Float32Array(8),step=Int32Array.from(corners,o=>at(...o));
    for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
      const base=at(i,j,k);let mask=0;
      for(let c=0;c<8;c++){const v=F[base+step[c]];val[c]=v;if(v<0)mask|=1<<c;}
      if(mask===0||mask===255) continue;
      let x=0,y=0,z=0,m=0;
      for(const [a,b] of edges){
        if((val[a]<0)===(val[b]<0)) continue;
        const t=val[a]/(val[a]-val[b]),A=corners[a],B=corners[b];
        x+=A[0]+(B[0]-A[0])*t;y+=A[1]+(B[1]-A[1])*t;z+=A[2]+(B[2]-A[2])*t;m++;
      }
      let p=[lo[0]+(i+x/m)*cell,lo[1]+(j+y/m)*cell,lo[2]+(k+z/m)*cell];
      const list=near[(i/B|0)+bx*((j/B|0)+by*(k/B|0))];
      const nn=normal(list,p),d=field(list,...p);
      p=V.sub(p,V.mul(nn,Math.max(-cell,Math.min(cell,d))));
      ids[at(i,j,k)]=pos.length;pos.push(p);nrm.push(normal(list,p));
    }
    const quad=(a,b,c,d,flip)=>{if(a<0||b<0||c<0||d<0)return;if(flip)idx.push(a,c,b,a,d,c);else idx.push(a,b,c,a,c,d);};
    for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
      const base=at(i,j,k),s=F[base]<0,sx=s!==(F[base+1]<0),sy=s!==(F[base+nx]<0),sz=s!==(F[base+nx*ny]<0);
      if(!sx&&!sy&&!sz) continue;
      if(sx) quad(ids[at(i,j-1,k-1)],ids[at(i,j,k-1)],ids[at(i,j,k)],ids[at(i,j-1,k)],!s);
      if(sy) quad(ids[at(i-1,j,k-1)],ids[at(i-1,j,k)],ids[at(i,j,k)],ids[at(i,j,k-1)],!s);
      if(sz) quad(ids[at(i-1,j-1,k)],ids[at(i,j-1,k)],ids[at(i,j,k)],ids[at(i-1,j,k)],!s);
    }
    return {pos,nrm,idx};
  }
  // is the point close enough for this shape to matter?
  const inside=(q,p)=>p[0]>=q.lo[0]&&p[0]<=q.hi[0]&&p[1]>=q.lo[1]&&p[1]<=q.hi[1]&&p[2]>=q.lo[2]&&p[2]<=q.hi[2];
  // finished skinned mesh: material is shared, colour comes from the shapes
  function body(R,prims,cell,material,tune){
    const m=polygonise(prims,cell),b=new Builder(),skin=new Float32Array(m.pos.length*6);
    b.m=material;
    for(let i=0;i<m.pos.length;i++){
      const p=m.pos[i],close=prims.filter(q=>inside(q,p));
      const ds=close.map(q=>dist(q,p[0],p[1],p[2]));   // measured once, used twice
      let c=colour(close,ds);if(tune)c=tune(p,m.nrm[i],c);
      b.color=c;b.vert(p,m.nrm[i]);skin.set(weights(close,p,.13,ds),i*6);
    }
    for(const i of m.idx) b.i.push(i);
    return R.mesh(b,skin);
  }
  // turn an ordinary Builder into a skinned mesh; boneFor(position) gives 6 numbers
  function bind(R,b,boneFor){
    const skin=new Float32Array(b.v.length/15*6);
    for(let i=0;i<b.v.length/15;i++) skin.set(boneFor([b.v[i*15],b.v[i*15+1],b.v[i*15+2]]),i*6);
    return R.mesh(b,skin);
  }
  const rigid=bone=>()=>[bone,0,0,1,0,0];
  // the same smooth shapes as a plain (not animated) part of a Builder
  function add(b,prims,cell){
    const m=polygonise(prims,cell),first=b.n;
    for(let i=0;i<m.pos.length;i++){
      const p=m.pos[i],close=prims.filter(q=>inside(q,p));
      b.color=colour(close,close.map(q=>dist(q,p[0],p[1],p[2])));b.vert(p,m.nrm[i]);
    }
    for(const i of m.idx) b.i.push(first+i);
  }
  return {cone,ball,prepare,field,normal,surface,weights,polygonise,body,bind,rigid,add};
})();
