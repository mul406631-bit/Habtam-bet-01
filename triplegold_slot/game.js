/* Tolo Birr - Triple Gold slot. REAL betting: this file decides nothing; every spin (base + free spins), payout and balance come from the server round via window.parent.__tgHost (kdm_triplegold_slot.js -> /games/slot_36/round/start + /action). */
(()=>{
const $=s=>document.querySelector(s);
const HO=(()=>{try{return window.parent&&window.parent!==window&&window.parent.__tgHost}catch(e){return null}})();
if(!HO){document.body.innerHTML='<div style="color:#fff;font:700 22px Arial;padding:40px">Open Triple Gold from the Tolo Birr lobby.</div>';return}
const BOOT=HO.boot,T0=BOOT.table||null,BETS=BOOT.bets.slice();
const LINES=BOOT.lines||[[1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2],[0,0,1,2,2],[2,2,1,0,0],[1,0,0,0,1],[1,2,2,2,1],[0,1,1,1,0]];
const FSM=(T0&&T0.fs_mult)||2,FSN=(T0&&T0.free_spins)||8;
const tg=(()=>{try{return window.parent.Telegram.WebApp}catch(e){return null}})();
const vib=p=>{try{tg&&tg.HapticFeedback&&tg.HapticFeedback.impactOccurred(Array.isArray(p)?'medium':'light')}catch(e){}try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};
const fmt=n=>Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const rnd=(a,b)=>a+Math.random()*(b-a),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* REAL betting: balance, spin result, payout and free spins all come from the server round (HO = kdm_triplegold_slot.js bridge).
   Nothing below decides an outcome; Math.random() is only used for blur filler on the spinning reels and for particle effects. */
const S={bal:0,bet:BOOT.defaultBet,snd:true,turbo:false,rc:true,phase:'idle',busy:false,ready:false,autoLeft:0,lw:0,wag:0,net:0,t0:Date.now(),lastRC:Date.now(),winCells:null,winLines:[],scat:null,winT:0,antic:false,slam:false,hist:[],spinT:0,fsN:0,fsIdx:0};
const SK='lb_tg_prefs';
try{const o=JSON.parse(localStorage.getItem(SK)||'null');if(o){S.snd=o.snd!==false;S.turbo=!!o.turbo;S.rc=o.rc!==false}}catch(e){}
const save=()=>{try{localStorage.setItem(SK,JSON.stringify({snd:S.snd,turbo:S.turbo,rc:S.rc}))}catch(e){}};
/* ---------- audio ---------- */
let AC;const A=()=>{if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}}AC&&AC.state==='suspended'&&AC.resume();return AC};
function tone(f,d,type='sine',v=.12,f2){const a=S.snd&&A();if(!a)return;const o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(f,a.currentTime);f2&&o.frequency.exponentialRampToValueAtTime(f2,a.currentTime+d);g.gain.setValueAtTime(v,a.currentTime);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+d);o.connect(g).connect(a.destination);o.start();o.stop(a.currentTime+d)}
function whoosh(d=.5){const a=S.snd&&A();if(!a)return;const n=a.sampleRate*d,b=a.createBuffer(1,n,a.sampleRate),x=b.getChannelData(0);for(let i=0;i<n;i++)x[i]=(Math.random()*2-1)*(1-i/n);const s=a.createBufferSource();s.buffer=b;const f=a.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(400,a.currentTime);f.frequency.exponentialRampToValueAtTime(2400,a.currentTime+d*.8);const g=a.createGain();g.gain.value=.13;s.connect(f).connect(g).connect(a.destination);s.start()}
const arp=(fs,gap=90,v=.13)=>fs.forEach((f,i)=>setTimeout(()=>tone(f,.3,'triangle',v),i*gap));
let tickT;const startTick=()=>{stopTick();tickT=setInterval(()=>tone(180+Math.random()*60,.04,'square',.025),85)},stopTick=()=>clearInterval(tickT);
/* ---------- symbols / rules ---------- */
const NAMES=['seven','bar','bell','gold','grapes','melon','cherry','wild'];
const SRC={seven:'assets/s_seven.png',bar:'assets/s_bar.png',bell:'assets/s_bell.png',gold:'assets/s_gold.png',grapes:'assets/s_grapes.png',melon:'assets/s_melon.png',cherry:'assets/s_cherry.png',wild:'assets/s_wild.png'};
const IM=NAMES.map(n=>{const i=new Image();i.src=SRC[n];return i});
const IDX={};NAMES.forEach((n,i)=>IDX[n]=i);
const WT=[8,10,12,9,14,14,16,6];   /* blur-filler weights only */
const LC=['#ffe14a','#ff6a6a','#6ad5ff','#7dffa0','#ff9aff','#ffa84a','#a8a0ff','#ffffff','#ff8a5a','#5affd5'];
const wsym=(w=WT)=>{let r=Math.random()*w.reduce((a,b)=>a+b,0);for(let i=0;i<w.length;i++){r-=w[i];if(r<=0)return i}return 0};
function makeGrid(){return [0,1,2].map(()=>[0,1,2,3,4].map(()=>wsym()))}   /* resting filler only, never an outcome */
const toRows=cols=>[0,1,2].map(r=>cols.map(col=>{const i=IDX[col[r]];if(i===undefined)throw new Error('bad symbol');return i}));
const sumOf=ws=>(ws||[]).reduce((a,w)=>a+(Number(w.amount)||0),0);
const pay=(s,n)=>T0&&T0.pay&&T0.pay[s]&&T0.pay[s][n]!=null?Number(T0.pay[s][n])/10:0;   /* server table is x LINE bet; 10 lines -> x total bet */
const xf=m=>m>=100?String(Math.round(m)):m>=10?m.toFixed(1).replace(/\.0$/,''):String(+m.toFixed(2));
/* ---------- reels (canvas) ---------- */
const cv=$('#rc'),c=cv.getContext('2d'),N=24;let cw=70,ch=70,D=1,G=makeGrid();
const reels=Array.from({length:5},()=>({pos:3+Math.floor(rnd(0,18)),strip:Array.from({length:N},()=>wsym()),state:'idle',speed:0,stopAt:0}));
const bg=$('#bg'),bc=bg.getContext('2d'),fx=$('#fxc'),fc=fx.getContext('2d');let W=390,H=844;
function rs(){const a=$('#app');D=Math.min(devicePixelRatio||1,2);W=a.clientWidth;H=a.clientHeight;const w=$('#rframe').clientWidth-18;cw=w/5;ch=Math.min(cw*1.12,Math.max(cw*.8,(H-470)/3));cv.style.height=ch*3+'px';cv.width=Math.round(w*D);cv.height=Math.round(ch*3*D);[bg,fx].forEach(x=>{x.width=W*D;x.height=H*D});
 dust=Array.from({length:50},()=>({x:rnd(0,W),y:rnd(0,H),r:rnd(.8,2.6),v:rnd(6,22),p:rnd(0,6)}))}
