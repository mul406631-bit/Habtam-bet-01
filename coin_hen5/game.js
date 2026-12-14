'use strict';
/* Coin Hen 5 - animated stage, REAL betting. This file decides NOTHING: every spin (base spin + each free spin), the stops, the wins,
   the payout and the balance come from the server round via window.parent.__chHost (kdm_coin_hen5.js -> /games/slot_30/round/*).
   No local balance, no local paytable, no random result, no fake jackpot / fake winners. */
const $=s=>document.querySelector(s),sleep=ms=>new Promise(r=>setTimeout(r,ms)),rnd=Math.random,md=(a,n)=>((a%n)+n)%n;
const fmt=n=>Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' Br';
const H=window.parent&&window.parent.__chHost;
if(!H){document.body.innerHTML='<p style="color:#fff;padding:20px">Open Coin Hen 5 from the app lobby.</p>';throw new Error('no host')}
const BOOT=H.boot,T=BOOT.table||null;
const hap=t=>{try{if(typeof window.parent.haptic==='function')window.parent.haptic(t);else window.parent.Telegram.WebApp.HapticFeedback.impactOccurred(t)}catch(e){}};

const SYMS=['chick','corn','barn','red7','coin','wild','nest'];      /* art keys the host maps the server symbols to */
const FILL=['chick','chick','corn','corn','barn','barn','red7','coin','wild','nest'];
const fillSym=()=>FILL[rnd()*FILL.length|0];
const BETS=BOOT.bets.slice();
let bal=0,shown=0,bet=BOOT.defaultBet,busy=false,auto=0,soundOn=true,R=null,hl={},henJ=0,minStop=0,allStopped=null;
const COLS=[[367,544],[556,736],[746,931],[941,1121],[1131,1317]],RY=435,RH=350,CH=RH/3,L=24;

/* ---- sound + ui ---- */
let ac;function snd(f,d=.1,t='sine',v=.07,f2){if(!soundOn)return;try{ac=ac||new(window.AudioContext||webkitAudioContext)();const o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime;o.type=t;o.frequency.setValueAtTime(f,n);if(f2)o.frequency.exponentialRampToValueAtTime(f2,n+d);g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.001,n+d);o.connect(g);g.connect(ac.destination);o.start();o.stop(n+d)}catch(e){}}
const jingle=()=>[523,659,784,1047,1319].forEach((f,i)=>setTimeout(()=>snd(f,.28,'triangle',.1),i*100));
let tt0;function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('show');clearTimeout(tt0);tt0=setTimeout(()=>e.classList.remove('show'),2200)}
const M=$('#modal');function modal(h){M.innerHTML=`<div class="box">${h}<button class="x">OK</button></div>`;M.classList.add('show')}
M.onclick=e=>{if(e.target==M||e.target.classList.contains('x'))M.classList.remove('show')};
function twn(el,a,b,ms=700){const t0=performance.now();(function s(t){const k=Math.min(1,(t-t0)/ms);el.textContent=fmt(a+(b-a)*k);k<1&&requestAnimationFrame(s)})(t0)}
const setBal=()=>{twn($('#bal'),shown,bal);shown=bal};
const nearest=v=>{let b=0;BETS.forEach((x,i)=>{if(Math.abs(x-v)<Math.abs(BETS[b]-v))b=i});return b};
const setBet=v=>{if(busy)return;bet=v;$('#bv').textContent=fmt(bet);document.querySelectorAll('.chip').forEach(c=>c.classList.toggle('on',+c.dataset.v==bet));snd(400+Math.min(bet,200)*3,.06,'square',.04);hap('light')};
function fitStage(){const vw=innerWidth,vh=innerHeight,por=vh>vw*1.15,k=por?Math.min(vh/1672,vw/941):Math.min(vw/1672,vh/941);
 $('#stage').style.transform=`rotate(${por?90:0}deg) scale(${k})`;Q=Math.min(2,k*(devicePixelRatio||1));cv.width=1672*Q;cv.height=941*Q;ctx.setTransform(Q,0,0,Q,0,0)}
const paintBtns=()=>{$('#spin').classList.toggle('busy',busy);$('#auto').classList.toggle('on',auto>0);$('#autot').textContent=auto>0?'Stop '+auto:'Auto Play'};

