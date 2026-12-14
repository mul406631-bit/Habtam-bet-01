// Round logic: betting → start lights → race → podium → next round.
// EVERY phase follows the SERVER clock (API.clock()), so all players see the same race at the same moment, also after the app was
// in the background or opened in the middle of a race. Car positions are a pure function of race time, so slow motion stays exact
// and the finishing order always equals the result from the server (the animation only displays it).
const RaceModel = (()=>{
  const TAU=1.6, COAST=1.9;
  const ease=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  const g=t=>t-TAU*(1-Math.exp(-t/TAU));          // accelerate, then cruise
  const dg=t=>1-Math.exp(-t/TAU);
  // order: car numbers from 1st to 4th; distances: metres each car must travel
  function create(order,distances,winTime,rnd){
    const gaps=[0, .07+rnd()*.05, .17+rnd()*.07, .29+rnd()*.09];
    const cars=distances.map((D,i)=>{
      const rank=order.indexOf(i+1);
      return {D,finish:winTime+gaps[rank],rank,
        waves:[[4.5+rnd()*3.5, .95+rnd()*.35, rnd()*7],[2+rnd()*2, 1.7+rnd()*.5, rnd()*7]],
        bias: rank===0 ? -4-rnd()*3.5 : (rnd()-.35)*5};
    });
    function distance(i,t){
      const c=cars[i];
      if(t<=0) return 0;
      if(t>=c.finish){const v=c.D*dg(c.finish)/g(c.finish);return c.D+v*COAST*(1-Math.exp(-(t-c.finish)/COAST));}
      // overtaking swings, faded out before the line so the result is respected
      const env=ease(1.6,4.5,t)*(1-ease(winTime-4.2,winTime-.7,t));
      let swing=c.bias*Math.sin(Math.PI*Math.min(1,t/winTime));
      for(const [amp,f,ph] of c.waves) swing+=amp*Math.sin(t*f+ph);
      return c.D*g(t)/g(c.finish)+swing*env;
    }
    return {cars,distance,winTime,order};
  }
  return {create,ease};
})();