let dust=[];
const eob=u=>{const c1=1.3,c3=c1+1;return 1+c3*Math.pow(u-1,3)+c1*Math.pow(u-1,2)};
function beginStop(r,ci,now){r.p0=r.pos;r.T=Math.ceil(r.pos+6);r.D=r.T-r.p0;r.dur=(S.slam?.26:S.turbo?.38:.55)+(ci===4&&S.antic?.25:0);r.t0=now;r.state='stopping';
 for(let k=0;k<3;k++)r.strip[((r.T-k)%N+N)%N]=G[k][ci]}
function updateReel(r,ci,now,dt){
 if(r.state==='spin'){r.speed+=(24-r.speed)*Math.min(1,dt*10);r.pos+=r.speed*dt;if(now>=r.stopAt||(S.slam&&S.ready))beginStop(r,ci,now)}
 else if(r.state==='stopping'){const u=Math.min(1,(now-r.t0)/r.dur);r.pos=r.p0+r.D*eob(u);if(u>=1){r.pos=r.T;r.state='idle';r.speed=0;onStop(ci)}}}
function drawSym(id,x,y,spd,sc=1){const im=IM[id];if(!im.complete||!im.naturalWidth)return;const s=Math.min(cw*.96/im.naturalWidth,ch*.94/im.naturalHeight)*sc,w=im.naturalWidth*s,h=im.naturalHeight*s;
 if(spd>8){c.globalAlpha=.55;for(let k=1;k<=3;k++){c.globalAlpha=.16;c.drawImage(im,x-w/2,y-h/2-k*spd*.011*ch,w,h)}c.globalAlpha=.6}
 c.drawImage(im,x-w/2,y-h/2,w,h);c.globalAlpha=1}