/* ---- real recent winners (server) ---- */
const AV=['🧑🏽','👩🏽','👨🏾','👩🏾','🧑🏾','👨🏽'];
async function drawWL(){let w=[];try{w=await H.recent()}catch(e){}
 $('#wl').innerHTML=w.length?w.slice(0,5).map((x,i)=>`<li><span class="av">${AV[i%AV.length]}</span><b>${String(x.name||'Player').replace(/[<>&]/g,'').slice(0,12)}</b><em>${fmt(x.amount)}</em></li>`).join(''):'<li class="empty">No big wins yet</li>'}
/* ---- paytable tiles (from the server table, not invented) ---- */
const pay=(s,n)=>T&&T.pay&&T.pay[s]?Number(T.pay[s][n])/10:0;     /* table is x LINE bet; 10 lines -> x total bet */
const xf=m=>m>=100?String(Math.round(m)):m>=10?m.toFixed(1).replace(/\.0$/,''):String(+m.toFixed(2));
function paintTiles(){if(!T)return;$('#j1 b').textContent='×'+xf(pay('e',5));$('#j2 b').textContent='×'+xf(pay('d',5));$('#j3 b').textContent='×'+xf(Number(T.scatter['5']));$('#j4 b').textContent=T.free_spins+' · ×'+T.fs_mult}
function paytable(){if(!T){modal('<h2>Paytable</h2><p>Not available.</p>');return}
 const row=(k,s)=>`<tr><td><img src="assets/${k}.png"></td><td class="r">×${xf(pay(s,3))} · ×${xf(pay(s,4))} · ×${xf(pay(s,5))}</td></tr>`;
 modal('<h2>☰ Paytable</h2><p>5 reels · 10 lines. 3, 4 or 5 matching symbols from the left win; the WILD hen substitutes. Wins shown as × your total bet (3 · 4 · 5 symbols).</p><table>'+
  row('coin','e')+row('red7','d')+row('barn','c')+row('corn','b')+row('chick','a')+
  `<tr><td><img src="assets/nest.png"> SCATTER</td><td class="r">×${xf(Number(T.scatter['3']))} · ×${xf(Number(T.scatter['4']))} · ×${xf(Number(T.scatter['5']))}</td></tr></table>`+
  `<p>3+ egg nests anywhere = ${T.free_spins} FREE SPINS, all wins ×${T.fs_mult}.</p>`)}

/* ---- canvas / reels ---- */
const cv=$('#c'),ctx=cv.getContext('2d');let Q=1;
const ASSETS={plate:'assets/plate.jpg',hen:'assets/hen.png',title:'assets/title.png',coin:'assets/coin.png',chick:'assets/chick.png',red7:'assets/red7.png',barn:'assets/barn.png',corn:'assets/corn.png',nest:'assets/nest.png',wild:'assets/wild.png'};
$('#bgblur').style.backgroundImage=`url(${ASSETS.plate})`;
const IM={},reels=COLS.map(()=>{const S=[...Array(L)].map(fillSym);return{S,pos:0,v:0,st:'idle'}});
const TC=document.createElement('canvas');TC.width=680;TC.height=330;const tc=TC.getContext('2d');
const P=[],STR=[...Array(44)].map(()=>{const a=rnd();return{x:a<.5?520+rnd()*660:rnd()*1672,y:a<.5?100+rnd()*300:790+rnd()*150,p:rnd()*6,s:5+rnd()*9}});
function drawSym(s,cx,cy,sc,al){const im=IM[s];if(!im)return;const big=s=='wild',k=Math.min(165/im.width,(big?150:112)/im.height)*sc,w=im.width*k,h=im.height*k;ctx.globalAlpha=al;ctx.drawImage(im,cx-w/2,cy-h/2,w,h);ctx.globalAlpha=1;
 if(s=='nest'&&al>=.8){ctx.save();ctx.font='800 21px Trebuchet MS,Arial';ctx.textAlign='center';const tw=ctx.measureText('BONUS').width+22;ctx.fillStyle='#ff8a00';ctx.strokeStyle='#fff3b0';ctx.lineWidth=2.5;ctx.beginPath();ctx.roundRect(cx-tw/2,cy+h/2-4,tw,26,13);ctx.fill();ctx.stroke();ctx.fillStyle='#fff';ctx.fillText('BONUS',cx,cy+h/2+15);ctx.restore()}}
