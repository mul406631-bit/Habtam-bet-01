// Starts everything and runs the frame loop.
(()=>{
  const $=id=>document.getElementById(id);
  const canvas=$('gl'), loading=$('loading'), params=new URLSearchParams(location.search);
  const testing=false;   // real betting: no test switches
  // the little picture of each boat in the selector, taken from the 3D model itself
  function pictureOf(boat){
    const parts=boat.items.filter(it=>!it.hidden),was=parts.map(it=>it.model);
    // bow to the lower left, with the sun on the side we see
    parts.forEach(it=>it.model=M.rotY(-2.38));
    const url=R_.portrait(parts,{eye:[0,3.4,8.8],at:[0,.9,0],fov:.37,focus:[0,0,0]},300,212);
    parts.forEach((it,i)=>it.model=was[i]);
    return url;
  }
  let R_;
  function start(){
    let R,world,boats,race,director,hud,ui,audio,thumbs;
    try{
      R=R_=new Renderer(canvas);world=buildWorld(R);
      boats=TEAMS.map((team,i)=>BoatFactory.createBoat(R,i));
      race=createRaceController(world,boats,{
        phase:p=>{if(ui){hud.onPhase(p);audio.phase(p);ui.onPhase(p);}},
        count:n=>{if(ui){hud.onCount(n);audio.count(n);}},
        winner:n=>{if(ui){hud.onWinner(n);audio.winner();}},
        firework:()=>audio&&audio.firework()});
      director=createDirector(race,boats);audio=createAudio(race,boats,world.fall);
      hud=createHud(race,boats,{lead:n=>audio.lead(n),finalLap:()=>audio.finalLap()});
      thumbs=boats.map(pictureOf);
    }catch(e){console.error(e);loading.textContent='3D ሊጀምር አልቻለም፦ '+e.message;return;}
    const items=[...world.items,...boats.flatMap(b=>b.items)];

    let view='auto',yaw=0,pitch=0,drag=null,size=0;
    const buttons=[...document.querySelectorAll('#cams button')];
    buttons.forEach(b=>b.addEventListener('click',()=>{view=b.dataset.view;buttons.forEach(x=>x.classList.toggle('on',x===b));}));
    // true when the published page turns the game sideways on an upright phone
    const turned=()=>!!$('stage')&&matchMedia('(orientation:portrait) and (max-width:700px)').matches;
    canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
    canvas.addEventListener('pointermove',e=>{if(!drag||race.state.phase!=='betting')return;let dx=e.clientX-drag[0],dy=e.clientY-drag[1];
      if(turned())[dx,dy]=[dy,-dx];
      yaw-=dx*.005;pitch=Math.max(-.2,Math.min(.9,pitch+dy*.004));drag=[e.clientX,e.clientY];});
    for(const ev of ['pointerup','pointercancel']) canvas.addEventListener(ev,()=>drag=null);
    canvas.addEventListener('dblclick',()=>yaw=pitch=0);
    // drag to look around the boats while waiting for the start
    function orbit(cam){
      if(race.state.phase!=='betting'){yaw=pitch=0;return cam;}
      if(!yaw&&!pitch) return cam;
      const pivot=[26,1.2,-2],d=V.sub(cam.eye,pivot),r=V.len(d);
      const a=Math.atan2(d[0],d[2])+yaw,el=Math.max(.04,Math.min(1.35,Math.asin(d[1]/r)+pitch));
      const eye=[pivot[0]+Math.sin(a)*Math.cos(el)*r,pivot[1]+Math.sin(el)*r,pivot[2]+Math.cos(a)*Math.cos(el)*r];
      eye[2]=Math.max(-27,Math.min(60,eye[2]));eye[1]=Math.max(1,eye[1]);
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
    ui=createUI(race,boats,{thumbs,audio,instant:testing&&params.has('manual'),quality:()=>quality,
      setQuality(q){quality=q;R.setTier(q==='high'?0:q==='low'?3:R.startTier);}});

    let paused=testing&&params.has('pause');
    const manual=testing&&params.has('manual');
    let last=performance.now(),due=0,frames=0,acc=0,slow=0,fps=0,lastTarget=0;
    function frame(now){
      // 60 frames per second for the race; 30 while waiting, which saves battery
      const target=race.state.phase==='betting'&&!drag?30:60;
      if(!manual){if(now<due-1.5){requestAnimationFrame(frame);return;}due=Math.max(due+1000/target,now-8);}
      const real=(now-last)/1000,dt=Math.min(.1,real);last=now;
      if(!paused) race.update(dt);
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(size!==w*10000+h){size=w*10000+h;document.documentElement.style.setProperty('--u',Math.min(w/1672,h/941)+'px');}
      const cam=orbit(director.camera(view));
      R.render(items,cam,race.clock,{particles:race.spray,blur:(cam.blur||0)*Math.min(1,race.state.speed[0]/30),flow:race.flow,boats:race.foam});
      hud.update();ui.update(project);audio.update(dt,cam);
      if(target!==lastTarget){frames=0;acc=0;slow=0;lastTarget=target;}
      frames++;acc+=real;
      if(acc>=1){fps=frames/acc;frames=0;acc=0;ui.setFps(fps);
        if(quality==='auto'&&!(testing&&params.has('fixed'))&&!document.hidden){slow=fps<target*.63?slow+1:0;if(slow>=3){slow=0;R.setTier(R.tier+1);}}}
      loading.classList.add('done');
      if(!manual) requestAnimationFrame(frame);
    }
    if(testing) window.__game={R,race,boats,world,items,director,hud,ui,audio,render:()=>frame(performance.now()),
      advance(s){for(let t=0;t<s-1e-6;t+=1/60)race.update(1/60);hud.update();ui.update(project);return {phase:race.state.phase,simT:race.state.simT,time:race.state.time};},
      setView(v){view=v;},stats:()=>({...R.stats,fps,tier:R.tier})};
    requestAnimationFrame(frame);
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();setTimeout(()=>location.reload(),600);});
  API.ready.then(()=>setTimeout(start,50)).catch(e=>{loading.textContent=(e&&e.message)||'Could not reach the game server';});
})();
