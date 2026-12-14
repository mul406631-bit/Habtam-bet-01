(()=>{
  const $=id=>document.getElementById(id);
  const canvas=$('gl'), loading=$('loading'), params=new URLSearchParams(location.search);
  const testing=false;   // real betting: no test switches

  // small 3D pictures of the cars for the selection cards
  function carThumbnails(R,world){
    return world.cars.map(car=>{
      const p=car.pos, cam={eye:[p[0]-4.6,2.0,p[2]-5.4],at:[p[0],.62,p[2]],fov:33*Math.PI/180,shift:0,focus:p};
      R.render(car.items,cam,0,{studio:[.07,.05,.16]});
      const out=document.createElement('canvas');out.width=360;out.height=190;
      const h=canvas.height*.66,w=h*360/190;
      out.getContext('2d').drawImage(canvas,(canvas.width-w)/2,(canvas.height-h)/2,w,h,0,0,360,190);
      return out.toDataURL('image/jpeg',.88);
    });
  }

  const start=()=>{
    let R,world,race,director,ui,audio;
    try{
      R=new Renderer(canvas); world=buildWorld(R);
      race=createRaceController(world,{phase:(p,s)=>{ui.onPhase(p,s);audio.phase(p);flash(p);},winner:n=>{ui.onWinner(n);audio.winner();},firework:()=>audio.firework()});
      director=createDirector(race);audio=createAudio(race,world);
    }catch(e){ console.error(e); loading.textContent='3D could not start: '+e.message; return; }

    let quality='auto';
    function setQuality(q){quality=q;R.setTier(q==='high'?0:q==='low'?3:R.startTier);}
    ui=createUI(race,{quality:()=>quality,setQuality,audio});
    ui.setThumbs(carThumbnails(R,world));
    loadModels();
    // optional .glb cars listed in assets/models.js; the built-in car stays if one fails
    async function loadModels(){
      const list=typeof CAR_MODELS==='undefined'?[]:CAR_MODELS;
      await Promise.all(world.cars.map(async(car,i)=>{
        if(!list[i]) return;
        try{
          const model=await GLB.loadCar(R,list[i]),plate=car.parts[car.parts.length-1];
          const lift=M.translate(0,0,model.rear-2.22);
          const parts=[...model.parts,plate];
          for(const old of car.items){const k=world.items.indexOf(old);if(k>=0)world.items.splice(k,1);}
          car.parts=parts;car.wheels=model.wheels;car.items=[...parts,...model.wheels.map(w=>w.item)];world.items.push(...car.items);
          const update=car.update;car.update=()=>{update();plate.model=M.mul(plate.model,lift);};car.update();
        }catch(e){console.warn(`Car ${i+1} model not loaded: ${e.message}`);}
      }));
      if(list.some(Boolean)) ui.setThumbs(carThumbnails(R,world));
    }
    function flash(p){const f=$('flash');f.classList.remove('go');void f.offsetWidth;if(p==='podium'||p==='betting')f.classList.add('go');}

    let mode='auto', yaw=0, pitch=0, drag=null, clock=0;
    const buttons=[...document.querySelectorAll('#cams button')];
    buttons.forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.view;buttons.forEach(x=>x.classList.toggle('on',x===b));}));
    // drag to look around while betting is open
    canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
    canvas.addEventListener('pointermove',e=>{if(!drag||race.state.phase!=='betting')return;yaw-=(e.clientX-drag[0])*.005;pitch=Math.max(-.15,Math.min(.6,pitch+(e.clientY-drag[1])*.004));drag=[e.clientX,e.clientY];});
    canvas.addEventListener('pointerup',()=>drag=null);canvas.addEventListener('pointercancel',()=>drag=null);
    canvas.addEventListener('dblclick',()=>yaw=pitch=0);

    function orbit(cam){
      if(race.state.phase!=='betting'){yaw=pitch=0;return cam;}
      if(!yaw&&!pitch) return cam;
      const pivot=[0,.8,-2.5], d=V.sub(cam.eye,pivot), r=V.len(d);
      const a=Math.atan2(d[0],d[2])+yaw, el=Math.max(.03,Math.min(1.45,Math.asin(d[1]/r)+pitch));
      const eye=[pivot[0]+Math.sin(a)*Math.cos(el)*r,pivot[1]+Math.sin(el)*r,pivot[2]+Math.cos(a)*Math.cos(el)*r];
      eye[0]=Math.max(-9.8,Math.min(9.8,eye[0]));
      return {...cam,eye,at:V.lerp(cam.at,pivot,Math.min(1,Math.abs(yaw)+Math.abs(pitch)))};
    }

    let paused=testing&&params.has('pause');
    const manual=testing&&params.has('manual'); // frames drawn only on request (test captures)
    // small hook used for automated testing
    const hook={race,ui,audio,R,world,setPaused:v=>paused=v,advance(seconds){for(let t=0;t<seconds-1e-6;t+=1/60){race.update(1/60);clock+=1/60;}ui.update();return {phase:race.state.phase,simT:race.state.simT};}};
    if(testing) window.__game=hook;

    let last=performance.now(), due=0, frames=0, acc=0, slow=0, fast=0, upgrades=0;
    function frame(now){
      // cap at 60 frames per second to save battery on 90/120 Hz screens
      if(!manual){ if(now<due-1.5){requestAnimationFrame(frame);return;} due=Math.max(due+1000/60,now-8); }
      const real=(now-last)/1000, dt=Math.min(.1,real); last=now;
      if(!paused){race.update(dt);clock+=dt;}
      const cam=orbit(director.camera(mode,clock));
      world.update(clock);ui.update();audio.update(dt,cam);
      R.render(world.items,cam,clock,{particles:race.particles,blur:cam.blur?cam.blur*Math.min(1,race.state.speed[0]/70):0});
      frames++;acc+=real;
      if(acc>=1){
        const fps=frames/acc;ui.setFps(fps);frames=0;acc=0;
        // automatic quality: step down when slow, cautiously back up when fast again
        if(quality==='auto'&&!document.hidden&&!(testing&&params.has('fixed'))){
          slow=fps<40?slow+1:0;fast=fps>57?fast+1:0;
          if(slow>=3){slow=0;R.setTier(R.tier+1);}
          else if(fast>=12&&R.tier>R.startTier&&upgrades<2){fast=0;upgrades++;R.setTier(R.tier-1);}
        }
      }
      loading.classList.add('done');
      if(!manual) requestAnimationFrame(frame);
    }
    hook.render=()=>frame(performance.now());
    requestAnimationFrame(frame);
  };
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();setTimeout(()=>location.reload(),600);});
  API.ready.then(()=>setTimeout(start,50)).catch(e=>{loading.textContent=(e&&e.message)||'Could not reach the game server';});
})();