function drawReels(now,dt){
 c.setTransform(D,0,0,D,0,0);c.clearRect(0,0,cw*5,ch*3);
 const showAll=S.phase==='win'&&S.winT<1.2,cur=S.phase==='win'&&S.winLines.length?S.winLines[Math.floor((S.winT-1.2)/1)%S.winLines.length]:null;
 reels.forEach((r,ci)=>{updateReel(r,ci,now,dt);const x0=ci*cw;c.save();c.beginPath();c.rect(x0+1,0,cw-2,ch*3);c.clip();
  const g=c.createLinearGradient(0,0,0,ch*3);g.addColorStop(0,'#1c0f30');g.addColorStop(.5,'#0a0512');g.addColorStop(1,'#1c0f30');c.fillStyle=g;c.fillRect(x0,0,cw,ch*3);
  const spd=r.state==='spin'?r.speed:r.state==='stopping'?Math.max(0,(1-(now-r.t0)/r.dur))*14:0;
  for(let s=0;s<N;s++){const y=(((r.pos-s+1)%N)+N)%N-1;if(y>=3||y<-1)continue;const ri=Math.round(y),isW=S.phase==='win'&&r.state==='idle'&&S.winCells&&S.winCells.has(ri+','+ci)&&(showAll||(cur&&LINES[cur.li][ci]===ri&&ci<cur.n)||(S.scat&&S.scat.has(ri+','+ci)));
   if(isW){const p=.5+.5*Math.sin(S.winT*9);c.fillStyle='rgba(255,220,90,'+(.18+.18*p)+')';c.fillRect(x0+2,ri*ch+2,cw-4,ch-4);c.strokeStyle='rgba(255,235,140,'+(.6+.4*p)+')';c.lineWidth=2.5;c.strokeRect(x0+3,ri*ch+3,cw-6,ch-6)}
   drawSym(r.strip[s],x0+cw/2,(y+.5)*ch,spd,isW?1.08+.05*Math.sin(S.winT*9):1)}
  const sh=c.createLinearGradient(0,0,0,ch*3);sh.addColorStop(0,'rgba(0,0,0,.6)');sh.addColorStop(.16,'rgba(0,0,0,0)');sh.addColorStop(.84,'rgba(0,0,0,0)');sh.addColorStop(1,'rgba(0,0,0,.6)');c.fillStyle=sh;c.fillRect(x0,0,cw,ch*3);c.restore();
  if(ci){c.fillStyle='rgba(255,210,90,.55)';c.fillRect(x0-.5,0,1.5,ch*3)}});
 if(cur){const L=LINES[cur.li];c.save();c.strokeStyle=LC[cur.li];c.lineWidth=4;c.shadowColor=LC[cur.li];c.shadowBlur=12;c.lineJoin='round';c.beginPath();L.forEach((r,ci)=>{const x=ci*cw+cw/2,y=(r+.5)*ch;ci?c.lineTo(x,y):c.moveTo(x,y)});c.stroke();c.restore()}
 if(S.antic&&reels[4].state!=='idle'){c.strokeStyle='rgba(255,255,255,'+(.5+.5*Math.sin(now/60))+')';c.lineWidth=4;c.strokeRect(4*cw+2,2,cw-4,ch*3-4)}}
function onStop(ci){tone(110,.14,'sine',.22,55);tone(520+ci*60,.05,'triangle',.08);vib(8);const f=$('#rframe');f.style.transform='translateY(2px)';setTimeout(()=>f.style.transform='',70);
 if(reels.every(r=>r.state==='idle')){stopTick();$('#rframe').classList.remove('antic');const f=stopRes;stopRes=null;S.ready=false;f&&f()}}
/* ---------- spin flow (the server decides everything) ---------- */
let stopRes=null;
let lwAnim=null;function setLW(v,animTo){clearInterval(lwAnim);if(animTo==null){$('#lw').textContent=fmt(v);return}let x=0;lwAnim=setInterval(()=>{x=Math.min(animTo,x+animTo/28);$('#lw').textContent=fmt(x);if(x>=animTo)clearInterval(lwAnim)},35)}

