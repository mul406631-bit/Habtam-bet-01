// The red stunt car, shaped in code: a smooth body from cross-sections, glass cabin,
// open wheel arches, wheels that turn, rear wing, lights and two nitro pipes.
// The car's own directions: +x is forward, +y up, +z its right side.
const CarFactory=(()=>{
  const RED=0xe0101c, BLACK=0x121017, DARK=0x1c1a22;
  const PAINT=mat(1,90,0,KIND.PAINT), MATTE=mat(.12,14,0,KIND.SOLID), GLASS=mat(1,200,0,KIND.GLASS), CHROME=mat(.85,60,0,KIND.METAL);
  const WHEEL_X=1.48, WHEEL_Y=.47, ARCH=.56;

  // values at any x, smoothly between the listed cross-sections
  function curve(table,x){
    let i=0;while(i<table.length-2&&x>table[i+1][0])i++;
    const t=Math.max(0,Math.min(1,(x-table[i][0])/(table[i+1][0]-table[i][0])));
    const at=k=>table[Math.max(0,Math.min(table.length-1,k))];
    return table[0].map((_,c)=>c?catmull(at(i-1)[c],at(i)[c],at(i+1)[c],at(i+2)[c],t):x);
  }
  //        x     half-width  bottom  shoulder  deck
  const BODY=[[-2.40,.82,.50,.90,.95],[-2.27,.97,.38,.99,1.02],[-1.90,1.04,.33,1.05,1.04],[-1.48,1.08,.29,1.08,1.04],
    [-.95,1.00,.27,.96,.99],[-.30,.95,.27,.89,.95],[.45,.96,.27,.88,.94],[1.00,1.00,.28,.93,.91],
    [1.48,1.05,.29,1.04,.90],[1.95,.99,.31,.84,.80],[2.25,.89,.33,.68,.68],[2.42,.70,.38,.55,.57]];

  function ring(x){
    const [,w,yb,ys,yt]=curve(BODY,x), lerp=(a,b,t)=>a+(b-a)*t;
    // half of the section, from the middle underneath to the middle on top: [side, height]
    const h=[[0,yb],[.80*w,yb],[.95*w,yb+.07],[.99*w,yb+.20],[1.0*w,lerp(yb+.2,ys,.55)],[.965*w,ys-.14],[.99*w,ys-.105],
      [.935*w,ys-.012],[.84*w,ys+.014],[.62*w,lerp(ys,yt,.7)],[.38*w,yt+.008],[.13*w,yt+.018],[0,yt+.02]];
    for(const wx of [-WHEEL_X,WHEEL_X]){const dx=Math.abs(x-wx);if(dx>=ARCH)continue;
      const arch=Math.min(ys-.02,WHEEL_Y+Math.sqrt(ARCH*ARCH-dx*dx));
      if(arch<=yb+.07) continue;
      h[1]=[.52*w,Math.max(yb,arch-.03)];
      for(let j=2;j<=6;j++) if(h[j][1]<arch+(j-2)*.004) h[j]=[j===2?1.01*w:h[j][0],arch+(j-2)*.004];
    }
    return [...h,...h.slice(1,-1).reverse().map(([z,y])=>[-z,y])].map(([z,y])=>[x,y,z]);
  }

  function body(b){
    const N=120,xs=Array.from({length:N+1},(_,i)=>-2.4+4.82*i/N),rows=xs.map(ring),C=rows[0].length;
    b.grid(rows,(r,c)=>{const m=c<C/2?c:C-1-c,x=xs[r];
      const arch=Math.min(Math.abs(x-WHEEL_X),Math.abs(x+WHEEL_X))<ARCH-.02;
      if(m<(arch?2:3)||(x>2.2&&m<5)||(x<-2.2&&m<4)) b.style(BLACK,MATTE);
      else if(m===10) b.style(BLACK,PAINT);
      else b.style(RED,PAINT);},true,true);
    // closed ends
    for(const [i,dir] of [[0,-1],[N,1]]){const r=rows[i],mid=[xs[i],(r[0][1]+r[C/2][1])/2,0];
      b.style(dir<0?0x7c0a12:BLACK,dir<0?PAINT:MATTE);
      for(let c=0;c<C;c++){const a=r[c],d=r[(c+1)%C],n=[dir,0,0];b.tri(b.vert(mid,n),b.vert(a,n),b.vert(d,n));}}
  }

  //          x    base-half  top-half  base   roof
  const CAB=[[-1.68,.88,.84,1.00,1.02],[-1.28,.86,.70,.98,1.21],[-.80,.85,.61,.93,1.43],[-.30,.84,.60,.89,1.50],[.18,.84,.60,.88,1.47],[.60,.83,.63,.87,1.25],[1.02,.80,.73,.86,.90]];
  function cabin(b){
    const N=60,xs=Array.from({length:N+1},(_,i)=>-1.68+2.7*i/N);
    const rows=xs.map(x=>{const [,wb,wt,yb,yr]=curve(CAB,x),lerp=(a,c,t)=>a+(c-a)*t;
      const h=[[wb,yb],[lerp(wb,wt,.45),lerp(yb,yr,.52)],[wt+.025,lerp(yb,yr,.88)],[wt*.84,yr],[wt*.46,yr+.014],[wt*.14,yr+.02],[0,yr+.022]];
      return [...h,...h.slice(0,-1).reverse().map(([z,y])=>[-z,y])].map(([z,y])=>[x,y,z]);});
    b.grid(rows,(r,c)=>{const m=c<6?c:11-c,x=xs[r];
      if(m<2){ if(x<-1.02) b.style(RED,PAINT); else if(x>-.42&&x<-.30) b.style(BLACK,PAINT); else b.style(0x1b2438,GLASS); }
      else if(m===2) b.style(RED,PAINT);
      else if(x>-.84&&x<.16) b.style(m===4?BLACK:RED,PAINT);
      else if(x<-1.45) b.style(RED,PAINT);
      else b.style(0x1b2438,GLASS);},false,true);
    // slats over the rear window
    b.style(BLACK,MATTE);
    for(const x of [-1.36,-1.18,-1.00]){const [,,wt,,yr]=curve(CAB,x);b.box(x,yr+.04,0,.09,.03,wt*1.55,.01);}
  }

  function details(b){
    // front splitter, side skirts, rear diffuser
    b.style(BLACK,MATTE).box(2.22,.30,0,.55,.06,1.78,.025);
    for(const s of [-1,1]){b.style(BLACK,MATTE).box(0,.31,s*.94,1.86,.12,.12,.04);
      // side intake and its red blade
      b.style(0x0a080d,MATTE).box(-.80,.66,s*.975,.36,.26,.05,.02);
      b.style(RED,PAINT).box(-.80,.66,s*1.005,.40,.035,.025,.008);
      // mirrors
      b.style(BLACK,MATTE).beam([.74,.93,s*.82],[.70,1.03,s*1.03],.025);
      b.style(RED,PAINT).box(.69,1.07,s*1.09,.17,.12,.24,.05);
      // headlights
      b.style(0xcfe8ff,mat(0,1,2.2,KIND.GLOW)).box(2.33,.58,s*.50,.10,.07,.30,.02);
      // tail lights: two slim red bars
      for(const [y,len] of [[.84,.50],[.74,.36]]){b.style(0xff1a14,mat(0,1,2.1,KIND.GLOW)).box(-2.42,y,s*(.80-len/2),.07,.045,len,.012);}
      // nitro pipes
      b.style(0xb9bdd0,CHROME).cyl([-2.30,.47,s*.46],[-2.55,.47,s*.46],.13,.14,18,false);
      b.style(0x6fe6ff,mat(0,1,2.6,KIND.GLOW)).cyl([-2.44,.47,s*.46],[-2.50,.47,s*.46],.10,.10,18);
      // wing supports and end plates
      b.style(BLACK,MATTE).beam([-1.86,1.02,s*.58],[-2.12,1.42,s*.58],.045);
      b.style(BLACK,PAINT).box(-2.15,1.42,s*1.10,.56,.20,.05,.02);
    }
    b.style(0x08070a,MATTE).box(-2.40,.79,0,.04,.25,1.70,.01);
    b.style(0x9aa0b8,CHROME).box(-2.435,.80,0,.025,.07,.26,.01);
    b.style(BLACK,MATTE).box(-2.28,.34,0,.34,.14,1.72,.05);
    for(let i=-2;i<=2;i++) b.box(-2.40,.30,i*.24,.30,.16,.035,.008);
    // the rear wing: a thin curved blade
    b.style(BLACK,PAINT);
    const shape=[[.27,0],[.16,.045],[-.06,.062],[-.27,.05],[-.28,.015],[-.08,-.012],[.14,-.016]];
    b.grid([-1.10,-.55,0,.55,1.10].map(z=>shape.map(([x,y])=>[-2.15+x,1.45+y-x*.10,z])),null,true,false);
    b.style(RED,PAINT).box(-2.40,1.50,0,.05,.025,2.18,.008);
    // bonnet scoop
    b.style(BLACK,MATTE).ball([1.18,.915,0],[.46,.085,.30],18,8);
  }

  function wheel(b){
    b.with(M.rotX(Math.PI/2),()=>{
      b.style(0x121115,mat(.14,18,0,KIND.SOLID)).turn([[.30,-.17],[.39,-.19],[.445,-.165],[.47,-.10],[.47,.10],[.445,.165],[.39,.19],[.30,.17]],40);
      b.style(0x34323c,mat(.8,50,0,KIND.METAL)).turn([[.30,.17],[.315,.19],[.29,.205],[.265,.185],[.262,.06]],32);
      b.style(0x34323c,mat(.8,50,0,KIND.METAL)).turn([[.262,-.17],[.30,-.17]],32);
      b.style(0x16141a,MATTE).turn([[.001,.05],[.264,.065]],32);
    });
    // red ring on the rim
    for(let i=0;i<40;i++){const a=i/40*Math.PI*2,c=(i+1)/40*Math.PI*2;
      b.style(0xd0121c,mat(.7,50,.12,KIND.PAINT)).beam([Math.cos(a)*.300,Math.sin(a)*.300,.205],[Math.cos(c)*.300,Math.sin(c)*.300,.205],.012);}
    b.style(0x7a7c8c,mat(.8,40,0,KIND.METAL)).cyl([0,0,.07],[0,0,.10],.19,.19,24);
    // five double spokes
    b.style(0x2a2832,mat(.95,60,0,KIND.METAL));
    for(let i=0;i<5;i++)for(const d of [-.14,.14]){const a=i/5*Math.PI*2+d,c=i/5*Math.PI*2+d*.45;
      b.beam([Math.cos(c)*.05,Math.sin(c)*.05,.185],[Math.cos(a)*.285,Math.sin(a)*.285,.165],.024);}
    b.cyl([0,0,.12],[0,0,.215],.085,.07,18);
    b.style(0xd8dae8,CHROME).cyl([0,0,.20],[0,0,.232],.035,.025,12);
  }

  function create(R){
    const b=new Builder();body(b);cabin(b);details(b);
    const shell=R.mesh(b);
    const w=new Builder();wheel(w);const wm=R.mesh(w);
    const spots=[[WHEEL_X,.90],[WHEEL_X,-.90],[-WHEEL_X,.92],[-WHEEL_X,-.92]];
    const wheels=spots.map(()=>({...wm}));
    // the brake calipers stay still while the wheels turn
    const cal=new Builder();for(const [x,z] of spots){const s=Math.sign(z);cal.style(0xff2a1a,mat(.6,40,.2,KIND.PAINT)).box(x-.13,WHEEL_Y+.09,z+s*.125,.11,.17,.04,.02);}
    const calipers=R.mesh(cal);
    const car={items:[shell,calipers,...wheels],model:M.id(),
      // position of the wheel centres' middle, turn, nose up/down, lean, wheel angle
      pose(pos,yaw,pitch,roll,spin){
        const m=car.model=M.chain(M.translate(...pos),M.rotY(yaw),M.rotZ(pitch),M.rotX(roll),M.translate(0,-.75,0));
        shell.model=calipers.model=m;
        spots.forEach(([x,z],i)=>{wheels[i].model=M.chain(m,M.translate(x,WHEEL_Y,z),M.rotY(z<0?Math.PI:0),M.rotZ(z<0?spin:-spin));});
      },
      // a point given in the car's own directions, as it is in the world
      world:p=>M.point(car.model,p),
      // nitro flames, lamps and speed streaks; power 0..1, streak = length of the streaks
      flames(fx,t,power=1,streak=1){
        const flick=(k,s=1)=>1+Math.sin(t*23*s+k*7)*.09+Math.sin(t*41*s+k*3)*.06, w=car.world;
        for(const s of [-1,1]){
          if(power>.02){
            const a=w([-2.50,.47,s*.46]),e=w([-2.5-3.5*power*flick(s),.47,s*.54]);
            fx.ribbon(a,e,.78*(.4+.6*power),[.12,.55,2.1],2,s+2);
            fx.ribbon(a,V.lerp(a,e,.46),.30,[.40,.85,1.5],2,s+5);
            fx.glow(w([-2.58,.47,s*.46]),.36*flick(s,1.3)*(.5+.5*power),[.10,.45,1.3]);
          }
          if(streak>.05){
            fx.ribbon(w([-2.2,.35,s*1.0]),w([-2.2-6.4*streak,.30,s*1.15]),.07,[.30*streak,.55*streak,.95*streak],1,s+8);
            fx.ribbon(w([.2,.18,s*.7]),w([.2-5.6*streak,-.55,s*.9]),.045,[.55*streak,.35*streak,.75*streak],1,s+11);
          }
          fx.glow(w([-2.47,.80,s*.55]),.30,[.8,.05,.03]);
          fx.glow(w([2.38,.58,s*.50]),.26,[.35,.55,.9]);
        }
      }};
    return car;
  }
  return {create};
})();
