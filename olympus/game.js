/* Tolo Birr - Thunder Olympus (slot_25): animated stage, REAL betting.
   This file decides NOTHING: every spin (base spin + each free spin), the reel stops, the winning lines, the payout and the balance come from the
   server round through window.parent.__olHost (kdm_olympus.js -> /games/slot_25/round/start + /action).
   No local balance, no local paytable, no random result, no fake jackpot, no fake winners, no client-side wild conversion. Randomness below is blur filler on the spinning reels
   and decorative lightning only. */
(()=>{'use strict';
const H=(()=>{try{return window.parent&&window.parent!==window&&window.parent.__olHost}catch(e){return null}})();
if(!H){document.body.innerHTML='<p style="color:#fff;padding:24px;font:700 18px Arial">Open Thunder Olympus from the Tolo Birr lobby.</p>';throw new Error('Thunder Olympus: no host')}
const BOOT=H.boot,TB=BOOT.table||null,LINES=BOOT.lines,BETS=BOOT.bets.slice();
const store={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};

const IW=1672,IH=941,cv=document.getElementById('cv'),g=cv.getContext('2d');cv.width=IW;cv.height=IH;
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches,fmt=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),lerp=(a,b,t)=>a+(b-a)*t;
const S={bal:0,balShow:0,bet:BOOT.defaultBet,auto:0,turbo:store.get('lb_ol_turbo')==='1',sound:store.get('lb_ol_snd')!=='0',rc:store.get('lb_ol_rc')!=='0',state:'idle',busy:false,ready:false,free:0,fsTotal:0,isFree:false,lastWin:0,hold:null,holdT:0,press:null,pressT:0,idleT:0,ant:false,again:false,loaded:false,wag:0,net:0,t0:Date.now(),hist:[],spinT0:0};
const tg=(()=>{try{return window.parent.Telegram.WebApp}catch(e){return null}})();
let ac;const A=()=>ac||(ac=new(window.AudioContext||window.webkitAudioContext)());addEventListener('pointerdown',()=>{try{A().resume()}catch(e){}},{once:true});
function tone(f,d,ty,v,fe,dl){try{const a=A(),o=a.createOscillator(),q=a.createGain(),n=a.currentTime+(dl||0);o.type=ty||'sine';o.frequency.setValueAtTime(f,n);if(fe)o.frequency.exponentialRampToValueAtTime(fe,n+d);q.gain.setValueAtTime(v||.06,n);q.gain.exponentialRampToValueAtTime(.0001,n+d);o.connect(q).connect(a.destination);o.start(n);o.stop(n+d)}catch(e){}}
function noise(d,f,v){try{const a=A(),n=a.sampleRate*d,b=a.createBuffer(1,n,a.sampleRate),c=b.getChannelData(0);for(let i=0;i<n;i++)c[i]=(Math.random()*2-1)*Math.pow(1-i/n,2);const s=a.createBufferSource(),q=a.createGain(),fl=a.createBiquadFilter();fl.type='lowpass';fl.frequency.value=f;q.gain.value=v;s.buffer=b;s.connect(fl).connect(q).connect(a.destination);s.start()}catch(e){}}
function sfx(k){if(!S.sound)return;if(k==='tap')tone(520,.06,'square',.03);else if(k==='spin')tone(200,.5,'sawtooth',.03,600);else if(k==='stop')tone(110,.12,'sine',.12,60);else if(k==='tick')tone(1300,.03,'square',.02);
 else if(k==='win')[523,659,784,1047].forEach((f,i)=>tone(f,.2,'triangle',.07,0,i*.07));else if(k==='big')[392,523,659,784,1047,1319,1568,2093].forEach((f,i)=>tone(f,.3,'triangle',.09,0,i*.07));
 else if(k==='thunder'){noise(.9,500,.5);tone(90,.6,'sine',.2,30)}else if(k==='scatter')[880,1100,1320].forEach((f,i)=>tone(f,.25,'sine',.08,0,i*.1));else if(k==='drum')for(let i=0;i<14;i++)tone(120+i*10,.05,'triangle',.05,0,i*.07)}
let musT=null,chordI=0;const CHD=[[220,261.6,329.6],[174.6,220,261.6],[261.6,329.6,392],[196,246.9,293.7]];
function pad(){if(!S.sound||!ac)return;const ch=CHD[chordI++%4];ch.forEach(f=>{try{const a=A(),o=a.createOscillator(),q=a.createGain(),n=a.currentTime;o.type='sine';o.frequency.value=f;q.gain.setValueAtTime(.0001,n);q.gain.linearRampToValueAtTime(.022,n+.8);q.gain.linearRampToValueAtTime(.0001,n+2.6);o.connect(q).connect(a.destination);o.start(n);o.stop(n+2.7)}catch(e){}});if(Math.random()<.7)tone(ch[2]*2*(Math.random()<.5?1:1.5),.8,'triangle',.012,0,.4+Math.random()*1.2)}
addEventListener('pointerdown',()=>{if(!musT)musT=setInterval(pad,2400)},{once:true});
const hap=()=>{try{tg&&tg.HapticFeedback?tg.HapticFeedback.impactOccurred('light'):navigator.vibrate&&navigator.vibrate(15)}catch(e){}};
const ASSETS={bg:'assets/bg.jpg',zeus:'assets/zeus_big.png',s0:'assets/s0.png',s1:'assets/s1.png',s2:'assets/s2.png',s3:'assets/s3.png',s4:'assets/s4.png',s5:'assets/s5.png',s6:'assets/s6.png'};
const IMG={};let left=0;for(const k in ASSETS){left++;const i=new Image();i.onload=i.onerror=()=>{if(--left===0)start()};i.src=ASSETS[k];IMG[k]=i}
let rot=false,sc=1;
function layout(){const w=innerWidth,h=innerHeight;rot=w/h<.9;sc=Math.min((rot?h:w)/IW,(rot?w:h)/IH);cv.style.width=IW*sc+'px';cv.style.height=IH*sc+'px';cv.style.transform='translate(-50%,-50%)'+(rot?' rotate(90deg)':'')}
function toImg(e){const vx=e.clientX-innerWidth/2,vy=e.clientY-innerHeight/2,u=rot?vy:vx,v=rot?-vx:vy;return[u/sc+IW/2,v/sc+IH/2]}
addEventListener('resize',layout);
/* ---- slot model ---- */
const COLX=[[373,552],[568,745],[760,932],[947,1120],[1135,1315]],CXc=[462,654,843,1031,1220],ROW=[488,612,736],CH=124,SSC=[.75,1,.95,.98,.9,.97,.8];
const WT={0:2,1:3,2:1,3:6,4:10,5:14,6:2},POOL=[];for(const k in WT)for(let i=0;i<WT[k];i++)POOL.push(+k);
const LC=['#ffe44d','#4dd0ff','#ff6ab0','#7dff7d','#ff9a3a','#c08aff','#ff5a5a','#5affd0','#fff','#ffd0a0'];
const rnd=()=>POOL[Math.random()*POOL.length|0];
const reels=CXc.map(()=>({o:0,v:0,st:'idle',t:0,cells:[0,1,3,4,5],stopAt:Infinity,out:[0,0,0],wrapped:false}));
reels.forEach(r=>r.cells=[rnd(),rnd(),rnd(),rnd(),rnd()]);
let W2=null,winT=0,lineT=0,BN=[],FT=[],P=[],T=0,flash=0,shake=0,joy=0,bolts=[],ambT=2,tickT=0,AMB=[],stopped=0,modal=null,rows=[],suf={},goldM,sh,shg,winFlash=0;
function updReels(dt){reels.forEach((r,i)=>{if(r.st==='spin'){let w=false;if(r.t0<.14){r.t0+=dt;r.o=r.t0>=.14?0:-16*Math.sin(Math.PI*r.t0/.14);r.v=0}else{r.t0+=dt;r.v=2700*Math.min(1,(r.t0-.14)/.22);r.o+=r.v*dt}while(r.o>=CH){r.o-=CH;r.cells.unshift(rnd());r.cells.pop();w=true;if(S.sound&&r.v>1200&&Math.random()<.1)tone(170+Math.random()*70,.03,'square',.01)}
  if(w&&T>=r.stopAt){r.cells=[r.out[0],r.out[1],r.out[2],rnd(),rnd()];r.o=0;r.st='land';r.t=0}}
 else if(r.st==='land'){r.t+=dt;const k=Math.min(1,r.t/.3),c1=1.5,x=k-1,e=1+(c1+1)*x*x*x+c1*x*x;r.o=CH*e;if(k>=1){r.cells.unshift(rnd());r.cells.pop();r.o=0;r.st='idle';stopped++;tone(90+i*14,.14,'sine',.12,50);tone(500+i*80,.05,'triangle',.03);shake=Math.max(shake,.3);if(navigator.vibrate)try{navigator.vibrate(8)}catch(e){}if(r.cells.slice(1,4).includes(2)){sfx('scatter');P.push(...[...Array(8)].map(()=>({x:CXc[i],y:560,vx:(Math.random()-.5)*400,vy:-Math.random()*300,l:.8,ml:.8,sp:1,s:10+Math.random()*10})))}if(stopped===5)reelsLanded()}}})}
function gridNow(){return reels.map(r=>r.cells.slice(1,4))}
function coinBurst(n){for(let i=0;i<n;i++)P.push({x:845+(Math.random()-.5)*300,y:560,vx:(Math.random()-.5)*1000,vy:-500-Math.random()*900,l:2.4,ml:2.4,g:1900,k:'c',w:12+Math.random()*10,ph:Math.random()*6})}
/* ---- real-betting logic: nothing here decides a result; everything comes from the server round (host) ---- */
const NAMEOF=['zeus','temple','orb','laurel','ruby','emerald','wild'],IDOF={zeus:0,temple:1,orb:2,laurel:3,ruby:4,emerald:5,wild:6};
const FSM=TB?Number(TB.fs_mult)||2:2,FSN=TB?Number(TB.free_spins)||8:8;
const pay=(s,n)=>TB&&TB.pay&&TB.pay[s]?Number(TB.pay[s][n])/10:0;   /* server table is x LINE bet; 10 lines -> x total bet */
const cmp=n=>n>=1000?Math.round(n).toLocaleString('en-US'):String(+Number(n).toFixed(2));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const sumOf=ws=>(ws||[]).reduce((a,w)=>a+Number(w.amount||0),0);
function toGrid(g){
 if(!Array.isArray(g)||g.length!==5)throw new Error('bad server grid');
 return g.map(col=>{if(!Array.isArray(col)||col.length!==3)throw new Error('bad server grid');return col.map(n=>{if(!(n in IDOF))throw new Error('bad server symbol');return IDOF[n]})})}
let landRes=null,winRes=null,Glast=null;
function reelsLanded(){Glast=gridNow();const f=landRes;landRes=null;if(f)f()}
function startReels(){stopped=0;S.ready=false;S.ant=false;S.spinT0=T;reels.forEach(r=>{r.st='spin';r.v=0;r.t0=0;r.stopAt=Infinity;r.wrapped=false})}
function setStops(grid,fast){
 const quick=fast||S.turbo,first=Math.max(T,S.spinT0+(quick?.45:.95)),gap=quick?.14:.34;
 let sc=0;for(let c=0;c<3;c++)for(let r=0;r<3;r++)if(grid[c][r]===2)sc++;
 S.ant=!fast&&sc>=2;
 reels.forEach((r,i)=>{r.out=grid[i].slice();r.stopAt=first+i*gap+(S.ant&&i===3?(S.turbo?.4:.9):0)+(S.ant&&i===4?(S.turbo?.8:1.8):0)});S.ready=true}
function runReels(grid,fast){return new Promise(res=>{landRes=res;setStops(grid,fast)})}
function settleReels(){return new Promise(res=>{if(reels.every(r=>r.st==='idle'))return res();landRes=res;setStops(Glast||gridNow(),true);quickStop()})}
function quickStop(){reels.forEach((r,i)=>{if(r.st==='spin')r.stopAt=Math.min(r.stopAt,T+.04+i*.06)})}
function waitWin(sec){return new Promise(res=>{winT=sec;winRes=res})}
function updWin(dt){winT-=dt;lineT+=dt;if(winT<=0&&winRes){const f=winRes;winRes=null;W2=null;f()}}
function present(items,total,label){      /* shows one server win (line wins + scatter) */
 const its=items||[];S.lastWin=total;S.state='win';lineT=0;
 W2={lines:its.filter(w=>w.line>=0&&w.tag!=='scatter').map(w=>({li:w.line,n:w.count,amt:w.amount})),cells:new Set(),total};
 its.forEach(w=>(w.cells||[]).forEach(([c,r])=>W2.cells.add(c*3+r)));
 const x=total/S.bet;let life=0;
 if(x>=50){BN.push({txt:'EPIC WIN',sub:'x'+x.toFixed(0),amt:total,l:4.5,t:0});life=4.5;sfx('big');flash=1;shake=1;coinBurst(90);bolts.push({x0:800,y0:-10,x1:840,y1:560,l:.4})}
 else if(x>=15){BN.push({txt:'MEGA WIN',sub:'x'+x.toFixed(0),amt:total,l:3.6,t:0});life=3.6;sfx('big');flash=1;shake=.7;coinBurst(60)}
 else if(x>=5){BN.push({txt:'BIG WIN',sub:'x'+x.toFixed(1),amt:total,l:3,t:0});life=3;sfx('big');flash=.7;coinBurst(35)}
 else sfx('win');
 if(label){BN.push({txt:label,sub:'Total win',amt:total,l:3.5,t:0});life=Math.max(life,3.5);sfx('big')}
 joy=Math.min(1.6,.5+x/10);
 if(x>=5)[...W2.cells].slice(0,6).forEach((ci,k)=>setTimeout(()=>{bolts.push({x0:150,y0:300,x1:CXc[ci/3|0],y1:ROW[ci%3],l:.3,hand:1});if(k===0)sfx('thunder')},k*140));
 return waitWin(x>=5?Math.max(2.2,life):1.5)}
async function spin(){
 if(S.busy){if(S.state==='spinning'&&S.ready)quickStop();else if(S.state==='win'){winT=0;if(!S.isFree)S.again=true}return false}
 if(modal)return false;
 if(!S.loaded){try{const b=await H.balance();S.bal=Number(b.balance)||0;S.loaded=true}catch(e){}}
 if(S.bal<S.bet-1e-9){S.auto=0;FT.push({x:845,y:560,l:1.6,txt:'Not enough balance'});return false}
 S.busy=true;S.again=false;S.isFree=false;S.fsTotal=0;S.free=0;S.lastWin=0;W2=null;S.state='spinning';
 const bet=S.bet,before=S.bal;let ok=true,payout=0,accepted=false;
 S.bal=before-bet;S.wag+=bet;S.net-=bet;
 startReels();sfx('spin');hap();bolts.push({x0:150,y0:300,x1:CXc[2],y1:520,l:.25,hand:1});
 try{
  const res=await H.spin(bet);                                       /* the server round: RNG, payout, balance */
  const grid=toGrid(res&&res.grid);accepted=true;
  const cap=Math.max(0,Number(res.win)||0);let run=0;
  await runReels(grid,false);
  const baseSum=Math.min(cap,sumOf(res.wins));
  if(baseSum>0){run=baseSum;S.bal=before-bet+run;await present(res.wins,baseSum)}else{S.state='idle';await sleep(250)}
  if(res.freeSpins&&res.freeSpins.length){
   const n=res.freeSpins.length;S.free=n;S.isFree=true;BN.push({txt:'FREE SPINS',sub:'+'+n+' spins  -  wins x'+FSM,amt:0,l:3,t:0,noamt:1});sfx('big');flash=1;coinBurst(30);await sleep(2400);
   for(let i=0;i<n;i++){
    const f=res.freeSpins[i];S.free=n-i-1;S.state='spinning';startReels();await runReels(toGrid(f.grid),true);
    const fw=Math.max(0,Math.min(Number(f.win)||0,cap-run));
    if(fw>0){run+=fw;S.fsTotal+=fw;S.bal=before-bet+run;await present(f.wins,fw)}else{S.state='idle';await sleep(S.turbo?150:350)}}
   S.free=0;S.state='idle';if(S.fsTotal>0||cap>0)await present([],S.fsTotal,'FREE SPINS DONE');S.isFree=false}
  payout=cap;S.net+=payout;S.lastWin=payout;
  const nb=Number(res.balance);S.bal=isFinite(nb)?nb:before-bet+payout;
  S.hist.unshift({bet,win:payout});S.hist.length=Math.min(S.hist.length,30);
  if(payout>0)loadWinners()
 }catch(e){
  ok=false;S.auto=0;await settleReels();S.free=0;S.isFree=false;W2=null;
  if(!accepted){S.wag-=bet;S.net+=bet}
  const m=String((e&&e.message)||e);FT.push({x:845,y:560,l:2.2,txt:/insufficient/i.test(m)?'Not enough balance':m.slice(0,40)});
  try{const b=await H.balance();S.bal=Number(b.balance)||0}catch(_){S.bal=before}}
 S.state='idle';S.busy=false;S.idleT=S.turbo?.35:.7;
 if(ok&&S.auto>0){S.auto--;
  if(payout/bet>=20||S.bal<S.bet-1e-9||S.auto===0||document.hidden)S.auto=0;
  else{await sleep(payout>0?(S.turbo?900:1500):(S.turbo?250:600));if(S.auto>0&&!S.busy&&!modal&&!document.hidden)spin();else S.auto=0}}
 else if(ok&&S.again&&!modal){S.again=false;spin()}
 return ok}
/* recent winners: the real server list */
async function loadWinners(){let w=[];try{w=await H.recent()}catch(e){}rows=w.slice(0,5).map(x=>[String(x.name||'Player').replace(/[<>&"']/g,'').slice(0,10),Number(x.amount)||0]);winFlash=1}
/* ---- controls ---- */
const BT={add:[918,24,60,60],rank:[1160,15,120,100],bonus:[1295,15,118,100],snd:[1428,15,115,100],menu:[1550,15,115,100],turbo:[522,24,52,52],minus:[30,848,72,62],plus:[346,848,72,62],auto:[1095,815,160,105],max:[1270,815,155,105],spin:[1440,800,225,125],c1:[460,812,112,112],c5:[584,812,112,112],c10:[708,812,112,112],c50:[832,812,112,112],c100:[956,812,112,112]};
const hit=(k,p)=>{const r=BT[k];return p[0]>=r[0]&&p[0]<=r[0]+r[2]&&p[1]>=r[1]&&p[1]<=r[1]+r[3]};
const bi=()=>{let b=0;BETS.forEach((x,i)=>{if(Math.abs(x-S.bet)<Math.abs(BETS[b]-S.bet))b=i});return b};
function betStep(d){S.bet=BETS[Math.max(0,Math.min(BETS.length-1,bi()+d))]}
function setBet(v){if(S.busy||S.free>0||BETS.indexOf(v)<0)return;S.bet=v}
const locked=()=>S.busy||S.auto>0;
function toast(t){FT.push({x:845,y:560,l:1.8,txt:t})}
function goWallet(){if(S.busy){toast('Wait for the spin to finish');return}S.auto=0;H.openWallet()}
function goExit(p){if(S.busy){toast('Wait for the spin to finish');return}S.auto=0;H.exit(p)}
function openModal(t){S.auto=0;modal={t};sfx('tap')}
function modalBtns(){
 if(!modal)return[];const t=modal.t;
 if(t==='menu'){const mk=(i,label,fn)=>({x:640,y:238+i*78,w:390,h:62,label,fn});
  return[mk(0,'Turbo spin: '+(S.turbo?'On':'Off'),()=>{S.turbo=!S.turbo;store.set('lb_ol_turbo',S.turbo?'1':'0')}),
   mk(1,'Time check every 15 min: '+(S.rc?'On':'Off'),()=>{S.rc=!S.rc;store.set('lb_ol_rc',S.rc?'1':'0')}),
   mk(2,'Paytable',()=>{modal={t:'pay'}}),mk(3,'My history',()=>{modal={t:'hist'}}),
   mk(4,'Wallet',()=>{modal=null;goWallet()}),mk(5,'Back to lobby',()=>{modal=null;goExit('lobby')})]}
 if(t==='auto')return[5,10,25].map((n,i)=>({x:640,y:300+i*92,w:390,h:70,label:n+' spins',fn:()=>{modal=null;S.auto=n;spin()}}));
 return[]}
function press(e){const p=toImg(e);
 if(modal){const inX=p[0]>1040&&p[0]<1130&&p[1]>150&&p[1]<215,out=p[0]<560||p[0]>1110||p[1]<130||p[1]>800;
  if(inX||out){modal=null;sfx('tap');return}
  for(const b of modalBtns())if(p[0]>=b.x&&p[0]<=b.x+b.w&&p[1]>=b.y&&p[1]<=b.y+b.h){sfx('tap');b.fn();return}
  return}
 for(const n in BT)if(hit(n,p)){S.press=n;S.pressT=.15;sfx('tap');const idle=!S.busy;
  if(n==='spin'){if(S.auto>0){S.auto=0}else spin()}
  else if(n==='minus'||n==='plus'){S.hold=n;S.holdT=.4;if(idle&&S.free===0&&S.auto===0)betStep(n==='plus'?1:-1)}
  else if(n==='auto'){if(S.auto>0)S.auto=0;else if(idle)openModal('auto')}
  else if(n==='max'){if(idle&&S.free===0&&S.auto===0){let m=BETS[0];BETS.forEach(x=>{if(x<=S.bal+1e-9)m=x});S.bet=m}}
  else if(n==='turbo')S.turbo=!S.turbo,store.set('lb_ol_turbo',S.turbo?'1':'0');
  else if(n==='snd'){S.sound=!S.sound;store.set('lb_ol_snd',S.sound?'1':'0')}
  else if(n==='add')goWallet();else if(n==='rank')goExit('leaderboard');
  else if(n==='bonus')openModal('bonus');else if(n==='menu')openModal('menu');
  else if(n[0]==='c'&&idle&&S.auto===0)setBet(+n.slice(1));return}
 if(p[0]>373&&p[0]<1315&&p[1]>425&&p[1]<795){if(S.busy)spin()}}   /* tapping the reels only stops them quickly / skips the win show; it never starts a paid spin */

/* ---- drawing helpers ---- */
const rr=(x,y,w,h,r)=>{g.beginPath();g.roundRect(x,y,w,h,r)};
function txt(s,x,y,size,al,fill,stroke){g.font=`800 ${size}px "Baloo 2","Arial Rounded MT Bold",system-ui`;g.textAlign=al||'left';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=size*.16;g.strokeStyle=stroke||'#4a2200';g.strokeText(s,x,y);if(fill)g.fillStyle=fill;else{const q=g.createLinearGradient(0,y-size/2,0,y+size/2);q.addColorStop(0,'#fff9b0');q.addColorStop(.5,'#ffe44d');q.addColorStop(1,'#ffb300');g.fillStyle=q}g.fillText(s,x,y)}
function patch(x,y,w,h,sx){g.drawImage(IMG.bg,sx,y,3,h,x,y,w,h)}
function val(s,x0,x1,y,size,maxw){let sz=size;const f=z=>`800 ${z}px "Baloo 2","Arial Rounded MT Bold",system-ui`;g.font=f(sz);const mw=maxw||(x1-x0);while(sz>12&&g.measureText(s).width>mw){sz--;g.font=f(sz)}txt(s,(x0+x1)/2,y,sz,'center')}
function bolt(x0,y0,x1,y1,al,w){const pts=[[x0,y0]];const seg=10;for(let i=1;i<seg;i++){const t=i/seg;pts.push([lerp(x0,x1,t)+(Math.random()-.5)*70*(1-Math.abs(t-.5)),lerp(y0,y1,t)+(Math.random()-.5)*20])}pts.push([x1,y1]);g.save();g.globalCompositeOperation='lighter';g.lineJoin='round';g.lineCap='round';
 [[18*w,'rgba(60,110,255,.25)'],[8*w,'rgba(120,190,255,.6)'],[3*w,'rgba(255,255,255,.95)']].forEach(a=>{g.globalAlpha=al;g.strokeStyle=a[1];g.lineWidth=a[0];g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke()});g.restore()}
function drawSym(s,x,y,c,row,sp,winSet,dim){const im=IMG['s'+s],k=SSC[s];let w=im.width*k,h=im.height*k,al=1;const win=winSet&&winSet.has(c*3+row);if(win){const p=1+.07*Math.sin(T*9);w*=p;h*=p}else if(dim)al=.45;g.globalAlpha=al;
 if(sp>1200){g.globalAlpha=al*.5;g.drawImage(im,x-w/2,y-h/2-sp*.01,w,h);g.drawImage(im,x-w/2,y-h/2+sp*.01,w,h)}else{if(win){g.save();g.shadowColor='#ffe066';g.shadowBlur=26;g.drawImage(im,x-w/2,y-h/2,w,h);g.restore()}else g.drawImage(im,x-w/2,y-h/2,w,h)}if(sp<1200){const ph=(T*.5+c*1.3+row*.7+s)%4;if(s===2){g.save();g.globalCompositeOperation='lighter';const rg=g.createRadialGradient(x,y,5,x,y,w*.6);rg.addColorStop(0,`rgba(160,120,255,${.18+.15*Math.sin(T*4+c)})`);rg.addColorStop(1,'rgba(120,80,255,0)');g.fillStyle=rg;g.fillRect(x-w,y-w,w*2,w*2);g.restore()}else if((s===4||s===5||s===0||s===1)&&ph<.35){const k=Math.sin(ph/.35*Math.PI),sz=22*k;g.save();g.globalCompositeOperation='lighter';g.fillStyle='rgba(255,255,255,.9)';const gx=x-w*.18,gy=y-h*.22;g.fillRect(gx-sz,gy-1.5,sz*2,3);g.fillRect(gx-1.5,gy-sz,3,sz*2);g.restore()}}g.globalAlpha=1}
function drawReel(c){const R=reels[c],x0=COLX[c][0],x1=COLX[c][1];g.save();g.beginPath();g.rect(x0,425,x1-x0,370);g.clip();
 const q=g.createLinearGradient(0,425,0,795);q.addColorStop(0,'#0a1048');q.addColorStop(.5,'#101a6e');q.addColorStop(1,'#080e3e');g.fillStyle=q;g.fillRect(x0,425,x1-x0,370);
 const cx=(x0+x1)/2,rg=g.createRadialGradient(cx,610,10,cx,610,210);rg.addColorStop(0,S.ant&&c>=3?'rgba(255,120,60,.4)':'rgba(70,100,255,.3)');rg.addColorStop(1,'rgba(60,90,255,0)');g.fillStyle=rg;g.fillRect(x0,425,x1-x0,370);
 const sp=R.st==='spin'?R.v:0,winSet=S.state==='win'&&W2?W2.cells:null,dim=winSet&&winSet.size>0;for(let k=0;k<5;k++)drawSym(R.cells[k],CXc[c],ROW[0]+(k-1)*CH+R.o,c,k-1,sp,winSet,dim);const sh1=g.createLinearGradient(0,425,0,795);sh1.addColorStop(0,'rgba(0,0,30,.62)');sh1.addColorStop(.2,'rgba(0,0,30,0)');sh1.addColorStop(.8,'rgba(0,0,30,0)');sh1.addColorStop(1,'rgba(0,0,30,.62)');g.fillStyle=sh1;g.fillRect(x0,425,x1-x0,370);const sh2=g.createLinearGradient(x0,0,x1,0);sh2.addColorStop(0,'rgba(0,0,30,.35)');sh2.addColorStop(.12,'rgba(0,0,30,0)');sh2.addColorStop(.88,'rgba(0,0,30,0)');sh2.addColorStop(1,'rgba(0,0,30,.35)');g.fillStyle=sh2;g.fillRect(x0,425,x1-x0,370);g.restore()}
function render(dt){
 g.save();if(shake>0&&!RM){g.translate((Math.random()-.5)*10*shake,(Math.random()-.5)*10*shake);shake=Math.max(0,shake-dt*2)}
 g.drawImage(IMG.bg,0,0);
 g.save();g.globalCompositeOperation='lighter';
 [[.0,.55,360],[.5,.62,420],[.9,.5,380]].forEach((m,i)=>{const x=((m[0]*IW+T*(10+i*6))%(IW+800))-400,y=m[1]*IH,q=g.createRadialGradient(x,y,10,x,y,m[2]);q.addColorStop(0,'rgba(150,190,255,.10)');q.addColorStop(1,'rgba(150,190,255,0)');g.fillStyle=q;g.fillRect(x-m[2],y-m[2],m[2]*2,m[2]*2)});
 {const q=g.createRadialGradient(845,250,20,845,250,420);q.addColorStop(0,`rgba(255,200,90,${.07+.05*Math.sin(T*1.6)})`);q.addColorStop(1,'rgba(255,200,90,0)');g.fillStyle=q;g.fillRect(420,0,850,520)}
 for(let i=0;i<3;i++){g.save();g.translate(845+(i-1)*300,-30);g.rotate(Math.sin(T*.4+i*2)*.15+(i-1)*.25);const q=g.createLinearGradient(0,0,0,800);q.addColorStop(0,'rgba(255,240,180,.09)');q.addColorStop(1,'rgba(255,240,180,0)');g.fillStyle=q;g.beginPath();g.moveTo(-30,0);g.lineTo(30,0);g.lineTo(150,800);g.lineTo(-150,800);g.fill();g.restore()}
 AMB.forEach(d=>{d.y-=d.v*dt;d.x+=Math.sin(T+d.p)*.3;if(d.y<-10){d.y=IH+10;d.x=Math.random()*IW}g.fillStyle=`rgba(255,220,120,${(.35+.35*Math.sin(T*2+d.p))*.8})`;g.beginPath();g.arc(d.x,d.y,d.r,0,6.3);g.fill()});
 g.restore();
 /* sky bolts */
 ambT-=dt;if(ambT<=0){ambT=3+Math.random()*4;flash=Math.max(flash,.25);const left=Math.random()<.5;bolts.push({x0:left?40+Math.random()*120:1280+Math.random()*320,y0:-10,x1:left?100+Math.random()*150:1300+Math.random()*300,y1:200+Math.random()*180,l:.28});if(left)sfx('thunder')}
 bolts.forEach(b=>{b.l-=dt;if(b.l>0)bolt(b.x0,b.y0,b.x1,b.y1,Math.min(1,b.l*5)*(.6+.4*Math.random()),b.hand?.6:1)});bolts=bolts.filter(b=>b.l>0);
 /* zeus */
 {const e=Math.sin(T*1.6);g.save();g.translate(250,428);g.scale(1+.005*e,1+.008*e);g.rotate(Math.sin(T*.9)*.003);g.translate(-250,-428-joy*Math.abs(Math.sin(T*9))*8);g.drawImage(IMG.zeus,26,0);
  g.globalCompositeOperation='lighter';[[338,96],[392,98]].forEach(p=>{const r=g.createRadialGradient(p[0],p[1],1,p[0],p[1],28);r.addColorStop(0,`rgba(160,220,255,${.5+.35*Math.sin(T*3)+joy*.3})`);r.addColorStop(1,'rgba(80,160,255,0)');g.fillStyle=r;g.fillRect(p[0]-30,p[1]-30,60,60)});
  const hr=g.createRadialGradient(125,300,2,125,300,60);hr.addColorStop(0,`rgba(180,230,255,${.3+.25*Math.sin(T*4)+(S.state==='spinning'?.3:0)})`);hr.addColorStop(1,'rgba(60,120,255,0)');g.fillStyle=hr;g.fillRect(60,240,130,130);g.restore()}
 /* reels */
 for(let c=0;c<5;c++)drawReel(c);{g.save();g.beginPath();g.rect(373,425,942,370);g.clip();const sx=((T*170)%2600)-600,q=g.createLinearGradient(sx,425,sx+240,795);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(.5,'rgba(255,255,255,.075)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(373,425,942,370);g.restore()}
 if(S.isFree&&(S.free>0||S.state!=='idle')){g.fillStyle='rgba(120,60,255,.10)';g.fillRect(373,425,942,370)}
 if(S.state==='win'&&W2&&W2.lines.length){const l=W2.lines[Math.floor(lineT/.9)%W2.lines.length];g.save();g.strokeStyle=LC[l.li];g.lineWidth=9;g.lineJoin='round';g.shadowColor=LC[l.li];g.shadowBlur=20;g.globalAlpha=.85;g.beginPath();for(let c=0;c<5;c++){const x=CXc[c],y=ROW[LINES[l.li][c]];c?g.lineTo(x,y):g.moveTo(x,y)}g.stroke();g.restore()}
 /* win pill + fs pill */
 if(S.state==='win'&&S.lastWin>0){g.fillStyle='rgba(10,16,70,.9)';rr(715,396,260,46,23);g.fill();g.strokeStyle='#ffd23f';g.lineWidth=3;g.stroke();txt('WIN '+fmt(S.lastWin),845,420,30,'center')}
 if(S.free>0||(S.isFree&&S.state!=='idle')){g.fillStyle='rgba(90,30,200,.92)';rr(640,360,410,44,22);g.fill();g.strokeStyle='#d7a8ff';g.lineWidth=3;g.stroke();txt('FREE SPINS '+S.free+'  -  x'+FSM,845,383,28,'center','#fff','#3a0a80')}
 if(S.ant&&S.state==='spinning'){g.save();g.strokeStyle=`rgba(255,120,60,${.5+.5*Math.sin(T*14)})`;g.lineWidth=8;g.shadowColor='#ff6a30';g.shadowBlur=24;rr(COLX[3][0]-6,420,COLX[4][1]-COLX[3][0]+12,380,10);g.stroke();g.restore()}
/* winners list (real server wins) */
[523,583,642,700,753].forEach((y,i)=>{patch(95,y-21,226,42,324);const w=rows[i];if(!w)return;if(i===0&&winFlash>0){g.fillStyle=`rgba(255,220,80,${winFlash*.3})`;rr(92,y-22,232,44,8);g.fill()}txt(w[0],98,y,18,'left','#fff','#12104a');txt(cmp(w[1])+' Br',312,y,19,'right')});
if(!rows.length)txt('No big wins yet',208,583,20,'center','#fff','#12104a');
winFlash=Math.max(0,winFlash-dt);
/* the four plates show the SERVER paytable at the current bet (no jackpots) */
[[325,TB?S.bet*pay('e',5):0,0],[447,TB?S.bet*pay('d',5):0,0],[555,TB?S.bet*Number(TB.scatter['5']):0,0],[660,0,1]].forEach(j=>{patch(1386,j[0]-23,246,46,1381);val(j[2]?(FSN+'  -  x'+FSM):(fmt(j[1])+' Br'),1390,1632,j[0],40,236)});
patch(684,28,222,44,674);val(fmt(S.balShow)+' Br',684,906,50,40,206);
patch(122,858,216,46,116);val(fmt(S.bet)+' Br',122,338,882,46,196);
 /* chips + buttons */
 [[1,517],[5,641],[10,765],[50,889],[100,1013]].forEach(c=>{if(S.bet===c[0]){g.save();g.globalCompositeOperation='lighter';const r=g.createRadialGradient(c[1],868,40,c[1],868,78);r.addColorStop(0,'rgba(255,230,120,.45)');r.addColorStop(1,'rgba(255,230,120,0)');g.fillStyle=r;g.fillRect(c[1]-80,788,160,160);g.restore();g.strokeStyle='#fff';g.lineWidth=5;g.beginPath();g.arc(c[1],868,60+Math.sin(T*5)*2,0,6.3);g.stroke()}});
const busy=S.state==='spinning';
 if(busy||S.free>0){g.fillStyle='rgba(0,0,0,.35)';[[517,868],[641,868],[765,868],[889,868],[1013,868]].forEach(c=>{g.beginPath();g.arc(c[0],c[1],60,0,6.3);g.fill()})}
[[1,517],[5,641],[10,765],[50,889],[100,1013]].forEach(c=>{if(BETS.indexOf(c[0])<0){g.fillStyle='rgba(0,0,0,.5)';g.beginPath();g.arc(c[1],868,60,0,6.3);g.fill()}});
 const pul=.5+.5*Math.sin(T*4);g.save();g.globalCompositeOperation='lighter';g.strokeStyle=`rgba(80,255,80,${busy?.08:.15+.25*pul})`;g.lineWidth=10;rr(1444,804,217,117,58);g.stroke();g.restore();
 if(busy){const q=g.createLinearGradient(0,810,0,915);q.addColorStop(0,'#e2542a');q.addColorStop(1,'#a81e10');g.fillStyle=q;rr(1452,810,201,103,52);g.fill();g.strokeStyle='rgba(255,230,160,.8)';g.lineWidth=4;g.stroke();txt('STOP',1552,862,44,'center','#fff','#5a0a00')}
if(S.auto>0){g.strokeStyle='#ffd23f';g.lineWidth=6;rr(1098,818,154,99,48);g.stroke();txt('ON '+S.auto,1175,822,26,'center')}
 if(S.pressT>0){S.pressT-=dt;const r=BT[S.press];g.fillStyle=`rgba(255,255,255,${S.pressT*1.6})`;rr(r[0],r[1],r[2],r[3],Math.min(r[2],r[3])/2);g.fill()}
 g.fillStyle=S.turbo?'rgba(255,150,30,.95)':'rgba(20,20,80,.8)';g.beginPath();g.arc(548,50,26,0,6.3);g.fill();g.strokeStyle='#f0b040';g.lineWidth=3;g.stroke();g.font='26px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';g.fillText('⚡',548,52);
 if(!S.sound){g.fillStyle='rgba(0,0,0,.5)';rr(1428,15,115,100,22);g.fill();txt('OFF',1486,92,26,'center','#fff','#222')}
 /* shimmer */
 const bx=((T*420)%(IW*2.2))-300;shg.clearRect(0,0,IW>>1,IH>>1);const q=shg.createLinearGradient(bx/2-60,0,bx/2+60,IH/4);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(.5,'rgba(255,255,255,.95)');q.addColorStop(1,'rgba(255,255,255,0)');shg.fillStyle=q;shg.fillRect(0,0,IW>>1,IH>>1);shg.globalCompositeOperation='destination-in';shg.drawImage(goldM,0,0);shg.globalCompositeOperation='source-over';
 g.save();g.globalCompositeOperation='lighter';g.globalAlpha=.4;g.drawImage(sh,0,0,IW,IH);g.restore();
 /* particles, banners, text */
 P=P.filter(p=>(p.l-=dt)>0);P.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.g)p.vy+=p.g*dt;if(p.k==='c'){const w=p.w*Math.abs(Math.cos(p.l*7+p.ph))+2;g.fillStyle='#ffc61a';g.strokeStyle='#b87400';g.lineWidth=2;g.beginPath();g.ellipse(p.x,p.y,w,p.w,0,0,6.3);g.fill();g.stroke()}else if(p.sp){const k=p.l/p.ml,s=p.s*k;g.fillStyle=`rgba(190,230,255,${k})`;g.fillRect(p.x-s/5,p.y-s,s*.4,s*2);g.fillRect(p.x-s,p.y-s/5,s*2,s*.4)}});
 BN.forEach(b=>{b.l-=dt;b.t+=dt;const k=Math.min(1,b.t/.45),e=1+Math.sin(k*Math.PI)*.22-(1-k)*.8,al=Math.min(1,b.l*2);g.save();g.globalAlpha=al;g.translate(845,520);g.save();g.rotate(b.t*.6);g.globalCompositeOperation='lighter';for(let i=0;i<12;i++){g.rotate(Math.PI/6);g.fillStyle='rgba(120,180,255,.18)';g.beginPath();g.moveTo(0,0);g.lineTo(-70,-600);g.lineTo(70,-600);g.fill()}g.restore();g.scale(e,e);txt(b.txt,0,-40,b.txt.length>9?100:130,'center');if(!b.noamt)txt(fmt(b.amt*Math.min(1,b.t/1.1)),0,60,80,'center');txt(b.sub,0,b.noamt?40:130,36,'center','#fff6c8','#3a2a00');g.restore()});BN=BN.filter(b=>b.l>0);
 FT.forEach(f=>{f.l-=dt;f.y-=40*dt;g.globalAlpha=Math.min(1,f.l*2);txt(f.txt,f.x,f.y,40,'center');g.globalAlpha=1});FT=FT.filter(f=>f.l>0);
 if(flash>0){g.fillStyle=`rgba(190,220,255,${Math.min(1,flash)*.35})`;g.fillRect(0,0,IW,IH);flash-=dt*1.8}
 if(modal)drawModal();
 g.restore()}
function txtFit(s,x,y,size,al,fill,stroke,maxw){let sz=size;g.font=`800 ${sz}px "Baloo 2","Arial Rounded MT Bold",system-ui`;while(sz>12&&g.measureText(s).width>maxw){sz--;g.font=`800 ${sz}px "Baloo 2","Arial Rounded MT Bold",system-ui`}txt(s,x,y,sz,al,fill,stroke)}
function drawModal(){g.fillStyle='rgba(2,4,30,.78)';g.fillRect(0,0,IW,IH);const x=560,y=130,w=550,h=670;const q=g.createLinearGradient(0,y,0,y+h);q.addColorStop(0,'#1a2a90');q.addColorStop(1,'#0a1150');g.fillStyle=q;rr(x,y,w,h,26);g.fill();g.strokeStyle='#ffd23f';g.lineWidth=6;g.stroke();
 g.fillStyle='#d82a2a';g.beginPath();g.arc(1085,175,30,0,6.3);g.fill();txt('X',1085,177,34,'center','#fff','#600');const m=modal;
 const line=(s,y2,sz,col)=>{g.font=`800 ${sz||21}px "Baloo 2","Arial Rounded MT Bold",system-ui`;g.textAlign='center';g.textBaseline='middle';g.fillStyle=col||'#d9ccff';g.fillText(s,835,y2)};
 modalBtns().forEach(b=>{const gq=g.createLinearGradient(0,b.y,0,b.y+b.h);gq.addColorStop(0,'#7a3aff');gq.addColorStop(1,'#2a0a8a');g.fillStyle=gq;rr(b.x,b.y,b.w,b.h,b.h/2);g.fill();g.strokeStyle='#d0b0ff';g.lineWidth=4;g.stroke();txtFit(b.label,b.x+b.w/2,b.y+b.h/2+2,30,'center','#fff','#12104a',b.w-40)});
 if(m.t==='menu'){txt('Menu',835,185,56,'center');const mins=Math.floor((Date.now()-S.t0)/6e4);line('Playing '+mins+' min  -  wagered '+cmp(S.wag)+'  -  net '+(S.net>=0?'+':'')+cmp(S.net)+' Br',730,20)}
 else if(m.t==='auto'){txt('Auto Play',835,185,56,'center');line('Real money: spins automatically at your current bet.',248,21);line('Stops on a big win, low balance or any error.',274,21);line('At most 25 spins.',600,22,'#fff')}
 else if(m.t==='bonus'){txt('Bonuses',835,185,56,'center');
  line('3 or more ORBS anywhere start '+FSN+' FREE SPINS',290,28,'#fff');line('every line win x'+FSM+'  -  free spins cost nothing extra',335,22);
  if(TB)line('Orbs also pay on their own:  3 x'+cmp(Number(TB.scatter['3']))+'   4 x'+cmp(Number(TB.scatter['4']))+'   5 x'+cmp(Number(TB.scatter['5'])),410,22);
  line('Wild (reels 2-4) substitutes for every symbol except the Orb.',480,21);line('Daily rewards and invites are in the app menu.',560,21)}
 else if(m.t==='hist'){txt('My history',835,185,56,'center');if(!S.hist.length)line('No spins yet.',330,26,'#fff');
  S.hist.slice(0,8).forEach((r,i)=>{const y2=262+i*58;g.fillStyle='rgba(255,255,255,.08)';rr(590,y2-26,490,52,12);g.fill();txt('Bet '+fmt(r.bet),610,y2,26,'left','#fff','#12104a');txt(r.win>0?'+'+fmt(r.win):'-',1060,y2,28,'right',r.win>0?'#8dff7a':'#ff9a8a','#12104a')})}
 else if(m.t==='time'){txt('Time check',835,185,56,'center');const mins=Math.floor((Date.now()-S.t0)/6e4);line('You have been playing for '+mins+' minutes.',300,26,'#fff');line('Wagered '+fmt(S.wag)+' Br  -  Net '+(S.net>=0?'+':'')+fmt(S.net)+' Br',360,22);line('Take a break whenever you like.',430,22)}
 else{txt('Paytable',835,180,50,'center');
  const rowsP=[['Zeus',0,'e'],['Temple',1,'d'],['Laurel',3,'c'],['Ruby',4,'b'],['Emerald',5,'a']];
  rowsP.forEach((r,i)=>{const y2=238+i*60,im=IMG['s'+r[1]],k=Math.min(46/im.height,66/im.width);g.drawImage(im,598,y2-23,im.width*k,im.height*k);txt(r[0],676,y2,24,'left','#fff','#12104a');
   txtFit('x3 '+cmp(S.bet*pay(r[2],3))+'   x4 '+cmp(S.bet*pay(r[2],4))+'   x5 '+cmp(S.bet*pay(r[2],5)),1078,y2,22,'right',null,null,330)});
  {const y2=238+5*60,im=IMG.s6,k=Math.min(46/im.height,66/im.width);g.drawImage(im,598,y2-23,im.width*k,im.height*k);txt('Wild',676,y2,24,'left','#fff','#12104a');txtFit('reels 2-4  -  all but Orb',1078,y2,20,'right','#d9ccff','#12104a',330)}
  {const y2=238+6*60,im=IMG.s2,k=Math.min(46/im.height,66/im.width);g.drawImage(im,598,y2-23,im.width*k,im.height*k);txt('Orb',676,y2,24,'left','#fff','#12104a');
   if(TB)txtFit('x3 '+cmp(S.bet*Number(TB.scatter['3']))+'   x4 '+cmp(S.bet*Number(TB.scatter['4']))+'   x5 '+cmp(S.bet*Number(TB.scatter['5'])),1078,y2,22,'right',null,null,330)}
  line('Bet '+fmt(S.bet)+' Br  -  10 lines pay left to right',680,20);line('3+ Orbs = '+FSN+' Free Spins, wins x'+FSM,708,20);line('Every spin is a real round decided by the server.',736,20)}}

function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;T+=dt;
 S.balShow+=(S.bal-S.balShow)*Math.min(1,dt*5);if(Math.abs(S.bal-S.balShow)<.5)S.balShow=S.bal;tickT-=dt;if(S.balShow<S.bal-1&&tickT<=0){tickT=.07;sfx('tick')}
 if(S.hold&&!S.busy&&S.free===0&&S.auto===0){S.holdT-=dt;if(S.holdT<=0){S.holdT=.09;betStep(S.hold==='plus'?1:-1)}}
 if(S.state==='spinning')updReels(dt);else if(S.state==='win')updWin(dt);
 render(dt);requestAnimationFrame(frame)}
let last=0;
setInterval(()=>{if(S.rc&&!S.busy&&!modal&&Date.now()-(S.lastRC||S.t0)>9e5){S.lastRC=Date.now();S.auto=0;modal={t:'time'}}},10000);
document.addEventListener('visibilitychange',()=>{if(document.hidden)S.auto=0});
addEventListener('contextmenu',e=>e.preventDefault());
function start(){document.getElementById('ld').remove();layout();
 const bc=document.createElement('canvas');bc.width=IW;bc.height=IH;const b=bc.getContext('2d');b.drawImage(IMG.bg,0,0);
 const hw=IW>>1,hh=IH>>1,d=b.getImageData(0,0,IW,IH).data,m=document.createElement('canvas');m.width=hw;m.height=hh;const mc=m.getContext('2d'),id=mc.createImageData(hw,hh);
 for(let y=0;y<hh;y++)for(let x=0;x<hw;x++){const i=((y*2)*IW+x*2)*4;if(d[i]>205&&d[i+1]>145&&d[i+2]<120&&d[i]-d[i+2]>110){const o=(y*hw+x)*4;id.data[o]=id.data[o+1]=id.data[o+2]=id.data[o+3]=255}}
 mc.putImageData(id,0,0);mc.globalCompositeOperation='destination-out';mc.fillRect(0,0,240,215);mc.fillRect(180,200,200,15);mc.fillRect(373/2,425/2,942/2,370/2);mc.fillRect(0,820/2,IW,IH);mc.fillRect(1340/2,230/2,330/2,480/2);mc.fillRect(0,420/2,340/2,380/2);goldM=m;sh=document.createElement('canvas');sh.width=hw;sh.height=hh;shg=sh.getContext('2d');
 g.imageSmoothingQuality='high';for(let i=0;i<60;i++)AMB.push({x:Math.random()*IW,y:Math.random()*IH,v:12+Math.random()*28,r:1.2+Math.random()*2.4,p:Math.random()*6});addEventListener('keydown',e=>{if(e.code==='Space'&&!modal){e.preventDefault();spin()}});cv.addEventListener('pointerdown',press);addEventListener('pointerup',()=>S.hold=null);
 window.__olView=()=>reels.map(r=>r.cells.slice(1,4).map(i=>NAMEOF[i]));
 window.__olState=()=>({bal:S.bal,bet:S.bet,free:S.free,auto:S.auto,state:S.state,busy:S.busy,lastWin:S.lastWin,modal:modal&&modal.t,rows:rows.length,tiles:TB?[S.bet*pay('e',5),S.bet*pay('d',5),S.bet*Number(TB.scatter['5'])]:null});   /* read-only QA view */   /* read-only QA view of what the reels show; it controls nothing */
 S.bal=S.balShow=0;H.balance().then(b=>{S.bal=Number(b.balance)||0;S.balShow=S.bal;S.loaded=true}).catch(()=>{});loadWinners();requestAnimationFrame(t=>{last=t;frame(t)})}
})();