function startReels(){S.spinT=performance.now();S.ready=false;S.slam=false;S.phase='spin';reels.forEach(r=>{r.state='spin';r.speed=0;r.stopAt=Infinity});whoosh();startTick();vib(12)}
function runReels(cols){return new Promise(res=>{
 if(!reels.some(r=>r.state!=='idle'))startReels();
 G=toRows(cols);
 S.antic=[0,1,2,3].reduce((n,ci)=>n+[0,1,2].filter(r=>G[r][ci]===3).length,0)>=2;
 const now=performance.now(),base=Math.max(now,S.spinT+(S.turbo?420:950)),gap=S.turbo?110:300;
 reels.forEach((r,ci)=>{r.stopAt=base+ci*gap+(ci===4&&S.antic?850:0)});
 if(S.antic)setTimeout(()=>{if(S.busy&&reels.some(r=>r.state!=='idle'))$('#rframe').classList.add('antic')},Math.max(0,base-now)+3*gap);
 stopRes=res;S.ready=true})}
function clearWin(){S.phase='idle';S.winCells=null;S.winLines=[];S.scat=null}
function banner(a,b,c){const e=$('#big');e.innerHTML='<small>'+esc(a)+'</small><b>'+esc(b)+'</b><i>'+esc(c)+'</i>';e.classList.remove('show');void e.offsetWidth;e.classList.add('show');for(let i=0;i<3;i++)setTimeout(()=>{burst(W*rnd(.2,.8),H*rnd(.2,.5),30);coins(14)},i*260);arp([523,659,784,1047],100,.14);vib([30,30,60])}
async function celebrate(wins,amount){
 S.winCells=new Set();S.winLines=[];S.scat=null;
 (wins||[]).forEach(w=>{(w.cells||[]).forEach(c=>S.winCells.add(c[1]+','+c[0]));if(w.line>=0)S.winLines.push({li:w.line,n:w.count});else{S.scat=S.scat||new Set();(w.cells||[]).forEach(c=>S.scat.add(c[1]+','+c[0]))}});
 S.phase='win';S.winT=0;S.lw=amount;setLW(0,amount);ui();
 $('#msg').className='win';$('#msg').textContent='WIN +'+fmt(amount);const ratio=amount/S.bet;
 if(ratio>=50)big(amount,ratio,'SUPER WIN');else if(ratio>=25)big(amount,ratio,'MEGA WIN');else if(ratio>=10)big(amount,ratio,'BIG WIN');
 else{arp(ratio>=3?[660,880,1100,1320]:[660,880],80,.12);coins(ratio>=3?24:10);vib([20,20,40])}
 await sleep(ratio>=10?3000:S.turbo?900:1900)}
