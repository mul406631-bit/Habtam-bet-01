// Screen interface. It only talks to the server through API (js/api.js).
const Icons={
  crown:'<svg viewBox="0 0 64 56"><path d="M4 16l15 12L32 6l13 22 15-12-6 30H10z" fill="url(#gold)" stroke="#7a3d00" stroke-width="2.5" stroke-linejoin="round"/><rect x="10" y="46" width="44" height="8" rx="3" fill="url(#gold)" stroke="#7a3d00" stroke-width="2"/><path d="M32 25l7 9-7 10-7-10z" fill="#e3182a"/><g fill="#ffe27a"><circle cx="4" cy="15" r="4"/><circle cx="32" cy="6" r="5"/><circle cx="60" cy="15" r="4"/></g></svg>',
  coin:'<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="url(#gold)" stroke="#8a4b00" stroke-width="2"/><circle cx="24" cy="24" r="15" fill="none" stroke="#b86a00" stroke-width="2.5"/><text x="24" y="31" text-anchor="middle" font-size="19" font-weight="900" fill="#7a3d00">Br</text></svg>',
  gift:'<svg viewBox="0 0 56 56"><rect x="7" y="22" width="42" height="30" rx="4" fill="#ff5a5f"/><rect x="3" y="15" width="50" height="12" rx="3" fill="#ff7a6b"/><path d="M24 15h8v37h-8z" fill="#ffd23c"/><path d="M28 15C18 15 11 11 14 6c4-5 12 1 14 9 2-8 10-14 14-9 3 5-4 9-14 9z" fill="none" stroke="#ffd23c" stroke-width="4.5"/></svg>',
  bell:'<svg viewBox="0 0 48 48"><path d="M24 5a4 4 0 014 4c7 2 10 8 10 15v8l5 7H5l5-7v-8c0-7 3-13 10-15a4 4 0 014-4zm-6 36h12a6 6 0 01-12 0z" fill="#fff"/></svg>',
  gear:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff"><circle cx="24" cy="24" r="18" stroke-width="8" stroke-dasharray="7.5 6.637" stroke-dashoffset="3.75"/><circle cx="24" cy="24" r="11.5" stroke-width="9"/></svg>',
  power:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round"><path d="M15 12a17 17 0 1018 0M24 5v18"/></svg>',
  trophy:'<svg viewBox="0 0 48 48"><path d="M12 4h24v14c0 8-5 13-9 14v5h7v8H14v-8h7v-5c-4-1-9-6-9-14z" fill="url(#gold)"/><path d="M12 8H4c0 10 4 14 10 15M36 8h8c0 10-4 14-10 15" fill="none" stroke="#ffc21c" stroke-width="3.5"/></svg>',
  home:'<svg viewBox="0 0 48 48"><path d="M24 4L2 23h6v20h12V30h8v13h12V23h6z" fill="url(#gold)"/></svg>',
  bars:'<svg viewBox="0 0 48 48" fill="url(#gold)"><rect x="4" y="26" width="11" height="18" rx="2"/><rect x="19" y="6" width="11" height="38" rx="2"/><rect x="34" y="17" width="11" height="27" rx="2"/></svg>',
  wallet:'<svg viewBox="0 0 48 48"><path d="M6 10l28-6v8h6a4 4 0 014 4v24a4 4 0 01-4 4H8a4 4 0 01-4-4V14z" fill="url(#gold)"/><rect x="28" y="22" width="18" height="12" rx="3" fill="#4a2600"/><circle cx="34" cy="28" r="2.6" fill="#ffd23c"/></svg>',
  soundOn:'<svg viewBox="0 0 48 48"><path d="M6 17h9L28 6v36L15 31H6z" fill="#fff"/><path d="M33 16q7 8 0 16M38 10q13 14 0 28" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>',
  soundOff:'<svg viewBox="0 0 48 48"><path d="M6 17h9L28 6v36L15 31H6z" fill="#fff"/><path d="M33 18l12 12M45 18L33 30" stroke="#ff6b60" stroke-width="5" stroke-linecap="round"/></svg>',
  avatar:'<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#2b7bd6"/><circle cx="50" cy="42" r="29" fill="#2a160d"/><path d="M14 100c3-24 18-31 36-31s33 7 36 31z" fill="#e8a317"/><circle cx="50" cy="46" r="20" fill="#b9784c"/><path d="M29 42c5-20 34-24 42 0-12-2-22-6-27-12-3 6-8 10-15 12z" fill="#2a160d"/><g fill="#2a160d"><circle cx="43" cy="46" r="2.4"/><circle cx="58" cy="46" r="2.4"/></g><path d="M43 55q7 6 15 0" stroke="#6d2f1c" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>'
};

