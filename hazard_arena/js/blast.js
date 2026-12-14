// What happens when the car is destroyed (a rocket or the hazard hits it, it explodes,
// loses its wheels and falls into the lava) and the fireworks when it reaches the finish.
function createBlast(R,car){
  const STRIKE=.22, G=15;
  const items=[], rnd=seeded(77);
  // flying pieces of the body
  const chips=[0xe0101c,0x121017,0x4a4552].map(col=>{const b=new Builder();b.style(col,mat(.7,40,0,KIND.PAINT)).box(0,0,0,.7,.14,.45,.04);return R.mesh(b);});
  const bits=Array.from({length:16},(_,i)=>{const m={...chips[i%3],hidden:true,cast:false};items.push(m);
    return {m,v:[(rnd()-.4)*15,4+rnd()*11,(rnd()-.5)*17],spin:[rnd()*9,rnd()*9],s:.45+rnd()*.8};});
  const sparks=Array.from({length:70},()=>{const a=rnd()*Math.PI*2,e=(rnd()-.25)*2.2,s=7+rnd()*17;return [Math.cos(a)*Math.cos(e)*s,Math.sin(e)*s,Math.sin(a)*Math.cos(e)*s];});
  const puffs=Array.from({length:30},(_,i)=>({d:[(rnd()-.5)*5,rnd()*3.6,(rnd()-.5)*4],t:i<14?rnd()*.12:.15+(i-14)*.11,r:1+rnd()*1.3,s:rnd()}));
  let hit=null;
  // car = where it was, speed along x, from = where the strike comes from
  function start(car0,speed,from){
    const side=car0.pos[2]>.2?1:-1;
    hit={c:car0,from,v:[Math.min(14,speed*.4)+1,7.5,side*(5.5+rnd()*2)],splash:null};
    // the moment it reaches the lava
    const y0=car0.pos[1],vy=hit.v[1];hit.sink=(vy+Math.sqrt(vy*vy+2*G*Math.max(.1,y0-.2)))/G;
  }
  function clear(){hit=null;car.items.forEach(i=>i.char=0);bits.forEach(b=>b.m.hidden=true);}
  // where the burning car is, tau seconds after the multiplier stopped
  function wreckAt(tau){
    const k=Math.max(0,tau-STRIKE),c=hit.c,v=hit.v;
    return [c.pos[0]+v[0]*k,c.pos[1]+v[1]*k-G*k*k/2,c.pos[2]+v[2]*k];
  }
  function update(tau){
    if(!hit) return;
    const k=tau-STRIKE,c=hit.c;
    if(k<0){car.pose(c.pos,c.yaw,c.pitch,c.roll,c.spin);return;}
    const p=wreckAt(tau);
    car.pose(p,c.yaw+k*1.7,c.pitch-k*2.4,c.roll+k*3.9,c.spin);
    car.items.forEach(i=>i.char=Math.min(1,k*2.5));
    // the wheels come off and fly their own way
    car.items.slice(2).forEach((w,i)=>{const sx=i<2?1:-1,sz=i%2?-1:1;
      const v=[hit.v[0]+sx*4.5,9+i*1.3,hit.v[2]+sz*5.5];
      w.model=M.chain(M.translate(c.pos[0]+sx*1.4+v[0]*k,c.pos[1]-.3+v[1]*k-G*k*k/2,c.pos[2]+sz*.9+v[2]*k),M.rotX(k*(5+i)),M.rotZ(k*(7-i)));});
    for(const b of bits){b.m.hidden=false;
      b.m.model=M.chain(M.translate(c.pos[0]+b.v[0]*k,c.pos[1]+b.v[1]*k-G*k*k/2,c.pos[2]+b.v[2]*k),M.rotX(b.spin[0]*k),M.rotZ(b.spin[1]*k),M.scale(b.s,b.s,b.s));}
  }
  function effects(fx,tau){
    if(!hit) return;
    const c=hit.c.pos,k=tau-STRIKE;
    if(k<0){
      // the rocket on its way
      const u=tau/STRIKE,head=V.lerp(hit.from,c,u),tail=V.lerp(hit.from,c,Math.max(0,u-.45));
      fx.ribbon(head,tail,1.0,[2.4,.9,.15],2,3);fx.glow(head,.8,[2.4,1.4,.5]);fx.ribbon(head,hit.from,.14,[1.0,.45,.2],1,2);
      return;
    }
    const fade=Math.max(0,1-k/1.5);
    if(k<.5){const f=1-k/.5;fx.glow(c,3+k*16,[2.4*f,1.7*f,.8*f]);fx.glow(c,9*(.4+k),[1.2*f,.45*f,.05*f]);}
    // the ball of fire
    const grow=1-Math.exp(-k*5);
    for(let i=0;i<20;i++){const s=sparks[i],d=V.norm(s),r=(1.2+(i%5)*.75)*grow;
      const p=[c[0]+d[0]*r+hit.v[0]*k*.25,c[1]+d[1]*r*.8+k*.9,c[2]+d[2]*r+hit.v[2]*k*.2];
      if(fade>0)fx.glow(p,.7+grow*1.5*(1-k/2.4),[2.3*fade,(1.5-k*1.4>0?1.5-k*1.4:.1)*fade,.12*fade*fade]);
      if(i%2===0&&fade>0)fx.ribbon(p,V.add(p,V.mul(d,1.5+grow*1.8)),1.3,[1.9*fade,.6*fade,.05*fade],2,i);}
    if(k<1.7) sparks.forEach((v,i)=>{const at=t=>[c[0]+v[0]*t,c[1]+v[1]*t-G*t*t/2,c[2]+v[2]*t],f=1-k/1.7;
      fx.ribbon(at(k),at(Math.max(0,k-.07)),.09,[2.2*f,1.1*f,.25*f],1,i);});
    // black smoke from the blast, then trailing behind the wreck
    for(const p of puffs){const a=k-p.t;if(a<0||a>3.2) continue;
      const at=p.t<.15?V.add(c,V.mul(p.d,grow*.8)):V.add(wreckAt(Math.min(p.t,hit.sink)+STRIKE),V.mul(p.d,.12));
      fx.smoke([at[0]+a*.6,at[1]+a*1.3,at[2]],p.r*(.7+a*.75),Math.max(0,.45-a),Math.min(1,a*6)*(1-a/3.2)*.85,p.s);}
    // flames on the falling car and on the loose wheels
    const p=wreckAt(tau);
    if(k<hit.sink){for(let i=0;i<4;i++){const o=[p[0]+(i-1.5)*.8,p[1],p[2]];fx.ribbon(o,[o[0]-1.6-i*.3,o[1]+1.8,o[2]],1.3,[2.0,.6,.04],2,i+20);}
      fx.glow(p,2.4,[1.3,.45,.05]);
      for(const w of car.items.slice(2))fx.glow([w.model[12],w.model[13],w.model[14]],.7,[1.4,.5,.05]);}
    // splash
    const s=k-hit.sink;
    if(s>0&&s<1.6){const at=wreckAt(hit.sink+STRIKE),f=1-s/1.6;
      fx.glow([at[0],.5,at[2]],3+s*7,[2.2*f,.9*f,.06*f],1.5+s*2);
      for(let i=0;i<26;i++){const a=i/26*Math.PI*2,out=2.5+(i%4)*1.4,up=6+(i%5)*2.1,
        q=t=>[at[0]+Math.cos(a)*out*t,.2+up*t-G*t*t/2,at[2]+Math.sin(a)*out*t];
        if(q(s)[1]>0){fx.ribbon(q(s),q(Math.max(0,s-.1)),.32,[2.4*f,.9*f,.04],1,i);fx.glow(q(s),.35,[1.8*f,.65*f,.02]);}}}
  }
  // light for the rest of the scene
  function light(tau){if(!hit||tau<STRIKE)return null;const f=Math.max(0,1-(tau-STRIKE)/1.8);return {p:wreckAt(tau),r:16,c:[4*f+.4,1.6*f+.12,.2*f]};}

  const colours=[[2.2,.5,.1],[2.0,1.5,.2],[.3,1.4,2.2],[1.9,.25,1.6],[.4,2.0,.5]];
  // fireworks around the finish, tau seconds after the car crossed it
  function fireworks(fx,tau,x){
    if(tau<0) return;
    // fire cannons on the gate posts
    if(tau<1.6){const f=Math.sin(Math.min(1,tau*5)*Math.PI/2)*(1-tau/1.6);
      for(const z of [-4.6,4.6]){fx.ribbon([x,Course.DECK+11.4,z],[x,Course.DECK+11.4+7*f,z*1.1],2.0,[2.2*f,.9*f,.1*f],2,z);fx.glow([x,Course.DECK+11.6,z],2*f,[1.6,.7,.1]);}}
    for(let i=0;i<22;i++){const born=.15+i*.32,a=tau-born;if(a<0||a>1.5)continue;
      const r=seeded(i*97+5),p=[x+6+(r()-.3)*20,Course.DECK+9+r()*9,-9-r()*10+(i%3?0:14)],col=colours[i%5],f=1-a/1.5,reach=5.2*(1-Math.exp(-a*3.4));
      if(a<.2)fx.glow(p,3.5,col.map(v=>v*(1-a*5)));
      for(let j=0;j<34;j++){const y=1-2*(j+.5)/34,q=Math.sqrt(1-y*y),an=j*2.4,d=[Math.cos(an)*q,y,Math.sin(an)*q],
        at=s=>[p[0]+d[0]*s,p[1]+d[1]*s-a*a*1.6,p[2]+d[2]*s];
        fx.ribbon(at(reach),at(reach*.82),.13,col.map(v=>v*f),1,j);if(j%3===0)fx.glow(at(reach),.3*f+.1,col.map(v=>v*f));}}
  }
  // splashAt = the moment the wreck reaches the lava
  return {items,start,clear,update,effects,wreckAt,light,fireworks,STRIKE,get active(){return !!hit;},get splashAt(){return hit?STRIKE+hit.sink:Infinity;}};
}
