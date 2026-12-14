// Builds everything seen during a run: the road in pieces, the ten hazards, the finish gate
// and the canyon along both sides.
function buildCourse(R){
  const C=Course, D=C.DECK, GLOW=Props.GLOW, METAL=Props.METAL;
  const items=[], chunks=new Map();
  // things far from the car are not drawn
  const add=(m,x0,x1=x0)=>{m.x0=x0;m.x1=x1;items.push(m);return m;};
  const chunk=x=>{const k=Math.floor(x/48);if(!chunks.has(k))chunks.set(k,{b:new Builder(),x0:1e9,x1:-1e9});return chunks.get(k);};
  const put=(x0,x1,fn)=>{const c=chunk((x0+x1)/2);c.x0=Math.min(c.x0,x0);c.x1=Math.max(c.x1,x1);fn(c.b);};
  const mesh=(fn,x,cast=true)=>{const b=new Builder();fn(b);const m=R.mesh(b);m.cast=cast;return add(m,x);};

  // ---------- the road, with gaps over the lava ----------
  const END=C.X(C.distance(C.END+C.BRAKE))+30, RAMP=C.X(C.S[10]-24), LIP=C.GAPS[2][0];
  const spans=[];let from=-18;
  for(const [a,b] of [C.GAPS[0],C.GAPS[1],[RAMP,C.GAPS[2][1]],[END,END]]){if(a>from)spans.push([from,a]);from=b;}
  let n=0;
  for(const [a,b] of spans){const parts=Math.ceil((b-a)/17),len=(b-a)/parts;
    for(let i=0;i<parts;i++,n++){const x0=a+i*len,x1=x0+len;
      put(x0,x1,bl=>Props.deck(bl,[[x0,-C.HALF],[x0,C.HALF],[x1,C.HALF],[x1,-C.HALF]],D,{seed:n+21,rock:1.15,neon:[0x36a8ff,0xb050ff,0xff7a1a][n%3]}));}}
  // the climb to the last jump
  { const steps=8,L=[],Rr=[];for(let i=0;i<=steps;i++){const x=RAMP+(LIP-RAMP)*i/steps,y=D+2.4*C.smooth(RAMP,LIP,x);L.push([x,y,-C.HALF]);Rr.push([x,y,C.HALF]);}
    put(RAMP,LIP,b=>{Props.ramp(b,L,Rr);for(const t of [.15,.6])Props.rock(b,RAMP+(LIP-RAMP)*t,0,-.4,D-.9+2.4*C.smooth(0,1,t),1.6,91+t*10,0x3a1d16,.55);}); }
  // glowing arrows on the road before every hazard
  for(let i=1;i<=10;i++){const x=C.X(C.S[i])-(i===5?25:i===10?31:i===9?27:17);
    if(C.GAPS.some(([a,b])=>x>a-2&&x<b+2))continue;
    put(x-2,x+2,b=>{b.style(0xffffff,mat(0,1,1.1,KIND.DECAL));Atlas.sign(b,'arrows',[x,D+.025,0],[1.4,0,0],[0,0,-1.15]);});}

  // ---------- hazards ----------
  const post=(b,x,z,top,r=.18)=>{b.style(0x35303f,METAL(.6,30)).cyl([x,-.4,z],[x,top,z],r*1.5,r,10);
    b.style(0xffb414,mat(.4,30,.1,KIND.SOLID)).cyl([x,top-.1,z],[x,top+.14,z],r*1.5,r*1.5,10);
    b.style(0xff5020,GLOW(2.4)).ball([x,top+.28,z],[.13,.13,.13],8,6);};
  // rollers
  const rb=new Builder();Props.roller(rb,5.0);const rm=R.mesh(rb);
  const rollers=C.ROLLERS.map(x=>{for(const z of [-3.05,3.05])put(x-1,x+1,b=>{post(b,x,z,C.ROLLER_Y+.35,.2);});return add({...rm},x);});
  // swinging balls on their gantries
  const bb=new Builder();Props.ball(bb);const bm=R.mesh(bb);
  const cb=new Builder();for(let i=0;i<9;i++){const y=-i*(C.CHAIN-1)/9;cb.style(0x4a4450,METAL(.8,40)).box(0,y-.3,0,i%2?.34:.1,.62,i%2?.1:.34,.045);}
  const cm=R.mesh(cb);
  const balls=C.BALLS.map((s,i)=>{
    put(s.x-1,s.x+1,b=>{for(const z of [-5.2,5.2])post(b,s.x,z,C.PIVOT+.5,.22);
      b.style(0x4a4254,METAL(.7,36)).box(s.x,C.PIVOT+.25,0,.55,.45,10.4,.1);
      b.style(0xffb30c,mat(.35,30,0,KIND.STRIPES)).box(s.x,C.PIVOT+.25,0,.62,.28,4,.05);
      b.style(0x2c2834,METAL(.8,40)).ball([s.x,C.PIVOT,0],[.4,.34,.4],12,8);});
    return {ball:add({...bm},s.x),chain:add({...cm},s.x),i};});
  // lasers across the road
  put(C.LASER_X-1,C.LASER_X+1,b=>{for(const z of [-3.2,3.2]){post(b,C.LASER_X,z,C.LASER_Y[1]+.45,.16);
    for(const y of C.LASER_Y){b.style(0x4c4656,METAL(.85,40)).cyl([C.LASER_X,y,z],[C.LASER_X,y,z*.9],.21,.21,14);b.style(0xff2a2a,GLOW(2.6)).cyl([C.LASER_X,y,z*.9],[C.LASER_X,y,z*.87],.12,.08,12);}}});
  // the loop
  const loopX=C.LOOP_A, loopY=D+C.LOOP_IN-.04;
  const lm=mesh(b=>Props.loop(b,C.LOOP_IN+.6,.6,1.35,C.LOOP_SIDE*2),loopX);lm.model=M.translate(loopX,loopY,0);
  put(loopX-4,loopX+4,b=>{for(const z of [-3.6,3.6])post(b,loopX,z,D+.9,.2);});
  // explosive barrels
  C.BARRELS.forEach(([x,z],i)=>put(x-1,x+1,b=>Props.barrel(b,x,D,z,.62,1.7,i%2?0xe8a60c:0xc41820,'atom',Math.PI*.7)));

  // ---------- the finish gate ----------
  const FX=C.FINISH_X, SY=D+9.5;
  put(FX-1,FX+1,b=>{for(const z of [-4.6,4.6])post(b,FX,z,SY+1.9,.26);
    b.style(0x180c1e,METAL(.4,30)).box(FX,SY,0,.28,2.95,8.9,.1);
    b.style(0xffffff,mat(0,1,1.18,KIND.DECAL));Atlas.sign(b,'finish',[FX-.16,SY,0],[0,0,3.6],[0,1.42,0]);Atlas.sign(b,'finish',[FX+.16,SY,0],[0,0,-3.6],[0,1.42,0]);});
  const fb=new Builder();Props.flag(fb,'check',[0,0,0],3.4,1.7);const fm=R.mesh(fb);fm.cast=false;
  for(const [z,y] of [[-4.5,SY+3.9],[1.1,SY+3.9]]){const f=add({...fm},FX);f.model=M.mul(M.translate(FX,y,z),M.rotY(-Math.PI/2));
    put(FX-1,FX+1,b=>b.style(0xb0a8bc,METAL(.9,50)).cyl([FX,SY+1.4,z],[FX,y+.3,z],.07,.06,8));}

  // ---------- the canyon along the road: four kinds of cliff, used again and again ----------
  const kinds=[0,1,2,3].map(k=>{const b=new Builder(),rnd=seeded(900+k*31),h=5+rnd()*5,r=4+rnd()*2,colour=k%2?0x5a241c:0x44203a;
    Props.rock(b,0,0,-.6,h*.8,r,k+70,colour,.18,12);
    for(let i=0;i<4;i++){const a=i*1.7+k,d=r*(.5+rnd()*.35);Props.rock(b,Math.cos(a)*d,Math.sin(a)*d*.7,-.6,h*(.5+rnd()*.65),r*(.22+rnd()*.2),k*9+i+80,i%2?colour:0x3c1822,.55,7);}
    const towers=1+k%2;for(let i=0;i<towers;i++)Scenery.tower(b,(i-(towers-1)/2)*r*.8,h*.8-.2,.5,.65+rnd()*.35,k*7+i+3);
    const m=R.mesh(b);m.cast=false;return {m,h,r};});
  const falls=[], rnd=seeded(5150);
  const row=(z,zr,step,s0,s1,turn)=>{for(let x=-50;x<END+110;x+=step*(.75+rnd()*.5)){
    const k=Math.floor(rnd()*4),s=s0+rnd()*(s1-s0),pz=z+(rnd()-.5)*zr,m=add({...kinds[k].m},x);
    m.model=M.chain(M.translate(x,0,pz),M.rotY(turn+(rnd()-.5)*.9),M.scale(s,s,s));
    if(rnd()<.45&&turn===0&&z>-40)falls.push({x:x+(rnd()-.5)*3,top:kinds[k].h*s*.7,z:pz+kinds[k].r*s*1.05,w:.7+rnd()});}};
  row(-27,9,17,.65,1.15,0);row(-52,16,22,1.2,1.9,0);row(-92,24,34,1.8,2.8,0);row(42,10,30,.7,1.2,Math.PI);

  for(const c of chunks.values()){const m=R.mesh(c.b);add(m,c.x0,c.x1);}
  const hb=new Builder();Scenery.helicopter(hb);const hm=R.mesh(hb);hm.cast=false;
  const choppers=[0,1].map(i=>{const m={...hm,x0:-1e9,x1:1e9};items.push(m);return m;});
  const balloonMesh=new Builder();Scenery.balloon(balloonMesh);const am=R.mesh(balloonMesh);am.cast=false;
  [70,260,470].forEach((x,i)=>{const m=add({...am},x);m.model=M.chain(M.translate(x,17+i*2,-48),M.scale(1.5,1.5,1.5));});

  const embers=Array.from({length:150},()=>({x:rnd()*70,z:-26+rnd()*40,y:rnd()*11,s:.3+rnd()*.9,r:.02+rnd()*.05,p:rnd()*7}));
  let carX=0;
  // t = time of the run (it stands still when the car is destroyed), clock = time that never stops
  function update(t,clock,x){
    carX=x;
    for(const it of items) it.hidden=it.x1<x-70||it.x0>x+150;
    rollers.forEach((m,i)=>m.model=M.chain(M.translate(C.ROLLERS[i],C.ROLLER_Y,0),M.rotZ(clock*3.4),M.rotY(Math.PI/2)));
    for(const o of balls){const p=C.ballAt(o.i,t);
      o.ball.model=M.chain(M.translate(p.x,p.y,p.z),M.rotX(-p.a),M.rotY(clock*.9));
      o.chain.model=M.mul(M.translate(p.x,C.PIVOT,0),M.rotX(-p.a));}
    choppers.forEach((m,i)=>{const k=clock*.5+i*2.4,p=[x+(i?-14:19)+Math.sin(k)*5,D+(i?13:9)+Math.sin(k*1.7)*.7,i?-30:-15];
      m.model=M.chain(M.translate(...p),M.rotY(i?.2:.35+Math.sin(k*.6)*.4),M.rotZ(-.12),M.scale(1.15,1.15,1.15));});
  }
  function effects(fx,t,clock){
    const near=x=>x>carX-40&&x<carX+110, flick=(k,s=1)=>1+Math.sin(clock*23*s+k*7)*.09+Math.sin(clock*41*s+k*3)*.06;
    if(near(C.LASER_X))C.LASER_Y.forEach((y,i)=>{const on=flick(i,.7),a=[C.LASER_X,y,-2.8],b=[C.LASER_X,y,2.8];
      fx.ribbon(a,b,.45*on,[2.6*on,.05,.08],1,i);fx.glow(a,.6*on,[1.5,.1,.07]);fx.glow(b,.6*on,[1.5,.1,.07]);});
    // flames out of the gaps; the fire pit throws them highest as the car comes
    // sparks where the wheels come down after a jump
    for(const l of C.LANDINGS){const a=t-l.t;if(a<0||a>.6)continue;
      const p=C.place(l.s).p,f=1-a/.6;
      fx.glow([p[0],C.DECK+.2,p[2]],1.6+a*3,[1.5*f,.7*f,.1*f]);
      for(let i=0;i<26;i++){const side=i%2?1:-1,vx=-2+((i*7)%11)*1.1,vy=2.5+((i*5)%7)*.9,vz=side*(2+((i*3)%5)*1.3);
        const q=u=>[p[0]+vx*u,C.DECK+.15+Math.max(0,vy*u-9*u*u),p[2]+side*.9+vz*u];
        fx.ribbon(q(a),q(Math.max(0,a-.07)),.1,[2.4*f,1.4*f,.3*f],1,i);}}
    C.GAPS.forEach(([a,b],i)=>{if(!near(a))return;
      const surge=i===1?.6+.4*Math.max(0,Math.sin((t-C.waveTime(6))*2.4+1.57)):.8,top=i===1?9.4:7.2;
      for(let k=0;k<9;k++){const x=a+(b-a)*(k+.5)/9,z=((k*7)%5-2)*.9,h=top*surge*(.6+.4*Math.sin(clock*5+k*2.1))*flick(k,.4);
        const tip=[x+Math.sin(clock*3+k)*.4,Math.max(.4,h),z];
        fx.ribbon([x,-.2,z],tip,2.7,[1,1,1],6,i*13+k);
        fx.ribbon([x+.6,-.2,z+.4],V.lerp([x,-.2,z],tip,.6),1.8,[1,1,1],6,i*29+k+3);
        if(k%2===0){fx.glow(V.lerp([x,0,z],tip,.7),1.5,[.55,.16,.01]);
          // dark smoke behind the flames so they stand out against the lava
          const u=(clock*.45+k*.23+i*.4)%1;
          fx.smoke([x+u*1.2,1.5+u*top*.95,z-2.4],1.3+u*2.2,.08,Math.sin(u*Math.PI)*.6,k*.37+i);}}
      fx.glow([(a+b)/2,.6,0],(b-a)*.55,[.75,.22,.01],3);});
    for(const f of falls){if(!near(f.x))continue;fx.ribbon([f.x,f.top,f.z-.6],[f.x+.15,-.2,f.z+.5],f.w,[1.8,.55,.04],3,f.x,f.w*1.5);fx.glow([f.x,.3,f.z+.7],f.w*1.7,[1.0,.32,.02],f.w*.9);}
    for(const e of embers){const y=(e.y+clock*e.s)%11,x=carX-22+((e.x-carX)%70+70)%70,k=(1-y/11)*(.6+.4*Math.sin(clock*7+e.p*3));
      fx.glow([x+Math.sin(clock*.9+e.p)*.45,y+.1,e.z],e.r*2.4,[2.0*k,.75*k,.08*k]);}
    for(const o of balls){const m=o.ball.model;if(near(m[12]))fx.glow([m[12],m[13]-.3,m[14]-.5],1.9,[.6,.17,.02]);}
    if(near(loopX))for(let i=0;i<24;i++){const a=i/24*Math.PI*2,k=Math.pow(Math.max(0,Math.sin(a*3-clock*5)),3);if(k<.05)continue;
      const z=C.LOOP_SIDE*2*(a/(Math.PI*2)-.5)+1.5,p=[loopX+Math.sin(a)*(C.LOOP_IN+.65),loopY-Math.cos(a)*(C.LOOP_IN+.65),z];fx.glow(p,.7*k,[1.2*k,.65*k,.18*k]);}
    if(near(FX)){fx.glow([FX-.4,SY,0],5,[.30,.13,.03],2.4);for(const z of [-4.6,4.6])fx.glow([FX,SY+2.2,z],.7,[1.3,.4,.08]);}
    for(const [x] of C.BARRELS)if(near(x)&&Math.sin(clock*6+x)>.4){const b=C.BARRELS.find(v=>v[0]===x);fx.glow([x,D+2.0,b[1]],.45,[1.8,.2,.05]);}
    for(const m of choppers){const mm=m.model,s=1.15;
      fx.disc(M.point(mm,[0,.95,0]),V.mul(V.norm(M.dir(mm,[1,0,0])),2.35*s),V.mul(V.norm(M.dir(mm,[0,0,1])),2.35*s),[.42,.40,.55],1);
      fx.disc(M.point(mm,[-2.9,.38,.1]),V.mul(V.norm(M.dir(mm,[1,0,0])),.52*s),V.mul(V.norm(M.dir(mm,[0,1,0])),.52*s),[.35,.33,.45],3);
      fx.glow(M.point(mm,[1.4,-.2,0]),.5,[.9,.8,.5]);if(Math.sin(clock*5+m.model[12])>.6)fx.glow(M.point(mm,[-2.9,1.05,0]),.55,[1.6,.1,.1]);}
  }
  return {items,update,effects,finishX:FX,rocketFrom:()=>{const m=choppers[0].model;return M.point(m,[1.2,-.4,0]);}};
}
