/* Tolo Birr - Royal Coin 5 (slot_16): animated stage, REAL betting.
   This file decides NOTHING: every spin (base spin + each free spin), the reel stops, the winning lines, the payout and the balance come from the
   server round through window.parent.__rcHost (kdm_royalcoin5.js -> /games/slot_16/round/start + /action).
   No local balance, no local paytable, no random result, no fake jackpot, no fake winners. Randomness below is blur filler on the spinning reels only. */
(()=>{
'use strict';
const $=s=>document.querySelector(s);
const H=(()=>{try{return window.parent&&window.parent!==window&&window.parent.__rcHost}catch(e){return null}})();
if(!H){document.body.innerHTML='<p style="color:#fff;padding:24px;font:700 18px Arial">Open Royal Coin 5 from the Tolo Birr lobby.</p>';throw new Error('Royal Coin 5: no host')}
const BOOT=H.boot,T=BOOT.table||null,LINES=BOOT.lines,BETS=BOOT.bets.slice();
const TG=(()=>{try{return window.parent.Telegram.WebApp}catch(e){return null}})();
const store={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const vib=p=>{try{TG&&TG.HapticFeedback&&TG.HapticFeedback.impactOccurred(Array.isArray(p)?'medium':'light')}catch(e){}try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};
const fmt=n=>Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const cm=n=>n>=1e6?Math.round(n).toLocaleString('en-US'):fmt(n);
const rnd=(a,b)=>a+Math.random()*(b-a),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const S={bal:0,loaded:false,bet:BOOT.defaultBet,snd:store.get('lb_rc5_snd')!=='0',turbo:store.get('lb_rc5_turbo')==='1',rc:store.get('lb_rc5_rc')!=='0',
 phase:'idle',busy:false,ready:false,autoLeft:0,lw:0,wag:0,net:0,t0:Date.now(),lastRC:Date.now(),winCells:null,scCells:null,winLines:[],winT:0,antic:false,slam:false,hist:[],spinT0:0,onAllStopped:null};
/* ---------- audio ---------- */
let AC;const A=()=>{if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}}AC&&AC.state==='suspended'&&AC.resume();return AC};
function tone(f,d,type='sine',v=.12,f2){const a=S.snd&&A();if(!a)return;const o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(f,a.currentTime);f2&&o.frequency.exponentialRampToValueAtTime(f2,a.currentTime+d);g.gain.setValueAtTime(v,a.currentTime);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+d);o.connect(g).connect(a.destination);o.start();o.stop(a.currentTime+d)}
function whoosh(d=.5){const a=S.snd&&A();if(!a)return;const n=a.sampleRate*d,b=a.createBuffer(1,n,a.sampleRate),x=b.getChannelData(0);for(let i=0;i<n;i++)x[i]=(Math.random()*2-1)*(1-i/n);const s=a.createBufferSource();s.buffer=b;const f=a.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(400,a.currentTime);f.frequency.exponentialRampToValueAtTime(2400,a.currentTime+d*.8);const g=a.createGain();g.gain.value=.13;s.connect(f).connect(g).connect(a.destination);s.start()}
const arp=(fs,gap=90,v=.13)=>fs.forEach((f,i)=>setTimeout(()=>tone(f,.3,'triangle',v),i*gap));
let tickT;const startTick=()=>{stopTick();tickT=setInterval(()=>tone(180+Math.random()*60,.04,'square',.025),85)},stopTick=()=>clearInterval(tickT);
/* ---------- symbols ---------- */
/* server symbols -> art: a cherry, b bell, c bar, d diamond, e seven (top), W crown (wild, reels 2-4), S coins (scatter, 3+ = free spins) */
const NAMES=['seven','bar','bell','coins','cherry','diamond','crown'],WILD=6,SCAT=3;
const SRC={seven:'assets/s_seven.png',bar:'assets/s_bar.png',bell:'assets/s_bell.png',coins:'assets/s_coins.png',cherry:'assets/s_cherry.png',diamond:'assets/s_diamond.png',crown:'assets/s_crown.png'};
const IM=NAMES.map(n=>{const i=new Image();i.src=SRC[n];return i});
const FILLW=[8,10,12,9,16,10,6];                                   /* blur filler weights (visual only) */
const wsym=()=>{let r=Math.random()*FILLW.reduce((a,b)=>a+b,0);for(let i=0;i<FILLW.length;i++){r-=FILLW[i];if(r<=0)return i}return 0};
const LC=['#ffe14a','#ff6a6a','#6ad5ff','#7dffa0','#ff9aff','#ffa84a','#a8a0ff','#ffffff','#ff8a5a','#5affd5'];
const pay=(s,n)=>T&&T.pay&&T.pay[s]?Number(T.pay[s][n])/10:0;       /* server table is x LINE bet; 10 lines -> x total bet */
const sumOf=ws=>(ws||[]).reduce((a,w)=>a+Number(w.amount||0),0);
function toRows(g){                                                  /* host grid: 5 reels x [top,mid,bottom] art names -> rows x reels symbol ids */
 if(!Array.isArray(g)||g.length!==5)throw new Error('bad server grid');
 const R=[[],[],[]];for(let c=0;c<5;c++){if(!Array.isArray(g[c])||g[c].length!==3)throw new Error('bad server grid');for(let r=0;r<3;r++){const i=NAMES.indexOf(g[c][r]);if(i<0)throw new Error('bad server symbol');R[r][c]=i}}return R}
