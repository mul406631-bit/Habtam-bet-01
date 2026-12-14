// Round flow: waiting → ready (3, 2, 1) → race → celebration → next round.
// Drone positions are a pure function of race time, so slow motion stays exact and the
// finishing order always equals the result from getRaceResult().
const RaceModel=(()=>{
  const TAU=1.6, COAST=2.0;
  const ease=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  const g=t=>t<=0?0:t-TAU*(1-Math.exp(-t/TAU));       // accelerate, then cruise
  // Where each drone flies across the course: [metres right of the middle, height].
  // 1 Red low left, 2 Blue high left, 3 Green high right, 4 Yellow low right. Two drones
  // are always apart sideways or in height, so overtaking never makes them touch.
  const SLOTS=[[-2.9,1.8],[-2.9,3.85],[2.9,3.85],[2.9,1.8]];
  // place of drone i after s metres of the race (clock only adds a small hover wobble)
  function slot(i,s,clock){
    const fade=ease(3,40,s);
    return [SLOTS[i][0]+Math.sin(s*.05+i*2.1)*.35*fade,
            SLOTS[i][1]+Math.sin(s*.071+i*1.7)*.18*fade+Math.sin(clock*3.1+i*1.9)*.05];
  }
  // order: drone numbers from 1st to 4th; E: effort metres to the finish line
  function create(order,E,winTime,rnd){
    const speed=E/g(winTime);                           // cruising speed
    // metres behind the winner as the winner crosses the line
    const lags=[0, 3+rnd()*2.5, 8+rnd()*3.5, 14+rnd()*5];
    const drones=[0,1,2,3].map(i=>{
      const rank=order.indexOf(i+1);
      return {rank,lag:lags[rank],finish:winTime,
        waves:[[1.6+rnd()*1.3, .55+rnd()*.4, rnd()*7],[.7+rnd()*.6, 1.3+rnd()*.55, rnd()*7]],
        // drawn the same way for every drone, and the finishing gaps only open in the last
        // seconds, so mid-race positions give nothing away
        bias:(rnd()-.5)*16};
    });
    // effort covered by drone i after t seconds, before the line
    function running(i,t){
      const b=drones[i];
      const env=ease(2,7,t)*(1-ease(winTime-7,winTime-.7,t));
      let swing=b.bias*Math.sin(Math.PI*Math.max(0,Math.min(1,t/winTime)));
      for(const [amp,f,ph] of b.waves) swing+=amp*Math.sin(t*f+ph);
      return speed*g(t)-b.lag*ease(winTime-9,winTime-.8,t)+swing*env;
    }
    // when each drone reaches the line
    drones.forEach((b,i)=>{
      if(!b.rank) return;
      let lo=winTime,hi=winTime+3;
      for(let k=0;k<40;k++){const m=(lo+hi)/2;if(running(i,m)<E) lo=m; else hi=m;}
      b.finish=hi;
    });
    function effort(i,t){
      const b=drones[i];
      if(t<=0) return 0;
      if(t<b.finish) return running(i,t);
      const v=speed*(1-Math.exp(-b.finish/TAU));       // fly on after the line and slow down
      return E+v*COAST*(1-Math.exp(-(t-b.finish)/COAST));
    }
    return {drones,effort,winTime,order,E,speed};
  }
  // course measurements: where the drones start, and the length of the race
  function course(laps,finishS){
    const NOSE=1.05,START=finishS-NOSE-1.1;            // drone centre, just behind the start line
    const D=laps*Track.L+(finishS-NOSE-START), e0=Track.effortOf(START);
    return {NOSE,START,FINISH:finishS,D,e0,E:Track.effortOf(START+D)-e0,
      distance:e=>Track.distanceOf(e0+e)-START};
  }
  return {create,course,slot,SLOTS,ease};
})();

