// Round flow: betting → ready (3, 2, 1) → race → celebration → next round.
// EVERY phase follows the SERVER clock (API.clock()), so all players see the same race at the same moment, also after the app was in the
// background or opened in the middle of a race. Boat positions are a pure function of race time, so slow motion stays exact and the
// finishing order always equals the result from the server (the animation only displays it).
const RaceModel=(()=>{
  const TAU=2.1, COAST=2.3;
  const ease=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  const g=t=>t<=0?0:t-TAU*(1-Math.exp(-t/TAU));       // accelerate, then cruise
  // order: boat numbers from 1st to 4th; E: effort metres to the finish line
  function create(order,E,winTime,rnd){
    const speed=E/g(winTime);                           // cruising speed
    // metres behind the winner as the winner crosses the line
    const lags=[0, 3.5+rnd()*2.5, 9+rnd()*3.5, 15.5+rnd()*5];
    const boats=[0,1,2,3].map(i=>{
      const rank=order.indexOf(i+1);
      return {rank,lag:lags[rank],finish:winTime,
        waves:[[1.7+rnd()*1.2, .55+rnd()*.35, rnd()*7],[.8+rnd()*.6, 1.25+rnd()*.5, rnd()*7]],
        // drawn the same way for every boat, and the finishing gaps only open in the last
        // seconds, so mid-race positions give nothing away
        bias:(rnd()-.5)*16};
    });
    // effort covered by boat i after t seconds, before the line
    function running(i,t){
      const b=boats[i];
      const env=ease(2,7,t)*(1-ease(winTime-7,winTime-.7,t));
      let swing=b.bias*Math.sin(Math.PI*Math.max(0,Math.min(1,t/winTime)));
      for(const [amp,f,ph] of b.waves) swing+=amp*Math.sin(t*f+ph);
      return speed*g(t)-b.lag*ease(winTime-9,winTime-.8,t)+swing*env;
    }
    // when each boat reaches the line
    boats.forEach((b,i)=>{
      if(!b.rank) return;
      let lo=winTime,hi=winTime+3;
      for(let k=0;k<40;k++){const m=(lo+hi)/2;if(running(i,m)<E) lo=m; else hi=m;}
      b.finish=hi;
    });
    function effort(i,t){
      const b=boats[i];
      if(t<=0) return 0;
      if(t<b.finish) return running(i,t);
      const v=speed*(1-Math.exp(-b.finish/TAU));       // roll on after the line and slow down
      return E+v*COAST*(1-Math.exp(-(t-b.finish)/COAST));
    }
    return {boats,effort,winTime,order,E,speed};
  }
  return {create,ease};
})();