/* ---------- reels (canvas) ---------- */
const cv=$('#rc'),c=cv.getContext('2d'),N=24;let cw=70,ch=70,D=1,G=[[4,2,5,0,2],[0,3,6,1,4],[2,5,0,4,5]];   /* G = grid the reels are heading to / showing (starts as a neutral picture) */
const reels=Array.from({length:5},()=>({pos:3+Math.floor(rnd(0,18)),strip:Array.from({length:N},()=>wsym()),state:'idle',speed:0,stopAt:0}));
const bg=$('#bg'),bc=bg.getContext('2d'),fx=$('#fxc'),fc=fx.getContext('2d');let W=390,Hh=844,dust=[];
function rs(){const a=$('#app');D=Math.min(devicePixelRatio||1,2);W=a.clientWidth;Hh=a.clientHeight;const w=$('#rframe').clientWidth-18;cw=w/5;ch=Math.min(cw*1.12,Math.max(cw*.8,(Hh-545)/3));cv.style.height=ch*3+'px';cv.width=Math.round(w*D);cv.height=Math.round(ch*3*D);[bg,fx].forEach(x=>{x.width=W*D;x.height=Hh*D});
 dust=Array.from({length:50},()=>({x:rnd(0,W),y:rnd(0,Hh),r:rnd(.8,2.6),v:rnd(6,22),p:rnd(0,6)}))}
const eob=u=>{const c1=1.3,c3=c1+1;return 1+c3*Math.pow(u-1,3)+c1*Math.pow(u-1,2)};
function beginStop(r,ci,now){r.p0=r.pos;r.T=Math.ceil(r.pos+6);r.D=r.T-r.p0;r.dur=(S.slam?.26:S.turbo?.38:.55)+(ci===4&&S.antic?.25:0);r.t0=now;r.state='stopping';
 for(let k=0;k<3;k++)r.strip[((r.T-k)%N+N)%N]=G[k][ci]}                      /* plants the SERVER grid on the strip */
function updateReel(r,ci,now,dt){
 if(r.state==='spin'){r.speed+=(24-r.speed)*Math.min(1,dt*10);r.pos+=r.speed*dt;if(S.ready&&(now>=r.stopAt||S.slam))beginStop(r,ci,now)}
 else if(r.state==='stopping'){const u=Math.min(1,(now-r.t0)/r.dur);r.pos=r.p0+r.D*eob(u);if(u>=1){r.pos=r.T;r.state='idle';r.speed=0;onStop(ci)}}}
function drawSym(id,x,y,spd,sc=1){const im=IM[id];if(!im.complete||!im.naturalWidth)return;const s=Math.min(cw*.96/im.naturalWidth,ch*.94/im.naturalHeight)*sc,w=im.naturalWidth*s,h=im.naturalHeight*s;
 if(spd>8){for(let k=1;k<=3;k++){c.globalAlpha=.16;c.drawImage(im,x-w/2,y-h/2-k*spd*.011*ch,w,h)}c.globalAlpha=.6}
 c.drawImage(im,x-w/2,y-h/2,w,h);c.globalAlpha=1}