async function spin(){
 if(S.busy){S.slam=true;return false}
 if(S.bal<S.bet-1e-9){S.autoLeft=0;toast('Not enough balance','lose');vib([40,40]);ui();return false}
 S.busy=true;clearWin();S.fsN=0;S.wag+=S.bet;
 const before=S.bal;S.bal=before-S.bet;S.net-=S.bet;
 $('#rframe').classList.remove('antic');$('#msg').className='';$('#msg').textContent='Good luck! 🍀';setLW(0);startReels();ui();
 let ok=true,payout=0;
 try{
  const res=await HO.spin(S.bet);   /* the server round: RNG, payout, balance */
  if(!res||!res.grid||res.grid.length!==5)throw new Error('bad server grid');
  const cap=Number(res.win)||0;let run=0;
  await runReels(res.grid);await sleep(200);
  const baseSum=Math.min(cap,sumOf(res.wins));
  if(baseSum>0){run=baseSum;S.bal=before-S.bet+run;await celebrate(res.wins,baseSum)}
  else if(res.scatters===2)toast('So close! One more gold coin!');
  if(res.freeSpins&&res.freeSpins.length){
   const n=res.freeSpins.length;S.fsN=n;clearWin();banner('FREE SPINS','+'+n+' spins','every line win ×'+FSM);await sleep(2200);
   for(let i=0;i<n;i++){const f=res.freeSpins[i];S.fsIdx=i+1;clearWin();$('#msg').className='';$('#msg').textContent='FREE SPIN '+(i+1)+' / '+n+' · ×'+FSM;startReels();await runReels(f.grid);await sleep(150);
    const fw=Math.max(0,Math.min(Number(f.win)||0,cap-run));
    if(fw>0){run+=fw;S.bal=before-S.bet+run;await celebrate(f.wins,fw)}else await sleep(450)}
   S.fsN=0;clearWin();
   if(cap>0){banner('FREE SPINS DONE','+'+fmt(cap),'total win');await sleep(2800)}
  }
  clearWin();payout=cap;
  const nb=Number(res.balance);S.bal=isFinite(nb)?nb:before-S.bet+payout;S.net+=payout;S.lw=payout;setLW(payout);
  S.hist.unshift({bet:S.bet,win:payout});S.hist.length=Math.min(S.hist.length,30);
  if(payout>0)loadWL();
 }catch(e){ok=false;S.autoLeft=0;S.fsN=0;clearWin();
  try{if(reels.some(r=>r.state!=='idle')){G=makeGrid();S.ready=true;S.slam=true;await new Promise(r=>{stopRes=r;setTimeout(r,1800)})}}catch(_){}
  stopTick();$('#rframe').classList.remove('antic');
  const m=String((e&&e.message)||e);toast(/insufficient/i.test(m)?'Not enough balance':m.slice(0,80),'lose');
  try{const b=await HO.balance();S.bal=Number(b.balance)||0}catch(_){S.bal=before}}
 S.busy=false;S.slam=false;S.ready=false;S.phase='idle';
 if(payout>0){$('#msg').className='win';$('#msg').textContent='WIN +'+fmt(payout)}else{$('#msg').className='';$('#msg').textContent='Place your bet!'}
 save();ui();
 if(ok&&S.autoLeft>0){S.autoLeft--;const bigW=payout/S.bet>=20;
  if(bigW||S.bal<S.bet-1e-9||S.autoLeft===0||document.hidden){S.autoLeft=0;ui()}
  else{await sleep(payout>0?(S.turbo?900:1900):(S.turbo?250:600));if(S.autoLeft>0&&!S.busy)spin()}}
 return ok}
/* ---------- ui ---------- */
const steps=BETS;
const bi=()=>{const i=steps.indexOf(S.bet);return i<0?3:i};
function ui(){boards();$('#bal').textContent=fmt(S.bal);$('#bet').textContent=fmt(S.bet);$('#tb').textContent=fmt(S.bet);const sp=$('#spin'),spinning=S.busy;sp.classList.toggle('spinning',spinning||S.autoLeft>0);
 const t=S.autoLeft>0?'STOP':spinning?'STOP':'SPIN',s=S.autoLeft>0?'Auto: '+(S.autoLeft>=999?'∞':S.autoLeft+' left'):spinning?'Tap to stop reels':'Hold for Auto Spin';sp.querySelector('b').textContent=t;sp.querySelector('small').textContent=s;
 ['#bm','#bp','#max'].forEach(q=>$(q).style.opacity=spinning?.5:1);$('#auto').classList.toggle('on',S.autoLeft>0)}
function toast(t,cls){const e=$('#toast');e.textContent=t;e.className=cls||'';e.classList.remove('show');void e.offsetWidth;e.classList.add('show')}
$('#bm').onclick=()=>{A();if(S.busy)return;S.bet=steps[Math.max(0,bi()-1)];tone(400,.05);vib(8);ui();save()};
$('#bp').onclick=()=>{A();if(S.busy)return;S.bet=steps[Math.min(steps.length-1,bi()+1)];tone(520,.05);vib(8);ui();save()};
$('#max').onclick=()=>{A();if(S.busy)return;let m=steps[0];steps.forEach(x=>{if(x<=S.bal)m=x});S.bet=m;tone(700,.1,'triangle');vib(15);ui();save()};
$('#auto').onclick=()=>{A();if(S.autoLeft>0){S.autoLeft=0;ui();return}modal('Auto Play','<p>Spins automatically with the current bet. It stops on a big win or when your balance is low.</p>'+[10,25,50,100].map(n=>`<button class="mdl" data-n="${n}">${n} spins</button>`).join(''));
 document.querySelectorAll('.mdl[data-n]').forEach(b=>b.onclick=()=>{S.autoLeft=+b.dataset.n;closeModal();ui();spin()})};
