// Draws zombies, and plays the show seen between rounds: a few right in front, many more coming
// behind. During a round the zombies to draw come from the rules (sim.js) instead.
function createHorde(R){
  const rnd=seeded(911),span=(a,b)=>a+rnd()*(b-a),A=Anim,C=A.clamp;
  const KINDS=Zombies.KINDS,meshes={high:[],low:[]};
  const upload=(m)=>{const it=R.mesh(m);return it;};
  // the front places, copied from the reference picture
  const SLOTS=[
    // hold = for each arm [raise, elbow, turn, inwards, wrist]
    {x:-.14,z:-3.02,kind:0,scale:1.03,hold:[[.55,1.05,.05,-.05,.35],[1.34,.10,.34,.04,-.12]],lean:.55,roar:.24},
    {x:-2.12,z:-4.15,kind:1,scale:.97,hold:[[1.28,.55,-.10,.04,.38],[.82,1.15,.05,.06,.30]],lean:.34,roar:.14},
    {x:2.02,z:-4.4,kind:2,scale:1.12,hold:[[.70,.95,0,-.18,.3],[.55,.80,0,-.22,.3]],lean:.42,roar:.18},
    {x:-1.55,z:-6.7,kind:3,scale:1.0,hold:null,lean:.25},
    {x:.95,z:-7.3,kind:4,scale:.98,hold:null,lean:.3}];
  const list=[];let kills=0;

  function make(kind){const z=Yard.make(kind,rnd);list.push(z);return z;}
  function toCrowd(z,far){
    z.state='walk';z.slot=null;z.hold=null;z.roar=0;z.hp=z.kind===2?4:2;z.fall=z.tip=0;z.y=0;z.attack=0;z.running=0;z.walking=1;z.hit=0;z.flinch=0;
    z.z=far?span(-31,-25):z.z;
    // look for an open spot, so they do not stand inside each other
    let best=0,room=-1;for(let i=0;i<6;i++){const x=span(-1,1)*Math.min(9.5,Math.abs(z.z)*.52+1);let d=9;
      for(const o of list)if(o!==z&&Math.abs(o.z-z.z)<2.5)d=Math.min(d,Math.abs(o.x-x));if(d>room){room=d;best=x;}}
    z.x=best;z.stop=span(-17,-8.6);z.speed=span(.3,.62);
  }
  function toSlot(z,i,there){
    const s=SLOTS[i];z.slot=i;z.hp=z.kind===2?7:4;z.lunge=span(2.5,7);
    if(there){z.state='front';z.x=s.x;z.z=s.z;z.walking=0;z.scale=s.scale;z.hold=s.hold;z.roar=s.roar||0;if(s.lean)z.style.lean=s.lean;z.heading=Math.atan2(-s.x,-s.z)*.8;}
    else{z.state='charge';z.hold=null;z.roar=0;}
  }
  // the opening picture
  SLOTS.forEach((s,i)=>{const z=make(s.kind);z.tint=[1,1,1];toSlot(z,i,true);if(i===0){z.style.tilt=.12;z.clock=1.2;}if(i===1)z.style.armL=1.15,z.style.armR=.75;});
  function fill(count){
    let have=list.filter(z=>z.slot===null).length;
    for(let i=have;i<count;i++){const kind=[3,4,0,3,4,1,2,0,4,3][i%10],z=make(kind);
      // rows spread over the yard, nearer ones fewer
      z.z=-8.6-Math.pow((i+.5)/count,1.05)*20+span(-.8,.8);toCrowd(z,false);z.stop=Math.max(z.stop,z.z+span(0,4));}
    while(have>count){const k=list.findIndex(z=>z.slot===null);list.splice(k,1);have--;}
  }
  fill(34);

  function setMesh(quality,kind,mesh){meshes[quality][kind]=upload(mesh);}
  // the drawing entry of a zombie, fine or coarse
  function itemOf(z,fine){
    const high=fine&&meshes.high[z.kind],tpl=high||meshes.low[z.kind];if(!tpl)return null;
    const key=high?'high':'low';
    return z.items[key]||(z.items[key]={...tpl,model:M.id(),bones:z.bones,tint:z.tint});
  }

  function refill(){
    SLOTS.forEach((s,i)=>{
      if(list.some(z=>z.slot===i&&z.state!=='dead'))return;
      let best=null,score=1e9;
      for(const z of list){if(z.slot!==null||z.state!=='walk')continue;const d=Math.hypot(z.x-s.x,z.z-s.z)+(z.kind===s.kind?0:6);if(d<score){score=d;best=z;}}
      if(best)toSlot(best,i,false);
    });
  }

  function update(dt,time){
    refill();
    for(const z of list){
      z.clock+=dt;z.flinch=Math.max(0,z.flinch-dt*3.2);z.hit=Math.max(0,z.hit-dt*7);
      if(z.state==='dead'){z.age+=dt;
        if(z.age>4.6){if(z.slot!==null)z.scale=span(.94,1.05)*(z.kind===2?1.08:1);toCrowd(z,true);}
        else{A.die(z,z.clock,z.age);}
      } else {
        if(z.state==='walk'){
          const go=z.z<z.stop;z.walking+=((go?1:.22)-z.walking)*Math.min(1,dt*3);
          if(go)z.z+=z.speed*dt;
          z.heading=Math.atan2(-z.x,-z.z)*.7+Math.sin(z.clock*.31+z.style.seed)*.25;
          z.step+=dt*(go?z.speed*7.2:1.5)*(.8+z.style.tempo*.2);
        } else if(z.state==='charge'){
          const s=SLOTS[z.slot],dx=s.x-z.x,dz=s.z-z.z,d=Math.hypot(dx,dz),v=Math.min(d,dt*2.5);
          z.x+=dx/(d||1)*v;z.z+=dz/(d||1)*v;z.walking=1;z.running+=(C(d-.7)-z.running)*Math.min(1,dt*5);z.step+=dt*(7.5+z.running*3);
          z.heading=Math.atan2(dx,dz)*C(d/1.5)+Math.atan2(-z.x,-z.z)*.8*(1-C(d/1.5));z.scale+=(s.scale-z.scale)*Math.min(1,dt*2);
          if(d<.04){z.state='front';z.running=0;z.hold=s.hold;z.roar=s.roar||0;if(s.lean)z.style.lean=s.lean;z.lunge=span(.8,2.5);}
        } else {
          // in front: sway, snarl and now and then lunge at the player
          const s=SLOTS[z.slot];z.lunge-=dt;if(z.lunge<-1.5)z.lunge=span(3.5,8);
          const strike=z.lunge<0?Math.sin(-z.lunge/1.5*Math.PI):0;
          z.attack=strike*(z.hold?.7:.9);z.walking+=(.12+strike*.3-z.walking)*Math.min(1,dt*4);z.step+=dt*(1.7+strike*6);
          z.z=s.z+strike*(z.slot?.34:.22)+Math.sin(z.clock*.8+z.style.seed)*.05;z.x=s.x+Math.sin(z.clock*.57+z.style.seed)*.05;
        }
        A.move(z,z.clock);
      }
      A.pose(z);
    }
  }
  // which zombies are worth drawing, nearest first; only the closest few get the fine figure
  function items(aspect,from=list){
    const out=[];let fine=R.tier<3?[5,4,3][R.tier]:0;
    for(const z of from.slice().sort((a,b)=>b.z-a.z)){
      if(Math.abs(z.x)>-z.z*.52*Math.max(1.78,aspect)+1.4||z.y<-.8)continue;
      const near=z.z>-6&&fine>0,it=itemOf(z,near);if(!it)continue;if(near&&meshes.high[z.kind])fine--;
      it.hit=z.hit;it.cast=z.z>-14;it.glow=z.state==='dead'?C(1-z.age*4):1;out.push(it);
    }
    return out;
  }
  function effects(fx,t,from=list){
    let flames=0;
    for(const z of from){
      const alive=z.state!=='dead',glow=alive?1:C(1-z.age*5);
      if(glow>0){const near=z.z>-6,r=near?.042:.075,hot=z.state==='attack'?1+z.attack*.9:1;
        for(const s of [-1,1])fx.glow(A.point(z,BONE.head,[s*.034,1.706,.103]),r*z.scale*hot,[(near?.75:1.05)*glow,.07*glow,.02*glow]);}
      if(z.kind===2&&glow>0&&flames++<3){
        // the burning head
        for(let i=0;i<7;i++){const a=i*.9+.2,from=A.point(z,BONE.head,[Math.sin(a*1.7)*.07,1.775+Math.cos(a)*.02,-.02+Math.cos(a*1.7)*.07]),h=.2+.12*Math.sin(t*7+i*2);
          fx.ribbon(from,[from[0]+Math.sin(t*3+i)*.05,from[1]+h,from[2]-.03],.12*z.scale,[1,.85,.6],6,i*.29,.07);}
        const top=A.point(z,BONE.head,[0,1.86,0]);fx.glow(top,.38,[.7*glow,.24*glow,.03]);
        for(let i=0;i<4;i++){const u=(t*.7+i*.26)%1;fx.smoke([top[0]+u*.15,top[1]+.15+u*.75,top[2]-.05],.1+u*.22,.4,(1-u)*.4*glow,i*2.1);}
      }
    }
  }
  // the head of the nearest burning zombie, for the light it throws
  const burning=(from=list)=>{let best=null;for(const z of from)if(z.kind===2&&z.state!=='dead'&&z.z>-16&&(!best||z.z>best.z))best=z;
    return best?A.point(best,BONE.head,[0,1.8,.1]):null;};

  // ---------- shooting at the show between rounds (practice: nothing depends on it) ----------
  const cast=(o,d)=>Yard.cast(list,o,d);
  function damage(hit){
    const z=hit.z;
    if(Yard.wound(z,hit,rnd)){kills++;return true;}
    if(z.state==='walk')z.z-=.12;
    return false;
  }
  return {list,SLOTS,update,items,effects,cast,damage,fill,setMesh,burning,meshes,get kills(){return kills;}};
}