function createUI(race,hooks){
  const $=id=>document.getElementById(id), cfg=API.config;
  const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
  const fmt=v=>Number(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const carName=n=>CAR_SPECS[n-1].name, css=n=>'#'+CAR_SPECS[n-1].color.toString(16).padStart(6,'0');
  const dot=n=>`<i class="dot" style="background:${css(n)}"></i>`;
  let selected=1, amount=cfg.defaultBet, bet=null, sending=false, player={balance:0}, shownOrder='', toastTimer, openPanel=null, fps=0;

  document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=Icons[e.dataset.icon]);
  const ui=$('ui');
  function scale(){ui.style.setProperty('--u',Math.min(ui.clientWidth/1672,ui.clientHeight/941)+'px');}
  new ResizeObserver(scale).observe(ui);scale();

  function toast(text,bad){if(bad)hooks.audio.error();const t=$('toast');t.textContent=text;t.className=bad?'show bad':'show';clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.className='',2600);}
  const haptic=kind=>{try{(window.parent.Telegram||window.Telegram).WebApp.HapticFeedback.notificationOccurred(kind);}catch(e){}};

  // ---------- player, leaderboard ----------
  function setBalance(v){player.balance=v;$('balance').textContent=fmt(v);}
  async function refresh(){
    const [p,top]=await Promise.all([API.getPlayer(),API.getTopPlayers()]);
    player=p;setBalance(p.balance);$('pname').textContent=p.name;$('pid').textContent='ID: '+p.id;
    $('toplist').innerHTML=top.slice(0,5).map((t,i)=>`<li><b>${i+1}</b><span>${esc(t.name)}</span><em>${fmt(t.amount)}</em></li>`).join('');
  }

  // ---------- betting ----------
  const cards=[...CAR_SPECS].map(c=>{
    const b=document.createElement('button');b.className='card';b.style.setProperty('--c',css(c.number));
    b.innerHTML=`<img alt=""><span>${c.name}</span><strong></strong><mark>✓</mark>`;
    b.addEventListener('click',()=>{if(bet){toast('Your bet is already placed.',true);return;}selected=c.number;draw();});
    $('cars').appendChild(b);return b;
  });
  const open=()=>race.state.phase==='betting'&&race.state.left>cfg.closeMargin+.2;   // the server refuses bets in the last second
  const clampAmount=v=>Math.max(cfg.minBet,Math.min(v,cfg.maxBet,Math.max(cfg.minBet,Math.floor(player.balance))));
  function draw(){
    cards.forEach((c,i)=>{const n=i+1;c.classList.toggle('on',selected===n);c.classList.toggle('mine',!!bet&&bet.car===n);
      c.setAttribute('aria-pressed',selected===n);c.querySelector('strong').textContent=(bet&&bet.car===n?bet.odds:cfg.odds).toFixed(2)+'x';});
    $('amount').textContent=fmt(bet?bet.amount:amount);
    const locked=!!bet||sending||!open();
    $('minus').disabled=locked||amount<=cfg.minBet;$('plus').disabled=locked||amount>=clampAmount(Infinity);
    $('place').disabled=locked;$('place').classList.toggle('done',!!bet);
    $('placetext').textContent=bet?'BET PLACED ✓':sending?'SENDING…':'PLACE BET';
    $('placesub').textContent=bet?`Possible win ${fmt(Math.round(bet.amount*100*bet.odds)/100)} Birr`:'';
  }
  function step(dir){
    if(bet||!open()) return;
    const s=amount>=500?50:amount>=100&&!(dir<0&&amount===100)?10:cfg.betStep;
    amount=clampAmount(amount+dir*s);draw();
  }
  // press and hold repeats
  for(const [id,dir] of [['minus',-1],['plus',1]]){
    let wait,rep;const stop=()=>{clearTimeout(wait);clearInterval(rep);};
    $(id).addEventListener('pointerdown',()=>{stop();step(dir);wait=setTimeout(()=>rep=setInterval(()=>step(dir),90),420);});
    ['pointerup','pointerleave','pointercancel'].forEach(e=>$(id).addEventListener(e,stop));
    $(id).addEventListener('click',e=>{if(e.detail===0)step(dir);}); // keyboard
  }
  async function place(){
    if(sending||bet) return;
    if(!open()){toast('Betting is closed for this race.',true);return;}
    if(amount>player.balance){toast('Not enough balance.',true);return;}
    sending=true;draw();const round=race.state.round;
    try{
      const r=await API.placeBet({roundId:round,car:selected,amount,requestId:`${player.id}-${round}-${Date.now()}`});
      if(race.state.round===round){bet=r.bet;setBalance(r.balance);toast(`Bet placed: ${carName(bet.car)}, ${fmt(bet.amount)} Birr`);haptic('success');hooks.audio.coin();}
    }catch(e){toast(e.code?e.message:'Could not place the bet. Check your connection.',true);haptic('error');}
    sending=false;draw();
  }
  $('place').addEventListener('click',place);

  // ---------- mini map (the circuit turned sideways) ----------
  const map=$('map'),mg=map.getContext('2d'),base=document.createElement('canvas');
  map.width=base.width=500;map.height=base.height=260;
  const xs=Track.samples.map(p=>-p.z),ys=Track.samples.map(p=>p.x);
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),k=Math.min(450/(x1-x0),210/(y1-y0));
  const proj=(x,z)=>[250+(-z-(x0+x1)/2)*k,130+(x-(y0+y1)/2)*k];
  (()=>{const g=base.getContext('2d');g.lineJoin=g.lineCap='round';
    for(const [w,c] of [[30,'rgba(150,120,255,.35)'],[20,'#eef0ff'],[9,'#35326b']]){g.strokeStyle=c;g.lineWidth=w;g.beginPath();Track.samples.forEach((p,i)=>g[i?'lineTo':'moveTo'](...proj(p.x,p.z)));g.stroke();}
    const [sx,sy]=proj(0,-9.75);for(let i=0;i<6;i++){g.fillStyle=i%2?'#111':'#fff';g.fillRect(sx-5,sy-18+i*6,10,6);}})();
  function drawMap(){
    mg.clearRect(0,0,500,260);mg.drawImage(base,0,0);
    const st=race.state;
    race.standings().slice().reverse().forEach(n=>{
      const i=n-1,g=race.grid[i],p=Track.at(g.s+st.dist[i]),lat=(i-1.5)*4.5,[x,y]=proj(p.x+p.r[0]*lat,p.z+p.r[1]*lat);
      mg.beginPath();mg.arc(x,y,bet&&bet.car===n?17:14,0,7);mg.fillStyle=css(n);mg.fill();
      mg.lineWidth=bet&&bet.car===n?6:3.5;mg.strokeStyle=bet&&bet.car===n?'#ffd62e':'#fff';mg.stroke();
      mg.fillStyle='#fff';mg.font='900 18px Arial';mg.textAlign='center';mg.textBaseline='middle';mg.fillText(n,x,y+1);
    });
  }

  // ---------- panels ----------
  const table=(head,rows,empty)=>rows.length?`<div class="scroll"><table><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`:`<p class="empty">${empty}</p>`;
  const panels={
    async bets(){const b=await API.getMyBets();return ['My Bets',table(['Race','Car','Bet','Odds','Result'],b.map(x=>['#'+x.roundId,dot(x.car)+carName(x.car),fmt(x.amount),x.odds.toFixed(2)+'x',
      x.status==='won'?`<span class="good">Won ${fmt(x.payout)}</span>`:x.status==='lost'?'<span class="bad">Lost</span>':'Waiting']),'No bets yet. Pick a car and press PLACE BET.')];},
    async history(){const h=await API.getHistory();return ['Race History',table(['Race','1st','2nd','3rd','4th'],h.map(x=>['#'+x.roundId,...x.order.map(n=>dot(n)+carName(n).replace(' Car',''))]),'No finished races yet.')];},
    async wallet(){API.openWallet();return ['Wallet','<p class="note">Opening your wallet…</p>'];},
    async notes(){const n=await API.getNotifications();$('unread').hidden=true;return ['Notifications',n.map(x=>`<article><b>${esc(x.title)}</b><p>${esc(x.text)}</p></article>`).join('')];},
    async settings(){return ['Settings',`<div class="row"><span>Graphics</span>${['auto','high','low'].map(q=>`<button class="btn ${hooks.quality()===q?'sel':''}" data-quality="${q}">${q}</button>`).join('')}</div>
      <div class="row"><span>Sound</span><button class="btn ${hooks.audio.muted?'':'sel'}" data-act="sound">${hooks.audio.muted?'Off':'On'}</button></div><div class="row"><span>Speed</span><b>${fps?Math.round(fps)+' FPS':'measuring…'}</b></div>
      ${cfg.demo?'<div class="row"><span>Demo</span><button class="btn" data-act="skip">Skip countdown</button></div>':''}`];},
    async exit(){return ['Leave the game?',`<p class="note">A bet you have placed stays on the race.</p><div class="row"><button class="btn" data-act="leave">Exit</button><button class="btn sel" data-act="close">Keep playing</button></div>`];}
  };
  async function show(name){
    openPanel=name;
    try{const [title,html]=await panels[name]();if(openPanel!==name)return;
      $('mtitle').textContent=title;$('mbody').innerHTML=html;$('modal').hidden=false;
    }catch(e){toast(e.message,true);openPanel=null;}
    menu(name);
  }
  function close(){openPanel=null;$('modal').hidden=true;menu('home');}
  function menu(name){const known=['bets','history','wallet'].includes(name)?name:'home';
    document.querySelectorAll('#menu button').forEach(b=>b.classList.toggle('on',b.dataset.panel===known));}
  document.querySelectorAll('[data-panel]').forEach(b=>b.addEventListener('click',()=>b.dataset.panel==='home'?close():show(b.dataset.panel)));
  function soundIcon(){const m=hooks.audio.muted,b=$('mute');b.querySelector('i').innerHTML=Icons[m?'soundOff':'soundOn'];b.setAttribute('aria-pressed',m);b.setAttribute('aria-label',m?'Turn sound on':'Mute sound');}
  function toggleSound(){hooks.audio.toggle();soundIcon();if(!hooks.audio.muted)setTimeout(()=>hooks.audio.click(),60);}
  $('mute').addEventListener('click',toggleSound);soundIcon();
  // a short click for buttons (PLACE BET has its own coin sound)
  ui.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&!b.disabled&&b.id!=='place'&&b.id!=='mute')hooks.audio.click();});
  $('mclose').addEventListener('click',close);
  $('modal').addEventListener('click',async e=>{
    if(e.target===$('modal')) return close();
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.quality){hooks.setQuality(b.dataset.quality);show('settings');}
    if(b.dataset.act==='close') close();
    if(b.dataset.act==='sound'){toggleSound();show('settings');}
    if(b.dataset.act==='leave') API.exit('lobby');
  });
  addEventListener('keydown',e=>{if(e.key==='Escape')close();});

  // ---------- round events ----------
  async function settle(round){
    try{
      const s=await API.getSettlement(round);
      if(race.state.round!==round||race.state.phase!=='podium') {setBalance(s.balance);return;}
      setBalance(s.balance);
      if(!s.bet) return;
      const won=s.bet.status==='won', place=race.state.result.order.indexOf(s.bet.car)+1;
      $('result').className=won?'won':'lost';
      $('rtitle').textContent=won?'YOU WIN!':'NOT THIS TIME';
      $('ramount').textContent=won?`+${fmt(s.bet.payout)} Birr`:`−${fmt(s.bet.amount)} Birr`;
      $('rtext').textContent=`${carName(s.bet.car)} finished ${['1st','2nd','3rd','4th'][place-1]}`;
      $('result').hidden=false;haptic(won?'success':'warning');hooks.audio[won?'win':'lose']();
    }catch(e){setTimeout(()=>settle(round),1500);}
  }
  $('rclose').addEventListener('click',()=>$('result').hidden=true);
  function onPhase(p,st){
    document.body.dataset.phase=p;shownOrder='';$('message').textContent='';
    if(p==='betting'){bet=null;sending=false;$('result').hidden=true;refresh().then(()=>{amount=clampAmount(amount);draw();});}
    if(p==='lights'){$('message').textContent='BETS CLOSED';if(openPanel==='exit'||openPanel==='settings')close();}
    if(p==='race'){close();$('message').textContent='GO!';}
    if(p==='podium'){const s=CAR_SPECS[st.result.winner-1];$('winner').innerHTML=`<small>WINNER</small>${s.name.toUpperCase()} #${s.number}`;settle(st.round);}
    ticket();draw();
  }
  function ticket(){
    $('ticket').hidden=!bet;
    if(bet) $('ticket').innerHTML=`${dot(bet.car)}<span>Your bet <b>${fmt(bet.amount)} Birr</b> on ${carName(bet.car)}</span>`;
  }
  function onWinner(n){$('message').textContent=`FINISH! ${carName(n).toUpperCase()}`;}

  let lastTick='', mapFrame=0, adoptTick=0;
  function update(){
    const st=race.state;
    // a bet placed earlier in this race (the game was closed and opened again) comes back as the ticket
    if(!bet&&!sending&&adoptTick++%30===0){const mb=API.myBetFor(st.round);if(mb&&mb.status==='pending'){bet=mb;selected=mb.car;ticket();draw();}}
    if(st.phase==='betting'){
      $('timer').textContent=String(Math.ceil(st.left)).padStart(2,'0');
      $('countdown').classList.toggle('hurry',st.left<=5);
      const key=`${Math.ceil(st.left)}|${open()}`;if(key!==lastTick){lastTick=key;draw();}
    }
    if(st.phase==='race'){
      if(st.simT>1.1&&!st.finished.length&&$('message').textContent) $('message').textContent='';
      const order=race.standings(),key=order.join('');
      if(key!==shownOrder){shownOrder=key;$('standings').innerHTML=order.map((n,i)=>`<li class="${bet&&bet.car===n?'mine':''}"><b>${i+1}</b>${dot(n)}${carName(n)}</li>`).join('');}
    }
    if((st.phase==='betting'||st.phase==='race')&&mapFrame++%3===0) drawMap();
  }
  function setThumbs(urls){cards.forEach((c,i)=>c.querySelector('img').src=urls[i]);}
  document.body.dataset.phase='betting';
  refresh().then(draw);draw();menu('home');
  return {update,onPhase,onWinner,setThumbs,show,setFps:v=>fps=v};
}