function drawReels(now,dt){
 c.setTransform(D,0,0,D,0,0);c.clearRect(0,0,cw*5,ch*3);
 const inWin=S.phase==='win',showAll=inWin&&S.winT<1.2,cur=inWin&&S.winLines.length?S.winLines[Math.floor((S.winT-1.2)/1)%S.winLines.length]:null;
 reels.forEach((r,ci)=>{updateReel(r,ci,now,dt);const x0=ci*cw;c.save();c.beginPath();c.rect(x0+1,0,cw-2,ch*3);c.clip();
  const g=c.createLinearGradient(0,0,0,ch*3);g.addColorStop(0,'#cfae74');g.addColorStop(.5,'#f7e6b8');g.addColorStop(1,'#cfae74');c.fillStyle=g;c.fillRect(x0,0,cw,ch*3);
  const spd=r.state==='spin'?r.speed:r.state==='stopping'?Math.max(0,(1-(now-r.t0)/r.dur))*14:0;
  for(let s=0;s<N;s++){const y=(((r.pos-s+1)%N)+N)%N-1;if(y>=3||y<-1)continue;const ri=Math.round(y),key=ri+','+ci;
   const isW=inWin&&r.state==='idle'&&((S.winCells&&S.winCells.has(key)&&(showAll||(cur&&LINES[cur.li][ci]===ri&&ci<cur.n)))||(S.scCells&&S.scCells.has(key)));
   if(isW){const p=.5+.5*Math.sin(S.winT*9);c.fillStyle='rgba(255,255,255,'+(.25+.25*p)+')';c.fillRect(x0+2,ri*ch+2,cw-4,ch-4);c.strokeStyle='rgba(255,140,0,'+(.7+.3*p)+')';c.lineWidth=2.5;c.strokeRect(x0+3,ri*ch+3,cw-6,ch-6)}
   drawSym(r.strip[s],x0+cw/2,(y+.5)*ch,spd,isW?1.08+.05*Math.sin(S.winT*9):1)}
  const sh=c.createLinearGradient(0,0,0,ch*3);sh.addColorStop(0,'rgba(90,40,0,.55)');sh.addColorStop(.16,'rgba(90,40,0,0)');sh.addColorStop(.84,'rgba(90,40,0,0)');sh.addColorStop(1,'rgba(90,40,0,.55)');c.fillStyle=sh;c.fillRect(x0,0,cw,ch*3);c.restore();
  if(ci){c.fillStyle='rgba(150,90,10,.6)';c.fillRect(x0-.5,0,2,ch*3)}});
 if(cur){const L=LINES[cur.li];c.save();c.strokeStyle=LC[cur.li%LC.length];c.lineWidth=4;c.shadowColor=LC[cur.li%LC.length];c.shadowBlur=12;c.lineJoin='round';c.beginPath();L.forEach((r,ci)=>{const x=ci*cw+cw/2,y=(r+.5)*ch;ci?c.lineTo(x,y):c.moveTo(x,y)});c.stroke();c.restore()}
 if(S.antic&&reels[4].state!=='idle'){c.strokeStyle='rgba(255,255,255,'+(.5+.5*Math.sin(now/60))+')';c.lineWidth=4;c.strokeRect(4*cw+2,2,cw-4,ch*3-4)}}
function onStop(ci){tone(110,.14,'sine',.22,55);tone(520+ci*60,.05,'triangle',.08);vib(8);const f=$('#rframe');f.style.transform='translateY(2px)';setTimeout(()=>f.style.transform='',70);
 if(reels.every(r=>r.state==='idle')){stopTick();$('#rframe').classList.remove('antic');const f2=S.onAllStopped;S.onAllStopped=null;if(f2)f2()}}
function startReels(){                                                /* spin until the server result arrives (visual only) */
 S.ready=false;S.slam=false;S.spinT0=performance.now();reels.forEach(r=>{r.state='spin';r.speed=0;r.stopAt=Infinity;r.strip=r.strip.map(()=>wsym())});startTick()}
function scheduleStops(fast){                                         /* the server grid G is known: stop the reels one by one */
 const now=performance.now(),quick=fast||S.turbo,first=Math.max(now,S.spinT0+(quick?420:950)),gap=quick?110:300;
 let sc=0;for(let r=0;r<3;r++)for(let k=0;k<4;k++)if(G[r][k]===SCAT)sc++;
 S.antic=!fast&&sc>=2;
 reels.forEach((r,ci)=>{r.stopAt=first+ci*gap+(ci===4&&S.antic?850:0)});S.ready=true;
 if(S.antic)setTimeout(()=>{if(S.phase==='spin')$('#rframe').classList.add('antic')},Math.max(0,first-now)+3*gap)}
