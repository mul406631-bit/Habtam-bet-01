// The yard: ground, fences, ruined blocks, watchtowers, fires, helicopters and crates.
function createScene(R){
  const rnd=seeded(77),span=(a,b)=>a+rnd()*(b-a),items=[],fires=[],K=KIND;
  const add=(b,cast=true)=>{const it=R.mesh(b);it.cast=cast;items.push(it);return it;};
  const sign=(b,name,c,rx,ry,uy)=>{const [u0,v0,u1,v1]=SIGN[name];b.style([1,1,1],[.05,16,.25,K.DECAL]);
    const p=(i,j)=>[c[0]+rx[0]*i+uy[0]*j,c[1]+rx[1]*i+uy[1]*j,c[2]+rx[2]*i+uy[2]*j];
    b.quad(p(-ry,-ry),p(ry,-ry),p(ry,ry),p(-ry,ry),[[u0,v1],[u1,v1],[u1,v0],[u0,v0]]);};

  { const b=new Builder();b.style([1,1,1],[0,0,0,K.GROUND]);b.quad([-120,0,12],[120,0,12],[120,0,-150],[-120,0,-150],undefined,[0,1,0]);add(b,false); }

  // ---------- ruined blocks around the yard ----------
  const walls=new Builder();
  function block(x,z,w,d,h,tone,turn=0){
    walls.with(M.chain(M.translate(x,0,z),M.rotY(turn)),()=>{
      const seed=rnd(),cols=Math.max(2,Math.round(w/1.25)),cw=w/cols;
      walls.style(tone,[seed,1,0,K.WALL]);walls.box(0,h*.36,0,w,h*.72,d);
      // the broken top
      for(let i=0;i<cols;i++){const top=h*span(.05,.34)*(rnd()<.18?.2:1);walls.style(tone,[seed,1,0,K.WALL]);walls.box(-w/2+cw*(i+.5),h*.72+top/2,span(-.05,.05),cw*.96,top,d*.9);}
      // ledges, pipes and rubble at the foot
      walls.style(tone.map(v=>v*.75),[0,0,0,K.WALL]);
      for(let y=3.1;y<h*.72;y+=3.1)walls.box(span(-.4,.4),y,d/2+.08,w*span(.55,1),.16,.22,.03);
      for(let i=0;i<3;i++)walls.cyl([span(-w/2,w/2),0,d/2+.14],[span(-w/2,w/2),span(h*.3,h*.7),d/2+.14],.07,.07,6);
    });
  }
  const stone=[[.27,.21,.25],[.22,.20,.30],[.31,.22,.20],[.19,.18,.26]];
  // left side, right side and the far end
  block(-16.5,-19,7,5,8.5,stone[0],.42);block(-23,-31,9,6,12,stone[1],.3);block(-13.5,-39,8,5,7,stone[2],.12);block(-27,-17,8,6,9,stone[3],.8);
  block(18.5,-20,8,5,7,stone[2],-.45);block(22,-33,9,6,13,stone[0],-.35);block(12,-43,7,5,9,stone[1],-.1);block(29,-19,8,6,11,stone[3],-.75);
  block(-4,-52,10,5,5.5,stone[3]);block(7,-55,9,5,7.5,stone[1]);block(-18,-55,12,6,10,stone[0]);block(21,-52,10,5,8,stone[2]);
  add(walls,false);

  // ---------- chain-link fences with barbed wire ----------
  const fence=new Builder(),steel=new Builder();
  function run(a,b,h){
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),n=Math.max(1,Math.round(len/2.6)),at=i=>[a[0]+dx*i/n,a[1]+dz*i/n];
    for(let i=0;i<=n;i++){const [x,z]=at(i),lean=span(-.12,.12);steel.style([.17,.16,.20],[.45,24,0,K.METAL]);
      steel.cyl([x,0,z],[x+lean,h,z],.055,.045,8);steel.cyl([x+lean,h,z],[x+lean+.18,h+.38,z+.18],.035,.03,6);
      if(i===n)continue;const [x2,z2]=at(i+1),sag=span(.0,.3),L=len/n;
      fence.style([.34,.34,.42],[.4,20,0,K.CHAIN]);
      fence.quad([x,.06,z],[x2,.06,z2],[x2,h-sag,z2],[x+lean,h,z],[[i*L,0],[(i+1)*L,0],[(i+1)*L,h-sag],[i*L,h]]);
      steel.style([.15,.14,.17],[.3,20,0,K.METAL]);steel.beam([x+lean,h-.05,z],[x2,h-sag-.05,z2],.016);
      // loops of barbed wire
      let last=null;for(let k=0;k<=26;k++){const u=k/26,a2=k*1.35,p=[x+(x2-x)*u+Math.cos(a2)*.05,h+.2-sag*u+Math.sin(a2)*.2,z+(z2-z)*u+Math.cos(a2)*.14];
        if(last)steel.beam(last,p,.008);last=p;}
    }
  }
  run([-9.2,-7],[-12.5,-25],2.7);run([-12.5,-25],[-3.4,-31],2.8);run([3.8,-31],[12.5,-25],2.8);run([12.5,-25],[9.8,-7],2.7);run([-9.2,-7],[-12,4],2.5);run([9.8,-7],[13,4],2.5);
  add(steel,true);add(fence,false);

  // ---------- watchtowers ----------
  const tow=new Builder(),guards=new Builder();
  function tower(x,z,h,w,withGuards){
    const wood=[.16,.12,.12];tow.style(wood,[.2,14,0,K.METAL]);
    const foot=w*.78,top=w*.52,corner=(i,j,y)=>{const s=foot+(top-foot)*y/h;return [x+i*s,y,z+j*s];};
    for(const i of [-1,1])for(const j of [-1,1])tow.beam(corner(i,j,0),corner(i,j,h),.11);
    for(let k=0;k<3;k++){const y0=h*k/3,y1=h*(k+1)/3;
      for(const j of [-1,1]){tow.beam(corner(-1,j,y0),corner(1,j,y1),.055);tow.beam(corner(1,j,y0),corner(-1,j,y1),.055);tow.beam(corner(-1,j,y1),corner(1,j,y1),.06);
        tow.beam(corner(j,-1,y0),corner(j,1,y1),.055);tow.beam(corner(j,-1,y1),corner(j,1,y1),.06);}}
    tow.box(x,h+.1,z,w*1.55,.22,w*1.55,.04);
    for(const i of [-1,1]){for(let k=-3;k<=3;k++){tow.beam([x+k*w*.24,h+.2,z+i*w*.74],[x+k*w*.24,h+1.05,z+i*w*.74],.03);tow.beam([x+i*w*.74,h+.2,z+k*w*.24],[x+i*w*.74,h+1.05,z+k*w*.24],.03);}
      tow.beam([x-w*.76,h+1.08,z+i*w*.74],[x+w*.76,h+1.08,z+i*w*.74],.055);tow.beam([x+i*w*.74,h+1.08,z-w*.76],[x+i*w*.74,h+1.08,z+w*.76],.055);}
    for(const i of [-1,1])for(const j of [-1,1])tow.beam([x+i*w*.66,h+.2,z+j*w*.66],[x+i*w*.66,h+2.5,z+j*w*.66],.075);
    tow.style([.13,.10,.13],[.3,16,0,K.METAL]);tow.cyl([x,h+2.45,z],[x,h+3.35,z],w*1.25,.05,4);
    if(withGuards)for(const [gx,tall] of [[-.55,1],[.1,1.08],[.62,.96]]){
      // people watching from above, seen as dark shapes
      const px=x+gx*w,y=h+.2;guards.style([.025,.02,.045],[0,0,0,K.SOLID]);
      for(const s of [-1,1])guards.cyl([px+s*.13,y,z+w*.55],[px+s*.08,y+.85*tall,z+w*.55],.1,.12,6);
      guards.cyl([px,y+.82*tall,z+w*.55],[px,y+1.5*tall,z+w*.55],.17,.24,8);
      for(const s of [-1,1])guards.cyl([px+s*.24,y+1.45*tall,z+w*.55],[px+s*.33,y+.9*tall,z+w*.62],.075,.055,6);
      guards.ball([px,y+1.72*tall,z+w*.55],[.15,.17,.15],10,7);
    }
    return [x,h,z];
  }
  tower(-8.4,-27,5.7,1.5,true);
  // the big tower on the right is burning
  const hot=[.24,.18,.17];tow.style(hot,[.6,1,0,K.WALL]);
  tow.box(13.2,3.4,-23,4.2,6.8,4.2,.1);tow.style(hot.map(v=>v*.7),[0,0,0,K.WALL]);tow.box(13.2,7.0,-23,5.0,.4,5.0,.06);
  tow.style(hot,[.2,1,0,K.WALL]);for(const i of [-1,1])for(const j of [-1,1])tow.box(13.2+i*2,8.1,-23+j*2,.5,1.9,.5,.05);
  tow.style([.10,.08,.10],[.3,16,0,K.METAL]);tow.box(13.2,9.25,-23,4.9,.35,4.9,.05);
  for(let i=-5;i<=5;i++)tow.beam([13.2+i*.46,7.2,-20.55],[13.2+i*.46,8.0,-20.55],.035);tow.beam([10.8,8.0,-20.55],[15.6,8.0,-20.55],.06);
  add(tow,true);add(guards,false);

  // ---------- rubble, barrels, barriers ----------
  const junk=new Builder();
  for(let i=0;i<260;i++){
    const z=span(-30,-2),x=span(-11,11);if(Math.abs(x)<1.6+rnd()*3&&z>-12&&rnd()<.75)continue;
    const s=span(.03,.2)*(rnd()<.06?2.2:1);junk.style([.22+rnd()*.1,.17+rnd()*.07,.17+rnd()*.06],[.05,10,0,K.SOLID]);
    junk.with(M.chain(M.translate(x,s*.25,z),M.rotY(span(0,6.3)),M.rotX(span(-.5,.5)),M.rotZ(span(-.5,.5))),()=>junk.box(0,0,0,s*span(1,2.4),s*.6,s*span(.7,1.6),s*.12));
  }
  const drum=(x,z,burn)=>{junk.style(burn?[.28,.12,.08]:[.14,.22,.18],[.5,26,0,K.METAL]);junk.cyl([x,0,z],[x,.95,z],.36,.36,18);
    junk.style([.10,.08,.08],[.4,20,0,K.METAL]);for(const y of [.04,.34,.64,.93])junk.cyl([x,y-.022,z],[x,y+.022,z],.385,.385,18,false);
    if(burn)fires.push({p:[x,.92,z],s:.55,light:9});};
  drum(-6.3,-11.5,true);drum(6.8,-14,true);drum(-7.4,-17,false);drum(7.7,-10.5,false);drum(-4.9,-23,false);
  for(const [x,z,a] of [[-7.4,-8.6,.5],[8.2,-19,-.4],[-6,-27,.15],[5.2,-26,-.2]]){junk.style([.72,.55,.10],[.1,14,0,K.STRIPES]);
    junk.with(M.chain(M.translate(x,0,z),M.rotY(a)),()=>{junk.box(0,.28,0,2.1,.56,.44,.09);junk.style([.20,.18,.20],[.08,10,0,K.SOLID]);junk.box(0,.65,0,2.0,.2,.22,.05);});}
  add(junk,true);

  // ---------- ammunition crates in the near corners ----------
  const near=new Builder();
  function crate(c,w,h,d,turn){
    near.with(M.chain(M.translate(...c),M.rotY(turn)),()=>{
      near.style([.25,.27,.17],[.2,18,0,K.METAL]);near.box(0,0,0,w,h,d,.02);
      near.style([.16,.17,.11],[.3,20,0,K.METAL]);
      for(const x of [-1,1])for(const z of [-1,1])near.box(x*(w/2-.025),0,z*(d/2-.025),.07,h+.02,.07,.012);
      near.box(0,h/2-.07,0,w+.02,.04,d+.02,.008);
      for(let i=-1;i<=1;i++)near.box(i*w*.27,h/2+.012,0,w*.2,.022,d*.86,.006);
      near.style([.42,.40,.34],[.6,30,0,K.METAL]);for(const x of [-1,1])near.box(x*w*.3,h/2-.075,d/2+.018,.09,.07,.025,.008);
      sign(near,'bio',[0,-h*.12,d/2+.014],[1,0,0],h*.32,[0,1,0]);
    });
  }
  const shell=(p,dir,red)=>{const q=V.add(p,V.mul(V.norm(dir),.125)),m=V.lerp(p,q,.27);
    near.style([.80,.58,.22],[.9,50,0,K.METAL]);near.cyl(p,m,.027,.027,12);near.cyl(p,V.lerp(p,m,.18),.031,.031,12);
    if(red){near.style([.62,.06,.07],[.45,30,0,K.METAL]);near.cyl(m,q,.025,.025,12);}else{near.cyl(m,q,.025,.012,12);near.style([.55,.34,.16],[.8,40,0,K.METAL]);near.cyl(q,V.add(q,V.mul(V.norm(dir),.03)),.012,.002,8);}};
  const L=View.at(40,880,2.15),Rt=View.at(1610,905,2.05);
  crate([L[0],L[1]-.28,L[2]],.66,.56,.46,.42);crate([Rt[0]+.05,Rt[1]-.27,Rt[2]],.72,.54,.5,-.5);
  for(let i=0;i<5;i++)shell([L[0]-.2+i*.075,L[1]+.04+(i%2)*.03,L[2]+.12-(i%3)*.05],[.9,.1-(i%2)*.15,.35],false);
  for(let i=0;i<6;i++)shell([Rt[0]-.27+i*.068,Rt[1]+.03,Rt[2]+.2-(i%2)*.07],[.06*(i%3-1),1,.05],true);
  for(let i=0;i<22;i++){const x=span(-1.8,1.8),z=span(-3.4,-1.5);shell([x,.03,z],[span(-1,1),0,span(-1,1)],rnd()<.4);}
  add(near,true);

  // ---------- helicopters ----------
  function copterMesh(){
    const b=new Builder();b.style([.085,.095,.12],[.55,30,0,K.METAL]);
    b.ball([0,0,0],[1.5,.62,.6],20,12);b.ball([-.2,.35,0],[.8,.35,.42],14,8);
    b.cyl([1.1,.12,0],[3.5,.35,0],.24,.09,10);b.box(3.5,.62,0,.34,.75,.06,.02);b.box(3.1,.35,0,.5,.05,.9,.015);
    for(const z of [-1,1]){b.beam([-1.0,-.82,z*.55],[.9,-.82,z*.55],.045);for(const x of [-.5,.45])b.beam([x,-.82,z*.55],[x*.8,-.35,z*.3],.035);
      b.box(-.1,-.12,z*.72,.9,.16,.2,.04);}
    b.cyl([-.1,.55,0],[-.1,.85,0],.08,.06,8);
    b.style([.5,.75,.95],[.9,90,0,K.GLASS]);b.ball([-1.02,.04,0],[.62,.44,.5],16,10);
    return b;
  }
  const hmesh=R.mesh(copterMesh());hmesh.cast=false;
  const copters=[{u:1085,v:168,d:27,s:1.05,ph:0},{u:1012,v:244,d:46,s:.95,ph:2.4}].map(c=>{const it={...hmesh,model:M.id()};items.push(it);return {...c,it,home:View.at(c.u,c.v,c.d)};});

  // ---------- fires ----------
  fires.push({p:[13.2,7.35,-22],s:2.0,light:14},{p:[14.6,9.5,-22.6],s:1.3},{p:[-16,6.2,-18],s:1.5},{p:[-11,.1,-24],s:1.4,light:10},{p:[19,5.5,-19],s:1.2},
    {p:[2.5,.1,-36],s:1.7},{p:[-21,9.4,-30],s:1.7},{p:[15,.1,-33],s:1.2},{p:[-8.5,.05,-6.5],s:.5,light:7},{p:[8.9,.05,-7.5],s:.65,light:8});

  function effects(fx,t){
    fires.forEach((f,i)=>{
      const flick=.82+.12*Math.sin(t*11+i*7)+.06*Math.sin(t*23+i*3),s=f.s,[x,y,z]=f.p;
      for(let k=0;k<4;k++){const ox=((k*.618+i*.31)%1-.5)*s*1.1,h=s*(1.35+.55*Math.sin(t*3.1+k*2+i))*(k?0.8:1.15);
        fx.ribbon([x+ox,y-.1,z+(k%2)*.1],[x+ox+Math.sin(t*2+k+i)*s*.2,y+h,z],s*.85,[1,.9,.8],6,i*.37+k*.21,s*.55);}
      fx.glow([x,y+s*.55,z+.2],s*2.2*flick,[.55,.17,.025]);
      for(let k=0;k<5;k++){const u=(t*.17+k/5+i*.13)%1;
        fx.smoke([x+u*u*s*2.2+Math.sin(k*3+i)*.3,y+s*1.2+u*s*5,z-.2],s*(.55+u*1.5),(1-u)*.55,Math.sin(u*Math.PI)*.5,i+k*.7);}
      for(let k=0;k<7;k++){const u=(t*(.3+k*.037)+k*.29+i*.17)%1;
        fx.glow([x+Math.sin(t*1.7+k*4+i)*s*.8*u+u*s,y+u*s*4.5,z+Math.cos(k*5)*s*.5],.035+.02*(k%2),[1.6*(1-u),.55*(1-u),.08]);}
    });
    // ground mist drifting through the yard
    for(let i=0;i<14;i++){const u=((t*.012*(1+(i%3)*.4)+i*.173)%1),x=-12+u*24,z=-8-((i*5.3)%20);
      fx.smoke([x,.35+(i%3)*.15,z],1.5+(i%4)*.35,.34,Math.sin(u*Math.PI)*.17,i*1.9);}
    // sparks floating in the air
    for(let i=0;i<46;i++){const u=(t*(.025+(i%7)*.006)+i*.137)%1,x=Math.sin(i*12.9)*9+Math.sin(t*.5+i)*.5,z=-3.5-(i*7.77)%17;
      fx.glow([x,.3+u*5.5,z],.02+(i%3)*.006,[1.5*(1-u),.42*(1-u),.05]);}
    copters.forEach((c,i)=>{
      const [hx,hy,hz]=c.home,x=hx+Math.sin(t*.13+c.ph)*2.6,y=hy+Math.sin(t*.9+c.ph)*.22,z=hz+Math.cos(t*.11+c.ph)*1.5,yaw=Math.sin(t*.13+c.ph+1.2)*.35+(i?.5:0);
      c.it.model=M.chain(M.translate(x,y,z),M.rotY(yaw),M.rotZ(.05+Math.sin(t*.4)*.03),M.scale(c.s,c.s,c.s));
      const P=p=>M.point(c.it.model,p),m=c.it.model;
      fx.disc(P([-.1,.9,0]),[m[0]*2.6,m[1]*2.6,m[2]*2.6],[m[8]*2.6,m[9]*2.6,m[10]*2.6],[.16,.18,.26],i*.3);
      if((t*1.4+i*.5)%1<.2)fx.glow(P([3.55,1.0,0]),.4,[1.8,.08,.05]);
      fx.glow(P([-1.65,-.2,0]),.28,[.9,.95,1.2]);
      if(!i){const from=P([-1.2,-.55,0]),to=[x-5+Math.sin(t*.37)*4,0,z+9+Math.cos(t*.29)*3];fx.ribbon(from,to,.18,[.20,.24,.36],1,0,3.4);}
    });
  }
  // the light the fires throw, flickering
  function lights(t){return fires.filter(f=>f.light).map((f,i)=>{const k=.8+.14*Math.sin(t*12+i*5)+.08*Math.sin(t*27+i);
    return {p:[f.p[0],f.p[1]+.5,f.p[2]+.3],r:f.light,c:[1.9*k,.62*k,.10*k]};});}
  return {items,effects,lights,fires};
}