function createRaceController(world,boats,hooks){
  const NOSE=2.85*BoatFactory.SCALE;                  // from a boat's middle to the tip of its bow
  const cfg=API.config, LAPS=cfg.laps, D=Track.L*LAPS, E=Track.effortOf(D);
  const LANES=[-5.4,-1.8,1.8,5.4];                    // boat 1 on the inside of the course
  // while waiting, the boats cruise in the places of the reference picture [x, z, degrees]
  const PARADE=[[27.0,-10.6,36],[23.4,-3.65,38],[31.6,1.5,38],[27.6,6.4,45]], CRUISE=8.5, DEG=Math.PI/180;
  const ease=RaceModel.ease;
  const spray=new Particles(3800);
  const PHASES=['betting','ready','race','celebration'];
  const T=cfg.raceSeconds, SIM_END=T+2.6;             // the race scene ends 2.6 simulated seconds after the winner's time

  // real seconds of the race -> simulated seconds (the slow-motion finish is part of this mapping, so it is the same for everyone)
  const SIM=(()=>{
    const h=1/240,arr=[0];let s=0;
    while(s<SIM_END){const slow=ease(T-.65,T-.35,s)*(1-ease(T+.5,T+.9,s));s+=h*(1-.68*slow);arr.push(s);}
    const last=arr.length-1;
    return {total:last*h,simAt(r){const k=Math.max(0,r)/h,i=Math.floor(k);return i>=last?SIM_END:arr[i]+(arr[i+1]-arr[i])*(k-i);}};
  })();
  // same waves and overtakes for every player: the random numbers come from the race number
  const seeded=seed=>{let a=(seed*2654435761)>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=(t+Math.imul(t^t>>>7,61|t))^t;return((t^t>>>14)>>>0)/4294967296;};};

  const state={phase:'betting',time:0,left:cfg.countdownSeconds,duration:cfg.countdownSeconds,simT:0,timeScale:1,
    round:0,model:null,result:null,s:[0,0,0,0],dist:[0,0,0,0],speed:[0,0,0,0],finished:[],times:[0,0,0,0],count:0,fade:0,celDur:9};
  const flow=[0,0],foam=new Float32Array(16);
  let clock=0,pending=null,nextFirework=0;
  const emit=(name,value)=>hooks[name]&&hooks[name](value,state);
  function enter(phase){state.phase=phase;state.time=0;emit('phase',phase);}

  // the finishing order comes from the server (handed out only after betting has closed)
  function requestResult(){
    const round=state.round;clearTimeout(pending);
    API.getRaceResult(round).then(r=>{
      const valid=r&&Array.isArray(r.order)&&r.order.length===4&&[1,2,3,4].every(n=>r.order.includes(n))&&r.order[0]===r.winner;
      if(!valid) throw new Error('invalid race result');
      if(round===state.round) state.result=r;
    }).catch(e=>{console.warn('getRaceResult failed, retrying',e.message);if(round===state.round) pending=setTimeout(requestResult,1500);});
  }

  // move a boat on the water and let it throw spray; speed in metres per second
  function drive(i,dt,x,z,heading,speed,power,lean,drift){
    const b=boats[i];
    b.pos[0]=x;b.pos[2]=z;b.heading=heading;
    b.update(clock,flow,power,lean);
    const f=[Math.cos(heading),0,Math.sin(heading)];
    if(power>.03&&dt>0) spray.spray('b'+i,b.pos,f,8.5,Math.min(1,power),dt,drift,speed);
    foam.set([x,z,heading,.1+.9*Math.min(1,power)],i*4);
  }
  function parade(dt){
    flow[0]+=Math.cos(38*DEG)*(CRUISE+.6)*dt;flow[1]+=Math.sin(38*DEG)*(CRUISE+.6)*dt;
    boats.forEach((b,i)=>{
      const [x,z,h]=PARADE[i];
      drive(i,dt,x+Math.sin(clock*.47+i*2.3)*.35,z+Math.sin(clock*.61+i*1.1)*.18,h*DEG+Math.sin(clock*.52+i*1.7)*.018,CRUISE,1,0,0);
    });
  }
  // a boat at its place on the course
  function onCourse(i,dt){
    const v=state.speed[i],s=state.s[i]-NOSE,fade=ease(6,45,state.s[i]);
    const side=LANES[i]+Math.sin(state.s[i]*.045+i*2.1)*.35*fade;
    const p=Track.at(s,side),lean=Math.max(-.2,Math.min(.2,p.bend*v*v*.0042));
    // the bow points a little into the bend, as the stern slides
    drive(i,dt,p.x,p.z,p.h+Math.max(-.16,Math.min(.16,p.bend*v*.1)),v,
      state.phase==='race'?Math.max(.12,Math.min(1,v/28)):.1,lean,v*.72);
  }
  function toStart(){
    flow[0]=flow[1]=0;spray.clear();
    for(let i=0;i<4;i++){state.s[i]=0;state.dist[i]=0;state.speed[i]=0;}
    world.setCourse(true);boats.forEach(b=>{b.items.forEach(it=>it.hidden=false);b.setCheer(false);});
  }
  // the first three line up in front of the gate, the winner in the middle
  const SPOTS=[[119,25.5,207],[127,33.5,196],[126,17.5,216]];
  function celebrate(){
    spray.clear();nextFirework=.4;
    boats[state.result.winner-1].setCheer(true);
    state.result.order.forEach((num,place)=>{if(place>2) boats[num-1].items.forEach(it=>it.hidden=true);});
  }
  function celebration(dt){
    state.result.order.forEach((num,place)=>{
      if(place>2){foam[(num-1)*4+3]=0;return;}
      const [x,z,h]=SPOTS[place];
      drive(num-1,dt,x+Math.sin(clock*.5+place)*.25,z+Math.sin(clock*.7+place*2)*.2,h*DEG+Math.sin(clock*.4+place)*.03,0,.08,0,0);
    });
    const [x,z]=SPOTS[0];
    if(state.time<6) for(let i=spray.due('flash',14,dt);i>0;i--) spray.flash(100);
    if(state.time<6.5) spray.confetti(dt,[x,6.5,z]);
    if(state.time>=nextFirework&&state.time<6){nextFirework=state.time+.6+Math.random()*.4;spray.firework([FINISH_X+4,12,29]);emit('firework');}
  }

  // a new SERVER round has begun (or the game was opened): back to the parade
  function startRound(c){
    clearTimeout(pending);
    state.round=c.round;state.result=null;state.model=null;state.finished=[];state.count=0;state.simT=0;state.timeScale=1;
    state.duration=state.left=c.bet;state.celDur=Math.max(3,c.round_sec-c.bet-c.ready-c.race);
    spray.clear();world.setCourse(false);boats.forEach(b=>{b.items.forEach(it=>it.hidden=false);b.setCheer(false);});
    for(let i=0;i<4;i++){state.s[i]=0;state.dist[i]=0;state.speed[i]=0;}
    enter('betting');
    for(let k=0;k<20;k++){clock+=1/30;parade(1/30);spray.update(1/30);}
  }
  const wanted=c=>c.el<c.bet?'betting':c.el<c.bet+c.ready?'ready':c.el<c.bet+c.ready+c.race?'race':'celebration';
  const startOf=(c,p)=>({betting:0,ready:c.bet,race:c.bet+c.ready,celebration:c.bet+c.ready+c.race}[p]);

  function makeModel(){state.model=RaceModel.create(state.result.order,E,T,seeded(state.round+4099));}
  // report arrivals in finishing order, even if two cross in the same frame
  function checkFinish(){
    const m=state.model;
    for(const num of m.order) if(state.simT>=m.boats[num-1].finish&&!state.finished.includes(num)){
      state.finished.push(num);state.times[num-1]=m.boats[num-1].finish;
      if(state.finished.length===1){spray.cannon([FINISH_X-1.5,4,13.5],1);spray.cannon([FINISH_X-1.5,4,44],-1);emit('winner',num);}
    }
  }

  function update(dt){
    clock+=dt;
    const c=API.clock();
    if(c.round!==state.round) startRound(c);
    const want=PHASES.indexOf(wanted(c));
    // follow the server clock phase by phase (a player who opens the game during a race is taken straight into it)
    while(PHASES.indexOf(state.phase)<want){
      const next=PHASES[PHASES.indexOf(state.phase)+1];
      if(next==='ready'){state.result=null;state.model=null;state.finished=[];state.count=0;requestResult();toStart();enter('ready');}
      else if(next==='race'){
        if(!state.result) break;                         // never start before the result has arrived: the boats wait at the line
        makeModel();state.simT=0;state.count=0;enter('race');emit('count',0);
        boats.forEach(b=>spray.launch(b.pos,b.heading));
      } else if(next==='celebration'){
        if(!state.result) break;
        if(!state.model) makeModel();
        state.simT=SIM_END;checkFinish();
        boats.forEach((b,i)=>{const e=state.model.effort(i,SIM_END);state.dist[i]=e;state.s[i]=Track.distanceOf(e);state.speed[i]=0;});
        celebrate();enter('celebration');
      }
    }
    state.time=Math.max(0,c.el-startOf(c,state.phase));
    if(state.phase==='betting'){
      state.left=Math.max(0,c.bet-c.el);
      parade(dt);
      // fade out just before leaving for the start line
      state.fade=Math.max(1-ease(0,.5,state.time),ease(.45,0,state.left));
    } else if(state.phase==='ready'){
      state.fade=1-ease(.05,.6,state.time);
      const n=3-Math.floor(state.time-.8);
      if(state.time>.8&&n>=1&&n!==state.count){state.count=n;emit('count',n);}
      boats.forEach((b,i)=>onCourse(i,dt));
    } else if(state.phase==='race'){
      const m=state.model;
      state.fade=0;
      const sim=Math.min(SIM.simAt(state.time*SIM.total/c.race),SIM_END);
      const sdt=Math.max(0,sim-state.simT), jump=sdt>.3;          // after the app was in the background the boats jump to where they are now
      const pdt=jump?0:Math.min(sdt,.1);
      state.simT=sim;
      const slow=ease(T-.65,T-.35,sim)*(1-ease(T+.5,T+.9,sim));
      state.timeScale=1-.68*slow;
      boats.forEach((b,i)=>{
        const e=m.effort(i,sim),s=Track.distanceOf(e);
        // speed in metres per simulated second, taken from the model itself so it is the same however the frames fall
        const back=Math.min(sim,1/30),v=back>1e-4?(s-Track.distanceOf(m.effort(i,sim-back)))/back:state.speed[i];
        state.dist[i]=e;state.s[i]=s;state.speed[i]=v;
        onCourse(i,pdt);
      });
      checkFinish();
      // cameras flash in the stand, more and more as the boats near the line
      if(pdt>0) for(let i=spray.due('flash',3+22*ease(T-8,T,sim),pdt);i>0;i--) spray.flash(boats[standings()[0]-1].pos[0]);
      world.mist(spray,pdt);spray.update(pdt);
    } else if(state.phase==='celebration'){
      celebration(dt);
      state.fade=Math.max(1-ease(0,.5,state.time),ease(state.celDur-.5,state.celDur,state.time));
    }
    if(state.phase!=='race'){world.mist(spray,dt);spray.update(dt);}
    world.update(clock,flow);
  }
  // boat numbers from first to last
  function standings(){
    return [0,1,2,3].sort((a,b)=>{
      const fa=state.finished.indexOf(a+1),fb=state.finished.indexOf(b+1);
      if(fa>=0||fb>=0) return (fa<0?9:fa)-(fb<0?9:fb);
      return state.s[b]-state.s[a]||a-b;
    }).map(i=>i+1);
  }
  const lapOf=i=>Math.max(1,Math.min(LAPS,Math.floor(state.s[i]/Track.L)+1));
  world.setCourse(false);boats.forEach(b=>b.setCheer(false));
  // let spray and mist build up before the first picture
  for(let i=0;i<150;i++){clock+=1/30;parade(1/30);world.mist(spray,1/30);spray.update(1/30);}
  world.update(clock,flow);
  return {state,update,standings,lapOf,spray,flow,foam,D,E,LAPS,LANES,NOSE,SPOTS,get clock(){return clock;}};
}
