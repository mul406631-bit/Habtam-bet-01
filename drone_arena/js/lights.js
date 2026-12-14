// Everything that glows around the drones: thruster flares, light trails, floor streaks,
// confetti, fireworks and the coloured lamps that light the floor.
function createLighting(world,drones,race){
  const glows=new Glows(2200),ribbons=new Ribbons(),lampData=new Float32Array(64),lampColors=new Float32Array(48);
  const TRAIL=.55, st=race.state;
  // light lines on the floor under the hovering drones: where each one ends
  const STREAKS=[[3.4,-.45,.30],[6.6,-6.6,.75],[12.5,-8.4,.7],[9.5,6.8,.75]];
  const trails=drones.map(()=>[[],[]]);
  let flown=0,rings=[],ringDue=0;
  // each gate remembers when a drone last flew through it, and in which colour
  const gates=world.gates.map(g=>({...g,fwd:[Math.cos(g.h),Math.sin(g.h)],pulse:0,col:[1,1,1]}));
  const before=drones.map(()=>null);
  function clear(){glows.clear();trails.forEach(t=>t.forEach(a=>a.length=0));flown=0;rings=[];ringDue=0;gates.forEach(g=>g.pulse=0);before.fill(null);}
  // a ring of light that spreads over the floor under a drone
  function ring(i,delay=0,size=7){const d=drones[i];rings.push({x:d.pos[0],y:.04,z:d.pos[2],col:d.look.glow,age:-delay,size});}
  // the chosen drone answers: it flares up and a ring of light opens round it
  function pick(i,twice){const d=drones[i];
    for(let n=0;n<(twice?2:1);n++) rings.push({x:d.pos[0],y:d.pos[1]-.3,z:d.pos[2],col:d.look.glow,age:-n*.18,size:3,flare:d});}
  function through(){
    drones.forEach((d,i)=>{
      const now=[d.pos[0],d.pos[2]],old=before[i];before[i]=now;
      if(!old) return;
      for(const g of gates){
        const f=g.fwd,a=(old[0]-g.x)*f[0]+(old[1]-g.z)*f[1],b=(now[0]-g.x)*f[0]+(now[1]-g.z)*f[1];
        if(a<0&&b>=0&&b-a<8&&Math.abs((now[1]-g.z)*f[0]-(now[0]-g.x)*f[1])<g.width/2&&d.pos[1]<g.height){
          g.pulse=1;g.col=d.look.glow;
        }
      }
    });
  }
  function launch(){
    drones.forEach((d,i)=>{
      ring(i,0,6);const back=d.direction([-1,0,0]);
      for(let n=0;n<34;n++) glows.spark(d.tails[n%2],[back[0]*(3+Math.random()*7)+(Math.random()-.5)*3,(Math.random()-.5)*3.5,back[2]*(3+Math.random()*7)+(Math.random()-.5)*3],
        .35+Math.random()*.55,.1,n%4?d.look.glow:[1,1,1]);
    });
  }
  // called after every step of the race; sdt is race time, so trails keep their length in slow motion
  function step(dt){
    const rdt=st.phase==='race'?st.flightTime:dt;
    rings=rings.filter(r=>(r.age+=rdt)<.8);
    for(const g of gates) g.pulse=Math.max(0,g.pulse-rdt*2.2);
    // rings keep rising from under the winner
    if(st.phase==='celebration'&&st.result&&st.time<6.5&&(ringDue-=dt)<=0){ringDue=.9;ring(st.result.winner-1,0,6);}
    if(st.phase==='race'){
      const sdt=st.flightTime;flown+=sdt;through();
      drones.forEach((d,i)=>{
        d.tails.forEach((p,k)=>{const t=trails[i][k];t.unshift({p:p.slice(),t:flown});while(t.length&&flown-t[t.length-1].t>TRAIL)t.pop();});
        if(st.speed[i]>6&&Math.random()<sdt*26){const p=d.tails[Math.random()*2|0],f=d.direction([-1,0,0]);
          glows.spark(p,[f[0]*4+(Math.random()-.5)*2,(Math.random()-.5)*1.6,f[2]*4+(Math.random()-.5)*2],.25+Math.random()*.35,.07,d.look.glow);}
      });
      glows.step(sdt);
    } else {
      if(st.phase==='celebration'&&st.time<6.2) glows.confetti(dt,Track.at(race.SPOTS[0][0],0));
      glows.step(dt);
    }
  }
  // streaks: 0..1, how strongly to draw the long floor lines of the picture view
  function draw(cam,streaks){
    glows.begin();ribbons.begin();
    const t=race.clock,hovering=st.phase==='betting';
    drones.forEach((d,i)=>{
      if(d.items[0].hidden) return;
      const c=d.look.glow, flick=.9+Math.sin(t*31+i*7)*.1, power=d.power;
      for(const [x,y,z] of DroneFactory.ROTORS) glows.sprite(d.point([x,y-.2,z]),.75,c,.20*flick);
      d.tails.forEach(p=>{glows.sprite(p,.4+.25*power,c,.6*flick);glows.sprite(p,.2,[1,1,1],.35*flick);});
      // the headlight flares only when it faces the viewer
      const head=d.point([1.28,-.15,0]),f=d.direction([1,0,0]),to=V.norm(V.sub(cam.eye,head)),see=Math.pow(Math.max(0,V.dot(f,to)),3);
      glows.sprite(head,1.05,d.look.head,.34*see,2);glows.sprite(head,.38,d.look.head,.28*see);
      if(st.phase==='race'){
        trails[i].forEach(line=>{
          if(line.length<2) return;
          ribbons.line(line.map(q=>{const k=Math.max(0,1-(flown-q.t)/TRAIL);return {p:q.p,w:.04+.11*k,a:.8*k*k*Math.min(1,st.speed[i]/14)};}),c,cam.eye);
        });
        // a pool of light that runs along the floor
        const line=trails[i][0],pool=[];
        for(let k=0;k<9;k++){const q=line[Math.min(line.length-1,k*3)];if(q) pool.push({p:[q.p[0],.03,q.p[2]],w:.5,a:.30*(1-k/8)});}
        if(pool.length>1) ribbons.line(pool,c);
      } else {
        if(hovering&&streaks>.01){
          const [ex,ez,w]=STREAKS[i];
          for(const s of [-1,1]){
            const a=d.point([.2,0,s*1.0]),from=[a[0],.025,a[2]],to2=[ex,.025,ez+s*w],pts=[];
            for(let k=0;k<=14;k++){const u=k/14,wave=1+.18*Math.sin(u*17-t*13+s+i*2);
              const p=V.lerp(from,to2,u*1.15-.12);pts.push({p,w:(.07+.17*u)*wave,a:Math.min(1,u*5)*(1-u*.35)*.85*wave*streaks});}
            ribbons.line(pts,c);
          }
        }
        const o=d.point([0,-.6,0]);glows.sprite([o[0],.15,o[2]],2.6,c,.20*flick);
      }
    });
    for(const g of gates){
      if(g.pulse<=.01) continue;
      // a frame of light that grows out of the gate as it fades
      const grow=(1-g.pulse)*.9,w=g.width/2+.3+grow,h=g.height+.3+grow,at=(s,y)=>[g.x-g.fwd[1]*s,y,g.z+g.fwd[0]*s];
      const corners=[at(-w,.5),at(-w,h),at(w,h),at(w,.5)];
      for(let e=0;e<3;e++){const pts=[];for(let k=0;k<=6;k++) pts.push({p:V.lerp(corners[e],corners[e+1],k/6),w:.14+.3*g.pulse,a:g.pulse*.9});
        ribbons.line(pts,g.col,cam.eye);}
      for(const c of [corners[1],corners[2]]) glows.sprite(c,1.2+2.2*g.pulse,g.col,.5*g.pulse);
    }
    for(const r of rings){
      if(r.age<0) continue;
      const k=r.age/.8,rad=.5+r.size*(1-(1-k)*(1-k)),pts=[];
      for(let n=0;n<=36;n++){const a=n/36*6.2832;pts.push({p:[r.x+Math.cos(a)*rad,r.y,r.z+Math.sin(a)*rad],w:r.flare?.1+.1*k:.12+.3*k,a:(1-k)*(r.flare?1:.65)});}
      // seen edge-on, the ring round a drone turns towards the camera so that it stays visible
      ribbons.line(pts,r.col,r.flare?cam.eye:undefined);
      if(r.flare) glows.sprite(r.flare.pos,2.4+2.4*k,r.col,.7*(1-k)*(1-k));
    }
    glows.drawSparks();
    // lamps: the four drones, then the twelve fixed lights nearest to the action
    const put=(k,p,col,reach)=>{lampData.set([p[0],p[1],p[2],reach],k*4);lampColors.set(col,k*3);};
    drones.forEach((d,i)=>put(i,[d.pos[0],d.pos[1]-.75,d.pos[2]],d.look.glow.map(v=>v*2.8),d.items[0].hidden?0:6.5));
    const f=cam.focus,near=world.lamps.map(l=>[Math.hypot(l.p[0]-f[0],l.p[2]-f[2])-l.reach,l]).sort((a,b)=>a[0]-b[0]);
    // lamps fade in and out as they join or leave the nearest twelve
    const edge=near[12]?near[12][0]:1e9;
    for(let k=0;k<12;k++){const n=near[k];if(!n){put(4+k,[0,0,0],[0,0,0],0);continue;}
      const w=Math.max(0,Math.min(1,(edge-n[0])/8)),l=n[1];put(4+k,l.p,l.col.map(v=>v*w),l.reach);}
  }
  // confetti cannons at the foot of the FINISH arch
  function cannons(){
    for(const side of [-1,1]){const p=Track.at(world.finishS,side*5.8);const q=Track.at(world.finishS+2,0);
      glows.cannon([p.x,1,p.z],[q.x-p.x,0,q.z-p.z]);}
  }
  return {pick,launch,glows,ribbons,lampData,lampColors,clear,step,draw,cannons,firework:at=>glows.firework(at)};
}