/* ---------- one real round: everything below is drawn from the server result ---------- */
function runReels(grid,fast){return new Promise(res=>{G=grid;S.onAllStopped=res;scheduleStops(fast)})}
function settleReels(){return new Promise(res=>{if(reels.every(r=>r.state==='idle'))return res();S.onAllStopped=res;scheduleStops(true)})}
function clearWin(){S.winCells=null;S.scCells=null;S.winLines=[]}
async function celebrate(items,amount,bet,total){
 const its=items||[];S.phase='win';S.winT=0;S.winLines=its.filter(w=>w.line>=0&&w.tag!=='scatter').map(w=>({li:w.line,n:w.count,amt:w.amount}));
 S.winCells=new Set();S.scCells=new Set();
 its.forEach(w=>(w.cells||[]).forEach(([col,row])=>{(w.tag==='scatter'||w.line<0?S.scCells:S.winCells).add(row+','+col)}));
 setLW(total,true);say('WIN +'+fmt(amount),'win');
 const ratio=amount/bet;
 if(ratio>=50)bigWin(amount,ratio,'SUPER WIN');else if(ratio>=25)bigWin(amount,ratio,'MEGA WIN');else if(ratio>=10)bigWin(amount,ratio,'BIG WIN');
 else{arp(ratio>=3?[660,880,1100,1320]:[660,880],80,.12);coins(ratio>=3?24:10);vib([20,20,40])}
 await sleep(ratio>=10?3300:(S.turbo?900:1700))}
function drawFS(k){const on=k>0;$('#fsb').classList.toggle('on',on);$('#fsn').textContent=k}
function fsIntro(n){const b=$('#big');b.innerHTML=`<small>FREE SPINS</small><b>${n}</b><i>all line wins ×${T?T.fs_mult:2}</i>`;b.classList.remove('show');void b.offsetWidth;b.classList.add('show');
 for(let i=0;i<3;i++)setTimeout(()=>{burst(W*rnd(.2,.8),Hh*rnd(.2,.5),40);coins(16)},i*240);confetti(110);arp([523,659,784,1047,1319,1568],100,.15);vib([40,30,40,30,150]);return sleep(2200)}
function totalBanner(amount,bet){const ratio=amount/bet;bigWin(amount,ratio,'FREE SPINS TOTAL');return sleep(3300)}
async function spin(){
 A();
 if(S.busy){if(S.ready)S.slam=true;return false}
 if(!S.loaded){try{const b=await H.balance();setBal(Number(b.balance)||0);S.loaded=true}catch(e){}}
 if(S.bal<S.bet-1e-9){stopAuto();toast('Not enough balance','lose');vib([40,40]);ui();return false}
 S.busy=true;S.phase='spin';clearWin();S.antic=false;$('#rframe').classList.remove('antic');
 const bet=S.bet,before=S.bal;let ok=true,payout=0,accepted=false;
 setBal(before-bet);S.wag+=bet;S.net-=bet;
 startReels();whoosh();vib(12);say('Good luck! 🍀','');setLW(0,false);ui();
 try{
  const res=await H.spin(bet);                                        /* the server round: RNG, payout, balance */
  const grid=toRows(res&&res.grid);accepted=true;
  const cap=Math.max(0,Number(res.win)||0);let run=0;
  await runReels(grid,false);await sleep(250);
  const baseSum=Math.min(cap,sumOf(res.wins));
  if(baseSum>0){run=baseSum;setBal(before-bet+run);await celebrate(res.wins,baseSum,bet,run)}
  else{say('No win this time','');if(res.scatters===2){toast('So close! One more coin!','lose');vib(10)}}
  if(res.freeSpins&&res.freeSpins.length){
   const n=res.freeSpins.length;clearWin();drawFS(n);await fsIntro(n);
   for(let i=0;i<n;i++){const f=res.freeSpins[i];clearWin();S.phase='spin';drawFS(n-i);say('FREE SPIN '+(i+1)+' / '+n,'win');
    startReels();await runReels(toRows(f.grid),true);drawFS(n-i-1);
    const fw=Math.max(0,Math.min(Number(f.win)||0,cap-run));
    if(fw>0){run+=fw;setBal(before-bet+run);await celebrate(f.wins,fw,bet,run)}else await sleep(380)}
   drawFS(0);await sleep(300);
   if(cap>0)await totalBanner(cap,bet)}
  payout=cap;S.net+=payout;setLW(payout,false);
  say(payout>0?'WIN +'+fmt(payout):'Place your bet!',payout>0?'win':'');
  const nb=Number(res.balance);setBal(isFinite(nb)?nb:before-bet+payout);
  S.hist.unshift({bet,win:payout});S.hist.length=Math.min(S.hist.length,30);
  if(payout>0)loadWinners()
 }catch(e){
  ok=false;stopAuto();await settleReels();stopTick();drawFS(0);clearWin();S.phase='idle';
  if(!accepted){S.wag-=bet;S.net+=bet}
  const m=String((e&&e.message)||e);toast(/insufficient/i.test(m)?'Not enough balance':m.slice(0,80),'lose');vib([40,40]);say('Place your bet!','');
  try{const b=await H.balance();setBal(Number(b.balance)||0)}catch(_){setBal(before)}}
 S.busy=false;ui();
 if(ok&&S.autoLeft>0){S.autoLeft--;
  if(payout/bet>=20||S.bal<S.bet-1e-9||S.autoLeft===0||document.hidden){S.autoLeft=0;ui()}
  else{await sleep(payout>0?(S.turbo?900:1900):(S.turbo?250:600));if(S.autoLeft>0&&!S.busy&&!document.hidden)spin();else{S.autoLeft=0;ui()}}}
 return ok}
