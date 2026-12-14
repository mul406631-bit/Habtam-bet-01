// Camera director: cinematic shots in "auto", or one fixed style chosen by the player.
function createDirector(race){
  const D=Math.PI/180;
  const at=(s,lat,y)=>{const p=Track.at(s);return [p.x+p.r[0]*lat,y,p.z+p.r[1]*lat];};
  const onStraight=p=>Math.abs(p[0])<14&&p[2]<58&&p[2]>-195;
  function pack(){
    const st=race.state, abs=st.dist.map((d,i)=>d+race.grid[i].s);
    const mean=abs.reduce((a,b)=>a+b)/4, min=Math.min(...abs), max=Math.max(...abs);
    return {mean,min,max,spread:max-min};
  }
  const shots={
    grid(t){return {eye:[.7+Math.sin(t*.21)*.25,1.95+Math.sin(t*.33)*.04,11.6],at:[.7+Math.sin(t*.21)*.08,1.95,-10],fov:40*D,shift:.18,focus:[0,0,-10]};},
    lights(t){const k=RaceModel.ease(0,4.6,t);return {eye:[.7-.7*k,1.95-.65*k,11.6-3.2*k],at:[.7-.7*k,1.95-.15*k,-10],fov:(40+2*k)*D,shift:.18+.03*k,focus:[0,0,-8]};},
    launch(){const p=pack(), m=at(p.mean,0,.8);return {eye:[-7.4,1.15,7.6],at:[m[0]*.4,.9,Math.min(m[2]-1,-5)],fov:50*D,shift:0,focus:[0,0,-8],blur:0};},
    flyby(){const p=pack(), m=at(p.mean,0,.8);return {eye:[-8.1,1.35,-47],at:[m[0]*.5,.8,Math.max(-130,Math.min(-12,m[2]))],fov:50*D,shift:0,focus:[0,0,Math.max(-80,Math.min(-25,m[2]))],blur:.02};},
    chase(){const p=pack(), s=p.min-9.5-p.spread*.12;return {eye:at(s,0,3.1),at:at(p.mean+7,0,.7),fov:50*D,shift:0,focus:at(p.mean,0,0),blur:.075};},
    side(){const p=pack();let eye=at(p.mean+2,-13.5,3.2);
      if(onStraight(eye)) eye=at(p.mean+2,-9.7,2.4);
      return {eye,at:at(p.mean,0,.6),fov:(44+Math.min(30,p.spread*.8))*D,shift:0,focus:at(p.mean,0,0),blur:.03};},
    overhead(){const p=pack();return {eye:at(p.mean-17,7,30+p.spread*.5),at:at(p.mean+6,0,0),fov:46*D,shift:0,focus:at(p.mean,0,0),blur:.02};},
    front(){const p=pack();return {eye:at(p.max+11,-2.4,1.7),at:at(p.mean,0,.8),fov:48*D,shift:0,focus:at(p.mean,0,0),blur:.045};},
    // trackside camera on the winner's side of the road, panning with the winner across the line
    finish(){const st=race.state, w=st.result.order[0]-1, p=at(st.dist[w]+race.grid[w].s,race.grid[w].lat,.75);
      const side=race.grid[w].lat>0?1:-1, near=st.dist[w]>Track.total*.5;
      const z=near?Math.max(-27,Math.min(30,p[2])):30;
      return {eye:[side*7.9,1.45,-17],at:[near?p[0]*.8:0,.75,z],fov:46*D,shift:0,focus:[0,0,-8],blur:0};},
    victory(){const st=race.state, w=st.result.order[0]-1, s=st.dist[w]+race.grid[w].s, lat=race.grid[w].lat;
      return {eye:at(s+9.5,lat*.55,1.5),at:at(s-2,lat*.9,.75),fov:46*D,shift:0,focus:at(s,0,0),blur:.03};},
    podium(t){const a=Math.sin(t*.34)*.42, k=RaceModel.ease(0,3,t), r=15.5-3*k;
      return {eye:[Math.sin(a)*r,3.4-.5*k,-5.4+Math.cos(a)*r],at:[0,1.55,-5.4],fov:42*D,shift:0,focus:[0,0,-5]};}
  };
  // automatic edit of the race, by race time in seconds
  function autoShot(){
    const st=race.state, t=st.simT, T=st.model.winTime;
    if(t<1.35) return 'launch';
    if(t<2.7) return 'flyby';
    if(t>=T+.62) return 'victory';
    if(t>=T-.7) return 'finish';
    if(t<5.6) return 'chase';
    if(t<8.2) return 'side';
    if(t<10.6) return 'overhead';
    if(t<12.6) return 'front';
    return 'chase';
  }
  let current='grid';
  function camera(mode,clock){
    const st=race.state;
    if(st.phase==='betting') current='grid';
    else if(st.phase==='lights') current='lights';
    else if(st.phase==='podium') current='podium';
    else if(!st.model) current='lights';
    else current=(mode==='auto'||st.simT<1.2||st.simT>st.model.winTime-.7)?autoShot():mode;
    const cam=shots[current](current==='grid'?clock:st.time);
    if(current==='chase'||current==='launch'){const k=Math.min(1,st.speed[0]/60)*.018;cam.eye=[cam.eye[0]+Math.sin(clock*47)*k,cam.eye[1]+Math.sin(clock*59)*k,cam.eye[2]];}
    cam.shot=current;return cam;
  }
  return {camera};
}
