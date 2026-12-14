// The pieces of the course: floating decks, the ramp, the loop, spiked ball and roller,
// laser posts, the finish gate, barrels and rock columns.
const Props=(()=>{
  const METAL=(shine=.55,gloss=30)=>mat(shine,gloss,0,KIND.METAL);
  const STRIPE=mat(.35,30,0,KIND.STRIPES), DECK=mat(.28,24,0,KIND.DECK), ROCK=mat(.02,8,0,KIND.ROCK);
  const GLOW=k=>mat(0,1,k,KIND.GLOW);
  const YELLOW=0xffb30c;

  // a thick floating deck; corners are [x,z] going round the shape, top is its height
  function deck(b,corners,top,o={}){
    const n=corners.length,mid=corners.reduce((s,p)=>[s[0]+p[0]/n,s[1]+p[1]/n],[0,0]),k=o.thick||1;
    const ring=(inset,dy)=>corners.map(([x,z])=>{const dx=mid[0]-x,dz=mid[1]-z,l=Math.hypot(dx,dz)||1;return [x+dx/l*inset,top+dy*k,z+dz/l*inset];});
    const outward=(p,q)=>{let nx=-(q[2]-p[2]),nz=q[0]-p[0];if(nx*((p[0]+q[0])/2-mid[0])+nz*((p[2]+q[2])/2-mid[1])<0){nx=-nx;nz=-nz;}return V.norm([nx,0,nz]);};
    const rings=[ring(.14,0),ring(0,-.13),ring(0,-.76),ring(.12,-.85),ring(.12,-1.18),ring(.6,-1.55)];
    const styles=[[0x4a4552,METAL(.7,40)],[YELLOW,STRIPE],[0x3a3542,METAL()],[0x24212d,METAL(.35,20)],[0x241512,ROCK]];
    for(let r=0;r<rings.length-1;r++){let run=0;
      for(let i=0;i<n;i++){const a=rings[r][i],c=rings[r][(i+1)%n],d=rings[r+1][i],e=rings[r+1][(i+1)%n],len=V.len(V.sub(c,a)),out=outward(rings[1][i],rings[1][(i+1)%n]);
        const tilt=r===0?.9:r===2?-.8:r===4?-.9:0;
        b.style(...styles[r]).quad(d,e,c,a,[[run,d[1]],[run+len,e[1]],[run+len,c[1]],[run,a[1]]],V.norm([out[0],tilt,out[2]]));
        run+=len;}}
    for(const [r,dir] of [[0,1],[5,-1]]){b.style(r?0x180c0a:o.color||0x565064,r?ROCK:DECK);
      const c=[mid[0],rings[r][0][1],mid[1]];
      for(let i=0;i<n;i++){const p=rings[r][i],q=rings[r][(i+1)%n],N=[0,dir,0];
        b.tri(b.vert(c,N,[c[0],c[2]]),b.vert(p,N,[p[0],p[2]]),b.vert(q,N,[q[0],q[2]]));}}
    for(let i=0;i<n;i++){
      const p=rings[1][i],q=rings[1][(i+1)%n],out=outward(p,q),len=V.len(V.sub(q,p));
      const off=(v,dy,d)=>[v[0]+out[0]*d,v[1]+dy*k,v[2]+out[2]*d];
      // corner post, bolts along the lip, light strip under the stripes
      b.style(0x2e2a36,METAL(.7,36)).box(p[0],top-.50*k,p[2],.26,1.06*k,.26,.07);
      b.style(0x9a93a8,METAL(.8,50));
      for(let s=.55;s<len-.3;s+=.62){const v=V.lerp(p,q,s/len);for(const dy of [.05,-.69]){const w=off(v,dy,.02);b.box(w[0],w[1],w[2],.07,.07,.07,.025);}}
      const col=o.neon??0x36a8ff;
      if(col){b.style(col,GLOW(1.7));const s0=V.lerp(p,q,.1),s1=V.lerp(p,q,.9);b.beam(off(s0,-.88,-.07),off(s1,-.88,-.07),.028);}
    }
    // the rock that holds it above the lava
    if(o.rock!==false) rock(b,mid[0],mid[1],-.4,top-1.4*k,o.rock||1.3,o.seed||n+Math.round(top*10),0x3a1d16,.55);
    return {mid,corners:rings[1],outward};
  }

  // a faceted rock column
  function rock(b,x,z,y0,y1,r,seed,color,taper=-.35,sides=10){
    const rnd=seeded(seed*977+13),levels=Math.max(3,Math.min(8,Math.round((y1-y0)/1.4)));
    const rows=Array.from({length:levels+1},(_,l)=>{const t=l/levels,shelf=(l%2?1.08:.92);
      return Array.from({length:sides},(_,i)=>{const a=(i+(l%2)*.3)/sides*Math.PI*2,rr=r*(1+taper*(.5-t)*1.4)*shelf*(.74+rnd()*.5);
        return [x+Math.cos(a)*rr,y0+(y1-y0)*t+(l&&l<levels?(rnd()-.5)*.7:0),z+Math.sin(a)*rr];});});
    for(let l=0;l<levels;l++){const shade=.82+rnd()*.36;b.style(hex(color).map(v=>v*shade),ROCK);
      for(let i=0;i<sides;i++){const j=(i+1)%sides,a=rows[l][i],c=rows[l][j],d=rows[l+1][i],e=rows[l+1][j];b.flat(a,d,c);b.flat(c,d,e);}}
    b.style(hex(color).map(v=>v*1.35),ROCK);
    const top=rows[levels],mid=[x,y1+r*.06,z];
    for(let i=0;i<sides;i++)b.flat(mid,top[(i+1)%sides],top[i]);
  }

  // a rising road given by its left and right edges
  function ramp(b,left,right){
    let run=0;
    for(let i=0;i<left.length-1;i++){
      const a=left[i],c=right[i],d=right[i+1],e=left[i+1],len=V.len(V.sub(e,a));
      const up=V.norm(V.cross(V.sub(c,a),V.sub(e,a)));
      b.style(0x5a5468,DECK).quad(a,c,d,e,[[0,run],[3,run],[3,run+len],[0,run+len]],up[1]<0?V.mul(up,-1):up);
      for(const [p,q,s] of [[a,e,-1],[c,d,1]]){
        const down=v=>[v[0],v[1]-.62,v[2]],low=v=>[v[0],v[1]-.95,v[2]],n=[s,0,.5*-s*0];
        b.style(YELLOW,STRIPE).quad(down(p),down(q),q,p,[[run,0],[run+len,0],[run+len,.62],[run,.62]],V.norm(n));
        b.style(0x2a2634,METAL(.4,20)).quad(low(p),low(q),down(q),down(p),undefined,V.norm(n));
        b.style(0x8a8296,METAL(.8,50)).beam(p,q,.075);
        b.style(0x36a8ff,GLOW(1.7)).beam([p[0]+s*.03,p[1]-.8,p[2]],[q[0]+s*.03,q[1]-.8,q[2]],.025);
      }
      const dn=v=>[v[0],v[1]-.95,v[2]];
      b.style(0x1c1210,ROCK).quad(dn(a),dn(c),dn(d),dn(e),undefined,[0,-1,0]);
      run+=len;
    }
    const a=left[0],c=right[0];b.style(YELLOW,STRIPE).quad([a[0],a[1]-.95,a[2]],[c[0],c[1]-.95,c[2]],c,a,[[0,0],[3,0],[3,.95],[0,.95]],[0,0,1]);
  }

  // the big loop: a wide striped band standing on the course. Built around the origin.
  function loop(b,R=3.25,thick=.6,half=.78,twist=0){
    const N=80,r=R-thick,p=(a,rad,z)=>[Math.sin(a)*rad,-Math.cos(a)*rad,z+twist*(a/(Math.PI*2)-.5)];
    for(let i=0;i<N;i++){const a=i/N*Math.PI*2,c=(i+1)/N*Math.PI*2,m=(a+c)/2,out=[Math.sin(m),-Math.cos(m),0];
      b.style(YELLOW,STRIPE).quad(p(a,R,-half),p(c,R,-half),p(c,R,half),p(a,R,half),[[a*R*1.25,0],[c*R*1.25,0],[c*R*1.25,half*.5],[a*R*1.25,half*.5]],out);
      b.style(0x3c3450,DECK).quad(p(a,r,-half),p(c,r,-half),p(c,r,half),p(a,r,half),[[a*r,0],[c*r,0],[c*r,half*2],[a*r,half*2]],V.mul(out,-1));
      for(const s of [-1,1]){
        b.style(YELLOW,STRIPE).quad(p(a,r+.1,s*half),p(c,r+.1,s*half),p(c,R-.08,s*half),p(a,R-.08,s*half),[[a*R*1.3,0],[c*R*1.3,0],[c*R*1.3,.4],[a*R*1.3,.4]],[0,0,s]);
        b.style(0xc9852a,METAL(.9,50)).beam(p(a,R,s*(half+.02)),p(c,R,s*(half+.02)),.07);
        b.style(0x4a4258,METAL(.8,40)).beam(p(a,r+.05,s*(half+.02)),p(c,r+.05,s*(half+.02)),.085);
        // light rails inside the band
        b.style(s<0?0xff3fd0:0x38c8ff,GLOW(1.9)).beam(p(a,r-.02,s*half*.62),p(c,r-.02,s*half*.62),.028);
        if(i%4===0){b.style(0xffd070,GLOW(2.2));const q=p(a,R+.04,s*(half+.07));b.box(q[0],q[1],q[2],.1,.1,.1,.04);}
      }
      if(i%5===0){b.style(0x9a92ac,METAL(.8,40)).beam(p(a,r-.01,-half),p(a,r-.01,half),.035);}
    }
  }

  function ball(b){
    const R=.76;
    b.style(0x3a343c,METAL(.75,26)).ball([0,0,0],[R,R,R],28,18);
    // spikes point to the corners and faces of a twenty-sided solid
    const f=(1+Math.sqrt(5))/2,dirs=[];
    for(const [x,y] of [[1,f],[-1,f],[1,-f],[-1,-f]]){dirs.push([0,x,y],[x,y,0],[y,0,x]);}
    const g=1/f;
    for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])dirs.push([x,y,z]);
    for(const s of [-1,1])for(const t of [-1,1])dirs.push([0,s*g,t*f],[s*g,t*f,0],[s*f,0,t*g]);
    for(const d of dirs.map(V.norm)){
      b.style(0x5a3a34,METAL(.7,30)).cyl(V.mul(d,R*.94),V.mul(d,R+.07),.19,.17,10);
      b.style(0xb4aab4,METAL(.95,44)).cyl(V.mul(d,R+.05),V.mul(d,R+.50),.125,.004,10);
    }
  }
  function roller(b,len=3.1){
    const h=len/2,R=.40;
    b.style(0x6c1c22,METAL(.75,30)).cyl([-h,0,0],[h,0,0],R,R,24);
    for(const x of [-h,-h*.34,h*.34,h])b.style(0x2c2830,METAL(.8,40)).cyl([x-.09,0,0],[x+.09,0,0],R+.07,R+.07,24);
    for(let k=0;k<7;k++)for(let i=0;i<8;i++){
      const x=-h+.28+k*(len-.56)/6,a=(i+(k%2)*.5)/8*Math.PI*2,d=[0,Math.cos(a),Math.sin(a)];
      b.style(0xc0b6bc,METAL(.95,44)).cyl([x,d[1]*R*.95,d[2]*R*.95],[x,d[1]*(R+.36),d[2]*(R+.36)],.085,.003,8);
    }
    for(const s of [-1,1])b.style(0x8a7a50,METAL(.8,40)).cyl([s*h,0,0],[s*(h+.28),0,0],.17,.17,14);
  }
  // a post carrying a laser head at point p
  function emitter(b,p,floor,aim){
    b.style(0x35303f,METAL(.6,30)).cyl([p[0],floor,p[2]],[p[0],p[1]-.16,p[2]],.13,.10,12);
    b.style(0x2a2632,METAL(.6,30)).cyl([p[0],floor,p[2]],[p[0],floor+.16,p[2]],.3,.24,14);
    const d=V.norm(V.sub(aim,p));
    b.style(0x4c4656,METAL(.85,40)).cyl(V.add(p,V.mul(d,-.24)),V.add(p,V.mul(d,.1)),.19,.19,16);
    b.style(YELLOW,mat(.4,30,.15,KIND.SOLID)).cyl(V.add(p,V.mul(d,-.08)),V.add(p,V.mul(d,0)),.215,.215,16,false);
    b.style(0xff2a2a,GLOW(2.6)).cyl(V.add(p,V.mul(d,.08)),V.add(p,V.mul(d,.14)),.11,.07,14);
  }
  function barrel(b,x,y,z,r,h,color,decal,face){
    b.with(M.translate(x,y,z),()=>{
      b.style(color,mat(.75,36,0,KIND.METAL)).turn([[.001,0],[r*.95,0],[r,h*.05],[r,h*.29],[r*1.07,h*.32],[r,h*.35],[r,h*.65],[r*1.07,h*.68],[r,h*.71],[r,h*.95],[r*1.04,h*.98],[r*.94,h],[r*.9,h*.965],[.001,h*.965]],28);
      b.style(0x2a2024,mat(.6,30,0,KIND.METAL)).cyl([r*.45,h*.96,r*.1],[r*.45,h*1.01,r*.1],r*.16,r*.16,12);
      if(decal){const [u0,v0,u1,v1]=Atlas.uv(decal),N=12,toward=face??Math.atan2(-z,-x),span=1.5,R=r*1.085;
        b.style(0xffffff,mat(.2,20,.12,KIND.DECAL));
        for(let i=0;i<N;i++){const a=toward+span/2-span*i/N,c=toward+span/2-span*(i+1)/N,u=u0+(u1-u0)*i/N,w=u0+(u1-u0)*(i+1)/N,
          lo=h*.5-r*.68,hi=h*.5+r*.68,P=(an,yy)=>[Math.cos(an)*R,yy,Math.sin(an)*R],n=[Math.cos((a+c)/2),0,Math.sin((a+c)/2)];
          b.quad(P(a,lo),P(c,lo),P(c,hi),P(a,hi),[[u,v1],[w,v1],[w,v0],[u,v0]],n);}}
    });
  }
  // a cloth flag from its top-left corner, moving more towards the free end
  function flag(b,name,corner,w,h){
    const [u0,v0,u1,v1]=Atlas.uv(name),C=18,Rw=6,ids=[];
    for(let j=0;j<=Rw;j++){ids.push([]);for(let i=0;i<=C;i++){const s=i/C,t=j/Rw;b.style(0xffffff,mat(.1,.2+s,0,KIND.CLOTH));
      ids[j].push(b.vert([corner[0]+s*w,corner[1]-t*h-Math.sin(s*3.1)*.08,corner[2]],[0,0,1],[u0+(u1-u0)*s,v0+(v1-v0)*t]));}}
    for(let j=0;j<Rw;j++)for(let i=0;i<C;i++){b.tri(ids[j][i],ids[j][i+1],ids[j+1][i+1]);b.tri(ids[j][i],ids[j+1][i+1],ids[j+1][i]);}
  }
  return {deck,rock,ramp,loop,ball,roller,emitter,barrel,flag,METAL,GLOW};
})();