function drawReels(t){reels.forEach((rl,i)=>{const[x0,x1]=COLS[i],cx=(x0+x1)/2,fl=Math.floor(rl.pos),fr=rl.pos-fl;ctx.save();ctx.beginPath();ctx.rect(x0,RY,x1-x0,RH);ctx.clip();
 for(let r=-1;r<=3;r++){const s=rl.S[md(fl-r,L)],cy=RY+(r+fr)*CH+CH/2,win=hl[i+','+r];
  if(win){const p=.5+.5*Math.sin(t*9);ctx.fillStyle=`rgba(255,210,60,${.18+.22*p})`;ctx.beginPath();ctx.roundRect(x0+4,cy-CH/2+3,x1-x0-8,CH-6,16);ctx.fill();ctx.strokeStyle=`rgba(255,240,140,${.6+.4*p})`;ctx.lineWidth=5;ctx.stroke()}
  if(rl.v>10){const o=rl.v*1.4;drawSym(s,cx,cy-o,1,.35);drawSym(s,cx,cy+o,1,.35);drawSym(s,cx,cy,1,.8)}else drawSym(s,cx,cy,win?1.08+.06*Math.sin(t*9):1,1)}
 ctx.restore()})}
const ease=k=>{const c1=1.5,c3=c1+1;return 1+c3*Math.pow(k-1,3)+c1*Math.pow(k-1,2)};
function updReels(now,dt){reels.forEach((rl,i)=>{
 if(rl.st=='wait'&&now>=rl.t0){rl.st='spin';rl.v=0}
 if(rl.st=='spin'){rl.v=Math.min(26,rl.v+dt*90);rl.pos+=rl.v*dt;if(R&&now>=rl.stopAt){const T0=Math.ceil(rl.pos)+14;for(let r=0;r<3;r++)rl.S[md(T0-r,L)]=R.grid[i][r];rl.p0=rl.pos;rl.T=T0;rl.ts=now;rl.st='stop'}}
 else if(rl.st=='stop'){const k=Math.min(1,(now-rl.ts)/1000);rl.pos=rl.p0+(rl.T-rl.p0)*ease(k);rl.v=(1-k)*18;if(k>=1){rl.pos=rl.T;rl.v=0;rl.st='idle';snd(140,.12,'sine',.12,60);hap('light');if(reels.every(x=>x.st=='idle')&&allStopped){const f=allStopped;allStopped=null;f()}}}})}

/* ---- reels driven by the server result ---- */
function startReels(){const now=performance.now();R=null;minStop=now+1100;reels.forEach((rl,i)=>{rl.st='wait';rl.t0=now+i*110;rl.stopAt=Infinity});snd(300,.35,'sawtooth',.05,900);hap('medium');henJ=.5}
function stopReels(grid){R={grid};const t=Math.max(performance.now()+250,minStop);reels.forEach((rl,i)=>rl.stopAt=t+i*380);return new Promise(r=>{allStopped=r})}
function resetReels(){R=null;allStopped=null;reels.forEach(rl=>{rl.st='idle';rl.v=0;rl.pos=Math.round(rl.pos)})}
const cellsOf=ws=>{const h={};(ws||[]).forEach(w=>(w.cells||[]).forEach(([c,r])=>h[c+','+r]=1));return h};
const sumOf=ws=>(ws||[]).reduce((a,w)=>a+Number(w.amount||0),0);