const sp=$('#spin');let ht,held=false;
function spinClick(){if(S.autoLeft>0){S.autoLeft=0;ui();return}if(S.busy){S.slam=true;return}spin()}
sp.addEventListener('pointerdown',()=>{A();held=false;clearTimeout(ht);ht=setTimeout(()=>{held=true;if(S.autoLeft>0){S.autoLeft=0;ui();return}if(!S.busy){S.autoLeft=25;vib(30);ui();spin()}},600)});
sp.addEventListener('pointerup',()=>{clearTimeout(ht);if(!held)spinClick()});sp.addEventListener('pointerleave',()=>clearTimeout(ht));sp.addEventListener('pointercancel',()=>clearTimeout(ht));
cv.addEventListener('pointerdown',()=>{if(S.busy)S.slam=true});addEventListener('contextmenu',e=>e.preventDefault());
/* ---------- modals ---------- */
function modal(t,h){$('#mt').textContent=t;$('#mb').innerHTML=h;$('#modal').classList.add('show')}function closeModal(){$('#modal').classList.remove('show')}
$('#mc').onclick=()=>{A();closeModal()};
function guard(){if(S.busy){toast('Wait for the spin to finish');return true}return false}
function wallet(){if(guard())return;S.autoLeft=0;HO.openWallet()}
$('#topup').onclick=()=>{A();wallet()};
function info(){const row=(n,k)=>'<tr><td><img src="'+SRC[n]+'" alt="'+n+'"></td><td>'+[3,4,5].map(c=>c+'× '+xf(pay(k,c))).join(' • ')+'</td></tr>';
 const sc=T0&&T0.scatter?[3,4,5].map(c=>c+'× '+xf(Number(T0.scatter[c]||T0.scatter[String(c)])||0)).join(' • '):'';
 modal('Paytable & rules','<p>5 reels · 10 paylines. 3, 4 or 5 matching symbols from the left win. Numbers are × your total bet.</p><table>'+row('seven','e')+row('bar','d')+row('bell','c')+row('grapes','b')+row('cherry','a')+
  '<tr><td><img src="'+SRC.wild+'" alt="wild"></td><td>WILD · reels 2-4 · substitutes for every symbol except the gold coin</td></tr>'+
  '<tr><td><img src="'+SRC.gold+'" alt="gold"></td><td>GOLD COIN · anywhere · '+sc+'</td></tr></table>'+
  '<p>3 or more gold coins = '+FSN+' FREE SPINS, every line win ×'+FSM+', no extra bet. Every spin is a real round decided by the server; your balance is your real wallet.</p>')}
function settings(){
 modal('Menu','<button class="mdl '+(S.snd?'on':'')+'" id="s1">Sound: '+(S.snd?'On':'Off')+'</button><button class="mdl '+(S.turbo?'on':'')+'" id="s2">Turbo spin: '+(S.turbo?'On':'Off')+'</button><button class="mdl '+(S.rc?'on':'')+'" id="s6">Time reminders: '+(S.rc?'On':'Off')+'</button><button class="mdl" id="s4">Paytable &amp; rules</button><button class="mdl" id="s5">My history (this session)</button><button class="mdl" id="s7">Back to lobby</button>');
 $('#s1').onclick=()=>{S.snd=!S.snd;if(!S.snd)stopTick();save();settings()};$('#s2').onclick=()=>{S.turbo=!S.turbo;save();settings()};$('#s6').onclick=()=>{S.rc=!S.rc;save();settings()};$('#s4').onclick=info;
 $('#s7').onclick=()=>{if(guard())return;S.autoLeft=0;HO.exit('lobby')};
 $('#s5').onclick=()=>modal('My history',S.hist.length?'<table><tr><th>Bet</th><th>Win</th></tr>'+S.hist.map(h=>'<tr><td>'+fmt(h.bet)+'</td><td class="'+(h.win?'win':'lose')+'">'+(h.win?'+'+fmt(h.win):'-')+'</td></tr>').join('')+'</table>':'<p>No spins yet.</p>')}
