// =============================================================================
// REAL BETTING ADAPTER (Tolo Birr). Talks to the live engine through the parent page (window.parent.__drHost.api = apiFetch):
//   GET  /live/drone/state      POST /live/drone/bet {drone, stake}      GET /live/drone/my-bets
// The SERVER owns the round clock, the finishing order, the odds, the limits, every balance change and every payout.
// This file only maps that state to the shapes the screen expects. It never decides a result and never changes a balance.
// =============================================================================
const API=(()=>{
  const H=()=>window.parent&&window.parent.__drHost;
  const config={demo:false,countdownSeconds:15,raceSeconds:52,laps:3,odds:3.8,minBet:1,maxBet:10000,defaultBet:10};
  const S={st:null,off:0,base:0,roundSec:90,betSec:15,cdSec:4,balance:0,player:{id:0,name:'Player'},top:[],enabled:true,ready:false,fails:0};
  const r2=n=>Math.round(Number(n||0)*100)/100;
  const fail=(code,message)=>{const e=new Error(message);e.code=code;return e;};
  const api=(p,o)=>H().api(p,o);
  function mapError(e){
    const m=String((e&&e.message)||e||'');
    if(/insufficient|balance/i.test(m)) return fail('NO_BALANCE','Not enough balance.');
    if(/already have a bet/i.test(m)) return fail('DUPLICATE','You already have a bet on this race.');
    if(/closed/i.test(m)) return fail('BETTING_CLOSED','Betting is closed for this race.');
    if(/disabled/i.test(m)) return fail('DISABLED','Drone Arena is currently unavailable.');
    if(/between/i.test(m)) return fail('LIMIT',m);
    if(/table limit/i.test(m)) return fail('TABLE_LIMIT','Table limit reached, please try again shortly.');
    return e instanceof Error?e:new Error(m);
  }
  // server time, corrected for the network delay
  const now=()=>Date.now()+S.off;
  function apply(st,t0,t1){
    S.st=st;S.off=st.server_time*1000-(t0+t1)/2;S.roundSec=st.round_sec;S.betSec=st.bet_sec;S.cdSec=st.countdown_sec;
    S.base=Math.floor(st.server_time/st.round_sec)-st.round_no;      // displayed race number = absolute round - base
    config.odds=Number(st.mult);config.minBet=Number(st.min_stake);config.maxBet=Number(st.max_stake);
    config.countdownSeconds=st.bet_sec;S.enabled=!!st.enabled;
    if(config.defaultBet<config.minBet) config.defaultBet=config.minBet;
    if(config.defaultBet>config.maxBet) config.defaultBet=config.maxBet;
    S.top=(st.top||[]).map(x=>({name:x.name,amount:r2(x.payout)}));
  }
  async function poll(){
    if(document.hidden) return;
    try{const t0=Date.now(),st=await api('/live/drone/state'),t1=Date.now();apply(st,t0,t1);S.fails=0;}catch(e){S.fails++;}
  }
  // where the shared clock is right now
  function clock(){
    const t=now()/1000,rn=Math.floor(t/S.roundSec),el=t-rn*S.roundSec,start=rn*S.roundSec*1000;
    const phase=el<S.betSec?'BETTING':'CLOSED';
    return {round:rn-S.base,phase,left:Math.max(0,S.betSec-el),betEnd:start+S.betSec*1000,raceAt:start+(S.betSec+S.cdSec)*1000,nextStart:start+S.roundSec*1000};
  }
  const roundStart=round=>(round+S.base)*S.roundSec*1000;
  const raceAt=round=>roundStart(round)+(S.betSec+S.cdSec)*1000;
  const ready=(async()=>{
    if(!H()) throw new Error('no host');
    const t0=Date.now(),st=await api('/live/drone/state'),t1=Date.now();apply(st,t0,t1);
    try{const p=await H().profile();S.player={id:p.id,name:p.name};S.balance=r2(p.balance);}catch(_){}
    S.ready=true;setInterval(poll,3000);
  })();

  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  async function fresh(){const t0=Date.now(),st=await api('/live/drone/state'),t1=Date.now();apply(st,t0,t1);return st;}
  async function refreshBalance(){
    try{const p=await H().profile();S.balance=r2(p.balance);}catch(_){}
    return S.balance;
  }
  const pub=(b,odds)=>b&&{roundId:b.round_no,drone:b.drone,amount:r2(b.stake),odds:Number(b.mult||odds),status:b.status==='WON'?'won':b.status==='LOST'?'lost':'pending',payout:r2(b.payout)};

  async function getPlayer(){const b=await refreshBalance();return {id:S.player.id,name:S.player.name,isAdmin:false,balance:b,bonus:0,unread:0};}
  async function getTopPlayers(){return S.top.slice();}
  async function getNotifications(){return [];}
  async function openRound(){}                       // the server opens and closes rounds on its own clock

  async function placeBet({roundId,drone,amount}){
    try{await api('/live/drone/bet',{method:'POST',json:{drone:drone,stake:amount}});}
    catch(e){throw mapError(e);}
    const b=await refreshBalance();
    return {bet:{roundId,drone,amount:r2(amount),odds:config.odds,status:'pending',payout:0},balance:b};
  }

  // the order is handed out only after betting has closed; the animation only DISPLAYS it
  async function getRaceResult(roundId){
    for(let i=0;i<40;i++){
      const st=await fresh();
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
    else if(st.round_no>roundId||st.round_no<roundId){const l=await api('/live/drone/my-bets');b=(l.items||[]).find(x=>x.round_no===roundId)||null;}
    if(b&&b.status==='PENDING') throw new Error('not settled yet');
    return {bet:pub(b,config.odds),balance:await refreshBalance()};
  }

  async function getMyBets(){const l=await api('/live/drone/my-bets');return (l.items||[]).map(x=>pub(x,config.odds));}
  async function getHistory(){const st=S.st||await fresh();return (st.history||[]).map(h=>({roundId:h.round_no,order:h.order.slice()}));}
  async function getWallet(){
    const [b,bets]=await Promise.all([refreshBalance(),getMyBets().catch(()=>[])]);
    const items=[];
    bets.slice(0,30).forEach(x=>{items.push({text:`Bet · race #${x.roundId}`,amount:-x.amount});if(x.status==='won') items.push({text:`Win · race #${x.roundId}`,amount:x.payout});});
    return {balance:b,bonus:0,items:items.slice(0,30)};
  }
  return {config,ready,now,clock,roundStart,raceAt,getPlayer,getTopPlayers,getNotifications,openRound,placeBet,getRaceResult,getSettlement,getMyBets,getHistory,getWallet,
    openWallet:()=>{try{H().openWallet();}catch(_){}},exit:p=>{try{H().exit(p||'lobby');}catch(_){}},get enabled(){return S.enabled;}};
})();