function createRaceController(world,hooks){
  const cars=world.cars, R_WHEEL=.43, cfg=API.config;
  // track distance at a given z on the main straight
  const sAtZ=z=>{let lo=0,hi=200;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(Track.at(m).z>z)lo=m;else hi=m;}return lo;};
  const grid=cars.map(c=>({s:sAtZ(c.spec.z),lat:c.spec.x}));
  const FINISH_S=sAtZ(-9.75);
  const distances=grid.map(g0=>Track.total+FINISH_S-2.3-g0.s);
  const particles=new Particles();
  const PHASES=['betting','lights','race','podium'];

  // real seconds of the race -> simulated seconds (the slow-motion finish is part of this mapping, so it is the same for everyone)
  const SIM=(()=>{
    const T=cfg.raceSeconds,h=1/240,arr=[0];let s=0;
    while(s<=T+2.3){const slow=RaceModel.ease(T-.62,T-.38,s)*(1-RaceModel.ease(T+.42,T+.75,s));s+=h*(1-.74*slow);arr.push(s);}
    const last=arr.length-1;
    return {total:last*h,simAt(r){const k=Math.max(0,r)/h,i=Math.floor(k);return i>=last?arr[last]:arr[i]+(arr[i+1]-arr[i])*(k-i);}};
  })();
  // same overtakes for every player: the random swings come from the race number
  const seeded=seed=>{let a=(seed*2654435761)>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=(t+Math.imul(t^t>>>7,61|t))^t;return((t^t>>>14)>>>0)/4294967296;};};

  const state={phase:'betting',time:0,left:cfg.countdownSeconds,simT:0,timeScale:1,round:0,model:null,result:null,
    dist:[0,0,0,0],speed:[0,0,0,0],lamps:5,finished:[],duration:cfg.countdownSeconds};
  let retry=null, rankNow=[], rankTimer=0, nextFirework=0;
  const boosting=[0,0,0,0];

  // position on the circuit for car i after d metres
  function pose(i,d){
    const g0=grid[i], p=Track.at(g0.s+d), q=Track.at(g0.s+d+9);
    const turn=Math.max(-1,Math.min(1,(p.f[0]*q.f[1]-p.f[1]*q.f[0])*4)); // + = turning right
    const lane=g0.lat+turn*.9+Math.sin(d*.021+i*2.1)*.22*RaceModel.ease(15,80,d);
    return {x:p.x+p.r[0]*lane,z:p.z+p.r[1]*lane,f:p.f,turn,yaw:Math.atan2(-p.f[0],-p.f[1])};
  }
  function placeCar(i,d,dt){
    const c=cars[i], p=pose(i,d), ahead=pose(i,d+1.5);
    const dx=ahead.x-p.x,dz=ahead.z-p.z;
    c.pos=[p.x,0,p.z]; c.yaw=Math.atan2(-dx,-dz);
    const v=dt>0?(d-state.dist[i])/dt:0, acc=dt>0?(v-state.speed[i])/dt:0;
    state.dist[i]=d; if(dt>0) state.speed[i]=v;
    c.spin-=Math.min(v/R_WHEEL,23)*dt;
    c.pitch+=(Math.max(-.025,Math.min(.032,acc*.0011))-c.pitch)*Math.min(1,dt*6);
    c.roll+=(p.turn*.035*Math.min(1,v/40)-c.roll)*Math.min(1,dt*5);
    c.bob=v>2?Math.sin(state.simT*41+i*2)*.006:0;
    c.update();
  }
  function resetGrid(){
    cars.forEach((c,i)=>{c.items.forEach(it=>it.hidden=false);c.shadow.hidden=false;
      c.pos=[c.spec.x,0,c.spec.z];c.yaw=0;c.pitch=c.roll=c.bob=0;c.update();state.dist[i]=0;state.speed[i]=0;});
    world.showPodium(false);particles.clear();
  }
  function enter(phase){state.phase=phase;state.time=0;hooks.phase&&hooks.phase(phase,state);}

  // the finishing order comes from the server (handed out only after betting has closed)
  function requestResult(){
    const round=state.round;clearTimeout(retry);
    API.getRaceResult(round).then(r=>{
      const valid=r&&Array.isArray(r.order)&&r.order.length===4&&[1,2,3,4].every(n=>r.order.includes(n))&&r.order[0]===r.winner;
      if(!valid) throw new Error('invalid race result');
      if(round===state.round) state.result=r;
    }).catch(e=>{console.warn('getRaceResult failed, retrying',e.message);if(round===state.round) retry=setTimeout(requestResult,1500);});
  }

  function startPodium(){
    nextFirework=.25;rankNow=[];boosting.fill(0);
    world.showPodium(true);particles.clear();
    state.result.order.forEach((num,place)=>{
      const c=cars[num-1];
      if(place>2){c.items.forEach(it=>it.hidden=true);c.shadow.hidden=true;return;}
      const p=world.PODIUM[place];
      c.pos=[p.x,p.h,p.z];c.yaw=Math.PI+[-.55,-.45,.45][place];c.pitch=c.roll=c.bob=0;c.update();
    });
  }
  // a new SERVER round has begun (or the game was opened): back to the grid
  function startRound(c){
    clearTimeout(retry);
    state.round=c.round;state.result=null;state.model=null;state.finished=[];state.simT=0;state.timeScale=1;
    boosting.fill(0);rankNow=[];state.duration=c.bet;resetGrid();enter('betting');
  }
  const wanted=c=>c.el<c.bet?'betting':c.el<c.bet+c.lights?'lights':c.el<c.bet+c.lights+c.race?'race':'podium';

  function update(dt){
    const c=API.clock();
    if(c.round!==state.round) startRound(c);
    const want=PHASES.indexOf(wanted(c));
    // follow the server clock phase by phase (a player who opens the game during a race is taken straight into it)
    while(PHASES.indexOf(state.phase)<want){
      const next=PHASES[PHASES.indexOf(state.phase)+1];
      if(next==='lights') requestResult();
      if(next==='podium'){ if(!state.result) break; startPodium(); }   // the podium needs the result
      enter(next);
    }
    const start={betting:0,lights:c.bet,race:c.bet+c.lights,podium:c.bet+c.lights+c.race}[state.phase];
    state.time=Math.max(0,c.el-start);
    if(state.phase==='betting'){
      state.left=Math.max(0,c.bet-c.el);state.lamps=5;
    } else if(state.phase==='lights'){
      state.lamps=state.time<.5?0:Math.min(5,Math.floor((state.time-.5)/.72)+1);
      cars.forEach((cr,i)=>{cr.bob=Math.sin(state.time*55+i*1.7)*.005*Math.min(1,state.time/2);cr.update();
        if(state.time>1.2&&Math.random()<dt*9) particles.exhaust(cr);});
    } else if(state.phase==='race'){
      if(!state.model){
        // never start before the result has arrived: the cars wait on the grid with the lights on
        if(!state.result){state.lamps=5;world.setLamps(5);particles.update(dt);return;}
        state.model=RaceModel.create(state.result.order,distances,cfg.raceSeconds,seeded(state.round+4099));
        state.simT=0;state.finished=[];state.lamps=0;
      }
      const m=state.model, T=m.winTime;
      const sim=Math.min(SIM.simAt(state.time*SIM.total/c.race),T+2.3+1e-6);
      const sdt=Math.max(0,sim-state.simT), jump=sdt>.3;               // after the app was in the background the cars jump to where they are now
      const pdt=jump?0:Math.min(sdt,.1);
      state.simT=sim;
      const slow=RaceModel.ease(T-.62,T-.38,sim)*(1-RaceModel.ease(T+.42,T+.75,sim));
      state.timeScale=1-.74*slow;
      cars.forEach((cr,i)=>{
        placeCar(i,m.distance(i,sim),pdt);
        if(!jump){
          if(sim<2.4) particles.tyres(cr,pdt,1-sim/2.4);
          const v=state.speed[i];
          particles.spray(cr,pdt,v);
          // sparks where the car bottoms out in corners, and now and then on the straights
          if(v>30&&Math.random()<pdt*(.22+2.2*Math.max(0,Math.abs(pose(i,state.dist[i]).turn)-.5))) particles.sparks(cr,v,9);
          if(boosting[i]>0){boosting[i]-=pdt;particles.boost(cr,v);}
        }
        if(sim>=m.cars[i].finish&&!state.finished.includes(i+1)){state.finished.push(i+1);state.finished.length===1&&!jump&&hooks.winner&&hooks.winner(i+1);}
      });
      particles.update(pdt);
      // a burst of exhaust flame when a car moves up a place
      rankTimer+=pdt;
      if(rankTimer>.25&&sim>2.5){rankTimer=0;const now=standings();now.forEach((num,place)=>{const old=rankNow.indexOf(num);if(old>=0&&place<old)boosting[num-1]=.55;});rankNow=now;}
    } else if(state.phase==='podium'){
      particles.confetti(dt);
      if(state.time>=nextFirework&&state.time<6){nextFirework=state.time+.55+Math.random()*.4;particles.firework();hooks.firework&&hooks.firework();}
    }
    if(state.phase!=='race') particles.update(dt);
    world.setLamps(state.lamps);
  }
  // car numbers from first to last
  function standings(){
    return [0,1,2,3].sort((a,b)=>{
      const fa=state.finished.indexOf(a+1),fb=state.finished.indexOf(b+1);
      if(fa>=0||fb>=0) return (fa<0?9:fa)-(fb<0?9:fb);
      return (state.dist[b]+grid[b].s)-(state.dist[a]+grid[a].s);
    }).map(i=>i+1);
  }
  return {state,update,standings,pose,grid,distances,particles};
}
