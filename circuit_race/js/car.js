// Procedural sports car. Local space: +Z is the rear, -Z is the front, ground at y=0.
// To use your own model later, replace createCar() – keep the returned {parts, wheels} shape.
const CarFactory = (()=>{
  const WHEELS=[[-1.00,.43,1.36],[1.00,.43,1.36],[-.97,.43,-1.42],[.97,.43,-1.42]];
  //        z     halfW  bottom shoulder top
  const BODY=[[-2.30,.70,.24,.40,.43],[-2.18,.94,.22,.50,.54],[-1.85,1.11,.22,.73,.69],[-1.42,1.18,.22,.93,.83],
    [-.85,1.07,.22,.78,.86],[-.20,1.02,.22,.77,.87],[.55,1.08,.22,.84,.91],[1.30,1.20,.24,.97,.99],
    [1.85,1.18,.28,.95,1.01],[2.14,1.11,.34,.87,.98],[2.22,1.04,.39,.82,.93]];
  //        z    halfW  roof
  const CAB=[[-1.12,.88,.83],[-.80,.84,1.04],[-.35,.76,1.30],[.10,.72,1.37],[.55,.71,1.33],[.95,.74,1.18],[1.38,.80,.95]];

  function resample(keys,steps){
    const out=[];
    for(let k=0;k<keys.length-1;k++)for(let s=0;s<steps;s++){
      const a=keys[Math.max(k-1,0)],b=keys[k],c=keys[k+1],d=keys[Math.min(k+2,keys.length-1)];
      out.push(b.map((_,i)=>catmull(a[i],b[i],c[i],d[i],s/steps)));
    }
    out.push(keys[keys.length-1]);return out;
  }
  function smoothRing(pts,steps){
    const out=resample(pts,steps);
    return [...out,...out.slice(1,-1).reverse().map(([x,y])=>[-x,y])];
  }
  function bodyShell(b,paint){
    const trim=hex(0x0c0c11), st=resample(BODY,9);
    const rows=st.map(([z,w,bot,sh,top])=>smoothRing([[0,bot],[w*.70,bot],[w*.93,bot+.03],[w*.99,bot+.17],[w,bot+(sh-bot)*.55],
        [w*.975,sh-.10],[w*.90,sh],[w*.74,sh+(top-sh)*.55+.015],[w*.45,top-.012],[0,top]],3).map(([x,y])=>{
      if(Math.abs(x)>w*.62) for(const zc of [1.36,-1.42]){const dz=z-zc,R=.53;if(Math.abs(dz)<R){const arch=Math.min(.43+Math.sqrt(R*R-dz*dz),sh-.05);if(y<arch+.04)y=Math.max(y,arch+Math.max(0,y-bot)*.06);}}
      return [x,y,z];
    }));
    b.grid(rows,(r,c)=>{
      if(c<8||c>=rows[0].length-8) b.style(trim,mat(.25,30)); else b.style(paint,mat(.5,90,0,KIND.PAINT));
    },true);
    // end caps
    for(const [ri,nz] of [[0,-1],[rows.length-1,1]]){
      const ring=rows[ri], cy=(st[ri][2]+st[ri][4])/2, z=st[ri][0];
      for(let c=0;c<ring.length;c++){
        const p=ring[c],q=ring[(c+1)%ring.length];
        b.style((p[1]+q[1])/2<cy-.05?trim:paint,(p[1]+q[1])/2<cy-.05?mat(.2,30):mat(.5,90,0,KIND.PAINT));
        const a=b.vert([0,cy,z],[0,0,nz]),d=b.vert(p,[0,.15*0,nz]),e=b.vert(q,[0,0,nz]);b.tri(a,d,e);
      }
    }
  }
  function cabin(b,paint){
    const st=resample(CAB,6);
    const rows=st.map(([z,w,top])=>{
      const base=.74,h=top-base;
      return resample([[w,base],[w*.97,base+h*.35],[w*.87,base+h*.74],[w*.74,base+h*.93],[w*.45,top-.008],[0,top]],3)
        .reduce((acc,p)=>(acc.push(p),acc),[]);
    }).map((half,i)=>[...half,...half.slice(0,-1).reverse().map(([x,y])=>[-x,y])].map(([x,y])=>[x,y,st[i][0]]));
    const n=rows[0].length;
    b.grid(rows,(r,c)=>{
      const z=st[r][0], k=Math.min(c,n-2-c); // 0 at the sill, 15 at the centre line
      const roof=k>=9&&z>-.42&&z<.62, pillar=(k>=8&&k<=9)||k<1||(z>.28&&z<.40&&k<9);
      if(roof||pillar) b.style(paint,mat(.5,90,0,KIND.PAINT)); else b.style(0x0a1224,mat(1,140));
    });
  }
  function details(b,paint){
    const black=mat(.3,50), chrome=mat(.9,100);
    // rear wing
    const air=[[-.23,0],[-.17,.045],[0,.062],[.18,.035],[.24,.012],[.18,.004],[0,-.006],[-.17,-.012],[-.23,0]];
    const rows=Array.from({length:13},(_,i)=>{const x=-1.17+i*(2.34/12);return air.map(([z,y])=>[x,1.43+y-.012*x*x,2.00+z]);});
    b.style(0x0b0b10,mat(.55,90)).grid(rows,null,false);
    for(const s of [-1,1]){
      b.style(0x0b0b10,mat(.45,60)).box(s*1.18,1.40,2.01,.05,.21,.50);
      b.beam([s*.66,.92,1.82],[s*.72,1.43,2.03],.045);
      // mirrors
      b.beam([s*.86,.90,-.78],[s*1.08,.98,-.72],.025);
      b.style(paint,mat(.5,90,0,KIND.PAINT)).ellipsoid(s*1.15,1.01,-.72,.16,.09,.11);
      // side skirts and intakes
      b.style(0x08080c,black).box(s*1.015,.25,-.02,.14,.10,1.85);
      b.style(0x08080c,black).box(s*1.075,.58,.66,.04,.17,.42);
      // tail lights: dark housing + two glowing bars
      b.style(0x09090d,mat(.6,80)).box(s*.67,.745,2.215,.68,.22,.04);
      b.style(0xff1420,mat(.1,40,3.0)).box(s*.69,.795,2.245,.54,.038,.025);
      b.box(s*.69,.700,2.245,.50,.032,.025);
      b.box(s*.965,.748,2.243,.045,.12,.025);
      b.style(0xff6a55,mat(.1,40,2.2)).box(s*.52,.748,2.248,.13,.045,.02);
      // headlights
      b.style(0x0a0c14,mat(.8,100)).ellipsoid(s*.50,.375,-2.29,.19,.062,.05);
      b.style(0xdff4ff,mat(.3,60,1.5)).ellipsoid(s*.50,.378,-2.325,.13,.028,.025);
      // exhaust pipes
      for(const dx of [.47,.69]) b.with(M.chain(M.translate(s*dx,.36,2.19),M.rotY(-Math.PI/2)),()=>{
        b.style(0xb9c2cf,chrome).lathe([[.075,0],[.095,0],[.095,.12],[.080,.13],[.062,.12]],16);
        b.style(0x050507,mat()).lathe([[.001,.04],[.066,.04]],16);
      });
    }
    b.style(0x0a0a0f,black).box(0,.40,2.17,1.92,.17,.14);           // diffuser
    for(let i=-3;i<=3;i++) b.box(i*.24,.31,2.20,.035,.17,.16);
    b.box(0,.60,2.215,.74,.34,.025);                                 // plate recess
    b.style(0xff2030,mat(.1,40,1.1)).box(0,.875,2.218,.42,.022,.02); // centre light strip
    b.style(0xd7dde6,chrome).ellipsoid(0,.805,2.225,.075,.04,.02);   // badge
    b.style(0x0a0a0f,black).box(0,.22,-2.24,1.75,.07,.28);           // front splitter
    b.style(0x050507,mat()).box(0,.29,-2.31,.72,.09,.04);           // grille
    b.box(0,.45,1.36,1.62,.40,.85); b.box(0,.45,-1.42,1.55,.40,.80); // inner wheel wells
  }
  function wheel(){
    const b=new Builder(), W=.21;
    b.style(0x0e0e12,mat(.12,14));
    b.lathe([[.29,-W+.03],[.35,-W],[.405,-W+.015],[.43,-W+.07],[.43,-.025],[.418,-.012],[.43,.001],[.43,W-.07],[.405,W-.015],[.35,W],[.29,W-.03]],22);
    for(const s of [-1,1]){ // identical rim on both faces
      b.style(0xd5dce8,mat(.85,90)).lathe([[.285,s*(W-.035)],[.305,s*(W-.005)],[.275,s*(W-.01)],[.262,s*(W-.06)]],22);
      b.style(0x15151c,mat(.2,30)).lathe([[.001,s*(W-.13)],[.27,s*(W-.075)]],22);
      b.style(0xd9301f,mat(.3,40)).box(s*(W-.09),.15,-.10,.03,.12,.16);
      for(let i=0;i<5;i++) b.with(M.rotX(i*Math.PI*2/5),()=>{
        b.style(0xc7cfdd,mat(.8,80));
        b.beam([s*(W-.025),.04,0],[s*(W-.045),.275,-.045],.022);
        b.beam([s*(W-.025),.04,0],[s*(W-.045),.275,.045],.022);
      });
      b.style(0xaab2c0,mat(.9,90)).ellipsoid(s*(W-.03),0,0,.04,.075,.075);
    }
    return b;
  }
  let wheelMesh;
  function createCar(R,{number,color,stripe}){
    const b=new Builder(), paint=hex(color);
    bodyShell(b,paint); cabin(b,paint); details(b,paint);
    const p=new Builder().style([1,1,1],mat(.05,20,.16));
    p.quad([-.31,.455,2.236],[.31,.455,2.236],[.31,.745,2.236],[-.31,.745,2.236],undefined,[0,0,1]);
    wheelMesh=wheelMesh||R.mesh(wheel());
    const car={parts:[{mesh:R.mesh(b),cast:true,stripe:stripe?hex(stripe):null},{mesh:R.mesh(p),tex:R.texture(Textures.plate(number))}],
      wheels:WHEELS.map(pos=>({pos,item:{mesh:wheelMesh,cast:true}})),pos:[0,0,0],yaw:0,pitch:0,roll:0,bob:0,spin:0,number};
    car.items=[...car.parts,...car.wheels.map(w=>w.item)];
    car.update=()=>{
      const base=M.chain(M.translate(...car.pos),M.rotY(car.yaw));
      const body=M.chain(base,M.translate(0,car.bob,0),M.rotX(car.pitch),M.rotZ(car.roll));
      car.parts.forEach(i=>i.model=body);
      car.wheels.forEach(w=>w.item.model=M.chain(base,M.translate(...w.pos),M.rotX(car.spin)));
      if(car.shadow) car.shadow.model=base;
    };
    return car;
  }
  return {createCar};
})();