/* ---- one real round ---- */
function showWin(v){$('#wv').textContent=fmt(v);const p=$('#winpop');p.classList.remove('show');void p.offsetWidth;p.classList.add('show')}
function celebrate(total){showWin(total);burst(840,610,'sp',40);burst(840,610,'coin',30);rain(total>=bet*10?50:20);jingle();hap('heavy');henJ=1.6}
async function spin(){if(busy)return;
 if(bal<bet-1e-9){toast('Not enough balance');auto=0;paintBtns();return}
 busy=true;const before=bal;bal-=bet;setBal();hl={};$('#winpop').classList.remove('show');paintBtns();startReels();
 let res=null,ok=true;
 try{
  res=await H.spin(bet);
  if(!res||!res.grid||res.grid.length!==5)throw new Error('bad server grid');
  await stopReels(res.grid);
  hl=cellsOf(res.wins);let run=sumOf(res.wins);
  if(run>0){celebrate(run);await sleep(1700)}else await sleep(450);
  if(res.freeSpins&&res.freeSpins.length){const n=res.freeSpins.length,F=$('#fs');F.classList.add('on');hl=cellsOf(res.wins);toast('⭐ '+n+' FREE SPINS · wins ×'+(T?T.fs_mult:2));jingle();hap('success');await sleep(1700);
   for(let i=0;i<n;i++){const f=res.freeSpins[i];hl={};$('#fsn').textContent=n-i;startReels();await stopReels(f.grid);$('#fsn').textContent=n-i-1;hl=cellsOf(f.wins);run+=Number(f.win||0);
    if(Number(f.win)>0){celebrate(run);await sleep(1200)}else await sleep(380)}
   F.classList.remove('on')}
  hl={};const pay=Number(res.win||0);
  if(pay>0){showWin(pay);if(pay>=bet*10){burst(840,610,'coin',30);rain(40);jingle();hap('success')}}
  if(pay>bet)toast('🎉 +'+fmt(pay-bet));else if(pay>0)toast('↩️ '+fmt(pay)+' returned');else hap('error');
  bal=Number(res.balance);if(!isFinite(bal))bal=before-bet+pay;setBal();drawWL();
 }catch(e){ok=false;auto=0;resetReels();hl={};$('#fs').classList.remove('on');
  const m=String((e&&e.message)||e);toast(/insufficient/i.test(m)?'Not enough balance':m.slice(0,80));hap('error');
  try{const b=await H.balance();bal=Number(b.balance)||0}catch(_){bal=before}setBal()}
 busy=false;if(auto>0)auto--;paintBtns();
 if(ok&&auto>0)setTimeout(()=>{if(auto>0&&!busy)spin()},900)}

/* ---- fx ---- */
function burst(x,y,t,n){for(let i=0;i<n;i++){const a=rnd()*6.283,s=2+rnd()*(t=='sp'?7:10);P.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-(t=='sp'?0:7),t,l:1,r:t=='coin'?9+rnd()*7:2+rnd()*4,ph:rnd()*6,c:`hsl(${[48,35,55,320][i%4]},100%,62%)`})}}
const rain=n=>{for(let i=0;i<n;i++)P.push({x:rnd()*1672,y:-20-rnd()*400,vx:(rnd()-.5)*2,vy:3+rnd()*4,t:'coin',l:1,r:9+rnd()*7,ph:rnd()*6})};
function drawFX(dt){for(let i=P.length-1;i>=0;i--){const p=P[i];p.x+=p.vx*dt*60;p.y+=p.vy*dt*60;p.vy+=(p.t=='sp'?.05:.3)*dt*60;p.ph+=.2*dt*60;p.l-=(p.t=='sp'?.025:.004)*dt*60;
  if(p.l<=0||p.y>960){P.splice(i,1);continue}ctx.globalAlpha=Math.min(1,p.l*2);
  if(p.t=='coin'){ctx.fillStyle='#ffc61f';ctx.strokeStyle='#b36a00';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*Math.abs(Math.cos(p.ph))+.5,p.r,0,0,7);ctx.fill();ctx.stroke()}
  else{ctx.globalCompositeOperation='lighter';ctx.fillStyle=p.c;ctx.beginPath();ctx.arc(p.x,p.y,p.r*p.l,0,7);ctx.fill();ctx.globalCompositeOperation='source-over'}}ctx.globalAlpha=1}
