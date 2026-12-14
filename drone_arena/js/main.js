// Starts everything and runs the frame loop.
(()=>{
  const $=id=>document.getElementById(id);
  const canvas=$('gl'), loading=$('loading'), params=new URLSearchParams(location.search);
  const testing=false;   // real betting: no test switches

  // the little picture of each drone in the selector, taken from the 3D model itself
  function pictureOf(R,drone){
    const was={pos:drone.pos,heading:drone.heading,pitch:drone.pitch,roll:drone.roll};
    // seen from the front left and a little from above, as on the reference picture
    Object.assign(drone,{pos:[0,0,0],heading:2.12,pitch:-.04,roll:0});drone.update(0);
    // a white lamp in front and one in the drone's own colour behind
    const lamps=new Float32Array(LAMPS*4),cols=new Float32Array(LAMPS*3);
    lamps.set([1.5,3,4,12, -2.5,.5,-2,8]);cols.set([2.2,2.2,2.6,...drone.look.glow.map(c=>c*3)]);
    const url=R.portrait(drone.items.filter(it=>!it.blend),{eye:[0,3.0,7.2],at:[0,-.06,0],fov:.365,focus:[0,0,0]},300,200,lamps,cols);
    Object.assign(drone,was);drone.update(0);
    return url;
  }
  function start(){
    let R,world,drones,race,director,hud,lighting,ui,audio,thumbs;
    try{
      R=new Renderer(canvas);world=buildArena(R);
      drones=[0,1,2,3].map(i=>DroneFactory.createDrone(R,i));
      race=createRaceController(world,drones,{
        phase:p=>{if(p==='ready'||p==='betting'||p==='celebration')lighting&&lighting.clear();if(ui){hud.onPhase(p);audio.phase(p);ui.onPhase(p);}},
        count:n=>{if(ui){hud.onCount(n);audio.count(n);}},
        launch:()=>lighting.launch(),
        winner:n=>{if(ui){hud.onWinner(n);audio.winner();}lighting.cannons();},
        firework:at=>{lighting.firework(at);audio&&audio.firework();}});
      lighting=createLighting(world,drones,race);director=createDirector(race,drones);audio=createAudio(race);
      hud=createHud(race,drones,{lead:n=>audio.lead(n),finalLap:()=>audio.finalLap()});
      thumbs=drones.map(d=>pictureOf(R,d));
    }catch(e){console.error(e);loading.textContent='3D ሊጀምር አልቻለም፦ '+e.message;return;}
    const items=[...world.items,...drones.flatMap(d=>d.items)];

    let view='auto',yaw=0,pitch=0,drag=null,size=0;
    const buttons=[...document.querySelectorAll('#cams button')];
    buttons.forEach(b=>b.addEventListener('click',()=>{view=b.dataset.view;buttons.forEach(x=>x.classList.toggle('on',x===b));}));
    // true when the published page turns the game sideways on an upright phone
    const turned=()=>!!$('stage')&&matchMedia('(orientation:portrait) and (max-width:700px)').matches;
    canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
    canvas.addEventListener('pointermove',e=>{if(!drag||race.state.phase!=='betting')return;let dx=e.clientX-drag[0],dy=e.clientY-drag[1];
      if(turned())[dx,dy]=[dy,-dx];
      yaw-=dx*.005;pitch=Math.max(-.3,Math.min(.9,pitch+dy*.004));drag=[e.clientX,e.clientY];});
    for(const ev of ['pointerup','pointercancel']) canvas.addEventListener(ev,()=>drag=null);
    canvas.addEventListener('dblclick',()=>yaw=pitch=0);
    // drag to look around the drones while waiting for the start
    function orbit(cam){
      if(race.state.phase!=='betting'){yaw=pitch=0;return cam;}
      if(!yaw&&!pitch) return cam;
      const pivot=[15,2.1,-1],d=V.sub(cam.eye,pivot),r=V.len(d);
      const a=Math.atan2(d[0],d[2])+yaw,el=Math.max(.03,Math.min(1.35,Math.asin(d[1]/r)+pitch));
      const eye=[pivot[0]+Math.sin(a)*Math.cos(el)*r,pivot[1]+Math.sin(el)*r,pivot[2]+Math.cos(a)*Math.cos(el)*r];
      // stay inside the hall
      const ex=(eye[0]-OVAL.x)/(OVAL.a-3),ez=(eye[2]-OVAL.z)/(OVAL.b-3),out=Math.hypot(ex,ez);
      if(out>1){eye[0]=OVAL.x+(eye[0]-OVAL.x)/out;eye[2]=OVAL.z+(eye[2]-OVAL.z)/out;}
      eye[1]=Math.max(.8,Math.min(24,eye[1]));
      const k=Math.min(1,Math.abs(yaw)+Math.abs(pitch));
      return {...cam,eye,at:V.lerp(cam.at,pivot,k),shift:cam.shift*(1-k)};
    }
    // graphics: automatic, or fixed by the player in Settings
    let quality='auto';
    // screen position (in the screen layer's own pixels) of a point in the 3D scene
    function project(x,y,z){
      const m=R.viewProj,w=m[3]*x+m[7]*y+m[11]*z+m[15];if(w<=.1) return null;
      const sx=(m[0]*x+m[4]*y+m[8]*z+m[12])/w,sy=(m[1]*x+m[5]*y+m[9]*z+m[13])/w;
      if(Math.abs(sx)>.96||Math.abs(sy)>.9) return null;
      return [(sx+1)/2*canvas.clientWidth,(1-sy)/2*canvas.clientHeight];
    }
    ui=createUI(race,drones,{thumbs,audio,picked:(n,bet)=>lighting.pick(n-1,bet),instant:testing&&params.has('manual'),quality:()=>quality,
      setQuality(q){quality=q;R.setTier(q==='high'?0:q==='low'?3:R.startTier);}});
    // one step of the whole game
    function step(dt){race.update(dt);lighting.step(dt);const st=race.state;
      world.update(race.clock,st.phase==='celebration'?drones[st.result.winner-1].pos:null);}

    let paused=testing&&params.has('pause');
    const manual=testing&&params.has('manual');
    let last=performance.now(),due=0,frames=0,acc=0,slow=0,fps=0,lastTarget=0;
    function frame(now){
      // 60 frames per second for the race; 30 while waiting, which saves battery
      const target=race.state.phase==='betting'&&!drag?30:60;
      if(!manual){if(now<due-1.5){requestAnimationFrame(frame);return;}due=Math.max(due+1000/target,now-8);}
      const real=(now-last)/1000,dt=Math.min(.1,real);last=now;
      if(!paused) step(dt);
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(size!==w*10000+h){size=w*10000+h;document.documentElement.style.setProperty('--u',Math.min(w/1672,h/941)+'px');}
      const cam=orbit(director.camera(view));
      // the long floor lines belong to the picture's viewpoint; they fade as you look around
      lighting.draw(cam,Math.max(0,1-(Math.abs(yaw)+Math.abs(pitch))*3));
      R.render(items,cam,race.clock,{lamps:lighting.lampData,lampColors:lighting.lampColors,trails:lighting.ribbons,glows:lighting.glows,
        blur:(cam.blur||0)*Math.min(1,race.state.speed[0]/24)});
      hud.update();ui.update(project);audio.update(dt);
      if(target!==lastTarget){frames=0;acc=0;slow=0;lastTarget=target;}
      frames++;acc+=real;
      if(acc>=1){fps=frames/acc;frames=0;acc=0;ui.setFps(fps);
        if(quality==='auto'&&!(testing&&params.has('fixed'))&&!document.hidden){slow=fps<target*.63?slow+1:0;if(slow>=3){slow=0;R.setTier(R.tier+1);}}}
      loading.classList.add('done');
      if(!manual) requestAnimationFrame(frame);
    }
    if(testing) window.__game={R,race,drones,world,items,director,hud,lighting,ui,audio,render:()=>frame(performance.now()),
      advance(s){for(let t=0;t<s-1e-6;t+=1/60)step(1/60);hud.update();ui.update(project);return {phase:race.state.phase,simT:race.state.simT,time:race.state.time};},
      setView(v){view=v;},stats:()=>({...R.stats,fps,tier:R.tier,glows:lighting.glows.count,ribbons:lighting.ribbons.count})};
    requestAnimationFrame(frame);
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();setTimeout(()=>location.reload(),600);});
  API.ready.then(()=>setTimeout(start,50),e=>{loading.textContent='ጨዋታው ሊጫን አልቻለም። ወደ ሎቢ ተመልሰው እንደገና ይሞክሩ። ('+(e&&e.message||e)+')';});
})();
