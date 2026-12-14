// Casino interface: player and balance, boat choice, bet, pages and the player's result.
// It only talks to the server through API (js/api.js).
const Icons={
  crown:'<svg viewBox="0 0 64 56"><path d="M4 16l15 12L32 6l13 22 15-12-6 30H10z" fill="url(#gold)" stroke="#7a3d00" stroke-width="2.5" stroke-linejoin="round"/><rect x="10" y="46" width="44" height="8" rx="3" fill="url(#gold)" stroke="#7a3d00" stroke-width="2"/><path d="M32 25l7 9-7 10-7-10z" fill="#e3182a"/><g fill="#ffe27a"><circle cx="4" cy="15" r="4"/><circle cx="32" cy="6" r="5"/><circle cx="60" cy="15" r="4"/></g></svg>',
  coin:'<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="url(#gold)" stroke="#8a4b00" stroke-width="2"/><circle cx="24" cy="24" r="15" fill="none" stroke="#b86a00" stroke-width="2.5"/><text x="24" y="31" text-anchor="middle" font-size="19" font-weight="900" fill="#7a3d00">Br</text></svg>',
  gift:'<svg viewBox="0 0 56 56"><rect x="7" y="22" width="42" height="30" rx="4" fill="#ff5a5f"/><rect x="3" y="15" width="50" height="12" rx="3" fill="#ff7a6b"/><path d="M24 15h8v37h-8z" fill="#ffd23c"/><path d="M28 15C18 15 11 11 14 6c4-5 12 1 14 9 2-8 10-14 14-9 3 5-4 9-14 9z" fill="none" stroke="#ffd23c" stroke-width="4.5"/></svg>',
  bell:'<svg viewBox="0 0 48 48"><path d="M24 5a4 4 0 014 4c7 2 10 8 10 15v8l5 7H5l5-7v-8c0-7 3-13 10-15a4 4 0 014-4zm-6 36h12a6 6 0 01-12 0z" fill="#fff"/></svg>',
  gear:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff"><circle cx="24" cy="24" r="18" stroke-width="8" stroke-dasharray="7.5 6.637" stroke-dashoffset="3.75"/><circle cx="24" cy="24" r="11.5" stroke-width="9"/></svg>',
  power:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round"><path d="M15 12a17 17 0 1018 0M24 5v18"/></svg>',
  trophy:'<svg viewBox="0 0 48 48"><path d="M12 4h24v14c0 8-5 13-9 14v5h7v8H14v-8h7v-5c-4-1-9-6-9-14z" fill="url(#gold)" stroke="#8a4b00" stroke-width="1.5"/><path d="M12 8H4c0 10 4 14 10 15M36 8h8c0 10-4 14-10 15" fill="none" stroke="#ffc21c" stroke-width="3.5"/></svg>',
  home:'<svg viewBox="0 0 48 48"><path d="M24 4L2 24h6v20h12V31h8v13h12V24h6L37 16V8h-6v3z" fill="url(#gold)" stroke="#8a4b00" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  bars:'<svg viewBox="0 0 48 48" fill="url(#gold)"><rect x="4" y="26" width="11" height="18" rx="2"/><rect x="19" y="6" width="11" height="38" rx="2"/><rect x="34" y="17" width="11" height="27" rx="2"/></svg>',
  wallet:'<svg viewBox="0 0 48 48"><path d="M5 12l29-8 4 10" fill="none" stroke="#ffc21c" stroke-width="4" stroke-linejoin="round"/><rect x="3" y="12" width="40" height="31" rx="6" fill="url(#gold)" stroke="#8a4b00" stroke-width="1.5"/><rect x="29" y="21" width="17" height="13" rx="4" fill="#fff0a8" stroke="#8a4b00" stroke-width="1.5"/><circle cx="35" cy="27.5" r="2.6" fill="#8a4b00"/></svg>',
  soundOn:'<svg viewBox="0 0 48 48"><path d="M6 17h9L28 6v36L15 31H6z" fill="#fff"/><path d="M33 16q7 8 0 16M38 10q13 14 0 28" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>',
  soundOff:'<svg viewBox="0 0 48 48"><path d="M6 17h9L28 6v36L15 31H6z" fill="#fff"/><path d="M33 18l12 12M45 18L33 30" stroke="#ff6b60" stroke-width="5" stroke-linecap="round"/></svg>',
  avatar:'<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#2b7bd6"/><circle cx="50" cy="42" r="29" fill="#2a160d"/><path d="M14 100c3-24 18-31 36-31s33 7 36 31z" fill="#f4efe4"/><path d="M38 74q12 12 24 0" stroke="#e8a317" stroke-width="5" fill="none"/><circle cx="50" cy="46" r="20" fill="#b9784c"/><path d="M29 42c5-20 34-24 42 0-12-2-22-6-27-12-3 6-8 10-15 12z" fill="#2a160d"/><g fill="#2a160d"><circle cx="43" cy="46" r="2.4"/><circle cx="58" cy="46" r="2.4"/></g><path d="M43 55q7 6 15 0" stroke="#6d2f1c" stroke-width="2.5" fill="none" stroke-linecap="round"/><g fill="#ffc21c"><circle cx="29" cy="55" r="3.5"/><circle cx="71" cy="55" r="3.5"/></g></svg>'
};