/* ---------- ui ---------- */
let lwAnim=null,lwV=0;function setLW(v,animate){clearInterval(lwAnim);if(!animate){lwV=v;$('#lw').textContent=fmt(v);return}const from=lwV,t0=performance.now();lwAnim=setInterval(()=>{const k=Math.min(1,(performance.now()-t0)/900);lwV=from+(v-from)*k;$('#lw').textContent=fmt(lwV);if(k>=1)clearInterval(lwAnim)},35)}
let balTimer=null,shown=0;function setBal(v){S.bal=v;clearInterval(balTimer);const from=shown,t0=performance.now();balTimer=setInterval(()=>{const k=Math.min(1,(performance.now()-t0)/600);shown=from+(v-from)*k;$('#bal').textContent=fmt(shown);if(k>=1)clearInterval(balTimer)},30)}
function say(t,cls){const m=$('#msg');m.className=cls||'';m.textContent=t}
const bi=()=>{let b=0;BETS.forEach((x,i)=>{if(Math.abs(x-S.bet)<Math.abs(BETS[b]-S.bet))b=i});return b};
function paintTiles(){if(!T)return;const b=S.bet;$('#j0 b').textContent=cm(b*pay('e',5));$('#j1 b').textContent=cm(b*pay('d',5));$('#j2 b').textContent=cm(b*Number(T.scatter['5']));$('#j3 b').textContent=T.free_spins+' · ×'+T.fs_mult}
function ui(){$('#bet').textContent=fmt(S.bet);$('#tb').textContent=fmt(S.bet);paintTiles();const sp=$('#spin'),busy=S.busy||S.autoLeft>0;sp.classList.toggle('spinning',S.busy||S.autoLeft>0);
 const t=S.autoLeft>0?'STOP':S.busy?'STOP':'SPIN',s=S.autoLeft>0?'Auto: '+S.autoLeft+' left':S.busy?'Tap to stop reels':'Hold for Auto Spin';sp.querySelector('b').textContent=t;sp.querySelector('small').textContent=s;
 ['#bm','#bp','#max'].forEach(q=>$(q).style.opacity=busy?.5:1);$('#auto').classList.toggle('on',S.autoLeft>0);document.querySelectorAll('.chip').forEach(e=>e.classList.toggle('on',+e.dataset.v===S.bet))}
function toast(t,cls){const e=$('#toast');e.textContent=t;e.className=cls||'';e.classList.remove('show');void e.offsetWidth;e.classList.add('show')}
function stopAuto(){S.autoLeft=0;ui()}
const locked=()=>S.busy||S.autoLeft>0;
$('#bm').onclick=()=>{A();if(locked())return;S.bet=BETS[Math.max(0,bi()-1)];tone(400,.05);vib(8);ui()};
$('#bp').onclick=()=>{A();if(locked())return;S.bet=BETS[Math.min(BETS.length-1,bi()+1)];tone(520,.05);vib(8);ui()};
$('#max').onclick=()=>{A();if(locked())return;let m=BETS[0];BETS.forEach(x=>{if(x<=S.bal+1e-9)m=x});S.bet=m;tone(700,.1,'triangle');vib(15);ui()};
$('#auto').onclick=()=>{A();if(S.autoLeft>0){stopAuto();return}if(S.busy)return;
 modal('Auto Play','<p>Spins automatically with the current bet (real money). It stops on a big win, when your balance is low, or on any error. At most 25 spins.</p>'+[5,10,25].map(n=>`<button class="mdl" data-n="${n}">${n} spins</button>`).join(''));
 document.querySelectorAll('.mdl[data-n]').forEach(b=>b.onclick=()=>{S.autoLeft=+b.dataset.n;closeModal();ui();spin()})};
