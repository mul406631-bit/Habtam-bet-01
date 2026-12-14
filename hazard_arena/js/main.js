// Starts everything and runs the frame loop.
(()=>{
  const $=id=>document.getElementById(id);
  const canvas=$('gl'), loading=$('loading'), params=new URLSearchParams(location.search);
  const testing=API.config.demo&&params.has('test');
  if(testing&&params.has('countdown')) API.config.countdownSeconds=+params.get('countdown');
  function start(){
    let R,car,stage,course,blast,fx,run,director,hud,casino,audio,juice;
    try{
      R=new Renderer(canvas);R.texture(Atlas.paint());
      car=CarFactory.create(R);stage=buildStage(R,car);course=buildCourse(R);blast=createBlast(R,car);
      fx=createEffects(2600);director=createDirector();
      run=createRun({
        phase:p=>{audio.phase(p);hud.on.phase(p);casino.on.phase(p);if(p==='betting'||p==='ready'){blast.clear();juice.clear();mark=0;splashed=false;}},
        count:n=>{audio.count(n);hud.on.count(n);},warn:i=>{audio.warn();hud.on.warn(i);},wave:i=>hud.on.wave(i),
        crashed:x=>{
          // the strike comes from the hazard ahead if it is close, otherwise from the helicopter
          const t=run.state.t,at=Course.carAt(t),speed=(Course.X(Course.distance(t+.05))-Course.X(Course.distance(t)))/.05;
          const i=Math.max(1,Math.min(10,Math.ceil(t/4-.15))),d=Course.danger(i,t);
          blast.start(at,speed,V.len(V.sub(d,at.pos))<15&&V.len(V.sub(d,at.pos))>3?d:course.rocketFrom());
          hud.on.crashed(x);audio.crash();juice.crash();
          if(API.getBets(run.state.round).some(b=>b.status==='lost'))audio.lose();},
        finished:x=>{hud.on.finished(x);audio.finish();juice.confetti();}});
      audio=createAudio(run);juice=createJuice();hud=createHud(run);
      casino=createCasino(run,{
        tap:kind=>audio.ui(kind),placed:()=>audio.ui('placed'),refused:()=>audio.ui('refused'),
        paid:(bet,panel)=>{audio.cash(bet.cashedAt);juice.win(panel,'+'+bet.payout.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),bet.cashedAt);},
        // the sound switches shown in the help window
        switches:()=>'<div id="switches">'+[['sfx','Sound effects',audio.effects],['music','Music',audio.music]]
          .map(([k,name,v])=>`<button data-sound="${k}" aria-pressed="${v}">${name}: <b>${v?'On':'Off'}</b></button>`).join('')+'</div>',
        wire:box=>box.querySelectorAll('[data-sound]').forEach(b=>b.addEventListener('click',()=>{
          const k=b.dataset.sound,v=!(k==='sfx'?audio.effects:audio.music);audio.set(k,v);b.setAttribute('aria-pressed',v);b.querySelector('b').textContent=v?'On':'Off';}))});
      const mute=$('sound'),shown=()=>{mute.classList.toggle('off',audio.muted);mute.setAttribute('aria-label',audio.muted?'Turn sound on':'Turn sound off');};
      mute.addEventListener('click',()=>{audio.toggle();shown();});shown();
      document.body.dataset.phase='betting';
    }catch(e){console.error(e);loading.textContent='3D ሊጀምር አልቻለም፦ '+e.message;return;}

    // drag to look around; let go and the camera returns
    let yaw=0,lift=0,drag=null,calm=0;
    // true when the published page turns the game sideways on an upright phone
    const turned=()=>!!$('stage')&&matchMedia('(orientation:portrait) and (max-width:700px)').matches;
    canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
    canvas.addEventListener('pointermove',e=>{if(!drag)return;let dx=e.clientX-drag[0],dy=e.clientY-drag[1];
      if(turned())[dx,dy]=[dy,-dx];
      yaw=Math.max(-.6,Math.min(.6,yaw-dx*.004));lift=Math.max(-.12,Math.min(.45,lift+dy*.003));drag=[e.clientX,e.clientY];calm=0;});
    for(const ev of ['pointerup','pointercancel']) canvas.addEventListener(ev,()=>drag=null);
    canvas.addEventListener('dblclick',()=>yaw=lift=0);

    let clock=0,size=0;
    const lamps=new Float32Array(LAMPS*4),lampColors=new Float32Array(LAMPS*3);
    const lamp=(i,p,r,c)=>{lamps.set([p[0],p[1],p[2],r],i*4);lampColors.set(c,i*3);};
    // the marks the multiplier passes on its way up
    const MARKS=[1.5,2,3.5,5,7.5];
    let mark=0,splashed=false;
    function step(dt){
      clock+=dt;run.update(dt);
      const s=run.state;
      if(s.phase==='run'){let passed=-1;while(mark<MARKS.length&&s.multiplier>=MARKS[mark])passed=mark++;
        if(passed>=0){audio.milestone(passed);juice.milestone(passed);}}
      if(s.phase==='crashed'&&!splashed&&s.time>=blast.splashAt){splashed=true;audio.splash();}
      audio.update(dt);
      juice.speed(s.phase==='run'?Math.max(0,Math.min(1,Math.log(s.multiplier/1.8)/Math.log(10/1.8))):0);
      juice.update(dt);
    }

    // everything for one picture, depending on the part of the round
    function scene(){
      const st=run.state;
      if(st.phase==='betting'){
        stage.update(clock);car.items.forEach(i=>i.hidden=false);
        const cam=director.camera(run,null,null,clock,yaw,lift);
        fx.begin(cam);stage.effects(fx);fx.end();
        return {cam,items:[...stage.items,...car.items],lamps:stage.lamps,cols:stage.lampColors,flow:[clock*.22,clock*.35]};
      }
      const t=st.phase==='ready'?0:st.t, at=Course.carAt(t), crashed=st.phase==='crashed';
      course.update(t,clock,at.pos[0]);
      let wreck=at.pos;
      if(crashed){blast.update(st.time);wreck=st.time>blast.STRIKE?blast.wreckAt(st.time):at.pos;}
      else if(st.phase==='ready'){
        // waiting on the line, the engine shaking the car
        const k=Math.max(0,(st.time-.5)/2.9),shake=Math.sin(clock*47)*.025*k;
        car.pose([at.pos[0],at.pos[1]+shake,at.pos[2]],at.yaw,at.pitch,shake*.5,0);
      } else car.pose(at.pos,at.yaw,at.pitch,at.roll,at.spin);
      // under the lava it can no longer be seen
      car.items.forEach(i=>i.hidden=crashed&&i.model[13]<-.6);
      const cam=director.camera(run,at,wreck,clock,yaw,lift);
      fx.begin(cam);course.effects(fx,t,clock);
      if(!crashed){
        const speed=st.phase==='ready'?0:Math.min(1,(Course.distance(t+.05)-Course.distance(t))/.05/22);
        // the boost burns bigger as the multiplier climbs
        const hot=1+.35*Course.smooth(3,10,st.multiplier);
        car.flames(fx,clock,st.phase==='ready'?Math.max(0,(st.time-1.5)/1.9)*.45:(.25+.75*Math.max(speed,at.air?1:0))*hot,speed);
      }
      blast.effects(fx,st.time);
      if(st.phase==='finished') blast.fireworks(fx,st.time,course.finishX);
      fx.end();
      lamps.fill(0);
      const lit=blast.light(st.time);
      if(!crashed) lamp(0,car.world([-3.3,.5,.5]),6.5,[.35,1.2,3.2]);
      if(crashed&&lit) lamp(0,lit.p,lit.r,lit.c);
      lamp(1,[Course.LASER_X,Course.LASER_Y[1],0],5,[2.4,.10,.12]);
      lamp(2,[(Course.GAPS[1][0]+Course.GAPS[1][1])/2,3.6,0],9,[2.6,.8,.08]);
      lamp(3,[course.finishX-2,Course.DECK+8,2],9,[2.2,1.15,.35]);
      lamp(4,[Course.LOOP_A-2,Course.DECK+4,3],8,[1.3,.35,1.6]);
      lamp(5,[at.pos[0]+2,at.pos[1]+3,at.pos[2]+4],9,[.55,.42,.75]);
      return {cam,items:[...course.items,...car.items,...blast.items],lamps,cols:lampColors,flow:[0,0]};
    }

    let paused=testing&&params.has('pause');
    const manual=testing&&params.has('manual');
    let last=performance.now(),due=0,frames=0,acc=0,slow=0,fps=0;
    function frame(now){
      if(!manual){if(now<due-1.5){requestAnimationFrame(frame);return;}due=Math.max(due+1000/60,now-8);}
      const real=(now-last)/1000,dt=Math.min(.1,real);last=now;
      if(!paused) step(dt);
      if(!drag){calm+=dt;if(calm>2.5){const f=Math.exp(-dt*1.4);yaw*=f;lift*=f;}}
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(size!==w*10000+h){size=w*10000+h;const u=Math.min(w/1672,h/941);document.documentElement.style.setProperty('--u',u+'px');document.body.classList.toggle('tight',u<.38);}
      const s=scene();
      R.render(s.items,s.cam,clock,{lamps:s.lamps,lampColors:s.cols,quads:fx,flow:s.flow});
      hud.update();casino.update();
      frames++;acc+=real;
      if(acc>=1){fps=frames/acc;frames=0;acc=0;
        // graphics step down by themselves on a slow device
        if(!(testing&&params.has('fixed'))&&!document.hidden){slow=fps<38?slow+1:0;if(slow>=3){slow=0;R.setTier(R.tier+1);}}}
      loading.classList.add('done');
      if(!manual) requestAnimationFrame(frame);
    }
    if(testing) window.__game={R,stage,course,run,blast,fx,hud,casino,audio,juice,car,render:()=>frame(performance.now()),
      advance(s){for(let t=0;t<s-1e-6;t+=1/60)step(Math.min(1/60,s-t));hud.update();casino.update();return {...run.state};},
      look(a,b){yaw=a;lift=b;calm=-1e9;},stats:()=>({...R.stats,fps,tier:R.tier,glows:fx.count,smoke:fx.smokeCount})};
    requestAnimationFrame(frame);
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();setTimeout(()=>location.reload(),600);});
  API.ready.then(()=>{if(!API.enabled){loading.textContent='Hazard Arena is currently unavailable';setTimeout(()=>API.exit('lobby'),1800);return;}setTimeout(start,50);},
    e=>{loading.textContent=String((e&&e.message)||e);setTimeout(()=>API.exit('lobby'),2500);});
})();
