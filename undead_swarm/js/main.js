// Start-up, the frame loop, touch and keys of the LIVE game (Tolo Birr, real money).
// The round, the multiplier, every bet and every payout come from the server (api.js / run.js). This file only shows them:
// the yard, the horde and your own shooting are a picture (show.js) that can not change a bet or a payout.
(()=>{
  const $=id=>document.getElementById(id);
  const q=new URLSearchParams(location.search),fixed=q.has('fixed');
  const canvas=$('gl'),RULES=Show.rules,LIVES=4,WAVES=()=>API.config.waves;
  let R,scene,horde,gun,fx,front,hud,sound,casino,run,fanfare=false;
  let clock=0,last=0,shake=0,held=null,heldType='mouse',cooldown=0,idle=9,tracer=null,shots=0,slow=0,frames=0,spent=0;
  // 'ready' (betting and practice) · 'countdown' · 'playing' · 'ending' · 'result'   (all of it follows the server clock)
  let mode='ready',state=null,endAge=0,practice=RULES.magazine,hurt=0,boom=null,dryAt=0,resultShown=false;
  const blood=[];
  // show only: kills close together, and the marks the multiplier has passed
  const CHAIN={2:'DOUBLE KILL',3:'TRIPLE KILL',5:'RAMPAGE',8:'UNSTOPPABLE',12:'MASSACRE'},MARKS=[1,2,3.5,5];
  let chain=0,chained=-9,nextMark=0;
  function cheer(){
    chain=clock-chained<1.4?chain+1:1;chained=clock;
    const text=CHAIN[chain]||(chain>12&&chain%6===0?'MASSACRE x'+chain:null);
    if(text){hud.streak(text,chain>4?'hot':'');sound.streak(chain);}
  }
  function passed(){
    let top=-1;const m=run.state.multiplier;
    while(nextMark<MARKS.length&&m>=MARKS[nextMark])top=nextMark++;
    if(top<0)return;
    hud.marked();sound.milestone(top);
    hud.streak(top===0&&API.getBets(run.state.round).length?'BREAK-EVEN!':MARKS[top].toFixed(2)+'x','mult');
  }
  const cam={eye:View.EYE.slice(),at:[0,View.EYE[1],-1],fov:View.FOV,shift:View.SHIFT,focus:[0,1,-8]};
  // the same view without any shaking, for aiming
  const steady={eye:View.EYE.slice(),at:[0,View.EYE[1],-1],fov:View.FOV,shift:View.SHIFT,focus:[0,1,-8]};
  const lamps=new Float32Array(LAMPS*4),colors=new Float32Array(LAMPS*3);
  const aimAt={x:0,y:0};
  // before the fight the yard shows the practice horde; after it, the zombies of the round
  const waiting=()=>mode==='ready'||mode==='countdown';
  const zombies=()=>waiting()||!state?horde.list:state.zombies;

  // ---------- building the figures, a little at a time ----------
  const jobs=[];
  function work(ms){
    const end=performance.now()+ms;
    while(jobs.length){
      const j=jobs[0];let r;
      do r=j.gen.next();while(!r.done&&performance.now()<end);
      if(!r.done)return;
      jobs.shift();horde.setMesh(j.quality,j.kind,r.value);
      if(performance.now()>=end)return;
    }
  }
  const order=(quality,kind)=>jobs.push({quality,kind,gen:Zombies.build(kind,quality==='high')});

  // ---------- where on the screen ----------
  // the page may be turned sideways on an upright phone
  function local(e){
    const r=canvas.getBoundingClientRect(),turned=canvas.clientWidth>canvas.clientHeight&&r.width<r.height;
    return turned?[e.clientY-r.top,r.right-e.clientX]:[e.clientX-r.left,e.clientY-r.top];
  }
  // the line from the eye through a point of the screen
  function ray(x,y){
    const m=invert(R.matrices(steady)),nx=x/canvas.clientWidth*2-1,ny=1-y/canvas.clientHeight*2;
    const p=[0,1,2,3].map(i=>m[i]*nx+m[4+i]*ny+m[8+i]*.5+m[12+i]);
    return V.norm(V.sub([p[0]/p[3],p[1]/p[3],p[2]/p[3]],steady.eye));
  }
  // where a point of the world is seen
  function screen(p,view=cam){
    const vp=R.matrices(view),w=vp[3]*p[0]+vp[7]*p[1]+vp[11]*p[2]+vp[15];if(w<=.05)return null;
    const x=(vp[0]*p[0]+vp[4]*p[1]+vp[8]*p[2]+vp[12])/w,y=(vp[1]*p[0]+vp[5]*p[1]+vp[9]*p[2]+vp[13])/w;
    return [(x+1)/2*canvas.clientWidth,(1-y)/2*canvas.clientHeight];
  }
  function mark(x,y){aimAt.x=x;aimAt.y=y;const c=$('cross');c.style.left=x+'px';c.style.top=y+'px';}
  // the resting place of the crosshair, as in the picture
  function home(){const p=screen(View.at(835,430,5),steady);if(p)mark(...p);}

  // ---------- shooting ----------
  const canHit=z=>z.state!=='dead'&&(mode==='ready'||z.state!=='idle'&&z.z>-RULES.range);
  // a finger is wider than a far head: a near miss by touch is moved onto the zombie beside it
  function assisted(d){
    if(heldType!=='touch'||Yard.cast(zombies(),steady.eye,d,canHit))return d;
    const reach=Math.max(18,Math.min(canvas.clientWidth,canvas.clientHeight)*.05);let best=null,score=reach;
    for(const z of zombies()){if(!canHit(z))continue;
      for(const [bone,point,bias] of [[BONE.head,[0,1.71,.03],reach*.15],[BONE.chest,[0,1.32,0],0]]){
        const p=Anim.point(z,bone,point),s=screen(p,steady);if(!s)continue;
        const k=Math.hypot(s[0]-aimAt.x,s[1]-aimAt.y)+bias;if(k<score){score=k;best=p;}}}
    return best?V.norm(V.sub(best,steady.eye)):d;
  }
  function click(){if(clock-dryAt>.35){dryAt=clock;gun.dry();sound.mech('dry');}}
  function practiceReload(){if(!gun.reloading&&practice<RULES.magazine)gun.reload(RULES.reloadSeconds);}
  function reload(){
    if(mode==='ready')practiceReload();
    else if(mode==='playing')Show.reload();
  }
  function spray(n,piece){for(let i=0;i<n&&blood.length<90;i++)blood.push(piece());}

  function shoot(){
    if(cooldown>0||mode!=='ready'&&mode!=='playing')return null;
    const d=assisted(ray(aimAt.x,aimAt.y));
    let hit=null,killed=false;
    if(mode==='ready'){
      if(gun.reloading){click();return null;}
      if(practice<=0){practiceReload();return null;}
      practice--;
      const found=horde.cast(steady.eye,d);
      if(found){killed=horde.damage(found);hit={z:found.z,part:found.part,point:found.point};}
      if(practice===0)practiceReload();
    } else {
      // a picture of a shot: it can kill a zombie on your screen, it can not change the multiplier or a bet
      const out=Show.shoot(View.EYE,d);
      if(!out.accepted){if(out.reason==='reloading'||out.reason==='empty')click();return null;}
      if(out.hit){hit={z:state.zombies.find(z=>z.id===out.hit.id),part:out.hit.part,point:out.hit.point};killed=out.hit.killed;}
    }
    cooldown=.125;idle=0;shots++;
    let target=hit?hit.point:V.add(steady.eye,V.mul(d,18));
    if(!hit&&d[1]<-.02)target=V.add(steady.eye,V.mul(d,Math.min(22,steady.eye[1]/-d[1])));
    gun.aim(target);gun.fire();sound.shot();shake=Math.min(1.4,shake+.8);
    tracer={to:target,age:0};
    const cross=$('cross');cross.classList.remove('hit','kill');
    const size=Math.min(1,Math.max(.45,-target[2]/7)),random=Math.random;
    if(hit){
      void cross.offsetWidth;cross.classList.add(killed?'kill':'hit');
      const head=hit.part==='head';
      spray(killed?(head?18:11):6,()=>({p:hit.point.slice(),v:[(random()-.5)*1.9+d[0]*1.1,random()*1.8-.2,(random()-.5)*1.4+.3],age:0,life:.3+random()*.4,r:(.035+random()*.085)*size*(killed?1.35:1),s:random()*20}));
      sound.hit(hit.point,hit.part,killed);
      if(hit.z){if(killed)sound.death(hit.z);else if(random()<.45)sound.flinch(hit.z);}
      if(killed&&mode==='playing')cheer();
      const s=screen(hit.point);
      if(s&&killed)hud.pop(s[0],s[1],head?'HEADSHOT':'DOWN',head?'head':'down');
    } else {
      if(d[1]<-.02)spray(5,()=>({p:[target[0],.05,target[2]],v:[(random()-.5)*.9,.5+random()*1.1,(random()-.5)*.9],age:0,life:.5,r:.08+random()*.09,s:random()*20,dust:true}));
      spray(5,()=>({p:target.slice(),v:[(random()-.5)*3,.4+random()*2.2,(random()-.5)*3],age:0,life:.18+random()*.2,r:.012,s:0,spark:true}));
    }
    return hit?{part:hit.part,killed}:{miss:true};
  }

  // ---------- the course of a round (the server decides when each part starts) ----------
  const blink=()=>{const f=$('fade');f.classList.remove('show');void f.offsetWidth;f.classList.add('show');};
  function setMode(v){
    mode=v;document.body.dataset.mode=v;
    document.body.classList.toggle('inplay',v==='countdown'||v==='playing'||v==='ending');
  }
  // betting is open again
  function toBetting(){
    const fresh=mode!=='ready';
    setMode('ready');hud.hush();hud.warnings([]);Show.clear();state=null;resultShown=false;
    practice=RULES.magazine;hurt=0;held=null;shake=0;gun.reset();blood.length=0;tracer=null;fanfare=false;
    if(fresh)blink();
    home();hud.recent(API.getHistory(6));paint();
  }
  // betting has closed: the yard counts down 3, 2, 1
  function toCountdown(){
    casino.dialog(null);fanfare=false;held=null;hud.warnings([]);
    setMode('countdown');home();paint();
  }
  // the run begins (a page that opens in the middle of a run catches up to where the server is)
  function launch(){
    blink();Show.begin(run.state.round);
    const t=run.state.t;
    if(t>.4){Show.advanceTo(t);Show.view(WAVES());}                 // catch up quietly
    chain=0;chained=-9;nextMark=0;while(nextMark<MARKS.length&&run.state.multiplier>=MARKS[nextMark])nextMark++;
    setMode('playing');held=null;cooldown=.3;endAge=0;hurt=0;blood.length=0;tracer=null;shake=0;resultShown=false;gun.reset();home();
    refresh(0);
    if(t<=.4)hud.banner('FIGHT!','good');
  }
  // the server said the horde got through: the sniper stops and the zombies rush in
  function overrun(){if(!Show.active)launch();Show.rush();}
  // the server said the player survived to 10.00x
  function survived(){if(!Show.active)launch();Show.survive();}
  function end(status){
    setMode('ending');endAge=0;held=null;
    sound.over(status);hud.warnings([]);gun.lower(status!=='survived');
    if(status==='overrun')hud.banner('OVERRUN','bad');else hud.banner('YOU SURVIVED','good');
  }
  function handle(events){
    for(const e of events){
      if(e.type==='wave'){if(e.n===1)hud.banner('FIGHT!','good');else hud.banner('WAVE '+e.n);sound.wave(e.n);}
      else if(e.type==='windup')sound.windup(e);
      else if(e.type==='brute'){const z=state&&state.zombies.find(z=>z.id===e.id);if(z)sound.brute(z);}
      else if(e.type==='reload')gun.reload(RULES.reloadSeconds);
      else if(e.type==='ally'){
        // the sniper in the watchtower brings the zombie down just in time
        const z=state&&state.zombies.find(z=>z.id===e.id),p=[e.x,1.7,e.z];
        sound.hit(p,'head',true);if(z)sound.death(z);
        spray(10,()=>({p:p.slice(),v:[(Math.random()-.5)*1.9,Math.random()*1.8-.2,(Math.random()-.5)*1.4+.3],age:0,life:.3+Math.random()*.4,r:(.035+Math.random()*.08)*Math.min(1,Math.max(.45,-p[2]/7)),s:Math.random()*20}));
      }
      else if(e.type==='touch'){
        const side=Math.max(-1,Math.min(1,e.x/1.2));
        hurt=1;shake=3.2;gun.jolt(side||.4);sound.hurt(side);hud.struck(side);
        try{if(navigator.vibrate&&(!navigator.userActivation||navigator.userActivation.hasBeenActive))navigator.vibrate(e.lives?120:350);}catch(x){}
      }
    }
  }
  // the picture of the round, moved to where the server clock is
  function refresh(dt){
    if(!Show.active)return;
    if(Show.rushing||run.state.phase!=='run')Show.advanceTo(Show.time+dt);else Show.advanceTo(run.state.t);
    const v=Show.view(WAVES());
    state={...v,multiplier:run.state.multiplier};
    handle(v.events);
  }
  function showResult(){
    const bets=API.getBets(run.state.round),staked=bets.reduce((s,b)=>s+b.amount,0),paid=bets.reduce((s,b)=>s+b.payout,0);
    hud.result({status:run.state.phase,multiplier:run.state.multiplier,staked,paid,bets,wave:state?state.wave:1,seconds:run.state.t},API.config.currency);
    hud.recent(API.getHistory(6));setMode('result');resultShown=true;
  }
  function paint(){
    const playing=!waiting()&&!!state;
    hud.lives(playing?state.lives:LIVES,LIVES);
    hud.ammo(playing?state.ammo:practice,RULES.magazine,playing?state.reloadLeft>0:gun.reloading);
    hud.wave(playing?state.wave:1,playing?state.waveLeft:RULES.waveSeconds);
    hud.multiplier(run?run.state.multiplier:1,run?run.state.phase:'betting');
    if(run&&run.state.phase==='betting')hud.betting(run.state.left);
    if(casino)casino.update();
  }

  // real = the time that truly passed: a slow device draws fewer pictures but must not fire slower
  function step(dt,real=dt){
    const rested=idle<=1.6;clock+=dt;cooldown-=real;idle+=dt;shake*=Math.exp(-dt*13);
    run.update(real);
    if(mode==='countdown'){
      // the drums are timed to land as the run begins
      if(!fanfare&&run.state.time>=API.config.readySeconds-1.08){fanfare=true;sound.begin();}
    }
    if(waiting())horde.update(dt,clock);
    else{
      refresh(dt);
      if(mode==='playing'){
        passed();
        if(state.status!=='running'&&run.state.phase!=='run')end(state.status);
      } else {
        endAge+=dt;
        if(mode==='ending'&&!resultShown&&endAge>2.4)showResult();
      }
    }
    if(held!==null)shoot();
    if(idle>1.6){gun.rest();if(held===null&&rested)home();}
    const loading=gun.reloading;
    for(const cue of gun.update(dt))sound.mech(cue);
    // the practice magazine is full again once the hands are done
    if(mode==='ready'&&loading&&!gun.reloading)practice=RULES.magazine;
    for(let i=blood.length-1;i>=0;i--){const b=blood[i];b.age+=dt;if(b.age>b.life){blood.splice(i,1);continue;}
      b.v[1]-=(b.spark?7:4.5)*dt;for(let k=0;k<3;k++)b.p[k]+=b.v[k]*dt;}
    if(tracer){tracer.age+=dt;if(tracer.age>.09)tracer=null;}
    // the red at the edges: strong after a blow, never quite gone on the last life
    const floor=waiting()||!state?0:state.status==='overrun'?.85:mode==='playing'&&Show.rushing&&state.lives===1?.3+.12*Math.sin(clock*7):0;
    hurt=Math.max(floor,hurt-dt*1.5);
    if(boom){boom.age+=dt;if(boom.age>.9)boom=null;}
    sound.update({mode:mode==='playing'?'playing':waiting()?'ready':'over',zombies:zombies(),lives:state?state.lives:LIVES,wave:state?state.wave:1,dt,pickup:false});
    paint();
  }

  function render(){
    // a breath of movement, a kick with every shot, and the fall when you are overrun
    const down=!waiting()&&state.status==='overrun'?Anim.smooth(0,1.3,endAge):0;
    // picked up by the helicopter: the yard sinks away below
    const lift=!waiting()&&state.status==='evacuated'?Anim.smooth(0,2.6,endAge):0;
    cam.eye=[View.EYE[0]+Math.sin(clock*.37)*.018+(Math.random()-.5)*shake*.016,
      View.EYE[1]+Math.sin(clock*.9)*.006+(Math.random()-.5)*shake*.016-down*.75+lift*1.7,View.EYE[2]+lift*.5];
    cam.at=[cam.eye[0]*.5+down*.06,cam.eye[1]+shake*.006+down*.12-lift*.2,cam.eye[2]-1];
    R.hurt=hurt;
    const list=zombies();
    fx.begin(cam);front.begin(cam);
    scene.effects(fx,clock);horde.effects(fx,clock,list);
    for(const b of blood){const k=1-b.age/b.life;
      if(b.spark)fx.ribbon(b.p,[b.p[0]-b.v[0]*.03,b.p[1]-b.v[1]*.03,b.p[2]-b.v[2]*.03],b.r*(1+Math.max(0,-b.p[2])*.08),[2*k,1.2*k,.4*k],1,0,.003);
      else if(b.dust)fx.smoke(b.p,b.r*(1.7-k),.25,k*.7,b.s);else fx.blood(b.p,b.r*(1.5-k*.5),Math.min(1,k*2),b.s);}
    if(tracer){const m=gun.muzzle(),a=V.lerp(m,tracer.to,Math.min(.8,tracer.age*9)),b=V.lerp(m,tracer.to,Math.min(1,.35+tracer.age*13));
      fx.ribbon(a,b,.028,[1.7,1.05,.35],1,0,.014);if(tracer.age<.05)fx.glow(tracer.to,.16,[.9,.5,.15]);}
    // an explosion far off, when one is heard
    if(boom){const k=1-boom.age/.9;fx.glow([boom.x,3+boom.age*3,-27],5+boom.age*6,[1.4*k*k,.55*k*k,.12*k*k]);}
    gun.effects(fx,front);
    fx.end();front.end();
    const l=[gun.light()];const head=horde.burning(list);
    if(head)l.push({p:head,r:3.6,c:[1.5,.5,.07].map(v=>v*(.85+.15*Math.sin(clock*13)))});
    if(boom){const k=1-boom.age/.9;l.push({p:[boom.x*.6,5,-19],r:26,c:[3.2*k*k,1.4*k*k,.4*k*k]});}
    l.push(...scene.lights(clock));
    lamps.fill(0);colors.fill(0);l.slice(0,LAMPS).forEach((x,i)=>{lamps.set([...x.p,x.r],i*4);colors.set(x.c,i*3);});
    const items=[...horde.items(R.canvas.width/Math.max(1,R.canvas.height),list),...scene.items,...gun.items];
    R.render(items,cam,clock,{quads:fx,front,lamps,lampColors:colors});
    warn(list);
  }
  // rings over the zombies about to strike
  function warn(list){
    const out=[];
    if(mode==='playing')for(const z of list){
      if(z.state!=='attack'||z.windup>RULES.windup)continue;
      const s=screen(Anim.point(z,BONE.head,[0,2.02,0]));
      if(s)out.push({x:Math.max(24,Math.min(canvas.clientWidth-24,s[0])),y:Math.max(60,s[1]),ready:Math.max(0,Math.min(1,1-z.windup/RULES.windup))});
    }
    out.sort((a,b)=>b.ready-a.ready);hud.warnings(out);
  }

  // ---------- the loop ----------
  const unit=()=>document.documentElement.style.setProperty('--u',Math.min(canvas.clientWidth/1672,canvas.clientHeight/941)+'px');
  function frame(t){
    requestAnimationFrame(frame);
    const real=Math.min(.5,Math.max(0,(t-last)/1000)),dt=Math.min(.05,real);last=t;
    unit();
    if(run)step(dt,real);
    render();
    if(jobs.length)work(mode==='playing'?3:7);
    // step the quality down on devices that cannot keep up
    if(!fixed&&!jobs.length&&dt>0){frames++;spent+=dt;if(spent>2.5){const fps=frames/spent;frames=0;spent=0;
      slow=fps<42?slow+1:0;if(slow>=2&&R.tier<3){R.setTier(R.tier+1);horde.fill(CROWD[R.tier]);slow=0;}}}
  }
  const CROWD=[34,28,20,14];

  async function start(){
    try{R=new Renderer(canvas);}catch(e){console.error(e);$('loading').classList.add('failed');$('loadtext').textContent='This device cannot show the 3D game (WebGL2 is needed).';return;}
    const pause=()=>new Promise(r=>setTimeout(r,20)),bar=v=>{$('bar').style.width=v*100+'%';};
    try{await API.ready;}catch(e){$('loading').classList.add('failed');$('loadtext').textContent=String((e&&e.message)||e);setTimeout(()=>API.exit('lobby'),2500);return;}
    if(!API.enabled){$('loading').classList.add('failed');$('loadtext').textContent='Undead Swarm is currently unavailable';setTimeout(()=>API.exit('lobby'),1800);return;}
    await pause();
    R.texture(makeAtlas());bar(.08);await pause();
    scene=createScene(R);bar(.2);await pause();
    gun=createGun(R);bar(.4);await pause();
    horde=createHorde(R);horde.fill(CROWD[R.tier]);fx=createEffects(1400);front=createEffects(160);
    hud=createHud();sound=createSound({onBoom:pan=>{boom={x:pan*18,age:0};}});
    const buttons=hud.soundButtons(sound);
    run=createRun({
      phase:p=>{
        document.body.dataset.phase=p;casino.on.phase(p);
        if(p==='betting')toBetting();
        else if(p==='ready')toCountdown();
        else if(p==='run')launch();
        else if(p==='overrun')overrun();
        else if(p==='survived')survived();
      },
      count:n=>{if(n>0){hud.banner(String(n),'count');sound.count();}},
      wave:()=>{}});
    casino=createCasino(run,{
      tap:kind=>{sound.unlock();sound.click();},placed:()=>{sound.unlock();sound.click();},refused:()=>sound.mech('dry'),
      paid:()=>sound.cash(),
      switches:()=>'<div id="switches">'+[['sfx','Sound effects'],['music','Music']].map(([k,n])=>`<button type="button" data-k="${k}" aria-pressed="${sound.on[k]}">${n}</button>`).join('')+'</div>',
      wire:box=>box.querySelectorAll('[data-k]').forEach(b=>b.addEventListener('click',()=>{buttons.toggle(b.dataset.k);b.setAttribute('aria-pressed',String(sound.on[b.dataset.k]));}))});
    for(let k=0;k<5;k++)order('low',k);
    for(let k=0;k<5;k++){while(jobs.length>4-k)work(24);bar(.4+(k+1)*.09);await pause();}
    $('loadtext').textContent='Loading the guns…';
    for(let done=0;done<1;){done=sound.prepare(40);bar(.85+done*.15);await pause();}
    // finer figures for the nearest follow while the game runs
    if(R.tier<3)for(const k of [0,2,1,3,4])order('high',k);
    if(q.has('sync'))while(jobs.length)work(1000);

    canvas.addEventListener('pointerdown',e=>{sound.unlock();e.preventDefault();
      // a touch on the yard closes an open window without firing
      if(casino.open){casino.dialog(null);return;}
      if(mode!=='ready'&&mode!=='playing')return;
      held=e.pointerId;heldType=e.pointerType||'mouse';mark(...local(e));shoot();try{canvas.setPointerCapture(e.pointerId);}catch(x){}});
    canvas.addEventListener('pointermove',e=>{if(e.pointerId===held)mark(...local(e));else if(held===null&&e.pointerType==='mouse'){mark(...local(e));idle=0;}});
    for(const n of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(n,e=>{if(e.pointerId===held)held=null;});
    // a touch only counts for browsers as "the player did something" when the finger lifts
    addEventListener('pointerup',()=>sound.unlock());
    // acts as soon as it is touched, so that one finger can reload while another aims
    $('reloadBtn').addEventListener('pointerdown',e=>{e.preventDefault();sound.unlock();reload();});
    $('reloadBtn').addEventListener('click',e=>{if(e.detail===0)reload();});
    addEventListener('keydown',e=>{
      if(e.repeat)return;
      const onButton=e.target instanceof HTMLButtonElement;
      if(e.code==='Space'&&!onButton){sound.unlock();heldType='mouse';shoot();e.preventDefault();}
      else if(e.code==='KeyR'){sound.unlock();reload();}
      else if(e.code==='Enter'&&!onButton){casino.betNow();e.preventDefault();}
      else if(e.code==='Digit1'||e.code==='Digit2')casino.cashOut(API.config.sides[e.code==='Digit1'?0:1]);
      else if(e.code==='Escape')casino.dialog(null);
    });
    addEventListener('resize',()=>home());addEventListener('blur',()=>{held=null;});
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();setTimeout(()=>location.reload(),600);});
    hud.recent(API.getHistory(6));setMode('ready');

    unit();step(.016);R.resize();home();render();
    $('loading').classList.add('done');document.body.classList.add('ready');
    requestAnimationFrame(t=>{last=t;requestAnimationFrame(frame);});
  }
  try{const t=window.Telegram&&window.Telegram.WebApp;if(t){t.ready();t.expand();}}catch(e){}
  start().catch(e=>{console.error(e);$('loading').classList.add('failed');$('loadtext').textContent='Something went wrong while loading.';});
})();
