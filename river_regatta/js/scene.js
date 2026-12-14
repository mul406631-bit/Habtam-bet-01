// The river along +X: water, banks, grandstand, buoys, finish gate, stone bridge,
// waterfall, cliffs and trees. +Z is the right-hand side of the first view.
const FINISH_X=145;

function buildWorld(R){
  const items=[], rnd=seeded(42);
  const tex={};for(const k of ['grass','crowd','stone','rock','banner','finish'])tex[k]=R.texture(Textures[k]());
  const add=(b,o={})=>{const it={mesh:R.mesh(b),...o};items.push(it);return it;};
  // static scenery is cut into tiles so that off-screen parts are not drawn
  const addTiles=(b,o={},size=60)=>{
    const tiles=new Map(),v=b.v;
    for(let t=0;t<b.i.length;t+=3){
      const ids=[b.i[t],b.i[t+1],b.i[t+2]];
      const x=(v[ids[0]*15]+v[ids[1]*15]+v[ids[2]*15])/3;
      const key=Math.floor(x/size);
      let tile=tiles.get(key);if(!tile)tiles.set(key,tile={v:[],i:[],map:new Int32Array(v.length/15)});
      for(const id of ids){let n=tile.map[id]-1;if(n<0){n=tile.v.length/15;tile.map[id]=n+1;for(let k=0;k<15;k++)tile.v.push(v[id*15+k]);}tile.i.push(n);}
    }
    for(const tile of tiles.values()) add(tile,o);
  };
  // quad with texture coordinates in metres / size
  const wall=(b,p,s=5)=>{const u=V.len(V.sub(p[1],p[0]))/s,v=V.len(V.sub(p[3],p[0]))/s,a=(p[0][0]+p[0][2])/s,c=p[0][1]/s;
    b.quad(p[0],p[1],p[2],p[3],[[a,c],[a+u,c],[a+u,c+v],[a,c+v]]);};

  // ---------- water ----------
  {
    const xs=[-168];while(xs[xs.length-1]<430){const x=xs[xs.length-1];xs.push(x+(x<-80?5:x<-20?1.35:x<75?.85:x<188?1.25:Math.min(5,1.25+(x-188)*.03)));}
    const zs=[];for(let z=-33.5;z<=150;z+=z<44?.95:z<76?1.8:7) zs.push(z);
    const b=new Builder();b.style(0xffffff,mat(0,8,0,KIND.WATER));
    const first=b.n;
    for(const x of xs) for(const z of zs) b.vert([x,0,z],[0,1,0]);
    const n=zs.length;
    for(let i=0;i<xs.length-1;i++)for(let j=0;j<n-1;j++){const a=first+i*n+j;b.tri(a,a+1,a+n+1);b.tri(a,a+n+1,a+n);}
    addTiles(b,{water:true},45);
  }

  const greens=[0x2f8a1e,0x4aa626,0x1f6e1e,0x6cbc2e,0x38921c];
  const trunks=new Builder(),nearLeaves=new Builder(),farLeaves=new Builder();
  const clump=(x,y,z,rx,ry,rz,detail)=>{const b=detail?nearLeaves:farLeaves;b.style(greens[rnd()*5|0],mat(.02,8,.05,KIND.LEAF));b.ellipsoid(x,y,z,rx,ry,rz,detail?9:6,detail?5:3,detail?.45:.4,rnd);};
  const tree=(x,y,z,s,d)=>{
    trunks.style(0x5c3a22,mat()).beam([x,y-.3,z],[x,y+2.2*s,z],.22*s);
    for(let i=0;i<(d?8:6);i++) clump(x+(rnd()-.5)*2.7*s,y+(2.3+rnd()*2.1)*s,z+(rnd()-.5)*2.3*s,(.8+rnd()*.7)*s,(.7+rnd()*.5)*s,(.8+rnd()*.6)*s,d);
  };
  const bush=(x,y,z,s,d=true)=>{for(let i=0;i<3;i++)clump(x+(rnd()-.5)*s*1.6,y+.3*s,z+(rnd()-.5)*s,.6*s,.46*s,.55*s,d);};

  // ---------- left bank: rocks at the water, flowers, grass ----------
  const lawn=new Builder(),rocks=new Builder(),flowers=new Builder();
  const grassQuad=(p)=>lawn.quad(...p,p.map(q=>[q[0]/7,(q[2]+q[1]*.4)/7]));
  const profile=[[-31.6,-.4],[-32.5,.45],[-33.6,1.35],[-35.9,2.05]];
  const lift=x=>Math.sin(x*.19)*.18+Math.sin(x*.071+2)*.22;
  lawn.style(0xffffff,mat(0,8,.02));
  for(let x=-168;x<420;x+=3){
    for(let k=0;k<3;k++){const [z0,y0]=profile[k],[z1,y1]=profile[k+1],a=k?lift(x):0,c=k?lift(x+3):0,d=lift(x),e=lift(x+3);
      grassQuad([[x,y0+a*.6,z0+a],[x+3,y0+c*.6,z0+c],[x+3,y1+e*.6,z1+e],[x,y1+d*.6,z1+d]]);}
    grassQuad([[x,2.05+lift(x)*.6,-35.9+lift(x)],[x+3,2.05+lift(x+3)*.6,-35.9+lift(x+3)],[x+3,2.0,-120],[x,2.0,-120]]);
  }
  for(let x=-60;x<260;x+=.85){
    const s=.16+rnd()*.34;rocks.style([0xb9b2ae,0x8f8584,0xd2c8ba][rnd()*3|0],mat(.05,16));
    rocks.ellipsoid(x+rnd(),.02+rnd()*.1,-31.9+(rnd()-.5)*.8+lift(x)*.3,s*1.4,s*.85,s,6,3,.45,rnd);
  }
  for(let x=-40;x<190;x+=.5){
    if(rnd()<.45) bush(x+rnd(),.5+rnd()*.9,-33-rnd()*1.7,.34+rnd()*.34,x<110);
    for(let i=0;i<2;i++){const z=-32.6-rnd()*2.6,y=.55+(-z-32.5)*.52+rnd()*.25;
      flowers.style([0xffffff,0xffd21e,0xff3d6e,0xffffff,0xff7a1a,0xb56bff][rnd()*6|0],mat(0,8,.3));
      flowers.ellipsoid(x+rnd(),y,z,.09,.07,.09,4,2);}
  }

  // ---------- grandstand on a stone wall ----------
  const stones=new Builder(),steps=new Builder(),people=new Builder(),frame=new Builder(),signs=new Builder();
  const S0=-62,S1=108,WZ=-36.1,RY=13.7;
  stones.style(0xe8dccd,mat(.03,12));
  for(let x=S0;x<S1;x+=10) wall(stones,[[x,1.7,WZ],[x+10,1.7,WZ],[x+10,7.1,WZ],[x,7.1,WZ]]);
  wall(stones,[[S1,1.7,WZ],[S1,1.7,WZ-8],[S1,7.1,WZ-8],[S1,7.1,WZ]]);
  frame.style(0xd9d2c6,mat(.05,16)).box((S0+S1)/2,7.18,WZ+.05,S1-S0,.18,.35);
  for(let x=S0+1;x<S1;x+=3.2){
    const n=Math.round(x/3.2);
    for(let k=0;k<9;k++){
      const z=WZ-.35-k*1.1,y=7.25+k*.55,u=((n*7+k*3)%20)/20,v=((k+n)%4)/4;
      const x1=Math.min(S1,x+3.2);
      steps.style(k%2?0xcfc4b4:0xa89c90,mat(.02,10));
      steps.quad([x,y-.55,z],[x1,y-.55,z],[x1,y,z],[x,y,z],undefined,[0,0,1]);
      steps.quad([x,y,z],[x1,y,z],[x1,y,z-1.1],[x,y,z-1.1],undefined,[0,1,0]);
      people.style(0xffffff,mat(0,8,.04,KIND.CROWD));
      people.quad([x,y,z-.35],[x1,y,z-.35],[x1,y+1.1,z-.45],[x,y+1.1,z-.45],[[u,v+.002],[u+.25,v+.002],[u+.25,v+.248],[u,v+.248]]);
    }
  }
  frame.style(0x4c2f8c,mat(.05,16));frame.box((S0+S1)/2,8.2,WZ-10.5,S1-S0,12,.3);
  // railing in front of the first row
  frame.style(0xe9edf6,mat(.6,50,.05));
  for(let x=S0;x<S1;x+=1.6) frame.beam([x,7.2,WZ+.1],[x,8.0,WZ+.1],.03);
  frame.beam([S0,8.0,WZ+.1],[S1,8.0,WZ+.1],.045);
  // red and white canopy
  for(let x=S0,i=0;x<S1-.5;x+=1.55,i++){
    const x1=x+1.55;frame.style(i%2?0xfbf6ee:0xdb1626,mat(.06,18,.12));
    frame.quad([x,RY,WZ+.5],[x1,RY,WZ+.5],[x1,RY+2.4,WZ-10.6],[x,RY+2.4,WZ-10.6]);
    frame.quad([x,RY-.7,WZ+.55],[x1,RY-.7,WZ+.55],[x1,RY,WZ+.5],[x,RY,WZ+.5]);
    frame.quad([x,RY-.7,WZ+.55],[(x+x1)/2,RY-1.05,WZ+.57],[(x+x1)/2,RY-1.05,WZ+.57],[x1,RY-.7,WZ+.55]);
  }
  for(let x=S0+.1;x<S1;x+=9.3){
    frame.style(0xe6e9f2,mat(.5,40,.05)).beam([x,7.2,WZ-.05],[x,RY+.05,WZ+.4],.09);
    frame.beam([x,11,WZ-10.2],[x,RY+2.4,WZ-10.5],.09);
  }
  frame.style(0xffc62a,mat(.8,70,.2)).beam([S0,RY+.03,WZ+.52],[S1,RY+.03,WZ+.52],.08);
  // casino banners on the wall
  signs.style(0xffffff,mat(.05,20,.22));
  for(const x of [-34,14,64]){
    signs.quad([x,3.05,WZ+.12],[x+30,3.05,WZ+.12],[x+30,6.85,WZ+.12],[x,6.85,WZ+.12]);
  }

  // ---------- right bank and cliffs ----------
  const cliffs=new Builder(),caps=new Builder();
  // a rough rock face along a line of [x, z, height] points; `face` points toward the river
  const cliff=(path,face,seed)=>{
    const r=seeded(seed),pts=[];
    for(let i=0;i<path.length-1;i++){const a=path[i],b=path[i+1],n=Math.max(2,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/4));
      for(let k=0;k<n;k++){const t=k/n;pts.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,(a[2]+(b[2]-a[2])*t)*(.86+r()*.28)]);}}
    pts.push(path[path.length-1]);
    const N=7,rows=Array.from({length:N+1},(_,j)=>pts.map(p=>{
      const f=j/N,ledge=j%2?.9:-.2,out=(1-f)*(1-f)*7+(j&&j<N?(r()-.5)*3.2+ledge:0);
      return [p[0]+face[0]*out+(r()-.5)*1.4,j?p[2]*f+(j<N?(r()-.5)*1.5:0):-.6,p[1]+face[1]*out+(r()-.5)*1.4];}));
    for(let j=0;j<N;j++)for(let i=0;i<pts.length-1;i++){
      const q=[rows[j][i],rows[j][i+1],rows[j+1][i+1],rows[j+1][i]];
      const green=j===0||(j%2===0&&r()<.22);
      (green?caps:cliffs).style(green?[0x4d9a24,0x37821e][r()*2|0]:[0xf2e6da,0xd9ccc8,0xfff2dc][r()*3|0],mat(.02,8,green?.02:0,green?KIND.LEAF:0));
      let n=V.norm(V.cross(V.sub(q[1],q[0]),V.sub(q[3],q[0])));if(n[0]*face[0]+n[2]*face[1]<0)n=V.mul(n,-1);
      (green?caps:cliffs).quad(q[0],q[1],q[2],q[3],q.map(p=>[(p[0]+p[2])/16,p[1]/14]),n);
    }
    // grassy top with trees and bushes
    const top=rows[N];
    caps.style(0x45901f,mat(.02,8,.02,KIND.LEAF));
    caps.grid([top,top.map(p=>[p[0]-face[0]*26,p[1]+2,p[2]-face[1]*26])],null,false,face[0]<0||face[1]>0);
    for(let i=0;i<top.length;i++){
      const p=top[i];
      tree(p[0]-face[0]*(1+r()*5),p[1]-.6,p[2]-face[1]*(1+r()*5),.75+r()*.7,false);
      if(r()<.7) tree(p[0]-face[0]*(8+r()*12),p[1]+.4,p[2]-face[1]*(8+r()*12),1+r()*.8,false);
      bush(p[0]+face[0]*.6,p[1]-.7,p[2]+face[1]*.6,1.1+r()*1.2,false);
      if(r()<.45){const j=2+(r()*4|0),q=rows[j][i];bush(q[0]+face[0],q[1]-.3,q[2]+face[1],1+r()*1.5,false);}
    }
  };
  // right hand side, rising toward the falls
  cliff([[96,118,7],[130,92,12],[165,82,19],[200,80,25],[232,76,29],[262,79,31]],[0,-1],51);
  // wall behind the falls
  cliff([[272,128,25],[270,92,31],[268,77,31]],[-1,0],52);
  cliff([[268,51,31],[272,34,26],[286,16,19],[318,2,14]],[-1,0],53);
  // far hills on the left
  cliff([[335,16,11],[322,-24,15],[300,-52,13],[250,-66,15],[190,-70,12],[150,-62,9]],[-.5,.86],54);
  // low right bank near the camera
  for(let x=-168;x<170;x+=4){
    const z=x=>79+Math.sin(x*.08)*2.2+(x<60?0:(x-60)*.02);
    grassQuad([[x,-.4,z(x)],[x,1.6,z(x)+3.5],[x+4,1.6,z(x+4)+3.5],[x+4,-.4,z(x+4)]]);
    grassQuad([[x,1.6,z(x)+3.5],[x,2.6,170],[x+4,2.6,170],[x+4,1.6,z(x+4)+3.5]]);
    for(let i=0;i<3;i++){const s=.2+rnd()*.5;rocks.style(0xa89e98,mat(.05,16)).ellipsoid(x+rnd()*4,.05,z(x)-.2+rnd(),s*1.5,s,s,6,4,.45,rnd);}
    if(rnd()<.8) tree(x+rnd()*4,1.3,z(x)+4+rnd()*6,.9+rnd()*.8,false);
    bush(x+rnd()*4,.9,z(x)+2.4+rnd(),.8+rnd()*.8,false);
    tree(x+rnd()*4,2,z(x)+14+rnd()*22,1.1+rnd(),false);
  }
  // woods on the left bank beyond the grandstand and behind it
  for(let x=114;x<300;x+=3.6){bush(x+rnd()*3,1.7,-36.5-rnd()*2,1+rnd(),false);tree(x+rnd()*3,1.9,-38-rnd()*7,.8+rnd()*.6,x<150);if(rnd()<.8)tree(x+rnd()*4,2,-47-rnd()*14,1+rnd()*.8,false);}
  // the river closes behind the first view with hills and woods
  cliff([[-132,-78,12],[-146,-20,15],[-142,30,18],[-150,80,13],[-120,118,9]],[1,0],55);
  for(let x=-150;x<-64;x+=3.4){bush(x+rnd()*3,1.7,-36.5-rnd()*3,1+rnd(),false);tree(x+rnd()*3,1.9,-39-rnd()*9,1+rnd()*.7,false);tree(x+rnd()*4,2,-50-rnd()*18,1.3+rnd()*.8,false);}
  for(let x=-150;x<140;x+=6) tree(x+rnd()*5,2,-52-rnd()*18,1.4+rnd()*.9,false);
  tree(112,1.9,-39,1.5,true);tree(121,1.9,-43,1.7,true);

  // ---------- waterfall ----------
  const fall=new Builder(),FX=263.5;
  fall.style(0xffffff,mat(0,8,0,KIND.FALL));
  const sheet=(x,z0,z1,y0,y1,bulge)=>{
    const rows=Array.from({length:13},(_,j)=>{const f=j/12,y=y0+(y1-y0)*f,out=Math.pow(1-f,1.7)*bulge;
      return Array.from({length:9},(_,i)=>{const u=i/8,spread=1+(1-f)*.18;return [x-out+Math.sin(u*9+j)*.35,y,(z0+z1)/2+(u-.5)*(z1-z0)*spread];});});
    fall.grid(rows,null,false,false);
  };
  sheet(FX+1,53,75,13,30.8,2.4);sheet(FX-1.4,49,80,-.2,13.6,5.5);sheet(FX+2.5,76.5,80,0,27,4);sheet(FX+1.5,45.5,48.5,0,19,3);
  for(let i=0;i<26;i++){const z=50+rnd()*28,s=.8+rnd()*1.8;rocks.style(0x9b8c86,mat()).ellipsoid(FX-5-rnd()*3,.1+(i%7===0?12.6:0),z,s,s*.8,s*1.2,8,5,.45,rnd);}
  for(let i=0;i<7;i++){const s=1+rnd()*1.2;rocks.style(0x8d807c,mat()).ellipsoid(FX+1.5,12.6+rnd(),54+i*3.4,1.2,.7,s,8,5,.4,rnd);}
  for(let z=50;z<82;z+=2.1){const s=.7+rnd()*1.5;rocks.style(0x8f807a,mat()).ellipsoid(FX+2.2,30.6+rnd()*.9,z+rnd(),1.4,s*.7,s,7,4,.5,rnd);
    if(rnd()<.6) bush(FX+3,30.8,z,1+rnd()*1.2,false);}
  for(const [z,y] of [[60,23],[69,19.5],[57,16.5]]) rocks.style(0x80726e,mat()).ellipsoid(FX+.6,y,z,1,1.5,.9,7,5,.45,rnd);
  cliffs.style(0xd8cac0,mat());wall(cliffs,[[FX+5,-1,48],[FX+5,-1,80],[FX+4,30.4,80],[FX+4,30.4,48]],14);

  // ---------- stone bridge ----------
  const bridge=new Builder(),BX=192,BW=5;
  const arches=[[33,13.5,4.3],[4,10,2.9],[-20,8.5,2.5],[60,9,2.7]];
  const under=z=>{for(const [c,h,rise] of arches){const d=(z-c)/h;if(Math.abs(d)<1) return rise*Math.sqrt(1-d*d);}return -.6;};
  const deck=z=>4.5+1.7*Math.exp(-Math.pow((z-33)/24,2));
  const cuts=[];for(let z=-38;z<=84;z+=.5) cuts.push(z);
  for(let i=0;i<cuts.length-1;i++){
    const a=cuts[i],b=cuts[i+1],ua=under(a),ub=under(b),da=deck(a),db=deck(b);
    for(const [x,dir] of [[BX,-1],[BX+BW,1]]){
      bridge.style(0xcabfb6,mat(.02,10));bridge.quad([x,ua,a],[x,ub,b],[x,db,b],[x,da,a],[[a/5,ua/5],[b/5,ub/5],[b/5,db/5],[a/5,da/5]],[dir,0,0]);
      // ring of lighter stones round each arch, and the parapet
      if(ua>-.5||ub>-.5){bridge.style(0xf3e6d0,mat(.02,10));bridge.quad([x+dir*.08,ua,a],[x+dir*.08,ub,b],[x+dir*.08,ub+.55,b],[x+dir*.08,ua+.55,a],[[a,0],[b,0],[b,.2],[a,.2]],[dir,0,0]);}
      bridge.style(0xe6d8c4,mat(.02,10));bridge.quad([x+dir*.12,da,a],[x+dir*.12,db,b],[x+dir*.12,db+.8,b],[x+dir*.12,da+.8,a],[[a/3,0],[b/3,0],[b/3,.2],[a/3,.2]],[dir,0,0]);
    }
    bridge.style(0x8e827c,mat());bridge.quad([BX,ua,a],[BX+BW,ua,a],[BX+BW,ub,b],[BX,ub,b],[[0,a/5],[1,a/5],[1,b/5],[0,b/5]],[0,-1,0]);
    bridge.style(0xbcae9e,mat());bridge.quad([BX,da,a],[BX+BW,da,a],[BX+BW,db,b],[BX,db,b],[[0,a/5],[1,a/5],[1,b/5],[0,b/5]],[0,1,0]);
  }

  // ---------- finish gate ----------
  const towers=new Builder(),gold=new Builder(),flag=new Builder(),GX=FINISH_X;
  const block=(x,z,y0,y1,s0,s1,col)=>{
    towers.style(col,mat(.03,12,.03));
    const ring=(s,y)=>[[x-s,y,z-s],[x-s,y,z+s],[x+s,y,z+s],[x+s,y,z-s]];
    const a=ring(s0,y0),b=ring(s1,y1);
    for(let i=0;i<4;i++) wall(towers,[a[i],a[(i+1)%4],b[(i+1)%4],b[i]],3.4);
    towers.quad(b[0],b[1],b[2],b[3]);
  };
  for(const z of [12.4,45.2]){
    rocks.style(0x8d8682,mat(.05,16));
    for(let i=0;i<16;i++){const a=i/16*6.283;rocks.ellipsoid(GX+Math.cos(a)*2.7,.15,z+Math.sin(a)*2.7,1,.7,1,7,4,.4,rnd);}
    block(GX,z,-.5,.9,2.9,2.7,0xb9b0aa);
    block(GX,z,.9,4.2,1.5,1.34,0xffc070);block(GX,z,4.2,4.55,1.58,1.58,0xffdca8);
    block(GX,z,4.55,9.2,1.3,1.18,0xffb862);block(GX,z,9.2,9.65,1.52,1.52,0xffdca8);
    block(GX,z,9.65,10.5,1.0,1.0,0xffc070);block(GX,z,10.5,11.5,1.2,.08,0xe0763a);
    gold.style(0xffc62a,mat(.8,70,.25)).ellipsoid(GX,11.75,z,.3,.3,.3,12,8);
    gold.style(0x23140c,mat());for(const y of [2.4,6.8]) gold.box(GX-1.36,y,z,.1,1.0,.42);
  }
  flag.style(0xffffff,mat(.03,12,.3));
  const Z0=13.7,Z1=43.9,sag=u=>Math.sin(u*Math.PI)*.32,at=(u,y)=>[GX-1.2,y-sag(u),Z0+(Z1-Z0)*u];
  for(let i=0;i<24;i++){const a=i/24,b=(i+1)/24;flag.quad(at(a,5.0),at(b,5.0),at(b,9.15),at(a,9.15),[[a,0],[b,0],[b,1],[a,1]],[-1,0,0]);
    // the back of the banner, so the word also reads from beyond the line
    const back=(u,y)=>{const p=at(u,y);return [p[0]+.07,p[1],p[2]];};
    flag.quad(back(b,5.0),back(a,5.0),back(a,9.15),back(b,9.15),[[1-b,0],[1-a,0],[1-a,1],[1-b,1]],[1,0,0]);}
  gold.style(0xe8891c,mat(.5,40,.1));
  for(const y of [4.86,9.3]) for(let i=0;i<12;i++){const p=at(i/12,y),q=at((i+1)/12,y);gold.beam(p,q,.11);}

  addTiles(lawn,{tex:tex.grass});addTiles(rocks,{tex:tex.rock,dull:true});addTiles(flowers,{dull:true},45);
  addTiles(stones,{tex:tex.stone});addTiles(steps);addTiles(people,{tex:tex.crowd});addTiles(frame);addTiles(signs,{tex:tex.banner});
  addTiles(cliffs,{tex:tex.rock});addTiles(caps);addTiles(fall,{blend:false});addTiles(bridge,{tex:tex.stone});
  add(towers,{tex:tex.stone});add(gold);add(flag,{tex:tex.finish});
  addTiles(trunks,{dull:true});addTiles(nearLeaves);addTiles(farLeaves);

  // ---------- buoys: red and white cones that mark the course ----------
  const cone=new Builder();
  const bands=[[.66,-.25,0],[.76,.02,0],[.74,.26,0],[.57,.34,1],[.45,.62,1],[.40,.64,0],[.27,.90,0],[.24,.92,1],[.12,1.16,1],[.09,1.20,0],[.02,1.28,0]];
  for(let k=0;k<bands.length-1;k++){
    const [r0,y0,c]=bands[k],[r1,y1]=bands[k+1];cone.style(c?0xf8f8fc:0xe3121c,mat(.12,50,.07,KIND.PAINT));
    cone.grid([[r0,y0],[r1,y1]].map(([r,y])=>Array.from({length:18},(_,i)=>{const a=i/18*6.2832;return [Math.cos(a)*r,y,Math.sin(a)*r];})),null,true,true);
  }
  cone.style(0xffffff,mat(0,8,1.6,KIND.GLOW)).ellipsoid(0,1.36,0,.09,.11,.09,10,6);
  const coneMesh=R.mesh(cone),buoys=[];
  const buoy=(set,x,z,s=1)=>{const it={mesh:coneMesh,cast:true};items.push(it);buoys.push({set,x,z,s,it});};
  // the buoys of the reference picture, shown while the boats wait
  for(const [x,z] of [[22.6,11.3],[31,14.4],[40,17.6],[51,21],[64,24.6],[78,28.6],[94,33],[112,37.6],[130,41.6]]) buoy('show',x,z);
  for(const x of [-24,-4,17,31,45,60,80,104,132,160]) buoy('both',x,-26.4);
  buoy('show',70,-14,.9);buoy('show',104,-6,.9);buoy('show',140,3,.9);
  for(let x=-50;x<12;x+=16) buoy('show',x,13,.9);
  // buoys along both edges of the course, shown during the race
  const near=[];for(let s=0;s<Track.L;s+=2) near.push([s,Track.at(s)]);
  for(let s=9;s<Track.L-6;s+=17) for(const side of [-8.6,8.6]){
    const p=Track.at(s,side);
    // leave out any that would stand in another stretch of the course or at the gate
    const blocks=near.some(([u,q])=>Math.min(Math.abs(u-s),Track.L-Math.abs(u-s))>30&&Math.hypot(p.x-q.x,p.z-q.z)<8.4);
    const gate=Math.abs(p.x-FINISH_X)<7&&p.z>6&&p.z<52, shore=p.z<-27.5||(Math.abs(p.z+26.4)<2.2&&p.x>-27);
    if(!blocks&&!gate&&!shore&&p.x<186) buoy('race',p.x,p.z,.85);
  }
  let course=false;
  function setCourse(on){course=on;for(const q of buoys) q.it.hidden=q.set!=='both'&&(q.set==='race')!==on;}

  function update(t,flow){
    for(const q of buoys){
      if(q.it.hidden) continue;
      const y=waterHeight(q.x,q.z,t,flow),lean=Math.sin(t*1.6+q.x)*.07;
      q.it.model=M.chain(M.translate(q.x,y,q.z),M.rotZ(lean),M.rotX(Math.cos(t*1.3+q.x*.7)*.07),M.scale(q.s,q.s,q.s));
    }
  }
  const FALL={x:FX-7,z0:48,z1:81,lip:13.4};
  return {items,update,buoys,setCourse,fall:FALL,mist:(particles,dt)=>particles.mist(FALL,dt),get course(){return course;}};
}
