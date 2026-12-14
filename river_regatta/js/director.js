// Camera director: cinematic shots in "auto", or one fixed style chosen by the player.
function createDirector(race,boats){
  const D=Math.PI/180, ease=RaceModel.ease;
  const st=race.state, calm=matchMedia('(prefers-reduced-motion:reduce)');
  // middle of the pack, and how strung out it is, measured along the course
  const pack=()=>{
    const min=Math.min(...st.s),max=Math.max(...st.s),mean=st.s.reduce((a,b)=>a+b)/4;
    return {mean,min,max,spread:max-min};
  };
  const leader=()=>race.standings()[0]-1;
  // a point beside the course: distance along it, metres to the right, height
  const spot=(s,side,y)=>{const p=Track.at(s,side);return [p.x,y,p.z];};
  const shots={
    // waiting: the framing of the reference picture, drifting very slightly
    lineup(){const k=Math.sin(race.clock*.5)*.05;return {eye:[0,3.2+k,0],at:[1,3.2+k,0],fov:36*D,shift:.15,focus:[26,0,-2]};},
    ready(){const k=ease(0,3.8,st.time);
      return {eye:spot(-29+8*k,-2.4+2.6*k,6-2.4*k),at:spot(1,0,2.9-1.3*k),fov:(47-4*k)*D,shift:.04,focus:spot(-3,0,0)};},
    launch(){const p=pack();return {eye:spot(p.min-13+st.simT*1.2,-8,2.6),at:spot(p.mean+2,0,1),fov:46*D,shift:.04,focus:spot(p.mean,0,0),blur:.012};},
    chase(){const p=pack();return {eye:spot(p.min-13,-1.5,5.2),at:spot(p.mean+8,0,.8),fov:50*D,shift:.04,focus:spot(p.mean,0,0),blur:.05};},
    // travelling alongside, from the inside of the course
    side(){const p=pack(),w=Math.min(18,Math.max(0,p.spread-6));
      return {eye:spot(p.mean-5-w*.2,-15-w*.45,3.8+w*.12),at:spot(p.mean+1,0,1.1),fov:42*D,shift:.06,focus:spot(p.mean,0,0),blur:.02};},
    close(){const i=leader(),s=st.s[i]-race.NOSE,side=race.LANES[i];
      return {eye:spot(s+5.5,side-8.5,2.4),at:spot(s-.4,side,1.35),fov:38*D,shift:0,focus:spot(s,side,0),blur:.015};},
    front(){const p=pack();return {eye:spot(p.max+13,-4.5,3),at:spot(p.mean,0,1.2),fov:46*D,shift:.03,focus:spot(p.mean,0,0),blur:.025};},
    top(){const p=pack();return {eye:spot(p.mean-15,-9,21),at:spot(p.mean+3,0,0),fov:(42+Math.min(16,p.spread*.4))*D,shift:0,focus:spot(p.mean,0,0),blur:.012};},
    // fixed just beyond the line: the boats come through the gate toward the camera
    finish(){const i=st.result.winner-1,x=Math.max(129,Math.min(150,boats[i].pos[0]+3));
      return {eye:[161,3.9,19],at:[x-4,2.9,28.5],fov:42*D,shift:.04,focus:[141,0,28],blur:0};},
    // circling the winner after the line
    victory(){const b=boats[st.result.winner-1],a=b.heading+.75-Math.max(0,st.simT-st.model.winTime-1)*.12;
      const x=b.pos[0]+Math.cos(a)*10,z=b.pos[2]+Math.sin(a)*10;
      return {eye:[x,2.9,z],at:[b.pos[0],1.5,b.pos[2]],fov:40*D,shift:0,focus:b.pos,blur:.02};},
    celebration(){const [x,z]=race.SPOTS[0],a=Math.PI+.1+Math.sin(st.time*.3)*.28,r=21-5*ease(0,4,st.time);
      return {eye:[x+Math.cos(a)*r,3.9,z+Math.sin(a)*r],at:[x+4,2.9,z],fov:42*D,shift:.07,focus:[x,0,z]};}
  };
  // automatic edit of the race: [seconds from the start, shot]
  const PLAN=[[0,'launch'],[3.4,'chase'],[8,'side'],[13.5,'top'],[17,'front'],[21.5,'side'],[26.5,'close'],[30.5,'chase'],[35,'side']];
  function autoShot(){
    const t=st.simT,T=st.model.winTime;
    if(t>=T+1.25) return 'victory';
    if(t>=T-1.7) return 'finish';
    if(t>=T-6) return 'chase';
    // the plan is stretched to the race length set in api.js
    let name=PLAN[0][1];for(const [from,shot] of PLAN) if(t>=from*(T-6)/39) name=shot;
    return name;
  }
  function camera(mode){
    let name;
    if(st.phase==='betting') name='lineup';
    else if(st.phase==='ready') name='ready';
    else if(st.phase==='celebration') name='celebration';
    // the player's chosen view is used in mid-race; start and finish stay directed
    else name=(mode==='auto'||st.simT<2||st.simT>st.model.winTime-1.7)?autoShot():mode;
    const cam=shots[name]();
    if(st.phase==='race'&&name!=='finish'){const k=Math.min(1,st.speed[0]/30)*.016;
      cam.eye=[cam.eye[0],cam.eye[1]+Math.sin(race.clock*27)*k,cam.eye[2]+Math.sin(race.clock*21)*k*.6];
      const jolt=calm.matches?0:Math.pow(Math.max(0,1-st.simT/1.1),2)*.13;
      if(jolt){cam.eye=V.add(cam.eye,[Math.sin(race.clock*53)*jolt*.6,Math.sin(race.clock*67)*jolt,Math.cos(race.clock*41)*jolt*.6]);}}
    cam.shot=name;return cam;
  }
  return {camera};
}
