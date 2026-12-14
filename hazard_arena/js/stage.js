// Puts the whole scene together as in the reference picture and keeps it moving.
// View.at(u,v,depth) places a thing where it appears at position u,v of the picture.
function buildStage(R,car){
  const P=View.at, items=[];
  // a point at a chosen height under picture column u
  const col=(u,d,y)=>[P(u,0,d)[0],y,-d];
  const xz=p=>[p[0],p[2]];
  const still=new Builder(), METAL=Props.METAL, GLOW=Props.GLOW;
  const make=(fn,cast=true)=>{const b=new Builder();fn(b);const m=R.mesh(b);m.cast=cast;items.push(m);return m;};

  // ---------- decks ----------
  const plan=(list,y)=>list.map(([u,d])=>xz(col(u,d,y)));
  const left=plan([[268,14],[640,12.4],[792,16.5],[420,18.6]],4.35);
  const right=plan([[1000,15],[1285,11.8],[1448,15.4],[1180,20.6]],4.35);
  const walk=plan([[705,9.6],[1105,9.1],[1015,15.2],[868,16.4]],3.25);
  const upper=plan([[1112,21],[1300,20],[1335,24.2],[1168,25.2]],5.8);
  const pedestal=[[.7,-17.2],[3.7,-16.6],[6.5,-23.4],[2.5,-25.6]];
  Props.deck(still,left,4.35,{seed:3,rock:1.5});
  Props.deck(still,right,4.35,{seed:5,rock:1.4,neon:0xb050ff});
  Props.deck(still,walk,3.25,{seed:7,rock:.9,thick:.7,color:0x4c4760});
  Props.deck(still,upper,5.8,{seed:9,rock:1.5});
  Props.deck(still,pedestal,5.05,{seed:11,rock:1.2,thick:.75});
  // the dark road under the betting buttons
  Props.deck(still,[[-9.5,-5.5],[9.5,-5.5],[10.4,-10.4],[-10.4,-10.4]],2.0,{seed:13,rock:false,neon:0xff7a1a,color:0x45404e});

  // warning sign on the left deck, glowing arrows on the right one
  const onSide=(a,c,t,y,out)=>{const d=V.norm([c[0]-a[0],0,c[1]-a[1]]),n=[-d[2],0,d[0]],p=[a[0]+(c[0]-a[0])*t+n[0]*out,y,a[1]+(c[1]-a[1])*t+n[2]*out];return {p,d,n};};
  { const s=onSide(left[1],left[2],.34,3.88,.06);
    still.style(0xffffff,mat(.3,30,.22,KIND.DECAL));Atlas.sign(still,'skull',s.p,V.mul(s.d,.50),[0,.50,0]); }
  { const s=onSide(right[1],right[2],.58,3.45,.14);
    still.style(0x0c0a14,METAL(.5,30)).beam(V.add(s.p,V.mul(s.d,-1.15)),V.add(s.p,V.mul(s.d,1.15)),.05);
    still.style(0xffffff,mat(0,1,1.1,KIND.DECAL));Atlas.sign(still,'arrows',V.add(s.p,V.mul(s.n,.01)),V.mul(s.d,.66),[0,.52,0]); }

  // small things standing on the decks: a turret, crates, warning lamps
  const turret=P(437,468,15.8);
  still.style(0x4a4452,METAL(.7,36)).cyl([turret[0],4.3,turret[2]],[turret[0],4.55,turret[2]],.46,.36,12);
  still.style(0x6a4a44,METAL(.6,30)).cyl([turret[0],4.5,turret[2]],[turret[0],turret[1]+.35,turret[2]],.24,.2,12);
  still.style(0xffb414,mat(.4,30,0,KIND.SOLID)).cyl([turret[0],turret[1]-.05,turret[2]],[turret[0],turret[1]+.12,turret[2]],.28,.28,12);
  still.style(0x35303c,METAL(.7,36)).ball([turret[0],turret[1]+.45,turret[2]],[.27,.2,.27],12,8);
  still.style(0xff4020,GLOW(2.4)).ball([turret[0],turret[1]+.66,turret[2]],[.09,.09,.09],8,6);
  const beacons=[];
  for(const [pts,y] of [[left,4.35],[right,4.35],[upper,5.8]]) for(const i of [0,3]){const p=[pts[i][0],y+.3,pts[i][1]];
    still.style(0x2c2834,METAL(.6,30)).cyl([p[0],y,p[2]],[p[0],p[1]-.05,p[2]],.12,.09,8);
    still.style(0xffa020,GLOW(2.2)).ball(p,[.09,.11,.09],8,6);beacons.push(p);}

  // ---------- lasers ----------
  const lasers=[
    {a:P(948,404,17),b:P(1118,367,20.6),fa:5.05,fb:5.05},
    {a:P(1052,451,14.2),b:P(1188,463,16.2),fa:4.35,fb:4.35},
    {a:P(1180,366,21.4),b:P(1272,346,23),fa:5.8,fb:5.8},
    {a:P(560,468,38),b:P(742,452,38),fa:0,fb:0,far:true}];
  for(const L of lasers){Props.emitter(still,L.a,L.fa,L.b);Props.emitter(still,L.b,L.fb,L.a);}

  // ---------- spiked roller stands ----------
  const rollerAt=P(1292,497,15.4), rollerTurn=.12;
  for(const s of [-1,1]){const x=rollerAt[0]+Math.cos(rollerTurn)*s*1.86,z=rollerAt[2]-Math.sin(rollerTurn)*s*1.86;
    still.style(0x5a4a3c,METAL(.6,30)).box(x,(4.35+rollerAt[1])/2,z,.26,rollerAt[1]-4.35+.26,.46,.07);
    still.style(0xffb414,mat(.4,30,0,KIND.SOLID)).box(x,4.41,z,.52,.14,.66,.04);}

  // ---------- the loop, standing on its pedestal ----------
  const loopAt=P(1036,291,23);
  const loop=make(b=>Props.loop(b));loop.model=M.mul(M.translate(...loopAt),M.rotY(-.74));
  still.style(0x3a3446,METAL(.6,30)).box(loopAt[0],5.1,loopAt[2],1.9,.42,1.9,.1);

  // ---------- ramp and finish ----------
  const rampL=[[1160,22,5.8],[1196,24.2,6.0],[1225,26.4,6.55],[1247,28.6,7.35],[1258,30.8,8.25]].map(([u,d,y])=>col(u,d,y));
  const rampR=[[1318,21.6,5.8],[1362,23.7,6.0],[1398,25.8,6.55],[1422,27.9,7.35],[1436,30,8.25]].map(([u,d,y])=>col(u,d,y));
  Props.ramp(still,rampL,rampR);
  Props.deck(still,[xz(rampL[4]),xz(rampR[4]),xz(col(1455,35,0)),xz(col(1262,36,0))],8.25,{seed:17,rock:2.2});
  const sign=P(1311,250,28.6);
  for(const s of [-1,1]){const x=sign[0]+s*2.3,z=sign[2]-.15;
    still.style(0x4a4254,METAL(.7,36)).cyl([x,6.9,z],[x,sign[1]+1.1,z],.17,.14,10);
    still.style(0xffb414,mat(.4,30,.1,KIND.SOLID)).box(x,sign[1]+1.12,z,.4,.16,.4,.05);
    still.style(0xff5020,GLOW(2.4)).ball([x,sign[1]+1.33,z],[.12,.12,.12],8,6);}
  still.style(0x180c1e,METAL(.4,30)).box(sign[0],sign[1],sign[2]-.18,4.35,1.72,.3,.1);
  still.style(0xffffff,mat(0,1,1.18,KIND.DECAL));Atlas.sign(still,'finish',sign,[2.1,0,0],[0,.84,0]);
  const flagAt=P(1254,150,29.4);
  still.style(0xb0a8bc,METAL(.9,50)).cyl([flagAt[0]-.1,sign[1],flagAt[2]],[flagAt[0]-.1,flagAt[1]+.35,flagAt[2]],.07,.06,8);
  make(b=>Props.flag(b,'check',flagAt,P(1394,150,29.4)[0]-flagAt[0],1.75),false);

  // ---------- barrels and clutter in the foreground ----------
  const barrel=(u,top,d,r,h,color,decal)=>{const t=P(u,top,d);Props.barrel(still,t[0],t[1]-h,t[2],r,h,color,decal);};
  barrel(42,738,9.5,.55,1.75,0xc41820);
  barrel(114,752,8.9,.56,1.75,0xe8a60c,'atom');
  barrel(28,884,8.1,.5,1.1,0xb0141c);
  barrel(1636,765,9.2,.55,1.65,0x24202a);
  barrel(1692,842,8.6,.5,1.4,0xd89a0c);
  for(const [u,v,d,s,turn] of [[1560,884,9,.55,.5],[1478,925,9.3,.42,-.4],[205,915,9.2,.4,.3]]){const p=P(u,v,d);
    still.with(M.mul(M.translate(...p),M.rotY(turn)),()=>{still.style(0xffb30c,mat(.35,30,0,KIND.STRIPES)).box(0,0,0,s*2,s*.6,s,.06);});}

  Scenery.build(still);
  const solid=R.mesh(still);items.push(solid);

  // ---------- moving things ----------
  const carHome=P(628,286,13.1);
  const ball=make(b=>Props.ball(b)), ballHome=P(901,457,14);
  const roller=make(b=>Props.roller(b));
  const hb=new Builder();Scenery.helicopter(hb);const hm=R.mesh(hb);hm.cast=false;
  const choppers=[{at:P(818,150,36),s:1.35,turn:Math.PI*.93},{at:P(330,332,56),s:1.2,turn:.35},{at:P(590,95,70),s:1.0,turn:2.9},{at:P(1585,95,75),s:1.2,turn:3.5}]
    .map((c,i)=>{const m={...hm};items.push(m);return {...c,m,phase:i*1.7};});
  const balloon=make(Scenery.balloon,false), balloonAt=P(1192,128,52);

  // random but always the same: embers rising from the lava
  const rnd=seeded(4711);
  const embers=Array.from({length:240},()=>({x:(rnd()-.5)*44,z:-8-rnd()*30,y:rnd()*11,s:.25+rnd()*.9,r:.018+rnd()*.05,p:rnd()*7}));
  const FLAMES=[[-10.5,-20,3.8],[-2.6,-23,3.2],[10.3,-17,4.2],[12.6,-24,5],[-15,-29,4],[3.8,-31,2.6],[-6,-36,2.4],[-4.2,-16.8,2.4],[6.6,-14.2,2.1],[18,-21,3],[-19,-24,3.4]];

  const lamps=new Float32Array(LAMPS*4),lampColors=new Float32Array(LAMPS*3);
  const lamp=(i,p,r,c)=>{lamps.set([p[0],p[1],p[2],r],i*4);lampColors.set(c,i*3);};
  let now=0;

  function update(t){
    now=t;
    // the car hangs in mid-jump, swaying gently, wheels still turning
    const bob=Math.sin(t*1.5)*.13, pos=[carHome[0]+Math.sin(t*.55)*.10,carHome[1]+bob,carHome[2]];
    car.pose(pos,.82+Math.sin(t*.45)*.035,.27+Math.cos(t*1.5)*.025,.23+Math.sin(t*.8)*.025,t*13);
    ball.model=M.chain(M.translate(ballHome[0],ballHome[1]+Math.sin(t*1.1+2)*.12,ballHome[2]),M.rotY(t*.55),M.rotX(t*.31));
    roller.model=M.chain(M.translate(...rollerAt),M.rotY(rollerTurn),M.rotX(t*2.3));
    for(const c of choppers){const k=t*.35+c.phase;
      c.pos=[c.at[0]+Math.sin(k)*1.1,c.at[1]+Math.sin(k*2.3)*.35,c.at[2]];
      c.m.model=M.chain(M.translate(...c.pos),M.rotY(c.turn),M.rotZ(-.07+Math.sin(k*1.7)*.04),M.scale(c.s,c.s,c.s));}
    balloon.model=M.mul(M.translate(balloonAt[0]+Math.sin(t*.13)*1.2,balloonAt[1]+Math.sin(t*.4)*.35,balloonAt[2]),M.scale(1.12,1.12,1.12));
    lamp(0,car.world([-3.3,.5,.5]),6.5,[.35,1.2,3.2]);
    lamp(1,V.lerp(lasers[1].a,lasers[1].b,.5),4.5,[2.4,.10,.12]);
    lamp(2,[ballHome[0],ballHome[1]-1.6,ballHome[2]+.7],4.2,[2.6,.75,.08]);
    lamp(3,[sign[0],sign[1]-.6,sign[2]+1.6],7,[2.2,1.15,.35]);
    lamp(4,[right[2][0]+.9,3.6,right[2][1]+1.4],5,[.9,.25,2.4]);
    lamp(5,[loopAt[0]-1.4,loopAt[1],loopAt[2]+2],6,[1.3,.35,1.6]);
  }

  // everything that glows, rebuilt for the current camera
  function effects(fx){
    const t=now,flick=(k,s=1)=>1+Math.sin(t*23*s+k*7)*.09+Math.sin(t*41*s+k*3)*.06;
    car.flames(fx,t);
    lasers.forEach((L,i)=>{const on=flick(i,.7),w=L.far?.32:.30;
      fx.ribbon(L.a,L.b,w*1.35*on,[2.6*on,.05,.08],1,i);
      for(const p of [L.a,L.b]){fx.glow(p,(L.far?.6:.52)*on,[1.5,.10,.07]);fx.glow(p,.16,[1.6,.8,.7]);}});
    FLAMES.forEach(([x,z,h],i)=>{
      for(let k=0;k<3;k++){const o=(k-1)*.55,hh=h*(k===1?1:.62)*flick(i+k,.35);
        fx.ribbon([x+o,-.2,z+k*.1],[x+o*1.5+Math.sin(t*2+i+k)*.25,hh*1.15,z+k*.1],k===1?1.7:1.1,[1.7,.42,.01],2,i*3+k);}
      fx.glow([x,.5,z],2.3,[.55,.15,.01],1.5);});
    for(const [x,top,z,w] of Scenery.FALLS){
      fx.ribbon([x,top,z],[x+.15,-.2,z+.9],w,[1.8,.55,.04],3,x,w*1.5);
      fx.glow([x,.3,z+1.1],w*1.7,[1.0,.32,.02],w*.9);fx.glow([x,top,z+.1],w*.7,[.8,.28,.02]);}
    for(const e of embers){const y=(e.y+t*e.s)%11, x=e.x+Math.sin(t*.9+e.p)*.45+t*0,k=(1-y/11)*(.6+.4*Math.sin(t*7+e.p*3));
      fx.glow([x,y+.1,e.z],e.r*2.6,[2.0*k,.75*k,.08*k]);}
    // heat shimmering around the spiked ball
    fx.glow([ball.model[12],ball.model[13]-.5,ball.model[14]-.9],2.0,[.55,.16,.02],1.5);
    beacons.forEach((p,i)=>{const k=Math.max(0,Math.sin(t*4+i*1.3));fx.glow(p,.22+.32*k,[1.4*k+.2,.55*k+.08,.03]);});
    fx.glow([sign[0],sign[1],sign[2]+.2],3.4,[.34,.15,.03],1.8);
    for(const s of [-1,1])fx.glow([sign[0]+s*2.3,sign[1]+1.33,sign[2]-.1],.5,[1.1,.35,.08]);
    fx.glow([turret[0],turret[1]+.66,turret[2]],.4,[1.0,.25,.06]);
    // loop lights chasing around the ring
    for(let i=0;i<16;i++){const a=i/16*Math.PI*2,k=Math.pow(Math.max(0,Math.sin(a*2-t*3.2)),3);if(k<.05)continue;
      const p=M.point(loop.model,[Math.sin(a)*3.3,-Math.cos(a)*3.3,.86]);fx.glow(p,.55*k,[1.2*k,.65*k,.18*k]);}
    for(const c of choppers){const m=c.m.model;
      fx.disc(M.point(m,[0,.95,0]),V.mul(V.norm(M.dir(m,[1,0,0])),2.35*c.s),V.mul(V.norm(M.dir(m,[0,0,1])),2.35*c.s),[.42,.40,.55],c.phase);
      fx.disc(M.point(m,[-2.9,.38,.1]),V.mul(V.norm(M.dir(m,[1,0,0])),.52*c.s),V.mul(V.norm(M.dir(m,[0,1,0])),.52*c.s),[.35,.33,.45],c.phase+2);
      const blink=Math.sin(t*5+c.phase*4)>.6?1:0;if(blink)fx.glow(M.point(m,[-2.9,1.05,0]),.45*c.s,[1.6,.1,.1]);
      fx.glow(M.point(m,[1.4,-.2,0]),.4*c.s,[.9,.8,.5]);}
  }
  update(0);
  return {items,car,update,effects,lamps,lampColors,focus:[0,4,-18]};
}
