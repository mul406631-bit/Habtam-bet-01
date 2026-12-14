// Smoke, spray, sparks, flames, fireworks and confetti (camera-facing quads).
const CORNERS=[-1,-1,1,-1,1,1,-1,-1,1,1,-1,1];
class Particles {
  constructor(max=1300){this.max=max;this.list=[];this.data=new Float32Array(max*72);this.count=0;this.acc=0;}
  clear(){this.list.length=0;this.count=0;}
  add(p){if(this.list.length<this.max)this.list.push({age:0,rot:Math.random()*6.3,spin:0,grow:0,drag:0,grav:0,shape:0,...p});}
  local(car,x,y,z){const c=Math.cos(car.yaw),s=Math.sin(car.yaw);return [car.pos[0]+x*c+z*s,car.pos[1]+y,car.pos[2]-x*s+z*c];}
  tyres(car,dt,power){
    for(const side of [-1,1]){
      if(Math.random()>dt*20*power) continue;
      const r=()=>Math.random()-.5, back=this.local(car,0,0,1), dir=V.sub(back,car.pos);
      this.add({p:this.local(car,side*(1.02+r()*.3),.22,1.75+r()*.4),v:[dir[0]*(1+Math.random()*2)+r()*1.4,.35+Math.random()*.8,dir[2]*(1+Math.random()*2)+r()*1.4],
        life:.9+Math.random()*.6,size:.22,grow:.8,drag:1.2,spin:r()*1.5,col:[.62,.62,.70],alpha:.32*power});
    }
  }
  exhaust(car){
    const side=Math.random()<.5?-1:1, back=V.sub(this.local(car,0,0,1),car.pos);
    this.add({p:this.local(car,side*.58,.36,2.38),v:[back[0]*2.2,.25,back[2]*2.2],life:.55,size:.09,grow:.75,drag:2,col:[.45,.45,.52],alpha:.42});
    if(Math.random()<.25) this.add({p:this.local(car,side*.58,.36,2.36),v:[back[0]*1.5,0,back[2]*1.5],life:.1,size:.17,col:[3.4,1.2,.2],alpha:.9});
  }
  confetti(dt){
    const cols=[[1,.07,.1],[.05,.25,1],[1,.62,.02],[.04,.7,.15],[1,1,1],[.75,.1,.9]];
    this.acc+=dt*95;
    while(this.acc>=1){this.acc--;const r=Math.random;
      this.add({p:[(r()-.5)*17,6.5+r()*3,-9+r()*10],v:[(r()-.5)*1.6,-1-r(),(r()-.5)*1.2],life:5,size:.085,spin:(r()-.5)*9,drag:.4,grav:-.9,shape:1,col:cols[r()*cols.length|0],alpha:1});}
  }
  forward(car){return V.sub(this.local(car,0,0,-1),car.pos);}
  spray(car,dt,speed){
    if(speed<18) return;
    const f=this.forward(car),r=()=>Math.random()-.5;
    for(const side of [-1,1]){
      if(Math.random()>dt*22) continue;
      this.add({p:this.local(car,side*(1+r()*.3),.16,2.1+r()*.5),v:[f[0]*speed*.62+r()*2,.5+Math.random(),f[2]*speed*.62+r()*2],
        life:.42,size:.2,grow:2.1,drag:.5,col:[.55,.62,.78],alpha:.13});
    }
  }
  sparks(car,speed,count){
    const f=this.forward(car),r=()=>Math.random()-.5,side=Math.random()<.5?-1:1;
    for(let i=0;i<count;i++){const k=.66+Math.random()*.26;
      this.add({p:this.local(car,side*.95+r()*.4,.09,1.7+r()*.5),v:[f[0]*speed*k+r()*8,1+Math.random()*3.5,f[2]*speed*k+r()*8],
        life:.22+Math.random()*.35,size:.045,grav:-12,drag:.6,col:[4,1.9,.35],alpha:1,trail:true});}
  }
  boost(car,speed){
    const f=this.forward(car);
    for(const side of [-1,1]) for(let i=0;i<2;i++){const k=.9+Math.random()*.05;
      this.add({p:this.local(car,side*.58,.36,2.4+i*.22),v:[f[0]*speed*k,0,f[2]*speed*k],life:.07+Math.random()*.06,size:.24-i*.08,col:i?[3.2,1,.15]:[.5,1.2,4],alpha:.85});}
  }
  firework(){
    const r=Math.random,cols=[[4,.5,.4],[.5,1.4,4],[4,2.6,.3],[.4,3.6,.8],[3,.6,3.4]],col=cols[r()*cols.length|0];
    const at=[(r()-.5)*24,7+r()*4,-24-r()*9];
    for(let i=0;i<46;i++){const a=r()*6.283,z=r()*2-1,s=Math.sqrt(1-z*z),v=5+r()*3;
      this.add({p:at.slice(),v:[Math.cos(a)*s*v,z*v,Math.sin(a)*s*v],life:1+r()*.6,size:.11,grav:-2.6,drag:1.4,col,alpha:1,trail:true});}
  }
  update(dt){
    let n=0;
    this.list=this.list.filter(q=>{
      q.age+=dt;if(q.age>=q.life) return false;
      const k=Math.exp(-q.drag*dt);q.v[0]*=k;q.v[1]=q.v[1]*k+q.grav*dt;q.v[2]*=k;
      for(let a=0;a<3;a++) q.p[a]+=q.v[a]*dt;
      if(q.p[1]<.03){q.p[1]=.03;q.v=[0,0,0];q.spin=0;}
      q.rot+=q.spin*dt;
      const size=q.size+q.grow*q.age, fade=Math.min(1,q.age*12)*Math.min(1,(1-q.age/q.life)*1.6);
      // sparks get a short streak: the same quad repeated back along the velocity
      for(let t=0,copies=q.trail?3:1;t<copies&&n<this.max;t++){
        const back=t*.014,sz=size*(1-t*.22),al=q.alpha*fade*(1-t*.3);
        const x=q.p[0]-q.v[0]*back,y=Math.max(.03,q.p[1]-q.v[1]*back),z=q.p[2]-q.v[2]*back;
        let o=n*72;
        for(let c=0;c<6;c++){const d=this.data;
          d[o]=x;d[o+1]=y;d[o+2]=z;d[o+3]=CORNERS[c*2];d[o+4]=CORNERS[c*2+1];d[o+5]=q.col[0];d[o+6]=q.col[1];d[o+7]=q.col[2];d[o+8]=al;d[o+9]=sz;d[o+10]=q.rot;d[o+11]=q.shape;o+=12;}
        n++;
      }
      return true;
    });
    this.count=n;
  }
}
