// The weapon in the player's hands: an assault gun built from small parts and two gloved hands.
// It swings to where the player aims, kicks and climbs with every shot, works its bolt, throws
// out cartridge cases, smokes, and is reloaded with a fresh magazine. Drawn on its own layer.
function createGun(R){
  const K=KIND,E=View.EYE;
  // two points of the picture place the gun: the back of the body and the muzzle
  const REAR=View.local(1338,772,.80),TIP=View.local(985,512,1.46);
  const f=V.norm(V.sub(TIP,REAR)),side=V.norm(V.cross(f,[0,1,0])),up0=V.cross(side,f);
  const roll=-.12,up=V.add(V.mul(up0,Math.cos(roll)),V.mul(side,Math.sin(roll))),right=V.norm(V.cross(f,up));
  const LEN=V.len(V.sub(TIP,REAR));
  // gun space: x to the right, y up, z towards the muzzle
  const place=new Float32Array([right[0],right[1],right[2],0, up[0],up[1],up[2],0, f[0],f[1],f[2],0, REAR[0],REAR[1],REAR[2],1]);
  const b=new Builder(),N=LEN;
  const black=[.11,.115,.14],steel=[.24,.25,.30],worn=[.17,.17,.20],poly=[.085,.08,.085];
  const metal=(c,shine=.55,gloss=34)=>b.style(c,[shine,gloss,0,K.METAL]);
  const part=builder=>{const it=R.mesh(builder);it.view=true;it.cast=false;return it;};
    // body
    metal(worn);b.box(0,0,.145,.066,.092,.30,.012);
    metal(steel,.7,50);b.box(0,.028,.145,.072,.022,.27,.006);
    metal(black);b.box(0,-.052,.12,.052,.03,.22,.008);
    // plates, bolts and the ejection port on the side
    for(const s of [-1,1]){metal(black,.3);b.box(s*.035,-.002,.15,.004,.036,.10,.0015);
      metal(steel,.9,60);for(const [y,z] of [[.012,.035],[-.025,.05],[-.025,.24],[.012,.262],[-.034,.15]])b.cyl([s*.033,y,z],[s*.040,y,z],.0062,.0062,10);
      metal(poly,.2);for(let i=0;i<4;i++)b.box(s*.0345,-.018,.19+i*.016,.004,.026,.006,.0012);}
    metal(steel,.9,70);b.cyl([.035,.012,.12],[.058,.012,.12],.008,.008,10);
    // rail along the top with its notches
    metal(black,.5);b.box(0,.057,.23,.038,.016,.46,.003);
    for(let i=0;i<25;i++)b.box(0,.07,.018+i*.018,.042,.012,.009,.0018);
    // rear sight: a ring on a block
    metal(worn,.6);b.box(0,.087,.075,.046,.024,.055,.006);
    for(let i=0;i<20;i++){const a=i/20*Math.PI*2,c=(a2)=>[Math.cos(a2)*.027,.122+Math.sin(a2)*.027,.075];b.cyl(c(a),c(a+Math.PI/10),.0062,.0062,6,false);}
    for(const s of [-1,1]){metal(steel,.8,60);b.cyl([s*.028,.088,.075],[s*.042,.088,.075],.009,.009,10);}
    b.style([.2,1,.35],[0,1,2.6,K.GLOW]).ball([0,.122,.077],[.0034,.0034,.0034],8,6);
    // front sight
    metal(black,.5);b.box(0,.088,N-.185,.03,.044,.024,.004);for(const s of [-1,1])b.box(s*.014,.122,N-.185,.006,.03,.016,.0015);b.box(0,.114,N-.185,.004,.018,.008,.001);
    // hand guard with cooling slots
    metal(poly,.3,20);b.box(0,.004,(.29+N-.17)/2,.072,.080,N-.46,.022);
    for(const s of [-1,1])for(let i=0;i<5;i++){metal([.02,.02,.025],.1);b.box(s*.0365,.012,.318+i*.036,.004,.036,.014,.0012);}
    metal(steel,.7,50);for(const z of [.292,N-.168])b.box(0,.004,z,.08,.09,.018,.006);
    // barrel, tube below it and muzzle brake
    metal(black,.7,48);b.cyl([0,.012,N-.17],[0,.012,N-.02],.019,.019,16);
    metal(worn,.6,40);b.cyl([0,-.032,N-.17],[0,-.032,N-.055],.015,.015,14);b.cyl([0,-.032,N-.055],[0,-.032,N-.04],.018,.013,14);
    metal(steel,.8,60);b.box(0,-.008,N-.10,.03,.066,.016,.004);
    metal(worn,.75,55);b.cyl([0,.012,N-.052],[0,.012,N+.022],.027,.027,16);
    for(const z of [N-.05,N-.014,N+.02])b.cyl([0,.012,z-.004],[0,.012,z+.004],.031,.031,16,false);
    metal([.01,.01,.012],0);for(const s of [-1,1])for(const z of [N-.032,N+.004])b.box(s*.026,.012,z,.005,.012,.016,.001);
    b.cyl([0,.012,N+.021],[0,.012,N+.024],.013,.013,12);
    // grip, trigger and stock
    b.with(M.chain(M.translate(0,-.055,.045),M.rotX(.36)),()=>{metal(poly,.25,18);b.box(0,-.065,0,.042,.14,.05,.014);});
    metal(black,.5);b.beam([0,-.066,.07],[0,-.097,.095],.0045);b.beam([0,-.097,.095],[0,-.097,.135],.0045);b.beam([0,-.097,.135],[0,-.065,.15],.0045);
    metal(steel,.8);b.beam([0,-.064,.108],[0,-.087,.102],.004);
    metal(poly,.25,18);b.box(0,-.008,-.09,.054,.066,.17,.018);
    b.with(M.chain(M.translate(0,-.03,-.23),M.rotX(-.12)),()=>b.box(0,0,0,.06,.115,.13,.022));
    metal(steel,.6);b.box(0,.03,-.09,.03,.012,.15,.003);
  const body=part(b);
  // the magazine
  const mb=new Builder(),mm=(c,shine=.55,gloss=34)=>mb.style(c,[shine,gloss,0,K.METAL]);
  mb.with(M.chain(M.translate(0,-.062,.195),M.rotX(-.20)),()=>{mm(black,.45,28);mb.box(0,-.075,0,.044,.15,.068,.01);
    mm(worn,.5);for(let i=0;i<3;i++)mb.box(0,-.04-i*.035,0,.048,.008,.062,.002);mb.box(0,-.155,.002,.052,.018,.078,.005);
    mm([.8,.6,.2],.8,50);mb.cyl([0,.002,-.02],[0,.002,.022],.0075,.006,8);});
  const mag=part(mb);
  // the bolt and its handle, on the side the player sees
  const bb=new Builder(),bm=(c,shine=.85,gloss=60)=>bb.style(c,[shine,gloss,0,K.METAL]);
  bm(steel);bb.box(-.040,.019,.16,.008,.017,.10,.003);bm(worn,.7);bb.cyl([-.040,.019,.20],[-.068,.022,.20],.0075,.0075,10);
  bm(steel);bb.cyl([-.062,.022,.20],[-.078,.023,.20],.0115,.0115,12);
  const bolt=part(bb);

  // ---------- hands in leather gloves ----------
  const inv=p=>{const d=V.sub(p,REAR);return [V.dot(d,right),V.dot(d,up),V.dot(d,f)];};
  const GLOVE=1,SLEEVE=2,STRAP=3;
  let s=new Sculpt();const leftShape=s;
  // left hand wrapped round the hand guard
  const z0=.315;
  s.limb([-.062,-.040,z0-.01],[-.058,-.018,z0+.075],.026,.021,{tag:GLOVE,k:.02});
  s.limb([-.048,-.062,z0-.008],[-.030,-.058,z0+.07],.024,.018,{tag:GLOVE,k:.02});
  for(let i=0;i<4;i++){const z=z0+.002+i*.0265,t=1-i*.05;
    s.limb([-.056,-.022,z],[-.047,-.062,z+.004],.0155*t,.0135*t,{tag:GLOVE,k:.008});
    s.limb([-.047,-.062,z+.004],[-.006,-.073,z+.008],.0135*t,.0125*t,{tag:GLOVE,k:.006});
    s.limb([-.006,-.073,z+.008],[.037,-.052,z+.01],.0125*t,.0095*t,{tag:GLOVE,k:.005});}
  s.limb([-.058,-.030,z0-.014],[-.056,.016,z0+.035],.021,.0155,{tag:GLOVE,k:.012});
  s.limb([-.056,.016,z0+.035],[-.040,.040,z0+.085],.0155,.0105,{tag:GLOVE,k:.006});
  // a forearm in a creased sleeve, going down out of the picture
  function sleeve(from,to,widths){
    for(let i=1;i<widths.length;i++){const a=V.lerp(from,to,(i-1)/(widths.length-1)),b=V.lerp(from,to,i/(widths.length-1));
      s.limb(a,b,widths[i-1],widths[i],{tag:SLEEVE,k:.006});}
  }
  const elbow=inv(View.local(985,1190,.74)),wrist=[-.075,-.080,z0-.05];
  s.limb([-.058,-.048,z0],wrist,.030,.030,{tag:GLOVE,k:.025});
  s.limb(wrist,V.lerp(wrist,elbow,.13),.033,.035,{tag:STRAP,k:.008});
  sleeve(V.lerp(wrist,elbow,.13),elbow,[.036,.048,.040,.051,.045,.058,.052,.064]);
  // right hand on the grip
  s=new Sculpt();const rightShape=s,z1=.04;
  s.limb([.034,-.072,z1-.02],[.026,-.12,z1-.036],.026,.022,{tag:GLOVE,k:.02});
  for(let i=0;i<4;i++){const y=-.072-i*.022;s.limb([.030,y,z1+.012],[-.004,y-.004,z1+.036-i*.004],.0125,.0115,{tag:GLOVE,k:.006});s.limb([-.004,y-.004,z1+.036-i*.004],[-.028,y-.006,z1+.012-i*.004],.0115,.009,{tag:GLOVE,k:.005});}
  const elbow2=inv(View.local(1590,1105,.60)),wrist2=[.055,-.10,z1-.085];
  s.limb([.032,-.095,z1-.025],wrist2,.032,.036,{tag:GLOVE,k:.02});
  sleeve(wrist2,elbow2,[.040,.052,.044,.058,.050,.068,.064]);
  function glove(shape){
    const gen=shape.mesh(.0052,[[.0035,70],[.006,24]],.02);let step;while(!(step=gen.next()).done);const m=step.value;
    const h=new Builder();
    for(let v=0;v<m.count;v++){const p=[m.pos[v*3],m.pos[v*3+1],m.pos[v*3+2]],tag=m.owner(v).part.tag,n=Noise.value(p[0]*60,p[1]*60,p[2]*60);
      // camouflage: patches of three colours
      const a=Noise.value(p[0]*34+5,p[1]*34,p[2]*34),c2=Noise.value(p[0]*47+19,p[1]*47+7,p[2]*47),camo=a>.57?[.23,.19,.11]:c2>.6?[.045,.055,.04]:[.11,.14,.08];
      h.color=tag===SLEEVE?camo.map(c=>c*(.85+.3*n)):tag===STRAP?[.07,.06,.055]:[.20,.125,.080].map(c=>c*(.72+.5*n));
      h.m=[1,tag===GLOVE&&n>.78?.3:Math.max(0,Noise.value(p[0]*18,p[1]*18+3,p[2]*18)-.72),m.ao[v],K.FLESH];
      h.vert(p,[m.nrm[v*3],m.nrm[v*3+1],m.nrm[v*3+2]]);}
    for(const t of m.tri)h.i.push(t);
    return part(h);
  }
  const leftHand=glove(leftShape),rightHand=glove(rightShape);

  // ---------- spent cartridges ----------
  const cb=new Builder();cb.style([.85,.62,.24],[.95,60,0,K.METAL]);cb.cyl([-.028,0,0],[.016,0,0],.0105,.0105,10);cb.cyl([-.03,0,0],[-.022,0,0],.0125,.0125,10);
  cb.style([.65,.07,.06],[.4,30,0,K.METAL]);cb.cyl([.016,0,0],[.034,0,0],.0102,.009,10);
  const cm=R.mesh(cb),cases=Array.from({length:20},()=>({it:{...cm,model:M.id(),view:true,cast:false,hidden:true},age:9,p:[0,0,0],v:[0,0,0],spin:0}));

  const st={wantYaw:0,wantPitch:0,yaw:0,pitch:0,vYaw:0,vPitch:0,flash:0,next:0,clock:0,since:9,heat:0,climb:0,reload:0,reloadFor:1.6,bolt:0,down:0,lower:0};
  // springs: [position, speed] of how far the gun has been knocked
  const kick={back:[0,0],up:[0,0],side:[0,0],roll:[0,0]};
  const puffs=[];
  const base=M.id(),rnd=(a,b)=>a+Math.random()*(b-a);
  const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  // a stretch of the reload: 0..1
  const phase=()=>st.reload>0?1-st.reload/st.reloadFor:-1;

  // matrix from camera space to the world: aiming, recoil, breathing and reloading
  function matrix(){
    const t=st.clock,pivot=REAR,p=phase(),turn=p<0?0:smooth(0,.14,p)*(1-smooth(.84,1,p));
    const breath=[Math.sin(t*.9)*.0055+Math.sin(t*2.3)*.0012,Math.sin(t*1.8)*.0038,0],d=st.lower;
    return M.chain(M.translate(E[0],E[1],E[2]),
      M.translate(breath[0]-st.yaw*.13-turn*.13+kick.side[0]*.05,breath[1]+st.pitch*.10+turn*.03-d*.5-kick.back[0]*.12,kick.back[0]+turn*.025),
      M.translate(pivot[0],pivot[1],pivot[2]),
      M.rotY(st.yaw+kick.side[0]+Math.sin(t*.7)*.004),
      M.rotX(st.pitch+kick.up[0]+st.climb+turn*.2-d*.7+Math.sin(t*1.15)*.004),
      M.rotZ(kick.roll[0]-st.vYaw*.035-turn*.55+d*.4),
      M.translate(-pivot[0],-pivot[1],-pivot[2]));
  }
  // turn the barrel towards a point of the world
  function aim(target){
    const d=V.norm(V.sub(target,V.add(E,REAR)));
    const yaw0=Math.atan2(f[0],-f[2]),pitch0=Math.asin(f[1]),yaw1=Math.atan2(d[0],-d[2]),pitch1=Math.asin(d[1]);
    st.wantYaw=Math.max(-.55,Math.min(.5,-(yaw1-yaw0)*.95));st.wantPitch=Math.max(-.26,Math.min(.34,(pitch1-pitch0)*.9));
  }
  const rest=()=>{st.wantYaw=0;st.wantPitch=0;};
  function fire(){
    st.flash=.065;st.since=0;st.heat=Math.min(1,st.heat+.09);st.climb=Math.min(.085,st.climb+.017);st.bolt=.075;
    kick.back[1]+=2.1+rnd(0,.5);kick.up[1]+=3.2+rnd(0,1.4);kick.side[1]+=rnd(-1.1,1.1);kick.roll[1]+=rnd(-2.2,2.2);
    st.next++;
    const c=cases[st.next%cases.length];
    c.age=0;c.p=M.point(place,[.045,.016,.14]);c.v=[rnd(.8,1.35),rnd(.75,1.2),rnd(0,.35)];c.spin=rnd(0,6);
    const m=muzzle(),d=M.dir(base,f);
    for(let i=0;i<2&&puffs.length<26;i++)puffs.push({p:V.add(m,V.mul(d,.04+i*.07)),v:[d[0]*.8+rnd(-.14,.14),d[1]*.8+rnd(0,.2),d[2]*.8],age:0,life:rnd(.5,.9),r:rnd(.02,.035),a:.2,s:rnd(0,20)});
  }
  // an empty gun only clicks
  function dry(){kick.back[1]+=.25;kick.roll[1]+=.5;}
  // a blow to the player shakes the gun
  function jolt(side){kick.up[1]-=3.4;kick.back[1]+=1.2;kick.side[1]+=side*3.5;kick.roll[1]+=side*7;}
  function reload(seconds){st.reload=st.reloadFor=seconds;}
  const CUES=[[.14,'magOut'],[.62,'magIn'],[.76,'boltBack'],[.865,'boltForward']];

  // returns what can be heard happening during a reload
  function update(dt){
    const cues=[];st.clock+=dt;st.since+=dt;st.flash=Math.max(0,st.flash-dt);
    st.climb*=Math.exp(-dt*(st.since>.2?7:1.2));st.heat=Math.max(0,st.heat-dt*.22);st.bolt=Math.max(0,st.bolt-dt);
    st.lower+=((st.down?1:0)-st.lower)*Math.min(1,dt*(st.down?3.5:7));
    if(st.reload>0){
      const before=phase();st.reload=Math.max(0,st.reload-dt);const after=st.reload>0?phase():1;
      for(const [at,name] of CUES)if(before<at&&after>=at){cues.push(name);
        if(name==='magIn'){kick.up[1]+=1.6;kick.roll[1]+=2.2;}if(name==='boltForward'){kick.back[1]+=.7;kick.roll[1]-=1.4;}}
    }
    // springs, in small steps so that they stay steady on slow devices
    for(let left=dt;left>1e-5;left-=1/120){
      const h=Math.min(left,1/120);
      for(const k of [kick.back,kick.up,kick.side,kick.roll]){k[1]+=(-330*k[0]-21*k[1])*h;k[0]+=k[1]*h;}
      st.vYaw+=((st.wantYaw-st.yaw)*260-st.vYaw*25)*h;st.yaw+=st.vYaw*h;
      st.vPitch+=((st.wantPitch-st.pitch)*260-st.vPitch*25)*h;st.pitch+=st.vPitch*h;
    }
    base.set(matrix());
    // where the moving parts are
    const p=phase();let mz=[0,0,0],hand=[0,0,0],spin=0,slide=st.bolt>0?-.07*Math.sin(st.bolt/.075*Math.PI):0,gone=false;
    if(p>=0){
      const G=[0,-.115,-.135];
      const out=smooth(.14,.34,p),back=smooth(.45,.59,p),seat=smooth(.59,.63,p);
      if(p<.4){mz=[-out*.05,-out*out*.52,-out*.06];spin=out*.7;}
      else{mz=[-(1-back)*.05,-(1-back)*.48-.045*(1-seat),-(1-back)*.05];spin=(1-back)*.35;}
      gone=p>.34&&p<.45;
      const grab=smooth(.03,.14,p);
      if(p<.64)hand=V.add(V.mul(G,grab),p<.14?[0,0,0]:gone?[-.05,-.5,-.06]:mz);
      else{const toBolt=smooth(.66,.75,p),home=smooth(.88,.99,p),H=[-.05,.035,-.12];
        hand=V.lerp(V.lerp(V.add(G,[0,-.035*Math.sin(smooth(.63,.69,p)*Math.PI),0]),H,toBolt),[0,0,0],home);
        const pull=smooth(.755,.81,p)*(1-smooth(.855,.875,p));slide=-.075*pull;hand[2]+=slide*(1-home);}
    }
    const m=M.mul(base,place),at=(o,extra)=>extra?M.chain(m,M.translate(...o),extra):M.mul(m,M.translate(...o));
    body.model=m;rightHand.model=m;
    // the magazine tips about its upper end as it comes away
    mag.model=M.chain(m,M.translate(mz[0],mz[1]-.062,mz[2]+.195),M.rotX(spin),M.translate(0,.062,-.195));mag.hidden=gone;
    leftHand.model=at(hand);bolt.model=at([0,0,slide]);
    for(const c of cases){c.age+=dt;c.it.hidden=c.age>1;if(c.it.hidden)continue;
      c.v[1]-=4.2*dt;for(let i=0;i<3;i++)c.p[i]+=c.v[i]*dt;
      c.it.model=M.chain(base,M.translate(...c.p),M.rotZ(c.spin+c.age*17),M.rotY(c.age*11));}
    // smoke from the muzzle, and from a hot barrel afterwards
    if(st.heat>.35&&st.since>.12&&Math.random()<dt*26*st.heat&&puffs.length<26)
      puffs.push({p:muzzle(),v:[rnd(-.03,.03),rnd(.12,.22),rnd(-.02,.02)],age:0,life:1.1,r:.012,a:.16,s:rnd(0,20)});
    for(let i=puffs.length-1;i>=0;i--){const q=puffs[i];q.age+=dt;if(q.age>q.life){puffs.splice(i,1);continue;}
      const drag=Math.exp(-dt*3.4);q.v[0]*=drag;q.v[2]*=drag;q.v[1]=q.v[1]*drag+dt*.35;for(let k=0;k<3;k++)q.p[k]+=q.v[k]*dt;}
    return cues;
  }
  // the muzzle in the world
  const muzzle=()=>M.point(base,M.point(place,[0,.012,LEN+.045]));
  function effects(fx,front){
    for(const q of puffs){const k=q.age/q.life;front.smoke(q.p,q.r+q.age*.17,.62,q.a*(1-k),q.s);}
    if(st.flash<=0)return;
    const p=muzzle(),k=st.flash/.065,d=M.dir(base,f),n=st.next,seed=(n*.37)%1,wide=.8+((n*7)%5)*.1;
    const sideways=V.norm(V.cross(d,[0,1,0])),upward=V.cross(sideways,d);
    front.glow(p,.34*k*wide,[2.0*k,.9*k,.2*k]);
    front.glow(V.add(p,V.mul(d,.05)),.10,[2.4,1.7,.8].map(v=>v*k));
    front.flash(V.add(p,V.mul(d,.035)),(.24+.08*k)*wide,[2.0,.95,.22],seed);
    front.flash(V.add(p,V.mul(d,.11)),(.13+.05*k)*wide,[1.9,1.15,.4],(seed+.43)%1);
    // the tongue of flame ahead, and the jets out of the brake at the sides
    front.ribbon(p,V.add(p,V.mul(d,.28*wide+.1*k)),.13*k+.03,[1.7,.85,.2],2,n*.13,.02);
    for(const [s,u] of [[1,.35],[-1,.35],[0,1]]){const out=V.add(V.mul(sideways,s),V.mul(upward,u));
      front.ribbon(p,V.add(p,V.add(V.mul(out,.13*wide),V.mul(d,.04))),.055*k,[1.6,.7,.15],2,n*.29+s,.012);}
    for(let i=0;i<9;i++){const a=n*2.4+i*.73,r=.06+((n+i*3)%7)*.018,o=V.add(V.mul(sideways,Math.cos(a)*r),V.mul(upward,Math.sin(a)*r));
      const q=V.add(p,V.add(V.mul(d,.07+(1-k)*(.2+i*.03)),V.mul(o,1.7-k)));front.ribbon(q,V.add(q,V.mul(V.add(d,V.mul(o,4)),.03)),.006,[2.0,1.15,.35],1,0,.002);}
  }
  const light=()=>st.flash>0?{p:V.add(muzzle(),[-.15,.1,-.1]),r:11,c:[4.6,2.35,.65].map(v=>v*(.35+.65*st.flash/.065))}:{p:[.4,1.4,-1.1],r:1.7,c:[.55,.26,.09]};
  function reset(){st.reload=0;st.flash=0;st.heat=0;st.down=0;puffs.length=0;for(const c of cases)c.age=9;rest();}
  update(0);
  return {items:[body,rightHand,leftHand,mag,bolt,...cases.map(c=>c.it)],aim,rest,fire,dry,jolt,reload,reset,update,effects,light,muzzle,state:st,
    lower(v){st.down=v?1:0;},get reloading(){return st.reload>0;}};
}
