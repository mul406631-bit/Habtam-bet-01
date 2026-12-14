// The four racing drones: a car-like shell, four ducted rotors, neon rims and lights.
const DroneFactory = (()=>{
  const TAU=Math.PI*2;
  const LOOKS=[
    {name:'Red',   paint:0xcc0612, dark:0x66020a, glow:[1.0,.04,.06], head:[.12,.50,1.0]},
    {name:'Blue',  paint:0x0a48d8, dark:0x061e6a, glow:[.04,.32,1.0], head:[.16,.66,1.0]},
    {name:'Green', paint:0x1fb82a, dark:0x0d6418, glow:[.08,1.0,.16], head:[.55,1.0,.75]},
    {name:'Yellow',paint:0xf5b30a, dark:0x9a6000, glow:[1.0,.62,.02], head:[1.0,.45,.12]}
  ];
  const SCALE=.9;
  // rotor centres: front pair and rear pair
  const ROTORS=[[.86,.02,-1.22],[.86,.02,1.22],[-.98,.10,-1.10],[-.98,.10,1.10]];
  // rear thrusters, where the light trails begin
  const TAILS=[[-1.24,-.02,-.27],[-1.24,-.02,.27]];
  const shared=new WeakMap();

  const sq=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),2/p);
  // a shell made of rounded-square sections: [x, half width, bottom, top]
  function loft(b,sections,power,seg,style){
    const rows=sections.map(([x,w,y0,y1])=>Array.from({length:seg},(_,i)=>{const a=i/seg*TAU;
      return [x,(y0+y1)/2+sq(Math.sin(a),power)*(y1-y0)/2,sq(Math.cos(a),power)*w];}));
    b.grid(rows,(r,c)=>style(r,Math.sin((c+.5)/seg*TAU),Math.cos((c+.5)/seg*TAU)),true,false);
  }
  function torus(b,c,radius,rr,ry,seg,tube,style){
    const rows=[];
    for(let i=0;i<=tube;i++){const a=i/tube*TAU,rad=radius+Math.cos(a)*rr,y=c[1]+Math.sin(a)*ry;
      rows.push(Array.from({length:seg},(_,k)=>{const t=k/seg*TAU;return [c[0]+Math.cos(t)*rad,y,c[2]+Math.sin(t)*rad];}));}
    b.grid(rows,style,true,false);
  }

  function build(R,i){
    const L=LOOKS[i],b=new Builder(),lights=new Builder();
    const paint=()=>b.style(L.paint,mat(.55,90,.05,KIND.PAINT));
    const deep=()=>b.style(L.dark,mat(.5,80,.03,KIND.PAINT));
    const black=()=>b.style(0x0e0e18,mat(.4,46,0,KIND.PAINT));
    const carbon=()=>b.style(0x1b1c2a,mat(.25,22,0,KIND.SOLID));
    const glass=()=>b.style(0x0a1330,mat(.9,140,0,KIND.PAINT));
    const chrome=()=>b.style(0x9aa4c0,mat(.7,90,0,KIND.SOLID));
    const light=(col,p)=>lights.style(col,mat(0,8,p,KIND.GLOW));

    // main shell
    loft(b,[[-1.22,.02,-.05,.02],[-1.16,.30,-.18,.15],[-.95,.46,-.28,.24],[-.60,.55,-.34,.29],[-.15,.57,-.37,.27],[.30,.55,-.36,.23],
            [.66,.50,-.34,.15],[.94,.40,-.30,.05],[1.12,.26,-.24,-.04],[1.18,.02,-.16,-.12]],3.4,36,
      (r,s,c)=>{ if(s<-.45) black(); else if(Math.abs(c)<.20&&s>0) deep(); else paint(); });
    // cabin: dark windows with a painted roof
    loft(b,[[-.74,.02,.18,.22],[-.62,.30,.14,.42],[-.40,.39,.12,.57],[-.08,.40,.12,.61],[.20,.36,.12,.53],[.45,.27,.10,.34],[.60,.02,.12,.16]],2.8,32,
      (r,s,c)=>{ if((r===2&&s>.78)||(r===1&&s>.5)) paint(); else if(s<.05) deep(); else glass(); });
    // window pillars and roof trim
    for(const z of [-1,1]){paint();b.beam([-.42,.55,z*.30],[.12,.57,z*.28],.028);b.beam([.12,.57,z*.28],[.46,.32,z*.23],.022);}
    // nose: black intake with a bright light bar
    black();b.ellipsoid(1.02,-.17,0,.22,.14,.33,16,8);
    light(L.head,2.1);lights.ellipsoid(1.19,-.155,0,.06,.052,.20,14,8);
    light(L.head,2.0);lights.beam([1.12,-.27,-.23],[1.12,-.27,.23],.016);
    for(const z of [-1,1]){
      black();b.ellipsoid(.93,-.06,z*.30,.16,.07,.12,10,6);
      light([.92,.96,1.0],1.8);lights.ellipsoid(1.055,-.055,z*.30,.045,.036,.075,10,6);
      // side pods with a strip of light
      black();b.ellipsoid(-.12,-.23,z*.52,.62,.15,.17,16,8);
      paint();b.ellipsoid(-.20,-.12,z*.54,.40,.075,.12,14,6);
      light(L.glow,2.6);lights.beam([-.50,-.26,z*.695],[.30,-.26,z*.695],.018);
      // thrusters
      chrome();b.with(M.translate(-1.16,-.02,z*.27),()=>b.lathe([[.0,.06],[.10,.05],[.13,-.02],[.12,-.10],[.09,-.11]],16));
      light(L.glow,3.8);lights.ellipsoid(-1.265,-.02,z*.27,.025,.082,.082,12,6);
      // tail lamps and fins
      light([1.0,.06,.06],2.4);lights.ellipsoid(-1.10,.15,z*.30,.04,.03,.09,8,5);
      deep();b.quad([-1.18,.16,z*.42],[-.72,.24,z*.46],[-.98,.50,z*.50],[-1.20,.46,z*.50]);
      light(L.glow,1.8);lights.beam([-1.20,.47,z*.50],[-.97,.51,z*.50],.014);
      // landing skids
      carbon();b.beam([-.62,-.30,z*.42],[-.74,-.62,z*.58],.035);b.beam([.50,-.30,z*.42],[.62,-.62,z*.58],.035);
      chrome();b.beam([-.92,-.63,z*.58],[.86,-.63,z*.58],.038);
    }
    // rear wing
    black();b.box(-1.12,.34,0,.22,.035,.72);
    for(const z of [-.22,.22]) b.beam([-1.04,.20,z],[-1.14,.34,z],.024);
    // aerial on the roof
    chrome();b.beam([-.36,.58,0],[-.47,.70,0],.012);light(L.glow,2.4);lights.ellipsoid(-.47,.71,0,.028,.028,.028,8,5);

    for(const [x,y,z] of ROTORS){
      const sx=Math.sign(x),sz=Math.sign(z),root=[sx>0?.42:-.55,-.08,sz*.46],end=[x-sx*.30,y-.08,z-sz*.47];
      // arm: a thick tapered spar with a painted cover
      const rows=[];
      for(let r=0;r<=6;r++){const k=r/6,c=V.lerp(root,end,k),d=V.norm(V.sub(end,root)),side=V.norm(V.cross(d,[0,1,0])),up=V.cross(side,d),w=.19-.08*k,h=.115-.045*k;
        rows.push(Array.from({length:14},(_,j)=>{const a=j/14*TAU;return V.add(c,V.add(V.mul(side,sq(Math.cos(a),3)*w),V.mul(up,sq(Math.sin(a),3)*h)));}));}
      b.grid(rows,(r,c)=>{const s=Math.sin((c+.5)/14*TAU);if(s>.25&&r>0&&r<5)paint();else black();},true,false);
      light(L.glow,2.2);lights.beam(V.add(root,[0,-.07,sz*.02]),V.add(end,[0,-.06,0]),.016);
      // duct: painted upper lip, black body
      torus(b,[x,y,z],.585,.095,.135,48,14,(r,c)=>{const a=(c+.5)/48*TAU, out=Math.cos(a)*sx*.55+Math.sin(a)*sz*.83;
        if(r>=1&&r<=5&&(out>.30||(r>=2&&r<=3&&out<-.75)))paint();else black();});
      // neon rims
      light(L.glow,2.4);torus(lights,[x,y-.005,z],.688,.024,.028,48,6);
      light(L.glow,1.7);torus(lights,[x,y-.125,z],.545,.017,.017,36,5);
      light([.9,.95,1.0],1.5);
      for(let k=0;k<4;k++){const a=k/4*TAU+.785;lights.ellipsoid(x+Math.cos(a)*.60,y+.138,z+Math.sin(a)*.60,.034,.016,.034,8,4);}
      // motor and struts
      carbon();for(let k=0;k<3;k++){const a=k/3*TAU+(sx>0?.5:1.5);b.beam([x,y-.09,z],[x+Math.cos(a)*.52,y-.09,z+Math.sin(a)*.52],.028);}
      black();b.ellipsoid(x,y-.07,z,.15,.13,.15,14,8);
      chrome();b.ellipsoid(x,y+.05,z,.065,.07,.065,12,6);
    }
    return {body:R.mesh(b),lights:R.mesh(lights)};
  }

  function rotorParts(R){
    let s=shared.get(R);if(s) return s;
    const blades=new Builder();blades.style(0x20222e,mat(.4,40,0,KIND.SOLID));
    for(let k=0;k<3;k++) blades.with(M.rotY(k/3*TAU),()=>{
      blades.quad([.05,.012,-.035],[.28,.022,-.085],[.28,-.006,.065],[.05,-.006,.04],undefined,[0,1,0]);
      blades.quad([.28,.022,-.085],[.49,.014,-.035],[.50,-.004,.04],[.28,-.006,.065],undefined,[0,1,0]);
    });
    s={blades:R.mesh(blades)};shared.set(R,s);return s;
  }

  function createDrone(R,i){
    const L=LOOKS[i],mesh=build(R,i),parts=rotorParts(R);
    const tex=R.texture(Textures.number(i+1,'#ffffff','#0b0b14'));
    const discB=new Builder();discB.style(L.glow.map(c=>.35+c*.65),mat(0,8,.5,KIND.DISC));
    discB.quad([-.52,0,.52],[.52,0,.52],[.52,0,-.52],[-.52,0,-.52],undefined,[0,1,0]);
    const disc=R.mesh(discB);
    // racing number on the hood and on both sides
    const n=new Builder();n.style(0xffffff,mat(.1,30,.25,KIND.SOLID));
    n.quad([.88,.158,.17],[.88,.158,-.17],[.56,.246,-.17],[.56,.246,.17],[[0,0],[1,0],[1,1],[0,1]]);
    for(const z of [-1,1]){const x0=z>0?-.62:-.14,x1=z>0?-.14:-.62;
      n.quad([x0,-.10,z*.668],[x1,-.10,z*.668],[x1,.20,z*.60],[x0,.20,z*.60],[[0,0],[1,0],[1,1],[0,1]]);}
    const items={
      body:{mesh:mesh.body,cast:true,model:M.id()},
      lights:{mesh:mesh.lights,model:M.id()},
      number:{mesh:R.mesh(n),tex,model:M.id()},
      blades:ROTORS.map(()=>({mesh:parts.blades,model:M.id()})),
      discs:ROTORS.map(()=>({mesh:disc,model:M.id(),blend:true,alpha:.8}))
    };
    const drone={
      index:i,name:L.name,look:L,pos:[0,2,0],heading:0,pitch:0,roll:0,spin:i*1.3,power:1,
      items:[items.body,items.lights,items.number,...items.blades,...items.discs],
      tails:[[0,0,0],[0,0,0]],matrix:M.id(),
      // place every part of the drone for this moment
      update(dt){
        const m=M.chain(M.translate(...this.pos),M.rotY(-this.heading),M.rotZ(this.pitch),M.rotX(this.roll),M.scale(SCALE,SCALE,SCALE));
        this.matrix=m;items.body.model=items.lights.model=items.number.model=m;
        this.spin+=dt*(21+this.power*9);
        ROTORS.forEach(([x,y,z],k)=>{
          const turn=(k===0||k===3?1:-1)*this.spin+k;
          items.blades[k].model=M.chain(m,M.translate(x,y+.045,z),M.rotY(turn));
          items.discs[k].model=M.chain(m,M.translate(x,y+.075,z));
        });
        TAILS.forEach((p,k)=>this.tails[k]=M.point(m,p));
      },
      point(p){return M.point(this.matrix,p);},
      direction(p){return V.norm(M.dir(this.matrix,p));}
    };
    drone.update(0);
    return drone;
  }
  return {createDrone,LOOKS,ROTORS,SCALE};
})();