$('#menu').onclick=()=>{A();settings()};
setInterval(()=>{if(S.rc&&!S.busy&&Date.now()-S.lastRC>9e5){S.lastRC=Date.now();S.autoLeft=0;ui();modal('Time check','<p>You have been playing for '+Math.floor((Date.now()-S.t0)/6e4)+' minutes.</p><p>Wagered '+fmt(S.wag)+' ETB • Net '+(S.net>=0?'+':'')+fmt(S.net)+' ETB</p><p>Take a break whenever you like.</p>')}},10000);
const nv=(id,f)=>$(id).onclick=()=>{A();f()};
nv('#nv1',closeModal);
nv('#nv2',()=>{if(guard())return;S.autoLeft=0;HO.exit('lobby')});
nv('#nv3',()=>{if(guard())return;S.autoLeft=0;HO.exit('leaderboard')});
nv('#nv4',info);
nv('#nv5',()=>modal('Free spins','<p>3 or more gold coins anywhere = '+FSN+' FREE SPINS with every line win ×'+FSM+'. No extra bet is taken during free spins.</p>'));
/* ---------- effects ---------- */
let parts=[];
function burst(x,y,n){for(let i=0;i<n;i++){const a=rnd(0,6.283),sp=rnd(80,340);parts.push({k:'s',x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-60,l:rnd(.5,1),r:rnd(1.8,4),c:['#ffe14a','#fff','#ffb300','#fff6a0'][i%4]})}}
function coins(n){for(let i=0;i<n;i++)parts.push({k:'m',x:W/2+rnd(-70,70),y:H*.5,vx:rnd(-240,240),vy:rnd(-700,-320),l:2.2,r:rnd(0,6)})}
function confetti(n){for(let i=0;i<n;i++)parts.push({k:'c',x:rnd(0,W),y:rnd(-80,0),vx:rnd(-40,40),vy:rnd(120,320),l:rnd(2,3.4),r:rnd(4,8),rot:rnd(0,6),vr:rnd(-8,8),c:['#ffe14a','#ff6ad5','#6ad5ff','#7dffa0','#ff8a3a'][i%5]})}
function big(win,ratio,label){const b=$('#big');b.innerHTML=`<small>${label}</small><b id="bigv">+0.00</b><i>${ratio.toFixed(1)}x your bet</i>`;b.classList.remove('show');void b.offsetWidth;b.classList.add('show');
 let v=0;const t=setInterval(()=>{v=Math.min(win,v+win/45);const e=$('#bigv');if(e)e.textContent='+'+fmt(v);if(v>=win)clearInterval(t)},40);
 for(let i=0;i<4;i++)setTimeout(()=>{burst(W*rnd(.2,.8),H*rnd(.2,.5),40);coins(18)},i*260);confetti(label==='SUPER WIN'?220:130);arp([523,659,784,1047,1319,1568],100,.15);vib([40,30,40,30,150])}
