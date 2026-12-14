// How the zombies move. Every frame each one gets an angle for every bone; from those come
// the matrices the graphics card uses to bend its body.
const Anim=(()=>{
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
  // out = a * b for matrices without perspective, written into `out` at offset o
  function mul(a,ao,b,bo,out,o){
    for(let c=0;c<4;c++){const x=b[bo+c*4],y=b[bo+c*4+1],z=b[bo+c*4+2],w=c===3?1:0;
      out[o+c*4]=a[ao]*x+a[ao+4]*y+a[ao+8]*z+a[ao+12]*w;
      out[o+c*4+1]=a[ao+1]*x+a[ao+5]*y+a[ao+9]*z+a[ao+13]*w;
      out[o+c*4+2]=a[ao+2]*x+a[ao+6]*y+a[ao+10]*z+a[ao+14]*w;
      out[o+c*4+3]=w;}
  }
  const local=new Float32Array(16);
  // turn about z first, then x, then y; then move to (px,py,pz)
  function frame(rx,ry,rz,px,py,pz){
    const cx=Math.cos(rx),sx=Math.sin(rx),cy=Math.cos(ry),sy=Math.sin(ry),cz=Math.cos(rz),sz=Math.sin(rz),m=local;
    m[0]=cy*cz+sy*sx*sz; m[1]=cx*sz; m[2]=-sy*cz+cy*sx*sz; m[3]=0;
    m[4]=-cy*sz+sy*sx*cz; m[5]=cx*cz; m[6]=sy*sz+cy*sx*cz; m[7]=0;
    m[8]=sy*cx; m[9]=-sx; m[10]=cy*cx; m[11]=0;
    m[12]=px; m[13]=py; m[14]=pz; m[15]=1; return m;
  }
  const root=new Float32Array(16),tmp=new Float32Array(16),back=M.id();
  // z.world gets the place of every bone, z.bones what the graphics card needs
  function pose(z){
    const a=z.angles,w=z.world;
    frame(z.fall,z.heading,z.tip,z.x,z.y,z.z);root.set(local);
    for(let k=0;k<12;k++)if(k!==3&&k!==7&&k!==11)root[k]*=z.scale;
    for(let i=0;i<BONES;i++){
      const j=JOINT[i],p=PARENT[i],o=i*3;
      if(p<0){frame(a[0],a[1],a[2],j[0]+z.shift[0],j[1]+z.shift[1],j[2]+z.shift[2]);mul(root,0,local,0,w,0);}
      else{const q=JOINT[p];frame(a[o],a[o+1],a[o+2],j[0]-q[0],j[1]-q[1],j[2]-q[2]);mul(w,p*16,local,0,w,i*16);}
      back[12]=-j[0];back[13]=-j[1];back[14]=-j[2];mul(w,i*16,back,0,z.bones,i*16);
    }
  }
  // where a point of the resting body is now, when it belongs to a bone
  function point(z,bone,p){const m=z.bones,o=bone*16;
    return [m[o]*p[0]+m[o+4]*p[1]+m[o+8]*p[2]+m[o+12],m[o+1]*p[0]+m[o+5]*p[1]+m[o+9]*p[2]+m[o+13],m[o+2]*p[0]+m[o+6]*p[1]+m[o+10]*p[2]+m[o+14]];}

  // a character of its own for each zombie
  function style(rnd){
    return {tempo:.8+rnd()*.5,lean:.12+rnd()*.3,armL:.45+rnd()*1.0,armR:.45+rnd()*1.0,elbow:.25+rnd()*.5,tilt:(rnd()-.5)*.6,
      limp:rnd()<.35?.4+rnd()*.5:0,twist:(rnd()-.5)*.35,snarl:1.2+rnd()*2.2,seed:rnd()*100,spread:(rnd()-.3)*.18};
  }
  // set all angles for the time t
  function move(z,t){
    const a=z.angles,s=z.style,p=z.step,B=BONE,sin=Math.sin,cos=Math.cos;a.fill(0);
    const set=(b,x,y=0,r=0)=>{a[b*3]+=x;a[b*3+1]+=y;a[b*3+2]+=r;};
    const w=z.walking,att=z.attack,run=z.running;
    const stride=(.30+.20*run)*w,jerk=Math.pow(Math.max(0,sin(t*.83+s.seed)),14);
    const L=sin(p),R=sin(p+Math.PI)*(1-s.limp*.6);
    // hips and legs
    z.shift[0]=sin(p)*.035*w;
    z.shift[1]=-.035-.05*att-(1-Math.abs(cos(p)))*.045*w-s.limp*.03*Math.max(0,sin(p));
    z.shift[2]=0;
    set(B.hips,.04,sin(p)*.12*w,sin(p)*.06*w);
    const crouch=.10+.18*att;
    set(B.thighL,-L*stride-crouch-.12*att,0,.02);set(B.thighR,-R*stride-crouch+.14*att,0,-.02);
    set(B.shinL,crouch*1.7+Math.max(0,cos(p))*(.55+.4*run)*w);set(B.shinR,crouch*1.7+Math.max(0,cos(p+Math.PI))*(.55+.4*run)*w*(1-s.limp*.7));
    set(B.footL,L*stride*.6-crouch*.6);set(B.footR,R*stride*.6-crouch*.6);
    // back, shoulders
    const lean=s.lean+run*.22+att*.24, breathe=sin(t*2.1+s.seed)*.03;
    set(B.spine,lean*.55+breathe,-sin(p)*.09*w+s.twist*.5,s.tilt*.1);
    set(B.chest,lean*.45+breathe*.5,-sin(p)*.12*w+s.twist*.5+sin(t*1.1+s.seed)*.07,sin(t*.9+s.seed*2.)*.06);
    // head: looks at the player, rolls and twitches
    set(B.neck,-lean*.35,sin(t*.7+s.seed)*.16+jerk*.35,s.tilt*.45);
    set(B.head,-lean*.55+sin(t*1.7+s.seed)*.07-att*.05,sin(t*.53+s.seed*3.)*.12,s.tilt*.6+jerk*.3*Math.sign(s.tilt||1));
    set(B.jaw,.02+Math.pow(Math.max(0,sin(t*s.snarl+s.seed)),2)*.28+att*(.24+.14*sin(t*7.+s.seed))+(z.roar||0)*(1+.25*sin(t*3.1+s.seed))*(1-att*.6));
    // arms reach out; when attacking they claw one after the other
    for(const [U,F,H,side,reach,ph] of [[B.armL,B.foreL,B.handL,1,s.armL,0],[B.armR,B.foreR,B.handR,-1,s.armR,Math.PI]]){
      const claw=sin(t*5.2+ph+s.seed),swing=sin(p+ph)*.18*w;
      const raise=reach+(1.25+claw*.38-reach)*att+swing+sin(t*1.4+ph+s.seed)*.07+run*.2;
      const own=z.hold&&z.hold[side>0?0:1];
      if(own){set(U,-own[0]+sin(t*1.6+ph)*.07,own[2]*side,-side*(.53-own[3]));set(F,-own[1]-sin(t*2.3+ph)*.08,0,0);set(H,own[4]+sin(t*3.1+ph)*.12,0,0);}
      else{
        set(U,-raise,side*.08,-side*(.50-s.spread-att*.1));
        set(F,-(s.elbow+att*(.35+claw*.3)),0,0);
        set(H,.28+claw*.25*att+sin(t*2.6+ph+s.seed)*.12,0,side*.1);
      }
    }
    // a shot knocks the body back for a moment
    if(z.flinch>0){const f=z.flinch*z.flinch,d=z.flinchSide;
      set(B.spine,-f*.30,d*f*.25);set(B.chest,-f*.38,d*f*.45);set(B.head,-f*.55,d*f*.2,d*f*.35);
      set(B.armL,f*.5,0,f*.35);set(B.armR,f*.5,0,-f*.35);set(B.jaw,f*.25);z.shift[2]-=f*.10;}
  }
  // falling down dead: age = seconds since the last shot. The head snaps back first, the
  // knees give way, the arms are thrown up and out, and the body twists as it hits the ground.
  function die(z,t,age){
    move(z,z.deadAt);
    const a=z.angles,B=BONE,d=z.fallDir,s=z.tipDir,e=Math.pow(clamp(age/.72),1.7),limp=smooth(0,.28,age),bounce=age>.72&&age<1.0?Math.sin((age-.72)/.28*Math.PI)*.06:0;
    const set=(b,x,y=0,r=0)=>{a[b*3]=a[b*3]*(1-limp)+x*limp;a[b*3+1]=a[b*3+1]*(1-limp)+y*limp;a[b*3+2]=a[b*3+2]*(1-limp)+r*limp;};
    const knee=Math.sin(clamp(age/.75)*Math.PI),fling=Math.sin(clamp(age/.8)*Math.PI);
    z.fall=d*(1.53*e-bounce);z.tip=s*(e*.30+knee*.14);
    z.y=.11*e-Math.max(0,age-2.8)*.16;
    set(B.thighL,-knee*1.15-(d>0?0:.12),0,.12+knee*.2);set(B.thighR,-knee*.45,0,-.2);
    set(B.shinL,knee*1.9+(d<0?.25:.05));set(B.shinR,knee*.9+.1);
    set(B.spine,d*knee*.2-fling*.25,s*fling*.45);set(B.chest,d*knee*.15-fling*.25,s*(.2+fling*.5),s*fling*.25);
    set(B.neck,d<0?.2:-.25,s*.4);set(B.head,d<0?.15:-.3,s*.5,s*.3);
    set(B.armL,d<0?-.3-fling*(.7+s*.5):-1.5-e,0,-.53+1.0*e+fling*.85);set(B.armR,d<0?-.25-fling*(.7-s*.5):-1.2-e*1.3,0,.53-.8*e-fling*.85);
    set(B.foreL,-.35-fling*(.6-s*.4));set(B.foreR,-.55-fling*(.3+s*.4));set(B.jaw,.34);
    z.shift[0]*=1-limp;z.shift[1]=z.shift[1]*(1-limp)-knee*.14;z.shift[2]*=1-limp;
    // the blow itself
    const snap=smooth(0,.07,age)*(1-smooth(.2,.7,age))*(z.headShot?1:.45);
    a[B.head*3]-=snap*.85;a[B.neck*3]-=snap*.4;
  }
  return {pose,point,move,die,style,smooth,clamp};
})();
