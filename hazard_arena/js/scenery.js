// The land around the course: canyon cliffs with towers, falling lava, helicopters and a balloon.
const Scenery=(()=>{
  const METAL=Props.METAL, GLOW=Props.GLOW;
  // a fortress tower with lit windows and a pointed roof
  function tower(b,x,y,z,s,seed){
    const rnd=seeded(seed*71+3);let h=y;
    const levels=2+Math.floor(rnd()*3);let w=s*(1.5+rnd()*.5);
    for(let l=0;l<levels;l++){const t=s*(1.1+rnd()*.9);
      b.style(l%2?0x3c2a44:0x4a3040,mat(.1,12,0,KIND.ROCK)).box(x,h+t/2,z,w,t,w*.8,w*.08);
      b.style(0x7a4a30,METAL(.4,20)).box(x,h+t,z,w*1.22,s*.2,w*1.02,s*.06);
      b.style(rnd()<.7?0xffb046:0x58d8ff,GLOW(1.8));
      for(let i=-1;i<=1;i++)if(rnd()<.75)b.box(x+i*w*.27,h+t*.52,z+w*.41,w*.10,t*.28,.05,.02);
      h+=t+s*.1;w*=.74;}
    // roofs differ: a point, a dome, or a flat top with a light ring
    const roof=Math.floor(rnd()*3);
    if(roof===0) b.style(0x5a2c34,METAL(.35,20)).cyl([x,h,z],[x,h+s*(1.1+rnd()),z],w*.7,.02,8);
    else if(roof===1) b.style(0x7a3c28,METAL(.5,26)).ball([x,h,z],[w*.55,s*.7,w*.5],12,8);
    else {b.style(0x2c2030,METAL(.3,16)).cyl([x,h,z],[x,h+s*.45,z],w*.45,w*.62,8);b.style(0x40c8ff,GLOW(1.8)).cyl([x,h+s*.45,z],[x,h+s*.55,z],w*.64,w*.64,10,false);}
    b.style(0x2c2030,METAL(.3,16)).beam([x,h,z],[x,h+s*2.4,z],s*.04);
    b.style(0xff4030,GLOW(2.4)).box(x,h+s*2.45,z,s*.14,s*.14,s*.14,s*.05);
    for(const side of [-1,1])if(rnd()<.7){const sx=x+side*w*1.35,hh=y+s*(1.4+rnd()*1.4);
      b.style(0x452c3c,mat(.1,12,0,KIND.ROCK)).cyl([sx,y,z],[sx,hh,z],s*.34,s*.26,8);
      b.style(0x6a3038,METAL(.3,20)).cyl([sx,hh,z],[sx,hh+s*.9,z],s*.4,.01,8);
      b.style(0xffb046,GLOW(1.8)).box(sx,hh-s*.35,z+s*.3,s*.12,s*.3,.06,.02);}
  }
  // [x, z, height, radius, towers on top]
  const CLIFFS=[
    [-15.5,-21,5.2,2.4,0],[-25,-34,8.4,5,1],[-19,-45,5.6,4.6,0],[-33,-45,11.5,6.5,2],[-14,-60,4.4,5.5,1],[-40,-62,13,9,2],[-25,-75,8,8,1],[-52,-38,10,8,1],
    [27,-40,10.5,5.5,2],[19.5,-52,8.4,5.5,2],[37,-50,13.5,8,2],[17,-36,5,2.8,1],[31,-66,13,8,2],[24,-27,5.6,3,1],[50,-40,12,9,1],
    [-1,-44,4.6,4,0],[8.5,-50,5.6,3.6,1],[-9,-96,5,9,1],[17,-112,9,10,2],[-46,-100,15,14,2],[52,-92,17,14,2],[5,-150,6,16,0],[-80,-140,18,22,0],[85,-135,20,22,0]];
  function build(b){
    CLIFFS.forEach(([x,z,h,r,n],i)=>{
      const rnd=seeded(i*131+7),colour=i%3?0x5a241c:0x44203a;
      Props.rock(b,x,z,-.6,h*.82,r,i+2,colour,.16,r>7?15:11);
      // crags standing on the top and around the foot
      for(let k=0;k<5;k++){const a=k*1.37+i,d=r*(.45+rnd()*.35),top=h*(.62+rnd()*.55);
        Props.rock(b,x+Math.cos(a)*d,z+Math.sin(a)*d*.7,-.6,top,r*(.22+rnd()*.2),i*9+k+40,k%2?colour:0x3c1822,.55,7);}
      Props.rock(b,x+r*.95,z+r*.55,-.6,h*.38,r*.45,i+60,0x4a1e18,.5,8);
      for(let k=0;k<n;k++) tower(b,x+(k-(n-1)/2)*r*.75,h*.82-.15,z+(k%2?-.6:.5),Math.max(.55,r*.17)*(k?.8:1),i*5+k);
    });
  }
  // lava pouring down some of the cliffs: [x, top, z, width]
  const FALLS=[[-23.5,7.8,-29.4,1.3],[-31,10.4,-39,1.8],[-13.6,4.0,-54.8,1.2],[25.8,9.6,-34.9,1.3],[34.5,12.6,-42.5,2],[8.4,5.0,-46.7,.8],[-15.2,4.6,-18.8,.8],[22.5,5.0,-24.3,.7]];

  function helicopter(b){
    b.style(0xb8202a,mat(1,80,0,KIND.PAINT)).ball([.15,0,0],[1.25,.62,.55],24,14);
    b.style(0x1a2540,mat(1,200,0,KIND.GLASS)).ball([.82,.06,0],[.72,.46,.47],20,12);
    b.style(0xd8d4e0,mat(.8,50,0,KIND.PAINT)).cyl([-.8,.10,0],[-2.85,.34,0],.27,.09,14);
    b.style(0xb8202a,mat(.9,60,0,KIND.PAINT)).box(-2.9,.62,0,.34,.78,.08,.03).box(-2.35,.30,0,.30,.07,.85,.02);
    b.style(0x2a2630,METAL(.8,40)).cyl([0,.5,0],[0,.86,0],.10,.07,10).box(0,.87,0,.34,.07,.2,.02);
    for(const s of [-1,1]){b.beam([-.7,-.85,s*.55],[1.1,-.85,s*.55],.045);b.beam([1.1,-.85,s*.55],[1.32,-.72,s*.55],.04);
      for(const x of [-.3,.65])b.beam([x,-.85,s*.55],[x,-.45,s*.33],.035);}
    b.style(0xfff2c0,GLOW(2.4)).box(1.36,-.2,0,.08,.08,.16,.03);
  }
  function balloon(b){
    const shape=[[.12,-1.25],[.45,-.95],[.95,-.35],[1.18,.3],[1.08,.85],[.72,1.27],[.30,1.45],[.001,1.5]],cols=[0xe0302c,0xffc21a,0x2a58c8];
    b.style(cols[0],mat(.35,20,.06,KIND.SOLID)).turn(shape,24,(r,c)=>b.style(cols[Math.floor(c/2)%3],mat(.35,20,.06,KIND.SOLID)));
    b.style(0x6a3c1c,mat(.1,10,0,KIND.SOLID)).box(0,-2.05,0,.5,.38,.5,.07);
    for(const x of [-.2,.2])for(const z of [-.2,.2])b.style(0x2a1c18,mat(0,1,0,KIND.SOLID)).beam([x,-1.9,z],[x*.4,-1.2,z*.4],.012);
  }
  return {build,tower,helicopter,balloon,CLIFFS,FALLS};
})();
