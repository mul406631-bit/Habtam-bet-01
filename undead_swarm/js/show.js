// SHOW ONLY - no money here. The yard, the horde and the shooting are a picture of the round that the server decided.
// Nothing in this file can change a bet, a multiplier or a payout: the multiplier comes from the server clock (run.js / api.js)
// and whether you are overrun is decided by the server (and told only after it has happened).
// While the run is on, a sniper in the watchtower covers the player, so the horde never reaches him. The moment the server says
// "overrun" the sniper stops and the horde breaks through (rush()). Your own shots are real shots at the picture only: a kill is a
// kill on your screen, nothing more.
const Show=(()=>{
  const DEFAULT={lives:99,magazine:30,reloadSeconds:1.6,fireInterval:.12,range:20,waveSeconds:10,
    waveSize:n=>Math.round(5+2.2*(n-1)+.75*(n-1)*(n-1)),brutes:n=>n<3?0:Math.floor((n-1)/2),runners:n=>Math.min(.4,.07*(n-1)),
    walkSpeed:.9,speedGrowth:.09,runnerSpeed:2.1,windup:1.05,recover:.7,grace:.8,waiting:22,
    opening:[[-2.1,-10.5],[1.3,-12.5],[-.2,-15]],brutePoints:3,
    multiplier:()=>0,cap:10};                     // the picture never "reaches" a multiplier: the server clock does
  const RULES={...DEFAULT};
  const ALLY_AT=.28;                              // the sniper fires when a blow is this close
  let r=null,rushing=false,rnd=Math.random;
  const seedOf=n=>(Math.imul((n|0)||1,2654435761)>>>0)||1;

  function begin(round){
    Object.assign(RULES,DEFAULT);rushing=false;
    r=Yard.createRound(RULES,seedOf(round));rnd=seeded(seedOf(round)^0x9e3779b9);r.pose();
  }
  // the sniper: a zombie about to strike is shot down just in time
  function ally(){
    if(rushing)return;
    const d=r.data;
    for(const z of d.list){
      if(z.state!=='attack'||z.windup>ALLY_AT)continue;
      let guard=0,dead=false;
      while(!dead&&guard++<8)dead=Yard.wound(z,{part:'head',point:[z.x,1.7,z.z]},rnd);
      if(z.spot!==null&&z.spot!==undefined)d.spots[z.spot]=null;
      z.spot=null;d.kills++;
      d.events.push({type:'ally',time:d.time,id:z.id,kind:z.kind,x:z.x,z:z.z});
    }
  }
  // move the picture forward to `t` seconds after the run began (a page that opens late catches up here)
  function advanceTo(t){
    if(!r)return;
    const d=r.data;let left=Math.min(120,t-d.time);
    while(left>1e-4&&d.status==='running'){const dt=Math.min(1/60,left);r.step(dt);ally();left-=dt;}
    r.pose();
  }
  // the server said "overrun": the sniper stops and the horde breaks through
  function rush(){
    if(!r||rushing)return;rushing=true;
    Object.assign(RULES,{windup:.55,recover:.2,grace:.4});
    r.data.lives=4;r.data.graceEnds=0;r.rush();
  }
  // the server said "survived": the round simply ends
  function survive(){if(r&&!rushing)r.finish('survived');}
  const view=wavesMax=>{
    const d=r.data,w=Math.max(1,Math.min(wavesMax,d.wave));
    return {status:d.status,time:d.time,wave:w,waveLeft:Math.max(0,Math.min(RULES.waveSeconds,d.wave*RULES.waveSeconds-d.time)),
      lives:Math.max(0,Math.min(4,rushing?d.lives:4)),ammo:d.ammo,reloadLeft:d.reloadEnds?Math.max(0,d.reloadEnds-d.time):0,
      zombies:d.list,kills:d.kills,events:d.events.splice(0)};
  };
  return {rules:RULES,begin,advanceTo,rush,survive,view,
    shoot:(eye,dir)=>r?r.shoot(eye,dir):{accepted:false,reason:'noRound'},
    reload:()=>r?r.reload():false,
    get rushing(){return rushing;},get active(){return !!r;},get time(){return r?r.data.time:0;},clear(){r=null;rushing=false;}};
})();
