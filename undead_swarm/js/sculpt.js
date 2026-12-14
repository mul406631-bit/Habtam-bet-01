// Sculpting in code: bodies are described as soft shapes that melt into each other,
// then turned into a triangle surface ("surface nets") with smooth normals, soft shading
// in the folds and creases, and bone weights for animation.
const Noise=(()=>{
  // a block of random numbers prepared once: looking them up is much faster than making them
  const N=64,T=new Float32Array(N*N*N),rnd=seeded(1337);
  for(let i=0;i<T.length;i++)T[i]=rnd();
  function value(x,y,z){
    const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);let fx=x-ix,fy=y-iy,fz=z-iz;
    fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);fz=fz*fz*(3-2*fz);
    const x0=ix&63,x1=(ix+1)&63,y0=(iy&63)<<6,y1=((iy+1)&63)<<6,z0=(iz&63)<<12,z1=((iz+1)&63)<<12;
    const a=T[x0|y0|z0],b=T[x1|y0|z0],c=T[x0|y1|z0],d=T[x1|y1|z0],e=T[x0|y0|z1],f=T[x1|y0|z1],g=T[x0|y1|z1],k=T[x1|y1|z1];
    const p=a+(b-a)*fx,q=c+(d-c)*fx,r=e+(f-e)*fx,t=g+(k-g)*fx,u=p+(q-p)*fy;
    return u+(r+(t-r)*fy-u)*fz;
  }
  return {value};
})();

