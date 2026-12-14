// Mesh builder. Vertex layout: position(3) normal(3) uv(2) color(3) material(4)
// material = [reflectivity, gloss, emissive, kind]
// the renderer treats each kind of surface differently
const KIND = {SOLID:0, PAINT:1, CROWD:2, SCREEN:3, FLOOR:4, GLOW:5, DISC:6, BEAM:7};
const hex = h => [((h>>16)&255)/255, ((h>>8)&255)/255, (h&255)/255];
const mat = (reflect=0.02, gloss=16, emissive=0, kind=0) => [reflect,gloss,emissive,kind];

class Builder {
  constructor(){ this.v=[]; this.i=[]; this.n=0; this.color=[1,1,1]; this.m=mat(); this.xf=null; }
  style(color, m){ this.color = typeof color==='number'?hex(color):color; if(m) this.m=m; return this; }
  vert(p,n,uv=[0,0]){
    if(this.xf){ p=M.point(this.xf,p); n=V.norm(M.dir(this.xf,n)); }
    const c=this.color,m=this.m;  // written out: spreading arrays here is slow
    this.v.push(p[0],p[1],p[2], n[0],n[1],n[2], uv[0],uv[1], c[0],c[1],c[2], m[0],m[1],m[2],m[3]);
    return this.n++;
  }
  tri(a,b,c){ this.i.push(a,b,c); }
  quad(a,b,c,d,uvs=[[0,0],[1,0],[1,1],[0,1]],normal){
    const n = normal || V.norm(V.cross(V.sub(b,a),V.sub(d,a)));
    const k=[a,b,c,d].map((p,j)=>this.vert(p,n,uvs[j]));
    this.tri(k[0],k[1],k[2]); this.tri(k[0],k[2],k[3]);
  }
  with(xf,fn){ const old=this.xf; this.xf=old?M.mul(old,xf):xf; fn(); this.xf=old; return this; }
  box(cx,cy,cz,sx,sy,sz){
    const x0=cx-sx/2,x1=cx+sx/2,y0=cy-sy/2,y1=cy+sy/2,z0=cz-sz/2,z1=cz+sz/2;
    this.quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]);
    this.quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]);
    this.quad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]);
    this.quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]);
    this.quad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]);
    this.quad([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]);
    return this;
  }
  // square beam between two points (trusses, struts, poles)
  beam(a,b,r){
    const d=V.norm(V.sub(b,a)), up=Math.abs(d[1])>.9?[1,0,0]:[0,1,0];
    const s=V.mul(V.norm(V.cross(d,up)),r), t=V.mul(V.norm(V.cross(d,s)),r);
    const c=[[1,1],[-1,1],[-1,-1],[1,-1]].map(([i,j])=>V.add(V.mul(s,i),V.mul(t,j)));
    for(let k=0;k<4;k++){const p=c[k],q=c[(k+1)%4];this.quad(V.add(a,p),V.add(a,q),V.add(b,q),V.add(b,p),undefined,V.norm(V.add(p,q)));}
    return this;
  }
  // surface from a grid of points: rows x cols, with smooth normals
  grid(rows, styleFn, closeCols=false, flip=false){
    const R=rows.length, C=rows[0].length;
    const nrm=rows.map((row,r)=>row.map((p,c)=>{
      const cp=closeCols?(c-1+C)%C:Math.max(c-1,0), cn=closeCols?(c+1)%C:Math.min(c+1,C-1);
      const du=V.sub(rows[r][cn],rows[r][cp]);
      const dv=V.sub(rows[Math.min(r+1,R-1)][c],rows[Math.max(r-1,0)][c]);
      let n=V.norm(V.cross(du,dv)); return flip?V.mul(n,-1):n;
    }));
    const cols=closeCols?C:C-1;
    for(let r=0;r<R-1;r++)for(let c=0;c<cols;c++){
      const c2=(c+1)%C;
      if(styleFn) styleFn(r,c);
      const a=this.vert(rows[r][c],nrm[r][c],[c/cols,r/(R-1)]), b=this.vert(rows[r][c2],nrm[r][c2],[(c+1)/cols,r/(R-1)]),
            d=this.vert(rows[r+1][c],nrm[r+1][c],[c/cols,(r+1)/(R-1)]), e=this.vert(rows[r+1][c2],nrm[r+1][c2],[(c+1)/cols,(r+1)/(R-1)]);
      this.tri(a,b,e); this.tri(a,e,d);
    }
    return this;
  }
  // revolve a [radius, axial] profile around the X axis
  lathe(profile, seg=24, styleFn){
    const rows=profile.map(([r,x])=>Array.from({length:seg},(_,i)=>{const a=i/seg*Math.PI*2;return [x,Math.cos(a)*r,Math.sin(a)*r]}));
    return this.grid(rows,styleFn,true,true);
  }
  ellipsoid(cx,cy,cz,rx,ry,rz,seg=14,rings=8,jitter=0,rnd=Math.random){
    const rows=[];
    for(let r=0;r<=rings;r++){
      const phi=-Math.PI/2+r/rings*Math.PI;
      rows.push(Array.from({length:seg},(_,i)=>{const a=i/seg*Math.PI*2,j=(r===0||r===rings)?1:1+(rnd()-.5)*jitter;
        return [cx+Math.cos(phi)*Math.cos(a)*rx*j, cy+Math.sin(phi)*ry*j, cz+Math.cos(phi)*Math.sin(a)*rz*j];}));
    }
    return this.grid(rows,null,true,true);
  }
}
