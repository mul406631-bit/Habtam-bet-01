// Spray, foam droplets and mist (camera-facing soft dots).
const CORNERS=[-1,-1,1,-1,1,1,-1,-1,1,1,-1,1];
class Particles {
  constructor(max=3800){this.max=max;this.list=[];this.data=new Float32Array(max*72);this.count=0;this.acc=new Map();}
  clear(){this.list.length=0;this.count=0;this.acc.clear();}
  add(p){if(this.list.length<this.max)this.list.push({age:0,rot:Math.random()*6.3,spin:0,grow:0,drag:0,grav:0,shape:0,...p});}
  // how many to make in this step for a steady rate (per second)
  due(key,rate,dt){const a=(this.acc.get(key)||0)+rate*dt,n=Math.floor(a);this.acc.set(key,a-n);return n;}
  // white water thrown off a moving boat: sheets along the sides and a plume behind
  // speed shapes the splash; drift is how fast it is carried along with the boat, and
  // travel is the boat's own speed, used to spread new drops along its path
  spray(id,at,forward,speed,power,dt,drift=0,travel=0){
    const r=Math.random,right=[-forward[2],0,forward[0]];
    const point=(f,s)=>[at[0]+forward[0]*f+right[0]*s,at[1],at[2]+forward[2]*f+right[2]*s];
    const throwOne=(f,s,back,side,up,o)=>{const p=point(f-(drift?r()*travel*dt:0),s);p[1]=Math.max(.04,at[1]*.5+(o.h||.1));
      const on=drift-back;
      this.add({p,v:[forward[0]*on+right[0]*side,up,forward[2]*on+right[2]*side],splash:true,...o});};
    // drops
    for(let i=this.due(id+'d',300*power,dt);i>0;i--){
      const side=r()<.5?-1:1,f=-2.9+r()*r()*4.4,aft=Math.max(0,-f/3);
      throwOne(f,side*(1.2+r()*.35),speed*(.3+r()*.45),side*(.5+r()*2.4),.6+r()*(1.6+aft*1.7),
        {life:.45+r()*.55,size:.03+r()*r()*.1,grav:-8,drag:.6,col:[1.0,1.05,1.14],alpha:1});
    }
    // soft foam hugging the hull
    for(let i=this.due(id+'f',64*power,dt);i>0;i--){
      const side=r()<.5?-1:1,f=-3+r()*3.8;
      throwOne(f,side*(1.2+r()*.55),speed*(.28+r()*.3),side*(.4+r()*1.5),.5+r()*1.8,
        {life:.35+r()*.45,size:.28+r()*.34,grow:.7,grav:-5,drag:1.5,col:[.98,1.03,1.12],alpha:.9,shape:2+r()*.99,spin:(r()-.5)*3});
    }
    // rooster tail behind the jets
    for(let i=this.due(id+'t',85*power,dt);i>0;i--){
      throwOne(-2.8-r()*.6,(r()-.5)*1.9,speed*(.34+r()*.4),(r()-.5)*2.2,1.6+r()*3.4*power,
        {life:.5+r()*.5,size:.12+r()*r()*.34,grow:.35,grav:-8,drag:.8,col:[1.0,1.05,1.14],alpha:.95,h:.3,shape:2+r()*.99,spin:(r()-.5)*4});
    }
    for(let i=this.due(id+'m',24*power,dt);i>0;i--){
      throwOne(-3.4-r()*2.2,(r()-.5)*2.6,speed*(.5+r()*.3),(r()-.5)*1.2,.4+r()*.9,
        {life:.7+r()*.6,size:.3,grow:.9,grav:-1.1,drag:1.5,col:[.84,.91,1.04],alpha:.26});
    }
  }
  // the wall of water thrown up as a boat leaves the line
  launch(at,h){
    const r=Math.random,fx=Math.cos(h),fz=Math.sin(h);
    for(let i=0;i<40;i++){const side=(r()-.5)*2.4,back=2.6+r()*1.4;
      this.add({p:[at[0]-fx*back-fz*side,.2,at[2]-fz*back+fx*side],v:[-fx*(2+r()*7)-fz*(r()-.5)*4,2+r()*5,-fz*(2+r()*7)+fx*(r()-.5)*4],
        life:.7+r()*.8,size:.18+r()*.35,grow:.5,grav:-9,drag:.8,col:[1,1.05,1.14],alpha:.95,shape:2+r()*.99,spin:(r()-.5)*4,splash:true});}
  }
  colour(){const c=[[1,.07,.1],[.05,.25,1],[1,.62,.02],[.04,.7,.15],[1,1,1],[.75,.1,.9]];return c[Math.random()*c.length|0];}
  confetti(dt,at){
    const r=Math.random;
    for(let i=this.due('confetti',80,dt);i>0;i--) this.add({p:[at[0]+(r()-.5)*14,at[1]+r()*3,at[2]+(r()-.5)*14],v:[(r()-.5)*1.6,-1-r(),(r()-.5)*1.2],
      life:5,size:.1,spin:(r()-.5)*9,drag:.4,grav:-.9,shape:1,col:this.colour(),alpha:1,splash:true});
  }
  // confetti shot from a finish tower toward the middle of the gate
  cannon(at,toward){
    const r=Math.random;
    for(let i=0;i<110;i++) this.add({p:[at[0]+(r()-.5),at[1]+r(),at[2]+(r()-.5)],v:[-r()*6,2+r()*7,toward*(1+r()*9)],
      life:3+r()*1.5,size:.1,spin:(r()-.5)*11,drag:1.1,grav:-3,shape:1,col:this.colour(),alpha:1,splash:true});
  }
  // a spectator's camera flash somewhere in the grandstand, near x
  flash(x){
    const r=Math.random,row=r()*9|0;
    this.add({p:[Math.max(-60,Math.min(106,x+(r()-.5)*70)),8.15+row*.55,-36-row*1.1],v:[0,0,0],life:.1+r()*.1,size:.4+r()*.35,col:[6,6,7],alpha:1,rise:60});
  }
  firework(at){
    const r=Math.random,cols=[[4,.5,.4],[.5,1.4,4],[4,2.6,.3],[.4,3.6,.8],[3,.6,3.4]],col=cols[r()*cols.length|0];
    const p=[at[0]+(r()-.5)*6,at[1]+r()*4,at[2]+(r()-.5)*22];
    for(let i=0;i<44;i++){const a=r()*6.283,z=r()*2-1,s=Math.sqrt(1-z*z),v=5+r()*3.5;
      this.add({p:p.slice(),v:[Math.cos(a)*s*v,z*v,Math.sin(a)*s*v],life:1+r()*.6,size:.2,grav:-2.6,drag:1.4,col,alpha:1});}
  }
  // cloud of vapour at the foot of the falls
  mist(fall,dt){
    const r=Math.random;
    for(let i=this.due('mist',20,dt);i>0;i--){
      const low=r()<.72;
      this.add({p:[fall.x+(r()-.5)*5,low?.4+r()*1.6:fall.lip+r(),fall.z0+r()*(fall.z1-fall.z0)],v:[-.8-r()*1.4,.5+r()*1.4,(r()-.5)*.8],
        life:2.6+r()*2,size:1.1+r(),grow:.9,drag:.35,spin:(r()-.5)*.4,col:[.90,.95,1.04],alpha:low?.30:.2,rise:1.4});
    }
  }
  update(dt){
    let n=0;
    this.list=this.list.filter(q=>{
      q.age+=dt;if(q.age>=q.life) return false;
      const k=Math.exp(-q.drag*dt);q.v[0]*=k;q.v[1]=q.v[1]*k+q.grav*dt;q.v[2]*=k;
      for(let a=0;a<3;a++) q.p[a]+=q.v[a]*dt;
      if(q.splash&&q.p[1]<-.05&&q.v[1]<0) return false;   // back into the river
      q.rot+=q.spin*dt;
      if(n>=this.max) return true;
      const size=q.size+q.grow*q.age, al=q.alpha*Math.min(1,q.age*(q.rise||14))*Math.min(1,(1-q.age/q.life)*1.6);
      let o=n*72;
      for(let c=0;c<6;c++){const d=this.data;
        d[o]=q.p[0];d[o+1]=q.p[1];d[o+2]=q.p[2];d[o+3]=CORNERS[c*2];d[o+4]=CORNERS[c*2+1];d[o+5]=q.col[0];d[o+6]=q.col[1];d[o+7]=q.col[2];d[o+8]=al;d[o+9]=size;d[o+10]=q.rot;d[o+11]=q.shape;o+=12;}
      n++;
      return true;
    });
    this.count=n;
  }
}
