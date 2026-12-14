// Mesh builder. Vertex layout: position(3) normal(3) uv(2) color(3) material(4)
// material = [shine, gloss, light given off, kind]
const KIND = {SOLID:0, METAL:2, STRIPES:3, WALL:4, GLOW:5, DECAL:6, GROUND:7, FLESH:8, GLASS:9, CHAIN:10};
const hex = h => [((h>>16)&255)/255, ((h>>8)&255)/255, (h&255)/255];
const mat = (shine=0.05, gloss=16, emissive=0, kind=0) => [shine,gloss,emissive,kind];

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
  with(xf,fn){ const old=this.xf; this.xf=old?M.mul(old,xf):xf; fn(); this.xf=old; return this; }
  quad(a,b,c,d,uvs=[[0,0],[1,0],[1,1],[0,1]],normal){
    const n = normal || V.norm(V.cross(V.sub(b,a),V.sub(d,a)));
    const k=[a,b,c,d].map((p,j)=>this.vert(p,n,uvs[j]));
    this.tri(k[0],k[1],k[2]); this.tri(k[0],k[2],k[3]);
  }
  // one flat triangle (used for rocks)
  flat(a,b,c){const n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)));this.tri(this.vert(a,n),this.vert(b,n),this.vert(c,n));}
  // box with bevelled edges; uv are in world units so painted patterns keep their size
  box(cx,cy,cz,sx,sy,sz,bevel=0){
    const h=[sx/2,sy/2,sz/2],b=Math.min(bevel,h[0]*.9,h[1]*.9,h[2]*.9),c=[cx,cy,cz];
    const P=(s,axis)=>c.map((v,k)=>v+s[k]*(h[k]-(k===axis?0:b)));   // corner s as seen on face `axis`
    for(let a=0;a<3;a++)for(const side of [-1,1]){
      const u=(a+1)%3,w=(a+2)%3,n=[0,0,0];n[a]=side;
      const q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{const s=[0,0,0];s[a]=side;s[u]=i;s[w]=j;return P(s,a);});
      this.quad(...q,q.map(p=>a===0?[p[2],p[1]]:a===1?[p[0],p[2]]:[p[0],p[1]]),n);
    }
    if(!b) return this;
    // the twelve narrow bevel faces and eight corners
    for(let a=0;a<3;a++){const u=(a+1)%3,w=(a+2)%3;
      for(const i of [-1,1])for(const j of [-1,1]){
        const s0=[0,0,0],s1=[0,0,0];s0[a]=-1;s1[a]=1;s0[u]=s1[u]=i;s0[w]=s1[w]=j;
        const n=[0,0,0];n[u]=i;n[w]=j;
        this.quad(P(s0,u),P(s1,u),P(s1,w),P(s0,w),[[0,0],[1,0],[1,.1],[0,.1]],V.norm(n));
      }}
    for(const i of [-1,1])for(const j of [-1,1])for(const k of [-1,1]){const s=[i,j,k],n=V.norm(s);
      this.tri(this.vert(P(s,0),n),this.vert(P(s,1),n),this.vert(P(s,2),n));}
    return this;
  }
  // square bar between two points
  beam(a,b,r){
    const d=V.norm(V.sub(b,a)), up=Math.abs(d[1])>.9?[1,0,0]:[0,1,0];
    const s=V.mul(V.norm(V.cross(d,up)),r), t=V.mul(V.norm(V.cross(d,s)),r);
    const c=[[1,1],[-1,1],[-1,-1],[1,-1]].map(([i,j])=>V.add(V.mul(s,i),V.mul(t,j)));
    for(let k=0;k<4;k++){const p=c[k],q=c[(k+1)%4];this.quad(V.add(a,p),V.add(a,q),V.add(b,q),V.add(b,p),undefined,V.norm(V.add(p,q)));}
    this.quad(...c.map(p=>V.add(a,p)),undefined,V.mul(d,-1));this.quad(...c.map(p=>V.add(b,p)),undefined,d);
    return this;
  }
  // round bar or cone between two points
  cyl(a,b,r0,r1=r0,seg=16,caps=true){
    const d=V.norm(V.sub(b,a)), up=Math.abs(d[1])>.9?[1,0,0]:[0,1,0];
    const s=V.norm(V.cross(d,up)), t=V.cross(d,s), len=V.len(V.sub(b,a)), slope=(r0-r1)/len;
    const ring=(p,r,v)=>Array.from({length:seg+1},(_,i)=>{const an=i/seg*Math.PI*2,out=V.add(V.mul(s,Math.cos(an)),V.mul(t,Math.sin(an)));
      return this.vert(V.add(p,V.mul(out,r)),V.norm(V.add(out,V.mul(d,slope))),[an*Math.max(r0,r1),v]);});
    const A=ring(a,r0,0),B=ring(b,r1,len);
    for(let i=0;i<seg;i++){this.tri(A[i],A[i+1],B[i+1]);this.tri(A[i],B[i+1],B[i]);}
    if(caps) for(const [p,r,n] of [[a,r0,V.mul(d,-1)],[b,r1,d]]){ if(r<.001) continue;
      const mid=this.vert(p,n),edge=Array.from({length:seg+1},(_,i)=>{const an=i/seg*Math.PI*2;return this.vert(V.add(p,V.add(V.mul(s,Math.cos(an)*r),V.mul(t,Math.sin(an)*r))),n);});
      for(let i=0;i<seg;i++)this.tri(mid,edge[i],edge[i+1]);}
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
  // revolve a [radius, height] profile around the Y axis
  turn(profile, seg=24, styleFn){
    const rows=profile.map(([r,y])=>Array.from({length:seg},(_,i)=>{const a=i/seg*Math.PI*2;return [Math.cos(a)*r,y,Math.sin(a)*r]}));
    return this.grid(rows,styleFn,true,true);
  }
  ball(c,r,seg=24,rings=14){
    return this.with(M.chain(M.translate(...c),M.scale(r[0],r[1],r[2])),()=>
      this.turn(Array.from({length:rings+1},(_,i)=>{const a=-Math.PI/2+i/rings*Math.PI;return [Math.max(.0001,Math.cos(a)),Math.sin(a)];}),seg));
  }
}
