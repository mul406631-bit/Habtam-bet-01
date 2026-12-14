// Builds the circuit, grandstands, gantry, screens, skyline, trees, flags and helicopter.
const CAR_SPECS=[
  {number:1,name:'Red Car',   color:0xe30b17,stripe:null,    x:-4.55,z:-2.2},
  {number:2,name:'Blue Car',  color:0x0b45e8,stripe:0xf2f5ff,x:-1.50,z:-2.2},
  {number:3,name:'Yellow Car',color:0xffb200,stripe:null,    x: 1.45,z:-2.35},
  {number:4,name:'Green Car', color:0x0fae22,stripe:0xeafff0,x: 4.65,z:-2.9}
];

// closed circuit centre line, sampled evenly – used by the road now and by the race in stage 2
const Track=(()=>{
  const P=[[0,60],[0,30],[0,0],[0,-80],[0,-170],[0,-250],[16,-315],[70,-345],[140,-320],[165,-240],[125,-165],[135,-80],[170,0],[160,80],[105,125],[45,130],[8,100]];
  const dense=[];
  for(let i=0;i<P.length;i++){const a=P[(i-1+P.length)%P.length],b=P[i],c=P[(i+1)%P.length],d=P[(i+2)%P.length];
    for(let s=0;s<40;s++)dense.push([catmull(a[0],b[0],c[0],d[0],s/40),catmull(a[1],b[1],c[1],d[1],s/40)]);}
  const len=[0];for(let i=1;i<=dense.length;i++){const a=dense[i-1],b=dense[i%dense.length];len.push(len[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]));}
  const total=len[len.length-1];
  function at(s){
    s=((s%total)+total)%total;
    let lo=0,hi=dense.length;while(hi-lo>1){const m=(lo+hi)>>1;if(len[m]<=s)lo=m;else hi=m;}
    const a=dense[lo],b=dense[(lo+1)%dense.length],t=(s-len[lo])/(len[lo+1]-len[lo]||1);
    const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,f=[dx/l,dz/l];
    return {x:a[0]+dx*t,z:a[1]+dz*t,f,r:[-f[1],f[0]]};
  }
  const count=Math.round(total/2);
  const samples=Array.from({length:count+1},(_,i)=>at(i*total/count));
  const distance=(x,z)=>samples.reduce((m,p)=>Math.min(m,Math.hypot(p.x-x,p.z-z)),1e9);
  return {at,total,samples,count,distance};
})();

