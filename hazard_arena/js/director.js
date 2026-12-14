// The cameras: the picture view while waiting, then following the car through the run.
function createDirector(){
  const C=Course, smooth=C.smooth, D=C.DECK;
  const mix=(a,b,k)=>({eye:V.lerp(a.eye,b.eye,k),at:V.lerp(a.at,b.at,k)});
  let last={eye:View.EYE,at:[0,7,-16]},from=null,angle=0;
  // drag to look around; the picture view drifts slowly to stay alive
  function hero(t,yaw,lift){
    const a=yaw+Math.sin(t*.19)*.018, e=lift+Math.sin(t*.14)*.008, pivot=[0,View.EYE[1],-16], r=16;
    const eye=[pivot[0]+Math.sin(a)*Math.cos(e)*r,pivot[1]+Math.sin(e)*r,pivot[2]+Math.cos(a)*Math.cos(e)*r];
    const k=Math.min(1,Math.abs(yaw)+Math.abs(lift)*2);
    return {eye,at:V.lerp(pivot,[0,5.6,-16],k),fov:View.FOV,shift:View.SHIFT*(1-k),focus:[0,4,-18]};
  }
  // behind and beside the car; yaw and lift are the player's drag
  function chase(car,yaw=0,lift=0){
    // heights follow the road more than the jumps, so jumps look high
    const base=D+C.RIDE+(car.s<C.S[10]-7?2.4*smooth(C.S[10]-24,C.S[10]-7,car.s):0), y=base+(car.pos[1]-base)*.6, x=car.pos[0], z=car.pos[2]*.5;
    const a=-.74+yaw, r=11.6;
    return {eye:[x+Math.sin(a)*r,y+3.0+lift*9,z+Math.cos(a)*r],at:[x+3.4,y+.7,z]};
  }
  // how much the camera has stepped back for the loop (0 to 1)
  const atLoop=s=>smooth(C.LOOP_A-24,C.LOOP_A-7,s)*(1-smooth(C.LOOP_A+C.LOOP_LEN+1,C.LOOP_A+C.LOOP_LEN+17,s));
  function driving(car,t,yaw,lift){
    let cam=chase(car,yaw,lift);
    // step back to watch the whole loop
    const A=C.LOOP_A,loop=atLoop(car.s);
    if(loop>0) cam=mix(cam,{eye:[A-9+yaw*8,D+5.2+lift*9,19.5],at:[A+.6,D+4.3,0]},loop);
    // the last jump seen from in front, running ahead of the car through the finish gate
    const end=smooth(37.2,38.9,t)*(1-smooth(41.2,42.6,t));
    if(end>0) cam=mix(cam,{eye:[car.pos[0]+9.5+yaw*8,D+2.6+lift*9,13],at:[car.pos[0]-.4,car.pos[1]+1.5,0]},end);
    const stop=smooth(41.2,42.8,t);
    if(stop>0) cam=mix(cam,{eye:[car.pos[0]+9.5,car.pos[1]+2.4,9.5],at:[car.pos[0]-1.5,car.pos[1]+1.2,0]},stop);
    return cam;
  }
  function camera(run,car,wreck,clock,yaw,lift){
    const st=run.state;
    if(st.phase==='betting'){from=null;return hero(clock,yaw,lift);}
    let cam;
    if(st.phase==='ready'){
      // swing round from the front of the car to the chasing place
      const k=smooth(.2,3.1,st.time),a=1.05+(-.74-1.05)*k,r=10+1.6*k,p=car.pos;
      cam={eye:[p[0]+Math.sin(a)*r,p[1]+1.3+1.7*k,p[2]*.5+Math.cos(a)*r],at:[p[0]+3.4*k,p[1]+.2+.5*k,p[2]*.5]};
    } else if(st.phase==='crashed'){
      if(!from){from=last;angle=Math.atan2(last.eye[0]-car.pos[0],last.eye[2]-car.pos[2]);angle=Math.max(-1,Math.min(.9,angle));}
      const c=car.pos,a=angle+st.time*.13+yaw,r=15.5,w=[wreck[0],Math.max(D-1.6,wreck[1]),wreck[2]];
      const at=V.lerp(c,w,.55),want={eye:[c[0]+Math.sin(a)*r+1.5,Math.max(c[1],D+1)+3.6+lift*9,c[2]+Math.cos(a)*r],at};
      cam=mix(from,want,smooth(0,.9,st.time));
    } else { cam=driving(car,st.t,yaw,lift); from=null; }
    // a jolt when the blast goes off
    if(st.phase==='crashed'){const j=st.time-.22;if(j>0&&j<.6){const k=(1-j/.6)*.35;cam={eye:[cam.eye[0]+Math.sin(j*91)*k,cam.eye[1]+Math.sin(j*73)*k,cam.eye[2]],at:cam.at};}}
    last=cam;
    // the picture sits a little high, to leave room for the bet panels (less at the tall loop)
    return {...cam,fov:50*Math.PI/180,shift:.13-(st.phase==='run'?.1*atLoop(car.s):0),focus:[car.pos[0]+3,D,0]};
  }
  return {camera};
}