function createRaceController(world,drones,hooks){
  const LAPS=API.config.laps, C=RaceModel.course(LAPS,world.finishS), F=C.FINISH;
  const ease=RaceModel.ease, PI=Math.PI;
  // while waiting, the drones hover in the places of the reference picture [x, height, z, heading]
  const PLACES=[[11.2,1.90,-.34,PI+.02],[14.4,2.55,-5.25,PI-.55],[29.5,3.20,-3.0,PI+.46],[24.5,2.60,4.5,PI+.50]];
  const state={phase:'betting',time:0,left:API.config.countdownSeconds,duration:API.config.countdownSeconds,simT:0,timeScale:1,
    round:0,wait:false,nextAt:0,betEnd:0,lastRound:-1,model:null,result:null,s:[0,0,0,0],speed:[0,0,0,0],finished:[],count:0,fade:0,flightTime:0};
  let clock=0,pending=null,nextFirework=0;
  const emit=(name,value)=>hooks[name]&&hooks[name](value,state);
  function enter(phase){state.phase=phase;state.time=0;emit('phase',phase);}
  // betting opens only together with a new SERVER round; joining late (or after a race) waits for the next one
  function schedule(){
    const c=API.clock();
    if(c.phase==='BETTING'&&c.left>=2&&c.round!==state.lastRound){
      state.wait=false;state.round=c.round;state.lastRound=c.round;state.betEnd=c.betEnd;state.duration=state.left=c.left;return true;}
    state.wait=true;state.nextAt=c.nextStart;state.left=Math.max(0,(c.nextStart-API.now())/1000);return false;
  }
  schedule();

  async function requestResult(){
    const round=state.round;
    try{
      const r=await API.getRaceResult(round);
      const valid=r&&Array.isArray(r.order)&&r.order.length===4&&[1,2,3,4].every(n=>r.order.includes(n))&&r.order[0]===r.winner;
      if(!valid) throw new Error('invalid race result');
      if(round===state.round) state.result=r;
    }catch(e){console.warn('getRaceResult failed, retrying',e.message);if(round===state.round) pending=setTimeout(requestResult,1500);}
  }

  // hovering in the picture formation, facing the players
  function lineup(dt){
    drones.forEach((d,i)=>{
      const [x,y,z,h]=PLACES[i],bob=Math.sin(clock*2.1+i*1.9)*.07+Math.sin(clock*3.7+i)*.025;
      d.pos=[x+Math.sin(clock*.7+i*2.2)*.07,y+bob,z+Math.sin(clock*.9+i*1.3)*.07];
      d.heading=h+Math.sin(clock*.8+i*2.6)*.04;
      d.pitch=-.10+Math.sin(clock*1.4+i)*.025;d.roll=[0,.10,-.06,-.09][i]+Math.sin(clock*1.1+i*3)*.035;
      d.power=.5;d.update(dt);
    });
  }
  // a drone at its place on the course
  function onCourse(i,dt){
    const d=drones[i],s=state.s[i],v=state.speed[i],[side,height]=RaceModel.slot(i,s,clock),p=Track.at(C.START+s,side);
    d.pos=[p.x,height,p.z];
    d.heading=p.h+Math.max(-.12,Math.min(.12,p.bend*v*.06));
    d.pitch=-.05-Math.min(.17,v*.0065);
    // lean into the bends
    d.roll=Math.max(-.5,Math.min(.5,p.bend*v*v*.014))+Math.sin(clock*2.3+i*2)*.025;
    d.power=state.phase==='race'?Math.min(1,.45+v/24):.45+.4*ease(2.2,3.8,state.time);
    d.update(dt);
  }
  function show(all){drones.forEach(d=>d.items.forEach(it=>it.hidden=false));}
  function toStart(){for(let i=0;i<4;i++){state.s[i]=0;state.speed[i]=0;}state.flightTime=0;show();}
  // the first three hover in front of the FINISH arch, the winner high in the middle
  const SPOTS=[[F+8.5,0,3.35],[F+6.6,-3.9,2.25],[F+6.2,3.9,1.95]];
  function celebrate(){
    nextFirework=.3;
    state.result.order.forEach((num,place)=>{if(place>2) drones[num-1].items.forEach(it=>it.hidden=true);});
  }
  function celebration(dt){
    state.result.order.forEach((num,place)=>{
      if(place>2) return;
      const d=drones[num-1],[s,side,y]=SPOTS[place],p=Track.at(s,side),win=place===0;
      d.pos=[p.x,y+Math.sin(clock*2.2+place*2)*(win?.16:.07),p.z];
      // facing the camera; the winner turns proudly from side to side
      d.heading=p.h+(win?Math.sin(state.time*1.5)*.55:(place===1?-.35:.35));
      d.pitch=-.10;d.roll=win?Math.sin(state.time*2.1)*.12:Math.sin(clock+place)*.04;
      d.power=win?.8:.4;d.update(dt);
    });
    if(state.time>=nextFirework&&state.time<6.3){nextFirework=state.time+.55+Math.random()*.4;const p=Track.at(F+2,0);emit('firework',[p.x,9.5,p.z]);}
  }

  function update(dt){
    clock+=dt;state.time+=dt;
    if(state.phase==='betting'){
      lineup(dt);
      if(state.wait){
        state.fade=0;state.left=Math.max(0,(state.nextAt-API.now())/1000);
        if(state.left<=0&&schedule()) enter('betting');
        return;
      }
      state.left=Math.max(0,(state.betEnd-API.now())/1000);
      // fade out just before leaving for the start line
      state.fade=Math.max(1-ease(0,.5,state.time),ease(.45,0,state.left));
      if(state.left<=0){state.result=null;state.model=null;state.finished=[];state.count=0;requestResult();toStart();enter('ready');
        drones.forEach((d,i)=>onCourse(i,dt));}
    } else if(state.phase==='ready'){
      state.fade=1-ease(.05,.6,state.time);
      const n=3-Math.floor(state.time-.8);
      if(state.time>.8&&n>=1&&n!==state.count){state.count=n;emit('count',n);}
      drones.forEach((d,i)=>onCourse(i,dt));
      // never start before the result has arrived
      if(state.time>3.8&&state.result&&API.now()>=API.raceAt(state.round)-250){
        state.model=RaceModel.create(state.result.order,C.E,API.config.raceSeconds,Math.random);
        state.simT=0;state.count=0;enter('race');emit('count',0);emit('launch');
      }
    } else if(state.phase==='race'){
      const m=state.model,T=m.winTime;
      state.fade=0;
      const slow=ease(T-.65,T-.35,state.simT)*(1-ease(T+.5,T+.9,state.simT));
      state.timeScale=1-.68*slow;
      const sdt=dt*state.timeScale;state.simT+=sdt;state.flightTime=sdt;
      drones.forEach((d,i)=>{
        const s=C.distance(m.effort(i,state.simT)),v=sdt>0?(s-state.s[i])/sdt:state.speed[i];
        state.s[i]=s;state.speed[i]=v;
        onCourse(i,sdt);
      });
      // report arrivals in finishing order, even if two cross in the same frame
      for(const num of m.order) if(state.simT>=m.drones[num-1].finish&&!state.finished.includes(num)){
        state.finished.push(num);
        if(state.finished.length===1) emit('winner',num);
      }
      if(state.simT>m.drones[m.order[3]-1].finish+1.1&&state.simT>T+2.6){celebrate();enter('celebration');celebration(0);}
    } else if(state.phase==='celebration'){
      celebration(dt);
      state.fade=Math.max(1-ease(0,.5,state.time),ease(8,8.5,state.time));
      if(state.time>8.5){
        state.model=null;show();state.wait=true;schedule();enter('betting');lineup(0);
      }
    }
  }
  // drone numbers from first to last
  function standings(){
    return [0,1,2,3].sort((a,b)=>{
      const fa=state.finished.indexOf(a+1),fb=state.finished.indexOf(b+1);
      if(fa>=0||fb>=0) return (fa<0?9:fa)-(fb<0?9:fb);
      return state.s[b]-state.s[a]||a-b;
    }).map(i=>i+1);
  }
  const lapOf=i=>Math.max(1,Math.min(LAPS,Math.floor((C.START+state.s[i]+C.NOSE-F)/Track.L)+1));
  function skipCountdown(){}
  lineup(0);
  return {state,update,standings,lapOf,skipCountdown,course:C,D:C.D,LAPS,SPOTS,PLACES,get clock(){return clock;}};
}