// A figure made of shapes. Every shape belongs to a bone and has a material tag.
class Sculpt {
  constructor(){this.parts=[];}
  // a rounded cone from a to b with radius ra and rb
  limb(a,b,ra,rb,o={}){
    const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l2=d[0]*d[0]+d[1]*d[1]+d[2]*d[2]||1e-9,r=Math.max(ra,rb);
    this.parts.push({type:0,a,d,l2,ra,rb,k:o.k??.025,cut:!!o.cut,bone:o.bone||0,tag:o.tag||0,
      min:[Math.min(a[0],b[0])-r,Math.min(a[1],b[1])-r,Math.min(a[2],b[2])-r],max:[Math.max(a[0],b[0])+r,Math.max(a[1],b[1])+r,Math.max(a[2],b[2])+r]});
    return this;
  }
  // an ellipsoid
  blob(c,r,o={}){
    this.parts.push({type:1,c,r,k:o.k??.025,cut:!!o.cut,bone:o.bone||0,tag:o.tag||0,
      min:[c[0]-r[0],c[1]-r[1],c[2]-r[2]],max:[c[0]+r[0],c[1]+r[1],c[2]+r[2]]});
    return this;
  }
  static one(p,x,y,z){
    if(p.type===0){
      const a=p.a,d=p.d;let t=((x-a[0])*d[0]+(y-a[1])*d[1]+(z-a[2])*d[2])/p.l2;t=t<0?0:t>1?1:t;
      const dx=x-a[0]-d[0]*t,dy=y-a[1]-d[1]*t,dz=z-a[2]-d[2]*t;
      return Math.sqrt(dx*dx+dy*dy+dz*dz)-(p.ra+(p.rb-p.ra)*t);
    }
    const c=p.c,r=p.r,qx=(x-c[0])/r[0],qy=(y-c[1])/r[1],qz=(z-c[2])/r[2];
    const k0=Math.sqrt(qx*qx+qy*qy+qz*qz),k1=Math.sqrt(qx*qx/(r[0]*r[0])+qy*qy/(r[1]*r[1])+qz*qz/(r[2]*r[2]));
    return k1<1e-9?-Math.min(r[0],r[1],r[2]):k0*(k0-1)/k1;
  }
  // distance to the whole figure (negative inside), using only the shapes in `list`
  static field(list,x,y,z){
    let d=1;
    for(let i=0;i<list.length;i++){
      const p=list[i],v=Sculpt.one(p,x,y,z),k=p.k;
      if(p.cut){                       // carve away, softly
        const h=Math.max(k-Math.abs(d+v),0)/(k||1);d=Math.max(d,-v)+h*h*k*.25;
      } else { const h=Math.max(k-Math.abs(d-v),0)/(k||1);d=Math.min(d,v)-h*h*k*.25; }
    }
    return d;
  }
  // Build the surface. cell = size of the grid, rough = [amount, scale] of surface noise
  // It pauses often (yield), so it can be built a little at a time while the game runs.
  *mesh(cell,rough=[],pad=.05){
    const parts=this.parts;
    const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
    for(const p of parts)if(!p.cut)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p.min[k]);hi[k]=Math.max(hi[k],p.max[k]);}
    for(let k=0;k<3;k++){lo[k]-=pad;hi[k]+=pad;}
    const n=[0,1,2].map(k=>Math.ceil((hi[k]-lo[k])/cell)+1),[nx,ny,nz]=n,nxy=nx*ny;
    const bumps=(x,y,z)=>{let s=0;for(const [amp,scale,sy=1] of rough)s+=(Noise.value(x*scale,y*scale*sy,z*scale)-.5)*amp;return s;};
    const B=4;                                   // work in blocks, so empty space costs little
    const near=(x0,y0,z0,x1,y1,z1,m)=>parts.filter(p=>p.min[0]-m<x1&&p.max[0]+m>x0&&p.min[1]-m<y1&&p.max[1]+m>y0&&p.min[2]-m<z1&&p.max[2]+m>z0);
    const val=new Float32Array(nx*ny*nz),done=new Uint8Array(nx*ny*nz);
    const bn=[0,1,2].map(k=>Math.ceil((n[k]-1)/B)),lists=new Array(bn[0]*bn[1]*bn[2]),far=[];
    const half=B*cell*.5*Math.sqrt(3),noiseMax=rough.reduce((s,r)=>s+r[0]*.5,0);
    for(let bz=0;bz<bn[2];bz++)for(let by=0;by<bn[1];by++)for(let bx=0;bx<bn[0];bx++){
      if(!(bx&7))yield;
      const x0=lo[0]+bx*B*cell,y0=lo[1]+by*B*cell,z0=lo[2]+bz*B*cell,s=B*cell;
      const list=near(x0,y0,z0,x0+s,y0+s,z0+s,Math.min(.07,.035+cell*2)),bi=bx+bn[0]*(by+bn[1]*bz);lists[bi]=list;
      const c=list.length?Sculpt.field(list,x0+s/2,y0+s/2,z0+s/2):1;
      if(Math.abs(c)>half*1.35+noiseMax){far.push([bx,by,bz,c]);continue;}
      for(let k=bz*B;k<=Math.min((bz+1)*B,nz-1);k++)for(let j=by*B;j<=Math.min((by+1)*B,ny-1);j++)for(let i=bx*B;i<=Math.min((bx+1)*B,nx-1);i++){
        const q=i+j*nx+k*nxy;if(done[q])continue;done[q]=1;
        const x=lo[0]+i*cell,y=lo[1]+j*cell,z=lo[2]+k*cell,f=Sculpt.field(list,x,y,z);
        val[q]=Math.abs(f)<noiseMax+cell*1.8?f+bumps(x,y,z):f;   // detail only near the surface
      }
    }
    for(const [bx,by,bz,c] of far)
      for(let k=bz*B;k<=Math.min((bz+1)*B,nz-1);k++)for(let j=by*B;j<=Math.min((by+1)*B,ny-1);j++)for(let i=bx*B;i<=Math.min((bx+1)*B,nx-1);i++){
        const q=i+j*nx+k*nxy;if(!done[q]){done[q]=1;val[q]=c<0?-1:1;}}
    // one point in every cell the surface passes through
    const id=new Int32Array(nx*ny*nz).fill(-1),pos=[],cells=[];
    const off=[0,1,nx,nx+1,nxy,nxy+1,nxy+nx,nxy+nx+1];
    const edges=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
    const c8=new Float32Array(8);
    for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
      if(!i&&!(j&31))yield;
      const q=i+j*nx+k*nxy;let mask=0;
      for(let m=0;m<8;m++){c8[m]=val[q+off[m]];if(c8[m]<0)mask|=1<<m;}
      if(mask===0||mask===255)continue;
      let sx=0,sy=0,sz=0,count=0;
      for(const [a,b] of edges){if((c8[a]<0)===(c8[b]<0))continue;const t=c8[a]/(c8[a]-c8[b]);
        sx+=(a&1)+((b&1)-(a&1))*t;sy+=((a>>1)&1)+(((b>>1)&1)-((a>>1)&1))*t;sz+=((a>>2)&1)+(((b>>2)&1)-((a>>2)&1))*t;count++;}
      id[q]=pos.length/3;pos.push(lo[0]+(i+sx/count)*cell,lo[1]+(j+sy/count)*cell,lo[2]+(k+sz/count)*cell);
      cells.push(Math.min(bn[0]-1,(i/B)|0)+bn[0]*(Math.min(bn[1]-1,(j/B)|0)+bn[1]*Math.min(bn[2]-1,(k/B)|0)));
    }
    // a square for every grid edge the surface crosses
    const tri=[];
    for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
      const q=i+j*nx+k*nxy,a=val[q]<0;
      for(const [step,u,w] of [[1,nx,nxy],[nx,nxy,1],[nxy,1,nx]]){
        if(a===(val[q+step]<0))continue;
        const v0=id[q-u-w],v1=id[q-w],v2=id[q],v3=id[q-u];
        if(v0<0||v1<0||v2<0||v3<0)continue;
        if(a)tri.push(v0,v1,v2,v0,v2,v3);else tri.push(v0,v2,v1,v0,v3,v2);
      }
    }
    // normals from the shape itself, plus shading where other surfaces are close
    const count=pos.length/3,nrm=new Float32Array(count*3),ao=new Float32Array(count),e=cell*.45;
    for(let v=0;v<count;v++){
      if(!(v&511))yield;
      const x=pos[v*3],y=pos[v*3+1],z=pos[v*3+2],l=lists[cells[v]];
      const f=(a,b,c)=>Sculpt.field(l,a,b,c)+bumps(a,b,c);
      let gx=f(x+e,y,z)-f(x-e,y,z),gy=f(x,y+e,z)-f(x,y-e,z),gz=f(x,y,z+e)-f(x,y,z-e);
      const m=Math.hypot(gx,gy,gz)||1;gx/=m;gy/=m;gz/=m;nrm[v*3]=gx;nrm[v*3+1]=gy;nrm[v*3+2]=gz;
      let shade=0;for(const [r,w] of [[.012,.35],[.028,.35],[.06,.3]]){const d=Sculpt.field(l,x+gx*r,y+gy*r,z+gz*r);shade+=w*Math.max(0,Math.min(1,(r-d)/r));}
      ao[v]=1-shade*.85;
    }
    // for every point: the shape it lies on, and how strongly nearby bones pull it
    const owner=v=>{const x=pos[v*3],y=pos[v*3+1],z=pos[v*3+2],l=lists[cells[v]];
      let best=null,bd=1e9;const pull=new Map();
      for(const p of l){if(p.cut)continue;const d=Sculpt.one(p,x,y,z);if(d<bd){bd=d;best=p;}
        const w=Math.exp(-Math.max(d,-.02)/.022);pull.set(p.bone,Math.max(pull.get(p.bone)||0,w));}
      // carved surfaces keep their own material
      for(const p of l){if(p.cut&&p.tag&&Math.abs(Sculpt.one(p,x,y,z))<cell*1.2){return {part:p,bone:best?best.bone:0,pull};}}
      return {part:best||parts[0],bone:best?best.bone:0,pull};};
    return {pos,nrm,ao,tri,count,owner};
  }
}
