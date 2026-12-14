// =============================================================================
// REAL BETTING ADAPTER (Tolo Birr). Talks to the live engine through the parent page (window.parent.__crHost.api = apiFetch):
//   GET  /live/circuit/state      POST /live/circuit/bet {car, stake, round_no}      GET /live/circuit/my-bets
// The SERVER owns the round clock, the finishing order, the odds, the limits, every balance change and every payout.
// This file only maps that state to the shapes the screen expects. It never decides a result and never changes a balance.
// Round clock (server, seconds in a round): 0-15 betting, 15-20 start lights, 20-41.2 race, then podium until the round ends (50).
// =============================================================================
const API=(()=>{
  const H=()=>window.parent&&window.parent.__crHost;
  const config={demo:false,countdownSeconds:15,raceSeconds:16,raceRealSeconds:21.2,odds:3.4,minBet:5,maxBet:1000,betStep:5,defaultBet:10,closeMargin:1};
  const S={st:null,off:0,base:0,roundSec:50,betSec:15,lightsSec:5,raceSec:21.2,balance:0,player:{id:0,name:'Player'},top:[],enabled:true,ready:false,fails:0};
  const r2=n=>Math.round(Number(n||0)*100)/100;
  const fail=(code,message)=>{const e=new Error(message);e.code=code;return e;};
  const api=(p,o)=>H().api(p,o);
  function mapError(e){
    const m=String((e&&e.message)||e||'');
    if(/insufficient|balance/i.test(m)) return fail('NO_BALANCE','Not enough balance.');
    if(/already have a bet/i.test(m)) return fail('DUPLICATE','You already have a bet on this race.');
    if(/has changed/i.test(m)) return fail('CHANGED','The race has changed. Please bet again.');
    if(/closed/i.test(m)) return fail('BETTING_CLOSED','Betting is closed for this race.');
    if(/disabled/i.test(m)) return fail('DISABLED','Mini Circuit Race is currently unavailable.');
    if(/between/i.test(m)) return fail('LIMIT',m);
    if(/table limit/i.test(m)) return fail('TABLE_LIMIT','Table limit reached, please try again shortly.');
    return e instanceof Error?e:new Error(m);
  }
  // server time in ms, corrected for the network delay (the sample with the shortest round trip is the most exact)
  const samples=[];
  const now=()=>Date.now()+S.off;
  function apply(st,t0,t1){
    samples.push({rtt:t1-t0,off:st.server_time*1000-(t0+t1)/2});if(samples.length>8)samples.shift();
    let best=samples[0];for(const s of samples) if(s.rtt<best.rtt) best=s;
    S.off=best.off;S.st=st;S.roundSec=st.round_sec;S.betSec=st.bet_sec;S.lightsSec=st.lights_sec;S.raceSec=st.race_sec;
    S.base=Math.floor(st.server_time/st.round_sec)-st.round_no;      // displayed race number = absolute round - base
    config.odds=Number(st.odds);config.minBet=Number(st.min_stake);config.maxBet=Number(st.max_stake);
    config.countdownSeconds=st.bet_sec;config.raceRealSeconds=st.race_sec;config.closeMargin=Number(st.close_margin)||1;
    S.enabled=!!st.enabled;S.balance=r2(st.balance);
    if(config.defaultBet<config.minBet) config.defaultBet=config.minBet;
    if(config.defaultBet>config.maxBet) config.defaultBet=config.maxBet;
    S.top=(st.top||[]).map(x=>({name:x.name,amount:r2(x.payout)}));
  }
  async function fresh(){const t0=Date.now(),st=await api('/live/circuit/state'),t1=Date.now();apply(st,t0,t1);return st;}
  async function poll(){
    if(document.hidden) return;
    try{await fresh();S.fails=0;}catch(e){S.fails++;}
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.ready) poll();});
  // where the shared clock is right now (all times in ms on the server clock)
  function clock(){
    const t=now()/1000,rn=Math.floor(t/S.roundSec),el=t-rn*S.roundSec,start=rn*S.roundSec*1000;
    return {round:rn-S.base,el,start,betEnd:start+S.betSec*1000,raceAt:start+(S.betSec+S.lightsSec)*1000,
      raceEnd:start+(S.betSec+S.lightsSec+S.raceSec)*1000,nextStart:start+S.roundSec*1000,
      bet:S.betSec,lights:S.lightsSec,race:S.raceSec};
  }
  const ready=(async()=>{
    if(!H()) throw new Error('This game opens from the Tolo Birr lobby');
    await fresh();
    try{const p=await H().profile();S.player={id:p.id,name:p.name};S.balance=r2(p.balance);}catch(_){}
    S.ready=true;setInterval(poll,3000);
  })();

  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  async function refreshBalance(){
    try{const p=await H().profile();S.balance=r2(p.balance);}catch(_){}
    return S.balance;
  }
  const pub=b=>b&&{roundId:b.round_no,car:b.car,amount:r2(b.stake),odds:Number(b.odds)||config.odds,status:b.status==='WON'?'won':b.status==='LOST'?'lost':'pending',payout:r2(b.payout)};
  // my bet on a race the server already knows about (used to restore the ticket after re-opening the game)
  const myBetFor=roundId=>{const st=S.st;if(!st) return null;
    if(st.my_bet&&st.my_bet.round_no===roundId) return pub(st.my_bet);
    if(st.my_prev&&st.my_prev.round_no===roundId) return pub(st.my_prev);return null;};

  async function getPlayer(){const b=await refreshBalance();return {id:S.player.id,name:S.player.name,isAdmin:false,bonus:0,unread:0,balance:b};}
  async function getTopPlayers(){return S.top.slice();}
  async function getNotifications(){
    return [{title:'How to play',text:'Pick one of the 4 cars and press PLACE BET before the countdown ends. One bet per race.'},
      {title:'Payout',text:`If your car wins, your bet is paid ${config.odds.toFixed(2)}x. The server decides the winner; the animation only shows it.`},
      {title:'Same race for everyone',text:'All players watch the same race. Your balance is updated when the race is over.'}];
  }

  async function placeBet({roundId,car,amount}){
    try{
      const r=await api('/live/circuit/bet',{method:'POST',json:{car:car,stake:amount,round_no:roundId}});
      S.balance=r2(r.balance);
      return {bet:{roundId:r.round_no,car:r.car,amount:r2(r.stake),odds:Number(r.odds),status:'pending',payout:0},balance:S.balance};
    }catch(e){
      const err=mapError(e);
      if(err.code==='DUPLICATE'){      // a retry of a bet that already went through: show it instead of an error
        try{await fresh();const b=myBetFor(roundId);if(b) return {bet:b,balance:await refreshBalance()};}catch(_){}
      }
      throw err;
    }
  }

  // the order is handed out only after betting has closed; the animation only DISPLAYS it
  async function getRaceResult(roundId){
    for(let i=0;i<40;i++){
      let st=S.st;
      if(!(st&&st.round_no===roundId&&st.order)) st=await fresh();
      if(st.round_no===roundId&&st.order) return {roundId,winner:st.order[0],order:st.order.slice()};
      if(st.round_no>roundId){const h=(st.history||[]).find(x=>x.round_no===roundId);if(h) return {roundId,winner:h.order[0],order:h.order.slice()};throw new Error('race no longer available');}
      await sleep(600);
    }
    throw new Error('no result yet');
  }

  // paid by the server when the race is over; throws until it has happened, the screen asks again
  async function getSettlement(roundId){
    const st=await fresh();let b=null;
    if(st.my_bet&&st.my_bet.round_no===roundId) b=st.my_bet;
    else if(st.my_prev&&st.my_prev.round_no===roundId) b=st.my_prev;
    else{const l=await api('/live/circuit/my-bets');b=(l.items||[]).find(x=>x.round_no===roundId)||null;}
    if(b&&b.status==='PENDING') throw new Error('not settled yet');
    return {bet:pub(b),balance:await refreshBalance()};
  }

  async function getMyBets(){const l=await api('/live/circuit/my-bets');return (l.items||[]).map(pub);}
  async function getHistory(){const st=S.st||await fresh();return (st.history||[]).map(h=>({roundId:h.round_no,order:h.order.slice()}));}
  return {config,ready,now,clock,myBetFor,getPlayer,getTopPlayers,getNotifications,placeBet,getRaceResult,getSettlement,getMyBets,getHistory,
    openWallet:()=>{try{H().openWallet();}catch(_){}},exit:p=>{try{H().exit(p||'lobby');}catch(_){}},get enabled(){return S.enabled;}};
})();
