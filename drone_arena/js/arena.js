// The arena: glossy floor, neon course lines, gates, grandstands, roof ring and spotlights.
const NEON={cyan:[.10,.82,1.0],blue:[.16,.34,1.0],purple:[.62,.16,1.0],pink:[1.0,.10,.58],orange:[1.0,.42,.04],
  red:[1.0,.05,.07],green:[.10,1.0,.28],white:[.78,.90,1.0],gold:[1.0,.72,.10]};
// the oval wall that closes the arena
const OVAL={x:58,z:18,a:115,b:42};

function buildArena(R){
  const items=[],lamps=[],rnd=seeded(77),TAU=Math.PI*2;
  const add=(b,o={})=>{if(!b.i.length)return null;const it={mesh:R.mesh(b),...o};items.push(it);return it;};
  const tex={crowd:R.texture(Textures.crowd()),banner:R.texture(Textures.banner()),finish:R.texture(Textures.finish()),board:R.texture(Textures.board())};
  const neon=(b,col,power=2.4)=>b.style(col,mat(0,8,power,KIND.GLOW));
  const metal=(b,col=0x15132c,reflect=.35)=>b.style(col,mat(reflect,40,0,KIND.SOLID));
  const lamp=(p,col,power,reach)=>lamps.push({p,col:col.map(c=>c*power),reach});

  // ---- floor ----
  { const b=new Builder();b.style(0xffffff,mat(0,8,0,KIND.FLOOR));
    const N=96;
    for(let i=0;i<N;i++){const a=i/N*TAU,c=(i+1)/N*TAU,p=t=>[OVAL.x+(OVAL.a+1)*Math.cos(t),0,OVAL.z+(OVAL.b+1)*Math.sin(t)];
      const q=[[OVAL.x,0,OVAL.z],p(c),p(a),[OVAL.x,0,OVAL.z]].map(v=>b.vert(v,[0,1,0]));b.tri(q[0],q[1],q[2]);}
    add(b,{floor:true}); }

  // ---- light lines along the course ----
  { const b=new Builder();
    const line=(side,width,col,power,dash=0)=>{
      neon(b,col,power);
      const n=Math.ceil(Track.L/1.1);
      for(let i=0;i<n;i++){
        if(dash&&i%dash>=dash/2) continue;
        const s=i/n*Track.L,e=(i+1)/n*Track.L,at=(u,w)=>{const p=Track.at(u,side+w);return [p.x,.014,p.z];};
        b.quad(at(s,-width/2),at(s,width/2),at(e,width/2),at(e,-width/2),undefined,[0,1,0]);
      }
    };
    line(-7.4,.20,NEON.cyan,2.0);line(-6.85,.07,NEON.white,1.4);
    line(7.4,.20,NEON.cyan,2.0);line(6.85,.07,NEON.white,1.4);
    line(-2.9,.08,NEON.blue,1.7);line(2.9,.09,NEON.green,1.3);line(0,.07,NEON.purple,1.5,6);
    // start and finish line, right under the FINISH arch
    for(let k=0;k<16;k++)for(let j=0;j<2;j++){
      neon(b,(k+j)%2?[.05,.04,.10]:NEON.white,(k+j)%2?.2:.75);
      const a=Track.at(70.35+j*.75,-6+k*.75),c=Track.at(71.1+j*.75,-6+k*.75),d=Track.at(71.1+j*.75,-5.25+k*.75),e=Track.at(70.35+j*.75,-5.25+k*.75);
      b.quad([a.x,.016,a.z],[c.x,.016,c.z],[d.x,.016,d.z],[e.x,.016,e.z],undefined,[0,1,0]);
    }
    add(b,{dull:true}); }

  // ---- grandstands ----
  {
    const N=144;
    const at=(i,d,y)=>{const t=i/N*TAU;return [OVAL.x+(OVAL.a+d)*Math.cos(t),y,OVAL.z+(OVAL.b+d)*Math.sin(t)];};
    const arc=[0];for(let i=1;i<=N;i++){const p=at(i,6,0),q=at(i-1,6,0);arc.push(arc[i-1]+Math.hypot(p[0]-q[0],p[2]-q[2]));}
    const inward=i=>{const t=(i+.5)/N*TAU;return V.norm([-Math.cos(t)/OVAL.a,0,-Math.sin(t)/OVAL.b]);};
    // one strip of the profile all the way round; repeat = metres per texture width
    const ring=(b,d0,y0,d1,y1,repeat=10,v=[0,1],skip)=>{
      for(let i=0;i<N;i++){
        if(skip&&skip(i)) continue;
        const u0=arc[i]/repeat,u1=arc[i+1]/repeat,n=inward(i);
        const p=[at(i+1,d0,y0),at(i,d0,y0),at(i,d1,y1),at(i+1,d1,y1)];
        let nn=V.norm(V.cross(V.sub(p[1],p[0]),V.sub(p[3],p[0])));if(V.dot(nn,V.add(n,[0,.6,0]))<0)nn=V.mul(nn,-1);
        b.quad(p[0],p[1],p[2],p[3],[[u1,v[0]],[u0,v[0]],[u0,v[1]],[u1,v[1]]],nn);
      }
    };
    const dark=new Builder(),glow=new Builder(),boards=new Builder(),people=new Builder(),far=new Builder();
    const stair=i=>i%12===0;
    // barrier with moving light boards
    boards.style(0xffffff,mat(0,8,.95,KIND.SCREEN));ring(boards,0,.28,0,2.15,30);
    metal(dark);ring(dark,-.02,0,-.02,.28);ring(dark,0,2.15,.1,2.45);ring(dark,.1,2.45,1.5,2.5);
    neon(glow,NEON.pink,2.2);ring(glow,-.05,.12,-.05,.22);
    neon(glow,NEON.cyan,2.6);ring(glow,.02,2.36,.02,2.5);
    // two tiers of seats full of people
    const tier=(builder,d,y,rows,dd,dy)=>{
      for(let r=0;r<rows;r++){
        const d0=d+r*dd,y0=y+r*dy;
        metal(dark,r%2?0x100d28:0x161236,.08);ring(dark,d0,y0,d0+dd,y0);ring(dark,d0+dd,y0,d0+dd,y0+dy);
        builder.style(0xffffff,mat(0,8,0,KIND.CROWD));
        const row=(r*3)%4;
        ring(builder,d0+.35,y0,d0+.45,y0+1.35,13+ (r%3),[row/4+.003,(row+1)/4-.003],stair);
        neon(glow,NEON.blue,.9);
        for(let i=0;i<N;i+=12){const a=at(i,d0,y0+.05),c=at(i+1,d0,y0+.05),m=V.lerp(a,c,.28),m2=V.lerp(a,c,.72);
          glow.beam(m,m2,.045);}
      }
    };
    tier(people,1.6,2.5,7,1.35,.82);
    // middle band
    metal(dark);ring(dark,11.05,8.24,12.2,8.4);
    boards.style([.55,.55,.7],mat(0,8,.8,KIND.SCREEN));ring(boards,12.2,8.4,12.2,9.9,26);
    neon(glow,NEON.pink,2.6);ring(glow,12.12,9.95,12.12,10.15);
    neon(glow,NEON.cyan,2.0);ring(glow,12.12,8.22,12.12,8.36);
    metal(dark);ring(dark,12.2,9.9,12.9,10.6);
    tier(far,12.9,10.6,8,1.35,1.0);
    // top wall with floodlights
    metal(dark,0x0d0b24,.2);ring(dark,23.7,18.6,23.9,23.2);
    neon(glow,NEON.purple,2.8);ring(glow,23.6,19.1,23.6,19.4);
    neon(glow,NEON.cyan,1.8);ring(glow,23.55,22.9,23.55,23.1);
    for(let i=0;i<N;i+=4){
      neon(glow,NEON.white,3.0);
      for(let k=0;k<3;k++){const p=V.lerp(at(i,23.45,20.6),at(i+1,23.45,20.6),.1+k*.32),q=V.lerp(at(i,23.45,20.6),at(i+1,23.45,20.6),.3+k*.32);
        glow.beam(p,q,.28);}
    }
    // pillars between the blocks of seats
    for(let i=0;i<N;i+=12){
      metal(dark);dark.beam(at(i+.5,12,8.4),at(i+.5,23.4,19),.32);
      neon(glow,i%24?NEON.pink:NEON.cyan,1.6);glow.beam(at(i+.5,11.7,8.9),at(i+.5,23,19.4),.07);
    }
    // roof trusses
    for(let i=0;i<N;i+=2){
      metal(dark,0x14112e,.2);
      dark.beam(at(i,6,25.5),at(i+2,6,25.5),.18);dark.beam(at(i,22,25.2),at(i+2,22,25.2),.18);
      dark.beam(at(i,6,25.5),at(i+2,22,25.2),.09);
      if(i%8===0){neon(glow,NEON.white,2.6);const p=at(i,6,25.1);glow.ellipsoid(p[0],p[1],p[2],.45,.25,.45,8,4);}
    }
    add(dark,{dull:false});add(glow);add(boards,{tex:tex.board});add(people,{tex:tex.crowd});add(far,{tex:tex.crowd});
  }

  // ---- the casino banner on the left stand, and one opposite ----
  { const b=new Builder(),f=new Builder();
    const panel=(x,z,face)=>{
      const w=8.2,y0=4.35,y1=6.9,z1=z+face*.06;
      b.style(0xffffff,mat(0,8,.95,KIND.GLOW));
      const l=x-face*w,r=x+face*w;
      b.quad([l,y0,z1],[r,y0,z1],[r,y1,z1],[l,y1,z1],[[0,0],[1,0],[1,1],[0,1]],[0,0,face]);
      neon(f,NEON.gold,2.0);
      for(const y of [y0-.14,y1+.14]) f.beam([x-w-.2,y,z1],[x+w+.2,y,z1],.07);
      for(const s of [-1,1]) f.beam([x+s*(w+.2),y0-.14,z1],[x+s*(w+.2),y1+.14,z1],.07);
      metal(f);f.box(x,(y0+y1)/2,z-face*.35,w*2+.5,y1-y0+.4,.6);
      for(const s of [-.7,0,.7]) f.beam([x+s*w,2.4,z-face*.2],[x+s*w,y0,z-face*.2],.14);
    };
    panel(49,-23.4,1);panel(60,59.4,-1);
    add(b,{tex:tex.banner});add(f); }

  // ---- gates ----
  const gates=[];
  const gate=(x,z,h,width,height,col,reach=11,power=2.2)=>{
    gates.push({x,z,h,width,height,post:.65});
    const dark=new Builder(),glow=new Builder(),xf=M.chain(M.translate(x,0,z),M.rotY(-h));
    dark.with(xf,()=>{
      metal(dark,0x1a1636,.4);
      for(const s of [-1,1]){dark.box(0,height/2,s*width/2,.7,height,.6);dark.box(0,.22,s*width/2,1.5,.44,1.3);}
      dark.box(0,height,0,.7,.6,width+.6);
    });
    glow.with(xf,()=>{
      for(const face of [-1,1]){
        const fx=face*.39;
        for(const [off,r,p] of [[-.30,.085,3.2],[.30,.055,2.4]]){
          neon(glow,col,p);
          const hw=width/2+off,top=height+off;
          for(const s of [-1,1]) glow.beam([fx,.45,s*hw],[fx,top,s*hw],r);
          glow.beam([fx,top,-hw],[fx,top,hw],r);
        }
        neon(glow,NEON.white,2.6);
        for(const s of [-1,1]){glow.box(fx,height,s*width/2,.06,.34,.34);for(let y=1.2;y<height-.8;y+=1.15)glow.box(fx,y,s*width/2,.05,.12,.22);}
      }
    });
    add(dark,{cast:true});add(glow);
    const side=[-Math.sin(h),Math.cos(h)];
    for(const s of [-1,1]) lamp([x+side[0]*s*width/2,height*.45,z+side[1]*s*width/2],col,power,reach);
  };
  const onTrack=(s,w,hh,col,reach,power)=>{const p=Track.at(s);gate(p.x,p.z,p.h,w,hh,col,reach,power);};
  const finishS=71.1;
  // the straight behind the finish, as in the picture
  onTrack(finishS+19,12.2,6.6,NEON.cyan,12);
  onTrack(finishS+35,12.6,6.8,NEON.blue,12);
  onTrack(finishS+51,12.8,7.0,NEON.purple,12);
  // round the rest of the course
  const T=Track.L;
  [[.47,NEON.orange],[.57,NEON.cyan],[.67,NEON.pink],[.76,NEON.green],[.85,NEON.purple]].forEach(([f,c])=>onTrack(T*f,13.4,6.8,c,12));
  // square gates beside the course
  gate(63,-17,0,6.4,5.2,NEON.orange,10,2.8);
  gate(50,21.5,0,6.4,5.2,NEON.pink,10,2.4);

  // ---- the FINISH arch ----
  { const p=Track.at(finishS),xf=M.chain(M.translate(p.x,0,p.z),M.rotY(-p.h));
    const dark=new Builder(),glow=new Builder(),sign=new Builder(),W=14.2;
    gates.push({x:p.x,z:p.z,h:p.h,width:W,height:7.15,post:1.0});
    dark.with(xf,()=>{
      dark.style(0x8c0a1c,mat(.45,60,.06,KIND.PAINT));
      for(const s of [-1,1]) dark.box(0,4.2,s*W/2,1.0,8.4,.95);
      metal(dark,0x171332,.4);
      for(const s of [-1,1]){dark.box(0,.3,s*W/2,2.0,.6,1.8);dark.box(0,8.65,s*W/2,1.3,.5,1.25);}
      dark.box(0,7.15,0,.75,2.0,W-.9);dark.box(0,8.35,0,.3,.2,W);
    });
    sign.with(xf,()=>{
      sign.style(0xffffff,mat(0,8,.9,KIND.GLOW));
      for(const face of [-1,1]){const x=face*.40,w=(W-1.4)/2;
        sign.quad([x,6.28,face*w],[x,6.28,face*-w],[x,8.02,face*-w],[x,8.02,face*w],[[0,0],[1,0],[1,1],[0,1]],[face,0,0]);}
    });
    // seen from the front (travelling +x) the text must read left to right
    glow.with(xf,()=>{
      for(const face of [-1,1]){const x=face*.52;
        for(const s of [-1,1]){
          neon(glow,NEON.red,3.0);
          for(const e of [-.36,.36]) glow.beam([x,.7,s*W/2+e],[x,8.2,s*W/2+e],.07);
          neon(glow,NEON.gold,2.4);
          for(let y=1.3;y<7.6;y+=.95){glow.beam([x,y,s*W/2-.2],[x,y+.34,s*W/2],.05);glow.beam([x,y+.34,s*W/2],[x,y,s*W/2+.2],.05);}
        }
        neon(glow,NEON.red,3.0);glow.beam([face*.42,6.12,-W/2],[face*.42,6.12,W/2],.07);glow.beam([face*.42,8.18,-W/2],[face*.42,8.18,W/2],.07);
        neon(glow,NEON.white,3.4);for(const s of [-1,1]) glow.ellipsoid(0,9.15,s*W/2,.26,.26,.26,10,6);
      }
    });
    add(dark,{cast:true});add(sign,{tex:tex.finish});add(glow);
    for(const s of [-1,1]){const q=Track.at(finishS,s*W/2);lamp([q.x-1,2.6,q.z],NEON.red,3.2,13);}
    lamp([p.x-3,6,p.z],NEON.white,1.1,12);
  }

  // ---- the great ring under the roof ----
  const HALO=[112,19.2,8.5];
  let lights;
  { const dark=new Builder(),glow=new Builder(),dots=new Builder();
    const torus=(b,R0,y,rr,ry,seg=72,tube=12)=>{
      const rows=[];
      for(let i=0;i<=tube;i++){const a=i/tube*TAU,rad=R0+Math.cos(a)*rr,h=y+Math.sin(a)*ry;
        rows.push(Array.from({length:seg},(_,k)=>{const t=k/seg*TAU;return [HALO[0]+Math.cos(t)*rad,h,HALO[2]+Math.sin(t)*rad];}));}
      b.grid(rows,null,true,false);
    };
    metal(dark,0x232055,.65);torus(dark,14.5,HALO[1],1.7,1.1);torus(dark,9.2,HALO[1]+2.6,.8,.55,56,8);
    neon(glow,NEON.cyan,2.8);torus(glow,15.9,HALO[1]-.25,.17,.17,72,6);torus(glow,8.5,HALO[1]+2.2,.12,.12,56,6);
    neon(glow,NEON.pink,2.6);torus(glow,13.0,HALO[1]-.75,.15,.15,72,6);
    neon(glow,NEON.blue,3.0);torus(glow,16.0,HALO[1]+.55,.09,.09,72,6);
    neon(glow,NEON.white,2.2);torus(glow,10.0,HALO[1]+2.7,.07,.07,56,5);
    for(let k=0;k<8;k++){const t=k/8*TAU+.2,c=Math.cos(t),s=Math.sin(t),p=(r,y)=>[HALO[0]+c*r,y,HALO[2]+s*r];
      metal(dark,0x1c1944,.4);dark.beam(p(14.5,HALO[1]),p(9.2,HALO[1]+2.6),.22);dark.beam(p(14.5,HALO[1]+.8),p(17,26.5),.14);dark.beam(p(9.2,HALO[1]+2.6),p(3.5,27.5),.12);
      neon(glow,NEON.cyan,1.6);glow.beam(p(14.2,HALO[1]-.1),p(9.6,HALO[1]+2.3),.05);}
    // lamps round the rim that turn slowly
    for(let k=0;k<36;k++){const t=k/36*TAU;neon(dots,k%3?NEON.white:NEON.gold,3.2);
      dots.ellipsoid(Math.cos(t)*14.5,0,Math.sin(t)*14.5,.34,.2,.34,8,4);}
    add(dark);add(glow);lights=add(dots,{model:M.translate(HALO[0],HALO[1]-1.15,HALO[2])});
  }

  // ---- shafts of light from the roof ----
  const beams=[];
  { const shaft=(col)=>{const b=new Builder();b.style(col,mat(0,8,1.0,KIND.BEAM));
      const rows=[];for(let r=0;r<=8;r++){const k=r/8,rad=.35+k*3.4;
        rows.push(Array.from({length:18},(_,i)=>{const a=i/18*TAU;return [Math.cos(a)*rad,-k*30,Math.sin(a)*rad];}));}
      b.grid(rows,null,true,false);return R.mesh(b);};
    const meshes=[shaft(NEON.cyan),shaft(NEON.pink),shaft(NEON.white),shaft(NEON.purple)];
    [[24,-24,0],[70,-27,2],[118,-18,1],[155,8,0],[130,52,3],[78,62,2],[30,60,1],[-8,50,3],[-12,-18,1],[96,-25,3]].forEach(([x,z,c],i)=>{
      const it={mesh:meshes[c],add:true,alpha:c===2?.15:.20,model:M.id()};items.push(it);beams.push({it,p:[x,24.5,z],phase:i*1.7});
    });
  }

  // steady light near the stands, so the floor picks up their colour
  [[20,-15,NEON.blue],[48,-18,NEON.purple],[88,-17,NEON.cyan],[8,10,NEON.purple],[34,12,NEON.pink],[30,48,NEON.blue],[95,50,NEON.pink],[150,24,NEON.blue],[-25,20,NEON.cyan]]
    .forEach(([x,z,c])=>lamp([x,3.2,z],c,1.5,17));

  let aim=0,last=0;const mark=[0,0,0];
  // focus: the point every spotlight should turn to, or nothing
  function update(time,focus){
    const dt=Math.max(0,Math.min(.1,time-last));last=time;
    if(focus){mark[0]=focus[0];mark[1]=focus[1];mark[2]=focus[2];}
    aim+=((focus?1:0)-aim)*Math.min(1,dt*2.5);
    for(const b of beams){
      // aim at a point that wanders over the floor
      const tx=b.p[0]+(OVAL.x-b.p[0])*.35+Math.sin(time*.35+b.phase)*13, tz=b.p[2]+(OVAL.z-b.p[2])*.55+Math.cos(time*.27+b.phase*1.4)*9;
      const wander=V.norm([tx-b.p[0],-b.p[1],tz-b.p[2]]),to=V.norm(V.sub(mark,b.p));
      const down=aim>.001?V.norm(V.lerp(wander,to,aim)):wander, y=V.mul(down,-1), x=V.norm(V.cross(y,[0,0,1])), z=V.cross(x,y);
      b.it.model.set([x[0],x[1],x[2],0, y[0],y[1],y[2],0, z[0],z[1],z[2],0, b.p[0],b.p[1],b.p[2],1]);
    }
    lights.model=M.chain(M.translate(HALO[0],HALO[1]-1.15,HALO[2]),M.rotY(time*.22));
  }
  update(0);
  return {items,lamps,gates,update,beams,finishS};
}