function buildWorld(R){
  const items=[], rnd=seeded(42);
  const tex={asphalt:R.texture(Textures.asphalt()),crowd:R.texture(Textures.crowd()),boards:R.texture(Textures.boards()),
    banner:R.texture(Textures.banner()),checker:R.texture(Textures.checker()),show:R.texture(Textures.show()),
    windows:R.texture(Textures.windows()),blob:R.texture(Textures.blob())};
  const add=(b,o={})=>{const it={mesh:R.mesh(b),...o};items.push(it);return it;};
  // static scenery is cut into 70 m tiles so that off-screen parts are not drawn
  const addTiles=(b,o={})=>{
    const tiles=new Map(),v=b.v;
    for(let t=0;t<b.i.length;t+=3){
      const ids=[b.i[t],b.i[t+1],b.i[t+2]];
      const x=(v[ids[0]*15]+v[ids[1]*15]+v[ids[2]*15])/3,z=(v[ids[0]*15+2]+v[ids[1]*15+2]+v[ids[2]*15+2])/3;
      const key=Math.floor((x+35)/70)+','+Math.floor(z/70);
      let tile=tiles.get(key);if(!tile)tiles.set(key,tile={v:[],i:[],map:new Map()});
      for(const id of ids){let n=tile.map.get(id);if(n===undefined){n=tile.v.length/15;tile.map.set(id,n);for(let k=0;k<15;k++)tile.v.push(v[id*15+k]);}tile.i.push(n);}
    }
    for(const tile of tiles.values()) add(tile,o);
  };

  // ---------- road ----------
  const road=new Builder(), paintLines=new Builder(), verge=new Builder(), walls=new Builder();
  const edge=(p,off,y=0)=>[p.x+p.r[0]*off,y,p.z+p.r[1]*off];
  const strip=(b,p,q,o1,o2,y,uv)=>b.quad(edge(p,o1,y),edge(p,o2,y),edge(q,o2,y),edge(q,o1,y),uv,[0,1,0]);
  const wetRoad=mat(.05,30,0,KIND.ROAD);
  for(let i=0;i<Track.count;i++){
    const p=Track.samples[i],q=Track.samples[i+1],v0=i*2/8,v1=(i+1)*2/8;
    road.style(0x4a4752,wetRoad);
    strip(road,p,q,-8.5,8.5,0,[[0,v0],[2.2,v0],[2.2,v1],[0,v1]]);
    for(const s of [-1,1]){
      road.style(i%2?0xf1eef0:0xd5121f,mat(.05,30,0,KIND.ROAD));
      strip(road,p,q,s*8.5,s*9.75,.012,[[0,0],[.1,0],[.1,.1],[0,.1]]);
      road.style(0xe8e8ee,wetRoad);strip(road,p,q,s*7.95,s*8.2,.008,[[0,v0],[.1,v0],[.1,v1],[0,v1]]);
      verge.style(i%8<4?0x2f9a2f:0x277f28,mat());
      strip(verge,p,q,s*9.75,s*12.2,-.01);
      // barrier with advertising
      const panel=(Math.floor(i/4)+(s>0?2:0))%4, k=i%4, ua=panel/4+(s<0?k:4-k)/16, uc=panel/4+(s<0?k+1:3-k)/16;
      const a=edge(p,s*10.35),c=edge(q,s*10.35);
      walls.style(0xffffff,mat(.12,40,.06));
      const A=s<0?a:c,C=s<0?c:a,U0=s<0?ua:uc,U1=s<0?uc:ua;
      walls.quad([A[0],0,A[2]],[C[0],0,C[2]],[C[0],.92,C[2]],[A[0],.92,A[2]],[[U0,0],[U1,0],[U1,1],[U0,1]]);
    }
    road.style(0xdedee8,wetRoad);
    if(i%5<2) for(const o of [-3.05,0,3.05]) strip(road,p,q,o-.07,o+.07,.008,[[0,v0],[.1,v0],[.1,v1],[0,v1]]);
  }
  // start line and grid boxes
  road.style(0xf4f4f8,wetRoad);
  CAR_SPECS.forEach(c=>{
    const z=c.z;
    road.box(c.x,.004,z-2.75,2.5,.008,.16);
    for(const s of [-1,1]) road.box(c.x+s*1.30,.004,z-.9,.11,.008,3.9);
  });
  for(let i=0;i<34;i++)for(let j=0;j<3;j++){road.style((i+j)%2?0xf2f2f6:0x17171d,wetRoad);road.box(-8.25+i*.5,.006,-9-j*.5,.5,.01,.5);}
  addTiles(road,{tex:tex.asphalt,road:true});
  addTiles(verge,{road:true});
  addTiles(walls,{tex:tex.boards,cast:true});
  const ground=new Builder().style(0x3d8a3c,mat());
  ground.quad([-900,-.08,500],[900,-.08,500],[900,-.08,-1100],[-900,-.08,-1100],undefined,[0,1,0]);
  add(ground,{road:true});

  // ---------- grandstands along the main straight ----------
  const stands=new Builder(), people=new Builder(), banners=new Builder();
  for(const s of [-1,1]){
    for(let z=44;z>-176;z-=22){
      const z0=z,z1=z-21.4,x0=s*12.2,x1=s*23.5,y0=1.05,y1=8.2;
      const A=s<0?z0:z1,B=s<0?z1:z0;
      people.style(0xffffff,mat(0,8,0,KIND.CROWD));
      const u=rnd();
      people.quad([x0,y0,A],[x0,y0,B],[x1,y1,B],[x1,y1,A],[[u,0],[u+.72,0],[u+.72,.75],[u,.75]]);
      for(const k of [.34,.67]){stands.style(0x8f86c8,mat(.2,30));const xr=x0+(x1-x0)*k-s*.12,yr=y0+(y1-y0)*k+.1;stands.box(xr,yr,(z0+z1)/2,.18,.22,21.4);}
      stands.style(0x4b3b86,mat(.1,20));
      stands.box(x0,.52,(z0+z1)/2,.3,1.06,21.4);
      stands.style(0x2c2362,mat()).box(s*24.0,4.4,(z0+z1)/2,.6,8.8,21.4);
      for(const zz of [z0,z1]){stands.style(0xd9dbe8,mat(.3,40)).beam([x0,1.1,zz],[x1,8.4,zz],.16);}
      banners.style(0xffffff,mat(.1,30,.12));
      banners.quad([s*23.4,8.25,A],[s*23.4,8.25,B],[s*23.4,9.55,B],[s*23.4,9.55,A]);
      if(s>0&&z<=22&&z>-40){
        stands.style(0x3a2f7e,mat(.35,40));
        stands.quad([s*15.5,12.4,z0],[s*26,13.7,z0],[s*26,13.7,z1],[s*15.5,12.4,z1]);
        stands.style(0xf5b629,mat(.4,40,.25)).box(s*15.5,12.35,(z0+z1)/2,.35,.38,21.4);
        stands.style(0xcfd2e0,mat(.3,40)).beam([s*24.4,0,z0-.3],[s*24.4,13.5,z0-.3],.18);
        stands.beam([s*24.4,10.6,z0-.3],[s*17,12.4,z0-.3],.1);
      }
    }
  }
  addTiles(stands,{cast:true});addTiles(people,{tex:tex.crowd});addTiles(banners,{tex:tex.banner});

  // ---------- waving flags ----------
  const flags=new Builder(), poles=new Builder().style(0xe6e8f0,mat(.4,40));
  const flagCols=[[0x0b8f3a,0xffd21f,0xdd1c22],[0xdd1c22,0xffffff,0xdd1c22],[0x1c4fe0,0xffffff,0x1c4fe0],[0x0b8f3a,0xffd21f,0xdd1c22]];
  for(let i=0;i<46;i++){
    const s=i%2?1:-1,t=rnd(),x=s*(13+t*9),y=1.2+t*6.4+1.5,z=18-Math.floor(i/2)*7.5-rnd()*4,cols=flagCols[i%4];
    poles.beam([x,y-2,z],[x,y+1.05,z],.03);
    for(let band=0;band<3;band++){
      flags.style(cols[band],mat(.05,20,.12,KIND.FLAG));
      const rows=[0,1].map(r=>Array.from({length:7},(_,k)=>[x+k/6*1.5*(-s),y+1.0-(band+r)*.28,z]));
      flags.grid(rows,null,false);
    }
  }
  addTiles(flags);addTiles(poles);

  // ---------- start gantry ----------
  const g=new Builder(), GZ=-19.5;
  const truss=(a,b,h,d,n)=>{
    const lerp=(t,dy,dz)=>{const p=V.lerp(a,b,t);return [p[0],p[1]+dy,p[2]+dz];};
    g.style(0xb9bfd6,mat(.65,70));
    for(const dy of [0,h])for(const dz of [0,d]) g.beam(lerp(0,dy,dz),lerp(1,dy,dz),.085);
    for(let i=0;i<=n;i++){const t=i/n;
      for(const dz of [0,d]){g.beam(lerp(t,0,dz),lerp(t,h,dz),.045);if(i<n)g.beam(lerp(t,i%2?h:0,dz),lerp((i+1)/n,i%2?0:h,dz),.045);}
      g.beam(lerp(t,h,0),lerp(t,h,d),.035);}
  };
  truss([-9.2,4.75,GZ],[9.2,4.75,GZ],1.05,-.8,18);
  for(const s of [-1,1]){
    g.style(0x9aa1bd,mat(.6,60));
    for(const dx of [-.5,.5])for(const dz of [0,-.8]) g.beam([s*8.9+dx,0,GZ+dz],[s*8.9+dx,6.25,GZ+dz],.1);
    for(let i=0;i<6;i++){const y=i*1.04;g.beam([s*8.9-.5,y,GZ],[s*8.9+.5,y+1.04,GZ],.05);g.beam([s*8.9+.5,y,GZ],[s*8.9-.5,y+1.04,GZ],.05);}
    g.style(0x241c5c,mat(.4,40)).box(s*8.9,.35,GZ-.4,1.5,.7,1.4);
    g.style(0xf5b629,mat(.4,40,.3)).box(s*8.9,5.3,GZ+.14,1.0,.8,.1);
  }
  for(let i=0;i<34;i++){g.style(i%2?0x2f7dff:0xffb020,mat(.2,30,1.2)).box(-8.9+i*.54,5.9,GZ+.08,.3,.09,.08);}
  g.style(0x15121f,mat(.45,50)).box(0,4.12,GZ+.25,6.6,1.32,.5);
  for(const x of [-2.4,2.4]) g.style(0x6b6f84,mat(.5,50)).beam([x,4.7,GZ],[x,5.0,GZ],.09);
  add(g,{cast:true});
  const lamps=[];
  for(let i=0;i<5;i++){
    const x=-2.56+i*1.28, rim=new Builder(), lens=new Builder();
    rim.with(M.chain(M.translate(x,4.12,GZ+.5),M.rotY(-Math.PI/2)),()=>rim.style(0x2a2634,mat(.7,60)).lathe([[.46,0],[.57,.03],[.55,.14],[.47,.14]],26));
    lens.with(M.chain(M.translate(x,4.12,GZ+.52),M.rotY(-Math.PI/2)),()=>{
      lens.style(0xff1010,mat(.2,60,1.25)).lathe([[.46,0],[.34,.07],[.20,.10]],26);
      lens.style(0xff3a22,mat(.2,60,3.0)).lathe([[.20,.10],[.09,.115]],26);
      lens.style(0xffc8a0,mat(.2,60,2.6)).lathe([[.09,.115],[.001,.12]],26);
    });
    add(rim);lamps.push(add(lens));
  }

  // ---------- big screens ----------
  const screen=(x,y,z,w,h,yaw,t)=>{
    const f=new Builder(),s=new Builder(),xf=M.chain(M.translate(x,y,z),M.rotY(yaw));
    f.with(xf,()=>{f.style(0x151226,mat(.5,50)).box(0,0,-.2,w+.4,h+.4,.35);f.beam([-w*.3,-h/2,-.3],[-w*.3,-y-h*0,-.3],.14);f.beam([w*.3,-h/2,-.3],[w*.3,-y,-.3],.14);});
    s.with(xf,()=>{s.style(0xffffff,mat(0,8,.45,KIND.SOLID));s.quad([-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0]);});
    add(f,{cast:true});add(s,{tex:t});
  };
  screen(12.7,3.9,-23,4.9,3.0,-.42,tex.checker);
  screen(11.4,3.3,-52,4.8,3.0,-.40,tex.show);
  screen(-11.6,3.4,-74,4.6,2.8,.42,tex.checker);

  // ---------- floodlight towers ----------
  const flood=new Builder();
  const tower=(x,z,h)=>{
    flood.style(0xaab0c8,mat(.5,50)).beam([x,0,z],[x,h,z],.22);
    const yaw=Math.atan2(-x*.5,Math.max(10-z,10));
    flood.with(M.chain(M.translate(x,h+.9,z),M.rotY(yaw),M.rotX(.18)),()=>{
      flood.style(0x2a2748,mat(.4,40)).box(0,0,0,4.6,2.3,.35);
      flood.style(0xeaf6ff,mat(0,8,3.4));
      for(let i=0;i<6;i++)for(let j=0;j<3;j++) flood.box(-1.85+i*.74,-.68+j*.68,.22,.46,.42,.1);
    });
  };
  tower(-13.5,-75,13.5);tower(21,-62,13);tower(-27,-35,17);tower(26,-110,18);tower(-27,-140,17);
  addTiles(flood,{glow:1});

  // ---------- trees ----------
  const trees=new Builder();
  const tree=(x,z,s)=>{
    trees.style(0x6b4226,mat()).beam([x,0,z],[x,1.8*s,z],.18*s);
    const greens=[0x2f8f2c,0x46a634,0x1f7330,0x5fb53a];
    for(let k=0;k<3;k++){trees.style(greens[(rnd()*4)|0],mat(.03,10));
      trees.ellipsoid(x+(rnd()-.5)*1.6*s,(2.2+k*.75)*s,z+(rnd()-.5)*1.6*s,(1.5-k*.28)*s,(1.2-k*.15)*s,(1.5-k*.28)*s,8,4,.35,rnd);}
  };
  for(let z=-182;z>-250;z-=5){tree(-14-rnd()*5,z+rnd()*3,1+rnd()*.5);tree(14+rnd()*5,z+rnd()*3,1+rnd()*.5);}
  for(let z=40;z>-180;z-=6){tree(-29-rnd()*6,z,1.7+rnd());tree(29+rnd()*6,z,1.7+rnd());}
  for(let i=0,n=0;i<2200&&n<330;i++){
    const x=-190+rnd()*420,z=170-rnd()*580;
    if(Track.distance(x,z)<16||Math.abs(x)<38&&z>-190||Math.hypot(x-42,z+240)<12) continue;
    tree(x,z,1+rnd()*.9);n++;
  }
  addTiles(trees);

  // ---------- city skyline, hills and landmark tower ----------
  const city=new Builder();
  const tint=[0xf2d9c2,0xc9d8f5,0xe8c6e0,0xffffff,0xb7c9ea,0xf6e6b8];
  const block=(x,z,w,h,d)=>{
    city.style(tint[(rnd()*tint.length)|0],mat(.25,40,.04));
    const u=w/9,v=h/18,uv=[[0,0],[u,0],[u,v],[0,v]];
    city.quad([x-w/2,0,z+d/2],[x+w/2,0,z+d/2],[x+w/2,h,z+d/2],[x-w/2,h,z+d/2],uv);
    for(const s of [-1,1]) city.quad([x+s*w/2,0,z-d/2],[x+s*w/2,0,z+d/2],[x+s*w/2,h,z+d/2],[x+s*w/2,h,z-d/2],uv);
    city.quad([x-w/2,h,z+d/2],[x+w/2,h,z+d/2],[x+w/2,h,z-d/2],[x-w/2,h,z-d/2],[[0,0],[0,0],[0,0],[0,0]]);
  };
  for(let i=0;i<150;i++){
    const x=-340+rnd()*680,z=-400-rnd()*200,c=Math.max(0,1-Math.abs(x)/260),h=7+rnd()*20+c*rnd()*26;
    if(Track.distance(x,z)>22) block(x,z,7+rnd()*11,h,7+rnd()*9);
  }
  // landmark spire
  block(44,-240,9,22,9);block(44,-240,6,31,6);
  city.style(0xf0c27a,mat(.4,50,.12)).box(44,32.5,-240,4,3,4);
  for(let k=0;k<6;k++){const w=3.4-k*.55;city.box(44,34.8+k*1.5,-240,w,1.5,w);}
  city.beam([44,42,-240],[44,49,-240],.18);
  addTiles(city,{tex:tex.windows});
  const hills=new Builder().style(0x3f7f78,mat());
  for(let i=0;i<26;i++){const x=-820+i*66+rnd()*30;hills.ellipsoid(x,-8,-780-rnd()*90,90+rnd()*60,34+rnd()*34,60,16,8,.18,rnd);}
  addTiles(hills);

  // ---------- helicopter ----------
  const hb=new Builder(), red=mat(.6,70,.03);
  hb.style(0x2a1f6e,red).ellipsoid(0,0,0,2.0,.95,.95,22,14);
  hb.style(0x0c1830,mat(1,120)).ellipsoid(1.05,.12,0,1.06,.68,.86,18,12);
  hb.style(0xd8232f,red).ellipsoid(-.1,-.32,0,1.86,.55,.99,22,10);
  hb.style(0x2a1f6e,red).beam([-1.5,.15,0],[-4.6,.45,0],.19);
  hb.style(0xd8232f,red).box(-4.65,.85,0,.55,1.15,.1);hb.box(-4.2,.4,0,.45,.07,1.5);
  hb.style(0x30303a,mat(.5,50)).beam([0,.8,0],[0,1.3,0],.12);
  for(const s of [-1,1]){hb.beam([-1.2,-1.35,s*.85],[1.5,-1.35,s*.85],.07);for(const x of [-.6,.8])hb.beam([x,-.7,s*.55],[x,-1.35,s*.85],.05);}
  const heli=add(hb);
  const rb=new Builder().style(0x1b1b22,mat(.4,40));
  rb.box(0,0,0,7.4,.05,.24);rb.box(0,0,0,.24,.05,7.4);
  const rotor=add(rb);
  const tb=new Builder().style(0x1b1b22,mat(.4,40));tb.box(0,0,0,1.5,.13,.04);tb.box(0,0,0,.13,1.5,.04);
  const tail=add(tb);

  // ---------- cars + soft contact shadows ----------
  const cars=CAR_SPECS.map(spec=>{
    const car=CarFactory.createCar(R,spec);car.pos=[spec.x,0,spec.z];car.spec=spec;car.update();items.push(...car.items);
    const s=new Builder().style([0,0,0],mat(0,1,0,KIND.SHADOW));
    s.quad([-1.65,.018,2.85],[1.65,.018,2.85],[1.65,.018,-2.85],[-1.65,.018,-2.85],undefined,[0,1,0]);
    car.shadow=add(s,{tex:tex.blob,blend:true});car.update();
    return car;
  });

  const lampState=[true,true,true,true,true];
  const setLamps=n=>lampState.forEach((_,i)=>lampState[i]=i<n);

  // ---------- winner podium (hidden until the celebration) ----------
  const PODIUM=[{x:0,z:-5.2,h:1.15},{x:-4.5,z:-5.6,h:.72},{x:4.5,z:-5.6,h:.45}];
  const podium=[];
  PODIUM.forEach((p,i)=>{
    const b=new Builder();
    b.style([0x2a1c78,0x1d2f86,0x4a1f6e][i],mat(.35,60)).box(p.x,p.h/2,p.z,3.9,p.h,5.4);
    const rim=[0xffc21c,0xd9e2f0,0xe08a3c][i];
    b.style(rim,mat(.6,70,.55));
    b.box(p.x,p.h-.03,p.z+2.72,3.96,.08,.05);b.box(p.x,.06,p.z+2.72,3.96,.08,.05);
    for(const s of [-1,1]){b.box(p.x+s*1.96,p.h-.03,p.z,.05,.08,5.46);}
    podium.push(add(b,{cast:true,hidden:true}));
    const n=new Builder().style([1,1,1],mat(0,8,.2)), s=Math.min(p.h*.82,.8);
    n.quad([p.x-s,p.h/2-s/2,p.z+2.74],[p.x+s,p.h/2-s/2,p.z+2.74],[p.x+s,p.h/2+s/2,p.z+2.74],[p.x-s,p.h/2+s/2,p.z+2.74],undefined,[0,0,1]);
    podium.push(add(n,{tex:R.texture(Textures.place(i+1)),hidden:true}));
  });

  // ---------- trackside scenery for the far side of the circuit ----------
  const far=new Builder(), farPeople=new Builder(), farAds=new Builder();
  const at=(s,off,y)=>{const p=Track.at(s);return [p.x+p.r[0]*off,y,p.z+p.r[1]*off];};
  const clear=(s,off)=>{const p=at(s,off,0);return Track.distance(p[0],p[2])>Math.abs(off)-2;};
  // sponsor bridges
  for(const f of [.30,.47,.64,.80]){
    const s=Track.total*f;
    for(const side of [-1,1]){far.style(0x8f97b8,mat(.5,50)).beam(at(s,side*11.2,0),at(s,side*11.2,6.4),.3);}
    far.style(0x241c5c,mat(.3,40)).beam(at(s,-11.2,6.4),at(s,11.2,6.4),.28);
    const p=Track.at(s);
    farAds.style(0xffffff,mat(.1,30,.2));
    farAds.quad(at(s-.35*0,-10.8,5.1),at(s,10.8,5.1),at(s,10.8,6.9),at(s,-10.8,6.9),[[0,0],[1,0],[1,1],[0,1]],[-p.f[0],0,-p.f[1]]);
  }
  // extra grandstands, billboards and light posts
  for(const [from,to,side] of [[.34,.43,1],[.52,.60,-1],[.68,.77,1]]){
    for(let s=Track.total*from;s<Track.total*to;s+=12){
      if(!clear(s,side*22)||!clear(s+11,side*22)) continue;
      const a=at(s,side*13,1),b=at(s+11.6,side*13,1),c=at(s+11.6,side*22,6.8),d=at(s,side*22,6.8),u=rnd();
      farPeople.style(0xffffff,mat(0,8,0,KIND.CROWD));
      if(side<0) farPeople.quad(a,b,c,d,[[u,0],[u+.45,0],[u+.45,.6],[u,.6]]); else farPeople.quad(b,a,d,c,[[u,0],[u+.45,0],[u+.45,.6],[u,.6]]);
      far.style(0x2c2362,mat()).quad(at(s,side*22,0),at(s+11.6,side*22,0),c,d);
      far.quad(at(s,side*13,0),at(s+11.6,side*13,0),b,a);
      far.style(0xf5b629,mat(.3,40,.3)).beam(d,c,.2);
    }
  }
  for(let s=Track.total*.22;s<Track.total*.92;s+=24){
    const side=(Math.floor(s/24)%2)?1:-1;
    if(!clear(s,side*12)) continue;
    far.style(0xdfe3f2,mat(.4,50)).beam(at(s,side*11.4,0),at(s,side*11.4,4.2),.09);
    far.style([0xe8262f,0x1e63e8,0xffc21c,0x18a54a][(rnd()*4)|0],mat(.1,20,.15)).box(...at(s,side*11.4,3.5),.5,1.3,.12);
  }
  addTiles(far,{cast:true});addTiles(farPeople,{tex:tex.crowd});addTiles(farAds,{tex:tex.banner});

  function update(t){
    const base=M.chain(M.translate(22+Math.sin(t*.22)*5,15.5+Math.sin(t*.9)*.35,-78+Math.cos(t*.22)*6),M.rotY(Math.PI-.35+Math.sin(t*.22)*.2),M.rotZ(-.07));
    heli.model=base;
    rotor.model=M.chain(base,M.translate(0,1.34,0),M.rotY(t*23));
    tail.model=M.chain(base,M.translate(-4.65,.45,.18),M.rotZ(t*31));
    lamps.forEach((l,i)=>{const on=lampState[i];l.glow=on?1+.14*Math.sin(t*4+i*.7):.03;l.tint=on?1:.2;});
  }
  const showPodium=v=>podium.forEach(i=>i.hidden=!v);
  return {items,cars,lamps,update,setLamps,showPodium,PODIUM};
}
