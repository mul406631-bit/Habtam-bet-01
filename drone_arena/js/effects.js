// Light effects drawn on top of the scene: glow sprites, sparks and ribbons of light.
const CORNERS=[-1,-1,1,-1,1,1,-1,-1,1,1,-1,1];
// round glows and sparks; the buffer is written again every frame
class Glows {
  constructor(max=1400){this.max=max;this.data=new Float32Array(max*72);this.count=0;this.sparks=[];}
  begin(){this.count=0;}
  // shape 0 = soft glow, 2 = lens streak
  sprite(p,size,col,alpha=1,shape=0,rot=0){
    if(this.count>=this.max||alpha<=.004) return;
    const d=this.data;let o=this.count*72;
    for(let c=0;c<6;c++){
      d[o]=p[0];d[o+1]=p[1];d[o+2]=p[2];d[o+3]=CORNERS[c*2];d[o+4]=CORNERS[c*2+1];d[o+5]=col[0];d[o+6]=col[1];d[o+7]=col[2];d[o+8]=alpha;d[o+9]=size;d[o+10]=rot;d[o+11]=shape;o+=12;
    }
    this.count++;
  }
  // o: gravity, drag, shape, spin (confetti flutters, sparks fall)
  spark(p,v,life,size,col,o){if(this.sparks.length<this.max-500)this.sparks.push({p:p.slice(),v,life,size,col,age:0,grav:-2.2,drag:1.6,shape:0,spin:0,rot:0,...o});}
  clear(){this.sparks.length=0;this.count=0;this.due=0;}
  step(dt){
    this.sparks=this.sparks.filter(q=>{
      q.age+=dt;if(q.age>=q.life) return false;
      const k=Math.exp(-q.drag*dt);q.v[0]*=k;q.v[1]=q.v[1]*k+q.grav*dt;q.v[2]*=k;
      for(let a=0;a<3;a++) q.p[a]+=q.v[a]*dt;
      q.rot+=q.spin*dt;
      return q.p[1]>0;
    });
  }
  drawSparks(){for(const q of this.sparks){const left=1-q.age/q.life;
    this.sprite(q.p,q.shape===1?q.size:q.size*(.4+.6*left),q.col,Math.min(1,left*1.8),q.shape,q.rot);}}
  colour(){const c=[[1,.08,.12],[.08,.4,1],[1,.65,.03],[.06,.85,.2],[.9,.9,1],[.85,.12,1]];return c[Math.random()*c.length|0];}
  confetti(dt,at){
    const r=Math.random;this.due=(this.due||0)+70*dt;
    for(;this.due>=1;this.due--) this.spark([at.x+(r()-.5)*12,6+r()*2.5,at.z+(r()-.5)*12],[(r()-.5)*1.6,-1-r(),(r()-.5)*1.2],
      5,.07,this.colour(),{grav:-.9,drag:.4,shape:1,spin:(r()-.5)*9,rot:r()*6.3});
  }
  cannon(at,toward){
    const r=Math.random;
    for(let i=0;i<110;i++) this.spark(at,[toward[0]*(.4+r()*1.3)+(r()-.5)*3,4+r()*8,toward[2]*(.4+r()*1.3)+(r()-.5)*3],
      2.8+r()*1.6,.075,this.colour(),{grav:-3.4,drag:1.0,shape:1,spin:(r()-.5)*11,rot:r()*6.3});
  }
  firework(at){
    const r=Math.random,col=this.colour().map(v=>v*1.6),p=[at[0]+(r()-.5)*14,at[1]+r()*5,at[2]+(r()-.5)*18];
    for(let i=0;i<52;i++){const a=r()*6.283,z=r()*2-1,s=Math.sqrt(1-z*z),v=5+r()*3.5;
      this.spark(p,[Math.cos(a)*s*v,z*v,Math.sin(a)*s*v],1+r()*.7,.24,col,{grav:-2.6,drag:1.4});}
  }
}
// flat or camera-facing bands of light
class Ribbons {
  constructor(max=9000){this.max=max;this.data=new Float32Array(max*8);this.count=0;}
  begin(){this.count=0;}
  vert(p,c,a,side){const o=this.count*8,d=this.data;d[o]=p[0];d[o+1]=p[1];d[o+2]=p[2];d[o+3]=c[0];d[o+4]=c[1];d[o+5]=c[2];d[o+6]=a;d[o+7]=side;this.count++;}
  // points: [{p, w (half width), a (opacity)}]; with eye the band turns to the viewer, without it lies flat
  line(points,col,eye){
    let prev=null;
    for(let i=0;i<points.length;i++){
      const q=points[i],dir=V.sub(points[Math.min(i+1,points.length-1)].p,points[Math.max(i-1,0)].p);
      let s=eye?V.cross(dir,V.sub(eye,q.p)):[-dir[2],0,dir[0]];
      s=V.mul(V.norm(s),q.w);
      const cur={l:V.sub(q.p,s),r:V.add(q.p,s),a:q.a};
      if(prev&&this.count+6<=this.max){
        this.vert(prev.l,col,prev.a,-1);this.vert(prev.r,col,prev.a,1);this.vert(cur.r,col,cur.a,1);
        this.vert(prev.l,col,prev.a,-1);this.vert(cur.r,col,cur.a,1);this.vert(cur.l,col,cur.a,-1);
      }
      prev=cur;
    }
  }
}
