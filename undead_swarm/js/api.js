// LIVE SERVER ADAPTER (Tolo Birr, REAL money). Everything about rounds, results, money, bets and the player lives on the server
// (live_undead_v1.py -> /api/live/undead/*). This file only READS the shared state and SENDS bets / cash outs - it never decides
// where the player is overrun, what a bet pays or what the balance is.
//
// The rules of the game (all enforced by the server)
// - The multiplier climbs from 1.00x to 10.00x in 40 seconds, the same for every player.
// - At a moment only the server knows (and tells nobody before it happens) the horde overruns the player.
// - Bets are taken only before the run. There are two separate bets per round: red and blue.
// - Cash out while the player is alive and the bet is paid stake x multiplier (the SERVER clock decides the multiplier).
// - Auto cash out pays the chosen multiplier if the player survives to it (also if overrun exactly there).
// - If the player survives to 10.00x, every bet still running is paid at 10.00x.
// - If the player is overrun first, the bet is lost.
// - The shooting you do on the screen is for show: it never changes a bet, a multiplier or a payout.
const API=(()=>{
  const H=()=>window.parent&&window.parent.__udHost;
  const config={demo:false,countdownSeconds:10,readySeconds:3.4,runSeconds:40,waves:4,maxMultiplier:10,
    currency:'ETB',sides:['red','blue'],minBet:10,maxBet:5000,defaultBet:100,
    minCashOut:1.01,autoTargets:[1.5,2,3.5,5,10],autoRounds:10};
  const S={st:null,off:0,samples:[],bets:new Map(),hist:[],balance:0,totalBets:0,player:{name:'Player',level:0},
    enabled:true,ready:false,fails:0,busy:false,busyAt:0,seq:0,timer:null};
  const r2=n=>Math.round(Number(n||0)*100)/100;
  const fail=(code,message)=>{const e=new Error(message);e.code=code;return e;};
  const api=(p,o)=>H().api(p,o);

  // the multiplier after so many seconds (the screen may use it between server messages)
  const multiplierAt=seconds=>Math.floor(100*Math.pow(config.maxMultiplier,Math.max(0,Math.min(1,seconds/config.runSeconds)))+1e-7)/100;
  // server time, corrected for the network delay (the sample with the shortest round trip is the most exact)
  const now=()=>Date.now()+S.off;

  function mapError(e){
    const m=String((e&&e.message)||e||'');
    if(/insufficient|balance/i.test(m)) return fail('balance','Not enough balance');
    if(/already have/i.test(m)) return fail('double',m.replace(/^./,c=>c.toUpperCase()));
    if(/closed/i.test(m)) return fail('late','Betting is closed for this round');
    if(/disabled/i.test(m)) return fail('disabled','Undead Swarm is currently unavailable');
    if(/between/i.test(m)&&/stake/i.test(m)) return fail('limit',`Bet from ${config.minBet} to ${config.maxBet} ${config.currency}`);
    if(/auto cash/i.test(m)) return fail('target','That auto cash out is not allowed');
    if(/table limit/i.test(m)) return fail('table','Table limit reached, please try again shortly');
    if(/too late/i.test(m)) return fail('late','Too late, the horde got through');
    if(/not started/i.test(m)) return fail('early','The fight has not started');
    if(/cash out opens/i.test(m)) return fail('early',m.replace(/^./,c=>c.toUpperCase()));
    if(/no running bet/i.test(m)) return fail('bet','There is no running bet to cash out');
    if(/already settled/i.test(m)) return fail('double','This bet is already paid');
    return e instanceof Error?e:new Error(m);
  }

  // ---------- the shared state ----------
  function apply(st,t0,t1){
    S.samples.push({rtt:t1-t0,off:st.server_time*1000-(t0+t1)/2});if(S.samples.length>8)S.samples.shift();
    let best=S.samples[0];for(const s of S.samples) if(s.rtt<best.rtt) best=s;
    S.off=best.off;S.st=st;
    config.minBet=Number(st.min_stake);config.maxBet=Number(st.max_stake);config.countdownSeconds=st.bet_sec;config.readySeconds=st.ready_sec;
    config.runSeconds=st.run_sec;config.maxMultiplier=st.max_mult;config.minCashOut=st.min_cash;
    if(config.defaultBet<config.minBet||config.defaultBet>config.maxBet) config.defaultBet=Math.max(config.minBet,Math.min(config.maxBet,config.defaultBet));
    S.enabled=!!st.enabled;S.balance=r2(st.balance);S.totalBets=r2(st.total_bets);
    for(const b of st.recent.concat(st.my)) S.bets.set(b.id,b);
    if(S.bets.size>80){const ids=[...S.bets.keys()].sort((a,b)=>b-a).slice(0,60);const keep=new Map(ids.map(i=>[i,S.bets.get(i)]));S.bets.clear();keep.forEach((v,k)=>S.bets.set(k,v));}
    S.hist=st.history.map(h=>({round:h.round_no,multiplier:h.multiplier,survived:h.survived,you:h.you}));
  }
  function shape(st){
    const start=st.start*1000,res=st.result;
    return {number:st.round_no,start,betEnd:start+st.bet_sec*1000,runStart:start+(st.bet_sec+st.ready_sec)*1000,predicted:false,
      result:res?{state:res.state,multiplier:res.multiplier,t:res.t,nextStart:res.next_start*1000}:null};
  }
  // the round on screen. When the run is over, the next round is known to start at `nextStart`: the page does not have to wait for the answer
  function timeline(){
    const st=S.st;if(!st) return null;
    const tl=shape(st);
    if(tl.result&&now()>=tl.result.nextStart){
      const start=tl.result.nextStart;
      return {number:tl.number+1,start,betEnd:start+st.bet_sec*1000,runStart:start+(st.bet_sec+st.ready_sec)*1000,predicted:true,result:null};
    }
    return tl;
  }
  async function poll(){
    if(!H()) return;
    if(S.busy&&Date.now()-S.busyAt<3500) return;          // one request at a time - but a request that hangs never freezes the game
    const mine=++S.seq;S.busy=true;S.busyAt=Date.now();const t0=Date.now();
    try{const st=await api('/live/undead/state');if(mine===S.seq){apply(st,t0,Date.now());S.fails=0;S.ready=true;}}
    catch(_){if(mine===S.seq)S.fails++;}
    if(mine===S.seq){S.busy=false;schedule();}
  }
  function schedule(){
    clearTimeout(S.timer);
    const tl=timeline();let ms=900;
    if(document.hidden) ms=2500;
    else if(tl){const el=(now()-tl.start)/1000;ms=(!tl.result&&el>=config.countdownSeconds-1.2)?400:(tl.result?600:900);}
    S.timer=setTimeout(poll,ms);
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.ready){clearTimeout(S.timer);poll();}});

  // ---------- bets as the screen sees them ----------
  // Money truth is the server's. Only what is already DECIDED by the shown result is derived early (the run is over and the page knows where),
  // so the sounds and the panels do not wait for the next answer. Auto cash outs during the run wait for the server.
  function view(b){
    const v={id:b.id,round:b.round_no,side:b.side,amount:b.stake,autoAt:b.auto,status:'open',cashedAt:null,payout:0};
    if(b.status==='WON'){v.status='won';v.cashedAt=b.mult;v.payout=b.payout;return v;}
    if(b.status==='LOST'){v.status='lost';return v;}
    const tl=timeline();
    if(!tl||tl.number!==b.round_no){v.status='live';return v;}          // an older round the server is just settling
    if(now()<tl.betEnd){v.status='open';return v;}
    v.status='live';
    const res=tl.result;
    if(res){
      let m=0;
      if(b.auto!==null&&b.auto<=res.multiplier+1e-9) m=b.auto; else if(res.state==='survived') m=config.maxMultiplier;
      if(m>0){v.status='won';v.cashedAt=m;v.payout=Math.floor(Math.round(b.stake*100)*Math.round(m*100)/100)/100;}
      else v.status='lost';
    }
    return v;
  }
  const allBets=()=>[...S.bets.values()].sort((a,b)=>a.id-b.id);
  const getBets=wanted=>allBets().filter(b=>b.round_no===wanted).map(view);
  const getMyBets=(limit=20)=>allBets().reverse().slice(0,limit).map(view);
  const getAccount=()=>({balance:S.balance,totalBets:S.totalBets,currency:config.currency});
  function getHistory(limit=6){
    const h=S.hist.map(x=>({...x})),tl=timeline();
    if(tl&&tl.result&&!tl.predicted&&(!h.length||h[0].round!==tl.number)){
      const mine=getBets(tl.number),staked=mine.reduce((s,b)=>s+b.amount,0),paid=mine.reduce((s,b)=>s+b.payout,0);
      h.unshift({round:tl.number,multiplier:tl.result.multiplier,survived:tl.result.state==='survived',you:mine.length?(paid>staked+1e-9?'win':'lose'):null});
    }
    return h.slice(0,limit);
  }

  async function placeBet({round,side,amount,autoAt=null}={}){
    try{
      const r=await api('/live/undead/bet',{method:'POST',json:{side,stake:amount,auto:autoAt}});
      S.balance=r2(r.balance);S.totalBets=r2(S.totalBets+r.stake);
      const raw={id:r.id,round_no:r.round_no,side:r.side,stake:r.stake,auto:r.auto,status:'PENDING',mult:null,payout:0};
      S.bets.set(r.id,raw);
      return {bet:view(raw),account:getAccount()};
    }catch(e){throw mapError(e);}
  }
  // The multiplier is the server's own: the page only says which bet.
  async function cashOut(betId){
    const raw=S.bets.get(betId);if(!raw) throw fail('bet','Unknown bet');
    try{
      const r=await api('/live/undead/cashout',{method:'POST',json:{side:raw.side}});
      raw.status='WON';raw.mult=r.multiplier;raw.payout=r.payout;S.balance=r2(r.balance);
      return {bet:view(raw),account:getAccount()};
    }catch(e){clearTimeout(S.timer);poll();throw mapError(e);}
  }

  const ready=(async()=>{
    if(!H()) throw new Error('This game opens from the Tolo Birr lobby');
    try{const p=await H().profile();S.player={name:p.name||'Player',level:0};S.balance=r2(p.balance);}catch(_){}
    await poll();
    if(!S.ready) throw new Error('Could not reach the game server');
  })();

  return {config,multiplierAt,now,timeline,ready,
    getHistory,placeBet,cashOut,getBets,getMyBets,getAccount,getPlayer:()=>({...S.player}),
    openWallet:()=>{try{H().openWallet();}catch(_){}},exit:p=>{try{H().exit(p||'lobby');}catch(_){}},
    get enabled(){return S.enabled;},get online(){return S.fails<4;},
    get commit(){return S.st?S.st.commit:'';},get lastSeed(){return S.st?S.st.last_seed:'';}};
})();