const star=(x,y,r)=>{fc.beginPath();fc.moveTo(x,y-r);fc.quadraticCurveTo(x,y,x+r,y);fc.quadraticCurveTo(x,y,x,y+r);fc.quadraticCurveTo(x,y,x-r,y);fc.quadraticCurveTo(x,y,x,y-r);fc.fill()};
let tw=[],tAcc=0,last=performance.now(),tk=0;
function loop(now){const dt=Math.min(.05,(now-last)/1e3);last=now;tk+=dt;S.winT+=dt;
 bc.setTransform(D,0,0,D,0,0);const g=bc.createLinearGradient(0,0,0,H);g.addColorStop(0,'#1a0a3a');g.addColorStop(.35,'#3a1a10');g.addColorStop(.7,'#5a3408');g.addColorStop(1,'#1c0e04');bc.fillStyle=g;bc.fillRect(0,0,W,H);
 bc.save();bc.translate(W/2,H*.3);for(let i=0;i<8;i++){bc.save();bc.rotate(i*.785+tk*.06);const gr=bc.createLinearGradient(0,0,0,H);gr.addColorStop(0,'rgba(255,210,90,.14)');gr.addColorStop(1,'rgba(255,210,90,0)');bc.fillStyle=gr;bc.beginPath();bc.moveTo(0,0);bc.lineTo(-40,H);bc.lineTo(40,H);bc.fill();bc.restore()}bc.restore();
 dust.forEach(p=>{p.y-=p.v*dt;p.x+=Math.sin(tk+p.p)*10*dt;if(p.y<-5){p.y=H+5;p.x=rnd(0,W)}bc.globalAlpha=.25+.35*Math.abs(Math.sin(tk*1.5+p.p));bc.fillStyle='#ffe9a0';bc.beginPath();bc.arc(p.x,p.y,p.r,0,7);bc.fill()});bc.globalAlpha=1;
 c.setTransform(D,0,0,D,0,0);drawReels(now,dt);
 fc.setTransform(D,0,0,D,0,0);fc.clearRect(0,0,W,H);
 tAcc+=dt;if(tAcc>.16){tAcc=0;const a=$('#app').getBoundingClientRect(),r=$('#banner').getBoundingClientRect();tw.push({x:r.left-a.left+rnd(r.width*.2,r.width*.8),y:r.top-a.top+rnd(r.height*.1,r.height*.8),l:.9,r:rnd(3,7)})}
 fc.fillStyle='#fff6c0';tw.forEach(p=>{p.l-=dt;fc.globalAlpha=Math.max(0,Math.sin(Math.PI*(1-p.l/.9)));star(p.x,p.y,p.r)});tw=tw.filter(p=>p.l>0);
 parts.forEach(p=>{p.l-=dt;if(p.k==='s'){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=380*dt;fc.globalAlpha=Math.max(0,p.l*1.6);fc.fillStyle=p.c;fc.beginPath();fc.arc(p.x,p.y,p.r,0,7);fc.fill()}
  else if(p.k==='c'){p.x+=p.vx*dt+Math.sin(tk*3+p.r)*20*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;fc.globalAlpha=Math.min(1,p.l);fc.save();fc.translate(p.x,p.y);fc.rotate(p.rot);fc.scale(1,Math.abs(Math.cos(p.rot*2))+.2);fc.fillStyle=p.c;fc.fillRect(-p.r/2,-p.r,p.r,p.r*2);fc.restore()}
  else{p.vy+=900*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.r+=dt*9;const w=Math.abs(Math.cos(p.r))*10+1;fc.globalAlpha=Math.min(1,p.l);fc.fillStyle='#ffc61a';fc.strokeStyle='#9a5a00';fc.lineWidth=1.5;fc.beginPath();fc.ellipse(p.x,p.y,w,10,0,0,7);fc.fill();fc.stroke()}});
 fc.globalAlpha=1;parts=parts.filter(p=>p.l>0&&p.y<H+40);
 requestAnimationFrame(loop)}
addEventListener('resize',rs);addEventListener('load',rs);addEventListener('pagehide',save);
let rows=[];
function renderLB(){$('#lbl').innerHTML=rows.length?rows.slice(0,5).map((r,i)=>'<div class="lr"><i>'+(['🥇','🥈','🥉'][i]||i+1)+'</i>'+esc(r[0])+'<b>'+fmt(r[1])+' ETB</b></div>').join(''):'<div class="lr">No big wins yet</div>'}
async function loadWL(){try{const w=await HO.recent();rows=(w||[]).slice(0,5).map(x=>[String(x.name||'Player').slice(0,14),Number(x.amount)||0]);renderLB()}catch(e){}}
function boards(){const b=S.bet,set=(id,v)=>{const e=$(id);if(e)e.textContent=fmt(v)};set('#j0',pay('e',5)*b);set('#j1',pay('c',5)*b);set('#j2',pay('d',5)*b);set('#j3',(T0&&T0.scatter?Number(T0.scatter[5]||T0.scatter['5'])||0:0)*b)}
addEventListener('resize',rs);addEventListener('load',rs);addEventListener('pagehide',save);
document.addEventListener('visibilitychange',()=>{if(document.hidden)S.autoLeft=0});
renderLB();loadWL();setInterval(()=>{if(!document.hidden&&!S.busy)loadWL()},45000);
HO.balance().then(x=>{S.bal=Number(x.balance)||0;ui()}).catch(()=>{});
rs();ui();requestAnimationFrame(loop);
})();
