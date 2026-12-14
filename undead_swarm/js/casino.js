// The casino part of the screen: balance, the two bets, targets, Bet Now / Cash Out and the
// small windows. It only asks api.js and shows the answer; every rule is checked again there.
function createCasino(run,events={}){
  const $=id=>document.getElementById(id);
  const C=API.config, sides=C.sides, NAME={red:'Red',blue:'Blue'};
  const money=x=>x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const times=x=>x.toFixed(2)+'x';
  // what a bet is worth at a multiplier, counted the same way as on the server
  const worth=(amount,m)=>Math.floor(Math.round(amount*100)*Math.round(m*100)/100)/100;
  const set=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
  // the style sheet makes long texts smaller, so it is told how long they are
  const fit=(el,text)=>{if(el.textContent!==text){el.textContent=text;el.style.setProperty('--n',Math.max(8,text.length));}};

  const amount={red:C.defaultBet,blue:C.defaultBet}, busy={};
  let target=C.autoTargets.includes(3.5)?3.5:C.autoTargets[0];
  let auto=null;                       // {left, bets} while Auto is on
  const paidSeen=new Set(API.getMyBets(50).filter(b=>b.status==='won').map(b=>b.id));

  const mine=()=>API.getBets(run.state.round);
  const betOf=side=>mine().find(b=>b.side===side);
  const betting=()=>run.state.phase==='betting';

  // lets sound and effects know what happened
  const emit=(name,...a)=>{if(events[name])events[name](...a);};
  let toastTimer=0;
  function toast(text,kind=''){
    const t=$('toast');t.textContent=text;t.className='';void t.offsetWidth;t.className='show '+kind;
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.className='',2600);
  }

  const refuse=text=>{toast(text,'bad');emit('refused');};

  // ---------- betting ----------
  const template=()=>mine().map(b=>({side:b.side,amount:b.amount,autoAt:b.autoAt}));
  // one request at a time for each side, so a double tap cannot send two
  function send(side,call){
    if(busy[side]) return Promise.resolve(false);
    busy[side]=true;
    return call().then(()=>true,e=>{refuse(e.message);return false;}).then(ok=>{busy[side]=false;update();return ok;});
  }
  function place(side,wanted={amount:amount[side],autoAt:target}){
    if(!betting()||betOf(side)) return Promise.resolve(false);
    const round=run.state.round;
    return send(side,()=>API.placeBet({round,side,amount:wanted.amount,autoAt:wanted.autoAt}).then(()=>{
      emit('placed');
      if(auto&&run.state.round===round) auto.bets=template();
    }));
  }
  function cashOut(side){
    const bet=betOf(side);
    if(!bet||bet.status!=='live') return Promise.resolve(false);
    return send(side,()=>API.cashOut(bet.id));
  }
  // the panel of one colour: places that bet before the run, takes the money during it
  function panel(side){return betting()?place(side):cashOut(side);}
  // the round button: both bets at once, or cash out everything still running
  function betNow(){
    if(betting()){
      const open=sides.filter(s=>!betOf(s));
      const total=open.reduce((sum,s)=>sum+amount[s],0);
      if(total>API.getAccount().balance+1e-9){refuse(open.length>1?'Not enough balance for both bets':'Not enough balance');return;}
      open.forEach(s=>place(s));
    } else mine().filter(b=>b.status==='live').forEach(b=>cashOut(b.side));
  }
  function step(side,dir){
    if(!betting()||betOf(side)) return;
    const a=amount[side], probe=dir>0?a:a-.01, size=probe<100?10:probe<500?50:probe<1000?100:500;
    let next=dir>0?Math.floor(a/size+1e-9)*size+size:Math.ceil(a/size-1e-9)*size-size;
    if(dir>0){const cap=Math.min(C.maxBet,Math.floor(API.getAccount().balance));if(next>cap)next=Math.max(a,cap);}
    next=Math.max(C.minBet,Math.min(C.maxBet,next));
    if(next!==amount[side])emit('tap','tick');
    amount[side]=next;
    update();
  }

  // ---------- auto: repeats the last bets for a few rounds ----------
  function toggleAuto(){
    emit('tap','auto');
    if(auto){auto=null;toast('Auto is off');update();return;}
    let bets=betting()?template():[];
    if(!bets.length){
      const last=API.getMyBets(2),round=last.length?last[0].round:null;
      bets=last.filter(b=>b.round===round).map(b=>({side:b.side,amount:b.amount,autoAt:b.autoAt}));
    }
    auto={left:C.autoRounds,bets:bets.length?bets:null};
    toast(bets.length?`Auto on: your bets repeat for ${C.autoRounds} rounds`:'Auto on: place a bet and it will repeat','good');
    update();
  }
  function newRound(){
    if(!auto||!auto.bets) return;
    const total=auto.bets.reduce((sum,b)=>sum+b.amount,0);
    if(total>API.getAccount().balance+1e-9){auto=null;refuse('Auto stopped: not enough balance');return;}
    const bets=auto.bets;
    bets.forEach(b=>place(b.side,b));
    if(--auto.left<=0){auto=null;toast('Last automatic round. Auto is off now');}
  }

  // ---------- the small windows ----------
  let open=null;
  function dialog(kind){
    const d=$('dialog');
    if(!kind||open===kind){open=null;d.hidden=true;nav('home');return;}
    open=kind;d.hidden=false;emit('tap','open');nav(kind);
    {
      const mineRows=API.getMyBets(12).map(b=>{
        const end=b.status==='won'?`<td class="good">${times(b.cashedAt)}</td><td class="good">+${money(b.payout)}</td>`
          :b.status==='lost'?'<td class="bad">lost</td><td>0.00</td>':'<td>running</td><td>–</td>';
        return `<tr><td>#${b.round}</td><td class="${b.side}">${NAME[b.side]}</td><td>${money(b.amount)}</td>${end}</tr>`;}).join('');
      const table=mineRows?`<table><tr><th>Round</th><th>Bet</th><th>Amount</th><th>Cash out</th><th>Paid</th></tr>${mineRows}</table>`:'<p>No bets yet.</p>';
      if(kind==='history'){
        $('dtitle').textContent='My bets';
        $('dbody').innerHTML=table;
      } else {
        $('dtitle').textContent='How to play and sound';
        $('dbody').innerHTML=`${events.switches?events.switches():''}<ul>
          <li>Place a Red bet, a Blue bet or both before the fight starts.</li>
          <li>Press Cash Out while you are alive: you get your bet × the multiplier.</li>
          <li>If the horde overruns you first, the bet is lost.</li>
          <li>A target (1.50x – 10.00x) cashes out by itself. Tap it again to switch it off.</li>
          <li>If you survive to ${times(C.maxMultiplier)}, running bets are paid at ${times(C.maxMultiplier)}.</li>
          <li>Auto repeats your last bets for ${C.autoRounds} rounds.</li>
          <li>Bets: ${money(C.minBet)} – ${money(C.maxBet)} ${C.currency}.</li>
          <li>Every player sees the same round. The shooting is for fun: your shots never change a bet. When the horde gets through is fixed before the round and shown after it. Fair-play code of this round: <code>${(API.commit||'').slice(0,16)}</code></li></ul>
          <h4>My bets</h4>${table}`;
      }
      if(events.wire)events.wire($('dbody'));
    }
  }

  const nav=kind=>document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.open===kind));
  // ---------- wiring ----------
  for(const side of sides){
    const box=$('bet-'+side);
    box.querySelector('.place').addEventListener('click',()=>panel(side));
    for(const [cls,dir] of [['minus',-1],['plus',1]]){
      const b=box.querySelector('.'+cls);let wait=0,again=0;
      const stop=()=>{clearTimeout(wait);clearInterval(again);};
      b.addEventListener('pointerdown',e=>{if(e.button)return;stop();step(side,dir);wait=setTimeout(()=>again=setInterval(()=>step(side,dir),90),420);});
      for(const ev of ['pointerup','pointerleave','pointercancel','blur']) b.addEventListener(ev,stop);
      b.addEventListener('contextmenu',e=>e.preventDefault());
      b.addEventListener('click',e=>{if(!e.detail)step(side,dir);});          // keyboard
    }
  }
  $('betnow').addEventListener('click',betNow);
  const pills=C.autoTargets.map(v=>{const b=document.createElement('button');b.className='pill';b.textContent=times(v);
    b.addEventListener('click',()=>{target=target===v?null:v;emit('tap','select');if(target===null)toast('Cash out by hand');update();});
    $('pills').insertBefore(b,$('autobtn'));return [v,b];});
  $('autobtn').addEventListener('click',toggleAuto);
  $('add').addEventListener('click',()=>{emit('tap','open');API.openWallet();});
  $('gear').addEventListener('click',()=>dialog('help'));
  $('dclose').addEventListener('click',()=>dialog(null));
  // the menu: Home and Games go back to the lobby, History shows my real bets, Help shows the rules and the sound switches
  document.querySelectorAll('#nav button').forEach(b=>b.addEventListener('click',()=>{
    const k=b.dataset.open;
    if(k==='home'||k==='games'){emit('tap','open');API.exit('lobby');}
    else dialog(k);
  }));
  const who=API.getPlayer();
  fit($('pname'),who.name);set($('plevel'),who.level?'Lv.'+who.level+' ★':'');
  const leave=document.getElementById('exit');if(leave)leave.addEventListener('click',()=>{emit('tap','open');API.exit('lobby');});

  // ---------- what is shown, every frame ----------
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  let count=null;      // {from, to, start} while the balance is counting up
  function counted(real){
    if(!count) count={from:real,to:real,start:0};
    const now=performance.now(),at=()=>count.from+(count.to-count.from)*Math.min(1,(now-count.start)/900);
    // money leaving shows at once; money arriving counts up while the coins fly in
    if(real!==count.to) count=real>count.to&&!still.matches?{from:at(),to:real,start:now}:{from:real,to:real,start:0};
    return now-count.start>=900?count.to:Math.floor(at()*100)/100;
  }
  function show(box,state,title,note,enabled){
    const b=box.querySelector('.place');
    if(box.dataset.state!==state) box.dataset.state=state;
    set(b.querySelector('b'),title);set(b.querySelector('small'),note);
    b.disabled=!enabled;
  }
  function update(){
    const s=run.state,account=API.getAccount(),bets=mine(),isBetting=betting();
    const m=$('money'),have=money(counted(account.balance));
    if(m.dataset.v!==have){m.dataset.v=have;m.innerHTML=`${have}<em>${account.currency}</em>`;m.style.setProperty('--n',Math.max(8,money(account.balance).length+3));}
    fit($('totalbets'),money(account.totalBets));
    for(const b of bets) if(b.status==='won'&&!paidSeen.has(b.id)){paidSeen.add(b.id);
      toast(`${NAME[b.side]} paid ${money(b.payout)} ${C.currency} at ${times(b.cashedAt)}`,'good');emit('paid',b,$('bet-'+b.side));}
    for(const side of sides){
      const box=$('bet-'+side),bet=bets.find(b=>b.side===side);
      const plan=bet?bet.autoAt:target,planText=plan?'Auto cash out '+times(plan):'Cash out by hand';
      if(isBetting){
        if(bet) show(box,'placed','✓ Bet placed',planText,false);
        else if(amount[side]>account.balance) show(box,'short',`Place Bet (${NAME[side]})`,'Not enough balance',false);
        else show(box,'open',`Place Bet (${NAME[side]})`,planText,!busy[side]&&s.left>.85);
      } else if(!bet) show(box,'none',`No ${NAME[side]} bet`,'Next round soon',false);
      else if(bet.status==='won') show(box,'won',`WON ${money(bet.payout)}`,'Cashed out at '+times(bet.cashedAt),false);
      else if(bet.status==='lost') show(box,'lost','LOST',`${NAME[side]} bet ${money(bet.amount)}`,false);
      else if(s.phase==='run') show(box,'live',`CASH OUT ${money(worth(bet.amount,s.multiplier))}`,
        `${NAME[side]} ${money(bet.amount)}${bet.autoAt?' · auto at '+times(bet.autoAt):''}`,!busy[side]&&s.multiplier>=C.minCashOut);
      else show(box,'placed','✓ Bet is in',planText,false);
      set(box.querySelector('output'),money(bet?bet.amount:amount[side]));
      const locked=!isBetting||!!bet;
      box.querySelector('.minus').disabled=locked||amount[side]<=C.minBet;
      box.querySelector('.plus').disabled=locked||amount[side]>=Math.min(C.maxBet,Math.floor(account.balance));
    }
    // the round button
    const center=$('betnow'),live=bets.filter(b=>b.status==='live'),unplaced=sides.filter(x=>!bets.some(b=>b.side===x));
    let state,big,small='',enabled=false;
    if(isBetting){
      if(unplaced.length){const total=unplaced.reduce((sum,x)=>sum+amount[x],0);
        state='bet';big='BET\nNOW';small=money(total);enabled=!unplaced.some(x=>busy[x])&&s.left>.85;}   // too little money: it says why when pressed
      else {state='done';big='BETS\nIN';}
    } else if(s.phase==='run'&&live.length){
      state='cash';big='CASH\nOUT';small=money(live.reduce((sum,b)=>sum+worth(b.amount,s.multiplier),0));enabled=s.multiplier>=C.minCashOut;
    } else if(s.phase==='ready'){state='done';big=bets.length?'GET\nREADY':'NO\nBET';}
    else {
      const paid=bets.reduce((sum,b)=>sum+b.payout,0);
      if(paid){state='won';big='YOU\nGOT';small=money(paid);}
      else if(bets.length){state='lost';big='YOU\nLOST';small=money(bets.reduce((sum,b)=>sum+b.amount,0));}
      else {state='done';big='NEXT\nROUND';}
    }
    if(center.dataset.state!==state) center.dataset.state=state;
    set(center.querySelector('b'),big);set(center.querySelector('small'),small);center.disabled=!enabled;
    // targets and auto
    for(const [v,b] of pills){b.classList.toggle('on',v===target);b.disabled=!isBetting;}
    const a=$('autobtn');a.classList.toggle('on',!!auto);a.setAttribute('aria-pressed',String(!!auto));
    set(a,auto?`■ Auto ${auto.left}`:'▶ Auto');
  }
  // the window with the sound switches stays open until the player closes it or a countdown begins
  const on={phase(p){if(p==='betting')newRound();if(p==='ready'&&open==='help')dialog(null);update();}};
  update();
  return {on,update,place,cashOut,betNow,step,toggleAuto,dialog,
    get open(){return open;},get amounts(){return {...amount};},get target(){return target;},get auto(){return auto&&{...auto};}};
}
