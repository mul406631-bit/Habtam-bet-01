// Camera director: cinematic shots in "auto", or one fixed style chosen by the player.
// Cameras that travel through the gates stay inside their openings.
function createDirector(race,drones){
  const D=Math.PI/180, ease=RaceModel.ease;
  const st=race.state, C=race.course, F=C.FINISH, calm=matchMedia('(prefers-reduced-motion:reduce)');
  // middle of the pack, and how strung out it is, measured along the course
  const pack=()=>{
    const min=Math.min(...st.s),max=Math.max(...st.s),mean=st.s.reduce((a,b)=>a+b)/4;
    return {mean,min,max,spread:max-min};
  };
  const leader=()=>race.standings()[0]-1;
  // keep a camera inside the hall
  const inside=p=>{const ex=(p[0]-OVAL.x)/(OVAL.a-2.5),ez=(p[2]-OVAL.z)/(OVAL.b-2.5),out=Math.hypot(ex,ez);
    if(out>1){p[0]=OVAL.x+(p[0]-OVAL.x)/out;p[2]=OVAL.z+(p[2]-OVAL.z)/out;}return p;};
  // a point beside the course: metres raced, metres to the right, height
  const spot=(s,side,y)=>{const p=Track.at(C.START+s,side);return inside([p.x,y,p.z]);};
  const mid=(s,y=2.6)=>spot(s,0,y);
  const shots={
    // waiting: the framing of the reference picture, drifting very slightly
    lineup(){const k=Math.sin(race.clock*.5)*.04;return {eye:[0,3.2+k,0],at:[1,3.2+k,0],fov:36*D,shift:.15,focus:[17,0,-1]};},
    // sweeping round behind the drones while they wait for the start
    ready(){const k=ease(0,3.8,st.time);
      return {eye:spot(-12.5+2*k,-5.2+4.4*k,5.4-.7*k),at:mid(3,2.6-.2*k),fov:(52-5*k)*D,shift:.04,focus:mid(0,0)};},
    launch(){const p=pack();return {eye:spot(p.min-10.5+st.simT*1.1,-4.6,2.7),at:mid(p.mean+4,2.7),fov:50*D,shift:.03,focus:mid(p.mean,0),blur:.012};},
    chase(){const p=pack();return {eye:spot(p.min-11.5,0,5.2),at:mid(p.mean+7,2.2),fov:50*D,shift:.03,focus:mid(p.mean,0),blur:.045};},
    // travelling alongside, from the outside of the course
    side(){const p=pack(),w=Math.min(20,Math.max(0,p.spread-6));
      return {eye:spot(p.mean-3-w*.2,-13.5,4.2),at:mid(p.mean+1,2.6),fov:(44+w*.7)*D,shift:.03,focus:mid(p.mean,0),blur:.02};},
    // looking back at the leader
    close(){const i=leader(),d=drones[i];
      return {eye:spot(st.s[i]+6.4,RaceModel.SLOTS[i][0]*.35,d.pos[1]+1.15),at:[d.pos[0],d.pos[1]-.15,d.pos[2]],fov:42*D,shift:0,focus:d.pos,blur:.012};},
    front(){const p=pack();return {eye:spot(p.max+12.5,0,4.0),at:mid(p.mean,2.6),fov:48*D,shift:.03,focus:mid(p.mean,0),blur:.02};},
    top(){const p=pack();return {eye:spot(p.mean-14,-5,14),at:mid(p.mean+4,1),fov:(44+Math.min(18,p.spread*.5))*D,shift:0,focus:mid(p.mean,0),blur:.012};},
    // high beside the course just past the line: the drones come through the arch towards it
    finish(){const i=st.result.winner-1,line=C.D+C.NOSE,s=Math.max(line-9,Math.min(line+3,st.s[i]));
      return {eye:spot(line+11,5.0,5.8),at:mid(s-1.5,2.7),fov:48*D,shift:.05,focus:mid(line,0),blur:0};},
    // flying backwards in front of the winner after the line
    victory(){const i=st.result.winner-1,d=drones[i],k=Math.max(0,st.simT-st.model.winTime-1.2),
        side=RaceModel.SLOTS[i][0]*(.9-Math.min(1.5,k*.5));
      return {eye:spot(st.s[i]+7.2,side,d.pos[1]+.8),at:[d.pos[0],d.pos[1]-.1,d.pos[2]],fov:40*D,shift:0,focus:d.pos,blur:.02};},
    // the winner in front of the arch
    celebration(){const k=ease(0,5,st.time),a=Math.sin(st.time*.33)*.2,r=9.4-1.8*k,s=race.SPOTS[0][0];
      const at=Track.at(s-1.5,0),h=at.h+a;
      return {eye:inside([at.x+Math.cos(h)*(r+1.5),3.4-.2*k,at.z+Math.sin(h)*(r+1.5)]),at:[at.x,3.4,at.z],fov:46*D,shift:.05,focus:[at.x,0,at.z]};}
  };
  // automatic edit of the race: [seconds from the start, shot]
  const PLAN=[[0,'launch'],[3.6,'chase'],[9,'side'],[14.5,'front'],[19,'top'],[23.5,'side'],[28,'close'],[32.5,'chase'],[38,'side']];
  function autoShot(){
    const t=st.simT,T=st.model.winTime;
    if(t>=T+1.25) return 'victory';
    if(t>=T-1.15) return 'finish';
    if(t>=T-6) return 'chase';
    // the plan is stretched to the race length set in api.js
    let name=PLAN[0][1];for(const [from,shot] of PLAN) if(t>=from*(T-6)/46) name=shot;
    return name;
  }
  function camera(mode){
    let name;
    if(st.phase==='betting') name='lineup';
    else if(st.phase==='ready') name='ready';
    else if(st.phase==='celebration') name='celebration';
    // the player's chosen view is used in mid-race; start and finish stay directed
    else name=(mode==='auto'||st.simT<2||st.simT>st.model.winTime-1.15)?autoShot():mode;
    const cam=shots[name]();
    if(st.phase==='race'&&name!=='finish'&&!calm.matches){const k=Math.min(1,st.speed[0]/24)*.012;
      cam.eye=[cam.eye[0],cam.eye[1]+Math.sin(race.clock*27)*k,cam.eye[2]+Math.sin(race.clock*21)*k*.6];}
    cam.shot=name;return cam;
  }
  return {camera};
}