const sp=$('#spin');let ht,held=false;
function spinClick(){if(S.autoLeft>0){stopAuto();return}if(S.busy){if(S.ready)S.slam=true;return}spin()}
sp.addEventListener('pointerdown',()=>{A();held=false;clearTimeout(ht);ht=setTimeout(()=>{held=true;if(S.autoLeft>0){stopAuto();return}if(!S.busy){S.autoLeft=25;vib(30);ui();spin()}},600)});
sp.addEventListener('pointerup',()=>{clearTimeout(ht);if(!held)spinClick()});sp.addEventListener('pointerleave',()=>clearTimeout(ht));sp.addEventListener('pointercancel',()=>clearTimeout(ht));
cv.addEventListener('pointerdown',()=>{if(S.busy&&S.ready)S.slam=true});addEventListener('contextmenu',e=>e.preventDefault());
document.querySelectorAll('.chip').forEach((ch2,i)=>{const v=(BOOT.chips||[])[i];if(v==null){ch2.style.display='none';return}ch2.dataset.v=v;ch2.textContent=v>=1000?(v/1000)+'K':v;
 ch2.onclick=()=>{A();if(locked())return;S.bet=v;tone(900,.04,'triangle',.1);tone(1300,.03,'square',.04);vib(10);ui()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAuto()});
/* ---------- modals ---------- */
function modal(t,h){$('#mt').textContent=t;$('#mb').innerHTML=h;$('#modal').classList.add('show')}function closeModal(){$('#modal').classList.remove('show')}
$('#mc').onclick=()=>{A();closeModal()};
function guard(){if(S.busy){toast('Wait for the spin to finish','lose');return true}return false}
function goWallet(){if(guard())return;stopAuto();H.openWallet()}
function goExit(p){if(guard())return;stopAuto();H.exit(p)}
function info(){
 if(!T){modal('Game Info','<p>Paytable is not available right now.</p>');return}
 const row=n=>`<tr><td><img src="${SRC[n[0]]}" alt="${n[0]}"></td><td>${[3,4,5].map(k=>k+'× '+fmt(S.bet*pay(n[1],k))).join(' • ')}</td></tr>`;
 modal('Game Info','<p>5 reels · 10 lines. Match 3, 4 or 5 symbols from the left on a payline. Wins below are for your current bet of <b>'+fmt(S.bet)+' Birr</b>.</p><table>'+
  row(['seven','e'])+row(['diamond','d'])+row(['bar','c'])+row(['bell','b'])+row(['cherry','a'])+
  `<tr><td><img src="${SRC.crown}" alt="crown"></td><td>WILD · reels 2-4 · substitutes for every symbol except the coin</td></tr>`+
  `<tr><td><img src="${SRC.coins}" alt="coins"></td><td>SCATTER · anywhere · ${[3,4,5].map(k=>k+'× '+fmt(S.bet*Number(T.scatter[k]))).join(' • ')}</td></tr></table>`+
  `<p>3 or more coins anywhere = <b>${T.free_spins} FREE SPINS</b>, every line win ×${T.fs_mult}. Free spins cost nothing extra.</p><p class="note">Every spin is a real round decided by the server and paid to your real wallet. Tap the reels or SPIN to stop them quickly; hold SPIN for auto play (max 25).</p>`)}
function settings(){const mins=Math.floor((Date.now()-S.t0)/6e4);
 modal('Menu','<button class="mdl '+(S.snd?'on':'')+'" id="s1">Sound: '+(S.snd?'On':'Off')+'</button><button class="mdl '+(S.turbo?'on':'')+'" id="s2">Turbo spin: '+(S.turbo?'On':'Off')+'</button><button class="mdl '+(S.rc?'on':'')+'" id="s6">Time check every 15 min: '+(S.rc?'On':'Off')+'</button><button class="mdl sec" id="s4">Game info / Paytable</button><button class="mdl sec" id="s5">My history</button><button class="mdl sec" id="s7">Wallet</button><button class="mdl sec" id="s8">Back to lobby</button><p><b>This session:</b> '+mins+' min • wagered '+fmt(S.wag)+' • net '+(S.net>=0?'+':'')+fmt(S.net)+' Birr</p>');
 $('#s1').onclick=()=>{S.snd=!S.snd;if(!S.snd)stopTick();store.set('lb_rc5_snd',S.snd?'1':'0');settings()};$('#s2').onclick=()=>{S.turbo=!S.turbo;store.set('lb_rc5_turbo',S.turbo?'1':'0');settings()};
 $('#s6').onclick=()=>{S.rc=!S.rc;store.set('lb_rc5_rc',S.rc?'1':'0');settings()};$('#s4').onclick=info;
 $('#s5').onclick=()=>modal('My history',S.hist.length?'<table><tr><th>Bet</th><th>Win</th></tr>'+S.hist.map(h=>`<tr><td>${fmt(h.bet)}</td><td class="${h.win?'win':'lose'}">${h.win?'+'+fmt(h.win):'-'}</td></tr>`).join('')+'</table>':'<p>No spins yet.</p>');
 $('#s7').onclick=()=>{closeModal();goWallet()};$('#s8').onclick=()=>{closeModal();goExit('lobby')}}
$('#menu').onclick=()=>{A();settings()};
$('#topup').onclick=()=>{A();goWallet()};
$('#avatar').onclick=()=>{A();goExit('profile')};
setInterval(()=>{if(S.rc&&!S.busy&&Date.now()-S.lastRC>9e5){S.lastRC=Date.now();S.autoLeft=0;ui();modal('Time check','<p>You have been playing for '+Math.floor((Date.now()-S.t0)/6e4)+' minutes.</p><p>Wagered '+fmt(S.wag)+' Birr • Net '+(S.net>=0?'+':'')+fmt(S.net)+' Birr</p><p>Take a break whenever you like.</p>')}},10000);
const nv=(id,f)=>$(id).onclick=()=>{A();f()};
nv('#nv1',()=>goExit('lobby'));nv('#nv2',()=>goExit('lobby'));nv('#nv3',()=>goExit('leaderboard'));nv('#nv4',info);
nv('#nv5',()=>modal('Bonuses','<p>🪙 3 or more coins anywhere start '+(T?T.free_spins:8)+' FREE SPINS with every line win ×'+(T?T.fs_mult:2)+'. Coins also pay on their own.</p><p>🎁 Daily rewards and invites are in the app menu.</p>'));
/* ---------- recent winners: the real server list ---------- */
const AV=['😎','🧑🏾','👨🏽','🙂','🧔🏾'];
async function loadWinners(){let w=[];try{w=await H.recent()}catch(e){}
 $('#lbl').innerHTML=w.length?w.slice(0,3).map((x,i)=>'<div class="lr"><i>'+AV[i%AV.length]+'</i>'+String(x.name||'Player').replace(/[<>&"']/g,'').slice(0,14)+'<b>'+fmt(x.amount)+' Birr</b></div>').join(''):'<div class="lr empty">No big wins yet</div>'}
/* ---------- effects ---------- */
let parts=[];
function burst(x,y,n){for(let i=0;i<n;i++){const a=rnd(0,6.283),sp2=rnd(80,340);parts.push({k:'s',x,y,vx:Math.cos(a)*sp2,vy:Math.sin(a)*sp2-60,l:rnd(.5,1),r:rnd(1.8,4),c:['#ffe14a','#fff','#ffb300','#fff6a0'][i%4]})}}
function coins(n){for(let i=0;i<n;i++)parts.push({k:'m',x:W/2+rnd(-70,70),y:Hh*.5,vx:rnd(-240,240),vy:rnd(-700,-320),l:2.2,r:rnd(0,6)})}
function confetti(n){for(let i=0;i<n;i++)parts.push({k:'c',x:rnd(0,W),y:rnd(-80,0),vx:rnd(-40,40),vy:rnd(120,320),l:rnd(2,3.4),r:rnd(4,8),rot:rnd(0,6),vr:rnd(-8,8),c:['#ffe14a','#ff6ad5','#6ad5ff','#7dffa0','#ff8a3a'][i%5]})}
function bigWin(win,ratio,label){const b=$('#big');b.innerHTML=`<small>${label}</small><b id="bigv">+0.00</b><i>${ratio.toFixed(1)}x your bet</i>`;b.classList.remove('show');void b.offsetWidth;b.classList.add('show');
 let v=0;const t=setInterval(()=>{v=Math.min(win,v+win/45);const e=$('#bigv');if(e)e.textContent='+'+fmt(v);if(v>=win)clearInterval(t)},40);
 for(let i=0;i<4;i++)setTimeout(()=>{burst(W*rnd(.2,.8),Hh*rnd(.2,.5),40);coins(18)},i*260);confetti(ratio>=50?220:130);arp([523,659,784,1047,1319,1568],100,.15);vib([40,30,40,30,150])}
const star=(x,y,r)=>{fc.beginPath();fc.moveTo(x,y-r);fc.quadraticCurveTo(x,y,x+r,y);fc.quadraticCurveTo(x,y,x,y+r);fc.quadraticCurveTo(x,y,x-r,y);fc.quadraticCurveTo(x,y,x,y-r);fc.fill()};
let tw=[],tAcc=0,last=performance.now(),tk=0;
function loop(now){const dt=Math.min(.05,(now-last)/1e3);last=now;tk+=dt;S.winT+=dt;
 bc.setTransform(D,0,0,D,0,0);const g=bc.createLinearGradient(0,0,0,Hh);g.addColorStop(0,'#2a0a4a');g.addColorStop(.35,'#5a1030');g.addColorStop(.7,'#7a4a08');g.addColorStop(1,'#2a1204');bc.fillStyle=g;bc.fillRect(0,0,W,Hh);
 bc.save();bc.translate(W/2,Hh*.3);for(let i=0;i<8;i++){bc.save();bc.rotate(i*.785+tk*.06);const gr=bc.createLinearGradient(0,0,0,Hh);gr.addColorStop(0,'rgba(255,210,90,.14)');gr.addColorStop(1,'rgba(255,210,90,0)');bc.fillStyle=gr;bc.beginPath();bc.moveTo(0,0);bc.lineTo(-40,Hh);bc.lineTo(40,Hh);bc.fill();bc.restore()}bc.restore();
 dust.forEach(p=>{p.y-=p.v*dt;p.x+=Math.sin(tk+p.p)*10*dt;if(p.y<-5){p.y=Hh+5;p.x=rnd(0,W)}bc.globalAlpha=.25+.35*Math.abs(Math.sin(tk*1.5+p.p));bc.fillStyle='#ffe9a0';bc.beginPath();bc.arc(p.x,p.y,p.r,0,7);bc.fill()});bc.globalAlpha=1;
 c.setTransform(D,0,0,D,0,0);drawReels(now,dt);
 fc.setTransform(D,0,0,D,0,0);fc.clearRect(0,0,W,Hh);
 tAcc+=dt;if(tAcc>.16){tAcc=0;const a=$('#app').getBoundingClientRect(),r=$('#banner').getBoundingClientRect();tw.push({x:r.left-a.left+rnd(r.width*.2,r.width*.8),y:r.top-a.top+rnd(r.height*.1,r.height*.8),l:.9,r:rnd(3,7)})}
 fc.fillStyle='#fff6c0';tw.forEach(p=>{p.l-=dt;fc.globalAlpha=Math.max(0,Math.sin(Math.PI*(1-p.l/.9)));star(p.x,p.y,p.r)});tw=tw.filter(p=>p.l>0);
 parts.forEach(p=>{p.l-=dt;if(p.k==='s'){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=380*dt;fc.globalAlpha=Math.max(0,p.l*1.6);fc.fillStyle=p.c;fc.beginPath();fc.arc(p.x,p.y,p.r,0,7);fc.fill()}
  else if(p.k==='c'){p.x+=p.vx*dt+Math.sin(tk*3+p.r)*20*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;fc.globalAlpha=Math.min(1,p.l);fc.save();fc.translate(p.x,p.y);fc.rotate(p.rot);fc.scale(1,Math.abs(Math.cos(p.rot*2))+.2);fc.fillStyle=p.c;fc.fillRect(-p.r/2,-p.r,p.r,p.r*2);fc.restore()}
  else{p.vy+=900*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.r+=dt*9;const w=Math.abs(Math.cos(p.r))*10+1;fc.globalAlpha=Math.min(1,p.l);fc.fillStyle='#ffc61a';fc.strokeStyle='#9a5a00';fc.lineWidth=1.5;fc.beginPath();fc.ellipse(p.x,p.y,w,10,0,0,7);fc.fill();fc.stroke()}});
 fc.globalAlpha=1;parts=parts.filter(p=>p.l>0&&p.y<Hh+40);
 requestAnimationFrame(loop)}
addEventListener('resize',rs);addEventListener('load',rs);
rs();ui();loadWinners();setLW(0,false);
H.balance().then(b=>{setBal(Number(b.balance)||0);S.loaded=true;ui()}).catch(()=>{});
window.__rcView=()=>reels.map(r=>[0,1,2].map(k=>NAMES[r.strip[((Math.round(r.pos)-k)%N+N)%N]]));   /* read-only QA view of what the reels show (used by tools_g8/rc_browser_check.py); it controls nothing */
requestAnimationFrame(loop);
})();
