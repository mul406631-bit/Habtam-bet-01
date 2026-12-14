// The flow of a round: waiting -> countdown -> run -> destroyed or finished -> waiting.
// LIVE: every phase is read from the SERVER clock (API.timeline()), so every player sees the same round at the same moment.
// Whether and when the car is destroyed comes only from the server: it tells the page after it has happened (timeline().result).
function createRun(events={}){
  const emit=(name,...a)=>{if(events[name])events[name](...a);};
  const state={phase:'betting',time:0,left:API.config.countdownSeconds,t:0,multiplier:1,wave:0,round:0,runId:null,outcome:null,count:0};
  let warned=0,lastRound=null,ended=null,sawResult=false;
  {const tl=API.timeline();if(tl){state.round=tl.number;state.left=Math.max(0,(tl.betEnd-API.now())/1000);}}
  const READY=()=>API.config.readySeconds;
  function enter(p){state.phase=p;state.time=0;emit('phase',p);}
  function newRound(tl,el){
    lastRound=tl.number;state.round=tl.number;ended=null;warned=0;
    state.t=0;state.multiplier=1;state.wave=0;state.outcome=null;state.count=0;state.left=Math.max(0,API.config.countdownSeconds-el);
  }
  function update(dt){
    const tl=API.timeline();
    if(!tl) return;
    const now=API.now(),bet=API.config.countdownSeconds,ready=bet+READY(),el=(now-tl.start)/1000;
    if(tl.number!==lastRound){                         // a new round has opened on the server (or this is the first one)
      newRound(tl,el);
      const want=el<bet?'betting':el<ready?'ready':'run';
      enter(want);
      if(want==='betting') state.time=el;
    }
    if(state.phase==='betting'){
      state.time=el;state.left=Math.max(0,bet-el);
      if(el>=bet){state.t=0;state.multiplier=1;state.wave=0;state.outcome=null;state.count=0;warned=0;enter('ready');state.time=el-bet;}
    } else if(state.phase==='ready'){
      state.time=el-bet;
      const n=3-Math.floor(state.time-.5);
      if(state.time>.5&&n>=1&&n!==state.count){state.count=n;emit('count',n);}
      if(el>=ready){enter('run');emit('count',0);}
    }
    if(state.phase==='run'){
      let t=Math.max(0,(now-tl.runStart)/1000);
      const res=tl.result;
      // the car stops being driven at exactly the moment the server names (never before the page's own clock has got there)
      const over=res&&t>=res.t-1e-3;
      if(over) t=res.t;
      state.t=Math.min(t,API.config.runSeconds);
      state.multiplier=over?res.multiplier:Math.min(API.multiplierAt(state.t),API.config.maxMultiplier-.01);
      const every=API.config.runSeconds/API.config.waves;
      const passed=Math.min(API.config.waves,Math.floor(state.t/every+1e-6));
      if(passed!==state.wave){state.wave=passed;emit('wave',passed);}
      const coming=Math.floor((state.t+2.1)/every);
      if(!over&&coming>warned&&coming<=API.config.waves){warned=coming;emit('warn',coming);}
      if(over){
        ended=res;sawResult=true;state.outcome={state:res.state,multiplier:res.multiplier};
        enter(res.state);emit(res.state,res.multiplier);
      }
    } else if(state.phase==='crashed'||state.phase==='finished'){
      state.time+=dt;
      if(state.phase==='finished') state.t=Math.min(API.config.runSeconds+9,state.t+dt);     // the car rolls on and brakes
    }
  }
  // seconds until the next round opens (only known once the car is over)
  const untilNext=()=>ended?Math.max(0,(ended.nextStart-API.now())/1000):9;
  // how dark the screen is while the view jumps between waiting and driving
  function fade(){
    const s=state,ramp=(a,b,x)=>Math.max(0,Math.min(1,(x-a)/(b-a)));
    if(s.phase==='betting') return Math.max(sawResult?1-ramp(0,.5,s.time):0,ramp(.45,0,s.left));
    if(s.phase==='ready') return 1-ramp(0,.5,s.time);
    if(s.phase==='crashed'||s.phase==='finished') return ramp(.5,0,untilNext());
    return 0;
  }
  function skipCountdown(){}                           // demo only
  return {state,update,fade,skipCountdown,get READY(){return READY();}};
}