function createUI(race,boats,hooks){
  const $=id=>document.getElementById(id), cfg=API.config;
  const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
  const fmt=v=>Number(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const whole=v=>Math.round(v).toLocaleString('en-US');
  const name=n=>BOAT_NAMES[n-1], css=n=>'#'+TEAMS[n-1].color.toString(16).padStart(6,'0');
  const chip=n=>`<b class="chip" style="--c:${css(n)};--t:${TEAMS[n-1].ink}">${n}</b>`;
  const winnings=(stake,odds)=>Math.round(Math.round(stake*100)*odds)/100;
  const haptic=kind=>{try{(window.Telegram||window.parent.Telegram).WebApp.HapticFeedback.notificationOccurred(kind);}catch(e){}};
  let selected=1, amount=cfg.defaultBet, bet=null, sending=false, player={balance:0,isAdmin:false}, openPanel=null, fps=0, toastTimer, lastKey='', request=null;

  document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=Icons[e.dataset.icon]);
  const open=()=>race.state.phase==='betting'&&race.state.left>cfg.closeMargin;   // the server refuses bets in the last second
  const audio=hooks.audio;
  function toast(text,bad){if(bad) audio.error();const t=$('msg');t.textContent=text;t.className=bad?'show bad':'show';clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.className='',2600);}

  // ---------- player and leaderboard ----------
  let shown=null,counting=0;
  function setBalance(v){
    player.balance=v;cancelAnimationFrame(counting);
    const from=shown,el=$('balance'),done=()=>{shown=v;el.textContent=fmt(v);el.parentElement.classList.remove('gain');};
    if(from===null||from===v||hooks.instant) return done();
    const start=performance.now(),span=v>from?1100:450;
    el.parentElement.classList.toggle('gain',v>from);
    const run=now=>{const k=Math.max(0,Math.min(1,(now-start)/span));if(k>=1) return done();
      shown=from+(v-from)*(1-(1-k)**3);el.textContent=fmt(shown);counting=requestAnimationFrame(run);};
    counting=requestAnimationFrame(run);
  }
  async function refresh(){
    const [p,top]=await Promise.all([API.getPlayer(),API.getTopPlayers()]);
    player=p;setBalance(p.balance);$('pname').textContent=p.name;$('pid').textContent='ID: '+p.id;
    $('unread').textContent=p.unread;$('unread').hidden=!p.unread;
    $('toplist').innerHTML=top.slice(0,5).map((t,i)=>`<li><b>${i+1}</b><span>${esc(t.name)}</span><em>${whole(t.amount)}</em></li>`).join('');
  }

  // ---------- boat choice ----------
  const picks=TEAMS.map(t=>{
    const n=t.number,b=document.createElement('button');b.className='boat';b.style.setProperty('--c',css(n));
    b.setAttribute('aria-label',`Boat ${n}, ${name(n)}`);
    const img=hooks.thumbs&&hooks.thumbs[n-1];
    b.innerHTML=`${img?`<img src="${img}" alt="">`:chip(n)}<strong>${n}</strong>`;
    b.addEventListener('click',()=>{
      if(!open()) return;
      if(bet){toast('Your bet is already placed.',true);return;}
      if(selected!==n) audio.select();
      selected=n;draw();
    });
    $('boats').appendChild(b);return b;
  });

  // ---------- bet amount ----------
  // − and + walk along these steps, kept inside the limits and the balance
  const STEPS=[1,2,3,4,5,10,15,20,25,30,40,50,75,100,150,200,250,300,400,500,750,1000,1500,2000,3000,5000,10000,20000,50000,100000];
  const ceiling=()=>Math.max(cfg.minBet,Math.min(cfg.maxBet,Math.floor(player.balance)));
  const clampAmount=v=>Math.max(cfg.minBet,Math.min(v,ceiling()));
  function step(dir){
    if(bet||sending||!open()) return;
    const list=[...new Set([cfg.minBet,...STEPS,ceiling()])].filter(v=>v>=cfg.minBet&&v<=ceiling()).sort((a,b)=>a-b);
    const next=dir>0?list.find(v=>v>amount):list.filter(v=>v<amount).pop();
    if(next!==undefined){amount=next;audio.chip();}
    draw();
  }
  for(const [id,dir] of [['minus',-1],['plus',1]]){
    let wait,rep;const stop=()=>{clearTimeout(wait);clearInterval(rep);};
    $(id).addEventListener('pointerdown',e=>{if(e.button>0) return;stop();step(dir);wait=setTimeout(()=>rep=setInterval(()=>step(dir),110),420);});
    ['pointerup','pointerleave','pointercancel'].forEach(e=>$(id).addEventListener(e,stop));
    $(id).addEventListener('click',e=>{if(e.detail===0)step(dir);}); // keyboard
  }

  function draw(){
    picks.forEach((b,i)=>{const n=i+1,on=bet?bet.boat===n:selected===n;
      b.classList.toggle('on',on);b.classList.toggle('mine',!!bet&&bet.boat===n);b.setAttribute('aria-pressed',on);b.disabled=!open()||(!!bet&&!on);});
    $('amount').textContent=fmt(bet?bet.amount:amount);
    $('odds').textContent=`Odds ${(bet?bet.odds:cfg.odds).toFixed(2)}x`;
    const locked=!!bet||sending||!open();
    $('minus').disabled=locked||amount<=cfg.minBet;$('plus').disabled=locked||amount>=ceiling();
    $('place').disabled=locked;$('place').classList.toggle('done',!!bet);
    $('placetext').textContent=bet?'BET PLACED ✓':sending?'SENDING…':open()?'PLACE BET':'CLOSED';
    $('placesub').textContent=bet?`Boat ${bet.boat} · win ${fmt(winnings(bet.amount,bet.odds))}`:`Boat ${selected} · win ${fmt(winnings(amount,cfg.odds))}`;
    ticket();
  }
  function ticket(){
    $('ticket').hidden=!bet;
    if(bet){document.body.dataset.mine=bet.boat;
      $('ticket').innerHTML=`${chip(bet.boat)}<span>Your bet <b>${fmt(bet.amount)}</b><small>wins ${fmt(winnings(bet.amount,bet.odds))} Birr</small></span>`;}
    else delete document.body.dataset.mine;
  }
  async function place(){
    if(sending||bet) return;
    if(!open()){toast('Betting is closed for this race.',true);return;}
    if(amount>player.balance){toast('Not enough balance.',true);haptic('error');return;}
    const round=race.state.round,boat=selected,stake=amount,key=`${round}-${boat}-${stake}`;
    // a retry of the same bet keeps its id, so it can never be charged twice
    if(!request||request.key!==key) request={key,id:`${player.id}-${key}-${Date.now()}`};
    sending=true;draw();
    try{
      const r=await API.placeBet({roundId:round,boat,amount:stake,requestId:request.id});
      setBalance(r.balance);
      if(race.state.round===round){bet=r.bet;audio.coin();toast(`Bet placed on boat ${bet.boat} (${name(bet.boat)}): ${fmt(bet.amount)} Birr`);haptic('success');}
    }catch(e){
      if(e.code==='DUPLICATE'){const mine=(await API.getMyBets()).find(b=>b.roundId===round);if(mine&&race.state.round===round) bet=mine;}
      toast(e.code?e.message:'Could not place the bet. Check your connection.',true);haptic('error');
    }
    sending=false;draw();
  }
  $('place').addEventListener('click',place);

  // ---------- pages ----------
  const table=(head,rows,empty)=>rows.length?`<div class="scroll"><table><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`:`<p class="empty">${empty}</p>`;
  const boatCell=n=>`${chip(n)} ${name(n)}`;
  const panels={
    async bets(){const b=await API.getMyBets();return ['My Bets',table(['Race','Boat','Bet','Odds','Result'],b.map(x=>['#'+x.roundId,boatCell(x.boat),fmt(x.amount),x.odds.toFixed(2)+'x',
      x.status==='won'?`<span class="good">Won ${fmt(x.payout)}</span>`:x.status==='lost'?'<span class="bad">Lost</span>':'Waiting']),'No bets yet. Pick a boat and press PLACE BET.')];},
    async history(){const h=await API.getHistory();return ['Race History',table(['Race','1st','2nd','3rd','4th'],h.map(x=>['#'+x.roundId,...x.order.map(boatCell)]),'No finished races yet.')];},
    async wallet(){const w=await API.getWallet();setBalance(w.balance);return ['Wallet',
      `<div class="stats"><div><small>Balance (Birr)</small><b>${fmt(w.balance)}</b></div></div><div class="row"><button class="btn sel" data-act="deposit">Deposit / Wallet</button></div>`+
      table(['Recent bets','Birr'],w.items.map(i=>[esc(i.text),`<span class="${i.amount<0?'bad':'good'}">${i.amount<0?'−':'+'}${fmt(Math.abs(i.amount))}</span>`]),'No bets yet.')];},
    async notes(){const n=await API.getNotifications();$('unread').hidden=true;return ['Notifications',n.map(x=>`<article><b>${esc(x.title)}</b><p>${esc(x.text)}</p></article>`).join('')];},
    async settings(){
      const sw=(kind,label,v)=>`<div class="row"><span>${label}</span>${[['on',true],['off',false]].map(([t,val])=>`<button class="btn ${v===val?'sel':''}" data-sound="${kind}" data-value="${t}">${t}</button>`).join('')}</div>`;
      return ['Settings',sw('sfx','Sound effects',audio.effects)+sw('music','Music',audio.music)+`<div class="row"><span>Graphics</span>${['auto','high','low'].map(q=>`<button class="btn ${hooks.quality()===q?'sel':''}" data-quality="${q}">${q}</button>`).join('')}</div>
      <div class="row"><span>Speed</span><b>${fps?Math.round(fps)+' FPS':'measuring…'}</b></div>`];},
    async exit(){return ['Leave the game?',`<p class="note">A bet you have placed stays on the race.</p><div class="row"><button class="btn" data-act="leave">Exit</button><button class="btn sel" data-act="close">Keep playing</button></div>`];}
  };
  const nav=[...document.querySelectorAll('#nav button')];
  function mark(){const cur=nav.some(b=>b.dataset.panel===openPanel)?openPanel:'home';
    nav.forEach(b=>{const on=b.dataset.panel===cur;b.classList.toggle('on',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});}
  async function show(key){
    if(key==='home') return close();
    if(race.state.phase!=='betting') return;
    openPanel=key;mark();
    try{const [title,html]=await panels[key]();if(openPanel!==key||race.state.phase!=='betting') return;
      const body=$('mbody'),top=$('mtitle').textContent===title&&!$('modal').hidden?body.scrollTop:0;
      $('mtitle').textContent=title;body.innerHTML=html;$('modal').hidden=false;body.scrollTop=top;
    }catch(e){toast(e.message,true);close();}
  }
  function close(){openPanel=null;$('modal').hidden=true;mark();}
  document.querySelectorAll('[data-panel]').forEach(b=>b.addEventListener('click',()=>show(b.dataset.panel)));
  $('addfunds').addEventListener('click',e=>{e.stopImmediatePropagation();API.openWallet();},true);
  $('mclose').addEventListener('click',close);
  $('modal').addEventListener('click',async e=>{
    if(e.target===$('modal')) return close();
    const b=e.target.closest('button');if(!b) return;
    if(b.dataset.quality){hooks.setQuality(b.dataset.quality);show('settings');}
    if(b.dataset.sound){const yes=b.dataset.value==='on';audio.set(b.dataset.sound,yes);if(yes&&audio.muted){audio.toggle();soundIcon();}show('settings');}
    if(b.dataset.act==='deposit') API.openWallet();
    if(b.dataset.act==='close') close();
    if(b.dataset.act==='leave') API.exit('lobby');
  });
    addEventListener('keydown',e=>{if(e.key==='Escape') close();});
  function soundIcon(){const m=audio.muted,b=$('mute');b.innerHTML=Icons[m?'soundOff':'soundOn'];b.setAttribute('aria-pressed',m);b.setAttribute('aria-label',m?'Turn sound on':'Mute sound');}
  $('mute').addEventListener('click',()=>{audio.toggle();soundIcon();if(!audio.muted) setTimeout(()=>audio.click(),60);});
  soundIcon();
  // a click for ordinary buttons; the boats, − + and the bet have their own sounds
  $('hud').addEventListener('click',e=>{const b=e.target.closest('button');
    if(b&&!b.disabled&&!b.matches('#place,#mute,#minus,#plus,.boat')) audio.click();});

  // ---------- the player's result ----------
  const calm=matchMedia('(prefers-reduced-motion:reduce)');
  function coinShower(){
    if(calm.matches) return;
    const box=$('coins');box.textContent='';
    for(let i=0;i<36;i++){const c=document.createElement('i');c.innerHTML=Icons.coin;
      c.style.cssText=`left:${(Math.random()*96).toFixed(1)}%;--d:${(Math.random()*.9).toFixed(2)}s;--t:${(1.3+Math.random()*1.1).toFixed(2)}s;--s:${(.6+Math.random()*.7).toFixed(2)};--r:${Math.random()<.5?'-':''}${360+(Math.random()*540|0)}deg`;
      box.appendChild(c);}
    setTimeout(()=>box.textContent='',3600);
  }
  // paid as soon as the race is over; shown a moment later, if the winner scene is still on
  async function settle(round){
    let s;
    try{s=await API.getSettlement(round);}catch(e){setTimeout(()=>settle(round),1500);return;}
    const present=()=>{
      setBalance(s.balance);
      if(!s.bet||race.state.round!==round||race.state.phase!=='celebration') return;
      const won=s.bet.status==='won', place=race.state.result.order.indexOf(s.bet.boat)+1;
      $('payout').className=won?'won':'lost';
      $('ptitle').textContent=won?'YOU WIN!':'NOT THIS TIME';
      $('pamount').textContent=won?`+${fmt(s.bet.payout)} Birr`:`−${fmt(s.bet.amount)} Birr`;
      $('ptext').textContent=`Boat ${s.bet.boat} (${name(s.bet.boat)}) finished ${['1st','2nd','3rd','4th'][place-1]} · Balance ${fmt(s.balance)}`;
      $('payout').hidden=false;haptic(won?'success':'warning');audio[won?'win':'lose']();if(won) coinShower();
    };
    if(hooks.instant) present(); else setTimeout(present,1400);
  }
  $('pclose').addEventListener('click',()=>$('payout').hidden=true);

  function onPhase(p){
    if(p==='betting'){bet=API.myBetFor(race.state.round)||null;sending=false;request=null;$('payout').hidden=true;$('coins').textContent='';
      refresh().then(()=>{amount=clampAmount(amount);draw();});}
    if(p!=='betting'){close();clearTimeout(toastTimer);$('msg').className='';}
    if(p==='celebration') settle(race.state.round);
    draw();
  }

  // project(x,y,z) gives the screen position of a point in the 3D scene, or null
  function update(project){
    const st=race.state;
    if(st.phase==='betting'){
      const s=Math.ceil(st.left),hurry=st.left<=5;
      $('wait').classList.toggle('hurry',hurry);
      $('place').classList.toggle('call',hurry&&st.left>0&&!bet&&!sending);
      const mt=`Race starts in ${s} s`;if($('mtime').textContent!==mt) $('mtime').textContent=mt;
      const key=`${s}|${st.left>0}`;if(key!==lastKey){lastKey=key;draw();}
    }
    // arrow over the boat you backed
    const mine=bet&&(st.phase==='race'||st.phase==='ready')?boats[bet.boat-1]:null,marker=$('marker');
    const q=mine&&project(mine.pos[0],3.1,mine.pos[2]);
    marker.hidden=!q;
    if(q){marker.style.left=q[0]+'px';marker.style.top=q[1]+'px';marker.style.color=css(bet.boat);}
  }
  mark();
  refresh().then(draw);draw();
  return {update,onPhase,show,close,setFps:v=>fps=v};
}