let last=performance.now(),T0=last;
function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;const t=(now-T0)/1000;ctx.clearRect(0,0,1672,941);
 ctx.drawImage(IM.plate,0,0,1672,941);
 if(henJ>0)henJ=Math.max(0,henJ-dt);const spinning=reels.some(r=>r.st!='idle'),jump=henJ>0?-Math.abs(Math.sin((1.6-henJ)*7))*46*Math.min(1,henJ*1.5):0;
 ctx.save();ctx.translate(355,412+jump);ctx.rotate(Math.sin(t*(spinning?4:1.6))*.012+(henJ>0?Math.sin(t*14)*.03:0));ctx.scale(1+Math.sin(t*2.2)*.008,1+Math.sin(t*2.2)*.01+(henJ>0?.03:0));ctx.drawImage(IM.hen,-205,-412,410,415);ctx.restore();
 tc.globalCompositeOperation='source-over';tc.clearRect(0,0,680,330);tc.drawImage(IM.title,0,0);tc.globalCompositeOperation='source-atop';const bx=((t*260)%1500)-350,gr=tc.createLinearGradient(bx,0,bx+120,80);gr.addColorStop(0,'#fff0');gr.addColorStop(.5,'#fffb');gr.addColorStop(1,'#fff0');tc.fillStyle=gr;tc.fillRect(0,0,680,330);
 ctx.save();ctx.translate(850,250+Math.sin(t*1.4)*5);const ts=1+Math.sin(t*2)*.012;ctx.scale(ts,ts);ctx.drawImage(TC,-340,-165);ctx.restore();
 updReels(now,dt);drawReels(t);
 ctx.globalCompositeOperation='lighter';ctx.strokeStyle='#fff';STR.forEach(s=>{const a=Math.max(0,Math.sin(t*2.2+s.p));if(a<.05)return;ctx.globalAlpha=a*.9;ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(s.x-s.s,s.y);ctx.lineTo(s.x+s.s,s.y);ctx.moveTo(s.x,s.y-s.s);ctx.lineTo(s.x,s.y+s.s);ctx.stroke()});ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 drawFX(dt);requestAnimationFrame(loop)}

/* ---- wiring ---- */
$('#spin').onclick=spin;
const chips=[...document.querySelectorAll('.chip')];
chips.forEach((c,i)=>{const v=BOOT.chips[i];if(v==null){c.style.display='none';return}c.dataset.v=v;c.textContent=v;c.onclick=()=>setBet(v)});
$('#max').onclick=()=>{if(busy)return;let m=BETS[0];BETS.forEach(x=>{if(x<=bal+1e-9)m=x});setBet(m)};
$('#minus').onclick=()=>setBet(BETS[Math.max(0,nearest(bet)-1)]);
$('#plus').onclick=()=>setBet(BETS[Math.min(BETS.length-1,nearest(bet)+1)]);
$('#auto').onclick=()=>{snd(600,.06,'square',.04);if(auto>0){auto=0;paintBtns();toast('Auto Play stopped')}else if(!busy){auto=10;paintBtns();spin()}};
$('#snd').onclick=()=>{soundOn=!soundOn;$('#sic').textContent=soundOn?'🔊':'🔇';toast(soundOn?'Sound ON':'Sound OFF')};
$('#rank').onclick=()=>{if(busy){toast('Wait for the spin to finish');return}H.exit('leaderboard')};
$('#bon').onclick=()=>modal(`<h2>🎁 Bonuses</h2><p>🥚 3, 4 or 5 egg nests anywhere on the reels start ${T?T.free_spins:8} FREE SPINS with all wins ×${T?T.fs_mult:2}.</p><p>🏆 Ranking and your daily rewards are in the app menu.</p>`);
$('#menu').onclick=paytable;[...document.querySelectorAll('.jp')].forEach(j=>j.onclick=paytable);
$('#topup').onclick=()=>{if(busy){toast('Wait for the spin to finish');return}H.openWallet()};
$('#back').onclick=()=>{if(busy){toast('Wait for the spin to finish');return}auto=0;H.exit()};
addEventListener('resize',fitStage);paintTiles();$('#bv').textContent=fmt(bet);paintBtns();drawWL();setInterval(drawWL,15000);
document.querySelectorAll('.chip').forEach(c=>c.classList.toggle('on',+c.dataset.v==bet));
Promise.all(Object.entries(ASSETS).map(([k,u])=>new Promise(r=>{const i=new Image();i.onload=()=>{IM[k]=i;r()};i.onerror=r;i.src=u}))).then(async()=>{
 try{const b=await H.balance();bal=shown=Number(b.balance)||0}catch(e){}$('#bal').textContent=fmt(bal);
 reels.forEach(rl=>{for(let r=0;r<3;r++)rl.S[md(-r,L)]=fillSym()});fitStage();requestAnimationFrame(loop)});
